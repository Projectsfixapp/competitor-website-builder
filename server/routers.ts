import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { BACKGROUND_PRESETS, HEX_COLOR_PATTERN, ONE_YEAR_MS } from "@shared/const";
import { CUSTOMER_BRIEF_MAX, DESIGN_STYLE_CHOICES, designStyleInfo, isDesignStyleChoice } from "@shared/designStyles";
import { validateUrlShape } from "./_core/ssrf";
import { clientIp, takeCheckBudget } from "./checkBudget";
import { checkReachable, MAX_MANUAL_CONTENT } from "./scraper";
import { canAccessProject } from "./commerce/access";
import { siteRouter } from "./commerce/siteRouter";
import {
  claimAnonymousProjects,
  claimProjectForAnalysis,
  createProject,
  deleteProject,
  getActiveEntitlement,
  getAnalysisResult,
  getCompetitorUrlsByProject,
  getGeneratedWebsite,
  getProjectById,
  getProjectsByUser,
  insertCompetitorUrls,
  listWebsiteRevisions,
  restoreWebsiteRevision,
  saveSiteBuild,
  saveBenchmark,
  getBenchmark,
  getLatestSiteBuild,
  saveBrandAssetsToUser,
  updateCompetitorUrlScraped,
  updateGeneratedWebsiteHtml,
  updateProjectOwnSiteData,
  updateProjectStatus,
  upsertAnalysisResult,
  upsertGeneratedWebsite,
  countUnclaimedAnonymousProjects,
} from "./db";
import { auth as authService } from "./_core/auth";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import {
  MAX_ATTACHED_IMAGE_DATA_URL_LENGTH,
  reviseWebsiteViaChat,
  validateAttachedImage,
} from "./pipeline";
import { uploadDataUrl } from "./storage";
import { systemRouter } from "./_core/systemRouter";
import { demoQuota, releaseAnalysisRun, reserveAnalysisRun } from "./usage";
import { accessCodeFromCookies } from "./accessLinks";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import type { TrpcContext } from "./_core/context";

/** Legacy-HTML (und damit Editor/Quelltext/Export) nur mit aktivem Download-Recht auf dieses Projekt. */
async function hasDownloadRight(projectId: number, userId: number | undefined): Promise<boolean> {
  if (!userId) return false;
  return !!(await getActiveEntitlement(projectId, userId, "download"));
}

async function claimAndCopyBrandAssets(ctx: TrpcContext, userId: number) {
  const claimed = await claimAnonymousProjects(ctx.anonymousId, userId);
  const ownSiteData = claimed.find((p) => p.ownSiteData)?.ownSiteData;
  if (ownSiteData) {
    await saveBrandAssetsToUser(userId, {
      logoUrl: ownSiteData.logoUrl,
      brandColors: ownSiteData.brandColors,
      aboutText: ownSiteData.aboutText,
      servicesText: ownSiteData.servicesText,
      contactInfo: ownSiteData.contactInfo,
    });
  }
}

export const appRouter = router({
  system: systemRouter,
  site: siteRouter,
  /** Demo-/Pitch-Kontingent (DEMO_RUN_LIMIT) für die Oberfläche. */
  demo: router({
    quota: publicProcedure.query(({ ctx }) => demoQuota(accessCodeFromCookies(ctx.req.headers.cookie))),
  }),

  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),

    register: publicProcedure
      .input(
        z.object({
          email: z.string().email().max(320),
          password: z.string().min(8).max(255),
          name: z.string().min(1).max(255),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const result = await authService.register(input.email, input.password, input.name);
        if (!result) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Diese E-Mail-Adresse ist bereits registriert.",
          });
        }
        await claimAndCopyBrandAssets(ctx, result.user.id);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, result.token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
        return { success: true, user: result.user } as const;
      }),

    login: publicProcedure
      .input(z.object({ email: z.string().email().max(320), password: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const result = await authService.login(input.email, input.password);
        if (!result) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "E-Mail oder Passwort ist falsch.",
          });
        }
        await claimAndCopyBrandAssets(ctx, result.user.id);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, result.token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
        return { success: true, user: result.user } as const;
      }),

    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Projects ───────────────────────────────────────────────────────────────

  projects: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      return getProjectsByUser(ctx.user.id);
    }),

    get: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const project = await getProjectById(input.id);
        if (!project || !canAccessProject(project, ctx)) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        const urls = await getCompetitorUrlsByProject(input.id);
        const analysis = await getAnalysisResult(input.id);
        const rawWebsite = await getGeneratedWebsite(input.id);
        // Leck geschlossen: das Roh-HTML (Quelltext der Website) geht nur an Nutzer mit Download-Recht.
        // Alle anderen bekommen nur Metadaten; die Vorschau läuft über site.previewUrl (Gateway, token-gebunden).
        const website = rawWebsite
          ? (await hasDownloadRight(project.id, ctx.user?.id))
            ? rawWebsite
            : {
                id: rawWebsite.id,
                projectId: rawWebsite.projectId,
                htmlContent: null as string | null,
                configJson: null,
                createdAt: rawWebsite.createdAt,
                updatedAt: rawWebsite.updatedAt,
              }
          : undefined;
        // Neuer Build (Compiler): nur Metadaten, nie das Artefakt (Leckschutz wie oben).
        const latestBuild = await getLatestSiteBuild(input.id);
        const build = latestBuild
          ? { id: latestBuild.id, buildHash: latestBuild.buildHash, createdAt: latestBuild.createdAt }
          : null;
        return { project, urls, analysis, website, build };
      }),

    /** SEO-/GEO-Vergleich Vorher/Nachher. Nur Befunde und Scores, nie HTML. Anonym erlaubt wie `projects.get`. */
    benchmark: publicProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        const project = await getProjectById(input.projectId);
        if (!project || !canAccessProject(project, ctx)) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        return (await getBenchmark(input.projectId)) ?? null;
      }),

    /**
     * Vorab-Prüfung vor dem Start: Ist jede URL abrufbar, oder blockt sie automatische Abrufe (Bot-Schutz)?
     * Kein KI-Aufruf, kein Kontingent. Liefert nur den Zustand, nie Seiteninhalt. Gedrosselt je Besucher.
     */
    checkUrls: publicProcedure
      .input(z.object({ urls: z.array(z.string().url()).min(1).max(8) }))
      .mutation(async ({ ctx, input }) => {
        const who = ctx.user ? `u:${ctx.user.id}` : `a:${ctx.anonymousId}`;
        const ip = `ip:${clientIp(ctx.req.headers, ctx.req.socket?.remoteAddress)}`;
        if (!takeCheckBudget([who, ip], input.urls.length)) {
          throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Zu viele Prüfungen. Bitte in ein paar Minuten erneut versuchen." });
        }
        const unique = Array.from(new Set(input.urls));
        const results = await Promise.all(
          unique.map(async (url) => {
            try {
              validateUrlShape(url);
            } catch (err) {
              return { url, state: "unreachable" as const, message: err instanceof Error ? err.message : "Ungültige URL." };
            }
            return checkReachable(url);
          })
        );
        return { results };
      }),

    create: publicProcedure
      .input(
        z.object({
          name: z.string().min(1).max(255),
          competitorUrls: z.array(z.string().url()).min(1).max(7),
          ownSiteUrl: z.string().url().optional(),
          // Inhalt für Seiten, die automatische Abrufe blocken (Bot-Schutz): je URL vom Kunden eingefügt.
          manualContents: z
            .array(z.object({ url: z.string().url(), content: z.string().min(1).max(MAX_MANUAL_CONTENT) }))
            .max(8)
            .optional(),
          llmProvider: z.enum(["gemini", "claude"]).default("claude"),
          colorMode: z.enum(["manual", "extract"]).default("manual"),
          backgroundColor: z.string().regex(HEX_COLOR_PATTERN).optional(),
          accentColors: z
            .array(z.string().regex(HEX_COLOR_PATTERN))
            .min(1)
            .max(3)
            .optional(),
          logoImage: z.object({ dataUrl: z.string(), mimeType: z.string() }).optional(),
          images: z
            .array(z.object({ dataUrl: z.string(), mimeType: z.string() }))
            .max(5)
            .optional(),
          // D-011: Kundenwunsch (Freitext) und Designstil; "auto" = Claude entscheidet.
          customerBrief: z.string().max(CUSTOMER_BRIEF_MAX).optional(),
          designStyle: z.enum(DESIGN_STYLE_CHOICES).default("auto"),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const quota = await demoQuota(accessCodeFromCookies(ctx.req.headers.cookie));
        if (quota.limited && quota.remaining === 0) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Das Kontingent dieser Demo ist ausgeschöpft." });
        }
        for (const url of [...input.competitorUrls, ...(input.ownSiteUrl ? [input.ownSiteUrl] : [])]) {
          try {
            validateUrlShape(url);
          } catch (err) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: err instanceof Error ? err.message : `Ungültige URL: ${url}`,
            });
          }
        }

        if (input.colorMode === "extract" && !input.ownSiteUrl) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Gib deine eigene Website an, um Farben von dort zu übernehmen.",
          });
        }
        if (
          input.colorMode === "manual" &&
          input.backgroundColor &&
          !BACKGROUND_PRESETS.some(
            p => p.hex.toLowerCase() === input.backgroundColor!.toLowerCase()
          )
        ) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Ungültige Hintergrundfarbe.",
          });
        }

        if (!ctx.user) {
          const existing = await countUnclaimedAnonymousProjects(ctx.anonymousId);
          if (existing >= 1) {
            throw new TRPCError({
              code: "TOO_MANY_REQUESTS",
              message:
                "Du hast bereits deine kostenlose Analyse gestartet. Melde dich an, um weitere Projekte zu erstellen.",
            });
          }
        }

        const manual: Record<string, string> = {};
        for (const m of input.manualContents ?? []) if (m.content.trim()) manual[m.url] = m.content;

        let uploadedLogoUrl: string | null = null;
        if (input.logoImage) {
          try {
            uploadedLogoUrl = await uploadDataUrl("logos", input.logoImage);
          } catch (err) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: err instanceof Error ? err.message : "Logo-Upload fehlgeschlagen.",
            });
          }
        }

        let uploadedImageUrls: string[] | null = null;
        if (input.images && input.images.length > 0) {
          try {
            uploadedImageUrls = await Promise.all(
              input.images.map(img => uploadDataUrl("images", img))
            );
          } catch (err) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: err instanceof Error ? err.message : "Bild-Upload fehlgeschlagen.",
            });
          }
        }

        const projectId = await createProject({
          userId: ctx.user?.id ?? null,
          anonymousId: ctx.user ? null : ctx.anonymousId,
          name: input.name,
          llmProvider: input.llmProvider,
          colorMode: input.colorMode,
          backgroundColor:
            input.colorMode === "manual" ? (input.backgroundColor ?? null) : null,
          accentColors: input.colorMode === "manual" ? (input.accentColors ?? null) : null,
          ownSiteUrl: input.ownSiteUrl ?? null,
          ownSiteManualContent: input.ownSiteUrl ? (manual[input.ownSiteUrl] ?? null) : null,
          uploadedLogoUrl,
          uploadedImageUrls,
          customerBrief: input.customerBrief?.trim() ? input.customerBrief.trim() : null,
          designStyle: input.designStyle,
        });
        await insertCompetitorUrls(projectId, input.competitorUrls, manual);
        return { projectId };
      }),

    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const project = await getProjectById(input.id);
        if (!project || project.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        await deleteProject(input.id);
        return { success: true };
      }),

    updateHtml: protectedProcedure
      .input(z.object({ projectId: z.number(), htmlContent: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        await updateGeneratedWebsiteHtml(input.projectId, input.htmlContent);
        return { success: true };
      }),

    reviseViaChat: protectedProcedure
      .input(
        z.object({
          projectId: z.number(),
          message: z.string().min(1).max(2000),
          attachedImage: z
            .object({
              dataUrl: z.string().max(MAX_ATTACHED_IMAGE_DATA_URL_LENGTH),
              mimeType: z.string(),
            })
            .nullable()
            .default(null),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        const website = await getGeneratedWebsite(input.projectId);
        if (!website) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Für dieses Projekt wurde noch keine Website generiert.",
          });
        }
        if (input.attachedImage) {
          try {
            validateAttachedImage(input.attachedImage);
          } catch (err) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: err instanceof Error ? err.message : "Ungültiges Bild.",
            });
          }
        }

        const provider = (project.llmProvider ?? "claude") as "gemini" | "claude";
        const result = await reviseWebsiteViaChat(
          website.htmlContent,
          input.message,
          provider,
          input.attachedImage
        );
        await upsertGeneratedWebsite(
          input.projectId,
          result.htmlContent,
          result.configJson,
          "chat_revision"
        );

        // Ohne Download-Recht kein Roh-HTML zurück; der Client lädt die Vorschau neu.
        const entitled = await hasDownloadRight(project.id, ctx.user.id);
        return { reply: result.reply, htmlContent: entitled ? result.htmlContent : null };
      }),

    /** P1-03: gesicherte Vorversionen der Website (neueste zuerst). */
    revisions: protectedProcedure
      .input(z.object({ projectId: z.number() }))
      .query(async ({ ctx, input }) => {
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        return listWebsiteRevisions(input.projectId);
      }),

    restoreRevision: protectedProcedure
      .input(z.object({ projectId: z.number(), revisionId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const project = await getProjectById(input.projectId);
        if (!project || project.userId !== ctx.user.id) {
          throw new TRPCError({ code: "NOT_FOUND" });
        }
        const restored = await restoreWebsiteRevision(input.projectId, input.revisionId);
        if (!restored) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Version nicht gefunden." });
        }
        const entitled = await hasDownloadRight(project.id, ctx.user.id);
        return { htmlContent: entitled ? restored.htmlContent : null };
      }),
  }),
});

export type AppRouter = typeof appRouter;

// ─── SSE Analysis Route (Express, not tRPC) ───────────────────────────────────
// Registered in server/_core/index.ts via registerAnalysisRoute()

import type { Express, Request, Response } from "express";
import { ANON_COOKIE_NAME } from "@shared/const";
import { parse as parseCookieHeader } from "cookie";
import { pageFromManualContent, scrapeOwnSite, scrapePage } from "./scraper";

/** Kundentaugliche Fehlermeldung beim Seitenabruf (keine Stacktraces, kein „Error:"-Präfix). */
function scrapeErrorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
import { analyzeCompetitors, resolveTheme } from "./pipeline";
import { buildSiteFromAnalysis } from "./site/buildFromAnalysis";
import { runBenchmark, type ExternalTarget } from "./benchmark";
import { motorAktiv, motorJobAnlegen } from "./motor/motorJobs";

/** Extracted from registerAnalysisRoute so it can be unit/e2e-tested directly with mock req/res, without spinning up a real Express server. */
export async function handleAnalyzeRequest(
  req: Request,
  res: Response
): Promise<void> {
  let userId: number | null = null;
  try {
    const user = await authService.authenticateRequest(req);
    userId = user.id;
  } catch {
    userId = null;
  }

  const cookies = parseCookieHeader(req.headers.cookie ?? "");
  const anonymousId = cookies[ANON_COOKIE_NAME] ?? null;

  const projectId = parseInt(req.params.projectId ?? "0", 10);
  if (!projectId) {
    res.status(400).json({ error: "Invalid projectId" });
    return;
  }

  const project = await getProjectById(projectId);
  const owns =
    !!project &&
    (userId !== null
      ? project.userId === userId
      : project.userId === null && project.anonymousId === anonymousId);
  if (!project || !owns) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  // Demo-Kontingent: Lauf reservieren, bevor irgendetwas Teures passiert.
  const accessCode = accessCodeFromCookies(req.headers.cookie);
  if (!(await reserveAnalysisRun(accessCode))) {
    res.status(429).json({
      error: "Das Kontingent dieser Demo ist ausgeschöpft.",
      code: "DEMO_QUOTA",
    });
    return;
  }

  // P1-05: ein Lauf je Projekt. Läuft bereits / ist fertig -> 409, kein Scraping, kein LLM-Aufruf.
  const claimed = await claimProjectForAnalysis(projectId);
  if (!claimed) {
    await releaseAnalysisRun(accessCode);
    res.status(409).json({
      error: "Analyse läuft bereits oder ist abgeschlossen.",
      status: project.status,
    });
    return;
  }

  // SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  /**
   * Lange KI-Phasen melden sich alle 6 s mit dem tatsächlichen Arbeitsschritt und einem langsam
   * steigenden Fortschritt (nie über `to`), damit niemand denkt, es hänge. Hält zugleich die SSE-Verbindung offen.
   */
  const withHeartbeat = async <T,>(
    step: "analyzing" | "generating",
    from: number,
    to: number,
    expectedSeconds: number,
    messages: string[],
    fn: () => Promise<T>
  ): Promise<T> => {
    const started = Date.now();
    let i = 0;
    const timer = setInterval(() => {
      const elapsed = (Date.now() - started) / 1000;
      const share = Math.min(0.95, elapsed / expectedSeconds);
      i = Math.min(i + 1, messages.length - 1);
      send("status", { step, message: messages[i], progress: Math.round(from + (to - from) * share), heartbeat: true });
    }, 6000);
    try {
      return await fn();
    } finally {
      clearInterval(timer);
    }
  };

  try {
    // ── Step 0: Own-site scraping (separate from competitors) ──────────────
    let ownSiteContent: Awaited<ReturnType<typeof scrapeOwnSite>> | null = null;
    if (project.ownSiteUrl) {
      send("status", {
        step: "scraping",
        message: "Scrappe deine eigene Website…",
        progress: 2,
      });
      try {
        ownSiteContent = await scrapeOwnSite(project.ownSiteUrl, project.ownSiteManualContent);
        await updateProjectOwnSiteData(projectId, ownSiteContent);
      } catch (err) {
        send("warning", {
          url: project.ownSiteUrl,
          message: `Eigene Website konnte nicht gelesen werden: ${scrapeErrorText(err)}`,
        });
      }
    }

    // ── Step 1: Scraping ──────────────────────────────────────────────────
    await updateProjectStatus(projectId, "scraping");
    const urlRows = await getCompetitorUrlsByProject(projectId);

    send("status", {
      step: "scraping",
      message: "Starte Scraping der Mitbewerber-URLs…",
      progress: 5,
    });

    const scrapedPages: Awaited<ReturnType<typeof scrapePage>>[] = [];
    for (let i = 0; i < urlRows.length; i++) {
      const row = urlRows[i];
      if (!row) continue;
      send("status", {
        step: "scraping",
        message: `Scrappe ${row.url}…`,
        progress: 5 + Math.round(((i + 1) / urlRows.length) * 30),
      });
      try {
        const page = row.manualContent?.trim()
          ? await pageFromManualContent(row.url, row.manualContent)
          : await scrapePage(row.url);
        await updateCompetitorUrlScraped(row.id, page.title, page.fullText);
        scrapedPages.push(page);
        send("scraped", {
          url: row.url,
          title: page.title,
          headlines: page.headlines.slice(0, 3),
        });
      } catch (err) {
        send("warning", {
          url: row.url,
          message: `Konnte nicht gelesen werden: ${scrapeErrorText(err)}`,
        });
      }
    }

    if (scrapedPages.length === 0) {
      throw new Error("Keine URLs konnten gescrapt werden.");
    }

    // ── Step 2: Analysis ──────────────────────────────────────────────────
    await updateProjectStatus(projectId, "analyzing");
    send("status", {
      step: "analyzing",
      message: "Analysiere Inhalte mit KI…",
      progress: 40,
    });

    const provider = (project.llmProvider ?? "claude") as "gemini" | "claude";
    send("status", {
      step: "analyzing",
      message: `Analysiere mit ${provider === "gemini" ? "Gemini" : "Claude"}…`,
      progress: 42,
    });

    const insights = await withHeartbeat(
      "analyzing",
      42,
      64,
      35,
      [
        "Analysiere Inhalte mit KI…",
        "Keyword-Recherche: Suchbegriffe und Suchintentionen der Wettbewerber…",
        "Vergleiche Positionierung, USPs und Tonalität…",
        "Bewerte Seitenstruktur und Handlungsaufforderungen…",
        "Ermittle Lücken, in denen deine Website gewinnen kann…",
      ],
      () => analyzeCompetitors(scrapedPages, provider)
    );
    await upsertAnalysisResult(projectId, insights);

    send("analysis", { insights });
    send("status", {
      step: "analyzing",
      message: "Analyse abgeschlossen.",
      progress: 65,
    });

    // ── D-014: Meisterwerk-Motor statt Compiler (Regel R1: nichts unter BWA-Niveau ausliefern) ──
    if (motorAktiv()) {
      await updateProjectStatus(projectId, "generating");
      const job = await motorJobAnlegen(
        {
          projekt_id: projectId,
          firma: project.name,
          eigene_url: project.ownSiteUrl ?? null,
          mitbewerber_urls: urlRows.map((r) => r.url),
          kundenwunsch: project.customerBrief ?? null,
          designstil: isDesignStyleChoice(project.designStyle) ? project.designStyle : "auto",
          analyse_app: insights,
        },
        { logo: project.uploadedLogoUrl ?? null, bilder: project.uploadedImageUrls ?? [] }
      );
      console.log(`[motor] Projekt ${projectId}: Job ${job} angelegt`);
      send("status", {
        step: "generating",
        message:
          "Ihre Website wird jetzt im Meisterwerk-Verfahren gebaut und unabhängig geprüft (in der Regel einige Stunden). " +
          "Sie können diese Seite schließen – die Vorschau erscheint hier, sobald sie die Qualitätsprüfung bestanden hat.",
        progress: 70,
      });
      send("done", { projectId, motor: true });
      return;
    }

    // ── Step 3: Generation ────────────────────────────────────────────────
    await updateProjectStatus(projectId, "generating");
    send("status", {
      step: "generating",
      message: `Generiere Website mit ${provider === "gemini" ? "Gemini" : "Claude"}…`,
      progress: 70,
    });

    const theme = resolveTheme(
      {
        colorMode: project.colorMode ?? "manual",
        backgroundColor: project.backgroundColor ?? null,
        accentColors: project.accentColors ?? null,
      },
      scrapedPages,
      project.ownSiteUrl ?? null
    );
    // Markenfarben der EIGENEN Website (separat gescrapt; resolveTheme kennt nur Wettbewerberseiten
    // und fiel deshalb auf Standard-Gold zurück — Befund Rodloff 29.11.2026).
    if ((project.colorMode ?? "manual") === "extract" && ownSiteContent?.brandColors?.length) {
      theme.accentColors = ownSiteContent.brandColors;
    }
    if (project.uploadedLogoUrl) theme.logoUrl = project.uploadedLogoUrl;
    if (project.uploadedImageUrls?.length) {
      theme.images = [...project.uploadedImageUrls, ...theme.images];
    }

    // D-007: KI liefert nur das SiteModel, der Compiler baut die mehrseitige Website.
    const site = await withHeartbeat(
      "generating",
      70,
      90,
      110,
      [
        "Plane Seitenstruktur und Navigation…",
        "Schreibe die Startseite (answer-first, belegte Aussagen)…",
        "Schreibe Leistungsseiten je Suchintention…",
        "Erstelle FAQ aus echten Kundenfragen…",
        "Prüfe jede Aussage gegen Belege von deiner Website…",
        "Setze SEO-/GEO-Grundlagen: Meta, strukturierte Daten, llms.txt…",
        "Baue Seiten, Animation und Mobilansicht…",
      ],
      () => buildSiteFromAnalysis({
      projectName: project.name,
      uploadedLogoUrl: project.uploadedLogoUrl ?? null,
      uploadedImageUrls: project.uploadedImageUrls ?? null,
      ownSiteUrl: project.ownSiteUrl ?? null,
      ownSite: ownSiteContent,
      insights,
      theme,
      provider,
      customerBrief: project.customerBrief ?? null,
      designStyle: isDesignStyleChoice(project.designStyle) ? project.designStyle : null,
    })
    );
    const sd = site.generation.styleDecision;
    if (sd) {
      send("status", {
        step: "generating",
        message:
          sd.by === "kunde"
            ? `Designstil: ${designStyleInfo(sd.style).label}`
            : `Designstil von Claude gewählt: ${designStyleInfo(sd.style).label} – ${sd.reason}`,
        progress: 91,
      });
    }
    if (site.generation.removed.length > 0) {
      send("warning", {
        message: `${site.generation.removed.length} unbelegte Aussage(n) entfernt (keine erfundenen Zahlen/Kundenstimmen).`,
      });
    }
    send("status", {
      step: "generating",
      message: `${site.artifact.routes.length} Seiten gebaut, speichere Vorschau…`,
      progress: 92,
    });
    await saveSiteBuild(projectId, site.artifact);

    // Vorher/Nachher-Benchmark: rein deterministisch (kein KI-Aufruf, kein Kontingent). Darf den Lauf nie scheitern lassen.
    try {
      send("status", {
        step: "generating",
        message: "Messe SEO- und KI-Such-Bereitschaft (eigene Seite, Wettbewerber, neue Website)…",
        progress: 94,
      });
      const hostLabel = (u: string) => {
        try {
          return new URL(u).hostname.replace(/^www\./, "");
        } catch {
          return u;
        }
      };
      const targets: ExternalTarget[] = [];
      if (project.ownSiteUrl) targets.push({ rolle: "eigene", label: `Ihre Seite heute (${hostLabel(project.ownSiteUrl)})`, url: project.ownSiteUrl });
      for (const row of urlRows) targets.push({ rolle: "wettbewerber", label: hostLabel(row.url), url: row.url });
      const benchmark = await Promise.race([
        runBenchmark({ artifact: site.artifact, artifactLabel: "Neue Website", targets }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Zeitüberschreitung (60 s)")), 60_000)),
      ]);
      await saveBenchmark(projectId, site.artifact.buildHash, benchmark);
      send("benchmark", benchmark);
    } catch (err) {
      send("warning", {
        message: `SEO-/GEO-Vergleich konnte nicht berechnet werden: ${err instanceof Error ? err.message : String(err)}`,
      });
    }

    await updateProjectStatus(projectId, "done");

    send("status", {
      step: "done",
      message: "Website erfolgreich generiert!",
      progress: 100,
    });
    send("done", { projectId });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await updateProjectStatus(projectId, "error", message);
    send("error", { message });
  } finally {
    res.end();
  }
}

export function registerAnalysisRoute(app: Express) {
  app.get("/api/analyze/:projectId", handleAnalyzeRequest);
}

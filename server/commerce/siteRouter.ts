import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { SiteArtifact } from "@shared/siteModel";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { getActiveEntitlement, getGeneratedWebsite, getLatestSiteBuild, getProjectById } from "../db";
import { PREVIEW_TOKEN_TTL_MS, signPreviewToken } from "../preview/token";
import { canAccessProject } from "./access";
import { CheckoutConfigError, createCheckoutSession } from "./checkout";
import { getOffers } from "./offers";
import { getCommerceConfig, getStripe } from "./stripeClient";

async function loadOwnedProject(projectId: number, ctx: Parameters<typeof canAccessProject>[1]) {
  const project = await getProjectById(projectId);
  if (!project || !canAccessProject(project, ctx)) throw new TRPCError({ code: "NOT_FOUND" });
  return project;
}

export const siteRouter = router({
  /**
   * Liefert eine URL mit frischem Token zum neuesten Build (Seitenliste inklusive). Projekte ohne Build, aber mit
   * Legacy-HTML, bekommen ein "legacy"-Token: das HTML wird über denselben Gateway ausgeliefert, nie als JSON.
   */
  previewUrl: publicProcedure.input(z.object({ projectId: z.number().int() })).query(async ({ ctx, input }) => {
    const project = await loadOwnedProject(input.projectId, ctx);
    const userId = ctx.user?.id ?? null;
    const build = await getLatestSiteBuild(project.id);

    let kind: "build" | "legacy";
    let buildId = 0;
    let routes: string[] = [""];
    let buildHash: string | null = null;
    if (build) {
      kind = "build";
      buildId = build.id;
      buildHash = build.buildHash;
      routes = (JSON.parse(build.artifact) as SiteArtifact).routes;
    } else if (await getGeneratedWebsite(project.id)) {
      kind = "legacy";
    } else {
      return { kind: "none" as const };
    }

    let token: string;
    try {
      token = signPreviewToken({ b: buildId, k: kind, p: project.id, u: userId });
    } catch {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Vorschau ist nicht konfiguriert." });
    }
    const origin = (process.env.PREVIEW_ORIGIN ?? "").trim().replace(/\/+$/, "");
    return {
      kind,
      url: `${origin}/preview/${token}/`,
      expiresAt: Date.now() + PREVIEW_TOKEN_TTL_MS,
      routes,
      buildId: kind === "build" ? buildId : null,
      buildHash,
      status: build?.status ?? null,
    };
  }),

  /** Preise live aus Stripe; ohne Schlüssel `{ connected: false }` (UI: "Zahlung nicht verbunden", Kauf deaktiviert). */
  offers: publicProcedure.query(async () => getOffers()),

  checkout: protectedProcedure
    .input(z.object({ projectId: z.number().int(), offer: z.enum(["onetime", "care"]) }))
    .mutation(async ({ ctx, input }) => {
      const project = await getProjectById(input.projectId);
      if (!project || project.userId !== ctx.user.id) throw new TRPCError({ code: "NOT_FOUND" });
      const config = getCommerceConfig();
      const stripe = getStripe(config);
      if (!stripe) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Zahlung nicht verbunden." });
      const build = await getLatestSiteBuild(project.id);
      if (!build) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Für dieses Projekt gibt es noch keinen kaufbaren Build." });
      }
      const kind = input.offer === "onetime" ? "download" : "care";
      if (await getActiveEntitlement(project.id, ctx.user.id, kind)) {
        throw new TRPCError({ code: "CONFLICT", message: "Dieses Angebot ist für das Projekt bereits aktiv." });
      }
      const appUrl = config.appUrl || `${ctx.req.protocol}://${ctx.req.get("host")}`;
      try {
        // Es gibt bewusst keinen Eingabeweg für Preis, Betrag oder Preis-ID: der Preis kommt aus der Server-Umgebung.
        return await createCheckoutSession(
          stripe,
          {
            offer: input.offer,
            userId: ctx.user.id,
            userEmail: ctx.user.email ?? null,
            projectId: project.id,
            buildId: build.id,
            buildHash: build.buildHash,
            appUrl,
          },
          config
        );
      } catch (err) {
        if (err instanceof CheckoutConfigError) {
          throw new TRPCError({ code: "PRECONDITION_FAILED", message: err.message });
        }
        console.error("[checkout] Stripe-Fehler:", err instanceof Error ? err.message : err);
        throw new TRPCError({ code: "BAD_GATEWAY", message: "Der Bezahlvorgang konnte nicht gestartet werden." });
      }
    }),

  entitlements: publicProcedure.input(z.object({ projectId: z.number().int() })).query(async ({ ctx, input }) => {
    const project = await loadOwnedProject(input.projectId, ctx);
    if (!ctx.user) return { download: false, care: false, purchasedBuildHash: null as string | null };
    const [download, care] = await Promise.all([
      getActiveEntitlement(project.id, ctx.user.id, "download"),
      getActiveEntitlement(project.id, ctx.user.id, "care"),
    ]);
    return { download: !!download, care: !!care, purchasedBuildHash: download?.buildHash ?? null };
  }),
});

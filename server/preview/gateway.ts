import { randomBytes } from "crypto";
import type { Express, Request, Response } from "express";
import type { SiteArtifact, SiteFile } from "@shared/siteModel";
import { normalizePreviewPath } from "./paths";
import { injectPreview, previewHeaders, rewriteCssUrls } from "./inject";
import { verifyPreviewToken } from "./token";

export interface PreviewDeps {
  getSiteBuild(id: number): Promise<{ id: number; projectId: number; artifact: string } | undefined>;
  /** Legacy-HTML (generated_websites) für Projekte ohne Build. */
  getLegacyHtml(projectId: number): Promise<string | undefined>;
  /** Secret-Override für Tests; sonst ENV.cookieSecret (JWT_SECRET). */
  secret?: string;
}

type FileMap = Map<string, SiteFile>;

const MAX_CACHED_BUILDS = 16;
/** Builds sind unveränderlich (Hash), daher ist Caching nach buildId sicher. */
const buildCache = new Map<number, FileMap>();

function toFileMap(artifact: SiteArtifact): FileMap {
  const map: FileMap = new Map();
  for (const f of artifact.files) map.set(f.path, f);
  return map;
}

function remember(id: number, map: FileMap) {
  buildCache.set(id, map);
  if (buildCache.size > MAX_CACHED_BUILDS) {
    const oldest = buildCache.keys().next().value;
    if (oldest !== undefined) buildCache.delete(oldest);
  }
}

export function clearPreviewCache() {
  buildCache.clear();
}

function plain(res: Response, status: number, text: string, headers: Record<string, string>) {
  res.status(status).set(headers).type("text/plain; charset=utf-8").send(text);
}

function bodyOf(file: SiteFile): Buffer {
  return file.encoding === "base64" ? Buffer.from(file.content, "base64") : Buffer.from(file.content, "utf8");
}

function sendFile(
  res: Response,
  status: number,
  file: SiteFile,
  ctx: { prefix: string; legacy: boolean; headers: Record<string, string>; nonce?: string }
) {
  const ct = file.contentType.replace(/[\r\n]/g, "");
  res.status(status).set(ctx.headers);
  if (/^text\/html/i.test(ct)) {
    const html = injectPreview(file.content, { prefix: ctx.prefix, nonce: ctx.nonce });
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } else if (/^text\/css/i.test(ct) && file.encoding === "utf8") {
    res.setHeader("Content-Type", "text/css; charset=utf-8");
    res.send(rewriteCssUrls(file.content, ctx.prefix));
  } else {
    res.setHeader("Content-Type", ct);
    res.send(bodyOf(file));
  }
}

export function createPreviewHandler(deps: PreviewDeps) {
  return async function previewHandler(req: Request, res: Response) {
    const url = req.originalUrl.split("?")[0];
    const m = url.match(/^\/preview\/([^/]+)(\/.*)?$/);
    const baseHeaders = previewHeaders();
    if (!m) return plain(res, 404, "Nicht gefunden", baseHeaders);
    const token = m[1];
    const rest = m[2] ?? "/";

    const payload = verifyPreviewToken(token, { secret: deps.secret });
    if (!payload) return plain(res, 403, "Vorschau-Link ungültig oder abgelaufen.", baseHeaders);

    const legacy = payload.k === "legacy";
    const nonce = legacy ? randomBytes(16).toString("base64") : undefined;
    const headers = previewHeaders({ nonce });
    const prefix = `/preview/${token}/`;

    let files: FileMap | undefined;
    try {
      if (legacy) {
        const html = await deps.getLegacyHtml(payload.p);
        if (html === undefined) return plain(res, 404, "Nicht gefunden", headers);
        files = new Map([["index.html", { path: "index.html", contentType: "text/html", content: html, encoding: "utf8" }]]);
      } else {
        files = buildCache.get(payload.b);
        if (!files) {
          const build = await deps.getSiteBuild(payload.b);
          if (!build || build.projectId !== payload.p) return plain(res, 404, "Nicht gefunden", headers);
          files = toFileMap(JSON.parse(build.artifact) as SiteArtifact);
          remember(payload.b, files);
        }
        // Cache-Treffer: buildId+projectId sind durch den HMAC-Token gebunden und wurden beim Erstladen gegen die DB geprüft.
      }
    } catch (err) {
      console.error("[preview] Laden fehlgeschlagen:", err instanceof Error ? err.message : err);
      return plain(res, 500, "Vorschau derzeit nicht verfügbar.", headers);
    }

    const rel = normalizePreviewPath(rest);
    if (rel === null) return plain(res, 404, "Nicht gefunden", headers);

    const wantsDir = rel === "" || rel.endsWith("/");
    const candidate = wantsDir ? `${rel}index.html` : rel;
    const file = files.get(candidate);
    if (file) return sendFile(res, 200, file, { prefix, legacy, headers, nonce });

    // /leistungen  ->  /leistungen/ (relative Links der Unterseite brauchen den abschließenden Schrägstrich)
    if (!wantsDir && files.has(`${rel}/index.html`)) {
      res.status(302).set(headers).set("Location", `${prefix}${rel}/`).end();
      return;
    }

    const notFound = files.get("404.html");
    if (notFound) return sendFile(res, 404, notFound, { prefix, legacy, headers, nonce });
    return plain(res, 404, "Nicht gefunden", headers);
  };
}

export function registerPreviewRoute(app: Express, deps?: PreviewDeps) {
  const resolved: PreviewDeps =
    deps ??
    {
      async getSiteBuild(id) {
        const { getSiteBuild } = await import("../db");
        return getSiteBuild(id);
      },
      async getLegacyHtml(projectId) {
        const { getGeneratedWebsite } = await import("../db");
        return (await getGeneratedWebsite(projectId))?.htmlContent;
      },
    };
  // Regex-Route, damit der Pfad roh (nicht von Express dekodiert) aus originalUrl gelesen werden kann.
  app.get(/^\/preview\/[^/]+(\/.*)?$/, createPreviewHandler(resolved));
}

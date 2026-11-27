import type { Express, Request, Response } from "express";
import { strToU8, zipSync } from "fflate";
import type { SiteArtifact } from "@shared/siteModel";

const README = (name: string, hash: string) => `${name}
${"=".repeat(Math.max(name.length, 8))}

Dieses Archiv enthaelt die fertige, statische Website (Build ${hash.slice(0, 12)}).

So veroeffentlichen Sie sie
1. Laden Sie ALLE Dateien dieses Archivs mit unveraenderter Ordnerstruktur in das Hauptverzeichnis
   Ihres Webspace oder statischen Hostings hoch. index.html muss im Wurzelverzeichnis Ihrer Domain liegen.
2. Aktivieren Sie HTTPS fuer Ihre Domain.
3. Hinterlegen Sie, falls Ihr Hoster das erlaubt, 404.html als Fehlerseite.
4. Pruefen Sie nach dem Hochladen alle Unterseiten, Bilder und die Animationen im Browser.

Hinweise
- Das Archiv enthaelt keine Zugangsdaten, Schluessel oder Konfigurationen Ihres Hosters.
- Falls Ihre Seite ein Kontaktformular enthaelt, braucht es bei statischem Hosting ein Formular-Backend
  oder einen Dienst Ihrer Wahl; ohne den bleibt das Absenden ohne Wirkung.
- Dies ist die gekaufte Fassung. Spaetere Aenderungen im Tool erzeugen neue Builds mit eigenem Hash.
`;

function toBytes(file: SiteArtifact["files"][number]): Uint8Array {
  return file.encoding === "base64" ? new Uint8Array(Buffer.from(file.content, "base64")) : strToU8(file.content);
}

/** Pfad im ZIP: relativ, ohne "..", ohne Backslash/Laufwerk/NUL (Zip-Slip-Schutz). */
function safeZipPath(p: string): string | null {
  if (!p || p.startsWith("/") || /[\\\0]/.test(p) || /^[a-zA-Z]:/.test(p)) return null;
  const parts = p.split("/");
  if (parts.some(s => s === "" || s === "." || s === "..")) return null;
  return p;
}

/** ZIP des Artefakts OHNE Preview-Injektion (die entsteht nur beim Ausliefern der Vorschau) plus README.txt. */
export function buildSiteZip(artifact: SiteArtifact, projectName: string): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const f of artifact.files) {
    const p = safeZipPath(f.path);
    if (p) entries[p] = toBytes(f);
  }
  entries["README.txt"] = strToU8(README(projectName.replace(/[\r\n]/g, " ").slice(0, 120), artifact.buildHash));
  return zipSync(entries, { level: 6 });
}

export interface DownloadDeps {
  /** Eingeloggter Nutzer aus dem Session-Cookie oder null. */
  authenticate(req: Request): Promise<{ id: number } | null>;
  getProjectById(id: number): Promise<{ id: number; userId: number | null; name: string } | undefined>;
  getActiveEntitlement(
    projectId: number,
    userId: number,
    kind: "download"
  ): Promise<{ buildId: number; buildHash: string } | undefined>;
  getSiteBuild(id: number): Promise<{ id: number; projectId: number; buildHash: string; artifact: string } | undefined>;
}

export function createDownloadHandler(deps: DownloadDeps) {
  return async function downloadHandler(req: Request, res: Response) {
    try {
      await handle(req, res);
    } catch (err) {
      console.error("[download] fehlgeschlagen:", err instanceof Error ? err.message : err);
      if (!res.headersSent) res.status(500).json({ error: "Download derzeit nicht verfügbar" });
    }
  };

  async function handle(req: Request, res: Response) {
    res.setHeader("Cache-Control", "no-store");
    const projectId = Number(req.params.projectId);
    if (!Number.isInteger(projectId) || projectId <= 0) {
      res.status(404).json({ error: "Nicht gefunden" });
      return;
    }
    const user = await deps.authenticate(req);
    if (!user) {
      res.status(401).json({ error: "Anmeldung erforderlich" });
      return;
    }
    const project = await deps.getProjectById(projectId);
    if (!project || project.userId !== user.id) {
      res.status(403).json({ error: "Kein Zugriff" });
      return;
    }
    const ent = await deps.getActiveEntitlement(projectId, user.id, "download");
    if (!ent) {
      res.status(402).json({ error: "Download erst nach Kauf (Einmalkauf inkl. Download) freigeschaltet" });
      return;
    }
    // Genau der gekaufte Build, nicht "der neueste"
    const build = await deps.getSiteBuild(ent.buildId);
    if (!build || build.projectId !== projectId || build.buildHash !== ent.buildHash) {
      res.status(409).json({ error: "Gekaufter Build nicht verfügbar" });
      return;
    }
    const zip = buildSiteZip(JSON.parse(build.artifact) as SiteArtifact, project.name);
    const filename = `website-${projectId}-${build.buildHash.slice(0, 8)}.zip`;
    res
      .status(200)
      .set({
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Content-Type-Options": "nosniff",
      })
      .send(Buffer.from(zip));
  }
}

export function registerDownloadRoute(app: Express, deps?: DownloadDeps) {
  const resolved: DownloadDeps =
    deps ??
    {
      async authenticate(req) {
        const { auth } = await import("../_core/auth");
        try {
          return await auth.authenticateRequest(req);
        } catch {
          return null;
        }
      },
      async getProjectById(id) {
        const { getProjectById } = await import("../db");
        return getProjectById(id);
      },
      async getActiveEntitlement(projectId, userId, kind) {
        const { getActiveEntitlement } = await import("../db");
        return getActiveEntitlement(projectId, userId, kind);
      },
      async getSiteBuild(id) {
        const { getSiteBuild } = await import("../db");
        return getSiteBuild(id);
      },
    };
  app.get("/api/site/:projectId/download", createDownloadHandler(resolved));
}

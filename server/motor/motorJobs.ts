/**
 * Meisterwerk-Motor (D-014): Statt des Compilers baut Claude Code die Website (Container cwb-motor auf S3).
 * Die App legt nur einen Job an (eingabe.json + Kunden-Uploads, status=neu). Der Sammler holt alte Seite und
 * Mitbewerber, der Motor baut und prüft sich selbst (bericht.json). Diese Datei übernimmt fertige Ergebnisse
 * als SiteBuild. Unter Standard (status=fehler) wird NICHTS ausgeliefert – kein Rückfall auf den Compiler
 * (Regel R1 in CLAUDE.md, Dennis 05.12.2026).
 */
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { SITE_MODEL_VERSION, type SiteArtifact, type SiteFile } from "../../shared/siteModel";
import { UPLOAD_DIR } from "../storage";

export const MOTOR_UID = 1000;
const MAX_DATEI = 12 * 1024 * 1024;
const MAX_GESAMT = 80 * 1024 * 1024;

export function motorJobsDir(): string | null {
  const d = process.env.MOTOR_JOBS_DIR?.trim();
  return d ? d : null;
}

export function motorAktiv(): boolean {
  return motorJobsDir() !== null;
}

export interface MotorEingabe {
  projekt_id: number;
  firma: string;
  eigene_url: string | null;
  mitbewerber_urls: string[];
  kundenwunsch: string | null;
  designstil: string;
  analyse_app: unknown;
}

const JOB_RE = /^p(\d+)-(\d+)$/;

/** Upload-URL (".../uploads/<key>") -> Datei im Upload-Verzeichnis, nur innerhalb von UPLOAD_DIR. */
export function uploadPfad(url: string): string | null {
  const m = url.match(/\/uploads\/([^?#]+)$/);
  if (!m?.[1]) return null;
  const key = decodeURIComponent(m[1]);
  const voll = path.resolve(UPLOAD_DIR, key);
  return voll.startsWith(path.resolve(UPLOAD_DIR) + path.sep) ? voll : null;
}

async function chownRekursiv(p: string): Promise<void> {
  await fs.chown(p, MOTOR_UID, MOTOR_UID).catch(() => undefined);
  const st = await fs.stat(p);
  if (!st.isDirectory()) return;
  for (const n of await fs.readdir(p)) await chownRekursiv(path.join(p, n));
}

export async function motorJobAnlegen(
  eingabe: MotorEingabe,
  uploads: { logo: string | null; bilder: string[] }
): Promise<string> {
  const basis = motorJobsDir();
  if (!basis) throw new Error("Motor nicht konfiguriert (MOTOR_JOBS_DIR)");
  const name = `p${eingabe.projekt_id}-${Date.now()}`;
  const dir = path.join(basis, name);
  await fs.mkdir(path.join(dir, "quellen", "uploads"), { recursive: true });
  const kopiert: string[] = [];
  const alle = [...(uploads.logo ? [uploads.logo] : []), ...uploads.bilder];
  for (let i = 0; i < alle.length; i++) {
    const url = alle[i]!;
    const quelle = uploadPfad(url);
    if (!quelle) continue;
    const ziel = `${i === 0 && uploads.logo ? "logo-upload" : `upload-${i}`}${path.extname(quelle).toLowerCase()}`;
    try {
      await fs.copyFile(quelle, path.join(dir, "quellen", "uploads", ziel));
      kopiert.push(`quellen/uploads/${ziel}`);
    } catch {
      // fehlende Upload-Datei: Lauf geht ohne sie weiter
    }
  }
  await fs.writeFile(
    path.join(dir, "eingabe.json"),
    JSON.stringify({ ...eingabe, uploads: kopiert, logo_vom_kunden: Boolean(uploads.logo) }, null, 1)
  );
  await fs.writeFile(path.join(dir, "status"), "neu");
  await chownRekursiv(dir);
  return name;
}

export interface MotorStand {
  job: string;
  status: string;
  seit: string | null;
}

/** Jüngster Job eines Projekts (oder null). */
export async function motorStand(projectId: number): Promise<MotorStand | null> {
  const basis = motorJobsDir();
  if (!basis) return null;
  const namen = (await fs.readdir(basis).catch(() => [] as string[]))
    .map((n) => ({ n, m: n.match(JOB_RE) }))
    .filter((x) => x.m && Number(x.m[1]) === projectId)
    .sort((a, b) => Number(b.m![2]) - Number(a.m![2]));
  const j = namen[0]?.n;
  if (!j) return null;
  const lies = (f: string) => fs.readFile(path.join(basis, j, f), "utf8").then((s) => s.trim()).catch(() => null);
  return { job: j, status: (await lies("status")) ?? "unbekannt", seit: await lies("start") };
}

const TYPEN: Record<string, string> = {
  ".html": "text/html", ".htm": "text/html", ".css": "text/css", ".js": "application/javascript",
  ".mjs": "application/javascript", ".json": "application/json", ".md": "text/markdown", ".txt": "text/plain",
  ".xml": "application/xml", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".mp4": "video/mp4", ".webm": "video/webm",
  ".ics": "text/calendar",
};
const TEXT = /^(text\/|application\/(javascript|json|xml)|image\/svg\+xml)/;

/** Liest dist/ rekursiv als SiteArtifact. Wirft bei fehlender index.html oder Größenüberschreitung. */
export async function distAlsArtifact(dist: string): Promise<SiteArtifact> {
  const files: SiteFile[] = [];
  let gesamt = 0;
  const lauf = async (rel: string) => {
    for (const e of await fs.readdir(path.join(dist, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) continue; // nie Links folgen
      if (e.isDirectory()) {
        await lauf(r);
        continue;
      }
      if (!e.isFile()) continue;
      const typ = TYPEN[path.extname(e.name).toLowerCase()];
      if (!typ) continue;
      const buf = await fs.readFile(path.join(dist, r));
      if (buf.length > MAX_DATEI) continue;
      gesamt += buf.length;
      if (gesamt > MAX_GESAMT) throw new Error(`Motor-Ergebnis zu groß (> ${MAX_GESAMT / 1024 / 1024} MB)`);
      const text = TEXT.test(typ);
      files.push({ path: r, contentType: typ, encoding: text ? "utf8" : "base64", content: text ? buf.toString("utf8") : buf.toString("base64") });
    }
  };
  await lauf("");
  if (!files.some((f) => f.path === "index.html")) throw new Error("Motor-Ergebnis ohne index.html");
  files.sort((a, b) => a.path.localeCompare(b.path));
  const h = createHash("sha256");
  for (const f of files) h.update(f.path).update("\0").update(f.content).update("\0");
  const routes = files
    .filter((f) => f.path === "index.html" || f.path.endsWith("/index.html"))
    .map((f) => f.path.replace(/\/?index\.html$/, ""));
  return { modelVersion: SITE_MODEL_VERSION, buildHash: h.digest("hex"), files, routes };
}

export interface MotorPollerDeps {
  saveSiteBuild(projectId: number, artifact: SiteArtifact): Promise<unknown>;
  updateProjectStatus(id: number, status: "done" | "error", errorMessage?: string): Promise<void>;
  log?: (msg: string) => void;
}

/** Ein Durchlauf: übernimmt fertige Jobs und meldet gescheiterte. Idempotent über die Datei "uebernommen". */
export async function motorPollerEinmal(deps: MotorPollerDeps): Promise<void> {
  const basis = motorJobsDir();
  if (!basis) return;
  const log = deps.log ?? ((m: string) => console.log(`[motor] ${m}`));
  for (const name of await fs.readdir(basis).catch(() => [] as string[])) {
    const m = name.match(JOB_RE);
    if (!m) continue;
    const dir = path.join(basis, name);
    const erledigt = await fs.stat(path.join(dir, "uebernommen")).then(() => true, () => false);
    if (erledigt) continue;
    const status = (await fs.readFile(path.join(dir, "status"), "utf8").catch(() => "")).trim();
    const projectId = Number(m[1]);
    if (status === "fertig") {
      try {
        const artifact = await distAlsArtifact(path.join(dir, "projekt", "dist"));
        await deps.saveSiteBuild(projectId, artifact);
        await deps.updateProjectStatus(projectId, "done");
        log(`${name}: übernommen (${artifact.files.length} Dateien, ${artifact.routes.length} Seiten)`);
      } catch (err) {
        await deps.updateProjectStatus(projectId, "error", "Die Website konnte nicht übernommen werden. Wir prüfen das und melden uns.");
        log(`${name}: Übernahme fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`);
      }
      await fs.writeFile(path.join(dir, "uebernommen"), new Date().toISOString());
    } else if (status === "fehler") {
      await deps.updateProjectStatus(
        projectId,
        "error",
        "Die Website hat unsere Qualitätsprüfung noch nicht bestanden. Wir liefern nur Seiten auf Premium-Niveau aus und melden uns, sobald sie fertig ist."
      );
      await fs.writeFile(path.join(dir, "uebernommen"), new Date().toISOString());
      log(`${name}: Qualitätsprüfung nicht bestanden – nichts ausgeliefert`);
    }
  }
}

export function startMotorPoller(deps: MotorPollerDeps, intervalMs = 30_000): NodeJS.Timeout | null {
  if (!motorAktiv()) return null;
  let laeuft = false;
  const t = setInterval(() => {
    if (laeuft) return;
    laeuft = true;
    motorPollerEinmal(deps)
      .catch((err) => console.error("[motor] Poller:", err instanceof Error ? err.message : err))
      .finally(() => {
        laeuft = false;
      });
  }, intervalMs);
  t.unref();
  return t;
}

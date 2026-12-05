/**
 * Meisterwerk-Motor (D-014/D-015): Statt des Compilers baut Claude Code die Website (Container cwb-motor auf S3).
 *
 * Vertrauensgrenzen (OCR-Review 05.12.2026):
 * - Der Job-Ordner (MOTOR_JOBS_DIR) wird vom Bau-Agenten beschrieben, der fremde Webseiten gelesen hat. Nichts darin
 *   ist vertrauenswürdig – auch nicht die Datei `status` (nur Anzeige).
 * - Freigegeben wird ausschließlich über MOTOR_URTEIL_DIR/<job>/urteil.json + .../dist. Diesen Ordner schreibt nur der
 *   Worker als root, nachdem alle Agent-Prozesse beendet sind; die App bindet ihn read-only ein.
 * - Jeder Job trägt eine HMAC-Signatur seines Namens (MOTOR_FREIGABE_SECRET). Der Agent kennt das Secret nicht und
 *   kann daher weder Jobs für fremde Projekte anlegen noch Urteile fälschen.
 * - Übernahme-Marker liegen in MOTOR_STATE_DIR (nur App), atomar per `wx` – nie im Job-Ordner.
 * Unter Standard (ergebnis=fehler) wird NICHTS ausgeliefert – kein Rückfall auf den Compiler (R1, Dennis 05.12.2026).
 */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { constants as FS } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { SITE_MODEL_VERSION, type SiteArtifact, type SiteFile } from "../../shared/siteModel";
import { UPLOAD_DIR } from "../storage";

/** Uid des Sammler-Containers; der Bau-Agent (uid 1000) kommt an Jobs anderer Kunden nicht heran. */
export const MOTOR_SAMMLER_UID = 1001;
const MAX_DATEI = 12 * 1024 * 1024;
const MAX_GESAMT = 80 * 1024 * 1024;
const MAX_DATEIEN = 3000;
const MAX_TIEFE = 12;
/** Nach dieser Zeit ohne Urteil gilt ein Job als hängengeblieben (Bau 4 h × 3 Runden + Prüfungen). */
export const MAX_LAUFZEIT_MS = 16 * 3600_000;

const JOB_RE = /^p(\d+)-(\d+)$/;
const envDir = (n: string) => process.env[n]?.trim() || null;

export const motorJobsDir = () => envDir("MOTOR_JOBS_DIR");
export const motorUrteilDir = () => envDir("MOTOR_URTEIL_DIR");
export const motorStateDir = () => envDir("MOTOR_STATE_DIR");
const secret = () => process.env.MOTOR_FREIGABE_SECRET?.trim() || null;

/** Motor nur aktiv, wenn alles konfiguriert ist – sonst bleibt der bisherige Weg. */
export function motorAktiv(): boolean {
  return Boolean(motorJobsDir() && motorUrteilDir() && motorStateDir() && (secret()?.length ?? 0) >= 32);
}

export function jobSignatur(name: string): string {
  const s = secret();
  if (!s) throw new Error("MOTOR_FREIGABE_SECRET fehlt");
  return createHmac("sha256", s).update(name).digest("hex");
}

export function signaturOk(name: string, sig: unknown): boolean {
  if (typeof sig !== "string" || !secret()) return false;
  const a = Buffer.from(jobSignatur(name));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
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

/** Upload-URL (".../uploads/<key>") -> Datei im Upload-Verzeichnis, nur innerhalb von UPLOAD_DIR. */
export function uploadPfad(url: string): string | null {
  const m = url.match(/\/uploads\/([^?#]+)$/);
  if (!m?.[1]) return null;
  let key: string;
  try {
    key = decodeURIComponent(m[1]);
  } catch {
    return null;
  }
  const voll = path.resolve(UPLOAD_DIR, key);
  return voll.startsWith(path.resolve(UPLOAD_DIR) + path.sep) ? voll : null;
}

async function chownRekursiv(p: string, uid: number): Promise<void> {
  const st = await fs.lstat(p);
  if (st.isSymbolicLink()) return;
  await fs.chown(p, uid, uid).catch(() => undefined);
  if (!st.isDirectory()) return;
  for (const n of await fs.readdir(p)) await chownRekursiv(path.join(p, n), uid);
}

export async function motorJobAnlegen(
  eingabe: MotorEingabe,
  uploads: { logo: string | null; bilder: string[] }
): Promise<string> {
  const basis = motorJobsDir();
  if (!basis || !motorAktiv()) throw new Error("Motor nicht konfiguriert");
  const name = `p${eingabe.projekt_id}-${Date.now()}`;
  const dir = path.join(basis, name);
  try {
    await fs.mkdir(dir, { mode: 0o700 });
    await fs.mkdir(path.join(dir, "quellen", "uploads"), { recursive: true, mode: 0o700 });
    const kopiert: string[] = [];
    const alle = [...(uploads.logo ? [uploads.logo] : []), ...uploads.bilder];
    for (let i = 0; i < alle.length; i++) {
      const quelle = uploadPfad(alle[i]!);
      if (!quelle) continue;
      const st = await fs.lstat(quelle).catch(() => null);
      if (!st?.isFile()) continue; // fehlt oder ist ein Link: ohne sie weiter
      const ziel = `${i === 0 && uploads.logo ? "logo-upload" : `upload-${i}`}${path.extname(quelle).toLowerCase()}`;
      await fs.copyFile(quelle, path.join(dir, "quellen", "uploads", ziel));
      kopiert.push(`quellen/uploads/${ziel}`);
    }
    await fs.writeFile(
      path.join(dir, "eingabe.json"),
      JSON.stringify({ ...eingabe, uploads: kopiert, logo_vom_kunden: Boolean(uploads.logo) }, null, 1)
    );
    await fs.writeFile(path.join(dir, "signatur"), jobSignatur(name));
    await fs.writeFile(path.join(dir, "status"), "neu");
    await chownRekursiv(dir, MOTOR_SAMMLER_UID);
    return name;
  } catch (err) {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
    throw err;
  }
}

export interface MotorStand {
  job: string;
  status: string;
  seit: string | null;
}

/** Jüngster Job eines Projekts (nur zur Anzeige – `status` stammt aus dem unsicheren Job-Ordner). */
export async function motorStand(projectId: number): Promise<MotorStand | null> {
  const basis = motorJobsDir();
  if (!basis) return null;
  const j = jobsJuengsterZuerst(await fs.readdir(basis).catch(() => [] as string[])).find((x) => x.pid === projectId)?.name;
  if (!j) return null;
  const lies = (f: string) => fs.readFile(path.join(basis, j, f), "utf8").then((s) => s.trim().slice(0, 40)).catch(() => null);
  return { job: j, status: (await lies("status")) ?? "unbekannt", seit: await lies("start") };
}

function jobsJuengsterZuerst(namen: string[]) {
  return namen
    .map((name) => ({ name, m: name.match(JOB_RE) }))
    .filter((x): x is { name: string; m: RegExpMatchArray } => Boolean(x.m))
    .map((x) => ({ name: x.name, pid: Number(x.m[1]), ts: Number(x.m[2]) }))
    .sort((a, b) => b.ts - a.ts);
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

/**
 * Liest dist/ rekursiv als SiteArtifact. Wirft (ganzes Ergebnis abgelehnt) bei Links, fehlender index.html,
 * zu großen Dateien, zu vielen Dateien oder zu tiefer Verschachtelung – nie still einzelne Dateien weglassen.
 */
export async function distAlsArtifact(dist: string): Promise<SiteArtifact> {
  const wurzel = await fs.lstat(dist);
  if (!wurzel.isDirectory()) throw new Error("Motor-Ergebnis: dist ist kein Ordner");
  const files: SiteFile[] = [];
  let gesamt = 0;
  const lauf = async (rel: string, tiefe: number) => {
    if (tiefe > MAX_TIEFE) throw new Error("Motor-Ergebnis zu tief verschachtelt");
    for (const e of await fs.readdir(path.join(dist, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) throw new Error(`Motor-Ergebnis enthält einen Link: ${r}`);
      if (e.isDirectory()) {
        await lauf(r, tiefe + 1);
        continue;
      }
      if (!e.isFile()) continue;
      const typ = TYPEN[path.extname(e.name).toLowerCase()];
      if (!typ) continue;
      if (files.length >= MAX_DATEIEN) throw new Error(`Motor-Ergebnis hat zu viele Dateien (> ${MAX_DATEIEN})`);
      const fh = await fs.open(path.join(dist, r), FS.O_RDONLY | FS.O_NOFOLLOW);
      try {
        const st = await fh.stat();
        if (!st.isFile()) throw new Error(`Motor-Ergebnis: ${r} ist keine Datei`);
        if (st.size > MAX_DATEI) throw new Error(`Motor-Ergebnis: ${r} ist zu groß`);
        gesamt += st.size;
        if (gesamt > MAX_GESAMT) throw new Error(`Motor-Ergebnis zu groß (> ${MAX_GESAMT / 1024 / 1024} MB)`);
        const buf = await fh.readFile();
        const text = TEXT.test(typ);
        files.push({ path: r, contentType: typ, encoding: text ? "utf8" : "base64", content: text ? buf.toString("utf8") : buf.toString("base64") });
      } finally {
        await fh.close();
      }
    }
  };
  await lauf("", 0);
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
  /** Aktueller Projektstatus; Ergebnisse überschreiben nur ein Projekt, das noch auf den Motor wartet. */
  projektStatus(id: number): Promise<string | undefined>;
  log?: (msg: string) => void;
  jetzt?: () => number;
}

const MELDUNG_FEHLER =
  "Die Website hat unsere Qualitätsprüfung noch nicht bestanden. Wir liefern nur Seiten auf Premium-Niveau aus und melden uns, sobald sie fertig ist.";
const MELDUNG_TECHNIK = "Die Website konnte nicht übernommen werden. Wir prüfen das und melden uns.";
const MELDUNG_ZEIT = "Der Bau Ihrer Website hat zu lange gedauert. Wir prüfen das und melden uns.";

/** Atomarer Anspruch auf einen Job: true nur für genau einen Aufrufer. */
async function beanspruchen(name: string, grund: string): Promise<boolean> {
  try {
    await fs.writeFile(path.join(motorStateDir()!, name), `${new Date().toISOString()} ${grund}\n`, { flag: "wx" });
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw err;
  }
}

/** Ein Durchlauf: übernimmt freigegebene Ergebnisse, meldet gescheiterte und hängengebliebene Jobs. */
export async function motorPollerEinmal(deps: MotorPollerDeps): Promise<void> {
  if (!motorAktiv()) return;
  const jobsDir = motorJobsDir()!;
  const urteilDir = motorUrteilDir()!;
  const stateDir = motorStateDir()!;
  const log = deps.log ?? ((m: string) => console.log(`[motor] ${m}`));
  const jetzt = deps.jetzt ?? Date.now;
  const erledigt = new Set(await fs.readdir(stateDir).catch(() => [] as string[]));
  const namen = (await fs.readdir(jobsDir).catch(() => [] as string[])).concat(
    await fs.readdir(urteilDir).catch(() => [] as string[])
  );
  const alle = jobsJuengsterZuerst(namen.filter((n, i) => namen.indexOf(n) === i));
  const neuester = new Map<number, string>();
  for (const j of alle) if (!neuester.has(j.pid)) neuester.set(j.pid, j.name);

  for (const j of alle) {
    if (erledigt.has(j.name)) continue;
    try {
      const urteil = await fs
        .readFile(path.join(urteilDir, j.name, "urteil.json"), "utf8")
        .then((s) => JSON.parse(s) as { job?: string; ergebnis?: string; signatur?: string })
        .catch(() => null);

      if (!urteil) {
        if (jetzt() - j.ts < MAX_LAUFZEIT_MS) continue; // läuft noch
        if (!(await beanspruchen(j.name, "zeitueberschreitung"))) continue;
        if (neuester.get(j.pid) === j.name && (await deps.projektStatus(j.pid)) === "generating") {
          await deps.updateProjectStatus(j.pid, "error", MELDUNG_ZEIT);
        }
        log(`${j.name}: kein Urteil nach ${Math.round((jetzt() - j.ts) / 3600_000)} h – abgebrochen`);
        continue;
      }
      if (urteil.job !== j.name || !signaturOk(j.name, urteil.signatur)) {
        await beanspruchen(j.name, "signatur-ungueltig");
        log(`${j.name}: Urteil ohne gültige Signatur – ignoriert`);
        continue;
      }
      if (!(await beanspruchen(j.name, `urteil-${urteil.ergebnis}`))) continue;
      if (neuester.get(j.pid) !== j.name) {
        log(`${j.name}: veraltet (neuerer Job ${neuester.get(j.pid)}) – ignoriert`);
        continue;
      }
      if ((await deps.projektStatus(j.pid)) !== "generating") {
        log(`${j.name}: Projekt wartet nicht mehr auf den Motor – ignoriert`);
        continue;
      }
      if (urteil.ergebnis === "fertig") {
        try {
          const artifact = await distAlsArtifact(path.join(urteilDir, j.name, "dist"));
          await deps.saveSiteBuild(j.pid, artifact);
          await deps.updateProjectStatus(j.pid, "done");
          log(`${j.name}: übernommen (${artifact.files.length} Dateien, ${artifact.routes.length} Seiten)`);
        } catch (err) {
          await deps.updateProjectStatus(j.pid, "error", MELDUNG_TECHNIK);
          log(`${j.name}: Übernahme fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`);
        }
      } else {
        await deps.updateProjectStatus(j.pid, "error", MELDUNG_FEHLER);
        log(`${j.name}: Qualitätsprüfung nicht bestanden – nichts ausgeliefert`);
      }
    } catch (err) {
      log(`${j.name}: Poller-Fehler: ${err instanceof Error ? err.message : String(err)}`);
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

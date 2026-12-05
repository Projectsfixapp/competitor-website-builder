import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_LAUFZEIT_MS,
  distAlsArtifact,
  jobSignatur,
  motorAktiv,
  motorPollerEinmal,
  motorStand,
  signaturOk,
  uploadPfad,
} from "./motorJobs";
import { UPLOAD_DIR } from "../storage";
import { FETCH_BASE_SCRIPT, injectPreview } from "../preview/inject";

let tmp: string;
let jobs: string;
let urteile: string;
let state: string;

beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "motor-"));
  jobs = path.join(tmp, "jobs");
  urteile = path.join(tmp, "urteil");
  state = path.join(tmp, "state");
  for (const d of [jobs, urteile, state]) await fs.mkdir(d);
  process.env.MOTOR_JOBS_DIR = jobs;
  process.env.MOTOR_URTEIL_DIR = urteile;
  process.env.MOTOR_STATE_DIR = state;
  process.env.MOTOR_FREIGABE_SECRET = "x".repeat(40);
});
afterEach(async () => {
  for (const n of ["MOTOR_JOBS_DIR", "MOTOR_URTEIL_DIR", "MOTOR_STATE_DIR", "MOTOR_FREIGABE_SECRET"]) delete process.env[n];
  await fs.rm(tmp, { recursive: true, force: true });
});

async function dateien(basis: string, inhalt: Record<string, string | Buffer>) {
  for (const [rel, x] of Object.entries(inhalt)) {
    const f = path.join(basis, rel);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, x);
  }
}

/** Job-Ordner (unsicher, vom Agenten beschreibbar). */
async function job(name: string, status: string, dist?: Record<string, string | Buffer>) {
  const d = path.join(jobs, name);
  await fs.mkdir(d, { recursive: true });
  await fs.writeFile(path.join(d, "status"), status);
  await dateien(path.join(d, "projekt", "dist"), dist ?? {});
  return d;
}

/** Urteil des Workers (root-only Ordner). */
async function urteil(name: string, ergebnis: "fertig" | "fehler", dist?: Record<string, string | Buffer>, sig?: string) {
  const u = path.join(urteile, name);
  await fs.mkdir(u, { recursive: true });
  await fs.writeFile(path.join(u, "urteil.json"), JSON.stringify({ job: name, ergebnis, signatur: sig ?? jobSignatur(name) }));
  await dateien(path.join(u, "dist"), dist ?? {});
}

function deps(projektStatus: (id: number) => string | undefined = () => "generating") {
  const saveSiteBuild = vi.fn(async () => undefined);
  const updateProjectStatus = vi.fn(async () => undefined);
  return { saveSiteBuild, updateProjectStatus, projektStatus: async (id: number) => projektStatus(id), log: () => undefined };
}

const jetztTs = Date.now();

describe("Konfiguration und Signatur", () => {
  it("ist nur mit allen Verzeichnissen und einem langen Secret aktiv", () => {
    expect(motorAktiv()).toBe(true);
    process.env.MOTOR_FREIGABE_SECRET = "kurz";
    expect(motorAktiv()).toBe(false);
  });
  it("prüft die Jobsignatur zeitkonstant und namensgebunden", () => {
    expect(signaturOk("p1-1", jobSignatur("p1-1"))).toBe(true);
    expect(signaturOk("p2-1", jobSignatur("p1-1"))).toBe(false);
    expect(signaturOk("p1-1", undefined)).toBe(false);
  });
});

describe("distAlsArtifact", () => {
  it("liest Seiten, Text und Binärdateien, berechnet Routen und stabilen Hash", async () => {
    const d = await job("p1-1", "fertig", {
      "index.html": "<html>start</html>",
      "leistungen/index.html": "<html>l</html>",
      "assets/a.css": "body{}",
      "img/x.png": Buffer.from([137, 80, 78, 71]),
      "geheim.exe": "nein",
    });
    const a = await distAlsArtifact(path.join(d, "projekt", "dist"));
    expect(a.routes.sort()).toEqual(["", "leistungen"]);
    expect(a.files.find((f) => f.path === "img/x.png")?.encoding).toBe("base64");
    expect(a.files.find((f) => f.path === "assets/a.css")?.content).toBe("body{}");
    expect(a.files.some((f) => f.path === "geheim.exe")).toBe(false);
    expect((await distAlsArtifact(path.join(d, "projekt", "dist"))).buildHash).toBe(a.buildHash);
  });

  it("verweigert ein Ergebnis ohne index.html", async () => {
    const d = await job("p1-2", "fertig", { "x/index.html": "<html></html>" });
    await expect(distAlsArtifact(path.join(d, "projekt", "dist"))).rejects.toThrow(/index\.html/);
  });

  it("lehnt das ganze Ergebnis ab, wenn ein Link darin liegt", async () => {
    const d = await job("p1-3", "fertig", { "index.html": "<html></html>" });
    await fs.symlink("/etc/passwd", path.join(d, "projekt", "dist", "pw.txt"));
    await expect(distAlsArtifact(path.join(d, "projekt", "dist"))).rejects.toThrow(/Link/);
  });

  it("lehnt ab, wenn dist selbst ein Link ist", async () => {
    const d = await job("p1-4", "fertig");
    await fs.rm(path.join(d, "projekt", "dist"), { recursive: true, force: true });
    await fs.mkdir(path.join(d, "projekt"), { recursive: true });
    const ziel = path.join(tmp, "fremd");
    await dateien(ziel, { "index.html": "<html>server</html>" });
    await fs.symlink(ziel, path.join(d, "projekt", "dist"));
    await expect(distAlsArtifact(path.join(d, "projekt", "dist"))).rejects.toThrow(/kein Ordner/);
  });

  it("lehnt zu große Dateien ab, statt sie still wegzulassen", async () => {
    const d = await job("p1-5", "fertig", { "index.html": "<html></html>", "big.js": Buffer.alloc(13 * 1024 * 1024) });
    await expect(distAlsArtifact(path.join(d, "projekt", "dist"))).rejects.toThrow(/zu groß/);
  });
});

describe("motorPollerEinmal", () => {
  it("übernimmt nur signierte Urteile, genau einmal; status-Datei im Job zählt nicht", async () => {
    await job("p7-100", "laeuft");
    await urteil("p7-100", "fertig", { "index.html": "<html>ok</html>" });
    await urteil("p8-200", "fehler");
    await job(`p9-${jetztTs}`, "fertig", { "index.html": "<html>gefälscht</html>" }); // Agent setzt status selbst
    const d = deps();
    await motorPollerEinmal(d);
    await motorPollerEinmal(d);
    expect(d.saveSiteBuild).toHaveBeenCalledTimes(1);
    expect(d.saveSiteBuild.mock.calls[0]?.[0]).toBe(7);
    expect(d.updateProjectStatus).toHaveBeenCalledWith(7, "done");
    expect(d.updateProjectStatus).toHaveBeenCalledWith(8, "error", expect.stringMatching(/Qualitätsprüfung/));
    expect(d.updateProjectStatus).toHaveBeenCalledTimes(2);
  });

  it("ignoriert gefälschte Signaturen und fremde Ordnernamen", async () => {
    await urteil("p3-1", "fertig", { "index.html": "<html></html>" }, "0".repeat(64));
    await urteil("p4-1", "fertig", { "index.html": "<html></html>" }, jobSignatur("p5-1"));
    await fs.mkdir(path.join(urteile, "weil-1"));
    const d = deps();
    await motorPollerEinmal(d);
    expect(d.saveSiteBuild).not.toHaveBeenCalled();
    expect(d.updateProjectStatus).not.toHaveBeenCalled();
  });

  it("nimmt nur den jüngsten Job eines Projekts und nur, solange das Projekt wartet", async () => {
    await urteil("p6-100", "fehler");
    await urteil("p6-200", "fertig", { "index.html": "<html>neu</html>" });
    await urteil("p2-100", "fertig", { "index.html": "<html></html>" });
    const d = deps((id) => (id === 2 ? "done" : "generating"));
    await motorPollerEinmal(d);
    expect(d.saveSiteBuild).toHaveBeenCalledTimes(1);
    expect(d.saveSiteBuild.mock.calls[0]?.[0]).toBe(6);
    expect(d.updateProjectStatus).toHaveBeenCalledTimes(1);
    expect(d.updateProjectStatus).toHaveBeenCalledWith(6, "done");
  });

  it("setzt error bei kaputtem Ergebnis, ohne etwas auszuliefern", async () => {
    await urteil("p5-1", "fertig", { "seite.html": "x" });
    const d = deps();
    await motorPollerEinmal(d);
    expect(d.saveSiteBuild).not.toHaveBeenCalled();
    expect(d.updateProjectStatus).toHaveBeenCalledWith(5, "error", expect.any(String));
  });

  it("bricht hängengebliebene Jobs nach der Höchstlaufzeit ab", async () => {
    await job(`p11-${jetztTs - MAX_LAUFZEIT_MS - 1000}`, "laeuft");
    await job(`p12-${jetztTs - 1000}`, "laeuft");
    const d = { ...deps(), jetzt: () => jetztTs };
    await motorPollerEinmal(d);
    await motorPollerEinmal(d);
    expect(d.updateProjectStatus).toHaveBeenCalledTimes(1);
    expect(d.updateProjectStatus).toHaveBeenCalledWith(11, "error", expect.stringMatching(/zu lange/));
  });

  it("ein Fehler bei einem Job blockiert die anderen nicht", async () => {
    await urteil("p20-2", "fertig", { "index.html": "<html></html>" });
    await urteil("p21-1", "fehler");
    const d = deps();
    d.saveSiteBuild.mockRejectedValueOnce(new Error("db weg"));
    d.updateProjectStatus.mockRejectedValueOnce(new Error("db weg"));
    await motorPollerEinmal(d);
    expect(d.updateProjectStatus).toHaveBeenCalledWith(21, "error", expect.any(String));
  });
});

describe("motorStand", () => {
  it("findet den jüngsten Job des Projekts", async () => {
    await job("p3-100", "fehler");
    await job("p3-200", "laeuft");
    await job("p33-300", "fertig");
    expect((await motorStand(3))?.job).toBe("p3-200");
    expect(await motorStand(4)).toBeNull();
  });
});

describe("uploadPfad", () => {
  it("bleibt im Upload-Verzeichnis und verkraftet kaputte Escapes", () => {
    expect(uploadPfad("https://x.de/uploads/logos/a.png")).toBe(path.resolve(UPLOAD_DIR, "logos/a.png"));
    expect(uploadPfad("https://x.de/uploads/..%2F..%2Fetc%2Fpasswd")).toBeNull();
    expect(uploadPfad("https://x.de/uploads/%E0%A4%A")).toBeNull();
    expect(uploadPfad("https://x.de/bild.png")).toBeNull();
  });
});

describe("Vorschau: fetch-Präfix", () => {
  it("setzt das Skript direkt nach <head> vor alle Seitenskripte", () => {
    const html = injectPreview("<html><head><script src=\"/a.js\"></script></head><body></body></html>", { prefix: "/preview/t/" });
    const kopf = html.indexOf(FETCH_BASE_SCRIPT);
    expect(kopf).toBeGreaterThan(-1);
    expect(kopf).toBeLessThan(html.indexOf('src="/preview/t/a.js"'));
  });

  it("verwechselt <header> nicht mit <head>", () => {
    const html = injectPreview("<header><script src=\"/a.js\"></script></header>", { prefix: "/preview/t/" });
    expect(html.indexOf(FETCH_BASE_SCRIPT)).toBeLessThan(html.indexOf("<header>"));
  });

  it("legt wurzelrelative fetch-Aufrufe unter das Präfix", async () => {
    const aufrufe: string[] = [];
    const fenster = {
      location: { pathname: "/preview/tok123/leistungen/" },
      fetch: (u: string) => {
        aufrufe.push(u);
        return Promise.resolve();
      },
    } as unknown as Window;
    class XHR {
      open(..._a: unknown[]) {}
    }
    new Function("window", "location", "XMLHttpRequest", FETCH_BASE_SCRIPT)(fenster, fenster.location, XHR);
    await fenster.fetch("/ki/chat.json");
    await fenster.fetch("https://extern.de/x");
    await fenster.fetch("/preview/tok123/schon.json");
    expect(aufrufe).toEqual(["/preview/tok123/ki/chat.json", "https://extern.de/x", "/preview/tok123/schon.json"]);
  });
});

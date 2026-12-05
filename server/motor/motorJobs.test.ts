import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { distAlsArtifact, motorPollerEinmal, motorStand, uploadPfad } from "./motorJobs";
import { UPLOAD_DIR } from "../storage";
import { FETCH_BASE_SCRIPT, injectPreview } from "../preview/inject";

let tmp: string;

beforeEach(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "motor-"));
  process.env.MOTOR_JOBS_DIR = tmp;
});
afterEach(async () => {
  delete process.env.MOTOR_JOBS_DIR;
  await fs.rm(tmp, { recursive: true, force: true });
});

async function job(name: string, status: string, dist?: Record<string, string | Buffer>) {
  const d = path.join(tmp, name);
  await fs.mkdir(d, { recursive: true });
  await fs.writeFile(path.join(d, "status"), status);
  for (const [rel, inhalt] of Object.entries(dist ?? {})) {
    const f = path.join(d, "projekt", "dist", rel);
    await fs.mkdir(path.dirname(f), { recursive: true });
    await fs.writeFile(f, inhalt);
  }
  return d;
}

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
    const b = await distAlsArtifact(path.join(d, "projekt", "dist"));
    expect(b.buildHash).toBe(a.buildHash);
  });

  it("verweigert ein Ergebnis ohne index.html", async () => {
    const d = await job("p1-2", "fertig", { "x/index.html": "<html></html>" });
    await expect(distAlsArtifact(path.join(d, "projekt", "dist"))).rejects.toThrow(/index\.html/);
  });

  it("folgt keinen symbolischen Links", async () => {
    const d = await job("p1-3", "fertig", { "index.html": "<html></html>" });
    await fs.symlink("/etc/passwd", path.join(d, "projekt", "dist", "pw.txt"));
    const a = await distAlsArtifact(path.join(d, "projekt", "dist"));
    expect(a.files.map((f) => f.path)).toEqual(["index.html"]);
  });
});

describe("motorPollerEinmal", () => {
  it("übernimmt fertige Jobs genau einmal, meldet gescheiterte und ignoriert fremde Ordner", async () => {
    await job("p7-100", "fertig", { "index.html": "<html>ok</html>" });
    await job("p8-200", "fehler");
    await job("p9-300", "laeuft");
    await job("weil-1", "fertig", { "index.html": "<html></html>" });
    const saveSiteBuild = vi.fn(async () => undefined);
    const updateProjectStatus = vi.fn(async () => undefined);
    const deps = { saveSiteBuild, updateProjectStatus, log: () => undefined };
    await motorPollerEinmal(deps);
    await motorPollerEinmal(deps);
    expect(saveSiteBuild).toHaveBeenCalledTimes(1);
    expect(saveSiteBuild.mock.calls[0]?.[0]).toBe(7);
    expect(updateProjectStatus).toHaveBeenCalledWith(7, "done");
    expect(updateProjectStatus).toHaveBeenCalledWith(8, "error", expect.stringMatching(/Qualitätsprüfung/));
    expect(updateProjectStatus).toHaveBeenCalledTimes(2);
  });

  it("liefert bei fehlerhaftem Ergebnis nichts aus, sondern setzt error", async () => {
    await job("p5-1", "fertig", { "seite.html": "x" });
    const saveSiteBuild = vi.fn(async () => undefined);
    const updateProjectStatus = vi.fn(async () => undefined);
    await motorPollerEinmal({ saveSiteBuild, updateProjectStatus, log: () => undefined });
    expect(saveSiteBuild).not.toHaveBeenCalled();
    expect(updateProjectStatus).toHaveBeenCalledWith(5, "error", expect.any(String));
  });
});

describe("motorStand", () => {
  it("findet den jüngsten Job des Projekts", async () => {
    await job("p3-100", "fehler");
    await job("p3-200", "laeuft");
    await job("p33-300", "fertig");
    expect((await motorStand(3))?.job).toBe("p3-200");
    expect((await motorStand(4))).toBeNull();
  });
});

describe("uploadPfad", () => {
  it("bleibt im Upload-Verzeichnis", () => {
    expect(uploadPfad("https://x.de/uploads/logos/a.png")).toBe(path.resolve(UPLOAD_DIR, "logos/a.png"));
    expect(uploadPfad("https://x.de/uploads/..%2F..%2Fetc%2Fpasswd")).toBeNull();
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

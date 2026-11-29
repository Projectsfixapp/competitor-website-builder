// Befund Pitch 28.11.2026: „Storage nicht konfiguriert: R2_BUCKET_NAME setzen." bei jedem Logo-/Bild-Upload.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "cwb-uploads-"));
const PNG_1PX =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

let storage: typeof import("./storage");
let route: typeof import("./uploadsRoute");

beforeAll(async () => {
  for (const k of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_PUBLIC_URL_BASE"]) {
    delete process.env[k];
  }
  process.env.UPLOAD_DIR = dir;
  process.env.PUBLIC_APP_URL = "https://cwb.example";
  storage = await import("./storage");
  route = await import("./uploadsRoute");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

function mockRes() {
  const headers: Record<string, string> = {};
  const chunks: Buffer[] = [];
  let status = 200;
  let done!: () => void;
  const finished = new Promise<void>((r) => (done = r));
  const res = {
    setHeader: (k: string, v: string) => (headers[k.toLowerCase()] = v),
    status: (s: number) => ((status = s), res),
    end: () => done(),
    write: (c: Buffer) => (chunks.push(Buffer.from(c)), true),
    on: () => res,
    once: () => res,
    emit: () => true,
  };
  return { res, headers, chunks, finished, getStatus: () => status };
}

describe("Upload ohne R2 (lokaler Speicher)", () => {
  it("Logo-Upload liefert eine https-URL der App und legt die Datei ab (vorher: Abbruch)", async () => {
    const url = await storage.uploadDataUrl("logos", { dataUrl: `data:image/png;base64,${PNG_1PX}`, mimeType: "image/png" });
    expect(url).toMatch(/^https:\/\/cwb\.example\/uploads\/[0-9a-f]{32}\.png$/);
    const file = path.join(dir, url.split("/").pop()!);
    expect(readFileSync(file).subarray(1, 4).toString()).toBe("PNG");
  });

  it("SVG und falsch deklarierte Daten werden abgelehnt", async () => {
    await expect(
      storage.uploadDataUrl("logos", { dataUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=", mimeType: "image/svg+xml" })
    ).rejects.toThrow(/PNG, JPEG/);
    await expect(
      storage.uploadDataUrl("images", { dataUrl: `data:text/html;base64,${PNG_1PX}`, mimeType: "image/png" })
    ).rejects.toThrow(/Ungültiges Bildformat/);
  });

  it("ohne https-PUBLIC_APP_URL: klare Meldung statt kaputter URL", async () => {
    const before = process.env.PUBLIC_APP_URL;
    process.env.PUBLIC_APP_URL = "http://unsicher.example";
    await expect(storage.storagePut("x.png", Buffer.from("x"), "image/png")).rejects.toThrow(/PUBLIC_APP_URL/);
    process.env.PUBLIC_APP_URL = before;
  });
});

describe("/uploads-Route", () => {
  it("liefert erzeugte Dateien per HTTP mit sicheren Headern", async () => {
    const url = await storage.uploadDataUrl("images", { dataUrl: `data:image/png;base64,${PNG_1PX}`, mimeType: "image/png" });
    const file = url.split("/").pop()!;
    const express = (await import("express")).default;
    const app = express();
    route.registerUploadsRoute(app);
    const server = app.listen(0);
    await new Promise((r) => server.once("listening", r));
    const port = (server.address() as { port: number }).port;
    try {
      const r = await fetch(`http://127.0.0.1:${port}/uploads/${file}`);
      expect(r.status).toBe(200);
      expect(r.headers.get("content-type")).toBe("image/png");
      expect(r.headers.get("x-content-type-options")).toBe("nosniff");
      expect(Buffer.from(await r.arrayBuffer()).subarray(1, 4).toString()).toBe("PNG");
      const t = await fetch(`http://127.0.0.1:${port}/uploads/..%2f..%2fpackage.json`);
      expect(t.status).toBe(404);
    } finally {
      server.close();
    }
  });

  it("Traversal, fremde Namen und fehlende Dateien: 404", async () => {
    for (const file of ["../package.json", "..%2fpackage.json", "abc.png", "a".repeat(32) + ".svg", "0".repeat(32) + ".png"]) {
      const m = mockRes();
      await route.handleUpload({ params: { file } } as never, m.res as never);
      expect(m.getStatus()).toBe(404);
    }
  });
});

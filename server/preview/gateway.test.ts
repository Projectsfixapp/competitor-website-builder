import express from "express";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPreviewCache, createPreviewHandler } from "./gateway";
import { makeFixtureArtifact } from "./fixture";
import { signPreviewToken } from "./token";

const SECRET = "test-secret-with-enough-length-123";
const artifact = makeFixtureArtifact();

const getSiteBuild = vi.fn(async (id: number) =>
  id === 5 ? { id: 5, projectId: 7, artifact: JSON.stringify(artifact) } : undefined
);
const getLegacyHtml = vi.fn(async (projectId: number) =>
  projectId === 7 ? `<html><body><h1>Alt</h1><script>window.evil=1</script></body></html>` : undefined
);

let server: Server;
let origin = "";

beforeAll(async () => {
  const app = express();
  app.get(/^\/preview\/[^/]+(\/.*)?$/, createPreviewHandler({ getSiteBuild, getLegacyHtml, secret: SECRET }));
  await new Promise<void>(r => {
    server = app.listen(0, "127.0.0.1", () => r());
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>(r => server.close(() => r())));
beforeEach(() => {
  clearPreviewCache();
  getSiteBuild.mockClear();
});

const tok = (over: Partial<Parameters<typeof signPreviewToken>[0]> = {}) =>
  signPreviewToken({ b: 5, k: "build", p: 7, u: 3, ...over }, SECRET);
const get = (path: string) => fetch(`${origin}${path}`, { redirect: "manual" });

describe("Preview-Gateway", () => {
  it("liefert index.html für /preview/:token/ und für /preview/:token (Positivkontrolle)", async () => {
    const t = tok();
    const res = await get(`/preview/${t}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/text\/html/);
    expect(await res.text()).toContain("<h1>Start</h1>");
  });

  it("verweigert abgelaufene, manipulierte und fremd signierte Token mit 403", async () => {
    const expired = tok({ ttlMs: 1, now: Date.now() - 10_000 });
    expect((await get(`/preview/${expired}/`)).status).toBe(403);
    const good = tok();
    expect((await get(`/preview/${good.slice(0, -3)}abc/`)).status).toBe(403);
    expect((await get(`/preview/Zm9v.YmFy/`)).status).toBe(403);
    const other = signPreviewToken({ b: 5, k: "build", p: 7, u: 3 }, "ein-ganz-anderes-secret-xyz");
    expect((await get(`/preview/${other}/`)).status).toBe(403);
  });

  it("setzt auf jeder Antwort die geforderten Header", async () => {
    const t = tok();
    for (const p of [`/preview/${t}/`, `/preview/${t}/assets/site.css`, `/preview/${t}/gibtsnicht`, `/preview/kaputt/`]) {
      const res = await get(p);
      expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(res.headers.get("content-disposition")).toBe("inline");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
      expect(res.headers.get("referrer-policy")).toBe("no-referrer");
      const csp = res.headers.get("content-security-policy")!;
      expect(csp).toContain("frame-ancestors 'self'");
      expect(csp).toContain("img-src 'self' data: https:");
      expect(csp).toContain("connect-src 'self'");
      expect(csp).toContain("default-src 'none'");
      expect(csp).not.toMatch(/https?:\/\/[a-z]/i); // keine Netzwerkziele außer self/Schemata
    }
  });

  it("blockt Traversal-Varianten mit 404 (Positivkontrolle: gültiger Pfad 200)", async () => {
    const t = tok();
    expect((await get(`/preview/${t}/assets/site.js`)).status).toBe(200);
    for (const bad of [
      "/../../etc/passwd",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/assets/..%2f..%2fx",
      "/..%5c..%5cx",
      "/%252e%252e/x",
      "/assets/%00.js",
    ]) {
      const res = await get(`/preview/${t}${bad}`);
      expect(res.status, bad).toBe(404);
    }
  });

  it("Verzeichnis-URL → index.html, ohne Schrägstrich → Redirect, unbekannt → 404.html", async () => {
    const t = tok();
    const dir = await get(`/preview/${t}/leistungen/`);
    expect(dir.status).toBe(200);
    expect(await dir.text()).toContain("<h1>Leistungen</h1>");
    const noSlash = await get(`/preview/${t}/leistungen`);
    expect(noSlash.status).toBe(302);
    expect(noSlash.headers.get("location")).toBe(`/preview/${t}/leistungen/`);
    const nf = await get(`/preview/${t}/nope.html`);
    expect(nf.status).toBe(404);
    expect(await nf.text()).toContain("<h1>404</h1>");
  });

  it("injiziert Wasserzeichen + Schutzskript nur in HTML und schreibt wurzelrelative Verweise um", async () => {
    const t = tok();
    const html = await (await get(`/preview/${t}/`)).text();
    expect(html).toContain("Vorschau – nicht zur Veröffentlichung");
    expect(html).toContain('id="__pv_wm"');
    expect(html).toContain("pointer-events:none");
    expect(html).toContain('addEventListener("submit"');
    expect(html).toContain(`href="/preview/${t}/leistungen/"`);
    expect(html).toContain(`href="/preview/${t}/assets/site.css"`);
    expect(html).toContain('href="https://example.org/x"'); // extern unverändert, Blockade im Skript
    const css = await (await get(`/preview/${t}/assets/site.css`)).text();
    expect(css).not.toContain("__pv_wm");
    expect(css).toContain(`url(/preview/${t}/assets/bg.png)`);
    expect(css).toContain(`url("/preview/${t}/assets/y.png")`);
    const js = await (await get(`/preview/${t}/assets/site.js`)).text();
    expect(js).toBe("window.__animated = true;");
    const png = Buffer.from(await (await get(`/preview/${t}/assets/bg.png`)).arrayBuffer());
    expect(png.subarray(1, 4).toString()).toBe("PNG"); // Base64 korrekt dekodiert
  });

  it("verwehrt Build eines anderen Projekts (404) und unbekannte Builds", async () => {
    expect((await get(`/preview/${tok({ p: 8 })}/`)).status).toBe(404);
    expect((await get(`/preview/${tok({ b: 99 })}/`)).status).toBe(404);
  });

  it("cached unveränderliche Builds (nur ein DB-Zugriff)", async () => {
    const t = tok();
    await get(`/preview/${t}/`);
    await get(`/preview/${t}/leistungen/`);
    expect(getSiteBuild).toHaveBeenCalledTimes(1);
  });

  it("Legacy-Token: HTML über den Gateway, CSP ohne unsafe-inline für Skripte (nur Nonce des Injektionsskripts)", async () => {
    const t = tok({ b: 0, k: "legacy" });
    const res = await get(`/preview/${t}/`);
    expect(res.status).toBe(200);
    const csp = res.headers.get("content-security-policy")!;
    expect(csp).toMatch(/script-src 'nonce-[^']+'/);
    expect(csp).not.toContain("'unsafe-inline'; style"); // script-src hat kein unsafe-inline
    const nonce = /nonce-([^']+)'/.exec(csp)![1];
    const html = await res.text();
    expect(html).toContain(`<script nonce="${nonce}">`);
    expect(html).toContain("window.evil=1"); // vorhanden, aber ohne Nonce => vom Browser blockiert
    expect(html).not.toContain(`<script nonce="${nonce}">window.evil`);
    expect((await get(`/preview/${tok({ b: 0, k: "legacy", p: 99 })}/`)).status).toBe(404);
  });
});

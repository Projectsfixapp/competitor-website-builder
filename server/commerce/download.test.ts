import express from "express";
import type { Server } from "http";
import type { AddressInfo } from "net";
import { unzipSync, strFromU8 } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { makeFixtureArtifact } from "../preview/fixture";
import { buildSiteZip, createDownloadHandler, type DownloadDeps } from "./download";

const artifact = makeFixtureArtifact();
let user: { id: number } | null = { id: 3 };
let entitled = true;

const deps: DownloadDeps = {
  authenticate: async () => user,
  getProjectById: async id => (id === 7 ? { id: 7, userId: 3, name: "Meine Seite" } : undefined),
  getActiveEntitlement: async (_p, _u, kind) =>
    entitled && kind === "download" ? { buildId: 5, buildHash: artifact.buildHash } : undefined,
  getSiteBuild: async id => (id === 5 ? { id: 5, projectId: 7, buildHash: artifact.buildHash, artifact: JSON.stringify(artifact) } : undefined),
};

let server: Server;
let origin = "";
beforeAll(async () => {
  const app = express();
  app.get("/api/site/:projectId/download", createDownloadHandler(deps));
  await new Promise<void>(r => {
    server = app.listen(0, "127.0.0.1", () => r());
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>(r => server.close(() => r())));

describe("GET /api/site/:projectId/download", () => {
  it("ohne Entitlement ⇒ 402, kein ZIP", async () => {
    entitled = false;
    user = { id: 3 };
    const res = await fetch(`${origin}/api/site/7/download`);
    expect(res.status).toBe(402);
    expect(res.headers.get("content-type")).not.toMatch(/zip/);
  });

  it("nicht angemeldet ⇒ 401, fremdes/unbekanntes Projekt ⇒ 403, kaputte ID ⇒ 404", async () => {
    entitled = true;
    user = null;
    expect((await fetch(`${origin}/api/site/7/download`)).status).toBe(401);
    user = { id: 4 };
    expect((await fetch(`${origin}/api/site/7/download`)).status).toBe(403);
    expect((await fetch(`${origin}/api/site/999/download`)).status).toBe(403);
    expect((await fetch(`${origin}/api/site/abc/download`)).status).toBe(404);
  });

  it("mit Entitlement ⇒ ZIP mit allen Dateien, README, ohne Preview-Injektion", async () => {
    entitled = true;
    user = { id: 3 };
    const res = await fetch(`${origin}/api/site/7/download`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/zip");
    expect(res.headers.get("content-disposition")).toMatch(/^attachment; filename="website-7-aaaaaaaa\.zip"$/);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    expect(Object.keys(files).sort()).toEqual(
      ["404.html", "README.txt", "assets/bg.png", "assets/site.css", "assets/site.js", "index.html", "leistungen/index.html"].sort()
    );
    const index = strFromU8(files["index.html"]);
    expect(index).toBe(artifact.files[0].content); // byte-identisch zum Artefakt
    for (const content of Object.values(files).map(strFromU8)) {
      expect(content).not.toContain("__pv_wm");
      expect(content).not.toContain("Vorschau – nicht zur Veröffentlichung");
      expect(content).not.toContain("/preview/");
    }
    expect(strFromU8(files["assets/site.css"])).toContain("url(/assets/bg.png)"); // nicht umgeschrieben
    expect(files["assets/bg.png"][1]).toBe(0x50); // 'P' von PNG: Binärdatei korrekt dekodiert
    expect(strFromU8(files["README.txt"])).toMatch(/Hauptverzeichnis/);
    expect(strFromU8(files["README.txt"])).not.toMatch(/sk_|whsec_|password|passwort:/i);
  });

  it("liefert nur den gekauften Build; stimmt der Hash nicht, ⇒ 409", async () => {
    const bad: DownloadDeps = { ...deps, getActiveEntitlement: async () => ({ buildId: 5, buildHash: "z".repeat(64) }) };
    const app = express();
    app.get("/d/:projectId", createDownloadHandler(bad));
    const s = await new Promise<Server>(r => {
      const srv = app.listen(0, "127.0.0.1", () => r(srv));
    });
    user = { id: 3 };
    const res = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/d/7`);
    expect(res.status).toBe(409);
    await new Promise<void>(r => s.close(() => r()));
  });
});

describe("buildSiteZip", () => {
  it("überspringt unsichere Pfade (Zip-Slip)", () => {
    const evil = makeFixtureArtifact();
    evil.files.push(
      { path: "../evil.txt", contentType: "text/plain", encoding: "utf8", content: "x" },
      { path: "/abs.txt", contentType: "text/plain", encoding: "utf8", content: "x" },
      { path: "a\\b.txt", contentType: "text/plain", encoding: "utf8", content: "x" }
    );
    const names = Object.keys(unzipSync(buildSiteZip(evil, "x")));
    expect(names).not.toContain("../evil.txt");
    expect(names).not.toContain("/abs.txt");
    expect(names).not.toContain("a\\b.txt");
    expect(names).toContain("index.html");
  });
});

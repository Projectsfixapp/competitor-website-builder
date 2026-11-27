import { describe, expect, it } from "vitest";
import { normalizePreviewPath } from "./paths";
import { signPreviewToken, verifyPreviewToken } from "./token";

const SECRET = "test-secret-with-enough-length-123";

describe("Preview-Token", () => {
  const base = { b: 5, k: "build" as const, p: 7, u: 3 };

  it("signiert und prüft (Roundtrip) und trägt buildId/projectId/userId/exp", () => {
    const t = signPreviewToken({ ...base, now: 1_000 }, SECRET);
    const p = verifyPreviewToken(t, { secret: SECRET, now: 2_000 });
    expect(p).toMatchObject({ b: 5, p: 7, u: 3, k: "build" });
    expect(p!.exp).toBe(1_000 + 30 * 60 * 1000); // Default 30 min
  });

  it("lehnt abgelaufene Token ab", () => {
    const t = signPreviewToken({ ...base, ttlMs: 1000, now: 0 }, SECRET);
    expect(verifyPreviewToken(t, { secret: SECRET, now: 999 })).not.toBeNull();
    expect(verifyPreviewToken(t, { secret: SECRET, now: 1000 })).toBeNull();
  });

  it("lehnt manipulierte Payload und manipulierte Signatur ab", () => {
    const t = signPreviewToken({ ...base }, SECRET);
    const [body, sig] = t.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), p: 99 })).toString("base64url");
    expect(verifyPreviewToken(`${forged}.${sig}`, { secret: SECRET })).toBeNull();
    expect(verifyPreviewToken(`${body}.${sig.slice(0, -2)}AA`, { secret: SECRET })).toBeNull();
    expect(verifyPreviewToken(`${body}.`, { secret: SECRET })).toBeNull();
    expect(verifyPreviewToken("müll", { secret: SECRET })).toBeNull();
  });

  it("lehnt Token mit anderem Secret ab (Positivkontrolle: mit richtigem Secret gültig)", () => {
    const t = signPreviewToken({ ...base }, SECRET);
    expect(verifyPreviewToken(t, { secret: SECRET })).not.toBeNull();
    expect(verifyPreviewToken(t, { secret: "ein-ganz-anderes-secret-xyz" })).toBeNull();
  });

  it("verweigert Signieren ohne ausreichendes Secret", () => {
    expect(() => signPreviewToken({ ...base }, "kurz")).toThrow();
  });
});

describe("Pfad-Normalisierung (Traversal)", () => {
  it("normale Pfade", () => {
    expect(normalizePreviewPath("/")).toBe("");
    expect(normalizePreviewPath("")).toBe("");
    expect(normalizePreviewPath("/leistungen/")).toBe("leistungen/");
    expect(normalizePreviewPath("/assets/site.css")).toBe("assets/site.css");
    expect(normalizePreviewPath("/a%20b/c.html")).toBe("a b/c.html");
  });

  it.each([
    "/../etc/passwd",
    "/a/../../b",
    "/%2e%2e/secret",
    "/%2E%2E%2Fsecret",
    "/a%2f..%2f..%2fb",
    "/..%5csecret",
    "/a\\b",
    "/%5c..%5c",
    "/%252e%252e/x", // doppelt kodiert
    "/a/%00.html",
    "/a//b",
    "/./x",
    "/%",
  ])("lehnt %s ab", p => {
    expect(normalizePreviewPath(p)).toBeNull();
  });
});

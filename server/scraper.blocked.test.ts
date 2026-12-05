import { beforeEach, describe, expect, it, vi } from "vitest";

const safeFetchMock = vi.fn();
vi.mock("./_core/ssrf", () => ({
  MAX_RESPONSE_BYTES: 5 * 1024 * 1024,
  SsrfBlockedError: class SsrfBlockedError extends Error {},
  safeFetch: (...args: unknown[]) => safeFetchMock(...args),
  safeFetchText: vi.fn().mockRejectedValue(new Error("kein Netz im Test")),
}));

import { clientIp, GLOBAL_LIMIT, PER_CLIENT_LIMIT, resetCheckBudget, takeCheckBudget } from "./checkBudget";
import {
  BLOCK_RETRY,
  checkReachable,
  detectBlock,
  detectParked,
  pageFromManualContent,
  ScrapeBlockedError,
  ScrapeHttpError,
  ScrapeParkedError,
  scrapeOwnSite,
  scrapePage,
} from "./scraper";

// Echte Antwort von www.bkm-rhein-neckar.de an Server 2 (02.12.2026), gekürzt.
const CF_CHALLENGE = `<!DOCTYPE html><html lang="en-US"><head><title>Just a moment...</title>
<meta name="robots" content="noindex,nofollow"></head><body><script src="https://challenges.cloudflare.com/x.js"></script></body></html>`;
const NORMAL = `<html><head><title>Mustermann Bau</title></head><body><h1>Tiefbau</h1><p>Wir bauen seit 1995 Keller und Fundamente in der Region.</p></body></html>`;

const res = (body: string, status = 200, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers });

describe("detectBlock (rein)", () => {
  it("Cloudflare-Challenge an der Kopfzeile cf-mitigated", () => {
    expect(detectBlock(403, new Headers({ "cf-mitigated": "challenge" }), CF_CHALLENGE)).toMatch(/cf-mitigated/);
  });
  it("Warteseite auch mit Status 200 und ohne Kopfzeile", () => {
    expect(detectBlock(200, new Headers(), CF_CHALLENGE)).not.toBeNull();
  });
  it("403 mit server: cloudflare zählt als Sperre, 429 immer", () => {
    expect(detectBlock(403, new Headers({ server: "cloudflare" }), "<html>Forbidden</html>")).not.toBeNull();
    expect(detectBlock(429, new Headers(), "")).toBe("HTTP 429");
  });
  it("Gegenprobe: normale Seite und reines 404 sind keine Sperre", () => {
    expect(detectBlock(200, new Headers({ server: "nginx" }), NORMAL)).toBeNull();
    expect(detectBlock(404, new Headers({ server: "nginx" }), "<html><title>Nicht gefunden</title></html>")).toBeNull();
  });
});

BLOCK_RETRY.delayMs = 1;

describe("scrapePage: Warteseiten werden nicht mehr als Inhalt übernommen", () => {
  beforeEach(() => safeFetchMock.mockReset());

  it("zeitweise Sperre: zweiter Abruf liefert die echte Seite (gemessen BKM: 403, dann 200)", async () => {
    safeFetchMock
      .mockResolvedValueOnce(res(CF_CHALLENGE, 403, { "cf-mitigated": "challenge" }))
      .mockResolvedValueOnce(res(NORMAL));
    const page = await scrapePage("https://www.bkm-rhein-neckar.de/");
    expect(page.title).toBe("Mustermann Bau");
    expect(safeFetchMock).toHaveBeenCalledTimes(2);
  });

  it("404 wird nicht wiederholt", async () => {
    safeFetchMock.mockImplementation(async () => res("<html>weg</html>", 404));
    await expect(scrapePage("https://x.example/alt")).rejects.toBeInstanceOf(ScrapeHttpError);
    expect(safeFetchMock).toHaveBeenCalledTimes(1);
  });

  it("Cloudflare-Sperre → ScrapeBlockedError (früher: Titel „Just a moment…“ als Inhalt)", async () => {
    safeFetchMock.mockImplementation(async () => res(CF_CHALLENGE, 403, { "cf-mitigated": "challenge", server: "cloudflare" }));
    await expect(scrapePage("https://www.bkm-rhein-neckar.de/")).rejects.toBeInstanceOf(ScrapeBlockedError);
  });

  it("404 → ScrapeHttpError mit Status", async () => {
    safeFetchMock.mockImplementation(async () => res("<html>weg</html>", 404));
    await expect(scrapePage("https://x.example/alt")).rejects.toMatchObject({ status: 404 });
    await expect(scrapePage("https://x.example/alt")).rejects.toBeInstanceOf(ScrapeHttpError);
  });

  it("normale Seite wird wie bisher ausgewertet (Positivkontrolle)", async () => {
    safeFetchMock.mockResolvedValue(res(NORMAL));
    const page = await scrapePage("https://x.example/");
    expect(page.title).toBe("Mustermann Bau");
    expect(page.headlines).toContain("Tiefbau");
  });
});

// Echte Antwort von www.tschischka.de (05.12.2026, Weiterleitung auf ts1.domainname.de), gekürzt.
const PARKED = `<!DOCTYPE html><html><head><title>tschischka.de steht zum Verkauf - domainname.de</title></head><body><h1>Domain kaufen</h1></body></html>`;

describe("geparkte Domains (Befund Projekt 8: tschischka.de)", () => {
  beforeEach(() => safeFetchMock.mockReset());

  it("erkennt Verkaufsseiten am Titel und an Park-Diensten", () => {
    expect(detectParked(PARKED)).toBe(true);
    expect(detectParked("<html><head><title>example.com is for sale!</title></head></html>")).toBe(true);
    expect(detectParked('<html><script src="https://www.sedoparking.com/x.js"></script></html>')).toBe(true);
  });

  it("Gegenprobe: Shops, Makler und echte Firmen sind keine Parkseiten", () => {
    expect(detectParked("<html><head><title>Kerzen kaufen | geilstekerze.de</title></head></html>")).toBe(false);
    expect(detectParked("<html><head><title>Häuser zu verkaufen – Immobilien Müller</title></head></html>")).toBe(false);
    expect(detectParked("<html><head><title>Bauwerksabdichtung & Schimmelsanierung | SchimmelFuchs</title></head></html>")).toBe(false);
    expect(detectParked(NORMAL)).toBe(false);
  });

  it("scrapePage wirft ScrapeParkedError, ohne zweiten Abruf; checkReachable meldet nicht erreichbar", async () => {
    safeFetchMock.mockImplementation(async () => res(PARKED));
    await expect(scrapePage("https://www.tschischka.de")).rejects.toBeInstanceOf(ScrapeParkedError);
    expect(safeFetchMock).toHaveBeenCalledTimes(1);
    const r = await checkReachable("https://www.tschischka.de");
    expect(r.state).toBe("unreachable");
    expect(r.message).toMatch(/Domain-Verkaufsseite/);
  });
});

describe("checkReachable", () => {
  beforeEach(() => safeFetchMock.mockReset());
  it("liefert ok / blocked / unreachable, nie Seiteninhalt", async () => {
    safeFetchMock.mockResolvedValueOnce(res(NORMAL));
    expect(await checkReachable("https://ok.example")).toEqual({ url: "https://ok.example", state: "ok", message: "erreichbar" });
    safeFetchMock
      .mockResolvedValueOnce(res(CF_CHALLENGE, 403, { "cf-mitigated": "challenge" }))
      .mockResolvedValueOnce(res(CF_CHALLENGE, 403, { "cf-mitigated": "challenge" }));
    expect((await checkReachable("https://cf.example")).state).toBe("blocked");
    safeFetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await checkReachable("https://down.example")).state).toBe("unreachable");
  });
});

describe("pageFromManualContent (eingefügter Inhalt, kein Netz)", () => {
  beforeEach(() => safeFetchMock.mockReset());

  it("kopierter Text: Überschriften und Absätze erkannt, nichts abgerufen", async () => {
    const text = "Horizontalsperre\n\nWir dichten feuchte Kellerwände dauerhaft mit Injektionsverfahren ab.\nKostenlose Erstberatung\n";
    const page = await pageFromManualContent("https://www.bkm-rhein-neckar.de/leistungen/", text);
    expect(page.title).toBe("Horizontalsperre");
    expect(page.headlines).toEqual(["Horizontalsperre", "Kostenlose Erstberatung"]);
    expect(page.paragraphs[0]).toMatch(/Injektionsverfahren/);
    expect(page.fullText).toMatch(/Erstberatung/);
    expect(safeFetchMock).not.toHaveBeenCalled();
  });

  it("gespeicherte HTML-Seite wird wie eine abgerufene Seite ausgewertet", async () => {
    const page = await pageFromManualContent("https://x.example/", NORMAL);
    expect(page.title).toBe("Mustermann Bau");
    expect(page.sitemapUrls).toEqual([]);
    expect(safeFetchMock).not.toHaveBeenCalled();
  });

  it("eingefügtes Markup im Textmodus landet escaped, nicht als HTML", async () => {
    const page = await pageFromManualContent("https://x.example/", "Titel ohne Tags\n<script>alert(1)</script> ist ein langer Satz hier.");
    expect(page.fullText).toContain("<script>");
    expect(page.headlines).toContain("Titel ohne Tags");
  });

  it("eigene Website mit eingefügtem Inhalt: keine Unterseiten-Abrufe", async () => {
    const own = await scrapeOwnSite("https://own.example/", "<html><head><title>Meine Firma</title></head><body><nav><a href='/ueber-uns'>Über uns</a></nav><p>Seit 30 Jahren Ihr Partner für Abdichtung im Kreis.</p></body></html>");
    expect(own.title).toBe("Meine Firma");
    expect(safeFetchMock).not.toHaveBeenCalled();
  });
});

describe("Drossel der Vorabprüfung", () => {
  beforeEach(() => resetCheckBudget());
  it("je Besucher begrenzt, Gesamtbudget greift auch bei wechselnden Besucherkennungen", () => {
    expect(takeCheckBudget(["a:1", "ip:1"], PER_CLIENT_LIMIT, 0)).toBe(true);
    expect(takeCheckBudget(["a:1", "ip:1"], 1, 0)).toBe(false);
    expect(takeCheckBudget(["a:2", "ip:1"], 1, 0)).toBe(false); // gleiche IP, neue Cookie-Kennung
    expect(takeCheckBudget(["a:1", "ip:1"], 1, 10 * 60 * 1000)).toBe(true); // neues Fenster
    resetCheckBudget();
    let used = 0;
    for (let i = 0; used + 8 <= GLOBAL_LIMIT; i++, used += 8) expect(takeCheckBudget([`a:${i}`, `ip:${i}`], 8, 0)).toBe(true);
    expect(takeCheckBudget(["a:neu", "ip:neu"], 8, 0)).toBe(false);
  });
  it("Client-IP = letzter X-Forwarded-For-Eintrag (von Caddy gesetzt)", () => {
    expect(clientIp({ "x-forwarded-for": "1.1.1.1, 203.0.113.9" })).toBe("203.0.113.9");
    expect(clientIp({}, "10.0.0.1")).toBe("10.0.0.1");
  });
});

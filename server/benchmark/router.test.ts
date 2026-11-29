import { beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "../routers";
import type { TrpcContext } from "../_core/context";
import type { BenchmarkResult } from "./types";

const RESULT: BenchmarkResult = {
  version: 1,
  berechnetAm: "2026-01-01T00:00:00.000Z",
  sites: [
    {
      id: "neu",
      rolle: "neu",
      label: "Neue Website",
      url: null,
      erreichbar: true,
      befunde: [{ id: "title", label: "Titel", gruppe: "seo", gewicht: 7, status: "erfüllt", detail: "53 Zeichen." }],
      scores: { seo: 100, geo: null, gesamt: 100, gemessenGewicht: 7 },
      scoresGemeinsam: { seo: 100, geo: null, gesamt: 100, gemessenGewicht: 7 },
    },
  ],
  nurGemeinsameKriterien: false,
  ausgeschlosseneKriterien: [],
  kriterien: [],
  hinweise: [],
  fussnote: "Keine Garantie.",
};

const dbMock = vi.hoisted(() => ({
  getProjectById: vi.fn(),
  getBenchmark: vi.fn(),
}));
vi.mock("../db", async () => {
  const actual = await vi.importActual<typeof import("../db")>("../db");
  return { ...actual, ...dbMock };
});

function ctx(over: Partial<TrpcContext> = {}): TrpcContext {
  return {
    user: null,
    anonymousId: "anon-1",
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn(), cookie: vi.fn() } as unknown as TrpcContext["res"],
    ...over,
  };
}

const user = (id: number) => ({ id, openId: "x", email: "x@example.com", name: "x", role: "user" }) as unknown as NonNullable<TrpcContext["user"]>;

describe("projects.benchmark", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dbMock.getBenchmark.mockResolvedValue(RESULT);
  });

  it("Eigentümer (angemeldet) bekommt Befunde und Scores", async () => {
    dbMock.getProjectById.mockResolvedValue({ id: 1, userId: 5, anonymousId: null });
    const r = await appRouter.createCaller(ctx({ user: user(5) })).projects.benchmark({ projectId: 1 });
    expect(r).toEqual(RESULT);
    expect(dbMock.getBenchmark).toHaveBeenCalledWith(1);
  });

  it("anonymer Besitzer über anonymousId erlaubt", async () => {
    dbMock.getProjectById.mockResolvedValue({ id: 1, userId: null, anonymousId: "anon-1" });
    const r = await appRouter.createCaller(ctx()).projects.benchmark({ projectId: 1 });
    expect(r?.sites).toHaveLength(1);
  });

  it("fremder Nutzer, fremde anonyme Sitzung und unbekanntes Projekt: NOT_FOUND, Ergebnis wird nicht einmal geladen", async () => {
    dbMock.getProjectById.mockResolvedValue({ id: 1, userId: 5, anonymousId: null });
    await expect(appRouter.createCaller(ctx({ user: user(6) })).projects.benchmark({ projectId: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    dbMock.getProjectById.mockResolvedValue({ id: 1, userId: null, anonymousId: "anon-1" });
    await expect(appRouter.createCaller(ctx({ anonymousId: "other" })).projects.benchmark({ projectId: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    dbMock.getProjectById.mockResolvedValue(undefined);
    await expect(appRouter.createCaller(ctx({ user: user(5) })).projects.benchmark({ projectId: 99 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(dbMock.getBenchmark).not.toHaveBeenCalled();
  });

  it("noch kein Ergebnis (z. B. Altprojekt): null statt Fehler", async () => {
    dbMock.getProjectById.mockResolvedValue({ id: 1, userId: 5, anonymousId: null });
    dbMock.getBenchmark.mockResolvedValue(null);
    expect(await appRouter.createCaller(ctx({ user: user(5) })).projects.benchmark({ projectId: 1 })).toBeNull();
  });

  it("liefert nie HTML", async () => {
    dbMock.getProjectById.mockResolvedValue({ id: 1, userId: 5, anonymousId: null });
    const r = await appRouter.createCaller(ctx({ user: user(5) })).projects.benchmark({ projectId: 1 });
    expect(JSON.stringify(r)).not.toMatch(/<html|<body|<!doctype|<script/i);
  });
});

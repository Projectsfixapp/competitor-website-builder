import { Fragment, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, ChevronUp, CircleDashed, Clock, Minus, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import type { BefundStatus, BenchmarkResult, BenchmarkSite, KriteriumId } from "../../../server/benchmark/types";

// ─── Hilfen ───────────────────────────────────────────────────────────────────

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Zählt von 0 auf `target` hoch (easeOutCubic). Bei prefers-reduced-motion sofort der Endwert. */
function useCountUp(target: number | null, durationMs = 1100): number | null {
  const [value, setValue] = useState<number | null>(() => (target === null || prefersReducedMotion() ? target : 0));
  useEffect(() => {
    if (target === null) {
      setValue(null);
      return;
    }
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return value;
}

/** Balken wächst nach dem Mount von 0 auf den Wert (CSS-Transition); ohne Bewegungswunsch sofort. */
function useGrown(): boolean {
  const [grown, setGrown] = useState(() => prefersReducedMotion());
  useEffect(() => {
    if (grown) return;
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, [grown]);
  return grown;
}

const score = (s: BenchmarkSite) => s.scoresGemeinsam.gesamt;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m]! : Math.round((v[m - 1]! + v[m]!) / 2);
}

interface Baseline {
  label: string;
  gesamt: number | null;
  seo: number | null;
  geo: number | null;
  /** true = echte eigene Seite, false = Wettbewerber-Median als Ersatz */
  eigene: boolean;
}

export function pickBaseline(data: BenchmarkResult): Baseline | null {
  const own = data.sites.find((s) => s.rolle === "eigene" && s.erreichbar);
  if (own) return { label: "Ihre Seite heute", gesamt: own.scoresGemeinsam.gesamt, seo: own.scoresGemeinsam.seo, geo: own.scoresGemeinsam.geo, eigene: true };
  const comps = data.sites.filter((s) => s.rolle === "wettbewerber" && s.erreichbar && s.scoresGemeinsam.gesamt !== null);
  if (comps.length === 0) return null;
  const pick = (f: (s: BenchmarkSite) => number | null) => median(comps.map(f).filter((x): x is number => x !== null));
  return { label: "Wettbewerber (Median)", gesamt: pick((s) => s.scoresGemeinsam.gesamt), seo: pick((s) => s.scoresGemeinsam.seo), geo: pick((s) => s.scoresGemeinsam.geo), eigene: false };
}

const ROLE_LABEL: Record<BenchmarkSite["rolle"], string> = { eigene: "Ihre Seite heute", wettbewerber: "Wettbewerber", neu: "Neue Website" };

// ─── Teile ────────────────────────────────────────────────────────────────────

function BigScore({ label, value, tone }: { label: string; value: number | null; tone: "muted" | "gold" }) {
  const shown = useCountUp(value);
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">{label}</p>
      <p className={`font-serif leading-none mt-1.5 tabular-nums ${tone === "gold" ? "text-accent text-6xl sm:text-7xl" : "text-muted-foreground text-5xl sm:text-6xl"}`}>
        {shown === null ? "–" : shown}
        <span className="text-base sm:text-lg text-muted-foreground font-sans font-normal ml-1">/100</span>
      </p>
    </div>
  );
}

function PairBars({ title, before, after, beforeLabel }: { title: string; before: number | null; after: number | null; beforeLabel: string }) {
  const grown = useGrown();
  const bar = (v: number | null, cls: string) => (
    <div className="h-2.5 rounded-full bg-secondary overflow-hidden" role="img" aria-label={v === null ? "nicht gemessen" : `${v} von 100`}>
      <div className={`h-full rounded-full ${cls} motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-out`} style={{ width: grown && v !== null ? `${v}%` : "0%" }} />
    </div>
  );
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold">{title}</p>
      <div className="grid grid-cols-[7.5rem_1fr_2.25rem] items-center gap-x-3 gap-y-1.5 text-xs">
        <span className="text-muted-foreground truncate">{beforeLabel}</span>
        {bar(before, "bg-muted-foreground/45")}
        <span className="tabular-nums text-right text-muted-foreground">{before ?? "–"}</span>
        <span className="font-medium">Neue Website</span>
        {bar(after, "bg-accent")}
        <span className="tabular-nums text-right font-semibold">{after ?? "–"}</span>
      </div>
    </div>
  );
}

function Ranking({ data }: { data: BenchmarkResult }) {
  const grown = useGrown();
  const ranked = data.sites.filter((s) => s.erreichbar && score(s) !== null).sort((a, b) => score(b)! - score(a)!);
  const unmeasured = data.sites.filter((s) => !s.erreichbar || score(s) === null);
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold">Rangliste nach gleichen Kriterien</p>
      <ol className="space-y-1.5">
        {ranked.map((s, i) => {
          const hl = s.rolle === "neu" ? "border-accent/60 bg-accent/10" : s.rolle === "eigene" ? "border-foreground/25 bg-secondary/60" : "border-border/50";
          return (
            <li key={s.id} className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${hl}`}>
              <span className="w-5 text-xs tabular-nums text-muted-foreground text-right">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={`text-sm truncate ${s.rolle === "wettbewerber" ? "" : "font-semibold"}`}>
                    {s.rolle === "wettbewerber" ? s.label : ROLE_LABEL[s.rolle]}
                    {s.rolle !== "wettbewerber" && s.url ? <span className="text-muted-foreground font-normal"> · {s.url.replace(/^https?:\/\/(www\.)?/, "")}</span> : null}
                  </p>
                  <span className={`text-sm tabular-nums ${s.rolle === "neu" ? "font-semibold text-accent" : ""}`}>{score(s)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-secondary mt-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.rolle === "neu" ? "bg-accent" : "bg-muted-foreground/45"} motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-out`}
                    style={{ width: grown ? `${score(s)}%` : "0%" }}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {unmeasured.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Nicht messbar: {unmeasured.map((s) => `${s.rolle === "wettbewerber" ? s.label : ROLE_LABEL[s.rolle]}${s.fehler ? ` (${s.fehler})` : ""}`).join(", ")}
        </p>
      )}
    </div>
  );
}

const STATUS_VIEW: Record<BefundStatus, { icon: typeof Check; cls: string; text: string }> = {
  erfüllt: { icon: Check, cls: "text-emerald-600", text: "erfüllt" },
  teilweise: { icon: CircleDashed, cls: "text-amber-600", text: "teilweise erfüllt" },
  fehlt: { icon: X, cls: "text-red-600", text: "fehlt" },
  bei_livegang: { icon: Clock, cls: "text-accent", text: "bei Livegang" },
  nicht_gemessen: { icon: Minus, cls: "text-muted-foreground", text: "nicht gemessen" },
};

function StatusCell({ site, id }: { site: BenchmarkSite; id: KriteriumId }) {
  const b = site.befunde.find((x) => x.id === id);
  const status: BefundStatus = b?.status ?? "nicht_gemessen";
  const v = STATUS_VIEW[status];
  const Icon = v.icon;
  return (
    <span title={b?.detail ?? v.text} className={`inline-flex items-center justify-center ${v.cls}`}>
      <Icon size={15} strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">{`${v.text}${b?.detail ? `: ${b.detail}` : ""}`}</span>
    </span>
  );
}

function CriteriaTable({ data }: { data: BenchmarkResult }) {
  const sites = [
    ...data.sites.filter((s) => s.rolle === "eigene"),
    ...data.sites.filter((s) => s.rolle === "neu"),
    ...data.sites.filter((s) => s.rolle === "wettbewerber"),
  ];
  const excluded = new Set<KriteriumId>(data.ausgeschlosseneKriterien);
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-xs border-separate border-spacing-0">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-card text-left font-medium text-muted-foreground py-2 pr-3 min-w-[13rem]">Kriterium</th>
            <th className="text-center font-medium text-muted-foreground py-2 px-2 w-10">Gew.</th>
            {sites.map((s) => (
              <th key={s.id} className={`text-center font-medium py-2 px-2 min-w-[5.5rem] max-w-[7rem] ${s.rolle === "neu" ? "text-accent" : "text-muted-foreground"}`}>
                <span className="block truncate" title={s.label}>
                  {s.rolle === "wettbewerber" ? s.label : ROLE_LABEL[s.rolle]}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(["seo", "geo"] as const).map((g) => (
            <Fragment key={g}>
              <tr key={`${g}-h`}>
                <td colSpan={2 + sites.length} className="sticky left-0 bg-secondary/60 text-[11px] uppercase tracking-[0.12em] font-semibold px-2 py-1.5 rounded">
                  {g === "seo" ? "SEO-Technik" : "GEO-Bereitschaft (KI-Suche)"}
                </td>
              </tr>
              {data.kriterien
                .filter((k) => k.gruppe === g)
                .map((k) => (
                  <tr key={k.id} className="border-b border-border/40">
                    <td className="sticky left-0 z-10 bg-card py-2 pr-3 border-b border-border/40">
                      {k.label}
                      {excluded.has(k.id) && <span className="text-muted-foreground"> (nicht im Vergleich)</span>}
                    </td>
                    <td className="text-center tabular-nums text-muted-foreground border-b border-border/40">{k.gewicht}</td>
                    {sites.map((s) => (
                      <td key={s.id} className={`text-center py-2 border-b border-border/40 ${s.rolle === "neu" ? "bg-accent/5" : ""}`}>
                        {s.erreichbar ? <StatusCell site={s} id={k.id} /> : <Minus size={15} className="inline text-muted-foreground" aria-label="nicht messbar" />}
                      </td>
                    ))}
                  </tr>
                ))}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] text-muted-foreground mt-2">Mit der Maus über ein Symbol fahren oder darauf tippen zeigt die Begründung. ✓ erfüllt · ◐ teilweise · ✗ fehlt · Uhr = erst mit Domain · – nicht gemessen.</p>
    </div>
  );
}

// ─── Karte ────────────────────────────────────────────────────────────────────

export function BenchmarkCard({ data, className = "" }: { data: BenchmarkResult; className?: string }) {
  const [open, setOpen] = useState(false);
  const neu = data.sites.find((s) => s.rolle === "neu");
  const base = useMemo(() => pickBaseline(data), [data]);
  if (!neu || !neu.erreichbar) return null;

  const after = neu.scoresGemeinsam.gesamt;
  const delta = base?.gesamt != null && after !== null ? after - base.gesamt : null;
  const livegang = neu.scoresBeiLivegang?.gesamt ?? null;

  return (
    <section className={`card-premium p-5 sm:p-6 space-y-6 overflow-hidden ${className}`} aria-labelledby="benchmark-title">
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="accent-line" />
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground font-medium">Vorher / Nachher</p>
        </div>
        <h2 id="benchmark-title" className="font-serif text-xl sm:text-2xl font-semibold">
          SEO- und KI-Such-Bereitschaft im Vergleich
        </h2>
      </header>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        {base && <BigScore label={base.label} value={base.gesamt} tone="muted" />}
        {base && <ArrowRight className="text-accent mb-3 shrink-0" size={30} aria-hidden="true" />}
        <BigScore label="Neue Website" value={after} tone="gold" />
        {delta !== null && delta > 0 && (
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-accent/15 text-foreground text-xs font-semibold px-3 py-1">
            <TrendingUp size={13} className="text-accent" aria-hidden="true" /> +{delta} Punkte
          </span>
        )}
      </div>

      {livegang !== null && after !== null && livegang > after && (
        <p className="text-xs text-muted-foreground -mt-3">
          Mit eigener Domain kommen Canonical-Link und Sitemap hinzu: bis zu <strong className="text-foreground">{livegang}/100</strong>. Heute zählen sie nicht als erfüllt.
        </p>
      )}

      {base && (
        <div className="grid sm:grid-cols-2 gap-5">
          <PairBars title="SEO-Technik" before={base.seo} after={neu.scoresGemeinsam.seo} beforeLabel={base.eigene ? "Ihre Seite heute" : "Wettbewerber"} />
          <PairBars title="GEO-Bereitschaft (KI-Suche)" before={base.geo} after={neu.scoresGemeinsam.geo} beforeLabel={base.eigene ? "Ihre Seite heute" : "Wettbewerber"} />
        </div>
      )}
      {!base && <p className="text-sm text-muted-foreground">Es lag keine messbare Vergleichsseite vor. Die neue Website erreicht {after ?? "–"}/100.</p>}

      <Ranking data={data} />

      <div>
        <Button variant="outline" size="sm" className="text-xs" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? <ChevronUp size={13} className="mr-1.5" /> : <ChevronDown size={13} className="mr-1.5" />}
          {open ? "Kriterien ausblenden" : `Alle ${data.kriterien.length} Kriterien je Seite ansehen`}
        </Button>
        {open && (
          <div className="mt-4">
            <CriteriaTable data={data} />
          </div>
        )}
      </div>

      {data.hinweise.length > 0 && (
        <ul className="text-[11px] text-muted-foreground space-y-1 list-disc pl-4">
          {data.hinweise.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      )}
      <p className="text-[11px] text-muted-foreground border-t border-border/50 pt-3">{data.fussnote}</p>
    </section>
  );
}

// ─── Kompakt für die Vorschau ─────────────────────────────────────────────────

/** Kleine Schaltfläche „SEO/GEO 38 → 92“; öffnet die volle Karte im Dialog. Rendert nichts, solange kein Ergebnis vorliegt. */
export function BenchmarkPill({ projectId }: { projectId: number }) {
  const [open, setOpen] = useState(false);
  const q = trpc.projects.benchmark.useQuery({ projectId }, { enabled: !!projectId, refetchOnWindowFocus: false });
  const data = q.data;
  const neu = data?.sites.find((s) => s.rolle === "neu");
  if (!data || !neu || !neu.erreichbar) return null;
  const base = pickBaseline(data);
  const after = neu.scoresGemeinsam.gesamt;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-accent/50 bg-accent/10 px-2.5 py-1.5 text-xs font-medium hover:bg-accent/20 transition-colors"
        title="SEO- und KI-Such-Bereitschaft: Vergleich Vorher / Nachher"
      >
        <TrendingUp size={13} className="text-accent" aria-hidden="true" />
        <span>SEO/GEO</span>
        {base?.gesamt != null && <span className="tabular-nums text-muted-foreground">{base.gesamt}</span>}
        {base?.gesamt != null && <ArrowRight size={12} aria-hidden="true" />}
        <span className="tabular-nums font-semibold">{after ?? "–"}</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 border-0 bg-transparent shadow-none sm:max-w-3xl">
          <DialogHeader className="sr-only">
            <DialogTitle>SEO- und KI-Such-Bereitschaft</DialogTitle>
            <DialogDescription>Vergleich Vorher / Nachher nach identischen Kriterien</DialogDescription>
          </DialogHeader>
          <BenchmarkCard data={data} className="hover:translate-y-0" />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Für die Projektseite: Daten aus dem Stream oder per tRPC. */
export function ProjectBenchmark({ projectId, live }: { projectId: number; live?: BenchmarkResult | null }) {
  const q = trpc.projects.benchmark.useQuery({ projectId }, { enabled: !!projectId, refetchOnWindowFocus: false });
  const data = live ?? q.data ?? null;
  if (!data) return null;
  return <BenchmarkCard data={data} />;
}

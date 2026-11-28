import { Clock } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * Restzeit-Anzeige für einen Analyse-Lauf. Erwartete Dauern je Schritt sind am echten Lauf
 * vom 28.11.2026 gemessen (Opus, 2 Wettbewerber + eigene Seite: ~150 s gesamt) und bewusst
 * etwas großzügig gerundet. Läuft ein Schritt länger, sagt die Anzeige das offen, statt zu raten.
 */
const EXPECTED_SECONDS: Record<string, number> = {
  init: 5,
  scraping: 25,
  analyzing: 40,
  generating: 115,
};
const ORDER = ["init", "scraping", "analyzing", "generating"];

function fmt(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function RunEta({ step, running }: { step: string; running: boolean }) {
  const startedAt = useRef<number>(Date.now());
  const stepStartedAt = useRef<number>(Date.now());
  const lastStep = useRef<string>(step);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (step !== lastStep.current) {
      lastStep.current = step;
      stepStartedAt.current = Date.now();
    }
  }, [step]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  if (!running) return null;

  const idx = Math.max(0, ORDER.indexOf(step));
  const inStep = (now - stepStartedAt.current) / 1000;
  const currentRemaining = Math.max(0, (EXPECTED_SECONDS[ORDER[idx]] ?? 30) - inStep);
  const laterSteps = ORDER.slice(idx + 1).reduce((sum, s) => sum + (EXPECTED_SECONDS[s] ?? 0), 0);
  const remaining = currentRemaining + laterSteps;
  const overdue = currentRemaining === 0 && laterSteps === 0;
  const elapsed = (now - startedAt.current) / 1000;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-4 py-3 text-xs">
      <span className="flex items-center gap-2 font-medium text-foreground">
        <Clock size={13} className="text-accent" />
        {overdue
          ? "Dauert etwas länger als üblich – die KI arbeitet noch, bitte nicht schließen."
          : `Fertige Website in ca. ${fmt(remaining)} Min.`}
      </span>
      <span className="text-muted-foreground tabular-nums">läuft seit {fmt(elapsed)} Min.</span>
    </div>
  );
}

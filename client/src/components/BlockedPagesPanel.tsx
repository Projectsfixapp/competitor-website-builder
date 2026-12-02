import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { FileText, ShieldAlert, Trash2 } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

/** Höchstlänge wie auf dem Server (MAX_MANUAL_CONTENT). */
export const MAX_MANUAL_CHARS = 200_000;

export type PageProblem = {
  url: string;
  state: "blocked" | "unreachable";
  message: string;
  /** "own" = eigene Website, sonst Mitbewerber. */
  role: "own" | "competitor";
};

type Props = {
  problems: PageProblem[];
  content: Record<string, string>;
  onContent: (url: string, text: string) => void;
  onRemove: (p: PageProblem) => void;
};

/**
 * Seiten, die wir nicht automatisch abrufen können (meist Bot-Schutz wie Cloudflare). Der Kunde fügt den
 * Inhalt selbst ein oder lädt die gespeicherte Seite hoch; die Analyse nutzt dann diesen Inhalt.
 */
export function BlockedPagesPanel({ problems, content, onContent, onRemove }: Props) {
  if (problems.length === 0) return null;
  return (
    <div className="card-premium p-6 space-y-5 border-amber-300" role="region" aria-labelledby="blocked-title">
      <div className="flex gap-3">
        <ShieldAlert size={20} className="text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <h2 id="blocked-title" className="font-serif text-lg font-semibold mb-1">
            {problems.length === 1 ? "Eine Seite" : `${problems.length} Seiten`} können wir nicht automatisch lesen
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Manche Websites sperren automatische Abrufe (Bot-Schutz). Für Besucher funktionieren sie normal. So geht es
            trotzdem: Seite im Browser öffnen, <strong className="text-foreground">Strg+A</strong> und{" "}
            <strong className="text-foreground">Strg+C</strong> drücken, unten einfügen. Oder die Seite mit{" "}
            <strong className="text-foreground">Strg+S</strong> speichern und die HTML-Datei hochladen.
          </p>
        </div>
      </div>
      {problems.map((p) => (
        <ProblemRow
          key={p.url}
          problem={p}
          value={content[p.url] ?? ""}
          onChange={(t) => onContent(p.url, t)}
          onRemove={() => onRemove(p)}
        />
      ))}
    </div>
  );
}

function ProblemRow({
  problem,
  value,
  onChange,
  onRemove,
}: {
  problem: PageProblem;
  value: string;
  onChange: (t: string) => void;
  onRemove: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const id = `manual-${encodeURIComponent(problem.url)}`;
  const filled = value.trim().length > 0;

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/\.(html?|txt)$/i.test(file.name)) {
      toast.error("Bitte eine gespeicherte Seite (.html) oder eine Textdatei (.txt) wählen.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Die Datei ist zu groß (max. 5 MB).");
      return;
    }
    const text = await file.text();
    onChange(text.slice(0, MAX_MANUAL_CHARS));
    toast.success(`${file.name} übernommen.`);
  };

  return (
    <div className="space-y-2 border-t border-border/40 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium truncate">
            {problem.role === "own" ? "Deine Website: " : "Mitbewerber: "}
            <a href={problem.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              {problem.url}
            </a>
          </p>
          <p className={`text-xs mt-0.5 ${filled ? "text-emerald-700" : "text-amber-700"}`}>
            {filled ? `Inhalt übernommen (${value.length.toLocaleString("de-DE")} Zeichen)` : problem.message}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-xs text-muted-foreground hover:text-red-600 shrink-0"
          onClick={onRemove}
        >
          <Trash2 size={13} className="mr-1" aria-hidden="true" /> Weglassen
        </Button>
      </div>
      <label htmlFor={id} className="sr-only">
        Inhalt von {problem.url}
      </label>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, MAX_MANUAL_CHARS))}
        placeholder="Inhalt der Seite hier einfügen …"
        className="min-h-28 bg-background text-xs"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground border border-dashed border-border rounded-lg px-3 py-2 w-full justify-center"
      >
        <FileText size={12} aria-hidden="true" /> Gespeicherte Seite hochladen (.html oder .txt)
      </button>
      <input ref={fileRef} type="file" accept=".html,.htm,.txt,text/html,text/plain" className="hidden" onChange={onFile} />
    </div>
  );
}

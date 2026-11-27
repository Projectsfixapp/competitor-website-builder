/**
 * Escaping-Helfer. Jeder Modelltext (auch KI-generierter oder gescrapter) läuft ausschließlich hierdurch ins HTML.
 */

const HTML_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Für Textknoten. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => HTML_MAP[c]);
}

/** Für Attributwerte (immer in doppelten Anführungszeichen verwenden). Zusätzlich Backtick und Steuerzeichen. */
export function escapeAttr(value: unknown): string {
  // eslint-disable-next-line no-control-regex
  return escapeHtml(value).replace(/`/g, "&#96;").replace(/[\u0000-\u001f\u007f]/g, " ");
}

/** XML-Escaping für sitemap.xml. */
export function escapeXml(value: unknown): string {
  return escapeHtml(value).replace(/&#39;/g, "&apos;");
}

/**
 * JSON für `<script type="application/ld+json">`: bricht nie aus dem Script-Element aus.
 * `<`, `>` und `&` werden als \uXXXX geschrieben, ebenso die JS-Zeilentrenner U+2028/2029.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data, null, 2)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Absätze: Leerzeile trennt, einfache Zeilenumbrüche bleiben als <br>. */
export function paragraphsHtml(text: string, className?: string): string {
  const cls = className ? ` class="${escapeAttr(className)}"` : "";
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p${cls}>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

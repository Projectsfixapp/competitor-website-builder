/**
 * Normalisiert den Restpfad hinter `/preview/:token/` zu einem Artefakt-Pfad.
 * Rückgabe: Pfad ohne führenden Schrägstrich ("" = Wurzel), mit abschließendem "/" falls so angefragt,
 * oder null bei Traversal/Manipulation (kodierte Punkte/Schrägstriche, Backslashes, NUL, "..", Doppelkodierung).
 */
export function normalizePreviewPath(rawPath: string): string | null {
  // Query/Fragment sind nicht Teil des Pfads
  const noQuery = rawPath.split("?")[0].split("#")[0];
  let decoded: string;
  try {
    decoded = decodeURIComponent(noQuery);
  } catch {
    return null;
  }
  // Nach EINEM Dekodieren dürfen keine Steuerzeichen/Backslashes/Prozentkodierungen von Trennern übrig sein
  // (fängt %252e%252e und %255c).
  if (/[\\\0]/.test(decoded) || /%(2e|2f|5c|00)/i.test(decoded)) return null;
  if (/[\u0000-\u001f]/.test(decoded)) return null;
  const trailingSlash = decoded.endsWith("/");
  const stripped = decoded.replace(/^\/+/, "");
  if (stripped === "") return "";
  const segments = stripped.replace(/\/$/, "").split("/");
  for (const seg of segments) {
    if (seg === "" || seg === "." || seg === "..") return null;
  }
  return segments.join("/") + (trailingSlash ? "/" : "");
}

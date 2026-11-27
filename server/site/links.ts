/**
 * Link-Auflösung.
 *
 * ENTSCHEIDUNG Pfad-/Basis-Strategie: ausschließlich RELATIVE Pfade, kein <base>.
 * Seiten liegen höchstens eine Ebene tief (`<slug>/index.html`, Slugs enthalten nie "/"), daher gilt:
 *   Startseite  → Prefix "./"   (Link auf Unterseite: "./leistungen/", Asset: "./assets/site.css")
 *   Unterseite  → Prefix "../"  (Link auf Startseite: "../", andere Unterseite: "../kontakt/")
 * Das funktioniert unter jedem Basis-Pfad (z. B. /preview/<token>/), ohne dass der Server umschreiben muss.
 * Warum kein <base>: <base href> verbiegt auch reine #Anker-Links und bricht, sobald die Seite hinter einem
 * Proxy mit anderem Pfad liegt. Voraussetzung: Der Server liefert Verzeichnisse mit abschließendem "/" aus
 * (Redirect /x → /x/), sonst lösen relative Links eine Ebene zu hoch auf.
 */

export type LinkKind = "internal" | "anchor" | "external" | "invalid";

export interface ResolvedLink {
  kind: LinkKind;
  /** Fertiger href für das Attribut (noch nicht escaped). */
  href: string;
  /** Bei kind=internal: Ziel-Route (Slug, "" = Start). */
  route?: string;
  /** Bei kind=anchor: Ankername ohne "#". */
  anchor?: string;
}

/** Prefix von einer Seite (Slug) zur Site-Wurzel. */
export function rootPrefix(fromSlug: string): string {
  return fromSlug === "" ? "./" : "../";
}

/** Relativer Link von Seite `fromSlug` auf Route `toSlug`. */
export function routeHref(fromSlug: string, toSlug: string): string {
  const prefix = rootPrefix(fromSlug);
  return toSlug === "" ? prefix : `${prefix}${toSlug}/`;
}

export function assetHref(fromSlug: string, assetPath: string): string {
  return `${rootPrefix(fromSlug)}${assetPath}`;
}

/** Absolute URL einer Route (nur mit siteUrl). Startseite mit abschließendem "/". */
export function absoluteUrl(siteUrl: string, route: string): string {
  const base = siteUrl.replace(/\/+$/, "");
  return route === "" ? `${base}/` : `${base}/${route}/`;
}

const SAFE_ABSOLUTE = /^(https?:\/\/|mailto:|tel:)/i;

/**
 * Löst einen vom Modell gelieferten href auf.
 * Erlaubt: "/", "/slug", "/slug/", "slug", "#anker", http(s)://, mailto:, tel:.
 * Alles andere (javascript:, data:, //host, Pfade mit Segmenten) ist `invalid`.
 */
export function resolveHref(raw: string, fromSlug: string, routes: ReadonlySet<string>): ResolvedLink {
  const href = raw.trim();
  if (href === "") return { kind: "invalid", href: "" };
  if (href.startsWith("#")) {
    const anchor = href.slice(1);
    if (!/^[A-Za-z][\w-]*$/.test(anchor)) return { kind: "invalid", href };
    return { kind: "anchor", href, anchor };
  }
  if (SAFE_ABSOLUTE.test(href)) {
    if (/^https?:\/\//i.test(href)) {
      try {
        new URL(href);
      } catch {
        return { kind: "invalid", href };
      }
    }
    return { kind: "external", href };
  }
  if (href.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(href)) return { kind: "invalid", href };

  // interner Pfad: "/", "/slug", "/slug/", "slug", "slug/"
  const m = /^\/?([a-z0-9]+(?:-[a-z0-9]+)*)?\/?$/.exec(href);
  if (!m) return { kind: "invalid", href };
  const route = m[1] ?? "";
  if (!routes.has(route)) return { kind: "invalid", href, route };
  return { kind: "internal", href: routeHref(fromSlug, route), route };
}

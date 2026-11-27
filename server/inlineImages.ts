/**
 * P1-04: Inline-Bilder (data:-URLs, oft mehrere MB Base64) gehen nie in einen Prompt.
 * Sie werden durch kurze Platzhalter ersetzt und nach der KI-Antwort serverseitig
 * wieder eingesetzt. Spart Token/Kosten und verhindert, dass der Prompt das Kontextfenster sprengt.
 */

const DATA_URL_PATTERN = /data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+/gi;
const TOKEN_PREFIX = "__INLINE_IMAGE_";

export class InlineImageStash {
  private readonly byToken = new Map<string, string>();
  private readonly byDataUrl = new Map<string, string>();

  /** Platzhalter für eine data:-URL; andere URLs bleiben unverändert. */
  tokenFor(url: string): string {
    if (!url.startsWith("data:image/")) return url;
    const known = this.byDataUrl.get(url);
    if (known) return known;
    const token = `${TOKEN_PREFIX}${this.byToken.size}__`;
    this.byToken.set(token, url);
    this.byDataUrl.set(url, token);
    return token;
  }

  /** Ersetzt alle data:-Bild-URLs in einem Text durch Platzhalter. */
  stashIn(text: string): string {
    return text.replace(DATA_URL_PATTERN, (match) => this.tokenFor(match));
  }

  /** Setzt die Originale wieder ein. Unbekannte Platzhalter bleiben stehen. */
  restore(text: string): string {
    let out = text;
    this.byToken.forEach((url, token) => {
      out = out.split(token).join(url);
    });
    return out;
  }

  get size(): number {
    return this.byToken.size;
  }
}

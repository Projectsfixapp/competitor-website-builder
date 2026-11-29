/**
 * FIXTURE nach den Inhalten eines echten Pitch-Laufs (geilstekerze, Artefakt p4): Texte und öffentliche
 * https-Bild-URLs aus dem Artefakt. Die Startseite durchläuft wie im Generator `ensureHomeScrollStory`
 * (die echte Generierung hatte keine Scroll-Story). Nur für Tests und Entwicklung.
 */
import type { SiteModel } from "../../../shared/siteModel";
import { ensureHomeFaq, ensureHomeScrollStory } from "../enhance";

const CDN = "https://geilstekerze.de/cdn/shop/";
const sq = (src: string, alt: string, size: number) => ({ src, alt, width: size, height: size });

export const GEIL_IMAGES = {
  hero: sq(CDN + "files/Witzige_Duftkerze_mit_Spruch_von_geilstekerze.de_Das_perfekte_Geschenk_f_r_wirklich_jeden_Anlass.webp?v=1780522347&width=1600", "Witzige Duftkerze mit Spruch von geilstekerze als Geschenk", 1600),
  genug: sq(CDN + "files/vegane-bio-kerze-mit-spruch-du-bist-gut-genuggeilstekerzedegeilstekerzedeimg-4491-6406703.jpg?v=1783948037&width=533", "Vegane Bio-Kerze mit dem Spruch Du bist gut genug", 533),
  moment1: sq(CDN + "t/264/assets/gk-neo-moment-1.webp?v=177900246500680330921795529587", "Duftkerze von geilstekerze im Alltag", 1200),
  moment2: sq(CDN + "t/264/assets/gk-neo-moment-2.webp?v=101632335989738297861795529587", "Duftkerze von geilstekerze als Teamgeschenk", 1200),
  best: sq(CDN + "collections/bestseller-spruchkerzen-bio-duftkerze-mit-spruch-geilstekerzede.webp?v=1787331162&width=1500", "Bestseller-Spruchkerzen von geilstekerze", 1500),
};

export const GEIL_IMAGE_URLS = Object.values(GEIL_IMAGES).map((i) => i.src);

const LEGAL = "Wird vor Veröffentlichung mit Ihren Pflichtangaben ergänzt.";

const base: SiteModel = {
  version: 1,
  locale: "de-DE",
  siteUrl: null,
  brand: {
    name: "geilstekerze",
    logo: { src: CDN + "files/Duftkerze_mit_Spruch__geilstekerze_Logo.png?v=1780566065&width=600", alt: "Logo geilstekerze", width: null, height: null },
    colors: { primary: "#c8a96e", accent: "#c8a96e", background: "#fafaf9", text: "#111827" },
    tagline: "Bio-Duftkerzen mit Spruch, handgegossen in Hünfelden aus 100 % veganem Bio-Sojawachs.",
  },
  business: {
    schemaType: "Store",
    legalName: null,
    street: null,
    postalCode: null,
    city: "Hünfelden",
    country: "DE",
    phone: null,
    email: null,
    areaServed: [],
    sameAs: [],
    evidenceIds: ["ev-about"],
  },
  evidence: [
    { id: "ev-about", source: "own_site", url: null, excerpt: "FIXTURE nach Pitch-Lauf: Jede Kerze wird in unserer Manufaktur in Hünfelden in Hessen von Hand gegossen. 100 % veganes Bio-Sojawachs." },
    { id: "ev-wachs", source: "own_site", url: null, excerpt: "FIXTURE nach Pitch-Lauf: Wir verwenden 100 % veganes Bio-Sojawachs." },
    { id: "ev-brenndauer", source: "own_site", url: null, excerpt: "FIXTURE nach Pitch-Lauf: Eine Kerze brennt rund 80 Stunden, bis sie aufgebraucht ist." },
    { id: "ev-garantie", source: "own_site", url: null, excerpt: "FIXTURE nach Pitch-Lauf: Sie haben eine 30-Tage-Geld-zurück-Garantie, zusätzlich zu Ihren gesetzlichen Gewährleistungsrechten." },
  ],
  pages: [
    {
      slug: "",
      kind: "home",
      navLabel: "Start",
      title: "geilstekerze – Duftkerzen mit Spruch, handgegossen in Hessen",
      metaDescription: "Bio-Duftkerzen aus 100 % veganem Sojawachs, mit frechem Spruch oder Ihrem eigenen Text, Foto oder Logo. Handgegossen in Hünfelden.",
      h1: "Duftkerzen mit Spruch, die man wirklich verschenken will",
      primaryIntent: "Wo bekomme ich handgegossene Duftkerzen mit Spruch als Geschenk?",
      keywords: ["Duftkerze mit Spruch", "Kerze als Geschenk"],
      blocks: [
        {
          type: "hero",
          eyebrow: "Handgegossen in Hünfelden",
          heading: "Duftkerzen mit Spruch, die man wirklich verschenken will",
          subheading: "Bio-Duftkerzen aus 100 % veganem Sojawachs, mit frechem Spruch oder Ihrem eigenen Text, Foto oder Logo.",
          primaryCta: { label: "Zu den Spruchkerzen", href: "/duftkerzen-mit-spruch" },
          secondaryCta: { label: "Kerze personalisieren", href: "/personalisierte-kerzen" },
          image: GEIL_IMAGES.hero,
        },
        {
          type: "features",
          heading: "Was macht unsere Kerzen besonders?",
          items: [
            { icon: "heart", title: "Handgegossen", text: "Jede Kerze wird in unserer Manufaktur in Hünfelden in Hessen von Hand gegossen." },
            { icon: "leaf", title: "Veganes Bio-Sojawachs", text: "Wir verwenden 100 % veganes Bio-Sojawachs." },
            { icon: "document", title: "Spruch oder eigener Text", text: "Wählen Sie einen Spruch aus unserem Sortiment oder personalisieren Sie mit Text, Foto oder Logo." },
            { icon: "shield", title: "30 Tage Geld zurück", text: "Sie haben eine 30-Tage-Geld-zurück-Garantie, zusätzlich zu Ihren gesetzlichen Gewährleistungsrechten." },
          ],
        },
        {
          type: "stats",
          heading: "Auf einen Blick",
          items: [
            { value: "100 %", label: "veganes Bio-Sojawachs", evidenceIds: ["ev-wachs"] },
            { value: "80 Stunden", label: "Brenndauer, bis die Kerze aufgebraucht ist", evidenceIds: ["ev-brenndauer"] },
            { value: "30 Tage", label: "Geld-zurück-Garantie", evidenceIds: ["ev-garantie"] },
          ],
        },
        {
          type: "textMedia",
          heading: "Für wen eignet sich eine Kerze mit Spruch?",
          paragraphs: [
            "Eine Kerze mit Spruch eignet sich für alle, denen ein Satz mehr sagt als ein Standardgeschenk: Freundinnen, Familie, Kolleginnen und Kollegen.",
            "Der Spruch macht das Geschenk persönlich, der Duft macht es nützlich. Statt in einer Schublade zu verschwinden, wird die Kerze angezündet und genutzt.",
          ],
          image: GEIL_IMAGES.genug,
          reverse: false,
        },
        {
          type: "features",
          heading: "Welche Kerzen bieten wir an?",
          items: [
            { icon: "star", title: "Duftkerzen mit Spruch", text: "Fertige Spruchkerzen, von herzlich bis frech, direkt zum Verschenken." },
            { icon: "sun", title: "Personalisierte Kerzen", text: "Ihr eigener Text, ein Foto oder ein Logo auf der Kerze." },
            { icon: "users", title: "Kerzen für Firmen", text: "Für Team-Events, Jubiläen und Auszeichnungen, mit Logo ohne Aufpreis." },
          ],
        },
        {
          type: "cta",
          heading: "Fragen zu Ihrer Kerze?",
          text: "Schreiben Sie uns, wenn Sie Hilfe bei Auswahl, Personalisierung oder größeren Stückzahlen brauchen.",
          cta: { label: "Kontakt aufnehmen", href: "/kontakt" },
        },
      ],
    },
    {
      slug: "duftkerzen-mit-spruch",
      kind: "service",
      navLabel: "Kerzen mit Spruch",
      title: "Duftkerzen mit Spruch: das Geschenk, das etwas sagt",
      metaDescription: "Handgegossene Bio-Duftkerzen mit Sprüchen, die zum Lachen bringen oder Mut machen. So finden Sie den passenden Spruch.",
      h1: "Duftkerzen mit Spruch: das Geschenk, das etwas sagt",
      primaryIntent: "Wie finde ich die passende Kerze mit Spruch?",
      keywords: ["Duftkerze mit Spruch"],
      blocks: [
        {
          type: "hero",
          heading: "Duftkerzen mit Spruch: das Geschenk, das etwas sagt",
          subheading: "Handgegossene Bio-Duftkerzen mit Sprüchen, die zum Lachen bringen oder Mut machen.",
          primaryCta: { label: "Beratung anfragen", href: "/kontakt" },
          secondaryCta: { label: "Lieber eigener Text?", href: "/personalisierte-kerzen" },
          image: GEIL_IMAGES.best,
        },
        {
          type: "textMedia",
          heading: "Wie finde ich den passenden Spruch?",
          paragraphs: [
            "Wählen Sie den Spruch nach der Person, nicht nach dem Anlass: Was würde sie selbst sagen oder worüber würde sie lachen?",
            "Für gute Freundinnen funktionieren freche Sprüche, für jemanden, der gerade Zuspruch braucht, eher aufmunternde Sätze.",
          ],
          image: GEIL_IMAGES.moment1,
          reverse: true,
        },
        {
          type: "scrollStory",
          heading: "Von herzlich bis frech",
          scenes: [
            { title: "Für Weinliebhaberinnen", text: "Sprüche rund um Wein für alle, die den Abend gern mit einem Glas ausklingen lassen.", image: GEIL_IMAGES.moment1 },
            { title: "Mit Augenzwinkern", text: "Sprüche für Menschen, die sich selbst nicht zu ernst nehmen.", image: GEIL_IMAGES.genug },
            { title: "Für spontane Gemüter", text: "Für alle, bei denen Vernunft schon lange keine Rolle mehr spielt.", image: GEIL_IMAGES.moment2 },
          ],
        },
        {
          type: "cta",
          heading: "Unsicher, welcher Spruch passt?",
          text: "Beschreiben Sie uns kurz die Person und den Anlass, wir helfen bei der Auswahl.",
          cta: { label: "Nachricht schreiben", href: "/kontakt" },
        },
      ],
    },
    {
      slug: "personalisierte-kerzen",
      kind: "service",
      navLabel: "Personalisieren",
      title: "Personalisierte Kerzen mit eigenem Text, Foto oder Logo",
      metaDescription: "Ihr eigener Text, ein Foto oder ein Logo auf einer handgegossenen Bio-Duftkerze: so entsteht ein persönliches Geschenk.",
      h1: "Personalisierte Kerzen",
      primaryIntent: "Kann ich eine Kerze mit eigenem Text oder Foto bestellen?",
      keywords: [],
      blocks: [
        {
          type: "hero",
          heading: "Personalisierte Kerzen",
          subheading: "Ihr eigener Text, ein Foto oder ein Logo auf der Kerze.",
          primaryCta: { label: "Kerze anfragen", href: "/kontakt" },
          image: GEIL_IMAGES.moment1,
        },
        {
          type: "cta",
          heading: "Eigene Idee für Ihre Kerze?",
          text: "Schreiben Sie uns, was auf die Kerze soll.",
          cta: { label: "Kontakt aufnehmen", href: "/kontakt" },
        },
      ],
    },
    {
      slug: "kerzen-fuer-firmen",
      kind: "service",
      navLabel: "Für Firmen",
      title: "Kerzen für Firmen: Teamgeschenke mit Logo",
      metaDescription: "Für Team-Events, Jubiläen und Auszeichnungen: handgegossene Duftkerzen mit Ihrem Logo ohne Aufpreis.",
      h1: "Kerzen für Firmen",
      primaryIntent: "Gibt es Duftkerzen mit Logo als Firmengeschenk?",
      keywords: [],
      blocks: [
        {
          type: "hero",
          heading: "Kerzen für Firmen",
          subheading: "Für Team-Events, Jubiläen und Auszeichnungen, mit Logo ohne Aufpreis.",
          primaryCta: { label: "Angebot anfragen", href: "/kontakt" },
          image: GEIL_IMAGES.moment2,
        },
        {
          type: "cta",
          heading: "Größere Stückzahl geplant?",
          text: "Schreiben Sie uns, wir helfen bei Auswahl und Personalisierung.",
          cta: { label: "Kontakt aufnehmen", href: "/kontakt" },
        },
      ],
    },
    {
      slug: "faq",
      kind: "faq",
      navLabel: "FAQ",
      title: "Häufige Fragen zu Duftkerzen mit Spruch",
      metaDescription: "Antworten auf häufige Fragen zu Brenndauer, Sojawachs und Geld-zurück-Garantie bei geilstekerze.",
      h1: "Häufige Fragen",
      primaryIntent: "Welche Fragen haben Kundinnen zu den Kerzen?",
      keywords: [],
      blocks: [
        {
          type: "faq",
          heading: "Antworten auf häufige Fragen",
          items: [
            { question: "Wie lange brennt eine Kerze?", answer: "Eine Kerze brennt rund 80 Stunden, bis sie aufgebraucht ist." },
            { question: "Woraus bestehen die Kerzen?", answer: "Grundlage jeder Kerze ist veganes Bio-Sojawachs." },
            { question: "Gibt es eine Geld-zurück-Garantie?", answer: "Ja, Sie haben eine 30-Tage-Geld-zurück-Garantie, zusätzlich zu Ihren gesetzlichen Gewährleistungsrechten." },
            { question: "Kann ich eigenen Text, ein Foto oder ein Logo auf die Kerze bekommen?", answer: "Ja, Sie können mit Text, Foto oder Logo personalisieren." },
            { question: "Gibt es Kerzen für Firmen?", answer: "Ja, für Team-Events, Jubiläen und Auszeichnungen, mit Logo ohne Aufpreis." },
          ],
        },
      ],
    },
    {
      slug: "kontakt",
      kind: "contact",
      navLabel: "Kontakt",
      title: "Kontakt zu geilstekerze in Hünfelden",
      metaDescription: "Schreiben Sie uns bei Fragen zu Auswahl, Personalisierung oder größeren Stückzahlen. Wir helfen gern weiter.",
      h1: "Kontakt",
      primaryIntent: "Wie erreiche ich geilstekerze?",
      keywords: [],
      blocks: [{ type: "contact", heading: "Schreiben Sie uns", text: "Wir helfen bei Auswahl und Personalisierung.", showForm: true }],
    },
    {
      slug: "impressum",
      kind: "legal",
      navLabel: "Impressum",
      title: "Impressum – geilstekerze",
      metaDescription: "Impressum von geilstekerze. Pflichtangaben werden vor Veröffentlichung ergänzt.",
      h1: "Impressum",
      primaryIntent: "Impressum",
      keywords: [],
      blocks: [{ type: "textMedia", heading: "Impressum", paragraphs: [LEGAL], reverse: false }],
    },
    {
      slug: "datenschutz",
      kind: "legal",
      navLabel: "Datenschutz",
      title: "Datenschutz – geilstekerze",
      metaDescription: "Datenschutzerklärung von geilstekerze. Pflichtangaben werden vor Veröffentlichung ergänzt.",
      h1: "Datenschutz",
      primaryIntent: "Datenschutz",
      keywords: [],
      blocks: [{ type: "textMedia", heading: "Datenschutz", paragraphs: [LEGAL], reverse: false }],
    },
  ],
};

/** Wie nach dem Generator-Nachlauf (Startseite hat hier features, aber kein steps → erster features-Block wird Story). */
export const geilstekerzeModel: SiteModel = ensureHomeFaq(ensureHomeScrollStory(base, GEIL_IMAGE_URLS).model).model;
export const geilstekerzeModelRaw: SiteModel = base;

/**
 * FIXTURE nach den Inhalten eines echten Pitch-Laufs (Abdichtungstechnik Rodloff, Artefakt p8):
 * Texte und öffentliche https-Bild-URLs wurden aus dem Artefakt übernommen, damit die Sichtprüfung des Compilers
 * an realistischem Material stattfindet. Die Startseite durchläuft wie im Generator `ensureHomeScrollStory`
 * (die echte Generierung hatte keine Scroll-Story). Nur für Tests und Entwicklung.
 */
import type { SiteModel } from "../../../shared/siteModel";
import { ensureHomeFaq, ensureHomeScrollStory } from "../enhance";

const IMG = "https://www.aufsteigendefeuchtigkeit.com/";
const im = (file: string, alt: string) => ({ src: IMG + file, alt, width: 1200, height: 800 });

const LEGAL = "Wird vor Veröffentlichung mit Ihren Pflichtangaben ergänzt.";

export const RODLOFF_IMAGE_URLS = [
  IMG + "img-hero-thermal.jpg",
  IMG + "Querdurchfeuchtung.jpg",
  IMG + "vorher.webp",
  IMG + "nachher.webp",
  IMG + "Rissverpressung_Harzverpressung.jpg",
  IMG + "schimmel-wand-keller-hessen.jpg",
  IMG + "img-boss-10.jpg",
];

const base: SiteModel = {
  version: 1,
  locale: "de-DE",
  siteUrl: null,
  brand: {
    name: "Abdichtungstechnik Rodloff",
    logo: {
      src: "https://cwb-62-238-48-172.sslip.io/uploads/38e1c4647c684f97bf33edc9d8c002ff.jpg",
      alt: "Logo Abdichtungstechnik Rodloff",
      width: null,
      height: null,
    },
    colors: { primary: "#c8a96e", accent: "#c8a96e", background: "#fafaf9", text: "#111827" },
    tagline: "Abdichtung gegen aufsteigende Feuchtigkeit und nasse Kellerwände im Westerwald, möglichst ohne Aufgraben.",
  },
  business: {
    schemaType: "LocalBusiness",
    legalName: null,
    street: null,
    postalCode: null,
    city: null,
    country: "DE",
    phone: "0641-350 992 27",
    email: "info@abdichtungstechnik-hessen.de",
    areaServed: ["Westerwald"],
    sameAs: [],
    evidenceIds: ["ev-contact"],
  },
  evidence: [
    { id: "ev-contact", source: "own_site", url: null, excerpt: "FIXTURE nach Pitch-Lauf: Telefon 0641-350 992 27, E-Mail info@abdichtungstechnik-hessen.de, Westerwald" },
  ],
  pages: [
    {
      slug: "",
      kind: "home",
      navLabel: "Start",
      title: "Abdichtungstechnik Rodloff – Feuchte Keller im Westerwald",
      metaDescription: "Abdichtung gegen aufsteigende Feuchtigkeit und nasse Kellerwände im Westerwald: sauber, gezielt und möglichst ohne Aufgraben.",
      h1: "Feuchter Keller im Westerwald? Abdichtung möglichst ohne Aufgraben",
      primaryIntent: "Wer dichtet feuchte Keller im Westerwald ab, ohne aufzugraben?",
      keywords: ["Kellerabdichtung Westerwald", "Horizontalsperre", "aufsteigende Feuchtigkeit"],
      blocks: [
        {
          type: "hero",
          eyebrow: "Abdichtungstechnik Rodloff · Westerwald",
          heading: "Feuchter Keller im Westerwald? Abdichtung möglichst ohne Aufgraben",
          subheading: "Wir dichten gegen aufsteigende Feuchtigkeit, nasse Kellerwände und kapillare Querdurchfeuchtung ab: sauber, gezielt und mit schonenden Injektionsverfahren.",
          primaryCta: { label: "Feuchte Stelle schildern", href: "/kontakt" },
          secondaryCta: { label: "Zur Horizontalsperre", href: "/horizontalsperre" },
          image: im("img-hero-thermal.jpg", "Wärmebild einer feuchten Wand mit sichtbaren Feuchtezonen"),
        },
        {
          type: "textMedia",
          heading: "Trocknen feuchte Wände von allein wieder?",
          paragraphs: [
            "Nein, feuchte Wände trocknen selten von allein, solange die Ursache bestehen bleibt.",
            "Unbehandelt folgen oft Salzschäden, abplatzender Putz, muffiger Geruch, ein erhöhtes Schimmelrisiko und Wertverlust der Immobilie. Eine frühe Ursachenanalyse verhindert meist teure Fehlmaßnahmen.",
          ],
          image: im("Querdurchfeuchtung.jpg", "Durchfeuchtete Kellerwand mit Salzausblühungen und abplatzendem Putz"),
          reverse: false,
        },
        {
          type: "features",
          heading: "Welche Leistungen helfen gegen Feuchtigkeit?",
          intro: "Welche Abdichtung sinnvoll ist, entscheidet die Ursache: aufsteigende Feuchtigkeit, seitliche Durchfeuchtung, Risse oder Fassadenfeuchte.",
          items: [
            { icon: "shield", title: "Horizontalsperre", text: "Injektion gegen aufsteigende Feuchtigkeit, dauerhaft dicht mit Porophob-K, möglichst ohne Aufgraben." },
            { icon: "home", title: "Kellerabdichtung", text: "Horizontale und vertikale Abdichtung feuchter Keller, abgestimmt auf die Schadensursache." },
            { icon: "wrench", title: "Rissinjektion", text: "Speziell entwickelte Harze für Risse in Beton und Mauerwerk, kraftschlüssig auch bei Druckwasser." },
            { icon: "leaf", title: "Schimmelbeseitigung", text: "Professionelle Beseitigung von Schimmelbefall inklusive Ursachenanalyse." },
            { icon: "search", title: "Infrarot-Analyse", text: "Präzise Messung mit FLIR-Wärmebildkamera: Feuchtigkeit und Wärmebrücken werden sichtbar." },
          ],
        },
        {
          type: "steps",
          heading: "Wie gehen wir bei Ihrem Feuchteschaden vor?",
          items: [
            { title: "Schaden schildern", text: "Sie beschreiben uns kurz Ihre feuchte Stelle per Telefon oder E-Mail." },
            { title: "Ursache analysieren", text: "Wir klären, ob aufsteigende Feuchtigkeit, seitliche Durchfeuchtung, Risse oder Fassadenfeuchte vorliegen, bei Bedarf mit Wärmebildkamera." },
            { title: "Verfahren festlegen", text: "Wir wählen das Abdichtungsverfahren, das zur Ursache passt, statt Symptome zu überdecken." },
            { title: "Gezielt abdichten", text: "Die Ausführung erfolgt sauber und möglichst ohne Aufgraben." },
          ],
        },
        {
          type: "cta",
          heading: "Feuchte Stelle erkannt?",
          text: "Beschreiben Sie uns kurz Ihren Schaden. Wir sagen Ihnen, welcher nächste Schritt sinnvoll ist.",
          cta: { label: "Jetzt Kontakt aufnehmen", href: "/kontakt" },
        },
      ],
    },
    {
      slug: "horizontalsperre",
      kind: "service",
      navLabel: "Horizontalsperre",
      title: "Horizontalsperre gegen aufsteigende Feuchtigkeit im Westerwald",
      metaDescription: "Schonende Injektion ins Mauerwerk, dauerhaft dicht mit Porophob-K, möglichst ohne Aufgraben. So wird eine Horizontalsperre eingebracht.",
      h1: "Horizontalsperre gegen aufsteigende Feuchtigkeit im Westerwald",
      primaryIntent: "Was ist eine Horizontalsperre und wie wird sie eingebracht?",
      keywords: ["Horizontalsperre", "aufsteigende Feuchtigkeit"],
      blocks: [
        {
          type: "hero",
          heading: "Horizontalsperre gegen aufsteigende Feuchtigkeit im Westerwald",
          subheading: "Schonende Injektion ins Mauerwerk, dauerhaft dicht mit Porophob-K, möglichst ohne Aufgraben.",
          primaryCta: { label: "Schaden schildern", href: "/kontakt" },
          image: im("Querdurchfeuchtung.jpg", "Mauerwerk mit aufsteigender Feuchtigkeit und kapillarer Querdurchfeuchtung"),
        },
        {
          type: "textMedia",
          heading: "Was ist eine Horizontalsperre?",
          paragraphs: [
            "Eine Horizontalsperre ist eine Sperrschicht im Mauerwerk, die verhindert, dass Feuchtigkeit kapillar in der Wand nach oben steigt.",
            "Fehlt sie oder ist sie beschädigt, zieht Wasser aus dem Boden in die Wand. Die Folgen sind nasse Kellerwände, Salzschäden und abplatzender Putz.",
          ],
          reverse: false,
        },
        {
          type: "textMedia",
          heading: "Wie wird die Horizontalsperre eingebracht?",
          paragraphs: [
            "Wir bringen die Horizontalsperre per Injektionsverfahren ein, dauerhaft dicht mit Porophob-K und möglichst ohne Aufgraben.",
            "Das Verfahren ist schonend und gezielt. Vor der Ausführung klären wir, ob tatsächlich aufsteigende Feuchtigkeit die Ursache ist.",
          ],
          image: im("vorher.webp", "Feuchte Kellerwand vor der Abdichtung"),
          reverse: true,
        },
        {
          type: "faq",
          heading: "Häufige Fragen zur Horizontalsperre",
          items: [
            { question: "Woran erkenne ich aufsteigende Feuchtigkeit?", answer: "Typisch sind feuchte Zonen im unteren Wandbereich, Salzausblühungen, abplatzender Putz und muffiger Geruch. Sicherheit gibt erst eine Ursachenanalyse." },
            { question: "Muss dafür das Haus aufgegraben werden?", answer: "In der Regel nicht. Die Horizontalsperre wird per Injektion ins Mauerwerk eingebracht, möglichst ohne Aufgraben." },
          ],
        },
        {
          type: "cta",
          heading: "Steigt Feuchtigkeit in Ihren Wänden auf?",
          text: "Schildern Sie uns Ihren Fall. Seitliche Nässe im Keller behandeln wir mit einer Kellerabdichtung.",
          cta: { label: "Kontakt aufnehmen", href: "/kontakt" },
        },
      ],
    },
    {
      slug: "kellerabdichtung",
      kind: "service",
      navLabel: "Kellerabdichtung",
      title: "Kellerabdichtung im Westerwald – nasse Kellerwände abdichten",
      metaDescription: "Horizontale und vertikale Abdichtung feuchter Keller, abgestimmt auf die Schadensursache. Gezielt, sauber und möglichst ohne Aufgraben.",
      h1: "Kellerabdichtung im Westerwald",
      primaryIntent: "Wie wird ein feuchter Keller dauerhaft abgedichtet?",
      keywords: ["Kellerabdichtung"],
      blocks: [
        {
          type: "hero",
          heading: "Kellerabdichtung im Westerwald",
          subheading: "Horizontale und vertikale Abdichtung feuchter Keller, abgestimmt auf die Schadensursache.",
          primaryCta: { label: "Schaden schildern", href: "/kontakt" },
          image: im("nachher.webp", "Kellerwand nach der Abdichtung"),
        },
        {
          type: "features",
          heading: "Wann hilft eine Kellerabdichtung?",
          items: [
            { icon: "shield", title: "Seitliche Durchfeuchtung", text: "Wasser drückt von außen gegen die Kellerwand und dringt in das Mauerwerk ein." },
            { icon: "home", title: "Feuchter Sockelbereich", text: "Die Wand ist im unteren Bereich dauerhaft feucht und zeigt Salzausblühungen." },
            { icon: "search", title: "Unklare Ursache", text: "Wir klären die Ursache zuerst, bei Bedarf mit der Wärmebildkamera." },
          ],
        },
        {
          type: "cta",
          heading: "Keller feucht?",
          text: "Wir sagen Ihnen, welche Abdichtung zur Ursache passt.",
          cta: { label: "Kontakt aufnehmen", href: "/kontakt" },
        },
      ],
    },
    {
      slug: "ueber-uns",
      kind: "about",
      navLabel: "Über uns",
      title: "Über Abdichtungstechnik Rodloff – Feuchtigkeitsschäden im Westerwald",
      metaDescription: "Abdichtungstechnik Rodloff beseitigt Feuchtigkeitsschäden im Westerwald: Ursache klären, Verfahren wählen, sauber abdichten.",
      h1: "Über Abdichtungstechnik Rodloff",
      primaryIntent: "Wer steckt hinter Abdichtungstechnik Rodloff?",
      keywords: [],
      blocks: [
        {
          type: "textMedia",
          heading: "Wer arbeitet bei Ihnen vor Ort?",
          paragraphs: ["Abdichtungstechnik Rodloff arbeitet im Westerwald und klärt bei jedem Schaden zuerst die Ursache, bevor ein Verfahren gewählt wird."],
          image: im("img-boss-10.jpg", "Abdichtungstechnik Rodloff bei der Arbeit"),
          reverse: false,
        },
      ],
    },
    {
      slug: "faq",
      kind: "faq",
      navLabel: "FAQ",
      title: "Häufige Fragen zu feuchten Kellern und Abdichtung",
      metaDescription: "Antworten auf häufige Fragen zu aufsteigender Feuchtigkeit, Kellerabdichtung und Injektionsverfahren im Westerwald.",
      h1: "Häufige Fragen zu feuchten Kellern",
      primaryIntent: "Welche Fragen haben Eigentümer zu feuchten Kellern?",
      keywords: [],
      blocks: [
        {
          type: "faq",
          heading: "Antworten auf häufige Fragen",
          items: [
            { question: "Trocknen feuchte Wände von allein?", answer: "Nein, feuchte Wände trocknen selten von allein, solange die Ursache bestehen bleibt." },
            { question: "Woran erkenne ich aufsteigende Feuchtigkeit?", answer: "Typisch sind feuchte Zonen im unteren Wandbereich, Salzausblühungen, abplatzender Putz und muffiger Geruch. Sicherheit gibt erst eine Ursachenanalyse." },
            { question: "Muss dafür das Haus aufgegraben werden?", answer: "In der Regel nicht. Die Horizontalsperre wird per Injektion ins Mauerwerk eingebracht, möglichst ohne Aufgraben." },
            { question: "Wie finden Sie die Ursache eines Feuchteschadens?", answer: "Wir klären, ob aufsteigende Feuchtigkeit, seitliche Durchfeuchtung, Risse oder Fassadenfeuchte vorliegen, bei Bedarf mit Wärmebildkamera." },
            { question: "Was ist eine Horizontalsperre?", answer: "Eine Horizontalsperre ist eine Sperrschicht im Mauerwerk, die verhindert, dass Feuchtigkeit kapillar in der Wand nach oben steigt." },
          ],
        },
      ],
    },
    {
      slug: "kontakt",
      kind: "contact",
      navLabel: "Kontakt",
      title: "Kontakt zu Abdichtungstechnik Rodloff im Westerwald",
      metaDescription: "Schildern Sie uns Ihre feuchte Stelle per Telefon oder E-Mail. Wir sagen Ihnen, welcher nächste Schritt sinnvoll ist.",
      h1: "Kontakt",
      primaryIntent: "Wie erreiche ich Abdichtungstechnik Rodloff?",
      keywords: [],
      blocks: [{ type: "contact", heading: "Schildern Sie uns Ihren Schaden", text: "Telefon oder E-Mail genügt.", showForm: true }],
    },
    {
      slug: "impressum",
      kind: "legal",
      navLabel: "Impressum",
      title: "Impressum – Abdichtungstechnik Rodloff",
      metaDescription: "Impressum von Abdichtungstechnik Rodloff. Pflichtangaben werden vor Veröffentlichung ergänzt.",
      h1: "Impressum",
      primaryIntent: "Impressum",
      keywords: [],
      blocks: [{ type: "textMedia", heading: "Impressum", paragraphs: [LEGAL], reverse: false }],
    },
    {
      slug: "datenschutz",
      kind: "legal",
      navLabel: "Datenschutz",
      title: "Datenschutz – Abdichtungstechnik Rodloff",
      metaDescription: "Datenschutzerklärung von Abdichtungstechnik Rodloff. Pflichtangaben werden vor Veröffentlichung ergänzt.",
      h1: "Datenschutz",
      primaryIntent: "Datenschutz",
      keywords: [],
      blocks: [{ type: "textMedia", heading: "Datenschutz", paragraphs: [LEGAL], reverse: false }],
    },
  ],
};

/** Wie nach dem Generator-Nachlauf: Startseite mit Scroll-Story (aus den vorhandenen steps). */
export const rodloffModel: SiteModel = ensureHomeFaq(ensureHomeScrollStory(base, RODLOFF_IMAGE_URLS).model).model;
export const rodloffModelRaw: SiteModel = base;

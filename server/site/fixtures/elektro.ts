/**
 * FIXTURE: Beispiel-SiteModel für Tests, Entwicklung und Sichtprüfung des Site-Compilers.
 *
 * ACHTUNG: Alle Angaben (Firma, Anschrift, Telefon, E-Mail, Zahlen, Kundenstimme) sind FIKTIV und nur für
 * diese Fixture erfunden. Die Evidenz-Einträge sind ausdrücklich als Fixture gekennzeichnet. Nichts davon darf
 * in ein Kundenprojekt oder eine echte Vorschau übernommen werden.
 *
 * Bilder: Inline-SVG-Platzhalter als data-URI, damit alles offline funktioniert.
 */
import type { SiteModel } from "../../../shared/siteModel";

function svgDataUri(opts: { c1: string; c2: string; variant: "house" | "plug" | "sun" | "grid" | "check" }): string {
  const { c1, c2, variant } = opts;
  const shapes: Record<string, string> = {
    house: `<path d="M240 520 600 230l360 290v330H240z" fill="#fff" fill-opacity=".92"/><rect x="540" y="620" width="120" height="230" rx="10" fill="${c1}"/><circle cx="600" cy="470" r="46" fill="${c2}"/>`,
    plug: `<rect x="470" y="300" width="260" height="320" rx="56" fill="#fff" fill-opacity=".94"/><rect x="520" y="190" width="30" height="130" rx="12" fill="#fff"/><rect x="650" y="190" width="30" height="130" rx="12" fill="#fff"/><path d="M600 620v200" stroke="#fff" stroke-width="30" stroke-linecap="round"/><path d="M620 380 560 500h60l-20 90 80-130h-60z" fill="${c2}"/>`,
    sun: `<circle cx="600" cy="400" r="130" fill="${c2}"/><g stroke="#fff" stroke-width="22" stroke-linecap="round" opacity=".9"><path d="M600 170v-60M600 630v60M370 400h-60M830 400h60M437 237l-42-42M763 563l42 42M763 237l42-42M437 563l-42 42"/></g><path d="M200 800 330 640h540l130 160z" fill="#fff" fill-opacity=".92"/>`,
    grid: `<g fill="#fff" fill-opacity=".92"><rect x="260" y="250" width="320" height="200" rx="26"/><rect x="620" y="250" width="320" height="200" rx="26"/><rect x="260" y="490" width="320" height="200" rx="26"/></g><rect x="620" y="490" width="320" height="200" rx="26" fill="${c2}"/><path d="M700 590h160M780 540v100" stroke="#fff" stroke-width="22" stroke-linecap="round"/>`,
    check: `<circle cx="600" cy="450" r="230" fill="#fff" fill-opacity=".94"/><path d="m490 455 80 80 150-170" fill="none" stroke="${c1}" stroke-width="42" stroke-linecap="round" stroke-linejoin="round"/>`,
  };
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>` +
    `<rect width="1200" height="900" fill="url(#g)"/>` +
    `<circle cx="1040" cy="120" r="260" fill="#fff" fill-opacity=".09"/><circle cx="110" cy="820" r="320" fill="#fff" fill-opacity=".07"/>` +
    shapes[variant] +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const img = (variant: Parameters<typeof svgDataUri>[0]["variant"], alt: string, c1 = "#0b3a8c", c2 = "#f59e0b") => ({
  src: svgDataUri({ c1, c2, variant }),
  alt,
  width: 1200,
  height: 900,
});

const PLACEHOLDER_LEGAL = "Wird vor Veröffentlichung mit Ihren Pflichtangaben ergänzt.";

export const elektroModel: SiteModel = {
  version: 1,
  locale: "de-DE",
  siteUrl: null,
  brand: {
    name: "Voltwerk Muster",
    logo: null,
    colors: { primary: "#0b57d0", accent: "#f59e0b", background: "#ffffff", text: "#0f172a" },
    tagline: "Elektrobetrieb für Wohnhaus und Gewerbe (Fixture, fiktiv)",
  },
  business: {
    schemaType: "LocalBusiness",
    legalName: "Voltwerk Muster GmbH",
    street: "Musterstraße 12",
    postalCode: "12345",
    city: "Musterstadt",
    country: "DE",
    phone: "+49 123 4567890",
    email: "info@voltwerk-muster.example",
    areaServed: ["Musterstadt", "Beispielkreis"],
    sameAs: [],
    evidenceIds: ["ev-impressum"],
  },
  evidence: [
    {
      id: "ev-impressum",
      source: "own_site",
      url: "https://www.voltwerk-muster.example/impressum",
      excerpt: "FIXTURE (fiktiv): Voltwerk Muster GmbH, Musterstraße 12, 12345 Musterstadt, Tel. +49 123 4567890, info@voltwerk-muster.example",
    },
    {
      id: "ev-gruendung",
      source: "customer_briefing",
      url: null,
      excerpt: "FIXTURE (fiktiv): Gegründet 2009 als Zwei-Mann-Betrieb, heute 12 Mitarbeitende, Meisterbetrieb im Elektrohandwerk.",
    },
    {
      id: "ev-notdienst",
      source: "customer_briefing",
      url: null,
      excerpt: "FIXTURE (fiktiv): Störungsmeldungen werden werktags innerhalb von 24 Stunden beantwortet.",
    },
    {
      id: "ev-stimme-1",
      source: "customer_briefing",
      url: null,
      excerpt: "FIXTURE (fiktiv, kein echter Kunde): „Die Wallbox lief am selben Tag, der Monteur hat alles sauber erklärt.“ (Beispiel-Kundin)",
    },
  ],
  pages: [
    // ── Startseite ──────────────────────────────────────────────────────────
    {
      slug: "",
      kind: "home",
      navLabel: "Start",
      title: "Voltwerk Muster – Elektrobetrieb für Haus und Gewerbe",
      metaDescription:
        "Elektroinstallation, Wallbox und Photovoltaik aus einer Hand: Voltwerk Muster plant, installiert und dokumentiert Ihre Anlage. Festpreisangebot nach Vor-Ort-Termin.",
      h1: "Elektrotechnik, die einfach funktioniert",
      primaryIntent: "Welcher Elektrobetrieb in der Nähe übernimmt Installation, Wallbox und Photovoltaik?",
      keywords: ["Elektriker Musterstadt", "Elektroinstallation", "Wallbox installieren", "Photovoltaik Anlage"],
      blocks: [
        {
          type: "hero",
          eyebrow: "Elektrobetrieb in Musterstadt",
          heading: "Elektrotechnik, die einfach funktioniert",
          subheading:
            "Wir installieren, erweitern und prüfen Elektroanlagen in Wohnhäusern und Betrieben. Sie bekommen vorab ein Festpreisangebot und am Ende eine saubere Dokumentation.",
          primaryCta: { label: "Angebot anfragen", href: "/kontakt" },
          secondaryCta: { label: "Leistungen ansehen", href: "/elektroinstallation" },
          image: img("house", "Platzhalterbild: stilisiertes Haus mit beleuchtetem Fenster"),
        },
        {
          type: "features",
          heading: "Was wir für Sie übernehmen",
          intro: "Von der neuen Steckdose bis zur kompletten Hausinstallation: ein Ansprechpartner, ein Angebot, eine Rechnung.",
          items: [
            { icon: "bolt", title: "Elektroinstallation", text: "Neubau, Sanierung und Erweiterung: Zählerschrank, Stromkreise, Steckdosen und Schalter normgerecht ausgeführt." },
            { icon: "plug", title: "Wallbox und Ladeinfrastruktur", text: "Wir prüfen Ihren Hausanschluss, melden die Wallbox beim Netzbetreiber an und nehmen sie in Betrieb." },
            { icon: "sun", title: "Photovoltaik", text: "Planung und Montage von Solaranlagen inklusive Wechselrichter, Zählerkonzept und Anmeldung." },
            { icon: "shield", title: "Prüfung und Wartung", text: "Wiederkehrende Prüfungen elektrischer Anlagen und Geräte mit Protokoll für Versicherung und Betrieb." },
            { icon: "lightbulb", title: "Beleuchtung", text: "Effiziente LED-Konzepte für Wohnräume, Büros und Hallen, auf Wunsch mit Smart-Steuerung." },
            { icon: "wrench", title: "Störungsbehebung", text: "Wenn etwas ausfällt, suchen wir die Ursache und beheben sie, bevor wir etwas austauschen." },
          ],
        },
        {
          type: "textMedia",
          heading: "Warum Kundinnen und Kunden zu uns kommen",
          paragraphs: [
            "Weil Sie bei uns vor dem Auftrag wissen, was es kostet und wann wir fertig sind. Jedes Angebot entsteht nach einem Termin vor Ort, nicht am Schreibtisch.",
            "Unsere Monteure erklären, was sie tun, und hinterlassen die Anlage ordentlich. Zum Abschluss erhalten Sie eine Dokumentation mit Schaltplan und Prüfprotokoll.",
          ],
          image: img("grid", "Platzhalterbild: Raster aus Schaltflächen", "#0e7490", "#f59e0b"),
          reverse: false,
        },
        {
          type: "scrollStory",
          heading: "So entsteht Ihre neue Elektroanlage",
          scenes: [
            { title: "Beratung vor Ort", text: "Wir sehen uns Zählerschrank, Leitungswege und Wünsche gemeinsam an und klären, was technisch sinnvoll ist.", image: img("house", "Platzhalterbild: Haus", "#0b3a8c", "#f59e0b") },
            { title: "Festpreisangebot", text: "Sie erhalten eine verständliche Aufstellung mit Material, Arbeitszeit und Terminvorschlag, ohne versteckte Positionen.", image: img("grid", "Platzhalterbild: Angebotsübersicht", "#0e7490", "#f59e0b") },
            { title: "Installation", text: "Ein festes Team führt die Arbeiten aus, schützt Böden und Möbel und hält Sie über den Fortschritt auf dem Laufenden.", image: img("plug", "Platzhalterbild: Steckdose und Kabel", "#7c3aed", "#f59e0b") },
            { title: "Abnahme und Dokumentation", text: "Wir prüfen die Anlage, messen nach und übergeben Ihnen Protokolle und Schaltplan für Ihre Unterlagen.", image: img("check", "Platzhalterbild: Prüfhaken", "#047857", "#f59e0b") },
          ],
        },
        {
          type: "stats",
          heading: "Der Betrieb in Zahlen",
          items: [
            { value: "2009", label: "Gründungsjahr", evidenceIds: ["ev-gruendung"] },
            { value: "12", label: "Mitarbeitende", evidenceIds: ["ev-gruendung"] },
            { value: "24 h", label: "Antwort auf Störungsmeldungen, werktags", evidenceIds: ["ev-notdienst"] },
          ],
        },
        {
          type: "testimonials",
          heading: "Stimmen aus der Beispiel-Kundschaft",
          items: [{ quote: "Die Wallbox lief am selben Tag, der Monteur hat alles sauber erklärt.", author: "Beispiel-Kundin (Fixture)", evidenceIds: ["ev-stimme-1"] }],
        },
        {
          type: "faq",
          heading: "Häufige Fragen",
          items: [
            { question: "Wie schnell bekomme ich ein Angebot?", answer: "Nach Ihrer Anfrage vereinbaren wir einen Vor-Ort-Termin. Das schriftliche Festpreisangebot folgt im Anschluss an diesen Termin." },
            { question: "Arbeiten Sie auch für Gewerbekunden?", answer: "Ja. Wir betreuen Wohnhäuser, Büros und kleinere Betriebe. Für größere Objekte stimmen wir den Umfang vorab mit Ihnen ab." },
            { question: "Kümmern Sie sich um die Anmeldung beim Netzbetreiber?", answer: "Ja, die Anmeldung von Wallbox oder Solaranlage gehört bei uns zum Leistungsumfang, soweit der Netzbetreiber sie für Ihre Anlage verlangt." },
            { question: "Bekomme ich eine Dokumentation?", answer: "Zu jeder Installation erhalten Sie ein Prüfprotokoll und, wo sinnvoll, einen aktualisierten Schaltplan." },
          ],
        },
        {
          type: "cta",
          heading: "Ihr Projekt in guten Händen",
          text: "Schildern Sie uns kurz, was Sie vorhaben. Wir melden uns und vereinbaren einen Termin vor Ort.",
          cta: { label: "Jetzt Angebot anfragen", href: "/kontakt" },
        },
      ],
    },
    // ── Leistung 1 ──────────────────────────────────────────────────────────
    {
      slug: "elektroinstallation",
      kind: "service",
      navLabel: "Elektroinstallation",
      title: "Elektroinstallation in Musterstadt – Neubau und Sanierung",
      metaDescription:
        "Elektroinstallation für Neubau, Sanierung und Erweiterung in Musterstadt: normgerecht geplant, sauber ausgeführt und mit Prüfprotokoll dokumentiert.",
      h1: "Elektroinstallation für Neubau und Sanierung",
      primaryIntent: "Was kostet und wie läuft eine Elektroinstallation im Haus ab?",
      keywords: ["Elektroinstallation", "Elektriker Sanierung", "Zählerschrank erneuern"],
      blocks: [
        {
          type: "hero",
          eyebrow: "Leistung",
          heading: "Elektroinstallation für Neubau und Sanierung",
          subheading: "Wir planen und installieren Ihre Elektrik so, dass sie sicher, übersichtlich und für spätere Erweiterungen vorbereitet ist.",
          primaryCta: { label: "Beratungstermin anfragen", href: "/kontakt" },
          image: img("plug", "Platzhalterbild: Steckdose mit Stecker", "#7c3aed", "#f59e0b"),
        },
        {
          type: "textMedia",
          heading: "Was zur Elektroinstallation gehört",
          paragraphs: [
            "Eine Elektroinstallation umfasst alle festen Leitungen, Verteiler, Schalter und Steckdosen eines Gebäudes. Bei uns beginnt sie mit einer Bestandsaufnahme und endet mit einer Messung und Dokumentation.",
            "Bei Sanierungen prüfen wir zuerst, was wiederverwendet werden kann. Das spart Material und Zeit, solange die Sicherheit nicht leidet.",
          ],
          image: img("grid", "Platzhalterbild: Schaltschrank", "#0e7490", "#f59e0b"),
          reverse: true,
        },
        {
          type: "steps",
          heading: "Der Ablauf in vier Schritten",
          items: [
            { title: "Termin vor Ort", text: "Wir nehmen den Bestand auf und besprechen Ihre Wünsche." },
            { title: "Angebot", text: "Sie erhalten ein Festpreisangebot mit Leistungsumfang und Terminplan." },
            { title: "Ausführung", text: "Unser Team installiert nach Plan und hält Sie auf dem Laufenden." },
            { title: "Übergabe", text: "Wir messen, protokollieren und erklären Ihnen die Anlage." },
          ],
        },
        {
          type: "faq",
          heading: "Fragen zur Elektroinstallation",
          items: [
            { question: "Muss für eine Sanierung die gesamte Elektrik erneuert werden?", answer: "Nicht zwingend. Wir prüfen den Bestand und empfehlen nur, was aus Sicherheitsgründen oder für Ihre Pläne nötig ist." },
            { question: "Wie lange dauert eine Installation?", answer: "Das hängt vom Umfang ab. Im Angebot nennen wir Ihnen einen konkreten Zeitraum für Ihr Projekt." },
          ],
        },
        {
          type: "cta",
          heading: "Elektroinstallation planen?",
          text: "Wir beraten Sie vor Ort und erstellen ein Festpreisangebot.",
          cta: { label: "Termin anfragen", href: "/kontakt" },
        },
      ],
    },
    // ── Leistung 2 (ohne Hero: testet Seitenkopf mit H1) ─────────────────────
    {
      slug: "wallbox-ladestation",
      kind: "service",
      navLabel: "Wallbox",
      title: "Wallbox installieren lassen – Anmeldung und Montage",
      metaDescription:
        "Wallbox für Ihr E-Auto: Wir prüfen den Hausanschluss, montieren die Ladestation, melden sie beim Netzbetreiber an und nehmen sie in Betrieb.",
      h1: "Wallbox installieren lassen",
      primaryIntent: "Wer installiert eine Wallbox und meldet sie beim Netzbetreiber an?",
      keywords: ["Wallbox installieren", "Ladestation Zuhause", "Wallbox Anmeldung"],
      blocks: [
        {
          type: "textMedia",
          heading: "Was bei der Wallbox-Installation passiert",
          paragraphs: [
            "Wir montieren Ihre Wallbox an der passenden Stelle, legen die Zuleitung und sichern sie im Zählerschrank ab. Davor prüfen wir, ob Ihr Hausanschluss die Leistung hergibt.",
            "Die Anmeldung beim Netzbetreiber übernehmen wir, soweit sie für Ihre Wallbox verlangt wird. Zum Schluss nehmen wir die Station gemeinsam mit Ihnen in Betrieb.",
          ],
          image: img("plug", "Platzhalterbild: Ladestation", "#7c3aed", "#f59e0b"),
          reverse: false,
        },
        {
          type: "steps",
          heading: "So kommt die Wallbox an die Wand",
          items: [
            { title: "Anschluss prüfen", text: "Wir bewerten Zählerschrank, Leitungswege und verfügbare Leistung." },
            { title: "Montage", text: "Wir montieren die Station und verlegen die Zuleitung." },
            { title: "Anmeldung", text: "Wir stellen die erforderlichen Meldungen beim Netzbetreiber." },
            { title: "Inbetriebnahme", text: "Wir testen die Ladung und zeigen Ihnen die Bedienung." },
          ],
        },
        {
          type: "faq",
          heading: "Fragen zur Wallbox",
          items: [{ question: "Brauche ich eine Genehmigung für die Wallbox?", answer: "Das hängt von Leistung und Netzbetreiber ab. Wir klären bei der Vor-Ort-Prüfung, welche Meldungen für Ihre Anlage nötig sind." }],
        },
        {
          type: "cta",
          heading: "Wallbox anfragen",
          text: "Nennen Sie uns Ihr Fahrzeug und Ihren Stellplatz, wir melden uns mit einem Terminvorschlag.",
          cta: { label: "Wallbox anfragen", href: "/kontakt" },
        },
      ],
    },
    // ── Über uns ────────────────────────────────────────────────────────────
    {
      slug: "ueber-uns",
      kind: "about",
      navLabel: "Über uns",
      title: "Über Voltwerk Muster – Ihr Elektrobetrieb in Musterstadt",
      metaDescription: "Lernen Sie Voltwerk Muster kennen: ein Meisterbetrieb im Elektrohandwerk mit festem Team, klaren Preisen und sauberer Dokumentation.",
      h1: "Ein Betrieb, der zu seinem Wort steht",
      primaryIntent: "Wer steckt hinter Voltwerk Muster?",
      keywords: ["Elektrobetrieb Musterstadt", "Meisterbetrieb Elektro"],
      blocks: [
        {
          type: "textMedia",
          heading: "Wer wir sind",
          paragraphs: [
            "Voltwerk Muster ist ein Elektrobetrieb aus Musterstadt, der 2009 gegründet wurde und heute von zwölf Mitarbeitenden getragen wird.",
            "Wir arbeiten als Meisterbetrieb im Elektrohandwerk und legen Wert auf klare Absprachen und saubere Arbeit.",
          ],
          image: img("house", "Platzhalterbild: Betriebsgebäude", "#0b3a8c", "#f59e0b"),
          reverse: false,
        },
        {
          type: "features",
          heading: "Woran wir uns messen lassen",
          items: [
            { icon: "check", title: "Klare Preise", text: "Sie wissen vor dem Auftrag, was es kostet." },
            { icon: "clock", title: "Verlässliche Termine", text: "Wir nennen Zeiträume, die wir einhalten können." },
            { icon: "document", title: "Saubere Unterlagen", text: "Protokolle und Pläne gehören zu jedem Auftrag." },
          ],
        },
        {
          type: "cta",
          heading: "Lernen wir uns kennen",
          text: "Schreiben Sie uns, was Sie vorhaben.",
          cta: { label: "Kontakt aufnehmen", href: "/kontakt" },
        },
      ],
    },
    // ── FAQ-Seite ───────────────────────────────────────────────────────────
    {
      slug: "haeufige-fragen",
      kind: "faq",
      navLabel: "Fragen",
      title: "Häufige Fragen zu Elektroinstallation und Wallbox",
      metaDescription: "Antworten auf häufige Fragen zu Angebot, Ablauf, Anmeldung beim Netzbetreiber und Dokumentation bei Voltwerk Muster.",
      h1: "Häufige Fragen und Antworten",
      primaryIntent: "Welche Fragen stellen Kundinnen und Kunden vor einem Elektroauftrag?",
      keywords: [],
      blocks: [
        {
          type: "faq",
          heading: "Rund um Angebot und Ablauf",
          items: [
            { question: "Ist das Angebot kostenlos?", answer: "Der Vor-Ort-Termin ist unverbindlich. Bei größeren Objekten klären wir den Umfang vorab mit Ihnen." },
            { question: "Wer meldet die Anlage beim Netzbetreiber an?", answer: "Das übernehmen wir, soweit der Netzbetreiber eine Meldung für Ihre Anlage verlangt." },
            { question: "Erhalte ich ein Prüfprotokoll?", answer: "Ja. Nach Abschluss messen wir die Anlage nach und übergeben Ihnen das Protokoll." },
            { question: "Kann ich Wünsche während der Arbeiten ändern?", answer: "Kleine Änderungen sind meist möglich. Größere besprechen wir vorher, weil sie Preis und Termin beeinflussen." },
            { question: "Was passiert bei einer Störung?", answer: "Melden Sie sich bei uns, wir antworten werktags innerhalb von 24 Stunden und vereinbaren das weitere Vorgehen." },
          ],
        },
        {
          type: "cta",
          heading: "Ihre Frage fehlt?",
          text: "Schreiben Sie uns, wir antworten persönlich.",
          cta: { label: "Frage stellen", href: "/kontakt" },
        },
      ],
    },
    // ── Kontakt ─────────────────────────────────────────────────────────────
    {
      slug: "kontakt",
      kind: "contact",
      navLabel: "Kontakt",
      title: "Kontakt und Terminanfrage – Voltwerk Muster",
      metaDescription: "Termin für Elektroinstallation, Wallbox oder Photovoltaik anfragen: Telefon, E-Mail und Anschrift von Voltwerk Muster in Musterstadt.",
      h1: "Sprechen wir über Ihr Projekt",
      primaryIntent: "Wie erreiche ich Voltwerk Muster für einen Termin?",
      keywords: ["Elektriker Kontakt Musterstadt"],
      blocks: [
        {
          type: "contact",
          heading: "So erreichen Sie uns",
          text: "Rufen Sie uns an oder schreiben Sie kurz, worum es geht. Wir melden uns zeitnah mit einem Terminvorschlag.",
          showForm: true,
        },
        {
          type: "steps",
          heading: "Was nach Ihrer Anfrage passiert",
          items: [
            { title: "Rückmeldung", text: "Wir melden uns und klären offene Fragen." },
            { title: "Vor-Ort-Termin", text: "Wir sehen uns Ihr Projekt gemeinsam an." },
            { title: "Angebot", text: "Sie erhalten ein schriftliches Festpreisangebot." },
          ],
        },
      ],
    },
    // ── Rechtliches (Platzhalter, keine erfundenen Pflichtangaben) ───────────
    {
      slug: "impressum",
      kind: "legal",
      navLabel: "Impressum",
      title: "Impressum – Voltwerk Muster",
      metaDescription: "Impressum von Voltwerk Muster. Die Pflichtangaben werden vor der Veröffentlichung der Website ergänzt und geprüft.",
      h1: "Impressum",
      primaryIntent: "Impressum",
      keywords: [],
      blocks: [{ type: "textMedia", heading: "Angaben gemäß Telemediengesetz", paragraphs: [PLACEHOLDER_LEGAL], reverse: false }],
    },
    {
      slug: "datenschutz",
      kind: "legal",
      navLabel: "Datenschutz",
      title: "Datenschutzerklärung – Voltwerk Muster",
      metaDescription: "Datenschutzerklärung von Voltwerk Muster. Der verbindliche Text wird vor der Veröffentlichung der Website ergänzt und rechtlich geprüft.",
      h1: "Datenschutzerklärung",
      primaryIntent: "Datenschutzerklärung",
      keywords: [],
      blocks: [{ type: "textMedia", heading: "Hinweise zum Datenschutz", paragraphs: [PLACEHOLDER_LEGAL], reverse: false }],
    },
  ],
};

/** Variante mit Live-Domain (aktiviert canonical, Sitemap, absolute JSON-LD-URLs). */
export const elektroModelLive: SiteModel = { ...elektroModel, siteUrl: "https://www.voltwerk-muster.example" };

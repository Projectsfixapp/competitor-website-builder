/**
 * Legt ein Demo-Konto mit einem fertig analysierten Demo-Projekt an, dessen Build aus dem
 * Elektro-Fixture kompiliert wird (KLAR ALS FIKTIV GEKENNZEICHNET). Zweck: Vorschau und Bezahlschranke
 * vorführen, auch ohne KI-Key. Idempotent: vorhandenes Konto wird nicht verändert, Passwort nie ausgegeben,
 * wenn das Konto schon existiert.
 *
 *   DATABASE_URL=… DEMO_EMAIL=… DEMO_PASSWORD=… npx tsx scripts/seedDemo.ts
 */
import { hashPassword } from "../server/_core/password";
import * as db from "../server/db";
import { compileSite } from "../server/site/compiler";
import { elektroModel } from "../server/site/fixtures/elektro";

const email = process.env.DEMO_EMAIL?.trim().toLowerCase();
const password = process.env.DEMO_PASSWORD;
if (!process.env.DATABASE_URL || !email || !password || password.length < 12) {
  console.error("DATABASE_URL, DEMO_EMAIL und DEMO_PASSWORD (min. 12 Zeichen) setzen.");
  process.exit(1);
}

let user = await db.getUserByEmail(email);
if (!user) {
  const id = await db.createUser({
    openId: email,
    email,
    name: "Demo",
    passwordHash: await hashPassword(password),
    loginMethod: "password",
  });
  user = await db.getUserById(id);
  console.log("Demo-Konto angelegt.");
} else {
  console.log("Demo-Konto existiert bereits (unverändert).");
}
if (!user) throw new Error("Konto fehlt nach Anlage");

const existing = (await db.getProjectsByUser(user.id)).find((p) => p.name === "Demo: Voltwerk Muster (fiktiv)");
if (existing) {
  console.log(`Demo-Projekt existiert bereits (id ${existing.id}).`);
  process.exit(0);
}

const projectId = await db.createProject({
  userId: user.id,
  anonymousId: null,
  name: "Demo: Voltwerk Muster (fiktiv)",
  llmProvider: "claude",
  colorMode: "manual",
  backgroundColor: elektroModel.brand.colors.background,
  accentColors: [elektroModel.brand.colors.primary, elektroModel.brand.colors.accent],
  ownSiteUrl: null,
  uploadedLogoUrl: null,
  uploadedImageUrls: null,
} as Parameters<typeof db.createProject>[0]);
await db.insertCompetitorUrls(projectId, [
  "https://wettbewerber-1.example",
  "https://wettbewerber-2.example",
]);
await db.upsertAnalysisResult(projectId, {
  usps: ["Festpreisangebot vorab", "Dokumentation nach Abschluss"],
  keywords: ["elektriker musterstadt", "wallbox installation", "elektroinstallation sanierung"],
  toneOfVoice: "sachlich, verständlich",
  structurePatterns: ["Leistungsseiten je Gewerk", "FAQ je Leistung"],
  ctaPatterns: ["Angebot anfragen", "Termin vereinbaren"],
  targetAudience: "Hausbesitzer und kleine Betriebe (Demo-Daten)",
  competitorSummaries: [],
  scores: [],
} as Parameters<typeof db.upsertAnalysisResult>[1]);

const artifact = compileSite(elektroModel, { preview: false });
const build = await db.saveSiteBuild(projectId, artifact);
await db.updateProjectStatus(projectId, "done");
console.log(`Demo-Projekt ${projectId} mit Build ${build?.id} (${artifact.routes.length} Seiten) angelegt.`);
process.exit(0);

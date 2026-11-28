/**
 * Setzt das Demo-Kontingent zurück (vor einem Pitch). Zeigt vorher/nachher.
 *   DATABASE_URL=… npx tsx scripts/resetQuota.ts
 */
import { getUsage, resetUsage } from "../server/db";
import { LLM_COUNTER, RUN_COUNTER } from "../server/usage";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL fehlt");
  process.exit(1);
}
for (const name of [RUN_COUNTER, LLM_COUNTER]) {
  const before = await getUsage(name);
  await resetUsage(name);
  console.log(`${name}: ${before} -> ${await getUsage(name)}`);
}
process.exit(0);

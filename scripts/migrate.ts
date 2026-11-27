/**
 * Wendet alle Drizzle-Migrationen aus ./drizzle an.
 *   DATABASE_URL=mysql://… npx tsx scripts/migrate.ts
 */
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL fehlt");
  process.exit(1);
}

await migrate(drizzle(url), { migrationsFolder: "./drizzle" });
console.log("Migrationen angewandt.");
process.exit(0);

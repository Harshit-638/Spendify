import path from "node:path";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { env } from "../config/env.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runMigrations() {
  // Neon best practice: run migrations over the direct (unpooled) connection string
  const connectionString = env.DATABASE_URL_UNPOOLED || env.DATABASE_URL;
  const migrationPool = new Pool({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 15_000,
  });

  try {
    const db = drizzle(migrationPool);
    const migrationsFolder = path.join(__dirname, "migrations");
    await migrate(db, { migrationsFolder });
    console.log("Database migrations applied successfully.");
  } finally {
    await migrationPool.end();
  }
}

runMigrations().catch((error) => {
  console.error("Failed to apply database migrations:", error);
  process.exitCode = 1;
});

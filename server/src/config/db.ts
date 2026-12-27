import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "./env.js";
import * as schema from "../db/schema/index.js";

// Use Neon's pooled connection string for runtime Express / Vercel Function traffic
export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.isVercel ? 3 : 8,
  idleTimeoutMillis: env.isVercel ? 10_000 : 20_000,
  connectionTimeoutMillis: 10_000,
});

// Prevent idle Neon pooler disconnects (ECONNRESET) from crashing the process
pool.on("error", (err) => {
  console.error("Postgres pool idle client error:", err.message);
});

export const db = drizzle(pool, { schema });

export async function checkDatabaseHealth(): Promise<boolean> {
  const result = await pool.query("SELECT 1 AS ok");
  return result.rows[0]?.ok === 1;
}

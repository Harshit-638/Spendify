import { eq } from "drizzle-orm";
import { db, pool } from "../config/db.js";
import { user } from "./schema/index.js";

/**
 * Controlled one-time server-side script to promote an existing registered user
 * to the `admin` role without exposing public admin registration or hardcoded credentials.
 *
 * Usage:
 *   npm run admin:promote --workspace=@spendify/server -- --email=admin@example.com
 */
async function promoteAdmin() {
  const emailArg = process.argv.find((arg) => arg.startsWith("--email="));
  const email = (
    emailArg?.slice("--email=".length) ??
    process.env.ADMIN_EMAIL ??
    ""
  )
    .trim()
    .toLowerCase();

  if (!email) {
    console.error("Provide --email=<registered-email> or ADMIN_EMAIL.");
    process.exitCode = 1;
    return;
  }

  const [updated] = await db
    .update(user)
    .set({ role: "admin", updatedAt: new Date() })
    .where(eq(user.email, email))
    .returning({ id: user.id, email: user.email, role: user.role });

  if (!updated) {
    console.error(`No registered Spendify user found for email: ${email}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Promoted ${updated.email} (id: ${updated.id}) to ${updated.role}.`);
}

promoteAdmin()
  .catch((error) => {
    console.error("Admin promotion failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

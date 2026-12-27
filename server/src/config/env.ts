import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../../..");

// Load .env.local first (Neon CLI default), then .env as fallback without overriding
for (const envPath of [
  path.join(process.cwd(), ".env.local"),
  path.join(process.cwd(), ".env"),
  path.join(rootDir, ".env.local"),
  path.join(rootDir, ".env"),
]) {
  dotenv.config({ path: envPath, override: false });
}

const vercelProdOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
  : "";
const vercelDeployOrigin = process.env.VERCEL_URL?.trim()
  ? `https://${process.env.VERCEL_URL.trim()}`
  : "";
const vercelBranchOrigin = process.env.VERCEL_BRANCH_URL?.trim()
  ? `https://${process.env.VERCEL_BRANCH_URL.trim()}`
  : "";
const defaultPublicOrigin =
  vercelProdOrigin || vercelDeployOrigin || "http://localhost:4000";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z
    .string()
    .url()
    .default(vercelProdOrigin || vercelDeployOrigin || "http://localhost:5173"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_URL_UNPOOLED: z.string().min(1).optional(),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.string().url().default(defaultPublicOrigin),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues
    .map((i) => `${i.path.join(".")}: ${i.message}`)
    .join("; ");
  throw new Error(`Invalid server environment configuration: ${issues}`);
}

const isLocalAuthUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(
  parsed.data.BETTER_AUTH_URL,
);

const allowedOrigins = Array.from(
  new Set([
    parsed.data.CLIENT_ORIGIN,
    parsed.data.BETTER_AUTH_URL,
    ...(vercelProdOrigin ? [vercelProdOrigin] : []),
    ...(vercelDeployOrigin ? [vercelDeployOrigin] : []),
    ...(vercelBranchOrigin ? [vercelBranchOrigin] : []),
    ...(parsed.data.NODE_ENV !== "production" || isLocalAuthUrl
      ? [
          "http://localhost:5173",
          "http://localhost:4000",
          "http://127.0.0.1:5173",
          "http://127.0.0.1:4000",
        ]
      : []),
  ]),
);

export const env = {
  ...parsed.data,
  isVercel: Boolean(process.env.VERCEL),
  allowedOrigins,
  googleOAuthEnabled: Boolean(
    parsed.data.GOOGLE_CLIENT_ID.trim() &&
      parsed.data.GOOGLE_CLIENT_SECRET.trim(),
  ),
} as const;

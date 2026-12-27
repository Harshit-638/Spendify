import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db.js";
import { env } from "./env.js";
import * as schema from "../db/schema/index.js";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: env.allowedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "student",
        required: true,
        input: false,
      },
    },
  },
  socialProviders: env.googleOAuthEnabled
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      }
    : undefined,
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh daily on active use
    cookieCache: {
      enabled: false,
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ["x-vercel-forwarded-for", "x-forwarded-for"],
    },
    useSecureCookies:
      env.NODE_ENV === "production" && env.BETTER_AUTH_URL.startsWith("https://"),
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          await db
            .insert(schema.userPreferences)
            .values({
              userId: createdUser.id,
            })
            .onConflictDoNothing();

          await db
            .insert(schema.notifications)
            .values({
              userId: createdUser.id,
              type: "system",
              title: "Welcome to Spendify",
              message:
                "Your student finance workspace is ready. Set a monthly budget and daily spending limit to get started.",
              dedupeKey: `welcome:${createdUser.id}`,
            })
            .onConflictDoNothing();
        },
      },
    },
  },
});

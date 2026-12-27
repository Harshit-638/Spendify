import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./config/auth.js";
import { checkDatabaseHealth } from "./config/db.js";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { apiRateLimiter, authRateLimiter } from "./middleware/rateLimit.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { borrowLendRouter } from "./modules/borrowLend/borrowLend.routes.js";
import { budgetsRouter } from "./modules/budgets/budgets.routes.js";
import { categoriesRouter } from "./modules/categories/categories.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { goalsRouter } from "./modules/goals/goals.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { transactionsRouter } from "./modules/transactions/transactions.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, "../../client/dist");

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "https://lh3.googleusercontent.com"],
          connectSrc: Array.from(new Set(["'self'", ...env.allowedOrigins])),
        },
      },
    }),
  );

  app.use(
    cors({
      origin: env.allowedOrigins,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );

  // Mount Better Auth handler BEFORE express.json() so request streams stay intact
  app.use("/api/auth", authRateLimiter);
  app.all("/api/auth/*", toNodeHandler(auth));

  app.use(express.json({ limit: "1mb" }));
  app.use("/api", apiRateLimiter);

  app.get("/api/health", async (_req, res, next) => {
    try {
      const dbOk = await checkDatabaseHealth();
      res.status(dbOk ? 200 : 503).json({
        status: dbOk ? "ok" : "degraded",
        service: "spendify-api",
        database: dbOk ? "connected" : "disconnected",
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/config/auth", (_req, res) => {
    res.json({
      googleEnabled: env.googleOAuthEnabled,
      emailPasswordEnabled: true,
    });
  });

  app.use("/api/users", usersRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/transactions", transactionsRouter);
  app.use("/api/budgets", budgetsRouter);
  app.use("/api/goals", goalsRouter);
  app.use("/api/borrow-lend", borrowLendRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/notifications", notificationsRouter);

  // When running standalone Node in production, serve the React SPA from Express
  // (On Vercel, client/dist is served directly by CDN and vercel.json handles rewrites)
  const clientIndexHtml = path.join(clientDistDir, "index.html");
  if (!env.isVercel && env.NODE_ENV === "production" && fs.existsSync(clientIndexHtml)) {
    app.use(express.static(clientDistDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(clientIndexHtml);
    });
  } else {
    app.get("/", (_req, res) => {
      res.json({
        app: "Spendify",
        status: "running",
        api: "ok",
        health: "/api/health",
      });
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

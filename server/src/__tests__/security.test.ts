import crypto from "node:crypto";
import request from "supertest";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { db, pool } from "../config/db.js";
import { user } from "../db/schema/index.js";

const app = createApp();
const ORIGIN = "http://localhost:5173";

function extractCookies(setCookieHeader: string | string[] | undefined): string {
  if (!setCookieHeader) return "";
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : [setCookieHeader];
  return list.map((cookie) => cookie.split(";")[0]).join("; ");
}

describe("API Security, Validation & Notifications", () => {
  const suffix = crypto.randomBytes(5).toString("hex");
  const email = `sec.${suffix}@example.com`;
  const password = `LunarSec!${suffix}`;
  let userId = "";
  let cookie = "";

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Security Tester", email, password });
    userId = res.body.user.id;
    cookie = extractCookies(res.headers["set-cookie"]);
  });

  afterAll(async () => {
    if (userId) {
      await db.delete(user).where(eq(user.id, userId));
    }
    await pool.end();
  });

  it("includes Helmet security headers and rate-limit headers", async () => {
    const rootRes = await request(app).get("/");
    expect(rootRes.status).toBe(200);
    expect(rootRes.body).toEqual({
      app: "Spendify",
      status: "running",
      api: "ok",
      health: "/api/health",
    });

    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(res.headers["ratelimit-limit"]).toBeDefined();
  });

  it("returns 400 INVALID_JSON on malformed JSON body", async () => {
    const res = await request(app)
      .post("/api/transactions")
      .set("Cookie", cookie)
      .set("Content-Type", "application/json")
      .send('{"title": "broken"');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  it("rejects invalid UUID parameters with 400 VALIDATION_ERROR across routes", async () => {
    const [txRes, budgetRes, catRes, notifRes] = await Promise.all([
      request(app).delete("/api/transactions/not-a-uuid").set("Cookie", cookie),
      request(app).delete("/api/budgets/not-a-uuid").set("Cookie", cookie),
      request(app).delete("/api/categories/not-a-uuid").set("Cookie", cookie),
      request(app)
        .patch("/api/notifications/not-a-uuid/read")
        .set("Cookie", cookie),
    ]);

    expect(txRes.status).toBe(400);
    expect(budgetRes.status).toBe(400);
    expect(catRes.status).toBe(400);
    expect(notifRes.status).toBe(400);
  });

  it("returns 404 NOT_FOUND for unknown API routes and marks all notifications read", async () => {
    const unknownRes = await request(app)
      .get("/api/does-not-exist")
      .set("Cookie", cookie);
    expect(unknownRes.status).toBe(404);
    expect(unknownRes.body.error.code).toBe("NOT_FOUND");

    const markAllRes = await request(app)
      .post("/api/notifications/read-all")
      .set("Cookie", cookie);
    expect(markAllRes.status).toBe(200);
    expect(markAllRes.body.ok).toBe(true);

    const unreadRes = await request(app)
      .get("/api/notifications?unreadOnly=true")
      .set("Cookie", cookie);
    expect(unreadRes.status).toBe(200);
    expect(unreadRes.body.items).toHaveLength(0);
  });
});

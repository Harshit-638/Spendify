import crypto from "node:crypto";
import request from "supertest";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { db, pool } from "../config/db.js";
import { account, savingsGoals, transactions, user } from "../db/schema/index.js";

const app = createApp();
const ORIGIN = "http://localhost:5173";

function extractCookies(setCookieHeader: string | string[] | undefined): string {
  if (!setCookieHeader) return "";
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : [setCookieHeader];
  return list.map((cookie) => cookie.split(";")[0]).join("; ");
}

describe("Spendify Phase 1 API, Auth & Neon DB Integration", () => {
  const uniqueSuffix = crypto.randomBytes(6).toString("hex");
  const testEmail = `spendify.test.${uniqueSuffix}@example.com`;
  const testPassword = `LunarPass!${uniqueSuffix}`;
  let createdUserId: string | null = null;
  let sessionCookie = "";

  afterAll(async () => {
    if (createdUserId) {
      await db.delete(user).where(eq(user.id, createdUserId));
    }
    await pool.end();
  });

  it("reports healthy database connectivity on /api/health", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("connected");
  });

  it("rejects unauthenticated requests to private routes", async () => {
    const [meRes, dashRes, notifRes] = await Promise.all([
      request(app).get("/api/users/me"),
      request(app).get("/api/dashboard/overview"),
      request(app).get("/api/notifications"),
    ]);

    expect(meRes.status).toBe(401);
    expect(dashRes.status).toBe(401);
    expect(notifRes.status).toBe(401);
  });

  it("registers a student account, hashes the password, and initializes Neon records", async () => {
    const res = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({
        name: "Test Student",
        email: testEmail,
        password: testPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.user?.email).toBe(testEmail);
    createdUserId = res.body.user.id;
    sessionCookie = extractCookies(res.headers["set-cookie"]);
    expect(sessionCookie.length).toBeGreaterThan(0);

    // Ensure password is never stored in plaintext
    const [acct] = await db
      .select({ password: account.password })
      .from(account)
      .where(eq(account.userId, createdUserId!))
      .limit(1);

    expect(acct?.password).toBeTruthy();
    expect(acct?.password).not.toBe(testPassword);
    expect(acct?.password?.length).toBeGreaterThan(20);
  });

  it("reads and updates authenticated student preferences and dashboard overview", async () => {
    const meRes = await request(app)
      .get("/api/users/me")
      .set("Cookie", sessionCookie);

    expect(meRes.status).toBe(200);
    expect(meRes.body.email).toBe(testEmail);
    expect(meRes.body.currencyCode).toBe("INR");

    const badPatch = await request(app)
      .patch("/api/users/me")
      .set("Cookie", sessionCookie)
      .send({ dailyLimitMinor: -500 });

    expect(badPatch.status).toBe(400);
    expect(badPatch.body.error.code).toBe("VALIDATION_ERROR");

    const patchRes = await request(app)
      .patch("/api/users/me")
      .set("Cookie", sessionCookie)
      .send({
        currencyCode: "USD",
        monthlyBudgetLimitMinor: 80000,
        dailyLimitMinor: 2500,
        universityName: "State University",
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.currencyCode).toBe("USD");
    expect(patchRes.body.dailyLimitMinor).toBe(2500);
    expect(patchRes.body.universityName).toBe("State University");

    const dashRes = await request(app)
      .get("/api/dashboard/overview")
      .set("Cookie", sessionCookie);

    expect(dashRes.status).toBe(200);
    expect(dashRes.body.profile.currencyCode).toBe("USD");
    expect(dashRes.body.preferredSummary.currencyCode).toBe("USD");
    expect(dashRes.body.profile.dailyLimitMinor).toBe(2500);
    expect(dashRes.body.spendingTrend).toHaveLength(6);
    expect(dashRes.body.unreadNotificationsCount).toBeGreaterThanOrEqual(1);

    const notifRes = await request(app)
      .get("/api/notifications")
      .set("Cookie", sessionCookie);

    expect(notifRes.status).toBe(200);
    expect(notifRes.body.items.length).toBeGreaterThanOrEqual(1);

    const firstNotifId = notifRes.body.items[0].id;
    const readRes = await request(app)
      .patch(`/api/notifications/${firstNotifId}/read`)
      .set("Cookie", sessionCookie);

    expect(readRes.status).toBe(200);
    expect(readRes.body.isRead).toBe(true);
  });

  it("preserves original record currencies when preference changes and never mixes currency totals", async () => {
    const todayIso = new Date().toISOString().slice(0, 10);

    // Record created in INR + savings goal in INR
    await db.insert(transactions).values({
      userId: createdUserId!,
      type: "expense",
      currencyCode: "INR",
      amountMinor: 50000,
      title: "Mess Bill",
      paymentMethod: "upi",
      occurredOn: todayIso,
    });

    await db.insert(savingsGoals).values({
      userId: createdUserId!,
      title: "Semester Laptop",
      currencyCode: "INR",
      targetMinor: 5000000,
      currentMinor: 1000000,
    });

    // Switch preferred currency to JPY and add a JPY expense
    const jpyPrefRes = await request(app)
      .patch("/api/users/me")
      .set("Cookie", sessionCookie)
      .send({
        currencyCode: "JPY",
        dailyLimitMinor: 3000,
      });

    expect(jpyPrefRes.status).toBe(200);
    expect(jpyPrefRes.body.currencyCode).toBe("JPY");

    await db.insert(transactions).values({
      userId: createdUserId!,
      type: "expense",
      currencyCode: "JPY",
      amountMinor: 1500,
      title: "Campus Lunch",
      paymentMethod: "card",
      occurredOn: todayIso,
    });

    const mixedDash = await request(app)
      .get("/api/dashboard/overview")
      .set("Cookie", sessionCookie);

    expect(mixedDash.status).toBe(200);
    expect(mixedDash.body.hasMixedCurrencies).toBe(true);
    expect(mixedDash.body.exchangeRateConfigured).toBe(false);

    // Preferred summary (JPY) only counts JPY spend, never INR + JPY
    expect(mixedDash.body.preferredSummary.currencyCode).toBe("JPY");
    expect(mixedDash.body.preferredSummary.monthlyExpenseMinor).toBe(1500);
    expect(mixedDash.body.preferredSummary.todaySpentMinor).toBe(1500);

    // Separate currency buckets preserve exact amounts per ISO currency
    const inrBucket = mixedDash.body.currencySummaries.find(
      (s: { currencyCode: string }) => s.currencyCode === "INR",
    );
    const jpyBucket = mixedDash.body.currencySummaries.find(
      (s: { currencyCode: string }) => s.currencyCode === "JPY",
    );
    expect(inrBucket?.monthlyExpenseMinor).toBe(50000);
    expect(jpyBucket?.monthlyExpenseMinor).toBe(1500);

    // Historical INR records retained their original currency & amount
    const messTx = mixedDash.body.recentTransactions.find(
      (t: { title: string }) => t.title === "Mess Bill",
    );
    expect(messTx?.currencyCode).toBe("INR");
    expect(messTx?.amountMinor).toBe(50000);
    expect(mixedDash.body.primaryGoal?.currencyCode).toBe("INR");
    expect(mixedDash.body.primaryGoal?.targetMinor).toBe(5000000);
  });

  it("revokes session on sign-out and verifies login credentials", async () => {
    const signOutRes = await request(app)
      .post("/api/auth/sign-out")
      .set("Origin", ORIGIN)
      .set("Cookie", sessionCookie);

    expect(signOutRes.status).toBe(200);

    const afterLogoutMe = await request(app)
      .get("/api/users/me")
      .set("Cookie", sessionCookie);

    expect(afterLogoutMe.status).toBe(401);

    const badLogin = await request(app)
      .post("/api/auth/sign-in/email")
      .set("Origin", ORIGIN)
      .send({
        email: testEmail,
        password: "WrongPassword123!",
      });

    expect(badLogin.status).toBeGreaterThanOrEqual(400);

    const goodLogin = await request(app)
      .post("/api/auth/sign-in/email")
      .set("Origin", ORIGIN)
      .send({
        email: testEmail,
        password: testPassword,
      });

    expect(goodLogin.status).toBe(200);
    const refreshedCookie = extractCookies(goodLogin.headers["set-cookie"]);
    expect(refreshedCookie.length).toBeGreaterThan(0);

    const meAgain = await request(app)
      .get("/api/users/me")
      .set("Cookie", refreshedCookie);

    expect(meAgain.status).toBe(200);
    expect(meAgain.body.email).toBe(testEmail);
    expect(meAgain.body.currencyCode).toBe("JPY");
  });
});

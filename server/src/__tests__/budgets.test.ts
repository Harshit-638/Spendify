import crypto from "node:crypto";
import request from "supertest";
import { inArray } from "drizzle-orm";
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

describe("Day 2: Monthly Budgets & Alerts Integration", () => {
  const suffix = crypto.randomBytes(5).toString("hex");
  const emailA = `budget.usera.${suffix}@example.com`;
  const emailB = `budget.userb.${suffix}@example.com`;
  const password = `LunarBudget!${suffix}`;

  let userIdA = "";
  let userIdB = "";
  let cookieA = "";
  let cookieB = "";

  beforeAll(async () => {
    const resA = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Budget A", email: emailA, password });
    userIdA = resA.body.user.id;
    cookieA = extractCookies(resA.headers["set-cookie"]);

    const resB = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Budget B", email: emailB, password });
    userIdB = resB.body.user.id;
    cookieB = extractCookies(resB.headers["set-cookie"]);
  });

  afterAll(async () => {
    const ids = [userIdA, userIdB].filter(Boolean);
    if (ids.length > 0) {
      await db.delete(user).where(inArray(user.id, ids));
    }
    await pool.end();
  });

  it("rejects unauthenticated access to /api/budgets", async () => {
    const res = await request(app).get("/api/budgets");
    expect(res.status).toBe(401);
  });

  it("tracks budget progress, multi-currency isolation, warnings, editing, ownership, and deletion", async () => {
    const now = new Date();
    const month = now.toISOString().slice(0, 7);
    const today = now.toISOString().slice(0, 10);

    const catsRes = await request(app)
      .get("/api/categories")
      .set("Cookie", cookieA);
    const foodCat = catsRes.body.items.find(
      (c: { name: string }) => c.name === "Food & Mess",
    );
    const incomeCat = catsRes.body.items.find(
      (c: { name: string }) => c.name === "Family Allowance",
    );

    // Reject income category in budget
    const badCatRes = await request(app)
      .post("/api/budgets")
      .set("Cookie", cookieA)
      .send({
        categoryId: incomeCat.id,
        month,
        currencyCode: "INR",
        limitMinor: 50000,
      });
    expect(badCatRes.status).toBe(400);

    // Create INR Food & Mess budget of ₹500 (50000 minor) with 80% warning
    const createRes = await request(app)
      .post("/api/budgets")
      .set("Cookie", cookieA)
      .send({
        categoryId: foodCat.id,
        month,
        currencyCode: "INR",
        limitMinor: 50000,
        alertThresholdPct: 80,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("ok");
    const budgetId = createRes.body.id as string;

    // Duplicate category+month should return 409
    const dupRes = await request(app)
      .post("/api/budgets")
      .set("Cookie", cookieA)
      .send({
        categoryId: foodCat.id,
        month,
        currencyCode: "INR",
        limitMinor: 60000,
      });
    expect(dupRes.status).toBe(409);

    // Add a USD expense in the same category — must NOT pollute INR budget
    await request(app)
      .post("/api/transactions")
      .set("Cookie", cookieA)
      .send({
        title: "USD Snack",
        type: "expense",
        currencyCode: "USD",
        amountMinor: 2000,
        categoryId: foodCat.id,
        occurredOn: today,
      });

    // Add ₹420 INR expense -> 84% -> triggers warning
    await request(app)
      .post("/api/transactions")
      .set("Cookie", cookieA)
      .send({
        title: "Mess Meal Plan",
        type: "expense",
        currencyCode: "INR",
        amountMinor: 42000,
        categoryId: foodCat.id,
        occurredOn: today,
      });

    const listWarn = await request(app)
      .get(`/api/budgets?month=${month}`)
      .set("Cookie", cookieA);
    expect(listWarn.status).toBe(200);
    expect(listWarn.body.items[0].spentMinor).toBe(42000);
    expect(listWarn.body.items[0].remainingMinor).toBe(8000);
    expect(listWarn.body.items[0].percentage).toBe(84);
    expect(listWarn.body.items[0].status).toBe("warning");

    // Add ₹100 INR expense -> ₹520 / ₹500 -> 104% -> exceeded
    await request(app)
      .post("/api/transactions")
      .set("Cookie", cookieA)
      .send({
        title: "Late Night Canteen",
        type: "expense",
        currencyCode: "INR",
        amountMinor: 10000,
        categoryId: foodCat.id,
        occurredOn: today,
      });

    const listOver = await request(app)
      .get(`/api/budgets?month=${month}`)
      .set("Cookie", cookieA);
    expect(listOver.body.items[0].spentMinor).toBe(52000);
    expect(listOver.body.items[0].remainingMinor).toBe(-2000);
    expect(listOver.body.items[0].status).toBe("exceeded");

    // Verify notification alert was logged in Neon
    const notifRes = await request(app)
      .get("/api/notifications")
      .set("Cookie", cookieA);
    expect(
      notifRes.body.items.some(
        (n: { type: string }) => n.type === "budget_exceeded",
      ),
    ).toBe(true);

    // Dashboard includes monthlyBudgets
    const dashRes = await request(app)
      .get("/api/dashboard/overview")
      .set("Cookie", cookieA);
    expect(dashRes.body.monthlyBudgets.length).toBe(1);
    expect(dashRes.body.monthlyBudgets[0].status).toBe("exceeded");

    // Cross-user isolation
    const hijackPatch = await request(app)
      .patch(`/api/budgets/${budgetId}`)
      .set("Cookie", cookieB)
      .send({ limitMinor: 90000 });
    expect(hijackPatch.status).toBe(404);

    const hijackDel = await request(app)
      .delete(`/api/budgets/${budgetId}`)
      .set("Cookie", cookieB);
    expect(hijackDel.status).toBe(404);

    // Increase limit to ₹1,000 -> back to ok
    const editRes = await request(app)
      .patch(`/api/budgets/${budgetId}`)
      .set("Cookie", cookieA)
      .send({ limitMinor: 100000 });
    expect(editRes.status).toBe(200);
    expect(editRes.body.status).toBe("ok");
    expect(editRes.body.remainingMinor).toBe(48000);

    // Copy budgets from current month to next month
    const nextMonthDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const nextMonth = nextMonthDate.toISOString().slice(0, 7);
    const copyRes = await request(app)
      .post("/api/budgets/copy")
      .set("Cookie", cookieA)
      .send({ sourceMonth: month, targetMonth: nextMonth });
    expect(copyRes.status).toBe(201);
    expect(copyRes.body.copiedCount).toBe(1);
    expect(copyRes.body.items[0].month).toBe(nextMonth);

    // Re-running copy skips existing budgets safely
    const copyAgain = await request(app)
      .post("/api/budgets/copy")
      .set("Cookie", cookieA)
      .send({ sourceMonth: month, targetMonth: nextMonth });
    expect(copyAgain.status).toBe(201);
    expect(copyAgain.body.copiedCount).toBe(0);

    // Delete budget
    const delRes = await request(app)
      .delete(`/api/budgets/${budgetId}`)
      .set("Cookie", cookieA);
    expect(delRes.status).toBe(200);
  });
});

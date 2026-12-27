import crypto from "node:crypto";
import request from "supertest";
import { eq, inArray } from "drizzle-orm";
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

describe("Day 1: Categories & Transactions Integration", () => {
  const suffix = crypto.randomBytes(5).toString("hex");
  const emailA = `tx.usera.${suffix}@example.com`;
  const emailB = `tx.userb.${suffix}@example.com`;
  const password = `LunarTx!${suffix}`;

  let userIdA = "";
  let userIdB = "";
  let cookieA = "";
  let cookieB = "";

  beforeAll(async () => {
    const resA = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Student A", email: emailA, password });
    userIdA = resA.body.user.id;
    cookieA = extractCookies(resA.headers["set-cookie"]);

    const resB = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Student B", email: emailB, password });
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

  it("blocks unauthenticated access to categories and transactions", async () => {
    const [catsRes, txRes] = await Promise.all([
      request(app).get("/api/categories"),
      request(app).get("/api/transactions"),
    ]);
    expect(catsRes.status).toBe(401);
    expect(txRes.status).toBe(401);
  });

  it("supports seeded categories and user-scoped custom categories", async () => {
    const listRes = await request(app)
      .get("/api/categories")
      .set("Cookie", cookieA);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(8);

    const createRes = await request(app)
      .post("/api/categories")
      .set("Cookie", cookieA)
      .send({
        name: "Robotics Club",
        type: "expense",
        color: "#8B5CF6",
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.name).toBe("Robotics Club");
    const customCatId = createRes.body.id as string;

    const dupRes = await request(app)
      .post("/api/categories")
      .set("Cookie", cookieA)
      .send({ name: "robotics club", type: "expense" });
    expect(dupRes.status).toBe(409);

    const renameRes = await request(app)
      .patch(`/api/categories/${customCatId}`)
      .set("Cookie", cookieA)
      .send({ name: "Robotics Lab", color: "#34D399" });
    expect(renameRes.status).toBe(200);
    expect(renameRes.body.name).toBe("Robotics Lab");

    const dupRenameRes = await request(app)
      .patch(`/api/categories/${customCatId}`)
      .set("Cookie", cookieA)
      .send({ name: "Food & Mess" });
    expect(dupRenameRes.status).toBe(409);

    // User B must not see or use User A's custom category
    const listB = await request(app)
      .get("/api/categories")
      .set("Cookie", cookieB);
    expect(
      listB.body.items.some((c: { id: string }) => c.id === customCatId),
    ).toBe(false);

    const forbiddenAttach = await request(app)
      .post("/api/transactions")
      .set("Cookie", cookieB)
      .send({
        title: "Attempted cross-user category",
        type: "expense",
        currencyCode: "INR",
        amountMinor: 1000,
        categoryId: customCatId,
        occurredOn: new Date().toISOString().slice(0, 10),
      });
    expect(forbiddenAttach.status).toBe(400);

    // Protect category deletion when linked to a monthly budget
    const currentMonth = new Date().toISOString().slice(0, 7);
    const budgetRes = await request(app)
      .post("/api/budgets")
      .set("Cookie", cookieA)
      .send({
        categoryId: customCatId,
        month: currentMonth,
        currencyCode: "INR",
        limitMinor: 30000,
      });
    expect(budgetRes.status).toBe(201);

    const blockedDel = await request(app)
      .delete(`/api/categories/${customCatId}`)
      .set("Cookie", cookieA);
    expect(blockedDel.status).toBe(409);

    await request(app)
      .delete(`/api/budgets/${budgetRes.body.id}`)
      .set("Cookie", cookieA);

    const delRes = await request(app)
      .delete(`/api/categories/${customCatId}`)
      .set("Cookie", cookieA);
    expect(delRes.status).toBe(200);
  });

  it("creates, filters, edits, and deletes transactions and updates dashboard totals accurately", async () => {
    const today = new Date().toISOString().slice(0, 10);

    const catsRes = await request(app)
      .get("/api/categories")
      .set("Cookie", cookieA);
    const foodCat = catsRes.body.items.find(
      (c: { name: string }) => c.name === "Food & Mess",
    );
    const allowanceCat = catsRes.body.items.find(
      (c: { name: string }) => c.name === "Family Allowance",
    );

    const incRes = await request(app)
      .post("/api/transactions")
      .set("Cookie", cookieA)
      .send({
        title: "Monthly Allowance",
        type: "income",
        currencyCode: "INR",
        amountMinor: 100000,
        categoryId: allowanceCat.id,
        paymentMethod: "bank_transfer",
        occurredOn: today,
      });
    expect(incRes.status).toBe(201);

    const expRes = await request(app)
      .post("/api/transactions")
      .set("Cookie", cookieA)
      .send({
        title: "Hostel Mess Dinner",
        type: "expense",
        currencyCode: "INR",
        amountMinor: 25000,
        categoryId: foodCat.id,
        paymentMethod: "upi",
        occurredOn: today,
        note: "Shared with roommate",
      });
    expect(expRes.status).toBe(201);
    const expId = expRes.body.id as string;

    const usdRes = await request(app)
      .post("/api/transactions")
      .set("Cookie", cookieA)
      .send({
        title: "Cloud Lab Credits",
        type: "expense",
        currencyCode: "USD",
        amountMinor: 1500,
        paymentMethod: "card",
        occurredOn: today,
      });
    expect(usdRes.status).toBe(201);

    // Search & filter checks
    const searchRes = await request(app)
      .get("/api/transactions?search=roommate&type=expense")
      .set("Cookie", cookieA);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.total).toBe(1);
    expect(searchRes.body.items[0].id).toBe(expId);

    const badRange = await request(app)
      .get("/api/transactions?from=2026-12-31&to=2026-12-01")
      .set("Cookie", cookieA);
    expect(badRange.status).toBe(400);
    expect(badRange.body.error.code).toBe("VALIDATION_ERROR");

    const usdOnly = await request(app)
      .get("/api/transactions?currencyCode=USD")
      .set("Cookie", cookieA);
    expect(usdOnly.status).toBe(200);
    expect(usdOnly.body.total).toBe(1);
    expect(usdOnly.body.items[0].amountMinor).toBe(1500);

    // Verify dashboard totals (INR and USD never mixed)
    const dash1 = await request(app)
      .get("/api/dashboard/overview")
      .set("Cookie", cookieA);
    expect(dash1.status).toBe(200);
    expect(dash1.body.preferredSummary.currencyCode).toBe("INR");
    expect(dash1.body.preferredSummary.monthlyIncomeMinor).toBe(100000);
    expect(dash1.body.preferredSummary.monthlyExpenseMinor).toBe(25000);
    expect(dash1.body.preferredSummary.netBalanceMinor).toBe(75000);
    expect(dash1.body.hasMixedCurrencies).toBe(true);

    // User B cannot edit or delete User A's transaction
    const hijackPatch = await request(app)
      .patch(`/api/transactions/${expId}`)
      .set("Cookie", cookieB)
      .send({ title: "Tampered" });
    expect(hijackPatch.status).toBe(404);

    const hijackDelete = await request(app)
      .delete(`/api/transactions/${expId}`)
      .set("Cookie", cookieB);
    expect(hijackDelete.status).toBe(404);

    // User A edits the expense amount
    const patchRes = await request(app)
      .patch(`/api/transactions/${expId}`)
      .set("Cookie", cookieA)
      .send({ amountMinor: 30000, title: "Updated Mess Bill" });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.amountMinor).toBe(30000);

    const dash2 = await request(app)
      .get("/api/dashboard/overview")
      .set("Cookie", cookieA);
    expect(dash2.body.preferredSummary.monthlyExpenseMinor).toBe(30000);
    expect(dash2.body.preferredSummary.netBalanceMinor).toBe(70000);

    // User A deletes the expense
    const deleteRes = await request(app)
      .delete(`/api/transactions/${expId}`)
      .set("Cookie", cookieA);
    expect(deleteRes.status).toBe(200);

    const dash3 = await request(app)
      .get("/api/dashboard/overview")
      .set("Cookie", cookieA);
    expect(dash3.body.preferredSummary.monthlyExpenseMinor).toBe(0);
    expect(dash3.body.preferredSummary.netBalanceMinor).toBe(100000);
    expect(
      (await db.select({ id: user.id }).from(user).where(eq(user.id, userIdA)))
        .length,
    ).toBe(1);
  });
});

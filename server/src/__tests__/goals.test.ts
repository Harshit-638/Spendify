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

describe("Savings Goals Integration", () => {
  const suffix = crypto.randomBytes(5).toString("hex");
  const email = `goals.${suffix}@example.com`;
  const password = `GoalPass!${suffix}`;
  let userId = "";
  let cookie = "";

  beforeAll(async () => {
    const res = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Goal Student", email, password });
    userId = res.body.user.id;
    cookie = extractCookies(res.headers["set-cookie"]);
  });

  afterAll(async () => {
    if (userId) {
      await db.delete(user).where(eq(user.id, userId));
    }
    await pool.end();
  });

  it("creates, contributes to, completes, and deletes a savings goal", async () => {
    const createRes = await request(app)
      .post("/api/goals")
      .set("Origin", ORIGIN)
      .set("Cookie", cookie)
      .send({
        title: "Semester Laptop",
        currencyCode: "INR",
        targetMinor: 100000,
        currentMinor: 25000,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("active");
    expect(createRes.body.percentage).toBe(25);
    const goalId = createRes.body.id as string;

    const contribRes = await request(app)
      .post(`/api/goals/${goalId}/contribute`)
      .set("Origin", ORIGIN)
      .set("Cookie", cookie)
      .send({
        amountMinor: 75000,
        note: "Scholarship deposit",
      });

    expect(contribRes.status).toBe(200);
    expect(contribRes.body.currentMinor).toBe(100000);
    expect(contribRes.body.percentage).toBe(100);
    expect(contribRes.body.status).toBe("completed");

    const listRes = await request(app)
      .get("/api/goals")
      .set("Cookie", cookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items).toHaveLength(1);

    const deleteRes = await request(app)
      .delete(`/api/goals/${goalId}`)
      .set("Origin", ORIGIN)
      .set("Cookie", cookie);
    expect(deleteRes.status).toBe(200);
  });
});

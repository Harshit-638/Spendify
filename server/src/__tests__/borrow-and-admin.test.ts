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

describe("Borrow & Lend, Goal Edit, Category Protection & Admin RBAC", () => {
  const suffix = crypto.randomBytes(5).toString("hex");
  const studentEmail = `rbac.student.${suffix}@example.com`;
  const peerEmail = `rbac.peer.${suffix}@example.com`;
  const adminEmail = `rbac.admin.${suffix}@example.com`;
  const password = `LunarRbac!${suffix}`;

  let studentId = "";
  let peerId = "";
  let adminId = "";
  let studentCookie = "";
  let peerCookie = "";
  let adminCookie = "";

  beforeAll(async () => {
    // Attempt self-assignment of admin role at signup — must stay "student"
    const resStudent = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({
        name: "Student Role Check",
        email: studentEmail,
        password,
        role: "admin",
      });
    studentId = resStudent.body.user.id;
    studentCookie = extractCookies(resStudent.headers["set-cookie"]);

    const resPeer = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Peer Student", email: peerEmail, password });
    peerId = resPeer.body.user.id;
    peerCookie = extractCookies(resPeer.headers["set-cookie"]);

    const resAdmin = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Designated Admin", email: adminEmail, password });
    adminId = resAdmin.body.user.id;
    adminCookie = extractCookies(resAdmin.headers["set-cookie"]);

    // Controlled server-side promotion (simulating promote-admin.ts)
    await db
      .update(user)
      .set({ role: "admin" })
      .where(eq(user.id, adminId));
  });

  afterAll(async () => {
    const ids = [studentId, peerId, adminId].filter(Boolean);
    if (ids.length > 0) {
      await db.delete(user).where(inArray(user.id, ids));
    }
    await pool.end();
  });

  it("enforces Admin Portal RBAC: 401 unauthenticated, 403 student, 200 admin, no self-escalation", async () => {
    const unauthRes = await request(app).get("/api/admin/overview");
    expect(unauthRes.status).toBe(401);

    // Student attempting self-promotion via profile PATCH must stay student
    await request(app)
      .patch("/api/users/me")
      .set("Cookie", studentCookie)
      .send({ currencyCode: "INR", role: "admin" });

    const meRes = await request(app)
      .get("/api/users/me")
      .set("Cookie", studentCookie);
    expect(meRes.status).toBe(200);
    expect(meRes.body.role).toBe("student");

    const studentAdminGet = await request(app)
      .get("/api/admin/overview")
      .set("Cookie", studentCookie);
    expect(studentAdminGet.status).toBe(403);

    const studentRolePatch = await request(app)
      .patch(`/api/admin/users/${studentId}/role`)
      .set("Cookie", studentCookie)
      .send({ role: "admin" });
    expect(studentRolePatch.status).toBe(403);

    // Authorized admin can view stats without exposing financial amounts
    const adminRes = await request(app)
      .get("/api/admin/overview")
      .set("Cookie", adminCookie);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.stats.totalUsers).toBeGreaterThanOrEqual(3);
    expect(adminRes.body.system.databaseStatus).toBe("connected");
    expect(adminRes.body.users.length).toBeGreaterThanOrEqual(1);
    expect(adminRes.body.users[0]).not.toHaveProperty("password");

    // Admin cannot remove their own admin role
    const selfDemote = await request(app)
      .patch(`/api/admin/users/${adminId}/role`)
      .set("Cookie", adminCookie)
      .send({ role: "student" });
    expect(selfDemote.status).toBe(400);
  });

  it("tracks Borrow & Lend separately from income/expenses and handles repayments + due alerts", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86_400_000)
      .toISOString()
      .slice(0, 10);

    const createLent = await request(app)
      .post("/api/borrow-lend")
      .set("Cookie", studentCookie)
      .send({
        direction: "lent",
        personName: "Kabir",
        currencyCode: "INR",
        principalMinor: 50000,
        reason: "Lab printout split",
        issuedOn: today,
        dueOn: tomorrow,
      });
    expect(createLent.status).toBe(201);
    expect(createLent.body.remainingMinor).toBe(50000);
    const lentId = createLent.body.id as string;

    // Dashboard income/expenses must stay 0 (Borrow & Lend is kept separate)
    const dashRes = await request(app)
      .get("/api/dashboard/overview")
      .set("Cookie", studentCookie);
    expect(dashRes.body.preferredSummary.monthlyIncomeMinor).toBe(0);
    expect(dashRes.body.preferredSummary.monthlyExpenseMinor).toBe(0);
    expect(dashRes.body.preferredSummary.totalLentOpenMinor).toBe(50000);

    // Due-soon notification should be generated
    const notifRes = await request(app)
      .get("/api/notifications")
      .set("Cookie", studentCookie);
    expect(
      notifRes.body.items.some(
        (n: { type: string }) => n.type === "debt_due_soon",
      ),
    ).toBe(true);

    // Over-repayment must be rejected
    const overRepay = await request(app)
      .post(`/api/borrow-lend/${lentId}/repay`)
      .set("Cookie", studentCookie)
      .send({ amountMinor: 60000 });
    expect(overRepay.status).toBe(400);

    // Peer cannot access, edit, repay, or delete student's record
    const hijackPatch = await request(app)
      .patch(`/api/borrow-lend/${lentId}`)
      .set("Cookie", peerCookie)
      .send({ personName: "Tampered" });
    expect(hijackPatch.status).toBe(404);

    const hijackRepay = await request(app)
      .post(`/api/borrow-lend/${lentId}/repay`)
      .set("Cookie", peerCookie)
      .send({ amountMinor: 10000 });
    expect(hijackRepay.status).toBe(404);

    const hijackDel = await request(app)
      .delete(`/api/borrow-lend/${lentId}`)
      .set("Cookie", peerCookie);
    expect(hijackDel.status).toBe(404);

    // Partial repayment -> partial status
    const partialRepay = await request(app)
      .post(`/api/borrow-lend/${lentId}/repay`)
      .set("Cookie", studentCookie)
      .send({ amountMinor: 20000, note: "UPI first half" });
    expect(partialRepay.status).toBe(200);
    expect(partialRepay.body.status).toBe("partial");
    expect(partialRepay.body.remainingMinor).toBe(30000);

    // Remaining repayment -> settled status
    const finalRepay = await request(app)
      .post(`/api/borrow-lend/${lentId}/repay`)
      .set("Cookie", studentCookie)
      .send({ amountMinor: 30000 });
    expect(finalRepay.status).toBe(200);
    expect(finalRepay.body.status).toBe("settled");
    expect(finalRepay.body.remainingMinor).toBe(0);

    const delRes = await request(app)
      .delete(`/api/borrow-lend/${lentId}`)
      .set("Cookie", studentCookie);
    expect(delRes.status).toBe(200);
  });

  it("prevents deleting a custom category with transactions and supports goal editing", async () => {
    const today = new Date().toISOString().slice(0, 10);

    const catRes = await request(app)
      .post("/api/categories")
      .set("Cookie", studentCookie)
      .send({ name: "Hackathon Travel", type: "expense", color: "#38BDF8" });
    expect(catRes.status).toBe(201);
    const catId = catRes.body.id as string;

    const txRes = await request(app)
      .post("/api/transactions")
      .set("Cookie", studentCookie)
      .send({
        title: "Bus Ticket",
        type: "expense",
        currencyCode: "INR",
        amountMinor: 15000,
        categoryId: catId,
        occurredOn: today,
      });
    expect(txRes.status).toBe(201);

    const blockedDelete = await request(app)
      .delete(`/api/categories/${catId}`)
      .set("Cookie", studentCookie);
    expect(blockedDelete.status).toBe(409);

    const goalCreate = await request(app)
      .post("/api/goals")
      .set("Cookie", studentCookie)
      .send({
        title: "Semester Tablet",
        currencyCode: "INR",
        targetMinor: 2500000,
        currentMinor: 500000,
      });
    expect(goalCreate.status).toBe(201);

    const goalEdit = await request(app)
      .patch(`/api/goals/${goalCreate.body.id}`)
      .set("Cookie", studentCookie)
      .send({ title: "iPad for Notes", targetMinor: 2000000 });
    expect(goalEdit.status).toBe(200);
    expect(goalEdit.body.title).toBe("iPad for Notes");
    expect(goalEdit.body.targetMinor).toBe(2000000);

    // Peer cannot edit or delete student's savings goal or custom category
    const hijackGoalPatch = await request(app)
      .patch(`/api/goals/${goalCreate.body.id}`)
      .set("Cookie", peerCookie)
      .send({ title: "Hijacked" });
    expect(hijackGoalPatch.status).toBe(404);

    const hijackGoalDel = await request(app)
      .delete(`/api/goals/${goalCreate.body.id}`)
      .set("Cookie", peerCookie);
    expect(hijackGoalDel.status).toBe(404);

    const hijackCatPatch = await request(app)
      .patch(`/api/categories/${catId}`)
      .set("Cookie", peerCookie)
      .send({ name: "Hijacked Cat" });
    expect(hijackCatPatch.status).toBe(404);

    // Profile name update keeps student role unchanged
    const renameUserRes = await request(app)
      .patch("/api/users/me")
      .set("Cookie", studentCookie)
      .send({ name: "Updated Student Name" });
    expect(renameUserRes.status).toBe(200);
    expect(renameUserRes.body.name).toBe("Updated Student Name");
    expect(renameUserRes.body.role).toBe("student");
  });
});

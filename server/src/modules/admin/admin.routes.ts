import { Router } from "express";
import { desc, eq, sql } from "drizzle-orm";
import {
  adminUpdateUserRoleSchema,
  type AdminOverviewResponse,
  type AdminUpdateUserRoleInput,
} from "@spendify/shared";
import { checkDatabaseHealth, db } from "../../config/db.js";
import { env } from "../../config/env.js";
import {
  borrowLend,
  budgets,
  savingsGoals,
  transactions,
  user,
} from "../../db/schema/index.js";
import { requireAdmin, requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";

export const adminRouter = Router();

// Independently enforce authentication (401) and admin role (403) on every route
adminRouter.use(requireAuth, requireAdmin);

adminRouter.get("/overview", async (_req, res, next) => {
  try {
    const [
      databaseOk,
      roleCounts,
      txCountRows,
      budgetCountRows,
      goalCountRows,
      borrowCountRows,
      userRows,
    ] = await Promise.all([
      checkDatabaseHealth(),
      db
        .select({
          role: user.role,
          count: sql<string>`COUNT(*)`,
        })
        .from(user)
        .groupBy(user.role),
      db.select({ count: sql<string>`COUNT(*)` }).from(transactions),
      db.select({ count: sql<string>`COUNT(*)` }).from(budgets),
      db.select({ count: sql<string>`COUNT(*)` }).from(savingsGoals),
      db.select({ count: sql<string>`COUNT(*)` }).from(borrowLend),
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
        })
        .from(user)
        .orderBy(desc(user.createdAt))
        .limit(50),
    ]);

    let studentCount = 0;
    let adminCount = 0;
    for (const row of roleCounts) {
      if (row.role === "admin") adminCount = Number(row.count);
      else studentCount += Number(row.count);
    }

    const payload: AdminOverviewResponse = {
      stats: {
        totalUsers: studentCount + adminCount,
        studentCount,
        adminCount,
        totalTransactions: Number(txCountRows[0]?.count ?? 0),
        totalBudgets: Number(budgetCountRows[0]?.count ?? 0),
        totalGoals: Number(goalCountRows[0]?.count ?? 0),
        totalBorrowLendRecords: Number(borrowCountRows[0]?.count ?? 0),
      },
      system: {
        databaseStatus: databaseOk ? "connected" : "disconnected",
        environment: env.NODE_ENV,
        uptimeSeconds: Math.floor(process.uptime()),
      },
      users: userRows.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role === "admin" ? "admin" : "student",
        emailVerified: u.emailVerified,
        createdAt: u.createdAt.toISOString(),
      })),
    };

    res.json(payload);
  } catch (error) {
    next(error);
  }
});

adminRouter.patch(
  "/users/:id/role",
  validateBody(adminUpdateUserRoleSchema),
  async (req, res, next) => {
    try {
      const targetUserId = String(req.params.id ?? "").trim();
      const { role } = req.body as AdminUpdateUserRoleInput;

      if (!targetUserId) {
        res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid user ID." },
        });
        return;
      }

      if (targetUserId === req.authUser!.id && role !== "admin") {
        res.status(400).json({
          error: {
            code: "VALIDATION_ERROR",
            message: "You cannot remove your own admin access.",
          },
        });
        return;
      }

      const [updated] = await db
        .update(user)
        .set({ role, updatedAt: new Date() })
        .where(eq(user.id, targetUserId))
        .returning({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
        });

      if (!updated) {
        res.status(404).json({
          error: { code: "NOT_FOUND", message: "User account not found." },
        });
        return;
      }

      res.json({
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role === "admin" ? "admin" : "student",
        emailVerified: updated.emailVerified,
        createdAt: updated.createdAt.toISOString(),
      });
    } catch (error) {
      next(error);
    }
  },
);

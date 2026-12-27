import { Router } from "express";
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import {
  createCategorySchema,
  updateCategorySchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import { budgets, categories, transactions } from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody, validateUuidParam } from "../../middleware/validate.js";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get("/", async (req, res, next) => {
  try {
    const userId = req.authUser!.id;
    const rows = await db
      .select({
        id: categories.id,
        name: categories.name,
        type: categories.type,
        icon: categories.icon,
        color: categories.color,
        isDefault: categories.isDefault,
      })
      .from(categories)
      .where(or(isNull(categories.userId), eq(categories.userId, userId)))
      .orderBy(
        asc(categories.type),
        desc(categories.isDefault),
        asc(categories.name),
      );

    res.json({ items: rows });
  } catch (error) {
    next(error);
  }
});

categoriesRouter.post(
  "/",
  validateBody(createCategorySchema),
  async (req, res, next) => {
    try {
      const userId = req.authUser!.id;
      const input = req.body as CreateCategoryInput;

      // Also prevent duplicating a system category name for the same type
      const existing = await db
        .select({ id: categories.id, name: categories.name })
        .from(categories)
        .where(
          and(
            eq(categories.type, input.type),
            or(isNull(categories.userId), eq(categories.userId, userId)),
          ),
        );

      const nameLower = input.name.trim().toLowerCase();
      if (existing.some((c) => c.name.toLowerCase() === nameLower)) {
        res.status(409).json({
          error: {
            code: "CONFLICT",
            message: "A category with this name already exists.",
          },
        });
        return;
      }

      const [created] = await db
        .insert(categories)
        .values({
          userId,
          name: input.name.trim(),
          type: input.type,
          color: input.color,
          icon: input.icon,
          isDefault: false,
        })
        .returning({
          id: categories.id,
          name: categories.name,
          type: categories.type,
          icon: categories.icon,
          color: categories.color,
          isDefault: categories.isDefault,
        });

      res.status(201).json(created);
    } catch (error) {
      const pgCode =
        (error as { code?: string; cause?: { code?: string } })?.code ??
        (error as { cause?: { code?: string } })?.cause?.code;
      if (pgCode === "23505") {
        res.status(409).json({
          error: {
            code: "CONFLICT",
            message: "A category with this name already exists.",
          },
        });
        return;
      }
      next(error);
    }
  },
);

categoriesRouter.patch(
  "/:id",
  validateUuidParam("id", "category"),
  validateBody(updateCategorySchema),
  async (req, res, next) => {
    try {
      const categoryId = req.params.id!;
      const userId = req.authUser!.id;
      const input = req.body as UpdateCategoryInput;

      const [existing] = await db
        .select({
          id: categories.id,
          type: categories.type,
          isDefault: categories.isDefault,
        })
        .from(categories)
        .where(
          and(
            eq(categories.id, categoryId),
            eq(categories.userId, userId),
            eq(categories.isDefault, false),
          ),
        )
        .limit(1);

      if (!existing) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Custom category not found.",
          },
        });
        return;
      }

      if (input.name !== undefined) {
        const sameTypeCats = await db
          .select({ id: categories.id, name: categories.name })
          .from(categories)
          .where(
            and(
              eq(categories.type, existing.type),
              or(isNull(categories.userId), eq(categories.userId, userId)),
            ),
          );
        const lower = input.name.trim().toLowerCase();
        if (
          sameTypeCats.some(
            (c) => c.id !== categoryId && c.name.toLowerCase() === lower,
          )
        ) {
          res.status(409).json({
            error: {
              code: "CONFLICT",
              message: "A category with this name already exists.",
            },
          });
          return;
        }
      }

      const [updated] = await db
        .update(categories)
        .set({
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.color !== undefined ? { color: input.color } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
        })
        .where(and(eq(categories.id, categoryId), eq(categories.userId, userId)))
        .returning({
          id: categories.id,
          name: categories.name,
          type: categories.type,
          icon: categories.icon,
          color: categories.color,
          isDefault: categories.isDefault,
        });

      res.json(updated);
    } catch (error) {
      next(error);
    }
  },
);

categoriesRouter.delete(
  "/:id",
  validateUuidParam("id", "category"),
  async (req, res, next) => {
    try {
      const categoryId = req.params.id!;
      const userId = req.authUser!.id;

      const [[linkedBudget], [linkedTx]] = await Promise.all([
        db
          .select({ id: budgets.id })
          .from(budgets)
          .where(
            and(eq(budgets.userId, userId), eq(budgets.categoryId, categoryId)),
          )
          .limit(1),
        db
          .select({ id: transactions.id })
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, userId),
              eq(transactions.categoryId, categoryId),
            ),
          )
          .limit(1),
      ]);

      if (linkedBudget || linkedTx) {
        res.status(409).json({
          error: {
            code: "CONFLICT",
            message: linkedBudget
              ? "Cannot delete a category with active budgets. Delete its budgets first."
              : "Cannot delete a category that is used by existing transactions. Reassign or delete those transactions first.",
          },
        });
        return;
      }

      const [deleted] = await db
        .delete(categories)
        .where(
          and(
            eq(categories.id, categoryId),
            eq(categories.userId, userId),
            eq(categories.isDefault, false),
          ),
        )
        .returning({ id: categories.id });

      if (!deleted) {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Custom category not found.",
          },
        });
        return;
      }

      res.json({ ok: true, id: deleted.id });
    } catch (error) {
      next(error);
    }
  },
);

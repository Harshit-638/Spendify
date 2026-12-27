import { Router } from "express";
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import {
  createCategorySchema,
  type CreateCategoryInput,
} from "@spendify/shared";
import { db } from "../../config/db.js";
import { categories } from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

const idParamSchema = z.object({
  id: z.string().uuid("Invalid category ID."),
});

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

categoriesRouter.delete("/:id", async (req, res, next) => {
  try {
    const parsedParams = idParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid category ID.",
        },
      });
      return;
    }

    const [deleted] = await db
      .delete(categories)
      .where(
        and(
          eq(categories.id, parsedParams.data.id),
          eq(categories.userId, req.authUser!.id),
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
});

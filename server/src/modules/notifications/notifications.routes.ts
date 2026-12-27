import { Router } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { notificationListQuerySchema } from "@spendify/shared";
import { db } from "../../config/db.js";
import { notifications } from "../../db/schema/index.js";
import { requireAuth } from "../../middleware/auth.js";
import { validateQuery } from "../../middleware/validate.js";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

const idParamSchema = z.object({
  id: z.string().uuid("Invalid notification ID."),
});

notificationsRouter.get(
  "/",
  validateQuery(notificationListQuerySchema),
  async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      const { limit, unreadOnly } = req.query as unknown as {
        limit: number;
        unreadOnly: boolean;
      };

      const whereClause = unreadOnly
        ? and(
            eq(notifications.userId, authUser.id),
            eq(notifications.isRead, false),
          )
        : eq(notifications.userId, authUser.id);

      const items = await db
        .select({
          id: notifications.id,
          type: notifications.type,
          title: notifications.title,
          message: notifications.message,
          isRead: notifications.isRead,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(whereClause)
        .orderBy(desc(notifications.createdAt))
        .limit(limit);

      res.json({
        items: items.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
        })),
      });
    } catch (error) {
      next(error);
    }
  },
);

notificationsRouter.patch("/:id/read", async (req, res, next) => {
  try {
    const parsedParams = idParamSchema.safeParse(req.params);
    if (!parsedParams.success) {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid notification ID.",
        },
      });
      return;
    }

    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.id, parsedParams.data.id),
          eq(notifications.userId, req.authUser!.id),
        ),
      )
      .returning({
        id: notifications.id,
        isRead: notifications.isRead,
      });

    if (!updated) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Notification not found.",
        },
      });
      return;
    }

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

notificationsRouter.post("/read-all", async (req, res, next) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(
        and(
          eq(notifications.userId, req.authUser!.id),
          eq(notifications.isRead, false),
        ),
      );

    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

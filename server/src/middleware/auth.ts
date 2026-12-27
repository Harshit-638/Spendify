import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { eq } from "drizzle-orm";
import type { UserRole } from "@spendify/shared";
import { auth } from "../config/auth.js";
import { db } from "../config/db.js";
import { user } from "../db/schema/index.js";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  role: UserRole;
}

declare module "express-serve-static-core" {
  interface Request {
    authUser?: AuthenticatedUser;
  }
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user) {
      res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required.",
        },
      });
      return;
    }

    const [dbUser] = await db
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, session.user.id))
      .limit(1);

    if (!dbUser) {
      res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "User account not found.",
        },
      });
      return;
    }

    req.authUser = {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
      image: session.user.image ?? null,
      emailVerified: session.user.emailVerified,
      role: dbUser.role === "admin" ? "admin" : "student",
    };

    next();
  } catch (error) {
    next(error);
  }
};

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!req.authUser) {
    res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required.",
      },
    });
    return;
  }

  if (req.authUser.role !== "admin") {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "Administrator permissions required.",
      },
    });
    return;
  }

  next();
};

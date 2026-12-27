import type { RequestHandler } from "express";
import { z, type ZodTypeAny } from "zod";

const uuidSchema = z.string().uuid();

export function validateUuidParam(
  paramName = "id",
  label = "resource",
): RequestHandler {
  return (req, res, next) => {
    const parsed = uuidSchema.safeParse(req.params[paramName]);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: `Invalid ${label} ID.`,
        },
      });
      return;
    }
    next();
  };
}

export function validateBody<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message: result.error.issues[0]?.message ?? "Invalid request body.",
          details: result.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      });
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      res.status(400).json({
        error: {
          code: "VALIDATION_ERROR",
          message:
            result.error.issues[0]?.message ?? "Invalid query parameters.",
          details: result.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
      });
      return;
    }
    req.query = result.data as typeof req.query;
    next();
  };
}

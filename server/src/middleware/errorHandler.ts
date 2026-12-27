import type { ErrorRequestHandler, RequestHandler } from "express";
import { env } from "../config/env.js";

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found.",
    },
  });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const isMalformedJson =
    err instanceof SyntaxError &&
    (err as { status?: number }).status === 400 &&
    "body" in err;

  const statusCode = isMalformedJson
    ? 400
    : typeof (err as { status?: number })?.status === "number"
      ? (err as { status: number }).status
      : 500;

  if (env.NODE_ENV !== "test") {
    console.error("[API Error]", err instanceof Error ? err.message : err);
  }

  const message = isMalformedJson
    ? "Malformed JSON request body."
    : statusCode >= 500 && env.NODE_ENV === "production"
      ? "Internal server error."
      : err instanceof Error
        ? err.message
        : "Unexpected server error.";

  res.status(statusCode).json({
    error: {
      code: isMalformedJson
        ? "INVALID_JSON"
        : statusCode >= 500
          ? "INTERNAL_ERROR"
          : "REQUEST_ERROR",
      message,
    },
  });
};

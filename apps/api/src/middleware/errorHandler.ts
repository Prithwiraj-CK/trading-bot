/**
 * Global Error Handler
 *
 * Catches all unhandled errors in the Hono app.
 */

import type { Context, ErrorHandler as HonoErrorHandler } from "hono";
import type { createProductionLogger } from "@trade-bot/logger";

type Variables = {
  logger: ReturnType<typeof createProductionLogger>;
};

export const errorHandler: HonoErrorHandler<{ Variables: Variables }> = (
  err,
  c: Context<{ Variables: Variables }>,
) => {
  const logger = c.get("logger");

  // Log the error
  logger.error("api", "Unhandled error", {
    message: err.message,
    stack: err.stack,
    path: c.req.path,
    method: c.req.method,
  });

  // Return generic error response
  return c.json(
    {
      error: "Internal Server Error",
      message:
        process.env.NODE_ENV === "development" ? err.message : "An unexpected error occurred",
    },
    500,
  );
};

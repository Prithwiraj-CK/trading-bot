/**
 * API Server Entry Point
 *
 * Hono + tRPC API server with authentication.
 */

import { Hono } from "hono";
import { logger as honoLogger } from "hono/logger";
import { handle } from "hono/vercel";
import { trpcServer } from "@hono/trpc-server";
import { cors } from "hono/cors";
import { appRouter } from "./routers/index.js";
import { createContext } from "./context.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { createProductionLogger } from "@trade-bot/logger";
import { createRequestContext } from "./lib/auth/index.js";
import { env } from "./config/index.js";
import { auth } from "./lib/auth/better-auth.js";

type Variables = {
  logger: ReturnType<typeof createProductionLogger>;
};

const app = new Hono<{ Variables: Variables }>();

// Production logger instance
const logger = createProductionLogger();

// Store logger in Hono context for error handler
app.use("*", async (c, next) => {
  c.set("logger", logger);
  await next();
});

/**
 * Build CORS origins from WEB_URL env var.
 * Supports comma-separated values for multi-domain setup.
 */
function getCorsOrigins(): string[] {
  const origins: string[] = ["http://localhost:3000", "http://localhost:3001"];

  if (env.WEB_URL) {
    const webUrls = env.WEB_URL.split(",").map((url) => url.trim());
    origins.push(...webUrls);
  }

  return origins;
}

// CORS configuration
app.use(
  "/*",
  cors({
    origin: getCorsOrigins(),
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization", "Cookie"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Set-Cookie"],
  }),
);

// Request logging
app.use("*", honoLogger());

// Health check endpoint
app.get("/health", (c) => {
  return c.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});
// Better Auth handler for authentication routes
// Let Better Auth handle all cookie management - it knows how to do this correctly
// CORS is handled by the global middleware configured above
app.on(["POST", "GET", "OPTIONS"], "/api/auth/*", async (c) => {
  const response = await auth.handler(c.req.raw);
  return response;
});

// tRPC server endpoint
app.use(
  "/trpc/*",
  trpcServer({
    router: appRouter,
    createContext: async (_opts, c) => {
      const adapter = createRequestContext(c);
      return await createContext(adapter);
    },
    onError: ({ error, path }) => {
      logger.error("api", `tRPC error on ${path}: ${error.message}`, {
        path,
        code: error.code,
        cause: String(error.cause),
      });
    },
  }),
);

// 404 handler
app.notFound((c) => {
  return c.json(
    {
      error: "Not Found",
      message: `Route ${c.req.path} not found`,
    },
    404,
  );
});

// Global error handler
app.onError(errorHandler);

// Server configuration
const port = env.PORT;

if (!process.env.VERCEL) {
  console.log(`Server running on http://localhost:${port}`);
}

// Bun.serve configuration
export default {
  port,
  fetch: app.fetch,
  idleTimeout: 0, // Disable timeout for SSE connections
};

// Vercel serverless function handlers
export const GET = handle(app);
export const POST = handle(app);

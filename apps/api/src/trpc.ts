/**
 * tRPC Configuration and Procedure Definitions
 *
 * Single source of truth for all tRPC initialization, middleware, and procedures.
 */

import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { Context } from "./context.js";

/**
 * Initialize tRPC with context type and configuration.
 */
const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    const isDev = process.env.NODE_ENV === "development";
    return {
      ...shape,
      message: isDev ? error.message : shape.message,
      data: {
        ...shape.data,
        stack: isDev ? error.stack : undefined,
      },
    };
  },
});

// ============================================
// Router & Procedure Base Exports
// ============================================

export const router = t.router;
export const publicProcedure = t.procedure;
export const mergeRouters = t.mergeRouters;

// ============================================
// Middleware Definitions
// ============================================

/**
 * Middleware: Requires authenticated session
 *
 * @throws UNAUTHORIZED - No valid session
 */
const isAuthenticated = t.middleware(({ ctx, next }) => {
  if (!ctx.session || !ctx.userId) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required. Please log in to access this resource.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
      userId: ctx.userId,
    },
  });
});

// ============================================
// Procedure Exports (with middleware chains)
// ============================================

/** Requires authenticated user */
export const authenticatedProcedure = publicProcedure.use(isAuthenticated);

/** Alias for authenticatedProcedure for consistency */
export const protectedProcedure = authenticatedProcedure;

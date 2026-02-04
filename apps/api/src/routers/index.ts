/**
 * Main tRPC Router
 *
 * Combine all sub-routers here.
 */

import { router } from "../trpc.js";
import { signalsRouter } from "./signals.js";
import { ordersRouter } from "./orders.js";
import { userSettingsRouter } from "./user-settings.js";
import { quotesRouter } from "./quotes.js";

export const appRouter = router({
  signals: signalsRouter,
  orders: ordersRouter,
  userSettings: userSettingsRouter,
  quotes: quotesRouter,
});

// Export type for client usage
export type AppRouter = typeof appRouter;

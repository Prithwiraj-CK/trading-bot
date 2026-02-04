/**
 * @trade-bot/db - Database package exports
 *
 * Main entry point for the database package.
 */

// ============================================================================
// SCHEMA EXPORTS (Drizzle tables and relations)
// ============================================================================

import * as schema from "./schema/index.js";

export * from "./schema/index.js";
export { schema };

// ============================================================================
// CONNECTION EXPORTS
// ============================================================================

export * from "./connections/index.js";
export type { PoolDb } from "./connections/pool.js";
export type { ClientDb } from "./connections/client.js";
export type { WorkerPoolDb } from "./connections/worker-pool.js";
export { createPoolDb, getDb } from "./connections/index.js";
export { createClientDb } from "./connections/client.js";
export { createWorkerPoolDb } from "./connections/worker-pool.js";

// ============================================================================
// REPOSITORY EXPORTS
// ============================================================================

export { UserRepository } from "./repositories/user.repository.js";

// ============================================================================
// ERROR EXPORTS
// ============================================================================

export * from "./errors/index.js";

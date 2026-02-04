import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import * as schema from "../schema/index.js";

/**
 * Create serverless-optimized PostgreSQL connection using pg.Pool
 *
 * Configuration based on 2025 Vercel Fluid Compute + Supabase best practices:
 * - Uses connection pooling to reuse connections across requests in Vercel's Fluid Compute
 * - attachDatabasePool helper manages idle connections in Fluid Compute (prevents phantom connections)
 * - Low idle timeout (5s) prevents connection leaks in suspended serverless functions
 * - Min pool size of 1, Max of 10 for optimal concurrency (Vercel 2025 recommendation)
 * - allowExitOnIdle allows pool to close gracefully when idle
 *
 * CRITICAL: Use Supabase's Transaction Pooler (port 6543) connection string in production:
 * postgresql://postgres.[REF]:[PASS]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true
 *
 * DO NOT use direct connection (port 5432) - it will exhaust connection pool in serverless.
 *
 * The ?pgbouncer=true parameter is REQUIRED to disable prepared statements which are
 * incompatible with Supabase's transaction pooler.
 *
 * @param connectionString - PostgreSQL connection string (must include ?pgbouncer=true for Supabase)
 * @returns Drizzle database instance with pool connection
 */
export function createPoolDb(connectionString: string) {
  if (!connectionString) {
    throw new Error("Database connection string is required for pool connection");
  }

  // Create connection pool with serverless-optimized settings
  const client = new Pool({
    connectionString,

    // Connection pooling for Vercel Fluid Compute (2025 best practices)
    min: 1, // Minimum pool size (Vercel recommendation: "keep the minimum pool size to 1")
    max: 10, // Max connections per serverless instance (allows concurrency in Fluid Compute)
    idleTimeoutMillis: 5000, // Close idle connections after 5s (prevents leaks in suspended functions)
    connectionTimeoutMillis: 10000, // 10s connection timeout (fail fast)
    allowExitOnIdle: true, // Allow pool to close when idle (serverless-friendly)

    // Query timeout to prevent hanging queries
    statement_timeout: 30000, // 30s query timeout
  });

  // CRITICAL: Attach database pool for Vercel Fluid Compute
  // This helper uses waitUntil to keep the instance alive during connection cleanup,
  // preventing "phantom" connections from suspended functions.
  // Official Vercel recommendation: https://vercel.com/guides/connection-pooling-with-functions
  attachDatabasePool(client);

  // Graceful error handling for unexpected pool errors
  client.on("error", (err) => {
    console.error("[DB Pool] Unexpected database pool error:", err);
    // Don't exit process - let Vercel handle restart
  });

  // Log pool info in development
  if (process.env.NODE_ENV !== "production") {
    console.log("[DB Pool] Database connection pool initialized for serverless");
    console.log("[DB Pool] Config: max=10, idleTimeout=5s, allowExitOnIdle=true");
    console.log("[DB Pool] IMPORTANT: Use Transaction Pooler (port 6543) in production");
  }

  // Create and return Drizzle instance with node-postgres adapter and schema
  // Schema is required for proper TypeScript inference and query API access
  return drizzle(client, { schema });
}

/**
 * Type-safe database instance for serverless environments
 */
export type PoolDb = ReturnType<typeof createPoolDb>;

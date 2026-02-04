import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit Configuration
 *
 * This config is used by drizzle-kit CLI for:
 * - Generating migrations from schema changes
 * - Pushing schema directly to database
 * - Running Drizzle Studio
 *
 * DATABASE_URL Environment Variable:
 * - For migrations/push: Use DATABASE_URL_DIRECT (port 5432, direct connection)
 * - For API runtime: Apps use DATABASE_URL_POOLED (port 6543, pooled) via createPoolDb()
 * - For Worker runtime: Apps use DATABASE_URL_DIRECT via createClientDb()
 *
 * Usage:
 *   bun db:generate  # Generate migration from schema changes
 *   DATABASE_URL=$DATABASE_URL_DIRECT bun db:push  # Push schema to DB
 *   DATABASE_URL=$DATABASE_URL_DIRECT bun db:migrate  # Run migrations
 *   DATABASE_URL=$DATABASE_URL_DIRECT bun db:studio  # Open Drizzle Studio
 */

export default defineConfig({
  // Schema location - all TypeScript schema files
  schema: "./src/schema/**/*.ts",

  // Output directory for generated migrations
  out: "./migrations",

  // Database driver and connection
  dialect: "postgresql",

  // Database connection from environment variable
  // IMPORTANT: Use direct connection (port 5432) for migrations
  // Pooled connections (PgBouncer) don't support all DDL operations
  dbCredentials: {
    url: (() => {
      const url = process.env.DATABASE_URL_DIRECT;
      if (!url) {
        throw new Error(
          "DATABASE_URL_DIRECT environment variable is required. Please set it to a PostgreSQL connection string (e.g., postgresql://user:password@host:5432/database)",
        );
      }
      return url;
    })(),
  },

  // Verbose logging for migration generation
  verbose: true,

  // Strict mode - fail on warnings during migration generation
  strict: true,
});

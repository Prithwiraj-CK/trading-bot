/**
 * Worker Entry Point
 *
 * Initialize and start background job processors.
 */

import { createProductionLogger } from "@trade-bot/logger";
import { createWorkerPoolDb } from "@trade-bot/db";
import { createRedisConnection } from "@trade-bot/redis";

const logger = createProductionLogger();

async function main() {
  logger.info("worker", "Starting worker...");

  // Initialize database connection
  const databaseUrl = process.env.DATABASE_URL_DIRECT;
  if (!databaseUrl) {
    logger.warn(
      "worker",
      "DATABASE_URL_DIRECT not set. Worker cannot start. Set environment variables to enable worker.",
    );
    logger.warn("worker", "Required env vars: DATABASE_URL_DIRECT, REDIS_URL");
    // Exit gracefully in development to not crash the dev process
    if (process.env.NODE_ENV !== "production") {
      logger.info(
        "worker",
        "Exiting gracefully. Run 'bun dev:web' and 'bun dev:api' separately if worker is not needed.",
      );
      process.exit(0);
    }
    throw new Error("DATABASE_URL_DIRECT environment variable is required for worker");
  }
  const db = createWorkerPoolDb(databaseUrl);

  // Initialize Redis connection
  const redis = await createRedisConnection();

  // Initialize your job queues and handlers here
  // Example with BullMQ:
  // const queue = new Queue('tasks', { connection: redis });
  // const worker = new Worker('tasks', handleJob, { connection: redis });

  // Initialize Twitter Poller
  const { TwitterPoller } = await import("./services/twitter");
  const twitterPoller = new TwitterPoller(db);
  await twitterPoller.start();

  logger.info("worker", "Worker started successfully");

  // Handle graceful shutdown
  process.on("SIGTERM", async () => {
    logger.info("worker", "Received SIGTERM, shutting down...");
    // await worker.close();
    process.exit(0);
  });

  process.on("SIGINT", async () => {
    logger.info("worker", "Received SIGINT, shutting down...");
    // await worker.close();
    process.exit(0);
  });
}

main().catch((err) => {
  logger.error("worker", "Failed to start worker", { error: err.message });
  process.exit(1);
});

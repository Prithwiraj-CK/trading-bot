export { createLogger, createLoggerFromEnv } from "./logger.js";
export { loadLoggerConfig, resolveLoggerConfig, DEFAULT_LOGGER_CONFIG } from "./config.js";
export type { LoggerConfig, LoggerContext, LoggerHttpConfig, LogLevel, Logger } from "./types.js";
export * from "./extensions/index.js";

import { createLoggerFromEnv } from "./logger.js";
import { withTraceContext } from "./extensions/trace-context.js";
import type { Logger } from "./types.js";

/**
 * Create a production logger with trace context support
 * No Sentry or metrics - keep it simple for now
 */
export function createProductionLogger(): Logger {
  const baseLogger = createLoggerFromEnv();

  // Add trace context (always enabled for distributed tracing)
  return withTraceContext(baseLogger);
}

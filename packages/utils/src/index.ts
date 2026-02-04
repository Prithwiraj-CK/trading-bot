/**
 * @trade-bot/utils
 *
 * Shared utilities for error handling and async operations.
 */

// Error handling
export { catchError } from "./utils/catch_error.js";

// Async utilities
export { withTimeout } from "./utils/with-timeout.js";
export { withRetry, type RetryOptions } from "./utils/with-retry.js";
export {
  withRetryAndTimeout,
  type RetryWithTimeoutOptions,
} from "./utils/with-retry-and-timeout.js";

// Encryption utilities
export {
  encrypt,
  decrypt,
  encryptIfPresent,
  decryptIfPresent,
  generateEncryptionKey,
} from "./utils/encryption.js";

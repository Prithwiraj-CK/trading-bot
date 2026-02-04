/**
 * User API Credentials Schema
 *
 * Stores encrypted API credentials for broker integrations.
 * All tokens are encrypted using AES-256-GCM before storage.
 */

import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./users.js";

export const userApiCredentials = pgTable("user_api_credentials", {
  id: uuid("id").primaryKey().defaultRandom(),

  // User reference (users.id is now text, not uuid)
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),

  // Provider identifier (e.g., "tradestation", "alpaca")
  provider: text("provider").notNull(),

  // Encrypted credentials (encrypted with ENCRYPTION_KEY from Vercel)
  encryptedAccessToken: text("encrypted_access_token").notNull(),
  encryptedRefreshToken: text("encrypted_refresh_token"),

  // Account info (not encrypted since it's not sensitive)
  accountId: text("account_id"),
  accountType: text("account_type"), // "SIM", "LIVE", etc.
  username: text("username"),
  baseUrl: text("base_url"),

  // Token expiration
  expiresAt: timestamp("expires_at", { withTimezone: true }),

  // Timestamps
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// Drizzle inferred types
export type UserApiCredential = typeof userApiCredentials.$inferSelect;
export type NewUserApiCredential = typeof userApiCredentials.$inferInsert;

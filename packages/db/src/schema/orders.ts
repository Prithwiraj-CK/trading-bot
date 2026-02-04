/**
 * Orders Schema
 *
 * Tracks submitted trade orders and their execution status.
 */

import { pgTable, text, timestamp, uuid, integer, decimal, pgEnum, boolean } from "drizzle-orm/pg-core";
import { users } from "./users.js";
import { signals } from "./signals.js";

// Order status enum
export const orderStatusEnum = pgEnum("order_status", [
  "PENDING",
  "SUBMITTED",
  "FILLED",
  "PARTIAL",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
]);

// Asset type enum
export const assetTypeEnum = pgEnum("asset_type", ["EQUITY", "OPTION"]);

// Order type enum
export const orderTypeEnum = pgEnum("order_type", [
  "Market",
  "Limit",
  "StopMarket",
  "StopLimit",
]);

// Trade action enum
export const tradeActionEnum = pgEnum("trade_action", [
  "Buy",
  "Sell",
  "SellShort",
  "BuyToCover",
  "BuyToOpen",
  "SellToClose",
  "SellToOpen",
  "BuyToClose",
]);

// Direction enum
export const directionEnum = pgEnum("direction", ["long", "short"]);

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),

  // User reference (users.id is now text, not uuid)
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),

  // Signal reference (optional - if trade originated from a signal)
  signalId: uuid("signal_id").references(() => signals.id, { onDelete: "set null" }),

  // Basic order info
  symbol: text("symbol").notNull(),
  assetType: assetTypeEnum("asset_type").notNull(),
  orderType: orderTypeEnum("order_type").notNull(),
  tradeAction: tradeActionEnum("trade_action").notNull(),
  direction: directionEnum("direction").notNull().default("long"),

  // Quantities and prices
  quantity: integer("quantity").notNull(),
  limitPrice: decimal("limit_price", { precision: 12, scale: 4 }),
  stopPrice: decimal("stop_price", { precision: 12, scale: 4 }),
  priceTrigger: decimal("price_trigger", { precision: 12, scale: 4 }),

  // Risk management
  maxRisk: decimal("max_risk", { precision: 12, scale: 2 }), // Max $ to risk
  stopMarketPrice: decimal("stop_market_price", { precision: 12, scale: 4 }),

  // Options-specific fields
  optionExpiration: text("option_expiration"), // YYMMDD format
  optionStrike: decimal("option_strike", { precision: 12, scale: 4 }),
  optionType: text("option_type"), // "CALL" | "PUT"

  // Order execution
  status: orderStatusEnum("status").notNull().default("PENDING"),
  brokerOrderId: text("broker_order_id"),
  brokerAccountId: text("broker_account_id"),
  executedPrice: decimal("executed_price", { precision: 12, scale: 4 }),
  executedQuantity: integer("executed_quantity"),

  // Notes
  notes: text("notes"),

  // Order configuration
  skipPresetTp: boolean("skip_preset_tp").default(false), // Skip preset take profit
  forceThreeContracts: boolean("force_three_contracts").default(false),

  // Timestamps
  executedAt: timestamp("executed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

// Drizzle inferred types
export type Order = typeof orders.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

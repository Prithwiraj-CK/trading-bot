
import { pgTable, text, timestamp, uuid, pgEnum } from "drizzle-orm/pg-core";

export const signalStatusEnum = pgEnum("signal_status", ["PENDING", "TRADED", "IGNORED"]);

export const signals = pgTable("signals", {
  id: uuid("id").primaryKey().defaultRandom(),
  source: text("source").notNull(),
  symbol: text("symbol").notNull(),
  content: text("content").notNull(),
  url: text("url"),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  status: signalStatusEnum("status").notNull().default("PENDING"),
  metadata: text("metadata"), // JSON string for any extra data
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Signal = typeof signals.$inferSelect;
export type NewSignal = typeof signals.$inferInsert;

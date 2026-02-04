/**
 * Orders Router
 *
 * tRPC router for order submission and management.
 */

import { z } from "zod";
import { router, protectedProcedure } from "../trpc.js";
import { schema } from "@trade-bot/db";
import { desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { AlpacaClient, type CreateOrderRequest } from "@trade-bot/alpaca";
import { getDecryptedCredentials } from "../lib/credentials.js";

// Order submission schema
const orderSubmitSchema = z.object({
  symbol: z.string().min(1).max(10).transform((val) => val.toUpperCase()),
  assetType: z.enum(["EQUITY", "OPTION"]),
  orderType: z.enum(["Market", "Limit", "StopMarket", "StopLimit"]),
  tradeAction: z.enum([
    "Buy", "Sell", "SellShort", "BuyToCover",
    "BuyToOpen", "SellToClose", "SellToOpen", "BuyToClose"
  ]),
  direction: z.enum(["long", "short"]).default("long"),
  quantity: z.number().int().positive(),
  maxRisk: z.number().positive().optional(),
  limitPrice: z.number().positive().optional(),
  stopPrice: z.number().positive().optional(),
  stopMarketPrice: z.number().positive().optional(),
  priceTrigger: z.number().positive().optional(),

  // Options fields
  optionExpiration: z.string().optional(), // YYMMDD format
  optionStrike: z.number().positive().optional(),
  optionType: z.enum(["CALL", "PUT"]).optional(),

  // Advanced options
  skipPresetTp: z.boolean().default(false),
  forceThreeContracts: z.boolean().default(false),
  notes: z.string().optional(),

  // Signal reference
  signalId: z.string().uuid().optional(),

  // Account to use
  accountId: z.string().optional(),
});

/**
 * Build OSI Symbol for Alpaca Options
 * Format: Root(6) + YYMMDD + Type(1) + Strike(8, *1000)
 */
function buildOptionsSymbol(
  symbol: string,
  expiration: string,
  strike: number,
  optionType: "CALL" | "PUT"
): string {
  const root = symbol.padEnd(6, " ");
  const type = optionType === "CALL" ? "C" : "P";

  // Strike: multiplied by 1000, padded to 8 digits
  // e.g. 150.00 -> 150000 -> 00150000
  const strikeVal = Math.round(strike * 1000);
  const strikeStr = strikeVal.toString().padStart(8, "0");

  return `${root}${expiration}${type}${strikeStr}`;
}

/**
 * Map TradeAction to Alpaca Side
 */
function getAlpacaSide(tradeAction: string): "buy" | "sell" {
  const action = tradeAction.toLowerCase();
  if (action.includes("buy")) return "buy";
  if (action.includes("sell")) return "sell";
  return "buy"; // default
}

/**
 * Map OrderType to Alpaca Type
 */
function getAlpacaType(orderType: string): "market" | "limit" | "stop" | "stop_limit" {
  switch (orderType) {
    case "Market": return "market";
    case "Limit": return "limit";
    case "StopMarket": return "stop";
    case "StopLimit": return "stop_limit";
    default: return "market";
  }
}

export const ordersRouter = router({
  /**
   * Submit a new order
   */
  submit: protectedProcedure
    .input(orderSubmitSchema)
    .mutation(async ({ ctx, input }) => {
      // Get and decrypt credentials
      const credentials = await getDecryptedCredentials(ctx.db, ctx.userId, {
        provider: "alpaca",
        accountId: input.accountId,
      });

      if (!credentials.username || !credentials.accessToken) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Alpaca credentials incomplete (Key ID or Secret missing)",
        });
      }

      // Build the symbol (options have special format)
      let tradingSymbol = input.symbol;
      if (
        input.assetType === "OPTION" &&
        input.optionExpiration &&
        input.optionStrike &&
        input.optionType
      ) {
        tradingSymbol = buildOptionsSymbol(
          input.symbol,
          input.optionExpiration,
          input.optionStrike,
          input.optionType
        );
      }

      // Verify signal existence if provided
      let validatedSignalId = input.signalId;
      if (input.signalId) {
        const signal = await ctx.db.query.signals.findFirst({
          where: eq(schema.signals.id, input.signalId),
        });

        if (!signal) {
          console.warn(`Signal ID ${input.signalId} not found. Decoupling order from signal.`);
          validatedSignalId = undefined;
        }
      }

      // Create order record first
      const [order] = await ctx.db
        .insert(schema.orders)
        .values({
          userId: ctx.userId,
          signalId: validatedSignalId,
          symbol: input.symbol,
          assetType: input.assetType,
          orderType: input.orderType,
          tradeAction: input.tradeAction,
          direction: input.direction,
          quantity: input.quantity,
          maxRisk: input.maxRisk?.toString(),
          limitPrice: input.limitPrice?.toString(),
          stopPrice: input.stopPrice?.toString(),
          stopMarketPrice: input.stopMarketPrice?.toString(),
          priceTrigger: input.priceTrigger?.toString(),
          optionExpiration: input.optionExpiration,
          optionStrike: input.optionStrike?.toString(),
          optionType: input.optionType,
          skipPresetTp: input.skipPresetTp,
          forceThreeContracts: input.forceThreeContracts,
          notes: input.notes,
          brokerAccountId: credentials.accountId || null,
          status: "PENDING",
        })
        .returning();

      if (!order) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create order record",
        });
      }

      // Submit to Alpaca
      try {
        const client = new AlpacaClient({
          keyId: credentials.username,
          secretKey: credentials.accessToken,
          paper: credentials.accountType !== "LIVE", // Default to paper unless specified
          baseUrl: credentials.baseUrl || undefined,
        });

        console.log("[Orders] Initializing Alpaca Client:", {
          hasKey: !!credentials.username,
          hasSecret: !!credentials.accessToken,
          paper: credentials.accountType !== "LIVE",
          baseUrl: credentials.baseUrl || "undefined (using default)",
        });

        const side = getAlpacaSide(input.tradeAction);
        const type = getAlpacaType(input.orderType);

        const orderRequest: CreateOrderRequest = {
          symbol: tradingSymbol,
          qty: input.quantity,
          side: side,
          type: type,
          time_in_force: "day", // Default to DAY for now
        };

        if (input.limitPrice && (type === "limit" || type === "stop_limit")) {
          orderRequest.limit_price = input.limitPrice;
        }

        if (input.stopPrice && (type === "stop" || type === "stop_limit")) {
          orderRequest.stop_price = input.stopPrice;
        }

        // Handle Bracket Orders (Stop Loss)
        // If it's a market/limit entry and we have a stopMarketPrice (Stop Loss)
        if ((type === "market" || type === "limit") && input.stopMarketPrice) {
          // orderRequest.order_class = "bracket"; // Requires both SL and TP usually
          // orderRequest.stop_loss = { stop_price: input.stopMarketPrice };
        }

        // Submit
        console.log("[Orders] Submitting to Alpaca:", JSON.stringify(orderRequest, null, 2));
        const result = await client.createOrder(orderRequest);
        console.log("[Orders] Alpaca Response:", result ? result.id : "No result");

        await ctx.db
          .update(schema.orders)
          .set({
            status: "SUBMITTED",
            brokerOrderId: result.id,
            notes: input.notes,
          })
          .where(eq(schema.orders.id, order.id));

        return {
          success: true,
          orderId: order.id,
          brokerOrderId: result.id,
          message: "Order submitted successfully",
        };
      } catch (error) {
        // Update order status to failed
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        await ctx.db
          .update(schema.orders)
          .set({
            status: "REJECTED",
            notes: `${input.notes || ""} | Error: ${errorMessage}`,
          })
          .where(eq(schema.orders.id, order.id));

        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Failed to submit order: ${errorMessage}`,
        });
      }
    }),

  /**
   * Get user's order history
   */
  list: protectedProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(50),
        status: z.enum([
          "PENDING", "SUBMITTED", "FILLED", "PARTIAL",
          "CANCELLED", "REJECTED", "EXPIRED"
        ]).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const orders = await ctx.db.query.orders.findMany({
        where: (orders, { eq, and }) => {
          const conditions = [eq(orders.userId, ctx.userId)];
          if (input.status) {
            conditions.push(eq(orders.status, input.status));
          }
          return and(...conditions);
        },
        orderBy: [desc(schema.orders.createdAt)],
        limit: input.limit,
      });

      return orders;
    }),

  /**
   * Get a single order by ID
   */
  get: protectedProcedure
    .input(z.object({ orderId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const order = await ctx.db.query.orders.findFirst({
        where: (orders, { eq, and }) =>
          and(eq(orders.id, input.orderId), eq(orders.userId, ctx.userId)),
      });

      if (!order) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Order not found",
        });
      }

      return order;
    }),

  /**
   * Cancel a pending order
   */
  cancel: protectedProcedure
    .input(z.object({ orderId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const order = await ctx.db.query.orders.findFirst({
        where: (orders, { eq, and }) =>
          and(eq(orders.id, input.orderId), eq(orders.userId, ctx.userId)),
      });

      if (!order) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Order not found",
        });
      }

      if (order.status !== "PENDING" && order.status !== "SUBMITTED") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Can only cancel pending or submitted orders",
        });
      }

      // If order was submitted to Broker, cancel it
      if (order.status === "SUBMITTED" && order.brokerOrderId) {
        try {
          // Get credentials
          const credentials = await getDecryptedCredentials(ctx.db, ctx.userId, {
            provider: "alpaca",
            accountId: order.brokerAccountId || undefined,
          });

           if (credentials.username && credentials.accessToken) {
             const client = new AlpacaClient({
                keyId: credentials.username,
                secretKey: credentials.accessToken,
                paper: credentials.accountType !== "LIVE",
                baseUrl: credentials.baseUrl || undefined,
              });

              await client.cancelOrder(order.brokerOrderId);
           }
        } catch (error) {
           console.error("Failed to cancel Alpaca order", error);
           // We throw, but maybe we should allow DB update if it's already gone?
           // For now, consistent behavior with create.
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: `Failed to cancel order on Alpaca: ${error instanceof Error ? error.message : "Unknown error"}`,
          });
        }
      }

      // Update order status in database
      await ctx.db
        .update(schema.orders)
        .set({ status: "CANCELLED" })
        .where(eq(schema.orders.id, input.orderId));

      return { success: true };
    }),
});

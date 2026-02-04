/**
 * Quotes Router
 *
 * tRPC router for fetching live stock and options quotes.
 * Uses Alpaca API for market data.
 */

import { z } from "zod";
import { router, protectedProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import { AlpacaClient } from "@trade-bot/alpaca";
import { getDecryptedCredentials } from "../lib/credentials.js";

/**
 * Build OSI Symbol for Alpaca Options
 */
function buildOptionsSymbol(
  symbol: string,
  expiration: string,
  strike: number,
  optionType: "CALL" | "PUT"
): string {
  const root = symbol.padEnd(6, " ");
  const type = optionType === "CALL" ? "C" : "P";
  const strikeVal = Math.round(strike * 1000);
  const strikeStr = strikeVal.toString().padStart(8, "0");
  return `${root}${expiration}${type}${strikeStr}`;
}

export const quotesRouter = router({
  /**
   * Get stock quotes for one or more symbols
   */
  getStockQuotes: protectedProcedure
    .input(
      z.object({
        symbols: z.array(z.string()).min(1).max(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const { username, accessToken, accountType, baseUrl } = await getDecryptedCredentials(ctx.db, ctx.userId, {
        provider: "alpaca",
      });

      if (!username || !accessToken) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Alpaca credentials missing" });
      }

      const client = new AlpacaClient({
        keyId: username,
        secretKey: accessToken,
        paper: accountType !== "LIVE",
        baseUrl: baseUrl || undefined,
      });

      const promises = input.symbols.map(async (sym) => {
        try {
          // getSnapshot returns { latestTrade, latestQuote, minuteBar, dailyBar, prevDailyBar }
          const snapshot = await client.getSnapshot(sym);
          const q = snapshot?.latestQuote;
          const t = snapshot?.latestTrade;
          const d = snapshot?.dailyBar;
          const prev = snapshot?.prevDailyBar;

          let change = 0;
          let changePercent = 0;

          if (t && prev) {
            change = t.p - prev.c;
            changePercent = (change / prev.c) * 100;
          }

          return {
            symbol: sym,
            last: t?.p?.toFixed(2) || "0.00",
            change: change.toFixed(2),
            changePercent: changePercent.toFixed(2),
            bid: q?.bp?.toFixed(2) || "0.00",
            ask: q?.ap?.toFixed(2) || "0.00",
            high: d?.h?.toFixed(2) || "0.00",
            low: d?.l?.toFixed(2) || "0.00",
            volume: d?.v?.toLocaleString() || "0",
          };
        } catch (e) {
          console.error(`Failed to fetch quote for ${sym}`, e);
          return {
            symbol: sym,
            last: "0.00",
            change: "0.00",
            changePercent: "0.00",
            bid: "0.00",
            ask: "0.00",
            high: "0.00",
            low: "0.00",
            volume: "0",
          };
        }
      });

      return await Promise.all(promises);
    }),

  /**
   * Get a single stock quote
   */
  getStockQuote: protectedProcedure
    .input(z.object({ symbol: z.string().min(1).max(10) }))
    .query(async ({ ctx, input }) => {
      const { username, accessToken, accountType, baseUrl } = await getDecryptedCredentials(ctx.db, ctx.userId, {
        provider: "alpaca",
      });

      if (!username || !accessToken) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Alpaca credentials missing" });
      }

      const client = new AlpacaClient({
        keyId: username,
        secretKey: accessToken,
        paper: accountType !== "LIVE",
        baseUrl: baseUrl || undefined,
      });

      try {
        const snapshot = await client.getSnapshot(input.symbol);
        const q = snapshot?.latestQuote;
        const t = snapshot?.latestTrade;
        const d = snapshot?.dailyBar;
        const prev = snapshot?.prevDailyBar;

        let change = 0;
        let changePercent = 0;

        if (t && prev) {
          change = t.p - prev.c;
          changePercent = (change / prev.c) * 100;
        }

        return {
          symbol: input.symbol,
          last: t?.p?.toFixed(2) || "0.00",
          change: change.toFixed(2),
          changePercent: changePercent.toFixed(2),
          bid: q?.bp?.toFixed(2) || "0.00",
          ask: q?.ap?.toFixed(2) || "0.00",
          high: d?.h?.toFixed(2) || "0.00",
          low: d?.l?.toFixed(2) || "0.00",
          volume: d?.v?.toLocaleString() || "0",
        };
      } catch (e) {
        return null;
      }
    }),

  /**
   * Get options chain for a symbol
   * Note: Alpaca Options Chain API may require separate subscription or implementation
   * For now, returning empty to satisfy interface
   */
  getOptionsChain: protectedProcedure
    .input(
      z.object({
        symbol: z.string().min(1).max(10).transform((val) => val.toUpperCase()),
        expiration: z.string(), // YYYY-MM-DD format
        strike: z.number().optional(),
        optionType: z.enum(["call", "put"]).optional(),
      })
    )
    .query(async ({ }) => {
       // Not implemented for Alpaca in this migration
       return [];
    }),

  /**
   * Get a single option quote
   */
  getOptionQuote: protectedProcedure
    .input(
      z.object({
        symbol: z.string().min(1).max(10).transform((val) => val.toUpperCase()),
        expiration: z.string(), // YYMMDD or YYYY-MM-DD
        strike: z.number(),
        optionType: z.enum(["call", "put"]),
      })
    )
    .query(async ({ ctx, input }) => {
      // Normalize Date: Input might be YYMMDD or YYYY-MM-DD.
      // Credentials
      const { username, accessToken, accountType, baseUrl } = await getDecryptedCredentials(ctx.db, ctx.userId, {
        provider: "alpaca",
      });

      if (!username || !accessToken) return null;

      const client = new AlpacaClient({
        keyId: username,
        secretKey: accessToken,
        paper: accountType !== "LIVE",
        baseUrl: baseUrl || undefined,
      });

      // We need YYMMDD for OSI
      let expiryYYMMDD = input.expiration;
      if (input.expiration.includes("-")) {
         // Assume YYYY-MM-DD -> YYMMDD
         // 2025-01-30 -> 250130
         expiryYYMMDD = input.expiration.replace(/-/g, "").substring(2);
      }

      const osi = buildOptionsSymbol(input.symbol, expiryYYMMDD, input.strike, input.optionType.toUpperCase() as "CALL" | "PUT");

      try {
        // Try getting snapshot for option symbol
        const snapshot = await client.getSnapshot(osi);
        const q = snapshot?.latestQuote;
        const t = snapshot?.latestTrade;

        return {
            symbol: osi,
            last: t?.p?.toFixed(2) || "0.00",
            bid: q?.bp?.toFixed(2) || "0.00",
            ask: q?.ap?.toFixed(2) || "0.00",
            volume: "0",
            openInterest: 0,
            strike: input.strike,
            expiration: input.expiration,
            optionType: input.optionType,
        };
      } catch (e) {
          return null;
      }
    }),
});

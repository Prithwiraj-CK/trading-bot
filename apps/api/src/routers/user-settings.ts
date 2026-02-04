/**
 * User Settings Router
 *
 * tRPC router for user settings and broker credentials.
 */

import { z } from "zod";
import { router, protectedProcedure } from "../trpc.js";
import { schema } from "@trade-bot/db";
import { eq } from "drizzle-orm";
import { encrypt } from "@trade-bot/utils";
import { TRPCError } from "@trpc/server";

// Broker credential schema
const brokerCredentialSchema = z.object({
  provider: z.enum(["alpaca"]).default("alpaca"),
  accessToken: z.string().min(1),
  refreshToken: z.string().optional(),
  accountId: z.string().optional(),
  accountType: z.enum(["LIVE", "SIM"]).optional(),
  username: z.string().optional(),
  baseUrl: z.string().url().optional(),
});

export const userSettingsRouter = router({
  /**
   * Save encrypted broker credentials
   */
  saveApiCredentials: protectedProcedure
    .input(brokerCredentialSchema)
    .mutation(async ({ ctx, input }) => {
      // Encrypt sensitive tokens
      const encryptedAccessToken = encrypt(input.accessToken);
      const encryptedRefreshToken = input.refreshToken
        ? encrypt(input.refreshToken)
        : null;

      // Check if credentials already exist for this provider/account
      const existing = await ctx.db.query.userApiCredentials.findFirst({
        where: (creds, { eq, and, isNull }) =>
          and(
            eq(creds.userId, ctx.userId),
            eq(creds.provider, input.provider),
            input.accountId
              ? eq(creds.accountId, input.accountId)
              : isNull(creds.accountId)
          ),
      });

      if (existing) {
        // Update existing credentials
        await ctx.db
          .update(schema.userApiCredentials)
          .set({
            encryptedAccessToken,
            encryptedRefreshToken,
            accountId: input.accountId || null,
            accountType: input.accountType || null,
            username: input.username || null,
            baseUrl: input.baseUrl || null,
            updatedAt: new Date(),
          })
          .where(eq(schema.userApiCredentials.id, existing.id));

        return { success: true, message: "Credentials updated" };
      }

      // Insert new credentials
      await ctx.db.insert(schema.userApiCredentials).values({
        userId: ctx.userId,
        provider: input.provider,
        encryptedAccessToken,
        encryptedRefreshToken,
        accountId: input.accountId || null,
        accountType: input.accountType || null,
        username: input.username || null,
        baseUrl: input.baseUrl || null,
      });

      return { success: true, message: "Credentials saved" };
    }),

  /**
   * Check if user has API credentials configured
   */
  hasApiCredentials: protectedProcedure
    .input(
      z.object({
        provider: z.enum(["alpaca"]).optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const credentials = await ctx.db.query.userApiCredentials.findMany({
        where: (creds, { eq, and }) => {
          const conditions = [eq(creds.userId, ctx.userId)];
          if (input.provider) {
            conditions.push(eq(creds.provider, input.provider));
          }
          return and(...conditions);
        },
        columns: {
          id: true,
          provider: true,
          accountId: true,
          accountType: true,
          username: true,
          baseUrl: true,
          createdAt: true,
        },
      });

      return {
        hasCredentials: credentials.length > 0,
        accounts: credentials.map((c) => ({
          id: c.id,
          provider: c.provider,
          accountId: c.accountId,
          accountType: c.accountType,
          username: c.username,
          baseUrl: c.baseUrl,
        })),
      };
    }),

  /**
   * Delete broker credentials
   */
  deleteApiCredentials: protectedProcedure
    .input(
      z.object({
        credentialId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const credential = await ctx.db.query.userApiCredentials.findFirst({
        where: (creds, { eq, and }) =>
          and(
            eq(creds.id, input.credentialId),
            eq(creds.userId, ctx.userId)
          ),
      });

      if (!credential) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Credentials not found",
        });
      }

      await ctx.db
        .delete(schema.userApiCredentials)
        .where(eq(schema.userApiCredentials.id, input.credentialId));

      return { success: true };
    }),
});

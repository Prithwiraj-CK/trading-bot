/**
 * Credentials Service
 *
 * Server-side-only service for retrieving and decrypting user API credentials.
 * This service should NEVER be exposed to the client. It is only used internally
 * by server-side tRPC procedures that need to access broker APIs.
 */

import { TRPCError } from "@trpc/server";
import { decrypt } from "@trade-bot/utils";
import type { PoolDb } from "@trade-bot/db";

export type CredentialProvider = "alpaca";

export interface DecryptedCredentials {
  provider: CredentialProvider;
  accountId: string | null;
  accountType: string | null;
  /**
   * For Alpaca: This maps to the Secret Key
   */
  accessToken: string;
  refreshToken: string | null;
  /**
   * For Alpaca: This maps to the API Key ID
   */
  username: string | null;
  baseUrl: string | null;
}

export interface GetCredentialsOptions {
  provider: CredentialProvider;
  accountId?: string;
}

/**
 * Get and decrypt user API credentials (server-side only)
 *
 * @param db - Database instance
 * @param userId - User ID
 * @param options - Provider and optional accountId
 * @returns Decrypted credentials
 * @throws TRPCError if credentials not found or invalid
 */
export async function getDecryptedCredentials(
  db: PoolDb,
  userId: string,
  options: GetCredentialsOptions
): Promise<DecryptedCredentials> {
  const { provider, accountId } = options;

  const credential = await db.query.userApiCredentials.findFirst({
    where: (creds, { eq, and }) => {
      const conditions = [
        eq(creds.userId, userId),
        eq(creds.provider, provider),
      ];
      // Only filter by accountId if provided
      if (accountId) {
        conditions.push(eq(creds.accountId, accountId));
      }
      return and(...conditions);
    },
  });

  if (!credential) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Credentials not found",
    });
  }

  // Decrypt and return
  return {
    provider: credential.provider as CredentialProvider,
    accountId: credential.accountId,
    accountType: credential.accountType,
    accessToken: decrypt(credential.encryptedAccessToken),
    refreshToken: credential.encryptedRefreshToken
      ? decrypt(credential.encryptedRefreshToken)
      : null,
    username: credential.username,
    baseUrl: credential.baseUrl,
  };
}

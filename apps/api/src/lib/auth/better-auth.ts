/**
 * Better Auth Configuration
 *
 * Server-side authentication with Google OAuth only.
 * Follows Better Auth best practices for clean, simple setup.
 */

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getDb, schema } from "@trade-bot/db";
import { env } from "../../config/index.js";

// Get base URL - this should be the API server's public-facing URL
// OAuth callbacks redirect to the API server at ${baseURL}/api/auth/callback/google
// In production, set API_PUBLIC_URL or BETTER_AUTH_URL to your API domain (e.g., https://api.tradebot.com)
// The callback URL in Google OAuth console must match: ${baseURL}/api/auth/callback/google
function getBaseURL(): string {
  // Prefer explicit API public URL
  if (env.API_PUBLIC_URL) {
    return env.API_PUBLIC_URL;
  }

  // Fallback to BETTER_AUTH_URL (should be API URL, not web app URL)
  if (env.BETTER_AUTH_URL) {
    return env.BETTER_AUTH_URL;
  }

  // Development fallback: construct from PORT
  return `http://localhost:${env.PORT}`;
}

const baseURL = getBaseURL();

export const auth = betterAuth({
  baseURL,
  secret: env.BETTER_AUTH_SECRET,

  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),

  // Only Google OAuth - no email/password
  emailAndPassword: {
    enabled: false,
  },

  // Google OAuth configuration
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  },

  // Session configuration
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
  },
});

export type Session = typeof auth.$Infer.Session;

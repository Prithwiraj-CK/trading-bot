/**
 * API Configuration
 *
 * Environment variables and app configuration.
 */

import { z } from "zod";

const envSchema = z.object({
  // Database (optional in development, required in production)
  DATABASE_URL: z.string().optional(),
  DATABASE_URL_POOLED: z.string().optional(),

  // Redis
  REDIS_URL: z.string().default("redis://localhost:6379"),

  // Twitter API
  TWITTER_API_KEY: z.string().optional(),

  // Better Auth
  API_PUBLIC_URL: z.string().optional(), // Public-facing URL of the API server (for OAuth callbacks)
  BETTER_AUTH_URL: z.string().optional(), // Legacy: same as API_PUBLIC_URL, kept for backwards compatibility
  BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is required"),
  GOOGLE_CLIENT_ID: z.string().min(1, "GOOGLE_CLIENT_ID is required"),
  GOOGLE_CLIENT_SECRET: z.string().min(1, "GOOGLE_CLIENT_SECRET is required"),

  // URLs
  WEB_URL: z.string().default("http://localhost:3000"),

  // Server
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});

export const env = envSchema.parse(process.env);

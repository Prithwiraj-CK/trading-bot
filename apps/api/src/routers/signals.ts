
import { z } from "zod";
import { randomUUID, createHash } from "node:crypto";
import { router, publicProcedure } from "../trpc.js";
import { schema } from "@trade-bot/db";
import { desc } from "drizzle-orm";
import { env } from "../config/index.js";

// In-memory cache for Twitter tweets to prevent excessive API calls
// Cache expires after 5 minutes (300 seconds)
interface TweetCache {
  tweets: typeof schema.signals.$inferSelect[];
  lastFetchTime: number;
}

let tweetCache: TweetCache | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes in milliseconds

/**
 * Extracts a unique identifier from a signal for deduplication.
 * Priority: tweetId from metadata > content hash > URL
 */
function getSignalId(signal: typeof schema.signals.$inferSelect): string {
  // Try to extract tweetId from metadata
  if (signal.metadata) {
    try {
      const metadata = JSON.parse(signal.metadata);
      if (metadata.tweetId) {
        return `tweet:${metadata.tweetId}`;
      }
    } catch {
      // Invalid JSON, continue to fallback
    }
  }

  // Fallback to content hash for signals without tweetId
  if (signal.content) {
    return `content:${createHash("sha256").update(signal.content).digest("hex")}`;
  }

  // Last resort: use URL if available
  if (signal.url) {
    return `url:${signal.url}`;
  }

  // Final fallback: use signal ID (shouldn't happen, but ensures uniqueness)
  return `id:${signal.id}`;
}

/**
 * Deduplicates signals by removing duplicates based on tweetId, content hash, or URL.
 * When duplicates are found, prioritizes signals from the first array.
 */
function deduplicateSignals(
  primary: typeof schema.signals.$inferSelect[],
  secondary: typeof schema.signals.$inferSelect[]
): typeof schema.signals.$inferSelect[] {
  const seenIds = new Set<string>();
  const result: typeof schema.signals.$inferSelect[] = [];

  // Add primary signals first (DB signals take priority)
  for (const signal of primary) {
    const id = getSignalId(signal);
    if (!seenIds.has(id)) {
      seenIds.add(id);
      result.push(signal);
    }
  }

  // Add secondary signals only if not already seen
  for (const signal of secondary) {
    const id = getSignalId(signal);
    if (!seenIds.has(id)) {
      seenIds.add(id);
      result.push(signal);
    }
  }

  return result;
}

export const signalsRouter = router({
  list: publicProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      // 1. Fetch from DB
      let dbSignals: typeof schema.signals.$inferSelect[] = [];
      try {
        console.log("Starting DB fetch...");
        dbSignals = await ctx.db.query.signals.findMany({
          orderBy: [desc(schema.signals.timestamp)],
          limit: input.limit,
        });
        console.log("DB fetch success, count:", dbSignals.length);
      } catch (err) {
        console.error("Failed to fetch signals from DB:", err);
        // Continue without DB signals
      }

      // 2. Fetch from Twitter API (with 5-minute caching)
      let twitterSignals: typeof dbSignals = [];
      const token = env.TWITTER_API_KEY;

      if (token) {
        console.log(`[Signals] Twitter API Key found (length: ${token.length}). Processing...`);
        const now = Date.now();
        const shouldFetch =
          !tweetCache || now - tweetCache.lastFetchTime >= CACHE_TTL_MS;

        if (shouldFetch) {
          console.log("Starting Twitter fetch...");
          try {
            const userName = "ShardiB2";
            const url = `https://api.twitterapi.io/twitter/user/last_tweets?userName=${userName}`;

            const response = await fetch(url, {
              headers: {
                "X-API-Key": token,
              },
            });

            console.log("Twitter API Response Status:", response.status);

            if (response.ok) {
              const json = (await response.json()) as any;
              console.log("Twitter API Data Preview:", JSON.stringify(json).slice(0, 200));

              // Parse: { data: { tweets: [...] } }
              const tweets = json.data?.tweets || json.tweets || [];
              console.log("Fetched tweets count:", tweets.length);

              if (tweets.length > 0) {
                const tickerRegex = /\$([a-zA-Z]+)/g; // Global flag to find all matches

                twitterSignals = tweets.flatMap((tweet: any) => {
                  const text = tweet.text || tweet.full_text || "";
                  const matches = [...text.matchAll(tickerRegex)]; // Use matchAll with global flag

                  if (matches.length === 0) {
                    return [];
                  }

                  // Create a signal for each matched ticker
                  return matches.map(match => {
                    const symbol = match[1].toUpperCase();
                    return {
                      id: randomUUID(),
                      source: `twitter:${userName}`,
                      symbol: symbol,
                      content: text,
                      url: tweet.url || `https://twitter.com/${userName}/status/${tweet.id}`,
                      timestamp: new Date(tweet.created_at || new Date()),
                      status: "PENDING",
                      metadata: JSON.stringify({ tweetId: tweet.id, raw: tweet }),
                      createdAt: new Date(),
                      updatedAt: new Date(),
                    };
                  });
                });

                // Update cache with fresh data
                tweetCache = {
                  tweets: twitterSignals,
                  lastFetchTime: now,
                };
              } else {
                // If no tweets, still update cache to prevent refetching immediately
                tweetCache = {
                  tweets: [],
                  lastFetchTime: now,
                };
              }
            } else {
              console.error("Twitter API error:", await response.text());
              // On error, use cached data if available
              if (tweetCache) {
                twitterSignals = tweetCache.tweets;
                console.log("Using cached tweets due to API error");
              }
            }
          } catch (error) {
            console.error("Failed to fetch twitter signals:", error);
            // On error, use cached data if available
            if (tweetCache) {
              twitterSignals = tweetCache.tweets;
              console.log("Using cached tweets due to fetch error");
            }
          }
        } else {
          // Use cached data
          // tweetCache is guaranteed to be non-null here because shouldFetch is false
          if (tweetCache) {
            twitterSignals = tweetCache.tweets;
            const cacheAgeSeconds = Math.floor((now - tweetCache.lastFetchTime) / 1000);
            console.log(`Using cached tweets (age: ${cacheAgeSeconds}s)`);
          }
        }
      } else {
        console.log("[Signals] TWITTER_API_KEY is not set in environment. Skipping Twitter fetch.");
      }

      // Deduplicate and combine (prioritize DB signals over Twitter signals)
      const deduplicatedSignals = deduplicateSignals(dbSignals, twitterSignals);

      // Sort by timestamp (newest first)
      const allSignals = deduplicatedSignals.sort((a, b) => {
        return (b.timestamp?.getTime() || 0) - (a.timestamp?.getTime() || 0);
      });

      return allSignals.slice(0, input.limit);
    }),
});

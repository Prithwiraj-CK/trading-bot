
import { createProductionLogger } from "@trade-bot/logger";

import { type WorkerPoolDb, signals } from "@trade-bot/db";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";

const logger = createProductionLogger();

interface Tweet {
  id: string;
  text: string;
  author: string;
  url: string;
  createdAt: string;
}

export class TwitterPoller {
  private db: WorkerPoolDb;
  private interval: Timer | null = null;
  private targets: string[] = ["ShardiB2"];
  private isRunning = false;

  constructor(db: WorkerPoolDb) {
    this.db = db;
  }

  async start() {
    if (this.isRunning) return;
    this.isRunning = true;
    logger.info("twitter", "Starting Twitter Poller...");

    // Initial poll
    await this.poll();

    // Poll every 60 seconds
    this.interval = setInterval(() => {
      this.poll().catch((err) => {
        logger.error("twitter", "Poll failed", { error: err.message });
      });
    }, 60000);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.isRunning = false;
    logger.info("twitter", "Twitter Poller stopped.");
  }

  private async poll() {
    logger.info("twitter", "Polling for new tweets...");
    try {
      const tweets = await this.fetchTweets();

      for (const tweet of tweets) {
        await this.processTweet(tweet);
      }
    } catch (error: any) {
      logger.error("twitter", "Error polling tweets", { error: error.message });
    }
  }

  /**
   * Mock implementation.
   * In a real world scenario, this would call Twitter API v2.
   */
  private async fetchTweets(): Promise<Tweet[]> {
    // TODO: Replace with real API call
    // For now, return a random mock tweet occasionally
    const shouldMock = Math.random() > 0.7; // 30% chance of new tweet
    if (!shouldMock) return [];

    const stocks = ["$MU", "$NVDA", "$AMD", "$TSLA", "$AAPL"];
    const action = ["Buying", "Loading", "In", "Long"];
    const stock = stocks[Math.floor(Math.random() * stocks.length)];
    const act = action[Math.floor(Math.random() * action.length)];

    return [{
      id: randomUUID(),
      text: `${act} ${stock} here. Looks good for a bounce!`,
      author: "ShardiB2",
      url: `https://x.com/ShardiB2/status/${Date.now()}`,
      createdAt: new Date().toISOString(),
    }];
  }

  private async processTweet(tweet: Tweet) {
    // Extract tickers like $MU
    const tickerRegex = /\$([A-Z]+)/g;
    const matches = [...tweet.text.matchAll(tickerRegex)];

    if (matches.length === 0) return;

    // Check if a signal from this tweet has already been processed
    // Query for existing signals where metadata contains the tweet ID
    try {
      const existingSignals = await this.db
        .select()
        .from(signals)
        .where(
          sql`${signals.metadata}::jsonb->>'tweetId' = ${tweet.id}`
        )
        .limit(1);

      // Skip entire tweet if it was already processed
      if (existingSignals.length > 0) {
        logger.info("twitter", `Tweet ${tweet.id} already processed, skipping`);
        return;
      }
    } catch (err: any) {
      logger.error("twitter", "Failed to check for existing signals", { error: err.message });
      // Continue processing even if check fails to avoid missing new signals
    }

    // Process each ticker in the tweet
    for (const match of matches) {
      const symbol = match[1]; // Capture group 1 is the symbol without $

      try {
        // Insert new signal
        await this.db.insert(signals).values({
          source: `twitter:${tweet.author}`,
          symbol: symbol,
          content: tweet.text,
          url: tweet.url,
          status: "PENDING",
          metadata: JSON.stringify({ tweetId: tweet.id }),
        });

        logger.info("twitter", `New signal detected: ${symbol} from ${tweet.author}`);
      } catch (err: any) {
        logger.error("twitter", "Failed to save signal", { error: err.message });
      }
    }
  }
}

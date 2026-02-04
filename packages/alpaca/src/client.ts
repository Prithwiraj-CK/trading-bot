import Alpaca from "@alpacahq/alpaca-trade-api";
import { AlpacaConfigSchema, type AlpacaConfig } from "./config.js";
import type {
  AlpacaAccount,
  AlpacaOrder,
  AlpacaPosition,
  CreateOrderRequest
} from "./types.js";

export class AlpacaClient {
  private alpaca: any; // The SDK type definitions are often missing or incomplete
  private config: AlpacaConfig;

  constructor(config: AlpacaConfig) {
    this.config = AlpacaConfigSchema.parse(config);

    this.alpaca = new Alpaca({
      keyId: this.config.keyId,
      secretKey: this.config.secretKey,
      paper: this.config.paper,
      baseUrl: this.config.baseUrl?.replace(/\/v2\/?$/, "").replace(/\/$/, ""),
    });
  }

  /**
   * Get account details
   */
  async getAccount(): Promise<AlpacaAccount> {
    return await this.alpaca.getAccount();
  }

  /**
   * Get all positions
   */
  async getPositions(): Promise<AlpacaPosition[]> {
    return await this.alpaca.getPositions();
  }

  /**
   * Get a specific position
   */
  async getPosition(symbol: string): Promise<AlpacaPosition> {
    return await this.alpaca.getPosition(symbol);
  }

  /**
   * Close a specific position
   */
  async closePosition(symbol: string): Promise<AlpacaOrder> {
    return await this.alpaca.closePosition(symbol);
  }

  /**
   * Close all positions
   */
  async closeAllPositions(cancelOrders: boolean = false): Promise<AlpacaOrder[]> {
    return await this.alpaca.closeAllPositions(cancelOrders);
  }

  /**
   * Create an order
   */
  async createOrder(order: CreateOrderRequest): Promise<AlpacaOrder> {
    return await this.alpaca.createOrder(order);
  }

  /**
   * Get an order
   */
  async getOrder(orderId: string): Promise<AlpacaOrder> {
    return await this.alpaca.getOrder(orderId);
  }

  /**
   * Get orders
   */
  async getOrders(status: "open" | "closed" | "all" = "open", limit: number = 50): Promise<AlpacaOrder[]> {
    return await this.alpaca.getOrders({
      status,
      limit,
      direction: "desc"
    });
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId: string): Promise<void> {
    await this.alpaca.cancelOrder(orderId);
  }

  /**
   * Get Market Data (Bars)
   * Uses v2 Data API
   */
  async getBars(
    symbol: string,
    timeframe: "1Min" | "5Min" | "15Min" | "1H" | "1D",
    limit: number = 100
  ): Promise<any[]> {
    const bars = [];
    const resp = this.alpaca.getBarsV2(symbol, {
      timeframe,
      limit,
    });

    for await (const bar of resp) {
      bars.push(bar);
    }

    return bars;
  }

  /**
   * Get latest snapshot (price, quote, trade) for a symbol
   */
  async getSnapshot(symbol: string): Promise<any> {
    return await this.alpaca.getSnapshot(symbol);
  }

  /**
   * Get latest quote (bid/ask) for a symbol
   */
  async getLatestQuote(symbol: string): Promise<any> {
    return await this.alpaca.getLatestQuote(symbol);
  }

  /**
   * Get latest trade for a symbol
   */
  async getLatestTrade(symbol: string): Promise<any> {
    return await this.alpaca.getLatestTrade(symbol);
  }
}

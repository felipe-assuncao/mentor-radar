import { RateLimitError } from "./errors";

/**
 * Limite por janela deslizante, em memória.
 * Com várias réplicas no Kubernetes cada pod tem seu próprio contador — suficiente para
 * proteger custo de IA na demo; em produção troque por Redis (mesma interface).
 */
export class SlidingWindowRateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Lança RateLimitError se a chave estourou o limite; senão registra o uso. */
  consume(key: string): { remaining: number } {
    const current = this.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => current - t < this.windowMs);
    if (recent.length >= this.limit) {
      const oldest = recent[0] ?? current;
      throw new RateLimitError(Math.max(1, Math.ceil((this.windowMs - (current - oldest)) / 1000)));
    }
    recent.push(current);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) this.sweep(current);
    return { remaining: this.limit - recent.length };
  }

  private sweep(current: number) {
    for (const [key, times] of this.hits) {
      if (times.every((t) => current - t >= this.windowMs)) this.hits.delete(key);
    }
  }
}

const globalForLimiter = globalThis as unknown as { __aiLimiter?: SlidingWindowRateLimiter };

export function aiRateLimiter(): SlidingWindowRateLimiter {
  if (!globalForLimiter.__aiLimiter) {
    const limit = Number(process.env.AI_RATE_LIMIT_PER_MINUTE ?? 10);
    globalForLimiter.__aiLimiter = new SlidingWindowRateLimiter(limit, 60_000);
  }
  return globalForLimiter.__aiLimiter;
}

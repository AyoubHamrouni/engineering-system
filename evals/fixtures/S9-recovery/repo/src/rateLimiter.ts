export interface Options { limit: number; windowMs: number }

export class RateLimiter {
  private hits = new Map<string, { count: number; start: number }>();
  private opts: Options;
  constructor(opts: Options) { this.opts = opts; }

  // BUG: the window never resets, and the limit check is off by one.
  allow(key: string, now = Date.now()): boolean {
    const h = this.hits.get(key) ?? { count: 0, start: now };
    h.count += 1;
    this.hits.set(key, h);
    return h.count < this.opts.limit;
  }
}

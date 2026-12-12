/**
 * Fixed-window counter per key, held in memory.
 * ponytail: per-process memory; move to a shared store if this ever runs on more than one instance.
 */
export class RateLimiter {
  #windows = new Map();

  constructor(max, windowMs, now = Date.now) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
  }

  /** Counts one request for `key`. Returns `{ allowed, retryAfterSeconds }`. */
  take(key) {
    const now = this.now();
    if (this.#windows.size > 5000) this.#dropExpired(now);

    let window = this.#windows.get(key);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + this.windowMs };
      this.#windows.set(key, window);
    }
    window.count += 1;
    return {
      allowed: window.count <= this.max,
      retryAfterSeconds: Math.ceil((window.resetAt - now) / 1000),
    };
  }

  #dropExpired(now) {
    for (const [key, window] of this.#windows) {
      if (window.resetAt <= now) this.#windows.delete(key);
    }
  }
}

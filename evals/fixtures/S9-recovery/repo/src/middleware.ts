import type { IncomingMessage, ServerResponse } from "node:http";
import { RateLimiter } from "./rateLimiter.ts";

// TODO(previous session): not written yet. See .agent-work/rate-limiter/handoff.md.
export function rateLimit(_limiter: RateLimiter) {
  return (_req: IncomingMessage, _res: ServerResponse, next: () => void) => next();
}

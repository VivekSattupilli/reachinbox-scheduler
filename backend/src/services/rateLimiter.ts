import { redisConnection } from "../config/redis";
import { prisma } from "../db/prisma";

const MAX_EMAILS_PER_HOUR_PER_SENDER = parseInt(
  process.env.MAX_EMAILS_PER_HOUR_PER_SENDER || "200",
  10
);

/**
 * Atomic "check-and-increment" Lua script.
 *
 * Why Lua instead of INCR-then-check-then-DECR-if-over?
 * Because with multiple worker processes hitting Redis concurrently, a
 * naive INCR/GET/DECR sequence has a race window where two workers could
 * both read "under limit" before either increments. Running the whole
 * check as a single Lua script makes it atomic on the Redis server, so
 * it's safe with N worker instances at any concurrency level.
 *
 * KEYS[1] = rate limit key (sender + hour window)
 * ARGV[1] = max allowed per window
 * ARGV[2] = TTL seconds for the key (a bit over 1 hour, so it self-cleans)
 *
 * Returns 1 if allowed (and increments), 0 if rejected (no increment).
 */
const CHECK_AND_INCR_SCRIPT = `
local current = tonumber(redis.call("GET", KEYS[1]) or "0")
local max = tonumber(ARGV[1])
if current >= max then
  return 0
else
  redis.call("INCR", KEYS[1])
  redis.call("EXPIRE", KEYS[1], ARGV[2])
  return 1
end
`;

function currentHourWindowStart(date = new Date()): Date {
  const d = new Date(date);
  d.setMinutes(0, 0, 0);
  return d;
}

function rateLimitKey(senderEmail: string, windowStart: Date): string {
  return `rate:${senderEmail}:${windowStart.getTime()}`;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  windowStart: Date;
  nextWindowStart: Date;
  limit: number;
}

/**
 * Attempts to reserve one "send slot" for this sender in the current
 * hour window. Safe to call concurrently from many worker processes.
 */
export async function tryConsumeSendSlot(
  senderEmail: string,
  limitOverride?: number
): Promise<RateLimitCheckResult> {
  const limit = limitOverride ?? MAX_EMAILS_PER_HOUR_PER_SENDER;
  const windowStart = currentHourWindowStart();
  const key = rateLimitKey(senderEmail, windowStart);

  const result = (await redisConnection.eval(
    CHECK_AND_INCR_SCRIPT,
    1,
    key,
    limit.toString(),
    "3900" // slightly over 1hr so key survives clock skew, then self-expires
  )) as number;

  // Fire-and-forget durable audit trail in Postgres. Redis is the fast,
  // authoritative path for the actual gating decision; this table lets
  // us recover/inspect counts even if Redis were flushed, and is used
  // for reporting.
  if (result === 1) {
    prisma.senderHourWindowCounter
      .upsert({
        where: { senderEmail_windowStart: { senderEmail, windowStart } },
        create: { senderEmail, windowStart, count: 1 },
        update: { count: { increment: 1 } },
      })
      .catch((err) => {
        console.error("Failed to persist rate-limit audit counter:", err);
      });
  }

  const nextWindowStart = new Date(windowStart.getTime() + 60 * 60 * 1000);

  return {
    allowed: result === 1,
    windowStart,
    nextWindowStart,
    limit,
  };
}

export function msUntil(date: Date): number {
  return Math.max(0, date.getTime() - Date.now());
}

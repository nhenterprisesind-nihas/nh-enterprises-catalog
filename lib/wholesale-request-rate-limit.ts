import "server-only";

import { createHash } from "node:crypto";
import { createClient } from "redis";

const MAX_REQUESTS_PER_HOUR = 3;
const WINDOW_SECONDS = 60 * 60;
const RATE_LIMIT_SCRIPT = `
local attempts = redis.call('INCR', KEYS[1])
if attempts == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return attempts
`;

const localAttempts = new Map<string, { count: number; expiresAt: number }>();
let redisClientPromise: ReturnType<typeof connectRedis> | null = null;

async function connectRedis() {
  const client = createClient({
    url: process.env.REDIS_URL,
    socket: {
      connectTimeout: 3000,
      reconnectStrategy: false,
    },
  });
  client.on("error", () => {
    console.error("Wholesale request rate-limit Redis connection failed.");
  });
  await client.connect();
  return client;
}

async function getRedisClient() {
  if (!redisClientPromise) {
    redisClientPromise = connectRedis().catch((error: unknown) => {
      redisClientPromise = null;
      throw error;
    });
  }
  return redisClientPromise;
}

function getRateLimitKey(userId: string): string {
  const userHash = createHash("sha256").update(userId).digest("hex");
  return `wholesale-request:${userHash}`;
}

function incrementLocalAttempt(key: string): number {
  const now = Date.now();
  for (const [storedKey, attempt] of localAttempts) {
    if (attempt.expiresAt <= now) localAttempts.delete(storedKey);
  }

  const current = localAttempts.get(key);
  if (!current || current.expiresAt <= now) {
    localAttempts.set(key, {
      count: 1,
      expiresAt: now + WINDOW_SECONDS * 1000,
    });
    return 1;
  }
  current.count += 1;
  return current.count;
}

export async function isWholesaleRequestRateLimited(
  userId: string
): Promise<boolean> {
  const key = getRateLimitKey(userId);
  if (!process.env.REDIS_URL) {
    if (process.env.NODE_ENV !== "development" && process.env.NODE_ENV !== "test") {
      throw new Error("Wholesale request rate limiting is not configured.");
    }
    return incrementLocalAttempt(key) > MAX_REQUESTS_PER_HOUR;
  }

  const client = await getRedisClient();
  const count = Number(
    await client.eval(RATE_LIMIT_SCRIPT, {
      keys: [key],
      arguments: [String(WINDOW_SECONDS)],
    })
  );
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new Error("Wholesale request rate limiter returned an invalid count.");
  }
  return count > MAX_REQUESTS_PER_HOUR;
}

// Shared Redis connection (rate-limiting now; caching later).
import "server-only";
import Redis from "ioredis";

const globalForRedis = globalThis as unknown as { redis?: Redis };

export const redis =
  globalForRedis.redis ??
  new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    lazyConnect: true, // connect on first command, not at import time
    maxRetriesPerRequest: 2, // fail fast instead of hanging a request
  });

if (process.env.NODE_ENV !== "production") globalForRedis.redis = redis;

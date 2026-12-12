// Fixed-window rate limiter backed by Redis.
// Each (name, key) pair gets a counter that expires after the window.
import "server-only";
import { headers } from "next/headers";
import { redis } from "./redis";

type Options = {
  /** What is being limited, e.g. "login" or "lead". */
  name: string;
  /** Who is being limited, e.g. an IP address or an email. */
  key: string;
  limit: number;
  windowSeconds: number;
  /** If Redis is down: true = block the request, false = let it through. */
  failClosed?: boolean;
};

export async function rateLimit(opts: Options): Promise<{ allowed: boolean }> {
  const redisKey = `rl:${opts.name}:${opts.key}`;
  try {
    const count = await redis.incr(redisKey);
    if (count === 1) await redis.expire(redisKey, opts.windowSeconds);
    return { allowed: count <= opts.limit };
  } catch (error) {
    console.error("rate limiter unavailable", error);
    return { allowed: !opts.failClosed };
  }
}

/**
 * Best-effort client address. X-Forwarded-For is only trustworthy when the
 * app sits behind a reverse proxy that overwrites it — which is how this app
 * is meant to be deployed.
 */
export async function clientAddress(): Promise<string> {
  const forwarded = (await headers()).get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

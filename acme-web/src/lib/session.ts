// Encrypted, tamper-proof cookie sessions (iron-session).
// The cookie holds only a sealed { userId } — no roles, no personal data.
import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { sealData, unsealData } from "iron-session";

export type SessionData = { userId?: string };

const COOKIE_NAME = "acme_session";
const TTL_SECONDS = 60 * 60 * 8; // 8 hours

function password(): string {
  const value = process.env.SESSION_PASSWORD;
  if (!value || value.length < 32) {
    throw new Error("SESSION_PASSWORD must be set to at least 32 characters");
  }
  return value;
}

export async function getSession(): Promise<SessionData> {
  const cookie = (await cookies()).get(COOKIE_NAME)?.value;
  if (!cookie) return {};
  // Checking expiry reads the clock. io() makes sure that happens on the real
  // request, never inside a prerender whose result could be reused later.
  await io();
  try {
    return await unsealData<SessionData>(cookie, {
      password: password(),
      ttl: TTL_SECONDS,
    });
  } catch {
    // Tampered, expired or sealed with an old key: treat as signed out.
    return {};
  }
}

export async function createSession(userId: string): Promise<void> {
  const sealed = await sealData(
    { userId } satisfies SessionData,
    { password: password(), ttl: TTL_SECONDS },
  );
  (await cookies()).set(COOKIE_NAME, sealed, {
    httpOnly: true, // not readable from page JavaScript
    secure: process.env.NODE_ENV === "production", // HTTPS only in production
    sameSite: "lax", // not sent on cross-site form posts
    path: "/",
    maxAge: TTL_SECONDS,
  });
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

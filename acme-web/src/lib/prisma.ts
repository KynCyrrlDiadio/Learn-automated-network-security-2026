// Single shared Prisma client. In dev, Next.js hot-reload would otherwise
// spawn a new client (and new DB connections) on every edit — so we cache it
// on globalThis. In production we just make one.
//
// Prisma 7 requires a driver adapter; for PostgreSQL that's @prisma/adapter-pg.
import dotenv from "dotenv";
// In dev, force this project's .env to win over any ambient shell DATABASE_URL.
if (process.env.NODE_ENV !== "production") dotenv.config({ override: true });

import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

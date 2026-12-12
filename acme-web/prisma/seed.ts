// Creates (or updates) the first admin account from ADMIN_EMAIL / ADMIN_PASSWORD in .env.
// Run with: npx prisma db seed
import dotenv from "dotenv";
dotenv.config({ override: true });

import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of 12+ characters in .env");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: "ADMIN" },
    create: { email, name: "Admin", passwordHash, role: "ADMIN" },
  });
  await prisma.$disconnect();
  console.log(`Admin account ready: ${email}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

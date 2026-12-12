import dotenv from "dotenv";
// override:true so THIS project's .env wins over any ambient shell DATABASE_URL
// (e.g. a global one in ~/.bashrc pointing at a different project's DB).
dotenv.config({ override: true });

import { defineConfig, env } from "prisma/config";

// Prisma 7 moved connection config out of schema.prisma into this file.
// The CLI (migrate dev, db push) reads datasource.url from here.
// Application code uses the @prisma/adapter-pg driver adapter instead (see src/lib/prisma.ts).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});

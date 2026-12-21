import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Local settings live in .env.local (Next.js convention); .env also works.
config({ path: [".env.local", ".env"], quiet: true });

// The CLI (migrate, studio) uses the direct connection. On Supabase that is the
// session pooler or direct host on port 5432; the app itself uses DATABASE_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});

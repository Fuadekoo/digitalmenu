import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma 7: connection URLs for the CLI (migrate, studio, db push…) live here,
// not in schema.prisma. The runtime client connects through the driver
// adapter configured in lib/db.ts.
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

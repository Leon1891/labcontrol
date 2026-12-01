import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// La CLI de Prisma (migraciones y seed) usa el rol propietario del esquema.
// La aplicación usa DATABASE_URL (rol sin privilegios) desde src/lib/db.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env("MIGRATION_DATABASE_URL"),
  },
});

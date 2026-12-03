import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Pruebas unitarias: lógica pura, sin base de datos ni servidor.
// Las pruebas de integración con PostgreSQL siguen en scripts/probar-rls.ts y scripts/probar-flujo.ts.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});

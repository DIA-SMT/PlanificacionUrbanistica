import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Alias equivalentes a los `paths` de tsconfig.json.
export default defineConfig({
  resolve: {
    alias: {
      "@data": fileURLToPath(new URL("./data/extracted", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    clearMocks: true,
    environment: "jsdom",
    exclude: ["node_modules", "tests/e2e/**", ".next/**"],
    mockReset: true,
    restoreMocks: true,
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/domain/**/*.ts", "src/application/**/*.ts"],
      exclude: [
        "**/__tests__/**",
        "src/domain/types.ts",
        "src/application/ports/**",
      ],
    },
  },
  resolve: {
    tsconfigPaths: true,
  },
});

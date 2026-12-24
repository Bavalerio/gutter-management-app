import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/__tests__/setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // Only DATABASE_URL is exposed (from .env.local / .env), for DB integration
    // tests. Those tests self-skip unless it points at a local database.
    env: loadEnv(mode, process.cwd(), "DATABASE_URL"),
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/lib/**", "src/modules/**", "src/app/api/**"],
      exclude: ["src/**/*.test.*", "src/__tests__/setup.ts"],
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
}));

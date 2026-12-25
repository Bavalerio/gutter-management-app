import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Modules expose a public interface through their index; never import their query internals.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/modules/**", "src/__tests__/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["*/modules/inventory/queries/*", "*/modules/sales/queries*", "*/modules/finance/queries*"] },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "coverage/**", "drizzle/**"]),
]);

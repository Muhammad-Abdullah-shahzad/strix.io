import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Unit tests for the web app's plain logic (no browser): `pnpm --filter @strix/web test`. */
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // tsconfig keeps JSX as-is for Next; tests compile it with React's automatic runtime.
  oxc: { jsx: { runtime: "automatic" } },
  test: { environment: "node", include: ["src/**/*.test.{ts,tsx}"] },
});

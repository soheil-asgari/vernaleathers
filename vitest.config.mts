import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// ESM-safe __dirname (config is .mts so `import.meta.dirname` is available on
// Node >= 20.11; keep the explicit URL derivation for older shells).
const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/mocks/server-only.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    env: {
      // Auth secret is now required at module load (no dev fallback); provide
      // a deterministic test-only secret (min 32 chars) for every worker.
      AUTH_SECRET: "test-secret-0123456789abcdef0123456789abcdef",
    },
    // vitest 5's default "forks" pool breaks under Node 24 on Windows
    // ("Cannot read properties of undefined (reading 'config')" in the
    // worker); the vmThreads pool is verified to run the whole suite on
    // both this machine and the Linux deploy server (Node 22 via .nvmrc).
    pool: "vmThreads",
  },
});

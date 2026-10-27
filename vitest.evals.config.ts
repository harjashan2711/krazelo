import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Evals call the live generator, so they are kept out of `npm test` and run one at a time.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["evals/**/*.eval.ts"],
    fileParallelism: false,
    sequence: { concurrent: false },
    testTimeout: 600_000,
  },
});

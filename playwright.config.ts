import { defineConfig } from "@playwright/test";

// Tests mock the API at the network layer, so they need neither keys nor quota. Point BASE at an
// already running server, or leave it unset and Playwright starts `next dev` on port 3100.
const base = process.env.BASE;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: base ?? "http://localhost:3100",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  ...(base
    ? {}
    : {
        webServer: {
          command: "npm run dev -- -p 3100",
          url: "http://localhost:3100/api/health",
          reuseExistingServer: true,
          timeout: 120_000,
        },
      }),
});

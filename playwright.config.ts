import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const iPhoneSE = devices["iPhone SE (3rd gen)"];

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  fullyParallel: true,
  timeout: 60_000,
  use: {
    ...iPhoneSE,
    baseURL: `http://localhost:${PORT}`,
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    port: PORT,
  },
});

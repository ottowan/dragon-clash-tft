import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  workers: 5,
  use: {
    headless: true,
    channel: process.platform === "win32" ? "chrome" : undefined,
  },
});

import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3277";
export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL, screenshot: "only-on-failure" },
  workers: 1,
  timeout: 60000,
  webServer: { command: "npm run start -- --hostname 127.0.0.1 --port 3277", url: baseURL },
});

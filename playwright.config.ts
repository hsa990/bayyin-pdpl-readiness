import { defineConfig, devices } from "@playwright/test";

const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // Each landing page test draws a live 3D scene on the processor. More at once only makes them wait for each other.
  workers: 3,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: external ?? "http://localhost:3210", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  // Runs against the production build: `npm run build` first. Set E2E_BASE_URL to test a deployment.
  ...(external ? {} : { webServer: { command: "npm run start -- -p 3210", url: "http://localhost:3210/en", reuseExistingServer: true } }),
});

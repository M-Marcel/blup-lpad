import { defineConfig, devices } from "@playwright/test";

/**
 * Dual-surface E2E config (Phase 3):
 * - E2E_SURFACE=local   (default) — production build on :3000 proxying to the
 *   locally-booted actx-cloud backend (BACKEND_API_URL), replicating staging wiring.
 * - E2E_SURFACE=staging — live Vercel deployment; backend-independent subset only
 *   (run with --grep @staging). No webServer is started.
 */
const SURFACE = process.env.E2E_SURFACE ?? "local";
const IS_STAGING = SURFACE === "staging";

// Local port is configurable — :3000 may be occupied by unrelated services.
const LOCAL_PORT = process.env.E2E_PORT ?? "3000";

const BASE_URL = IS_STAGING
  ? (process.env.E2E_BASE_URL ?? "https://blup-lpad.vercel.app")
  : `http://localhost:${LOCAL_PORT}`;

const BACKEND_API_URL =
  process.env.BACKEND_API_URL ?? "http://localhost:3001/api/v1";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 1,
  timeout: 30_000,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
    extraHTTPHeaders: {
      "X-Requested-With": "XMLHttpRequest",
    },
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],

  ...(IS_STAGING
    ? {}
    : {
        webServer: {
          command: `npm run start -- -p ${LOCAL_PORT}`,
          url: `http://localhost:${LOCAL_PORT}`,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          env: { BACKEND_API_URL },
        },
      }),
});

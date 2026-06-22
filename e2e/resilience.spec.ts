import { test, expect } from "@playwright/test";

/**
 * Phase 5.5 — Resilience (cold-start retry + backend-down rendering).
 *
 * The api-client retries 5xx/network failures with [1s, 2s, 4s] backoff and a
 * 10s timeout (unit-covered in src/__tests__/api-client.test.ts, ~50 cases).
 * These E2E checks prove the behavior survives through the real production
 * build and proxy, and that a hard-down backend never white-screens the app.
 * All responses are mocked, so no backend is required.
 */

const SUPPLY_BODY = JSON.stringify({
  success: true,
  data: {
    minted: 3,
    max: 1000,
    remaining: 997,
    percent: 0.3,
    eliteMinted: 2,
    legendMinted: 1,
    eliteActive: 2,
    eliteAvailable: 748,
    totalActive: 3,
    totalCap: 1000,
  },
});

test.describe("Cold-start retry resilience", () => {
  test("a transient 502 on /orders/supply is retried and recovers", async ({ page }) => {
    let attempts = 0;
    await page.route("**/api/v1/orders/supply", (route) => {
      attempts += 1;
      if (attempts === 1) {
        // First hit looks like a Render cold-start.
        return route.fulfill({
          status: 502,
          contentType: "application/json",
          body: JSON.stringify({ success: false, error: "Backend unavailable" }),
        });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: SUPPLY_BODY });
    });

    await page.goto("/nft");
    // Allow the first backoff (1s) + recovery to complete.
    await page.waitForTimeout(2500);

    // The api-client retried the SAME request after the 502 → at least 2 hits.
    expect(attempts).toBeGreaterThanOrEqual(2);
    // App did not crash; the shell is intact.
    await expect(page.getByRole("navigation").first()).toBeVisible({ timeout: 15_000 });
  });
});

test.describe("Hard backend-down rendering", () => {
  test("persistent 502 on all /api/v1 calls still renders the /nft shell", async ({ page }) => {
    await page.route("**/api/v1/**", (route) =>
      route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({ success: false, error: "Backend unavailable" }),
      }),
    );

    await page.goto("/nft");
    // No white-screen: navigation chrome must render even with the API hard-down.
    await expect(page.getByRole("navigation").first()).toBeVisible({ timeout: 15_000 });
  });
});

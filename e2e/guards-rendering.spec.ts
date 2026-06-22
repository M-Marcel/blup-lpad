import { test, expect } from "@playwright/test";

/**
 * Phase 3 §3.2 — Guards & rendering.
 *
 * No-wallet guard prompts are pure client-side rendering (no backend needed),
 * so they are tagged @staging and also run against the live Vercel deployment.
 * Mocked-failure resilience tests run on Surface A (local) only.
 *
 * Note: the PageGuard "Founder NFT Required" / "Genesis Sprint Required"
 * card states require a CONNECTED wallet to reach and are therefore
 * demo-limited here — covered by the Phase 4 manual walkthrough.
 */
test.describe("Route guards without a connected wallet @staging", () => {
  const guardedRoutes: { path: string; prompt: RegExp }[] = [
    { path: "/presale", prompt: /connect your wallet/i },
    { path: "/sprint", prompt: /connect your wallet/i },
    { path: "/presale/dashboard", prompt: /connect your wallet/i },
    { path: "/admin", prompt: /connect your wallet/i },
  ];

  for (const { path, prompt } of guardedRoutes) {
    test(`${path} shows connect-wallet prompt instead of content`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page.getByText(prompt).first()).toBeVisible({
        timeout: 15_000,
      });
    });
  }

  test("/nft/checkout shows AuthGate authentication prompt", async ({
    page,
  }) => {
    await page.goto("/nft/checkout?tier=elite");
    await expect(
      page.getByText(/authentication required/i).first(),
    ).toBeVisible({ timeout: 15_000 });
  });
});

test.describe("Guarded pages survive backend failures (mocked)", () => {
  test("guard renders when /api/v1 returns 403", async ({ page }) => {
    await page.route("**/api/v1/**", (route) =>
      route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ success: false, error: "Forbidden" }),
      }),
    );

    await page.goto("/presale");
    await expect(
      page.getByText(/connect your wallet/i).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("guard renders when /api/v1 returns 500", async ({ page }) => {
    await page.route("**/api/v1/**", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ success: false, error: "Internal error" }),
      }),
    );

    await page.goto("/admin");
    await expect(
      page.getByText(/connect your wallet/i).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("guard renders when the network is down (aborted requests)", async ({
    page,
  }) => {
    await page.route("**/api/v1/**", (route) => route.abort("connectionfailed"));

    await page.goto("/presale/dashboard");
    await expect(
      page.getByText(/connect your wallet/i).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("public /nft page does not crash when the API is down", async ({
    page,
  }) => {
    await page.route("**/api/v1/**", (route) => route.abort("connectionfailed"));

    await page.goto("/nft");
    // The page shell (header nav) must still render — no white-screen crash.
    await expect(page.getByRole("navigation").first()).toBeVisible({
      timeout: 15_000,
    });
  });
});

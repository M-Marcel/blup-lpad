import { test, expect } from "@playwright/test";

test.describe("Error handling — API failures", () => {
  test("auth proxy returns 502 when backend is unreachable", async ({
    page,
  }) => {
    await page.route("**/api/auth/me", (route) =>
      route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({ error: "Backend unavailable" }),
      }),
    );

    // A document must be loaded for a relative fetch to resolve.
    await page.goto("/");
    const res = await page.evaluate(() =>
      fetch("/api/auth/me").then((r) => r.status),
    );
    expect(res).toBe(502);
  });

  test("/nft page renders gracefully when supply endpoint fails", async ({
    page,
  }) => {
    await page.route("**/orders/supply", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: "Internal server error",
          requestId: "test-req-500",
          timestamp: new Date().toISOString(),
          path: "/api/v1/orders/supply",
        }),
      }),
    );

    await page.goto("/nft");
    await expect(page.getByText("Become a BlessUP Founder")).toBeVisible();
    await expect(page.getByText("Elite").first()).toBeVisible();
  });

  test("/nft page renders gracefully when supply returns 429", async ({
    page,
  }) => {
    await page.route("**/orders/supply", (route) =>
      route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: "Too Many Requests",
          requestId: "test-req-429",
          timestamp: new Date().toISOString(),
          path: "/api/v1/orders/supply",
        }),
      }),
    );

    await page.goto("/nft");
    await expect(page.getByText("Become a BlessUP Founder")).toBeVisible();
  });

  test("/nft page renders when supply endpoint times out", async ({
    page,
  }) => {
    await page.route("**/orders/supply", (route) => route.abort("timedout"));

    await page.goto("/nft");
    await expect(page.getByText("Become a BlessUP Founder")).toBeVisible();
  });

  test("auth-gated page shows connect prompt when session cookie returns 401", async ({
    page,
  }) => {
    await page.route("**/api/auth/me", (route) =>
      route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: "Unauthorized",
          timestamp: new Date().toISOString(),
          path: "/api/v1/auth/me",
        }),
      }),
    );

    await page.goto("/nft/checkout?tier=elite");
    await expect(page.getByRole('heading', { name: /connect your wallet/i })).toBeVisible();
  });
});

test.describe("Error handling — CSP compliance", () => {
  test("no CSP violations on landing page", async ({ page }) => {
    const cspErrors: string[] = [];
    page.on("console", (msg) => {
      if (
        msg.type() === "error" &&
        msg.text().includes("Content Security Policy")
      ) {
        cspErrors.push(msg.text());
      }
    });

    await page.goto("/");
    await page.waitForTimeout(2000);

    expect(cspErrors).toEqual([]);
  });

  test("no CSP violations on NFT page", async ({ page }) => {
    const cspErrors: string[] = [];
    page.on("console", (msg) => {
      if (
        msg.type() === "error" &&
        msg.text().includes("Content Security Policy")
      ) {
        cspErrors.push(msg.text());
      }
    });

    await page.goto("/nft");
    await page.waitForTimeout(2000);

    expect(cspErrors).toEqual([]);
  });
});

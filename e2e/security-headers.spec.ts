import { test, expect } from "@playwright/test";

test.describe("Security headers @staging", () => {
  test("CSP header present on page responses", async ({ page }) => {
    const response = await page.goto("/");
    expect(response).not.toBeNull();
    const csp = response!.headers()["content-security-policy"];
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src");
    expect(csp).toContain("connect-src");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  test("CSP connect-src includes WalletConnect and Alchemy domains", async ({
    page,
  }) => {
    const response = await page.goto("/");
    const csp = response!.headers()["content-security-policy"];
    expect(csp).toContain("walletconnect.com");
    expect(csp).toContain("alchemy.com");
    expect(csp).toContain("api.web3modal.com");
    expect(csp).toContain("api.web3modal.org");
  });

  test("CSP includes Stripe domains for payment flow", async ({ page }) => {
    const response = await page.goto("/");
    const csp = response!.headers()["content-security-policy"];
    expect(csp).toContain("https://js.stripe.com");
    expect(csp).toContain("https://api.stripe.com");
    expect(csp).toContain("frame-src 'self' https://js.stripe.com");
  });

  test("X-Frame-Options is DENY", async ({ page }) => {
    const response = await page.goto("/");
    expect(response!.headers()["x-frame-options"]).toBe("DENY");
  });

  test("X-Content-Type-Options is nosniff", async ({ page }) => {
    const response = await page.goto("/");
    expect(response!.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("Referrer-Policy is strict-origin-when-cross-origin", async ({
    page,
  }) => {
    const response = await page.goto("/");
    expect(response!.headers()["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  test("Permissions-Policy restricts camera, mic, and geolocation", async ({
    page,
  }) => {
    const response = await page.goto("/");
    const pp = response!.headers()["permissions-policy"];
    expect(pp).toContain("camera=()");
    expect(pp).toContain("microphone=()");
    expect(pp).toContain("geolocation=()");
  });
});

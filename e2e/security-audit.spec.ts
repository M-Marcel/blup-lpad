import { test, expect, type APIRequestContext } from "@playwright/test";
import { privateKeyToAccount } from "viem/accounts";

/**
 * Phase 5.5 — Frontend security audit.
 *
 * Most checks are backend-independent (security headers, proxy-traversal 404,
 * reflected-XSS non-execution, client-side token hygiene) and run against the
 * production build alone. SIWE-dependent checks (cookie Secure flag) skip
 * gracefully when the backend is unavailable, mirroring proxy-session.spec.ts.
 */

const WALLET_ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const WALLET_PRIVATE_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const account = privateKeyToAccount(WALLET_PRIVATE_KEY);

function setCookieHeaders(headersArray: { name: string; value: string }[]) {
  return headersArray
    .filter((h) => h.name.toLowerCase() === "set-cookie")
    .map((h) => h.value);
}

async function signIn(request: APIRequestContext) {
  const challengeRes = await request.post("/api/auth/challenge", {
    data: { address: WALLET_ADDRESS },
  });
  const challenge = await challengeRes.json();
  const signature = await account.signMessage({ message: challenge.data.message });
  return request.post("/api/auth/verify", {
    data: { message: challenge.data.message, signature },
  });
}

test.describe("Security headers (production build)", () => {
  test("home page ships CSP + hardening headers", async ({ page }) => {
    const res = await page.goto("/");
    expect(res).not.toBeNull();
    const headers = res!.headers();

    expect(headers["content-security-policy"]).toBeTruthy();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["x-frame-options"]?.toUpperCase()).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBeTruthy();
    expect(headers["permissions-policy"]).toBeTruthy();
  });
});

test.describe("Proxy path-traversal / allowlist", () => {
  test("auth proxy rejects non-allowlisted sub-paths (404, no backend reach)", async ({
    request,
  }) => {
    for (const badPath of ["admin", "orders", "founders", "internal"]) {
      const res = await request.get(`/api/auth/${badPath}`);
      expect(res.status()).toBe(404);
    }
  });

  test("browser never issues an off-origin API call", async ({ page, baseURL }) => {
    const offOrigin: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      const isApi = url.includes("/api/v1/") || url.includes("/api/auth/");
      if (isApi && !url.startsWith(baseURL ?? "")) offOrigin.push(url);
    });
    await page.goto("/nft");
    await page.waitForLoadState("networkidle");
    expect(offOrigin).toEqual([]);
  });
});

test.describe("Reflected XSS does not execute", () => {
  const xssRoutes = [
    "/nft?tier=%3Cscript%3Ealert(1)%3C%2Fscript%3E",
    "/nft/checkout/success/%3Cscript%3Ealert(1)%3C%2Fscript%3E",
    "/nft/checkout/processing/%22%3E%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E",
  ];

  for (const route of xssRoutes) {
    test(`no script executes for ${route}`, async ({ page }) => {
      let dialogFired = false;
      page.on("dialog", async (d) => {
        dialogFired = true;
        await d.dismiss();
      });
      // Mock the API so the page renders deterministically without a backend.
      await page.route("**/api/v1/**", (r) =>
        r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: {} }) }),
      );
      await page.goto(route);
      await page.waitForTimeout(800);
      expect(dialogFired).toBe(false);
      // The injected literal must not appear as a live <script> element.
      const injectedScripts = await page.locator("script", { hasText: "alert(1)" }).count();
      expect(injectedScripts).toBe(0);
    });
  }
});

test.describe("Client-side token hygiene", () => {
  test("no bearer/session token in localStorage, sessionStorage, or JS-readable cookies", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const dump = await page.evaluate(() => {
      const read = (s: Storage) =>
        Object.keys(s).map((k) => `${k}=${s.getItem(k) ?? ""}`).join("\n");
      return {
        local: read(window.localStorage),
        session: read(window.sessionStorage),
        cookie: document.cookie,
      };
    });

    const haystack = `${dump.local}\n${dump.session}\n${dump.cookie}`.toLowerCase();
    // The httpOnly actx_session cookie must not be JS-visible.
    expect(dump.cookie).not.toContain("actx_session");
    // No obvious bearer-token stash on the client.
    expect(haystack).not.toContain("bearer ");
    expect(haystack).not.toMatch(/"?authorization"?\s*[:=]/);
  });
});

test.describe("Cookie Secure flag (SIWE — skips if backend down)", () => {
  test.beforeAll(async ({ request }) => {
    try {
      const res = await request.get("/api/v1/health");
      if (!res.ok()) test.skip(true, "Backend not running — skipping SIWE cookie test");
    } catch {
      test.skip(true, "Backend not reachable — skipping SIWE cookie test");
    }
  });

  test("verify sets a Secure, HttpOnly, SameSite=Strict cookie on the production build", async ({
    request,
  }) => {
    const verifyRes = await signIn(request);
    expect([200, 201]).toContain(verifyRes.status());

    const cookie = setCookieHeaders(verifyRes.headersArray()).find((c) =>
      c.startsWith("actx_session="),
    );
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    // next start runs with NODE_ENV=production → Secure must be set.
    expect(cookie).toMatch(/Secure/i);
  });
});

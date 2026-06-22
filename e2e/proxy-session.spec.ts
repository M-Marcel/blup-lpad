import { test, expect, type APIRequestContext } from "@playwright/test";
import { privateKeyToAccount } from "viem/accounts";

/**
 * Phase 3 §3.1 — Proxy & session integrity (Surface A only).
 *
 * Drives the full SIWE flow at the HTTP level THROUGH the Next.js proxy
 * (/api/auth/[...path]) rather than against the backend directly, proving:
 *  - the Bearer token is stripped from the verify response body,
 *  - the actx_session cookie is httpOnly + SameSite=Strict,
 *  - the session round-trips via /api/auth/me and is revoked on sign-out,
 *  - browser pages never call the backend origin directly.
 *
 * Signing uses the well-known Hardhat test account #0 (public dev key).
 */
const WALLET_ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const WALLET_PRIVATE_KEY =
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

const account = privateKeyToAccount(WALLET_PRIVATE_KEY);

async function signIn(request: APIRequestContext) {
  const challengeRes = await request.post("/api/auth/challenge", {
    data: { address: WALLET_ADDRESS },
  });
  expect([200, 201]).toContain(challengeRes.status());
  const challenge = await challengeRes.json();
  expect(challenge.data.message).toBeDefined();

  const signature = await account.signMessage({
    message: challenge.data.message,
  });
  const verifyRes = await request.post("/api/auth/verify", {
    data: { message: challenge.data.message, signature },
  });
  return { challenge, verifyRes };
}

function setCookieHeaders(headersArray: { name: string; value: string }[]) {
  return headersArray
    .filter((h) => h.name.toLowerCase() === "set-cookie")
    .map((h) => h.value);
}

test.describe("Proxy & session integrity (SIWE through Vercel-style proxy)", () => {
  test.beforeAll(async ({ request }) => {
    try {
      const res = await request.get("/api/v1/health");
      if (!res.ok())
        test.skip(true, "Proxy/backend not running — skipping proxy-session tests");
    } catch {
      test.skip(true, "Proxy not reachable — skipping proxy-session tests");
    }
  });

  test("verify sets httpOnly SameSite=Strict cookie and strips token from body", async ({
    request,
  }) => {
    const { verifyRes } = await signIn(request);

    expect([200, 201]).toContain(verifyRes.status());

    // Token must NEVER reach the browser in the response body.
    const body = await verifyRes.json();
    expect(body.data?.token).toBeUndefined();
    expect(body.data?.address?.toLowerCase()).toBe(WALLET_ADDRESS.toLowerCase());

    // Cookie attributes asserted from the raw Set-Cookie header.
    const cookies = setCookieHeaders(verifyRes.headersArray());
    const sessionCookie = cookies.find((c) => c.startsWith("actx_session="));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toMatch(/HttpOnly/i);
    expect(sessionCookie).toMatch(/SameSite=Strict/i);
    expect(sessionCookie).toMatch(/Path=\//i);
    expect(sessionCookie).toMatch(/Max-Age=86400/i);
  });

  test("session restores via /api/auth/me after verify (cookie round-trip)", async ({
    request,
  }) => {
    await signIn(request);

    const meRes = await request.get("/api/auth/me");
    expect(meRes.status()).toBe(200);
    const me = await meRes.json();
    expect(me.data?.address?.toLowerCase()).toBe(WALLET_ADDRESS.toLowerCase());
  });

  test("sign-out clears cookie (Max-Age=0) and /api/auth/me returns 401", async ({
    request,
  }) => {
    await signIn(request);

    const logoutRes = await request.delete("/api/auth/session");
    expect([200, 204]).toContain(logoutRes.status());
    const cookies = setCookieHeaders(logoutRes.headersArray());
    const cleared = cookies.find((c) => c.startsWith("actx_session="));
    expect(cleared).toMatch(/Max-Age=0/i);

    const meRes = await request.get("/api/auth/me");
    expect(meRes.status()).toBe(401);
  });

  test("nonce is one-time use — replayed verify returns 401", async ({
    request,
  }) => {
    const challengeRes = await request.post("/api/auth/challenge", {
      data: { address: WALLET_ADDRESS },
    });
    const challenge = await challengeRes.json();
    const signature = await account.signMessage({
      message: challenge.data.message,
    });

    const first = await request.post("/api/auth/verify", {
      data: { message: challenge.data.message, signature },
    });
    expect([200, 201]).toContain(first.status());

    const replay = await request.post("/api/auth/verify", {
      data: { message: challenge.data.message, signature },
    });
    expect(replay.status()).toBe(401);
  });

  test("invalid signature returns 401 and sets no session cookie", async ({
    request,
  }) => {
    const challengeRes = await request.post("/api/auth/challenge", {
      data: { address: WALLET_ADDRESS },
    });
    const challenge = await challengeRes.json();

    const verifyRes = await request.post("/api/auth/verify", {
      data: { message: challenge.data.message, signature: `0x${"ab".repeat(65)}` },
    });
    expect(verifyRes.status()).toBe(401);
    const cookies = setCookieHeaders(verifyRes.headersArray());
    expect(cookies.find((c) => c.startsWith("actx_session="))).toBeUndefined();
  });

  test("browser pages only call the frontend origin — never the backend directly", async ({
    page,
    baseURL,
  }) => {
    const offOriginApiCalls: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      const isApiCall = url.includes("/api/v1/") || url.includes("/api/auth/");
      if (isApiCall && !url.startsWith(baseURL ?? "")) {
        offOriginApiCalls.push(url);
      }
    });

    await page.goto("/nft");
    await page.waitForLoadState("networkidle");

    expect(offOriginApiCalls).toEqual([]);
  });
});

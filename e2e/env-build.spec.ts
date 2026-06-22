import { test, expect } from "@playwright/test";

/**
 * Phase 3 §3.1 env assertions — build-time wiring.
 *
 * 1. The browser must reach the API via RELATIVE same-origin paths
 *    (api-client.ts uses `/api/v1${path}`); NEXT_PUBLIC_API_URL must never
 *    leak a cross-origin backend URL into client fetches.
 * 2. The founder-NFT gate must not silently run against the zero address —
 *    the contracts.ts:21 env-name mismatch (NEXT_PUBLIC_FOUNDER_NFT_ADDRESS
 *    vs NEXT_PUBLIC_GENESIS_NFT_ADDRESS) is fixed and the real Base Sepolia
 *    GenesisFounderNFT proxy address must be inlined in the build.
 */
// Default = the staging GenesisFounderNFT proxy; override when the build
// under test points at a different stack (e.g. the Phase 4 fresh deploy).
const FOUNDER_NFT_ADDRESS =
  process.env.E2E_FOUNDER_NFT_ADDRESS ??
  "0xcA63Db4eBFdB3C40C37F484003eF08BEEdEbccC6";

test.describe("Build-time env wiring", () => {
  test("supply fetch uses a relative same-origin /api/v1 path", async ({
    page,
    baseURL,
  }) => {
    const apiCalls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/v1/")) apiCalls.push(req.url());
    });

    await page.goto("/nft");
    await page.waitForLoadState("networkidle");

    expect(apiCalls.length).toBeGreaterThan(0);
    for (const url of apiCalls) {
      expect(url.startsWith(`${baseURL}/api/v1/`)).toBe(true);
    }
  });

  test("founder NFT address is inlined non-zero in the client build", async ({
    page,
  }) => {
    await page.goto("/presale");
    await page.waitForLoadState("networkidle");

    // The address is inlined into the client bundle at build time; search the
    // loaded scripts for it (case-insensitive — bundlers may lowercase hex).
    const found = await page.evaluate(async (addr) => {
      const scripts = Array.from(
        document.querySelectorAll<HTMLScriptElement>("script[src]"),
      ).map((s) => s.src);
      for (const src of scripts) {
        try {
          const res = await fetch(src);
          const text = await res.text();
          if (text.toLowerCase().includes(addr.toLowerCase())) return true;
        } catch {
          // cross-origin or fetch failure — skip this chunk
        }
      }
      return false;
    }, FOUNDER_NFT_ADDRESS);

    expect(
      found,
      "GenesisFounderNFT address missing from client build — founder gate would silently use the zero address (P1, contracts.ts:21 env mismatch)",
    ).toBe(true);
  });
});

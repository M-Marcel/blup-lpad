import { test, expect } from "@playwright/test";

/**
 * Phase 4 — UI-state verification after the cross-stack walkthrough
 * (e2e/phase4-walkthrough.driver.mjs).
 *
 * Asserts the rendered states that the walkthrough produced on the fresh
 * Base Sepolia stack: supply reflects the three real mints, presale stats
 * reflect both founder purchases and the triggered TGE, and the no-wallet
 * guards still hold on every gated route.
 *
 * Connected-wallet card states (founder badge, claim button) require a wallet
 * extension and are covered by the manual checklist in the Phase 4 report —
 * note the P1 finding: the frontend PROOF_OF_ACTION_ABI declares
 * isVerified(address), which exists on no deployed ProofOfAction contract, so
 * the /presale PoA gate cannot pass against a real PoA address.
 */
test.describe("Phase 4 — post-walkthrough UI states", () => {
  test.beforeAll(async ({ request }) => {
    try {
      const res = await request.get("/api/v1/health");
      if (!res.ok())
        test.skip(true, "Proxy/backend not running — skipping Phase 4 UI tests");
    } catch {
      test.skip(true, "Proxy not reachable — skipping Phase 4 UI tests");
    }
  });

  test("supply reflects the walkthrough mints (Elite x2 + Legend x1)", async ({
    page,
    request,
  }) => {
    const res = await request.get("/api/v1/orders/supply");
    expect(res.status()).toBe(200);
    const supply = (await res.json()).data as {
      minted: number;
      eliteMinted: number;
      legendMinted: number;
      totalCap: number;
    };

    // The driver minted exactly: founderElite (#1), regular (#2), founderLegend (#751).
    expect(supply.minted).toBeGreaterThanOrEqual(3);
    expect(supply.eliteMinted).toBeGreaterThanOrEqual(2);
    expect(supply.legendMinted).toBeGreaterThanOrEqual(1);

    await page.goto("/nft");
    await expect(
      page.getByText(`${supply.minted} / ${supply.totalCap}`).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("presale stats reflect both founder purchases and the TGE", async ({
    request,
  }) => {
    const res = await request.get("/api/v1/presale/stats");
    expect(res.status()).toBe(200);
    const stats = (await res.json()).data as {
      tgeTriggered: boolean;
      totalParticipants: number;
      totalUsdcRaised: string;
      poolRemaining: string;
      elitePurchases: number;
      legendPurchases: number;
    };

    expect(stats.tgeTriggered).toBe(true);
    expect(stats.totalParticipants).toBeGreaterThanOrEqual(2);
    expect(stats.elitePurchases).toBeGreaterThanOrEqual(1);
    expect(stats.legendPurchases).toBeGreaterThanOrEqual(1);
    // $700 + $500 spent at 6 decimals.
    expect(BigInt(stats.totalUsdcRaised)).toBeGreaterThanOrEqual(1_200_000_000n);
    // 20,000 ACTX sold from the 3M pool.
    expect(BigInt(stats.poolRemaining)).toBeLessThanOrEqual(
      2_980_000n * 10n ** 18n,
    );
  });

  test("gated routes still show no-wallet guards after the walkthrough", async ({
    page,
  }) => {
    for (const route of ["/presale", "/sprint", "/presale/dashboard", "/admin"]) {
      await page.goto(route);
      await expect(
        page
          .getByText(/connect|restricted|access|wallet/i)
          .first(),
      ).toBeVisible({ timeout: 15_000 });
    }
  });

  test("nft checkout success route renders for an unknown order id without crashing", async ({
    page,
  }) => {
    await page.goto("/nft/checkout/success/nonexistent-order-id");
    await expect(page.locator("body")).toBeVisible();
    const content = await page.content();
    expect(content).not.toContain("Application error");
  });
});

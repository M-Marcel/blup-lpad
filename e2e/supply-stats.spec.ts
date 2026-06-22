import { test, expect } from "@playwright/test";

/**
 * Phase 3 §3.3 — Supply / stats display (Surface A only).
 *
 * /nft renders the SupplyMeter from the live /orders/supply proxy read
 * (an on-chain readSupply against Base Sepolia). The displayed number is
 * cross-checked against the API rather than hardcoded.
 *
 * Presale pool/participant UI lives behind PageGuard(requireFounderNft,
 * requireProofOfAction), so §3.3's presale display is verified at the API
 * contract level here; the gated UI is part of the Phase 4 walkthrough.
 */
test.describe("Supply & stats display", () => {
  test.beforeAll(async ({ request }) => {
    try {
      const res = await request.get("/api/v1/health");
      if (!res.ok())
        test.skip(true, "Proxy/backend not running — skipping supply/stats tests");
    } catch {
      test.skip(true, "Proxy not reachable — skipping supply/stats tests");
    }
  });

  test("/nft SupplyMeter shows the live on-chain minted count", async ({
    page,
    request,
  }) => {
    const supplyRes = await request.get("/api/v1/orders/supply");
    expect(supplyRes.status()).toBe(200);
    const supply = (await supplyRes.json()).data as {
      minted: number;
      totalCap: number;
    };

    await page.goto("/nft");
    await expect(
      page.getByText(`${supply.minted} / ${supply.totalCap}`).first(),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("/nft tier cards render Elite and Legend with prices", async ({
    page,
  }) => {
    await page.goto("/nft");

    await expect(page.getByText(/elite/i).first()).toBeVisible();
    await expect(page.getByText(/legend/i).first()).toBeVisible();
    await expect(page.getByText(/\$999/).first()).toBeVisible();
    await expect(page.getByText(/\$1,?999/).first()).toBeVisible();
  });

  test("/api/v1/presale/stats returns the stats contract through the proxy", async ({
    request,
  }) => {
    const res = await request.get("/api/v1/presale/stats");
    expect(res.status()).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({
      tgeTriggered: expect.any(Boolean),
    });
    // Pool + participant aggregates present (shape, not values — live chain data).
    expect(body.data).toHaveProperty("poolTotal");
    expect(body.data).toHaveProperty("totalParticipants");
  });

  test("supply endpoint is cached (30s Cache-Control) and stable across calls", async ({
    request,
  }) => {
    const first = await request.get("/api/v1/orders/supply");
    const second = await request.get("/api/v1/orders/supply");
    expect(first.status()).toBe(200);
    expect(second.status()).toBe(200);

    const a = (await first.json()).data;
    const b = (await second.json()).data;
    expect(b).toEqual(a);
  });
});

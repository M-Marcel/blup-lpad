import { test, expect } from "@playwright/test";

/**
 * Phase 3 Surface B — live staging defect evidence @staging.
 *
 * These tests ASSERT THE KNOWN-BROKEN STAGING STATE as of 2026-06-04 so the
 * findings in PHASE3-RESULTS are mechanically reproducible:
 *  - P0: Render backend (blessup-cloud.onrender.com) is down — 404 everywhere.
 *  - P1: the deployed Vercel build predates the /api/v1 catch-all proxy
 *    (stale production deploy) — /api/v1/* returns a Next 404 HTML page while
 *    the older /api/auth proxy exists (502, backend down).
 *
 * When staging is repaired (Render restored + Vercel redeployed from main),
 * these tests are EXPECTED TO FAIL — at that point delete this spec and
 * re-run the full suite against staging.
 */
const RENDER_BACKEND = "https://blessup-cloud.onrender.com";

test.describe("Staging defect evidence @staging", () => {
  test.beforeAll(({}, testInfo) => {
    const baseURL = testInfo.project.use.baseURL ?? "";
    test.skip(
      !baseURL.includes("vercel.app"),
      "Evidence capture only runs against the live Vercel staging URL",
    );
  });

  test("frontend landing page is up (200)", async ({ request, baseURL }) => {
    const res = await request.get(`${baseURL}/`);
    expect(res.status()).toBe(200);
  });

  test("P0 evidence: Render backend returns 404 on /health (service down)", async ({
    request,
  }, testInfo) => {
    const res = await request.get(`${RENDER_BACKEND}/api/v1/health`);
    testInfo.annotations.push({
      type: "finding",
      description: `P0 — Render staging backend down: GET ${RENDER_BACKEND}/api/v1/health → ${res.status()}`,
    });
    expect(res.status()).toBe(404);
  });

  test("auth proxy exists on the deployed build (502 — backend down, route present)", async ({
    request,
    baseURL,
  }, testInfo) => {
    const res = await request.post(`${baseURL}/api/auth/challenge`, {
      data: { address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266" },
    });
    testInfo.annotations.push({
      type: "finding",
      description: `auth proxy deployed: POST /api/auth/challenge → ${res.status()} (5xx = route exists, upstream down)`,
    });
    expect(res.status()).toBeGreaterThanOrEqual(500);
  });

  test("P1 evidence: /api/v1 catch-all proxy missing from deployed build (Next 404 HTML)", async ({
    request,
    baseURL,
  }, testInfo) => {
    const res = await request.get(`${baseURL}/api/v1/orders/supply`);
    const contentType = res.headers()["content-type"] ?? "";
    testInfo.annotations.push({
      type: "finding",
      description:
        `P1 — stale production deploy: GET /api/v1/orders/supply → ${res.status()} ` +
        `(${contentType}); the v1 proxy merged at b18857e was never deployed. Fix: redeploy main on Vercel.`,
    });
    expect(res.status()).toBe(404);
    expect(contentType).toContain("text/html");
  });
});

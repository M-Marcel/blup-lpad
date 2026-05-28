import { test, expect } from "@playwright/test";

const BACKEND_URL =
  process.env.BACKEND_URL ?? "http://localhost:3001/api/v1";

test.describe("Backend API integration", () => {
  test.beforeAll(async ({ request }) => {
    try {
      const res = await request.get(`${BACKEND_URL}/health`);
      if (!res.ok()) test.skip(true, "Backend not running — skipping integration tests");
    } catch {
      test.skip(true, "Backend not reachable — skipping integration tests");
    }
  });

  test("GET /health returns 200 with status ok", async ({ request }) => {
    const res = await request.get(`${BACKEND_URL}/health`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.info).toBeDefined();
  });

  test("GET /orders/supply returns valid supply data", async ({ request }) => {
    const res = await request.get(`${BACKEND_URL}/orders/supply`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({
      minted: expect.any(Number),
      max: expect.any(Number),
      remaining: expect.any(Number),
      eliteMinted: expect.any(Number),
      legendMinted: expect.any(Number),
    });
  });

  test("POST /auth/challenge returns nonce for valid wallet", async ({
    request,
  }) => {
    const res = await request.post(`${BACKEND_URL}/auth/challenge`, {
      data: { address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266" },
    });
    expect([200, 201]).toContain(res.status());
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.nonce).toBeDefined();
    expect(typeof body.data.nonce).toBe("string");
  });

  test("GET /auth/me without token returns 401", async ({ request }) => {
    const res = await request.get(`${BACKEND_URL}/auth/me`);
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toBeDefined();
    expect(body.timestamp).toBeDefined();
    expect(body.path).toContain("/auth/me");
  });

  test("GET /auth/me with invalid token returns 401", async ({ request }) => {
    const res = await request.get(`${BACKEND_URL}/auth/me`, {
      headers: { Authorization: "Bearer invalid-token-12345" },
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  test("error responses include standard error envelope", async ({ request }) => {
    const res = await request.get(`${BACKEND_URL}/auth/me`);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toBeDefined();
  });

  test("CORS headers present for allowed origin", async ({ request }) => {
    const res = await request.get(`${BACKEND_URL}/health`, {
      headers: { Origin: "http://localhost:3000" },
    });
    const corsHeader = res.headers()["access-control-allow-origin"];
    expect(corsHeader).toBe("http://localhost:3000");
    expect(res.headers()["access-control-allow-credentials"]).toBe("true");
  });

  test("POST /auth/challenge rejects invalid address", async ({ request }) => {
    const res = await request.post(`${BACKEND_URL}/auth/challenge`, {
      data: { address: "not-an-address" },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
  });
});

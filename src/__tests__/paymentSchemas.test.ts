// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import {
  mintResponseSchema,
  stripeIntentSchema,
  nowPaymentsCurrenciesSchema,
  nowPaymentsCreateSchema,
  nowPaymentsStatusSchema,
} from "@/lib/schemas";

describe("mintResponseSchema", () => {
  it("validates correct shape", () => {
    const result = mintResponseSchema.safeParse({
      orderId: "order-1",
      tokenId: 42,
      txHash: "0xabc123",
      status: "minted",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing tokenId", () => {
    const result = mintResponseSchema.safeParse({
      orderId: "order-1",
      txHash: "0xabc",
      status: "minted",
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-numeric tokenId", () => {
    const result = mintResponseSchema.safeParse({
      orderId: "order-1",
      tokenId: "42",
      txHash: "0xabc",
      status: "minted",
    });
    expect(result.success).toBe(false);
  });
});

describe("stripeIntentSchema", () => {
  it("validates correct shape", () => {
    const result = stripeIntentSchema.safeParse({
      orderId: "order-1",
      clientSecret: "pi_test_secret_abc",
      amountUsd: 999,
      tier: "elite",
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing clientSecret", () => {
    const result = stripeIntentSchema.safeParse({
      orderId: "order-1",
      amountUsd: 999,
      tier: "elite",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid tier value", () => {
    const result = stripeIntentSchema.safeParse({
      orderId: "order-1",
      clientSecret: "pi_test",
      amountUsd: 999,
      tier: "platinum",
    });
    expect(result.success).toBe(false);
  });
});

describe("nowPaymentsCurrenciesSchema", () => {
  it("validates correct shape", () => {
    const result = nowPaymentsCurrenciesSchema.safeParse({
      currencies: ["btc", "eth", "usdc"],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.currencies).toHaveLength(3);
    }
  });

  it("validates empty currencies array", () => {
    const result = nowPaymentsCurrenciesSchema.safeParse({
      currencies: [],
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing currencies field", () => {
    const result = nowPaymentsCurrenciesSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe("nowPaymentsCreateSchema", () => {
  it("validates correct shape", () => {
    const result = nowPaymentsCreateSchema.safeParse({
      orderId: "order-1",
      payAddress: "3J98t1WpEZ73CNmYviecrnyiWrnqRhWNLy",
      payAmount: "0.05433123",
      payCurrency: "btc",
      payExpiresAt: 1716300000000,
      externalRef: "np-12345",
      amountUsd: 999,
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing payAddress", () => {
    const result = nowPaymentsCreateSchema.safeParse({
      orderId: "order-1",
      payAmount: "0.05",
      payCurrency: "btc",
      payExpiresAt: 1716300000000,
      externalRef: "np-12345",
      amountUsd: 999,
    });
    expect(result.success).toBe(false);
  });

  it("rejects non-string payAmount", () => {
    const result = nowPaymentsCreateSchema.safeParse({
      orderId: "order-1",
      payAddress: "addr",
      payAmount: 0.05,
      payCurrency: "btc",
      payExpiresAt: 1716300000000,
      externalRef: "np-12345",
      amountUsd: 999,
    });
    expect(result.success).toBe(false);
  });
});

describe("nowPaymentsStatusSchema", () => {
  it("validates with all fields present", () => {
    const result = nowPaymentsStatusSchema.safeParse({
      orderId: "order-1",
      amountUsd: 999,
      tier: "legend",
      payAddress: "0xabc",
      payAmount: "500.00",
      payCurrency: "usdc",
      payExpiresAt: 1716300000000,
      externalRef: "np-12345",
    });
    expect(result.success).toBe(true);
  });

  it("validates with nullable fields as null", () => {
    const result = nowPaymentsStatusSchema.safeParse({
      orderId: "order-1",
      amountUsd: 999,
      tier: "elite",
      payAddress: null,
      payAmount: null,
      payCurrency: null,
      payExpiresAt: null,
      externalRef: null,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.payAddress).toBeNull();
    }
  });

  it("rejects invalid tier", () => {
    const result = nowPaymentsStatusSchema.safeParse({
      orderId: "order-1",
      amountUsd: 999,
      tier: "premium",
      payAddress: null,
      payAmount: null,
      payCurrency: null,
      payExpiresAt: null,
      externalRef: null,
    });
    expect(result.success).toBe(false);
  });

  it("strips unknown fields", () => {
    const result = nowPaymentsStatusSchema.safeParse({
      orderId: "order-1",
      amountUsd: 999,
      tier: "elite",
      payAddress: null,
      payAmount: null,
      payCurrency: null,
      payExpiresAt: null,
      externalRef: null,
      unknownField: "extra",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect("unknownField" in result.data).toBe(false);
    }
  });
});

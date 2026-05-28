// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { foundersPaginatedSchema } from "@/lib/schemas";

const mockApiGet = vi.fn();

vi.mock("@/lib/api-client", () => ({
  apiGet: (...args: unknown[]) => mockApiGet(...args),
}));

const baseFounder = {
  id: "f1",
  walletAddress: "0xABC123",
  tier: 1,
  kycStatus: "approved",
  sprintCompleted: true,
  registeredOnChain: true,
  sprintMarkedOnChain: false,
  tokensPurchased: "1000",
  usdcSpent: "500",
  createdAt: "2026-01-01T00:00:00Z",
};

const paginatedResponse = {
  data: [baseFounder],
  meta: { total: 1, page: 1, limit: 25, totalPages: 1 },
};

describe("FounderTable response parsing", () => {
  beforeEach(() => {
    mockApiGet.mockReset();
  });

  it("foundersPaginatedSchema validates correct backend shape", () => {
    const result = foundersPaginatedSchema.safeParse(paginatedResponse);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.data).toHaveLength(1);
      expect(result.data.meta.totalPages).toBe(1);
      expect(result.data.data[0].walletAddress).toBe("0xABC123");
    }
  });

  it("foundersPaginatedSchema rejects missing meta", () => {
    const result = foundersPaginatedSchema.safeParse({
      data: [baseFounder],
    });
    expect(result.success).toBe(false);
  });

  it("foundersPaginatedSchema rejects invalid founder fields", () => {
    const result = foundersPaginatedSchema.safeParse({
      data: [{ ...baseFounder, tier: "elite" }],
      meta: paginatedResponse.meta,
    });
    expect(result.success).toBe(false);
  });

  it("foundersPaginatedSchema handles nullable tokensPurchased/usdcSpent", () => {
    const result = foundersPaginatedSchema.safeParse({
      data: [{ ...baseFounder, tokensPurchased: null, usdcSpent: null }],
      meta: paginatedResponse.meta,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.data[0].tokensPurchased).toBeNull();
    }
  });

  it("foundersPaginatedSchema strips unknown fields", () => {
    const result = foundersPaginatedSchema.safeParse({
      data: [{ ...baseFounder, unknownField: "extra" }],
      meta: { ...paginatedResponse.meta, unknownMeta: true },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect("unknownField" in result.data.data[0]).toBe(false);
    }
  });

  it("tier filter maps strings to numeric values", () => {
    const TIER_FILTER_MAP: Record<string, string | undefined> = {
      all: undefined,
      elite: "1",
      legend: "2",
      none: "0",
    };

    expect(TIER_FILTER_MAP["elite"]).toBe("1");
    expect(TIER_FILTER_MAP["legend"]).toBe("2");
    expect(TIER_FILTER_MAP["none"]).toBe("0");
    expect(TIER_FILTER_MAP["all"]).toBeUndefined();
  });

  it("foundersPaginatedSchema validates multi-page result", () => {
    const result = foundersPaginatedSchema.safeParse({
      data: Array.from({ length: 25 }, (_, i) => ({
        ...baseFounder,
        id: `f${i}`,
        walletAddress: `0x${i.toString(16).padStart(40, "0")}`,
      })),
      meta: { total: 50, page: 1, limit: 25, totalPages: 2 },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.data).toHaveLength(25);
      expect(result.data.meta.totalPages).toBe(2);
    }
  });
});

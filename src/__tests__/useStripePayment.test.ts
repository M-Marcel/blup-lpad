// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useStripePayment } from "@/hooks/useStripePayment";
import type { StripeIntentResponse } from "@/types/nft";

const mockApiGet = vi.fn();

vi.mock("@/lib/api-client", () => ({
  apiGet: (...args: unknown[]) => mockApiGet(...args),
}));

const baseIntent: StripeIntentResponse = {
  orderId: "order-1",
  clientSecret: "pi_test_secret_abc123",
  amountUsd: 999,
  tier: "elite",
};

describe("useStripePayment", () => {
  beforeEach(() => {
    mockApiGet.mockReset();
  });

  it("fetchClientSecret: returns client secret on success", async () => {
    mockApiGet.mockResolvedValue({ success: true, data: baseIntent });

    const { result } = renderHook(() => useStripePayment());

    let secret: string | null = null;
    await act(async () => {
      secret = await result.current.fetchClientSecret("order-1");
    });

    expect(mockApiGet).toHaveBeenCalledWith(
      "/payments/stripe/intent/order-1",
      expect.anything(),
    );
    expect(secret).toBe("pi_test_secret_abc123");
    expect(result.current.clientSecret).toBe("pi_test_secret_abc123");
    expect(result.current.error).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it("fetchClientSecret: returns null and sets error on failure", async () => {
    mockApiGet.mockResolvedValue({
      success: false,
      error: "Order not found",
    });

    const { result } = renderHook(() => useStripePayment());

    let secret: string | null = null;
    await act(async () => {
      secret = await result.current.fetchClientSecret("order-999");
    });

    expect(secret).toBeNull();
    expect(result.current.clientSecret).toBeNull();
    expect(result.current.error).toBe("Order not found");
    expect(result.current.isLoading).toBe(false);
  });

  it("fetchClientSecret: sets isLoading during request", async () => {
    let resolve: (v: unknown) => void;
    mockApiGet.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );

    const { result } = renderHook(() => useStripePayment());

    let promise: Promise<string | null>;
    act(() => {
      promise = result.current.fetchClientSecret("order-1");
    });

    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      resolve!({ success: true, data: baseIntent });
      await promise!;
    });

    expect(result.current.isLoading).toBe(false);
  });

  it("fetchClientSecret: clears previous error on new request", async () => {
    mockApiGet
      .mockResolvedValueOnce({ success: false, error: "First error" })
      .mockResolvedValueOnce({ success: true, data: baseIntent });

    const { result } = renderHook(() => useStripePayment());

    await act(async () => {
      await result.current.fetchClientSecret("order-1");
    });

    expect(result.current.error).toBe("First error");

    await act(async () => {
      await result.current.fetchClientSecret("order-2");
    });

    expect(result.current.error).toBeNull();
    expect(result.current.clientSecret).toBe("pi_test_secret_abc123");
  });

  it("fetchClientSecret: handles 409 conflict (not a Stripe order)", async () => {
    mockApiGet.mockResolvedValue({
      success: false,
      error: "Order is not a Stripe order",
    });

    const { result } = renderHook(() => useStripePayment());

    await act(async () => {
      await result.current.fetchClientSecret("order-1");
    });

    expect(result.current.error).toBe("Order is not a Stripe order");
  });
});

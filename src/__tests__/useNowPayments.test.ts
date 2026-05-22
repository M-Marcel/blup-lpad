// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useNowPayments } from "@/hooks/useNowPayments";
import type {
  NowPaymentsCreateResponse,
  NowPaymentsStatusResponse,
} from "@/types/nft";

const mockApiGet = vi.fn();
const mockApiPost = vi.fn();

vi.mock("@/lib/api-client", () => ({
  apiGet: (...args: unknown[]) => mockApiGet(...args),
  apiPost: (...args: unknown[]) => mockApiPost(...args),
}));

const currenciesData = { currencies: ["btc", "eth", "usdc", "usdt"] };

const createPaymentData: NowPaymentsCreateResponse = {
  orderId: "order-1",
  payAddress: "3J98t1WpEZ73CNmYviecrnyiWrnqRhWNLy",
  payAmount: "0.05433123",
  payCurrency: "btc",
  payExpiresAt: Date.now() + 1200000,
  externalRef: "np-12345",
  amountUsd: 999,
};

const paymentStatusData: NowPaymentsStatusResponse = {
  orderId: "order-1",
  amountUsd: 999,
  tier: "elite",
  payAddress: "3J98t1WpEZ73CNmYviecrnyiWrnqRhWNLy",
  payAmount: "0.05433123",
  payCurrency: "btc",
  payExpiresAt: Date.now() + 1200000,
  externalRef: "np-12345",
};

const flushMicrotasks = () => act(() => Promise.resolve());

describe("useNowPayments", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockApiGet.mockReset();
    mockApiPost.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("fetchCurrencies: returns currency list on success", async () => {
    mockApiGet.mockResolvedValue({ success: true, data: currenciesData });

    const { result } = renderHook(() => useNowPayments());

    await act(async () => {
      await result.current.fetchCurrencies();
    });

    expect(mockApiGet).toHaveBeenCalledWith(
      "/payments/nowpayments/currencies",
      expect.anything(),
    );
    expect(result.current.currencies).toEqual([
      "btc",
      "eth",
      "usdc",
      "usdt",
    ]);
    expect(result.current.isCurrenciesLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("fetchCurrencies: sets error on failure", async () => {
    mockApiGet.mockResolvedValue({
      success: false,
      error: "Service unavailable",
    });

    const { result } = renderHook(() => useNowPayments());

    await act(async () => {
      await result.current.fetchCurrencies();
    });

    expect(result.current.currencies).toEqual([]);
    expect(result.current.error).toBe("Service unavailable");
  });

  it("createPayment: returns payment data on success", async () => {
    mockApiPost.mockResolvedValue({
      success: true,
      data: createPaymentData,
    });

    const { result } = renderHook(() => useNowPayments());

    let payment: NowPaymentsCreateResponse | null = null;
    await act(async () => {
      payment = await result.current.createPayment("order-1", "btc");
    });

    expect(mockApiPost).toHaveBeenCalledWith(
      "/payments/nowpayments/create-payment/order-1",
      { payCurrency: "btc" },
      expect.anything(),
    );
    expect(payment).toEqual(createPaymentData);
    expect(result.current.payment).toEqual(createPaymentData);
    expect(result.current.isCreating).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("createPayment: returns null and sets error on failure", async () => {
    mockApiPost.mockResolvedValue({
      success: false,
      error: "Order is not in pending status",
    });

    const { result } = renderHook(() => useNowPayments());

    let payment: NowPaymentsCreateResponse | null = null;
    await act(async () => {
      payment = await result.current.createPayment("order-1", "btc");
    });

    expect(payment).toBeNull();
    expect(result.current.payment).toBeNull();
    expect(result.current.error).toBe("Order is not in pending status");
  });

  it("startStatusPolling: polls at 5s intervals", async () => {
    mockApiGet.mockResolvedValue({
      success: true,
      data: paymentStatusData,
    });

    const { result } = renderHook(() => useNowPayments());

    act(() => {
      result.current.startStatusPolling("order-1");
    });

    await flushMicrotasks();

    expect(mockApiGet).toHaveBeenCalledTimes(1);
    expect(mockApiGet).toHaveBeenCalledWith(
      "/payments/nowpayments/payment/order-1",
      expect.anything(),
    );
    expect(result.current.isPolling).toBe(true);
    expect(result.current.paymentStatus).toEqual(paymentStatusData);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    await flushMicrotasks();

    expect(mockApiGet).toHaveBeenCalledTimes(2);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    await flushMicrotasks();

    expect(mockApiGet).toHaveBeenCalledTimes(3);
  });

  it("stopStatusPolling: clears interval", async () => {
    mockApiGet.mockResolvedValue({
      success: true,
      data: paymentStatusData,
    });

    const { result } = renderHook(() => useNowPayments());

    act(() => {
      result.current.startStatusPolling("order-1");
    });
    await flushMicrotasks();

    expect(result.current.isPolling).toBe(true);

    act(() => {
      result.current.stopStatusPolling();
    });

    expect(result.current.isPolling).toBe(false);

    mockApiGet.mockClear();

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    await flushMicrotasks();

    expect(mockApiGet).not.toHaveBeenCalled();
  });

  it("cleanup on unmount clears polling interval", async () => {
    mockApiGet.mockResolvedValue({
      success: true,
      data: paymentStatusData,
    });

    const { result, unmount } = renderHook(() => useNowPayments());

    act(() => {
      result.current.startStatusPolling("order-1");
    });
    await flushMicrotasks();

    mockApiGet.mockClear();
    unmount();

    act(() => {
      vi.advanceTimersByTime(10000);
    });
    await flushMicrotasks();

    expect(mockApiGet).not.toHaveBeenCalled();
  });

  it("startStatusPolling: sets error on failure", async () => {
    mockApiGet.mockResolvedValue({
      success: false,
      error: "Order not found",
    });

    const { result } = renderHook(() => useNowPayments());

    act(() => {
      result.current.startStatusPolling("order-999");
    });
    await flushMicrotasks();

    expect(result.current.error).toBe("Order not found");
  });
});

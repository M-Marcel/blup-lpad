// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, type Mock } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useSiweAuth } from "@/hooks/useSiweAuth";

/* ------------------------------------------------------------------ */
/*  Mocks                                                              */
/* ------------------------------------------------------------------ */

const mockSignMessageAsync = vi.fn();
let mockAddress: string | undefined = "0xABCabc1234567890abcdef1234567890ABCDEF00";
let mockIsConnected = true;

vi.mock("wagmi", () => ({
  useAccount: () => ({ address: mockAddress, isConnected: mockIsConnected }),
  useSignMessage: () => ({ signMessageAsync: mockSignMessageAsync }),
}));

const mockApiPost = vi.fn();
const mockApiGet = vi.fn();
const mockApiDelete = vi.fn();


vi.mock("@/lib/api-client", () => ({
  apiPost: (...args: unknown[]) => mockApiPost(...args),
  apiGet: (...args: unknown[]) => mockApiGet(...args),
  apiDelete: (...args: unknown[]) => mockApiDelete(...args),
  setSessionToken: vi.fn(),
  clearSessionToken: vi.fn(),
}));

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function resetMocks() {
  mockAddress = "0xABCabc1234567890abcdef1234567890ABCDEF00";
  mockIsConnected = true;
  mockSignMessageAsync.mockReset();
  mockApiPost.mockReset();
  mockApiGet.mockReset();
  mockApiDelete.mockReset();

  mockApiGet.mockResolvedValue({ success: false, error: "not authenticated" });
  mockApiDelete.mockResolvedValue({ success: true, data: {} });
}

/* ------------------------------------------------------------------ */
/*  Tests                                                              */
/* ------------------------------------------------------------------ */

describe("useSiweAuth", () => {
  beforeEach(() => {
    resetMocks();
  });

  it("initially not authenticated", async () => {
    const { result } = renderHook(() => useSiweAuth());

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(false);
    });
    expect(result.current.isSigningIn).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("signIn flow: challenge → sign → verify → authenticated", async () => {
    mockApiPost
      .mockResolvedValueOnce({
        success: true,
        data: { message: "Sign this message", nonce: "abc123" },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { address: mockAddress, token: "session-token-123" },
      });

    mockSignMessageAsync.mockResolvedValue("0xSIGNATURE");

    const { result } = renderHook(() => useSiweAuth());

    await act(async () => {
      await result.current.signIn();
    });

    expect(mockApiPost).toHaveBeenCalledWith("/api/auth/challenge", {
      address: mockAddress,
    });
    expect(mockSignMessageAsync).toHaveBeenCalledWith({
      message: "Sign this message",
    });
    expect(mockApiPost).toHaveBeenCalledWith("/api/auth/verify", {
      message: "Sign this message",
      signature: "0xSIGNATURE",
    });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it("signIn handles user rejection → sets error 'Sign-in cancelled'", async () => {
    mockApiPost.mockResolvedValueOnce({
      success: true,
      data: { message: "Sign this message", nonce: "abc123" },
    });

    mockSignMessageAsync.mockRejectedValue(new Error("User rejected the request"));

    const { result } = renderHook(() => useSiweAuth());

    await act(async () => {
      await result.current.signIn();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.error).toBe("Sign-in cancelled");
  });

  it("signIn handles server error → sets error message", async () => {
    mockApiPost.mockResolvedValueOnce({
      success: false,
      error: "Internal server error",
    });

    const { result } = renderHook(() => useSiweAuth());

    await act(async () => {
      await result.current.signIn();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.error).toBe("Internal server error");
  });

  it("signOut calls DELETE /api/auth/session and sets isAuthenticated false", async () => {
    mockApiPost
      .mockResolvedValueOnce({
        success: true,
        data: { message: "msg", nonce: "n" },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { address: mockAddress, token: "tok" },
      });
    mockSignMessageAsync.mockResolvedValue("0xSIG");

    const { result } = renderHook(() => useSiweAuth());

    await act(async () => {
      await result.current.signIn();
    });
    expect(result.current.isAuthenticated).toBe(true);

    await act(async () => {
      await result.current.signOut();
    });

    expect(mockApiDelete).toHaveBeenCalledWith("/api/auth/session");
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("when wallet address changes, auto-signs out", async () => {
    mockApiPost
      .mockResolvedValueOnce({
        success: true,
        data: { message: "msg", nonce: "n" },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { address: mockAddress, token: "tok" },
      });
    mockSignMessageAsync.mockResolvedValue("0xSIG");

    const { result, rerender } = renderHook(() => useSiweAuth());

    await act(async () => {
      await result.current.signIn();
    });
    expect(result.current.isAuthenticated).toBe(true);

    mockApiDelete.mockClear();

    mockAddress = "0x1111111111111111111111111111111111111111";

    await act(async () => {
      rerender();
    });

    await waitFor(() => {
      expect(mockApiDelete).toHaveBeenCalledWith("/api/auth/session");
    });

    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(false);
    });
  });

  it("when disconnected, auto-signs out", async () => {
    mockApiPost
      .mockResolvedValueOnce({
        success: true,
        data: { message: "msg", nonce: "n" },
      })
      .mockResolvedValueOnce({
        success: true,
        data: { address: mockAddress, token: "tok" },
      });
    mockSignMessageAsync.mockResolvedValue("0xSIG");

    const { result, rerender } = renderHook(() => useSiweAuth());

    await act(async () => {
      await result.current.signIn();
    });
    expect(result.current.isAuthenticated).toBe(true);

    mockApiDelete.mockClear();

    mockIsConnected = false;

    await act(async () => {
      rerender();
    });

    await waitFor(() => {
      expect(mockApiDelete).toHaveBeenCalledWith("/api/auth/session");
    });

    expect(result.current.isAuthenticated).toBe(false);
  });

  it("isAuthenticated is false when not connected even if server says authenticated", async () => {
    mockIsConnected = false;
    mockApiGet.mockResolvedValue({ success: true, data: { address: mockAddress } });

    const { result } = renderHook(() => useSiweAuth());

    await waitFor(() => {
      // The hook returns isAuthenticated && isConnected
      expect(result.current.isAuthenticated).toBe(false);
    });
  });
});

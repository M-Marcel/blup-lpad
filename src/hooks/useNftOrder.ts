"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { apiGet, apiPost } from "@/lib/api-client";
import { orderResponseSchema, mintResponseSchema } from "@/lib/schemas";
import { useAppStore } from "@/store/useAppStore";
import type {
  OrderResponse,
  CreateOrderInput,
  MintResponse,
  OrderStatus,
} from "@/types/nft";

const POLL_INTERVAL_MS = 2_500;

const TERMINAL_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "minted",
  "failed",
  "refunded",
]);

export interface UseNftOrderResult {
  readonly order: OrderResponse | null;
  readonly isCreating: boolean;
  readonly isMinting: boolean;
  readonly isPolling: boolean;
  readonly error: string | null;
  readonly createOrder: (input: CreateOrderInput) => Promise<string | null>;
  readonly fetchOrder: (orderId: string) => Promise<void>;
  readonly triggerMint: (orderId: string) => Promise<MintResponse | null>;
  readonly triggerUpgrade: (orderId: string) => Promise<MintResponse | null>;
  readonly startPolling: (orderId: string) => void;
  readonly stopPolling: () => void;
}

export function useNftOrder(): UseNftOrderResult {
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isMinting, setIsMinting] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const setNftOrder = useAppStore((s) => s.setNftOrder);

  const syncStore = useCallback(
    (o: OrderResponse) => {
      setNftOrder({ currentOrderId: o.id, orderStatus: o.status });
    },
    [setNftOrder],
  );

  const fetchOrder = useCallback(
    async (orderId: string) => {
      const result = await apiGet<OrderResponse>(`/orders/${orderId}`, orderResponseSchema);

      if (!result.success) {
        setError(result.error);
        return;
      }

      setOrder(result.data);
      setError(null);
      syncStore(result.data);
    },
    [syncStore],
  );

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsPolling(false);
  }, []);

  const startPolling = useCallback(
    (orderId: string) => {
      stopPolling();
      setIsPolling(true);

      const poll = async () => {
        const result = await apiGet<OrderResponse>(`/orders/${orderId}`, orderResponseSchema);

        if (!result.success) {
          setError(result.error);
          return;
        }

        setOrder(result.data);
        setError(null);
        syncStore(result.data);

        if (TERMINAL_STATUSES.has(result.data.status)) {
          stopPolling();
        }
      };

      poll();
      intervalRef.current = setInterval(poll, POLL_INTERVAL_MS);
    },
    [stopPolling, syncStore],
  );

  const createOrder = useCallback(
    async (input: CreateOrderInput): Promise<string | null> => {
      setIsCreating(true);
      setError(null);

      const result = await apiPost<OrderResponse>("/orders", input, orderResponseSchema);

      setIsCreating(false);

      if (!result.success) {
        setError(result.error);
        return null;
      }

      setOrder(result.data);
      syncStore(result.data);
      return result.data.id;
    },
    [syncStore],
  );

  const triggerMint = useCallback(
    async (orderId: string): Promise<MintResponse | null> => {
      setIsMinting(true);
      setError(null);

      const result = await apiPost<MintResponse>(
        `/orders/${orderId}/mint`,
        undefined,
        mintResponseSchema,
      );

      setIsMinting(false);

      if (!result.success) {
        setError(result.error);
        return null;
      }

      return result.data;
    },
    [],
  );

  const triggerUpgrade = useCallback(
    async (orderId: string): Promise<MintResponse | null> => {
      setIsMinting(true);
      setError(null);

      const result = await apiPost<MintResponse>(
        `/orders/${orderId}/upgrade`,
        undefined,
        mintResponseSchema,
      );

      setIsMinting(false);

      if (!result.success) {
        setError(result.error);
        return null;
      }

      return result.data;
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return {
    order,
    isCreating,
    isMinting,
    isPolling,
    error,
    createOrder,
    fetchOrder,
    triggerMint,
    triggerUpgrade,
    startPolling,
    stopPolling,
  };
}

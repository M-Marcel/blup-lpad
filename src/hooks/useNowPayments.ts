"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { apiGet, apiPost } from "@/lib/api-client";
import {
  nowPaymentsCurrenciesSchema,
  nowPaymentsCreateSchema,
  nowPaymentsStatusSchema,
} from "@/lib/schemas";
import type {
  NowPaymentsCurrenciesResponse,
  NowPaymentsCreateResponse,
  NowPaymentsStatusResponse,
} from "@/types/nft";

const STATUS_POLL_INTERVAL_MS = 5_000;

export interface UseNowPaymentsResult {
  readonly currencies: readonly string[];
  readonly isCurrenciesLoading: boolean;
  readonly payment: NowPaymentsCreateResponse | null;
  readonly isCreating: boolean;
  readonly paymentStatus: NowPaymentsStatusResponse | null;
  readonly isPolling: boolean;
  readonly error: string | null;
  readonly fetchCurrencies: () => Promise<void>;
  readonly createPayment: (
    orderId: string,
    payCurrency: string,
  ) => Promise<NowPaymentsCreateResponse | null>;
  readonly startStatusPolling: (orderId: string) => void;
  readonly stopStatusPolling: () => void;
}

export function useNowPayments(): UseNowPaymentsResult {
  const [currencies, setCurrencies] = useState<readonly string[]>([]);
  const [isCurrenciesLoading, setIsCurrenciesLoading] = useState(false);
  const [payment, setPayment] = useState<NowPaymentsCreateResponse | null>(
    null,
  );
  const [isCreating, setIsCreating] = useState(false);
  const [paymentStatus, setPaymentStatus] =
    useState<NowPaymentsStatusResponse | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchCurrencies = useCallback(async () => {
    setIsCurrenciesLoading(true);
    setError(null);

    const result = await apiGet<NowPaymentsCurrenciesResponse>(
      "/payments/nowpayments/currencies",
      nowPaymentsCurrenciesSchema,
    );

    setIsCurrenciesLoading(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    setCurrencies(result.data.currencies);
  }, []);

  const createPayment = useCallback(
    async (
      orderId: string,
      payCurrency: string,
    ): Promise<NowPaymentsCreateResponse | null> => {
      setIsCreating(true);
      setError(null);

      const result = await apiPost<NowPaymentsCreateResponse>(
        `/payments/nowpayments/create-payment/${orderId}`,
        { payCurrency },
        nowPaymentsCreateSchema,
      );

      setIsCreating(false);

      if (!result.success) {
        setError(result.error);
        return null;
      }

      setPayment(result.data);
      return result.data;
    },
    [],
  );

  const stopStatusPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsPolling(false);
  }, []);

  const startStatusPolling = useCallback(
    (orderId: string) => {
      stopStatusPolling();
      setIsPolling(true);

      const poll = async () => {
        const result = await apiGet<NowPaymentsStatusResponse>(
          `/payments/nowpayments/payment/${orderId}`,
          nowPaymentsStatusSchema,
        );

        if (!result.success) {
          setError(result.error);
          return;
        }

        setPaymentStatus(result.data);
        setError(null);
      };

      poll();
      intervalRef.current = setInterval(poll, STATUS_POLL_INTERVAL_MS);
    },
    [stopStatusPolling],
  );

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return {
    currencies,
    isCurrenciesLoading,
    payment,
    isCreating,
    paymentStatus,
    isPolling,
    error,
    fetchCurrencies,
    createPayment,
    startStatusPolling,
    stopStatusPolling,
  };
}

"use client";

import { useState, useCallback } from "react";
import { apiGet } from "@/lib/api-client";
import { stripeIntentSchema } from "@/lib/schemas";
import type { StripeIntentResponse } from "@/types/nft";

export interface UseStripePaymentResult {
  readonly clientSecret: string | null;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly fetchClientSecret: (orderId: string) => Promise<string | null>;
}

export function useStripePayment(): UseStripePaymentResult {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClientSecret = useCallback(
    async (orderId: string): Promise<string | null> => {
      setIsLoading(true);
      setError(null);

      const result = await apiGet<StripeIntentResponse>(
        `/payments/stripe/intent/${orderId}`,
        stripeIntentSchema,
      );

      setIsLoading(false);

      if (!result.success) {
        setError(result.error);
        return null;
      }

      setClientSecret(result.data.clientSecret);
      return result.data.clientSecret;
    },
    [],
  );

  return { clientSecret, isLoading, error, fetchClientSecret };
}

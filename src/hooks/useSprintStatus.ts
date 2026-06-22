"use client";

import { useState, useEffect, useCallback } from "react";
import { useAccount } from "wagmi";
import { apiGet, apiPost } from "@/lib/api-client";
import { sprintStatusSchema } from "@/lib/schemas";
import type { SprintStatus } from "@/types";

export interface UseSprintStatusResult {
  readonly sprintStatus: SprintStatus | null;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly completeSession: () => Promise<boolean>;
  readonly refetch: () => void;
}

export function useSprintStatus(): UseSprintStatusResult {
  const { address } = useAccount();

  const [sprintStatus, setSprintStatus] = useState<SprintStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    if (!address) {
      setSprintStatus(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    const result = await apiGet<SprintStatus>(`/sprint/status?wallet=${address}`, sprintStatusSchema);

    if (result.success) {
      setSprintStatus(result.data);
    } else {
      setSprintStatus(null);
      if (result.error !== "Not found") {
        setError(result.error);
      }
    }

    setIsLoading(false);
  }, [address]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!sprintStatus?.isComplete || sprintStatus.markedOnChain) return;

    const interval = setInterval(fetchStatus, 30_000);
    return () => clearInterval(interval);
  }, [sprintStatus?.isComplete, sprintStatus?.markedOnChain, fetchStatus]);

  const completeSession = useCallback(async (): Promise<boolean> => {
    if (!address) return false;
    setError(null);

    const result = await apiPost<SprintStatus>("/sprint/complete", undefined, sprintStatusSchema);

    if (result.success) {
      setSprintStatus(result.data);
      return true;
    }

    setError(result.error);
    return false;
  }, [address]);

  return {
    sprintStatus,
    isLoading,
    error,
    completeSession,
    refetch: fetchStatus,
  };
}

"use client";

import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/cn";
import { apiGet } from "@/lib/api-client";
import { foundersPaginatedSchema } from "@/lib/schemas";
import { FounderTableHeader, type SortField, type SortDir, type TierFilter } from "./FounderTableHeader";
import { FounderTableRow } from "./FounderTableRow";
import { Loader2, Users } from "lucide-react";
import type { FounderInfo } from "@/types";
import type { PaginatedMeta } from "@/types/api";

interface FoundersPaginatedResult {
  readonly data: readonly FounderInfo[];
  readonly meta: PaginatedMeta;
}

const PAGE_SIZE = 25;

const TIER_FILTER_MAP: Record<TierFilter, string | undefined> = {
  all: undefined,
  elite: "1",
  legend: "2",
  none: "0",
};

interface FounderTableProps {
  readonly className?: string;
}

export function FounderTable({ className }: FounderTableProps) {
  const [founders, setFounders] = useState<readonly FounderInfo[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [sortField, setSortField] = useState<SortField>("wallet");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchFounders = useCallback(async () => {
    setIsLoading(true);
    setFetchError(null);
    const tierValue = TIER_FILTER_MAP[tierFilter];
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      sort: sortField,
      dir: sortDir,
      ...(tierValue !== undefined ? { tier: tierValue } : {}),
    });

    const result = await apiGet<FoundersPaginatedResult>(`/admin/founders?${params}`, foundersPaginatedSchema);

    if (result.success) {
      setFounders(result.data.data);
      setTotal(result.data.meta.total);
      setTotalPages(result.data.meta.totalPages);
    } else {
      setFetchError(result.error);
    }
    setIsLoading(false);
  }, [page, sortField, sortDir, tierFilter]);

  useEffect(() => {
    fetchFounders();
  }, [fetchFounders]);

  const handleSort = useCallback(
    (field: SortField) => {
      if (field === sortField) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      } else {
        setSortField(field);
        setSortDir("asc");
      }
      setPage(1);
    },
    [sortField],
  );

  const handleFilterTier = useCallback((filter: TierFilter) => {
    setTierFilter(filter);
    setPage(1);
  }, []);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-[rgb(var(--fg-primary))]">
          Founders ({total})
        </h3>
      </div>

      <FounderTableHeader
        sortField={sortField}
        sortDir={sortDir}
        tierFilter={tierFilter}
        onSort={handleSort}
        onFilterTier={handleFilterTier}
      />

      {fetchError && (
        <p className="text-sm text-rose-400">{fetchError}</p>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--blessup-green)]" />
        </div>
      ) : founders.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-8">
          <Users className="h-8 w-8 text-[rgb(var(--fg-muted))]" />
          <p className="text-sm text-[rgb(var(--fg-muted))]">No founders found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {founders.map((f) => (
            <FounderTableRow key={f.walletAddress} founder={f} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="btn px-3 py-1 text-xs"
          >
            Prev
          </button>
          <span className="text-xs text-[rgb(var(--fg-muted))]">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="btn px-3 py-1 text-xs"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

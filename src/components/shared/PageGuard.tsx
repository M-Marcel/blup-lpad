"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import { useAccount, useReadContract } from "wagmi";
import { NetworkGuard } from "@/components/wallet/NetworkGuard";
import { getAddresses } from "@/lib/contracts";
import { FOUNDER_NFT_ABI } from "@/lib/abis/FounderNFT";
import { Loader2, ArrowRight, ShieldX } from "lucide-react";

interface PageGuardProps {
  readonly children: ReactNode;
  readonly requireFounderNft?: boolean;
  readonly requirePresaleOpen?: boolean;
}

export function PageGuard({
  children,
  requireFounderNft = false,
  requirePresaleOpen = false,
}: PageGuardProps) {
  return (
    <NetworkGuard>
      <PageGuardInner
        requireFounderNft={requireFounderNft}
        requirePresaleOpen={requirePresaleOpen}
      >
        {children}
      </PageGuardInner>
    </NetworkGuard>
  );
}

function PageGuardInner({
  children,
  requireFounderNft,
  requirePresaleOpen: _requirePresaleOpen,
}: Omit<PageGuardProps, never>) {
  const { address } = useAccount();
  const addresses = getAddresses();

  const { data: nftBalance, isLoading: nftLoading } = useReadContract({
    address: addresses.founderNft as `0x${string}`,
    abi: FOUNDER_NFT_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(requireFounderNft && address) },
  });

  const isLoading = requireFounderNft && nftLoading;

  if (isLoading) {
    return (
      <div className="guard-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-[var(--blessup-green)]" />
          <p className="text-sm text-[rgb(var(--fg-muted))]">Loading your status...</p>
        </div>
      </div>
    );
  }

  if (requireFounderNft && (!nftBalance || nftBalance === 0n)) {
    return (
      <div className="guard-center px-4">
        <div className="surface w-full max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/10">
            <ShieldX className="h-8 w-8 text-rose-400" />
          </div>
          <h2 className="mb-2 text-lg font-semibold text-[rgb(var(--fg-primary))]">
            Founder NFT Required
          </h2>
          <p className="mb-6 text-sm text-[rgb(var(--fg-secondary))]">
            You need a Genesis Founder NFT to access this page. Purchase an
            Elite or Legend tier NFT to get started.
          </p>
          <Link href="/nft" className="btn btn-primary">
            <ArrowRight className="h-4 w-4" />
            Get Your Founder NFT
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

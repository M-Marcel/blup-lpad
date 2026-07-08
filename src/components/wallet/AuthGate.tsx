"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useAccount } from "wagmi";
import { ShieldCheck, Loader2 } from "lucide-react";
import { useAuth } from "@/providers/AuthProvider";
import { ConnectButton } from "./ConnectButton";

interface AuthGateProps {
  readonly children: ReactNode;
  readonly prompt?: string;
}

export function AuthGate({ children, prompt }: AuthGateProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { isConnected, address } = useAccount();
  const { isAuthenticated, walletAddress, isSigningIn, error, signIn } = useAuth();

  if (!mounted) return null;

  const isAuthed =
    isAuthenticated &&
    isConnected &&
    walletAddress &&
    address &&
    walletAddress.toLowerCase() === address.toLowerCase();

  if (isAuthed) return <>{children}</>;

  const needsConnect = !isConnected || !address;

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="surface fade-up flex w-full max-w-md flex-col items-center gap-6 p-8 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[rgb(var(--nft-accent)/0.12)] ring-1 ring-[rgb(var(--nft-accent)/0.3)]">
          <ShieldCheck className="h-8 w-8 text-[rgb(var(--nft-accent))]" />
        </div>

        <div className="flex flex-col gap-2">
          <span className="chip mx-auto text-2xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[rgb(var(--nft-accent))]" />
            {needsConnect ? "Wallet required" : "Signature required"}
          </span>
          <h2 className="text-xl font-semibold tracking-tight text-[rgb(var(--fg-primary))]">
            {prompt ?? "Connect your wallet and sign in to continue."}
          </h2>
          <p className="text-sm text-[rgb(var(--fg-secondary))]">
            {needsConnect
              ? "Connect a wallet to get started. We support MetaMask, Coinbase Wallet, and WalletConnect."
              : "One free off-chain signature proves you own this wallet. No gas, no transaction — just identity."}
          </p>
        </div>

        <div className="flex w-full flex-col items-center gap-2">
          {needsConnect ? (
            <ConnectButton label="Connect wallet" />
          ) : (
            <button
              type="button"
              onClick={() => signIn()}
              disabled={isSigningIn}
              className="btn btn-primary w-full"
            >
              {isSigningIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Awaiting signature…
                </>
              ) : (
                "Sign in with this wallet"
              )}
            </button>
          )}
          {error && <p className="text-xs text-rose-400">{error}</p>}
        </div>
      </div>
    </div>
  );
}

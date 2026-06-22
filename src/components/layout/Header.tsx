"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount } from "wagmi";
import { Wordmark } from "./Wordmark";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { ChainChip } from "@/components/wallet/ChainChip";
import { MobileNav } from "./MobileNav";
import type { NavLink } from "@/types";

const NAV_LINKS: ReadonlyArray<NavLink> = [
  { href: "/", label: "Home", requiresAuth: false },
  { href: "/nft", label: "Founder NFT", requiresAuth: false },
  { href: "/presale", label: "Presale", requiresAuth: false },
  { href: "/sprint", label: "Genesis Sprint", requiresAuth: true },
];

const PUBLIC_LINKS = NAV_LINKS.filter((l) => !l.requiresAuth);

function NavTabs({
  links,
  pathname,
}: {
  readonly links: ReadonlyArray<NavLink>;
  readonly pathname: string;
}) {
  return (
    <nav
      aria-label="Main navigation"
      className="hidden items-center gap-1 rounded-full border p-1 lg:flex"
      style={{
        background: "var(--glass-paper)",
        borderColor: "var(--glass-line)",
      }}
    >
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-full px-5 py-2 transition-all"
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "11px",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: active ? "#fff" : "var(--glass-ink-2)",
              background: active
                ? "linear-gradient(135deg, var(--purple), var(--purple-soft))"
                : "transparent",
              boxShadow: active
                ? "0 4px 16px color-mix(in srgb, var(--purple) 40%, transparent)"
                : "none",
            }}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function NavContent({
  links,
  pathname,
}: {
  readonly links: ReadonlyArray<NavLink>;
  readonly pathname: string;
}) {
  return (
    <>
      <NavTabs links={links} pathname={pathname} />
      <div className="flex items-center gap-3">
        <div className="hidden md:flex md:items-center md:gap-3">
          <ChainChip />
          <ConnectButton showBalance />
        </div>
        <MobileNav links={links} currentPath={pathname} />
      </div>
    </>
  );
}

function WalletAwareNav({ pathname }: { readonly pathname: string }) {
  const { isConnected } = useAccount();
  const visibleLinks = NAV_LINKS.filter(
    (link) => !link.requiresAuth || isConnected,
  );
  return <NavContent links={visibleLinks} pathname={pathname} />;
}

export function Header() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <header className="sticky top-4 z-40 mx-auto w-full max-w-7xl px-4 sm:px-6">
      <div className="glass-nav flex items-center justify-between gap-4 px-5 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2"
          style={{ "--tw-ring-color": "var(--purple-soft)" } as React.CSSProperties}
        >
          <Wordmark />
        </Link>

        {mounted ? (
          <WalletAwareNav pathname={pathname} />
        ) : (
          <NavContent links={PUBLIC_LINKS} pathname={pathname} />
        )}
      </div>
    </header>
  );
}

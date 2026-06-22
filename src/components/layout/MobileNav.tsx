"use client";

import { useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { useAppStore } from "@/store/useAppStore";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { ChainChip } from "@/components/wallet/ChainChip";
import { cn } from "@/lib/cn";
import { Menu, X } from "lucide-react";
import type { NavLink } from "@/types";

interface MobileNavProps {
  readonly links: ReadonlyArray<NavLink>;
  readonly currentPath: string;
}

export function MobileNav({ links, currentPath }: MobileNavProps) {
  const isOpen = useAppStore((s) => s.isMobileNavOpen);
  const setOpen = useAppStore((s) => s.setMobileNavOpen);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    toggleRef.current?.focus();
  }, [setOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  useEffect(() => {
    if (isOpen && navRef.current) {
      const firstLink = navRef.current.querySelector<HTMLElement>("a, button");
      firstLink?.focus();
    }
  }, [isOpen]);

  return (
    <div className="lg:hidden">
      <button
        ref={toggleRef}
        onClick={() => setOpen(!isOpen)}
        type="button"
        className="glass-pill inline-flex h-10 w-10 items-center justify-center transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2"
        style={{
          color: "var(--glass-ink-2)",
          "--tw-ring-color": "var(--purple-soft)",
        } as React.CSSProperties}
        aria-label={isOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={isOpen}
      >
        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {isOpen && (
        <div className="fixed inset-0 top-20 z-40">
          <div
            className="absolute inset-0"
            style={{
              background: "color-mix(in srgb, var(--glass-bg) 80%, transparent)",
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
            }}
            onClick={close}
            aria-hidden
          />

          <nav
            ref={navRef}
            aria-label="Mobile navigation"
            className="fade-up glass-card-strong relative z-50 mx-4 mt-2 p-4"
          >
            <div className="flex flex-col gap-1">
              {links.map((link) => {
                const active = currentPath === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={close}
                    className={cn(
                      "rounded-2xl px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2",
                    )}
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "12px",
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: active ? "#fff" : "var(--glass-ink-2)",
                      background: active
                        ? "linear-gradient(135deg, var(--purple), var(--purple-soft))"
                        : "transparent",
                      "--tw-ring-color": "var(--purple-soft)",
                    } as React.CSSProperties}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            <div
              className="mt-4 flex items-center gap-3 border-t pt-4"
              style={{ borderColor: "var(--glass-line)" }}
            >
              <ChainChip />
              <ConnectButton showBalance />
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}

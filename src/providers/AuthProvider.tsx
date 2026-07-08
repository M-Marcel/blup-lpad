"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useSiweAuth, type SiweAuthState } from "@/hooks/useSiweAuth";

const DEFAULT_AUTH_STATE: SiweAuthState = {
  isAuthenticated: false,
  isSigningIn: false,
  walletAddress: null,
  error: null,
  signIn: async () => {},
  signOut: async () => {},
};

const AuthContext = createContext<SiweAuthState>(DEFAULT_AUTH_STATE);

function AuthProviderInner({ children }: { readonly children: ReactNode }) {
  // SIWE is lazy: never auto-prompted on wallet connect or page load.
  // The signature is only triggered when the user clicks "Sign in" on
  // AuthGate or another action that requires it. Existing sessions are
  // recovered by useSiweAuth via /api/auth/me, so a reload while the
  // cookie is still valid does not re-prompt.
  const auth = useSiweAuth();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <AuthContext.Provider value={DEFAULT_AUTH_STATE}>
        {children}
      </AuthContext.Provider>
    );
  }

  return <AuthProviderInner>{children}</AuthProviderInner>;
}

export function useAuth(): SiweAuthState {
  return useContext(AuthContext);
}

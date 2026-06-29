"use client";

// App-wide client providers. Wraps the tree in Privy (when configured) and
// exposes a small, Privy-agnostic `useAccount()` so the rest of the UI never
// imports Privy directly — which also lets the dashboard run with a mock
// account when no Privy app id is set.

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { PrivyProvider, usePrivy, useWallets } from "@privy-io/react-auth";
import { PRIVY_APP_ID, isPrivyConfigured, MOCK_ADDRESS } from "@/lib/privy";

/** Restrict the login modal to specific methods (e.g. open straight to email). */
export type LoginOptions = {
  loginMethods?: ("email" | "wallet" | "passkey" | "sms" | "google")[];
};

export interface Account {
  /** True once a real Privy app id is configured. */
  configured: boolean;
  /** Privy SDK has finished initializing. */
  ready: boolean;
  authenticated: boolean;
  address: string | null;
  email: string | null;
  login: (options?: LoginOptions) => void;
  logout: () => void | Promise<void>;
}

// Unconfigured / dev: dashboard open, mock wallet, auth no-ops.
const MOCK_ACCOUNT: Account = {
  configured: false,
  ready: true,
  authenticated: true,
  address: MOCK_ADDRESS,
  email: null,
  login: () => {},
  logout: () => {},
};

const AccountContext = createContext<Account>(MOCK_ACCOUNT);

export const useAccount = () => useContext(AccountContext);

/** Bridges Privy's hooks into our Account context. Only mounted when Privy is
 *  configured, so Privy hooks are never called outside a PrivyProvider. */
function PrivyAccountBridge({ children }: { children: ReactNode }) {
  const { ready, authenticated, user, login: privyLogin, logout } = usePrivy();
  const { wallets } = useWallets();
  const address = wallets[0]?.address ?? user?.wallet?.address ?? null;

  const value = useMemo<Account>(
    () => ({
      configured: true,
      ready,
      authenticated,
      address,
      email: user?.email?.address ?? null,
      login: (options?: LoginOptions) =>
        privyLogin(options as Parameters<typeof privyLogin>[0]),
      logout,
    }),
    [ready, authenticated, address, user, privyLogin, logout],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function Providers({ children }: { children: ReactNode }) {
  if (!isPrivyConfigured) {
    return <AccountContext.Provider value={MOCK_ACCOUNT}>{children}</AccountContext.Provider>;
  }

  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        // Wallet-first keeps the no-KYC ethos: pseudonymous, no PII required.
        loginMethods: ["wallet", "email", "passkey"],
        appearance: {
          theme: "dark",
          accentColor: "#3ECF8E", // brand emerald
          showWalletLoginFirst: true,
        },
        // Provision a non-custodial embedded wallet for users without one.
        embeddedWallets: {
          ethereum: { createOnLogin: "users-without-wallets" },
        },
      }}
    >
      <PrivyAccountBridge>{children}</PrivyAccountBridge>
    </PrivyProvider>
  );
}

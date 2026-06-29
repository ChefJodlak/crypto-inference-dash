// Privy auth configuration helpers.
//
// Auth activates only when NEXT_PUBLIC_PRIVY_APP_ID is set (grab one from the
// Privy dashboard → app settings). Until then the app runs "unconfigured": the
// dashboard stays open with a mock account so local dev isn't blocked.

export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "";

export const isPrivyConfigured = PRIVY_APP_ID.length > 0;

// Placeholder wallet shown in unconfigured/dev mode (renders as "0x7a…4e2f").
export const MOCK_ADDRESS = "0x7a3f9c4e2f0b1d8a6c5e2f9b0a1d4e2f8c7b4e2f";

/** Truncate an EVM address to `0x1234…abcd`. */
export function shortAddress(addr?: string | null): string {
  if (!addr) return "—";
  return addr.length > 12 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
}

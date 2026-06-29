"use client";

// Client-side guard for the dashboard. When Privy is configured, unauthenticated
// visitors are bounced to /login. When it isn't (no app id), the gate is a no-op
// so local dev keeps working.

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "@/components/providers";

export function AuthGate({ children }: { children: ReactNode }) {
  const { configured, ready, authenticated } = useAccount();
  const router = useRouter();

  useEffect(() => {
    if (configured && ready && !authenticated) router.replace("/login");
  }, [configured, ready, authenticated, router]);

  if (configured && (!ready || !authenticated)) {
    return (
      <div className="grid h-screen place-items-center bg-[#060708]">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="live-dot size-2 rounded-full bg-brand" />
          {ready ? "Redirecting to sign in…" : "Loading your workspace…"}
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

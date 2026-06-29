"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Terminal,
  Mail,
  Wallet,
  ShieldCheck,
  Cpu,
  Coins,
  Fingerprint,
  EyeOff,
} from "lucide-react";
import { useAccount } from "@/components/providers";
import { isPrivyConfigured } from "@/lib/privy";
import { Button } from "@/components/ui/button";

const FEATURES = [
  { icon: Cpu, label: "Bare metal, GPUs & confidential compute" },
  { icon: Coins, label: "Pay per second in stablecoin" },
  { icon: Fingerprint, label: "Non-custodial — your wallet is your key" },
  { icon: EyeOff, label: "No KYC. No accounts to verify." },
];

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-lg bg-brand text-brand-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
        <Terminal className="size-4" strokeWidth={2.5} />
      </span>
      <div className="leading-tight">
        <p className="text-[15px] font-semibold tracking-tight">Obscura</p>
        <p className="font-mono text-[11px] text-muted-foreground">no-kyc cloud</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { ready, authenticated, login } = useAccount();
  const router = useRouter();

  useEffect(() => {
    if (authenticated) router.replace("/dashboard");
  }, [authenticated, router]);

  const disabled = !isPrivyConfigured || !ready;

  return (
    <div className="grid min-h-screen bg-[#060708] lg:grid-cols-[1.05fr_1fr]">
      {/* ── brand panel ── */}
      <aside className="relative hidden flex-col overflow-hidden border-r border-border p-12 lg:flex">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="glow-brand pointer-events-none absolute -left-24 -top-28 h-[26rem] w-[26rem] opacity-70" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"
        />

        <div className="relative">
          <BrandMark />
        </div>

        <div className="relative my-auto max-w-md">
          <h2 className="text-[2.1rem] font-semibold leading-[1.1] tracking-tight text-foreground">
            Anonymous compute,
            <br />
            settled in crypto.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
            One console for servers, GPUs and LLM inference. Sign in and deploy in
            seconds — no identity required.
          </p>

          <ul className="mt-9 space-y-3.5">
            {FEATURES.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-md border border-brand/25 bg-brand/10 text-brand">
                  <Icon className="size-3.5" />
                </span>
                <span className="text-sm text-foreground/85">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* ── auth form ── */}
      <main className="relative flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="glow-top pointer-events-none absolute inset-x-0 top-0 h-40 opacity-60 lg:hidden" />

        <div className="relative w-full max-w-[360px]">
          <div className="mb-10 lg:hidden">
            <BrandMark />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">Sign in or sign up</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Continue with email or a wallet. Passwordless and no KYC — a non-custodial
            wallet is created for you automatically.
          </p>

          <div className="mt-8 space-y-3">
            <Button
              className="h-11 w-full text-[15px]"
              onClick={() => login({ loginMethods: ["email"] })}
              disabled={disabled}
            >
              <Mail className="size-4" />
              Continue with email
            </Button>

            <div className="flex items-center gap-3 py-0.5">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
                or
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <Button
              variant="outline"
              className="h-11 w-full border-border bg-transparent text-[15px] hover:bg-white/[0.04]"
              onClick={() => login({ loginMethods: ["wallet"] })}
              disabled={disabled}
            >
              <Wallet className="size-4" />
              Continue with a wallet
            </Button>
          </div>

          {!isPrivyConfigured ? (
            <p className="mt-5 rounded-lg border border-[#e2b341]/30 bg-[#e2b341]/10 px-3 py-2 text-[12px] text-[#e2b341]">
              Auth is disabled — set{" "}
              <span className="font-mono">NEXT_PUBLIC_PRIVY_APP_ID</span> in{" "}
              <span className="font-mono">.env.local</span> to enable sign-in.
            </p>
          ) : (
            <p className="mt-6 flex items-center gap-2 text-[12px] text-muted-foreground">
              <ShieldCheck className="size-3.5 shrink-0 text-brand" />
              Email sends a one-time code — no password. Secured by Privy.
            </p>
          )}

          <p className="mt-10 text-center text-xs text-muted-foreground">
            <Link href="/" className="transition-colors hover:text-foreground">
              ← Back to home
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

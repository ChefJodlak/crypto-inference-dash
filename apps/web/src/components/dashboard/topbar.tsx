"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useFleet } from "@/components/dashboard/fleet-store";
import { Wallet, Plus, Search } from "lucide-react";

export function Topbar() {
  const { instances, balance } = useFleet();
  const burn = instances
    .filter((i) => i.status === "running")
    .reduce((s, i) => s + i.priceHr, 0);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border px-6">
      <button
        type="button"
        className="hidden items-center gap-2 rounded-lg border border-border bg-white/[0.02] px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-white/15 md:flex md:w-72"
      >
        <Search className="size-3.5" />
        <span>Search servers, GPUs…</span>
        <kbd className="ml-auto rounded border border-border bg-white/[0.03] px-1.5 font-mono text-[10px]">
          ⌘K
        </kbd>
      </button>

      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-3 text-sm sm:flex">
          <span className="text-muted-foreground">
            Burn{" "}
            <span className="font-medium tabular-nums text-foreground">
              ${burn.toFixed(2)}
            </span>
            /hr
          </span>
          <span className="h-4 w-px bg-border" />
          <span className="flex items-center gap-1.5">
            <Wallet className="size-3.5 text-muted-foreground" />
            <span className="font-medium tabular-nums">{balance.toFixed(2)}</span>
            <span className="text-xs text-muted-foreground">USDC</span>
          </span>
        </div>
        <Button variant="outline" size="sm" className="h-8 border-border bg-transparent">
          Top up
        </Button>
        <Button
          size="sm"
          className="h-8"
          nativeButton={false}
          render={<Link href="/dashboard/marketplace" />}
        >
          <Plus className="size-4" />
          Deploy
        </Button>
      </div>
    </header>
  );
}

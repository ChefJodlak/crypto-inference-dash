"use client";

import Link from "next/link";
import { useFleet } from "@/components/dashboard/fleet-store";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { KindIcon } from "@/components/dashboard/kind-icon";
import { AreaChart, Gauge } from "@/components/dashboard/charts";
import { DeployDialog } from "@/components/dashboard/deploy-dialog";
import { Panel } from "@/components/dashboard/panel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CATALOG, REGIONS } from "@/lib/fleet";
import {
  Server,
  Cpu,
  Wallet,
  Activity,
  ArrowRight,
  Lock,
  Zap,
  History,
  Plus,
  RotateCw,
  Square,
  ShieldCheck,
  Gauge as GaugeIcon,
} from "lucide-react";

const SPEND7 = [38, 52, 44, 61, 58, 72, 63];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FEATURED = ["gpu.h100", "gpu.a100", "cvm.tdx"];

const ACTIVITY = [
  { icon: Plus, text: "Deployed nvidia-h100", time: "2m ago", brand: true },
  { icon: ShieldCheck, text: "Attestation verified · infer-confidential", time: "1h ago", brand: true },
  { icon: RotateCw, text: "Rebooted trainer-01", time: "3h ago", brand: false },
  { icon: Wallet, text: "Topped up 200 USDC", time: "8h ago", brand: true },
  { icon: Square, text: "Stopped api-worker", time: "1d ago", brand: false },
];

export default function OverviewPage() {
  const { instances, balance } = useFleet();
  const running = instances.filter((i) => i.status === "running");
  const burn = running.reduce((s, i) => s + i.priceHr, 0);
  const gpus = running.filter((i) => i.kind === "gpu").length;
  const featured = FEATURED.map((id) => CATALOG.find((o) => o.id === id)!);
  const total = SPEND7.reduce((a, b) => a + b, 0);

  const kpis = [
    { icon: Server, label: "Active servers", value: String(running.length), delta: "+1", up: true },
    { icon: Cpu, label: "GPUs running", value: String(gpus), delta: "+2", up: true },
    { icon: Activity, label: "Burn rate", value: `$${burn.toFixed(2)}`, unit: "/hr", delta: "+18%", up: true },
    { icon: Wallet, label: "Balance", value: balance.toFixed(0), unit: " USDC", delta: "−12%", up: false },
  ];

  return (
    <div className="space-y-5 px-6 py-7">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your fleet, spend and capacity at a glance.
        </p>
      </header>

      {/* hero: balance + lush spend chart */}
      <section className="border-grad relative overflow-hidden rounded-2xl border border-border bg-card">
        <div className="glow-brand pointer-events-none absolute -right-20 -top-28 size-80 opacity-80" />
        <div className="relative grid gap-6 p-6 lg:grid-cols-5">
          <div className="flex flex-col lg:col-span-2">
            <p className="text-sm text-muted-foreground">Balance</p>
            <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">
              {balance.toFixed(2)}
              <span className="ml-1.5 text-lg font-normal text-muted-foreground">
                USDC
              </span>
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Burning{" "}
              <span className="font-medium text-foreground">${burn.toFixed(2)}/hr</span>{" "}
              across{" "}
              <span className="font-medium text-foreground">{running.length}</span>{" "}
              running {running.length === 1 ? "server" : "servers"}.
            </p>
            <div className="mt-auto flex gap-2 pt-6">
              <Button size="sm">
                <Plus className="size-3.5" />
                Top up
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-border bg-transparent"
                nativeButton={false}
                render={<Link href="/dashboard/marketplace" />}
              >
                Deploy
              </Button>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-medium">
                <Activity className="size-3.5 text-brand" /> Spend
              </span>
              <span className="text-sm tabular-nums text-muted-foreground">
                <span className="font-medium text-foreground">${total.toFixed(2)}</span>{" "}
                this week
              </span>
            </div>
            <AreaChart data={SPEND7} className="mt-3 h-40 w-full" />
            <div className="mt-2 flex justify-between font-mono text-[10px] text-muted-foreground">
              {DAYS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* KPI strip */}
      <div className="border-grad grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="bg-card px-5 py-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <k.icon className="size-3.5" />
              {k.label}
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-semibold tracking-tight tabular-nums">
                {k.value}
                {k.unit ? (
                  <span className="text-sm font-normal text-muted-foreground">
                    {k.unit}
                  </span>
                ) : null}
              </span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-medium",
                  k.up ? "bg-brand/10 text-brand" : "bg-white/[0.05] text-muted-foreground",
                )}
              >
                {k.delta}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* servers + quick deploy */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Your servers"
          icon={Server}
          flush
          className="lg:col-span-2"
          action={
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-muted-foreground"
              nativeButton={false}
              render={<Link href="/dashboard/servers" />}
            >
              View all
              <ArrowRight className="size-3.5" />
            </Button>
          }
        >
          {instances.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted-foreground">
              No servers yet —{" "}
              <Link href="/dashboard/marketplace" className="text-brand hover:underline">
                deploy one
              </Link>
              .
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {instances.slice(0, 5).map((i) => (
                <li key={i.id}>
                  <Link
                    href={`/dashboard/servers/${i.id}`}
                    className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/[0.02]"
                  >
                    <KindIcon kind={i.kind} tile />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        {i.name}
                        {i.confidential ? <Lock className="size-3 text-brand" /> : null}
                      </div>
                      <div className="truncate font-mono text-[11px] text-muted-foreground">
                        {i.specLabel}
                      </div>
                    </div>
                    <span className="hidden font-mono text-xs text-muted-foreground sm:block">
                      {REGIONS[i.region] ?? i.region}
                    </span>
                    <StatusBadge status={i.status} />
                    <span className="w-16 text-right text-sm tabular-nums">
                      ${i.priceHr.toFixed(2)}
                      <span className="text-xs text-muted-foreground">/hr</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Quick deploy"
          icon={Zap}
          flush
          action={
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-muted-foreground"
              nativeButton={false}
              render={<Link href="/dashboard/marketplace" />}
            >
              All
              <ArrowRight className="size-3.5" />
            </Button>
          }
        >
          <ul className="space-y-2 p-3">
            {featured.map((o) => (
              <li
                key={o.id}
                className="flex items-center gap-3 rounded-lg border border-border bg-white/[0.02] p-2.5"
              >
                <KindIcon kind={o.kind} tile />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{o.name}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    ${o.priceHr.toFixed(2)}/hr
                  </p>
                </div>
                <DeployDialog offering={o} triggerClassName="h-7" />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* activity + capacity */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Recent activity" icon={History} flush className="lg:col-span-2">
          <ul className="divide-y divide-border">
            {ACTIVITY.map((a, idx) => (
              <li key={idx} className="flex items-center gap-3 px-5 py-2.5">
                <span
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-md border border-border",
                    a.brand ? "bg-brand/10 text-brand" : "bg-white/[0.03] text-muted-foreground",
                  )}
                >
                  <a.icon className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm">{a.text}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {a.time}
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Capacity" icon={GaugeIcon}>
          <div className="flex flex-col items-center">
            <Gauge value={62} sub="reserved" className="size-36" />
            <div className="mt-4 grid w-full grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border">
              <div className="bg-card px-3 py-2.5 text-center">
                <p className="text-sm font-semibold tabular-nums">{gpus}/8</p>
                <p className="text-[11px] text-muted-foreground">GPUs</p>
              </div>
              <div className="bg-card px-3 py-2.5 text-center">
                <p className="text-sm font-semibold tabular-nums">3</p>
                <p className="text-[11px] text-muted-foreground">regions</p>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}

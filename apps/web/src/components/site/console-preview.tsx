import { Window } from "@/components/site/frame";
import {
  LayoutGrid,
  Server,
  Cpu,
  Sparkles,
  HardDrive,
  Wallet,
  Search,
  Plus,
  ArrowUpRight,
} from "lucide-react";

const navItems = [
  { icon: LayoutGrid, label: "Overview" },
  { icon: Server, label: "Servers" },
  { icon: Cpu, label: "GPUs", active: true },
  { icon: Sparkles, label: "Inference" },
  { icon: HardDrive, label: "Storage" },
  { icon: Wallet, label: "Billing" },
];

type Row = {
  name: string;
  spec: string;
  region: string;
  status: "running" | "provisioning";
  price: string;
};

const rows: Row[] = [
  { name: "H100", spec: "80GB · 32 vCPU", region: "fra", status: "running", price: "2.40" },
  { name: "H200", spec: "141GB · TDX", region: "confidential", status: "provisioning", price: "3.50" },
  { name: "A100", spec: "80GB · 32 vCPU", region: "nyc", status: "running", price: "1.50" },
  { name: "L40S", spec: "48GB · 16 vCPU", region: "sgp", status: "running", price: "1.10" },
  { name: "B200", spec: "192GB · TDX", region: "confidential", status: "running", price: "5.60" },
];

export function ConsolePreview() {
  return (
    <Window title="obscura — console" className="mx-auto w-full max-w-5xl">
      <div className="flex h-[440px]">
        {/* sidebar */}
        <aside className="hidden w-52 shrink-0 flex-col border-r border-border bg-white/[0.015] p-3 sm:flex">
          <div className="flex items-center gap-2 px-2 py-1.5">
            <span className="grid size-5 place-items-center rounded border border-border bg-white/[0.04]">
              <span className="size-1.5 rounded-full bg-brand" />
            </span>
            <span className="text-[13px] font-medium">Obscura</span>
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-md border border-border bg-white/[0.02] px-2.5 py-1.5">
            <Search className="size-3.5 text-muted-foreground" />
            <span className="font-mono text-[11px] text-muted-foreground">search…</span>
          </div>

          <nav className="mt-3 flex flex-col gap-0.5">
            {navItems.map((n) => (
              <span
                key={n.label}
                className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] ${
                  n.active
                    ? "bg-white/[0.06] text-foreground"
                    : "text-muted-foreground"
                }`}
              >
                <n.icon className="size-4" />
                {n.label}
              </span>
            ))}
          </nav>

          <div className="mt-auto rounded-lg border border-border bg-white/[0.02] p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Balance
            </p>
            <p className="mt-1 text-base font-medium tabular-nums">
              412.80 <span className="text-xs text-muted-foreground">USDC</span>
            </p>
            <span className="mt-2 flex items-center gap-1 text-[11px] text-brand">
              <Plus className="size-3" /> Top up
            </span>
          </div>
        </aside>

        {/* main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-medium">GPUs</span>
              <span className="rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                5 active
              </span>
            </div>
            <span className="flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#08090a]">
              <Plus className="size-3.5" /> Deploy
            </span>
          </div>

          <div className="grid grid-cols-[1.5fr_0.9fr_0.9fr_0.7fr] gap-3 border-b border-border px-5 py-2.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <span>Instance</span>
            <span>Region</span>
            <span>Status</span>
            <span className="text-right">Price</span>
          </div>

          <div className="flex-1 overflow-hidden">
            {rows.map((r) => (
              <div
                key={r.name + r.region}
                className="grid grid-cols-[1.5fr_0.9fr_0.9fr_0.7fr] items-center gap-3 border-b border-border px-5 py-3 text-[13px] last:border-0"
              >
                <div className="min-w-0">
                  <p className="font-medium">{r.name}</p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {r.spec}
                  </p>
                </div>
                <span className="font-mono text-[12px] text-muted-foreground">
                  {r.region}
                </span>
                <span className="flex items-center gap-1.5 text-[12px]">
                  {r.status === "running" ? (
                    <>
                      <span className="size-1.5 rounded-full bg-brand" />
                      <span className="text-muted-foreground">running</span>
                    </>
                  ) : (
                    <>
                      <span className="size-1.5 rounded-full bg-[#e2b341]" />
                      <span className="text-muted-foreground">provisioning</span>
                    </>
                  )}
                </span>
                <span className="text-right tabular-nums">
                  <span className="font-medium">${r.price}</span>
                  <span className="text-[11px] text-muted-foreground">/hr</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Window>
  );
}

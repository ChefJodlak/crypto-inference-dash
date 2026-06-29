"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFleet } from "@/components/dashboard/fleet-store";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { KindIcon } from "@/components/dashboard/kind-icon";
import { Panel } from "@/components/dashboard/panel";
import { MiniSpark } from "@/components/dashboard/charts";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { REGIONS } from "@/lib/fleet";
import { cn } from "@/lib/utils";
import {
  MoreHorizontal,
  Play,
  Square,
  RotateCw,
  Trash2,
  Server,
  Plus,
  Lock,
  Eye,
  Search,
  Zap,
  Flame,
  Globe,
} from "lucide-react";

type Filter = "all" | "running" | "stopped";
type Sort = "newest" | "price-desc" | "price-asc" | "name";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "running", label: "Running" },
  { key: "stopped", label: "Stopped" },
];

const SPARKS: Record<string, number[]> = {
  instances: [3, 4, 4, 5, 5, 6, 6],
  running: [2, 3, 3, 2, 4, 4, 5],
  burn: [40, 52, 47, 61, 55, 70, 66],
  regions: [1, 1, 2, 2, 3, 3, 3],
};

function timeAgo(ts: number) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/** deterministic utilization 35–89% from instance id (stable across SSR/CSR) */
function loadPct(id: string) {
  let h = 0;
  for (let k = 0; k < id.length; k++) h = (h * 31 + id.charCodeAt(k)) >>> 0;
  return 35 + (h % 55);
}

export default function ServersPage() {
  const { instances, start, stop, reboot, destroy } = useFleet();
  const router = useRouter();

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const running = instances.filter((i) => i.status === "running").length;
  const burn = instances
    .filter((i) => i.status === "running")
    .reduce((s, i) => s + i.priceHr, 0);

  const stats = [
    {
      icon: Server,
      label: "Instances",
      value: String(instances.length),
      delta: "+2",
      spark: SPARKS.instances,
      accent: false,
    },
    {
      icon: Zap,
      label: "Running",
      value: String(running),
      delta: "+1",
      spark: SPARKS.running,
      accent: true,
    },
    {
      icon: Flame,
      label: "Burn rate",
      value: `$${burn.toFixed(2)}`,
      unit: "/hr",
      delta: "+18%",
      spark: SPARKS.burn,
      accent: true,
    },
    {
      icon: Globe,
      label: "Regions",
      value: String(new Set(instances.map((i) => i.region)).size),
      delta: "+1",
      spark: SPARKS.regions,
      accent: false,
    },
  ];

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = instances
      .filter((i) =>
        filter === "all"
          ? true
          : filter === "running"
            ? i.status === "running"
            : i.status === "stopped",
      )
      .filter(
        (i) =>
          !q ||
          i.name.toLowerCase().includes(q) ||
          (i.ipv4 ?? "").toLowerCase().includes(q),
      );
    list = [...list];
    if (sort === "price-asc") list.sort((a, b) => a.priceHr - b.priceHr);
    else if (sort === "price-desc") list.sort((a, b) => b.priceHr - a.priceHr);
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    else list.sort((a, b) => b.createdAt - a.createdAt);
    return list;
  }, [instances, filter, query, sort]);

  return (
    <div className="space-y-5 px-6 py-7">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Servers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage and monitor your running fleet.
          </p>
        </div>
        <Button
          size="sm"
          nativeButton={false}
          render={<Link href="/dashboard/marketplace" />}
        >
          <Plus className="size-4" />
          Deploy
        </Button>
      </header>

      {instances.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center">
          <Server className="size-8 text-muted-foreground" />
          <p className="mt-4 text-sm font-medium">No servers yet</p>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            Deploy a GPU, bare-metal box or confidential CVM from the marketplace.
          </p>
          <Button
            size="sm"
            className="mt-5"
            nativeButton={false}
            render={<Link href="/dashboard/marketplace" />}
          >
            Browse the marketplace
          </Button>
        </div>
      ) : (
        <>
          {/* KPI cards with trend sparklines */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {stats.map((s) => (
              <div
                key={s.label}
                className="border-grad relative overflow-hidden rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-md border",
                        s.accent
                          ? "border-brand/30 bg-brand/10 text-brand"
                          : "border-border bg-white/[0.03] text-muted-foreground",
                      )}
                    >
                      <s.icon className="size-3.5" />
                    </span>
                    {s.label}
                  </span>
                  <span className="rounded-full bg-brand/10 px-1.5 py-0.5 text-[11px] font-medium text-brand">
                    {s.delta}
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">
                  {s.value}
                  {s.unit ? (
                    <span className="text-sm font-normal text-muted-foreground">
                      {s.unit}
                    </span>
                  ) : null}
                </div>
                <MiniSpark data={s.spark} className="mt-1.5 h-8 w-full" />
              </div>
            ))}
          </div>

          {/* toolbar */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="inline-flex w-fit rounded-lg border border-border bg-card p-0.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm transition-colors",
                    filter === f.key
                      ? "bg-white/[0.07] text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or IP…"
                  className="h-9 w-52 rounded-lg border border-border bg-card pl-8 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-white/15"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="h-9 rounded-lg border border-border bg-card px-3 text-sm outline-none focus-visible:border-white/15"
              >
                <option value="newest" className="bg-background">Newest</option>
                <option value="price-desc" className="bg-background">Price: high to low</option>
                <option value="price-asc" className="bg-background">Price: low to high</option>
                <option value="name" className="bg-background">Name</option>
              </select>
            </div>
          </div>

          <Panel
            title={`${items.length} instance${items.length === 1 ? "" : "s"}`}
            icon={Server}
            flush
          >
            {items.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-muted-foreground">
                No servers match your filters.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Instance</TableHead>
                    <TableHead className="hidden lg:table-cell">Specs</TableHead>
                    <TableHead className="hidden sm:table-cell">Region</TableHead>
                    <TableHead className="hidden md:table-cell">Load</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((i) => (
                    <TableRow
                      key={i.id}
                      className="transition-colors hover:bg-white/[0.02]"
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <KindIcon kind={i.kind} tile />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 font-medium">
                              <Link
                                href={`/dashboard/servers/${i.id}`}
                                className="hover:underline"
                              >
                                {i.name}
                              </Link>
                              {i.confidential ? (
                                <Lock
                                  className="size-3 text-brand"
                                  aria-label="confidential"
                                />
                              ) : null}
                            </div>
                            <div className="font-mono text-[11px] text-muted-foreground">
                              {i.ipv4 ?? "—"} · {timeAgo(i.createdAt)}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground lg:table-cell">
                        {i.specLabel}
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                        {REGIONS[i.region] ?? i.region}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {i.status === "running" ? (
                          (() => {
                            const u = loadPct(i.id);
                            return (
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.06]">
                                  <div
                                    className={cn(
                                      "h-full rounded-full",
                                      u >= 85 ? "bg-[#e2b341]" : "bg-brand",
                                    )}
                                    style={{ width: `${u}%` }}
                                  />
                                </div>
                                <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                                  {u}%
                                </span>
                              </div>
                            );
                          })()
                        ) : (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={i.status} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className="text-[15px] font-semibold">
                          ${i.priceHr.toFixed(2)}
                        </span>
                        <span className="text-xs text-muted-foreground">/hr</span>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="size-8 text-muted-foreground"
                              />
                            }
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem
                              onClick={() => router.push(`/dashboard/servers/${i.id}`)}
                            >
                              <Eye className="size-4" /> View details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {i.status === "running" && (
                              <>
                                <DropdownMenuItem onClick={() => stop(i.id)}>
                                  <Square className="size-4" /> Stop
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => reboot(i.id)}>
                                  <RotateCw className="size-4" /> Reboot
                                </DropdownMenuItem>
                              </>
                            )}
                            {i.status === "stopped" && (
                              <DropdownMenuItem onClick={() => start(i.id)}>
                                <Play className="size-4" /> Start
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => destroy(i.id)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="size-4" /> Destroy
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

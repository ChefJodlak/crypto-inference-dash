"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATALOG,
  KIND_LABEL,
  REGIONS,
  specLabel,
  type Kind,
  type Offering,
} from "@/lib/fleet";
import { fetchOfferings } from "@/lib/api";
import { DeployDialog } from "@/components/dashboard/deploy-dialog";
import { KindIcon } from "@/components/dashboard/kind-icon";
import { Panel } from "@/components/dashboard/panel";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { Lock, Search, Boxes } from "lucide-react";

type Filter = "all" | Kind;
type Sort = "popular" | "price-asc" | "price-desc" | "vram";
type Source = "loading" | "live" | "sample" | "offline";

function computeStats(list: Offering[]) {
  const from = list.length ? Math.min(...list.map((o) => o.priceHr)) : 0;
  return [
    { label: "Instance types", value: String(list.length) },
    { label: "GPU classes", value: String(list.filter((o) => o.kind === "gpu").length) },
    { label: "Regions", value: String(new Set(list.map((o) => o.region)).size) },
    { label: "From", value: `$${from.toFixed(2)}/hr` },
  ];
}

const SOURCE_META: Record<Source, { label: string; cls: string }> = {
  loading: { label: "Syncing…", cls: "border-border text-muted-foreground" },
  live: { label: "Live", cls: "border-brand/30 bg-brand/10 text-brand" },
  sample: { label: "Sample data", cls: "border-[#e2b341]/30 bg-[#e2b341]/10 text-[#e2b341]" },
  offline: { label: "API offline", cls: "border-border text-muted-foreground" },
};

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "gpu", label: "GPUs" },
  { key: "bare_metal", label: "Bare metal" },
  { key: "vm", label: "VMs" },
  { key: "cvm", label: "Confidential" },
];

const AVAIL: Record<string, { label: string; cls: string }> = {
  in_stock: { label: "in stock", cls: "border-brand/30 bg-brand/10 text-brand" },
  low: { label: "low stock", cls: "border-[#e2b341]/30 bg-[#e2b341]/10 text-[#e2b341]" },
  out_of_stock: { label: "sold out", cls: "border-border text-muted-foreground" },
};

export default function MarketplacePage() {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("popular");
  // Seed with the local CATALOG so the table is never empty; replace with the
  // live API catalog once it loads. Falls back to CATALOG if the API is down.
  const [offerings, setOfferings] = useState<Offering[]>(CATALOG);
  const [source, setSource] = useState<Source>("loading");

  useEffect(() => {
    const ctrl = new AbortController();
    fetchOfferings(ctrl.signal)
      .then((res) => {
        setOfferings(res.offerings.length ? res.offerings : CATALOG);
        setSource(res.source);
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setSource("offline"); // keep CATALOG fallback already in state
      });
    return () => ctrl.abort();
  }, []);

  const stats = useMemo(() => computeStats(offerings), [offerings]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = offerings.filter((o) => (filter === "all" ? true : o.kind === filter)).filter(
      (o) =>
        !q ||
        o.name.toLowerCase().includes(q) ||
        (o.gpu?.model ?? "").toLowerCase().includes(q),
    );
    list = [...list];
    if (sort === "price-asc") list.sort((a, b) => a.priceHr - b.priceHr);
    else if (sort === "price-desc") list.sort((a, b) => b.priceHr - a.priceHr);
    else if (sort === "vram") list.sort((a, b) => (b.gpu?.vram ?? 0) - (a.gpu?.vram ?? 0));
    return list;
  }, [offerings, filter, query, sort]);

  const sourceMeta = SOURCE_META[source];

  return (
    <div className="space-y-5 px-6 py-7">
      <header>
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight">Marketplace</h1>
          <span
            className={cn(
              "rounded-full border px-2 py-0.5 text-[10px] font-medium",
              sourceMeta.cls,
            )}
            title="Catalog data source (apps/api)"
          >
            {sourceMeta.label}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Servers, GPUs and confidential compute — priced in stablecoin, per hour.
        </p>
      </header>

      {/* stats strip */}
      <div className="border-grad grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-card px-5 py-3.5">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {s.value}
            </p>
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
              placeholder="Search…"
              className="h-9 w-44 rounded-lg border border-border bg-card pl-8 pr-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-white/15"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="h-9 rounded-lg border border-border bg-card px-3 text-sm outline-none focus-visible:border-white/15"
          >
            <option value="popular" className="bg-background">Popular</option>
            <option value="price-asc" className="bg-background">Price: low to high</option>
            <option value="price-desc" className="bg-background">Price: high to low</option>
            <option value="vram" className="bg-background">VRAM</option>
          </select>
        </div>
      </div>

      <Panel
        title={`${items.length} instance${items.length === 1 ? "" : "s"}`}
        icon={Boxes}
        flush
      >
        {items.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-muted-foreground">
            No instances match your filters.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Instance</TableHead>
                <TableHead className="hidden md:table-cell">Type</TableHead>
                <TableHead className="hidden lg:table-cell">Specs</TableHead>
                <TableHead className="hidden sm:table-cell">Region</TableHead>
                <TableHead>Availability</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((o) => (
                <TableRow key={o.id} className="transition-colors hover:bg-white/[0.02]">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <KindIcon kind={o.kind} tile />
                      <div className="min-w-0">
                        <div className="font-medium">{o.name}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {o.gpu
                            ? `${o.gpu.count}× ${o.gpu.model} · ${o.gpu.vram}GB`
                            : `${o.arch} · ${o.disk}`}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                    {KIND_LABEL[o.kind]}
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground lg:table-cell">
                    {specLabel(o)}
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground sm:table-cell">
                    {o.regionLabel ?? REGIONS[o.region] ?? o.region} · {o.region}
                  </TableCell>
                  <TableCell>
                    {o.confidential ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand/10 px-2 py-0.5 text-[10px] font-medium text-brand">
                        <Lock className="size-3" /> TEE
                      </span>
                    ) : (
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 font-mono text-[10px]",
                          AVAIL[o.availability].cls,
                        )}
                      >
                        {AVAIL[o.availability].label}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span className="text-[15px] font-semibold">
                      ${o.priceHr.toFixed(2)}
                    </span>
                    <span className="text-xs text-muted-foreground">/hr</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <DeployDialog offering={o} triggerClassName="h-7" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </div>
  );
}

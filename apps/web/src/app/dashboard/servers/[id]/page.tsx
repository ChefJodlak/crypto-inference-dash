"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { useFleet } from "@/components/dashboard/fleet-store";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { KindIcon } from "@/components/dashboard/kind-icon";
import { AreaChart } from "@/components/dashboard/charts";
import { Button } from "@/components/ui/button";
import { offeringById, KIND_LABEL, REGIONS } from "@/lib/fleet";
import {
  ArrowLeft,
  Play,
  Square,
  RotateCw,
  Trash2,
  Copy,
  Lock,
  Eye,
  EyeOff,
  Cpu,
  ArrowDownUp,
  ShieldCheck,
} from "lucide-react";

const CPU_SERIES = [22, 31, 28, 44, 39, 52, 47, 61, 55, 42];
const NET_SERIES = [80, 120, 95, 160, 140, 210, 180, 230, 190, 128];

function timeAgo(ts: number) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function copy(text: string, label: string) {
  navigator.clipboard?.writeText(text);
  toast.success(`Copied ${label}`);
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm">{value}</span>
    </div>
  );
}

export default function ServerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { instances, start, stop, reboot, destroy } = useFleet();
  const [showPw, setShowPw] = useState(false);

  const inst = instances.find((i) => i.id === id);

  if (!inst) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-32 text-center">
        <p className="text-sm font-medium">Server not found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          It may have been destroyed, or this is a fresh session.
        </p>
        <Button
          size="sm"
          className="mt-5"
          nativeButton={false}
          render={<Link href="/dashboard/servers" />}
        >
          Back to servers
        </Button>
      </div>
    );
  }

  const o = offeringById(inst.offeringId);
  const ipv6 = `2a01:4f8:${id.slice(-4)}:${(inst.ipv4 ?? "0.0.0.0").split(".").slice(-2).join("")}::1`;
  const ssh = `ssh root@${inst.ipv4 ?? "<provisioning>"}`;
  const running = inst.status === "running";
  const busy = inst.status === "provisioning" || inst.status === "rebooting";

  function onDestroy() {
    destroy(inst!.id);
    toast.success(`Destroyed ${inst!.name}`);
    router.push("/dashboard/servers");
  }

  return (
    <div className="space-y-5 px-6 py-6">
      <Link
        href="/dashboard/servers"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Servers
      </Link>

      {/* header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <KindIcon kind={inst.kind} tile />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-semibold tracking-tight">{inst.name}</h1>
              <StatusBadge status={inst.status} />
              {inst.confidential ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand/10 px-2 py-0.5 text-[10px] font-medium text-brand">
                  <Lock className="size-3" /> TEE
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 font-mono text-xs text-muted-foreground">
              {inst.id} · {KIND_LABEL[inst.kind]} · {REGIONS[inst.region] ?? inst.region}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {running && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="border-border bg-transparent"
                onClick={() => stop(inst.id)}
              >
                <Square className="size-3.5" /> Stop
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="border-border bg-transparent"
                onClick={() => reboot(inst.id)}
              >
                <RotateCw className="size-3.5" /> Reboot
              </Button>
            </>
          )}
          {inst.status === "stopped" && (
            <Button size="sm" onClick={() => start(inst.id)}>
              <Play className="size-3.5" /> Start
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            className="border-border bg-transparent text-destructive hover:text-destructive"
            onClick={onDestroy}
            disabled={busy}
          >
            <Trash2 className="size-3.5" /> Destroy
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* left: connection + metrics */}
        <div className="space-y-4 lg:col-span-2">
          <div className="border-grad rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium">Connection</h2>
            <div className="mt-3 space-y-3">
              <CopyField label="SSH" value={ssh} disabled={!running} />
              <CopyField label="IPv4" value={inst.ipv4 ?? "—"} disabled={!inst.ipv4} />
              <CopyField label="IPv6" value={running ? ipv6 : "—"} disabled={!running} />
              <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-white/[0.02] px-3 py-2">
                <span className="font-mono text-xs text-muted-foreground">
                  root password
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm">
                    {showPw ? "x9F2-qLm8-7Kd0" : "••••••••••••"}
                  </span>
                  <button
                    onClick={() => setShowPw((v) => !v)}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="toggle password"
                  >
                    {showPw ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="border-grad rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium">Metrics</h2>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Metric
                icon={Cpu}
                label="CPU"
                value={running ? "42%" : "—"}
                data={running ? CPU_SERIES : [0, 0, 0]}
              />
              <Metric
                icon={ArrowDownUp}
                label="Network"
                value={running ? "128 MB/s" : "—"}
                data={running ? NET_SERIES : [0, 0, 0]}
              />
            </div>
          </div>
        </div>

        {/* right: details + attestation */}
        <div className="space-y-4">
          <div className="border-grad rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-medium">Details</h2>
            <div className="mt-2 divide-y divide-border">
              <Row label="Status" value={<StatusBadge status={inst.status} />} />
              <Row label="Type" value={KIND_LABEL[inst.kind]} />
              <Row label="Region" value={REGIONS[inst.region] ?? inst.region} />
              <Row label="Image" value={<span className="font-mono text-xs">{inst.image}</span>} />
              {o ? (
                <>
                  <Row label="vCPU" value={o.vcpu} />
                  <Row label="Memory" value={`${o.ram} GB`} />
                  <Row label="Storage" value={o.disk} />
                  {o.gpu ? (
                    <Row
                      label="GPU"
                      value={`${o.gpu.count}× ${o.gpu.model} ${o.gpu.vram}GB`}
                    />
                  ) : null}
                  <Row label="Arch" value={o.arch} />
                </>
              ) : null}
              <Row label="Created" value={timeAgo(inst.createdAt)} />
              <Row
                label="Price"
                value={
                  <span className="tabular-nums">
                    ${inst.priceHr.toFixed(2)}
                    <span className="text-muted-foreground">/hr</span>
                  </span>
                }
              />
            </div>
          </div>

          {inst.confidential ? (
            <div className="rounded-xl border border-brand/30 bg-card p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-brand" />
                <h2 className="text-sm font-medium">Attestation</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Intel TDX + NVIDIA confidential GPU. Verified at boot.
              </p>
              <div className="mt-3 space-y-2 font-mono text-[11px]">
                <AttestRow k="proof_of_cloud" v="true" ok />
                <AttestRow k="mrtd" v="a1f3…9c2e" />
                <AttestRow k="rtmr0" v="7b40…1d88" />
                <AttestRow k="rtmr3" v="0c9a…ff21" />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 w-full border-border bg-transparent"
                onClick={() => toast.success("Attestation verified ✓")}
              >
                Verify attestation
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function CopyField({
  label,
  value,
  disabled,
}: {
  label: string;
  value: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-white/[0.02] px-3 py-2">
      <span className="font-mono text-xs text-muted-foreground">{label}</span>
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate font-mono text-sm">{value}</span>
        <button
          onClick={() => !disabled && copy(value, label)}
          disabled={disabled}
          className="shrink-0 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
          aria-label={`copy ${label}`}
        >
          <Copy className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  data,
}: {
  icon: typeof Cpu;
  label: string;
  value: string;
  data: number[];
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Icon className="size-3.5" /> {label}
        </span>
        <span className="text-sm font-medium tabular-nums">{value}</span>
      </div>
      <AreaChart data={data} className="mt-3 h-16 w-full" />
    </div>
  );
}

function AttestRow({ k, v, ok }: { k: string; v: string; ok?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{k}</span>
      <span className={ok ? "text-brand" : "text-foreground"}>{v}</span>
    </div>
  );
}

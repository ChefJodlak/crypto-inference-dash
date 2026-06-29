import { Cpu, Server, Box, Lock } from "lucide-react";
import type { Kind } from "@/lib/fleet";
import { cn } from "@/lib/utils";

const MAP: Record<Kind, typeof Cpu> = {
  gpu: Cpu,
  bare_metal: Server,
  vm: Box,
  cvm: Lock,
};

export function KindIcon({
  kind,
  className,
  tile,
}: {
  kind: Kind;
  className?: string;
  tile?: boolean;
}) {
  const Icon = MAP[kind];
  if (!tile) return <Icon className={className} />;
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg border border-border",
        kind === "cvm" ? "bg-brand/10 text-brand" : "bg-white/[0.04] text-foreground",
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

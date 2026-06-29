import type { InstanceStatus } from "@/lib/fleet";

const MAP: Record<
  InstanceStatus,
  { label: string; dot: string; text: string; pulse?: boolean }
> = {
  running: { label: "running", dot: "bg-brand", text: "text-brand", pulse: true },
  provisioning: { label: "provisioning", dot: "bg-[#e2b341]", text: "text-[#e2b341]", pulse: true },
  rebooting: { label: "rebooting", dot: "bg-[#e2b341]", text: "text-[#e2b341]", pulse: true },
  stopped: { label: "stopped", dot: "bg-muted-foreground", text: "text-muted-foreground" },
  error: { label: "error", dot: "bg-destructive", text: "text-destructive" },
};

export function StatusBadge({ status }: { status: InstanceStatus }) {
  const s = MAP[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px]">
      <span className={`size-1.5 rounded-full ${s.dot} ${s.pulse ? "live-dot" : ""}`} />
      <span className={s.text}>{s.label}</span>
    </span>
  );
}

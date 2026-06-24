import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Window({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-grad overflow-hidden rounded-xl border border-border bg-[#0c0d0f] shadow-[0_30px_90px_-28px_rgba(0,0,0,0.8)]",
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        {title ? (
          <span className="ml-2 font-mono text-xs text-muted-foreground">
            {title}
          </span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

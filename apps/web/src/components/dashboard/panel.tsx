import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({
  title,
  icon: Icon,
  action,
  children,
  flush,
  className,
}: {
  title: string;
  icon?: ComponentType<{ className?: string }>;
  action?: ReactNode;
  children: ReactNode;
  /** remove body padding (for edge-to-edge lists/tables) */
  flush?: boolean;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "border-grad overflow-hidden rounded-xl border border-border bg-card",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
        <div className="flex items-center gap-2.5">
          {Icon ? (
            <span className="grid size-6 place-items-center rounded-md border border-border bg-white/[0.03] text-muted-foreground">
              <Icon className="size-3.5" />
            </span>
          ) : null}
          <h2 className="text-sm font-medium">{title}</h2>
        </div>
        {action}
      </div>
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

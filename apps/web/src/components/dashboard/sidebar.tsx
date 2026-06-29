"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactElement } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAccount } from "@/components/providers";
import { useFleet } from "@/components/dashboard/fleet-store";
import { shortAddress } from "@/lib/privy";
import {
  LayoutGrid,
  Server,
  Boxes,
  Sparkles,
  Wallet,
  Settings,
  Terminal,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  LogOut,
} from "lucide-react";

const groups = [
  {
    label: "Platform",
    items: [
      { label: "Overview", href: "/dashboard", icon: LayoutGrid },
      { label: "Marketplace", href: "/dashboard/marketplace", icon: Boxes },
      { label: "Servers", href: "/dashboard/servers", icon: Server },
      { label: "Inference", href: "/dashboard/inference", icon: Sparkles },
    ],
  },
  {
    label: "Account",
    items: [
      { label: "Billing", href: "/dashboard/billing", icon: Wallet },
      { label: "Settings", href: "/dashboard/settings", icon: Settings },
    ],
  },
];

const STORAGE_KEY = "obscura:sidebar-collapsed";

/** Wraps an option in a right-side tooltip — only when the rail is collapsed
 *  (when expanded the label is already visible, so a tooltip is redundant). */
function SidebarTip({
  show,
  label,
  children,
}: {
  show: boolean;
  label: string;
  children: ReactElement;
}) {
  if (!show) return children;
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent
        side="right"
        sideOffset={14}
        className="pointer-events-none"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { address, email, configured, logout } = useAccount();
  const { balance } = useFleet();
  // server + first client render are always expanded → no hydration mismatch;
  // the stored preference is applied in the effect below.
  const [collapsed, setCollapsed] = useState(false);

  function copyAddress() {
    if (!address) return;
    navigator.clipboard?.writeText(address);
    toast.success("Address copied");
  }

  useEffect(() => {
    if (localStorage.getItem(STORAGE_KEY) === "1") setCollapsed(true);
  }, []);

  function toggle() {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  return (
    <TooltipProvider delay={150}>
      <div
        className={cn(
          "relative z-10 hidden shrink-0 transition-[width] duration-200 ease-out md:block",
          collapsed ? "w-[68px]" : "w-64",
        )}
      >
        <aside className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-[#0b0c0e] shadow-[0_24px_70px_-30px_rgba(0,0,0,0.7)]">
          {/* header: brand */}
          <div
            className={cn(
              "flex border-b border-border py-3",
              collapsed ? "justify-center px-2" : "items-center gap-2.5 px-3",
            )}
          >
            <SidebarTip show={collapsed} label="Obscura · no-kyc cloud">
              <button
                type="button"
                className={cn(
                  "flex items-center gap-2.5 text-left transition-colors",
                  collapsed ? "justify-center" : "min-w-0 flex-1",
                )}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand text-brand-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">
                  <Terminal className="size-4" strokeWidth={2.5} />
                </span>
                {!collapsed && (
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold leading-tight tracking-tight">
                      Obscura
                    </span>
                    <span className="block truncate font-mono text-[11px] leading-tight text-muted-foreground">
                      no-kyc cloud
                    </span>
                  </span>
                )}
              </button>
            </SidebarTip>
          </div>

          {/* nav */}
          <nav
            className={cn(
              "flex flex-1 flex-col gap-6 overflow-y-auto py-3",
              collapsed ? "items-center px-2" : "px-3",
            )}
          >
            {groups.map((g, gi) => (
              <div key={g.label} className={collapsed ? "w-full" : undefined}>
                {collapsed ? (
                  gi > 0 ? (
                    <div className="mx-auto mb-3 h-px w-7 bg-border" />
                  ) : null
                ) : (
                  <p className="px-2.5 pb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                    {g.label}
                  </p>
                )}
                <div
                  className={cn(
                    "flex flex-col gap-1",
                    collapsed && "items-center",
                  )}
                >
                  {g.items.map((n) => {
                    const active =
                      n.href === "/dashboard"
                        ? pathname === "/dashboard"
                        : pathname.startsWith(n.href);
                    return (
                      <SidebarTip key={n.href} show={collapsed} label={n.label}>
                        <Link
                          href={n.href}
                          className={cn(
                            "flex items-center rounded-lg text-sm font-medium transition-colors",
                            collapsed
                              ? "size-10 justify-center"
                              : "gap-3 px-2.5 py-2",
                            active
                              ? "bg-brand/10 text-foreground ring-1 ring-inset ring-brand/25"
                              : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground",
                          )}
                        >
                          <n.icon
                            className={cn(
                              "size-[18px] shrink-0",
                              active ? "text-brand" : "text-muted-foreground/80",
                            )}
                          />
                          {!collapsed && n.label}
                        </Link>
                      </SidebarTip>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* account menu */}
          <div
            className={cn("border-t border-border", collapsed ? "p-2" : "p-2.5")}
          >
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label="Account menu"
                    className={cn(
                      "flex w-full items-center rounded-lg text-left transition-colors hover:bg-white/[0.04]",
                      collapsed ? "justify-center p-1.5" : "gap-2.5 px-2 py-2",
                    )}
                  />
                }
              >
                <span className="relative size-8 shrink-0 rounded-full bg-gradient-to-br from-brand/70 to-brand/10 ring-1 ring-border">
                  <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[#0b0c0e] bg-brand" />
                </span>
                {!collapsed && (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium leading-tight">
                        {shortAddress(address)}
                      </span>
                      <span className="block truncate font-mono text-[11px] leading-tight text-muted-foreground">
                        {balance.toFixed(2)} USDC
                      </span>
                    </span>
                    <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                  </>
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" sideOffset={10} className="w-56">
                <DropdownMenuLabel className="truncate font-mono text-[11px]">
                  {email ?? shortAddress(address)}
                </DropdownMenuLabel>
                <DropdownMenuItem onClick={copyAddress} disabled={!address}>
                  <Copy className="size-4" /> Copy address
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push("/dashboard/settings")}>
                  <Settings className="size-4" /> Settings
                </DropdownMenuItem>
                {configured ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onClick={() => logout()}>
                      <LogOut className="size-4" /> Log out
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>

        {/* floating collapse / expand handle, straddling the right border */}
        <Tooltip>
          <TooltipTrigger
            onClick={toggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="absolute -right-3 top-3.5 z-20 grid size-6 place-items-center rounded-full border border-border bg-[#0b0c0e] text-muted-foreground shadow-[0_2px_10px_-2px_rgba(0,0,0,0.7)] transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-foreground"
          >
            {collapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronLeft className="size-3.5" />
            )}
          </TooltipTrigger>
          <TooltipContent
            side="right"
            sideOffset={8}
            className="pointer-events-none"
          >
            {collapsed ? "Expand sidebar" : "Collapse sidebar"}
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}

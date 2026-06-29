import type { ReactNode } from "react";
import { FleetProvider } from "@/components/dashboard/fleet-store";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { Toaster } from "@/components/ui/sonner";
import { AuthGate } from "@/components/auth/auth-gate";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <FleetProvider>
      <div className="flex h-screen gap-2.5 overflow-hidden bg-[#060708] p-2.5">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-[#0b0c0e] shadow-[0_24px_70px_-30px_rgba(0,0,0,0.7)]">
          <Topbar />
          <main className="relative flex-1 overflow-y-auto">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden">
              <div className="glow-brand absolute inset-x-0 -top-10 h-44 opacity-40" />
            </div>
            <div className="relative">{children}</div>
          </main>
        </div>
      </div>
        <Toaster position="bottom-right" />
      </FleetProvider>
    </AuthGate>
  );
}

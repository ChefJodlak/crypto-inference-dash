"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { label: "Compute", href: "#compute" },
  { label: "Marketplace", href: "#marketplace" },
  { label: "Inference", href: "#inference" },
  { label: "Pricing", href: "#pricing" },
  { label: "Docs", href: "#faq" },
];

export function SiteMark() {
  return (
    <a href="#top" className="flex items-center gap-2.5">
      <span className="grid size-6 place-items-center rounded-md border border-border bg-white/[0.04]">
        <span className="size-1.5 rounded-full bg-brand" />
      </span>
      <span className="text-[15px] font-medium tracking-tight text-foreground">
        Obscura
      </span>
    </a>
  );
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div
        className={cn(
          "transition-colors duration-300",
          scrolled
            ? "border-b border-border bg-background/70 backdrop-blur-xl"
            : "border-b border-transparent",
        )}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <SiteMark />

          <nav className="hidden items-center gap-8 md:flex">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="hidden h-8 text-muted-foreground hover:text-foreground sm:inline-flex"
            >
              Sign in
            </Button>
            <Button size="sm" className="h-8 px-3.5 font-medium">
              Launch console
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}

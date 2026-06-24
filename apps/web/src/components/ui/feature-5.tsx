"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  HiMiniSquares2X2,
  HiMiniClock,
  HiMiniExclamationTriangle,
} from "react-icons/hi2";
import { ArrowRight } from "lucide-react";

const caps = [
  {
    icon: HiMiniSquares2X2,
    title: "Drop-in API",
    desc: "Swap the base URL, keep your existing SDK.",
  },
  {
    icon: HiMiniClock,
    title: "Smart routing",
    desc: "Auto-route by price or latency, or pin a route.",
  },
  {
    icon: HiMiniExclamationTriangle,
    title: "Attested responses",
    desc: "Verify the hardware TEE on confidential routes.",
  },
];

function StepHead({ label, step }: { label: string; step: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
        {label}
      </span>
      <span className="font-mono text-[11px] text-muted-foreground">{step}</span>
    </div>
  );
}

function Connector() {
  return (
    <div className="flex shrink-0 items-center justify-center py-1 lg:py-0">
      <ArrowRight className="size-5 rotate-90 text-muted-foreground/50 lg:rotate-0" />
    </div>
  );
}

export default function Features5() {
  return (
    <section className="bg-background w-full py-20">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-1 text-sm text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-brand" />
            Host &amp; call LLMs
          </span>
          <h2 className="mt-5 text-4xl font-semibold tracking-tight sm:text-5xl">
            OpenAI-compatible inference
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Point your client at one endpoint and route to the cheapest or
            fastest backend automatically — or pin a confidential route nobody
            can see.
          </p>
        </div>

        {/* request → routing → response pipeline */}
        <div className="mt-14 flex flex-col items-stretch gap-2 lg:flex-row lg:items-center lg:gap-3">
          <Card className="flex-1 rounded-xl border-border bg-card p-0">
            <CardContent className="space-y-3 p-5">
              <StepHead label="Incoming request" step="01" />
              <div className="text-lg font-medium">chat.completions</div>
              <div className="flex gap-2 text-[10px]">
                <span className="rounded-md bg-brand/10 px-2 py-0.5 text-brand">
                  Streaming
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                  /v1
                </span>
              </div>
              <div className="space-y-1 font-mono text-xs text-muted-foreground">
                <div>model: llama-3.3-70b</div>
                <div>region: auto</div>
                <div>pay: USDC</div>
              </div>
            </CardContent>
          </Card>

          <Connector />

          <Card className="flex-1 rounded-xl border-border bg-card p-0">
            <CardContent className="space-y-3 p-5">
              <StepHead label="Routing layer" step="02" />
              <div className="text-lg font-medium">
                Cheapest · fastest · confidential
              </div>
              <div className="flex h-2 w-full gap-1 overflow-hidden rounded-full">
                <div className="w-1/2 bg-brand" />
                <div className="w-[30%] bg-muted-foreground/50" />
                <div className="w-[20%] bg-muted-foreground/25" />
              </div>
              <div className="flex gap-4 font-mono text-[10px] text-muted-foreground">
                <span>price</span>
                <span>latency</span>
                <span>TEE</span>
              </div>
            </CardContent>
          </Card>

          <Connector />

          <Card className="flex-1 rounded-xl border-border bg-card p-0">
            <CardContent className="space-y-3 p-5">
              <StepHead label="Response" step="03" />
              <div className="text-lg font-medium">Attested</div>
              <p className="text-sm text-muted-foreground">
                Tokens streamed back, signed by the hardware TEE.
              </p>
              <div className="flex gap-2 text-[10px]">
                <span className="rounded-md bg-brand/10 px-2 py-0.5 text-brand">
                  Verified
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 text-muted-foreground">
                  Confidential
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* capabilities */}
        <div className="mx-auto mt-14 grid max-w-4xl gap-8 sm:grid-cols-3">
          {caps.map((c) => (
            <div key={c.title} className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
                <c.icon className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-medium">{c.title}</div>
                <div className="text-xs text-muted-foreground">{c.desc}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-12 flex justify-center">
          <Button className="rounded-md px-6">
            Open the playground
            <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}

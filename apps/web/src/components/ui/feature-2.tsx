"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export default function Features2() {
  return (
    <section className="theme-injected bg-background w-full py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-2">
        <div className="space-y-6">
          <div className="text-muted-foreground bg-muted/50 inline-flex w-fit items-center gap-2 rounded-lg px-3 py-1 text-sm">
            <span className="bg-primary h-2 w-2 rounded-full" />
            One marketplace
          </div>

          <h2 className="text-5xl leading-tight font-semibold tracking-tight">
            Compare everything, deploy anything
          </h2>

          <p className="text-muted-foreground max-w-lg">
            Normalized specs and live pricing for bare-metal, GPUs and models —
            sortable by price, latency or stock, paid in stablecoin.
          </p>

          <div className="flex gap-2">
            <Accordion className="flex w-full flex-col gap-2">
              <AccordionItem
                value="item-1"
                className="bg-muted/50 rounded-lg border-none! px-4"
              >
                <AccordionTrigger className="text-sm hover:no-underline">
                  How fast can I deploy?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground pb-3 text-sm">
                  Most servers and GPUs are running in about 30 seconds.
                  Confidential GPUs take a little longer while the TEE attests.
                </AccordionContent>
              </AccordionItem>

              <AccordionItem
                value="item-2"
                className="bg-muted/50 border-b-none flex-1 rounded-lg px-4"
              >
                <AccordionTrigger className="text-sm hover:no-underline">
                  Can I pay in crypto?
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground pb-3 text-sm">
                  Yes — fund a balance in USDC, BTC or ETH and every instance is
                  metered per-second against it.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          <Button className="rounded-sm px-6 shadow-[inset_0_0px_2px_0px_rgba(0,0,0,0.1),inset_0_0px_4px_0px_rgba(0,0,0,0.1)]">
            Browse the catalog
          </Button>
        </div>

        <div className="bg-muted dark:bg-card/50 relative flex justify-center rounded-xl p-8 shadow-[inset_0_0px_4px_0px_rgba(0,0,0,0.1)] dark:shadow-[inset_0_0px_4px_0px_rgba(0,0,0,1)]">
          <div className="relative h-[380px] w-full max-w-md">
            <Card className="bg-background/80 dark:bg-card/80 ring-border/50 absolute top-0 left-0 w-[260px] rounded-lg p-0 shadow-md backdrop-blur-md">
              <CardContent className="space-y-2 p-4">
                <div className="text-muted-foreground text-xs">
                  Performance Overview
                </div>

                <div className="text-2xl font-semibold">
                  72<span className="text-muted-foreground text-sm">%</span>
                </div>

                <div className="flex gap-2 text-[10px]">
                  <span className="rounded-md bg-green-200 px-2 py-0.5 text-green-700">
                    Improving
                  </span>
                  <span className="rounded-md bg-blue-200 px-2 py-0.5 text-blue-700">
                    Stable
                  </span>
                </div>

                <div className="text-muted-foreground space-y-1 text-xs">
                  <div>Tasks Completed: 124</div>
                  <div>Avg Focus Time: 3.2h</div>
                  <div>Efficiency: +12%</div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-background/90 dark:bg-card/80 ring-border/50 absolute top-28 right-0 z-50 w-[240px] rounded-lg p-0 shadow-lg backdrop-blur-md">
              <CardContent className="space-y-3 p-4">
                <div className="text-muted-foreground text-xs">
                  Activity Breakdown
                </div>

                <div className="text-muted-foreground text-sm">
                  <span className="text-foreground font-medium">
                    6h 45m tracked
                  </span>{" "}
                  today
                </div>

                <div className="flex h-2 w-full gap-1">
                  <div className="w-[40%] rounded-full bg-emerald-400" />
                  <div className="w-[35%] rounded-full bg-blue-400" />
                  <div className="w-[25%] rounded-full bg-orange-400" />
                </div>

                <div className="text-muted-foreground flex gap-3 text-[10px]">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Deep Work
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-blue-400" />
                    Collaboration
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-orange-400" />
                    Breaks
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-background/90 dark:bg-card/80 ring-border/50 absolute bottom-8 left-10 w-[260px] rounded-lg p-0 shadow-lg backdrop-blur-md">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Insights Summary</span>
                  <span className="text-muted-foreground text-xs">Updated</span>
                </div>

                <div className="text-muted-foreground text-sm">
                  <span className="text-foreground font-medium">
                    +18% productivity
                  </span>{" "}
                  this week
                </div>

                <div className="flex gap-2 text-[10px]">
                  <span className="rounded-md bg-green-200 px-2 py-0.5 text-green-700">
                    Growth
                  </span>
                  <span className="rounded-md bg-purple-200 px-2 py-0.5 text-purple-700">
                    Optimized
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </section>
  );
}

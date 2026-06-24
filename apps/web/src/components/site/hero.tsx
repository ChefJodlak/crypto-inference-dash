"use client";

import { motion, type Variants } from "motion/react";
import { Button } from "@/components/ui/button";
import { ConsolePreview } from "@/components/site/console-preview";
import { ArrowRight } from "lucide-react";

const EASE = [0.16, 1, 0.3, 1] as const;

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-grid" />
        <div className="glow-brand absolute inset-x-0 top-0 h-[620px]" />
      </div>

      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className="mx-auto max-w-3xl px-6 pt-40 pb-14 text-center sm:pt-44"
      >
        <motion.a
          variants={item}
          href="#compute"
          className="group inline-flex items-center gap-2 rounded-full border border-border bg-white/[0.03] py-1 pl-1 pr-3 text-[13px] text-muted-foreground transition-colors hover:border-white/15"
        >
          <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[11px] font-medium text-brand">
            New
          </span>
          Confidential GPUs, now inside a TEE
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
        </motion.a>

        <motion.h1
          variants={item}
          className="mt-6 text-balance text-5xl font-semibold leading-[1.04] tracking-tight sm:text-6xl lg:text-[68px]"
        >
          Compute that never
          <br />
          asks who you are.
        </motion.h1>

        <motion.p
          variants={item}
          className="mx-auto mt-6 max-w-xl text-balance text-lg leading-relaxed text-muted-foreground"
        >
          Bare-metal, GPUs and serverless inference behind one API. Compare
          everything, deploy in seconds, and pay from your wallet — no accounts
          to verify, no identity to hand over.
        </motion.p>

        <motion.div
          variants={item}
          className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Button size="lg" className="group h-11 px-5 font-medium">
            Start deploying
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-11 border-border bg-transparent px-5 font-medium hover:bg-white/[0.04]"
          >
            Read the docs
          </Button>
        </motion.div>

        <motion.p
          variants={item}
          className="mt-6 font-mono text-xs text-muted-foreground"
        >
          no KYC · per-second billing · USDC · BTC · ETH
        </motion.p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: EASE, delay: 0.45 }}
        className="relative mx-auto max-w-6xl px-6 pb-24"
      >
        <div className="glow-brand pointer-events-none absolute inset-x-10 -top-10 h-40" />
        <ConsolePreview />
      </motion.div>
    </section>
  );
}

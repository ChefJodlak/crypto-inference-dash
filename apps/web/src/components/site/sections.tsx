import { Reveal, RevealGroup, RevealItem } from "@/components/site/reveal";
import { Window } from "@/components/site/frame";
import { SiteMark } from "@/components/site/nav";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ArrowRight, Check } from "lucide-react";
import Bento7 from "@/components/ui/bento-7";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
      {children}
    </span>
  );
}

/* ───────────────────────── trust strip ───────────────────────── */

const stats = [
  { v: "0", l: "identity checks" },
  { v: "~30s", l: "median deploy" },
  { v: "5+", l: "GPU classes" },
  { v: "6", l: "tokens accepted" },
];

export function TrustStrip() {
  return (
    <section className="border-y border-border">
      <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-border sm:grid-cols-4 [&>*]:border-t-0">
        {stats.map((s, i) => (
          <div
            key={s.l}
            className={`px-6 py-8 text-center ${i >= 2 ? "border-t border-border sm:border-t-0" : ""}`}
          >
            <dt className="text-2xl font-semibold tracking-tight">{s.v}</dt>
            <dd className="mt-1 text-sm text-muted-foreground">{s.l}</dd>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ───────────────────────── features (bento) ───────────────────────── */

export function Features() {
  return (
    <section id="compute" className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
      <Reveal className="max-w-2xl">
        <Eyebrow>Why Obscura</Eyebrow>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
          Infrastructure that minds its own business.
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
          Everything you need to run servers, GPUs and models — without the parts
          you never asked for: the forms, the verification, the paper trail.
        </p>
      </Reveal>

      <Reveal delay={0.1} className="mt-12">
        <Bento7 />
      </Reveal>
    </section>
  );
}

/* ───────────────────────── showcase (alternating) ───────────────────────── */

export function Showcase() {
  return (
    <section id="marketplace" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
        {/* row 1 — marketplace */}
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <Eyebrow>The marketplace</Eyebrow>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              Every instance, ranked in one view.
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              Normalized specs and live pricing for bare-metal, GPUs and models —
              sortable by price, latency or stock, priced in stablecoin. Deploy
              any of it without learning a new console.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Live stock and per-region availability",
                "Filter by GPU, VRAM, region or confidentiality",
                "Compare cost per hour across the whole network",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm text-muted-foreground">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.1}>
            <CatalogFrame />
          </Reveal>
        </div>

        {/* row 2 — inference */}
        <div id="inference" className="mt-28 grid items-center gap-12 lg:grid-cols-2">
          <Reveal className="lg:order-2">
            <Eyebrow>Host &amp; call LLMs</Eyebrow>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              OpenAI-compatible inference.
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              Point your existing client at one endpoint and route to the cheapest
              or fastest backend automatically — or pin a confidential route that
              proves, cryptographically, that nobody saw your prompt.
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Swap the base URL, keep your SDK",
                "Per-token billing in stablecoin",
                "Attested responses on confidential routes",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm text-muted-foreground">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={0.1} className="lg:order-1">
            <CodeFrame />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function CatalogFrame() {
  const rows = [
    { n: "H100", s: "80GB · 32 vCPU", tag: "in stock", price: "2.40" },
    { n: "H200", s: "141GB · TDX", tag: "TEE", price: "3.50" },
    { n: "A100", s: "80GB · 32 vCPU", tag: "in stock", price: "1.50" },
    { n: "L40S", s: "48GB · 16 vCPU", tag: "in stock", price: "1.10" },
  ];
  return (
    <Window title="marketplace">
      <div className="flex flex-wrap gap-2 border-b border-border px-4 py-3">
        {["GPU", "In stock", "Confidential", "≥ 80GB"].map((c, i) => (
          <span
            key={c}
            className={`rounded-md border px-2.5 py-1 font-mono text-[11px] ${
              i === 0
                ? "border-white/15 bg-white/[0.06] text-foreground"
                : "border-border text-muted-foreground"
            }`}
          >
            {c}
          </span>
        ))}
      </div>
      <div className="p-1.5">
        {rows.map((r) => (
          <div
            key={r.n}
            className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 transition-colors hover:bg-white/[0.03]"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium">{r.n}</p>
              <p className="font-mono text-[11px] text-muted-foreground">{r.s}</p>
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                r.tag === "TEE"
                  ? "border-brand/30 bg-brand/10 text-brand"
                  : "border-border text-muted-foreground"
              }`}
            >
              {r.tag}
            </span>
            <span className="w-16 text-right text-sm tabular-nums">
              <span className="font-medium">${r.price}</span>
              <span className="text-[11px] text-muted-foreground">/hr</span>
            </span>
          </div>
        ))}
      </div>
    </Window>
  );
}

function CodeFrame() {
  return (
    <Window title="chat.py">
      <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-relaxed text-muted-foreground">
        <code>
          <span className="text-foreground">from</span> openai{" "}
          <span className="text-foreground">import</span> OpenAI{"\n\n"}
          client = OpenAI({"\n"}
          {"  "}base_url=<span className="text-brand">&quot;https://api.obscura.sh/v1/inference&quot;</span>,{"\n"}
          {"  "}api_key=<span className="text-foreground/70">&quot;sk_live_••••&quot;</span>,{"\n"}
          ){"\n\n"}
          r = client.chat.completions.create({"\n"}
          {"  "}model=<span className="text-brand">&quot;llama-3.3-70b&quot;</span>,{"\n"}
          {"  "}extra_body=&#123;<span className="text-foreground">&quot;route&quot;</span>: <span className="text-brand">&quot;confidential&quot;</span>&#125;,{"\n"}
          {"  "}messages=[&#123;<span className="text-foreground">&quot;role&quot;</span>: <span className="text-brand">&quot;user&quot;</span>, ...&#125;],{"\n"}
          ){"\n\n"}
          <span className="text-foreground/40"># → attested by hardware TEE ✓</span>
        </code>
      </pre>
    </Window>
  );
}

/* ───────────────────────── privacy band ───────────────────────── */

const tokens = ["USDC", "USDT", "BTC", "ETH", "SOL", "DAI"];

export function Privacy() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
      <div className="border-grad relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-14 sm:px-12">
        <div className="glow-brand pointer-events-none absolute inset-x-0 -top-10 h-40" />
        <div className="relative grid gap-12 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <Eyebrow>Privacy by default</Eyebrow>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
              Your workload. Your wallet. Nobody&apos;s business.
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
              We do not ask who you are, and we price in the currency that does
              not either. Fund a balance, spend it per-second, walk away whenever.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              {tokens.map((t) => (
                <span
                  key={t}
                  className="rounded-md border border-border bg-white/[0.02] px-3 py-1.5 font-mono text-sm text-muted-foreground"
                >
                  {t}
                </span>
              ))}
            </div>
          </Reveal>

          <RevealGroup className="grid gap-3 sm:grid-cols-2">
            {[
              { t: "Zero KYC", d: "No identity checks at sign-up or scale-up." },
              { t: "Prepaid balance", d: "Spend only what you fund — no surprise bills." },
              { t: "Bring your own keys", d: "Use your own keys, billed direct." },
              { t: "Verifiable TEE", d: "Attestation on every confidential instance." },
            ].map((f) => (
              <RevealItem key={f.t}>
                <div className="h-full rounded-xl border border-border bg-white/[0.02] p-5">
                  <h3 className="text-[15px] font-medium tracking-tight">{f.t}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {f.d}
                  </p>
                </div>
              </RevealItem>
            ))}
          </RevealGroup>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── faq ───────────────────────── */

const faqs = [
  {
    q: "Do you really not require KYC?",
    a: "Correct. You create an API key and fund a crypto balance — there is no identity verification, email confirmation or document upload at any point. Everything runs behind our own accounts, so there is nothing for you to verify.",
  },
  {
    q: "How do payments work?",
    a: "You top up a prepaid balance in USDC, USDT, BTC, ETH, SOL or DAI. Usage is metered per-second (compute) or per-token (inference) and drawn from that balance. When it runs low, instances are paused before you go negative.",
  },
  {
    q: "Is the confidential compute real?",
    a: "Yes. Confidential instances run on Intel TDX with NVIDIA confidential GPUs. Each one produces a hardware attestation (TDX quote + GPU measurements) that you can verify independently — including on inference responses.",
  },
  {
    q: "Which regions are covered?",
    a: "Compute and inference span the EU, US, Asia and South America. Filter by price, latency or the jurisdiction you want your workload to live in.",
  },
  {
    q: "Can I bring my own keys?",
    a: "Yes — bring your own keys and we route requests through them, billed directly, while you keep the unified API and dashboard.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-6 py-24 sm:py-28">
      <Reveal>
        <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Questions, answered.
        </h2>
      </Reveal>
      <Reveal delay={0.08} className="mt-10">
        <Accordion className="w-full">
          {faqs.map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-border">
              <AccordionTrigger className="py-5 text-left text-base font-medium hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Reveal>
    </section>
  );
}

/* ───────────────────────── CTA + footer ───────────────────────── */

export function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-6 pb-24">
      <div className="border-grad relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-20 text-center">
        <div className="glow-brand pointer-events-none absolute inset-x-0 -top-16 h-56" />
        <Reveal className="relative mx-auto max-w-xl">
          <h2 className="text-4xl font-semibold tracking-tight sm:text-5xl">
            Deploy in a minute.
            <br />
            Tell us nothing.
          </h2>
          <p className="mx-auto mt-5 max-w-md text-lg text-muted-foreground">
            Fund a balance, grab an API key, and spin up your first server or GPU —
            anonymously, in crypto, right now.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" className="group h-11 px-5 font-medium">
              Launch the console
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-11 border-border bg-transparent px-5 font-medium hover:bg-white/[0.04]"
            >
              Read the docs
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const footerCols = [
  { title: "Compute", links: ["GPUs", "Bare metal", "Confidential CVMs", "Regions"] },
  { title: "Inference", links: ["Models", "Playground", "API reference", "Deployments"] },
  { title: "Platform", links: ["Pricing", "Status", "Changelog", "SDK"] },
  { title: "Company", links: ["Docs", "Privacy", "Terms", "Contact"] },
];

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_repeat(4,1fr)]">
          <div>
            <SiteMark />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Anonymous compute marketplace. Servers, GPUs and LLMs — no KYC,
              paid in crypto.
            </p>
            <p className="mt-5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
              <span className="live-dot size-1.5 rounded-full bg-brand" />
              all systems operational
            </p>
          </div>
          {footerCols.map((c) => (
            <div key={c.title}>
              <h4 className="text-sm font-medium text-foreground">{c.title}</h4>
              <ul className="mt-4 space-y-2.5">
                {c.links.map((l) => (
                  <li key={l}>
                    <a href="#" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-14 flex flex-col items-center justify-between gap-4 border-t border-border pt-8 sm:flex-row">
          <p className="font-mono text-xs text-muted-foreground">
            © 2026 Obscura — placeholder brand, not a real service.
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            no KYC · crypto-native · confidential by design
          </p>
        </div>
      </div>
    </footer>
  );
}

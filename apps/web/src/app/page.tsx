import Hero15 from "@/components/ui/hero-15";
import Stats2 from "@/components/ui/stats-2";
import Features2 from "@/components/ui/feature-2";
import Features5 from "@/components/ui/feature-5";
import { Faq1 } from "@/components/ui/faq-1";
import CTASection from "@/components/ui/cta-2";
import { Footer4 } from "@/components/ui/footer-4";
import { Features } from "@/components/site/sections";

const faqs = [
  {
    id: "1",
    question: "Do you really not require KYC?",
    answer:
      "Correct. You create an API key and fund a crypto balance — there is no identity verification, email confirmation or document upload at any point.",
  },
  {
    id: "2",
    question: "How do payments work?",
    answer:
      "Top up a prepaid balance in USDC, USDT, BTC, ETH, SOL or DAI. Usage is metered per-second (compute) or per-token (inference) and drawn from that balance.",
  },
  {
    id: "3",
    question: "Is the confidential compute real?",
    answer:
      "Yes. Confidential instances run on Intel TDX with NVIDIA confidential GPUs and produce a hardware attestation you can verify independently.",
  },
  {
    id: "4",
    question: "Which regions are covered?",
    answer:
      "Compute and inference span the EU, US, Asia and South America. Filter by price, latency or the jurisdiction you want your workload to live in.",
  },
  {
    id: "5",
    question: "Can I bring my own keys?",
    answer:
      "Yes — bring your own keys and we route requests through them, billed directly, while you keep the unified API and dashboard.",
  },
];

export default function Home() {
  return (
    <main className="relative">
      <Hero15
        brandName="Obscura"
        navLinks={[
          { label: "Compute", href: "#compute" },
          { label: "Marketplace", href: "#marketplace" },
          { label: "Inference", href: "#inference" },
          { label: "Pricing", href: "#pricing" },
          { label: "Docs", href: "#faq" },
        ]}
        headingLine1="Servers, GPUs & LLMs"
        headingLine2="no KYC, paid in crypto"
        description="One marketplace for bare-metal, GPUs and serverless inference. Deploy in seconds, settle in USDC, BTC or ETH — no identity to hand over."
        primaryCtaLabel="Start deploying"
        primaryCtaHref="/dashboard/marketplace"
        secondaryCtaLabel="Read the docs"
        secondaryCtaHref="#faq"
        signupLabel="Launch console"
        signupHref="/dashboard"
        trustedEyebrow="No KYC · pay in crypto · deploy in seconds"
        trustedBrands={[]}
      />

      <Stats2 />

      <Features />

      <div id="marketplace">
        <Features2 />
      </div>

      <div id="inference">
        <Features5 />
      </div>

      <div id="faq">
        <Faq1 badge="FAQ" title="Questions, answered." faqs={faqs} />
      </div>

      <div id="pricing">
        <CTASection
          badge="Get started"
          headingLine1="Deploy in a minute."
          headingHighlight="Tell us nothing."
          subtext="Fund a balance, grab an API key, and spin up your first server or GPU — anonymously, in crypto, right now."
          primaryCTA={{ label: "Launch the console", href: "/dashboard" }}
          secondaryCTA={{ label: "Read the docs", href: "#faq" }}
        />
      </div>

      <Footer4
        brandName="Obscura"
        tagline="Anonymous compute, paid in crypto."
        description="Servers, GPUs and LLMs behind one API — no KYC, settled from your wallet."
        newsletterTitle="Stay in the loop"
        newsletterSubtitle="Occasional product updates. No spam, unsubscribe anytime."
        copyright="© 2026 Obscura — placeholder brand, not a real service."
        linkGroups={[
          { title: "Compute", links: [{ label: "GPUs", href: "#" }, { label: "Bare metal", href: "#" }, { label: "Confidential CVMs", href: "#" }] },
          { title: "Inference", links: [{ label: "Models", href: "#" }, { label: "Playground", href: "#" }, { label: "API reference", href: "#" }] },
          { title: "Platform", links: [{ label: "Pricing", href: "#pricing" }, { label: "Status", href: "#" }, { label: "Docs", href: "#faq" }] },
        ]}
        legalLinks={[{ label: "Privacy", href: "#" }, { label: "Terms", href: "#" }]}
      />
    </main>
  );
}

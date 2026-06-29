// Client for the Obscura marketplace API (apps/api — FastAPI).
// The API's /v1/offerings payload is a superset of the local Offering type, so
// rows map straight through. Configure the base URL with NEXT_PUBLIC_OBSCURA_API.

import type { Offering } from "@/lib/fleet";

export const API_BASE =
  process.env.NEXT_PUBLIC_OBSCURA_API ?? "http://localhost:8787";

export interface ProviderStatus {
  id: string;
  name: string;
  planes: string[];
  status: "healthy" | "degraded" | "error" | "unconfigured";
  offerings: number;
  detail?: string | null;
}

export interface OfferingsResult {
  offerings: Offering[];
  providers: ProviderStatus[];
  stale: boolean;
  // "live" once any non-demo provider returns offerings; otherwise the API is
  // serving its built-in sample catalog.
  source: "live" | "sample";
}

export async function fetchOfferings(signal?: AbortSignal): Promise<OfferingsResult> {
  const res = await fetch(`${API_BASE}/v1/offerings?limit=500`, {
    signal,
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`GET /v1/offerings → ${res.status}`);
  const json = (await res.json()) as {
    data: Offering[];
    stale?: boolean;
    providers?: ProviderStatus[];
  };
  const providers = json.providers ?? [];
  const source: OfferingsResult["source"] = providers.some(
    (p) => p.id !== "demo" && p.offerings > 0,
  )
    ? "live"
    : "sample";
  return { offerings: json.data ?? [], providers, stale: !!json.stale, source };
}

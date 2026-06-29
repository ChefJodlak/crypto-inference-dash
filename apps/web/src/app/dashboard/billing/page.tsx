import { Wallet } from "lucide-react";

export default function BillingPage() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-32 text-center">
      <Wallet className="size-8 text-muted-foreground" />
      <h2 className="mt-4 text-lg font-medium">Billing &amp; usage</h2>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        Top up in crypto, track per-second spend and download usage. Coming soon.
      </p>
    </div>
  );
}

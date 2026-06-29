"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useFleet } from "@/components/dashboard/fleet-store";
import { REGIONS, specLabel, type Offering } from "@/lib/fleet";
import { ArrowRight, Lock } from "lucide-react";

const fieldCls =
  "w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring";

export function DeployDialog({
  offering,
  triggerClassName,
}: {
  offering: Offering;
  triggerClassName?: string;
}) {
  const { deploy } = useFleet();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [region, setRegion] = useState(offering.region);
  const [image, setImage] = useState(offering.images[0]);

  function onDeploy() {
    deploy(offering, { name, region, image });
    setOpen(false);
    toast.success(`Deploying ${offering.name}`, {
      description: "Your instance is provisioning — track it under Servers.",
    });
    router.push("/dashboard/servers");
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button size="sm" className={cn(triggerClassName)} />}
      >
        Deploy
        <ArrowRight className="size-3.5" />
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Deploy {offering.name}
            {offering.confidential ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand/10 px-2 py-0.5 text-[10px] font-medium text-brand">
                <Lock className="size-3" /> TEE
              </span>
            ) : null}
          </DialogTitle>
          <DialogDescription className="font-mono text-xs">
            {specLabel(offering)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="d-name">Name</Label>
            <Input
              id="d-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={offering.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="d-region">Region</Label>
              <select
                id="d-region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className={fieldCls}
              >
                {Object.entries(REGIONS).map(([k, v]) => (
                  <option key={k} value={k} className="bg-background">
                    {v} · {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="d-image">Image</Label>
              <select
                id="d-image"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                className={fieldCls}
              >
                {offering.images.map((img) => (
                  <option key={img} value={img} className="bg-background">
                    {img}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-white/[0.02] px-3 py-2.5 text-xs text-muted-foreground">
            Billed per-second at{" "}
            <span className="font-medium text-foreground">
              ${offering.priceHr.toFixed(2)}/hr
            </span>{" "}
            in USDC, drawn from your balance. No identity required.
          </div>
        </div>

        <DialogFooter>
          <DialogClose
            render={
              <Button variant="outline" className="border-border bg-transparent" />
            }
          >
            Cancel
          </DialogClose>
          <Button onClick={onDeploy}>
            Deploy · ${offering.priceHr.toFixed(2)}/hr
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

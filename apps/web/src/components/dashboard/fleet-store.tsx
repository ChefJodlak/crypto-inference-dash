"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import {
  SEED_INSTANCES,
  genId,
  randomIp,
  specLabel,
  type Instance,
  type Offering,
} from "@/lib/fleet";

export interface DeployConfig {
  name: string;
  region: string;
  image: string;
}

interface FleetCtx {
  instances: Instance[];
  balance: number;
  deploy: (offering: Offering, cfg: DeployConfig) => string;
  start: (id: string) => void;
  stop: (id: string) => void;
  reboot: (id: string) => void;
  destroy: (id: string) => void;
}

const Ctx = createContext<FleetCtx | null>(null);

export function FleetProvider({ children }: { children: ReactNode }) {
  const [instances, setInstances] = useState<Instance[]>(SEED_INSTANCES);
  const balance = 412.8;

  const patch = useCallback((id: string, p: Partial<Instance>) => {
    setInstances((cur) => cur.map((i) => (i.id === id ? { ...i, ...p } : i)));
  }, []);

  const deploy = useCallback(
    (o: Offering, cfg: DeployConfig) => {
      const id = genId();
      const inst: Instance = {
        id,
        name: cfg.name.trim() || o.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        offeringId: o.id,
        kind: o.kind,
        specLabel: specLabel(o),
        region: cfg.region,
        image: cfg.image,
        status: "provisioning",
        ipv4: null,
        priceHr: o.priceHr,
        confidential: o.confidential,
        createdAt: Date.now(),
      };
      setInstances((cur) => [inst, ...cur]);
      const delay = o.kind === "gpu" ? 3200 : 2000;
      setTimeout(() => patch(id, { status: "running", ipv4: randomIp() }), delay);
      return id;
    },
    [patch],
  );

  const start = useCallback(
    (id: string) => {
      patch(id, { status: "provisioning" });
      setTimeout(() => patch(id, { status: "running", ipv4: randomIp() }), 1800);
    },
    [patch],
  );

  const stop = useCallback((id: string) => patch(id, { status: "stopped" }), [patch]);

  const reboot = useCallback(
    (id: string) => {
      patch(id, { status: "rebooting" });
      setTimeout(() => patch(id, { status: "running" }), 1800);
    },
    [patch],
  );

  const destroy = useCallback(
    (id: string) => setInstances((cur) => cur.filter((i) => i.id !== id)),
    [],
  );

  return (
    <Ctx.Provider value={{ instances, balance, deploy, start, stop, reboot, destroy }}>
      {children}
    </Ctx.Provider>
  );
}

export function useFleet() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useFleet must be used within FleetProvider");
  return c;
}

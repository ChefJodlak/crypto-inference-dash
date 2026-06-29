// Mock domain model for the Obscura console. Mirrors docs/data-model.md, trimmed
// to what the dashboard UI needs. No backend — state lives client-side.

export type Kind = "gpu" | "bare_metal" | "vm" | "cvm";
export type Availability = "in_stock" | "low" | "out_of_stock";
export type InstanceStatus =
  | "provisioning"
  | "running"
  | "stopped"
  | "rebooting"
  | "error";

export interface Offering {
  id: string;
  name: string;
  kind: Kind;
  gpu?: { model: string; count: number; vram: number };
  vcpu: number;
  ram: number; // GB
  disk: string;
  region: string;
  arch: "x86" | "arm";
  confidential: boolean;
  priceHr: number; // USDC / hour
  availability: Availability;
  images: string[];
  // Optional fields populated when offerings come from the live API (lib/api.ts).
  // The local CATALOG omits them; UI falls back to REGIONS[region] for the label.
  provider?: string;
  regionLabel?: string;
  priceMonth?: number;
}

export interface Instance {
  id: string;
  name: string;
  offeringId: string;
  kind: Kind;
  specLabel: string;
  region: string;
  image: string;
  status: InstanceStatus;
  ipv4: string | null;
  priceHr: number;
  confidential: boolean;
  createdAt: number;
}

export const REGIONS: Record<string, string> = {
  fra: "Frankfurt",
  hel: "Helsinki",
  ash: "Ashburn",
  nyc: "New York",
  sgp: "Singapore",
  sao: "São Paulo",
};

export const KIND_LABEL: Record<Kind, string> = {
  gpu: "GPU",
  bare_metal: "Bare metal",
  vm: "VM",
  cvm: "Confidential CVM",
};

const STD_IMAGES = ["ubuntu-24.04", "ubuntu-22.04", "debian-12"];
const GPU_IMAGES = ["nvidia-cuda-12.4", "ubuntu-24.04", "pytorch-2.4"];

export const CATALOG: Offering[] = [
  { id: "gpu.h100", name: "NVIDIA H100", kind: "gpu", gpu: { model: "H100", count: 1, vram: 80 }, vcpu: 32, ram: 256, disk: "2× 1.92TB NVMe", region: "fra", arch: "x86", confidential: false, priceHr: 2.4, availability: "low", images: GPU_IMAGES },
  { id: "gpu.h200", name: "NVIDIA H200", kind: "gpu", gpu: { model: "H200", count: 1, vram: 141 }, vcpu: 48, ram: 384, disk: "3.84TB NVMe", region: "nyc", arch: "x86", confidential: true, priceHr: 3.5, availability: "in_stock", images: GPU_IMAGES },
  { id: "gpu.b200", name: "NVIDIA B200", kind: "gpu", gpu: { model: "B200", count: 1, vram: 192 }, vcpu: 64, ram: 512, disk: "7.68TB NVMe", region: "sgp", arch: "x86", confidential: true, priceHr: 5.6, availability: "in_stock", images: GPU_IMAGES },
  { id: "gpu.a100", name: "NVIDIA A100", kind: "gpu", gpu: { model: "A100", count: 1, vram: 80 }, vcpu: 32, ram: 256, disk: "1.92TB NVMe", region: "fra", arch: "x86", confidential: false, priceHr: 1.5, availability: "in_stock", images: GPU_IMAGES },
  { id: "gpu.l40s", name: "NVIDIA L40S", kind: "gpu", gpu: { model: "L40S", count: 1, vram: 48 }, vcpu: 16, ram: 128, disk: "1TB NVMe", region: "sao", arch: "x86", confidential: false, priceHr: 1.1, availability: "in_stock", images: GPU_IMAGES },
  { id: "gpu.rtx4090", name: "RTX 4090", kind: "gpu", gpu: { model: "RTX 4090", count: 1, vram: 24 }, vcpu: 12, ram: 64, disk: "1TB NVMe", region: "fra", arch: "x86", confidential: false, priceHr: 0.69, availability: "in_stock", images: GPU_IMAGES },
  { id: "metal.epyc", name: "Bare Metal · EPYC", kind: "bare_metal", vcpu: 32, ram: 128, disk: "2× 3.84TB NVMe", region: "ash", arch: "x86", confidential: false, priceHr: 0.4, availability: "in_stock", images: STD_IMAGES },
  { id: "vm.std", name: "Cloud VM", kind: "vm", vcpu: 8, ram: 16, disk: "240GB SSD", region: "fra", arch: "x86", confidential: false, priceHr: 0.03, availability: "in_stock", images: STD_IMAGES },
  { id: "vm.arm", name: "Arm VM", kind: "vm", vcpu: 16, ram: 32, disk: "320GB SSD", region: "hel", arch: "arm", confidential: false, priceHr: 0.05, availability: "in_stock", images: STD_IMAGES },
  { id: "cvm.tdx", name: "Confidential CVM", kind: "cvm", vcpu: 8, ram: 32, disk: "sealed 100GB", region: "nyc", arch: "x86", confidential: true, priceHr: 0.23, availability: "in_stock", images: ["docker-compose", "vllm"] },
];

export function offeringById(id: string) {
  return CATALOG.find((o) => o.id === id);
}

export function specLabel(o: Offering): string {
  if (o.gpu) {
    return `${o.gpu.count}× ${o.gpu.model} ${o.gpu.vram}GB · ${o.vcpu} vCPU · ${o.ram}GB`;
  }
  return `${o.vcpu} vCPU · ${o.ram}GB · ${o.disk}`;
}

export function randomIp(): string {
  const r = () => 1 + Math.floor(Math.random() * 253);
  return `203.0.${r()}.${r()}`;
}

export function genId(): string {
  return `inst_${Math.random().toString(36).slice(2, 8)}`;
}

export const SEED_INSTANCES: Instance[] = [
  { id: "inst_9f2a3c", name: "trainer-01", offeringId: "gpu.h100", kind: "gpu", specLabel: "1× H100 80GB · 32 vCPU · 256GB", region: "fra", image: "pytorch-2.4", status: "running", ipv4: "203.0.113.10", priceHr: 2.4, confidential: false, createdAt: Date.now() - 1000 * 60 * 60 * 6 },
  { id: "inst_4b71de", name: "infer-confidential", offeringId: "cvm.tdx", kind: "cvm", specLabel: "8 vCPU · 32GB · sealed 100GB", region: "nyc", image: "vllm", status: "running", ipv4: "203.0.99.42", priceHr: 0.23, confidential: true, createdAt: Date.now() - 1000 * 60 * 60 * 30 },
  { id: "inst_a18c02", name: "api-worker", offeringId: "vm.std", kind: "vm", specLabel: "8 vCPU · 16GB · 240GB SSD", region: "fra", image: "ubuntu-24.04", status: "stopped", ipv4: "203.0.55.7", priceHr: 0.03, confidential: false, createdAt: Date.now() - 1000 * 60 * 60 * 72 },
];

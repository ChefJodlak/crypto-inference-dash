"""Sample catalog — served only when no real compute provider is configured.

Mirrors the shape (and roughly the contents) of the dashboard's mock CATALOG so
the marketplace renders end-to-end out of the box. Every offering is tagged
`provider="demo"`; configure real keys and this adapter drops out automatically.
"""

from __future__ import annotations

from ..schemas import Gpu, Offering
from .base import ProviderAdapter

_GPU_IMAGES = ["nvidia-cuda-12.4", "ubuntu-24.04", "pytorch-2.4"]
_STD_IMAGES = ["ubuntu-24.04", "ubuntu-22.04", "debian-12"]


def _o(**kw) -> Offering:
    kw.setdefault("provider", "demo")
    kw.setdefault("currency", "USD")
    kw.setdefault("country", "")
    return Offering(**kw)


_CATALOG: list[Offering] = [
    _o(id="demo_h100_fra", name="NVIDIA H100", kind="gpu",
       gpu=Gpu(model="H100", count=1, vram=80), vcpu=32, ram=256, disk="2× 1.92TB NVMe",
       region="fra", regionLabel="Frankfurt", country="DE", arch="x86", confidential=False,
       priceHr=2.4, priceMonth=1450.0, availability="low", images=_GPU_IMAGES),
    _o(id="demo_h200_nyc", name="NVIDIA H200", kind="gpu",
       gpu=Gpu(model="H200", count=1, vram=141), vcpu=48, ram=384, disk="3.84TB NVMe",
       region="nyc", regionLabel="New York", country="US", arch="x86", confidential=True,
       priceHr=3.5, availability="in_stock", images=_GPU_IMAGES),
    _o(id="demo_b200_sgp", name="NVIDIA B200", kind="gpu",
       gpu=Gpu(model="B200", count=1, vram=192), vcpu=64, ram=512, disk="7.68TB NVMe",
       region="sgp", regionLabel="Singapore", country="SG", arch="x86", confidential=True,
       priceHr=5.6, availability="in_stock", images=_GPU_IMAGES),
    _o(id="demo_a100_fra", name="NVIDIA A100", kind="gpu",
       gpu=Gpu(model="A100", count=1, vram=80), vcpu=32, ram=256, disk="1.92TB NVMe",
       region="fra", regionLabel="Frankfurt", country="DE", arch="x86", confidential=False,
       priceHr=1.5, availability="in_stock", images=_GPU_IMAGES),
    _o(id="demo_l40s_sao", name="NVIDIA L40S", kind="gpu",
       gpu=Gpu(model="L40S", count=1, vram=48), vcpu=16, ram=128, disk="1TB NVMe",
       region="sao", regionLabel="São Paulo", country="BR", arch="x86", confidential=False,
       priceHr=1.1, availability="in_stock", images=_GPU_IMAGES),
    _o(id="demo_rtx4090_fra", name="RTX 4090", kind="gpu",
       gpu=Gpu(model="RTX 4090", count=1, vram=24), vcpu=12, ram=64, disk="1TB NVMe",
       region="fra", regionLabel="Frankfurt", country="DE", arch="x86", confidential=False,
       priceHr=0.69, availability="in_stock", images=_GPU_IMAGES),
    _o(id="demo_epyc_ash", name="Bare Metal · EPYC", kind="bare_metal",
       vcpu=32, ram=128, disk="2× 3.84TB NVMe", region="ash", regionLabel="Ashburn",
       country="US", arch="x86", confidential=False, priceHr=0.4, availability="in_stock",
       images=_STD_IMAGES),
    _o(id="demo_vm_fra", name="Cloud VM", kind="vm", vcpu=8, ram=16, disk="240GB SSD",
       region="fra", regionLabel="Frankfurt", country="DE", arch="x86", confidential=False,
       priceHr=0.03, availability="in_stock", images=_STD_IMAGES),
    _o(id="demo_armvm_hel", name="Arm VM", kind="vm", vcpu=16, ram=32, disk="320GB SSD",
       region="hel", regionLabel="Helsinki", country="FI", arch="arm", confidential=False,
       priceHr=0.05, availability="in_stock", images=_STD_IMAGES),
    _o(id="demo_cvm_nyc", name="Confidential CVM", kind="cvm", vcpu=8, ram=32,
       disk="sealed 100GB", region="nyc", regionLabel="New York", country="US", arch="x86",
       confidential=True, priceHr=0.23, availability="in_stock", images=["docker-compose", "vllm"]),
]


class DemoAdapter(ProviderAdapter):
    id = "demo"
    name = "Sample catalog"
    planes = ("compute",)

    async def fetch_offerings(self) -> list[Offering]:
        return [o.model_copy(deep=True) for o in _CATALOG]

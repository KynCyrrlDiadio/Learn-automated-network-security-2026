# Hardware

## Host — "fedora-compute-cluster"

| Component | Spec |
|-----------|------|
| CPU | AMD Ryzen 9 5950X (16C/32T, Zen 3, **no iGPU**) |
| Motherboard | ASRock X570 Taichi |
| RAM | 2× 32 GB DDR4 (64 GB total; runs at DOCP/XMP 3600) |
| GPU 0 (`0e:00.0`) | NVIDIA RTX 5060 Ti 16 GB — **host display + compute** |
| GPU 1 (`0f:00.0`) | NVIDIA RTX 5060 Ti 16 GB — **VFIO passthrough** to a VM |
| Boot/root | NVMe (LUKS2) |
| VM / model store | SATA SSD, LUKS2 (`/mnt/vmdata`, xfs) |
| Lab drive | 2nd NVMe, LUKS2, btrfs subvolume for the passthrough VM disk |

> Both GPUs share PCI device ID `10de:2d04`, so they **must** be bound by PCI address,
> never by device ID (binding by ID would grab both).

## IOMMU

- Kernel cmdline: `amd_iommu=on iommu=pt`
- Each GPU sits in its **own clean IOMMU group** (GPU video function + its HDMI-audio
  function only, no bystanders) → no ACS-override needed.
  - Group N: `0e:00.0` + `0e:00.1`  (host)
  - Group M: `0f:00.0` + `0f:00.1`  (passthrough)

## VFIO bind (card `0f` only)

Bound to `vfio-pci` **at boot** (initramfs) via udev `driver_override` + modprobe
`softdep` + dracut — *not* a live rebind, which would glitch the host compositor.
Card `0e` stays on the `nvidia` driver and drives the desktop.

Verify after boot:
```
lspci -nnk -s 0f:00.0   # driver in use: vfio-pci
lspci -nnk -s 0e:00.0   # driver in use: nvidia
```

## Passthrough VM ("gpu-server")

q35 + UEFI, host-passthrough CPU, **12 vCPU / 32 GB RAM**, GPU `0f:00.0`+`0f:00.1`
passed through by PCI address. Single NIC on the isolated AI network (no WAN — see
[`NETWORK.md`](NETWORK.md)).

## Future / aspirational

- Move the display to a dedicated mini-PC → host becomes a **fully headless** GPU node,
  freeing both cards for passthrough (32 GB dedicated, no RPC needed).
- GPU upgrade sweet spot: 2× RTX 3090 (48 GB, solid CUDA). (Intel Arc runs llama.cpp via
  SYCL/Vulkan but **never** CUDA.)
- Separate inference appliance (DGX Spark / Apple Silicon) as a *network* node for large
  models — poor fit for the passthrough/isolation role, good for raw capacity.

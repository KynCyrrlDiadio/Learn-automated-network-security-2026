# OS / Software Matrix

## Hosts & VMs

| Role | OS | Notes |
|------|----|-------|
| **Host** (hypervisor + display) | Fedora 43 (kernel 7.1.x) | libvirt/QEMU-KVM; RPM Fusion nvidia 580; CUDA 13.2 toolkit |
| **gpu-server** (inference) | Ubuntu Server 24.04.5 | VFIO GPU passthrough; nvidia 580-open; llama.cpp (CUDA+RPC); ai-net only |
| **kali** (attacker/agent host) | Kali Rolling | Docker (root daemon in VM, see SECURITY-ISOLATION.md); runs the ARTEX fork |
| **attacker-opnsense** (gateway) | OPNsense 26.7 (FreeBSD) | WAN→virbr0, LAN→attacker-lan 10.0.0.1 |
| **opnsense** (victim gateway) | OPNsense 26.7 (FreeBSD) | WAN→virbr0, LAN→lab-lan 10.10.10.1 |
| **win11-lab** (victim) | Windows 11 Pro | behind the victim gateway |
| *parrot* (alt attacker) | Parrot OS | optional second attacker |
| *fedora43-lab* (aux) | Fedora 43 | auxiliary experiments |

## Virtualization

- QEMU/KVM via libvirt. System session (`qemu:///system`) for the passthrough VM; user
  session (`qemu:///session`) for the attacker/victim VMs.
- q35 + UEFI (OVMF) for the passthrough guest; Secure Boot handled via one-time MOK
  enrollment for the nvidia-open driver.
- Guest control via the QEMU guest agent (survives network changes) and/or SSH over ai-net.

## Model-serving stack

| Piece | Choice |
|-------|--------|
| Engine | llama.cpp (CUDA + RPC); prebuilt sm_120 binaries |
| Served model | A dense 27B "cybersec" fine-tune (Qwen3.x family), Q6_K GGUF |
| API | OpenAI-compatible `/v1` on `10.20.20.10:8000` |
| Pooling | Host RPC worker + VM client (see GPU-RPC-POOLING.md) |

> Model weights, GGUF files, and the exact fine-tune are **not** included — stage your own.

## Driver / toolkit notes

- Blackwell (sm_120) needs CUDA 12.8+; on Fedora 43 (GCC 15) use **CUDA 13.x** — 12.x
  caps at GCC 14. Install `cuda-toolkit` only (never the `cuda` metapackage, which pulls a
  driver that fights the distro nvidia driver).

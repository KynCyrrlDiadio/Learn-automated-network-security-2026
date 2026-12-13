# Autonomous Pentest 2026 — Isolated AI Red-Team Lab

A fully virtualized, air-gapped lab for learning offensive **and** defensive network
security, driven by a **locally-hosted LLM**. The design goal throughout is **isolation**:
an untrusted, autonomous AI agent can drive attacks inside the lab, but **nothing** it
does can reach the real world.

> ⚠️ **Scope / ethics.** This documents a *personal, isolated research lab* for red-team →
> blue-team learning. Every attack path is sandboxed behind multiple boundaries (see
> [`SECURITY-ISOLATION.md`](SECURITY-ISOLATION.md)). Nothing here is intended for use
> against systems you do not own. The repo contains **no credentials** — all secrets are
> `<PLACEHOLDER>` and must be supplied locally.

## What's interesting here

- **Dual-GPU VRAM pooling via llama.cpp RPC** — two 16 GB GPUs under *two different OS
  kernels* (bare-metal host + a VFIO-passthrough VM) fused into one 32 GB tensor-parallel
  model, with the host keeping its display. See [`GPU-RPC-POOLING.md`](GPU-RPC-POOLING.md).
- **4-layer isolation stack** around an untrusted autonomous agent — host firewall +
  isolated virtual networks → KVM VM → Docker containers → app sandbox. See
  [`SECURITY-ISOLATION.md`](SECURITY-ISOLATION.md).
- **Two-firewall network topology** (attacker gateway + victim gateway) on a triple-NAT
  sandbox. See [`NETWORK.md`](NETWORK.md).

## Repo map

| File | Contents |
|------|----------|
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | End-to-end component map and data flow |
| [`HARDWARE.md`](HARDWARE.md) | Host hardware, GPUs, IOMMU groups |
| [`NETWORK.md`](NETWORK.md) | Topology diagram, subnets, isolation verification |
| [`GPU-RPC-POOLING.md`](GPU-RPC-POOLING.md) | The distributed-inference recipe |
| [`SECURITY-ISOLATION.md`](SECURITY-ISOLATION.md) | Threat model + the 4 boundaries |
| [`OS-MATRIX.md`](OS-MATRIX.md) | Every OS/version in the lab |
| [`OPERATIONS-NOTES.md`](OPERATIONS-NOTES.md) | Field notes: the non-obvious failures and fixes |
| `configs/` | Sanitized libvirt networks, launch scripts, `.env.example` |

## The AI agent

The autonomous pentest framework (an **ARTEX** fork) is **not** vendored here — it is
untrusted third-party code and is referenced by URL only. This repo documents the
*infrastructure* that runs it safely, not the tool itself.

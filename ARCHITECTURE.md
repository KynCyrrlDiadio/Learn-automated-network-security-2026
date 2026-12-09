# Architecture

## Components & data flow

```
                         ┌───────────────────────────────────────────┐
                         │ HOST (Fedora, hypervisor)                  │
                         │  • GPU 0e (nvidia): desktop + RPC worker   │
                         │  • GPU 0f (vfio-pci): passed to gpu-server │
                         │  • firewalld isolation + masquerade        │
                         └───────┬───────────────────────────┬────────┘
                                 │ ai-net (10.20.20/24,       │ virbr0 (NAT)
                                 │ isolated, no WAN)          │
               ┌─────────────────┴───────┐          ┌─────────┴──────────┐
               │ gpu-server VM            │          │ attacker-opnsense  │
               │  llama-server :8000      │          │ (gateway/firewall) │
               │  ← RPC → host GPU 0e     │          └─────────┬──────────┘
               │  OpenAI /v1 endpoint     │             attacker-lan (10.0.0/24)
               └─────────────▲────────────┘                    │
                             │ HTTP /v1 (inference only)        │
               ┌─────────────┴────────────────────────────────┴─────────┐
               │ kali VM  (eth1 ai-net, eth0 attacker-lan)               │
               │  ┌─────────────────────────────────────────────────┐   │
               │  │ rootless Podman → ARTEX fork                     │   │
               │  │  • artex (UI/API, 127.0.0.1:8787)               │   │
               │  │  • artex-runner (sandbox broker)                │   │
               │  │  • per-task worker (internal net + egress proxy)│   │
               │  └─────────────────────────────────────────────────┘   │
               └──────────────────────────────────────────┬─────────────┘
                                                           │ (LIVE) attacks →
                                            victim gateway (opnsense) → lab-lan → win11-lab
```

## Separation of concerns

- **Inference plane** (`ai-net`): air-gapped. gpu-server only *emits text*; it executes no
  agent decisions, so it needs no sandbox — just network isolation.
- **Agent/attack plane** (Kali + attacker-lan): where untrusted autonomy lives, wrapped in
  the 4-layer isolation stack.
- **Victim plane** (lab-lan + win11-lab + victim gateway): the target to compromise, then
  harden.
- **Control**: host drives guests via libvirt + guest agent / SSH over the isolated nets.

## Lifecycle

1. **Build** (BUILD mode): stage model, build llama.cpp, pull/compose the agent stack.
2. **Isolate**: detach build-time NAT, verify all lab→real-world paths drop.
3. **Live** (LIVE mode): air-gap attacker/victim planes, open only a filtered research door,
   spin up the victim network, run the engagement.
4. **Blue-team**: harden the victim/gateway until the attack fails; repeat.

See `NETWORK.md`, `SECURITY-ISOLATION.md`, and `GPU-RPC-POOLING.md` for specifics.

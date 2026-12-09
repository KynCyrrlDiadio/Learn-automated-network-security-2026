# Security & Isolation Model

## Threat model

The AI agent is driven by an **abliterated (uncensored) local model** and runs **untrusted,
autonomous** offensive tooling. Assume the agent will try anything and the tooling may be
hostile. Therefore: **no single layer is trusted to say "no."** Safety is the *infrastructure*,
not the model's compliance or the app's own brakes.

Key consequences baked into the design:
- The model itself makes **no network calls** — it emits tool calls; a harness does the I/O.
  "Internet for the model" = "a filtered research door for the harness."
- The attack framework's own target-gate/safety rules are treated as **off by default** —
  the VM + firewall + isolated networks are the real control.

## The four nested boundaries

```
L1  Host firewalld + isolated libvirt networks   ← network boundary; lab→real-world DROP
L2  KVM virtual machine (Kali)                    ← a container escape lands in the VM, not host
L3  Rootless Podman (daemonless)                  ← an escape = unprivileged user, NOT root
L4  App sandbox (per-task worker)                 ← Internal:true net, deny-by-default egress
                                                     proxy, cap-drop ALL, no-new-privs, ro-rootfs
```

The untrusted agent runs **four boundaries deep**. The only deliberate hole is a filtered
research egress — *punched at L1/L4, never by weakening a layer.*

## L1 — network isolation (verified)

- firewalld DROP rules: every lab subnet → real LAN / Tailscale / host IPs (FORWARD+INPUT).
- Masquerade allows lab → *public* IPs only; lab can never address anything local.
- The GPU/LLM network (`ai-net`) has **no WAN and no gateway** — air-gapped by construction.
- The inference VM runs **ai-net-only** (its temporary build-time NAT NIC is detached once
  built). Closing it also sealed a real finding: the attacker box could otherwise reach the
  inference VM's management interface (SSH) via an OPNsense WAN back-path.
- The unauthenticated GPU-RPC port is firewall-scoped to the inference VM's IP only.

## L2–L3 — VM + rootless containers

- The attack tooling never runs on the host — only inside the Kali VM.
- Rootless Podman (not Docker): a container escape lands as an unprivileged user inside the
  VM, not as root, and there is no root daemon to hijack.

## L4 — app sandbox

- `SANDBOX=required`: each task gets a throwaway worker on an **internal** Docker network
  whose only egress is a **deny-by-default** proxy → arbitrary outbound fails closed.
- Workers: `cap_drop ALL`, `no-new-privs`, read-only rootfs, non-root UID.

## Residual risk tracked

- **DNS tunneling** is the one exfil channel that can survive the app sandbox → the host
  firewall / research proxy must own and pin DNS in LIVE mode.
- Prebuilt/third-party binaries and the attack framework are **untrusted**; audit before
  trusting, pin by commit/digest, never run their installers on the host.

## Operating modes

- **BUILD**: tooling may reach the internet (updates). Not for live runs.
- **LIVE**: only a filtering research proxy egresses; attacker + victim + GPU planes
  air-gapped. (See [`NETWORK.md`](NETWORK.md) "network switch".)

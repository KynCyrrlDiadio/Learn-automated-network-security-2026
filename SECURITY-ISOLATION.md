# Security & Isolation Model

## Threat model

The AI agent is driven by an **abliterated (uncensored) local model** and runs **untrusted,
autonomous** offensive tooling. Assume the agent will try anything and the tooling may be
hostile. Therefore: **no single layer is trusted to say "no."** Safety is the *infrastructure*,
not the model's compliance or the app's own brakes.

Key consequences baked into the design:
- The model itself makes **no network calls** — it emits tool calls; a harness does the I/O.
  "Internet for the model" = "a filtered research door for the harness."
- We do not *rely* on the attack framework's own target-gate as the control — the VM +
  firewall + isolated networks are. This is defence-in-depth, **not** a claim the framework's
  gate is weak: upstream's gate is operator-owned and fail-closed (egress is granted only by an
  operator-approved task scope, frozen at approval), with an authenticated posture API to query
  it. We keep our outer layers because one gate, however good, should never be the only wall.

## The four nested boundaries

```
L1  Host firewalld + isolated libvirt networks   ← network boundary; lab→real-world DROP
L2  KVM virtual machine (Kali)                    ← a container escape lands in the VM, not the host
L3  Docker containers (root daemon in the VM)     ← WEAKER than it looks: an escape can reach root
                                                     *inside the VM* — L2 is the real wall (see note)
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

## L2–L3 — VM + containers

- The attack tooling never runs on the host — only inside the Kali VM.
- **Docker, not rootless Podman — a deliberate downgrade at L3.** The L4 app sandbox hardens
  each worker with a tmpfs mounted `uid=10001`; Podman rejects that mount option, Docker
  accepts it, so under Podman the sandbox never spawns at all. The lab therefore runs the
  ARTEX containers on Docker, whose daemon runs as **root inside the Kali VM**. Be honest
  about the cost: a container escape here can land as **root in the VM** — rootless Podman
  would have left it an unprivileged user with no root daemon to hijack. We take that trade
  because the **VM boundary (L2), not the container runtime, is the real wall** between the
  agent and the host, and a *working* L4 sandbox is worth more than a stronger-on-paper L3
  that refuses to start. See [`OPERATIONS-NOTES.md`](OPERATIONS-NOTES.md) §3.
- **Not final, but not a Podman chase.** This L3 downgrade is accepted *for now*. Rootless
  Podman is a dead end here: upstream 0.7.1 makes `ARTEX_SANDBOX=required` the default and
  states the runner **needs the Docker socket** (it even special-cases Kali in `get.docker.com`),
  so the sandbox pipeline assumes Docker. The realistic routes to drop the root daemon are the
  ones upstream actually ships: the **Kubernetes `artex-runner` backend** (runner off the VM
  entirely) or the **opt-in SELinux overlay with `:Z` volume labels** (PR #683) to confine the
  daemon in place. Tracked as a TODO against *those*, not Podman's `uid=` tmpfs. See
  [`docs/UPSTREAM-REVIEW-2026-12.md`](docs/UPSTREAM-REVIEW-2026-12.md).

## L4 — app sandbox

- `SANDBOX=required`: each task gets a throwaway worker on an **internal** Docker network
  whose only egress is a **deny-by-default** proxy → arbitrary outbound fails closed.
- Workers: `cap_drop ALL`, `no-new-privs`, read-only rootfs, non-root UID.

## Residual risk tracked

- **DNS tunneling** is the one exfil channel that can survive the app sandbox → the host
  firewall / research proxy must own and pin DNS in LIVE mode.
- Prebuilt/third-party binaries and the attack framework are **untrusted**; audit before
  trusting, pin by commit/digest, never run their installers on the host.
- **Docker's daemon runs as root inside the Kali VM** (the L3 downgrade above). This makes the
  VM-escape surface the one that matters: keep the VM patched and never weaken L2 to compensate.

## Operating modes

- **BUILD**: tooling may reach the internet (updates). Not for live runs.
- **LIVE**: only a filtering research proxy egresses; attacker + victim + GPU planes
  air-gapped. (See [`NETWORK.md`](NETWORK.md) "network switch".)

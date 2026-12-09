# Network Topology

All real-world identifiers are placeholders: `<REAL_LAN>/24` (home LAN), `<HOST_LAN_IP>`
(host's real NIC), `<TAILSCALE_IP>`. Lab RFC1918 subnets are shown as-is — they're part of
the design, not secrets.

## Subnets

| Network (libvirt) | Bridge | Subnet | Role |
|-------------------|--------|--------|------|
| `default` | `virbr0` | 192.168.122.0/24 (NAT) | Simulated internet / WAN zone |
| `ai-net` | `virbr-ai` | 10.20.20.0/24 (**isolated**, no WAN) | GPU/LLM plumbing |
| `attacker-lan` | `virbr-atk` | 10.0.0.0/24 (L2-only, OPNsense serves) | Attacker segment |
| `lab-lan` | `virbr1` | 10.10.10.0/24 (L2-only, OPNsense serves) | Victim segment |

Two OPNsense firewalls: an **attacker gateway** (LAN 10.0.0.1) and a **victim gateway**
(LAN 10.10.10.1). Host owns `192.168.122.1` and `10.20.20.1`; `virbr-atk`/`virbr1` have no
host IP (the OPNsense VMs serve those).

## Diagram (live attacker + AI side; victim side powered off)

```
        ┌─ REAL WORLD (🚫 off-limits to all lab VMs) ─────────────────┐
        │ router <REAL_LAN>.254 · host NIC <HOST_LAN_IP> · <TAILSCALE_IP> │
        └───────────────────────────────▲────────────────────────────┘
                                         │ firewalld DROP (lab→real) + masquerade out only
   ══════════════════════════ HOST (Fedora) ════════════════════════════
   GPU 0e (nvidia): desktop + ggml-rpc-server :50052 ◀══ RPC tensor split ══╗
                                                                            ║
   virbr0 192.168.122.1   virbr-ai 10.20.20.1   virbr-atk(—)   virbr1(DOWN) ║
   ─────┬──────────────────────┬──┬──────────────────┬──────────────────────╫──
        │                      │  │                   │                      ║
  ┌─────┴──────┐        ┌──────┴──┴───┐        ┌──────┴───────┐      ┌───────┴────────┐
  │ attacker-  │        │  ai-net      │        │ attacker-    │      │  gpu-server VM │
  │ opnsense   │        │ (isolated)   │        │ opnsense LAN │      │  enp1s0        │
  │ WAN .131   │        │              │        │  10.0.0.1    │      │  10.20.20.10   │
  │ LAN 10.0.0.1│       │              │        └──────┬───────┘      │  GPU 0f (PT)   │
  └────────────┘        │              │        ┌──────┴───────┐      │  llama-server  │
                        │              │        │    kali      │      │   :8000 ◀──────╝
    Kali internet:      │              └────────│ eth1 10.20.20.50───▶│  (RPC client)  │
    eth0→opnsense→      │                       │ eth0 10.0.0.50 │    └────────────────┘
    virbr0→host masq→🌐 │                       └────────────────┘   ARTEX→LLM over ai-net
```

## Host firewalld isolation (direct rules)

Lab subnets are DROPped to the real LAN, Tailscale CGNAT, and the host's own IPs — on both
FORWARD (routing) and INPUT (VMs hitting host IPs directly). Masquerade still lets lab VMs
reach *public* IPs, but they can never address anything local. See
[`configs/scripts/firewalld-isolation.sh`](configs/scripts/firewalld-isolation.sh).

## Verified isolation (what *must* fail)

From Kali **and** gpu-server, all of these time out (100% loss):
- `<HOST_LAN_IP>` (host real NIC) · `<REAL_LAN>.254` (real router) · `<TAILSCALE_IP>`
- any `<REAL_LAN>/24` neighbor (cameras, printer, phones)

What must still work:
- Kali → LLM endpoint `10.20.20.10:8000` ✓
- Kali → host RPC `:50052` **blocked** (source-scoped to the VM only) ✓
- gpu-server ↔ host RPC over ai-net ✓

## BUILD vs LIVE "network switch" (design)

One choke point (host masquerade). **BUILD mode**: lab→internet open (for tooling
updates). **LIVE mode**: masquerade *only* a filtering research-proxy's egress IP;
everything else lab→internet dropped. The proxy (on `virbr0` with its own IP, not behind
OPNsense NAT) enforces a domain allowlist (CVE/vuln DBs), HTTPS-GET only, response
size-caps (anti-exfil), and pinned DNS (the one exfil channel that survives the app
sandbox). Optional: a dedicated 2nd uplink (USB LTE / phone tether) so research traffic
never touches the home LAN at all.

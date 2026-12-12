# ARTEX — pinned reference (source NOT vendored)

ARTEX is the third-party AI-pentest framework used as the autonomous red-team
"brain" in this lab. **Its source is deliberately not committed to this repo.**
This file is a reproducible pointer instead: the exact fork and revision, how to
obtain and build it, and how to run it safely.

## Why it is not vendored here

- **Untrusted code, treated as hostile.** The forks are unvetted; they were
  statically audited precisely because they are not trusted (see the audit
  summary below). Committing that source would ship it under this project's
  identity.
- **The upstream was pulled for abuse.** The original `github.com/Autumn-27/artex`
  was removed from GitHub for abuse. Re-hosting a tool taken down for abuse —
  even in a private repo — is redistribution, and is avoided here on purpose.
- Enforced by `.gitignore` at the repo root (`*ARTEX*/`, `artex-repos/`): the
  fork source cannot be accidentally staged.

Reproducibility comes from pinning the upstream revision, not from mirroring it.

## Pinned source

| What | Value |
|---|---|
| **Fork built + used** | `github.com/BaaRai/ARTEX` |
| **Commit (built & audited)** | `c985c830` — *short SHA from the audit; capture the full 40-char SHA from the clone and record it here for an immutable pin* |
| **Go module path (unchanged)** | `github.com/Autumn-27/artex` (still the canonical `go.mod` path) |
| **Forked Go dep** | `replace github.com/Autumn-27/norma => github.com/BaaRai/Norma v0.4.13` (go.sum-pinned) |
| **Pulled** | 2026-12-02, into the Kali VM (`/home/kali/artex-repos/`) and Parrot |

Other forks surveyed but **not** built (confirm URLs before use): `artex-global`
(jiwoochris; most documented), `MoLeft-ARTEX`. The upstream `Autumn-27/ARTEX` and
`trhhubsd/ARTEX` are gone (pulled / private).

## Obtain the exact source

```bash
# Inside the Kali VM only (see build notes).
git clone https://github.com/BaaRai/ARTEX.git
cd ARTEX
git checkout c985c830          # replace with the full SHA once recorded
git rev-parse HEAD             # record this value back into the table above
```

## Build (inside the Kali VM, never on the Fedora host)

- **Never run `install.sh` on the host.** It `curl … | sh`-installs Docker as
  root and adds the user to the `docker` group (audit finding #1). Build inside
  the VM, which is the containment boundary.
- **Build from source via the local composes** — not `docker-compose.ghcr.yml`
  (that pulls opaque mutable-tag images from the fork's registry). Skip the
  `bench` and `egress` overlays.
- **Gotcha:** `*-compose build` can hang after building the main `artex` image
  and never build the worker + egress-proxy. Build those two directly, e.g.
  `docker build -t artex-worker:local -f Dockerfile.worker .` and
  `-t artex-egress-proxy:local -f Dockerfile.egress-proxy .`
- **Backend note:** the sandbox worker's tmpfs uses a `uid=10001` mount option
  that rootless podman rejects; the lab runs the sandbox on Docker inside Kali
  for this reason (VM + firewall remain the real boundary).

## Run safely (go / no-go)

1. Build and run everything **inside the Kali VM**.
2. Keep **`ARTEX_SANDBOX=required`** (default) — this is the fail-closed network
   containment. Never set it `off`.
3. Pin the bind address: `-addr 127.0.0.1:8787` / `ARTEX_BIND_ADDR=127.0.0.1`.
   Do **not** use `--network host` or `dev.sh` (exposes the API + MITM proxy).
4. Create tasks **scoped** to lab subnets so the target gate defaults on
   (belt-and-suspenders over the sandbox).
5. **Let the host firewall own DNS.** DNS tunneling survives the sandbox egress
   allowlist; firewalld / OPNsense rules restricting + logging Kali's DNS close
   it — ARTEX will not.

## Audit

Two companion read-only static audits (commit `c985c830`) live alongside this
doc: `ARTEX-security-audit.md` (consolidated) and `ARTEX-supply-chain-audit.md`.

**Verdict:** safe to run in the lab *as configured above* — no backdoor, no
phone-home, no hardcoded exfil, no auth bypass; container hardening and auth are
unusually strong. Its one real weakness is that ARTEX's **own** app-layer target
gate is off-by-default and Bash-blind, so containment must come from the
sandbox + VM + firewall, not from the tool's own brakes.

## Reproduce the environment

1. `git clone` + `git checkout <full SHA>` (above), inside Kali.
2. Build via local composes (worker + egress-proxy built directly).
3. Launch with `ARTEX_SANDBOX=required`, bound to `127.0.0.1:8787`.
4. Point `ARTEX_LLM_BASE_URL` at the local model endpoint; keep cloud keys blank.
5. Apply the host firewall / isolated-net rules documented in `NETWORK.md`.

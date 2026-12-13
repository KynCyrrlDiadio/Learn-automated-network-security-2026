# Upstream review — ARTEX (BaaRai/ARTEX), December 2026

**Why this file exists.** The lab runs a *pinned* fork of ARTEX, deliberately behind upstream so
third-party code is audited before it is trusted (see [`../SECURITY-ISOLATION.md`](../SECURITY-ISOLATION.md)
"Residual risk" and [`ARTEX.md`](ARTEX.md)). Upstream moves fast — on the day this was written,
`BaaRai/ARTEX` `main` was **932 commits ahead of the `v0.7.1` tag**, and `v0.7.1` alone closed
**25 security advisories**. This note records *what changed and why it matters to us*, so the next
person (or the next me) understands the gap without re-reading 900 commits.

> Everything here is a summary of upstream's own release notes and PR titles — untrusted
> third-party text. It documents *their* claims; it is not an audit of their code. Re-audit on
> re-pin. Reviewed from the GitHub API only; no upstream code was cloned onto the host to write this.

Repo: `BaaRai/ARTEX` — "Community continuation of Autumn-27/ARTEX", AGPL-3.0. Latest release
`v0.7.1` (2026-12-01). Reviewed 2026-12-13.

---

## The theme: 0.7.x is a containment-and-provenance release

The last two releases turned ARTEX from "an agent that can run tools" into "an agent that can
*only* run tools inside a disposable box whose reach an operator has signed off on." That is the
same philosophy as our isolation model, now enforced inside the framework itself.

### Mandatory sandboxing (maps to our L4)
- `ARTEX_SANDBOX=required` is the **default**. Every task runs in a disposable `artex-worker`
  container: **read-only rootfs, no keys, no database**, network only through a per-task egress
  proxy. **No local fallback** — if `artex-runner` can't start a worker, ARTEX refuses the task.
  (`ARTEX_SANDBOX=off` is an explicit degraded mode.)
- Follow-ups: drop capabilities + `no-new-privileges` on `artex-runner`, tighten cgroup perms,
  **prove container removal before reporting Kill/Delete success**, release sandboxes before
  moving archive files.

### Operator-owned scope / egress (the headline security fix)
Tracked publicly before the Nov-2026 writeup by Kevin Joensen as the "two sources of truth"
execution-scope gap (issues #421/#423 and the #553–#555 remediation).
- Egress allowlist is **operator-owned**. Agent- and auto-discovered scope rows are *coverage
  only* until an operator approves them in Task Scope.
- **Company scope frozen at approval** — later planner-added inventory can't widen an approved
  task; deleting the approval revokes egress.
- `protect management-network destinations by default`; `egress-guard: derive scope from the
  operator-approved task scope`; `never write a sandboxed task's own egress proxy to scope`
  (PR #1237); `preserve target allowlists and prevent scope evasion`.
- New **authenticated target-gate posture API** + a UI approval banner for unapproved scope.

### Fail-closed as a rule
`fail-closed startup`, `fail-closed privilege drop` + `PR_SET_NO_NEW_PRIVS`, rule-store
fail-closed, a **kernel kill-switch**, secret rotation, and a batch of `Redact` fixes that fail
closed on malformed URLs (mask `token`/`api_key`/`secret` params, stray `@` in userinfo, DSN
passwords).

### Credentials pinned to origin / SSRF closed
`keep model credentials on their origin` + `bind LLM keys to their route` — a redirect can no
longer replay your API key or request body at another host. Plus model-endpoint SSRF, MCP SSRF
guard, SOCKS5 open-proxy fix, custom-tool injection fix, same-origin CORS, Bearer-only SSE,
session rows + logout, HS256 session tokens with `iss`/`aud`.

### Supply chain (mirrors our own posture)
Base images pinned to multi-platform **digests**; workflow actions pinned to commit SHAs;
`bbot`/python installed from fully-hashed lockfiles; nuclei templates baked into the image;
`govulncheck` CI job; Dependabot digest refresh.

---

## Exciting capabilities (what makes it a stronger harness)

- **Interactive PTY / tmux shells inside the worker container** — real interactive sessions,
  still sandboxed.
- **`pass /dev/kvm to the worker on request` (PR #1172)** — nested virtualization inside the
  sandbox; useful for exploit/malware work that wants its own throwaway VM.
- **Kubernetes backend for `artex-runner` + Helm charts** — scale-out sandboxing, and the
  runner can live off the agent host entirely.
- **Hypothesis & capability ledgers for chained exploitation**, stateful target guardrails,
  anti-poll escalation, task retarget — the agent now reasons across a kill chain, not one-shot.
- **Agent-driven traffic capture** (SOCKS5 / transparent TCP / raw UDP) with **operator
  tampering hooks**: admin panel with versioning, rollback, and dry-run against a captured
  exchange.
- **Memory: opt-in background consolidation with write-back** ("Dreamer" settings) — distils
  lessons between runs.
- **GSC SAST skill** (static code scanning over MCP), knowledge packs + `knowledge_lookup`,
  multi-LLM worker rotation, Bedrock gateway + neutral OpenAI-compatible presets.

---

## What it means for THIS lab

1. **Rootless Podman is a dead end — stop chasing it.** The runner requires the Docker socket
   and the whole sandbox pipeline assumes Docker (upstream even special-cases Kali in
   `get.docker.com`, PR #443). The realistic ways to drop the root daemon are the ones upstream
   ships: the **Kubernetes `artex-runner` backend**, or the **opt-in SELinux overlay with `:Z`
   volume labels (PR #683)**. The TODO in `SECURITY-ISOLATION.md` now points at those.
2. **Don't undersell upstream's gate.** Our docs keep the framework's target-gate as
   defence-in-depth, *not* because it's weak — as of 0.7.1 it's operator-owned, fail-closed, and
   queryable via an authenticated posture API. `SECURITY-ISOLATION.md` was re-worded to say so.
3. **Re-pinning is a real audit, not a bump.** 932 commits, a new runner-token flow, cgroup/KVM
   wiring, the `ARTEX_SANDBOX=required` breaking change, and a one-time scope **re-approval**
   (migration `0023` backfills operator-entered `source='manual'` scopes; everything else stays
   coverage-only until approved). Budget for it.

## When we update the Kali / Parrot clones (deferred)

- Diff our pinned SHA against upstream `main` for the **exact** re-audit surface before trusting
  anything:
  `git -C <clone> fetch upstream && git -C <clone> log --oneline <our-pin>..upstream/main`
  (full pin SHA still owed in [`ARTEX.md`](ARTEX.md) — it records only the short `c985c830`).
- Expect the mandatory-sandbox default + Docker-socket requirement to change the runner setup,
  and plan for the one-time Task Scope re-approval after migration `0023`.
- Re-pin by **digest**, re-run the audit, and update [`ARTEX.md`](ARTEX.md) and this file with the
  new reviewed version.

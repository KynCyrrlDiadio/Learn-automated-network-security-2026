# ARTEX Supply-Chain / Outbound Audit

**Target:** ARTEX — BaaRai fork, commit `c985c830`
**Upstream:** `github.com/Autumn-27/artex` (still the `go.mod` module path) — pulled from GitHub for abuse
**Scope:** supply chain, outbound connections, telemetry, self-update
**Method:** READ-ONLY static review (cat/grep/find/Read). Nothing executed, built, or fetched.
**Date:** 2026-12-02

---

## Bottom Line

The tool does **NOT** phone home by default and does **NOT** download+execute remote code at runtime. The only runtime-fixed outbound (a GitHub version check) is **opt-in** and carries no identifiers. All other egress is either build-time (uniformly checksum/digest/commit-pinned) or runtime destinations the operator configures (LLM provider, notification channels, S3), guarded by active SSRF protections and secret masking.

**No indicator of an intentional backdoor or exfil channel.** What is present is ordinary — in fact unusually well-hardened — pentest-tool outbound. The genuine supply-chain caveats are matters of fork provenance, not malice:

1. Don't deploy via `docker-compose.ghcr.yml`, which runs opaque mutable-tag binaries from the fork's own registry (F1).
2. Three sandbox images use a mutable `debian` base (F2).
3. A core Go dependency (`norma`) is redirected to the fork's repo (F3).

**Recommendation:** build from source via the local composes, digest-pin F2, and treat `BaaRai/Norma` as the one dependency that cannot be verified from this checkout.

---

## (a) Distilled list of outbound destinations

Tags: `[build]` build-time · `[update]` update path · `[rt-default]` runtime default · `[rt-opt]` runtime only if operator configures/enables.

### Build-time (all pinned — see notes)

| Destination | Tag | Pinning / control |
|---|---|---|
| github.com/releases — nuclei, httpx, subfinder, katana, ffuf, dalfox | `[build]` | sha256-pinned per arch; not controllable |
| github.com clones — sqlmapproject/sqlmap, projectdiscovery/nuclei-templates | `[build]` | commit-pinned + asserted; not controllable |
| nodejs.org/dist | `[build]` | node tarball, sha256-pinned |
| registry.npmjs.org | `[build]` | JS deps, lockfile-resolved (`npm ci --ignore-scripts`) |
| pypi.org (implicit) | `[build]` | pip version-pinned; bbot via `--require-hashes` lockfile |
| get.docker.com | `[build/install]` | `curl … \| sh`, prompt-gated in install.sh; third-party |
| Go module proxy (implicit) | `[build]` | go.sum-verified (incl. fork dep below) |
| docker.io base images — golang:1.26.11, node:22, python:3.12, debian (main Dockerfile), postgres:16-alpine, biniamfd/ghidra-headless-rest | `[build]` | **digest-pinned** |
| docker.io debian:bookworm-slim in runner/worker/egress-proxy | `[build]` | **mutable tag** (F2) |
| ghcr.io/baarai/artex{,-runner,-worker,-egress-proxy} | `[build/deploy]` | **mutable tag 0.7.1, fork registry** (F1) |
| api.deepseek.com | `[build/CI only]` | `.github/scripts/bot.sh` GH Actions bot, uses `DEEPSEEK_API_KEY` secret; not in shipped runtime |

### Runtime

| Destination | Tag | Control |
|---|---|---|
| LLM API — default `https://api.openai.com/v1` (`server/server_mgmt.go:2839`), overridable via `ARTEX_LLM_BASE_URL`; keys from env | `[rt-default]` | base URL operator-controllable; **core function** (sends pentest context/findings to configured LLM) |
| Scan targets — `enrich/enrich.go` HTTP probing, recon tools | `[rt-default]` | user-defined engagement scope, by design |
| Notification channels — hooks.slack.com, api.telegram.org (default; `base_url` overridable), oapi.dingtalk.com, Feishu, WeCom, custom webhook, SMTP email | `[rt-opt]` | all operator-configured; secrets masked, SSRF-guarded |
| S3 archive store (`archivestore/s3.go`) | `[rt-opt]` | endpoint + bucket fully config-driven, HTTPS enforced; no hardcoded bucket |
| Ghidra REST — `ARTEX_GHIDRA_URL` | `[rt-opt]` | operator config |
| api.github.com/repos/BaaRai/ARTEX/releases/latest | `[update/rt-opt]` | **opt-in** (`ARTEX_UPDATE_CHECK`); fixed URL, no download |

**Self-update:** `update.sh` = `git pull --ff-only` from the operator's own clone remote + local rebuild (`npm ci --ignore-scripts`, `go build`). No remote-binary download/exec, no hardcoded update server.

---

## (b) Findings (most severe first)

### F1 — Prebuilt images pulled by mutable tag from the fork's registry — MEDIUM (confidence HIGH)
`docker-compose.ghcr.yml:44,106,138,142`
```
image: ghcr.io/baarai/artex:${ARTEX_IMAGE_TAG:-0.7.1}
```
Operators using this compose run opaque prebuilt binaries from the account of a fork of an upstream pulled for abuse — not built from the audited source — and the `0.7.1` tag is mutable (not digest-pinned), so the image behind it can be swapped. Every other compose builds locally (`artex:local`).

### F2 — Mutable base image in sandbox Dockerfiles — LOW/MEDIUM (confidence HIGH)
`Dockerfile.runner:15`, `Dockerfile.worker:13`, `Dockerfile.egress-proxy:12`
```
FROM debian:bookworm-slim
```
No `@sha256` in these final stages, whereas the main `Dockerfile` pins debian by digest. Supply-chain drift / non-reproducible builds for the sandbox-runner images.

### F3 — replace directive redirects a dependency to the fork's account — INFO/LOW (confidence HIGH)
`go.mod:83`
```
replace github.com/Autumn-27/norma => github.com/BaaRai/Norma v0.4.13
```
Expected for a fork and go.sum-pinned (hash present), but a core dependency is served from the untrusted fork's repo and cannot be audited from this tree. Not a typosquat; module path still canonical upstream.

### F4 — curl-pipe-to-shell of third-party installer — LOW (confidence HIGH)
`install.sh:142`
```
curl -fsSL https://get.docker.com | sh
```
Prompt-gated, but a build-time trust-on-first-use point.

### F5 — CI bot calls api.deepseek.com — INFO (confidence HIGH)
`.github/scripts/bot.sh:35` — GitHub-Actions-only issue/PR bot using a DeepSeek (Chinese LLM) endpoint with a GH secret. Not part of the shipped tool; notable only given the abuse history.

### F6 — Opt-in GitHub version check — INFO / benign (confidence HIGH)
`server/update_check.go:18`
```
const updateCheckURL = "https://api.github.com/repos/BaaRai/ARTEX/releases/latest"
```
Opt-in (`ARTEX_UPDATE_CHECK` off by default → zero requests); sends only a generic `User-Agent: artex-update-check`, no cookies/host/user identifiers; reads only `tag_name`; never downloads or executes. Well-designed, not telemetry.

### F7 — go.mod pinned to a patch version — INFO
`go.mod:7` → `go 1.26.11`. Unusual (normally major.minor); matches the pinned golang build image. Cosmetic/benign.

---

## Notes on things checked and cleared

- **No hardcoded secrets / API keys / bearer tokens / exfil endpoints** anywhere. The lone `Bearer eyJ…` is a truncated mock JWT in `web/src/lib/mock/data.ts`.
- **No** pastebin/discord/telegram-exfil/transfer.sh destinations.
- `redhaze.top` appears ONLY in `sidequestion/` validation records — a pentest **target** asset fetched during a past validation run, not a hardcoded phone-home.
- Knowledge data (`knowledge/data/{attack,cwe,wstg}.json`) is static embedded files with licenses, **not fetched at runtime** despite containing mitre/owasp reference URLs.

## Defensive posture (counts against malice)

- `169.254.169.254` / link-local / loopback appear only in **SSRF-guard** code (`notify/http.go`, `notify/email.go`, `intercept/target_exempt.go`) that **blocks** notify/webhook destinations from reaching cloud-metadata credentials.
- `notify/` includes `mask.go` (secret redaction), `filter.go`, `ssrf_test.go`.
- S3 endpoint enforces HTTPS.
- `server/env_scrub.go` strips `ARTEX_LLM_*` from the sandbox.
- All binary/template fetches are checksum- or commit-pinned and asserted.

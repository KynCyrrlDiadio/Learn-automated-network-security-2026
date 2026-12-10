# Operations Notes — Hard-Won Lessons

Field notes from standing up and running the autonomous AI pentest end-to-end. These
are the non-obvious failures and fixes — the stuff that isn't in any README.

## 1. VFIO passthrough pins the VM's *entire* RAM in host memory
A GPU-passthrough VM has its **full RAM allocation locked resident on the host** — the
passed-through GPU does DMA to guest physical pages, so they can't be swapped, ballooned,
or overcommitted (`VmLck` ≈ the whole allocation). **Size the VM's RAM to what the guest
OS uses, not to the model** — the model lives in VRAM. We had an inference VM provisioned
at 32 GB "for the model" while the guest used ~2 GB and the weights sat in VRAM; cutting it
to 8 GB reclaimed ~24 GB of host RAM with zero impact.

## 2. A reasoning model won't *act* until you disable thinking
Dropped a reasoning-tuned model into an agentic tool-use loop and it **never emitted a
tool call** — every token came back as `reasoning_content`, `content`/`tool_calls` null, so
the harness logged "idle turn (thinking only, no tools)" and produced zero results. It
plans forever and never ships. **It is NOT temperature** (we tested the full range). The
fix is to disable thinking at the inference server — for llama.cpp:
`--reasoning off` (+ `--chat-template-kwargs '{"enable_thinking":false}'`), replacing
`--reasoning-format auto`. After that, `reasoning_content` is empty, the model answers
directly, and tool calls fire.

## 3. The agent sandbox is Docker-native — rootless Podman breaks it
The framework creates each per-task worker with a tmpfs mounted `uid=10001` (non-root
executor hardening). **Podman rejects the `uid=` tmpfs mount option** (even natively:
`podman run --tmpfs /t:uid=10001` fails with *"unknown mount option"*); **Docker accepts
it.** Under rootless Podman the sandbox never spawns (`sandbox_unavailable`); under Docker
it works. The trade-off is Docker's root daemon (inside the VM) vs a *functioning* app
sandbox — and since the VM is the real isolation boundary, a working L4 sandbox is the
better deal. Migrate images with `podman save | docker load` (no rebuild needed).

## 4. ⚠️ A sandboxed agent CANNOT scan network targets — the false-negative trap
**The most important lesson.** The sandbox worker sits on a deny-by-default *internal*
container network with HTTP-proxy-style egress — **not raw L3 routing**. So `nmap` from the
worker returns `filtered (net-unreach)` **instantly (~0.02 s)** — it is scanning its own
cage and never reaches the target. The same scan from the attacker host directly takes
seconds and sees the *real* behavior (`no-response` = genuinely filtered). We caught the
agent concluding *"the firewall is stealthed"* — but its evidence was the sandbox walls,
not the target. **If the target had open ports, the sandbox would STILL report "all
filtered" — a complete false negative.** The model can't tell "my cage blocked me" from
"the target blocked me."

> **Rule:** active network ops (port scans, ARP-spoof/MITM, reverse-shell callbacks) must
> run from a vantage with a *real route* to the targets — the attacker host — with the AI
> as the **orchestrator/brain only**. Use the sandbox for contained web-app/command
> exploitation of a scoped HTTP target, not network-layer reconnaissance. Always validate
> an agent's network findings against a direct scan.

## 5. Filtered research egress for an untrusted model
To let an untrusted (uncensored) model do online research *without* opening an exfil
channel: **allowlist-only egress**. A DNS-driven allowlist (resolve only approved domains,
add their IPs to a firewall allow-set, reject everything else) lets the agent reach CVE/vuln
sources (NVD, MITRE, exploit-db, GitHub advisories, OSV) while blocking all other
destinations — verified by watching the kernel drop arbitrary IPs. Two gotchas:
- **Keep the model-serving endpoint in the IP allowlist** (it's reached by IP, so a domain
  allowlist won't cover it) or you cut the agent off from its own model.
- **CDN-fronted search engines fight IP-allowlisting.** DuckDuckGo behind Cloudflare
  resolves to rotating IPs, so the app connects to a different IP than the allowlist
  resolved → blocked. Self-host a meta-search (e.g. SearXNG) so queries stay local and only
  the result-page fetches leave, through the same allowlist. Direct-fetching the trusted
  sources works regardless.

## 6. Keep the model's "crafting" and the harness's "doing" separate
The agent has no payload-generator module; the **LLM crafts payloads itself** (injection
strings, scripts) and runs them via a shell tool. Likewise "internet for the model" is
really "internet for the harness" — the model emits tool calls, the harness makes the HTTP
request. Designing around this split is what makes filtered egress and sandboxing tractable.

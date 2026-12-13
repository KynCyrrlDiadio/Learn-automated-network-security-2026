# ARTEX update runbook → v0.7.1 (paste-in, per VM)

A step-by-step, **copy-into-the-guest** runbook for moving the lab's ARTEX clone from its old
pin to the **v0.7.1** release. Run it **inside each guest** (`kali`, then `parrot`) — these VMs
are isolated from the host on purpose, so there is no remote-drive path; you paste, you watch.

> **Read this first.** v0.7.1 is a *breaking, audit-worthy* jump, not a casual `git pull`. See
> [`UPSTREAM-REVIEW-2026-12.md`](UPSTREAM-REVIEW-2026-12.md). The three things that will bite:
> 1. **`ARTEX_SANDBOX=required` is now the default** — no local fallback. If the runner can't
>    start a worker, ARTEX refuses tasks.
> 2. **The runner needs the Docker socket.** The sandbox pipeline assumes **Docker** (this is
>    why the lab is on Docker, not rootless Podman — see [`../SECURITY-ISOLATION.md`](../SECURITY-ISOLATION.md) L2–L3).
> 3. **One-time Task Scope re-approval.** Migration `0023` backfills operator-entered
>    (`source='manual'`) scopes; goal-derived/auto-discovered scopes stay *coverage only* until
>    you approve them once in the UI. Egress that was implicit before is now withheld until approved.

Our standing rule still holds: **this is untrusted third-party code.** Audit before trusting,
pin by tag/digest, build from the local composes — never the mutable GHCR tags, never
`get.docker.com` on Kali.

---

## 0. Host side — snapshot first (makes the whole thing reversible)

Run on the **host**, before touching the guest, so a bad update is one command to undo:

```bash
# kali and parrot are qemu:///session VMs
virsh -c qemu:///session snapshot-create-as kali   pre-artex-0.7.1 "before ARTEX v0.7.1" --disk-only --atomic
virsh -c qemu:///session snapshot-create-as parrot pre-artex-0.7.1 "before ARTEX v0.7.1" --disk-only --atomic
# list / rollback if needed:
#   virsh -c qemu:///session snapshot-list kali
#   virsh -c qemu:///session snapshot-revert kali pre-artex-0.7.1
```

(If `--disk-only` errors because the disk is raw/unsupported, drop it for a full internal
snapshot, or just power off and `cp --reflink=auto` the qcow2 aside.)

---

## 1. Guest side — locate the clone and record where we are

```bash
# adjust if your clone lives elsewhere:
cd "$(find "$HOME" /opt -maxdepth 4 -type d -name ARTEX 2>/dev/null | head -1)"; pwd
git remote -v
git rev-parse HEAD            # <-- WRITE THIS DOWN: the pin we are leaving
git status --porcelain        # expect clean; stash/commit any local lab tweaks first
git stash list
```

If `parrot` has **no** clone yet, this is a *fresh install*, not an update — clone it first:
`git clone https://github.com/BaaRai/ARTEX && cd ARTEX`, then skip to step 3.

---

## 2. Fetch and see the real audit surface (don't trust blindly)

```bash
git fetch --all --tags --prune
OLD=$(git rev-parse HEAD)
# how much is changing, and is any of it in the parts we depend on:
git log --oneline "$OLD"..v0.7.1 | wc -l
git diff --stat "$OLD" v0.7.1 -- sandbox/ egress/ egress-guard/ cmd/ config/ deploy/ \
    docker-compose*.yml Dockerfile* install.sh update.sh
```

Skim before running anything that executes:

```bash
git show v0.7.1:CHANGELOG.md | sed -n '1,120p'
less install.sh update.sh docker-compose*.yml        # read what they do, esp. any curl|sh
```

Check the tag is the real release commit (match it against the GitHub release page):

```bash
git rev-parse v0.7.1
git tag -v v0.7.1 2>/dev/null || echo "(tag not GPG-signed upstream; verify the SHA by hand)"
```

---

## 3. Check out the pinned release (pin by tag, not a moving branch)

```bash
git checkout -q v0.7.1
git rev-parse HEAD           # <-- the new pin; record it in docs/ARTEX.md
```

---

## 4. Docker prerequisite (the runner needs the socket)

```bash
# Kali: use the distro package, NOT get.docker.com (upstream even special-cases Kali, PR #443)
sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
docker info >/dev/null && echo "docker OK"
# add yourself to the docker group if needed, then re-login:
#   sudo usermod -aG docker "$USER"
```

Reminder: Docker's daemon runs as **root inside this VM**. That is the accepted L3 downgrade —
the VM (L2) + firewall (L1) are the real wall. Don't "fix" it by weakening those.

---

## 5. Build the sandbox images from source and update

Build **from the local composes** (source), not `docker-compose.ghcr.yml` (opaque mutable tags).
`install.sh`/`update.sh` generate `ARTEX_RUNNER_TOKEN` and build the **runner, worker and
egress-proxy** images.

```bash
./update.sh         # preferred if present: pulls config forward + rebuilds the sandbox images
# if update.sh is absent or you want to see each step, build the three images directly:
#   docker build -t artex-runner:local        -f Dockerfile.runner .
#   docker build -t artex-worker:local        -f Dockerfile.worker .
#   docker build -t artex-egress-proxy:local  -f Dockerfile.egress-proxy .
```

Keep `ARTEX_SANDBOX=required` in your `.env` (it is the new default — do **not** set `off`).
`*-compose build` is known to sometimes hang after the main image without building the worker +
egress-proxy; if it does, build those two directly with the commands above.

---

## 6. First run — migration 0023 + the one-time scope re-approval

```bash
./start.sh   # or your usual compose up; watch the logs for migration 0023 applying
```

Then in the ARTEX web UI:
- Open **Task Scope** for each existing task → you'll see an **unapproved-scope banner**.
- Re-approve the scope **once**. Manual scopes are backfilled; auto/goal scopes are coverage-only
  until approved, so egress stays withheld until you do this. This is expected, not a bug.

---

## 7. Verify the new posture (don't declare victory early)

```bash
# build identity is reported now:
curl -fsS http://127.0.0.1:8787/health | grep -i -E 'version|build|commit' || true
docker ps --format '{{.Names}}\t{{.Image}}\t{{.Status}}'   # runner up; workers spawn per task
```

- Kick off a trivial task → confirm an `artex-worker` container **spawns** (this is the
  `uid=10001` tmpfs path that failed under Podman — if it fails here, Docker isn't wired right).
- Confirm egress is **deny-by-default**: an un-approved host should fail closed through the
  per-task proxy.
- Confirm **cleanup proves itself**: pause/delete a task → the worker + egress proxy are actually
  removed (0.7.1 reports an error instead of silently leaking them).

---

## 8. If it's wrong — roll back

```bash
# on the HOST:
virsh -c qemu:///session snapshot-revert kali pre-artex-0.7.1    # (or parrot)
```

---

## 9. After both VMs are updated

- Record the new pin SHA (`git rev-parse HEAD` from step 3) in [`ARTEX.md`](ARTEX.md), replacing
  the short `c985c830` — and capture the **full 40-char** SHA this time.
- Note the date and that the audit was done, so the next reader knows this version was reviewed.
- Re-pin by digest where images are pulled, not by a moving tag.

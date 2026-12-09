# Dual-GPU VRAM Pooling via llama.cpp RPC

Run a model too big for either GPU (a dense 27B, ~21–28 GB) by pooling **two 16 GB cards
that live under different OS kernels** — one native on the host, one VFIO-passed-through to
a VM — into a single tensor-parallel forward pass. The host keeps its display.

```
host card 0e (native)  12 GB ─┐
                              ├─ 27B model fully in VRAM, 0 CPU offload, ~18.6 tok/s
VM   card 0f (passthrough) 12 GB ─┘
```

Measured: generation speed is **identical to a single-box run** — the RPC hop over the
host↔VM virtio bridge is effectively free. Both cards sit ~50% utilized (memory-bandwidth
bound), which is also why the shared host GPU doesn't stutter the desktop.

## Why this specific setup

- The two cards are owned by different kernels, so one process (`llama-server`) uses its
  **local** GPU directly and the **remote** GPU via `ggml-rpc-server`.
- Putting `llama-server` **in the VM** (local = passthrough card) and the RPC worker **on
  the host** (remote = display card) keeps the serving endpoint inside the isolated VM.

## Prereqs

- A llama.cpp build with CUDA **and** RPC for your GPU arch. For Blackwell (sm_120) the
  official `ggml-org` Ubuntu CUDA prebuilt works and **bundles its own CUDA runtime** +
  `ggml-rpc-server` — no toolkit install needed. **Use the same build commit on both
  machines** (the RPC wire protocol is not version-stable).
- Host and VM on the same isolated network (`ai-net`, 10.20.20.0/24 here).

## 1. Host — RPC worker on the display card

```bash
cd <LLAMA_DIR>          # e.g. the extracted prebuilt
LD_LIBRARY_PATH=. nohup ./ggml-rpc-server -H 10.20.20.1 -p 50052 -c \
  > /tmp/rpc-server.log 2>&1 &
# -c = local disk tensor cache (faster reloads). Loads ~half the model into card 0e.
```

## 2. Firewall — let ONLY the VM reach the RPC port

The RPC server is **unauthenticated** (trusted-network only). On the host (firewalld
`libvirt` zone rejects host-bound traffic by default):
```bash
firewall-cmd --zone=libvirt --add-rich-rule=\
'rule family="ipv4" source address="10.20.20.10" port port="50052" protocol="tcp" accept'
```
Scoped to the VM's IP → other hosts on the segment (e.g. the attacker box) can't touch it.

## 3. VM — llama-server with the split

```bash
cd <LLAMA_DIR>
LD_LIBRARY_PATH=. nohup ./llama-server \
  -m <MODEL>.gguf -a <served-name> \
  --rpc 10.20.20.1:50052 \
  -ngl 99 -fa on -c 32768 \
  --jinja --chat-template-file <template>.jinja \
  --host 10.20.20.10 --port 8000 \
  > /tmp/llama-server.log 2>&1 &
```
`--rpc` adds the host card as a second device; `-ngl 99` auto-splits layers ~50/50 across
local + remote by free VRAM. No explicit `--tensor-split` needed for two equal cards.

## 4. Verify

```bash
curl -s http://10.20.20.10:8000/v1/models        # served model listed
nvidia-smi --query-gpu=memory.used --format=csv   # host 0e ~12 GB (RPC tensors)
# a timed /v1/chat/completions call → ~18–19 tok/s for a dense 27B Q6_K
```

## Notes / gotchas

- Dense models get **no benefit** from `--cpu-moe` (that's for MoE experts). Pool VRAM or
  use a smaller quant.
- Both `ggml-rpc-server` and `llama-server` here are plain background processes — make them
  services if you want persistence across reboots.
- The firewall rule above is runtime-only unless you add `--permanent`.

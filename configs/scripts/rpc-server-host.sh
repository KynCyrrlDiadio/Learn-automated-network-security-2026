#!/usr/bin/env bash
# Host-side llama.cpp RPC worker on the display GPU (card 0e).
# Serves the host GPU's VRAM to the VM's llama-server over the isolated ai-net.
# Pair with the firewall rule in firewalld-isolation.sh (scopes :50052 to the VM only).
set -euo pipefail

LLAMA_DIR="${LLAMA_DIR:-$HOME/llama.cpp/bin}"   # dir with ggml-rpc-server + bundled libs
AI_NET_IP="${AI_NET_IP:-10.20.20.1}"            # host IP on the isolated AI network
PORT="${PORT:-50052}"

cd "$LLAMA_DIR"
exec env LD_LIBRARY_PATH="." ./ggml-rpc-server -H "$AI_NET_IP" -p "$PORT" -c
# -c = local disk tensor cache (faster reloads).
# NOTE: ggml-rpc-server is UNAUTHENTICATED — only run it on an isolated, firewalled network.

#!/usr/bin/env bash
# VM-side llama-server (card 0f, VFIO passthrough) with RPC split to the host card.
# MUST be the SAME llama.cpp build commit as the host rpc-server (RPC proto not versioned).
set -euo pipefail

LLAMA_DIR="${LLAMA_DIR:-$HOME/llama.cpp/bin}"
MODEL="${MODEL:-$HOME/model.gguf}"              # a dense 27B Q6_K fits the pooled 32 GB
SERVED_NAME="${SERVED_NAME:-local-model}"
TEMPLATE="${TEMPLATE:-$HOME/chat_template.jinja}"
RPC_HOST="${RPC_HOST:-10.20.20.1:50052}"        # host RPC worker
BIND_IP="${BIND_IP:-10.20.20.10}"               # VM IP on ai-net
PORT="${PORT:-8000}"

cd "$LLAMA_DIR"
exec env LD_LIBRARY_PATH="." ./llama-server \
  -m "$MODEL" -a "$SERVED_NAME" \
  --rpc "$RPC_HOST" \
  -ngl 99 -fa on -c 32768 \
  --jinja --chat-template-file "$TEMPLATE" \
  --reasoning-format auto \
  --temp 1.0 --top-p 0.95 --top-k 20 \
  --host "$BIND_IP" --port "$PORT"
# --rpc adds the host card as a 2nd device; -ngl 99 auto-splits layers ~50/50 by free VRAM.

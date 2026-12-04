#!/usr/bin/env bash
set -euo pipefail

export WEB_ORIGIN="${RENDER_EXTERNAL_URL:-http://localhost:${PORT:-10000}}"
bash /app/boot.sh &
api_pid=$!
node /web/node_modules/next/dist/bin/next start /web --hostname 0.0.0.0 --port "${PORT:-10000}" &
web_pid=$!
trap 'kill "$api_pid" "$web_pid" 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT
wait -n "$api_pid" "$web_pid"

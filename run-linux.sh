#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "Starting Upkar Jyotish Rust engine on http://127.0.0.1:17420 ..."
cargo run --release --manifest-path backend/Cargo.toml --bin jyotish-server &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT

echo "Starting Upkar Jyotish UI on http://localhost:1420 ..."
npm run dev

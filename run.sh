#!/usr/bin/env bash
set -euo pipefail

MODE="${1:-serve}"

echo "[1/4] Typechecking..."
npm run typecheck

echo "[2/4] Running Vitest edge-case and performance tests..."
npm test

echo "[3/4] Building production bundle..."
npm run build

if [[ "$MODE" == "--no-serve" || "$MODE" == "--ci" ]]; then
  echo "[4/4] Skipping preview server ($MODE mode)."
  exit 0
fi

echo "[4/4] Starting production preview on http://0.0.0.0:3000 ..."
npx vite preview --port=3000 --host=0.0.0.0

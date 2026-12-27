#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "${ACCORDPAY_TOKEN:-}" ]; then
 if [ ! -f deployments/testnet.json ]; then
  echo 'Run npm run deploy first, or set ACCORDPAY_TOKEN to the fixed DemoUSD SAC.' >&2
  exit 1
 fi
 ACCORDPAY_TOKEN="$(node -e 'const fs=require("node:fs");const m=JSON.parse(fs.readFileSync("deployments/testnet.json","utf8"));if(!/^C[A-Z2-7]{55}$/.test(m.token))throw Error("Invalid fixed DemoUSD SAC");process.stdout.write(m.token)')"
 export ACCORDPAY_TOKEN
fi
exec bash scripts/cargo.sh build --locked --target wasm32v1-none --release

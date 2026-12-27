#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -x work/cargo/bin/cargo ]; then
 export CARGO_HOME="$PWD/work/cargo" RUSTUP_HOME="$PWD/work/rustup"
 export PATH="$CARGO_HOME/bin:$PATH"
fi
exec cargo "$@"

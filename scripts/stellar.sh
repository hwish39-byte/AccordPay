#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -x work/stellar ]; then cli="$PWD/work/stellar"; else cli=stellar; fi
exec "$cli" --config-dir "$PWD/work/stellar-config" "$@"

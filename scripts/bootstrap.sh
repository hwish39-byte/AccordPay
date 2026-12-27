#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p work/stellar-config
if [ ! -f work/stellar-config/config.toml ]; then
 printf '[settings]\ndotenv_parent_resolution = false\n' > work/stellar-config/config.toml
fi
export CARGO_HOME="$PWD/work/cargo" RUSTUP_HOME="$PWD/work/rustup"
if [ ! -x "$CARGO_HOME/bin/cargo" ]; then
 curl --fail --proto '=https' --tlsv1.2 https://sh.rustup.rs -o work/rustup-init.sh
 sh work/rustup-init.sh -y --no-modify-path --profile minimal --default-toolchain 1.88.0
fi
"$CARGO_HOME/bin/rustup" target add wasm32v1-none --toolchain 1.88.0
if [ ! -x work/stellar ]; then
 case "$(uname -s):$(uname -m)" in
 Darwin:arm64) triple=aarch64-apple-darwin;; Darwin:x86_64) triple=x86_64-apple-darwin;;
 Linux:x86_64) triple=x86_64-unknown-linux-gnu;; Linux:aarch64) triple=aarch64-unknown-linux-gnu;;
 *) echo 'Install Stellar CLI 30.1.0 from the official release for this platform'; exit 1;;
 esac
 curl --fail --location "https://github.com/stellar/stellar-cli/releases/download/v30.1.0/stellar-cli-30.1.0-$triple.tar.gz" -o work/stellar.tar.gz
 tar -xzf work/stellar.tar.gz -C work
fi
"$CARGO_HOME/bin/rustc" --version
work/stellar --config-dir "$PWD/work/stellar-config" --version
npm ci

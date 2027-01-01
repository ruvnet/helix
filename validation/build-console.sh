#!/bin/sh
# Requires wasm-bindgen-cli 0.2.132, Binaryen 134 and rustup's wasm32-unknown-unknown target.
set -eu
cd "$(dirname "$0")/.."
wasm-bindgen --version | grep -F '0.2.132'
wasm-opt --version | grep -F '134'
CARGO_PROFILE_RELEASE_OPT_LEVEL=z CARGO_PROFILE_RELEASE_LTO=fat \
  cargo build --release --locked --no-default-features -p helix-wasm --target wasm32-unknown-unknown
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
wasm-bindgen --target web --out-dir "$out" --out-name helix \
  "${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/release/helix_wasm.wasm"
wasm-opt "$out/helix_bg.wasm" --enable-bulk-memory --enable-nontrapping-float-to-int \
  --enable-sign-ext --enable-multivalue --enable-reference-types -Oz -o "$out/optimized.wasm"
cp "$out/optimized.wasm" ui/pkg/helix_bg.wasm
cp "$out/helix.js" "$out/helix.d.ts" "$out/helix_bg.wasm.d.ts" ui/pkg/
node --test ui/*.test.mjs

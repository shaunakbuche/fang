#!/bin/sh
# Builds the virtual cup for the website: web/public/fang_virtual.wasm
# Needs zig (pip install ziglang) for its WebAssembly C library; no other tools.
set -e
cd "$(dirname "$0")"
ZIG="${ZIG:-python3 -m ziglang}"
$ZIG cc -target wasm32-wasi -mexec-model=reactor -O2 -std=c99 -Wall -Wextra \
  ../core/fang_core.c ../core/fang_record.c fang_virtual.c \
  -Wl,--export=fv_reset -Wl,--export=fv_new_fuel -Wl,--export=fv_k_fuel -Wl,--export=fv_bench -Wl,--export=fv_run \
  -Wl,--strip-all -o ../../web/public/fang_virtual.wasm
ls -l ../../web/public/fang_virtual.wasm

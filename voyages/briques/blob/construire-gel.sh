#!/bin/sh
# Voyages — briques/blob · bl-gel.c → bl-gel-wasm.js (module en base64). Outils : clang et wasm-ld 18, Node.
set -e
cd "$(dirname "$0")"
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
clang --target=wasm32 -O3 -msimd128 -ffast-math -nostdlib -fno-builtin-memset -fno-builtin-memcpy -Wl,--no-entry -Wl,--strip-all -o "$t/g.wasm" bl-gel.c
node -e '
const fs=require("fs"),b=fs.readFileSync(process.argv[1]);
fs.writeFileSync("bl-gel-wasm.js","/* Voyages — briques/blob · bl-gel.c en WebAssembly ("+b.length+" octets). Produit par construire-gel.sh, ne pas modifier. */\n(typeof self!==\"undefined\"?self:globalThis).BL_GEL_WASM=\""+b.toString("base64")+"\";\n");
console.log(b.length+" octets")' "$t/g.wasm"

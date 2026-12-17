#!/bin/sh
# Voyages — briques/lave · construit le module wasm depuis lave-sph.c, puis lave-wasm.js (le module en base64),
# puis lampe-a-lave-autonome.html (index.html, ses scripts mis en ligne).
# Outils : clang et wasm-ld (LLVM 18 ; Apache-2.0 avec exception LLVM), Node pour l'encodage et l'assemblage.
# Aucune bibliothèque C, aucun paquet npm. Le résultat ne dépend que des sources et de la version de clang.
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
clang --target=wasm32 -O3 -msimd128 -nostdlib -ffp-contract=off -fno-builtin \
  -Wl,--no-entry -Wl,--export=paires -Wl,--export=pas -Wl,--export=champ -Wl,--export=tailles \
  -Wl,--export=__heap_base -Wl,--import-memory -Wl,--strip-all \
  -o "$tmp/lave-sph.wasm" lave-sph.c
node - "$tmp/lave-sph.wasm" <<'JS'
const fs = require("fs");
const b = fs.readFileSync(process.argv[2]);
const tete = "/* Voyages — briques/lave · le cœur SPH en WebAssembly SIMD (" + b.length + " octets), en base64.\n" +
  " * Fichier produit par construire-wasm.sh depuis lave-sph.c : ne pas modifier à la main.\n" +
  " * Portage de @cesarvenzac/lava 1.0.0 (MIT, (c) 2026 César Venzac) : voir LICENCE-lava-MIT.txt. */\n";
fs.writeFileSync("lave-wasm.js", tete + "window.LAVE_WASM = \"" + b.toString("base64") + "\";\n");
console.log("lave-wasm.js : " + b.length + " octets de wasm");
// le fichier autonome : chaque <script src> d'index.html remplacé par son contenu
let html = fs.readFileSync("index.html", "utf8");
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => "<script>\n" + fs.readFileSync(f, "utf8").replace(/<\/script/gi, "<\\/script") + "\n</script>");
fs.writeFileSync("lampe-a-lave-autonome.html", html);
console.log("lampe-a-lave-autonome.html : " + Buffer.byteLength(html) + " octets");
JS

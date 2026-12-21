#!/bin/sh
# Voyages — briques/houle · construit le noyau de houle : houle.c → houle.wasm (en base64 dans houle-wasm.js),
# et le repli sans WebAssembly produit du même module par wasm2js (binaryen, Apache-2.0) dans houle-repli.js.
# Outils : clang et wasm-ld (LLVM 18), Node ; wasm2js : chemin dans $WASM2JS (paquet npm « binaryen », bin/wasm2js),
# sinon le repli existant est gardé tel quel (et le script le dit).
# Aucune bibliothèque C. Le résultat ne dépend que de houle.c et de la version de clang.
set -e
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
clang --target=wasm32 -O3 -nostdlib -ffp-contract=off -fno-builtin -Wall -Wno-unused-function \
  -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all -Wl,--initial-memory=1048576 -Wl,--max-memory=268435456 \
  -o "$tmp/houle.wasm" houle.c
node - "$tmp/houle.wasm" <<'JS'
const fs = require("fs");
const b = fs.readFileSync(process.argv[2]);
const tete = "/* Voyages — briques/houle · le noyau de houle en WebAssembly (" + b.length + " octets), en base64.\n" +
  " * Fichier produit par construire-wasm.sh depuis houle.c : ne pas modifier à la main. */\n";
fs.writeFileSync("houle-wasm.js", tete + "var HOULE_WASM = \"" + b.toString("base64") + "\";\nif (typeof window !== 'undefined') window.HOULE_WASM = HOULE_WASM;\n");
console.log("houle-wasm.js : " + b.length + " octets de wasm");
JS
if [ -n "$WASM2JS" ] && [ -x "$WASM2JS" ] || [ -n "$WASM2JS" ] && [ -f "$WASM2JS" ]; then
  # le repli n'a pas la fenêtre de particules (SANS_FENETRE) : sans WebAssembly, l'appareil est trop lent pour elle
  clang --target=wasm32 -O3 -nostdlib -ffp-contract=off -fno-builtin -DSANS_FENETRE -Wno-unused-function \
    -Wl,--no-entry -Wl,--export-dynamic -Wl,--strip-all -Wl,--initial-memory=1048576 -Wl,--max-memory=268435456 \
    -o "$tmp/houle-repli.wasm" houle.c
  node "$WASM2JS" "$tmp/houle-repli.wasm" -o "$tmp/repli.mjs"
  node - "$tmp/repli.mjs" <<'JS'
const fs = require("fs");
let src = fs.readFileSync(process.argv[2], "utf8");
// module ES → fonction classique HOULE_REPLI() qui rend les exports (même objet qu'une instance wasm)
src = src.replace(/^export var (\w+) = retasmFunc\.(\w+);$/gm, "");
src = src.replace(/^var retasmFunc = asmFunc\(([^)]*)\);$/m, "return asmFunc($1);");
src = src.replace(/^import .*$/gm, "");
const tete = "/* Voyages — briques/houle · repli sans WebAssembly : le même noyau, traduit en JS par wasm2js (binaryen, Apache-2.0)\n" +
  " * depuis houle.wasm. Fichier produit par construire-wasm.sh : ne pas modifier à la main. Mêmes résultats, au bit près. */\n";
fs.writeFileSync("houle-repli.js", tete + "function HOULE_REPLI() {\n" + src + "\n}\nif (typeof window !== 'undefined') window.HOULE_REPLI = HOULE_REPLI;\nif (typeof module !== 'undefined') module.exports = HOULE_REPLI;\n");
console.log("houle-repli.js : " + fs.statSync("houle-repli.js").size + " octets");
JS
else
  echo "wasm2js absent (WASM2JS non défini) : houle-repli.js gardé tel quel"
fi

// Voyages — briques/houle · charge les scripts classiques de la brique sous Node (sans DOM) et rend leurs globaux.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url));
export function charger(...noms) {
  const ctx = { console, Buffer, Math, Float64Array, Float32Array, Uint8Array, Int8Array, Int16Array, Uint16Array, Int32Array, Uint32Array, ArrayBuffer, WebAssembly, Object, Array, Error, atob: undefined, module: undefined };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const n of noms) vm.runInContext(fs.readFileSync(path.join(ici, '..', n), 'utf8'), ctx, { filename: n });
  return ctx;
}
export function noyau(sansWasm) {
  const c = charger('houle-wasm.js', 'houle-repli.js', 'houle-noyau.js');
  return c.HOULE_NOYAU(sansWasm ? null : c.HOULE_WASM, c.HOULE_REPLI);
}

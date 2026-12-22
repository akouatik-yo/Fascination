/* Calcule les âges de l'île (mêmes modèles que la page) et les embarque : node ages.mjs → il-temps-ages.js */
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
const ici = path.dirname(fileURLToPath(import.meta.url)); globalThis.window = globalThis;
for (const f of ['il-noyau.js', 'il-terrain.js', 'il-temps.js']) (0, eval)(fs.readFileSync(path.join(ici, f), 'utf8'));
const h = IL.temps.histoire(null); while (h.suivant()); const L = [h.neuve, ...h.ages];
const z = zlib.deflateSync(IL.temps.empaqueter(L), { level: 9, memLevel: 9 }), tete = { F: L[0].F, n: L[0].z.length, ages: L.map((i) => i.an), chutes: L.map((i) => i.chutes.map((q) => ({ x: +q.x.toFixed(1), z: +q.z.toFixed(1), haut: Math.round(q.haut), bas: Math.round(q.bas) }))) };
fs.writeFileSync(path.join(ici, 'il-temps-ages.js'), '/* Âges de l’île, calculés d’avance par ages.mjs (fichier produit : ne pas modifier). */\n(function (IL) { IL.agesEmbarques = { tete: ' + JSON.stringify(tete) + ", b64: '" + z.toString('base64') + "' }; })(window.IL);\n");
console.log(L.length, 'âges,', (z.length * 4 / 3 / 1024).toFixed(0), 'Ko');

// Prépare l'ouverture : fait pousser le premier flocon jusqu'à la part voulue et serre son état dans cr-flocon-depart.js.
// node flocon-depart.mjs [part=0.6]
import fs from 'fs'; import zlib from 'zlib'; import path from 'path'; import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const ici = path.dirname(fileURLToPath(import.meta.url)); createRequire(import.meta.url)('./cr-flocon-sim.js');
const CR = globalThis.CR, K = CR.floconNoyau(), v = CR.floconVoyages.liste[0], part = +process.argv[2] || 0.6;
const m = new K.Moteur({ graine: v.graine, meteo: v.meteo }); while (m.phase() < part && !m.fini) m.avancer();
const e = m.serrer(), z = zlib.deflateRawSync(Buffer.from(e.octets), { level: 9 });
const b = new K.Moteur({ graine: v.graine, meteo: v.meteo }); b.desserrer(e);
let faux = 0; for (let i = 0; i < K.TOTAL; i++) if (b.gel[i] !== m.gel[i] || b.ne[i] !== m.ne[i]) faux++;
fs.writeFileSync(path.join(ici, 'cr-flocon-depart.js'), '/* Le Cristal · le flocon de l’ouverture, déjà formé : écrit par flocon-depart.mjs, ne pas modifier. */\nwindow.CR.floconDepart = ' + JSON.stringify({ graine: v.graine, meteo: v.meteo, bord: e.bord, pas: e.pas, b64: z.toString('base64') }) + ';\n');
console.log('pas', m.pas, 'cellules', m.nombre, 'octets', z.length, 'cellules fausses après relecture', faux, 'journal', b.journal.length === m.journal.length);

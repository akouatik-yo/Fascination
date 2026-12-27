/* Cherche la place de tous les trains de la grande horloge et l'écrit dans ro-horloge.js : node plan-horloge.mjs
   À relancer seulement après avoir changé la composition (sinon la page s'ouvre avec la place gardée, sans chercher). */
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), f = fileURLToPath(new URL('./ro-horloge.js', import.meta.url));
const RO = require('./ro-moteur.js'); require('./ro-horloge.js');
RO.horloge.grande.chercher = true; const t = Date.now(); RO.horloge.grande(); const plan = RO.horloge.grande.plan;
const s = fs.readFileSync(f, 'utf8'), txt = '{\n' + Object.entries(plan).map(([k, v]) => '    ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + ' }';
fs.writeFileSync(f, s.replace(/\/\*PLAN\*\/[\s\S]*?\/\*FIN\*\//, () => '/*PLAN*/' + txt + '/*FIN*/'));
console.log(Object.keys(plan).length + ' trains placés en ' + (Date.now() - t) + ' ms');

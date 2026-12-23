/* Le Cristal · cuisson des pierres de départ : node voyages/briques/cristal/pierre-depart.mjs → cr-pierre-depart.js
   La concurrence des 5 200 germes est faite ici ; la page n'a plus qu'à redresser les survivants (trois entiers par cristal). */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const ICI = path.dirname(new URL(import.meta.url).pathname); globalThis.CR = {}; createRequire(import.meta.url)(ICI + '/cr-pierre-croissance.js');
const P = CR.pierreCroissance, L = [['quartz', 7], ['quartz', 11], ['fluorite', 5], ['octaedre', 9], ['pyrite', 4]];
let s = '/* Généré par pierre-depart.mjs : les survivants de la concurrence, trois entiers de 16 bits par cristal (germe, arrêt, dégagement). */\n(function (CR) {\n  \'use strict\';\n  CR.pierreDepart = {\n';
s += L.map(([m, g]) => { const B = P.cuire({ mineral: m, graine: g }); console.log(m, g, B.length / 3); return `    '${m}:${g}': '${Buffer.from(B.buffer).toString('base64')}'`; }).join(',\n');
fs.writeFileSync(ICI + '/cr-pierre-depart.js', s + '\n  };\n})(window.CR);\n');

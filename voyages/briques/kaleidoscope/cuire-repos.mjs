// Cuit kc-repos.js : la composition d'ouverture (première visite) déjà tombée, pour ne pas rejouer la chute à chaque ouverture.
// Usage : node cuire-repos.mjs   (après tout changement des pièces ou de la physique)
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const ICI = dirname(fileURLToPath(import.meta.url));
const monde = { console, Math, performance, setTimeout, location: { search: '' }, document: { getElementById: () => null, addEventListener() {} }, addEventListener() {} };
monde.window = monde;
vm.createContext(monde);
for (const f of ['kc-noyau.js', 'kc-pieces.js', 'kc-physique.js']) vm.runInContext(readFileSync(join(ICI, f), 'utf8'), monde, { filename: f });
const KC = monde.KC;
const e = KC.etat, o = { charge: e.charge, palette: e.palette, nombre: e.nombre, graine: e.graine };
KC.pieces.peupler(o);
const etats = KC.pieces.liste.map((p) => [p.x, p.y, p.a, p.vx || 0, p.vy || 0, p.w || 0, p._dort ? 1 : 0]);
writeFileSync(join(ICI, 'kc-repos.js'), `/* La Cathédrale de poche : composition d’ouverture au repos. FICHIER PRODUIT par « node cuire-repos.mjs ». */
window.KC.repos = ${JSON.stringify({ [[o.charge, o.palette, o.nombre, o.graine].join('|')]: etats })};
`);
console.log('kc-repos.js :', etats.length, 'pièces');

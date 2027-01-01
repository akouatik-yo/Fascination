/* Écrit dm-scenes.js : les scènes de chaque module (d'après le plan des menus), pour les cartes et le carnet de la maquette.
     node voyages/briques/domaine/scenes.mjs */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ICI = path.dirname(new URL(import.meta.url).pathname), DOSSIER = path.resolve(ICI, '..', 'menu', 'plan'), T = {};
for (const f of fs.readdirSync(DOSSIER).filter((f) => f.endsWith('.js')).sort()) {
  const c = { console }; c.window = c; c.MENU = { plan: (id, d) => { T[id] = d.scenes.map((s) => [s.id, s.nom]); } };
  vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(DOSSIER, f), 'utf8'), c, { filename: f });
}
fs.writeFileSync(path.join(ICI, 'dm-scenes.js'), '/* Écrit par scenes.mjs (ne pas modifier à la main) : module → [scène, nom]. */\n(window.DM = window.DM || {}).SCENES = ' + JSON.stringify(T) + ';\n');
console.log(`· dm-scenes.js : ${Object.keys(T).length} modules, ${Object.values(T).reduce((n, l) => n + l.length, 0)} scènes`);

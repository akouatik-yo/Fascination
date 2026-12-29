/* L'Orchestre impossible (module lutherie) · assembleur.
   node construire.mjs : lu-images.js (depuis images/), index.html (scripts à part) et orchestre-impossible.html (un seul fichier, ouvrable en file://).
   Les instruments sont trouvés tout seuls (lu-i-*.js) ; une ligne « // @charge chemin.js » dans un fichier ajoute une brique avant lui.
   Contrôles : fichier cité présent, syntaxe valide, aucune référence réseau, aucun nom d'outil d'IA ni prénom. */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const chemin = (f) => path.join(ICI, f);
const lire = (f) => fs.readFileSync(chemin(f), 'utf8');
const existe = (f) => fs.existsSync(chemin(f));
const sortie = process.argv.includes('--vers') ? path.resolve(process.argv[process.argv.indexOf('--vers') + 1]) : ICI;

/* les images deviennent un script : LU.images['nom'] = URL data: */
const TYPES = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
let images = "/* fabriqué par construire.mjs depuis images/ : ne pas modifier */\nwindow.LU = window.LU || {};\nLU.images = LU.images || {};\n";
for (const f of existe('images') ? fs.readdirSync(chemin('images')).sort() : []) {
  const ext = f.split('.').pop().toLowerCase();
  if (TYPES[ext]) images += `LU.images[${JSON.stringify(f.slice(0, -ext.length - 1))}] = 'data:${TYPES[ext]};base64,${fs.readFileSync(chemin('images/' + f)).toString('base64')}';\n`;
}
fs.writeFileSync(chemin('lu-images.js'), images);

/* l'ordre des fichiers */
const scripts = [];
const ajouter = (f) => {
  if (scripts.includes(f) || !existe(f)) return;
  if (!f.includes('vendor/')) for (const m of lire(f).matchAll(/^\s*\/\/\s*@charge\s+(\S+)/gm)) ajouter(m[1]);
  scripts.push(f);
};
const instruments = fs.readdirSync(ICI).filter((f) => /^lu-i-[\w-]+\.js$/.test(f)).sort();
const SOCLE = ['../refuge/vendor/three.min.js', 'lu-images.js', '../inclinaison/inclinaison.js', '../autorisations/autorisations.js', '../qualite/qualite.js', '../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/lutherie.js', '../manette/manette.js', '../manette/virtuelle.js', '../socle/garde-gl.js', 'lu-processeur.js', 'lu-son.js', 'lu-capteurs.js', 'lu-atelier.js', 'lu-maquettes.js'];
const FIN = ['lu-orchestre.js', 'lu-coquille.js'];
/* tout autre lu-*.js (modèles, formes…) passe avant les instruments */
const autres = fs.readdirSync(ICI).filter((f) => /^lu-[\w-]+\.js$/.test(f) && !f.startsWith('lu-i-') && !SOCLE.includes(f) && !FIN.includes(f)).sort();
const ORDRE = [...SOCLE, ...autres, ...instruments, ...FIN];
ORDRE.forEach(ajouter);
const absents = ORDRE.filter((f) => !existe(f));
const feuilles = ['../autorisations/autorisations.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css', 'lutherie.css', ...fs.readdirSync(ICI).filter((f) => /^lu-.*\.css$/.test(f)).sort()];

/* fichiers différés : une ligne « // @differe chemin.js » en tête d'un lu-*.js. La page les transporte sans les lancer
   (type inconnu du navigateur) ; le module les lit quand il en a besoin. Ni contrôle de syntaxe ni de réseau. */
const differes = [];
for (const f of scripts) if (!f.includes('vendor/')) for (const m of lire(f).matchAll(/^\s*\/\/\s*@differe\s+(\S+)/gm)) if (!differes.includes(m[1])) differes.push(m[1]);
const differesLa = differes.filter(existe), differesAbsents = differes.filter((f) => !existe(f));
const cleDiffere = (f) => path.basename(f).replace(/\.js$/, '');

/* les contrôles (les mots interdits sont écrits en morceaux, pour que ce fichier ne se déclare pas lui-même) */
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts\s*\(\s*["']http|\bimport\s*\(|navigator\.sendBeacon/;
const DONNEES = /(["'`])[A-Za-z0-9+\/=$.!%:;,]{80,}\1/g;
const fautes = [];
const controler = (nom, source, reseau) => {
  const net = source.replace(DONNEES, '""');
  const m = net.match(INTERDITS); if (m) fautes.push(nom + ' : mot interdit « ' + m[0] + ' »');
  if (reseau) { const r = net.match(RESEAU); if (r) fautes.push(nom + ' : référence réseau « ' + r[0] + ' »'); }
};
for (const f of [...scripts, ...feuilles]) {
  if (!existe(f)) { fautes.push(f + ' : fichier absent'); continue; }
  const source = lire(f);
  if (f.endsWith('.js')) { try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
  if (f !== 'lu-images.js' && !f.includes('vendor/')) controler(f, source, true);
}
for (const f of ['NOTES.md', 'LICENCES.txt', 'CONTRAT.md']) if (existe(f)) controler(f, lire(f), false);
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

/* les deux pages */
const tete = '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n<meta name="theme-color" content="#140a05">\n<title>L’Orchestre impossible</title>\n';
const fin = "<script>'use strict'; LU.demarrer();</script>\n</body>\n</html>\n";
if (sortie === ICI) fs.writeFileSync(chemin('index.html'), tete + feuilles.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n</head>\n<body>\n' + differesLa.map((f) => `<script type="text/plain" data-differe="${cleDiffere(f)}" src="${f}"></script>\n`).join('') + scripts.map((f) => `<script src="${f}"></script>`).join('\n') + '\n' + fin);
const css = feuilles.map(lire).join('\n');
const js = scripts.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
fs.mkdirSync(sortie, { recursive: true });
fs.writeFileSync(path.join(sortie, 'orchestre-impossible.html'), tete + '<style>\n' + css + '\n</style>\n</head>\n<body>\n' + differesLa.map((f) => `<script type="text/plain" data-differe="${cleDiffere(f)}">` + lire(f).replace(/<\/script/gi, '<\\/script') + '</script>\n').join('') + js + '\n' + fin);
const page = fs.readFileSync(path.join(sortie, 'orchestre-impossible.html'), 'utf8');
console.log(scripts.length + ' scripts, ' + instruments.length + ' instrument(s)' + (differesLa.length ? ', ' + differesLa.length + ' différé(s)' : '') + (absents.length + differesAbsents.length ? ' ; absents : ' + [...absents, ...differesAbsents].join(', ') : ''));
console.log('orchestre-impossible.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

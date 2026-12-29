/* L'Auberge · assembleur. `node construire.mjs --images` : images/ → au-images.js (data URI).
   `node construire.mjs` : au-images.js, puis index.html et auberge-autonome.html. */
import fs from 'node:fs';
import path from 'node:path';
const ICI = path.dirname(new URL(import.meta.url).pathname);
const TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const dossier = path.join(ICI, 'images');
let js = '/* Généré par construire.mjs : les images de images/, en data URI (sinon WebGL les refuse en file://). */\n(function (AU) {\n  \'use strict\';\n';
for (const f of fs.existsSync(dossier) ? fs.readdirSync(dossier).sort() : []) {
  const ext = f.split('.').pop();
  if (TYPES[ext]) js += `  AU.images['${f.slice(0, -ext.length - 1)}'] = 'data:${TYPES[ext]};base64,${fs.readFileSync(path.join(dossier, f)).toString('base64')}';\n`;
}
fs.writeFileSync(path.join(ICI, 'au-images.js'), js + '})(window.AU);\n');
if (process.argv.includes('--images')) process.exit(0);

import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const pages = fs.readdirSync(ICI).filter((f) => /^banc-.*\.html$/.test(f)).sort();
const desPages = (re) => pages.flatMap((f) => [...lire(f).matchAll(re)].map((m) => m[1]));
const BRIQUES = [...new Set(['../socle/garde-gl.js', '../socle/veille.js', '../socle/retour.js', '../socle/exporter.js', '../ecrin/ecrin.js', '../regie/etats.js', '../voyage/voyage.js', ...desPages(/src="(\.\.\/[^"]+\.js)"/g)])];
const FEUILLES = ['../socle/polices.css', '../ecrin/ecrin.css', '../voyage/voyage.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css', 'auberge.css'];
const MENUS = ['../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/auberge.js', '../manette/manette.js', '../menu/depuis-ecrin.js'];
BRIQUES.push(...MENUS.filter((f) => !BRIQUES.includes(f)));
const tous = fs.readdirSync(ICI).filter((f) => /^au-.*\.js$/.test(f)).sort();
/* noyau, images, moteur 3D, l'ordre des pages de banc, le reste ; la coquille en dernier */
const scripts = [...new Set(['au-noyau.js', 'au-images.js', ...desPages(/src="(au-3d[^"]*\.js)"/g), ...desPages(/src="(au-[^"]+\.js)"/g), ...tous])].filter((f) => tous.includes(f));

const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts|\bimport\s*\(|navigator\.sendBeacon/;
const DONNEES = /(["'`])(data:[^"'`]*|[A-Za-z0-9+\/=]{80,})\1/g;
const fautes = [];
for (const f of [...BRIQUES, ...FEUILLES.slice(1), ...scripts, ...['NOTES.md', 'LICENCES.txt', 'CONTRAT.md', 'banc.mjs', 'verif-illusions.mjs', 'verif-jeux.mjs', 'verif-3d.mjs', ...pages].filter((x) => fs.existsSync(path.join(ICI, x)))]) {
  if (!fs.existsSync(path.join(ICI, f))) { fautes.push(f + ' : fichier absent'); continue; }
  const source = lire(f).replace(DONNEES, '""'), code = f.endsWith('.js') || f.endsWith('.css');
  if (f.endsWith('.js')) { try { new Script(lire(f), { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
  const m = source.match(INTERDITS); if (m) fautes.push(f + ' : mot interdit « ' + m[0] + ' »');
  if (code) { const r = source.match(RESEAU); if (r) fautes.push(f + ' : référence réseau « ' + r[0] + ' »'); }
}
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

const tete = '<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#140c08">\n<title>L’Auberge des témoins incompatibles</title>\n';
fs.writeFileSync(path.join(ICI, 'index.html'), tete + FEUILLES.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n<body>\n' +
  [...BRIQUES, ...scripts].map((f) => `<script src="${f}"></script>`).join('\n') + '\n<script>AU.demarrer();</script>\n');
const css = [cssInline(), ...FEUILLES.slice(1).map(lire)].join('\n');
const corps = [...BRIQUES, ...scripts].map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
const page = tete + '<style>\n' + css + '\n</style>\n<body>\n' + corps + '\n<script>AU.demarrer();</script>\n';
fs.writeFileSync(path.join(ICI, 'auberge-autonome.html'), page);
console.log('index.html : ' + scripts.join(', '));
console.log('auberge-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

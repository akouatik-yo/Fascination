/* La Lettre dans le sirop · assembleur : écrit index.html (scripts à part) et sirop-autonome.html (un seul fichier).
   node voyages/briques/sirop/construire.mjs
   Refuse : un fichier absent, une syntaxe invalide, une référence réseau, un prénom de l'atelier ou un nom d'outil d'IA,
   une image citée absente ou une image de images/ inutilisée. Tous les si-*.js sont pris : si-noyau.js d'abord, puis
   l'ordre des pages banc-*.html, puis les autres (CONTRAT.md, section 1). */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const BASE = ['../socle/garde-gl.js', '../socle/veille.js', '../socle/retour.js', '../socle/exporter.js', '../qualite/qualite.js', '../coffre/coffre.js', '../son/sortie.js', '../gl/gl.js', '../ecrin/ecrin.js'];
const PAGES = fs.readdirSync(ICI).filter((f) => /^banc-.*\.html$/.test(f)).sort();
const scriptsDesPages = (re) => PAGES.flatMap((f) => [...fs.readFileSync(path.join(ICI, f), 'utf8').matchAll(re)].map((m) => m[1]));
const MENUS = ['../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/sirop.js', '../manette/manette.js', '../menu/depuis-ecrin.js'];
const BRIQUES = [...new Set([...BASE, ...scriptsDesPages(/src="(\.\.\/[^"]+\.js)"/g), ...MENUS])];
const FEUILLES = ['../socle/polices.css', '../ecrin/ecrin.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css', 'sirop.css'];
const tous = fs.readdirSync(ICI).filter((f) => /^si-.*\.js$/.test(f)).sort();
const scripts = [...new Set(['si-noyau.js', ...scriptsDesPages(/src="(si-[^"]+\.js)"/g), ...tous])].filter((f) => tous.includes(f));

/* les mots interdits sont écrits en morceaux, pour que ce fichier ne se déclare pas lui-même */
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts|\bimport\s*\(|navigator\.sendBeacon/;
const DONNEES = /(["'`])[A-Za-z0-9+\/=$.!%]{80,}\1/g;
const fautes = [];
const controler = (nom, source, reseau) => {
  const net = source.replace(DONNEES, '""'), m = net.match(INTERDITS);
  if (m) fautes.push(nom + ' : mot interdit « ' + m[0] + ' »');
  if (reseau) { const r = net.match(RESEAU); if (r) fautes.push(nom + ' : référence réseau « ' + r[0] + ' »'); }
};
for (const f of [...BRIQUES, ...FEUILLES.slice(1), ...scripts]) {
  if (!fs.existsSync(path.join(ICI, f))) { fautes.push(f + ' : fichier absent'); continue; }
  const source = fs.readFileSync(path.join(ICI, f), 'utf8');
  if (f.endsWith('.js')) { try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
  controler(f, source, true);
}
const cites = new Set([...scripts, 'sirop.css'].flatMap((f) => [...fs.readFileSync(path.join(ICI, f), 'utf8').matchAll(/["'(](images\/[\w.-]+\.(?:webp|png|jpg|svg))(?=["')])/g)].map((m) => m[1])));
for (const f of cites) if (!fs.existsSync(path.join(ICI, f))) fautes.push(f + ' : image citée mais absente');
if (fs.existsSync(path.join(ICI, 'images'))) for (const f of fs.readdirSync(path.join(ICI, 'images'))) if (!cites.has('images/' + f)) fautes.push('images/' + f + ' : aucune ligne ne s’en sert');
for (const f of ['NOTES.md', 'LICENCES.txt', 'CONTRAT.md', 'banc.mjs', 'verif-fluide.mjs', 'verif-taylor.mjs', ...PAGES])
  if (fs.existsSync(path.join(ICI, f))) controler(f, fs.readFileSync(path.join(ICI, f), 'utf8'), false);
/* deux fichiers qui posent le même nom sous SI s'écrasent sans bruit : on le crie */
const poses = {};
for (const f of scripts) for (const m of fs.readFileSync(path.join(ICI, f), 'utf8').matchAll(/^\s*SI\.(\w+) = \{/gm)) (poses[m[1]] || (poses[m[1]] = new Set())).add(f);
for (const k in poses) if (poses[k].size > 1) fautes.push('SI.' + k + ' est posé par ' + [...poses[k]].join(' et ') + ' : le second efface le premier');
if (!fs.existsSync(path.join(ICI, 'LICENCE-Ballet-OFL.txt'))) fautes.push('LICENCE-Ballet-OFL.txt : texte de licence absent (calligraphies)');
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

const tete = '<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#3a2414">\n<title>La Lettre dans le sirop</title>\n';
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
/* le texte de la licence des calligraphies voyage avec la page */
const licence = '<!--\n' + lire('LICENCE-Ballet-OFL.txt').replace(/--+/g, '—') + '\n-->\n';
fs.writeFileSync(path.join(ICI, 'index.html'), tete +
  FEUILLES.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n<body>\n' +
  [...BRIQUES, ...scripts].map((f) => `<script src="${f}"></script>`).join('\n') + '\n<script>SI.demarrer();</script>\n');
const TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const inclure = (s) => s.replace(/(["'(])(images\/[\w.-]+\.(webp|png|jpg|svg))(?=["')])/g, (tout, q, f, ext) =>
  fs.existsSync(path.join(ICI, f)) ? q + 'data:' + TYPES[ext] + ';base64,' + fs.readFileSync(path.join(ICI, f)).toString('base64') : tout);
const css = [cssInline(), ...FEUILLES.slice(1).map(lire)].join('\n');
const js = [...BRIQUES, ...scripts].map((f) => '<script>\n' + inclure(lire(f)).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
const page = tete + licence + '<style>\n' + inclure(css) + '\n</style>\n<body>\n' + js + '\n<script>SI.demarrer();</script>\n';
fs.writeFileSync(path.join(ICI, 'sirop-autonome.html'), page);
console.log('index.html : ' + scripts.length + ' scripts (' + scripts.join(', ') + ')');
console.log('sirop-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

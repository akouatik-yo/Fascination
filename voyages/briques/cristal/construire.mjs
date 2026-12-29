/* Le Cristal · assembleur.
   node voyages/briques/cristal/construire.mjs --images   : images/ → cr-images.js (data URI), rien d'autre ;
   node voyages/briques/cristal/construire.mjs            : cr-images.js, puis index.html (scripts à part) et
                                                            cristal-autonome.html (un seul fichier).
   Contrôles stricts, chacun refuse l'assemblage : fichier cité présent, syntaxe valide, aucune référence réseau, aucun
   prénom de l'atelier ni nom d'outil d'IA, aucun lieu plus précis que la région. Tous les cr-*.js et cr-*.css sont pris :
   noyau et images d'abord, puis l'ordre des pages banc-*.html, puis le reste, la coquille en dernier. */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');
const existe = (f) => fs.existsSync(path.join(ICI, f));
const TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };

/* 1. les images */
let im = '/* Généré par construire.mjs : les images de images/, en data URI (sinon WebGL les refuse en file://). */\n(function (CR) {\n  \'use strict\';\n';
const dossier = path.join(ICI, 'images');
if (fs.existsSync(dossier)) for (const f of fs.readdirSync(dossier).sort()) {
  const ext = f.split('.').pop();
  if (TYPES[ext]) im += `  CR.images['${f.slice(0, -ext.length - 1)}'] = 'data:${TYPES[ext]};base64,${fs.readFileSync(path.join(dossier, f)).toString('base64')}';\n`;
}
fs.writeFileSync(path.join(ICI, 'cr-images.js'), im + '})(window.CR);\n');
if (process.argv.includes('--images')) { console.log('cr-images.js : ' + (im.length / 1024).toFixed(0) + ' Ko'); process.exit(0); }

const { cssInline } = await import('../socle/fabriquer-inline.mjs');
const BASE = ['../socle/garde-gl.js', '../socle/veille.js', '../socle/retour.js', '../socle/exporter.js', '../gl/gl.js', '../ecrin/ecrin.js', '../coffre/coffre.js', '../son/sortie.js', '../regie/etats.js', '../voyage/voyage.js'];
const pages = fs.readdirSync(ICI).filter((f) => /^banc-.*\.html$/.test(f)).sort();
const desPages = (re) => pages.flatMap((f) => [...lire(f).matchAll(re)].map((m) => m[1]));
const MENUS = ['../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/cristal.js', '../manette/manette.js', '../menu/depuis-ecrin.js'];
const BRIQUES = [...new Set([...BASE, ...desPages(/src="(\.\.\/[^"]+\.js)"/g), ...MENUS])];
const tous = fs.readdirSync(ICI).filter((f) => /^cr-.*\.js$/.test(f)).sort();
const FIN = ['cr-interface.js'];
const scripts = [...new Set(['cr-noyau.js', 'cr-images.js', ...desPages(/src="(cr-[^"]+\.js)"/g), ...tous])].filter((f) => tous.includes(f) && !FIN.includes(f)).concat(FIN.filter((f) => tous.includes(f)));
const FEUILLES = ['../socle/polices.css', '../ecrin/ecrin.css', '../coffre/coffre.css', '../voyage/voyage.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css', 'cristal.css', ...fs.readdirSync(ICI).filter((f) => /^cr-.*\.css$/.test(f)).sort()];

/* les mots interdits sont écrits en morceaux, pour que ce fichier ne se déclare pas lui-même */
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
/* liste de mots à refuser en plus, tenue hors du dépôt : une expression par ligne */
const LIEUX = process.env.VOYAGES_MOTS_REFUSES && fs.existsSync(process.env.VOYAGES_MOTS_REFUSES) ? new RegExp(fs.readFileSync(process.env.VOYAGES_MOTS_REFUSES, 'utf8').split('\n').filter(Boolean).join('|'), 'i') : null;
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts\s*\(\s*["']http|\bimport\s*\(|navigator\.sendBeacon/;
const DONNEES = /(["'`])[A-Za-z0-9+\/=$.!%:;,]{80,}\1/g;
const fautes = [];
const controler = (nom, source, reseau) => {
  const net = source.replace(DONNEES, '""');
  for (const re of [INTERDITS, LIEUX].filter(Boolean)) { const m = net.match(re); if (m) fautes.push(nom + ' : mot interdit « ' + m[0] + ' »'); }
  if (reseau) { const r = net.match(RESEAU); if (r) fautes.push(nom + ' : référence réseau « ' + r[0] + ' »'); }
};
for (const f of [...BRIQUES, ...FEUILLES.slice(1), ...scripts]) {
  if (!existe(f)) { fautes.push(f + ' : fichier absent'); continue; }
  const source = lire(f);
  if (f.endsWith('.js')) { try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
  if (f !== 'cr-images.js') controler(f, source, true);
}
for (const f of ['NOTES.md', 'LICENCES.txt', 'CONTRAT.md', ...pages]) if (existe(f)) controler(f, lire(f), false);
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

const tete = '<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#070b18">\n<title>Le Cristal</title>\n';
fs.writeFileSync(path.join(ICI, 'index.html'), tete +
  FEUILLES.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n<body>\n' +
  [...BRIQUES, ...scripts].map((f) => `<script src="${f}"></script>`).join('\n') + '\n<script>CR.demarrer();</script>\n');
const css = [cssInline(), ...FEUILLES.slice(1).map(lire)].join('\n');
const js = [...BRIQUES, ...scripts].map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
fs.writeFileSync(path.join(ICI, 'cristal-autonome.html'), tete + '<style>\n' + css + '\n</style>\n<body>\n' + js + '\n<script>CR.demarrer();</script>\n');
const page = lire('cristal-autonome.html');
console.log('index.html : ' + scripts.length + ' scripts (' + scripts.join(', ') + ')');
console.log('cristal-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

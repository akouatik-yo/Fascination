/* Les Îles de la casserole · assembleur : écrit index.html (scripts à part) et iles-autonome.html (un seul fichier).
   node voyages/briques/iles/construire.mjs [--essai]
   Contrôles stricts, chacun refuse l'assemblage : tout fichier cité existe ; chaque script a une syntaxe valide ; aucune
   référence réseau (ressource distante, fetch, XMLHttpRequest, WebSocket, import) ; aucun prénom de l'atelier ni nom d'outil
   d'IA dans le texte (les champs de cellules encodés, faits de lettres sans espaces, ne sont pas lus) ; chaque image citée
   existe (vignettes.mjs les cuit) et aucune image de images/ n'est oubliée.
   Tous les il-*.js du dossier sont pris : il-noyau.js d'abord, puis l'ordre des pages banc-*.html, puis les autres (CONTRAT.md, section 1). */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const BASE = ['../socle/garde-gl.js', '../socle/veille.js', '../socle/retour.js', '../socle/exporter.js', '../qualite/qualite.js', '../ecrin/ecrin.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/iles.js', '../manette/manette.js', '../menu/depuis-ecrin.js', '../coffre/coffre.js', '../regie/etats.js', '../voyage/voyage.js'];
/* les briques que les pages des bancs chargent (banc-*.html) sont reprises d'elles-mêmes */
const DES_BANCS = fs.readdirSync(ICI).filter((f) => /^banc-.*\.html$/.test(f)).flatMap((f) => [...fs.readFileSync(path.join(ICI, f), 'utf8').matchAll(/src="(\.\.\/[^"]+\.js)"/g)].map((m) => m[1]));
const BRIQUES = [...new Set([...BASE, ...DES_BANCS])];
const FEUILLES = ['../socle/polices.css', '../ecrin/ecrin.css', '../coffre/coffre.css', '../voyage/voyage.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css', 'iles.css'];
/* ordre : il-noyau.js, puis celui qu'emploient les pages des bancs (éprouvé par leurs auteurs), puis le reste */
const tous = fs.readdirSync(ICI).filter((f) => /^il-.*\.js$/.test(f)).sort();
const desPages = fs.readdirSync(ICI).filter((f) => /^banc-.*\.html$/.test(f)).sort().flatMap((f) => [...fs.readFileSync(path.join(ICI, f), 'utf8').matchAll(/src="(il-[^"]+\.js)"/g)].map((m) => m[1]));
const scripts = [...new Set(['il-noyau.js', ...desPages, ...tous])].filter((f) => tous.includes(f));

/* les mots interdits sont écrits en morceaux, pour que ce fichier ne se déclare pas lui-même */
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts|\bimport\s*\(|navigator\.sendBeacon/;
const DONNEES = /(["'`])[A-Za-z0-9+\/=$.!%]{80,}\1/g;
const fautes = [], ESSAI = process.argv.includes('--essai');   // --essai : assemble quand même pendant le travail à plusieurs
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
/* les images : chacune citée existe, chacune présente sert */
const cites = new Set(scripts.flatMap((f) => [...fs.readFileSync(path.join(ICI, f), 'utf8').matchAll(/["'(](images\/[\w.-]+\.(?:webp|png|jpg|svg))(?=["')])/g)].map((m) => m[1])));
for (const f of cites) if (!fs.existsSync(path.join(ICI, f))) fautes.push(f + ' : image citée mais absente ');
if (fs.existsSync(path.join(ICI, 'images'))) for (const f of fs.readdirSync(path.join(ICI, 'images'))) if (!cites.has('images/' + f)) fautes.push('images/' + f + ' : aucune ligne ne s’en sert');
for (const f of ['NOTES.md', 'LICENCES.txt', 'CONTRAT.md', 'ORIGINES.md', 'DEMANDES-IMAGES.md', 'banc.mjs', ...fs.readdirSync(ICI).filter((x) => /^banc-.*\.html$/.test(x))])
  if (fs.existsSync(path.join(ICI, f))) controler(f, fs.readFileSync(path.join(ICI, f), 'utf8'), false);
if (fautes.length) { console.error((ESSAI ? 'À corriger (essai) :' : 'Assemblage refusé :') + '\n  ' + fautes.join('\n  ')); if (!ESSAI) process.exit(1); }

const tete = '<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#04060b">\n<title>Les Îles de la casserole</title>\n';
const lire = (f) => fs.readFileSync(path.join(ICI, f), 'utf8');

fs.writeFileSync(path.join(ICI, 'index.html'), tete +
  FEUILLES.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n<body>\n' +
  [...BRIQUES, ...scripts].map((f) => `<script src="${f}"></script>`).join('\n') + '\n<script>IL.demarrer();</script>\n');

/* autonome : polices en data URI, images référencées par url("images/…") ou 'images/…' incluses */
const TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' };
const inclure = (s) => s.replace(/(["'(])(images\/[\w.-]+\.(webp|png|jpg|svg))(?=["')])/g, (tout, q, f, ext) =>
  fs.existsSync(path.join(ICI, f)) ? q + 'data:' + TYPES[ext] + ';base64,' + fs.readFileSync(path.join(ICI, f)).toString('base64') : tout);
const css = [cssInline(), ...FEUILLES.slice(1).map(lire)].join('\n');
const js = [...BRIQUES, ...scripts].map((f) => '<script>\n' + inclure(lire(f)).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
const page = tete + '<style>\n' + inclure(css) + '\n</style>\n<body>\n' + js + '\n<script>IL.demarrer();</script>\n';
if (/(?:src|href)\s*=\s*["']https?:/i.test(page)) { console.error('Assemblage refusé : référence réseau dans la page assemblée'); process.exit(1); }
fs.writeFileSync(path.join(ICI, 'iles-autonome.html'), page);

console.log('index.html : ' + scripts.length + ' scripts du module (' + scripts.join(', ') + ')');
console.log('iles-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

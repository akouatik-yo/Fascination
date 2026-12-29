/* Badaboum & Fils · assembleur.
   node construire.mjs : bf-images-jeu.js (depuis images/), index.html et badaboum-autonome.html (un seul fichier, ouvrable en file://).
   Contrôles : chaque fichier cité présent, syntaxe valide, aucune référence réseau, aucun nom d'outil ni prénom. */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const chemin = (f) => path.join(ICI, f);
const lire = (f) => fs.readFileSync(chemin(f), 'utf8');
const existe = (f) => fs.existsSync(chemin(f));

/* les images de l'interface, embarquées pour marcher hors ligne */
const images = fs.readdirSync(chemin('images')).filter((f) => f.endsWith('.webp')).sort();
fs.writeFileSync(chemin('bf-images-jeu.js'), '/* Badaboum & Fils · images de l’interface (dossier images/). Fichier fabriqué par construire.mjs, ne pas modifier. */\n(function (R) { const BF = R.BF = R.BF || {}, I = BF.imagesJeu = {};\n' +
  images.map((f) => `I['${f.slice(0, -5)}'] = 'data:image/webp;base64,${fs.readFileSync(chemin('images/' + f)).toString('base64')}';`).join('\n') + "\n})(typeof window !== 'undefined' ? window : globalThis);\n");

/* 1. l'ordre : dessin de Fracas (lu, jamais copié), son commun, moteur, rendu, jeu */
const MOTEUR = ['bf-moteur.js', 'bf-charges.js', 'bf-structures.js', 'bf-travail.js'];
const RENDU = ['bf-poussiere.js', 'bf-rendu-matiere.js', 'bf-rendu-immeuble.js', 'bf-ville.js', 'bf-rendu-images.js', 'bf-rendu-charges.js'];
const JEU = ['bf-images-jeu.js', 'bf-jeu.js'];
const APRES = ['bf-bureau.js', 'bf-prepa.js', 'bf-constructeur.js', 'bf-menu.js'];
/* les menus communs et la manette : après le juge de qualité, avant le son (volume général) */
const MENUS = ['../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/badaboum.js', '../manette/manette.js', '../manette/virtuelle.js'];
const FEUILLES = ['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'];
const connus = new Set([...MOTEUR, ...RENDU, 'bf-rendu.js', ...JEU, ...APRES]);
const autres = fs.readdirSync(ICI).filter((f) => /^bf-.*\.js$/.test(f) && !connus.has(f)).sort();
const missions = existe('missions') ? fs.readdirSync(chemin('missions')).filter((f) => f.endsWith('.js')).sort().map((f) => 'missions/' + f) : [];
const scripts = ['../refuge/vendor/three.min.js', '../qualite/qualite.js', '../socle/garde-gl.js', ...MENUS, '../fracas/fc-rendu-encre.js', '../son/moteur-son.js',
  ...MOTEUR, ...autres.filter((f) => !/rendu/.test(f)), ...RENDU, ...autres.filter((f) => /rendu/.test(f)), 'bf-rendu.js', ...JEU, ...missions, ...APRES];

/* 2. les contrôles (les mots interdits sont écrits en morceaux, pour que ce fichier ne se déclare pas lui-même) */
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts\s*\(\s*["']http|\bimport\s*\(|navigator\.sendBeacon/;
const DONNEES = /(["'`(,])[A-Za-z0-9+\/=]{80,}/g;
const fautes = [];
const controler = (nom, source, reseau) => {
  const net = source.replace(DONNEES, '$1');
  const m = net.match(INTERDITS); if (m) fautes.push(nom + ' : mot interdit « ' + m[0] + ' »');
  if (reseau) { const r = net.match(RESEAU); if (r) fautes.push(nom + ' : référence réseau « ' + r[0] + ' »'); }
};
const absents = scripts.filter((f) => !existe(f));
if (absents.length) fautes.push('fichiers absents : ' + absents.join(', '));
for (const f of [...scripts.filter(existe), 'badaboum.css']) {
  const source = lire(f), etranger = f.startsWith('../');
  if (f.endsWith('.js')) { try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
  if (!etranger) controler(f, source, true);
}
/* les notes : les chemins de travail (hors dépôt) sont signalés, pas refusés */
for (const f of ['MISSIONS.md', 'LICENCES.txt', 'CONTRAT.md']) if (existe(f)) { const t = lire(f), net = t.replace(/\/tmp\/[^\s`)]*/g, ''); if (net !== t) console.warn('à nettoyer avant dépôt : ' + f + ' cite des chemins de travail'); controler(f, net, false); }
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

/* 3. les deux pages ; les polices viennent de la feuille de Fracas */
const polices = (lire('../fracas/fracas.css').match(/@font-face\s*\{[^}]*\}/g) || []).join('\n');
const tete = '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n<meta name="theme-color" content="#1a1420">\n<title>Badaboum &amp; Fils</title>\n<style>' + polices + '</style>\n';
const fin = '<script>\'use strict\'; BF.jeu.demarrer();</script>\n</body>\n</html>\n';
fs.writeFileSync(chemin('index.html'), tete + FEUILLES.map((f) => `<link rel="stylesheet" href="${f}">\n`).join('') + '<link rel="stylesheet" href="badaboum.css">\n</head>\n<body>\n' + scripts.map((f) => `<script src="${f}"></script>`).join('\n') + '\n' + fin);
const js = scripts.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
fs.writeFileSync(chemin('badaboum-autonome.html'), tete + '<style>\n' + FEUILLES.map(lire).join('\n') + '\n' + lire('badaboum.css') + '\n</style>\n</head>\n<body>\n' + js + '\n' + fin);
const page = lire('badaboum-autonome.html');
console.log('index.html : ' + scripts.length + ' scripts, ' + images.length + ' images' + (missions.length ? ', ' + missions.length + ' fichiers de mission' : ''));
console.log('badaboum-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

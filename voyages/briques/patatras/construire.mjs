/* La Maison Patatras · assembleur.
   node construire.mjs : mp-images-jeu.js (images du menu et du bac), index.html (scripts à part) et patatras-autonome.html (un seul fichier, ouvrable en file://).
   Contrôles : chaque fichier cité présent, syntaxe valide, aucune référence réseau, aucun nom d'outil d'IA ni prénom. Fracas est lu, jamais modifié. */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const chemin = (f) => path.join(ICI, f);
const lire = (f) => fs.readFileSync(chemin(f), 'utf8');
const existe = (f) => fs.existsSync(chemin(f));

/* 1. les images du jeu (images/jeu-*.webp) en base64 : un file:// ne sert pas de fichier à une toile */
const imgs = fs.readdirSync(chemin('images')).filter((f) => /^jeu-.*\.webp$/.test(f)).sort();
fs.writeFileSync(chemin('mp-images-jeu.js'), '/* fabriqué par construire.mjs : ne pas modifier */\n(function(R){var MP=R.MP=R.MP||{};var I=MP.imagesJeu=MP.imagesJeu||{};\n' + imgs.map((f) => 'I[' + JSON.stringify(f.slice(4, -5)) + ']="data:image/webp;base64,' + fs.readFileSync(chemin('images/' + f)).toString('base64') + '";').join('\n') + '\n})(typeof window!=="undefined"?window:globalThis);\n');

/* 2. l'ordre : moteur de Fracas, notre moteur, les machines, le rendu, le son, le jeu */
const F = '../fracas/';
const MOTEUR = ['vendor/rapier3d.js', 'fc-matieres.js', 'fc-munitions.js', 'fc-regles.js', 'fc-moteur-outils.js', 'fc-moteur-physique.js', 'fc-moteur-reactions.js', 'fc-moteur-buts.js', 'fc-moteur.js', 'fc-mecanismes.js'].map((f) => F + f);
const machines = fs.readdirSync(chemin('machines')).filter((f) => f.endsWith('.js')).sort().map((f) => 'machines/' + f);
const RENDU = ['../refuge/vendor/three.min.js', '../qualite/qualite.js', '../socle/garde-gl.js', F + 'fc-rendu-encre.js', F + 'fc-rendu.js', F + 'fc-rendu-decor.js', F + 'fc-rendu-monde.js', F + 'fc-objets.js', F + 'fc-objets-suite.js', F + 'fc-effets.js', 'mp-objets.js', 'mp-images.js', 'mp-decor.js', 'mp-betes.js', 'mp-rendu.js'];
const SON = ['../son/moteur-son.js', F + 'fc-son.js'];
const JEU = ['mp-images-jeu.js', 'mp-jeu.js', 'mp-maison.js', 'mp-atelier.js', 'mp-menu.js'];
/* les menus communs et la manette : après le juge de qualité, avant le son (volume général) */
const MENUS = ['../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../menu/plan/patatras.js', '../manette/manette.js', '../manette/virtuelle.js'];
const FEUILLES = ['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'];
const PIECES = [...new Set(['mp-moteur.js', 'mp-pieces.js', 'mp-pieces-suite.js', ...fs.readdirSync(ICI).filter((f) => /^mp-pieces-.*\.js$/.test(f)).sort()])]; // les pièces ajoutées : avant les machines
const connus = new Set([...MOTEUR, ...RENDU, ...MENUS, ...SON, ...JEU, ...PIECES]);
const autres = fs.readdirSync(ICI).filter((f) => /^mp-.*\.js$/.test(f) && !connus.has(f)).sort(); // un fichier ajouté par un autre rôle : avant le jeu
const scripts = [...MOTEUR, ...PIECES, ...machines, ...RENDU, ...MENUS, ...SON, ...autres, ...JEU];

/* 3. les contrôles (les mots interdits sont écrits en morceaux, pour que ce fichier ne se déclare pas lui-même) */
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts\s*\(\s*["']http|\bimport\s*\(|navigator\.sendBeacon/;
const DONNEES = /(["'`(,])[A-Za-z0-9+\/=]{80,}/g;
const fautes = [];
const controler = (nom, source, reseau) => { const net = source.replace(DONNEES, '$1'), m = net.match(INTERDITS); if (m) fautes.push(nom + ' : mot interdit « ' + m[0] + ' »'); if (reseau) { const r = net.match(RESEAU); if (r) fautes.push(nom + ' : référence réseau « ' + r[0] + ' »'); } };
const absents = scripts.filter((f) => !existe(f)); if (absents.length) fautes.push('fichiers absents : ' + absents.join(', '));
for (const f of [...scripts.filter(existe), 'patatras.css']) {
  const source = lire(f), etranger = f.startsWith('..');
  if (f.endsWith('.js')) { try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
  if (!etranger) controler(f, source, true);
}
for (const f of ['NOTES.md', 'MACHINES.md', 'LICENCES.txt', 'CONTRAT.md']) if (existe(f)) controler(f, lire(f), false);
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

/* 4. les deux pages ; les polices sont celles de Fracas, reprises de sa feuille */
const polices = lire(F + 'fracas.css').split('\n').filter((l) => l.startsWith('@font-face')).join('\n');
const tete = '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n<meta name="theme-color" content="#2b1a12">\n<title>La Maison Patatras</title>\n<style>\n' + polices + '\n</style>\n';
const fin = '<script>\'use strict\'; MP.jeu.demarrer();</script>\n</body>\n</html>\n';
fs.writeFileSync(chemin('index.html'), tete + FEUILLES.map((f) => `<link rel="stylesheet" href="${f}">\n`).join('') + '<link rel="stylesheet" href="patatras.css">\n</head>\n<body>\n' + scripts.map((f) => `<script src="${f}"></script>`).join('\n') + '\n' + fin);
const js = scripts.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
fs.writeFileSync(chemin('patatras-autonome.html'), tete + '<style>\n' + FEUILLES.map(lire).join('\n') + '\n' + lire('patatras.css') + '\n</style>\n</head>\n<body>\n' + js + '\n' + fin);
const page = lire('patatras-autonome.html');
console.log('index.html : ' + scripts.length + ' scripts, ' + machines.length + ' machine(s), ' + imgs.length + ' images de jeu');
console.log('patatras-autonome.html : ' + (page.length / 1024 / 1024).toFixed(1) + ' Mo (' + (gzipSync(page).length / 1024 / 1024).toFixed(1) + ' Mo compressés)');

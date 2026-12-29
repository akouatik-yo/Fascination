/* Fracas · assembleur.
   node construire.mjs : index.html (scripts à part) et fracas-autonome.html (un seul fichier, ouvrable en file://).
   Contrôles : chaque fichier cité présent, syntaxe valide, aucune référence réseau, aucun nom d'outil d'IA ni prénom.
   --permissif : assemble malgré les fichiers encore absents (pendant le chantier seulement). */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const chemin = (f) => path.join(ICI, f);
const lire = (f) => fs.readFileSync(chemin(f), 'utf8');
const existe = (f) => fs.existsSync(chemin(f));
const permissif = process.argv.includes('--permissif');

/* 1. l'ordre : moteur, niveaux, rendu, son, carnet, machine, jeu */
const MOTEUR = ['vendor/rapier3d.js', 'fc-matieres.js', 'fc-munitions.js', 'fc-regles.js', 'fc-moteur-outils.js', 'fc-moteur-physique.js', 'fc-moteur-reactions.js', 'fc-moteur-buts.js', 'fc-moteur.js', 'fc-mecanismes.js', 'fc-moteur-modes.js'];
const RENDU = ['../refuge/vendor/three.min.js', '../qualite/qualite.js', '../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../manette/manette.js', '../manette/virtuelle.js', '../menu/plan/fracas.js', 'fc-allege.js', 'fc-rendu-encre.js', 'fc-rendu.js', 'fc-rendu-decor.js', 'fc-rendu-monde.js', 'fc-objets.js', 'fc-objets-suite.js', 'fc-effets.js'];
const JEU = ['../socle/garde-gl.js', '../son/moteur-son.js', 'fc-images-jeu.js', 'fc-son.js', 'fc-carnet.js', 'fc-machine.js', 'fc-tiroir.js', 'fc-armes.js', 'fc-jeu.js'];
const fichiers = fs.readdirSync(ICI).filter((f) => /^fc-.*\.js$/.test(f)).sort();
// les modes (Armageddon, atelier, cinéma) : après le jeu, avant son démarrage ; absents tant qu'ils ne sont pas écrits
const APRES = ['fc-armageddon.js', 'fc-atelier.js', 'fc-cinema.js', 'fc-accueil.js', 'fc-chapitres.js', 'fc-mesure.js', 'fracas-menu.js'];
const connus = new Set([...MOTEUR, ...RENDU, ...JEU, ...APRES]);
// ce que les autres ajoutent : un autre fc-moteur*, un autre fichier de rendu
const moteurPlus = fichiers.filter((f) => f.startsWith('fc-moteur') && !connus.has(f));
const renduPlus = fichiers.filter((f) => !f.startsWith('fc-moteur') && !connus.has(f));
MOTEUR.splice(MOTEUR.indexOf('fc-moteur.js'), 0, ...moteurPlus);
RENDU.push(...renduPlus);
// les fichiers communs aux niveaux (_types.js) passent avant ; les niveaux dans l'ordre de leur numéro
const NIVEAUX = existe('niveaux') ? fs.readdirSync(chemin('niveaux')).filter((f) => f.endsWith('.js')).sort((a, b) => (b.startsWith('_') - a.startsWith('_')) || a.localeCompare(b)).map((f) => 'niveaux/' + f) : [];
const ARMAGEDDON = existe('niveaux-armageddon') ? fs.readdirSync(chemin('niveaux-armageddon')).filter((f) => f.endsWith('.js')).sort((a, b) => (b.startsWith('_') - a.startsWith('_')) || a.localeCompare(b)).map((f) => 'niveaux-armageddon/' + f) : [];
const AGILITE = existe('niveaux-agilite') ? fs.readdirSync(chemin('niveaux-agilite')).filter((f) => f.endsWith('.js')).sort((a, b) => (b.startsWith('_') - a.startsWith('_')) || a.localeCompare(b)).map((f) => 'niveaux-agilite/' + f) : [];
const CHAPITRES = existe('chapitres.js') ? ['chapitres.js'] : [];
let scripts = [...MOTEUR, ...NIVEAUX, ...AGILITE, ...ARMAGEDDON, ...CHAPITRES, ...RENDU, ...JEU, ...APRES.filter(existe)];
const feuilles = ['../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css', 'fracas.css', ...['fc-atelier.css'].filter(existe)];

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
if (absents.length && !permissif) fautes.push('fichiers absents : ' + absents.join(', '));
if (!NIVEAUX.length && !permissif) fautes.push('aucun niveau dans niveaux/');
scripts = scripts.filter(existe);
for (const f of [...scripts, ...feuilles]) {
  const source = lire(f), etranger = f.includes('vendor/');
  if (f.endsWith('.js')) { try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); } }
  if (!etranger) controler(f, source, true);
}
for (const f of ['NOTES.md', 'NIVEAUX.md', 'LICENCES.txt', 'CONTRAT.md']) if (existe(f)) controler(f, lire(f), false);
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

/* 3. les deux pages */
const tete = '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n<meta name="theme-color" content="#1a1420">\n<title>Fracas</title>\n';
const corps = '</head>\n<body>\n<canvas id="fc-toile"></canvas>\n';
const fin = '<script>\'use strict\'; FC.jeu.demarrer();</script>\n</body>\n</html>\n';
fs.writeFileSync(chemin('index.html'), tete + feuilles.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n' + corps + scripts.filter((f) => f !== 'fc-mesure.js' /* la mesure : page autonome seulement, jamais dans l'application */).map((f) => `<script src="${f}"></script>`).join('\n') + '\n' + fin);
const css = feuilles.map(lire).join('\n');
const js = scripts.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
fs.writeFileSync(chemin('fracas-autonome.html'), tete + '<style>\n' + css + '\n</style>\n' + corps + js + '\n' + fin);
const page = lire('fracas-autonome.html');
console.log('index.html : ' + scripts.length + ' scripts, ' + NIVEAUX.filter((f) => !f.startsWith('niveaux/_')).length + ' niveau(x)' + (absents.length ? ' ; ABSENTS : ' + absents.join(', ') : ''));
console.log('fracas-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

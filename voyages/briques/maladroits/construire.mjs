/* Les maladroits · assembleur.
   node construire.mjs            : ml-images.js, index.html (scripts à part) et maladroits-autonome.html (un seul fichier, ouvrable en file://) ;
   node construire.mjs --sans salon,cinema : sans ces vues (pas encore livrées).
   Contrôles stricts, chacun refuse l'assemblage : fichier cité présent, syntaxe valide, aucune référence réseau, aucun nom d'outil d'IA ni prénom. */
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const chemin = (f) => path.join(ICI, f);
const lire = (f) => fs.readFileSync(chemin(f), 'utf8');
const existe = (f) => fs.existsSync(chemin(f));
const sans = (process.argv.includes('--sans') ? process.argv[process.argv.indexOf('--sans') + 1] || '' : '').split(',').filter(Boolean);

await import('./images-en-js.mjs');

/* 1. l'ordre des fichiers : la physique, le rendu, le son et la coquille, puis les vues (celles qui existent) */
const PHYSIQUE = ['ml-noyau.js', 'vendor/planck.min.js', 'ml-matieres.js', 'ml-objets2.js', 'ml-plan.js', 'ml-monde.js', 'ml-obstacles.js', '../travailleur/travailleur.js', 'ml-lignee.js', 'ml-pensionnaires.js', 'ml-acquis.js'];
const RENDU = ['../refuge/vendor/three.min.js', 'ml-images.js', 'ml-yeux.js', 'ml-figurines.js', 'ml-decor-table.js', 'ml-scene.js'];
/* les menus communs et la manette (menu.js suit qualite.js et précède tout ce qui fait du son) ; ml-menu.js vient après le démarrage */
const MENUS = ['../qualite/qualite.js', '../socle/exporter.js', '../menu/mn-icones.js', '../menu/menu.js', '../menu/mn-plan.js', '../manette/manette.js', '../manette/virtuelle.js', '../menu/plan/maladroits.js'];
const COQUILLE = [...MENUS, '../son/moteur-son.js', 'ml-son.js', 'ml-coquille.js', 'ml-table.js'];
const VUES = { atelier: ['ml-atelier.js'], salon: ['ml-decor-salon.js', 'ml-salon.js'], cousines: ['ml-arbre.js', 'ml-cousines.js'], cinema: ['ml-cinema.js'] };
const scripts = [...PHYSIQUE, ...RENDU, ...COQUILLE].filter((f) => f !== 'ml-obstacles.js' || (existe(f) && !sans.includes('salon')));
const feuilles = ['maladroits.css', '../menu/menu.css', '../menu/mn-plan.css', '../manette/manette.css'];
const absentes = [];
for (const [vue, fichiers] of Object.entries(VUES)) {
  const entree = fichiers[fichiers.length - 1];
  if (sans.includes(vue) || !existe(entree)) { absentes.push(vue); continue; }
  // ce que le banc de la vue charge en plus (briques communes, outils à elle)
  const banc = 'banc-' + vue + '.html';
  if (existe(banc)) for (const m of lire(banc).matchAll(/<(?:script[^>]*src|link[^>]*href)="([^"]+)"/g)) {
    const f = m[1]; if (scripts.includes(f) || feuilles.includes(f) || Object.values(VUES).some((l) => l.includes(f))) continue;
    (f.endsWith('.css') ? feuilles : scripts).push(f);
  }
  for (const f of fichiers) if (existe(f) && !scripts.includes(f)) scripts.push(f);
  for (const f of ['ml-' + vue + '.css']) if (existe(f) && !feuilles.includes(f)) feuilles.push(f);
}
// le cinéma passe dans le salon : ses dépendances sont déjà là, l'ordre des vues suit la barre du bas

/* 2. les contrôles (les mots interdits sont écrits en morceaux, pour que ce fichier ne se déclare pas lui-même) */
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i');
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
  if (f !== 'ml-images.js' && !f.includes('vendor/')) controler(f, source, true);
}
for (const f of ['NOTES.md', 'LICENCES.txt', 'CONTRAT.md']) if (existe(f)) controler(f, lire(f), false);
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }

/* 3. les deux pages */
const tete = '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">\n<meta name="theme-color" content="#140a05">\n<title>Les maladroits</title>\n';
const fin = '<script>\'use strict\'; ML.demarrer();</script>\n';
const queue = '\n</body>\n</html>\n';
controler('ml-menu.js', lire('ml-menu.js'), true);
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }
fs.writeFileSync(chemin('index.html'), tete + feuilles.map((f) => `<link rel="stylesheet" href="${f}">`).join('\n') + '\n</head>\n<body>\n' + scripts.map((f) => `<script src="${f}"></script>`).join('\n') + '\n' + fin + '<script src="ml-menu.js"></script>' + queue);
// dans le fichier unique, une image citée par une feuille de style doit voyager avec elle
const css = feuilles.map((f) => lire(f).replace(/url\(\s*["']?(?!data:)([^"')]+)["']?\s*\)/g, (tout, u) => { const c = path.join(ICI, path.dirname(f), u); if (!fs.existsSync(c)) return tout; const ext = u.split('.').pop().toLowerCase(); return 'url(data:' + ({ webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml' }[ext] || 'application/octet-stream') + ';base64,' + fs.readFileSync(c).toString('base64') + ')'; })).join('\n');
const js = scripts.map((f) => '<script>\n' + lire(f).replace(/<\/script/gi, '<\\/script') + '\n</script>').join('\n');
fs.writeFileSync(chemin('maladroits-autonome.html'), tete + '<style data-ml>\n' + css + '\n</style>\n</head>\n<body>\n' + js + '\n' + fin + '<script>\n' + lire('ml-menu.js').replace(/<\/script/gi, '<\\/script') + '\n</script>' + queue);
const page = lire('maladroits-autonome.html');
console.log('index.html : ' + scripts.length + ' scripts' + (absentes.length ? ' ; vues absentes : ' + absentes.join(', ') : ' ; les cinq vues'));
console.log('maladroits-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés)');

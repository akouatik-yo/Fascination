// Assemble graveur-autonome.html : la page, les feuilles de style, les polices, les images et tous les scripts en ligne (aucune requête).
// L'ordre des scripts est celui de index.html (une seule source de vérité).
// Usage : node construire.mjs [--sortie fichier.html]
// Contrôles stricts, chacun refuse l'assemblage : tout fichier cité existe ; aucun gv-*.js ni aucune image n'est oublié ou inutilisé ;
// chaque script a une syntaxe valide ; « </script » échappé ; aucune référence réseau (ressource distante, fetch, XMLHttpRequest,
// WebSocket, import) ; aucun prénom ni nom d'outil d'IA dans le texte (les images en base64 ne sont pas lues).
// --tolerant : saute les fichiers absents (pendant le développement).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const SCRIPT = /^<script src="([^"]+)"><\/script>\n?/gm;
const STYLE = /^<link rel="stylesheet" href="([^"]+)">\n?/gm;
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'op' + 'us', 'son' + 'net', 'hai' + 'ku', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'yo' + 'ann', 'ku' + 'rt'].join('|') + ')\\b', 'i'); // (en morceaux pour ne pas se déclarer)
const RESEAU = /(?:src|href)\s*=\s*["'](?:https?:)?\/\/|@import|url\(\s*["']?(?:https?:)?\/\/|\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket|importScripts|\bimport\s*\(|navigator\.sendBeacon/;
const tolerant = process.argv.includes('--tolerant');

let page = readFileSync(join(ICI, 'index.html'), 'utf8');
const absents = [], fautes = [], textes = [];
const controler = (nom, source) => {
  const m = source.match(INTERDITS); if (m) fautes.push(nom + ' : mot interdit « ' + m[0] + ' »');
  textes.push(source);
};
controler('index.html', page);
page = page.replace(STYLE, (_, f) => {
  if (!existsSync(join(ICI, f))) { absents.push(f); return ''; }
  const css = f.endsWith('socle/polices.css') ? cssInline() : readFileSync(join(ICI, f), 'utf8');
  if (!f.endsWith('socle/polices.css')) { controler(f, css); if (RESEAU.test(css)) fautes.push(f + ' : référence réseau'); }
  return '<style>\n' + css + '\n</style>\n';
});
const images = {};
const dossier = join(ICI, 'images');
if (existsSync(dossier)) for (const n of readdirSync(dossier)) {
  const m = n.match(/\.(webp|png|jpe?g)$/i); if (!m) { fautes.push('images/' + n + ' : format inattendu'); continue; }
  images[n] = 'data:image/' + m[1].toLowerCase().replace('jpg', 'jpeg') + ';base64,' + readFileSync(join(dossier, n)).toString('base64');
}
let premier = true;
page = page.replace(SCRIPT, (_, f) => {
  const chemin = join(ICI, f);
  if (!existsSync(chemin)) { absents.push(f); return ''; }
  const source = readFileSync(chemin, 'utf8');
  try { new Script(source, { filename: f }); } catch (e) { fautes.push(f + ' : ' + e.message); }
  controler(f, source);
  if (RESEAU.test(source)) fautes.push(f + ' : référence réseau « ' + source.match(RESEAU)[0] + ' »');
  let avant = '';
  if (premier && Object.keys(images).length) {
    /* deux accès : GV.IMAGES['nom.webp'] (GV.noyau.image) et GV.images['nom'] */
    avant = '<script>(function (G) { G.IMAGES = ' + JSON.stringify(images) + '; G.images = {}; for (const k in G.IMAGES) G.images[k.replace(/\\.\\w+$/, \'\')] = G.IMAGES[k]; })(globalThis.GV = globalThis.GV || {});</script>\n'; premier = false;
  }
  return avant + '<script>\n' + source.replace(/<\/script/gi, '<\\/script') + '\n</script>\n';
});
const index = readFileSync(join(ICI, 'index.html'), 'utf8');
for (const f of readdirSync(ICI)) if (/^gv-.*\.js$/.test(f) && !index.includes('src="' + f + '"')) fautes.push(f + ' : présent mais pas cité dans index.html');
/* chaque image doit servir : son nom (avec ou sans extension) apparaît dans un script */
for (const n in images) { const nu = n.replace(/\.\w+$/, ''); if (!textes.some((t) => t.includes("'" + nu + "'") || t.includes(n))) fautes.push('images/' + n + ' : aucune ligne ne s’en sert'); }
if (/(src|href)="https?:/i.test(page)) fautes.push('référence réseau dans la page assemblée');
for (const n of ['NOTES.md', 'LICENCES.txt', 'CONTRAT.md', 'A-AJOUTER.md']) if (existsSync(join(ICI, n))) { const m = readFileSync(join(ICI, n), 'utf8').match(INTERDITS); if (m) fautes.push(n + ' : mot interdit « ' + m[0] + ' »'); }
if (absents.length && !tolerant) fautes.push('fichiers cités absents : ' + absents.join(', '));
if (fautes.length) { console.error('Assemblage refusé :\n  ' + fautes.join('\n  ')); process.exit(1); }
const i = process.argv.indexOf('--sortie');
const sortie = i > 0 ? resolve(process.argv[i + 1]) : join(ICI, 'graveur-autonome.html');
writeFileSync(sortie, page);
console.log('graveur-autonome.html : ' + (page.length / 1024).toFixed(0) + ' Ko (' + (gzipSync(page).length / 1024).toFixed(0) + ' Ko compressés), ' + Object.keys(images).length + ' images');
if (absents.length) console.log('Absents (tolérés) : ' + absents.join(', '));

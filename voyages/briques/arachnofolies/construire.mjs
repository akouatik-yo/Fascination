// Assemble arachnofolies-autonome.html : la page, la feuille de style et tous les scripts en ligne, images en data: (aucune requête réseau).
// L'ordre des scripts est celui de index.html (une seule source de vérité) ; les chemins relatifs vers les briques voisines
// (../regie/…, ../son/…, ../nimbus/…) sont suivis comme les autres.
// Usage : node construire.mjs                  écrit arachnofolies-autonome.html à côté de ce fichier
//         node construire.mjs --images [dossier]  (re)génère ar-images.js depuis images/*.webp ; avec un dossier, convertit d'abord
//                                              les ar-*.png qui s'y trouvent (python3 + Pillow, images/convertir.py) ; les originaux ne sont pas touchés
//         node construire.mjs --surveiller     reconstruit à chaque modification d'une source
//         node construire.mjs --sortie f.html  écrit ailleurs
// Contrôles à chaque assemblage : tout fichier cité existe ; chaque script a une syntaxe valide (vm.Script) ; les scripts bout à
// bout forment UN script valide (pas de const/let/class déclarés deux fois) ; 
// aucun « <!-- » dans un script ; « </script » échappé ; aucune référence réseau (page, scripts, feuille de style) ; aucun nom
// d'outil ou de modèle d'IA, aucun prénom du carnet d'origine, aucun numéro de projet, aucun titre d'origine du module dans le texte.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, watch } from 'node:fs';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { cssInline } from '../socle/fabriquer-inline.mjs';
import { spawnSync } from 'node:child_process';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
const SCRIPT = /^<script src="([^"]+)"><\/script>\n?/gm;
const STYLE = /^<link rel="stylesheet" href="([^"]+)">\n?/gm;
const IMAGES_JS = 'ar-images.js';

// Noms à ne jamais laisser dans le code, les textes ou les notes (les images en base64 ne sont pas lues).
// Écrite en morceaux pour ne pas se déclarer elle-même.
const INTERDITS = new RegExp('\\b(' + [
  'cla' + 'ude', 'anthro' + 'pic', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey',
  'dall-e', 'kal[ée]' + 'i', 'ku' + 'rt', 'projet\\s*1' + '87',
].join('|') + ')\\b', 'i');
const DENTELLES = /\bDentelles\b/; // le titre d'origine du module, sensible à la casse (le mot « dentelle » en minuscules est permis)

export const listes = () => {
  const page = lire('index.html');
  return { scripts: [...page.matchAll(SCRIPT)].map((m) => m[1]), styles: [...page.matchAll(STYLE)].map((m) => m[1]) };
};
export const SCRIPTS = listes().scripts;
export const STYLES = listes().styles;

// ───────────────────────── Images ─────────────────────────
// Décors : par identifiant de scène, on prend ar-<id>.webp (image générée) et, à défaut, ar-<id>-origine.webp (image reçue du module d'origine).
// Plusieurs scènes peuvent partager une image (les chasseuses de nuit : ar-nuit). `focus` : point (fractions) de l'image où se dessine la toile.
const FONDS = {
  epeire: 'epeire', argiope: 'argiope', zygielle: 'zygielle', uloboride: 'uloboride', hyptiote: 'hyptiote',
  linyphie: 'linyphie', agelene: 'agelene', theridion: 'theridion', atype: 'atype-coupe', argyronete: 'argyronete',
  bolas: 'nuit', deinopis: 'nuit', songe: 'songe',
};
const FOCUS = { epeire: [0.24, 0.5], argiope: [0.72, 0.5], zygielle: [0.2, 0.5] };
// (ar-nephile et ar-vierge, décors des fiches sans scène, ne sont pas embarqués : ces fiches gardent leur planche à l'encre)
const trouver = (nom) => ['ar-' + nom + '.webp', 'ar-' + nom + '-origine.webp'].find((f) => existsSync(join(ICI, 'images', f)));
// vignettes de l'accueil et du médaillon : images/vignette-<id>.webp, fabriquées par vignettes.mjs
const dataUrl = (f) => 'data:image/webp;base64,' + readFileSync(join(ICI, 'images', f)).toString('base64');

export function genererImages(dossierPng) {
  if (dossierPng) {
    const r = spawnSync('python3', ['-I', join(ICI, 'images', 'convertir.py'), dossierPng, join(ICI, 'images')], { encoding: 'utf8' });
    process.stdout.write(r.stdout || ''); if (r.status !== 0) throw new Error('conversion des images : ' + (r.stderr || r.status));
  }
  const cache = new Map(); // un même fichier n'est écrit qu'une fois dans le script
  const dejaVu = [], dejaVuAbs = [];
  const ref = (f) => { if (!cache.has(f)) { cache.set(f, 'IMG_' + cache.size); dejaVu.push(f); } return cache.get(f); };
  const fonds = {}, sources = {};
  for (const [id, nom] of Object.entries(FONDS)) { const f = trouver(nom); if (f) { fonds[id] = ref(f); sources[id] = f; } }
  const portraits = {};
  for (const id of Object.keys(FONDS)) if (existsSync(join(ICI, 'images', 'vignette-' + id + '.webp'))) portraits[id] = ref('vignette-' + id + '.webp');
  // proies : planches « petits » et « grands » de la brique insectes (référencées, non copiées) + rectangles des objets utilisés
  const PLJ = JSON.parse(readFileSync(join(ICI, '..', 'insectes', 'images', 'planches.json'), 'utf8'));
  const planchesProies = {};
  for (const k of ['petits', 'grands']) { const f = join(ICI, '..', 'insectes', 'images', 'planche-' + k + '.webp'); const id = 'IMG_' + cache.size; cache.set(f, id); dejaVuAbs.push([id, f]); planchesProies[k] = id; }
  const papier = trouver('papier'), glandes = trouver('glandes');
  // feuilles réelles des scènes de nuit (bolas, Deinopis) : cinq objets de la planche « végétation » de la Fourmilière, agrandis deux fois
  const refFeuilles = existsSync(join(ICI, 'images', 'ar-feuilles.webp')) ? ref('ar-feuilles.webp') : null;
  const refPapier = papier ? ref(papier) : "'data:,'", refGlandes = glandes ? ref(glandes) : "'data:,'"; // sans image : « data:, » (illisible) évite toute requête vers un fichier absent ; les fiches retombent sur leur schéma dessiné
  const lignes = [];
  lignes.push('// Arachnofolies : images (GÉNÉRÉ par `node construire.mjs --images` depuis images/*.webp : ne pas modifier à la main).');
  lignes.push('// Chaque image n\u2019est écrite qu\u2019une fois ; IMAGES_AR est lu par l\u2019interface, les fiches, les scènes et le songe.');
  lignes.push('// Sources : ' + Object.entries(sources).map(([k, v]) => k + '=' + v).join(', ') + (papier ? ', papier=' + papier : '') + (glandes ? ', glandes=' + glandes : ''));
  for (const f of dejaVu) lignes.push('const ' + cache.get(f) + ' = \'' + dataUrl(f) + '\';');
  for (const [id, f] of dejaVuAbs) lignes.push('const ' + id + ' = \'data:image/webp;base64,' + readFileSync(f).toString('base64') + '\';');
  const obj = (o) => '{ ' + Object.entries(o).map(([k, v]) => k + ': ' + v).join(', ') + ' }';
  lignes.push('const IMAGES_AR = {');
  lignes.push('  fonds: ' + obj(fonds) + ',');
  lignes.push('  portraits: ' + obj(portraits) + ',');
  lignes.push('  focus: ' + JSON.stringify(FOCUS) + ',');
  lignes.push('  planches: { images: ' + obj(planchesProies) + ', rects: ' + JSON.stringify({ petits: PLJ.petits.rects, grands: PLJ.grands.rects }) + ' },');
  if (refFeuilles) lignes.push('  feuilles: { image: ' + refFeuilles + ', rects: ' + readFileSync(join(ICI, 'images', 'feuilles-rects.json'), 'utf8').trim() + ' },');
  lignes.push('  papier: ' + refPapier + ',');
  lignes.push('  glandes: ' + refGlandes + ',');
  const cal = join(ICI, 'images', 'glandes-legendes.json');
  if (glandes && existsSync(cal)) lignes.push('  glandesLegendes: ' + JSON.stringify(JSON.parse(readFileSync(cal, 'utf8'))) + ',');
  lignes.push('};');
  writeFileSync(join(ICI, IMAGES_JS), lignes.join('\n') + '\n');
  console.log(IMAGES_JS, (statSync(join(ICI, IMAGES_JS)).size / 1048576).toFixed(2).replace('.', ','), 'Mo :', Object.keys(fonds).length, 'décors', Object.keys(portraits).length, 'vignettes', papier ? '+ papier' : '', glandes ? '+ glandes' : '');
  return sources;
}
// ar-images.js est régénéré si une image est plus récente que lui
function imagesAJour() {
  if (!existsSync(join(ICI, IMAGES_JS))) return false;
  const t = statSync(join(ICI, IMAGES_JS)).mtimeMs;
  return !readdirSync(join(ICI, 'images')).some((f) => /\.webp$/.test(f) && statSync(join(ICI, 'images', f)).mtimeMs > t);
}

// ───────────────────────── Assemblage ─────────────────────────
export function assembler() {
  if (!imagesAJour()) genererImages();
  const { scripts, styles: feuilles } = listes();
  const manque = [...scripts, ...feuilles].filter((f) => !existsSync(join(ICI, f)));
  if (manque.length) throw new Error('fichiers cités par index.html et absents : ' + manque.join(', '));
  const doublons = scripts.filter((f, i) => scripts.indexOf(f) !== i);
  if (doublons.length) throw new Error('scripts cités deux fois : ' + doublons.join(', '));
  let page = lire('index.html');
  page = page.replace(STYLE, () => ''); // les feuilles passent dans un seul <style>, à la place du premier lien
  const styles = feuilles.map((f) => (/socle\/polices\.css$/.test(f) ? cssInline().replace(/\/\*[\s\S]*?\*\//g, '') : lire(f)).replace(/<\/style/gi, '<\\/style')).join('\n');
  page = page.replace('</head>', () => '<style>\n' + styles + '\n</style>\n</head>');
  page = page.replace(SCRIPT, () => '');
  const avertissements = [];
  const sansImages = scripts.filter((f) => f !== IMAGES_JS);
  // les scripts classiques partagent leurs déclarations de premier niveau : un même nom déclaré deux fois (const, let, class) casse la page.
  // Collés bout à bout, ils doivent donc former UN script valide.
  try { new Script(sansImages.map(lire).join('\n'), { filename: 'tous-les-scripts' }); } catch (e) { throw new Error('déclaration en double ou syntaxe (scripts bout à bout) : ' + e.message); }
  const enLigne = scripts.map((f) => {
    const code = lire(f);
    if (code.includes('<!--')) throw new Error(f + ' contient « <!-- »');
    try { new Script(code, { filename: f }); } catch (e) { throw new Error('syntaxe de ' + f + ' : ' + e.message); }
    if (f !== IMAGES_JS) {
      // aucun accès réseau dans le code
      const m = code.match(/\b(fetch\s*\(|XMLHttpRequest|importScripts|sendBeacon|new\s+WebSocket|new\s+EventSource)/) || code.match(/['"`]https?:\/\/(?!www\.w3\.org)[^'"`\s]+['"`]/);
      if (m) throw new Error(f + ' : accès réseau (' + m[0] + ')');
      code.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && (INTERDITS.test(ligne) || DENTELLES.test(ligne))) avertissements.push(f + ':' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
    }
    return `<script>/* ${f} */\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  }).join('\n');
  page = page.replace('</body>', () => enLigne + '\n</body>');
  page.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && (INTERDITS.test(ligne) || DENTELLES.test(ligne)) && !/^<script>\//.test(ligne)) avertissements.push('page:' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
  // Aucune ressource distante : ni src ni href vers http(s), ni @import, ni url(http…) ; ni lien relatif vers un fichier qui n'est pas embarqué.
  if (/(src|href)="https?:|@import|url\(\s*["']?https?:/i.test(page)) throw new Error('référence réseau dans la page assemblée');
  const reste = [...page.matchAll(/<(?:link|img|script|source|iframe)\b[^>]*\b(?:src|href)="(?!data:|#)([^"]+)"/g)].map((m) => m[1]);
  if (reste.length) throw new Error('ressource non embarquée : ' + reste.join(', '));
  return { page, scripts, feuilles, avertissements };
}

function construire(sortie) {
  const t0 = Date.now();
  const { page, scripts, feuilles, avertissements } = assembler();
  writeFileSync(sortie, page);
  const mo = (n) => (n / 1048576).toFixed(2).replace('.', ',');
  console.log(basename(sortie), mo(Buffer.byteLength(page)), 'Mo (', mo(gzipSync(page, { level: 6 }).length), 'Mo gzip ),', scripts.length, 'scripts,', feuilles.length, 'feuilles,', Date.now() - t0, 'ms');
  for (const a of avertissements) console.warn('AVERTISSEMENT nom interdit :', a);
  return avertissements.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--sortie');
  const sortie = i >= 0 ? resolve(args[i + 1]) : join(ICI, 'arachnofolies-autonome.html');
  const k = args.indexOf('--images');
  if (k >= 0) { const d = args[k + 1] && !args[k + 1].startsWith('--') ? resolve(args[k + 1]) : null; genererImages(d); if (args.length <= (d ? 2 : 1)) process.exit(0); }
  const essayer = () => { try { if (construire(sortie) && args.includes('--strict')) process.exitCode = 1; } catch (e) { console.error('ÉCHEC :', e.message); if (!args.includes('--surveiller')) process.exitCode = 1; } };
  essayer();
  if (args.includes('--surveiller')) {
    // Assemblage continu : tout fichier de ce dossier ou d'une brique voisine relance l'assemblage.
    let minuterie = null;
    const relancer = (_, nom) => { if (!nom || /autonome\.html$|^banc|^\.|^ar-images\.js$/.test(nom)) return; clearTimeout(minuterie); minuterie = setTimeout(essayer, 400); };
    const dossiers = new Set([ICI, ...listes().scripts.map((f) => dirname(join(ICI, f)))]);
    for (const d of dossiers) watch(d, relancer);
    console.log('surveillance de', [...dossiers].map((d) => d.replace(/^.*\/briques\//, '')).join(', '), '(Ctrl-C pour arrêter)');
  }
}

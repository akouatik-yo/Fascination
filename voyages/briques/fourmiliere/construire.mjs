// Assemble fourmiliere-autonome.html : la page, la feuille de style et tous les scripts en ligne, images en data: (aucune requête réseau).
// L'ordre des scripts est celui de index.html (une seule source de vérité) ; les chemins relatifs vers les briques voisines (../regie/…, ../son/…) sont suivis.
// Usage : node construire.mjs                    écrit fourmiliere-autonome.html à côté de ce fichier
//         node construire.mjs --images [dossier] (re)génère fo-images.js depuis images/*.webp ; avec un dossier (celui des PNG générés),
//                                                convertit d'abord : planches détourées (outils/detourer.py) et sols, coupes, décors, gravure
//                                                (images/convertir.py) ; les originaux ne sont pas touchés
//         node construire.mjs --surveiller       reconstruit à chaque modification d'une source
//         node construire.mjs --sortie f.html    écrit ailleurs
// Contrôles à chaque assemblage : tout fichier cité existe (sauf les fichiers du moteur tant qu'il n'est pas complet : le bouchon fo-bouchon.js
// prend alors leur place) ; chaque script a une syntaxe valide ; les scripts bout à bout forment UN script valide ; aucun « <!-- » dans un script ;
// « </script » échappé ; aucune référence réseau ; aucun nom d'outil ou de modèle d'IA, aucun prénom, aucun vocabulaire de concours.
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
const IMAGES_JS = 'fo-images.js';
const BOUCHON = 'fo-bouchon.js';
// fichiers du moteur : si l'un manque, le bouchon est gardé et les absents sont ignorés ; si tous existent, le bouchon est retiré
const MOTEUR = ['fo-especes.js', 'fo-gl.js', 'fo-sprites.js', 'fo-colonie.js', 'fo-nid.js', 'fo-terrain.js', 'fo-coupe.js', 'fo-rendu.js'];

const INTERDITS = new RegExp('\\b(' + [
  'cla' + 'ude', 'anthro' + 'pic', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey',
  'dall-e', 'kal[ée]' + 'i', 'ku' + 'rt', 'len' + 'ovo', 'JOURNAL_' + 'REPRISE', 'candi' + 'dat', 'manche\\s+[123]',
].join('|') + ')\\b', 'i');

export const listes = () => {
  const page = lire('index.html');
  return { scripts: [...page.matchAll(SCRIPT)].map((m) => m[1]), styles: [...page.matchAll(STYLE)].map((m) => m[1]) };
};
export const SCRIPTS = listes().scripts;
export const STYLES = listes().styles;
const moteurComplet = () => MOTEUR.every((f) => existsSync(join(ICI, f)));

// ───────────────────────── Images ─────────────────────────
const dataUrl = (f) => 'data:image/webp;base64,' + readFileSync(join(ICI, 'images', f)).toString('base64');
const existe = (f) => existsSync(join(ICI, 'images', f));
const DECORS = ['rosier', 'prairie', 'canopee', 'bivouac', 'pont'];
const SOLS = ['jardin', 'prairie', 'gravier', 'tropical'];
const COUPES = ['jardin', 'prairie', 'tropical'];

export function genererImages(dossierPng) {
  if (dossierPng) {
    const py = (args) => { const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8' }); process.stdout.write(r.stdout || ''); if (r.status !== 0) throw new Error('python : ' + (r.stderr || r.status)); };
    py([join(ICI, 'images', 'convertir.py'), dossierPng, join(ICI, 'images')]);
    py([join(ICI, '..', '..', 'outils', 'detourer.py'), dossierPng, join(ICI, 'images'), join(ICI, 'images', 'fo-planches.json')]);
  }
  const cache = new Map(), dejaVu = [];
  const ref = (f) => { if (!cache.has(f)) { cache.set(f, 'IMG_' + cache.size); dejaVu.push(f); } return cache.get(f); };
  const vide = "'data:,'"; // sans image : « data:, » (illisible) évite toute requête vers un fichier absent
  const conf = JSON.parse(lire('images/fo-planches.json')).planches;
  const rects = existe('rects.json') ? JSON.parse(readFileSync(join(ICI, 'images', 'rects.json'), 'utf8')) : {};
  const planches = [], manque = [];
  for (const [id, p] of Object.entries(conf)) {
    const f = 'planche-' + id + '.webp', r = rects[id];
    const base = ', grille: ' + JSON.stringify(p.grille) + ', vue: ' + JSON.stringify(p.vue) + ', role: ' + JSON.stringify(p.role);
    if (!existe(f) || !r) { planches.push(id + ': { src: ' + vide + base + ', objets: ' + JSON.stringify(p.objets.map((nom, i) => ({ nom, mm: p.mm[i] }))) + ' }'); manque.push('planche ' + id); continue; }
    const [W, H] = r.taille;
    const objets = p.objets.map((nom, i) => { const q = r.rects[i]; return q ? { nom, mm: p.mm[i], r: [Math.round(q[0] * W), Math.round(q[1] * H), Math.round((q[2] - q[0]) * W), Math.round((q[3] - q[1]) * H)] } : { nom, mm: p.mm[i] }; });
    planches.push(id + ': { src: ' + ref(f) + base + ', objets: ' + JSON.stringify(objets) + ' }');
  }
  const groupe = (prefixe, ids, nomFichier) => '{ ' + ids.map((id) => { const f = nomFichier(id); if (existe(f)) return id + ': ' + ref(f); manque.push(prefixe + ' ' + id); return id + ': ' + vide; }).join(', ') + ' }';
  const sols = groupe('sol', SOLS, (id) => 'sol-' + id + '.webp');
  const coupes = groupe('coupe', COUPES, (id) => 'coupe-' + id + '.webp');
  const decors = groupe('décor', DECORS, (id) => 'decor-' + id + '.webp');
  const gravure = existe('gravure-fourmi.webp') ? ref('gravure-fourmi.webp') : (manque.push('gravure'), vide);
  const lignes = [];
  lignes.push('// Fourmilière : images (GÉNÉRÉ par `node construire.mjs --images` depuis images/*.webp : ne pas modifier à la main).');
  lignes.push('// Chaque image n\u2019est écrite qu\u2019une fois. Absentes : ' + (manque.length ? manque.join(', ') : 'aucune') + ' (remplacées par \u00ab data:, \u00bb : le moteur dessine un bouchon).');
  for (const f of dejaVu) lignes.push('const ' + cache.get(f) + ' = \'' + dataUrl(f) + '\';');
  lignes.push('const IMAGES_FO = {');
  lignes.push('  planches: { ' + planches.join(',\n    ') + ' },');
  lignes.push('  sols: ' + sols + ',');
  lignes.push('  coupes: ' + coupes + ',');
  lignes.push('  decors: ' + decors + ',');
  lignes.push('  gravure: ' + gravure + ',');
  lignes.push('};');
  writeFileSync(join(ICI, IMAGES_JS), lignes.join('\n') + '\n');
  console.log(IMAGES_JS, (statSync(join(ICI, IMAGES_JS)).size / 1048576).toFixed(2).replace('.', ','), 'Mo ;', manque.length ? 'absentes : ' + manque.join(', ') : 'toutes les images présentes');
}
function imagesAJour() {
  if (!existsSync(join(ICI, IMAGES_JS))) return false;
  const t = statSync(join(ICI, IMAGES_JS)).mtimeMs;
  return !readdirSync(join(ICI, 'images')).some((f) => /\.(webp|json)$/.test(f) && statSync(join(ICI, 'images', f)).mtimeMs > t);
}

// ───────────────────────── Assemblage ─────────────────────────
export function assembler() {
  if (!imagesAJour()) genererImages();
  let { scripts, styles: feuilles } = listes();
  const complet = moteurComplet();
  if (complet) scripts = scripts.filter((f) => f !== BOUCHON);
  else scripts = scripts.filter((f) => !MOTEUR.includes(f) || existsSync(join(ICI, f)));
  const manque = [...scripts, ...feuilles].filter((f) => !existsSync(join(ICI, f)));
  if (manque.length) throw new Error('fichiers cités par index.html et absents : ' + manque.join(', '));
  const doublons = scripts.filter((f, i) => scripts.indexOf(f) !== i);
  if (doublons.length) throw new Error('scripts cités deux fois : ' + doublons.join(', '));
  let page = lire('index.html');
  page = page.replace(STYLE, () => '');
  const styles = feuilles.map((f) => (/socle\/polices\.css$/.test(f) ? cssInline().replace(/\/\*[\s\S]*?\*\//g, '') : lire(f)).replace(/<\/style/gi, '<\\/style')).join('\n');
  page = page.replace('</head>', () => '<style>\n' + styles + '\n</style>\n</head>');
  page = page.replace(SCRIPT, () => '');
  const avertissements = [];
  const sansImages = scripts.filter((f) => f !== IMAGES_JS);
  try { new Script(sansImages.map(lire).join('\n'), { filename: 'tous-les-scripts' }); } catch (e) { throw new Error('déclaration en double ou syntaxe (scripts bout à bout) : ' + e.message); }
  const enLigne = scripts.map((f) => {
    const code = lire(f);
    if (code.includes('<!--')) throw new Error(f + ' contient « <!-- »');
    try { new Script(code, { filename: f }); } catch (e) { throw new Error('syntaxe de ' + f + ' : ' + e.message); }
    if (f !== IMAGES_JS) {
      const m = code.match(/\b(fetch\s*\(|XMLHttpRequest|importScripts|sendBeacon|new\s+WebSocket|new\s+EventSource)/) || code.match(/['"`]https?:\/\/(?!www\.w3\.org)[^'"`\s]+['"`]/);
      if (m) throw new Error(f + ' : accès réseau (' + m[0] + ')');
      code.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && INTERDITS.test(ligne)) avertissements.push(f + ':' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
    }
    return `<script>/* ${f} */\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  }).join('\n');
  page = page.replace('</body>', () => enLigne + '\n</body>');
  page.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && INTERDITS.test(ligne) && !/^<script>\//.test(ligne)) avertissements.push('page:' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
  if (/(src|href)="https?:|@import|url\(\s*["']?https?:/i.test(page)) throw new Error('référence réseau dans la page assemblée');
  const reste = [...page.matchAll(/<(?:link|img|script|source|iframe)\b[^>]*\b(?:src|href)="(?!data:|#)([^"]+)"/g)].map((m) => m[1]);
  if (reste.length) throw new Error('ressource non embarquée : ' + reste.join(', '));
  return { page, scripts, feuilles, avertissements, moteur: complet ? 'réel' : 'bouchon' };
}

function construire(sortie) {
  const t0 = Date.now();
  const { page, scripts, feuilles, avertissements, moteur } = assembler();
  writeFileSync(sortie, page);
  const mo = (n) => (n / 1048576).toFixed(2).replace('.', ',');
  console.log(basename(sortie), mo(Buffer.byteLength(page)), 'Mo (', mo(gzipSync(page, { level: 6 }).length), 'Mo gzip ),', scripts.length, 'scripts,', feuilles.length, 'feuilles, moteur', moteur + ',', Date.now() - t0, 'ms');
  for (const a of avertissements) console.warn('AVERTISSEMENT nom interdit :', a);
  return avertissements.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--sortie');
  const sortie = i >= 0 ? resolve(args[i + 1]) : join(ICI, 'fourmiliere-autonome.html');
  const k = args.indexOf('--images');
  if (k >= 0) { const d = args[k + 1] && !args[k + 1].startsWith('--') ? resolve(args[k + 1]) : null; genererImages(d); if (args.length <= (d ? 2 : 1)) process.exit(0); }
  const essayer = () => { try { if (construire(sortie) && args.includes('--strict')) process.exitCode = 1; } catch (e) { console.error('ÉCHEC :', e.message); if (!args.includes('--surveiller')) process.exitCode = 1; } };
  essayer();
  if (args.includes('--surveiller')) {
    let minuterie = null;
    const relancer = (_, nom) => { if (!nom || /autonome\.html$|^banc|^\.|^fo-images\.js$/.test(nom)) return; clearTimeout(minuterie); minuterie = setTimeout(essayer, 400); };
    const dossiers = new Set([ICI, ...listes().scripts.map((f) => dirname(join(ICI, f)))]);
    for (const d of dossiers) watch(d, relancer);
    console.log('surveillance de', [...dossiers].map((d) => d.replace(/^.*\/briques\//, '')).join(', '), '(Ctrl-C pour arrêter)');
  }
}

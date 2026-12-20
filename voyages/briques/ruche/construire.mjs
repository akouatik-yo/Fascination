// Assemble ruche-autonome.html : la page, la feuille de style et tous les scripts en ligne, images en data: (aucune requête réseau).
// L'ordre des scripts est celui de index.html (une seule source de vérité) ; les chemins relatifs vers les briques voisines sont suivis.
// Usage : node construire.mjs                      écrit ruche-autonome.html à côté de ce fichier
//         node construire.mjs --sans-dieu          coupe le god mode (ru-dieu.js absent de l'autonome)
//         node construire.mjs --images [dossier]   (re)génère ru-images.js depuis images/*.webp ; avec un dossier (celui des PNG générés),
//                                                  détoure d'abord les planches (outils/detourer.py) et convertit les papiers ; originaux intacts
//         node construire.mjs --sortie f.html      écrit ailleurs
// Contrôles : tout fichier cité existe ; syntaxe de chaque script ; scripts bout à bout = UN script valide ; aucun « <!-- » ; « </script » échappé ;
// aucune référence réseau ; aucun nom d'outil ou de modèle d'IA ni prénom dans le code. ru-recit-bouchon.js est retiré dès que ru-recit.js est complet.
import { readFileSync, writeFileSync, existsSync, statSync, readdirSync } from 'node:fs';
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
const IMAGES_JS = 'ru-images.js', BOUCHON = 'ru-recit-bouchon.js', DIEU = 'ru-dieu.js';
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'JOURNAL_' + 'REPRISE', 'manche\\s+[123]'].join('|') + ')\\b', 'i');

export const listes = () => { const page = lire('index.html'); return { scripts: [...page.matchAll(SCRIPT)].map((m) => m[1]), styles: [...page.matchAll(STYLE)].map((m) => m[1]) }; };

// ───────────────────────── Images ─────────────────────────
const dataUrl = (f) => 'data:image/webp;base64,' + readFileSync(join(ICI, 'images', f)).toString('base64');
export function genererImages(dossierPng) {
  if (dossierPng) {
    const py = (a) => { const r = spawnSync('python3', ['-I', ...a], { encoding: 'utf8' }); process.stdout.write(r.stdout || ''); if (r.status !== 0) throw new Error('python : ' + (r.stderr || r.status)); };
    py([join(ICI, '..', '..', 'outils', 'detourer.py'), dossierPng, join(ICI, 'images'), join(ICI, 'images', 'ru-planches.json'), '--qualite=82']);
    py(['-c', `from PIL import Image\nfor n,o in [('ru-papier-washi','papier-washi'),('ru-papier-kraft','papier-kraft')]:\n Image.open('${dossierPng}/'+n+'.png').convert('RGB').resize((512,512),Image.LANCZOS).save('${join(ICI, 'images')}/'+o+'.webp',quality=74,method=6)`]);
  }
  const conf = JSON.parse(lire('images/ru-planches.json')).planches, rects = JSON.parse(lire('images/rects.json'));
  const lignes = ['// Ruche : images (GÉNÉRÉ par `node construire.mjs --images` depuis images/*.webp : ne pas modifier à la main).'];
  const pl = [], manque = [];
  const vide = "'data:,'";
  conf && Object.keys(conf).forEach((id, i) => {
    const f = 'planche-' + id + '.webp', r = rects[id];
    if (!existsSync(join(ICI, 'images', f)) || !r) { manque.push(id); pl.push(id + ': { src: ' + vide + ', grille: ' + JSON.stringify(conf[id].grille) + ', rects: [] }'); return; }
    lignes.push('const IMG_' + id + " = '" + dataUrl(f) + "';");
    const [W, H] = r.taille;
    pl.push(id + ': { src: IMG_' + id + ', grille: ' + JSON.stringify(r.grille) + ', taille: [' + W + ', ' + H + '], rects: ' + JSON.stringify(r.rects.map((q) => (q ? [Math.round(q[0] * W), Math.round(q[1] * H), Math.round((q[2] - q[0]) * W), Math.round((q[3] - q[1]) * H)] : null))) + ' }');
  });
  const pap = (n) => (existsSync(join(ICI, 'images', n + '.webp')) ? "'" + dataUrl(n + '.webp') + "'" : vide);
  lignes.push('const IMAGES_RU = {', '  planches: { ' + pl.join(',\n    ') + ' },', '  washi: ' + pap('papier-washi') + ',', '  kraft: ' + pap('papier-kraft') + ',', '};');
  writeFileSync(join(ICI, IMAGES_JS), lignes.join('\n') + '\n');
  console.log(IMAGES_JS, (statSync(join(ICI, IMAGES_JS)).size / 1048576).toFixed(2).replace('.', ','), 'Mo ;', manque.length ? 'absentes : ' + manque.join(', ') : 'toutes les planches présentes');
}
function imagesAJour() {
  if (!existsSync(join(ICI, IMAGES_JS))) return false; const t = statSync(join(ICI, IMAGES_JS)).mtimeMs;
  return !readdirSync(join(ICI, 'images')).some((f) => /\.(webp|json)$/.test(f) && statSync(join(ICI, 'images', f)).mtimeMs > t);
}

// ───────────────────────── Assemblage ─────────────────────────
function recitComplet() {
  if (!existsSync(join(ICI, 'ru-recit.js'))) return false;
  const ctx = { window: {} }; ctx.globalThis = ctx.window; try { new Function('window', lire('ru-recit.js'))(ctx.window); } catch (e) { return false; }
  return !!(ctx.window.RU_RECIT && ctx.window.RU_RECIT.ameliorations && ctx.window.RU_RECIT.ameliorations.length >= 20);
}
export function assembler(o = {}) {
  if (!imagesAJour()) genererImages();
  let { scripts, styles: feuilles } = listes();
  const complet = recitComplet();
  if (complet) scripts = scripts.filter((f) => f !== BOUCHON);
  scripts = scripts.filter((f) => existsSync(join(ICI, f)) || ['ru-recit.js'].includes(f) === false);
  if (o.sansDieu) scripts = scripts.filter((f) => f !== DIEU);
  const manque = [...scripts, ...feuilles].filter((f) => !existsSync(join(ICI, f)));
  if (manque.length) throw new Error('fichiers cités par index.html et absents : ' + manque.join(', '));
  let page = lire('index.html');
  page = page.replace(STYLE, () => '');
  const styles = feuilles.map((f) => (/socle\/polices\.css$/.test(f) ? cssInline().replace(/\/\*[\s\S]*?\*\//g, '') : lire(f)).replace(/<\/style/gi, '<\\/style')).join('\n');
  page = page.replace('</head>', () => '<style>\n' + styles + '\n</style>\n</head>');
  page = page.replace(SCRIPT, () => '');
  const avertissements = [];
  try { new Script(scripts.filter((f) => f !== IMAGES_JS).map(lire).join('\n'), { filename: 'tous-les-scripts' }); } catch (e) { throw new Error('déclaration en double ou syntaxe (scripts bout à bout) : ' + e.message); }
  const enLigne = scripts.map((f) => {
    const code = lire(f);
    if (code.includes('<!--')) throw new Error(f + ' contient « <!-- »');
    try { new Script(code, { filename: f }); } catch (e) { throw new Error('syntaxe de ' + f + ' : ' + e.message); }
    if (f !== IMAGES_JS && !/astronomy\.min/.test(f)) {
      const m = code.match(/\b(fetch\s*\(|XMLHttpRequest|importScripts|sendBeacon|new\s+WebSocket|new\s+EventSource)/) || code.match(/['"`]https?:\/\/(?!www\.w3\.org)[^'"`\s]+['"`]/);
      if (m) throw new Error(f + ' : accès réseau (' + m[0] + ')');
      code.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && INTERDITS.test(ligne)) avertissements.push(f + ':' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
    }
    return `<script>/* ${f} */\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  }).join('\n');
  const resteHtml = [...page.matchAll(/<(?:link|img|script|source|iframe)\b[^>]*\b(?:src|href)="(?!data:|#)([^"]+)"/g)].map((m) => m[1]);
  if (resteHtml.length) throw new Error('ressource non embarquée : ' + resteHtml.join(', '));
  page = page.replace('</body>', () => enLigne + '\n</body>');
  if (/(src|href)="https?:|@import|url\(\s*["']?https?:/i.test(page)) throw new Error('référence réseau dans la page assemblée');
  return { page, scripts, feuilles, avertissements, recit: complet ? 'réel' : 'bouchon' };
}
function construire(sortie, o) {
  const t0 = Date.now(), { page, scripts, feuilles, avertissements, recit } = assembler(o); writeFileSync(sortie, page);
  const mo = (n) => (n / 1048576).toFixed(2).replace('.', ',');
  console.log(basename(sortie), mo(Buffer.byteLength(page)), 'Mo (', mo(gzipSync(page, { level: 6 }).length), 'Mo gzip ),', scripts.length, 'scripts,', feuilles.length, 'feuilles, récit', recit + ',', o.sansDieu ? 'sans god mode,' : '', Date.now() - t0, 'ms');
  for (const a of avertissements) console.warn('AVERTISSEMENT nom interdit :', a); return avertissements.length;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--sortie');
  const sortie = i >= 0 ? resolve(args[i + 1]) : join(ICI, 'ruche-autonome.html');
  const k = args.indexOf('--images');
  if (k >= 0) { const d = args[k + 1] && !args[k + 1].startsWith('--') ? resolve(args[k + 1]) : null; genererImages(d); if (args.length <= (d ? 2 : 1)) process.exit(0); }
  try { if (construire(sortie, { sansDieu: args.includes('--sans-dieu') }) && args.includes('--strict')) process.exitCode = 1; } catch (e) { console.error('ÉCHEC :', e.message); process.exitCode = 1; }
}

// Assemble eau-autonome.html : la page, les feuilles de style et tous les scripts en ligne (aucune requête réseau, marche en file://).
// L'ordre des scripts est celui de index.html (une seule source de vérité) ; les chemins relatifs vers les briques voisines sont suivis.
// Usage : node construire.mjs                    écrit eau-autonome.html à côté de ce fichier
//         node construire.mjs --sortie f.html    écrit ailleurs
//         node construire.mjs --strict           échoue s'il reste un nom interdit dans le code
//         node construire.mjs --sans-images      n'embarque pas images/ (page plus légère ; les images manqueront)
// Embarqué : images/*.webp en data: (EAU_IMAGES_DATA) et le noyau de houle (houle-wasm.js = le wasm en base64, houle-repli.js = son repli JS), cités par index.html.
// Contrôles : tout fichier cité existe ; syntaxe de chaque script ; scripts bout à bout = UN script valide (pas de déclaration en double) ;
// aucun « <!-- » ; « </script » échappé ; aucune référence réseau ; aucun nom d'outil ou de modèle d'IA, aucun prénom dans le code.
// Les fichiers .wasm éventuels (houle) seront ajoutés ici quand le noyau de houle sera branché (voir ../houle/construire-wasm.sh).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
const SCRIPT = /^<script src="([^"]+)"><\/script>\n?/gm;
const STYLE = /^<link rel="stylesheet" href="([^"]+)">\n?/gm;
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-e', 'cloud' + 'flare', 'yoa' + 'nn'].join('|') + ')\\b', 'i');

export const listes = () => { const page = lire('index.html'); return { scripts: [...page.matchAll(SCRIPT)].map((m) => m[1]), styles: [...page.matchAll(STYLE)].map((m) => m[1]) }; };

export function assembler(o = {}) {
  const { scripts, styles: feuilles } = listes();
  const manque = [...scripts, ...feuilles].filter((f) => !existsSync(join(ICI, f)));
  if (manque.length) throw new Error('fichiers cités par index.html et absents : ' + manque.join(', '));
  let page = lire('index.html');
  page = page.replace(STYLE, () => '');
  const styles = feuilles.map((f) => (/socle\/polices\.css$/.test(f) ? cssInline().replace(/\/\*[\s\S]*?\*\//g, '') : lire(f)).replace(/<\/style/gi, '<\\/style')).join('\n');
  page = page.replace('</head>', () => '<style>\n' + styles + '\n</style>\n</head>');
  page = page.replace(SCRIPT, () => '');
  const avertissements = [];
  try { new Script(scripts.map(lire).join('\n'), { filename: 'tous-les-scripts' }); } catch (e) { throw new Error('déclaration en double ou syntaxe (scripts bout à bout) : ' + e.message); }
  let donnees = '', nImages = 0;
  if (!o.sansImages && existsSync(join(ICI, 'images'))) {
    const m = {}; for (const f of readdirSync(join(ICI, 'images')).filter((x) => x.endsWith('.webp')).sort()) { m[f.replace(/\.webp$/, '')] = 'data:image/webp;base64,' + readFileSync(join(ICI, 'images', f)).toString('base64'); nImages++; }
    donnees = '<script>/* images/ : WebP en données */\nwindow.EAU_IMAGES_DATA = ' + JSON.stringify(m) + ';\n</script>\n';
  }
  const enLigne = donnees + scripts.map((f) => {
    const code = lire(f);
    if (code.includes('<!--')) throw new Error(f + ' contient « <!-- »');
    try { new Script(code, { filename: f }); } catch (e) { throw new Error('syntaxe de ' + f + ' : ' + e.message); }
    if (!/astronomy\.min/.test(f)) {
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
  return { page, scripts, feuilles, avertissements, nImages };
}
function construire(sortie, o) {
  const t0 = Date.now(), { page, scripts, feuilles, avertissements, nImages } = assembler(o); writeFileSync(sortie, page);
  const mo = (n) => (n / 1048576).toFixed(2).replace('.', ',');
  console.log(basename(sortie), mo(Buffer.byteLength(page)), 'Mo (', mo(gzipSync(page, { level: 6 }).length), 'Mo gzip ),', scripts.length, 'scripts,', feuilles.length, 'feuilles,', nImages, 'images,', Date.now() - t0, 'ms');
  for (const a of avertissements) console.warn('AVERTISSEMENT nom interdit :', a);
  return avertissements.length;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--sortie');
  const sortie = i >= 0 ? resolve(args[i + 1]) : join(ICI, 'eau-autonome.html');
  try { if (construire(sortie, { sansImages: args.includes('--sans-images') }) && args.includes('--strict')) process.exitCode = 1; } catch (e) { console.error('ÉCHEC :', e.message); process.exitCode = 1; }
}

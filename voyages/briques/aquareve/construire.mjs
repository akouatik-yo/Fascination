// Assemble aquareve-autonome.html : la page, les feuilles de style et tous les scripts en ligne (aucune requête réseau).
// L'ordre des scripts est celui de index.html (une seule source de vérité).
// Usage : node construire.mjs                depuis n'importe où ; écrit aquareve-autonome.html (et aq-sources.js) à côté de ce fichier
//         node construire.mjs --surveiller   reconstruit à chaque modification d'une source (assemblage continu)
//         node construire.mjs --sortie f.html  écrit ailleurs
// Contrôles à chaque assemblage : tout fichier cité existe ; chaque script a une syntaxe valide (vm.Script) ; aucun « <!-- » dans un
// script ; déclarations de premier niveau sans doublon entre fichiers (les scripts collés bout à bout forment UN script valide) ;
// « </script » échappé ; aucune ressource distante (src, href de feuille, @import, url(http…) ; les simples liens <a href> sont permis) ;
// aucun nom d'outil d'IA ni de prénom dans le texte (hors images).
import { readFileSync, writeFileSync, existsSync, watch } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
const SCRIPT = /^<script src="([^"]+)"><\/script>\n?/gm;
const STYLE = /^<link rel="stylesheet" href="([^"]+)">\n?/gm;

// Noms à ne jamais laisser dans le code, les textes ou les notes (les images en base64 ne sont pas lues).
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-?e', 'kal[ée]' + 'i', 'ku' + 'rt', 'yo' + 'ann'].join('|') + ')\\b', 'i'); // (écrite en morceaux pour ne pas se déclarer elle-même)

export const listes = () => {
  const page = lire('index.html');
  return { scripts: [...page.matchAll(SCRIPT)].map((m) => m[1]), styles: [...page.matchAll(STYLE)].map((m) => m[1]) };
};
export const SCRIPTS = listes().scripts;
export const STYLES = listes().styles;

export function assembler() {
  const { scripts, styles: feuilles } = listes();
  const manque = [...scripts, ...feuilles].filter((f) => !existsSync(join(ICI, f)));
  if (manque.length) throw new Error('fichiers cités par index.html et absents : ' + manque.join(', '));
  const doublons = scripts.filter((f, i) => scripts.indexOf(f) !== i);
  if (doublons.length) throw new Error('scripts cités deux fois : ' + doublons.join(', '));
  let page = lire('index.html');
  page = page.replace(STYLE, () => ''); // les feuilles passent dans un seul <style>, avant </head>
  const styles = feuilles.map((f) => (f === '../socle/polices.css' ? cssInline().replace(/\/\*[^]*?\*\//g, '') : lire(f)).replace(/<\/style/gi, '<\\/style')).join('\n');
  page = page.replace('</head>', () => '<style>\n' + styles + '\n</style>\n</head>');
  page = page.replace(SCRIPT, () => '');
  const avertissements = [];
  // les scripts classiques partagent leurs déclarations de premier niveau : un même nom déclaré deux fois (const, let, class) casse la page.
  // Collés bout à bout, ils doivent donc former UN script valide.
  try { new Script(scripts.map(lire).join('\n'), { filename: 'tous-les-scripts' }); } catch (e) { throw new Error('déclaration en double ou syntaxe (scripts bout à bout) : ' + e.message); }
  const enLigne = scripts.map((f) => {
    const code = lire(f);
    if (code.includes('<!--')) throw new Error(f + ' contient « <!-- »');
    try { new Script(code, { filename: f }); } catch (e) { throw new Error('syntaxe de ' + f + ' : ' + e.message); }
    code.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && INTERDITS.test(ligne)) avertissements.push(f + ':' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
    return `<script>/* ${f} */\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  }).join('\n');
  page = page.replace('</body>', () => enLigne + '\n</body>');
  page.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && INTERDITS.test(ligne) && !/^<script>\//.test(ligne)) avertissements.push('page:' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
  // Aucune ressource distante : ni <script src>, <link href>, <img src>, <iframe src>… vers http(s), ni @import, ni url(http…).
  // (Les liens <a href="https://…"> des notices sont de simples liens, jamais chargés.)
  if (/<(script|link|img|iframe|source|video|audio|embed|object)\b[^>]*\s(src|href|data)=["']?(https?:)?\/\//i.test(page) || /@import|url\(\s*["']?(https?:)?\/\//i.test(page)) throw new Error('référence réseau dans la page assemblée');
  return { page, scripts, feuilles, avertissements };
}

function construire(sortie) {
  const t0 = Date.now();
  const { page, scripts, feuilles, avertissements } = assembler();
  writeFileSync(sortie, page);
  // aq-sources.js : la page assemblée sous forme de chaîne, que index.html charge à la demande pour « Enregistrer ce HTML autonome »
  // (en file://, le navigateur interdit de relire les sources séparées). Écrit seulement à côté de l'autonome par défaut ; non versionné.
  if (sortie === join(ICI, 'aquareve-autonome.html')) writeFileSync(join(ICI, 'aq-sources.js'), '/* écrit par construire.mjs : la page assemblée, pour « Enregistrer ce HTML autonome » depuis index.html */\nwindow.AQ_AUTONOME = ' + JSON.stringify(page) + ';\n');
  const mo = (n) => (n / 1048576).toFixed(2).replace('.', ',');
  console.log(sortie.replace(/^.*\//, ''), mo(Buffer.byteLength(page)), 'Mo (', mo(gzipSync(page, { level: 6 }).length), 'Mo gzip ),', scripts.length, 'scripts,', feuilles.length, 'feuilles,', Date.now() - t0, 'ms');
  for (const a of avertissements) console.warn('AVERTISSEMENT nom interdit :', a);
  return avertissements.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--sortie');
  const sortie = i >= 0 ? resolve(args[i + 1]) : join(ICI, 'aquareve-autonome.html');
  const essayer = () => { try { construire(sortie); } catch (e) { console.error('ÉCHEC :', e.message); if (!args.includes('--surveiller')) process.exitCode = 1; } };
  essayer();
  if (args.includes('--surveiller')) {
    let minuterie = null;
    const relancer = (_, nom) => { if (!nom || /autonome\.html$|^aq-sources\.js$|^banc|^\./.test(nom)) return; clearTimeout(minuterie); minuterie = setTimeout(essayer, 400); };
    watch(ICI, relancer);
    console.log('surveillance de', ICI, '(Ctrl-C pour arrêter)');
  }
}

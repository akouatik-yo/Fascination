// Assemble abysses-autonome.html : la page, les feuilles de style et tous les scripts en ligne (aucune requête réseau).
// L'ordre des scripts est celui de index.html (une seule source de vérité) ; les chemins relatifs vers les briques voisines
// (../son/sortie.js, ../pilotage/…, ../regie/…) sont suivis comme les autres.
// Usage : node construire.mjs                depuis n'importe où ; écrit abysses-autonome.html à côté de ce fichier
//         node construire.mjs --surveiller   reconstruit à chaque modification d'une source (assemblage continu)
//         node construire.mjs --sortie f.html  écrit ailleurs
// Contrôles à chaque assemblage : tout fichier cité existe ; chaque script a une syntaxe valide (vm.Script) ; aucun « <!-- » dans un
// script ; déclarations de premier niveau sans doublon entre fichiers ; « </script » échappé ; aucune référence réseau ; aucun nom d'outil d'IA ni de prénom du carnet dans le texte (hors images).
import { readFileSync, writeFileSync, existsSync, watch } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { gzipSync } from 'node:zlib';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
const SCRIPT = /^<script src="([^"]+)"><\/script>\n?/gm;
const STYLE = /^<link rel="stylesheet" href="([^"]+)">\n?/gm;

// Noms à ne jamais laisser dans le code, les textes ou les notes (les images en base64 ne sont pas lues).
const INTERDITS = new RegExp('\\b(' + ['cla' + 'ude', 'anthro' + 'pic', 'g' + 'pt', 'chatg' + 'pt', 'open' + 'ai', 'co' + 'dex', 'gem' + 'ini', 'co' + 'pilot', 'mid' + 'journey', 'dall-?e', 'kal[ée]' + 'i', 'ku' + 'rt'].join('|') + ')\\b', 'i'); // (écrite en morceaux pour ne pas se déclarer elle-même)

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
  page = page.replace(STYLE, () => ''); // les feuilles passent dans un seul <style>, à la place du premier lien
  const styles = feuilles.map((f) => lire(f).replace(/<\/style/gi, '<\\/style')).join('\n');
  page = page.replace('</head>', () => '<style>\n' + styles + '\n</style>\n</head>');
  page = page.replace(SCRIPT, () => '');
  const avertissements = [];
  // les scripts classiques partagent leurs déclarations de premier niveau : un même nom déclaré deux fois (const, let, class) casse la page.
  // Collés bout à bout, ils doivent donc former UN script valide.
  try { new Script(scripts.filter((f) => !/images-/.test(f)).map(lire).join('\n'), { filename: 'tous-les-scripts' }); } catch (e) { throw new Error('déclaration en double ou syntaxe (scripts bout à bout) : ' + e.message); }
  const enLigne = scripts.map((f) => {
    const code = lire(f);
    if (code.includes('<!--')) throw new Error(f + ' contient « <!-- »');
    try { new Script(code, { filename: f }); } catch (e) { throw new Error('syntaxe de ' + f + ' : ' + e.message); }
    code.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && INTERDITS.test(ligne)) avertissements.push(f + ':' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
    return `<script>/* ${f} */\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  }).join('\n');
  page = page.replace('</body>', () => enLigne + '\n</body>');
  page.split('\n').forEach((ligne, i) => { if (ligne.length < 4000 && INTERDITS.test(ligne) && !/^<script>\//.test(ligne)) avertissements.push('page:' + (i + 1) + ' : ' + ligne.trim().slice(0, 100)); });
  // Aucune ressource distante : ni src ni href vers http(s), ni @import, ni url(http…).
  if (/(src|href)="https?:|@import|url\(\s*["']?https?:/i.test(page)) throw new Error('référence réseau dans la page assemblée');
  return { page, scripts, feuilles, avertissements };
}

function construire(sortie) {
  const t0 = Date.now();
  const { page, scripts, feuilles, avertissements } = assembler();
  writeFileSync(sortie, page);
  const mo = (n) => (n / 1048576).toFixed(2).replace('.', ',');
  console.log(sortie.replace(/^.*\//, ''), mo(Buffer.byteLength(page)), 'Mo (', mo(gzipSync(page, { level: 6 }).length), 'Mo gzip ),', scripts.length, 'scripts,', feuilles.length, 'feuilles,', Date.now() - t0, 'ms');
  for (const a of avertissements) console.warn('AVERTISSEMENT nom interdit :', a);
  return avertissements.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--sortie');
  const sortie = i >= 0 ? resolve(args[i + 1]) : join(ICI, 'abysses-autonome.html');
  const essayer = () => { try { construire(sortie); } catch (e) { console.error('ÉCHEC :', e.message); if (!args.includes('--surveiller')) process.exitCode = 1; } };
  essayer();
  if (args.includes('--surveiller')) {
    // Assemblage continu : tout fichier de ce dossier ou d'une brique voisine (../son, ../pilotage, ../regie, ../trouee…) relance l'assemblage.
    let minuterie = null;
    const relancer = (_, nom) => { if (!nom || /autonome\.html$|^banc|^\./.test(nom)) return; clearTimeout(minuterie); minuterie = setTimeout(essayer, 400); };
    const dossiers = new Set([ICI, ...listes().scripts.map((f) => dirname(join(ICI, f)))]);
    for (const d of dossiers) watch(d, relancer);
    console.log('surveillance de', [...dossiers].map((d) => d.replace(/^.*\/briques\//, '')).join(', '), '(Ctrl-C pour arrêter)');
  }
}

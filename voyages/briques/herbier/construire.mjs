// Assemble herbier-autonome.html : la page, la feuille et tous les scripts en ligne (aucune requête réseau, file://).
// Usage : node construire.mjs [--souple]
// Vérifie avant d'écrire : `</script` échappé, aucune ressource externe, pas deux fois la même globale de premier niveau,
// aucun nom interdit (outils ou sociétés d'IA, prénoms de personnes réelles hors auteurs crédités).
// Un fichier marqué data-facultatif dans index.html et absent du disque est simplement sauté (signalé).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
// listes écrites à l'envers pour que ce fichier ne se déclare pas lui-même
const envers = (l) => l.map((w) => [...w].reverse().join(''));
const OUTILS = envers(['edualc', 'ciporhtna', 'ianepo', 'tpgtahc', 'xedoc', 'inimeg', 'tolipoc', 'lartsim', 'amall', 'yenruojdim', 'ytixelprep', 'keespeed', 'korg']);
const PRENOMS = envers(['nnaoY', 'ecilA', 'erdnaxelA', 'eniotnA', 'ruhtrA', 'ellimaC', 'éolhC', 'erialC', 'tnemélC', 'ammE', 'oznE', 'leirbaG', 'oguH', 'edaJ', 'naeJ', 'seluJ', 'eiluJ', 'aéL', 'oéL', 'siuoL', 'sacuL', 'nonaM', 'eiraM', 'emixaM', 'nahtaN', 'salociN', 'luaP', 'erreiP', 'haraS', 'eihpoS', 'samohT', 'éoZ', 'nhoJ', 'leahciM', 'divaD', 'treboR', 'mailliW']);
// auteurs de méthodes, cités par leur nom complet (CONTRAT / brief : à créditer)
const AUTEURS = ['Claude Heiland-Allen', 'John Heighway', 'John Herschel', 'Anna Atkins', 'Michael Barnsley', 'Scott Draves', 'Erik Reckase'];

const page0 = lire('index.html').replace(/<link rel="stylesheet" href="..\/socle\/polices.css" \/>/, () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
const scripts = [...page0.matchAll(/<script src="([^"]+)"( data-facultatif)?><\/script>/g)].map((m) => ({ f: m[1], facultatif: !!m[2] }));
const presents = [], sautes = [];
for (const s of scripts) {
  if (existsSync(join(ICI, s.f))) presents.push(s.f);
  else if (s.facultatif) sautes.push(s.f);
  else throw new Error('script obligatoire absent : ' + s.f);
}

const erreurs = [];
const nos = (f) => !f.startsWith('../');
const aNous = ['index.html', 'herbier.css', ...presents.filter(nos)];
const reOutils = new RegExp('\\b(' + OUTILS.join('|') + ')\\b', 'i');
const rePrenoms = new RegExp('(?<![\\p{L}\\-])(' + PRENOMS.join('|') + ')(?![\\p{L}\\-])', 'iu');
for (const f of aNous) {
  lire(f).split('\n').forEach((ligne, i) => {
    if (ligne.length > 4000) return;
    for (const a of AUTEURS) ligne = ligne.split(a).join('');
    const a = ligne.match(reOutils); if (a) erreurs.push(`${f}:${i + 1} nom interdit « ${a[1]} »`);
    const b = ligne.match(rePrenoms); if (b) erreurs.push(`${f}:${i + 1} prénom « ${b[1]} »`);
  });
}
// globales : déclarations en colonne 0 et window.X = (HERB et FR sont les deux espaces partagés)
const vues = new Map();
for (const f of presents) {
  const src = lire(f), noms = new Set();
  for (const m of src.matchAll(/^(?:var|let|const|function\*?|class|async function)\s+([A-Za-z_$][\w$]*)/gm)) noms.add(m[1]);
  for (const m of src.matchAll(/\bwindow\.([A-Z][\w$]*)\s*=(?!=)/g)) if (!['FR', 'HERB'].includes(m[1])) noms.add(m[1]);
  for (const n of noms) { if (vues.has(n) && vues.get(n) !== f) erreurs.push(`globale « ${n} » définie dans ${vues.get(n)} et ${f}`); else vues.set(n, f); }
}
for (const f of aNous) {
  const src = lire(f);
  for (const re of [/<(?:script|link|img|iframe|audio|video|source)[^>]+(?:src|href)="(?:https?:)?\/\//i, /url\(\s*['"]?(?:https?:)?\/\//i, /\bfetch\(\s*['"`](?:https?:)?\/\//, /\bimport\(\s*['"`]/, /new\s+Worker\(\s*['"`](?!data:|blob:)/])
    if (re.test(src)) erreurs.push(`${f} : ressource externe possible (${re})`);
}
if (erreurs.length) {
  if (!process.argv.includes('--souple')) { console.error('Assemblage refusé :\n  ' + erreurs.join('\n  ')); process.exit(1); }
  console.warn('AVERTISSEMENTS (assemblage souple) :\n  ' + erreurs.join('\n  '));
}

let page = page0.replace(/<link rel="stylesheet" href="herbier.css" \/>/, () => '<style>\n' + lire('herbier.css') + '\n</style>');
const enLigne = presents.map((f) => `<script>/* ${f} */\n${lire(f).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}\n</script>`).join('\n');
page = page.replace(/ *<script src="[^"]+"( data-facultatif)?><\/script>\n?/g, '').replace('</body>', () => enLigne + '\n</body>');
if (/<script[^>]+src=/.test(page) || /<link[^>]+stylesheet/.test(page)) { console.error('Assemblage incomplet : une ressource liée reste.'); process.exit(1); }
writeFileSync(join(ICI, 'herbier-autonome.html'), page);
console.log(`herbier-autonome.html : ${page.length} octets, ${presents.length} scripts${sautes.length ? ' (absents : ' + sautes.join(', ') + ')' : ''}`);

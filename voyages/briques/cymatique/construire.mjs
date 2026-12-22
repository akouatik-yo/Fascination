// Assemble cymatique-autonome.html : la page, la feuille, les polices et tous les scripts en ligne (marche en file://).
// Usage : node construire.mjs [--souple]
// 1. réécrit dans index.html la liste des scripts des bancs, d'après les pages banc-<id>.html (qui font foi) ;
// 2. vérifie (aucune ressource externe, `</script` échappé, pas deux fois la même globale, aucun nom interdit) ;
// 3. écrit la version autonome. Modèle : ../kaleidoscope/construire.mjs.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssInline } from '../socle/fabriquer-inline.mjs';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
const BANCS = ['plaque', 'cuve', 'verre', 'flammes'];
const souple = process.argv.includes('--souple');
const erreurs = [];

// ---------- la liste des scripts des bancs ----------
const sources = (html) => [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
let page0 = lire('index.html');
const debut = page0.indexOf('<!-- bancs'), fin = page0.indexOf('<!-- /bancs -->');
if (debut < 0 || fin < 0) throw new Error('index.html : marques <!-- bancs --> absentes');
const entete = page0.slice(debut, page0.indexOf('-->', debut) + 3);
const deja = new Set(sources(page0.slice(0, debut) + page0.slice(fin)));
const liste = [];
for (const id of BANCS) {
  const banc = `banc-${id}.html`;
  if (!existsSync(join(ICI, banc))) continue;
  for (const f of sources(lire(banc))) {
    if (deja.has(f) || liste.includes(f)) continue;
    if (!existsSync(join(ICI, f))) { erreurs.push(`${banc} : script absent ${f}`); continue; }
    liste.push(f);
  }
}
page0 = page0.slice(0, debut) + entete + '\n' + liste.map((f) => `<script src="${f}"></script>\n`).join('') + page0.slice(fin);
writeFileSync(join(ICI, 'index.html'), page0);

const scripts = sources(page0);
const absents = scripts.filter((f) => !existsSync(join(ICI, f)));
if (absents.length) throw new Error('scripts absents : ' + absents.join(', '));

// ---------- contrôles ----------
// Listes écrites à l'envers pour que ce fichier ne se déclare pas lui-même.
const envers = (l) => l.map((w) => [...w].reverse().join(''));
const OUTILS = envers(['edualc', 'ciporhtna', 'ianepo', 'tpgtahc', 'xedoc', 'inimeg', 'tolipoc', 'lartsim', 'yenruojdim', 'ytixelprep', 'ylferif']);
const PRENOMS = envers(['ecilA', 'erdnaxelA', 'eniotnA', 'ruhtrA', 'ellimaC', 'éolhC', 'erialC', 'tnemélC', 'ammE', 'oznE', 'leirbaG', 'oguH', 'sènI', 'edaJ', 'naeJ', 'seluJ', 'eiluJ', 'aéL', 'oéL', 'siuoL', 'esiuoL', 'sacuL', 'nonaM', 'eiraM', 'nahtaN', 'salociN', 'haoN', 'luaP', 'erreiP', 'haraS', 'eihpoS', 'samohT', 'éoZ']);
const reOutils = new RegExp('\\b(' + OUTILS.join('|') + ')\\b', 'i');
// les noms de modèles qui sont aussi des mots courants ne comptent que suivis d'un numéro
const reModeles = new RegExp('\\b(' + envers(['supo', 'tennos', 'ukiah']).join('|') + ')[ -]?\\d|\\b(' + envers(['e-llad', 'noisuffid elbats', '-tpg']).join('|') + ')', 'i');
const rePrenoms = new RegExp('(?<![\\p{L}\\-])(' + PRENOMS.join('|') + ')(?![\\p{L}\\-])', 'u');
const nos = scripts.filter((f) => f.startsWith('cy-'));
const textes = readdirSync(ICI).filter((f) => /\.(html|css|md|txt|mjs)$/.test(f) && f !== 'cymatique-autonome.html');
for (const f of [...new Set([...textes, ...nos])]) {
  lire(f).split('\n').forEach((ligne, i) => {
    if (ligne.length > 4000) return; // données en base64
    const a = ligne.match(reOutils); if (a) erreurs.push(`${f}:${i + 1} nom interdit « ${a[1]} »`);
    const b = ligne.match(rePrenoms); if (b) erreurs.push(`${f}:${i + 1} prénom « ${b[1]} »`);
    const c = ligne.match(reModeles); if (c) erreurs.push(`${f}:${i + 1} nom de modèle « ${c[0]} »`);
  });
}
const vues = new Map();
for (const f of scripts) {
  const src = lire(f), noms = new Set();
  for (const m of src.matchAll(/^(?:var|let|const|function\*?|class|async function)\s+([A-Za-z_$][\w$]*)/gm)) noms.add(m[1]);
  for (const m of src.matchAll(/\bwindow\.([A-Z][\w$]*)\s*=(?!=)/g)) if (m[1] !== 'CY') noms.add(m[1]);
  for (const n of noms) { if (vues.has(n) && vues.get(n) !== f) erreurs.push(`globale « ${n} » dans ${vues.get(n)} et ${f}`); else vues.set(n, f); }
}
for (const f of ['index.html', 'cymatique.css', ...nos]) {
  const src = lire(f);
  for (const re of [/<(?:script|link|img|iframe|audio|video|source)[^>]+(?:src|href)="(?:https?:)?\/\//i, /url\(\s*['"]?(?:https?:)?\/\//i, /\bfetch\(\s*['"`](?:https?:)?\/\//, /\bimport\(\s*['"`]/, /new\s+Worker\(\s*['"`](?!data:|blob:)/])
    if (re.test(src)) erreurs.push(`${f} : ressource externe possible (${re})`);
}
// ---------- les images : chacune doit être embarquée et employée ----------
const code = nos.map(lire).join('\n');
for (const f of readdirSync(join(ICI, 'images'))) {
  if (/\.py$/.test(f)) continue;
  const cle = f.replace(/\.[a-z0-9]+$/i, '').replace(/^cy-/, '');
  const emplois = code.split(new RegExp(`['"]${cle}['"]|images\\.${cle}\\b`)).length - 1;
  if (emplois < 2) erreurs.push(`images/${f} : image inutile (embarquée ou employée nulle part)`);
}
if (erreurs.length) {
  if (!souple) { console.error('Assemblage refusé :\n  ' + erreurs.join('\n  ')); process.exit(1); }
  console.warn('AVERTISSEMENTS (assemblage souple) :\n  ' + erreurs.join('\n  '));
}

// ---------- la page autonome ----------
let page = page0.replace(/<link rel="stylesheet" href="..\/socle\/polices.css" \/>/, () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
page = page.replace(/<link rel="stylesheet" href="([^"]+\.css)" \/>/g, (_, f) => '<style>\n' + lire(f) + '\n</style>');
const enLigne = scripts.map((f) => `<script>/* ${f} */\n${lire(f).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}\n</script>`).join('\n');
page = page.replace(/ *<script src="[^"]+"><\/script>\n?/g, '').replace('</body>', () => enLigne + '\n</body>');
if (/<script[^>]+src=/.test(page) || /<link[^>]+stylesheet/.test(page)) { console.error('Assemblage incomplet : une ressource liée reste.'); process.exit(1); }
writeFileSync(join(ICI, 'cymatique-autonome.html'), page);
console.log(`cymatique-autonome.html : ${(page.length / 1048576).toFixed(2)} Mo, ${scripts.length} scripts (bancs : ${liste.join(' ')})`);

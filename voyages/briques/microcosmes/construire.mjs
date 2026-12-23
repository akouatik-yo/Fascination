// Assemble microcosmes-autonome.html : la page, la feuille et tous les scripts en ligne (aucune requête réseau, marche hors ligne).
// Usage : node construire.mjs [--souple]   (depuis n'importe où)
// Avant d'assembler : mc-glsl.js est refait depuis mc-optique.glsl (le nuanceur, en chaîne de caractères, car file:// ne laisse pas lire un fichier).
// Vérifie avant d'écrire : `</script` échappé, aucune ressource externe, pas deux fois la même globale de premier niveau
// entre deux fichiers, aucun nom interdit (noms d'outils ou de sociétés d'IA, prénoms de personnes réelles) dans nos fichiers.
// Un fichier marqué data-facultatif dans index.html et absent du disque est simplement sauté (signalé).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');

// Noms interdits dans NOS fichiers (pas dans three.js ni les briques communes) : noms d'outils et de sociétés d'IA,
// et un garde-fou de prénoms courants (la règle : aucun prénom de personne réelle ; les noms des créatures sont des mots).
// Les listes sont écrites à l'envers pour que ce fichier ne se déclare pas lui-même.
const envers = (l) => l.map((w) => [...w].reverse().join(''));
const OUTILS = envers(['edualc', 'ciporhtna', 'ianepo', 'tpgtahc', 'tpg', 'xedoc', 'inimeg', 'tolipoc', 'lartsim', 'amall', 'yenruojdim', 'ellad', 'drab', 'ytixelprep', 'keespeed', 'korg', 'aros', 'ylferif']).map((w) => w === 'gpt' ? 'gpt-?\\d*\\w*' : w === 'dalle' ? 'dall-e' : w);
const PRENOMS = envers(['ecilA', 'erdnaxelA', 'eniotnA', 'ruhtrA', 'ellimaC', 'ettolrahC', 'éolhC', 'erialC', 'tnemélC', 'ammE', 'esilÉ', 'oznE', 'leirbaG', 'oguH', 'sènI', 'edaJ', 'naeJ', 'seluJ', 'eiluJ', 'neiluJ', 'aéL', 'oéL', 'aniL', 'siuoL', 'esiuoL', 'sacuL', 'nonaM', 'eiraM', 'sihtaM', 'emixaM', 'nahtaN', 'salociN', 'haoN', 'luaP', 'erreiP', 'lëahpaR', 'haraS', 'eihpoS', 'samohT', 'éoZ', 'nhoJ', 'semaJ', 'leahciM', 'divaD', 'treboR', 'yraM', 'refinneJ', 'adniL', 'htebazilE', 'mailliW', 'drahciR', 'hpesoJ', 'leinaD', 'wehttaM', 'ynohtnA', 'kraM', 'nevetS', 'werdnA', 'niveK', 'nairB', 'ylimE', 'aivilO', 'aihpoS']);

// ---------- mc-glsl.js ----------
{
  const src = lire('mc-optique.glsl');
  writeFileSync(join(ICI, 'mc-glsl.js'), '/* Produit par construire.mjs depuis mc-optique.glsl : ne pas modifier à la main. */\nwindow.MC_GLSL = ' + JSON.stringify(src) + ';\n');
}
// ---------- mc-appareils.js : les cinq appareils détourés (images/appareils/*.webp) en URL data ----------
{
  const dos = join(ICI, 'images', 'appareils');
  const f = existsSync(dos) ? readdirSync(dos).filter((n) => /^[a-z]+\.webp$/.test(n)).sort() : [];
  if (f.length) {
    const l = ['/* Produit par construire.mjs depuis images/appareils/*.webp : ne pas modifier à la main. MC_APP_IMG[id] = URL data. */', 'window.MC_APP_IMG = window.MC_APP_IMG || {};'];
    for (const n of f) l.push(`MC_APP_IMG['${n.replace(/\.webp$/, '')}'] = 'data:image/webp;base64,${readFileSync(join(dos, n)).toString('base64')}';`);
    writeFileSync(join(ICI, 'mc-appareils.js'), l.join('\n') + '\n');
  }
}
if (process.argv.includes('--glsl')) process.exit(0);

import { cssInline } from '../socle/fabriquer-inline.mjs';
const page0 = lire('index.html').replace(/<link rel="stylesheet" href="..\/socle\/polices.css" \/>/, () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
const scripts = [...page0.matchAll(/<script src="([^"]+)"( data-facultatif)?><\/script>/g)].map((m) => ({ f: m[1], facultatif: !!m[2] }));
const presents = [], sautes = [];
for (const s of scripts) (existsSync(join(ICI, s.f)) ? presents : s.facultatif ? sautes : (() => { throw new Error('script obligatoire absent : ' + s.f); })()).push(s.f);

const erreurs = [];
const nos = (f) => /^mc-|^index\.html$|^mc\.css$|^construire\.mjs$/.test(f);

// 1. noms interdits
const reOutils = new RegExp('\\b(' + OUTILS.join('|') + ')\\b', 'i');
const rePrenoms = new RegExp('(?<![\\p{L}\\-])(' + PRENOMS.join('|') + ')(?![\\p{L}\\-])', 'u');
for (const f of ['index.html', 'mc.css', ...presents.filter(nos)]) {
  lire(f).split('\n').forEach((ligne, i) => {
    if (ligne.length > 4000) return; // données en base64 (images) : pas du texte
    const a = ligne.match(reOutils); if (a) erreurs.push(`${f}:${i + 1} nom interdit « ${a[1]} »`);
    const b = ligne.match(rePrenoms); if (b) erreurs.push(`${f}:${i + 1} prénom « ${b[1]} »`);
  });
}

// 2. globales de premier niveau en double (déclarations en colonne 0 et affectations window.X =)
const vues = new Map();
for (const f of presents) {
  const src = lire(f);
  const noms = new Set();
  for (const m of src.matchAll(/^(?:var|let|const|function\*?|class|async function)\s+([A-Za-z_$][\w$]*)/gm)) noms.add(m[1]);
  for (const m of src.matchAll(/\bwindow\.([A-Z][\w$]*)\s*=(?!=)/g)) if (m[1] !== 'MC') noms.add(m[1]);
  for (const n of noms) { if (vues.has(n) && vues.get(n) !== f) erreurs.push(`globale « ${n} » définie dans ${vues.get(n)} et ${f}`); else vues.set(n, f); }
}

// 3. ressources externes (dans nos fichiers : chargement de script, feuille, image, fetch, import)
for (const f of ['index.html', 'mc.css', ...presents.filter(nos)]) {
  const src = lire(f);
  for (const re of [/<(?:script|link|img|iframe|audio|video|source)[^>]+(?:src|href)="(?:https?:)?\/\//i, /url\(\s*['"]?(?:https?:)?\/\//i, /\bfetch\(\s*['"`](?:https?:)?\/\//, /\bimport\(\s*['"`]/, /new\s+Worker\(\s*['"`](?!data:|blob:)/])
    if (re.test(src)) erreurs.push(`${f} : ressource externe possible (${re})`);
}

// --souple : les problèmes sont signalés mais l'assemblage se fait quand même (essais pendant le travail en parallèle).
if (erreurs.length) {
  if (!process.argv.includes('--souple')) { console.error('Assemblage refusé :\n  ' + erreurs.join('\n  ')); process.exit(1); }
  console.warn('AVERTISSEMENTS (assemblage souple) :\n  ' + erreurs.join('\n  '));
}

// feuilles de la brique atlas (référencées dans index.html), mises en ligne à leur place
const page1 = page0.replace(/<link rel="stylesheet" href="\.\.\/((?:atlas|voyage|coffre)\/[\w-]+\.css)" \/>/g, (m, f) => '<style>\n' + readFileSync(join(ICI, '..', f), 'utf8') + '\n</style>');
let page = page1.replace(/<link rel="stylesheet" href="mc.css" \/>/, () => '<style>\n' + lire('mc.css') + '\n</style>');
// Les images WebP (lames, vivants, loupe, tiroir) sont embarquées en URL data dans le fichier autonome ; MCIMAGES.charger les lit d'abord là.
function donneesImages() {
  const l = ['window.MC_IMG = window.MC_IMG || {};'], base = join(ICI, 'images');
  let n = 0, oct = 0;
  for (const dos of ['lames', 'vivants', 'stereo', 'tiroir', 'fluo']) {
    const d = join(base, dos); if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((x) => /\.webp$/.test(x)).sort()) { const b = readFileSync(join(d, f)); oct += b.length; n++; l.push(`MC_IMG['images/${dos}/${f}'] = 'data:image/webp;base64,${b.toString('base64')}';`); }
  }
  l.push("(function () { var A = window.MCIMAGES; if (!A) return; var o = A.charger; A.charger = function (url, rep) { return o.call(A, window.MC_IMG[url] || url, rep); }; })();");
  console.log(`images embarquées : ${n} fichiers, ${(oct / 1048576).toFixed(1)} Mo`);
  return l.join('\n');
}
const enLigne = presents.map((f) => `<script>/* ${f} */\n${lire(f).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}\n</script>` + (f === 'mc-images.js' ? `\n<script>/* images embarquées */\n${donneesImages()}\n</script>` : '')).join('\n');
page = page.replace(/ *<script src="[^"]+"( data-facultatif)?><\/script>\n?/g, '').replace('</body>', () => enLigne + '\n</body>');
page = page.replace('<!-- Microcosmes (Voyages).', '<!-- Microcosmes (Voyages), fichier autonome assemblé par construire.mjs.');
// contrôle final : plus aucune balise de script à source, plus de feuille liée
if (/<script[^>]+src=/.test(page) || /<link[^>]+stylesheet/.test(page)) { console.error('Assemblage incomplet : une ressource liée reste.'); process.exit(1); }
writeFileSync(join(ICI, 'microcosmes-autonome.html'), page);
console.log(`microcosmes-autonome.html : ${page.length} octets, ${presents.length} scripts${sautes.length ? ' (absents sautés : ' + sautes.join(', ') + ')' : ''}`);

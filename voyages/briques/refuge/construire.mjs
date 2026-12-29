// Assemble refuge-autonome.html : la page, la feuille et tous les scripts en ligne (aucune requête réseau, marche hors ligne).
// Usage : node construire.mjs [--souple]   (depuis n'importe où)
//         node construire.mjs --images [dossier des PNG générés]   réécrit rf-images.js depuis images/*.webp
//           (avec un dossier : refait d'abord les copies WebP par images/convertir.py ; les originaux ne sont jamais modifiés).
//           images/rf-ecorce.webp vient de l'écorce déjà générée de la brique « feu ».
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

// ---------- rf-images.js ----------
function genererImages(dossierPng) {
  if (dossierPng) {
    const r = spawnSync('python3', ['-I', join(ICI, 'images', 'convertir.py'), dossierPng, join(ICI, 'images')], { encoding: 'utf8' });
    process.stdout.write(r.stdout || '');
    if (r.status !== 0) throw new Error('conversion des images : ' + (r.stderr || r.status));
  }
  const fichiers = readdirSync(join(ICI, 'images')).filter((f) => /^rf-[\w-]+\.webp$/.test(f)).sort();
  const lignes = [
    '/* Le refuge vivant — rf-images.js : textures et panoramas des décors (images générées en décembre 2026 par un outil de',
    '   génération d\u2019images, copies WebP réduites dans images/). FICHIER PRODUIT par « node construire.mjs --images » : ne pas modifier à la main.',
    '   RF.images[nom] = URL data (nom sans extension) ; window.RF_IMAGES désigne le même objet (lu par le kit et la forêt). */',
    '(function () {',
    "  'use strict';",
    '  const RF = (window.RF = window.RF || {});',
    '  const I = (RF.images = RF.images || {});',
  ];
  for (const f of fichiers) lignes.push(`  I['${f.replace(/\.webp$/, '')}'] = 'data:image/webp;base64,${readFileSync(join(ICI, 'images', f)).toString('base64')}';`);
  // planches détourées de la Fourmilière (litière, végétation), lues à leur place (../fourmiliere/images) : le sol de la forêt
  // en est habillé. RF.planchesFo[nom] = { rects: [[x0, y0, x1, y1] en fractions], mm: [...], objets: [...] }
  const FO = join(ICI, '..', 'fourmiliere', 'images');
  if (existsSync(join(FO, 'rects.json'))) {
    const rects = JSON.parse(readFileSync(join(FO, 'rects.json'), 'utf8')), conf = JSON.parse(readFileSync(join(FO, 'fo-planches.json'), 'utf8')).planches;
    const pl = {};
    for (const nom of ['litiere', 'vegetation']) {
      if (!existsSync(join(FO, `planche-${nom}.webp`)) || !rects[nom]) continue;
      lignes.push(`  I['fo-planche-${nom}'] = 'data:image/webp;base64,${readFileSync(join(FO, `planche-${nom}.webp`)).toString('base64')}';`);
      pl[nom] = { rects: rects[nom].rects, mm: conf[nom].mm, objets: conf[nom].objets };
    }
    lignes.push(`  RF.planchesFo = ${JSON.stringify(pl)};`);
  }
  lignes.push('  window.RF_IMAGES = I;', '})();', '');
  writeFileSync(join(ICI, 'rf-images.js'), lignes.join('\n'));
  console.log(`rf-images.js : ${fichiers.length} images, ${(lignes.join('\n').length / 1048576).toFixed(2)} Mo`);
}
if (process.argv.includes('--images')) {
  const i = process.argv.indexOf('--images'), d = process.argv[i + 1];
  genererImages(d && !d.startsWith('--') ? d : null);
  process.exit(0);
}

import { cssInline } from '../socle/fabriquer-inline.mjs';
const page0 = lire('index.html').replace(/<link rel="stylesheet" href="..\/socle\/polices.css" \/>/, () => '<style>\n' + cssInline().replace(/\/\*[\s\S]*?\*\//g, '') + '\n</style>');
const scripts = [...page0.matchAll(/<script src="([^"]+)"( data-facultatif)?><\/script>/g)].map((m) => ({ f: m[1], facultatif: !!m[2] }));
const presents = [], sautes = [];
for (const s of scripts) (existsSync(join(ICI, s.f)) ? presents : s.facultatif ? sautes : (() => { throw new Error('script obligatoire absent : ' + s.f); })()).push(s.f);

const erreurs = [];
const nos = (f) => /^rf-|^index\.html$|^refuge\.css$|^construire\.mjs$/.test(f);

// 1. noms interdits
const reOutils = new RegExp('\\b(' + OUTILS.join('|') + ')\\b', 'i');
const rePrenoms = new RegExp('(?<![\\p{L}\\-])(' + PRENOMS.join('|') + ')(?![\\p{L}\\-])', 'u');
for (const f of ['index.html', 'refuge.css', ...presents.filter(nos)]) {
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
  for (const m of src.matchAll(/\bwindow\.([A-Z][\w$]*)\s*=(?!=)/g)) if (m[1] !== 'RF') noms.add(m[1]);
  for (const n of noms) { if (vues.has(n) && vues.get(n) !== f) erreurs.push(`globale « ${n} » définie dans ${vues.get(n)} et ${f}`); else vues.set(n, f); }
}

// 3. ressources externes (dans nos fichiers : chargement de script, feuille, image, fetch, import)
for (const f of ['index.html', 'refuge.css', ...presents.filter(nos)]) {
  const src = lire(f);
  for (const re of [/<(?:script|link|img|iframe|audio|video|source)[^>]+(?:src|href)="(?:https?:)?\/\//i, /url\(\s*['"]?(?:https?:)?\/\//i, /\bfetch\(\s*['"`](?:https?:)?\/\//, /\bimport\(\s*['"`]/, /new\s+Worker\(\s*['"`](?!data:|blob:)/])
    if (re.test(src)) erreurs.push(`${f} : ressource externe possible (${re})`);
}

// --souple : les problèmes sont signalés mais l'assemblage se fait quand même (essais pendant le travail en parallèle).
if (erreurs.length) {
  if (!process.argv.includes('--souple')) { console.error('Assemblage refusé :\n  ' + erreurs.join('\n  ')); process.exit(1); }
  console.warn('AVERTISSEMENTS (assemblage souple) :\n  ' + erreurs.join('\n  '));
}

let page = page0.replace(/<link rel="stylesheet" href="((?!https?:)[^"]+\.css)" \/>/g, (_, f) => '<style>\n' + lire(f) + '\n</style>');
const enLigne = presents.map((f) => `<script>/* ${f} */\n${lire(f).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}\n</script>`).join('\n');
page = page.replace(/ *<script src="[^"]+"( data-facultatif)?><\/script>\n?/g, '').replace('</body>', () => enLigne + '\n</body>');
page = page.replace('<!-- Le refuge vivant (Voyages).', '<!-- Le refuge vivant (Voyages), fichier autonome assemblé par construire.mjs.');
// contrôle final : plus aucune balise de script à source, plus de feuille liée
if (/<script[^>]+src=/.test(page) || /<link[^>]+stylesheet/.test(page)) { console.error('Assemblage incomplet : une ressource liée reste.'); process.exit(1); }
writeFileSync(join(ICI, 'refuge-autonome.html'), page);
console.log(`refuge-autonome.html : ${page.length} octets, ${presents.length} scripts${sautes.length ? ' (absents sautés : ' + sautes.join(', ') + ')' : ''}`);

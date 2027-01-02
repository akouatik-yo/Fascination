// briques/salle — écrit index.html (page d'essai, fichiers lus à côté) ; avec un nom de sortie : une page qui porte tout.
// node construire.mjs            → index.html
// node construire.mjs <sortie>   → en plus, une page autonome (les trois bornes et le petit monde y restent des pages voisines)
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), briques = join(ici, '..');
const lire = (f) => readFileSync(join(briques, f));
const lot = (d, ...n) => n.map((x) => d + '/' + x + '.js');
export const SCRIPTS = ['refuge/vendor/three.min.js', 'jouer/jx-son.js', 'jouer/jx-jouer.js',
  ...lot('manoir', 'mr-base', 'mr-tas', 'mr-laiton', 'mr-sablier', 'mr-couche', 'mr-decor', 'mr-vivant', 'mr-manoir'), 'raccord/rc-vue.js',
  ...lot('billard', 'bi-physique', 'bi-pays', 'bi-boules', 'bi-table', 'bi-monde', 'bi-jeu'), 'echecs/echecs.js',
  ...lot('peche', 'pe-regles', 'pe-motifs', 'pe-tapis', 'pe-prises', 'pe-jeu'),
  ...lot('pince', 'pi-peluches', 'pi-monde', 'pi-rendu', 'pi-images', 'pi-jeu', 'pi-places'),
  ...lot('timide', 'ti-monde', 'ti-jeu'), ...lot('insomnie', 'in-physique', 'in-decor', 'in-jeu'),
  ...lot('lois', 'lo-noyau', 'lo-automate', 'lo-rle', 'lo-motifs'), 'fracas/fc-munitions.js',
  ...lot('lucarnes', 'lu-noyau', 'lu-regles', 'lu-cartes', 'lu-systeme', 'lu-solitaire', 'lu-demineur', 'lu-coeurs', 'lu-vie', 'lu-final', 'lu-ecran', 'lu-page'),
  ...lot('escargots', 'es-course', 'es-formes', 'es-chair', 'es-decor', 'es-acteur', 'es-comedie', 'es-loin', 'es-jeu', 'cc-cache', 'cc-jeu'),
  'inclinaison/inclinaison.js', ...lot('poupee', 'po-noyau', 'po-modele', 'po-jeu', 'po-grande'), 'salle/sj-salle.js', 'salle/sj-images.js'];
const CSS = ['manoir/manoir.css', 'billard/billard.css', 'salle/sj-salle.css'];
const escargots = readdirSync(join(briques, 'escargots/images')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort();
writeFileSync(join(ici, 'sj-images.js'), `/* écrit par construire.mjs : les images de la course vue de près */\n(window.SALLE = window.SALLE || {}).listeEscargots = ${JSON.stringify(escargots)};\n`);
const tete = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<title>La salle de jeu</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#140f24}#manoir{position:fixed;inset:0}</style>
`;
/* #scene=<vue> : le plan des menus nous y mène (brique menu, § 7) */
const depart = `const sjAncre = () => (/[#&]scene=([a-z-]+)/.exec(location.hash) || [])[1];
addEventListener('hashchange', () => { const v = sjAncre(); if (v) SALLE.aller(v); });
SALLE.ouvrir(document.getElementById('manoir'), { vue: sjAncre() || new URLSearchParams(location.search).get('vue') || 'seuil' })
  .then(() => { window.SALLE_PRETE = true; })
  .catch((e) => { console.error(e); const s = document.querySelector('.mr-voile span'); if (s) s.textContent = 'La salle de jeu n’a pas pu s’ouvrir : ' + e.message; });`;
writeFileSync(join(ici, 'index.html'), tete + CSS.map((f) => `<link rel="stylesheet" href="../${f}">`).join('\n') + `\n</head>\n<body>\n<div id="manoir"></div>\n` +
  SCRIPTS.map((f) => `<script src="../${f}"></script>`).join('\n') +
  `\n<script>\n{ const src = MR.src; MR.src = (c) => (c.startsWith('scenes/') ? '../manoir/' + c : src(c)); }\n${depart}\n</script>\n</body>\n</html>\n`);
const sortie = process.argv[2];
if (sortie) {
  const mime = (f) => (f.endsWith('.json') ? 'application/json' : f.endsWith('.png') ? 'image/png' : 'image/webp');
  const uri = (f) => `data:${mime(f)};base64,${lire(f).toString('base64')}`;
  const scenes = {}, autres = {}, dans = (d) => readdirSync(join(briques, d)).filter((f) => /\.(webp|png|json)$/.test(f));
  for (const f of dans('manoir/scenes/salle-de-jeu')) scenes['scenes/salle-de-jeu/' + f] = uri('manoir/scenes/salle-de-jeu/' + f);
  for (const d of ['escargots/images', 'peche/images', 'poupee/images']) for (const f of dans(d)) autres[d + '/' + f] = uri(d + '/' + f);
  for (const [sc, vue] of [['salon', 'tapis'], ['bibliotheque', 'entree'], ['cathedrale', 'nef'], ['verriere', 'verrerie']]) for (const f of [vue + '.webp', vue + '-loin.webp', 'lieux.json']) { const p = `manoir/scenes/${sc}/${f}`; if (existsSync(join(briques, p))) autres[p] = uri(p); }
  const balise = (t) => `<script>\n${t.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  writeFileSync(resolve(sortie), tete + `<style>${CSS.map((f) => lire(f).toString()).join('\n')}</style>\n</head>\n<body>\n<div id="manoir"></div>\n` +
    balise(`window.MR_DONNEES=${JSON.stringify(scenes)};window.SJ_DONNEES=${JSON.stringify(autres)};`) + SCRIPTS.map((f) => balise(lire(f).toString())).join('\n') + balise(depart) + '\n</body>\n</html>\n');
  console.log(sortie, (readFileSync(resolve(sortie)).length / 1048576).toFixed(1) + ' Mo');
}
console.log('index.html,', SCRIPTS.length, 'scripts');

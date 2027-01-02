// briques/raccord — page autonome « le feu dans le salon » (tout en clair, sans réseau) : node construire.mjs <sortie.html> [--remarques]
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), briques = join(ici, '..'), manoir = join(briques, 'manoir');
const args = process.argv.slice(2), remarques = args.includes('--remarques'), sortie = resolve(args.find((a) => !a.startsWith('--')) || join(ici, 'salon-feu.html'));
const lire = (...p) => readFileSync(join(briques, ...p));
const uri = (mime, b) => `data:${mime};base64,${b.toString('base64')}`;
const donnees = {}, lieux = JSON.parse(lire('manoir', 'scenes/salon/lieux.json'));
const mettre = (f, b) => { donnees['scenes/salon/' + f] = uri(f.endsWith('json') ? 'application/json' : 'image/webp', b); };
/* de près du feu, le cadre est plus serré que celui de la pièce : les trois cercles de sol de la vue « foyer » se posent de part et d'autre de la chouette */
const COTES = { chouette: [-7.2, 0.35, 3.9], tapis: [-7.2, 0.35, -4.1], ras: [-7.2, 0.35, 4.9] };
for (const c of lieux.cercles) if ([].concat(c.de).includes('foyer') && COTES[c.vers]) c.pos = COTES[c.vers];
mettre('lieux.json', Buffer.from(JSON.stringify(lieux)));
mettre('env.webp', lire('manoir', 'scenes/salon/env.webp'));
for (const v of lieux.vues) for (const s of ['', '-parts', '-loin', '-devant']) mettre(v.id + s + '.webp', lire('manoir', 'scenes/salon', v.id + s + '.webp'));
donnees['raccord/salon-atre.png'] = uri('image/png', readFileSync(join(ici, 'salon-atre.png')));

const js = ['manoir/mr-base.js', 'manoir/mr-tas.js', 'manoir/mr-laiton.js', 'manoir/mr-sablier.js', 'manoir/mr-couche.js', 'manoir/mr-decor.js', 'manoir/mr-vivant.js', 'manoir/mr-manoir.js',
  'son/sortie.js', 'feu/feu-spectre.js', 'feu/feu-glsl.js', 'feu/feu-son.js', 'feu/feu-images.js', 'feu/feu-images2.js', 'feu/feu-moteur.js', 'feu/feu-objets.js',
  'raccord/rc-vue.js', 'raccord/rc-vie.js', 'raccord/salon-feu.js', ...(remarques ? ['remarques/remarques.js'] : [])];
const css = ['manoir/manoir.css', 'raccord/salon-feu.css', ...(remarques ? ['remarques/remarques.css'] : [])];
const script = (t) => `<script>\n${t.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
const depart = `SALONFEU.ouvrir(document.getElementById('manoir'), { vue: (new URLSearchParams(location.search)).get('vue') || 'foyer' })
  .then(() => { window.MANOIR_PRET = true; })
  .catch((e) => { console.error(e); const s = document.querySelector('.mr-voile span'); if (s) s.textContent = 'Le salon n’a pas pu s’ouvrir : ' + e.message; });` + (remarques ? `
REMARQUES.installer({ version: 'salon et feu, preuve 1', ou: () => { const s = MANOIR.etat() || {}, f = (window.SALONFEU || {}).etat || {}; return { lieu: 'Le salon', vue: s.vue, module: 'salon-feu', feu: f.force && +f.force.toFixed(2), cadence: s.cadence && +s.cadence.toFixed(0), palier: f.palier }; },
  capturer: () => { MANOIR.pas(0); return MANOIR.interne().toile; }, pause: (oui) => MANOIR.pause(oui) });` : '');
writeFileSync(sortie, `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#07090c">
<title>Le salon</title>
<style>
${css.map((f) => lire(f).toString()).join('\n')}
</style>
</head>
<body>
<div id="manoir"></div>
${script('window.MR_DONNEES=' + JSON.stringify(donnees) + ';')}${js.map((f) => script(lire(f).toString())).join('')}${script(depart)}</body>
</html>
`);
console.log(sortie, (readFileSync(sortie).length / 1048576).toFixed(1) + ' Mo');

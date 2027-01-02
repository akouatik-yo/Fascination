// briques/raccord — page autonome « la cathédrale et sa rosace » : node construire-rosace.mjs <sortie.html> [--remarques]
// La scène : ../manoir/scenes/cathedrale. Le dessin de départ du vitrail et le masque du poste : rosace-verre.webp, rosace-masque.png.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), briques = join(ici, '..');
const args = process.argv.slice(2), remarques = args.includes('--remarques'); if (remarques) args.splice(args.indexOf('--remarques'), 1);
const sortie = resolve(args[0]), scene = join(briques, 'manoir', 'scenes/cathedrale');
const lire = (...p) => readFileSync(join(briques, ...p));
const uri = (mime, b) => `data:${mime};base64,${b.toString('base64')}`;

const lieux = JSON.parse(readFileSync(join(scene, 'lieux.json'), 'utf8'));
const donnees = {}, mettre = (f, mime, b) => { donnees['scenes/cathedrale/' + f] = uri(mime, b); };
mettre('lieux.json', 'application/json', Buffer.from(JSON.stringify(lieux)));
mettre('env.webp', 'image/webp', readFileSync(join(scene, 'env.webp')));
for (const v of lieux.vues) for (const s of ['', '-parts', '-loin', '-devant']) mettre(v.id + s + '.webp', 'image/webp', readFileSync(join(scene, v.id + s + '.webp')));
const images = { verre: uri('image/webp', lire('raccord', 'rosace-verre.webp')), masque: uri('image/png', lire('raccord', 'rosace-masque.png')) };

const js = ['manoir/mr-base.js', 'manoir/mr-tas.js', 'manoir/mr-laiton.js', 'manoir/mr-sablier.js', 'manoir/mr-couche.js', 'manoir/mr-decor.js', 'manoir/mr-vivant.js', 'manoir/mr-manoir.js',
  'son/sortie.js', 'raccord/rc-son.js', 'raccord/rosace.js', ...(remarques ? ['remarques/remarques.js'] : [])];
const css = ['manoir/manoir.css', 'raccord/rosace.css', ...(remarques ? ['remarques/remarques.css'] : [])];
const script = (t) => `<script>\n${t.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
const depart = `ROSACE.ouvrir(document.getElementById('manoir'), { images: window.RZ_IMAGES, vue: (new URLSearchParams(location.search)).get('vue') || 'verre' })
  .then(() => { window.MANOIR_PRET = true; })
  .catch((e) => { console.error(e); const s = document.querySelector('.mr-voile span'); if (s) s.textContent = 'La cathédrale n’a pas pu s’ouvrir : ' + e.message; });` + (remarques ? `
REMARQUES.installer({ version: 'cathédrale et rosace, preuve 3', ou: () => { const s = MANOIR.etat() || {}, T = ROSACE.etat; return { lieu: 'La cathédrale', vue: s.vue, module: 'rosace', angle: Math.round(T.a * 100) / 100, tourne: T.m > 0, cartes: T.cartes, msCarte: Math.round(T.dernierMs), palier: s.palier, cadence: s.cadence }; },
  capturer: () => { MANOIR.pas(0); return MANOIR.interne().toile; }, pause: (oui) => MANOIR.pause(oui) });` : '');
writeFileSync(sortie, `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#0b0810">
<title>La cathédrale</title>
<style>
${css.map((f) => lire(f).toString()).join('\n')}
</style>
</head>
<body>
<div id="manoir"></div>
${script('window.MR_DONNEES=' + JSON.stringify(donnees) + ';window.RZ_IMAGES=' + JSON.stringify(images) + ';')}${js.map((f) => script(lire(f).toString())).join('')}${script(depart)}</body>
</html>
`);
console.log(sortie, (readFileSync(sortie).length / 1048576).toFixed(1) + ' Mo', lieux.vues.map((v) => v.id).join(' '));

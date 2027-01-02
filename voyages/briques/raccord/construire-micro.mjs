// briques/raccord — page autonome « la verrière et son microscope » :
//   node construire-micro.mjs <sortie.html> [dossier de la scène] [--mesures mesures.json de la vue] [--remarques]
// La scène : ../manoir/scenes/verriere. Les mesures : microscope-vue.json (celles d'une vue refaite le remplacent par --mesures, clef « microscope »).
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url)), briques = join(ici, '..');
const args = process.argv.slice(2), remarques = args.includes('--remarques'); if (remarques) args.splice(args.indexOf('--remarques'), 1);
const im = args.indexOf('--mesures'), fMes = im >= 0 ? resolve(args.splice(im, 2)[1]) : null;
const sortie = resolve(args[0]), scene = args[1] ? resolve(args[1]) : join(briques, 'manoir', 'scenes/verriere');
const lire = (...p) => readFileSync(join(briques, ...p));
const uri = (mime, b) => `data:${mime};base64,${b.toString('base64')}`;
const mesures = JSON.parse(readFileSync(join(ici, 'microscope-vue.json'), 'utf8'));
if (fMes) { const m = JSON.parse(readFileSync(fMes, 'utf8')); mesures.microscope = m.microscope || m; }

const lieux = JSON.parse(readFileSync(join(scene, 'lieux.json'), 'utf8'));
for (const v of lieux.vues) if (v.id === mesures.vue) Object.assign(v, { champ: mesures.champ, arrivee: mesures.arrivee });
const donnees = {}, mettre = (f, mime, b) => { donnees['scenes/verriere/' + f] = uri(mime, b); };
mettre('lieux.json', 'application/json', Buffer.from(JSON.stringify(lieux)));
mettre('env.webp', 'image/webp', readFileSync(join(scene, 'env.webp')));
for (const v of lieux.vues) for (const s of ['', '-parts', '-loin', '-devant']) mettre(v.id + s + '.webp', 'image/webp', readFileSync(join(scene, v.id + s + '.webp')));

// les images du module : seulement celles des six lames
const images = {};
for (const f of ['lames/fond-eau', 'lames/la-oignon', 'lames/la-neurones', 'vivants/vi-paramecie', 'vivants/vi-volvox', 'vivants/vi-tardigrade', 'vivants/vi-rotifere']) images[`images/${f}.webp`] = uri('image/webp', lire('microcosmes', 'images', f + '.webp'));

const js = ['manoir/mr-base.js', 'manoir/mr-tas.js', 'manoir/mr-laiton.js', 'manoir/mr-sablier.js', 'manoir/mr-couche.js', 'manoir/mr-decor.js', 'manoir/mr-vivant.js', 'manoir/mr-manoir.js',
  'echantillon/echantillon.js', 'echantillon/especes.js', 'microcosmes/mc-images.js', 'microcosmes/mc-vivant.js', 'microcosmes/mc-scenes.js', 'microcosmes/mc-glsl.js', 'microcosmes/mc-optique.js', 'paillasse/pc-sujets.js',
  'son/sortie.js', 'raccord/rc-vie.js', 'raccord/rc-son.js', 'raccord/rc-travers.js', 'raccord/microscope.js', ...(remarques ? ['remarques/remarques.js'] : [])];
const css = ['manoir/manoir.css', 'raccord/microscope.css', ...(remarques ? ['remarques/remarques.css'] : [])];
const script = (t) => `<script>\n${t.replace(/<\/script/gi, '<\\/script')}\n</script>\n`;
// ce que pc-sujets attend de la paillasse (pc-base.js), et des images tenues dans la page
const socle = `(() => { const PC = window.PC = window.PC || {}; PC.hasard = (g) => () => { g = (g + 0x6D2B79F5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
PC.souffle = () => new Promise((ok) => setTimeout(ok, 0));
const I = window.MI_IMAGES, M = MCIMAGES, charger = M.charger; M.charger = (url, repli) => { if (M.cache[url]) return M.cache[url]; if (!I[url]) return charger(url, repli);
  return (M.cache[url] = new Promise((ok) => { const i = new Image(); i.onload = async () => { try { i._bm = await createImageBitmap(i); } catch (e) { /* sans travailleur */ } ok(i); }; i.onerror = () => ok(M.repli('clair', 256, 3)); i.src = I[url]; })); }; })();`;
const depart = `MICROSCOPE.ouvrir(document.getElementById('manoir'), { mesures: ${JSON.stringify(mesures)}, vue: (new URLSearchParams(location.search)).get('vue') || 'paillasse' })
  .then(() => { window.MANOIR_PRET = true; })
  .catch((e) => { console.error(e); const s = document.querySelector('.mr-voile span'); if (s) s.textContent = 'La verrière n’a pas pu s’ouvrir : ' + e.message; });` + (remarques ? `
REMARQUES.installer({ version: 'verrière et microscope, preuve 2', ou: () => { const s = MANOIR.etat() || {}, M = window.MICROSCOPE || {}, S = M.S || {}; return { lieu: 'La verrière', vue: s.vue, module: 'microscope', dedans: M.T && M.T.etat, lame: S.lame, objectif: S.obj, cadence: (S.cadence || []).slice(-4), palier: { microscope: S.palier, manoir: s.palier }, msParImage: s.cadence && Math.round(s.cadence) }; },
  capturer: () => { MANOIR.pas(0); return MANOIR.interne().toile; }, pause: (oui) => MANOIR.pause(oui) });` : '');
const pre = (f) => (f === 'paillasse/pc-sujets.js' ? script(socle) : '');
writeFileSync(sortie, `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#07090c">
<title>La grande verrière</title>
<style>
${css.map((f) => lire(f).toString()).join('\n')}
</style>
</head>
<body>
<div id="manoir"></div>
${script('window.MR_DONNEES=' + JSON.stringify(donnees) + ';window.MI_IMAGES=' + JSON.stringify(images) + ';')}${js.map((f) => pre(f) + script(lire(f).toString())).join('')}${script(depart)}</body>
</html>
`);
console.log(sortie, (readFileSync(sortie).length / 1048576).toFixed(1) + ' Mo', lieux.vues.map((v) => v.id).join(' '));

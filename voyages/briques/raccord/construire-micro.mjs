// briques/raccord — page autonome « le microscope de la verrière » :
//   node construire-micro.mjs <sortie.html> <dossier des vues de la verrière> [--mesures fichier.json] [--remarques]
// Le dossier porte <vue>.webp et <vue>-parts.webp (la scène n'est pas encore au dépôt) ; lieux, distances et caches manquants sont faits ici.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
const ici = dirname(fileURLToPath(import.meta.url)), briques = join(ici, '..');
const args = process.argv.slice(2), remarques = args.includes('--remarques'); if (remarques) args.splice(args.indexOf('--remarques'), 1);
const im = args.indexOf('--mesures'), fMes = im >= 0 ? resolve(args.splice(im, 2)[1]) : join(ici, 'microscope-vue.json');
const sortie = resolve(args[0]), vues = resolve(args[1]);
const lire = (...p) => readFileSync(join(briques, ...p));
const uri = (mime, b) => `data:${mime};base64,${b.toString('base64')}`;

// les contours : ceux du fichier de la brique, remplacés par ceux que la vue fournit (même clés, « contours » ou à la racine)
const mesures = JSON.parse(readFileSync(join(ici, 'microscope-vue.json'), 'utf8'));
if (fMes !== join(ici, 'microscope-vue.json')) { const m = JSON.parse(readFileSync(fMes, 'utf8')); for (const k of ['champ', 'arrivee']) if (m[k] != null) mesures[k] = m[k]; const c = m.contours || m; for (const k of Object.keys(mesures.contours)) if (c[k]) mesures.contours[k] = c[k]; }

// une petite image unie (PNG), pour les distances et les caches que la scène n'a pas encore
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const o of b) c = table[(c ^ o) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const bloc = (nom, d) => { const t = Buffer.concat([Buffer.from(nom), d]), l = Buffer.alloc(4), s = Buffer.alloc(4); l.writeUInt32BE(d.length); s.writeUInt32BE(crc(t)); return Buffer.concat([l, t, s]); };
const unie = (rvb, n = 8) => { const h = Buffer.alloc(13); h.writeUInt32BE(n, 0); h.writeUInt32BE(n, 4); h[8] = 8; h[9] = 2; const ligne = Buffer.from([0, ...Array(n).fill(rvb).flat()]); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', h), bloc('IDAT', deflateSync(Buffer.concat(Array(n).fill(ligne)))), bloc('IEND', Buffer.alloc(0))]); };
const q = Math.round(4095 * Math.sqrt(1 / 8)), LOIN = unie([q >> 4, (q & 15) * 16, 0]), NOIR = unie([0, 0, 0]);   // distance : 4 m partout

// la scène : les vues de blender/verriere.py, dans le repère de l'appareil (x, z, −y)
const app = (x, y, z) => [x, z, -y];
const V = [['paillasse', [-0.5, -7.75, 2.3], 278, 1, 48, 'Le laboratoire'], ['usage-microscope', [-3.715, -9.117, 1.298], 275.7, -5.4, mesures.champ, 'Se pencher sur le microscope'], ['arche', [-1.55, -2.9, 1.62], 62, 23, 48, 'Là où le plafond s’arrête']];
const lieux = {
  vues: V.filter(([id]) => existsSync(join(vues, id + '.webp'))).map(([id, p, az, el, champ, nom]) => ({ id, nom, pos: app(...p), az, el, champ, ...(id === mesures.vue ? { arrivee: mesures.arrivee } : {}) })),
  flammes: [], touches: [],
  cercles: [{ vers: 'usage-microscope', de: ['paillasse', 'arche'], pos: app(-3.5, -9.2, 0.03) }, { vers: 'paillasse', de: ['usage-microscope', 'arche'], pos: app(-2.3, -6.4, 0.03) }, { vers: 'arche', de: ['paillasse'], pos: app(-1.5, -2.9, 0.03) }],
};
const donnees = {}, mettre = (f, mime, b) => { donnees['scenes/verriere/' + f] = uri(mime, b); };
mettre('lieux.json', 'application/json', Buffer.from(JSON.stringify(lieux)));
for (const v of lieux.vues) {
  for (const s of ['', '-parts']) mettre(v.id + s + '.webp', 'image/webp', readFileSync(join(vues, v.id + s + '.webp')));
  for (const [s, defaut] of [['-loin', LOIN], ['-devant', NOIR]]) { const f = join(vues, v.id + s + '.webp'); mettre(v.id + s + '.webp', existsSync(f) ? 'image/webp' : 'image/png', existsSync(f) ? readFileSync(f) : defaut); }
}
const env = join(vues, 'env.webp'); mettre('env.webp', existsSync(env) ? 'image/webp' : 'image/png', existsSync(env) ? readFileSync(env) : unie([40, 30, 24]));

// les images du module : seulement celles des six lames
const images = {};
for (const f of ['lames/fond-eau', 'lames/la-oignon', 'lames/la-neurones', 'vivants/vi-paramecie', 'vivants/vi-volvox', 'vivants/vi-tardigrade', 'vivants/vi-rotifere']) images[`images/${f}.webp`] = uri('image/webp', lire('microcosmes', 'images', f + '.webp'));

const js = ['manoir/mr-base.js', 'manoir/mr-tas.js', 'manoir/mr-laiton.js', 'manoir/mr-sablier.js', 'manoir/mr-couche.js', 'manoir/mr-decor.js', 'manoir/mr-vivant.js', 'manoir/mr-manoir.js',
  'echantillon/echantillon.js', 'echantillon/especes.js', 'microcosmes/mc-images.js', 'microcosmes/mc-vivant.js', 'microcosmes/mc-scenes.js', 'microcosmes/mc-glsl.js', 'microcosmes/mc-optique.js', 'paillasse/pc-sujets.js',
  'raccord/rc-vie.js', 'raccord/rc-travers.js', 'raccord/microscope.js', ...(remarques ? ['remarques/remarques.js'] : [])];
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
REMARQUES.installer({ version: 'verrière et microscope, preuve 1', ou: () => { const s = MANOIR.etat() || {}, M = window.MICROSCOPE || {}, S = M.S || {}; return { lieu: 'La verrière', vue: s.vue, module: 'microscope', dedans: M.T && M.T.etat, lame: S.lame, objectif: S.obj, cadence: (S.cadence || []).slice(-4), palier: { microscope: S.palier, manoir: s.palier }, msParImage: s.cadence && Math.round(s.cadence) }; },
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

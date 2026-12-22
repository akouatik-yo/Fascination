/* L'Aquarium des lois minuscules · cuit les vignettes des départs préparés du carnet : images/<banc>-<départ>.webp (300 × 225).
   node voyages/briques/lois/vignettes.mjs [départ…]        (ex. menagerie/raie ; sans argument : tous)
   Chaque image sort du banc lui-même, hors de l'interface, cadrée ici. À relancer quand un départ ou une matière change,
   puis relancer construire.mjs (il refuse une vignette absente). */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }

const ICI = path.dirname(new URL(import.meta.url).pathname);
const DOSSIER = path.join(ICI, 'images');
fs.mkdirSync(DOSSIER, { recursive: true });
const voulus = process.argv.slice(2);

/* cadrage de chaque départ : gens = générations avant la photo ; l, h = écran simulé (plus petit = plus près) ;
   etres = les êtres occupent cette part du cadre (ménagerie) ; coupe = [x, y, largeur] en parts de l'écran simulé */
const CADRES = {
  'menagerie/raie': { gens: 24, etres: 0.82 }, 'menagerie/cuve': { gens: 30, etres: 1.04 }, 'menagerie/rencontre': { gens: 30, etres: 0.96 },
  'menagerie/orbium': { gens: 24, etres: 0.5 }, 'menagerie/anneau': { gens: 20, etres: 0.72 }, 'menagerie/roue': { gens: 20, etres: 0.72 },
  'destins/papillon': { gens: 34, l: 400, h: 300 }, 'destins/guerit': { gens: 25, l: 400, h: 300 }, 'destins/raie': { gens: 46, l: 400, h: 300 },
  'jardin/archipels': { gens: 12, l: 360, h: 270 }, 'jardin/constellation': { gens: 9, l: 360, h: 270 }, 'jardin/ballet': { gens: 48, l: 360, h: 270 },
  'jardin/migration': { gens: 16, l: 360, h: 270 }, 'jardin/cathedrale': { gens: 120, l: 360, h: 270 }, 'jardin/flottes': { gens: 14, l: 270, h: 202 },
  'jardin/canon': { gens: 135, l: 400, h: 300, coupe: [0, 0.07, 0.76] }, 'jardin/porte-non': { gens: 190, l: 420, h: 315, coupe: [0.14, 0, 0.72] },
  'damier/ville': { gens: 24, l: 360, h: 270 }, 'damier/add': { gens: 150, l: 700, h: 525, coupe: [0, 0.29, 0.47] }, 'damier/carrousel': { gens: 30, l: 480, h: 360 }, 'damier/xou': { gens: 24, l: 420, h: 315, coupe: [0.1, 0, 0.8] }
};

const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.error('erreur', e.message));
await p.goto('file://' + path.join(ICI, 'index.html'));
await p.waitForTimeout(2500);
const departs = await p.evaluate(() => { window.__lo.app.endormir(true); return window.LO.carnet.DEPARTS.map(([b, d]) => b + '/' + d); });
await p.addStyleTag({ content: '.ecrin, .lo-destins-voile, .lo-avis, #vignette canvas.lo-scene { visibility: hidden !important; }' });
let rates = 0;
for (const cle of departs) {
  if (voulus.length && !voulus.includes(cle)) continue;
  const c = CADRES[cle] || { gens: 20 }, l = c.l || 400, h = c.h || 300, [banc, depart] = cle.split('/');
  try {
    await p.evaluate(async ([banc, depart, c, l, h]) => {
      const N = window.LO.noyau, dodo = (ms) => new Promise((r) => setTimeout(r, ms));
      const hote = document.createElement('div'); hote.id = 'vignette';
      hote.style.cssText = 'position:fixed;left:0;top:0;width:' + l + 'px;height:' + h + 'px;overflow:hidden;z-index:2147483646;background:#02050a';
      document.body.appendChild(hote);
      const inst = window.__lo.app.def(banc).creer(hote, N.creerCtx({ marges: () => ({ haut: 0, bas: 0 }), toast() {} }));
      window.__v = { hote, inst };
      inst.taille(l, h, 2); inst.appliquer(depart); inst.pause(true);
      let t = 10;
      const images = async (n) => { for (let i = 0; i < n; i++) { inst.image((t += 0.1), 0.1); await dodo(30); } };
      await images(4);
      for (let g = 0; g < c.gens; g += 2) { inst.avancer(Math.min(2, c.gens - g)); if (g % 8 === 0) inst.image((t += 0.1), 0.1); }
      await images(12);
      if (c.etres && inst.etres) {
        /* les êtres réels, lus dans le champ : on les cadre tous, centrés */
        const e = inst.etres(), m = inst.moteur, pres = (d, n) => ((d % n) + n + n / 2) % n - n / 2;
        if (e.length) {
          const ref = e.reduce((a, q) => (q.masse > a.masse ? q : a), e[0]);
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (const q of e) { const x = ref.x + pres(q.x - ref.x, m.l), y = ref.y + pres(q.y - ref.y, m.h), r = q.rayon * 1.25; x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
          inst.cadrer({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, zoom: c.etres * Math.min(l / (x1 - x0), h / (y1 - y0)) });
        }
        await images(6);
      }
    }, [banc, depart, c, l, h]);
    await p.waitForTimeout(400);
    const [cx, cy, cl] = c.coupe || [0, 0, 1];
    const png = await p.screenshot({ clip: { x: Math.round(cx * l), y: Math.round(cy * h), width: Math.round(cl * l), height: Math.round(cl * l * 0.75) } });
    const r = await p.evaluate(async (b64) => {
      const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode();
      const c = document.createElement('canvas'); c.width = 300; c.height = 225;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 300, 225);
      /* la meilleure qualité qui tient dans 8 Ko ; au besoin on adoucit le grain */
      let u = '', q = 0.92;
      for (; q >= 0.3; q -= 0.04) { u = c.toDataURL('image/webp', q); if ((u.length - 23) * 0.75 <= 8150) break; }
      if ((u.length - 23) * 0.75 > 8150) { g.filter = 'blur(0.5px)'; g.drawImage(i, 0, 0, 300, 225); u = c.toDataURL('image/webp', 0.4); }
      const d = g.getImageData(0, 0, 300, 225).data; let clairs = 0;
      for (let k = 0; k < d.length; k += 4) if (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2] > 70) clairs++;
      return { u, q: Math.max(0.3, q), clairs: clairs / (d.length / 4) };
    }, png.toString('base64'));
    const octets = Buffer.from(r.u.split(',')[1], 'base64');
    fs.writeFileSync(path.join(DOSSIER, banc + '-' + depart + '.webp'), octets);
    console.log(cle.padEnd(22), (octets.length / 1024).toFixed(1) + ' Ko', 'q ' + r.q.toFixed(2), 'clairs ' + (100 * r.clairs).toFixed(1) + ' %');
    if (r.clairs < 0.004) { rates++; console.log('  presque noire : à recadrer'); }
  } catch (e) { rates++; console.log(cle, 'RATE', e.message.split('\n')[0]); }
  await p.evaluate(() => { const v = window.__v; if (v) { try { v.inst.detruire(); } catch (e) { /* */ } v.hote.remove(); window.__v = null; } });
}
await b.close();
process.exit(rates ? 1 : 0);

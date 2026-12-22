/* Cuit les vignettes des départs de l'archipel (images/arch-<id>.webp) à partir du calcul lui-même.
   node voyages/briques/iles/vignettes-archipel.mjs */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); }
catch { pw = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'); }
const ICI = path.dirname(new URL(import.meta.url).pathname);
fs.mkdirSync(path.join(ICI, 'images'), { recursive: true });
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 480, height: 360 }, deviceScaleFactor: 1 });
p.on('pageerror', (e) => console.log('ERREUR', e.message));
await p.goto('file://' + path.join(ICI, 'banc-archipel.html'));
await p.waitForTimeout(1500);
for (const id of ['chaine', 'immobile', 'coude', 'retour', 'caprices', 'engloutis']) {
  const url = await p.evaluate(async (id) => {
    const i = window.__il.instance;
    i.appliquer(id); i.pause(true);
    const m = i.modele, s = m.sommets().filter((v) => v.V > (id === 'engloutis' ? 1500 : 6000));
    /* chacune est cadrée sur ce qui la distingue : la chaîne entière, l'île unique, le pli, l'endroit repassé */
    let pts = s.map((v) => [v.sx + m.dx, v.sz + m.dz]).concat([[0, 0]]);
    let marge = 45;
    if (id === 'immobile') { pts = [[0, 0]]; marge = 135; }
    if (id === 'retour') { pts = [[0, 0], ...m.trace.filter((q) => q[2] > 3.4).map((q) => [q[0] + m.dx, q[1] + m.dz])]; marge = 55; }
    const xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    const x0 = Math.min(...xs) - marge, x1 = Math.max(...xs) + marge, z0 = Math.min(...zs) - marge, z1 = Math.max(...zs) + marge;
    const vue = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, e: Math.max((x1 - x0) / 480, (z1 - z0) / 360), libre: true };
    i.restaurer({ vue });
    const c = await i.photo(480);
    const d = document.createElement('canvas'); d.width = 320; d.height = 240;
    const g = d.getContext('2d'); g.drawImage(c, 0, 0, 320, 240);
    /* le voyage de la plaque, tracé gros : c'est lui qu'on choisit */
    const P = (x, z) => [160 + (x - vue.x) / vue.e * 2 / 3, 120 + (z - vue.z) / vue.e * 2 / 3];
    g.lineCap = 'round'; g.lineJoin = 'round';
    const tracer = (liste, couleur, dec) => {
      if (liste.length < 2) return;
      const pts2 = liste.map((q) => { const a = P(q[0] + m.dx, q[1] + m.dz); return [a[0] + dec, a[1]]; });
      for (const [w, col] of [[7, 'rgba(5,10,18,.75)'], [3.5, couleur]]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); pts2.forEach((a, k) => k ? g.lineTo(...a) : g.moveTo(...a)); g.stroke(); }
      /* une flèche vers les plus vieilles îles */
      const a = pts2[Math.floor(pts2.length * 0.45)], b2 = pts2[Math.floor(pts2.length * 0.45) - 4] || pts2[pts2.length - 1];
      const dx = b2[0] - a[0], dy = b2[1] - a[1], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
      g.fillStyle = couleur; g.beginPath(); g.moveTo(a[0] + ux * 13, a[1] + uy * 13); g.lineTo(a[0] - uy * 8, a[1] + ux * 8); g.lineTo(a[0] + uy * 8, a[1] - ux * 8); g.fill();
    };
    const jr = i.histoire.journal, chemin = m.trace.slice().reverse();
    if (id === 'retour') { const t = jr[1][0] * 0.02; tracer(chemin.filter((q) => q[2] <= t), '#ffb062', -7); tracer(chemin.filter((q) => q[2] >= t), '#7fe3ff', 7); }
    else if (id !== 'immobile') tracer(chemin, id === 'engloutis' ? '#7fe3ff' : '#ffb062', 0);
    if (id === 'engloutis') for (const v of s.filter((v) => v.sommet < 150)) { const a = P(v.sx + m.dx, v.sz + m.dz); g.strokeStyle = '#bdeeff'; g.lineWidth = 2; g.setLineDash([3, 3]); g.beginPath(); g.arc(a[0], a[1], 13, 0, 7); g.stroke(); g.setLineDash([]); }
    /* la source capricieuse : une pastille par volcan, grosse comme ce qu'il a reçu */
    if (id === 'caprices') for (const v of s) { const a = P(v.sx + m.dx, v.sz + m.dz); g.fillStyle = 'rgba(255,208,140,.9)'; g.strokeStyle = 'rgba(5,10,18,.8)'; g.lineWidth = 2; g.beginPath(); g.arc(a[0], a[1], 2 + 15 * Math.pow(v.V / 130000, 0.8), 0, 7); g.fill(); g.stroke(); }
    const h = P(0, 0); g.strokeStyle = '#ffd7a8'; g.lineWidth = 3; g.beginPath(); g.arc(h[0], h[1], id === 'immobile' ? 20 : 11, 0, 7); g.stroke();
    return d.toDataURL('image/webp', 0.84);
  }, id);
  fs.writeFileSync(path.join(ICI, 'images', 'arch-' + id + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
  console.log('images/arch-' + id + '.webp');
}
await b.close();

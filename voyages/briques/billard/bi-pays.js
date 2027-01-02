/* Le billard retourné · le pays des billes, sans DOM : dunes, pont, tour en spirale, gouttière, tremplin, trous. */
(function (r) {
  'use strict';
  const BI = r.BI || require('./bi-physique.js');
  const R = .035;
  const D = BI.decor = {
    dunes: [[-.86, -.36, .065, .13], [-.62, .36, .055, .13], [-.08, -.45, .045, .11], [1.16, .36, .06, .12], [-1.18, .02, .03, .1]],
    gouttiere: [[-.6, -.2], [-.35, -.36], [-.02, -.28], [.28, -.42], [.55, -.46]],
    pont: { x0: -.02, x1: .82, z: .2, l: .085, h: .085 },
    tremplin: { x0: -1.08, x1: -.82, z: .48, l: .08, h: .055 },
    tour: { x: 1.02, z: -.3, r: .15, sortie: [.72, -.08], h: .32 },
    trous: [[-.52, .5, 'nid'], [.46, -.14, 'puits'], [1.22, .12, 'arrivee'], [-.26, .52, 'douve']],
    drapeaux: [[-.18, -.31, 'la gouttière'], [.4, .2, 'le pont'], [.84, -.3, 'la tour'], [-.62, .48, 'le tremplin'], [1.22, .12, 'l’arrivée']]
  };
  const dseg = (x, z, a, b) => { const ex = b[0] - a[0], ez = b[1] - a[1]; let t = ((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); };
  const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const h = BI.hauteur = (x, z) => {
    let y = 0;
    for (const [a, b, H, s] of D.dunes) y += H * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (s * s));
    let d = 9; for (let i = 1; i < D.gouttiere.length; i++) d = Math.min(d, dseg(x, z, D.gouttiere[i - 1], D.gouttiere[i])); y -= .022 * Math.exp(-((d / .045) ** 2));
    const p = D.pont; if (x > p.x0 && x < p.x1 && Math.abs(z - p.z) < p.l) y = p.h * lisse(p.x0, p.x0 + .28, x) * (1 - lisse(p.x1 - .28, p.x1, x));
    const t = D.tremplin; if (x > t.x0 && x < t.x1 && Math.abs(z - t.z) < t.l) y = t.h * ((x - t.x0) / (t.x1 - t.x0)) ** 2;
    return y;
  };
  BI.relief = (x, z) => { const e = .006, y = h(x, z); return { h: y, gx: Math.max(-.6, Math.min(.6, (h(x + e, z) - h(x - e, z)) / (2 * e))), gz: Math.max(-.6, Math.min(.6, (h(x, z + e) - h(x, z - e)) / (2 * e))) }; };
  BI.bille = (id, x, z, o = {}) => BI.boule(id, 'bille', x, z, Object.assign({ r: R, m: .6, e: .7 }, o));
  BI.pays = () => {
    const S = [], seg = (ax, az, bx, bz, o = {}) => S.push(Object.assign({ ax, az, bx, bz, e: .68 }, o));
    const lx = 1.4, lz = .7;
    seg(-lx, -lz, lx, -lz, { nx: 0, nz: 1, dos: true }); seg(-lx, lz, lx, lz, { nx: 0, nz: -1, dos: true }); seg(-lx, -lz, -lx, lz, { nx: 1, nz: 0, dos: true }); seg(lx, -lz, lx, lz, { nx: -1, nz: 0, dos: true });
    const p = D.pont; for (const s of [-1, 1]) seg(p.x0 + .1, p.z + s * p.l, p.x1 - .1, p.z + s * p.l, { bord: 'pont' });
    const t = D.tremplin; for (const s of [-1, 1]) seg(t.x0 + .04, t.z + s * t.l, t.x1, t.z + s * t.l, { bord: 'tremplin' }); seg(t.x1 + .002, t.z - t.l, t.x1 + .002, t.z + t.l, { bord: 'saut', e: .4, sol: t.h });
    const T = D.tour, porte = Math.PI, n = 14; for (let i = 0; i < n; i++) { const a = porte + .55 + i * (Math.PI * 2 - 1.1) / n, b = a + (Math.PI * 2 - 1.1) / n; seg(T.x + Math.cos(a) * T.r, T.z + Math.sin(a) * T.r, T.x + Math.cos(b) * T.r, T.z + Math.sin(b) * T.r, { bord: 'tour' }); }
    const trous = D.trous.map(([x, z, nom], i) => ({ x, z, r: .045, vmax: 1.3, nom, n: i, h: h(x, z) }));
    trous.push({ x: T.x - T.r * .45, z: T.z, r: .07, nom: 'tour', tour: true });
    /* le mur du tremplin ne gêne que les billes posées devant lui, pas celles qui s'envolent */
    return { boules: [], segments: S.filter((s) => s.bord !== 'saut'), trous, zones: [], ev: [], t: 0, relief: BI.relief, lx: lx + .01, lz: lz + .01, reste: 0 };
  };
  if (typeof module !== 'undefined') module.exports = BI;
})(typeof window !== 'undefined' ? window : globalThis);

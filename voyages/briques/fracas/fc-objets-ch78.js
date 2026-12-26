/* Fracas · les objets des chapitres 7 (le grenier) et 8 (le théâtre). Mêmes outils et même encre que fc-objets.js ; tout tient dans la boîte l × h × p. */
(function (R) {
'use strict';
const FC = R.FC = R.FC || {}, T = R.THREE; if (!T || !FC.outilsModele) return;
const { G, M, g, E, piv, nu, D, ENCRE } = FC.outilsModele, PI = Math.PI, hz = FC.hasardRendu(47);
const lis = (c, b) => E(c, 'lisse', { brillance: b == null ? 0.8 : b }), bois = (c) => E(c || '#b5713a', 'bois'), pap = (c) => E(c, 'papier', { brillance: 0.3 }), met = (c) => E(c || '#5a5a70', 'metal', { brillance: 0.8 }), tis = (c) => E(c, 'tissu', { brillance: 0.25 }), or = () => met('#f2bb3a');
const bo = (l, h, p, c, x, y, z, rz, r) => M(G.boite(l, h, p, r == null ? Math.min(0.035, Math.min(l, h, p) * 0.3) : r), c, [x || 0, y || 0, z || 0], rz ? [0, 0, rz] : null);
const cy = (r, h, c, x, y, z, rot, r2) => M(G.cylindre(r, h, 18, Math.min(0.012, r * 0.3), r2), c, [x || 0, y || 0, z || 0], rot || null);
const bl = (rx, ry, rz, c, x, y, z, s) => M(G.boule(rx, ry, rz, s || 16), c, [x || 0, y || 0, z || 0]);
const tu = (pts, r, c, n) => M(G.tube(pts, r, n || 16, 8), c);
const to = (prof, c, x, y, z) => M(G.tour(prof, 30, 0.015), c, [x || 0, y || 0, z || 0]);
const etoile = (r, c, x, y, z, ep) => nu(M(G.plaque(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 2 * PI + PI / 2, q = i % 2 ? r * 0.42 : r; return [Math.cos(a) * q, Math.sin(a) * q]; }), ep || 0.012, 0), c, [x, y, z]));

/* ───────── le grenier ───────── */
/* la traînée de poudre : un ruban de grains noirs, avec quelques grains dorés qui disent « allume-moi » */
D('traine', (t) => {
  const [l, h, p] = t, o = [bo(l * 1.02, h * 0.3, p * 0.5, E('#2c2832', 'pierre'), 0, -h * 0.4, 0, 0, h * 0.14)];
  for (let i = 0; i < 16; i++) { const r = 0.028 + hz() * 0.035; o.push(bl(r, r * 0.75, r, E(['#1f1b26', '#35303e', '#4a4452'][i % 3], 'pierre'), -l / 2 + l * (i + 0.5) / 16 + (hz() - 0.5) * 0.03, -h * 0.25 + hz() * 0.015, (hz() - 0.5) * p * 0.55, 8)); }
  for (let i = 0; i < 3; i++) o.push(nu(bl(0.014, 0.014, 0.014, E('#ffb62e', 'lumineux'), (hz() - 0.5) * l * 0.9, h * 0.15, (hz() - 0.5) * p * 0.4, 6)));
  return g(o);
});
D('tonnelet', (t) => {
  const [l, h] = t, r = l / 2, o = [to([[0, -h / 2], [r * 0.8, -h / 2], [r, -h * 0.16, 'rond'], [r, h * 0.16, 'rond'], [r * 0.8, h / 2], [0, h / 2]], bois('#8a4f2a'))];
  for (const y of [-0.36, -0.2, 0.2, 0.36]) o.push(M(G.tore(r * (Math.abs(y) > 0.3 ? 0.9 : 0.99), 0.022, 8, 32), met('#3b3848'), [0, y * h, 0], [PI / 2, 0, 0]));
  o.push(bo(l * 0.7, h * 0.3, 0.04, pap('#f6e8c2'), 0, 0, r * 0.99));
  o.push(nu(bl(0.07, 0.065, 0.015, lis(ENCRE, 0.1), 0, h * 0.02, r + 0.035)), nu(bo(0.07, 0.04, 0.02, lis(ENCRE, 0.1), 0, -h * 0.05, r + 0.032)));
  for (const q of [-1, 1]) o.push(nu(bl(0.017, 0.022, 0.008, lis('#f6e8c2', 0.2), q * 0.026, h * 0.025, r + 0.052)), nu(bo(0.17, 0.018, 0.012, lis(ENCRE, 0.1), 0, -h * 0.095, r + 0.028, q * 0.35, 0.004)));
  o.push(tu([[0, h * 0.5, 0], [0.05, h * 0.6, 0.02], [0.14, h * 0.58, 0.06]], 0.018, tis('#e0c090')), bl(0.035, 0.035, 0.035, E('#c8342c', 'tissu'), 0.14, h * 0.58, 0.06, 8));
  return g(o);
});
D('buste', (t) => {
  const [l, h] = t, pl = E('#f1ead9', 'pierre'), pl2 = E('#d9d0bd', 'pierre'), o = [bo(l * 0.8, h * 0.1, l * 0.66, pl2, 0, -h * 0.45, 0), bo(l * 0.56, h * 0.12, l * 0.5, pl, 0, -h * 0.34, 0), bl(l * 0.5, h * 0.17, l * 0.34, pl, 0, -h * 0.14, 0, 20), cy(l * 0.15, h * 0.14, pl, 0, h * 0.04, 0), bl(l * 0.28, h * 0.2, l * 0.28, pl, 0, h * 0.22, 0.01, 22)];
  for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; o.push(bl(l * 0.085, l * 0.085, l * 0.085, pl2, Math.cos(a) * l * 0.25, h * 0.35 + Math.sin(a * 3) * 0.012, Math.sin(a) * l * 0.25, 10)); }
  for (const q of [-1, 1]) o.push(nu(bl(0.026, 0.012, 0.008, lis('#8a8272', 0.2), q * l * 0.1, h * 0.24, l * 0.285, 8)), bl(l * 0.1, l * 0.045, l * 0.05, pl2, q * l * 0.08, h * 0.14, l * 0.27, 10));
  o.push(bl(l * 0.05, h * 0.05, l * 0.07, pl, 0, h * 0.19, l * 0.3, 8), etoile(0.06, or(), 0, -h * 0.12, l * 0.345, 0.02));
  return g(o);
});
D('comtoise', (t) => {
  const [l, h, p] = t, ac = bois('#8a4526'), cl = bois('#b0663a'), o = [bo(l, h * 0.16, p, ac, 0, -h * 0.42, 0), bo(l * 0.7, h * 0.5, p * 0.8, cl, 0, -h * 0.09, -p * 0.05), bo(l * 0.92, h * 0.28, p * 0.92, ac, 0, h * 0.3, -p * 0.02), bo(l * 1.04, h * 0.04, p, ac, 0, h * 0.45, 0)];
  o.push(M(G.cylindre(l * 0.52, p * 0.7, 24, 0.02), cl, [0, h * 0.455, -p * 0.05], [PI / 2, 0, 0], [1, 1, 0.42]), bl(0.07, 0.085, 0.07, or(), 0, h * 0.5, 0));
  o.push(cy(l * 0.34, 0.03, or(), 0, h * 0.3, p * 0.45, [PI / 2, 0, 0]), cy(l * 0.29, 0.03, pap('#fff6e0'), 0, h * 0.3, p * 0.47, [PI / 2, 0, 0]));
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; o.push(nu(bl(0.015, 0.015, 0.008, lis(ENCRE, 0.1), Math.cos(a) * l * 0.23, h * 0.3 + Math.sin(a) * l * 0.23, p * 0.49, 6))); }
  o.push(nu(bo(0.022, l * 0.2, 0.012, lis(ENCRE, 0.1), 0, h * 0.3 + l * 0.09, p * 0.5)), nu(bo(0.026, l * 0.14, 0.012, lis(ENCRE, 0.1), l * 0.045, h * 0.3 + l * 0.04, p * 0.505, -0.85)));
  o.push(bo(l * 0.44, h * 0.34, 0.02, E('#2a1c22', 'bois'), 0, -h * 0.09, p * 0.355));
  o.push(piv('balancier', [0, h * 0.08, p * 0.39], [bo(0.02, h * 0.25, 0.012, or(), 0, -h * 0.125, 0), cy(l * 0.12, 0.035, or(), 0, -h * 0.26, 0.01, [PI / 2, 0, 0])]));
  for (const q of [-1, 1]) o.push(cy(0.04, h * 0.26, or(), q * l * 0.41, h * 0.3, p * 0.42), bo(l * 0.16, h * 0.06, p * 1.02, ac, q * l * 0.44, -h * 0.47, 0));
  return g(o);
});
D('gong', (t) => {
  const [l, h, p] = t, r = l / 2, br = E('#d99a2e', 'metal', { brillance: 1 }), o = [cy(r, p * 0.5, br, 0, 0, 0, [PI / 2, 0, 0]), M(G.tore(r * 0.94, 0.04, 10, 36), bois('#8a4526')), M(G.tore(r * 0.56, 0.018, 8, 30), or(), [0, 0, p * 0.3]), bl(r * 0.24, r * 0.24, p * 0.4, or(), 0, 0, p * 0.26)];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * PI + PI / 4; o.push(bl(0.022, 0.022, 0.014, or(), Math.cos(a) * r * 0.76, Math.sin(a) * r * 0.76, s * p * 0.3, 8)); }
  return g(o);
});
D('malle', (t) => {
  const [l, h, p] = t, cuir = E('#8d3f34', 'peau', { brillance: 0.35 }), band = E('#e2b25a', 'tissu'), coin = or(), yj = h * 0.2, hc = h / 2 - yj, o = [bo(l, yj + h / 2, p, cuir, 0, (yj - h / 2) / 2, 0, 0, 0.06)];
  for (const x of [-0.3, 0.3]) o.push(bo(l * 0.07, yj + h / 2, p * 1.015, band, x * l, (yj - h / 2) / 2, 0, 0, 0.008));
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.push(bo(0.13, 0.13, 0.13, coin, x * (l / 2 - 0.045), -h / 2 + 0.065, z * (p / 2 - 0.045), 0, 0.045));
  o.push(bo(0.22, 0.2, 0.05, coin, 0, yj - 0.11, p / 2), nu(bl(0.028, 0.028, 0.012, lis(ENCRE, 0.1), 0, yj - 0.09, p / 2 + 0.03, 8)), nu(bo(0.022, 0.06, 0.012, lis(ENCRE, 0.1), 0, yj - 0.13, p / 2 + 0.028)));
  for (const [x, y, c, a] of [[-0.14, -0.14, '#35b8e0', 0.2], [0.16, -0.27, '#ffd21e', -0.25], [0.42, -0.05, '#8be04a', 0.1]]) o.push(bo(l * 0.13, h * 0.16, 0.012, pap(c), x * l, y * h, p / 2 + 0.006, a), etoile(h * 0.045, lis('#ffffff', 0.3), x * l, y * h, p / 2 + 0.02));
  const cv = [bo(l * 1.02, hc * 0.72, p * 1.02, cuir, 0, hc * 0.36, p / 2, 0, hc * 0.3), bo(l * 0.9, hc * 0.3, p * 0.88, cuir, 0, hc * 0.82, p / 2, 0, hc * 0.14)];
  for (const x of [-0.3, 0.3]) cv.push(bo(l * 0.072, hc * 0.76, p * 1.035, band, x * l, hc * 0.37, p / 2, 0, 0.008));
  cv.push(M(G.tube([[-0.14, hc, p / 2], [-0.08, hc + 0.09, p / 2], [0.08, hc + 0.09, p / 2], [0.14, hc, p / 2]], 0.028, 14, 8), tis('#5a2c24')));
  o.push(piv('couvercle', [0, yj, -p / 2], cv));
  return g(o);
});
D('boite-chapeaux', (t) => {
  const [l, h] = t, r = l / 2, i = (hz() * 4) | 0, c = ['#e8648c', '#4fb8d8', '#8cc85a', '#c48ae0'][i], o = [cy(r * 0.95, h * 0.76, pap(c), 0, -h * 0.12, 0), cy(r, h * 0.25, pap(c), 0, h * 0.37, 0), cy(r * 1.008, h * 0.06, pap('#fff6e6'), 0, h * 0.25, 0)];
  for (let k = 0; k < 14; k++) { const a = k / 14 * 2 * PI; o.push(nu(M(G.boite(0.05, h * 0.66, 0.012, 0.003), pap('#fff6e6'), [Math.sin(a) * r * 0.955, -h * 0.13, Math.cos(a) * r * 0.955], [0, a, 0]))); }
  o.push(bo(r * 1.75, 0.012, 0.07, tis('#f2bb3a'), 0, h * 0.5, 0), bo(0.07, 0.012, r * 1.75, tis('#f2bb3a'), 0, h * 0.502, 0));
  for (const q of [-1, 1]) o.push(M(G.tore(0.065, 0.022, 8, 18), tis('#f2bb3a'), [q * 0.06, h * 0.545, 0], [PI / 2.3, q * 0.5, 0]));
  return g(o);
});
D('cheval-bascule', (t) => {
  const [l, h, p] = t, c = lis('#f3e9d6', 0.5), cr = tis('#c8342c'), o = [];
  for (const z of [-0.36, 0.36]) o.push(tu([[-l * 0.5, -h * 0.34, z * p], [-l * 0.25, -h * 0.47, z * p], [0, -h * 0.5, z * p], [l * 0.25, -h * 0.47, z * p], [l * 0.5, -h * 0.34, z * p]], 0.035, lis('#e0302c'), 22));
  for (const x of [-0.24, 0.2]) for (const z of [-0.2, 0.2]) o.push(tu([[x * l, -h * 0.03, z * p], [x * l * 1.35, -h * 0.45, z * p * 1.6]], 0.052, c, 6));
  o.push(bl(l * 0.3, h * 0.17, p * 0.36, c, -l * 0.02, h * 0.02, 0, 22), tu([[l * 0.16, h * 0.05, 0], [l * 0.28, h * 0.25, 0], [l * 0.31, h * 0.37, 0]], 0.1, c, 12), bl(l * 0.16, h * 0.1, p * 0.22, c, l * 0.36, h * 0.37, 0, 18), bl(l * 0.09, h * 0.07, p * 0.18, lis('#e8c8b0', 0.3), l * 0.46, h * 0.33, 0));
  for (const z of [-0.14, 0.14]) o.push(M(G.cylindre(0.042, h * 0.11, 10, 0.006, 0.004), c, [l * 0.3, h * 0.48, z * p], [z * 1.4, 0, 0]), nu(bl(0.028, 0.034, 0.014, lis(ENCRE, 1), l * 0.39, h * 0.4, z * p * 1.55, 8)));
  for (let i = 0; i < 7; i++) o.push(bl(0.055, 0.07, 0.05, tis('#7a4a2a'), l * (0.29 - i * 0.022), h * (0.46 - i * 0.055), 0, 8));
  for (let i = 0; i < 4; i++) o.push(tu([[-l * 0.3, h * 0.08, 0], [-l * 0.4, h * 0.03, (i - 1.5) * 0.04], [-l * 0.45, -h * 0.17 + i * 0.012, (i - 1.5) * 0.07]], 0.02, tis('#7a4a2a'), 10));
  o.push(bl(l * 0.15, h * 0.055, p * 0.38, cr, -l * 0.03, h * 0.17, 0), M(G.tore(p * 0.2, 0.016, 6, 22), tis('#f2bb3a'), [l * 0.39, h * 0.36, 0], [0, PI / 2, 0]));
  return g(o);
});
D('mannequin', (t) => {
  const [l, h] = t, r = l / 2, lin = tis('#d8b98e'), o = [to([[0, -h * 0.04], [r * 0.62, -h * 0.04], [r * 0.5, h * 0.1, 'rond'], [r * 0.86, h * 0.27, 'rond'], [r * 0.7, h * 0.36, 'rond'], [r * 0.2, h * 0.4], [0, h * 0.4]], lin)];
  o.push(cy(0.075, h * 0.06, bois(), 0, h * 0.43, 0), bl(0.085, 0.06, 0.085, or(), 0, h * 0.48, 0), cy(0.035, h * 0.36, bois('#8a5430'), 0, -h * 0.23, 0));
  for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * PI + 0.5; o.push(tu([[0, -h * 0.38, 0], [Math.cos(a) * r * 0.8, -h * 0.48, Math.sin(a) * r * 0.8]], 0.035, bois('#8a5430'), 4)); }
  o.push(tu([[-r * 0.45, h * 0.35, r * 0.35], [-r * 0.55, h * 0.22, r * 0.85], [r * 0.2, h * 0.03, r * 0.66], [r * 0.5, h * 0.14, r * 0.62]], 0.022, lis('#ffd21e', 0.4), 24));
  for (let i = 0; i < 4; i++) o.push(nu(bl(0.02, 0.02, 0.014, lis('#c8342c', 0.8), 0, h * (0.04 + i * 0.075), r * (0.6 + i * 0.075), 8)));
  return g(o);
});
D('valise', (t) => {
  const [l, h, p] = t, i = (hz() * 4) | 0, c = E(['#c8793c', '#4f8a78', '#a8484c', '#5a6aa8'][i], 'peau', { brillance: 0.35 }), band = tis('#f0dca0'), o = [bo(l, h * 0.94, p, c, 0, -h * 0.03, 0, 0, h * 0.22)];
  for (const x of [-0.27, 0.27]) o.push(bo(l * 0.08, h * 0.955, p * 1.012, band, x * l, -h * 0.03, 0, 0, 0.008), nu(bo(l * 0.11, h * 0.14, 0.02, or(), x * l, h * 0.1, p * 0.508)));
  o.push(tu([[-l * 0.11, -h * 0.05, p * 0.5], [-l * 0.06, h * 0.14, p * 0.56], [l * 0.06, h * 0.14, p * 0.56], [l * 0.11, -h * 0.05, p * 0.5]], 0.025, tis('#4a2c24'), 12));
  o.push(bo(l * 0.14, h * 0.4, 0.012, pap('#ffd21e'), (i - 1.5) * l * 0.04 + l * 0.4, -h * 0.18, p * 0.503, 0.25));
  return g(o);
});
D('phono', (t) => {
  const [l, h, p] = t, o = [bo(l * 0.9, h * 0.34, p * 0.9, bois('#9a5530'), 0, -h * 0.33, 0), bo(l * 0.94, h * 0.05, p * 0.94, or(), 0, -h * 0.15, 0), cy(l * 0.36, h * 0.03, lis('#1f1b28', 1), -l * 0.05, -h * 0.11, 0), cy(l * 0.12, h * 0.035, pap('#e0262e'), -l * 0.05, -h * 0.108, 0)];
  o.push(M(G.tour([[0.03, 0], [0.055, h * 0.16, 'rond'], [l * 0.16, h * 0.34, 'rond'], [l * 0.46, h * 0.46], [l * 0.44, h * 0.47], [l * 0.13, h * 0.35], [0.02, 0]], 30, 0.008), E('#f2bb3a', 'metal', { brillance: 1, deuxFaces: true }), [l * 0.18, h * 0.03, -p * 0.08], [0.95, 0, 0.3]));
  o.push(tu([[l * 0.3, -h * 0.13, -p * 0.2], [l * 0.3, h * 0.02, -p * 0.18], [l * 0.18, h * 0.04, -p * 0.08]], 0.035, or(), 10), tu([[l * 0.45, -h * 0.3, 0], [l * 0.55, -h * 0.3, 0], [l * 0.55, -h * 0.4, p * 0.05]], 0.022, met('#5a5a70'), 8), bl(0.04, 0.04, 0.04, bois('#5a2c24'), l * 0.55, -h * 0.4, p * 0.07, 8));
  return g(o);
});

/* ───────── le théâtre (et le cristal, qui sert déjà au grenier) ───────── */
D('cristal', (t) => {
  const [l, h] = t, r = l / 2, v = E('#bfefff', 'lisse', { brillance: 1 }), v2 = E('#7fd2f2', 'lisse', { brillance: 1 }), o = [to([[0, -h / 2], [r * 0.7, -h / 2], [r * 0.66, -h * 0.43], [r * 0.18, -h * 0.36, 'rond'], [r * 0.2, -h * 0.27], [r * 0.85, -h * 0.1, 'rond'], [r * 0.92, h * 0.12, 'rond'], [r * 0.5, h * 0.27, 'rond'], [r * 0.62, h * 0.36], [r * 0.5, h * 0.37], [0, h * 0.37]], v)];
  for (const [y, q] of [[-0.42, 0.66], [0.01, 0.93], [0.34, 0.6]]) o.push(M(G.tore(r * q, 0.02, 8, 30), or(), [0, y * h, 0], [PI / 2, 0, 0]));
  for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; o.push(nu(M(G.plaque([[0, 0.07], [0.028, 0], [0, -0.07], [-0.028, 0]], 0.008, 0), v2, [Math.sin(a) * r * 0.92, h * 0.01, Math.cos(a) * r * 0.92], [0, a, 0]))); }
  o.push(to([[0, h * 0.37], [r * 0.46, h * 0.37], [r * 0.3, h * 0.43, 'rond'], [0, h * 0.45]], v2), bl(r * 0.2, r * 0.24, r * 0.2, v, 0, h * 0.47, 0, 8), nu(bo(0.026, h * 0.2, 0.008, lis('#ffffff', 0), -r * 0.45, h * 0.06, r * 0.82, -0.25, 0.004)));
  return g(o);
});

const velours = () => E('#c02a3c', 'tissu', { brillance: 0.4 });
D('projecteur', (t) => {
  const [l, h] = t, r = l / 2, no = met('#3b3848'), o = [cy(r * 0.75, h * 0.09, no, 0, -h * 0.455, 0), cy(0.04, h * 0.3, no, 0, -h * 0.28, 0)];
  for (const q of [-1, 1]) o.push(bo(0.05, h * 0.42, 0.07, or(), q * r * 0.8, h * 0.02, 0), cy(0.05, 0.05, or(), q * r * 0.9, h * 0.14, 0, [0, 0, PI / 2]));
  o.push(bo(l * 0.85, 0.06, 0.07, or(), 0, -h * 0.17, 0));
  o.push(M(G.cylindre(r * 0.66, l * 0.8, 24, 0.04), no, [0, h * 0.16, -0.02], [PI / 2, 0, 0]), M(G.tore(r * 0.68, 0.035, 10, 30), or(), [0, h * 0.16, l * 0.39]), cy(r * 0.58, 0.03, E('#ffe27a', 'lumineux'), 0, h * 0.16, l * 0.39, [PI / 2, 0, 0]));
  for (const [dx, dy, a] of [[0, 1, 0], [1, 0, PI / 2], [-1, 0, -PI / 2]]) o.push(M(G.boite(r * 0.9, 0.025, r * 0.5, 0.006), no, [dx * r * 0.78, h * 0.16 + dy * r * 0.78, l * 0.48], [0.45 * -dy, 0.45 * dx, a]));
  return g(o);
});
/* le dragon : une grande découpe peinte sur ses deux cales, avec tout ce qu'il faut de dents */
D('dragon', (t) => {
  const [l, h, p] = t, v = pap('#4fae54'), v2 = pap('#2f8a4a'), j = pap('#ffd97a'), o = [];
  for (const x of [-0.3, 0.26]) o.push(bo(l * 0.12, h * 0.07, p * 0.96, bois('#8a5430'), x * l, -h * 0.465, 0));
  const corps = [[-0.5, -0.26], [-0.34, -0.38], [-0.18, -0.43], [0.24, -0.43], [0.36, -0.24], [0.34, 0.02], [0.3, 0.16], [0.5, 0.18], [0.5, 0.27], [0.32, 0.27], [0.5, 0.34], [0.46, 0.43], [0.27, 0.48], [0.13, 0.4], [0.1, 0.16], [-0.04, 0.05], [-0.24, -0.04], [-0.36, -0.2]];
  o.push(M(G.plaque(corps.map(([x, y]) => [x * l, y * h]), p * 0.22, 0.02), v));
  o.push(M(G.plaque([[0.09, -0.4], [0.27, -0.36], [0.31, -0.1], [0.24, 0.14], [0.2, 0.3], [0.14, 0.12], [0.06, -0.08]].map(([x, y]) => [x * l, y * h]), 0.025, 0), j, [0, 0, p * 0.13]));
  for (let i = 0; i < 5; i++) o.push(nu(bo(l * (0.19 - i * 0.012), 0.022, 0.012, E('#d9a34a', 'papier'), l * 0.175, -h * (0.32 - i * 0.09), p * 0.155)));
  for (const [x, y, a] of [[-0.28, 0.0, 0.5], [-0.15, 0.08, 0.2], [-0.02, 0.15, 0.3], [0.08, 0.29, 0.7], [0.15, 0.47, 0.6]]) o.push(M(G.plaque([[-0.09, 0], [0.09, 0], [0.01, 0.17]], 0.07, 0.008), lis('#ff7a2a', 0.4), [x * l, y * h, 0], [0, 0, a]));
  for (const z of [-0.18, 0.18]) o.push(M(G.plaque([[0, 0], [-0.12, 0.62], [-0.3, 0.42], [-0.42, 0.5], [-0.48, 0.24], [-0.62, 0.24], [-0.42, -0.04]], 0.045, 0.01), v2, [l * 0.02, h * 0.0, z * p * (z > 0 ? 0.85 : 1)]));
  o.push(nu(bl(0.085, 0.1, 0.03, lis('#ffffff', 1), l * 0.28, h * 0.385, p * 0.14)), nu(bl(0.038, 0.055, 0.02, lis(ENCRE, 1), l * 0.295, h * 0.375, p * 0.175)), nu(bo(0.2, 0.035, 0.02, lis(ENCRE, 0.1), l * 0.27, h * 0.445, p * 0.15, -0.3)));
  o.push(nu(bl(0.028, 0.022, 0.015, lis(ENCRE, 0.1), l * 0.46, h * 0.39, p * 0.14)));
  for (let i = 0; i < 4; i++) o.push(M(G.plaque([[-0.03, 0], [0.03, 0], [0, -0.085]], 0.02, 0), lis('#fff6e0', 0.6), [l * (0.34 + i * 0.045), h * 0.268, p * 0.12]));
  for (const x of [0.0, 0.2]) { o.push(bl(l * 0.06, h * 0.07, p * 0.24, v, x * l, -h * 0.37, p * 0.1)); for (const k of [-1, 0, 1]) o.push(bl(0.028, 0.04, 0.035, lis('#fff6e0'), x * l + k * 0.06, -h * 0.42, p * 0.32, 8)); }
  for (const [x, y] of [[-0.2, -0.26], [-0.07, -0.17], [-0.09, -0.32], [0.0, -0.02]]) o.push(nu(M(G.tore(0.065, 0.014, 6, 14, PI), v2, [x * l, y * h, p * 0.125], [0, 0, PI])));
  return g(o);
});
D('coulisse', (t) => {
  const [l, h, p] = t, o = [], bc = bois('#8a5a2a'), n = 7;
  for (const x of [-0.47, 0.47]) o.push(bo(l * 0.07, h, p, bc, x * l, 0, 0), bo(l * 0.14, h * 0.035, p * 2.2, bc, x * l, -h * 0.482, 0));
  o.push(bo(l, h * 0.05, p, bc, 0, h * 0.47, 0), bo(l, h * 0.04, p, bc, 0, -h * 0.4, 0));
  for (let i = 0; i < n; i++) o.push(M(G.cylindre(l * 0.066, h * 0.84, 14, 0.03), velours(), [(i - (n - 1) / 2) * l * 0.124, h * 0.03, i % 2 ? 0.02 : -0.01], null, [1, 1, Math.min(1, p / (l * 0.13)) * (i % 2 ? 1.1 : 0.8)]));
  o.push(bo(l * 0.9, h * 0.035, p * 1.5, or(), 0, -h * 0.08, 0), etoile(l * 0.11, or(), 0, h * 0.28, p * 0.8, 0.03));
  for (let i = 0; i < 12; i++) o.push(bl(l * 0.028, h * 0.028, p * 0.4, or(), (i - 5.5) * l * 0.072, -h * 0.385, p * 0.45, 8));
  return g(o);
});
D('souffleur', (t) => {
  const [l, h, p] = t, o = [bo(l, h * 0.2, p, bois('#8a5430'), 0, -h * 0.4, 0)];
  o.push(M(G.cylindre(l * 0.46, p * 0.9, 30, 0.04), bois('#b5713a'), [0, -h * 0.3, -0.02], [PI / 2, 0, 0], [1, 1, h * 0.8 / (l * 0.46)]));
  o.push(M(G.cylindre(l * 0.34, 0.03, 30, 0.006), lis('#2a1a20', 0.1), [0, -h * 0.3, p * 0.45], [PI / 2, 0, 0], [1, 1, h * 0.62 / (l * 0.34)]));
  o.push(M(G.tube([[-l * 0.36, -h * 0.3, p * 0.48], [-l * 0.25, h * 0.2, p * 0.48], [0, h * 0.34, p * 0.48], [l * 0.25, h * 0.2, p * 0.48], [l * 0.36, -h * 0.3, p * 0.48]], 0.03, 30, 8), or()));
  for (const q of [-1, 1]) o.push(nu(bl(0.045, 0.055, 0.015, lis('#ffffff', 1), q * 0.09, -h * 0.08, p * 0.48)), nu(bl(0.02, 0.026, 0.01, lis(ENCRE, 1), q * 0.085, -h * 0.09, p * 0.5)), M(G.tore(0.07, 0.01, 6, 20), or(), [q * 0.09, -h * 0.08, p * 0.5]));
  o.push(bo(l * 0.3, h * 0.05, 0.14, pap('#fff6e0'), 0, -h * 0.27, p * 0.5));
  return g(o);
});
D('lingot', (t) => {
  const [l, h, p] = t, c = E('#ffc83a', 'metal', { brillance: 1 }), o = [bo(l, h * 0.55, p, c, 0, -h * 0.22, 0, 0, 0.03), bo(l * 0.84, h * 0.45, p * 0.82, c, 0, h * 0.27, 0, 0, 0.04)];
  o.push(etoile(h * 0.2, E('#e0962a', 'metal'), 0, -h * 0.2, p * 0.51), nu(bo(0.02, h * 0.3, 0.006, lis('#fff6c0', 0), -l * 0.3, -h * 0.2, p * 0.503, -0.3, 0.002)));
  return g(o);
});
D('masque', (t) => {
  const [l, h, p] = t, i = (hz() * 2) | 0, c = E(i ? '#f6ead4' : '#f2bb3a', i ? 'pierre' : 'metal', { brillance: 0.7 }), o = [bo(l * 0.8, h * 0.08, p, bois('#8a4526'), 0, -h * 0.46, 0), cy(0.035, h * 0.16, bois('#8a4526'), 0, -h * 0.35, -p * 0.1)];
  o.push(M(G.plaque([[-0.46, 0.34], [-0.2, 0.48], [0.2, 0.48], [0.46, 0.34], [0.42, -0.02], [0.24, -0.22], [0, -0.3], [-0.24, -0.22], [-0.42, -0.02]].map(([x, y]) => [x * l, y * h]), p * 0.4, 0.04), c));
  const z = p * 0.24;
  for (const q of [-1, 1]) o.push(nu(bl(l * 0.11, h * 0.055, 0.02, lis(ENCRE, 0.1), q * l * 0.18, h * 0.19, z)), M(G.tube([[q * l * 0.06, h * (0.3 + (i ? 0.02 : 0)), z], [q * l * 0.2, h * 0.34, z], [q * l * 0.34, h * (i ? 0.26 : 0.34), z]], 0.018, 10, 6), c));
  o.push(bl(l * 0.06, h * 0.08, p * 0.18, c, 0, h * 0.08, z, 10));
  o.push(nu(M(G.tore(l * 0.19, 0.028, 8, 20, PI), lis('#7a2038', 0.2), [0, h * (i ? -0.12 : -0.01), z + 0.01], [0, 0, i ? 0 : PI])));
  for (const q of [-1, 1]) o.push(tu([[q * l * 0.44, h * 0.2, 0], [q * l * 0.52, h * 0.0, p * 0.2], [q * l * 0.42, -h * 0.28, p * 0.1]], 0.02, tis(q > 0 ? '#c02a3c' : '#5a3a9a'), 12));
  return g(o);
});
D('tole', (t) => {
  const [l, h, p] = t, o = [bo(l * 0.92, h * 0.86, p * 0.5, met('#9fb4c4'), 0, -h * 0.02, 0, 0, 0.01)], bc = bois('#8a5430');
  for (const x of [-0.48, 0.48]) o.push(bo(l * 0.05, h, p * 1.4, bc, x * l, 0, 0));
  o.push(bo(l, h * 0.06, p * 1.4, bc, 0, h * 0.47, 0));
  for (let i = -4; i <= 4; i++) o.push(nu(bo(l * 0.88, 0.014, 0.01, lis('#dbeaf2', 0.6), 0, i * h * 0.085, p * 0.28, 0, 0.002)));
  o.push(M(G.plaque([[0.06, 0.34], [-0.2, -0.04], [0, -0.04], [-0.08, -0.34], [0.22, 0.08], [0.02, 0.08]].map(([x, y]) => [x * l, y * h]), 0.03, 0.006), lis('#ffd21e', 0.5), [0, 0, p * 0.5]));
  for (const q of [-1, 1]) for (const y of [-0.38, 0.34]) o.push(bl(0.03, 0.03, 0.02, or(), q * l * 0.42, y * h, p * 0.34, 8));
  return g(o);
});
D('gloire', (t) => {
  const [l, h, p] = t, c = pap('#f4f8ff'), c2 = pap('#cfe0f8'), o = [];
  for (const [x, y, rx, ry] of [[-0.3, -0.08, 0.2, 0.34], [-0.06, 0.08, 0.25, 0.42], [0.2, 0.02, 0.22, 0.38], [0.36, -0.14, 0.14, 0.26], [-0.02, -0.2, 0.36, 0.26]]) o.push(bl(rx * l, ry * h, p * 0.42, c, x * l, y * h, x * 0.04, 20));
  for (const x of [-0.26, 0.04, 0.28]) o.push(nu(M(G.tore(h * 0.13, 0.016, 6, 18, PI * 1.3), c2, [x * l, -h * 0.12, p * 0.43], [0, 0, -0.4])));
  o.push(etoile(h * 0.17, or(), -l * 0.4, h * 0.3, p * 0.3, 0.03), etoile(h * 0.12, or(), l * 0.4, h * 0.3, p * 0.3, 0.03), tu([[-l * 0.2, h * 0.3, -p * 0.2], [-l * 0.2, h * 0.5, -p * 0.2]], 0.012, tis('#e0c090'), 3), tu([[l * 0.2, h * 0.3, -p * 0.2], [l * 0.2, h * 0.5, -p * 0.2]], 0.012, tis('#e0c090'), 3));
  return g(o);
});
D('gondole', (t) => {
  const [l, h, p] = t, o = [bo(l, h * 0.45, p, bois('#b5713a'), 0, h * 0.27, 0), bo(l * 0.94, h * 0.5, p * 0.9, lis('#3a5ac0', 0.6), 0, -h * 0.22, 0, 0, h * 0.2)];
  for (const z of [-0.48, 0.48]) o.push(cy(h * 0.12, l * 1.02, or(), 0, h * 0.48, z * p, [0, 0, PI / 2]));
  for (const x of [-0.5, 0.5]) { o.push(M(G.tore(h * 0.3, h * 0.1, 8, 20, PI * 1.5), or(), [x * l, h * 0.25, 0], [0, 0, x > 0 ? -0.6 : PI + 0.6 - PI * 1.5])); }
  for (let i = 0; i < 5; i++) o.push(etoile(h * 0.17, or(), (i - 2) * l * 0.18, -h * 0.2, p * 0.46, 0.02));
  return g(o);
});
D('princesse', (t) => {
  const [l, h] = t, r = l / 2, rose = tis('#f06a9a'), rose2 = tis('#ffa8c4'), peau = lis('#f7cfae', 0.3), o = [to([[0, -h / 2], [r, -h / 2], [r * 0.82, -h * 0.3, 'rond'], [r * 0.36, h * 0.02, 'rond'], [r * 0.26, h * 0.06], [0, h * 0.06]], rose)];
  for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; o.push(bl(r * 0.24, h * 0.045, r * 0.24, rose2, Math.cos(a) * r * 0.78, -h * 0.455, Math.sin(a) * r * 0.78, 10)); }
  o.push(to([[0, h * 0.04], [r * 0.26, h * 0.05], [r * 0.34, h * 0.18, 'rond'], [r * 0.14, h * 0.23], [0, h * 0.23]], rose2), bl(r * 0.32, h * 0.105, r * 0.3, peau, 0, h * 0.31, 0, 22), bl(r * 0.38, h * 0.105, r * 0.34, E('#e8a32a', 'poil'), 0, h * 0.34, -r * 0.1, 18));
  for (const q of [-1, 1]) o.push(nu(bl(0.022, 0.03, 0.012, lis(ENCRE, 1), q * r * 0.12, h * 0.32, r * 0.3, 8)), bl(r * 0.16, r * 0.16, r * 0.16, rose2, q * r * 0.4, h * 0.17, 0, 12), tu([[q * r * 0.4, h * 0.16, 0], [q * r * 0.62, h * 0.05, r * 0.2], [q * r * 0.3, h * 0.03, r * 0.45]], 0.035, peau, 12));
  o.push(nu(M(G.tore(r * 0.09, 0.011, 6, 14, PI), lis('#a02848', 0.3), [0, h * 0.285, r * 0.3], [0, 0, PI])), M(G.tore(r * 0.2, 0.02, 8, 24), or(), [0, h * 0.43, 0], [PI / 2, 0, 0]));
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.55; o.push(M(G.cylindre(0.028, h * 0.07, 8, 0.004, 0.004), or(), [Math.sin(a) * r * 0.2, h * 0.463, Math.cos(a) * r * 0.2]), bl(0.02, 0.02, 0.02, lis(i % 2 ? '#35b8e0' : '#e0262e', 1), Math.sin(a) * r * 0.2, h * 0.497, Math.cos(a) * r * 0.2, 8)); }
  return g(o);
});
})(typeof window !== 'undefined' ? window : globalThis);

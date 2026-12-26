/* Fracas · les objets des chapitres 5 (la banquise) et 6 (le laboratoire). Mêmes outils et même encre que fc-objets.js ; tout tient dans la boîte l × h × p. */
(function (R) {
'use strict';
const FC = R.FC = R.FC || {}, T = R.THREE; if (!T || !FC.outilsModele) return;
const { G, M, g, E, nu, D, ENCRE } = FC.outilsModele, PI = Math.PI, hz = FC.hasardRendu(41);
const lis = (c, b) => E(c, 'lisse', { brillance: b == null ? 0.8 : b }), bois = (c) => E(c || '#b5713a', 'bois'), pap = (c) => E(c, 'papier', { brillance: 0.3 }), met = (c) => E(c || '#5a5a70', 'metal', { brillance: 0.8 }), tis = (c) => E(c, 'tissu', { brillance: 0.2 });
const bo = (l, h, p, c, x, y, z, rz, r) => M(G.boite(l, h, p, r == null ? Math.min(0.03, Math.min(l, h, p) * 0.3) : r), c, [x || 0, y || 0, z || 0], rz ? [0, 0, rz] : null);
const cy = (r, h, c, x, y, z, rot, r2) => M(G.cylindre(r, h, 20, Math.min(0.012, r * 0.3), r2), c, [x || 0, y || 0, z || 0], rot || null);
const bl = (rx, ry, rz, c, x, y, z, s) => M(G.boule(rx, ry, rz, s || 16), c, [x || 0, y || 0, z || 0]);
const tb = (pts, r, c, n) => M(G.tube(pts, r, n || 18, 8), c);
const neige = () => E('#f7fbff', 'plume'), givre = () => lis('#cfeeff', 1), glace = () => lis('#8fd3f4', 1), glaceF = () => lis('#4fa9dc', 1);
const pointe = (r, h, c, x, y, z) => M(G.tour([[0, -h], [r * 0.45, -h * 0.55], [r, 0, 'rond'], [0, 0]], 12, 0.006), c, [x, y, z]);

/* la banquise : une dalle bleue, coiffée de neige, frangée de petites stalactites */
D('banc-glace', (t) => {
  const [l, h, p] = t, o = [bo(l, h * 0.66, p * 0.96, glace(), 0, -h * 0.12, 0, 0, Math.min(0.06, h * 0.25)), bo(l * 1.005, h * 0.3, p, neige(), 0, h * 0.35, 0, 0, h * 0.14)];
  const n = Math.max(4, Math.round(l / 0.3));
  for (let i = 0; i < n; i++) { const x = -l / 2 + l / n * (i + 0.5); o.push(bl(l / n * 0.55, h * 0.16, 0.07, neige(), x, h * 0.2 - h * 0.08 * hz(), p * 0.47, 10), pointe(0.045, h * (0.35 + 0.65 * hz()), givre(), x + 0.06 * (hz() - 0.5), -h * 0.42, p * 0.4)); }
  for (let i = 0; i < n * 0.7; i++) o.push(nu(bo(l * 0.06 * (0.5 + hz()), 0.014, 0.008, lis('#ffffff', 0), (hz() - 0.5) * l * 0.88, -h * 0.1 + (hz() - 0.5) * h * 0.35, p * 0.482, -0.6, 0.002)));
  return g(o);
});
/* le bloc d'igloo : de la neige tassée, des joints, un peu d'éclat */
D('brique-neige', (t) => {
  const [l, h, p] = t, o = [M(G.boite(l * 0.98, h * 0.96, p * 0.98, Math.min(l, h, p) * 0.2, 4), neige())];
  for (const z of [-0.5, 0.5]) { o.push(nu(bo(l * 0.86, 0.02, 0.012, lis('#8fb9dc', 0.1), 0, 0, z * p, 0, 0.004)), nu(bo(0.02, h * 0.44, 0.012, lis('#8fb9dc', 0.1), -l * 0.18, h * 0.23, z * p, 0, 0.004)), nu(bo(0.02, h * 0.44, 0.012, lis('#8fb9dc', 0.1), l * 0.2, -h * 0.23, z * p, 0, 0.004))); }
  for (let i = 0; i < 6; i++) o.push(nu(bl(0.016, 0.016, 0.012, lis('#bfe8ff', 1), (hz() - 0.5) * l * 0.8, (hz() - 0.5) * h * 0.75, p * 0.505, 8)));
  for (let i = 0; i < 4; i++) o.push(bl(l * 0.14, h * 0.08, p * 0.18, neige(), (hz() - 0.5) * l * 0.6, h * 0.45, (hz() - 0.5) * p * 0.5, 10));
  return g(o);
});
D('stalactite', (t) => {
  const [l, h] = t, r = l / 2, o = [cy(r * 0.95, h * 0.12, neige(), 0, h * 0.42, 0)];
  o.push(pointe(r * 0.85, h * 0.9, glace(), 0, h * 0.4, 0));
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; o.push(pointe(r * 0.3, h * (0.3 + 0.3 * hz()), givre(), Math.cos(a) * r * 0.68, h * 0.38, Math.sin(a) * r * 0.68)); }
  for (const y of [0.18, -0.08]) o.push(nu(bo(r * 0.25, 0.02, 0.01, lis('#ffffff', 0), -r * 0.2, y * h, r * 0.7, 0.9, 0.003)));
  o.push(M(G.tore(r * 0.2, 0.018, 6, 14), met('#eab43a'), [0, h * 0.52, 0]));
  return g(o);
});
/* le traîneau : deux patins recourbés, une caisse peinte */
const patins = (l, h, p, c) => { const o = []; for (const z of [-0.36, 0.36]) { o.push(tb([[-l * 0.46, -h * 0.47, z * p], [l * 0.2, -h * 0.47, z * p], [l * 0.44, -h * 0.43, z * p], [l * 0.5, -h * 0.28, z * p], [l * 0.42, -h * 0.2, z * p]], 0.03, c, 30)); for (const x of [-0.28, 0.2]) o.push(cy(0.022, h * 0.2, c, x * l, -h * 0.37, z * p)); } return o; };
D('traineau', (t) => {
  const [l, h, p] = t, o = patins(l, h, p, met('#c4c4d4'));
  o.push(bo(l * 0.84, h * 0.14, p * 0.92, bois('#a5612f'), -l * 0.04, -h * 0.2, 0));
  o.push(bl(l * 0.3, h * 0.34, p * 0.36, tis('#d9a45a'), -l * 0.14, h * 0.1, 0, 18), cy(0.05, h * 0.14, tis('#d9a45a'), -l * 0.14, h * 0.42, 0), M(G.tore(0.06, 0.018, 8, 18), tis('#e0262e'), [-l * 0.14, h * 0.4, 0], [PI / 2, 0, 0]));
  for (const [x, y, c, a] of [[0.17, -0.04, '#fff6e6', 0.12], [0.2, 0.1, '#ffd7e0', -0.18], [0.14, 0.23, '#fff6e6', 0.3]]) { o.push(bo(l * 0.3, h * 0.14, p * 0.5, pap(c), x * l, y * h, p * 0.05, a), nu(bo(l * 0.05, h * 0.07, 0.008, lis('#e0262e'), x * l + l * 0.09, y * h, p * 0.31, a, 0.002))); }
  return g(o);
});
D('luge-pingouin', (t) => {
  const [l, h, p] = t, o = patins(l, h, p, met('#eab43a'));
  for (let i = 0; i < 4; i++) o.push(bo(l * 0.8, h * 0.07, p * 0.21, bois(i % 2 ? '#e0483a' : '#c8342c'), -l * 0.04, -h * 0.22, -p * 0.345 + i * p * 0.23));
  const pg = FC.fabriques.pingouin([0.5, 0.85, 0.5]), k = h / 0.6 * 1.02; pg.scale.multiplyScalar(k); pg.position.set(-l * 0.05, h * 0.25, 0); pg.rotation.y = 0.5;
  o.push(pg, M(G.tore(0.12 * k, 0.03, 8, 22), tis('#e0262e'), [-l * 0.05, h * 0.25 + 0.13 * k, 0.01], [PI / 2, 0, 0]), bo(0.07, h * 0.26, 0.05, tis('#e0262e'), l * 0.09, h * 0.25 + 0.02, p * 0.2, 0.4));
  o.push(bo(l * 0.14, h * 0.2, p * 0.26, lis('#7a4a2a', 0.5), l * 0.27, -h * 0.08, p * 0.14), M(G.tore(0.04, 0.012, 6, 14), met('#eab43a'), [l * 0.27, h * 0.05, p * 0.14]));
  return g(o);
});
D('cale-rouge', (t) => { const [l, h, p] = t, o = [bo(l, h, p, lis('#e0302c', 0.6), 0, 0, 0, 0, 0.04)]; for (const y of [-0.22, 0.22]) o.push(nu(bo(l * 1.04, h * 0.14, p * 1.01, lis('#fff6e6', 0.3), 0, y * h, 0, 0, 0.005))); o.push(cy(0.04, l * 1.3, met('#eab43a'), 0, h * 0.34, p * 0.3, [0, 0, PI / 2])); return g(o); });
/* le trou dans la banquise : un bord de glace enneigé, l'eau noire au milieu */
D('trou-eau', (t) => {
  const [l, h, p] = t, o = [], e = 0.1, a = glaceF(), n = Math.round(l / 0.3), m = Math.round(p / 0.3);
  for (const q of [-1, 1]) o.push(bo(l, h * 0.92, e, a, 0, -h * 0.04, q * (p - e) / 2), bo(e, h * 0.92, p, a, q * (l - e) / 2, -h * 0.04, 0));
  o.push(bo(l * 0.98, 0.08, p * 0.98, lis('#1f4f78', 0.6), 0, -h / 2 + 0.04, 0));
  for (let i = 0; i < n; i++) for (const q of [-1, 1]) o.push(bl(l / n * 0.55, h * 0.09, e * 0.75, neige(), -l / 2 + l / n * (i + 0.5), h * 0.42, q * (p - e * 0.7) / 2, 10));
  for (let i = 0; i < m; i++) for (const q of [-1, 1]) o.push(bl(e * 0.75, h * 0.09, p / m * 0.55, neige(), q * (l - e * 0.7) / 2, h * 0.42, -p / 2 + p / m * (i + 0.5), 10));
  for (let i = 0; i < n; i++) o.push(pointe(0.04, h * 0.25 * (0.4 + hz()), givre(), -l / 2 + l / n * (i + 0.5), h * 0.34, p / 2 + 0.01));
  return g(o);
});
/* le laboratoire */
const cuivre = () => met('#e0893a'), laiton = () => met('#eab43a'), fonte = () => met('#4a4a62');
D('barre-cuivre', (t) => {
  const [l, h, p] = t, o = [bo(l * 0.9, h * 0.62, p * 0.62, cuivre(), 0, 0, 0, 0, h * 0.25)];
  for (const q of [-1, 1]) o.push(cy(h * 0.5, l * 0.08, laiton(), q * l * 0.46, 0, 0, [0, 0, PI / 2]), bl(h * 0.3, h * 0.3, h * 0.3, lis('#ffd21e', 1), q * l * 0.49, 0, 0, 10));
  for (let i = -3; i <= 3; i++) o.push(M(G.tore(h * 0.36, 0.016, 8, 18), laiton(), [i * l * 0.11, 0, 0], [0, PI / 2, 0], [p / h * 0.66, 1, 1]));
  o.push(M(G.tore(0.06, 0.018, 8, 16), fonte(), [0, h * 0.42, 0]));
  return g(o);
});
D('borne', (t) => {
  const [l, h, p] = t, o = [bo(l, h * 0.56, p, lis('#3c3550', 0.7), 0, -h * 0.22, 0, 0, 0.05), bo(l * 1.02, h * 0.08, p * 1.02, laiton(), 0, h * 0.08, 0)];
  o.push(cy(l * 0.2, h * 0.2, lis('#f4efe0', 0.8), 0, h * 0.22, 0), M(G.tore(l * 0.22, 0.022, 8, 20), lis('#f4efe0', 0.8), [0, h * 0.2, 0], [PI / 2, 0, 0]), cy(l * 0.28, h * 0.12, cuivre(), 0, h * 0.38, 0), bl(l * 0.2, h * 0.1, l * 0.2, laiton(), 0, h * 0.45, 0));
  o.push(nu(M(G.plaque([[0.04, 0.12], [-0.07, -0.02], [0, -0.01], [-0.04, -0.12], [0.08, 0.03], [0.01, 0.02]], 0.01, 0), lis('#ffd21e', 0.4), [0, -h * 0.22, p * 0.505])));
  return g(o);
});
D('poteau', (t) => {
  const [l, h, p] = t, o = [bo(l * 0.6, h * 0.82, p * 0.5, fonte(), 0, -h * 0.07, 0), bo(l, h * 0.1, p, fonte(), 0, -h * 0.45, 0)];
  for (let i = 0; i < 5; i++) o.push(M(G.tore(l * 0.36, 0.03, 8, 22), cuivre(), [0, -h * 0.24 + i * h * 0.11, 0], [PI / 2, 0, 0]));
  o.push(bl(l * 0.46, l * 0.46, l * 0.46, laiton(), 0, h * 0.4, 0, 20), nu(bl(0.04, 0.04, 0.02, lis('#7dffb0', 1), 0, h * 0.4, l * 0.45, 10)));
  return g(o);
});
D('robot-menage', (t) => {
  const [l, h, p] = t, o = [bo(l * 0.84, h * 0.48, p * 0.86, lis('#57c4c0', 0.9), 0, -h * 0.08, 0, 0, l * 0.18), bo(l * 0.62, h * 0.3, p * 0.66, lis('#eef3f5', 0.9), 0, h * 0.31, 0, 0, l * 0.14)];
  for (const q of [-1, 1]) o.push(cy(h * 0.13, l * 0.16, fonte(), q * l * 0.34, -h * 0.37, 0, [0, 0, PI / 2]), cy(h * 0.06, l * 0.18, laiton(), q * l * 0.35, -h * 0.37, 0, [0, 0, PI / 2]), nu(bl(l * 0.085, l * 0.1, 0.03, lis('#ffffff', 1), q * l * 0.14, h * 0.32, p * 0.34)), nu(bl(l * 0.042, l * 0.05, 0.02, lis(ENCRE, 1), q * l * 0.12, h * 0.31, p * 0.37)), cy(0.035, h * 0.3, laiton(), q * l * 0.46, -h * 0.05, 0.02, [0, 0, q * 0.35]));
  o.push(cy(0.018, h * 0.14, fonte(), 0, h * 0.49, 0), bl(0.05, 0.05, 0.05, lis('#e0262e', 1), 0, h * 0.56, 0, 10), nu(bo(l * 0.3, h * 0.035, 0.012, lis(ENCRE, 0), 0, h * 0.21, p * 0.34)), bo(l * 0.4, h * 0.2, 0.03, laiton(), 0, -h * 0.07, p * 0.43));
  for (let i = -1; i <= 1; i++) o.push(nu(bl(0.026, 0.026, 0.016, lis(['#e0262e', '#ffd21e', '#7dffb0'][i + 1], 1), i * l * 0.11, -h * 0.07, p * 0.45, 8)));
  for (let i = -4; i <= 4; i++) o.push(cy(0.016, h * 0.1, E('#e8b84a', 'poil'), i * l * 0.09, -h * 0.45, p * 0.42, [0.3, 0, 0]));
  return g(o);
});
D('paratonnerre', (t) => {
  const [l, h] = t, o = [bo(l, h * 0.08, l, fonte(), 0, -h * 0.46, 0), cy(l * 0.16, h * 0.82, cuivre(), 0, -h * 0.02, 0)];
  for (const [y, r] of [[-0.3, 0.42], [0.0, 0.34], [0.26, 0.26]]) o.push(bl(l * r, l * r * 0.55, l * r, lis('#8fe0d8', 1), 0, y * h, 0), M(G.tore(l * r * 1.05, 0.018, 8, 20), laiton(), [0, y * h, 0], [PI / 2, 0, 0]));
  o.push(M(G.tour([[0, 0], [l * 0.14, 0], [0, h * 0.12]], 12, 0.004), laiton(), [0, h * 0.38, 0]), bl(l * 0.24, l * 0.24, l * 0.24, laiton(), 0, h * 0.38, 0));
  for (const q of [-1, 1]) o.push(tb([[0, h * 0.34, 0], [q * l * 0.45, h * 0.4, 0], [q * l * 0.42, h * 0.47, 0]], 0.02, laiton()));
  return g(o);
});
/* les fioles : ventrues, au liquide de couleur, bouchées de liège */
D('fiole', (t) => {
  const [l, h] = t, r = l / 2, c = ['#58e06a', '#ff4f9a', '#3ec6ff', '#ffb020', '#b36bff'][(hz() * 5) | 0], v = lis('#d8f4ff', 1);
  const o = [M(G.tour([[0, -h * 0.5], [r * 0.86, -h * 0.5], [r, -h * 0.36, 'rond'], [r * 0.82, -h * 0.06, 'rond'], [r * 0.34, h * 0.1], [0, h * 0.1]], 28, 0.02), lis(c, 1))];
  o.push(M(G.tour([[0, h * 0.06], [r * 0.4, h * 0.06], [r * 0.3, h * 0.14], [r * 0.3, h * 0.34], [r * 0.44, h * 0.37], [r * 0.3, h * 0.4], [0, h * 0.4]], 22, 0.008), v), cy(r * 0.3, h * 0.11, E('#c98b50', 'bois'), 0, h * 0.45, 0, null, r * 0.36));
  o.push(nu(bl(r * 0.12, h * 0.12, 0.012, lis('#ffffff', 0), -r * 0.5, -h * 0.24, r * 0.82, 10)));
  for (const [x, y, k] of [[0.2, -0.2, 0.11], [0.42, -0.34, 0.07], [0.05, -0.02, 0.08]]) o.push(nu(bl(r * k, r * k, 0.012, lis('#ffffff', 1), x * r, y * h, r * 0.94, 8)));
  o.push(bo(r * 0.9, h * 0.14, 0.012, pap('#fff0cf'), r * 0.05, -h * 0.36, r * 1.0), nu(bl(r * 0.1, r * 0.11, 0.008, lis(ENCRE, 0), r * 0.05, -h * 0.35, r * 1.02, 8)));
  return g(o);
});
D('dalle-danger', (t) => { const [l, h, p] = t, o = [bo(l, h, p, met('#4a4a62'), 0, 0, 0, 0, 0.01)], n = 8; for (let i = 0; i < n; i++) o.push(nu(M(G.boite(l / n * 0.5, 0.008, p * 0.8, 0.002), lis('#ffd21e', 0.4), [-l / 2 + l / n * (i + 0.5), h / 2 + 0.005, 0], [0, 0.6, 0]))); return g(o); });
})(typeof window !== 'undefined' ? window : globalThis);

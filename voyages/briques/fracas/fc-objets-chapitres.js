/* Fracas · les objets des chapitres (casse-tête neufs). Mêmes outils et même encre que fc-objets.js ; tout tient dans la boîte l × h × p. */
(function (R) {
'use strict';
const FC = R.FC = R.FC || {}, T = R.THREE; if (!T || !FC.outilsModele) return;
const { G, M, g, E, nu, D, ENCRE } = FC.outilsModele, PI = Math.PI, hz = FC.hasardRendu(29);
const lis = (c, b) => E(c, 'lisse', { brillance: b == null ? 0.8 : b }), bois = (c) => E(c || '#b5713a', 'bois'), pap = (c) => E(c, 'papier', { brillance: 0.3 }), met = (c) => E(c || '#5a5a70', 'metal', { brillance: 0.8 });
const bo = (l, h, p, c, x, y, z, rz, r) => M(G.boite(l, h, p, r == null ? Math.min(0.03, Math.min(l, h, p) * 0.3) : r), c, [x || 0, y || 0, z || 0], rz ? [0, 0, rz] : null);
const cy = (r, h, c, x, y, z, rot, r2) => M(G.cylindre(r, h, 16, Math.min(0.012, r * 0.3), r2), c, [x || 0, y || 0, z || 0], rot || null);
const bl = (rx, ry, rz, c, x, y, z, s) => M(G.boule(rx, ry, rz, s || 16), c, [x || 0, y || 0, z || 0]);
/* dessiné un peu plus grand que sa boîte (lisible de loin), sans bouger son point d'appui */
const grossi = (o, k, dy) => { const r = g(o); r.scale.setScalar(k); r.position.y = dy; return g([r]); };
const FETE = ['#ff4f7b', '#ffd21e', '#35b8e0', '#8be04a', '#b36bff', '#ff8a1f'];

/* la piñata : un petit âne frangé de toutes les couleurs, pendu par le dos */
D('bonbons', (t) => {
  const l = t[0], h = t[1], o = [];
  const franges = (L, H, P, x, y, z, n, dec) => { const hh = H / n; for (let i = 0; i < n; i++) { const c = pap(FETE[(i + dec) % 6]), yy = y - H / 2 + hh * (i + 0.5); o.push(bo(L * (1 - 0.04 * (i % 2)), hh * 0.92, P, c, x, yy, z, 0, hh * 0.3)); const m = Math.max(3, Math.round(L / 0.075)); for (let k = 0; k < m; k++) for (const q of [-1, 1]) o.push(nu(bo(L / m * 0.7, hh * 0.55, 0.012, c, x - L / 2 + L / m * (k + 0.5), yy - hh * 0.55, z + q * (P / 2 + 0.004), 0, 0.004))); } };
  franges(l * 0.68, h * 0.34, l * 0.36, -l * 0.05, h * 0.02, 0, 4, 0);
  for (const x of [-0.31, 0.2]) for (const z of [-0.11, 0.11]) { franges(l * 0.14, h * 0.32, l * 0.13, x * l, -h * 0.31, z * l, 3, x > 0 ? 2 : 4); o.push(bo(l * 0.15, h * 0.05, l * 0.14, lis('#4a2a3a', 0.4), x * l, -h * 0.475, z * l)); }
  franges(l * 0.20, h * 0.30, l * 0.22, l * 0.27, h * 0.22, 0, 3, 1);
  franges(l * 0.34, h * 0.19, l * 0.24, l * 0.34, h * 0.36, 0, 2, 3);
  o.push(bo(l * 0.12, h * 0.14, l * 0.2, pap('#fff0cf'), l * 0.49, h * 0.34, 0));
  for (const z of [-0.08, 0.08]) { o.push(M(G.tour([[0, -h * 0.1], [l * 0.055, -h * 0.04], [l * 0.035, h * 0.08], [0, h * 0.12]], 12, 0.01), pap('#ff4f7b'), [l * 0.26, h * 0.52, z * l], [0, 0, 0.3])); o.push(nu(bl(l * 0.04, l * 0.045, 0.02, lis('#ffffff', 1), l * 0.38, h * 0.40, z * l * 1.55)), nu(bl(l * 0.02, l * 0.024, 0.016, lis(ENCRE, 1), l * 0.39, h * 0.40, z * l * 1.75))); }
  for (let i = 0; i < 5; i++) o.push(M(G.tube([[-l * 0.39, h * 0.12, 0], [-l * 0.47, h * 0.03 - i * 0.012, (i - 2) * 0.03], [-l * 0.49, -h * 0.17 + i * 0.015, (i - 2) * 0.055]], 0.014, 8, 6), pap(FETE[i])));
  o.push(M(G.tore(h * 0.07, 0.016, 8, 18), met('#eab43a'), [-l * 0.03, h * 0.45, 0]), cy(0.014, h * 0.2, E('#d9b06c', 'tissu'), -l * 0.03, h * 0.29, 0));
  return grossi(o, 1.38, -h * 0.17);
});

D('chat-buffet', (t) => { const c = FC.fabriques.chat([0.5, 0.6, 0.7]); const k = t[1] / 0.6; c.scale.multiplyScalar(k); c.rotation.y = -0.35; const r = grossi([c, M(G.tore(0.115 * k, 0.022, 8, 22), lis('#e0262e'), [0, 0.05 * k, 0.15 * k], [1.25, -0.35, 0]), bl(0.038, 0.042, 0.038, met('#f6bf34'), -0.07 * k, -0.02 * k, 0.29 * k)], 1.55, t[1] * 0.27); return r; });

/* le bouquet final : un râtelier peint, trois mortiers, des fusées à baguettes */
D('bouquet', (t) => {
  const [l, h, p] = t, o = [];
  o.push(bo(l, h * 0.26, p * 0.8, bois('#a5612f'), 0, -h * 0.37, 0), bo(l * 1.02, h * 0.06, p * 0.82, lis('#e0302c'), 0, -h * 0.25, 0));
  for (let i = 0; i < 5; i++) o.push(nu(M(G.plaque([[0, 0.06], [0.018, 0.018], [0.06, 0], [0.018, -0.018], [0, -0.06], [-0.018, -0.018], [-0.06, 0], [-0.018, 0.018]], 0.008, 0), lis('#ffd21e', 0.4), [-l * 0.36 + i * l * 0.18, -h * 0.38, p * 0.41])));
  [[-0.3, 0.56, '#35b8e0'], [0, 0.72, '#ff4f7b'], [0.3, 0.48, '#8be04a']].forEach(([x, hh, c]) => { const H = h * hh, y = -h * 0.22 + H / 2; o.push(cy(l * 0.11, H, pap(c), x * l, y, p * 0.14), cy(l * 0.118, H * 0.16, pap('#fff0cf'), x * l, y, p * 0.14), cy(l * 0.12, H * 0.1, met('#eab43a'), x * l, y + H / 2, p * 0.14), nu(cy(l * 0.085, 0.012, lis(ENCRE, 0.1), x * l, y + H / 2 + H * 0.055, p * 0.14))); });
  [[-0.4, '#ffd21e'], [-0.16, '#b36bff'], [0.16, '#ff8a1f'], [0.42, '#35b8e0']].forEach(([x, c], i) => { const y = h * (0.28 + 0.07 * (i % 2)), a = (x) * -0.35; o.push(bo(0.03, h * 0.85, 0.03, bois('#d9a45a'), x * l, y - h * 0.3, -p * 0.2, a), cy(l * 0.062, h * 0.34, pap(c), x * l, y, -p * 0.2, [0, 0, a]), M(G.tour([[0, -h * 0.09], [l * 0.095, -h * 0.09], [0, h * 0.11]], 16, 0.008), lis('#e0262e'), [x * l - Math.sin(a) * h * 0.26, y + Math.cos(a) * h * 0.26, -p * 0.2], [0, 0, a]), cy(l * 0.066, h * 0.05, lis('#ffffff'), x * l, y - h * 0.08, -p * 0.2, [0, 0, a])); });
  o.push(M(G.tube([[-l * 0.55, -h * 0.45, 0], [-l * 0.52, -h * 0.2, p * 0.3], [-l * 0.35, -h * 0.23, p * 0.4], [-l * 0.3, -h * 0.05, p * 0.28]], 0.016, 18, 6), E('#c8342c', 'tissu')));
  return grossi(o, 1.4, h * 0.2);
});

/* le bout de la mèche : un dévidoir */
D('amorce', (t) => {
  const [l, h] = t, r = l / 2, o = [cy(r, h * 0.12, bois('#8a5430'), 0, -h * 0.44, 0), cy(r, h * 0.12, bois('#8a5430'), 0, h * 0.06, 0), cy(r * 0.45, h * 0.5, bois(), 0, -h * 0.19, 0)];
  for (let i = 0; i < 4; i++) o.push(M(G.tore(r * 0.6, h * 0.055, 8, 24), E(i % 2 ? '#e0483a' : '#c8342c', 'tissu'), [0, -h * 0.35 + i * h * 0.1, 0], [PI / 2, 0, 0]));
  o.push(M(G.tube([[r * 0.6, -h * 0.05, 0], [r * 0.7, h * 0.3, 0.02], [r * 0.2, h * 0.45, 0.03], [0, h * 0.34, 0]], 0.022, 16, 7), E('#c8342c', 'tissu')), bl(0.04, 0.05, 0.04, lis('#ffd21e', 0.4), 0, h * 0.34, 0));
  return g(o);
});

D('gros-journal', (t) => {
  const [l, h, p] = t, o = [], n = 6;
  for (let i = 0; i < n; i++) { const y = -h / 2 + h / n * (i + 0.5), dx = (hz() - 0.5) * 0.07, w = l * (0.9 + 0.08 * hz()); o.push(bo(w, h / n * 0.88, p * 0.94, pap(['#f3e7c4', '#e6d8b0', '#fbf1d2'][i % 3]), dx, y, (hz() - 0.5) * 0.05)); }
  o.push(nu(bo(l * 0.62, 0.006, p * 0.14, lis(ENCRE, 0.1), -l * 0.04, h * 0.502, -p * 0.28)));
  for (let k = 0; k < 4; k++) for (const x of [-0.24, 0.2]) o.push(nu(bo(l * 0.36, 0.005, p * 0.035, E('#8a7a6a', 'papier'), x * l, h * 0.502, -p * 0.08 + k * p * 0.12)));
  for (const x of [-0.22, 0.26]) o.push(bo(0.035, h * 1.03, p * 0.98, E('#c89858', 'tissu'), x * l, 0, 0));
  o.push(M(G.tore(0.06, 0.016, 6, 14), E('#c89858', 'tissu'), [-l * 0.22, h * 0.55, 0], [0, PI / 3, 0]));
  return g(o);
});

D('butee-pierre', (t) => {
  const [l, h, p] = t, o = [], n = Math.round(l / 0.55);
  for (let i = 0; i < n; i++) o.push(bo(l / n - 0.02, h * 0.7, p * 0.94, E(['#a7a1ad', '#98929f', '#b5afba'][i % 3], 'pierre'), -l / 2 + l / n * (i + 0.5), -h * 0.14, 0, 0, 0.05));
  o.push(bo(l, h * 0.28, p, E('#c4bfc9', 'pierre'), 0, h * 0.36, 0, 0, 0.04));
  for (let i = 0; i < 5; i++) o.push(bl(0.08 + 0.05 * hz(), 0.035, 0.05, E('#6fae4a', 'poil'), (hz() - 0.5) * l * 0.9, -h * 0.45, p * 0.47, 8));
  return g(o);
});

D('cale', (t) => { const [l, h, p] = t, o = [bo(l, h, p, lis('#ffd21e', 0.6), 0, 0, 0, 0, 0.04)]; for (let i = -1; i <= 1; i++) o.push(nu(bo(l * 1.04, h * 0.14, p * 1.01, lis('#2a2430', 0.2), 0, i * h * 0.3, 0, 0, 0.005))); o.push(cy(0.05, l * 1.2, met('#c4c4d4'), 0, h * 0.34, p * 0.3, [0, 0, PI / 2])); return g(o); });

D('pente', (t) => { const [l, h, p] = t, o = [bo(l, h * 0.6, p * 0.9, bois('#d49a5c'), 0, -h * 0.1, 0)]; for (const z of [-0.47, 0.47]) o.push(bo(l * 1.01, h * 1.1, p * 0.07, bois('#8a5430'), 0, h * 0.05, z * p)); for (let i = -4; i <= 4; i++) for (const z of [-0.47, 0.47]) o.push(nu(bl(0.022, 0.022, 0.012, met('#eab43a'), i * l * 0.11, h * 0.1, z * p * 1.09, 8))); return g(o); });

D('pente-bain', (t) => { const [l, h, p] = t, o = [bo(l, h * 0.36, p * 0.9, lis('#2f9be0', 1), 0, -h * 0.3, 0)]; for (const z of [-0.47, 0.47]) o.push(M(G.tube([[-l / 2, h * 0.34, z * p], [0, h * 0.2, z * p], [l / 2, h * 0.34, z * p]], h * 0.15, 20, 10), lis('#ffc62e', 1)), bo(l, h * 0.5, p * 0.05, lis('#2f7be0'), 0, -h * 0.02, z * p)); for (let i = 0; i < 9; i++) o.push(nu(bl(0.06 + 0.04 * hz(), 0.018, 0.05 + 0.03 * hz(), lis('#cdeeff', 1), (i - 4) * l * 0.1 + hz() * 0.08, -h * 0.11, (hz() - 0.5) * p * 0.6, 8))); return g(o); });

D('gril', (t) => {
  const [l, h, p] = t, fo = met('#3b3848'), o = [bo(l, h * 0.34, p, fo, 0, -h * 0.33, 0)];
  const n = 16; for (let i = 0; i < n; i++) o.push(cy(0.04, p * 0.9, met('#5a566c'), -l / 2 + l / n * (i + 0.5), -h * 0.15, 0, [PI / 2, 0, 0]));
  for (const z of [-0.47, 0.47]) { o.push(cy(0.045, l * 0.98, met('#8a6a3a'), 0, h * 0.38, z * p, [0, 0, PI / 2])); for (let i = -3; i <= 3; i++) o.push(cy(0.028, h * 0.55, fo, i * l * 0.158, h * 0.12, z * p)); }
  for (const x of [-1, 1]) o.push(bo(0.1, h * 0.6, p, fo, x * l * 0.485, h * 0.04, 0), cy(0.06, 0.3, bois('#8a5430'), x * (l / 2 + 0.04), h * 0.1, 0, [PI / 2, 0, 0]));
  return g(o);
});

/* un glaçon au sirop, qui n'a pas l'air content */
D('bloc-sirop', (t) => {
  const [l, h, p] = t, o = [bo(l * 0.96, h * 0.92, p * 0.96, lis('#a9e4fa', 1), 0, -h * 0.04, 0, 0, l * 0.14)], si = lis('#e0245a', 1);
  o.push(bo(l * 0.9, h * 0.1, p * 0.9, si, 0, h * 0.42, 0, 0, h * 0.05));
  for (const [x, d] of [[-0.3, 0.22], [-0.02, 0.12], [0.27, 0.3]]) o.push(nu(bl(l * 0.07, h * d * 0.62, 0.03, si, x * l, h * 0.42 - h * d * 0.45, p * 0.485, 10)), nu(bl(0.03, h * d * 0.4, l * 0.07, si, l * 0.485, h * 0.42 - h * d * 0.3, x * p, 10)));
  o.push(nu(bo(l * 0.09, h * 0.4, 0.008, lis('#ffffff', 0), -l * 0.34, -h * 0.05, p * 0.482, -0.25, 0.004)));
  for (const q of [-1, 1]) o.push(nu(bl(0.045, 0.055, 0.02, lis('#ffffff', 1), q * l * 0.14, -h * 0.05, p * 0.49)), nu(bl(0.022, 0.028, 0.014, lis(ENCRE, 1), q * l * 0.13, -h * 0.06, p * 0.51)), nu(bo(0.1, 0.022, 0.012, lis(ENCRE, 0), q * l * 0.14, h * 0.07, p * 0.505, q * 0.35)));
  o.push(nu(M(G.tore(l * 0.09, 0.014, 6, 16, PI), lis(ENCRE, 0), [0, -h * 0.27, p * 0.49])));
  return g(o);
});

D('paravent', (t) => {
  const [l, h, p] = t, o = [], bc = bois('#8a3f2a'), dor = met('#eab43a'), ep = Math.max(p, 0.09);
  for (const x of [-0.48, -0.16, 0.16, 0.48]) o.push(bo(Math.min(0.07, l * 0.05), h * 0.96, ep, bc, x * l, 0, 0), bl(0.05, 0.06, 0.05, dor, x * l, h * 0.5, 0, 10));
  for (const y of [-0.42, 0.02, 0.46]) o.push(bo(l * 0.98, h * 0.035, ep * 0.8, bc, 0, y * h, 0));
  for (const x of [-0.34, -0.02, 0.3]) for (const [dx, hh] of [[0, 0.22], [0.06, 0.12]]) o.push(nu(bo(0.022, h * hh, 0.008, lis('#dff6ff', 0), (x + dx) * l, h * 0.22, 0, -0.5, 0.002)));
  for (const x of [-0.32, 0, 0.32]) o.push(bo(l * 0.25, h * 0.38, p * 0.5, E('#c8455a', 'tissu'), x * l, -h * 0.2, 0), nu(bl(0.07, 0.07, 0.02, dor, x * l, -h * 0.2, p * 0.3, 10)));
  return g(o);
});

D('grosse-marmite', (t) => {
  const [l, h] = t, r = l / 2, cu = E('#d9743a', 'metal', { brillance: 1 }), o = [];
  o.push(M(G.tour([[0, -h / 2], [r * 0.72, -h / 2], [r * 0.98, -h * 0.2, 'rond'], [r * 0.93, h * 0.36, 'rond'], [r, h / 2], [r * 0.9, h / 2], [r * 0.84, h * 0.2], [0, h * 0.2]], 36, 0.02), cu));
  o.push(M(G.tore(r * 0.95, h * 0.055, 8, 36), met('#eab43a'), [0, h * 0.48, 0], [PI / 2, 0, 0]));
  o.push(nu(cy(r * 0.84, 0.03, lis('#e8892a', 1), 0, h * 0.24, 0)));
  for (const [x, z, c, k] of [[-0.3, 0.1, '#e0452e', 1], [0.15, -0.25, '#8be04a', 0.8], [0.35, 0.2, '#ffd21e', 1.1], [-0.05, 0.35, '#e0452e', 0.7], [-0.25, -0.3, '#fff0cf', 0.9]]) o.push(bl(0.09 * k, 0.05 * k, 0.09 * k, lis(c, 1), x * l * 0.8, h * 0.26, z * l * 0.8, 10));
  for (const q of [-1, 1]) o.push(M(G.tore(h * 0.17, h * 0.045, 8, 18), met('#eab43a'), [q * r * 1.02, h * 0.2, 0]));
  o.push(cy(0.035, h * 0.9, bois(), r * 0.45, h * 0.6, -r * 0.2, [0, 0, -0.5]));
  return g(o);
});

D('bac-bain', (t) => {
  const [l, h, p] = t, bl0 = lis('#f4f8fb', 1), dor = met('#eab43a'), o = [];
  for (const [z, s] of [[p * 0.45, 1], [-p * 0.45, 1]]) o.push(bo(l * 0.96, h * 0.74, p * 0.09 * s, bl0, 0, h * 0.02, z, 0, 0.05));
  for (const x of [-0.46, 0.46]) o.push(bo(l * 0.08, h * 0.74, p * 0.9, bl0, x * l, h * 0.02, 0, 0, 0.05));
  o.push(bo(l * 0.92, h * 0.1, p * 0.9, bl0, 0, -h * 0.34, 0));
  for (const z of [-0.47, 0.47]) o.push(cy(h * 0.07, l * 1.02, dor, 0, h * 0.42, z * p, [0, 0, PI / 2]));
  for (const x of [-0.5, 0.5]) o.push(cy(h * 0.07, p * 0.98, dor, x * l, h * 0.42, 0, [PI / 2, 0, 0]));
  for (const x of [-0.38, 0.38]) for (const z of [-0.36, 0.36]) o.push(bl(0.1, h * 0.12, 0.1, dor, x * l, -h * 0.43, z * p, 10));
  o.push(nu(bo(l * 0.88, 0.03, p * 0.82, lis('#4fc3e8', 1), 0, h * 0.15, 0)));
  for (let i = 0; i < 14; i++) o.push(bl(0.08 + 0.07 * hz(), 0.07 + 0.05 * hz(), 0.08 + 0.05 * hz(), E('#ffffff', 'plume'), (i < 7 ? -0.36 : 0.36) * l + (hz() - 0.5) * 0.35, h * 0.19, (hz() - 0.5) * p * 0.6, 10));
  o.push(M(G.tube([[-l * 0.47, h * 0.4, -p * 0.2], [-l * 0.47, h * 0.8, -p * 0.2], [-l * 0.36, h * 0.82, -p * 0.2], [-l * 0.34, h * 0.68, -p * 0.2]], 0.05, 18, 8), dor));
  return g(o);
});

D('gros-savon', (t) => { const [l, h, p] = t, o = [M(G.boite(l, h, p, h * 0.44, 4), lis('#f7a8c8', 1)), bo(l * 0.6, 0.02, p * 0.5, lis('#ffd0e2'), 0, h * 0.495, 0)]; for (const q of [-1, 1]) o.push(nu(bl(0.05, 0.06, 0.02, lis('#ffffff', 1), q * l * 0.13, h * 0.08, p * 0.49)), nu(bl(0.025, 0.03, 0.015, lis(ENCRE, 1), q * l * 0.12, h * 0.07, p * 0.51))); o.push(nu(bl(0.04, 0.05, 0.015, lis('#7a2a4a', 0.2), 0, -h * 0.17, p * 0.49))); for (let i = 0; i < 6; i++) o.push(bl(0.04 + 0.04 * hz(), 0.05, 0.05, E('#ffffff', 'plume'), (hz() - 0.5) * l * 0.8, h * 0.52, (hz() - 0.5) * p * 0.6, 8)); return g(o); });

D('canard-bain', (t) => { const c = FC.fabriques.canard([0.55, 0.55, 0.6]); return g([c]); });
D('brasero-fixe', (t) => FC.fabriques.brasero(t, {}, 'brasero'));
D('serviette', (t) => {
  const [l, h, p] = t, o = [], c = E('#4fb8d8', 'tissu', { brillance: 0.2 }), b = E('#fff0cf', 'tissu', { brillance: 0.2 }), r = h / 2;
  o.push(M(G.cylindre(r * 0.98, l * 0.98, 20, r * 0.2), c, null, [0, 0, PI / 2], [1, 1, p / h]));
  for (const x of [-0.3, -0.2, 0.3]) o.push(M(G.cylindre(r, l * 0.045, 20, 0.006), b, [x * l, 0, 0], [0, 0, PI / 2], [1, 1, p / h]));
  for (const q of [-1, 1]) for (const k of [0.62, 0.3]) o.push(nu(M(G.tore(r * k, 0.014, 6, 20), b, [q * l * 0.495, 0, 0], [0, PI / 2, 0], [p / h, 1, 1])));
  return g(o);
});

D('fil-etendoir', (t) => {
  const [l, h, p] = t, o = [bo(l, h, p, bois('#a5612f'), 0, 0, 0), bo(l * 4, h * 0.035, p, bois('#8a5430'), 0, h * 0.44, 0), bl(l * 0.8, l * 0.8, l * 0.8, met('#eab43a'), 0, h * 0.52, 0), bo(l * 2.4, h * 0.03, p * 2.4, bois('#8a5430'), 0, -h * 0.485, 0)];
  for (const [x, c] of [[-1.5, '#ff4f7b'], [1.5, '#ffd21e']]) o.push(bo(l * 1.1, h * 0.17, 0.03, E(c, 'tissu'), x * l, h * 0.33, 0), bo(l * 0.25, h * 0.04, 0.07, bois('#d9a45a'), x * l, h * 0.42, 0));
  return g(o);
});

/* la foire */
const bande = (l, h, p, c1, c2, n, y, z) => Array.from({ length: n }, (_, i) => bo(l / n * 1.01, h, p, E(i % 2 ? c2 : c1, 'tissu'), -l / 2 + l / n * (i + 0.5), y || 0, z || 0, 0, 0.004));
D('cible-foraine', (t) => {
  const [l, h, p] = t, r = l / 2, o = [];
  [['#8a5430', 1], ['#fff6e6', 0.88], ['#e0262e', 0.68], ['#fff6e6', 0.46], ['#e0262e', 0.24]].forEach(([c, k], i) => o.push(cy(r * k, p * (0.6 + i * 0.1), i ? lis(c, 0.6) : bois(c), 0, 0, i * 0.012, [PI / 2, 0, 0])));
  o.push(bl(r * 0.09, r * 0.09, 0.05, met('#eab43a'), 0, 0, p * 0.56));
  for (let i = 0; i < 12; i++) o.push(nu(bl(0.02, 0.02, 0.012, met('#eab43a'), Math.cos(i / 12 * 2 * PI) * r * 0.94, Math.sin(i / 12 * 2 * PI) * r * 0.94, p * 0.32, 8)));
  return g(o);
});
D('boite-conserve', (t) => {
  const [l, h] = t, r = l / 2, i = (hz() * 6) | 0, o = [cy(r * 0.97, h * 0.94, met('#c4ccd6'), 0, 0, 0), cy(r, h * 0.56, pap(FETE[i]), 0, 0, 0), cy(r * 1.004, h * 0.12, pap('#fff6e6'), 0, -h * 0.06, 0)];
  for (const y of [-0.47, 0.47]) o.push(cy(r, h * 0.05, met('#9aa4b2'), 0, y * h, 0));
  o.push(nu(M(G.plaque([[0, 0.07], [0.02, 0.022], [0.066, 0.022], [0.028, -0.008], [0.042, -0.056], [0, -0.028], [-0.042, -0.056], [-0.028, -0.008], [-0.066, 0.022], [-0.02, 0.022]], 0.006, 0), lis('#ffd21e', 0.4), [0, h * 0.06, r * 1.0])));
  return g(o);
});
D('nounours', (t) => {
  const [l, h] = t, c = E('#c08048', 'poil'), cl = E('#f0cc96', 'poil'), o = [bl(l * 0.36, h * 0.27, l * 0.3, c, 0, -h * 0.14, 0, 20), bl(l * 0.34, h * 0.21, l * 0.3, c, 0, h * 0.23, 0.02, 20), bl(l * 0.17, h * 0.09, l * 0.14, cl, 0, h * 0.18, l * 0.28, 14), bl(l * 0.22, h * 0.17, 0.06, cl, 0, -h * 0.14, l * 0.27, 14), bl(0.035, 0.028, 0.025, lis(ENCRE, 1), 0, h * 0.21, l * 0.42, 8)];
  for (const q of [-1, 1]) o.push(bl(l * 0.13, h * 0.09, 0.06, c, q * l * 0.27, h * 0.41, 0, 12), nu(bl(l * 0.07, h * 0.045, 0.03, cl, q * l * 0.27, h * 0.41, 0.05, 8)), nu(bl(0.026, 0.034, 0.02, lis(ENCRE, 1), q * l * 0.13, h * 0.28, l * 0.29, 8)), bl(l * 0.15, h * 0.16, l * 0.15, c, q * l * 0.4, -h * 0.07, 0.04, 12), bl(l * 0.18, h * 0.11, l * 0.24, c, q * l * 0.24, -h * 0.39, l * 0.14, 12), nu(bl(l * 0.1, h * 0.07, 0.03, cl, q * l * 0.24, -h * 0.39, l * 0.38, 8)));
  for (const q of [-1, 1]) o.push(M(G.plaque([[0, 0], [q * 0.12, 0.06], [q * 0.12, -0.06]], 0.04, 0.01), lis('#e0262e'), [0, h * 0.04, l * 0.3])); o.push(bl(0.035, 0.035, 0.035, lis('#e0262e'), 0, h * 0.04, l * 0.34, 8));
  return g(o);
});
D('etal', (t) => { const [l, h, p] = t, o = [bo(l, h * 0.3, p, bois('#c4884e'), 0, h * 0.35, 0)]; o.push(...bande(l, h * 0.55, 0.04, '#e0262e', '#fff6e6', Math.max(6, Math.round(l / 0.3)), -h * 0.05, p * 0.49)); const n = Math.max(6, Math.round(l / 0.3)); for (let i = 0; i < n; i++) o.push(M(G.cylindre(l / n / 2, 0.04, 14, 0.006), E(i % 2 ? '#fff6e6' : '#e0262e', 'tissu'), [-l / 2 + l / n * (i + 0.5), -h * 0.32, p * 0.49], [PI / 2, 0, 0])); for (const x of [-0.46, 0.46]) o.push(bo(0.12, h, p * 0.8, bois('#8a5430'), x * l, 0, -p * 0.05)); return g(o); });
D('trampoline-forain', (t) => { const [l, h, p] = t, r = l / 2, o = [M(G.tore(r * 0.86, h * 0.34, 10, 32), lis('#2f7be0', 0.9), [0, h * 0.14, 0], [PI / 2, 0, 0], [1, p / l, 1]), M(G.cylindre(r * 0.82, h * 0.16, 28, 0.01), E('#2a2430', 'tissu'), [0, h * 0.1, 0], null, [1, 1, p / l]), nu(M(G.tore(r * 0.45, 0.018, 6, 28), lis('#ffd21e'), [0, h * 0.2, 0], [PI / 2, 0, 0], [1, p / l, 1]))]; for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; o.push(cy(0.05, h * 0.7, met('#c4c4d4'), Math.cos(a) * r * 0.82, -h * 0.2, Math.sin(a) * p * 0.41)); } return g(o); });
D('poteau-foire', (t) => { const [l, h, p] = t, o = [bo(l * 0.7, h, p * 0.7, bois('#a5612f'), 0, 0, 0)]; for (let i = 0; i < 4; i++) o.push(cy(l * 0.45, h * 0.11, pap(i % 2 ? '#fff6e6' : '#e0262e'), 0, -h * 0.36 + i * h * 0.22, 0)); o.push(bl(l * 0.55, l * 0.55, l * 0.55, met('#eab43a'), 0, h * 0.48, 0)); return g(o); });
D('bache-foraine', (t) => { const [l, h, p] = t, n = 8, o = bande(l, h * 0.94, p, '#e0262e', '#fff6e6', n, -h * 0.03, 0); o.push(cy(0.05, l * 1.06, bois('#8a5430'), 0, h * 0.47, 0, [0, 0, PI / 2])); for (const x of [-0.52, 0.52]) o.push(bl(0.09, 0.09, 0.09, met('#eab43a'), x * l, h * 0.47, 0, 10)); for (let i = 0; i < n; i++) o.push(M(G.cylindre(l / n / 2, p * 0.8, 14, 0.006), E(i % 2 ? '#fff6e6' : '#e0262e', 'tissu'), [-l / 2 + l / n * (i + 0.5), h * 0.38, p * 0.3], [PI / 2, 0, 0])); o.push(nu(M(G.plaque([[0, 0.24], [0.07, 0.075], [0.23, 0.075], [0.1, -0.03], [0.14, -0.19], [0, -0.095], [-0.14, -0.19], [-0.1, -0.03], [-0.23, 0.075], [-0.07, 0.075]], 0.01, 0), lis('#ffd21e', 0.4), [0, -h * 0.02, p * 0.56]))); return g(o); });

D('chandelle', (t, f, n) => FC.fabriques.bougie(t, f, n));
D('ballonnet', (t) => FC.fabriques['ballon-helium'](t));
})(typeof window !== 'undefined' ? window : globalThis);

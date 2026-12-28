/* Fracas · les objets, remodelés en rond. FC.modele(type, { taille, … }) → Group centré sur sa boîte (l × h × p de FC.types), encré, avec
   userData.etat (états visibles), userData.p (pivots nommés), userData.visage (témoins et munitions), userData.verre (pièces transparentes).
   La géométrie est fabriquée une fois par type et taille, puis partagée. Script classique, dépend de THREE et de fc-rendu-encre.js. */
(function (R) {
'use strict';
const FC = R.FC = R.FC || {}, T = R.THREE; if (!T) return;
const { G, M, g, E, piv, nu, ENCRE } = FC.outilsModele, PI = Math.PI;
const fin = (m, k) => { m.userData.id = 0.5; return m; };
const FAB = FC.fabriques = {};
const D = (noms, f) => { for (const n of noms.split(' ')) FAB[n] = f; };
FC.outilsModele.D = D;

/* ─── planches, clous, cerclages ─── */
const planche = (l, h, p, c, r) => { const b = G.boite(l, h, p, r == null ? Math.min(0.018, Math.min(l, h, p) * 0.3) : r); return M(b, E(c || 'bois', 'bois')); };
const clou = (x, y, z, r, rot) => nu(M(G.rivet(r || 0.014), E('#4a3b3a', 'metal'), [x, y, z], rot || [PI / 2, 0, 0]));
const boisVar = ['#b97a43', '#a96a36', '#c4884e', '#9f6030', '#b57440'];
const hz = FC.hasardRendu(5);

D('caisse petite-caisse', (t) => {
  const [l, h, p] = t, o = [], b = Math.min(l, h) * 0.13, ep = Math.min(0.05, l * 0.07); o.push(nu(M(G.boite(l - ep * 2, h - ep * 2, p - ep * 2, 0.004), E('#4a2a1a', 'bois'))));
  const face = (L, H, n) => { const f = [], w = (H - b * 0.4) / n; for (let i = 0; i < n; i++) { const q = planche(L - b * 0.5, w - 0.012, ep * 0.8, boisVar[(hz() * 5) | 0]); q.position.set(0, -H / 2 + b * 0.2 + w * (i + 0.5), 0); q.userData.hachure = 1; f.push(q); }
    for (const s of [-1, 1]) { const m = planche(L, b, ep, '#c98b50'); m.position.set(0, s * (H / 2 - b / 2), ep * 0.62); f.push(m); const v = planche(b, H - b * 2 + 0.01, ep, '#c08048'); v.position.set(s * (L / 2 - b / 2), 0, ep * 0.6); f.push(v); for (const q of [-1, 1]) f.push(clou(s * (L / 2 - b / 2), q * (H / 2 - b / 2), ep * 1.15, 0.016)); }
    const dl = Math.hypot(L - b * 2, H - b * 2), dd = planche(dl, b * 0.92, ep * 0.9, '#ca8d52'); dd.rotation.z = Math.atan2(H - b * 2, L - b * 2); dd.position.z = ep * 0.45; f.push(dd); return g(f); };
  const n = h > 0.6 ? 4 : 3; const F = [[0, 0, p / 2 - ep * 1.1, 0, l], [0, 0, -p / 2 + ep * 1.1, PI, l], [l / 2 - ep * 1.1, 0, 0, PI / 2, p], [-l / 2 + ep * 1.1, 0, 0, -PI / 2, p]];
  for (const [x, y, z, r, L] of F) { const f = face(L, h, n); f.position.set(x, y, z); f.rotation.y = r; o.push(f); }
  for (let i = 0; i < 4; i++) { const q = planche(l * 0.96, ep, p / 4 - 0.012, boisVar[i]); q.position.set(0, h / 2 - ep * 0.62, -p / 2 + p / 8 + i * p / 4); o.push(q); }
  return g(o);
});

/* lettres au pochoir, en barrettes (se déforment avec l'objet) */
const LET = { F: [[0, 0.5, 0.2, 1], [0.35, 0.92, 0.6, 0.18], [0.3, 0.55, 0.45, 0.18]], R: [[0, 0.5, 0.2, 1], [0.35, 0.92, 0.6, 0.18], [0.35, 0.5, 0.6, 0.18], [0.66, 0.72, 0.2, 0.5], [0.5, 0.22, 0.22, 0.52, -0.6]], A: [[0.05, 0.5, 0.2, 1], [0.6, 0.5, 0.2, 1], [0.33, 0.92, 0.6, 0.18], [0.33, 0.45, 0.5, 0.18]], G: [[0, 0.5, 0.2, 1], [0.35, 0.92, 0.6, 0.18], [0.35, 0.08, 0.6, 0.18], [0.62, 0.26, 0.2, 0.45], [0.5, 0.45, 0.35, 0.18]], I: [[0.3, 0.5, 0.2, 1]], N: [[0.05, 0.5, 0.2, 1], [0.6, 0.5, 0.2, 1], [0.33, 0.5, 0.2, 1.05, 0.45]], L: [[0, 0.5, 0.2, 1], [0.35, 0.08, 0.6, 0.18]], E: [[0, 0.5, 0.2, 1], [0.35, 0.92, 0.6, 0.18], [0.3, 0.5, 0.5, 0.18], [0.35, 0.08, 0.6, 0.18]] };
FC.lettres = (mot, H, coul, x0, y0, z) => { const o = [], pa = H * 0.78, W = mot.length * pa, c = E(coul, 'carton'); let k = 0; for (const lt of mot) { for (const [x, y, a, b, r] of LET[lt] || []) { const m = nu(M(new T.BoxGeometry(a * pa, b * H, 0.005), c, [x0 - W / 2 + k * pa + x * pa, y0 + (y - 0.5) * H, z])); if (r) m.rotation.z = -r; o.push(m); } k++; } for (const q of [-1, 1]) o.push(nu(M(new T.BoxGeometry(W * 1.06, H * 0.14, 0.005), c, [x0 - pa * 0.1, y0 + q * H * 0.85, z]))); return o; };

/* le tampon « FRAGILE » : lettres pleines, deux filets, deux verres */
let tamp = null; const tampon = () => { if (tamp || typeof document === 'undefined' || !document.fonts) return tamp; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 768; c.height = 276; const R1 = '#b5181a'; x.strokeStyle = x.fillStyle = R1; x.lineWidth = 13; x.lineJoin = 'round'; x.strokeRect(12, 12, 744, 252); x.font = '178px "Bangers", "Lilita One", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText('FRAGILE').width, k = Math.min(1.15, 545 / w); x.save(); x.translate(384, 146); x.scale(k, 1.05); x.fillText('FRAGILE', 0, 0); x.restore(); for (const q of [62, 706]) { x.beginPath(); x.moveTo(q - 27, 62); x.lineTo(q + 27, 62); x.quadraticCurveTo(q + 26, 132, q + 5, 138); x.lineTo(q + 5, 196); x.lineTo(q + 24, 208); x.lineTo(q - 24, 208); x.lineTo(q - 5, 196); x.lineTo(q - 5, 138); x.quadraticCurveTo(q - 26, 132, q - 27, 62); x.fill(); } x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { x.globalAlpha = 0.9; x.beginPath(); x.arc(hz() * 768, hz() * 276, hz() * hz() * 4.2, 0, 7); x.fill(); } tamp = new T.CanvasTexture(c); tamp.colorSpace = T.NoColorSpace; tamp.anisotropy = 4; return tamp; };
const carton = (t, f) => {
  const [l, h, p] = t, o = [], c = '#d39c60', s = 9; o.push(M(G.boite(l * 0.985, h * 0.97, p * 0.985, 0.022, s), E(c, 'carton'), [0, -h * 0.012, 0]));
  const plat = (L, W, ep) => G.boite(L, ep, W, 0.006, 7);
  // rabats : deux longs qui se rejoignent, entrouverts
  for (const q of [-1, 1]) { const r = g([M(plat(l * 0.99, p * 0.5, 0.018), E('#dba86c', 'carton'), [0, 0, -q * p * 0.245])]); r.position.set(0, h / 2 - 0.006, q * p * 0.49); r.rotation.x = q * (0.05 + 0.05 * hz()); o.push(r); }
  o.push(nu(M(G.boite(l * 0.995, 0.012, p * 0.13, 0.004, 5), E('#ecc98c', 'papier', { brillance: 0.5 }), [0, h / 2 + 0.018, 0])));
  for (const q of [-1, 1]) o.push(nu(M(G.boite(0.008, h * 0.26, p * 0.13, 0.003, 3), E('#ecc98c', 'papier', { brillance: 0.5 }), [q * l * 0.4955, h * 0.365, 0])));
  // imprimés : flèches « haut » et filet
  const fl = [[-0.032, -0.07], [0.032, -0.07], [0.032, 0.01], [0.072, 0.01], [0, 0.085], [-0.072, 0.01], [-0.032, 0.01]]; const e = Math.min(1, h * 1.2);
  for (const [z, r] of [[p * 0.494, 0], [-p * 0.494, PI]]) for (const q of [-1, 1]) o.push(nu(M(G.plaque(fl, 0.006, 0), E('#5d3417', 'carton'), [q * 0.09 * e + l * 0.26 * (r ? -1 : 1), -h * 0.22, z], [0, r, 0], [e, e, 1])));
  const et = tampon(); if (et) { const L = Math.min(l * 0.86, h * 1.5), H = L * 0.36; const c0 = Math.min(p * 0.86, h * 1.5); o.push(...FC.etiquettes(et, [[L, H, [0, h * 0.13, p * 0.4955]], [c0, c0 * 0.36, [l * 0.4955, h * 0.13, 0], PI / 2], [c0, c0 * 0.36, [-l * 0.4955, h * 0.13, 0], -PI / 2]])); }
  for (const [z, r] of [[p * 0.494, 0]]) o.push(nu(M(G.boite(l * 0.30, 0.012, 0.006, 0.002), E('#5d3417', 'carton'), [l * 0.26, -h * 0.35, z])));
  return g(o);
};
D('carton grand-carton', carton);

D('planche trappe bascule rampe', (t) => { const [l, h, p] = t, o = [], n = Math.max(2, Math.round(p / 0.3)), w = p / n; for (let i = 0; i < n; i++) { const q = planche(l * (0.985 + 0.015 * hz()), h * 0.72, w - 0.012, boisVar[i % 5]); q.position.set(0, h * 0.13, -p / 2 + w * (i + 0.5)); o.push(q); } for (const x of l > 1 ? [-0.36, 0.36] : [0]) { o.push(M(G.boite(0.1, h * 0.34, p * 0.96, 0.012), E('#8a5430', 'bois'), [x * l, -h * 0.33, 0])); for (let i = 0; i < n; i++) o.push(clou(x * l, h * 0.49, -p / 2 + w * (i + 0.5), 0.016, [0, 0, 0])); } return g(o); });
D('poutre piquet domino', (t) => { const [l, h, p] = t; const o = [M(G.boite(l, h, p, Math.min(l, p) * 0.10), E('#a8693a', 'bois'))]; o[0].userData.hachure = 1; if (h > 1.2) for (const y of [-0.36, 0.36]) { o.push(M(G.boite(l * 1.05, 0.09, p * 1.05, 0.012), E('acier', 'metal'), [0, y * h, 0])); for (const x of [-0.3, 0.3]) o.push(clou(x * l, y * h, p * 0.53, 0.018)); } return g(o); });
D('domino', (t) => { const [l, h, p] = t, o = [M(G.boite(l, h, p, 0.05), E('creme', 'lisse', { brillance: 0.85 }))]; o.push(nu(M(G.boite(l * 0.8, 0.02, 0.01, 0.004), E(ENCRE), [0, 0, p / 2 + 0.002]))); const pt = [[[-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1]]]; [0.25, -0.25].forEach((y, k) => { for (const [a, b] of pt[k]) o.push(nu(M(G.boule(0.045, 0.045, 0.014, 12), E(ENCRE, 'lisse', { brillance: 0.9 }), [a * l * 0.24, y * h + b * h * 0.12, p / 2]))); }); return g(o); });
D('etagere', (t) => {
  const [l, h, p] = t, o = [], n = 3, w = p / n; for (let i = 0; i < n; i++) { const q = planche(l, h * 0.74, w - 0.014, boisVar[i]); q.position.set((hz() - 0.5) * 0.03, h * 0.12, -p / 2 + w * (i + 0.5)); o.push(q); }
  o.push(M(G.boite(l * 0.97, h * 0.6, 0.12, 0.014), E('#8f5830', 'bois'), [0, -h * 0.35, p * 0.36]), M(G.boite(l * 0.97, h * 0.6, 0.12, 0.014), E('#8f5830', 'bois'), [0, -h * 0.35, -p * 0.36]));
  for (const x of [-0.36, 0.36]) { const X = x * l; o.push(M(G.boite(0.15, 0.95, 0.15, 0.02), E('#99602f', 'bois'), [X, -0.52, -p * 0.40])); const j = M(G.boite(0.13, p * 0.98, 0.13, 0.02), E('#a56a38', 'bois'), [X, -0.44, -p * 0.02]); j.rotation.x = 0.80; o.push(j); o.push(M(G.boite(0.19, 0.12, 0.17, 0.016), E('acier', 'metal'), [X, -h * 0.5 - 0.02, p * 0.33])); for (const q of [-0.05, 0.05]) o.push(clou(X + q, -h * 0.5 - 0.02, p * 0.33 + 0.09, 0.018)); o.push(M(G.boite(0.19, 0.13, 0.17, 0.016), E('acier', 'metal'), [X, -0.88, -p * 0.40]), clou(X, -0.88, -p * 0.40 + 0.09, 0.022)); }
  // la nappe brodée de tante Odette ? non : juste deux cordelettes qui pendent
  return g(o);
});

D('coffre', (t, fi) => {
  const [l, h, p] = t, o = [], hb = h * 0.54, or = E('#f6bf34', 'metal'), orF = E('#d99a22', 'metal'), bo = E('#a3521f', 'bois', { brillance: 0.35 });
  const y0 = -h / 2; for (let i = 0; i < 3; i++) o.push(M(G.boite(l * 0.97, hb / 3 - 0.008, p * 0.95, 0.02), bo, [0, y0 + hb * (i + 0.5) / 3, 0]));
  for (const x of [-0.46, 0.46]) o.push(M(G.boite(0.10, hb * 1.0, p * 1.0, 0.018), or, [x * l, y0 + hb / 2, 0])); o.push(M(G.boite(l * 1.0, 0.075, p * 1.0, 0.018), or, [0, y0 + 0.04, 0]), M(G.boite(l * 1.0, 0.07, p * 1.0, 0.018), or, [0, y0 + hb - 0.035, 0]));
  for (const x of [-0.46, -0.2, 0.2, 0.46]) for (const y of [0.04, hb - 0.035]) o.push(nu(M(G.rivet(0.02), orF, [x * l, y0 + y, p * 0.5], [PI / 2, 0, 0])));
  // trésor (caché sous le couvercle)
  const tas = []; for (let i = 0; i < (fi && fi.vide ? 9 : 26); i++) { const a = hz() * 6.28, r = fi && fi.vide ? 0.36 + 0.07 * hz() : Math.sqrt(hz()) * 0.42; tas.push(M(G.cylindre(0.055, 0.016, 12, 0.004), E('#ffd23c', 'metal'), [Math.cos(a) * r * l, y0 + hb - 0.05 + 0.09 * (1 - r * 2) + hz() * 0.03, Math.sin(a) * r * p * 0.9], [hz() * 0.9 - 0.45, 0, hz() * 0.9 - 0.45])); } tas.push(M(G.boule(0.06, 0.05, 0.06, 6), E('#e0245a', 'lisse', { brillance: 1 }), [-0.14, y0 + hb + 0.05, 0.05]), M(G.boule(0.05, 0.045, 0.05, 6), E('#28b7d8', 'lisse', { brillance: 1 }), [0.2, y0 + hb + 0.03, 0.08])); o.push(...tas.map(nu));
  o.push(nu(M(G.boite(l * 0.86, 0.02, p * 0.82, 0.004), E('#5a1624', 'tissu'), [0, y0 + hb * 0.72, 0])));
  // couvercle bombé
  const hc = h - hb, c = [], prof = (r) => { const s = new T.Shape(); s.moveTo(-p / 2 * r, 0); for (let i = 0; i <= 10; i++) { const a = PI - i / 10 * PI; s.lineTo(Math.cos(a) * p / 2 * r, Math.sin(a) * hc * r); } s.closePath(); return s; }; const tr = (geo) => { geo.rotateY(PI / 2); return geo; };
  c.push(M(tr(G.plaque(prof(0.96), l * 0.96, 0.02)), bo, [0, 0, p / 2])); for (const x of [-0.46, 0, 0.46]) c.push(M(tr(G.plaque(prof(1.0), x ? 0.10 : 0.13, 0.016)), or, [x * l, 0, p / 2])); c.push(M(G.boite(l, 0.07, p * 1.0, 0.018), or, [0, 0.03, p / 2]));
  for (const x of [-0.46, 0.46]) for (const a of [0.5, 1.1, 1.7]) c.push(nu(M(G.rivet(0.02), orF, [x * l, Math.sin(a) * hc, p / 2 + Math.cos(a) * p / 2], [PI / 2 - a, 0, 0])));
  const s = new T.Shape(); s.moveTo(-0.09, 0.09); s.lineTo(0.09, 0.09); s.lineTo(0.10, -0.03); s.quadraticCurveTo(0.09, -0.11, 0, -0.13); s.quadraticCurveTo(-0.09, -0.11, -0.10, -0.03); s.closePath(); c.push(M(G.plaque(s, 0.05, 0.014), E('#ffd95a', 'metal'), [0, 0.0, p + 0.025]), nu(M(G.boule(0.024, 0.024, 0.012, 10), E(ENCRE), [0, 0.012, p + 0.052])), nu(M(G.boite(0.02, 0.06, 0.012, 0.004), E(ENCRE), [0, -0.03, p + 0.052])));
  o.push(piv('couvercle', [0, y0 + hb, -p / 2], c)); for (const x of [-1, 1]) o.push(M(G.tore(0.07, 0.016, 8, 16), or, [x * (l / 2 + 0.02), y0 + hb * 0.55, 0], [0, PI / 2, 0]));
  return g(o);
});

/* aquarium : la cuve seule (cornières, fond, gravier, plantes, petit château) ; verre et eau viennent de fc-rendu-monde.js */
D('aquarium aquarium-odette', (t) => {
  const [l, h, p] = t, o = [], K = [], c = E('#c9f4fa', 'lisse', { brillance: 1, lumineux: 0.55 }), e = 0.046, X = l / 2 - e / 2, Y = h / 2 - e / 2, Z = p / 2 - e / 2; for (const a of [-1, 1]) for (const b of [-1, 1]) { K.push(M(G.boite(l, e, e, 0.008), c, [0, a * Y, b * Z]), M(G.boite(e, h, e, 0.008), c, [a * X, 0, b * Z]), M(G.boite(e, e, p, 0.008), c, [a * X, b * Y, 0])); } const ca = piv('cadre', [0, 0, 0], K); ca.userData.gras = 0.24; o.push(ca);
  o.push(M(G.boite(l * 0.985, 0.03, p * 0.97, 0.008), E('#7fb9b4', 'lisse'), [0, -h / 2 + 0.02, 0]));
  const gr = new T.PlaneGeometry(l * 0.96, p * 0.92, 26, 9).rotateX(-PI / 2), P = gr.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, 0.055 + 0.030 * Math.sin(P.getX(i) * 5) + 0.022 * Math.sin(P.getZ(i) * 9 + P.getX(i) * 3) + 0.014 * hz()); gr.computeVertexNormals(); o.push(nu(M(gr, E('#e2b36a', 'pierre'), [0, -h / 2 + 0.03, 0])));
  const cail = ['#f2d9a4', '#d98a5a', '#9ad0d8', '#f7efe0', '#c46a7c']; for (let i = 0; i < 16; i++) o.push(M(G.boule(0.03 + hz() * 0.03, 0.02 + hz() * 0.02, 0.03 + hz() * 0.02, 9), E(cail[i % 5], 'lisse', { brillance: 0.6 }), [(hz() - 0.5) * l * 0.88, -h / 2 + 0.10, (hz() - 0.35) * p * 0.75]));
  const al = (x, z, n, H, col) => { const f = []; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 0.28, k = H * (0.7 + 0.3 * hz()); f.push(M(G.tube([[0, 0, 0], [a * 0.12 + 0.03, k * 0.4, 0.02], [a * 0.30 - 0.03, k * 0.75, 0], [a * 0.42 + 0.02, k, 0.01]], (q) => 0.032 * Math.sin(Math.min(1, q * 1.1 + 0.18) * 3.0) + 0.004, 14, 6), E(col, 'lisse', { brillance: 0.4 }), [i * 0.03 - n * 0.015, 0, (i % 2) * 0.05], null, [1, 1, 0.5])); } return piv('algue' + x.toFixed(1), [x, -h / 2 + 0.07, z], f); };
  o.push(al(-l * 0.40, -p * 0.14, 5, h * 0.52, '#3fae4a'), al(l * 0.36, -p * 0.22, 5, h * 0.62, '#58b83c'), al(l * 0.20, p * 0.10, 3, h * 0.26, '#e0567a'));
  // le petit château, inévitable
  const ch = E('#f0b8c4', 'pierre'), to = E('#8f6ad0', 'lisse', { brillance: 0.5 }), q = Math.min(1, h / 1.2); const tr = (x, H, r) => [M(G.tour([[0, 0], [r, 0], [r, H], [r * 1.22, H + 0.02], [r * 1.22, H + 0.07], [0, H + 0.07]], 14, 0.008), ch, [x, 0, 0]), M(G.tour([[r * 1.3, 0], [0.012, 0.17], [0, 0.17]], 14, 0.004), to, [x, H + 0.07, 0])]; const cg = g([...tr(-0.13, 0.22, 0.06), ...tr(0.12, 0.30, 0.065), M(G.boite(0.26, 0.17, 0.10, 0.01), ch, [0, 0.085, 0]), nu(M(G.boule(0.036, 0.055, 0.02, 12), E(ENCRE), [0, 0.05, 0.05]))]); cg.position.set(-l * 0.20, -h / 2 + 0.07, -p * 0.12); cg.scale.setScalar(q); o.push(cg);
  return g(o);
});

/* ─── visages : yeux ronds, paupières, sourcils, bouches à changer ───
   visage({ e: écart, r: rayon d'œil, y, z, sourcil: couleur, peau: couleur, bouche:[x,y,z,échelle], bec: true (pas de bouche) }) */
const BOUCHES = {
  sourire: (k) => { const s = new T.Shape(); s.moveTo(-0.5, 0.12); s.quadraticCurveTo(0, -0.02, 0.5, 0.12); s.quadraticCurveTo(0.34, -0.5, 0, -0.5); s.quadraticCurveTo(-0.34, -0.5, -0.5, 0.12); const l = new T.Shape(); l.moveTo(-0.26, -0.33); l.quadraticCurveTo(0, -0.12, 0.26, -0.33); l.quadraticCurveTo(0, -0.56, -0.26, -0.33); const d = new T.Shape(); d.moveTo(-0.44, 0.08); d.quadraticCurveTo(0, -0.05, 0.44, 0.08); d.lineTo(0.40, -0.03); d.quadraticCurveTo(0, -0.17, -0.40, -0.03); return [[s, '#4b0d16', 0], [l, '#f0606c', 1], [d, '#fffaf0', 1]]; },
  grr: () => { const s = new T.Shape(); s.moveTo(-0.5, -0.2); s.quadraticCurveTo(-0.4, 0.2, 0, 0.22); s.quadraticCurveTo(0.4, 0.2, 0.5, -0.2); s.quadraticCurveTo(0.3, -0.24, 0, -0.18); s.quadraticCurveTo(-0.3, -0.24, -0.5, -0.2); const r = [[s, '#2a0a10', 0]]; for (let i = 0; i < 5; i++) for (const q of [0, 1]) { const x = -0.36 + i * 0.18, w = 0.078, h = 0.15 - Math.abs(i - 2) * 0.018, y = q ? -0.165 + (i === 2 ? 0.02 : 0) : 0.02; const d = new T.Shape(); d.moveTo(x - w, y); d.lineTo(x + w, y); d.lineTo(x + w, y + h); d.lineTo(x - w, y + h); r.push([d, '#fffaf0', 1]); } return r; },
  cri: () => { const s = new T.Shape(); s.absellipse(0, -0.06, 0.30, 0.42, 0, PI * 2); const l = new T.Shape(); l.absellipse(0, -0.32, 0.18, 0.13, 0, PI * 2); return [[s, '#4b0d16', 0], [l, '#f0606c', 1]]; },
  peur: () => { const s = new T.Shape(); s.moveTo(-0.48, -0.1); s.bezierCurveTo(-0.42, 0.24, 0.42, 0.24, 0.48, -0.1); s.bezierCurveTo(0.3, -0.34, 0.15, -0.16, 0, -0.26); s.bezierCurveTo(-0.15, -0.16, -0.3, -0.34, -0.48, -0.1); const r = [[s, '#4b0d16', 0]]; for (let i = 0; i < 5; i++) { const x = -0.3 + i * 0.15, d = new T.Shape(); d.moveTo(x - 0.066, 0.02); d.lineTo(x + 0.066, 0.02); d.lineTo(x + 0.062, 0.12 - Math.abs(i - 2) * 0.02); d.lineTo(x - 0.062, 0.12 - Math.abs(i - 2) * 0.02); r.push([d, '#fffaf0', 1]); } return r; },
  moue: () => { const s = new T.Shape(); s.moveTo(-0.3, -0.06); s.quadraticCurveTo(0, 0.12, 0.3, -0.06); s.quadraticCurveTo(0, 0.04, -0.3, -0.06); return [[s, ENCRE, 0]]; },
  rond: () => { const s = new T.Shape(); s.absellipse(0, 0, 0.13, 0.17, 0, PI * 2); return [[s, '#4b0d16', 0]]; },
};
const visage = FC.visage = function (v) {
  const o = [], r = v.r, e = v.e; const bl = E('#fffdf6', 'lisse', { lumineux: 0.72, brillance: 0 }), no = E(ENCRE, 'lisse', { brillance: 0 }), pe = E(v.peau || '#ffffff', v.matPeau || 'lisse', { brillance: v.bri == null ? 0.2 : v.bri });
  for (const s of [-1, 1]) { const x = s * e, k = v.tourne || 0; const oe = piv('oeil' + s, [x, v.y, v.z], [fin(M(G.boule(r, r * (v.haut || 1.18), r * 0.62, 20), bl))]); oe.rotation.y = s * k; oe.userData.gras = 0.8;
    const pu = piv('pupille' + s, [0, 0, 0], [nu(M(G.boule(r * 0.40, r * 0.48, r * 0.14, 14), no, [0, 0, r * 0.60])), nu(M(G.boule(r * 0.13, r * 0.13, r * 0.08, 8), E('#ffffff', 'lumineux'), [-r * 0.12, r * 0.17, r * 0.72]))]); oe.add(pu);
    const pa = piv('paupiere' + s, [0, 0, 0], [nu(M(new T.SphereGeometry(r * 1.07, 18, 9, 0, PI * 2, 0, PI / 2).scale(1, (v.haut || 1.18), 0.72), pe))]); pa.rotation.x = -0.9; oe.add(pa);
    if (v.sourcil) o.push(piv('sourcil' + s, [x, v.y + r * 1.62, v.z + r * 0.42], [M(G.tube([[-r * 0.85, -r * 0.05, 0], [0, r * 0.14, r * 0.12], [r * 0.85, -r * 0.05, 0]], (t) => r * 0.21 * (1 - Math.abs(t * 2 - 1) * 0.45), 8, 7), E(v.sourcil, v.sourcilMat || 'plume'))]));
    o.push(oe); }
  if (v.bouche) for (const n of Object.keys(BOUCHES)) { const b = BOUCHES[n]().map(([s, c, k]) => nu(M(G.plaque(s, 0.05, 0), E(c, 'lisse', { brillance: 0, lumineux: 0.5 }), [0, 0, k ? 0.03 : 0]))); b[0].userData.sansTrait = false; const m = piv('bouche-' + n, v.bouche.slice(0, 3), b); m.scale.set(v.bouche[3], v.bouche[3], v.bouche[3] * (v.bouche[4] || 1)); if (v.bouche[5]) m.rotation.x = v.bouche[5]; m.visible = n === 'moue'; o.push(m); }
  return o;
};
/* animation d'un visage : v = FC.animVisage(modele) ; v.expression('peur') ; v.regarder(x, y) (-1..1) ; v.maj(dt) */
const EXPR = { calme: [0.42, 0, 0.1, 'moue', 1], curieux: [0.15, 0.10, 0.35, 'rond', 1.02], peur: [-0.05, 0.42, 0.55, 'peur', 1.22], panique: [-0.05, 0.5, 0.75, 'cri', 1.32], colere: [0.55, -0.45, -0.28, 'grr', 1], content: [0.25, 0.10, 0.45, 'sourire', 1.05], rire: [1.25, 0.15, 0.5, 'sourire', 1.05], sonne: [0.7, 0.3, 0.2, 'rond', 1.1], vexe: [0.75, -0.30, -0.15, 'moue', 0.95], dort: [1.5, 0.05, 0.0, 'rond', 1], snob: [0.95, 0.12, 0.5, 'moue', 1], froid: [0.1, 0.42, 0.45, 'peur', 1.1], amour: [0.4, 0.2, 0.5, 'sourire', 1.15], choc: [-0.1, 0.45, 0.9, 'cri', 1.4] };
FC.animVisage = function (mod) {
  const p = mod.userData.p; if (!p || !p.oeil1) return null; const et = { p: 0.3, a: 0, h: 0, e: 1, x: 0, y: 0 }, bu = Object.assign({}, et); let cl = 1 + Math.random() * 3, f = 0, nom = '', bx = 0, by = 0, tour = 0; const base = {}; for (const s of [-1, 1]) { base[s] = { oy: p['oeil' + s].scale.clone(), sy: p['sourcil' + s] ? p['sourcil' + s].position.y : 0 }; } const bb = {}; for (const n in BOUCHES) if (p['bouche-' + n]) bb[n] = p['bouche-' + n].scale.clone(); let bo = 0, bN = 'moue';
  const v = { expression(n) { if (n === nom || !EXPR[n]) return; nom = n; const e = EXPR[n]; bu.p = e[0]; bu.a = e[1]; bu.h = e[2]; bu.e = e[4]; if (e[3] !== bN) { bN = e[3]; bo = 0; } for (const k in bb) p['bouche-' + k].visible = k === bN; }, get nom() { return nom; }, regarder(x, y) { bx = Math.max(-1, Math.min(1, x)); by = Math.max(-1, Math.min(1, y)); },
    maj(dt) { cl -= dt; if (cl < 0) { cl = 1.6 + Math.random() * 3.4; f = 1; } f = Math.max(0, f - dt * 7); tour += dt; const k = 1 - Math.exp(-14 * dt); for (const c of ['p', 'a', 'h', 'e']) et[c] += (bu[c] - et[c]) * k; et.x += (bx - et.x) * k; et.y += (by - et.y) * k; bo += (1 - bo) * (1 - Math.exp(-11 * dt)); const reb = 1 + Math.sin(bo * 3.1416) * 0.35;
      for (const s of [-1, 1]) { const oe = p['oeil' + s], pu = p['pupille' + s], pa = p['paupiere' + s], so = p['sourcil' + s]; const sz = et.e * (nom === 'sonne' ? 1 + 0.12 * s * Math.sin(tour * 9) : 1); oe.scale.copy(base[s].oy).multiplyScalar(sz); let gx = et.x, gy = et.y; if (nom === 'sonne') { gx = Math.cos(tour * 8 + s) * 0.8; gy = Math.sin(tour * 8 + s) * 0.8; } pu.rotation.set(-gy * 0.50, gx * 0.58, 0); const pt = nom === 'peur' || nom === 'panique' || nom === 'choc' ? 0.62 : 1; pu.scale.set(pt, pt, 1); pa.rotation.x = -1.05 + Math.min(1.75, Math.max(et.p, f * 2.2)) * 0.95 + 0.0; if (so) { so.position.y = base[s].sy + et.h * oe.userData.ry * 0.7; so.rotation.z = s * -et.a; } }
      for (const n in bb) if (p['bouche-' + n].visible) { const q = bb[n]; p['bouche-' + n].scale.set(q.x * (2 - reb) , q.y * reb, q.z); if (nom === 'rire' || nom === 'peur' || nom === 'froid') p['bouche-' + n].scale.y *= 1 + 0.10 * Math.sin(tour * (nom === 'rire' ? 16 : 40)); } } };
  for (const s of [-1, 1]) if (!p['oeil' + s].userData.ry) p['oeil' + s].userData.ry = mod.userData.rOeil || 0.06; v.expression('calme'); return v;
};

/* ─── témoins ─── */
D('nain', (t) => {
  const e = t[1] / 1.25, o = [], bleu = E('#3f73b8', 'tissu'), rouge = E('#d8242c', 'tissu', { brillance: 0.25 }), brun = E('#8a5230', 'tissu'), peau = E('#f7b48c', 'peau', { brillance: 0.25 }), barbe = E('#fbf8f0', 'plume'), bot = E('#7b4322', 'lisse', { brillance: 0.55 });
  for (const s of [-1, 1]) { o.push(M(G.boule(0.105, 0.075, 0.165, 18, (v) => { if (v.y < -0.03) v.y = -0.03 + (v.y + 0.03) * 0.2; }), bot, [s * 0.115, -0.58, 0.055], [0, s * 0.35, 0])); o.push(M(G.boite(0.17, 0.028, 0.29, 0.012), E('#4a2716'), [s * 0.115, -0.61, 0.055], [0, s * 0.35, 0])); o.push(M(G.tour([[0.07, -0.13], [0.10, -0.10], [0.105, 0.05], [0.09, 0.13]], 16), brun, [s * 0.105, -0.44, 0])); o.push(M(G.tour([[0.09, -0.02], [0.112, 0], [0.09, 0.03]], 16, 0.01), bot, [s * 0.112, -0.52, 0.0])); }
  o.push(M(G.tour([[0.0, -0.02], [0.20, -0.02], [0.262, 0.0], [0.255, 0.08, 'rond'], [0.235, 0.2, 'rond'], [0.17, 0.33, 'rond'], [0.10, 0.38]], 26), bleu, [0, -0.39, 0], [0, 0, 0], [1, 1, 0.86])); o.push(M(G.tour([[0.245, -0.028], [0.262, -0.022], [0.262, 0.022], [0.245, 0.028]], 26, 0.006), E('#6b3a1e', 'lisse', { brillance: 0.5 }), [0, -0.245, 0], null, [1, 1, 0.87])); o.push(M(G.plaque([[-0.055, -0.045], [0.055, -0.045], [0.055, 0.045], [-0.055, 0.045]], 0.025, 0.008), E('laiton', 'metal'), [0, -0.245, 0.225]), nu(M(G.boite(0.05, 0.04, 0.012, 0.004), E('#6b3a1e'), [0, -0.245, 0.236])));
  // tête, oreilles, joues, nez
  const te = [M(G.boule(0.165, 0.155, 0.155, 22), peau, [0, 0.10, 0]), M(G.boule(0.045, 0.06, 0.03, 12), peau, [-0.165, 0.10, 0.0], [0, 0.4, 0]), M(G.boule(0.045, 0.06, 0.03, 12), peau, [0.165, 0.10, 0.0], [0, -0.4, 0])];
  te.push(M(G.boule(0.058, 0.052, 0.058, 16), E('#f58a6c', 'peau', { brillance: 0.7 }), [0, 0.078, 0.190]));
  // barbe en mèches
  te.push(M(G.boule(0.165, 0.17, 0.10, 20, (v) => { const k = Math.max(0, -v.y); v.x *= 1 - k * 2.6; v.x += Math.sin(v.y * 60) * 0.006; v.z += Math.sin(v.x * 70) * 0.008; }), barbe, [0, -0.065, 0.085], [0.12, 0, 0])); for (const [x, y, r] of [[-0.12, 0.0, 0.5], [0.12, 0.0, -0.5], [-0.065, -0.10, 0.22], [0.065, -0.10, -0.22], [0, -0.13, 0]]) te.push(M(G.tube([[0, 0.09, 0], [0.012, 0, 0.022], [0, -0.09, 0.0]], (q) => 0.046 * (1 - q * 0.82), 10, 9), barbe, [x, y, 0.135], [0.1, 0, r]));
  for (const s of [-1, 1]) te.push(M(G.tube([[0, 0.0, 0], [s * 0.06, -0.012, 0.012], [s * 0.115, 0.018, -0.02]], (q) => 0.036 * (1 - q * 0.75), 8, 9), barbe, [s * 0.008, 0.035, 0.185]));
  te.push(...visage({ e: 0.066, r: 0.058, y: 0.150, z: 0.128, sourcil: '#fbf8f0', peau: '#f0a27c', tourne: 0.16, bouche: [0, -0.030, 0.196, 0.15] }));
  // bonnet qui retombe
  const bonnet = piv('bonnet', [0, 0.232, -0.022], [M(G.tube([[0, 0.0, 0], [0, 0.14, -0.006], [-0.02, 0.28, -0.012], [-0.075, 0.375, 0]], (q) => 0.170 * Math.pow(1 - q, 0.86) + 0.014, 22, 20, { ouvert: true }), rouge), M(G.tore(0.158, 0.032, 10, 28), rouge, [0, 0.0, 0], [PI / 2 + 0.16, 0, 0]), M(G.boule(0.030, 0.03, 0.03, 12), rouge, [-0.088, 0.40, 0])]);
  te.push(bonnet); o.push(piv('tete', [0, 0.02, 0], te));
  const main = (p, dir, up, s, poing) => { const f = new T.Vector3(...dir).normalize(), u = new T.Vector3(...up), x = new T.Vector3().crossVectors(f, u).normalize(), n = new T.Vector3().crossVectors(x, f), at = (a, b, c) => [p[0] + f.x * a + x.x * b + n.x * c, p[1] + f.y * a + x.y * b + n.y * c, p[2] + f.z * a + x.z * b + n.z * c], l = [M(G.boule(0.062, 0.058, 0.056, 14), peau, p)]; for (let i = 0; i < 4; i++) { const b = (i - 1.5) * 0.029; l.push(poing ? M(G.boule(0.021, 0.024, 0.024, 9), peau, at(0.045, b, 0.018)) : M(G.tube([at(0.03, b, 0.0), at(0.075, b * 1.15, 0.006), at(0.112 - Math.abs(i - 1.5) * 0.008, b * 1.25, -0.010)], (k) => 0.0185 - k * 0.004, 4, 6), peau)); } l.push(M(G.tube([at(0.0, -s * 0.045, 0.02), at(0.04, -s * 0.068, 0.03), at(poing ? 0.052 : 0.075, -s * (poing ? 0.03 : 0.062), 0.034)], 0.019, 7, 8), peau)); return l; };
  const doigt = (a, b) => M(G.tube([a, a.map((v, i) => (v + b[i]) / 2), b], 0.019, 6, 8), peau);
  const bras = (nom, f) => { const l = []; for (const s of [-1, 1]) { const { c, w, h, d, u, p, plus } = f(s); l.push(M(G.tube([[s * 0.165, -0.065, 0.015], [(s * 0.165 + c[0]) / 2 + s * 0.02, (-0.065 + c[1]) / 2 + 0.018, (0.015 + c[2]) / 2], c, [(c[0] + w[0]) / 2, (c[1] + w[1]) / 2, (c[2] + w[2]) / 2], w], (k) => 0.074 - 0.014 * k, 20, 12), bleu), M(G.boule(0.066, 0.066, 0.066, 14), E('#fff3dc', 'tissu'), w), ...main(h, d, u, s, p)); if (plus) l.push(...plus); } const g0 = piv('bras-' + nom, [0, 0, 0], l); g0.visible = nom === 'hanches'; o.push(g0); };
  bras('hanches', (s) => ({ c: [s * 0.385, -0.215, -0.02], w: [s * 0.275, -0.285, 0.115], h: [s * 0.235, -0.275, 0.165], d: [-s * 0.7, -0.15, 0.6], u: [0, 1, 0.2], p: 1 }));
  bras('bouche', (s) => ({ c: [s * 0.285, -0.265, 0.165], w: [s * 0.135, -0.135, 0.262], h: [s * 0.088, -0.075, 0.272], d: [-s * 0.55, 0.85, 0.12], u: [0, 0.1, 1] }));
  bras('oreilles', (s) => ({ c: [s * 0.425, -0.075, 0.05], w: [s * 0.315, 0.085, 0.055], h: [s * 0.272, 0.118, 0.05], d: [-s, 0.1, 0], u: [0, 1, 0], p: 1, plus: [doigt([s * 0.245, 0.125, 0.05], [s * 0.165, 0.118, 0.03])] }));
  bras('bravo', (s) => ({ c: [s * 0.330, 0.03, 0.02], w: [s * 0.345, 0.255, 0.045], h: [s * 0.350, 0.325, 0.05], d: [0, 1, 0], u: [0, 0, 1], p: 1 }));
  const r = g(o); r.userData.rOeil = 0.05; r.scale.setScalar(e); return g([r]);
});

D('canard', (t) => {
  const o = [], j = E('#ffcd14', 'lisse', { brillance: 0.95 }), be = E('#f4701c', 'lisse', { brillance: 0.8 });
  o.push(M(G.boule(0.255, 0.185, 0.29, 28, (v) => { const q = Math.max(0, -v.z - 0.10); v.y += q * q * 6.5 + (v.z < -0.15 ? 0.02 : 0); v.x *= 1 - q * 1.7; if (v.y < -0.13) v.y = -0.13 + (v.y + 0.13) * 0.35; if (v.z > 0.1 && v.y > 0) v.y += (v.z - 0.1) * 0.15; }), j, [0, -0.115, 0]));
  for (const s of [-1, 1]) { const a = new T.Shape(); a.moveTo(0.10, 0.02); a.bezierCurveTo(0.09, 0.10, -0.06, 0.10, -0.16, 0.09); a.bezierCurveTo(-0.12, 0.05, -0.15, 0.045, -0.17, 0.03); a.bezierCurveTo(-0.12, 0.0, -0.13, -0.01, -0.14, -0.03); a.bezierCurveTo(-0.05, -0.07, 0.10, -0.07, 0.10, 0.02); o.push(piv('aile' + s, [s * 0.222, -0.075, -0.015], [M(G.plaque(a, 0.055, 0.022), E('#ffc00c', 'lisse', { brillance: 0.9 }), [0, 0, 0], [0, -PI / 2, 0]).rotateX(s * 0.18)])); }
  const te = [M(G.boule(0.158, 0.150, 0.152, 26), j), M(G.boule(0.085, 0.032, 0.085, 18, (v) => { v.y += v.z > 0 ? v.z * v.z * 3.2 : 0; }), be, [0, -0.012, 0.165])]; te.push(piv('bec', [0, -0.03, 0.12], [M(G.boule(0.070, 0.022, 0.075, 16), E('#e85a12', 'lisse', { brillance: 0.7 }), [0, -0.008, 0.045])])); te.push(M(G.tube([[0, 0.13, -0.02], [0.0, 0.19, -0.04], [0.02, 0.205, -0.085]], (q) => 0.022 * (1 - q * 0.6), 8, 8), j));
  te.push(...visage({ e: 0.062, r: 0.046, y: 0.055, z: 0.122, peau: '#ffc00c', bri: 0.8, tourne: 0.35, sourcil: '#c97d00', sourcilMat: 'lisse' })); o.push(piv('tete', [0, 0.115, 0.075], te));
  const r = g(o); r.scale.setScalar(t[1] / 0.55); r.userData.rOeil = 0.046; return g([r]);
});

D('vautour', (t) => {
  const o = [], noir = E('#3a3546', 'plume'), noir2 = E('#29253a', 'plume'), rose = E('#f2849a', 'peau', { brillance: 0.35 }), bec = E('#f7b526', 'lisse', { brillance: 0.75 }), pat = E('#f0a92c', 'ecaille');
  o.push(M(G.boule(0.215, 0.29, 0.20, 24, (v) => { if (v.y < -0.1) { v.z -= (-0.1 - v.y) * 0.55; v.x *= 1 + (v.y + 0.1) * 0.8; } }), noir, [0, -0.09, -0.04], [0.22, 0, 0]));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - (j % 2); i++) { const x = (i - (3 - (j % 2)) / 2) * 0.085; o.push(M(G.boule(0.050, 0.062, 0.020, 10), E(j % 2 ? '#4a4460' : '#54506c', 'plume'), [x * (1 - j * 0.06), 0.045 - j * 0.080, 0.185 - Math.abs(x) * 0.55 - Math.abs(j - 1.6) * 0.018], [0.10 - j * 0.12, x * 2.2, -x * 0.8])); }
  // queue
  for (let i = -1; i <= 1; i++) o.push(M(G.boule(0.05, 0.16, 0.02, 12), noir2, [i * 0.055, -0.40, -0.17], [0.42, 0, i * 0.18]));
  // ailes : rémiges
  for (const s of [-1, 1]) { const a = [M(G.boule(0.075, 0.20, 0.13, 16), noir, [0, -0.10, 0])]; for (let i = 0; i < 5; i++) a.push(M(G.boule(0.024, 0.155 - i * 0.012, 0.045, 10), i % 2 ? noir : noir2, [s * 0.016, -0.24 + i * 0.022, 0.055 - i * 0.045], [-0.10 + i * 0.07, 0, s * 0.05])); for (let i = 0; i < 4; i++) a.push(M(G.boule(0.03, 0.075, 0.04, 10), noir2, [s * 0.045, -0.06 - (i % 2) * 0.03, 0.06 - i * 0.045])); o.push(piv('aile' + s, [s * 0.185, 0.11, -0.03], a)); }
  for (const s of [-1, 1]) { o.push(M(G.boule(0.06, 0.085, 0.06, 12), noir, [s * 0.09, -0.335, 0.025])); o.push(M(G.cylindre(0.022, 0.08, 10), pat, [s * 0.09, -0.415, 0.035])); for (let i = -1; i <= 1; i++) o.push(M(G.tube([[0, 0.012, 0], [i * 0.03, 0.02, 0.055], [i * 0.045, -0.018, 0.092]], (q) => 0.021 - q * 0.010, 8, 8), pat, [s * 0.09, -0.455, 0.03])); }
  // collerette
  const co = []; for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { const a = (i + k * 0.5) / 12 * PI * 2; co.push(M(G.boule(0.054, 0.070, 0.050, 10), E('#fdf8f0', 'plume'), [Math.cos(a) * (0.115 + k * 0.045), 0.030 - k * 0.055 + Math.sin(a * 3) * 0.012, Math.sin(a) * (0.10 + k * 0.045) + 0.015], [0.3 * Math.sin(a), 0, -0.4 * Math.cos(a)])); } o.push(g(co)); o[o.length - 1].position.set(0, 0.155, 0.035);
  // cou en S et tête
  const te = [M(G.tube([[0, -0.16, -0.10], [0, -0.05, -0.02], [0, -0.02, 0.05]], (q) => 0.052 - 0.008 * Math.sin(q * 3.14), 14, 12), rose), M(G.boule(0.122, 0.105, 0.125, 20), rose, [0, 0.015, 0.10])];
  te.push(M(G.tube([[0, 0.005, 0.18], [0, 0.0, 0.29], [0, -0.05, 0.36], [0, -0.13, 0.355]], (q) => 0.058 * Math.pow(1 - q, 0.65) + 0.006, 16, 14), bec), piv('bec', [0, -0.035, 0.17], [M(G.tube([[0, 0, 0], [0, -0.005, 0.10], [0, -0.03, 0.15]], (q) => 0.034 * (1 - q * 0.75), 10, 10), E('#e3961a', 'lisse', { brillance: 0.6 }))])); for (const [x, y] of [[-0.012, 0], [0.012, 0.02], [0, -0.01]]) te.push(nu(M(G.tube([[0, 0, 0], [x, 0.05 + y, -0.012], [x * 3, 0.085 + y, -0.03]], 0.005, 6, 5), noir2, [0, 0.095, 0.08])));
  te.push(...visage({ e: 0.060, r: 0.056, y: 0.066, z: 0.165, sourcil: '#b8405c', sourcilMat: 'peau', peau: '#e2708a', tourne: 0.20 })); o.push(piv('tete', [0, 0.30, 0.09], te));
  const r = g(o); r.scale.setScalar(t[1] / 0.95); r.userData.rOeil = 0.044; return g([r]);
});

D('poisson', (t) => {
  const o = [], or = E('#ff9414', 'ecaille', { brillance: 0.75 }), na = (f, c) => { const m = M(G.plaque(f, 0.022, 0.006, 8), E(c || '#ffae3a', 'plume', { brillance: 0.4 })); return m; };
  o.push(M(G.boule(0.165, 0.125, 0.10, 26, (v) => { if (v.x < 0) { v.y *= 1 + v.x * 2.6; v.z *= 1 + v.x * 3.0; } }), or)); o.push(M(G.boule(0.10, 0.07, 0.085, 18), E('#ffc56a', 'lisse', { brillance: 0.6 }), [0.045, -0.045, 0]));
  const qs = (s) => { const f = new T.Shape(); f.moveTo(0.02, 0); f.bezierCurveTo(-0.05, s * 0.03, -0.09, s * 0.13, -0.17, s * 0.15); f.bezierCurveTo(-0.15, s * 0.10, -0.16, s * 0.08, -0.145, s * 0.055); f.bezierCurveTo(-0.13, s * 0.045, -0.13, s * 0.02, -0.10, 0); f.closePath(); return f; }; o.push(piv('queue', [-0.125, 0, 0], [na(qs(1)), na(qs(-1))]));
  const d = new T.Shape(); d.moveTo(0.07, 0); d.bezierCurveTo(0.05, 0.07, -0.02, 0.11, -0.10, 0.10); d.bezierCurveTo(-0.07, 0.05, -0.08, 0.03, -0.09, 0); d.closePath(); const dm = na(d); dm.position.set(-0.01, 0.105, 0); o.push(dm);
  for (const s of [-1, 1]) { const f = new T.Shape(); f.moveTo(0.01, 0.015); f.bezierCurveTo(-0.03, 0.02, -0.08, -0.02, -0.10, -0.075); f.bezierCurveTo(-0.05, -0.07, 0.0, -0.05, 0.02, -0.01); f.closePath(); o.push(piv('nageoire' + s, [0.03, -0.04, s * 0.085], [(() => { const m = na(f); m.rotation.y = s * -0.5; return m; })()])); }
  const vs = g(visage({ e: 0.060, r: 0.050, y: 0.045, z: 0.045, peau: '#ff8408', bri: 0.6, tourne: 1.05, sourcil: '#a84400', sourcilMat: 'lisse' })); vs.rotation.y = PI / 2; vs.rotation.order = 'YXZ'; vs.position.set(0.02, 0.01, 0); // regarde vers +x
  o.push(piv('visage', [0, 0, 0], [vs]));
  // bouche en cul-de-poule
  o.push(piv('bouche', [0.158, -0.022, 0], [M(G.tore(0.026, 0.013, 9, 16), E('#ffb45a', 'lisse', { brillance: 0.7 }), [0, 0, 0], [0, PI / 2, 0]), nu(M(G.boule(0.008, 0.022, 0.022, 10), E('#5a1208'), [0.0, 0, 0]))]));
  const r = g(o); r.scale.setScalar(t[0] / 0.36); r.userData.rOeil = 0.048; return g([r]);
});

/* ─── fabrique, cache et copie ─── */
const proto = new Map();
function nommer(r) { const p = {}; r.traverse((x) => { if (x.userData.nom) p[x.userData.nom] = x; }); r.userData.p = p; return r; }
function copier(a) {
  const etat = FC.etatNeutre(); etat.dem.copy(a.userData.etat.dem); etat.gras = a.userData.etat.gras;
  const table = new Map(), c = (x) => { let n; if (x.isMesh) { n = new T.Mesh(x.geometry, x.material); n.onBeforeRender = x.onBeforeRender; n.frustumCulled = x.frustumCulled; n.renderOrder = x.renderOrder; n.layers.mask = x.layers.mask; } else n = new T.Group(); table.set(x, n); n.matrixAutoUpdate = x.matrixAutoUpdate; n.position.copy(x.position); n.quaternion.copy(x.quaternion); n.rotation.order = x.rotation.order; n.scale.copy(x.scale); n.visible = x.visible; n.name = x.name; for (const k in x.userData) if (k !== 'p' && k !== 'etat') n.userData[k] = x.userData[k]; if (x.userData.etat || x.isMesh) n.userData.etat = etat; for (const e of x.children) n.add(c(e)); return n; };
  const r = c(a); r.userData.etat = etat; if (FC.reunir) FC.reunir(r, table); return nommer(r);
}
FC.copierModele = copier;
/* les modèles restent fabriqués, mais la carte rend leurs tampons : sinon ils s'y empilaient de niveau en niveau (renvoyés au prochain dessin) */
FC.libererModeles = () => { if (FC.jeter) for (const p of proto.values()) FC.jeter(p); };
FC.modele = function (type, o) {
  o = o || {}; const f = (FC.types && FC.types[type]) || {}, t = (o.taille || f.taille || [0.5, 0.5, 0.5]).slice(), cle = type + '|' + t.join() + '|' + (o.matiere || '') + '|' + (o.couleur || '') + (o.simple ? '|s' : '');
  let p = proto.get(cle); if (!p) { const fab = FAB[type] || (FC.fabriqueMunition && FC.fabriqueMunition(type)) || FC.repliModele; const it = Object.assign({}, f, o); /* la version légère repart des mêmes tirages que la fine, et rend ensuite les siens : même variante, mêmes teintes */
    const fine = o.simple && FC.modele(type, Object.assign({}, o, { simple: false })) && proto.get(cle.slice(0, -2)), suite = fine && FC.graines(); if (fine) FC.graines(fine.userData.graines);
    const graines = FC.graines(), G2 = FC.geo, avant = G2.simple; G2.simple = !!o.simple; /* pièces dessinées en foule : quelques dizaines de points à l'écran, moins de triangles */
    try { p = fab(t, it, type) || FC.repliModele(t, it, type); FC.encrer(p, { figer: !!(o.simple && FC.allege) }); } finally { G2.simple = avant; if (suite) FC.graines(suite); }
    p.userData.graines = graines; p.traverse((x) => { if (x.userData.trait) x.layers.set(2); if (x.userData.rOeil) p.userData.rOeil = x.userData.rOeil * x.scale.y; }); const b = p.userData.etat.dem; if (!o.demLibre && !f.temoin) b.set(t[0] / 2, t[1] / 2, t[2] / 2); p.userData.gras = 1; if (f.temoin) p.userData.etat.gras = 1.65; nommer(p); proto.set(cle, p); }
  const r = copier(p); for (const k of ['etatBase', 'flamme', 'meche']) if (p.userData[k] !== undefined) r.userData[k] = p.userData[k]; if (r.userData.etatBase) Object.assign(r.userData.etat, r.userData.etatBase); r.userData.type = type; r.userData.taille = t; return r;
};
/* repli : une boîte ou un cylindre de la bonne matière, plutôt que rien */
const COUL = { bois: ['#b5713a', 'bois'], carton: ['#d39c60', 'carton'], papier: ['#fff0cf', 'papier'], tissu: ['#d85a6a', 'tissu'], verre: ['#9fe2ee', 'lisse'], ceramique: ['#e9f1f4', 'lisse'], metal: ['#8fa3b5', 'metal'], or: ['#f6bf34', 'metal'], pierre: ['#a7a1ad', 'pierre'], platre: ['#efe8dc', 'pierre'], glace: ['#a9e4fa', 'lisse'], neige: ['#f4fbff', 'pierre'], cire: ['#fff3d6', 'lisse'], caoutchouc: ['#e23a3a', 'lisse'], plastique: ['#ffcd14', 'lisse'], eponge: ['#ffd34d', 'pierre'], sable: ['#e8c37a', 'pierre'], poudre: ['#d8302c', 'bois'], savon: ['#f7a8c8', 'lisse'], gelee: ['#7ed321', 'lisse'], mousse: ['#ffffff', 'plume'], gateau: ['#f2c08a', 'pierre'], vivant: ['#f2849a', 'peau'], plume: ['#ffffff', 'plume'], corde: ['#d9b06c', 'tissu'] };
FC.couleurMatiere = COUL;
FC.repliModele = function (t, f) { const c = COUL[f.matiere] || COUL.bois, e = E(c[0], c[1]); if (f.forme === 'boule') return g([M(G.boule(t[0] / 2, t[1] / 2, t[2] / 2, 24), e)]); if (f.forme === 'cylindre' || f.forme === 'cone') return g([M(G.tour(f.forme === 'cone' ? [[0, -t[1] / 2], [t[0] / 2, -t[1] / 2], [0.02, t[1] / 2], [0, t[1] / 2]] : [[0, -t[1] / 2], [t[0] / 2, -t[1] / 2], [t[0] / 2, t[1] / 2], [0, t[1] / 2]], 26, 0.03), e, null, null, [1, 1, t[2] / t[0]])]); return g([M(G.boite(t[0], t[1], t[2], Math.min(0.05, Math.min(...t) * 0.2)), e)]); };
})(typeof window !== 'undefined' ? window : globalThis);

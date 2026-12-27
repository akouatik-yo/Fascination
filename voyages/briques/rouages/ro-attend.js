/* Le Temps des rouages — la roue qui attend : un volant, puis douze roues de 50 dents menées chacune par une vis sans fin à un filet ; chaque roue
   tourne cinquante fois moins vite que la précédente. Sur la dernière, une tasse de thé. Clin d'œil à une sculpture d'Arthur Ganson ; machine originale.
   Les outils de dessin (RO.futiles) viennent de ro-rosee.js. 1. Calcul pur (essai-futiles.mjs). 2. La scène. */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
{
const PI = Math.PI, T = 2 * PI;
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t, mod = (x, n) => ((x % n) + n) % n;
const R = RO.attend = {};

/* ================= 1. CALCUL PUR ================= */
const DENTS = R.DENTS = 50, MODULE = R.MODULE = 2.6, RP = DENTS * MODULE / 2, RV = 14, PAS = R.PAS = PI * MODULE, N = R.N = 12, T1 = R.T1 = 1.2;
/* durée d'un tour, en secondes : k = 0 pour le volant, puis les roues 1 à 12 */
R.periode = (k) => T1 * Math.pow(DENTS, k - 1);
/* place de la station k : sa roue, et la hauteur de la vis qui la mène */
R.station = (k) => ({ x: (k - 1) * 172, y: k % 2 ? 71 : 71 + RP + RV, yv: k % 2 ? 71 + RP + RV : 71, z: k % 2 ? 0 : -46, dessus: k % 2 === 1 });
/* les angles, tous tirés de celui du volant : θk = θ0 / (−50)^k. Rien d'autre ne les fait tourner. */
R.angle = (theta0, k) => theta0 / Math.pow(-DENTS, k);
/* engrènement : où est un creux de la roue et où est le filet de la vis qui la mène, à la verticale de l'axe (en mm, modulo le pas) */
R.creux = (theta, dessus) => mod((dessus ? -theta : theta) * RP + PAS / 2, PAS);
R.filet = (phi, dessus) => mod(dessus ? PAS * (phi / T - 0.5) : PAS * 0.5 - PAS * phi / T, PAS);
R.angleVis = (theta) => -DENTS * theta;
const AN = 365.2425 * 86400;
const nombre = (x, d) => { const s = x.toFixed(d).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+$)/g, ' '); return s.join(','); };
/* le temps d'un tour, dit exactement */
R.duree = (s) => { if (s < 1) return nombre(s * 1000, 0) + ' millièmes de seconde'; if (s < 60) return nombre(s, s < 10 ? 1 : 0) + (s < 2 ? ' seconde' : ' secondes'); if (s < 90) return '1 minute'; if (s < 5400) return nombre(s / 60, 0) + ' minutes'; if (s < 4 * 86400) return nombre(Math.floor(s / 3600), 0) + ' heures ' + nombre(Math.round((s % 3600) / 60), 0); if (s < AN) return nombre(s / 86400, 0) + ' jours'; const a = s / AN; if (a < 1e3) return nombre(a, a < 100 ? 1 : 0) + ' ans'; if (a < 1e6) return nombre(Math.round(a / 100) * 100, 0) + ' ans'; if (a < 1e9) return nombre(a / 1e6, a < 1e7 ? 1 : 0) + (a < 2e6 ? ' million d’années' : ' millions d’années'); return nombre(a / 1e9, a < 1e10 ? 1 : 0) + ' milliards d’années'; };
R.MOTS = ['un éclair', 'un battement de cœur', 'la trotteuse', 'une récréation', 'deux jours et deux nuits', 'une saison', 'un tour de Jupiter', 'une vie de chêne', 'depuis les grottes peintes', 'depuis les premiers feux', 'depuis les dinosaures', 'depuis les premières vies', 'bien après le Soleil'];
/* chemin parcouru par le bord de la dernière roue en s secondes, en diamètres d'atome (0,1 nanomètre) */
R.atomes = (s) => (T * RP * 1e-3 * s / R.periode(N)) / 1e-10;
R.dire = (a) => { if (a <= 0) return '0'; const d = borne(2 - Math.floor(Math.log10(a)), 0, 14), t = a.toFixed(d).split('.'); return t[0] + (t[1] ? ',' + t[1].replace(/(\d{3})(?=\d)/g, '$1 ') : ''); };
R.MOUCHE = 600; // secondes

/* ================= 2. LA SCÈNE ================= */
const S = R.etat = { theta0: 0, lance: 0, vu: 0, t: 0, pret: false, x: 0, zoom: 1, az: 0, main: 0, suivre: true, but: null };
let Fu = null, V = null, A = null, gl = null, sc = null, mailles = null, plaques = null, toileC = null, texC = null, dit = '';
const XF = R.station(1).x - 128; // le volant
const dern = () => { const s = R.station(N); return { x: s.x, y: s.yv === 71 ? 71 : s.yv, z: s.z + RP + RV }; }; // la dernière roue, couchée, devant sa vis

/* ---- formes ---- */
/* une vis sans fin à un filet, de pas π·m, d'axe x ; dessus = vrai si elle mène sa roue par en haut */
const vis = (M, fin, dessus) => { const K = Fu.T, F = RO.formes, sens = dessus ? -1 : 1, tours = 5.5, na = fin > 1 ? 40 : fin ? 24 : 12, n = Math.round(tours * na), x0 = dessus ? -PAS * 0.5 : PAS * 0.5;
  K.mat(M, 'acier', 'rond'); F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, 0, 0], () => F.revolution(M, [[0, 33, 0], [5, 32, 1], [6, 29, 0], [9, 28, 0.5], [10.6, 24, 0], [10.6, -24, 0], [9, -28, 0.5], [6, -29, 0], [5, -32, 1], [0, -33, 0]], fin ? 28 : 12));
  /* le filet : profil trapézoïdal enroulé */
  const pr = [[10.4, -2.3], [16.8, -1.05], [16.8, 1.05], [10.4, 2.3]], nor = [[0.2, -1], [0.72, -0.7], [0.72, 0.7], [0.2, 1]];
  for (let f = 0; f < 3; f++) { const d = M.n; for (let i = 0; i <= n; i++) { const g = (i / na - tours / 2) * T, c = Math.cos(g), s = Math.sin(g), x = x0 + sens * PAS * g / T; for (const q of [f, f + 1]) { const nx = f === 1 ? 0 : (f ? 1 : -1) * 0.98, nr = f === 1 ? 1 : 0.2; M.s(x + pr[q][1], c * pr[q][0], s * pr[q][0], nx, c * nr, s * nr, f === 1 ? 0.8 : 0, sens * 0.1, -s, c); } } for (let i = 0; i < n; i++) { const u = d + i * 2; M.t(u, u + 1, u + 3); M.t(u, u + 3, u + 2); } } };
/* un pignon conique de 20 dents, axe +z local, sommet à l'origine */
const conique = (M, fin) => { const K = Fu.T, F = RO.formes, n = 20, k = fin ? 8 : 4; K.mat(M, 'laiton', 'rond');
  const pt = (z, i, j) => { const u = j / k, g = (i + u) / n * T, h = u > 0.15 && u < 0.6 ? 1.13 : u >= 0.6 && u <= 0.72 || u >= 0.05 && u <= 0.15 ? 1 : 0.86, r = z * h; return [Math.cos(g) * r, Math.sin(g) * r, z - (h - 1) * z * 0.9, g]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = pt(10, i, j), b = pt(10, i, j + 1), c = pt(17, i, j + 1), d = pt(17, i, j), m = M.n; for (const p of [a, b, c, d]) M.s(p[0], p[1], p[2], Math.cos(p[3]) * 0.7, Math.sin(p[3]) * 0.7, -0.7, 0.2, 1, 0, 0); M.t(m, m + 1, m + 2); M.t(m, m + 2, m + 3); }
  F.revolution(M, [[0, 17.4, 0], [8, 17.6, 0], [15, 17, 0.6]], 24); F.revolution(M, [[10.5, 10, 0], [6, 8.5, 0], [4.5, 9, 0]], 16); K.mat(M, 'acier-bleui', 'rond'); F.vis(M, 0, 0, 18, 4.2, fin, 0.6); };

const construire = () => { const F = RO.formes, K = Fu.T; A.L.length = 0;
  /* la longue table */
  for (let i = 0; i < 6; i++) { const x0 = XF - 110 + i * 390, x1 = x0 + 389.4; A.piece('table' + i, [(x0 + x1) / 2, -26, 0], 260, (M) => { const w = (x1 - x0) / 2; K.mat(M, 'noyer', 'mat'); K.boite(M, -w, -14, w, 12, -118, 138, 4); K.mat(M, 'laiton', 'trait'); K.barre(M, [-w, 2, 140], [w, 2, 140], 2.2); K.barre(M, [-w, -11, 140], [w, -11, 140], 1.2); K.mat(M, 'bronze'); for (const x of [-w * 0.6, w * 0.6]) K.tour(M, x, -112, 80, [[0, 98], [20, 96], [10, 80], [8, 40], [14, 24], [9, 14], [20, 4], [22, 0], [0, 0]], 20); }); }
  /* le volant : l'éclair */
  A.piece('volant', [XF, R.station(1).yv, 0], 80, (M, fin) => { K.mat(M, 'laiton', 'rond'); F.roue(M, { dents: 72, module: 1.62, ep: 9, rayons: 4, alesage: 4 }, fin); K.mat(M, 'acier', 'rond'); K.barre(M, [0, 0, -12], [0, 0, 16], 4.5, 14); K.mat(M, 'or', 'poli'); K.barre(M, [38, 0, 4], [38, 0, 24], 3.4, 12); F.boule(M, 38, 0, 26, 5, fin); }, { dents: 72, module: 1.62 });
  A.piece('arbre0', [XF, R.station(1).yv, 0], 140, (M) => { K.mat(M, 'acier', 'trait'); K.barre(M, [-24, 0, 0], [R.station(1).x - XF + 40, 0, 0], 3.6, 12); });
  A.piece('palier0', [XF + 34, 60, -18], 100, (M, fin) => { const h = R.station(1).yv - 60; K.mat(M, 'bronze'); K.tour(M, 0, -74, 0, [[0, h + 66], [6, h + 64], [4, h + 40], [4, 30], [9, 18], [20, 4], [22, 0], [0, 0]], 20); K.boite(M, -7, h - 9, 7, h + 9, -2, 14, 3); K.mat(M, 'acier-bleui', 'rond'); F.vis(M, 0, h, 24, 4.5, fin, 1); K.barre(M, [0, h, 0], [0, h, 24], 2, 8); });
  for (let k = 1; k <= N; k++) { const s = R.station(k), dernier = k === N;
    A.piece('vis' + k, [s.x, s.yv, s.z], 40, (M, fin) => vis(M, fin, dernier ? false : s.dessus), { dents: 10, module: 2.6 });
    const mat = ['laiton', 'or', 'laiton', 'bronze', 'laiton-vieux', 'laiton'][k % 6];
    A.piece('roue' + k, [s.x, s.y, s.z], RP + 5, (M, fin) => { K.mat(M, mat, 'rond'); F.roue(M, { dents: DENTS, module: MODULE, ep: 9, rayons: dernier ? 6 : 4 + (k % 3), alesage: 4, matiere: mat }, fin); K.mat(M, 'acier-bleui', 'rond'); if (!dernier) F.vis(M, 0, 0, 8, 8, fin, k); }, { dents: DENTS, module: MODULE });
    if (dernier) continue;
    const s2 = R.station(k + 1), sens = Math.sign(s2.z - s.z);
    /* l'arbre de la roue va chercher la profondeur de la suivante ; deux coniques le renvoient à l'horizontale */
    A.piece('axe' + k, [s.x, s.y, s.z], 70, (M) => { K.mat(M, 'acier', 'trait'); K.barre(M, [0, 0, -sens * 20], [0, 0, s2.z - s.z], 3.6, 12); });
    A.piece('cz' + k, [s.x, s.y, s2.z], 20, (M, fin) => conique(M, fin), { dents: 20, module: 1.7 });
    A.piece('cx' + k, [s.x, s.y, s2.z], 20, (M, fin) => conique(M, fin), { dents: 20, module: 1.7 });
    A.piece('renvoi' + k, [s.x, s.y, s2.z], 180, (M) => { K.mat(M, 'acier', 'trait'); K.barre(M, [14, 0, 0], [s2.x - s.x + 36, 0, 0], 3.6, 12); K.mat(M, 'acier-bleui', 'rond'); F.vers(M, [0, 0, -1, 0, 1, 0, 1, 0, 0, 0, 0, 0], () => { for (const x of [58, s2.x - s.x + 38]) F.revolution(M, [[0, x + 3, 0], [6.4, x + 2, 1], [6.4, x - 3, 0], [0, x - 3, 0]], 20); }); });
  }
  /* les montants qui tiennent chaque station, derrière */
  for (let k = 1; k <= N; k++) { const s = R.station(k), h = Math.max(s.y, s.yv) + 22; A.piece('montant' + k, [s.x + 62, 80, -84], 200, (M, fin) => { K.mat(M, 'bronze'); K.tour(M, 0, -94, 0, [[0, h + 96], [4, h + 92], [7, h + 82], [3.6, h + 76], [4.4, h + 70], [3.6, h * 0.5 + 40], [6, h * 0.5 + 34], [4, h * 0.5 + 28], [4.4, 30], [10, 18], [22, 4], [24, 0], [0, 0]], 20);
      K.mat(M, 'laiton', 'trait'); if (k < N) { K.tube(M, Fu.tube([[0, s.y - 80, 0], [-30, s.y - 84, 12], [-62, s.y - 80, s.z + 70]]), 3, 8); K.mat(M, 'acier-bleui', 'rond'); F.vis(M, -62, s.y - 80, s.z + 74, 5, fin, k); } K.mat(M, 'laiton', 'trait'); K.tube(M, Fu.tube([[0, s.yv - 80, 0], [-10, s.yv - 80, 30], [-22, s.yv - 80, s.z + 84]]), 3, 8); }); }
  /* le plateau, la cuiller, sur la dernière roue couchée */
  const d = dern();
  A.piece('plateau', [d.x, d.y, d.z], 90, (M, fin) => { K.mat(M, 'acier', 'trait'); K.tour(M, 0, -84, 0, [[0, 134], [4, 134], [4, 0], [0, 0]], 16); K.mat(M, 'laiton', 'rond'); K.tour(M, 0, 46, 0, [[0, 0], [18, 0, 0.3], [62, 3], [70, 6, 1], [70, 8], [0, 8]], 56); K.mat(M, 'bronze'); K.tour(M, 0, -84, 0, [[0, 8], [20, 6], [24, 0], [0, 0]], 24); }, {});
  A.piece('cuiller', [d.x, d.y, d.z], 60, (M, fin) => { K.mat(M, 'argent', 'rond'); const y = 62.5;
    F.vers(M, [-0.99, 0, 0.12, 0, 1, 0, -0.12, 0, -0.99, -30, y + 3, 43], () => { K.tour(M, 0, 0, 0, [[0, 0], [4, 0.5], [7.5, 2.4, 0.6], [8.4, 3.4, 1], [7.4, 3.4], [3.6, 1.7, -0.5], [0, 1.4]], 24); K.tube(M, Fu.tube([[-7, 2.6, 0], [-16, 3, 0], [-30, 2.4, 0], [-46, 3.6, 0]]), (t) => 1.3 + 1.5 * t * t, 10); F.boule(M, -47, 3.6, 0, 3.2, fin); }); }, {});
  /* la mouche de laiton */
  A.piece('mouche', [d.x, 400, d.z], 24, (M, fin) => { K.mat(M, 'laiton', 'rond'); F.boule(M, 0, 0, 0, 4.2, fin); F.boule(M, 5.4, 0.6, 0, 2.7, fin); K.mat(M, 'bronze', 'rond'); F.boule(M, -5.6, -0.4, 0, 4.6, fin); F.boule(M, -9, -1, 0, 3, fin); K.mat(M, 'laiton', 'trait'); for (const x of [-8, -5.5]) K.anneau(M, x, -0.6, 0, 0.1, 0.1, 'v', 8); K.mat(M, 'rubis', 'poli'); for (const z of [-1.9, 1.9]) F.boule(M, 6.6, 1.6, z, 1.6, fin); K.mat(M, 'acier', 'trait'); for (const z of [-1, 1]) for (const [x, x2] of [[3, 8], [0, 0], [-3, -8]]) K.tube(M, [[x, -2.6, z * 2.6], [mel(x, x2, 0.6), -3, z * 7.4], [x2, -8, z * 8.6]], 0.55, 6); for (const z of [-1, 1]) K.tube(M, [[7.4, 2.4, z], [9.6, 5, z * 2.2], [11.4, 5.4, z * 3]], 0.25, 5); }, {});
};

const tailler = () => { const d = dern();
  const rev = (pr, n) => Fu.nappe(n || 56, pr.length - 1, (u, v) => { const i = v * (pr.length - 1), k = Math.min(pr.length - 2, Math.floor(i)), t = i - k, r = mel(pr[k][0], pr[k + 1][0], t), h = mel(pr[k][1], pr[k + 1][1], t); return [Math.cos(u * T) * r, h, Math.sin(u * T) * r]; });
  const lisser = (C) => { const L = []; for (let i = 0; i < C.length - 1; i++) for (let q = 0; q < 6; q++) { const g = (j) => C[borne(j, 0, C.length - 1)], a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2), t = q / 6; L.push([0, 1].map((k) => Math.max(0, 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t * t * t)))); } L.push(C[C.length - 1]); return L; };
  mailles = { soucoupe: rev(lisser([[0, 1], [27, 1], [30, 0], [34, 2], [52, 7], [58, 9.5], [57, 11], [50, 9], [32, 4.6], [27, 4], [0, 4]])),
    tasse: rev(lisser([[0, 5], [17, 5], [19, 4.4], [20, 7], [27, 12], [33, 22], [36, 34], [37, 45], [38, 47.5], [36.6, 48.6], [34.6, 47], [33.4, 36], [30, 22], [22, 13], [0, 11]]), 72),
    anse: Fu.nappe(40, 12, (u, v) => { const a = mel(-0.62 * PI, 0.62 * PI, u), g = v * T, c = [34 + 15 * Math.cos(a), 28 + 13 * Math.sin(a), 0], nx = Math.cos(a), ny = Math.sin(a); return [c[0] + nx * Math.cos(g) * 3, c[1] + ny * Math.cos(g) * 3, Math.sin(g) * 4.2]; }),
    the: Fu.nappe(64, 6, (u, v) => [Math.cos(u * T) * v * 34.2, 42 + 0.5 * v ** 8, Math.sin(u * T) * v * 34.2], (u, v) => [Math.cos(u * T) * v, Math.sin(u * T) * v]),
    biscuit: Fu.nappe(72, 20, (u, v) => { const a = u * T, ph = v * PI, r = (15 + 1.3 * Math.abs(Math.sin(a * 8))) * Math.pow(Math.sin(ph), 0.45), c = Math.cos(ph), trou = v < 0.5 ? Math.exp(-((Math.sin(ph) - 0.45) ** 2) * 60) * Math.max(0, Math.sin(a * 3)) ** 6 * 1.4 : 0; return [Math.cos(a) * r, Math.sign(c) * Math.pow(Math.abs(c), 0.45) * 3.4 - trou, Math.sin(a) * r]; }, (u, v) => [Math.cos(u * T) * Math.sin(v * PI), Math.sin(u * T) * Math.sin(v * PI)]),
    aile: Fu.nappe(16, 6, (u, v) => { const w = Math.sin(PI * Math.pow(u, 0.8)) * 4.6 * (v * 2 - 1); return [-u * 17, 0.3 * Math.sin(u * 3), w + u * 4]; }),
    plan: Fu.nappe(1, 1, (u, v) => [u - 0.5, v - 0.5, 0], (u, v) => [u, 1 - v]),
    disque: Fu.nappe(48, 2, (u, v) => [0, Math.cos(u * T) * v * 62, Math.sin(u * T) * v * 62], (u, v) => [0.5 + Math.cos(u * T) * v * 0.5, 0.5 + Math.sin(u * T) * v * 0.5]) };
  /* les plaques : une image pour treize */
  const c = document.createElement('canvas'); c.width = 1024; c.height = 13 * 256; const x = c.getContext('2d');
  for (let i = 0; i <= N; i++) { const y = i * 256, g = x.createLinearGradient(0, y, 1024, y + 256); g.addColorStop(0, '#c8a654'); g.addColorStop(0.4, '#f6e3a8'); g.addColorStop(0.7, '#dcbd6c'); g.addColorStop(1, '#efd794'); x.fillStyle = g; x.fillRect(0, y, 1024, 256); x.strokeStyle = '#2a1c06'; x.lineWidth = 9; x.strokeRect(12, y + 12, 1000, 232); x.textAlign = 'center'; x.textBaseline = 'middle';
    /* grave : un liseré clair sous le noir */
    const ecrire = (t, taille, yy) => { let n = taille; do x.font = 'bold ' + n + 'px Georgia, "Times New Roman", serif'; while (x.measureText(t).width > 950 && (n -= 3) > 30); x.fillStyle = 'rgba(255,250,220,.75)'; x.fillText(t, 512, yy + 3); x.fillStyle = '#000'; x.fillText(t, 512, yy); };
    ecrire(R.MOTS[i], 104, y + 90); ecrire(R.duree(R.periode(i)), 70, y + 188); }
  plaques = RO.texture(RO.gl, c, {});
  toileC = document.createElement('canvas'); toileC.width = 1024; toileC.height = 256; texC = RO.texture(RO.gl, toileC, {}); dit = '';
};
const compteur = () => { const v = R.dire(R.atomes(S.vu)); if (v === dit) return; dit = v; const x = toileC.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#f1e8d0'); g.addColorStop(1, '#d8c8a2'); x.fillStyle = g; x.fillRect(0, 0, 1024, 256); x.strokeStyle = '#8a6a2a'; x.lineWidth = 10; x.strokeRect(8, 8, 1008, 240); x.fillStyle = '#20150a'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = 'italic 46px Georgia, serif'; x.fillText('chemin de la dernière roue depuis l’ouverture', 512, 56); let t = 92; do x.font = t + 'px Georgia, serif'; while (x.measureText(v + ' atome').width > 960 && (t -= 4) > 40); x.fillText(v + ' atome', 512, 160);
  const gl_ = RO.gl; gl_.bindTexture(gl_.TEXTURE_2D, texC); gl_.texImage2D(gl_.TEXTURE_2D, 0, gl_.RGBA, gl_.RGBA, gl_.UNSIGNED_BYTE, toileC); gl_.generateMipmap(gl_.TEXTURE_2D); };

/* ---- la place de tout ce qui bouge ---- */
const mouche = () => { const d = dern(), t = S.vu - R.MOUCHE, perche = [d.x - 36.5, d.y + 62 + 48.6 + 8, d.z + 2]; if (t < 0) return null; if (t < 7) { const u = lisse(0, 7, t), a = (1 - u) * 7.5; return { p: [mel(d.x - 420, perche[0], u) + Math.sin(a * 2.1) * 80 * (1 - u), mel(d.y + 330, perche[1], u) + Math.sin(a * 3.3) * 46 * (1 - u), perche[2] + Math.cos(a * 1.7) * 90 * (1 - u)], a: Math.sin(a) * 0.4 * (1 - u), vol: true }; }
  const f = mod(t, 9); return { p: [perche[0] + (f > 6 && f < 7 ? Math.sin((f - 6) * PI) * 4 : 0), perche[1], perche[2]], a: (f > 2 && f < 3.6 ? Math.sin(t * 26) * 0.05 : 0), vol: false, aile: f > 4.5 && f < 4.9 }; };
const placer = () => { const th = (k) => R.angle(S.theta0, k), t0 = S.theta0;
  A.placer('volant', [XF, R.station(1).yv, 0], mod(t0, T), PI / 2); { const e = [0, 0, 1, XF, 0, 1, 0, R.station(1).yv, -1, 0, 0, 0], a = mod(t0, T), c = Math.cos(a), s = Math.sin(a); A.matrice('volant', [0, 0, 1, e[3], s, c, 0, e[7], -c, s, 0, 0], [XF, R.station(1).yv, 0]); }
  const autourX = (id, p, a) => { const c = Math.cos(a), s = Math.sin(a); A.matrice(id, [1, 0, 0, p[0], 0, c, -s, p[1], 0, s, c, p[2]], p); };
  autourX('arbre0', [XF, R.station(1).yv, 0], mod(t0, T));
  for (let k = 1; k <= N; k++) { const s = R.station(k), a = mod(th(k), T), dernier = k === N;
    autourX('vis' + k, [s.x, s.yv, s.z], mod(R.angleVis(dernier ? -th(k) : th(k)), T));
    if (dernier) { const d = dern(), c = Math.cos(a), n = Math.sin(a); A.matrice('roue' + k, [c, -n, 0, d.x, 0, 0, 1, d.y, -n, -c, 0, d.z], [d.x, d.y, d.z]); A.matrice('plateau', [c, 0, n, d.x, 0, 1, 0, d.y, -n, 0, c, d.z], [d.x, d.y + 50, d.z]); A.matrice('cuiller', [c, 0, n, d.x, 0, 1, 0, d.y, -n, 0, c, d.z], [d.x, d.y + 62, d.z]); continue; }
    A.placer('roue' + k, [s.x, s.y, s.z], a); A.placer('axe' + k, [s.x, s.y, s.z], a);
    const s2 = R.station(k + 1), sens = Math.sign(s2.z - s.z), c = Math.cos(a), n = Math.sin(a);
    /* cône sur l'arbre de la roue, ouvert vers elle ; cône sur l'arbre horizontal, ouvert vers la suivante */
    A.matrice('cz' + k, -sens > 0 ? [c, -n, 0, s.x, n, c, 0, s.y, 0, 0, 1, s2.z] : [c, n, 0, s.x, n, -c, 0, s.y, 0, 0, -1, s2.z], [s.x, s.y, s2.z - sens * 14]);
    const b = mod(-th(k) + PI / 20, T), cb = Math.cos(b), sb = Math.sin(b); A.matrice('cx' + k, [0, 0, 1, s.x, sb, cb, 0, s.y, -cb, sb, 0, s2.z], [s.x + 14, s.y, s2.z]);
    autourX('renvoi' + k, [s.x, s.y, s2.z], b); }
  const m = mouche(); if (m) A.placer('mouche', m.p, m.a, 0); else A.placer('mouche', [dern().x, 900, -600]); };

/* ---- la caméra ---- */
const cam = { oeil: [0, 0, 0], vise: [0, 0, 0], fov: 0.5, net: 600, ouverture: 1, echelle: 170, studio: { c: [0, 90, 0], e: 380, chaud: 0.55, froid: 1.2 } };
/* le voyage : chaque halte { x, y, z, d, az, el, durée } */
const haltes = () => { const d = dern(), fuite = { x: 470, y: 70, z: -5, d: 920, az: -1.17, el: 0.19, s: 16, ouv: 0.35 }, H = [fuite, { x: XF + 70, y: 76, z: 0, d: 680, az: -0.62, el: 0.2, s: 8 }]; for (const [k, s] of [[3, 6], [5, 6], [7, 6], [9, 6], [11, 6]]) H.push({ x: R.station(k).x - 40, y: 72, z: -10, d: 660, az: -0.3, el: 0.2, s }); H.push({ x: d.x + 22, y: d.y + 70, z: d.z, d: 390, az: -0.12, el: 0.34, s: 16 }); return H; };
const duree = (H) => H.reduce((a, h) => a + h.s, 0);
let pose = null;
const viser = (dt, net) => { const H = haltes(); let t = mod(S.t, duree(H)), h = H[0]; for (const q of H) { if (t < q.s) { h = q; break; } t -= q.s; }
  if (S.but) h = S.but; let x = h.x, y = h.y, z = h.z, d = h.d, az = h.az, el = h.el;
  if (S.libre !== null && S.libre !== undefined) { x = S.libre; y = 100; z = -10; d = 620; az = 0.24; el = 0.22; const f = dern(); if (x > f.x - 200) { const u = lisse(f.x - 200, f.x - 20, x); x = mel(x, f.x + 34, u); /* le compteur, à côté de la tasse, reste entier */ y = mel(y, f.y + 68, u); z = mel(z, f.z, u); d = mel(d, 400, u); el = mel(el, 0.34, u); az = mel(az, -0.1, u); } }
  /* les boutons du bas ne cachent pas les plaques : on recule et on vise plus bas, surtout sur petit écran */
  { const petit = RO.hp < 500, libre = S.libre !== null && S.libre !== undefined; if (!libre && h.az < -1) { d *= petit ? 1.3 : 1; y -= petit ? 90 : 0; } else if (x < dern().x - 200) { d *= petit ? 1.15 : 1.08; y -= petit ? 62 : libre ? 44 : 28; } else if (petit) { d *= 1.1; y -= 30; } }
  const but = [x, y, z, Math.log(d * S.zoom), az, el, h.ouv && (S.libre === null || S.libre === undefined) ? h.ouv : 1.5];
  if (!pose || net) pose = but.slice(); else { const k = 1 - Math.exp(-dt * 0.75); for (let i = 0; i < 7; i++) pose[i] += (but[i] - pose[i]) * k; }
  const dd = Math.exp(pose[3]), a = pose[4] + 0.02 * Math.sin(S.t * 0.13), e = pose[5];
  cam.vise[0] = pose[0]; cam.vise[1] = pose[1]; cam.vise[2] = pose[2]; cam.oeil[0] = pose[0] + Math.sin(a) * Math.cos(e) * dd; cam.oeil[1] = pose[1] + Math.sin(e) * dd; cam.oeil[2] = pose[2] + Math.cos(a) * Math.cos(e) * dd; cam.net = dd; cam.fov = 0.5 * Math.min(1.12, Math.max(1, 1.6 / Math.max(1.2, (RO.l || 1280) / (RO.h || 800))));
  const loin = lisse(900, 2400, dd); cam.ouverture = mel(pose[6], 0.3, loin); cam.studio.e = mel(380, 1500, loin); cam.studio.c[0] = pose[0]; cam.echelle = mel(170, 500, loin); };

/* ---- le dessin ajouté ---- */
const M16 = (a, p) => { const c = Math.cos(a), s = Math.sin(a); return Fu.mat([c, 0, -s], [0, 1, 0], [s, 0, c], p); };
const dessin = (D) => { const d = dern(), a = -R.angle(S.theta0, N), m = mouche();
  D.ciel([0, 0, 0, 0]);
  /* le dessus de la table : noyer sombre */
  { const x0 = XF - 96, x1 = d.x + 150; D.tracer(mailles.plan, 11, Fu.mat([x1 - x0, 0, 0], [0, 0, -256], [0, 1, 0], [(x0 + x1) / 2, -13.2, 10]), [0.062, 0.026, 0.010, 1]); }
  /* les plaques devant chaque station, droites, face à l'œil */
  { const w = 126, h = w / 4, r = D.droite, u = D.haut, n = V.k(D.av, -1); for (let k = 0; k <= N; k++) { const x = k ? R.station(k).x + (k === 1 ? 26 : 0) : XF + 4; D.tracer(mailles.plaque[k], 6, Fu.mat(V.k(r, w), V.k(u, h), n, [x, 2, 132]), [1, 1, 1, 1], null, plaques); } }
  { const g = RO.hp < 500 ? 1.25 : 1; D.tracer(mailles.plan, 6, Fu.mat(V.k(D.droite, 90 * g), V.k(D.haut, 22.5 * g), V.k(D.av, -1), [d.x + (g > 1 ? 128 : 112), d.y + 66, d.z + 40]), [1.15, 1.15, 1.15, 1], null, texC); }
  /* la tasse sur sa soucoupe, le thé, le biscuit : sur la dernière roue */
  const y = d.y + 54; D.tracer(mailles.soucoupe, 7, M16(a, [d.x, y, d.z]), [0.52, 0.3, 0, 0]); D.tracer(mailles.tasse, 7, M16(a + 0.35, [d.x, y + 0.2, d.z]), [0.615, 0.143, 0, 0]); D.tracer(mailles.anse, 7, M16(a + 0.35, [d.x, y + 0.2, d.z]), [9, 9, 0, 0]); D.tracer(mailles.the, 8, M16(a, [d.x, y + 0.2, d.z]));
  D.tracer(mailles.biscuit, 9, Fu.mat([0.94, 0.14, 0.3], [-0.17, 0.98, 0.07], [-0.29, -0.11, 0.95], [d.x + 46, y + 14, d.z + 14]));
  if (m) { D.fondu(true); for (const c of [-1, 1]) { const b = m.vol ? Math.sin(S.t * 190) * 0.9 : m.aile ? Math.sin(S.t * 60) * 0.4 : 0.12, cb = Math.cos(b * c), sb = Math.sin(b * c); D.tracer(mailles.aile, 10, Fu.mat([1, 0, 0], [0, cb, sb], [0, -sb * c, cb * c], [m.p[0] + 1, m.p[1] + 3.8, m.p[2] + c * 1.6]), [0.45, 0.42, 0.35, 0.3]); } D.fondu(false); }
  /* sa petite lumière chaude, au bout de la file */
  D.fondu(true, true); D.lueur([d.x, y + 20, d.z - 50], 260, 220, [1.0, 0.55, 0.2, 0.24]); D.lueur([d.x, y + 30, d.z - 36], 100, 92, [1.1, 0.68, 0.28, 0.3]); D.lueur([d.x, y + 200, d.z - 30], 60, 200, [1.0, 0.7, 0.34, 0.09]); D.lueur([d.x, -8, d.z + 10], 190, 60, [1.0, 0.6, 0.22, 0.2]); D.fondu(false);
  /* la vapeur */
  D.fondu(true); for (let i = 0; i < 26; i++) { const u = mod(S.t * 0.17 + i / 26, 1), o = i * 2.4, p = [d.x + Math.sin(S.t * 0.9 + u * 7 + o) * (3 + 13 * u) + Math.sin(o) * 9 * (1 - u), y + 46 + u * 96, d.z + Math.cos(S.t * 0.7 + u * 5 + o) * (2 + 8 * u)]; D.lueur(p, 5 + u * 13, 8 + u * 16, [0.62, 0.59, 0.56, 0.2 * lisse(0, 0.15, u) * (1 - u)], 0.9); }
  /* le volant n'est plus qu'un halo */
  const v = borne(0.55 + Math.abs(S.lance) * 0.08, 0, 0.9); D.tracer(mailles.disque, 5, Fu.mat([1, 0, 0], [0, 1, 0], [0, 0, 1], [XF + 6, R.station(1).yv, 0]), [0.55, 0.40, 0.16, 0.42 * v], [0.7, 0, 0, 0]); D.fondu(false); };

const faire = () => { Fu = RO.futiles; V = Fu.V; gl = RO.gl; if (!A) A = Fu.atelier(); if (!sc || RO.metal.scene !== sc) { construire(); sc = A.poser(); } if (!mailles) { tailler(); mailles.plaque = Array.from({ length: N + 1 }, (_, i) => Fu.nappe(1, 1, (u, v) => [u - 0.5, v - 0.5, 0], (u, v) => [u, (i + 1 - v) / (N + 1)])); } S.pret = true; };
R.pas = (dt) => { if (!S.pret) return; const av = S.theta0; S.t += dt; S.vu += dt; S.lance *= Math.exp(-dt / 4); if (Math.abs(S.lance) < 0.01) S.lance = 0;
  S.theta0 += T / R.periode(0) * dt * (1 + S.lance); // le moteur : un tour en 24 millièmes de seconde
  const k = (x) => Math.floor(R.angle(x, 1) / T * 1); if (k(av) !== k(S.theta0) && S.son !== false) RO.dire('son', { genre: 'tic', force: 0.14, hauteur: 1.3 });
  const m = S.vu - R.MOUCHE; if (m >= 7 && m - dt < 7) RO.dire('son', { genre: 'porcelaine', force: 0.35, hauteur: 1.4 });
  if (S.libre !== null && S.libre !== undefined && S.t - S.main > 14) { S.libre = null; S.zoom = 1; }
  viser(dt, false); };
R.rendre = (o) => { if (!S.pret) return; if (RO.metal.scene !== sc) faire(); compteur(); placer();
  Fu.lampes([[0.9, 0.82, 0.72], [1, 0.9, 0.75], [0.6, 0.65, 0.75], [0.6, 0.65, 0.75], [0.12, 0.12, 0.14], [1, 0.95, 0.9]]);
  const lum = { aube: 0, cle: V.n([-0.55, 0.66, 0.52]), cleC: [0.92, 0.74, 0.52], amb: [0.11, 0.095, 0.085], t: S.t };
  Fu.rendre(cam, dessin, lum, Object.assign({ flou: 1, eclat: 0.95 }, o || {})); };
R.lancer = (f) => { S.lance = borne(S.lance + (f || 6), -12, 12); RO.dire('son', { genre: 'ressort', force: 0.6, hauteur: 1.2 }); };
/* aller à un instant (essais) : secondes depuis l'ouverture, n° de halte */
R.aller = (vu, halte) => { if (!S.pret) faire(); S.vu = vu; S.t = vu; S.theta0 = T * vu / R.periode(0); S.libre = null; S.zoom = 1; S.but = halte === undefined ? null : haltes()[mod(halte, haltes().length)]; pose = null; viser(1, true); };
let prise = null;
R.doigt = (type, x, y, id) => { if (!S.pret) return;
  if (type === 'pose') { prise = { x, y, x0: x, y0: y, id, volant: false }; const q = projeter([XF, R.station(1).yv, 0]); prise.volant = Math.hypot(q[0] - x, q[1] - y) < Math.max(60, 90000 / cam.net * RO.hp / 800); return; }
  if (!prise || prise.id !== id) return;
  if (type === 'glisse') { const dx = x - prise.x, dy = y - prise.y; prise.x = x; prise.y = y; if (prise.volant) { R.lancer((Math.abs(dx) + Math.abs(dy)) * 0.06); return; }
    const autres = [...RO.doigts.entries()].filter((e) => e[0] !== id); if (autres.length) { const o = autres[0][1], a = Math.hypot(x - dx - o.x, y - dy - o.y), b = Math.hypot(x - o.x, y - o.y); if (b > 12) S.zoom = borne(S.zoom * a / b, 0.45, 2.2); S.main = S.t; return; }
    if (Math.hypot(x - prise.x0, y - prise.y0) < 8) return; const f = dern(); if (S.libre === null || S.libre === undefined) S.libre = cam.vise[0]; S.but = null; S.libre = borne(S.libre - dx * cam.net * 0.0011, XF, f.x); S.main = S.t; return; }
  if (type === 'leve') { if (prise.volant && Math.hypot(x - prise.x0, y - prise.y0) < 12) R.lancer(8); prise = null; } };
const projeter = (p) => { const E = cam.oeil, f = V.n(V.sub(cam.vise, E)), r = V.n(V.x(f, [0, 1, 0])), u = V.x(r, f), d = V.sub(p, E), z = V.dot(d, f), tn = Math.tan(cam.fov / 2); return z > 1 ? [(V.dot(d, r) / z / tn / (RO.lp / RO.hp) + 1) / 2 * RO.lp, (1 - V.dot(d, u) / z / tn) / 2 * RO.hp] : [-9999, -9999]; };

const vue = { entrer: () => { faire(); S.libre = null; S.but = null; S.zoom = 1; S.t = 0; pose = null; viser(1, true);
    if (RO.coquille && RO.coquille.bouton) { RO.coquille.bouton('Toute la file', () => { S.libre = null; S.but = null; S.t = 0; }); RO.coquille.bouton('La première roue', () => { S.libre = XF + 80; S.main = S.t; }); RO.coquille.bouton('Lancer', () => R.lancer(10)); RO.coquille.bouton('La tasse', () => { S.libre = dern().x; S.main = S.t; }); } },
  sortir: () => { prise = null; if (Fu) Fu.rendreLampes(); if (A) A.oublier(); sc = null; if (plaques) { RO.gl.deleteTexture(plaques); RO.gl.deleteTexture(texC); plaques = texC = null; } if (mailles) { for (const m of Object.values(mailles).flat()) { RO.gl.deleteVertexArray(m.vao); RO.gl.deleteBuffer(m.vb); RO.gl.deleteBuffer(m.ib); } mailles = null; } },
  pas: (dt) => R.pas(dt), rendre: () => R.rendre(), doigt: (t, x, y, id) => R.doigt(t, x, y, id),
  monde: (dt) => { if (S.pret && RO.vue !== 'attend') { S.vu += dt; S.theta0 += T / R.periode(0) * dt; } } }; // elle n'attend pas qu'on la regarde
(RO.objets = RO.objets || []).push({ id: 'attend', nom: 'La roue qui attend', entrer: vue.entrer, sortir: vue.sortir, pas: vue.pas, rendre: vue.rendre, doigt: vue.doigt, monde: vue.monde });
}

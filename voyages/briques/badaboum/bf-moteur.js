/* Badaboum & Fils · moteur de démolition (sans DOM ; Node, page ou travailleur).
   Choix : solveur maison plutôt que Rapier. Chaque élément est une boîte rigide ; les liens sont des soudures à
   six degrés de liberté dont l'effort est PLAFONNÉ (compression, traction, cisaillement, flexion) : un lien saturé
   se plie, s'abîme, puis casse. Rapier ne donne ni l'effort ni la plasticité de ses liens, or tout le spectacle est là :
   le poids se reporte, les étages s'écrasent un à un sans arrêter net le bloc du dessus, la façade se fronce.
   Pas 1/60 s, sous-pas à contraintes souples ; aucune horloge, aucun Math.random : même graine, même film. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {};
BF.g = 9.81;
/* réglages de théâtre : ce sont eux qui rendent vraies les cinq lois de MISSIONS.md (voir essais-moteur.mjs) */
BF.reglages = Object.assign({ facade: 5e4, assis: 5, bascule: 3, partAssis: .72, partBascule: .5, porte: .74, raideur: 1.7, nappe: 1.35, dl: .03, lassitude: 6, tour: 2.1, da: .5 }, BF.reglages || {});
/* contraintes admissibles (Pa) de théâtre ; dl, da : allongement et angle avant rupture ; reste : ferraille après fente */
BF.matieres = {
  beton:  { rho: 2400, fc: 15e6, ft: 2.4e6, fv: 3.4e6, fb: 9e6,  dl: .07, da: .16, reste: .10, frott: .8, poudre: 1 },
  acier:  { rho: 7800, fc: 90e6, ft: 90e6,  fv: 50e6,  fb: 120e6, dl: .16, da: .7, reste: .4, frott: .45, poudre: .05 },
  brique: { rho: 1900, fc: 9e6,  ft: .5e6,  fv: 1.1e6, fb: .9e6, dl: .02, da: .03, reste: 0,  frott: .8, poudre: 1.3 },
  pierre: { rho: 2500, fc: 14e6, ft: .5e6,  fv: 1.6e6, fb: 1e6,  dl: .02, da: .03, reste: 0,  frott: .66, poudre: .8 },
  bois:   { rho: 650,  fc: 12e6, ft: 12e6,  fv: 4e6,   fb: 16e6, dl: .08, da: .3, reste: .2, frott: .55, poudre: .2 },
  eau:    { rho: 1000, fc: 5e6, ft: 5e6, fv: 5e6, fb: 5e6, dl: .3, da: .6, reste: 0, frott: .1, poudre: 0 },
  verre:  { rho: 2500, fc: 20e6, ft: 1e6,   fv: 1e6,   fb: 2e6,  dl: .005, da: .01, reste: 0, frott: .4,  poudre: .1 },
};
BF.hasard = function (g) { let a = (g | 0) || 1; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const NB = 2048, NJ = 6000, SJ = 64, NC = 4600, SC = 25, NM = 3000, SM = 30;
const DT = 1 / 60;

BF.monde = function (opt) {
  opt = opt || {};
  const RG = BF.reglages, NS = opt.sousPas || 6, h = DT / NS;
  const rnd = BF.hasard(opt.graine || 1);
  const VIVANTS = opt.maxVivants || 520;
  /* corps */
  let n = 0;
  const P = new Float64Array(NB * 3), Q = new Float64Array(NB * 4), S = new Float64Array(NB * 12), R = new Float64Array(NB * 9);
  const IM = new Float64Array(NB), IL = new Float64Array(NB * 3), IW = new Float64Array(NB * 6), H = new Float64Array(NB * 3);
  const viv = new Uint8Array(NB), vif = new Uint8Array(NB), gen = new Uint8Array(NB), mu = new Float64Array(NB), masse = new Float64Array(NB);
  const Ffl = new Float64Array(NB), Fcp = new Float64Array(NB), Jc = new Float64Array(NB), comp = new Int32Array(NB), axeL = new Uint8Array(NB), mince = new Uint8Array(NB);
  const JcP = new Float64Array(NB * 3), fragil = new Float64Array(NB).fill(1), vig = new Float64Array(NB).fill(1), pasNe = new Int32Array(NB);
  const infos = [], gi = new Uint8Array(NB), dort = new Uint8Array(NB), GR = []; /* groupes : un état par bâtiment (verdict, murs qui rentrent, fût) */
  /* sommeil : une pièce posée depuis un tiers de seconde devient un appui fixe ; un choc ou un départ de voisin la réveille */
  const fige = new Uint8Array(NB), repose = new Uint8Array(NB), IMv = new Float64Array(NB), FX = new Float64Array(NB * 3), eveil = new Uint8Array(NB), act = new Int32Array(NB); let na = 0;
  function figer(i) { fige[i] = 1; IMv[i] = IM[i]; IM[i] = 0; const s = i * 12; for (let c = 0; c < 12; c++) S[s + c] = 0; for (let c = 0; c < 6; c++) IW[i * 6 + c] = 0; for (let c = 0; c < 3; c++) FX[i * 3 + c] = P[i * 3 + c]; }
  function reveiller(i) { if (!fige[i]) return; if (dort[i]) { if (!GR[gi[i]].ferme) eveillerBloc(i); return; } fige[i] = 0; IM[i] = IMv[i]; repose[i] = 0; eveil[i] = 1; matrices(i); }
  function reveillerAutour(i) { for (let j = 1; j < n; j++) if (fige[j] && viv[j] && bb[j * 6] < bb[i * 6 + 3] && bb[j * 6 + 3] > bb[i * 6] && bb[j * 6 + 1] < bb[i * 6 + 4] && bb[j * 6 + 4] > bb[i * 6 + 1] && bb[j * 6 + 2] < bb[i * 6 + 5] && bb[j * 6 + 5] > bb[i * 6 + 2]) reveiller(j); }
  const bb = new Float64Array(NB * 6);
  /* liens */
  let nj = 0;
  const JA = new Int32Array(NJ), JB = new Int32Array(NJ), JV = new Uint8Array(NJ), JSat = new Uint8Array(NJ), J = new Float64Array(NJ * SJ), jinfo = [];
  /* J : 0 la3, 3 lb3, 6 qrest4, 10 axes locaux A 9, 19 rA3, 22 rB3, 25 C3, 28 th3, 31 KL6, 37 KA6, 43 P3, 46 L3, 49 caps Nc Nt V M1 M2 Mt, 55 degat, 56 dl, 57 da, 58 facteur, 59 min P, 60 min L, 61 u */
  const JX = new Float64Array(NJ * 9);
  const lies = new Map();
  const cle = (a, b) => a < b ? a * 4096 + b : b * 4096 + a;
  /* contacts */
  let nc = 0, nm = 0;
  const C = new Float64Array(NC * SC), M = new Float64Array(NM * SM), MA = new Int32Array(NM), MB = new Int32Array(NM), MP = new Int32Array(NM), MN = new Int32Array(NM);
  const HK = new Int32Array(16384), HV = new Int32Array(16384), HT = new Int32Array(16384); let hT = 1; /* table des contacts du pas précédent */
  const hTrouve = (k) => { let h2 = Math.imul(k, 0x9E3779B1) >>> 18; while (HT[h2] === hT) { if (HK[h2] === k) return HV[h2]; h2 = (h2 + 1) & 16383; } return -1; };
  const hPose = (k, v) => { let h2 = Math.imul(k, 0x9E3779B1) >>> 18; while (HT[h2] === hT) h2 = (h2 + 1) & 16383; HT[h2] = hT; HK[h2] = k; HV[h2] = v; };
  const nbl = new Uint16Array(NB); /* nombre de liens par corps */
  let cacheP = new Float64Array(NC * 4), cacheF = new Float64Array(NC * 2);
  const w = { t: 0, ip: 0, evenements: [], bruit: 0, topo: true, stats: { contacts: 0, paires: 0 } };
  let vivants = 0;

  const ev = (type, x, y, z, force, plus) => { const e = { t: w.t, type, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), force: +force.toFixed(3) }; if (plus) Object.assign(e, plus); w.evenements.push(e); return e; };

  function matrices(i) {
    const q = i * 4, x = Q[q], y = Q[q + 1], z = Q[q + 2], s = Q[q + 3], r = i * 9;
    const a = R[r] = 1 - 2 * (y * y + z * z), b = R[r + 1] = 2 * (x * y - s * z), c = R[r + 2] = 2 * (x * z + s * y);
    const d = R[r + 3] = 2 * (x * y + s * z), e = R[r + 4] = 1 - 2 * (x * x + z * z), f = R[r + 5] = 2 * (y * z - s * x);
    const g = R[r + 6] = 2 * (x * z - s * y), k = R[r + 7] = 2 * (y * z + s * x), l = R[r + 8] = 1 - 2 * (x * x + y * y);
    const i0 = IL[i * 3], i1 = IL[i * 3 + 1], i2 = IL[i * 3 + 2], o = i * 6;
    IW[o] = a * a * i0 + b * b * i1 + c * c * i2; IW[o + 1] = a * d * i0 + b * e * i1 + c * f * i2; IW[o + 2] = a * g * i0 + b * k * i1 + c * l * i2;
    IW[o + 3] = d * d * i0 + e * e * i1 + f * f * i2; IW[o + 4] = d * g * i0 + e * k * i1 + f * l * i2; IW[o + 5] = g * g * i0 + k * k * i1 + l * l * i2;
  }
  function corps(c) {
    if (n >= NB) return -1;
    const i = n++, l = c.taille[0], hh = c.taille[1], p = c.taille[2], mat = BF.matieres[c.matiere] || BF.matieres.beton;
    P[i * 3] = c.x; P[i * 3 + 1] = c.y; P[i * 3 + 2] = c.z;
    const q = c.q || [0, 0, 0, 1]; for (let k = 0; k < 4; k++) Q[i * 4 + k] = q[k];
    H[i * 3] = l / 2; H[i * 3 + 1] = hh / 2; H[i * 3 + 2] = p / 2;
    viv[i] = 1; vif[i] = c.vif ? 1 : 0; gen[i] = c.gen || 0; mu[i] = mat.frott; fragil[i] = c.fragil || 1; pasNe[i] = w.ip;
    const vol = l * hh * p; let m = c.poids || vol * mat.rho * (c.plein || 1);
    masse[i] = m;
    if (c.fixe) { IM[i] = 0; IL[i * 3] = IL[i * 3 + 1] = IL[i * 3 + 2] = 0; }
    else {
      m = c.poids ? Math.max(m, 250) : Math.max(m, c.gen ? 700 : 2600); IM[i] = 1 / m; /* les légers sont lestés pour le solveur : invisible, bien plus stable */
      const k = Math.max(l, hh, p) * .3, L2 = Math.max(l, k) ** 2, H2 = Math.max(hh, k) ** 2, P2 = Math.max(p, k) ** 2;
      IL[i * 3] = 12 / (m * (H2 + P2)); IL[i * 3 + 1] = 12 / (m * (L2 + P2)); IL[i * 3 + 2] = 12 / (m * (L2 + H2)); vivants++;
    }
    /* effort qui brise la pièce : flexion entre deux appuis, ou écrasement en bout */
    const t = [l, hh, p], ax = l >= hh && l >= p ? 0 : hh >= p ? 1 : 2, o = [0, 1, 2].filter((k) => k !== ax), e = Math.min(t[o[0]], t[o[1]]), g = Math.max(t[o[0]], t[o[1]]);
    mince[i] = c.genre === 'facade' ? (l < hh && l < p ? 1 : p < hh ? 3 : 2) : 0; axeL[i] = ax; Ffl[i] = 4 * mat.fb * g * e * e / 6 / t[ax] * (c.plein || 1); Fcp[i] = mat.fc * e * g * (c.plein || 1) * (c.force || 1);
    infos[i] = c; gi[i] = c.gi || 0; matrices(i); w.topo = true; return i;
  }
  /* lien : point, normale n (de a vers b), t1, largeurs b1 (selon t1), b2 (selon n×t1) */
  function lien(a, b, d) {
    if (nj >= NJ) return -1;
    const k = nj++, o = k * SJ, m = d.mat; JA[k] = a; JB[k] = b; JV[k] = 1; jinfo[k] = d;
    const ra = a * 9, rb = b * 9, dx = [d.x - P[a * 3], d.y - P[a * 3 + 1], d.z - P[a * 3 + 2]], dy = [d.x - P[b * 3], d.y - P[b * 3 + 1], d.z - P[b * 3 + 2]];
    for (let c = 0; c < 3; c++) { J[o + c] = R[ra + c] * dx[0] + R[ra + 3 + c] * dx[1] + R[ra + 6 + c] * dx[2]; J[o + 3 + c] = R[rb + c] * dy[0] + R[rb + 3 + c] * dy[1] + R[rb + 6 + c] * dy[2]; }
    repos(k);
    const nn = d.n, t1 = d.t, t2 = [nn[1] * t1[2] - nn[2] * t1[1], nn[2] * t1[0] - nn[0] * t1[2], nn[0] * t1[1] - nn[1] * t1[0]], ax = [nn, t1, t2];
    for (let q = 0; q < 3; q++) for (let c = 0; c < 3; c++) J[o + 10 + q * 3 + c] = R[ra + c] * ax[q][0] + R[ra + 3 + c] * ax[q][1] + R[ra + 6 + c] * ax[q][2];
    const A = d.b1 * d.b2, f = d.force == null ? 1 : d.force;
    J[o + 49] = m.fc * A * f; J[o + 50] = m.ft * A * f; J[o + 51] = m.fv * A * f;
    J[o + 52] = m.fb * d.b1 * d.b2 * d.b2 / 6 * f; J[o + 53] = m.fb * d.b2 * d.b1 * d.b1 / 6 * f; J[o + 54] = Math.min(J[o + 52], J[o + 53]) * 1.5;
    if (d.fM) { J[o + 52] *= d.fM; J[o + 53] *= d.fM; J[o + 54] *= d.fM; }
    if (d.capM) { J[o + 52] = d.capM; J[o + 53] = d.capM; J[o + 54] = d.capM * 1.5; } if (d.capT) J[o + 50] = d.capT; if (d.capV) J[o + 51] = d.capV; if (d.capN) J[o + 49] = d.capN;
    J[o + 55] = d.degat || 0; J[o + 56] = d.dl || m.dl; J[o + 57] = d.da || m.da; J[o + 58] = 1;
    const c = cle(a, b); lies.set(c, (lies.get(c) || 0) + 1); nbl[a]++; nbl[b]++; w.topo = true; return k;
  }
  function repos(k) { /* rotation de repos = conj(qa)·qb */
    const a = JA[k] * 4, b = JB[k] * 4, o = k * SJ + 6, ax = -Q[a], ay = -Q[a + 1], az = -Q[a + 2], aw = Q[a + 3], bx = Q[b], by = Q[b + 1], bz = Q[b + 2], bw = Q[b + 3];
    J[o] = aw * bx + ax * bw + ay * bz - az * by; J[o + 1] = aw * by - ax * bz + ay * bw + az * bx; J[o + 2] = aw * bz + ax * by - ay * bx + az * bw; J[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
  }
  function couperLien(k) {
    if (!JV[k]) return; reveiller(JA[k]); reveiller(JB[k]); JV[k] = 0; const a = JA[k], b = JB[k], c = cle(a, b), v = (lies.get(c) || 1) - 1; if (v) lies.set(c, v); else lies.delete(c); nbl[a]--; nbl[b]--;
    vif[a] = 1; vif[b] = 1; w.topo = true;
  }
  const liensDe = (i) => { const r = []; for (let k = 0; k < nj; k++) if (JV[k] && (JA[k] === i || JB[k] === i)) r.push(k); return r; };

  /* inverse d'une matrice symétrique xx xy xz yy yz zz */
  function inv6(a, b, c, d, e, f, T, o) {
    const A = d * f - e * e, B = c * e - b * f, D = b * e - c * d; let t = a * A + b * B + c * D; t = t > 1e-300 ? 1 / t : 0;
    T[o] = A * t; T[o + 1] = B * t; T[o + 2] = D * t; T[o + 3] = (a * f - c * c) * t; T[o + 4] = (b * c - a * e) * t; T[o + 5] = (a * d - b * b) * t;
  }
  function kPoint(i, x, y, z, K) { /* ajoute im·I − [r]·Iw·[r] */
    const o = i * 6, a = IW[o], b = IW[o + 1], c = IW[o + 2], d = IW[o + 3], e = IW[o + 4], f = IW[o + 5], m = IM[i];
    K[0] += m + z * z * d - 2 * y * z * e + y * y * f; K[1] += -z * z * b + x * z * e + y * z * c - x * y * f; K[2] += y * z * b - y * y * c - x * z * d + x * y * e;
    K[3] += m + z * z * a - 2 * x * z * c + x * x * f; K[4] += -y * z * a + x * y * c + x * z * b - x * x * e; K[5] += m + y * y * a - 2 * x * y * b + x * x * d;
  }
  const K = new Float64Array(6);
  function preparerLiens() {
    for (let k = 0; k < nj; k++) {
      if (!JV[k] || (IM[JA[k]] === 0 && IM[JB[k]] === 0)) continue;
      const o = k * SJ, a = JA[k], b = JB[k], ra = a * 9, rb = b * 9, lx = J[o], ly = J[o + 1], lz = J[o + 2], mx = J[o + 3], my = J[o + 4], mz = J[o + 5];
      const ax = R[ra] * lx + R[ra + 1] * ly + R[ra + 2] * lz, ay = R[ra + 3] * lx + R[ra + 4] * ly + R[ra + 5] * lz, az = R[ra + 6] * lx + R[ra + 7] * ly + R[ra + 8] * lz;
      const bx = R[rb] * mx + R[rb + 1] * my + R[rb + 2] * mz, by = R[rb + 3] * mx + R[rb + 4] * my + R[rb + 5] * mz, bz = R[rb + 6] * mx + R[rb + 7] * my + R[rb + 8] * mz;
      J[o + 19] = ax; J[o + 20] = ay; J[o + 21] = az; J[o + 22] = bx; J[o + 23] = by; J[o + 24] = bz;
      J[o + 25] = P[b * 3] + bx - P[a * 3] - ax; J[o + 26] = P[b * 3 + 1] + by - P[a * 3 + 1] - ay; J[o + 27] = P[b * 3 + 2] + bz - P[a * 3 + 2] - az;
      /* erreur d'angle : qb · conj(qa·qrepos) */
      const qa = a * 4, qb = b * 4, x1 = Q[qa], y1 = Q[qa + 1], z1 = Q[qa + 2], w1 = Q[qa + 3], x2 = J[o + 6], y2 = J[o + 7], z2 = J[o + 8], w2 = J[o + 9];
      const cx = -(w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2), cy = -(w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2), cz = -(w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2), cw = w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2;
      const x3 = Q[qb], y3 = Q[qb + 1], z3 = Q[qb + 2], w3 = Q[qb + 3];
      const s = (w3 * cw - x3 * cx - y3 * cy - z3 * cz) < 0 ? -2 : 2;
      J[o + 28] = s * (w3 * cx + x3 * cw + y3 * cz - z3 * cy); J[o + 29] = s * (w3 * cy - x3 * cz + y3 * cw + z3 * cx); J[o + 30] = s * (w3 * cz + x3 * cy - y3 * cx + z3 * cw);
      /* rappel borné : un lien étiré ne doit jamais devenir une catapulte */
      let q0 = J[o + 25] ** 2 + J[o + 26] ** 2 + J[o + 27] ** 2; if (q0 > 4e-4) { q0 = .02 / Math.sqrt(q0); J[o + 25] *= q0; J[o + 26] *= q0; J[o + 27] *= q0; } q0 = J[o + 28] ** 2 + J[o + 29] ** 2 + J[o + 30] ** 2; if (q0 > 9e-4) { q0 = .03 / Math.sqrt(q0); J[o + 28] *= q0; J[o + 29] *= q0; J[o + 30] *= q0; }
      K[0] = K[1] = K[2] = K[3] = K[4] = K[5] = 0; kPoint(a, ax, ay, az, K); kPoint(b, bx, by, bz, K); inv6(K[0], K[1], K[2], K[3], K[4], K[5], J, o + 31);
      const ia = a * 6, ib = b * 6; inv6(IW[ia] + IW[ib], IW[ia + 1] + IW[ib + 1], IW[ia + 2] + IW[ib + 2], IW[ia + 3] + IW[ib + 3], IW[ia + 4] + IW[ib + 4], IW[ia + 5] + IW[ib + 5], J, o + 37);
      const X = k * 9; for (let q = 0; q < 9; q += 3) { const u = J[o + 10 + q], v = J[o + 11 + q], z = J[o + 12 + q]; X9(X + q, ra, u, v, z); }
      const f = (1 - .65 * J[o + 55]) * J[o + 58] * h * (vig[a] > vig[b] ? vig[a] : vig[b]); J[o + 62] = f;
      J[o + 59] = Math.min(J[o + 49], J[o + 50], J[o + 51]) * f; J[o + 60] = Math.min(J[o + 52], J[o + 53], J[o + 54]) * f; JSat[k] = 0;
    }
  }
  function X9(X, ra, u, v, z) { JX[X] = R[ra] * u + R[ra + 1] * v + R[ra + 2] * z; JX[X + 1] = R[ra + 3] * u + R[ra + 4] * v + R[ra + 5] * z; JX[X + 2] = R[ra + 6] * u + R[ra + 7] * v + R[ra + 8] * z; }
  function amorcerLiens() {
    for (let k = 0; k < nj; k++) { if (!JV[k] || (IM[JA[k]] === 0 && IM[JB[k]] === 0)) continue; const o = k * SJ; appliquer(k, o); }
  }
  function appliquer(k, o) {
    const px = J[o + 43], py = J[o + 44], pz = J[o + 45], lx = J[o + 46], ly = J[o + 47], lz = J[o + 48];
    const a = JA[k], b = JB[k], sa = a * 12, sb = b * 12, ia = a * 6, ib = b * 6, ma = IM[a], mb = IM[b];
    const ax = J[o + 19], ay = J[o + 20], az = J[o + 21], bx = J[o + 22], by = J[o + 23], bz = J[o + 24];
    if (ma) {
      S[sa] -= ma * px; S[sa + 1] -= ma * py; S[sa + 2] -= ma * pz;
      const x = lx + ay * pz - az * py, y = ly + az * px - ax * pz, z = lz + ax * py - ay * px;
      S[sa + 3] -= IW[ia] * x + IW[ia + 1] * y + IW[ia + 2] * z; S[sa + 4] -= IW[ia + 1] * x + IW[ia + 3] * y + IW[ia + 4] * z; S[sa + 5] -= IW[ia + 2] * x + IW[ia + 4] * y + IW[ia + 5] * z;
    }
    if (mb) {
      S[sb] += mb * px; S[sb + 1] += mb * py; S[sb + 2] += mb * pz;
      const x = lx + by * pz - bz * py, y = ly + bz * px - bx * pz, z = lz + bx * py - by * px;
      S[sb + 3] += IW[ib] * x + IW[ib + 1] * y + IW[ib + 2] * z; S[sb + 4] += IW[ib + 1] * x + IW[ib + 3] * y + IW[ib + 4] * z; S[sb + 5] += IW[ib + 2] * x + IW[ib + 4] * y + IW[ib + 5] * z;
    }
  }
  const omJ = 2 * Math.PI * 60, a1J = 2 * 2 + h * omJ, a2J = h * omJ * a1J, a3J = 1 / (1 + a2J), brJ = omJ / a1J, msJ = a2J * a3J, isJ = a3J;
  function resoudreLiens(biais) {
    const br = biais ? brJ : 0, ms = biais ? msJ : 1, is = biais ? isJ : 0;
    for (let k = 0; k < nj; k++) {
      if (!JV[k] || (IM[JA[k]] === 0 && IM[JB[k]] === 0)) continue;
      const o = k * SJ, sa = JA[k] * 12, sb = JB[k] * 12, X = k * 9;
      /* angle */
      let x = ms * (S[sb + 3] - S[sa + 3] + br * (J[o + 28] + S[sb + 9] - S[sa + 9])), y = ms * (S[sb + 4] - S[sa + 4] + br * (J[o + 29] + S[sb + 10] - S[sa + 10])), z = ms * (S[sb + 5] - S[sa + 5] + br * (J[o + 30] + S[sb + 11] - S[sa + 11]));
      const L0 = J[o + 46], L1 = J[o + 47], L2 = J[o + 48];
      let l0 = L0 * (1 - is) - (J[o + 37] * x + J[o + 38] * y + J[o + 39] * z), l1 = L1 * (1 - is) - (J[o + 38] * x + J[o + 40] * y + J[o + 41] * z), l2 = L2 * (1 - is) - (J[o + 39] * x + J[o + 41] * y + J[o + 42] * z);
      if (l0 * l0 + l1 * l1 + l2 * l2 > J[o + 60] * J[o + 60]) {
        const f = J[o + 62], cn = J[o + 54] * f, c1 = J[o + 52] * f, c2 = J[o + 53] * f;
        let u = l0 * JX[X] + l1 * JX[X + 1] + l2 * JX[X + 2], v = l0 * JX[X + 3] + l1 * JX[X + 4] + l2 * JX[X + 5], q = l0 * JX[X + 6] + l1 * JX[X + 7] + l2 * JX[X + 8], c = 0;
        if (u > cn) { u = cn; c = 1; } else if (u < -cn) { u = -cn; c = 1; }
        if (v > c1) { v = c1; c = 1; } else if (v < -c1) { v = -c1; c = 1; }
        if (q > c2) { q = c2; c = 1; } else if (q < -c2) { q = -c2; c = 1; }
        if (c) { JSat[k] |= 2; l0 = u * JX[X] + v * JX[X + 3] + q * JX[X + 6]; l1 = u * JX[X + 1] + v * JX[X + 4] + q * JX[X + 7]; l2 = u * JX[X + 2] + v * JX[X + 5] + q * JX[X + 8]; }
      }
      J[o + 46] = l0; J[o + 47] = l1; J[o + 48] = l2;
      const dl0 = l0 - L0, dl1 = l1 - L1, dl2 = l2 - L2, a = JA[k], b = JB[k], ia = a * 6, ib = b * 6;
      S[sa + 3] -= IW[ia] * dl0 + IW[ia + 1] * dl1 + IW[ia + 2] * dl2; S[sa + 4] -= IW[ia + 1] * dl0 + IW[ia + 3] * dl1 + IW[ia + 4] * dl2; S[sa + 5] -= IW[ia + 2] * dl0 + IW[ia + 4] * dl1 + IW[ia + 5] * dl2;
      S[sb + 3] += IW[ib] * dl0 + IW[ib + 1] * dl1 + IW[ib + 2] * dl2; S[sb + 4] += IW[ib + 1] * dl0 + IW[ib + 3] * dl1 + IW[ib + 4] * dl2; S[sb + 5] += IW[ib + 2] * dl0 + IW[ib + 4] * dl1 + IW[ib + 5] * dl2;
      /* point */
      const ax = J[o + 19], ay = J[o + 20], az = J[o + 21], bx = J[o + 22], by = J[o + 23], bz = J[o + 24];
      const wa0 = S[sa + 3], wa1 = S[sa + 4], wa2 = S[sa + 5], wb0 = S[sb + 3], wb1 = S[sb + 4], wb2 = S[sb + 5];
      x = S[sb] - S[sa] + wb1 * bz - wb2 * by - wa1 * az + wa2 * ay; y = S[sb + 1] - S[sa + 1] + wb2 * bx - wb0 * bz - wa2 * ax + wa0 * az; z = S[sb + 2] - S[sa + 2] + wb0 * by - wb1 * bx - wa0 * ay + wa1 * ax;
      if (biais) {
        const ta0 = S[sa + 9], ta1 = S[sa + 10], ta2 = S[sa + 11], tb0 = S[sb + 9], tb1 = S[sb + 10], tb2 = S[sb + 11];
        x = ms * (x + br * (J[o + 25] + S[sb + 6] - S[sa + 6] + tb1 * bz - tb2 * by - ta1 * az + ta2 * ay));
        y = ms * (y + br * (J[o + 26] + S[sb + 7] - S[sa + 7] + tb2 * bx - tb0 * bz - ta2 * ax + ta0 * az));
        z = ms * (z + br * (J[o + 27] + S[sb + 8] - S[sa + 8] + tb0 * by - tb1 * bx - ta0 * ay + ta1 * ax));
      }
      const P0 = J[o + 43], P1 = J[o + 44], P2 = J[o + 45];
      let p0 = P0 * (1 - is) - (J[o + 31] * x + J[o + 32] * y + J[o + 33] * z), p1 = P1 * (1 - is) - (J[o + 32] * x + J[o + 34] * y + J[o + 35] * z), p2 = P2 * (1 - is) - (J[o + 33] * x + J[o + 35] * y + J[o + 36] * z);
      if (p0 * p0 + p1 * p1 + p2 * p2 > J[o + 59] * J[o + 59]) {
        const f = J[o + 62], nx = JX[X], ny = JX[X + 1], nz = JX[X + 2]; let u = p0 * nx + p1 * ny + p2 * nz, tx = p0 - u * nx, ty = p1 - u * ny, tz = p2 - u * nz, c = 0;
        const cv = J[o + 51] * f + (u > 0 ? .5 * u : 0), cc = J[o + 49] * f, ct = J[o + 50] * f;
        if (u > cc) { u = cc; c = 1; } else if (u < -ct) { u = -ct; c = 1; }
        const t = tx * tx + ty * ty + tz * tz; if (t > cv * cv) { const s = cv / Math.sqrt(t); tx *= s; ty *= s; tz *= s; c = 1; }
        if (c) { JSat[k] |= 1; p0 = u * nx + tx; p1 = u * ny + ty; p2 = u * nz + tz; }
      }
      J[o + 43] = p0; J[o + 44] = p1; J[o + 45] = p2;
      const px = p0 - P0, py = p1 - P1, pz = p2 - P2, ma = IM[a], mb = IM[b];
      if (ma) {
        S[sa] -= ma * px; S[sa + 1] -= ma * py; S[sa + 2] -= ma * pz; const u = ay * pz - az * py, v = az * px - ax * pz, q = ax * py - ay * px;
        S[sa + 3] -= IW[ia] * u + IW[ia + 1] * v + IW[ia + 2] * q; S[sa + 4] -= IW[ia + 1] * u + IW[ia + 3] * v + IW[ia + 4] * q; S[sa + 5] -= IW[ia + 2] * u + IW[ia + 4] * v + IW[ia + 5] * q;
      }
      if (mb) {
        S[sb] += mb * px; S[sb + 1] += mb * py; S[sb + 2] += mb * pz; const u = by * pz - bz * py, v = bz * px - bx * pz, q = bx * py - by * px;
        S[sb + 3] += IW[ib] * u + IW[ib + 1] * v + IW[ib + 2] * q; S[sb + 4] += IW[ib + 1] * u + IW[ib + 3] * v + IW[ib + 4] * q; S[sb + 5] += IW[ib + 2] * u + IW[ib + 4] * v + IW[ib + 5] * q;
      }
    }
  }

  /* ---------- contacts ---------- */
  const Cx = new Float64Array(NC * 3), pts = new Float64Array(64), pt2 = new Float64Array(64), cc = new Float64Array(9), ca = new Float64Array(9), cv = new Float64Array(48);
  let np = 0; const NV = new Float64Array(3); /* normale du contact courant (tableau : une variable partagée serait emballée à chaque écriture) */
  function boites(i, j, marge) { /* remplit pts (x,y,z,sep) et n (i vers j) */
    const a = i * 9, b = j * 9, dx = P[j * 3] - P[i * 3], dy = P[j * 3 + 1] - P[i * 3 + 1], dz = P[j * 3 + 2] - P[i * 3 + 2];
    const h0 = H[i * 3], h1 = H[i * 3 + 1], h2 = H[i * 3 + 2], k0 = H[j * 3], k1 = H[j * 3 + 1], k2 = H[j * 3 + 2];
    for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) { const c = R[a + u] * R[b + v] + R[a + 3 + u] * R[b + 3 + v] + R[a + 6 + u] * R[b + 6 + v]; cc[u * 3 + v] = c; ca[u * 3 + v] = (c < 0 ? -c : c) + 1e-9; }
    const t0 = R[a] * dx + R[a + 3] * dy + R[a + 6] * dz, t1 = R[a + 1] * dx + R[a + 4] * dy + R[a + 7] * dz, t2 = R[a + 2] * dx + R[a + 5] * dy + R[a + 8] * dz;
    let best = -1e9, ax = -1, s;
    s = Math.abs(t0) - h0 - k0 * ca[0] - k1 * ca[1] - k2 * ca[2]; if (s > marge) return 0; if (s > best) { best = s; ax = 0; }
    s = Math.abs(t1) - h1 - k0 * ca[3] - k1 * ca[4] - k2 * ca[5]; if (s > marge) return 0; if (s > best) { best = s; ax = 1; }
    s = Math.abs(t2) - h2 - k0 * ca[6] - k1 * ca[7] - k2 * ca[8]; if (s > marge) return 0; if (s > best) { best = s; ax = 2; }
    let bestB = -1e9, axb = -1;
    for (let v = 0; v < 3; v++) { const t = R[b + v] * dx + R[b + 3 + v] * dy + R[b + 6 + v] * dz; s = Math.abs(t) - H[j * 3 + v] - h0 * ca[v] - h1 * ca[3 + v] - h2 * ca[6 + v]; if (s > marge) return 0; if (s > bestB) { bestB = s; axb = v; } }
    let eb = -1e9, ei = 0, ej = 0;
    for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) {
      const c = cc[u * 3 + v], l = 1 - c * c; if (l < .003) continue;
      const u1 = (u + 1) % 3, u2 = (u + 2) % 3, v1 = (v + 1) % 3, v2 = (v + 2) % 3, T1 = u1 === 0 ? t0 : u1 === 1 ? t1 : t2, T2 = u2 === 0 ? t0 : u2 === 1 ? t1 : t2;
      s = (Math.abs(T2 * cc[u1 * 3 + v] - T1 * cc[u2 * 3 + v]) - H[i * 3 + u1] * ca[u2 * 3 + v] - H[i * 3 + u2] * ca[u1 * 3 + v] - H[j * 3 + v1] * ca[u * 3 + v2] - H[j * 3 + v2] * ca[u * 3 + v1]) / Math.sqrt(l);
      if (s > marge) return 0; if (s > eb) { eb = s; ei = u; ej = v; }
    }
    np = 0;
    const bf = best > bestB ? best : bestB;
    if (eb > bf + .02 && eb > bf * .9) { /* arête contre arête */
      const ux = R[a + ei], uy = R[a + 3 + ei], uz = R[a + 6 + ei], vx = R[b + ej], vy = R[b + 3 + ej], vz = R[b + 6 + ej];
      NV[0] = uy * vz - uz * vy; NV[1] = uz * vx - ux * vz; NV[2] = ux * vy - uy * vx; const l = 1 / Math.sqrt(NV[0] * NV[0] + NV[1] * NV[1] + NV[2] * NV[2]); NV[0] *= l; NV[1] *= l; NV[2] *= l;
      if (NV[0] * dx + NV[1] * dy + NV[2] * dz < 0) { NV[0] = -NV[0]; NV[1] = -NV[1]; NV[2] = -NV[2]; }
      let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], X = P[j * 3], Y = P[j * 3 + 1], Z = P[j * 3 + 2];
      for (let u = 0; u < 3; u++) { if (u !== ei) { const gx = R[a + u], gy = R[a + 3 + u], gz = R[a + 6 + u], q = (gx * NV[0] + gy * NV[1] + gz * NV[2]) > 0 ? H[i * 3 + u] : -H[i * 3 + u]; x += gx * q; y += gy * q; z += gz * q; } if (u !== ej) { const gx = R[b + u], gy = R[b + 3 + u], gz = R[b + 6 + u], q = (gx * NV[0] + gy * NV[1] + gz * NV[2]) < 0 ? H[j * 3 + u] : -H[j * 3 + u]; X += gx * q; Y += gy * q; Z += gz * q; } }
      const wx = x - X, wy = y - Y, wz = z - Z, bbb = ux * vx + uy * vy + uz * vz, d = ux * wx + uy * wy + uz * wz, e = vx * wx + vy * wy + vz * wz, D = 1 - bbb * bbb;
      let sc = (bbb * e - d) / D, tc = (e - bbb * d) / D; const hi = H[i * 3 + ei], hj = H[j * 3 + ej]; sc = sc > hi ? hi : sc < -hi ? -hi : sc; tc = tc > hj ? hj : tc < -hj ? -hj : tc;
      pts[0] = (x + ux * sc + X + vx * tc) / 2; pts[1] = (y + uy * sc + Y + vy * tc) / 2; pts[2] = (z + uz * sc + Z + vz * tc) / 2; pts[3] = eb; np = 1; return 1;
    }
    /* face de référence */
    let r = i, o = j, ar = ax, inv = false; if (bestB > best + .004) { r = j; o = i; ar = axb; inv = true; }
    const ro = r * 9, oo = o * 9, sx = inv ? -dx : dx, sy = inv ? -dy : dy, sz = inv ? -dz : dz;
    let nx = R[ro + ar], ny = R[ro + 3 + ar], nz = R[ro + 6 + ar]; if (nx * sx + ny * sy + nz * sz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    /* face incidente */
    let bi = 0, bv = 0; for (let v = 0; v < 3; v++) { const d = R[oo + v] * nx + R[oo + 3 + v] * ny + R[oo + 6 + v] * nz, e = d < 0 ? -d : d; if (e > bv) { bv = e; bi = d > 0 ? v : v + 3; } }
    const iv = bi % 3, sg = bi < 3 ? -1 : 1, i1 = (iv + 1) % 3, i2 = (iv + 2) % 3, hI = H[o * 3 + iv] * sg, hA = H[o * 3 + i1], hB = H[o * 3 + i2];
    const fx = P[o * 3] + R[oo + iv] * hI - P[r * 3], fy = P[o * 3 + 1] + R[oo + 3 + iv] * hI - P[r * 3 + 1], fz = P[o * 3 + 2] + R[oo + 6 + iv] * hI - P[r * 3 + 2];
    const r1 = (ar + 1) % 3, r2 = (ar + 2) % 3, ux = R[ro + r1], uy = R[ro + 3 + r1], uz = R[ro + 6 + r1], vx = R[ro + r2], vy = R[ro + 3 + r2], vz = R[ro + 6 + r2], hr = H[r * 3 + ar];
    /* coordonnées 2D (u,v,s) dans le repère de la face */
    const cu = fx * ux + fy * uy + fz * uz, cw = fx * vx + fy * vy + fz * vz, cs = fx * nx + fy * ny + fz * nz - hr;
    const a1u = (R[oo + i1] * ux + R[oo + 3 + i1] * uy + R[oo + 6 + i1] * uz) * hA, a1v = (R[oo + i1] * vx + R[oo + 3 + i1] * vy + R[oo + 6 + i1] * vz) * hA, a1s = (R[oo + i1] * nx + R[oo + 3 + i1] * ny + R[oo + 6 + i1] * nz) * hA;
    const a2u = (R[oo + i2] * ux + R[oo + 3 + i2] * uy + R[oo + 6 + i2] * uz) * hB, a2v = (R[oo + i2] * vx + R[oo + 3 + i2] * vy + R[oo + 6 + i2] * vz) * hB, a2s = (R[oo + i2] * nx + R[oo + 3 + i2] * ny + R[oo + 6 + i2] * nz) * hB;
    let A = cv, B = pt2, m = 4;
    A[0] = cu + a1u + a2u; A[1] = cw + a1v + a2v; A[2] = cs + a1s + a2s; A[3] = cu - a1u + a2u; A[4] = cw - a1v + a2v; A[5] = cs - a1s + a2s;
    A[6] = cu - a1u - a2u; A[7] = cw - a1v - a2v; A[8] = cs - a1s - a2s; A[9] = cu + a1u - a2u; A[10] = cw + a1v - a2v; A[11] = cs + a1s - a2s;
    for (let c = 0; c < 4 && m; c++) {
      const k = c >> 1, sgn = c & 1 ? -1 : 1, lim = H[r * 3 + (k ? r2 : r1)]; let q = 0;
      for (let e = 0; e < m; e++) {
        const f = (e + 1) % m * 3, g = e * 3, d1 = sgn * A[g + k] - lim, d2 = sgn * A[f + k] - lim;
        if (d1 <= 0) { B[q] = A[g]; B[q + 1] = A[g + 1]; B[q + 2] = A[g + 2]; q += 3; }
        if ((d1 < 0 && d2 > 0) || (d1 > 0 && d2 < 0)) { const t = d1 / (d1 - d2); B[q] = A[g] + t * (A[f] - A[g]); B[q + 1] = A[g + 1] + t * (A[f + 1] - A[g + 1]); B[q + 2] = A[g + 2] + t * (A[f + 2] - A[g + 2]); q += 3; }
      }
      m = q / 3; const T = A; A = B; B = T;
    }
    let q = 0; for (let e = 0; e < m; e++) if (A[e * 3 + 2] <= marge) { if (q !== e) { A[q * 3] = A[e * 3]; A[q * 3 + 1] = A[e * 3 + 1]; A[q * 3 + 2] = A[e * 3 + 2]; } q++; }
    m = q; if (!m) return 0;
    let g0 = 0, g1 = 1, g2 = 2, g3 = 3, nk = m;
    if (m > 4) {
      let bq = 1e9; for (let e = 0; e < m; e++) if (A[e * 3 + 2] < bq) { bq = A[e * 3 + 2]; g0 = e; }
      bq = -1; for (let e = 0; e < m; e++) { const x = A[e * 3] - A[g0 * 3], y = A[e * 3 + 1] - A[g0 * 3 + 1], d = x * x + y * y; if (d > bq) { bq = d; g1 = e; } }
      const ex = A[g1 * 3] - A[g0 * 3], ey = A[g1 * 3 + 1] - A[g0 * 3 + 1]; let mx = 0, mn = 0; g2 = g3 = -1;
      for (let e = 0; e < m; e++) { const d = ex * (A[e * 3 + 1] - A[g0 * 3 + 1]) - ey * (A[e * 3] - A[g0 * 3]); if (d > mx + 1e-6) { mx = d; g2 = e; } if (d < mn - 1e-6) { mn = d; g3 = e; } }
      nk = 2; if (g2 >= 0) nk++; if (g3 >= 0) { if (g2 < 0) g2 = g3; nk++; }
    }
    for (let e = 0; e < nk; e++) {
      const g = (e === 0 ? g0 : e === 1 ? g1 : e === 2 ? g2 : g3) * 3, U = A[g], V = A[g + 1], sp = A[g + 2], hh = hr + sp * .5;
      pts[e * 4] = P[r * 3] + ux * U + vx * V + nx * hh; pts[e * 4 + 1] = P[r * 3 + 1] + uy * U + vy * V + ny * hh; pts[e * 4 + 2] = P[r * 3 + 2] + uz * U + vz * V + nz * hh; pts[e * 4 + 3] = sp;
    }
    np = nk; if (inv) { NV[0] = -nx; NV[1] = -ny; NV[2] = -nz; } else { NV[0] = nx; NV[1] = ny; NV[2] = nz; }
    return np;
  }
  const K2 = new Float64Array(6);
  function effortMax(i, etale) { /* plafond de ce que la pièce encaisse par contact */
    if (!IM[i] && !fige[i]) return 1e12; if (infos[i].insecable || (infos[i].genre === 'contenu' && infos[i].givre == null)) return 1e12;
    if (mince[i]) { const t = i * 9 + mince[i] - 1; if (Math.abs(NV[0] * R[t] + NV[1] * R[t + 3] + NV[2] * R[t + 6]) < .6) return RG.facade; } /* façade prise par la tranche : elle flambe, elle ne porte rien */
    if (gen[i] >= 3) return 1e12;
    const a = i * 9 + axeL[i], c = Math.abs(NV[0] * R[a] + NV[1] * R[a + 3] + NV[2] * R[a + 6]);
    if (c > .8) return Fcp[i] * fragil[i] * vig[i];
    const L = 2 * H[i * 3 + axeL[i]], q = etale / L; return Ffl[i] * fragil[i] * vig[i] * (1.6 + 40 * q * q);
  }
  const aEveiller = [], pose = new Int32Array(NB); /* dernier pas où la pièce touchait quelque chose : on ne s'endort pas en l'air */
  /* un bâtiment endormi ne coûte rien ; touché, il se réveille d'un bloc */
  function eveillerBloc(i) { const g = gi[i]; for (let j = 1; j < n; j++) if (viv[j] && dort[j] && gi[j] === g) { dort[j] = 0; reveiller(j); eveil[j] = 1; } }
  function endormir(g) { for (let j = 1; j < n; j++) if (viv[j] && gi[j] === g && IM[j]) { dort[j] = 1; figer(j); } }
  function ajouterContact(i, j) {
    if (nm >= NM || nc + np > NC) return;
    if (fige[i] !== fige[j]) { const f = fige[i] ? i : j, s = (fige[i] ? j : i) * 12; if (S[s] * S[s] + S[s + 1] * S[s + 1] + S[s + 2] * S[s + 2] > .5) aEveiller.push(f); } /* au pas suivant : les masses du pas en cours sont déjà réparties */
    pose[i] = pose[j] = w.ip; const m = nm++, o = m * SM; MA[m] = i; MB[m] = j; MP[m] = nc; MN[m] = np;
    let mx = 0, my = 0, mz = 0; for (let e = 0; e < np; e++) { mx += pts[e * 4]; my += pts[e * 4 + 1]; mz += pts[e * 4 + 2]; } mx /= np; my /= np; mz /= np;
    let et = 0; for (let e = 0; e < np; e++) { const d = Math.hypot(pts[e * 4] - mx, pts[e * 4 + 1] - my, pts[e * 4 + 2] - mz); if (d > et) et = d; } et *= 2;
    const cap = (i === 0 && mince[j] && gen[j] ? 1e12 : Math.min(effortMax(i, et), effortMax(j, et))) * h / np; /* un panneau déjà plié ne s'enfonce pas dans le sol */
    M[o + 24] = cap * np / h; M[o + 25] = mx; M[o + 26] = my; M[o + 27] = mz; M[o + 28] = 0;
    /* tangentes */
    let tx, ty, tz; if (Math.abs(NV[0]) < .7) { tx = 0; ty = NV[2]; tz = -NV[1]; } else { tx = -NV[2]; ty = 0; tz = NV[0]; } const l = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz); tx *= l; ty *= l; tz *= l;
    M[o] = tx; M[o + 1] = ty; M[o + 2] = tz; M[o + 3] = NV[1] * tz - NV[2] * ty; M[o + 4] = NV[2] * tx - NV[0] * tz; M[o + 5] = NV[0] * ty - NV[1] * tx;
    const ax = mx - P[i * 3], ay = my - P[i * 3 + 1], az = mz - P[i * 3 + 2], bx = mx - P[j * 3], by = my - P[j * 3 + 1], bz = mz - P[j * 3 + 2];
    M[o + 6] = ax; M[o + 7] = ay; M[o + 8] = az; M[o + 9] = bx; M[o + 10] = by; M[o + 11] = bz;
    K2[0] = K2[1] = K2[2] = K2[3] = K2[4] = K2[5] = 0; kPoint(i, ax, ay, az, K2); kPoint(j, bx, by, bz, K2);
    for (let q = 0; q < 2; q++) { const x = M[o + q * 3], y = M[o + q * 3 + 1], z = M[o + q * 3 + 2]; M[o + 12 + q] = 1 / (K2[0] * x * x + K2[3] * y * y + K2[5] * z * z + 2 * (K2[1] * x * y + K2[2] * x * z + K2[4] * y * z)); }
    M[o + 14] = M[o + 15] = 0; M[o + 16] = Math.sqrt(mu[i] * mu[j]); M[o + 17] = NV[0]; M[o + 18] = NV[1]; M[o + 19] = NV[2];
    const k = cle(i, j), old = hTrouve(k); let on = 0, od = 0;
    if (old >= 0) { od = old >> 3; on = old & 7; M[o + 14] = cacheF[od * 2]; M[o + 15] = cacheF[od * 2 + 1]; }
    for (let e = 0; e < np; e++) {
      const c = (nc + e) * SC, x = pts[e * 4], y = pts[e * 4 + 1], z = pts[e * 4 + 2], qx = x - P[i * 3], qy = y - P[i * 3 + 1], qz = z - P[i * 3 + 2], rx = x - P[j * 3], ry = y - P[j * 3 + 1], rz = z - P[j * 3 + 2];
      const u0 = qy * NV[2] - qz * NV[1], u1 = qz * NV[0] - qx * NV[2], u2 = qx * NV[1] - qy * NV[0], v0 = ry * NV[2] - rz * NV[1], v1 = rz * NV[0] - rx * NV[2], v2 = rx * NV[1] - ry * NV[0], ia = i * 6, ib = j * 6;
      C[c] = NV[0]; C[c + 1] = NV[1]; C[c + 2] = NV[2]; C[c + 3] = u0; C[c + 4] = u1; C[c + 5] = u2; C[c + 6] = v0; C[c + 7] = v1; C[c + 8] = v2;
      const p0 = C[c + 9] = IW[ia] * u0 + IW[ia + 1] * u1 + IW[ia + 2] * u2, p1 = C[c + 10] = IW[ia + 1] * u0 + IW[ia + 3] * u1 + IW[ia + 4] * u2, p2 = C[c + 11] = IW[ia + 2] * u0 + IW[ia + 4] * u1 + IW[ia + 5] * u2;
      const q0 = C[c + 12] = IW[ib] * v0 + IW[ib + 1] * v1 + IW[ib + 2] * v2, q1 = C[c + 13] = IW[ib + 1] * v0 + IW[ib + 3] * v1 + IW[ib + 4] * v2, q2 = C[c + 14] = IW[ib + 2] * v0 + IW[ib + 4] * v1 + IW[ib + 5] * v2;
      C[c + 15] = 1 / (IM[i] + IM[j] + u0 * p0 + u1 * p1 + u2 * p2 + v0 * q0 + v1 * q1 + v2 * q2); C[c + 16] = pts[e * 4 + 3]; C[c + 18] = cap; C[c + 19] = 0;
      Cx[(nc + e) * 3] = x; Cx[(nc + e) * 3 + 1] = y; Cx[(nc + e) * 3 + 2] = z;
      let lam = 0, bd = .09; for (let g = 0; g < on; g++) { const s = (od + g) * 4, d = (cacheP[s] - x) ** 2 + (cacheP[s + 1] - y) ** 2 + (cacheP[s + 2] - z) ** 2; if (d < bd) { bd = d; lam = cacheP[s + 3]; } }
      C[c + 17] = lam < cap ? lam : cap;
    }
    nc += np;
  }
  const omC = Math.min(30, .25 / h) * 2 * Math.PI, a1C = 2 * 8 + h * omC, a2C = h * omC * a1C, a3C = 1 / (1 + a2C), brC = omC / a1C, msC = a2C * a3C, isC = a3C;
  function amorcerContacts() {
    for (let m = 0; m < nm; m++) {
      const a = MA[m], b = MB[m], sa = a * 12, sb = b * 12, ma = IM[a], mb = IM[b], e1 = MP[m] + MN[m];
      for (let e = MP[m]; e < e1; e++) {
        const c = e * SC, l = C[c + 17]; if (!l) continue; const x = C[c] * l, y = C[c + 1] * l, z = C[c + 2] * l;
        S[sa] -= ma * x; S[sa + 1] -= ma * y; S[sa + 2] -= ma * z; S[sa + 3] -= C[c + 9] * l; S[sa + 4] -= C[c + 10] * l; S[sa + 5] -= C[c + 11] * l;
        S[sb] += mb * x; S[sb + 1] += mb * y; S[sb + 2] += mb * z; S[sb + 3] += C[c + 12] * l; S[sb + 4] += C[c + 13] * l; S[sb + 5] += C[c + 14] * l;
      }
      const o = m * SM, f1 = M[o + 14], f2 = M[o + 15]; if (f1 || f2) { FR[0] = f1; FR[1] = f2; frotter(o, a, b); }
    }
  }
  const FR = new Float64Array(2);
  function frotter(o, a, b) {
    const x = FR[0] * M[o] + FR[1] * M[o + 3], y = FR[0] * M[o + 1] + FR[1] * M[o + 4], z = FR[0] * M[o + 2] + FR[1] * M[o + 5];
    const sa = a * 12, sb = b * 12, ia = a * 6, ib = b * 6, ax = M[o + 6], ay = M[o + 7], az = M[o + 8], bx = M[o + 9], by = M[o + 10], bz = M[o + 11], ma = IM[a], mb = IM[b];
    if (ma) { S[sa] -= ma * x; S[sa + 1] -= ma * y; S[sa + 2] -= ma * z; const u = ay * z - az * y, v = az * x - ax * z, q = ax * y - ay * x; S[sa + 3] -= IW[ia] * u + IW[ia + 1] * v + IW[ia + 2] * q; S[sa + 4] -= IW[ia + 1] * u + IW[ia + 3] * v + IW[ia + 4] * q; S[sa + 5] -= IW[ia + 2] * u + IW[ia + 4] * v + IW[ia + 5] * q; }
    if (mb) { S[sb] += mb * x; S[sb + 1] += mb * y; S[sb + 2] += mb * z; const u = by * z - bz * y, v = bz * x - bx * z, q = bx * y - by * x; S[sb + 3] += IW[ib] * u + IW[ib + 1] * v + IW[ib + 2] * q; S[sb + 4] += IW[ib + 1] * u + IW[ib + 3] * v + IW[ib + 4] * q; S[sb + 5] += IW[ib + 2] * u + IW[ib + 4] * v + IW[ib + 5] * q; }
  }
  function resoudreContacts(biais) {
    const ih = 1 / h;
    for (let m = 0; m < nm; m++) {
      const a = MA[m], b = MB[m], sa = a * 12, sb = b * 12, ma = IM[a], mb = IM[b], e0 = MP[m], e1 = e0 + MN[m], o = m * SM; let tot = 0;
      for (let e = e0; e < e1; e++) {
        const c = e * SC, x = C[c], y = C[c + 1], z = C[c + 2], u0 = C[c + 3], u1 = C[c + 4], u2 = C[c + 5], v0 = C[c + 6], v1 = C[c + 7], v2 = C[c + 8];
        const s = C[c + 16] + .006 + x * (S[sb + 6] - S[sa + 6]) + y * (S[sb + 7] - S[sa + 7]) + z * (S[sb + 8] - S[sa + 8]) + v0 * S[sb + 9] + v1 * S[sb + 10] + v2 * S[sb + 11] - u0 * S[sa + 9] - u1 * S[sa + 10] - u2 * S[sa + 11];
        let bi = 0, ms = 1, is = 0; if (s > 0) bi = s * ih; else if (biais) { bi = brC * s; if (bi < -1.6) bi = -1.6; ms = msC; is = isC; }
        const v = x * (S[sb] - S[sa]) + y * (S[sb + 1] - S[sa + 1]) + z * (S[sb + 2] - S[sa + 2]) + v0 * S[sb + 3] + v1 * S[sb + 4] + v2 * S[sb + 5] - u0 * S[sa + 3] - u1 * S[sa + 4] - u2 * S[sa + 5];
        const L = C[c + 17]; let l = L * (1 - is) - C[c + 15] * ms * (v + bi); if (l < 0) l = 0; else if (l > C[c + 18]) l = C[c + 18];
        C[c + 17] = l; tot += l; const d = l - L; if (d === 0) continue;
        const px = x * d, py = y * d, pz = z * d;
        S[sa] -= ma * px; S[sa + 1] -= ma * py; S[sa + 2] -= ma * pz; S[sa + 3] -= C[c + 9] * d; S[sa + 4] -= C[c + 10] * d; S[sa + 5] -= C[c + 11] * d;
        S[sb] += mb * px; S[sb + 1] += mb * py; S[sb + 2] += mb * pz; S[sb + 3] += C[c + 12] * d; S[sb + 4] += C[c + 13] * d; S[sb + 5] += C[c + 14] * d;
      }
      if (biais) { M[o + 28] += tot; }
      const f1 = M[o + 14], f2 = M[o + 15]; if (tot === 0 && f1 === 0 && f2 === 0) continue;
      const ax = M[o + 6], ay = M[o + 7], az = M[o + 8], bx = M[o + 9], by = M[o + 10], bz = M[o + 11], wa0 = S[sa + 3], wa1 = S[sa + 4], wa2 = S[sa + 5], wb0 = S[sb + 3], wb1 = S[sb + 4], wb2 = S[sb + 5];
      const vx = S[sb] - S[sa] + wb1 * bz - wb2 * by - wa1 * az + wa2 * ay, vy = S[sb + 1] - S[sa + 1] + wb2 * bx - wb0 * bz - wa2 * ax + wa0 * az, vz = S[sb + 2] - S[sa + 2] + wb0 * by - wb1 * bx - wa0 * ay + wa1 * ax;
      let g1 = f1 - M[o + 12] * (vx * M[o] + vy * M[o + 1] + vz * M[o + 2]), g2 = f2 - M[o + 13] * (vx * M[o + 3] + vy * M[o + 4] + vz * M[o + 5]);
      const lim = M[o + 16] * tot, q = g1 * g1 + g2 * g2; if (q > lim * lim) { const s = lim / Math.sqrt(q); g1 *= s; g2 *= s; }
      M[o + 14] = g1; M[o + 15] = g2; const d1 = g1 - f1, d2 = g2 - f2;
      FR[0] = d1; FR[1] = d2; frotter(o, a, b);
    }
  }
  /* filins : ils tirent, ne poussent jamais. a, b corps (0 = monde) ; la, lb points locaux ; L longueur ; cap effort de rupture */
  const FI = [];
  function filin(d) { const f = Object.assign({ v: 1, P: 0, L0: 0, u: 0 }, d); const loc = (i, x, y, z) => { const r = i * 9, dx = x - P[i * 3], dy = y - P[i * 3 + 1], dz = z - P[i * 3 + 2]; return [R[r] * dx + R[r + 3] * dy + R[r + 6] * dz, R[r + 1] * dx + R[r + 4] * dy + R[r + 7] * dz, R[r + 2] * dx + R[r + 5] * dy + R[r + 8] * dz]; }; f.la = loc(f.a, d.ax, d.ay, d.az); f.lb = loc(f.b, d.bx, d.by, d.bz); f.d = new Float64Array(16); if (f.L == null) f.L = Math.hypot(d.bx - d.ax, d.by - d.ay, d.bz - d.az); FI.push(f); return f; }
  function preparerFilins() {
    for (const f of FI) { if (!f.v) continue; if (!viv[f.a] && f.a) f.v = 0; if (!viv[f.b] && f.b) f.v = 0; if (!f.v) { ev('claque', f.d[12], f.d[13], f.d[14], .5, { filin: f.id }); continue; }
      const D = f.d, ra = f.a * 9, rb = f.b * 9, l = f.la, m = f.lb, ax = R[ra] * l[0] + R[ra + 1] * l[1] + R[ra + 2] * l[2], ay = R[ra + 3] * l[0] + R[ra + 4] * l[1] + R[ra + 5] * l[2], az = R[ra + 6] * l[0] + R[ra + 7] * l[1] + R[ra + 8] * l[2], bx = R[rb] * m[0] + R[rb + 1] * m[1] + R[rb + 2] * m[2], by = R[rb + 3] * m[0] + R[rb + 4] * m[1] + R[rb + 5] * m[2], bz = R[rb + 6] * m[0] + R[rb + 7] * m[1] + R[rb + 8] * m[2];
      const X = P[f.b * 3] + bx - P[f.a * 3] - ax, Y = P[f.b * 3 + 1] + by - P[f.a * 3 + 1] - ay, Z = P[f.b * 3 + 2] + bz - P[f.a * 3 + 2] - az, d = Math.hypot(X, Y, Z) || 1e-6, nx = X / d, ny = Y / d, nz = Z / d;
      D[0] = nx; D[1] = ny; D[2] = nz; D[3] = ay * nz - az * ny; D[4] = az * nx - ax * nz; D[5] = ax * ny - ay * nx; D[6] = by * nz - bz * ny; D[7] = bz * nx - bx * nz; D[8] = bx * ny - by * nx;
      const q = (i, o) => { const w6 = i * 6, u = D[o], v = D[o + 1], t = D[o + 2]; return IW[w6] * u * u + IW[w6 + 3] * v * v + IW[w6 + 5] * t * t + 2 * (IW[w6 + 1] * u * v + IW[w6 + 2] * u * t + IW[w6 + 4] * v * t); };
      const k = IM[f.a] + IM[f.b] + q(f.a, 3) + q(f.b, 6); D[9] = k > 0 ? 1 / k : 0; D[10] = d - f.L; D[11] = f.cap * h; D[12] = P[f.a * 3] + ax + X / 2; D[13] = P[f.a * 3 + 1] + ay + Y / 2; D[14] = P[f.a * 3 + 2] + az + Z / 2; if (D[10] < -.3) f.P = 0; }
  }
  function tirer(f, p) { const D = f.d, a = f.a, b = f.b, sa = a * 12, sb = b * 12, ia = a * 6, ib = b * 6, ma = IM[a], mb = IM[b]; /* p > 0 rapproche */
    if (ma) { S[sa] += ma * p * D[0]; S[sa + 1] += ma * p * D[1]; S[sa + 2] += ma * p * D[2]; const x = p * D[3], y = p * D[4], z = p * D[5]; S[sa + 3] += IW[ia] * x + IW[ia + 1] * y + IW[ia + 2] * z; S[sa + 4] += IW[ia + 1] * x + IW[ia + 3] * y + IW[ia + 4] * z; S[sa + 5] += IW[ia + 2] * x + IW[ia + 4] * y + IW[ia + 5] * z; }
    if (mb) { S[sb] -= mb * p * D[0]; S[sb + 1] -= mb * p * D[1]; S[sb + 2] -= mb * p * D[2]; const x = p * D[6], y = p * D[7], z = p * D[8]; S[sb + 3] -= IW[ib] * x + IW[ib + 1] * y + IW[ib + 2] * z; S[sb + 4] -= IW[ib + 1] * x + IW[ib + 3] * y + IW[ib + 4] * z; S[sb + 5] -= IW[ib + 2] * x + IW[ib + 4] * y + IW[ib + 5] * z; } }
  function resoudreFilins(biais) { for (const f of FI) { if (!f.v) continue; const D = f.d, sa = f.a * 12, sb = f.b * 12; if (!D[9]) continue;
      const e = D[10] + D[0] * (S[sb + 6] - S[sa + 6]) + D[1] * (S[sb + 7] - S[sa + 7]) + D[2] * (S[sb + 8] - S[sa + 8]) + D[6] * S[sb + 9] + D[7] * S[sb + 10] + D[8] * S[sb + 11] - D[3] * S[sa + 9] - D[4] * S[sa + 10] - D[5] * S[sa + 11];
      const v = D[0] * (S[sb] - S[sa]) + D[1] * (S[sb + 1] - S[sa + 1]) + D[2] * (S[sb + 2] - S[sa + 2]) + D[6] * S[sb + 3] + D[7] * S[sb + 4] + D[8] * S[sb + 5] - D[3] * S[sa + 3] - D[4] * S[sa + 4] - D[5] * S[sa + 5];
      let b = 0, ms = 1, is = 0; if (e < 0) b = e / h; else if (biais) { b = Math.min(2, brJ * e); ms = msJ; is = isJ; } let p = f.P * (1 - is) + D[9] * ms * (v + b); if (p < 0) p = 0; else if (p > D[11]) { p = D[11]; f.sat = 1; } const d = p - f.P; f.P = p; if (d) tirer(f, d); } }
  function userFilins() { for (const f of FI) { if (!f.v) continue; f.u = f.P / f.d[11]; if (f.sat) { f.sat = 0; f.deg = (f.deg || 0) + .2; if (f.deg >= 1) couperFilin(f); } else if (f.deg) f.deg *= .9; } }
  function couperFilin(f) { if (!f.v) return; f.v = 0; f.fin = w.t; ev('claque', f.d[12], f.d[13], f.d[14], Math.min(1, .3 + f.u), { filin: f.id }); reveiller(f.a); reveiller(f.b); w.dernierDegat = w.ip; }
  /* composantes liées */
  const pere = new Int32Array(NB), taille = new Int32Array(NB);
  const rac = (i) => { while (pere[i] !== i) { pere[i] = pere[pere[i]]; i = pere[i]; } return i; };
  function composantes() {
    for (let i = 0; i < n; i++) pere[i] = i;
    for (let k = 0; k < nj; k++) if (JV[k] && JA[k] > fixes && JB[k] > fixes) { const a = rac(JA[k]), b = rac(JB[k]); if (a !== b) pere[a > b ? a : b] = a > b ? b : a; }
    taille.fill(0, 0, n); for (let i = 0; i < n; i++) { comp[i] = rac(i); if (viv[i]) taille[comp[i]]++; }
    w.topo = false;
  }
  let ordre = new Int32Array(0); const BX0 = new Float64Array(NB), BY0 = new Float64Array(NB), BZ0 = new Float64Array(NB), BY1 = new Float64Array(NB), BZ1 = new Float64Array(NB);
  /* loi 3, réglage de théâtre : un gros bloc qui penche garde sa carrure (il pivote comme un arbre). Tant que son poids reste
     au-dessus de ses appuis il se rassoit, penché ; s'il les dépasse il bascule, et ne se brise qu'à l'arrivée. */
  const gros = new Map();
  /* au moment où il commence à pencher, le bloc est jugé une fois pour toutes sur son entaille : l'angle qu'elle permet
     contre l'angle où son poids passe le coin (17° contre 27° pour un niveau ôté à une tour de 10 m ; 31° contre 35° pour deux) */
  function juger(g, q) {
    let xm = 0, ym = 0, m = 0, xa = 1e9, xb = -1e9, y1 = 0; const L = [];
    for (let i = fixes + 1; i < n; i++) { const f = infos[i]; if (f.gen || f.x0 == null || f.coupe || gi[i] !== q.i) continue; /* toute la structure, moins ce que les charges ont ôté */ m += masse[i]; xm += masse[i] * f.x0; ym += masse[i] * f.y0; y1 = Math.max(y1, f.y0); if (f.genre === 'poteau' || f.genre === 'brique') { L.push(i); xa = Math.min(xa, f.x0); xb = Math.max(xb, f.x0); } }
    if (!L.length || !m) return 'large'; if (infos[L[0]].genre === 'brique') return 'plat'; /* un fût de brique se débrouille seul */ xm /= m; ym /= m; const l = xb - xa, s = g.a > 0 ? 1 : -1; if (y1 / l < 1) return 'plat'; if (y1 / l < 1.6) return 'large';
    const bas = (x) => { let b = 1e9; for (const i of L) if (Math.abs(infos[i].x0 - x) < .12 * l + .3) b = Math.min(b, infos[i].y0 - infos[i].taille[1] / 2); return b; };
    const coin = s > 0 ? xb : xa, hb = bas(coin), hp = bas(s > 0 ? xa : xb), libre = Math.atan2(hb - hp, l) * 57.3, passe = Math.atan2(Math.abs(coin - xm), ym - hb) * 57.3; q.jugement = { libre, passe, sens: s };
    return hb - hp < .5 ? 'plat' : libre + 6 < passe ? 'assis' : 'bascule';
  }
  function assises() {
    gros.clear(); for (const q of GR) q.min = Math.max(24, q.nInitial * .22 || 24);
    for (let i = fixes + 1; i < n; i++) if (viv[i] && taille[comp[i]] >= GR[gi[comp[i]]].min) { let g = gros.get(comp[i]); if (!g) gros.set(comp[i], g = { c: comp[i], q: GR[gi[comp[i]]], m: 0, x: 0, y: 0, ux: 0, uy: 0, n: 0, x0: 1e9, x1: -1e9, vy: 0, F: 0, Fx: 0, z: 0, vz: 0, uz: 0, Lx: 0, Ix: 0 }); const m = masse[i]; g.m += m; g.x += m * P[i * 3]; g.y += m * P[i * 3 + 1]; g.vy += m * S[i * 12 + 1]; g.z += m * P[i * 3 + 2]; g.vz += m * S[i * 12 + 2]; g.uz += R[i * 9 + 7]; g.ux += R[i * 9 + 1]; g.uy += R[i * 9 + 4]; if (gen[i] === 0 && !mince[i]) g.n++; }
    if (!gros.size) { if (w.vigueur) { vig.fill(1, 0, n); w.vigueur = false; } return; }
    for (let m = 0; m < nm; m++) if (Math.abs(M[m * SM + 18]) > .5) for (let q = 0; q < 2; q++) { const i = q ? MB[m] : MA[m], g = i && gros.get(comp[i]); if (g && M[m * SM + 28] > 0) { const x = M[m * SM + 25], F = M[m * SM + 28] / DT * M[m * SM + 18] * (q ? 1 : -1); g.F += F; g.Fx += F * x; if (F > 2e4) { if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; } } }
    for (let k = 0; k < nj; k++) if (JV[k] && JA[k] === 0) { const g = gros.get(comp[JB[k]]); if (g) { const x = P[JB[k] * 3] + J[k * SJ + 22], F = J[k * SJ + 44] / h; g.F += F; g.Fx += F * x; if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; } }
    w.vigueur = true; w.blocs = [];
    for (const g of gros.values()) if (g.q.rentre == null && g.vy / g.m < -1.5) { const q = g.q; /* loi 4 : si le milieu est parti avant les bords, les murs rentrent */
      let xa = 1e9, xb = -1e9, yb = 1e9, dedans = false, bord = false; for (let i = fixes + 1; i < n; i++) { const f = infos[i]; if (gi[i] === q.i && f.genre === 'poteau' && !f.gen) { yb = Math.min(yb, f.y0); xa = Math.min(xa, f.x0); xb = Math.max(xb, f.x0); } }
      for (let i = fixes + 1; i < n; i++) { const f = infos[i]; if (gi[i] !== q.i || f.gen || !f.coupe || (f.genre !== 'poteau' && f.genre !== 'noyau') || f.y0 > yb + 4) continue; if (f.x0 < xa + .5 || f.x0 > xb - .5) bord = true; else dedans = true; }
      q.rentre = dedans && !bord ? 1 : 0; q.pied = [xa - .5, xb + .5]; q.rentreFin = w.ip + 360; }
    for (const g of gros.values()) { const q = g.q; g.a = Math.atan2(g.ux, g.uy) * 57.3; g.x /= g.m; g.y /= g.m; g.vy /= g.m; g.z /= g.m; g.vz /= g.m; const a = Math.abs(g.a); const entier = g.n > RG.partAssis * q.nInitial; if (!q.verdict && entier && a > .5) q.verdict = juger(g, q);
      if (q.verdict === 'assis' && g.n > .55 * q.nInitial) { if (Math.abs(g.a - (q.angleVu == null ? 99 : q.angleVu)) > .12) { q.angleVu = g.a; q.angleIp = w.ip; } else if (a > q.jugement.libre * .6 && w.ip - q.angleIp > 100) { for (let i = fixes + 1; i < n; i++) if (viv[i] && IM[i] && comp[i] === g.c) figer(i); q.angleIp = 1e9; } } /* assis pour de bon : le bloc devient un monument */
      const v = q.verdict || 'large'; g.assis = v === 'assis' && g.n > .55 * q.nInitial && a > .4; g.pose = g.assis && a > q.jugement.libre - 5;
      g.v = v === 'plat' || a > 48 ? 1 : g.assis ? RG.assis : v === 'bascule' ? (a > .4 && g.n > RG.partBascule * q.nInitial ? RG.bascule : 1) : a < 4 || g.n < RG.partBascule * q.nInitial ? 1 : Math.min(RG.bascule, 1 + (a - 4)); g.elan = v === 'bascule' && a > 8 && a < 48 && g.n > .4 * q.nInitial ? -.006 * q.jugement.sens : g.assis && a > .8 && a < q.jugement.libre * .62 ? -.005 * q.jugement.sens : 0; w.blocs.push(g);
      /* un tronçon de fût cassé en l'air, qui arrive presque debout, se télescope en touchant le sol (la brique givrée seulement) */
      if (q.fut && q.gele && !entier && a < 32 && g.vy < -6) for (let i = fixes + 1; i < n; i++) if (viv[i] && comp[i] === g.c && !infos[i].tombe) { infos[i].tombe = 1; q.telescope = true; fragil[i] *= .1; for (let k = 0; k < nj; k++) if (JV[k] && JA[k] === i) J[k * SJ + 58] *= .1; } }
    /* la scène se joue de profil : un gros bloc ne tombe ni sur la caméra ni sur le décor (rails invisibles en profondeur) */
    for (let i = fixes + 1; i < n; i++) if (viv[i] && IM[i]) { const g = gros.get(comp[i]); if (!g) continue; const y = P[i * 3 + 1] - g.y, z = P[i * 3 + 2] - g.z, s = i * 12; g.Lx += masse[i] * ((S[s + 2] - g.vz) * y - (S[s + 1] - g.vy) * z); g.Ix += masse[i] * (y * y + z * z); }
    for (const g of gros.values()) { const p = Math.atan2(g.uz, Math.hypot(g.ux, g.uy)); g.dw = g.Ix && Math.abs(g.a) < 75 ? .5 * (-1.2 * p - g.Lx / g.Ix) : 0; if (!g.dw) g.vz = 0; }
    for (let i = fixes + 1; i < n; i++) if (viv[i] && IM[i]) { const g = gros.get(comp[i]); if (!g) continue; const y = P[i * 3 + 1] - g.y, z = P[i * 3 + 2] - g.z, s = i * 12; S[s + 3] += g.dw; S[s + 1] -= g.dw * z; S[s + 2] += g.dw * y - .3 * g.vz; }
    for (let i = fixes + 1; i < n; i++) if (viv[i]) { const g = gros.get(comp[i]); vig[i] = g ? g.v : 1; if (g && IM[i] && g.pose) { const s = i * 12; for (let c = 0; c < 6; c++) S[s + c] *= .93; } else if (g && IM[i] && g.elan) { const s = i * 12; S[s] -= g.elan * (P[i * 3 + 1]); S[s + 5] += g.elan; } }
  }
  function detecter() {
    const fantomes = GR.length > 1 && GR.some((q) => q.fantome); /* deux familles qui se traversent (travées et piles) : la chute garde la mesure */
    nc = 0; nm = 0; let paires = 0;
    if (ordre.length !== vivants + fixes || w.refaire) { const L = [], vu = new Uint8Array(n); for (let g = 0; g < ordre.length; g++) if (viv[ordre[g]]) { L.push(ordre[g]); vu[ordre[g]] = 1; } for (let i = 1; i < n; i++) if (viv[i] && !vu[i]) L.push(i); ordre = Int32Array.from(L); w.refaire = false; }
    for (let g = 0; g < ordre.length; g++) {
      const i = ordre[g], a = i * 9, s = i * 12, o = i * 6, v = IM[i] ? Math.sqrt(S[s] * S[s] + S[s + 1] * S[s + 1] + S[s + 2] * S[s + 2]) * DT : 0, m = .03 + (v < .5 ? v : .5) * .6;
      const h0 = H[i * 3], h1 = H[i * 3 + 1], h2 = H[i * 3 + 2];
      for (let q = 0; q < 3; q++) { const e = Math.abs(R[a + q * 3]) * h0 + Math.abs(R[a + q * 3 + 1]) * h1 + Math.abs(R[a + q * 3 + 2]) * h2 + m, c = P[i * 3 + q]; bb[o + q] = c - e; bb[o + 3 + q] = c + e; }
    }
    /* tri par insertion : l'ordre change peu d'un pas à l'autre */
    for (let g = 1; g < ordre.length; g++) { const i = ordre[g], x = bb[i * 6]; let q = g - 1; while (q >= 0 && bb[ordre[q] * 6] > x) { ordre[q + 1] = ordre[q]; q--; } ordre[q + 1] = i; }
    /* sol */
    for (let g = 0; g < ordre.length; g++) {
      const i = ordre[g]; if (!IM[i] || bb[i * 6 + 1] > 0) continue; if (!vif[i] && lies.has(i)) continue; /* clé (0,i) = i : encore scellé au sol */
      const a = i * 9, h0 = H[i * 3], h1 = H[i * 3 + 1], h2 = H[i * 3 + 2], r3 = R[a + 3], r4 = R[a + 4], r5 = R[a + 5], marge = .02 + Math.max(0, -S[i * 12 + 1]) * DT * 1.2; np = 0; let q = 0;
      for (let c = 0; c < 8; c++) { const x = c & 1 ? h0 : -h0, y = c & 2 ? h1 : -h1, z = c & 4 ? h2 : -h2, yy = P[i * 3 + 1] + r3 * x + r4 * y + r5 * z; if (yy < marge) { cv[q * 4] = P[i * 3] + R[a] * x + R[a + 1] * y + R[a + 2] * z; cv[q * 4 + 1] = 0; cv[q * 4 + 2] = P[i * 3 + 2] + R[a + 6] * x + R[a + 7] * y + R[a + 8] * z; cv[q * 4 + 3] = yy; q++; } }
      if (!q) continue; while (q > 4) { let hx = 0; for (let e = 1; e < q; e++) if (cv[e * 4 + 3] > cv[hx * 4 + 3]) hx = e; q--; for (let e = 0; e < 4; e++) cv[hx * 4 + e] = cv[q * 4 + e]; }
      for (let e = 0; e < q * 4; e++) pts[e] = cv[e]; np = q; NV[0] = 0; NV[1] = 1; NV[2] = 0; ajouterContact(0, i);
    }
    const no = ordre.length; for (let g = 0; g < no; g++) { const o = ordre[g] * 6; BX0[g] = bb[o]; BY0[g] = bb[o + 1]; BZ0[g] = bb[o + 2]; BY1[g] = bb[o + 4]; BZ1[g] = bb[o + 5]; }
    for (let g = 0; g < no; g++) {
      const i = ordre[g], x1 = bb[i * 6 + 3], y0 = BY0[g], y1 = BY1[g], z0 = BZ0[g], z1 = BZ1[g], fi = IM[i] === 0;
      for (let k = g + 1; k < no && BX0[k] <= x1; k++) {
        if (BY0[k] > y1 || BY1[k] < y0 || BZ0[k] > z1 || BZ1[k] < z0) continue; const j = ordre[k];
        if (fi && IM[j] === 0) continue; if (!vif[i] && !vif[j] && comp[i] === comp[j]) continue;
        if (gi[i] === gi[j] && GR[gi[i]].creux) continue; if (fantomes && gi[i] !== gi[j] && GR[gi[i]].fantome && GR[gi[j]].fantome && GR[gi[i]].fantome !== GR[gi[j]].fantome) continue; const a = i < j ? i : j, b = i < j ? j : i; if (nbl[a] && nbl[b] && lies.has(a * 4096 + b)) continue; paires++;
        const s = i * 12, t = j * 12, rv = Math.sqrt((S[s] - S[t]) ** 2 + (S[s + 1] - S[t + 1]) ** 2 + (S[s + 2] - S[t + 2]) ** 2) * DT;
        if (boites(a, b, .02 + (rv < .5 ? rv : .5))) ajouterContact(a, b);
      }
    }
    w.stats.contacts = nc; w.stats.paires = paires;
  }
  let fixes = 0;
  function memoriser() {
    hT++;
    for (let m = 0; m < nm; m++) {
      let v = 0; for (let e = MP[m]; e < MP[m] + MN[m]; e++) { const c = e * SC; cacheP[e * 4 + 3] = C[c + 17]; v += C[c + 17]; cacheP[e * 4] = ptx(m, e, 0); cacheP[e * 4 + 1] = ptx(m, e, 1); cacheP[e * 4 + 2] = ptx(m, e, 2); }
      if (v) { hPose(cle(MA[m], MB[m]), MP[m] * 8 + MN[m]); cacheF[MP[m] * 2] = M[m * SM + 14]; cacheF[MP[m] * 2 + 1] = M[m * SM + 15]; }
    }
  }
  const ptx = (m, e, q) => Cx[e * 3 + q] + S[(IM[MB[m]] ? MB[m] : MA[m]) * 12 + 6 + q];

  /* garde-fou : un choc dissipe, il ne crée jamais. L'excès d'énergie d'un pas est repris à ceux qui l'ont reçu,
     et rien ne rebondit plus vite qu'un tiers de ce qu'il avait en arrivant */
  const E1 = new Float64Array(NB), E2 = new Float64Array(NB);
  function freiner(g) {
    let T = 0, U = 0;
    for (let k = 0; k < na; k++) { const i = act[k], s = i * 12, v = S[s] ** 2 + S[s + 1] ** 2 + S[s + 2] ** 2, d = .5 / IM[i] * (v - E1[i] + 2 * g * S[s + 7]); T += d; E2[i] = d; if (d > 0) U += d; }
    if (T <= 0 || U <= 0) return; const p = Math.min(1, T / U); w.repris = (w.repris || 0) + T;
    for (let k = 0; k < na; k++) { const i = act[k]; if (E2[i] <= 0) continue; const s = i * 12, e = .5 / IM[i] * (S[s] ** 2 + S[s + 1] ** 2 + S[s + 2] ** 2); if (e <= 0) continue; const f = Math.sqrt(Math.max(0, 1 - p * E2[i] / e)); for (let c = 0; c < 6; c++) S[s + c] *= f; }
  }
  function pas(options) {
    const calme = options && options.repos;
    if (w.topo) composantes();
    for (const i of aEveiller) if (viv[i]) { if (dort[i]) { if (!GR[gi[i]].ferme) eveillerBloc(i); } else reveiller(i); } aEveiller.length = 0;
    na = 0;
    for (let i = 1; i < n; i++) if (viv[i] && IM[i]) { act[na++] = i; const s = i * 12; S[s + 6] = S[s + 7] = S[s + 8] = S[s + 9] = S[s + 10] = S[s + 11] = 0; matrices(i); }
    preparerLiens(); if (FI.length) preparerFilins(); detecter();
    const g = BF.g * h * (w.gravite == null ? 1 : w.gravite), G9 = g / h;
    for (let k = 0; k < na; k++) { const i = act[k], s = i * 12; E1[i] = S[s] ** 2 + S[s + 1] ** 2 + S[s + 2] ** 2; }
    for (let q = 0; q < NS; q++) {
      for (let k = 0; k < na; k++) S[act[k] * 12 + 1] -= g;
      amorcerLiens(); amorcerContacts(); if (FI.length) { for (const f of FI) if (f.v && f.P) tirer(f, f.P); resoudreFilins(true); }
      resoudreLiens(true); resoudreContacts(true);
      for (let k = 0; k < na; k++) {
        const s = act[k] * 12; S[s + 6] += h * S[s]; S[s + 7] += h * S[s + 1]; S[s + 8] += h * S[s + 2]; S[s + 9] += h * S[s + 3]; S[s + 10] += h * S[s + 4]; S[s + 11] += h * S[s + 5];
      }
      if (FI.length) resoudreFilins(false);
      resoudreLiens(false); resoudreContacts(false);
    }
    memoriser(); if (!calme) freiner(G9);
    const am = calme ? .85 : 1;
    for (let k = 0; k < na; k++) {
      const i = act[k], s = i * 12, p = i * 3, q = i * 4; P[p] += S[s + 6]; P[p + 1] += S[s + 7]; P[p + 2] += S[s + 8];
      const x = S[s + 9] / 2, y = S[s + 10] / 2, z = S[s + 11] / 2, a = Q[q], b = Q[q + 1], c = Q[q + 2], d = Q[q + 3];
      let X = a + x * d + y * c - z * b, Y = b + y * d + z * a - x * c, Z = c + z * d + x * b - y * a, W = d - x * a - y * b - z * c; const l = 1 / Math.sqrt(X * X + Y * Y + Z * Z + W * W); Q[q] = X * l; Q[q + 1] = Y * l; Q[q + 2] = Z * l; Q[q + 3] = W * l;
      const v2 = S[s] ** 2 + S[s + 1] ** 2 + S[s + 2] ** 2, f = v2 > 784 ? 28 / Math.sqrt(v2) : am, u = am * (repose[i] ? .97 : .996); S[s] *= f; S[s + 1] *= f; S[s + 2] *= f; S[s + 3] *= u; S[s + 4] *= u; S[s + 5] *= u;
      const W2 = S[s + 3] ** 2 + S[s + 4] ** 2 + S[s + 5] ** 2; if (W2 > 100) { const k = 10 / Math.sqrt(W2); S[s + 3] *= k; S[s + 4] *= k; S[s + 5] *= k; }
      if (w.sommeil && vif[i]) { const e = S[s] ** 2 + S[s + 1] ** 2 + S[s + 2] ** 2 + W2; if (e < .03 && taille[comp[i]] <= 6 && (w.gravite == null || w.gravite > .9) && (w.ip - pose[i] < 3 || taille[comp[i]] > 1 && w.ip - pose[i] < 60)) { if (++repose[i] > 15) figer(i); } else repose[i] = 0; if (eveil[i] && (P[p] - FX[p]) ** 2 + (P[p + 1] - FX[p + 1]) ** 2 + (P[p + 2] - FX[p + 2]) ** 2 > .006) { eveil[i] = 0; reveillerAutour(i); } }
    }
    if (GR.some((q) => q.rentre && w.ip < q.rentreFin)) for (let k = 0; k < na; k++) { /* les armatures tirent les murs vers le tas */
      const i = act[k], q = GR[gi[i]]; if (!q.rentre || w.ip >= q.rentreFin) continue; const x = P[i * 3], s = i * 12, c = x < q.pied[0] ? -1 : x > q.pied[1] ? 1 : 0; if (!c) continue; const d = c > 0 ? x - q.pied[1] : q.pied[0] - x; if (S[s] * c > 0) S[s] *= d > .35 ? 0 : .8; if (d > .4) { if (S[s] * c > -1.3) S[s] = -1.3 * c; } else if (P[i * 3 + 1] > .6) S[s] -= c * 6 * DT; }
    if (GR.some((q) => q.fut)) for (let k = 0; k < na; k++) { const i = act[k], s = i * 12, q = GR[gi[i]]; if (!q.fut) continue; if (P[i * 3 + 1] < (q.telescope ? 3 : 1) && gen[i]) { S[s] *= .94; S[s + 2] *= .94; } else if (infos[i].tombe) S[s] *= .95; else if (gen[i] && S[s] * (q.sensFut || 0) < 0) S[s] *= .9; } /* la brique cassée ne roule pas */
    if (!calme) { if (FI.length) userFilins(); abimer(); briser(); if (w.ip % 2 === 0) assises(); }
    w.t += DT; w.ip++;
  }

  /* ---------- dégâts ---------- */
  function usure(k) { /* part de la résistance employée */
    const o = k * SJ, X = k * 9, f = J[o + 62] || h, p0 = J[o + 43], p1 = J[o + 44], p2 = J[o + 45], l0 = J[o + 46], l1 = J[o + 47], l2 = J[o + 48];
    const u = p0 * JX[X] + p1 * JX[X + 1] + p2 * JX[X + 2], t = Math.sqrt(Math.max(0, p0 * p0 + p1 * p1 + p2 * p2 - u * u));
    const a = u > 0 ? u / J[o + 49] : -u / J[o + 50], b = t / (J[o + 51] + (u > 0 ? .5 * u / f : 0));
    const c = Math.abs(l0 * JX[X + 3] + l1 * JX[X + 4] + l2 * JX[X + 5]) / J[o + 52], d = Math.abs(l0 * JX[X + 6] + l1 * JX[X + 7] + l2 * JX[X + 8]) / J[o + 53];
    return { N: a / f, V: b / f, M: Math.max(c, d) / f, comp: u > 0 };
  }
  let nbRompt = 0;
  function abimer() {
    for (let k = 0; k < nj; k++) {
      if (!JV[k] || (IM[JA[k]] === 0 && IM[JB[k]] === 0)) continue; const o = k * SJ, a = JA[k], b = JB[k], sa = a * 12, sb = b * 12; let dg = J[o + 55]; const av = dg;
      if (JSat[k]) {
        if (JSat[k] & 1) { /* glissement plastique : le repos rattrape la moitié de l'écart */
          const rb = b * 9, x = J[o + 25] + S[sb + 6] - S[sa + 6] + S[sb + 10] * J[o + 24] - S[sb + 11] * J[o + 23] - S[sa + 10] * J[o + 21] + S[sa + 11] * J[o + 20], y = J[o + 26] + S[sb + 7] - S[sa + 7] + S[sb + 11] * J[o + 22] - S[sb + 9] * J[o + 24] - S[sa + 11] * J[o + 19] + S[sa + 9] * J[o + 21], z = J[o + 27] + S[sb + 8] - S[sa + 8] + S[sb + 9] * J[o + 23] - S[sb + 10] * J[o + 22] - S[sa + 9] * J[o + 20] + S[sa + 10] * J[o + 19];
          const q = .5; J[o + 3] -= q * (R[rb] * x + R[rb + 3] * y + R[rb + 6] * z); J[o + 4] -= q * (R[rb + 1] * x + R[rb + 4] * y + R[rb + 7] * z); J[o + 5] -= q * (R[rb + 2] * x + R[rb + 5] * y + R[rb + 8] * z);
          dg += q * Math.sqrt(x * x + y * y + z * z) / J[o + 56];
        }
        if (JSat[k] & 2) {
          const x = J[o + 28] + S[sb + 9] - S[sa + 9], y = J[o + 29] + S[sb + 10] - S[sa + 10], z = J[o + 30] + S[sb + 11] - S[sa + 11];
          const q0 = J[o + 6], q1 = J[o + 7], q2 = J[o + 8], q3 = J[o + 9]; repos(k); const s = q0 * J[o + 6] + q1 * J[o + 7] + q2 * J[o + 8] + q3 * J[o + 9] < 0 ? -1 : 1;
          let r0 = q0 + s * J[o + 6], r1 = q1 + s * J[o + 7], r2 = q2 + s * J[o + 8], r3 = q3 + s * J[o + 9]; const l = 1 / Math.sqrt(r0 * r0 + r1 * r1 + r2 * r2 + r3 * r3); J[o + 6] = r0 * l; J[o + 7] = r1 * l; J[o + 8] = r2 * l; J[o + 9] = r3 * l;
          dg += .5 * Math.sqrt(x * x + y * y + z * z) / J[o + 57];
        }
        vif[a] = vif[b] = 1;
      }
      /* fatigue lente : le béton gémit avant de céder (le temps d'hésitation) */
      const p = J[o + 43] ** 2 + J[o + 44] ** 2 + J[o + 45] ** 2;
      if (p > .5 * J[o + 59] ** 2) { const u = usure(k); if (u.comp && u.N > .86) dg += (u.N - .86) * 6 * DT; }
      if (vig[b] === 1 && jinfo[k].matiere !== 'acier' && !mince[a] && !mince[b] && J[o + 46] ** 2 + J[o + 47] ** 2 + J[o + 48] ** 2 > .8 * J[o + 60] ** 2) { const u = usure(k); if (u.M > .9) dg += (u.M - .9) * RG.lassitude * DT; }
      if (dg > av) {
        if (dg - av > 2e-5 && !mince[a] && !mince[b]) w.dernierDegat = w.ip;
        J[o + 55] = dg; const X = P[a * 3] + J[o + 19], Y = P[a * 3 + 1] + J[o + 20], Z = P[a * 3 + 2] + J[o + 21];
        if (IM[a] === 0) { /* pied scellé */ }
        if (dg >= 1) {
          const f = Math.min(1, Math.sqrt(J[o + 43] ** 2 + J[o + 44] ** 2 + J[o + 45] ** 2) / h / 3e6); couperLien(k); nbRompt++;
          ev('rompt', X || P[b * 3], Y, Z, f, { matiere: jinfo[k].matiere });
          for (const i of [a, b]) if (IM[i] && infos[i].genre === 'poteau' && gen[i] === 0 && Math.abs(J[o + 43 + 1]) / h > .35 * Fcp[i]) broyer(i, 'poids');
        } else if (av < .35 && dg >= .35) ev('fissure', X, Y, Z, Math.min(1, dg), { matiere: jinfo[k].matiere });
      }
    }
  }
  function briser() {
    Jc.fill(0, 0, n);
    for (let m = 0; m < nm; m++) {
      const o = m * SM, F = M[o + 28] / DT; if (F <= 0) continue; const a = MA[m], b = MB[m], sat = F > .9 * M[o + 24];
      const v = Math.abs((S[b * 12] - S[a * 12]) * M[o + 17] + (S[b * 12 + 1] - S[a * 12 + 1]) * M[o + 18] + (S[b * 12 + 2] - S[a * 12 + 2]) * M[o + 19]);
      if (a > 0 && a <= fixes && w.surContact) w.surContact(a, b, F, M[o + 25], M[o + 26], M[o + 27]);
      for (let q = 0; q < 2; q++) { const i = q ? b : a; if (!IM[i] && !fige[i]) continue; if (F > Jc[i]) { Jc[i] = F; JcP[i * 3] = M[o + 25]; JcP[i * 3 + 1] = M[o + 26]; JcP[i * 3 + 2] = M[o + 27]; } if (sat && gen[i] < 3 && viv[i] && !dort[i]) { NV[0] = M[o + 17]; NV[1] = M[o + 18]; NV[2] = M[o + 19]; let et = 0; for (let e = MP[m]; e < MP[m] + MN[m]; e++) { const d = Math.hypot(Cx[e * 3] - M[o + 25], Cx[e * 3 + 1] - M[o + 26], Cx[e * 3 + 2] - M[o + 27]) * 2; if (d > et) et = d; } if (effortMax(i, et) <= M[o + 24] * 1.001 && !(mince[i] && gen[i] && Math.abs(NV[0] * R[i * 9 + mince[i] - 1] + NV[1] * R[i * 9 + 2 + mince[i]] + NV[2] * R[i * 9 + 5 + mince[i]]) < .6)) w.aBriser.push(i); } }
      if (F > 1.2e6 && (Jp.get(b) || 0) < w.ip - 6) { Jp.set(b, w.ip); ev('choc', M[o + 25], M[o + 26], M[o + 27], Math.min(1, F / 2.5e7), {}); }
    }
    for (const i of w.aBriser) if (viv[i]) { if (infos[i].genre === 'poteau' && gen[i] < 2) broyer(i); else if (w.ip - pasNe[i] > 2) fendre(i, null, null, true); }
    w.aBriser.length = 0;
  }
  const Jp = new Map(); w.aBriser = [];
  function enfant(i, ax, c0, c1, serre) { /* morceau couvrant [c0,c1] (fractions 0..1) de l'axe ax */
    const f = infos[i], L = 2 * H[i * 3 + ax], mid = ((c0 + c1) / 2 - .5) * L, len = (c1 - c0) * L * (serre || 1), t = [2 * H[i * 3], 2 * H[i * 3 + 1], 2 * H[i * 3 + 2]], a = i * 9 + ax; t[ax] = len;
    const ox = R[a] * mid, oy = R[a + 3] * mid, oz = R[a + 6] * mid, r = f.region.slice(), r0 = r[ax * 2], r1 = r[ax * 2 + 1]; const ce = (c0 + c1) / 2, de = (c1 - c0) / 2 * (serre || 1); r[ax * 2] = r0 + (r1 - r0) * (ce - de); r[ax * 2 + 1] = r0 + (r1 - r0) * (ce + de);
    let cas = f.cassures | 0; if (c0 > 0 || serre) cas |= 1 << (ax * 2); if (c1 < 1 || serre) cas |= 1 << (ax * 2 + 1);
    const k = corps({ x: P[i * 3] + ox, y: P[i * 3 + 1] + oy, z: P[i * 3 + 2] + oz, q: [Q[i * 4], Q[i * 4 + 1], Q[i * 4 + 2], Q[i * 4 + 3]], taille: t, matiere: f.matiere, genre: f.genre, gi: f.gi, groupe: f.groupe, element: f.element, forme: f.forme, plein: f.plein, force: f.force, poids: f.poids ? f.poids * (c1 - c0) : undefined, classe: f.classe, tombe: f.tombe, contenu: f.contenu, flotte: f.flotte, givre: f.givre, region: r, cassures: cas, gen: gen[i] + 1, vif: true, fragil: fragil[i], parent: i, ne: w.t, etage: f.etage, travee: f.travee });
    if (k < 0) return k; const s = i * 12, d = k * 12; S[d] = S[s] + S[s + 4] * oz - S[s + 5] * oy; S[d + 1] = S[s + 1] + S[s + 5] * ox - S[s + 3] * oz; S[d + 2] = S[s + 2] + S[s + 3] * oy - S[s + 4] * ox; S[d + 3] = S[s + 3]; S[d + 4] = S[s + 4]; S[d + 5] = S[s + 5];
    return k;
  }
  function retirer(i) { if (w.sommeil) reveillerAutour(i); viv[i] = 0; vivants--; infos[i].mort = w.t; w.topo = true; w.refaire = true; }
  function transferer(i, ax, coupe, k1, k2) { /* les liens suivent le morceau qui tient leur point d'attache */
    for (let k = 0; k < nj; k++) {
      if (!JV[k] || (JA[k] !== i && JB[k] !== i)) continue;
      const o = k * SJ, cote = JA[k] === i ? 0 : 3, v = J[o + cote + ax], d = v < coupe ? k1 : k2; const autre = cote ? JA[k] : JB[k], c = cle(i, autre), nb = (lies.get(c) || 1) - 1; if (nb) lies.set(c, nb); else lies.delete(c);
      if (d < 0) { JV[k] = 0; vif[autre] = 1; nbl[autre]--; continue; } nbl[d]++;
      const m0 = (P[d * 3] - P[i * 3]) * R[i * 9 + ax] + (P[d * 3 + 1] - P[i * 3 + 1]) * R[i * 9 + 3 + ax] + (P[d * 3 + 2] - P[i * 3 + 2]) * R[i * 9 + 6 + ax]; J[o + cote + ax] = v - m0; if (cote) JB[k] = d; else JA[k] = d; const e = cle(d, autre); lies.set(e, (lies.get(e) || 0) + 1);
    }
  }
  function fendre(i, ax, frac, ferraille) {
    reveiller(i); if (!viv[i] || !IM[i]) return null; if (ax == null) ax = mince[i] && gen[i] === 0 && mince[i] !== 2 ? 1 : axeL[i];
    const t = 2 * H[i * 3 + ax]; if (t < .9 || gen[i] >= 3 || vivants >= VIVANTS || n + 2 >= NB) { miettes(i, .4); if (mince[i] && !gen[i]) retirer(i); else gen[i] = 3; return null; }
    if (frac == null) frac = .38 + .24 * rnd();
    const coupe = (frac - .5) * t, k1 = enfant(i, ax, 0, frac), k2 = enfant(i, ax, frac, 1); transferer(i, ax, coupe, k1, k2);
    const mat = BF.matieres[infos[i].matiere]; const a = i * 9;
    if (ferraille && mat.reste > 0) {
      const u = (ax + 1) % 3, nn = [R[a + ax], R[a + 3 + ax], R[a + 6 + ax]], t1 = [R[a + u], R[a + 3 + u], R[a + 6 + u]];
      lien(k1, k2, { x: P[i * 3] + nn[0] * coupe, y: P[i * 3 + 1] + nn[1] * coupe, z: P[i * 3 + 2] + nn[2] * coupe, n: nn, t: t1, b1: 2 * H[i * 3 + u], b2: 2 * H[i * 3 + (ax + 2) % 3], mat, matiere: infos[i].matiere, force: mat.reste, dl: .25, da: 1.3 });
    }
    miettes(i, 1); retirer(i); return [k1, k2];
  }
  function miettes(i, f) { const s = i * 12, vol = 8 * H[i * 3] * H[i * 3 + 1] * H[i * 3 + 2], m = BF.matieres[infos[i].matiere]; ev('debris', P[i * 3], P[i * 3 + 1], P[i * 3 + 2], Math.min(1, f * vol / 6), { matiere: infos[i].matiere, vx: +S[s].toFixed(1), vy: +S[s + 1].toFixed(1), vz: +S[s + 2].toFixed(1) }); ev('poussiere', P[i * 3], P[i * 3 + 1], P[i * 3 + 2], Math.min(1, f * m.poudre * vol / 5), {}); }
  /* un poteau écrasé perd sa moelle : deux tronçons raccourcis qui partent de travers, et plus rien ne porte */
  function broyer(i, mode, elan) {
    if (mode === 'charge') { infos[i].coupe = true; if (dort[i]) GR[gi[i]].ferme = false; } reveiller(i); if (!viv[i] || !IM[i]) return null; const ax = 1, L = 2 * H[i * 3 + 1];
    for (const k of liensDe(i)) couperLien(k);
    if (L < .8 || vivants >= VIVANTS - 1 || (gen[i] && mode !== 'charge')) { miettes(i, 1.4); retirer(i); return []; } /* un tronçon écrasé une seconde fois part en poussière : les étages s'aplatissent vraiment */
    const f = .42 + .16 * rnd(), s = gen[i] ? .62 : .7, k1 = enfant(i, ax, 0, f, s), k2 = enfant(i, ax, f, 1, s), an = rnd() * 6.283, e = elan || (infos[i].matiere === 'brique' ? .5 : 1.6), ux = Math.cos(an), uz = Math.sin(an);
    for (const [k, sg] of [[k1, 1], [k2, -1]]) if (k >= 0) { const d = k * 12; S[d] += ux * e * .5; S[d + 2] += uz * e * .5; S[d + 3] += sg * uz * e; S[d + 5] -= sg * ux * e; S[d + 4] += (rnd() - .5) * 2; }
    miettes(i, 1.2); retirer(i); return [k1, k2];
  }
  Object.assign(w, { P, Q, S, R, H, IM, viv, vif, gen, infos, masse, fragil, comp, J, JA, JB, JV, JX, jinfo, corps, lien, couperLien, liensDe, fendre, broyer, retirer, miettes, usure, pas, ev, rnd, DT, h,
    fixer(c) { c.fixe = true; const i = corps(c); if (i > 0) fixes++; return i; },
    fige, reveiller, figer, dort, eveillerBloc, endormir, Jc, taille, vig, gi, GR, FI, filin, couperFilin, matrices, repose, bb,
    /* le contenu qui s'en va : la pièce change de poids */
    peser(i, m) { masse[i] = m; const q = Math.max(m, 2600), k0 = IM[i] || IMv[i]; if (!k0) return; const f = (1 / q) / k0; if (IM[i]) IM[i] *= f; else IMv[i] *= f; for (let c = 0; c < 3; c++) IL[i * 3 + c] *= f; if (IM[i]) matrices(i); },
    contacts(cb) { for (let m = 0; m < nm; m++) { const o = m * SM; if (M[o + 28] > 0) cb(MA[m], MB[m], M[o + 28] / DT, M[o + 25], M[o + 26], M[o + 27], M[o + 17], M[o + 18]); } },
    pousser(i, dvx, dvy, dvz) { reveiller(i); if (!IM[i]) return; S[i * 12] += dvx; S[i * 12 + 1] += dvy; S[i * 12 + 2] += dvz; },
    vitesseMax() { let v = 0; for (let i = 1; i < n; i++) if (viv[i] && IM[i]) { const s = i * 12, a = Math.sqrt(S[s] ** 2 + S[s + 1] ** 2 + S[s + 2] ** 2); if (a > v) v = a; } return v; },
  });
  Object.defineProperties(w, { n: { get: () => n }, nj: { get: () => nj }, vivants: { get: () => vivants }, rompus: { get: () => nbRompt }, fixes: { get: () => fixes } });
  w.fixer({ x: 0, y: -.5, z: 0, taille: [1, 1, 1], matiere: 'beton', genre: 'sol' }); fixes = 0;
  return w;
};
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

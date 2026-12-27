/* Le Temps des rouages — formes : pure géométrie, en millimètres, autour de l'axe z local ; angle 0 = +y, sens positif = inverse des aiguilles.
   Une maille M reçoit les sommets (place, normale, usure, tangente, matière, fini) ; tout est essayable dans Node.
   usure : > 0 arête polie par le temps, < 0 creux où la patine reste. Contours : matière à gauche (contour sens positif, trous sens négatif). */
'use strict';
var RO = (globalThis.RO = globalThis.RO || {});
if (typeof module !== 'undefined') module.exports = RO;
(RO.corps = RO.corps || []).push(function (RO) {
const F = RO.formes = {}, PI = Math.PI, T = 2 * PI;
F.FINIS = { poli: 0, rond: 1, trait: 2, geneve: 3, perle: 4, soleil: 5, mat: 6, satin: 7, ecailles: 8, tour: 9 };
F.MATIERES = ['laiton', 'laiton-vieux', 'bronze', 'bronze-vert', 'acier', 'acier-bleui', 'or', 'argent', 'rubis', 'email-blanc', 'email-nuit', 'noyer', 'verre', 'encre', 'huile', 'lune', 'img-cadran', 'img-lune', 'img-zodiaque', 'img-mois'];
F.mat = (n) => Math.max(0, F.MATIERES.indexOf(n));
F.maille = () => { const M = { P: [], N: [], U: [], G: [], C: [], I: [], D: [], n: 0, mat: 0, fini: 0, T: null, tan: [1, 0, 0],
  s(x, y, z, a, b, c, u, tx, ty, tz) { if (tx === undefined) { tx = M.tan[0]; ty = M.tan[1]; tz = M.tan[2]; }
    const t = M.T; if (t) { const X = x, Y = y, Z = z, A = a, B = b, D = c, E = tx, H = ty, J = tz; x = t[0] * X + t[3] * Y + t[6] * Z + t[9]; y = t[1] * X + t[4] * Y + t[7] * Z + t[10]; z = t[2] * X + t[5] * Y + t[8] * Z + t[11];
      a = t[0] * A + t[3] * B + t[6] * D; b = t[1] * A + t[4] * B + t[7] * D; c = t[2] * A + t[5] * B + t[8] * D; if (M.mat < 16) { tx = t[0] * E + t[3] * H + t[6] * J; ty = t[1] * E + t[4] * H + t[7] * J; tz = t[2] * E + t[5] * H + t[8] * J; } }
    M.P.push(x, y, z); M.N.push(a, b, c); M.U.push(u || 0); M.G.push(tx, ty, tz); M.C.push(M.mat, M.fini); return M.n++; },
  t(a, b, c, s) { if (s < 0) M.D.push(a, c, b); else M.I.push(a, b, c); } }; return M; };
F.vers = (M, t, f) => { const v = M.T; M.T = t; f(); M.T = v; };
F.place = (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
F.debout = (x, y, z) => [1, 0, 0, 0, 0, -1, 0, 1, 0, x, y, z]; // z local vers le haut
F.tourne = (a, x, y, z) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1, x || 0, y || 0, z || 0];
const pt = (r, a) => [-Math.sin(a) * r, Math.cos(a) * r], lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
F.graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
F.cercle = (r, n, x, y, sens, a0) => { const o = []; for (let i = 0; i < n; i++) { const p = pt(r, (a0 || 0) + (sens < 0 ? -1 : 1) * T * i / n); o.push([p[0] + (x || 0), p[1] + (y || 0)]); } return o; };
/* M.I : triangles ordinaires ; M.D : faces de dos, dessinées seulement quand la caméra passe derrière */
/* ---- découpe d'un polygone à trous en triangles (oreilles) ---- */
F.aire = (P) => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] - P[i][0]) * (P[i][1] + P[j][1]); return a / 2; };
F.triangler = (boucles) => { const V = [], L = boucles.map((b) => b.map((p) => { V.push(p); return V.length - 1; })), sg = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  let c = L[0].slice(); const trous = L.slice(1).map((l) => { let k = 0; l.forEach((v, i) => { if (V[v][0] > V[l[k]][0]) k = i; }); return { l, k, x: V[l[k]][0] }; }).sort((a, b) => b.x - a.x);
  const bords = L.map((l) => l.map((v, i) => [V[v], V[l[(i + 1) % l.length]]])).flat(), ponts = [];
  for (const t of trous) { const h = V[t.l[t.k]], libre = (i) => { const q = V[c[i]], pr = V[c[(i + c.length - 1) % c.length]], nx = V[c[(i + 1) % c.length]]; return sg(pr, q, nx) > 0 ? sg(pr, q, h) > 0 && sg(q, nx, h) > 0 : sg(pr, q, h) > 0 || sg(q, nx, h) > 0; };
    const croise = (q) => { for (const L2 of [bords, ponts]) for (const e of L2) { const a = e[0], b = e[1]; if (a === q || b === q || a === h || b === h) continue; const s1 = sg(h, q, a), s2 = sg(h, q, b); if ((s1 > 0 && s2 > 0) || (s1 < 0 && s2 < 0)) continue; const s3 = sg(a, b, h), s4 = sg(a, b, q); if ((s3 > 0 && s4 > 0) || (s3 < 0 && s4 < 0)) continue; return true; } return false; };
    let best = -1; const K = c.map((v, i) => i).filter((i) => V[c[i]][0] >= h[0] - 1e-9).sort((a, b) => Math.hypot(V[c[a]][0] - h[0], V[c[a]][1] - h[1]) - Math.hypot(V[c[b]][0] - h[0], V[c[b]][1] - h[1])); for (const i of K) if (libre(i) && !croise(V[c[i]])) { best = i; break; } if (best < 0) continue; ponts.push([h, V[c[best]]]);
    const r = t.l.slice(t.k).concat(t.l.slice(0, t.k + 1)); c = c.slice(0, best + 1).concat(r, c.slice(best)); }
  let ex = 0; for (const p of V) ex = Math.max(ex, Math.abs(p[0]), Math.abs(p[1])); const eps = ex * ex * 1e-10; const n = c.length, sv = new Int32Array(n), pr = new Int32Array(n), O = [], convexe = new Uint8Array(n); for (let i = 0; i < n; i++) { sv[i] = (i + 1) % n; pr[i] = (i + n - 1) % n; }
  const cr = (a, b, d) => sg(V[a], V[b], V[d]), maj = (i) => { convexe[i] = cr(c[pr[i]], c[i], c[sv[i]]) > eps ? 1 : 0; }, pareil = (q, A) => q === A || (q[0] === A[0] && q[1] === A[1]); for (let i = 0; i < n; i++) maj(i);
  let i = 0, reste = n, rate = 0; while (reste > 3 && rate < reste * 2 + 4) { const a = pr[i], b = sv[i]; let ok = convexe[i] === 1;
    if (ok) { const A = V[c[a]], B = V[c[i]], C = V[c[b]], x0 = Math.min(A[0], B[0], C[0]), x1 = Math.max(A[0], B[0], C[0]), y0 = Math.min(A[1], B[1], C[1]), y1 = Math.max(A[1], B[1], C[1]);
      for (let j = sv[b]; j !== a; j = sv[j]) { const q = V[c[j]]; if (q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1) continue; if (pareil(q, A) || pareil(q, B) || pareil(q, C)) continue; if (convexe[j]) continue; if (sg(A, B, q) >= -eps && sg(B, C, q) >= -eps && sg(C, A, q) >= -eps) { ok = false; break; } } }
    else if (rate > reste) ok = Math.abs(cr(c[a], c[i], c[b])) <= eps || rate > reste * 2;
    if (ok) { if (Math.abs(cr(c[a], c[i], c[b])) > 1e-12) O.push(c[a], c[i], c[b]); sv[a] = b; pr[b] = a; reste--; maj(a); maj(b); rate = 0; i = sv[b]; } else { rate++; i = b; } }
  if (reste === 3) O.push(c[pr[i]], c[i], c[sv[i]]); return { V, I: O }; };
/* ---- normales et retraits d'un contour fermé ---- */
const SEUIL = Math.cos(0.62);
F.bords = (P) => { const n = P.length, E = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; E.push([dy / l, -dx / l]); }
  return P.map((_, i) => { const a = E[(i + n - 1) % n], b = E[i], d = a[0] * b[0] + a[1] * b[1], k = 1 / Math.max(0.35, 1 + d), vif = d < SEUIL, mx = a[0] + b[0], my = a[1] + b[1], l = Math.hypot(mx, my) || 1; return { mx: mx * k, my: my * k, a: vif ? a : [mx / l, my / l], b: vif ? b : [mx / l, my / l] }; }); };
F.retrait = (P, c, B) => { B = B || F.bords(P); return P.map((p, i) => [p[0] - B[i].mx * c, p[1] - B[i].my * c]); };
/* tranche d'un contour, avec chanfreins devant (c) et derrière (cd) */
F.tranche = (M, P, z0, z1, c, cd) => { const B = F.bords(P), n = P.length, Q = c ? F.retrait(P, c, B) : P, D = cd ? F.retrait(P, cd, B) : P, ff = M.fini;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = B[i].b, b = B[j].a, p = P[i], q = P[j], dx = -a[1], dy = a[0];
    M.fini = F.FINIS.trait; { const w = z1 - c, v = z0 + cd, u0 = M.s(p[0], p[1], v, a[0], a[1], 0, -0.35, 0, 0, 1), u1 = M.s(q[0], q[1], v, b[0], b[1], 0, -0.35, 0, 0, 1), u2 = M.s(q[0], q[1], w, b[0], b[1], 0, 0, 0, 0, 1), u3 = M.s(p[0], p[1], w, a[0], a[1], 0, 0, 0, 0, 1); M.t(u0, u1, u2); M.t(u0, u2, u3); }
    M.fini = F.FINIS.poli;
    if (c) { const g = 0.8, f = 0.6, u0 = M.s(p[0], p[1], z1 - c, a[0] * g, a[1] * g, f, 1, dx, dy, 0), u1 = M.s(q[0], q[1], z1 - c, b[0] * g, b[1] * g, f, 1, dx, dy, 0), u2 = M.s(Q[j][0], Q[j][1], z1, b[0] * f, b[1] * f, g, 1, dx, dy, 0), u3 = M.s(Q[i][0], Q[i][1], z1, a[0] * f, a[1] * f, g, 1, dx, dy, 0); M.t(u0, u1, u2); M.t(u0, u2, u3); }
    if (cd) { const g = 0.7071, u0 = M.s(D[i][0], D[i][1], z0, a[0] * g, a[1] * g, -g, 1, dx, dy, 0), u1 = M.s(D[j][0], D[j][1], z0, b[0] * g, b[1] * g, -g, 1, dx, dy, 0), u2 = M.s(q[0], q[1], z0 + cd, b[0] * g, b[1] * g, -g, 1, dx, dy, 0), u3 = M.s(p[0], p[1], z0 + cd, a[0] * g, a[1] * g, -g, 1, dx, dy, 0); M.D.push(u0, u1, u2, u0, u2, u3); } }
  M.fini = ff; return { devant: Q, derriere: D }; };
F.face = (M, boucles, z, s) => { const { V, I } = F.triangler(boucles), d = M.n; for (const p of V) M.s(p[0], p[1], z, 0, 0, s, 0); for (let i = 0; i < I.length; i += 3) M.t(d + I[i], d + I[i + 1], d + I[i + 2], s); };
F.plaque = (M, boucles, z0, z1, c, cd) => { const A = [], D = []; for (const b of boucles) { const r = F.tranche(M, b, z0, z1, c || 0, cd || 0); A.push(r.devant); D.push(r.derriere); } F.face(M, A, z1, 1); F.face(M, D, z0, -1); };
/* révolution autour de z : profil [r, z, usure?] du sommet vers le bas par l'extérieur ; vif = cosinus au-dessous duquel l'arête reste nette */
F.revolution = (M, pr, n, o) => { o = o || {}; const k = pr.length, N = []; for (let j = 0; j < k - 1; j++) { const dr = pr[j + 1][0] - pr[j][0], dz = pr[j + 1][1] - pr[j][1], l = Math.hypot(dr, dz) || 1; N.push([-dz / l, dr / l]); }
  const vif = o.vif === undefined ? 0.8 : o.vif, x = o.x || 0, y = o.y || 0, moy = (a, b) => { const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
  const ff = M.fini; if (ff === F.FINIS.rond || ff === F.FINIS.trait) M.fini = F.FINIS.tour; const Z = [0]; for (let j = 1; j < k; j++) Z.push(Z[j - 1] + Math.hypot(pr[j][0] - pr[j - 1][0], pr[j][1] - pr[j - 1][1])); const zt = 0.85 / (Z[k - 1] || 1); // la longueur de la tangente porte l'abscisse le long du profil : stries de tour sans couture
  for (let j = 0; j < k - 1; j++) { let a = N[j], b = a; if (j > 0 && N[j - 1][0] * a[0] + N[j - 1][1] * a[1] > vif) a = moy(a, N[j - 1]); if (j < k - 2 && N[j + 1][0] * b[0] + N[j + 1][1] * b[1] > vif) b = moy(b, N[j + 1]);
    const p = pr[j], q = pr[j + 1]; if (p[0] < 1e-6 && q[0] < 1e-6) continue; const d = M.n;
    for (let i = 0; i <= n; i++) { const g = T * i / n + (o.a0 || 0), s = -Math.sin(g), c = Math.cos(g), za = 0.15 + zt * Z[j], zb = 0.15 + zt * Z[j + 1]; M.s(x + s * p[0], y + c * p[0], p[1], s * a[0], c * a[0], a[1], p[2] || 0, -c * za, s * za, 0); M.s(x + s * q[0], y + c * q[0], q[1], s * b[0], c * b[0], b[1], q[2] || 0, -c * zb, s * zb, 0); }
    for (let i = 0; i < n; i++) { const u = d + i * 2; if (p[0] > 1e-6) M.t(u, u + 3, u + 2); if (q[0] > 1e-6) M.t(u, u + 1, u + 3); } } M.fini = ff; };
/* couture de deux boucles rangées par angle croissant (extérieure A, intérieure B) */
const coudre = (M, A, B, s) => { const na = A.length, nb = B.length; let i = 0, j = 0; const ga = (k) => (k < na ? A[k].g : A[k - na].g + T), gb = (k) => (k < nb ? B[k].g : B[k - nb].g + T);
  while (i < na || j < nb) { if (j >= nb || (i < na && ga(i + 1) <= gb(j + 1))) { M.t(B[j % nb].i, A[i % na].i, A[(i + 1) % na].i, s); i++; } else { M.t(B[j % nb].i, A[i % na].i, B[(j + 1) % nb].i, s); j++; } } };
/* ---- denture cycloïdale : un seul cercle générateur (2 modules), donc toutes les roues s'engrènent entre elles ---- */
const RHO = 2; F.SAILLIE = 1.05; F.CREUX = 1.35; F.JEU = 0.035;
F.dent = (z, fin) => { // demi-largeurs angulaires d'une dent de module 1 : [rayon, demi-angle] du creux au sommet
  const r = z / 2, a0 = PI / (2 * z) - F.JEU / r, bas = [], haut = [], gap = PI / z, u = r - RHO, w = r + RHO;
  const hypo = (f) => [Math.sqrt(u * u + RHO * RHO + 2 * u * RHO * Math.cos(f)), a0 + RHO * f / r - Math.atan2(RHO * Math.sin(f), u + RHO * Math.cos(f))];
  const epi = (f) => [Math.sqrt(w * w + RHO * RHO - 2 * w * RHO * Math.cos(f)), a0 - RHO * f / r + Math.atan2(RHO * Math.sin(f), w - RHO * Math.cos(f))];
  const cherche = (bon, b) => { let a = 0; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (bon(m)) a = m; else b = m; } return a; };
  let ft = cherche((f) => epi(f)[0] < r + F.SAILLIE, PI); if (epi(ft)[1] * epi(ft)[0] < 0.13) ft = cherche((f) => { const e = epi(f); return e[1] * e[0] > 0.13; }, ft);
  const fb = cherche((f) => hypo(f)[0] > r - F.CREUX, PI), B = (f) => { const e = hypo(f); return [e[0], Math.min(e[1], gap * 0.86)]; };
  if (!fin) return [B(fb), epi(ft)]; const nb = fin > 1 ? 3 : 1, nh = fin > 1 ? 4 : 1; for (let i = nb; i >= 1; i--) bas.push(B(fb * i / nb)); for (let i = 0; i <= nh; i++) haut.push(epi(ft * i / nh)); return bas.concat(haut); };
F.denture = (z, m, fin) => { const D = F.dent(z, Math.max(0, fin)), P = []; if (!fin) { /* de loin : trois points par dent */ for (let k = 0; k < z; k++) { const c = T * k / z; P.push([D[0][0] * m, c - PI / z], [D[1][0] * m, c - D[1][1] * 1.25], [D[1][0] * m, c + D[1][1] * 1.25]); } return P; } for (let k = 0; k < z; k++) { const c = T * k / z; for (let i = 0; i < D.length; i++) P.push([D[i][0] * m, c - D[i][1]]); for (let i = D.length - 1; i >= 0; i--) P.push([D[i][0] * m, c + D[i][1]]); } return P; }; // [r, angle]
F.scie = (z, r, h, fin, genre) => { const P = [], p = T / z; for (let k = 0; k < z; k++) { const c = k * p; if (genre === 'echappement') { for (const q of fin ? [[1, -0.62], [0.96, -0.5], [0.72, -0.3], [0.35, -0.14], [0, -0.045], [0, 0.02], [0.5, 0.13], [0.9, 0.24], [1, 0.32]] : [[1, -0.5], [0, -0.03], [0, 0.03], [1, 0.28]]) P.push([r - h * q[0], c + q[1] * p]); } else { P.push([r - h, c - 0.88 * p]); if (fin) P.push([r - h * 0.55, c - 0.5 * p]); P.push([r, c - 0.03 * p], [r, c + 0.02 * p], [r - h, c + 0.08 * p]); } } return P; };
const xy = (P) => P.map((q) => pt(q[0], q[1])); F.xy = xy;
/* arrondit les coins cités d'un contour */
F.conge = (P, coins, r, k) => { const n = P.length, out = [], pris = new Uint8Array(n), ins = {}; const marche = (i, s, max) => { let l = 0, a = i; for (let q = 0; q < n; q++) { const b = (a + s + n) % n, d = Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1]); if (l + d > max) { const t = (max - l) / d; return [P[a][0] + (P[b][0] - P[a][0]) * t, P[a][1] + (P[b][1] - P[a][1]) * t]; } l += d; a = b; pris[a] = 1; if (coins.includes(a)) return P[a]; } return P[a]; };
  const long = (i, s) => { let l = 0, a = i; for (let q = 0; q < n; q++) { const b = (a + s + n) % n; l += Math.hypot(P[b][0] - P[a][0], P[b][1] - P[a][1]); a = b; if (coins.includes(a)) break; } return l; };
  for (const c of coins) { const A = marche(c, -1, Math.min(r, 0.46 * long(c, -1))), B = marche(c, 1, Math.min(r, 0.46 * long(c, 1))), C = P[c], L = [], w = 0.72; pris[c] = 1; for (let i = 0; i <= k; i++) { const t = i / k, u = 1 - t, d = u * u + 2 * u * t * w + t * t; L.push([(u * u * A[0] + 2 * u * t * w * C[0] + t * t * B[0]) / d, (u * u * A[1] + 2 * u * t * w * C[1] + t * t * B[1]) / d]); } ins[c] = L; }
  for (let i = 0; i < n; i++) { if (ins[i]) out.push(...ins[i]); else if (!pris[i]) out.push(P[i]); } return out; };
/* fenêtre entre deux bras galbés, coins arrondis : un trou, donc sens négatif */
F.fenetre = (ri, re, a0, a1, wi, we, fin) => { const P = [], C = [], na = fin > 1 ? 26 : fin ? 6 : 3, nb = fin > 1 ? 14 : fin ? 4 : 1, larg = (t) => wi + (we - wi) * t - Math.min(wi, we) * 0.22 * Math.sin(PI * t), an = (r, w) => Math.asin(Math.min(0.99, w / 2 / r));
  const cote = (a, s, inv) => { for (let i = 0; i <= nb; i++) { const t = inv ? 1 - i / nb : i / nb, r = ri + (re - ri) * t; P.push(pt(r, a + s * an(r, larg(t)))); } }, arc = (r, b, c) => { for (let i = 1; i < na; i++) P.push(pt(r, b + (c - b) * i / na)); };
  /* sens négatif : on monte le long du bras a1, puis l'arc extérieur en reculant, puis on descend le long de a0 */
  C.push(0); cote(a1, -1, false); C.push(P.length - 1); arc(re, a1 - an(re, we), a0 + an(re, we)); C.push(P.length); cote(a0, 1, true); C.push(P.length - 1); arc(ri, a0 + an(ri, wi), a1 - an(ri, wi));
  const O = fin ? F.conge(P, C, Math.min((re - ri) * 0.3, re * (a1 - a0) * 0.22), fin > 1 ? 16 : 3) : P; return F.aire(O) > 0 ? O.reverse() : O; };
});
RO.corps[RO.corps.length - 1](RO); // le même corps est relu par l'ouvrier de ro-metal.js, qui taille les pièces fines à part

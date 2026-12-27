/* Le phare — le film des trois veillées (environ cinq minutes, sans paroles), tout en calcul réel : mêmes mer, faisceau et mémoire de lumière.
   Tout l'état se déduit de l'heure du film : PH.film.lancer(t) · aller(t) · rendreLaMain() · reprendre() · quitter().
   PH.final : la même suite en jeu libre. */
'use strict';
{
const B = PH.bateau, M = PH.mer, L = PH.lumiere, I = PH.ile, { borne, lisse, mel } = PH;
const doux = (a, b, t) => { const x = borne((t - a) / (b - a), 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/* une courbe : [[t, v…], …] ; entre deux clés, départ et arrivée en douceur */
const cle = (K, t, k) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; return mel(a[k], b[k], doux(a[0], b[0], t)); };
const jetee = (x, y, z) => I.versMonde([x, I.YJ + y, z]);

/* ---------- les îles du film : l'originale, puis la passe ouverte ---------- */
const iles = {};
function ile(nom) { if (iles[nom]) return iles[nom]; const V = PH.volume, o = V.oeuvre();
  if (nom === 'orig') return (iles.orig = V.empreinte(V.projeter(o.vol).t));
  if (nom === 'ouverte') return (iles.ouverte = V.empreinte(V.projeter(o.vol, V.PIECE).t));
  /* variante */
  const e = ile('ouverte'), n = e.n, S = e.cases, c = new Uint8Array(n * n), C = PH.SITE.port;
  const lit = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (u, v) => (u >= 0 && v >= 0 && u < n && v < n ? S[v * n + u] : 0); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = i - C.i, dy = j - C.j, w = lisse(12, 26, Math.hypot(dx, dy)) * (1 - lisse(62, 72, j)); c[j * n + i] = lit(C.i + dx * (1 + 0.24 * w), C.j + dy * (1 + 0.15 * w)) > 0.5 ? 1 : 0; }
  return (iles[nom] = { n, cases: c, version: e.version + 1000, phare: e.phare }); }
PH.preparer(() => PH.plusTard('iles', (function* () { for (const n of ['orig', 'ouverte', 'fermee']) { ile(n); yield; } })()));
let version = 5000, ileMise = null;
function poserIle(nom) { if (ileMise === nom) return; ileMise = nom; const e = ile(nom); PH.empreinte = { n: e.n, cases: e.cases, version: ++version, phare: e.phare }; }

/* ---------- ce qu'on emprunte au monde, et qu'on rend ---------- */
let garde = null;
const cf = [0, 2, 0], cfi = [0, 2, 0];
function prendre() { if (garde) return; const P = PH.phare, c = M.cam, k = PH.chat;
  garde = { emp: PH.empreinte, P: { azimut: P.azimut, vitesse: P.vitesse, remanence: P.remanence, zenith: P.zenith }, b: { x: B.x, z: B.z, cap: B.cap }, chat: { x: k.x, y: k.y, z: k.z, pose: k.pose, sens: k.sens, taille: k.taille }, cam: { az: c.az, el: c.el, dist: c.dist, cible: c.cible, champ: c.champ } };
  /* la cible d'ouverture n'est jamais modifiée : le film a la sienne */
  c.cible = cf; k.libre = false; c.libre = false; c.vaz = c.vel = 0; P.guide = false; M.vise = null; }
function rendre() { if (!garde) return; const g = garde, P = PH.phare, c = M.cam, k = PH.chat; garde = null;
  if (PH.empreinte !== g.emp) { PH.empreinte = { n: g.emp.n, cases: g.emp.cases, version: ++version, phare: g.emp.phare }; } ileMise = null;
  Object.assign(P, g.P, { guide: false }); PH.barre = null; B.libre(); Object.assign(B, g.b); B.suit = false; B.attend = 0;
  Object.assign(k, g.chat, { libre: true, visible: true }); Object.assign(c, g.cam, { libre: true });
  M.houle = 1.28; M.calme = 0; L.force = 1; B.guetteurVisible = true; B.poseGuetteur = undefined; PH.passe.auto = true; PH.passe.vise = 0; PH.passe.tete = 0; PH.passe.eteint = 0; L.gain = 1; L.ciel = 1; saut.length = 0; retirer(); }

/* ---------- la scène à quai : s en secondes depuis l'amarrage ---------- */
const saut = [];                    // une entrée de plus dans les objets de l'île
let oiseau = null;                  // un objet mis de côté le temps de la scène
function retirer() { const i = I.objets.indexOf(saut); if (i >= 0) I.objets.splice(i, 1); if (oiseau) { oiseau[0][3] = oiseau[1]; oiseau = null; } }
function envoler() { if (oiseau && I.objets.includes(oiseau[0])) return; const q = I.versMonde([-0.45, 0.98, -1.95]); for (const o of I.objets) if (o[4] === 32 && o[3] > 0 && Math.hypot(o[0] - q[0], o[2] - q[2]) < 0.3) { oiseau = [o, o[3]]; o[3] = 0; } }
const POSE = { marche: [4, 5, 6], second: [16, 14] };
function suite(s) {
  const k = PH.chat, T = 0.58;
  envoler();
  const zn = s < 4 ? -2.95 : mel(-2.95, -2.64, doux(4, 8.5, s)), p = jetee(0.02, 0, zn);
  k.x = p[0]; k.y = p[1]; k.z = p[2]; k.taille = T; k.sens = 1;
  k.pose = s < 0.8 ? 0 : s < 2.6 ? 3 : s < 4 ? 0 : s < 8.5 ? POSE.marche[((s * 5) | 0) % 3] : 0;
  if (s < 2.2) { B.guetteurVisible = true; B.poseGuetteur = s < 0.9 ? 12 : 14; const i = I.objets.indexOf(saut); if (i >= 0) I.objets.splice(i, 1); return; }
  B.guetteurVisible = false;
  const g = B.guetteur, a = jetee(0.04, 0, -1.9), b = jetee(0.02, 0, -2.29);
  let x, y, z, pose, taille;
  if (s < 3.6) { const q = doux(2.2, 3.6, s); x = mel(g[0], a[0], q); z = mel(g[2], a[2], q); y = mel(g[1], a[1], q) + 0.55 * Math.sin(Math.PI * q); pose = 15; taille = mel(0.46, T, q); }
  else if (s < 5) { x = a[0]; y = a[1]; z = a[2]; pose = 14; taille = T; }
  else if (s < 8.5) { const q = doux(5, 8.5, s); x = mel(a[0], b[0], q); y = a[1]; z = mel(a[2], b[2], q); pose = POSE.second[((s * 4) | 0) % 2]; taille = T; }
  else { x = b[0]; y = b[1]; z = b[2]; pose = 12; taille = T; }
  if (s >= 9.5) { const q = doux(9.5, 11.5, s), m = jetee(0.02, 0, -2.465); k.x = mel(k.x, m[0], q * 0.14); k.z = mel(k.z, m[2], q * 0.14); x = mel(x, m[0], q * 0.14); z = mel(z, m[2], q * 0.14); }
  saut[0] = x; saut[1] = y; saut[2] = z; saut[3] = taille; saut[4] = pose; saut[5] = 1; saut[6] = 0; if (I.objets.indexOf(saut) < 0) I.objets.push(saut);
}

/* la vue telle qu'on la voit (la vue d'ouverture a son propre cadrage) : de quoi partir sans à-coup */
function vueActuelle() { M.cadrer(); const c = M.cam, x = c.cible[0], y = c.cible[1], z = c.cible[2], k = c.vue, fx = -k[2], fy = -k[6], fz = -k[10], d = Math.max(3, Math.hypot(c.oeil[0] - x, c.oeil[1] - y, c.oeil[2] - z));
  return { az: Math.atan2(-fx, fz), el: Math.asin(borne(-fy, -1, 1)), dist: d, champ: 2 * Math.atan(1 / c.proj[5]), cible: [c.oeil[0] + fx * d, c.oeil[1] + fy * d, c.oeil[2] + fz * d] }; }

/* réglage d'exposition, f de 0 à 1 */
function souvenir(f) { L.gain = mel(L.gain, 0.50, f); if (B.guetteur && B.guetteurVisible !== false) B.guetteur[1] += 0.15;
}

/* ---------- le film ---------- */
/* la caméra : [t, azimut de l'œil, élévation, distance, cible, champ] ; la cible est un point ou un nom suivi en direct */
const C = [
  /* ouverture */
  [0, 0.55, 0.07, 36, [-0.4, 4.6, 7], 0.62], [13, 0.50, 0.09, 30, [-0.4, 4.2, 7], 0.62],
  /* première veillée */
  [27, 1.20, 0.30, 23.5, [-0.6, 2.9, 1.0], 0.64], [39, 0.75, 0.24, 6.5, 'chat', 0.52], [47, 0.62, 0.20, 3.6, 'chat', 0.50],
  [56, 3.55, 0.23, 6.8, [-0.6, 1.55, -0.6], 0.62], [68, 3.42, 0.21, 6.0, [-0.6, 1.5, -0.4], 0.62],
  [76, 1.75, 0.20, 4.6, 'chat', 0.52], [85, 1.50, 0.26, 4.0, 'chat', 0.50], [97, 1.0, 0.55, 17, [0, 1.5, 3], 0.64],
  /* deuxième veillée */
  [108, 1.05, 0.20, 13, 'bat', 0.62], [118, -0.55, 0.27, 6.4, 'proue', 0.52], [126, -0.15, 0.30, 7.0, 'proue', 0.52],
  [135, 0.95, 0.68, 20, [7, 0.3, -1.5], 0.64], [147, 1.20, 0.86, 21, [7.5, 0.2, -1], 0.64], [156, 1.35, 0.66, 18, [4.5, 0.6, 0.6], 0.64],
  [164, 1.75, 0.30, 8.5, 'bat', 0.62], [176, 1.90, 0.38, 9.5, 'bat', 0.62], [188, 0.75, 0.55, 12, [0, 1.0, 2.8], 0.62], [197, 0.60, 0.42, 9, [0, 1.0, 2.6], 0.60],
  /* troisième veillée */
  [208, -0.75, 0.22, 6.2, [0.1, 1.1, 2.4], 0.56], [214, 1.95, 0.42, 4.2, 'proue', 0.46], [219, 1.85, 0.42, 3.8, 'proue', 0.46],
  [224, -1.62, 0.28, 4.4, [0.0, 1.0, 2.5], 0.52], [229, -1.62, 0.28, 4.2, [-0.1, 1.05, 2.45], 0.52], [236, -1.60, 0.35, 3.1, [-0.36, 0.92, 2.4], 0.46], [244, -1.55, 0.33, 2.6, [-0.36, 0.92, 2.42], 0.44],
  [255, -1.35, 0.34, 3.6, [-0.38, 0.92, 2.5], 0.50], [262, -0.98, 0.43, 5.4, [-0.4, 0.95, 3.0], 0.58], [272, -0.78, 0.46, 6.0, [-0.4, 0.95, 3.1], 0.58],
  [288, Math.PI, 1.569, 30, [0, 0, 0], 0.64], [304, Math.PI, 1.569, 31.5, [0, 0, 0], 0.64]
];
/* le voilier : [t, x, z] */
const V = [
  [0, 25, -23], [38, 17, -21], [54, 9, -20], [66, 2, -20], [82, -19, -15], [97, -22, -6],
  [97.01, 20, -12], [108, 14.5, -8.5], [120, 11.2, -5.4], [130, 9.4, -3.1], [132.5, 9.0, -2.5], [137, 10.4, -3.6], [147, 10.0, -3.0], [156, 7.4, -0.6], [166, 4.6, 0.9], [176, 2.6, 1.4], [184, 1.15, 1.0], [192, 0.775, 2.625], [320, 0.775, 2.625]
];
function voilier(t) {
  let i = 0; while (i < V.length - 2 && t >= V[i + 1][0]) i++;
  const a = V[i], b = V[i + 1], p = V[Math.max(0, i - 1)], n = V[Math.min(V.length - 1, i + 2)], u = borne((t - a[0]) / (b[0] - a[0]), 0, 1);
  /* courbe passant par les points, vitesse continue */
  const tg = (k, av, ap) => { const d = ap[0] - av[0]; return d > 0.5 && d < 60 ? (ap[k] - av[k]) / d * (b[0] - a[0]) : 0; };
  const h = (k) => { let m0 = tg(k, p, b), m1 = tg(k, a, n); if (i === 0 || Math.abs(p[0] - a[0]) < 0.5) m0 = b[k] - a[k]; if (Math.abs(n[0] - b[0]) < 0.5 || b[0] >= 190) m1 = 0; const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * m1; };
  vb.x = h(1); vb.z = h(2);
}
const vb = { x: 0, z: 0, cap: 0, v: 0 };
function barre(t) {
  voilier(t + 0.3); const x1 = vb.x, z1 = vb.z; voilier(t - 0.3); const x0 = vb.x, z0 = vb.z; voilier(t);
  let dx = x1 - x0, dz = z1 - z0; const v = Math.hypot(dx, dz) / 0.6;
  /* quand il recule, l'étrave reste vers la passe */
  if (t > 132 && t < 147) { dx = -0.75; dz = 0.65; }
  let cap = Math.atan2(dx, -dz);
  if (t > 184) cap = vb.cap + PH.angle(Math.PI - vb.cap) * 0.04; else if (v > 0.05) cap = Math.abs(t - vt) < 0.5 ? vb.cap + PH.angle(cap - vb.cap) * 0.08 : cap; else cap = vb.cap;
  if (Math.abs(t - vt) > 0.5) { if (t > 186) cap = Math.PI; } vt = t; vb.cap = PH.angle(cap); vb.v = v; PH.barre = vb;
}
let vt = -9;
/* la lampe : [à partir de, ce qu'elle fait] ; un nombre = elle tourne à cette allure, un point = elle s'y pose */
const LA = [[0, 0.5], [30, 0.38], [40, 'chat'], [47, 0.34], [57, 'bat'], [68, 0.3], [77, 'chat'], [83, 0.24], [97, 0.5], [106, 'bat'], [113, 0.7], [117, 'bat'],
  [137, [6.6, -0.2]], [147, [7.2, -0.6]], [153, [5.0, 0.8]], [159, [3.0, 1.7]], [168, [1.4, 2.3]], [178, 'bat'], [184, 0.4], [204, 'bat'], [224, [-0.4, 2.4]]];
function lampe(t) { let q = LA[0][1]; for (let i = 0; i < LA.length && LA[i][0] <= t; i++) q = LA[i][1]; const P = PH.phare;
  if (typeof q === 'number') { P.guide = false; P.vitesse = q; return; }
  const p = q === 'chat' ? [PH.chat.x, PH.chat.z] : q === 'bat' ? [B.x, B.z] : q; P.guide = true; P.cible = Math.atan2(p[0] - P.x, -(p[1] - P.z)); }
/* le chat, au fil des veillées : [à partir de, z sur la jetée, pose, sens] ; 'm' = il marche */
const CH = [[0, -3.28, 1, 0], [42, -3.28, 3, 0], [50, -3.28, 1, 0], [53, -3.28, 2, 0], [69, -3.0, 10, 1], [72, -3.0, 'm', -1], [78, -1.5, 0, -1], [82, -1.5, 9, -1], [87, -1.5, 7, -1], [90, -1.5, 8, 1],
  [100, -1.5, 8, 1], [114, -1.4, 3, 0], [128, -1.4, 1, 0], [152, -1.4, 'm', 1], [160, -2.95, 0, 1], [176, -2.95, 3, 0], [196, -2.95, 1, 0], [212, -2.95, 0, 1]];
function chat(t) { let i = 0; while (i < CH.length - 1 && CH[i + 1][0] <= t) i++; const a = CH[i], n = CH[Math.min(i + 1, CH.length - 1)], k = PH.chat;
  let z = a[1], pose = a[2], x = z < -3.2 ? 0 : -0.12;
  if (pose === 'm') { const q = borne((t - a[0]) / (n[0] - a[0]), 0, 1); z = mel(a[1], n[1], q); pose = POSE.marche[((t * 4.5) | 0) % 3]; x = -0.2; }
  /* au bout : sur la borne ; ailleurs : sur les planches */
  const p = a[1] < -3.2 && a[2] !== 'm' ? I.versMonde(I.borne || [0, 0.87, -3.28]) : jetee(x, 0, z);
  k.x = p[0]; k.y = p[1]; k.z = p[2]; k.pose = pose; k.sens = a[3]; k.taille = 0.58; }

const F = PH.film = { actif: false, suspendu: false, demande: false, t: 0, duree: 304 };
/* les instants qui ne passent qu'une fois */
const UNE = [[2.5, 'corne'], [17, '· I ·'], [50, 'miaou'], [99, '· II ·'], [100, 'corne'], [134, 'heurt'], [190, 'miaou'], [199, '· III ·'], [229, 'miaou'], [246, 'miaou2'], [257, 'verre'], [287, 'ressac']];
let passeAu = 0;
function regler(t) {
  const P = PH.phare;
  L.force = t < 6 ? lisse(1.8, 4.2, t) : 1 - 0.75 * (lisse(93, 97, t) - lisse(98, 102, t)) - 0.75 * (lisse(192, 197, t) - lisse(199, 204, t));
  M.houle = cle([[0, 1.28], [94, 1.28], [106, 1.72], [176, 1.7], [194, 1.15], [330, 1.15]], t, 1);
  M.calme = cle([[0, 0], [184, 0], [204, 0.4], [287, 0.4], [297, 0.92], [330, 0.92]], t, 1);
  P.remanence = t < 97 ? 6 : t < 192 ? 4.5 : t < 224 ? 6 : 10;
  P.zenith = doux(252, 261, t);
  if (I.mix >= 1 && !I.encours) { if (t > 100 && t < 138) I.prevoir(ile('ouverte')); else if (t > 225 && t < 289) I.prevoir(ile('fermee')); }
  poserIle(t < 138 ? 'orig' : t < 289 ? 'ouverte' : 'fermee');
  barre(t);
  if (t < 224) { chat(t); B.guetteurVisible = true; B.poseGuetteur = t < 112 ? 12 : t < 140 ? 17 : t < 210 ? 12 : t < 217 ? 13 : 12; retirer(); if (t > 196) envoler(); }
  else suite(t < 235 ? (t - 224) * 2.2 / 11 : t - 232.8);
  /* la lune se découvre pour l'entrée dans l'abri */
  const lune = doux(154, 166, t) - doux(188, 199, t); L.ciel = 1 + 1.5 * lune; L.gain = 1 + 0.35 * lune;
  lampe(t); souvenir(doux(254, 262, t)); PH.passe.eteint = doux(283, 300, t);
  const ph = PH.passe; ph.auto = false; ph.vise = t > 255 && t < 300 ? 1 : 0; ph.tete = t > 270 ? 1 : 0; ph.sens = 1;
  /* la caméra */
  let i = 0; while (i < C.length - 2 && t >= C[i + 1][0]) i++;
  const a = C[i], b = C[i + 1], q = doux(a[0], b[0], t), c = M.cam;
  c.az = a[1] + PH.angle(b[1] - a[1]) * q; c.el = mel(a[2], b[2], q); c.dist = Math.exp(mel(Math.log(a[3]), Math.log(b[3]), q)); c.champ = mel(a[5], b[5], q);
  point(a[4], pa); point(b[4], pb); for (let k = 0; k < 3; k++) c.cible[k] = mel(pa[k], pb[k], q);
}
const pa = [0, 0, 0], pb = [0, 0, 0];
function point(q, o) { if (typeof q !== 'string') { o[0] = q[0]; o[1] = q[1]; o[2] = q[2]; return; }
  if (q === 'chat') { const k = PH.chat; o[0] = k.x; o[1] = k.y + 0.3; o[2] = k.z; }
  else if (q === 'bat') { o[0] = B.x; o[1] = 1.05; o[2] = B.z; }
  else { const g = B.guetteur || [B.x, 0.3, B.z]; o[0] = g[0]; o[1] = g[1] + 0.42; o[2] = g[2]; } }
function annoncer(a) { const S = PH.sons;
  if (a[0] === '·') PH.ui && PH.ui.mot(a, 4);
  else if (S) { if (a === 'miaou2') S.jouer('miaou', { gain: 0.3, vitesse: 1.2 }); else S.jouer(a, { gain: a === 'verre' ? 0.55 : 0.32, bus: a === 'corne' ? 'loin' : 'moyen' }); } }

F.lancer = (t) => { if (PH.guide && PH.guide.actif) PH.guide.arreter(); PH.final.fin(); if (F.actif) { rendre(); } if (PH.phare.zenith > 0.3 && PH.vues.lanterne && PH.vues.lanterne.etat) { const e = PH.vues.lanterne.etat; e.lampes[2].u = 0.55; e.lampes[2].v = -0.95; e.lampes[2].vise = null; e.zen = 0; e.sale = true; PH.phare.zenith = 0; }
  prendre(); F.actif = true; F.suspendu = false; F.demande = false; F.t = t || 0; vt = -9; ileMise = null; regler(F.t); if (PH.ui) PH.ui.filmEnCours(true); PH.dire('film', true); };
F.demander = () => { F.demande = true; };
F.aller = (t) => { F.t = t; regler(t); };
F.rendreLaMain = () => { if (!F.actif) return; F.actif = false; F.suspendu = F.t < F.duree - 14; rendre(); if (PH.ui) { PH.ui.filmEnCours(false); PH.ui.mot(''); } PH.dire('film', false); };
F.quitter = () => { F.demande = false; F.rendreLaMain(); };
F.reprendre = () => { if (PH.vue !== 'mer') return; const t = Math.max(0, F.t - 2); F.lancer(t); };
PH.ecouter('arrive', (v) => { if (v === 'mer' && F.demande) F.lancer(0); });
PH.ecouter('pas', (dt) => {
  if (!F.actif) return; const av = F.t; F.t = Math.min(F.duree, F.t + dt); regler(F.t);
  for (let i = 0; i < UNE.length; i++) if (UNE[i][0] > av && UNE[i][0] <= F.t) annoncer(UNE[i][1]);
  if (F.t >= F.duree && av < F.duree && PH.ui) PH.ui.filmEnCours(false);   // fini : les boutons reviennent, l'image reste
});

/* ---------- en jeu libre ---------- */
const Fi = PH.final = { actif: false, attente: 0, s: 0, quai: 0, touche: false };
let cg = null;
Fi.fin = () => { if (Fi.actif && cg) { Object.assign(B, cg.b); B.suit = false; } Fi.attente = 0; if (!Fi.actif) return; Fi.actif = false; const k = PH.chat, c = M.cam;
  PH.passe.tete = 0; PH.passe.eteint = 0; L.gain = 1; k.libre = true; B.guetteurVisible = true; B.poseGuetteur = undefined; retirer(); M.calme = 0; M.houle = 1.28; PH.lacher(); c.libre = true;
  if (cg) { if (!Fi.touche) Object.assign(c, cg.cam); c.champ = cg.cam.champ; if (PH.empreinte !== cg.emp) PH.empreinte = { n: cg.emp.n, cases: cg.emp.cases, version: ++version, phare: cg.emp.phare }; ileMise = null; cg = null; } };
const CF = [[0, -1.25, 0.30, 7.5, [0, 1.0, 2.5], 0.56], [8, -1.6, 0.35, 3.1, [-0.36, 0.92, 2.4], 0.46], [15, -1.55, 0.33, 2.6, [-0.36, 0.92, 2.42], 0.44], [22, -0.98, 0.43, 5.4, [-0.4, 0.95, 3.0], 0.58], [28, -0.78, 0.46, 6.0, [-0.4, 0.95, 3.1], 0.58], [42, Math.PI, 1.569, 30, [0, 0, 0], 0.64]];
PH.ecouter('pose', () => { if (Fi.actif && !Fi.touche) { Fi.touche = true; M.cam.libre = true; const c = M.cam; if (c.dist < 8) { c.champ = 0.64; c.dist = 16; c.el = Math.max(c.el, 0.4); c.cible = [-0.3, 1.5, 2.5]; } } });
PH.ecouter('pas', (dt) => {
  if (F.actif || F.demande || PH.vue !== 'mer' || PH.passage) return;
  const P = PH.phare, veut = P.zenith > 0.9 && P.remanence >= 7.5;
  if (!veut) { if (Fi.actif || Fi.attente) Fi.fin(); return; }
  if (!Fi.actif) { if ((Fi.attente += dt) < 6) return;
    if (PH.guide.actif) PH.guide.arreter(); Fi.actif = true; Fi.s = 0; Fi.quai = -1; Fi.touche = false; const c = M.cam;
    cg = { emp: PH.empreinte, b: { x: B.x, z: B.z, cap: B.cap }, cam: { az: c.az, el: c.el, dist: c.dist, cible: c.cible, champ: c.champ }, vue: vueActuelle() }; ileMise = null; cfi[0] = cg.vue.cible[0]; cfi[1] = cg.vue.cible[1]; cfi[2] = cg.vue.cible[2];
    /* le voilier rentre de lui-même */
    poserIle('ouverte'); PH.chat.libre = false; B.auPort(); const q = jetee(0.02, 0, -2.95), k = PH.chat; k.x = q[0]; k.y = q[1]; k.z = q[2]; k.pose = 0; k.sens = 1; }
  Fi.s += dt; const m = PH.mouillage();
  if (Fi.quai < 0) { const d = Math.hypot(B.x - m.x, B.z - m.z);
    if (d < 2.4 || Fi.s > 45) { Fi.quai = 0; Fi.de = { x: B.x, z: B.z, cap: B.cap }; Fi.h = { x: B.x, z: B.z, cap: B.cap, v: 0 }; PH.barre = Fi.h; } return; }
  const s = (Fi.quai += dt), q = doux(0, 6, s), h = Fi.h; h.x = mel(Fi.de.x, m.x, q); h.z = mel(Fi.de.z, m.z, q); h.cap = PH.angle(Fi.de.cap + PH.angle(m.cap - Fi.de.cap) * q);
  suite(Math.max(0, s - 5));
  PH.passe.tete = s > 21 ? 1 : 0; PH.passe.sens = 1; M.calme += ((s > 40 ? 0.92 : 0.4) - M.calme) * Math.min(1, dt * 0.25);
  L.gain = 1; souvenir(1); PH.passe.eteint = doux(48, 66, s); if (s > 42) poserIle('fermee');
  if (!Fi.touche) { const c = M.cam; c.libre = false; let i = 0; while (i < CF.length - 2 && s >= CF[i + 1][0]) i++; const a = CF[i], b = CF[i + 1], u = doux(a[0], b[0], s), e = doux(0, 4, s);
    const az = a[1] + PH.angle(b[1] - a[1]) * u; const w = cg.vue; c.cible = cf; c.az = w.az + PH.angle(az - w.az) * e; c.el = mel(w.el, mel(a[2], b[2], u), e); c.dist = mel(w.dist, Math.exp(mel(Math.log(a[3]), Math.log(b[3]), u)), e); c.champ = mel(w.champ, mel(a[5], b[5], u), e); for (let k = 0; k < 3; k++) cf[k] = mel(cfi[k], mel(a[4][k], b[4][k], u), e); }
});
}

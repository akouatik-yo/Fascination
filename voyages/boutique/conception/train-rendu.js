/* Voyages · boutique — le petit train du grenier, rendu depuis le module La Compagnie du Grenier (lu, jamais modifié).
     node voyages/boutique/conception/train-rendu.js <dossier de travail>
     python3 -I voyages/boutique/conception/train.py <dossier de travail> voyages/boutique/images/modules
   Un moteur de dessin minimal (triangles, profondeur), avec la MÊME caméra que la plaque peinte du grenier (horizon à 46 % de la hauteur,
   œil à 160 cm), la lumière du lieu (chaude à gauche, lune bleutée par la lucarne), reflets, grain, trait très atténué, ombres de contact.
   Sorties : calques RGBA bruts (base, train à 36 positions) et meta.json. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const OUT = process.argv[2], MOD = path.join(__dirname, '../../briques/grenier');
for (const f of ['gr-forme.js', 'gr-catalogue.js', 'gr-textes.js', 'gr-materiel.js', 'gr-decor-lieux.js', 'gr-decor-nature.js']) vm.runInThisContext(fs.readFileSync(path.join(MOD, f), 'utf8'), { filename: f });
const G = globalThis.GR;

/* ---- la caméra de la plaque : u, v normalisés sur le lieu (16:9) ; X à droite, Y en haut, Z vers le fond, en cm ---- */
const A = 16 / 9, FOC = 1, YH = 0.46, HC = 160, PW = 3344, PH = 1882, SS = 3;
const proj = (p) => [0.5 + FOC * p[0] / p[2] / A, YH + FOC * (HC - p[1]) / p[2]];

/* ---- le circuit : un ovale « stade » ; près de nous on roule vers la droite ---- */
const CV = 0.858, CU = 0.265, CZ = FOC * HC / (CV - YH), CX = (CU - 0.5) * A * CZ / FOC, DL = 50, R = 49;
const PER = 4 * DL + 2 * Math.PI * R, S = 3.5; /* cm par unité du module */
function voie(d) { d = ((d % PER) + PER) % PER;
  if (d < 2 * DL) return [CX - DL + d, CZ - R];
  d -= 2 * DL; if (d < Math.PI * R) { const a = -Math.PI / 2 + d / R; return [CX + DL + R * Math.cos(a), CZ + R * Math.sin(a)]; }
  d -= Math.PI * R; if (d < 2 * DL) return [CX + DL - d, CZ + R];
  d -= 2 * DL; const a = Math.PI / 2 + d / R; return [CX - DL + R * Math.cos(a), CZ + R * Math.sin(a)]; }

/* ---- du solide du module aux triangles du monde ---- */
const rvb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mat = (o) => G.matrice(o), comp = G.composer;
/* monde : position (x, z = profondeur), cap th (0 = vers la droite), échelle ; le z local (vers nous) devient une profondeur négative */
const placer = (x, y, z, th, s) => [Math.cos(th) * s, 0, Math.sin(th) * s, x, 0, s, 0, y, Math.sin(th) * s, 0, -Math.cos(th) * s, z];
function ajouter(T, solide, M, teintes, objet) {
  const g = solide.geometrie, P = g.position, N = g.normale, C = g.couleur, Mt = g.matiere, I = g.index;
  const n = P.length / 3, W = [];
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], p = [0, 1, 2].map((l) => M[l * 4] * x + M[l * 4 + 1] * y + M[l * 4 + 2] * z + M[l * 4 + 3]);
    const nx = N[i * 4], ny = N[i * 4 + 1], nz = N[i * 4 + 2], q = [0, 1, 2].map((l) => M[l * 4] * nx + M[l * 4 + 1] * ny + M[l * 4 + 2] * nz), L = Math.hypot(...q) || 1;
    let c = [C[i * 4], C[i * 4 + 1], C[i * 4 + 2]]; const t = C[i * 4 + 3];
    if (t) { const b = rvb(teintes[t - 1] || '#cccccc'), k = C[i * 4] / 128; c = b.map((v) => Math.min(255, v * k)); }
    W.push({ p, n: q.map((v) => v / L), c, brille: Mt[i * 4] / 255, lueur: Mt[i * 4 + 1] / 255 });
  }
  for (let i = 0; i < I.length; i += 3) T.push({ v: [W[I[i]], W[I[i + 1]], W[I[i + 2]]], objet });
}
/* un modèle entier (parties comprises), posé par M ; e = état d'animation (roues qui tournent) */
function modele(T, d, M, objet, e, sans) {
  ajouter(T, G.solide(d.id), M, d.couleurs, objet);
  for (const nom in d.parties || {}) { if (sans && sans.test(nom)) continue; const p = d.parties[nom];
    for (const q of p.poses || [{}]) { let a = {}; if (p.anime && e) { try { a = p.anime(0, e) || {}; } catch (x) { a = {}; } }
      const o = {}; for (const k of ['x', 'y', 'z', 'rx', 'ry', 'rz']) o[k] = (q[k] || 0) + (a[k] || 0);
      ajouter(T, G.solide(d.id, nom), comp(M, mat(o)), d.couleurs, objet); } }
}

/* ---- le décor du circuit : traverses, rails, quai, arbres ---- */
function decor() {
  const T = [], f = G.forme(), Y = 1.6;
  const n = Math.round(PER / 13);
  for (let i = 0; i < n; i++) { const d = i * PER / n, a = voie(d - 1), b = voie(d + 1), th = Math.atan2(b[1] - a[1], b[0] - a[0]), p = voie(d);
    f.boite(4.6, 1.7, 21, { x: p[0], z: p[1], ry: -th, couleur: i % 3 ? '#b07a45' : '#99663a', biseau: .35 }); }
  for (const e of [-5.6, 5.6]) { const pts = []; const m = 150;
    for (let i = 0; i <= m; i++) { const d = i * PER / m, a = voie(d - 1), b = voie(d + 1), L = Math.hypot(b[0] - a[0], b[1] - a[1]), p = voie(d); pts.push([p[0] - (b[1] - a[1]) / L * e, Y + .7, p[1] + (b[0] - a[0]) / L * e]); }
    f.tube(pts, .95, { couleur: '#c9ced8', cotes: 6, brille: .9 }); }
  /* ce solide-ci est écrit directement en coordonnées du monde */
  ajouter(T, f.fin(), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], [], 1);
  /* le quai, dans l'ovale, le long du côté proche */
  modele(T, G.modeles.gare, placer(CX - 4, 0, CZ - R + 14 + 2.7 * S * .92, 0, S * .92), 2);
  modele(T, G.modeles.pommier, placer(CX - DL - 18, 0, CZ + 8, 0.5, 4.6), 3);
  modele(T, G.modeles.sapin, placer(CX + DL + 16, 0, CZ - 4, 0, 6.2), 4, null, /neige/);
  return T;
}

/* ---- le train : la Pipelette, une voiture de voyageurs, le fourgon de queue ; s = place de la tête ---- */
const RAME = ['pipelette', 'voyageurs', 'queue'].map((q) => G.vehicule(q));
function train(s, roule) {
  const T = []; let d = s; const infos = {};
  RAME.forEach((m, i) => {
    const long = m.ancrages.longueur * S, emp = m.ancrages.empattement * S, centre = d - long / 2;
    const a = voie(centre - emp / 2), b = voie(centre + emp / 2), th = Math.atan2(b[1] - a[1], b[0] - a[0]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    const M = placer(x, 2.6, z, th, S);
    modele(T, m, M, 10 + i, { s: roule / S, v: 0, t: 0 });
    if (!i) { const pt = (q) => [0, 1, 2].map((l) => M[l * 4] * q[0] + M[l * 4 + 1] * q[1] + M[l * 4 + 2] * q[2] + M[l * 4 + 3]); infos.cheminee = pt(m.ancrages.cheminee); infos.phare = pt(m.ancrages.phare); infos.milieu = pt([0, 3.4, 0]); }
    d -= long + 2.2 * S;
  });
  return { T, infos };
}

/* ---- la boîte de l'objet, en coordonnées du lieu ---- */
const N_VUES = 36, S0 = CX - (CX - DL) + 2 * DL + 6; /* au repos : la tête au bout du côté proche */
const DEPART = 2 * DL + 8;
const statique = decor();
const vues = Array.from({ length: N_VUES }, (_, i) => { const t = i / N_VUES, e = t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t), k = e * .65 + t * .35, roule = k * PER; return Object.assign(train(DEPART + roule, roule), { roule }); });
let u0 = 1, u1 = 0, v0 = 1, v1 = 0;
for (const L of [statique, ...vues.map((v) => v.T)]) for (const t of L) for (const q of t.v) { const [u, v] = proj(q.p); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
u0 -= .006; u1 += .006; v0 -= .035; v1 += .012; /* place pour le panache */
const W = Math.round((u1 - u0) * PW), H = Math.round((v1 - v0) * PH), w = W * SS, h = H * SS;
const ecran = (p) => { const [u, v] = proj(p); return [(u - u0) / (u1 - u0) * w, (v - v0) / (v1 - v0) * h]; };

/* ---- la lumière du lieu ---- */
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const CLE = norm([-.75, .62, -.3]), LUNE = norm([.45, .5, .8]), FACE = norm([.1, .35, -1]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hasard = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s); };
function teinte(c, n, p, brille, lueur, allume, objet) {
  const oeil = norm([-p[0], HC - p[1], -p[2]]); if (dot(n, oeil) < 0) n = n.map((x) => -x);
  if (lueur > .2) { if (allume) return [255, 208 + 30 * lueur, 120]; c = [c[0] * .34 + 22, c[1] * .3 + 20, c[2] * .3 + 30]; }
  /* le jouet vieilli : un peu moins vif que sur sa page ; les arbres plus sourds et mouchetés */
  const arbre = objet === 3 || objet === 4, gris = c[0] * .3 + c[1] * .55 + c[2] * .15, des = arbre ? .3 : .12, ass = arbre ? .72 : objet === 2 ? .8 : .93;
  c = c.map((v) => (v + (gris - v) * des) * ass);
  if (arbre) { const m2 = 1 + (hasard(Math.floor(p[0] * .8), Math.floor(p[1] * .8), Math.floor(p[2] * .8)) - .5) * .42; c = c.map((v) => v * m2); }
  const k = Math.max(0, dot(n, CLE)), m = Math.max(0, dot(n, LUNE)), fa = Math.max(0, dot(n, FACE)), bord = Math.pow(1 - Math.max(0, dot(n, oeil)), 3);
  const chaud = Math.max(.55, Math.min(1.12, 1.0 - (p[0] - (CX - 90)) / 700)); /* plus chaud et plus clair vers les lampes */
  const grain = 1 + (hasard(Math.floor(p[0] * 2.2), Math.floor(p[1] * 2.2), Math.floor(p[2] * 2.2)) - .5) * .11 + (hasard(Math.floor(p[0] / 4), Math.floor(p[1] / 4), Math.floor(p[2] / 4)) - .5) * .07;
  const haut = .5 + .5 * n[1];
  const lum = [.27 + .1 * haut + 1.02 * k * chaud + .12 * m + .26 * fa, .2 + .09 * haut + .72 * k * chaud + .2 * m + .2 * fa, .22 + .15 * haut + .44 * k * chaud + .42 * m + .17 * fa];
  const demi = (l) => norm([l[0] + oeil[0], l[1] + oeil[1], l[2] + oeil[2]]);
  const s1 = Math.pow(Math.max(0, dot(n, demi(CLE))), 26) * (.32 + .9 * brille), s2 = Math.pow(Math.max(0, dot(n, demi(LUNE))), 14) * (.18 + .5 * brille);
  const sol = Math.max(.6, Math.min(1, .6 + p[1] / 14));
  return [0, 1, 2].map((i) => Math.max(0, Math.min(255, c[i] * lum[i] * grain * sol + [255, 214, 150][i] * s1 + [130, 160, 255][i] * (s2 + bord * .34 * (.3 + m)))));
}

/* ---- tracé des triangles : couleur, profondeur (1/Z), n° d'objet, hauteur ---- */
function tableau() { return { c: new Uint8ClampedArray(w * h * 4), z: new Float32Array(w * h), o: new Uint8Array(w * h), lu: new Uint8Array(w * h) }; }
function dessiner(B, T, allume) {
  for (const t of T) {
    const [a, b, c] = t.v, P = [ecran(a.p), ecran(b.p), ecran(c.p)], iz = [1 / a.p[2], 1 / b.p[2], 1 / c.p[2]];
    const aire = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]); if (Math.abs(aire) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + .5, Y = y + .5;
      let w1 = ((X - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (Y - P[0][1])) / aire, w2 = ((P[1][0] - P[0][0]) * (Y - P[0][1]) - (X - P[0][0]) * (P[1][1] - P[0][1])) / aire, w0 = 1 - w1 - w2;
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
      const z = w0 * iz[0] + w1 * iz[1] + w2 * iz[2], k = y * w + x; if (z <= B.z[k]) continue;
      const q = [w0 * iz[0] / z, w1 * iz[1] / z, w2 * iz[2] / z], mix = (f) => [0, 1, 2].map((i) => q[0] * a[f][i] + q[1] * b[f][i] + q[2] * c[f][i]);
      const col = teinte(mix('c'), norm(mix('n')), mix('p'), q[0] * a.brille + q[1] * b.brille + q[2] * c.brille, a.lueur, allume, t.objet);
      B.z[k] = z; B.o[k] = t.objet; B.lu[k] = a.lueur > .2 ? 255 : 0; B.c[k * 4] = col[0]; B.c[k * 4 + 1] = col[1]; B.c[k * 4 + 2] = col[2]; B.c[k * 4 + 3] = 255;
    }
  }
}
/* trait atténué : un liseré brun là où la profondeur saute, du côté le plus lointain */
function trait(B) {
  const e = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const k = y * w + x; if (!B.o[k]) continue; const z = B.z[k];
    for (const d of [-2, 2, -2 * w, 2 * w]) if (B.z[k + d] > z * 1.012) { e.push(k); break; } }
  for (const k of e) { B.c[k * 4] *= .55; B.c[k * 4 + 1] *= .48; B.c[k * 4 + 2] *= .5; }
}
/* ombres : projection au sol depuis la lampe (douce) et à la verticale (contact) */
function ombre(T, dir, force) {
  const m = new Uint8Array(w * h);
  for (const t of T) {
    const P = t.v.map((q) => { const k = q.p[1] / dir[1]; return ecran([q.p[0] - dir[0] * k, 0, q.p[2] - dir[2] * k]); });
    const aire = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1]); if (Math.abs(aire) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(P[0][0], P[1][0], P[2][0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(P[0][0], P[1][0], P[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(P[0][1], P[1][1], P[2][1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(P[0][1], P[1][1], P[2][1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + .5, Y = y + .5;
      const w1 = ((X - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (Y - P[0][1])) / aire, w2 = ((P[1][0] - P[0][0]) * (Y - P[0][1]) - (X - P[0][0]) * (P[1][1] - P[0][1])) / aire;
      if (w1 >= 0 && w2 >= 0 && w1 + w2 <= 1) m[y * w + x] = force; }
  }
  return m;
}
const ecrire = (nom, data) => fs.writeFileSync(path.join(OUT, nom), Buffer.from(data.buffer, data.byteOffset, data.byteLength));
fs.mkdirSync(OUT, { recursive: true });
const rect = (p) => { const [u, v] = proj(p); return [(u - u0) / (u1 - u0), (v - v0) / (v1 - v0)]; };
const meta = { W, H, w, h, box: [+u0.toFixed(4), +v0.toFixed(4), +(u1 - u0).toFixed(4), +(v1 - v0).toFixed(4)], vues: N_VUES, infos: [] };
const bases = {};
for (const [nom, allume] of [['base', false], ['base-lit', true]]) {
  const B = tableau(); dessiner(B, statique, allume); trait(B); bases[nom] = B;
  ecrire(nom + '.rgba', B.c); ecrire(nom + '.lu', B.lu);
}
ecrire('base.om1', ombre(statique, [-.45, 1, -.15], 255)); ecrire('base.om2', ombre(statique, [0, 1, 0], 255));
const S_ = bases.base;
vues.forEach((v, i) => {
  for (const [suf, allume] of i ? [['', true]] : [['', true], ['-eteint', false]]) {
    const B = tableau(); dessiner(B, v.T, allume); trait(B);
    for (let k = 0; k < w * h; k++) if (B.z[k] < S_.z[k]) { B.c[k * 4 + 3] = 0; B.lu[k] = 0; } /* le quai et l'arbre passent devant */
    ecrire(`v${i}${suf}.rgba`, B.c); ecrire(`v${i}${suf}.lu`, B.lu);
  }
  const o1 = ombre(v.T, [-.45, 1, -.15], 255), o2 = ombre(v.T, [0, 1, 0], 255);
  for (let k = 0; k < w * h; k++) if (S_.o[k] > 1) o1[k] = o2[k] = 0; /* pas d'ombre du train sur le toit du quai ni sur les arbres */
  ecrire(`v${i}.om1`, o1); ecrire(`v${i}.om2`, o2);
  meta.infos.push({ cheminee: rect(v.infos.cheminee), phare: rect(v.infos.phare), milieu: rect(v.infos.milieu), roule: v.roule, ech: 1 / v.infos.cheminee[2] });
});
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta));
console.log(JSON.stringify({ W, H, box: meta.box }));

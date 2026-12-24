/* Le Cristal · la lanterne : le dessin (CR.lanterneRendu), WebGL 2.
   Une vraie scène : lanterne de laiton modelée ici, table de noyer, mur de vieilles planches et sa poutre, plaques de verre,
   quartz. Couches gardées (décor lissé, mur éclairé, image projetée) : à chaque image on ne recalcule que le faisceau,
   les poussières, la flamme et le quartz. Toutes les lumières sont en linéaire, le tirage commun fait la fin d'image. */
(function (CR) {
  'use strict';
  const M = (CR.lanterneRendu = {});

  /* ── vecteurs et matrices (colonnes) ── */
  const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], moins = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const fois = (a, k) => [a[0] * k, a[1] * k, a[2] * k], scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const echelle = (k) => [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, 0, 0, 0, 1];
  const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
  const chaine = (...m) => m.reduce((a, b) => mul(a, b), ident());
  const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
  const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const appliquer = (m, p, w) => { const k = w === undefined ? 1 : w; return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12] * k, m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13] * k, m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14] * k]; };
  function perspective(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]; }
  function regard(e, c, haut) {
    const z = unit(moins(e, c)), x = unit(croix(haut || [0, 1, 0], z)), y = croix(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -scal(x, e), -scal(y, e), -scal(z, e), 1];
  }
  function inverse(m) {
    const o = new Array(16), a = m;
    const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
    const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
    let d = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; d = 1 / (d || 1e-9);
    o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * d; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * d; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * d; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * d;
    o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * d; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * d; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * d; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * d;
    o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * d; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * d; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * d; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * d;
    o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * d; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * d; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * d; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * d;
    return o;
  }
  M.math = { plus, moins, fois, scal, croix, unit, chaine, tr, rx, ry, rz, appliquer, ident, echelle };

  /* ── la géométrie de la lanterne : avant = +z local, haut = +y, posée sur la table ── */
  const PIVOT = [0, 0.05, -0.15], LENTILLE = [0, 0.158, 0.285], HUBLOT = [-0.094, 0.158, -0.05], COURONNE = [0, 0.358, -0.055];
  const TABLE_Z = 0.98, POUTRE = { y0: 1.455, y1: 1.76, z: 0.12 }, MUR = { x0: -1.69, l: 3.38, y1: 1.76, h: 1.9 };
  M.MUR = MUR; M.POUTRE = POUTRE; M.TABLE_Z = TABLE_Z;

  /* la pose qui vise la cible : lacet et tangage de la lanterne, puis l'axe du faisceau */
  M.viser = function (base, cible) {
    const lacet = Math.atan2(cible[0] - base[0], cible[2] - base[2]);
    let tangage = 0.3, corps, L;
    for (let i = 0; i < 8; i++) {
      corps = chaine(tr(base[0], 0, base[2]), ry(lacet), tr(PIVOT[0], PIVOT[1], PIVOT[2]), rx(-tangage), tr(-PIVOT[0], -PIVOT[1], -PIVOT[2]));
      L = appliquer(corps, LENTILLE);
      tangage = Math.atan2(cible[1] - L[1], Math.hypot(cible[0] - L[0], cible[2] - L[2]));
    }
    const a = unit(moins(cible, L)), r = unit(croix(a, [0, 1, 0])), u = croix(r, a);
    return { base, cible, lacet, tangage, corps, socle: chaine(tr(base[0], 0, base[2]), ry(lacet)), L, a, r, u, d: Math.hypot(...moins(cible, L)),
      hublot: appliquer(corps, HUBLOT), couronne: appliquer(corps, COURONNE), coulisse: appliquer(corps, [0, 0.158, 0.115]) };
  };

  /* ── maillages : position, normale, coordonnées (en mètres), matière ── */
  function Forme() { this.v = []; this.m = ident(); }
  Forme.prototype.sous = function (m, fn) { const av = this.m; this.m = mul(av, m); fn(this); this.m = av; return this; };
  Forme.prototype.tri = function (a, b, c, mat) {
    for (const s of [a, b, c]) { const p = appliquer(this.m, s[0]), n = unit(appliquer(this.m, s[1], 0)); this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], s[2][0], s[2][1], mat); }
  };
  Forme.prototype.quad = function (a, b, c, d, mat) { this.tri(a, b, c, mat); this.tri(a, c, d, mat); };
  /* tour autour de l'axe y : profil [[r, y], …] parcouru de façon que l'extérieur soit à droite ; arêtes vives gardées */
  Forme.prototype.tour = function (profil, seg, mat) {
    const nseg = [];
    for (let i = 0; i < profil.length - 1; i++) { const dr = profil[i + 1][0] - profil[i][0], dy = profil[i + 1][1] - profil[i][1], l = Math.hypot(dr, dy) || 1; nseg.push([dy / l, -dr / l, l]); }
    const lisse = (i, j) => { const a = nseg[i], b = nseg[j]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return [a[0], a[1]]; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    let v = 0;
    for (let i = 0; i < nseg.length; i++) {
      const [r0, y0] = profil[i], [r1, y1] = profil[i + 1], n0 = lisse(i, i - 1), n1 = lisse(i, i + 1), v1 = v + nseg[i][2], R = Math.max(r0, r1);
      for (let k = 0; k < seg; k++) {
        const t0 = (k / seg) * 6.283185307, t1 = ((k + 1) / seg) * 6.283185307;
        const s = (t, r, y, n, vv) => [[r * Math.cos(t), y, r * Math.sin(t)], [n[0] * Math.cos(t), n[1], n[0] * Math.sin(t)], [t * R, vv]];
        this.quad(s(t0, r0, y0, n0, v), s(t0, r1, y1, n1, v1), s(t1, r1, y1, n1, v1), s(t1, r0, y0, n0, v), mat);
      }
      v = v1;
    }
    return this;
  };
  /* boîte aux arêtes arrondies */
  Forme.prototype.boite = function (w, h, d, r, mat) {
    const dim = [w / 2, h / 2, d / 2]; r = Math.min(r, dim[0], dim[1], dim[2]);
    const coupes = (k) => { const e = dim[k] - r; return r > 1e-5 ? [-dim[k], -e - r * 0.7, -e - r * 0.35, -e, e, e + r * 0.35, e + r * 0.7, dim[k]] : [-dim[k], dim[k]]; };
    for (let axe = 0; axe < 3; axe++) for (const s of [-1, 1]) {
      const i = (axe + 1) % 3, j = (axe + 2) % 3, ci = coupes(i), cj = coupes(j);
      const pt = (a, b) => {
        const p = [0, 0, 0]; p[axe] = s * dim[axe]; p[i] = a; p[j] = b;
        const q = p.map((x, k) => Math.max(-(dim[k] - r), Math.min(dim[k] - r, x))), n = r > 1e-5 ? unit(moins(p, q)) : [0, 0, 0];
        if (r <= 1e-5) n[axe] = s;
        return [r > 1e-5 ? plus(q, fois(n, r)) : p, n, axe === 0 ? [p[2], p[1]] : axe === 1 ? [p[0], p[2]] : [p[0], p[1]]];
      };
      for (let a = 0; a < ci.length - 1; a++) for (let b = 0; b < cj.length - 1; b++) {
        const A = pt(ci[a], cj[b]), B = pt(ci[a + 1], cj[b]), C = pt(ci[a + 1], cj[b + 1]), D = pt(ci[a], cj[b + 1]);
        if (s > 0) this.quad(A, B, C, D, mat); else this.quad(A, D, C, B, mat);
      }
    }
    return this;
  };
  /* tube le long d'une ligne brisée */
  Forme.prototype.tube = function (pts, r, seg, mat) {
    const cadres = pts.map((p, i) => {
      const t = unit(moins(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const a = unit(croix(ref, t)), b = croix(t, a); return { p, a, b };
    });
    let v = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const c0 = cadres[i], c1 = cadres[i + 1], v1 = v + Math.hypot(...moins(c1.p, c0.p));
      for (let k = 0; k < seg; k++) {
        const s = (c, t, vv) => { const n = plus(fois(c.a, Math.cos(t)), fois(c.b, Math.sin(t))); return [plus(c.p, fois(n, r)), n, [t * r, vv]]; };
        const t0 = (k / seg) * 6.283185307, t1 = ((k + 1) / seg) * 6.283185307;
        this.quad(s(c0, t0, v), s(c0, t1, v), s(c1, t1, v1), s(c1, t0, v1), mat);
      }
      v = v1;
    }
    return this;
  };
  Forme.prototype.bille = function (c, r, mat) { return this.sous(tr(c[0], c[1], c[2]), (f) => f.tour([[0, -r], [r * 0.5, -r * 0.87], [r * 0.87, -r * 0.5], [r, 0], [r * 0.87, r * 0.5], [r * 0.5, r * 0.87], [0, r]], 10, mat)); };
  Forme.prototype.tore = function (R, r, seg, mat) { const p = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * 6.283185307; p.push([R + r * Math.cos(a), r * Math.sin(a)]); } return this.tour(p, seg, mat); };

  /* matières : 0 laiton poli · 1 laiton brossé · 2 tôle vernie noire · 3 noyer · 4 lentille · 5 verre rouge · 6 braise
     7 verre de la plaque · 8 acajou · 9 table · 10 creux · 11 velours · 12 laiton patiné */
  const AXE_Z = rx(Math.PI / 2); /* l'axe du tour (y) devient +z */

  function* corpsLanterne() {   // une partie à la fois (0,3 s d'un coup sur un téléphone)
    const f = new Forme();
    yield; /* le coffre */
    f.sous(tr(0, 0.155, -0.035), (g) => g.boite(0.166, 0.19, 0.226, 0.018, 2));
    yield; /* semelle et corniche */
    f.sous(tr(0, 0.064, -0.035), (g) => g.boite(0.186, 0.018, 0.246, 0.006, 0));
    f.sous(tr(0, 0.247, -0.035), (g) => g.boite(0.182, 0.014, 0.242, 0.005, 0));
    f.sous(tr(0, 0.257, -0.035), (g) => g.boite(0.14, 0.01, 0.19, 0.004, 2));
    yield; /* les deux flancs : moulure, rivets, ouïes */
    for (const s of [-1, 1]) {
      const x = s * 0.0845, cadre = [[x, 0.088, -0.135], [x, 0.228, -0.135], [x, 0.228, 0.065], [x, 0.088, 0.065], [x, 0.088, -0.135]];
      for (let i = 0; i < 4; i++) f.tube([cadre[i], cadre[i + 1]], 0.0042, 8, 0);
      for (const p of cadre.slice(0, 4)) f.bille([p[0] + s * 0.003, p[1], p[2]], 0.0062, 0);
      for (let i = 0; i < 5; i++) f.sous(tr(s * 0.0838, 0.103, 0.0 + i * 0.011), (g) => g.boite(0.003, 0.032, 0.0042, 0.0015, 10));
    }
    yield; /* le hublot : verre rouge serti, loquet */
    f.sous(chaine(tr(-0.087, 0.158, -0.05), rz(Math.PI / 2)), (g) => {
      g.tore(0.033, 0.0075, 28, 0);
      g.tour([[0.031, -0.002], [0.031, 0.003], [0.016, 0.0062], [0, 0.0072]], 28, 5);
      for (let i = 0; i < 6; i++) g.bille([Math.cos(i * 1.047) * 0.033, 0.0065, Math.sin(i * 1.047) * 0.033], 0.0035, 12);
    });
    f.tube([[-0.089, 0.158, -0.092], [-0.099, 0.158, -0.092], [-0.102, 0.146, -0.092]], 0.0036, 8, 0);
    yield; /* la porte de derrière, ses charnières */
    f.sous(tr(0, 0.152, -0.15), (g) => g.boite(0.122, 0.15, 0.008, 0.004, 2));
    for (const y of [0.11, 0.195]) f.sous(tr(-0.063, y, -0.152), (g) => g.tour([[0, -0.016], [0.0055, -0.016], [0.0055, 0.016], [0, 0.016]], 10, 0));
    f.bille([0.036, 0.155, -0.162], 0.009, 0);
    yield; /* la cheminée et sa couronne */
    f.sous(tr(0, 0.258, -0.055), (g) => {
      g.tour([[0.052, 0], [0.052, 0.008], [0.043, 0.013], [0.036, 0.016]], 32, 0);
      g.tour([[0.034, 0.012], [0.031, 0.08]], 32, 12);
      for (let i = 0; i < 14; i++) { const a = i * 0.4488; g.tube([[Math.cos(a) * 0.0322, 0.052, Math.sin(a) * 0.0322], [Math.cos(a) * 0.0312, 0.074, Math.sin(a) * 0.0312]], 0.0026, 5, 10); }
      g.tour([[0.032, 0.038], [0.0368, 0.041], [0.0368, 0.047], [0.0315, 0.05]], 32, 0);
      g.tour([[0.031, 0.077], [0.046, 0.082], [0.046, 0.088], [0.03, 0.09]], 32, 0);
      g.tour([[0.022, 0.085], [0.022, 0.11]], 20, 6);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; g.tube([[Math.cos(a) * 0.04, 0.086, Math.sin(a) * 0.04], [Math.cos(a) * 0.04, 0.114, Math.sin(a) * 0.04]], 0.0032, 6, 12); }
      g.tour([[0.012, 0.106], [0.056, 0.11], [0.056, 0.116], [0.048, 0.122], [0.032, 0.134], [0.014, 0.142], [0.008, 0.144], [0.006, 0.152]], 32, 0);
      g.bille([0, 0.159, 0], 0.0095, 0);
    });
    yield; /* l'anse de cuivre sur le dessus, derrière la cheminée */
    const anse = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; anse.push([Math.cos(a) * 0.052, 0.262 + Math.sin(a) * 0.03, -0.122]); }
    f.tube(anse, 0.0048, 8, 12);
    yield; /* la façade et la coulisse des plaques */
    f.sous(tr(0, 0.155, 0.086), (g) => g.boite(0.19, 0.2, 0.014, 0.005, 2));
    f.sous(tr(0, 0.155, 0.1315), (g) => g.boite(0.18, 0.17, 0.009, 0.004, 2));
    for (const y of [0.094, 0.216]) f.sous(tr(0, y, 0.11), (g) => g.boite(0.192, 0.012, 0.036, 0.003, 0));
    for (const x of [-0.084, 0.084]) for (const y of [0.075, 0.236]) f.bille([x, y, 0.094], 0.0055, 12);
    for (const x of [-0.095, 0.095]) f.tube([[x, 0.055, 0.094], [x, 0.255, 0.094]], 0.0035, 8, 12);
    for (const y of [0.055, 0.255]) f.tube([[-0.095, y, 0.094], [0.095, y, 0.094]], 0.0035, 8, 12);
    yield; /* le tube du condenseur puis l'objectif */
    f.sous(chaine(tr(0, 0.158, 0.135), AXE_Z), (g) => {
      g.tour([[0.072, 0], [0.072, 0.008], [0.062, 0.012]], 40, 0);
      g.tour([[0.058, 0.01], [0.058, 0.05]], 40, 2);
      g.tour([[0.058, 0.048], [0.064, 0.05], [0.064, 0.058], [0.048, 0.064]], 40, 0);
      g.tour([[0.046, 0.06], [0.046, 0.105]], 40, 0);
      g.tour([[0.046, 0.073], [0.0495, 0.075], [0.0495, 0.079], [0.046, 0.081]], 40, 12);
      g.tour([[0.046, 0.103], [0.041, 0.106], [0.041, 0.13]], 40, 1);
      g.tour([[0.041, 0.128], [0.047, 0.132], [0.05, 0.152], [0.047, 0.155], [0.041, 0.153], [0.038, 0.14]], 40, 0);
      g.tour([[0.038, 0.14], [0.026, 0.147], [0, 0.15]], 40, 4);
    });
    yield; /* la molette de mise au point, moletée */
    f.sous(chaine(tr(-0.055, 0.15, 0.215), rz(Math.PI / 2)), (g) => {
      g.tour([[0.008, -0.01], [0.008, 0.008]], 14, 12);
      g.tour([[0.008, 0.006], [0.022, 0.009], [0.022, 0.02], [0.012, 0.023], [0.006, 0.027], [0, 0.028]], 28, 0);
      for (let i = 0; i < 20; i++) { const a = i * 0.31416; g.tube([[Math.cos(a) * 0.022, 0.009, Math.sin(a) * 0.022], [Math.cos(a) * 0.022, 0.02, Math.sin(a) * 0.022]], 0.002, 5, 0); }
    });
    return f;
  }

  /* la planche de noyer, les pieds, la charnière et les vis de hausse : dépendent du tangage */
  function socleLanterne(pose) {
    const f = new Forme(), t = pose.tangage;
    f.sous(tr(0, 0.022, -0.005), (g) => g.boite(0.218, 0.026, 0.37, 0.006, 2));
    for (const x of [-0.088, 0.088]) for (const z of [-0.165, 0.155]) {
      f.sous(tr(x, 0, z), (g) => g.tour([[0.011, 0], [0.015, 0.004], [0.011, 0.01]], 14, 12));
      f.sous(tr(x, 0.0352, z), (g) => g.tour([[0.009, 0], [0.008, 0.002], [0, 0.0035]], 14, 0));
    }
    const corps = (y, z) => [PIVOT[1] + (y - PIVOT[1]) * Math.cos(t) + (z - PIVOT[2]) * Math.sin(t), PIVOT[2] + (z - PIVOT[2]) * Math.cos(t) - (y - PIVOT[1]) * Math.sin(t)];
    for (const s of [-1, 1]) {
      f.sous(tr(s * 0.082, 0.042, PIVOT[2]), (g) => g.boite(0.012, 0.022, 0.03, 0.004, 0));
      f.sous(chaine(tr(s * 0.09, PIVOT[1], PIVOT[2]), rz(Math.PI / 2)), (g) => g.tour([[0, -0.008], [0.01, -0.006], [0.01, 0.006], [0, 0.008]], 16, 0));
      /* le secteur gradué qui tient le coffre relevé */
      const arc = [], R = 0.2;
      for (let i = 0; i <= 12; i++) { const a = (i / 12) * (t + 0.05); arc.push([s * 0.097, PIVOT[1] + Math.sin(a) * R, PIVOT[2] + Math.cos(a) * R]); }
      f.tube(arc, 0.0045, 8, 0);
      const [y, z] = corps(0.058, PIVOT[2] + R);
      f.tube([[s * 0.097, y, z], [s * 0.083, y, z]], 0.0042, 8, 12);
      f.bille([s * 0.103, y, z], 0.01, 0);
      f.sous(tr(s * 0.097, 0.034, PIVOT[2] + R), (g) => g.tour([[0.012, 0], [0.012, 0.008], [0.006, 0.012]], 16, 0));
    }
    return f;
  }

  function table() {
    const f = new Forme(), z0 = TABLE_Z, z1 = 3.4, x = 2.2;
    const s = (px, pz) => [[px, 0, pz], [0, 1, 0], [px, pz]];
    f.quad(s(-x, z0), s(-x, z1), s(x, z1), s(x, z0), 9);
    f.sous(tr(0, -0.026, z0 + 0.012), (g) => g.boite(x * 2, 0.05, 0.028, 0.012, 9));
    return f;
  }

  /* une plaque : cadre d'acajou carré, verre rond serti de laiton ; debout dans le plan xy, centrée */
  const PLAQUE_C = 0.084, PLAQUE_R = 0.033;
  M.PLAQUE_C = PLAQUE_C;
  function cadrePlaque() {
    const f = new Forme(), c = PLAQUE_C / 2, b = c - PLAQUE_R - 0.001;
    for (const s of [-1, 1]) {
      f.sous(tr(0, s * (c - b / 2), 0), (g) => g.boite(PLAQUE_C, b, 0.012, 0.0025, 8));
      f.sous(tr(s * (c - b / 2), 0, 0), (g) => g.boite(b, PLAQUE_C - 2 * b + 0.002, 0.0116, 0.0025, 8));
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) f.bille([x * (c - 0.007), y * (c - 0.007), 0.0062], 0.0026, 0);
    f.sous(AXE_Z, (g) => { g.sous(tr(0, 0.0058, 0), (h) => h.tore(PLAQUE_R + 0.0012, 0.0024, 36, 0)); });
    return f;
  }
  function verrePlaque() {
    const f = new Forme(), n = 40, R = PLAQUE_R + 0.001;
    for (let i = 0; i < n; i++) {
      const s = (a, r) => [[Math.cos(a) * r, Math.sin(a) * r, 0.003], [0, 0, 1], [0.5 + (Math.cos(a) * r) / R / 2, 0.5 + (Math.sin(a) * r) / R / 2]];
      f.tri(s(0, 0), s((i / n) * 6.283185, R), s(((i + 1) / n) * 6.283185, R), 7);
    }
    return f;
  }
  /* la longue monture qui entre dans la coulisse */
  function coulisse() {
    const f = new Forme();
    f.boite(0.31, 0.098, 0.012, 0.003, 8);
    for (const s of [-1, 1]) {
      f.sous(tr(s * 0.156, 0, 0), (g) => g.boite(0.008, 0.102, 0.017, 0.002, 0));
      f.bille([s * 0.165, 0, 0], 0.0085, 0);
      f.sous(chaine(tr(s * 0.124, 0, 0.0065), AXE_Z), (g) => { g.tore(0.02, 0.0025, 24, 0); g.tour([[0.019, -0.001], [0, 0.0006]], 24, 4); });
    }
    return f;
  }
  function ratelier() {
    const f = new Forme();
    f.sous(tr(0, 0.014, 0), (g) => g.boite(0.31, 0.028, 0.076, 0.007, 3));
    for (const z of [-0.022, 0.018]) f.sous(tr(0, 0.033, z), (g) => g.boite(0.29, 0.014, 0.012, 0.004, 3));
    for (const x of [-0.149, 0.149]) f.sous(tr(x, 0.05, 0), (g) => g.boite(0.014, 0.05, 0.06, 0.005, 3));
    for (const x of [-0.149, 0.149]) f.bille([x, 0.079, 0], 0.008, 0);
    return f;
  }
  function coussin() {
    const f = new Forme();
    f.tour([[0, 0], [0.052, 0], [0.058, 0.004], [0.058, 0.01]], 28, 3);
    f.tour([[0.058, 0.01], [0.052, 0.014], [0.049, 0.01]], 28, 0);
    f.tour([[0.049, 0.01], [0.034, 0.017], [0.015, 0.018], [0, 0.0175]], 28, 11);
    return f;
  }
  /* le bras de fil de laiton qui porte le quartz devant l'objectif, dans le repère du coffre */
  function bras() {
    const f = new Forme(), c = [0, 0.158, 0.335];
    f.tube([[-0.062, 0.094, 0.13], [-0.066, 0.092, 0.27], [-0.048, 0.098, c[2] - 0.03], [-0.012, 0.128, c[2] - 0.03]], 0.0036, 8, 12);
    f.sous(chaine(tr(c[0], c[1], c[2] - 0.03), AXE_Z), (g) => { g.tore(0.026, 0.0034, 24, 0); });
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; f.tube([[Math.cos(a) * 0.026, c[1] + Math.sin(a) * 0.026, c[2] - 0.03], [Math.cos(a) * 0.022, c[1] + Math.sin(a) * 0.022, c[2] - 0.008]], 0.0022, 6, 0); }
    return f;
  }
  M.QUARTZ_LOCAL = [0, 0.158, 0.337];

  /* ═══ nuanceurs ═══ */
  const T = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';
  const BRUIT = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float b3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
  /* la pièce vue dans les métaux : fenêtre froide à gauche, poêle à droite, mur éclairé devant, une bougie derrière nous */
  const PIECE = `
uniform vec3 uRebond;
float rect(vec2 p, vec2 d, float f){ vec2 q = smoothstep(d + f, d - f, abs(p)); return q.x * q.y; }
vec3 piece(vec3 d, float r){
  float fl = .02 + r * r * 1.1;
  vec3 c = mix(vec3(.017, .010, .006), vec3(.020, .022, .034), smoothstep(-.35, .55, d.y));
  c += vec3(.045, .030, .022) * smoothstep(.45, .0, abs(d.y - .05));
  { const vec3 w = vec3(-.766, .332, .551); vec3 x = normalize(cross(vec3(0., 1., 0.), w)), y = cross(w, x); float z = dot(d, w);
    if (z > 0.) { vec2 p = vec2(dot(d, x), dot(d, y)) / max(z, .15); float m = 1. - .85 * (smoothstep(.022 + fl, .006, abs(p.x)) + smoothstep(.022 + fl, .006, abs(p.y - .04))) * step(r, .3);
      c += vec3(.55, .80, 1.45) * 2.6 * rect(p, vec2(.20, .34), fl) * clamp(m, .15, 1.) * (.75 + .35 * p.y); } }
  { const vec3 w = vec3(.921, -.043, .388); c += vec3(2.2, .72, .17) * exp((dot(d, w) - 1.) * mix(26., 4., r)); }
  { const vec3 w = vec3(.32, .71, .63); c += vec3(3.2, 1.9, .85) * exp((dot(d, w) - 1.) * mix(420., 14., r)) * mix(1., .14, r); }
  { const vec3 w = vec3(0., .2, -.98); c += uRebond * exp((dot(d, w) - 1.) * mix(9., 3., r)); }
  { const vec3 w = vec3(.55, .12, .82); vec3 x = normalize(cross(vec3(0., 1., 0.), w)); float z = dot(d, w);
    if (z > 0.) c += vec3(.30, .20, .12) * rect(vec2(dot(d, x), dot(d, cross(w, x))) / max(z, .2), vec2(.07, .5), fl * 1.5); }
  return c;
}
`;
  const VS_M = T + `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv; layout(location=3) in float aMat;
uniform mat4 uVP, uM; out vec3 vP, vN, vO; out vec2 vUv; flat out int vMat;
void main(){ vec4 p = uM * vec4(aPos, 1.); vP = p.xyz; vN = mat3(uM) * aNor; vO = aPos; vUv = aUv; vMat = int(aMat + .5); gl_Position = uVP * p; }`;
  const FS_DIST = T + `in vec3 vP; uniform vec3 uOeil; uniform float uModeOmbre; uniform mat4 uVPL; out vec4 o;
void main(){ o = vec4(uModeOmbre > .5 ? (uVPL * vec4(vP, 1.)).z * .5 + .5 : distance(vP, uOeil), 0., 0., 1.); }`;
  const FS_M = T + BRUIT + PIECE + `in vec3 vP, vN, vO; in vec2 vUv; flat in int vMat; out vec4 o;
uniform vec3 uOeil, uHublot, uCouronne, uLent; uniform sampler2D uChene, uNoyer, uLaiton, uVerre, uOmbre; uniform mat4 uVPL; uniform mat4 uSocleInv; uniform vec4 uRatelier; uniform float uAllume;
const vec3 LCLE = vec3(-.585, .672, .452);
float ombre(vec3 p){ vec4 q = uVPL * vec4(p, 1.); vec3 c = q.xyz * .5 + .5; if (any(lessThan(c, vec3(0.))) || any(greaterThan(c, vec3(1.)))) return 1.;
  float s = 0.; for (int i = 0; i < 12; i++){ float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 12.) * 7. / 1024.; s += step(c.z - .0045, texture(uOmbre, c.xy + vec2(cos(a), sin(a)) * r).r); } return s / 12.; }
float ggx(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / max(3.14159 * d * d, 1e-6); }
vec3 lampe(vec3 n, vec3 v, vec3 l, vec3 c, vec3 dif, vec3 f0, float rug){
  float nl = max(dot(n, l), 0.); if (nl <= 0.) return vec3(0.); vec3 h = normalize(l + v); float nv = max(dot(n, v), .05), nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  float a = max(rug * rug, .03), k = a * .5, g = 1. / (4. * (nl * (1. - k) + k) * (nv * (1. - k) + k));
  vec3 F = f0 + (1. - f0) * pow(clamp(1. - vh, 0., 1.), 5.);
  return c * nl * (dif / 3.14159 + min(F * ggx(nh, a) * g, vec3(8.)));
}
void main(){
  vec3 n = normalize(vN), v = normalize(uOeil - vP); if (dot(n, v) < -.12) n = -n;
  int m = vMat; vec3 alb = vec3(.5), emis = vec3(0.); float met = 0., rug = .5;
  float tache = b3(vP * 31.) * .6 + b3(vP * 97.) * .4;
  if (m == 0){ alb = vec3(.66, .47, .20); met = 1.; rug = .24 + .14 * smoothstep(.35, .8, tache); alb *= mix(1., .72, smoothstep(.55, .85, b3(vP * 17. + 3.))); }
  else if (m == 1){ vec3 t = texture(uLaiton, vUv * 4.6).rgb; float g = dot(t, vec3(.33)); alb = vec3(.80, .56, .235) * (.62 + .85 * g); met = 1.; rug = .27 + .2 * (g - .45) + .1 * smoothstep(.4, .8, tache);
    alb *= mix(1., .66, smoothstep(.52, .86, b3(vP * 14. + 9.))); }
  else if (m == 2){ alb = vec3(.022, .021, .020) * (.55 + .9 * tache); float usure = smoothstep(.8, .95, b3(vP * 150.)) * smoothstep(.45, .7, b3(vP * 23.)); alb = mix(alb, vec3(.30, .21, .09), usure); met = .3 + .6 * usure; rug = .36 + .2 * tache; }
  else if (m == 3){ vec3 t = texture(uNoyer, vUv.yx * vec2(2.3, 1.7) + .13).rgb; alb = pow(t, vec3(2.2)) * .85; rug = .24; }
  else if (m == 4){ alb = vec3(.012, .018, .03); rug = .04; }
  else if (m == 5){ float r = length(vP - uHublot); float fl = b3(vec3(vP.y * 90., vP.z * 90., 3.)); emis = vec3(1., .24, .03) * (.8 * exp(-r * r * 2600.) + .12) * (.82 + .36 * fl) * uAllume; alb = vec3(.08, .004, .002); rug = .06; }
  else if (m == 6){ emis = vec3(1., .42, .09) * 3.4 * uAllume * (.75 + .5 * b3(vP * 120.)); alb = vec3(0.); }
  else if (m == 7){ vec4 t = texture(uVerre, vUv); emis = t.rgb * vec3(.55, .5, .46); alb = vec3(.012); rug = .03; }
  else if (m == 8){ vec3 t = texture(uNoyer, vUv * vec2(5., 7.) + .41).rgb; alb = pow(t, vec3(2.2)) * vec3(1.15, .9, .75); rug = .28; }
  else if (m == 9){ vec3 t = texture(uChene, vP.xz * vec2(.62, .74) + vec2(.13, .31)).rgb; alb = pow(t, vec3(2.2)) * vec3(.66, .43, .27) * (.85 + .3 * b3(vP * 2.3)); rug = .48 + .2 * smoothstep(.4, .75, b3(vP * 6.)); }
  else if (m == 10){ alb = vec3(.002); rug = .9; }
  else if (m == 11){ alb = vec3(.010, .018, .055) * (.7 + .6 * b3(vP * 600.)); rug = .85; }
  else { alb = vec3(.55, .37, .155) * (.6 + .7 * tache); met = 1.; rug = .36; }
  vec3 f0 = mix(vec3(.04), alb, met), dif = alb * (1. - met);
  float ao = 1.;
  if (m == 9){
    vec2 q = (uSocleInv * vec4(vP, 1.)).xz - vec2(0., -.005);
    vec2 d = max(abs(q) - vec2(.10, .175), 0.); ao *= mix(.22, 1., smoothstep(0., .14, length(d)));
    vec2 r = vP.xz - uRatelier.xy; r = vec2(r.x * uRatelier.z - r.y * uRatelier.w, r.x * uRatelier.w + r.y * uRatelier.z);
    ao *= mix(.3, 1., smoothstep(0., .07, length(max(abs(r) - vec2(.2, .045), 0.))));
  } else ao = mix(.5, 1., smoothstep(0., .14, vP.y)) * mix(.75, 1., clamp(n.y * .5 + .75, 0., 1.));
  float om = ombre(vP + n * .002);
  vec3 c = vec3(0.);
  /* lumières : la fenêtre (avec son ombre), le poêle, ce que la lanterne laisse échapper */
  c += lampe(n, v, LCLE, vec3(.20, .30, .52) * 1.35 * om, dif, f0, rug);
  { vec3 d = vec3(1.3, .45, 1.9) - vP; float r2 = dot(d, d); c += lampe(n, v, d / sqrt(r2), vec3(1.9, .80, .27) / (1. + r2 * .9) * mix(.55, 1., om), dif, f0, rug); }
  { vec3 d = vec3(.55, 1.5, 2.4) - vP; float r2 = dot(d, d); c += lampe(n, v, d / sqrt(r2), vec3(1.5, 1.05, .62) / (1. + r2 * .55), dif, f0, rug); }
  { vec3 d = uHublot - vP; float r2 = dot(d, d) + 1e-4; c += lampe(n, v, d / sqrt(r2), vec3(1., .38, .09) * .050 * uAllume / (r2 + .012), dif, f0, rug) * ((m == 5) ? 0. : 1.); }
  { vec3 d = uCouronne - vP; float r2 = dot(d, d) + 1e-4; c += lampe(n, v, d / sqrt(r2), vec3(1., .5, .14) * .016 * uAllume / (r2 + .008), dif, f0, rug); }
  { vec3 d = uLent - vP; float r2 = dot(d, d) + 1e-4; c += lampe(n, v, d / sqrt(r2), vec3(1., .80, .55) * .022 * uAllume / (r2 + .03), dif, f0, rug); }
  /* reflets de la pièce */
  vec3 rr = reflect(-v, n); float nv = max(dot(n, v), 0.);
  vec3 Fe = f0 + (max(vec3(1. - rug), f0) - f0) * pow(clamp(1. - nv, 0., 1.), 5.);
  float oc = ao * mix(.6, 1., om) * (rr.y < -.05 && vP.y < .09 && m != 9 ? .45 : 1.);
  c += piece(rr, rug) * Fe * oc * (m == 9 ? .22 : m == 11 || m == 10 ? .05 : 1.);
  c += dif * piece(n, 1.) * .9 * ao;
  if (m == 4) c += vec3(1., .72, .42) * pow(clamp(1. - nv, 0., 1.), 2.) * .5 * uAllume + vec3(.10, .06, .2) * smoothstep(.2, .9, nv);
  if (m == 7){ c += piece(rr, .03) * .25; }
  o = vec4(max(c * mix(1., ao, m == 9 ? .85 : .55) + emis, 0.), 1.);
}`;

  /* la plaque : de la carte (épaisseur, orientation, âge) à la couleur que le verre laisse passer */
  const FS_VERRE = T + BRUIT + `in vec2 vUv; out vec4 o; uniform sampler2D uC; uniform float uType, uAge, uTexel, uGain;
float ep(vec2 q){ vec3 c = textureLod(uC, q, 0.).rgb; return c.r * step(c.b, uAge + .002); }
void main(){
  vec2 q = vec2(vUv.x, 1. - vUv.y); float t = uTexel;
  vec3 c = textureLod(uC, q, 0.).rgb; float h = c.r * step(c.b, uAge + .002);
  float e = ep(q + vec2(t, 0.)), w = ep(q - vec2(t, 0.)), n = ep(q + vec2(0., t)), s = ep(q - vec2(0., t));
  /* le verre : bleu nuit peint, poussières, une rayure, deux bulles */
  vec2 p = vUv * 2. - 1.;
  float g = b3(vec3(vUv * 7., 1.)) * .6 + b3(vec3(vUv * 29., 2.)) * .4;
  vec3 fond = vec3(.016, .042, .120) * (.72 + .6 * g);
  fond += vec3(.05, .08, .15) * step(.986, b3(vec3(vUv * 260., 4.))) * b3(vec3(vUv * 90., 8.));
  fond += vec3(.04, .06, .10) * smoothstep(.0022, .0, abs(p.y - .31 * p.x - .46 - .02 * sin(p.x * 9.))) * smoothstep(.7, .1, abs(p.x - .2));
  for (int i = 0; i < 3; i++){ vec2 b = vec2(.62, -.34); float r = .016; if (i == 1){ b = vec2(-.55, .6); r = .010; } if (i == 2){ b = vec2(-.71, -.28); r = .007; }
    float d = length(p - b) / r; fond += vec3(.10, .15, .25) * smoothstep(1.3, .9, d) * smoothstep(.4, .9, d); }
  float dedans = smoothstep(.02, .16, h);
  vec3 col;
  if (uType < .5){
    float grad = length(vec2(e - w, n - s));
    float loin = (ep(q + vec2(3. * t, 1. * t)) + ep(q + vec2(-1. * t, 3. * t)) + ep(q + vec2(-3. * t, -1. * t)) + ep(q + vec2(1. * t, -3. * t))) * .25;
    float crete = smoothstep(.004, .085, h - loin) * dedans, creux = smoothstep(.006, .09, loin - h) * dedans;
    float bord = smoothstep(.07, .46, grad);
    float anneau = .86 + .14 * sin(c.b * 46. + b3(vec3(vUv * 40., 3.)) * 1.4);
    vec3 glace = vec3(.30, .60, 1.0) * dedans * (.30 + .80 * h * h) * anneau;
    glace += vec3(.66, .88, 1.) * bord * .80 + vec3(1.0, .98, .95) * crete * 1.35;
    col = fond * (1. - .45 * dedans) + glace * (1. - .25 * creux);
  } else {
    float face = floor(c.g * 15. + .5);
    float k = fract(sin(face * 37.13) * 4375.85);
    float a1 = textureLod(uC, q + vec2(t, 0.), 0.).g, a2 = textureLod(uC, q - vec2(t, 0.), 0.).g, a3 = textureLod(uC, q + vec2(0., t), 0.).g, a4 = textureLod(uC, q - vec2(0., t), 0.).g;
    float arete = smoothstep(.01, .05, abs(a1 - a2) + abs(a3 - a4)) * dedans;
    float voile = smoothstep(.45, .95, b3(vec3(vUv * vec2(46., 22.), 5.)) * .6 + b3(vec3(vUv * 120., 6.)) * .4);
    float stries = .84 + .16 * sin(c.b * 260. + k * 9.) * step(face, 6.5);
    vec3 verre = mix(vec3(.45, .20, .85), vec3(.82, .66, 1.0), k) * (.16 + .80 * k * k) * stries * (.55 + .45 * h);
    verre += vec3(.55, .60, .70) * voile * (1. - smoothstep(.05, .55, c.b)) * .55;
    vec3 liser = vec3(smoothstep(.02, .3, abs(ep(q + vec2(2.5 * t, 0.)) - w)), smoothstep(.02, .3, abs(e - w)), smoothstep(.02, .3, abs(e - ep(q - vec2(2.5 * t, 0.)))));
    col = mix(fond, verre, dedans) + vec3(.95, .97, 1.) * arete * .8 + liser * .42;
  }
  o = vec4(mix(fond, col, mix(1., uGain, dedans)), dedans);
}`;

  /* l'optique : la plaque dans son cercle, le condenseur, la mise au point (disque), le quartz (images par faces) */
  const FS_OPT = T + `in vec2 vUv; out vec4 o; uniform sampler2D uA, uB; uniform float uFlou, uRot, uGlisse; uniform int uN, uPrises; uniform vec3 uF[8]; uniform vec3 uDisp; uniform float uQ, uDom;
vec3 vue(sampler2D s, vec2 q, float dx, float lod){
  vec2 p = q - vec2(dx, 0.); float r = length(p);
  float m = smoothstep(.985, .955, r); if (m <= 0.) return vec3(0.);
  float c = cos(uRot), sn = sin(uRot); vec2 t = vec2(c * p.x + sn * p.y, -sn * p.x + c * p.y);
  /* le condenseur n'éclaire pas tout à fait également */
  float lum = 1.12 - .46 * r * r + .06 * exp(-dot(p - vec2(-.12, -.1), p - vec2(-.12, -.1)) * 3.);
  return textureLod(s, t * .5 + .5, lod).rgb * m * lum;
}
vec3 prise(vec2 q, float lod){
  vec3 c = vue(uA, q, uGlisse, lod);
  if (abs(uGlisse) > .001) c += vue(uB, q, uGlisse - sign(uGlisse) * 2.12, lod);
  return c;
}
void main(){
  vec2 q = (vUv * 2. - 1.) * uDom;
  float cible = uDom / 768.;
  int n = uFlou < cible * 1.4 ? 1 : uPrises;
  float lod = log2(max(1., (n == 1 ? max(uFlou, cible * .6) : uFlou * 2.2 / sqrt(float(n))) * 512.));
  vec3 s = vec3(0.);
  int nf = max(uN, 1);
  for (int f = 0; f < nf; f++){
    vec2 d = uN > 0 ? uF[f].xy : vec2(0.); float w = uN > 0 ? uF[f].z : 1.;
    for (int k = 0; k < 3; k++){
      if (uN == 0 && k != 1) continue;
      float disp = k == 0 ? uDisp.x : k == 1 ? uDisp.y : uDisp.z;
      /* à travers la pointe, chaque face donne sa propre image, plus petite, écartée des autres */
      vec2 base = (q - d * disp * uQ) / mix(1., .50, uQ);
      vec3 a = vec3(0.);
      for (int i = 0; i < n; i++){
        float r = n == 1 ? 0. : sqrt((float(i) + .5) / float(n)) * uFlou, t = float(i) * 2.39996;
        vec2 p = base + vec2(cos(t), sin(t)) * r / mix(1., .50, uQ);
        if (uN == 0){
          /* aberration chromatique d'un objectif simple : le rouge et le bleu ne grandissent pas pareil */
          vec3 c = prise(p, lod); c.r = prise(p * .9962, lod).r; c.b = prise(p * 1.0045, lod).b; a += c;
        } else a += prise(p, lod);
      }
      a /= float(n);
      if (uN == 0) s += a * w; else if (k == 0) s.r += a.r * w; else if (k == 1) s.g += a.g * w; else s.b += a.b * w;
    }
  }
  if (uN > 0) s *= mix(1., 1.35, uQ);
  o = vec4(max(s, 0.), 1.);
}`;

  /* la planche du mur : albédo débarrassé de l'éclairage de la photo, hauteur (joints et fentes creux), normale */
  const FS_CUIRE = T + `in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform sampler2D uI; uniform vec2 uPx;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
float hauteur(vec2 q){
  float l = lum(textureLod(uI, q, 1.).rgb), l2 = lum(textureLod(uI, q, 3.).rgb), l0 = lum(textureLod(uI, q, 0.).rgb);
  return clamp(.20 * smoothstep(.015, .14, l) + .62 * smoothstep(.035, .17, l2) + .9 * (l0 - l) + .5 * (l - l2), 0., 1.);
}
void main(){
  vec2 q = vec2(vUv.x, 1. - vUv.y);
  vec3 c = textureLod(uI, q, 0.).rgb;
  float grand = lum(textureLod(uI, q, 7.5).rgb);
  vec3 a = c * pow(.155 / max(grand, .04), .72);
  float h = hauteur(q);
  float hx = hauteur(q + vec2(uPx.x * 1.6, 0.)) - hauteur(q - vec2(uPx.x * 1.6, 0.)), hy = hauteur(q + vec2(0., uPx.y * 1.6)) - hauteur(q - vec2(0., uPx.y * 1.6));
  o0 = vec4(a, h);
  o1 = vec4(vec3(clamp(-hx * 1.7, -1.5, 1.5), clamp(hy * 1.7, -1.5, 1.5), 1.) * .25 + .5, 1.);
}`;

  const FS_MUR = T + `in vec2 vUv; layout(location=0) out vec4 oA; layout(location=1) out vec4 oP;
uniform sampler2D uAlb, uNor, uProj; uniform mat4 uInv; uniform vec3 uOeil, uL; uniform vec2 uC; uniform float uRr, uD0;
uniform vec3 uLampe; uniform float uDom;
const vec4 MUR = vec4(-1.69, 3.38, 1.76, 1.9);
const vec3 POU = vec3(1.455, 1.76, .12);
vec2 carte(vec2 xy){ return vec2((xy.x - MUR.x) / MUR.y, (xy.y - (MUR.z - MUR.w)) / MUR.w); }
float haut(vec2 uv){ return texture(uAlb, uv).a; }
void main(){
  vec4 f = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(f.xyz / f.w - uOeil);
  vec3 P, N = vec3(0., 0., 1.), Tg = vec3(1., 0., 0.), Bt = vec3(0., 1., 0.); vec2 uv; float ombreP = 1., plafond = 0., ao = 1.;
  float rz = min(rd.z, -1e-3);
  float tw = -uOeil.z / rz; P = uOeil + rd * tw;
  float tf = (POU.z - uOeil.z) / rz; vec3 pf = uOeil + rd * tf;
  bool poutre = false;
  if (pf.y >= POU.x && pf.y <= POU.y){ P = pf; poutre = true; uv = carte(vec2(P.x, 1.515 + (P.y - POU.x) * .8)); }
  else {
    float tb = rd.y > 1e-4 ? (POU.x - uOeil.y) / rd.y : -1.;
    vec3 pb = uOeil + rd * tb;
    if (tb > 0. && pb.z >= 0. && pb.z <= POU.z){ /* le dessous de la poutre */
      P = pb; N = vec3(0., -1., 0.); Bt = vec3(0., 0., 1.); poutre = true; uv = carte(vec2(P.x, POU.x + .02 + P.z * .9)); ao = .55 + .45 * P.z / POU.z; }
    else {
      uv = carte(P.xy);
      for (int i = 0; i < 2; i++){ float h = (haut(uv) - 1.) * .016; vec3 q = uOeil + rd * ((h - uOeil.z) / rz); uv = carte(q.xy); P = q; }
      if (P.y > POU.y){ plafond = smoothstep(POU.y, POU.y + .12, P.y); }
      /* l'ombre douce de la poutre sur le mur, sous elle */
      ao = mix(.42, 1., smoothstep(0., .09, POU.x - P.y));
    }
  }
  vec4 al = texture(uAlb, uv); vec3 alb = pow(max(al.rgb, 0.), vec3(2.2));
  vec3 nm = texture(uNor, uv).xyz * 4. - 2.; vec3 n = normalize(Tg * nm.x + Bt * nm.y + N * max(nm.z, .2));
  float creux = mix(.25, 1., smoothstep(.1, .75, al.a));
  vec3 v = -rd;
  /* la pièce : la fenêtre froide, rasante, par la gauche ; le poêle en bas à droite */
  vec3 lf = normalize(vec3(-.82, .42, .39));
  vec3 lum = vec3(.24, .33, .56) * 1.0 * max(dot(n, lf), 0.) * smoothstep(1.7, -1.6, P.x) * (.75 + .5 * smoothstep(.6, 1.8, P.y));
  { vec3 d = vec3(1.55, -.05, .55) - P; float r2 = dot(d, d); lum += vec3(1., .42, .12) * 1.15 * max(dot(n, d / sqrt(r2)), 0.) / (.45 + r2 * 1.4); }
  lum += vec3(.050, .043, .052) * (.6 + .4 * n.y);
  vec3 amb = alb * lum * creux * ao * (1. - .78 * plafond);
  /* la lanterne */
  vec3 d = P - uL; vec3 lp = vec3(0.);
  if (uL.z - P.z > .05){
    /* objectif décentré : l'image reste d'aplomb sur le mur, et se déforme sur ce qui dépasse */
    vec2 q = (uL.xy + d.xy * (uL.z / (uL.z - P.z)) - uC) / uRr;
    float dist = length(d); vec3 l = -d / dist; float s = dist;
    vec3 img = textureLod(uProj, q / (2. * uDom) + .5, 0.).rgb;
    float rq = length(q);
    /* lumière égarée dans l'objectif : un halo tout autour du disque */
    vec3 egare = vec3(.035, .026, .018) * exp(-max(rq - .97, 0.) * 3.4) * smoothstep(.9, 1.05, rq) + vec3(.0012, .0009, .0008) * exp(-rq * .45);
    /* ombres portées des joints et des fentes, le long du rayon de la lanterne */
    if (!poutre && (rq < 2.2)){
      vec2 pas = carte(P.xy + l.xy / max(l.z, .25) * .0045) - carte(P.xy);
      float h0 = al.a;
      for (int i = 1; i <= 4; i++){ float h = haut(uv + pas * float(i)); ombreP = min(ombreP, 1. - clamp((h - h0 - float(i) * .075) * 3.2, 0., .85)); }
    }
    float incid = max(dot(n, l), 0.);
    float i2 = uD0 * uD0 / (s * s);
      /* de la lumière posée sur le bois : elle prend sa couleur et son veinage, le relief ne la module qu'à peine */
      vec3 h = normalize(l + v); float sp = pow(max(dot(n, h), 0.), 26.) * .05 * (.4 + al.a);
      float fil = pow(max(dot(alb, vec3(.3, .55, .15)), .002) / .028, .35);
      vec3 albP = alb * 2.6 + vec3(.085, .072, .058) * fil;
      float relief = mix(1., clamp(incid / max(l.z, .3), 0., 1.3), .3);
      lp = (img * 1.25 + egare) * uLampe * i2 * (albP * relief + sp) * mix(1., ombreP, .45) * mix(.55, 1., creux) * (1. - .85 * plafond);
    }
  oA = vec4(amb, 1.); oP = vec4(lp, 1.);
}`;

  const FS_FAISCEAU = T + BRUIT + `in vec2 vUv; out vec4 o; uniform sampler2D uProj, uProf; uniform mat4 uInv; uniform vec3 uOeil, uL; uniform vec2 uC; uniform float uRr, uD0, uT;
uniform vec3 uLampe; uniform float uDom;
void main(){
  vec4 f = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(f.xyz / f.w - uOeil);
  /* le cône oblique : de la lentille au disque du mur */
  float R2 = uRr * uRr * 1.08, w0 = uL.z - uOeil.z; vec2 e0 = (uL.xy - uC) * w0 + (uOeil.xy - uL.xy) * uL.z, e1 = -(uL.xy - uC) * rd.z + rd.xy * uL.z;
  float A = dot(e1, e1) - R2 * rd.z * rd.z, B = 2. * (dot(e0, e1) + R2 * w0 * rd.z), C = dot(e0, e0) - R2 * w0 * w0;
  float disc = B * B - 4. * A * C; if (disc <= 0. || abs(A) < 1e-7) { o = vec4(0.); return; }
  float q = sqrt(disc), r1 = (-B - q) / (2. * A), r2 = (-B + q) / (2. * A); float a = min(r1, r2), b = max(r1, r2);
  float t0 = a, t1 = b;
  if (A < 0.){ if (w0 - b * rd.z > 0.){ t0 = b; t1 = b + 4.; } else { t0 = 0.; t1 = a; } }
  float tmur = rd.z < -1e-3 ? -uOeil.z / rd.z : 8.;
  /* rien derrière la lentille */
  if (rd.z < -1e-4) t0 = max(t0, (uOeil.z - uL.z + .012) / -rd.z); else if (w0 < 0.) { o = vec4(0.); return; }
  t0 = max(t0, 0.); t1 = min(t1, tmur);
  float pr = texture(uProf, vUv).r; if (pr > 0.) t1 = min(t1, pr);
  if (t1 <= t0) { o = vec4(0.); return; }
  const int N = 26; float dt = (t1 - t0) / float(N);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec3 S = vec3(0.);
  for (int i = 0; i < N; i++){
    vec3 X = uOeil + rd * (t0 + (float(i) + j) * dt);
    vec3 d = X - uL; float w_ = uL.z - X.z; if (w_ < .012) continue;
    vec2 p = (uL.xy + d.xy * (uL.z / w_) - uC) / uRr;
    float r = length(p), s = max(length(d), .02);
    vec3 img = textureLod(uProj, p / (2. * uDom) + .5, 4.2).rgb;
    vec3 w = X * 6.5 + vec3(uT * .03, -uT * .055, uT * .02);
    float fum = b3(w + b3(w * 1.7) * 1.3) * .65 + b3(w * 3.1 - vec3(0., uT * .09, 0.)) * .35;
    float bord = smoothstep(1.3, .3, r);
    float inten = min(uD0 * uD0 / (s * s), 11.);
    S += (img + vec3(.020, .016, .012)) * bord * inten * (.24 + .42 * fum * fum) * dt;
  }
  o = vec4(S * uLampe * .037, 1.);
}`;

  const FS_COMP = T + `in vec2 vUv; out vec4 o; uniform sampler2D uA, uP, uD, uF; uniform float uFl;
void main(){
  vec3 c = texture(uA, vUv).rgb + texture(uP, vUv).rgb * uFl;
  vec4 d = texture(uD, vUv); c = c * (1. - d.a) + d.rgb * (.97 + .03 * uFl);
  c += texture(uF, vUv).rgb * uFl;
  o = vec4(c, 1.);
}`;
  const FS_COPIE = T + `in vec2 vUv; out vec4 o; uniform sampler2D uS; void main(){ o = texture(uS, vUv); }`;

  const VS_POUSS = T + `layout(location=0) in vec4 iP; layout(location=1) in vec2 iS; uniform mat4 uVP; uniform vec3 uOeil, uL; uniform vec2 uC; uniform float uRr, uD0, uT, uPxM, uNet; uniform vec2 uTaille; uniform sampler2D uProj; uniform vec3 uLampe; uniform float uDom;
out vec2 q; out vec3 col; out float vD, vDur;
void main(){
  vec3 X = iP.xyz; vec3 d = X - uL; float s = max(length(d), .02);
  vec2 p = (uL.xy + d.xy * (uL.z / max(uL.z - X.z, .01)) - uC) / uRr; float r = length(p);
  vec3 img = textureLod(uProj, p / (2. * uDom) + .5, 1.5).rgb;
  float eclat = pow(.5 + .5 * sin(uT * (1.3 + 2.6 * iS.x) + iS.y * 40.), 6.);
  col = (img + vec3(.035, .028, .02)) * uLampe * min(uD0 * uD0 / (s * s), 12.) * smoothstep(1.12, .85, r) * (.035 + .34 * eclat) * iP.w;
  vec4 c = uVP * vec4(X, 1.); float dist = distance(X, uOeil);
  float taille = (.0014 + .0026 * iS.x * iS.x) * uPxM / dist;
  float coc = abs(dist - uNet) / dist * .0075 * uPxM / dist;
  float px = max(1.6, taille + coc);
  col *= clamp(taille * taille * 2.6 / (px * px), .0, 1.6);
  vDur = clamp(taille / px, 0., 1.);
  q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vD = dist;
  gl_Position = c + vec4(q * px * c.w / uTaille, 0., 0.);
}`;
  const FS_POUSS = T + `in vec2 q; in vec3 col; in float vD, vDur; out vec4 o; uniform sampler2D uProf; uniform vec2 uTaille;
void main(){
  float pr = texture(uProf, gl_FragCoord.xy / uTaille).r; if (pr > 0. && pr < vD) discard;
  float r = length(q); float a = smoothstep(1., vDur * .7, r); o = vec4(col * a, 0.);
}`;
  const VS_LUEUR = T + `uniform mat4 uVP; uniform vec3 uC; uniform float uRayon, uPxM, uDist; uniform vec2 uTaille; out vec2 q;
void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec4 c = uVP * vec4(uC, 1.); gl_Position = c + vec4(q * uRayon * uPxM / uDist * c.w * 2. / uTaille, 0., 0.); }`;
  const FS_LUEUR = T + `in vec2 q; out vec4 o; uniform vec3 uCoul;
void main(){ float r = length(q); float g = (exp(-r * r * 14.) * .7 + exp(-r * 4.5) * .3) * smoothstep(1., .55, r); o = vec4(uCoul * g, 0.); }`;

  /* le quartz tenu dans le faisceau : la matière des pierres (cr-quartz-matiere.js), vraies faces et trajet du rayon */
  const VS_Q = T + `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aFace;
uniform mat4 uVP, uM; out vec3 vP, vL, vN; flat out int vF;
void main(){ vec4 p = uM * vec4(aPos, 1.); vP = p.xyz; vL = aPos; vN = aNor; vF = int(aFace + .5); gl_Position = uVP * p; }`;
  const FS_Q = (G) => T + PIECE + `in vec3 vP, vL, vN; flat in int vF; out vec4 o; uniform sampler2D uFond, uProf; uniform vec2 uTaille; uniform vec3 uOeil, uAx, uCam0, uCam1; uniform float uAllume, uPose; uniform mat4 uM;
vec2 gSc; vec3 gRd;
vec3 quartzDehors(vec3 p, vec3 d){
  vec3 w = normalize(mat3(uM) * d), e = w - gRd;
  vec3 piecee = piece(w, .03) * 3.2 + vec3(.05, .062, .085) * (.6 + .8 * max(w.y, 0.)) + vec3(.10, .055, .028) * max(-w.y, 0.);
  vec3 derriere = texture(uFond, clamp(gSc + vec2(dot(e, uCam0), dot(e, uCam1)) * .07, vec2(.002), vec2(.998))).rgb * 1.25;
  vec3 c = mix(piecee, derriere + piecee * .25, smoothstep(.1, .85, dot(w, gRd)));
  return c + vec3(1., .80, .55) * uAllume * uPose * pow(max(dot(w, uAx), 0.), 3.) * .45;
}
` + G + `
void main(){
  gSc = gl_FragCoord.xy / uTaille; float pr = texture(uProf, gSc).r, dist = distance(vP, uOeil); if (pr > 0. && pr < dist - .002) discard;
  gRd = normalize(vP - uOeil);
  mat3 R = mat3(uM); vec3 d = normalize(transpose(R) * gRd), n = normalize(vN);
  if (dot(n, d) >= 0.) discard;
  vec3 c = quartzPointe(vL, d, n, vF);
  c += vec3(1., .80, .55) * uAllume * uPose * .035;
  /* posé : la fenêtre froide s'accroche au pied laiteux et aux arêtes */
  c += vec3(.08, .11, .17) * (1. - uPose) * (smoothstep(.01, -.035, vL.z) * .7 + pow(clamp(1. + dot(n, d), 0., 1.), 2.));
  o = vec4(max(c, 0.), 1.);
}`;

  /* ═══ le moteur ═══ */
  M.creer = function (canvas) {
    const C = CR.noyau.differer(window.VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'lanterne', perdu() { R.pret = false; }, restaure() { R.jamais = false; construire(); R.surRetour && R.surRetour(); } }));
    if (!C) return null;
    const gl = C.gl;
    let P = {}, maillages = {}, TIR = null, W = 0, H = 0, K = {}, tx = {}, instances = null;
    const images = {};
    const NP = 620, poussiere = new Float32Array(NP * 6), etatP = new Float32Array(NP * 6);
    { const a = CR.noyau.alea(99); for (let i = 0; i < NP; i++) { etatP[i * 6] = Math.pow(a(), 0.8); etatP[i * 6 + 1] = Math.sqrt(a()) * 1.08; etatP[i * 6 + 2] = a() * 6.283; etatP[i * 6 + 3] = a(); etatP[i * 6 + 4] = a(); etatP[i * 6 + 5] = a() - 0.5; } }

    const R = { C, gl, dom: 1.1, compteurs: { optique: 0, decor: 0, mur: 0 }, pret: false, decorSale: true, murSale: true, optiqueSale: true, plaques: {} };

    function maillage(forme) {
      const v = new Float32Array(forme.v), vao = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 1, 8]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o * 4); });
      gl.bindVertexArray(null);
      return { vao, b, n: v.length / 9 };
    }
    const jeter = (m) => { if (m) { gl.deleteBuffer(m.b); gl.deleteVertexArray(m.vao); } };

    const Q = CR.quartzMatiere({ graine: 3, longueur: 0.077, largeur: 0.021, base: 0.036, matiere: 'roche', lait: 0.5 });
    const SOURCES = [[VS_M, FS_M, 'décor'], [VS_M, FS_DIST, 'distance'], [VS_Q, FS_Q(Q.GLSL), 'quartz'], [null, FS_VERRE, 'plaque'], [null, FS_OPT, 'optique'], [null, FS_CUIRE, 'planches'],
      [null, FS_MUR, 'mur'], [null, FS_FAISCEAU, 'faisceau'], [null, FS_COMP, 'composition'], [null, FS_COPIE, 'copie'], [VS_POUSS, FS_POUSS, 'poussières'], [VS_LUEUR, FS_LUEUR, 'lueur']];

    function mailleQuartz() {
      const v = Q.sommets, vao = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 3], [2, 1, 6]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o * 4); });
      gl.bindVertexArray(null);
      return { vao, b, n: Q.n };
    }
    const construire = () => { const g = construirePeuAPeu(); while (!g.next().done); };
    function* construirePeuAPeu() {
      const noms = ['decor', 'dist', 'quartz', 'verre', 'optique', 'cuire', 'mur', 'faisceau', 'comp', 'copie', 'pouss', 'lueur'];
      P = {}; SOURCES.forEach((x, i) => { P[noms[i]] = C.programme(x[0], x[1], x[2]); });
      for (const k in P) if (!P[k]) throw new Error('lanterne : nuanceur ' + k);
      const corps = yield* corpsLanterne(); yield;
      maillages = { corps: maillage(corps), socle: null }; yield;
      for (const [k, f] of [['table', table], ['cadre', cadrePlaque], ['verre', verrePlaque], ['coulisse', coulisse], ['ratelier', ratelier], ['coussin', coussin], ['bras', bras]]) { maillages[k] = maillage(f()); yield; }
      maillages.quartz = mailleQuartz(); yield;
      { const e = CR.noyau.ecart; CR.noyau.ecart = !!R.jamais; TIR = window.TIRAGE.creer(C, { niveaux: 5 }); CR.noyau.ecart = e; }   // la première fois, ses programmes se compilent à l'écart
      yield;
      instances = C.instances(6, [4, 2], NP);
      tx.ombre = C.cible(1024, 1024, { format: 'rgba16f', profondeur: true, filtre: 'proche' });
      tx.proj = C.cible(768, 768, { format: 'rgba16f', mip: true });
      tx.verre = C.cible(1024, 1024, { format: 'rgba16f', mip: true });
      tx.verre2 = C.cible(1024, 1024, { format: 'rgba16f', mip: true });
      tx.noir = C.texture(1, 1, { donnees: new Uint8Array([0, 0, 0, 255]) }); yield;
      /* prêt seulement une fois les images et les plaques lues, celles arrivées en route comprises : une image peut passer entre deux */
      for (const id in R.plaques) R.plaques[id] = { source: R.plaques[id].source };   // après une perte de contexte, tout est à refaire
      const faites = new Map(), reste = () => { for (const k in images) if (faites.get(k) !== images[k]) return ['i', k]; for (const id in R.plaques) if (!R.plaques[id].carte) return ['p', id]; return null; };
      for (let x; (x = reste());) { if (x[0] === 'i') { faites.set(x[1], images[x[1]]); chargerImage(x[1], images[x[1]], true); } else preparerPlaque(x[1], R.plaques[x[1]].source, true); yield; }
      R.pret = true; R.decorSale = R.murSale = R.optiqueSale = true;
      if (W) { const w = W, h = H; W = H = 0; K = {}; taille(w, h); }
    }

    /* ── images : le noyer, le laiton, les planches ── */
    function chargerImage(nom, source, force) {
      images[nom] = source;
      if (!R.pret && !force) return;
      if (nom === 'mur') cuireMur(source);
      else { if (tx[nom]) C.liberer(tx[nom]); tx[nom] = C.texture(0, 0, { source, mip: true, repete: true, aniso: true }); }
      R.decorSale = R.murSale = true;
    }
    function cuireMur(source) {
      const src = C.texture(0, 0, { source, mip: true, miroir: true });
      const w = Math.min(2048, src.w), h = Math.round((w * src.h) / src.w);
      for (const k of ['alb', 'nor']) { if (tx[k]) C.liberer(tx[k]); tx[k] = C.texture(w, h, { format: 'rgba8', miroir: true, mip: true, aniso: true }); }
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx.alb.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tx.nor.t, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      C.utiliser(P.cuire, { uI: src, uPx: [1 / w, 1 / h] }); C.plein();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
      for (const k of ['alb', 'nor']) { gl.bindTexture(gl.TEXTURE_2D, tx[k].t); gl.generateMipmap(gl.TEXTURE_2D); }
      C.liberer(src);
    }
    R.image = (nom, source) => chargerImage(nom, source);

    /* ── plaques : la carte, puis la vignette qui sert au râtelier ── */
    function preparerPlaque(id, source, force) {
      if (!R.pret && !force) { R.plaques[id] = { source }; return; }
      const c = CR.noyau.plaqueLire(source);
      const carte = C.texture(c.l, c.h, { format: 'rgba8', donnees: rgba(c) });
      const vignette = C.cible(256, 256, { format: 'rgba16f', mip: true });
      R.plaques[id] = { source, carte, vignette, type: source.type === 'quartz' ? 1 : 0, gain: source.type === 'givre' ? 0.42 : 0.86 };
      transmettre(R.plaques[id], vignette, 1);
      R.decorSale = true;
    }
    function rgba(c) { const o = new Uint8Array(c.l * c.h * 4); for (let i = 0; i < c.l * c.h; i++) { o[i * 4] = c.rvb[i * 3]; o[i * 4 + 1] = c.rvb[i * 3 + 1]; o[i * 4 + 2] = c.rvb[i * 3 + 2]; o[i * 4 + 3] = 255; } return o; }
    function transmettre(p, cible, age) {
      C.passe(P.verre, cible, { uC: p.carte, uType: p.type, uGain: p.gain, uAge: age, uTexel: 1 / Math.max(64, p.carte.w) });
      gl.bindTexture(gl.TEXTURE_2D, cible.t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    R.plaque = function (id, source) { if (!R.plaques[id] || R.plaques[id].source !== source) preparerPlaque(id, source); };

    function taille(w, h) {
      if (!R.pret) { W = w; H = h; return; }
      if (w === W && h === H && K.a) return;
      W = w; H = h;
      for (const k in K) { const v = K[k]; if (v && v._type) C.liberer(v); }
      if (K.fbMsaa) { gl.deleteFramebuffer(K.fbMsaa); gl.deleteRenderbuffer(K.rbC); gl.deleteRenderbuffer(K.rbD); }
      if (K.fbMur) gl.deleteFramebuffer(K.fbMur);
      K = {};
      K.a = C.cible(w, h, { format: 'rgba16f' }); K.p = C.cible(w, h, { format: 'rgba16f' });
      K.decor = C.cible(w, h, { format: 'rgba16f', profondeur: true }); K.prof = C.cible(w, h, { format: 'rgba16f', profondeur: true, filtre: 'proche' });
      K.f = C.cible(Math.max(2, Math.round(w / 2.6)), Math.max(2, Math.round(h / 2.6)), { format: 'rgba16f' });
      K.base = C.cible(w, h, { format: 'rgba16f' }); K.fin = C.cible(w, h, { format: 'rgba16f' });
      K.fbMur = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, K.fbMur);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, K.a.t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, K.p.t, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      /* le décor lissé : multi-échantillonné si la carte le permet */
      const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
      if (n > 1 && C.caps.cible32 && K.decor.format === 'rgba16f') {
        K.fbMsaa = gl.createFramebuffer(); K.rbC = gl.createRenderbuffer(); K.rbD = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, K.rbC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h);
        gl.bindRenderbuffer(gl.RENDERBUFFER, K.rbD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, K.fbMsaa);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, K.rbC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, K.rbD);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(K.fbMsaa); K.fbMsaa = null; }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      TIR.taille(w, h);
      R.decorSale = R.murSale = true;
    }
    R.taille = taille;

    function dessiner(prog, m, mat, extra) {
      C.utiliser(prog, Object.assign({ uM: mat }, extra || {}));
      gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n);
    }
    function vider() { for (let i = 1; i < 6; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); } gl.activeTexture(gl.TEXTURE0); }

    /* la liste des objets solides du décor */
    function objets(m) {
      const l = [[maillages.table, ident()], [maillages.socle, m.pose.socle], [maillages.corps, m.pose.corps], [maillages.ratelier, m.ratelier], [maillages.coussin, m.coussin]];
      if (m.coulisse) l.push([maillages.coulisse, m.coulisse]);
      if (m.bras) l.push([maillages.bras, m.pose.corps]);
      for (const p of m.plaques) { l.push([maillages.cadre, p.m]); l.push([maillages.verre, p.m, p.id]); }
      return l;
    }
    function camera(c, asp) {
      const proj = perspective(c.fov, asp, 0.05, 30); proj[9] = -(c.decalage || 0);
      const vue = regard(c.oeil, c.vise), vp = mul(proj, vue);
      return { vp, inv: inverse(vp), oeil: c.oeil, droite: [vue[0], vue[4], vue[8]], haut: [vue[1], vue[5], vue[9]], pxM: H * proj[5] * 0.5 };
    }
    R.camera = camera;
    R.projeter = (cam, p, l, h) => {
      const m = cam.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      return [(x / w * 0.5 + 0.5) * l, (0.5 - y / w * 0.5) * h, w];
    };
    /* le point du mur sous le doigt, en coordonnées de l'image projetée (rayon 1 = bord du disque) */
    R.viserMur = (cam, m, px, py, l, h) => {
      const x = (px / l) * 2 - 1, y = 1 - (py / h) * 2, i = cam.inv;
      const w = i[3] * x + i[7] * y + i[11] + i[15], f = [(i[0] * x + i[4] * y + i[8] + i[12]) / w, (i[1] * x + i[5] * y + i[9] + i[13]) / w, (i[2] * x + i[6] * y + i[10] + i[14]) / w];
      const d = unit(moins(f, cam.oeil)); const t = -cam.oeil[2] / Math.min(d[2], -1e-3);
      return [(cam.oeil[0] + d[0] * t - m.pose.cible[0]) / m.rayon, (cam.oeil[1] + d[1] * t - m.pose.cible[1]) / m.rayon];
    };

    function ombres(m, liste) {
      const l = [-0.585, 0.672, 0.452], c = [m.pose.base[0] + 0.1, 0.1, m.pose.base[2] + 0.12];
      const vue = regard(plus(c, fois(l, 2)), c), k = 0.62, ortho = [1 / k, 0, 0, 0, 0, 1 / k, 0, 0, 0, 0, -2 / (3.2 - 0.6), 0, 0, 0, -(3.2 + 0.6) / (3.2 - 0.6), 1];
      const vpl = mul(ortho, vue);
      C.versCible(tx.ombre); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      for (const [ma, mat] of liste.slice(1)) dessiner(P.dist, ma, mat, { uVP: vpl, uVPL: vpl, uModeOmbre: 1, uOeil: [0, 0, 0] });
      return vpl;
    }
    function decor(m, cam) {
      const liste = objets(m), vpl = ombres(m, liste);
      /* distances à l'œil (pour cacher faisceau et poussières derrière les objets) */
      vider();
      C.versCible(K.prof); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      for (const [ma, mat] of liste) dessiner(P.dist, ma, mat, { uVP: cam.vp, uVPL: vpl, uModeOmbre: 0, uOeil: cam.oeil });
      gl.bindFramebuffer(gl.FRAMEBUFFER, K.fbMsaa || K.decor.f); gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const inv = inverse(m.pose.socle), rat = m.ratelierPos;
      for (const [ma, mat, id] of liste) {
        const pl = id && R.plaques[id];
        dessiner(P.decor, ma, mat, { uVP: cam.vp, uVPL: vpl, uOeil: cam.oeil, uHublot: m.pose.hublot, uCouronne: m.pose.couronne, uLent: m.pose.L, uNoyer: tx.noyer || tx.noir, uChene: tx.chene || tx.noyer || tx.noir, uLaiton: tx.laiton || tx.noir,
          uVerre: pl ? pl.vignette : tx.noir, uOmbre: tx.ombre, uSocleInv: inv, uRatelier: [rat[0], rat[1], Math.cos(rat[2]), Math.sin(rat[2])], uAllume: 1, uRebond: m.rebond });
      }
      if (K.fbMsaa) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, K.fbMsaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, K.decor.f);
        gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); vider();
    }

    function optique(m) {
      const o = m.optique, p = R.plaques[o.id], avant = R.plaques[o.ancienne] || p;
      if (o.verreSale) { transmettre(p, tx.verre, o.age); if (o.glisse) transmettre(avant, tx.verre2, 1); o.verreSale = false; }
      const F = new Float32Array(24);
      let n = 0;
      if (o.quartz > 0.001) for (const f of o.facettes) { if (f.w < 0.012) continue; F[n * 3] = f.x; F[n * 3 + 1] = f.y; F[n * 3 + 2] = f.w; n++; if (n === 8) break; }
      C.utiliser(P.optique, { uA: tx.verre, uB: o.glisse ? tx.verre2 : tx.noir, uFlou: o.flou, uRot: o.rotation, uGlisse: o.glisse, uN: n, uPrises: n ? (o.vite ? 7 : 14) : (o.vite ? 26 : 48), uDisp: o.dispersion, uQ: o.quartz, uDom: (R.dom = n ? 1.62 : 1.1) });
      gl.uniform3fv(P.optique.u.uF, F);
      C.versCible(tx.proj); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); C.plein();
      vider();
      gl.bindTexture(gl.TEXTURE_2D, tx.proj.t); gl.generateMipmap(gl.TEXTURE_2D);
    }

    function mur(m, cam) {
      if (!tx.alb) return;
      vider();
      gl.bindFramebuffer(gl.FRAMEBUFFER, K.fbMur); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      C.utiliser(P.mur, { uAlb: tx.alb, uNor: tx.nor, uProj: tx.proj, uInv: cam.inv, uOeil: cam.oeil, uL: m.pose.L, uC: [m.pose.cible[0], m.pose.cible[1]], uRr: m.rayon, uD0: m.d0, uLampe: m.lampe, uDom: R.dom });
      C.plein(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); vider();
    }

    function poussieres(m, t, dt) {
      const po = m.pose, pas = Math.min(0.1, dt);
      instances.vider();
      for (let i = 0; i < NP; i++) {
        const e = etatP, k = i * 6;
        /* elles montent doucement dans l'air chaud et tournoient */
        e[k] += pas * (0.006 + 0.012 * e[k + 3]) * e[k + 5];
        e[k + 2] += pas * 0.08 * e[k + 5];
        if (e[k] < 0.02) e[k] += 0.98; if (e[k] > 1) e[k] -= 0.98;
        /* un point du disque du mur, ramené vers la lentille */
        const u = e[k] * 0.97 + 0.025, ang = e[k + 2] + 0.5 * Math.sin(t * 0.21 + e[k + 4] * 20), ray = e[k + 1] * m.rayon * (1 + 0.1 * Math.sin(t * 0.33 + e[k + 3] * 17));
        const cx = po.cible[0] + Math.cos(ang) * ray, cy = po.cible[1] + Math.sin(ang) * ray;
        const j = instances.place(), d = instances.data;
        d[j] = po.L[0] + (cx - po.L[0]) * u;
        d[j + 1] = po.L[1] + (cy - po.L[1]) * u + 0.012 * Math.sin(t * 0.47 + e[k + 4] * 31) * u;
        d[j + 2] = po.L[2] * (1 - u);
        d[j + 3] = 0.4 + e[k + 4]; d[j + 4] = e[k + 3]; d[j + 5] = e[k + 4];
      }
      instances.envoyer();
    }

    /* une image : m = le monde (posé par le banc), cam = R.camera(…) */
    R.rendre = function (m, cam, t, dt) {
      if (!R.pret || C.perdu || !W) return;
      if (m.socleSale || !maillages.socle) { jeter(maillages.socle); maillages.socle = maillage(socleLanterne(m.pose)); m.socleSale = false; }
      gl.disable(gl.CULL_FACE);
      if (R.optiqueSale) { optique(m); R.optiqueSale = false; R.murSale = true; R.compteurs.optique++; }
      if (R.decorSale) { decor(m, cam); R.decorSale = false; R.compteurs.decor++; }
      if (R.murSale) { mur(m, cam); R.murSale = false; R.compteurs.mur++; }
      /* la flamme : deux battements lents et un tremblement, jamais un clignotement */
      const fl = 1 + 0.030 * Math.sin(t * 7.3) * Math.sin(t * 2.1) + 0.022 * Math.sin(t * 13.7 + 1) + 0.018 * Math.sin(t * 3.4);
      R.flamme = fl;
      const geo = { uInv: cam.inv, uOeil: cam.oeil, uL: m.pose.L, uC: [m.pose.cible[0], m.pose.cible[1]], uRr: m.rayon, uD0: m.d0, uT: t, uLampe: m.lampe, uDom: R.dom };
      C.passe(P.faisceau, K.f, Object.assign({ uProj: tx.proj, uProf: K.prof }, geo, { uLampe: fois(m.lampe, 1 - 0.85 * (m.pres || 0)) }));
      vider();
      C.passe(P.comp, K.base, { uA: K.a, uP: K.p, uD: K.decor, uF: K.f, uFl: fl });
      vider();
      C.passe(P.copie, K.fin, { uS: K.base });
      vider();
      /* le quartz */
      if (m.quartzM) {
        C.versCible(K.fin);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
        dessiner(P.quartz, maillages.quartz, m.quartzM, Object.assign({ uVP: cam.vp, uOeil: cam.oeil, uFond: K.base, uProf: K.prof, uTaille: [W, H], uAx: m.pose.a, uCam0: cam.droite, uCam1: cam.haut, uAllume: fl, uPose: m.quartzPose, uRebond: m.rebond }, Q.uniformes));
        gl.bindVertexArray(null);
        vider();
      }
      /* poussières et lueurs, en addition */
      poussieres(m, t, dt || 0.016);
      C.versCible(K.fin); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST);
      C.utiliser(P.pouss, { uVP: cam.vp, uOeil: cam.oeil, uL: m.pose.L, uC: [m.pose.cible[0], m.pose.cible[1]], uRr: m.rayon, uD0: m.d0, uT: t, uPxM: cam.pxM, uNet: m.net, uTaille: [W, H], uProj: tx.proj, uProf: K.prof, uLampe: fois(m.lampe, 1 - 0.7 * (m.pres || 0)), uDom: R.dom });
      instances.tirer(4);
      vider();
      for (const l of m.lueurs) {
        C.utiliser(P.lueur, { uVP: cam.vp, uC: l.p, uRayon: l.r, uPxM: cam.pxM, uDist: Math.hypot(...moins(l.p, cam.oeil)), uTaille: [W, H], uCoul: fois(l.c, fl) });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
      TIR.composer(K.fin, null, { courbe: 'aces', expo: 1.0, halo: 0.75, seuil: [0.55, 1.6], vignette: 0.55, grain: 1.6 / 255, t });
    };
    R.liberer = function () { R.jete = true; for (const k in maillages) jeter(maillages[k]); if (TIR) TIR.liberer(); C.toutLiberer(); R.pret = false; };

    /* les programmes se compilent d'avance, sans bloquer l'image ; si cela échoue, chemin ordinaire */
    R.jamais = true; R.mure = Promise.resolve();
    if (window.VGL.preparer) R.mure = window.VGL.preparer(gl, SOURCES, { urgent: true }).promesse.then(async () => {
      if (R.jete || C.perdu) return;
      try { await CR.noyau.parTranches(construirePeuAPeu()); await CR.noyau.compiles(); R.jamais = false; if (R.jete) return; R.surPret && R.surPret(); } catch (e) { console.error(e); }
    });
    else construire();
    return R;
  };
})(window.CR);

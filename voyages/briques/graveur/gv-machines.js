/* Le Graveur à deux mains — l'atelier en volume (GV.machines) : formes tournées et moulurées, corps rigides, ombres, rendu.
   Commun aux trois machines ; chacune construit ses corps et leur donne une matrice par image. Dépend de VGL, TIRAGE,
   GV.matieres, GV.camera. Repère : x droite, y fond, z haut, millimètres (celui de gv-cinematique.js). */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const TAU = Math.PI * 2;

  /* ═════════ matrices (colonnes) ═════════ */
  const X = {
    un: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(a, b, r) { r = r || new Float32Array(16); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k]; r[j * 4 + i] = s; } return r; },
    // repère : origine o, axes x, y, z
    repere(o, x, y, z) { return new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1]); },
    tourZ(a, o) { const c = Math.cos(a), s = Math.sin(a); o = o || [0, 0, 0]; return X.repere(o, [c, s, 0], [-s, c, 0], [0, 0, 1]); },
    pos: (o) => X.repere(o, [1, 0, 0], [0, 1, 0], [0, 0, 1]),
    point(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; },
    // regarde de o vers c, z en haut
    vue(o, c, haut) { const f = n3(sub(c, o)), s = n3(cx(f, haut || [0, 0, 1])), u = cx(s, f); return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, o), -dot(u, o), dot(f, o), 1]); },
    ortho(l, h, a, b) { return new Float32Array([1 / l, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (b - a), 0, 0, 0, -(b + a) / (b - a), 1]); },
    perspective(fy, r, a, b, dx, dy) { const f = 1 / Math.tan(fy / 2); return new Float32Array([f / r, 0, 0, 0, 0, f, 0, 0, dx || 0, dy || 0, (b + a) / (a - b), -1, 0, 0, 2 * a * b / (a - b), 0]); },
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cx = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

  function inverse(m) { // 4 × 4, élimination de Gauss-Jordan
    const a = Array.from({ length: 4 }, (_, i) => Array.from({ length: 8 }, (_, j) => (j < 4 ? m[j * 4 + i] : j - 4 === i ? 1 : 0)));
    for (let i = 0; i < 4; i++) { let p = i; for (let k = i + 1; k < 4; k++) if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k; [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; for (let j = 0; j < 8; j++) a[i][j] /= d; for (let k = 0; k < 4; k++) if (k !== i) { const f = a[k][i]; for (let j = 0; j < 8; j++) a[k][j] -= f * a[i][j]; } }
    const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i][j + 4]; return r;
  }

  /* ═════════ formes ═════════
     Un profil est une suite [écart, z] (écart : rayon pour une pièce tournée, retrait pour une moulure). Les angles de plus de
     38° restent vifs. Les creux du profil s'assombrissent tout seuls (patine). */
  class Maille {
    constructor() { this.v = []; this.i = []; this.m = null; this.n = 0; this.r = 0; }
    dans(m, f) { const a = this.m; this.m = a ? X.mul(a, m) : m; f(this); this.m = a; return this; }
    sommet(p, n, t, u, v, mat, c) {
      const m = this.m; if (m) { const q = X.point(m, p), d = (w) => [m[0] * w[0] + m[4] * w[1] + m[8] * w[2], m[1] * w[0] + m[5] * w[1] + m[9] * w[2], m[2] * w[0] + m[6] * w[1] + m[10] * w[2]]; p = q; n = d(n); t = d(t); }
      this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], t[0], t[1], t[2], u, v, mat, c); return this.n++;
    }
    face(a, b, c) { this.i.push(a, b, c); }
    // profil préparé : points doublés aux angles vifs, normales, creux
    static profil(q, creuser) {
      const s = [], n = []; for (let i = 0; i + 1 < q.length; i++) { const dx = q[i + 1][0] - q[i][0], dz = q[i + 1][1] - q[i][1], l = Math.hypot(dx, dz) || 1; n.push([dz / l, -dx / l, l]); }
      let L = 0; const creux = (i) => { if (creuser === false) return 1; let m = 0; for (let j = 0; j < q.length; j++) { const d = Math.abs(q[j][1] - q[i][1]); if (d < 9) m = Math.max(m, (q[j][0] - q[i][0]) * (1 - d / 9)); } return Math.max(.12, 1 - m / 6); };
      for (let i = 0; i < q.length; i++) {
        const a = n[i - 1], b = n[i], c = creux(i); if (i) L += a[2];
        if (a && b && a[0] * b[0] + a[1] * b[1] > .788) { const w = n3([a[0] + b[0], a[1] + b[1], 0]); s.push([q[i][0], q[i][1], w[0], w[1], L, c, 0]); }
        else { if (a) s.push([q[i][0], q[i][1], a[0], a[1], L, c, 0]); if (b) s.push([q[i][0], q[i][1], b[0], b[1], L, c, a ? 1 : 0]); }
      } return s;                                                          // [écart, z, n écart, n z, longueur, creux, rupture]
    }
    /* pièce tournée autour de z ; le profil monte (z croissant) et la matière est du côté de l'axe */
    tour(q, n, mat, o) {
      o = o || {}; const s = Maille.profil(q, o.creux), M = GV.matieres.M[mat].i, base = this.n, rm = Math.max(4, ...q.map((p) => p[0])), a0 = o.de || 0, a1 = o.a === undefined ? TAU : o.a;
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), d = Math.sin(a), can = o.cannelures ? 1 + o.prof * Math.cos(a * o.cannelures) : 1;
        for (const p of s) { const r = p[0] * can; this.sommet([r * c, r * d, p[1]], [c * p[2], d * p[2], p[3]], [-d, c, 0], a * rm, p[4], M, p[5]); } }
      this.coudre(base, n, s); return this;
    }
    coudre(base, n, s) { const k = s.length; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < k; j++) { if (s[j + 1][6]) continue; const a = base + i * k + j, b = a + k; this.face(a, b, a + 1); this.face(b, b + 1, a + 1); } }
    /* moulure le long d'un contour fermé convexe [[x, y, nx, ny]…] ; profil [retrait vers l'intérieur, z], z croissant ; dessus et dessous fermés */
    dalle(contour, q, mat, o) {
      { let s = 0; contour.forEach((c, i) => { const d = contour[(i + 1) % contour.length]; s += c[0] * d[1] - d[0] * c[1]; }); if (s < 0) contour = contour.slice().reverse(); }        // toujours dans le sens direct
      o = o || {}; const p = q.map(([e, z]) => [-e, z]), s = Maille.profil(p, o.creux), M = GV.matieres.M[mat].i, base = this.n, n = contour.length; let L = 0;
      for (let i = 0; i <= n; i++) { const c = contour[i % n], a = contour[(i + n - 1) % n]; if (i) L += Math.hypot(c[0] - a[0], c[1] - a[1]); for (const w of s) this.sommet([c[0] + c[2] * w[0], c[1] + c[3] * w[0], w[1]], [c[2] * w[2], c[3] * w[2], w[3]], [-c[3], c[2], 0], w[4], L, M, w[5]); }
      this.coudre(base, n, s);
      const fil = o.fil === 'y', cap = (w, up) => { if (up ? o.dessus === false : o.dessous === false) return; const b = this.n, mm = up && o.matDessus ? GV.matieres.M[o.matDessus].i : M; for (const c of contour) { const x = c[0] + c[2] * w[0], y = c[1] + c[3] * w[0]; this.sommet([x, y, w[1]], [0, 0, up ? 1 : -1], fil ? [1, 0, 0] : [0, 1, 0], fil ? x : y, fil ? y : x, mm, 1); } let gx = 0, gy = 0; for (const c of contour) { gx += (c[0] + c[2] * w[0]) / n; gy += (c[1] + c[3] * w[0]) / n; } const g = this.sommet([gx, gy, w[1]], [0, 0, up ? 1 : -1], fil ? [1, 0, 0] : [0, 1, 0], fil ? gx : gy, fil ? gy : gx, mm, 1); // en étoile depuis le centre : pas d'éclats effilés
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; up ? this.face(g, b + i, b + j) : this.face(g, b + j, b + i); } };
      cap(p[p.length - 1], true); cap(p[0], false); return this;
    }
    // rectangle arrondi centré : contour pour dalle()
    static rect(cx0, cy0, lx, ly, r, n) { const c = []; n = n || 6; [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]].forEach(([sx, sy, k]) => { for (let i = 0; i <= n; i++) { const a = (k + i / n) * TAU / 4; c.push([cx0 + sx * (lx - r) + r * Math.cos(a), cy0 + sy * (ly - r) + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } }); return c; }
    static rond(cx0, cy0, r, n) { const c = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; c.push([cx0 + r * Math.cos(a), cy0 + r * Math.sin(a), Math.cos(a), Math.sin(a)]); } return c; }
    // tige ronde ou profilée d'un point à un autre ; profil facultatif [[r, fraction]…]
    tige(a, b, r, mat, n, q) {
      const d = sub(b, a), L = Math.hypot(...d), z = n3(d), x = n3(cx(Math.abs(z[2]) > .9 ? [0, 1, 0] : [0, 0, 1], z)), y = cx(z, x);
      return this.dans(X.repere(a, x, y, z), () => this.tour(q ? q.map(([s, f]) => [s, f < 0 ? L + f : f > 1 ? f : f * L]) : [[0, 0], [r * .8, 0], [r, r * .25], [r, L - r * .25], [r * .8, L], [0, L]], n || 12, mat, { creux: !!q }));
    }
    boite(cx0, cy0, z0, lx, ly, h, mat, o) { const b = (o && o.biseau) || Math.min(2.5, h * .2, lx * .3, ly * .3); return this.dalle(Maille.rect(cx0, cy0, lx, ly, (o && o.r) || b * 1.2, 3), [[b, z0], [0, z0 + b], [0, z0 + h - b], [b, z0 + h]], mat, Object.assign({ creux: false }, o)); }
    sphere(c, r, mat, n) { const q = []; const k = (n || 16) >> 1; for (let i = 0; i <= k; i++) { const a = -Math.PI / 2 + Math.PI * i / k; q.push([Math.max(0, r * Math.cos(a)), r * Math.sin(a)]); } return this.dans(X.pos(c), () => this.tour(q, n || 16, mat, { creux: false })); }
    // tube le long d'une suite de points
    tube(pts, r, mat, n) { const M = GV.matieres.M[mat].i, base = this.n; n = n || 8; let x = [1, 0, 0], L = 0; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], z = n3(sub(b, a)); let y = cx(z, x); if (Math.hypot(...y) < 1e-3) y = cx(z, [0, 1, 0]); y = n3(y); x = cx(y, z); if (i) L += Math.hypot(...sub(p, pts[i - 1])); for (let k = 0; k <= n; k++) { const t = k / n * TAU, c = Math.cos(t), s = Math.sin(t), N = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; this.sommet([p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r], N, cx(z, N), t * r, L, M, 1); } }); for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) { const a = base + i * (n + 1) + k, b = a + n + 1; this.face(a, a + 1, b); this.face(b, a + 1, b + 1); } return this; }
    // rectangle simple, normale vers le haut local
    plan(x0, y0, x1, y1, z, mat) { const M = GV.matieres.M[mat].i, b = this.n; [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y]) => this.sommet([x, y, z], [0, 0, 1], [1, 0, 0], y, x, M, 1)); this.face(b, b + 1, b + 2); this.face(b, b + 2, b + 3); return this; }
  }

  /* ═════════ les pièces communes aux machines (GV.machines.pieces) : chacune se construit dans la maille m ═════════ */
  const P = {}, borne = (x, a, b) => (x < a ? a : x > b ? b : x), melange = (a, b, k) => a + (b - a) * k;
  const bague = P.bague = (m, ri, ro, z0, z1, mat, n) => { const b = Math.min(1, (ro - ri) * .25, (z1 - z0) * .3); return m.tour([[ri + b, z0], [ro - b, z0], [ro, z0 + b], [ro, z1 - b], [ro - b, z1], [ri + b, z1], [ri, z1 - b], [ri, z0 + b], [ri + b, z0]], n || 28, mat, { creux: false }); };
  const molette = P.molette = (m, c, dir, r, l, mat) => { const z = n3(dir), x = n3(cx(Math.abs(z[2]) > .9 ? [0, 1, 0] : [0, 0, 1], z)), y = cx(z, x); return m.dans(X.repere(c, x, y, z), () => m.tour([[0, 0], [r * .82, 0], [r, r * .16], [r, l - r * .16], [r * .82, l], [r * .3, l + r * .1], [0, l + r * .12]], 40, mat, { cannelures: 20, prof: .035 })); };
  const visse = P.visse = (m, x, y, z, r) => { m.dans(X.pos([x, y, z]), () => m.tour([[r, 0], [r, r * .25], [r * .75, r * .55], [r * .3, r * .7], [0, r * .72]], 14, 'laiton', { creux: false })); m.dans(X.tourZ(x * 3 + y, [x, y, z + r * .73]), () => m.plan(-r * .8, -r * .12, r * .8, r * .12, 0, 'noir')); };

  const filet = P.filet = (m, q, w, z, mat) => { const M = GV.matieres.M[mat].i, b = m.n; q.forEach((c) => { for (const e of [0, w]) m.sommet([c[0] - c[2] * e, c[1] - c[3] * e, z], [0, 0, 1], [-c[3], c[2], 0], c[0] + c[1], e, M, 1); }); const n = q.length; for (let i = 0; i < n; i++) { const a = b + 2 * i, d = b + 2 * ((i + 1) % n); m.face(a, d, a + 1); m.face(d, d + 1, a + 1); } };
  // la table : plateau mouluré à filets de laiton, ceinture, tiroir, pieds tournés ; cy, ly : centre et demi-profondeur
  P.meuble = function (m, o) {
    const cy = (o && o.cy) || 110, ly = (o && o.ly) || 372;
    const cont = (e, r) => Maille.rect(0, cy, 490 - e, ly - e, r || 34, 8);
    m.dalle(cont(0), [[26, -50], [16, -50], [13, -47], [11, -41], [5, -38], [2, -34], [0, -29], [0, -25], [2, -21], [5, -19], [5, -17], [8, -14], [11, -12.4], [15, -12]], 'noyer');
    filet(m, cont(44, 26), 3.4, -11.86, 'laiton'); filet(m, cont(52, 20), 1.1, -11.88, 'ebene'); filet(m, Maille.rond(0, 0, 196, 96), 2.2, -11.86, 'laiton');
    // ceinture et pieds tournés
    for (const s of [-1, 1]) { m.boite(0, cy + s * (ly - 42), -118, 418, 11, 70, 'noyer', { biseau: 3 }); m.boite(s * 448, cy, -118, 11, ly - 54, 70, 'noyer', { biseau: 3, fil: 'y' }); }
    // un tiroir, deux boutons, une entrée de serrure
    m.dans(X.repere([0, cy - ly + 31, -83], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => { m.dalle(Maille.rect(0, 0, 236, 27, 7, 2), [[0, -2], [0, .3]], 'noir', { creux: false }); m.dalle(Maille.rect(0, 0, 234, 25, 7, 2), [[0, -1], [0, 2.2], [1.6, 3.4], [4, 3.4], [5.4, 2.6], [7, 2.4]], 'noyer', { creux: false, fil: 'y', matDessus: 'ronce' });
      for (const x of [-128, 128]) m.dans(X.pos([x, 0, 2.4]), () => m.tour([[10, 0], [11, .8], [10, 2], [4.4, 3], [3.8, 7], [6, 10], [9.6, 12.4], [10.6, 16], [9.6, 19.4], [6, 21.6], [0, 22.4]], 32, 'laiton'));
      m.dalle([[5, 0, 1, 0], [3.6, 3.6, .7, .7], [3, 7.6, .8, .5], [0, 9.6, 0, 1], [-3, 7.6, -.8, .5], [-3.6, 3.6, -.7, .7], [-5, 0, -1, 0], [-4, -6, -.8, -.5], [0, -9.4, 0, -1], [4, -6, .8, -.5]], [[0, 2.2], [0, 3], [.7, 3.5]], 'laiton', { creux: false }); m.dans(X.pos([0, 0, 3.55]), () => { m.plan(-.7, -4.4, .7, 1, 0, 'noir'); m.plan(-1.5, .4, 1.5, 3.2, 0, 'noir'); }); });
    const pied = [[14, -930], [19, -926], [22, -916], [22, -900], [17, -892], [15, -884], [20, -878], [24, -868], [20, -858], [15, -852], [16, -838], [19, -780], [23, -640], [27, -520], [30, -430], [31, -380], [28, -350], [21, -334], [19, -326], [26, -320], [31, -312], [31, -304], [26, -296], [20, -290], [20, -282], [25, -270], [32, -250], [35, -228], [33, -206], [25, -190], [21, -184], [28, -178], [32, -172], [32, -166], [28, -160]];
    for (const [x, y] of [-448, 448].flatMap((x) => [[x, cy - ly + 42], [x, cy + ly - 42]])) { m.dans(X.pos([x, y, 0]), () => { m.tour(pied, 32, 'noyer'); m.boite(0, 0, -162, 33, 33, 112, 'noyer', { biseau: 3.5, r: 5 }); bague(m, 15, 24.5, -903, -890, 'laiton', 32); }); }
    return m;
  };
  P.colonne = function (m) {
    m.tour([[66, -12], [66, -7], [63, -4], [60, -3]], 64, 'laiton'); m.tour([[59, -4], [57, 3], [49, 8], [44, 11], [44, 15], [47, 19], [46, 25], [38, 33], [29, 42], [24, 54], [22, 72], [23, 96], [28, 122], [34, 140], [36, 150], [33, 158], [27, 162]], 56, 'noyer');
    m.tour([[25, 160], [31, 161], [32.5, 163], [32.5, 167], [29, 170], [25, 172], [25, 176], [29, 178], [30, 180], [30, 184], [27, 186], [0, 186]], 56, 'laiton'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3; visse(m, 62.4 * Math.cos(a) * .93, 62.4 * Math.sin(a) * .93, -3.4, 3); }
    return m;
  };
  // un encrier et trois petits poids
  P.encrier = function (m) {
    m.dans(X.pos([-262, -178, -12]), () => { m.tour([[30, 0], [33, 2], [33, 5], [30, 8], [29, 12], [31, 26], [29, 38], [21, 46], [15, 49], [14, 53]], 48, 'ebene'); m.tour([[14, 52], [18, 53], [19, 55], [19, 59], [17, 61], [12, 62.5]], 40, 'laiton'); m.tour([[12, 62.4], [11, 57], [10.8, 50]].reverse(), 32, 'noir', { creux: false }); });
    [[-196, -196, 15, 21], [-164, -178, 11, 15.5], [-141, -196, 8, 11.5]].forEach(([x, y, r, h]) => m.dans(X.pos([x, y, -12]), () => m.tour([[r - 1, 0], [r, 1], [r, h - 1], [r - 1.2, h], [r * .4, h + .3], [r * .28, h + 2], [r * .28, h + 3.4], [r * .5, h + 5], [r * .5, h + 7], [r * .3, h + 8.6], [0, h + 9]], 32, 'laiton')));
    return m;
  };
  // le plateau tournant et ses quatre pinces
  P.plateau = function (m) {
    m.tour([[0, 186.4], [24, 186.4], [26, 188], [26, 192], [22, 195], [30, 201], [70, 205.4]], 48, 'laiton'); m.dalle(Maille.rond(0, 0, 178, 128), [[60, 205], [14, 205], [7, 206], [2, 209], [0, 212.5], [0, 215], [2, 218.4], [4.6, 220], [7, 221]], 'noyer', { fil: 'y', matDessus: 'ronce' });
    bague(m, 169.4, 173.4, 218, 221.5, 'laiton', 128);
    // quatre petites pinces tiennent la feuille
    for (let i = 0; i < 4; i++) m.dans(X.tourZ(i * TAU / 4 + TAU / 8), () => { m.dalle([[172, 0, 1, 0], [170.6, 3.4, .7, .7], [167, 5, 0, 1], [157, 3.2, -.2, .97], [154.6, 1.6, -.8, .6], [154.2, 0, -1, 0], [154.6, -1.6, -.8, -.6], [157, -3.2, -.2, -.97], [167, -5, 0, -1], [170.6, -3.4, .7, -.7]], [[.6, 221.4], [0, 222], [0, 223.6], [.8, 224.4]], 'laiton', { creux: false }); visse(m, 166.6, 0, 224.3, 2.9); });
    return m;
  };
  P.feuille = function (m) {
    m.dalle(Maille.rect(0, 0, 120, 120, .6, 2), [[0, 0], [0, .9]], 'tranche', { creux: false, matDessus: 'feuille' }); return m;
  };
  // une bielle le long de x, de l'origine à L ; oeil : grand anneau au départ (celui qui coiffe un pendule)
  P.bielle = function (m, L, mat, oeil) {
    const z0 = -2.6, fut = [];
      const larg = (u) => 2.6 + 2.0 * Math.pow(Math.sin(Math.PI * borne(u, 0, 1)), .7), x0 = 26, x1 = L - 26; for (let k = 0; k <= 14; k++) fut.push([melange(x1, x0, k / 14), larg(k / 14), 0, 1]); for (let k = 0; k <= 14; k++) fut.push([melange(x0, x1, k / 14), -larg(k / 14), 0, -1]);
      m.dalle(fut, [[1.3, z0], [0, z0 + 1.2], [0, z0 + 4], [1.3, z0 + 5.2]], mat, { creux: false });
      for (const x of [0, L]) { m.dans(X.pos([x, 0, 0]), () => bague(m, x || !oeil ? 3.4 : 5.6, x || !oeil ? 8.4 : 10.6, z0 - .2, z0 + 5.4, 'laiton', 32)); const s = x ? -1 : 1, d = x || !oeil ? 7.6 : 9.8; m.dans(X.pos([x, 0, 0]), () => { const q = [[s * d, 3.4], [s * 24, 4.1], [s * 32, 4.6], [s * 34, 3], [s * 34, -3], [s * 32, -4.6], [s * 24, -4.1], [s * d, -3.4]].map(([a, b]) => [a, b, 0, b > 0 ? 1 : -1]); q.reverse(); m.dalle(q, [[.6, z0 - .5], [0, z0], [0, z0 + 5.2], [.6, z0 + 5.8]], 'laiton', { creux: false }); visse(m, s * 26, 0, z0 + 5.7, 1.7); }); }
    return m;
  };
  // le moyeu où se rejoignent les bielles (h : leur hauteur au-dessus du papier) et la plume ; origine à la pointe
  P.moyeu = function (m, h) {
    m.tour([[0, h - 9], [2.4, h - 8.6], [3.2, h - 7.4], [3.2, h + 18.6]], 20, 'acier', { creux: false });
    m.dans(X.pos([0, 0, h + 18]), () => m.tour([[3, 0], [7, .4], [8, 2], [8, 7], [6.6, 8.6], [3, 9.6], [2.6, 11], [4.2, 13], [4.8, 15.6], [3.6, 18], [0, 19]], 28, 'laiton')); bague(m, 3.1, 7.2, h - 7, h - 3.4, 'laiton', 26);
    return m;
  };
  P.plume = function (m, h) {
    const inc = .47, dir = n3([Math.sin(inc) * .82, -Math.sin(inc) * .57, Math.cos(inc)]), ax = n3(cx([-.57, -.82, 0], dir)), ay = cx(dir, ax);
    m.dans(X.repere([0, 0, 0], ax, ay, dir), () => {
      // le bec : une feuille d'acier cintrée, fendue
      const S = [[0, .12], [2, .42], [5, .95], [9, 1.75], [13, 2.5], [17, 2.95], [21, 3.05], [26, 3.05]], M = GV.matieres.M.acier.i, b = m.n, nn = 10;
      S.forEach(([z, w]) => { const R = 3.3, a = Math.min(1.9, w / R * 1.25); for (let k = 0; k <= nn; k++) { const t = -a + 2 * a * k / nn, r = Math.min(R, w * 1.1 + .05), c = Math.cos(t), s = Math.sin(t); m.sommet([-r * c + r * Math.cos(a) * .15, r * s, z], [-c, s, .12], [0, 0, 1], s * 8, z, M, k === nn / 2 && z > 1 && z < 15 ? .1 : 1); } });
      for (let j = 0; j + 1 < S.length; j++) for (let k = 0; k < nn; k++) { const p = b + j * (nn + 1) + k, q = p + nn + 1; m.face(p, p + 1, q); m.face(q, p + 1, q + 1); }
      m.tour([[0, 21.5], [3.1, 22], [3.9, 23], [4.1, 34], [4.6, 36], [4.6, 38], [4, 40]], 24, 'laiton'); m.tour([[3.9, 39.6], [4.6, 44], [5, 56], [4.6, 80], [3.6, 116], [2.2, 150], [1.4, 160], [0, 161.5]], 24, 'ebene');
      m.tour([[4.6, 42], [6.6, 42.6], [6.6, 47], [4.9, 47.6]], 26, 'laiton', { creux: false });
    });
    m.tige([0, 0, h + 3.8], [0, 1, 2].map((i) => dir[i] / dir[2] * (h + 3.8)), 2.5, 'laiton', 14); return m;
  };

  /* ── dents ── contour d'une roue de N dents, module m, flancs en développante de cercle à 20° ; dents centrées sur 2πk/N.
     creux : le trou d'un anneau (ce sont alors les vides qui sont centrés). fin : 10 points par dent, sinon 4 */
  P.denture = function (N, m, o) {
    o = o || {}; const r = N * m / 2, rb = r * Math.cos(.349066), inv = (x) => Math.tan(x) - x, i0 = inv(.349066), ra = r + (o.creux ? 1.15 : .92) * m, rf = Math.max(1, r - (o.creux ? .80 : 1.15) * m), jeu = (o.creux ? .035 : -.035) * m / r, q = [];
    const demi = (p) => Math.PI / 2 / N + jeu + i0 - inv(Math.acos(Math.min(1, rb / p))), bas = Math.max(rf, rb * 1.0005), pas = o.fin === false ? [bas, ra] : [bas, bas + (ra - bas) * .4, bas + (ra - bas) * .75, ra];
    for (let k = 0; k < N; k++) { const a = k / N * TAU, l = pas.map((p) => [p, demi(p)]); if (o.fin !== false) q.push([rf, a - l[0][1] - .12 * m / r]); for (const [p, h] of l) q.push([p, a - h]); for (const [p, h] of l.slice().reverse()) q.push([p, a + h]); if (o.fin !== false) q.push([rf, a + l[0][1] + .12 * m / r]); }
    return q.map(([p, a]) => [p * Math.cos(a), p * Math.sin(a)]);
  };
  // angle de la seconde roue (n2 dents, dans la direction d) quand la première (n1 dents) est à l'angle a : une dent dans un vide
  P.engrener = (a, n1, d, n2) => d + Math.PI + ((d - a) * n1 - Math.PI) / n2;
  /* plaque annulaire entre un contour extérieur et un contour intérieur de même nombre de points (ou un rayon) ; arête du dessus adoucie */
  P.anneau = function (m, ext, int, z0, z1, mat) {
    const M = GV.matieres.M[mat].i, n = Array.isArray(ext) ? ext.length : int.length, cercle = (r, q) => q.map(([x, y]) => { const l = Math.hypot(x, y); return [x / l * r, y / l * r]; }), E = Array.isArray(ext) ? ext : cercle(ext, int), I = Array.isArray(int) ? int : cercle(int, ext), c = .32;
    const rentre = (q, s) => q.map(([x, y]) => { const l = Math.hypot(x, y); return [x * (1 + s * c / l), y * (1 + s * c / l)]; }), E1 = rentre(E, -1), I1 = rentre(I, 1);
    const S = (p, z, N, arete) => { const l = Math.hypot(p[0], p[1]) || 1; return m.sommet([p[0], p[1], z], N, [-p[1] / l, p[0] / l, 0], Math.atan2(p[1], p[0]) * l, z + l, M, arete ? 1.5 : 1); };
    for (const [A, B, z, s] of [[E1, I1, z1, 1], [E, I, z0, -1]]) { const b = m.n; for (let i = 0; i <= n; i++) { const k = i % n; S(A[k], z, [0, 0, s]); S(B[k], z, [0, 0, s]); } for (let i = 0; i < n; i++) { const a = b + 2 * i; if (s > 0) { m.face(a, a + 2, a + 1); m.face(a + 2, a + 3, a + 1); } else { m.face(a, a + 1, a + 2); m.face(a + 2, a + 1, a + 3); } } }
    for (const [A, B, s] of [[E, E1, 1], [I, I1, -1]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = A[j][0] - A[i][0], dy = A[j][1] - A[i][1], l = Math.hypot(dx, dy); if (l < 1e-6) continue; const N = [dy / l * s, -dx / l * s, 0], N2 = [N[0] * .7, N[1] * .7, .7], a = S(A[i], z0, N), b = S(A[j], z0, N), d = S(A[j], z1 - c, N), e = S(A[i], z1 - c, N), f = S(A[i], z1 - c, N2, 1), g = S(A[j], z1 - c, N2, 1), h = S(B[j], z1, N2, 1), k = S(B[i], z1, N2, 1); if (s > 0) { m.face(a, b, d); m.face(a, d, e); m.face(f, g, h); m.face(f, h, k); } else { m.face(a, d, b); m.face(a, e, d); m.face(f, h, g); m.face(f, k, h); } }
    return m;
  };
  // roue légère : couronne dentée, moyeu, trois bras. fin : dents détaillées
  P.roue = function (m, N, mod, z0, z1, mat, o) {
    o = o || {}; const r = N * mod / 2, ri = Math.max(r * .55, r - Math.max(4.5, r * .15)); P.anneau(m, P.denture(N, mod, { fin: o.fin }), o.plein ? (o.trou || 3) : ri, z0, z1, mat); if (o.plein) return m;
    const e = (z1 - z0) * .22; bague(m, o.trou || 2.4, Math.min(ri * .5, Math.max(5, r * .13)), z0 - .3, z1 + .5, mat, 28); const rh = Math.min(ri * .5, Math.max(5, r * .13)) - .6, w = Math.max(1.2, r * .035);
    for (let k = 0; k < (o.bras || 3); k++) m.dans(X.tourZ(k / (o.bras || 3) * TAU + (o.angle || 0)), () => m.dalle([[ri + 1, -w * 1.5, 0, -1], [ri + 1, w * 1.5, 0, 1], [(ri + rh) / 2, w, 0, 1], [rh, w * 1.5, 0, 1], [rh, -w * 1.5, 0, -1], [(ri + rh) / 2, -w, 0, -1]], [[.4, z0 + e], [0, z0 + e + .4], [0, z1 - e - .4], [.4, z1 - e]], mat, { creux: false }));
    return m;
  };
  // poteau tourné, du dessus de la table (−12) à la hauteur h
  P.poteau = (m, x, y, h, r) => m.dans(X.pos([x, y, 0]), () => { const k = r || 1; m.tour([[15, -12], [15, -9], [13, -7], [7, -4], [5.6, 2], [6.8, 6], [5.4, 10], [4.4, 22], [4.4, h * .5 - 8], [6, h * .5 - 4], [7.2, h * .5], [6, h * .5 + 4], [4.4, h * .5 + 8], [4.4, h - 14], [6.4, h - 9], [6.4, h - 5], [5, h - 3], [5, h], [0, h]].map(([a, b]) => [a * k, b]), 28, 'laiton'); });
  // manivelle : bras et poignée de noyer, origine sur l'axe, au niveau du bras ; L : longueur du bras
  P.manivelle = function (m, L) {
    m.tour([[0, -3], [9, -3], [10, -2], [10, 5], [8, 7.6], [4, 8.6], [3, 11], [4.4, 13], [3.6, 15.4], [0, 16]], 36, 'laiton'); const f = [[L + 8, 0, 1, 0], [L + 5.6, 5.6, .7, .7], [L, 8, 0, 1], [L * .5, 4.2, 0, 1], [6, 6, 0, 1], [6, -6, 0, -1], [L * .5, -4.2, 0, -1], [L, -8, 0, -1], [L + 5.6, -5.6, .7, -.7]]; m.dalle(f, [[.8, -1], [0, 0], [0, 3], [.8, 4]], 'laiton', { creux: false });
    m.dans(X.pos([L, 0, 4]), () => { m.tour([[5.5, 0], [6.4, .8], [6.4, 2.6], [4.6, 3.6]], 28, 'laiton', { creux: false }); m.tour([[4.4, 3.4], [7, 5], [8.6, 9], [9.4, 17], [11.6, 26], [12.4, 32], [11, 38], [7, 42], [0, 43.4]], 36, 'noyer'); }); return m;
  };
  // cordon tendu entre deux poulies de rayons r1 et r2 (elles tournent dans le même sens)
  P.courroie = function (m, a, r1, b, r2, z, mat, e) {
    const t = Math.atan2(b[1] - a[1], b[0] - a[0]), q = Math.acos((r1 - r2) / Math.hypot(b[0] - a[0], b[1] - a[1])), pts = [], n = 28;
    for (let i = 0; i <= n; i++) { const u = t + q + (TAU - 2 * q) * i / n; pts.push([a[0] + r1 * Math.cos(u), a[1] + r1 * Math.sin(u), z]); }
    for (let i = 0; i <= n; i++) { const u = t - q + 2 * q * i / n; pts.push([b[0] + r2 * Math.cos(u), b[1] + r2 * Math.sin(u), z]); }
    pts.push(pts[0].slice()); return m.tube(pts, e, mat, 8);
  };

  /* ═════════ la scène ═════════ */
  const VS_OMBRE = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uM, uVP; void main(){ gl_Position = uVP * uM * vec4(aP, 1.); }`;
  const FS_RIEN = `#version 300 es
precision mediump float; void main(){}`;
  const FS_MOMENTS = `#version 300 es
precision highp float; out vec4 o; void main(){ float z = gl_FragCoord.z; o = vec4(z, z * z, 0., 1.); }`;
  const FS_FLOU = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform vec2 uD;
void main(){ vec2 s = vec2(0.); float w = 0.; for (int i = -6; i <= 6; i++){ float g = exp(-float(i * i) / 16.); s += texture(uS, vUv + uD * float(i)).rg * g; w += g; } o = vec4(s / w, 0., 1.); }`;
  // la poussière dans le rai de soleil : on suit le regard et on compte la lumière traversée (pièces fixes seulement)
  const fsRayons = () => `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 vUv; out vec4 o; uniform vec3 uOeil, uCoin, uDx, uDy; uniform vec2 uFenetre; uniform mat4 uVPOmbre; uniform sampler2DShadow uOmbre;
${GV.matieres.GLSL_PIECE}
${GV.matieres.GLSL_GABARIT}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){ vec3 d = normalize(uCoin + uDx * vUv.x + uDy * vUv.y); float s = 0., n = 14., j = ign(gl_FragCoord.xy);
  float loin = d.y > .01 ? (1690. - uOeil.y) / d.y : 1e5; if (d.z < -.01) loin = min(loin, (-930. - uOeil.z) / d.z); float pres = max(200., loin - 3400.);
  for (int i = 0; i < 14; i++){ vec3 p = uOeil + d * mix(pres, loin, (float(i) + j) / n); float g = gabarit(p); if (g > .01){ vec4 q = uVPOmbre * vec4(p, 1.); vec3 c = q.xyz * .5 + .5; if (all(lessThan(abs(q.xy), vec2(.99)))) g *= texture(uOmbre, vec3(c.xy, c.z)); } s += g; }
  float f = .35 + .8 * pow(max(0., dot(d, SOLEIL) * .5 + .5), 3.); o = vec4(vec3(1.05, .62, .27) * s / n * f * (loin - pres) / 3400., 1.); }`;
  /* la couche immobile : lumière sans soleil, soleil déjà ombré par les pièces fixes, profondeur. À chaque image il ne reste
     qu'à y poser l'ombre des pièces mobiles ; la profondeur est rendue pour que les pièces mobiles se dessinent dedans. */
  const fsPose = () => `#version 300 es
precision highp float; precision highp sampler2DShadow; precision highp sampler2D; in vec2 vUv; out vec4 o; uniform sampler2D uBase, uSol, uProf; uniform sampler2DShadow uOmbreV; uniform mat4 uInv, uVPOmbreV; uniform float uFlouV, uSouffle;
${GV.matieres.GLSL_OMBRE}
vec3 rendu(vec3 c){ return c / max(.09, 1. - max(c.r, max(c.g, c.b))); }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float z = texelFetch(uProf, p, 0).r; gl_FragDepth = z; vec3 b = texelFetch(uBase, p, 0).rgb, s = texelFetch(uSol, p, 0).rgb;
  float m = max(s.r, max(s.g, s.b)); if (m < .004){ o = vec4(b, 1.); return; }
  vec4 q = uInv * vec4(vec3(vUv, z) * 2. - 1., 1.); s = rendu(s) * uSouffle * doux(uOmbreV, uVPOmbreV * vec4(q.xyz / q.w, 1.), uFlouV, 5, tourne()); b = rendu(b) + s; o = vec4(b / (1. + max(b.r, max(b.g, b.b))), 1.); }`;
  const FS_DEMI = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS; void main(){ vec3 b = texture(uS, vUv).rgb; o = vec4(b / max(.09, 1. - max(b.r, max(b.g, b.b))), 1.); }`;
  /* le tirage : bords lissés (d'après FXAA de T. Lottes, version courte) quand il n'y a pas d'échantillons multiples, poussière,
     halo, courbe AgX, vignette et grain, le tout en une passe */
  const fsTirage = () => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS, uDemi, uHalo, uVapeur; uniform vec2 uTx, uTv; uniform float uLisse, uK, uKh, uExpo, uT, uVignette;
${TIRAGE.GLSL.agx}
float L(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){ vec3 b = texture(uS, vUv).rgb;
  if (uLisse > .5){ float m = L(b), a = L(texture(uS, vUv + uTx * vec2(-.5, -.5)).rgb), c = L(texture(uS, vUv + uTx * vec2(.5, -.5)).rgb), d = L(texture(uS, vUv + uTx * vec2(-.5, .5)).rgb), e = L(texture(uS, vUv + uTx * .5).rgb);
    float mi = min(m, min(min(a, c), min(d, e))), ma = max(m, max(max(a, c), max(d, e)));
    if (ma - mi > max(.018, ma * .11)){ vec2 g = vec2(-((a + c) - (d + e)), (a + d) - (c + e)); float r = max((a + c + d + e) * .03, .004), k = 1. / (min(abs(g.x), abs(g.y)) + r); g = clamp(g * k, -7., 7.) * uTx;
      vec3 A = .5 * (texture(uS, vUv + g * (-1. / 6.)).rgb + texture(uS, vUv + g / 6.).rgb), B = A * .5 + .25 * (texture(uS, vUv - g * .5).rgb + texture(uS, vUv + g * .5).rgb); float l = L(B); b = l < mi || l > ma ? A : B; } }
  vec3 c = b / max(.09, 1. - max(b.r, max(b.g, b.b)));
  vec3 v = texture(uVapeur, vUv).rgb * .25; for (int i = 0; i < 4; i++){ float a = float(i) * 1.5708 + .6; v += texture(uVapeur, vUv + vec2(cos(a), sin(a)) * uTv * 1.3).rgb * .1875; }
  c += v * uK + (texture(uHalo, vUv).rgb + texture(uDemi, vUv).rgb) * uKh; vec3 d = agx(c * uExpo); vec2 w = vUv - .5; d *= 1. - uVignette * dot(w, w);
  d = pow(max(d, vec3(0.)), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy + fract(uT) * 91.7) - .5) * (1.6 / 255.); o = vec4(clamp(d, 0., 1.), 1.); }`;
  /* lueurs posées sur un plan (la table aux deux fils) : cercle d'une corde bloquée, bord de la zone possible près de la pointe.
     uG : les deux guides ; uL : longueurs ; uBl : corde bloquée ; uP : pointe et force de la butée ; uBord : demi-feuille, tension */
  const VS_LUEUR = `#version 300 es
uniform mat4 uM, uVP; out vec2 vQ; void main(){ vec2 p = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1.; vQ = p * vec2(200., 170.); gl_Position = uVP * uM * vec4(vQ, 0., 1.); }`;
  const FS_LUEUR = `#version 300 es
precision highp float; in vec2 vQ; out vec4 o; uniform vec4 uG; uniform vec2 uL, uBl; uniform vec3 uP; uniform vec4 uBord;
float trait(float d, float e){ float w = fwidth(d); return smoothstep(e + w, e, abs(d)) + .22 * exp(-abs(d) * .16); }
void main(){ vec3 c = vec3(0.); float feuille = step(abs(vQ.x), 119.) * step(abs(vQ.y), 119.), pres = length(vQ - uP.xy);
  for (int i = 0; i < 2; i++){ vec2 g = i == 0 ? uG.xy : uG.zw; float b = i == 0 ? uBl.x : uBl.y, r = i == 0 ? uL.x : uL.y; if (b > .01) c += vec3(1., .56, .20) * b * trait(length(vQ - g) - r, 1.3) * (.45 + .55 * exp(-pres * .012)) * mix(.25, 1., feuille); }
  if (uP.z > .01){ vec2 a = uG.xy - vQ, d = uG.zw - vQ; a /= length(a); d /= length(d); float q = a.x * d.y - d.x * a.y; vec2 t = vec2(-d.x, a.x) / (abs(q) < 1e-4 ? 1e-4 : q);
    float f = min(min(t.x, t.y) - .02, uBord.z - max(t.x, t.y)), mm = length(vec2(length(dFdx(vQ)), length(dFdy(vQ)))) * .7, k = f / max(length(vec2(dFdx(f), dFdy(f))), 1e-6) * mm, m = min(k, min(uBord.x - abs(vQ.x), uBord.y - abs(vQ.y)));
    c += vec3(1., .42, .12) * uP.z * (trait(m, .8) + .10 * step(m, 0.)) * exp(-pres * pres / 5200.); }
  // de l'ambre qui recouvre : lisible sur l'ivoire comme sur le noir
  float a = clamp(max(c.r, max(c.g, c.b)) * 1.25, 0., .94); o = vec4(.47, .14, .02, a); }`;
  // grains de poussière
  const VS_GRAIN = () => `#version 300 es
uniform mat4 uVP; uniform float uT, uTaille; uniform vec2 uFenetre; out float vI;
${GV.matieres.GLSL_PIECE}
${GV.matieres.GLSL_GABARIT}
float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
void main(){ float i = float(gl_VertexID); vec3 b = vec3(1500., 1500., 1500.); vec3 p = vec3(h(i), h(i + .37), h(i + .71)) * b; vec3 v = vec3(h(i + .13) - .5, h(i + .53) - .5, h(i + .91) - .62) * 9.;
  p += v * uT + vec3(sin(uT * .31 + i), cos(uT * .23 + i * 1.7), sin(uT * .19 + i * .7)) * 14.; p = mod(p, b) - vec3(750., 620., 700.); vI = gabarit(p) * (.35 + .65 * h(i + .2)); vec4 q = uVP * vec4(p, 1.); gl_Position = q; gl_PointSize = clamp(uTaille * (1.6 + 2.2 * h(i + .44)) / q.w, 1.6, 7.); if (vI < .05) gl_Position = vec4(2., 2., 2., 1.); }`;
  const FS_GRAIN = `#version 300 es
precision highp float; in float vI; out vec4 o; void main(){ vec2 p = gl_PointCoord * 2. - 1.; o = vec4(vec3(.42, .27, .13) * vI * smoothstep(1., 0., dot(p, p)), 0.); }`;

  const lesProgrammes = (C, MT = GV.matieres) => ({ corps: C.programme(MT.VS, MT.FS, 'atelier'), ombre: C.programme(VS_OMBRE, FS_RIEN, 'ombre'), moments: C.programme(VS_OMBRE, FS_MOMENTS, 'ciel'), flou: C.programme(null, FS_FLOU, 'flou'), rayons: C.programme(null, fsRayons(), 'rayons'), pose: C.programme(null, fsPose(), 'pose'), demi: C.programme(null, FS_DEMI, 'demi'), tirage: C.programme(null, fsTirage(), 'tirage'), grain: C.programme(VS_GRAIN(), FS_GRAIN, 'poussière'), lueur: C.programme(VS_LUEUR, FS_LUEUR, 'lueur') });
  /* L'atelier. Les corps se rangent d'eux-mêmes : ceux qui n'ont pas bougé depuis quelques images rejoignent la couche immobile
     (sauf vif: true, comme la feuille dont le dessin change), les autres sont redessinés. Caméra en mouvement : tout est tiré
     directement, sans couche. A.haute : lissage ×4 et ombre mobile à chaque image. */
  function Atelier(canvas, o) {
    o = o || {}; const C = VGL.creer(canvas, { antialias: false, depth: false, alpha: false, preserve: !!o.preserve, nom: 'graveur', perdu: o.perdu, restaure() { installer(); if (o.restaure) o.restaure(); } });
    if (!C) return null; const gl = C.gl, MT = GV.matieres; let P, piece, couches, T, corps = [], W = 0, H = 0, ombre, ombreV, ciel, ciel2, blanc, vide, K = null, image = 0;
    const tables = MT.tables(), etat = { fixes: -1, couche: null, vp: new Float32Array(16), calme: 0, vapeur: -99, version: 0, ombreV: -9, centre: null };
    const A = { C, gl, corps, fenetre: [0, -30], ombreCentre: [0, 0, -120], ombreRayon: 1150, expo: 1, rayons: 1, grains: 110, feuille: null, haute: false, etat };
    function carte(t) {
      const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, t, t);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tx, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t: tx, f, w: t };
    }
    function installer() {
      P = lesProgrammes(C);
      piece = MT.cuire(C, 128); couches = MT.couches(C, o.tailleMat || 1024); A.pret = couches.pret.then(() => { etat.version++; }); T = TIRAGE.creer(C, { niveaux: 4 }); blanc = C.texture(1, 1, { donnees: new Uint8Array([236, 226, 204, 255]) }); vide = gl.createVertexArray();
      ombre = carte(2048); ombreV = carte(1024); ciel = C.cible(256, 256, { format: 'rg16f', profondeur: true }); ciel2 = C.cible(256, 256, { format: 'rg16f' });
      K = null; W = H = 0; etat.version++; etat.fixes = -1; etat.vapeur = -99; etat.ombreV = -9; for (const c of corps) envoyer(c);
    }
    function envoyer(c) {
      const v = c.maille ? new Float32Array(c.maille.v) : c.V, i = c.maille ? new Uint32Array(c.maille.i) : c.I; c.V = v; c.I = i; c.maille = null; c.n = i.length;
      const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let k = 0; k < v.length; k += 13) for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], v[k + j]); b[j] = Math.max(b[j], v[k + j]); } c.boule = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2];
      c.vao = gl.createVertexArray(); gl.bindVertexArray(c.vao); c.b1 = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, c.b1); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); c.b2 = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.b2); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
      [[3, 0], [3, 3], [3, 6], [4, 9]].forEach(([k, d], j) => { gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, k, gl.FLOAT, false, 52, d * 4); }); gl.bindVertexArray(null);
    }
    // un corps rigide : maille + matrice que la machine met à jour ; q : { ombre, ciel } (porte-t-il ?), vif, fixe (dès la première image)
    A.ajouter = function (nom, maille, q) { const c = Object.assign({ nom, maille, M: X.un(), visible: true, ombre: true, ciel: false, chaud: 0, vif: false, fixe: false, repos: 0, av: null }, q); if (c.fixe) c.repos = 99; envoyer(c); corps.push(c); etat.version++; return c; };
    A.retirer = function (c) { const i = corps.indexOf(c); if (i < 0) return; corps.splice(i, 1); gl.deleteVertexArray(c.vao); gl.deleteBuffer(c.b1); gl.deleteBuffer(c.b2); etat.version++; };
    A.changer = function (c, maille) { gl.deleteVertexArray(c.vao); gl.deleteBuffer(c.b1); gl.deleteBuffer(c.b2); c.maille = maille; envoyer(c); etat.version++; };
    A.triangles = () => corps.reduce((s, c) => s + c.n / 3, 0);
    function multi(w, h) { const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl[{ rgba16f: 'RGBA16F', rgba32f: 'RGBA32F', rgba8: 'RGBA8' }[K.brut.format]], w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); return { f, c, d }; }
    function cibles(w, h) {
      if (w === W && h === H) return; if (K) { for (const c of [K.brut, K.base, K.sol, K.demi, K.vapeur]) C.liberer(c); if (K.m) { gl.deleteFramebuffer(K.m.f); gl.deleteRenderbuffer(K.m.c); gl.deleteRenderbuffer(K.m.d); } gl.deleteTexture(K.prof); }
      W = w; H = h; const w2 = (w + 1) >> 1, h2 = (h + 1) >> 1; K = { brut: C.cible(w, h, { format: 'rgba16f', profondeur: true }), base: C.cible(w, h, { format: 'rgba16f', filtre: 'proche' }), sol: C.cible(w, h, { format: 'rgba16f', filtre: 'proche' }), demi: C.cible(w2, h2, { format: 'rgba16f' }), vapeur: C.cible(Math.ceil(w / 4), Math.ceil(h / 4), { format: 'rgba16f' }), m: null };
      K.prof = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, K.prof); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, K.base.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, K.prof, 0); T.taille(w2, h2); etat.couche = null; etat.calme = 0; etat.vapeur = -99;
    }
    function lierEn(prog, nom, cible, tex, u) { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(cible, tex); if (prog.u[nom]) gl.uniform1i(prog.u[nom], u); }
    // hors du champ ? (boule englobante contre les six plans de la vue)
    let champ = null; const plans = (V) => [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, 2]].map(([s, i]) => { const p = [0, 1, 2, 3].map((k) => V[k * 4 + 3] + s * V[k * 4 + i]), l = Math.hypot(p[0], p[1], p[2]) || 1; return p.map((x) => x / l); });
    const dehors = (c) => { const m = c.M, b = c.boule, x = m[0] * b[0] + m[4] * b[1] + m[8] * b[2] + m[12], y = m[1] * b[0] + m[5] * b[1] + m[9] * b[2] + m[13], z = m[2] * b[0] + m[6] * b[1] + m[10] * b[2] + m[14]; for (const p of champ) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -b[3]) return true; return false; };
    function tirer(prog, garder) { for (const c of corps) { if (!c.visible || !garder(c) || (champ && dehors(c))) continue; if (champ) { if (c.double) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE); } gl.uniformMatrix4fv(prog.u.uM, false, c.M); if (prog.u.uSurbrillance) gl.uniform1f(prog.u.uSurbrillance, c.chaud); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); } gl.bindVertexArray(null); if (champ) gl.disable(gl.CULL_FACE); }
    const estFixe = (c) => c.repos > 24 && !c.vif, L = 2600;
    function lumiere(c0, R, w) { // vue du soleil, calée sur le texel pour ne pas trembler
      const S = MT.SOLEIL, pas = 2 * R / w, a = Math.round(dot(c0, MT.SU) / pas) * pas, b = Math.round(dot(c0, MT.SV) / pas) * pas, d = dot(c0, S), q = [0, 1, 2].map((i) => MT.SU[i] * a + MT.SV[i] * b + S[i] * d); return X.mul(X.ortho(R, R, 0, L * 2), X.vue([q[0] + S[0] * L, q[1] + S[1] * L, q[2] + S[2] * L], q, MT.SV)); }
    function ombrer(k, VP, garder) { gl.bindFramebuffer(gl.FRAMEBUFFER, k.f); gl.viewport(0, 0, k.w, k.w); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); C.utiliser(P.ombre, { uVP: VP }); tirer(P.ombre, garder); gl.disable(gl.POLYGON_OFFSET_FILL); }
    const VPC = X.mul(X.ortho(1000, 1000, 0, 1400), X.vue([0, 60, 420], [0, 60, 0], [0, 1, 0]));
    /* une image. cam : { oeil, VP, coin, dx, dy } de GV.camera ; sortie : cible ou null ; r : { photo } (tout redessiner, lissé) */
    A.rendre = function (cam, t, w, h, sortie, r) {
      if (C.perdu || !P.corps) return; const photo = !!(r && r.photo); cibles(w, h); image++;
      champ = null; gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true);
      // qui a bougé ?
      let sig = etat.version * 1e4; corps.forEach((c, i) => { let m = !c.av || c.chaud > .02; if (!m) for (let k = 0; k < 16; k++) if (Math.abs(c.av[k] - c.M[k]) > 1e-5) { m = true; break; } if (m) { if (c.repos < 90 || c.av) c.repos = c.fixe && !c.av ? 99 : 0; c.av = Float32Array.from(c.M); } else c.repos++; if (estFixe(c)) sig = (sig * 31 + (c.visible ? i + 1 : 0)) % 2147483647; });
      if (sig !== etat.fixes) { // les pièces fixes ont changé : leur ombre et leur clarté du ciel, une fois pour toutes
        etat.fixes = sig; etat.couche = null; etat.vapeur = -99; etat.VPO = lumiere([0, 90, -260], 1180, ombre.w); ombrer(ombre, etat.VPO, (c) => c.ombre && estFixe(c));
        gl.bindFramebuffer(gl.FRAMEBUFFER, ciel.f); gl.viewport(0, 0, 256, 256); gl.clearColor(1, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); C.utiliser(P.moments, { uVP: VPC }); tirer(P.moments, (c) => c.ciel);
        C.passe(P.flou, ciel2, { uS: ciel, uD: [1.15 / 256, 0] }); C.passe(P.flou, { f: ciel.f, w: 256, h: 256 }, { uS: ciel2, uD: [0, 1.15 / 256] }); gl.enable(gl.DEPTH_TEST);
      }
      let bouge = 0; for (let k = 0; k < 16; k++) bouge = Math.max(bouge, Math.abs(cam.VP[k] - etat.vp[k]) / (1 + Math.abs(cam.VP[k]))); etat.vp.set(cam.VP); etat.calme = bouge > 1e-6 ? 0 : etat.calme + 1;
      if (etat.calme === 0) etat.couche = null;
      // l'ombre des pièces mobiles, serrée sur ce qu'on regarde
      if (A.haute || photo || image - etat.ombreV >= 2 || etat.calme === 0) { etat.ombreV = image; etat.R = A.ombreRayon; etat.VPV = lumiere(A.ombreCentre, etat.R, ombreV.w); ombrer(ombreV, etat.VPV, (c) => c.ombre && !estFixe(c)); }
      const souffle = .955 + .045 * Math.sin(t * .21 + Math.sin(t * .13) * 1.7), pasV = 2 * etat.R / ombreV.w, flouV = 5 / (2 * etat.R) + 1.2 / ombreV.w, lisse4 = A.haute || photo;
      const Q = P.corps, regler = (mode, prises) => { gl.useProgram(Q.p); C.utiliser(Q, Object.assign({ uVP: cam.VP, uOeil: cam.oeil, uT: t, uFenetre: A.fenetre, uVPOmbre: etat.VPO, uVPOmbreV: etat.VPV, uVPCiel: VPC, uTexOmbre: 2 * 1180 / ombre.w, uFlou: 5 / 2360 + 1.2 / ombre.w, uFlouV: flouV, uSouffle: mode === 1 ? 1 : souffle, uMode: mode, uPrises: prises }, tables));
        lierEn(Q, 'uMat', gl.TEXTURE_2D_ARRAY, couches.tex, 8); lierEn(Q, 'uPiece', gl.TEXTURE_CUBE_MAP, piece, 9); lierEn(Q, 'uOmbre', gl.TEXTURE_2D, ombre.t, 10); lierEn(Q, 'uCiel', gl.TEXTURE_2D, ciel.t, 11); lierEn(Q, 'uFeuille', gl.TEXTURE_2D, A.feuille || blanc.t, 12); lierEn(Q, 'uOmbreV', gl.TEXTURE_2D, ombreV.t, 13); };
      const vider = (f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.clearColor(.012, .008, .005, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
      const resoudre = (de, vers, masque) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, de); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, vers); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, masque, gl.NEAREST); };
      if (lisse4 && !K.m || etat.calme >= 3 && !etat.couche && !K.m) K.m = multi(w, h);
      champ = plans(cam.VP);
      // caméra posée : on cuit la couche immobile (en deux tirages lissés ×4), une seule fois
      if (etat.calme >= 3 && !etat.couche && !photo) {
        for (const [mode, vers] of [[0, K.base], [1, K.sol]]) { regler(mode, 12); vider(K.m.f); if (mode) { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } tirer(Q, estFixe); resoudre(K.m.f, vers.f, gl.COLOR_BUFFER_BIT | (mode ? 0 : gl.DEPTH_BUFFER_BIT)); }
        etat.couche = true; if (!lisse4) { gl.deleteFramebuffer(K.m.f); gl.deleteRenderbuffer(K.m.c); gl.deleteRenderbuffer(K.m.d); K.m = null; }
      }
      const but = lisse4 ? K.m.f : K.brut.f; champ = plans(cam.VP);
      if (etat.couche && !photo) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, but); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.ALWAYS); C.utiliser(P.pose, { uInv: inverse(cam.VP), uVPOmbreV: etat.VPV, uFlouV: flouV, uSouffle: souffle }); lierEn(P.pose, 'uBase', gl.TEXTURE_2D, K.base.t, 8 - 5); lierEn(P.pose, 'uSol', gl.TEXTURE_2D, K.sol.t, 4); lierEn(P.pose, 'uProf', gl.TEXTURE_2D, K.prof, 5); lierEn(P.pose, 'uOmbreV', gl.TEXTURE_2D, ombreV.t, 13); C.plein(); gl.depthFunc(gl.LEQUAL);
        regler(2, 5); tirer(Q, (c) => !estFixe(c) && !c.vif);
        // la profondeur gardée est celle d'un échantillon voisin, pas du centre du pixel : vue de biais, l'erreur dépasse
        // l'épaisseur de la feuille, qui passerait sous le plateau. On l'avance d'autant (décalage selon la pente).
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1.5, -2); tirer(Q, (c) => !estFixe(c) && c.vif); gl.disable(gl.POLYGON_OFFSET_FILL);
      } else { vider(but); regler(2, photo ? 12 : 5); tirer(Q, (c) => !estFixe(c)); tirer(Q, estFixe); }
      champ = null;
      if (A.lueur && (A.lueur.uBl[0] > .01 || A.lueur.uBl[1] > .01 || A.lueur.uP[2] > .01)) { gl.depthMask(false); C.melange('alpha'); C.utiliser(P.lueur, Object.assign({ uVP: cam.VP }, A.lueur)); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null); C.melange(null); gl.depthMask(true); }
      if (A.grains) { gl.depthMask(false); C.melange('add'); C.utiliser(P.grain, { uVP: cam.VP, uT: t, uTaille: h * 1.3, uFenetre: A.fenetre }); gl.bindVertexArray(vide); gl.drawArrays(gl.POINTS, 0, A.grains); gl.bindVertexArray(null); C.melange(null); gl.depthMask(true); }
      if (lisse4) { resoudre(K.m.f, K.brut.f, gl.COLOR_BUFFER_BIT); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (image - etat.vapeur > (etat.calme ? 40 : 2) || photo) { etat.vapeur = image; gl.useProgram(P.rayons.p); lierEn(P.rayons, 'uOmbre', gl.TEXTURE_2D, ombre.t, 10); C.passe(P.rayons, K.vapeur, { uOeil: cam.oeil, uCoin: cam.coin, uDx: cam.dx, uDy: cam.dy, uFenetre: A.fenetre, uVPOmbre: etat.VPO }); }
      C.passe(P.demi, K.demi, { uS: K.brut }); const halo = T.halo(K.demi);
      C.passe(P.tirage, sortie || null, { uS: K.brut, uDemi: K.demi, uHalo: halo, uVapeur: K.vapeur, uTx: [1 / w, 1 / h], uTv: [1 / K.vapeur.w, 1 / K.vapeur.h], uLisse: lisse4 ? 0 : 1, uK: .062 * A.rayons, uKh: .055 / 5, uExpo: A.expo, uT: t, uVignette: .55 });
    };
    A.lierFeuille = (tex) => { A.feuille = tex; };
    A.detruire = () => { try { T.liberer(); C.toutLiberer(); const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (e) { /* déjà perdu */ } };
    installer(); return A;
  }

  /* ═════════ le décor commun : plancher, mur, plinthe ═════════ */
  function decor(A) {
    const m = new Maille(); m.plan(-2300, -2600, 2600, 1700, -930, 'parquet');
    const M = GV.matieres.M.mur.i, b = m.n; [[-2300, -930], [2600, -930], [2600, 2136], [-2300, 2136]].forEach(([x, z]) => m.sommet([x, 1700, z], [0, -1, 0], [1, 0, 0], x, z, M, 1)); m.face(b, b + 1, b + 2); m.face(b, b + 2, b + 3);
    for (const [x, s] of [[-2300, 1], [2600, -1]]) { const q = m.n; [[-2600, -930], [1700, -930], [1700, 2136], [-2600, 2136]].forEach(([y, z]) => m.sommet([x, y, z], [s, 0, 0], [0, 1, 0], y, z, M, 1)); if (s > 0) { m.face(q, q + 1, q + 2); m.face(q, q + 2, q + 3); } else { m.face(q, q + 2, q + 1); m.face(q, q + 3, q + 2); } m.boite(x, -450, -930, 12, 2150, 130, 'noyer', { biseau: 6 }); }
    m.boite(150, 1690, -930, 2450, 12, 130, 'noyer', { biseau: 6 });
    // au mur : des dessins encadrés, une étagère avec des livres, des flacons et une lampe allumée
    const face = (x, z, f) => m.dans(X.repere([x, 1690, z], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => f());
    [[-880, 400, 150, 0], [-330, 470, 190, 1], [215, 415, 145, 2], [-1540, 430, 200, 3], [1800, 440, 190, 2]].forEach(([x, z, r, k]) => face(x, z, () => {
      m.dalle(Maille.rect(0, 0, r, r, 3, 2), [[0, 0], [0, 14], [4, 19], [10, 21], [15, 18], [20, 17], [26, 12]], 'noyer', { matDessus: 'noir' }); m.dalle(Maille.rect(0, 0, r - 22, r - 22, 1, 1), [[0, 11], [0, 14.4], [4, 14.8]], 'vieux', { dessus: false });
      const e = r - 27, M = GV.matieres.M.gravure.i, b = m.n, u = (k % 2) * .5, v = (k >> 1) * .5; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([p, q]) => m.sommet([p * e, q * e, 12.6], [0, 0, 1], [1, 0, 0], u + (p + 1) * .25, v + (1 - q) * .25, M, 1)); m.face(b, b + 1, b + 2); m.face(b, b + 2, b + 3); }));
    const zE = 255; m.boite(1000, 1590, zE - 26, 460, 108, 26, 'noyer', { biseau: 5 }); for (const x of [640, 1360]) m.boite(x, 1640, zE - 170, 9, 56, 146, 'noyer', { biseau: 3 });
    const poser = (x, y, f) => m.dans(X.pos([x, y, zE]), () => f()), flacon = (x, y, k, mat) => poser(x, y, () => { m.tour([[0, 0], [30, 0], [34, 3], [35, 8], [35, 74], [31, 88], [16, 98], [12, 104], [12, 122], [15, 124], [15, 130], [0, 130]].map(([a, b]) => [a * k, b * k]), 28, mat || 'verre', { creux: false }); m.tour([[10, 128], [12, 129], [13, 146], [0, 148]].map(([a, b]) => [a * k, b * k]), 18, 'tranche', { creux: false }); });
    flacon(1135, 1590, 1.05); flacon(1225, 1570, .8); flacon(1300, 1600, 1.25, 'ebene'); flacon(1395, 1585, .9);
    let xl = 580; [[34, 205, 'toile'], [26, 190, 'cuir'], [40, 226, 'cuir'], [30, 198, 'toile'], [24, 214, 'ebene'], [36, 186, 'cuir']].forEach(([l, h, c]) => { m.boite(xl + l / 2, 1600, zE, l / 2 - .6, 66, h, c, { biseau: 4 }); m.boite(xl + l / 2, 1598, zE + 3, l / 2 - 5, 66.4, h - 1, 'tranche', { biseau: 1 }); for (const z of [.16, .22, .8]) m.boite(xl + l / 2, 1600, zE + h * z, l / 2 - .3, 66.6, 2.4, 'vieux', { biseau: .5 }); xl += l; });
    const La = GV.matieres.LAMPE; poser(La[0], La[1], () => { m.tour([[46, 0], [48, 4], [40, 9], [20, 15], [15, 24], [26, 33], [36, 42], [35, 52], [22, 60], [13, 63], [17, 68], [17, 76]], 40, 'laiton'); m.tour([[14, 76], [22, 84], [28, 98], [25, 116], [16, 138], [13, 170], [13.5, 184]], 32, 'lampe', { creux: false }); });
    return A.ajouter('decor', m, { ombre: false, fixe: true });
  }

  /* ═════════ ce que tous les bancs font pareil ═════════
     o : { vues, trajet, vue, mecanique(dt), placer(dt), viser(x, y) → cible | null, prendre(m) (false : laisse la caméra), mener(m, dt),
     lacher(m, annule), toucher(m), restaure() }. Rend S : l'atelier, la caméra, les mains, la feuille et le contrat commun. */
  function socle(hote, ctx, o) {
    const cv = ctx.toile || document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none'; hote.appendChild(cv);
    const N = ctx.noyau || GV.noyau, S = { cv, mains: new Map(), outil: { largeur: .3, couleur: '#1d2a5a' }, support: { rendu: 'ivoire', largeur: 240, hauteur: 240 }, morceaux: [], tr: null, pret: false, tv: 0, l: 2, h: 2, dpr: 1, touche: 0 }; let mort = false, actif = true, tap = { t: 0, x: 0, y: 0 };
    S.dire = (nom, d) => { if (ctx.evenement && S.pret) ctx.evenement(nom, d); };
    const niveau = () => (ctx.qualite && ctx.qualite.niveau) || 'auto', preparer = () => { S.tr = (GV.trait || N.traitSimple).creer(GV.trait ? S.A.C : S.A.gl, { taille: niveau() === 'eco' || niveau() === 'moyenne' ? 2048 : Math.min(S.l, S.h) * S.dpr > 1300 ? 4096 : 2048, support: S.support, outil: S.outil }); };
    S.A = Atelier(cv, { restaure() { if (GV.trait && GV.trait.oublier) GV.trait.oublier(S.A.C); preparer(); for (const q of S.morceaux) S.tr.ajouter(q.p, q.outil); if (o.restaure) o.restaure(); } }); if (!S.A) return null;
    const cam = S.cam = GV.camera.creer(o.vues, { marges: ctx.marges }); cam.aller(o.vue, 0); if (o.trajet && !ctx.reduit) cam.flaner(o.trajet);
    S.poser = (p, outil) => { if (!p.length) return; const d = S.morceaux[S.morceaux.length - 1]; S.tr.ajouter(p, outil); if (d && d.outil === outil && d.p.length < 60000) { const q = new Float32Array(d.p.length + p.length); q.set(d.p); q.set(p, d.p.length); d.p = q; } else S.morceaux.push({ p, outil }); };
    S.points = () => N.joindre(S.morceaux.map((q) => q.p)); S.effacer = () => { S.morceaux = []; if (!S.tr) preparer(); S.tr.effacer(); S.tr.regler({ support: S.support, outil: S.outil }); };
    S.habiller = (rendu) => { S.support = Object.assign({}, S.support, { rendu }); };
    S.rendu = (v) => { S.habiller(v); S.tr.regler({ support: S.support }); S.dire('etat'); };
    const enHaute = () => niveau() === 'haute' || (niveau() === 'auto' && ((ctx.qualite && ctx.qualite.echelle) || 1) > .9), echelle = () => Math.min(S.dpr, 2, Math.sqrt((niveau() === 'eco' ? 7e5 : niveau() === 'moyenne' ? 1.2e6 : 1.9e6) / (S.l * S.h))) * ((ctx.qualite && ctx.qualite.echelle) || 1);
    function rendre(W, H, sortie, r) { const c = cam.courante, u = borne((c.d - 420) / 1500, 0, 1), s = u * u * (3 - 2 * u), A = S.A; A.ombreRayon = melange(300, 1180, s); A.ombreCentre = [melange(c.c[0] * .5, 0, s), melange(c.c[1] * .5, 90, s), melange(borne(c.c[2], -700, 230), -260, s)]; A.rayons = melange(.12, 1, s); { const e = (o.expoVue && o.expoVue[cam.vue]) || o.expo || (cam.vue === 'feuille' ? 1.1 : 1.25); S.expo = S.expo ? S.expo + (e - S.expo) * .04 : e; A.expo = S.expo; } A.haute = enHaute(); A.lierFeuille(S.tr.texture()); A.rendre(cam, S.tv, W, H, sortie, r); }
    S.image = (t, dt) => { if (mort || !actif || S.A.C.perdu) return; dt = Math.min(dt || 0, .1); S.tv += dt; S.touche += dt; for (const m of S.mains.values()) if (m.mode === 'tire') o.mener(m, dt); o.mecanique(dt); o.placer(dt); cam.avancer(dt); const k = echelle(), W = Math.max(2, Math.round(S.l * k)), H = Math.max(2, Math.round(S.h * k)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } rendre(W, H, null); };
    S.taille = (a, b, c) => { S.l = Math.max(2, a); S.h = Math.max(2, b); S.dpr = c || 1; cam.taille(S.l, S.h); cam.marges = ctx.marges || cam.marges; };
    S.actif = (v) => { actif = !!v; if (!v) { for (const m of S.mains.values()) if (m.mode === 'tire') o.lacher(m, true); S.mains.clear(); } };
    S.detruire = () => { mort = true; if (S.tr && S.tr.detruire) S.tr.detruire(); S.A.detruire(); cv.remove(); };
    S.photo = async (la) => { if (cam.vue === 'feuille' && !cam.promenade && S.tr.photo) return S.tr.photo(la || 3000); const W = Math.min(la || 2400, S.A.C.caps.maxTexture, 4096), H = Math.round(W * S.h / S.l), K2 = S.A.C.cible(W, H, { format: 'rgba8' }); rendre(W, H, K2, { photo: true }); const px = S.A.C.lire(K2), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); S.A.C.liberer(K2); return c; };
    S.vue = (v) => { if (v) { cam.aller(v, ctx.reduit ? 0 : 2); S.dire('etat'); } return cam.promenade ? '' : cam.vue; };
    S.promener = () => { if (cam.promenade) cam.figer(); else if (o.trajet) cam.flaner(o.trajet); };
    // les doigts : chacun son pointeur ; un doigt posé ailleurs que sur une commande mène la caméra
    const lieu = (ev) => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    const bas = (ev) => { const [x, y] = lieu(ev); S.touche = 0; try { cv.setPointerCapture(ev.pointerId); } catch (_) { /* sans importance */ } const v = o.viser(x, y), m = { id: ev.pointerId, x, y, x0: x, y0: y, t0: ev.timeStamp, cible: v, mode: 'camera' }; if (cam.promenade) { cam.figer(); S.dire('etat'); } if (v && o.prendre(m) !== false) m.mode = 'tire'; S.mains.set(ev.pointerId, m); };
    const bouge = (ev) => { const m = S.mains.get(ev.pointerId); if (!m) return; S.touche = 0; const [x, y] = lieu(ev), dx = x - m.x, dy = y - m.y; m.x = x; m.y = y; if (m.mode !== 'camera') return; const c = [...S.mains.values()].filter((q) => q.mode === 'camera');
      if (c.length === 1) { if (cam.vue === 'feuille') cam.glisser(dx, dy); else cam.tourner(dx / S.l * 3.2, dy / S.h * 2.4); } else if (c.length === 2) { const p = c[0] === m ? c[1] : c[0], a = Math.hypot(x - p.x, y - p.y), b = Math.hypot(x - dx - p.x, y - dy - p.y); if (b > 8) cam.zoomer(a / b); cam.glisser(dx / 2, dy / 2); } };
    const haut = (ev) => { const m = S.mains.get(ev.pointerId); if (!m) return; S.mains.delete(ev.pointerId); S.touche = 0; const n = m.t1 = ev.timeStamp, court = ev.type !== 'pointercancel' && n - m.t0 < 320 && Math.hypot(m.x - m.x0, m.y - m.y0) < 9; if (m.mode === 'tire') o.lacher(m, ev.type === 'pointercancel'); if (court) { if (m.cible) { if (o.toucher) o.toucher(m); } else if (n - tap.t < 380 && Math.hypot(tap.x - m.x, tap.y - m.y) < 40) { cam.recentrer(); tap.t = 0; } else tap = { t: n, x: m.x, y: m.y }; } S.dire('etat'); };
    cv.addEventListener('pointerdown', bas); cv.addEventListener('pointermove', bouge); cv.addEventListener('pointerup', haut); cv.addEventListener('pointercancel', haut); cv.addEventListener('wheel', (ev) => { ev.preventDefault(); cam.zoomer(Math.exp(-ev.deltaY * .0012)); }, { passive: false });
    S.rendus = () => { const R = N.RENDUS || {}; return Object.keys(R).map((k) => ({ id: k, nom: R[k].nom })); };
    S.ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    S.taille(hote.clientWidth || 390, hote.clientHeight || 844, globalThis.devicePixelRatio || 1); return S;
  }

  // le même contrat, sans rien (pas de WebGL 2)
  function vide() { const f = () => {}; return { taille: f, image: f, regler: f, reglages: () => [], prereglages: () => [], appliquer: f, etat: () => null, restaurer: f, actif: f, photo: () => Promise.resolve(document.createElement('canvas')), detruire: f }; }

  /* tout ce que l'atelier compile à l'ouverture, pour le préparer d'avance (VGL.preparer) */
  const programmes = (C) => { lesProgrammes(C); GV.matieres.programmes(C); if (GV.trait) GV.trait.programmes(C); };
  GV.machines = { programmes, vide, socle, pieces: P, X, Maille, Atelier, decor, sub, dot, cx, n3 };
})();

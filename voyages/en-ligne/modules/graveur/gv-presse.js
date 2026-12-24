/* Le Graveur à deux mains — gv-presse.js : la presse, l'établi, la feuille qui se soulève, en volume. Pose GV.presse.
   Dépend de ../gl/gl.js, gv-cuivre.js. Aucune bibliothèque : géométries tournées ou balayées, un nuanceur par matière.
   Repère (mm) : x droite, y fond, z haut ; z = 0 : dessus du plateau de la presse. Le plateau coulisse selon x entre les deux
   cylindres (axes selon y, x = 0). Roulement sans glissement : avance du plateau = rayon du cylindre × angle de la roue.

   La feuille (et le lange) sont des surfaces développables : une ligne de contact avance, et au-delà le papier suit un profil
   intégré depuis son angle (x' = cos θ, z' = sin θ). Aucune longueur ne change : c'est du papier, pas un voile élastique.

   const sc = GV.presse.creer(C, plaque)   sc.dessiner(etat, camera, w, h)   sc.liberer() */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;

  /* ───────── petite algèbre ───────── */
  const V = {
    n: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    p: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], s: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  };
  function mult(a, b) { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) r[c * 4 + l] = a[l] * b[c * 4] + a[4 + l] * b[c * 4 + 1] + a[8 + l] * b[c * 4 + 2] + a[12 + l] * b[c * 4 + 3]; return r; }
  const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const trans = (x, y, z) => { const m = new Float32Array(ID); m[12] = x; m[13] = y; m[14] = z; return m; };
  const echelle = (s) => { const m = new Float32Array(ID); m[0] = m[5] = m[10] = s; return m; };
  function tourne(axe, a) { const c = cos(a), s = sin(a), m = new Float32Array(ID); if (axe === 'x') { m[5] = c; m[6] = s; m[9] = -s; m[10] = c; } else if (axe === 'y') { m[0] = c; m[2] = -s; m[8] = s; m[10] = c; } else { m[0] = c; m[1] = s; m[4] = -s; m[5] = c; } return m; }
  const chaine = (...ms) => ms.reduce(mult);
  function regard(o, c, haut) { const z = V.n(V.s(o, c)), x = V.n(V.x(haut || [0, 0, 1], z)), y = V.x(z, x); return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.p(x, o), -V.p(y, o), -V.p(z, o), 1]), x, y, z }; }
  function perspective(f, a, n, l) { const k = 1 / Math.tan(f / 2), m = new Float32Array(16); m[0] = k / a; m[5] = k; m[10] = (l + n) / (n - l); m[11] = -1; m[14] = 2 * l * n / (n - l); return m; }
  function ortho(r, n, l) { const m = new Float32Array(16); m[0] = m[5] = 1 / r; m[10] = -2 / (l - n); m[14] = -(l + n) / (l - n); m[15] = 1; return m; }

  /* ───────── géométries : sommets [pos 3, normale 3, uv 2 (mm)] ───────── */
  class Forme {
    constructor() { this.v = []; this.i = []; }
    s(p, n, u, w) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u || 0, w || 0); return this.v.length / 8 - 1; }
    quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
    plus(f, m) { const k = this.v.length / 8; m = m || ID; for (let j = 0; j < f.v.length; j += 8) { const p = f.v.slice(j, j + 8), q = [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]), n = V.n([0, 1, 2].map((r) => m[r] * p[3] + m[4 + r] * p[4] + m[8 + r] * p[5])); this.v.push(...q, ...n, p[6], p[7]); } for (const x of f.i) this.i.push(x + k); return this; }
  }
  // boîte biseautée centrée
  function boite(lx, ly, lz, b) {
    const f = new Forme(), h = [lx / 2, ly / 2, lz / 2]; b = Math.min(b == null ? 1 : b, ...h.map((x) => x * .9));
    const face = (n, u, v, d, a, c, w0, h0) => { const P = (x, y) => [0, 1, 2].map((k) => n[k] * d + u[k] * x + v[k] * y); const s = [[-a, -c], [a, -c], [a, c], [-a, c]].map(([x, y]) => f.s(P(x, y), n, x, y)); f.quad(...s); };
    const ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let k = 0; k < 3; k++) for (const s of [1, -1]) { const n = ax[k].map((x) => x * s), u = ax[(k + 1) % 3], v = ax[(k + 2) % 3].map((x) => x * s); face(n, u, v, h[k], h[(k + 1) % 3] - b, h[(k + 2) % 3] - b); }
    // biseaux des douze arêtes, puis huit coins
    for (let k = 0; k < 3; k++) { const a = (k + 1) % 3, c = (k + 2) % 3; for (const s of [1, -1]) for (const t of [1, -1]) { const n = [0, 0, 0]; n[a] = s * .7071; n[c] = t * .7071; const P = (e, w) => { const p = [0, 0, 0]; p[k] = e * (h[k] - b); p[a] = s * (h[a] - (w ? b : 0)); p[c] = t * (h[c] - (w ? 0 : b)); return p; }; const q = [f.s(P(-1, 0), n), f.s(P(1, 0), n), f.s(P(1, 1), n), f.s(P(-1, 1), n)]; if (s * t > 0) f.quad(...q); else f.quad(q[3], q[2], q[1], q[0]); } }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { const n = V.n([x, y, z]), q = [f.s([x * h[0], y * (h[1] - b), z * (h[2] - b)], n), f.s([x * (h[0] - b), y * h[1], z * (h[2] - b)], n), f.s([x * (h[0] - b), y * (h[1] - b), z * h[2]], n)]; if (x * y * z > 0) f.i.push(q[0], q[1], q[2]); else f.i.push(q[0], q[2], q[1]); }
    return f;
  }
  // pièce tournée : profil [[rayon, z], …] autour de z ; vif : cassures nettes au-delà de cet angle
  function tour(prof, n) {
    const f = new Forme(); n = n || 40;
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], L = Math.hypot(r1 - r0, z1 - z0); if (L < 1e-6) continue;
      const nn = (a, b) => V.n([b[1] - a[1], 0, -(b[0] - a[0])]);
      const m = nn(prof[k], prof[k + 1]); let na = m, nb = m;
      if (k > 0) { const q = nn(prof[k - 1], prof[k]); if (V.p(q, m) > .72) na = V.n([q[0] + m[0], 0, q[2] + m[2]]); }
      if (k < prof.length - 2) { const q = nn(prof[k + 1], prof[k + 2]); if (V.p(q, m) > .72) nb = V.n([q[0] + m[0], 0, q[2] + m[2]]); }
      let a0 = -1, b0 = -1;
      for (let j = 0; j <= n; j++) { const t = j / n * TAU, c = cos(t), s = sin(t), a = f.s([r0 * c, r0 * s, z0], [na[0] * c, na[0] * s, na[2]], t * 40, z0), b = f.s([r1 * c, r1 * s, z1], [nb[0] * c, nb[0] * s, nb[2]], t * 40, z1); if (j) f.quad(a0, a, b, b0); a0 = a; b0 = b; }
    }
    return f;
  }
  // arrondi entre deux points d'un profil
  const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / n; return [Math.max(0, cx + r * cos(a)), cz + r * sin(a)]; });
  // barre de section rectangulaire chanfreinée, balayée le long d'un chemin du plan (x, z) ; l : largeur, e : épaisseur selon y
  function balayer(ch, l, e, ferme) {
    const f = new Forme(), n = ch.length, b = Math.min(l, e) * .26, W = typeof l === 'function' ? l : () => l;
    const sec = (w) => { const h = w / 2, d = e / 2; return [[-h + b, -d], [h - b, -d], [h, -d + b], [h, d - b], [h - b, d], [-h + b, d], [-h, d - b], [-h, -d + b]]; };
    const R = []; for (let k = 0; k < n; k++) { const a = ch[ferme ? (k - 1 + n) % n : Math.max(0, k - 1)], c = ch[ferme ? (k + 1) % n : Math.min(n - 1, k + 1)], L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; R.push({ p: ch[k], q: [-(c[1] - a[1]) / L, (c[0] - a[0]) / L], s: sec(W(k / (n - 1))) }); }
    const m = ferme ? n : n - 1;
    for (let j = 0; j < 8; j++) { let a0, b0; for (let k = 0; k <= m; k++) { const r = R[k % n], A = r.s[j], B = r.s[(j + 1) % 8], dn = V.n([B[1] - A[1], -(B[0] - A[0]), 0]), nn = [r.q[0] * dn[0], dn[1], r.q[1] * dn[0]], P = (S) => [r.p[0] + r.q[0] * S[0], S[1], r.p[1] + r.q[1] * S[0]]; const a = f.s(P(A), nn, k * 8, A[1]), c = f.s(P(B), nn, k * 8, B[1]); if (k) f.quad(a0, b0, c, a); a0 = a; b0 = c; } }
    if (!ferme) for (const [r, sg] of [[R[0], -1], [R[n - 1], 1]]) { const t = [r.q[1] * sg, 0, -r.q[0] * sg], ids = r.s.map((S) => f.s([r.p[0] + r.q[0] * S[0], S[1], r.p[1] + r.q[1] * S[0]], t)); for (let k = 1; k < 7; k++) f.i.push(ids[0], sg > 0 ? ids[k + 1] : ids[k], sg > 0 ? ids[k] : ids[k + 1]); }
    return f;
  }
  function courbe(pts, n) { const r = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = (a) => .5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t); r.push([f(0), f(1)]); } } r.push(pts[pts.length - 1]); return r; }
  function tore(R, r, n, m) { return tour(arc(R, 0, r, -Math.PI / 2, Math.PI * 1.5, m || 12), n || 64); }
  const couche = tourne('x', -Math.PI / 2);                              // axe z → axe y

  /* ───────── l'inventaire de la presse ───────── */
  const RH = 48, RB = 40, EP = 14, JEU = 6.2, Y = 214, SOL = -EP - 2 * RB - 22, ROUE_Y = -Y - 62, ROUE_Z = JEU + RH;
  function pieces() {
    const G = {}; const g = (nom, mat, f, m) => { (G[nom] || (G[nom] = { mat, f: new Forme() })).f.plus(f, m); };
    // plateau d'acier, coulissant
    g('plateau', 'ACIER', boite(1180, 330, EP, 2), trans(0, 0, -EP / 2));
    // cylindres
    const cyl = (r) => tour([[0, -186], [17, -186], [17, -172], [r - 2, -172], [r, -170], [r, 170], [r - 2, 172], [17, 172], [17, 186], [0, 186]], 72);
    g('haut', 'ACIER', cyl(RH), couche); g('bas', 'ACIER', cyl(RB), couche);
    // flasques de fonte : une arche, ses pieds, un anneau d'ornement
    const jambe = courbe([[-182, SOL + 9], [-150, SOL + 20], [-112, -62], [-86, -8], [-80, 54], [-70, 118], [-40, 158], [0, 172]], 9);
    const arche = jambe.concat(jambe.slice(0, -1).reverse().map(([x, z]) => [-x, z]));
    for (const s of [-1, 1]) {
      const m = trans(0, s * Y, 0);
      g('fonte', 'FONTE', balayer(arche, 25, 26), m);
      g('fonte', 'FONTE', boite(410, 34, 18, 4), trans(0, s * Y, SOL + 9));
      g('fonte', 'FONTE', balayer(courbe([[-120, SOL + 16], [-60, SOL + 34], [0, SOL + 40], [60, SOL + 34], [120, SOL + 16]], 7), 13, 18), m);
      g('fonte', 'FONTE', boite(62, 34, 62, 5), trans(0, s * Y, ROUE_Z)); g('fonte', 'FONTE', boite(150, 24, 17, 4), trans(0, s * Y, ROUE_Z));
      g('fonte', 'FONTE', boite(58, 34, 52, 5), trans(0, s * Y, -EP - RB)); g('fonte', 'FONTE', boite(190, 22, 15, 4), trans(0, s * Y, -EP - RB));
      g('fonte', 'FONTE', tore(17, 4.5, 40, 10), chaine(trans(0, s * Y, 126), couche));
      // chapeaux de palier, vis de pression, boulons
      g('laiton', 'LAITON', tour([[0, 9], [14, 9], [19, 5], [21, 0], [21, -4]].reverse(), 36), chaine(trans(0, s * (Y + 17), ROUE_Z), tourne('x', -s * Math.PI / 2)));
      g('laiton', 'LAITON', tour([[0, 8], [12, 8], [16, 4], [18, 0], [18, -4]].reverse(), 36), chaine(trans(0, s * (Y + 17), -EP - RB), tourne('x', -s * Math.PI / 2)));
      const fil = [[8, 84]]; for (let z = 88; z < 236; z += 4) fil.push([8.6, z], [7, z + 2]); fil.push([8, 236], [0, 236]);
      g('acier', 'ACIER', tour(fil, 24), m);
      g('laiton', 'LAITON', tour([[10, 182], [23, 182], [26, 185], [26, 191], [22, 195], [15, 197], [13, 206], [9, 208]], 36), m);
      g('laiton', 'LAITON', tour([[0, -74], [5, -73], [8.5, -67], [5, -60], [4.4, -52], [4.4, 52], [5, 60], [8.5, 67], [5, 73], [0, 74]], 20), chaine(trans(0, s * Y, 232), tourne('z', s * .5), tourne('y', Math.PI / 2)));
      for (const x of [-172, 172]) g('laiton', 'LAITON', tour([[8, 0], [8, 3], [6.5, 5.5], [3, 7], [0, 7.4]], 6), trans(x, s * Y, SOL + 18));
    }
    // entretoises
    for (const [x, z] of [[-128, -84], [128, -84], [0, 172]]) g('fonte', 'FONTE', tour([[0, -Y], [8, -Y], [8, -40], [11, -34], [11, 34], [8, 40], [8, Y], [0, Y]], 24), chaine(trans(x, 0, z), couche));
    // tréteaux du plateau
    for (const x of [-470, 470]) {
      for (const s of [-1, 1]) { g('fonte', 'FONTE', balayer(courbe([[x - 46, SOL + 6], [x - 26, SOL + 34], [x - 9, -58], [x, -EP - 20], [x + 9, -58], [x + 26, SOL + 34], [x + 46, SOL + 6]], 6), 14, 16), trans(0, s * 184, 0)); g('fonte', 'FONTE', boite(112, 22, 10, 3), trans(x, s * 184, SOL + 5)); }
      g('acier', 'ACIER', tour([[0, -184], [6, -184], [6, -168], [13, -166], [13, 166], [6, 168], [6, 184], [0, 184]], 28), chaine(trans(x, 0, -EP - 13), couche));
    }
    // la roue : moyeu, six rais effilés, jante, boules de laiton ; une poignée de noyer
    const R = 158, ext = 212;
    g('roue', 'FONTE', tour([[0, -17], [30, -17], [34, -13], [34, 13], [30, 17], [0, 17]], 40), couche);
    g('roue', 'FONTE', tore(R, 8.5, 90, 14), couche);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, m = chaine(tourne('y', a), ID); g('roue', 'FONTE', tour([[11, 26], [8.4, 60], [7, R], [6.2, ext - 8], [0, ext - 8]], 18), m); g('roueL', 'LAITON', tour([[7.5, ext - 14], [9, ext - 11], [7.5, ext - 8]].concat(arc(0, ext, 11.5, -.8, Math.PI / 2, 10)), 24), m); g('roueL', 'LAITON', tour([[13, 34], [15, 36], [15, 40], [11, 43]], 24), m); }
    g('roueL', 'LAITON', tour([[0, 9], [10, 9], [16, 5], [19, 0], [19, -3]].reverse(), 36), chaine(trans(0, -17, 0), tourne('x', Math.PI / 2)));
    g('acier', 'ACIER', tour([[0, -40], [12, -40], [12, 40], [0, 40]], 24), chaine(trans(0, -Y - 38, ROUE_Z), couche));
    // établi
    g('etabli', 'BOIS', boite(2600, 1100, 44, 5), trans(0, 40, SOL - 22));
    // l'établi garni : pot de grès et son encre, spatule, burins au repos, loupe, bougeoir, piles de papier
    const pose = (x, y, a, z) => chaine(trans(x, y, SOL + (z || 0)), tourne('z', a || 0)), couche_ = (x, y, a, z) => chaine(pose(x, y, a, z), tourne('y', Math.PI / 2));
    g('gres', 'GRES', tour([[0, 0], [31, 0], [35, 3], [37, 12], [38, 40], [35, 54], [31, 60], [31, 65], [34, 67], [34, 70], [30, 71], [28, 68], [28, 50]], 52), pose(-486, -300));
    g('laque', 'LAQUE', tour([[28.5, 55], [16, 56.2], [0, 57]], 40), pose(-486, -300));
    g('acier', 'ACIER', boite(96, 25, 1.4, .5), pose(-432, -368, .32, 2)); g('noyer', 'NOYER', tour([[0, 0], [6, 1], [8, 12], [7, 40], [9.5, 70], [7, 84], [0, 87]], 26), couche_(-388, -353, .32, 9.5));
    for (let k = 0; k < 3; k++) { const m = chaine(couche_(-178 + k * 7, -290 - k * 33, 2.86 + k * .07, 10)); g('acier', 'ACIER', tour([[0, -6], [.9, -3], [2, 4], [2, 62]], 4), m); g('laiton', 'LAITON', tour([[2, 58], [5, 59], [5.4, 66], [4.6, 68]], 24), m); g('noyer', 'NOYER', tour(courbe([[4.4, 67], [6, 74], [9, 86], [11, 97], [11, 107], [8, 115], [0, 118]], 3), 28), m); }
    const pile = (x, y, a, n, w, h) => { for (let k = 0; k < n; k++) g('papiers', 'PAPIERS', boite(w, h, 1.7, .5), pose(x + 5 * sin(k * 7.1), y + 4 * sin(k * 4.3), a + .022 * sin(k * 5.7), 1 + k * 1.9)); };
    pile(-500, 336, .16, 7, 250, 190); pile(352, -372, -.12, 11, 330, 236);
    g('laiton', 'LAITON', tore(37, 3.6, 60, 12), pose(318, -352, 0, 26)); g('laiton', 'LAITON', tour([[0, 0], [4, 0], [4.6, 10], [3.6, 14], [3.6, 22]], 24), couche_(355, -352, 0, 26)); g('noyer', 'NOYER', tour([[4, 20], [6, 26], [7.5, 50], [9, 84], [6, 96], [0, 98]], 28), couche_(355, -352, 0, 26));
    g('verre', 'VERRE', tour([[0, 2.6], [18, 1.9], [35, 0]].reverse(), 40), pose(318, -352, 0, 26));
    g('laiton', 'LAITON', tour([[0, 0], [52, 0], [55, 3], [53, 6], [22, 9], [10, 16], [8, 30], [12, 38], [8, 46], [8, 78], [15, 84], [16, 96], [13, 97], [12, 88]], 48), pose(560, 300)); g('cire', 'PAPIERS', tour([[11.5, 90], [11, 168], [8, 172], [0, 170]], 28), pose(560, 300));
    // outils (centrés, pris en main par la scène)
    const cuir = [[0, 0], [12, .4], [23, 2.6], [28.5, 8], [28, 15], [21, 22], [14, 25]];
    g('tampon', 'CUIR', tour(cuir, 40)); g('tamponL', 'LAITON', tour([[15, 23.5], [16.5, 25], [15, 28], [12, 29]], 36));
    g('tamponB', 'NOYER', tour(courbe([[12, 28], [9, 36], [8.5, 48], [12, 60], [14.5, 72], [12.5, 84], [6, 90], [0, 91]], 5), 44));
    g('burin', 'ACIER', tour([[0, 0], [.9, 2.6], [1.9, 9], [2, 62], [0, 62]], 4)); g('burinL', 'LAITON', tour([[2, 58], [4.2, 58.2], [5, 59], [5.1, 61], [4.7, 62], [4.7, 64], [5.3, 65], [5.4, 66.4], [4.6, 68]], 48));
    g('burinB', 'NOYER', tour(courbe([[4.4, 67], [5.4, 72], [8.6, 81], [13.4, 91], [16.2, 101], [15.4, 110], [10.5, 116], [4, 118], [0, 118.2]], 6), 56));
    // étoffe froissée : une carte bombée, tournée vers l'œil, que l'image découpe ; et une masse simple pour son ombre
    const T = new Forme(), NT = 14; for (let j = 0; j <= NT; j++) for (let i = 0; i <= NT; i++) { const x = i / NT, y = j / NT, d = Math.max(0, 1 - Math.pow(2 * x - 1, 2)) * Math.max(0, 1 - Math.pow(2 * y - 1, 2)); T.s([(x - .5) * 84, (y - .5) * 50 + 4, 1 + y * 44 + 9 * d + 2.5 * sin(x * 13 + y * 5) * d], V.n([-.5 * (x - .5) + .3 * cos(x * 13 + y * 5), -.75, .75]), x, 1 - y); }
    for (let j = 0; j < NT; j++) for (let i = 0; i < NT; i++) { const a = j * (NT + 1) + i; T.quad(a, a + 1, a + NT + 2, a + NT + 1); }
    g('chiffon', 'TARLATANE', T);
    g('epreuve', 'EPREUVE', boite(296, 296, 1, .3));
    // copeau : un ruban de cuivre enroulé
    const cp = new Forme(); let a0, b0; for (let k = 0; k <= 26; k++) { const t = k / 26 * 8, r = 1.1 + .16 * t, p = [r * cos(t), r * sin(t), .16 * t], n = [cos(t), sin(t), .2], a = cp.s([p[0], p[1], p[2]], n), b = cp.s([p[0], p[1], p[2] + .75], n); if (k) cp.quad(a0, a, b, b0); a0 = a; b0 = b; } g('copeau', 'COPEAU', cp);
    return G;
  }

  /* ───────── lumière de l'atelier : la fenêtre du fond à gauche, le soleil bas, une lampe derrière l'épaule ───────── */
  const L = V.n([-.60, .69, .405]), FEN = { y: 2300, x: -1925, z: 1640, dx: 990, dz: 1180 };
  const LUM = `
const vec3 SOL = vec3(${L.map((x) => x.toFixed(5)).join(',')}); const vec3 DORE = vec3(1., .625, .36);
float car(float x){ return x * x; }        // pow(abs(x), 2.) n'est pas défini pour x < 0 sur certains GPU
float bande(float x, float a, float s){ return smoothstep(-a - s, -a + s, x) * (1. - smoothstep(a - s, a + s, x)); }
// la fenêtre à petits bois : q en unités de demi-ouverture
float carreaux(vec2 q, float s){ vec2 e = vec2(abs(abs(q.x) - .3333), min(abs(q.y), abs(abs(q.y) - .5)));      // trois battants, quatre rangs
  return bande(q.x, 1., s) * bande(q.y, 1., s) * smoothstep(.030 - s, .030 + s, e.x) * smoothstep(.024 - s, .024 + s, e.y); }
vec2 versFenetre(vec3 p, vec3 d){ vec3 h = p + d * ((${FEN.y.toFixed(1)} - p.y) / max(d.y, 1e-3)); return (h.xz - vec2(${FEN.x.toFixed(1)}, ${FEN.z.toFixed(1)})) / vec2(${FEN.dx.toFixed(1)}, ${FEN.dz.toFixed(1)}); }
float soleil(vec3 p){ return carreaux(versFenetre(p, SOL), .055); }
// la pièce vue dans la direction d (reflets) ; r : flou
vec3 piece(vec3 p, vec3 d, float r){
  float h = d.z;
  vec3 c = mix(vec3(.030, .017, .009), vec3(.125, .074, .042), smoothstep(-.5, .25, h)); c = mix(c, vec3(.040, .026, .019), smoothstep(.25, .95, h));
  c += vec3(.10, .055, .022) * exp(-car((h - .10) / (.22 + r))) * (.6 + .4 * d.y);
  if (d.y > .02) { vec2 q = versFenetre(p, d); float w = carreaux(q, .03 + r * 1.5) / (1. + r * r * 5.);
    vec3 ciel = mix(vec3(1.35, .56, .17), vec3(1.05, .84, .60), smoothstep(-1.1, .8, q.y)); c += ciel * w * 3.1; c += DORE * .22 * exp(-dot(q, q) * .22); }
  // la verrière, plus haut : un pan de ciel qui se mire dans le cuivre
  if (d.y > .02) { vec3 q3 = p + d * ((2500. - p.y) / max(d.y, 1e-3)); vec2 q = (q3.xz - vec2(-520., 3300.)) / vec2(1500., 1250.); float s = .05 + r * 1.3; vec2 e = vec2(abs(fract(q.x * 2.5) - .5) / 2.5, abs(fract(q.y * 1.5 + .5) - .5) / 1.5);
    float w = bande(q.x, 1., s) * bande(q.y, 1., s) * smoothstep(.016 - s, .016 + s, e.x) * smoothstep(.014 - s, .014 + s, e.y) / (1. + r * 1.5); c += mix(vec3(1.25, .74, .40), vec3(.62, .68, .80), smoothstep(-1., 1., q.y)) * w * 1.15; }
  vec3 la = normalize(vec3(.62, -.52, .58)); float k = max(0., dot(d, la)); c += vec3(1., .60, .28) * 1.25 * smoothstep(.93 - r * .5, .985, k) / (1. + 5. * r);
  c += vec3(.16, .20, .27) * .55 * smoothstep(.35 - r, 1., d.x) * smoothstep(-.2, .3, h) * smoothstep(.95, .3, h);
  return c;
}
#ifndef CUIRE
uniform samplerCube uCube;
// la même pièce, cuite une fois pour toutes ; la direction est corrigée pour un point qui n'est pas au centre de l'établi
vec3 pieceC(vec3 p, vec3 d, float r){ vec3 q = d + (p - vec3(0., -60., 40.)) * max(d.y, 0.) / (2300. - p.y); return textureLod(uCube, q, r * 6.).rgb; }
#else
#define pieceC piece
#endif
vec3 ambiance(vec3 n){ vec3 c = mix(vec3(.060, .036, .022), vec3(.155, .108, .072), n.z * .5 + .5); c += DORE * .30 * max(0., dot(n, normalize(vec3(-.6, .75, .35))) * .7 + .3); c += vec3(1., .66, .38) * .17 * max(0., dot(n, normalize(vec3(.45, -.72, .52)))); return c; }
`;
  const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform mat4 uPV, uM, uOmbM; out vec3 vP, vN; out vec2 vU; out vec4 vO; out vec3 vL;
#ifdef NAPPE
uniform vec4 uProf[97]; uniform float uPasP, uC; uniform vec2 uAxe, uCentre, uDim; uniform vec4 uBosse;       // uBosse : demi-côté, hauteur, adouci, assise
float hb(vec2 p){ float d = max(abs(p.x), abs(p.y)) - uBosse.x; return uBosse.y * (1. - smoothstep(0., uBosse.z, d)); }
void main(){
  vec2 p = (aP.xy - .5) * 2. * uDim; float d = dot(p, uAxe), s = uC - d; vec3 P = vec3(p, hb(p) + uBosse.w), N = vec3(0., 0., 1.);
  if (s > 0.) { float x = min(s / uPasP, 95.99); int k = int(x); vec4 q = mix(uProf[k], uProf[k + 1], fract(x));
    P = vec3(p + uAxe * (s - q.x), uBosse.w + hb(p + uAxe * s) * exp(-s / 7.) + q.y); N = vec3(uAxe * sin(q.z), cos(q.z)); }
  P.xy += uCentre; vL = vec3(p, s);
#else
void main(){ vec3 P = aP, N = aN; vL = aP;
#endif
  vec4 w = uM * vec4(P, 1.); vP = w.xyz; vN = mat3(uM) * N; vU = aU; vO = uOmbM * w; gl_Position = uPV * w;
}`;
  const TETE = `#version 300 es
precision highp float; precision highp sampler2D;
#ifndef NO
#define NO 9
#endif
in vec3 vP, vN, vL; in vec2 vU; in vec4 vO; out vec4 sortie;
uniform vec3 uOeil; uniform sampler2D uOmb; uniform float uExpo, uSoleil; uniform mat4 uM; uniform vec4 uCad;
${LUM}
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), u.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), u.x), u.y); }
${GV.cuivre.GLSL_FEUILLE}
float ombre(float biais){ vec3 q = vO.xyz * .5 + .5; if (any(greaterThan(abs(q - .5), vec3(.499)))) return 1.; vec2 t = 1. / vec2(textureSize(uOmb, 0)); float s = 0.; float a = h2(gl_FragCoord.xy) * 6.28; mat2 R = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < NO; i++) { float r = sqrt((float(i) + .5) / float(NO)) * 2.6, b = float(i) * 2.4; s += step(q.z - biais, texture(uOmb, q.xy + R * vec2(cos(b), sin(b)) * r * t).r); } return s / float(NO); }
float jour(float b){ float s = soleil(vP); return s > .004 ? s * ombre(b) : 0.; }
float ggx(float nh, float a){ float d = nh * nh * (a * a - 1.) + 1.; return a * a / (3.1416 * d * d); }
vec3 eclat(vec3 n, vec3 v, vec3 l, vec3 f0, float r){ float nl = max(dot(n, l), 0.), nv = max(dot(n, v), .05); vec3 h = normalize(l + v); float a = r * r; vec3 f = f0 + (1. - f0) * pow(1. - max(dot(h, v), 0.), 5.); return f * min(ggx(max(dot(n, h), 0.), a), 60.) * nl / (4. * max(nl * .5 + nv * .5, .1)); }
const vec3 LAMPE = vec3(.5488, -.6097, .5719);
// un corps ordinaire : couleur, brillance f0, rugosité, occlusion
vec3 corps(vec3 n, vec3 v, vec3 col, float f0, float r, float so, float ao){
  vec3 c = col * (ambiance(n) * ao + DORE * 2.9 * uSoleil * so * max(dot(n, SOL), 0.));
  vec3 R = reflect(-v, n); float f = f0 + (1. - f0) * pow(1. - max(dot(n, v), 0.), 5.) * (1. - r * .7);
  return c + pieceC(vP, R, r) * f * ao + eclat(n, v, SOL, vec3(f0), r) * DORE * 2.9 * uSoleil * so; }
vec3 metal(vec3 n, vec3 v, vec3 f0, float r, float so, float ao){ float k = pow(1. - max(dot(n, v), 0.), 5.); vec3 f = f0 + (1. - f0) * k; return pieceC(vP, reflect(-v, n), r) * f * ao + eclat(n, v, SOL, f0, r) * DORE * 2.6 * uSoleil * so + f0 * ambiance(n) * .20 * ao; }
vec4 fin(vec3 c){ vec2 vi = gl_FragCoord.xy / uCad.xy - vec2(.5, uCad.z); c *= uExpo * (1. - uCad.w * smoothstep(.10, .62, dot(vi, vi) * 1.35));      // le regard va au milieu
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return vec4(srgb(c) + (h2(gl_FragCoord.xy) - .5) / 255., 1.); }
`;
  // une fonction main par matière
  const MATIERES = {
    BOIS: `uniform sampler2D uTx; uniform vec4 uPo[7]; void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); vec3 t = lin3(texture(uTx, vP.xy / 620.).rgb); float gr = dot(t, vec3(.4, .4, .2)); t = mix(vec3(gr), t, .72) * vec3(.37, .33, .30);
  float so = jour(.0016); float ao = 1. - .55 * exp(-car(max(0., abs(vP.x) - 190.) / 90.) - car(max(0., abs(vP.y) - 200.) / 80.));
  for (int i = 0; i < 7; i++) { vec2 q = abs(vP.xy - uPo[i].xy) - uPo[i].zw; ao *= 1. - .55 * exp(-length(max(q, 0.)) / 9.); }
  sortie = fin(corps(normalize(n + vec3((t.r - .12) * .25, 0., 0.)), v, t, .035, .42 - t.r * .3, so, ao)); }`,
    NOYER: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); float b = bruit(vec2(vU.x * .09, vL.z * .5)) * .5 + bruit(vec2(vU.x * .3 + bruit(vec2(vL.z * .05)) * 4., vL.z * .06)) * .5;
  vec3 t = mix(vec3(.060, .022, .009), vec3(.235, .095, .036), b); sortie = fin(corps(n, v, t, .05, .22, jour(.003), .85)); }`,
    GRES: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); float z = vP.z - (${(SOL).toFixed(1)}), g = bruit(vec2(atan(vP.y + 300., vP.x + 486.) * 22., z * .5)); vec3 t = mix(vec3(.30, .235, .155), vec3(.105, .045, .020), smoothstep(40., 47., z + g * 5.)); t *= .8 + .35 * g; float en = smoothstep(.60, .72, bruit(vec2(atan(vP.y + 300., vP.x + 486.) * 5., 3.)) + (z - 66.) * .018); t = mix(t, vec3(.010), en * step(20., z)); sortie = fin(corps(n, v, t, .05, .25, jour(.003), .45 + .55 * smoothstep(0., 26., z))); }`,
    LAQUE: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); n = normalize(n + vec3(bruit(vP.xy * .22) - .5, bruit(vP.xy * .22 + 5.) - .5, 0.) * .07); sortie = fin(corps(n, v, vec3(.007), .05, .14, .3 * soleil(vP), .8)); }`,
    PAPIERS: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); float g = bruit(vP.xy * .8) * .5 + bruit(vP.xy * 2.1) * .5; vec3 t = vec3(.66, .54, .39) * (.88 + .16 * g) * (n.z > .5 ? 1. : .72); sortie = fin(corps(n, v, t, .02, .75, jour(.0035), .55 + .45 * smoothstep(${(SOL).toFixed(1)}, ${(SOL + 16).toFixed(1)}, vP.z))); }`,
    VERRE: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); vec2 q = vP.xy - vec2(318., -352.); vec3 t = vec3(.66, .54, .39) * (.84 + .2 * bruit((vP.xy - q * .45) * .8)) * (.72 + .5 * smoothstep(34., 4., length(q + vec2(-9., 9.)))); sortie = fin(corps(n, v, t, .05, .06, jour(.004), .85)); }`,
    CUIR: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); float an = atan(vL.y, vL.x), g = bruit(vL.xy * 1.1 + vL.z) * .6 + bruit(vL.xy * 2.7) * .4, pl = smoothstep(3., 24., vL.z); float k = sin(an * 26. + 2.2 * sin(an * 5.) + g * 1.2);
  n = normalize(n + (g - .5) * .30 + vec3(-sin(an), cos(an), 0.) * cos(an * 26. + 2.2 * sin(an * 5.) + g * 1.2) * .55 * pl); float enc = 1. - smoothstep(4., 13., vL.z + g * 4.);
  sortie = fin(corps(n, v, mix(vec3(.050, .034, .025) * (.7 + .5 * (k * .5 + .5) * pl), vec3(.010, .009, .009), enc), .05, mix(.42, .22, enc), jour(.003), (smoothstep(-6., 20., vL.z) * .5 + .5) * (1. - .35 * pl * (.5 - .5 * k)))); }`,
    // la tarlatane : une étoffe claire, sa trame, ses plis ; l'encre gagne à mesure qu'elle essuie (vU : place dans l'image)
    TARLATANE: `uniform sampler2D uTx; uniform float uSale; void main(){ vec4 t = texture(uTx, vU); if (t.a < .45) discard; vec3 n = normalize(vN), v = normalize(uOeil - vP); if (dot(n, v) < 0.) n = -n; vec3 c = lin3(t.rgb); float lu = dot(c, vec3(.3, .6, .1));
  float en = smoothstep(.95, .25, bruit(vU * 5.) * .6 + bruit(vU * 13. + 4.) * .35 + 1.05 - uSale * 1.15); c = mix(c * 1.25, vec3(.022, .020, .019) + c * .16, en * .88);
  float so = soleil(vP); sortie = fin(c * (ambiance(n) * 2.3 + DORE * 2.2 * uSoleil * so * (.35 + .65 * max(0., dot(n, SOL))))); }`,
    EPREUVE: `uniform sampler2D uTx; void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); vec3 t = n.z > .5 ? lin3(texture(uTx, vec2(vL.x, -vL.y) / 296. + .5).rgb) : vec3(.55, .47, .34); sortie = fin(corps(n, v, t, .02, .75, jour(.0035), .85) + t * .10); }`,
    FONTE: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); float g = bruit(vP.xz * .9 + vP.y * .7) + .5 * bruit(vP.xz * 2.3 + vP.y); n = normalize(n + (g - .75) * .055);
  vec3 t = vec3(.018, .038, .030) * (.8 + .4 * bruit(vP.xz * .03 + vP.y * .02)); sortie = fin(corps(n, v, t, .055, .26 + .10 * g, jour(.0022), .5 + .5 * smoothstep(${(SOL).toFixed(1)}, ${(SOL + 90).toFixed(1)}, vP.z))); }`,
    LAITON: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); float g = bruit(vL.xy * .8 + vL.z * .5); n = normalize(n + (bruit(vL.xy * 5. + vL.z * 7.) - .5) * .02); sortie = fin(metal(n, v, vec3(.92, .60, .235) * (.86 + .2 * g), .17 + .10 * g, jour(.0022), .92)); }`,
    COPEAU: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); if (dot(n, v) < 0.) n = -n; sortie = fin(metal(n, v, vec3(.97, .52, .32), .16, soleil(vP), 1.) * 1.35); }`,
    ACIER: `void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); float s = bruit(vec2(vL.x * .05 + vL.z * .02, vL.y * 5.)) * .5 + bruit(vec2(vL.x * .3, vL.y * 14.)) * .5, ta = bruit(vL.xy * .02) * .6 + bruit(vL.xy * .09 + 4.) * .4;
  s = mix(.5, s, clamp(1.5 - 3. * length(fwidth(vL.xy)), .22, 1.)); n = normalize(n + vec3(0., (s - .5) * .045, 0.)); float ao = 1.;
#ifdef PLATEAU
  vec2 q = abs(vP.xy - uPl) - uPlD; ao = 1. - .5 * exp(-max(max(q.x, q.y), 0.) / 3.5); float r = abs(vP.x); ao *= 1. - .55 * exp(-r * r / 700.);
#endif
  sortie = fin(metal(n, v, vec3(.52, .505, .49) * (.86 + .12 * ta + .10 * (s - .5)), .24 + .07 * ta + .06 * s, jour(.0022), ao)); }`,
  };
  MATIERES.ACIER = 'uniform vec2 uPl, uPlD;\n' + MATIERES.ACIER;

  /* la plaque de cuivre. vL.xy : mm locaux ; carte v vers le bas */
  const FS_PLAQUE = `uniform sampler2D uRel, uMom, uEnc; uniform vec3 uAbs; uniform float uCote, uLu;
vec3 F0 = vec3(.955, .545, .345);
void main(){ vec3 g = normalize(vN), v = normalize(uOeil - vP); vec2 mm = vL.xy, uv = vec2(mm.x, -mm.y) / uCote + .5; float so = jour(.0016);
  if (g.z < .9) { sortie = fin(metal(g, v, F0, .2, so, .9)); return; }
  vec4 R = texture(uRel, uv), M = texture(uMom, uv); vec2 e = texture(uEnc, uv).rg;
  vec2 m = (R.xy - .5) / .45; m.y = -m.y; vec3 S = vec3(M.xy, -M.z);                                   // pentes moyennes, carrés, produit
  vec3 K = max(vec3(S.xy - m * m, 0.), vec3(0.)); K.z = S.z - m.x * m.y; float lim = sqrt(K.x * K.y) * .98; K.z = clamp(K.z, -lim, lim);
  // le poli : tours de pierre ponce, à peine visibles
  float ray = bruit(vec2(length(mm - vec2(420., 260.)) * 2.6, atan(mm.y - 260., mm.x - 420.) * 26.)); float ray2 = bruit(vec2(length(mm + vec2(300., 500.)) * 4.3, atan(mm.y + 500., mm.x + 300.) * 40.));
  vec2 mi = (vec2(ray, ray2) - .5) * .012; float ter = bruit(mm * .018 + 3.) * .6 + bruit(mm * .06) * .4;
  float rg = .10 + .10 * ter; vec3 f0 = F0 * mix(vec3(.90, .84, .80), vec3(1.), ter);
  float cov = clamp((K.x + K.y) * 5., 0., 1.);
  // l'encre : pellicule plus ou moins transparente ; dans les tailles, noire
  float film = e.r * (.85 + .3 * bruit(mm * .7)), creux = clamp(R.z * e.g * 2.6, 0., 1.); vec3 Tr = exp(-(uAbs * .55 + .55) * film * 2.4);
  vec3 n = normalize(vec3(-m - mi, 1.)), Rf = reflect(-v, n);
  // reflets : le plan poli, puis les facettes des tailles, dans leur direction moyenne d'écart
  float tr = K.x + K.y, de = sqrt(max(0., (K.x - K.y) * (K.x - K.y) + 4. * K.z * K.z)), l1 = .5 * (tr + de); vec2 ax = de > 1e-6 ? normalize(vec2(2. * K.z, K.y - K.x + de) + 1e-6) : vec2(1., 0.); vec2 ec = ax * sqrt(l1);
  vec3 plan = piece(vP, Rf, rg), nA = normalize(vec3(-m - ec, 1.)), nB = normalize(vec3(-m + ec, 1.));
  vec3 fac = .5 * (pieceC(vP, reflect(-v, nA), .22) * max(0., dot(nA, v)) + pieceC(vP, reflect(-v, nB), .22) * max(0., dot(nB, v))) * 1.25;
  vec3 h = normalize(v + SOL); vec2 dv = h.xy / max(h.z, .05) + m;                                        // écart entre la pente qui renverrait le soleil et la pente moyenne
  vec3 Q = K + vec3(.0045, .0045, 0.); float D = Q.x * Q.y - Q.z * Q.z; float q = (dv.x * dv.x * Q.y - 2. * dv.x * dv.y * Q.z + dv.y * dv.y * Q.x) / max(D, 1e-7);
  float lob = exp(-.5 * q) / (6.2832 * sqrt(max(D, 1e-7))) / pow(max(h.z, .3), 4.);
  vec3 so3 = DORE * uSoleil * so * SOL.z * 2.6 * lob * .25 / max(.25, v.z);
  float fr = pow(1. - max(dot(n, v), 0.), 5.); vec3 F = f0 + (1. - f0) * fr;
  float occ = 1. - .62 * R.z;                                                                            // le fond d'une taille voit moins de pièce
  vec3 cu = (mix(plan, fac, cov * .82) * occ + min(so3, vec3(5.)) * (1. - .35 * R.z)) * F + f0 * ambiance(vec3(0., 0., 1.)) * .22;
  vec3 c = cu * Tr * Tr;
  float nt = clamp(1.3 - 2.2 * length(fwidth(mm)), 0., 1.), g2 = (bruit(mm * 2.2) - .5) * nt; float nb = clamp(1.4 - 1.1 * length(fwidth(mm)), 0., 1.); vec3 ni = normalize(vec3((bruit(mm * .8) - .5) * .12 * nb + (bruit(mm * .045) - .5) * .035 + g2 * .10, (bruit(mm * .8 + 7.) - .5) * .12 * nb + (bruit(mm * .045 + 4.) - .5) * .035 - g2 * .08, 1.));
  vec3 enc = exp(-uAbs) * .035 + pieceC(vP, reflect(-v, ni), .16) * (.045 + .5 * fr) + eclat(ni, v, SOL, vec3(.045), .30) * DORE * 2.4 * uSoleil * so;
  float k = 1. - exp(-film * 2.6); c = mix(c, enc * 1.05, k * .96); c = mix(c, enc * .55, creux * (1. - .25 * k));
  sortie = fin(c); }`;

  /* la feuille : dos (humide, gaufré) et face imprimée ; aussi le lange de feutre */
  const FS_FEUILLE = `uniform sampler2D uTir, uPap, uRel; uniform vec3 uAbs; uniform float uCote, uPapMm, uImp, uHum, uVieux, uLumi; uniform vec3 uTeinte; uniform vec2 uCuv, uAxe;
void main(){ vec2 mm = vL.xy; vec3 n = normalize(vN), v = normalize(uOeil - vP); bool dos = gl_FrontFacing; vec2 uv = vec2(mm.x, -mm.y) / uCote + .5;
  float dedans = step(max(abs(mm.x), abs(mm.y)), uCote * .5);
  vec4 P = texture(uPap, vec2(dos ? mm.x : -mm.x, -mm.y) / uPapMm + .37); vec3 pap = lin3(P.rgb);
  vec2 q = abs(mm) - uCote * .5; float s = max(q.x, q.y); vec2 nb = q.x > q.y ? vec2(sign(mm.x), 0.) : vec2(0., sign(mm.y));
  float bis = exp(-car((s - 1.) / 1.3)) * uCuv.x;
  vec3 T = texture(uTir, uv).rgb * dedans * uImp; vec2 re = ((texture(uRel, uv).xy - .5) / .45) * dedans * uImp;
  // repère de la feuille : le pli est parallèle à q, perpendiculaire à uAxe
  vec2 qa = vec2(uAxe.y, -uAxe.x); vec3 tQ = normalize(mat3(uM) * vec3(qa, 0.)), tE = cross(n, tQ), tx = tE * uAxe.x + tQ * qa.x, ty = tE * uAxe.y + tQ * qa.y;
  vec2 gp = vec2(texture(uPap, vec2(dos ? mm.x + .3 : -mm.x - .3, -mm.y) / uPapMm + .37).a - P.a, texture(uPap, vec2(dos ? mm.x : -mm.x, -mm.y - .3) / uPapMm + .37).a - P.a);
  vec2 pe = -nb * bis * .55 + vec2(re.x, -re.y) * .16 + gp * .55
    + .34 * vec2(bruit(mm * .021 + 5.) - bruit(mm * .021 + vec2(5.5, 5.)), bruit(mm * .021 + 9.) - bruit(mm * .021 + vec2(9., 9.5)));   // le papier humide gondole un peu
  vec3 N = normalize(n - (tx * pe.x + ty * pe.y)); if (!dos) N = -N;
  float so = jour(.0040), l = dot(N, SOL);
  vec3 tein = pap * mix(vec3(1.), vec3(.86, .83, .78), uHum);
  tein *= vieillir(vec2(-mm.x, mm.y) * 1., uVieux); vec3 enc = uLumi > .5 ? vec3(1.) : encrage(T.xy, uAbs);
  vec3 face = dos ? tein * mix(vec3(1.), pow(max(enc, .02), vec3(.13)), uHum) : tein * enc;                       // humide, le papier laisse deviner l'encre
  float ao = clamp(vL.z > 0. ? .22 + .78 * smoothstep(0., 95., vP.z) : 1., 0., 1.); if (dos) ao = max(ao, .8);
  vec3 c = face * (ambiance(N) * ao * 1.12 + DORE * 2.75 * uSoleil * so * max(l, 0.));
  // à contre-jour, la feuille s'allume et le trait se découpe : l'autre face reçoit le soleil
  float tra = max(-l, 0.) * soleil(vP) * uSoleil; c += tein * pow(max(enc, .001), vec3(1.05)) * vec3(1., .56, .29) * tra * (1.22 + .9 * (P.a - .5)) * mix(.80, 1.05, uHum);
  c += tein * (dos ? vec3(1.) : enc) * vec3(1., .78, .56) * .34 * max(0., dot(N, LAMPE)) * ao;                                     // la lampe, derrière l'épaule
  if (uLumi > .5) { float h = (textureLod(uTir, uv, 4.).r * .6 + textureLod(uTir, uv, 5.4).r * .5) * dedans * uImp; vec3 lu = lueur(T.xy, mm, uTeinte) + lueur(vec2(h * .20, 0.), mm, uTeinte); c += lu * (dos ? .10 : 1.15); }      // l'encre de lumière éclaire, et traverse à peine
  vec3 R = reflect(-v, N); float f = .022 + .5 * pow(1. - max(dot(N, v), 0.), 5.); c += pieceC(vP, R, .55) * f * (.35 + .5 * uHum) * ao;
  if (!dos) c += pieceC(vP, R, .25) * .05 * T.x * ao + eclat(N, v, SOL, vec3(.04), .35) * DORE * so * T.x;
  sortie = fin(c);
#ifdef CALQUE
  // papier calque : on voit la plaque au travers ; le trait, lui, est plein
  vec3 t2 = texture(uTir, uv).rgb * dedans; float tr = clamp(t2.x * 3., 0., 1.); vec3 cal = mix(vec3(.80, .74, .62), lin3(vec3(.64, .13, .07)), tr) * (.55 + .5 * ambiance(N) * 3. + DORE * .55 * so * abs(l)); sortie = fin(cal); float fr = pow(1. - abs(dot(N, v)), 3.);
  float bo = smoothstep(148., 146.5, max(abs(mm.x), abs(mm.y))); sortie.a = mix(mix(.62, .30 + .10 * P.a + .4 * fr, bo), .95, tr);
#endif
  }`;
  const FS_LANGE = `uniform sampler2D uTx; void main(){ vec2 mm = vL.xy; vec3 n = normalize(vN), v = normalize(uOeil - vP); if (!gl_FrontFacing) n = -n; vec3 t = lin3(texture(uTx, mm / 210.).rgb); float b = dot(texture(uTx, mm / 210. + .004).rgb - texture(uTx, mm / 210. - .004).rgb, vec3(.33)); n = normalize(n + vec3(b * 1.1, b * .8, 0.));
  float so = jour(.0035); float bord = smoothstep(0., 9., min(170. - abs(mm.x), 158. - abs(mm.y))); sortie = fin(corps(n, v, t * vec3(.80, .72, .62), .015, .9, so, .9) + t * .05 * car(1. - max(dot(n, v), 0.))); }`;
  const FS_PROF = '#version 300 es\nprecision mediump float; void main(){}';

  /* ───────── profils de feuille ───────── */
  // theta(s) → table (x, z, θ) tous les `pas` mm
  function profil(theta, pas, sortie) { let x = 0, z = 0; const t = sortie || new Float32Array(97 * 4); for (let k = 0; k < 97; k++) { const a = theta(k * pas); t[k * 4] = x; t[k * 4 + 1] = z; t[k * 4 + 2] = a; const m = theta((k + .5) * pas); x += Math.cos(m) * pas; z += Math.sin(m) * pas; } return t; }

  /* ───────── le fond de l'atelier : la même pièce que l'harmonographe, peinte une seule fois ─────────
     Enduit vert-de-gris, lambris, parquet ; un meuble à plans, des dessins encadrés, une lampe à huile, des flacons, des livres.
     La vue est prise d'un point moyen à travers un cadre posé dans le plan y = MUR.y : à l'image, ce tableau glisse avec le bon
     décalage derrière l'établi, flou comme derrière une mise au point. */
  const MUR = { x0: -2100, x1: 2100, z0: -1000, z1: 1100, y: 1400, oeil: [60, -1150, 430] };
  const FS_DECOR = `uniform int uQ; uniform sampler2D uTx, uDes; uniform vec3 uCol; void main(){ vec3 n = normalize(vN), v = normalize(uOeil - vP); if (dot(n, v) < 0.) n = -n; vec3 t = uCol; float f0 = .03, ru = .6, ao = 1.; vec3 lum = vec3(0.);
  if (uQ == 0) { t = lin3(texture(uTx, vP.xz / 900.).rgb); t = mix(vec3(dot(t, vec3(.33))) * vec3(1.02, 1., .80), t, .45) * 1.15; ru = .95; }
  else if (uQ == 1) { t = lin3(texture(uTx, vP.xy / 1250.).rgb) * vec3(1.25, .82, .55); ru = .35; }
  else if (uQ == 2) { t = lin3(texture(uTx, vec2(vP.x + vP.y, vP.z) / 640.).rgb); t = mix(vec3(dot(t, vec3(.4, .4, .2))) * vec3(1.25, .85, .6), t, .5) * .42; f0 = .05; ru = .24; }
  else if (uQ == 3) { t = lin3(texture(uDes, vU).rgb) * .92; ru = .5; }
  else if (uQ == 4) { sortie = vec4(vec3(1., .74, .40) * 2.6, 1.); return; }
  else if (uQ == 5) { f0 = .07; ru = .10; t *= .6 + .4 * abs(dot(n, v)); lum = uCol * .45 * max(0., dot(-n, normalize(uLa - vP))) ; }
  else if (uQ == 6) { sortie = vec4(metal(n, v, uCol, .24, 0., .9) + uCol * vec3(1., .62, .30) * 9000. * max(0., dot(n, normalize(uLa - vP))) / dot(uLa - vP, uLa - vP), 1.); return; }
  vec3 h = uLa - vP; float d2 = dot(h, h); vec3 l = h / sqrt(d2);
  // la clarté de la fenêtre, à gauche, glisse le long du mur ; la lampe fait un rond de miel
  vec3 fe = DORE * (.30 * exp(-(vP.x + 2100.) / 900.) + .10) * (.55 + .45 * smoothstep(-900., 600., vP.z));
  vec3 c = t * (ambiance(n) * .80 * ao + fe + vec3(1., .60, .27) * (30000. / (d2 + 9000.)) * (.25 + .75 * max(0., dot(n, l)))) + lum;
  c += pieceC(vP, reflect(-v, n), ru) * (f0 + (1. - f0) * pow(1. - max(0., dot(n, v)), 5.) * .4) * (1. - ru) * 1.1;
  sortie = vec4(min(c, vec3(4.)), 1.); }`;
  const LAMPE_D = [-40, 1215, -95];

  const entete = (d) => TETE.replace('es\n', 'es\n' + d);
  const PRG_REFLETS = () => [null, entete('#define CUIRE\n').replace('in vec3 vP, vN, vL; in vec2 vU; in vec4 vO;', 'in vec2 vUv; vec3 vP, vN, vL; vec2 vU; vec4 vO;') + 'uniform int uF; uniform float uR; void main(){ vec2 q = vUv * 2. - 1.; vec3 d = uF == 0 ? vec3(1., -q.y, -q.x) : uF == 1 ? vec3(-1., -q.y, q.x) : uF == 2 ? vec3(q.x, 1., q.y) : uF == 3 ? vec3(q.x, -1., -q.y) : uF == 4 ? vec3(q.x, -q.y, 1.) : vec3(-q.x, -q.y, -1.); sortie = vec4(piece(vec3(0., -60., 40.), normalize(d), uR), 1.); }', 'reflets'];
  const PRG_FOND = () => ['#version 300 es\nout vec2 vUv; void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }', entete('#define CUIRE\n').replace('in vec3 vP, vN, vL; in vec2 vU; in vec4 vO;', 'in vec2 vUv; vec3 vP, vN, vL; vec2 vU; vec4 vO;') + `uniform vec3 uX, uY, uZ; uniform vec4 uK, uMur; uniform float uMy; uniform sampler2D uFond; uniform vec2 uFlou;
void main(){ vec2 q = vUv * 2. - 1.; vec3 d = normalize(uX * (q.x + uK.z) * uK.x + uY * (q.y + uK.w) * uK.y - uZ); vec3 p = uOeil + d * ((uMy - uOeil.y) / max(d.y, .02)); vec2 u = (p.xz - uMur.xy) / uMur.zw; vec3 c = vec3(0.); float a = h2(gl_FragCoord.xy) * .35;
  for (int i = 0; i < 5; i++) { float b = float(i) * 1.2566 + a; c += textureLod(uFond, u + vec2(cos(b), sin(b)) * uFlou, 2.3).rgb; } c *= .2 * mix(.24, .80, smoothstep(-1300., -800., p.z));      // sous l'établi, l'ombre
  vec2 la = (p.xz - vec2(-40., -70.)) / 190.; c += vec3(1., .52, .20) * .16 / (1. + 3. * dot(la, la)); sortie = fin(c); }`, 'fond'];
  const PRG_CADRES = () => [null, '#version 300 es\nprecision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ vec2 f = abs(fract(vUv * 2.) - .5); float m = smoothstep(.41, .405, max(f.x, f.y)); vec3 c = mix(vec3(.80, .74, .62), vec3(.88, .83, .71) * exp(-texture(uT, vUv).rgb * .8), m); o = vec4(c * (1. - .25 * smoothstep(.012, .0, abs(max(f.x, f.y) - .41))), 1.); }', 'cadres'];
  const PRG_VUE = () => [null, '#version 300 es\nprecision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ o = vec4(texture(uT, vUv).rgb, 1.); }', 'vue'];
  /* la liste de tous les nuanceurs de la scène, pour les compiler d'avance (mêmes textes que ceux demandés au dessin) */
  function programmes(C, NO) {
    const SRC = Object.assign({ PLAQUE: FS_PLAQUE, FEUILLE: FS_FEUILLE, LANGE: FS_LANGE }, MATIERES);
    const mat = (nom, fs, defs) => C.programme(VS.replace('es\n', 'es\n' + defs), TETE.replace('es\n', 'es\n' + defs + '#define NO ' + NO + '\n') + fs, 'presse ' + nom);
    for (const k in SRC) mat(k, SRC[k], '');
    mat('DECOR', 'uniform vec3 uLa;\n' + FS_DECOR, ''); mat('ACIER', SRC.ACIER, '#define PLATEAU\n');
    mat('FEUILLE', SRC.FEUILLE, '#define NAPPE\n'); mat('LANGE', SRC.LANGE, '#define NAPPE\n'); mat('FEUILLE', SRC.FEUILLE, '#define CALQUE\n');
    C.programme(VS, FS_PROF, 'ombre'); C.programme(VS.replace('es\n', 'es\n#define NAPPE\n'), FS_PROF, 'ombre nappe');
    for (const p of [PRG_REFLETS, PRG_FOND, PRG_CADRES, PRG_VUE]) C.programme(...p());
  }
  function creer(C, pl) {
    const gl = C.gl, G = pieces(), objets = {}, P = {}; let mort = false, NO = 9;
    const mat = (nom, fs, defs) => { const cle = nom + (defs || '') + NO; return P[cle] || (P[cle] = relier(C.programme(VS.replace('es\n', 'es\n' + (defs || '')), entete((defs || '') + '#define NO ' + NO + '\n') + fs, 'presse ' + nom))); };
    // la carte de reflets vit sur l'unité 14 (gl.js ne connaît que les textures planes)
    function relier(p) { if (p && p.u.uCube) { gl.useProgram(p.p); gl.uniform1i(p.u.uCube, 14); } return p; }
    const pProf = C.programme(VS, FS_PROF, 'ombre'), pProfN = C.programme(VS.replace('es\n', 'es\n#define NAPPE\n'), FS_PROF, 'ombre nappe');
    function maillage(f) {
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f.v), gl.STATIC_DRAW);
      [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); });
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(f.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
      const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let j = 0; j < f.v.length; j += 8) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], f.v[j + k]); b[k + 3] = Math.max(b[k + 3], f.v[j + k]); }
      return { vao, vb, ib, n: f.i.length, b };
    }
    for (const k in G) objets[k] = { nom: k, mat: G[k].mat, g: maillage(G[k].f) };
    objets.plaque = { nom: 'plaque', mat: 'PLAQUE', g: maillage(boite(pl.cote, pl.cote, 2.2, .8)) };
    const grille = (nx, ny) => { const f = new Forme(); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) f.s([i / nx, j / ny, 0], [0, 0, 1], 0, 0); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; f.quad(a, a + 1, a + nx + 2, a + nx + 1); } return maillage(f); };
    const oFeuille = { nom: 'feuille', mat: 'FEUILLE', g: grille(72, 110) }, oLange = { nom: 'lange', mat: 'LANGE', g: grille(150, 40) }, oCalque = { nom: 'calque', mat: 'FEUILLE', g: oFeuille.g };

    /* images, avec une teinte d'attente */
    const tx = {}; let version = 0, attente = 0;
    const image = (nom, r, g, b, a) => { tx[nom] = C.texture(1, 1, { donnees: new Uint8Array([r, g, b, a == null ? 255 : a]) }); const i = new Image(); attente++; const fini = () => { attente--; version++; }; i.onerror = fini; i.onload = () => { if (C.perdu || mort) return; try { const t = C.texture(0, 0, { source: i, repete: true, mip: true, aniso: true }); C.liberer(tx[nom]); tx[nom] = t; } catch (e) { /* page ouverte en file:// sans images intégrées : la teinte unie reste */ } fini(); }; i.src = (GV.images && GV.images[nom]) || (GV.IMAGES && GV.IMAGES[nom + '.webp']) || 'images/' + nom + '.webp'; };
    image('mt-chene', 150, 104, 56); image('mt-feutre', 222, 206, 172); image('mt-enduit', 62, 98, 80); image('mt-ronce', 128, 66, 26); image('mt-tarlatane', 150, 140, 120);

    /* reflets : la pièce, cuite dans un cube de 128, un niveau par degré de flou */
    const cube = gl.createTexture(); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); const H16 = C.caps.cible16; gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 7, H16 ? gl.RGBA16F : gl.RGBA8, 128, 128);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    { const pc = C.programme(...PRG_REFLETS());
      const f = gl.createFramebuffer(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); for (let m = 0; m < 7; m++) for (let k = 0; k < 6; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, cube, m); gl.viewport(0, 0, 128 >> m, 128 >> m); C.utiliser(pc, { uF: k, uR: m / 6 }); C.plein(); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); C.liberer(pc); }

    /* le tableau du fond */
    let fond = null, fondV = -1;
    const pFond = C.programme(...PRG_FOND());
    function dessins() {           // quatre œuvres de l'atelier, encadrées
      const K = C.cible(1024, 1024, { format: 'rgba16f' }), pin = GV.trait.pinceau(C, 8192), R = GV.reglages || {}; GV.trait.outils.vider(C, K);
      const veux = [['compas', 'rosace'], ['pendules', 'papillon'], ['compas', 'soleil'], ['pendules', 'orbe']];
      veux.forEach(([m, id], k) => { let pts = null; try { const q = (R[m] || []).find((x) => x.id === id) || (R[m] || [])[k]; pts = q && GV.noyau && GV.cine ? GV.noyau.tracer(m, q.parametres).points : null; } catch (e) { /* sans la cinématique : dessin d'essai */ } if (!pts || !pts.length) pts = GV.trait.essai(k % 3);
        pin.vider(); GV.trait.outils.segmenter(pts, 0, pts.length >> 2, { largeur: .55, abs: [2.2, 2.0, 1.5] }, { plume: { l: .3, q: .3 }, couleur: (o) => o.abs }, { av: null, vit: 0 }, pin, null);
        const x = k % 2, y = k >> 1, c = 280; pin.peindre(K, [-140 - x * c, -140 - y * c, 420 - x * c, 420 - y * c]); });
      pin.liberer(); const T = C.cible(1024, 1024, { format: 'rgba8', mip: true });
      const p = C.programme(...PRG_CADRES());
      gl.disable(gl.SCISSOR_TEST); C.passe(p, T, { uT: K }); C.liberer(p); C.liberer(K); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.generateMipmap(gl.TEXTURE_2D); return T;
    }
    function peindreFond() {
      fondV = version; const D = [], add = (q, col, f, m, t) => D.push({ q, col, g: maillage(m ? new Forme().plus(f, m) : f), t }), b = (x, y, z, X, Y, Z, bi) => [boite(X, Y, Z, bi || 3), trans(x, y, z)], cb = (q, col, a, t) => add(q, col, a[0], a[1], t), mu = MUR.y, des = dessins();
      const SO = -930, HM = -190, noy = [.05, .02, .01], lai = [.92, .60, .235];
      cb(0, [1, 1, 1], b(0, mu + 10, 400, 6000, 20, 1500), 'mt-enduit'); cb(1, [.46, .4, .36], b(0, 200, SO - 10, 6000, 3000, 20), 'mt-chene'); // le plancher : le chêne de l'établi, assombri
      // lambris : montants, traverse, plinthe ; il monte jusqu'à mi-mur
      cb(2, noy, b(0, mu - 6, -640, 6000, 14, 960), 'mt-ronce'); for (let x = -2200; x <= 2200; x += 420) cb(2, noy, b(x, mu - 18, -640, 78, 20, 940, 6), 'mt-ronce'); cb(2, noy, b(0, mu - 22, -178, 6000, 34, 44, 9), 'mt-ronce'); cb(2, noy, b(0, mu - 20, SO + 60, 6000, 26, 120, 8), 'mt-ronce');
      // meuble à plans : tiroirs plats, poignées et entrées de laiton
      for (const x0 of [-560, 520]) { cb(2, noy, b(x0, mu - 190, (SO + HM) / 2 - 10, 1010, 330, HM - SO - 50, 6), 'mt-ronce'); cb(2, noy, b(x0, mu - 195, HM - 14, 1050, 356, 30, 9), 'mt-ronce'); for (let k = 0; k < 6; k++) { const z = HM - 82 - k * 104; cb(2, noy, b(x0, mu - 362, z, 950, 16, 90, 5), 'mt-ronce'); for (const s of [-1, 1]) { cb(6, lai, b(x0 + s * 270, mu - 374, z, 86, 8, 26, 3)); add(6, lai, tour(arc(0, 0, 9, -1.5, 1.5, 6), 14), chaine(trans(x0 + s * 270, mu - 380, z - 2), couche)); } } }
      // dessins encadrés, posés contre le mur ou pendus
      const cadre = (x, z, w, k, pend) => { const y = mu - (pend ? 24 : 52), a = pend ? 0 : -.09, M = chaine(trans(x, y, z), tourne('x', a)), e = 17; for (const s of [-1, 1]) { add(2, noy, boite(e, 22, w, 5), chaine(M, trans(s * (w - e) / 2, 0, 0)), 'mt-ronce'); add(2, noy, boite(w, 22, e, 5), chaine(M, trans(0, 0, s * (w - e) / 2)), 'mt-ronce'); }
        const f = new Forme(), h = w / 2 - e + 2, u = (k % 2) * .5, v = (k >> 1) * .5, q = [[-h, -h, u, v + .5], [h, -h, u + .5, v + .5], [h, h, u + .5, v], [-h, h, u, v]].map((c) => f.s([c[0], -4, c[1]], [0, -1, 0], c[2], c[3])); f.quad(...q); add(3, [1, 1, 1], f, M); };
      cadre(-560, HM + 142, 280, 0); cadre(-285, HM + 112, 220, 3); cadre(330, HM + 130, 256, 1); cadre(820, HM + 118, 232, 2); cadre(-820, 250, 300, 2, 1); cadre(-420, 330, 260, 1, 1); cadre(20, 290, 320, 3, 1); cadre(440, 330, 250, 0, 1); cadre(860, 280, 300, 1, 1);
      // la lampe à huile
      const la = LAMPE_D, pied = trans(la[0], la[1], HM); add(6, lai, tour([[0, 0], [46, 0], [48, 4], [40, 9], [20, 15], [15, 24], [26, 33], [36, 42], [35, 52], [22, 60], [13, 63], [17, 68], [17, 76]], 40), pied); add(4, [1, 1, 1], tour(courbe([[15, 76], [27, 98], [28, 116], [17, 142], [13, 170], [13.5, 184]], 5), 28), pied);
      // flacons et livres
      [[150, .10, 52], [196, .06, 38], [560, .08, 60], [612, .11, 44], [655, .07, 52]].forEach(([x, g, h], k) => add(5, k % 2 ? [.12 + g, .055, .02] : [.03, .10 + g, .06], tour([[0, 0], [19, 0], [22, 3], [22, h], [17, h + 11], [8, h + 18], [7, h + 32], [10, h + 34], [0, h + 35]], 28), trans(x, mu - 150 - (k % 3) * 34, HM)));
      let xl = -1010; [[38, 190], [30, 170], [44, 205], [26, 180], [34, 196], [40, 176]].forEach(([l, h], k) => { cb(7, [[.20, .035, .022], [.05, .09, .07], [.16, .10, .05], [.06, .04, .09], [.22, .13, .06], [.09, .03, .02]][k], b(xl + l / 2, mu - 130, HM + h / 2, l - 2, 130, h, 3)); xl += l; });
      cb(7, [.70, .60, .44], b(-120 - 60, mu - 250, HM + 8, 190, 130, 14, 2)); cb(7, [.17, .05, .03], b(-190, mu - 250, HM + 26, 170, 120, 22, 3));
      // vue à travers le cadre du tableau
      const W = 2048, H = 1024, K = fond || (fond = C.cible(W, H, { format: 'rgba16f', mip: true })), Z = C.cible(W, H, { format: 'rgba16f', profondeur: true }), o = MUR.oeil, n = 200, k = n / (mu - o[1]), l = (MUR.x0 - o[0]) * k, r = (MUR.x1 - o[0]) * k, bas = (MUR.z0 - o[2]) * k, ht = (MUR.z1 - o[2]) * k, f = 6000;
      const pr = new Float32Array(16); pr[0] = 2 * n / (r - l); pr[5] = 2 * n / (ht - bas); pr[8] = (r + l) / (r - l); pr[9] = (ht + bas) / (ht - bas); pr[10] = -(f + n) / (f - n); pr[11] = -1; pr[14] = -2 * f * n / (f - n);
      const PV = mult(pr, regard(o, [o[0], o[1] + 1, o[2]]).m), pd = mat('DECOR', 'uniform vec3 uLa;\n' + FS_DECOR);
      C.versCible(Z); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clearColor(.02, .012, .008, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
      for (const x of D) { C.utiliser(pd, { uPV: PV, uM: ID, uOmbM: ID, uOeil: o, uQ: x.q, uCol: x.col, uTx: tx[x.t || 'mt-ronce'], uDes: des, uLa: [la[0], la[1] - 10, HM + 118], uExpo: 1, uSoleil: 1, uCad: [W, H, .5, 0], uOmb: tx['mt-ronce'] }); gl.bindVertexArray(x.g.vao); gl.drawElements(gl.TRIANGLES, x.g.n, gl.UNSIGNED_INT, 0); sup(x.g); }
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, Z.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, K.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, K.t); gl.generateMipmap(gl.TEXTURE_2D); C.liberer(Z); C.liberer(des);
    }

    /* ombres : une carte pour ce qui ne bouge pas (refaite quand le cadrage saute d'un cran), recopiée puis complétée à chaque changement */
    let TO = 0, omb = null, ombF = null; const fo = gl.createFramebuffer(), foF = gl.createFramebuffer();
    function carteOmbre(n) {
      if (n === TO) return; TO = n; for (const t of [omb, ombF]) if (t) gl.deleteTexture(t);
      const une = (f) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return t; };
      omb = une(fo); ombF = une(foF); gl.bindFramebuffer(gl.FRAMEBUFFER, null); cleF = '';
    }

    /* e : { avance (x du centre de la plaque), roue (rad), feuille | null : { c, prof, pas, axe, M, imp, hum, cuv }, lange | null, calque | null,
             outils : [{ nom, M, sale }], copeaux : [M], encre : [r,g,b] (absorbance), teinte, epreuve | null, soleil, expo }
       cam : { PV, oeil, cible, rayon, base, p }   opt : { niveau: 'haute' | 'moyenne' | 'eco' } */
    const FIXES = ['fonte', 'laiton', 'acier', 'gres', 'laque', 'noyer', 'papiers', 'verre', 'cire'], POSES = new Float32Array([-486, -300, 24, 24, -500, 336, 122, 92, 352, -372, 160, 114, 560, 300, 40, 40, 0, -Y, 200, 12, 0, Y, 200, 12, -140, -320, 60, 40]), mHaut = chaine(trans(0, 0, ROUE_Z)), mBas = trans(0, 0, -EP - RB), mEpr = chaine(trans(362, -378, SOL + 22.4), tourne('z', -.10));
    function liste(e) {
      const l = [], x = e.avance, tr = trans(x, 0, 0), R = (n, M, u, v) => l.push({ o: objets[n], id: n, M, u, v: v || '' });
      const nap = (o, n, dim, bosse, u) => l.push({ o, id: o.nom, M: n.M || ID, nappe: true, n, dim, v: [n.c, n.hum, n.imp, n.cuv, n.prof[40], n.prof[41], n.prof[82], n.prof[200], n.prof[381], n.axe[0], x].map((q) => (+q || 0).toFixed(3)).join(), u: Object.assign({ uProf: n.prof, uPasP: n.pas, uC: n.c, uAxe: n.axe, uCentre: [x, 0], uDim: dim, uBosse: bosse }, u) });
      const uF = (n) => ({ uTir: pl.tirage, uPap: pl.papier, uRel: pl.relief, uAbs: e.encre, uTeinte: e.teinte, uVieux: pl.matiere.vieux, uLumi: pl.matiere.lumi, uCote: pl.cote, uPapMm: pl.papier.mm, uImp: n.imp, uHum: n.hum, uCuv: [n.cuv, 0] }), dc = pl.cote / 2;
      // du plus proche au plus lointain : ce qui est caché n'est pas calculé
      (e.outils || []).forEach((t, k) => l.push({ o: objets[t.nom], id: t.nom + k, M: t.M, u: { uSale: t.sale || 0, uTx: tx['mt-tarlatane'] }, v: (t.sale || 0).toFixed(2) }));
      (e.copeaux || []).forEach((M, k) => l.push({ o: objets.copeau, id: 'c' + k, M, u: null, v: '' }));
      if (e.lange) nap(oLange, e.lange, [345, 158], [dc + 8, 2.6, 16, 1.7], { uTx: tx['mt-feutre'] });
      if (e.feuille) nap(oFeuille, e.feuille, [148, 148], [dc + 3, 2.3, 5, .4], uF(e.feuille));
      const mr = chaine(trans(0, ROUE_Y, ROUE_Z), tourne('y', e.roue)); R('roue', mr); R('roueL', mr);
      for (const n of FIXES) R(n, ID); R('haut', mHaut); R('bas', mBas);
      if (e.epreuve) R('epreuve', mEpr, { uTx: e.epreuve }, e.epreuveV);
      l.push({ o: objets.plaque, id: 'plaque', M: trans(x, 0, 1.1), v: '', u: { uRel: pl.relief, uMom: pl.moments, uEnc: pl.encre, uAbs: e.encre, uCote: pl.cote } });
      R('plateau', tr, { uPl: [x, 0], uPlD: [dc, dc] }); R('etabli', ID, { uTx: tx['mt-chene'], uPo: POSES });
      if (e.calque) nap(oCalque, e.calque, [148, 148], [dc + 3, 0, 5, 2.9], uF(e.calque));
      return l;
    }
    const SRC = Object.assign({ PLAQUE: FS_PLAQUE, FEUILLE: FS_FEUILLE, LANGE: FS_LANGE }, MATIERES);
    function tirer(o) { gl.bindVertexArray(o.g.vao); gl.drawElements(gl.TRIANGLES, o.g.n, gl.UNSIGNED_INT, 0); }

    /* boîte englobante (monde, huit coins) d'un objet ; pour une feuille, elle vient de son profil */
    function coins(o) {
      let b = o.o.g.b, M = o.M; const r = [];
      if (o.nappe) { const n = o.n, e = n.axe, q = [e[1], -e[0]], de = Math.abs(e[0]) * o.dim[0] + Math.abs(e[1]) * o.dim[1], dq = Math.abs(q[0]) * o.dim[0] + Math.abs(q[1]) * o.dim[1]; let a0 = n.c, a1 = Math.max(n.c, de), z1 = 8; const N = Math.min(96, Math.ceil(Math.max(0, n.c + de) / n.pas) + 1); for (let k = 0; k <= N; k++) { a0 = Math.min(a0, n.c - n.prof[k * 4]); a1 = Math.max(a1, n.c - n.prof[k * 4]); z1 = Math.max(z1, n.prof[k * 4 + 1] + 6); }
        for (const a of [a0, a1]) for (const c of [-dq, dq]) for (const z of [0, z1]) { const p = [e[0] * a + q[0] * c + o.u.uCentre[0], e[1] * a + q[1] * c, z]; r.push([0, 1, 2].map((k) => M[k] * p[0] + M[4 + k] * p[1] + M[8 + k] * p[2] + M[12 + k])); } return r; }
      for (let i = 0; i < 8; i++) { const p = [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]]; r.push([0, 1, 2].map((k) => M[k] * p[0] + M[4 + k] * p[1] + M[8 + k] * p[2] + M[12 + k])); } return r;
    }
    function ecran(pts, PV, w, h, r) { r = r || [1e9, 1e9, -1e9, -1e9]; for (const p of pts) { const k = PV[3] * p[0] + PV[7] * p[1] + PV[11] * p[2] + PV[15]; if (k < 1) return [0, 0, w, h]; const x = ((PV[0] * p[0] + PV[4] * p[1] + PV[8] * p[2] + PV[12]) / k + 1) / 2 * w, y = ((PV[1] * p[0] + PV[5] * p[1] + PV[9] * p[2] + PV[13]) / k + 1) / 2 * h; r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y); } return r; }
    const portee = (c) => { const r = c.slice(); for (const z of [2.2, SOL]) for (const p of c) if (p[2] > z) { const t = (p[2] - z) / L[2]; r.push([p[0] - L[0] * t, p[1] - L[1] * t, z]); } return r; };

    /* l'image tenue : on ne redessine que le rectangle où quelque chose a bougé (l'objet, son ombre, la taille qu'on ouvre) */
    let T = null, cle = '', avant = new Map(), cleF = '', nO = 0; const stats = { part: 1, ombres: 0 };
    function tenir(w, h, n) {
      if (T && T.w === w && T.h === h && T.n === n) return; if (T) { gl.deleteFramebuffer(T.f); gl.deleteRenderbuffer(T.c); gl.deleteRenderbuffer(T.z); C.liberer(T.r); }
      const m = Math.min(n, gl.getParameter(gl.MAX_SAMPLES)); T = { w, h, n, f: gl.createFramebuffer(), c: gl.createRenderbuffer(), z: gl.createRenderbuffer(), r: C.cible(w, h, { format: 'rgba8' }) };
      gl.bindRenderbuffer(gl.RENDERBUFFER, T.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, m, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, T.z); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, m, gl.DEPTH_COMPONENT24, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, T.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, T.z); gl.bindFramebuffer(gl.FRAMEBUFFER, null); cle = '';
    }
    const pVue = C.programme(...PRG_VUE());
    function ombres(l, cam, change) {
      // cadrage par crans : la carte des pièces fixes sert tant qu'on regarde au même endroit
      const c = [Math.round(cam.cible[0] / 110) * 110, Math.round(cam.cible[1] / 110) * 110, 0], r = Math.ceil((cam.rayon || 420) / 90 + .8) * 90, k = c + '|' + r + '|' + TO, LV = regard([c[0] + L[0] * 1500, c[1] + L[1] * 1500, c[2] + L[2] * 1500], c).m, LP = mult(ortho(r, 300, 2700), LV);
      if (k === cleF && !change) return LP;
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.viewport(0, 0, TO, TO); gl.clearDepth(1); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
      const poser = (o) => { const q = ecran(coins(o), LP, 2, 2); if (q[2] < 0 || q[3] < 0 || q[0] > 2 || q[1] > 2) return; C.utiliser(o.nappe ? pProfN : pProf, Object.assign({ uPV: LP, uM: o.M, uOmbM: LP }, o.nappe ? o.u : null)); tirer(o.o); }, fixe = (o) => FIXES.includes(o.id) || o.id === 'haut' || o.id === 'bas';
      if (k !== cleF) { gl.bindFramebuffer(gl.FRAMEBUFFER, foF); gl.clear(gl.DEPTH_BUFFER_BIT); for (const o of l) if (fixe(o)) poser(o); cleF = k; }
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, foF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fo); gl.blitFramebuffer(0, 0, TO, TO, 0, 0, TO, TO, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fo);
      for (const o of l) if (!fixe(o) && o.id !== 'etabli' && o.id !== 'calque') poser(o);
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); stats.ombres++; return LP;
    }
    function dessiner(e, cam, fbo, w, h, opt) {
      const niv = (opt && opt.niveau) || 'haute'; NO = niv === 'haute' ? 9 : 5; carteOmbre(niv === 'haute' ? 2048 : 1024); tenir(w, h, niv === 'eco' ? 0 : niv === 'moyenne' ? 2 : 4);
      pl.ajour(); if (fondV < 0 || (fondV !== version && !attente)) peindreFond();
      const l = liste(e), k = [w, h, niv, version, (e.soleil || 1).toFixed(3), e.expo, e.encre, pl.matiere.nom, cam.rayon, ...Array.from(cam.PV, (x) => x.toFixed(4))].join(), ch = pl.changements(), PV = cam.PV;
      let R = null; const tout = k !== cle, vu = new Map(); cle = k;
      const joindre = (q) => { R = R ? [Math.min(R[0], q[0]), Math.min(R[1], q[1]), Math.max(R[2], q[2]), Math.max(R[3], q[3])] : q; };
      for (const o of l) { const v = o.v + '|' + Array.from(o.M, (x) => x.toFixed(3)).join(); let a = avant.get(o.id); if (!a || a.v !== v || tout) { const c = coins(o), b = ecran(c, PV, w, h), s = o.id === 'etabli' ? b : ecran(portee(c), PV, w, h); if (!a || a.v !== v) { if (a) joindre(a.s); joindre(s); } a = { v, b, s }; } vu.set(o.id, a); }
      for (const [id, a] of avant) if (!vu.has(id)) joindre(a.s); avant = vu;
      const bouge = !!R; if (ch) joindre(ecran([[ch[0], ch[1], 2.2], [ch[2], ch[1], 2.2], [ch[0], ch[3], 2.2], [ch[2], ch[3], 2.2]].map((p) => [p[0] + e.avance, p[1], p[2]]), PV, w, h));
      if (tout) R = [0, 0, w, h];
      if (R) R = [Math.max(0, Math.floor(R[0]) - 3), Math.max(0, Math.floor(R[1]) - 3), Math.min(w, Math.ceil(R[2]) + 3), Math.min(h, Math.ceil(R[3]) + 3)];
      if (R && (R[2] <= R[0] || R[3] <= R[1])) R = null; stats.part = R ? (R[2] - R[0]) * (R[3] - R[1]) / (w * h) : 0;
      if (R) {
        const LP = ombres(l, cam, bouge || tout), rw = R[2] - R[0], rh = R[3] - R[1];
        gl.activeTexture(gl.TEXTURE14); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST); gl.scissor(R[0], R[1], rw, rh); gl.depthMask(true); gl.clearDepth(1); gl.clearColor(.03, .019, .012, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
        const com = { uPV: PV, uOmbM: LP, uOeil: cam.oeil, uOmb: { t: omb }, uExpo: e.expo || 1, uSoleil: e.soleil == null ? 1 : e.soleil, uCad: [w, h, .52, .62] };
        for (const o of l) {
          const b = vu.get(o.id).b; if (b[2] < R[0] || b[0] > R[2] || b[3] < R[1] || b[1] > R[3]) continue;
          const m = o.o.mat, cal = o.id === 'calque', defs = (o.nappe ? '#define NAPPE\n' : '') + (o.id === 'plateau' ? '#define PLATEAU\n' : '') + (cal ? '#define CALQUE\n' : ''), sous = m === 'PLAQUE';
          if (cal) fondre(cam, e, w, h);
          if (sous) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 6); }      // jamais au travers du papier
          if (cal) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
          C.utiliser(mat(m, SRC[m], defs), Object.assign({ uM: o.M }, com, o.u)); tirer(o.o);
          if (sous) gl.disable(gl.POLYGON_OFFSET_FILL); if (cal) { gl.disable(gl.BLEND); gl.depthMask(true); }
        }
        if (!e.calque) fondre(cam, e, w, h);
        gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.r.f); gl.disable(gl.SCISSOR_TEST); gl.blitFramebuffer(R[0], R[1], R[2], R[3], R[0], R[1], R[2], R[3], gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo || null); gl.viewport(0, 0, w, h); C.utiliser(pVue, { uT: T.r }); C.plein();
    }
    // le fond, en dernier : seulement là où rien ne le cache (profondeur 1)
    function fondre(cam, e, w, h) { const b = cam.base; gl.depthFunc(gl.LEQUAL); C.utiliser(pFond, { uX: b.x, uY: b.y, uZ: b.z, uK: [1 / cam.p[0], 1 / cam.p[5], cam.p[8], cam.p[9]], uMur: [MUR.x0, MUR.z0, MUR.x1 - MUR.x0, MUR.z1 - MUR.z0], uMy: MUR.y, uFond: fond, uFlou: [.0030, .0060], uOeil: cam.oeil, uExpo: e.expo || 1, uCad: [w, h, .52, .62] }); C.plein(); }
    return {
      dessiner, profil, stats, fondTexture: () => fond, tenue: () => T && T.r, oublier() { cle = ''; },
      liberer() { mort = true; for (const k in objets) sup(objets[k].g); sup(oFeuille.g); sup(oLange.g); for (const k in P) C.liberer(P[k]); for (const p of [pFond, pProf, pProfN, pVue]) C.liberer(p); for (const k in tx) C.liberer(tx[k]); if (fond) C.liberer(fond); if (T) { gl.deleteFramebuffer(T.f); gl.deleteRenderbuffer(T.c); gl.deleteRenderbuffer(T.z); C.liberer(T.r); } gl.deleteTexture(cube); gl.deleteTexture(omb); gl.deleteTexture(ombF); gl.deleteFramebuffer(fo); gl.deleteFramebuffer(foF); },
    };
    function sup(g) { gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vb); gl.deleteBuffer(g.ib); }
  }


  GV.presse = { programmes, creer, profil, math: { V, mult, trans, tourne, chaine, echelle, regard, perspective, ID }, RH, RB, ROUE: [0, ROUE_Y, ROUE_Z], SOL };
})();

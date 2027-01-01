/* Le manoir · la monture du sablier : laiton ouvragé, entièrement construit par le calcul (tours, tubes le long de courbes, volutes) et gravé par une image de hauteurs dessinée ici.
   Repère du verre : axe Y, col à 0 ; les bras et l'axe de rotation sont sur X. MR.laiton(finesse = 1) → { tournant, fixe } : tableaux { pos, nor, uv, ind }.
   finesse < 1 : les fils et les volutes ont moins de côtés (un triangle plus petit qu'un point se paie quatre fois) ; les grands tours restent ronds.
   uv : u le long du tour (répété), v dans une bande de la gravure (0 à 1 = bandes superposées) ; v < 0 : laiton lisse. */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {}, V = MR.V3, PI = Math.PI;
  let FIN = 1; const cotes = (n, m) => Math.max(m, Math.round(n * FIN));
  const neuf = () => ({ pos: [], nor: [], uv: [], ind: [] });
  /* objet de révolution ; profil : [r, y, bande?] ; les normales viennent du profil ; un point doublé fait une arête */
  const tour = (G, profil, n, o = {}) => {
    const base = G.pos.length / 3, M = o.m || ((p) => p), Mn = o.mn || M, rep = o.rep || 8, L = profil.length;
    for (let i = 0; i < L; i++) {
      const [r, y] = profil[i], v = profil[i][2] === undefined ? -1 : profil[i][2]; let a = profil[Math.max(0, i - 1)], b = profil[Math.min(L - 1, i + 1)]; if (a[0] === r && a[1] === y) a = profil[i]; if (b[0] === r && b[1] === y) b = profil[i];
      let dr = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dr, dy) || 1; dr /= l; dy /= l;
      for (let k = 0; k <= n; k++) { const t = k / n * 2 * PI, c = Math.cos(t), s = Math.sin(t); G.pos.push(...M([r * c, y, r * s])); G.nor.push(...Mn([dy * c, -dr, dy * s])); G.uv.push(k / n * rep, v); }
    }
    for (let i = 0; i < L - 1; i++) { if (profil[i][0] === profil[i + 1][0] && profil[i][1] === profil[i + 1][1]) continue; for (let k = 0; k < n; k++) { const q = base + i * (n + 1) + k, w = q + n + 1; G.ind.push(q, w, q + 1, q + 1, w, w + 1); } }
  };
  /* courbe de Catmull-Rom à travers des points [x, y, z, rayon] */
  const courbe = (P, pas) => { pas = cotes(pas, 4); const o = [], n = P.length; for (let i = 0; i < n - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n - 1, i + 2)]; for (let k = 0; k < pas; k++) { const t = k / pas, t2 = t * t, t3 = t2 * t; o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } o.push(P[n - 1].slice()); return o; };
  /* tube le long d'une courbe, section ronde ou à côtes, bouts fermés */
  const tube = (G, C, n, o = {}) => {
    n = o.cote ? cotes(n, 12) : cotes(n, 6);
    const base = G.pos.length / 3, L = C.length, cote = o.cote || 0; let h = null;
    for (let i = 0; i < L; i++) {
      const t = V.unite(V.moins(C[Math.min(L - 1, i + 1)], C[Math.max(0, i - 1)])); if (!h) h = V.unite(V.croix(t, Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0])); h = V.unite(V.plus(h, t, -V.dot(h, t))); const b = V.croix(t, h), R = Math.max(.001, C[i][3]);
      for (let k = 0; k <= n; k++) { const a = k / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), rr = R * (1 + cote * Math.cos(a * 5)), N = [h[0] * c + b[0] * s, h[1] * c + b[1] * s, h[2] * c + b[2] * s]; G.pos.push(C[i][0] + N[0] * rr, C[i][1] + N[1] * rr, C[i][2] + N[2] * rr); G.nor.push(...N); G.uv.push(k / n, -1); }
    }
    for (let i = 0; i < L - 1; i++) for (let k = 0; k < n; k++) { const q = base + i * (n + 1) + k, w = q + n + 1; G.ind.push(q, q + 1, w, q + 1, w + 1, w); }
    for (const [i, s] of [[0, -1], [L - 1, 1]]) { const t = V.unite(V.moins(C[Math.min(L - 1, i + 1)], C[Math.max(0, i - 1)])).map((x) => x * s), q = G.pos.length / 3; G.pos.push(C[i][0] + t[0] * C[i][3] * .6, C[i][1] + t[1] * C[i][3] * .6, C[i][2] + t[2] * C[i][3] * .6); G.nor.push(...t); G.uv.push(0, -1); const r = base + i * (n + 1); for (let k = 0; k < n; k++) s > 0 ? G.ind.push(q, r + k + 1, r + k) : G.ind.push(q, r + k, r + k + 1); }
  };
  /* volute : du point p (plan X-Y), direction a, s'enroule de tours ; finit par une perle */
  const volute = (G, p, a, taille, tours, sens, ep, z = 0) => {
    let C = [], x = p[0], y = p[1], t = a; let n = Math.round(22 * tours) + 10; const pas = taille * 2.6 / n; for (let i = 0; i <= n; i++) { const u = i / n; C.push([x, y, z, ep * (1 - .55 * u)]); const k = sens * (.9 + 7.5 * Math.pow(u, 1.7) * tours) / taille * pas; t += k; const e = pas * (1.25 - .85 * u); x += Math.cos(t) * e; y += Math.sin(t) * e; }
    { const m = cotes(n, 16), D = C; if (m < n) { C = []; for (let i = 0; i <= m; i++) C.push(D[Math.round(i / m * n)]); n = m; } }
    tube(G, C, 9); const f = C[n]; boule(G, [f[0], f[1], f[2]], ep * 1.05, cotes(10, 6));
  };
  const boule = (G, c, r, n) => { const P = []; for (let i = 0; i <= n / 2; i++) { const a = -PI / 2 + PI * i / (n / 2); P.push([Math.max(1e-4, r * Math.cos(a)), r * Math.sin(a)]); } tour(G, P, n, { m: (p) => V.plus(p, c), mn: (p) => p }); };
  /* recopie un morceau par une isométrie (det < 0 : triangles retournés) */
  const copier = (G, S, f, miroir) => { const b = G.pos.length / 3; for (let i = 0; i < S.pos.length; i += 3) { G.pos.push(...f([S.pos[i], S.pos[i + 1], S.pos[i + 2]])); G.nor.push(...f([S.nor[i], S.nor[i + 1], S.nor[i + 2]])); } G.uv.push(...S.uv); for (let i = 0; i < S.ind.length; i += 3) miroir ? G.ind.push(b + S.ind[i], b + S.ind[i + 2], b + S.ind[i + 1]) : G.ind.push(b + S.ind[i], b + S.ind[i + 1], b + S.ind[i + 2]); };
  const autour = (a) => { const c = Math.cos(a), s = Math.sin(a); return (p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };

  /* bandes de gravure (v) : 0–.25 losanges du col, .25–.5 rinceaux, .5–.75 perles, .75–1 godrons */
  const B = (i, t) => (i + .04 + .92 * t) / 4;
  MR.laiton = (finesse = 1) => {
    FIN = finesse;
    const T = neuf(), F = neuf(), R = MR.rayonVerre;
    /* le col : bague large, gorge, deux bourrelets */
    { const p = [[.33, -.62], [.42, -.62], [.42, -.62], [.47, -.595], [.625, -.575], [.66, -.545], [.66, -.505], [.63, -.475], [.63, -.475], [.56, -.46], [.545, -.43], [.545, -.43, B(2, 0)], [.56, -.385, B(2, .5)], [.545, -.34, B(2, 1)], [.545, -.34], [.53, -.325], [.53, -.325, B(0, 0)], [.545, -.16, B(0, .25)], [.55, 0, B(0, .5)], [.545, .16, B(0, .75)], [.53, .325, B(0, 1)], [.53, .325], [.545, .34], [.545, .34, B(2, 0)], [.56, .385, B(2, .5)], [.545, .43, B(2, 1)], [.545, .43], [.56, .46], [.63, .475], [.63, .475], [.66, .505], [.66, .545], [.625, .575], [.47, .595], [.42, .62], [.42, .62], [.33, .62]]; tour(T, p, 96, { rep: 8 }); }
    const H = neuf(); /* la moitié haute de la monture, recopiée en bas */
    /* la couronne : bague qui serre le verre, frise, bord, plateau rayonnant */
    { const r0 = R(5.93) + .012; tour(H, [[r0 - .03, 5.86], [r0 + .03, 5.84], [r0 + .03, 5.84], [r0 + .09, 5.87], [r0 + .11, 5.92], [r0 + .08, 5.97], [r0 + .03, 5.985], [r0 + .03, 5.985], [r0 + .035, 6.0, B(2, 0)], [r0 + .06, 6.04, B(2, .5)], [r0 + .035, 6.08, B(2, 1)], [r0 + .035, 6.08], [r0 + .03, 6.10], [r0 + .03, 6.10, B(1, 0)], [r0 + .065, 6.25, B(1, .5)], [r0 + .12, 6.40, B(1, 1)], [r0 + .12, 6.40], [r0 + .19, 6.42], [r0 + .225, 6.455], [r0 + .225, 6.49], [r0 + .19, 6.52], [r0 + .1, 6.53], [r0 + .1, 6.53], [r0 + .06, 6.50], [r0, 6.49], [r0, 6.49, B(3, 0)], [.5, 6.50, B(3, 1)], [.5, 6.50], [.46, 6.53], [.3, 6.545], [.001, 6.55]], 128, { rep: 14 });
      /* l'intérieur de la couronne, vu à travers le verre */
      tour(H, [[.001, 6.43], [r0 - .1, 6.42], [r0 - .02, 6.3], [r0 - .03, 5.86]], 64);
      /* la crête de fleurons */
      const f = neuf(), e = r0 + .17; volute(f, [0, 6.5], PI * .5, .11, 1.1, -1, .016); volute(f, [0, 6.5], PI * .5, .11, 1.1, 1, .016); tube(f, courbe([[0, 6.48, 0, .02], [0, 6.58, 0, .028], [0, 6.66, 0, .014], [0, 6.71, 0, .004]], 5), 8);
      for (let k = 0; k < 20; k++) { const q = autour((k + .5) / 20 * 2 * PI); copier(H, f, (p) => q([p[2] + 0, p[1], p[0]]).map((x, i) => x), true); const b = H.pos.length - f.pos.length, c = q([e, 0, 0]); for (let i = b; i < H.pos.length; i += 3) { H.pos[i] += c[0]; H.pos[i + 2] += c[2]; } } }
    /* un bras : suit le verre, passe par la boule, monte en colonnette, et rejoint la couronne par une crosse */
    { const A = neuf(), x = 2.72;
      tube(A, courbe([[.6, .5, 0, .05], [.63, .8, 0, .062], [.86, 1.4, 0, .06], [1.33, 2.1, 0, .06], [1.83, 2.8, 0, .06], [2.3, 3.45, 0, .058], [2.6, 3.95, 0, .056], [x, 4.3, 0, .055]], 9), 14, { cote: .035 });
      const c = (p) => [p[0] + x, p[1], p[2]], id = (p) => p;
      tour(A, [[.055, 4.22], [.1, 4.25], [.12, 4.28], [.1, 4.31], [.07, 4.33], [.07, 4.33], [.13, 4.37], [.19, 4.44], [.222, 4.52], [.226, 4.545], [.226, 4.545, B(2, 0)], [.24, 4.575, B(2, .5)], [.226, 4.605, B(2, 1)], [.226, 4.605], [.222, 4.63], [.19, 4.71], [.13, 4.78], [.07, 4.82], [.07, 4.82], [.1, 4.84], [.12, 4.87], [.1, 4.90], [.06, 4.93], [.05, 5.0], [.062, 5.3], [.066, 5.6], [.055, 5.95], [.05, 6.1], [.05, 6.1], [.09, 6.13], [.1, 6.16], [.09, 6.19], [.05, 6.21], [.045, 6.25], [.075, 6.31], [.07, 6.37], [.03, 6.45], [.012, 6.53], [.001, 6.6]], 28, { m: c, mn: id, rep: 6 });
      const r0 = R(5.93); tube(A, courbe([[x, 4.95, 0, .045], [x - .1, 5.35, 0, .05], [x - .38, 5.75, 0, .05], [x - .7, 6.02, 0, .046], [r0 + .08, 6.14, 0, .05]], 8), 12);
      volute(A, [x - .02, 5.3], PI * .42, .3, 1.15, 1, .034); volute(A, [x + .03, 5.5], PI * .35, .17, 1.2, -1, .024); volute(A, [x + .03, 5.5], -PI * .35, .15, 1.2, 1, .022); volute(A, [x - .42, 5.8], -PI * .1, .2, 1.1, 1, .026);
      volute(A, [.82, 1.28], PI * .02, .2, 1.15, 1, .028); volute(A, [1.0, 1.6], -PI * .12, .19, 1.15, 1, .024); volute(A, [2.42, 3.62], -PI * .02, .16, 1.15, 1, .024); volute(A, [2.5, 3.78], PI * .1, .13, 1.1, -1, .02);
      for (const y of [1.75, 2.45, 3.12]) { const u = R(y), q = Math.max(u + .09, 0); tour(A, [[.03, -.03], [.085, -.03], [.095, 0], [.085, .03], [.03, .03]], 14, { m: (p) => { const a = Math.atan2(R(y + .1) - R(y - .1), .2); return [q + .09 + p[0] * Math.cos(a) + p[1] * Math.sin(a), y - p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]; }, mn: (p) => { const a = Math.atan2(R(y + .1) - R(y - .1), .2); return [p[0] * Math.cos(a) + p[1] * Math.sin(a), -p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]; } }); }
      copier(H, A, (p) => p); copier(H, A, (p) => [-p[0], p[1], -p[2]]); }
    copier(T, H, (p) => p); copier(T, H, (p) => [p[0], -p[1], -p[2]]);

    /* ---- fixe : l'anneau du sol, la lyre, l'axe ---- */
    const s = -6.8; tour(F, [[2.72, s + .02], [2.74, s + .1], [2.74, s + .1], [2.8, s + .13], [2.85, s + .12], [2.85, s + .12, B(1, 0)], [3.0, s + .125, B(1, .5)], [3.15, s + .12, B(1, 1)], [3.15, s + .12], [3.2, s + .145], [3.27, s + .14], [3.32, s + .1], [3.34, s + .05], [3.34, s]], 160, { rep: 44 });
    { const A = neuf();
      tube(A, courbe([[3.02, s + .1, 0, .12], [3.1, s + .35, 0, .1], [3.2, s + .8, 0, .075], [3.24, s + 1.6, 0, .07], [3.22, s + 2.5, 0, .072], [3.02, s + 3.3, 0, .072], [2.6, s + 4.1, 0, .068], [2.02, s + 4.95, 0, .066], [1.48, s + 5.75, 0, .066], [1.14, s + 6.35, 0, .07], [1.0, s + 6.68, 0, .075]], 9), 14, { cote: .05 });
      /* palier et axe */
      const ax = (p) => [p[1], -p[0], p[2]]; tour(A, [[.1, .5], [.1, .7], [.1, .7], [.15, .72], [.17, .75], [.15, .78], [.12, .8], [.12, .8], [.2, .83], [.235, .9], [.24, .92], [.24, .92, B(2, 0)], [.255, .97, B(2, .5)], [.24, 1.02, B(2, 1)], [.24, 1.02], [.235, 1.04], [.2, 1.11], [.12, 1.14], [.12, 1.14], [.14, 1.17], [.12, 1.2], [.07, 1.22], [.09, 1.28], [.06, 1.35], [.001, 1.38]], 32, { m: ax, mn: ax, rep: 9 });
      /* pied à volutes, comme des vagues */
      volute(A, [3.1, s + .3], PI * .32, .36, 1.2, -1, .06); volute(A, [3.16, s + .62], PI * .4, .25, 1.2, -1, .042); volute(A, [3.02, s + .25], PI * .75, .26, 1.15, 1, .045); volute(A, [3.24, s + 1.5], PI * .3, .18, 1.15, -1, .028); volute(A, [3.24, s + 1.5], -PI * .3, .18, 1.15, 1, .028); volute(A, [2.2, s + 4.7], PI * .15, .24, 1.15, 1, .032); volute(A, [1.9, s + 5.15], PI * .3, .18, 1.15, -1, .028);
      for (const z of [-.16, .16]) { volute(A, [3.06, s + .16], PI * .2, .24, 1.1, 1, .05, z); }
      copier(F, A, (p) => p); copier(F, A, (p) => [-p[0], p[1], -p[2]]); }
    /* huit petites griffes sur l'anneau */
    { const g = neuf(); volute(g, [3.0, s + .11], PI * .5, .15, 1.2, -1, .032); volute(g, [3.0, s + .11], PI * .5, .11, 1.2, 1, .026); for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * 2 * PI; copier(F, g, autour(a)); } }
    const fin = (G) => ({ pos: new Float32Array(G.pos), nor: new Float32Array(G.nor), uv: new Float32Array(G.uv), ind: new Uint32Array(G.ind) });
    return { tournant: fin(T), fixe: fin(F) };
  };

  /* la gravure : hauteurs dessinées (1024 × 512, quatre bandes), un peu floutées */
  MR.gravure = () => {
    const c = document.createElement('canvas'), L = 1024, H = 512, h = 128; c.width = L; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, L, H); x.lineCap = 'round'; x.lineJoin = 'round';
    const trait = (w, g, f) => { for (const [e, m] of [[w * 1.9, 74], [w, g]]) { x.strokeStyle = `rgb(${m},${m},${m})`; x.lineWidth = e; x.beginPath(); f(); x.stroke(); } };
    const spirale = (cx, cy, r, a, t, s) => { for (let i = 0; i <= 30; i++) { const u = i / 30, q = a + s * u * t * 2 * PI, k = r * (1 - u * .9); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(q) * k, cy + Math.sin(q) * k); } };
    /* la bande va de v = 0 (haut de l'image) à 1 ; motif répété deux fois sur la largeur */
    for (let d = 0; d < 2; d++) { const X = d * 512 + 256;
      /* losange à feuille */ { const Y = 64; trait(7, 225, () => { x.moveTo(X, Y - 50); x.lineTo(X + 62, Y); x.lineTo(X, Y + 50); x.lineTo(X - 62, Y); x.closePath(); }); trait(5, 240, () => { x.moveTo(X, Y + 30); x.lineTo(X, Y - 30); for (const s of [-1, 1]) for (const q of [-12, 4, 18]) { x.moveTo(X, Y + q + 8); x.quadraticCurveTo(X + s * 14, Y + q + 4, X + s * 20, Y + q - 8); } }); for (const s of [-1, 1]) { trait(6, 215, () => { spirale(X + s * 118, Y - 20, 26, s > 0 ? PI : 0, 1.3, s); spirale(X + s * 118, Y + 22, 24, s > 0 ? PI : 0, 1.3, -s); }); trait(5, 200, () => { x.moveTo(X + s * 176, Y - 46); x.quadraticCurveTo(X + s * 196, Y, X + s * 176, Y + 46); x.moveTo(X + s * 160, Y); x.lineTo(X + s * 236, Y); }); } trait(9, 230, () => { x.moveTo(X + 255, Y - 30); x.lineTo(X + 255, Y + 30); x.moveTo(X - 255, Y - 30); x.lineTo(X - 255, Y + 30); }); }
      /* rinceau */ { const Y = 192; for (const k of [0, 1]) { const o = X - 256 + k * 256, s = k ? -1 : 1; trait(8, 225, () => { x.moveTo(o, Y + s * 30); x.bezierCurveTo(o + 70, Y + s * 60, o + 120, Y - s * 60, o + 256, Y - s * 30); }); trait(7, 235, () => { spirale(o + 98, Y - s * 16, 34, s * PI * .5, 1.5, s); spirale(o + 186, Y + s * 20, 28, -s * PI * .5, 1.4, -s); }); trait(6, 210, () => { for (const q of [30, 150, 226]) { x.moveTo(o + q, Y + s * 10); x.quadraticCurveTo(o + q + 16, Y - s * 24, o + q + 4, Y - s * 44); } }); } }
    }
    for (let k = 0; k < 32; k++) { const g = x.createRadialGradient(k * 32 + 16, 320, 2, k * 32 + 16, 320, 15); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#b0b0b0'); g.addColorStop(1, '#484848'); x.fillStyle = g; x.fillRect(k * 32, 264, 32, 112); }
    for (let k = 0; k < 16; k++) { const g = x.createLinearGradient(k * 64, 0, k * 64 + 64, 0); g.addColorStop(0, '#383838'); g.addColorStop(.18, '#a8a8a8'); g.addColorStop(.5, '#f2f2f2'); g.addColorStop(.82, '#a8a8a8'); g.addColorStop(1, '#383838'); x.fillStyle = g; x.fillRect(k * 64, 388, 64, 124); }
    const e = document.createElement('canvas'); e.width = L; e.height = H; const y = e.getContext('2d'); y.filter = 'blur(1.6px)'; y.drawImage(c, 0, 0); return e;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MR;
})(typeof window !== 'undefined' ? window : globalThis);

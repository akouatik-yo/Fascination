/* L'Auberge des témoins incompatibles · volumes (AU.m3) : vecteurs, matrices, maillage d'une scène, formes sculptées.
   Repère : x droite, y fond, z haut, mètres. Une scène = un seul maillage en deux parts :
   - les « plaques » (murs, sols, plafonds) : rectangles éclairés point par point (un texel de lumière tous les 2 à 4 cm) ;
   - les « volumes » (moulures, meubles, figurines) : éclairés à chaque sommet.
   Chaque texel et chaque sommet est un « point » dont au-3d-cuisson.js calcule la lumière reçue. */
(function (AU) {
  'use strict';
  const m3 = (AU.m3 = AU.m3 || {});
  const TAU = Math.PI * 2;

  /* ── vecteurs et matrices (colonnes) ── */
  const V = (m3.V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cx: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  });
  const X = (m3.X = {
    un: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
    mul(a, b) { const r = new Float32Array(16); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + i] * b[j * 4 + k]; r[j * 4 + i] = s; } return r; },
    repere: (o, x, y, z) => new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1]),
    pos: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
    tourZ(a, o) { const c = Math.cos(a), s = Math.sin(a); return X.repere(o || [0, 0, 0], [c, s, 0], [-s, c, 0], [0, 0, 1]); },
    echelle: (k, o) => X.repere(o || [0, 0, 0], [k, 0, 0], [0, k, 0], [0, 0, k]),
    point: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
    dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
    clip: (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; },
    vue(o, c, haut) {
      const f = V.norm(V.sub(c, o)), s = V.norm(V.cx(f, haut || [0, 0, 1])), u = V.cx(s, f);
      return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V.dot(s, o), -V.dot(u, o), V.dot(f, o), 1]);
    },
    /* tanX, tanY : demi-ouvertures ; dx, dy : décentrement (comme une chambre photographique), en unités d'image */
    perspective(tx, ty, a, b, dx, dy) { return new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, dx || 0, dy || 0, -(b + a) / (b - a), -1, 0, 0, -2 * a * b / (b - a), 0]); }
  });

  /* ── matières : couche de la planche de textures, teinte, rugosité, métal, relief, taille du carreau (m) ── */
  m3.COUCHES = ['lambris', 'papier', 'tapis', 'platre', 'parquet', 'noyer', 'chene', 'ronce', 'uni', 'nuit', 'pierre', 'dallage'];
  const MATS = (m3.MATIERES = [], m3.MAT = {});
  m3.matiere = function (nom, o) {
    const i = m3.MATIERES.length;
    m3.MATIERES.push(Object.assign({ nom, couche: 'uni', teinte: [1, 1, 1], rug: 0.6, metal: 0, relief: 0, taille: 1, emission: 0, uniforme: 0 }, o));
    MATS[nom] = i; return i;
  };
  m3.matiere('chene', { couche: 'chene', teinte: [0.46, 0.40, 0.34], rug: 0.42, relief: 0.004, taille: 0.8 });
  m3.matiere('noyer', { couche: 'noyer', teinte: [0.62, 0.80, 0.80], rug: 0.36, relief: 0.002, taille: 0.7 });
  m3.matiere('lambris', { couche: 'lambris', teinte: [1.25, 1.12, 1.0], rug: 0.42, relief: 0.004, taille: 1.1 });
  m3.matiere('ronce', { couche: 'ronce', teinte: [0.7, 0.68, 0.62], rug: 0.28, relief: 0.001, taille: 0.8 });
  m3.matiere('papier', { couche: 'papier', teinte: [0.52, 0.74, 0.74], rug: 0.72, relief: 0.003, taille: 1.15 });
  m3.matiere('tapis', { couche: 'tapis', teinte: [0.8, 0.9, 0.9], rug: 0.95, relief: 0.006, taille: 1.5 });
  m3.matiere('bordure', { couche: 'tapis', teinte: [0.30, 0.34, 0.62], rug: 0.95, relief: 0.006, taille: 0.6 });
  m3.matiere('parquet', { couche: 'parquet', teinte: [1.5, 1.05, 0.72], rug: 0.30, relief: 0.004, taille: 1.3 });
  m3.matiere('platre', { couche: 'platre', teinte: [0.94, 0.91, 0.86], rug: 0.85, relief: 0.0015, taille: 0.6 });
  m3.matiere('or', { teinte: [1.0, 0.70, 0.30], rug: 0.34, metal: 1 });
  m3.matiere('laiton', { teinte: [0.93, 0.68, 0.34], rug: 0.24, metal: 1 });
  m3.matiere('fer', { teinte: [0.16, 0.15, 0.15], rug: 0.5, metal: 0.7 });
  m3.matiere('cire', { teinte: [0.95, 0.86, 0.68], rug: 0.5, cire: 1 });
  m3.matiere('peint', { teinte: [1, 1, 1], rug: 0.42 });
  m3.matiere('cuir', { teinte: [0.20, 0.065, 0.028], rug: 0.40 });
  m3.matiere('porcelaine', { teinte: [1, 1, 1], rug: 0.16 });
  m3.matiere('mat', { teinte: [1, 1, 1], rug: 0.9 });
  m3.matiere('lueur', { teinte: [1, 1, 1], rug: 1, emission: 1 });
  m3.matiere('vitre', { couche: 'nuit', teinte: [0.40, 0.43, 0.52], rug: 0.08, emission: 1, vitre: 7 });
  m3.matiere('tableau', { couche: 'tableau', teinte: [1, 1, 1], rug: 0.9, uniforme: 0.2 });

  /* ── le maillage ── */
  m3.Maillage = function () {
    let mat = 0, teinte = [255, 255, 255], objet = 0, T = X.un(), ombre = 1, pas = 0.12;
    const pile = [];
    const vol = { pos: [], nor: [], uv: [], col: [], ids: [], idx: [], idxOmbre: [], idxRebond: [] };
    const pla = { pos: [], nor: [], uv: [], col: [], ids: [], lm: [], idx: [], idxOmbre: [], idxRebond: [] };
    const plaques = [];
    const B = {
      vol, pla, plaques,
      mat(n) { mat = typeof n === 'string' ? MATS[n] : n; if (mat == null) throw new Error('matière inconnue ' + n); return B; },
      teinte(r, g, b) { teinte = r == null ? [255, 255, 255] : [r * 255, g * 255, b * 255]; return B; },
      objet(i) { objet = i; return B; },
      /* 0 : ne porte pas d'ombre ; 1 : partout ; 2 : seulement pour les sources (trop menu pour compter dans les rebonds) */
      ombre(o) { ombre = +o; return B; },
      pas(p) { pas = p; return B; },
      avec(m, f) { pile.push(T); T = X.mul(T, m); f(B); T = pile.pop(); return B; },
      matrice: () => T
    };
    const dir = (n) => V.norm(X.dir(T, n));
    function sommet(p, n, u, v, t) {
      const q = X.point(T, p), m = dir(n);
      vol.pos.push(q[0], q[1], q[2]); vol.nor.push(m[0], m[1], m[2]); vol.uv.push(u, v);
      t = t || teinte; vol.col.push(t[0], t[1], t[2], 255); vol.ids.push(mat, objet, 0, 0);
      return vol.pos.length / 3 - 1;
    }
    function tri(a, b, c) { vol.idx.push(a, b, c); if (ombre) vol.idxOmbre.push(a, b, c); if (ombre === 1) vol.idxRebond.push(a, b, c); }
    B.sommet = sommet; B.tri = tri;

    /* grille (nu+1)×(nv+1) ; f(i, j) → { p, n, u, v, t? } ; sens direct vu du côté de n si du×dv = n */
    B.grille = function (nu, nv, f, inverse) {
      const b = vol.pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = f(i, j); sommet(s.p, s.n, s.u, s.v, s.t); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = b + j * (nu + 1) + i, d = a + nu + 1;
        if (inverse) { tri(a, d, a + 1); tri(a + 1, d, d + 1); } else { tri(a, a + 1, d); tri(a + 1, d + 1, d); }
      }
      return B;
    };
    /* quadrilatère a b c d (direct), subdivisé ; fil : la longueur du bois va de a vers b (0) ou de a vers d (1) */
    B.quad = function (a, b, c, d, fil, decal, p0) {
      const lu = Math.max(V.len(V.sub(b, a)), V.len(V.sub(c, d))), lv = Math.max(V.len(V.sub(d, a)), V.len(V.sub(c, b)));
      const pp = p0 || pas, nu = Math.max(1, Math.min(120, Math.ceil(lu / pp))), nv = Math.max(1, Math.min(120, Math.ceil(lv / pp)));
      const n = V.norm(V.cx(V.sub(b, a), V.sub(d, a))), o = decal || 0;
      return B.grille(nu, nv, (i, j) => { const s = i / nu, t = j / nv; return { p: V.mix(V.mix(a, b, s), V.mix(d, c, s), t), n, u: fil ? s * lu + o : t * lv + o, v: (fil ? t * lv : s * lu) + o * 1.7 }; });
    };
    /* boîte ; fil 'x' | 'y' | 'z' : sens du bois ; faces : lettres à omettre (g d a f b h : gauche droite avant fond bas haut) */
    B.boite = function (x0, x1, y0, y1, z0, z1, o) {
      o = o || {}; const fil = o.fil || 'z', sans = o.sans || '', k = o.decal != null ? o.decal : (x0 * 3.1 + y0 * 1.7 + z0 * 2.3) % 1;
      const P = (i, j, l) => [i ? x1 : x0, j ? y1 : y0, l ? z1 : z0];
      if (!sans.includes('a')) B.quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), fil !== 'x', k);
      if (!sans.includes('f')) B.quad(P(1, 1, 0), P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), fil !== 'x', k);
      if (!sans.includes('g')) B.quad(P(0, 1, 0), P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), fil !== 'y', k);
      if (!sans.includes('d')) B.quad(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1), fil !== 'y', k);
      if (!sans.includes('h')) B.quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), fil !== 'x', k);
      if (!sans.includes('b')) B.quad(P(0, 1, 0), P(1, 1, 0), P(1, 0, 0), P(0, 0, 0), fil !== 'x', k);
      return B;
    };
    /* moulure : profil [[a, b, lisse?], …] (a = saillie le long de `sortie`, b = le long de `travers`) glissé sur un chemin plan, onglets compris.
       plan : { sortie:[..], } : direction de saillie, constante ; le travers est sortie × tangente (vers l'intérieur d'un chemin direct) */
    B.moulure = function (profil, chemin, sortie, o) {
      o = o || {}; const ferme = !!o.ferme, N = chemin.length, S = V.norm(sortie);
      const seg = ferme ? N : N - 1, tg = [], tr = [];
      for (let i = 0; i < seg; i++) { tg[i] = V.norm(V.sub(chemin[(i + 1) % N], chemin[i])); tr[i] = V.cx(S, tg[i]); }
      const onglet = (i) => {
        const a = ferme ? (i - 1 + seg) % seg : Math.max(0, i - 1), b = ferme ? i % seg : Math.min(seg - 1, i);
        const m = V.add(tr[a], tr[b]), k = 2 / Math.max(0.2, V.dot(m, m)); return V.mul(m, k);
      };
      /* normales du profil, par facette, adoucies si lisse */
      const M = profil.length, pn = [], sg = profil[M - 1][1] < profil[0][1] ? -1 : 1;
      for (let k = 0; k < M - 1; k++) { const da = profil[k + 1][0] - profil[k][0], db = profil[k + 1][1] - profil[k][1], l = Math.hypot(da, db) || 1; pn[k] = [db / l * sg, -da / l * sg]; }
      let long = o.decal || 0;
      for (let i = 0; i < seg; i++) {
        const A = chemin[i], Z = chemin[(i + 1) % N], ma = onglet(i), mz = onglet(i + 1), L = V.len(V.sub(Z, A)), n = Math.max(1, Math.ceil(L / (o.pas || pas)));
        let large = 0;
        for (let k = 0; k < M - 1; k++) {
          const p = profil[k], q = profil[k + 1], lw = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const np = p[2] && k > 0 ? [(pn[k - 1][0] + pn[k][0]) / 2, (pn[k - 1][1] + pn[k][1]) / 2] : pn[k];
          const nq = q[2] && k < M - 2 ? [(pn[k + 1][0] + pn[k][0]) / 2, (pn[k + 1][1] + pn[k][1]) / 2] : pn[k];
          const w0 = large; large += lw;
          B.grille(n, 1, (s, t) => {
            const u = s / n, pr = t ? q : p, nn = t ? nq : np;
            const base = V.mix(V.add(A, V.mul(ma, pr[1])), V.add(Z, V.mul(mz, pr[1])), u);
            return { p: V.add(base, V.mul(S, pr[0])), n: V.add(V.mul(S, nn[0]), V.mul(tr[i], nn[1])), u: t ? w0 + lw : w0, v: long + u * L };
          }, !o.envers);
        }
        long += L + 0.31;
      }
      return B;
    };
    /* pièce tournée autour de z : profil [[r, z, lisse], …] de bas en haut */
    B.tour = function (profil, n, o) {
      o = o || {}; n = n || 16; const M = profil.length, a0 = o.a0 || 0, a1 = o.a1 || TAU;
      const pn = []; for (let k = 0; k < M - 1; k++) { const dr = profil[k + 1][0] - profil[k][0], dz = profil[k + 1][1] - profil[k][1], l = Math.hypot(dr, dz) || 1; pn[k] = [dz / l, -dr / l]; }
      const doux = (k) => profil[k][2] !== 0 && k > 0 && k < M - 1;
      let vv = 0;
      for (let k = 0; k < M - 1;) {
        /* tronçon continu : jusqu'au prochain angle vif */
        let e = k + 1; while (e < M - 1 && doux(e)) e++;
        const lignes = []; for (let i = k; i <= e; i++) {
          const na = i > k ? pn[i - 1] : pn[k], nb = i < e ? pn[i] : pn[e - 1];
          if (i > k) vv += Math.hypot(profil[i][0] - profil[i - 1][0], profil[i][1] - profil[i - 1][1]);
          lignes.push({ r: profil[i][0], z: profil[i][1], n: [(na[0] + nb[0]) / 2, (na[1] + nb[1]) / 2], v: vv });
        }
        B.grille(n, lignes.length - 1, (i, j) => { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a), l = lignes[j]; return { p: [l.r * c, l.r * s, l.z], n: [l.n[0] * c, l.n[0] * s, l.n[1]], u: i / n * 0.35, v: l.v }; });
        k = e;
      }
      return B;
    };
    /* profil tourné passant en douceur par des points donnés (Catmull-Rom) ; q points par intervalle */
    B.galbe = (pts, n, q) => { const r = []; q = q || 5; const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < q; k++) { const t = k / q, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); r.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } r.push(P(pts.length - 1).slice(0, 2)); return B.tour(r, n); };
    /* tube le long d'une courbe ; rayon nombre ou f(t) */
    B.tube = function (pts, rayon, n) {
      n = n || 8; const M = pts.length, R = typeof rayon === 'function' ? rayon : () => rayon;
      let N = null; const an = [];
      for (let i = 0; i < M; i++) {
        const t = V.norm(V.sub(pts[Math.min(M - 1, i + 1)], pts[Math.max(0, i - 1)]));
        if (!N) N = V.norm(V.cx(t, Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0])); else N = V.norm(V.sub(N, V.mul(t, V.dot(N, t))));
        an.push({ p: pts[i], n: N, b: V.cx(t, N), r: R(i / (M - 1)) });
      }
      return B.grille(n, M - 1, (i, j) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), k = an[j], d = V.add(V.mul(k.n, c), V.mul(k.b, s)); return { p: V.add(k.p, V.mul(d, k.r)), n: d, u: i / n * 0.2, v: j * 0.05 }; });
    };
    /* maillage tout fait : { pos, nor, idx, col?, mats? } */
    B.poser = function (g) {
      const b = vol.pos.length / 3, n = g.pos.length / 3, m0 = mat;
      for (let i = 0; i < n; i++) {
        if (g.mats) mat = g.mats[i];
        sommet([g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], [g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]], g.pos[i * 3], g.pos[i * 3 + 2], g.col ? [g.col[i * 3] * 255, g.col[i * 3 + 1] * 255, g.col[i * 3 + 2] * 255] : null);
      }
      for (let i = 0; i < g.idx.length; i += 3) tri(b + g.idx[i], b + g.idx[i + 1], b + g.idx[i + 2]);
      mat = m0; return B;
    };
    /* plaque éclairée au texel : origine o, côtés eu, ev (vecteurs entiers) ; normale eu×ev ; grain = m par texel */
    B.plaque = function (o, eu, ev, op) {
      op = op || {}; const lu = V.len(eu), lv = V.len(ev), g = op.grain || 0.035, sub = op.sub || 0.4;
      const w = Math.max(2, Math.ceil(lu / g) + 1), h = Math.max(2, Math.ceil(lv / g) + 1);
      const O = X.point(T, o), U = X.dir(T, eu), W = X.dir(T, ev), n = V.norm(V.cx(U, W));
      const k = { o: O, eu: U, ev: W, n, w, h, x: 0, y: 0, mat, objet, col: teinte.slice(), b: pla.pos.length / 3, nu: 0, nv: 0 };
      const nu = (k.nu = Math.max(1, Math.ceil(lu / sub))), nv = (k.nv = Math.max(1, Math.ceil(lv / sub))), ou = op.u || 0, ov = op.v || 0;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const s = i / nu, t = j / nv;
        pla.pos.push(O[0] + U[0] * s + W[0] * t, O[1] + U[1] * s + W[1] * t, O[2] + U[2] * s + W[2] * t); pla.nor.push(n[0], n[1], n[2]);
        if (op.uv) pla.uv.push(op.uv[0] + (op.uv[2] - op.uv[0]) * s, op.uv[1] + (op.uv[3] - op.uv[1]) * t);
        else if (op.tourne) pla.uv.push(t * lv + ov, s * lu + ou); else pla.uv.push(s * lu + ou, t * lv + ov);
        pla.col.push(teinte[0], teinte[1], teinte[2], 255); pla.ids.push(mat, objet, 0, 0); pla.lm.push(s, t);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = k.b + j * (nu + 1) + i, d = a + nu + 1; const f = [a, a + 1, d, a + 1, d + 1, d];
        pla.idx.push(...f); if (ombre && !op.sansOmbre) pla.idxOmbre.push(...f);
      }
      plaques.push(k); return B;
    };
    /* mur percé : rectangle lu × lv depuis o le long de u et v (unitaires), trous [[u0, u1, v0, v1], …] */
    B.mur = function (o, u, v, lu, lv, trous, op) {
      op = op || {}; const us = [0, lu], vs = [0, lv];
      for (const t of trous || []) { us.push(t[0], t[1]); vs.push(t[2], t[3]); }
      const tri1 = (a, m) => [...new Set(a.map((x) => +Math.max(0, Math.min(m, x)).toFixed(4)))].sort((x, y) => x - y);
      const U = tri1(us, lu), W = tri1(vs, lv);
      for (let i = 0; i < U.length - 1; i++) {
        let j = 0;
        while (j < W.length - 1) {
          const cu = (U[i] + U[i + 1]) / 2, dans = (jj) => (trous || []).some((t) => cu > t[0] && cu < t[1] && (W[jj] + W[jj + 1]) / 2 > t[2] && (W[jj] + W[jj + 1]) / 2 < t[3]);
          if (dans(j)) { j++; continue; }
          let e = j + 1; while (e < W.length - 1 && !dans(e)) e++;
          B.plaque(V.add(V.add(o, V.mul(u, U[i])), V.mul(v, W[j])), V.mul(u, U[i + 1] - U[i]), V.mul(v, W[e] - W[j]), Object.assign({}, op, { u: (op.u || 0) + U[i], v: (op.v || 0) + W[j] }));
          j = e;
        }
      }
      return B;
    };

    /* ── fin : planche de lumière et points à éclairer ── */
    B.finir = function () {
      const L = 1024, nVol = vol.pos.length / 3, hVol = Math.ceil(nVol / 64 / (L / 8)) * 8;
      /* place de chaque sommet dans la planche : par carrés de 8 × 8 rangés de proche en proche (même objet, même orientation,
         voisins dans l'espace, courbe de Morton) ; la lumière y varie doucement et se comprime bien */
      const ou = (vol.ou = new Uint16Array(nVol * 2)), cle = new Float64Array(nVol), bo = Array.from({ length: 16 }, () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]), eta = (v) => { v = (v | (v << 8)) & 0xf00f; v = (v | (v << 4)) & 0xc30c3; return (v | (v << 2)) & 0x249249; };
      for (let i = 0; i < nVol; i++) { const b = bo[vol.ids[i * 4 + 1]]; for (let j = 0; j < 3; j++) { const v = vol.pos[i * 3 + j]; if (v < b[j]) b[j] = v; if (v > b[j + 3]) b[j + 3] = v; } }
      for (let i = 0; i < nVol; i++) { const o = vol.ids[i * 4 + 1], b = bo[o], n = [0, 1, 2].map((j) => vol.nor[i * 3 + j]), a = Math.abs(n[0]) > Math.abs(n[1]) ? (Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2) : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2; let k = 0; for (let j = 0; j < 3; j++) k += eta(Math.min(255, (vol.pos[i * 3 + j] - b[j]) / Math.max(1e-6, b[j + 3] - b[j]) * 255.99 | 0)) << j; cle[i] = ((o * 6 + a * 2 + (n[a] < 0 ? 1 : 0)) * 16777216 + k) * 262144 + i; }
      cle.sort(); const pl = (t) => { const b = t >> 6, q = t & 63; return [(b % (L / 8)) * 8 + ((q & 1) | (q >> 1 & 2) | (q >> 2 & 4)), Math.floor(b / (L / 8)) * 8 + ((q >> 1 & 1) | (q >> 2 & 2) | (q >> 3 & 4))]; };
      for (let t = 0; t < nVol; t++) { const i = cle[t] % 262144, p = pl(t); ou[i * 2] = p[0]; ou[i * 2 + 1] = p[1]; }
      const tx = (i) => ou[i * 2 + 1] * L + ou[i * 2];
      let x = 0, y = hVol, rang = 0;
      for (const p of plaques.slice().sort((a, b) => b.h - a.h)) {
        if (p.w > L) throw new Error('plaque trop large');
        if (x + p.w > L) { x = 0; y += rang; rang = 0; }
        p.x = x; p.y = y; x += p.w; rang = Math.max(rang, p.h);
      }
      const H = y + rang;
      const P = new Float32Array(L * H * 4), Nn = new Float32Array(L * H * 4), aire = new Float32Array(L * H), albedo = new Uint8Array(L * H);
      for (let i = 0; i < L * H; i++) P[i * 4 + 3] = -1;
      for (let i = 0; i < nVol; i++) {
        const k = tx(i); P[k * 4] = vol.pos[i * 3]; P[k * 4 + 1] = vol.pos[i * 3 + 1]; P[k * 4 + 2] = vol.pos[i * 3 + 2]; P[k * 4 + 3] = vol.ids[i * 4 + 1];
        Nn[k * 4] = vol.nor[i * 3]; Nn[k * 4 + 1] = vol.nor[i * 3 + 1]; Nn[k * 4 + 2] = vol.nor[i * 3 + 2]; albedo[k] = vol.ids[i * 4];
      }
      const q = vol.pos, m = vol.nor;
      /* toutes les faces tournées du côté de leurs normales (utile pour ne pas dessiner les dos) */
      for (const ix of [vol.idx, vol.idxOmbre, vol.idxRebond]) for (let t = 0; t < ix.length; t += 3) {
        const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
        const ux = q[b] - q[a], uy = q[b + 1] - q[a + 1], uz = q[b + 2] - q[a + 2], vx = q[c] - q[a], vy = q[c + 1] - q[a + 1], vz = q[c + 2] - q[a + 2];
        if ((uy * vz - uz * vy) * (m[a] + m[b] + m[c]) + (uz * vx - ux * vz) * (m[a + 1] + m[b + 1] + m[c + 1]) + (ux * vy - uy * vx) * (m[a + 2] + m[b + 2] + m[c + 2]) < 0) { const x = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = x; }
      }
      for (let t = 0; t < vol.idx.length; t += 3) {
        const a = vol.idx[t] * 3, b = vol.idx[t + 1] * 3, c = vol.idx[t + 2] * 3;
        const ux = q[b] - q[a], uy = q[b + 1] - q[a + 1], uz = q[b + 2] - q[a + 2], vx = q[c] - q[a], vy = q[c + 1] - q[a + 1], vz = q[c + 2] - q[a + 2];
        const s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 6;
        aire[tx(a / 3)] += s; aire[tx(b / 3)] += s; aire[tx(c / 3)] += s;
      }
      for (const p of plaques) {
        const s = V.len(p.eu) * V.len(p.ev) / (p.w * p.h);
        for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
          const k = (p.y + j) * L + p.x + i, u = 0.004 + 0.992 * i / (p.w - 1), v = 0.004 + 0.992 * j / (p.h - 1);
          P[k * 4] = p.o[0] + p.eu[0] * u + p.ev[0] * v; P[k * 4 + 1] = p.o[1] + p.eu[1] * u + p.ev[1] * v; P[k * 4 + 2] = p.o[2] + p.eu[2] * u + p.ev[2] * v; P[k * 4 + 3] = p.objet;
          Nn[k * 4] = p.n[0]; Nn[k * 4 + 1] = p.n[1]; Nn[k * 4 + 2] = p.n[2]; aire[k] = s; albedo[k] = p.mat;
        }
        for (let i = p.b; i < p.b + (p.nu + 1) * (p.nv + 1); i++) { pla.lm[i * 2] = (p.x + 0.5 + pla.lm[i * 2] * (p.w - 1)) / L; pla.lm[i * 2 + 1] = (p.y + 0.5 + pla.lm[i * 2 + 1] * (p.h - 1)) / H; }
      }
      return { L, H, hVol, nVol, P, N: Nn, aire, albedo, vol, pla };
    };
    return B;
  };

  /* ── formes sculptées : champ de distance → maillage (surface nets), par blocs, d'après S. Gibson 1998 ── */
  const S = (m3.S = {
    sphere: (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - r,
    ellipse(p, c, r) { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]; const k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k0 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1; },
    capsule(p, a, b, r0, r1) {
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
      const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
      return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (r0 + ((r1 == null ? r0 : r1) - r0) * h);
    },
    boite(p, c, d, r) { const x = Math.abs(p[0] - c[0]) - d[0] + r, y = Math.abs(p[1] - c[1]) - d[1] + r, z = Math.abs(p[2] - c[2]) - d[2] + r; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r; },
    tore(p, c, R, r) { return Math.hypot(Math.hypot(p[0] - c[0], p[1] - c[1]) - R, p[2] - c[2]) - r; },
    union(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
    max(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; },
    moins(a, b, k) { const h = Math.max(k - Math.abs(-b - a), 0) / k; return Math.max(a, -b) + h * h * k * 0.25; }
  });
  /* f(p) → distance ; peindre(p) → { mat, col:[r, g, b] } ; boîte [min, max], pas de la grille */
  /* f peut être une liste de pièces [{ f, k, … }] réunies par fondu : dans chaque bloc on ne calcule que les pièces voisines */
  m3.sculpterPas = function* (f, mn, mx, h, peindre) {
    const nx = Math.ceil((mx[0] - mn[0]) / h) + 1, ny = Math.ceil((mx[1] - mn[1]) / h) + 1, nz = Math.ceil((mx[2] - mn[2]) / h) + 1;
    const G = new Float32Array(nx * ny * nz).fill(1), K = 6, marge = h * K * 0.9, L = Array.isArray(f) ? f : null, bx = Math.ceil(nx / K), by = Math.ceil(ny / K), voisins = L ? [] : null;
    const reunir = (q, p) => { let d = 9; for (let i = 0; i < q.length; i++) { const e = q[i].f(p); d = d === 9 ? e : S.union(d, e, q[i].k); } return d; };
    if (L) f = (p) => reunir(L, p);
    for (let k = 0; k < nz; k += K) for (let j = 0; j < ny; j += K) { yield; for (let i = 0; i < nx; i += K) {
      const c0 = [mn[0] + (i + K / 2) * h, mn[1] + (j + K / 2) * h, mn[2] + (k + K / 2) * h]; let d, q = null, fq = f;
      if (L) {
        const e = new Array(L.length); let m = 9; for (let r = 0; r < L.length; r++) { e[r] = L[r].f(c0); if (e[r] < m) m = e[r]; }
        q = L.filter((x, r) => e[r] < m + marge * 2.6 + x.k); d = m; voisins[((k / K) * by + j / K) * bx + i / K] = q; fq = (p) => reunir(q, p);
      } else d = f(c0);
      const signe = d < 0 ? -1 : 1, loin = Math.abs(d) > marge * 1.7 + (L ? 0.01 : 0);
      for (let c = k; c < Math.min(nz, k + K); c++) for (let b = j; b < Math.min(ny, j + K); b++) for (let a = i; a < Math.min(nx, i + K); a++)
        G[(c * ny + b) * nx + a] = loin ? signe : fq([mn[0] + a * h, mn[1] + b * h, mn[2] + c * h]);
    } }
    const pres = (p) => voisins[(Math.floor(Math.max(0, p[2] - mn[2]) / h / K) * by + Math.floor(Math.max(0, p[1] - mn[1]) / h / K)) * bx + Math.floor(Math.max(0, p[0] - mn[0]) / h / K)] || L;
    const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], sx = 1, sy = nx, sz = nx * ny;
    const AR = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = (yield, 0); j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = k * sz + j * sy + i, g = [G[o], G[o + sx], G[o + sy], G[o + sx + sy], G[o + sz], G[o + sx + sz], G[o + sy + sz], G[o + sx + sy + sz]];
      let m = 0; for (let c = 0; c < 8; c++) if (g[c] < 0) m |= 1 << c;
      if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of AR) if ((g[a] < 0) !== (g[b] < 0)) { const t = g[a] / (g[a] - g[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
      id[o] = pos.length / 3; pos.push(mn[0] + (i + x / n) * h, mn[1] + (j + y / n) * h, mn[2] + (k + z / n) * h);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = k * sz + j * sy + i, a = G[o] < 0;
      if (a !== G[o + sx] < 0) face(o, sy, sz, a); if (a !== G[o + sy] < 0) face(o, sz, sx, a); if (a !== G[o + sz] < 0) face(o, sx, sy, a);
    }
    function face(o, u, v, s) { const a = id[o], b = id[o - u], c = id[o - u - v], d = id[o - v]; if (a < 0 || b < 0 || c < 0 || d < 0) return; if (s) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); }
    const n = pos.length / 3, nor = new Float32Array(n * 3), col = peindre ? new Float32Array(n * 3) : null, mats = peindre ? new Uint8Array(n) : null, e = h * 0.35;
    for (let i = 0; i < n; i++) {
      if (!(i & 127)) yield;
      const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
      /* un pas de Newton : le sommet se pose sur la forme */
      const q = L ? pres(p) : null, f1 = L ? (x) => reunir(q, x) : f; let g;
      for (let r = 0; r < 2; r++) {
        g = [f1([p[0] + e, p[1], p[2]]) - f1([p[0] - e, p[1], p[2]]), f1([p[0], p[1] + e, p[2]]) - f1([p[0], p[1] - e, p[2]]), f1([p[0], p[1], p[2] + e]) - f1([p[0], p[1], p[2] - e])];
        const l = Math.hypot(g[0], g[1], g[2]) || 1; g = [g[0] / l, g[1] / l, g[2] / l];
        if (!r) { const d = Math.max(-h * 0.5, Math.min(h * 0.5, f1(p))); p[0] -= g[0] * d; p[1] -= g[1] * d; p[2] -= g[2] * d; }
      }
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; nor.set(g, i * 3);
      if (peindre) { const c = peindre(p, q); mats[i] = MATS[c.mat]; col.set(c.col, i * 3); }
    }
    return { pos, nor, idx, col, mats };
  };
  const finir = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
  m3.sculpter = (...a) => finir(m3.sculpterPas(...a));
  /* l'atelier du sculpteur : chaque figure se taille par petits coups, pendant qu'on regarde l'entrée ; demandée trop tôt, elle est
     achevée sur-le-champ */
  const figures = {};
  m3.figure = (nom, faire) => { figures[nom] = { faire, g: null, r: null }; m3[nom] = () => { const f = figures[nom]; if (!f.r) { f.r = finir(f.g || (f.g = f.faire())); f.g = null; } return f.r; }; };
  /* une seule figure, par tranches de ms : vrai quand elle est prête (ouverture d'une pièce, sans figer l'image) */
  m3.sculpterFigure = (nom, ms) => { const f = figures[nom], t = performance.now(); if (!f || f.r) return true; f.g = f.g || f.faire(); while (performance.now() - t < ms) { const r = f.g.next(); if (r.done) { f.r = r.value; f.g = null; return true; } } return false; };
  m3.sculpterUnPeu = (ms) => { const t = performance.now(); for (const n in figures) { const f = figures[n]; if (f.r) continue; f.g = f.g || f.faire(); while (performance.now() - t < ms) { const r = f.g.next(); if (r.done) { f.r = r.value; f.g = null; break; } } if (!f.r) return false; } return true; };
})(window.AU);

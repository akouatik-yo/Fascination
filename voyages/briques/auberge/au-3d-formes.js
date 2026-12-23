/* L'Auberge · le mobilier (AU.m3.F) : portes, moulures, cadres dorés, bougies, lustre, balustres.
   Chaque forme se construit au pied de son repère : contre un mur, le mur est le plan y = 0 et la pièce est du côté y < 0. */
(function (AU) {
  'use strict';
  const m3 = (AU.m3 = AU.m3 || {}), V = m3.V, X = m3.X, TAU = Math.PI * 2;
  const F = (m3.F = {});
  const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cz + r * Math.sin(a), 1]; });

  /* profils de moulure [saillie, travers, lisse] : le travers va de l'intérieur du chemin vers… l'extérieur si négatif */
  F.profils = {
    chambranle: [[0, 0], [0.012, 0], [0.018, -0.01, 1], [0.022, -0.02, 1], [0.022, -0.028], [0.03, -0.034, 1], [0.034, -0.05, 1], [0.034, -0.075], [0.042, -0.08, 1], [0.05, -0.092, 1], [0.05, -0.108], [0.044, -0.115], [0, -0.115]],
    panneau: [[0, 0.03], [0.004, 0.03], [0.012, 0.022, 1], [0.016, 0.014, 1], [0.012, 0.007, 1], [0.012, 0.004], [0.02, 0, 1], [0.014, -0.006, 1], [0, -0.01]],
    plinthe: [[0.03, 0], [0.03, 0.13], [0.026, 0.137], [0.02, 0.15, 1], [0.012, 0.165, 1], [0.01, 0.18], [0, 0.18]],
    cimaise: [[0, -0.05], [0.012, -0.045, 1], [0.02, -0.03, 1], [0.022, -0.016], [0.04, -0.012, 1], [0.048, 0, 1], [0.04, 0.014, 1], [0.028, 0.02], [0, 0.02]],
    corniche: [[0, -0.2], [0.014, -0.2], [0.014, -0.175], [0.024, -0.165, 1], [0.05, -0.135, 1], [0.062, -0.1, 1], [0.064, -0.09], [0.085, -0.085], [0.09, -0.06, 1], [0.115, -0.04, 1], [0.14, -0.034], [0.14, -0.012], [0.15, 0]]
  };
  const rect = (x0, x1, z0, z1, y) => [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]];
  /* cadre mouluré rectangulaire posé sur un plan y = cst, saillie vers -y */
  F.cadre = (B, x0, x1, z0, z1, y, pr, o) => B.moulure(pr || F.profils.panneau, rect(x0, x1, z0, z1, y), [0, -1, 0], Object.assign({ ferme: 1, pas: 0.2 }, o));

  /* ── porte : baie l × h, mur d'épaisseur e, battant entrouvert de `angle` vers la pièce voisine (y > 0) ── */
  F.porte = function (B, o) {
    const l = o.l || 0.95, h = o.h || 2.12, e = o.e || 0.2, a = o.angle == null ? 0.6 : o.angle, g = o.gonds === 'd' ? 1 : -1;
    B.mat('noyer');
    B.moulure(F.profils.chambranle, [[l / 2, 0, 0], [l / 2, 0, h], [-l / 2, 0, h], [-l / 2, 0, 0]].reverse(), [0, -1, 0], { pas: 0.16 });
    B.boite(-l / 2 - 0.03, -l / 2, -0.004, e, 0, h, { sans: 'gfhb' }); B.boite(l / 2, l / 2 + 0.03, -0.004, e, 0, h, { sans: 'dfhb' }); B.boite(-l / 2, l / 2, -0.004, e, h, h + 0.03, { sans: 'hf', fil: 'x' });
    /* entablement : petite corniche au-dessus, avec le cartouche du nom */
    B.boite(-l / 2 - 0.11, l / 2 + 0.11, -0.03, 0, h + 0.115, h + 0.3, { fil: 'x', sans: 'fb' });
    for (const [z0, z1, d] of [[0.30, 0.318, 0.012], [0.318, 0.332, 0.03], [0.332, 0.35, 0.052], [0.35, 0.375, 0.066]]) B.boite(-l / 2 - 0.11 - d, l / 2 + 0.11 + d, -0.03 - d, 0, h + z0, h + z1, { fil: 'x', sans: 'f' });
    B.mat('laiton'); B.avec(X.pos(0, -0.032, h + 0.208), () => { F.cadre(B, -0.2, 0.2, -0.05, 0.05, 0, [[0, 0.012], [0.006, 0.006, 1], [0.008, 0, 1], [0, -0.008]]); });
    B.mat('peint').teinte(0.1, 0.075, 0.06); B.quad([-0.2, -0.0325, h + 0.158], [0.2, -0.0325, h + 0.158], [0.2, -0.0325, h + 0.258], [-0.2, -0.0325, h + 0.258]); B.teinte();
    /* battant : tourne autour du gond, au nu arrière du mur */
    if (o.objet) B.objet(o.objet);
    B.avec(X.mul(X.pos(g * l / 2, e - 0.05, 0), X.tourZ(g < 0 ? a : Math.PI - a)), () => F.battant(B, l - 0.006, h - 0.012, o.sansDos));
    B.objet(0);
    /* seuil */
    B.mat('noyer'); B.boite(-l / 2, l / 2, -0.02, e, 0, 0.015, { fil: 'x', sans: 'bfgd' });
  };
  /* battant : gond en x = 0, largeur vers +x, épaisseur centrée sur y */
  /* sansDos : la face tournée vers la pièce voisine, qu'on ne voit jamais, reste nue */
  F.battant = function (B, l, h, sansDos) {
    const e = 0.021, m = 0.105, z = [0.22, 0.86, 1.02, h - 0.13], xs = [[m, l / 2 - m * 0.42], [l / 2 + m * 0.42, l - m]];
    B.mat('noyer');
    const bo = (x0, x1, z0, z1, f) => B.boite(x0, x1, -e, e, z0, z1, { fil: f, decal: x0 * 7 + z0 * 3 });
    bo(0, m, 0, h, 'z'); bo(l - m, l, 0, h, 'z'); bo(m, l - m, 0, z[0], 'x'); bo(m, l - m, z[1], z[2], 'x'); bo(m, l - m, z[3], h, 'x'); bo(xs[0][1], xs[1][0], z[0], z[1], 'z'); bo(xs[0][1], xs[1][0], z[2], z[3], 'z');
    if (sansDos) for (const [x0, x1] of xs) for (const [z0, z1] of [[z[0], z[1]], [z[2], z[3]]]) B.quad([x1, 0.012, z0], [x0, 0.012, z0], [x0, 0.012, z1], [x1, 0.012, z1], 1);
    for (const [x0, x1] of xs) for (const [z0, z1] of [[z[0], z[1]], [z[2], z[3]]]) for (const s of sansDos ? [0] : [0, 1]) B.avec(s ? X.repere([x0 + x1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1]) : X.un(), () => {
      const y = -0.006, d = 0.07;
      B.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], 1, x0 * 5 + z0);
      /* champ relevé, à pans coupés */
      const a = [x0 + 0.035, z0 + 0.035, x1 - 0.035, z1 - 0.035], b = [x0 + d, z0 + d, x1 - d, z1 - d], y2 = -0.017, P = (q, i, yy) => [[q[0], yy, q[1]], [q[2], yy, q[1]], [q[2], yy, q[3]], [q[0], yy, q[3]]][i & 3];
      for (let i = 0; i < 4; i++) B.quad(P(a, i, y), P(a, i + 1, y), P(b, i + 1, y2), P(b, i, y2), i & 1, z0 + i);
      B.quad(P(b, 0, y2), P(b, 1, y2), P(b, 2, y2), P(b, 3, y2), 1, x0 * 3 + z1);
      F.cadre(B, x0, x1, z0, z1, -e + 0.004, [[-0.012, 0.024], [0.002, 0.016, 1], [0.006, 0.008, 1], [0, -0.001]], { pas: 0.5 });
    });
    B.mat('laiton');
    for (const s of [-1, 1]) B.avec(X.repere([l - m / 2, s * e, 0.98], [1, 0, 0], [0, 0, s < 0 ? 1 : -1], [0, s, 0]), () => { B.tour([[0.0, 0.004], [0.022, 0.004, 0], [0.026, 0.001, 0], [0.026, 0]].reverse(), 14); B.tour([[0.009, 0], [0.009, 0.022], [0.014, 0.03], [0.026, 0.038], [0.03, 0.05], [0.026, 0.062], [0.014, 0.069], [0, 0.071]], 14); });
    for (const zz of [0.25, h - 0.3]) B.avec(X.pos(0, -e - 0.004, zz), () => B.tour([[0, -0.05], [0.006, -0.05, 0], [0.006, 0.05, 0], [0, 0.056]], 8));
  };
  /* la pièce derrière une porte : une alcôve de plâtre coloré et sa lampe */
  F.alcove = function (B, o) {
    const l = o.l || 0.95, h = o.h || 2.12, e = o.e || 0.2, L = o.large || 0.85, D = o.prof || 1.5, H = h + 0.3;
    B.mat('platre').teinte(...o.teinte);
    const g = { grain: 0.06, sub: 0.5 };
    B.plaque([-L, e + D, 0], [2 * L, 0, 0], [0, 0, H], g); B.plaque([-L, e, 0], [0, D, 0], [0, 0, H], g); B.plaque([L, e + D, 0], [0, -D, 0], [0, 0, H], g); B.plaque([-L, e + D, H], [2 * L, 0, 0], [0, -D, 0], g);
    B.mat('parquet').teinte(); B.plaque([-L, e, 0.0], [2 * L, 0, 0], [0, D, 0], g);
    B.mat('platre').teinte(...o.teinte); B.mur([L, e, 0], [-1, 0, 0], [0, 0, 1], 2 * L, H, [[L - l / 2, L + l / 2, 0, h]], g); B.teinte();
  };

  /* fenêtre à petits bois dans une baie [xa, xb] × [za, zb] du mur y = 0 ; derrière, la nuit */
  F.fenetre = function (B, xa, xb, za, zb, nx, nz) {
    B.mat('vitre').ombre(0); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const X0 = xa + (xb - xa) * i / nx, X1 = xa + (xb - xa) * (i + 1) / nx, Q0 = za + (zb - za) * j / nz, Q1 = za + (zb - za) * (j + 1) / nz; B.grille(6, 6, (p, q) => ({ p: [X0 + (X1 - X0) * p / 6, 0.055, Q0 + (Q1 - Q0) * q / 6], n: [0, -1, 0], u: i + p / 6 * 0.996 + nx * (xa > 0 ? 3 : 0), v: j + q / 6 * 0.996 })); }
    B.ombre(1).mat('platre').teinte(0.94, 0.90, 0.82); B.moulure([[0, 0], [0.02, 0.0], [0.026, -0.012, 1], [0.03, -0.03, 1], [0.03, -0.055], [0.022, -0.07, 1], [0, -0.075]], [[xa, 0, za], [xa, 0, zb], [xb, 0, zb], [xb, 0, za]], [0, -1, 0], { ferme: 1 });
    B.boite(xa, xb, 0.0, 0.07, za - 0.02, za + 0.004, { fil: 'x', sans: 'b' }); B.boite(xa - 0.01, xa + 0.004, 0, 0.07, za, zb, {}); B.boite(xb - 0.004, xb + 0.01, 0, 0.07, za, zb, {}); B.boite(xa, xb, 0, 0.07, zb - 0.004, zb + 0.01, { fil: 'x' });
    for (let i = 1; i < nx; i++) { const c = xa + (xb - xa) * i / nx; B.boite(c - 0.018, c + 0.018, 0.03, 0.065, za, zb, {}); } for (let j = 1; j < nz; j++) { const c = za + (zb - za) * j / nz; B.boite(xa, xb, 0.036, 0.062, c - 0.011, c + 0.011, { fil: 'x' }); }
    B.boite(xa - 0.09, xb + 0.09, -0.07, 0.0, za - 0.10, za - 0.072, { fil: 'x' }); B.teinte();
  };

  /* ── cadre doré sculpté : ouverture 2a × 2b, largeur w, saillie p, plan y = 0 ── */
  F.cadreDore = function (B, a, b, w, p, o) {
    o = o || {}; const pas = o.pas || 0.012, NT = o.nt || 26, om = o.ombre == null ? 1 : o.ombre, sm = (x, y, t) => { t = Math.max(0, Math.min(1, (t - x) / (y - x))); return t * t * (3 - 2 * t); };
    const relief = (x, t, demi) => {
      /* x : abscisse le long du côté, t : 0 dedans, 1 dehors, demi : demi-longueur à cette largeur */
      let z = 0.25 + 0.5 * sm(0.0, 0.1, t) * 0.3 + 0.62 * sm(0.18, 0.72, t) - 0.75 * sm(0.86, 1, t);
      z -= 0.16 * Math.exp(-Math.pow((t - 0.2) / 0.035, 2)) + 0.12 * Math.exp(-Math.pow((t - 0.8) / 0.03, 2));
      const pe = 0.034 / 1; let u = x / pe; u = (u - Math.round(u)) * 2; const tv = (t - 0.115) / 0.062, q = 1 - u * u - tv * tv; if (q > 0) z += 0.17 * Math.sqrt(q);
      const c = demi - Math.abs(x);   // distance au coin (le long du côté)
      /* feuilles d'acanthe couchées */
      const per = o.feuille || 0.19, k = x / per, kk = Math.floor(k), f = (k - kk) * 2 - 1, v = (t - 0.24) / 0.54;
      if (v > 0 && v < 1) {
        const s = Math.sign(x) || 1, ff = f - s * 0.0, lob = 0.10 * Math.sin(v * 22 + Math.abs(ff) * 2), lar = 0.94 * Math.pow(1 - v, 0.55) + lob, r = 1 - Math.abs(ff) / Math.max(0.05, lar);
        if (r > 0) z += 0.26 * Math.pow(r, 0.6) * sm(0, 0.08, v) * (0.8 + 0.2 * Math.cos((Math.abs(ff) * 1.4 + v * 1.7) * 21)) + 0.08 * Math.exp(-Math.pow(ff / 0.09, 2)) * (1 - v);
        else z += 0.05 * Math.max(0, Math.cos(f * Math.PI)) * v;
      }
      /* torsade du bord */
      const tt = (t - 0.88) / 0.055; if (Math.abs(tt) < 1) z += 0.1 * Math.sqrt(1 - tt * tt) * (0.7 + 0.3 * Math.sin(x / 0.022 * TAU / 2 + tt * 1.6));
      /* coquille d'angle */
      const R = 1.25 * w, dc = Math.hypot(Math.max(0, c), (1 - t) * w), m = sm(R, R * 0.55, dc), an = Math.atan2((1 - t) * w, Math.max(1e-4, c));
      if (m > 0) z = z * (1 - m * 0.6) + m * (0.85 + 0.17 * Math.cos(an * 18) * sm(0.02, 0.4 * w, dc) - 0.55 * dc / R);
      /* cartouche au milieu */
      const mi = sm(0.2, 0.12, Math.abs(x)) * sm(0.1, 0.3, t); if (mi > 0) { const e2 = Math.pow(x / 0.13, 2) + Math.pow((t - 0.58) / 0.36, 2); z = z * (1 - 0.5 * mi) + mi * (e2 < 1 ? 0.55 + 0.35 * Math.sqrt(1 - e2) : 0.45 + 0.14 * Math.cos(Math.atan2(t - 0.58, x * 3) * 14)); }
      return z * p;
    };
    B.mat(o.mat || 'or').ombre(om);
    if (!om) { /* l'ombre portée du cadre est celle de quatre règles pleines */ B.ombre(1); for (const [x0, x1, z0, z1] of [[-a - w, a + w, b, b + w], [-a - w, a + w, -b - w, -b], [-a - w, -a, -b, b], [a, a + w, -b, b]]) B.boite(x0 + 0.01, x1 - 0.01, -p * 0.5, 0, z0 + 0.01, z1 - 0.01, { sans: 'f' }); B.ombre(0); }
    for (let s = 0; s < 4; s++) {
      const demi = s & 1 ? b : a, autre = s & 1 ? a : b, A = -s * Math.PI / 2, c = Math.cos(A), si = Math.sin(A);
      const pt = (u, t) => { const L = demi + t * w, x = u * L, r = autre + t * w, y = -relief(x, t, L); return [x * c - r * si, y, x * si + r * c]; };
      const n = Math.ceil(2 * (demi + w) / pas);
      B.grille(n, NT, (i, j) => {
        const u = i / n * 2 - 1, t = j / NT, e = 0.0025, q = pt(u, t), du = V.sub(pt(u + e / demi, t), pt(u - e / demi, t)), dt = V.sub(pt(u, Math.min(1, t + e / w)), pt(u, Math.max(0, t - e / w)));
        let nn = V.norm(V.cx(du, dt)); if (nn[1] > 0) nn = V.mul(nn, -1); return { p: q, n: nn, u: u, v: t };
      });
      /* chant */
      const e0 = pt(-1, 1), e1 = pt(1, 1); B.quad(e0, e1, [e1[0], 0.0, e1[2]], [e0[0], 0.0, e0[2]]);
    }
    B.ombre(1);
  };

  /* ── bougies ── */
  F.bougie = function (B, h, flammes, groupe, o) {
    o = o || {}; const r = o.r || 0.0125, g = ((B.vol.pos.length * 0.37) % 1 + 1) % 1;
    B.mat('cire'); B.tour([[r * 1.02, 0], [r, h * 0.5], [r * 1.0, h - 0.004], [r * 0.86, h, 0], [r * 0.3, h - 0.003], [0, h - 0.003]], 10);
    /* une coulure */
    const a = g * TAU, c = Math.cos(a) * r, s = Math.sin(a) * r, q = 0.35 + 0.4 * g; B.tube([0, 0.3, 0.6, 0.85, 1].map((t) => [c * (1.02), s * 1.02, h - 0.002 - t * h * q]), (t) => 0.0025 + 0.0022 * t * t, 6);
    B.mat('mat').teinte(0.12, 0.09, 0.07).ombre(0); B.tube([[0, 0, h - 0.003], [0.0006, 0, h + 0.006], [0.0022, 0, h + 0.011]], 0.0011, 5); B.teinte().ombre(1);
    const p = X.point(B.matrice(), [0, 0, h + 0.007]); flammes.push({ p, h: o.fl || 0.058, groupe, graine: g * 9 + flammes.length, f: 1 });
    return p;
  };
  const godet = [[0, 0], [0.008, 0], [0.012, 0.008], [0.03, 0.016], [0.034, 0.022], [0.032, 0.025, 0], [0.016, 0.02], [0.0155, 0.045], [0.018, 0.05, 0], [0.013, 0.05, 0]];
  F.applique = function (B, flammes, groupe) {
    B.mat('laiton');
    B.avec(X.repere([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => {
      /* platine ovale, miroir bombé */
      B.avec(new Float32Array([0.62, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0.1, 0, 1]), () => B.tour([[0.15, 0], [0.152, 0.008], [0.142, 0.016], [0.128, 0.012], [0.12, 0.008], [0.07, 0.014], [0, 0.017]], 28));
    });
    B.tube(Array.from({ length: 15 }, (_, i) => { const t = i / 14; return [0, -0.01 - 0.15 * t, -0.01 - 0.06 * Math.sin(t * Math.PI * 1.15) + 0.03 * t]; }), (t) => 0.0065 - 0.0015 * t, 8);
    B.avec(X.pos(0, -0.16, 0.045), () => { B.mat('laiton'); B.tour(godet, 16); });
    let p; B.avec(X.pos(0, -0.16, 0.088), () => { p = F.bougie(B, 0.13, flammes, groupe); });
    return p;
  };
  F.candelabre = function (B, flammes, groupe) {
    B.mat('laiton'); const pts = [];
    B.tour([[0.085, 0], [0.085, 0.01], [0.078, 0.016], [0.07, 0.016, 0], [0.05, 0.03], [0.022, 0.045], [0.014, 0.06], [0.02, 0.07], [0.012, 0.08], [0.013, 0.13], [0.022, 0.16], [0.012, 0.185], [0.011, 0.25], [0.02, 0.262], [0.01, 0.275], [0.008, 0.33]], 20);
    B.avec(X.pos(0, 0, 0.325), () => B.tour(godet, 16)); B.avec(X.pos(0, 0, 0.368), () => pts.push(F.bougie(B, 0.17, flammes, groupe)));
    for (const s of [-1, 1]) {
      B.mat('laiton'); B.tube(Array.from({ length: 19 }, (_, i) => { const t = i / 18; return [s * 0.17 * t, 0, 0.235 - 0.055 * Math.sin(t * Math.PI * 1.25) + 0.035 * t * t]; }), (t) => 0.0068 - 0.002 * t, 8);
      B.avec(X.pos(s * 0.17, 0, 0.285), () => B.tour(godet, 16)); B.avec(X.pos(s * 0.17, 0, 0.328), () => pts.push(F.bougie(B, 0.14, flammes, groupe)));
    }
    return pts;
  };
  F.lustre = function (B, flammes, groupe, o) {
    const n = o.n || 8, R = o.R || 0.62, pts = []; B.mat('laiton');
    B.tour([[0, -0.3], [0.018, -0.29], [0.028, -0.27], [0.018, -0.25], [0.012, -0.24], [0.05, -0.2], [0.085, -0.14], [0.09, -0.1], [0.06, -0.06], [0.026, -0.04], [0.032, -0.02], [0.02, 0], [0.018, 0.08], [0.036, 0.14], [0.05, 0.2], [0.03, 0.27], [0.014, 0.3], [0.014, 0.36], [0.03, 0.385], [0.012, 0.41], [0, 0.415]], 22);
    for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU; B.avec(X.tourZ(a), () => {
      B.mat('laiton'); B.tube(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [0.05 + (R - 0.05) * t, 0, -0.1 - 0.13 * Math.sin(t * Math.PI * 1.28) + 0.06 * t * t]; }), (t) => 0.0095 - 0.0035 * t, 8);
      /* volute */
      B.tube(Array.from({ length: 22 }, (_, i) => { const t = i / 21, b = t * 7.6, r = 0.075 * (1 - t * 0.82); return [R * 0.42 + r * Math.cos(b - 1.2), 0, -0.1 + r * Math.sin(b - 1.2)]; }), (t) => 0.006 - 0.003 * t, 6);
      B.avec(X.pos(R, 0, 0.02), () => B.tour(godet, 14)); B.avec(X.pos(R, 0, 0.064), () => pts.push(F.bougie(B, 0.13, flammes, groupe, { fl: 0.062 })));
    }); }
    /* chaîne */
    B.mat('laiton').ombre(0); let z = 0.41; const H = o.chaine || 1.4; for (let i = 0; z < 0.41 + H; i++, z += 0.062) { const w = i & 1; B.tube(Array.from({ length: 9 }, (_, k) => { const b = k / 8 * TAU, x = 0.016 * Math.cos(b); return [w ? x : 0, w ? 0 : x, z + 0.03 + 0.04 * Math.sin(b)]; }), 0.0042, 4); }
    B.ombre(1); return pts;
  };
  F.balustre = (B, h) => B.tour([[0.032, 0], [0.032, 0.05, 0], [0.02, 0.06], [0.026, 0.075], [0.016, 0.095], [0.034, 0.2], [0.037, 0.25], [0.03, 0.34], [0.017, 0.46], [0.014, h - 0.2], [0.024, h - 0.17], [0.015, h - 0.14], [0.02, h - 0.06], [0.03, h - 0.045, 0], [0.03, h]], 8);
  F.poteau = function (B, z0, z1, s) {
    B.mat('noyer'); s = s || 0.075; const c = 0.018, z2 = z0 + 0.32, z3 = z1 - 0.3; B.boite(-s - 0.02, s + 0.02, -s - 0.02, s + 0.02, z0, z0 + 0.24, { sans: 'b' });
    const oct = [[-s + c, -s], [s - c, -s], [s, -s + c], [s, s - c], [s - c, s], [-s + c, s], [-s, s - c], [-s, -s + c]];
    for (let i = 0; i < 8; i++) { const a = oct[i], b = oct[(i + 1) % 8]; B.quad([...a, z0 + 0.24], [...b, z0 + 0.24], [...b, z1], [...a, z1], 1, i * 0.23); }
    const car = (r, z) => [[-r, -r, z], [r, -r, z], [r, r, z], [-r, r, z]];
    B.moulure([[0, 0], [0, -0.02], [0.012, -0.03, 1], [0.02, -0.04], [0.02, -0.05]].map((p) => [p[0], p[1]]), car(s, z0 + 0.29), [0, 0, 1], { ferme: 1 });
    B.boite(-s - 0.03, s + 0.03, -s - 0.03, s + 0.03, z3 + 0.24, z1, { sans: 'h' }); B.boite(-s - 0.015, s + 0.015, -s - 0.015, s + 0.015, z3 + 0.2, z3 + 0.24);
  };
  /* aisselier courbe dans le plan x–z : de (0, z) vers (dx, z + dz) */
  F.aisselier = function (B, dx, z0, dz, e) {
    B.mat('noyer'); const n = 14, th = 0.085, P = (i) => { const t = i / n * Math.PI / 2; return [dx * (1 - Math.cos(t)), 0, z0 + dz * Math.sin(t)]; };
    for (let i = 0; i < n; i++) { const a = P(i), b = P(i + 1), t = V.norm(V.sub(b, a)), nn = [Math.sign(dx) * t[2], 0, -Math.sign(dx) * t[0]], q = (p, k, y) => [p[0] + nn[0] * k, y, p[2] + nn[2] * k];
      B.quad(q(a, 0, -e), q(b, 0, -e), q(b, 0, e), q(a, 0, e), 0, i * 0.1); B.quad(q(a, -th, -e), q(b, -th, -e), q(b, 0, -e), q(a, 0, -e), 0, i * 0.1); B.quad(q(a, 0, e), q(b, 0, e), q(b, -th, e), q(a, -th, e), 0, i * 0.1); B.quad(q(a, -th, e), q(b, -th, e), q(b, -th, -e), q(a, -th, -e), 0, i * 0.1); }
  };
  /* fauteuil à oreilles, de dos à la caméra quand il regarde vers +y ; sculpté une fois, posé plusieurs */
  m3.figure('fauteuil', function* () {
    const S = m3.S;
    return yield* m3.sculpterPas((q) => {
      const p = [Math.abs(q[0]), q[1], q[2]], inc = (p[2] - 0.42) * 0.17, y = p[1] + inc;   // dossier incliné vers l'arrière (−y)
      let d = S.boite(p, [0, 0.02, 0.27], [0.33, 0.33, 0.10], 0.035);
      let dos = S.boite([p[0], y, p[2]], [0, -0.29, 0.74], [0.335 - 0.05 * Math.max(0, p[2] - 0.8), 0.062, 0.42], 0.055);
      dos = S.union(dos, S.ellipse([p[0], y, p[2]], [0, -0.29, 1.12], [0.30, 0.066, 0.085]), 0.05);
      /* capitons du dossier, côté assise */
      if (y > -0.29 && p[2] > 0.5) { const u = q[0] / 0.145, v = (p[2] - 0.62) / 0.125, r = Math.round(v), o = (r & 1) * 0.5, fx = (u + o - Math.round(u + o)) * 0.145, fz = (v - r) * 0.125; dos += 0.022 * Math.exp(-(fx * fx + fz * fz) / 0.0009) + 0.006 * Math.exp(-Math.pow(Math.min(Math.abs(fx * 0.65 - fz * 0.75), Math.abs(fx * 0.65 + fz * 0.75)) / 0.009, 2)); }
      d = S.union(d, dos, 0.03);
      d = S.union(d, S.boite([p[0], y, p[2]], [0.335, -0.13 + 0.10 * Math.max(0, p[2] - 0.86), 0.86], [0.036, 0.145, 0.27 - 0.5 * Math.max(0, p[1] + 0.12)], 0.034), 0.04);
      d = S.union(d, S.capsule(p, [0.37, -0.22, 0.60], [0.375, 0.33, 0.575], 0.062, 0.07), 0.03); d = S.union(d, S.boite(p, [0.355, 0.03, 0.38], [0.038, 0.31, 0.2], 0.03), 0.02);
      d = S.union(d, S.boite(p, [0, 0.055, 0.425], [0.288, 0.285, 0.062], 0.05), 0.008);
      return d;
    }, [-0.5, -0.6, 0.12], [0.5, 0.46, 1.28], 0.026);
  });
  F.fauteuil = function (B) {
    const fauteuil = m3.fauteuil();
    B.mat('cuir').poser(fauteuil);
    for (const x of [-0.29, 0.29]) for (const y of [-0.27, 0.29]) { B.mat('noyer'); B.avec(X.pos(x, y, 0), () => B.tour([[0.014, 0.03], [0.018, 0.04], [0.03, 0.09], [0.034, 0.13], [0.03, 0.18]], 12)); B.mat('laiton'); B.avec(X.pos(x, y, 0), () => B.tour([[0.012, 0], [0.018, 0.015], [0.012, 0.03]], 12)); }
    /* clous de tapissier au dos */
    B.mat('laiton').ombre(0); for (let i = 0; i <= 26; i++) for (const s of [-1, 1]) { const z = 0.36 + i * 0.028, y = -0.352 - (z - 0.42) * 0.17; B.avec(X.repere([s * (0.29 - 0.05 * Math.max(0, z - 0.8)), y - 0.001, z], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => B.tour([[0.0065, 0], [0.005, 0.003], [0, 0.0045]], 7)); }
    B.ombre(1);
  };
  /* guéridon rond et bougeoir */
  F.gueridon = function (B, flammes, groupe) {
    B.mat('ronce').tour([[0, 0.69], [0.30, 0.69, 0], [0.315, 0.695], [0.325, 0.705], [0.32, 0.715], [0.30, 0.718, 0], [0, 0.718]], 40);
    B.mat('noyer').tour([[0.03, 0.12], [0.05, 0.16], [0.056, 0.22], [0.035, 0.27], [0.024, 0.32], [0.03, 0.42], [0.042, 0.5], [0.028, 0.56], [0.036, 0.6], [0.03, 0.63], [0.08, 0.675], [0.1, 0.69]], 18);
    for (let k = 0; k < 3; k++) B.avec(X.tourZ(k * TAU / 3 + 0.5), () => B.tube(Array.from({ length: 14 }, (_, i) => { const t = i / 13; return [0.03 + 0.25 * t, 0, 0.2 - 0.02 * t + 0.05 * Math.sin(t * 3.1) - 0.17 * t * t]; }), (t) => 0.026 - 0.011 * t + 0.008 * Math.max(0, t - 0.85) * 6, 10));
    let p; B.avec(X.pos(-0.09, 0.07, 0.718), () => { B.mat('laiton').tour([[0.075, 0], [0.078, 0.008], [0.07, 0.012], [0.03, 0.006], [0.016, 0.012], [0.012, 0.03], [0.018, 0.045], [0.012, 0.055], [0.017, 0.075], [0.02, 0.08, 0], [0.013, 0.08, 0]], 24); B.tube(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * TAU; return [0.095 + 0.02 * Math.cos(a), 0, 0.018 + 0.018 * Math.sin(a)]; }), 0.003, 6); B.avec(X.pos(0, 0, 0.07), () => { p = F.bougie(B, 0.13, flammes, groupe); }); });
    /* deux petits verres et un livre fermé */
    B.avec(X.mul(X.pos(0.1, 0.03, 0.718), X.tourZ(0.5)), () => { B.mat('mat').teinte(0.12, 0.2, 0.3).boite(-0.075, 0.075, -0.11, 0.11, 0, 0.005); B.boite(-0.075, 0.075, -0.11, 0.11, 0.035, 0.04); B.boite(-0.08, -0.07, -0.11, 0.11, 0, 0.04); B.teinte(0.9, 0.82, 0.66).boite(-0.07, 0.068, -0.104, 0.104, 0.005, 0.035); B.teinte(); });
    return p;
  };
  F.arc = arc;
})(window.AU);

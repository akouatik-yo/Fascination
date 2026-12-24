/* L'Auberge · le petit monde du photographe : la perspective forcée.
   L'accessoire et son plateau sont l'image d'une grande scène réduite douze fois vers l'objectif (homothétie de centre O) :
   vus de l'objectif, ils retombent exactement à leur place sur le plancher du fond. Rien ne change de taille en cachette. */
(function (AU) {
  'use strict';
  const m3 = AU.m3, V = m3.V, X = m3.X;
  const O = [0, 0, 1.32], ECH = 12, LX = 2.7, YF = 6.2, YD = -2.6, HT = 3.5;
  m3.matiere('papier4', { couche: 'papier', teinte: [1.05, 0.95, 0.72], rug: 0.72, relief: 0.003, taille: 1.1 });
  m3.matiere('tapisMini', { couche: 'tapis', teinte: [0.8, 0.9, 0.9], rug: 0.95, taille: 1.5 / ECH });
  m3.matiere('velours', { teinte: [0.17, 0.016, 0.02], rug: 0.85 });
  m3.matiere('globe', { couche: 'platre', teinte: [1, 0.80, 0.50], rug: 0.4, emission: 0.62, taille: 0.09 });
  m3.matiere('depoli', { couche: 'tableau', teinte: [1, 1, 1], rug: 0.5, uniforme: 0.85 });
  /* accessoires : taille réelle en mètres ; place apparente (sur le plancher du fond, ou en l'air pour la lune) */
  const ACC = { tasse: { nom: 'La tasse', G: [0.02, 4.75, 0], h: 0.172 }, lune: { nom: 'La lampe ronde', G: [0, 4.55, 2.42], h: 0.142 }, cloche: { nom: 'La sonnette', G: [0.25, 4.35, 0], h: 0.105 } };

  function tasse(B) {
    /* porcelaine : pied, panse, lèvre dorée, filet bleu, anse */
    const p = (c) => B.mat('porcelaine').teinte(...c), bl = [0.95, 0.92, 0.86], bleu = [0.10, 0.22, 0.50];
    p(bl); B.galbe([[0.030, 0.000], [0.033, 0.004], [0.031, 0.011], [0.028, 0.016], [0.037, 0.026], [0.054, 0.048], [0.0645, 0.078], [0.0680, 0.108], [0.0676, 0.126]], 64);
    p(bleu); B.galbe([[0.0676, 0.126], [0.0672, 0.137], [0.0676, 0.1475]], 64);
    p(bl); B.galbe([[0.0676, 0.1475], [0.0700, 0.158], [0.0745, 0.1685]], 64);
    B.teinte().mat('or'); B.tour([[0.0745, 0.1685, 0], [0.0747, 0.1712], [0.0718, 0.1722], [0.0697, 0.1700, 0]], 64);
    p([0.93, 0.89, 0.82]); B.tour([[0.0697, 0.1700, 0], [0.065, 0.150], [0.063, 0.115], [0.052, 0.065], [0.028, 0.035], [0, 0.031]], 48);
    B.mat('porcelaine').teinte(0.20, 0.085, 0.035); B.tour([[0.0635, 0.133, 0], [0, 0.1335]], 48);
    p(bl); B.tube(Array.from({ length: 22 }, (_, i) => { const a = -1.25 + i / 21 * 2.75; return [0.064 + 0.047 * Math.cos(a) * (1 - 0.1 * Math.sin(a)), 0, 0.101 + 0.044 * Math.sin(a)]; }), (t) => 0.0066 + 0.0035 * Math.pow(Math.abs(t - 0.5) * 2, 3), 10);
    /* petites fleurs peintes, en relief infime */
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + 0.35; B.avec(X.mul(X.tourZ(a), X.repere([0.0672, 0, 0.098], [0, 1, 0], [0, 0, 1], [1, 0, 0])), () => { for (let q = 0; q < 5; q++) { const b = q * 1.2566; B.mat('porcelaine').teinte(0.55, 0.10, 0.12); B.avec(X.pos(0.0062 * Math.cos(b), 0.0062 * Math.sin(b), -0.0006), () => B.tour([[0.0042, 0], [0.003, 0.0012], [0, 0.0017]], 14)); } B.teinte(0.85, 0.58, 0.16); B.avec(X.pos(0, 0, 0), () => B.tour([[0.003, 0], [0, 0.0018]], 6)); }); }
    B.teinte();
  }
  function cloche(B) { B.mat('laque').teinte(0.42, 0.22, 0.13).tour([[0.075, 0], [0.078, 0.010], [0.070, 0.020, 0], [0, 0.020]], 40); B.teinte().mat('laiton').tour([[0.064, 0.022], [0.065, 0.028], [0.060, 0.046], [0.046, 0.068], [0.024, 0.082], [0.006, 0.086], [0.006, 0.094], [0.012, 0.099], [0, 0.105]], 44); B.tube([[0, 0.05, 0.03], [0, 0.066, 0.038], [0, 0.074, 0.055]], 0.004, 8); }

  function batir(B) {
    const F = m3.F, fl = [], lum = [], CB = [1, 0.68, 0.40], g = { grain: 0.035 }, hl = 1.0; B.pas(0.16);
    B.mat('parquet').plaque([-LX, YD, 0], [2 * LX, 0, 0], [0, YF - YD, 0], { grain: 0.03 });
    const mur = (m, a, b, tr) => B.avec(m, () => {
      const L = b - a; B.mat('chene').mur([a, 0, 0], [1, 0, 0], [0, 0, 1], L, hl, tr.map((t) => [t[0] - a, t[1] - a, t[2], t[3]]), g); B.mat('papier4').mur([a, 0, hl], [1, 0, 0], [0, 0, 1], L, HT - hl, tr.map((t) => [t[0] - a, t[1] - a, t[2] - hl, t[3] - hl]), Object.assign({ v: 0.2 }, g));
      const bo = [a]; for (const t of tr) if (t[2] < 0.5) bo.push(t[0] - 0.115, t[1] + 0.115); bo.push(b); B.mat('chene');
      for (let i = 0; i < bo.length; i += 2) { const p = bo[i], q = bo[i + 1], w = q - p; if (w < 0.1) continue; B.mat('chene').moulure(F.profils.plinthe, [[q, 0, 0], [p, 0, 0]], [0, -1, 0]); B.moulure(F.profils.cimaise, [[q, 0, hl], [p, 0, hl]], [0, -1, 0]); const n = Math.max(1, Math.round(w / 0.7)), pw = w / n; B.ombre(2); for (let k = 0; k < n; k++) if (pw > 0.3) F.cadre(B, p + k * pw + 0.07, p + (k + 1) * pw - 0.07, 0.27, hl - 0.15, 0); B.ombre(1); }
      B.mat('chene').moulure(F.profils.corniche, [[b, 0, HT], [a, 0, HT]], [0, -1, 0]);
    });
    const dx = 1.42, fx = -1.35, f0 = 1.05, f1 = 2.75, fw = 0.62;
    mur(X.pos(0, YF, 0), -LX, LX, [[fx - fw, fx + fw, f0, f1], [dx - 0.46, dx + 0.46, 0, 2.12]]);
    mur(X.repere([-LX, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]), YD, YF, []); mur(X.repere([LX, 0, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1]), -YF, -YD, []); mur(X.repere([0, YD, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1]), -LX, LX, []);
    B.mat('platre').teinte(0.86, 0.78, 0.66).plaque([-LX, YF, HT], [2 * LX, 0, 0], [0, YD - YF, 0], { grain: 0.06 }); B.teinte(); B.mat('noyer'); for (let y = -1.8; y < YF; y += 1.35) B.boite(-LX, LX, y - 0.08, y + 0.08, HT - 0.17, HT, { fil: 'x', sans: 'hgd' });
    /* porte et fenêtre du fond */
    B.avec(X.pos(dx, YF, 0), () => { F.porte(B, { l: 0.92, h: 2.12, gonds: 'd', angle: 0.75, sansDos: 1 }); F.alcove(B, { l: 0.92, h: 2.12, teinte: [0.8, 0.6, 0.4] }); lum.push({ pts: [X.point(B.matrice(), [-0.3, 1.0, 1.5])], couleur: [5.6, 3.4, 1.6], groupe: 2, n: 10, rayon: [0.12, 0.12] }); });
    B.avec(X.pos(fx, YF, 0), () => F.fenetre(B, -fw, fw, f0, f1, 2, 3)); lum.push({ genre: 'rect', o: [fx - fw, YF + 0.03, f0], eu: [2 * fw, 0, 0], ev: [0, 0, f1 - f0], couleur: [0.20, 0.30, 0.55], groupe: 2, n: 12 });
    /* rideaux de velours : de vrais plis, tenus par une embrasse */
    for (const s of [-1, 1]) B.avec(X.pos(fx + s * (fw + 0.10), YF - 0.09, 0), () => { B.mat('velours'); const n = 72, H1 = 2.95; B.grille(n, 26, (i, j) => { const f = (ii, jj) => { const t = ii / n, z = 0.05 + (H1 - 0.05) * jj / 26, e = Math.exp(-Math.pow((z - 1.15) / 0.42, 2)), w = 0.46 * (1 - 0.55 * e), pl = t * 9 * 6.283; return [s * (t * w - 0.10 + 0.17 * e), -0.055 * (1 - 0.45 * e) * (1 + Math.cos(pl + 0.5 * Math.sin(z * 2.1))) - 0.02, z]; }, p = f(i, j), a = V.sub(f(i + 0.3, j), f(i - 0.3, j)), b = V.sub(f(i, j + 0.3), f(i, j - 0.3)); let nn = V.norm(V.cx(a, b)); if (nn[1] > 0) nn = V.mul(nn, -1); return { p, n: nn, u: 0, v: 0 }; }); B.mat('or'); B.avec(X.pos(s * 0.17, -0.05, 1.15), () => B.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 6.283; return [0.11 * Math.cos(a), 0.065 * Math.sin(a), 0.012 * Math.cos(a)]; }), 0.014, 7)); });
    B.mat('laiton').avec(X.repere([fx - 1.15, YF - 0.10, 2.99], [0, 1, 0], [0, 0, 1], [1, 0, 0]), () => { B.tour([[0, -0.05], [0.03, -0.03], [0.034, 0], [0.016, 0.02], [0.016, 2.28], [0.034, 2.30], [0.03, 2.33], [0, 2.35]], 14); });
    /* deux torchères au fond, quatre appliques */
    for (const s of [-1, 1]) B.avec(X.pos(s * 2.28, 5.35, 0), () => { B.mat('noyer').tour([[0.19, 0], [0.19, 0.035], [0.16, 0.05], [0.06, 0.09], [0.035, 0.2], [0.03, 0.5], [0.045, 0.62], [0.028, 0.75], [0.026, 1.1], [0.05, 1.2], [0.10, 1.25], [0.14, 1.262, 0], [0.14, 1.285, 0], [0, 1.285]], 24); B.avec(X.pos(0, 0, 1.285), () => { const p = F.candelabre(B, fl, 0); lum.push({ pts: p, couleur: CB.map((c) => c * 3.1), groupe: 0, n: 24 }); }); });
    for (const [s, y, z] of [[-1, 2.6, 1.85], [1, 2.6, 1.85], [-1, 0.55, 1.85], [1, 0.55, 1.85], [-1, -1.35, 1.85], [1, -1.35, 1.85]]) B.avec(s < 0 ? X.repere([-LX, y, z], [0, 1, 0], [-1, 0, 0], [0, 0, 1]) : X.repere([LX, y, z], [0, -1, 0], [1, 0, 0], [0, 0, 1]), () => { const p = F.applique(B, fl, 1); lum.push({ pts: [p], couleur: CB.map((c) => c * 1.5), groupe: 1, n: 20, rayon: [0.05, 0.05] }); });
    /* images au mur, une malle d'accessoires */
    B.avec(X.repere([-LX, 4.1, 1.95], [0, 1, 0], [-1, 0, 0], [0, 0, 1]), () => { F.cadreDore(B, 0.36, 0.28, 0.09, 0.04, { pas: 0.016, nt: 14, feuille: 0.09, ombre: 0 }); B.mat('vitre'); B.quad([-0.37, -0.006, -0.29], [0.37, -0.006, -0.29], [0.37, -0.006, 0.29], [-0.37, -0.006, 0.29]); });
    B.avec(X.mul(X.pos(-1.75, 3.35, 0), X.tourZ(0.5)), () => { B.mat('chene').boite(-0.42, 0.42, -0.25, 0.25, 0.02, 0.36, { fil: 'x' }); B.boite(-0.43, 0.43, -0.26, 0.26, 0.37, 0.45, { fil: 'x' }); B.mat('fer'); for (const x of [-0.38, 0, 0.38]) B.boite(x - 0.02, x + 0.02, -0.264, 0.264, 0.02, 0.456, {}); B.mat('laiton').boite(-0.05, 0.05, -0.275, -0.25, 0.30, 0.41, {}); });
    /* ── le plateau (objet 1) : un rond de tapis de 25 cm ; et sa tige (objet 2), couchée le long du rayon qui le cache ── */
    B.pas(0.05); B.objet(1); const ta = 0.128; B.mat('tapisMini').grille(48, 8, (i, j) => { const a = i / 48 * 6.283185, r = ta * j / 8; return { p: [r * Math.cos(a), r * Math.sin(a), 0], n: [0, 0, 1], u: r * Math.cos(a), v: r * Math.sin(a) }; }, true);
    B.mat('laiton').tour([[0, -0.006], [ta - 0.003, -0.006], [ta + 0.0015, -0.003], [ta + 0.0015, 0.0006], [ta - 0.001, 0.001, 0], [ta - 0.001, 0]], 48);
    B.objet(2).ombre(2); B.mat('laiton').tour([[0, 0], [0.0045, 0.0], [0.0045, 0.98], [0.011, 0.985], [0.011, 1], [0, 1]], 10); B.ombre(1);
    /* accessoires : 3 tasse, 4 lune, 5 cloche ; le fil de la lune est l'objet 6 */
    B.objet(3); tasse(B); B.objet(5); cloche(B);
    B.objet(4); B.mat('globe'); B.grille(64, 32, (i, j) => { const a = i / 64 * 6.283185, b = (j / 32 - 0.5) * Math.PI, n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; const cr = [[0.4, -0.7, 0.5, 0.34], [-0.5, -0.8, 0.1, 0.26], [0.1, -0.9, -0.45, 0.3], [-0.2, -0.7, 0.7, 0.2], [0.65, -0.7, -0.15, 0.22], [-0.65, -0.6, -0.4, 0.2], [0.2, 0.9, 0.2, 0.4]].reduce((s, [x, y, z, r]) => { const d = V.len(V.sub(n, V.norm([x, y, z]))); return s - 62 * Math.max(0, 1 - Math.pow(d / r, 4)) + 26 * Math.exp(-Math.pow((d - r) / 0.05, 2)); }, 226); return { p: V.mul(n, 0.071), n, u: a * 0.071, v: b * 0.071, t: [Math.min(255, cr), Math.min(255, cr * 0.99), Math.min(255, cr * 0.97)] }; }); B.mat('laiton').avec(X.pos(0, 0, 0.069), () => B.tour([[0.016, 0], [0.015, 0.004], [0.007, 0.007], [0.004, 0.012], [0, 0.013]], 18));
    B.objet(6).ombre(0); B.mat('fer').tour([[0.0009, 0], [0.0009, 1]], 5); B.ombre(1);
    /* personnages : 7 le voyageur, 8 l'aubergiste */
    B.objet(7).mat('peint'); for (const q of m3.voyageur()) B.poser(q); B.objet(8); for (const q of m3.aubergiste()) B.poser(q);
    /* ── la chambre photographique (objet 9), son objectif au point O ; l'image se forme à l'envers sur le verre dépoli ── */
    B.objet(9); B.pas(0.2); const c = 0.165, y0 = -0.10, y1 = -0.52; B.mat('noyer');
    const cad = (y, e, r, t) => { for (const [a, b, z, w] of [[-r, r, r - t, r], [-r, r, -r, -r + t]]) B.boite(a, b, y - e, y, z, w, { fil: 'x' }); B.boite(-r, -r + t, y - e, y, -r + t, r - t, {}); B.boite(r - t, r, y - e, y, -r + t, r - t, {}); };
    cad(y0, 0.024, c, 0.05); B.boite(-c + 0.05, c - 0.05, y0 - 0.016, y0 - 0.006, -c + 0.05, c - 0.05, {}); cad(y1, 0.03, 0.205, 0.028);
    B.mat('drap').teinte(0.30, 0.05, 0.04); const ns = 26; for (let k = 0; k < ns; k++) { const q = (i) => { const t = i / ns, r = 0.125 + 0.05 * t + (i & 1 ? 0.013 : 0); return [y0 - 0.024 + (y1 - y0 + 0.024) * t, r]; }, [ya, ra] = q(k), [yb, rb] = q(k + 1); for (const [ux, uz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const P = (y, r, s) => [ux * r - uz * s * r, y, uz * r + ux * s * r]; B.quad(P(ya, ra, 1), P(ya, ra, -1), P(yb, rb, -1), P(yb, rb, 1), 0, 0, 1); } } B.teinte();
    B.mat('depoli').grille(1, 1, (i, j) => ({ p: [-0.178 + 0.356 * i, y1 - 0.012, -0.178 + 0.356 * j], n: [0, -1, 0], u: 1 - i, v: 1 - j }));
    B.mat('laiton').avec(X.repere([0, y0 + 0.001, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => B.tour([[0.050, 0.0], [0.050, -0.012], [0.040, -0.016, 0], [0.040, -0.058], [0.047, -0.062], [0.047, -0.078, 0], [0.038, -0.078], [0.034, -0.052]].reverse(), 36));
    B.mat('noyer').boite(-0.06, 0.06, y1 - 0.02, y0 + 0.03, -0.215, -0.19, { fil: 'y' }); B.mat('laiton').avec(X.repere([0.085, -0.34, -0.2], [0, 1, 0], [0, 0, 1], [1, 0, 0]), () => B.tour([[0.006, -0.02], [0.006, 0.0], [0.022, 0.002], [0.022, 0.012], [0, 0.013]], 16));
    for (const [px, py] of [[-0.34, -0.72], [0.34, -0.72], [0, 0.10]]) { const b0 = [px * 0.14, -0.31 + (py + 0.31) * 0.14, -0.215], b1 = [px, py, -O[2]], d = V.norm(V.sub(b1, b0)), lg = V.len(V.sub(b1, b0)), xx = V.norm(V.cx([0, 0, 1], d)); B.avec(X.repere(b0, xx, V.cx(d, xx), d), () => { B.mat('chene').boite(-0.017, 0.017, -0.011, 0.011, 0, lg - 0.02, {}); B.mat('laiton').boite(-0.02, 0.02, -0.014, 0.014, lg * 0.48, lg * 0.52, {}); B.tour([[0.014, lg - 0.05], [0.012, lg - 0.02], [0, lg]], 8); }); }
    B.objet(0);
    return { lumieres: lum, flammes: fl, boite: [[-LX, YD, 0], [LX, YF, HT]], centre: [0, 2.2, 1.7], echelle: 0.5, loin: 12, rebonds: [90, 40], expo: 2.3, eMoy: 1.0, mobile: true, amesN: 0 };
  }

  AU.bancs.photographe = {
    id: 'photographe', nom: 'Le photographe', phrase: 'Une tasse grande comme une porte. Fais un pas de côté.',
    creer(hote, ctx) {
      let S = null, acc = 'tasse', dist = 1, focale = 38, vue = 'objectif', dec = [0, 0], doux = !!ctx.reduit, vu = false, aPeindre = 0, saisie = null, G = {}, revele = false;
      for (const k in ACC) G[k] = ACC[k].G.slice();
      const M = m3.moteur(hote, ctx, { id: 'photographe', figures: ['voyageur', 'aubergiste'], batir(B) { const s = batir(B); s.placer = placer; s.pose = pose; return s; } });
      const cachee = () => X.repere([0, 0, -60], [1e-4, 0, 0], [0, 1e-4, 0], [0, 0, 1e-4]);
      function placer() {
        S = M.S; if (!S) return; const m = (o, T) => S.matrices.set(T, o * 16), g = G[acc], s = ECH / dist, p = V.add(O, V.mul(V.sub(g, O), 1 / s)), lune = acc === 'lune';
        m(3, acc === 'tasse' ? X.tourZ(0.62, V.add(p, [0, 0, 0.001])) : cachee()); m(5, acc === 'cloche' ? X.pos(p[0], p[1], p[2] + 0.001) : cachee()); m(4, lune ? X.pos(...p) : cachee()); m(1, lune ? cachee() : X.pos(...p));
        if (lune) { m(6, X.repere([p[0], p[1], p[2] + 0.08], [1, 0, 0], [0, 1, 0], [0, 0, HT - p[2] - 0.08])); m(2, cachee()); }
        else { m(6, cachee()); const d = V.norm(V.sub(p, O)), f = V.add(p, V.mul(d, 0.006 / Math.max(0.05, -d[2]))), t = f[2] / Math.max(0.02, -d[2]), xx = V.norm(V.cx([0, 0, 1], d)), yy = V.cx(d, xx), b = V.add(f, V.mul(d, t)); m(2, X.repere(b, V.mul(xx, -1), yy, V.mul(d, -t))); }
        const P = (o, x, y, h, r) => m(o, X.mul(X.tourZ(r, [x, y, 0]), X.echelle(h)));
        if (lune) { P(8, 0, 4.72, 1.72, 0); P(7, -1.15, 5.0, 1.78, -0.35 + Math.PI * 0.0); } else { P(7, G[acc][0] - 1.22, G[acc][1] + 0.15, 1.78, 0.45); P(8, 1.30, 5.75, 1.66, -0.22); }
        m(9, X.pos(...O)); inst.pres = p; aPeindre = 2;
      }
      /* pour calculer les rebonds, tous les accessoires sont en place à la fois (la sonnette un peu à côté) : aucun n'est oublié */
      function pose() { const m = (o, g, dx) => { const p = V.add(O, V.mul(V.sub(g, O), 1 / ECH)); S.matrices.set(X.pos(p[0] + dx, p[1], p[2] + 0.001), o * 16); }; placer(); m(5, ACC.cloche.G, 0.21); m(4, ACC.lune.G, 0); }
      const tx = () => 18 / focale, VUES = () => ({ objectif: { oeil: [O[0] + dec[0], O[1], O[2] + dec[1]], cible: [0, 4.6, 1.32], tx: tx() * 0.68, ty: tx() * 0.62, pres: 0.03 }, cote: { oeil: [1.95, -1.55, 1.95], cible: [-0.02, 1.15, 1.10], tx: 0.50, ty: 0.44 }, derriere: { oeil: [0.10, -1.62, 1.50], cible: [0, -0.4, 1.30], tx: 0.30, ty: 0.26, pres: 0.03 }, dessus: { oeil: [0, 1.95, 3.32], cible: [0, 2.0, 0], tx: 0.94, ty: 1.30, haut: [0, 1, 0] } });
      const RG = m3.regard(M, { bornes: { dist: [0.8, 4.6], haut: [-0.1, 1.2] }, contraindre(v) { v.oeil = [Math.max(-LX + 0.25, Math.min(LX - 0.25, v.oeil[0])), Math.max(YD + 0.25, Math.min(YF - 0.6, v.oeil[1])), Math.max(0.15, Math.min(HT - 0.3, v.oeil[2]))]; } }); RG.poser(VUES().objectif);
      const juste = () => Math.hypot(dec[0], dec[1]) < 0.004 && Math.abs(dist - 1) < 0.02;
      /* rayons principaux : de l'objectif, par les bords de l'accessoire, jusqu'à la grande scène qu'on croit voir */
      const CQ = m3.calque(hote, M, (c, E) => {
        const o = E(O), p = inst.pres; if (!o || !p) return; const h = ACC[acc].h, r = acc === 'lune' ? 0.071 : 0.079, z0 = acc === 'lune' ? -0.071 : 0, z1 = acc === 'lune' ? 0.071 : h, dessus = vue === 'dessus', bords = dessus ? [[-r, 0], [r, 0]] : [[0, z0], [0, z1]], pts = [];
        for (const [a, b] of bords) { const n = V.add(p, [a, 0, b]), d = V.sub(n, O), F1 = V.add(O, V.mul(d, ECH / dist)), e = E(n), f = E(F1); if (!e || !f) continue; pts.push(e, f); for (const [w, st] of [[4, 'rgba(20,10,5,.55)'], [1.6, '#ffd27a']]) { c.strokeStyle = st; c.lineWidth = w; c.setLineDash([]); c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(e.x, e.y); c.stroke(); c.setLineDash([7, 6]); c.beginPath(); c.moveTo(e.x, e.y); c.lineTo(f.x, f.y); c.stroke(); } } c.setLineDash([]);
        if (pts.length < 4) return; const cm = (v) => v.toFixed(0) + ' cm', app = (acc === 'lune' ? 0.142 : h) * ECH / dist;
        m3.etiquette(c, 'objectif', o.x, o.y + 22); m3.etiquette(c, ACC[acc].nom.toLowerCase() + ' : ' + cm(100 * (acc === 'lune' ? 0.142 : h)), pts[2].x, Math.min(pts[0].y, pts[2].y) - 24); m3.etiquette(c, 'on croit voir ' + app.toFixed(2).replace('.', ',') + ' m, là', (pts[1].x + pts[3].x) / 2, (pts[1].y + pts[3].y) / 2, { bord: '#8fd0ff' });
      });
      const apres = (n) => { placer(); M.relumiere(n); };
      function allerVue(id) { const de = vue; vue = id; if (id === 'objectif') dec = [0, 0]; const v = VUES()[id]; CQ.montrer(false); RG.aller(v, doux ? 0 : 1.7, () => { CQ.montrer(vue === 'cote' || vue === 'dessus'); }); if (id !== 'objectif' && !vu) { vu = true; ctx.emettre('decouvert'); } revele = id !== 'objectif'; if (de !== id) ctx.son.jouer('bois', { force: 0.4 }); ctx.emettre('reglages'); }
      const G1 = m3.gestes(hote, {
        saisir(x, y) { if (vue !== 'objectif' || RG.enVol() || acc === 'lune') return false; /* prendre l'accessoire : on le fait glisser sur le plancher apparent */ const e = M.ecran(V.add(inst.pres, [0, 0, ACC[acc].h * 0.5])), e2 = M.ecran(V.add(inst.pres, [0.09, 0, ACC[acc].h])); if (!e || Math.hypot(x - e.x, y - e.y) > Math.max(34, Math.hypot(e2.x - e.x, e2.y - e.y) * 0.8)) return false; saisie = { x, y, g: G[acc].slice(), b: 0 }; return true; },
        tirer(x, y) { const s = saisie; if (!s) return; s.b = Math.max(s.b, Math.hypot(x - s.x, y - s.y)); if (s.b < 6) return; const k = 2 * tx() * 0.68 / Math.min(M.dims()[0], M.dims()[1]) * 4.3; G[acc] = [Math.max(-1.6, Math.min(1.6, s.g[0] + (x - s.x) * k)), Math.max(3.1, Math.min(5.6, s.g[1] - (y - s.y) * k * 3)), 0]; apres(4); },
        lacher() { if (saisie && saisie.b >= 6) { apres(48); ctx.son.jouer('touche', { force: 0.4 }); } else if (saisie) inst.agir('accessoire'); saisie = null; },
        glisser(dx, dy) { if (RG.enVol()) return; if (vue === 'objectif') { const k = 0.0016; dec = [Math.max(-0.55, Math.min(0.55, dec[0] - dx * k)), Math.max(-0.35, Math.min(0.45, dec[1] + dy * k))]; RG.poser(VUES().objectif); if (!vu && Math.hypot(...dec) > 0.05) { vu = true; ctx.emettre('decouvert'); } } else { vue = 'libre'; RG.tourner(-dx * 0.006, dy * 0.005); } },
        pincer(k) { if (vue === 'objectif') { focale = Math.max(24, Math.min(85, focale * k)); RG.poser(VUES().objectif); } else RG.tourner(0, 0, 1 / k); },
        fin() { if (vue === 'objectif' && Math.hypot(...dec) < 0.018 && Math.hypot(...dec) > 0) { dec = [0, 0]; RG.poser(VUES().objectif); ctx.son.jouer('touche', { force: 0.5 }); } if (vue === 'objectif') ctx.emettre('reglages'); },
        toucher() {}
      });
      const choisir = (id) => { if (!ACC[id]) return; acc = id; dist = 1; if (S) apres(48); ctx.emettre('reglages'); };
      const inst = {
        moteur: M, pres: null, taille: (l, h, d) => M.taille(l, h, d),
        image(t, dt) { dt = M.pas(t, dt); RG.image(dt); const ok = M.image(t, dt); if (ok && M.cuite && M.cuite.finie && aPeindre && !saisie && vue !== 'objectif') { aPeindre = 0; M.capturer({ oeil: O, cible: [0, 4.6, 1.32], tx: 0.36, ty: 0.36 }, 512, 512); } CQ.image(acc + dist + G[acc] + (M.cuite && M.cuite.finie)); },
        reglages: () => [{ cle: 'dist', nom: 'Distance de l’accessoire', type: 'curseur', min: 20, max: 90, pas: 1, valeur: Math.round(100 * V.len(V.sub(G[acc], O)) / ECH * dist), unite: 'cm', groupe: 'scène' }, { cle: 'focale', nom: 'Focale', type: 'curseur', min: 24, max: 85, pas: 1, valeur: Math.round(focale), unite: 'mm', groupe: 'objectif' }],
        regler(k, v) { if (k === 'dist') { dist = v / (100 * V.len(V.sub(G[acc], O)) / ECH); if (S) apres(16); } if (k === 'focale') { focale = v; if (vue === 'objectif') RG.poser(VUES().objectif); } },
        prereglages: () => [{ id: 'tasse', nom: 'La tasse géante', phrase: 'Aussi haute que la porte.' }, { id: 'lune', nom: 'Le porteur de lune', phrase: 'Il la tient à bout de bras. Vraiment ?' }, { id: 'cloche', nom: 'La grande sonnette', phrase: 'Celle du comptoir, en plus grand.' }],
        appliquer(id) { G[id] = ACC[id].G.slice(); choisir(id); allerVue('objectif'); },
        vues: () => [['objectif', 'Objectif'], ['cote', 'De côté'], ['dessus', 'De dessus'], ['derriere', 'Le verre dépoli']].map(([id, nom]) => ({ id, nom, actif: vue === id && (id !== 'objectif' || juste()) })), vue: (id) => VUES()[id] && allerVue(id),
        actions: () => [{ id: 'accessoire', nom: 'Autre objet' }, { id: 'photo', nom: 'Photographier' }],
        async agir(id) { if (id === 'accessoire') { const k = Object.keys(ACC); choisir(k[(k.indexOf(acc) + 1) % k.length]); ctx.son.jouer('touche', { force: 0.4 }); } if (id === 'photo') { ctx.son.jouer('mecanisme', { force: 0.6 }); const c = await M.photo(2400); if (c && window.SOCLE && SOCLE.exporter) { await SOCLE.exporter(c, 'photographe-' + acc + '.png'); ctx.toast('Photographie enregistrée'); } } },
        reveler(o) { allerVue(o ? 'cote' : 'objectif'); }, revele: () => vue !== 'objectif',
        recommencer() { for (const k in ACC) G[k] = ACC[k].G.slice(); dist = 1; focale = 38; choisir('tasse'); allerVue('objectif'); },
        legende: () => (vu ? { titre: 'La perspective forcée', texte: 'L’objet est tout petit et tout près : à 36 centimètres de l’objectif. Les personnages sont grandeur nature, douze fois plus loin. Une photographie ne garde pas les distances ; ton œil les devine d’après ce qu’il connaît, et le plateau de tapis lui fait croire à un tapis posé par terre. Un pas de côté, et tout se sépare.' } : null),
        etat: () => ({ v: 1, acc, dist, focale, G, dec, vue: vue === 'libre' ? 'cote' : vue }), restaurer(e) { if (!e) return; if (ACC[e.acc]) acc = e.acc; if (e.dist) dist = e.dist; if (e.focale) focale = e.focale; if (e.G) for (const k in ACC) if (e.G[k]) G[k] = e.G[k].slice(); if (e.dec) dec = e.dec.slice(); if (VUES()[e.vue]) vue = e.vue; RG.poser(VUES()[vue]); CQ.montrer(vue === 'cote' || vue === 'dessus'); if (S && M.pret) apres(48); },
        actif() {}, doux(o) { doux = o; M.fige(o); }, photo: (l) => M.photo(l), detruire() { G1.detruire(); CQ.detruire(); M.detruire(); }
      };
      return inst;
    }
  };
})(window.AU);

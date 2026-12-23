/* L'Auberge · le vestibule : la page d'entrée et le menu. Une salle à galerie, huit portes entrouvertes, un grand tableau immobile. */
(function (AU) {
  'use strict';
  const m3 = AU.m3, V = m3.V, X = m3.X;
  const LX = 3.7, Y0 = -6.2, Y1 = 4, ZG = 3.05, ZP = 3.28, HT = 6.25, GB = 2.5;   // demi-largeur, entrée, fond, dessous et dessus de galerie, plafond, bord de galerie
  /* où : mur, abscisse, étage ; lampe : couleur de la pièce voisine */
  const PORTES = [
    { id: 'voyageurs', nom: 'Les deux voyageurs', mur: 'fond', x: -2.6, z: 0, gonds: 'g', c: [1.0, 0.60, 0.26], f: 3.4, mu: [0.8, 0.62, 0.42] },
    { id: 'masque', nom: 'Le masque', mur: 'fond', x: 2.6, z: 0, gonds: 'd', c: [1.0, 0.78, 0.52], f: 3.2, mu: [0.86, 0.82, 0.76] },
    { id: 'photographe', nom: 'Le photographe', mur: 'g', x: 2.4, z: 0, gonds: 'd', c: [1.0, 0.36, 0.16], f: 2.6, mu: [0.7, 0.34, 0.26] },
    { id: 'miroir', nom: 'La table aux miroirs', mur: 'd', x: 2.4, z: 0, gonds: 'g', c: [0.62, 0.78, 1.0], f: 2.6, mu: [0.6, 0.68, 0.8] },
    { id: 'escalier', nom: 'L’escalier', mur: 'fond', x: -3.08, z: ZP, gonds: 'g', c: [0.42, 0.62, 1.0], f: 3.0, mu: [0.5, 0.62, 0.8] },
    { id: 'silhouettes', nom: 'Les silhouettes', mur: 'fond', x: 3.08, z: ZP, gonds: 'd', c: [0.45, 0.50, 1.0], f: 3.0, mu: [0.46, 0.46, 0.78] },
    { id: 'oubli', nom: 'La galerie qui oublie', mur: 'g', x: 2.6, z: ZP, gonds: 'd', c: [1.0, 0.72, 0.36], f: 2.8, mu: [0.8, 0.66, 0.42] },
    { id: 'atelier', nom: 'L’atelier', mur: 'd', x: 2.6, z: ZP, gonds: 'g', c: [1.0, 0.50, 0.22], f: 2.8, mu: [0.74, 0.48, 0.3] }
  ];
  const CB = [1, 0.66, 0.36];                     // lumière d'une bougie
  const DL = 0.92, DH = 2.12;
  const TAB = { x: 0, z: 3.12, a: 1.5 };          // tableau : centre et demi-côté
  const repMur = (mur, x, z) => (mur === 'fond' ? X.pos(x, Y1, z) : mur === 'g' ? X.repere([-LX, x, z], [0, 1, 0], [-1, 0, 0], [0, 0, 1]) : X.repere([LX, x, z], [0, -1, 0], [1, 0, 0], [0, 0, 1]));

  function batir(B) {
    const fl = [], F = m3.F, lum = []; B.pas(0.2);
    /* sol, tapis */
    B.mat('parquet'); B.plaque([-LX, Y0, 0], [2 * LX, 0, 0], [0, Y1 - Y0, 0], { grain: 0.03 });
    const tx = 1.45, ty0 = -5.6, ty1 = 3.0, tz = 0.012;
    B.mat('tapis'); B.plaque([-tx + 0.22, ty0 + 0.22, tz], [2 * tx - 0.44, 0, 0], [0, ty1 - ty0 - 0.44, 0], { grain: 0.03, u: 0.27 });
    B.mat('bordure'); for (const [x, y, u, v, t] of [[-tx, ty0, [2 * tx, 0, 0], [0, 0.22, 0], 0], [-tx, ty1 - 0.22, [2 * tx, 0, 0], [0, 0.22, 0], 0], [-tx, ty0 + 0.22, [0.22, 0, 0], [0, ty1 - ty0 - 0.44, 0], 1], [tx - 0.22, ty0 + 0.22, [0.22, 0, 0], [0, ty1 - ty0 - 0.44, 0], 1]]) B.plaque([x, y, tz], u, v, { grain: 0.03, tourne: t });
    B.mat('mat').teinte(0.86, 0.66, 0.36); for (const d of [0.012, 0.208]) for (const q of [[-tx + d, tx - d, ty0 + d, ty0 + d + 0.012], [-tx + d, tx - d, ty1 - d - 0.012, ty1 - d], [-tx + d, -tx + d + 0.012, ty0 + d, ty1 - d], [tx - d - 0.012, tx - d, ty0 + d, ty1 - d]]) B.quad([q[0], q[2], tz + 0.001], [q[1], q[2], tz + 0.001], [q[1], q[3], tz + 0.001], [q[0], q[3], tz + 0.001]);
    B.teinte();

    /* murs : lambris, cimaise, papier peint, corniche ; deux étages */
    const portesDe = (mur, z) => PORTES.filter((p) => p.mur === mur && p.z === z);
    const etage = (mur, z0, z1, hl) => {
      const L = mur === 'fond' ? 2 * LX : Y1 - Y0, x0 = mur === 'fond' ? -LX : mur === 'g' ? Y0 : -Y1, ps = portesDe(mur, z0).map((p) => (mur === 'd' ? -p.x : p.x));
      B.avec(mur === 'fond' ? X.pos(0, Y1, z0) : mur === 'g' ? X.repere([-LX, 0, z0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]) : X.repere([LX, 0, z0], [0, -1, 0], [1, 0, 0], [0, 0, 1]), () => {
        const tr = ps.map((x) => [x - x0 - DL / 2, x - x0 + DL / 2, 0, DH]);
        /* à l'étage, le mur du fond n'a de boiserie que sur les galeries */
        const vide = mur === 'fond' && z0 ? [[LX - GB, LX + GB, 0, hl]] : [];
        B.mat('chene').mur([x0, 0, 0], [1, 0, 0], [0, 0, 1], L, hl, tr.concat(vide), { grain: 0.03 });
        if (vide.length) B.mat('papier').plaque([-GB, 0, 0], [2 * GB, 0, 0], [0, 0, hl], { grain: 0.03, u: LX - GB, v: 0.05 - hl + 0.0 });
        B.mat('papier').mur([x0, 0, hl], [1, 0, 0], [0, 0, 1], L, z1 - z0 - hl, tr.map((t) => [t[0], t[1], 0, DH - hl]), { grain: 0.03, v: 0.05 });
        /* boiseries entre les portes */
        const bornes = [x0, ...ps.flatMap((x) => [x - DL / 2 - 0.115, x + DL / 2 + 0.115]), x0 + L]; if (vide.length) bornes.splice(2, 2); B.mat('chene');
        for (let i = 0; i < bornes.length; i += 2) {
          const a = bornes[i], b = bornes[i + 1], w = b - a; if (w < 0.05) continue;
          B.mat('chene').moulure(m3.F.profils.plinthe, [[a, 0, 0], [b, 0, 0]].reverse(), [0, -1, 0], { envers: 0 });
          B.moulure(m3.F.profils.cimaise, [[a, 0, hl], [b, 0, hl]].reverse(), [0, -1, 0]);
          const n = Math.max(1, Math.round(w / 0.62)), pw = (w - 0.1) / n; if (pw < 0.22) continue;
          for (let k = 0; k < n; k++) { const xa = a + 0.05 + k * pw + 0.055, xb = xa + pw - 0.11; B.ombre(2); F.cadre(B, xa, xb, 0.27, hl - 0.14, 0, F.profils.panneau); B.ombre(1); const d = 0.05; B.boite(xa + d, xb - d, -0.012, 0, 0.27 + d, hl - 0.14 - d, { sans: 'f', decal: xa * 3 }); }
        }
        /* la corniche s'interrompt derrière le grand tableau */
        for (const [a, b] of mur === 'fond' && !z0 ? [[-LX, -GB], [GB, LX]] : [[x0, x0 + L]]) B.mat('chene').moulure(F.profils.corniche, [[a, 0, z1 - z0], [b, 0, z1 - z0]].reverse(), [0, -1, 0]);
      });
    };
    etage('fond', 0, ZG, 1.0); etage('g', 0, ZG, 1.0); etage('d', 0, ZG, 1.0);
    etage('fond', ZP, HT, 0.9); etage('g', ZP, HT, 0.9); etage('d', ZP, HT, 0.9);
    B.mat('papier').plaque([-GB, Y1, ZG], [2 * GB, 0, 0], [0, 0, ZP - ZG], { v: ZG - 0.95, u: LX - GB });
    /* mur d'entrée, derrière la caméra */
    B.mat('chene').plaque([LX, Y0, 0], [-2 * LX, 0, 0], [0, 0, 1], { grain: 0.06 }); B.mat('papier').plaque([LX, Y0, 1], [-2 * LX, 0, 0], [0, 0, HT - 1], { grain: 0.06 });

    /* galeries de côté : plancher, sous-face à solives, rive, balustrade, poteaux */
    for (const s of [-1, 1]) {
      const xa = s < 0 ? -LX : GB, xb = s < 0 ? -GB : LX;
      B.mat('parquet').plaque([xa, Y0, ZP], [xb - xa, 0, 0], [0, Y1 - Y0, 0], { grain: 0.05 });
      B.mat('lambris').plaque([xa, Y1, ZG], [xb - xa, 0, 0], [0, Y0 - Y1, 0], { grain: 0.035 });
      B.mat('noyer'); const e = s * GB, r0 = Math.min(e, e - s * 0.05), r1 = Math.max(e, e - s * 0.05);
      B.boite(r0, r1, Y0, Y1, ZG - 0.05, ZP + 0.03, { fil: 'y' });
      for (const [z, a] of [[ZG + 0.0, 0.016], [ZP - 0.02, 0.022]]) B.boite(Math.min(e - s * 0.05, e - s * (0.05 + a)), Math.max(e - s * 0.05, e - s * (0.05 + a)), Y0, Y1, z - 0.018, z + 0.018, { fil: 'y' });
      for (let y = Y0 + 0.4; y < Y1 - 0.1; y += 0.62) B.boite(xa, xb, y - 0.045, y + 0.045, ZG - 0.1, ZG, { fil: 'x', sans: 'h' });
      B.boite(e - 0.035, e + 0.035, Y0, Y1, ZP + 0.03, ZP + 0.075, { fil: 'y', sans: 'b' }); B.boite(e - 0.045, e + 0.045, Y0, Y1, ZP + 0.87, ZP + 0.93, { fil: 'y' }); B.boite(e - 0.03, e + 0.03, Y0, Y1, ZP + 0.84, ZP + 0.87, { fil: 'y', sans: 'h' });
      B.ombre(2); for (let y = Y0 + 0.88; y < Y1 - 0.05; y += 0.155) B.avec(X.pos(e, y, ZP + 0.075), () => F.balustre(B, 0.77)); B.ombre(1);
      for (const y of [-4.3, -1.55, 1.2]) {
        B.avec(X.pos(e, y, 0), () => { F.poteau(B, 0, ZG - 0.05); for (const t of [-1, 1]) B.avec(X.repere([0, t * 0.07, 0], [0, t, 0], [-t, 0, 0], [0, 0, 1]), () => F.aisselier(B, 0.55, ZG - 0.72, 0.67, 0.035)); });
        B.mat('noyer').boite(e - 0.055, e + 0.055, y - 0.055, y + 0.055, ZP + 0.03, ZP + 1.02); B.avec(X.pos(e, y, ZP + 1.02), () => B.tour([[0.05, 0], [0.02, 0.015], [0.045, 0.04], [0.055, 0.07], [0.04, 0.105], [0, 0.12]], 14));
      }
    }
    /* plafond à poutres */
    B.mat('lambris').plaque([-LX, Y1, HT], [2 * LX, 0, 0], [0, Y0 - Y1, 0], { grain: 0.05 });
    B.mat('noyer'); for (let y = -5.4; y < Y1; y += 1.3) B.boite(-LX, LX, y - 0.1, y + 0.1, HT - 0.24, HT, { fil: 'x', sans: 'hgd' });
    B.boite(-0.11, 0.11, Y0, Y1, HT - 0.3, HT, { fil: 'y', sans: 'hf' });

    /* portes et pièces voisines */
    PORTES.forEach((p, i) => B.avec(repMur(p.mur, p.x, p.z), () => {
      F.porte(B, { l: DL, h: DH, gonds: p.gonds, angle: 0.95, objet: i + 1, sansDos: 1 }); F.alcove(B, { l: DL, h: DH, teinte: p.mu });
      const g = p.gonds === 'g' ? 1 : -1, q = X.point(B.matrice(), [g * 0.3, 1.05, 1.5]); p.o = X.point(B.matrice(), [0, 0, DH / 2]); p.n = X.dir(B.matrice(), [0, -1, 0]); p.gond = X.point(B.matrice(), [-g * DL / 2, 0.15, 0]);
      lum.push({ pts: [q], couleur: p.c.map((c) => c * p.f * 1.9), groupe: 2, n: 9, rayon: [0.12, 0.12] });
    }));

    /* le grand tableau : cadre doré, toile éclairée également partout */
    B.avec(X.pos(TAB.x, Y1 - 0.03, TAB.z), () => {
      B.mat('noyer').boite(-TAB.a - 0.05, TAB.a + 0.05, 0.0, 0.03, -TAB.a - 0.05, TAB.a + 0.05, { sans: 'f' });
      B.mat('tableau').plaque([-TAB.a, -0.02, -TAB.a], [2 * TAB.a, 0, 0], [0, 0, 2 * TAB.a], { uv: [0, 0, 1, 1], grain: 0.1 });
      F.cadreDore(B, TAB.a - 0.01, TAB.a - 0.01, 0.27, 0.1, { pas: 0.0165, nt: 20, ombre: 0 });
    });

    /* buffet, candélabres */
    B.avec(X.pos(0, Y1, 0), () => {
      const w = 1.0, d = 0.5, h = 0.92; B.mat('ronce').boite(-w, w, -d, -0.02, 0.14, h - 0.03, { fil: 'x', sans: 'f' });
      B.mat('noyer').boite(-w - 0.04, w + 0.04, -d - 0.04, 0, h - 0.03, h, { fil: 'x' }); B.boite(-w - 0.015, w + 0.015, -d - 0.015, 0, h - 0.055, h - 0.03, { fil: 'x' }); B.boite(-w - 0.02, w + 0.02, -d - 0.02, 0, 0.1, 0.14, { fil: 'x' });
      for (const x of [-w + 0.06, w - 0.06]) B.avec(X.pos(x, -d + 0.05, 0), () => B.tour([[0.028, 0], [0.036, 0.02], [0.03, 0.045], [0.018, 0.055], [0.034, 0.1]], 14));
      B.avec(X.pos(0, -d, 0), () => { for (let i = 0; i < 3; i++) { const a = -w + 0.05 + i * (2 * w - 0.1) / 3 + 0.02, b = a + (2 * w - 0.1) / 3 - 0.04; B.mat('noyer'); F.cadre(B, a, b, 0.2, 0.66, 0); F.cadre(B, a, b, 0.71, 0.84, 0); B.mat('laiton'); B.avec(X.repere([(a + b) / 2, 0, 0.775], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => B.tour([[0.02, 0], [0.018, 0.004], [0.008, 0.008], [0.014, 0.022], [0, 0.03]], 12)); } });
      for (const s of [-1, 1]) B.avec(X.mul(X.pos(s * 0.72, -0.27, h), X.tourZ(s * 0.18)), () => { const p = F.candelabre(B, fl, 1); lum.push({ pts: p, couleur: CB.map((c) => c * 1.7), groupe: 1, n: 18 }); });
      /* un livre d'hôtes et la sonnette du comptoir */
      B.avec(X.mul(X.pos(0.02, -0.26, h), X.tourZ(-0.12)), () => { B.mat('mat').teinte(0.42, 0.1, 0.08).boite(-0.17, 0.17, -0.12, 0.12, 0, 0.012); B.teinte(0.92, 0.85, 0.7); for (const s of [-1, 1]) B.grille(10, 1, (i, j) => { const t = i / 10, x = s * (0.004 + 0.155 * t), z = 0.014 + 0.026 * Math.sin(Math.pow(t, 0.55) * Math.PI) * (1 - t * 0.3), e = 0.01, f = (q) => 0.026 * Math.sin(Math.pow(Math.max(q, 0.001), 0.55) * Math.PI) * (1 - q * 0.3), dz = (f(t + e) - f(t - e)) / (2 * e * 0.155); return { p: [x, j ? 0.11 : -0.11, z], n: V.norm([-s * dz, 0, 1]), u: 0, v: 0 }; }, s < 0); B.teinte(); });
      B.avec(X.pos(0.33, -0.36, h), () => { B.mat('noyer').tour([[0.05, 0], [0.052, 0.012], [0.044, 0.018, 0], [0, 0.018]], 20); B.mat('laiton').tour([[0.042, 0.02], [0.042, 0.026], [0.036, 0.042], [0.022, 0.056], [0, 0.061]], 22); B.tour([[0.004, 0.06], [0.004, 0.068], [0.008, 0.071], [0, 0.075]], 10); });
    });

    /* deux fauteuils tournés vers le tableau : les deux témoins ne sont pas loin */
    for (const s of [-1, 1]) B.avec(X.mul(X.pos(s * 1.02, -1.15, tz), X.tourZ(s * 0.24)), () => F.fauteuil(B));
    B.avec(X.pos(0.02, -0.75, tz), () => { const p = F.gueridon(B, fl, 1); lum.push({ pts: [p], couleur: CB.map((c) => c * 0.9), groupe: 1, n: 8 }); });

    /* appliques */
    for (const [mur, x, z, g] of [['g', 0.75, 1.72, 1], ['d', 0.75, 1.72, 1], ['g', -1.7, 1.72, 1], ['d', -1.7, 1.72, 1], ['g', 1.3, ZP + 1.62, 1], ['d', 1.3, ZP + 1.62, 1], ['g', -1.6, ZP + 1.62, 1], ['d', -1.6, ZP + 1.62, 1], ['g', -4.2, 1.72, 1], ['d', -4.2, 1.72, 1]])
      B.avec(repMur(mur, x, z), () => { const p = F.applique(B, fl, g); lum.push({ pts: [p], couleur: CB.map((c) => c * 0.95), groupe: g, n: 6 }); });
    /* lustre */
    B.avec(X.pos(0, 0.3, 4.55), () => { const p = F.lustre(B, fl, 0, { n: 8, R: 0.66, chaine: HT - 0.3 - 4.55 - 0.42 }); lum.push({ pts: p, couleur: CB.map((c) => c * 5.2), groupe: 0, n: 32, axe: [0, 0, -1] }); });

    return { lumieres: lum, flammes: fl, boite: [[-LX, Y0, 0], [LX, Y1, HT]], centre: [0, -0.6, 2.2], echelle: 1, loin: 18, rebonds: [96, 40], expo: 3.1, eMoy: 1.2, portes: PORTES };
  }

  /* « Le bal des roues » : dérive périphérique (d'après les travaux d'A. Kitaoka) ; composition originale, image fixe */
  function toile(L) {
    const cv = document.createElement('canvas'); cv.width = cv.height = L; const c = cv.getContext('2d'), N = AU.noyau, SU = ['#0c0a0d', '#2b5f86', '#f6efdc', '#d3a243'];
    c.fillStyle = '#332c38'; c.fillRect(0, 0, L, L);
    const d = [[0.5, 0.5, 0.208, 1]]; for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; d.push([0.5 + 0.338 * Math.cos(a), 0.5 + 0.338 * Math.sin(a), 0.1275, k & 1 ? 1 : -1]); }
    for (const x of [0.112, 0.888]) for (const y of [0.112, 0.888]) d.push([x, y, 0.104, x === y ? -1 : 1]);
    for (const [x, y] of [[0.5, 0.03], [0.5, 0.97], [0.03, 0.5], [0.97, 0.5]]) d.push([x, y, 0.062, 1]);
    for (const [x, y, r, s] of d) N.rosace(c, x * L, y * L, r * L, s, SU, 0);
    return cv;
  }

  AU.bancs.vestibule = {
    id: 'vestibule', nom: 'L’entrée', phrase: 'Huit portes entrouvertes, un tableau immobile. Vraiment ?',
    creer(hote, ctx) {
      const M = m3.moteur(hote, ctx, { id: 'vestibule', sculpte: true, figures: ['fauteuil'], batir, tableau: () => toile(1536) });
      const HALL = { oeil: [0, -5.75, 1.7], cible: [0, Y1, 2.95], tx: 0.345, ty: 0.40, droit: 1 }, TABL = { oeil: [0, -0.35, TAB.z], cible: [0, Y1, TAB.z], tx: 0.385, ty: 0.40, droit: 1 };
      let vue = 'hall', doux = !!ctx.reduit, lacet = 0, tangage = 0, zoom = 1, arrivee = 0, depart = null, noms = 0;
      const RG = m3.regard(M, {}), regard = () => { const c = Math.cos(lacet), s = Math.sin(lacet), d = Y1 - HALL.oeil[1]; return Object.assign({}, HALL, { cible: [HALL.oeil[0] + s * d, HALL.oeil[1] + c * d, HALL.cible[2] + tangage * d], tx: HALL.tx * zoom, ty: HALL.ty * zoom }); };
      RG.poser(HALL); M.fige(doux);
      /* noms des pièces, au-dessus des portes */
      const CQ = m3.calque(hote, M, (c, E, l, h) => {
        if (vue !== 'hall') return; const t = l < 560 ? 12.5 : 15;
        const mis = [], O = M.cam().oeil; c.font = t + "px 'Voyages Serif', Georgia, serif";
        for (const p of PORTES.slice().sort((a, b) => V.len(V.sub(a.o, O)) - V.len(V.sub(b.o, O)))) {
          const q = E(V.add(p.o, [0, 0, DH / 2 + 0.52])); if (!q || q.y < -60 || q.y > h) continue; const w = c.measureText(p.nom).width / 2 + 10; if (q.x < -w * 0.2 || q.x > l + w * 0.2) continue;
          let x = Math.max(w, Math.min(l - w, q.x)), y = Math.max(q.y, 20 + ((ctx.marges && ctx.marges().haut) || 0)); for (let k = 0; k < 3; k++) for (const m of mis) if (Math.abs(m.x - x) < m.w + w + 4 && Math.abs(m.y - y) < t + 14) y = m.y - t - 14;
          mis.push({ x, y, w }); m3.etiquette(c, p.nom, x, y, { taille: t });
        }
      });
      const ouvrir = (i, r) => { const p = PORTES[i], S = M.S; if (!S) return; const g = p.gonds === 'g' ? 1 : -1, T = X.tourZ(g * r), o = p.gond; S.matrices.set(X.mul(X.pos(o[0], o[1], o[2]), X.mul(T, X.pos(-o[0], -o[1], -o[2]))), (i + 1) * 16); M.sale(); };
      const touche = (x, y) => {
        /* rayon du doigt contre les huit baies et le tableau, à une marge près */
        const r = M.rayon(x, y); let mieux = null; const essai = (o, n, u, dl, dh, id) => { const den = V.dot(r.d, n); if (Math.abs(den) < 1e-4) return; const k = V.dot(V.sub(o, r.o), n) / den; if (k < 0.1) return; const q = V.sub(V.add(r.o, V.mul(r.d, k)), o); if (Math.abs(V.dot(q, u)) < dl && Math.abs(q[2]) < dh && (!mieux || k < mieux.k)) mieux = { id, k }; };
        PORTES.forEach((p, i) => essai(p.o, p.n, V.cx([0, 0, 1], p.n), DL / 2 + 0.2, DH / 2 + 0.4, i)); essai([0.33, Y1 - 0.36, 0.95], [0, -1, 0], [1, 0, 0], 0.17, 0.15, 'sonnette'); essai([0, Y1, TAB.z], [0, -1, 0], [1, 0, 0], TAB.a + 0.25, TAB.a + 0.25, 'tableau'); return mieux && mieux.id;
      };
      function entrer(i) {
        const p = PORTES[i]; if (depart) return; ctx.son.jouer('porte', { force: 0.6, pan: Math.max(-1, Math.min(1, p.o[0] / 3)) }); CQ.montrer(false);
        if (doux) { ctx.aller(p.id); return; }
        depart = { i, t: 0 }; const o = V.add(p.o, V.mul(p.n, 1.5)); RG.aller({ oeil: [o[0], o[1], p.o[2] + 0.45], cible: V.sub([p.o[0], p.o[1], p.o[2] + 0.2], V.mul(p.n, 0.6)), tx: HALL.tx * 0.8, ty: HALL.ty, droit: 0 }, 1.7);
      }
      /* la sonnette du comptoir : on sonne, et l'auberge répond, porte après porte */
      let ding = -1; const sonner = () => { ctx.son.jouer('touche', { force: 1, hauteur: 1 }); if (!doux) ding = 0; };
      const accueil = () => { depart = null; M.fondu = 1; M.dose = null; for (let i = 0; i < 8; i++) ouvrir(i, 0); lacet = tangage = 0; zoom = 1; vue = 'hall'; RG.poser(HALL); };
      const G = m3.gestes(hote, {
        glisser(dx, dy) { if (depart || RG.enVol() || vue !== 'hall') return; const k = 2 * HALL.tx * zoom / Math.min(M.dims()[0], M.dims()[1] * 0.8) * 1.1; arrivee = 9; lacet = Math.max(-1.35, Math.min(1.35, lacet - dx * k)); tangage = Math.max(-0.16, Math.min(0.2, tangage + dy * k * 0.6)); RG.poser(regard()); },
        pincer(k) { if (depart || RG.enVol()) return; if (vue === 'tableau') { if (k < 0.98) inst.vue('hall'); return; } arrivee = 9; zoom = Math.max(0.42, Math.min(1.15, zoom / k)); RG.poser(regard()); },
        toucher(x, y) { if (depart || RG.enVol()) return; if (vue === 'tableau') { ctx.aller('galerie'); return; } const id = touche(x, y); if (id === 'tableau') inst.vue('tableau'); else if (id === 'sonnette') sonner(); else if (id != null) entrer(id); }
      });
      const inst = {
        moteur: M, entrer: (id) => entrer(PORTES.findIndex((p) => p.id === id)),
        taille(l, h, d) { M.taille(l, h, d); },
        image(t, dt) {
          dt = M.pas(t, dt);
          /* arrivée : on entre de quelques pas pendant que les bougies s'allument */
          if (M.pret && vue === 'hall' && !depart && arrivee < 1 && !doux) { arrivee = Math.min(1, arrivee + dt / 6); const e = 1 - Math.pow(1 - arrivee, 3), v = regard(); v.oeil = [0, v.oeil[1] - 0.42 * (1 - e), v.oeil[2]]; RG.poser(v); }
          if (M.pret && !noms && (arrivee >= 1 || doux) && M.cuite && M.cuite.finie) { noms = 1; CQ.montrer(true); }
          RG.image(dt);
          if (depart) { depart.t += dt; const e = Math.min(1, depart.t / 1.6); ouvrir(depart.i, 0.55 * e * e * (3 - 2 * e)); M.dose = [1, 1, 1 + 1.2 * e]; M.fondu = 1 - Math.max(0, Math.min(1, (depart.t - 1.25) / 0.5)); if (depart.t > 1.85) { const id = PORTES[depart.i].id; depart.t = -1e9; ctx.aller(id); setTimeout(() => { if (depart) { accueil(); noms = 0; } }, 700); } }
          if (ding >= 0 && !depart) { ding += dt; for (let i = 0; i < 8; i++) { const u = ding - 0.35 - i * 0.22, e = u <= 0 || u > 2.6 ? 0 : Math.sin(u * 3.6) * Math.exp(-u * 1.5) * 0.5; ouvrir([0, 2, 4, 6, 7, 5, 3, 1][i], Math.max(-0.28, e)); if (u > 0 && u - dt <= 0) ctx.son.jouer('bois', { force: 0.25, pan: i < 4 ? -0.6 : 0.6 }); } if (ding > 4.8) { ding = -1; for (let i = 0; i < 8; i++) ouvrir(i, 0); } }
          M.image(t, dt); CQ.image(vue);
        },
        regler() {}, reglages: () => [], prereglages: () => [], appliquer() {},
        vues: () => [{ id: 'hall', nom: 'L’entrée', actif: vue === 'hall' }, { id: 'tableau', nom: 'Le tableau', actif: vue === 'tableau' }],
        vue(id) { if (id !== 'hall' && id !== 'tableau') return; vue = id; lacet = tangage = 0; zoom = 1; arrivee = 9; RG.aller(id === 'hall' ? HALL : TABL, doux ? 0 : 1.8, () => { if (vue === 'hall') CQ.montrer(true); }); if (id !== 'hall') CQ.montrer(false); ctx.emettre('reglages'); },
        legende: () => (vue === 'tableau' ? { titre: 'Le bal des roues', texte: 'Ce tableau est parfaitement immobile. Regarde un coin, puis un autre : pour beaucoup de gens, les roues se mettent à tourner sur les côtés. Le noir, le bleu, le blanc et l’or se suivent toujours dans le même ordre, et l’œil ne les traite pas à la même vitesse. Fixe une roue : elle s’arrête.' } : null),
        recommencer: accueil, etat: () => ({ v: 1, vue }), restaurer(e) { if (e && e.vue === 'tableau') { vue = 'tableau'; RG.poser(TABL); CQ.montrer(false); } },
        actif(o) { if (o && depart) accueil(); }, doux(o) { doux = o; M.fige(o); }, photo: (l) => M.photo(l), detruire() { G.detruire(); CQ.detruire(); M.detruire(); }
      };
      return inst;
    }
  };
})(window.AU);

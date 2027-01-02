/* Le billard retourné · le pays des billes, sans DOM : un vrai relief (grille au centimètre), dunes à crêtes, vallée, falaise,
   oasis, arche, pont, canal de verre, tour, souterrain, tremplin. La même grille sert à la physique et au dessin. */
(function (r) {
  'use strict';
  const BI = r.BI || require('./bi-physique.js');
  const R = .035;
  const D = BI.decor = {
    /* crêtes : x1, z1, x2, z2, hauteur, largeur */
    dunes: [[-1.34, -.36, -.72, -.54, .17, .16], [-.84, .58, -.52, .45, .09, .11], [1.2, .62, 1.38, .54, .09, .11], [-.14, .55, .14, .58, .055, .09], [1.22, -.64, 1.38, -.42, .1, .1], [-1.38, .52, -1.18, .62, .07, .1]],
    vallee: [[-.86, -.16], [-.56, -.03], [-.34, .04], [-.12, .01]],
    /* la rivière : elle entre à gauche, traverse l'oasis, passe sous le pont et sort dans la neige */
    riviere: [[-1.46, -.15], [-1.08, -.12], [-.84, -.25], [-.58, -.28], [-.34, -.28], [-.19, -.25], [.02, -.19], [.22, -.04], [.39, .08], [.43, .2], [.47, .33], [.66, .45], [.86, .36], [1.08, .33], [1.46, .43]],
    /* les chemins clairs, d'une clairière à l'autre */
    chemins: [[[-1.22, .03], [-.86, .02], [-.56, .06], [-.2, .2], [.02, .2]], [[.84, .2], [1.0, .06], [1.22, .09]], [[-.2, .2], [0, -.02], [.3, -.2], [.6, -.24], [.86, -.27]]],
    clairieres: [[-1.22, .03, .17], [-.57, .06, .25], [.86, -.24, .14], [1.22, .09, .13]],
    falaise: { x0: .1, x1: .6, z: -.42, h: .13, rampe: -.26 },
    oasis: { x: -.19, z: -.25, rx: .2, rz: .135, y: -.012, fond: .036 },
    arche: { x: -.2, z: .2, e: .16, a: .65 },
    pont: { x0: .02, x1: .84, z: .2, l: .088, h: .095 },
    tremplin: { x0: -1.08, x1: -.82, z: .49, l: .082, h: .062 },
    tour: { x: 1.03, z: -.27, r: .14, h: .34 },
    palmiers: [[-.43, -.32, .19, .5], [.03, -.34, .24, -.7], [-.41, -.13, .15, 2.4]],
    tortue: { x: -1.14, z: .26, r: .072 },
    caillou: [.97, .17],
    trous: [[-.53, .53, 'nid'], [.5, -.15, 'puits'], [1.22, .09, 'arrivee']],
    drapeaux: [[.07, -.25, 'l’oasis'], [-.2, .2, 'l’arche'], [.43, .2, 'le pont'], [.86, -.27, 'la tour'], [1.22, .09, 'l’arrivée']],
    triangle: [[-.82, .21], [-.32, .21], [-.57, -.19]]
  };
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const dseg = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, t = borne(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1); return [Math.hypot(x - ax - ex * t, z - az - ez * t), t, Math.sign(ex * (z - az) - ez * (x - ax))]; };
  /* la courbe de la rivière, adoucie, et les distances */
  const adoucir = (P, n = 6) => { const L = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = (j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); L.push([f(0), f(1)]); } } L.push(P[P.length - 1]); return L; };
  const RIV = D.coursEau = adoucir(D.riviere), CHEM = D.chemins.map((c) => adoucir(c));
  const ligne = (L, x, z) => { let d = 9; for (let i = 1; i < L.length; i++) { const q = dseg(x, z, L[i - 1][0], L[i - 1][1], L[i][0], L[i][1])[0]; if (q < d) d = q; } return d; };
  BI.versRiviere = (x, z) => ligne(RIV, x, z);
  BI.versChemin = (x, z) => { let d = 9; for (const c of CHEM) d = Math.min(d, ligne(c, x, z)); for (const [a, b, ray] of D.clairieres) d = Math.min(d, Math.hypot(x - a, (z - b) * 1.4) - ray * .8); return d; };
  /* les quatre contrées : poids du sable doré, de la terre rose, de la prairie, de la neige */
  BI.contree = (x, z) => {
    const houle = .07 * Math.sin(z * 11 + x * 3) + .035 * Math.sin(z * 27 - x * 7), g = lisse(-.5, -.68, x + houle), n = lisse(.76, .9, x + houle * 1.2), bas = lisse(-.04, .1, z + .05 * Math.sin(x * 13));
    return [g * (1 - bas), g * bas, (1 - g) * (1 - n), n];
  };
  /* comment on y roule : sable lent, terre franche, herbe douce, neige glacée ; les chemins filent */
  BI.frein = (x, z) => { const [s, r, h, n] = BI.contree(x, z), k = s * 1.5 + r * 1.15 + h + n * .34; return k + (.75 - k) * lisse(.03, -.01, BI.versChemin(x, z)) * (1 - n); };
  function forme(x, z, nu) {
    let y = 0;
    for (const [a, b, c, d, H, w] of D.dunes) { const [q, t, cote] = dseg(x, z, a, b, c, d); const l = w * (cote > 0 ? 1.35 : .72), k = q / l; if (k < 2.2) y = Math.max(y, H * (1 - .35 * Math.abs(t - .45)) * Math.pow(Math.max(0, 1 - k * k / 2.6), 2.4) * (1 - .14 * Math.exp(-q * 60))); }
    let d = 9; for (let i = 1; i < D.vallee.length; i++) d = Math.min(d, dseg(x, z, ...D.vallee[i - 1], ...D.vallee[i])[0]); y -= .028 * Math.exp(-((d / .11) ** 2));
    /* une aire plate pour le triangle, et des rives de houle */
    y += .004 * Math.sin(x * 11 + Math.sin(z * 7)) * Math.sin(z * 13 + x * 3);
    const tx = (x + .57) / .3, tz = (z - .05) / .25, plat = 1 - lisse(.7, 1.2, Math.hypot(tx, tz)); y += (-.012 - y) * plat;
    const o = D.oasis, q = Math.hypot((x - o.x) / o.rx, (z - o.z) / o.rz); if (q < 1.5) y = y * lisse(.95, 1.5, q) - o.fond * (1 - lisse(.15, 1.18, q));
    const dr = ligne(RIV, x, z); if (dr < .12) y = y * lisse(.045, .12, dr) - .022 * (1 - lisse(.015, .065, dr));
    const F = D.falaise; if (z < F.z && x > F.rampe && x <= F.x1) y = Math.max(y, F.h * lisse(F.rampe, F.x0 + .02, x));
    if (nu) return y;
    const p = D.pont; if (x > p.x0 && x < p.x1 && Math.abs(z - p.z) < p.l) y = p.h * lisse(p.x0, p.x0 + .3, x) * (1 - lisse(p.x1 - .3, p.x1, x));
    const t = D.tremplin; if (x > t.x0 && x < t.x1 && Math.abs(z - t.z) < t.l) y = t.h * ((x - t.x0) / (t.x1 - t.x0)) ** 2;
    return y;
  }
  BI.terrain = (x, z) => forme(x, z, true);   /* le sol sans les ouvrages */
  /* la grille au centimètre */
  const NX = 281, NZ = 141, G = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) G[j * NX + i] = forme(-1.4 + i * .01, -.7 + j * .01);
  const h = BI.hauteur = (x, z) => {
    const u = borne((x + 1.4) * 100, 0, NX - 1.001), v = borne((z + .7) * 100, 0, NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i;
    return (G[k] * (1 - a) + G[k + 1] * a) * (1 - b) + (G[k + NX] * (1 - a) + G[k + NX + 1] * a) * b;
  };
  BI.relief = (x, z) => { const e = .007, y = h(x, z); return { h: y, gx: borne((h(x + e, z) - h(x - e, z)) / (2 * e), -.75, .75), gz: borne((h(x, z + e) - h(x, z - e)) / (2 * e), -.75, .75) }; };
  BI.bille = (id, x, z, o = {}) => BI.boule(id, 'bille', x, z, Object.assign({ r: R, m: .6, e: .7, y: h(x, z) }, o));
  BI.caillou = () => BI.boule(90, 'caillou', ...D.caillou, { r: .058, m: 2.1, e: .3, mu: 3.2, y: h(...D.caillou) });
  /* les voies : ce qui emporte une bille et la rend ailleurs */
  const T = D.tour;
  const helice = []; for (let k = 0; k <= 70; k++) { const u = k / 70, a = -Math.PI / 2 - u * Math.PI * 4.5, ray = T.r * (.82 + .36 * u); helice.push([T.x + Math.cos(a) * ray, T.h * .84 * (1 - u) + .022, T.z + Math.sin(a) * ray]); }
  BI.voies = {
    tour: { duree: 4.2, pts: [[T.x - T.r * .8, 0, T.z], [T.x, .02, T.z], [T.x, T.h * .6, T.z], [T.x, T.h * .84, T.z - T.r * .5], ...helice, [.9, .012, -.08], [.8, .004, -.05]], sortie: [.76, -.045, -.62, .12] },
    canal: { duree: 3.4, pts: [[.46, .13, -.56], [.52, .21, -.55], [.66, .25, -.54], [.8, .23, -.53], [.9, .2, -.46], [.72, .19, -.34], [.66, .17, -.18], [.74, .15, .0], [.94, .13, .05], [1.12, .11, .14], [1.2, .08, .28], [1.08, .055, .36], [.94, .03, .37], [.86, .005, .37]], sortie: [.84, .37, -.6, .02] },
    tunnel: { duree: 1.9, pts: [[-.8, 0, -.36], [-.8, -.09, -.46], [-.2, -.12, .1], [.6, -.12, .5], [1.14, -.08, .575], [1.08, .006, .575]], sortie: [1.05, .575, -.9, -.02] }
  };
  BI.pays = () => {
    const S = [], seg = (ax, az, bx, bz, o = {}) => S.push(Object.assign({ ax, az, bx, bz, e: .66 }, o));
    const lx = 1.4, lz = .7;
    seg(-lx, -lz, lx, -lz, { nx: 0, nz: 1, dos: true }); seg(-lx, lz, lx, lz, { nx: 0, nz: -1, dos: true }); seg(-lx, -lz, -lx, lz, { nx: 1, nz: 0, dos: true }); seg(lx, -lz, lx, lz, { nx: -1, nz: 0, dos: true });
    const p = D.pont; for (const s of [-1, 1]) seg(p.x0 + .11, p.z + s * p.l, p.x1 - .11, p.z + s * p.l);
    const t = D.tremplin; for (const s of [-1, 1]) seg(t.x0 + .05, t.z + s * t.l, t.x1, t.z + s * t.l); seg(t.x1 + .003, t.z - t.l, t.x1 + .003, t.z + t.l, { sol: t.h, e: .35 });
    const F = D.falaise; seg(F.x0, F.z + .004, F.x1, F.z + .004, { sol: F.h, e: .5 }); seg(F.x1 + .004, -lz, F.x1 + .004, F.z, { sol: F.h, e: .5 });
    for (let i = 0; i < 3; i++) { const a = F.rampe + (F.x0 - F.rampe) * i / 3, b = F.rampe + (F.x0 - F.rampe) * (i + 1) / 3; seg(a, F.z + .004, b, F.z + .004, { sol: h((a + b) / 2, F.z - .02), e: .4 }); }
    const plots = [];
    for (const s of [-1, 1]) plots.push({ x: D.arche.x + s * D.arche.e * Math.cos(D.arche.a), z: D.arche.z + s * D.arche.e * Math.sin(D.arche.a), r: .036, k: 'arche', h: .2 });
    D.palmiers.forEach(([x, z], i) => plots.push({ x, z, r: .02, k: 'palmier', n: i, h: .2 }));
    plots.push({ x: D.tortue.x, z: D.tortue.z, r: D.tortue.r, k: 'tortue' });
    /* la tour : son pied arrête, sauf par la porte (côté ouest) */
    for (let i = -5; i <= 5; i++) { const a = i * .42; plots.push({ x: T.x + Math.cos(a) * T.r * .78, z: T.z + Math.sin(a) * T.r * .78, r: .034, k: 'tour', h: .4 }); }
    const trous = D.trous.map(([x, z, nom], i) => ({ x, z, r: .05, vmax: 1.35, nom, n: i, h: h(x, z) }));
    trous.push({ x: T.x - T.r * .82, z: T.z, r: .058, voie: 'tour', h: h(T.x - .12, T.z) });
    trous.push({ x: .46, z: -.57, r: .052, voie: 'canal', h: F.h });
    trous.push({ x: -.8, z: -.35, r: .055, voie: 'tunnel', h: h(-.8, -.35) });
    const o = D.oasis;
    return { boules: [], segments: S, plots, trous, eau: { y: -.008, dans: (x, z) => (Math.hypot((x - o.x) / (o.rx * .9), (z - o.z) / (o.rz * .9)) < 1 ? 1 : BI.versRiviere(x, z) < .038 ? 1 : BI.versRiviere(x, z) < .07 ? 2 : 0) }, frein: BI.frein, zones: [], ev: [], t: 0, relief: BI.relief, lx: lx + .01, lz: lz + .01, reste: 0 };
  };
  /* le robot : essaie des pichenettes dans sa tête, garde la meilleure */
  BI.songer = (M, id, but, essais = 72, hasard = Math.random) => {
    let best = null;
    for (let k = 0; k < essais; k++) {
      const C = { boules: M.boules.map((b) => Object.assign({}, b, { lien: null })), segments: M.segments, plots: M.plots, trous: M.trous, eau: M.eau, frein: M.frein, zones: [], ev: [], t: 0, relief: M.relief, lx: M.lx, lz: M.lz, reste: 0 };
      const b = C.boules.find((q) => q.id === id), direct = Math.atan2(but.z - b.z, but.x - b.x);
      const a = k < essais / 2 ? direct + (hasard() - .5) * .7 : hasard() * Math.PI * 2, v = .3 + hasard() * 2.5;
      BI.frapper(C, b, Math.cos(a), Math.sin(a), v);
      let score = 0, mini = 9, t = 0, x = b.x, z = b.z;
      do {
        BI.pas(C, 1 / 30); t += 1 / 30;
        if (b.on) { x = b.x; z = b.z; mini = Math.min(mini, Math.hypot(x - but.x, z - but.z)); }
        for (const e of C.ev) {
          if (but.juger) score += but.juger(e, b);
          if (e.b === b && e.k === 'trou') { if (e.t.voie) { [x, z] = BI.voies[e.t.voie].sortie; if (e.t.voie === but.voie) mini = 0; } else if (e.t.nom !== but.nom) score -= 3; }
          if (e.b === b && e.k === 'plouf') { score -= 1; x = b.rx || x; z = b.rz || z; }
        }
        C.ev.length = 0;
      } while (BI.bouge(C) && t < 4);
      score -= Math.hypot(x - but.x, z - but.z) + mini * (but.passer ? 6 : 1.5);
      if (but.passer && mini < but.passer) score += 4;
      if (!best || score > best.score) best = { score, ax: Math.cos(a), az: Math.sin(a), v };
    }
    return best;
  };
  if (typeof module !== 'undefined') module.exports = BI;
})(typeof window !== 'undefined' ? window : globalThis);

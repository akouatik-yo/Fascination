/* Badaboum & Fils · les extravagances (sans DOM) : le maire, le canard, la roue et le stade, la rue. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {}, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
/* mission 14 : statue creuse de 35 m, tournée vers la droite, un pied devant l'autre */
BF.structures.maire = {
  nom: 'Monsieur le Maire se montre',
  batir() {
    const S = BF.chantier('Monsieur le Maire'), g = 'maire'; S.groupes = { maire: { dort: true } }; S.trame = { maire: true }; S.accroches = [];
    const el = (id, genre, x, y, l, h, p, o) => S.el(Object.assign({ id, groupe: g, genre, x, y, z: 0, l, h, p, matiere: 'beton', plein: .32, etage: 0, travee: 0, porteur: true, part: id }, o || {})), no = (a, b, x, y, l, p, z, n) => S.no(a, b, x, y, z || 0, n || Y, n ? Y : X, l, p, 5, { da: .5 });
    for (const [c, x, z] of [['ar', -2, -1.7], ['av', 2.6, 1.7]]) { const o = { z, matiere: 'beton' }; el('pied-' + c, 'statue', x + .9, .7, 4.4, 1.38, 2.6, Object.assign({ classe: 'L', plein: 1 }, o)); S.no('sol', 'pied-' + c, x + .9, 0, z, Y, X, 4, 2.4, 4); el('chev-' + c, 'statue', x, 2.1, 1.7, 1.38, 1.7, Object.assign({ classe: 'L', plein: .8 }, o)); no('pied-' + c, 'chev-' + c, x, 1.4, 1.6, 1.6, z); el('tib-' + c, 'statue', x, 6.8, 2.1, 7.98, 2.1, Object.assign({ classe: 'M' }, o)); no('chev-' + c, 'tib-' + c, x, 2.8, 1.6, 1.6, z); el('cuis-' + c, 'statue', x * .85, 14, 2.6, 6.38, 2.6, o); no('tib-' + c, 'cuis-' + c, x * .92, 10.8, 1.9, 1.9, z); no('cuis-' + c, 'bassin', x * .7, 17.2, 2.4, 2.4, z);
      for (const [id, e, y, k] of [['cheville-' + c, 'chev-' + c, 2.1, 'L'], ['T-' + c, 'tib-' + c, 6.5, 'M']]) S.accroches.push({ id, element: e, elements: [e], x, y, z: z + 1.4, etage: 0, travee: x, genre: 'statue', classe: k, groupe: g }); }
    el('bassin', 'statue', .2, 18.7, 6.6, 2.98, 6); el('ventre', 'statue', 1, 23.2, 7.8, 5.98, 7, { plein: .22 }); no('bassin', 'ventre', .4, 20.2, 6, 5.6); el('torse', 'statue', .3, 28.2, 6.2, 3.98, 7); no('ventre', 'torse', .4, 26.2, 5.8, 6);
    S.el({ id: 'minis', groupe: g, genre: 'contenu', contenu: 'maires', x: 2, y: 23, z: 0, l: 5, h: 4.6, p: 5, matiere: 'bois', plein: .95, etage: 0, travee: 0, porteur: false, rayon: 3 }); S.no('ventre', 'minis', 1.6, 20.7, 0, Y, X, 4, 4, 2);
    el('trappe', 'trappe', 5.02, 22.6, .2, 2.4, 2.4, { classe: 'S', plein: 1 }); S.no('ventre', 'trappe', 4.92, 22.6, 0, X, Z, 2, 2, .3); el('cou', 'statue', .3, 30.8, 1.8, 1.18, 1.8, { classe: 'S', plein: .8 }); no('torse', 'cou', .3, 30.2, 1.6, 1.6); el('tete', 'statue', .7, 33.4, 4.2, 3.98, 4.2, { plein: .2 }); no('cou', 'tete', .4, 31.4, 1.6, 1.6);
    el('bras-d', 'statue', 3.2, 28.4, 6.4, 1.4, 1.4, { z: 4.3, rz: .25 }); no('torse', 'bras-d', .9, 28.2, 2, 1.2, 3.55, Z); el('bras-g', 'statue', -.6, 25.6, 1.5, 7, 1.5, { z: -4.35 }); no('torse', 'bras-g', -.4, 28.4, 1.4, 1.2, -3.55, [0, 0, -1]);
    S.accroches.push({ id: 'trappe', nom: 'trappe du ventre', element: 'trappe', elements: ['trappe'], x: 5, y: 22.6, z: 1.3, etage: 0, travee: 1, genre: 'trappe', classe: 'S', groupe: g }, { id: 'cou', element: 'cou', elements: ['cou'], x: .3, y: 30.8, z: 1.1, etage: 0, travee: 0, genre: 'statue', classe: 'S', groupe: g });
    S.regles = [{ type: 'vidange', groupe: g, trappe: 'trappe', contenu: ['minis'], quoi: 'maires', sens: 1, duree: 2.6, x: 5.2, y: 22, z: 0 }, { type: 'maire', haut: ['bassin', 'ventre', 'torse', 'cuis-av', 'cuis-ar'] }, { type: 'nuque' }];
    return S.fin();
  }
};
/* poser une structure déjà bâtie ailleurs : décalage, sol de remplacement, préfixe et groupe */
const BR = BF.briques = BF.briques || {};
BR.placer = function (S, T, o) { const f = (id) => id === 'sol' ? (o.sol || 'sol') : (o.pre || '') + id, dx = o.dx || 0, dy = o.dy || 0; S.regles = S.regles || []; S.fixes = S.fixes || []; S.filins = S.filins || [];
  for (const e of T.elements) { const c = Object.assign({}, e, { id: f(e.id), x: e.x + dx, y: e.y + dy, groupe: o.g || e.groupe }); if (e.arc) c.arc = Object.assign({}, e.arc, { cx: (e.arc.cx || 0) + dx }); if (o.el) Object.assign(c, o.el(c)); S.elements.push(c); }
  for (const n of T.noeuds) S.noeuds.push(Object.assign({}, n, { a: f(n.a), b: f(n.b), x: n.x + dx, y: n.y + dy }));
  for (const a of T.accroches) if (!o.sauf || !o.sauf(a)) S.accroches.push(Object.assign({}, a, { id: (o.nom || '') + a.id, element: a.element && f(a.element), elements: a.elements.map(f), x: a.x + dx, y: a.y + dy, groupe: o.g || a.groupe }));
  for (const q of T.filins || []) S.filins.push(Object.assign({}, q, { id: (o.pre || '') + q.id, a: f(q.a), b: f(q.b), ax: q.ax + dx, bx: q.bx + dx, ay: q.ay + dy, by: q.by + dy })); return S; };
/* mission 13 : casino de six niveaux, canard de vingt-deux mètres posé dessus, bassin à droite. La terre est à 3 m, l'eau à 2,6 m */
BF.structures.canard = {
  nom: 'Le canard part',
  batir() {
    const S = BF.chantier('Le canard part'), T = BF.structures.immeuble.batir({ etages: 6, tx: 6, tz: 2, noyau: null, enseigne: false }), h = 3, yt = 21; S.groupes = { casino: {}, canard: {} }; S.duree = 22; S.trame = Object.assign({ canard: true, base: h }, T.trame); S.axes = T.axes;
    S.fixes = [{ id: 'terre', genre: 'terre', x: -30.5, z: 0, l: 99, h, p: 46 }, { id: 'quai', genre: 'terre', x: 96, z: 0, l: 60, h, p: 46 }, { id: 'esc', genre: 'escalier', x: -18.4, y: h + 10.5, z: 0, l: 4.6, h: 21, p: 9, matiere: 'beton' }]; S.eau = [{ x0: 19, x1: 66, y: 2.6 }];
    BR.placer(S, T, { g: 'casino', dy: h, sol: 'terre' }); const toit = T.elements.filter((e) => e.genre === 'dalle' && e.etage === 5).map((e) => e.id);
    S.nomToit = true; S.accroches.push({ id: 'toit', nom: 'le toit', element: toit[0], elements: toit, x: 0, y: yt + .3, z: 4.6, etage: 6, travee: 2, genre: 'toit', classe: 'S', groupe: 'casino' }, { id: 'esc-canard', nom: 'entre la cage et le canard', element: null, elements: [], x: -13.5, y: yt + 2, z: 0, etage: 6, travee: -1, genre: 'sol', classe: null });
    const el = (id, x, y, l, hh, p, poids, part) => S.el({ id, groupe: 'canard', genre: 'canard', x, y, z: 0, l, h: hh, p, matiere: 'bois', poids, etage: 7, travee: 0, porteur: false, insecable: true, flotte: true, part }), q = { capM: 6e7, capN: 6e7, capT: 6e7, capV: 6e7, da: 9, dl: 9 };
    el('canard', -1, yt + 4.6, 16, 9, 9.4, 26000, 'corps'); el('canard-queue', -10.2, yt + 7, 2.6, 4, 6, 2000, 'queue'); el('canard-tete', 5, yt + 13.4, 8, 8.4, 7.6, 8000, 'tete'); el('canard-bec', 10.8, yt + 12.4, 3.6, 2, 4.6, 1500, 'bec');
    S.no('canard-queue', 'canard', -9, yt + 6.4, 0, X, Z, 5, 3, 1, q); S.no('canard', 'canard-tete', 4, yt + 9.2, 0, Y, X, 6, 6, 1, q); S.no('canard-tete', 'canard-bec', 9, yt + 12.4, 0, X, Z, 4, 1.8, 1, q);
    S.regles = [{ type: 'eau', x0: 19, x1: 66, y: 2.6 }, { type: 'canard', toit, x0: 19, x1: 66, y: yt + 4.6, esc: -16 }];
    return S.fin();
  }
};
/* mission 15 : une roue de cinquante mètres sur une butte de 3 m, un stade à toit suspendu soixante mètres plus loin */
BF.structures.roue = {
  nom: 'La roue libre',
  batir() {
    const S = BF.chantier('La roue libre'), hb = 3, R = 25, yc = 31, N = 24, xs = 102, ax = 40, bz = 24, xr = 30.5; S.groupes = { roue: { dort: true }, 'appui-g': { dort: true }, 'appui-d': { dort: true }, stade: { dort: true } }; S.duree = 26; S.suspens = 0; S.filins = []; S.accroches = []; S.trame = { roue: true, r: R, yc, butte: hb, stade: { x: xs, a: ax, b: bz } };
    const pl = Math.atan2(hb, 28.5), pg = Math.atan2(hb, 18), pente = (id, x0, x1, a, s) => ({ id, genre: 'pente', x: (x0 + x1) / 2 - s * Math.sin(a) * 2, y: hb / 2 - Math.cos(a) * 2, z: 0, l: Math.hypot(x1 - x0, hb) + .2, h: 4, p: 34, rz: -s * a, matiere: 'pierre' });
    S.fixes = [{ id: 'butte', genre: 'terre', x: 0, z: 0, l: 4, h: hb, p: 34 }, pente('pente-d', 2, xr, pl, 1), pente('pente-g', -20, -2, pg, -1)];
    const el = (id, genre, x, y, z, l, h, p, o) => S.el(Object.assign({ id, groupe: 'roue', genre, x, y, z, l, h, p, matiere: 'acier', plein: .12, etage: 0, travee: 0, porteur: true }, o || {}));
    el('moyeu', 'moyeu', 0, yc, 0, 2.6, 2.6, 5.8, { classe: 'S', plein: .4, forme: 'cylindre', rayon: 1.3 });
    for (let k = 0; k < N; k++) { const a = k * 2 * Math.PI / N, r = R - .35; el('jante' + k, 'anneau', Math.cos(a) * r, yc + Math.sin(a) * r, 0, 2 * R * Math.tan(Math.PI / N) * .985, .7, 2.4, { rz: a - Math.PI / 2, treillis: true, travee: k }); }
    for (let k = 0; k < N; k++) { const b = (k + .5) * 2 * Math.PI / N, r = R - .35, n = [-Math.sin(b), Math.cos(b), 0]; S.no('jante' + k, 'jante' + (k + 1) % N, Math.cos(b) * r, yc + Math.sin(b) * r, 0, n, Z, 2.4, .7, 3); }
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, c = Math.cos(a), q = Math.sin(a); el('rayon' + k, 'rayon', c * 12.8, yc + q * 12.8, 0, 22.8, .34, .34, { rz: a, plein: .5, travee: k }); S.no('moyeu', 'rayon' + k, c * 1.4, yc + q * 1.4, 0, [c, q, 0], Z, 1, 1, 3); S.no('rayon' + k, 'jante' + 2 * k, c * 24.25, yc + q * 24.25, 0, [c, q, 0], Z, 1, 1, 3); }
    for (let k = 0; k < N; k++) { const a = (k + .5) * 2 * Math.PI / N; el('nacelle' + k, 'nacelle', Math.cos(a) * 21.8, yc + Math.sin(a) * 21.8 - 1.2, 0, 2, 2, 1.9, { plein: .05, porteur: false, travee: k, couleur: [[.86, .3, .25], [.95, .76, .25], [.3, .6, .62]][k % 3] }); }
    for (const [c, s] of [['g', -1], ['d', 1]]) { const g = 'appui-' + c, L = [], xp = s * 11, dx = -xp + s * .9, dy = yc - 1.2 - hb + 1.4, l = Math.hypot(dx, dy), lz = Math.atan2(dy, dx) - Math.PI / 2; for (const [q, z] of [['a', 3.7], ['r', -3.7]]) { const id = `A-${c}-${q}`, pied = Math.abs(xp) > 2 ? 'pente-' + c : 'butte'; L.push(id); const y0 = hb - Math.tan(s > 0 ? pl : pg) * 9; el(id, 'appui', xp + dx / 2, (y0 + yc) / 2, z, .95, Math.hypot(dx, yc - y0) - .2, .95, { groupe: g, classe: 'M', rz: Math.atan2(yc - y0, dx) - Math.PI / 2, treillis: true, plein: .2 }); S.no(pied, id, xp, y0, z, Y, X, 1, 1, 6); S.no(id, 'moyeu', s * .6, yc - .6, z * .8, [0, 0, -Math.sign(z)], Y, 1.2, 1.2, 6); }
      S.accroches.push({ id: 'A-' + c, nom: c === 'g' ? 'appui gauche' : 'appui droit', element: L[0], elements: L, x: xp + dx * .25, y: hb + 5, z: 4.4, etage: 0, travee: s, genre: 'appui', classe: 'M', groupe: g }); }
    S.accroches.push({ id: 'moyeu', nom: 'le moyeu', element: 'moyeu', elements: ['moyeu'], x: 0, y: yc, z: 3.2, etage: 1, travee: 0, genre: 'moyeu', classe: 'S', groupe: 'roue' }, { id: 'A-g-roue', nom: 'entre l’appui gauche et la roue', element: null, elements: [], x: -5, y: 21, z: 2.4, etage: 1, travee: -1, genre: 'sol', classe: null }, { id: 'sol+3', nom: 'la pente', element: null, elements: [], x: 4, y: hb + .1, z: 2, etage: 0, travee: 1, genre: 'sol', classe: null });
    /* le stade : seize portiques en ovale, un toit en pétales tenu par des haubans, et un anneau de câble au milieu */
    const M = 16, O = (k) => { const a = k * 2 * Math.PI / M; return [Math.cos(a), Math.sin(a)]; }, st = (id, genre, x, y, z, l, h, p, o) => el(id, genre, x, y, z, l, h, p, Object.assign({ groupe: 'stade' }, o));
    const inn = (k) => { const [c, q] = O((k + M) % M); return [xs + (ax - 15) * c, (bz - 11) * q]; }, out = (k) => { const [c, q] = O((k + M) % M); return [xs + ax * c, bz * q]; };
    for (let k = 0; k < M; k++) { const [ox, oz] = out(k), [ix, iz] = inn(k), l = Math.hypot(ox - ix, oz - iz), dx = (ox - ix) / l, dz = (oz - iz) / l, ry = Math.atan2(-dz, dx), t = [-dz, 0, dx], at = (u) => [ix + (ox - ix) * u, iz + (oz - iz) * u], larg = (u) => { const w = (j) => { const a = inn(j), b = out(j); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }, p = w(k - 1), q = w(k + 1); return Math.hypot(p[0] - q[0], p[1] - q[1]) / 2 * .93; };
      st('socle' + k, 'portique', ox, 2.7, oz, 1.3, 5.38, 1.3, { ry, matiere: 'beton', plein: .6, travee: k, part: 'socle' }); S.no('sol', 'socle' + k, ox, 0, oz, Y, X, 1.3, 1.3, 5); st('port' + k, 'portique', ox, 12.2, oz, 1.1, 13.58, 1.1, { ry, treillis: true, plein: .2, travee: k, part: 'mat' }); S.no('socle' + k, 'port' + k, ox, 5.4, oz, Y, X, 1.1, 1.1, 4);
      const e1 = at(.24), e2 = at(.72), j = at(.48), b = at(.96), n = [-dx, 0, -dz]; st('toitb' + k, 'toit', e2[0], 13.2, e2[1], l * .47, .4, larg(.55), { ry, plein: .1, travee: k, porteur: false }); st('toita' + k, 'toit', e1[0], 13.2, e1[1], l * .47, .4, larg(.08), { ry, plein: .1, travee: k, porteur: false }); S.no('port' + k, 'toitb' + k, b[0], 13.2, b[1], n, t, 1.1, .4, 2); S.no('toitb' + k, 'toita' + k, j[0], 13.2, j[1], n, t, 5, .4, 1);
      const a0 = at(.02), m0 = at(.55); S.filins.push({ id: 'hb' + k, a: 'port' + k, b: 'toitb' + k, ax: ox, ay: 18.8, az: oz, bx: m0[0], by: 13.4, bz: m0[1], cap: 6e6, genre: 'suspente' }, { id: 'ha' + k, a: 'port' + k, b: 'toita' + k, ax: ox, ay: 18.8, az: oz, bx: a0[0], by: 13.4, bz: a0[1], cap: 6e6, genre: 'suspente' }); const a1 = (() => { const p = inn(k + 1), q = out(k + 1); return [p[0] + (q[0] - p[0]) * .02, p[1] + (q[1] - p[1]) * .02]; })(); S.filins.push({ id: 'an' + k, a: 'toita' + k, b: 'toita' + (k + 1) % M, ax: a0[0], ay: 13.4, az: a0[1], bx: a1[0], by: 13.4, bz: a1[1], cap: 6e6, genre: 'cable' });
      if (k !== 8) for (const [u, h, w] of [[.62, 2.2, .3], [.86, 5, .22]]) { const p = at(u); st(`gradin${h > 3 ? 'h' : 'b'}${k}`, 'gradin', p[0], h / 2, p[1], l * w * .95, h - .02, larg(u) * .98, { ry, matiere: 'beton', plein: .45, travee: k }); S.no('sol', `gradin${h > 3 ? 'h' : 'b'}${k}`, p[0], 0, p[1], Y, t, larg(u) * .8, l * w * .8, 3); } }
    S.regles = [{ type: 'roule', r: R, y: yc, hb, xd: [2, xr], xg: [-20, -2], touche: xs - ax - 22.4, arret: 33.5, fin: 74, n: N, voisin: -14.6 }, { type: 'couronne', groupe: 'stade', n: M, premier: 8, pas: .3, y: 5.4 }];
    return S.fin();
  }
};
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

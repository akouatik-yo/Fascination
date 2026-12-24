/* Badaboum & Fils · les extravagances (sans DOM) : le maire, le canard, la roue et le stade, la rue. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {}, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
/* mission 14 : statue creuse de 35 m, tournée vers la droite, un pied devant l'autre */
BF.structures.maire = {
  nom: 'Monsieur le Maire se montre',
  batir() {
    const S = BF.chantier('Monsieur le Maire'), g = 'maire'; S.groupes = { maire: {} }; S.trame = { maire: true }; S.accroches = [];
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
    const S = BF.chantier('Le canard part'), T = BF.structures.immeuble.batir({ etages: 6, tx: 6, tz: 2, noyau: null, enseigne: false }), h = 3, yt = 21; S.groupes = { casino: {}, canard: {} }; S.trame = Object.assign({ canard: true, base: h }, T.trame); S.axes = T.axes;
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
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

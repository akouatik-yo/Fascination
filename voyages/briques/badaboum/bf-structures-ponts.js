/* Badaboum & Fils · ponts et grues (sans DOM) : viaduc, grue à tour, pont suspendu, pont à travées et grue géante. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {}, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const BR = BF.briques = BF.briques || {};
/* une arche de pierre entre x0 et x1, naissance à y0 : voussoirs, tympans, tablier ; la clé est au milieu */
BR.arche = function (S, o) {
  const { g, id, x0, x1, y0, p } = o, xc = (x0 + x1) / 2, r = (x1 - x0) / 2, n = 7, e = 1, el = [];
  for (let k = 0; k < n; k++) { const a = Math.PI - (k + .5) * Math.PI / n, R = r + e / 2 - .02; S.el({ id: `${id}v${k}`, groupe: g, genre: 'arche', x: xc + Math.cos(a) * R, y: y0 + Math.sin(a) * R, z: 0, l: 2 * r * Math.tan(Math.PI / n / 2) * 1.03, h: e, p, rz: a - Math.PI / 2, matiere: 'pierre', etage: 0, travee: k, porteur: true, classe: k === 3 ? 'S' : 'L', cle: k === 3, forme: 'claveau', part: k }); el.push(`${id}v${k}`); }
  for (let k = 0; k + 1 < n; k++) { const a = Math.PI - (k + 1) * Math.PI / n; S.no(`${id}v${k}`, `${id}v${k + 1}`, xc + Math.cos(a) * (r + e / 2), y0 + Math.sin(a) * (r + e / 2), 0, [Math.sin(a), -Math.cos(a), 0], Z, p, e, 2); }
  const yt = y0 + r + e + .05; for (const s of [-1, 1]) { const l = r - 1.55, hh = 2.6; S.el({ id: `${id}t${s < 0 ? 'g' : 'd'}`, groupe: g, genre: 'tympan', x: xc + s * (r - l / 2 + .9), y: yt - hh / 2, z: 0, l, h: hh, p: p - .3, matiere: 'pierre', etage: 1, travee: s, porteur: false }); S.no(`${id}v${s < 0 ? 1 : 5}`, `${id}t${s < 0 ? 'g' : 'd'}`, xc + s * r * .85, yt - hh, 0, Y, X, 1.6, p, 1);
    S.el({ id: `${id}d${s < 0 ? 'g' : 'd'}`, groupe: g, genre: 'tablier', x: xc + s * (r + 1) / 2, y: yt + .42, z: 0, l: r + 1 - .02, h: .8, p: p + .8, matiere: 'pierre', etage: 2, travee: s, porteur: true }); S.no(`${id}t${s < 0 ? 'g' : 'd'}`, `${id}d${s < 0 ? 'g' : 'd'}`, xc + s * (r - .6), yt, 0, Y, X, 2.4, p, 1); }
  S.no(`${id}dg`, `${id}dd`, xc, yt + .42, 0, X, Z, p, .8, 1); S.no(`${id}v3`, `${id}dg`, xc - .4, yt, 0, Y, X, .8, p, 1); S.no(`${id}v3`, `${id}dd`, xc + .4, yt, 0, Y, X, .8, p, 1);
  return { cle: `${id}v3`, el, y: yt };
};
/* mission 9 : huit arches de 12 m */
BF.structures.viaduc = {
  nom: 'Le viaduc aux chèvres',
  batir() {
    const S = BF.chantier('Le viaduc aux chèvres'), L = 12, n = 8, x0 = -n * L / 2, y0 = 12, p = 4.4, lp = (k) => k === 5 ? 3.6 : 2; S.groupes = {}; const arches = [], piles = []; S.trame = { viaduc: true, arches: n, portee: L, y0 };
    for (let k = 1; k < n; k++) { const g = 'P' + k, x = x0 + k * L, l = lp(k), el = []; S.groupes[g] = { dort: true, ferme: true }; for (let e = 0; e < 3; e++) { const id = `p${k}-${e}`; S.el({ id, groupe: g, genre: 'pile', x, y: 2 + e * 4, z: 0, l: l + (2 - e) * .15, h: 3.98, p: p + .3, matiere: 'pierre', etage: e, travee: k, porteur: true, classe: 'L', forte: k === 5 }); el.push(id); S.no(e ? `p${k}-${e - 1}` : 'sol', id, x, e * 4, 0, Y, X, l, p, 2); } piles.push({ g, x, elements: el, forte: k === 5 }); S.accroches.push({ id: g, element: el[0], elements: el, x, y: 3, z: p / 2 + .3, etage: 0, travee: k, genre: 'pile', classe: 'L', groupe: g }); }
    S.fixes = [{ id: 'culee-g', genre: 'culee', x: x0 - 3, z: 0, l: 6, h: 18.6, p: p + 1 }, { id: 'culee-d', genre: 'culee', x: -x0 + 3, z: 0, l: 6, h: 18.6, p: p + 1 }];
    for (let k = 1; k <= n; k++) { const g = 'A' + k, a = k === 1 ? x0 : x0 + (k - 1) * L + lp(k - 1) / 2, b = k === n ? -x0 : x0 + k * L - lp(k) / 2; S.groupes[g] = { dort: true, ferme: true }; const A = BR.arche(S, { g, id: `a${k}`, x0: a, x1: b, y0: y0 - (b - a) / 2 + 5, p }); S.no(k === 1 ? 'culee-g' : `p${k - 1}-2`, `a${k}v0`, a, y0 + .4, 0, X, Z, p, 1, 2); S.no(k === n ? 'culee-d' : `p${k}-2`, `a${k}v6`, b, y0 + .4, 0, X, Z, p, 1, 2); arches.push({ g, x: (a + b) / 2, y: 17, cle: A.cle }); S.accroches.push({ id: 'c' + k, nom: "clé d'arche", element: A.cle, elements: [A.cle], x: (a + b) / 2, y: 16.2, z: p / 2 + .3, etage: 1, travee: k, genre: 'cle', classe: 'S', groupe: g }); }
    S.regles = [{ type: 'voutes', arches, piles, pas: .6, elan: 3 }];
    return S.fin();
  }
};
/* mission 11 : grue à tour. Le mât plie au genou (26 m) quand le contrepoids s'en va */
BF.structures.grue = {
  nom: 'Les clés',
  batir() {
    const S = BF.chantier('Les clés'), g = 'grue', n = 10, he = 4; S.groupes = { grue: {}, conteneur: { dort: true }, theieres: { dort: true }, pile: { dort: true } }; S.trame = { grue: true };
    const el = (o) => S.el(Object.assign({ groupe: g, matiere: 'acier', porteur: true, etage: 0, travee: 0, z: 0, insecable: false }, o));
    for (const [c, s] of [['g', -1], ['d', 1]]) { el({ id: 'pied-' + c, genre: 'mat', part: 'pied', x: s * .8, y: he / 2, l: .5, h: he - .02, p: 1.9, poids: 700, classe: 'M' }); S.no('sol', 'pied-' + c, s * .8, 0, 0, Y, X, .5, 1.9, 1, { capM: 6e5, capN: 4e6, capT: 1.5e6, capV: 1e6 }); S.accroches.push({ id: 'mat-' + c, nom: 'jambe du mât', element: 'pied-' + c, elements: ['pied-' + c], x: s * .8, y: 1.6, z: 1.1, etage: 0, travee: s, genre: 'mat', classe: 'M', sens: s, groupe: g }); }
    for (let k = 1; k < n; k++) { el({ id: 'mat' + k, genre: 'mat', x: 0, y: (k + .5) * he, l: 2, h: he - .02, p: 2, poids: 1500, etage: k, classe: 'M' }); if (k === 1) for (const [c, s] of [['g', -1], ['d', 1]]) S.no('pied-' + c, 'mat1', s * .8, he, 0, Y, X, .5, 1.9, 1, { capM: 6e5, capN: 4e6, capT: 1.5e6, capV: 1e6 }); else S.no('mat' + (k - 1), 'mat' + k, 0, k * he, 0, Y, X, 2, 2, 1, { capM: k === 6 || k === 7 ? 1.5e6 : 2.6e6, capN: 6e6, capT: 4e6, capV: 2e6, da: 1.2 }); }
    const y = n * he + 1; el({ id: 'tourelle', genre: 'mat', part: 'tourelle', x: 0, y, l: 2.4, h: 1.96, p: 2.4, poids: 2500, etage: n }); S.no('mat9', 'tourelle', 0, n * he, 0, Y, X, 2, 2, 1, { capM: 3e6, capN: 6e6, capT: 4e6, capV: 2e6, da: 1.2 });
    el({ id: 'cabine', genre: 'cabine', x: 1.9, y: y - 1.9, z: 1.3, l: 1.6, h: 2, p: 1.4, poids: 600 }); S.no('tourelle', 'cabine', 1.2, y - .8, 1, X, Z, 1.4, 1, .4);
    el({ id: 'pointe', genre: 'mat', part: 'pointe', x: 0, y: y + 3.4, l: .9, h: 4.8, p: .9, poids: 700, etage: n + 1 }); S.no('tourelle', 'pointe', 0, y + 1, 0, Y, X, .9, .9, 1, { capM: 1.5e6, capN: 3e6, capT: 3e6, capV: 1e6 });
    const jib = [], q = { capM: 3e6, capN: 4e6, capT: 4e6, capV: 1.5e6, da: .5 }; for (let k = 0; k < 7; k++) { const id = 'fleche' + k; el({ id, genre: 'fleche', x: 1.2 + (k + .5) * 4.8, y, l: 4.78, h: 1.2, p: 1.2, poids: 1080, travee: k, insecable: k === 6 }); jib.push(id); S.no(k ? 'fleche' + (k - 1) : 'tourelle', id, 1.2 + k * 4.8, y, 0, X, Z, 1.2, 1.2, 1, q); }
    for (let k = 0; k < 3; k++) { const id = 'contre' + k; el({ id, genre: 'fleche', part: 'contre', x: -1.2 - (k + .5) * 3.6, y, l: 3.58, h: .9, p: 1.4, poids: 700, travee: -k - 1 }); S.no(id, k ? 'contre' + (k - 1) : 'tourelle', -1.2 - k * 3.6, y, 0, X, Z, 1.4, .9, 1, q); }
    el({ id: 'tirant', genre: 'tirant', x: -10.4, y: y - .85, l: .5, h: .75, p: 1.5, poids: 300, classe: 'S' }); S.no('tirant', 'contre2', -10.4, y - .47, 0, Y, X, .5, 1.4, 1, { capM: 6e5, capN: 2e6, capT: 5e5, capV: 5e5 }); el({ id: 'poids', genre: 'contrepoids', x: -10.4, y: y - 2.5, l: 2, h: 2.5, p: 2, matiere: 'beton', poids: 11500, insecable: true }); S.no('poids', 'tirant', -10.4, y - 1.24, 0, Y, X, .5, 1.4, 1, { capM: 6e5, capN: 2e6, capT: 5e5, capV: 5e5 });
    const by = y + 5.6; S.filins = [['h1', 'fleche2', 13], ['h2', 'fleche5', 27.5], ['h3', 'contre2', -9.5]].map(([id, b, x]) => ({ id, a: 'pointe', b, ax: 0, ay: by, az: 0, bx: x, by: y + .6, bz: 0, cap: 6e5, genre: 'hauban' }));
    /* les conteneurs : les clés à 30 m sur une pile de deux, les théières à 23 m */
    const boite = (id, gr, x, yy, poids, extra) => S.el(Object.assign({ id, groupe: gr, genre: 'conteneur', x, y: yy, z: 0, l: 5, h: 2.6, p: 2.5, matiere: 'acier', poids, etage: 0, travee: 0, porteur: false, insecable: true }, extra || {}));
    boite('sous', 'pile', 33, 1.31, 9000, { couleur: 1 }); boite('cles', 'conteneur', 33, 3.93, 4600, { couleur: 2, part: 'cles' }); boite('theieres', 'theieres', 22.5, 1.31, 6000, { couleur: 3, part: 'theieres' }); S.el({ id: 'porte', groupe: 'conteneur', genre: 'porte', x: 30.42, y: 3.93, z: 0, l: .12, h: 2.4, p: 2.3, matiere: 'acier', poids: 300, etage: 0, travee: 0, porteur: false, insecable: true, classe: 'S' }); S.no('porte', 'cles', 30.49, 3.93, 0, X, Z, 2, 2, 1, { capM: 4e5, capN: 1e6, capT: 3e5, capV: 3e5, dl: .12 });
    const A = (id, nom, e, x, yy, classe, genre) => S.accroches.push({ id, nom, element: e, elements: [e], x, y: yy, z: 1.2, etage: 0, travee: 0, genre: genre || 'mat', classe, groupe: S.elements.find((z) => z.id === e).groupe });
    A('tirant', 'attache du contrepoids', 'tirant', -10.4, y - .8, 'S', 'tirant'); A('fleche-bout', 'bout de la flèche', 'fleche6', 33, y, 'S', 'fleche'); A('porte', 'porte du conteneur', 'porte', 30.4, 3.9, 'S', 'porte'); A('mat-h12', 'mât', 'mat3', 0, 14, 'M'); A('mat-h30', 'mât', 'mat7', 0, 30, 'M');
    S.regles = [{ type: 'bec', groupe: g, tirant: 'tirant', porteur: 'contre2', genou: 'mat6', y: 26, bout: 'fleche-bout', nez: 'fleche6', gele: 'mat7' }, { type: 'entaille', groupe: g, elements: ['pied-d'], faut: 1, sens: 1 }, { type: 'entaille', groupe: g, elements: ['pied-g'], faut: 1, sens: -1 }, { type: 'objets', liste: [{ g: 'conteneur', porte: 'porte', x: 30.4 }, { g: 'theieres' }] }];
    return S.fin();
  }
};
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

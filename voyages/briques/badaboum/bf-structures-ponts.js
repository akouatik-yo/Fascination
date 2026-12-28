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
/* mission 10 : pont suspendu. Fond à 0, eau à 4 m, tablier 12 m au-dessus de l'eau */
BF.structures.ponton = {
  nom: 'Le ponton',
  batir() {
    const S = BF.chantier('Le ponton'), ye = 4, yt = 16, ht = 49, bx = 48; S.duree = 24; /* le second pylône peut finir de se coucher après la 18e seconde */ S.trame = { suspendu: true, portee: 90, yt, ye, ht }; S.groupes = { 'pylone-g': {}, 'pylone-d': {}, tablier: {}, cable: {} }; S.filins = []; S.accroches = [];
    S.fixes = [-1, 1].map((s) => ({ id: s < 0 ? 'rive-g' : 'rive-d', genre: 'rive', x: s * (46 + 40), z: 0, l: 80, h: ye, p: 40 })); S.eau = [{ x0: -46, x1: 46, y: ye }];
    for (const [c, s] of [['g', -1], ['d', 1]]) { const g = 'pylone-' + c; for (let k = 0; k < 5; k++) { const id = `pyl-${c}${k}`; S.el({ id, groupe: g, genre: 'pylone', x: s * bx, y: ye + (k + .5) * 9, z: 0, l: 2.6 - k * .12, h: 8.98, p: 9, matiere: 'acier', poids: 16000, etage: k, travee: s, porteur: true, classe: 'M' }); S.no(k ? `pyl-${c}${k - 1}` : 'rive-' + c, id, s * bx, ye + k * 9, 0, Y, X, 2.4, 9, 1, { capM: 1.6e8, capN: 6e7, capT: 5e7, capV: 3e7 }); }
      S.accroches.push({ id: g, nom: 'pied du pylône', element: `pyl-${c}0`, elements: [`pyl-${c}0`], x: s * bx, y: ye + 2, z: 4.8, etage: 0, travee: s, genre: 'pylone', classe: 'M', sens: s, groupe: g });
      S.el({ id: 'ancre-' + c, groupe: 'cable', genre: 'ancre', x: s * 82, y: ye + .9, z: 0, l: 1.8, h: 1.8, p: 2.4, matiere: 'acier', poids: 4000, etage: 0, travee: s, porteur: true, classe: 'S' }); S.no('rive-' + c, 'ancre-' + c, s * 82, ye, 0, Y, X, 1.8, 2.4, 1, { capM: 2e7, capN: 2e7, capT: 1.2e7, capV: 1.2e7 }); S.accroches.push({ id: 'ancre-' + c, nom: "boulons d'ancrage", element: 'ancre-' + c, elements: ['ancre-' + c], x: s * 82, y: ye + 1.6, z: 1.4, etage: 0, travee: s, genre: 'ancre', classe: 'S', sens: s, groupe: 'cable' }); }
    const n = 9, yk = (x) => 21 + (ht - 21) * (x / bx) ** 2, fils = [], tab = [];
    for (let k = 0; k < n; k++) { const x = (k - 4) * 10, id = 'K' + (k + 1); S.el({ id, groupe: 'cable', genre: 'noeud', x, y: yk(x), z: 0, l: .9, h: .9, p: .9, matiere: 'acier', poids: 2600, etage: 1, travee: k, porteur: true, classe: 'M' }); S.accroches.push({ id, nom: 'câble porteur', element: id, elements: [id], x, y: yk(x), z: .8, etage: 1, travee: k, genre: 'cable', classe: 'M', groupe: 'cable' });
      const t = 'tab' + (k + 1); tab.push(t); S.el({ id: t, groupe: 'tablier', genre: 'tablier', x, y: yt, z: 0, l: 9.98, h: 1.5, p: 9, matiere: 'acier', poids: 22000, etage: 0, travee: k, porteur: true, flotte: true, insecable: true, part: k }); if (k) S.no('tab' + k, t, x - 5, yt, 0, X, Z, 9, 1.5, 1, { capM: 6e6, capN: 6e7, capT: 5e7, capV: 3e7, da: 6, dl: 3 });
      S.filins.push({ id: 'S' + (k + 1), a: id, b: t, ax: x, ay: yk(x), az: 0, bx: x, by: yt + .8, bz: 0, cap: 6.4e5, genre: 'suspente' });
      const f = `sus${k + 1}`; S.el({ id: f, groupe: 'cable', genre: 'manchon', x, y: yt + 1.9, z: 0, l: .5, h: .7, p: .5, matiere: 'acier', poids: 250, etage: 0, travee: k, porteur: false, classe: 'S' }); S.no(f, t, x, yt + 1.2, 0, Y, X, .5, .5, 1, { capM: 2e5, capN: 1e6, capT: 3e5, capV: 3e5 }); S.accroches.push({ id: 'S' + (k + 1), nom: 'suspente', element: f, elements: [f], x, y: yt + 2, z: .6, etage: 0, travee: k, genre: 'suspente', classe: 'S', groupe: 'cable' }); }
    const fil = (id, a, b, p, q, cap) => { S.filins.push({ id, a, b, ax: p[0], ay: p[1], az: 0, bx: q[0], by: q[1], bz: 0, cap, genre: 'cable' }); };
    for (let k = 0; k + 1 < n; k++) { const a = (k - 4) * 10, b = a + 10; fil('kk' + k, 'K' + (k + 1), 'K' + (k + 2), [a, yk(a)], [b, yk(b)], 9e6); fils.push('kk' + k); }
    fil('k-g', 'pyl-g4', 'K1', [-bx, ht], [-40, yk(40)], 9e6); fil('k-d', 'pyl-d4', 'K9', [bx, ht], [40, yk(40)], 9e6); fil('hauban-g', 'pyl-g4', 'ancre-g', [-bx, ht], [-82, ye + 1.8], 9e6); fil('hauban-d', 'pyl-d4', 'ancre-d', [bx, ht], [82, ye + 1.8], 9e6);
    S.regles = [{ type: 'eau', x0: -46, x1: 46, y: ye }, { type: 'suspentes', n }, { type: 'suspendu', tablier: tab, y: ye + .4, yt, fils }];
    return S.fin();
  }
};
/* une grue à tour, jamais deux fois la même : { g, x, y0, h, n, fleche, sens (côté de la flèche), larg, sol } */
BR.grue = function (S, o) {
  const { g, x, y0, h, n, sens } = o, he = h / n, L = o.larg || 3, k9 = o.k || 1, el = (e) => S.el(Object.assign({ groupe: g, matiere: 'acier', porteur: true, etage: 0, travee: 0, z: z0 }, e)), q = { capM: 4e7 * k9, capN: 6e7, capT: 5e7, capV: 3e7, da: 1 }, pieds = [], z0 = o.z || 0;
  for (const [c, s] of [['g', -1], ['d', 1]]) { const id = `${g}-pied-${c}`; el({ id, genre: 'mat', part: 'pied', x: x + s * L * .38, y: y0 + he / 2, l: L * .22, h: he - .02, p: L, poids: 4000 * k9, classe: o.classe || 'L' }); S.no(o.sol || 'sol', id, x + s * L * .38, y0, z0, Y, X, L * .2, L, 1, q); pieds.push(id); }
  for (let k = 1; k < n; k++) { const id = `${g}-mat${k}`; el({ id, genre: 'mat', x, y: y0 + (k + .5) * he, l: L, h: he - .02, p: L, poids: 7000 * k9, etage: k }); for (const p of k === 1 ? pieds : [`${g}-mat${k - 1}`]) S.no(p, id, k === 1 ? x + (p.endsWith('g') ? -1 : 1) * L * .38 : x, y0 + k * he, z0, Y, X, L * .4, L, 1, q); }
  const yt = y0 + h + 1.2; el({ id: `${g}-tete`, genre: 'mat', part: 'tourelle', x, y: yt, l: L * 1.2, h: 2.4, p: L * 1.2, poids: 8000 * k9, etage: n }); S.no(`${g}-mat${n - 1}`, `${g}-tete`, x, y0 + h, z0, Y, X, L, L, 1, q); el({ id: `${g}-pointe`, genre: 'mat', part: 'pointe', x, y: yt + 5.2, l: 1.2, h: 8, p: 1.2, poids: 2600, etage: n + 1 }); S.no(`${g}-tete`, `${g}-pointe`, x, yt + 1.2, z0, Y, X, 1.2, 1.2, 1, q);
  const m = Math.round(o.fleche / 7.5), lf = o.fleche / m, F = []; for (let k = 0; k < m; k++) { const id = `${g}-fleche${k}`; el({ id, genre: 'fleche', x: x + sens * (L * .6 + (k + .5) * lf), y: yt, l: lf - .02, h: 1.8, p: 1.8, poids: 2700 * k9, travee: k }); S.no(k ? `${g}-fleche${k - 1}` : `${g}-tete`, id, x + sens * (L * .6 + k * lf), yt, z0, [sens, 0, 0], Z, 1.8, 1.8, 1, q); F.push(id); }
  for (let k = 0; k < 2; k++) { const id = `${g}-contre${k}`, l = (o.contre || 14) / 2; el({ id, genre: 'fleche', part: 'contre', x: x - sens * (L * .6 + (k + .5) * l), y: yt, l: l - .02, h: 1.4, p: 2.2, poids: 2600 * k9, travee: -k - 1 }); S.no(k ? `${g}-contre0` : `${g}-tete`, id, x - sens * (L * .6 + k * l), yt, z0, [-sens, 0, 0], Z, 2.2, 1.4, 1, q); }
  const xc = x - sens * (L * .6 + (o.contre || 14) * .8), lest = 2700 * k9 * m * (o.fleche / 2) / ((o.contre || 14) * .8) * .9; el({ id: `${g}-poids`, genre: 'contrepoids', x: xc, y: yt - 3.3, l: 3, h: 5, p: 3, matiere: 'beton', poids: lest, insecable: true }); S.no(`${g}-poids`, `${g}-contre1`, xc, yt - .75, z0, Y, X, 2.6, 2, 1, q);
  S.filins = S.filins || []; for (const [i, b, bx] of [[0, `${g}-fleche${m - 2}`, x + sens * (L * .6 + (m - 1.4) * lf)], [1, `${g}-contre1`, xc]]) S.filins.push({ id: `${g}-h${i}`, a: `${g}-pointe`, b, ax: x, ay: yt + 9, az: z0, bx, by: yt + .8, bz: z0, cap: 4e6 * k9, genre: 'hauban' });
  return { pieds, F, yt, tete: `${g}-tete` };
};
/* mission 12 : neuf travées de 25 m sur huit piles, et la grue géante */
BF.structures.concerto = {
  nom: 'Concerto pour pont et grue',
  batir() {
    const S = BF.chantier('Concerto'), L = 25, n = 9, x0 = -n * L / 2, ye = 4, yt = 29; S.groupes = { grue: { dort: true, fantome: 1 } }; S.trame = { travees: n, portee: L, yt, ye }; S.passerelle = 26; S.duree = 24; S.suspens = 0; S.filins = [];
    S.fixes = [{ id: 'rive-g', genre: 'rive', x: x0 - 30, z: 0, l: 60, h: ye, p: 40 }, { id: 'rive-d', genre: 'rive', x: -x0 + 30, z: 0, l: 60, h: ye, p: 40 }, { id: 'culee-g', genre: 'culee', x: x0 - 2.2, z: 0, l: 4, h: yt - .6, p: 8 }, { id: 'culee-d', genre: 'culee', x: -x0 + 2.2, z: 0, l: 4, h: yt - .6, p: 8 }]; S.eau = [{ x0: x0, x1: -x0, y: ye }];
    const piles = [], travees = [], q = { capM: 3e7, capN: 3e7, capT: 2e7, capV: 1e7, da: .4 };
    for (let k = 1; k < n; k++) { const g = 'P' + k, x = x0 + k * L; S.groupes[g] = { dort: true, ferme: true, fantome: 1 }; for (let e = 0; e < 3; e++) { const id = `pl${k}-${e}`, hh = (yt - 1.2) / 3; S.el({ id, groupe: g, genre: 'pile', part: 'acier', x, y: (e + .5) * hh, z: 0, l: 1.1, h: hh - .02, p: 4.5, matiere: 'acier', poids: 4200, etage: e, travee: k, porteur: true, classe: 'S' }); S.no(e ? `pl${k}-${e - 1}` : 'sol', id, x, e * hh, 0, Y, X, 1.1, 4.5, 1, q); } piles.push({ g, pied: `pl${k}-0` }); S.accroches.push({ id: g, element: `pl${k}-0`, elements: [`pl${k}-0`], x, y: ye + 1.8, z: 2.6, etage: 0, travee: k, genre: 'pile', classe: 'S', groupe: g, court: true }); }
    for (let k = 1; k <= n; k++) { const g = 'T' + k, x = x0 + (k - .5) * L; S.groupes[g] = { dort: true, ferme: true, fantome: 2 }; for (const [c, s] of [['a', -1], ['b', 1]]) S.el({ id: `tr${k}${c}`, groupe: g, genre: 'tablier', part: 'travee', x: x + s * L / 4, y: yt, z: 0, l: L / 2 - .06, h: 1.8, p: 7, matiere: 'acier', poids: 26000, etage: 1, travee: k, porteur: true, insecable: false }); S.no(`tr${k}a`, `tr${k}b`, x, yt, 0, X, Z, 7, 1.8, 1, q); travees.push({ g, x }); S.no(k === 1 ? 'culee-g' : `pl${k - 1}-2`, `tr${k}a`, x - L / 2 + .3, yt - 1, 0, Y, X, .5, 5, 1, q); S.no(k === n ? 'culee-d' : `pl${k}-2`, `tr${k}b`, x + L / 2 - .3, yt - 1, 0, Y, X, .5, 5, 1, q);
      S.accroches.push({ id: 'T' + k, nom: 'tablier', element: `tr${k}a`, elements: [`tr${k}a`, `tr${k}b`], x, y: yt + 1.4, z: 2, etage: 1, travee: k - .5, genre: 'tablier', classe: 'M', groupe: g }); }
    const Gr = BR.grue(S, { g: 'grue', x: -x0 + 12, y0: ye, h: 54, n: 6, fleche: 38, contre: 14, sens: 1, larg: 4.4, sol: 'rive-d', k: 2.2, z: 10 }); S.accroches.push({ id: 'grue', nom: 'pied de la grue', element: Gr.pieds[0], elements: Gr.pieds, x: -x0 + 12, y: ye + 2.5, z: 12.8, etage: 0, travee: 9, genre: 'mat', classe: 'L', sens: -1, groupe: 'grue' });
    S.regles = [{ type: 'eau', x0, x1: -x0, y: ye }, { type: 'travees', piles, travees, y: yt }, { type: 'geante', groupe: 'grue', y0: ye, pieds: Gr.pieds, sens: -1, lent: .075, angle: 11, acc: .12, wmax: .5 }];
    return S.fin();
  }
};
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Badaboum & Fils · les structures (sans DOM). Mètres ; y en haut, x à droite, z vers la caméra.
   Un élément : { id, genre, x,y,z (centre), l,h,p, ry?, matiere, etage, travee, porteur, plein (part de matière), forme? }.
   Un nœud : { a, b (id, ou 'sol'), x,y,z, n (normale de a vers b), t, b1, b2 (section), force }.
   Une accroche : { id, element, elements (toute la file en profondeur), x,y,z, etage, travee, genre }. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {};
BF.structures = BF.structures || {};
function chantier(nom) {
  const S = { nom, elements: [], noeuds: [], accroches: [], decor: [], boite: null };
  S.el = (e) => { S.elements.push(e); return e.id; };
  S.no = (a, b, x, y, z, n, t, b1, b2, force, plus) => { S.noeuds.push(Object.assign({ a, b, x, y, z, n, t, b1, b2, force: force == null ? 1 : force }, plus || {})); };
  S.fin = () => { let x0 = 1e9, x1 = -1e9, y1 = 0, z0 = 1e9, z1 = -1e9; for (const e of S.elements) { const r = e.ry ? Math.max(e.l, e.p) : 0, l = r || e.l, p = r || e.p; x0 = Math.min(x0, e.x - l / 2); x1 = Math.max(x1, e.x + l / 2); z0 = Math.min(z0, e.z - p / 2); z1 = Math.max(z1, e.z + p / 2); y1 = Math.max(y1, e.y + e.h / 2); } S.boite = { x0, x1, y0: 0, y1, z0, z1 }; delete S.el; delete S.no; delete S.fin; return S; };
  return S;
}
BF.chantier = chantier;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

/* immeuble à ossature : tx × tz travées, noyau d'ascenseur, façades accrochées aux dalles */
BF.structures.immeuble = {
  nom: 'Immeuble de bureaux',
  batir(o) {
    o = Object.assign({ etages: 8, tx: 4, tz: 2, lx: 5, lz: 4.5, he: 3, noyau: 2, enseigne: true, cote: .46, ep: .24 }, o || {});
    const RG = BF.reglages, tour = o.tx < 3 ? RG.tour : 1, porte0 = o.porte || (.05 + .95 * o.etages / 8) * RG.porte * tour, niv = (e) => porte0 * (.55 + .45 * (1 - e / o.etages)); /* plus l'immeuble est haut, plus ses poteaux sont forts : la loi « un il tient, deux il s'en va » vaut partout */
    const S = chantier(o.nom || 'Immeuble de bureaux'), { etages: E, tx, tz, lx, lz, he, cote: c, ep } = o, x0 = -tx * lx / 2, z0 = -tz * lz / 2, hp = he - ep, JEU = .012;
    const col = (e, i, k) => `p${e}-${i}-${k}`, dal = (e, i, k) => `d${e}-${i}-${k}`;
    const nq = Math.floor(tz / 2) ? 0 : 0; /* le noyau occupe la travée o.noyau de la rangée du fond */
    const LN = 2.5; /* largeur du noyau */
    S.trame = { x0, z0, lx, lz, he, tx, tz, etages: E, ep, noyau: o.noyau == null ? null : { travee: o.noyau, rang: nq, x: x0 + (o.noyau + .5) * lx, z: z0 + (nq + .5) * lz, l: LN, p: lz } };
    for (let e = 0; e < E; e++) {
      const y = e * he;
      for (let i = 0; i <= tx; i++) for (let k = 0; k <= tz; k++) S.el({ id: col(e, i, k), genre: 'poteau', x: x0 + i * lx, y: y + hp / 2, z: z0 + k * lz, l: c, h: hp - JEU, p: c, matiere: 'beton', force: niv(e), etage: e, travee: i, rang: k, porteur: true });
      for (let i = 0; i < tx; i++) for (let k = 0; k < tz; k++) {
        const cx = x0 + (i + .5) * lx, cz = z0 + (k + .5) * lz, cy = y + he - ep / 2;
        if (o.noyau === i && k === nq) { /* deux bandes de part et d'autre de la cage */
          const lb = (lx - LN) / 2; for (const s of [-1, 1]) S.el({ id: dal(e, i, k) + (s < 0 ? 'g' : 'd'), genre: 'dalle', x: cx + s * (LN + lb) / 2, y: cy, z: cz, l: lb - JEU, h: ep, p: lz - JEU, matiere: 'beton', etage: e, travee: i, rang: k, porteur: true });
        } else S.el({ id: dal(e, i, k), genre: 'dalle', x: cx, y: cy, z: cz, l: lx - JEU, h: ep, p: lz - JEU, matiere: 'beton', etage: e, travee: i, rang: k, porteur: true });
      }
      /* façades : panneaux d'allège et de fenêtre, un par travée */
      const f = (id, x, z, l, p, face, i) => S.el({ id, genre: 'facade', x, y: y + he / 2, z, l, h: he - JEU, p, matiere: 'beton', plein: .5, etage: e, travee: i, face, porteur: false });
      for (let i = 0; i < tx; i++) { f(`fa${e}-${i}`, x0 + (i + .5) * lx, z0 + tz * lz + .34, lx - JEU, .18, 'avant', i); f(`fr${e}-${i}`, x0 + (i + .5) * lx, z0 - .34, lx - JEU, .18, 'arriere', i); }
      for (let k = 0; k < tz; k++) { f(`fg${e}-${k}`, x0 - .34, z0 + (k + .5) * lz, .18, lz - JEU, 'gauche', 0); f(`fd${e}-${k}`, x0 + tx * lx + .34, z0 + (k + .5) * lz, .18, lz - JEU, 'droite', tx - 1); }
      if (o.noyau != null) {
        const N = S.trame.noyau; const m = (id, x, z, l, p) => S.el({ id, genre: 'noyau', x, y: y + he / 2, z, l, h: he - JEU, p, matiere: 'beton', etage: e, travee: o.noyau, rang: nq, porteur: true });
        m(`ng${e}`, N.x - LN / 2 + .1, N.z, .2, lz - .5); m(`nd${e}`, N.x + LN / 2 - .1, N.z, .2, lz - .5); m(`nf${e}`, N.x, N.z - lz / 2 + .36, LN - .44, .2);
      }
    }
    const dq = (e, i, k, s) => dal(e, i, k) + (o.noyau === i && k === nq ? s : ''); /* dalle, ou sa bande côté g ou d près du noyau */
    /* noeuds */
    const dalles = (e, i, k) => { /* dalles qui touchent le poteau (i,k) */
      const r = []; for (const [a, b] of [[i - 1, k - 1], [i, k - 1], [i - 1, k], [i, k]]) if (a >= 0 && b >= 0 && a < tx && b < tz) r.push(o.noyau === a && b === nq ? dal(e, a, b) + (a < i ? 'd' : 'g') : dal(e, a, b)); return r; };
    for (let e = 0; e < E; e++) {
      const y = e * he;
      for (let i = 0; i <= tx; i++) for (let k = 0; k <= tz; k++) {
        const x = x0 + i * lx, z = z0 + k * lz, id = col(e, i, k);
        if (!e) S.no('sol', id, x, 0, z, Y, X, c, c, niv(0), { da: RG.da });
        else { const D = dalles(e - 1, i, k), s = c / Math.sqrt(D.length); for (const d of D) S.no(d, id, x, y, z, Y, X, s, s, niv(e), { fM: (o.raideur || RG.raideur * tour) / niv(e), dl: o.dl || RG.dl, da: RG.da }); }
        const D = dalles(e, i, k), s = c / Math.sqrt(D.length); for (const d of D) S.no(id, d, x, y + hp, z, Y, X, s, s, niv(e), { fM: (o.raideur || RG.raideur * tour) / niv(e), dl: o.dl || RG.dl, da: RG.da });
      }
      const yy = y + he - ep / 2, E1 = (o.nappe || RG.nappe * tour);
      const g = (i, k, s) => o.noyau === i && k === nq ? dal(e, i, k) + s : dal(e, i, k);
      for (let i = 0; i < tx; i++) for (let k = 0; k < tz; k++) {
        const N = o.noyau === i && k === nq;
        if (i + 1 < tx) S.no(g(i, k, 'd'), g(i + 1, k, 'g'), x0 + (i + 1) * lx, yy, z0 + (k + .5) * lz, X, Z, lz, ep, E1);
        if (k + 1 < tz) { if (N || (o.noyau === i && k + 1 === nq)) for (const s of ['g', 'd']) S.no(g(i, k, s), g(i, k + 1, s), x0 + (i + .5) * lx + (s === 'g' ? -1 : 1) * (LN + (lx - LN) / 2) / 2, yy, z0 + (k + 1) * lz, Z, X, (lx - LN) / 2, ep, E1); else S.no(g(i, k), g(i, k + 1), x0 + (i + .5) * lx, yy, z0 + (k + 1) * lz, Z, X, lx, ep, E1); }
      }
      if (o.noyau != null) {
        const N = S.trame.noyau, bas = (q) => e ? `${q}${e - 1}` : 'sol', fN = .42;
        S.no(bas('ng'), `ng${e}`, N.x - LN / 2 + .1, y, N.z, Y, Z, lz - .5, .2, fN); S.no(bas('nd'), `nd${e}`, N.x + LN / 2 - .1, y, N.z, Y, Z, lz - .5, .2, fN); S.no(bas('nf'), `nf${e}`, N.x, y, N.z - lz / 2 + .36, Y, X, LN - .44, .2, fN);
        const di = dal(e, o.noyau, nq); S.no(di + 'g', `ng${e}`, N.x - LN / 2, yy, N.z, X, Z, lz - .6, ep, 1); S.no(`nd${e}`, di + 'd', N.x + LN / 2, yy, N.z, X, Z, lz - .6, ep, 1);
        S.no(`ng${e}`, `nf${e}`, N.x - LN / 2 + .22, y + he / 2, N.z - lz / 2 + .36, X, Y, he, .2, .5); S.no(`nf${e}`, `nd${e}`, N.x + LN / 2 - .22, y + he / 2, N.z - lz / 2 + .36, X, Y, he, .2, .5);
      }
      const fa = (id, d, x, z, n, t, l) => { S.no(d(e), id, x, y + he - ep / 2, z, n, t, l * .7, .12, .1, { fM: 2.4, dl: .3, da: 1.1 }); S.no(e ? d(e - 1) : 'sol', id, x, y + .02, z, n, t, l * .7, .12, .025, { fM: 6, dl: .3, da: 1.1 }); };
      for (let i = 0; i < tx; i++) { const x = x0 + (i + .5) * lx; fa(`fa${e}-${i}`, (q) => dq(q, i, tz - 1, 'g'), x, z0 + tz * lz + .1, Z, X, lx); fa(`fr${e}-${i}`, (q) => dq(q, i, 0, 'g'), x, z0 - .1, [0, 0, -1], X, lx); }
      for (let k = 0; k < tz; k++) { const z = z0 + (k + .5) * lz; fa(`fg${e}-${k}`, (q) => dq(q, 0, k, 'g'), x0 - .1, z, [-1, 0, 0], Z, lz); fa(`fd${e}-${k}`, (q) => dq(q, tx - 1, k, 'd'), x0 + tx * lx + .1, z, X, Z, lz); }
    }
    const H = E * he;
    if (o.enseigne) {
      const l = Math.min(tx * lx * .55, 11), d1 = Math.floor((tx - 1) / 2), dz = z0 + tz * lz - .5;
      S.el({ id: 'enseigne', genre: 'enseigne', x: x0 + (d1 + 1) * lx, y: H + 1.7, z: dz, l, h: 2.6, p: .3, matiere: 'acier', plein: .12, etage: E, travee: d1, porteur: false });
      for (const q of [d1, d1 + 1]) if (q < tx) S.no(dq(E - 1, q, tz - 1, q === d1 ? 'd' : 'g'), 'enseigne', x0 + (d1 + 1) * lx + (q === d1 ? -1 : 1) * l * .3, H + .2, dz, Y, X, .3, .3, .25);
      const q = o.noyau != null && o.noyau < 2 && tx > 1 ? Math.min(tx - 1, o.noyau + 1) : 0; S.el({ id: 'citerne', genre: 'citerne', x: x0 + (q + .5) * lx, y: H + 1.35, z: z0 + .5 * lz, l: 2.6, h: 2.6, p: 2.6, matiere: 'bois', plein: .7, etage: E, travee: q, porteur: false, forme: 'cylindre' }); S.no(dq(E - 1, q, 0, 'g'), 'citerne', x0 + (q + .5) * lx, H, z0 + .5 * lz, Y, X, 1.6, 1.6, .05);
      if (o.noyau != null) { const N = S.trame.noyau; S.el({ id: 'edicule', genre: 'edicule', x: N.x, y: H + 1.15, z: N.z, l: LN, h: 2.2, p: lz - .5, matiere: 'beton', plein: .45, etage: E, travee: o.noyau, porteur: false }); S.no(`ng${E - 1}`, 'edicule', N.x - LN / 2 + .1, H, N.z, Y, Z, 3, .2, .4); S.no(`nd${E - 1}`, 'edicule', N.x + LN / 2 - .1, H, N.z, Y, Z, 3, .2, .4); }
    }
    /* accroches : C0 (file C au rez), N0 (noyau), BC3 (poutre entre B et C au plafond du niveau 3) */
    const AXE = (i) => String.fromCharCode(65 + i); S.axes = []; for (let i = 0; i <= tx; i++) S.axes.push({ nom: AXE(i), x: x0 + i * lx });
    for (let e = 0; e < E; e++) {
      for (let i = 0; i <= tx; i++) { const L = []; for (let k = tz; k >= 0; k--) L.push(col(e, i, k)); S.accroches.push({ id: AXE(i) + e, element: L[0], elements: L, x: x0 + i * lx, y: e * he + 1.3, z: z0 + tz * lz, etage: e, travee: i, genre: 'poteau', classe: 'S' }); }
      if (o.noyau != null) { const N = S.trame.noyau; S.accroches.push({ id: `N${e}`, element: `nd${e}`, elements: [`ng${e}`, `nd${e}`, `nf${e}`], x: N.x, y: e * he + 1.3, z: N.z + lz / 2, etage: e, travee: o.noyau + .5, genre: 'noyau', classe: 'M' }); }
      for (let i = 0; i < tx; i++) { const L = []; for (let k = tz - 1; k >= 0; k--) if (o.noyau === i && k === nq) L.push(dal(e, i, k) + 'g', dal(e, i, k) + 'd'); else L.push(dal(e, i, k)); S.accroches.push({ id: AXE(i) + AXE(i + 1) + e, element: L[0], elements: L, x: x0 + (i + .5) * lx, y: (e + 1) * he - ep - .3, z: z0 + tz * lz, etage: e, travee: i + .5, genre: 'dalle', classe: 'S' }); }
    }
    if (tx >= 8) S.duree = 22, S.sourdine = .6, S.regles = [{ type: 'barre', n: tx, lx, x0, files: [...Array(tx + 1).keys()].map((i) => [...Array(tz + 1).keys()].map((k) => col(0, i, k))) }];
    return S.fin();
  }
};

/* cheminée d'usine : anneaux de voussoirs de brique, plus étroite en haut */
BF.structures.cheminee = {
  nom: "Cheminée d'usine",
  batir(o) {
    o = Object.assign({ hauteur: 40, r0: 1.85, r1: 1.12, ep0: .5, ep1: .34, ha: 2.5, seg: 8 }, o || {});
    const S = chantier(o.nom || "Cheminée d'usine"), N = Math.round(o.hauteur / o.ha), n = o.seg, h = o.hauteur / N, id = (r, k) => `b${r}-${(k + n) % n}`;
    S.trame = { rond: true, anneaux: N, seg: n, h, r0: o.r0, r1: o.r1 };
    const ray = (y) => o.r0 + (o.r1 - o.r0) * y / o.hauteur, epa = (y) => o.ep0 + (o.ep1 - o.ep0) * y / o.hauteur, A = (k) => (k + .5) * 2 * Math.PI / n;
    for (let r = 0; r < N; r++) for (let k = 0; k < n; k++) {
      const y = (r + .5) * h, R = ray(y), e = epa(y), a = A(k), ri = R - e / 2, cap = r === N - 1 ? .12 : 0;
      S.el({ id: id(r, k), genre: 'brique', x: Math.cos(a) * R, y, z: Math.sin(a) * R, l: 2 * ri * Math.tan(Math.PI / n) * .985, h: h - .012, p: e + cap, ry: Math.PI / 2 - a, matiere: 'brique', etage: r, travee: k, porteur: true, forme: 'voussoir', arc: { ri: R - e / 2, re: R + e / 2 + cap, a0: a - Math.PI / n, a1: a + Math.PI / n, bas: ray(r * h), haut: ray((r + 1) * h) } });
    }
    for (let r = 0; r < N; r++) for (let k = 0; k < n; k++) {
      const y = r * h, R = ray(y), e = epa(y), a = A(k), larg = 2 * R * Math.sin(Math.PI / n), t = [-Math.sin(a), 0, Math.cos(a)];
      S.no(r ? id(r - 1, k) : 'sol', id(r, k), Math.cos(a) * R, y, Math.sin(a) * R, Y, t, larg, e, 1);
      const b = (k + 1) * 2 * Math.PI / n, ym = (r + .5) * h, Rm = ray(ym); S.no(id(r, k), id(r, k + 1), Math.cos(b) * Rm, ym, Math.sin(b) * Rm, [-Math.sin(b), 0, Math.cos(b)], Y, h, epa(ym), 1.6);
    }
    /* accroches tous les 5 m : h20d (côté droit), h20g (côté gauche), h20 (tout l'anneau : pour givrer) */
    for (let m = 0; m * 5 < o.hauteur - 4; m++) { const r = Math.round(m * 5 / h), hh = Math.round(m * 5); if (r >= N) break;
      for (const c of ['g', 'd', '']) { const ks = []; for (let k = 0; k < n; k++) if (!c || Math.cos(A(k)) * (c === 'd' ? 1 : -1) > -.5) ks.push(k); ks.sort((a, b) => Math.sin(A(b)) - Math.sin(A(a)));
        const R = ray((r + .5) * h), sx = c === 'd' ? 1 : c === 'g' ? -1 : 0; S.accroches.push({ id: `h${hh}${c}`, element: id(r, ks[0]), elements: ks.map((k) => id(r, k)), x: sx * R * .8, y: (r + .5) * h, z: R * (sx ? .75 : 1.05), etage: r, travee: sx, genre: 'brique', classe: 'M', sens: sx }); } }
    return S.fin();
  }
};
/* les bâtiments des missions : des réglages de l'immeuble et de la cheminée */
const deriver = (base, nom, p) => ({ nom, batir: (o) => BF.structures[base].batir(Object.assign({ nom }, p, o || {})) });
BF.structures.mimosas = deriver('immeuble', 'Les Mimosas', { etages: 4, tx: 3, tz: 2, noyau: null, enseigne: false, raideur: 1.34, nappe: 1.1, porte: .29 });
{ const b = BF.structures.mimosas.batir; BF.structures.mimosas.batir = (o) => { const S = b(o), T = S.trame, F = []; for (let e = 0; e < T.etages; e++) F.push([...Array(T.tx + 1).keys()].map((i) => (S.accroches.find((a) => a.id === 'ABCDEFGHIJ'[i] + e) || { elements: [] }).elements)); S.regles = [{ type: 'deuxfiles', files: F, delai: .9 }]; return S; }; }
BF.structures.pluvier = deriver('immeuble', 'La Tour Pluvier', { etages: 8, tx: 2, tz: 2, noyau: null, enseigne: false });
{ /* le grand écart : trois niveaux d'entaille, la tour part sans attendre */ const b = BF.structures.pluvier.batir; BF.structures.pluvier.batir = (o) => { const S = b(o), L = (...ids) => ids.flatMap((id) => (S.accroches.find((a) => a.id === id) || { elements: [] }).elements); S.regles = [['C', 1], ['A', -1]].map(([c, sens]) => ({ type: 'entaille', groupe: 'bat', elements: L(c + '0', c + '1', c + '2', 'B0'), faut: 12, sens, droit: 8, delai: .3, o: { acc: .35, wmax: .8, jusque: 48 } })); return S; }; }
BF.structures.hotel = deriver('immeuble', 'Le Grand Hôtel Moderne', { etages: 8, tx: 4, tz: 2, noyau: 2 });
BF.structures.noix = deriver('cheminee', 'La cheminée du Casse-Noix', { hauteur: 40 });
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

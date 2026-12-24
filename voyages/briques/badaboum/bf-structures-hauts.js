/* Badaboum & Fils · tout ce qui dépasse : silos, château d'eau, tour de refroidissement (sans DOM). Voir bf-structures.js pour le format.
   S.groupes[g] : réglages d'un bâtiment (dort : endormi tant que rien ne le touche ; fut). S.regles : règles de bf-regles.js.
   S.fixes : murs et rives, immobiles. */
(function bfFichier(G) {
'use strict';
const BF = G.BF = G.BF || {}, Y = [0, 1, 0];
/* un fût : anneaux de voussoirs. o = { g (groupe), id, x, y0, h, r0, r1, e0, e1, ha, seg, matiere, classe, force, cotes (hauteurs d'accroche), genre } */
BF.fut = function (S, o) {
  const N = Math.max(1, Math.round(o.h / (o.ha || 2.5))), n = o.seg || 8, h = o.h / N, id = (r, k) => `${o.id}${r}-${(k + n) % n}`, A = (k) => (k + .5) * 2 * Math.PI / n, y0 = o.y0 || 0, z0 = o.z || 0;
  const ray = (y) => o.r0 + (o.r1 - o.r0) * y / o.h, epa = (y) => o.e0 + ((o.e1 == null ? o.e0 : o.e1) - o.e0) * y / o.h, f = o.force || 1;
  for (let r = 0; r < N; r++) for (let k = 0; k < n; k++) { const y = (r + .5) * h, Rr = ray(y), e = epa(y), a = A(k); S.el({ id: id(r, k), groupe: o.g, genre: 'brique', x: o.x + Math.cos(a) * Rr, y: y0 + y, z: z0 + Math.sin(a) * Rr, l: 2 * (Rr - e / 2) * Math.tan(Math.PI / n) * .985, h: h - .012, p: e, ry: Math.PI / 2 - a, matiere: o.matiere || 'beton', classe: o.classe, etage: r, travee: k, porteur: true, forme: 'voussoir', arc: { cx: o.x, cz: z0, ri: Rr - e / 2, re: Rr + e / 2, a0: a - Math.PI / n, a1: a + Math.PI / n, bas: ray(r * h), haut: ray((r + 1) * h) } }); }
  for (let r = 0; r < N; r++) for (let k = 0; k < n; k++) { const y = r * h, Rr = ray(y), e = epa(y), a = A(k), t = [-Math.sin(a), 0, Math.cos(a)]; if (r || !o.libre) S.no(r ? id(r - 1, k) : 'sol', id(r, k), o.x + Math.cos(a) * Rr, y0 + y, z0 + Math.sin(a) * Rr, Y, t, 2 * Rr * Math.sin(Math.PI / n), e, r ? f : f * (o.pied || 1));
    const b = (k + 1) * 2 * Math.PI / n, ym = (r + .5) * h, Rm = ray(ym); S.no(id(r, k), id(r, k + 1), o.x + Math.cos(b) * Rm, y0 + ym, z0 + Math.sin(b) * Rm, [-Math.sin(b), 0, Math.cos(b)], Y, h, epa(ym), 1.6 * f); }
  const fil = {}; for (const m of o.cotes || [0]) { const r = Math.min(N - 1, Math.round(m / h)); for (const c of ['g', 'd', '']) { if (o.sans && o.sans.includes(c)) continue; const ks = []; for (let k = 0; k < n; k++) if (!c || Math.cos(A(k)) * (c === 'd' ? 1 : -1) > -.5) ks.push(k); ks.sort((a, b) => Math.sin(A(b)) - Math.sin(A(a))); const Rr = ray((r + .5) * h), sx = c === 'd' ? 1 : c === 'g' ? -1 : 0, nom = `${o.nom ? o.nom + '-' : ''}h${m}${c}`; fil[`h${m}${c}`] = ks.map((k) => id(r, k)); S.accroches.push({ id: nom, element: id(r, ks[0]), elements: ks.map((k) => id(r, k)), x: o.x + sx * Rr * .8, y: y0 + (r + .5) * h, z: z0 + Rr * (sx ? .75 : 1.05), etage: r, travee: sx, genre: 'brique', classe: o.classe || 'M', sens: sx || undefined, groupe: o.g }); } }
  return { N, n, h, id, ray, fil };
};

/* mission 8 : trois silos en rang, du petit au grand */
BF.structures.silos = {
  nom: 'Les trois silos',
  batir() {
    const S = BF.chantier('Les trois silos'); S.groupes = { P: { fut: true, sensFut: 0 }, M: { fut: true, sensFut: 0, dort: true }, G: { fut: true, sensFut: 0, dort: true } }; S.regles = [];
    const D = [['P', 0, 10, 1.75, .2, 'S', 8], ['M', 9.25, 15, 2.5, .24, 'M', 8], ['G', 22.25, 22, 3.5, .28, 'L', 10]];
    for (const [g, x, h, r, e, classe, seg] of D) {
      const F = BF.fut(S, { g, id: g.toLowerCase(), nom: g, x, h, r0: r, r1: r, e0: e, seg, classe, force: 1.3, ha: h / Math.round(h / 2.6), cotes: [0], sans: g === 'P' ? [''] : ['', 'd'] });
      /* toit en cône, et le maïs jusqu'à la moitié */
      S.el({ id: g + 'toit', groupe: g, genre: 'toit', x, y: h + .6, z: 0, l: 1.75 * r, h: 1.2, p: 1.75 * r, matiere: 'acier', plein: .06, etage: F.N, travee: 0, porteur: false, forme: 'cone', rayon: r + .15 }); for (let k = 0; k < seg; k += 2) { const a = (k + .5) * 2 * Math.PI / seg; S.no(F.id(F.N - 1, k), g + 'toit', x + Math.cos(a) * r * .8, h, Math.sin(a) * r * .8, Y, [-Math.sin(a), 0, Math.cos(a)], .5, .2, .02); }
      const n = 2, hc = h * .5 / n; for (let q = 0; q < n; q++) { const id = `${g}mais${q}`; S.el({ id, groupe: g, genre: 'contenu', contenu: 'mais', x, y: .15 + (q + .5) * hc, z: 0, l: r * 1.2, h: hc - .1, p: r * 1.2, matiere: 'bois', plein: .055, etage: 0, travee: 0, porteur: false, forme: 'cylindre', rayon: r - e }); for (let k = 0; k < seg; k += 2) { const a = (k + .5) * 2 * Math.PI / seg, rr = Math.min(F.N - 1, Math.floor(((q + .5) * hc) / F.h)); S.no(F.id(rr, k), id, x + Math.cos(a) * r * .75, .15 + (q + .5) * hc, Math.sin(a) * r * .75, [-Math.cos(a), 0, -Math.sin(a)], Y, .6, .6, .5); } }
      if (g === 'M') { const k = [0, seg - 1].map((q) => F.id(1, q)); S.accroches.push({ id: 'M-trappe-d', nom: 'trappe à grain', element: k[0], elements: [k[0]], x: x + r, y: 3.9, z: .9, etage: 1, travee: 1, genre: 'trappe', classe: 'S', sens: 1, groupe: 'M' }); S.elements.find((q) => q.id === k[0]).classe = 'S'; S.regles.push({ type: 'vidange', groupe: 'M', trappe: k[0], contenu: ['Mmais0', 'Mmais1'], quoi: 'mais', sens: 1, duree: 2.2, x: x + r, y: 3, z: .9, renverse: true }); }
      if (g !== 'G') for (const [c, sens] of [['g', -1], ['d', 1]]) if (F.fil['h0' + c]) S.regles.push({ type: 'entaille', groupe: g, elements: F.fil['h0' + c].filter((q) => !(F.fil['h0' + (c === 'g' ? 'd' : 'g')] || []).includes(q)), sens }); }
    for (const [de, vers] of [['P', 'M'], ['M', 'G'], ['M', 'P'], ['G', 'M']]) S.regles.push({ type: 'domino', de, vers, hmin: .4 });
    S.regles.push({ type: 'repand', contenu: ['Pmais0', 'Pmais1', 'Mmais0', 'Mmais1', 'Gmais0', 'Gmais1'], quoi: 'mais', duree: 1.2, pen: 22, fois: 20 });
    for (const [id, x] of [['mur-P', -2.6], ['P-M', 4.25], ['M-G', 15.25], ['sol-G', 29]]) S.accroches.push({ id, element: null, elements: [], x, y: 1.6, z: 0, etage: 0, travee: -9, genre: 'sol', classe: null });
    S.fixes = [{ id: 'mur', genre: 'mur', x: -3.75, z: 0, l: .7, h: 4, p: 12, matiere: 'pierre' }]; S.trame = { silos: D.map(([g, x, h, r]) => ({ g, x, h, r })) };
    return S.fin();
  }
};
/* mission 6 : le château d'eau champignon, 400 t en deux compartiments */
BF.structures.chateau = {
  nom: 'Le champignon',
  batir() {
    const S = BF.chantier('Le champignon'), g = 'eau', H = 20, rc = 8.8, hc = 7; S.groupes = { eau: { fut: true } }; S.trame = { chateau: true, h: H, r: 2.5, rc, hc };
    const F = BF.fut(S, { g, id: 'f', x: 0, h: H, r0: 2.5, r1: 2.3, e0: .5, e1: .42, seg: 8, classe: 'M', force: 1.6, cotes: [0, 5, 10, 15] }), n = 12;
    /* fond en deux plateaux, paroi de douze voussoirs, coupole */
    for (const [c, s] of [['g', -1], ['d', 1]]) { S.el({ id: 'fond' + c, groupe: g, genre: 'cuve', x: s * 4.3, y: H + .35, z: 0, l: 8.55, h: .7, p: 13.5, matiere: 'beton', etage: F.N, travee: s, porteur: true, part: 'fond' }); for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; if (Math.cos(a) * s > 0) S.no(F.id(F.N - 1, k), 'fond' + c, Math.cos(a) * 2.3, H, Math.sin(a) * 2.3, Y, [-Math.sin(a), 0, Math.cos(a)], 1.7, .5, 3); }
      S.el({ id: 'eau' + c, groupe: g, genre: 'contenu', contenu: 'eau', x: s * 4, y: H + .75 + 2.6, z: 0, l: 7.4, h: 5.2, p: 11, matiere: 'eau', plein: .473, etage: F.N, travee: s, porteur: false, part: c }); S.no('fond' + c, 'eau' + c, s * 4, H + .72, 0, Y, [1, 0, 0], 6, 9, 1); }
    S.no('fondg', 'fondd', 0, H + .35, 0, [1, 0, 0], [0, 0, 1], 13, .7, 6);
    for (let k = 0; k < n; k++) { const a = (k + .5) * 2 * Math.PI / n, c = Math.cos(a), q = Math.sin(a); S.el({ id: 'paroi' + k, groupe: g, genre: 'cuve', x: c * rc, y: H + .75 + hc / 2, z: q * rc, l: 2 * (rc - .2) * Math.tan(Math.PI / n) * .985, h: hc, p: .35, ry: Math.PI / 2 - a, matiere: 'beton', etage: F.N, travee: k, porteur: true, forme: 'voussoir', part: 'paroi', arc: { cx: 0, cz: 0, ri: rc - .17, re: rc + .17, a0: a - Math.PI / n, a1: a + Math.PI / n, bas: rc, haut: rc } }); S.no(c > 0 ? 'fondd' : 'fondg', 'paroi' + k, c * rc * .86, H + .7, q * rc * .78, Y, [-q, 0, c], 3, .4, 1.2); const b = (k + 1) * 2 * Math.PI / n; S.no('paroi' + k, 'paroi' + (k + 1) % n, Math.cos(b) * rc, H + .75 + hc / 2, Math.sin(b) * rc, [-Math.sin(b), 0, Math.cos(b)], Y, hc, .35, 1.4); }
    S.el({ id: 'coupole', groupe: g, genre: 'toit', x: 0, y: H + hc + 1.6, z: 0, l: 14, h: 1.4, p: 14, matiere: 'beton', plein: .12, etage: F.N + 1, travee: 0, porteur: false, forme: 'cone', rayon: 9.1 }); for (let k = 0; k < n; k += 3) { const a = (k + .5) * 2 * Math.PI / n; S.no('paroi' + k, 'coupole', Math.cos(a) * 6.9, H + .8 + hc, Math.sin(a) * 6.9, Y, [-Math.sin(a), 0, Math.cos(a)], 1, .3, .3); }
    for (const [c, s] of [['g', -1], ['d', 1]]) { S.el({ id: 'vanne' + c, groupe: g, genre: 'vanne', x: s * 7.3, y: H - .45, z: 0, l: .8, h: .8, p: .8, matiere: 'acier', plein: .3, etage: F.N, travee: s, porteur: false, classe: 'S' }); S.no('vanne' + c, 'fond' + c, s * 7.3, H - .02, 0, Y, [1, 0, 0], .6, .6, .4); S.accroches.push({ id: 'cuve-' + c, nom: 'vanne', element: 'vanne' + c, elements: ['vanne' + c], x: s * 7.3, y: H - .5, z: 1, etage: F.N, travee: s, genre: 'vanne', classe: 'S', sens: s, groupe: g }); }
    S.accroches.push({ id: 'cuve', nom: 'la cuve', element: 'fondg', elements: ['fondg', 'fondd', 'eaug', 'eaud'].concat([...Array(n).keys()].map((k) => 'paroi' + k)), x: 0, y: H + 4, z: 9.2, etage: F.N, travee: 0, genre: 'cuve', classe: 'L', groupe: g });
    S.regles = [];
    for (const [c, s] of [['g', -1], ['d', 1]]) S.regles.push({ type: 'vidange', groupe: g, trappe: 'vanne' + c, contenu: ['eau' + c], quoi: 'eau', sens: s, duree: 4, x: s * 7.5, y: H - .8, z: 0, portee: s * 6 });
    for (const m of [0, 5, 10, 15]) for (const [c, s] of [['g', -1], ['d', 1]]) S.regles.push({ type: 'etete', groupe: g, elements: F.fil['h' + m + c].filter((q) => !F.fil['h' + m + (c === 'g' ? 'd' : 'g')].includes(q)), y: m + F.h * .9, x: s * 2.3, sens: s });
    S.regles.push({ type: 'balance', groupe: g, gauche: 'eaug', droite: 'eaud', bras: 4, tient: 600, o: { acc: .12, wmax: .6 } }, { type: 'repand', contenu: ['eaug', 'eaud'], quoi: 'eau', duree: 1, bas: 7, creve: true }, { type: 'gadoue', x0: 10, dur: 17, fin: 32 },
      { type: 'telescope', groupe: g, accroches: ['h0', 'h5', 'h10', 'h15'], anneaux: [0, 5, 10, 15].map((m) => F.fil['h' + m]), bord: 10 });
    return S.fin();
  }
};
/* mission 7 : tour de refroidissement, une coque mince (55 m) sur des jambes en V. Six files de jambes, A à F, de gauche à droite */
BF.structures.refroidissement = {
  nom: 'Le grand oui',
  batir() {
    const S = BF.chantier('Le grand oui'), M = 24, h0 = 7, H = 55, N = 8, h = (H - h0) / N, ray = (y) => 13 * Math.sqrt(1 + ((y - 40) / 25) ** 2), A = (k) => (k + .5) * 2 * Math.PI / M; S.groupes = { tour: { dort: true, ferme: true }, jambes: { dort: true } }; S.duree = 18; S.suspens = 0; S.trame = { refroidissement: true, h: H, h0 }; S.accroches = [];
    const ep = .3, ri = (r) => .5 * (ray(h0 + r * h) + ray(h0 + (r + 1) * h));
    for (let r = 0; r < N; r++) for (let k = 0; k < M; k++) { const a = A(k), R = ri(r); S.el({ id: `v${r}-${k}`, groupe: 'tour', genre: 'coque', x: Math.cos(a) * R, y: h0 + (r + .5) * h, z: Math.sin(a) * R, l: 2 * (R - ep / 2) * Math.tan(Math.PI / M) * .985, h: h - .015, p: ep, ry: Math.PI / 2 - a, matiere: 'beton', plein: .75, classe: 'S', etage: r + 1, travee: k, porteur: true, forme: 'voussoir', arc: { cx: 0, cz: 0, ri: R - ep / 2, re: R + ep / 2, a0: a - Math.PI / M, a1: a + Math.PI / M, bas: ray(h0 + r * h), haut: ray(h0 + (r + 1) * h) } }); }
    for (let r = 0; r < N; r++) for (let k = 0; k < M; k++) { const a = A(k), y = h0 + r * h, R = ray(y), b = (k + 1) * 2 * Math.PI / M, Rm = ri(r), t = [-Math.sin(a), 0, Math.cos(a)]; if (r) S.no(`v${r - 1}-${k}`, `v${r}-${k}`, Math.cos(a) * R, y, Math.sin(a) * R, Y, t, 2 * R * Math.sin(Math.PI / M), ep, 3); S.no(`v${r}-${k}`, `v${r}-${(k + 1) % M}`, Math.cos(b) * Rm, y + h / 2, Math.sin(b) * Rm, [-Math.sin(b), 0, Math.cos(b)], Y, h, ep, 3); }
    /* jambes : une par voussoir, penchées deux à deux (V) */
    const F = {}, L = 'ABCDEF', rang = [0, 1, 2, 3, 4, 5]; for (let k = 0; k < M; k++) { const a = A(k), s = k % 2 ? 1 : -1, ab = a + s * .08, bas = [Math.cos(ab) * 23.4, 0, Math.sin(ab) * 23.4], ht = [Math.cos(a) * 21.7, h0, Math.sin(a) * 21.7], d = [ht[0] - bas[0], h0, ht[2] - bas[2]], l = Math.hypot(...d), u = d.map((v) => v / l), q = [u[2], 0, -u[0], 1 + u[1]], n = Math.hypot(...q), id = 'j' + k, c = Math.cos(A(k)), f = L[c < -.9 ? 0 : c < -.55 ? 1 : c < 0 ? 2 : c < .55 ? 3 : c < .9 ? 4 : 5];
      S.el({ id, groupe: 'jambes', genre: 'jambe', x: (bas[0] + ht[0]) / 2, y: h0 / 2, z: (bas[2] + ht[2]) / 2, l: .8, h: l - .1, p: .8, q: q.map((v) => v / n), matiere: 'beton', classe: 'S', etage: 0, travee: k, porteur: true }); S.no('sol', id, bas[0], 0, bas[2], Y, [1, 0, 0], .8, .8, 6); S.no(id, `v0-${k}`, ht[0], h0, ht[2], Y, [1, 0, 0], .8, .5, 6); (F[f] = F[f] || []).push([id, bas]); }
    for (const f of L) { const G2 = F[f].sort((a, b) => b[1][2] - a[1][2]); S.accroches.push({ id: f + '0', nom: 'jambes ' + f, element: G2[0][0], elements: G2.map((q) => q[0]), x: G2.reduce((s, q) => s + q[1][0], 0) / G2.length, y: 2.4, z: G2[0][1][2] + .8, etage: 0, travee: L.indexOf(f), genre: 'jambe', classe: 'S', groupe: 'jambes' }); }
    for (const [c, s] of [['g', -1], ['d', 1]]) { const E = []; for (let k = 0; k < M; k++) if (Math.cos(A(k)) * s > 0) E.push(`v2-${k}`); E.sort((a, b) => Math.sin(A(+b.split('-')[1])) - Math.sin(A(+a.split('-')[1]))); S.accroches.push({ id: 'h20' + c, nom: 'la taille', element: E[0], elements: E, x: s * ray(22) * .75, y: h0 + 2.5 * h, z: ray(22) * .72, etage: 3, travee: s, genre: 'coque', classe: 'S', sens: s, groupe: 'tour' }); }
    S.regles = [{ type: 'coque', n: N, m: M, h0, h, files: L.split('').map((f) => F[f].map((q) => q[0])), taille: 2 }];
    return S.fin();
  }
};
(BF.sources = BF.sources || []).push(bfFichier);
})(typeof globalThis !== 'undefined' ? globalThis : this);

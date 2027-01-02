/* La pince trop tendre — pi-peluches.js : les douze, en données (aucun dessin ici ; lu aussi sans écran).
   Repère d'une peluche : origine au ventre, Y en haut, +Z vers qui la regarde ; mètres.
   pts : [x, y, z, rayon, raideur, accroche] (le 0 est le ventre) ; parts : formes cousues. */
(function (r) {
  'use strict';
  const PI = r.PI = r.PI || {};
  const e = (p, s, c, o) => ({ f: 'e', p, s: typeof s === 'number' ? [s, s, s] : s, c, ...o });
  const c = (a, b, ra, rb, col, o) => ({ f: 'c', a, b, ra, rb, c: col, ...o });
  const t = (L, ra, rb, col, o) => L.slice(1).map((b, i) => c(L[i], b, ra + (rb - ra) * i / (L.length - 1), ra + (rb - ra) * (i + 1) / (L.length - 1), col, o));
  const tor = (p, R, rr, col, o) => ({ f: 'tor', p, R, r: rr, c: col, ...o });
  const T = { tete: 1 }, LISSE = { poil: 0, brille: .35 }, FIL = { poil: 0 };
  /* un œil : perle noire et son éclat ; il cligne */
  const oeil = (x, y, z, k0, k = k0 * 1.12) => [e([x + k * .3, y - k * .4, z + k * .84], k * .13, 0xffe8d0, { tete: 1, oeil: y, poil: 0, brille: 1, lueur: .4 }), e([x, y, z], k, 0x120d14, { tete: 1, oeil: y, poil: 0, brille: 1 }), e([x - k * .35, y + k * .4, z + k * .82], k * .28, 0xffffff, { tete: 1, oeil: y, poil: 0, brille: 1, lueur: .6 })];
  const yeux = (x, y, z, k) => [...oeil(-x, y, z, k), ...oeil(x, y, z, k)];
  const joue = (x, y, z, k) => [e([-x, y, z], [k, k * .6, k * .35], 0xf08a90, { tete: 1, poil: .002 }), e([x, y, z], [k, k * .6, k * .35], 0xf08a90, { tete: 1, poil: .002 })];
  const croix = (x, y, z, k, col) => [c([x - k, y - k, z], [x + k, y + k, z], .0035, .0035, col, { tete: 1, poil: 0, oeil: y }), c([x - k, y + k, z], [x + k, y - k, z], .0035, .0035, col, { tete: 1, poil: 0, oeil: y })];
  /* une couture au point devant : le long d'une ellipse posée sur une forme ronde (p, rayons), à fleur de poil */
  const couture = (p, s, axe, dec, a0, a1, col, o) => {
    const q = Math.sqrt(1 - dec * dec), pt = (a) => { const u = Math.cos(a) * q, v = Math.sin(a) * q, n = axe === 'x' ? [dec, v, u] : axe === 'y' ? [u, dec, v] : [u, v, dec]; return n.map((w, i) => p[i] + w * (s[i] + .0062)); };
    const R = (s[0] + s[1] + s[2]) / 3, n = Math.max(3, Math.round(Math.abs(a1 - a0) * R * q / .017));
    return Array.from({ length: n }, (_, i) => c(pt(a0 + (a1 - a0) * i / n), pt(a0 + (a1 - a0) * (i + .55) / n), .0019, .0019, col, { nu: 1, poil: 0, brille: .25, lueur: .12, ...o }));
  };
  /* bruit tout simple, pour les pièces de tissu */
  const h3 = (a, b, d) => { const v = Math.sin(a * 127.1 + b * 311.7 + d * 74.7) * 43758.5453; return v - Math.floor(v); };

  const L = [];
  const p = (id, nom, voix, o) => L.push({ id, nom, voix, cou: [0, .03, 0], ...o, parts: o.parts.flat(3) });

  /* 1 · le cochon-dinde : corps de cochon d'Inde, éventail de dindon, caroncule */
  const plumes = []; const TP = [0xb5502e, 0xe0a63c, 0x2f8f7a, 0x7b3f8c, 0xe0a63c, 0xb5502e, 0x2f8f7a];
  for (let i = 0; i < 7; i++) { const a = (i - 3) * .38; plumes.push(c([0, .005, -.07], [Math.sin(a) * .135, Math.cos(a) * .135, -.095], .012, .034, TP[i], { poil: .006 }), e([Math.sin(a) * .128, Math.cos(a) * .128, -.068], .012, 0xfff0c8, { poil: .003 })); }
  p('dinde', 'Cochon-dinde', 520, { role: 'aide',
    pts: [[0, 0, -.01, .078, .45], [0, .045, .065, .055, .5], [-.065, -.045, .05, .03, .3, 1], [.065, -.045, .05, .03, .3, 1], [0, .1, -.09, .03, .35, 1]],
    parts: [e([0, 0, -.01], [.084, .075, .096], (x, y, z) => x > .025 + .02 * Math.sin(y * 60) || (z < -.04 && x < -.02) ? 0xb56a35 : 0xf3e2c4), e([0, .045, .065], [.062, .056, .052], (x, y) => Math.abs(x) < .018 + (y - .04) * .3 ? 0xf6ead2 : 0xb56a35, T),
      e([0, .03, .114], [.026, .02, .016], 0xe9999b, { tete: 1, poil: .003 }), e([-.009, .032, .129], .004, 0x6a2c38, { tete: 1, poil: 0 }), e([.009, .032, .129], .004, 0x6a2c38, { tete: 1, poil: 0 }),
      c([.012, .022, .115], [.022, -.018, .114], .006, .013, 0xd8343c, { tete: 1, poil: .004 }), yeux(.033, .064, .11, .0105), e([-.052, .092, .06], [.022, .014, .012], 0xd9907c, { tete: 1 }), e([.052, .092, .06], [.022, .014, .012], 0xd9907c, { tete: 1 }),
      e([-.06, -.06, .058], [.026, .017, .034], 0xf09a2c, { poil: .002 }), e([.06, -.06, .058], [.026, .017, .034], 0xf09a2c, { poil: .002 }), plumes] });

  /* 2 · le nouk : une boule de duvet, sans yeux ni bouche ni membres. Tout se dit par la forme : il respire, penche,
        se blottit, se fait tout plat. Un long duvet très doux aux pointes claires, une couture, une étiquette de tissu. */
  const nouk = (id, nom, voix, bas, haut, pli) => p(id, nom, voix, { role: 'pousse', cou: [0, -.02, 0], couches: 5,
    pts: [[0, 0, 0, .08, .32], [0, .055, 0, .052, .28], [-.055, -.035, 0, .04, .35], [.055, -.035, 0, .04, .35], [0, .115, 0, .02, .22, 1]],
    parts: [e([0, -.012, 0], [.092, .072, .088], (x, y) => (y < -.04 ? pli : bas), { poil: .021, lueur: -.5, fin: 1 }), e([0, .035, 0], [.068, .062, .065], (x, y) => (y > .06 ? haut : bas), { poil: .022, lueur: -.65, fin: 1 }),
      c([0, .07, 0], [pli > bas ? .022 : .008, .118, -.004], .036, .009, haut, { poil: .019, lueur: -.85 }),
      /* l'étiquette de tissu, cousue au flanc */
      e([.102, -.036, .03], [.006, .02, .017], 0xfff4dc, { ry: -.28, poil: 0 }), e([.108, -.03, .032], [.0025, .0035, .013], 0x2a9a8a, { ry: -.28, poil: 0 }), e([.108, -.043, .032], [.0025, .0035, .013], 0xe8a23a, { ry: -.28, poil: 0 })] });
  nouk('nouk', 'Nouk', 392, 0xc4602a, 0xe89446, 0x8e3f1e);
  nouk('nouk2', 'Nouk du soir', 330, 0x4a64b4, 0x8aa8e0, 0x34468a);

  /* 3 · la baleine en patchwork */
  const PAT = [0x2d4f8e, 0xc8503c, 0x3f8a72, 0xd9a441, 0x6d4a8c, 0x86b0c9];
  const patch = (x, y, z) => y < -.018 ? (Math.floor(z * 90) % 2 ? 0xf3e6cc : 0xe6d2b0) : PAT[Math.floor(h3(Math.floor(x * 19 + z * 3), Math.floor(y * 22), Math.floor(z * 19)) * 6)];
  p('baleine', 'Baleine en patchwork', 196, {
    pts: [[0, 0, 0, .08, .45], [0, .005, .07, .065, .55], [-.085, -.04, .03, .028, .3, 1], [.085, -.04, .03, .028, .3, 1], [0, .03, -.12, .032, .3, 1]],
    parts: [e([0, 0, .02], [.094, .082, .12], patch, { poil: .004 }), c([0, 0, -.06], [0, .028, -.135], .05, .018, patch, { poil: .004 }), c([0, .028, -.135], [-.05, .06, -.165], .017, .009, 0x2d4f8e, { poil: .004 }), c([0, .028, -.135], [.05, .06, -.165], .017, .009, 0x2d4f8e, { poil: .004 }),
      e([-.092, -.035, .04], [.038, .01, .025], 0xc8503c, { rz: .5, poil: .004 }), e([.092, -.035, .04], [.038, .01, .025], 0xc8503c, { rz: -.5, poil: .004 }), yeux(.07, .008, .114, .012), t([[-.05, -.022, .126], [-.022, -.035, .14], [.022, -.035, .14], [.05, -.022, .126]], .003, .003, 0x3a1e28, FIL), joue(.06, -.018, .124, .012),
      t([[0, .08, .04], [0, .105, .04], [-.022, .12, .04]], .005, .004, 0xbfe4f2, LISSE), t([[0, .105, .04], [.022, .12, .04]], .005, .004, 0xbfe4f2, LISSE)] });

  /* 4 · la chouette qui dort debout, bonnet sur l'oreille */
  p('chouette', 'Chouette qui dort debout', 330, { role: 'dort',
    pts: [[0, -.01, 0, .072, .5], [0, .075, 0, .062, .45], [-.08, 0, 0, .03, .3, 1], [.08, 0, 0, .03, .3, 1], [.07, .13, -.02, .022, .2, 1]],
    parts: [e([0, -.01, 0], [.076, .09, .068], 0x8a6a8e), e([0, -.022, .036], [.052, .062, .04], (x, y, z) => (Math.floor(y * 75 + Math.abs(Math.sin(x * 130))) % 2 ? 0xf0dcc0 : 0xd8b894)), e([0, .075, 0], [.08, .064, .064], 0x8a6a8e, T),
      e([-.03, .075, .048], [.032, .034, .018], 0xf4e6cf, { tete: 1, poil: .004 }), e([.03, .075, .048], [.032, .034, .018], 0xf4e6cf, { tete: 1, poil: .004 }), yeux(.03, .075, .067, .013), c([0, .064, .064], [0, .045, .078], .011, .002, 0xf0a030, { tete: 1, poil: 0, brille: .4 }),
      c([-.05, .115, .01], [-.075, .145, .005], .018, .002, 0x6d5074, T), t([[.02, .125, 0], [.06, .15, -.01], [.095, .12, -.02]], .04, .008, 0x2f4a86, T), e([.1, .11, -.02], .016, 0xfff2d8, T),
      c([-.07, .02, 0], [-.088, -.055, .01], .028, .012, 0x6d5074), c([.07, .02, 0], [.088, -.055, .01], .028, .012, 0x6d5074), e([-.028, -.097, .04], [.022, .012, .028], 0xf0a030, { poil: .002 }), e([.028, -.097, .04], [.022, .012, .028], 0xf0a030, { poil: .002 })] });

  /* 5 · le galet aux yeux cousus (un bouton de travers, un point de croix) */
  p('galet', 'Galet aux yeux cousus', 147, { cou: [0, -.03, 0],
    pts: [[0, 0, 0, .07, .6], [0, .025, .02, .05, .6], [-.08, -.01, 0, .04, .6], [.08, -.01, 0, .04, .6], [0, .085, 0, .012, .2, 1]],
    parts: [e([0, 0, 0], [.118, .07, .088], (x, y, z) => h3(Math.floor(x * 120), Math.floor(y * 120), Math.floor(z * 120)) > .88 ? 0xe8dfd0 : y > .03 + .015 * Math.sin(x * 40) ? 0x8f9a96 : 0x74807f, { poil: .004 }),
      croix(-.038, .022, .089, .015, 0x241a26), tor([.04, .025, .081], .013, .005, 0xc8503c, { tete: 1, poil: 0, brille: .5 }), e([.04, .025, .08], [.012, .012, .004], 0x3a2030, { tete: 1, poil: 0, brille: .6 }),
      t([[-.018, -.014, .087], [0, -.022, .089], [.02, -.012, .087]], .0028, .0028, 0x2a2028, FIL), t([[0, .068, 0], [.004, .095, 0], [-.012, .11, 0]], .004, .003, 0x5c9a4a, FIL), e([-.02, .114, 0], [.017, .006, .01], 0x74b85a, { rz: .4 })] });

  /* 6 · la chaussette dragon : elle fait la morte */
  const ray = (x, y, z) => (Math.floor((y + z) * 34 + 40) % 2 ? 0x3f9a6a : 0xe8c24a);
  p('dragon', 'Chaussette dragon', 262, { role: 'morte',
    pts: [[0, -.015, -.01, .058, .35], [0, .05, .03, .05, .25], [0, -.055, -.085, .04, .2, 1], [-.06, -.04, .02, .026, .25, 1], [.01, .06, .1, .04, .25, 1]],
    parts: [t([[0, -.06, -.095], [0, -.03, -.035], [0, .02, .005], [0, .058, .03]], .04, .052, ray), c([0, .058, .03], [0, .055, .095], .052, .044, 0x3f9a6a, T), e([0, .036, .105], [.036, .01, .036], 0xd8343c, { tete: 1, poil: .003 }), t([[0, .03, .13], [0, .012, .16], [-.012, .01, .175]], .007, .004, 0xd8343c, { tete: 1, poil: 0 }),
      e([-.028, .112, .045], .021, 0xfff4e0, { tete: 1, poil: .002 }), e([.028, .112, .045], .021, 0xfff4e0, { tete: 1, poil: .002 }), yeux(.028, .115, .064, .0095),
      [0, 1, 2, 3].map((i) => c([0, .085 - i * .038, .005 - i * .035], [0, .125 - i * .04, -.015 - i * .038], .018, .002, 0xe8683a, i < 1 ? T : {})), e([-.012, .074, .123], .005, 0x1a3a28, { tete: 1, poil: 0 }), e([.012, .074, .123], .005, 0x1a3a28, { tete: 1, poil: 0 }),
      c([-.03, -.02, 0], [-.07, -.045, .025], .018, .018, 0xe8c24a), c([.03, -.02, 0], [.07, -.045, .025], .018, .018, 0xe8c24a)] });

  /* 7 · le mouton insomniaque : des cernes, des yeux grands ouverts */
  const laine = []; for (let i = 0; i < 38; i++) { const y = 1 - 2 * (i + .5) / 38, a = i * 2.39996, q = Math.sqrt(1 - y * y), z = Math.sin(a) * q; if (z > .62 && y > -.2) continue; laine.push(e([Math.cos(a) * q * .07, y * .062, z * .072 - .012], .03, 0xf4ecdf, { poil: .011 })); }
  p('mouton', 'Mouton insomniaque', 440, { role: 'cache',
    pts: [[0, 0, -.012, .075, .45], [0, .04, .07, .048, .45], [-.045, -.05, .065, .026, .25, 1], [.045, -.05, .065, .026, .25, 1], [0, -.03, -.09, .03, .3, 1]],
    parts: [e([0, 0, -.012], [.072, .064, .074], 0xf4ecdf, { poil: .011 }), laine, e([0, .035, .072], [.043, .05, .037], 0x4a3550, T), e([-.02, .052, .102], [.019, .021, .008], 0xfff8ee, { tete: 1, poil: 0 }), e([.02, .052, .102], [.019, .021, .008], 0xfff8ee, { tete: 1, poil: 0 }),
      yeux(.02, .052, .109, .0085), t([[-.036, .036, .102], [-.022, .028, .11], [-.008, .035, .11]], .0028, .0028, 0x8a6a9c, { tete: 1, poil: 0 }), t([[.008, .035, .11], [.022, .028, .11], [.036, .036, .102]], .0028, .0028, 0x8a6a9c, { tete: 1, poil: 0 }), e([0, .012, .11], [.008, .005, .004], 0xe9999b, { tete: 1, poil: 0 }),
      c([-.035, .055, .065], [-.085, .042, .065], .017, .01, 0x4a3550, T), c([.035, .055, .065], [.085, .042, .065], .017, .01, 0x4a3550, T), e([0, .085, .062], [.032, .022, .03], 0xf4ecdf, { tete: 1, poil: .011 }),
      c([-.04, -.04, .045], [-.046, -.07, .07], .017, .017, 0x4a3550), c([.04, -.04, .045], [.046, -.07, .07], .017, .017, 0x4a3550)] });

  /* 8 · l'escargot à coquille en ruban roulé */
  const spire = []; for (let s = -1; s < 2; s += 2) for (let i = 0; i < 26; i++) { const a = i * .42, R = .062 - i * .0022, a2 = a + .42, R2 = R - .0022; spire.push(c([s * .045, .03 + Math.sin(a) * R, -.02 + Math.cos(a) * R], [s * .045, .03 + Math.sin(a2) * R2, -.02 + Math.cos(a2) * R2], .0065, .0065, 0xf6dca0, { poil: .002 })); }
  p('escargot', 'Escargot', 294, {
    pts: [[0, .02, -.02, .075, .6], [0, .025, .085, .038, .35], [-.035, -.045, .06, .026, .35], [.035, -.045, .06, .026, .35], [.03, .12, .11, .018, .15, 1]],
    parts: [e([0, .03, -.022], [.052, .085, .085], 0xc86a4a, { poil: .006 }), spire, c([0, -.052, -.085], [0, -.048, .075], .024, .032, 0xb9d48a), c([0, -.045, .065], [0, .035, .095], .034, .037, 0xb9d48a, T),
      c([-.018, .06, .095], [-.035, .115, .11], .008, .006, 0xb9d48a, T), c([.018, .06, .095], [.035, .115, .11], .008, .006, 0xb9d48a, T), yeux(.036, .122, .113, .015), t([[-.015, .022, .13], [0, .015, .133], [.015, .022, .13]], .0026, .0026, 0x3a4a28, { tete: 1, poil: 0 }), joue(.026, .032, .124, .009)] });

  /* 9 · le kraken miniature aux huit chaussettes dépareillées */
  const SOC = [0xd8343c, 0x2f6fb0, 0xe8c24a, 0x3f9a6a, 0xf0ece0, 0x8a4a9c, 0xe8783a, 0x2a3a60], tent = [];
  for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4, x = Math.sin(a), z = Math.cos(a), col = SOC[i], c2 = SOC[(i + 4) % 8];
    tent.push(c([x * .03, -.02, z * .03], [x * .085, -.062, z * .085], .022, .018, col), c([x * .085, -.062, z * .085], [x * .125, -.062, z * .125], .018, .019, (X, Y, Z) => Math.floor(Math.hypot(X, Z) * 110) % 2 ? col : c2), e([x * .132, -.06, z * .132], .019, c2)); }
  p('kraken', 'Petit kraken aux huit chaussettes', 370, {
    pts: [[0, .015, 0, .065, .5], [0, .07, 0, .045, .35], [-.1, -.055, .05, .026, .12, 1], [.1, -.055, .05, .026, .12, 1], [-.05, -.055, -.1, .026, .12, 1], [.05, -.055, -.1, .026, .12, 1], [0, -.055, .11, .024, .14, 1]],
    parts: [e([0, .03, 0], [.064, .07, .06], 0x9a4f9e, T), e([0, .08, -.008], [.046, .045, .044], 0x9a4f9e, T), yeux(.025, .028, .055, .0145), e([0, -.003, .058], [.009, .011, .006], 0x3a1438, { tete: 1, poil: 0 }), joue(.043, .002, .048, .011), tent] });

  /* 10 · le blaireau : il se cache les yeux */
  const bl = (x, y, z) => { const d = Math.abs(Math.abs(x) - (.027 + (y - .078) * .22)); return d < .0165 && y > .047 && z < .093 ? 0x1c1824 : 0xf8f3e8; };
  p('blaireau', 'Blaireau', 220, { role: 'cache',
    pts: [[0, -.015, -.005, .075, .5], [0, .07, .025, .052, .45], [-.065, -.03, .055, .027, .25, 1], [.065, -.03, .055, .027, .25, 1], [0, -.05, -.095, .026, .25, 1]],
    parts: [e([0, -.018, -.005], [.076, .078, .07], 0x6c6874), e([0, -.028, .038], [.046, .052, .036], 0x2b2732), e([0, .07, .02], [.064, .056, .052], bl, { tete: 1, fin: 1 }), c([0, .062, .048], [0, .048, .1], .03, .015, 0xf8f3e8, T), [-1, 1].map((k) => t([[k * .017, .052, .092], [k * .024, .07, .074], [k * .03, .086, .06]], .009, .011, 0x1c1824, { tete: 1, poil: .004, nu: 0 })), e([0, .052, .112], [.014, .011, .009], 0x14101a, { tete: 1, poil: 0, brille: .8 }),
      e([-.029, .08, .073], [.012, .012, .006], 0xfff6e4, { tete: 1, oeil: .08, poil: 0 }), e([.029, .08, .073], [.012, .012, .006], 0xfff6e4, { tete: 1, oeil: .08, poil: 0 }), yeux(.029, .08, .08, .0085), e([-.05, .115, .012], [.02, .022, .012], 0xf6f0e4, T), e([.05, .115, .012], [.02, .022, .012], 0xf6f0e4, T), e([-.05, .115, .021], [.011, .013, .006], 0x24202c, T), e([.05, .115, .021], [.011, .013, .006], 0x24202c, T),
      c([-.05, .005, .02], [-.07, -.04, .062], .022, .024, 0x2b2732), c([.05, .005, .02], [.07, -.04, .062], .022, .024, 0x2b2732), e([-.045, -.085, .04], [.027, .02, .035], 0x2b2732), e([.045, -.085, .04], [.027, .02, .035], 0x2b2732), c([0, -.05, -.06], [0, -.05, -.11], .022, .014, 0xa8a2ac)] });

  /* 11 · la méduse à franges */
  const fr = []; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = Math.sin(a), z = Math.cos(a), n = i % 2 ? 4 : 3, pts = [[x * .066, .0, z * .066]]; for (let k = 1; k <= n; k++) pts.push([x * (.068 + k * .008) + z * .009 * (k % 2 ? 1 : -1), -k * .022, z * (.068 + k * .008) - x * .009 * (k % 2 ? 1 : -1)]); fr.push(t(pts, .008, .0045, i % 2 ? 0xffd6e8 : 0x9fe0e8)); }
  p('meduse', 'Méduse à franges', 587, {
    pts: [[0, .02, 0, .06, .4], [0, .075, 0, .045, .35], [-.075, -.055, 0, .025, .1, 1], [.075, -.055, 0, .025, .1, 1], [0, -.055, .075, .025, .1, 1], [0, -.055, -.075, .025, .1, 1]],
    parts: [e([0, .035, 0], [.082, .066, .078], (x, y) => y > .075 ? 0xd9a8f0 : 0xc48ae0, { tete: 1, poil: .005 }), tor([0, .0, 0], .065, .012, 0xffd6e8, {}), yeux(.027, .038, .074, .011), t([[-.01, .018, .078], [0, .012, .08], [.01, .018, .078]], .0026, .0026, 0x4a1e48, { tete: 1, poil: 0 }), joue(.048, .018, .066, .012), fr] });

  /* 12 · le Machin : la peluche ratée que personne ne prend jamais */
  p('machin', 'Le Machin', 175, { role: 'rate',
    pts: [[0, -.015, 0, .07, .35], [.012, .06, .01, .052, .25], [-.075, -.02, .02, .025, .2, 1], [.07, -.055, .04, .03, .2, 1], [-.045, .135, 0, .022, .12, 1]],
    parts: [e([-.004, -.02, 0], [.068, .072, .06], (x, y) => (x > .018 + y * .3 ? 0x9a7a4a : y < -.045 ? 0x6a8a7a : 0xc0a06a)), e([.014, .064, .008], [.064, .052, .052], (x, y) => (x < -.01 - (y - .06) ? 0xb06a58 : 0xc0a06a), T),
      e([-.014, .076, .054], .013, 0x120d14, { tete: 1, oeil: .076, poil: 0, brille: 1 }), e([-.018, .081, .066], .0035, 0xffffff, { tete: 1, oeil: .076, poil: 0, lueur: .6 }), e([.042, .064, .061], [.021, .021, .006], 0x2f6fb0, { tete: 1, poil: 0, brille: .5 }), tor([.042, .064, .067], .016, .0032, 0x7fb4e8, { tete: 1, poil: 0, brille: .5 }), e([.037, .068, .067], .0038, 0x120d14, { tete: 1, poil: 0 }), e([.047, .06, .067], .0038, 0x120d14, { tete: 1, poil: 0 }), c([.037, .068, .069], [.047, .06, .069], .0014, .0014, 0xf0e6d0, { tete: 1, poil: 0, nu: 1 }),
      t([[-.014, .038, .055], [-.002, .046, .06], [.012, .034, .062], [.028, .042, .055]], .003, .003, 0x3a1e18, { tete: 1, poil: 0 }), t([[-.028, .105, .02], [-.052, .15, .006], [-.085, .13, 0]], .018, .01, 0xc0a06a, T), c([.052, .105, 0], [.065, .122, 0], .018, .012, 0x9a7a4a, T),
      c([-.045, 0, .01], [-.095, -.035, .025], .018, .016, 0xb06a58), c([.035, -.03, .02], [.075, -.066, .048], .022, .022, 0x6a8a7a), c([-.03, -.06, .025], [-.042, -.088, .05], .02, .022, 0xc0a06a),
      [0, 1, 2, 3].map((i) => c([.012 + i * .002, -.05 + i * .022, .056 + (i % 3) * .003], [.034 + i * .002, -.04 + i * .022, .052], .0026, .0026, 0x2a1a14, FIL))] });

  /* les coutures de chacune : ce qui dit « cousue à la main » quand on s'approche */
  const CR = 0xfff0c8, SOMBRE = 0x4a2a30, OR = 0xffd878;
  const coud = (id, ...x) => L.find((d) => d.id === id).parts.push(...x.flat());
  coud('dinde', couture([0, 0, -.01], [.084, .075, .096], 'x', 0, .9, 2.9, SOMBRE), couture([0, .045, .065], [.062, .056, .052], 'x', 0, 1.1, 2.6, SOMBRE, T), couture([0, 0, -.01], [.084, .075, .096], 'z', .35, -.9, .7, CR));
  coud('nouk', couture([0, -.012, 0], [.096, .076, .092], 'x', -.25, .2, 2.4, 0xffe0b0));
  coud('nouk2', couture([0, -.012, 0], [.096, .076, .092], 'x', -.25, .2, 2.4, 0xc8d8ff));
  coud('baleine', couture([0, 0, .02], [.094, .082, .12], 'z', .1, -.5, 3.65, CR), couture([0, 0, .02], [.094, .082, .12], 'x', 0, .5, 2.7, CR), couture([0, 0, .02], [.094, .082, .12], 'y', -.22, -.6, 3.75, SOMBRE), couture([0, 0, .02], [.094, .082, .12], 'z', .62, .15, 2.99, CR), couture([0, 0, .02], [.094, .082, .12], 'x', .6, -.2, 2.6, CR), couture([0, 0, .02], [.094, .082, .12], 'x', -.6, -.2, 2.6, CR));
  coud('chouette', couture([0, -.022, .036], [.052, .062, .04], 'z', .25, 0, 6.28, SOMBRE), couture([-.01, -.01, 0], [.076, .09, .068], 'z', .45, 2.4, 3.9, CR), couture([.01, -.01, 0], [.076, .09, .068], 'z', .45, -.76, .74, CR));
  coud('galet', couture([0, 0, 0], [.118, .07, .088], 'y', -.28, -.3, 3.45, CR), couture([0, 0, 0], [.118, .07, .088], 'x', .45, .2, 1.9, SOMBRE));
  coud('dragon', couture([0, .058, .062], [.053, .053, .05], 'x', .55, -.2, 2.4, CR, T), couture([0, .058, .062], [.053, .053, .05], 'x', -.55, -.2, 2.4, CR, T));
  coud('mouton', couture([0, .035, .072], [.043, .05, .037], 'x', 0, -1.2, .3, CR, T));
  coud('escargot', couture([0, .03, -.022], [.052, .085, .085], 'x', 0, -.2, 3.3, CR), couture([0, .03, -.022], [.052, .085, .085], 'z', .35, .2, 2.9, CR));
  coud('kraken', couture([0, .03, 0], [.064, .07, .06], 'x', .5, -.1, 1.9, OR, T), couture([0, .08, -.008], [.046, .045, .044], 'x', 0, .5, 2.6, OR, T), couture([0, .03, 0], [.064, .07, .06], 'x', -.5, -.1, 1.9, OR, T));
  coud('blaireau', couture([0, -.018, -.005], [.076, .078, .07], 'z', .45, -.2, 1.3, CR), couture([0, -.018, -.005], [.076, .078, .07], 'z', .45, 1.85, 3.35, CR), couture([0, -.028, .038], [.046, .052, .036], 'x', 0, -.9, 1, CR), couture([0, .07, .02], [.062, .054, .05], 'x', 0, 1.1, 2.6, SOMBRE, T));
  coud('meduse', couture([0, .035, 0], [.082, .066, .078], 'x', .42, -.2, 2.5, CR, T), couture([0, .035, 0], [.082, .066, .078], 'x', -.42, -.2, 2.5, CR, T));
  coud('machin', couture([-.004, -.02, 0], [.068, .072, .06], 'x', .25, -.9, 1.3, SOMBRE), couture([.014, .064, .008], [.064, .052, .052], 'x', -.12, -.1, 2.4, SOMBRE, T), couture([-.004, -.02, 0], [.068, .072, .06], 'y', -.4, .1, 2.6, CR));

  /* les cousines : même patron, autre étoffe */
  const teindre = (hex, h, pale) => { let R = (hex >> 16) / 255, G = (hex >> 8 & 255) / 255, B = (hex & 255) / 255; const M = Math.max(R, G, B), m = Math.min(R, G, B), l = (M + m) / 2, d = M - m;
    if (pale !== undefined && l > .8) { return (Math.round(255 * Math.min(1, R * 1.0)) << 16) | (Math.round(255 * G * .74) << 8) | Math.round(255 * B * .86); }
    if (d < .12 || l < .16) return hex; const sat = d / (1 - Math.abs(2 * l - 1)); let t = M === R ? ((G - B) / d + 6) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4; t = (t / 6 + h) % 1;
    const C = (1 - Math.abs(2 * l - 1)) * sat, X = C * (1 - Math.abs((t * 6) % 2 - 1)), o = l - C / 2, i = Math.floor(t * 6), v = [[C, X, 0], [X, C, 0], [0, C, X], [0, X, C], [X, 0, C], [C, 0, X]][i % 6];
    return (Math.round((v[0] + o) * 255) << 16) | (Math.round((v[1] + o) * 255) << 8) | Math.round((v[2] + o) * 255); };
  const cousine = (id, h, voix, pale) => { const d = L.find((x) => x.id === id), t = (c) => typeof c === 'function' ? (x, y, z) => teindre(c(x, y, z), h, pale) : teindre(c, h, pale);
    L.push({ ...d, id: id + '2', nom: d.nom + ', la cousine', voix: d.voix * voix, parts: d.parts.map((a) => ({ ...a, c: t(a.c) })) }); };
  cousine('baleine', .45, 1.2); cousine('kraken', .62, 1.15); cousine('meduse', .6, .85); cousine('mouton', .55, 1.18, 1); cousine('escargot', .62, 1.12); cousine('dinde', .87, .9); cousine('chouette', .68, 1.1);

  /* tout le monde un tiers plus grand */
  const K = PI.TAILLE = 1.32, fois = (v) => v.map((x) => x * K);
  for (const d of L) {
    d.cou = fois(d.cou); d.pts = d.pts.map((q) => [...fois(q.slice(0, 4)), q[4], q[5]]);
    d.parts = d.parts.map((a) => { const b = { ...a, poil: (a.poil === undefined ? .0085 : a.poil) * 1.2 };
      for (const k of ['p', 'a', 'b']) if (a[k]) b[k] = fois(a[k]); if (a.f === 'e') b.s = fois(a.s); for (const k of ['ra', 'rb', 'R', 'r', 'oeil']) if (a[k] !== undefined) b[k] = a[k] * K;
      if (typeof a.c === 'function') { const f = a.c; b.c = (x, y, z) => f(x / K, y / K, z / K); } return b; });
  }
  PI.PELUCHES = L;
})(typeof window !== 'undefined' ? window : globalThis);

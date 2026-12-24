/* L’Orchestre impossible · les partitions du petit concert.
   « Le Bal des impossibles » : deux minutes écrites pour ce module. « Mon beau sapin » : air traditionnel allemand (O Tannenbaum), arrangé ici.
   Tout est écrit en degrés de la gamme majeure (0 = tonique du milieu, 7 = une octave plus haut), les temps en pulsations.
   Une ligne : « degré[/durée] », « . » = silence, « ! » = accent, « , » = plus doux.  Équilibre et justesse : node essais-concert.mjs. */
'use strict';
(function () {
  const W = typeof window !== 'undefined' ? window : globalThis, LU = W.LU = W.LU || {};

  /** un pupitre : ses notes, ses gestes ; g = force de base, dec = octave ou transposition, court = part de la durée qui sonne */
  function pupitre(id, B, retard) {
    const E = [], P = {
      id, E,
      /** ligne mélodique à partir de la pulsation t0 */
      ligne(t0, texte, o) {
        o = o || {}; let t = t0; const g = o.g == null ? .5 : o.g, court = o.court || .92;
        for (const m of texte.trim().split(/\s+/)) {
          if (m === '|') continue;
          const q = /^(-?\d+|\.)(?:\/([\d.]+))?([!,]*)$/.exec(m), d = q[2] ? +q[2] : 1;
          if (q[1] !== '.') {
            const temps = t - Math.floor(t / (o.mesure || 4)) * (o.mesure || 4), appui = temps < .01 ? .07 : temps % 1 > .01 ? -.05 : 0;
            let f = g + appui + (q[3].includes('!') ? .16 : 0) - (q[3].includes(',') ? .14 : 0); if (o.monte) f += o.monte * (t - t0) / 16;
            P.note(t, +q[1] + (o.dec || 0), d * court, f, o.plus);
          }
          t += d;
        }
        return P;
      },
      note(t, degre, d, force, plus) { E.push({ t: t * B + (retard || 0), e: Object.assign({ type: 'note', degre, force: Math.round(Math.max(.05, Math.min(1, force)) * 1000) / 1000, duree: Math.round(d * B * 1000) / 1000 }, plus) }); return P; },
      /** un accord par mesure ou demi-mesure : [t, durée, [degrés]] */
      accords(L, g, o) { o = o || {}; for (const [t, d, n] of L) n.forEach((x, i) => P.note(t + i * (o.egrene || 0), x + (o.dec || 0), d * (o.court || .96) - i * (o.egrene || 0), g * (1 - .04 * i), o.plus && o.plus[i])); return P; },
      geste(t, e) { E.push({ t: t * B, e }); return P; },
      fin() { E.sort((a, b) => a.t - b.t); return { id, evts: E }; }
    };
    return P;
  }

  /* ═════════ LE BAL DES IMPOSSIBLES ═════════  ré majeur, 104 à la noire
     0 on s'accorde · 16 l'arche expose l'air · 48 la boîte le reprend, les cailloux font la rythmique, le Grognon s'impatiente
     · 80 LA GAFFE, seul, dans le silence · 94 les ombres consolent · 126 la rouleuse et le manège dansent · 158 tous · 190 la fin, et la dernière note au Grognon */
  function bal() {
    const B = 60 / 104, p = {}, de = (id, r) => p[id] || (p[id] = pupitre(id, B, r));
    const AIR = '7/.5 9/.5 11 9/.5 11/.5 12 | 11/1.5 9/.5 7/2 | 10/.5 12/.5 14 12/.5 10/.5 12 | 11/1.5 10/.5 8/2 | 7/.5 9/.5 11 9/.5 11/.5 12 | 14/1.5 13/.5 12 11 | 10 12/.5 10/.5 8 6 | 7/3 .';
    /* I vi IV V · I vi ii-V I */
    const HARMO = [[0, 4, [0, 2, 4]], [4, 4, [-2, 0, 2]], [8, 4, [-4, -2, 0]], [12, 4, [-3, -1, 1]], [16, 4, [0, 2, 4]], [20, 4, [-2, 0, 2]], [24, 2, [1, 3, 5]], [26, 2, [-3, -1, 1]], [28, 4, [0, 2, 4]]];
    const deplace = (t0, L, dec) => L.map(([t, d, n]) => [t + t0, d, n.map((x) => x + (dec || 0))]);
    const oumpah = (P, t0, g, fin) => { for (const [t, d, n] of HARMO) for (let k = 0; k < d; k += 2) { if (fin && t + k >= fin) break; P.note(t0 + t + k, n[0] + (n[0] > 0 ? -7 : 0) + (k ? 4 : 0) - (k && n[0] + 4 > 1 ? 7 : 0), .7, g + (k ? -.06 : .04)); } };
    const pah = (P, t0, g, dec, o) => { for (const [t, d, n] of HARMO) for (let k = 1; k < d; k += 2) n.slice(1).forEach((x) => P.note(t0 + t + k, x + dec, .3, g, o)); };

    /* — on s'accorde : la quinte aux verres, des gouttes de cloche, une méduse — */
    const V = de('verres'), C = de('carillon'), A = de('arche'), M = de('orage'), X = de('boite'), G = de('galets'), T = de('grognon', .012), O = de('ombres'), R = de('rouleuse'), J = de('manege'), F = de('grimace');
    V.accords([[0, 8, [4]], [4, 8, [7]], [8, 7.5, [11]]], .24);
    C.ligne(2, '14/3, 18/3, 16/2, 14/2 21/4,', { g: .24 });
    M.note(6, 4, 6, .3).note(12, 1, 3.6, .3);
    A.ligne(13, '4/.5 6/.5 8/.5 10/.5 11', { g: .34 });
    /* — l'air, pincé, avec deux doigts de basse — */
    A.ligne(16, AIR, { g: .58 }); for (const [t, d, n] of HARMO) { A.note(16 + t, n[0] < -2 ? n[0] + 7 - 7 : n[0], 1.6, .34); if (d > 2) A.note(18 + t, n[2], 1.4, .26); }
    V.accords([[24, 7.5, [5]], [32, 7.5, [4]], [40, 3.6, [3]], [44, 3.4, [4]]], .17);
    C.ligne(46, '18/.5, 21/2,', { g: .26 });
    /* le Grognon s'essaie. Personne ne relève. */
    T.geste(30.5, { type: 'dit', n: [[0, .16, -3, .5, .1, .4, .3, .1]] });
    G.geste(31, { type: 'acte', g: 4, act: 'regarde', v: 0 });
    /* — la boîte reprend l'air une octave plus haut, les cailloux font poum-tchac — */
    X.ligne(48, AIR, { g: .52, dec: 7 });
    HARMO.forEach(([t, d, n]) => { for (let k = 0; k < d; k += 2) { G.note(48 + t + k, n[0] + (k ? (n[0] + 4 > 3 ? -3 : 4) : 0), .42, .74, { g: 0, dit: ['b', 'ô'] }); G.note(49 + t + k, n[2], .22, .62, { g: 2, dit: ['p', 'a'] }); G.note(49 + t + k, n[1], .22, .56, { g: 1, dit: ['t', 'è'] }); } });
    G.note(51.5, 14, .3, .5, { g: 3, dit: ['p', 'i'] }).note(59.5, 14, .3, .5, { g: 3, dit: ['p', 'i'] }).note(67.5, 14, .3, .5, { g: 3, dit: ['p', 'i'] });
    A.ligne(48, '0/.5 2/.5 4/.5 2/.5 0/.5 2/.5 4 | -2/.5 0/.5 2/.5 0/.5 -2/.5 0/.5 2 | -4/.5 -2/.5 0/.5 -2/.5 -4/.5 -2/.5 0 | -3/.5 -1/.5 1/.5 -1/.5 -3/.5 -1/.5 1 | 0/.5 2/.5 4/.5 2/.5 0/.5 2/.5 4 | -2/.5 0/.5 2/.5 0/.5 -2/.5 0/.5 2', { g: .30, dec: 7 });
    T.geste(63.5, { type: 'dit', n: [[0, .14, -3, .55, .1, .4, .4, .1], [.2, .16, 0, .6, .2, .4, .4, 0]] });
    /* la phrase reste en l'air sur la dominante… */
    V.accords([[72, 5, [1, 6]]], .24); C.ligne(76, '14/.5 16/.5 18/.5 20/.5', { g: .3 });
    /* — LA GAFFE — il entre seul, un temps trop tôt, un demi-ton à côté, très content ; puis comprend — */
    T.geste(80.5, { type: 'dit', colere: .1, n: [[0, .50, 0, .85, .15, .25], [.52, .28, 2, .9, .15, .25], [.82, 1.25, 4, 1, .16, .35, 0, 0], [2.10, .30, 3, .55, -.2, .6, .2, .5], [2.44, .30, 1, .42, -.25, .7, .4, .7], [2.78, .9, -3, .34, -.32, .85, .5, .98]] });
    for (let g = 0; g < 5; g++) G.geste(82 + g * .12, { type: 'acte', g, act: 'sursaute' });
    /* 87 : un vrai silence. Puis les cailloux se passent la bourde. */
    G.geste(86.6, { type: 'acte', g: 3, act: 'regarde', v: 1 }).note(88, 7, .22, .8, { g: 3, dit: ['p', 'o'] }).note(88.5, 9, .2, .8, { g: 3, dit: ['p', 'o'] }).note(89, 11, .7, .9, { g: 3, dit: ['p', 'ou'] });
    G.geste(89.6, { type: 'acte', g: 1, act: 'regarde', v: 3 }).note(90, 4, .2, .85, { g: 1, dit: ['n', 'è'] }).note(90.5, 6, .2, .85, { g: 1, dit: ['n', 'è'] }).note(91, 8, .6, .92, { g: 1, dit: ['n', 'è'] });
    for (let i = 0; i < 6; i++) G.note(91.8 + i * .22, [11, 9, 11, 9, 7, 9][i], .12, .7, { g: 3, dit: ['h', 'i'] }).note(91.86 + i * .22, [4, 2, 4, 2, 0, 2][i], .12, .66, { g: 2, dit: ['h', 'a'] });
    T.geste(93.1, { type: 'dit', n: [[0, .42, -3, .5, -.3, .95, .6, .9]] });
    G.note(94.1, -7, 1.2, .4, { g: 0, dit: ['h', 'm'] });
    /* — les ombres consolent : en si mineur, longues, deux voix et une basse de méduses — */
    const b = 96;
    O.ligne(b, '12/2 14 13 | 13/2 11 9 | 10/2 12 11 | 11/3 9 | 10/2 12 14 | 14/2 12/2 | 12/2 13/2 | 11/3.6 .', { g: .60, court: 1 });
    O.ligne(b, '7/4 | 6/4 | 5/4 | 7/4 | 8/4 | 9/4 | 7/2 8/2 | 8/3.6 .', { g: .40, court: .98 });
    M.accords([[b, 4, [-2, 5]], [b + 4, 4, [2, 4]], [b + 8, 4, [3, 0]], [b + 12, 4, [0, 4]], [b + 16, 4, [1, 5]], [b + 20, 4, [-2, 2]], [b + 24, 2, [3]], [b + 26, 2, [1]], [b + 28, 3.6, [-3, 4]]], .34, { court: 1 });
    C.ligne(b + 2, '18/4 20/4 19/4 18/4 17/4 18/4 20/4 15/2', { g: .36 });
    /* il écoute. On lui gratte le front. Il renifle. */
    for (let k = 0; k < 14; k++) T.geste(b + 9 + k * .32, { type: 'caresse', v: 1.2, x: Math.round(Math.sin(k) * 40) / 100 });
    T.geste(b + 15.4, { type: 'dit', humeur: .3, n: [[0, .5, 4, .34, 0, 0, .8, .3]] });
    A.ligne(b + 28.5, '4/.5 6/.5 8/.5 10/.5 11/.5 13/.5 15/.5', { g: .4, monte: .6 });
    /* — la rouleuse danse, le manège répond dans les trous, le Grognon tient enfin la basse, à l'heure — */
    const e = 128;
    R.ligne(e, '14/.5! 16/.5 18/.5 16/.5 14/.5 11/.5 14! | 12/.5 14/.5 16/.5 14/.5 12 . | 10/.5! 12/.5 14/.5 17/.5 16/.5 14/.5 12! | 11/.5 13/.5 15/.5 13/.5 11 . | 14/.5! 16/.5 18/.5 16/.5 14/.5 11/.5 14! | 12/.5 14/.5 16/.5 18/.5 19 18 | 17/.5 15/.5 12/.5 15/.5 13/.5 11/.5 8/.5 6/.5 | 7/2!', { g: .6 });
    J.ligne(e, '. . . . | . . . 19/.5 21/.5 | . . . . | . . . 18/.5 20/.5 | . . . . | . . . . | . . . . | . 14/.25 16/.25 18/.25 21/.25 23!', { g: .66 });
    J.accords([[e + 8, 4, [10, 14]], [e + 16, 4, [14, 16]], [e + 20, 4, [12, 16]]], .36);
    oumpah(T, e, .70); pah(A, e, .36, 7);
    T.geste(e + 30.6, { type: 'caresse', v: 1, x: 0 });
    /* — tous — */
    const f = 160;
    F.ligne(f, AIR, { g: .56 }); T.ligne(f, AIR, { g: .55, dec: -7, court: .9 });
    X.ligne(f, '14/.5 18/.5 16/.5 18/.5 14/.5 18/.5 16/.5 18/.5 | 12/.5 16/.5 14/.5 16/.5 12/.5 16/.5 14/.5 16/.5 | 10/.5 14/.5 12/.5 14/.5 10/.5 14/.5 12/.5 14/.5 | 11/.5 15/.5 13/.5 15/.5 11/.5 15/.5 13/.5 15/.5 | 14/.5 18/.5 16/.5 18/.5 14/.5 18/.5 16/.5 18/.5 | 12/.5 16/.5 14/.5 16/.5 12/.5 16/.5 14/.5 16/.5 | 15/.5 17/.5 19/.5 17/.5 13/.5 15/.5 18/.5 20/.5 | 21 18 14 .', { g: .34 });
    pah(A, f, .42, 7); HARMO.forEach(([t, d, n]) => A.note(f + t, n[0], 1.5, .46));
    G.accords(deplace(f, HARMO, 0).map(([t, d, n]) => [t, d, [n[0], n[1], n[2]]]), .5, { plus: [{ g: 0, dit: ['b', 'ô'] }, { g: 1, dit: ['l', 'a'] }, { g: 2, dit: ['l', 'a'] }] });
    C.ligne(f, '14/4! 19/4 17/4 18/4 21/4! 19/4 15/2 18/2 21/3', { g: .34 });
    R.ligne(f + 3, '16/.5 18/.5 | . . . 16/.5 14/.5 | . . . 17/.5 19/.5 | . . . 15/.5 13/.5 | . . . 18/.5 16/.5 | . . . 19/.5 18/.5', { g: .5 });
    /* — la fin : on ralentit, on retient l'accord… et la dernière note est pour lui. Juste. — */
    const z = 192;
    A.ligne(z, '10/.5 12/.5 14/1.5 12/.5 10/.5 | 11/.5 9/.5 7', { g: .44 }); O.accords([[z, 3.6, [10, 7]], [z + 4, 4, [9, 4]]], .44);
    V.accords([[z + 1, 6.8, [7, 4]]], .17); M.accords([[z, 3.6, [3]], [z + 4, 3.6, [0]]], .3);
    C.ligne(z + 5, '18/.5 21/.5 23/2', { g: .28 });
    /* z + 8,6 : silence. Tout le monde le regarde. */
    for (let g = 0; g < 4; g++) G.geste(z + 9 + g * .1, { type: 'acte', g, act: 'regarde', v: 4 });
    T.geste(z + 11, { type: 'dit', humeur: .2, n: [[0, 2.1, 0, .62, 0, 0, .5, 0]] });
    G.accords([[z + 13, 2.6, [0, 2, 4, 14]]], .46, { egrene: .06, plus: [{ g: 0, dit: ['m', 'ô'] }, { g: 1, dit: ['m', 'a'] }, { g: 2, dit: ['m', 'a'] }, { g: 3, dit: ['m', 'a'] }] });
    X.ligne(z + 13.5, '14/.25 16/.25 18/.25 21', { g: .34 }); C.note(z + 14.4, 21, 3, .3).note(z + 14.8, 25, 3, .24);
    V.accords([[z + 13, 2.4, [7]]], .17);
    G.note(z + 17, 14, .16, .5, { g: 3, dit: ['p', 'i'] });

    const v = (t, id) => ({ t: t * B, id });
    return {
      cle: 'bal', titre: 'Le Bal des impossibles', gamme: { tonique: 2, nom: 'majeure' }, duree: (z + 21) * B, pulsation: B, sections: { accord: [0, 16], air: [16, 48], boite: [48, 80], gaffe: [80, 96], ombres: [96, 128], danse: [128, 160], tous: [160, 192], fin: [192, 211] },
      vues: [v(0, 'verres'), v(12.4, 'arche'), v(40, 'verres'), v(47, 'boite'), v(56, 'galets'), v(72, 'carillon'), v(79, 'grognon'), v(87, 'galets'), v(93, 'grognon'), v(95.4, 'ombres'), v(104.6, 'grognon'), v(112, 'orage'), v(120, 'ombres'), v(127, 'rouleuse'), v(138.6, 'manege'), v(144, 'grognon'), v(151, 'rouleuse'), v(157, 'manege'), v(159.6, 'atelier'), v(166, 'grimace'), v(174, 'boite'), v(180, 'arche'), v(186, 'atelier'), v(192, 'arche'), v(200, 'grognon'), v(205, 'galets')],
      musiciens: Object.values(p).map((q) => q.fin())
    };
  }

  /* ═════════ MON BEAU SAPIN ═════════  à trois temps, 100 à la noire : la boîte seule, puis les cailloux, puis tous, et le Grognon oublie la fin */
  function sapin() {
    const B = 60 / 100, p = {}, de = (id, r) => p[id] || (p[id] = pupitre(id, B, r));
    const A1 = '7/.75 7/.25 7/1.5 8/.5 | 9/.75 9/.25 9/1.5 9/.5 | 8/.5 9/.5 10 6 | 8 7';
    /* la levée d'une noire, puis A (4) A (4) pont (4) A (4) : 16 mesures à trois temps */
    const H = [[0, 3, [0, 2, 4]], [3, 3, [0, 2, 4]], [6, 2, [1, 3, 5]], [8, 1, [-3, -1, 1]], [9, 3, [0, 2, 4]]], HP = [[0, 3, [0, 2, 4]], [3, 3, [-3, 1, 3]], [6, 3, [-3, 1, 3]], [9, 3, [0, 2, 4]]];
    const valse = (P, t0, L, g, dec) => { for (const [t, d, n] of L) for (let k = 0; k < d; k++) { if (k === 0) P.note(t0 + t, n[0] + dec, .8, g + .06); else n.slice(1).forEach((x) => P.note(t0 + t + k, x + dec, .4, g - .08)); } };
    const X = de('boite'), G = de('galets'), T = de('grognon', .012), A = de('arche'), V = de('verres'), C = de('carillon'), F = de('grimace'), O = de('ombres'), R = de('rouleuse');
    /* premier couplet : la boîte, presque seule ; au pont, l'arche ; au retour, les cailloux */
        const couplet = (P, t0, o) => {   // A, A, pont, A ; chaque A commence par sa levée
      const L = (t, txt) => P.ligne(t, txt, Object.assign({ mesure: 1e9 }, o));
      for (const k of [0, 12, 36]) { L(t0 + k - 1, '4'); L(t0 + k, A1); }
      L(t0 + 23.5, '11/.5 | 11/.5 9/.5 12/1.5 11/.5 | 11/.5 10/.5 10/1.5 10/.5 | 10/.5 8/.5 11/1.5 10/.5 | 10/.5 9/.5 9');
    };
    const u = 2.5;
    couplet(X, u, { g: .5, dec: 7 });
    for (const k of [12, 36]) valse(A, u + k, H, .36, 0); valse(A, u + 24, HP, .36, 0);
    V.accords([[u, 5.6, [4]], [u + 6, 5, [7]], [u + 24, 5.6, [5]], [u + 30, 5, [4]]], .17);
    C.ligne(u + 11, '18/.5, 21/.5,', { g: .24 }).ligne(u + 23, '18/.5, 21/.5,', { g: .24 }).ligne(u + 47, '18/.5 21/.5', { g: .3 });
    for (const [t, d, n] of H.map(([t, d, n]) => [t + u + 36, d, n])) n.forEach((x, i) => G.note(t, x, d * .94, .44, { g: i, dit: [['m', 'ô'], ['m', 'ou'], ['m', 'ou']][i] }));
    /* second couplet : les grimaces chantent, le Grognon double, fier */
    const w = u + 48;
    couplet(F, w, { g: .56 });
    for (const k of [12, 36]) { T.ligne(w + k - 1, '4', { g: .5, dec: -7 }); T.ligne(w + k, k === 36 ? '7/.75 7/.25 7/1.5 8/.5 | 9/.75 9/.25 9/1.5 9/.5 | 8/.5 9/.5 10 6' : A1, { g: .66, dec: -7, mesure: 1e9 }); }
    for (const k of [0, 12]) valse(A, w + k, H, .40, 0); valse(A, w + 24, HP, .4, 0); valse(A, w + 36, H.slice(0, 4), .4, 0);
    for (const [k, L] of [[0, H], [12, H], [24, HP], [36, H.slice(0, 4)]]) for (const [t, d, n] of L) { n.forEach((x, i) => G.note(w + k + t, x, d * .94, .46, { g: i, dit: [['b', 'ô'], ['l', 'a'], ['l', 'a']][i] })); if (d === 3) R.ligne(w + k + t + 1, `${n[2] + 14}/.5 ${n[1] + 14}/.5 ${n[2] + 14}`, { g: .44, mesure: 1e9 }); }
    O.ligne(w + 24, '11/3 | 10/3 | 8/3 | 9/3', { g: .44, mesure: 1e9 });
    C.ligne(w, '21/6 18/5 21/7, 18/6 19/6 17/6 21/6', { g: .28 });
    /* « ta verdu… » : il a oublié. On attend. Il cherche. Un caillou lui souffle. */
    const q = w + 45;
    T.geste(q + .1, { type: 'dit', n: [[.1, .2, 1, .5, -.3, .5, .3, .6], [1.0, .18, -1, .4, -.35, .7, .4, .7]] });
    for (let g = 0; g < 4; g++) G.geste(q + .6 + g * .1, { type: 'acte', g, act: 'regarde', v: 4 });
    G.note(q + 3.2, 8, .3, .34, { g: 3, dit: ['p', 'i'] }).note(q + 3.7, 7, .5, .34, { g: 3, dit: ['p', 'ou'] });
    T.geste(q + 5.4, { type: 'dit', humeur: .3, n: [[0, .56, 1, .7, 0, 0], [.6, 1.9, 0, .8, 0, 0, .3, 0]] });
    const y = q + 6.4; G.accords([[y, 3, [0, 2, 4, 14]]], .5, { plus: [{ g: 0, dit: ['m', 'ô'] }, { g: 1, dit: ['d', 'a'] }, { g: 2, dit: ['d', 'a'] }, { g: 3, dit: ['d', 'a'] }] });
    X.ligne(y, '14/.25 16/.25 18/.25 21/.25 23/.25 25', { g: .42 }); A.accords([[y, 3, [0, 4, 7, 9]]], .5, { egrene: .06 }); C.note(y + .5, 21, 3, .34).note(y + 1, 25, 3, .3); V.accords([[y, 3, [7]]], .17); F.note(y, 9, 1.8, .5);
    const v = (t, id) => ({ t: t * B, id });
    return {
      cle: 'sapin', titre: 'Mon beau sapin', gamme: { tonique: 5, nom: 'majeure' }, duree: (y + 7) * B, pulsation: B, sections: { boite: [0, u + 11], arche: [u + 11, u + 35], cailloux: [u + 35, u + 47], grimaces: [w - 1, w + 11], tous: [w + 11, q], oubli: [q, y], fin: [y, y + 5] },
      vues: [v(0, 'boite'), v(u + 14, 'arche'), v(u + 23.4, 'boite'), v(u + 34.6, 'galets'), v(w - 1.4, 'grimace'), v(w + 11, 'grognon'), v(w + 20, 'rouleuse'), v(w + 23.4, 'ombres'), v(w + 32, 'atelier'), v(w + 40, 'grognon'), v(q + 2.4, 'galets'), v(q + 4.6, 'grognon'), v(y + .6, 'atelier')],
      musiciens: Object.values(p).map((k) => k.fin())
    };
  }

  const PIECES = { bal, sapin };
  /** la partition demandée, sans les musiciens absents ; null s'il en manque trop pour que ce soit encore de la musique */
  LU.partition = (cle, ids) => {
    const P = (PIECES[cle] || bal)();
    if (ids) { P.musiciens = P.musiciens.filter((m) => ids.includes(m.id)); P.vues = P.vues.filter((w) => w.id === 'atelier' || ids.includes(w.id)); if (P.musiciens.length < 5) return null; }
    return P;
  };
  LU.partitions = [{ cle: 'bal', titre: 'Le Bal des impossibles', dit: 'Deux minutes, onze musiciens, une gaffe.' }, { cle: 'sapin', titre: 'Mon beau sapin', dit: 'Traditionnel. Quelqu’un a oublié la fin.' }];
})();

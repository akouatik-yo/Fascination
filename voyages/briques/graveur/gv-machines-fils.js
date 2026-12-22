/* Le Graveur à deux mains — la table aux deux fils (GV.bancs.fils).
   Un pupitre incliné. La pointe, lestée, pend à deux cordes ; chacune passe dans un œil, sur une poulie de coin, descend le long
   du bord et s'enroule sur un tambour. Une poignée est serrée sur chaque brin : la tirer vers soi raccourcit sa corde, la
   pointe monte de ce côté. Longueur utile + brin = longueur constante. La position vient de GV.cine.fils, jamais du doigt. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x), melange = (a, b, k) => a + (b - a) * k, doux = (k) => { k = borne(k, 0, 1); return k * k * (3 - 2 * k); };
  // le pupitre : pente et biais choisis pour que le soleil du soir rase la feuille
  const PENTE = 36 * Math.PI / 180, BIAIS = 25 * Math.PI / 180, cp = Math.cos(PENTE), sp = Math.sin(PENTE), cb = Math.cos(BIAIS), sb = Math.sin(BIAIS);
  const EX = [cb, -sb, 0], EY = [cp * sb, cp * cb, sp], EN = [-sp * sb, -sp * cb, cp], O = [6, 36, 132];
  const BRIN = 212, COIN = [203, 215], RP = 9.2, TAMB = -176, HN = 15;      // les brins, les poulies de coin et leur gorge, les tambours ; hauteur des cordes
  const ZONE = [[-196, 130], [196, 214]];                                  // où les yeux peuvent se poser
  const NEUF = (p) => ({ G: p.G.map((g) => g.slice()), tambour: p.tambour || 14, rapport: (p.rapport || [1, 1]).slice(), depart: (p.depart || [0, 0]).slice(), gestes: [], boucle: null });

  function construire(A) {
    const { Maille, X, pieces: P } = GV.machines, B = {}, U = () => new Maille(), R = B.R = X.repere(O, EX, EY, EN);
    let m = P.meuble(U(), { cy: 70, ly: 372 });
    m.dans(R, () => {
      m.dalle(Maille.rect(0, 24, 238, 222, 12, 6), [[3, -22], [0, -19], [0, -7], [1.6, -4.4], [4, -3], [6, -3], [8, -4.2], [10, -4.2], [12, -3]], 'noyer', { matDessus: 'ronce' });
      P.filet(m, Maille.rect(0, 24, 222, 206, 8, 6), 1.5, -2.94, 'laiton'); P.filet(m, Maille.rect(0, 0, 131, 131, 4, 4), 2.6, -2.94, 'laiton'); P.filet(m, Maille.rect(0, 0, 125, 125, 3, 4), .8, -2.93, 'ebene');
      for (const s of [-1, 1]) {
        m.plan(s * BRIN - 1.7, -152, s * BRIN + 1.7, 200, -2.9, 'noir'); for (let k = 0; k <= 34; k++) { const y = -150 + k * 10, l = k % 5 ? 4 : 8, x = s * (BRIN - 6); m.plan(s > 0 ? x - l : x, y - .3, s > 0 ? x : x + l, y + .3, -2.9, 'laiton'); }
        // la poulie de coin
        m.dans(X.pos([s * COIN[0], COIN[1], 0]), () => { m.tour([[13, -3], [13, -1], [9, 0], [5, 1.4], [5, 9]], 32, 'laiton'); m.tour([[3, 9.5], [12, 9.6], [12.6, 10.4], [12.4, 11.6], [9.6, 13], [8.8, 14.6], [8.8, 15.6], [9.6, 17], [12.4, 18.4], [12.6, 19.6], [12, 20.4], [3, 20.6]], 40, 'laiton', { creux: false }); m.tour([[4.6, 20], [4.6, 22], [3.4, 23.6], [0, 24]], 24, 'acier'); });
        // les paliers du tambour
        for (const q of [-21, 21]) m.dans(X.repere([s * BRIN + q, TAMB, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]), () => m.dalle([[15, -3, 1, 0], [13, 6, .95, .3], [8, 17, .8, .6], [0, 21, 0, 1], [-8, 17, -.8, .6], [-13, 6, -.95, .3], [-15, -3, -1, 0]], [[.8, -2.6], [0, -1.8], [0, 1.8], [.8, 2.6]], 'laiton', { creux: false }));
        P.visse(m, s * 226, 236, -3, 3.4); P.visse(m, s * 226, -190, -3, 3.4);
      }
      m.boite(0, -134, -3, 128, 4.5, 8, 'noyer', { biseau: 2 });
    });
    // deux joues qui portent le pupitre, dans le plan vertical de la pente
    for (const s of [-1, 1]) m.dans(X.repere([O[0] + s * 176 * EX[0], O[1] + s * 176 * EX[1], -12], [sb, cb, 0], [0, 0, 1], [cb, -sb, 0]), () => { const h = (x) => O[2] + 12 + x * sp / cp - 22 / cp, a = -132, b = 176; m.dalle([[a, 0, -.6, -.8], [b, 0, .8, -.6], [b, h(b) - 14, 1, .2], [b - 16, h(b - 16), 0, 1], [a + 6, Math.max(9, h(a + 6)), -.6, .8], [a, 6, -1, 0]], [[1.4, -9], [0, -7.6], [0, 7.6], [1.4, 9]], 'noyer', { creux: false }); });
    P.encrier(m); B.table = A.ajouter('table', m, { fixe: true, ciel: true });
    B.feuille = A.ajouter('feuille', P.feuille(U()), { vif: true });
    m = U(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) m.dans(X.tourZ(Math.atan2(y, x), [x * 118, y * 118, 0]), () => { m.dalle([[13, 0, 1, 0], [11, 4, .7, .7], [4, 4.6, 0, 1], [-7, 2.6, -.4, .9], [-9, 0, -1, 0], [-7, -2.6, -.4, -.9], [4, -4.6, 0, -1], [11, -4, .7, -.7]], [[.5, -2], [0, -1.6], [0, .4], [.5, 1]], 'laiton', { creux: false }); P.visse(m, 6, 0, .9, 2.8); });
    B.pinces = A.ajouter('pinces', m, { fixe: true }); B.pinces.M = R;
    // les yeux : un anneau sur un pied moleté, qu'on déplace
    B.oeil = [0, 1].map((i) => { const m = U(); P.molette(m, [0, 0, -3], [0, 0, 1], 10.5, 8, 'laiton'); m.tour([[3.4, 5], [2.6, 7], [2.6, HN - 4.4]], 18, 'laiton'); const t = []; for (let k = 0; k <= 28; k++) { const a = k / 28 * TAU; t.push([0, 4.6 * Math.cos(a), HN + 4.6 * Math.sin(a)]); } m.tube(t, 1.35, 'laiton', 10); return A.ajouter('oeil' + i, m); });
    B.tambour = [0, 1].map((i) => { const m = U(); m.dans(X.repere([0, 0, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]), () => { m.tour([[4, -27], [4, -18], [17.4, -17.6], [18.4, -16.6], [18.4, -14.6], [17, -13.6], [12.4, -13], [12.4, 13], [17, 13.6], [18.4, 14.6], [18.4, 16.6], [17.4, 17.6], [4, 18], [4, 27]], 48, 'noyer'); for (let k = 0; k < 8; k++) m.tour([[12.4, -9.6 + k * 2.6], [14.4, -9.2 + k * 2.6], [15, -8.3 + k * 2.6], [14.4, -7.4 + k * 2.6], [12.4, -7 + k * 2.6]], 40, 'corde', { creux: false });
      for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; m.dans(X.pos([14.6 * Math.cos(a), 14.6 * Math.sin(a), s * 17.7]), () => m.tour(s > 0 ? [[1.5, 0], [1.5, .5], [0, .9]] : [[0, -.9], [1.5, -.5], [1.5, 0]], 10, 'laiton', { creux: false })); } P.molette(m, [0, 0, i ? 26 : -30], [0, 0, 1], 7.4, 5, 'laiton'); }); return A.ajouter('tambour' + i, m); });
    // le cliquet : relevé, la corde file ; baissé contre la joue, elle est bloquée (origine sur son axe)
    B.cliquet = [0, 1].map((i) => { const m = U(); m.dalle([[3.4, 5, 1, 0], [3.4, 24, .8, .3], [0, 31, 0, 1], [-3.4, 24, -.8, .3], [-3.4, 5, -1, 0], [-5, 0, -1, 0], [0, -5, 0, -1], [5, 0, 1, 0]], [[.4, -2], [0, -1.6], [0, 1.6], [.4, 2]], 'acier', { creux: false }); m.tour([[3.4, 1.8], [3.4, 3], [2, 4], [0, 4.2]], 16, 'laiton', { creux: false }); return A.ajouter('cliquet' + i, m); });
    // la poignée : une olive de noyer cerclée de laiton, à la taille d'un doigt
    B.poignee = [0, 1].map((i) => { const m = U(); m.dans(X.repere([0, 0, HN], [0, 0, 1], [1, 0, 0], [0, 1, 0]), () => { m.tour([[2, -38], [6, -37.4], [7.4, -35], [6.4, -32.6], [8, -31], [8.6, -28], [8, -26.4]], 32, 'laiton'); m.tour([[8.2, -26.6], [15, -23.6], [21.6, -15.6], [24.6, -5.4], [25, 0], [24.6, 5.4], [21.6, 15.6], [15, 23.6], [8.2, 26.6]], 44, 'noyer', { creux: false }); m.tour([[24.8, -2.8], [26.1, -2.4], [26.1, 2.4], [24.8, 2.8]], 44, 'laiton', { creux: false }); m.tour([[8, 26.4], [8.6, 28], [8, 31], [6.4, 32.6], [7.4, 35], [6, 37.4], [2, 38]], 32, 'laiton'); }); return A.ajouter('poignee' + i, m); });
    // cordes : un cylindre d'un millimètre de long, étiré par sa matrice
    B.corde = Array.from({ length: 8 }, (_, i) => { const m = U(), M = GV.matieres.M.corde.i, n = 8; for (let k = 0; k <= n; k++) { const a = k / n * TAU, c = Math.cos(a), s = Math.sin(a); for (const x of [0, 1]) m.sommet([x, c * 1.25, s * 1.25], [0, c, s], [1, 0, 0], a, x, M, 1); } for (let k = 0; k < n; k++) { const a = 2 * k; m.face(a, a + 2, a + 1); m.face(a + 1, a + 2, a + 3); } return A.ajouter('corde' + i, m, { double: true }); });
    // la pointe : une bague où s'accrochent les cordes, un lest en goutte, la plume au milieu
    m = U(); m.tour([[0, .05], [.35, .3], [1.2, 3.4], [1.9, 5.4], [1.9, 8]], 18, 'acier', { creux: false }); m.tour([[1.9, 8], [4.6, 8.4], [5.2, 9.6], [5.2, 11.6], [9.4, 12.4], [10.4, 13.4], [10.4, 16.6], [9.4, 17.6], [5.2, 18.4], [4.6, 21], [5.4, 23], [5.6, 27], [4.4, 30], [0, 31.4]], 40, 'laiton');
    m.dans(X.repere([0, -10, HN], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => m.tour([[1.6, 0], [1.6, 9], [3.4, 11], [6.8, 17], [9, 25], [9.2, 30], [7.6, 36], [4, 39.6], [0, 40.6]], 32, 'laiton')); B.pointe = A.ajouter('pointe', m);
    B.crochet = [0, 1].map((i) => { const m = U(), z = 17.8 + i * 1.7; m.tour([[5.4, z], [7.4, z + .2], [7.4, z + 1.4], [5.4, z + 1.6]], 26, 'acier', { creux: false }); m.tige([6.6, 0, z + .8], [13, 0, HN + 1.4], 1.1, 'acier', 10); return A.ajouter('crochet' + i, m); });
    B.decor = GV.machines.decor(A); return B;
  }

  function creer(hote, ctx) {
    ctx = ctx || {}; const Mc = GV.machines, { X, dot } = Mc, C = GV.cine, Fc = C.fils, N = ctx.noyau || GV.noyau;
    let B, p, l = [240, 240], suit = [null, null], bloque = [false, false], fixe = [0, 0], leve = false, levee = 0, demo = null, t = 0, rang = 0, phase = 'trace', tp = 0, suite = null, cadence = 1, pause = false, id = null, nom = '', bute = 0, passes = [], t0 = 0, pt = [0, 0], cste = [0, 0], touche = false, invite = 1, outilP = null; const moyV = [0, 0];
    const facade = (e) => ({ az: -BIAIS, el: Math.PI / 2 - PENTE - e }), sur = (x, y, z) => [0, 1, 2].map((i) => O[i] + x * EX[i] + y * EY[i] + (z || 0) * EN[i]);
    const vues = {
      machine: (r) => Object.assign(facade(r > 1 ? .20 : .10), { c: sur(0, r > 1 ? 20 : 26, 6), d: GV.camera.cadrer(r > 1 ? 500 : 486, r > 1 ? 470 : 500, r, .5), f: .5 }),
      feuille: (r) => Object.assign(facade(0), { c: sur(0, 0, 0), d: GV.camera.cadrer(258, 258, r, .46), f: .46 }),
      cote: (r) => ({ c: sur(0, 0, -10), az: -1.05, el: .42, d: GV.camera.cadrer(520, 470, r, .5) + 60, f: .5 }),
      atelier: (r) => ({ c: [0, 60, r > 1 ? -190 : -240], az: -.18, el: .34, d: GV.camera.cadrer(r > 1 ? 1060 : 930, r > 1 ? 1300 : 1330, r, .52) + (r > 1 ? 260 : 170), f: .52 }),
      pointe: (r) => ({ c: sur(moyV[0] * .85, moyV[1] * .85, 8), az: -.95, el: .62, d: GV.camera.cadrer(120, 120, r, .42), f: .42 }),
    };
    const S = Mc.socle(hote, ctx, { vues, vue: 'machine', expo: 1.42, trajet: [{ vue: 'machine', duree: 8, reste: 20 }, { vue: 'cote', duree: 8, reste: 15 }, { vue: 'feuille', duree: 7, reste: 18 }, { vue: 'pointe', duree: 7, reste: 15 }, { vue: 'atelier', duree: 9, reste: 14 }], mecanique, placer, viser, prendre, mener, lacher, toucher });
    if (!S) { hote.textContent = 'Cet appareil ne sait pas afficher la machine (WebGL 2 absent).'; return Mc.vide(); }
    const A = S.A, cam = S.cam, dire = S.dire; B = construire(A);

    /* ── les longueurs ── */
    const caler = () => { const m = Fc.longueurs(p, 0, 0); cste = [20 - m[0], 20 - m[1]]; };                    // la poignée est à mi-course quand la pointe est au milieu
    const yPoignee = (k) => borne(l[k] + cste[k], -136, 176);
    const avecGestes = (q) => (q.manivelles && !(q.gestes && q.gestes.length) ? Object.assign({}, q, { gestes: N.manivelles(q) }) : q);
    // q : paramètres, gestes compris (ils se rejouent) ; o : { jusqua, fini, doucement }
    function commencer(q, o) {
      o = o || {}; if (o.doucement && touche) { suite = { q, o }; phase = 'change'; tp = 0; return; }
      q = avecGestes(q); const liste = q.passes && q.passes.length ? q.passes.map((x) => Object.assign({}, q, x)) : [q];
      passes = []; S.effacer(); outilP = Object.assign({}, S.outil); t0 = 0; phase = 'trace'; pause = false; bute = 0; touche = false; suit = [null, null]; let reste = o.fini ? Infinity : o.jusqua || 0;
      for (let i = 0; i < liste.length; i++) { const x = liste[i]; if (i) t0 += demo ? demo.D : 0; p = NEUF(x); p.gestes = (x.gestes || []).slice(); passes.push(p); caler(); t = 0; rang = 0; const D = p.gestes.length ? p.gestes[p.gestes.length - 1].t : 0; demo = D ? { main: [true, true], pur: true, D } : null; if (reste > 0 && D) { t = Math.min(reste, D); reste -= t; encrer(); } }
      const s = Fc.lire(p, t); l = s.l.slice(); leve = p.gestes.length ? s.leve : false; pt = s.plume.slice(); if (demo && t >= demo.D) { demo = null; leve = false; } if (o.fini) finir(true); dire('etat');
    }
    // les points de la grille jusqu'à t : ceux que GV.cine.tracer retrouvera en relisant les gestes
    const lu = { l: [0, 0], plume: [0, 0], angle: 0, papier: [0, 0], leve: false, tambours: [0, 0] };
    function encrer() { const q = [], n = Math.floor(t / C.PAS + 1e-6); for (; rang <= n; rang++) { const u = rang * C.PAS; Fc.lire(p, u, lu); q.push(lu.papier[0], lu.papier[1], lu.leve || (rang === 0 && passes.length > 1) ? 0 : 1, t0 + u); } if (q.length) { S.poser(Float32Array.from(q), outilP); touche = true; } }
    // une main humaine prend la suite d'un geste rejoué : la suite notée devient un modèle, on note désormais ce qui se fait vraiment
    function reprendre() {
      if (demo && demo.pur) { demo.pur = false; demo.p = Object.assign({}, p, { gestes: p.gestes }); demo.t = t; p.gestes = p.gestes.filter((g) => g.t <= t); p.gestes.push({ t: +t.toFixed(4), l: l.slice(), leve }); }
      else if (!p.gestes.length) p.gestes.push({ t: +t.toFixed(4), l: l.slice(), leve });
    }
    function mecanique(dt) {
      tp += dt; levee += ((leve || phase !== 'trace' ? 1 : 0) - levee) * (1 - Math.exp(-dt * 10)); bute *= Math.exp(-dt * 2.2); if (bute < .01) bute = 0; for (const k of [0, 1]) { fixe[k] += ((bloque[k] ? 1 : 0) - fixe[k]) * (1 - Math.exp(-dt * 9)); if (fixe[k] < .004) fixe[k] = 0; }
      const km = 1 - Math.exp(-dt * 2); moyV[0] += (pt[0] - moyV[0]) * km; moyV[1] += (pt[1] - moyV[1]) * km; invite += ((S.mains.size || S.touche < 5 ? 0 : 1) - invite) * (1 - Math.exp(-dt * 2));
      if (phase === 'change') { if (tp > 1.1 && !suite.net) { const s = suite, u = tp; commencer(s.q, Object.assign({}, s.o, { doucement: false })); phase = 'change'; tp = u; suite = { net: true }; } if (tp > 2.3) { phase = 'trace'; suite = null; dire('etat'); } return; }
      if (phase === 'repos') { if (tp > 8 && cam.promenade) enchainer(); if (!(suit[0] || suit[1])) return; phase = 'trace'; }
      if (demo && demo.pur) { if (pause) return; t = Math.min(demo.D, t + dt * cadence); const s = Fc.lire(p, t, lu); bouger(s.l, dt); leve = s.leve; encrer(); if (t >= demo.D) { demo = null; finir(); } return; }
      // en direct : chaque corde va vers sa main, son modèle, ou reste où elle est
      let actif = false; const but = [l[0], l[1]];
      if (demo) { demo.t += pause ? 0 : dt * cadence; const s = Fc.lire(demo.p, demo.t, lu); for (const k of [0, 1]) if (demo.main[k] && !suit[k]) { but[k] = s.l[k]; actif = actif || !pause; } if (demo.t >= demo.D || !(demo.main[0] || demo.main[1])) { demo = null; dire('etat'); } }
      for (const k of [0, 1]) if (suit[k]) { but[k] = l[k] + (suit[k].v - l[k]) * (1 - Math.exp(-dt * 24)); if (Math.abs(suit[k].v - l[k]) > .02) actif = true; if (suit[k].bref && --suit[k].bref <= 0) suit[k] = null; }
      if (!actif) return; reprendre(); const r = Fc.avancer(p, l, but, bloque), d = Math.max(Math.abs(r.l[0] - l[0]), Math.abs(r.l[1] - l[1]));
      if (r.bute) { if (bute < .25 && ctx.son && ctx.son.coup) ctx.son.coup('butee', .35, { pan: borne(pt[0] / 160, -1, 1) }); bute = 1; } if (d < 1e-4) return;
      t = +(t + dt).toFixed(4); bouger(r.l, dt); p.gestes.push({ t, l: [l[0], l[1]], leve }); encrer();
    }
    function bouger(n, dt) { const q = Fc.position(p, n) || pt, v = Math.hypot(q[0] - pt[0], q[1] - pt[1]) / Math.max(dt, .004); l = [n[0], n[1]]; pt = [q[0], q[1]]; const s = ctx.son; if (!s || !s.frotter || v < 3) return; if (!leve) s.frotter('plume', borne(v / 420, 0, 1), borne(pt[0] / 160, -1, 1)); s.frotter('balancier', borne(v / 1100, 0, .5)); }
    function finir(sec) { phase = 'repos'; tp = sec ? -1e9 : 0; if (!sec) dire('oeuvre', oeuvre()); dire('etat'); }
    const toutes = () => (GV.reglages && GV.reglages.fils) || []; function enchainer() { const L = toutes(), i = L.findIndex((x) => x.id === id); if (L.length) appliquer(L[(i + 1) % L.length].id); }
    function oeuvre() {
      const ps = passes.map((x) => Object.assign(NEUF(x), { gestes: x.gestes.slice() })).filter((x) => x.gestes.length), pr = Object.assign({}, ps[ps.length - 1] || NEUF(p)); if (ps.length > 1) { pr.passes = ps.map((x) => ({ G: x.G, gestes: x.gestes, duree: x.gestes[x.gestes.length - 1].t })); pr.gestes = []; }
      const o = N.oeuvre({ machine: 'fils', nom, parametres: pr, points: S.points(), outil: Object.assign({}, S.outil), support: Object.assign({}, S.support) }); if (demo && demo.pur) o.jusqua = t0 + t; return o;
    }

    /* ── les pièces à leur place ── */
    const tendre = (c, a, b) => { const d = Mc.sub(b, a), z = Mc.n3(d), y = Mc.n3(Mc.cx([0, 0, 1], z)); c.M = X.mul(B.R, X.repere(a, d, y, Mc.cx(z, y))); };
    const tient = (f) => [...S.mains.values()].some((m) => m.mode === 'tire' && f(m.cible));
    function placer(dt) {
      let ds = 0, dz = 0; if (phase === 'change') { const k = tp < 1.1 ? doux(tp / 1.1) : 1 - doux((tp - 1.1) / 1.2); ds = k * k * 760; dz = Math.sin(Math.min(1, k * 1.4) * Math.PI / 2) * 60; }
      B.feuille.M = X.mul(B.R, X.tourZ(-ds * .0009, [ds, ds * .12, -2.9 + dz])); const h = -1.9 + levee * 7, puls = .5 + .5 * Math.sin(S.tv * 2.1), k8 = 1 - Math.exp(-dt * 8);
      B.pointe.M = X.mul(B.R, X.pos([pt[0], pt[1], h]));
      for (const k of [0, 1]) {
        const s = k ? 1 : -1, g = p.G[k], a = Math.atan2(g[1] - pt[1], g[0] - pt[0]), y = yPoignee(k), xb = s * BRIN, c = [s * COIN[0], COIN[1]];
        B.crochet[k].M = X.mul(B.R, X.tourZ(a, [pt[0], pt[1], h]));
        // de la pointe à l'œil ; de l'œil à la poulie de coin, par-dessus ; puis le brin, la poignée, le tambour
        const d = Math.max(RP + 1, Math.hypot(c[0] - g[0], c[1] - g[1])), u = Math.atan2(c[1] - g[1], c[0] - g[0]) + Math.PI - s * Math.acos(RP / d), q = [c[0] + RP * Math.cos(u), c[1] + RP * Math.sin(u)];
        tendre(B.corde[k * 4], [pt[0] + 12.6 * Math.cos(a), pt[1] + 12.6 * Math.sin(a), h + HN + 1.4], [g[0], g[1], HN]); tendre(B.corde[k * 4 + 1], [g[0], g[1], HN], [q[0], q[1], HN]); tendre(B.corde[k * 4 + 2], [xb, c[1], HN], [xb, y + 36, HN]); tendre(B.corde[k * 4 + 3], [xb, y - 36, HN], [xb, TAMB + 3, HN + 3]);
        B.oeil[k].M = X.mul(B.R, X.tourZ(a + Math.PI, [g[0], g[1], 0])); B.poignee[k].M = X.mul(B.R, X.pos([xb, y, 0])); const rot = -l[k] / ((p.tambour || 14) * (p.rapport[k] || 1)), cr = Math.cos(rot), sr = Math.sin(rot); B.tambour[k].M = X.mul(B.R, X.repere([xb, TAMB, 6], [1, 0, 0], [0, cr, sr], [0, -sr, cr]));
        B.cliquet[k].M = X.mul(B.R, X.tourZ(s * melange(.95, -.62, fixe[k]), [xb - s * 34, TAMB - 8, 3]));                 // relevé, ou couché contre la joue du tambour
        const chaud = tient((x) => x.k === k) ? 1 : invite * .5 * puls; B.poignee[k].chaud += (chaud - B.poignee[k].chaud) * k8; B.oeil[k].chaud += ((tient((x) => x.quoi === 'oeil' && x.i === k) ? 1 : 0) - B.oeil[k].chaud) * k8;
      }
      B.pointe.chaud += ((tient((x) => x.quoi === 'pointe') ? .8 : 0) - B.pointe.chaud) * k8;
      A.lueur = { uM: X.mul(B.R, X.pos([0, 0, -.6])), uG: [...p.G[0], ...p.G[1]], uL: l, uBl: fixe, uP: [pt[0], pt[1], phase === 'trace' ? bute : 0], uBord: [C.LIMITES.x, C.LIMITES.y, C.LIMITES.tension, 0] };
    }

    /* ── les mains : chaque doigt, une corde ── */
    const surPupitre = (x, y) => { const r = cam.rayon(x, y), k = dot(Mc.sub(sur(0, 0, HN), r.o), EN) / dot(r.d, EN); if (!(k > 0)) return null; const q = [0, 1, 2].map((i) => r.o[i] + r.d[i] * k - O[i]); return [dot(q, EX), dot(q, EY)]; };
    const prise = (k) => tient((x) => x.k === k || x.quoi === 'pointe');
    function viser(x, y) {
      if (phase === 'change') return null; const ec = (a, b, c) => { const e = cam.ecran(sur(a, b, c)); return e[3] > 0 ? Math.hypot(e[0] - x, e[1] - y) : 1e9; }, e = cam.P[5] * S.h / 2 / cam.ecran(sur(0, 0, 0))[3];
      const dp = ec(pt[0], pt[1], HN), py = [0, 1].map((k) => ec((k ? 1 : -1) * BRIN, yPoignee(k), HN)), og = [0, 1].map((k) => ec(p.G[k][0], p.G[k][1], 8));
      for (const k of [0, 1]) if (ec((k ? 1 : -1) * BRIN, TAMB, 6) < Math.max(26, 24 * e) && py[k] > 40) return { quoi: 'tambour', i: k };
      for (const k of [0, 1]) if (og[k] < Math.max(24, 15 * e) && og[k] < Math.min(dp, py[k])) return { quoi: 'oeil', i: k };
      if (dp < Math.max(34, 22 * e) && dp < py[0] && dp < py[1]) return { quoi: 'pointe' }; for (const k of [0, 1]) if (py[k] < Math.max(52, 44 * e) && !prise(k)) return { quoi: 'main', k };
      // sans viser juste : le bord gauche de l'écran est à la main gauche, le bord droit à la main droite
      if (cam.vue === 'machine' || cam.vue === 'feuille') { const part = cam.vue === 'feuille' ? .5 : .27, k = x < S.l * part ? 0 : x > S.l * (1 - part) ? 1 : -1; if (k >= 0 && !prise(k)) return { quoi: 'main', k }; } return null;
    }
    function prendre(m) {
      const c = m.cible; if (c.quoi === 'tambour') return true; const q = surPupitre(m.x, m.y); if (!q) return false; m.q = q; pause = false; if (c.quoi === 'oeil') { m.g = p.G[c.i].slice(); m.bouge = false; return true; }
      if (demo) { reprendre(); demo.main = c.quoi === 'pointe' ? [false, false] : demo.main.map((v, i) => v && i !== c.k); } if (c.quoi === 'pointe') { if (prise(0) || prise(1)) return false; m.p0 = pt.slice(); suit = [{ v: l[0] }, { v: l[1] }]; } else { m.l0 = l[c.k]; suit[c.k] = { v: l[c.k] }; } dire('etat'); return true;
    }
    function mener(m) {
      const c = m.cible, q = c.quoi === 'tambour' ? null : surPupitre(m.x, m.y); if (!q) return; const dx = q[0] - m.q[0], dy = q[1] - m.q[1];
      if (c.quoi === 'main') { suit[c.k] = { v: Math.max(30, m.l0 + dy) }; if (bloque[c.k] && Math.abs(dy) > 14 && !m.dit) { m.dit = 1; dire('dire', 'Cette corde est bloquée : la pointe suit son cercle.'); if (ctx.son && ctx.son.coup) ctx.son.coup('butee', .3, {}); } }
      else if (c.quoi === 'pointe') { const v = Fc.longueurs(p, borne(m.p0[0] + dx, -140, 140), borne(m.p0[1] + dy, -140, Math.min(p.G[0][1], p.G[1][1]) - 6)); suit = [{ v: v[0] }, { v: v[1] }]; }
      else if (m.bouge || Math.hypot(dx, dy) > 4) { if (!m.bouge) { m.bouge = true; deplacerOeil(); } const x = borne(m.g[0] + dx, ZONE[0][0], ZONE[1][0]), n = p.G.map((v) => v.slice()); n[c.i] = [c.i ? Math.max(70, x) : Math.min(-70, x), borne(m.g[1] + dy, ZONE[0][1], ZONE[1][1])]; if (Fc.permis(Object.assign({}, p, { G: n }), pt[0], pt[1])) { p.G = n; l = Fc.longueurs(p, pt[0], pt[1]); caler(); } }
    }
    // un œil déplacé change la géométrie : le dessin continue sur la même feuille, dans une nouvelle passe
    function deplacerOeil() { demo = null; suit = [null, null]; if (!p.gestes.length) return; if (p.gestes[p.gestes.length - 1].t > t) p.gestes = p.gestes.filter((g) => g.t <= t); if (!p.gestes.length) return; t0 += p.gestes[p.gestes.length - 1].t; p = NEUF(p); passes.push(p); t = 0; rang = 0; }
    function lacher(m) { const c = m.cible; if (c.quoi === 'main') suit[c.k] = null; else if (c.quoi === 'pointe') suit = [null, null]; }
    let dernier = { t: 0, k: -1 };
    function toucher(m) { const c = m.cible, n = performance.now(); if (c.quoi === 'tambour') bloquer(c.i); else if (c.quoi === 'pointe') agir('plume'); else if (c.quoi === 'main') { if (n - dernier.t < 400 && dernier.k === c.k) { bloquer(c.k); dernier.t = 0; } else dernier = { t: n, k: c.k }; } }
    const NOMS = ['Main gauche', 'Main droite'];
    function bloquer(k) { if (demo) { reprendre(); demo.main[k] = false; } bloque[k] = !bloque[k]; if (ctx.son && ctx.son.coup) ctx.son.coup('butee', .25, { pan: k ? .7 : -.7 }); dire('dire', bloque[k] ? 'Corde bloquée : la pointe ne peut plus que suivre ce cercle.' : 'La corde file de nouveau.'); dire('etat'); }

    /* ── le contrat ── */
    function appliquer(x) { const r = typeof x === 'string' ? toutes().find((y) => y.id === x) : x; if (!r) return; id = r.id; nom = r.nom || ''; S.outil = Object.assign({}, S.outil, r.outil || {}); if (r.rendu) S.habiller(r.rendu); bloque = [false, false]; commencer(r.exemple || r.parametres, { doucement: S.pret }); dire('dire', r.nom + (r.phrase ? ' · ' + r.phrase : '')); dire('etat'); }
    function agir(a) {
      if (a === 'pause') { if (demo) pause = !pause; else { const r = toutes().find((x) => x.id === id) || toutes()[0]; if (r) appliquer(r.id); } } else if (a === 'nouvelle') { bloque = [false, false]; commencer(NEUF(p), { doucement: true }); }
      else if (a === 'plume') { reprendre(); leve = !leve; t = +(t + 1e-3).toFixed(4); p.gestes.push({ t, l: l.slice(), leve }); } else if (a === 'bloque0') bloquer(0); else if (a === 'bloque1') bloquer(1); else if (a === 'promenade') S.promener(); dire('etat');
    }
    const inst = {
      taille: S.taille, image: S.image, photo: S.photo, actif: S.actif, detruire: S.detruire, vue: S.vue, oeuvre: () => (touche ? oeuvre() : null), appliquer, agir,
      rendu(v) { S.rendu(v); if (N.RENDUS && N.RENDUS[v]) { S.outil = Object.assign({}, S.outil, { couleur: N.RENDUS[v].encre }); outilP = Object.assign({}, S.outil); } },
      charger(o, r) { r = r || {}; if (o.outil) S.outil = Object.assign({}, S.outil, o.outil); if (o.support) S.support = Object.assign({}, S.support, o.support); nom = o.nom || ''; bloque = [false, false]; suite = null; const q = avecGestes(o.parametres); let j = o.jusqua; if (j == null && r.part) { const g = q.gestes || []; j = r.part * (g.length ? g[g.length - 1].t : 0); } if (o.figee && o.points) { commencer(NEUF(q), {}); S.poser(o.points, S.outil); touche = true; finir(true); } else commencer(q, { jusqua: j || 0, fini: !!r.fini }); },
      mains: { noms: NOMS, lire: () => l.slice(), poser(k, v) { if (prise(k)) return; if (demo) { reprendre(); demo.main[k] = false; } pause = false; suit[k] = { v: Math.max(30, v), bref: 3 }; }, tenue: (k) => prise(k), arreterDemo() { if (demo && demo.pur) reprendre(); demo = null; dire('etat'); } },
      vues: () => [{ id: 'machine', nom: 'La table' }, { id: 'feuille', nom: 'La feuille' }, { id: 'pointe', nom: 'La pointe' }, { id: 'cote', nom: 'De côté' }, { id: 'atelier', nom: 'L’atelier' }],
      actions: () => [
        { id: 'pause', nom: demo && !pause ? 'Pause' : demo ? 'Reprendre' : 'Montre-moi', icone: S.ico(demo && !pause ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M7 5l12 7-12 7z"/>'), actif: !!(demo && pause), principal: true },
        { id: 'nouvelle', nom: 'Nouvelle feuille', icone: S.ico('<path d="M6 3h9l4 4v14H6zM15 3v4h4M12.5 11v6M9.5 14h6"/>') },
        { id: 'plume', nom: leve ? 'Poser la pointe' : 'Lever la pointe', icone: S.ico('<path d="M5 19l3-8 9-7-6 10-4 3zM5 19l4-4"/>'), actif: leve },
        ...[0, 1].map((k) => ({ id: 'bloque' + k, nom: (bloque[k] ? 'Libérer' : 'Bloquer') + (k ? ' à droite' : ' à gauche'), icone: S.ico('<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 0 1 6 0' + (bloque[k] ? 'v3' : '') + '"/>'), actif: bloque[k] })),
        { id: 'promenade', nom: 'Se promener', icone: S.ico('<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>'), actif: cam.promenade },
      ],
      prereglages: () => toutes().map((r) => ({ id: r.id, nom: r.nom, phrase: r.phrase })),
      reglages: () => [...[0, 1].map((k) => ({ cle: 'bloque' + k, nom: 'Corde de ' + (k ? 'droite' : 'gauche') + ' bloquée', type: 'bascule', valeur: bloque[k], groupe: 'Les cordes', aide: 'La pointe ne peut plus que tourner autour de l’œil de ce côté.' })), { cle: 'cadence', nom: 'Cadence de la démonstration', type: 'curseur', min: .5, max: 6, pas: .1, valeur: cadence, unite: '×', groupe: 'Mouvement' }, { cle: 'rendu', nom: 'Papier et encre', type: 'choix', options: S.rendus(), valeur: S.support.rendu, groupe: 'Trait' }, { cle: 'largeur', nom: 'Largeur de la pointe', type: 'curseur', min: .15, max: .9, pas: .01, valeur: S.outil.largeur, unite: 'mm', groupe: 'Trait' }],
      regler(c, v) { if (c === 'cadence') cadence = +v; else if (c === 'rendu') inst.rendu(v); else if (c === 'largeur') { S.outil = Object.assign({}, S.outil, { largeur: +v }); outilP = Object.assign({}, S.outil); } else if (c.startsWith('bloque')) { const k = +c.slice(6); if (bloque[k] !== !!v) bloquer(k); } },
      etat() { const o = oeuvre(); return { v: 1, id, nom, parametres: JSON.parse(JSON.stringify(o.parametres)), jusqua: o.jusqua, bloque: bloque.slice(), leve, cadence, outil: S.outil, support: S.support, vue: cam.promenade ? 'promenade' : cam.vue === 'libre' ? 'machine' : cam.vue }; },
      restaurer(e) { if (!e || !e.parametres) return; id = e.id; cadence = e.cadence || cadence; inst.charger({ nom: e.nom, parametres: e.parametres, jusqua: e.jusqua != null ? e.jusqua : 1e9, outil: e.outil, support: e.support }); bloque = (e.bloque || [false, false]).slice(); if (e.jusqua == null) leve = !!e.leve; if (e.vue === 'promenade') { if (!cam.promenade) S.promener(); } else if (e.vue) cam.aller(e.vue, 0); },
      _: { A, B, cam, S, sur, yPoignee, viser, get l() { return l; }, get pt() { return pt; }, get p() { return p; }, get t() { return t; }, get phase() { return phase; }, get bloque() { return bloque; }, get demo() { return demo; }, get bute() { return bute; }, get passes() { return passes; }, get points() { return S.points(); } },
    };
    { const L = toutes(), r = L[0]; if (r) { id = r.id; nom = r.nom; S.outil = Object.assign({}, S.outil, r.outil || {}); S.habiller(r.rendu || 'ivoire'); const q = r.exemple; commencer(q, { jusqua: .4 * q.gestes[q.gestes.length - 1].t }); } else commencer(C.defaut('fils'), {}); }
    placer(0); cam.avancer(0); S.pret = true; return inst;
  }
  (GV.bancs = GV.bancs || {}).fils = { id: 'fils', nom: 'La table aux deux fils', phrase: 'Deux poignées, deux cordes, une pointe : chacun tire la sienne.', creer };
})();

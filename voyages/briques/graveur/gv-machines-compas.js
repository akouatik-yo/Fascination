/* Le Graveur à deux mains — le compas aux mille dents et le petit train (GV.bancs.compas).
   Compas : la manivelle fait tourner une couronne ; son bras porte l'axe de la roue, qui roule sur l'anneau fixe ; la pointe
   passe par un trou de la barrette. Train : deux roues qui engrènent, deux manetons, deux bielles, une plume.
   Tout est placé par GV.cine (compas.lire, train.lire). Les dents sont de vraies développantes, calées pour qu'une dent
   tombe toujours dans un vide ; le râtelier du fond porte les roues qu'on peut poser. */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x), melange = (a, b, k) => a + (b - a) * k, doux = (k) => { k = borne(k, 0, 1); return k * k * (3 - 2 * k); };
  const ZF = 222.6;                                                        // le papier
  const CR = { n: 160, m: 2.1, pn: 64, d: -Math.PI / 3 };                  // couronne et pignon de la manivelle, direction de celle-ci
  CR.r = CR.n * CR.m / 2; CR.D = (CR.n + CR.pn) * CR.m / 2; CR.k = CR.n / CR.pn; CR.pos = [CR.D * Math.cos(CR.d), CR.D * Math.sin(CR.d)];
  const RAT = { m: 1.35, a: 78 * Math.PI / 180, o: [0, 338, -12], roues: [[104, -172, 80], [96, -31, 75], [84, 99, 67], [73, 208, 59], [63, -197, 199], [56, -108, 186], [54, -28, 185], [52, 48, 176], [45, 118, 168], [40, 178, 156], [36, 230, 150], [70, 148, 249], [80, 28, 283], [32, 226, 206], [30, -78, 256], [28, -122, 254], [27, -46, 236], [24, -160, 258], [48, -205, 281]] };
  const ZR = [223.9, 229.6], ZB = [229.8, 232.2], ZC = [246.5, 252.5];     // hauteurs : roue et anneau, barrette, couronne

  /* ═════════ la construction ═════════ */
  function construire(A) {
    const { Maille, X, pieces: P } = GV.machines, B = {}, U = (m) => m || new Maille();
    // la table, la colonne, le râtelier
    let m = P.colonne(P.meuble(U(), { cy: 70, ly: 372 }));
    const RX = X.repere(RAT.o, [1, 0, 0], [0, Math.cos(RAT.a), Math.sin(RAT.a)], [0, -Math.sin(RAT.a), Math.cos(RAT.a)]);
    m.dans(RX, () => { m.dalle(Maille.rect(0, 166, 268, 166, 14, 6), [[3, -16], [0, -13], [0, -4], [2, -1.6], [5, -.6], [8, -.6], [10, -2.4], [12, -3]], 'noyer'); P.filet(m, Maille.rect(0, 166, 250, 148, 8, 6), 1.6, -2.9, 'laiton');
      for (const [n, x, y] of RAT.roues) { m.dans(X.pos([x, y, -3]), () => m.tour([[4.6, 0], [4.6, 1.2], [2.3, 2], [2.3, 11], [3.6, 12], [3.6, 13.6], [2.4, 15], [0, 15.4]], 18, 'laiton')); } });
    for (const x of [-210, 210]) m.boite(x, 372, -12, 9, 34, 26, 'noyer', { biseau: 4 });
    B.table = A.ajouter('table', m, { fixe: true, ciel: true });
    B.plateau = A.ajouter('plateau', P.plateau(U()), { ciel: true }); B.feuille = A.ajouter('feuille', P.feuille(U()), { vif: true });
    // les roues du râtelier : dents simplifiées, chacune un corps (celle qui sert quitte son clou)
    B.pose = (n) => { const q = RAT.roues.find((r) => r[0] === n); return q ? X.mul(RX, X.mul(X.pos([q[1], q[2], .5]), X.tourZ(n))) : null; };
    B.rat = RAT.roues.map(([n]) => { const k = A.ajouter('rat' + n, roue(U(), n, RAT.m, 0, 5.6, false), { fixe: true }); k.M = B.pose(n); k.dents = n; return k; });
    /* — le compas — */
    m = U(); for (const a of [TAU / 4, TAU * 7 / 12, TAU * 11 / 12]) { P.poteau(m, 189 * Math.cos(a), 189 * Math.sin(a), 262, 1); m.dans(X.tourZ(a), () => { // potence : un bras porte la couronne, un autre tient l'anneau
      m.dalle([[196, 0, 1, 0], [192, 7, .5, .8], [186, 7, 0, 1], [166, 4, 0, 1], [160, 3, -.5, .8], [160, -3, -.5, -.8], [166, -4, 0, -1], [186, -7, 0, -1], [192, -7, .5, -.8]], [[.6, 238.6], [0, 239.2], [0, 242], [.6, 242.6]], 'laiton', { creux: false }); m.dans(X.repere([155, 0, 244.6], [0, 1, 0], [0, 0, 1], [1, 0, 0]), () => m.tour([[0, 0], [1.6, 0], [1.9, .6], [1.9, 6.4], [1.6, 7], [1, 7], [1, 12]], 18, 'acier', { creux: false })); }); }
    P.poteau(m, CR.pos[0], CR.pos[1], 244, 1.5); B.potences = A.ajouter('potences', m, { fixe: true });
    // la couronne et son bras (le long de x)
    m = U(); P.anneau(m, P.denture(CR.n, CR.m), 157, ZC[0], ZC[1], 'laiton'); P.filet(m, Maille.rond(0, 0, 161.4, 128), 1.1, ZC[1] + .06, 'ebene');
    m.dalle([[159, -8, .3, -.95], [159, 8, .3, .95], [146, 5.4, 0, 1], [-4, 5.4, 0, 1], [-10, 3, -.7, .7], [-10, -3, -.7, -.7], [-4, -5.4, 0, -1], [146, -5.4, 0, -1]], [[.6, 246.2], [0, 246.8], [0, 250.4], [.6, 251]], 'brosse', { creux: false }); m.plan(-3, -1.5, 146, 1.5, 251.06, 'noir'); P.visse(m, 152, 4, 252.5, 1.9); P.visse(m, 152, -4, 252.5, 1.9);
    B.couronne = A.ajouter('couronne', m);
    m = U(); m.boite(0, 0, 250.9, 9, 8, 4, 'laiton', { biseau: .9 }); P.molette(m, [0, 0, 254.8], [0, 0, 1], 6.6, 7, 'laiton'); m.tige([0, 0, 229], [0, 0, 251], 2.3, 'acier', 14); B.coulisseau = A.ajouter('coulisseau', m);
    m = U(); m.tour([[0, .05], [.35, .3], [1.1, 3], [1.5, 4.4], [1.5, 7.4]], 16, 'acier', { creux: false }); m.tour([[1.5, 9.2], [4.8, 9.4], [5.2, 10], [5.2, 11.6], [3.6, 12.6], [3.2, 14], [4.6, 15.4], [4.9, 18], [4, 20.4], [2, 21.6], [0, 21.8]], 26, 'laiton'); B.stylet = A.ajouter('stylet', m);
    m = U(); P.roue(m, CR.pn, CR.m, ZC[0], ZC[1], 'laiton', { bras: 5, trou: 8 }); m.dans(X.pos([0, 0, 258]), () => P.manivelle(m, 50)); m.tour([[8.4, 244], [8.4, 256], [6, 256.4]], 28, 'laiton'); B.manivelle = A.ajouter('manivelle', m);
    /* — le petit train à bielles : se construit à la demande — */
    B.moyeu = A.ajouter('moyeu', P.moyeu(U(), 31.4)); B.plume = A.ajouter('plume', P.plume(U(), 31.4), { double: true });
    B.variable = {}; B.faire = (nom, maille, q) => { if (B.variable[nom]) A.retirer(B.variable[nom]); return (B.variable[nom] = maille ? A.ajouter(nom, maille, q) : null); };
    B.decor = GV.machines.decor(A); return B;
  }
  // une roue du coffret, avec sa barrette à trous (le long de x, donc du trou choisi : elle est un corps à part quand elle sert)
  function roue(m, n, mod, z0, z1, fin) { const { pieces: P } = GV.machines; P.roue(m, n, mod, z0, z1, 'laiton', { fin, angle: TAU / 4, bras: 3 }); if (!fin) barrette(m, n * mod / 2, z1 + .1); return m; }
  function barrette(m, r, z) { const { pieces: P } = GV.machines, L = r - 1.6 - Math.max(1, r * .03); m.dalle([[L, -3, .7, -.7], [L, 3, .7, .7], [7, 3.4, 0, 1], [0, 5.4, 0, 1], [-7, 3.4, 0, 1], [-L, 3, -.7, .7], [-L, -3, -.7, -.7], [-7, -3.4, 0, -1], [0, -5.4, 0, -1], [7, -3.4, 0, -1]], [[.4, z], [0, z + .4], [0, z + 1.9], [.4, z + 2.3]], 'brosse', { creux: false }); m.plan(4.6, -1.25, L - 1.6, 1.25, z + 2.36, 'noir'); P.visse(m, -L * .8, 0, z + 2.3, Math.min(1.6, r * .06)); return m; }

  /* ═════════ le banc ═════════ */
  function creer(hote, ctx) {
    ctx = ctx || {}; const M = GV.machines, { X, pieces: P, Maille } = M, C = GV.cine, N = ctx.noyau || GV.noyau;
    let B, base, passes = [], ip = 0, mode = 'compas', tours = 0, arc = null, arcs = [], vit = 0, moteur = true, cadence = 3, leve = false, levee = 0, phase = 'trace', tp = 0, lit = null, s, F = { tours: 1 }, id = null, nom = '', lib = [], suite = null, dents = 0, ferme = false, main = null, dh = .001, t0 = 0, outilP = null, touche = false, glisse = null;
    const suivi = [0, 0];
    const vues = {
      machine: (r) => (r > 1.1 ? { c: [0, 44, 196], az: -.20, el: .70, d: GV.camera.cadrer(520, 470, r, .5) + 50, f: .5 } : { c: [0, 70, 178], az: -.10, el: .74, d: GV.camera.cadrer(440, 640, r, .5) + 70, f: .5 }),
      feuille: (r) => ({ c: [0, -40, 226], az: 0, el: 1.40, d: GV.camera.cadrer(372, 470, r, .46), f: .46 }),
      atelier: (r) => ({ c: [0, 60, r > 1 ? -170 : -230], az: .16, el: .30, d: GV.camera.cadrer(r > 1 ? 1060 : 930, r > 1 ? 1300 : 1330, r, .52) + (r > 1 ? 260 : 170), f: .52 }),
      dessous: (r) => ({ c: [0, -30, 150], az: .42, el: .055, d: GV.camera.cadrer(420, 330, r, .5) + 90, f: .5 }),
      dents: (r) => ({ c: [suivi[0], suivi[1], 230], az: -.5, el: .62, d: GV.camera.cadrer(118, 118, r, .42), f: .42 }),
    };
    const S = M.socle(hote, ctx, { vues, vue: 'machine', expoVue: { machine: 1.45, dents: 1.35, dessous: 1.4 }, trajet: [{ vue: 'machine', duree: 8, reste: 16 }, { vue: 'feuille', duree: 7, reste: 18 }, { vue: 'dents', duree: 7, reste: 17 }, { vue: 'atelier', duree: 9, reste: 15 }, { vue: 'dessous', duree: 8, reste: 14 }], mecanique, placer, viser, prendre, mener, lacher, toucher });
    if (!S) { hote.textContent = 'Cet appareil ne sait pas afficher la machine (WebGL 2 absent).'; return GV.machines.vide(); }
    const A = S.A, cam = S.cam, dire = S.dire; B = construire(A);

    /* ── les passes ── */
    const lire = (q, u) => (mode === 'train' ? C.train.lire(q, u, lit) : C.compas.lire(q, u, lit)), fermeture = (q) => (mode === 'train' ? C.train.fermeture(q) : C.compas.fermeture(q));
    const q = () => passes[ip], duree = (p, f) => (p.duree != null ? p.duree : Math.min(900, f.tours / Math.abs(p.vitesse || .25)));
    // charge un réglage : base (la machine) et la liste des passes. o : { jusqua (s), fini, doucement }
    function commencer(p, o) {
      o = o || {}; if (o.doucement && lit) { suite = { p, o }; phase = 'change'; tp = 0; vit = 0; return; }
      const m = p.la !== undefined || p.ea !== undefined ? 'train' : 'compas', neuf = Object.assign(C.defaut(m), p); delete neuf.passes; if (m !== mode) lit = null; mode = m; base = neuf;
      passes = (p.passes && p.passes.length ? p.passes : [{}]).map((x) => Object.assign({}, base, x)); ip = 0; t0 = 0; arcs = []; S.effacer(); monter(); let reste = o.fini ? Infinity : o.jusqua || 0; phase = 'trace'; ferme = false; vit = 0;
      entrer(0, true); while (reste > 0) { const d = duree(q(), F); avancer(Math.min(reste, d) * Math.abs(q().vitesse || .25), true); reste -= d; if (reste >= -1e-9 && ip + 1 < passes.length) { t0 += d; ip++; entrer(ip, true); } else break; }
      if (o.fini) finir(true); dire('etat');
    }
    function entrer(i, sec) {
      const p = passes[i]; F = fermeture(p); if (p.duree != null) F = Object.assign({}, F, { tours: p.duree * Math.abs(p.vitesse || .25) }); tours = 0; arc = null; arcs = []; dh = C.pasPour(mode, p, 2) * Math.abs(p.vitesse || .25);
      outilP = Object.assign({}, S.outil, p.couleur ? { couleur: p.couleur } : {}, p.largeur ? { largeur: p.largeur } : {}); if (mode === 'compas') poserRoue(p.r, p.module); lit = lire(p, 0);
      if (!sec) dire('dire', phraseFermeture());
    }
    const phraseFermeture = () => (mode === 'train' ? `${q().a} dents contre ${q().b} : la figure se referme au bout de ${F.tours} tours.` : `${q().R} et ${q().r} dents : ${F.tours > 1 ? F.tours + ' tours' : 'un tour'}, ${F.branches} branche${F.branches > 1 ? 's' : ''}.`).replace(/(\d)\.(\d)/g, '$1,$2');
    // les pièces qui dépendent des dents
    let monte = '', roueMontee = '';
    function poserRoue(r, mod) {
      const cle = r + '/' + mod; if (cle === roueMontee) return; roueMontee = cle; B.roue = B.faire('roue', roue(new Maille(), r, mod, ZR[0], ZR[1], true)); B.barrette = B.faire('barrette', barrette(new Maille(), r * mod / 2, ZB[0]));
      B.roue.M = B.barrette.M = X.pos([0, 0, -500]);
    }
    function monter() {
      const p = base, cle = mode === 'train' ? ['t', p.a, p.b, p.c, p.module, p.ea, p.eb, p.la, p.lb, p.centre].join() : ['c', p.R, p.dehors, p.module, p.train && [p.train.a, p.train.b, p.train.inverse]].join(); const c = mode === 'compas';
      for (const n of ['potences', 'couronne', 'coulisseau', 'stylet', 'manivelle']) B[n].visible = c; B.moyeu.visible = B.plume.visible = !c; if (!c) { for (const n of ['roue', 'barrette']) B.faire(n, null); B.roue = B.barrette = null; roueMontee = ''; }
      if (cle === monte) return; monte = cle; for (const n of Object.keys(B.variable)) if (n !== 'roue' && n !== 'barrette') B.faire(n, null); const U = () => new Maille();
      if (c) {
        const mo = p.module, r = p.R * mo / 2; let m = U();
        if (p.dehors) { P.anneau(m, P.denture(p.R, mo), r - Math.max(9, r * .16), ZR[0], ZR[1] + .8, 'laiton'); for (let k = 0; k < 3; k++) { const a = (k + .5) / 3 * TAU, e = r - Math.max(9, r * .16) * .56; m.dans(X.pos([e * Math.cos(a), e * Math.sin(a), ZR[1] + .8]), () => m.tour([[4, 0], [4.3, .8], [3.4, 1.8], [1.6, 2.4], [1.6, 4.4], [2.8, 5.4], [2.8, 6.6], [1.6, 7.6], [0, 7.8]], 20, 'laiton')); } }
        else { P.anneau(m, r + 15, P.denture(p.R, mo, { creux: true }), ZR[0], ZR[1] + .8, 'laiton'); P.filet(m, Maille.rond(0, 0, r + 11.4, 128), 1, ZR[1] + .86, 'ebene'); for (const a of [TAU / 4, TAU * 7 / 12, TAU * 11 / 12]) m.dans(X.tourZ(a), () => { m.dalle([[r + 9, -9, -.5, -.8], [r + 9, 9, -.5, .8], [r + 24, 4, 0, 1], [190, 4, 0, 1], [195, 0, 1, 0], [190, -4, 0, -1], [r + 24, -4, 0, -1]].reverse(), [[.5, ZR[0] + 1], [0, ZR[0] + 1.6], [0, ZR[1] + 1.2], [.5, ZR[1] + 1.7]], 'brosse', { creux: false }); P.visse(m, r + 13, 0, ZR[1] + 1.7, 2.2); P.molette(m, [189, 0, ZR[1] + 1.5], [0, 0, 1], 7.4, 5, 'laiton'); }); }
        B.faire('anneau', m, { ciel: false });
        if (p.train) { // la manivelle mène un relais (même vitesse que la couronne), qui porte la roue a ; elle prend la roue b, fixée au plateau
          const T = p.train, inv = !!T.inverse, d1 = 150, mt = 2 * d1 / (T.a + T.b) * (inv ? .92 : 1), axe = C.croiser(0, 0, d1, CR.pos[0], CR.pos[1], 105, 1), nf = 20; B.T = { axe, mt, fou: null, da: Math.atan2(axe[1], axe[0]), dm: Math.atan2(axe[1] - CR.pos[1], axe[0] - CR.pos[0]) };
          m = U(); P.poteau(m, axe[0], axe[1], 172, 1); if (inv) { B.T.fou = C.croiser(0, 0, (T.b + nf) * mt / 2, axe[0], axe[1], (T.a + nf) * mt / 2, 1); P.poteau(m, B.T.fou[0], B.T.fou[1], 184, .8); } B.faire('supports', m, { fixe: true });
          m = U(); P.roue(m, 100, 1.5, 174, 178, 'brosse', { bras: 5 }); m.tour([[5, 172], [5, 190], [4, 191.6], [0, 192]], 20, 'acier', { creux: false }); P.roue(m, T.a, mt, 186.4, 192.4, 'laiton', { bras: 4 }); B.relais = B.faire('relais', m);
          m = U(); P.roue(m, T.b, mt, 186.4, 192.4, 'laiton', { bras: 5, trou: 25.4 }); B.roueB = B.faire('roueB', m); m = U(); P.roue(m, 40, 1.5, 174, 178, 'laiton', { trou: 6.4 }); m.tour([[7.4, 170], [7.4, 246]], 24, 'acier', { creux: false }); B.pignon = B.faire('pignon', m); if (inv) { m = U(); P.roue(m, nf, mt, 186.4, 192.4, 'brosse', { trou: 3 }); B.fou = B.faire('fou', m); }
        } else B.T = null;
      } else {
        const L = C.train.lire(p, 0), mo = p.module, ra = p.a * mo / 2, z = [240, 245.4], np = 64, D = (p.a + np) * mo / 2, pos = C.croiser(0, 0, 208, L.axeA[0], L.axeA[1], D, 1) || [L.axeA[0], L.axeA[1] - D]; let m = U(); B.V = { np, pos, d: Math.atan2(pos[1] - L.axeA[1], pos[0] - L.axeA[0]) };
        // la poutre : elle vient des deux poteaux de droite et porte les deux axes au-dessus du papier
        const y0 = -180, x0 = L.axeA[0], x1 = L.axeB[0]; for (const x of [x1 + 30, x1 + 82]) P.poteau(m, x, y0, 238, 1.1);
        m.boite((x0 + x1) / 2 + 42, y0, 230.6, (x1 - x0) / 2 + 48, 6, 5, 'laiton', { biseau: .9 }); for (const [x, y] of [L.axeA, L.axeB]) { m.boite(x, (y + y0) / 2, 231, 4.4, (y - y0) / 2 + 7, 4.4, 'brosse', { biseau: .8, fil: 'y' }); m.dans(X.pos([x, y, 0]), () => m.tour([[7, 231], [7, 237], [5, 238.6], [2.2, 239], [2.2, 246.4], [4, 246.8], [4, 248.4], [2, 249.6], [0, 249.8]], 22, 'laiton')); }
        P.poteau(m, pos[0], pos[1], 237, 1.4); B.faire('supports', m, { fixe: true });
        const maneton = (m, e, h) => { m.dalle([[e + 5, 0, 1, 0], [e, 5, 0, 1], [0, 6.4, 0, 1], [-6, 0, -1, 0], [0, -6.4, 0, -1], [e, -5, 0, -1]], [[.5, z[1] + .2], [0, z[1] + .6], [0, z[1] + 2.4], [.5, z[1] + 2.8]], 'brosse', { creux: false }); m.tige([e, 0, z[1]], [e, 0, h], 2.9, 'acier', 16); m.dans(X.pos([e, 0, h - 1]), () => m.tour([[2, 0], [5, .4], [5.4, 1.4], [5.4, 3.4], [4, 4.8], [0, 5.4]], 24, 'laiton', { creux: false })); };
        m = U(); P.roue(m, p.a, mo, z[0], z[1], 'laiton', { bras: 5, trou: 3 }); maneton(m, p.ea, 259); B.roueA = B.faire('roueA', m); // les dents de b sont calées sur celles de a ; son maneton garde l'angle du calcul
        m = U(); m.dans(X.tourZ(P.engrener(p.pa || 0, p.a, 0, p.b) - (p.pb || 0)), () => P.roue(m, p.b, mo, z[0], z[1], 'laiton', { bras: 5, trou: 3 })); maneton(m, p.eb, 271); B.roueB = B.faire('roueB', m);
        B.bras = [B.faire('bras0', P.bielle(U(), p.la, 'noyer')), B.faire('bras1', P.bielle(U(), p.lb, 'noyer'))];
        m = U(); P.roue(m, np, mo, z[0], z[1], 'laiton', { bras: 5, trou: 8 }); m.tour([[8.4, 236], [8.4, 251], [6, 251.6]], 28, 'laiton'); m.dans(X.pos([0, 0, 252]), () => P.manivelle(m, 40)); B.manivelle2 = B.faire('manivelle2', m);
        if (p.c) { const r2 = Math.min(74, 150 * p.c / (p.c + np)), r1 = r2 * np / p.c; m = U(); P.courroie(m, pos, r1, [0, 0], r2, 197, 'cuir', 1.7); B.faire('courroie', m, { fixe: true }); const gorge = (m, r) => m.tour([[6, 192], [r + 1.6, 192], [r + 2, 192.8], [r, 195], [r - 1, 197], [r, 199], [r + 2, 201.2], [r + 1.6, 202], [6, 202]], 56, 'laiton', { creux: false }); m = U(); gorge(m, r2); B.poulie = B.faire('poulie', m); m = U(); gorge(m, r1); m.tour([[7, 180], [7, 240]], 24, 'acier', { creux: false }); B.poulie2 = B.faire('poulie2', m); }
        else B.poulie = B.poulie2 = null;
      }
    }

    /* ── avancer : la manivelle va dans les deux sens ; l'encre ne se pose qu'où elle n'est pas encore passée ── */
    function encrer(a, b) { // de a vers b tours, sur la grille du tracé : les mêmes points que GV.cine.tracer
      let der = 1e9; const p = q(), v = Math.abs(p.vitesse || .25), pts = [], sens = b > a ? 1 : -1, pt = (u) => { der = u; lit = lire(p, u); pts.push(lit.papier[0], lit.papier[1], 1, t0 + u / v); };
      return { pts, faire(de, debut) { if (debut) pt(de); for (let i = sens > 0 ? Math.floor(de / dh + 1e-6) + 1 : Math.ceil(de / dh - 1e-6) - 1; sens > 0 ? i * dh <= b + 1e-9 : i * dh >= b - 1e-9; i += sens) pt(i * dh); if (Math.abs(b - F.tours) < 1e-9 && sens > 0 && Math.abs(der - b) > 1e-7) pt(b); if (debut && pts.length) pts[2] = S.morceaux.length ? 0 : 1; } };
    }
    function avancer(vers, sec) {
      const de = tours; if (vers === de) return; tours = vers; const plein = arc && arc[1] - arc[0] >= F.tours - 1e-9;
      if (!leve && !plein) {
        if (!arc) { arc = [de, de]; arcs.push(arc); const e = encrer(de, vers); e.faire(de, true); if (vers > de) arc[1] = vers; else arc[0] = vers; borner(e, de); }
        else if (vers > arc[1]) { const f = Math.min(vers, arc[0] + F.tours), e = encrer(arc[1], f), saut = arc.cote === -1; e.faire(arc[1], saut); arc.cote = 1; arc[1] = f; borner(e); } else if (vers < arc[0]) { const f = Math.max(vers, arc[1] - F.tours), e = encrer(arc[0], f), saut = arc.cote !== -1; e.faire(arc[0], saut); arc.cote = -1; arc[0] = f; borner(e); }
      }
      lit = lire(q(), tours);
      if (!sec && ctx.son && ctx.son.coup) { dents += Math.abs(vers - de) * (mode === 'train' ? q().a : q().R); if (dents > 1 && performance.now() - (S.sonDent || 0) > 75) { dents = 0; S.sonDent = performance.now(); ctx.son.coup('dent', borne(.08 + Math.abs(vit) * .12, .05, .4), { hauteur: .5 }); } }
    }
    const borner = (e) => { if (e.pts.length) { S.poser(Float32Array.from(e.pts), outilP); touche = true; } };
    const complet = () => arc && arc[1] - arc[0] >= F.tours - 1e-6;
    function mecanique(dt) {
      tp += dt; levee += ((leve || phase !== 'trace' ? 1 : 0) - levee) * (1 - Math.exp(-dt * 8)); if (lit) { const k = 1 - Math.exp(-dt * 3), c = mode === 'train' ? lit.plume : lit.contact; suivi[0] += (c[0] * .94 - suivi[0]) * k; suivi[1] += (c[1] * .94 - suivi[1]) * k; }
      if (phase === 'trace') {
        const but = moteur ? Math.abs(q().vitesse || .25) * cadence : 0; if (!main) { if (moteur) vit += (but - vit) * (1 - Math.exp(-dt * 1.8)); else vit *= Math.exp(-dt / 1.1); if (Math.abs(vit) < .002 && !moteur) vit = 0; if (vit) { let v = tours + vit * dt; const fin = arc ? arc[0] + F.tours : F.tours; if (moteur && !leve && tours <= fin && v >= fin) v = fin; avancer(v); } }
        if (complet() && !ferme && !main) { ferme = true; if (moteur || Math.abs(vit) < .05) passer(); } else if (ferme && !main && Math.abs(vit) < .05) passer();
        if (ctx.son && ctx.son.frotter && Math.abs(vit) > .02) { ctx.son.frotter('manivelle', borne(Math.abs(vit) * .5, 0, 1)); if (!leve && !complet()) ctx.son.frotter('plume', borne(Math.abs(vit) * .6, 0, 1)); }
      } else if (phase === 'roue') { if (tp > 1.9) { phase = 'trace'; ip = glisse.vers; glisse = null; entrer(ip); ferme = false; dire('etat'); } }
      else if (phase === 'repos') { if (tp > 8 && cam.promenade) enchainer(); }
      else if (phase === 'change') { if (tp > 1.1 && !suite.net) { suite.net = true; const s0 = suite; const t = tp; suite = null; commencer(s0.p, Object.assign({}, s0.o, { doucement: false })); phase = 'change'; tp = t; suite = { net: true }; } if (tp > 2.3) { phase = 'trace'; suite = null; dire('etat'); } }
    }
    function passer() { // la passe est finie : une autre roue, un autre trou, ou la feuille est achevée
      if (ip + 1 < passes.length) { t0 += duree(q(), F); glisse = { vers: ip + 1, de: q(), a: passes[ip + 1], angle: lit ? lit.manivelle || 0 : 0 }; phase = 'roue'; tp = 0; vit = 0; if (mode === 'train') tp = 1.4; } else finir();
    }
    function finir(sec) { phase = 'repos'; tp = sec ? -1e9 : 0; vit = 0; if (!sec) dire('oeuvre', oeuvre()); dire('etat'); }
    function enchainer() { const L = toutes(), i = L.findIndex((x) => x.id === id); if (L.length) appliquer(L[(i + 1) % L.length].id); }
    const toutes = () => ((GV.reglages && GV.reglages.compas) || []).concat((GV.reglages && GV.reglages.train) || []);
    function oeuvre() {
      const n = passes.map((p, i) => { const x = {}; for (const k in p) if (JSON.stringify(p[k]) !== JSON.stringify(base[k])) x[k] = p[k]; if (!x.couleur && passes.length > 1) x.couleur = p.couleur || S.outil.couleur; return x; }), pr = Object.assign({}, base); delete pr.couleur; delete pr.largeur; if (passes.length > 1) pr.passes = n; else if (passes[0].duree) pr.duree = passes[0].duree;
      const o = N.oeuvre({ machine: mode, nom, parametres: JSON.parse(JSON.stringify(pr)), points: S.points(), outil: Object.assign({}, S.outil, passes.length > 1 ? {} : outilP), support: Object.assign({}, S.support) });
      const net = !arc ? 0 : arcs.length === 1 && arc[0] === 0 ? arc[1] : -1; if (net < 0) o.figee = true; else if (!(complet() && ip === passes.length - 1)) o.jusqua = t0 + net / Math.abs(q().vitesse || .25); if (o.figee) { const c = []; let i0 = 0; for (const x of S.morceaux) { c.push({ i0, couleur: x.outil.couleur, largeur: x.outil.largeur }); i0 += x.p.length / 4; } o.couches = c; } return o;
    }

    /* ── les pièces à leur place ── */
    function placer() {
      const p = q(); let ds = 0, dz = 0; if (phase === 'change') { const k = tp < 1.1 ? doux(tp / 1.1) : 1 - doux((tp - 1.1) / 1.2); ds = k * k * 900; dz = Math.sin(Math.min(1, k * 1.4) * Math.PI / 2) * 60; }
      const ang = lit.angle; B.plateau.M = X.tourZ(ang); B.feuille.M = X.mul(X.pos([ds, -ds * .35, ZF - .9 + dz]), X.tourZ(ang + ds * .0011));
      for (const k of B.rat) k.visible = !(mode === 'compas' && k.dents === (glisse && tp > .95 ? glisse.a.r : p.r));
      if (mode === 'compas') {
        let f = lit.manivelle, c = lit.centre, psi = lit.angleRoue, pl = lit.plume, mr = null; const kk = p.dehors ? -1 : 1;
        if (phase === 'roue' && glisse) { // la couronne rejoint le départ suivant pendant que les roues changent de place
          const a = glisse.a, n = C.compas.lire(a, 0), e = n.manivelle - glisse.angle, d = Math.atan2(Math.sin(e), Math.cos(e)); f = glisse.angle + d * doux((tp - .5) / 1); const meme = a.r === glisse.de.r; const de = tp < .95, w = de ? glisse.de : a; if (!meme && !de) poserRoue(a.r, a.module);
          const E = ((w.dehors ? w.R + w.r : w.R - w.r) * w.module) / 2, lib0 = [E * Math.cos(f), E * Math.sin(f)]; c = lib0; psi = de ? psi + d * doux((tp - .5) / 1) : n.angleRoue - n.manivelle + f; const tr = w.trou * w.r * w.module / 2; pl = [c[0] + tr * Math.cos(psi), c[1] + tr * Math.sin(psi)];
          if (!meme) { const u = de ? doux(tp / .9) : 1 - doux((tp - .95) / .9), but = B.pose(w.r) || X.pos([0, -520, 40]); mr = { u, but, r: w.r }; }
          roueA(w, f, c, psi, pl, mr);
        } else roueA(p, f, c, psi, pl, null);
        B.couronne.M = X.tourZ(f); B.coulisseau.M = X.tourZ(f, [c[0], c[1], 0]); const mv = P.engrener(f, CR.n, CR.d, CR.pn); B.manivelle.M = X.tourZ(mv, [CR.pos[0], CR.pos[1], 0]); B.manivelle.chaud += ((main && main.quoi === 'manivelle' ? 1 : 0) - B.manivelle.chaud) * .2;
        if (B.T) { const T = base.train, rel = P.engrener(mv, 40, B.T.dm, 100); B.pignon.M = B.manivelle.M; B.relais.M = X.tourZ(rel, [B.T.axe[0], B.T.axe[1], 0]); let x = rel, na = T.a, pos = B.T.axe; if (B.T.fou) { const g = B.T.fou, d = Math.atan2(g[1] - pos[1], g[0] - pos[0]); x = P.engrener(rel, T.a, d, 20); B.fou.M = X.tourZ(x, [g[0], g[1], 0]); na = 20; pos = g; } B.roueB.M = X.tourZ(P.engrener(x, na, Math.atan2(-pos[1], -pos[0]), T.b)); }
      } else {
        const al = lit.angleA; B.roueA.M = X.tourZ(al, [lit.axeA[0], lit.axeA[1], 0]); B.roueB.M = X.tourZ(lit.angleB, [lit.axeB[0], lit.axeB[1], 0]); const e = (i, de, h) => { B.bras[i].M = X.tourZ(Math.atan2(lit.plume[1] - de[1], lit.plume[0] - de[0]), [de[0], de[1], h]); }; e(0, lit.ma, 254); e(1, lit.mb, 266);
        B.moyeu.M = X.pos([lit.plume[0], lit.plume[1], ZF]); B.plume.M = X.pos([lit.plume[0], lit.plume[1], ZF + .15 + levee * 9]); const mv = P.engrener(al, p.a, B.V.d, B.V.np); B.manivelle2.M = X.tourZ(mv, [B.V.pos[0], B.V.pos[1], 0]); B.manivelle2.chaud += ((main ? 1 : 0) - B.manivelle2.chaud) * .2; if (B.poulie) { B.poulie.M = X.tourZ(ang); B.poulie2.M = X.tourZ(mv, [B.V.pos[0], B.V.pos[1], 0]); }
      }
    }
    function roueA(w, f, c, psi, pl, mr) {
      const g = w.dehors ? f * (1 + w.R / w.r) + Math.PI - Math.PI / w.r : f * (1 - w.R / w.r); let m = X.tourZ(g, [c[0], c[1], 0]), b = X.tourZ(psi, [c[0], c[1], 0]);
      if (mr) { const poser = (ang, z) => { // du plat au clou du râtelier, en se redressant
        const u = mr.u, o0 = [c[0], c[1], ZR[0]], o1 = [mr.but[12], mr.but[13], mr.but[14]], o = [0, 1, 2].map((i) => melange(o0[i], o1[i], u) + (i === 2 ? Math.sin(Math.PI * u) * 90 : 0)), t = RAT.a * u, a = ang * (1 - u) + (mr.r + 0) * u; return X.mul(X.mul(X.repere(o, [1, 0, 0], [0, Math.cos(t), Math.sin(t)], [0, -Math.sin(t), Math.cos(t)]), X.tourZ(a)), X.pos([0, 0, -ZR[0]])); }; const r2 = (x) => Math.atan2(Math.sin(x), Math.cos(x)); m = poser(r2(g)); b = poser(r2(psi)); }
      const ch = main && main.quoi === 'roue' ? 1 : 0; if (B.roue) { B.roue.M = m; B.barrette.M = b; B.roue.chaud += (ch - B.roue.chaud) * .2; } B.stylet.M = X.pos([pl[0], pl[1], ZF + .1 + levee * 7 + (mr ? Math.sin(Math.min(1, mr.u * 2) * Math.PI / 2) * 34 : 0)]);
    }

    /* ── les mains ── */
    const centreManivelle = () => (mode === 'train' ? [B.V.pos[0], B.V.pos[1], 268] : [CR.pos[0], CR.pos[1], 276]);
    function viser(x, y) {
      if (phase === 'change' || phase === 'roue') return null; const m = centreManivelle(), e = cam.ecran(m), k = cam.P[5] * S.h / 2 / e[3]; if (Math.hypot(e[0] - x, e[1] - y) < Math.max(44, 72 * k)) return { quoi: 'manivelle' };
      if (mode === 'compas') for (const r of B.rat) if (r.visible) { const c = cam.ecran([r.M[12], r.M[13], r.M[14]]); if (Math.hypot(c[0] - x, c[1] - y) < Math.max(13, (r.dents * RAT.m / 2 + 3) * cam.P[5] * S.h / 2 / c[3])) return { quoi: 'ratelier', dents: r.dents }; }
      const p = cam.surPlan(x, y, 232); if (p && mode === 'compas') { const c = lit.centre, R = q().r * q().module / 2; if (Math.hypot(p[0] - c[0], p[1] - c[1]) < Math.max(R + 8, 26)) return { quoi: 'roue' }; const d = Math.hypot(p[0], p[1]), a = Math.atan2(p[1], p[0]) - lit.manivelle; if ((d > 148 && d < 182) || (Math.abs(Math.sin(a)) * d < 16 && Math.cos(a) > 0 && d < 170)) return { quoi: 'roue' }; }
      if (p && mode === 'train') for (const [c, r] of [[lit.axeA, q().a * q().module / 2], [lit.axeB, q().b * q().module / 2]]) if (Math.hypot(p[0] - c[0], p[1] - c[1]) < r + 6) return { quoi: 'grande', c: c.slice(), s: c === lit.axeA ? 1 : -q().b / q().a };
      return null;
    }
    // l'angle du doigt autour de l'axe qu'il mène
    const angleDoigt = (m) => { const c = m.cible.quoi === 'manivelle' ? centreManivelle() : m.cible.quoi === 'grande' ? [m.cible.c[0], m.cible.c[1], 245] : [0, 0, 240], p = cam.surPlan(m.x, m.y, c[2]); return p ? [Math.atan2(p[1] - c[1], p[0] - c[0]), Math.hypot(p[0] - c[0], p[1] - c[1])] : null; };
    function prendre(m) { if (m.cible.quoi === 'ratelier') return true; if (main || phase !== 'trace') return false; const a = angleDoigt(m); if (!a) return false; m.a = a[0]; main = { quoi: m.cible.quoi, m }; moteur = false; m.v = 0; return true; }
    function mener(m, dt) {
      if (!main || main.m !== m) return; const a = angleDoigt(m); let d = 0; if (a && a[1] > 7) { d = Math.atan2(Math.sin(a[0] - m.a), Math.cos(a[0] - m.a)); m.a = a[0]; } const k = m.cible.quoi === 'manivelle' ? (mode === 'train' ? -B.V.np / q().a : -1 / CR.k) : m.cible.quoi === 'grande' ? m.cible.s : 1;
      m.du = (m.du || 0) + borne(d * k / TAU, -.2, .2); const pas = m.du * (1 - Math.exp(-dt * 26)); m.du -= pas; vit += (pas / Math.max(dt, .004) - vit) * .35; if (Math.abs(pas) > 1e-7) avancer(tours + pas);
    }
    function lacher(m, annule) { if (main && main.m === m) { main = null; if (annule) vit = 0; vit = borne(vit, -2.4, 2.4); } }
    function toucher(m) { if (m.cible.quoi === 'ratelier') autrePasse({ r: m.cible.dents }); }
    // une autre roue, un autre trou… : si la passe a déjà de l'encre, on en superpose une nouvelle
    function autrePasse(x) {
      if (phase !== 'trace' && phase !== 'repos') return; const p = Object.assign({}, q(), x); delete p.duree; if (mode === 'compas' && !C.compas.valide(p)) { dire('dire', 'Cette roue ne tient pas dans l’anneau.'); return; } if (mode === 'compas' && p.dehors && (p.R + p.r) * p.module / 2 > 150) { dire('dire', 'Cette roue est trop grande pour tourner autour.'); return; }
      const vierge = !arc || arc[1] - arc[0] < .002; if (vierge && phase === 'trace') { passes[ip] = p; entrer(ip); }
      else { if (phase === 'trace' && !complet()) { const v = Math.abs(q().vitesse || .25); if (arcs.length === 1 && arc[0] === 0) q().duree = arc[1] / v; } const d = duree(q(), F); passes.length = ip + 1; p.couleur = x.couleur || p.couleur; passes.push(p); t0 += d; glisse = { vers: ip + 1, de: q(), a: p, angle: lit.manivelle || 0 }; phase = 'roue'; tp = p.r === q().r ? .9 : 0; vit = 0; ferme = false; moteur = true; }
      dire('etat');
    }

    /* ── le contrat ── */
    function appliquer(x) {
      const r = typeof x === 'string' ? toutes().find((y) => y.id === x) : x; if (!r) return; id = r.id; nom = r.nom || ''; const change = () => { S.outil = Object.assign({}, S.outil, r.outil || {}); if (r.rendu) S.habiller(r.rendu); }; change(); moteur = true; leve = false; commencer(r.parametres, { doucement: S.pret && touche }); dire('dire', r.nom + (r.phrase ? ' · ' + r.phrase : '')); dire('etat');
    }
    const cur = (cle, nm, min, max, pas, valeur, unite, groupe, aide) => ({ cle, nom: nm, type: 'curseur', min, max, pas, valeur, unite, groupe, aide }), liste = (L) => L.map((x) => ({ id: String(x), nom: x + ' dents' }));
    const refaire = (x) => { const p = Object.assign({}, base, x); if (passes.length > 1) p.passes = passes.map((y) => { const z = Object.assign({}, y, x); return z; }); if (p.passes) for (const y of p.passes) if (!C.compas.valide(y)) y.r = Math.max(24, y.R - 12); if (mode === 'compas' && !C.compas.valide(p)) p.r = Math.max(24, p.R - 12); commencer(p, { doucement: true }); };
    const inst = {
      taille: S.taille, image: S.image, photo: S.photo, actif: S.actif, detruire: S.detruire, rendu: S.rendu, oeuvre: () => (touche ? oeuvre() : null), appliquer,
      charger(o, r) { r = r || {}; if (o.outil) S.outil = Object.assign({}, S.outil, o.outil); if (o.support) S.support = Object.assign({}, S.support, o.support); nom = o.nom || ''; moteur = true; leve = false; const p = o.parametres; let j = o.jusqua; if (j == null && r.part) { const T = N.tracer(o.machine, p).points; j = r.part * (T.length ? T[T.length - 1] : 0); } if (o.figee && o.points) { commencer(p, {}); S.poser(o.points, S.outil); touche = true; finir(true); } else commencer(p, { jusqua: r.fini ? 0 : j || 0, fini: !!r.fini }); },
      vues: () => [{ id: 'machine', nom: 'La machine' }, { id: 'feuille', nom: 'La feuille' }, { id: 'dents', nom: 'Les dents' }, { id: 'dessous', nom: 'De côté' }, { id: 'atelier', nom: 'L’atelier' }], vue: S.vue,
      actions: () => [
        { id: 'pause', nom: moteur ? 'Arrêter' : 'Lancer', icone: S.ico(moteur ? '<path d="M8 5v14M16 5v14"/>' : '<path d="M7 5l12 7-12 7z"/>'), actif: !moteur, principal: true },
        { id: 'nouvelle', nom: 'Nouvelle feuille', icone: S.ico('<path d="M6 3h9l4 4v14H6zM15 3v4h4M12.5 11v6M9.5 14h6"/>') },
        { id: 'passe', nom: 'Autre trou', icone: S.ico('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="16.500" cy="12" r="1.500"/>') },
        { id: 'plume', nom: leve ? 'Poser la pointe' : 'Lever la pointe', icone: S.ico('<path d="M5 19l3-8 9-7-6 10-4 3zM5 19l4-4"/>'), actif: leve },
        { id: 'vitesse', nom: 'Cadence ×' + String(cadence).replace('.', ','), icone: S.ico('<path d="M4 17a8.500 8.500 0 1 1 16 0M12 14l4-5"/>') },
        { id: 'promenade', nom: 'Se promener', icone: S.ico('<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>'), actif: cam.promenade },
      ].filter((a) => a.id !== 'passe' || mode === 'compas'),
      agir(a) {
        if (a === 'pause') { moteur = !moteur; if (!moteur) vit *= .6; else if (phase === 'repos') commencer(oeuvreVide(), { doucement: true }); } else if (a === 'nouvelle') { moteur = true; commencer(oeuvreVide(), { doucement: true }); } else if (a === 'passe') { const t = q().trou; autrePasse({ trou: t > .45 ? +(t - .2).toFixed(2) : .95 }); }
        else if (a === 'plume') { leve = !leve; if (leve) arc = null; } else if (a === 'vitesse') { const V = [1, 2, 3, 6, 12]; cadence = V[(V.indexOf(cadence) + 1) % V.length]; } else if (a === 'promenade') S.promener(); dire('etat');
      },
      prereglages: () => toutes().map((r) => ({ id: r.id, nom: r.nom, phrase: r.phrase })),
      reglages() {
        const p = q(), rendu = [{ cle: 'rendu', nom: 'Papier et encre', type: 'choix', options: S.rendus(), valeur: S.support.rendu, groupe: 'Trait' }, cur('largeur', 'Largeur de la pointe', .15, .9, .01, S.outil.largeur, 'mm', 'Trait')];
        if (mode === 'train') return [cur('a', 'Première roue', 36, 80, 1, p.a, 'dents', 'Les roues', phraseFermeture()), cur('b', 'Seconde roue', 36, 80, 1, p.b, 'dents', 'Les roues'), cur('c', 'Roue du plateau (0 : feuille fixe)', 0, 120, 1, p.c, 'dents', 'Les roues'), cur('ea', 'Excentrique de la première', 6, 44, 1, p.ea, 'mm', 'Les bielles'), cur('eb', 'Excentrique de la seconde', 6, 44, 1, p.eb, 'mm', 'Les bielles'), cur('cadence', 'Cadence', .5, 12, .1, cadence, '×', 'Mouvement'), ...rendu];
        const W = [...new Set(RAT.roues.map((r) => r[0]).concat(C.COFFRET.roues, [p.r]))].sort((a, b) => a - b).filter((r) => C.compas.valide(Object.assign({}, p, { r })) && (!p.dehors || (p.R + r) * p.module / 2 < 150));
        return [{ cle: 'r', nom: 'Roue', type: 'choix', options: liste(W), valeur: String(p.r), groupe: 'Les roues', aide: phraseFermeture() }, cur('trou', 'Trou de la pointe', 0, 1, .01, +(+p.trou).toFixed(2), '', 'Les roues', 'De 0, au centre, à 1, au bord de la roue.'), cur('decale', 'Posée plus loin', 0, 24, .5, +((p.depart || 0) * p.R).toFixed(1), 'dents', 'Les roues'),
          { cle: 'R', nom: 'Anneau', type: 'choix', options: liste([...new Set(C.COFFRET.anneaux.concat([p.R]))].sort((a, b) => a - b)), valeur: String(p.R), groupe: 'L’anneau' }, { cle: 'dehors', nom: 'La roue tourne autour', type: 'bascule', valeur: !!p.dehors, groupe: 'L’anneau' },
          { cle: 'train', nom: 'La feuille tourne aussi', type: 'bascule', valeur: !!p.train, groupe: 'Le petit train' }, ...(p.train ? [cur('ta', 'Roue de la manivelle', 20, 60, 1, p.train.a, 'dents', 'Le petit train'), cur('tb', 'Roue de la feuille', 40, 96, 1, p.train.b, 'dents', 'Le petit train'), { cle: 'inverse', nom: 'Une roue de plus : l’autre sens', type: 'bascule', valeur: !!p.train.inverse, groupe: 'Le petit train' }] : []),
          cur('cadence', 'Cadence', .5, 12, .1, cadence, '×', 'Mouvement'), ...rendu];
      },
      regler(c, v) {
        if (c === 'cadence') cadence = +v; else if (c === 'rendu') { S.rendu(v); if (N.RENDUS && N.RENDUS[v]) S.outil = Object.assign({}, S.outil, { couleur: N.RENDUS[v].encre }); } else if (c === 'largeur') { S.outil = Object.assign({}, S.outil, { largeur: +v }); outilP = Object.assign({}, outilP, { largeur: +v }); }
        else if (mode === 'train') { const x = Object.assign({}, base, { [c]: Math.round(+v) }); if (c === 'c' && x.c && x.c < 40) x.c = v < base.c ? 0 : 40; if (c === 'ea') x.ea = Math.min(x.ea, x.a * x.module / 2 - 7); if (c === 'eb') x.eb = Math.min(x.eb, x.b * x.module / 2 - 7); const D = (x.a + x.b) * x.module / 2; x.centre = [0, -Math.sqrt(Math.max(400, x.la * x.la - D * D / 4))]; if (C.train.valide(x)) commencer(x, { doucement: true }); else dire('dire', 'Les bielles ne se rejoindraient plus.'); }
        else if (c === 'r') autrePasse({ r: +v }); else if (c === 'trou') autrePasse({ trou: +v }); else if (c === 'decale') autrePasse({ depart: +v / q().R });
        else if (c === 'R') { const R = +v, mo = Math.min(1.35, +(203 / R).toFixed(3)); refaire({ R, module: mo }); } else if (c === 'dehors') refaire(v ? { dehors: true, R: Math.min(base.R, 105), r: Math.min(q().r, 30) } : { dehors: false }); else if (c === 'train') refaire({ train: v ? { a: 24, b: 84 } : null }); else if (c === 'ta' || c === 'tb' || c === 'inverse') { const T = Object.assign({}, base.train); T[c === 'ta' ? 'a' : c === 'tb' ? 'b' : 'inverse'] = c === 'inverse' ? !!v : Math.round(+v); refaire({ train: T }); }
        dire('etat');
      },
      etat: () => { const o = oeuvre(); return { v: 1, id, nom, parametres: o.parametres, jusqua: o.jusqua, machine: mode, figee: !!o.figee, points: o.figee ? N.b64.coder(o.points) : undefined, outil: S.outil, support: S.support, cadence, moteur, vue: cam.promenade ? 'promenade' : cam.vue === 'libre' ? 'machine' : cam.vue }; },
      restaurer(e) { if (!e || !e.parametres) return; id = e.id; cadence = e.cadence || cadence; const mo = e.moteur !== false; inst.charger({ machine: e.machine, nom: e.nom, parametres: e.parametres, jusqua: e.jusqua, figee: e.figee, points: e.figee && e.points ? N.b64.decoder(e.points) : null, outil: e.outil, support: e.support }, { fini: e.jusqua == null && !e.figee }); moteur = mo; if (e.vue === 'promenade') { if (!cam.promenade) S.promener(); } else if (e.vue) cam.aller(e.vue, 0); },
      _: { A, B, cam, S, get lit() { return lit; }, get tours() { return tours; }, get passes() { return passes; }, get F() { return F; }, get phase() { return phase; }, get points() { return S.points(); }, get vit() { return vit; }, viser, centreManivelle },
    };
    const oeuvreVide = () => { const o = oeuvre().parametres; delete o.duree; if (o.passes) o.passes.forEach((x) => { delete x.duree; }); return o; };
    { const L = toutes(), r = L.find((x) => x.id === 'pervenche') || L[0]; if (r) { id = r.id; nom = r.nom; S.outil = Object.assign({}, S.outil, r.outil || {}); S.habiller(r.rendu || 'ivoire'); commencer(r.parametres, { jusqua: .35 * N.tracer('compas', r.parametres).points.slice(-1)[0] }); } else commencer(C.defaut('compas'), {}); }
    placer(0); cam.avancer(0); S.pret = true; return inst;
  }
  (GV.bancs = GV.bancs || {}).compas = { id: 'compas', nom: 'Le compas aux mille dents', phrase: 'Une roue roule dans un anneau de laiton ; la pointe suit.', creer };
})();

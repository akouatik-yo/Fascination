/* L'Auberge · les deux voyageurs : la chambre d'Ames.
   La chambre apparente est un parallélépipède ordinaire. La vraie chambre en est l'image par
       P' = O + (P − O) · K / (1 + a·x)          (O : l'œilleton, x : écart latéral)
   Chaque point glisse sur le rayon qui le joint à l'œilleton : de là, rien ne change ; et les plans restent plans (c'est une
   homographie). Les deux voyageurs ont le même maillage et la même hauteur ; eux ne sont jamais déformés. */
(function (AU) {
  'use strict';
  const m3 = AU.m3, V = m3.V, X = m3.X;
  const LX = 1.8, P = 3.6, H = 2.9, O = [0, 0, 1.42], TAILLE = 1.30, TABLE = -2.25;
  const AMAX = 0.34, PLACES = [[-0.98, 2.95], [0.98, 2.95]];       // places apparentes sur le plancher
  m3.matiere('carreaux', { couche: 'tableau', teinte: [1, 1, 1], rug: 0.22 });
  m3.matiere('papier2', { couche: 'papier', teinte: [0.85, 0.20, 0.22], rug: 0.72, relief: 0.002, taille: 0.85 });
  m3.matiere('plateau', { couche: 'noyer', teinte: [0.80, 1.0, 1.0], rug: 0.80, relief: 0.002, taille: 0.7 });      // la table : cirée de longue date, sans éclat
  m3.matiere('chene2', { couche: 'chene', teinte: [0.95, 0.85, 0.72], rug: 0.45, relief: 0.003, taille: 0.8 });

  /* dallage : marbre crème et noir, joints fins ; peint à plat, l'homographie fait le reste */
  function dallage(L) {
    const cv = document.createElement('canvas'); cv.width = cv.height = L; const c = cv.getContext('2d'), al = AU.noyau.alea(5), N = 8, t = L / N;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const s = (i + j) & 1, b = al() * 14 - 7; c.fillStyle = s ? `rgb(${222 + b},${206 + b},${176 + b})` : `rgb(${38 + b * 0.6},${30 + b * 0.6},${28 + b * 0.6})`; c.fillRect(i * t, j * t, t, t);
      c.save(); c.beginPath(); c.rect(i * t, j * t, t, t); c.clip();
      for (let v = 0; v < 7; v++) { let x = (i + al()) * t, y = (j + al()) * t, a = al() * 6.3; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 14; k++) { a += (al() - 0.5) * 1.1; x += Math.cos(a) * t * 0.07; y += Math.sin(a) * t * 0.07; c.lineTo(x, y); } c.strokeStyle = s ? `rgba(150,112,76,${0.10 + al() * 0.16})` : `rgba(222,190,150,${0.06 + al() * 0.16})`; c.lineWidth = 0.8 + al() * 3; c.stroke(); }
      c.restore();
    }
    c.strokeStyle = '#4a3626'; c.lineWidth = L / 380; for (let i = 0; i <= N; i++) { c.beginPath(); c.moveTo(i * t, 0); c.lineTo(i * t, L); c.moveTo(0, i * t); c.lineTo(L, i * t); c.stroke(); }
    return cv;
  }

  function batir(B) {
    const F = m3.F, fl = [], g = { grain: 0.028, sub: 0.14 }, CB = [1, 0.70, 0.42], hl = 0.86, e = 0.09;
    B.pas(0.1);
    /* ── dedans, en coordonnées apparentes ── */
    B.mat('carreaux').plaque([-LX, 0, 0], [2 * LX, 0, 0], [0, P, 0], Object.assign({}, g, { uv: [0, 0, 1, 1] }));
    const fen = [[-1.04, 0.36], [1.04, 0.36]], z0 = 1.12, z1 = 2.28;
    const murs = [{ m: X.pos(0, P, 0), a: -LX, b: LX, tr: fen.map(([x, d]) => [x - d, x + d, z0, z1]) }, { m: X.repere([-LX, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, 1]), a: 0, b: P, tr: [] }, { m: X.repere([LX, 0, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1]), a: -P, b: 0, tr: [] }];
    for (const w of murs) B.avec(w.m, () => {
      const L = w.b - w.a; B.mat('chene2').plaque([w.a, 0, 0], [L, 0, 0], [0, 0, hl], g); B.mat('papier2').mur([w.a, 0, hl], [1, 0, 0], [0, 0, 1], L, H - hl, w.tr.map((t) => [t[0] - w.a, t[1] - w.a, t[2] - hl, t[3] - hl]), g);
      B.mat('chene2'); for (const [p, z] of [['plinthe', 0], ['cimaise', hl]]) B.moulure(F.profils[p], [[w.b, 0, z], [w.a, 0, z]], [0, -1, 0]);
      B.mat('platre').moulure(F.profils.corniche, [[w.b, 0, H], [w.a, 0, H]], [0, -1, 0]); B.mat('chene2');
      const n = 6, pw = L / n; for (let k = 0; k < n; k++) F.cadre(B, w.a + k * pw + 0.07, w.a + (k + 1) * pw - 0.07, 0.25, hl - 0.13, 0, F.profils.panneau, { pas: 0.1 });
      /* fenêtres : nuit bleue, petits bois */
      for (const t of w.tr) {
        const [xa, xb, za, zb] = t; F.fenetre(B, xa, xb, za, zb, 2, 3);
      }
    });
    /* la corniche fait le tour, jusque derrière l'œil : on ne la voit que couvercle ôté */
    B.avec(X.repere([0, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1]), () => B.mat('platre').moulure(F.profils.corniche, [[LX, 0, H], [-LX, 0, H]], [0, -1, 0]));
    /* entre les fenêtres : un miroir doré et sa console, appliques */
    B.avec(X.pos(0, P - 0.01, 1.72), () => { F.cadreDore(B, 0.19, 0.27, 0.075, 0.035, { pas: 0.009, nt: 18, feuille: 0.075 }); B.mat('fer').teinte(1, 1, 1); B.quad([-0.2, -0.004, -0.28], [0.2, -0.004, -0.28], [0.2, -0.004, 0.28], [-0.2, -0.004, 0.28]); });
    /* plafond : poutres ; c'est le couvercle (objet 1) */
    B.objet(1); B.mat('platre').plaque([-LX, P, H], [2 * LX, 0, 0], [0, -P, 0], g); B.mat('chene2'); for (const x of [-1.35, -0.45, 0.45, 1.35]) B.boite(x - 0.06, x + 0.06, 0, P, H - 0.13, H, { fil: 'y', sans: 'h' });
    B.mat('chene').plaque([-LX - e, -e, H + e], [2 * LX + 2 * e, 0, 0], [0, P + 2 * e, 0], { grain: 0.05, sub: 0.2, tourne: 1 }); B.boite(-LX - e, LX + e, -e, P + e, H, H + e, { fil: 'x', sans: 'hb' });
    /* la suspension : lampe à pétrole de laiton, juste au-dessus de l'œilleton (là où la déformation est nulle) */
    B.avec(X.pos(0, 1.95, 1.98), () => { B.mat('laiton'); B.tour([[0, -0.10], [0.012, -0.095], [0.02, -0.085], [0.05, -0.075], [0.066, -0.05], [0.06, -0.022], [0.034, -0.006], [0.02, 0.0], [0.022, 0.018], [0.03, 0.02], [0.028, 0.032, 0], [0.012, 0.034]], 24); B.tour([[0.20, 0.17], [0.206, 0.172], [0.15, 0.225], [0.09, 0.262], [0.035, 0.28], [0.028, 0.30]], 30); B.mat('platre').tour([[0.145, 0.221], [0.198, 0.168]], 30); B.mat('laiton'); for (const s of [-1, 1]) B.tube([[s * 0.058, 0, -0.03], [s * 0.115, 0, 0.0], [s * 0.15, 0, 0.09], [s * 0.145, 0, 0.18], [s * 0.10, 0, 0.255]], 0.0055, 6); B.tube([[0, 0, 0.29], [0, 0, H - 1.98 - 0.0]], 0.006, 6); B.tour([[0.05, H - 1.98 - 0.03], [0.04, H - 1.98 - 0.01], [0.05, H - 1.98]], 16); });
    fl.push({ p: [0, 1.95, 2.012], h: 0.085, groupe: 1, graine: 3, f: 1.3 });
    B.objet(0);
    /* ── dehors : planches brutes, tasseaux, tranche des cloisons ── */
    B.mat('chene'); const x = LX + e, y = P + e, z = -e, op = { grain: 0.05, sub: 0.2 };
    B.plaque([x, y, z], [-2 * x, 0, 0], [0, 0, H + e], op); B.plaque([-x, y, z], [0, -y - e, 0], [0, 0, H + e], op); B.plaque([x, -e, z], [0, y + e, 0], [0, 0, H + e], op); B.plaque([-x, y, z], [2 * x, 0, 0], [0, -y - e, 0], op);
    const r = 0.055; B.mur([-x, -e, z], [1, 0, 0], [0, 0, 1], 2 * x, H + e, [[x - r, x + r, O[2] - z - r, O[2] - z + r]], op);
    B.mat('platre').mur([x, 0, 0], [-1, 0, 0], [0, 0, 1], 2 * x, H, [[x - r, x + r, O[2] - r, O[2] + r]], op);      // face intérieure de la cloison de l'œilleton
    B.mat('noyer'); for (const u of [-1.7, -0.6, 0.6, 1.7]) B.boite(u - 0.045, u + 0.045, y, y + 0.06, z, H, { sans: 'a' }); B.boite(-x, x, y, y + 0.045, 1.3, 1.4, { fil: 'x', sans: 'a' });
    for (const s of [-1, 1]) for (const v of [0.3, 1.8, 3.3]) B.boite(Math.min(s * x, s * (x + 0.06)), Math.max(s * x, s * (x + 0.06)), v - 0.045, v + 0.045, z, H, { sans: s < 0 ? 'd' : 'g' });
    B.mat('chene'); B.boite(-x, x, P, y, H, H + 0.004, { fil: 'x' }); B.boite(-x, x, -e, 0, H, H + 0.004, { fil: 'x' }); B.boite(-x, -LX, -e, y, H, H + 0.004, { fil: 'y' }); B.boite(LX, x, -e, y, H, H + 0.004, { fil: 'y' });
    /* l'œilleton de laiton, sur la face avant */
    B.avec(X.repere([0, -e, O[2]], [1, 0, 0], [0, 0, 1], [0, -1, 0]), () => { B.mat('laiton'); B.tour([[0.045, -e], [0.045, 0.02], [0.052, 0.034], [0.07, 0.036], [0.082, 0.026], [0.088, 0.012], [0.12, 0.01], [0.13, 0.006], [0.132, 0]].reverse(), 40); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; B.avec(X.pos(0.107 * Math.cos(a), 0.107 * Math.sin(a), 0.01), () => B.tour([[0.008, 0], [0.007, 0.004], [0, 0.006]], 8)); } });
    /* ── la table et la salle autour (jamais déformées) ── */
    B.objet(2); B.pas(0.4); B.mat('plateau').plaque([-8, -9, TABLE], [16, 0, 0], [0, 20, 0], { grain: 0.075, sub: 0.4, tourne: 1 });
    B.mat('papier'); const Z = 15; B.plaque([-8, 11, TABLE - 2], [16, 0, 0], [0, 0, Z + 4], { grain: 0.2, sub: 1 }); B.plaque([-8, -9, TABLE - 2], [0, 20, 0], [0, 0, Z + 4], { grain: 0.2, sub: 1 }); B.plaque([8, 11, TABLE - 2], [0, -20, 0], [0, 0, Z + 4], { grain: 0.2, sub: 1 });
    /* béquilles : de la table jusque sous le plancher incliné ; leur hauteur suit la déformation (objets 5 à 8) */
    B.pas(0.15); [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach((q, i) => { B.objet(5 + i); B.mat('noyer').boite(-0.07, 0.07, -0.07, 0.07, 0, 1, { sans: 'b' }); B.boite(-0.13, 0.13, -0.13, 0.13, 0, 0.05, { sans: 'b' }); });
    /* ── les voyageurs : deux fois le même maillage ── */
    const vo = m3.voyageur(); for (const o of [3, 4]) { B.objet(o); B.mat('peint'); for (const q of vo) B.poser(q); }
    /* étalons : deux règles identiques, invisibles tant qu'on ne les demande pas */
    for (const o of [9, 10]) { B.objet(o); for (let k = 0; k < 10; k++) { B.mat('peint').teinte(...(k & 1 ? [0.70, 0.12, 0.07] : [0.97, 0.92, 0.80])).boite(-0.018, 0.018, -0.018, 0.018, k / 10, (k + 1) / 10); } B.teinte().mat('laiton'); B.boite(-0.075, 0.03, -0.022, 0.022, 0.992, 1.0, { fil: 'x' }); B.boite(-0.05, 0.05, -0.05, 0.05, 0, 0.012); }
    /* la bille de laiton : elle roule où la vraie pente l'emmène */
    B.objet(11).mat('laiton'); B.grille(28, 16, (i, j) => { const a = i / 28 * 6.283185, b = (j / 16 - 0.5) * Math.PI, n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; return { p: n, n, u: 0, v: 0 }; }); B.mat('noyer'); B.tour([[0.9975, -0.09], [1.004, -0.07], [1.006, 0], [1.004, 0.07], [0.9975, 0.09]], 28);
    B.objet(0);

    return { flammes: fl, boite: [[-LX, 0, 0], [LX, P, H]], centre: [0, 1.7, 1.5], echelle: 0.8, loin: 22, rebonds: [90, 40], expo: 2.1, eMoy: 0.9, mobile: true, amesN: 2, CB, lumieres: [] };
  }

  AU.bancs.voyageurs = {
    id: 'voyageurs', nom: 'Les deux voyageurs', phrase: 'Regarde par l’œilleton : lequel est le plus grand ?',
    creer(hote, ctx) {
      let bille = null, a = 0.28, vue = 'oeilleton', revele = false, etalons = false, ordre = 0, marche = null, couv = 0, couvBut = 0, leve = 0, leveBut = 0, doux = !!ctx.reduit, S = null, scene = null;
      /* hauteur mesurée sur le maillage : les cotes affichées et les étalons s'y accordent au dixième de millimètre */
      const stature = m3.voyageur().reduce((r, g) => { for (let i = 2; i < g.pos.length; i += 3) { if (g.pos[i] < r[0]) r[0] = g.pos[i]; if (g.pos[i] > r[1]) r[1] = g.pos[i]; } return r; }, [9, -9]);
      const kk = (x) => 1 / (1 + a * x), vrai = (p) => V.add(O, V.mul(V.sub(p, O), kk(p[0])));
      const M = m3.moteur(hote, ctx, { id: 'voyageurs', figures: ['voyageur'], batir(B) { scene = batir(B); scene.ames = [...O, a]; scene.placer = () => placer(); scene.pose = () => { const e = etalons; etalons = true; placer(); etalons = e; }; eclairer(); return scene; }, tableau: () => dallage(2048) });
      /* les lampes sont posées dans la chambre apparente et leur puissance suit le carré de l'agrandissement : ainsi la pièce paraît
         éclairée également, comme dans les vraies chambres d'Ames */
      function eclairer() {
        const L = [], CB = scene.CB, lampe = (p, f, n, ray, g, axe, th) => { const k = kk(p[0]); L.push({ pts: [vrai(p)], couleur: CB.map((c) => c * f * k * k), groupe: g || 0, n, rayon: [ray * k, ray * k], axe: axe || [0, 1, 0], th: th || 2.0 });  };
        lampe([-1.2, 1.0, 1.9], 1.35, 12, 0.10); lampe([1.2, 1.0, 1.9], 1.0, 12, 0.10); lampe([0, 1.95, 2.07], 1.9, 20, 0.03, 1, [0, 0, -1], 1.9);
        for (const x of [-1.04, 1.04]) { const c = vrai([x - 0.34, P + 0.055, 1.14]), u = V.sub(vrai([x + 0.34, P + 0.055, 1.14]), c), w = V.sub(vrai([x - 0.34, P + 0.055, 2.26]), c); L.push({ genre: 'rect', o: c, eu: u, ev: w, couleur: [0.16, 0.28, 0.62], groupe: 2, n: 8 }); }
        /* la lampe de la salle, au-dessus de la maquette */
        L.push({ pts: [[2.2, -3.4, 4.6]], couleur: [62, 45, 29], groupe: 2, n: 48, rayon: [0.35, 0.2], axe: [0, 0, -1] }); L.push({ pts: [[-5.4, 4.5, 4.2]], couleur: [26, 18, 11.5], groupe: 2, n: 40, rayon: [1.0, 0.5], axe: [0, 0, -1] });
        /* et la grande suspension, au-dessus et en avant : couvercle ôté, elle éclaire toute la chambre d'un coup */
        L.push({ pts: [[1.0, -3.2, 9.4]], couleur: [150, 118, 84], groupe: 2, n: 48, rayon: [0.8, 0.8], axe: [0, 0, -1] });
        scene.lumieres = L;
      }
      function placer() {
        S = M.S; if (!S) return; S.ames = [...O, a]; const m = (o, X4) => S.matrices.set(X4, o * 16);
        const pos = [0, 1].map((i) => { const t = marche ? marche.t : 0, q = (marche ? 1 : 0), de = PLACES[(i + ordre) & 1], a2 = PLACES[(i + ordre + 1) & 1]; if (!q) return { p: de, r: 0 }; const e = t * t * (3 - 2 * t), dev = (i ? -1 : 1) * Math.sin(Math.PI * e) * 0.62; return { p: [de[0] + (a2[0] - de[0]) * e, de[1] + (a2[1] - de[1]) * e - 0.55 + dev * 0.9 - (-0.55) * (1 - Math.sin(Math.PI * e))], r: Math.sin(Math.PI * e) }; });
        inst.places = pos.map((q, i) => {
          const v = vrai([q.p[0], q.p[1], 0]); let cap = Math.atan2(-v[0], v[1]) * 0.85; if (marche) { const av = marche.av && marche.av[i]; if (av) { const dx = v[0] - av[0], dy = v[1] - av[1]; if (Math.hypot(dx, dy) > 1e-5) { const c = Math.atan2(dx, -dy); const f = Math.min(1, q.r * 3); cap = cap + Math.atan2(Math.sin(c - cap), Math.cos(c - cap)) * f; } } (marche.nv = marche.nv || [])[i] = v; }
          const pas = marche ? Math.abs(Math.sin(marche.t * 26 + i)) * 0.018 * q.r : 0, pench = marche ? Math.sin(marche.t * 26 + i) * 0.03 * q.r : 0, cr = Math.cos(pench), sr = Math.sin(pench), c = Math.cos(cap), s = Math.sin(cap), K = TAILLE / (stature[1] - stature[0]);
          m(3 + i, X.repere([v[0], v[1], v[2] + pas - stature[0] * K], [c * cr * K, s * cr * K, sr * K], [-s * K, c * K, 0], [-c * sr * K, -s * sr * K, cr * K])); return v;
        });
        if (marche) { marche.av = marche.nv; marche.nv = null; }
        const et = etalons ? 1 : 0; for (const i of [0, 1]) { const v = inst.places[i], d = V.norm([-v[0], -v[1], 0]), l = [-d[1], d[0], 0], q = V.add(v, V.mul(l, (i ? -1 : 1) * (v[0] < 0 ? -0.34 : 0.34) * (i ? -1 : 1))), h = et * TAILLE; m(9 + i, X.repere(et ? q : [0, 0, -50], [(et || 1e-4) * l[0], (et || 1e-4) * l[1], 0], [d[0] * -(et || 1e-4), d[1] * -(et || 1e-4), 0], [0, 0, h || 1e-4])); }
        [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach((q, i) => { const p = vrai([q[0] * (LX - 0.1), q[1] ? P - 0.15 : 0.12, -0.09]), h = Math.max(0.02, p[2] - TABLE); m(5 + i, X.repere([p[0], p[1], TABLE], [1, 0, 0], [0, 1, 0], [0, 0, h])); });
        if (bille) { const s = sol(...bille.p), c = V.add([bille.p[0], bille.p[1], s.z], V.mul(s.n, RB)); m(11, X.mul(X.pos(...c), X.mul(X.echelle(RB), bille.m))); } else m(11, X.repere([0, 0, -50], [1e-4, 0, 0], [0, 1e-4, 0], [0, 0, 1e-4]));
        /* couvercle : tourne autour de l'arête du fond (une vraie charnière) */
        const c0 = vrai([-LX - 0.09, P + 0.09, H]), c1 = vrai([LX + 0.09, P + 0.09, H]), ax = V.norm(V.sub(c1, c0)), an = -couv * 1.6, cs = Math.cos(an), sn = Math.sin(an), Rm = (w) => V.add(V.add(V.mul(w, cs), V.mul(V.cx(ax, w), sn)), V.mul(ax, V.dot(ax, w) * (1 - cs)));
        /* vue des vraies distances : le couvercle est ôté, soulevé puis emporté derrière la maquette */
        const lv = leve * leve * (3 - 2 * leve), o = V.add(V.sub(c0, Rm(c0)), [0, 11 * lv * lv, 9 * lv]); m(1, X.repere(o, Rm([1, 0, 0]), Rm([0, 1, 0]), Rm([0, 0, 1])));
      }
      /* bille : sphère pleine sans glissement sur le plancher vrai (accélération 5/7 g sin α) ; de l'œilleton, elle traverse toute
         seule un sol qu'on croit plat, et semble même remonter */
      const RB = 0.062, sol = (x, y) => { const A = vrai([-1, 1, 0]), U = V.sub(vrai([1, 1, 0]), A), W = V.sub(vrai([0, 3, 0]), A), n = V.norm(V.cx(U, W)); return { n, z: A[2] - (n[0] * (x - A[0]) + n[1] * (y - A[1])) / n[2] }; };
      function lancerBille() { const p = vrai([1.45, 1.15, 0]); bille = { p: [p[0], p[1]], v: [0, 0], m: X.un(), t: 0 }; ctx.son.jouer('touche', { force: 0.5 }); }
      function rouler(dt) {
        const G0 = 1.5, np = Math.max(4, Math.ceil(dt / 0.012)); for (let k = 0; k < np; k++) { const h = dt / np, s = sol(...bille.p), g = G0 * 5 / 7; bille.v[0] += g * s.n[0] * s.n[2] * h; bille.v[1] += g * s.n[1] * s.n[2] * h; const f = Math.exp(-0.10 * h); bille.v[0] *= f; bille.v[1] *= f; bille.p[0] += bille.v[0] * h; bille.p[1] += bille.v[1] * h;
          /* murs : plans verticaux de la vraie chambre */
          for (const [q0, q1] of [[[-LX, 0], [-LX, P]], [[-LX, P], [LX, P]], [[LX, P], [LX, 0]], [[LX, 0.06], [-LX, 0.06]]]) { const A = vrai([...q0, 0]), Z = vrai([...q1, 0]), d = [Z[0] - A[0], Z[1] - A[1]], l = Math.hypot(...d), n = [d[1] / l, -d[0] / l], e = (bille.p[0] - A[0]) * n[0] + (bille.p[1] - A[1]) * n[1] - RB - 0.03; if (e < 0) { bille.p[0] -= n[0] * e; bille.p[1] -= n[1] * e; const vn = bille.v[0] * n[0] + bille.v[1] * n[1]; if (vn < 0) { if (vn < -0.12) ctx.son.jouer('bois', { force: Math.min(0.6, -vn) }); bille.v[0] -= 1.45 * vn * n[0]; bille.v[1] -= 1.45 * vn * n[1]; } } }
          const w = Math.hypot(...bille.v) * h / RB; if (w > 1e-7) { const ax = V.norm([-bille.v[1], bille.v[0], 0]), c = Math.cos(w), sn = Math.sin(w), R = (q) => V.add(V.add(V.mul(q, c), V.mul(V.cx(ax, q), sn)), V.mul(ax, V.dot(ax, q) * (1 - c))); bille.m = X.repere([0, 0, 0], R([bille.m[0], bille.m[1], bille.m[2]]), R([bille.m[4], bille.m[5], bille.m[6]]), R([bille.m[8], bille.m[9], bille.m[10]])); } }
        bille.t += dt; if (bille.t > 14 || (bille.t > 2 && Math.hypot(...bille.v) < 0.012)) bille.fini = true;
      }
      const VUES = {
        oeilleton: { oeil: O, cible: [0, P, 1.42], tx: 0.47, ty: 0.42, droit: 1 },
        cote: { oeil: [2.2, -4.4, 9.2], cible: [-0.75, 2.7, 1.0], tx: 0.37, ty: 0.42 },
        dessus: { oeil: [-0.44, -4.7, 10.7], cible: [-1.0, 2.9, 0.9], tx: 0.29, ty: 0.41 }
      };
      const RG = m3.regard(M, { bornes: { dist: [3, 15], haut: [-0.05, 1.5] } }); RG.poser(VUES.oeilleton);
      /* le relevé : vraies distances depuis l'œilleton, vraies hauteurs, et le tour (pointillé) de la pièce que l'œil croit voir */
      const CQ = m3.calque(hote, M, (c, E) => {
        const oe = E(O), pl = inst.places || []; if (!oe) return; const COUL = ['#8fd0ff', '#ffcf73'], virg = (x) => x.toFixed(2).replace('.', ',') + ' m';
        const trait = (pts, coul, l) => { const q = pts.map((p) => E(p)); if (q.some((e) => !e)) return; for (const [w, st] of [[l + 3, 'rgba(18,9,5,.7)'], [l, coul]]) { c.strokeStyle = st; c.lineWidth = w; c.beginPath(); q.forEach((e, i) => (i ? c.lineTo(e.x, e.y) : c.moveTo(e.x, e.y))); c.stroke(); } };
        c.lineCap = c.lineJoin = 'round'; c.setLineDash([7, 8]); trait([[-LX, 0, 0], [-LX, P, 0], [LX, P, 0], [LX, 0, 0], [-LX, 0, 0]], '#fff3d8', 1.6); c.setLineDash([]);
        const boites = [], mot = (texte, x, y, coul, sens) => { c.font = "15px 'Voyages Serif', Georgia, serif"; const w = c.measureText(texte).width + 20; x = Math.max(w / 2 + 6, Math.min(c.canvas.clientWidth - w / 2 - 6, x)); for (let k = 0; k < 12; k++) { const g = boites.find((b) => Math.abs(b.x - x) < (b.w + w) / 2 + 3 && Math.abs(b.y - y) < 29); if (!g) break; y = g.y + (sens || 1) * 29.5; } boites.push({ x, y, w }); m3.etiquette(c, texte, x, y, { bord: coul, taille: 15 }); };
        const V2 = pl.map((p, i) => ({ p, i, d: Math.hypot(p[0] - O[0], p[1] - O[1]), c: p[0] < 0 ? -1 : 1 }));
        for (const q of V2) { trait([[O[0], O[1], O[2]], [q.p[0], q.p[1], q.p[2] + TAILLE * 0.5]], COUL[q.i], 2.2);
          const x = q.p[0] + q.c * 0.42, y = q.p[1], z = q.p[2]; trait([[x, y, z], [x, y, z + TAILLE]], COUL[q.i], 2.2); for (const h of [0, TAILLE]) trait([[x - 0.12, y, z + h], [x + 0.12, y, z + h]], COUL[q.i], 2.2); }
        c.fillStyle = '#ffe9b8'; c.strokeStyle = 'rgba(18,9,5,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(oe.x, oe.y, 5, 0, 7); c.fill(); c.stroke();
        mot('œilleton', oe.x, oe.y + 24);
        for (const q of V2) { const t = E([q.p[0] + q.c * 0.42, q.p[1], q.p[2] + TAILLE]); if (t) mot('haut ' + virg(TAILLE), t.x + q.c * 26, t.y - 20, COUL[q.i], -1); }
        for (const q of V2) { const m = E([O[0] + q.p[0] * 0.5, q.p[1] * 0.5, (O[2] + q.p[2] + TAILLE * 0.5) / 2]); if (m) mot('à ' + virg(q.d), m.x + q.c * 42, m.y, COUL[q.i]); }
        const f = E([-LX * 0.45, 0, 0]); if (f && a > 0.02) mot('la pièce que tu crois voir', f.x, f.y + 24, '#fff3d8');
      });
      const rl = (n) => { placer(); if (M.cuite) M.relumiere(n); };
      let relance = 0;
      function allerVue(id, via) {
        vue = id; couvBut = id === 'dessus' ? 1 : id === 'cote' ? 0.72 : 0; const v = Object.assign({}, VUES[id]); if (via !== false && id !== 'oeilleton') v.via = RG.vue().oeil[1] > -0.2 && RG.vue().oeil[1] < 0.3 ? [[0, -3.5, 1.6]] : null; else if (id === 'oeilleton') v.via = [[0, -3.5, 1.5]];
        leveBut = id === 'dessus' ? 1 : 0; if (id === 'dessus') couvBut = 0;
        CQ.montrer(false); RG.aller(v, doux ? 0 : 2.6, () => CQ.montrer(vue === 'dessus')); if (id !== 'oeilleton') { revele = true; ctx.emettre('decouvert'); } ctx.emettre('reglages'); ctx.son.jouer('bois', { force: 0.4 });
      }
      const G = m3.gestes(hote, {
        glisser(dx, dy) { if (RG.enVol()) return; if (vue === 'oeilleton') { if (Math.abs(dx) + Math.abs(dy) > 1) allerVue('cote'); return; } vue = 'libre'; RG.tourner(-dx * 0.006, dy * 0.005); },
        pincer(k) { if (vue === 'oeilleton') { if (k < 0.985) allerVue('cote'); return; } RG.tourner(0, 0, 1 / k); },
        toucher() { if (vue === 'oeilleton' || vue === 'cote' || vue === 'libre') inst.agir('echanger'); }
      });
      const inst = {
        moteur: M, enVol: () => RG.enVol(), places: null, hauteur: TAILLE, taille: (l, h, d) => M.taille(l, h, d),
        image(t, dt) {
          dt = M.pas(t, dt);
          if (M.pret && !S) { placer(); }
          RG.image(dt); { const c = RG.vue().oeil, d = Math.min(1, V.len(V.sub(c, O)) / 0.6); M.vignette = 1.05 - 0.5 * d; }
          if (S && M.cuite && M.cuite.finie) {
            let n = 0; if (Math.abs(couvBut - couv) > 0.001) { couv = doux ? couvBut : couv + Math.sign(couvBut - couv) * Math.min(Math.abs(couvBut - couv), dt / 1.5); n = 3; }
            if (Math.abs(leveBut - leve) > 0.001) { leve = doux ? leveBut : leve + Math.sign(leveBut - leve) * Math.min(Math.abs(leveBut - leve), dt / 1.7); n = 3; }
            if (marche) { marche.t = Math.min(1, marche.t + dt / 3.4); n = 3; if (marche.t >= 1) { marche = null; ordre ^= 1; relance = 0; n = 48; } }
            if (bille && !bille.fini) { rouler(dt); n = Math.max(n, bille.fini ? 48 : 3); }
            if (relance > 0) { relance -= dt; if (relance <= 0) { eclairer(); placer(); M.changer(); } }
            if (n) rl(n); else if (inst._fin) { inst._fin = 0; rl(48); } if (n === 3) inst._fin = 1;
          }
          M.image(t, dt); CQ.image(marche ? marche.t : ordre + a);
        },
        reglages: () => [{ cle: 'a', nom: 'Déformation de la chambre', type: 'curseur', min: 0, max: 1, pas: 0.01, valeur: +(a / AMAX).toFixed(2), groupe: 'pièce' }],
        regler(k, v) { if (k === 'a') { a = v * AMAX; if (S) { eclairer(); placer(); if (M.cuite && M.cuite.finie) { M.cuite.sources(scene.lumieres); M.relumiere(3); } relance = 0.35; M.sale(); } } },
        prereglages: () => [{ id: 'ames', nom: 'La chambre de travers', phrase: 'Le mur du fond fuit vers la gauche.' }, { id: 'droite', nom: 'La chambre ordinaire', phrase: 'La même, sans déformation, pour comparer.' }],
        appliquer(id) { inst.regler('a', id === 'droite' ? 0 : 0.28 / AMAX); ctx.emettre('reglages'); },
        vues: () => [['oeilleton', 'Œilleton'], ['cote', 'De côté'], ['dessus', 'De dessus']].map(([id, nom]) => ({ id, nom, actif: vue === id })), vue: allerVue,
        actions: () => [{ id: 'echanger', nom: 'Échanger', actif: !!marche }, { id: 'etalons', nom: 'Étalons', actif: etalons }, { id: 'bille', nom: 'La bille', actif: !!(bille && !bille.fini) }],
        agir(id) { if (id === 'echanger' && !marche && S) { if (doux) { ordre ^= 1; rl(48); } else marche = { t: 0 }; ctx.son.jouer('pas', { force: 0.5 }); } if (id === 'bille' && S) { lancerBille(); if (doux) { for (let i = 0; i < 500 && !bille.fini; i++) rouler(0.03); rl(48); } } if (id === 'etalons') { etalons = !etalons; rl(48); ctx.emettre('reglages'); } },
        reveler(o) { revele = o; allerVue(o ? 'dessus' : 'oeilleton'); }, revele: () => vue !== 'oeilleton',
        recommencer() { a = 0.28; ordre = 0; marche = null; etalons = false; bille = null; if (S) { eclairer(); placer(); M.changer(); } allerVue('oeilleton'); },
        legende: () => (revele ? { titre: 'La chambre d’Ames', texte: 'Les deux voyageurs ont exactement la même taille. C’est la chambre qui ment : son mur du fond s’éloigne vers la gauche, son plancher descend, et ses fenêtres sont des trapèzes. Depuis l’œilleton, chaque point tombe sur le même rayon qu’une chambre ordinaire. Ton regard préfère croire à une pièce droite et à deux personnes inégales.' } : null),
        etat: () => ({ v: 1, a, ordre, etalons, vue: vue === 'libre' ? 'cote' : vue }), restaurer(e) { if (!e) return; if (e.a != null) a = e.a; if (e.ordre != null) ordre = e.ordre; if (e.etalons != null) etalons = e.etalons; if (S) { eclairer(); placer(); M.changer(); } if (e.vue && VUES[e.vue]) { vue = e.vue; RG.poser(VUES[vue]); couv = couvBut = vue === 'cote' ? 0.72 : 0; leve = leveBut = vue === 'dessus' ? 1 : 0; CQ.montrer(vue === 'dessus'); if (S) placer(); } },
        actif() {}, doux(o) { doux = o; M.fige(o); }, photo: (l) => M.photo(l), detruire() { G.detruire(); CQ.detruire(); M.detruire(); }
      };
      return inst;
    }
  };
})(window.AU);

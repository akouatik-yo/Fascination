/* Fourmilière (Voyages) — le terrain : le grand terrain extérieur de Fascinations (fourragement, rencontres entre
   espèces, ressources qui repoussent) refait à l'échelle du millimètre : décor tiré des planches (cailloux,
   brindilles, feuilles mortes, herbes, mousse), objets que l'on mange ou que l'on porte (sucre, miel, graines,
   miettes, proies, feuilles à découper, pucerons qui donnent du miellat), visiteurs (collemboles, cloportes,
   escargots, carabes, araignées-loups…), météo et journée en boucle, évènements tirés au sort toutes les 1 à 3 min,
   raids de la légionnaire et son bivouac, double pont de Goss, frontière entre deux colonies.
   Le terrain garde une mémoire à coût constant (calque d'usure : sentiers battus, déblais, traces humides, dépôts).
   Fournit aussi FOU.SCENES_MOTEUR (les terrains des neuf scènes) et l'API « monde » du contrat.
   Dépend de : fo-outils.js, fo-especes.js, fo-colonie.js, fo-nid.js. */
(function (FOU) {
  'use strict';
  const { TAU, clamp, lerp, lisse, angleDiff, mulberry32, Grille, Emetteur, Anneau, fbm2 } = FOU.outils;
  const K = FOU.colonie, E = K.E, R = K.R, CH = K.CH;

  // ---------- Scènes du moteur (terrains) ----------
  const EUR_VIS = ['collembole', 'cloporte', 'coccinelle', 'escargot', 'araignee-loup', 'perce-oreille', 'carabe', 'chenille'];
  const TROP_VIS = ['collembole', 'termite', 'chenille', 'araignee-loup', 'cloporte'];
  const SCENES_MOTEUR = {
    jardin: { nom: 'Le jardin du rosier', latin: 'Lasius niger', fond: 'rosier', vue: 'dessus', ambiance: 'jour',
      terrain: { type: 'europe', sol: 'jardin', sol2: 'prairie', l: 900, h: 640,
        nids: [{ espece: 'lasius-niger', x: 0.46, y: 0.56, ouvrieres: 360, coupe: true }],
        ressources: { sucre: 0.5, graines: 0.5, miettes: 0.35, pucerons: 0.7, proies: 0.4, feuilles: 0 },
        decor: { cailloux: 0.55, brindilles: 0.5, feuilles: 0.55, vegetation: 0.45, mousse: 0.2, herbes: 0.3 },
        visiteurs: EUR_VIS, evenements: ['averse', 'proie', 'vol-nuptial', 'repousse', 'visiteur', 'visiteur'], periode: [60, 170] },
      coupe: { sol: 'jardin', profondeur: 251, largeur: 198 } },
    prairie: { nom: 'La prairie', latin: 'Lasius flavus', fond: 'prairie', vue: 'dessus', ambiance: 'jour',
      terrain: { type: 'europe', sol: 'prairie', sol2: 'jardin', l: 900, h: 640,
        nids: [{ espece: 'lasius-flavus', x: 0.42, y: 0.5, ouvrieres: 300, coupe: true }, { espece: 'myrmica-rubra', x: 0.82, y: 0.22, ouvrieres: 180 }],
        ressources: { sucre: 0.25, graines: 0.4, miettes: 0.1, pucerons: 0.6, proies: 0.5 },
        decor: { cailloux: 0.2, brindilles: 0.3, feuilles: 0.25, vegetation: 0.85, mousse: 0.6, herbes: 0.9 },
        visiteurs: ['collembole', 'cloporte', 'coccinelle', 'chenille', 'ver-de-terre', 'araignee-loup', 'limace'], evenements: ['averse', 'proie', 'vol-nuptial', 'repousse', 'visiteur'], periode: [60, 170] },
      coupe: { sol: 'prairie', profondeur: 238, largeur: 198 } },
    canopee: { nom: 'La canopée', latin: 'Atta cephalotes', fond: 'canopee', vue: 'dessus', ambiance: 'jour',
      terrain: { type: 'tropical', sol: 'tropical', l: 1000, h: 700,
        nids: [{ espece: 'atta-cephalotes', x: 0.3, y: 0.62, ouvrieres: 420, coupe: true }],
        ressources: { sucre: 0, graines: 0.15, miettes: 0, pucerons: 0, proies: 0.15, feuilles: 0.9 },
        decor: { cailloux: 0.15, brindilles: 0.4, feuilles: 0.85, vegetation: 0.5, mousse: 0.2, herbes: 0.1 },
        visiteurs: TROP_VIS, evenements: ['averse', 'repousse', 'visiteur', 'proie'], periode: [70, 180] },
      coupe: { sol: 'tropical', profondeur: 277, largeur: 211 } },
    bivouac: { nom: 'Le bivouac', latin: 'Eciton burchellii', fond: 'bivouac', vue: 'terrain', ambiance: 'jour',
      terrain: { type: 'tropical', sol: 'tropical', l: 1100, h: 780,
        nids: [{ espece: 'eciton-burchellii', x: 0.22, y: 0.5, ouvrieres: 900, coupe: true, bivouac: true }],
        ressources: { proies: 0.8, feuilles: 0 },
        decor: { cailloux: 0.2, brindilles: 0.55, feuilles: 0.9, vegetation: 0.4, mousse: 0.3, herbes: 0.05 },
        visiteurs: ['collembole', 'termite', 'chenille', 'araignee-loup', 'cloporte', 'termite', 'collembole', 'perce-oreille'], evenements: ['raid', 'raid', 'visiteur', 'averse', 'bivouac'], periode: [60, 150] },
      coupe: { sol: 'tropical', profondeur: 172, largeur: 198 } },
    pont: { nom: 'Le double pont', latin: 'Linepithema humile', fond: 'pont', vue: 'dessus', ambiance: 'jour',
      terrain: { type: 'pont', sol: 'gravier', l: 300, h: 190,
        nids: [{ espece: 'linepithema-humile', x: 0.1, y: 0.5, ouvrieres: 260, coupe: true }],
        ressources: {}, decor: {}, visiteurs: [], evenements: [], periode: [9999, 9999] },
      coupe: { sol: 'jardin', profondeur: 172, largeur: 172 } },
    frontiere: { nom: 'La frontière', latin: 'Lasius niger', fond: 'rosier', vue: 'terrain', ambiance: 'jour',
      terrain: { type: 'frontiere', sol: 'gravier', sol2: 'jardin', l: 1000, h: 700,
        nids: [{ espece: 'lasius-niger', x: 0.2, y: 0.52, ouvrieres: 300, coupe: true }, { espece: 'lasius-niger', x: 0.8, y: 0.48, ouvrieres: 300 }],
        ressources: { sucre: 0.45, graines: 0.4, miettes: 0.3, pucerons: 0.5, proies: 0.3 },
        decor: { cailloux: 0.5, brindilles: 0.45, feuilles: 0.45, vegetation: 0.35, mousse: 0.2, herbes: 0.3 },
        visiteurs: EUR_VIS, evenements: ['averse', 'proie', 'repousse', 'visiteur'], periode: [60, 170] },
      coupe: { sol: 'jardin', profondeur: 238, largeur: 198 } },
    europe: { nom: 'Le grand terrain d’Europe', latin: 'quatre espèces', fond: 'prairie', vue: 'terrain', ambiance: 'jour',
      terrain: { type: 'europe', sol: 'jardin', sol2: 'prairie', l: 1500, h: 1050,
        nids: [{ espece: 'lasius-niger', x: 0.3, y: 0.62, ouvrieres: 340, coupe: true }, { espece: 'lasius-flavus', x: 0.7, y: 0.72, ouvrieres: 200 },
          { espece: 'myrmica-rubra', x: 0.66, y: 0.24, ouvrieres: 200 }, { espece: 'formica-rufa', x: 0.14, y: 0.18, ouvrieres: 240 }],
        ressources: { sucre: 0.45, graines: 0.5, miettes: 0.3, pucerons: 0.6, proies: 0.5 },
        decor: { cailloux: 0.45, brindilles: 0.5, feuilles: 0.5, vegetation: 0.55, mousse: 0.35, herbes: 0.5 },
        visiteurs: EUR_VIS.concat(['ver-de-terre', 'limace']), evenements: ['averse', 'proie', 'vol-nuptial', 'repousse', 'visiteur', 'visiteur'], periode: [60, 160] },
      coupe: { sol: 'jardin', profondeur: 251, largeur: 198 } },
    tropiques: { nom: 'Le grand terrain des tropiques', latin: 'Atta et Eciton', fond: 'bivouac', vue: 'terrain', ambiance: 'jour',
      terrain: { type: 'tropical', sol: 'tropical', l: 1600, h: 1100,
        nids: [{ espece: 'atta-cephalotes', x: 0.68, y: 0.6, ouvrieres: 380, coupe: true }, { espece: 'eciton-burchellii', x: 0.1, y: 0.2, ouvrieres: 700, bivouac: true }],
        ressources: { graines: 0.15, proies: 0.5, feuilles: 0.85 },
        decor: { cailloux: 0.15, brindilles: 0.5, feuilles: 0.9, vegetation: 0.55, mousse: 0.25, herbes: 0.1 },
        visiteurs: TROP_VIS, evenements: ['raid', 'averse', 'repousse', 'visiteur', 'proie'], periode: [60, 160] },
      coupe: { sol: 'tropical', profondeur: 277, largeur: 211 } },
    rencontres: { nom: 'Le terrain des rencontres', latin: 'toutes les espèces', fond: 'rosier', vue: 'terrain', ambiance: 'jour',
      terrain: { type: 'rencontres', sol: 'jardin', sol2: 'tropical', l: 1700, h: 1200,
        nids: [{ espece: 'lasius-niger', x: 0.3, y: 0.65, ouvrieres: 320, coupe: true }, { espece: 'myrmica-rubra', x: 0.56, y: 0.3, ouvrieres: 200 },
          { espece: 'formica-rufa', x: 0.14, y: 0.22, ouvrieres: 220 }, { espece: 'atta-cephalotes', x: 0.78, y: 0.72, ouvrieres: 300 },
          { espece: 'linepithema-humile', x: 0.5, y: 0.85, ouvrieres: 200 }, { espece: 'eciton-burchellii', x: 0.92, y: 0.16, ouvrieres: 600, bivouac: true }],
        ressources: { sucre: 0.45, graines: 0.45, miettes: 0.3, pucerons: 0.5, proies: 0.5, feuilles: 0.6 },
        decor: { cailloux: 0.4, brindilles: 0.5, feuilles: 0.6, vegetation: 0.6, mousse: 0.3, herbes: 0.4 },
        visiteurs: EUR_VIS.concat(TROP_VIS), evenements: ['raid', 'averse', 'proie', 'vol-nuptial', 'repousse', 'visiteur'], periode: [60, 150] },
      coupe: { sol: 'jardin', profondeur: 251, largeur: 198 } }
  };
  FOU.SCENES = FOU.SCENES || {};

  // ---------- Catalogue du décor : objets des planches (indices, taille réelle en mm, hauteur relative pour l'ombre) ----------
  const DECOR = {
    cailloux: [{ p: 'mineral', o: [0, 1, 2, 3, 4], t: [5, 16], h: 0.5 }, { p: 'mineral', o: [5, 6, 7], t: [10, 30], h: 0.45 }, { p: 'mineral', o: [8, 9, 10, 11, 12, 22, 23], t: [6, 18], h: 0.4 },
      { p: 'mineral', o: [17, 18, 19, 24], t: [5, 14], h: 0.35 }, { p: 'mineral', o: [13, 14], t: [14, 22], h: 0.6 }],
    brindilles: [{ p: 'litiere', o: [0, 1, 2, 3, 4], t: [40, 120], h: 0.06 }, { p: 'litiere', o: [5, 6], t: [50, 110], h: 0.07 }, { p: 'litiere', o: [20, 21], t: [50, 110], h: 0.04 }, { p: 'litiere', o: [15, 16, 17, 22], t: [20, 45], h: 0.12 }],
    feuilles: [{ p: 'litiere', o: [7, 8, 9], t: [45, 90], h: 0.03 }, { p: 'litiere', o: [10, 11], t: [30, 50], h: 0.03 }, { p: 'litiere', o: [15, 16, 22], t: [20, 40], h: 0.12 }, { p: 'litiere', o: [12, 13, 14], t: [40, 60], h: 0.02 }, { p: 'litiere', o: [23, 24], t: [15, 30], h: 0.4 }],
    feuillesTrop: [{ p: 'litiere', o: [7, 8, 9, 10, 11], t: [60, 120], h: 0.03 }, { p: 'vegetation', o: [23, 24], t: [80, 150], h: 0.04 }],
    vegetation: [{ p: 'vegetation', o: [3, 4, 5, 22, 26], t: [18, 45], h: 0.08 }, { p: 'vegetation', o: [6, 7, 8, 9], t: [10, 20], h: 0.03 }, { p: 'vegetation', o: [10, 12, 13], t: [14, 24], h: 0.25 }, { p: 'vegetation', o: [27, 28, 29], t: [40, 90], h: 0.1 }],
    vegetationTrop: [{ p: 'vegetation', o: [24, 23, 24, 23, 27, 25], t: [60, 140], h: 0.08 }, { p: 'vegetation', o: [27, 28, 14], t: [40, 90], h: 0.1 }],
    mousse: [{ p: 'vegetation', o: [14, 15], t: [20, 50], h: 0.15 }, { p: 'vegetation', o: [16, 17], t: [15, 35], h: 0.05 }],
    herbes: [{ p: 'vegetation', o: [18], t: [30, 60], h: 0.3 }, { p: 'vegetation', o: [19, 20, 21], t: [50, 120], h: 0.06 }]
  };
  const NOURR = {
    sucre: { p: 'nourritures', o: [0, 1, 2, 3], t: [3, 8] }, miel: { p: 'nourritures', o: [4], t: [8, 12] }, sirop: { p: 'nourritures', o: [5, 6], t: [10, 16] },
    fruit: { p: 'nourritures', o: [8, 9, 21, 23], t: [14, 30] }, miettes: { p: 'nourritures', o: [10, 11, 12], t: [3, 6] }, graines: { p: 'graines', o: [0, 2, 3, 4, 5, 6, 7, 15, 19, 20, 22, 24], t: [1.6, 4.5] },
    grossesGraines: { p: 'graines', o: [1, 8, 9, 11, 13, 14], t: [6, 11] },
    proie: { p: 'nourritures', o: [14, 15, 17], t: [6, 14] }, grandeProie: { p: 'grands', o: [10, 12, 15, 18], t: [16, 30] }
  };

  // ---------- Monde ----------
  function creerMonde(sceneId, o) {
    o = o || {};
    const sc = FOU.sceneComplete(sceneId);
    const T0 = sc.terrain;
    const graine = o.graine != null ? o.graine : ((Math.random() * 1e9) | 0);
    const rng = mulberry32(graine);
    const taille = clamp(o.taille || 1, 1, 6);
    const k = T0.type === 'pont' ? 1 : Math.sqrt(taille);
    // écran en portrait : le terrain est tourné d'un quart (largeur et hauteur échangées), pour ne pas finir en bandeau
    const tourne = !!o.portrait;
    // les proportions du terrain suivent celles de l'écran (même surface) : pas de bandes noires
    let l = Math.round((tourne ? T0.h : T0.l) * k), h = Math.round((tourne ? T0.l : T0.h) * k);
    if (o.aspect && T0.type !== 'pont') { const aire = l * h, as = clamp(o.aspect, 0.42, 2.4); l = Math.round(Math.sqrt(aire * as)); h = Math.round(Math.sqrt(aire / as)); }
    const ev = new Emetteur();
    const monde = {
      scene: sc.id, sc, T0, graine, tourne, rng, taille, l, h, t: 0, pasN: 0, ev,
      heure: o.heure != null ? o.heure : 17.4, jour: 1, nuit: 0, pluie: 0, pluieCible: 0, meteo: 'sec', soleil: 0.3, crepuscule: 0,
      reglages: Object.assign({ population: 1, cycle: true, dureeJour: 12, evenements: true, heure: 17.4, renouvellement: 1, odeur: 1, branches: 'inegal', retard: false }, o.reglages || {}),
      colonies: [], objets: [], decor: [], visiteurs: [], suivi: -1, charges: {},
      traceur: { marquees: 0, partages: 0, generations: 0, recit: new Anneau(60) },
      pont: null, ecouteSignal: {}, prochainEvt: 45, _wan: 1, _vf: 1, dehorsMax: 0.62, decorVersion: 1, objetsVersion: 1,
      emettre: (e, d) => ev.emettre(e, d), sur: (e, f) => ev.sur(e, f)
    };
    // phéromones : cellule de 3 mm (un peu plus sur un grand terrain)
    const nCol = T0.nids.length;
    const cell = 3 * Math.max(1, Math.sqrt(taille) * 0.8);
    monde.G = new Grille(Math.ceil(l / cell), Math.ceil(h / cell), nCol * 2 + 1, cell);
    monde.canAlarme = nCol * 2;
    monde.evapBase = new Float32Array(nCol * 2 + 1);
    for (let c = 0; c < nCol; c++) { monde.evapBase[c * 2] = 1 / 95; monde.G.diff[c * 2] = 0.05; monde.evapBase[c * 2 + 1] = 1 / 60; monde.G.diff[c * 2 + 1] = 0.08; }
    monde.evapBase[monde.canAlarme] = 1 / 12; monde.G.diff[monde.canAlarme] = 0.5;
    // usure : RGBA8 ; R sentiers, G déblais, B humide (bave, flaques, miellat), A dépôts sombres
    const uc = 3 * Math.max(1, Math.sqrt(taille) * 0.75);
    monde.U = { cell: uc, W: Math.ceil(l / uc), H: Math.ceil(h / uc) };
    monde.U.d = new Uint8Array(monde.U.W * monde.U.H * 4);
    monde.U.TX = Math.ceil(monde.U.W / 32); monde.U.TY = Math.ceil(monde.U.H / 32); monde.U.sale = new Uint8Array(monde.U.TX * monde.U.TY).fill(1);
    monde.U.curseur = 0;
    // obstacles : Uint8, cellule de 2,5 mm (cailloux = 1, eau = 2 ; pour le pont : tout sauf le carton)
    const bc = 2.5; monde.B = { cell: bc, W: Math.ceil(l / bc), H: Math.ceil(h / bc), version: 1 }; monde.B.d = new Uint8Array(monde.B.W * monde.B.H);
    // fourmis
    const pop = (n) => Math.max(20, Math.round(n * monde.reglages.population * Math.pow(taille, 0.55)));
    let totalMax = 0; for (const n of T0.nids) totalMax += Math.ceil(pop(n.ouvrieres) * 1.3) + 40;
    monde.P = new K.Reserve(totalMax);
    monde.hash = new K.Hachage(l, h, 8, totalMax);
    T0.nids.forEach((n, i) => {
      const nx = tourne ? n.y : n.x, ny = tourne ? 1 - n.x : n.y;
      const co = K.creerColonie(monde, { espece: n.espece, x: nx * l, y: ny * h, ouvrieres: pop(n.ouvrieres), coupe: !!n.coupe, bivouac: !!n.bivouac }, i);
      monde.colonies.push(co);
    });
    monde.coupeCol = Math.max(0, monde.colonies.findIndex(c => c.coupe));
    monde.terrain = API_T(monde);
    monde.user = (x, y, q) => user(monde, x, y, 0, q);
    monde.usureLue = (x, y) => { const U = monde.U, i = ((y / U.cell) | 0) * U.W + ((x / U.cell) | 0); return i >= 0 && i < U.W * U.H ? U.d[i * 4] / 255 : 0; };
    monde.signal = (type, co, x, y, co2, extra) => signal(monde, type, co, x, y, co2, extra);
    monde.pas = (dt, dtReel) => pas(monde, dt, dtReel);
    if (T0.type === 'pont') construirePont(monde);
    genererDecor(monde);
    for (const co of monde.colonies) {
      if (co.bivouac) { co.raid = { bx: co.x, by: co.y, phase: 'repos', t: 25 + rng() * 30, dir: 0, fx: co.x, fy: co.y, fan: 0, n: 0 }; co.coupe = co.coupe; }
      else FOU.nid.creer(monde, co, sc.coupe || {});
    }
    // population initiale : la reine, puis les ouvrières (un tiers dehors)
    for (const co of monde.colonies) {
      if (!co.bivouac) K.naitre(monde, co, R.reine, K.C.reine, false);
      for (let j = 0; j < co.cible; j++) {
        const i = K.naitre(monde, co, null, null, false);
        if (i < 0) break;
        const P = monde.P, r = P.role[i];
        P.age[i] = rng() * 2000;
        if (co.bivouac) {
          P.lieu[i] = K.L_SURF; P.etat[i] = E.BIVOUAC; const an = rng() * TAU, d = Math.sqrt(rng()) * 30;
          P.x[i] = co.x + Math.cos(an) * d; P.y[i] = co.y + Math.sin(an) * d; P.px[i] = P.x[i]; P.py[i] = P.y[i];
        } else if ((r === R.fourrageuse || r === R.eclaireuse) && rng() < 0.55) {
          K.sortir(monde, i, co, 0);
          for (let essai = 0; essai < 12; essai++) {
            const an = rng() * TAU, d = (monde.pont ? 3 : 15) + Math.pow(rng(), 0.7) * Math.min(l, h) * (monde.pont ? 0.04 : 0.3);
            const x = clamp(co.x + Math.cos(an) * d, 5, l - 5), y = clamp(co.y + Math.sin(an) * d, 5, h - 5);
            if (!bloque(monde, x, y)) { P.x[i] = x; P.y[i] = y; break; }
          }
          P.px[i] = P.x[i]; P.py[i] = P.y[i]; P.etat[i] = E.CHERCHE; P.vie[i] = rng() * 60;
        }
      }
      if (!co.bivouac) { const cv = co.couvain; for (let b = 0; b < 6; b++) cv.oeufs[b] = 2; for (let b = 0; b < 8; b++) cv.larves[b] = 2; for (let b = 0; b < 6; b++) cv.nymphes[b] = 1.5; }
      // déblais de départ autour des entrées (monticule), dôme de L. flavus
      // monticule de déblais autour des entrées, dôme de terre de L. flavus : profils lisses écrits directement dans le calque
      if (!co.bivouac) for (const en of co.entrees) monticule(monde, en.x, en.y, co.E.L_mm * 4.5, 0.55, true);
      if (co.espece === 'lasius-flavus') monticule(monde, co.x, co.y, co.E.L_mm * 18, 0.85, false);
    }
    for (let q = 0; q < 3; q++) repousser(monde, true);
    calculerCiel(monde);
    grilleObjets(monde);
    return monde;
  }

  // ---------- Usure ----------
  // canal 0 sentiers, 1 déblais, 2 humide, 3 dépôt ; q en fraction de l'octet (arrondi stochastique)
  function user(monde, x, y, canal, q) {
    const U = monde.U; const cx = (x / U.cell) | 0, cy = (y / U.cell) | 0;
    if (cx < 0 || cy < 0 || cx >= U.W || cy >= U.H) return;
    const i = (cy * U.W + cx) * 4 + canal;
    let add = q * 255; const f = Math.floor(add); add = f + (monde.rng() < add - f ? 1 : 0);
    if (!add) return;
    U.d[i] = Math.min(255, U.d[i] + add);
    U.sale[((cy >> 5) * U.TX) + (cx >> 5)] = 1;
  }
  // un monticule lisse (anneau en cratère ou dôme) dans le canal des déblais
  function monticule(monde, x, y, r, h, cratere) {
    const U = monde.U, c = U.cell;
    const i0 = Math.max(0, ((x - r * 1.3) / c) | 0), i1 = Math.min(U.W - 1, ((x + r * 1.3) / c) | 0), j0 = Math.max(0, ((y - r * 1.3) / c) | 0), j1 = Math.min(U.H - 1, ((y + r * 1.3) / c) | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * c - x, dy = (j + 0.5) * c - y, d = Math.hypot(dx, dy) / r;
      const n = 0.85 + 0.3 * FOU.outils.bruit2(i * 0.7, j * 0.7, 3);
      let v = cratere ? Math.exp(-Math.pow((d - 0.55) / 0.32, 2)) : Math.max(0, 1 - d * d);
      v *= h * n;
      const k = (j * U.W + i) * 4 + 1; U.d[k] = Math.min(255, Math.max(U.d[k], Math.round(v * 255)));
    }
  }
  // érosion lente : un seizième du calque par appel (coût constant)
  function eroder(monde) {
    const U = monde.U, n = U.W * U.H, part = Math.ceil(n / 16), d = U.d, rng = monde.rng;
    const s0 = U.curseur, s1 = Math.min(n, s0 + part);
    const pluie = monde.pluie > 0.3;
    for (let i = s0; i < s1; i++) {
      const b = i * 4;
      if (d[b] && rng() < 0.05) d[b]--;                            // les sentiers s'effacent lentement sans passage
      if (d[b + 1] && rng() < (pluie ? 0.08 : 0.02)) d[b + 1]--;  // la pluie tasse les déblais
      if (d[b + 2]) d[b + 2] = Math.max(0, d[b + 2] - (pluie ? 0 : 2));
      if (d[b + 3] && rng() < 0.008) d[b + 3]--;
    }
    const y0 = (s0 / U.W) | 0, y1 = Math.min(U.H - 1, (s1 / U.W) | 0);
    for (let ty = y0 >> 5; ty <= (y1 >> 5); ty++) for (let tx = 0; tx < U.TX; tx++) U.sale[ty * U.TX + tx] = 1;
    U.curseur = s1 >= n ? 0 : s1;
  }

  // ---------- Obstacles ----------
  function bloquer(monde, x, y, r, v) {
    const B = monde.B; const c = B.cell;
    const i0 = Math.max(0, ((x - r) / c) | 0), i1 = Math.min(B.W - 1, ((x + r) / c) | 0), j0 = Math.max(0, ((y - r) / c) | 0), j1 = Math.min(B.H - 1, ((y + r) / c) | 0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + 0.5) * c - x, dy = (j + 0.5) * c - y; if (dx * dx + dy * dy <= r * r) B.d[j * B.W + i] = v; }
    B.version++;
  }
  function bloque(monde, x, y) { const B = monde.B, i = (x / B.cell) | 0, j = (y / B.cell) | 0; if (i < 0 || j < 0 || i >= B.W || j >= B.H) return true; return B.d[j * B.W + i] > 0; }

  // ---------- Décor ----------
  function mmObjet(p, k) { try { const IM = FOU.outils.images(); const o = IM && IM.planches && IM.planches[p] && IM.planches[p].objets && IM.planches[p].objets[k]; return o && o.mm ? +o.mm : 0; } catch (e) { return 0; } }
  function genererDecor(monde) {
    const rng = monde.rng, T0 = monde.T0, D = T0.decor || {}, l = monde.l, h = monde.h;
    const aire = l * h / 1e4;  // en dm²
    const trop = T0.type === 'tropical';
    const prochesNid = (x, y, marge) => monde.colonies.some(co => co.entrees.some(e => Math.hypot(e.x - x, e.y - y) < marge));
    const ajouter = (cat, densite, parDm2) => {
      const lst = DECOR[cat]; if (!lst || !densite) return;
      const n = Math.round(densite * parDm2 * aire);
      for (let q = 0; q < n; q++) {
        const g = lst[(rng() * lst.length) | 0], obj = g.o[(rng() * g.o.length) | 0];
        let t = g.t[0] + Math.pow(rng(), 1.6) * (g.t[1] - g.t[0]);
        const mm = mmObjet(g.p, obj); if (mm > 0) t = clamp(mm * (0.7 + rng() * 0.6), g.t[0] * 0.6, g.t[1] * 1.4);   // taille réelle de la planche
        let x = 0, y = 0, ok = false;
        for (let essai = 0; essai < 6 && !ok; essai++) {
          x = rng() * l; y = rng() * h;
          const bord = Math.min(x, y, l - x, h - y) / Math.min(l, h);   // le décor s'épaissit vers les bords : le terrain est cadré
          ok = fbm2(x / 160, y / 160, (monde.graine & 1023) + cat.length, 3) > 0.45 || rng() < 0.22 || (bord < 0.12 && rng() < 0.55);
        }
        if (prochesNid(x, y, 14 + t * 0.45)) continue;
        if (monde.pont && !bloque(monde, x, y)) continue;
        const it = { cat, planche: g.p, objet: obj, x, y, a: rng() * TAU, taille: t, h: g.h * t, couche: g.h >= 0.3 ? 1 : 0, teinte: 0.85 + rng() * 0.25 };
        monde.decor.push(it);
        if (cat === 'cailloux' && t > 7) bloquer(monde, x, y, t * 0.34, 1);
      }
    };
    ajouter('feuilles', trop ? 0 : D.feuilles, 0.55);
    ajouter('feuillesTrop', trop ? D.feuilles : 0, 0.7);
    ajouter('mousse', D.mousse, 0.4);
    ajouter('herbes', D.herbes, 0.9);
    ajouter(trop ? 'vegetationTrop' : 'vegetation', D.vegetation, 0.45);
    ajouter('brindilles', D.brindilles, 0.4);
    ajouter('cailloux', D.cailloux, 1.1);
    for (const co of monde.colonies) if (co.espece === 'formica-rufa') {
      // le dôme d'aiguilles et de brindilles de la fourmi rousse des bois
      for (let q = 0; q < 260; q++) { const an = rng() * TAU, d = Math.sqrt(rng()) * 62; monde.decor.push({ cat: 'dome', planche: 'litiere', objet: [12, 13, 14, 20, 21, 0][(rng() * 6) | 0], x: co.x + Math.cos(an) * d, y: co.y + Math.sin(an) * d * 0.85, a: rng() * TAU, taille: 16 + rng() * 26, h: 0.6 + (1 - d / 62) * 4, couche: 0, teinte: 0.75 + rng() * 0.25 }); }
    }
    if (!monde.pont && T0.decor && (D.feuilles || D.herbes || D.vegetation)) massifs(monde, trop, prochesNid);
    monde.decor.sort((a, b) => (a.couche - b.couche) || (b.taille - a.taille));
    if (monde.decor.length > 2600) monde.decor.length = 2600;
    monde.decorVersion++;
  }

  // Massifs : touffes, tas de feuilles poussés par le vent, éboulis. Vus de loin, ils donnent au terrain des lieux et des
  // vides (un paysage), là où le semis régulier ne donnait qu'un tapis. Tirage à part : le reste du monde n'en dépend pas.
  function massifs(monde, trop, prochesNid) {
    const rng = mulberry32((monde.graine ^ 0x6d617373) >>> 0), l = monde.l, h = monde.h, D = monde.T0.decor;
    const lots = trop ? [['feuillesTrop', D.feuilles, 'vegetationTrop'], ['vegetationTrop', D.vegetation, 'feuillesTrop'], ['mousse', D.mousse, 'brindilles']]
      : [['herbes', D.herbes, 'vegetation'], ['vegetation', D.vegetation, 'mousse'], ['feuilles', D.feuilles, 'brindilles'], ['cailloux', D.cailloux, 'mousse']];
    const n = Math.round(l * h / 1e4 * 0.12), centres = [];
    for (let q = 0; q < n; q++) {
      let x = 0, y = 0, ok = false; const R0 = 34 + Math.pow(rng(), 1.8) * 150;
      for (let e = 0; e < 24 && !ok; e++) { x = rng() * l; y = rng() * h; ok = !prochesNid(x, y, R0 + 55) && !centres.some(c => Math.hypot(c[0] - x, c[1] - y) < (c[2] + R0) * 0.9); }
      if (!ok) continue; centres.push([x, y, R0]);
      let tot = 0; for (const L of lots) tot += L[1] || 0; let u = rng() * tot, lot = lots[0]; for (const L of lots) { u -= L[1] || 0; if (u <= 0) { lot = L; break; } }
      const an = rng() * TAU, etire = 0.28 + rng() * 0.42, nb = Math.round(R0 * (trop ? 0.28 : 0.4));
      for (let k = 0; k < nb; k++) {
        const cat = rng() < 0.74 ? lot[0] : lot[2], lst = DECOR[cat], g = (cat === 'vegetation' && rng() < 0.75) ? lst[rng() < 0.6 ? 0 : 3] : lst[(rng() * lst.length) | 0], obj = g.o[(rng() * g.o.length) | 0];   // peu de fleurs et de pétales
        const d = Math.pow(rng(), 0.75) * R0, a = rng() * TAU, px = Math.cos(a) * d, py = Math.sin(a) * d * etire;
        const xx = x + px * Math.cos(an) - py * Math.sin(an), yy = y + px * Math.sin(an) + py * Math.cos(an);
        if (xx < 4 || yy < 4 || xx > l - 4 || yy > h - 4) continue;
        const mm = mmObjet(g.p, obj), coeur = 1.25 - 0.55 * d / R0; let t = g.t[0] + rng() * (g.t[1] - g.t[0]); if (mm > 0) t = clamp(mm * (0.8 + rng() * 0.6), g.t[0] * 0.6, g.t[1] * 1.5); t *= coeur;
        // les herbes et les plantes rayonnent depuis le cœur de la touffe ; les feuilles mortes tombent n'importe comment
        const rayonne = cat === 'herbes' || cat === 'vegetation' || cat === 'vegetationTrop';
        monde.decor.push({ cat, planche: g.p, objet: obj, x: xx, y: yy, a: rayonne ? Math.atan2(yy - y, xx - x) + Math.PI / 2 + (rng() - 0.5) * 0.9 : rng() * TAU, taille: t, h: Math.max(g.h * t, rayonne ? 0.12 * t * coeur : 0), couche: g.h >= 0.3 ? 1 : 0, teinte: 0.78 + 0.3 * (d / R0) + rng() * 0.12 });
        if (cat === 'cailloux' && t > 7) bloquer(monde, xx, yy, t * 0.34, 1);
      }
    }
  }

  // ---------- Objets ----------
  let OID = 1;
  function nouvelObjet(monde, type, x, y, o) {
    o = o || {};
    const rng = monde.rng;
    let cat = NOURR[type] || null;
    if (type === 'sucre') cat = rng() < 0.5 ? NOURR.sucre : NOURR.sirop;
    if (type === 'graines' && rng() < 0.25) cat = NOURR.grossesGraines;
    const ob = { id: OID++, type, x, y, a: o.angle != null ? o.angle : rng() * TAU, actif: true, traceur: !!o.traceur, t0: monde.t, trouve: false,
      planche: cat ? cat.p : null, objet: cat ? cat.o[(rng() * cat.o.length) | 0] : 0, taille: cat ? cat.t[0] + rng() * (cat.t[1] - cat.t[0]) : 8, porteurs: 0, v: 0, L: 0 };
    if (o.taille) ob.taille = o.taille;
    if (type === 'sucre' || type === 'miel') { ob.reste = ob.max = type === 'miel' ? 120 : 80; ob.r = ob.taille * 0.5; }
    else if (type === 'graines' || type === 'miettes') { ob.reste = ob.max = 1; ob.r = ob.taille * 0.5; }
    else if (type === 'proie') { ob.reste = ob.max = 1; ob.r = ob.taille * 0.5; ob.L = ob.taille; if (o.planche !== undefined) { ob.planche = o.planche; ob.objet = o.objet; } }
    else if (type === 'pucerons') { ob.reste = ob.max = 200; ob.r = 9; ob.planche = 'petits'; ob.objet = 0; ob.pucerons = []; const n = 7 + ((rng() * 9) | 0); for (let q = 0; q < n; q++) { const an = rng() * TAU, d = Math.sqrt(rng()) * 9; ob.pucerons.push({ dx: Math.cos(an) * d, dy: Math.sin(an) * d, a: rng() * TAU, o: [0, 1, 2, 4, 3][(rng() * 5) | 0], t: 1.5 + rng() * 1.1 }); } }
    else if (type === 'feuille') { ob.reste = ob.max = 40; ob.taille = o.taille || 70 + rng() * 60; ob.r = ob.taille * 0.42; ob.planche = 'vegetation'; ob.objet = (monde.T0.type === 'tropical' ? [24, 23, 22] : [0, 1, 26])[(rng() * 3) | 0]; ob.morsures = []; }
    else if (type === 'brindille') { ob.reste = 1; ob.r = 0; ob.planche = 'litiere'; ob.objet = (rng() * 5) | 0; ob.taille = o.taille || 60 + rng() * 60; }
    else if (type === 'caillou') { ob.reste = 1; ob.planche = 'mineral'; ob.objet = (rng() * 8) | 0; ob.taille = o.taille || 10 + rng() * 14; ob.r = ob.taille * 0.36; bloquer(monde, x, y, ob.r, 1); }
    else if (type === 'eau') { ob.reste = 1; ob.taille = o.taille || 30 + rng() * 40; ob.r = ob.taille * 0.45; ob.duree = o.duree || 240; bloquer(monde, x, y, ob.r * 0.85, 2); }
    else { ob.reste = 1; ob.r = 4; }
    monde.objets.push(ob);
    if (monde.objets.length > 700) { const vieux = monde.objets.find(x => x.type === 'graines' || x.type === 'miettes'); retirerObjet(monde, vieux || monde.objets[0]); }
    monde.objetsVersion++;
    return ob;
  }
  function retirerObjet(monde, ob) {
    if (!ob) return;
    ob.actif = false;
    if (ob.type === 'caillou') bloquer(monde, ob.x, ob.y, ob.r, 0);
    if (ob.type === 'eau') bloquer(monde, ob.x, ob.y, ob.r * 0.85, 0);
    const k = monde.objets.indexOf(ob); if (k >= 0) monde.objets.splice(k, 1);
    monde.objetsVersion++;
  }
  // grille des objets (reconstruite quand la liste change, et régulièrement : proies et visiteurs bougent)
  function grilleObjets(monde) {
    const c = 32, W = Math.ceil(monde.l / c) + 1, H = Math.ceil(monde.h / c) + 1;
    if (!monde.GO || monde.GO.W !== W || monde.GO.H !== H) monde.GO = { c, W, H, cases: Array.from({ length: W * H }, () => []) };
    const GO = monde.GO; for (const a of GO.cases) a.length = 0;
    for (const ob of monde.objets) {
      if (!ob.actif) continue;
      if (ob.type === 'brindille' || ob.type === 'caillou' || ob.type === 'eau') continue;
      const portee = ob.type === 'feuille' ? 75 : ob.type === 'pucerons' ? 34 : ob.type === 'sucre' || ob.type === 'miel' ? 30 : ob.type === 'proie' ? 24 : 10;
      ob.portee = portee + ob.r;
      const i0 = Math.max(0, ((ob.x - ob.portee) / c) | 0), i1 = Math.min(W - 1, ((ob.x + ob.portee) / c) | 0), j0 = Math.max(0, ((ob.y - ob.portee) / c) | 0), j1 = Math.min(H - 1, ((ob.y + ob.portee) / c) | 0);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) GO.cases[j * W + i].push(ob);
    }
    for (const v of monde.visiteurs) {
      if (!v.vivant || !FOU.VISITEURS[v.type].proie) continue;
      const i = clamp((v.x / c) | 0, 0, W - 1), j = clamp((v.y / c) | 0, 0, H - 1);
      GO.cases[j * W + i].push(v);
    }
    monde.goVersion = monde.objetsVersion;
  }

  // ce que les fourmis appellent (fo-colonie.js)
  function API_T(monde) {
    const P = monde.P;
    const T = {
      chercher(i, x, y, co, role) {
        const GO = monde.GO; if (!GO) return null;
        const cx = (x / GO.c) | 0, cy = (y / GO.c) | 0; if (cx < 0 || cy < 0 || cx >= GO.W || cy >= GO.H) return null;
        const lst = GO.cases[cy * GO.W + cx]; if (!lst.length) return null;
        const cmp = co.E.comportement, esp = co.espece;
        let best = null, bd = 1e9;
        for (let q = 0; q < lst.length; q++) {
          const ob = lst[q];
          if (ob.vivant !== undefined) { // visiteur vivant : une proie à chasser (pas pour les coupeuses)
            if (!ob.vivant || esp === 'atta-cephalotes' || (cmp.agressivite < 0.6 && esp !== 'lasius-niger')) continue;
            const d = Math.hypot(ob.x - x, ob.y - y); if (d < 24 && d < bd) { bd = d; best = ob; } continue;
          }
          if (!ob.actif || ob.reste <= 0) continue;
          const t = ob.type;
          if (esp === 'atta-cephalotes') { if (t !== 'feuille') continue; }
          else if (t === 'feuille') continue;
          if (t === 'pucerons' && !cmp.pucerons) continue;
          if (t === 'proie' && ob.porteurs >= 10) continue;
          const d = Math.hypot(ob.x - x, ob.y - y);
          if (d < ob.portee && d < bd) { bd = d; best = ob; }
        }
        if (best && best.vivant !== undefined) { P.etat[i] = E.CHASSE; P.cible[i] = best.uid; P.t[i] = 8; return null; }
        return best;
      },
      atteindre(i, ob) {
        const co = monde.colonies[P.col[i]], rng = monde.rng;
        if (!ob.trouve && (ob.type === 'sucre' || ob.type === 'miel' || ob.type === 'proie' || ob.type === 'feuille')) {
          ob.trouve = true; signal(monde, ob.type === 'feuille' ? 'feuille-coupee' : (ob.type === 'proie' ? 'proie' : 'piste'), co, ob.x, ob.y, null, null);
        }
        if (ob.type === 'sucre' || ob.type === 'miel') {
          P.etat[i] = E.BOIT; P.t[i] = 1.6 + rng() * 2; ob.reste -= 1;
          if (ob.traceur) { P.traceur[i] = Math.max(P.traceur[i], 0.85); P.gen[i] = 1; monde.traceur.marquees++; }
          if (ob.reste <= 0) retirerObjet(monde, ob);
        } else if (ob.type === 'pucerons') {
          P.etat[i] = E.TRAITE; P.t[i] = 3 + rng() * 4; ob.reste -= 0.5; ob.traite = monde.t;
          if (!ob.signale) { ob.signale = true; signal(monde, 'pucerons', co, ob.x, ob.y); }
        } else if (ob.type === 'graines' || ob.type === 'miettes') {
          P.etat[i] = E.RAMASSE; P.t[i] = 0.5 + rng() * 0.6; P.charge[i] = ob.type === 'graines' ? CH.GRAINE : CH.MIETTE;
          P.cible[i] = -1; monde.charges[i] = { planche: ob.planche, objet: ob.objet, taille: ob.taille };
          retirerObjet(monde, ob);
        } else if (ob.type === 'proie') {
          const Lf = co.E.L_mm * P.taille[i];
          if (ob.L < Lf * 1.6) {
            P.etat[i] = E.RAMASSE; P.t[i] = 0.8; P.charge[i] = ob.cadavre != null ? CH.CADAVRE : CH.PROIE;
            monde.charges[i] = { planche: ob.planche, objet: ob.objet, taille: ob.taille, cadavre: ob.cadavre };
            retirerObjet(monde, ob);
          } else {
            ob.porteurs++; ob.col = co.index; P.etat[i] = E.PORTE_PROIE; P.cible[i] = ob.id; P.charge[i] = CH.RIEN; P.t[i] = 50 + rng() * 70;
          }
        } else if (ob.type === 'feuille') {
          P.etat[i] = E.COUPE; P.t[i] = 2.5 + rng() * 2.5; P.cible[i] = ob.id; P.pa[i] = Math.atan2(ob.y - P.y[i], ob.x - P.x[i]); P.a[i] = P.pa[i];
        }
      },
      couper(i) {
        const ob = T.proie(P.cible[i]);
        if (!ob || ob.type !== 'feuille' || ob.reste <= 0) return false;
        ob.reste -= 1;
        const ang = Math.atan2(P.y[i] - ob.y, P.x[i] - ob.x) - ob.a;
        ob.morsures.push({ a: ang, r: 0.2 + monde.rng() * 0.14, d: 0.7 + monde.rng() * 0.3 }); if (ob.morsures.length > 48) ob.morsures.shift();
        ob.version = (ob.version || 0) + 1;
        P.charge[i] = CH.FEUILLE; P.chargeV[i] = (monde.rng() * 9) | 0;
        if (monde.rng() < 0.22) { // une minime grimpe sur le fragment (contre les mouches parasites)
          const co = monde.colonies[P.col[i]];
          for (let j = 0; j < P.n; j++) if (P.col[j] === co.index && P.role[j] === R.minime && P.lieu[j] === K.L_DANS) {
            P.lieu[j] = K.L_SURF; P.etat[j] = E.PERCHEE; P.perchee[j] = i; P.x[j] = P.x[i]; P.y[j] = P.y[i]; P.px[j] = P.x[i]; P.py[j] = P.y[i]; break;
          }
        }
        if (ob.reste <= 0) { ob.repousse = monde.t + 120 + monde.rng() * 120; ob.reste = 0; }
        return true;
      },
      deblai(x, y, co) { for (let q = 0; q < 4; q++) user(monde, x + (monde.rng() - 0.5) * co.E.L_mm * 1.2, y + (monde.rng() - 0.5) * co.E.L_mm * 1.2, 1, 0.3); },
      dechet(x, y) { for (let q = 0; q < 2; q++) user(monde, x + (monde.rng() - 0.5) * 4, y + (monde.rng() - 0.5) * 4, 3, 0.3); },
      proieVivante(uid) { for (const v of monde.visiteurs) if (v.uid === uid && v.vivant) return v; return null; },
      capturer(i, v) {
        v.vivant = false;
        const co = monde.colonies[P.col[i]];
        const ob = nouvelObjet(monde, 'proie', v.x, v.y, { taille: v.L, planche: FOU.VISITEURS[v.type].planche, objet: v.objet, angle: v.a });
        ob.trouve = true; P.etat[i] = E.CHERCHE; P.cible[i] = -1;
        if (v.L < co.E.L_mm * P.taille[i] * 1.6) T.atteindre(i, ob);
        else signal(monde, 'proie', co, v.x, v.y, null, null);
      },
      proie(id) { for (const o of monde.objets) if (o.id === id && o.actif) return o; return null; },
      eviter(i, x, y, a, L) {
        const r = L * 1.2, B = monde.B;
        const tst = (da) => { const xx = x + Math.cos(a + da) * r, yy = y + Math.sin(a + da) * r; const ii = (xx / B.cell) | 0, jj = (yy / B.cell) | 0; return ii < 0 || jj < 0 || ii >= B.W || jj >= B.H || B.d[jj * B.W + ii] > 0; };
        if (tst(0)) { const l = tst(-0.7), rr = tst(0.7); return l && !rr ? 6 : rr && !l ? -6 : (i & 1 ? 6 : -6); }
        if (tst(-0.45)) return 2.5; if (tst(0.45)) return -2.5;
        return 0;
      },
      bloque(x, y) { return bloque(monde, x, y); },
      cadavre(x, y, a, col, t) {
        const ob = nouvelObjet(monde, 'proie', x, y, { angle: a, taille: monde.colonies[col].E.L_mm * t, planche: null, objet: 0 });
        ob.cadavre = col; ob.trouve = true; ob.duree = 150 + monde.rng() * 120;   // un cadavre non ramassé finit par disparaître
      }
    };
    return T;
  }

  // ---------- Repousse : la nourriture revient, sans jamais s'accumuler ----------
  function repousser(monde, depart) {
    const R0 = monde.T0.ressources || {}, rng = monde.rng, l = monde.l, h = monde.h;
    const compte = (t) => { let n = 0; for (const o of monde.objets) if (o.actif && o.type === t) n++; return n; };
    const aire = l * h / 1e5;
    const pos = (marge) => { for (let k = 0; k < 20; k++) { const x = marge + rng() * (l - 2 * marge), y = marge + rng() * (h - 2 * marge); if (!bloque(monde, x, y) && !monde.colonies.some(c => Math.hypot(c.x - x, c.y - y) < 60)) return [x, y]; } return [rng() * l, rng() * h]; };
    const veut = { sucre: Math.round((R0.sucre || 0) * 2.5 * Math.sqrt(aire)), graines: Math.round((R0.graines || 0) * 14 * aire), miettes: Math.round((R0.miettes || 0) * 6 * aire),
      pucerons: Math.round((R0.pucerons || 0) * 3 * Math.sqrt(aire)), feuille: Math.round((R0.feuilles || 0) * 4 * Math.sqrt(aire)), proie: Math.round((R0.proies || 0) * 2 * Math.sqrt(aire)) };
    const PLAFOND = { sucre: 14, graines: 160, miettes: 60, pucerons: 16, feuille: 18, proie: 14 };
    for (const t in veut) veut[t] = Math.min(veut[t], PLAFOND[t]);
    for (const t in veut) {
      const manque = veut[t] - compte(t);
      if (manque <= 0) continue;
      const n = depart ? manque : Math.min(manque, t === 'graines' ? 4 : 1);
      for (let q = 0; q < n; q++) {
        if (t === 'graines') { const [x, y] = pos(20); for (let s = 0; s < 4; s++) nouvelObjet(monde, 'graines', x + (rng() - 0.5) * 24, y + (rng() - 0.5) * 24); q += 3; }
        else if (t === 'pucerons') {
          const plantes = monde.decor.filter(d => d.cat === 'vegetation' || d.cat === 'herbes' || d.cat === 'vegetationTrop');
          const p = plantes.length ? plantes[(rng() * plantes.length) | 0] : null;
          const [x, y] = p ? [p.x, p.y] : pos(30); nouvelObjet(monde, 'pucerons', x, y);
        } else if (t === 'proie') {
          const [x, y] = pos(30); const cat = rng() < 0.4 ? NOURR.grandeProie : NOURR.proie;
          nouvelObjet(monde, 'proie', x, y, { taille: cat.t[0] + rng() * (cat.t[1] - cat.t[0]), planche: cat.p, objet: cat.o[(rng() * cat.o.length) | 0] });
        } else if (t === 'sucre') {
          const [x, y] = pos(40); const ob = nouvelObjet(monde, 'sucre', x, y);
          if (rng() < 0.45) { ob.planche = NOURR.fruit.p; ob.objet = NOURR.fruit.o[(rng() * NOURR.fruit.o.length) | 0]; ob.taille = 16 + rng() * 14; ob.r = ob.taille * 0.45; ob.reste = ob.max = 140; }
        } else if (t === 'feuille') {
          // une feuille tombée, de préférence sur un sol dégagé
          const [x, y] = pos(60); nouvelObjet(monde, 'feuille', x, y);
        } else { const [x, y] = pos(20); nouvelObjet(monde, t, x, y); }
      }
    }
    for (const o of monde.objets) if (o.type === 'feuille' && o.reste <= 0 && o.repousse && monde.t > o.repousse) { o.reste = o.max; o.morsures.length = 0; o.version = (o.version || 0) + 1; o.repousse = 0; o.trouve = false; monde.objetsVersion++; }
  }

  // ---------- Visiteurs ----------
  let VUID = 1;
  function visiteur(monde, type, x, y) {
    const V = FOU.VISITEURS[type]; if (!V) return null; const rng = monde.rng;
    if (x == null) { const bord = (rng() * 4) | 0; x = bord === 0 ? 5 : bord === 1 ? monde.l - 5 : rng() * monde.l; y = bord === 2 ? 5 : bord === 3 ? monde.h - 5 : rng() * monde.h; }
    const v = { uid: VUID++, type, x, y, px: x, py: y, a: Math.atan2(monde.h / 2 - y, monde.l / 2 - x) + (rng() - 0.5), pa: 0, L: V.L_mm * (0.85 + rng() * 0.3), v: 0, vivant: true, t: 0, vie: 0,
      objet: V.objets[(rng() * V.objets.length) | 0], saut: 0, h: 0, sortie: 50 + rng() * 110, g: 0 };
    v.pa = v.a;
    monde.visiteurs.push(v);
    return v;
  }
  function pasVisiteurs(monde, dt) {
    const rng = monde.rng, P = monde.P;
    for (let k = monde.visiteurs.length - 1; k >= 0; k--) {
      const v = monde.visiteurs[k], V = FOU.VISITEURS[v.type];
      v.px = v.x; v.py = v.y; v.pa = v.a;
      if (!v.vivant) { monde.visiteurs.splice(k, 1); continue; }
      v.vie += dt;
      if (V.deplacement === 'saute') {
        if (v.saut > 0) { v.saut -= dt; v.x += Math.cos(v.a) * 60 * dt; v.y += Math.sin(v.a) * 60 * dt; v.h = Math.sin(clamp(1 - v.saut / 0.25, 0, 1) * Math.PI) * 6; }
        else { v.h = 0; if (rng() < dt * 0.5) { v.saut = 0.25; v.a += (rng() - 0.5) * 3; } else v.a += (rng() - 0.5) * dt * 2; }
      } else {
        v.a += (rng() - 0.5) * dt * (V.deplacement === 'rampe' ? 0.6 : 2.5);
        const pause = V.deplacement === 'marche' && (Math.sin(v.vie * 0.7 + v.uid) > 0.6);
        const vit = pause ? 0 : V.vitesse * (0.6 + 0.4 * Math.sin(v.vie * 1.3 + v.uid));
        v.v = vit; v.g += vit * dt / v.L * 6;
        const nx = v.x + Math.cos(v.a) * vit * dt, ny = v.y + Math.sin(v.a) * vit * dt;
        const dedans = nx > 2 && ny > 2 && nx < monde.l - 2 && ny < monde.h - 2;
        if (dedans && bloque(monde, nx, ny) && v.L < 20) v.a += 1.5; else { v.x = nx; v.y = ny; }
        if (V.bave && rng() < 0.6) user(monde, v.x, v.y, 2, 0.6);
      }
      if (v.vie > v.sortie) { v.a += angleDiff(v.a, v.x < monde.l / 2 ? Math.PI : 0) * dt * 1.5; if (v.vie > v.sortie + 240) { monde.visiteurs.splice(k, 1); continue; } }
      else if (v.x < 10 || v.y < 10 || v.x > monde.l - 10 || v.y > monde.h - 10) v.a += angleDiff(v.a, Math.atan2(monde.h / 2 - v.y, monde.l / 2 - v.x)) * dt * 2;
      if (v.x < -40 || v.y < -40 || v.x > monde.l + 40 || v.y > monde.h + 40) { monde.visiteurs.splice(k, 1); continue; }
      if (V.danger) { // les fourmis proches fuient ; l'araignée-loup en attrape parfois une
        const H = monde.hash, c = H.cell, r = v.L * 1.6;
        const i0 = Math.max(0, ((v.x - r) / c) | 0), i1 = Math.min(H.W - 1, ((v.x + r) / c) | 0), j0 = Math.max(0, ((v.y - r) / c) | 0), j1 = Math.min(H.H - 1, ((v.y + r) / c) | 0);
        for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i1; ii++) {
          const kk = j * H.W + ii;
          for (let m = H.debut[kk]; m < H.debut[kk + 1]; m++) {
            const q = H.liste[m]; if (P.lieu[q] !== K.L_SURF) continue;
            const dx = P.x[q] - v.x, dy = P.y[q] - v.y, d2 = dx * dx + dy * dy; if (d2 > r * r) continue;
            const st = P.etat[q];
            if (st !== E.FUIT && st !== E.PORTE_PROIE && st !== E.PERCHEE && st !== E.BIVOUAC && st !== E.RAID) { P.etat[q] = E.FUIT; P.t[q] = 1.8; P.fa[q] = Math.atan2(dy, dx); monde.G.deposer(monde.canAlarme, P.x[q], P.y[q], 0.3); }
            if (V.danger >= 1 && d2 < v.L * v.L * 0.2 && rng() < dt * 0.3) K.mourir(monde, q, false);
          }
        }
      }
    }
    const voulu = Math.round(Math.min(14, 3 + monde.l * monde.h / 2e5));
    const liste = monde.T0.visiteurs || [];
    if (monde.visiteurs.length > voulu + 4) { const v0 = monde.visiteurs[0]; v0.sortie = Math.min(v0.sortie, v0.vie); }
    if (liste.length && monde.visiteurs.length < voulu && rng() < dt * 0.15) {
      const t = liste[(rng() * liste.length) | 0];
      if (!(FOU.VISITEURS[t].apresPluie && monde.pluie < 0.1 && monde.t - (monde.finPluie || -1e9) > 200)) visiteur(monde, t);
    }
  }

  // ---------- Proies portées à plusieurs ----------
  function pasProies(monde, dt) {
    const P = monde.P;
    let porte = false;
    for (const ob of monde.objets) if (ob.actif && ob.type === 'proie' && ob.porteurs > 0) { porte = true; ob._n = 0; }
    if (!porte) return;
    // un seul passage pour compter les porteuses de chaque proie
    const par = monde._parId || (monde._parId = new Map()); par.clear();
    for (const ob of monde.objets) if (ob.actif && ob.type === 'proie' && ob.porteurs > 0) par.set(ob.id, ob);
    for (let i = 0; i < P.n; i++) if (P.lieu[i] === K.L_SURF && P.etat[i] === E.PORTE_PROIE) { const ob = par.get(P.cible[i]); if (ob) ob._n++; }
    for (const ob of par.values()) {
      const co = monde.colonies[ob.col]; if (!co) continue;
      const n = ob._n; ob.porteurs = n;
      if (!n) continue;
      const besoin = Math.max(1, ob.L / (co.E.L_mm * 1.6));
      const en = co.entrees.find(e => e.ouverte) || co.entrees[0];
      const d = Math.hypot(en.x - ob.x, en.y - ob.y);
      if (n >= besoin) {
        const v = Math.min(co.E.vitesse * 0.45, co.E.vitesse * 0.12 * (n - besoin + 1));
        const ang = Math.atan2(en.y - ob.y, en.x - ob.x) + Math.sin(monde.t * 0.9 + ob.id) * 0.35;
        ob.a += angleDiff(ob.a, ang) * dt * 0.3;
        for (const da of [0, 0.7, -0.7, 1.4, -1.4]) { const nx = ob.x + Math.cos(ang + da) * v * dt, ny = ob.y + Math.sin(ang + da) * v * dt; if (!bloque(monde, nx, ny)) { ob.x = nx; ob.y = ny; break; } }
        ob.v = v;
      } else ob.v = 0;
      if (d < ob.L * 0.4 + 3) {
        for (let i = 0; i < P.n; i++) if (P.lieu[i] === K.L_SURF && P.etat[i] === E.PORTE_PROIE && P.cible[i] === ob.id) { P.charge[i] = CH.PROIE; monde.charges[i] = { planche: ob.planche, objet: ob.objet, taille: Math.min(ob.taille, 5) }; P.etat[i] = E.RENTRE; P.cible[i] = -1; K.entrer(monde, i, co, en); }
        signal(monde, 'proie-rentree', co, ob.x, ob.y, null, n);
        retirerObjet(monde, ob);
      }
    }
  }

  // ---------- Légionnaire : bivouac et raids ----------
  function pasRaids(monde, dt) {
    for (const co of monde.colonies) {
      if (!co.bivouac) continue;
      const r = co.raid; r.t -= dt;
      if (r.phase === 'repos' && r.t <= 0) lancerRaid(monde, co);
      else if (r.phase === 'raid') {
        r.fx += Math.cos(r.dir) * 5.5 * dt; r.fy += Math.sin(r.dir) * 5.5 * dt;   // le front avance de quelques mm/s
        r.dir += Math.sin(monde.t * 0.05 + co.index) * dt * 0.05;
        r.fan = Math.min(150, r.fan + dt * 3);
        if (r.t <= 0 || r.fx < -60 || r.fy < -60 || r.fx > monde.l + 60 || r.fy > monde.h + 60) { r.phase = 'retour'; r.t = 60; }
      } else if (r.phase === 'retour' && r.t <= 0) {
        r.n++;
        if (r.n % 3 === 0 || r.migrer) { // phase nomade : le bivouac se déplace
          r.migrer = false;
          r.bx = clamp(lerp(r.bx, r.fx, 0.55), 40, monde.l - 40); r.by = clamp(lerp(r.by, r.fy, 0.55), 40, monde.h - 40);
          co.x = r.bx; co.y = r.by; co.entrees[0].x = r.bx; co.entrees[0].y = r.by;
          signal(monde, 'bivouac', co, r.bx, r.by);
        }
        r.phase = 'repos'; r.t = 70 + monde.rng() * 100;
      }
    }
  }
  function lancerRaid(monde, co) {
    const r = co.raid, rng = monde.rng;
    r.dir = Math.atan2(monde.h * (0.3 + rng() * 0.4) - r.by, monde.l * (0.3 + rng() * 0.4) - r.bx);
    r.fx = r.bx + Math.cos(r.dir) * 30; r.fy = r.by + Math.sin(r.dir) * 30; r.fan = 20; r.phase = 'raid'; r.t = 120 + rng() * 80;
    signal(monde, 'raid', co, r.fx, r.fy);
  }
  function pilotageRaid(monde, co, i, dt) {
    const P = monde.P, r = co.raid, G = monde.G, rng = monde.rng, C3 = K.CAPT;
    const x = P.x[i], y = P.y[i], a = P.a[i];
    const L = co.E.L_mm * P.taille[i], sd = Math.max(2.2 * L, G.cell * 2.3);
    const off = ((i * 0.6180339) % 1) - 0.5;
    const enRaid = (i % 10) < 7 && P.role[i] !== R.nourrice;
    let wd = 0; monde._wan = 1; monde._vf = 1;
    if (P.etat[i] === E.BIVOUAC) {
      const rb = 6 + Math.sqrt(co.cible) * 1.5;
      const an = off * 40, rr = rb * Math.sqrt(Math.abs(off) * 2);
      const tx = r.bx + Math.cos(an) * rr, ty = r.by + Math.sin(an) * rr * 0.8;
      const d = Math.hypot(tx - x, ty - y);
      wd += angleDiff(a, Math.atan2(ty - y, tx - x)) * 2.5;
      monde._vf = d < 4 ? 0.05 : 1; monde._wan = d < 4 ? 3 : 0.4;
      if (r.phase === 'raid' && enRaid && rng() < dt * 0.5) { P.etat[i] = E.RAID; P.vie[i] = 0; }
      return wd;
    }
    const retour = r.phase !== 'raid' || P.charge[i] || P.vie[i] > 200;
    const s = K.sentir(G, co.canPiste, x, y, a, sd);
    if (!retour) {
      const px = -Math.sin(r.dir), py = Math.cos(r.dir);
      const tx = r.fx + px * off * r.fan * 2, ty = r.fy + py * off * r.fan * 2;
      if (s > 0.05) wd += ((C3[2] - C3[0]) / (s + 0.4)) * 2.5;
      const d = Math.hypot(tx - x, ty - y);
      wd += angleDiff(a, Math.atan2(ty - y, tx - x)) * (d > 30 ? 1.3 : 0.35); monde._wan = d > 30 ? 0.7 : 2.4;
      G.deposer(co.canPiste, x, y, 2.2 * dt);
      const GO = monde.GO;
      if (GO && !P.charge[i]) {
        const cx = (x / GO.c) | 0, cy = (y / GO.c) | 0;
        if (cx >= 0 && cy >= 0 && cx < GO.W && cy < GO.H) for (const ob of GO.cases[cy * GO.W + cx]) {
          if (ob.vivant !== undefined) { if (ob.vivant && Math.hypot(ob.x - x, ob.y - y) < ob.L * 0.5 + L) { ob.vivant = false; P.charge[i] = CH.PROIE; monde.charges[i] = { planche: FOU.VISITEURS[ob.type].planche, objet: ob.objet, taille: Math.min(ob.L, L * 1.1) }; break; } }
          else if (ob.actif && ob.type === 'proie' && Math.hypot(ob.x - x, ob.y - y) < ob.r + L) { P.charge[i] = CH.PROIE; monde.charges[i] = { planche: ob.planche, objet: ob.objet, taille: Math.min(ob.taille, L * 1.1) }; retirerObjet(monde, ob); break; }
        }
      }
    } else {
      if (s > 0.05) wd += ((C3[2] - C3[0]) / (s + 0.4)) * 2;
      wd += angleDiff(a, Math.atan2(r.by - y, r.bx - x)) * 1.3; monde._wan = 0.6;
      G.deposer(co.canPiste, x, y, (P.charge[i] ? 3.5 : 1.5) * dt);
      if (Math.hypot(r.bx - x, r.by - y) < 10 + Math.sqrt(co.cible)) { if (P.charge[i]) { co.reserve += 1; co.livraisons++; } P.charge[i] = 0; P.etat[i] = E.BIVOUAC; }
    }
    return wd;
  }

  // ---------- Double pont (Goss, Aron, Deneubourg et Pasteels 1989) ----------
  function construirePont(monde) {
    const l = monde.l, h = monde.h, B = monde.B, rg = monde.reglages, rng = monde.rng;
    B.d.fill(1);
    // axe du dispositif : le long du plus grand côté (vertical en portrait, le nid en bas)
    const vert = h > l, Lg = vert ? h : l, Lc = vert ? l : h;
    const pt2 = (u, v) => vert ? [v, Lg - u] : [u, v];
    const R0 = 15, w = 8;
    const N = pt2(Lg * 0.1, Lc * 0.5), F = pt2(Lg * 0.9, Lc * 0.5);
    const egal = rg.branches === 'egal';
    // deux branches qui partent avec le même angle ; la longue fait un grand détour
    const haut = rng() < 0.5;
    const vC = Lc * 0.5 + (haut ? -1 : 1) * Lc * 0.21, vL = Lc * 0.5 + (haut ? 1 : -1) * Lc * (egal ? 0.21 : 0.43);
    const mk = (v, ext) => [[Lg * 0.1 + R0 - 2, Lc * 0.5], [Lg * (0.26 - ext * 0.5), Lc * 0.5 + (v - Lc * 0.5) * 0.55], [Lg * (0.3 - ext), v], [Lg * (0.7 + ext), v], [Lg * (0.74 + ext * 0.5), Lc * 0.5 + (v - Lc * 0.5) * 0.55], [Lg * 0.9 - R0 + 2, Lc * 0.5]].map(p => pt2(p[0], p[1]));
    // la longue revient d'abord vers le nid avant de longer le bord : à peu près 1,6 fois plus longue
    const branches = { a: mk(vC, 0), b: mk(vL, egal ? 0 : 0.14) };
    const pt = { t0: monde.t || 0, a: 0, b: 0, total: 0, choix: null, court: egal ? null : 'a', branches, N: { x: N[0], y: N[1] }, F: { x: F[0], y: F[1] }, R0, w, tardif: !!rg.retard, egal, ouvert: !rg.retard, vert };
    monde.pont = pt;
    bloquer(monde, pt.N.x, pt.N.y, R0, 0); bloquer(monde, pt.F.x, pt.F.y, R0, 0);
    tracerBranche(monde, branches.a, rg.retard ? 1 : 0); tracerBranche(monde, branches.b, 0);
    pt.marque = new Uint8Array(4096);
    // le nid est au centre de sa plate-forme
    const co = monde.colonies[0];
    if (co) { co.x = pt.N.x; co.y = pt.N.y; co.entrees.forEach((e, k) => { e.x = pt.N.x + (k ? (k % 2 ? 5 : -5) : 0); e.y = pt.N.y + (k ? 4 : 0); }); }
  }
  function tracerBranche(monde, pts, v) {
    const w = monde.pont.w;
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], d = Math.hypot(x1 - x0, y1 - y0);
      for (let s = 0; s <= d; s += 1) bloquer(monde, lerp(x0, x1, s / d), lerp(y0, y1, s / d), w / 2, v);
    }
    if (v === 0) { bloquer(monde, monde.pont.N.x, monde.pont.N.y, monde.pont.R0, 0); bloquer(monde, monde.pont.F.x, monde.pont.F.y, monde.pont.R0, 0); }
    else { bloquer(monde, monde.pont.N.x, monde.pont.N.y, monde.pont.R0, 0); bloquer(monde, monde.pont.F.x, monde.pont.F.y, monde.pont.R0, 0); }
  }
  function pasPont(monde) {
    const pt = monde.pont; if (!pt) return;
    if (!monde._pontSucre || !monde._pontSucre.actif) { monde._pontSucre = nouvelObjet(monde, 'sucre', pt.F.x, pt.F.y, { taille: 14 }); monde._pontSucre.reste = monde._pontSucre.max = 1e9; monde._pontSucre.trouve = true; }
    if (pt.tardif && !pt.ouvert && monde.t - (pt.t0 || 0) > 50) { pt.ouvert = true; tracerBranche(monde, pt.branches.a, 0); signal(monde, 'pont', monde.colonies[0], pt.F.x, pt.F.y, null, 'ouvert'); }
    const P = monde.P;
    if (pt.marque.length < P.N) pt.marque = new Uint8Array(P.N);
    const mid = (b) => [(b[2][0] + b[3][0]) / 2, (b[2][1] + b[3][1]) / 2];
    const ma = mid(pt.branches.a), mb = mid(pt.branches.b);
    for (let i = 0; i < P.n; i++) {
      if (P.lieu[i] !== K.L_SURF) { pt.marque[i] = 0; continue; }
      if (P.etat[i] === E.RENTRE) { pt.marque[i] = 0; continue; }
      if (pt.marque[i]) continue;
      if (Math.abs(P.x[i] - ma[0]) < 10 && Math.abs(P.y[i] - ma[1]) < 10) { pt.marque[i] = 1; pt.a++; pt.total++; }
      else if (Math.abs(P.x[i] - mb[0]) < 10 && Math.abs(P.y[i] - mb[1]) < 10) { pt.marque[i] = 1; pt.b++; pt.total++; }
    }
    if (!pt.choix && pt.total >= 60) {
      const pa = pt.a / pt.total;
      if (pa > 0.75 || pa < 0.25) {
        pt.choix = pa > 0.5 ? 'a' : 'b';
        monde.emettre('fin', { experience: 'pont', resultat: { choix: pt.choix, court: pt.court, a: pt.a, b: pt.b } });
        signal(monde, 'pont', monde.colonies[0], pt.F.x, pt.F.y, null, pt.egal ? 'egal' : (pt.choix === pt.court ? 'court' : 'long'));
      }
    }
  }
  function reinitialiserPont(monde) {
    // reconstruit les branches selon les réglages (branches, retard) et efface les pistes
    const P = monde.P;
    construirePont(monde);
    monde.G.vider(); monde.pont.t0 = monde.t;
    const co = monde.colonies[0];
    for (let i = 0; i < P.n; i++) if (P.lieu[i] === K.L_SURF) { P.lieu[i] = K.L_DANS; P.etat[i] = E.N_REPOS; P.t[i] = monde.rng() * 8; P.charge[i] = 0; P.jabot[i] = 0; }
    void co;
  }

  // ---------- Ciel : heure, soleil, nuit, pluie ----------
  function calculerCiel(monde) {
    const hr = monde.heure;
    const jour = Math.sin(((hr - 5) / 17) * Math.PI);           // > 0 de 5 h à 22 h : la nuit est courte
    monde.soleil = clamp(jour, -1, 1);
    monde.nuit = 1 - lisse(-0.12, 0.18, jour);
    monde.crepuscule = Math.exp(-Math.pow(jour / 0.3, 2));
  }

  // ---------- Évènements ----------
  function evenementAuHasard(monde) {
    const lst = monde.T0.evenements || [];
    if (!lst.length) return;
    const rng = monde.rng;
    for (let essai = 0; essai < 6; essai++) {
      const t = lst[(rng() * lst.length) | 0];
      if (t === 'vol-nuptial' && (monde.nuit > 0.3 || monde.pluie > 0.1 || monde.jour === monde.dernierVol)) continue;
      if (t === 'averse' && (monde.pluie > 0 || monde.t - (monde.finPluie || -1e9) < 300)) continue;
      if (t === 'raid' && !monde.colonies.some(c => c.bivouac && c.raid.phase === 'repos')) continue;
      declencher(monde, t, {});
      return;
    }
  }
  function declencher(monde, type, o) {
    o = o || {};
    const rng = monde.rng;
    if (type === 'averse') { monde.pluieCible = o.force || (0.55 + rng() * 0.45); monde.dureePluie = o.duree || (35 + rng() * 45); signal(monde, 'averse', null, 0, 0); }
    else if (type === 'fin-averse') { if (monde.dureePluie > 0) monde.dureePluie = 0.01; }
    else if (type === 'vol-nuptial') volNuptial(monde, o);
    else if (type === 'raid') { const co = monde.colonies.find(c => c.bivouac); if (co && co.raid.phase !== 'raid') lancerRaid(monde, co); }
    else if (type === 'migration' || type === 'bivouac') { const co = monde.colonies.find(c => c.bivouac); if (co) { const r = co.raid; r.migrer = true; if (r.phase !== 'raid') { r.fx = monde.l * (0.25 + rng() * 0.5); r.fy = monde.h * (0.25 + rng() * 0.5); r.phase = 'retour'; r.t = 0; } } }
    else if (type === 'proie') {
      const co = monde.colonies[monde.coupeCol] || monde.colonies[0];
      const an = rng() * TAU, d = 80 + rng() * 120;
      const x = o.x != null ? o.x : clamp(co.x + Math.cos(an) * d, 30, monde.l - 30), y = o.y != null ? o.y : clamp(co.y + Math.sin(an) * d, 30, monde.h - 30);
      const cat = NOURR.grandeProie; nouvelObjet(monde, 'proie', x, y, { taille: cat.t[0] + rng() * (cat.t[1] - cat.t[0]), planche: cat.p, objet: cat.o[(rng() * cat.o.length) | 0] });
      signal(monde, 'proie', co, x, y, null, 'tombee');
    } else if (type === 'repousse') {
      for (let k = 0; k < 4; k++) repousser(monde, false);
      if (monde.colonies.some(c => c.espece !== 'atta-cephalotes' && !c.bivouac)) {
        const ob = nouvelObjet(monde, 'sucre', monde.l * (0.2 + rng() * 0.6), monde.h * (0.2 + rng() * 0.6));
        ob.planche = NOURR.fruit.p; ob.objet = NOURR.fruit.o[(rng() * 4) | 0]; ob.taille = 18 + rng() * 12; ob.r = ob.taille * 0.45; ob.reste = ob.max = 150;
        signal(monde, 'repousse', monde.colonies[0], ob.x, ob.y);
      } else { nouvelObjet(monde, 'feuille', monde.l * (0.2 + rng() * 0.6), monde.h * (0.2 + rng() * 0.6)); }
    }
    else if (type === 'visiteur') { const lst = monde.T0.visiteurs || []; const gros = lst.filter(t => FOU.VISITEURS[t].L_mm >= 10); if (gros.length) { const v = visiteur(monde, gros[(rng() * gros.length) | 0]); if (v) signal(monde, 'visiteur', null, v.x, v.y, null, FOU.VISITEURS[v.type].nom); } }
    else if (type === 'nuit') { monde.reglages.cycle = false; monde.reglages.heure = 23; monde.heure = 23; calculerCiel(monde); }
    else if (type === 'jour') { monde.reglages.cycle = false; monde.reglages.heure = 17.4; monde.heure = 17.4; calculerCiel(monde); }
    else if (type === 'eboulement') { const co = monde.colonies[monde.coupeCol]; if (co && co.nid) co.nid.tEboul = 0; }
    else if (type === 'pont-reinitialiser' && monde.pont) reinitialiserPont(monde);
    else if (type === 'pont-raccourci' && monde.pont) { monde.reglages.retard = true; reinitialiserPont(monde); }
    else if (type === 'sauvetage') {
      // la motte soulevée : on expose une chambre près de la surface ; les ouvrières sortent le couvain et le remettent à l'abri
      const co = monde.colonies[monde.coupeCol]; if (!co || !co.nid) return;
      const P = monde.P; let n = 0;
      for (let i = 0; i < P.n && n < 40; i++) if (P.col[i] === co.index && (P.lieu[i] === K.L_NID || P.lieu[i] === K.L_DANS) && P.role[i] === R.nourrice) {
        P.charge[i] = CH.COUVAIN; P.chargeV[i] = (rng() * 3) | 0;
        if (K.sortir(monde, i, co, 0)) { const an = rng() * TAU, d = 6 + rng() * 24; P.x[i] += Math.cos(an) * d; P.y[i] += Math.sin(an) * d; P.etat[i] = E.RENTRE; P.q[i] = 0; n++; }
      }
      for (let q = 0; q < 200; q++) { const an = rng() * TAU, d = Math.sqrt(rng()) * 40; user(monde, co.x + Math.cos(an) * d, co.y + Math.sin(an) * d, 1, 0.6); }
      signal(monde, 'sauvetage', co, co.x, co.y);
    }
  }
  function volNuptial(monde, o) {
    const co = monde.colonies[o.colonie != null ? o.colonie : monde.coupeCol] || monde.colonies[0];
    if (!co || co.bivouac) return;
    monde.dernierVol = monde.jour;
    const P = monde.P;
    P.ailes = P.ailes || new Uint8Array(P.N);
    const n = 14 + ((monde.rng() * 10) | 0);
    for (let k = 0; k < n; k++) {
      const male = k % 3 !== 0;
      const i = K.naitre(monde, co, male ? R.male : R.reine, male ? K.C.male : K.C.reine, true);
      if (i < 0) break;
      const en = co.entrees[k % co.entrees.length];
      P.x[i] = en.x + (monde.rng() - 0.5) * 6; P.y[i] = en.y + (monde.rng() - 0.5) * 6; P.px[i] = P.x[i]; P.py[i] = P.y[i];
      P.lieu[i] = K.L_VOL; P.h[i] = 0; P.vie[i] = -k * 0.9; P.etat[i] = E.VOL; P.a[i] = monde.rng() * TAU; P.ailes[i] = 1;
    }
    signal(monde, 'vol-nuptial', co, co.x, co.y);
  }

  // ---------- Textes des évènements (tutoiement, sans jargon) ----------
  const TEXTES = {
    piste: () => 'Une éclaireuse a trouvé du sucre. Elle rentre en marquant le sol : regarde la piste se former.',
    proie: (co, x) => x === 'tombee' ? 'Un insecte mort est tombé non loin du nid. Les fourrageuses vont le traîner à plusieurs.' : 'Une proie ! Les ouvrières l’entourent pour la ramener.',
    'proie-rentree': (co, n) => 'La proie disparaît dans le nid, tirée par ' + n + ' ouvrières.',
    averse: () => 'Une averse : les fourmis rentrent et la pluie lave les pistes.',
    'fin-averse': () => 'La pluie s’arrête. Les pistes sont à refaire.',
    'vol-nuptial': () => 'Vol nuptial : les reines et les mâles ailés s’envolent pour fonder de nouvelles colonies.',
    raid: () => 'Un raid de fourmis légionnaires part du bivouac : tout ce qui vit s’écarte devant le front.',
    bivouac: () => 'La colonie légionnaire déménage : le bivouac se reforme plus loin.',
    duel: (co, co2) => co2 && co2.espece === co.espece ? 'Deux colonies voisines se croisent : les ouvrières s’affrontent à la frontière.' : 'Rencontre : ' + co.E.nom.toLowerCase() + ' contre ' + (co2 ? co2.E.nom.toLowerCase() : 'une étrangère') + '.',
    rencontre: (co, co2) => (co2 ? 'Une ' + co.E.nom.toLowerCase().replace(/^fourmi /, 'fourmi ') + ' a attrapé une ' + co2.E.nom.toLowerCase() + '.' : 'Rencontre entre deux espèces.'),
    alarme: () => 'Alerte : une odeur d’alarme se répand et met la colonie en émoi.',
    naissance: () => 'De nouvelles ouvrières sortent de leur cocon.',
    chambre: () => 'Les terrassières ont fini de creuser une chambre.',
    eboulement: () => 'Une galerie s’est éboulée : les terrassières vont la dégager.',
    traceur: (co, g) => 'Le sucre marqué passe de bouche en bouche : déjà ' + g + ' générations de partage.',
    detour: () => 'L’entrée est bouchée : les fourmis cherchent un autre chemin.',
    pucerons: () => 'Des ouvrières traient les pucerons : elles caressent leur dos pour obtenir une goutte de miellat.',
    'feuille-coupee': () => 'Les coupeuses ont trouvé une feuille : elles la découpent en morceaux pour leur champignon.',
    repousse: () => 'Un fruit est tombé : une nouvelle source de sucre.',
    visiteur: (co, nom) => (nom ? nom + ' : un visiteur traverse le terrain.' : 'Un visiteur traverse le terrain.'),
    pont: (co, x) => x === 'ouvert' ? 'La branche courte est ouverte : la colonie va-t-elle changer d’habitude ?' : x === 'egal' ? 'Deux branches égales, et pourtant la colonie en a choisi une : le hasard du début s’est amplifié.' : (x === 'court' ? 'La colonie a choisi la branche la plus courte, sans qu’aucune fourmi ne l’ait mesurée.' : 'La colonie s’est fixée sur la branche longue : l’habitude l’a emporté.'),
    aube: () => 'Le jour se lève sur le terrain.', crepuscule: () => 'Le soleil descend : lumière rasante sur le terrain.', nuit: () => 'La nuit tombe : l’activité ralentit, les pistes restent.',
    'entree-bouchee': () => 'Tu as bouché une entrée : regarde les fourmis chercher un autre passage.',
    sauvetage: () => 'La motte est soulevée : les nourrices emportent le couvain à l’abri.'
  };
  const IMPORTANCE = { 'vol-nuptial': 2, raid: 2, averse: 2, pont: 2, bivouac: 2, sauvetage: 2, 'proie-rentree': 1, proie: 1, piste: 1, eboulement: 1, duel: 1, traceur: 1, chambre: 1, repousse: 1, detour: 1, nuit: 1, 'fin-averse': 1, rencontre: 1, 'feuille-coupee': 1, 'entree-bouchee': 1, naissance: 0, alarme: 0, pucerons: 1, visiteur: 0, aube: 1, crepuscule: 1 };
  function signal(monde, type, co, x, y, co2, extra) {
    const t = monde.t, dern = monde.ecouteSignal[type] != null ? monde.ecouteSignal[type] : -1e9;
    const ecart = type === 'traceur' ? 20 : (IMPORTANCE[type] === 2 ? 5 : 35);
    if (t - dern < ecart) return;
    monde.ecouteSignal[type] = t;
    const f = TEXTES[type];
    let texte = type;
    try { texte = (type === 'duel' || type === 'rencontre') ? f(co, co2) : f(co, extra); } catch (e) { texte = type; }
    monde.emettre('evenement', { type, texte, x, y, espece: co ? co.espece : null, importance: IMPORTANCE[type] || 0 });
  }

  // ---------- Le pas du monde ----------
  function pas(monde, dt, dtReel) {
    monde.t += dt; monde.pasN++;
    const rg = monde.reglages, rng = monde.rng;
    if (rg.cycle) {
      const avant = monde.soleil;
      const dh = dt / (rg.dureeJour * 60) * 24;
      monde.heure += dh; if (monde.heure >= 24) { monde.heure -= 24; monde.jour++; }
      calculerCiel(monde);
      if (avant <= 0 && monde.soleil > 0) signal(monde, 'aube', null, 0, 0);
      if (avant > 0.3 && monde.soleil <= 0.3 && monde.heure > 12) signal(monde, 'crepuscule', null, 0, 0);
      if (avant > -0.05 && monde.soleil <= -0.05) signal(monde, 'nuit', null, 0, 0);
    } else { monde.heure = rg.heure; calculerCiel(monde); }
    if (monde.dureePluie > 0) { monde.dureePluie -= dt; if (monde.dureePluie <= 0) { monde.pluieCible = 0; monde.finPluie = monde.t; signal(monde, 'fin-averse', null, 0, 0); } }
    monde.pluie += (monde.pluieCible - monde.pluie) * Math.min(1, dt * 0.25);
    if (monde.pluie < 0.01 && monde.pluieCible === 0) monde.pluie = 0;
    monde.meteo = monde.pluie > 0.15 ? 'pluie' : 'sec';
    if (monde.pluie > 0.2) {
      for (let q = 0; q < 30 * monde.pluie; q++) user(monde, rng() * monde.l, rng() * monde.h, 2, 0.4);
      if (rng() < dt * 0.05 * monde.pluie) { let n = 0; for (const o of monde.objets) if (o.type === 'eau') n++; if (n < 5) nouvelObjet(monde, 'eau', rng() * monde.l, rng() * monde.h, { duree: 200 + rng() * 200 }); }
    }
    for (let k = monde.objets.length - 1; k >= 0; k--) { const o = monde.objets[k]; if (o.cadavre != null && o.porteurs <= 0) { o.duree -= dt; if (o.duree <= 0) { retirerObjet(monde, o); continue; } } if (o.type === 'eau') { o.duree -= dt * (monde.pluie > 0.2 ? 0 : 1); if (o.duree <= 0) retirerObjet(monde, o); } }
    // phéromones : 10 fois par seconde ; la pluie et le réglage « odeur » règlent l'évaporation
    monde.accG = (monde.accG || 0) + dt;
    if (monde.accG >= 0.2) {
      const g = monde.accG; monde.accG = 0;
      const k = (1 + monde.pluie * 6) * (rg.odeur || 1);
      for (let c = 0; c < monde.G.nc; c++) monde.G.evap[c] = monde.evapBase[c] * (c === monde.canAlarme ? 1 : k);
      monde.G.pas(g);
    }
    if (!monde.GO || monde.goVersion !== monde.objetsVersion || monde.pasN % 15 === 0) grilleObjets(monde);
    monde.hash.construire(monde.P);
    K.pasSurface(monde, dt);
    K.rencontres(monde, dt);
    for (const co of monde.colonies) FOU.nid.pas(monde, co, dt);
    pasProies(monde, dt);
    pasVisiteurs(monde, dt);
    pasRaids(monde, dt);
    pasPont(monde);
    for (const o of monde.objets) if (o.type === 'pucerons') { o.reste = Math.min(o.max, o.reste + dt * 0.8); if (rng() < dt * 0.3) user(monde, o.x + (rng() - 0.5) * 20, o.y + (rng() - 0.5) * 20, 2, 0.3); }
    if (monde.pasN % 10 === 0) {
      for (const co of monde.colonies) co.dehors = 0;
      const P = monde.P; for (let i = 0; i < P.n; i++) if (P.lieu[i] === K.L_SURF) monde.colonies[P.col[i]].dehors++;
    }
    if (monde.pasN % 90 === 0) repousser(monde, false);
    if (monde.pasN % 20 === 0) eroder(monde);
    // les charges des fourmis disparues ou déchargées ne s'accumulent pas
    if (monde.pasN % 300 === 0) { const P = monde.P; for (const k in monde.charges) if (!P.charge[k] || P.lieu[k] === K.L_LIBRE) delete monde.charges[k]; }
    if (rg.evenements) {
      monde.prochainEvt -= (dtReel != null ? dtReel : dt);
      if (monde.prochainEvt <= 0) { const p = monde.T0.periode || [60, 180]; monde.prochainEvt = p[0] + rng() * (p[1] - p[0]); evenementAuHasard(monde); }
    }
  }

  // ---------- API « monde » du contrat ----------
  function apiMonde(monde) {
    const P = monde.P;
    return {
      get l() { return monde.l; }, get h() { return monde.h; },
      get nids() { return monde.colonies.map(co => ({ id: co.index, espece: co.espece, x: co.x, y: co.y, entrees: co.entrees.map(e => ({ x: e.x, y: e.y, ouverte: e.ouverte })), pop: co.total })); },
      poser(type, x, y, o) {
        o = o || {};
        if (type === 'sucre' || type === 'miel') { const ob = nouvelObjet(monde, type, x, y, o); if (o.traceur) { ob.traceur = true; ob.planche = 'nourritures'; ob.objet = 4; ob.taille = 9; ob.r = 4.5; } return ob.id; }
        if (type === 'graines') { let id = 0; for (let k = 0; k < 5; k++) id = nouvelObjet(monde, 'graines', x + (monde.rng() - 0.5) * 14, y + (monde.rng() - 0.5) * 14, o).id; return id; }
        if (type === 'miettes') { let id = 0; for (let k = 0; k < 4; k++) id = nouvelObjet(monde, 'miettes', x + (monde.rng() - 0.5) * 10, y + (monde.rng() - 0.5) * 10, o).id; return id; }
        if (type === 'proie') { const cat = monde.rng() < 0.5 ? NOURR.grandeProie : NOURR.proie; return nouvelObjet(monde, 'proie', x, y, Object.assign({ taille: cat.t[0] + monde.rng() * (cat.t[1] - cat.t[0]), planche: cat.p, objet: cat.o[(monde.rng() * cat.o.length) | 0] }, o)).id; }
        return nouvelObjet(monde, type, x, y, o).id;
      },
      retirer(id) { const ob = monde.objets.find(o => o.id === id); if (ob) retirerObjet(monde, ob); },
      deplacer(id, x, y) { const ob = monde.objets.find(o => o.id === id); if (!ob) return; if (ob.type === 'caillou') bloquer(monde, ob.x, ob.y, ob.r, 0); ob.x = x; ob.y = y; if (ob.type === 'caillou') bloquer(monde, x, y, ob.r, 1); monde.objetsVersion++; },
      objets() { return monde.objets.filter(o => o.actif).map(o => ({ id: o.id, type: o.type, x: o.x, y: o.y, reste: o.reste })); },
      boucher(nidId, i, b) { const co = monde.colonies[nidId]; if (!co || !co.entrees[i]) return; co.entrees[i].ouverte = !b; if (b) signal(monde, 'entree-bouchee', co, co.entrees[i].x, co.entrees[i].y); },
      effacer(x, y, r) { monde.G.effacer(x, y, r); },
      pheromone(canal, x, y) { const co = monde.colonies[monde.coupeCol] || monde.colonies[0]; const k = canal === 'alarme' ? monde.canAlarme : canal === 'nid' ? co.canNid : co.canPiste; return clamp(monde.G.lire(k, x, y), 0, 1); },
      declencher(type, o) { declencher(monde, type, o); },
      compter(f) { f = f || {}; let n = 0; const ri = f.role != null ? K.R[f.role] : null; for (let i = 0; i < P.n; i++) { const li = P.lieu[i]; if (li === K.L_LIBRE) continue; if (f.espece && monde.colonies[P.col[i]].espece !== f.espece) continue; if (ri != null && P.role[i] !== ri) continue; if (f.lieu === 'surface' && li !== K.L_SURF) continue; if (f.lieu === 'nid' && li !== K.L_NID && li !== K.L_DANS) continue; n++; } return n; },
      fourmi(id) { return infoFourmi(monde, id); },
      traceur() { const t = monde.traceur; return { marquees: t.marquees, partages: t.partages, generations: t.generations, recit: t.recit.liste() }; },
      get pont() { const p = monde.pont; return p ? { a: p.a, b: p.b, total: p.total, choix: p.choix, court: p.court } : null; }
    };
  }
  function infoFourmi(monde, i) {
    const P = monde.P; if (i == null || i < 0 || i >= P.n || P.lieu[i] === K.L_LIBRE) return null;
    const co = monde.colonies[P.col[i]];
    const st = K.NOM_ETAT[P.etat[i]] || 'cherche';
    const lieu = P.lieu[i] === K.L_SURF || P.lieu[i] === K.L_VOL ? 'surface' : 'nid';
    const role = K.ROLES[P.role[i]];
    const nomsCharge = ['', 'du sucre', 'une graine', 'une proie', 'un morceau de feuille', 'une boulette de terre', 'un déchet', 'du couvain', 'une miette', 'une camarade morte'];
    const rn = FOU.ROLES[role] || role;
    const perso = role === 'reine' ? 'La reine' : role === 'male' ? 'Un mâle ailé' : rn.charAt(0).toUpperCase() + rn.slice(1) + ' n° ' + (i + 1);
    return { id: i, espece: co.espece, nom: perso, nomEspece: co.E.nom, role: rn, etat: FOU.ETATS[st] || st, cle: st, lieu,
      jabot: +P.jabot[i].toFixed(2), traceur: +(P.jabot[i] > 0.01 ? clamp(P.traceur[i] / P.jabot[i], 0, 1) : 0).toFixed(2), generation: P.gen[i], age: Math.round(P.age[i]),
      charge: nomsCharge[P.charge[i]] || '', x: lieu === 'surface' ? P.x[i] : P.cx[i], y: lieu === 'surface' ? P.y[i] : P.cy[i] };
  }

  // la scène complète (coquille + moteur)
  FOU.sceneComplete = function (id) {
    const m = SCENES_MOTEUR[id] || SCENES_MOTEUR.jardin, c = (FOU.SCENES && FOU.SCENES[id]) || {};
    const s = Object.assign({}, m, c);
    s.terrain = Object.assign({}, m.terrain, c.terrain || {});
    s.coupe = Object.assign({}, m.coupe, c.coupe || {});
    s.id = SCENES_MOTEUR[id] ? id : 'jardin';
    return s;
  };

  FOU.SCENES_MOTEUR = SCENES_MOTEUR;
  FOU.terrain = { creerMonde, pilotageRaid, apiMonde, infoFourmi, declencher, nouvelObjet, retirerObjet, visiteur, user, bloquer, DECOR, NOURR, calculerCiel, repousser, reinitialiserPont };
})(window.FOU = window.FOU || {});

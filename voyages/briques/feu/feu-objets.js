/* Voyages — briques/feu · le grand tiroir : des choses à lancer dans le feu, chacune avec sa façon de brûler.
   FEU_OBJETS.creer(moteur, { son, dire }) → { pointeur, choisir, lancer, lancerVers, vider, etat, carnet… }
   Tout passe par l'API du moteur (émetteurs, images, éclairs, événements) : aucun shader ici. */
(function () {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a || 1), 0, 1); return t * t * (3 - 2 * t); };
  const rnd = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const TAU = Math.PI * 2;

  /* l'atlas des objets (images/objets.webp, 2048×1536) : [x, y, l, h] */
  const CASES = { pneu: [29, 4, 197, 248], bouteille: [339, 4, 89, 248], aerosol: [591, 4, 97, 248], polystyrene: [772, 40, 248, 176], cd: [1029, 4, 245, 248], telephone: [1345, 4, 126, 248], pile: [1594, 4, 140, 248], briquet: [1876, 4, 88, 248], ballon: [31, 260, 193, 248], chaussure: [260, 312, 248, 144], basket: [516, 319, 248, 130], ours: [788, 260, 215, 248], journal: [1028, 269, 248, 229], livre: [1284, 299, 248, 169], carton: [1540, 278, 248, 211], pommedepin: [1802, 260, 235, 248], fagot: [4, 553, 248, 174], sapin: [260, 547, 248, 186], feuilles: [516, 554, 248, 171], boisflotte: [772, 554, 248, 172], buche: [1028, 546, 248, 187], planche: [1284, 564, 248, 152], chaise: [1594, 516, 140, 248], guitare: [1796, 531, 248, 218], oeuf: [28, 772, 199, 248], mais: [260, 782, 248, 227], guimauve: [519, 772, 241, 248], chips: [791, 772, 209, 248], sucre: [1042, 781, 219, 229], beurre: [1284, 814, 248, 163], huile: [1619, 772, 89, 248], alcool: [1863, 772, 113, 248], orange: [9, 1028, 237, 248], pain: [260, 1051, 248, 201], saucisses: [516, 1044, 248, 215], noix: [772, 1048, 248, 207], bougie: [1069, 1028, 165, 248], savon: [1284, 1078, 248, 148], pull: [1540, 1054, 248, 195], chemise: [1796, 1033, 248, 237], canette: [59, 1284, 137, 248], ampoule: [260, 1295, 248, 225], farine: [537, 1284, 206, 248], sable: [772, 1336, 248, 144], glace: [1030, 1284, 244, 248], neige: [1284, 1289, 248, 237], extincteur: [1597, 1284, 134, 248], perruque: [1796, 1297, 248, 222] };
  const AW = 2048, AH = 1536;

  const FAMILLES = [
    { id: 'bois', nom: 'Au bois', ids: 'journal carton livre pommedepin fagot sapin feuilles boisflotte buche planche chaise guitare' },
    { id: 'cuisine', nom: 'À la cuisine', ids: 'oeuf mais guimauve chips sucre beurre huile alcool orange pain saucisses noix farine' },
    { id: 'penderie', nom: 'Dans la penderie', ids: 'pull chemise chaussure basket ours perruque savon ampoule bougie ballon' },
    { id: 'garage', nom: 'Au garage', ids: 'pneu bouteille aerosol polystyrene cd telephone pile briquet canette' },
    { id: 'eteindre', nom: 'Pour éteindre', ids: 'glace neige sable extincteur couverture' },
  ];

  /* teintes de fumée et couleurs de flamme */
  const NOIR = [0.012, 0.011, 0.01], BLANC = [0.8, 0.81, 0.83], GRIS = [0.34, 0.32, 0.3], JAUNASSE = [0.56, 0.47, 0.22], BRUN = [0.2, 0.15, 0.1];
  const sel = (k, f) => { const s = window.FEU_SPECTRE && window.FEU_SPECTRE.SELS[k]; const c = s ? s.col : [0.2, 0.8, 0.4]; const a = 2 * (f == null ? 1 : f); return [c[0] * a, c[1] * a, c[2] * a]; };
  const BLEU = [0.12, 0.35, 2.6];

  /* ───────── les données : un objet = des chiffres, plus quelques lignes quand il a un caractère ─────────
     t taille (part de l'écran) · al secondes pour prendre · d durée du spectacle · mo montée
     f flamme : n points, g gaz, c chaleur, s suie, r rayon (part de la taille), v hauteur (-1 haut, 1 bas), et étincelles, sel
     s fumée : d débit, c teinte, chaud (température de la fumée tiède), vy
     img : no noirci, co consumé, fo fonte, br braise, go gonflement · reste : 'cendre' | 'carcasse' | 'rien' | 'flaque' | 'metal' */
  const O = {
    journal: { n: 'Boule de journal', t: 0.14, al: 0.35, d: 6, mo: 0.35, br: 0.35, co: 1, no: 1, reste: 'cendre', cr: 5, quand: 2.5,
      f: { n: 5, g: 2.2, c: 0.95, s: 0.6, r: 0.5, et: 5 }, s: { d: 0.8, c: GRIS }, chute: 2.6,
      note: 'Du papier froissé, c’est presque que de la surface : deux secondes de gloire. Les flocons qui montent dans le conduit, eux, redescendent volontiers sur le toit du voisin.',
      p(o, A) {
        if (o.tf > 0.4 && o.tf < 4.5 && A.cadence(o, 'floc', o.tf < 2.4 ? 0.09 : 0.3)) A.debris({ img: 'flocon', x: o.x + rnd(-0.6, 0.6) * o.hw, y: o.y - rnd(0, 0.6) * o.hh, vx: rnd(-50, 50), vy: -rnd(120, 300), w: rnd(0.018, 0.034) * A.U(), braise: 0.55, noirci: 0.8, vie: rnd(1.6, 3.4), vole: 1, va: rnd(-6, 6) });
        if (A.a(o, 0.15)) A.son('wouf', 0.5);
      } },
    carton: { n: 'Carton de déménagement', t: 0.21, al: 0.8, d: 11, mo: 1.3, no: 1, co: 1, br: 0.2, reste: 'cendre', cr: 4,
      f: { n: 6, g: 1.9, c: 0.9, s: 0.8, r: 0.4, v: -0.45, et: 8 }, s: { d: 1.2, c: GRIS },
      note: 'Carton ondulé : des feuilles de papier avec de l’air entre elles, soit exactement ce que veut un feu. Dans la vraie cheminée, ses grands lambeaux allumés grimpent jusqu’au toit.',
      p(o, A) { if (o.tf > 3 && o.tf < 8 && A.cadence(o, 'floc', 0.5)) A.debris({ img: 'flocon', x: o.x + rnd(-1, 1) * o.hw, y: o.y - o.hh * 0.6, vx: rnd(-40, 40), vy: -rnd(100, 220), w: rnd(0.025, 0.04) * A.U(), braise: 0.9, noirci: 0.7, vie: rnd(1.5, 3), vole: 1, va: rnd(-4, 4) }); } },
    livre: { n: 'Gros livre relié', t: 0.18, al: 2.2, d: 55, mo: 5, no: 0.8, co: 0.5, br: 0.25, reste: 'carcasse', cr: 0.8, quand: 14,
      f: { n: 4, g: 0.55, c: 0.72, s: 0.8, r: 0.28, v: -0.25, et: 2 }, s: { d: 1.4, c: GRIS },
      note: 'Un livre brûle très mal : les pages serrées n’ont pas d’air, seuls les bords charbonnent. On l’a tout de même beaucoup essayé dans l’histoire, ce qui n’est pas à sa gloire.',
      p(o, A) { if (o.tf > 1 && o.tf < 30 && A.cadence(o, 'page', 1.7)) { A.son('page'); A.debris({ img: 'page', x: o.x + rnd(-0.2, 0.5) * o.hw, y: o.y - o.hh * 0.6, vx: rnd(-60, 60), vy: -rnd(60, 170), w: 0.045 * A.U(), braise: 0.55, noirci: 0.35, vie: rnd(1.4, 2.6), vole: 0.8, va: rnd(-7, 7), bat: 1 }); } } },
    pommedepin: { n: 'Pomme de pin', t: 0.11, al: 0.9, d: 17, mo: 1.6, no: 0.95, br: 0.75, go: 0.7, co: 0.18, reste: 'carcasse', cr: 9, quand: 8,
      f: { n: 4, g: 1.4, c: 0.95, s: 1.2, r: 0.42, v: -0.35, et: 9 }, s: { d: 0.5, c: GRIS },
      note: 'La résine prend comme de l’essence et les écailles s’ouvrent à la chaleur, comme au soleil, en beaucoup plus pressé. L’allume-feu le plus ancien du monde.',
      p(o, A) {
        o.ech = 1 + 0.18 * lisse(1, 7, o.tf);
        if (o.tf > 1 && o.tf < 12 && A.cadence(o, 'pop', 0.55)) { const u = rnd(-1, 1), v = rnd(-1, 0.3); A.eclats(o, u, v, 9, 260, u, -0.6, 0.6); A.son('craque', rnd(0.5, 1)); A.souffle(o, u, v, { gaz: 2.6, chaleur: 1.15, r: o.S * 0.3, vx: u * 190, vy: -130, prise: 1.5, duree: 0.22 }); }
      } },
    fagot: { n: 'Fagot de brindilles', t: 0.22, al: 0.6, d: 15, mo: 1.4, no: 1, br: 0.7, co: 0.75, reste: 'cendre', cr: 14,
      f: { n: 7, g: 1.8, c: 1.0, s: 0.5, r: 0.34, et: 22 }, s: { d: 0.35, c: GRIS },
      note: 'Des dizaines de petites branches sèches : beaucoup de bois à la fois au contact de l’air. Superbe, bref, et c’est la raison pour laquelle on met la bûche après.',
      p(o, A) { if (o.tf > 0.5 && o.tf < 11 && A.cadence(o, 'pop', 0.35)) { A.eclats(o, rnd(-1, 1), 0, 18, 240, rnd(-0.5, 0.5), -1, 0.7); A.son('craque', rnd(0.3, 0.8)); } } },
    sapin: { n: 'Branche de sapin verte', t: 0.25, al: 0.3, d: 15, mo: 0.6, no: 1, br: 0.4, co: 0.9, reste: 'cendre', cr: 2, quand: 8,
      note: 'Tant qu’il reste de l’eau dans les aiguilles, tout part en vapeur blanche. Puis la température bondit et la résine flambe d’un coup. Les sapins de janvier font ça dans les salons.',
      p(o, A) {
        const fumer = lisse(0.2, 1.2, o.tf) * (1 - lisse(4.2, 5.2, o.tf));
        if (fumer > 0.02) { for (const u of [-0.7, -0.1, 0.5]) A.em(o, u, -0.3, { r: 0.55, fumee: 6 * fumer * o.vif, teinte: BLANC, vapeur: 0.5 * fumer, chaleur: 0.27, vy: -70, prise: 0.3 }); A.em(o, 0, 0.3, { r: 0.3, gaz: 0.25 * fumer, chaleur: 0.6 }); if (A.cadence(o, 'sif', 0.7)) A.son('chuinte', 0.5); }
        if (A.a(o, 4.5)) { A.son('wouf', 1); A.eclair(o, 0.6, 1.7, [1, 0.7, 0.35], 0.9); A.eclats(o, 0, 0, 120, 380, 0, -1, 0.9); A.souffle(o, 0, -0.2, { gaz: 6, chaleur: 1.25, suie: 1, r: o.hw * 0.75, gonfle: 9, duree: 0.45 }); }
        const e = lisse(4.4, 4.8, o.tf) * (1 - lisse(9, 15, o.tf)) * o.vif;
        if (e > 0.02) { for (const u of [-0.75, -0.25, 0.25, 0.75]) A.em(o, u, -0.15, { r: 0.45, gaz: 2.2 * e, chaleur: 1.1, suie: 0.7, etincelles: 26 * e, fumee: 0.4, teinte: GRIS }); if (A.cadence(o, 'cr', 0.07)) A.son('craque', rnd(0.2, 0.9)); }
      } },
    feuilles: { n: 'Feuilles mortes humides', t: 0.2, al: 0.7, d: 22, mo: 3, no: 0.9, br: 0.3, co: 0.8, reste: 'cendre', cr: 1, quand: 7,
      note: 'Feuilles mouillées : toute la chaleur passe à sécher, et le nuage blanc est un festival de goudrons. Brûler ses déchets verts au jardin est interdit, et ce nuage explique pourquoi.',
      p(o, A) {
        const e = o.env;
        for (const u of [-0.6, 0, 0.6]) A.em(o, u, -0.35, { r: 0.55, fumee: 7 * e, teinte: [0.76, 0.76, 0.72], vapeur: 0.45 * e, chaleur: 0.26, vy: -55, prise: 0.3 });
        const s = lisse(6, 14, o.tf) * e; A.em(o, rnd(-0.5, 0.5), 0.2, { r: 0.22, gaz: 0.25 + s * 0.6, chaleur: 0.65, etincelles: 3 });
        if (A.cadence(o, 'sif', 1.1)) A.son('chuinte', 0.35);
      } },
    boisflotte: { n: 'Bois flotté', t: 0.23, al: 1.2, d: 30, mo: 2.5, no: 0.9, br: 0.5, co: 0.35, reste: 'carcasse', cr: 4, quand: 8,
      f: { n: 6, g: 1.0, c: 0.82, s: 0.1, r: 0.34, v: -0.2, et: 4 }, s: { d: 0.5, c: GRIS },
      note: 'Flammes bleues et vertes : le sel de mer et le cuivre du bois trempé colorent le feu. Très joli, et très chargé en chlore : ce n’est pas un bois pour la cheminée, encore moins pour les grillades.',
      p(o, A) {
        const e = o.env;
        [['cu', -0.65], ['cu', 0.1], ['b', 0.65], ['k', -0.2], ['na', 0.4]].forEach(([k, u], i) => A.em(o, u + 0.1 * Math.sin(o.tf * 1.3 + i * 2), -0.25, { r: 0.33, sel: sel(k, (k === 'na' ? 0.25 : 1.3) * e * (0.6 + 0.4 * Math.sin(o.tf * 2.1 + i * 1.7))), chaleur: 0.62, gaz: 0.35 * e }));
      } },
    buche: { n: 'Bûche fendue', t: 0.21, al: 3, d: 70, mo: 9, no: 1, br: 0.8, co: 0.45, reste: 'carcasse', cr: 2.5, quand: 18,
      f: { n: 5, g: 1.1, c: 0.9, s: 0.7, r: 0.34, v: -0.35, et: 6 }, s: { d: 0.6, c: GRIS },
      note: 'Enfin un objet raisonnable. Du bois sec depuis deux ans, fendu, dans un feu : c’est tout ce que la cheminée demandait depuis le début.' },
    planche: { n: 'Vieille planche peinte', t: 0.22, al: 1.2, d: 20, mo: 2.5, no: 1, br: 0.45, co: 0.6, reste: 'carcasse', cr: 3, quand: 7,
      f: { n: 5, g: 1.2, c: 0.9, s: 0.8, r: 0.3, v: -0.4, et: 5 },
      note: 'La peinture cloque, les pigments colorent la flamme : cuivre en vert, et, dans les très vieilles peintures, du plomb qu’on respire. Les bois de démolition vont à la déchèterie.',
      p(o, A) {
        const e = o.env;
        for (const u of [-0.6, 0.1, 0.7]) A.em(o, u, -0.3, { r: 0.45, fumee: 3.2 * e, teinte: [0.42, 0.42, 0.44], sel: sel(u > 0.4 ? 'b' : 'cu', 0.7 * e * (u === 0.1 ? 0.3 : 1)), chaleur: 0.5 });
        o.gonfle = 0.12 * e * Math.max(0, Math.sin(o.tf * 7) * Math.sin(o.tf * 2.3));
        if (A.cadence(o, 'cl', 0.8)) A.son('floc', 0.3);
      } },
    chaise: { n: 'Chaise paillée', t: 0.32, al: 1, d: 30, mo: 3, no: 1, br: 0.5, co: 0.65, reste: 'carcasse', cr: 7, quand: 12,
      f: { n: 8, g: 1.6, c: 0.95, s: 1, r: 0.24, v: 0, et: 12, dy: 0.7 }, s: { d: 1.2, c: GRIS },
      note: 'La paille part la première, les barreaux ensuite, et le vernis fait des flammes grasses. Dans la vraie vie, une chaise qui boite se répare avec un peu de colle.',
      p(o, A) {
        if (o.tf > 0.5 && o.tf < 8) A.em(o, 0, 0.18, { r: 0.55, gaz: 1.8 * o.env, chaleur: 1, etincelles: 30, etire: 0.55 });
        if (A.a(o, 13)) { o.repos = (o.angle > 0 ? 1 : -1) * 0.75; o.va = o.repos * 1.5; A.son('effondre'); A.eclats(o, 0, 0.6, 150, 300, 0, -1, 0.8); }
      } },
    guitare: { n: 'Guitare', t: 0.31, al: 1, d: 26, mo: 3.5, no: 1, br: 0.4, co: 0.55, reste: 'carcasse', cr: 4, quand: 10, plat: 0.18,
      f: { n: 7, g: 1.3, c: 0.92, s: 1, r: 0.27, v: 0.05, et: 6 }, s: { d: 0.9, c: GRIS },
      note: 'Le vernis flambe, la table d’harmonie se fend, les cordes lâchent une à une : ping, ping, tong. Personne n’a jamais regretté une guitare autant que la veille du lendemain.',
      p(o, A) {
        const cordes = [[1.3, 'corde', 659], [2.4, 'corde', 494], [3.5, 'corde', 392], [5.2, 'corde', 294], [6.0, 'corde', 220], [8.2, 'tong', 82]];
        cordes.forEach(([t, s, f], i) => { if (A.a(o, t)) { A.son(s, f); A.eclats(o, 0.2 + i * 0.11, -0.2 - i * 0.1, s === 'tong' ? 90 : 34, 300, rnd(-1, 1), -0.7, 1, [1.6, 1.4, 0.9, 0.7]); o.va += rnd(-0.5, 0.5); o.vy -= 60 * (s === 'tong' ? 2.5 : 1); } });
      } },

    oeuf: { n: 'Œuf frais', t: 0.08, al: 0.5, d: 9, mo: 1, no: 0.7, br: 0.15, reste: 'rien', quand: 5.6,
      note: 'L’eau du blanc bout dans une coquille fermée jusqu’à ce que la coquille donne son avis. Aussi vrai au micro-ondes, où c’est vous qui nettoyez.',
      p(o, A) {
        if (o.tf < 5) { if (o.tf > 1.2) { const k = lisse(1.2, 5, o.tf); A.em(o, 0.5, -0.8, { r: 0.35, fumee: 3 * k, vapeur: 1.2 * k, teinte: BLANC, chaleur: 0.25, vx: 140, vy: -240, prise: 0.8 }); o.vx += rnd(-1, 1) * 40 * k; o.va += rnd(-1, 1) * 1.5 * k; } if (A.a(o, 1.6)) A.son('siffle', 3.4); }
        if (A.a(o, 5)) {
          A.son('paf', 1); A.son('gresil', 1); A.eclair(o, 0.2, 0.7, [1, 0.85, 0.5], 0.4);
          A.souffle(o, 0, 0, { r: o.S * 1.5, gonfle: 24, vapeur: 2, fumee: 5, teinte: BLANC, chaleur: 0.3, duree: 0.2 });
          A.eclats(o, 0, 0, 130, 420, 0, -0.5, 1, [1.6, 1.05, 0.15, 0.9]);
          for (let i = 0; i < 9; i++) A.debris({ img: 'coquille', x: o.x, y: o.y, vx: rnd(-420, 420), vy: -rnd(120, 520), w: rnd(0.014, 0.03) * A.U(), va: rnd(-14, 14), vie: 14 });
          for (let i = 0; i < 6; i++) A.debris({ img: 'jaune', x: o.x, y: o.y, vx: rnd(-280, 280), vy: -rnd(80, 380), w: rnd(0.012, 0.026) * A.U(), vie: rnd(3, 6), noirci: 0.1 });
          o.fini = true;
        }
      } },
    mais: { n: 'Épi de maïs sec', t: 0.17, al: 0.8, d: 24, mo: 2, no: 0.8, br: 0.4, co: 0.25, reste: 'carcasse', cr: 2, quand: 9,
      f: { n: 4, g: 0.75, c: 0.82, s: 0.7, r: 0.28, v: -0.2, et: 3 }, s: { d: 0.6, c: GRIS },
      note: 'Chaque grain enferme une goutte d’eau qui veut devenir vapeur : quand l’enveloppe cède, le grain se retourne comme un gant. Sans couvercle, le salon devient le saladier.',
      p(o, A) {
        const cad = o.tf < 6 ? 0.22 : 0.09;
        if (o.tf > 2.2 && o.tf < 14 && A.cadence(o, 'pop', cad)) {
          const u = rnd(-0.9, 0.9); A.son('popcorn'); A.eclats(o, u, -u * 0.6, 8, 140, 0, -1, 1);
          A.debris({ img: 'popcorn', x: o.x + u * o.hw * 0.7, y: o.y - u * o.hh * 0.6 - 4, vx: rnd(-380, 380), vy: -rnd(380, 820), w: rnd(0.026, 0.038) * A.U(), va: rnd(-12, 12), vie: 25, dehors: 1 });
        }
      } },
    guimauve: { n: 'Guimauve sur sa pique', t: 0.17, al: 0.9, d: 15, mo: 1.5, no: 1, br: 0.3, go: 0.9, reste: 'carcasse', quand: 9,
      note: 'Elle gonfle parce que ses bulles d’air se dilatent, brunit, puis le sucre s’enflamme d’abord en bleu. Le charbon qui reste se mange, paraît-il, par politesse.',
      p(o, A) {
        o.gonfle = 0.95 * lisse(0, 3.5, o.tf) - 0.7 * lisse(8, 13, o.tf);
        o.ech = 1 + 0.28 * lisse(0, 3.5, o.tf) - 0.3 * lisse(8, 13, o.tf);
        o.noirci = lisse(1, 9, o.tf);
        const bleu = lisse(2, 3, o.tf) * (1 - lisse(5.5, 7, o.tf)), jaune = lisse(5, 6.5, o.tf) * (1 - lisse(9.5, 14, o.tf));
        if (bleu > 0.02) for (const [u, v] of [[0.2, -0.75], [0.55, -0.6], [0.8, -0.3]]) A.em(o, u, v, { r: 0.28, sel: [BLEU[0] * bleu, BLEU[1] * bleu, BLEU[2] * bleu], gaz: 0.5 * bleu, chaleur: 0.5 });
        if (jaune > 0.02) { for (const [u, v] of [[0.2, -0.7], [0.55, -0.55], [0.8, -0.25]]) A.em(o, u, v, { r: 0.32, gaz: 1.3 * jaune, chaleur: 0.85, suie: 1.8 * jaune }); if (A.cadence(o, 'g', 0.4)) A.son('gresil', 0.4); }
        if (o.tf > 9) A.em(o, 0.45, -0.5, { r: 0.4, fumee: 2.5, teinte: GRIS, chaleur: 0.25, vy: -60, prise: 0.3 });
        if (o.tf > 6 && o.tf < 10 && A.cadence(o, 'goutte', 0.8)) A.goutte(o, 0.45, -0.3, [0.9, 0.55, 0.2]);
      } },
    chips: { n: 'Sachet de chips', t: 0.18, al: 0.5, d: 28, mo: 1.2, no: 1, br: 0.45, co: 0.45, fo: 0.55, reste: 'carcasse', cr: 7, quand: 9,
      f: { n: 6, g: 2.3, c: 1.0, s: 2.2, r: 0.38, v: -0.2, et: 10 }, s: { d: 1.1, c: BRUN },
      note: 'Des lamelles minces et beaucoup d’huile : un allume-feu vendu au rayon apéritif. Le sachet, lui, est du plastique métallisé, à mettre à la poubelle et non sur les braises.',
      p(o, A) { if (A.cadence(o, 'g', 0.45) && o.tf < 20) A.son('gresil', 0.7); if (o.tf < 3) A.em(o, 0, -0.6, { r: 0.4, fumee: 3, teinte: NOIR }); } },
    sucre: { n: 'Sucre en morceau', t: 0.09, al: 1, d: 18, mo: 2.2, br: 0.2, reste: 'flaque', quand: 7,
      note: 'Il fond, caramélise, noircit et monte en mousse de carbone pendant que la flamme jaunit. La casserole qui sent le brûlé depuis mardi passe par les mêmes étapes.',
      p(o, A) {
        const e = o.env; o.noirci = lisse(2.5, 8, o.tf); o.fonte = 0.75 * lisse(0.5, 5, o.tf) - 0.3 * lisse(6, 10, o.tf);
        o.teinte = [1, 1 - 0.5 * lisse(0.5, 3, o.tf), 1 - 0.85 * lisse(0.5, 3, o.tf)];
        o.gonfle = lisse(5, 11, o.tf); o.ech = 1 + 0.9 * lisse(5, 12, o.tf);
        for (const u of [-0.6, 0, 0.6]) A.em(o, u, -0.3, { r: 0.6, gaz: 1.1 * e, chaleur: 0.85, suie: 1.6, sel: sel('na', 0.25 * e), fumee: 1.2 * e, teinte: BRUN, etincelles: 2 });
        if (o.tf > 4 && o.tf < 13 && A.cadence(o, 'b', 0.3)) { A.son('floc', 0.4); A.debris({ img: 'mousse', x: o.x + rnd(-1.2, 1.2) * o.hw, y: o.y - rnd(0, 1) * o.hh, vx: rnd(-10, 10), vy: rnd(-25, -5), w: rnd(0.012, 0.032) * A.U(), vie: rnd(1.5, 4), fixe: 1, pousse: 0.6, braise: 0.25 }); }
      } },
    beurre: { n: 'Plaquette de beurre', t: 0.15, al: 0.4, d: 17, mo: 2, no: 0.6, fo: 0.95, reste: 'flaque', quand: 7,
      note: 'Il fond, grésille (l’eau qui s’en va), brunit (le lait qui cuit) puis flambe en jaune (le gras). Une noisette suffisait.',
      p(o, A) {
        const e = o.env; o.fonte = 0.95 * lisse(0.2, 7, o.tf); o.etale = 1 + 0.5 * lisse(1, 8, o.tf);
        o.teinte = [1, 1 - 0.35 * lisse(3, 9, o.tf), 1 - 0.6 * lisse(3, 9, o.tf)];
        if (o.tf < 8) { A.em(o, rnd(-0.8, 0.8), 0.2, { r: 0.35, vapeur: 0.8, fumee: 2, teinte: BLANC, chaleur: 0.28, vy: -50, prise: 0.3 }); if (A.cadence(o, 'g', 0.25)) { A.son('gresil', 0.9); A.eclats(o, rnd(-1, 1), 0.2, 7, 170, rnd(-1, 1), -1, 0.5, [1.6, 1.2, 0.3, 0.8]); } }
        const g = lisse(2.5, 6, o.tf) * e;
        for (const u of [-1.1, -0.55, 0, 0.55, 1.1]) A.em(o, u, 0.4, { r: 0.32, gaz: 1.25 * g, chaleur: 0.8 * Math.min(1, g * 3), suie: 2.2 * g, etincelles: g });
        if (o.tf > 1 && o.tf < 9 && A.cadence(o, 'gt', 0.6)) A.goutte(o, rnd(-1, 1), 0.8, [1, 0.75, 0.2]);
      } },
    huile: { n: 'Bouteille d’huile', t: 0.19, al: 0.6, d: 24, mo: 1, br: 0.1, reste: 'flaque', quand: 7,
      note: 'Une nappe d’huile qui fume. Et surtout : jamais d’eau dessus. Elle plonge, bout d’un coup et projette l’huile en boule de feu. Un couvercle, et rien d’autre.',
      p(o, A) {
        if (o.tf < 2.6) { o.fonte = 0.35 * lisse(0.6, 2.6, o.tf); o.gonfle = 0.6 * lisse(0.6, 2.6, o.tf); o.va += rnd(-1, 1) * o.tf * 0.4; if (A.a(o, 1.4)) A.son('siffle', 1.2); return; }
        if (A.a(o, 2.6)) {
          A.son('wouf', 1.6); A.son('paf', 0.7); A.eclair(o, 1.3, 2.2, [1, 0.66, 0.25], 1.2);
          A.souffle(o, 0, 0, { r: o.S * 1.6, gaz: 3, chaleur: 0.95, suie: 1.5, gonfle: 18, duree: 0.3 });
          A.eclats(o, 0, 0, 200, 420, 0, -0.6, 1, [1.6, 1.0, 0.2, 0.8]);
          for (let i = 0; i < 10; i++) A.goutte(o, rnd(-1, 1), rnd(-1, 0.5), [1, 0.7, 0.15], rnd(-300, 300), -rnd(100, 420));
          o.image = 'flaque'; o.nappe = 1; o.fonte = 0; o.gonfle = 0; o.angle = o.repos = 0; o.va = 0;
        }
        o.nw = lisse(2.6, 4.5, o.tf); o.w = o.w0 * (1 + 3.4 * o.nw); o.h = o.h0 * 0.22; o.hw = o.w / 2; o.hh = o.h / 2;
        const e = lisse(2.6, 3.6, o.tf) * (1 - lisse(17, 24, o.tf)) * o.vif;
        for (let i = 0; i < 8; i++) { const u = -0.92 + i * 0.263; A.em(o, u, -0.5, { r: 0.55 * o.w0 / o.S / 1.4, gaz: 1.5 * e * (0.75 + 0.35 * Math.sin(o.tf * 3.1 + i * 2.2)), chaleur: 0.95 * Math.min(1, e * 3), suie: 2.6 * e, fumee: 2.4 * e, teinte: NOIR, etincelles: 3 * e }); }
        o.o.huile = e; A.panache(o, rnd(-0.7, 0.7), -1, e * 0.8);
        if (A.cadence(o, 'g', 0.3) && e > 0.3) A.son('gresil', 0.6);
      },
      eau(o, A) {
        if (!(o.o.huile > 0.15) || o.o.boum > o.t) return false;
        o.o.boum = o.t + 1.2; A.son('wouf', 2); A.son('boum', 0.8); A.eclair(o, 0.8, 2.6, [1, 0.55, 0.15], 1.2);
        const U = A.U();
        A.souffle(o, 0, 0, { r: 0.085 * U, gaz: 4.5, chaleur: 0.95, suie: 1.6, gonfle: 26, duree: 0.24 });
        A.bouffee({ x: o.x, y: o.y - 0.05 * U, r: 0.075 * U, gaz: 3.6, chaleur: 0.9, suie: 1.5, vy: -520, prise: 1.6, dy: -0.34 * U, duree: 1.0, fondu: 0.4, fumee: 2, teinte: NOIR });
        for (const k of [-1, 1]) A.bouffee({ x: o.x + k * o.hw * 0.5, y: o.y - 0.02 * U, r: 0.055 * U, gaz: 3.2, chaleur: 0.9, suie: 1.3, vx: k * 330, vy: -200, prise: 1.3, dx: k * 0.18 * U, dy: -0.12 * U, duree: 0.7 });
        A.eclats(o, 0, 0, 260, 650, 0, -1, 1, [1.6, 1.0, 0.25, 0.9], 1.4);
        A.panache(o, 0, -2, 1);
        A.decouvre('huile');
        return true;
      } },
    alcool: { n: 'Bouteille d’alcool fort', t: 0.19, al: 0.8, d: 11, mo: 0.6, br: 0.15, no: 0.25, reste: 'carcasse', quand: 4,
      note: 'Une flamme bleue presque invisible, donc traître : on la croit éteinte, elle ne l’est pas. D’où les accidents de crêpes flambées et de barbecues « ravivés ».',
      p(o, A) {
        if (A.a(o, 1.2)) { A.son('pop'); A.debris({ img: 'bouchon', x: o.x, y: o.y - o.hh, vx: rnd(120, 300) * (Math.random() < 0.5 ? -1 : 1), vy: -rnd(500, 800), w: 0.022 * A.U(), va: 15, vie: 12, dehors: 1 }); }
        const e = lisse(1.2, 1.8, o.tf) * (1 - lisse(7.5, 10, o.tf)) * o.vif;
        if (e < 0.02) return;
        const B = [BLEU[0] * e, BLEU[1] * e, BLEU[2] * e];
        A.em(o, 0, -1.05, { r: 0.45, sel: B, gaz: 1.6 * e, chaleur: 0.55, vy: -220, prise: 0.6 });
        const l = lisse(2, 3.5, o.tf);
        for (let i = -3; i <= 3; i++) A.em(o, i * 0.9, 0.75, { r: 0.34, sel: B, gaz: 0.75 * e * l * (0.7 + 0.4 * Math.sin(o.tf * 6 + i * 2)), chaleur: 0.48 * Math.min(1, e * l * 3) });
        if (A.a(o, 1.3)) A.son('wouf', 0.4);
      } },
    orange: { n: 'Orange', t: 0.1, al: 1, d: 24, mo: 3, no: 1, br: 0.3, co: 0.2, reste: 'carcasse', quand: 9,
      f: { n: 3, g: 0.45, c: 0.7, s: 1, r: 0.35, v: -0.5, et: 1 }, s: { d: 1.6, c: [0.6, 0.6, 0.58] },
      note: 'Le zeste est plein de petites poches d’huile qui giclent et s’enflamment : des jets d’étincelles au parfum d’orange. Essayé avec une bougie, au dessert, par des générations d’enfants qui n’auraient pas dû.',
      p(o, A) {
        if (o.tf > 0.8 && o.tf < 15 && A.cadence(o, 'jet', 0.32)) {
          const a = rnd(-Math.PI, 0), dx = Math.cos(a), dy = Math.sin(a);
          A.eclats(o, dx * 0.85, dy * 0.85, 40, 340, dx, dy, 0.18, [1.7, 1.1, 0.25, 0.85]); A.son('pschit', 0.14);
          A.souffle(o, dx * 1.2, dy * 1.2, { r: o.S * 0.28, gaz: 2.4, chaleur: 1.1, suie: 1.5, vx: dx * 320, vy: dy * 320, prise: 2, duree: 0.2 });
        }
      } },
    pain: { n: 'Baguette de la veille', t: 0.24, al: 1.5, d: 34, mo: 6, br: 0.2, co: 0.2, reste: 'carcasse', cr: 1.5, quand: 12,
      f: { n: 4, g: 0.45, c: 0.72, s: 0.9, r: 0.24, v: -0.1, et: 2 }, s: { d: 1.5, c: GRIS },
      note: 'La croûte dore, brunit, noircit : la même chimie qu’au four, poussée trop loin. Du pain perdu au sens strict.',
      p(o, A) { o.noirci = lisse(1, 16, o.tf); o.teinte = [1, 1 - 0.3 * lisse(0, 5, o.tf), 1 - 0.55 * lisse(0, 5, o.tf)]; } },
    saucisses: { n: 'Chapelet de saucisses', t: 0.2, al: 0.8, d: 30, mo: 3, br: 0.15, co: 0.25, reste: 'carcasse', quand: 9,
      note: 'La peau éclate, la graisse tombe sur la braise et fait ces hautes flammèches qui carbonisent le dehors sans cuire le dedans. Le drame de tous les barbecues de juillet.',
      p(o, A) {
        o.noirci = 0.95 * lisse(2, 18, o.tf); o.teinte = [1, 1 - 0.25 * lisse(0, 5, o.tf), 1 - 0.4 * lisse(0, 5, o.tf)];
        if (A.cadence(o, 'g', 0.3) && o.tf < 22) A.son('gresil', 0.8);
        if (o.tf > 0.8 && o.tf < 22 && A.cadence(o, 'gt', 0.22)) A.goutte(o, rnd(-0.8, 0.8), 0.4, [1, 0.72, 0.3], rnd(-60, 60), -rnd(0, 120));
        if (o.tf > 1.5 && o.tf < 24 && A.cadence(o, 'fl', 0.75)) { const u = rnd(-0.8, 0.8); A.son('wouf', 0.25); A.bouffee({ x: o.x + u * o.hw, y: o.y + o.hh * 0.4, r: o.S * 0.33, gaz: 3, chaleur: 1.05, suie: 2, vy: -240, prise: 0.9, duree: 0.55, fumee: 1, teinte: GRIS }); }
        A.em(o, 0, 0.3, { r: 0.55, gaz: 0.5 * o.env, chaleur: 0.7, suie: 1.5, fumee: 1.5 * o.env, teinte: GRIS });
      } },
    noix: { n: 'Poignée de noix', t: 0.14, al: 1.2, d: 28, mo: 2, no: 1, br: 0.45, co: 0.15, reste: 'carcasse', cr: 2, quand: 10,
      note: 'Pleines d’huile, les noix brûlent comme de petites lampes, une par une. On s’en est d’ailleurs servi pour s’éclairer.',
      p(o, A) {
        [[-0.65, -0.1], [-0.1, -0.7], [0.5, -0.3], [0.1, 0.15], [0.75, 0.3]].forEach(([u, v], i) => {
          const e = lisse(i * 1.3, i * 1.3 + 1, o.tf) * (1 - lisse(20 + i, 27 + i * 0.3, o.tf)) * o.vif;
          if (A.a(o, i * 1.3 + 0.2)) { A.son('craque', 0.8); A.eclats(o, u, v, 20, 200, 0, -1, 0.8); }
          if (e > 0.02) A.em(o, u, v, { r: 0.24, gaz: 1.25 * e, chaleur: 0.95, suie: 1.7, vy: -130, prise: 0.45, etincelles: 1.5 });
        });
      } },
    farine: { n: 'Sac de farine', t: 0.17, al: 0.3, d: 9, mo: 1, no: 0.9, co: 0.5, br: 0.2, reste: 'carcasse', quand: 3.5,
      note: 'La farine en tas brûle à peine ; en nuage, chaque grain a tout l’air qu’il veut et la flamme court d’un coup. Les silos à grain prennent cela très au sérieux.',
      p(o, A) {
        const U = A.U();
        if (A.a(o, 0.6)) { A.son('pouf', 1); A.son('craque', 1); }
        if (o.tf > 0.6 && o.tf < 1.9) { o.va += rnd(-1, 1); for (let i = -2; i <= 2; i++) A.em(o, i * 0.8, -1.2, { r: 0.75, fumee: 8, teinte: [0.92, 0.87, 0.76], vx: i * 210, vy: -260, prise: 0.9, chaleur: 0.1 }); if (A.cadence(o, 'p', 0.03)) A.debris({ img: 'poudre', x: o.x, y: o.y - o.hh, vx: rnd(-260, 260), vy: -rnd(60, 420), w: rnd(0.008, 0.018) * U, vie: rnd(0.6, 1.3), vole: 0.5 }); }
        if (A.a(o, 1.9)) {
          A.son('boum', 0.6); A.son('wouf', 1.8); A.eclair(o, 1, 2.6, [1, 0.72, 0.3], 1.1);
          for (const [dx, dy, r] of [[0, -0.1, 0.12], [-0.13, -0.07, 0.09], [0.13, -0.07, 0.09], [0, -0.23, 0.1]]) A.bouffee({ x: o.x + dx * U, y: o.y + dy * U, r: r * 0.7 * U, gaz: 3, chaleur: 1.0, suie: 1.2, gonfle: 14, duree: 0.34, fondu: 0.6, sel: sel('na', 0.3) });
          A.eclats(o, 0, -1, 350, 480, 0, -0.5, 1, [1.6, 1.15, 0.5, 0.8]);
        }
        const e = lisse(2.2, 3, o.tf) * (1 - lisse(5, 9, o.tf)) * o.vif; if (e > 0.02) A.em(o, 0, -0.5, { r: 0.55, gaz: 0.8 * e, chaleur: 0.75, suie: 1, fumee: 1.5 * e, teinte: GRIS });
      } },

    pull: { n: 'Pull en laine', t: 0.23, al: 1.6, d: 17, mo: 3, no: 1, co: 0.45, br: 0.2, fo: 0.35, reste: 'carcasse', quand: 9,
      note: 'La laine charbonne, pue la corne brûlée et s’éteint presque toute seule : c’est pour cela qu’on en fait des couvertures. Votre tante y avait tout de même passé l’hiver.',
      p(o, A) {
        const e = o.env, f = 1 - lisse(7, 11, o.tf);
        for (const u of [-0.6, 0, 0.6]) A.em(o, u, -0.2, { r: 0.5, fumee: 4.5 * e, teinte: [0.4, 0.37, 0.3], chaleur: 0.3, vy: -55, prise: 0.3 });
        if (f > 0.02) A.em(o, Math.sin(o.tf * 0.9) * 0.6, 0, { r: 0.25, gaz: 0.55 * e * f, chaleur: 0.7, suie: 0.8, etincelles: 2 });
        if (A.a(o, 11)) { o.eteint = 0; A.son('chuinte', 0.6); }
      } },
    chemise: { n: 'Chemise synthétique', t: 0.24, al: 0.6, d: 18, mo: 1.5, no: 0.9, fo: 0.9, br: 0.2, co: 0.4, reste: 'carcasse', quand: 7,
      note: 'Elle ne brûle pas comme du tissu : elle fond, coule et flambe en gouttes noires. Sur la peau, ça colle. Près d’un feu, on porte de la laine ou du coton.',
      f: { n: 5, g: 1.3, c: 0.9, s: 3, r: 0.3, v: 0.1, et: 3 }, s: { d: 3.2, c: NOIR },
      p(o, A) { A.panache(o, 0, -0.7, o.env * 0.65); o.etale = 1 + 0.25 * lisse(2, 9, o.tf); if (o.tf > 1 && o.tf < 13 && A.cadence(o, 'gt', 0.2)) { A.goutte(o, rnd(-0.9, 0.9), rnd(0.2, 0.8), [1, 0.5, 0.12]); A.son('floc', 0.25); } } },
    chaussure: { n: 'Chaussure de cuir', t: 0.17, al: 2, d: 35, mo: 6, no: 1, br: 0.25, co: 0.2, reste: 'carcasse', quand: 11,
      f: { n: 3, g: 0.55, c: 0.72, s: 1.2, r: 0.28, v: -0.3, et: 1 },
      note: 'Le cuir se recroqueville et dégage une fumée jaunâtre que tout le monde reconnaît et que personne ne pardonne. Surtout les tanins au chrome.',
      p(o, A) {
        const e = o.env; o.etale = 1 - 0.22 * lisse(3, 16, o.tf); o.gonfle = 0.45 * lisse(2, 14, o.tf); o.repos = -0.3 * lisse(3, 14, o.tf);
        for (const u of [-0.6, 0.1, 0.7]) A.em(o, u, -0.5, { r: 0.55, fumee: 5.2 * e, teinte: JAUNASSE, chaleur: 0.3, vy: -65, prise: 0.3 });
        if (A.cadence(o, 'c', 1.3)) A.son('gresil', 0.3);
      } },
    basket: { n: 'Basket', t: 0.17, al: 1, d: 26, mo: 3, no: 1, br: 0.2, fo: 0.6, co: 0.35, reste: 'carcasse', quand: 9,
      f: { n: 5, g: 1.1, c: 0.85, s: 2.8, r: 0.3, v: 0, et: 3 }, s: { d: 4, c: [0.04, 0.035, 0.03] },
      note: 'Toile, colle, mousse et caoutchouc : quatre fumées pour le prix d’une. La semelle brûle comme un petit pneu, ce qu’elle est.',
      p(o, A) { A.panache(o, 0, -0.7, o.env * 0.7); if (o.tf > 2 && o.tf < 18 && A.cadence(o, 'gt', 0.7)) A.goutte(o, rnd(-0.8, 0.8), 0.7, [1, 0.55, 0.15]); } },
    ours: { n: 'Ours en peluche', t: 0.21, al: 0.6, d: 10, mo: 0.8, no: 1, br: 0.45, co: 0.55, fo: 0.3, reste: 'carcasse', cr: 3, quand: 4,
      f: { n: 6, g: 2.2, c: 0.98, s: 1.8, r: 0.36, v: -0.1, et: 8 }, s: { d: 3.2, c: [0.06, 0.05, 0.045] },
      note: 'Peluche et rembourrage synthétiques : quelques secondes. C’est le temps qu’il faut aussi à un fauteuil pour remplir un salon de fumée. L’ours ne vous en veut pas. Pas trop.',
      p(o, A) { A.panache(o, 0, -0.7, o.env * 0.6); } },
    perruque: { n: 'Perruque rose', t: 0.17, al: 0.2, d: 5, mo: 0.2, no: 1, co: 1, br: 0.5, fo: 0.5, reste: 'cendre', cr: 16, quand: 2,
      note: 'Des milliers de cheveux de plastique avec de l’air partout : une torche instantanée. Les déguisements et les bougies d’anniversaire ne doivent pas faire connaissance.',
      p(o, A) {
        if (A.a(o, 0.05)) { A.son('wouf', 1.3); A.eclair(o, 0.7, 2, [1, 0.6, 0.55], 0.9); A.souffle(o, 0, -0.3, { r: o.hw, gaz: 4, chaleur: 1.25, gonfle: 7, duree: 0.3 }); }
        const e = lisse(0, 0.25, o.tf) * (1 - lisse(2.2, 4.8, o.tf)) * o.vif;
        if (e < 0.02) return;
        for (const [u, v] of [[-0.7, 0.2], [-0.4, -0.5], [0, -0.8], [0.4, -0.5], [0.7, 0.2], [0, 0]]) A.em(o, u, v, { r: 0.34, gaz: 3 * e, chaleur: 1.1, suie: 1.4, sel: sel('li', 0.28 * e), etincelles: 34 * e, fumee: 1.5 * e, teinte: NOIR, vy: -260, prise: 0.5 });
        if (A.cadence(o, 'cr', 0.05)) A.son('craque', rnd(0.2, 0.6));
      } },
    savon: { n: 'Savonnette', t: 0.11, al: 0.8, d: 20, mo: 3, no: 0.7, fo: 0.85, br: 0.1, reste: 'flaque', quand: 7,
      note: 'Elle fond, l’eau qu’elle contient bout, et la voilà qui mousse. Un savon est fait de graisses : une fois sec, il finit par brûler, sans le moindre parfum de rose.',
      p(o, A) {
        const e = o.env; o.fonte = 0.85 * lisse(1, 9, o.tf); o.etale = 1 + 0.3 * lisse(2, 9, o.tf);
        if (o.tf > 0.6 && o.tf < 14 && A.cadence(o, 'b', 0.05)) { A.debris({ img: 'bulle', x: o.x + rnd(-1.1, 1.1) * o.hw, y: o.y - rnd(-0.5, 0.9) * o.hh, vx: rnd(-14, 14), vy: rnd(-30, -4), w: rnd(0.012, 0.04) * A.U(), vie: rnd(0.8, 3.2), fixe: 1, pousse: 0.45, creve: 1 }); if (Math.random() < 0.3) A.son('bulle'); }
        A.em(o, rnd(-0.6, 0.6), -0.4, { r: 0.7, vapeur: 0.6 * e, fumee: 2.5 * e, teinte: BLANC, chaleur: 0.27, vy: -55, prise: 0.3 });
        const f = lisse(6, 10, o.tf) * e; if (f > 0.02) for (const u of [-0.6, 0.6]) A.em(o, u, 0.4, { r: 0.4, gaz: 0.8 * f, chaleur: 0.75, suie: 1.4 });
      } },
    ampoule: { n: 'Ampoule', t: 0.12, al: 1.5, d: 8, mo: 1, br: 0.2, no: 0.7, reste: 'carcasse', quand: 4,
      note: 'Le verre chauffe d’un côté, résiste, puis cède ; le vide du dedans aspire les morceaux. Une ampoule morte va au bac de collecte, avec ses petites sœurs.',
      p(o, A) {
        if (o.tf > 1 && o.tf < 3) { o.noirci = 0.6 * lisse(1, 3, o.tf); if (A.cadence(o, 't', 0.5)) A.son('tic'); }
        if (A.a(o, 3)) {
          A.son('implose'); A.son('verre'); A.eclair(o, 1.4, 1.6, [0.85, 0.92, 1], 0.5);
          A.souffle(o, 0.2, 0, { r: o.S * 2, gonfle: -22, duree: 0.14 }); A.eclats(o, 0, 0, 90, 380, 0, -0.3, 1, [1.1, 1.3, 1.7, 0.95]);
          for (let i = 0; i < 16; i++) A.debris({ img: 'verre', x: o.x + rnd(-1, 1) * o.hw * 0.6, y: o.y + rnd(-1, 1) * o.hh * 0.6, vx: rnd(-330, 330), vy: -rnd(40, 460), w: rnd(0.012, 0.034) * A.U(), va: rnd(-16, 16), vie: rnd(7, 14) });
          o.uvc = [0, 0.45, 0.45, 1]; o.w = o.w0 * 0.45; o.h = o.h0 * 0.55; o.hw = o.w / 2; o.hh = o.h / 2;
        }
      } },
    bougie: { n: 'Grosse bougie', t: 0.15, al: 0.4, d: 45, mo: 1.5, br: 0.05, no: 0.25, fo: 0.9, reste: 'flaque', quand: 9,
      note: 'La flamme ne brûle pas la mèche mais la cire qui y monte. Ici toute la bougie fond à la fois : longtemps une belle flamme jaune, et un sol ciré pour les fêtes.',
      p(o, A) {
        const e = o.env; o.fonte = 0.92 * lisse(3, 36, o.tf); o.etale = 1 + 0.5 * lisse(4, 36, o.tf);
        const v = -1.05 + 1.7 * o.fonte;
        A.em(o, 0, v, { r: 0.42, gaz: 2.3 * e, chaleur: 0.95, suie: 2.4, vy: -260, prise: 0.7 });
        A.em(o, 0, v - 0.35, { r: 0.24, gaz: 0.9 * e, chaleur: 0.95, suie: 2.4, vy: -300, prise: 0.7 });
        const f = lisse(8, 18, o.tf) * e; if (f > 0.02) for (const u of [-0.9, 0.9]) A.em(o, u, 0.7, { r: 0.35, gaz: 0.9 * f, chaleur: 0.85, suie: 2, fumee: f, teinte: NOIR });
        if (o.tf > 3 && o.tf < 30 && A.cadence(o, 'gt', 0.9)) A.goutte(o, rnd(-0.9, 0.9), v + 0.3, [1, 0.85, 0.55]);
      } },
    ballon: { n: 'Ballon de baudruche', t: 0.18, al: 0.15, d: 3, mo: 0.3, br: 0.1, reste: 'rien', quand: 0.9,
      note: 'Le caoutchouc tendu ramollit là où on le chauffe, et l’air fait le reste. Paf. C’est le seul objet de ce tiroir qui ne demandait rien à personne.',
      p(o, A) {
        o.ech = 1 + 0.22 * lisse(0, 0.75, o.tf); o.noirci = 0.4 * lisse(0.4, 0.8, o.tf);
        if (o.tf < 0.8) o.va += rnd(-2, 2);
        if (A.a(o, 0.8)) {
          A.son('paf', 1.5); A.eclair(o, 0.35, 1, [1, 0.6, 0.45], 0.4);
          A.souffle(o, 0, 0, { r: o.S * 1.2, gonfle: 30, duree: 0.16 }); A.eclats(o, 0, 0, 80, 350, 0, -0.3, 1);
          for (let i = 0; i < 9; i++) A.debris({ img: 'caout', x: o.x + rnd(-1, 1) * o.hw, y: o.y + rnd(-1, 1) * o.hh, vx: rnd(-450, 450), vy: -rnd(100, 500), w: rnd(0.02, 0.045) * A.U(), va: rnd(-12, 12), vie: rnd(3, 9), noirci: rnd(0, 0.5), braise: 0.15 });
          o.fini = true;
        }
      } },

    pneu: { n: 'Pneu', t: 0.24, al: 3.2, d: 75, mo: 7, no: 0.85, br: 0.12, co: 0.12, reste: 'carcasse', quand: 9, tenace: 1, plat: 0.1,
      note: 'Long à prendre, ensuite il n’y a plus qu’à attendre : l’eau glisse dessus. Dans la vraie vie, ce pneu fume quatre heures, le voisin porte plainte et la nappe phréatique avec lui.',
      p(o, A) {
        const e = o.env, ch = lisse(0, 2.5, o.tf);
        for (let i = 0; i < 7; i++) { const a = -Math.PI * 0.95 + i * 0.41; A.em(o, Math.cos(a) * 0.72 - 0.05, Math.sin(a) * 0.72, { r: 0.34, fumee: (2 + 8 * ch) * (i % 2 ? 1 : 0.75), teinte: NOIR, gaz: 0.7 * e, chaleur: e > 0.05 ? 0.56 : 0.28, suie: 2.2 * e, etincelles: 2 * e, vy: -90, prise: 0.3 }); }
        if (e > 0.2) A.em(o, 0.1, 0.1, { r: 0.4, gaz: 0.8 * e, chaleur: 0.62, suie: 2.5, fumee: 6, teinte: NOIR });
        A.panache(o, -0.2, -0.8, ch); if (o.tf > 4) A.panache(o, 0.4, -1, ch);
        if (e > 0.3 && o.tf > 3 && A.cadence(o, 'gt', 0.55)) A.goutte(o, rnd(-0.7, 0.7), 0.7, [1, 0.45, 0.1]);
        if (A.cadence(o, 'g', 0.6)) A.son('gresil', 0.4);
        if (A.a(o, 2.5)) A.son('wouf', 0.9);
      } },
    bouteille: { n: 'Bouteille en plastique', t: 0.19, al: 0.4, d: 16, mo: 2, no: 0.6, fo: 1, br: 0.1, co: 0.3, reste: 'carcasse', quand: 6,
      note: 'Elle se ratatine comme pour s’excuser, puis coule et brûle en gouttes. La même, dans le bac jaune, devient un pull polaire : ce qui brûle très bien aussi, mais plus tard.',
      p(o, A) {
        const e = o.env; o.fonte = lisse(0.2, 5, o.tf); o.etale = 1 + 0.9 * lisse(1, 6, o.tf); o.gonfle = 0.35 * Math.sin(o.tf * 9) * (1 - lisse(1, 3, o.tf));
        if (A.cadence(o, 'c', 0.25) && o.tf < 3) A.son('craque', 0.35);
        const f = lisse(2, 4, o.tf) * e;
        for (const u of [-0.7, 0, 0.7]) A.em(o, u, 0.6, { r: 0.33, gaz: 0.95 * f, chaleur: 0.8 * Math.min(1, f * 3), suie: 2, fumee: 2.2 * f, teinte: [0.08, 0.075, 0.07] });
        if (o.tf > 1.5 && o.tf < 10 && A.cadence(o, 'gt', 0.28)) A.goutte(o, rnd(-0.6, 0.6), 0.8, [1, 0.6, 0.2]);
      } },
    aerosol: { n: 'Bombe aérosol', t: 0.18, al: 0.5, d: 18, mo: 1, no: 0.95, br: 0.2, reste: 'carcasse', quand: 6,
      note: 'Le gaz enfermé chauffe, la pression monte, le métal cède : éclair, jet de flammes et boîte qui part à l’horizontale. « Ne pas jeter au feu » est écrit dessus, en tout petit, depuis toujours.',
      p(o, A) {
        const U = A.U();
        if (o.tf < 5.4) {
          o.noirci = 0.45 * lisse(1, 5.4, o.tf); o.braise = 0.35 * lisse(3, 5.4, o.tf);
          if (A.a(o, 2.2)) A.son('siffle', 3.2);
          const k = lisse(2.2, 3, o.tf);
          if (k > 0.02) { const haut = A.point(o, 0, -1.05), ax = Math.sin(o.angle), ay = -Math.cos(o.angle), q = k * (0.7 + 0.5 * lisse(4, 5.4, o.tf));
            A.emp({ x: haut[0] + ax * 0.012 * U, y: haut[1] + ay * 0.012 * U, r: 0.022 * U, gaz: 4 * q, chaleur: 1.05, vx: ax * 900 + rnd(-60, 60), vy: ay * 900 + rnd(-60, 60), prise: 2.5, fumee: 2.5 * q, teinte: BLANC });
            A.emp({ x: haut[0] + ax * 0.075 * U, y: haut[1] + ay * 0.075 * U, r: 0.03 * U, gaz: 3 * q, chaleur: 0.95, suie: 1, vx: ax * 600, vy: ay * 600, prise: 1.6 });
            A.nuee(o, 'jet', haut[0], haut[1], ax * 420, ay * 420, 0.03 * U, 0.55);
            o.va += rnd(-1, 1) * q * 3; o.gonfle = 0.25 * lisse(3.5, 5.4, o.tf); o.ech = 1 + 0.05 * Math.sin(o.tf * 40) * q; }
        }
        if (A.a(o, 5.4)) {
          const dir = o.x > A.vue().W / 2 ? -1 : 1;
          A.son('boum', 1.4); A.son('wouf', 1.2); A.explose(o, 1.25);
          A.bouffee({ x: o.x, y: o.y, r: 0.035 * U, gaz: 5, chaleur: 1.1, suie: 2, vx: -dir * 800, vy: -430, prise: 2.6, dx: -dir * 0.22 * U, dy: -0.12 * U, duree: 1.0, fondu: 0.4 });
          o.ech = 1; o.gonfle = 0; o.braise = 0.15; o.noirci = 0.85; o.consume = 0.16; o.vx = dir * 560; o.vy = -620; o.va = dir * 17; o.libre = 1.0; o.repos = dir * Math.PI / 2 * 0.95;
        }
        if (o.tf > 5.4 && o.tf < 9) A.em(o, 0, -0.8, { r: 0.3, gaz: 0.8 * (1 - lisse(6, 9, o.tf)), chaleur: 0.7, fumee: 1, teinte: GRIS });
      } },
    polystyrene: { n: 'Bloc de polystyrène', t: 0.18, al: 0.25, d: 12, mo: 0.9, no: 0.55, fo: 1, co: 1, br: 0.1, reste: 'rien', quand: 4,
      f: { n: 4, g: 1.8, c: 0.92, s: 3.5, r: 0.34, v: 0, et: 1 }, s: { d: 6.5, c: NOIR }, chute: 1.6,
      note: 'Presque que de l’air : il disparaît en fondant, et ce qui manque est parti en suie, en longs filaments noirs qui retombent partout. L’emballage le plus rancunier qui soit.',
      p(o, A) { A.panache(o, 0, -0.6, o.env); if (o.tf > 0.5 && o.tf < 9 && A.cadence(o, 's', 0.11)) A.debris({ img: 'suie', x: o.x + rnd(-0.8, 0.8) * o.hw, y: o.y - o.hh * 0.6, vx: rnd(-90, 90), vy: -rnd(90, 320), w: rnd(0.012, 0.035) * A.U(), vie: rnd(2.5, 6), vole: 0.9, va: rnd(-3, 3) }); } },
    cd: { n: 'Vieux CD', t: 0.14, al: 0.8, d: 14, mo: 1.5, no: 0.75, br: 0.15, co: 0.35, reste: 'carcasse', quand: 5,
      note: 'Il se gondole, sa couche d’aluminium se craquelle en éclats irisés et le plastique flambe en fumant. Les tubes de l’été de votre adolescence ne méritaient pas tous cela.',
      p(o, A) {
        const e = o.env; o.gonfle = 0.55 * lisse(0.3, 3, o.tf) * (0.6 + 0.4 * Math.sin(o.tf * 6)); o.etale = 1 - 0.18 * lisse(1, 6, o.tf); o.fonte = 0.4 * lisse(3, 10, o.tf);
        const k = 0.5 + 0.5 * Math.sin(o.tf * 5); o.teinte = [1 + 0.35 * k, 1, 1 + 0.35 * (1 - k)];
        for (const u of [-0.6, 0.1, 0.7]) A.em(o, u, -0.3, { r: 0.36, sel: sel(u > 0.5 ? 'b' : 'cu', 1.4 * e), gaz: 0.9 * e, chaleur: 0.75, fumee: 1.8 * e, teinte: [0.05, 0.05, 0.06] });
        if (o.tf > 0.6 && o.tf < 10 && A.cadence(o, 'i', 0.18)) { const c = [[1.6, 0.3, 1.4], [0.3, 1.5, 1.7], [0.6, 1.7, 0.4], [1.7, 1.3, 0.3]][(Math.random() * 4) | 0]; A.eclats(o, rnd(-0.8, 0.8), rnd(-0.8, 0.8), 14, 260, rnd(-1, 1), rnd(-1, 0), 0.5, [c[0], c[1], c[2], 0.95]); if (Math.random() < 0.5) A.son('tic'); }
      } },
    telephone: { n: 'Vieux téléphone', t: 0.16, al: 0.6, d: 22, mo: 1.5, no: 0.9, br: 0.25, reste: 'carcasse', quand: 8,
      note: 'La batterie au lithium s’emballe : elle fabrique sa propre chaleur, fume comme une fusée et crache des flammes. Ni au feu, ni à la poubelle : dans un bac de collecte.',
      p(o, A) {
        const U = A.U();
        o.noirci = 0.75 * lisse(1, 8, o.tf); o.braise = 0.14 * lisse(2, 4, o.tf) * (1 - lisse(14, 22, o.tf));
        if (A.a(o, 2)) { A.son('verre'); A.eclats(o, 0.3, -0.6, 40, 260, 0, -1, 1, [1.2, 1.4, 1.7, 0.9]); o.va += rnd(-3, 3); }
        if (o.tf > 2.6 && o.tf < 5) { o.gonfle = 0.6 * lisse(2.6, 5, o.tf); A.em(o, 0.2, -0.9, { r: 0.3, fumee: 9, teinte: [0.88, 0.9, 0.93], vx: 240, vy: -900, prise: 2.2, chaleur: 0.2 }); if (A.a(o, 2.7)) A.son('siffle', 2); const h = A.point(o, 0.2, -0.9); A.nuee(o, 'fusee', h[0], h[1], 190, -330, 0.05 * U, 1.1); }
        if (A.a(o, 5)) { A.son('boum', 0.5); A.explose(o, 0.45); o.vy -= 420; o.va = 9; }
        if (o.tf > 5 && o.tf < 12) {
          const k = (o.tf - 5) / 7; o.gonfle = 0.6;
          if (A.cadence(o, 'jet', 0.75)) { const a = rnd(-Math.PI, 0), dx = Math.cos(a), dy = Math.sin(a); o.o.jet = [dx, dy, o.tf + 0.45]; A.son('pschit', 0.45); A.eclats(o, 0, 0, 90, 430, dx, dy, 0.3, [1.7, 1.2, 0.8, 0.9]); o.vx -= dx * 90; o.vy -= 120; }
          const j = o.o.jet;
          if (j && o.tf < j[2]) for (let i = 0; i < 3; i++) A.emp({ x: o.x + j[0] * 0.035 * U * (i + 0.4), y: o.y + j[1] * 0.035 * U * (i + 0.4), r: (0.018 + i * 0.008) * U, gaz: 5 * (1 - k), chaleur: 1.15, sel: sel('li', 0.45), vx: j[0] * 700, vy: j[1] * 700, prise: 2, fumee: i === 2 ? 4 : 0, teinte: BLANC });
        }
        if (o.tf > 6) { const e = o.env; A.em(o, 0, -0.3, { r: 0.55, gaz: 0.7 * e, chaleur: 0.75, suie: 1.5, fumee: 2.5 * e, teinte: GRIS }); }
      } },
    pile: { n: 'Grosse pile', t: 0.11, al: 0.8, d: 14, mo: 1, no: 0.85, br: 0.3, reste: 'carcasse', quand: 6,
      note: 'Elle chauffe, l’enveloppe saute, et ce qu’il y a dedans colore la flamme de métaux qu’on ne tient pas à respirer. Les piles usées ont leur boîte, au supermarché.',
      p(o, A) {
        o.braise = 0.5 * lisse(1, 3.5, o.tf) * (1 - lisse(9, 14, o.tf));
        if (A.a(o, 1)) A.son('siffle', 2.5);
        if (A.a(o, 3.6) || A.a(o, 7.4)) { A.son('paf', 1.2); A.son('pschit', 0.5); A.eclair(o, 0.5, 1.6, [1, 0.45, 0.6], 0.6); A.souffle(o, 0, -0.8, { r: o.S, gaz: 4, chaleur: 1.2, sel: sel('li', 1.2), gonfle: 18, duree: 0.2 }); A.eclats(o, 0, -0.8, 220, 480, rnd(-0.3, 0.3), -1, 0.7, [1.7, 1.2, 0.6, 0.85]); o.vy -= 500; o.va = rnd(-14, 14); }
        const e = lisse(3.6, 4, o.tf) * (1 - lisse(9, 14, o.tf)) * o.vif;
        if (e > 0.02) { A.em(o, 0, -0.9, { r: 0.55, sel: sel(o.tf < 7.4 ? 'li' : 'k', 1.5 * e), gaz: 1.4 * e, chaleur: 0.8, etincelles: 14 * e, vy: -200, prise: 0.7 }); A.em(o, 0, 0.3, { r: 0.6, sel: sel('cu', 0.6 * e), gaz: 0.5 * e, chaleur: 0.6, fumee: 1.6, teinte: [0.5, 0.45, 0.5] }); }
      } },
    briquet: { n: 'Briquet jetable', t: 0.11, al: 0.5, d: 6, mo: 0.5, no: 0.9, br: 0.15, reste: 'carcasse', quand: 2.4,
      note: 'Quelques grammes de gaz liquide dans du plastique : un petit boum sec et des éclats qui vont où ils veulent. Il aurait pu allumer ce feu mille fois, poliment.',
      p(o, A) {
        o.ech = 1 + 0.12 * lisse(0.8, 1.9, o.tf) * (o.tf < 2 ? 1 : 0); o.noirci = 0.7 * lisse(0.6, 2.2, o.tf);
        if (A.a(o, 0.9)) A.son('siffle', 1);
        if (A.a(o, 1.9)) { A.son('boum', 0.75); A.explose(o, 0.6); o.vx = rnd(-500, 500); o.vy = -rnd(500, 700); o.va = rnd(-20, 20); o.libre = 0.7; o.consume = 0.25; for (let i = 0; i < 6; i++) A.debris({ img: 'plast', x: o.x, y: o.y, vx: rnd(-500, 500), vy: -rnd(120, 520), w: rnd(0.012, 0.022) * A.U(), va: rnd(-18, 18), vie: rnd(4, 10), braise: 0.3 }); }
        if (o.tf > 1.9) { const e = 1 - lisse(3, 6, o.tf); A.em(o, 0, -0.5, { r: 0.55, gaz: 0.9 * e, chaleur: 0.7, suie: 2, fumee: 1.5 * e, teinte: NOIR }); }
      } },
    canette: { n: 'Canette en aluminium', t: 0.14, al: 1.2, d: 20, mo: 3, br: 0.2, reste: 'metal', quand: 9,
      note: 'L’aluminium ne flambe pas ici : il rougit à peine (il fond vers 660 °C), s’affaisse et coule en perles brillantes. Recyclé, il redevient canette avec vingt fois moins d’énergie qu’au premier tour.',
      p(o, A) {
        o.noirci = 0.45 * lisse(0, 3, o.tf) * (1 - lisse(7, 10, o.tf)); o.braise = 0.55 * lisse(3, 7, o.tf) * (1 - lisse(14, 20, o.tf));
        o.fonte = 0.96 * lisse(4, 13, o.tf); o.etale = 1 + 0.5 * lisse(6, 14, o.tf); o.gonfle = 0.2 * Math.sin(o.tf * 3) * (o.tf > 4 && o.tf < 9 ? 1 : 0);
        if (o.tf < 2.5) A.em(o, 0, -0.9, { r: 0.45, gaz: 0.7, chaleur: 0.8, suie: 1.5, fumee: 3, teinte: BRUN });
        if (o.tf > 5 && o.tf < 15 && A.cadence(o, 'gt', 0.3)) { A.debris({ img: 'perle', x: o.x + rnd(-0.8, 0.8) * o.hw, y: o.y + o.hh * 0.5, vx: rnd(-60, 60), vy: -rnd(0, 120), w: rnd(0.012, 0.024) * A.U(), vie: rnd(6, 14), braise: 0.35 }); A.son('tic'); }
      } },

    glace: { n: 'Bloc de glace', t: 0.15, froid: 1, d: 24, br: 0, reste: 'flaque', quand: 7,
      note: 'Il boit une chaleur folle pour fondre, puis davantage encore pour partir en vapeur : voilà pourquoi l’eau éteint. Pas sur une friteuse, pas sur une prise, mais sur des braises, très bien.',
      p(o, A) {
        const fond = lisse(0.5, 22, o.tf); o.fonte = 0.55 * fond; o.ech = 1 - 0.6 * fond; o.opacite = 0.93; o.devant = 0.55;
        const k = 1 - lisse(19, 24, o.tf), U = A.U();
        for (const u of [-0.7, 0, 0.7]) A.em(o, u, 0.3, { r: 0.55, froid: 5 * k, vapeur: 1.5 * k, fumee: 4.5 * k * (0.7 + 0.4 * Math.sin(o.tf * 3 + u * 5)), teinte: [0.86, 0.9, 0.95], chaleur: 0.22, vy: -150, prise: 0.45 });
        A.em(o, 0, -0.8, { r: 0.45, vapeur: 0.7 * k, fumee: 2 * k, teinte: BLANC, chaleur: 0.22, vy: -200, prise: 0.5 });
        A.zone(o.x, o.y, o.hw * 1.6 + 0.05 * U, 0.1 * U, 0.55 * k);
        if (A.cadence(o, 's', 0.45) && o.tf < 18) A.son('chuinte', 0.8);
        if (A.cadence(o, 'gt', 0.3) && o.tf < 20) A.debris({ img: 'eau', x: o.x + rnd(-1, 1) * o.hw, y: o.y + o.hh * 0.4, vx: rnd(-40, 40), vy: rnd(0, 80), w: rnd(0.008, 0.016) * U, vie: rnd(0.5, 1.2) });
      } },
    neige: { n: 'Neige carbonique', t: 0.16, froid: 1, d: 18, reste: 'rien', quand: 6,
      note: 'Du gaz carbonique gelé à −78 °C : il passe directement au gaz, plus lourd que l’air, qui s’étale et prive les flammes d’oxygène. Ne se manie pas à mains nues, ni dans une pièce fermée.',
      p(o, A) {
        const fond = lisse(1, 17, o.tf); o.ech = 1 - 0.75 * fond; o.devant = 0.7;
        const k = lisse(0, 0.5, o.tf) * (1 - lisse(13, 18, o.tf)), U = A.U(), r = lisse(0, 2.5, o.tf);
        for (let i = -3; i <= 3; i++) A.emp({ x: o.x + i * 0.065 * U * r, y: o.y + o.hh * 0.4, r: 0.042 * U, etire: 0.55, froid: 7 * k, fumee: (6.5 - Math.abs(i)) * k, teinte: [0.9, 0.93, 0.98], vx: i * 95, vy: 25, prise: 0.7 });
        if (k > 0.1) { const c = Math.random() < 0.5 ? -1 : 1; A.nuee(o, 'nappe', o.x + c * rnd(0, o.hw), o.y + o.hh * 0.6, c * rnd(60, 200), rnd(0, 18), 0.055 * U, 2.2); }
        A.zone(o.x, o.y + 0.03 * U, 0.25 * U * (0.4 + r), 0.1 * U, 0.8 * k);
        if (A.a(o, 0.1)) A.son('pschit', 2.5);
      } },
    sable: { n: 'Sac de sable', t: 0.19, froid: 1, d: 30, reste: 'carcasse', quand: 3,
      note: 'Pas de miracle : le sable coupe l’air et prend la chaleur, exactement à l’endroit où il tombe. À côté, ça continue. Le seau de sable reste l’ami des feux de camp.',
      p(o, A) {
        const U = A.U(); o.plat = 1;
        if (A.a(o, 0.05)) {
          A.son('pouf', 1.3); A.son('sable');
          for (let i = 0; i < 46; i++) A.debris({ img: 'sable', x: o.x + rnd(-1.3, 1.3) * o.hw, y: o.y + rnd(-1, 0.4) * o.hh, vx: rnd(-320, 320), vy: -rnd(20, 340), w: rnd(0.008, 0.022) * U, vie: rnd(1.5, 9) });
          A.souffle(o, 0, 0, { r: o.hw * 1.5, fumee: 6, teinte: [0.55, 0.45, 0.3], chaleur: 0.05, froid: 14, gonfle: 8, duree: 0.45 });
          o.sous = 'tas';
        }
        const k = 1 - lisse(18, 30, o.tf);
        for (const u of [-1.1, -0.4, 0.4, 1.1]) A.em(o, u, 0.2, { r: 0.55, froid: 12 * k, etire: 0.8 });
        A.zone(o.x, o.y, o.hw * 2, 0.13 * U, 2 * k);
      } },
    extincteur: { n: 'Extincteur', t: 0.23, froid: 1, d: 12, reste: 'carcasse', quand: 6,
      note: 'Il étouffe en projetant de la poudre : c’est fait pour ça, à la base des flammes, goupille retirée. Jeté entier dans le feu, c’est surtout un récipient sous pression.',
      p(o, A) {
        const U = A.U();
        if (o.tf > 0.5 && o.tf < 4.5) {
          const k = lisse(0.5, 0.8, o.tf), a = o.angle + Math.sin(o.tf * 5.5) * 0.9 - 1.9, h = A.point(o, -0.5, -0.8);
          for (let i = 0; i < 4; i++) A.emp({ x: h[0] + Math.cos(a) * 0.045 * U * i, y: h[1] + Math.sin(a) * 0.045 * U * i, r: (0.018 + i * 0.012) * U, fumee: 6 * k, teinte: [0.93, 0.92, 0.88], froid: 6 * k, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, prise: 1.5 });
          o.va += Math.cos(o.tf * 5.5) * 0.12; A.zone(o.x, o.y, 0.2 * U, 0.14 * U, 0.35);
          if (A.a(o, 0.55)) A.son('pschit', 3.8);
        }
        if (o.tf > 4.5 && o.tf < 6) { o.ech = 1 + 0.07 * lisse(4.5, 6, o.tf) + 0.02 * Math.sin(o.tf * 45); o.braise = 0.25 * lisse(4.5, 6, o.tf); if (A.a(o, 4.6)) A.son('siffle', 1.4); }
        if (A.a(o, 6)) {
          A.son('boum', 1.2); A.son('pouf', 2); A.eclair(o, 0.9, 2.4, [0.95, 0.96, 1], 0.9);
          for (let i = 0; i < 9; i++) { const g = i / 9 * TAU; A.bouffee({ x: o.x + Math.cos(g) * 0.05 * U, y: o.y + Math.sin(g) * 0.04 * U, r: 0.09 * U, fumee: 8, teinte: [0.94, 0.93, 0.9], froid: 14, gonfle: 12, vx: Math.cos(g) * 420, vy: Math.sin(g) * 320 - 80, prise: 1, dx: Math.cos(g) * 0.14 * U, dy: Math.sin(g) * 0.1 * U, duree: 1.3, fondu: 0.6 }); }
          A.eclats(o, 0, 0, 90, 420, 0, -0.4, 1, [1, 1, 1, 0.8]);
          o.vy = -520; o.vx = rnd(-200, 200); o.va = rnd(-9, 9); o.consume = 0.14; o.noirci = 0.4; o.ech = 1; o.braise = 0; A.toutEteindre(o, 0.7 * U);
        }
        if (o.tf > 6 && o.tf < 10) { A.zone(o.x, o.y, 0.55 * U, 0.3 * U, 1.2); A.em(o, 0, 0, { r: 1.2, fumee: 3 * (1 - lisse(7, 10, o.tf)), teinte: [0.9, 0.9, 0.88], froid: 5 }); }
      } },
    couverture: { n: 'Couverture de laine', t: 0.36, froid: 1, d: 40, reste: 'carcasse', quand: 5, dessinee: 1,
      note: 'Plus d’air, plus de flamme : la couverture étouffe. On la pose en la tenant devant soi et on la laisse dessus ; la soulever « pour voir » offre au feu sa deuxième chance.',
      p(o, A) {
        const U = A.U(), k = 1 - lisse(30, 40, o.tf);
        o.ech = 1; o.etale = 0.75 + 0.25 * lisse(0, 0.5, o.tf); o.devant = 0.88; o.plat = 1;
        if (A.a(o, 0.1)) { A.son('pouf', 1); A.souffle(o, 0, 0.6, { r: o.hw, gonfle: 14, froid: 14, duree: 0.25 }); }
        for (const u of [-0.8, -0.27, 0.27, 0.8]) A.em(o, u, 0.45, { r: 0.42, froid: 13 * k, fumee: 1.2, teinte: [0.55, 0.53, 0.5], etire: 0.8 });
        A.zone(o.x, o.y + o.hh * 0.3, o.hw * 1.15, o.hh + 0.09 * U, 1.6 * k);
        o.noirci = 0.7 * lisse(8, 36, o.tf);
        if (o.tf < 3) A.em(o, Math.sin(o.tf * 3), -0.9, { r: 0.2, fumee: 3, teinte: GRIS, chaleur: 0.2, vy: -60, prise: 0.3 });
      } },
  };
  for (const id in O) O[id].id = id;

  /* ───────── les petites choses dessinées : débris, flaques, cendres, couverture ───────── */
  function toile(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
  function patate(g, x, y, rx, ry, n, irr) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, k = i === n ? 1 : 1 - irr * Math.random(); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rx * (i % n ? k : 1), y + Math.sin(a) * ry * (i % n ? k : 1)); } g.closePath(); g.fill(); }
  function grains(g, w, h, n, cols, r) { g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < n; i++) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.beginPath(); g.arc(rnd(w), rnd(h), rnd(0.5, r), 0, TAU); g.fill(); } g.globalCompositeOperation = 'source-over'; }
  function boules(g, liste, c0, c1) { for (const [x, y, r] of liste) { const G = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); G.addColorStop(0, c0); G.addColorStop(1, c1); g.fillStyle = G; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } }
  function dessins() {
    return {
      popcorn: toile(64, 56, (g) => { boules(g, [[22, 30, 17], [42, 26, 18], [33, 18, 13], [34, 38, 14], [50, 38, 9], [13, 22, 8]], '#fffbe8', '#e3c98a'); g.fillStyle = '#c98a2a'; g.beginPath(); g.ellipse(31, 36, 6, 4, 0.5, 0, TAU); g.fill(); }),
      flocon: toile(64, 64, (g, w, h) => { g.fillStyle = '#3a342e'; patate(g, 32, 32, 30, 22, 14, 0.45); grains(g, w, h, 60, ['#77706a', '#15120f', '#b9b2a8'], 3); }),
      suie: toile(64, 64, (g) => { g.strokeStyle = '#0c0a09'; g.lineCap = 'round'; for (let k = 0; k < 4; k++) { g.lineWidth = rnd(1.5, 4); g.beginPath(); g.moveTo(rnd(8, 56), rnd(8, 56)); g.bezierCurveTo(rnd(64), rnd(64), rnd(64), rnd(64), rnd(8, 56), rnd(8, 56)); g.stroke(); } g.fillStyle = '#0c0a09'; patate(g, 32, 32, 9, 7, 8, 0.5); }),
      page: toile(64, 80, (g) => { g.fillStyle = '#e9ddc0'; patate(g, 32, 40, 30, 38, 10, 0.18); g.fillStyle = '#5a4c3a'; for (let y = 14; y < 68; y += 6) g.fillRect(12, y, rnd(26, 40), 2); }),
      coquille: toile(48, 40, (g) => { g.fillStyle = '#e8b98a'; g.beginPath(); g.moveTo(4, 26); g.quadraticCurveTo(20, -4, 44, 14); g.lineTo(33, 18); g.lineTo(36, 30); g.lineTo(22, 24); g.lineTo(16, 36); g.closePath(); g.fill(); g.strokeStyle = '#fff1dd'; g.lineWidth = 2; g.stroke(); }),
      jaune: toile(40, 40, (g) => boules(g, [[20, 20, 18]], '#ffe27a', '#c97f08')),
      verre: toile(40, 40, (g) => { g.fillStyle = 'rgba(205,232,240,.75)'; g.beginPath(); g.moveTo(3, 8); g.lineTo(37, 14); g.lineTo(16, 36); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }),
      caout: toile(56, 40, (g) => { g.fillStyle = '#c4161c'; patate(g, 28, 20, 27, 17, 9, 0.6); g.fillStyle = 'rgba(255,190,180,.6)'; patate(g, 22, 15, 8, 4, 8, 0.3); }),
      plast: toile(40, 40, (g) => { g.fillStyle = '#e8b50a'; patate(g, 20, 20, 18, 12, 5, 0.6); }),
      bouchon: toile(48, 40, (g) => { g.fillStyle = '#1b1b1d'; g.fillRect(6, 6, 36, 28); g.fillStyle = '#48484e'; for (let x = 9; x < 40; x += 6) g.fillRect(x, 8, 2, 24); }),
      mousse: toile(48, 48, (g, w, h) => { boules(g, [[24, 24, 22]], '#4a3522', '#0e0805'); grains(g, w, h, 30, ['#050302', '#6b4a28'], 4); }),
      bulle: toile(48, 48, (g) => { const G = g.createRadialGradient(24, 24, 8, 24, 24, 23); G.addColorStop(0, 'rgba(255,235,245,.12)'); G.addColorStop(0.8, 'rgba(255,205,230,.45)'); G.addColorStop(1, 'rgba(255,255,255,.9)'); g.fillStyle = G; g.beginPath(); g.arc(24, 24, 23, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 15, 6, 4, -0.7, 0, TAU); g.fill(); }),
      poudre: toile(32, 32, (g) => { const G = g.createRadialGradient(16, 16, 1, 16, 16, 15); G.addColorStop(0, 'rgba(250,242,222,.95)'); G.addColorStop(1, 'rgba(250,242,222,0)'); g.fillStyle = G; g.fillRect(0, 0, 32, 32); }),
      eau: toile(24, 36, (g) => { g.fillStyle = 'rgba(190,220,240,.85)'; g.beginPath(); g.moveTo(12, 1); g.quadraticCurveTo(26, 22, 12, 34); g.quadraticCurveTo(-2, 22, 12, 1); g.fill(); }),
      sable: toile(24, 24, (g, w, h) => { g.fillStyle = '#b89a66'; patate(g, 12, 12, 11, 9, 8, 0.4); grains(g, w, h, 20, ['#e2ca98', '#80683f'], 2.5); }),
      goutte: toile(32, 32, (g) => boules(g, [[16, 16, 14]], '#ffd58a', '#7a2a06')),
      perle: toile(32, 24, (g) => boules(g, [[16, 12, 11]], '#ffffff', '#70757d')),
      tas: toile(256, 72, (g, w, h) => { g.fillStyle = '#a88a58'; g.beginPath(); g.moveTo(2, 70); g.quadraticCurveTo(70, 54, 100, 16); g.quadraticCurveTo(128, -2, 160, 20); g.quadraticCurveTo(190, 56, 254, 70); g.closePath(); g.fill(); grains(g, w, h, 700, ['#d8be8a', '#77603c', '#c2a26c'], 2.4); }),
      cendre: toile(256, 72, (g, w, h) => { g.fillStyle = '#4b4642'; g.beginPath(); g.moveTo(3, 70); for (let x = 3; x <= 253; x += 10) g.lineTo(x, 70 - 58 * Math.pow(Math.sin(Math.PI * x / 256), 1.4) * rnd(0.55, 1)); g.lineTo(253, 70); g.closePath(); g.fill(); grains(g, w, h, 520, ['#9a948c', '#1c1917', '#6d665f', '#c9c2b8'], 3.4); }),
      flaque: toile(256, 64, (g) => { const G = g.createLinearGradient(0, 14, 0, 60); G.addColorStop(0, 'rgba(120,88,36,.92)'); G.addColorStop(1, 'rgba(38,24,10,.92)'); g.fillStyle = G; patate(g, 128, 40, 124, 20, 26, 0.3); g.strokeStyle = 'rgba(255,220,150,.45)'; g.lineWidth = 3; g.beginPath(); g.ellipse(100, 34, 56, 7, 0, 3.3, 5.6); g.stroke(); }),
      metal: toile(256, 64, (g) => { const G = g.createLinearGradient(0, 14, 0, 60); G.addColorStop(0, '#e8ecef'); G.addColorStop(0.45, '#8d949c'); G.addColorStop(0.7, '#cfd4d9'); G.addColorStop(1, '#4b5057'); g.fillStyle = G; patate(g, 128, 40, 122, 19, 20, 0.34); g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(rnd(50, 200), rnd(30, 42), rnd(6, 18), 2.5, 0, 0, TAU); g.fill(); } }),
      noir: toile(96, 96, (g) => { for (let i = 0; i < 40; i++) { const a = rnd(TAU), r = rnd(0, 26), x = 48 + Math.cos(a) * r, y = 48 + Math.sin(a) * r, R = rnd(10, 22); const G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, 'rgba(58,50,46,.62)'); G.addColorStop(0.65, 'rgba(34,29,27,.5)'); G.addColorStop(1, 'rgba(22,19,18,0)'); g.fillStyle = G; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); } }),
      blanc: toile(96, 96, (g) => { for (let i = 0; i < 34; i++) { const a = rnd(TAU), r = rnd(0, 26), x = 48 + Math.cos(a) * r, y = 48 + Math.sin(a) * r, R = rnd(10, 22); const G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, 'rgba(236,240,246,.5)'); G.addColorStop(0.6, 'rgba(214,220,230,.26)'); G.addColorStop(1, 'rgba(200,206,216,0)'); g.fillStyle = G; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill(); } }),
      couverture: toile(384, 176, (g, w, h) => {
        const forme = () => { g.beginPath(); g.moveTo(6, 170); g.bezierCurveTo(34, 150, 44, 60, 108, 40); g.bezierCurveTo(150, 4, 236, 8, 270, 36); g.bezierCurveTo(336, 52, 348, 150, 378, 168); g.bezierCurveTo(330, 152, 312, 176, 268, 164); g.bezierCurveTo(232, 150, 214, 176, 170, 166); g.bezierCurveTo(130, 154, 100, 176, 70, 164); g.bezierCurveTo(48, 154, 26, 174, 6, 170); g.closePath(); };
        const G = g.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#96907f'); G.addColorStop(1, '#5e594e'); g.fillStyle = G; forme(); g.fill(); g.save(); forme(); g.clip();
        for (const [y, c] of [[62, '#7e2a22'], [80, '#2c3848'], [126, '#7e2a22']]) { g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.moveTo(0, y + 46); g.quadraticCurveTo(192, y - 34, 384, y + 46); g.stroke(); }
        for (let i = 0; i < 9; i++) { const x = 40 + i * 38 + rnd(-10, 10); const P = g.createLinearGradient(x - 16, 0, x + 16, 0); P.addColorStop(0, 'rgba(0,0,0,0)'); P.addColorStop(0.4, 'rgba(0,0,0,.38)'); P.addColorStop(0.7, 'rgba(255,245,225,.18)'); P.addColorStop(1, 'rgba(0,0,0,0)'); g.strokeStyle = P; g.lineWidth = 30; g.beginPath(); g.moveTo(192 + (x - 192) * 0.35, 20); g.quadraticCurveTo(x, 60, x + (x - 192) * 0.16, 176); g.stroke(); }
        for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,250,235,.16)' : 'rgba(20,14,8,.2)'; g.fillRect(rnd(w), rnd(h), rnd(1, 3), 1.5); }
        g.restore();
      }),
    };
  }

  /* ════════════════════ le jeu : lancer, tomber, brûler, reprendre ════════════════════ */
  const SCENES_OK = ['foyer', 'front', 'boule', 'atelier'];
  const MAXOBJ = 10, MAXDEB = 90;

  function creer(m, opt) {
    opt = opt || {};
    /* choses ajoutées par l'hôte : { id: { …comme ci-dessus, dessin: canevas } } (le manoir y met une lettre) */
    for (const id in opt.plus || {}) { O[id] = Object.assign({ id }, opt.plus[id]); if (O[id].dessin) m.image('d-' + id, O[id].dessin); }
    const son = opt.son || null;
    const sonner = (n, a) => { try { if (son && son.evenement) son.evenement(n, a); } catch (e) { /* rien */ } };
    let objs = [], deb = [], zones = [], uid = 0, choix = 'journal', prise = null, visee = null, temps = 0;
    const liste = [], cles = new Set();
    const carnet = new Set((() => { try { return JSON.parse(localStorage.getItem('voyages-feu-carnet') || '[]'); } catch (e) { return []; } })().filter((k) => O[k]));
    const ecouteurs = [];

    /* les images : l'atlas (chargé à côté, ou en ligne dans la page autonome) et les dessins */
    const src = (window.FEU_IMAGES2 && window.FEU_IMAGES2.objets) || 'images/objets.webp';
    const atlas = new Image();
    atlas.onload = () => {
      try { const c = toile(2, 2, (g) => g.drawImage(atlas, 0, 0, 2, 2)); c.getContext('2d').getImageData(0, 0, 1, 1); } catch (e) { console.warn('feu : images des objets illisibles depuis ce fichier'); return; }
      m.image('objets', atlas); peindre();
    };
    atlas.src = src;
    const D = dessins();
    for (const k in D) m.image('d-' + k, D[k]);

    const vue = () => m.vue;
    const U = () => vue().U;
    const ok = () => SCENES_OK.includes(vue().scene);
    const echelle = () => ({ foyer: 1, front: 0.95, boule: 0.82, atelier: 0.62 }[vue().scene] || 1);

    /* ── le décor : où ça se pose ── */
    function solFront() { const v = vue(); return v.H * (1 - clamp(156 / v.H, 0.17, 0.26)) + v.H * 0.012; }
    function appui(o) {
      const v = vue(), hh = demiH(o), hw = demiW(o);
      if (v.scene === 'boule') return null;
      if (v.scene === 'front') return solFront() - hh * 0.85;
      if (v.scene !== 'foyer') return v.sol - hh * 0.95;
      const a = v.atre, plat = o.plat === 1;
      let y = v.sol - hh * 0.92;
      for (const e of m.buches) {
        const dx = o.x - e.x, demi = (e.len * Math.abs(Math.cos(e.ang))) / 2;
        if (Math.abs(dx) > demi + hw * 0.45) continue;
        const haut = e.y + Math.tan(e.ang) * clamp(dx, -demi, demi) - e.r * (0.45 + 0.55 * Math.sqrt(Math.max(0, e.mass)));
        y = Math.min(y, haut - hh * (plat ? 0.35 : 0.42));
      }
      for (const p of objs) {
        if (p.uid >= o.uid || p.vol || p.tenu || p.def.froid) continue;
        if (Math.abs(p.x - o.x) < (demiW(p) + hw) * 0.65) y = Math.min(y, p.y - (demiH(p) + hh) * 0.45);
      }
      return Math.max(y, a.y + a.h * 0.3);
    }
    const demiW = (o) => Math.max(4, (Math.abs(Math.cos(o.angle)) * o.w * o.ech * o.etale + Math.abs(Math.sin(o.angle)) * o.h * o.ech) / 2);
    const demiH = (o) => Math.max(4, (Math.abs(Math.sin(o.angle)) * o.w * o.ech * o.etale + Math.abs(Math.cos(o.angle)) * o.h * o.ech * (1 - 0.6 * o.fonte)) / 2);
    function borner(o) {
      const v = vue(), hw = demiW(o);
      if (v.scene === 'foyer') { const a = v.atre, lo = a.x + Math.min(a.l * 0.4, hw * 0.75 + a.l * 0.03), hi = a.x + a.l - (lo - a.x); if (o.x < lo) { o.x = lo; o.vx = Math.abs(o.vx) * 0.4; } if (o.x > hi) { o.x = hi; o.vx = -Math.abs(o.vx) * 0.4; } }
      else if (o.x < hw) { o.x = hw; o.vx = Math.abs(o.vx) * 0.4; } else if (o.x > v.W - hw) { o.x = v.W - hw; o.vx = -Math.abs(o.vx) * 0.4; }
    }
    function cible(x, y) {
      const v = vue();
      if (v.scene === 'foyer') { const a = v.atre; return [clamp(x, a.x + a.l * 0.12, a.x + a.l * 0.88), clamp(y, a.y + a.h * 0.42, a.y + a.h - 10)]; }
      if (v.scene === 'front') return [clamp(x, v.W * 0.04, v.W * 0.96), solFront() - v.H * 0.02];
      if (v.scene === 'boule') { const cx = v.W / 2, cy = v.H / 2, r = v.H * 0.26, l = Math.hypot(x - cx, y - cy); return l > r ? [cx + (x - cx) * r / l, cy + (y - cy) * r / l] : [x, y]; }
      return [x, Math.min(y, v.sol - 10)];
    }
    function depart(tx, ty) {
      const v = vue(), sx = v.W / 2 + (tx - v.W / 2) * 0.3, sy = v.H * 0.99;
      return [sx, sy, (0.1 + Math.min(0.22, (Math.hypot(tx - sx, ty - sy) / v.H) * 0.26)) * v.H];
    }

    /* ── un objet de plus ── */
    function neuf(id, x, y) {
      const def = O[id], k = def.t * U() * echelle(), c = CASES[id];
      let w, h;
      if (def.dessinee) { w = k; h = k * 0.46; } else if (def.dessin) { w = k; h = k * def.dessin.height / def.dessin.width; } else { const g = Math.max(c[2], c[3]); w = k * c[2] / g; h = k * c[3] / g; }
      return { uid: ++uid, id, def, image: def.dessinee ? 'd-couverture' : def.dessin ? 'd-' + id : 'objets', uvc: def.dessin ? [0, 0, 1, 1] : null, x, y, vx: 0, vy: 0, va: 0, angle: 0, repos: rnd(-0.16, 0.16), w, h, w0: w, h0: h, hw: w / 2, hh: h / 2, S: Math.sqrt(w * h) / 2,
        ech: 1, etale: 1, fonte: 0, noirci: 0, consume: 0, braise: 0, gonfle: 0, opacite: 1, devant: def.devant || 0.68, teinte: null, plat: def.plat ? 2 : 0,
        t: 0, tf: 0, pris: false, chauffe: 0, noye: 0, vif: 1, env: 0, eteint: 0, vol: null, tenu: false, fini: false, reste: false, libre: 0, graine: Math.random(), o: {}, faits: {}, cad: {}, vus: false };
    }
    function faire(id) {
      if (objs.length >= MAXOBJ) { let i = objs.findIndex((o) => o.reste); if (i < 0) i = objs.findIndex((o) => !o.pris); oter(objs[i < 0 ? 0 : i]); }
      const o = neuf(id, 0, 0); objs.push(o); return o;
    }
    function oter(o) { const i = objs.indexOf(o); if (i >= 0) objs.splice(i, 1); const k = 'obj-' + o.uid; m.emetteurs(k, null); cles.delete(k); if (prise && prise.o === o) prise = null; }

    function lancerVers(id, x, y, sx, sy, arc) {
      if (!ok() || !O[id]) return null;
      const [tx, ty] = cible(x, y), d = depart(tx, ty), o = faire(id);
      sx = sx == null ? d[0] : sx; sy = sy == null ? d[1] : sy;
      const dist = Math.hypot(tx - sx, ty - sy) / vue().H;
      o.vol = { sx, sy, tx, ty, arc: arc == null ? d[2] : arc, t: 0, dur: clamp(0.3 + dist * 0.42, 0.32, 0.66), tours: (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.6 ? TAU : 0) };
      o.x = sx; o.y = sy;
      sonner('lance');
      peindre();
      return o;
    }

    /* ── les petites choses qui volent ── */
    function debris(d) {
      if (deb.length >= MAXDEB) deb.shift();
      const c = D[d.img] || D.flocon;
      deb.push(Object.assign({ prof: Math.random(), vx: 0, vy: 0, a: rnd(TAU), va: 0, t: 0, vie: 3, braise: 0, noirci: 0, h: d.w * c.height / c.width, sol: null }, d));
    }

    /* ── ce qu'un objet sait faire ── */
    let emis = null, cour = null, dtC = 0;
    const A = {
      U, vue,
      point(o, u, v) { const c = Math.cos(o.angle), s = Math.sin(o.angle), a = u * o.w * o.ech * o.etale / 2, b = v * o.h * o.ech / 2; return [o.x + a * c - b * s, o.y + a * s + b * c]; },
      em(o, u, v, p) { const P = A.point(o, u, v); const e = Object.assign({ x: P[0], y: P[1] }, p); e.r = Math.max(0.022 * U(), (p.r || 0.4) * o.S * 1.15); if (e.gaz) e.gaz *= 1.55; if (e.etincelles) e.etincelles *= 0.14; e.graine = (o.graine + emis.length * 0.137) % 1; emis.push(e); },
      emp(p) { p.r = Math.max(5, p.r); if (p.etincelles) p.etincelles *= 0.14; emis.push(p); },
      a(o, t) { if (o.tf >= t && !o.faits[t]) { o.faits[t] = 1; return true; } return false; },
      cadence(o, k, s) { const c = o.cad; if (c[k] == null) c[k] = rnd(s); c[k] -= dtC; if (c[k] <= 0) { c[k] += s * rnd(0.5, 1.5); if (c[k] < 0) c[k] = s * 0.5; return true; } return false; },
      son: sonner,
      bouffee: (e) => m.bouffee(e),
      souffle(o, u, v, p) { const P = A.point(o, u, v); m.bouffee(Object.assign({ x: P[0], y: P[1], duree: 0.3 }, p)); },
      eclats(o, u, v, n, vit, dx, dy, ouv, teinte, vie) { const P = A.point(o, u, v); m.eclats(P[0], P[1], n, vit, dx, dy, ouv, teinte || null, vie); },
      eclair(o, f, ech, col, dur) { m.eclair(o.x, o.y, ech * 0.24 * U(), f * 0.75, col, dur); },
      debris,
      /* la fumée noire et grasse : des volutes sombres par-dessus les flammes (la fumée du fluide, sur un fond noir, ne se voit pas) */
      panache(o, u, v, k) { if (k < 0.05 || !A.cadence(o, 'pan' + u, 0.11 / Math.max(0.3, k))) return; const P = A.point(o, u + rnd(-0.5, 0.5), v); debris({ img: 'noir', x: P[0], y: P[1], vx: rnd(-25, 25), vy: -rnd(110, 190), w: o.S * rnd(0.8, 1.25), vie: rnd(1.5, 2.6), vole: 0.35, pousse: 2.2, voile: Math.min(1, k * 1.3), va: rnd(-1.2, 1.2) }); },
      /* une bouffée blanche dessinée (sifflement, batterie, nappe rasante) : du point donné, à la vitesse donnée */
      nuee(o, k, x, y, vx, vy, taille, vie) { if (A.cadence(o, k, 0.05)) debris({ img: 'blanc', x, y, vx: vx + rnd(-30, 30), vy: vy + rnd(-20, 20), w: taille, vie: vie || 1, fixe: 1, pousse: 2, voile: 0.9, va: rnd(-1.5, 1.5) }); },
      goutte(o, u, v, col, vx, vy) { const P = A.point(o, u, v); debris({ img: 'goutte', x: P[0], y: P[1], vx: vx == null ? rnd(-30, 30) : vx, vy: vy == null ? rnd(0, 40) : vy, w: rnd(0.012, 0.02) * U(), vie: rnd(1.4, 3), braise: 0.8, feu: col }); },
      zone(x, y, rx, ry, force) { if (force > 0.01) zones.push({ x, y, rx, ry, force, qui: cour }); },
      toutEteindre(o, r) { for (const p of objs) if (p !== o && Math.hypot(p.x - o.x, p.y - o.y) < r) { p.noye = 1.4; p.eteint = 3; } for (const e of m.buches) if (Math.hypot(e.x - o.x, e.y - o.y) < r) { e.lit = false; e.glow *= 0.25; e.boost = 0; e.wet = Math.min(1, e.wet + 0.25); } },
      /* une explosion : éclair, gerbe, et tout ce qui traîne est soufflé */
      explose(o, f) {
        const u = U();
        m.bouffee({ x: o.x, y: o.y, r: 0.075 * u * f, gaz: 4.5 * f, chaleur: 1.1, suie: 1.6, gonfle: 30 * f, duree: 0.17 });
        m.bouffee({ x: o.x, y: o.y - 0.05 * u * f, r: 0.09 * u * f, gaz: 4 * f, chaleur: 1.1, suie: 3, vy: -380, prise: 1, dy: -0.18 * u, duree: 0.8, fumee: 3 * f, teinte: [0.08, 0.07, 0.065] });
        m.eclair(o.x, o.y, 0.34 * u * f, 1.15 * f, [1, 0.82, 0.52], 0.9);
        m.eclats(o.x, o.y, 260 * f | 0, 560, 0, -0.25, 1, null, 1.3);
        m.eclats(o.x, o.y, 90 * f | 0, 380, 0, -1, 0.7, null, 2);
        for (const p of objs) { if (p === o || p.vol) continue; const dx = p.x - o.x, dy = p.y - o.y, l = Math.hypot(dx, dy) || 1; if (l < 0.42 * u * f) { const k = (1 - l / (0.42 * u * f)) * 900 * f; p.vx += dx / l * k; p.vy += dy / l * k - 260 * f; p.va += rnd(-8, 8) * f; } }
        for (const e of m.buches) { const dx = e.x - o.x, dy = e.y - o.y, l = Math.hypot(dx, dy) || 1; if (l < 0.34 * u * f) { const k = 1 - l / (0.34 * u * f); e.x += (dx / l || rnd(-1, 1)) * k * 0.075 * u * f; e.ang = clamp(e.ang + rnd(-0.5, 0.5) * k, -0.45, 0.45); e.boost = 1.4; const a = vue().atre; if (a) e.x = clamp(e.x, a.x + a.l * 0.2, a.x + a.l * 0.8); } }
        for (let i = 0; i < 14 * f; i++) debris({ img: 'goutte', x: o.x, y: o.y, vx: rnd(-520, 520), vy: -rnd(100, 600), w: rnd(0.008, 0.015) * u, vie: rnd(0.8, 2.6), braise: 1 });
        for (const q of deb) { const dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1; if (l < 0.3 * u) { q.vx += dx / l * 300; q.vy -= 250; } }
      },
      decouvre(id) {
        if (carnet.has(id)) return;
        carnet.add(id);
        try { localStorage.setItem('voyages-feu-carnet', JSON.stringify([...carnet])); } catch (e) { /* rien */ }
        if (opt.dire) opt.dire('Carnet des choses à ne pas faire : ' + O[id].n + ' (' + carnet.size + ' / ' + Object.keys(O).length + ')', 3200);
        for (const f of ecouteurs) f(id);
      },
    };

    /* ── la recette commune : des langues réparties sur l'objet, et sa fumée ── */
    function recette(o) {
      const d = o.def, f = d.f, s = d.s, e = o.env;
      if (f && e > 0.02) {
        const n = f.n || 4, v = f.v == null ? -0.15 : f.v;
        for (let i = 0; i < n; i++) {
          const u = n > 1 ? -0.78 + 1.56 * i / (n - 1) : 0, w = 0.72 + 0.4 * Math.sin(o.tf * (2.3 + i % 3) + i * 2.4 + o.graine * 9);
          const vv = v + (f.dy ? f.dy * ((i % 3) - 1) : 0.18 * Math.sin(i * 4.1));
          A.em(o, u * 0.95, vv, { r: f.r, gaz: f.g * e * w, chaleur: f.c * Math.min(1, 0.4 + e), suie: (f.s || 0) * e, etincelles: (f.et || 0) * e / n, sel: f.sel ? sel(f.sel, e) : undefined });
        }
      }
      if (s && e > 0.02) for (const u of [-0.55, 0.05, 0.6]) A.em(o, u, -0.75, { r: Math.max(0.3, (f ? f.r : 0.4)), fumee: s.d * e, teinte: s.c });
    }

    /* ── un pas ── */
    function chaleurAutour(o) {
      const v = vue(), y = o.y - demiH(o) * 0.3;
      let T = Math.max(m.temperature(o.x, y), m.temperature(o.x - demiW(o), o.y), m.temperature(o.x + demiW(o), o.y));
      if (v.scene === 'foyer') { let lit = 0; for (const e of m.buches) if (e.lit || e.glow > 0.25) lit = 1; T = Math.max(T, lit ? 560 : 260); }
      else if (v.scene === 'front') T = Math.max(T, 600);
      else if (v.scene === 'boule') T = Math.max(T, 620);
      return T;
    }
    function bouger(o, dt) {
      const v = vue(), G = 2900 * U() / 800;
      if (o.vol) {
        const p = o.vol; p.t += dt; const t = Math.min(1, p.t / p.dur);
        o.x = p.sx + (p.tx - p.sx) * t; o.y = p.sy + (p.ty - p.sy) * t - Math.sin(t * Math.PI) * p.arc;
        o.angle = o.repos - (1 - t) * p.tours * 1.0;
        o.grossi = 1 + 0.35 * (1 - t);
        if (t >= 1) { o.vol = null; o.grossi = 1; o.vx = (p.tx - p.sx) * 0.25; o.vy = 140; o.va = p.tours ? Math.sign(p.tours) * 2 : rnd(-2, 2); sonner('buche'); m.eclats(o.x, o.y + demiH(o) * 0.6, 45, 190, 0, -1, 0.9, null); }
        return;
      }
      if (o.tenu) return;
      if (o.libre > 0) o.libre -= dt;
      if (v.scene === 'boule') {
        const cx = v.W / 2, cy = v.H / 2;
        o.vx *= Math.exp(-2.2 * dt); o.vy *= Math.exp(-2.2 * dt); o.va *= Math.exp(-0.8 * dt);
        o.vx += (cx - o.x) * 0.25 * dt; o.vy += (cy - o.y) * 0.25 * dt + Math.sin(temps * 1.3 + o.graine * 9) * 6 * dt;
        o.x += o.vx * dt; o.y += o.vy * dt; o.angle += (o.va + 0.14 * (o.graine - 0.5)) * dt;
        return;
      }
      o.vy += G * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.angle += o.va * dt;
      borner(o);
      const sol = appui(o);
      if (o.y >= sol) {
        const choc = o.vy;
        if (o.libre > 0.5) { /* il vient d'être projeté : qu'il décolle */ }
        o.y = o.y - sol > demiH(o) ? o.y - (o.y - sol) * Math.min(1, dt * 14) : sol;
        o.vy = choc > 260 ? -choc * 0.28 : 0;
        if (choc > 260) sonner('buche');
        o.vx *= Math.exp(-7 * dt);
        const tour = o.repos + Math.round((o.angle - o.repos) / TAU) * TAU;
        o.va += (tour - o.angle) * 40 * dt; o.va *= Math.exp(-7 * dt);
      }
    }

    function pas(dt) {
      temps += dt; dtC = dt;
      zones = zones.filter((z) => z.qui && objs.includes(z.qui));
      const anciennes = zones; zones = [];
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i], d = o.def;
        bouger(o, dt);
        if (o.vol) continue;
        o.t += dt;
        /* noyé par un voisin qui éteint */
        let eau = 0;
        if (!d.froid) for (const z of anciennes) { const dx = (o.x - z.x) / (z.rx + demiW(o) * 0.5), dy = (o.y - z.y) / (z.ry + demiH(o) * 0.5); if (dx * dx + dy * dy < 1) eau += z.force; }
        if (d.tenace) eau *= 0.06;
        o.noye = clamp(o.noye + (eau > 0 ? eau * dt : -0.22 * dt), 0, 1.4);
        o.vif = 1 - lisse(0.15, 0.9, o.noye);
        if (o.noye >= 1) o.eteint = Math.max(o.eteint, 2.5);
        if (o.eteint > 0 && o.noye < 0.3) o.eteint -= dt;
        if (d.froid) { o.pris = true; o.vif = 1; }
        else if (!o.pris) {
          o.chauffe += dt * clamp((chaleurAutour(o) - 160) / 400, 0, 1.7) * o.vif;
          if (o.chauffe >= d.al) o.pris = true;
          o.noirci = Math.max(o.noirci, 0.12 * lisse(0, d.al, o.chauffe));
        }
        if (o.pris && !o.tenu && !(o.eteint > 0)) o.tf += dt;
        o.env = o.pris && !(o.eteint > 0) ? lisse(0, d.mo || 1, o.tf) * (1 - lisse(d.d * 0.62, d.d, o.tf)) * o.vif : 0;
        emis = []; cour = o;
        if (o.pris && !o.reste && !(o.eteint > 0)) {
          /* transformation commune de l'image */
          if (!d.froid) {
            const k = o.tf / d.d;
            o.noirci = Math.max(o.noirci, 0.68 * (d.no || 0) * lisse(0, d.chute ? 0.3 / d.chute : 0.5, k));
            o.consume = Math.max(o.consume, 0.85 * (d.co || 0) * lisse(d.chute ? 0.04 : 0.3, d.chute ? 0.75 : 0.97, k));
            o.braise = (d.br || 0) * 0.55 * o.env * (0.75 + 0.25 * Math.sin(temps * 3 + o.graine * 9));
            if (d.fo) o.fonte = d.fo * lisse(0.05, 0.55, k);
            if (d.go && o.id === 'pommedepin') o.gonfle = d.go * lisse(1, 6, o.tf);
          }
          recette(o);
          if (d.p) d.p(o, A);
          if (!d.froid) o.braise = Math.max(o.braise, 0.16 * o.noirci * (1 - lisse(d.d * 0.8, d.d, o.tf)) * o.vif);
          if (d.cr && o.env > 0.15 && A.cadence(o, 'crep', 1 / d.cr)) sonner('crepite', rnd(0.06, 0.2));
          if (!o.vus && o.tf >= (d.quand || d.d * 0.6)) { o.vus = true; A.decouvre(o.id); }
          if (o.fini) { if (!o.vus) A.decouvre(o.id); oter(o); continue; }
          if (o.tf >= d.d) finir(o);
        } else if (o.eteint > 0 && o.noirci > 0.25) {
          A.em(o, 0, -0.5, { r: 0.6, fumee: 2.6, teinte: GRIS, chaleur: 0.2, vy: -55, prise: 0.25 });
        } else if (o.reste && o.t - o.finiT < 16) {
          const k = 1 - (o.t - o.finiT) / 16;
          if (o.reste !== 'metal' && !d.froid) { o.braise = (o.reste === 'cendre' ? 0.55 : 0.3) * k; A.em(o, rnd(-0.5, 0.5), -0.5, { r: 0.45, gaz: 0.12 * k, chaleur: 0.5, fumee: 1.2 * k, teinte: GRIS, etincelles: 1.5 * k }); }
        } else if (!o.pris && o.chauffe > d.al * 0.35) {
          A.em(o, 0, -0.6, { r: 0.55, fumee: 2.2 * lisse(0.35, 1, o.chauffe / d.al), teinte: GRIS, chaleur: 0.2, vy: -60, prise: 0.25 });
        }
        const k = 'obj-' + o.uid; m.emetteurs(k, emis); if (emis.length) cles.add(k); else cles.delete(k);
      }
      calmer(dt);
      pasDebris(dt);
      peindre();
    }
    /* tant qu'une chose occupe le feu, les bûches voisines baissent la voix : c'est elle qu'on regarde */
    function calmer(dt) {
      if (vue().scene !== 'foyer') return;
      let p = 0; for (const o of objs) if (!o.reste && !o.vol) p = Math.max(p, lisse(0, 0.8, o.t));
      if (p <= 0) return;
      for (const e of m.buches) if (e.boost < 0.05) e.boost = Math.min(e.boost, -1.05 * p);
    }
    function finir(o) {
      const r = o.def.reste; o.reste = r; o.finiT = o.t; o.env = 0; o.ech = 1; o.gonfle = 0;
      if (!o.vus) { o.vus = true; A.decouvre(o.id); }
      if (r === 'rien') { oter(o); return; }
      if (r === 'cendre' || r === 'flaque' || r === 'metal') {
        const larg = o.w0 * (r === 'cendre' ? 0.9 : 1.35), img = 'd-' + r, H = larg * (r === 'cendre' ? 0.28 : 0.22);
        o.y += demiH(o) * 0.55 - H / 2;
        Object.assign(o, { image: img, uvc: [0, 0, 1, 1], w: larg, h: H, etale: 1, fonte: 0, consume: 0, noirci: r === 'cendre' ? 0 : 0.1, braise: 0, angle: 0, repos: 0, va: 0, teinte: null });
      }
    }
    function pasDebris(dt) {
      const v = vue(), u = v.U, G = 2000 * u / 800;
      const feux = [];
      for (let i = deb.length - 1; i >= 0; i--) {
        const q = deb[i]; q.t += dt;
        if (q.voile != null && v.atre && (q.y < v.atre.y + q.w * 0.4 || q.x < v.atre.x + q.w * 0.4 || q.x > v.atre.x + v.atre.l - q.w * 0.4)) { deb.splice(i, 1); continue; }
        if (q.t >= q.vie) { if (q.creve && Math.random() < 0.25) sonner('bulle'); deb.splice(i, 1); continue; }
        if (q.fixe) { q.x += q.vx * dt; q.y += q.vy * dt; }
        else if (q.vole) {
          const f = m.lire(q.x, q.y), k = 1 - Math.exp(-4 * dt * q.vole);
          q.vx += (f.vx - q.vx) * k + rnd(-260, 260) * dt; q.vy += (Math.min(f.vy, -40 * q.vole) - q.vy) * k;
          q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
        } else {
          const sol = q.dehors ? (v.scene === 'foyer' ? v.sol + v.H * (0.05 + 0.12 * q.prof) : v.scene === 'front' ? solFront() + v.H * 0.02 : v.scene === 'boule' ? v.H * 2 : v.sol) : (v.scene === 'foyer' ? v.sol - 3 - 8 * q.prof : v.scene === 'front' ? solFront() : v.scene === 'boule' ? v.H * 2 : v.sol);
          if (q.pose) { /* par terre */ }
          else {
            q.vy += G * dt * (v.scene === 'boule' ? 0.05 : 1); q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
            if (q.y > sol && q.vy > 0) { q.y = sol; if (q.vy > 220) { q.vy *= -0.3; q.vx *= 0.55; q.va *= 0.5; } else { q.pose = 1; q.vy = q.vx = q.va = 0; q.a = Math.round(q.a / Math.PI) * Math.PI + rnd(-0.3, 0.3); } }
          }
        }
        if (q.feu && feux.length < 36 && q.t < q.vie * 0.85) feux.push({ x: q.x, y: q.y - q.w * 0.4, r: Math.max(5, q.w * 0.75), gaz: 0.75 * (1 - q.t / q.vie), chaleur: 0.75, suie: 1.4 });
      }
      m.emetteurs('obj-debris', feux);
    }

    /* ── ce qu'on voit ── */
    function image(o) {
      const c = CASES[o.id], g = o.grossi || 1;
      let uv;
      if (o.image === 'objets') { uv = [c[0] / AW, c[1] / AH, (c[0] + c[2]) / AW, (c[1] + c[3]) / AH]; if (o.uvc) uv = [(c[0] + o.uvc[0] * c[2]) / AW, (c[1] + o.uvc[1] * c[3]) / AH, (c[0] + o.uvc[2] * c[2]) / AW, (c[1] + o.uvc[3] * c[3]) / AH]; }
      const sc = vue().scene, dev = o.def.froid || o.def.devant ? o.devant : o.devant - 0.12 * o.env;
      return { image: o.image, uv, x: o.x, y: o.y, w: o.w * o.ech * o.etale * g, h: o.h * o.ech * g, angle: o.angle, noirci: o.noirci, consume: o.consume, fonte: o.fonte, braise: o.braise, gonfle: o.gonfle, opacite: o.opacite, devant: o.vol ? 0.95 : sc === 'boule' ? 0.93 : sc === 'front' ? Math.min(0.95, dev + 0.18) : dev, teinte: o.teinte, graine: o.graine };
    }
    function peindre() {
      liste.length = 0;
      for (const o of objs) {
        if (o.sous) liste.push({ image: 'd-' + o.sous, x: o.x, y: o.y + demiH(o) * 0.55, w: o.w * 2.2, h: o.w * 0.55, devant: 0.6, graine: o.graine });
        liste.push(image(o));
      }
      for (const q of deb) {
        const k = q.t / q.vie, g = q.pousse ? 1 + q.pousse * k : 1;
        liste.push({ image: 'd-' + q.img, x: q.x, y: q.y, w: q.w * g, h: q.h * g * (q.bat ? Math.abs(Math.sin(q.t * 11)) * 0.8 + 0.2 : 1), angle: q.a, braise: q.braise * (1 - k * k), noirci: q.noirci, opacite: q.voile != null ? q.voile * lisse(0, 0.2, k) * (1 - lisse(0.55, 1, k)) : q.fixe ? 1 : 1 - lisse(0.82, 1, k), devant: q.voile != null ? 1 : q.dehors ? 0.9 : 0.5, graine: (q.vie * 7) % 1 });
      }
      if (visee) liste.push(...visee);
      m.images('obj-images', liste);
    }

    /* ── le doigt : viser et lâcher, ou reprendre ce qui est dans le feu ── */
    function sous(x, y) {
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]; if (o.vol) continue;
        const c = Math.cos(-o.angle), s = Math.sin(-o.angle), dx = x - o.x, dy = y - o.y, a = dx * c - dy * s, b = dx * s + dy * c;
        if (Math.abs(a) < Math.max(26, o.w * o.ech * o.etale * 0.46) && Math.abs(b) < Math.max(26, o.h * o.ech * 0.46)) return o;
      }
      return null;
    }
    function viser(x, y, id) {
      id = id || choix;
      const [tx, ty] = cible(x, y), [sx, sy, arc] = depart(tx, ty), o = neuf(id, tx, ty);
      o.repos = 0; o.opacite = 0.5; o.devant = 0.9;
      const v = [image(o)];
      for (let i = 1; i < 14; i++) { const t = i / 14; v.push({ image: 'd-poudre', x: sx + (tx - sx) * t, y: sy + (ty - sy) * t - Math.sin(t * Math.PI) * arc, w: 6 + 5 * t, h: 6 + 5 * t, devant: 1, opacite: 0.75 }); }
      visee = v; peindre(); redessine();
    }
    function redessine() { if (m.etat.pause) m.regler({ pause: true }); }
    function pointeur(type, x, y, ts) {
      if (!ok()) return;
      if (type === 'bas') {
        const o = sous(x, y);
        if (o) { prise = { o, dx: o.x - x, dy: o.y - y, trace: [[x, y, ts || performance.now()]], bouge: false, sx: x, sy: y }; o.tenu = true; o.vx = o.vy = o.va = 0; const i = objs.indexOf(o); objs.splice(i, 1); objs.push(o); sonner('lance'); }
        else viser(x, y);
      } else if (type === 'bouge') {
        if (prise) {
          const o = prise.o; o.x = x + prise.dx; o.y = y + prise.dy; const v = vue();
          if (v.scene === 'foyer') { const a = v.atre; o.x = clamp(o.x, a.x, a.x + a.l); o.y = clamp(o.y, a.y + a.h * 0.15, a.y + a.h); }
          prise.trace.push([x, y, performance.now()]); if (prise.trace.length > 6) prise.trace.shift();
          if (Math.hypot(x - prise.sx, y - prise.sy) > 8) prise.bouge = true;
          peindre(); redessine();
        } else if (visee) viser(x, y);
      } else if (type === 'haut') {
        if (prise) {
          const o = prise.o; o.tenu = false;
          const p = prise.trace[0], q = prise.trace[prise.trace.length - 1], dt = Math.max(0.03, (q[2] - p[2]) / 1000);
          if (performance.now() - q[2] < 120) { o.vx = clamp((q[0] - p[0]) / dt, -1400, 1400); o.vy = clamp((q[1] - p[1]) / dt, -1400, 1400); o.va = o.vx * 0.006; }
          if (!prise.bouge) { o.vy = -260; o.va = rnd(-4, 4); }
          o.repos = rnd(-0.2, 0.2);
          prise = null;
        } else if (visee) { visee = null; lancerVers(choix, x, y); }
      } else { if (prise) { prise.o.tenu = false; prise = null; } visee = null; peindre(); redessine(); }
    }

    /* ── les outils du feu agissent aussi sur les choses ── */
    function impact(sorte, x, y) {
      const u = U();
      let proche = false;
      for (const o of objs.slice()) {
        const d = Math.hypot(o.x - x, o.y - y), dx = o.x - x || 1;
        if (o.vol || d > 0.2 * u + demiW(o)) continue;
        proche = true;
        if (sorte === 'eau') {
          if (o.def.eau && o.def.eau(o, A)) continue;
          if (o.def.tenace) { m.bouffee({ x: o.x, y: o.y - demiH(o), r: 0.06 * u, fumee: 5, vapeur: 1, teinte: BLANC, chaleur: 0.2, vy: -180, prise: 0.4, duree: 0.8 }); sonner('chuinte', 1); }
          else if (!o.def.froid) { o.noye = Math.min(1.4, o.noye + 0.9); o.chauffe *= 0.2; if (o.noye > 0.8) o.eteint = Math.max(o.eteint, 3); }
        } else if (sorte === 'essence' || sorte === 'lycopode' || sorte === 'comete') {
          o.noye = 0; o.eteint = 0; o.chauffe += 8;
        } else if (sorte === 'petard') {
          o.chauffe += 0.6; o.vy -= 520 * (1 - Math.min(0.8, d / (0.4 * u))); o.vx += Math.sign(dx) * 260; o.va += rnd(-9, 9);
        }
      }
      return proche;
    }

    function vider() { for (const k of cles) m.emetteurs(k, null); cles.clear(); m.emetteurs('obj-debris', null); objs = []; deb = []; zones = []; prise = null; visee = null; liste.length = 0; m.images('obj-images', null); }
    m.sur('pas', (dt) => { if (objs.length || deb.length) pas(dt); });
    m.sur('scene', () => vider());
    m.sur('impact', impact);
    m.sur('taille', () => vider());

    return {
      LISTE: O, FAMILLES, CASES,
      pointeur, lancerVers, vider,
      choisir: (id) => { if (O[id]) choix = id; return choix; },
      get choix() { return choix; },
      possible: ok,
      viser: (x, y, id) => { if (ok()) viser(x, y, id); },
      finVisee: () => { visee = null; peindre(); redessine(); },
      get objets() { return objs; },
      get debris() { return deb.length; },
      carnet, surCarnet: (f) => ecouteurs.push(f),
      vignette: { src, cases: CASES, couverture: () => D.couverture },
      essai: A,
    };
  }

  window.FEU_OBJETS = { creer, LISTE: O, FAMILLES, CASES };
})();

/* L'Aquarium des lois minuscules · circuits Wireworld et mécanismes d'horloger en cellules de Conway.
   Rien n'est décoratif : chaque porte est un vrai dessin de cuivre, chaque sortie est LUE dans l'état du moteur, et
   toutes les tables de vérité sont rejouées par verif-automates.mjs (référence JavaScript puis carte graphique).

   Un nombre s'écrit sur une bande d'entrée : un fil où les électrons attendent, espacés d'une période ; le bit le plus
   proche de la porte passe le premier. Une diode sur chaque entrée empêche le courant de repartir en arrière.

   OU, OU exclusif et diode : dessins classiques de Wireworld. ET-NON (« A sans B ») : trouvée par recherche automatique
   (boîte aléatoire entre deux fils, mutations) puis vérifiée sur de longs trains d'impulsions. ET : composée de deux
   ET-NON, puisque A et B = A sans (A sans B) ; le nombre A y est écrit deux fois, la seconde bande un peu en retrait
   pour que les électrons arrivent ensemble (le retrait est mesuré, pas recopié).
   Additionneur à retenue : composé ici à partir de ces mêmes portes (deux OU exclusif, deux ET-NON, un OU), montage
   série : les chiffres arrivent un par un, la retenue fait le tour d'une grande boucle et revient pour le suivant.
   Toutes les paires de nombres de 4 chiffres binaires sont rejouées par verif-automates.mjs. Sources : ORIGINES.md. */
(function (LO) {
  'use strict';
  const C = (LO.circuits = LO.circuits || {});

  /* dessins : '#' cuivre ; entrées : la ligne des fils qui arrivent à gauche ; sortie : la ligne du fil qui part à droite */
  const PORTES = (C.portes = {
    ou: { nom: 'OU', entrees: [0, 4], sortie: 2, f: (a, b) => a | b,
      art: ['####....', '....#...', '...#####', '....#...', '####....'] },
    xou: { nom: 'OU exclusif', entrees: [0, 6], sortie: 3, f: (a, b) => a ^ b,
      art: ['####.......', '....#......', '...####....', '...#..#####', '...####....', '....#......', '####.......'] },
    etnon: { nom: 'ET-NON (A sans B)', entrees: [2, 6], sortie: 4, f: (a, b) => a & (b ^ 1),
      art: ['....#........', '...#.#.......', '###..#.......', '.....#.##....', '......#..####', '.....###.....', '###...#......', '...###.......'] },
    et: { nom: 'ET', f: (a, b) => a & b },   /* composée, voir bloc() */
  });
  C.periode = 8;

  const poser = (ens, x, y, s = 3) => ens.set(x + ',' + y, [x, y, s]);
  const oter = (ens, x, y) => ens.delete(x + ',' + y);
  function art(ens, lignes, x0, y0) {
    lignes.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') poser(ens, x0 + i, y0 + j); });
  }
  const fil = (ens, x0, x1, y) => { for (let x = x0; x <= x1; x++) poser(ens, x, y); };
  const montant = (ens, x, y0, y1) => { for (let y = y0; y <= y1; y++) poser(ens, x, y); };
  /* diode passante de gauche à droite (inverse : de droite à gauche), posée sur un fil horizontal */
  function diode(ens, x, y, inverse) {
    for (const [dx, dy] of [[0, -1], [1, -1], [0, 1], [1, 1]]) poser(ens, x + dx, y + dy);
    oter(ens, inverse ? x : x + 1, y);
  }
  /* bits[0] part en premier : il est le plus près de l'arrivée */
  function electrons(ens, bits, xTete, y, periode) {
    bits.forEach((b, k) => { if (!b) return; const x = xTete - k * periode; poser(ens, x, y, 1); poser(ens, x - 1, y, 2); });
  }

  /* un bloc : la porte elle-même, sans ses bandes. x0 est la colonne où arrivent les bandes.
     { haut, larg, entrees: [{ dy, voie (0 : A, 1 : B), jusqu (colonne, relative à x0, où le fil doit arriver), jumelle }] } */
  function bloc(ens, porte, x0, y0) {
    if (porte === 'et') {
      /* en bas : g = A sans B ; en haut : A sans g */
      const G = PORTES.etnon, DX = 20;
      art(ens, G.art, x0, y0 + 9);
      art(ens, G.art, x0 + DX, y0);
      fil(ens, x0 + 13, x0 + 14, y0 + 13); montant(ens, x0 + 14, y0 + 7, y0 + 12); fil(ens, x0 + 15, x0 + DX - 1, y0 + 6);
      diode(ens, x0 + 16, y0 + 6, false);
      return { haut: 17, larg: DX + G.art[0].length, sortie: 4,
        entrees: [{ dy: 2, voie: 0, jusqu: DX, retrait: true }, { dy: 11, voie: 0, jusqu: 0 }, { dy: 15, voie: 1, jusqu: 0 }],
        arrivees: [[x0 + DX, y0 + 2], [x0 + DX, y0 + 6]] };
    }
    const P = PORTES[porte];
    art(ens, P.art, x0, y0);
    return { haut: P.art.length, larg: P.art[0].length, sortie: P.sortie, entrees: P.entrees.map((dy, i) => ({ dy, voie: i, jusqu: 0 })) };
  }

  /* le retrait de la bande longue de la porte ET : le temps que met « A sans B » à rejoindre la seconde porte */
  let retraitEt = null;
  function retrait() {
    if (retraitEt !== null) return retraitEt;
    const ens = new Map(), x0 = 12, y0 = 2, b = bloc(ens, 'et', x0, y0);
    for (const e of b.entrees) fil(ens, 1, x0 + e.jusqu - 1, y0 + e.dy);
    electrons(ens, [1], 3, y0 + 2, 8); electrons(ens, [1], 3, y0 + 11, 8);
    const l = x0 + b.larg + 8, h = y0 + b.haut + 3, ref = LO.automate.reference({ l, h, regle: 'WireWorld', bord: 'mort' });
    const v = new Uint8Array(l * h); for (const [x, y, s] of ens.values()) v[y * l + x] = s; ref.ecrire(0, 0, l, h, v);
    const vu = [];
    for (let t = 1; t < 120 && (vu[0] === undefined || vu[1] === undefined); t++) {
      ref.pas(1);
      b.arrivees.forEach(([x, y], k) => { if (vu[k] === undefined && ref.un(x, y) === 1) vu[k] = t; });
    }
    return (retraitEt = vu[1] - vu[0]);
  }

  /* ── l'additionneur ──
     x = A « ou exclusif » B ; s = x « ou exclusif » retenue : c'est la somme, lue sur son fil ;
     retenue suivante = (A sans x) ou (retenue sans s), soit « A et B » ou « retenue et x ».
     Le nombre A est écrit sur deux bandes (la seconde un peu en retrait, pour que ses électrons arrivent en même temps
     que x) : aucun fil n'en croise un autre. Deux détours de cuivre font attendre la retenue juste ce qu'il faut.
     Les réglages (retrait, détour, période) ont été mesurés sur la référence, et verif-automates.mjs les éprouve sur
     les 256 additions. Coordonnées : x0 laisse la place aux bandes des trois chiffres qui suivent le premier. */
  const ADD = { periode: 160, retrait: 9, detour: 22, cran: 4 };
  function montageAdd(x0, y0) {
    const ens = new Map(), x = x0, y = y0, G = PORTES.etnon.art;
    /* un fil suit ses points en pas de roi ; un coude en équerre est raboté, comme sous le doigt */
    function trace(pts) {
      const ch = [pts[0]], colle = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) <= 1;
      for (const [x1, y1] of pts.slice(1)) {
        let [u, v] = ch[ch.length - 1];
        while (u !== x1 || v !== y1) {
          const du = x1 - u, dv = y1 - v, d = Math.max(Math.abs(du), Math.abs(dv));
          u += Math.round(du / d); v += Math.round(dv / d);
          const c = [u, v];
          while (ch.length >= 2 && colle(c, ch[ch.length - 2])) ch.pop();
          ch.push(c);
        }
      }
      for (const [u, v] of ch) poser(ens, u, v);
    }
    const d = (u, v) => diode(ens, u, v, false);
    art(ens, G, x + 36, y);                                      /* A sans x */
    art(ens, PORTES.xou.art, x + 12, y + 14);                    /* x = A xou B */
    art(ens, PORTES.xou.art, x + 40, y + 28);                    /* somme = x xou retenue */
    art(ens, G.slice().reverse(), x + 62, y + 30);               /* retenue sans somme (la porte, retournée) */
    art(ens, PORTES.ou.art, x + 86, y + 28);
    /* les bandes */
    trace([[1, y + 2], [x + 35, y + 2]]); trace([[1, y + 14], [x + 11, y + 14]]); trace([[1, y + 20], [x + 11, y + 20]]);
    d(x + 30, y + 2); d(x + 6, y + 14); d(x + 6, y + 20);
    /* x, vers la porte du haut et vers le second « ou exclusif » */
    trace([[x + 23, y + 17], [x + 26, y + 17], [x + 26, y + 6], [x + 35, y + 6]]);
    trace([[x + 26, y + 17], [x + 30, y + 17], [x + 30, y + 28], [x + 39, y + 28]]);
    d(x + 29, y + 6); d(x + 33, y + 28);
    /* la somme : son fil (où on la lit) mène aussi à la porte du bas */
    trace([[x + 51, y + 31], [x + 61, y + 31]]); d(x + 56, y + 31);
    /* les deux retenues possibles rejoignent le « ou » */
    trace([[x + 75, y + 33], [x + 79, y + 33], [x + 80, y + 32], [x + 85, y + 32]]); d(x + 82, y + 32);
    trace([[x + 49, y + 4], [x + 54, y + 4], [x + 80, y + 28], [x + 85, y + 28]]); d(x + 82, y + 28);
    /* la grande boucle de retour, puis son détour vers la porte du bas */
    trace([[x + 94, y + 30], [x + 97, y + 30], [x + 97, y + 50], [x + 34, y + 50], [x + 34, y + 34], [x + 39, y + 34]]); d(x + 36, y + 34);
    const k = ADD.detour, j = ADD.cran;
    trace([[x + 58, y + 50], [x + 58, y + 46], [x + 60 + k, y + 46], [x + 60 + k, y + 43], [x + 56, y + 43], [x + 56, y + 41], [x + 56 - j, y + 41], [x + 56, y + 41 - j], [x + 56, y + 35], [x + 61, y + 35]]);
    d(x + 58, y + 35);
    return ens;
  }
  C.additionneur = function (bits, o) {
    o = o || {};
    const n = o.n || 4, P = ADD.periode;
    const A = (bits && bits.A ? bits.A : [1, 1, 0, 1]).slice(0, n), B = (bits && bits.B ? bits.B : [0, 1, 1, 0]).slice(0, n);
    const x0 = (n - 1) * P + 20, y0 = 4, ens = montageAdd(x0, y0);
    const tete = x0 + 4;                                    /* la tête du chiffre de poids 1, juste avant la diode */
    electrons(ens, A, tete, y0 + 14, P); electrons(ens, B, tete, y0 + 20, P); electrons(ens, A, tete - ADD.retrait, y0 + 2, P);
    return {
      id: 'add', l: x0 + 100, h: y0 + 54, cellules: [...ens.values()], periode: P, n, bits: { A, B },
      /* ce qu'on cadre : les portes, la boucle et le bout des bandes (les chiffres suivants arrivent de plus loin) */
      cadre: { x: x0 - 10, y: y0 - 1, l: 110, h: 54 },
      entrees: [{ nom: 'A', voie: 'A', x: tete - ADD.retrait, y: y0 + 2, pas: P }, { nom: 'A', voie: 'A', x: tete, y: y0 + 14, pas: P }, { nom: 'B', voie: 'B', x: tete, y: y0 + 20, pas: P }],
      sorties: [{ nom: 'somme', x: x0 + 53, y: y0 + 31, porte: null, nbits: n + 1 }],
    };
  };

  /* la ville : des quartiers de manèges, d'horloges, de portes et d'arbres de fils sur une grille l × h. Chaque
     bâtiment est autonome et tenu à deux cases des autres (le courant ne saute pas un tel vide) ; tous tournent sans
     fin. Rien n'est rejoué : ce sont les électrons qui vont. */
  C.ville = function (l, h, graine) {
    const a = LO.noyau.alea((graine || 7) * 104729 + 5), pris = new Uint8Array(l * h), cellules = [];
    const entre = (u, v) => u + Math.floor(a() * (v - u + 1));
    /* les bâtiments : un dessin dans son rectangle, coin en (0, 0) */
    function anneau(ens, x, y, ll, hh, k) {
      const tour = [];
      for (let i = x + 1; i < x + ll - 1; i++) tour.push([i, y]);
      for (let j = y + 1; j < y + hh - 1; j++) tour.push([x + ll - 1, j]);
      for (let i = x + ll - 2; i > x; i--) tour.push([i, y + hh - 1]);
      for (let j = y + hh - 2; j > y; j--) tour.push([x, j]);
      for (const [i, j] of tour) poser(ens, i, j);
      const nb = Math.max(0, Math.min(k, Math.floor(tour.length / 7)));
      for (let q = 0; q < nb; q++) {
        const i = Math.floor((q * tour.length) / nb) + 1;
        poser(ens, tour[i % tour.length][0], tour[i % tour.length][1], 1); poser(ens, tour[i - 1][0], tour[i - 1][1], 2);
      }
    }
    const batir = {
      manege() { const ens = new Map(), ll = entre(6, 18), hh = entre(5, 11); anneau(ens, 0, 0, ll, hh, entre(1, 4)); return { ens, l: ll, h: hh }; },
      avenue() {
        const ens = new Map(), long = entre(18, 34);
        anneau(ens, 0, 0, entre(7, 10), 7, 1);
        const x = Math.max(...[...ens.values()].map((c) => c[0])) + 1;
        fil(ens, x, x + long, 3); diode(ens, x + 2, 3, false);
        return { ens, l: x + long + 1, h: 7 };
      },
      arbre() {
        const ens = new Map(), b = entre(8, 14);
        anneau(ens, 0, 6, 8, 7, 1);
        fil(ens, 8, 12, 9); diode(ens, 10, 9, false);
        montant(ens, 13, 3, 15); poser(ens, 13, 9);
        fil(ens, 14, 14 + b, 3); fil(ens, 14, 14 + b, 15);
        for (const y of [3, 15]) { montant(ens, 15 + b, y - 2, y + 2); fil(ens, 16 + b, 20 + b, y - 2); fil(ens, 16 + b, 20 + b, y + 2); }
        return { ens, l: 21 + b, h: 18 };
      },
      porte() {
        const ens = new Map(), nom = ['xou', 'ou', 'etnon'][entre(0, 2)], P = PORTES[nom];
        const [y1, y2] = [8 + P.entrees[0], 8 + P.entrees[1]], x0 = 36, larg = P.art[0].length;
        art(ens, P.art, x0, 8);
        /* deux horloges de périodes différentes : la seconde plus à gauche, son fil passe sous la première */
        const l1 = entre(8, 11), l2 = entre(12, 15);
        anneau(ens, x0 - 7 - l1, y1 - 5, l1, 7, 1); anneau(ens, x0 - 9 - l1 - l2, y2 - 1, l2, 7, 1);
        fil(ens, x0 - 7, x0 - 1, y1); fil(ens, x0 - 9 - l1, x0 - 1, y2);
        diode(ens, x0 - 5, y1, false); diode(ens, x0 - 5, y2, false);
        const long = entre(10, 22);
        fil(ens, x0 + larg, x0 + larg + long, 8 + P.sortie);
        const n = normaliser(ens);
        return n;
      },
    };
    function normaliser(ens) {
      let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
      for (const [x, y] of ens.values()) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const n = new Map();
      for (const [x, y, s] of ens.values()) n.set((x - x0) + ',' + (y - y0), [x - x0, y - y0, s]);
      return { ens: n, l: x1 - x0 + 1, h: y1 - y0 + 1 };
    }
    function placer(b, tours) {
      const q = tours || 0, ll = q % 2 ? b.h : b.l, hh = q % 2 ? b.l : b.h;
      if (ll + 2 > l || hh + 2 > h) return false;
      for (let essai = 0; essai < 60; essai++) {
        const x = entre(1, l - ll - 1), y = entre(1, h - hh - 1);
        let libre = true;
        for (let j = Math.max(0, y - 2); libre && j < Math.min(h, y + hh + 2); j++) for (let i = Math.max(0, x - 2); i < Math.min(l, x + ll + 2); i++) if (pris[j * l + i]) { libre = false; break; }
        if (!libre) continue;
        for (let j = y; j < y + hh; j++) pris.fill(1, j * l + x, j * l + x + ll);
        for (const c of b.ens.values()) {
          let [u, v] = c;
          for (let r = 0, L2 = b.l, H2 = b.h; r < q; r++) { const t = u; u = H2 - 1 - v; v = t; const z = L2; L2 = H2; H2 = z; }
          cellules.push([x + u, y + v, c[2]]);
        }
        return true;
      }
      return false;
    }
    const aire = l * h;
    for (let k = 0; k < aire / 2600; k++) placer(batir.porte(), entre(0, 3));
    for (let k = 0; k < aire / 3000; k++) placer(batir.arbre(), entre(0, 3));
    for (let k = 0; k < aire / 1500; k++) placer(batir.avenue(), entre(0, 3));
    for (let k = 0; k < aire / 90; k++) placer(batir.manege(), entre(0, 3));
    return { id: 'ville', l, h, cellules, entrees: [], sorties: [], periode: C.periode, n: 0, bits: { A: [], B: [] } };
  };

  /* les montages proposés sur l'établi.
     monter(id, { A: [bits], B: [bits] }, { periode, n, sortie })
       → { l, h, cellules, entrees: [{nom, voie, x (tête du bit 0), y, pas}], sorties: [{nom, x, y, porte}], periode, n, bits } */
  C.liste = [
    { id: 'xou', nom: 'Porte OU exclusif', phrase: 'Un électron sort si une entrée, et une seule, en envoie un.' },
    { id: 'ou', nom: 'Porte OU', phrase: 'Une entrée suffit.' },
    { id: 'etnon', nom: 'Porte ET-NON', phrase: 'A passe, sauf si B arrive en même temps.' },
    { id: 'et', nom: 'Porte ET', phrase: 'Il faut les deux : A sans (A sans B).' },
    { id: 'demi', nom: 'Demi-additionneur', phrase: 'Il additionne deux chiffres binaires : une somme et une retenue.' },
    { id: 'diode', nom: 'Diode', phrase: 'Le courant passe dans un sens et s’arrête dans l’autre.' },
    { id: 'boucle', nom: 'Horloge en boucle', phrase: 'Un électron tourne et lance une impulsion à chaque tour.' },
  ];
  C.info = (id) => C.liste.find((c) => c.id === id) || null;

  C.monter = function (id, bits, o) {
    o = o || {};
    const P = o.periode || C.periode, n = o.n || 8, ens = new Map();
    const sortie = o.sortie || n * P + 8;
    bits = bits || {};
    const A = (bits.A || [1, 1, 0, 1, 0, 0, 1, 1]).slice(0, n), B = (bits.B || [1, 0, 0, 1, 1, 0, 1, 0]).slice(0, n);
    const voies = [A, B], noms = ['A', 'B'];
    const entrees = [], sorties = [];
    let h = 0, l = 0;

    if (id === 'diode') {
      const bande = n * P + 6, fin = bande + sortie;
      for (const [y, inv] of [[3, false], [9, true]]) {
        fil(ens, 1, fin, y); diode(ens, bande + 6, y, inv);
        electrons(ens, A, bande, y, P);
        entrees.push({ nom: inv ? 'à contresens' : 'dans le bon sens', voie: 'A', y, x: bande, pas: P });
        sorties.push({ nom: inv ? 'à contresens' : 'dans le bon sens', x: bande + 14, y });
      }
      h = 13; l = fin + 2;
    } else if (id === 'boucle') {
      /* une boucle rectangulaire (les coins se coupent en diagonale) et un fil qui s'en détache */
      const bx = 8, by = 3, lb = 12, hb = 7;
      for (let x = bx + 1; x < bx + lb - 1; x++) { poser(ens, x, by); poser(ens, x, by + hb - 1); }
      for (let y = by + 1; y < by + hb - 1; y++) { poser(ens, bx, y); poser(ens, bx + lb - 1, y); }
      const ys = by + 3;
      fil(ens, bx + lb, bx + lb + sortie, ys);
      diode(ens, bx + lb + 3, ys, false);
      poser(ens, bx + 4, by, 2); poser(ens, bx + 5, by, 1);
      sorties.push({ nom: 'impulsions', x: bx + lb + 8, y: ys });
      h = by + hb + 3; l = bx + lb + sortie + 3;
    } else {
      const portes = id === 'demi' ? [['xou', 'somme'], ['et', 'retenue']] : [[id, 'sortie']];
      const r = portes.some(([p]) => p === 'et') ? retrait() : 0;
      const bande = n * P + 6 + r, x0 = bande + 4;
      let y0 = 3;
      for (const [porte, nom] of portes) {
        const b = bloc(ens, porte, x0, y0);
        for (const e of b.entrees) {
          const y = y0 + e.dy, x = bande - 2 - (e.retrait ? r : 0);
          fil(ens, 1, x0 + e.jusqu - 1, y);
          diode(ens, bande, y, false);
          electrons(ens, voies[e.voie], x, y, P);
          entrees.push({ nom: noms[e.voie], voie: noms[e.voie], x, y, pas: P });
        }
        const ys = y0 + b.sortie;
        fil(ens, x0 + b.larg, x0 + b.larg + sortie - 1, ys);
        sorties.push({ nom, x: x0 + b.larg + 2, y: ys, porte });
        l = Math.max(l, x0 + b.larg + sortie + 2);
        y0 += b.haut + 3;
      }
      h = y0;
    }
    return { id, l, h, cellules: [...ens.values()], entrees, sorties, periode: P, n, bits: { A, B } };
  };

  /* le temps que met le premier bit pour atteindre chaque point de lecture : mesuré sur la référence, avec des
     impulsions seules, au lieu d'être recopié */
  const retards = new Map();
  C.retards = function (id, o) {
    o = o || {};
    const cle = [id, o.periode || C.periode, o.n || 8, o.sortie || 0].join('/');
    let r = retards.get(cle);
    if (r) return r;
    r = [];
    if (id !== 'boucle') {
      /* l'additionneur : le chiffre de poids 1 sort quand A vaut 1 et B vaut 0 */
      for (const [A, B] of id === 'add' ? [[[1], [0]]] : [[[1], [1]], [[1], [0]], [[0], [1]]]) {
        const m = id === 'add' ? C.additionneur({ A, B }, o) : C.monter(id, { A, B }, o), ref = LO.automate.reference({ l: m.l, h: m.h, regle: 'WireWorld', bord: 'mort' });
        const v = new Uint8Array(m.l * m.h);
        for (const [x, y, s] of m.cellules) v[y * m.l + x] = s;
        ref.ecrire(0, 0, m.l, m.h, v);
        const vu = [];
        for (let t = 1; t <= (id === 'add' ? 160 : m.l + 90); t++) {
          ref.pas(1);
          m.sorties.forEach((s, k) => { if (vu[k] === undefined && ref.un(s.x, s.y) === 1) vu[k] = t; });
          if (m.sorties.every((s, k) => vu[k] !== undefined)) break;
        }
        vu.forEach((t, k) => { if (r[k] === undefined) r[k] = t; });
        if (m.sorties.every((s, k) => r[k] !== undefined)) break;
      }
    }
    retards.set(cle, r);
    return r;
  };

  /* les composants qu'on pose à la main (bibliothèque du damier) : { id, nom, phrase, l, h, cellules } */
  /* ports : [x, y, dx, dy], la case d'un branchement et la direction dans laquelle le fil la prolonge */
  const portsPorte = (P) => [[0, P.entrees[0], -1, 0], [0, P.entrees[1], -1, 0], [P.art[0].length - 1, P.sortie, 1, 0]];
  C.composants = [
    { id: 'c-xou', nom: 'OU exclusif', phrase: 'Entrées à gauche, sortie à droite.', art: () => PORTES.xou.art, ports: portsPorte(PORTES.xou) },
    { id: 'c-ou', nom: 'OU', phrase: 'Entrées à gauche, sortie à droite.', art: () => PORTES.ou.art, ports: portsPorte(PORTES.ou) },
    { id: 'c-etnon', nom: 'ET-NON', phrase: 'En haut A, en bas B : sort A sans B.', art: () => PORTES.etnon.art, ports: portsPorte(PORTES.etnon) },
    { id: 'c-diode', nom: 'Diode', phrase: 'Passe de gauche à droite seulement.', art: () => ['.....##.....', '######.#####', '.....##.....'], ports: [[0, 1, -1, 0], [11, 1, 1, 0]] },
    { id: 'c-boucle', nom: 'Horloge', phrase: 'Un électron y tourne et lance des impulsions.', ports: [[17, 3, 1, 0]],
      cellules: () => { const t = []; for (let x = 1; x < 10; x++) t.push([x, 0, x === 3 ? 2 : x === 4 ? 1 : 3], [x, 6, 3]); for (let y = 1; y < 6; y++) t.push([0, y, 3], [10, y, 3]); for (let x = 11; x < 18; x++) t.push([x, 3, 3]); return t; } },
    { id: 'c-fil', nom: 'Fil droit', phrase: 'Vingt cases de cuivre.', art: () => ['####################'], ports: [[0, 0, -1, 0], [19, 0, 1, 0]] },
  ];
  C.composant = function (id) {
    const c = C.composants.find((x) => x.id === id);
    if (!c) return null;
    let cellules;
    if (c.cellules) cellules = c.cellules();
    else { const ens = new Map(); art(ens, c.art(), 0, 0); cellules = [...ens.values()]; }
    const r = LO.rle.rogner(cellules);
    return { id: c.id, nom: c.nom, phrase: c.phrase, l: r.l, h: r.h, cellules: r.cellules, ports: c.ports || [] };
  };
  /* la pièce et ses branchements, tournés ensemble (mêmes transformations que LO.rle.tourner) */
  C.tourner = function (f, quarts, miroir) {
    const t = LO.rle.tourner(f, quarts, miroir);
    let l = f.l, h = f.h, ports = (f.ports || []).map((p) => p.slice());
    if (miroir) ports = ports.map(([x, y, dx, dy]) => [l - 1 - x, y, -dx, dy]);
    for (let q = 0; q < ((quarts % 4) + 4) % 4; q++) { ports = ports.map(([x, y, dx, dy]) => [h - 1 - y, x, -dy, dx]); const z = l; l = h; h = z; }
    t.ports = ports;
    return t;
  };

  /* le carrousel : deux horloges de périodes différentes nourrissent une porte OU exclusif ; autour, des manèges.
     Rien ne s'arrête et rien n'est rejoué : tout est le mouvement des électrons. */
  C.carrousel = function () {
    const ens = new Map();
    function boucle(x, y, l, h, electronsA) {
      const tour = [];
      for (let i = x + 1; i < x + l - 1; i++) tour.push([i, y]);
      for (let j = y + 1; j < y + h - 1; j++) tour.push([x + l - 1, j]);
      for (let i = x + l - 2; i > x; i--) tour.push([i, y + h - 1]);
      for (let j = y + h - 2; j > y; j--) tour.push([x, j]);
      for (const [a, b] of tour) poser(ens, a, b);
      for (let k = 0; k < electronsA; k++) {
        const i = Math.floor((k * tour.length) / electronsA) + 1;
        poser(ens, tour[i % tour.length][0], tour[i % tour.length][1], 1); poser(ens, tour[i - 1][0], tour[i - 1][1], 2);
      }
    }
    /* la porte et ses deux horloges */
    const x0 = 40, y0 = 24;
    art(ens, PORTES.xou.art, x0, y0);
    boucle(x0 - 16, y0 - 3, 11, 7, 1); fil(ens, x0 - 5, x0 - 1, y0); diode(ens, x0 - 4, y0, false);
    boucle(x0 - 34, y0 + 3, 14, 7, 1); fil(ens, x0 - 20, x0 - 1, y0 + 6); diode(ens, x0 - 4, y0 + 6, false);
    fil(ens, x0 + 11, x0 + 34, y0 + 3);
    /* la sortie alimente un grand anneau par une diode */
    boucle(x0 + 35, y0, 16, 7, 0); diode(ens, x0 + 28, y0 + 3, false);
    /* les manèges */
    boucle(10, 2, 22, 9, 3); boucle(44, 3, 9, 9, 2); boucle(62, 4, 30, 6, 4);
    boucle(6, 42, 34, 8, 2); boucle(52, 40, 12, 12, 4); boucle(72, 42, 20, 7, 1);
    return { id: 'carrousel', l: 96, h: 54, cellules: [...ens.values()], entrees: [], sorties: [{ nom: 'sortie', x: x0 + 20, y: y0 + 3 }], periode: C.periode, n: 0, bits: { A: [], B: [] } };
  };

  /* ── horlogers : des mécanismes en cellules de Conway (B3/S23) ──
     Positions trouvées par recherche (verif-automates.mjs les rejoue) :
     le mangeur à (29, 15) du canon avale tout son flux ; un second canon en miroir, décalé de (45, -4) et en avance
     d'une génération, annihile le flux du premier : c'est une porte NON. */
  const H = (LO.horlogers = LO.horlogers || {});
  H.liste = [
    { id: 'canon', nom: 'Le canon', phrase: 'Toutes les trente générations, le canon lance un planeur. La ligne le marque au passage.' },
    { id: 'mangeur', nom: 'Le canon et le mangeur', phrase: 'Le mangeur avale chaque planeur et retrouve sa forme : après lui, plus rien ne passe.' },
    { id: 'porte-non', nom: 'La porte NON', phrase: 'Quand B tire, ses planeurs détruisent ceux de A : la sortie répond le contraire de B.' },
  ];
  /* monter('porte-non', { B: 1 }) → { cellules, lignes: [{nom, x, y, l, h}], l, h } — coordonnées locales.
     Le flux d'un canon descend en diagonale (x - y = 14) : chaque ligne de lecture est un carré posé sur ce trajet. */
  H.monter = function (id, o) {
    o = o || {};
    const M = LO.motifs, gun = M.forme('canon'), cells = gun.cellules.map(([x, y]) => [x, y, 1]);
    const mangeur = (dx, dy, mir) => { for (const [x, y] of M.forme('mangeur', 0, mir).cellules) cells.push([x + dx, y + dy, 1]); };
    if (id === 'canon') {
      mangeur(141, 127);   /* très loin : le flux s'arrête hors de l'écran au lieu de faire le tour du monde */
      return { id, l: 56, h: 44, cellules: cells, lignes: [{ nom: 'passages', x: 40, y: 26, l: 4, h: 4 }] };
    }
    if (id === 'mangeur') {
      mangeur(29, 15);
      return { id, l: 44, h: 32, cellules: cells, lignes: [{ nom: 'avant', x: 24, y: 10, l: 4, h: 4 }, { nom: 'après', x: 38, y: 24, l: 4, h: 4 }] };
    }
    if (id === 'porte-non') {
      const g2 = LO.automate.creux('B3/S23').poser(M.forme('canon', 0, true).cellules);
      g2.pas(1);
      for (const [x, y] of g2.cellules()) cells.push([x + 45, y - 4, 1]);
      mangeur(221, 207);
      const b = o.B === undefined ? 1 : o.B;
      const bouche = { x: 45 + 36 - 29 - 4, y: -4 + 15 };
      if (!b) mangeur(bouche.x, bouche.y, true);
      return { id, B: b, l: 81, h: 68, y0: -4, cellules: cells, lignes: [{ nom: 'sortie', x: 70, y: 56, l: 4, h: 4 }] };
    }
    throw new Error('mécanisme inconnu : ' + id);
  };
})(window.LO);

/* Voyages — briques/artifice · le modèle de pièce et son interprète
   Une pièce est une DESCRIPTION (données pures, sérialisables en JSON) ; cet interprète la fait tirer par la
   simulation. Le même modèle sert au magasin, au bac à sable, au spectacle et au futur compositeur.
   Schéma complet : NOTES.md, « Le modèle de pièce ».

   ARTIFICE_PIECES
     .preparer(S)                 déclare les recettes d'étoiles dans la simulation S
     .normaliser(def)             complète une description (valeurs par défaut), sans la modifier
     .tirer(S, piece, o)          met la pièce à feu ; o = placement et réglages (voir plus bas)
     .duree(piece, o)             durée approximative de l'allumage à la dernière étincelle (s)
     .premierEffet(piece, o)      temps de l'allumage au premier effet visible (s)
     .hauteur(calibre), .echelle(calibre)
     .ETOILES, .EFFETS, .TYPES, .FIGURES, .MOTIFS   les vocabulaires du schéma

   o (placement) : { x, y0, z (m), echelle (1 = vraie grandeur ; le bac à sable réduit), couleurs: [noms],
     calibre, hauteur, densite, silence, retard (s, en plus de la mèche), meche (bool : appliquer le retard de la mèche),
     pose() → { x, y, z, axe: [ax, ay, az], lacet } (pièce vivante : relue à chaque coup, elle peut basculer),
     rapport(evt) : { type: 'depart'|'explosion'|'coup'|'fin', x, y, z, energie } (pour la propagation) }
   Écrit pour Voyages ; géométries d'étoiles reprises de artifice-catalogue.js (lot 4). */
(function () {
  'use strict';
  const TAU = Math.PI * 2, rnd = Math.random;
  const ra = (a, b) => a + (b - a) * rnd();
  const pick = (a) => a[(rnd() * a.length) | 0];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  let C = null;
  const col = (k) => C.coul(k);
  const VK = 1.3;          // vitesse d'éjection → diamètre des gerbes (≈ 120 m pour 100 mm)
  const KC = 1.6;          // éclat des étoiles colorées (sels) par rapport au charbon
  const VIVES = ['rouge', 'vert', 'bleu', 'violet', 'orange', 'jaune', 'turquoise', 'pourpre', 'rose', 'citron', 'argent'];
  const ARC = ['rouge', 'orange', 'jaune', 'citron', 'vert', 'turquoise', 'bleu', 'violet', 'pourpre', 'rose'];

  // ───── le calibre règle tout : hauteur, vitesse d'éjection, nombre d'étoiles ─────
  const echelle = (cal) => Math.max(0.08, (cal || 100) / 100);
  const hauteur = (cal) => 145 * Math.pow(echelle(cal), 0.85);           // 25 mm ≈ 45 m ; 100 ≈ 145 ; 300 ≈ 360
  const vEject = (cal) => 70 * Math.pow(echelle(cal), 0.8);              // m/s (avant VK)
  const nEtoiles = (n, cal) => Math.max(8, Math.round(n * Math.pow(echelle(cal), 1.1)));
  // temps de vol d'une bombe jusqu'à son apogée (même modèle que la simulation : traînée quadratique 0,0016)
  const APO = []; (function () { for (let v0 = 10; v0 <= 200; v0 += 2) { let y = 0, v = v0, t = 0; const dt = 1 / 120; while (v > 0) { v -= (9.81 + 0.0016 * v * v) * dt; y += v * dt; t += dt; } APO.push([y, t]); } })();
  function tVol(h) { for (let k = 1; k < APO.length; k++) if (APO[k][0] >= h) { const a = APO[k - 1], b = APO[k], u = (h - a[0]) / (b[0] - a[0]); return (a[1] + (b[1] - a[1]) * u) * 0.96; } return APO[APO.length - 1][1]; }

  // ───── directions sur la sphère (spirale de Fibonacci tournée au hasard) ─────
  function directions(n, jit) {
    const out = new Float32Array(n * 3), ga = Math.PI * (3 - Math.sqrt(5));
    const a = rnd() * TAU, b = Math.acos(ra(-1, 1)), c = rnd() * TAU;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    for (let i = 0; i < n; i++) {
      let y = 1 - (i + 0.5) / n * 2; const r = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i;
      let x = Math.cos(th) * r, z = Math.sin(th) * r;
      if (jit) { x += ra(-jit, jit); y += ra(-jit, jit); z += ra(-jit, jit); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; }
      const x1 = x * ca - y * sa, y1 = x * sa + y * ca;
      const y2 = y1 * cb - z * sb, z2 = y1 * sb + z * cb;
      out[i * 3] = x1 * cc - z2 * sc; out[i * 3 + 1] = y2; out[i * 3 + 2] = x1 * sc + z2 * cc;
    }
    return out;
  }
  // repère d'une pièce : axe (haut de la pièce), côté (le plan de l'éventail), profondeur
  function repere(axe, lacet) {
    let ux = axe[0], uy = axe[1], uz = axe[2]; const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l;
    let sx = Math.cos(lacet || 0), sy = 0, sz = -Math.sin(lacet || 0);
    const d = sx * ux + sy * uy + sz * uz; sx -= d * ux; sy -= d * uy; sz -= d * uz;
    let ls = Math.hypot(sx, sy, sz);
    if (ls < 1e-3) { sx = 0; sy = 0; sz = 1; const d2 = uz; sx -= d2 * ux; sy -= d2 * uy; sz -= d2 * uz; ls = Math.hypot(sx, sy, sz) || 1; }
    sx /= ls; sy /= ls; sz /= ls;
    const px = uy * sz - uz * sy, py = uz * sx - ux * sz, pz = ux * sy - uy * sx;
    return { u: [ux, uy, uz], s: [sx, sy, sz], p: [px, py, pz] };
  }
  // direction à l'angle a (rad) de l'axe dans le plan de l'éventail, et b (rad) en profondeur
  function dirDans(R, a, b) {
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b || 0), sb = Math.sin(b || 0);
    return [(R.u[0] * ca + R.s[0] * sa) * cb + R.p[0] * sb, (R.u[1] * ca + R.s[1] * sa) * cb + R.p[1] * sb, (R.u[2] * ca + R.s[2] * sa) * cb + R.p[2] * sb];
  }

  // ───── les sortes d'étoiles (vocabulaire du champ « etoile » d'une couche) ─────
  // rec : recette de la simulation ; sel : couleur des sels (sinon charbon, corps noir t0 → t1) ; son : bruit associé
  const ETOILES = {
    nette:          { rec: 'pivoine', vie: [1.6, 2.1], taille: 2.0, eclat: 3.2, sel: true, nom: 'nettes' },
    trainee:        { rec: 'pivoine-trainee', vie: [1.8, 2.3], taille: 2.0, eclat: 3.2, sel: true, nom: 'à traînée' },
    chrysantheme:   { rec: 'chrysantheme', vie: [1.9, 2.5], taille: 2.0, eclat: 3.0, sel: true, couches: true, nom: 'à sillage d’or' },
    'chrys-argent': { rec: 'chrysantheme-argent', vie: [1.9, 2.5], taille: 2.0, eclat: 3.0, sel: true, couches: true, nom: 'à sillage d’argent' },
    'chrys-couleur': { rec: 'chrys-couleur', vie: [1.9, 2.4], taille: 2.0, eclat: 3.0, sel: true, couches: true, nom: 'à sillage coloré' },
    dahlia:         { rec: 'dahlia', vie: [2.2, 2.8], taille: 3.0, eclat: 4.0, sel: true, jit: 0.1, nom: 'grosses et lentes' },
    saule:          { rec: 'saule', vie: [4.6, 6.2], taille: 1.9, eclat: 2.6, t0: 2250, t1: 1450, jit: 0.06, nom: 'saule' },
    kamuro:         { rec: 'kamuro', vie: [4.0, 5.2], taille: 2.0, eclat: 3.0, t0: 2700, t1: 1500, jit: 0.04, nom: 'kamuro' },
    'kamuro-argent': { rec: 'kamuro-argent', vie: [3.6, 4.6], taille: 2.0, eclat: 3.0, t0: 3900, t1: 1900, jit: 0.04, nom: 'kamuro d’argent' },
    brocart:        { rec: 'brocart', vie: [3.0, 3.8], taille: 2.0, eclat: 3.0, t0: 2600, t1: 1500, nom: 'brocart' },
    pluie:          { rec: 'pluie', vie: [3.0, 4.6], taille: 1.5, eclat: 2.4, t0: 2200, t1: 1300, jit: 0.3, dv: 0.3, nom: 'pluie d’or' },
    'pluie-argent': { rec: 'pluie', vie: [2.6, 4.0], taille: 1.5, eclat: 2.4, t0: 3700, t1: 1800, jit: 0.3, dv: 0.3, nom: 'pluie d’argent' },
    palmier:        { rec: 'palmier', vie: [3.0, 3.6], taille: 3.4, eclat: 3.2, t0: 2500, t1: 1700, nom: 'palmes' },
    'queue-cheval': { rec: 'queue-cheval', vie: [4.4, 5.4], taille: 2.0, eclat: 2.8, t0: 2300, t1: 1450, nom: 'queue de cheval' },
    strobe:         { rec: 'strobe', vie: [2.6, 3.6], taille: 2.1, eclat: 4.2, sel: true, jit: 0.3, dv: 0.35, nom: 'strobes' },
    crepitant:      { rec: 'crepitant', vie: [1.0, 2.1], taille: 1.4, eclat: 1.6, t0: 2300, t1: 1700, jit: 0.25, dv: 0.4, son: 'crepite', nom: 'crépitantes' },
    crossette:      { rec: 'crossette', vie: [0.85, 1.05], taille: 2.4, eclat: 3.2, sel: true, jit: 0.12, son: 'pop', nom: 'crossettes' },
    paillettes:     { rec: 'paillette-etoile', vie: [1.8, 2.3], taille: 2.0, eclat: 3.0, sel: true, nom: 'à paillettes' },
    poisson:        { rec: 'poisson', vie: [2.6, 3.4], taille: 1.9, eclat: 3.2, sel: true, jit: 0.3, dv: 0.3, son: 'frisson', nom: 'poissons' },
    abeille:        { rec: 'abeille', vie: [2.4, 3.2], taille: 1.9, eclat: 3.4, sel: true, jit: 0.3, dv: 0.3, son: 'bourdon', nom: 'abeilles' },
    figure:         { rec: 'figure', vie: [1.8, 2.2], taille: 2.1, eclat: 3.6, sel: true, nom: 'figure' },
    tardive:        { rec: 'tardive', vie: [4.4, 5.6], taille: 2.1, eclat: 3.6, sel: true, nom: 'pointes colorées' },
    comete:         { rec: 'comete', vie: [2.0, 2.6], taille: 3.0, eclat: 3.0, t0: 2500, t1: 1600, nom: 'comètes' },
    mine:           { rec: 'mine-etoile', vie: [1.6, 2.4], taille: 2.0, eclat: 3.2, sel: true, nom: 'étoiles de mine' },
  };
  const EFFETS = ['sphere', 'anneau', 'figure', 'palmier', 'queue-cheval', 'bombettes', 'marron', 'eclair', 'cone', 'comete'];
  const TYPES = ['bombe', 'salve', 'fusee', 'chandelle', 'batterie', 'mine', 'comete', 'fontaine', 'rampe', 'cascade', 'roue', 'tourbillon', 'girandole', 'bengale', 'cierge', 'petard', 'chapelet', 'fumigene', 'lance'];
  const MOTIFS = ['droit', 'eventail', 'Z', 'W', 'V', 'alterne', 'tournant', 'aleatoire', 'croix'];

  // ───── figures planes (vitesse d'une étoile = son point de la courbe, rayon ≈ 1) ─────
  const FIGURES = {
    coeur: (t) => { const a = t * TAU; return [16 * Math.pow(Math.sin(a), 3) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + 0.1]; },
    etoile: (t) => { const k = t * 10, i = Math.floor(k), f = k - i;
      const P = (j) => { const r = j % 2 ? 0.42 : 1, a = Math.PI / 2 + j * TAU / 10; return [Math.cos(a) * r, Math.sin(a) * r]; };
      const A = P(i), B = P(i + 1); return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]; },
    smiley: (t) => { // visage : contour (60 %), deux yeux (12 %), sourire (28 %)
      if (t < 0.6) { const a = t / 0.6 * TAU; return [Math.cos(a), Math.sin(a)]; }
      if (t < 0.66) { const a = (t - 0.6) / 0.06 * TAU; return [-0.36 + Math.cos(a) * 0.1, 0.32 + Math.sin(a) * 0.12]; }
      if (t < 0.72) { const a = (t - 0.66) / 0.06 * TAU; return [0.36 + Math.cos(a) * 0.1, 0.32 + Math.sin(a) * 0.12]; }
      const a = Math.PI * (1.15 + (t - 0.72) / 0.28 * 0.7); return [Math.cos(a) * 0.6, -0.05 + Math.sin(a) * 0.55]; },
    papillon: (t) => { const a = t * TAU, r = Math.exp(Math.sin(a)) - 2 * Math.cos(4 * a) + Math.pow(Math.sin((2 * a - Math.PI) / 24), 5); return [Math.sin(a) * r / 3.2, Math.cos(a) * r / 3.2 - 0.15]; },
    trefle: (t) => { const a = t * TAU, r = Math.abs(Math.cos(2 * a)) * 0.75 + 0.25; return [Math.cos(a + Math.PI / 4) * r, Math.sin(a + Math.PI / 4) * r]; },
    spirale: (t) => { const a = t * TAU * 2.5, r = 0.15 + t * 0.85; return [Math.cos(a) * r, Math.sin(a) * r]; },
    carre: (t) => { const k = t * 4, i = Math.floor(k) % 4, f = k - Math.floor(k); const P = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]; return [(P[i][0] + (P[i + 1][0] - P[i][0]) * f) * 0.8, (P[i][1] + (P[i + 1][1] - P[i][1]) * f) * 0.8]; },
    lune: (t) => { const a = Math.PI * 0.25 + t * Math.PI * 1.5; if (t < 0.5) { const b = Math.PI * 0.25 + t * 2 * Math.PI * 1.5; return [Math.cos(b), Math.sin(b)]; } const b = Math.PI * 1.75 - (t - 0.5) * 2 * Math.PI * 1.5; return [0.45 + Math.cos(b) * 0.75, Math.sin(b) * 0.75]; },
  };

  // ───── figures tirées de tracés (des polylignes, comme les dessins laser de Lumière) ─────
  // la courbe parcourt les traits à vitesse constante : les étoiles s'y posent à intervalles égaux, sans trait de liaison
  function courbeDeTraces(traces) {
    const segs = []; let L = 0;
    for (const pl of traces || []) for (let i = 1; i < pl.length; i++) {
      const [ax, ay] = pl[i - 1], [bx, by] = pl[i], l = Math.hypot(bx - ax, by - ay);
      if (l > 1e-6) { segs.push([ax, ay, bx, by, L, l]); L += l; }
    }
    if (!segs.length) return FIGURES.coeur;
    return (t) => {
      const s = (((t % 1) + 1) % 1) * L; let a = 0, b = segs.length - 1;
      while (a < b) { const c = (a + b + 1) >> 1; if (segs[c][4] <= s) a = c; else b = c - 1; }
      const q = segs[a], f = Math.min(1, (s - q[4]) / q[5]); return [q[0] + (q[2] - q[0]) * f, q[1] + (q[3] - q[1]) * f];
    };
  }
  const poly = (n, r, rot, f) => { const p = []; for (let i = 0; i <= n; i++) { const a = (rot || 0) + i / n * TAU; const rr = f ? f(a) : r; p.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return p; };
  const etoileT = (n, int, rot) => { const p = []; for (let i = 0; i <= n * 2; i++) { const r = i % 2 ? int : 1, a = (rot || 0) + i / (n * 2) * TAU; p.push([Math.cos(a) * r, Math.sin(a) * r]); } return p; };
  // dessins d'après les familles des motifs laser de Lumière (tracés écrits ici)
  const TRACES = {
    'etoile-6': () => [etoileT(6, 0.5, 0)],
    'etoile-8': () => [etoileT(8, 0.55, Math.PI / 8), poly(8, 0.3, 0)],
    rosace: () => [poly(240, 0, 0, (a) => Math.cos(3 * a))],
    fleur: () => [poly(200, 0, 0, (a) => 0.62 + 0.38 * Math.cos(5 * a)), poly(24, 0.22, 0)],
    infini: () => { const p = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * TAU, d = 1 + Math.sin(a) * Math.sin(a); p.push([Math.cos(a) / d, Math.sin(a) * Math.cos(a) / d * 1.25]); } return [p]; },
    lissajous: () => { const p = []; for (let i = 0; i <= 220; i++) { const a = i / 220 * TAU; p.push([Math.sin(3 * a + Math.PI / 2) * 0.95, Math.sin(2 * a) * 0.8]); } return [p]; },
    atome: () => [0, 1, 2].map((k) => { const r = k * Math.PI / 3, p = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU, x = Math.cos(a), y = Math.sin(a) * 0.34; p.push([x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]); } return p; }).concat([poly(10, 0.08, 0)]),
    'soleil-rayons': () => [poly(36, 0.42, 0)].concat(Array.from({ length: 12 }, (_, k) => { const a = k * TAU / 12; return [[Math.cos(a) * 0.58, Math.sin(a) * 0.58], [Math.cos(a), Math.sin(a)]]; })),
    note: () => [poly(28, 0, 0, () => 0).map(([x, y], i, l) => { const a = i / (l.length - 1) * TAU; return [-0.32 + Math.cos(a) * 0.3, -0.62 + Math.sin(a) * 0.2]; }), [[-0.04, -0.6], [-0.04, 0.85], [0.42, 0.55], [0.42, 0.3]]],
    chevrons: () => [0, 0.32, 0.64].map((o) => [[-0.9 + o * 0.25, -0.7 + o], [0, 0.05 + o], [0.9 - o * 0.25, -0.7 + o]]),
    fleche: () => [[[-1, 0.22], [0.15, 0.22], [0.15, 0.7], [1, 0], [0.15, -0.7], [0.15, -0.22], [-1, -0.22], [-1, 0.22]]],
    vagues: () => [-0.5, 0, 0.5].map((o) => { const p = []; for (let i = 0; i <= 60; i++) { const x = -1 + i / 30; p.push([x, o + Math.sin(x * Math.PI * 2) * 0.16]); } return p; }),
  };
  for (const k in TRACES) FIGURES[k] = courbeDeTraces(TRACES[k]());

  // ───── le texte en étoiles : une petite police à traits (lettres sur une grille de 4 × 6, y vers le haut) ─────
  const POLICE = {
    A: '0,0 0,4 2,6 4,4 4,0|0,3 4,3', B: '0,0 0,6 3,6 4,5 3,3 0,3|3,3 4,2 4,1 3,0 0,0', C: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5', D: '0,0 0,6 2,6 4,4 4,2 2,0 0,0',
    E: '4,0 0,0 0,6 4,6|0,3 3,3', F: '0,0 0,6 4,6|0,3 3,3', G: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,3 2,3', H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '1,0 3,0|2,0 2,6|1,6 3,6',
    J: '0,1 1,0 3,0 4,1 4,6', K: '0,0 0,6|4,6 0,2|1,3 4,0', L: '0,6 0,0 4,0', M: '0,0 0,6 2,3 4,6 4,0', N: '0,0 0,6 4,0 4,6', O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0',
    P: '0,0 0,6 3,6 4,5 4,4 3,3 0,3', Q: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0|2,2 4,0', R: '0,0 0,6 3,6 4,5 4,4 3,3 0,3|2,3 4,0', S: '4,5 3,6 1,6 0,5 0,4 1,3 3,3 4,2 4,1 3,0 1,0 0,1',
    T: '0,6 4,6|2,6 2,0', U: '0,6 0,1 1,0 3,0 4,1 4,6', V: '0,6 2,0 4,6', W: '0,6 1,0 2,3 3,0 4,6', X: '0,0 4,6|0,6 4,0', Y: '0,6 2,3 4,6|2,3 2,0', Z: '0,6 4,6 0,0 4,0',
    0: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0|0,1 4,5', 1: '1,5 2,6 2,0|1,0 3,0', 2: '0,5 1,6 3,6 4,5 4,4 0,0 4,0', 3: '0,5 1,6 3,6 4,5 4,4 3,3 1,3|3,3 4,2 4,1 3,0 1,0 0,1',
    4: '3,0 3,6 0,2 4,2', 5: '4,6 0,6 0,3 3,3 4,2 4,1 3,0 0,0', 6: '4,5 3,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2 3,3 0,3', 7: '0,6 4,6 1,0', 8: '1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3 1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3', 9: '0,1 1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,4 1,3 4,3',
    '!': '2,6 2,2|2,0.4 2,0', '?': '0,5 1,6 3,6 4,5 4,4 2,3 2,2|2,0.4 2,0', '-': '1,3 3,3', '.': '2,0 2,0.4', "'": '2,6 2,4', '+': '0,3 4,3|2,1 2,5',
    '♥': '2,0 0,3 0,5 1,6 2,5 3,6 4,5 4,3 2,0', '&': '4,0 1,4 1,5 2,6 3,5 3,4 0,2 0,1 1,0 2,0 4,2',
  };
  function traitsTexte(texte) {
    const t = String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim().slice(0, 16) || '♥';
    const glyphes = [...t], pas = 5.6, larg = glyphes.length * pas - 1.6, ech = Math.min(1.9 / larg, 0.95 / 6), x0 = -larg * ech / 2, y0 = -3 * ech, traits = [];
    glyphes.forEach((g, i) => {
      const def = POLICE[g]; if (!def) return;
      for (const tr of def.split('|')) traits.push(tr.split(' ').map((p) => { const [a, b] = p.split(',').map(Number); return [x0 + (i * pas + a) * ech, y0 + b * ech]; }));
    });
    return traits;
  }

  // ───── recettes ─────
  function preparer(S) {
    C = window.ARTIFICE_COULEURS;
    const R = S.recette;
    R('pivoine', { drag: 0.5, qdrag: 0.0075, grav: 0.85, pers: 0, scint: 0.12, fondu: 0.35, terne: 0.25 });
    R('pivoine-trainee', { drag: 0.5, qdrag: 0.0075, grav: 0.85, pers: 1, scint: 0.1, fondu: 0.35, terne: 0.25 });
    R('figure', { drag: 0.5, qdrag: 0.0075, grav: 0.6, pers: 0, scint: 0.08, fondu: 0.3, terne: 0.15, montee: 0.06 });
    R('dahlia', { drag: 0.45, qdrag: 0.008, grav: 0.8, pers: 1, fondu: 0.3, terne: 0.15, sillage: 'sillage-couleur', taux: 18, couleurSil: 1, vieSil: 0.5, eclSil: 0.35 });
    R('chrysantheme', { drag: 0.45, qdrag: 0.007, grav: 0.85, pers: 1, fondu: 0.35, terne: 0.2, sillage: 'sillage-or', taux: 42, vieSil: 0.75, tSil: 2300, herit: 0.12 });
    R('chrysantheme-argent', { drag: 0.45, qdrag: 0.007, grav: 0.85, pers: 1, fondu: 0.35, terne: 0.2, sillage: 'sillage-argent', taux: 40, vieSil: 0.55, tSil: 3800, eclSil: 0.5, herit: 0.12 });
    R('chrys-couleur', { drag: 0.45, qdrag: 0.007, grav: 0.85, pers: 1, fondu: 0.35, terne: 0.2, sillage: 'sillage-couleur', taux: 38, couleurSil: 1, vieSil: 0.6, eclSil: 0.45, herit: 0.12 });
    R('saule', { drag: 0.6, qdrag: 0.012, grav: 0.75, vent: 0.45, pers: 1, mode: 'charbon', fondu: 0.35, terne: 0, montee: 0.06, sillage: 'sillage-saule', taux: 32, vieSil: 3.4, tSil: 2150, eclSil: 0.6, taiSil: 0.65, herit: 0.06 });
    R('kamuro', { drag: 0.65, qdrag: 0.013, grav: 0.65, vent: 0.45, pers: 1, mode: 'charbon', fondu: 0.3, terne: 0, montee: 0.05, scint: 0.25, sillage: 'sillage-saule', taux: 36, vieSil: 2.7, tSil: 2700, eclSil: 0.65, taiSil: 0.65, herit: 0.06 });
    R('kamuro-argent', { drag: 0.65, qdrag: 0.013, grav: 0.65, vent: 0.45, pers: 1, mode: 'charbon', fondu: 0.3, terne: 0, montee: 0.05, scint: 0.35, sillage: 'sillage-argent', taux: 34, vieSil: 2.0, tSil: 3900, eclSil: 0.6, taiSil: 0.6, herit: 0.06 });
    R('queue-comete', { drag: 2.2, qdrag: 0.02, grav: 0.45, vent: 0.7, pers: 1, mode: 'charbon', montee: 0.02, fondu: 0.6, terne: 0, vSil: 4.5, prio: 0 });
    R('pluie', { drag: 0.7, qdrag: 0.013, grav: 0.65, vent: 0.45, pers: 1, mode: 'charbon', fondu: 0.3, terne: 0, montee: 0.05, scint: 0.4, sillage: 'sillage-saule', taux: 24, vieSil: 2.6, tSil: 2400, eclSil: 0.6, taiSil: 0.6, herit: 0.06 });
    R('brocart', { drag: 0.6, qdrag: 0.011, grav: 0.55, vent: 0.4, pers: 1, mode: 'charbon', fondu: 0.35, terne: 0, scint: 0.3, sillage: 'paillette', taux: 46, vieSil: 1.1, tSil: 2900, eclSil: 0.7, taiSil: 0.7, herit: 0.05 });
    R('palmier', { drag: 0.35, qdrag: 0.006, grav: 1.5, vent: 0.3, pers: 1, mode: 'charbon', fondu: 0.35, terne: 0, sillage: 'sillage-or', taux: 120, vieSil: 1.3, tSil: 2500, eclSil: 0.55, taiSil: 0.8, herit: 0.1 });
    R('queue-cheval', { drag: 0.35, qdrag: 0.004, grav: 1.05, vent: 0.4, pers: 1, mode: 'charbon', fondu: 0.4, terne: 0, sillage: 'sillage-saule', taux: 36, vieSil: 1.6, tSil: 2250, eclSil: 0.5, herit: 0.1 });
    R('paillette-etoile', { drag: 0.6, qdrag: 0.014, grav: 0.7, pers: 1, fondu: 0.3, terne: 0.1, sillage: 'paillette', taux: 55, vieSil: 0.9, tSil: 3000, eclSil: 0.75, taiSil: 0.7, herit: 0.08 });
    R('strobe', { drag: 0.6, qdrag: 0.012, grav: 0.55, pers: 0, mode: 'strobe', freq: 9, fondu: 0.15, terne: 0 });
    R('crepitant', { drag: 0.8, qdrag: 0.02, grav: 0.6, pers: 1, mode: 'charbon', fondu: 0.15, terne: 0, fin: 'pop', sillage: 'sillage-or', taux: 10, vieSil: 0.4 });
    R('crossette', { drag: 0.5, qdrag: 0.01, grav: 0.8, pers: 1, fondu: 0.08, terne: 0, fin: 'crossette', sillage: 'sillage-or', taux: 34, vieSil: 0.6 });
    R('poisson', { drag: 0.7, qdrag: 0.015, grav: 0.35, pers: 1, mode: 'poisson', fondu: 0.3, terne: 0.1, sillage: 'sillage-argent', taux: 22, vieSil: 0.45, tSil: 3600 });
    R('abeille', { drag: 0.8, qdrag: 0.015, grav: 0.25, pers: 1, mode: 'abeille', fondu: 0.25, terne: 0, sillage: 'sillage-argent', taux: 30, vieSil: 0.35, tSil: 3900 });
    R('comete', { drag: 0.12, qdrag: 0.002, grav: 1, pers: 1, mode: 'charbon', fondu: 0.25, terne: 0, sillage: 'sillage-or', taux: 160, vieSil: 1.0, tSil: 2500, eclSil: 0.5, herit: 0.12 });
    R('comete-couleur', { drag: 0.15, qdrag: 0.003, grav: 1, pers: 1, fondu: 0.25, terne: 0.1, sillage: 'sillage-couleur', taux: 110, couleurSil: 1, vieSil: 0.7, eclSil: 0.45, herit: 0.12 });
    R('tardive', { drag: 0.6, qdrag: 0.012, grav: 0.75, vent: 0.45, pers: 1, mode: 'tardive', fondu: 0.3, terne: 0, montee: 0.02 });
    R('fontaine-etincelle', { drag: 0.55, qdrag: 0.012, grav: 1, vent: 0.5, pers: 1, mode: 'charbon', fondu: 0.5, terne: 0, montee: 0.01, scint: 0.35, prio: 0 });
    R('fontaine-couleur', { drag: 0.6, qdrag: 0.012, grav: 0.9, vent: 0.5, pers: 1, fondu: 0.45, terne: 0.2, montee: 0.01, scint: 0.25, prio: 0 });
    R('fontaine-crepite', { drag: 0.7, qdrag: 0.014, grav: 0.9, vent: 0.5, pers: 1, mode: 'charbon', fondu: 0.2, terne: 0, montee: 0.01, fin: 'pop', pFin: 0.35, prio: 0 });
    R('cascade-etincelle', { drag: 0.5, qdrag: 0.02, grav: 1, vent: 0.7, pers: 1, mode: 'charbon', fondu: 0.4, terne: 0, montee: 0.02, scint: 0.4, prio: 0 });
    R('soleil-etincelle', { drag: 1.6, qdrag: 0.03, grav: 0.6, vent: 0.4, pers: 1, mode: 'charbon', fondu: 0.5, terne: 0, montee: 0.01, prio: 0 });
    R('soleil-couleur', { drag: 1.6, qdrag: 0.03, grav: 0.6, vent: 0.4, pers: 1, fondu: 0.5, terne: 0.2, montee: 0.01, prio: 0 });
    R('cierge-etincelle', { drag: 3.5, qdrag: 0.05, grav: 0.3, vent: 0.3, pers: 0, mode: 'charbon', fondu: 0.3, terne: 0, montee: 0.001, fin: 'crossette', pFin: 0.0, prio: 0 });
    R('boule-chandelle', { drag: 0.3, qdrag: 0.004, grav: 1, pers: 1, fondu: 0.2, terne: 0.1, sillage: 'sillage-or', taux: 30, vieSil: 0.5 });
    R('flamme-bengale', { drag: 0.8, qdrag: 0, grav: -0.05, vent: 0.3, pers: 0, montee: 0.06, fondu: 0.6, terne: 0.3, scint: 0.4, prio: 2 });
    R('flamme-lance', { drag: 0, qdrag: 0, grav: 0, vent: 0, pers: 0, montee: 0.15, fondu: 0.3, terne: 0, scint: 0.35, prio: 2 });
    R('mine-etoile', { drag: 0.45, qdrag: 0.01, grav: 1, pers: 1, fondu: 0.3, terne: 0.1, sillage: 'sillage-or', taux: 26, vieSil: 0.55 });
    R('debris', { drag: 1.2, qdrag: 0.03, grav: 1, vent: 0.3, pers: 1, mode: 'charbon', fondu: 0.4, terne: 0, montee: 0.001, prio: 0 });
  }

  // ───── géométries d'éclatement ─────
  // une sphère d'étoiles : p = { n, v, rec, c (rgb ou liste de rgb), c2, tch, vie:[a,b], taille, eclat, jit, dv, haut, couches, vx, vy, vz }
  function sphere(S, x, y, z, g, p) {
    const n = Math.max(6, Math.round(p.n * S.densite)), d = directions(n, p.jit != null ? p.jit : 0.04);
    const rec = S.rec(p.rec), dv = p.dv != null ? p.dv : 0.06;
    const cs = Array.isArray(p.c[0]) ? p.c : [p.c];
    const cs2 = p.c2 ? (Array.isArray(p.c2[0]) ? p.c2 : [p.c2]) : null;
    const ec = (p.eclat || 3) * (S.recettes[rec].mode === 2 ? 1 : KC);
    for (let i = 0; i < n; i++) {
      const v = VK * p.v * (1 + ra(-dv, dv)) * (p.couches ? [0.82, 1, 1.12][i % 3] : 1);
      const dx = d[i * 3]; let dy = d[i * 3 + 1]; const dz = d[i * 3 + 2];
      if (p.haut && dy < 0) dy = -dy * 0.6;
      S.etoile(rec, x, y, z, dx * v + (p.vx || 0), dy * v + (p.vy || 0), dz * v + (p.vz || 0),
        ra(p.vie[0], p.vie[1]), p.taille || 1.8, ec, cs[i % cs.length], cs2 ? cs2[i % cs2.length] : null,
        p.tch != null ? p.tch + ra(-0.04, 0.04) : 2, g, p.t0, p.t1);
    }
    return n;
  }
  // un anneau dans un plan incliné (jamais vu par la tranche)
  function anneau(S, x, y, z, g, p) {
    const n = Math.max(8, Math.round(p.n * Math.min(1, S.densite * 1.15)));
    const th = p.incl != null ? p.incl : ra(0.25, 0.8), ph = p.azim != null ? p.azim : rnd() * TAU;
    const nx = Math.sin(th) * Math.cos(ph), ny = Math.sin(th) * Math.sin(ph), nz = -Math.cos(th);
    let ux = -nz, uz = nx; const uy = 0; const lu = Math.hypot(ux, uy, uz) || 1; ux /= lu; uz /= lu;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const rec = S.rec(p.rec), a0 = rnd() * TAU, cs = Array.isArray(p.c[0]) ? p.c : [p.c];
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * TAU, c = Math.cos(a), s = Math.sin(a), v = VK * p.v * (1 + ra(-0.025, 0.025));
      S.etoile(rec, x, y, z, (ux * c + vx * s) * v, (uy * c + vy * s) * v, (uz * c + vz * s) * v,
        ra(p.vie[0], p.vie[1]), p.taille || 1.8, (p.eclat || 3) * KC, cs[i % cs.length], p.c2 || null, p.tch != null ? p.tch : 2, g);
    }
  }
  // une figure plane tournée vers l'œil (±20°)
  function figure(S, x, y, z, g, p, courbe) {
    const n = Math.max(16, Math.round(p.n * Math.min(1, S.densite * 1.2)));
    const tilt = p.tilt != null ? p.tilt : ra(-0.35, 0.35), roul = p.roulis != null ? p.roulis : ra(-0.2, 0.2), rec = S.rec(p.rec);
    const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roul), sr = Math.sin(roul), cs = Array.isArray(p.c[0]) ? p.c : [p.c];
    for (let i = 0; i < n; i++) {
      const [a, b] = courbe(i / n);
      const qx = a * cr - b * sr, qy = a * sr + b * cr;
      const v = VK * p.v * (1 + ra(-0.02, 0.02));
      S.etoile(rec, x, y, z, qx * ct * v, qy * v, qx * st * v, ra(p.vie[0], p.vie[1]), p.taille || 1.8, (p.eclat || 3) * KC, cs[i % cs.length], p.c2 || null, p.tch != null ? p.tch : 2, g);
    }
  }
  // la fumée d'un éclat : un nuage de la forme de la gerbe
  function fumeeEclat(S, x, y, z, R, k, chaud) {
    const nb = Math.round((6 + 10 * Math.min(k, 2)) * Math.min(1.2, S.fumeeDensite));
    for (let i = 0; i < nb; i++) {
      const u = Math.acos(ra(-1, 1)), a = rnd() * TAU, r = R * Math.pow(rnd(), 0.6) * 0.75;
      const dx = Math.sin(u) * Math.cos(a), dy = Math.cos(u), dz = Math.sin(u) * Math.sin(a);
      S.fumee(x + dx * r, y + dy * r, z + dz * r, R * ra(0.12, 0.22), ra(12, 22), 0.07 * Math.min(k, 1.6), dx * R * 0.03, 0.4 + dy * R * 0.02, dz * R * 0.03, chaud);
    }
    S.fumee(x, y, z, R * 0.16, ra(10, 16), 0.1 * Math.min(k, 1.6), 0, 0.5, 0, 1);
  }
  // l'éclair de la charge (lumière brève) et la fumée
  function charge(S, x, y, z, g, c, I, R, k) {
    S.flash(g, x, y, z, c, I, 0.1);
    S.etoile(S.rec('eclair'), x, y, z, 0, 0, 0, 0.1, 9 * Math.sqrt(k || 1), I * 0.5, col('blanc'), null, 2, g);
    fumeeEclat(S, x, y, z, R, k || 1, 0.8);
  }
  const son = (S, type, x, y, z, p) => { if (S.son && !S.silence) S.son(type, x, y, z, p || {}); };

  // ───── couleurs ─────
  function teintes(piece, o) {
    const cs = (o && o.couleurs && o.couleurs.length ? o.couleurs : piece.couleurs) || ['or'];
    return cs.map((c) => (c === 'hasard' ? pick(VIVES) : c));
  }
  // la couleur d'une couche : index dans les couleurs choisies, nom, « melange », « arcenciel » → nom ou liste de noms
  function nomsCouleur(spec, cs, defaut) {
    if (spec == null) spec = defaut != null ? defaut : 0;
    if (typeof spec === 'number') return cs[spec % cs.length] || cs[0];
    if (spec === 'melange') return cs.length > 1 ? cs.slice() : [cs[0], pick(VIVES)];
    if (spec === 'arcenciel') return ARC.slice();
    return spec;
  }
  const rgb = (noms) => (Array.isArray(noms) ? noms.map(col) : col(noms));
  const eclatSel = (noms) => { const l = Array.isArray(noms) ? noms : [noms]; let s = 0; for (const k of l) s += (C.SELS[k] ? C.SELS[k].eclat : 1); return s / l.length; };

  // ───── une couche à un point d'éclatement ─────
  // k : échelle du calibre ; E : échelle du monde (bac à sable) ; v0 : vitesse de la pièce au point d'éclatement
  function couche(S, cc, x, y, z, g, k, E, cs, v0, piece, o) {
    const eff = cc.effet || 'sphere', et = ETOILES[cc.etoile || (eff === 'anneau' || eff === 'figure' ? 'figure' : 'nette')] || ETOILES.nette;
    const nomC = nomsCouleur(cc.couleur, cs, 0);
    const nomC2 = cc.changement != null || cc.couleur2 != null ? nomsCouleur(cc.couleur2 != null ? cc.couleur2 : 1, cs, 1) : null;
    const vitesse = vEject(piece.calibre) * (cc.vitesse || 1) * E;
    const n = nEtoiles(cc.n || 120, piece.calibre) * (o.densite || 1);
    const vie = cc.vie || et.vie, taille = (cc.taille || 1) * et.taille * Math.min(1.25, 0.75 + 0.25 * Math.sqrt(k));
    const eclat = (cc.eclat || 1) * et.eclat * (et.sel ? eclatSel(nomC) : 1);
    const base = { n, v: vitesse, rec: et.rec, c: rgb(nomC), c2: nomC2 ? rgb(nomC2) : null, tch: cc.changement != null ? cc.changement : (et.rec === 'tardive' ? 0.72 : null),
      vie, taille, eclat, jit: cc.jit != null ? cc.jit : et.jit, dv: cc.dv != null ? cc.dv : et.dv, t0: et.t0, t1: et.t1, couches: et.couches, haut: cc.demi,
      vx: (v0 ? v0[0] : 0) * 0.15, vy: (v0 ? v0[1] : 0) * 0.15, vz: (v0 ? v0[2] : 0) * 0.15 };
    if (cc.etoile === 'crossette' && !nomC2) base.c2 = col('or');
    if (eff === 'sphere') sphere(S, x, y, z, g, base);
    else if (eff === 'anneau') {
      const nb = cc.nb || 1, az = rnd() * TAU;
      for (let j = 0; j < nb; j++) anneau(S, x, y, z, g, Object.assign({}, base, { n: Math.round((cc.n || 64) * Math.min(1.5, Math.sqrt(k)) * (o.densite || 1)), incl: cc.incl != null ? cc.incl : (nb > 1 ? 0.75 : null), azim: nb > 1 ? az + j * Math.PI / nb : cc.azim, c: nb > 1 && Array.isArray(base.c[0]) ? base.c[j % base.c.length] : base.c }));
    } else if (eff === 'figure') {
      // une figure du magasin, des tracés donnés (cc.traces), ou un texte (cc.texte : celui du placement, sinon de la pièce)
      let f = FIGURES[cc.figure] || FIGURES.coeur, nf = cc.n || 80;
      if (cc.traces) f = courbeDeTraces(cc.traces);
      else if (cc.texte) { const tx = (o && o.texte) || piece.texte || 'VOYAGES', tr = traitsTexte(tx); f = courbeDeTraces(tr); nf = Math.min(560, Math.max(nf, 30 * [...String(tx)].length)); }
      figure(S, x, y, z, g, Object.assign({}, base, { n: Math.round(nf * (o.densite || 1)), v: base.v * 0.85, roulis: cc.texte ? 0 : undefined, tilt: cc.texte ? ra(-0.1, 0.1) : undefined }), f);
    } else if (eff === 'palmier') {
      const nb = Math.round((cc.n || 9) + 2 * k), rec = S.rec('palmier'), c = cc.couleur != null && nomC !== 'or' ? rgb(nomC) : col('or');
      for (let i = 0; i < nb; i++) {
        const a = i / nb * TAU + ra(-0.12, 0.12), el = ra(0.05, 0.9), v = base.v * 1.05 * ra(0.92, 1.05);
        const dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el) * 0.55;
        S.etoile(rec, x, y, z, dx * v, dy * v + 8 * E, dz * v, ra(3.0, 3.6), 3.4 * (cc.taille || 1), 3.2, Array.isArray(c[0]) ? c[i % c.length] : c, null, 2, g, nomC === 'argent' ? 3700 : 2500, 1700);
      }
    } else if (eff === 'queue-cheval') {
      const nb = Math.round(n * 0.6 * S.densite), rec = S.rec('queue-cheval');
      for (let i = 0; i < nb; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.3, v = base.v * ra(0.9, 1.25);
        S.etoile(rec, x, y, z, Math.cos(a) * r * v, v * ra(0.8, 1), Math.sin(a) * r * v * 0.6, ra(4.4, 5.4), 2.0, 2.8, col('or'), null, 2, g, 2300, 1450); }
    } else if (eff === 'cone') {      // mine : un cône d'étoiles le long de l'axe de la pièce
      const R = o.R || { u: [0, 1, 0], s: [1, 0, 0], p: [0, 0, 1] }, ouv = cc.ouverture || 0.32, rec = S.rec(et.rec), cl = Array.isArray(base.c[0]) ? base.c : [base.c];
      const nb = Math.round(n * S.densite);
      for (let i = 0; i < nb; i++) {
        const d = dirDans(R, ra(-ouv, ouv), ra(-ouv * 0.7, ouv * 0.7)), v = base.v * ra(0.65, 1.05);
        S.etoile(rec, x, y, z, d[0] * v, d[1] * v, d[2] * v, ra(vie[0], vie[1]), taille, eclat * (et.sel ? KC : 1), i % 4 === 3 && et.sel ? col('or') : cl[i % cl.length], base.c2, base.tch != null ? base.tch : 2, g, et.t0, et.t1);
      }
    } else if (eff === 'comete') {
      const c = rgb(nomC), R = o.R || { u: [0, 1, 0] };
      const v = base.v; S.etoile(S.rec(nomC === 'or' || nomC === 'argent' ? 'comete' : 'comete-couleur'), x, y, z, R.u[0] * v, R.u[1] * v, R.u[2] * v, ra(vie[0], vie[1]), 3.2, 3.4, Array.isArray(c[0]) ? c[0] : c, null, 2, g, nomC === 'argent' ? 3700 : 2500, 1600);
    } else if (eff === 'marron') {
      S.flash(g, x, y, z, col('blanc'), 60 * k, 0.07);
      S.etoile(S.rec('eclair'), x, y, z, 0, 0, 0, 0.14, 26 * Math.sqrt(k), 70 * Math.sqrt(k), col('blanc'), null, 2, g);
      sphere(S, x, y, z, g, { n: 60 * Math.sqrt(k), v: 70 * Math.sqrt(k) * E, rec: 'chrysantheme-argent', c: col('argent'), vie: [0.3, 0.6], taille: 1.4, eclat: 3 });
      fumeeEclat(S, x, y, z, 30 * Math.sqrt(k) * E, 1.6, 1);
    } else if (eff === 'eclair') {
      S.flash(g, x, y, z, rgb(Array.isArray(nomC) ? nomC[0] : nomC), 20 * k, 0.08);
      S.etoile(S.rec('eclair'), x, y, z, 0, 0, 0, 0.12, 18 * Math.sqrt(k), 40 * k, col('blanc'), null, 2, g);
    } else if (eff === 'bombettes') {  // bombe de bombes : de petites bombes lancées tout autour, qui éclatent à leur tour
      const sub = cc.sous || { couches: [{ effet: 'sphere', etoile: 'nette', n: 55, couleur: 'melange' }] };
      const nb = cc.n || 7, d = directions(nb, 0.15), vv = vEject(piece.calibre) * (cc.vitesse || 0.5) * E;
      const csSub = cc.couleur != null ? [].concat(nomsCouleur(cc.couleur, cs, 0)) : cs;
      const kSub = (sub.calibre || piece.calibre * 0.35) / 100;
      for (let i = 0; i < nb; i++) {
        const cI = csSub[i % csSub.length];
        S.projectile({ x, y, z, vx: d[i * 3] * vv, vy: d[i * 3 + 1] * vv + 6 * E, vz: d[i * 3 + 2] * vv, fuse: ra((cc.retard || [0.9, 1.3])[0], (cc.retard || [0.9, 1.3])[1]), qb: 0.01, queue: S.rec('queue-or'), taux: 40, tete: 1.6,
          styleSon: 'petit', eclat(S, x2, y2, z2, g2) {
            charge(S, x2, y2, z2, g2, col(Array.isArray(cI) ? cI[0] : cI), 3 * kSub * 3, 22 * kSub * 2.5 * E, kSub * 1.2);
            const pSub = { calibre: sub.calibre || piece.calibre * 0.35 };
            for (const c2 of sub.couches) couche(S, c2, x2, y2, z2, g2, kSub, E, [cI], null, pSub, o);
          } });
      }
    }
    if (et.son && cc.effet !== 'marron') {
      if (et.son === 'crepite') son(S, 'crepite', x, y, z, { n: Math.min(220, n), t0: vie[0], t1: vie[1] });
      else if (et.son === 'frisson' || et.son === 'bourdon') son(S, et.son, x, y, z, { duree: vie[1] * 0.8 });
    }
  }

  // ───── normalisation : valeurs par défaut, sans modifier la description ─────
  const DEF_TYPE = {
    bombe: { calibre: 100, queue: 'discrete', meche: { retard: 0.2, expo: 0.25 } },
    salve: { calibre: 75, coups: 5, cadence: 0.35, queue: 'discrete', meche: { retard: 2, expo: 0.5 } },
    fusee: { calibre: 50, queue: 'or', meche: { retard: 2.5, expo: 0.6 } },
    chandelle: { calibre: 25, coups: 8, cadence: 0.55, meche: { retard: 3, expo: 0.6 } },
    batterie: { calibre: 25, coups: 25, cadence: 0.22, eventail: { motif: 'droit', angle: 0 }, meche: { retard: 4, expo: 0.55 } },
    mine: { calibre: 50, meche: { retard: 2, expo: 0.5 } },
    comete: { calibre: 50, meche: { retard: 2, expo: 0.5 } },
    fontaine: { calibre: 50, duree: 10, meche: { retard: 3, expo: 0.7 } },
    rampe: { calibre: 50, duree: 12, meche: { retard: 1, expo: 0.6 } },
    cascade: { calibre: 50, duree: 14, meche: { retard: 1, expo: 0.4 } },
    roue: { calibre: 50, duree: 9, meche: { retard: 2.5, expo: 0.6 } },
    tourbillon: { calibre: 30, duree: 6, meche: { retard: 2, expo: 0.8 } },
    girandole: { calibre: 40, duree: 4, meche: { retard: 2, expo: 0.7 } },
    bengale: { calibre: 30, duree: 14, meche: { retard: 1.5, expo: 0.8 } },
    cierge: { calibre: 10, duree: 40, meche: { retard: 1, expo: 1 } },
    petard: { calibre: 20, meche: { retard: 2, expo: 0.9 } },
    chapelet: { calibre: 15, coups: 40, meche: { retard: 2, expo: 0.9 } },
    fumigene: { calibre: 40, duree: 20, meche: { retard: 1.5, expo: 0.6 } },
    lance: { calibre: 30, duree: 22, meche: { retard: 1, expo: 0.5 } },
  };
  function normaliser(def) {
    const t = DEF_TYPE[def.type] ? def.type : 'bombe';
    const d = DEF_TYPE[t];
    const p = Object.assign({ type: t, couleurs: ['or'], choix: 1, couches: [], densite: 1, puissance: 1 }, d, def);
    p.meche = Object.assign({}, d.meche, def.meche || {});
    if (d.eventail || def.eventail) p.eventail = Object.assign({ motif: 'droit', angle: 0 }, d.eventail || {}, def.eventail || {});
    if (!p.corps) p.corps = corpsParDefaut(p);
    return p;
  }
  // l'allure au sol (bac à sable, vignettes) : forme et dimensions en mètres
  function corpsParDefaut(p) {
    const k = echelle(p.calibre);
    switch (p.type) {
      case 'bombe': case 'salve': return { forme: 'mortier', h: 0.25 + 0.9 * k, l: 0.06 + 0.32 * k, teinte: '#3c4048' };
      case 'fusee': return { forme: 'fusee', h: 0.9 + k * 0.8, l: 0.05 + 0.05 * k, teinte: '#b8432f' };
      case 'chandelle': return { forme: 'tube', h: 0.45 + 0.6 * k, l: 0.03 + 0.06 * k, teinte: '#2f6db5' };
      case 'batterie': { const c = Math.ceil(Math.sqrt(p.coups || 25)); return { forme: 'gateau', h: 0.12 + 0.5 * k, l: 0.06 + c * (0.02 + 0.07 * k), teinte: '#c23b2e' }; }
      case 'mine': return { forme: 'tube', h: 0.3 + 0.4 * k, l: 0.08 + 0.12 * k, teinte: '#3d7f4a' };
      case 'comete': return { forme: 'tube', h: 0.3 + 0.4 * k, l: 0.05 + 0.1 * k, teinte: '#d39a2b' };
      case 'fontaine': return { forme: 'cone', h: 0.18 + 0.35 * k, l: 0.08 + 0.12 * k, teinte: '#d8b23a' };
      case 'rampe': return { forme: 'rampe', h: 0.2, l: 2.4, teinte: '#6e5a3c' };
      case 'cascade': return { forme: 'rampe', h: 0.15, l: 3, teinte: '#6e5a3c' };
      case 'roue': return { forme: 'roue', h: 1.3, l: 0.5, teinte: '#7a3fa0' };
      case 'tourbillon': return { forme: 'disque', h: 0.05, l: 0.12, teinte: '#e0b030' };
      case 'girandole': return { forme: 'helice', h: 0.08, l: 0.3, teinte: '#28a0b0' };
      case 'bengale': return { forme: 'bougie', h: 0.35, l: 0.05, teinte: '#b02a2a' };
      case 'cierge': return { forme: 'cierge', h: 0.7, l: 0.02, teinte: '#7c7c7c' };
      case 'petard': return { forme: 'petard', h: 0.12, l: 0.025, teinte: '#c0302a' };
      case 'chapelet': return { forme: 'chapelet', h: 0.06, l: 0.6, teinte: '#c0302a' };
      case 'fumigene': return { forme: 'boite', h: 0.16, l: 0.07, teinte: '#5a6a3a' };
      case 'lance': return { forme: 'cadre', h: 1.6, l: 1.6, teinte: '#6e5a3c' };
      default: return { forme: 'tube', h: 0.4, l: 0.08, teinte: '#888' };
    }
  }

  // ───── motifs d'éventail : l'angle (rad) du coup i sur n ─────
  function angleMotif(ev, i, n) {
    const A = (ev.angle || 0) * Math.PI / 180, u = n > 1 ? i / (n - 1) : 0.5, j = ra(-0.03, 0.03);
    switch (ev.motif) {
      case 'eventail': return [(-1 + 2 * u) * A + j, 0];
      case 'Z': { const m = Math.max(2, Math.round(Math.sqrt(n))), r = Math.floor(i / m), q = (i % m) / (m - 1); return [(r % 2 ? 1 - 2 * q : -1 + 2 * q) * A + j, 0]; }
      case 'W': { const t = (u * 4) % 2, tri = t < 1 ? t : 2 - t, seg = Math.floor(u * 4); return [((seg % 2 ? 1 - tri : tri) * 2 - 1) * A * (seg % 2 ? -1 : 1) + j, 0]; }
      case 'V': return [(i % 2 ? 1 : -1) * A * (0.55 + 0.45 * u) + j, 0];
      case 'alterne': return [(i % 2 ? 1 : -1) * A + j, 0];
      case 'croix': return [(i % 4 < 2 ? (i % 2 ? 1 : -1) * A : 0) + j, i % 4 < 2 ? 0 : (i % 2 ? 1 : -1) * A * 0.7];
      case 'tournant': { const a = i * 2.4; return [Math.cos(a) * A + j, Math.sin(a) * A * 0.7]; }
      case 'aleatoire': return [ra(-A, A), ra(-A, A) * 0.5];
      default: return [j * 0.5, ra(-0.02, 0.02)];
    }
  }

  // ───── la mise à feu ─────
  // renvoie { duree } ; o voir l'en-tête
  function tirer(S, def, o) {
    o = o || {};
    const piece = def.__norm ? def : Object.assign(normaliser(def), { __norm: true });
    const E = o.echelle || 1;
    const cal = o.calibre || piece.calibre, k = echelle(cal);
    const P = Object.assign({}, piece, { calibre: cal });
    const cs = teintes(piece, o);
    const pose = () => (o.pose ? o.pose() : { x: o.x || 0, y: o.y0 || 0, z: o.z || 400, axe: o.axe || [0, 1, 0], lacet: o.lacet || 0 });
    const rap = (evt) => { if (o.rapport) o.rapport(evt); };
    const retard = (o.meche ? piece.meche.retard : 0) + (o.retard || 0);
    const ctx = { ech: 1, densite: (o.densite || 1) * (piece.densite || 1), R: null, eclat: o.eclat || 1, texte: o.texte };
    const differe = aEclat(P);       // le premier effet est un éclat en l'air (bombe, fusée, batterie de bombettes…)
    const go = () => { try { lancer(S, P, o, E, k, cs, pose, rap, ctx); if (!differe) premier(S, o, ctx); } catch (e) { console.warn('pièce', piece.id, e && e.message); } };
    if (retard > 0) S.plusTard(retard, go); else go();
    const d = duree(P, o) + retard;
    S.plusTard(d, () => rap({ type: 'fin' }));
    return { duree: d };
  }

  function lancer(S, P, o, E, k, cs, pose, rap, ctx) {
    const t = P.type, h = Math.min((o.hauteur || P.hauteur || hauteur(P.calibre)) * (o.altEch || 1) * E, o.hautMax || 1e9), KE = ctx.eclat;
    const queueRec = (q) => (q === 'or' ? S.rec('queue-or') : q === 'argent' ? S.rec('sillage-argent') : q === 'aucune' ? -1 : q === 'couleur' ? S.rec('sillage-couleur') : S.rec('queue-discrete'));
    const eclater = (S, x, y, z, g, vx, vy, vz) => {
      premier(S, o, ctx);
      const c0 = nomsCouleur(0, cs);
      if (!P.couches.some((c) => c.effet === 'marron' || c.effet === 'bombettes')) charge(S, x, y, z, g, col(Array.isArray(c0) ? c0[0] : c0), 7 * k, 55 * k * E, k);
      for (const cc of P.couches) {
        if (cc.retard) {          // une étape plus tard : le reste de la bombe continue et éclate à son tour
          const g2 = S.groupe();
          S.projectile({ x, y, z, vx: (vx || 0) * 0.3, vy: (vy || 0) * 0.3 + (cc.monte || 0) * E, vz: (vz || 0) * 0.3, fuse: cc.retard, qb: 0.01, queue: S.rec('queue-discrete'), taux: 20, tete: 0.8, sansSon: false, styleSon: 'petit',
            eclat(S, x2, y2, z2) { charge(S, x2, y2, z2, g2, col(Array.isArray(c0) ? c0[0] : c0), 4 * k, 40 * k * E, k * 0.7); couche(S, cc, x2, y2, z2, g2, k, E, cs, null, P, ctx); } });
        } else couche(S, cc, x, y, z, g, k, E, cs, [vx || 0, vy || 0, vz || 0], P, ctx);
      }
      if (P.siffleFin) son(S, 'pop', x, y, z, { n: 6 });
    };
    const styleSon = P.couches.some((c) => c.effet === 'marron') ? 'marron' : k < 0.45 ? 'petit' : 'eclat';
    const surImpact = (S, b) => rap({ type: 'explosion', x: b.x, y: b.y, z: b.z, energie: 2.5 * k });

    if (t === 'bombe' || t === 'salve') {
      const n = t === 'salve' ? (P.coups || 5) : 1;
      const ev = P.eventail || { motif: 'droit', angle: 0 };
      for (let i = 0; i < n; i++) {
        const tir = () => {
          const q = pose(); const R = repere(q.axe, q.lacet); ctx.R = R;
          const [a, b] = n > 1 ? angleMotif(ev, i, n) : [ra(-0.015, 0.015), ra(-0.01, 0.01)];
          const d = dirDans(R, a, b);
          S.bombe({ x: q.x, y0: q.y + 0.3, z: q.z, h: h * (n > 1 ? ra(0.94, 1.04) : 1), dir: d, echelle: k, queue: queueRec(P.queue), tauxQueue: P.queue === 'or' ? 45 : 26,
            siffle: P.siffle, styleSon, forceSon: 1, eclat: eclater, surImpact, echelleFumee: Math.sqrt(E), forceDepart: Math.sqrt(k),
            tete: P.queue === 'or' ? 1.6 : 1.2 });
          rap({ type: 'depart', x: q.x, y: q.y, z: q.z, energie: 0.6 * k + 0.2, dir: d });
        };
        if (i === 0) tir(); else S.plusTard(i * (P.cadence || 0.35), tir);
      }
    } else if (t === 'fusee') {
      // la fusée : une poussée de ≈ 1 s qui accélère, une baguette, l'éclat au sommet
      const q = pose(); const R = repere(q.axe, q.lacet); ctx.R = R;
      const acc = 55 * Math.sqrt(h / 80), tp = 0.9 + 0.5 * k, tt = volFusee(h, k);
      const d = dirDans(R, ra(-0.04, 0.04), ra(-0.03, 0.03));
      S.bombe({ x: q.x, y0: q.y + 0.5, z: q.z, h: 1, tVol: tt, dir: d, echelle: k, queue: queueRec(P.queue || 'or'), tauxQueue: 70, siffle: P.siffle, styleSon,
        eclat: eclater, surImpact, poussee: acc, tPoussee: tp, oscille: 6, discret: true, forceDepart: 0.3, tete: 2, echelleFumee: 0.5 });
      // on corrige la vitesse initiale : une fusée part lentement
      const b = S.bombes[S.bombes.length - 1]; b.vx = d[0] * 6; b.vy = d[1] * 6; b.vz = d[2] * 6; b.qb = 0.004;
      rap({ type: 'depart', x: q.x, y: q.y, z: q.z, energie: 0.3 });
    } else if (t === 'chandelle' || t === 'batterie') {
      const n = P.coups || 8, ev = P.eventail || { motif: 'droit', angle: 0 }, cad = P.cadence || 0.5;
      const chaque = P.couches.length ? P.couches : [{ effet: 'comete', etoile: 'comete', couleur: 'melange' }];
      const bouleSeule = chaque.length === 1 && chaque[0].effet === 'comete';
      S.emetteur({ duree: n * cad + 0.25, k: 0, maj(S, e) {
        while (e.age > e.k * cad && e.k < n) {
          const i = e.k++, q = pose(), R = repere(q.axe, q.lacet); ctx.R = R;
          const [a, b] = angleMotif(t === 'chandelle' ? { motif: 'droit', angle: 0 } : ev, i, n);
          const d = dirDans(R, a + (t === 'chandelle' ? ra(-0.05, 0.05) : 0), b);
          const nomC = nomsCouleur(bouleSeule ? chaque[0].couleur : 0, cs, 0), cI = Array.isArray(nomC) ? nomC[i % nomC.length] : nomC, c = col(cI);
          const xm = q.x + q.axe[0] * 0.3, ym = q.y + q.axe[1] * 0.3, zm = q.z + q.axe[2] * 0.3;
          S.flash(e.g, xm, ym + 1, zm, c, 1.0 * Math.sqrt(k), 0.08);
          S.fumee(xm, ym + 1.5 * Math.sqrt(E), zm, 2.2 * Math.sqrt(k) * Math.sqrt(E), ra(7, 11), 0.13, d[0] * 0.8, 1.4 * Math.sqrt(E), d[2] * 0.8, 0.7);
          if (bouleSeule) {
            const v = (t === 'chandelle' ? 40 : 46) * Math.sqrt(h / 60) * ra(0.94, 1.06);
            const bb = S.projectile({ x: xm, y: ym, z: zm, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, fuse: ra(1.8, 2.3), qb: 0.006, queue: S.rec(cI === 'or' || cI === 'argent' ? 'queue-or' : 'sillage-couleur'), taux: 70, tete: 4.2, couleurTete: c, tailleTete: 2.4 + k * 2, sansSon: true, vieQueue: 0.6, tailleQueue: 1.4, eclatQueue: 1.4, eteintAuSol: true });
            bb.c = c;
          } else {
            const hh = h * ra(0.9, 1.05);
            S.bombe({ x: xm, y0: ym, z: zm, h: hh, dir: d, echelle: k, queue: queueRec(P.queue || 'discrete'), tauxQueue: 40, styleSon: k < 0.45 ? 'petit' : 'eclat', eclat: eclater, surImpact, sansDepart: true, discret: true, forceDepart: 0.4, echelleFumee: 0.4, tete: 1.4 });
          }
          son(S, 'salve', xm, ym, zm, { sec: t === 'batterie' });
          rap({ type: 'coup', x: q.x, y: q.y, z: q.z, energie: 0.25 + 0.4 * k, dir: d });
        }
      } });
    } else if (t === 'mine' || t === 'comete') {
      const q = pose(); const R = repere(q.axe, q.lacet); ctx.R = R; const g = S.groupe();
      const c0 = nomsCouleur(0, cs);
      S.flash(g, q.x, q.y + 3 * E, q.z, col(Array.isArray(c0) ? c0[0] : c0), 6 * Math.sqrt(k), 0.1);
      S.fumee(q.x, q.y + 3 * E, q.z, 5 * Math.sqrt(k) * E + 1, ra(10, 15), 0.35, 0, 3 * E, 0, 1);
      if (t === 'mine') {
        const ech = Math.sqrt(h / hauteur(50));
        for (const cc of (P.couches.length ? P.couches : [{ effet: 'cone', etoile: 'mine', couleur: 0 }])) {
          if (cc.effet === 'cone' || cc.effet === 'comete' || cc.demi) couche(S, Object.assign({ vitesse: 0.85 * ech }, cc), q.x + q.axe[0] * 0.3, q.y + q.axe[1] * 0.3 + (cc.demi ? 0.5 : 0), q.z + q.axe[2] * 0.3, g, k, E, cs, null, P, ctx);
          else S.bombe({ x: q.x, y0: q.y + 0.3, z: q.z, h: h * 0.6, dir: dirDans(R, ra(-0.2, 0.2), ra(-0.1, 0.1)), echelle: k * 0.5, eclat: (S2, x, y, z, g2) => couche(S2, cc, x, y, z, g2, k * 0.6, E, cs, null, P, ctx), sansDepart: true, discret: true, surImpact });
        }
        son(S, 'eclat', q.x, q.y, q.z, { force: 0.5 + 0.4 * k });
        rap({ type: 'depart', x: q.x, y: q.y, z: q.z, energie: 0.9 + k });
      } else {
        const nomC = Array.isArray(c0) ? c0[0] : c0, c = col(nomC), d = dirDans(R, ra(-0.04, 0.04), ra(-0.03, 0.03));
        const v = 70 * Math.sqrt(h / 150) * Math.sqrt(E);
        const tVol = P.couches.length ? Math.min(3.2, ra(2.3, 2.7) * Math.sqrt(h / 150) + 0.4) : ra(2.4, 3.0);
        S.projectile({ x: q.x, y: q.y + 0.5, z: q.z, vx: d[0] * v, vy: d[1] * v, vz: d[2] * v, fuse: tVol, qb: 0.003, queue: S.rec('queue-comete'), taux: 190, tete: 7 * Math.sqrt(k), couleurTete: c, tailleTete: 4.2 * Math.sqrt(k),
          vieQueue: 1.5, tailleQueue: 1.9, eclatQueue: 2.2, tQueue: nomC === 'argent' ? 3700 : 2600, sansSon: !P.couches.length, fumeeQueue: true, styleSon: 'petit',
          eclat: P.couches.length ? (S2, x, y, z, g2, oo, vx, vy) => { for (const cc of P.couches) couche(S2, cc, x, y, z, g2, k * 0.7, E, cs, [vx, vy, 0], P, ctx); } : null });
        son(S, 'depart', q.x, q.y, q.z, { force: 0.6 });
        rap({ type: 'depart', x: q.x, y: q.y, z: q.z, energie: 0.6 });
      }
    } else if (t === 'fontaine' || t === 'rampe') {
      const j = Object.assign({ debit: 520, vitesse: 22, ouverture: 0.42, vie: 2.0, etoile: 'or', profil: 'constant', nb: 1, espace: 0 }, P.jet || {});
      const dur = P.duree || 10, n = t === 'rampe' ? (j.nb || 7) : 1, esp = j.espace || (t === 'rampe' ? 2.5 : 0);
      const nomC = nomsCouleur(j.couleur != null ? j.couleur : 0, cs), cl = [].concat(nomC);
      const rec = S.rec(j.etoile === 'couleur' ? 'fontaine-couleur' : j.etoile === 'crepitant' ? 'fontaine-crepite' : 'fontaine-etincelle');
      const argent = j.etoile === 'argent' || nomC === 'argent';
      const sc = Math.sqrt(k / 0.5) * E;
      son(S, 'fontaine', o.x || 0, o.y0 || 0, o.z || 0, { duree: dur, fort: j.profil === 'montant' });
      S.emetteur({ duree: dur, a: 0, maj(S, e, dt) {
        const u = e.age / dur;
        let env = Math.min(1, e.age / 0.6) * Math.min(1, (dur - e.age) / 1.2);
        let vit = j.vitesse;
        if (j.profil === 'montant') vit *= 0.5 + 0.7 * u;
        else if (j.profil === 'pulse') env *= 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(e.age * 5.5), 2);
        else env *= 0.85 + 0.15 * Math.sin(e.age * 13);
        const q = pose(), R = repere(q.axe, q.lacet);
        e.acc += dt * j.debit * env * S.densite * Math.min(1.5, Math.sqrt(k / 0.5)) * (t === 'rampe' ? 0.45 : 1); const nb = e.acc | 0; e.acc -= nb;
        for (let i = 0; i < nb; i++) {
          const m = (i % n) - (n - 1) / 2, bx = q.x + R.s[0] * m * esp * E, bz = q.z + R.s[2] * m * esp * E;
          const d = dirDans(R, ra(-j.ouverture, j.ouverture), ra(-j.ouverture, j.ouverture) * 0.7), v = vit * sc * ra(0.7, 1.08);
          const yb = q.y + q.axe[1] * (P.corps.h || 0.2) * 0.9;
          const cI = cl[(i + e.a) % cl.length];
          S.etoile(rec, bx + ra(-0.05, 0.05), yb, bz, d[0] * v, d[1] * v, d[2] * v, ra(j.vie * 0.6, j.vie * 1.1), j.etoile === 'couleur' ? 1.6 : 1.3, (j.etoile === 'couleur' ? 2.6 * KC : 1.7) * KE,
            j.etoile === 'couleur' ? col(cI) : col('or'), null, 2, e.g, argent ? 3800 : 2600, 1350);
        }
        e.a++;
        S.flash(e.g, q.x, q.y + 4 * sc, q.z, argent ? col('argent') : j.etoile === 'couleur' ? col(cl[0]) : col('or'), 1.6 * env * Math.sqrt(k / 0.5) * (t === 'rampe' ? 1.6 : 1) * KE, 0.25);
        if (rnd() < dt * 3) S.fumee(q.x, q.y + 2 * sc, q.z, 2.2 * sc, ra(8, 14), 0.2, 0, 2 * sc, 0, 1);
      } });
    } else if (t === 'cascade') {
      const L = (o.largeur || (P.jet && P.jet.largeur) || 3) * (o.largeur ? 1 : E), hy0 = o.hauteurCascade || (P.jet && P.jet.hauteur) || 1.8, dur = P.duree || 14;
      son(S, 'fontaine', o.x || 0, hy0, o.z || 0, { duree: dur, rideau: true });
      const argent = (P.jet && P.jet.etoile === 'argent');
      S.emetteur({ duree: dur, maj(S, e, dt) {
        const env = Math.min(1, e.age / 1.4) * Math.min(1, (dur - e.age) / 1.5);
        const q = pose(), R = repere([0, 1, 0], q.lacet), hy = q.y + hy0 * (o.hauteurCascade ? 1 : E);
        e.acc += dt * Math.min(900, 120 * L + 160) * env * S.densite; const nb = e.acc | 0; e.acc -= nb;
        const rec = S.rec('cascade-etincelle');
        for (let i = 0; i < nb; i++) { const u = rnd() - 0.5, xx = q.x + R.s[0] * u * L, zz = q.z + R.s[2] * u * L, yy = hy - Math.abs(u) * L * 0.04;
          S.etoile(rec, xx, yy, zz + ra(-0.2, 0.2), ra(-0.4, 0.4), ra(-3, 0), ra(-0.3, 0.3), ra(2.4, 3.4) * (o.vieChute || 1) * Math.min(1, Math.sqrt(hy / 40) + 0.25), 1.2, 1.7 * KE, col('or'), null, 2, e.g, argent ? 3600 : 2750, 1350); }
        S.flash(e.g, q.x, hy * 0.7, q.z, argent ? col('argent') : col('or'), 0.015 * L * env * KE, 0.3);
        if (rnd() < dt * 3) S.fumee(q.x + (rnd() - 0.5) * L, hy, q.z, Math.max(1.2, L * 0.03), ra(10, 16), 0.12, 0, 0.6, 0, 1);
      } });
    } else if (t === 'roue' || t === 'tourbillon' || t === 'girandole') {
      const j = Object.assign({ bras: 3, rayon: 0.6, debit: 420, couleur: 1 }, P.jet || {});
      const dur = P.duree || 9, c2 = col(Array.isArray(nomsCouleur(j.couleur, cs)) ? nomsCouleur(j.couleur, cs)[0] : nomsCouleur(j.couleur, cs));
      son(S, 'fontaine', o.x || 0, o.y0 || 0, o.z || 0, { duree: dur, roue: true });
      const rs = S.rec('soleil-etincelle'), rc = S.rec('soleil-couleur');
      S.emetteur({ duree: dur, a: 0, vy: 0, y: 0, ox: 0, oz: 0, maj(S, e, dt) {
        const u = e.age / dur, env = Math.min(1, e.age / 0.5) * Math.min(1, (dur - e.age) / 0.6);
        e.a += dt * (t === 'roue' ? 4 + 10 * u : 14 + 10 * u);
        const q = pose();
        let cx = q.x, cy = q.y, cz = q.z, plan = t === 'roue' ? 'face' : 'sol';
        if (t === 'roue') { cy += (P.corps.h || 1.3) * E; const R = repere(q.axe, q.lacet); if (q.axe[1] < 0.5) plan = 'sol'; cx = q.x + R.u[0] * (P.corps.h || 1.3) * E; cz = q.z + R.u[2] * (P.corps.h || 1.3) * E; cy = q.y + R.u[1] * (P.corps.h || 1.3) * E + 0.1; }
        else if (t === 'tourbillon') { e.ox += Math.sin(e.age * 2.3 + e.a * 0.1) * dt * 1.5 * E; e.oz += Math.cos(e.age * 1.7) * dt * 1.2 * E; cx += e.ox; cz += e.oz; cy += 0.05; }
        else { e.vy = Math.min(e.vy + dt * 9 * E, 7 * E) * (u < 0.85 ? 1 : 0.6); e.y += e.vy * dt; cy += e.y; }
        const r = j.rayon * E;
        e.acc += dt * j.debit * env * S.densite; const nb = e.acc | 0; e.acc -= nb;
        for (let i = 0; i < nb; i++) {
          const kk = i % j.bras, a = e.a + kk * TAU / j.bras, v = ra(8, 13) * E * (t === 'roue' ? 1 : 0.7) * (j.vitesse || 1);
          let px, py, pz, vx, vy, vz;
          if (plan === 'face') { px = cx + Math.cos(a) * r; py = cy + Math.sin(a) * r; pz = cz; vx = -Math.sin(a) * v + Math.cos(a) * 3; vy = Math.cos(a) * v + Math.sin(a) * 3; vz = ra(-1, 1); }
          else { px = cx + Math.cos(a) * r; py = cy; pz = cz + Math.sin(a) * r; vx = -Math.sin(a) * v; vy = ra(1, 4) * (t === 'girandole' ? -1 : 1); vz = Math.cos(a) * v; }
          const colore = kk === 0 && j.couleur != null && j.couleur !== 'or';
          S.etoile(colore ? rc : rs, px, py, pz, vx, vy, vz, ra(0.5, 0.9), 1.3, (colore ? 3 : 2.4) * KE, colore ? c2 : col('or'), null, 2, e.g, 2700, 1500);
        }
        S.flash(e.g, cx, cy, cz, col('or'), 1.8 * env * KE, 0.2);
        if (rnd() < dt * 3) S.fumee(cx, cy, cz, 1.5 * Math.sqrt(E) + 0.5, ra(8, 12), 0.18, 0, 1.2, 0, 1);
      }, fin(S, e) {
        if (t === 'girandole' || (t === 'tourbillon' && P.siffleFin)) { const q = pose(); const y = q.y + (e.y || 0); couche(S, { effet: 'sphere', etoile: 'crepitant', n: 40 }, q.x, y + 0.5, q.z, S.groupe(), 0.3, E, cs, null, P, ctx); son(S, 'petit', q.x, y, q.z, {}); }
      } });
    } else if (t === 'bengale' || t === 'cierge') {
      const dur = P.duree || 14, nomC = nomsCouleur(0, cs), c = col(Array.isArray(nomC) ? nomC[0] : nomC), eS = C.SELS[Array.isArray(nomC) ? nomC[0] : nomC] ? C.SELS[Array.isArray(nomC) ? nomC[0] : nomC].eclat : 1;
      if (t === 'bengale') son(S, 'fontaine', o.x || 0, o.y0 || 0, o.z || 0, { duree: dur, bengale: true });
      S.emetteur({ duree: dur, t: 0, maj(S, e, dt) {
        const env = Math.min(1, e.age / 0.8) * Math.min(1, (dur - e.age) / 1.5), q = pose();
        const top = (P.corps.h || 0.3) * (t === 'cierge' ? 1 : 1);
        const x = q.x + q.axe[0] * top, y = q.y + q.axe[1] * top + 0.05, z = q.z + q.axe[2] * top;
        if (t === 'bengale') {
          // la flamme : des langues qui montent et s'effilent, un cœur plus pâle
          e.t += dt;
          while (e.t > 0.03) { e.t -= 0.03; const tf = (o.tailleFlamme || 6) * Math.sqrt(k / 0.3), r = ra(0, 1);
            S.etoile(S.rec('flamme-bengale'), x + ra(-0.06, 0.06) * E, y + ra(0, 0.1) * E, z, ra(-0.15, 0.15) * E, ra(0.6, 1.6) * E, 0, ra(0.25, 0.45), tf * (0.45 + 0.6 * r), 0.55 * env * eS * Math.sqrt(k / 0.3) * (1.2 - r * 0.5) * KE, r < 0.25 ? [Math.min(1, c[0] * 0.7 + 0.35), Math.min(1, c[1] * 0.7 + 0.3), Math.min(1, c[2] * 0.7 + 0.3)] : c, null, 2, e.g); }
          S.flash(e.g, x, y + 0.5, z, c, 3.2 * env * Math.sqrt(k / 0.3) * KE, 0.25);
          if (rnd() < dt * 3) S.fumee(x + ra(-0.3, 0.3), y + 0.5, z, 0.8 * Math.sqrt(E) + 0.3, ra(10, 16), 0.18, ra(-0.2, 0.2), 1.6, 0, 1, null, 0.4);
        } else {
          // le cierge magique : des étincelles qui se ramifient, très vives, très courtes
          e.acc += dt * 260 * env * S.densite; const nb = e.acc | 0; e.acc -= nb;
          for (let i = 0; i < nb; i++) { const d = directions(1, 0), v = ra(2, 6) * Math.sqrt(E);
            S.etoile(S.rec('cierge-etincelle'), x, y, z, d[0] * v, d[1] * v, d[2] * v, ra(0.12, 0.3), 0.9, 2.6, col('argent'), null, 2, e.g, 4200, 2200); }
          S.flash(e.g, x, y, z, col('argent'), 0.8 * env, 0.2);
          if (rnd() < dt * 2) S.fumee(x, y, z, 0.3, ra(6, 9), 0.15, 0, 0.5, 0, 1);
        }
      } });
    } else if (t === 'petard' || t === 'chapelet') {
      const n = t === 'chapelet' ? (P.coups || 40) : 1, L = (P.corps.l || 0.6) * E;
      const pan = () => {
        const q = pose(), R = repere([0, 1, 0], q.lacet), u = n > 1 ? rnd() - 0.5 : 0;
        const x = q.x + R.s[0] * u * L + ra(-0.05, 0.05), z = q.z + R.s[2] * u * L, y = q.y + 0.08, g = S.groupe(), kk = Math.sqrt(k / 0.2);
        S.flash(g, x, y + 0.2, z, col('blanc'), 9 * kk, 0.04);
        S.etoile(S.rec('eclair'), x, y, z, 0, 0, 0, 0.06, 6 * kk * Math.sqrt(E), 30 * kk, col('blanc'), null, 2, g);
        for (let m = 0; m < 6; m++) S.etoile(S.rec('debris'), x, y, z, ra(-6, 6) * E, ra(2, 9) * E, ra(-6, 6) * E, ra(0.3, 0.8), 0.7, 1.6, col('or'), null, 2, g, 2100, 1200);
        S.fumee(x, y + 0.3, z, 0.6 * kk * Math.sqrt(E) + 0.2, ra(6, 10), 0.4, 0, 0.8, 0, 1);
        son(S, n > 1 ? 'pop' : 'petard', x, y, z, { n: 3, force: kk });
        rap({ type: 'explosion', x, y, z, energie: (n > 1 ? 0.35 : 1.2) * kk });
      };
      if (n === 1) pan(); else S.emetteur({ duree: n * 0.07 + 0.3, k: 0, maj(S, e) { while (e.k < n && e.age > e.k * 0.065 + rnd() * 0.02) { e.k++; pan(); } } });
    } else if (t === 'fumigene') {
      const dur = P.duree || 20, nomC = nomsCouleur(0, cs), noms = [].concat(nomC);
      S.emetteur({ duree: dur, t: 0, i: 0, maj(S, e, dt) {
        const env = Math.min(1, e.age / 1.2) * Math.min(1, (dur - e.age) / 2), q = pose();
        e.t += dt; if (e.t > 0.12) { e.t = 0; e.i++;
          const c = col(noms[e.i % noms.length]);
          const tint = [0.25 + c[0] * 0.75, 0.25 + c[1] * 0.75, 0.25 + c[2] * 0.75];
          const tf = Math.max(0.8, E);
          S.fumee(q.x + ra(-0.2, 0.2), q.y + 0.4, q.z, (0.7 + ra(0, 0.4)) * tf, ra(14, 24), 0.6 * env, q.axe[0] * 2 + ra(-0.3, 0.3), (1.2 + q.axe[1] * 1.5) * tf, q.axe[2] * 2, 0, tint, 1.6); }
        if (rnd() < dt * 8) S.etoile(S.rec('debris'), q.x, q.y + 0.2, q.z, ra(-1, 1), ra(1, 3), ra(-1, 1), 0.3, 0.6, 0.8, col('braise'), null, 2, e.g, 1800, 1100);
      } });
    } else if (t === 'lance') {
      // une figure de lances : de petites flammes colorées sur un cadre, allumées de proche en proche par la mèche
      const fig = FIGURES[(P.jet && P.jet.figure) || 'coeur'] || FIGURES.coeur, np = (P.jet && P.jet.points) || 60, dur = P.duree || 22;
      const taille = ((P.jet && P.jet.taille) || 1.6) * (o.tailleLance || E), vitesseMeche = (P.jet && P.jet.meche) || 2.5;
      const nomC = nomsCouleur(0, cs), noms = [].concat(nomC), eS = eclatSel(nomC);
      son(S, 'fontaine', o.x || 0, o.y0 || 0, o.z || 0, { duree: dur, bengale: true });
      S.emetteur({ duree: dur, t: 0, maj(S, e, dt) {
        e.t += dt; if (e.t < 0.11) return; e.t = 0;
        const q = pose(), R = repere([0, 1, 0], q.lacet), env = Math.min(1, (dur - e.age) / 2);
        const allumees = Math.min(np, Math.floor(e.age * np / vitesseMeche));
        for (let i = 0; i < allumees; i++) {
          const [a, b] = fig(i / np), x = q.x + R.s[0] * a * taille * 0.5, z = q.z + R.s[2] * a * taille * 0.5, y = q.y + taille * 0.55 + b * taille * 0.45;
          S.etoile(S.rec('flamme-lance'), x + ra(-0.01, 0.01), y, z, 0, ra(0, 0.2), 0, 0.2, 2.2, 0.75 * env * eS * KC * KE, col(noms[i % noms.length]), null, 2, e.g);
        }
        S.flash(e.g, q.x, q.y + taille * 0.55, q.z, col(noms[0]), 0.012 * allumees * env * KE, 0.3);
        if (rnd() < 0.3) S.fumee(q.x + ra(-0.5, 0.5) * taille, q.y + taille, q.z, Math.max(0.6, taille * 0.12), ra(10, 16), 0.12, 0, 0.8, 0, 1);
      } });
    }
  }

  // ───── durées (pour enchaîner des essais, le spectacle et le compositeur) ─────
  function vieMax(P) {
    let m = 0;
    for (const c of P.couches || []) { const et = ETOILES[c.etoile] || ETOILES.nette; const v = (c.vie || et.vie)[1] + (c.retard || 0);
      m = Math.max(m, v + (et.rec === 'saule' || et.rec === 'kamuro' ? 2.5 : 0.8) + (c.effet === 'bombettes' ? 2.5 : 0)); }
    return m || 2.5;
  }
  // la hauteur réelle de l'éclat, calculée comme lancer() : calibre du placement, agrandissement des altitudes
  // (portrait), plafond du haut de l'écran, échelle des effets
  function hEff(P, o) {
    o = o || {}; const cal = o.calibre || P.calibre;
    return Math.min((o.hauteur || P.hauteur || hauteur(cal)) * (o.altEch || 1) * (o.echelle || 1), o.hautMax || 1e9);
  }
  // le temps de vol d'une fusée (poussée de tp s qui accélère, puis l'apogée) : le même calcul que la mise à feu
  function volFusee(h, k) {
    const acc = 55 * Math.sqrt(h / 80), tp = 0.9 + 0.5 * k;
    let vy = 6, tt = 0; const dt = 1 / 60;
    while (tt < 12) { if (tt < tp) vy += acc * dt; vy -= (9.81 + 0.004 * vy * Math.abs(vy)) * dt; tt += dt; if (vy < 0 && tt > tp) break; }
    return tt;
  }
  const aEclat = (P) => { const t = P.type; return t === 'bombe' || t === 'salve' || t === 'fusee' || ((t === 'chandelle' || t === 'batterie') && P.couches.length && P.couches[0].effet !== 'comete'); };
  function premier(S, o, ctx) { if (o.surEclat && !ctx.vu) { ctx.vu = true; try { o.surEclat(S.t); } catch (e) { /* rien */ } } }
  // de l'allumage au premier effet visible (s) : l'éclat d'une bombe, la première étoile d'une chandelle, le jet d'une fontaine
  function premierEffet(piece, o) {
    const P = piece.__norm ? piece : normaliser(piece), t = P.type;
    const ret = (o && o.meche ? P.meche.retard : 0) + ((o && o.retard) || 0);
    if (t === 'fusee') return ret + volFusee(hEff(P, o), echelle((o && o.calibre) || P.calibre));
    if (aEclat(P)) return ret + tVol(hEff(P, o));
    return ret + (t === 'chandelle' || t === 'batterie' ? 0.2 : 0.1);
  }
  function duree(piece, o) {
    const P = piece.__norm ? piece : normaliser(piece), t = P.type;
    const h = hEff(P, o);
    const vol = tVol(h) + 0.2;
    switch (t) {
      case 'bombe': return vol + vieMax(P);
      case 'salve': return (P.coups || 5) * (P.cadence || 0.35) + vol + vieMax(P);
      case 'fusee': return volFusee(h, echelle((o && o.calibre) || P.calibre)) + vieMax(P);
      case 'chandelle': case 'batterie': return (P.coups || 8) * (P.cadence || 0.5) + (P.couches.length ? vol + vieMax(P) : 2.5);
      case 'mine': return 2.8;
      case 'comete': return 3 + (P.couches.length ? vieMax(P) : 1.5);
      case 'petard': return 1;
      case 'chapelet': return (P.coups || 40) * 0.07 + 1;
      case 'fumigene': return (P.duree || 20) + 10;
      default: return (P.duree || 10) + 2;
    }
  }

  window.ARTIFICE_PIECES = {
    version: 1, preparer, normaliser, tirer, duree, premierEffet, hEff, volFusee, tVol, hauteur, echelle, vEject, directions, repere, dirDans, angleMotif,
    ETOILES, EFFETS, TYPES, MOTIFS, FIGURES, VIVES, ARC, teintes, TRACES, courbeDeTraces, traitsTexte, POLICE,
    // aides exposées pour d'autres pièces écrites à la main
    sphere, anneau, figure, charge, fumeeEclat,
  };
})();

/* Voyages — briques/artifice · le catalogue des pièces
   ARTIFICE_CATALOGUE.preparer(S) déclare les recettes d'étoiles dans la simulation ;
   ARTIFICE_CATALOGUE.PIECES : [{ id, nom, famille, desc, motif, couleurs, sol, tirer(S, o) }]
     o : { x, z (m), h (altitude d'éclatement, m), echelle (1 ≈ bombe de 100 mm), c, c2 (noms de couleurs) }
   Les familles, les noms et la plupart des idées viennent des catalogues des archives du lot 4 (pivoines,
   chrysanthèmes, saules, kamuros, palmiers, anneaux, Saturne, cœur, crossettes, crépitants, strobes, poissons,
   abeilles, comètes, chandelles, batteries, marrons, fontaines, cascade, soleil, mine, bengale) ; les
   nombres sont choisis ici pour une simulation en mètres et en secondes. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, rnd = Math.random;
  const ra = (a, b) => a + (b - a) * rnd();
  const pick = (a) => a[(rnd() * a.length) | 0];
  let C = null;
  const col = (k) => C.coul(k);
  const VK = 1.3;
  const KC = 1.6;    // éclat des étoiles colorées (sels) par rapport au charbon    // vitesse d'éjection : règle le diamètre des gerbes (≈ 120 m pour une bombe de 100 mm)

  // directions sur la sphère (spirale de Fibonacci), tournées au hasard, avec un peu de désordre
  function directions(n, jit) {
    const out = new Float32Array(n * 3), ga = Math.PI * (3 - Math.sqrt(5));
    const a = rnd() * TAU, b = Math.acos(ra(-1, 1)), c = rnd() * TAU;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    for (let i = 0; i < n; i++) {
      let y = 1 - (i + 0.5) / n * 2; const r = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i;
      let x = Math.cos(th) * r, z = Math.sin(th) * r;
      if (jit) { x += ra(-jit, jit); y += ra(-jit, jit); z += ra(-jit, jit); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; }
      // rotation quelconque (z, x, z) : la spirale n'a pas de pôle visible
      let x1 = x * ca - y * sa, y1 = x * sa + y * ca;
      let y2 = y1 * cb - z * sb, z2 = y1 * sb + z * cb;
      out[i * 3] = x1 * cc - z2 * sc; out[i * 3 + 1] = y2; out[i * 3 + 2] = x1 * sc + z2 * cc;
    }
    return out;
  }

  // ───── les éclats ─────
  // une sphère d'étoiles : p = { n, v, rec, c, c2, tch, vie:[a,b], taille, eclat, jit, dv, vx, vy, t0, t1 }
  function sphere(S, x, y, z, g, p) {
    const n = Math.max(6, Math.round(p.n * S.densite)), d = directions(n, p.jit != null ? p.jit : 0.04);
    const rec = S.rec(p.rec), dv = p.dv != null ? p.dv : 0.06;
    const cs = Array.isArray(p.c[0]) ? p.c : [p.c];
    const cs2 = p.c2 ? (Array.isArray(p.c2[0]) ? p.c2 : [p.c2]) : null;
    const ec = (p.eclat || 3) * (S.recettes[rec].mode === 2 ? 1 : KC);
    for (let i = 0; i < n; i++) {
      const v = VK * p.v * (1 + ra(-dv, dv)) * (p.couches ? [0.82, 1, 1.12][i % 3] : 1);
      let dx = d[i * 3], dy = d[i * 3 + 1], dz = d[i * 3 + 2];
      if (p.haut && dy < 0) dy = -dy * 0.6;            // demi-sphère (bombes sur l'eau)
      S.etoile(rec, x, y, z, dx * v + (p.vx || 0), dy * v + (p.vy || 0), dz * v,
        ra(p.vie[0], p.vie[1]), p.taille || 1.8, ec, cs[i % cs.length], cs2 ? cs2[i % cs2.length] : null,
        p.tch != null ? p.tch + ra(-0.04, 0.04) : 2, g, p.t0, p.t1);
    }
    return n;
  }
  // un anneau dans un plan incliné (jamais vu par la tranche)
  function anneau(S, x, y, z, g, p) {
    const n = Math.max(8, Math.round(p.n * Math.min(1, S.densite * 1.15)));
    const th = p.incl != null ? p.incl : ra(0.25, 0.8), ph = p.azim != null ? p.azim : rnd() * TAU;
    // normale du plan : l'axe de visée (0, 0, -1) penché de th dans la direction ph
    const nx = Math.sin(th) * Math.cos(ph), ny = Math.sin(th) * Math.sin(ph), nz = -Math.cos(th);
    let ux = -nz, uy = 0, uz = nx; const lu = Math.hypot(ux, uy, uz) || 1; ux /= lu; uz /= lu;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    const rec = S.rec(p.rec), a0 = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * TAU, c = Math.cos(a), s = Math.sin(a), v = VK * p.v * (1 + ra(-0.025, 0.025));
      S.etoile(rec, x, y, z, (ux * c + vx * s) * v, (uy * c + vy * s) * v, (uz * c + vz * s) * v,
        ra(p.vie[0], p.vie[1]), p.taille || 1.8, (p.eclat || 3) * KC, p.c, p.c2 || null, p.tch != null ? p.tch : 2, g);
    }
  }
  // une figure plane tournée vers l'œil (cœur, étoile) : la vitesse de chaque étoile est son point de la courbe
  function figure(S, x, y, z, g, p, courbe) {
    const n = Math.max(16, Math.round(p.n * Math.min(1, S.densite * 1.2)));
    const tilt = ra(-0.35, 0.35), roul = ra(-0.2, 0.2), rec = S.rec(p.rec);
    const ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roul), sr = Math.sin(roul);
    for (let i = 0; i < n; i++) {
      const [a, b] = courbe(i / n);
      const qx = a * cr - b * sr, qy = a * sr + b * cr;
      const v = VK * p.v * (1 + ra(-0.02, 0.02));
      S.etoile(rec, x, y, z, qx * ct * v, qy * v, qx * st * v, ra(p.vie[0], p.vie[1]), p.taille || 1.8, (p.eclat || 3) * KC, p.c, p.c2 || null, p.tch != null ? p.tch : 2, g);
    }
  }
  const coeur = (t) => { const a = t * TAU; return [16 * Math.pow(Math.sin(a), 3) / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 + 0.1]; };
  const etoile5 = (t) => {
    const k = t * 10, i = Math.floor(k), f = k - i;
    const P = (j) => { const r = j % 2 ? 0.42 : 1, a = Math.PI / 2 + j * TAU / 10; return [Math.cos(a) * r, Math.sin(a) * r]; };
    const A = P(i), B = P(i + 1); return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
  };

  // la fumée d'un éclat : un nuage de la forme de la gerbe (les étoiles fument en brûlant)
  function fumeeEclat(S, x, y, z, R, k, chaud) {
    const nb = Math.round((6 + 10 * k) * Math.min(1.2, S.fumeeDensite));
    for (let i = 0; i < nb; i++) {
      const u = Math.acos(ra(-1, 1)), a = rnd() * TAU, r = R * Math.pow(rnd(), 0.6) * 0.75;
      const dx = Math.sin(u) * Math.cos(a), dy = Math.cos(u), dz = Math.sin(u) * Math.sin(a);
      S.fumee(x + dx * r, y + dy * r, z + dz * r, R * ra(0.12, 0.22), ra(12, 22), 0.07 * k, dx * R * 0.03, 0.4 + dy * R * 0.02, dz * R * 0.03, chaud);
    }
    S.fumee(x, y, z, R * 0.16, ra(10, 16), 0.1 * k, 0, 0.5, 0, 1);
  }
  // l'éclair de la charge (lumière brève) et la fumée
  function charge(S, x, y, z, g, c, I, R, k) {
    S.flash(g, x, y, z, c, I, 0.1);
    S.etoile(S.rec('eclair'), x, y, z, 0, 0, 0, 0.1, 9 * Math.sqrt(k || 1), I * 0.5, col('blanc'), null, 2, g);
    fumeeEclat(S, x, y, z, R, k || 1, 0.8);
  }

  // une bombe : départ du mortier à (x, z), éclatement à l'altitude h
  function bombe(S, o, eclat, extra) {
    const b = Object.assign({ x: o.x, z: o.z, h: o.h, echelle: o.echelle || 1, eclat }, extra || {});
    return S.bombe(b);
  }
  // les couleurs d'une pièce : celles demandées, sinon un tirage parmi celles qui lui vont
  function couleurs(o, defaut, defaut2) {
    const a = o.c ? o.c : pick(defaut), b = o.c2 ? o.c2 : defaut2 ? pick(defaut2) : null;
    return [a, b];
  }
  const VIVES = ['rouge', 'vert', 'bleu', 'violet', 'orange', 'jaune', 'turquoise', 'pourpre', 'rose', 'citron', 'argent'];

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
    R('saule', { drag: 0.6, qdrag: 0.012, grav: 0.75, vent: 0.45, pers: 1, mode: 'charbon', fondu: 0.35, terne: 0, montee: 0.06, sillage: 'sillage-saule', taux: 32, vieSil: 3.4, tSil: 2150, eclSil: 0.6, taiSil: 0.65, herit: 0.06 });
    R('kamuro', { drag: 0.65, qdrag: 0.013, grav: 0.65, vent: 0.45, pers: 1, mode: 'charbon', fondu: 0.3, terne: 0, montee: 0.05, scint: 0.25, sillage: 'sillage-saule', taux: 36, vieSil: 2.7, tSil: 2700, eclSil: 0.65, taiSil: 0.65, herit: 0.06 });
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
    R('fontaine-etincelle', { drag: 0.55, qdrag: 0.012, grav: 1, vent: 0.5, pers: 1, mode: 'charbon', fondu: 0.5, terne: 0, montee: 0.01, scint: 0.35, prio: 0 });
    R('cascade-etincelle', { drag: 0.5, qdrag: 0.02, grav: 1, vent: 0.7, pers: 1, mode: 'charbon', fondu: 0.4, terne: 0, montee: 0.02, scint: 0.4, prio: 0 });
    R('soleil-etincelle', { drag: 1.6, qdrag: 0.03, grav: 0.6, vent: 0.4, pers: 1, mode: 'charbon', fondu: 0.5, terne: 0, montee: 0.01, prio: 0 });
    R('soleil-couleur', { drag: 1.6, qdrag: 0.03, grav: 0.6, vent: 0.4, pers: 1, fondu: 0.5, terne: 0.2, montee: 0.01, prio: 0 });
    R('boule-chandelle', { drag: 0.3, qdrag: 0.004, grav: 1, pers: 1, fondu: 0.2, terne: 0.1, sillage: 'sillage-or', taux: 30, vieSil: 0.5 });
    R('flamme-bengale', { drag: 0, qdrag: 0, grav: 0, vent: 0, pers: 0, montee: 0.4, fondu: 0.25, terne: 0, scint: 0.55, prio: 2 });
    R('mine-etoile', { drag: 0.45, qdrag: 0.01, grav: 1, pers: 1, fondu: 0.3, terne: 0.1, sillage: 'sillage-or', taux: 26, vieSil: 0.55 });
  }

  // ───── les pièces ─────
  const P = [];
  const piece = (d) => P.push(d);

  // Bombes sphériques
  piece({ id: 'pivoine', nom: 'Pivoine', famille: 'spheres', motif: 'sphere', couleurs: ['rouge', 'vert'], desc: 'Une sphère nette d’étoiles colorées, sans traînée.',
    tirer(S, o) { const [a] = couleurs(o, VIVES); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 7 * k, 55 * k, k); sphere(S, x, y, z, g, { n: 170 * k, v: 70 * Math.sqrt(k), rec: 'pivoine', c: col(a), vie: [1.6, 2.1], taille: 2.0, eclat: 3.2 * C.SELS[a].eclat }); }); } });
  piece({ id: 'pivoine-pistil', nom: 'Pivoine à pistil', famille: 'spheres', motif: 'pistil', couleurs: ['jaune', 'bleu'], desc: 'Deux sphères : un cœur d’une couleur, des pétales d’une autre.',
    tirer(S, o) { const [a, b] = couleurs(o, ['citron', 'jaune', 'argent', 'blanc', 'rose'], ['bleu', 'violet', 'vert', 'rouge', 'turquoise']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(b), 8 * k, 60 * k, k);
        sphere(S, x, y, z, g, { n: 150 * k, v: 74 * Math.sqrt(k), rec: 'pivoine', c: col(b), vie: [1.7, 2.2], taille: 2.0, eclat: 3.2 * C.SELS[b].eclat });
        sphere(S, x, y, z, g, { n: 60 * k, v: 32 * Math.sqrt(k), rec: 'pivoine', c: col(a), vie: [1.5, 1.9], taille: 1.8, eclat: 3.4 * C.SELS[a].eclat }); }); } });
  piece({ id: 'chrysantheme', nom: 'Chrysanthème', famille: 'spheres', motif: 'chrys', couleurs: ['or', 'rouge'], desc: 'Chaque étoile laisse un sillage d’étincelles d’or : des pétales.',
    tirer(S, o) { const [a] = couleurs(o, ['rouge', 'vert', 'bleu', 'violet', 'or', 'argent', 'citron']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 7 * k, 58 * k, k);
        const argent = a === 'argent' || a === 'bleu';
        sphere(S, x, y, z, g, { n: 120 * k, v: 70 * Math.sqrt(k), rec: argent ? 'chrysantheme-argent' : 'chrysantheme', c: col(a), vie: [1.9, 2.5], taille: 2.0, eclat: 3 * C.SELS[a].eclat, couches: true }); }, { queue: S.rec('queue-or'), tauxQueue: 45 }); } });
  piece({ id: 'dahlia', nom: 'Dahlia', famille: 'spheres', motif: 'dahlia', couleurs: ['pourpre', 'orange'], desc: 'Peu d’étoiles, grosses et lentes, aux longues traînées.',
    tirer(S, o) { const [a] = couleurs(o, VIVES); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 7 * k, 60 * k, k);
        sphere(S, x, y, z, g, { n: 46 * k, v: 64 * Math.sqrt(k), rec: 'dahlia', c: col(a), vie: [2.2, 2.8], taille: 3.0, eclat: 4 * C.SELS[a].eclat, jit: 0.1 }); }); } });
  piece({ id: 'changeante', nom: 'Étoiles changeantes', famille: 'spheres', motif: 'change', couleurs: ['vert', 'rouge'], desc: 'Les étoiles basculent ensemble d’une couleur à l’autre.',
    tirer(S, o) { const [a, b] = couleurs(o, ['vert', 'bleu', 'citron', 'turquoise', 'argent'], ['rouge', 'pourpre', 'orange', 'violet', 'rose']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 7 * k, 58 * k, k);
        sphere(S, x, y, z, g, { n: 150 * k, v: 70 * Math.sqrt(k), rec: 'pivoine-trainee', c: col(a), c2: col(b), tch: 0.42, vie: [2.0, 2.4], taille: 2.0, eclat: 3.3 }); }); } });
  piece({ id: 'paillettes', nom: 'Pivoine à paillettes', famille: 'spheres', motif: 'glitter', couleurs: ['argent', 'violet'], desc: 'Des étoiles qui sèment des paillettes : elles s’allument un instant après.',
    tirer(S, o) { const [a] = couleurs(o, ['violet', 'vert', 'rouge', 'bleu', 'argent']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 7 * k, 58 * k, k);
        sphere(S, x, y, z, g, { n: 90 * k, v: 66 * Math.sqrt(k), rec: 'paillette-etoile', c: col(a), vie: [1.8, 2.3], taille: 2.0, eclat: 3 * C.SELS[a].eclat }); }); } });
  piece({ id: 'crossette', nom: 'Crossette', famille: 'spheres', motif: 'crossette', couleurs: ['argent', 'vert'], desc: 'Chaque étoile se fend en quatre, en croix, avec un claquement.',
    tirer(S, o) { const [a, b] = couleurs(o, ['or', 'argent', 'rouge', 'vert'], ['argent', 'vert', 'rouge', 'or', 'bleu']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 7 * k, 50 * k, k);
        sphere(S, x, y, z, g, { n: 26 * k, v: 58 * Math.sqrt(k), rec: 'crossette', c: col(a), c2: col(b), vie: [0.85, 1.05], taille: 2.4, eclat: 3.2, jit: 0.12 }); }); } });
  piece({ id: 'strobe', nom: 'Strobes', famille: 'spheres', motif: 'strobe', couleurs: ['blanc', 'blanc'], desc: 'Une grappe d’étoiles blanches qui clignotent sans fin.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('blanc'), 5 * k, 50 * k, k);
        sphere(S, x, y, z, g, { n: 110 * k, v: 52 * Math.sqrt(k), rec: 'strobe', c: col(o.c || 'blanc'), vie: [2.6, 3.6], taille: 2.1, eclat: 4.2, jit: 0.3, dv: 0.35 }); }); } });
  piece({ id: 'crepitant', nom: 'Œufs de dragon', famille: 'spheres', motif: 'crackle', couleurs: ['or', 'blanc'], desc: 'Une pluie d’or qui éclate en centaines de crépitements.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('or'), 6 * k, 55 * k, k);
        sphere(S, x, y, z, g, { n: 170 * k, v: 52 * Math.sqrt(k), rec: 'crepitant', c: col('or'), vie: [1.0, 2.1], taille: 1.4, eclat: 1.6, jit: 0.25, dv: 0.4, t0: 2300, t1: 1700 });
        if (S.son && !S.silence) S.son('crepite', x, y, z, { n: 170 * k, t0: 1.0, t1: 2.1 }); }); } });
  piece({ id: 'multi', nom: 'Bombe à éclats multiples', famille: 'spheres', motif: 'multi', couleurs: ['rouge', 'citron'], desc: 'Une bombe qui en lance sept autres, éclatées tout autour.',
    tirer(S, o) { const k = o.echelle || 1; const cs = [o.c || pick(VIVES), o.c2 || pick(VIVES), pick(VIVES)];
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('or'), 5 * k, 30 * k, 0.6 * k);
        const nb = 7, d = directions(nb, 0.15);
        for (let i = 0; i < nb; i++) {
          const v = 36 * Math.sqrt(k), c = cs[i % cs.length];
          S.projectile({ x, y, z, vx: d[i * 3] * v, vy: d[i * 3 + 1] * v + 6, vz: d[i * 3 + 2] * v, fuse: ra(0.9, 1.3), qb: 0.01, queue: S.rec('queue-or'), taux: 40, tete: 1.6,
            eclat(S, x2, y2, z2, g2) { charge(S, x2, y2, z2, g2, col(c), 3, 22, 0.4); sphere(S, x2, y2, z2, g2, { n: 55, v: 34, rec: 'pivoine', c: col(c), vie: [1.2, 1.6], taille: 1.7, eclat: 3 * C.SELS[c].eclat }); },
            styleSon: 'petit' });
        } }); } });

  // Retombantes
  piece({ id: 'saule', nom: 'Saule d’or', famille: 'retombantes', motif: 'saule', couleurs: ['or', 'or'], desc: 'Des branches d’or qui pendent longtemps et retombent jusqu’à l’eau.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('or'), 6 * k, 60 * k, 1.2 * k);
        sphere(S, x, y, z, g, { n: 90 * k, v: 82 * Math.sqrt(k), rec: 'saule', c: col('or'), vie: [4.6, 6.2], taille: 1.9, eclat: 2.6, t0: 2250, t1: 1450, jit: 0.06 }); }, { queue: S.rec('queue-or'), tauxQueue: 40 }); } });
  piece({ id: 'kamuro', nom: 'Kamuro', famille: 'retombantes', motif: 'kamuro', couleurs: ['argent', 'or'], desc: 'Un dôme épais de paillettes dorées qui scintillent en tombant.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('argent'), 8 * k, 70 * k, 1.3 * k);
        sphere(S, x, y, z, g, { n: 110 * k, v: 90 * Math.sqrt(k), rec: 'kamuro', c: col('or'), vie: [4.0, 5.2], taille: 2.0, eclat: 3, t0: 2700, t1: 1500, jit: 0.04 }); }, { queue: S.rec('queue-or'), tauxQueue: 40 }); } });
  piece({ id: 'brocart', nom: 'Couronne de brocart', famille: 'retombantes', motif: 'brocart', couleurs: ['or', 'argent'], desc: 'Une couronne d’or qui crépite de paillettes en retombant.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('or'), 7 * k, 60 * k, 1.1 * k);
        sphere(S, x, y, z, g, { n: 100 * k, v: 78 * Math.sqrt(k), rec: 'brocart', c: col('or'), vie: [3.0, 3.8], taille: 2.0, eclat: 3, t0: 2600, t1: 1500 }); }, { queue: S.rec('queue-or'), tauxQueue: 40 }); } });
  piece({ id: 'palmier', nom: 'Palmier', famille: 'retombantes', motif: 'palmier', couleurs: ['or', 'vert'], desc: 'Un tronc qui monte, puis quelques palmes épaisses qui ploient.',
    tirer(S, o) { const k = o.echelle || 1; const c = o.c || null;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('or'), 6 * k, 50 * k, k);
        const nb = Math.round(9 + 2 * k);
        for (let i = 0; i < nb; i++) {
          const a = i / nb * TAU + ra(-0.12, 0.12), el = ra(0.05, 0.9), v = 74 * Math.sqrt(k) * ra(0.92, 1.05);
          const dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el) * 0.55;
          S.etoile(S.rec('palmier'), x, y, z, dx * v, dy * v + 8, dz * v, ra(3.0, 3.6), 3.4, 3.2, c ? col(c) : col('or'), null, 2, g, 2500, 1700);
        }
        if (c) sphere(S, x, y, z, g, { n: 40 * k, v: 30, rec: 'pivoine', c: col(c), vie: [1.0, 1.4], taille: 1.6, eclat: 3 }); },
      { queue: S.rec('queue-or'), tauxQueue: 140, tete: 2.4, vieQueue: 1.5, tailleQueue: 1.4, eclatQueue: 1.4 }); } });
  piece({ id: 'queue-cheval', nom: 'Queue de cheval', famille: 'retombantes', motif: 'cheval', couleurs: ['or', 'or'], desc: 'Une gerbe lancée vers le haut qui retombe en un seul panache.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('or'), 5 * k, 40 * k, 0.8 * k);
        const nb = Math.round(70 * k * S.densite);
        for (let i = 0; i < nb; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.3, v = ra(62, 88) * Math.sqrt(k);
          S.etoile(S.rec('queue-cheval'), x, y, z, Math.cos(a) * r * v, v * ra(0.8, 1), Math.sin(a) * r * v * 0.6, ra(4.4, 5.4), 2.0, 2.8, col('or'), null, 2, g, 2300, 1450); } }, { h: o.h * 0.72 }); } });
  piece({ id: 'pluie-or', nom: 'Pluie d’or', famille: 'retombantes', motif: 'pluie', couleurs: ['or', 'braise'], desc: 'Des braises d’or lentes, qui tombent en clignant comme une pluie.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('or'), 5 * k, 55 * k, k);
        sphere(S, x, y, z, g, { n: 120 * k, v: 55 * Math.sqrt(k), rec: 'pluie', c: col('or'), vie: [3.0, 4.6], taille: 1.5, eclat: 2.4, t0: 2200, t1: 1300, jit: 0.3, dv: 0.3 }); }); } });

  // Figures
  piece({ id: 'anneau', nom: 'Anneau', famille: 'figures', motif: 'anneau', couleurs: ['bleu', 'bleu'], desc: 'Un cercle parfait d’étoiles, incliné dans le ciel.',
    tirer(S, o) { const [a] = couleurs(o, VIVES); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 6 * k, 45 * k, 0.8 * k); anneau(S, x, y, z, g, { n: 64, v: 66 * Math.sqrt(k), rec: 'figure', c: col(a), vie: [1.8, 2.2], taille: 2.1, eclat: 3.6 * C.SELS[a].eclat }); }); } });
  piece({ id: 'double-anneau', nom: 'Double anneau', famille: 'figures', motif: 'anneaux', couleurs: ['rouge', 'citron'], desc: 'Deux couronnes de deux couleurs, en croix.',
    tirer(S, o) { const [a, b] = couleurs(o, VIVES, VIVES); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 6 * k, 45 * k, 0.8 * k); const az = rnd() * TAU;
        anneau(S, x, y, z, g, { n: 56, v: 66 * Math.sqrt(k), rec: 'figure', c: col(a), vie: [1.8, 2.2], taille: 2.1, eclat: 3.4 * C.SELS[a].eclat, incl: 0.75, azim: az });
        anneau(S, x, y, z, g, { n: 56, v: 66 * Math.sqrt(k), rec: 'figure', c: col(b), vie: [1.8, 2.2], taille: 2.1, eclat: 3.4 * C.SELS[b].eclat, incl: 0.75, azim: az + Math.PI }); }); } });
  piece({ id: 'saturne', nom: 'Saturne', famille: 'figures', motif: 'saturne', couleurs: ['citron', 'bleu'], desc: 'Une planète d’étoiles et son anneau incliné.',
    tirer(S, o) { const [a, b] = couleurs(o, ['citron', 'argent', 'orange', 'rose'], ['bleu', 'turquoise', 'vert', 'violet']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 6 * k, 45 * k, 0.8 * k);
        sphere(S, x, y, z, g, { n: 60 * k, v: 30 * Math.sqrt(k), rec: 'pivoine', c: col(a), vie: [1.8, 2.2], taille: 1.8, eclat: 3.2 * C.SELS[a].eclat, jit: 0.02 });
        anneau(S, x, y, z, g, { n: 70, v: 72 * Math.sqrt(k), rec: 'figure', c: col(b), vie: [1.9, 2.3], taille: 2.1, eclat: 3.5 * C.SELS[b].eclat, incl: ra(0.9, 1.05) }); }); } });
  piece({ id: 'coeur', nom: 'Cœur', famille: 'figures', motif: 'coeur', couleurs: ['rouge', 'rose'], desc: 'Un cœur rouge dessiné dans la nuit, tourné vers vous.',
    tirer(S, o) { const [a] = couleurs(o, ['rouge', 'rose', 'pourpre', 'carmin']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 6 * k, 40 * k, 0.7 * k); figure(S, x, y, z, g, { n: 80, v: 58 * Math.sqrt(k), rec: 'figure', c: col(a), vie: [1.8, 2.2], taille: 2.1, eclat: 3.6 * C.SELS[a].eclat }, coeur); }); } });
  piece({ id: 'etoile', nom: 'Étoile', famille: 'figures', motif: 'etoile', couleurs: ['citron', 'argent'], desc: 'Une étoile à cinq branches, tournée vers vous.',
    tirer(S, o) { const [a] = couleurs(o, ['citron', 'argent', 'jaune', 'turquoise', 'vert']); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 6 * k, 40 * k, 0.7 * k); figure(S, x, y, z, g, { n: 90, v: 62 * Math.sqrt(k), rec: 'figure', c: col(a), vie: [1.8, 2.2], taille: 2.0, eclat: 3.6 * C.SELS[a].eclat }, etoile5); }); } });
  piece({ id: 'poissons', nom: 'Poissons d’argent', famille: 'figures', motif: 'poisson', couleurs: ['argent', 'argent'], desc: 'Des étincelles qui frétillent en tous sens comme un banc de poissons.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('argent'), 5 * k, 40 * k, 0.7 * k);
        sphere(S, x, y, z, g, { n: 55 * k, v: 52 * Math.sqrt(k), rec: 'poisson', c: col('argent'), vie: [2.6, 3.4], taille: 1.9, eclat: 3.2, jit: 0.3, dv: 0.3 });
        if (S.son && !S.silence) S.son('frisson', x, y, z, { duree: 2.4 }); }); } });
  piece({ id: 'abeilles', nom: 'Abeilles', famille: 'figures', motif: 'abeille', couleurs: ['argent', 'vert'], desc: 'Des étincelles qui tournoient en bourdonnant.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col('argent'), 5 * k, 40 * k, 0.7 * k);
        sphere(S, x, y, z, g, { n: 36 * k, v: 40 * Math.sqrt(k), rec: 'abeille', c: col('argent'), vie: [2.4, 3.2], taille: 1.9, eclat: 3.4, jit: 0.3, dv: 0.3 });
        if (S.son && !S.silence) S.son('bourdon', x, y, z, { duree: 2.2 }); }); } });

  // Comètes et pièces à départ
  function comete(S, x, z, ang, v, c, tete, o) {
    const az = o && o.az || 0;
    S.flash(S.groupe(), x, 1, z, col('or'), 0.8, 0.06);
    S.fumee(x, 2, z, 3, ra(6, 10), 0.25, 0, 1.4, 0, 0.6);
    return S.projectile({ x, y: 1, z, vx: Math.sin(ang) * v, vy: Math.cos(ang) * v, vz: Math.sin(az) * v * 0.3, fuse: (o && o.fuse) || ra(2.4, 3.0), qb: 0.003,
      queue: S.rec('queue-comete'), taux: 190, tete: (tete || 3.2) * 2.2, couleurTete: c, tailleTete: 4.2, vieQueue: 1.5, tailleQueue: 1.9, eclatQueue: 2.2, tQueue: c === col('argent') ? 3700 : 2600,
      eclat: o && o.eclat, sansSon: !(o && o.eclat), fumeeQueue: true });
  }
  piece({ id: 'comete', nom: 'Comète', famille: 'departs', motif: 'comete', couleurs: ['or', 'or'], desc: 'Une boule de feu qui monte en laissant une longue chevelure.',
    tirer(S, o) { const c = o.c === 'argent' ? col('argent') : col('or');
      comete(S, o.x, o.z, ra(-0.06, 0.06), 70 * Math.sqrt((o.h || 150) / 150), c, 3.2);
      if (S.son && !S.silence) S.son('depart', o.x, 0, o.z, { force: 0.6 }); } });
  piece({ id: 'eventail', nom: 'Éventail de comètes', famille: 'departs', motif: 'eventail', couleurs: ['argent', 'or'], desc: 'Cinq comètes lancées en éventail, ensemble.',
    tirer(S, o) { const c = col(o.c || pick(['or', 'argent'])), nb = 5;
      for (let i = 0; i < nb; i++) comete(S, o.x, o.z, (i - (nb - 1) / 2) * 0.22, 66, c, 2.8);
      if (S.son && !S.silence) S.son('depart', o.x, 0, o.z, { force: 1 }); } });
  piece({ id: 'sifflante', nom: 'Fusée sifflante', famille: 'departs', motif: 'sifflet', couleurs: ['argent', 'rouge'], desc: 'Elle monte en sifflant, puis éclate en crépitant.',
    tirer(S, o) { const [a] = couleurs(o, VIVES); const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { charge(S, x, y, z, g, col(a), 5 * k, 40 * k, 0.6 * k);
        sphere(S, x, y, z, g, { n: 80 * k, v: 52 * Math.sqrt(k), rec: 'pivoine', c: col(a), vie: [1.3, 1.7], taille: 1.8, eclat: 3 * C.SELS[a].eclat });
        sphere(S, x, y, z, g, { n: 50, v: 38, rec: 'crepitant', c: col('or'), vie: [0.8, 1.4], taille: 1.2, eclat: 1.4, jit: 0.3, dv: 0.4, t0: 2300, t1: 1700 });
        if (S.son && !S.silence) S.son('crepite', x, y, z, { n: 50, t0: 0.8, t1: 1.4 }); }, { siffle: true, queue: S.rec('queue-discrete'), tauxQueue: 60, angle: ra(-0.08, 0.08) }); } });
  piece({ id: 'chandelle', nom: 'Chandelle romaine', famille: 'departs', motif: 'chandelle', couleurs: ['rouge', 'vert'], desc: 'Huit boules de couleur crachées l’une après l’autre.',
    tirer(S, o) { const cs = o.c ? [o.c, o.c2 || o.c] : [pick(VIVES), pick(VIVES)]; const x = o.x, z = o.z, ang = o.angle || ra(-0.1, 0.1);
      S.emetteur({ duree: 8 * 0.55 + 0.2, k: 0, maj(S, e) { if (e.age > e.k * 0.55 && e.k < 8) { const c = col(cs[e.k % 2]); e.k++;
        S.flash(e.g, x, 2, z, c, 1.2, 0.08); S.fumee(x, 3, z, 2.5, ra(7, 11), 0.25, 0, 1.6, 0, 0.7);
        const b = S.projectile({ x, y: 2, z, vx: Math.sin(ang) * 52, vy: Math.cos(ang) * 52 * ra(0.92, 1.06), vz: 0, fuse: ra(1.9, 2.3), qb: 0.006, queue: S.rec('sillage-couleur'), taux: 70, tete: 4.2, couleurTete: c, tailleTete: 2.4, sansSon: true, vieQueue: 0.6, tailleQueue: 1.4, eclatQueue: 1.4 });
        b.c = c; if (S.son && !S.silence) S.son('salve', x, 0, z, {}); } } }); } });
  piece({ id: 'batterie', nom: 'Batterie de mitraille', famille: 'departs', motif: 'batterie', couleurs: ['or', 'blanc'], desc: 'Vingt-quatre coups en rafale, en éventail, qui claquent en l’air.',
    tirer(S, o) { const x = o.x, z = o.z, c = o.c || pick(['or', 'argent', 'rouge', 'vert']);
      S.emetteur({ duree: 24 * 0.16 + 0.2, k: 0, maj(S, e) { if (e.age > e.k * 0.16 && e.k < 24) { const i = e.k++, ang = ((i % 6) / 5 - 0.5) * 0.7 * (i % 12 < 6 ? 1 : -1);
        S.fumee(x, 3, z, 2.5, ra(7, 11), 0.2, 0, 1.5, 0, 0.6);
        S.projectile({ x, y: 2, z, vx: Math.sin(ang) * 58, vy: Math.cos(ang) * 58, vz: 0, fuse: ra(1.25, 1.45), qb: 0.004, queue: S.rec('queue-discrete'), taux: 40, tete: 1.6,
          eclat(S, x2, y2, z2, g2) { charge(S, x2, y2, z2, g2, col('blanc'), 3.5, 18, 0.35);
            sphere(S, x2, y2, z2, g2, { n: 26, v: 28, rec: i % 2 ? 'crepitant' : 'pivoine', c: col(c), vie: [0.5, 0.9], taille: 1.5, eclat: 3, t0: 2600, t1: 1800 });
            if (S.son && !S.silence && i % 2) S.son('crepite', x2, y2, z2, { n: 26, t0: 0.5, t1: 0.9 }); }, styleSon: 'petit' });
        if (S.son && !S.silence) S.son('salve', x, 0, z, { sec: true }); } } }); } });
  piece({ id: 'marron', nom: 'Marron d’air', famille: 'departs', motif: 'marron', couleurs: ['blanc', 'argent'], desc: 'Un éclair blanc aveuglant et une détonation qui roule.',
    tirer(S, o) { const k = o.echelle || 1;
      bombe(S, o, (S, x, y, z, g) => { S.flash(g, x, y, z, col('blanc'), 60 * k, 0.07);
        S.etoile(S.rec('eclair'), x, y, z, 0, 0, 0, 0.14, 26, 70, col('blanc'), null, 2, g);
        sphere(S, x, y, z, g, { n: 60, v: 70, rec: 'chrysantheme-argent', c: col('argent'), vie: [0.3, 0.6], taille: 1.4, eclat: 3 });
        fumeeEclat(S, x, y, z, 30, 1.6, 1); }, { styleSon: 'marron', h: o.h * 0.9 }); } });
  piece({ id: 'bouquet', nom: 'Bouquet', famille: 'departs', motif: 'bouquet', couleurs: ['rouge', 'vert'], desc: 'Seize petites bombes lancées ensemble, qui s’ouvrent en gerbe.',
    tirer(S, o) { const nb = 16, cs = [pick(VIVES), pick(VIVES), 'or'];
      for (let i = 0; i < nb; i++) { const ang = (i / (nb - 1) - 0.5) * 0.9 + ra(-0.03, 0.03), c = cs[i % 3];
        S.plusTard(i * 0.035, (S) => bombe(S, { x: o.x, z: o.z + ra(-8, 8), h: (o.h || 150) * ra(0.62, 0.8), echelle: 0.5 }, (S, x, y, z, g) => {
          charge(S, x, y, z, g, col(c), 3, 26, 0.4);
          sphere(S, x, y, z, g, { n: 55, v: 40, rec: c === 'or' ? 'chrysantheme' : 'pivoine', c: col(c), vie: [1.3, 1.8], taille: 1.8, eclat: 3 * C.SELS[c].eclat }); }, { angle: ang, styleSon: 'petit' })); } } });

  // Au sol et sur l'eau
  function jet(S, e, x, y, z, ang, sp, nb, rec, vie, T0, T1, ec, ta, ouv, azi) {
    for (let i = 0; i < nb; i++) {
      const a = ang + ra(-ouv, ouv), v = sp * ra(0.7, 1.08), b = (azi || 0) + ra(-ouv, ouv);
      S.etoile(rec, x + ra(-0.3, 0.3), y, z, Math.sin(a) * v, Math.cos(a) * v, Math.sin(b) * v * 0.35, ra(vie * 0.6, vie * 1.1), ta, ec, col('or'), null, 2, e.g, T0, T1);
    }
  }
  piece({ id: 'fontaine', nom: 'Fontaine d’or', famille: 'sol', sol: true, motif: 'fontaine', couleurs: ['or', 'argent'], desc: 'Une gerbe d’étincelles qui jaillit du sol pendant dix secondes.',
    tirer(S, o) { const x = o.x, z = o.z, y = o.y0 || 1, dur = 10, arg = o.c === 'argent';
      if (S.son && !S.silence) S.son('fontaine', x, y, z, { duree: dur });
      S.emetteur({ duree: dur, maj(S, e, dt) { const env = Math.min(1, e.age / 0.6) * Math.min(1, (dur - e.age) / 1.2) * (0.85 + 0.15 * Math.sin(e.age * 13));
        e.acc += dt * 520 * env * S.densite; const nb = e.acc | 0; e.acc -= nb;
        jet(S, e, x, y, z, 0, 50 * (0.8 + 0.2 * env), nb, S.rec('fontaine-etincelle'), 2.0, arg ? 3800 : 2600, 1350, 1.7, 1.3, 0.42);
        S.flash(e.g, x, y + 8, z, arg ? col('argent') : col('or'), 1.6 * env, 0.25);
        if (rnd() < dt * 3) S.fumee(x, y + 4, z, 3, ra(8, 14), 0.2, 0, 2.4, 0, 1); } }); } });
  piece({ id: 'volcan', nom: 'Volcan d’argent', famille: 'sol', sol: true, motif: 'volcan', couleurs: ['argent', 'blanc'], desc: 'Un cône d’argent qui gronde et monte de plus en plus haut.',
    tirer(S, o) { const x = o.x, z = o.z, y = o.y0 || 1, dur = 8;
      if (S.son && !S.silence) S.son('fontaine', x, y, z, { duree: dur, fort: true });
      S.emetteur({ duree: dur, maj(S, e, dt) { const u = e.age / dur, env = Math.min(1, e.age / 0.4) * Math.min(1, (dur - e.age) / 0.8);
        e.acc += dt * 560 * env * S.densite; const nb = e.acc | 0; e.acc -= nb;
        jet(S, e, x, y, z, 0, (45 + 45 * u) * env, nb, S.rec('fontaine-etincelle'), 2.2, 4200, 1600, 1.8, 1.3, 0.26);
        S.flash(e.g, x, y + 12, z, col('argent'), 2.4 * env, 0.25);
        if (rnd() < dt * 4) S.fumee(x, y + 6, z, 4, ra(8, 14), 0.24, 0, 3, 0, 1); } }); } });
  piece({ id: 'cascade', nom: 'Cascade', famille: 'sol', sol: true, motif: 'cascade', couleurs: ['or', 'argent'], desc: 'Un rideau d’or suspendu qui ruisselle jusqu’à l’eau.',
    tirer(S, o) { const x = o.x, z = o.z, L = o.largeur || 140, hy = o.hauteur || 48, dur = 14;
      if (S.son && !S.silence) S.son('fontaine', x, hy, z, { duree: dur, rideau: true });
      S.emetteur({ duree: dur, maj(S, e, dt) { const env = Math.min(1, e.age / 1.4) * Math.min(1, (dur - e.age) / 1.5);
        e.acc += dt * 650 * env * S.densite; const nb = e.acc | 0; e.acc -= nb;
        const rec = S.rec('cascade-etincelle');
        for (let i = 0; i < nb; i++) { const u = rnd() - 0.5, xx = x + u * L, yy = hy - Math.abs(u) * 6 + Math.cos(u * 40) * 0.4;
          S.etoile(rec, xx, yy, z + ra(-1, 1), ra(-0.6, 0.6), ra(-4, 0), ra(-0.4, 0.4), ra(2.4, 3.4) * (o.vieChute || 1), 1.2, 2.4, col('or'), null, 2, e.g, 2750, 1350); }
        S.flash(e.g, x, hy - 8, z, col('or'), 2.2 * env, 0.3);
        if (rnd() < dt * 4) S.fumee(x + ra(-0.5, 0.5) * L, hy, z, 4, ra(10, 16), 0.12, 0, 0.6, 0, 1); } }); } });
  piece({ id: 'soleil', nom: 'Soleil tournant', famille: 'sol', sol: true, motif: 'soleil', couleurs: ['or', 'rouge'], desc: 'Une roue qui tourne de plus en plus vite en crachant le feu.',
    tirer(S, o) { const x = o.x, z = o.z, y = (o.y0 || 1) + 16, dur = 9, c2 = col(o.c || pick(['rouge', 'vert', 'bleu']));
      if (S.son && !S.silence) S.son('fontaine', x, y, z, { duree: dur, roue: true });
      S.emetteur({ duree: dur, a: 0, maj(S, e, dt) { const u = e.age / dur, env = Math.min(1, e.age / 0.5) * Math.min(1, (dur - e.age) / 0.6); e.a += dt * (4 + 10 * u);
        e.acc += dt * 420 * env * S.densite; const nb = e.acc | 0; e.acc -= nb; const rec = S.rec('soleil-etincelle'), recC = S.rec('soleil-couleur');
        for (let i = 0; i < nb; i++) { const k = i % 3, a = e.a + k * TAU / 3, r = 14, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, v = ra(20, 30);
          S.etoile(k === 0 ? recC : rec, px, py, z, -Math.sin(a) * v + Math.cos(a) * 3, Math.cos(a) * v + Math.sin(a) * 3, ra(-1, 1), ra(0.5, 0.9), 1.3, k === 0 ? 3 : 2.4, k === 0 ? c2 : col('or'), null, 2, e.g, 2700, 1500); }
        S.flash(e.g, x, y, z, col('or'), 1.8 * env, 0.2);
        if (rnd() < dt * 3) S.fumee(x, y, z, 3, ra(8, 12), 0.2, 0, 1.6, 0, 1); } }); } });
  piece({ id: 'mine', nom: 'Mine', famille: 'sol', sol: true, motif: 'mine', couleurs: ['vert', 'or'], desc: 'Une gerbe d’étoiles qui jaillit d’un coup du sol, en cône.',
    tirer(S, o) { const x = o.x, z = o.z, y = o.y0 || 1, [a] = couleurs(o, VIVES), g = S.groupe();
      S.flash(g, x, y + 5, z, col(a), 6, 0.1); S.fumee(x, y + 4, z, 6, ra(10, 15), 0.35, 0, 3, 0, 1);
      const nb = Math.round(70 * S.densite), rec = S.rec('mine-etoile');
      for (let i = 0; i < nb; i++) { const an = ra(-0.32, 0.32), v = ra(45, 72), b = ra(-0.3, 0.3);
        S.etoile(rec, x, y, z, Math.sin(an) * v, Math.cos(an) * v, Math.sin(b) * v * 0.5, ra(1.6, 2.4), 2.0, 3.2 * C.SELS[a].eclat, i % 3 ? col(a) : col('or'), null, 2, g); }
      if (S.son && !S.silence) S.son('eclat', x, y, z, { force: 0.7 }); } });
  piece({ id: 'bengale', nom: 'Feu de Bengale', famille: 'sol', sol: true, motif: 'bengale', couleurs: ['rouge', 'vert'], desc: 'Une flamme colorée qui éclaire la fumée et le paysage.',
    tirer(S, o) { const x = o.x, z = o.z, y = (o.y0 || 1) + 1.5, dur = 14, [a] = couleurs(o, ['rouge', 'vert', 'rose', 'bleu']);
      if (S.son && !S.silence) S.son('fontaine', x, y, z, { duree: dur, bengale: true });
      S.emetteur({ duree: dur, t: 0, maj(S, e, dt) { const env = Math.min(1, e.age / 0.8) * Math.min(1, (dur - e.age) / 1.5);
        e.t += dt; if (e.t > 0.05) { e.t = 0; S.etoile(S.rec('flamme-bengale'), x + ra(-0.6, 0.6), y + ra(0, 1), z, 0, 0, 0, 0.3, 14, 3.5 * env * C.SELS[a].eclat, col(a), null, 2, e.g); }
        S.flash(e.g, x, y + 3, z, col(a), 5 * env, 0.25);
        if (rnd() < dt * 5) S.fumee(x + ra(-1, 1), y + 2, z, 2.5, ra(12, 20), 0.3, ra(-0.5, 0.5), 3.2, 0, 1); } }); } });
  piece({ id: 'demi-bombe', nom: 'Bombe sur l’eau', famille: 'sol', sol: true, eau: true, motif: 'eau', couleurs: ['turquoise', 'or'], desc: 'Une bombe qui éclate à la surface : un éventail à ras de l’eau.',
    tirer(S, o) { const [a] = couleurs(o, ['turquoise', 'or', 'vert', 'rouge', 'argent']); const x = o.x, z = o.z - 20, g = S.groupe();
      S.plusTard(0.8, (S) => { charge(S, x, 1, z, g, col(a), 7, 50, 1);
        sphere(S, x, 1, z, g, { n: 130, v: 62, rec: a === 'or' ? 'chrysantheme' : 'pivoine-trainee', c: col(a), vie: [1.6, 2.0], taille: 2.0, eclat: 3.3 * C.SELS[a].eclat, haut: true });
        if (S.son && !S.silence) S.son('eclat', x, 1, z, { force: 1 }); });
      if (S.son && !S.silence) S.son('depart', x, 0, z, { force: 0.5 }); } });

  const FAMILLES = [
    { id: 'spheres', nom: 'Bombes sphériques' },
    { id: 'retombantes', nom: 'Saules et retombantes' },
    { id: 'figures', nom: 'Figures et étoiles vivantes' },
    { id: 'departs', nom: 'Comètes, chandelles, rafales' },
    { id: 'sol', nom: 'Au sol et sur l’eau' },
  ];
  const PAR_ID = {}; for (const p of P) PAR_ID[p.id] = p;
  window.ARTIFICE_CATALOGUE = { preparer, PIECES: P, PAR_ID, FAMILLES, directions, sphere, anneau, figure, charge, fumeeEclat, bombe };
})();

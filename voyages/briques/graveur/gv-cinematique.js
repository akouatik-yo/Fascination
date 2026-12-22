/* Le Graveur à deux mains — cinématique (GV.cine). Fonctions PURES : ni écran, ni horloge, ni GPU.
   Ce fichier est la seule source des trajectoires : la machine en volume, le tracé, la presse et le carnet lisent le
   même état. Marche aussi dans node (globalThis.GV).

   REPÈRES. Tout est en millimètres et en secondes simulées. Repère de l'ATELIER : origine au centre de la feuille,
   x vers la droite, y vers le FOND (le haut de la feuille quand on la regarde), z vers le haut. Repère du PAPIER : le
   même, tourné avec le plateau. Une œuvre ne contient que des coordonnées de papier. La feuille fait 240 × 240 mm
   (de −120 à +120) ; un dessin réussi tient dans ±105.

   UNE TRAJECTOIRE est un Float32Array de quadruplets (x, y, pression, t). pression 0 : plume levée, le trait ne relie
   pas ce point au suivant. Les instants tombent sur une grille FIXE (GV.cine.PAS), jamais sur les images affichées :
   mêmes réglages, mêmes points, quelle que soit la cadence.

   RACCOURCIS POUR LES AUTRES FICHIERS
     GV.cine.tracer(machine, parametres, { duree, t0, pression }) → Float32Array     machine : 'pendules' | 'compas' | 'train' | 'fils'
     GV.cine.duree(machine, parametres) → secondes simulées jusqu'à la fin naturelle (amortie, ou figure refermée)
     GV.cine.defaut(machine) → paramètres complets, à modifier puis à passer à tracer
     GV.cine.flux(machine, parametres) → { avancer(t) → les points nouveaux jusqu'à t }   (tracé progressif : les mêmes points)
*/
(function () {
  'use strict';
  const racine = typeof window !== 'undefined' ? window : globalThis;
  const GV = racine.GV = racine.GV || {};
  const TAU = Math.PI * 2, G = 9810;              // pesanteur en mm/s²
  const PAS = 1 / 240;                            // grille des points, en secondes simulées
  const FEUILLE = 240;                            // côté de la feuille, mm
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const pgcd = (a, b) => { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { const t = a % b; a = b; b = t; } return a; };
  const ppcm = (a, b) => (a && b ? Math.abs(a / pgcd(a, b) * b) : 0);

  /* ═════════ deux cercles : la seule géométrie des bielles et des cordes ═════════
     Point à la distance r1 de (x1,y1) et r2 de (x2,y2). cote = +1 : à gauche quand on va du 1 vers le 2 ; −1 : à droite.
     Rend null si les deux cercles ne se coupent pas. */
  function croiser(x1, y1, r1, x2, y2, r2, cote) {
    const dx = x2 - x1, dy = y2 - y1, d2 = dx * dx + dy * dy, d = Math.sqrt(d2);
    if (!(d > 1e-9) || d > r1 + r2 || d < Math.abs(r1 - r2)) return null;
    const a = (r1 * r1 - r2 * r2 + d2) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a)) * (cote < 0 ? -1 : 1);
    return [x1 + (a * dx - h * dy) / d, y1 + (a * dy + h * dx) / d];
  }

  /* ═════════ un oscillateur amorti, exact entre deux gestes ═════════
     x'' + 2δx' + ω0²x = 0, petits angles. On le décrit par sa position et sa vitesse à un instant : un geste (impulsion,
     blocage, lâcher) ne fait que changer cette description, l'oscillation repart donc toujours d'où elle était. */
  const longueurDe = (f) => G / ((TAU * f) * (TAU * f));                 // longueur utile (mm) d'un pendule de fréquence f (Hz)
  const frequenceDe = (L) => Math.sqrt(G / L) / TAU;
  function osciller(o, t, s) {                                           // o : {f, d, x, v, t, bloque} ; rend [position, vitesse]
    s = s || [0, 0];
    if (o.bloque) { s[0] = o.x; s[1] = 0; return s; }
    const w0 = TAU * o.f, d = Math.min(o.d, w0 * .98), w = Math.sqrt(w0 * w0 - d * d), k = t - o.t;
    const e = Math.exp(-d * k), c = Math.cos(w * k), n = Math.sin(w * k), b = (o.v + d * o.x) / w;
    s[0] = e * (o.x * c + b * n);
    s[1] = e * ((b * w - d * o.x) * c - (o.x * w + d * b) * n);
    return s;
  }
  // amplitude (mm) de l'enveloppe à l'instant t
  function enveloppe(o, t) {
    if (o.bloque) return 0;
    const w0 = TAU * o.f, d = Math.min(o.d, w0 * .98), w = Math.sqrt(w0 * w0 - d * d);
    return Math.hypot(o.x, (o.v + d * o.x) / w) * Math.exp(-d * (t - o.t));
  }

  /* ═════════ 1. L'HARMONOGRAPHE ═════════
     Trois pendules traversent la table et pivotent à son niveau. Le premier (à gauche) balance selon x, le deuxième (au
     fond) selon y : une bielle part de chaque sommet, elles se rejoignent à la plume. La plume est donc l'intersection de
     deux cercles, pas la somme de deux sinus : c'est ce que fait le vrai objet (écart de l'ordre de x²/2L, quelques mm).
     Le troisième (à droite, balance selon x) tire un levier fixé sous le plateau et fait osciller la feuille autour de
     son centre. Approximations : petits angles, tige sans masse, frottement proportionnel à la vitesse. */
  const MONTAGE = {
    bielleX: 380, bielleY: 380,                                           // longueur des deux bielles
    A: [-380, 0], B: [0, 380], C: [380, -120],                            // pivots, dans le plan de la table
    levier: 120, bielleP: 380,                                            // levier du plateau et sa bielle
    hautBielle: 260, hautLevier: 200,                                     // hauteur des articulations au-dessus des pivots
    amplitudeMax: 95, leverMax: 85,                                       // mm au sommet
    longueurMax: 840, longueurMin: 80,                                    // course du poids sur sa tige
  };
  const pendulesDefaut = () => ({
    f: [.55, .55 * 3 / 2 * 1.0012, .55 * 1.0021],                          // Hz : les deux axes, puis le plateau
    a: [78, 74, 34],                                                      // amplitudes de départ, mm au sommet du pendule
    p: [Math.PI / 2, .35, 1.2],                                           // phases de départ, rad
    d: [.0105, .0115, .009],                                              // amortissements, 1/s
    plateau: true,                                                        // le troisième pendule est accroché
    lie: 'bielles',                                                       // 'bielles' (le vrai montage) ou 'ideal' (x et y exactement séparés)
    gestes: [],                                                           // ce que les mains ont fait ensuite, voir geste()
  });
  /* un état vivant. o[0], o[1], o[2] : les trois oscillateurs ; leve : plume levée ; tour : angle ajouté au plateau à la main */
  function pendulesCreer(p) {
    p = Object.assign(pendulesDefaut(), p || {});
    const o = [0, 1, 2].map((i) => {
      const f = p.f[i], d = p.d[i], w = Math.sqrt(Math.max(1e-6, (TAU * f) * (TAU * f) - d * d)), a = i === 2 && !p.plateau ? 0 : p.a[i];
      const x = a * Math.sin(p.p[i]);
      return { f, d, x, v: a * w * Math.cos(p.p[i]) - d * x, t: 0, bloque: false, tenu: false };
    });
    return { p, o, leve: !!p.leve, tour: 0, gestes: (p.gestes || []).slice(), rang: 0, t: 0 };
  }
  /* Un geste est noté pour être rejoué à l'identique : {t, axe, type, …}
       'tenir' / 'mener' {x} : la main tient le poids, il est à x (mm au sommet) ; entre deux 'mener' on interpole
       'lacher' {x, v} ; 'pousser' {v} : vitesse ajoutée ; 'bloquer' ; 'liberer' ; 'accorder' {f} ; 'amortir' {d}
       'plume' {leve} ; 'tourner' {tour} : la feuille posée autrement (rad) ; 'plateau' {oui} */
  function geste(e, g, noter) {
    const o = e.o[g.axe], s = [0, 0];
    if (o) { osciller(o, g.t, s); if (o.tenu) { s[0] = tenuA(e, g.axe, g.t); s[1] = 0; } }
    const poser = (x, v, plus) => { o.x = x; o.v = v; o.t = g.t; Object.assign(o, plus); };
    if (g.type === 'tenir') poser(g.x === undefined ? s[0] : g.x, 0, { bloque: true, tenu: true });
    else if (g.type === 'mener') poser(g.x, 0, { bloque: true, tenu: true });
    else if (g.type === 'lacher') poser(g.x === undefined ? s[0] : g.x, g.v || 0, { bloque: false, tenu: false });
    else if (g.type === 'pousser') { if (!o.bloque) poser(s[0], s[1] + g.v); }
    else if (g.type === 'bloquer') poser(s[0], 0, { bloque: true, tenu: false });
    else if (g.type === 'liberer') poser(s[0], 0, { bloque: false, tenu: false });
    else if (g.type === 'accorder') { poser(s[0], s[1]); o.f = g.f; }
    else if (g.type === 'amortir') { poser(s[0], s[1]); o.d = g.d; }
    else if (g.type === 'plume') e.leve = !!g.leve;
    else if (g.type === 'tourner') e.tour = g.tour;
    else if (g.type === 'plateau') { poser(0, 0, { bloque: !g.oui }); }
    if (noter) { e.gestes.length = e.rang; e.gestes.push(g); e.rang++; }
    return e;
  }
  /* position d'un poids tenu : on va en ligne droite d'un 'mener' au suivant. En direct, le banc ajoute à e.gestes le 'mener'
     de l'image présente AVANT de lire les points qui y conduisent : le rejeu donne donc exactement les mêmes. */
  function tenuA(e, axe, t) {
    const o = e.o[axe];
    for (let i = e.rang; i < e.gestes.length; i++) {
      const n = e.gestes[i]; if (n.axe !== axe) continue;
      if (n.type === 'mener' || (n.type === 'lacher' && n.x !== undefined)) return o.x + (n.x - o.x) * borne((t - o.t) / Math.max(1e-6, n.t - o.t), 0, 1);
      break;
    }
    return o.x;
  }
  // rejoue les gestes notés jusqu'à t
  function avancerGestes(e, t) {
    while (e.rang < e.gestes.length && e.gestes[e.rang].t <= t) {
      const g = e.gestes[e.rang]; geste(e, g); e.rang++;
    }
  }
  /* tout ce que le mécanisme occupe à l'instant t (t croissant) : sommets, plume (atelier), angle du plateau, point du papier */
  const PZ = [0, 0];
  function pendulesLire(e, t, r) {
    r = r || { x: [0, 0, 0], v: [0, 0, 0], plume: [0, 0], angle: 0, papier: [0, 0], leve: false };
    avancerGestes(e, t); e.t = t;
    for (let i = 0; i < 3; i++) { const o = e.o[i]; osciller(o, t, PZ); r.x[i] = o.tenu ? tenuA(e, i, t) : PZ[0]; r.v[i] = o.tenu ? 0 : PZ[1]; }
    const M = MONTAGE; let P;
    if (e.p.lie === 'ideal') P = [r.x[0], r.x[1]];
    else P = croiser(M.A[0] + r.x[0], M.A[1], M.bielleX, M.B[0], M.B[1] + r.x[1], M.bielleY, -1) || [r.x[0], r.x[1]];
    r.plume[0] = P[0]; r.plume[1] = P[1];
    r.angle = e.tour + anglePlateau(r.x[2]);
    versPapier(P[0], P[1], r.angle, r.papier); r.leve = e.leve;
    return r;
  }
  // le levier du plateau pointe vers −y au repos ; sa bielle va au sommet du troisième pendule
  function anglePlateau(x) {
    if (Math.abs(x) < 1e-9) return 0;
    const M = MONTAGE, q = croiser(0, 0, M.levier, M.C[0] + x, M.C[1], M.bielleP, -1);
    return q ? Math.atan2(q[0], -q[1]) : Math.asin(borne(x / M.levier, -1, 1));
  }
  // un point de l'atelier vu depuis la feuille tournée de l'angle a
  function versPapier(x, y, a, s) { s = s || [0, 0]; const c = Math.cos(a), n = Math.sin(a); s[0] = c * x + n * y; s[1] = -n * x + c * y; return s; }
  function versAtelier(x, y, a, s) { s = s || [0, 0]; const c = Math.cos(a), n = Math.sin(a); s[0] = c * x - n * y; s[1] = n * x + c * y; return s; }
  // la durée au bout de laquelle le plus ample des deux axes est retombé à « reste » de son départ
  function pendulesDuree(p, reste) {
    p = Object.assign(pendulesDefaut(), p || {});
    const d = Math.max(1e-4, Math.min(p.d[0], p.d[1])); return Math.min(900, Math.log(1 / (reste || .05)) / d);
  }

  /* ═════════ 2. LE COMPAS AUX MILLE DENTS ═════════
     Une roue de r dents roule sans glisser dans (ou autour) d'un anneau de R dents. Rayon primitif = dents × module / 2.
     tours : angle de la manivelle, en tours. ρ : tours de plateau par tour de manivelle (0 : feuille fixe). */
  const MODULE = 1.2;
  const COFFRET = { anneaux: [96, 105, 120, 144, 150], roues: [24, 28, 30, 32, 36, 40, 42, 45, 48, 50, 52, 56, 60, 63, 64, 70, 72, 75, 80, 84] };
  const rayon = (dents, m) => dents * (m || MODULE) / 2;
  const compasDefaut = () => ({
    R: 105, r: 63, dehors: false,                                         // dents de l'anneau et de la roue ; roule-t-elle autour ?
    trou: .82, angleTrou: 0,                                              // distance du trou en fraction du rayon ; direction
    depart: 0, module: MODULE,                                            // angle de départ de la manivelle (tours)
    train: null,                                                          // { a, b, inverse } : la manivelle entraîne le plateau par deux roues
    vitesse: .25,                                                         // tours de manivelle par seconde simulée
  });
  const compasValide = (p) => (p.dehors ? p.r >= 12 && p.R >= 12 : p.r >= 12 && p.r <= p.R - 10);
  const rapportTrain = (T) => (T ? (T.inverse ? 1 : -1) * T.a / T.b : 0);   // deux roues qui engrènent tournent en sens contraires ; inverse : une roue folle rétablit le sens
  function compasLire(p, tours, s) {
    s = s || { centre: [0, 0], angleRoue: 0, manivelle: 0, plume: [0, 0], angle: 0, papier: [0, 0], contact: [0, 0], deRoue: [0, 0] };
    const m = p.module || MODULE, R = rayon(p.R, m), r = rayon(p.r, m), k = p.dehors ? -1 : 1, f = (tours + (p.depart || 0)) * TAU;
    const E = R - k * r, c = Math.cos(f), n = Math.sin(f);
    // roulement sans glissement : le point de la roue au contact est immobile, d'où ψ = φ (1 ∓ R/r)
    const psi = tours * TAU * (1 - k * p.R / p.r) + (p.angleTrou || 0) + (p.depart || 0) * TAU;
    s.manivelle = f; s.centre[0] = E * c; s.centre[1] = E * n; s.contact[0] = R * c; s.contact[1] = R * n; s.angleRoue = psi;
    const d = p.trou * r; s.plume[0] = s.centre[0] + d * Math.cos(psi); s.plume[1] = s.centre[1] + d * Math.sin(psi);
    s.angle = rapportTrain(p.train) * tours * TAU;
    versPapier(s.plume[0], s.plume[1], s.angle, s.papier);
    return s;
  }
  /* Fermeture EXACTE, en tours de manivelle. Vue du papier, la plume est la somme de deux bras tournants, de vitesses
     a = 1 − ρ (le centre) et b = 1 ∓ R/r − ρ (le trou) tours par tour. La figure se ferme au plus petit τ > 0 tel que τa et
     τb soient entiers. Sans train cela redonne r / pgcd(R, r) ; plume au centre (trou 0) : un seul tour. */
  const frac = (n, d) => { const g = pgcd(n, d) || 1; return d < 0 ? [-n / g, -d / g] : [n / g, d / g]; };
  const moins = (u, v) => frac(u[0] * v[1] - v[0] * u[1], u[1] * v[1]);
  const pgcdQ = (u, v) => frac(pgcd(u[0] * v[1], v[0] * u[1]), u[1] * v[1]);   // plus grand commun diviseur de deux fractions
  function compasFermeture(p) {
    const T = p.train, ro = T ? frac((T.inverse ? 1 : -1) * T.a, T.b) : [0, 1], k = p.dehors ? -1 : 1;
    const a = moins([1, 1], ro), b = moins(frac(p.r - k * p.R, p.r), ro), E = p.R - k * p.r;
    let q = Math.abs(p.trou) < 1e-9 ? a : E === 0 ? b : a[0] === 0 ? b : b[0] === 0 ? a : pgcdQ(a, b);
    if (!q[0]) return { tours: 0, branches: 0, toursMachine: 0 };             // la pointe ne bouge pas sur le papier
    const tours = Math.abs(q[1] / q[0]);
    return {
      tours, tours_exact: [Math.abs(q[1]), Math.abs(q[0])],
      branches: Math.abs(p.trou) < 1e-9 || E === 0 ? 1 : Math.round(Math.abs(tours * (a[0] / a[1] - b[0] / b[1]))),   // nombre de fois où le trou repasse au plus loin
      toursMachine: ppcm(p.r / pgcd(p.R, p.r), T ? T.b / pgcd(T.a, T.b) : 1),  // les roues elles-mêmes retrouvent leur place
    };
  }

  /* ═════════ 3. LE PETIT TRAIN ═════════
     Deux roues fixes de a et b dents engrènent. Chacune porte un maneton (excentricité ea, eb) ; deux bielles partent des
     manetons et se rejoignent à la plume. Une troisième roue c, prise par la première, peut entraîner le plateau. */
  const trainDefaut = () => ({ a: 60, b: 48, c: 0, module: 1.6, ea: 26, eb: 21, pa: 0, pb: 1.1, la: 232, lb: 214, centre: [0, -232], pression: 1, vitesse: .4 });
  function trainLire(p, tours, s) {
    s = s || { angleA: 0, angleB: 0, axeA: [0, 0], axeB: [0, 0], ma: [0, 0], mb: [0, 0], plume: [0, 0], angle: 0, papier: [0, 0], valide: true };
    const ra = rayon(p.a, p.module), rb = rayon(p.b, p.module), D = ra + rb;
    s.axeA[0] = p.centre[0] - D * ra / (ra + rb); s.axeA[1] = p.centre[1]; s.axeB[0] = s.axeA[0] + D; s.axeB[1] = p.centre[1];
    s.angleA = tours * TAU + (p.pa || 0); s.angleB = -tours * TAU * p.a / p.b + (p.pb || 0);
    s.ma[0] = s.axeA[0] + p.ea * Math.cos(s.angleA); s.ma[1] = s.axeA[1] + p.ea * Math.sin(s.angleA);
    s.mb[0] = s.axeB[0] + p.eb * Math.cos(s.angleB); s.mb[1] = s.axeB[1] + p.eb * Math.sin(s.angleB);
    const q = croiser(s.ma[0], s.ma[1], p.la, s.mb[0], s.mb[1], p.lb, 1);
    s.valide = !!q; if (q) { s.plume[0] = q[0]; s.plume[1] = q[1]; }
    s.angle = p.c ? -tours * TAU * p.a / p.c : 0;
    versPapier(s.plume[0], s.plume[1], s.angle, s.papier); return s;
  }
  // les bielles se rejoignent-elles dans toutes les positions ? (extrêmes de la distance entre manetons)
  function trainValide(p) {
    const D = rayon(p.a, p.module) + rayon(p.b, p.module), e = p.ea + p.eb;
    return D + e < p.la + p.lb && Math.max(0, D - e) > Math.abs(p.la - p.lb) && p.ea < rayon(p.a, p.module) && p.eb < rayon(p.b, p.module);
  }
  const trainFermeture = (p) => ({ tours: ppcm(p.b / pgcd(p.a, p.b), p.c ? p.c / pgcd(p.a, p.c) : 1) });

  /* ═════════ 4. LA TABLE AUX DEUX FILS ═════════
     Pupitre incliné : la pointe, lestée, pend à deux cordes qui passent sur deux guides. Sa position est l'intersection
     des deux longueurs, sur la branche BASSE. Une corde ne pousse pas : le domaine permis est là où les deux tirent. */
  const filsDefaut = () => ({
    G: [[-170, 178], [170, 178]],                                         // guides (gauche, droite), déplaçables
    tambour: 14, rapport: [1, 1],                                         // rayon des tambours (mm) ; fraction de corde rendue par tour (0,5 : corde moufflée)
    depart: [0, 0],                                                       // pointe au départ
    gestes: [],                                                           // [{t, l:[l1, l2], leve}] : longueurs enregistrées, interpolées
    boucle: null,
  });
  const LIMITES = { x: 118, y: 118, tension: 3.2 };                        // la feuille, et la tension la plus forte (en poids de la pointe)
  const filsLongueurs = (p, x, y) => [Math.hypot(x - p.G[0][0], y - p.G[0][1]), Math.hypot(x - p.G[1][0], y - p.G[1][1])];
  const filsPosition = (p, l) => croiser(p.G[0][0], p.G[0][1], l[0], p.G[1][0], p.G[1][1], l[1], -1);
  // tensions des deux cordes pour un poids unité tiré vers −y ; négative : la corde devrait pousser, donc elle est molle
  function filsTensions(p, x, y) {
    const l = filsLongueurs(p, x, y), ax = (p.G[0][0] - x) / l[0], ay = (p.G[0][1] - y) / l[0], bx = (p.G[1][0] - x) / l[1], by = (p.G[1][1] - y) / l[1], q = ax * by - bx * ay;
    return Math.abs(q) < 1e-9 ? [Infinity, Infinity] : [-bx / q, ax / q];
  }
  function filsPermis(p, x, y) {
    if (Math.abs(x) > LIMITES.x || Math.abs(y) > LIMITES.y) return false;
    const T = filsTensions(p, x, y); return T[0] > .02 && T[1] > .02 && T[0] < LIMITES.tension && T[1] < LIMITES.tension;
  }
  /* Va des longueurs l (permises) vers les longueurs voulues sans jamais sortir du domaine ni sauter : on glisse le long de
     la frontière en laissant avancer chaque main séparément. bloque : [bool, bool], une corde bloquée ne change JAMAIS. */
  function filsAvancer(p, l, voulu, bloque) {
    const L = [l[0], l[1]], vise = [bloque && bloque[0] ? l[0] : voulu[0], bloque && bloque[1] ? l[1] : voulu[1]];
    const ok = (a, b) => { const q = filsPosition(p, [a, b]); return q && filsPermis(p, q[0], q[1]); };
    const n = Math.max(1, Math.min(64, Math.ceil(Math.max(Math.abs(vise[0] - L[0]), Math.abs(vise[1] - L[1])) / 2)));
    const d = [(vise[0] - L[0]) / n, (vise[1] - L[1]) / n]; let bute = false;
    for (let i = 0; i < n; i++) {
      if (ok(L[0] + d[0], L[1] + d[1])) { L[0] += d[0]; L[1] += d[1]; continue; }
      bute = true; let bouge = false;
      for (const j of [0, 1]) for (let q = 1; q > .05; q *= .5) { const a = L[0] + (j ? 0 : d[0] * q), b = L[1] + (j ? d[1] * q : 0); if (d[j] && ok(a, b)) { L[0] = a; L[1] = b; bouge = true; break; } }
      if (!bouge) break;
    }
    const q = filsPosition(p, L); return { l: L, plume: q, bute };
  }
  // contour du domaine permis (polygone, mm), pour le montrer
  function filsDomaine(p, n) {
    n = n || 96; const haut = [], bas = [];
    for (let i = 0; i <= n; i++) {
      const x = -LIMITES.x + 2 * LIMITES.x * i / n; let y0 = null, y1 = null;
      for (let j = 0; j <= 120; j++) { const y = -LIMITES.y + 2 * LIMITES.y * j / 120; if (filsPermis(p, x, y)) { if (y0 === null) y0 = y; y1 = y; } }
      if (y0 !== null) { bas.push([x, y0]); haut.push([x, y1]); }
    }
    return bas.concat(haut.reverse());
  }
  // longueurs enregistrées à l'instant t
  function filsLire(p, t, s) {
    s = s || { l: [0, 0], plume: [0, 0], angle: 0, papier: [0, 0], leve: false, tambours: [0, 0] };
    const g = p.gestes; let a, b, u = 0;
    if (!g || !g.length) { const l = filsLongueurs(p, p.depart[0], p.depart[1]); a = b = { l, leve: true }; }
    else { let i = 0, j = g.length - 1; if (t <= g[0].t) a = b = g[0]; else if (t >= g[j].t) a = b = g[j]; else { while (j - i > 1) { const m = (i + j) >> 1; if (g[m].t <= t) i = m; else j = m; } a = g[i]; b = g[j]; u = (t - a.t) / Math.max(1e-6, b.t - a.t); } }
    for (const k of [0, 1]) { s.l[k] = a.l[k] + (b.l[k] - a.l[k]) * u; s.tambours[k] = s.l[k] / (p.tambour * p.rapport[k]); }
    const q = filsPosition(p, s.l); if (q) { s.plume[0] = s.papier[0] = q[0]; s.plume[1] = s.papier[1] = q[1]; }
    s.leve = !!a.leve; return s;
  }

  /* ═════════ les trajectoires ═════════ */
  function defaut(m) { return m === 'pendules' ? pendulesDefaut() : m === 'compas' ? compasDefaut() : m === 'train' ? trainDefaut() : filsDefaut(); }
  function duree(m, p) {
    p = Object.assign(defaut(m), p || {});
    if (m === 'pendules') return pendulesDuree(p);
    if (m === 'compas') return Math.min(900, compasFermeture(p).tours / Math.abs(p.vitesse || .25));
    if (m === 'train') return Math.min(900, trainFermeture(p).tours / Math.abs(p.vitesse || .4));
    const g = p.gestes; return g && g.length ? g[g.length - 1].t : 0;
  }
  function lecteurPendules(e, P) { let r; return (t, s, k) => { r = pendulesLire(e, t, r); s[k] = r.papier[0]; s[k + 1] = r.papier[1]; s[k + 2] = r.leve ? 0 : P; s[k + 3] = t; }; }
  // lecteur(t, sortie) : écrit (x, y, pression, t) ; le même pour toutes les machines
  function lecteur(m, p, pression) {
    p = Object.assign(defaut(m), p || {}); const P = pression === undefined ? (p.pression === undefined ? 1 : p.pression) : pression;
    if (m === 'pendules') return lecteurPendules(pendulesCreer(p), P);
    if (m === 'compas') { let r; return (t, s, k) => { r = compasLire(p, t * p.vitesse, r); s[k] = r.papier[0]; s[k + 1] = r.papier[1]; s[k + 2] = P; s[k + 3] = t; }; }
    if (m === 'train') { let r; return (t, s, k) => { r = trainLire(p, t * p.vitesse, r); s[k] = r.papier[0]; s[k + 1] = r.papier[1]; s[k + 2] = r.valide ? P : 0; s[k + 3] = t; }; }
    let r; return (t, s, k) => { r = filsLire(p, t, r); s[k] = r.papier[0]; s[k + 1] = r.papier[1]; s[k + 2] = r.leve ? 0 : P; s[k + 3] = t; };
  }
  /* Tous les points de t0 à t0 + duree, sur la grille. Les roues très démultipliées peuvent demander plus fin : le pas est
     divisé jusqu'à ce qu'aucun segment ne dépasse maxi mm (2 par défaut), donc sans trou ni facette. */
  function tracer(m, p, o) {
    o = o || {}; p = Object.assign(defaut(m), p || {});
    const D = o.duree === undefined ? duree(m, p) : o.duree, t0 = o.t0 || 0, L = lecteur(m, p, o.pression);
    let h = o.pas || pasPour(m, p, o.maxi || 2);
    const n = Math.max(2, Math.ceil(D / h - 1e-6) + 1), s = new Float32Array(n * 4);
    if (t0 > 0) { const z = [0, 0, 0, 0]; L(t0, z, 0); }
    for (let i = 0; i < n; i++) L(t0 + Math.min(D, i * h), s, i * 4);
    return s;
  }
  /* Le même tracé, au fil de l'eau. avancer(t) rend les points de la grille entre le dernier rendu et t. etat : l'état vivant
     des pendules (celui que les mains modifient) au lieu d'un neuf. */
  function flux(m, p, o) {
    o = o || {}; p = Object.assign(defaut(m), p || {});
    const D = o.duree === undefined ? duree(m, p) : o.duree, h = pasPour(m, p, o.maxi || 2), n = Math.max(2, Math.ceil(D / h - 1e-6) + 1);
    const L = o.etat ? lecteurPendules(o.etat, o.pression === undefined ? 1 : o.pression) : lecteur(m, p, o.pression); let i = 0;
    return {
      pas: h, duree: D, get rang() { return i; }, get fini() { return i >= n; },
      avancer(t) {
        const j = t >= D ? n : Math.min(n, Math.floor(t / h + 1e-6) + 1); if (j <= i) return new Float32Array(0);
        const s = new Float32Array((j - i) * 4); for (let k = 0; i < j; i++, k += 4) L(Math.min(D, i * h), s, k); return s;
      },
    };
  }
  function pasPour(m, p, maxi) {
    let v = 0, w = 0;                                                      // vitesse la plus forte (mm/s) et rotation la plus rapide (rad/s)
    if (m === 'pendules') { for (let i = 0; i < 2; i++) { v = Math.hypot(v, TAU * p.f[i] * p.a[i]); w = Math.max(w, TAU * p.f[i]); } v = v * 1.08 + (p.plateau ? TAU * p.f[2] * p.a[2] / MONTAGE.levier * Math.min(120, Math.hypot(p.a[0], p.a[1])) : 0); }
    else if (m === 'compas') { const q = Math.abs(p.vitesse) * TAU, b = Math.abs(1 - (p.dehors ? -1 : 1) * p.R / p.r), ro = Math.abs(rapportTrain(p.train)); w = q * Math.max(1 + ro, b + ro); v = q * (rayon(Math.abs(p.dehors ? p.R + p.r : p.R - p.r), p.module) * (1 + ro) + p.trou * rayon(p.r, p.module) * (b + ro)); }
    else if (m === 'train') { const q = Math.abs(p.vitesse) * TAU; w = q * Math.max(1, p.a / p.b, p.c ? p.a / p.c : 0); v = q * (p.ea + p.eb * p.a / p.b) * 2 + (p.c ? q * p.a / p.c * 100 : 0); }
    const h = Math.min(maxi / Math.max(1, v), .08 / Math.max(.1, w));      // longueur de segment, et angle ≤ 5° d'un segment à l'autre
    let k = 1; while (PAS / k > h && k < 24) k++; return PAS / k;
  }
  // encombrement d'une trajectoire : [xmin, ymin, xmax, ymax], longueur tracée (mm)
  function mesurer(s) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9, l = 0;
    for (let i = 0; i < s.length; i += 4) { const x = s[i], y = s[i + 1]; if (s[i + 2] > 0) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; if (i && s[i - 2] > 0) l += Math.hypot(x - s[i - 4], y - s[i - 3]); } }
    return { cadre: [a, b, c, d], longueur: l };
  }

  GV.cine = {
    PAS, FEUILLE, TAU, G, MODULE, MONTAGE, COFFRET, LIMITES,
    pgcd, ppcm, borne, croiser, versPapier, versAtelier, rayon,
    osciller, enveloppe, longueurDe, frequenceDe,
    pendules: { defaut: pendulesDefaut, creer: pendulesCreer, lire: pendulesLire, geste, duree: pendulesDuree, anglePlateau },
    compas: { defaut: compasDefaut, lire: compasLire, fermeture: compasFermeture, valide: compasValide, rapportTrain },
    train: { defaut: trainDefaut, lire: trainLire, fermeture: trainFermeture, valide: trainValide },
    fils: { defaut: filsDefaut, longueurs: filsLongueurs, position: filsPosition, tensions: filsTensions, permis: filsPermis, avancer: filsAvancer, domaine: filsDomaine, lire: filsLire },
    defaut, duree, lecteur, tracer, flux, mesurer, pasPour,
    // intervalles : rapport des fréquences (axe y / axe x)
    INTERVALLES: [['unisson', 1, 1], ['octave', 2, 1], ['quinte', 3, 2], ['quarte', 4, 3], ['tierce', 5, 4], ['tierce mineure', 6, 5], ['sixte', 5, 3], ['douzième', 3, 1], ['dixième', 5, 2]],
  };
})();

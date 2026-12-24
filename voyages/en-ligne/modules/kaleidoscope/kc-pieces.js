/* La Cathédrale de poche · kc-pieces.js : les objets de la chambre (agent A). Contrat : CONTRAT.md §4.
   Tout est procédural et coïncide avec la physique : un contour (rendu, plombs du vitrail) et des parties convexes (contacts).
   Cinq charges :
     eclats    verre teinté dans la masse, minces (sucre cuit) ou épais (presque noirs au bord), cassures obliques, bords polis
               ou ébréchés, stries, bulles ; quelques billes ; l'éclat cobalt à encoche et sa bulle en poire ; un ambre « soleil ».
     perles    billes de verre (lentilles), perles percées, perles de métal, cabochons laiteux.
     huile     gouttes colorées molles dans un bain, parmi quelques éclats ; repos très lent.
     doreur    feuille d'or (transmet le vert), rouages et boucles de laiton, paillettes, quelques éclats ambrés.
     phosphore la matière Noctiluca : verre qui luit, perles de lumière, sur une palette d'abysses.
   Couleur : `couleur` = lumière transmise (LINÉAIRE) pour une épaisseur 1 ; on en tire l'absorption (Beer-Lambert),
   si bien qu'une pièce deux fois plus épaisse est le carré de cette couleur. Tailles : surface totale réglée pour remplir
   ~55 % de chaque couche, 3 ou 4 très grosses pièces, beaucoup de moyennes, quelques petites. */
(function () {
  'use strict';
  const KC = (window.KC = window.KC || {});
  const TAU = Math.PI * 2;
  const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });

  /* natures (codes lus par kc-cellule) */
  const N = { eclat: 0, cobalt: 1, bille: 2, perle: 3, metal: 4, cabochon: 5, feuille: 6, rouage: 7, fil: 8, goutte: 9, lueur: 10, luciole: 11, objet: 12 };
  const PALETTE_ABYSSES = ['#16e0ff', '#2f6bff', '#8a4dff', '#2affc6', '#e9fbff', '#4fb6ff'];

  /* le cobalt à encoche (repère local, y vers le haut) : contour concave et trois parties convexes pour les contacts */
  const COBALT = [[-0.20, -0.02], [-0.10, -0.10], [0.07, -0.09], [0.21, 0.0], [0.10, 0.075], [0.02, 0.02], [-0.05, 0.085], [-0.17, 0.065]];
  const COBALT_PARTS = [
    [[-0.20, -0.02], [-0.10, -0.10], [0.07, -0.09], [0.21, 0.0], [0.02, 0.02]],
    [[0.21, 0.0], [0.10, 0.075], [0.02, 0.02]],
    [[-0.20, -0.02], [0.02, 0.02], [-0.05, 0.085], [-0.17, 0.065]]
  ];

  function aire(v) { let s = 0; const n = v.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += v[2 * i] * v[2 * j + 1] - v[2 * j] * v[2 * i + 1]; } return Math.abs(s) / 2; }
  function echelle(v, k) { const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = v[i] * k; return o; }

  /* un éclat : enveloppe de points tirés sur une ellipse cabossée → arêtes franches, angles vifs, formes allongées ou trapues */
  function formeEclat(al, r) {
    const n = 4 + Math.floor(al() * 4), pts = [];
    const allong = 1 + al() * al() * 1.1, axe = al() * TAU, ca = Math.cos(axe), sa = Math.sin(axe);
    for (let i = 0; i < n + 2; i++) {
      const t = (i / (n + 2)) * TAU + (al() - 0.5) * 0.9, l = r * (0.55 + al() * 0.6);
      const x = Math.cos(t) * l * allong, y = Math.sin(t) * l / Math.sqrt(allong);
      pts.push(x * ca - y * sa, x * sa + y * ca);
    }
    let h = KC.physique && KC.physique.enveloppe ? KC.physique.enveloppe(pts) : Float64Array.from(pts);
    // au plus 9 sommets : on retire les plus plats
    while (h.length / 2 > 9) {
      let best = Infinity, bi = 0; const m = h.length / 2;
      for (let i = 0; i < m; i++) { const a = (i + m - 1) % m, b = (i + 1) % m; const c = Math.abs((h[2 * i] - h[2 * a]) * (h[2 * b + 1] - h[2 * a + 1]) - (h[2 * i + 1] - h[2 * a + 1]) * (h[2 * b] - h[2 * a])); if (c < best) { best = c; bi = i; } }
      h = Float64Array.from([...h.slice(0, 2 * bi), ...h.slice(2 * bi + 2)]);
    }
    return Float32Array.from(h);
  }
  function rouage(r, dents) { // contour d'un rouage (rendu : silhouette précise faite dans le nuanceur ; ici le cercle des dents)
    const o = new Float32Array(32);
    for (let i = 0; i < 16; i++) { const t = (i / 16) * TAU; o[2 * i] = Math.cos(t) * r; o[2 * i + 1] = Math.sin(t) * r; }
    return o;
  }

  function couleurs(palette, charge) {
    if (charge === 'phosphore') return PALETTE_ABYSSES.map(lin);
    const p = (KC.PALETTES && KC.PALETTES[palette]) || { hex: ['#1d52e0', '#d61b34', '#0ca864', '#f4a214', '#822cc9', '#f2f6ff'] };
    return p.hex.map(lin);
  }
  /* couleur transmise « juste » : les teintes vives de la palette, un peu adoucies pour que l'épaisseur fasse le reste */
  const doux = (c, k) => c.map((x) => Math.min(0.97, Math.pow(x, k)));

  /* ---------- la planche de l'artisan (image générée, 24 objets détourés) ----------
     enveloppe convexe de chaque objet tirée de l'alpha (repère : centre du cadre, unité = demi-côté, y vers le haut),
     matière (son, rendu), part de lumière transmise, poids de taille, couleur moyenne (linéaire), charges : p perles, d doreur */
  const OBJETS = [
    ['perle dorée', 'or', 0, 0.3, [0.572, 0.425, 0.196], 'pd', [-0.967, 0.016, -0.805, 0.537, -0.285, 0.927, 0.138, 0.959, 0.626, 0.732, 0.919, 0.244, 0.951, -0.049, 0.724, -0.602, 0.138, -0.927, -0.317, -0.894, -0.61, -0.732, -0.87, -0.407]],
    ['perle argentée', 'metal', 0, 0.3, [0.44, 0.416, 0.38], 'pd', [-0.892, 0.323, -0.523, 0.815, 0.092, 0.969, 0.523, 0.815, 0.923, 0.2, 0.923, -0.2, 0.615, -0.723, 0.277, -0.908, -0.154, -0.938, -0.585, -0.754, -0.769, -0.569, -0.954, -0.077]],
    ['cabochon bleu', 'verre', 0.85, 0.5, [0.032, 0.053, 0.38], 'p', [-0.92, 0.327, -0.733, 0.647, -0.147, 0.967, 0.307, 0.913, 0.76, 0.593, 0.947, 0.167, 0.947, -0.127, 0.733, -0.607, 0.12, -0.953, -0.36, -0.9, -0.76, -0.607, -0.973, -0.073]],
    ['cabochon rubis', 'verre', 0.85, 0.5, [0.396, 0.039, 0.067], 'p', [-0.947, 0.193, -0.787, 0.54, -0.387, 0.887, 0.12, 0.967, 0.707, 0.647, 0.947, 0.167, 0.893, -0.393, 0.68, -0.713, 0.36, -0.9, -0.413, -0.873, -0.787, -0.58, -0.92, -0.313]],
    ['mica', 'verre', 0.75, 0.8, [0.518, 0.48, 0.432], 'd', [-0.979, -0.439, -0.958, 0.026, -0.661, 0.429, -0.196, 0.704, 0.354, 0.894, 0.714, 0.746, 0.862, 0.598, 0.947, 0.09, 0.926, -0.376, 0.714, -0.757, 0.228, -0.884, -0.704, -0.587]],
    ['feuille d’or', 'or', 0.12, 0.8, [0.679, 0.515, 0.215], 'd', [-0.978, -0.303, -0.753, 0.685, -0.663, 0.753, 0.393, 0.865, 0.82, 0.753, 0.955, 0.618, 0.955, 0.483, 0.573, -0.483, 0.371, -0.663, -0.034, -0.865, -0.146, -0.865, -0.775, -0.551]],
    ['boucle de laiton', 'metal', 0, 0.55, [0.454, 0.333, 0.136], 'd', [-0.924, 0.215, -0.646, 0.696, -0.342, 0.899, 0.139, 0.975, 0.696, 0.671, 0.924, 0.19, 0.924, -0.139, 0.722, -0.595, 0.316, -0.899, -0.139, -0.949, -0.519, -0.797, -0.873, -0.367]],
    ['rouage de laiton', 'metal', 0, 0.6, [0.373, 0.241, 0.069], 'd', [-0.976, -0.083, -0.905, 0.345, -0.69, 0.679, -0.357, 0.893, 0.024, 0.964, 0.738, 0.631, 0.952, 0.226, 0.833, -0.536, 0.548, -0.821, -0.143, -0.94, -0.571, -0.798, -0.833, -0.512]],
    ['roue d’acier', 'metal', 0, 0.6, [0.268, 0.258, 0.239], 'd', [-0.93, 0.297, -0.721, 0.645, -0.372, 0.878, 0.349, 0.878, 0.721, 0.645, 0.93, 0.297, 0.953, -0.169, 0.558, -0.797, 0.186, -0.936, -0.488, -0.843, -0.837, -0.517, -0.977, -0.122]],
    ['coquillage', 'perle', 0.1, 0.5, [0.591, 0.463, 0.37], 'd', [-0.854, 0.35, -0.358, 0.818, 0.314, 0.934, 0.752, 0.73, 0.927, 0.35, 0.927, -0.058, 0.781, -0.409, 0.431, -0.701, -0.182, -0.905, -0.416, -0.905, -0.883, -0.613, -0.971, -0.35]],
    ['nacre', 'perle', 0.35, 0.7, [0.697, 0.651, 0.649], 'pd', [-0.98, -0.091, -0.513, 0.457, -0.249, 0.64, 0.523, 0.822, 0.766, 0.66, 0.949, -0.051, 0.827, -0.335, 0.442, -0.761, 0.34, -0.802, -0.411, -0.782, -0.655, -0.68, -0.898, -0.477]],
    ['pétale de rose', 'perle', 0.55, 0.8, [0.675, 0.26, 0.333], 'd', [-0.779, 0.512, -0.593, 0.698, -0.198, 0.93, 0.105, 0.953, 0.686, 0.837, 0.942, 0.465, 0.942, 0.256, 0.616, -0.442, 0.384, -0.581, -0.593, -0.953, -0.709, -0.907, -0.965, -0.163]],
    ['pétale de bleuet', 'perle', 0.5, 0.8, [0.212, 0.26, 0.791], 'd', [-0.918, -0.902, -0.59, 0.082, -0.306, 0.847, 0.044, 0.956, 0.306, 0.956, 0.437, 0.913, 0.787, 0.672, 0.874, 0.41, 0.874, 0.388, 0.678, -0.18, 0.546, -0.377, -0.852, -0.967]],
    ['plume', 'perle', 0.3, 1.0, [0.185, 0.275, 0.259], 'd', [-0.784, -0.053, -0.595, 0.263, -0.258, 0.621, 0.142, 0.895, 0.647, 0.958, 0.837, 0.811, 0.858, 0.474, 0.732, 0.137, 0.184, -0.558, -0.3, -0.789, -0.784, -0.958, -0.868, -0.684]],
    ['graine de lin', 'perle', 0.15, 0.3, [0.371, 0.168, 0.093], 'd', [-0.902, -0.26, -0.61, 0.26, -0.057, 0.65, 0.496, 0.748, 0.854, 0.585, 0.951, 0.39, 0.886, 0.065, 0.691, -0.26, 0.431, -0.488, -0.122, -0.715, -0.87, -0.715, -0.967, -0.618]],
    ['graine d’érable', 'perle', 0.5, 0.8, [0.639, 0.439, 0.229], 'd', [-0.982, -0.249, -0.891, -0.086, -0.765, 0.023, 0.303, 0.457, 0.538, 0.511, 0.701, 0.511, 0.9, 0.421, 0.973, 0.24, 0.864, 0.005, 0.719, -0.14, 0.376, -0.303, -0.91, -0.502]],
    ['résine ambrée', 'verre', 0.88, 0.5, [0.689, 0.29, 0.031], 'pd', [-0.629, 0.129, -0.347, 0.647, -0.112, 0.929, 0.076, 0.953, 0.406, 0.553, 0.641, 0.106, 0.712, -0.365, 0.594, -0.671, 0.241, -0.929, -0.112, -0.953, -0.488, -0.788, -0.724, -0.365]],
    ['résine verte', 'verre', 0.88, 0.5, [0.021, 0.289, 0.064], 'pd', [-0.729, -0.082, -0.541, 0.388, -0.094, 0.929, 0.094, 0.953, 0.518, 0.388, 0.706, -0.082, 0.706, -0.341, 0.565, -0.694, 0.141, -0.953, -0.141, -0.953, -0.4, -0.859, -0.659, -0.576]],
    ['rocaille turquoise', 'verre', 0.15, 0.28, [0.076, 0.377, 0.304], 'p', [-0.883, 0.279, -0.523, 0.784, 0.054, 0.964, 0.523, 0.784, 0.703, 0.604, 0.883, 0.207, 0.883, -0.225, 0.739, -0.55, 0.27, -0.91, -0.09, -0.946, -0.595, -0.73, -0.883, -0.261]],
    ['millefiori', 'verre', 0.3, 0.42, [0.35, 0.299, 0.319], 'p', [-0.762, 0.592, -0.327, 0.918, 0.109, 0.973, 0.571, 0.782, 0.816, 0.483, 0.925, -0.17, 0.816, -0.469, 0.517, -0.796, -0.082, -0.959, -0.571, -0.769, -0.762, -0.578, -0.952, -0.116]],
    ['quartz', 'verre', 0.92, 0.6, [0.697, 0.683, 0.67], 'd', [-0.817, -0.484, -0.71, -0.097, -0.602, 0.075, 0.172, 0.785, 0.559, 0.957, 0.645, 0.957, 0.796, 0.634, 0.71, -0.247, 0.624, -0.462, -0.172, -0.871, -0.452, -0.957, -0.796, -0.613]],
    ['sequin cuivré', 'or', 0, 0.3, [0.549, 0.292, 0.188], 'd', [-0.874, 0.385, -0.538, 0.804, -0.063, 0.972, 0.301, 0.916, 0.72, 0.636, 0.944, -0.063, 0.72, -0.622, 0.301, -0.902, -0.203, -0.93, -0.566, -0.762, -0.874, -0.371, -0.958, -0.007]],
    ['étoile de mer', 'perle', 0.1, 0.8, [0.635, 0.414, 0.183], 'd', [-0.96, 0.337, -0.05, 0.891, 0.01, 0.911, 0.921, 0.337, 0.96, 0.297, 0.96, 0.238, 0.624, -0.832, 0.604, -0.871, 0.525, -0.891, -0.624, -0.851, -0.663, -0.812, -0.98, 0.277]],
    ['aile de libellule', 'verre', 0.93, 1.0, [0.504, 0.438, 0.347], 'd', [-0.965, -0.074, -0.493, 0.153, 0.502, 0.45, 0.764, 0.45, 0.974, 0.258, 0.904, 0.1, 0.537, -0.214, 0.153, -0.389, -0.074, -0.441, -0.441, -0.441, -0.651, -0.389, -0.965, -0.214]]
  ].map(([nom, matiere, trans, w, couleur, charges, v], index) => ({ nom, matiere, trans, w, couleur, charges, v: Float32Array.from(v), index }));
  KC.OBJETS_ARTISAN = OBJETS;

  /* ---------- fabrication d'une composition ----------
     `nombre` compte les pièces notables ; la chambre reçoit en plus des « menus » (éclats minuscules, rocailles, paillettes,
     plancton), environ autant, pour 80 à 120 objets en tout : beaucoup de petites, quelques grandes. */
  function plan(charge, n, al) {
    const P = [], obj = (filtre) => { const l = OBJETS.filter((o) => o.charges.includes(filtre)); return l[Math.floor(al() * l.length)]; };
    const moyen = () => (al() < 0.5 ? 0.22 + al() * 0.3 : 0.5 + al() * 0.5);
    for (let i = 0; i < n; i++) {
      let e = { nat: 'eclat', w: moyen() };
      if (charge === 'eclats') {
        if (i === 0) e = { nat: 'cobalt', w: 1.5 };
        else if (i === 1 && n > 4) e = { nat: 'soleil', w: 1.25 };
        else if (i < 5) e.w = 1.3 + al() * 0.5;                       // trois grandes seulement
        else if (al() < 0.2) e = { nat: 'bille', w: 0.22 + al() * 0.25 };
      } else if (charge === 'perles') {
        const r = al();
        e = r < 0.26 ? { nat: 'bille', w: 0.3 + al() * 0.5 } : r < 0.44 ? { nat: 'perle', w: 0.3 + al() * 0.5 } : r < 0.56 ? { nat: 'metal', w: 0.15 + al() * 0.15 }
          : r < 0.66 ? { nat: 'cabochon', w: 0.4 + al() * 0.6 } : r < 0.92 ? { nat: 'objet', o: obj('p') } : { nat: 'eclat', w: 0.8 + al() };
      } else if (charge === 'huile') {
        e = al() < 0.5 ? { nat: 'goutte', w: 0.5 + al() * 1.6 } : { nat: 'eclat', w: moyen() };
      } else if (charge === 'doreur') {
        const r = al();
        e = r < 0.66 ? { nat: 'objet', o: obj('d') } : r < 0.74 ? { nat: 'feuille', w: 0.3 + al() * 0.5 } : r < 0.82 ? { nat: 'metal', w: 0.15 + al() * 0.12 } : { nat: 'eclat', w: moyen(), ambre: true };
      } else if (charge === 'phosphore') {
        e = i === 0 ? { nat: 'cobalt', w: 2.2 } : al() < 0.3 ? { nat: 'luciole', w: 0.2 + al() * 0.35 } : { nat: 'lueur', w: moyen() };
      }
      if (e.nat === 'objet') e.w = e.o.w * (0.8 + al() * 0.5);
      P.push(e);
    }
    if (n <= 1) return P;
    const m = Math.min(120 - n, Math.round(n * 1.15));
    for (let i = 0; i < m; i++) {
      let e;
      const w = 0.08 + al() * 0.2;
      if (charge === 'eclats') e = al() < 0.72 ? { nat: 'eclat', w, menu: true } : { nat: 'bille', w: w * 0.7, menu: true };
      else if (charge === 'perles') e = al() < 0.5 ? { nat: 'perle', w: w * 0.8, menu: true } : al() < 0.5 ? { nat: 'metal', w: w * 0.5, menu: true } : { nat: 'bille', w, menu: true };
      else if (charge === 'huile') e = al() < 0.6 ? { nat: 'goutte', w: w * 1.2, menu: true } : { nat: 'eclat', w, menu: true };
      else if (charge === 'doreur') e = al() < 0.3 ? { nat: 'feuille', w: w * 0.7, menu: true } : al() < 0.5 ? { nat: 'objet', o: OBJETS[21], w: w * 1.4, menu: true } : { nat: 'metal', w: w * 0.5, menu: true };
      else e = al() < 0.6 ? { nat: 'luciole', w: w * 0.6, menu: true } : { nat: 'lueur', w, menu: true };
      P.push(e);
    }
    return P;
  }

  function fabriquer(o) {
    const al = KC.alea ? KC.alea((o.graine >>> 0) || 1) : Math.random;
    const charge = o.charge || 'eclats', n = Math.max(1, Math.min(90, o.nombre | 0 || 46));
    const cols = couleurs(o.palette, charge), L = [];
    const tire = (arr) => arr[Math.floor(al() * arr.length)];
    const P = plan(charge, n, al), unique = n === 1;
    // surface visée : 66 % de chacune des deux couches (une seule pièce : petite)
    const F = o.remplissage || (charge === 'phosphore' ? 0.42 : 0.75), cible = unique ? 0.06 : 2 * F * Math.PI;   // phosphore : de la mer noire entre les lueurs
    const sw = P.reduce((s, p) => s + p.w, 0);
    P.forEach((e, i) => {
      const { nat } = e;
      const A = (cible * e.w) / sw;
      let r = Math.sqrt(A / Math.PI);
      // toutes les propriétés d'emblée et dans le même ordre : les pièces ont une seule forme, la physique les lit bien plus vite
      const u = undefined, p = { id: i + 1, x: 0, y: 0, a: al() * TAU, couche: i % 2, graine: Math.floor(al() * 1e6) / 1e6, charge, menu: !!e.menu,
        vx: 0, vy: 0, w: 0, r: u, local: u, parts: u, decor: u, nature: u, matiere: u, couleur: u, epaisseur: u, biseau: u, ebreche: u, stries: u, bulles: u, trou: u,
        cobalt: u, soleil: u, huile: u, objet: u, nom: u, trans: u, echelleObjet: u, densite: u, mu: u, muP: u, muS: u, muW: u, rest: u, visq: u, epingle: u,
        _prete: false, _parts: u, _m: 0, _I: 0, _rb: 0, _dort: false, _tRepos: 0, _gDort: 0, _i: 0, _place: false };
      const c = tire(cols);
      if (nat === 'cobalt') {
        const k = Math.min(1.2, Math.max(0.55, r / 0.17));
        p.local = Float32Array.from(COBALT.flat().map((v) => v * k));
        p.parts = COBALT_PARTS.map((q) => ({ poly: q.flat().map((v) => v * k) }));
        p.decor = [[-0.085 * k, -0.012 * k, 0.024 * k, 0.5]]; // la bulle en poire : x, y, taille, inclinaison
        p.cobalt = true; p.couche = 0;
        if (charge === 'phosphore') { p.nature = N.lueur; p.matiere = 'phosphore'; p.couleur = lin('#3d7bff'); p.epaisseur = 0.8; p.biseau = 0.006; }
        else { p.nature = N.cobalt; p.matiere = 'verre'; p.couleur = [0.035, 0.11, 0.86]; p.epaisseur = 1.1; p.biseau = 0.005 * k; p.ebreche = 0.5; }
      } else if (nat === 'eclat' || nat === 'soleil' || nat === 'feuille' || nat === 'lueur') {
        r = Math.min(0.34, Math.max(0.018, r * 1.18));
        let loc = formeEclat(al, r);
        const k = Math.sqrt(A / Math.max(1e-6, aire(loc)));
        loc = echelle(loc, Math.min(1.6, Math.max(0.6, k)));
        p.local = loc;
        const fin = e.menu ? 0.5 : 1;
        if (nat === 'feuille') {
          p.nature = N.feuille; p.matiere = 'or'; p.couleur = [0.16, 0.42, 0.12]; p.epaisseur = 0.6; p.biseau = 0.003;
          p.densite = 0.5; p.muP = 0.42; p.muS = 0.6;
        } else if (nat === 'lueur') {
          p.nature = N.lueur; p.matiere = 'phosphore'; p.couleur = c; p.epaisseur = 0.5 + al() * 0.6; p.biseau = (0.004 + al() * 0.004) * fin;
          p.muP = 0.03; p.muS = 0.04; p.visq = 0.5;
        } else {
          p.nature = N.eclat; p.matiere = 'verre';
          const mince = al() < 0.4;
          p.epaisseur = mince ? 0.28 + al() * 0.25 : 0.6 + al() * 0.7;
          p.couleur = nat === 'soleil' ? [1.0, 0.64, 0.1] : e.ambre ? doux(lin(tire(['#e0a030', '#c9761a', '#f1c25a'])), 1) : doux(c, 0.9);
          if (nat === 'soleil') { p.epaisseur = 1.15; p.soleil = true; p.couche = 1; }
          p.biseau = ((mince ? 0.0025 : 0.004) + al() * 0.0035) * fin;   // largeur du biseau (les cassures obliques sont plus larges)
          p.ebreche = !e.menu && al() < 0.45 ? 0.35 + al() * 0.5 : 0;   // part des arêtes ébréchées
          p.stries = al() < 0.5 ? al() : 0;                             // fines stries internes
          p.bulles = !e.menu && al() < 0.4 ? 1 + Math.floor(al() * 2) : 0;
        }
      } else if (nat === 'objet') {
        const ob = e.o, s = Math.min(0.2, Math.max(0.025, Math.sqrt(A / Math.max(1e-4, aire(ob.v)))));
        p.nature = N.objet; p.objet = ob.index; p.nom = ob.nom; p.matiere = ob.matiere; p.trans = ob.trans; p.echelleObjet = s;
        p.local = echelle(ob.v, s); p.couleur = ob.couleur.slice(); p.epaisseur = 1;
        if (ob.matiere === 'metal' || ob.matiere === 'or') { p.densite = 2.5; p.rest = 0.3; }
        if (/perle|rocaille|millefiori/.test(ob.nom)) { p.muP = 0.05; p.muS = 0.08; p.muW = 0.3; }
      } else if (nat === 'bille' || nat === 'luciole') {
        r = Math.min(0.08, Math.max(0.014, r));
        p.r = r; p.nature = nat === 'bille' ? N.bille : N.luciole; p.matiere = nat === 'bille' ? 'verre' : 'phosphore';
        p.couleur = nat === 'bille' ? (al() < 0.4 ? [0.95, 0.96, 0.97] : doux(c, 0.35)) : c;
        p.epaisseur = 1; p.muP = 0.035; p.muS = 0.05; p.muW = 0.3; p.mu = 0.3; p.rest = 0.3; p.densite = 1.3;
        if (nat === 'luciole') { p.muP = 0.02; p.muS = 0.03; p.visq = 0.5; }
      } else if (nat === 'perle') {
        r = Math.min(0.09, Math.max(0.014, r)); p.r = r; p.nature = N.perle; p.matiere = 'perle';
        p.couleur = al() < 0.55 ? [0.92, 0.88, 0.84] : doux(c, 0.4); p.epaisseur = 1; p.trou = 0.3 + al() * 0.12;
        p.muP = 0.05; p.muS = 0.08; p.muW = 0.3; p.rest = 0.25;
      } else if (nat === 'metal') {
        r = Math.min(0.05, Math.max(0.012, r)); p.r = r; p.nature = N.metal; p.matiere = 'metal';
        p.couleur = al() < 0.5 ? [0.95, 0.7, 0.32] : [0.78, 0.79, 0.82]; p.epaisseur = 1; p.densite = 3;
        p.muP = 0.04; p.muS = 0.06; p.muW = 0.25; p.rest = 0.35;
      } else if (nat === 'cabochon') {
        r = Math.min(0.11, Math.max(0.03, r)); p.r = r; p.nature = N.cabochon; p.matiere = 'verre';
        p.couleur = doux(c, 0.5); p.epaisseur = 1; p.muP = 0.25; p.muS = 0.35;
      } else if (nat === 'goutte') {
        r = Math.min(0.15, Math.max(0.02, r)); p.r = r; p.nature = N.goutte; p.matiere = 'huile';
        p.couleur = doux(c, 0.7); p.epaisseur = 0.8; p.huile = true; p.visq = 1.6; p.muP = 0.02; p.muS = 0.02; p.mu = 0.05; p.rest = 0;
        p.densite = 0.6;
      }
      L.push(p);
    });
    placer(L, al, charge);
    return L;
  }

  /* ---------- les grains : une couche décorative sans contacts ----------
     petits éclats, perles minuscules, paillettes, plancton lumineux. Chaque grain est posé près d'une pièce (son « hôte »,
     tiré au hasard, donc indépendant des positions) et suit son mouvement : il roule et tombe avec elle, sans coût physique.
     t : 0 éclat (verre), 1 perle minuscule, 2 paillette (petit miroir incliné), 3 plancton (lueur) */
  const NB_GRAINS = { eclats: 500, perles: 470, doreur: 490, huile: 220, phosphore: 510 };
  function fabriquerGrains(charge, palette, graine, L) {
    const nb = NB_GRAINS[charge] || 0;
    if (L.length < 4 || !nb) return [];
    const al = KC.alea ? KC.alea(((graine >>> 0) || 1) ^ 0x6a5c) : Math.random;
    const cols = couleurs(palette, charge), G = [];
    const OR = [[1.0, 0.72, 0.3], [0.95, 0.55, 0.32], [0.86, 0.86, 0.9], [1.0, 0.82, 0.45]];
    for (let i = 0; i < nb; i++) {
      const h = L[Math.floor(al() * L.length)], rb = rayonBord(h) || h.r || 0.05;
      const ang = al() * TAU, d = rb * (0.7 + 0.65 * al()), r = 0.007 + al() * al() * 0.024;   // autour de l'hôte, souvent dans les interstices
      let t = 0, c = doux(cols[Math.floor(al() * cols.length)], 0.8);
      const x = al();
      if (charge === 'eclats') t = x < 0.72 ? 0 : x < 0.86 ? 1 : 2;
      else if (charge === 'perles') { t = x < 0.6 ? 1 : x < 0.8 ? 2 : 0; if (t === 1 && al() < 0.4) c = [0.9, 0.86, 0.8]; }
      else if (charge === 'doreur') { t = x < 0.6 ? 2 : x < 0.85 ? 0 : 1; c = t === 0 ? doux(lin(['#e0a030', '#c9761a', '#f1c25a'][Math.floor(al() * 3)]), 1) : OR[Math.floor(al() * OR.length)]; }
      else if (charge === 'huile') t = x < 0.7 ? 0 : 1;
      else t = 3;
      if (t === 2 && charge !== 'doreur' && al() < 0.6) c = OR[Math.floor(al() * OR.length)];
      G.push({ h, lx: Math.cos(ang) * d, ly: Math.sin(ang) * d, la: al() * TAU, r: t === 3 ? r * 1.6 : r, t, c, g: al(), tx: (al() - 0.5) * 1.6, ty: (al() - 0.5) * 1.6 });
    }
    return G;
  }

  /* placement de départ : tirage sans trop de chevauchement dans le haut, puis la chute fait le reste */
  function placer(L, al, charge) {
    const tri = [...L].sort((a, b) => (b.r || 0.1) - (a.r || 0.1));
    for (const p of tri) {
      const rb = rayonBord(p);
      if (p.cobalt && charge === 'eclats') { p.x = 0.0; p.y = -0.4; p.a = Math.PI / 2 + 0.05; continue; }
      if (p.soleil) { p.x = 0.0; p.y = -0.12; continue; }
      let best = null, bd = -Infinity;
      for (let essai = 0; essai < 40; essai++) {
        const t = al() * TAU, q = Math.sqrt(al()) * Math.max(0, 0.98 - rb);
        const x = Math.cos(t) * q, y = Math.sin(t) * q;
        let d = Infinity;
        for (const o of L) if (o !== p && o._place && o.couche === p.couche) d = Math.min(d, Math.hypot(o.x - x, o.y - y) - rayonBord(o) * 0.8 - rb * 0.8);
        if (d > bd) { bd = d; best = [x, y]; }
        if (d > 0) break;
      }
      p.x = best[0]; p.y = best[1]; p._place = true;
    }
    for (const p of L) p._place = false;
  }
  function rayonBord(p) {
    if (p._rbord) return p._rbord;
    if (!p.local) return p.r || 0.05;
    let m = 0; for (let i = 0; i < p.local.length; i += 2) m = Math.max(m, Math.hypot(p.local[i], p.local[i + 1]));
    return (p._rbord = m);
  }

  let tour = 0, enAttente = false;
  const completer = (o) => Object.assign({ charge: 'eclats', palette: 'vitrail', nombre: 46, graine: 1 }, o || {});
  const cle = (o) => [o.charge, o.palette, o.nombre, o.graine].join('|');
  function preparer(L) {
    for (const p of L) if (KC.physique && KC.physique.preparer) KC.physique.preparer(p, p.densite);
    for (const p of L) if (!p.r) p.r = rayonBord(p);
  }
  function installer(o, L, grains) {
    enAttente = false;
    P.reglage = { charge: o.charge, palette: o.palette, nombre: o.nombre, graine: o.graine };
    P.liste = L;
    P.grains = grains;
    P.version++;
  }
  function poser(o) {
    const L = fabriquer(o), grains = fabriquerGrains(o.charge, o.palette, o.graine, L);
    preparer(L);
    installer(o, L, grains);
    return L;
  }

  /* ---------- API du contrat ---------- */
  const P = (KC.pieces = {
    N, liste: [], grains: [], version: 0,
    peupler(o) {
      tour++;                                   // toute recomposition abandonne une mise au repos en cours
      o = completer(o);
      const L = poser(o);
      if (o.sansChute) return;
      // la chambre s'ouvre déjà au repos : positions cuites (kc-repos.js) pour la composition d'ouverture, sinon calculées ici
      const g = KC.gravite ? KC.gravite() : [0, -1], cuit = KC.repos && g[0] === 0 && g[1] === -1 && KC.repos[cle(o)];
      if (cuit && cuit.length === L.length && KC.physique && KC.physique.restaurer) { KC.physique.restaurer(cuit); return; }
      if (KC.physique && KC.physique.reposer) {
        const tenus = L.filter((p) => p.cobalt || p.soleil);
        tenus.forEach((p) => (p.epingle = true));
        KC.physique.reposer(1.1);
        tenus.forEach((p) => (p.epingle = false));
        if (KC.physique.monde) KC.physique.monde.reveiller();
        KC.physique.reposer(0.5);
      }
    },
    /* changement demandé à l'écran : la nouvelle poignée tombe à part, par petites tranches ; l'ancienne reste vivante jusque-là */
    changer(o) {
      const moi = ++tour;
      o = completer(o);
      if (!KC.physique || !KC.physique.aPart) { P.peupler(o); return; }
      const L = fabriquer(o), grains = fabriquerGrains(o.charge, o.palette, o.graine, L);
      preparer(L);
      const travail = KC.physique.aPart(L, o.charge);
      enAttente = true;
      const tranche = () => {
        if (moi !== tour) return;
        if (!travail(8)) { setTimeout(tranche, 4); return; }
        installer(o, L, grains);
      };
      setTimeout(tranche, 0);
    },
    contour(i) {
      const p = typeof i === 'number' ? P.liste[i] : i;
      if (!p) return new Float32Array(0);
      const c = Math.cos(p.a), s = Math.sin(p.a);
      if (!p.local) { // disque : 24 points
        const o = new Float32Array(48);
        for (let k = 0; k < 24; k++) { const t = (k / 24) * TAU; o[2 * k] = p.x + Math.cos(t) * p.r; o[2 * k + 1] = p.y + Math.sin(t) * p.r; }
        return o;
      }
      const o = new Float32Array(p.local.length);
      for (let k = 0; k < o.length; k += 2) { o[k] = p.x + c * p.local[k] - s * p.local[k + 1]; o[k + 1] = p.y + s * p.local[k] + c * p.local[k + 1]; }
      return o;
    },
    /* la pièce du dessus en (x, y) cellule (couche 1 avant couche 0, puis ordre de dessin inverse) */
    sous(x, y) {
      let best = null;
      for (let i = P.liste.length - 1; i >= 0; i--) {
        const p = P.liste[i];
        if (Math.hypot(x - p.x, y - p.y) > (p.r || 0.2) * 1.6) continue;
        let dedans;
        if (!p.local || p.nature === N.rouage || p.nature === N.fil) dedans = Math.hypot(x - p.x, y - p.y) <= p.r;
        else {
          const c = Math.cos(-p.a), s = Math.sin(-p.a), lx = c * (x - p.x) - s * (y - p.y), ly = s * (x - p.x) + c * (y - p.y);
          dedans = false; const v = p.local, n = v.length / 2;
          for (let a = 0, b = n - 1; a < n; b = a++) {
            if ((v[2 * a + 1] > ly) !== (v[2 * b + 1] > ly) && lx < ((v[2 * b] - v[2 * a]) * (ly - v[2 * a + 1])) / (v[2 * b + 1] - v[2 * a + 1]) + v[2 * a]) dedans = !dedans;
          }
        }
        if (dedans && (!best || p.couche > best.couche)) best = p;
      }
      return best;
    },
    /* retire / remet une pièce (chambre ouverte) */
    retirer(p) { const i = P.liste.indexOf(p); if (i >= 0) { P.liste.splice(i, 1); P._retires = (P._retires || []).concat(P.grains.filter((g) => g.h === p)); P.grains = P.grains.filter((g) => g.h !== p); P.version++; } },
    remettre(p) { if (!P.liste.includes(p)) { P.liste.push(p); const r = (P._retires || []).filter((g) => g.h === p); P.grains = P.grains.concat(r); P._retires = (P._retires || []).filter((g) => g.h !== p); P.version++; } },
    exporter() {
      const r4 = (v) => Math.round(v * 1e5) / 1e5;
      return {
        v: 1, reglage: P.reglage,
        pieces: P.liste.map((p) => ({ id: p.id, x: r4(p.x), y: r4(p.y), a: r4(p.a), couche: p.couche, epingle: !!p.epingle }))
      };
    },
    /* rouvre une composition : même réglage (donc mêmes pièces), positions et angles exacts */
    importer(o) {
      if (!o || !o.reglage || !Array.isArray(o.pieces)) return false;
      P.peupler(Object.assign({}, o.reglage, { sansChute: true }));
      const par = new Map(o.pieces.map((q) => [q.id, q]));
      P.liste = P.liste.filter((p) => par.has(p.id));
      P.grains = P.grains.filter((g) => par.has(g.h.id));
      for (const p of P.liste) {
        const q = par.get(p.id);
        p.x = q.x; p.y = q.y; p.a = q.a; p.couche = q.couche; p.epingle = q.epingle; p.vx = p.vy = p.w = 0;
      }
      P.version++;
      return true;
    },
    init() {
      if (P._branche || !KC.bus) return;
      P._branche = true;
      KC.bus.on('etat', (e) => {
        if (!e.cles.some((c) => c === 'charge' || c === 'palette' || c === 'nombre')) return;
        const s = KC.etat;
        if (!enAttente && e.cles.length === 1 && e.cles[0] === 'palette' && P.reglage && P.reglage.charge === s.charge) { recolorer(s.palette); return; }
        P.changer({ charge: s.charge, palette: s.palette, nombre: s.nombre, graine: s.graine });
      });
    }
  });

  /* changer de palette sans rien déplacer : mêmes pièces, nouvelles teintes */
  function recolorer(palette) {
    const al = KC.alea ? KC.alea(((P.reglage && P.reglage.graine) || 1) ^ 0x9e37) : Math.random;
    const cols = couleurs(palette, P.reglage.charge);
    for (const p of P.liste) {
      if (p.cobalt || p.soleil || p.matiere === 'metal' || p.matiere === 'or' || p.nature === N.objet) { al(); continue; }
      const c = cols[Math.floor(al() * cols.length)];
      p.couleur = p.nature === N.bille ? doux(c, 0.6) : p.nature === N.cabochon ? doux(c, 0.5) : p.nature === N.goutte ? doux(c, 0.7) : p.matiere === 'phosphore' ? c : doux(c, 0.9);
    }
    P.grains = fabriquerGrains(P.reglage.charge, palette, P.reglage.graine, P.liste);
    P.reglage.palette = palette;
    P.version++;
  }
})();

/* Voyages — briques/artifice · la couleur des étoiles par la physique
   - sels : chaque composition est une liste de raies atomiques et de bandes moléculaires (λ en nm, poids,
     largeur) sommée sur les fonctions colorimétriques CIE 1931 (table officielle, la même que FKR de Fascinations),
     passée en sRGB linéaire puis ramenée dans la gamme en réduisant la saturation dans OkLab à teinte et
     clarté constantes (méthode de FKR.couleur.affichable, Fascinations). Les couleurs ne sont pas choisies
     à la main : le rouge vient des bandes de SrCl/SrOH, le vert de BaCl, le bleu de CuCl, l'orange de CaCl/CaOH.
   - corps noir : loi de Planck × CIE de 1 000 à 7 000 K, pour les étoiles au charbon (or, saule, kamuro),
     les étincelles de titane ou de magnésium et leur refroidissement.
   Écrit pour Voyages (listes de bandes reprises et étendues de briques/feu/feu-spectre.js). Aucune dépendance. */
(function () {
  'use strict';
  // fonctions colorimétriques CIE 1931 (observateur 2°) : la table officielle tous les 10 nm de 380 à 780 nm, interpolée par Catmull-Rom,
  // la même que FKR.couleur dans Fascinations (l'ajustement analytique de Wyman, Sloan et Shirley 2013, qu'on employait ici, s'écarte aux extrémités du spectre)
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const CIE = [
    [0.001368, 0.000039, 0.00645], [0.004243, 0.00012, 0.02005], [0.01431, 0.000396, 0.06785], [0.04351, 0.00121, 0.2074], [0.13438, 0.004, 0.6456],
    [0.2839, 0.0116, 1.3856], [0.34828, 0.023, 1.74706], [0.3362, 0.038, 1.77211], [0.2908, 0.06, 1.6692], [0.19536, 0.09098, 1.28764],
    [0.09564, 0.13902, 0.81295], [0.03201, 0.20802, 0.46518], [0.0049, 0.323, 0.272], [0.0093, 0.503, 0.1582], [0.06327, 0.71, 0.07825],
    [0.1655, 0.862, 0.04216], [0.2904, 0.954, 0.0203], [0.43345, 0.99495, 0.00875], [0.5945, 0.995, 0.0039], [0.7621, 0.952, 0.0021],
    [0.9163, 0.87, 0.00165], [1.0263, 0.757, 0.0011], [1.0622, 0.631, 0.0008], [1.0026, 0.503, 0.00034], [0.85445, 0.381, 0.00019],
    [0.6424, 0.265, 0.00005], [0.4479, 0.175, 0.00002], [0.2835, 0.107, 0], [0.1649, 0.061, 0], [0.0874, 0.032, 0],
    [0.04677, 0.017, 0], [0.0227, 0.00821, 0], [0.011359, 0.004102, 0], [0.00579, 0.002091, 0], [0.002899, 0.001047, 0],
    [0.00144, 0.00052, 0], [0.00069, 0.000249, 0], [0.000332, 0.00012, 0], [0.000166, 0.00006, 0], [0.000083, 0.00003, 0], [0.000042, 0.000015, 0]];
  function cie(l) {
    if (l < 380 || l > 780) return [0, 0, 0];
    const x = (l - 380) / 10, i = Math.min(39, Math.floor(x)), f = x - i, g = (k) => CIE[clamp(k, 0, 40)];
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), f2 = f * f, f3 = f2 * f;
    return [0, 1, 2].map((c) => Math.max(0, 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * f3)));
  }
  const versRGB = (X, Y, Z) => [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

  // OkLab (Ottosson 2020)
  function oklab(c) {
    const l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
    const m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
    const s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function deOklab(L) {
    const l = (L[0] + 0.3963377774 * L[1] + 0.2158037573 * L[2]) ** 3, m = (L[0] - 0.1055613458 * L[1] - 0.0638541728 * L[2]) ** 3, s = (L[0] - 0.0894841775 * L[1] - 1.291485548 * L[2]) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  // hors gamme (une raie pure l'est presque toujours) : saturation réduite dans OkLab jusqu'à être affichable
  function affichable(rgb) {
    const mx0 = Math.max(rgb[0], rgb[1], rgb[2]);
    if (!(mx0 > 0)) return [0, 0, 0];
    let c = rgb.map((v) => v / mx0);
    const lmsMin = Math.min(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2], 0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2], 0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
    if (lmsMin < 0) c = c.map((v) => v - lmsMin * 1.0001);
    if (Math.min(c[0], c[1], c[2]) < 0) {
      const lab = oklab(c);
      let lo = 0, hi = 1;
      for (let i = 0; i < 24; i++) {
        const k = (lo + hi) / 2, t = deOklab([lab[0], lab[1] * k, lab[2] * k]);
        if (Math.min(t[0], t[1], t[2]) >= 0) lo = k; else hi = k;
      }
      c = deOklab([lab[0], lab[1] * lo, lab[2] * lo]).map((v) => Math.max(0, v));
    }
    const mx = Math.max(c[0], c[1], c[2]) || 1;
    return c.map((v) => v / mx);
  }

  // une liste de raies [nm, poids, largeur à mi-hauteur en nm] → XYZ (Y ramené à 1)
  function raiesXYZ(liste) {
    let X = 0, Y = 0, Z = 0;
    for (const [nm, w, larg] of liste) {
      const s = (larg || 1.2) / 2.3548;
      for (let k = -3; k <= 3; k += 0.25) {
        const l = nm + k * s, a = w * Math.exp(-0.5 * k * k);
        const c = cie(l); X += a * c[0]; Y += a * c[1]; Z += a * c[2];
      }
    }
    return [X / Y, 1, Z / Y];
  }
  // couleur affichable (max = 1) d'une étoile : ses raies, plus le continuum des particules chaudes
  // (oxyde de magnésium, cendres) qui luisent comme un corps noir vers 3 000 K : une étoile réelle n'est
  // jamais une raie pure, ce continuum la pâlit un peu (part de luminance « cont »)
  function raies(liste, cont, Tc) {
    const a = raiesXYZ(liste);
    if (cont) {
      const p = planck(Tc || 3000), X = p.X / p.Y, Z = p.Z / p.Y;
      a[0] = a[0] * (1 - cont) + X * cont; a[2] = a[2] * (1 - cont) + Z * cont;
    }
    return affichable(versRGB(a[0], 1, a[2]));
  }

  // loi de Planck (unités arbitraires) intégrée sur la CIE
  function planck(T) {
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 4) {
      const m = l * 1e-9, B = 1 / (Math.pow(m, 5) * (Math.exp(0.0143878 / (m * T)) - 1));
      const c = cie(l); X += B * c[0]; Y += B * c[1]; Z += B * c[2];
    }
    return { rgb: affichable(versRGB(X, Y, Z)), X, Y, Z };
  }
  // table du corps noir de 1 000 à 7 000 K : couleur (max = 1) et éclat relatif à 2 000 K, comprimé pour l'œil
  const CN_N = 241, CN_T0 = 1000, CN_T1 = 7000;
  const CN = new Float32Array(CN_N * 4);
  (function () {
    const ref = planck(2000).Y;
    for (let i = 0; i < CN_N; i++) {
      const T = CN_T0 + (i / (CN_N - 1)) * (CN_T1 - CN_T0), p = planck(T);
      CN[i * 4] = p.rgb[0]; CN[i * 4 + 1] = p.rgb[1]; CN[i * 4 + 2] = p.rgb[2];
      CN[i * 4 + 3] = Math.pow(p.Y / ref, 0.22);   // la vraie luminance varie d'un facteur 10⁶ : on la comprime
    }
  })();
  // couleur du corps noir à T, écrite dans out[o..o+3] (r, g, b, éclat)
  function corpsNoir(T, out, o) {
    let f = (T - CN_T0) / (CN_T1 - CN_T0) * (CN_N - 1);
    if (f < 0) f = 0; else if (f > CN_N - 1.001) f = CN_N - 1.001;
    const i = f | 0, t = f - i, a = i * 4, b = a + 4;
    out[o] = CN[a] + (CN[b] - CN[a]) * t; out[o + 1] = CN[a + 1] + (CN[b + 1] - CN[a + 1]) * t;
    out[o + 2] = CN[a + 2] + (CN[b + 2] - CN[a + 2]) * t; out[o + 3] = CN[a + 3] + (CN[b + 3] - CN[a + 3]) * t;
  }
  const cn = (T) => { const o = [0, 0, 0, 0]; corpsNoir(T, o, 0); return [o[0], o[1], o[2]]; };

  /* Les compositions. Raies et bandes de manuel (arrondies) : spectres d'émission des flammes colorées
     (tests de flamme, littérature pyrotechnique). Les poids règlent la part de chaque bande. */
  const SR = [[606, 0.55, 6], [636, 0.75, 6], [648, 0.6, 4], [662, 1, 6], [674, 0.65, 4], [682, 0.7, 5]];  // SrCl, SrOH
  const BA = [[507, 0.55, 5], [514, 0.85, 5], [524, 1, 5], [532, 0.65, 5], [553.5, 0.7, 1.2]];           // BaCl, Ba
  const CUCL = [[428, 0.75, 6], [435, 0.95, 6], [444, 1, 6], [452, 0.7, 6], [478, 0.28, 8], [488, 0.22, 8]]; // CuCl (le bleu)
  const CA = [[554, 0.5, 6], [593, 0.9, 7], [606, 0.6, 8], [622, 1, 8]];                                  // CaCl, CaOH
  const NA = [[589.0, 1, 0.8], [589.6, 0.5, 0.8]];
  const LI = [[670.8, 1, 1], [610.4, 0.06, 1]];
  const K = [[766.5, 1, 1], [769.9, 0.8, 1], [404.4, 0.5, 1], [580, 0.05, 60]];
  const mix = (...l) => [].concat(...l.map(([liste, k]) => liste.map(([a, w, s]) => [a, w * k, s])));

  const SELS = {
    rouge:   { nom: 'rouge',   sel: 'strontium (SrCl, SrOH)', c: raies(SR, 0.10), eclat: 1.25 },
    carmin:  { nom: 'carmin',  sel: 'lithium',               c: raies(LI, 0.05), eclat: 1.2 },
    orange:  { nom: 'orange',  sel: 'calcium (CaCl, CaOH)',  c: raies(CA, 0.22), eclat: 1.0 },
    jaune:   { nom: 'jaune',   sel: 'sodium (doublet D)',    c: raies(NA, 0.40, 3300), eclat: 1.05 },
    citron:  { nom: 'citron',  sel: 'sodium + baryum',       c: raies(mix([NA, 3.2], [BA, 1]), 0.3, 3300), eclat: 1.05 },
    vert:    { nom: 'vert',    sel: 'baryum (BaCl)',         c: raies(BA, 0.16), eclat: 1.0 },
    bleu:    { nom: 'bleu',    sel: 'cuivre (CuCl)',         c: raies(CUCL, 0.04), eclat: 2.1 },
    turquoise: { nom: 'turquoise', sel: 'cuivre + baryum',   c: raies(mix([CUCL, 1], [BA, 0.5]), 0.08), eclat: 1.35 },
    violet:  { nom: 'violet',  sel: 'strontium + cuivre',    c: raies(mix([SR, 0.42], [CUCL, 1]), 0.05), eclat: 1.75 },
    pourpre: { nom: 'pourpre', sel: 'strontium + cuivre',    c: raies(mix([SR, 1], [CUCL, 0.75]), 0.06), eclat: 1.3 },
    lilas:   { nom: 'lilas',   sel: 'potassium',             c: raies(K, 0.1), eclat: 1.2 },
    rose:    { nom: 'rose',    sel: 'strontium + magnésium', c: null, eclat: 1.0 },
    blanc:   { nom: 'blanc',   sel: 'magnésium, aluminium (≈ 5 800 K)', c: cn(5800), eclat: 1.25 },
    argent:  { nom: 'argent',  sel: 'titane (≈ 3 900 K)',    c: cn(3900), eclat: 1.05 },
    or:      { nom: 'or',      sel: 'charbon de bois (≈ 2 000 K)', c: cn(2050), eclat: 0.95 },
    braise:  { nom: 'braise',  sel: 'charbon (≈ 1 650 K)',   c: cn(1650), eclat: 0.8 },
  };
  // rose : le rouge du strontium pâli par le blanc du magnésium (un mélange de lumières, pas une raie)
  SELS.rose.c = affichable(SELS.rouge.c.map((v, i) => v * 0.8 + SELS.blanc.c[i] * 0.42));
  for (const k in SELS) {
    const s = SELS[k];
    s.css = '#' + s.c.map((v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
  }
  const coul = (k) => (SELS[k] ? SELS[k].c : SELS.or.c);

  window.ARTIFICE_COULEURS = { cie, raies, planck, corpsNoir, cn, affichable, lum, SELS, coul, ORDRE: ['rouge', 'orange', 'jaune', 'citron', 'vert', 'turquoise', 'bleu', 'violet', 'pourpre', 'rose', 'lilas', 'carmin', 'blanc', 'argent', 'or'] };
})();

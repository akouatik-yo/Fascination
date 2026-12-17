/* Voyages — briques/feu · la couleur du feu par la physique
   - corps noir : loi de Planck intégrée sur les fonctions colorimétriques CIE 1931 (table officielle,
     la même que FKR de Fascinations), puis XYZ → sRGB linéaire. Table de 256 valeurs
     de 600 K à 2 200 K, luminance comprimée pour l'œil (la vraie varie d'un facteur 10⁵).
   - sels : chaque sel est une liste de raies ou de bandes d'émission (longueur d'onde, poids), sommée
     de la même façon ; la couleur affichée est celle que l'œil verrait, ramenée dans la gamme sRGB.
   Reprend et étend le calcul du corps noir de Fascinations (s-feu.js). Aucun réseau, aucune dépendance. */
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

  function planckXYZ(T) {
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) {
      const m = l * 1e-9, B = 1 / (Math.pow(m, 5) * (Math.exp(0.0143878 / (m * T)) - 1));
      const c = cie(l); X += B * c[0]; Y += B * c[1]; Z += B * c[2];
    }
    return [X, Y, Z];
  }

  /* table du corps noir : T de 600 à 2 200 K ; ligne (r, g, b, 1) */
  function corpsNoir(n) {
    const ref = planckXYZ(1550)[1], out = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const T = 600 + (i / (n - 1)) * 1600, [X, Y, Z] = planckXYZ(T);
      let [r, gg, b] = versRGB(X, Y, Z);
      r = Math.max(0, r); gg = Math.max(0, gg); b = Math.max(0, b);
      const mx = Math.max(r, gg, b) || 1, I = Math.pow(Y / ref, 0.4);
      out[i * 4] = (r / mx) * I; out[i * 4 + 1] = (gg / mx) * I; out[i * 4 + 2] = (b / mx) * I; out[i * 4 + 3] = 1;
    }
    return out;
  }

  /* une liste de raies [nm, poids, largeur nm] → couleur sRGB linéaire de luminance donnée.
     Une raie fine est vue telle quelle ; une bande moléculaire a une largeur (gaussienne). */
  function raies(liste, lum) {
    let X = 0, Y = 0, Z = 0;
    for (const [nm, w, larg] of liste) {
      const s = larg || 1.5;
      for (let k = -3; k <= 3; k += 0.5) {
        const l = nm + k * s, a = w * Math.exp(-0.5 * k * k);
        const c = cie(l); X += a * c[0]; Y += a * c[1]; Z += a * c[2];
      }
    }
    let rgb = versRGB(X / Y, 1, Z / Y);
    // hors de la gamme sRGB (les raies pures le sont presque toutes) : on ajoute juste assez de blanc
    const m = Math.min(rgb[0], rgb[1], rgb[2]);
    if (m < 0) rgb = rgb.map((v) => v - m);
    const L = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2] || 1;
    return rgb.map((v) => (v / L) * lum);
  }

  /* Les sels : raies et bandes d'émission usuelles des tests de flamme (valeurs de manuel, arrondies).
     Les quatre premiers sont ceux de la version d'origine ; sodium et lithium viennent de Fascinations. */
  const SELS = {
    cu: { sym: 'Cu', nom: 'cuivre', formule: 'CuCl₂', raie: 'vert 510–522 nm, bleu de CuCl 428–452 nm',
      liste: [[510.6, 1, 1], [515.3, 0.8, 1], [521.8, 1, 1], [529.3, 0.4, 1], [428, 0.12, 4], [435, 0.16, 4], [444, 0.16, 4], [452, 0.12, 4], [488, 0.12, 5]] },
    k: { sym: 'K', nom: 'potassium', formule: 'KCl', raie: 'lilas : 766–770 nm et 404 nm',
      liste: [[766.5, 1, 1], [769.9, 0.8, 1], [404.4, 0.5, 1], [404.7, 0.3, 1], [580, 0.04, 40]] },
    sr: { sym: 'Sr', nom: 'strontium', formule: 'SrCl₂', raie: 'carmin, bandes 606–682 nm',
      liste: [[606, 0.7, 4], [636, 0.8, 4], [648, 0.6, 3], [662, 1, 4], [674, 0.7, 3], [682, 0.8, 4], [460.7, 0.03, 1]] },
    b: { sym: 'B', nom: 'bore', formule: 'H₃BO₃', raie: 'vert vif, bandes de BO₂ 471–580 nm',
      liste: [[471, 0.15, 4], [493, 0.4, 5], [518, 1, 5], [548, 1, 5], [580, 0.45, 5]] },
    na: { sym: 'Na', nom: 'sodium', formule: 'NaCl', raie: 'jaune, doublet 589,0 et 589,6 nm', liste: [[589.0, 1, 0.6], [589.6, 0.5, 0.6]] },
    li: { sym: 'Li', nom: 'lithium', formule: 'LiCl', raie: 'rouge carmin 670,8 nm', liste: [[670.8, 1, 0.8], [610.4, 0.08, 1], [460.3, 0.03, 1]] },
  };
  for (const k in SELS) {
    const s = SELS[k];
    s.col = raies(s.liste, 0.55);
    const mx = Math.max(...s.col);
    const c8 = s.col.map((v) => Math.round(255 * Math.pow(Math.min(1, v / mx), 1 / 2.2)));
    s.css = '#' + c8.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  window.FEU_SPECTRE = { cie, planckXYZ, corpsNoir, raies, SELS, ORDRE: ['cu', 'k', 'sr', 'b', 'na', 'li'] };
})();

/* Voyages — Laboratoire · moteur des réactions visuelles (B) : couleur des flammes depuis les raies.
   Tests de flamme : chaque élément est une liste de raies atomiques et de bandes moléculaires (λ nm, poids, largeur)
   sommée sur les fonctions CIE 1931, ramenée dans la gamme par OkLab ; corps noir pour les flammes éclairantes et les étincelles.
   Calcul repris de briques/artifice/artifice-couleurs.js (écrit pour Voyages), listes étendues (Cu vert, B, Cs, Rb). */
(function () {
  'use strict';
  var LBFX = window.LBFX = window.LBFX || {};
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
  const cn = (T) => planck(T).rgb;
  const NA = [[589.0, 1, 0.8], [589.6, 0.5, 0.8]];
  const K = [[766.5, 1, 1], [769.9, 0.8, 1], [404.4, 0.9, 1], [580, 0.08, 80]];
  const LI = [[670.8, 1, 1], [610.4, 0.06, 1]];
  const SR = [[606, 0.55, 6], [636, 0.75, 6], [648, 0.6, 4], [662, 1, 6], [674, 0.65, 4], [682, 0.7, 5]];
  const CA = [[554, 0.5, 6], [593, 0.9, 7], [606, 0.6, 8], [622, 1, 8]];
  const BA = [[507, 0.55, 5], [514, 0.85, 5], [524, 1, 5], [532, 0.65, 5], [553.5, 0.7, 1.2]];
  const CUCL = [[428, 0.75, 6], [435, 0.95, 6], [444, 1, 6], [452, 0.7, 6], [478, 0.28, 8], [488, 0.22, 8]];
  const CU = [[510.6, 0.6, 1], [515.3, 0.5, 1], [521.8, 0.9, 1], [525, 0.8, 8], [535, 0.7, 8], [545, 0.5, 8], [555, 0.3, 8], [444, 0.25, 6]]; // Cu, CuOH
  const B = [[518, 0.9, 7], [548, 1, 7], [580, 0.5, 8], [493, 0.35, 6], [471, 0.2, 6]];   // BO₂
  const CS = [[455.5, 1, 1], [459.3, 0.6, 1], [852, 1, 1], [600, 0.1, 80]];
  const RB = [[780, 1, 1], [795, 0.8, 1], [420.2, 0.6, 1], [421.6, 0.5, 1], [620, 0.08, 80]];
  const BLEU = [[431, 0.5, 4], [470, 0.6, 30], [516, 0.35, 4], [563, 0.25, 4]];   // flamme de gaz : CH*, C₂ (bandes de Swan)
  const TS = { Na: raies(NA.concat([[572, 1.1, 26]]), 0.12, 2600),   // doublet D + continuum des particules chaudes : le jaune que voit l’œil
    K: raies(K, 0.12), Li: raies(LI, 0.05), Sr: raies(SR, 0.1), Ca: raies(CA, 0.2), Ba: raies(BA, 0.14),
    Cu: raies(CU, 0.08), CuCl: raies(CUCL, 0.04), B: raies(B, 0.08), Cs: raies(CS, 0.08), Rb: raies(RB, 0.1), bleu: raies(BLEU, 0.02) };
  const ECLAT = { Na: 1.3, K: 0.7, Li: 1.0, Sr: 1.1, Ca: 0.9, Ba: 0.9, Cu: 1.0, CuCl: 1.4, B: 1.0, Cs: 0.8, Rb: 0.7, bleu: 0.6 };
  const css = (c) => '#' + c.map((v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join('');
  // table du corps noir pour les nuanceurs (256 × 1, rgb + éclat), de 800 K à 3 400 K
  function tableCN() {
    const n = 256, d = new Float32Array(n * 4), ref = planck(1800).Y;
    for (let i = 0; i < n; i++) { const Tk = 800 + (i / (n - 1)) * 2600, p = planck(Tk); d[i * 4] = p.rgb[0]; d[i * 4 + 1] = p.rgb[1]; d[i * 4 + 2] = p.rgb[2]; d[i * 4 + 3] = Math.pow(p.Y / ref, 0.3); }
    return d;
  }
  function lin(h) { if (Array.isArray(h)) return h; h = String(h || '#ffffff').replace('#', ''); if (h.length === 3) h = h.split('').map((x) => x + x).join('');
    return [0, 2, 4].map((i) => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }
  LBFX._S = { sel: (n) => TS[n] ? TS[n] : null, eclat: (n) => ECLAT[n] || 1, cn, tableCN, lin, css };
  LBFX.sel = (n) => (TS[n] ? css(TS[n]) : null);
})();

/* Voyages — L'Eau : profils des vagues qui déferlent (global EAU_PROFILS). Brique du rendu (B).
   La section d'une vague, de l'arrière (large) à l'avant (rivage), en passant par la crête, le dessus de la lèvre, sa pointe,
   le dessous de la lèvre (plafond du tube), la paroi du tube et le creux : une seule courbe, repliée quand la lèvre surplombe.
   Coordonnées en unités de la hauteur H : ξ dans le sens de la propagation (vers la terre), ζ vers le haut (0 = niveau au repos).
   La forme suit l'âge du déferlement (−1 : houle qui se lève … 0 : face verticale … 0,4 : lèvre lancée … 0,75 : la lèvre
   retombe, le tube est fermé … 1 : écume qui roule … 1,5 : ressaut affaibli). Chaque âge-clé a les mêmes 16 points de
   contrôle, dans le même ordre : l'interpolation (Catmull-Rom non uniforme, dans le temps puis le long de la courbe)
   garde les « mêmes points d'eau » d'un âge à l'autre, la lèvre sort et retombe sans saut.
   Les âges-clés sont dessinés d'après les photographies et les relevés publiés du déferlement plongeant : lèvre balistique
   (Longuet-Higgins 1982), retombée et rebond (« splash-up », Peregrine 1983), face concave et tube elliptique de rapport
   d'aspect ≈ 1,5 à 2 (Mead et Black 2001, formes des tubes de récif) ; familles selon le nombre d'Iribarren (Battjes 1974).
   La table (NS points le long de la courbe × NA âges) donne aussi l'épaisseur d'eau sous chaque point (le long de la normale
   intérieure : la lèvre est mince, la face est épaisse) et l'ouverture au ciel (part du ciel vue du point dans la section :
   le dedans du tube est à l'ombre de sa lèvre). Le rendu lit tout cela dans une texture.
   Écrit pour Voyages (GPL-3.0).

   EAU_PROFILS.table(famille?)  → { NS, NA, AGE0, AGE1, data: Float32Array(NS·NA·4) [ξ, ζ, épaisseur, ouverture], s: Float32Array(NS) }
   EAU_PROFILS.point(tab, s, age) → [ξ, ζ, ep, ouv]      (s ∈ [0, 1], interpolation bilinéaire, pour les embruns)
   EAU_PROFILS.REPERES          → { crete, pointe, dessous, paroi, creux } : s des points de contrôle remarquables (tab.bornes : s de chacun des 16 points)
   EAU_PROFILS.cles(famille)    → les âges-clés (pour les essais et l'éditeur) */
(function () {
  'use strict';

  const NS = 128, NA = 104, AGE0 = -1.0, AGE1 = 1.6;
  const NP = 16;   // points de contrôle par âge-clé
  // rôle des points : 0..3 arrière, 4 crête, 5..6 dessus de la lèvre, 7 pointe, 8..9 dessous de la lèvre, 10..12 paroi, 13 creux, 14..15 avant
  const I = { crete: 4, pointe: 7, dessous: 9, paroi: 11, creux: 13 };

  // houle qui se lève : bosse presque symétrique (sech²), points répartis comme dans l'âge 0
  function bosse(A, L, avance) {
    const f = (x) => A * Math.pow(1 / Math.cosh(x / L), 2);
    const xs = [-5, -3.2, -1.9, -0.95, 0, 0.18, 0.34, 0.48, 0.6, 0.72, 0.86, 1.02, 1.25, 1.6, 2.6, 5];
    return xs.map((x, k) => [x + (k >= 4 && k < 15 ? avance * (k - 4) / 10 : 0), k === 0 || k === 15 ? 0 : f(x)]);
  }

  // âges-clés de la vague plongeante (vue de profil, la terre à droite). Unités de H.
  const PLONGEANT = [
    [-1.0, bosse(0.42, 1.25, 0)],
    [-0.45, bosse(0.72, 0.95, -0.12)],
    // 0 : face très raide, juste avant que la lèvre ne sorte ; le haut de la face devient vertical
    [0.0, [[-5, 0], [-3.2, 0.03], [-1.9, 0.2], [-0.92, 0.6], [0, 1.0], [0.13, 0.985], [0.24, 0.94], [0.32, 0.87],
      [0.37, 0.79], [0.41, 0.68], [0.45, 0.55], [0.52, 0.34], [0.66, 0.1], [1.05, -0.13], [2.2, -0.07], [5, 0]]],
    // 0,2 : le haut de la face surplombe, la lèvre commence à se projeter
    [0.2, [[-5, 0], [-3.1, 0.03], [-1.85, 0.21], [-0.86, 0.67], [0, 1.05], [0.19, 1.065], [0.35, 1.03], [0.47, 0.95],
      [0.45, 0.87], [0.39, 0.78], [0.35, 0.63], [0.38, 0.38], [0.55, 0.09], [1.0, -0.15], [2.1, -0.08], [5, 0]]],
    // 0,4 : lèvre lancée vers l'avant, tube ouvert ; lèvre mince (≈ 0,08 H) à la pointe, plus épaisse à la racine
    [0.4, [[-5, 0], [-3.0, 0.03], [-1.8, 0.22], [-0.8, 0.72], [0, 1.1], [0.36, 1.15], [0.7, 1.07], [0.97, 0.84],
      [0.88, 0.81], [0.62, 0.93], [0.3, 0.84], [0.21, 0.47], [0.4, 0.06], [0.95, -0.16], [2.0, -0.08], [5, 0]]],
    // 0,6 : la lèvre retombe (trajectoire balistique), le tube s'arrondit
    [0.6, [[-5, 0], [-2.95, 0.03], [-1.75, 0.22], [-0.75, 0.74], [0, 1.1], [0.46, 1.13], [0.97, 0.96], [1.27, 0.47],
      [1.18, 0.48], [0.93, 0.86], [0.4, 0.89], [0.13, 0.5], [0.29, 0.05], [0.9, -0.15], [2.0, -0.08], [5, 0]]],
    // 0,75 : la pointe frappe le creux devant la vague, le tube est fermé (poche d'air)
    [0.75, [[-5, 0], [-2.9, 0.03], [-1.7, 0.21], [-0.72, 0.72], [0.04, 1.06], [0.56, 1.06], [1.12, 0.82], [1.43, -0.04],
      [1.33, -0.01], [1.07, 0.73], [0.46, 0.83], [0.14, 0.46], [0.3, 0.02], [0.9, -0.12], [2.0, -0.06], [5, 0]]],
    // 0,88 : rebond de la lèvre (splash-up), le tube s'écrase ; tout se couvre d'écume
    [0.88, [[-5, 0], [-2.8, 0.03], [-1.6, 0.2], [-0.66, 0.62], [0.12, 0.88], [0.62, 0.9], [1.12, 0.84], [1.62, 0.58],
      [1.6, 0.5], [1.4, 0.62], [0.95, 0.66], [0.75, 0.52], [0.88, 0.3], [1.5, 0.06], [2.3, -0.04], [5, 0]]],
    // 1 : rouleau d'écume (ressaut) qui avance ; la poche d'air est vidée, la face est un talus d'écume
    [1.0, [[-5, 0], [-2.7, 0.03], [-1.5, 0.17], [-0.55, 0.45], [0.2, 0.6], [0.7, 0.6], [1.1, 0.53], [1.36, 0.36],
      [1.41, 0.3], [1.45, 0.25], [1.5, 0.2], [1.55, 0.14], [1.62, 0.08], [1.8, 0.01], [2.6, -0.02], [5, 0]]],
    [1.25, [[-5, 0], [-2.7, 0.02], [-1.5, 0.12], [-0.55, 0.32], [0.2, 0.42], [0.7, 0.42], [1.1, 0.37], [1.36, 0.25],
      [1.41, 0.21], [1.45, 0.17], [1.5, 0.14], [1.55, 0.1], [1.62, 0.06], [1.8, 0.005], [2.6, -0.015], [5, 0]]],
    // 1,6 : ressaut affaibli (au-dessus du platier, dans le lagon)
    [1.6, [[-5, 0], [-2.7, 0.01], [-1.5, 0.06], [-0.55, 0.16], [0.2, 0.22], [0.7, 0.22], [1.1, 0.19], [1.36, 0.13],
      [1.41, 0.11], [1.45, 0.09], [1.5, 0.07], [1.55, 0.05], [1.62, 0.03], [1.8, 0.0], [2.6, -0.01], [5, 0]]],
  ];
  // grosse vague (Jaws, Nazaré, Belharra : 8 à 20 m) : face immense et concave, lèvre proportionnellement courte qui frappe
  // la face plus bas qu'elle ne se projette au loin, puis avalanche d'écume qui dévale la face (le tube est plus étroit
  // que la vague : Jaws reste creuse ; Nazaré et Belharra s'effondrent en montagne d'écume)
  const GRANDE = [
    [-1.0, bosse(0.4, 1.6, 0)],
    [-0.45, bosse(0.7, 1.15, -0.1)],
    [0.0, [[-5, 0], [-3.6, 0.04], [-2.3, 0.24], [-1.1, 0.66], [0, 1.0], [0.1, 0.995], [0.19, 0.965], [0.27, 0.91],
      [0.33, 0.83], [0.38, 0.72], [0.44, 0.56], [0.54, 0.34], [0.72, 0.1], [1.15, -0.12], [2.4, -0.06], [5, 0]]],
    [0.25, [[-5, 0], [-3.5, 0.04], [-2.25, 0.25], [-1.05, 0.7], [0, 1.04], [0.14, 1.05], [0.26, 1.02], [0.34, 0.95],
      [0.32, 0.89], [0.28, 0.82], [0.28, 0.66], [0.33, 0.42], [0.5, 0.12], [1.1, -0.14], [2.3, -0.07], [5, 0]]],
    [0.5, [[-5, 0], [-3.45, 0.04], [-2.2, 0.25], [-1.0, 0.72], [0, 1.05], [0.22, 1.06], [0.42, 0.96], [0.58, 0.68],
      [0.53, 0.67], [0.4, 0.86], [0.24, 0.84], [0.17, 0.52], [0.3, 0.12], [1.0, -0.14], [2.2, -0.07], [5, 0]]],
    [0.72, [[-5, 0], [-3.4, 0.04], [-2.15, 0.24], [-0.95, 0.7], [0.02, 1.02], [0.28, 1.0], [0.52, 0.8], [0.7, 0.28],
      [0.64, 0.27], [0.5, 0.72], [0.28, 0.8], [0.16, 0.48], [0.3, 0.1], [1.0, -0.12], [2.2, -0.06], [5, 0]]],
    [0.9, [[-5, 0], [-3.3, 0.04], [-2.0, 0.22], [-0.85, 0.6], [0.1, 0.86], [0.4, 0.85], [0.7, 0.72], [0.95, 0.5],
      [0.97, 0.44], [0.9, 0.42], [0.75, 0.46], [0.66, 0.34], [0.8, 0.14], [1.3, 0.02], [2.4, -0.04], [5, 0]]],
    [1.0, [[-5, 0], [-3.2, 0.03], [-1.9, 0.18], [-0.75, 0.5], [0.15, 0.68], [0.6, 0.68], [0.95, 0.6], [1.2, 0.42],
      [1.25, 0.36], [1.3, 0.3], [1.35, 0.24], [1.42, 0.17], [1.5, 0.1], [1.7, 0.02], [2.6, -0.02], [5, 0]]],
    [1.25, [[-5, 0], [-3.1, 0.02], [-1.8, 0.13], [-0.7, 0.36], [0.2, 0.47], [0.65, 0.47], [1.0, 0.41], [1.25, 0.29],
      [1.3, 0.24], [1.35, 0.2], [1.4, 0.16], [1.47, 0.11], [1.55, 0.07], [1.75, 0.01], [2.6, -0.015], [5, 0]]],
    [1.6, [[-5, 0], [-3.0, 0.01], [-1.7, 0.06], [-0.6, 0.17], [0.2, 0.23], [0.7, 0.23], [1.1, 0.2], [1.36, 0.14],
      [1.41, 0.12], [1.45, 0.1], [1.5, 0.08], [1.55, 0.05], [1.62, 0.03], [1.8, 0.0], [2.6, -0.01], [5, 0]]],
  ];
  const FAMILLES = { plongeant: PLONGEANT, grande: GRANDE };
  const ORDRE = ['plongeant', 'grande'];   // rangées de la texture des profils

  // Catmull-Rom non uniforme (Barry-Goldman) : p0..p3 aux temps t0..t3, valeur en t ∈ [t1, t2]
  function crNU(p0, p1, p2, p3, t0, t1, t2, t3, t) {
    const l = (a, b, ta, tb) => (tb - ta) < 1e-9 ? a : a + (b - a) * (t - ta) / (tb - ta);
    const A1 = l(p0, p1, t0, t1), A2 = l(p1, p2, t1, t2), A3 = l(p2, p3, t2, t3);
    const B1 = l(A1, A2, t0, t2), B2 = l(A2, A3, t1, t3);
    return l(B1, B2, t1, t2);
  }
  // points de contrôle à un âge quelconque
  function controles(cles, age) {
    const n = cles.length;
    age = Math.max(cles[0][0], Math.min(cles[n - 1][0], age));
    let k = 0; while (k < n - 2 && age > cles[k + 1][0]) k++;
    const i0 = Math.max(0, k - 1), i1 = k, i2 = k + 1, i3 = Math.min(n - 1, k + 2);
    const t1 = cles[i1][0], t2 = cles[i2][0];
    const t0 = i0 === i1 ? t1 - (t2 - t1) : cles[i0][0], t3 = i3 === i2 ? t2 + (t2 - t1) : cles[i3][0];
    const out = [];
    for (let j = 0; j < NP; j++) {
      const P = (i) => cles[i][1][j];
      // extrapolation des bouts : tangente nulle (la forme se pose sur l'âge-clé)
      const p1 = P(i1), p2 = P(i2), p0 = i0 === i1 ? p1 : P(i0), p3 = i3 === i2 ? p2 : P(i3);
      out.push([crNU(p0[0], p1[0], p2[0], p3[0], t0, t1, t2, t3, age), crNU(p0[1], p1[1], p2[1], p3[1], t0, t1, t2, t3, age)]);
    }
    return out;
  }

  // répartition des NS échantillons sur les 15 segments : selon la plus grande longueur du segment parmi les âges-clés,
  // la lèvre et le tube (segments 4 à 12) comptent triple : c'est là que la courbe tourne
  function repartition(cles) {
    const w = new Float64Array(NP - 1);
    for (const [, P] of cles) for (let j = 0; j < NP - 1; j++) w[j] = Math.max(w[j], Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]));
    for (let j = 0; j < NP - 1; j++) { w[j] = Math.sqrt(w[j]) * (j >= 3 && j <= 12 ? 3.2 : 1); }
    const tot = w.reduce((a, b) => a + b, 0);
    // s (0..1) → paramètre u ∈ [0, 15] (indice de segment + fraction)
    const u = new Float64Array(NS);
    let acc = 0; const bornes = [0];
    for (let j = 0; j < NP - 1; j++) { acc += w[j] / tot; bornes.push(acc); }
    for (let i = 0; i < NS; i++) {
      const s = i / (NS - 1);
      let j = 0; while (j < NP - 2 && s > bornes[j + 1]) j++;
      u[i] = j + Math.min(1, Math.max(0, (s - bornes[j]) / (bornes[j + 1] - bornes[j])));
    }
    return { u, bornes };
  }
  // la courbe (Catmull-Rom centripète par segment) au paramètre u
  function courbe(P, u) {
    const j = Math.min(NP - 2, Math.floor(u)), f = u - j;
    const q = (k) => P[Math.max(0, Math.min(NP - 1, k))];
    const p0 = q(j - 1), p1 = q(j), p2 = q(j + 1), p3 = q(j + 2);
    const d = (a, b) => Math.pow(Math.max(1e-6, Math.hypot(b[0] - a[0], b[1] - a[1])), 0.5);
    const t1 = d(p0, p1) + (j === 0 ? 1e-3 : 0), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const t = t1 + (t2 - t1) * f;
    return [crNU(p0[0], p1[0], p2[0], p3[0], 0, t1, t2, t3, t), crNU(p0[1], p1[1], p2[1], p3[1], 0, t1, t2, t3, t)];
  }

  // intersection du rayon (o, d) avec les segments de la polyligne ; ignore les segments voisins de l'indice i
  function rayon(xs, zs, i, ox, oz, dx, dz, voisinage) {
    let best = 1e9;
    for (let k = 0; k < NS - 1; k++) {
      if (Math.abs(k - i) <= voisinage || Math.abs(k + 1 - i) <= voisinage) continue;
      const ax = xs[k], az = zs[k], bx = xs[k + 1], bz = zs[k + 1];
      const ex = bx - ax, ez = bz - az;
      const den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((ax - ox) * ez - (az - oz) * ex) / den;
      const v = ((ax - ox) * dz - (az - oz) * dx) / den;
      if (t > 1e-4 && v >= 0 && v <= 1 && t < best) best = t;
    }
    return best;
  }

  const cache = {};
  function table(famille) {
    famille = famille || 'plongeant';
    if (cache[famille]) return cache[famille];
    const cles = FAMILLES[famille] || PLONGEANT;
    // une seule répartition pour toutes les familles : les repères (crête, pointe, creux) sont au même s partout
    const { u, bornes } = repartition(PLONGEANT.concat(GRANDE));
    const data = new Float32Array(NS * NA * 4);
    const xs = new Float64Array(NS), zs = new Float64Array(NS);
    // directions du ciel (dans la section) pour l'ouverture : éventail autour de la normale extérieure
    const NR = 15;
    for (let a = 0; a < NA; a++) {
      const age = AGE0 + (AGE1 - AGE0) * a / (NA - 1);
      const P = controles(cles, age);
      for (let i = 0; i < NS; i++) { const p = courbe(P, u[i]); xs[i] = p[0]; zs[i] = p[1]; }
      for (let i = 0; i < NS; i++) {
        const i0 = Math.max(0, i - 1), i1 = Math.min(NS - 1, i + 1);
        let tx = xs[i1] - xs[i0], tz = zs[i1] - zs[i0];
        const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        // normale intérieure = à droite du sens de parcours (l'eau est sous l'arrière, au-dessus du dessous de la lèvre, derrière la paroi)
        const nix = tz, niz = -tx;
        let ep = rayon(xs, zs, i, xs[i] + nix * 1e-3, zs[i] + niz * 1e-3, nix, niz, 1);
        // l'épaisseur sous la surface est bornée par le fond : le rendu la recoupe avec la vraie profondeur
        ep = Math.min(ep, 12);
        // ouverture : part du ciel vue dans la section (rayons dans le demi-plan extérieur, pondérés par le cosinus)
        let vu = 0, tot = 0;
        for (let r = 0; r < NR; r++) {
          const ang = (r / (NR - 1) - 0.5) * Math.PI * 0.92;
          const c = Math.cos(ang), s = Math.sin(ang);
          const dx = -nix * c - tx * s, dz = -niz * c - tz * s;   // autour de la normale extérieure
          if (dz < -0.25) { tot += c * 0.3; continue; }            // vers le bas : la mer (l'eau voit l'eau)
          const t = rayon(xs, zs, i, xs[i] - nix * 1e-3, zs[i] - niz * 1e-3, dx, dz, 1);
          tot += c; if (t > 50) vu += c;
        }
        const o = (a * NS + i) * 4;
        data[o] = xs[i]; data[o + 1] = zs[i]; data[o + 2] = ep; data[o + 3] = tot > 0 ? vu / tot : 1;
      }
    }
    const s = new Float32Array(NS); for (let i = 0; i < NS; i++) s[i] = i / (NS - 1);
    const reperes = {}; for (const k in I) reperes[k] = bornes[I[k]];
    const res = { NS, NA, AGE0, AGE1, data, s, reperes, bornes: Array.from(bornes), famille };
    cache[famille] = res;
    return res;
  }

  function point(tab, s, age) {
    const fi = Math.max(0, Math.min(NS - 1, s * (NS - 1)));
    const fa = Math.max(0, Math.min(NA - 1, (age - AGE0) / (AGE1 - AGE0) * (NA - 1)));
    const i0 = Math.floor(fi), a0 = Math.floor(fa), i1 = Math.min(NS - 1, i0 + 1), a1 = Math.min(NA - 1, a0 + 1);
    const u = fi - i0, v = fa - a0, d = tab.data, out = [0, 0, 0, 0];
    for (let c = 0; c < 4; c++) {
      const g = (a, i) => d[(a * NS + i) * 4 + c];
      out[c] = (g(a0, i0) * (1 - u) + g(a0, i1) * u) * (1 - v) + (g(a1, i0) * (1 - u) + g(a1, i1) * u) * v;
    }
    return out;
  }

  // toutes les familles empilées (NA rangées chacune, dans l'ordre ORDRE) : une seule texture pour le rendu
  function tables() {
    const T = ORDRE.map(table), d = new Float32Array(NS * NA * 4 * T.length);
    T.forEach((t, k) => d.set(t.data, k * NS * NA * 4));
    return { NS, NA, AGE0, AGE1, data: d, familles: ORDRE.slice(), parFamille: T, reperes: T[0].reperes, bornes: T[0].bornes };
  }
  window.EAU_PROFILS = { table, tables, point, ORDRE, cles: (f) => FAMILLES[f || 'plongeant'], NS, NA, AGE0, AGE1, INDICES: I,
    get REPERES() { return table('plongeant').reperes; } };
})();

/* L'Auberge · l'escalier que personne ne descend (d'après L. et R. Penrose, 1958).
   L'escalier est une vraie rampe de marches qui monte toujours, et qui ne se referme pas. Chaque marche est un peu plus petite et
   un peu plus proche de l'œil que la précédente, en raison constante q ; la suite de la dernière marche serait l'image de la
   première par l'homothétie de centre O et de rapport q^N : vue de O, elle s'y raccorde exactement. Trois inconnues (q et la
   longueur des marches des deux dernières volées), trois équations (x, y, hauteur) : on les résout, on ne triche pas. */
(function (AU) {
  'use strict';
  const m3 = AU.m3, V = m3.V, X = m3.X;
  const L = 0.66, T = 0.345, H = 0.086, N1 = 6, N3 = 8, TOT = 2 * N1 + 2 * N3 + 4, CORPS = 1.42, METRE = 2.05, PERS = 0.80;   // largeur, giron, hauteur de marche
  const ELEV = 0.86, DIST = 17.5, C0 = [1.95, 1.95, 0.9], O = V.add(C0, V.mul([-Math.SQRT1_2 * Math.cos(ELEV), -Math.SQRT1_2 * Math.cos(ELEV), Math.sin(ELEV)], DIST));
  m3.matiere('marche', { couche: 'dallage', teinte: [0.52, 0.54, 0.58], rug: 0.66, relief: 0.012, taille: 0.95, neige: 0.92 });
  m3.matiere('muraille', { couche: 'dallage', teinte: [0.46, 0.46, 0.47], rug: 0.78, relief: 0.013, taille: 1.1, neige: 0.8 });
  m3.matiere('ciel', { couche: 'tableau', teinte: [0.46, 0.50, 0.60], rug: 1, emission: 1, vitre: 1 });
  m3.matiere('sol', { couche: 'platre', teinte: [0.10, 0.10, 0.10], rug: 0.85, relief: 0.004, taille: 1.4, neige: 1 });
  m3.matiere('glacon', { teinte: [0.62, 0.74, 0.86], rug: 0.10 });
  m3.matiere('rondin', { couche: 'chene', teinte: [0.40, 0.34, 0.30], rug: 0.8, relief: 0.01, taille: 0.7, neige: 0.8 });
  m3.matiere('sapin', { teinte: [0.022, 0.044, 0.032], rug: 0.92, neige: 0.86 });

  /* la suite des marches pour (q, t3, t4) : { c: centre, d: direction, l: longueur, w: largeur, z, s } */
  function suite(q, t3, t4) {
    const r = []; let p = [L, L / 2], d = [1, 0], s = 1, z = 0; const vol = [[N1, T], [N1, T], [N3, t3], [N3, t4]];
    vol.forEach(([n, t]) => {
      for (let i = 0; i < n; i++) { const l = t * s; r.push({ c: [p[0] + d[0] * l / 2, p[1] + d[1] * l / 2], d, l, w: L * s, z, s, tournant: 0 }); p = [p[0] + d[0] * l, p[1] + d[1] * l]; s *= q; z += H * s; }
      const l = L * s, c = [p[0] + d[0] * l / 2, p[1] + d[1] * l / 2]; r.push({ c, d, l, w: l, z, s, tournant: 1 }); d = [-d[1], d[0]]; p = [c[0] + d[0] * l / 2, c[1] + d[1] * l / 2]; s *= q; z += H * s;
    });
    return { r, p, z, s };
  }
  function resoudre() {
    let v = [0.9945, 0.40, 0.40]; const f = (v) => { const u = suite(...v), c = Math.pow(v[0], TOT); return [u.p[0] - (O[0] + c * (L - O[0])), u.p[1] - (O[1] + c * (L / 2 - O[1])), u.z - (O[2] - c * O[2])]; };
    for (let k = 0; k < 30; k++) { const a = f(v), J = [0, 1, 2].map((j) => { const w = v.slice(); w[j] += 1e-6; const b = f(w); return b.map((x, i) => (x - a[i]) / 1e-6); });
      const det = (A, B, C) => V.dot(A, V.cx(B, C)), D0 = det(...J), m = a.map((x) => -x), dv = [det(m, J[1], J[2]) / D0, det(J[0], m, J[2]) / D0, det(J[0], J[1], m) / D0]; v = v.map((x, i) => x + dv[i]); if (Math.hypot(...dv) < 1e-14) break; }
    return Object.assign(suite(...v), { v, reste: Math.hypot(...f(v)) });
  }
  const ESC = resoudre(), M0 = ESC.r;

  function batir(B) {
    const fl = [], lum = [], F = m3.F; let cum = 0; B.pas(0.3);
    M0.forEach((m, k) => {
      const [dx, dy] = m.d, g = [-dy, dx], P = (a, b, z) => [m.c[0] + dx * a + g[0] * b, m.c[1] + dy * a + g[1] * b, z], l = m.l / 2, w = m.w / 2, e = 0.030 * m.s, n = 0.018 * m.s;
      /* dalle : nez arrondi vers l'avant de la marche, débord sur les côtés */
      B.mat('marche'); const a0 = -l - n, a1 = m.tournant ? l + n : l, b0 = -w - n, b1 = w + n, z = m.z, c = 0.007 * m.s; B.pas(0.09);
      B.quad(P(a0 + c, b0 + c, z), P(a1, b0 + c, z), P(a1, b1 - c, z), P(a0 + c, b1 - c, z), 0, k * 0.37);
      B.quad(P(a0, b0, z - c), P(a1, b0, z - c), P(a1, b0 + c, z), P(a0 + c, b0 + c, z)); B.quad(P(a1, b1, z - c), P(a0, b1, z - c), P(a0 + c, b1 - c, z), P(a1, b1 - c, z)); B.quad(P(a0, b1, z - c), P(a0, b0, z - c), P(a0 + c, b0 + c, z), P(a0 + c, b1 - c, z));
      B.quad(P(a0, b0, z - e), P(a1, b0, z - e), P(a1, b0, z - c), P(a0, b0, z - c)); B.quad(P(a1, b1, z - e), P(a0, b1, z - e), P(a0, b1, z - c), P(a1, b1, z - c)); B.quad(P(a0, b1, z - e), P(a0, b0, z - e), P(a0, b0, z - c), P(a0, b1, z - c));
      if (m.tournant) B.quad(P(a1, b0, z - e), P(a1, b1, z - e), P(a1, b1, z), P(a1, b0, z)); B.quad(P(a0, b1, z - e), P(a1, b1, z - e), P(a1, b0, z - e), P(a0, b0, z - e));
      /* corps : contremarche et murs jusqu'à la brume */
      B.mat('muraille'); B.pas(0.24); const mur = (p, q, u0, lg, haut, bas) => { const nz = Math.ceil((haut - bas) / 0.26), nu = Math.max(1, Math.round(lg / 0.2)), nn = V.norm(V.cx(V.sub(q, p), [0, 0, 1])); B.grille(nu, nz, (i, j) => { const zz = bas + (haut - bas) * j / nz, a = V.mix(p, q, i / nu); return { p: [a[0], a[1], zz], n: nn, u: u0 + lg * i / nu, v: zz }; }); };
      const zt = z - e, BAS = z - CORPS * m.s; mur(P(-l, -w, 0), P(l, -w, 0), cum, m.l, zt, BAS); mur(P(l, w, 0), P(-l, w, 0), -cum - m.l, m.l, zt, BAS); mur(P(-l, w, 0), P(-l, -w, 0), k * 0.4, m.w, zt, k ? z - H * 1.6 - 0.05 : BAS); if (k && k < TOT - 1) mur(P(l, -w, 0), P(l, w, 0), k * 0.4, m.w, BAS + H * m.s * 1.02, BAS);
      if (m.tournant) mur(P(l, -w, 0), P(l, w, 0), cum + m.l, m.w, zt, BAS); if (k === TOT - 1) { mur(P(l, -w, 0), P(l, w, 0), cum + m.l, m.w, zt, BAS); mur(P(l, w, 0), P(-l, w, 0), -cum, m.l, zt, BAS); }
      cum += m.l;
      /* dessous : l'escalier ne repose sur rien ; bandeau, consoles et sous-face */
      B.mat('marche').pas(0.12); B.quad(P(-l, w, BAS), P(l, w, BAS), P(l, -w, BAS), P(-l, -w, BAS)); for (const s of [-1, 1]) { const y0 = s * w, y1 = s * (w + 0.03 * m.s), lo = Math.min(y0, y1), hi = Math.max(y0, y1), a = -l - (k ? 0 : 0.03 * m.s), b = l + (m.tournant && s < 0 ? 0.03 * m.s : 0), h0 = BAS + 0.10 * m.s, h1 = BAS + 0.155 * m.s; if (m.tournant && s > 0 && k < TOT - 1) continue; const Bq = (p, q, r, t) => B.quad(p, q, r, t);
        if (s < 0) { Bq(P(a, lo, h0), P(b, lo, h0), P(b, lo, h1), P(a, lo, h1)); Bq(P(a, lo, h1), P(b, lo, h1), P(b, hi, h1), P(a, hi, h1)); Bq(P(a, hi, h0), P(b, hi, h0), P(b, lo, h0), P(a, lo, h0)); } else { Bq(P(b, hi, h0), P(a, hi, h0), P(a, hi, h1), P(b, hi, h1)); Bq(P(a, lo, h1), P(b, lo, h1), P(b, hi, h1), P(a, hi, h1)); Bq(P(a, hi, h0), P(b, hi, h0), P(b, lo, h0), P(a, lo, h0)); } }
      { B.mat('glacon').ombre(0); const ga = AU.noyau.alea(100 + k); for (const s of [-1, 1]) { if (m.tournant && s > 0) continue; for (let i = 0; i < 4; i++) { const x = -l + m.l * (i + ga()) / 4, hh = (0.05 + 0.15 * ga() * ga()) * m.s, rr = 0.011 * m.s; B.avec(X.pos(...P(x, s * (w + 0.018 * m.s), BAS + 0.10 * m.s)), () => B.tour([[0, -hh], [rr * 0.35, -hh * 0.6], [rr, 0]], 5)); } } B.ombre(1); }
      B.mat('muraille'); const cu = (x, y, r, hh) => B.avec(X.pos(...P(x, y, BAS - hh * m.s)), () => B.tour([[0, -0.02 * m.s], [r * 0.22 * m.s, 0], [r * 0.30 * m.s, 0.02 * m.s], [r * 0.5 * m.s, hh * 0.4 * m.s], [r * 0.78 * m.s, hh * 0.72 * m.s], [r * m.s, hh * m.s]], 16)); if (m.tournant) cu(0, 0, 0.30, 0.52); else if (k % 2) cu(0, 0, 0.17, 0.26);
      /* fenêtres éclairées, une marche sur deux, dehors et sur la cour */
      if (k % 2 === (m.tournant ? k % 2 : 1)) for (const s of [-1, 1]) {
        if (m.tournant && s > 0) continue; const fw = 0.062 * m.s, y = s * (w + 0.0005), z0 = z - (0.78 + 0.09 * ((k * 7) % 3)) * m.s, h = 0.17 * m.s, Q = (a, zz, d) => { const p = P(a * -s, y + s * d, zz); return p; };
        for (const et of [0]) { const q = z0; B.mat('lueur').teinte(0.80, 0.50, 0.22).ombre(0); B.quad(Q(-fw, q, 0.002), Q(fw, q, 0.002), Q(fw, q + h, 0.002), Q(-fw, q + h, 0.002)); const b = B.vol.pos.length / 3, nn = [g[0] * s, g[1] * s, 0]; B.sommet(Q(0, q + h, 0.002), nn, 0, 0); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI; B.sommet(Q(fw * Math.cos(a), q + h + fw * Math.sin(a), 0.002), nn, 0, 0); if (i) B.tri(b, b + i, b + i + 1); }
          B.teinte().ombre(2).mat('marche'); B.avec(X.repere(P(0, y, 0), [-dx * s, -dy * s, 0], [-g[0] * s, -g[1] * s, 0], [0, 0, 1]), () => { const ch = [[fw, 0, q], [fw, 0, q + h]]; for (let i = 1; i < 10; i++) { const a = i / 10 * Math.PI; ch.push([fw * Math.cos(a), 0, q + h + fw * Math.sin(a)]); } ch.push([-fw, 0, q + h], [-fw, 0, q]); B.moulure([[0, 0.0], [0.016, 0.002], [0.018, 0.012, 1], [0.012, 0.024], [0, 0.026]], ch.reverse(), [0, -1, 0]); B.boite(-fw - 0.03, fw + 0.03, -0.03, 0, q - 0.022, q, { sans: 'f' }); B.mat('fer'); B.boite(-0.004, 0.004, -0.008, 0, q, q + h + fw, {}); B.boite(-fw, fw, -0.008, 0, q + h * 0.55, q + h * 0.55 + 0.007, {}); }); B.ombre(1); }
      }
      /* un réverbère à chaque tournant, du côté de la cour */
      if (m.tournant) B.avec(X.mul(X.pos(...P(l * -0.0 - l * 0.72, w * 0.72, z)), X.echelle(m.s)), () => {
        B.mat('fer').tour([[0.05, 0], [0.05, 0.02], [0.028, 0.035], [0.016, 0.06], [0.012, 0.12], [0.017, 0.15], [0.0095, 0.18], [0.008, 0.62], [0.016, 0.635], [0.010, 0.65], [0.024, 0.672], [0.040, 0.68, 0], [0.040, 0.686, 0], [0, 0.686]], 14);
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; B.tube([[0.036 * Math.cos(a), 0.036 * Math.sin(a), 0.684], [0.056 * Math.cos(a), 0.056 * Math.sin(a), 0.81]], 0.0032, 5); } B.tour([[0.064, 0.808], [0.066, 0.814], [0.05, 0.835], [0.03, 0.855], [0.02, 0.86], [0.018, 0.88], [0.008, 0.89], [0, 0.905]], 12);
        const p = X.point(B.matrice(), [0, 0, 0.692]); fl.push({ p, h: 0.085 * m.s, groupe: 0, graine: k, f: 1.7 }); lum.push({ pts: [V.add(p, [0, 0, 0.05])], couleur: [1.0, 0.60, 0.28].map((c) => c * 3.6), groupe: 0, n: 24, rayon: [0.03, 0.04], axe: [0, 0, 1], th: 2.95 });
      });
    });
    /* le voyageur (objet 1) */
    B.objet(1).mat('peint'); for (const q of m3.voyageur()) B.poser(q); B.objet(0);
    /* ── le vallon enneigé, loin dessous : terrain, sapins, une cabane ── */
    const al = AU.noyau.alea(12), bosse = (x, y) => Math.sin(x * 0.42 + 1.3 * Math.sin(y * 0.31)) * Math.sin(y * 0.37 + 0.9 * Math.sin(x * 0.27 + 2)), Z = (x, y) => { const d = Math.hypot(x - C0[0], y - C0[1]); return -5.3 + 0.38 * bosse(x, y) + 0.10 * bosse(x * 3.1, y * 2.7) + 2.6 * Math.pow(Math.max(0, d - 6.5) / 14, 1.5) * (0.8 + 0.35 * bosse(x * 0.6 + 3, y * 0.6)); };
    B.mat('sol'); const NT = 92, RT = 25; B.grille(NT, NT, (i, j) => { const f = (q) => { const t = q / NT * 2 - 1; return RT * t * (0.55 + 0.45 * Math.abs(t)); }, x = C0[0] + f(i), y = C0[1] + f(j), e = 0.05; return { p: [x, y, Z(x, y)], n: V.norm([-(Z(x + e, y) - Z(x - e, y)) / (2 * e), -(Z(x, y + e) - Z(x, y - e)) / (2 * e), 1]), u: x, v: y }; });
    const cab = [6.7, -1.6];
    /* un sapin : des étages de branches retombantes, chacune plus longue ou plus courte que sa voisine, chargées de neige */
    const sapin = (x, y, h, fin) => B.avec(X.mul(X.pos(x, y, Z(x, y) - 0.05), X.tourZ(al() * 6.283)), () => {
      B.mat('rondin').tour([[h * 0.028, 0], [h * 0.020, h * 0.3], [h * 0.006, h * 0.9]], 6); B.mat('sapin'); const ne = fin ? 12 : 8, nb = fin ? 10 : 8, dec = al() * 9;
      for (let e = 0; e < ne; e++) {
        const t = e / ne, z0 = h * (0.13 + 0.80 * Math.pow(t, 0.92)), R = h * 0.235 * Math.pow(1 - t, 0.80) + 0.02 * h, ep = h * 0.135 * (1 - 0.45 * t), ph = e * 2.4 + dec, bl = Array.from({ length: nb }, () => 0.76 + 0.34 * al()), n = nb * 2;
        const pt = (i, j) => { const k = ((i % n) + n) % n, a = ph + k / n * 6.283185, br = !(k & 1), L = br ? bl[k >> 1] : 0.50, u = j / 3, rr = R * u * (br ? L : L * (0.75 + 0.25 * u)); return [rr * Math.cos(a), rr * Math.sin(a), z0 + ep * (1 - u) - ep * 0.62 * u * u * (br ? 1 : 0.35) + (br ? 0.12 * ep * Math.max(0, u - 0.7) : 0)]; };
        B.grille(n, 3, (i, j) => { const p = pt(i, j), a = Math.atan2(p[1], p[0]), q0 = pt(i, Math.min(3, j + 1)), q1 = pt(i, Math.max(0, j - 1)), g0 = pt(i + 1, j), g1 = pt(i - 1, j); let nn = j ? V.cx(V.sub(g0, g1), V.sub(q1, q0)) : [0, 0, 1]; if (V.len(nn) < 1e-9) nn = [Math.cos(a), Math.sin(a), 0.6]; nn = V.norm(nn); if (nn[2] < 0) nn = V.mul(nn, -1); return { p, n: V.norm(V.add(nn, [Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0])), u: 0, v: 0 }; });
      }
    });
    let plantes = 0; for (let k = 0; k < 900 && plantes < 92; k++) { const a = al() * 6.283, d = 2.2 + 17 * Math.pow(al(), 0.75), x = C0[0] + d * Math.cos(a), y = C0[1] + d * Math.sin(a), dens = bosse(x * 0.8 + 5, y * 0.8) + (d > 8 ? 0.35 : 0.12); if (dens < 0.0 || Math.hypot(x - cab[0], y - cab[1]) < 1.7 || (x < C0[0] - 1 && y < C0[1] - 1 && d < 13 && d > 5 && al() < 0.7)) continue; sapin(x, y, (1.9 + 1.7 * al()) * (d < 5 ? 0.8 : 1), d < 6.5); plantes++; }
    /* la cabane : rondins, toit blanc, une fenêtre allumée */
    B.avec(X.mul(X.pos(cab[0], cab[1], Z(...cab) - 0.05), X.tourZ(-0.5)), () => {
      B.mat('rondin'); for (let k = 0; k < 7; k++) for (const [a, b] of [[[-0.62, -0.45], [0.62, -0.45]], [[-0.62, 0.45], [0.62, 0.45]], [[-0.55, -0.52], [-0.55, 0.52]], [[0.55, -0.52], [0.55, 0.52]]]) { const z = 0.06 + k * 0.105 + (a[0] === b[0] ? 0.05 : 0); B.tube([[...a, z], [...b, z]], 0.058, 7); }
      for (const s of [-1, 1]) { B.quad([-0.78, s * -0.68, 0.70], [0.78, s * -0.68, 0.70], [0.78, 0, 1.18], [-0.78, 0, 1.18]); B.mat('sol'); B.quad([-0.80, s * -0.71, 0.76], [0.80, s * -0.71, 0.76], [0.80, 0, 1.26], [-0.80, 0, 1.26]); B.mat('rondin'); }
      for (const s of [-1, 1]) { const b0 = B.vol.pos.length / 3; for (const p of [[s * 0.60, -0.45, 0.72], [s * 0.60, 0.45, 0.72], [s * 0.60, 0, 1.14]]) B.sommet(p, [s, 0, 0], p[1], p[2]); B.tri(b0, b0 + 1, b0 + 2); }
      B.mat('muraille').boite(0.22, 0.40, 0.12, 0.30, 0.9, 1.48, {}); B.mat('lueur').teinte(1, 0.72, 0.36).ombre(0); B.quad([-0.36, -0.512, 0.30], [-0.08, -0.512, 0.30], [-0.08, -0.512, 0.56], [-0.36, -0.512, 0.56]); B.quad([-0.612, 0.14, 0.30], [-0.612, -0.12, 0.30], [-0.612, -0.12, 0.56], [-0.612, 0.14, 0.56]); B.teinte().ombre(1).mat('rondin'); B.boite(-0.23, -0.21, -0.525, -0.505, 0.30, 0.56, {}); B.boite(0.10, 0.34, -0.53, -0.50, 0.02, 0.56, {});
      for (const o of [[-0.22, -0.72, 0.42], [-0.82, 0.0, 0.42]]) lum.push({ pts: [X.point(B.matrice(), o)], couleur: [1, 0.58, 0.26].map((c) => c * 0.75), groupe: 2, n: 5, rayon: [0.08, 0.08] });
    });
    /* ciel : montagnes, étoiles ; la Lune y est à sa place, et la lumière vient d'elle */
    B.mat('ciel').ombre(0); B.grille(64, 20, (i, j) => { const a = i / 64 * 6.283185, b = -0.55 + j / 20 * 2.115, n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; return { p: V.add([C0[0], C0[1], 0], V.mul(n, 44)), n: V.mul(n, -1), u: 0, v: 0 }; }); B.ombre(1);
    const az = -52.6 * Math.PI / 180, el = 26.5 * Math.PI / 180, dl = [Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)], ml = V.add([C0[0], C0[1], -1], V.mul(dl, 30)); lum.push({ pts: [ml], couleur: [0.56, 0.72, 1.0].map((c) => c * 1300), groupe: 2, n: 32, rayon: [0.35, 0.35], axe: V.mul(dl, -1), th: 0.52 });
    for (const [x, y] of [[-0.5, -0.75], [0.8, 0.3], [-0.2, 0.9], [0.55, -0.7]]) { const d = V.norm([x, y, 1.6]); lum.push({ pts: [V.add([C0[0], C0[1], -1], V.mul(d, 26))], couleur: [0.34, 0.48, 0.85].map((c) => c * 125), groupe: 2, n: 10, rayon: [7, 5], axe: V.mul(d, -1), th: 0.62 }); }
    const na = AU.noyau.alea(4), nappes = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.283 + na(), d = i < 3 ? 1.2 * na() : 3.5 + 5 * na(); return [C0[0] + d * Math.cos(a), C0[1] + d * Math.sin(a), -2.0 - 1.9 * na(), 3.6 + 3.2 * na()]; });
    return { lumieres: lum, flammes: fl, boite: [[-30, -30, -5], [34, 34, 30]], centre: [C0[0], C0[1], 1.6], echelle: 0.45, loin: 66, rebonds: [80, 32], expo: 1.7, eMoy: 1.1, env: 0.7, mobile: true, amesN: 0, brume: [0.030, 0.050, 0.094, 0.42], brumeZ: [-3.1, 0.0045], lune: [...dl, 0.034], nappes: { liste: nappes, teinte: [0.075, 0.110, 0.180, 0.80] } };
  }

  AU.bancs.escalier = {
    id: 'escalier', nom: 'L’escalier', phrase: 'Il monte, il monte… et revient à son point de départ.',
    creer(hote, ctx) {
      let S = null, vue = 'impossible', k = 2, but = null, sens = 1, doux = !!ctx.reduit, vu = false, derniere = 2, bute = false;
      const M = m3.moteur(hote, ctx, { id: 'escalier', figures: ['voyageur'], fond: 'au-panorama', batir(B) { const s = batir(B); s.placer = placer; return s; } });
      const ici = (u) => { u = Math.max(0, Math.min(TOT - 1, u)); const i = Math.min(TOT - 2, Math.floor(u)), f = u - i, a = M0[i], b = M0[i + 1], g = Math.max(0, Math.min(1, (f - 0.18) / 0.64)), e = g * g * (3 - 2 * g); return { p: [a.c[0] + (b.c[0] - a.c[0]) * e, a.c[1] + (b.c[1] - a.c[1]) * e, a.z + (b.z - a.z) * Math.min(1, e * 1.7) + 0.02 * Math.sin(Math.PI * e) * a.s], s: a.s + (b.s - a.s) * e, d: f < 0.5 ? a.d : b.d, da: a.d, db: b.d, e }; };
      function placer() { S = M.S; if (!S) return; const q = ici(k), ang = (d) => Math.atan2(d[0], -d[1]); let a = ang(q.da), b = ang(q.db); a += Math.atan2(Math.sin(b - a), Math.cos(b - a)) * q.e + (sens < 0 ? Math.PI : 0); const h = PERS * q.s; S.matrices.set(X.mul(X.tourZ(a, q.p), X.echelle(h)), 16); inst.pos = q; }
      const VUES = { impossible: { oeil: O, cible: [1.95, 1.95, 0.15], tx: 0.178, ty: 0.168, loin: 90 }, cote: { oeil: [9.2, -6.4, 0.55], cible: [1.15, 1.45, 1.75], tx: 0.32, ty: 0.29, loin: 90 }, dessus: { oeil: [1.55, 1.6, 15], cible: [1.55, 1.65, 0], tx: 0.235, ty: 0.20, loin: 90, haut: [0.7071, 0.7071, 0] } };
      const RG = m3.regard(M, { bornes: { dist: [3.4, 19], haut: [0.02, 1.45] } }); RG.poser(VUES.impossible);
      const zf = (z) => (z * METRE).toFixed(2).replace('.', ',') + ' m';
      const CQ = m3.calque(hote, M, (c, E, l, h) => {
        const q = inst.pos; if (!q) return; const t = E(V.add(q.p, [0, 0, PERS * q.s + 0.08])); if (t) m3.etiquette(c, 'à ' + zf(q.p[2]) + ' du départ', Math.max(80, Math.min(l - 80, t.x)), t.y - 14);
        if (vue !== 'impossible') { const a = M0[0], z = M0[TOT - 1], A = E([a.c[0], a.c[1], a.z]), Z = E([z.c[0], z.c[1], z.z]), Z0 = E([z.c[0], z.c[1], a.z]); if (A && Z && Z0) { for (const [w, st] of [[4, 'rgba(10,10,20,.6)'], [1.6, '#ffd27a']]) { c.strokeStyle = st; c.lineWidth = w; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(Z0.x, Z0.y); c.lineTo(Z.x, Z.y); c.stroke(); } c.setLineDash([]); m3.etiquette(c, 'première marche', A.x, A.y + 22); m3.etiquette(c, 'dernière : ' + zf(z.z) + ' plus haut', Z.x, Z.y - 24 - (Math.abs(q.p[0] - z.c[0]) < 0.6 && Math.abs(q.p[1] - z.c[1]) < 0.6 ? 60 : 0), { bord: '#8fd0ff' }); } }
      });
      const apres = (n) => { placer(); M.relumiere(n); };
      function allerVue(id) { vue = id; CQ.montrer(id !== 'impossible' || but != null || bute); RG.aller(VUES[id], doux ? 0 : 2.4); if (id !== 'impossible' && !vu) { vu = true; ctx.emettre('decouvert'); } ctx.son.jouer('bois', { force: 0.3 }); ctx.emettre('reglages'); }
      function marcher(v) { v = Math.max(0, Math.min(TOT - 1, v)); if (v === k) return; sens = v > k ? 1 : -1; bute = false; CQ.montrer(true); if (doux) { k = v; sonner(k); apres(32); bute = v === TOT - 1; } else but = v; ctx.emettre('reglages'); }
      /* chaque marche a sa note ; la gamme de Shepard monte sans fin, comme l'escalier */
      const sonner = (n) => { ctx.son.jouer('pas', { force: 0.35 }); ctx.son.jouer('marche', { force: 0.5, hauteur: (Math.round(n) % 12) / 12, pan: 0 }); };
      const G = m3.gestes(hote, {
        glisser(dx, dy) { if (RG.enVol()) return; if (vue === 'impossible') { vu = true; ctx.emettre('decouvert'); } vue = 'libre'; if (!CQ.visible()) CQ.montrer(true); RG.tourner(-dx * 0.006, dy * 0.005); }, fin() { ctx.emettre('reglages'); },
        pincer(q) { if (vue === 'impossible') { vue = 'libre'; ctx.emettre('reglages'); } RG.tourner(0, 0, 1 / q); },
        toucher(x, y) { let m = null; M0.forEach((a, i) => { const e = M.ecran([a.c[0], a.c[1], a.z]); if (!e) return; const d = Math.hypot(e.x - x, e.y - y); if (!m || d < m.d) m = { d, i }; }); if (m && m.d < 60) marcher(m.i); }
      });
      const inst = {
        moteur: M, pos: null, esc: ESC, O, taille: (l, h, d) => M.taille(l, h, d),
        image(t, dt) {
          dt = M.pas(t, dt);
          RG.image(dt);
          if (but != null && S && M.cuite && M.cuite.finie) { const p = dt / 0.44; k = Math.abs(but - k) <= p ? but : k + Math.sign(but - k) * p; const r = Math.round(k); if (r !== derniere && Math.abs(k - r) < 0.35) { derniere = r; sonner(r); } if (k === but) { but = null; bute = k === TOT - 1; if (bute) { ctx.toast('Il s’arrête. Vu de côté, on comprend pourquoi.'); } apres(32); ctx.emettre('reglages'); } else apres(1); }
          M.image(t, dt); CQ.image(k.toFixed(3) + vue);
        },
        reglages: () => [], regler() {}, prereglages: () => [], appliquer() {},
        vues: () => [['impossible', 'Le point juste'], ['cote', 'De côté'], ['dessus', 'De dessus']].map(([id, nom]) => ({ id, nom, actif: vue === id })), vue: (id) => VUES[id] && allerVue(id),
        actions: () => [{ id: 'monter', nom: but != null ? 'Halte' : k >= TOT - 1 ? 'Redescendre' : 'Monter', actif: but != null }],
        agir(id) { if (id === 'monter') { if (but != null) { but = Math.round(k); } else marcher(k >= TOT - 1 ? 0 : TOT - 1); } },
        reveler(o) { allerVue(o ? 'cote' : 'impossible'); }, revele: () => vue !== 'impossible',
        recommencer() { k = 2; but = null; bute = false; sens = 1; if (S) apres(32); allerVue('impossible'); CQ.montrer(false); },
        legende: () => (vu ? { titre: 'L’escalier de Penrose', texte: 'Chaque marche monte vraiment. La dernière est ' + zf(M0[TOT - 1].z) + ' au-dessus de la première, et bien plus près de toi : entre les deux, il n’y a rien. D’un seul point de l’espace, les deux bouts se touchent sur l’image, et ton œil préfère les coller. Lionel et Roger Penrose l’ont dessiné en 1958 ; Escher en a fait un monastère.' } : null),
        etat: () => ({ v: 1, k: Math.round(k), sens, vue: vue === 'libre' ? 'cote' : vue }), restaurer(e) { if (!e) return; if (e.k != null) k = Math.max(0, Math.min(TOT - 1, e.k)); if (e.sens) sens = e.sens; but = null; if (VUES[e.vue]) { vue = e.vue; RG.poser(VUES[vue]); CQ.montrer(vue !== 'impossible'); } if (S && M.pret) apres(32); },
        actif() {}, doux(o) { doux = o; M.fige(o); if (o && but != null) { k = but; but = null; if (S) apres(32); } }, photo: (l) => M.photo(l), detruire() { G.detruire(); CQ.detruire(); M.detruire(); }
      };
      return inst;
    }
  };
})(window.AU);

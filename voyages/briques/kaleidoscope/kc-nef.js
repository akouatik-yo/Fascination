/* La Cathédrale de poche · la nef : une grande nef gothique claire, rastérisée (maillage procédural, pas de lancer de rayons).
   Repère en mètres : x en travers, y vers le haut, z le long de la nef. La rose est dans le mur z = 0, son verre en
   z = ZG ; on regarde vers −z pour la voir. Cinq travées de 7 m, bas-côtés, piliers fasciculés, grandes arcades brisées,
   triforium aveugle, fenêtres hautes, voûtes d'ogives quadripartites (deux berceaux brisés, arêtes = ogives), une marche
   qui coupe la nef à z = 17,5 (la tache de couleur s'y casse).
   Le recul (KC.etat.recul 0 → 1, ~9 s, réversible) : image figée au pixel près, les plombs poussent, le remplage
   s'inscrit, puis la caméra recule de l'œil contre le verre jusqu'au centre de la nef, la nef sort de l'ombre et le
   soleil sort d'un nuage. Pose KC.nef. Contrat : CONTRAT.md §5. */
(function () {
  'use strict';
  const KC = window.KC;
  const DEG = Math.PI / 180;

  /* ───────────── dimensions ───────────── */
  const SC = {
    HC: 14.5, RR: 4.6, ZG: -0.9, Z_EXT: -1.6,          // rose : centre (0, HC), rayon, plan du verre, face extérieure du mur
    XN: 6.5, XF: 6.1, XB: 6.9, XA: 11.5,               // axe des piliers, face nef / face bas-côté du mur, mur des bas-côtés
    TRAV: 7, NT: 5, L: 35,                              // travées
    YA: 10.22, YT: 14.5, YS: 16, YC: 24.5,              // arcades, triforium, naissance et clef des hautes voûtes
    YSA: 9.2, YCA: 14.3,                                 // voûtes des bas-côtés (clef au-dessus des grandes arcades)
    MARCHE_Z: 17.5, MARCHE_H: 0.17,
    RHO: 1.55                                            // arcs brisés (rayon relatif)
  };
  SC.ROSE = [0, SC.HC, SC.ZG, SC.RR];
  const PILIERS = [];
  for (let k = 0; k <= SC.NT; k++) {
    const z = k === 0 ? 0.45 : k === SC.NT ? SC.L - 0.45 : k * SC.TRAV;
    PILIERS.push([-SC.XN, z], [SC.XN, z]);
  }
  const solY = (x, z) => (z < SC.MARCHE_Z && Math.abs(x) < SC.XN ? SC.MARCHE_H : 0);

  /* arc brisé normalisé : f(±1) = 0, f(0) = 1 */
  const RH = SC.RHO, NORM = Math.sqrt(RH * RH - (RH - 1) * (RH - 1));
  function fb(t) { const a = Math.min(Math.abs(t), 1); return Math.sqrt(Math.max(RH * RH - (a + RH - 1) * (a + RH - 1), 0)) / NORM; }
  function fbd(t) { const a = Math.min(Math.abs(t), 0.985), u = a + RH - 1; return -Math.sign(t) * u / Math.sqrt(Math.max(RH * RH - u * u, 1e-6)) / NORM; }

  /* ───────────── maillage ───────────── */
  function Maillage() {
    const v = [], idx = [];
    const m = {
      v, idx,
      s(p, n, uv, mat) { v.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1], mat); return v.length / 9 - 1; },
      tri(a, b, c) { idx.push(a, b, c); },
      quad(a, b, c, d) { idx.push(a, b, c, a, c, d); },
      // quadrilatère plan p0..p3 de normale n ; uv(p) donne les coordonnées de texture
      plan(p0, p1, p2, p3, n, mat, uv) { const a = m.s(p0, n, uv(p0), mat), b = m.s(p1, n, uv(p1), mat), c = m.s(p2, n, uv(p2), mat), d = m.s(p3, n, uv(p3), mat); m.quad(a, b, c, d); },
      // ruban entre deux polylignes A et B (même nombre de points), normale par point
      ruban(A, B, nA, nB, mat, uv) {
        let pa = -1, pb = -1;
        for (let i = 0; i < A.length; i++) {
          const na = Array.isArray(nA[0]) ? nA[i] : nA, nb = Array.isArray(nB[0]) ? nB[i] : nB;
          const a = m.s(A[i], na, uv(A[i], i, 0), mat), b = m.s(B[i], nb, uv(B[i], i, 1), mat);
          if (i) m.quad(pa, a, b, pb);
          pa = a; pb = b;
        }
      },
      // surface de révolution (profil [[r, y], …]) autour de (cx, cz) ; facettes = nombre de côtés (lisse si > 12)
      revol(cx, cz, prof, seg, mat, a0) {
        a0 = a0 || 0;
        const lisse = seg > 12;
        for (let j = 0; j + 1 < prof.length; j++) {
          const [r0, y0] = prof[j], [r1, y1] = prof[j + 1];
          const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l;
          let pa = -1, pb = -1;
          for (let i = 0; i <= seg; i++) {
            const aa = a0 + (i / seg) * 2 * Math.PI;
            const c = Math.cos(aa), s = Math.sin(aa);
            if (!lisse && i > 0) {
              // facette : normale au milieu
              const am = a0 + ((i - 0.5) / seg) * 2 * Math.PI, cm = Math.cos(am), sm = Math.sin(am);
              const ap = a0 + ((i - 1) / seg) * 2 * Math.PI, cp = Math.cos(ap), sp = Math.sin(ap);
              const n = [cm * nr, ny, sm * nr];
              const q = [m.s([cx + cp * r0, y0, cz + sp * r0], n, [ap * r0, y0], mat), m.s([cx + c * r0, y0, cz + s * r0], n, [aa * r0, y0], mat),
                m.s([cx + c * r1, y1, cz + s * r1], n, [aa * r1, y1], mat), m.s([cx + cp * r1, y1, cz + sp * r1], n, [ap * r1, y1], mat)];
              m.quad(q[0], q[1], q[2], q[3]);
              continue;
            }
            if (!lisse) continue;
            const n = [c * nr, ny, s * nr];
            const a = m.s([cx + c * r0, y0, cz + s * r0], n, [aa * Math.max(r0, 0.3), y0], mat);
            const b = m.s([cx + c * r1, y1, cz + s * r1], n, [aa * Math.max(r1, 0.3), y1], mat);
            if (i) m.quad(pa, a, b, pb);
            pa = a; pb = b;
          }
        }
      },
      // balayage d'un profil ouvert [[s, d], …] (s : côté, d : vers le bas) le long d'une courbe C(t)
      balayer(C, nb, prof, mat, bas) {
        const pts = [];
        for (let i = 0; i <= nb; i++) pts.push(C(i / nb));
        for (let j = 0; j + 1 < prof.length; j++) {
          const A = [], B = [], NA = [];
          for (let i = 0; i <= nb; i++) {
            const p = pts[i], q = pts[Math.min(nb, i + 1)], o = pts[Math.max(0, i - 1)];
            let T = [q[0] - o[0], q[1] - o[1], q[2] - o[2]]; T = nz(T);
            let D = bas ? bas(p) : [0, -1, 0]; const k = dot(D, T); D = [D[0] - T[0] * k, D[1] - T[1] * k, D[2] - T[2] * k];
            if (Math.hypot(D[0], D[1], D[2]) < 0.05) { const h = nz([-p[0], 0, 0.0001]); const k2 = dot(h, T); D = [h[0] - T[0] * k2, h[1] - T[1] * k2, h[2] - T[2] * k2]; }
            D = nz(D);
            const S = nz(cr(T, D));
            const [s0, d0] = prof[j], [s1, d1] = prof[j + 1];
            const es = d1 - d0, ed = -(s1 - s0); // normale du segment dans le plan (S, D) : tournée vers l'extérieur
            const l = Math.hypot(es, ed) || 1;
            const n = nz([S[0] * es / l + D[0] * ed / l, S[1] * es / l + D[1] * ed / l, S[2] * es / l + D[2] * ed / l]);
            A.push([p[0] + S[0] * s0 + D[0] * d0, p[1] + S[1] * s0 + D[1] * d0, p[2] + S[2] * s0 + D[2] * d0]);
            B.push([p[0] + S[0] * s1 + D[0] * d1, p[1] + S[1] * s1 + D[1] * d1, p[2] + S[2] * s1 + D[2] * d1]);
            NA.push(n);
          }
          m.ruban(A, B, NA, NA, mat, (p, i) => [i * 0.35, j * 0.1]);
        }
      }
    };
    return m;
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nz = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // matières (doivent suivre FS_NEF)
  const MAT = { DALLE: 0, MUR: 1, PILIER: 2, VOUTE: 3, NERVURE: 4, LAITON: 5, SOMBRE: 6, VITRE: 7, SCULPTE: 8, TRIFORIUM: 9 };

  /* pilier fasciculé : noyau, quatre colonnettes et quatre plus fines, base moulurée sur socle octogonal, chapiteau ;
     la colonnette tournée vers la nef monte jusqu'à la naissance des voûtes */
  function pilier(m, x, z, versNef) {
    const y0 = solY(x * 0.99, z), M = MAT;
    m.revol(x, z, [[1.0, y0], [1.0, y0 + 0.42], [0.86, y0 + 0.42]], 8, M.SCULPTE, Math.PI / 8);
    m.revol(x, z, [[0.88, y0 + 0.42], [0.88, y0 + 0.5], [0.8, y0 + 0.6], [0.72, y0 + 0.64], [0.76, y0 + 0.72], [0.67, y0 + 0.8], [0.63, y0 + 0.86]], 40, M.SCULPTE);
    m.revol(x, z, [[0.63, y0 + 0.86], [0.63, 9.45]], 44, M.PILIER);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * Math.PI, gros = i % 2 === 0, rr = gros ? 0.62 : 0.67, r = gros ? 0.2 : 0.13;
      const cx = x + Math.cos(a) * rr, cz = z + Math.sin(a) * rr;
      const tourne = gros && Math.abs(Math.cos(a) - versNef) < 0.01;
      m.revol(cx, cz, [[r + 0.06, y0 + 0.52], [r + 0.04, y0 + 0.7], [r, y0 + 0.86], [r, tourne ? SC.YS - 0.4 : 9.45]], gros ? 18 : 14, M.PILIER);
      if (tourne) {
        m.revol(cx, cz, [[r, SC.YS - 0.4], [r + 0.08, SC.YS - 0.2], [r + 0.16, SC.YS - 0.04], [r + 0.2, SC.YS], [r + 0.2, SC.YS + 0.1], [0.0, SC.YS + 0.1]], 18, M.SCULPTE);
      }
    }
    m.revol(x, z, [[0.64, 9.45], [0.72, 9.62], [0.9, 9.86], [1.02, 9.98]], 40, M.SCULPTE);
    m.revol(x, z, [[1.08, 9.98], [1.08, SC.YA], [0.0, SC.YA]], 8, M.SCULPTE, Math.PI / 8);
  }

  /* mur d'arcades d'une travée, côté sg (±1) : écoinçons, intrados, triforium, mur des fenêtres hautes et ses lancettes */
  function arcade(m, sg, z0, z1, vitres) {
    const M = MAT, zl = z0 + 0.86, zr = z1 - 0.86, s = zr - zl, rho = 0.75 * s, c = rho - s / 2, mid = (zl + zr) / 2;
    const NB = 28, arc = [];
    const aMax = Math.acos(c / rho);
    for (let i = 0; i <= NB; i++) {
      const t = i / NB;
      let z, y, nzv, nyv;
      if (t <= 0.5) { const ph = Math.PI - (t / 0.5) * aMax; z = zl + rho + rho * Math.cos(ph); y = SC.YA + rho * Math.sin(ph); nzv = -Math.cos(ph); nyv = -Math.sin(ph); }
      else { const ph = ((t - 0.5) / 0.5) * aMax; const ph2 = aMax - ph; z = zr - rho + rho * Math.cos(ph2); y = SC.YA + rho * Math.sin(ph2); nzv = -Math.cos(ph2); nyv = -Math.sin(ph2); }
      if (i === NB / 2) { z = mid; y = SC.YA + Math.sqrt(rho * rho - c * c); nzv = 0; nyv = -1; }
      arc.push({ z, y, n: [0, nyv, nzv] });
    }
    for (const [x, nx] of [[sg * SC.XF, -sg], [sg * SC.XB, sg]]) {
      const n = [nx, 0, 0], uvw = (p) => [p[2], p[1]];
      // écoinçons au-dessus de l'arc, jusqu'au triforium (côté nef) ou jusqu'à 12 m (côté bas-côté)
      const haut = SC.YT;
      m.ruban(arc.map((a) => [x, a.y, a.z]), arc.map((a) => [x, haut, a.z]), n, n, M.MUR, uvw);
      m.plan([x, SC.YA, z0], [x, SC.YA, zl], [x, haut, zl], [x, haut, z0], n, M.MUR, uvw);
      m.plan([x, SC.YA, zr], [x, SC.YA, z1], [x, haut, z1], [x, haut, zr], n, M.MUR, uvw);
    }
    // intrados
    m.ruban(arc.map((a) => [sg * SC.XF, a.y, a.z]), arc.map((a) => [sg * SC.XB, a.y, a.z]), arc.map((a) => a.n), arc.map((a) => a.n), M.MUR, (p, i) => [i * 0.3, p[0]]);
    // triforium (bande aveugle, côté nef)
    const x = sg * SC.XF, n = [-sg, 0, 0];
    m.plan([x, SC.YT, z0], [x, SC.YT, z1], [x, SC.YS, z1], [x, SC.YS, z0], n, M.TRIFORIUM, (p) => [p[2] - z0, p[1] - SC.YT]);
    // mur des fenêtres hautes : de la naissance à la lunette de la voûte
    const lun = [], bas = [];
    for (let i = 0; i <= 24; i++) { const z = z0 + (i / 24) * (z1 - z0); bas.push([x, SC.YS, z]); lun.push([x, hz(z, z0, z1, SC.YS, SC.YC), z]); }
    m.ruban(bas, lun, n, n, M.MUR, (p) => [p[2], p[1]]);
    // deux lancettes de verre pâle (grisaille), légèrement devant le mur
    const zm = (z0 + z1) / 2;
    for (const dz of [-0.78, 0.78]) lancette(vitres, x - sg * 0.03, zm + dz, 0.56, SC.YS + 0.9, hz(zm + dz, z0, z1, SC.YS, SC.YC) - 1.25, n);
  }

  /* lancette (fenêtre en arc brisé) dans un plan x = const, centrée en z = zc, demi-largeur w, de y0 au sommet y1 */
  function lancette(m, x, zc, w, y0, y1, n) {
    const ys = y1 - w * 1.4, pts = [[zc - w, y0], [zc + w, y0]];
    for (let i = 0; i <= 10; i++) { const t = 1 - i / 10, a = t; pts.push([zc + w * a, ys + (y1 - ys) * fb(a)]); }
    for (let i = 1; i <= 10; i++) { const a = i / 10; pts.push([zc - w * a, ys + (y1 - ys) * fb(a)]); }
    const c = m.s([x, (y0 + y1) / 2, zc], n, [0.5, 0.5], MAT.VITRE);
    const ids = pts.map(([z, y]) => m.s([x, y, z], n, [(z - zc) / (2 * w) + 0.5, (y - y0) / (y1 - y0)], MAT.VITRE));
    for (let i = 0; i < ids.length; i++) m.tri(c, ids[i], ids[(i + 1) % ids.length]);
  }

  function hz(z, z0, z1, ys, yc) { return ys + (yc - ys) * fb(((z - z0) / (z1 - z0)) * 2 - 1); }

  /* voûte d'ogives d'une travée : plafond = max(berceau en travers, berceau en long) ; tessellée par quartiers */
  function voute(m, xa, xb, z0, z1, ys, yc, prof) {
    const xm = (xa + xb) / 2, hx = (xb - xa) / 2, zm = (z0 + z1) / 2, hzz = (z1 - z0) / 2, R = yc - ys;
    const Hx = (x) => ys + R * fb((x - xm) / hx), Hz = (z) => ys + R * fb((z - zm) / hzz);
    const O = [xm, zm], A = [xa, z0], B = [xb, z0], C = [xb, z1], D = [xa, z1];
    const N = 14;
    const quartier = (P1, P2, enX) => {
      const ids = [];
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) {
        const u = i / N, w = j / N;
        const x = O[0] + (P1[0] - O[0]) * u + (P2[0] - O[0]) * w, z = O[1] + (P1[1] - O[1]) * u + (P2[1] - O[1]) * w;
        const y = enX ? Hx(x) : Hz(z);
        const g = enX ? [R * fbd((x - xm) / hx) / hx, 0] : [0, R * fbd((z - zm) / hzz) / hzz];
        const n = nz([g[0], -1, g[1]]);
        ids.push(m.s([x, y, z], n, [x, z], MAT.VOUTE));
      }
      let k = 0; const row = [];
      for (let i = 0; i <= N; i++) { row.push(k); k += N - i + 1; }
      for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) {
        const a = ids[row[i] + j], b = ids[row[i + 1] + j], c = ids[row[i] + j + 1];
        m.tri(a, b, c);
        if (j < N - i - 1) { const d = ids[row[i + 1] + j + 1]; m.tri(b, d, c); }
      }
    };
    quartier(A, B, true); quartier(C, D, true); quartier(B, C, false); quartier(D, A, false);
    // ogives (diagonales), doubleaux (en travers) et formerets (le long des murs)
    const og = prof.og, db = prof.db, fo = prof.fo;
    for (const [P1, P2] of [[A, C], [B, D]]) {
      m.balayer((t) => { const x = P1[0] + (P2[0] - P1[0]) * t, z = P1[1] + (P2[1] - P1[1]) * t; return [x, Math.max(Hx(x), Hz(z)) + 0.02, z]; }, 40, og, MAT.NERVURE);
    }
    if (prof.doubleau0) m.balayer((t) => { const x = xa + (xb - xa) * t; return [x, Hx(x) + 0.02, z0]; }, 32, db, MAT.NERVURE);
    m.balayer((t) => { const x = xa + (xb - xa) * t; return [x, Hx(x) + 0.02, z1]; }, 32, db, MAT.NERVURE);
    for (const x of [xa, xb]) m.balayer((t) => { const z = z0 + (z1 - z0) * t; return [x, Hz(z) + 0.02, z]; }, 24, fo, MAT.NERVURE);
    // clef de voûte dorée
    m.revol(xm, zm, [[0.0, yc - 0.34 * prof.k], [0.22 * prof.k, yc - 0.33 * prof.k], [0.34 * prof.k, yc - 0.2 * prof.k], [0.3 * prof.k, yc + 0.05]], 24, MAT.LAITON);
  }

  /* contour du mur pignon (vaisseau central), sens trigonométrique, densifié */
  function contourPignon() {
    const pts = [];
    const seg = (a, b, pas) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / pas)); for (let i = 0; i < n; i++) pts.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
    seg([-SC.XF, 0], [SC.XF, 0], 0.2);
    seg([SC.XF, 0], [SC.XF, SC.YS], 0.2);
    for (let i = 0; i < 60; i++) { const x = SC.XF - (i / 60) * 2 * SC.XF; pts.push([x, SC.YS + (SC.YC - SC.YS) * fb(x / SC.XF)]); }
    seg([-SC.XF, SC.YS], [-SC.XF, 0], 0.2);
    return pts;
  }

  /* mur plat percé d'un trou rond (rayon rTrou autour de (0, HC)), plan z, normale nzv */
  function murPerce(m, z, nzv, rTrou, contour) {
    const n = [0, 0, nzv], N = contour.length;
    for (let i = 0; i < N; i++) {
      const o0 = contour[i], o1 = contour[(i + 1) % N];
      const a0 = Math.atan2(o0[1] - SC.HC, o0[0]), a1 = Math.atan2(o1[1] - SC.HC, o1[0]);
      const i0 = [Math.cos(a0) * rTrou, SC.HC + Math.sin(a0) * rTrou], i1 = [Math.cos(a1) * rTrou, SC.HC + Math.sin(a1) * rTrou];
      const uv = (p) => [p[0], p[1]];
      const a = m.s([i0[0], i0[1], z], n, uv(i0), MAT.MUR), b = m.s([o0[0], o0[1], z], n, uv(o0), MAT.MUR), c = m.s([o1[0], o1[1], z], n, uv(o1), MAT.MUR), d = m.s([i1[0], i1[1], z], n, uv(i1), MAT.MUR);
      m.quad(a, b, c, d);
    }
  }

  /* ébrasement : tronc de cône entre (r0, z0) et (r1, z1), normales vers l'axe */
  function ebrasement(m, r0, z0, r1, z1, mat) {
    const N = 160, dz = z1 - z0, dr = r1 - r0, l = Math.hypot(dz, dr);
    let pa = -1, pb = -1;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
      // normale vers l'axe, inclinée selon la pente
      const n = nz([-c * dz / l, -s * dz / l, dr / l * Math.sign(dz)]);
      const p = m.s([c * r0, SC.HC + s * r0, z0], n, [a * SC.RR, z0], mat), q = m.s([c * r1, SC.HC + s * r1, z1], n, [a * SC.RR, z1], mat);
      if (i) m.quad(pa, p, q, pb);
      pa = p; pb = q;
    }
  }

  function construire() {
    const m = Maillage(), vitres = Maillage(), M = MAT;
    const up = [0, 1, 0];
    // sols
    const uvs = (p) => [p[0], p[2]];
    m.plan([-SC.XN, SC.MARCHE_H, 0], [-SC.XN, SC.MARCHE_H, SC.MARCHE_Z], [SC.XN, SC.MARCHE_H, SC.MARCHE_Z], [SC.XN, SC.MARCHE_H, 0], up, M.DALLE, uvs);
    m.plan([-SC.XN, 0, SC.MARCHE_Z], [-SC.XN, 0, SC.L], [SC.XN, 0, SC.L], [SC.XN, 0, SC.MARCHE_Z], up, M.DALLE, uvs);
    for (const sg of [-1, 1]) {
      const a = sg * SC.XN, b = sg * SC.XA;
      m.plan([Math.min(a, b), 0, 0], [Math.min(a, b), 0, SC.L], [Math.max(a, b), 0, SC.L], [Math.max(a, b), 0, 0], up, M.DALLE, uvs);
      m.plan([a, 0, 0], [a, 0, SC.MARCHE_Z], [a, SC.MARCHE_H, SC.MARCHE_Z], [a, SC.MARCHE_H, 0], [sg, 0, 0], M.DALLE, (p) => [p[2], p[1]]);
    }
    m.plan([-SC.XN, 0, SC.MARCHE_Z], [SC.XN, 0, SC.MARCHE_Z], [SC.XN, SC.MARCHE_H, SC.MARCHE_Z], [-SC.XN, SC.MARCHE_H, SC.MARCHE_Z], [0, 0, 1], M.DALLE, (p) => [p[0], p[1] * 4]);

    // mur de la rose : face intérieure (z = 0) et extérieure, ébrasements
    const cont = contourPignon();
    murPerce(m, 0, 1, SC.RR + 0.73, cont);
    const ext = [];
    { const c = [[-12.5, -0.5], [12.5, -0.5], [12.5, 27], [-12.5, 27]]; for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; for (let i = 0; i < 40; i++) ext.push([a[0] + (b[0] - a[0]) * i / 40, a[1] + (b[1] - a[1]) * i / 40]); } }
    murPerce(m, SC.Z_EXT, -1, SC.RR + 0.28, ext);
    ebrasement(m, SC.RR + 0.75, 0, SC.RR - 0.02, SC.ZG, M.MUR);
    ebrasement(m, SC.RR - 0.02, SC.ZG, SC.RR + 0.3, SC.Z_EXT, M.MUR);
    // mur du fond (z = L) : plein
    { const n = [0, 0, -1], c = m.s([0, 12, SC.L], n, [0, 12], M.MUR); const ids = cont.map((p) => m.s([p[0], p[1], SC.L], n, [p[0], p[1]], M.MUR)); for (let i = 0; i < ids.length; i++) m.tri(c, ids[(i + 1) % ids.length], ids[i]); }
    // murs extérieurs des bas-côtés, pignons des bas-côtés, fenêtres
    for (const sg of [-1, 1]) {
      const x = sg * SC.XA, n = [-sg, 0, 0];
      m.plan([x, 0, 0], [x, 0, SC.L], [x, SC.YSA, SC.L], [x, SC.YSA, 0], n, M.MUR, (p) => [p[2], p[1]]);
      for (let k = 0; k < SC.NT; k++) {
        const z0 = k * SC.TRAV, z1 = z0 + SC.TRAV, bas = [], lun = [];
        for (let i = 0; i <= 20; i++) { const z = z0 + (i / 20) * SC.TRAV; bas.push([x, SC.YSA, z]); lun.push([x, hz(z, z0, z1, SC.YSA, SC.YCA), z]); }
        m.ruban(bas, lun, n, n, M.MUR, (p) => [p[2], p[1]]);
        const zm = z0 + SC.TRAV / 2;
        for (const dz of [-0.85, 0.85]) lancette(vitres, x - sg * 0.03, zm + dz, 0.62, 3.0, 11.6, n);
      }
      for (const [z, nzv] of [[0, 1], [SC.L, -1]]) {
        const a = sg * SC.XF, b = sg * SC.XA;
        m.plan([Math.min(a, b), 0, z], [Math.max(a, b), 0, z], [Math.max(a, b), SC.YCA + 0.5, z], [Math.min(a, b), SC.YCA + 0.5, z], [0, 0, nzv], M.MUR, (p) => [p[0], p[1]]);
      }
    }
    // piliers, arcades, voûtes
    for (const [x, z] of PILIERS) pilier(m, x, z, x > 0 ? -1 : 1);
    const pNef = { og: [[-0.16, -0.08], [-0.16, 0.12], [-0.08, 0.3], [0.08, 0.3], [0.16, 0.12], [0.16, -0.08]], db: [[-0.24, -0.08], [-0.24, 0.16], [-0.12, 0.36], [0.12, 0.36], [0.24, 0.16], [0.24, -0.08]], fo: [[-0.1, -0.05], [-0.1, 0.1], [0.0, 0.18], [0.1, 0.1], [0.1, -0.05]], k: 1, doubleau0: true };
    const pBas = { og: [[-0.11, -0.06], [-0.11, 0.08], [-0.05, 0.2], [0.05, 0.2], [0.11, 0.08], [0.11, -0.06]], db: [[-0.15, -0.06], [-0.15, 0.1], [-0.07, 0.24], [0.07, 0.24], [0.15, 0.1], [0.15, -0.06]], fo: [[-0.07, -0.04], [-0.07, 0.07], [0.0, 0.12], [0.07, 0.07], [0.07, -0.04]], k: 0.6, doubleau0: true };
    for (let k = 0; k < SC.NT; k++) {
      const z0 = k * SC.TRAV, z1 = z0 + SC.TRAV;
      for (const sg of [-1, 1]) arcade(m, sg, z0, z1, vitres);
      voute(m, -SC.XF, SC.XF, z0, z1, SC.YS, SC.YC, pNef);
      voute(m, SC.XB, SC.XA, z0, z1, SC.YSA, SC.YCA, pBas);
      voute(m, -SC.XA, -SC.XB, z0, z1, SC.YSA, SC.YCA, pBas);
    }
    // les vitres à la suite des opaques (exclues de la carte d'ombre)
    const nOpaque = m.idx.length, base = m.v.length / 9;
    for (const x of vitres.v) m.v.push(x);
    for (const i of vitres.idx) m.idx.push(i + base);
    return { v: new Float32Array(m.v), idx: new Uint32Array(m.idx), nOpaque, nTotal: m.idx.length };
  }

  /* ───────────── nuanceurs ───────────── */
  const VS_NEF = `#version 300 es
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec2 aUv;
layout(location=3) in float aMat;
uniform mat4 uVP;
out vec3 vP; out vec3 vN; out vec2 vUv; flat out int vMat;
void main(){ vP = aP; vN = aN; vUv = aUv; vMat = int(aMat + 0.5); gl_Position = uVP * vec4(aP, 1.0); }`;

  function fsNef() {
    const OG = KC.vitrail.gl;
    return `#version 300 es
precision highp float;
precision highp int;
in vec3 vP; in vec3 vN; in vec2 vUv; flat in int vMat;
out vec4 o;
uniform vec3 uCam;
uniform float uAmb, uRoseL, uRaisPas, uRaisD, uTemps, uTexOk;
uniform vec3 uRoseMoy;
uniform vec3 uPiliers[12];
uniform sampler2D uPierre, uDallage;
uniform vec4 uMarque; uniform vec3 uMarqueK; uniform float uMarqueT;
float kcPoireM(vec2 q){
  float a = length(q - vec2(0.0, -0.016)) - 0.034, c = length(q - vec2(0.0, 0.03)) - 0.018;
  float k = 0.022, hh = clamp(0.5 + 0.5 * (c - a) / k, 0.0, 1.0);
  return mix(c, a, hh) - k * hh * (1.0 - hh);
}
${OG.GLSL_COULEUR}
${KC.lumiere.GLSL}
const vec3 BLOND = vec3(0.60, 0.50, 0.36);
float joint(float x, float l){ float f = fract(x / l); return min(f, 1.0 - f) * l; }
vec3 pierreTex(vec2 uv){
  vec3 t = uTexOk > 0.5 ? texture(uPierre, uv / 2.6).rgb : vec3(0.72, 0.60, 0.42) * (0.9 + 0.2 * kcBruit(uv * 3.0));
  float grand = kcBruit(uv * 0.21) * 0.6 + kcBruit(uv * 0.07 + 3.1) * 0.4;   // la pierre à grande distance : lits, nuances
  return t * (0.86 + 0.26 * grand) * vec3(1.0, 0.98, 0.95);
}
/* appareil de pierre de taille : assises de hauteur h, blocs de longueur variable ; renvoie (couleur, joint) */
vec4 appareil(vec2 uv, float h){
  float rang = floor(uv.y / h);
  float dec = kcHash(vec2(rang, 3.7)) * 1.7;
  float lon = 0.95 + 0.75 * kcHash(vec2(rang, 9.1));
  float u = uv.x + dec;
  float bloc = floor(u / lon);
  float jx = joint(u, lon), jy = joint(uv.y, h);
  float j = min(jx, jy);
  float teinte = kcHash(vec2(bloc, rang));
  vec3 c = pierreTex(uv) * (0.86 + 0.24 * teinte);
  float aa = fwidth(uv.y) * 1.2 + 0.002;
  float jm = 1.0 - smoothstep(0.006, 0.006 + aa, j);
  return vec4(c, jm);
}
float aoScene(vec3 P, vec3 N){
  float ao = 1.0;
  float ys = P.y - (P.z < ${SC.MARCHE_Z.toFixed(2)} && abs(P.x) < ${SC.XN.toFixed(2)} ? ${SC.MARCHE_H.toFixed(2)} : 0.0);
  if (N.y > 0.7 && ys < 0.05) {
    for (int i = 0; i < 12; i++) { float d = length(P.xz - uPiliers[i].xy); ao *= 1.0 - 0.45 * exp(-max(d - 0.95, 0.0) / 0.45); }
    float dm = min(min(abs(abs(P.x) - ${SC.XA.toFixed(2)}), P.z), ${SC.L.toFixed(2)} - P.z);
    ao *= 1.0 - 0.35 * exp(-dm / 0.6);
  } else {
    ao *= 1.0 - 0.32 * exp(-ys / 0.7);
  }
  if (P.y > ${SC.YS.toFixed(2)}) ao *= 0.78 + 0.22 * smoothstep(${SC.YS.toFixed(2)}, ${(SC.YC - 1.5).toFixed(2)}, P.y);
  else if (P.y > ${SC.YSA.toFixed(2)} && abs(P.x) > ${SC.XB.toFixed(2)}) ao *= 0.7 + 0.3 * smoothstep(${SC.YSA.toFixed(2)}, ${(SC.YCA - 0.5).toFixed(2)}, P.y);
  return ao;
}
void main(){
  vec3 N = normalize(vN + vec3(0.0, 1e-6, 0.0));
  vec3 V = normalize(uCam - vP);
  vec3 alb; float rug = 1.0; vec3 emis = vec3(0.0); float spec = 0.0;
  if (vMat == 0) {
    vec2 uv = vP.xz;
    vec3 t = uTexOk > 0.5 ? texture(uDallage, uv / 3.4).rgb : vec3(0.5, 0.45, 0.38);
    float usure = exp(-pow(abs(vP.x / 3.0), 2.0)) * 0.12;                       // l'allée centrale, plus polie
    alb = t * vec3(1.02, 0.96, 0.86) * (0.92 + 0.16 * kcBruit(uv * 0.35)) * (1.0 + usure);
    spec = 0.04 + usure * 0.5;
    // la dalle de midi : une poire de laiton incrustée, dessinée comme l'ombre portée de la poire du verrier à l'heure du rendez-vous
    if (uMarque.w > 0.5 && length(vP.xz - uMarque.xz) < 1.4) {
      vec2 dd = vP.xz - uMarque.xz;
      float dv = -dd.y / (uMarqueK.z * uMarqueK.x), du = (dd.x + uMarqueK.y * uMarqueK.x * dv) / uMarqueK.x;
      vec2 q = vec2(du, dv) / uMarqueT;
      float sd = kcPoireM(q) * uMarqueT, aa = fwidth(sd) + 1e-5;
      float filet = 1.0 - smoothstep(0.0036 - aa, 0.0036 + aa, abs(sd));
      float joint = 1.0 - smoothstep(0.0058 - aa, 0.0058 + aa, abs(sd));       // la rainure où le laiton est serti
      float point = 1.0 - smoothstep(0.005 - aa, 0.005 + aa, length(vec2(du, dv)));
      float dedans = 1.0 - smoothstep(-aa, aa, sd);
      alb *= mix(1.0, 0.8, dedans) * mix(1.0, 0.35, joint);
      float laiton = max(filet, point);
      alb = mix(alb, vec3(0.62, 0.38, 0.1), laiton);
      spec = mix(spec, 1.4, laiton);
    }
  } else if (vMat == 1 || vMat == 9) {
    vec4 a = appareil(vUv, 0.56);
    alb = a.rgb * mix(1.0, 0.74, a.w);
    if (vMat == 9) {
      // triforium aveugle : petites arcades sombres
      float u = mod(vUv.x, 1.1) - 0.55, v = vUv.y;
      float ouv = step(abs(u), 0.36) * step(0.12, v) * step(v, 1.12 - 0.5 * pow(abs(abs(u) / 0.36), 2.0) * 0.6);
      float col = step(abs(abs(u) - 0.43), 0.05);
      alb = mix(alb, alb * 0.16, ouv * (1.0 - col));
    }
  } else if (vMat == 2) {
    vec4 a = appareil(vec2(vUv.x * 2.0, vUv.y), 0.52);
    alb = a.rgb * mix(1.0, 0.7, a.w * 0.7) * 1.04;
  } else if (vMat == 3) {
    vec4 a = appareil(vUv * vec2(1.0, 1.0), 0.32);
    alb = a.rgb * mix(1.0, 0.75, a.w * 0.6) * 0.98;
  } else if (vMat == 4 || vMat == 8) {
    alb = pierreTex(vUv * 3.0) * (vMat == 8 ? 0.92 : 1.06);
  } else if (vMat == 5) {
    alb = vec3(0.78, 0.55, 0.22); spec = 0.6;
  } else if (vMat == 7) {
    // verre en grisaille éclairé par le ciel : losanges de plomb
    vec2 q = vUv * vec2(4.0, 14.0);
    vec2 g = vec2(q.x + q.y, q.x - q.y) * 0.5;
    vec2 f = abs(fract(g) - 0.5);
    float pl = smoothstep(0.035, 0.07, min(f.x, f.y));
    // plomb plus fin qu'un point (lancettes hautes, vues de biais) : sa part de chaque point, au lieu d'un pointillé
    vec2 h = fwidth(g) * 0.5;
    vec2 part = clamp((min(vec2(0.0525), f + h) - max(vec2(-0.0525), f - h)) / max(2.0 * h, vec2(1e-5)), 0.0, 1.0);
    vec2 clair = mix(vec2(smoothstep(0.035, 0.07, f.x), smoothstep(0.035, 0.07, f.y)), 1.0 - part, smoothstep(vec2(0.0175), vec2(0.04), h));
    pl = min(clair.x, clair.y);
    float bord = smoothstep(0.0, 0.05, min(min(vUv.x, 1.0 - vUv.x), vUv.y));
    emis = vec3(1.55, 1.5, 1.38) * (0.75 + 0.25 * kcBruit(vUv * 23.0)) * pl * bord * uAmb;
    alb = vec3(0.02);
  } else {
    alb = vec3(0.1);
  }
  float ao = aoScene(vP, N);
  // ciel par les fenêtres hautes : lumière qui vient d'en haut et des côtés, plus forte en hauteur
  float haut = 0.55 + 0.45 * smoothstep(0.0, 20.0, vP.y);
  vec3 ciel = mix(vec3(0.27, 0.23, 0.18), vec3(0.66, 0.65, 0.63), 0.5 + 0.5 * N.y);
  ciel += vec3(0.22, 0.21, 0.19) * max(0.0, -N.x * sign(vP.x)) * smoothstep(6.0, 18.0, vP.y);
  vec3 E = ciel * haut * ao * uAmb;
  // la rose comme grande source colorée
  vec3 Lr = vec3(uRose.x, uRose.y, 0.0) - vP; float d2 = dot(Lr, Lr); vec3 l = Lr * inversesqrt(d2);
  float cr = max(0.0, -l.z) * max(0.0, dot(N, l));
  E += uRoseMoy * uRoseL * cr * (3.1416 * uRose.w * uRose.w) / (d2 + uRose.w * uRose.w) * 0.9;
  // soleil à travers la rose
  vec4 s = kcSoleilRose(vP, N, 1.25);
  E += s.rgb;
  // un peu de lumière rebondie par les taches
  E += uRoseMoy * uSolCoul * uSolE * uEntree * 0.02 * ao * (0.6 + 0.4 * N.y);
  vec3 c = alb * E + emis;
  // brillance du sol poli : reflet adouci des taches
  if (spec > 0.0) {
    vec3 H = normalize(uSol + V);
    c += s.rgb * spec * pow(max(dot(N, H), 0.0), 24.0) * 0.6;
  }
  // air : brume chaude et rais de lumière colorée
  float dist = length(uCam - vP);
  vec3 brume = vec3(0.5, 0.44, 0.35) * uAmb * 0.55 + uRoseMoy * uSolE * uEntree * 0.018;
  c = mix(c, brume, (1.0 - exp(-dist * 0.010)) * 0.55);
  if (uRaisPas > 0.5) {
    vec3 acc = vec3(0.0);
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // bruit à gradient entrelacé : grain fin et régulier
    for (int i = 0; i < 16; i++) {
      if (float(i) >= uRaisPas) break;
      vec3 X = mix(uCam, vP, (float(i) + j) / uRaisPas);
      acc += kcRaiAir(X);
    }
    c += acc / uRaisPas * dist * uRaisD;
  }
  if (any(isnan(c))) c = vec3(0.3, 0.26, 0.2);
  o = vec4(c, 0.0);
}`;
  }

  const VS_ROSE = `#version 300 es
uniform mat4 uVP; uniform vec4 uRoseG;
out vec2 vUv; out vec3 vP;
void main(){ vec2 c = vec2((gl_VertexID & 1) == 1 ? 1.0 : -1.0, (gl_VertexID & 2) == 2 ? 1.0 : -1.0) * 1.01;
  vUv = c; vP = vec3(uRoseG.x + c.x * uRoseG.w, uRoseG.y + c.y * uRoseG.w, uRoseG.z);
  gl_Position = uVP * vec4(vP, 1.0); }`;

  function fsRose() {
    const OG = KC.vitrail.gl;
    return `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vP;
out vec4 o;
uniform sampler2D uCouleur, uPlomb, uVerre, uPierre;
uniform vec3 uCam;
uniform float uEchRose, uPlombL, uKid, uMartele, uTransp, uBulles, uAmb, uIdent, uVide;
${OG.GLSL_COULEUR}
${KC.lumiere.GLSL}
${KC.vitrail.GLSL_REMPLAGE}
void main(){
  vec2 uv = vUv; float r = length(uv);
  if (r > 1.004) discard;
  vec2 t = uv * 0.5 + 0.5;
  vec3 cs = texture(uCouleur, t).rgb;
  if (uIdent > 0.5) { o = vec4(cs, 1.0); return; }
  float dP = texture(uPlomb, t).r * uEchRose;
  float aP = fwidth(dP) * 0.75 + 1e-5;
  float plomb = uPlombL > 1e-5 ? 1.0 - smoothstep(uPlombL - aP, uPlombL + aP, dP) : 0.0;
  vec2 pr = kcPierre(uv);
  float aS = fwidth(pr.x) * 0.75 + 1e-5;
  float pierre = 1.0 - smoothstep(-aS, aS, pr.x);
  // la poire du verrier (bulle du cobalt agrandie) et son plomb
  float dpo = kcPoire(uv), aPo = fwidth(dpo) * 0.75 + 1e-5;
  float poire = 1.0 - smoothstep(-aPo, aPo, dpo);
  if (uPlombL > 1e-5) plomb = max(plomb, 1.0 - smoothstep(uPlombL - aPo, uPlombL + aPo, abs(dpo)));
  // verre physique : transmission × (ciel derrière + soleil diffusé par le verre martelé)
  // verre coulé : épaisseur inégale (texture), qui dévie un peu l'image et fonce le verre là où il est épais
  float hv = texture(uVerre, uv * 1.7).r;
  float hv2 = texture(uVerre, uv * 1.7 + vec2(0.003, 0.0)).r, hv3 = texture(uVerre, uv * 1.7 + vec2(0.0, 0.003)).r;
  vec2 dev = vec2(hv2 - hv, hv3 - hv) * 0.14 * uMartele;
  vec3 T = kcLin(texture(uCouleur, t + dev).rgb);
  T = mix(T, sqrt(T) * 0.92, uTransp * 0.6);
  // là où la cellule était vide (noir), le verrier pose du verre clair légèrement teinté
  float vide = (1.0 - smoothstep(0.012, 0.05, max(T.r, max(T.g, T.b)))) * uVide;
  T = mix(T, vec3(0.62, 0.6, 0.52) * (0.85 + 0.3 * hv), vide);
  T = mix(T, vec3(0.74, 0.84, 1.0) * (0.9 + 0.2 * hv), poire);
  T = pow(max(T, vec3(1e-4)), vec3(mix(1.0, 0.72 + 0.7 * hv, uMartele)));
  float bul = step(0.985 - uBulles * 0.01, kcHash(floor(uv * 260.0))) ;
  vec3 V = normalize(vP - uCam);
  float nu = kcNuage(uv);
  vec3 fond = vec3(1.75, 1.78, 1.86) * (0.75 + 0.25 * nu);
  vec3 sol = uSolCoul * uSolE * uEntree * nu * (0.10 + 0.22 * uMartele) * max(0.0, -uSol.z);
  sol += uSolCoul * uSolE * uEntree * nu * 0.9 * pow(max(dot(V, uSol), 0.0), 90.0);
  vec3 hdrV = T * (fond + sol) * (1.0 + bul * 0.6);
  // profondeur du remplage : vu de biais, la pierre (≈ 25 cm) cache le verre qui la longe
  float pr2 = kcPierre(uv + V.xy / max(-V.z, 0.2) * 0.05).x;
  hdrV *= mix(0.32, 1.0, smoothstep(-0.004, 0.006, pr2)) * mix(0.6, 1.0, smoothstep(0.0, 0.016, pr.x));
  // pierre : moulure (tore, gorges, listel) dont la normale vient du gradient de la distance ;
  // éclairée par les fenêtres hautes (d'en haut, devant), les joues prennent la couleur du verre voisin
  float x = pr.y, e = 0.0015;
  vec2 gq = vec2(kcPierre(uv + vec2(e, 0.0)).x - pr.x, kcPierre(uv + vec2(0.0, e)).x - pr.x);
  gq *= inversesqrt(max(dot(gq, gq), 1e-14));
  float hM = 0.6 * sqrt(x) - 0.14 * sin(3.1416 * clamp((x - 0.18) / 0.42, 0.0, 1.0)) + 0.18 * smoothstep(0.78, 0.92, x);
  float dh = 0.3 / sqrt(max(x, 0.02)) - 0.14 * 3.1416 / 0.42 * cos(3.1416 * clamp((x - 0.18) / 0.42, 0.0, 1.0)) * step(0.18, x) * step(x, 0.6) + 0.18 * 8.0 * step(0.78, x) * step(x, 0.92);
  vec3 nP = normalize(vec3(gq * dh * 0.9, 1.0));
  float lam = max(0.0, dot(nP, normalize(vec3(0.15, 0.75, 0.65))));
  float creux = 0.55 + 0.45 * smoothstep(0.0, 0.6, hM);                     // ombre propre des gorges
  vec3 albP = texture(uPierre, uv * 2.2).rgb * vec3(1.0, 0.95, 0.86);
  vec3 bordV = textureLod(uLumV, t, 2.5).rgb;            // les tranches prennent la couleur du verre voisin
  vec3 hdrP = albP * (0.03 + 0.42 * uAmb) * (0.25 + 0.9 * lam) * creux + bordV * 2.2 * pow(1.0 - nP.z, 1.5) * (1.0 - 0.5 * x);
  vec3 hdrL = vec3(0.012, 0.011, 0.01);
  vec3 hdr = mix(mix(hdrV, hdrL, plomb), hdrP, pierre);
  float prof = x;
  // identité (début du recul) : l'image du tube, plombs et pierre en sombre par-dessus
  vec3 ldr = mix(mix(mix(cs, vec3(0.8, 0.88, 1.0), poire * 0.85), vec3(0.018), plomb), vec3(0.07, 0.058, 0.045) * (0.45 + 0.8 * lam) * creux + hdrP * 0.25, pierre);
  o = vec4(mix(hdr, ldr, uKid), uKid);
}`;
  }

  const FS_TON = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uHdr; uniform float uExpo; uniform vec4 uMasque; uniform vec2 uTaille;
${KC.LISSE_GLSL}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec4 c = texture(uHdr, vUv);
  c.rgb = lisse(vUv, c.rgb, 1.0);
  vec3 x = c.rgb * uExpo;
  // courbe douce : épaule qui désature les hautes lumières sans les brûler
  vec3 t = aces(x * 0.8);
  vec3 col = srgb(t);
  col = mix(col, c.rgb, clamp(c.a, 0.0, 1.0));
  // vignettage léger et tramage (pas de bandes dans les dégradés sombres)
  vec2 q = vUv - 0.5; col *= 1.0 - 0.18 * dot(q, q) * (1.0 - c.a);
  col += (h12(gl_FragCoord.xy) - 0.5) / 255.0;
  if (uMasque.z > 0.0) { float d = length(gl_FragCoord.xy - uMasque.xy); col *= clamp(uMasque.z - d + 0.5, 0.0, 1.0); }
  o = vec4(col, 1.0);
}`;

  /* ───────────── matrices et caméra ───────────── */
  function perspective(fy, asp, n, f, ox, oy) {
    const t = 1 / Math.tan(fy / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f);
    m[8] = -ox; m[9] = -oy;
    return m;
  }
  function vueDepuis(eye, F, R, U) {
    const m = new Float32Array(16);
    m[0] = R[0]; m[4] = R[1]; m[8] = R[2];
    m[1] = U[0]; m[5] = U[1]; m[9] = U[2];
    m[2] = -F[0]; m[6] = -F[1]; m[10] = -F[2];
    m[12] = -dot(R, eye); m[13] = -dot(U, eye); m[14] = dot(F, eye); m[15] = 1;
    return m;
  }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
    return o;
  }
  function base(yaw, pitch) {
    const F = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
    const R = [Math.cos(yaw), 0, -Math.sin(yaw)];
    return { F, R, U: cr(R, F) };
  }
  function viser(pos, cible) {
    const d = nz([cible[0] - pos[0], cible[1] - pos[1], cible[2] - pos[2]]);
    return { yaw: Math.atan2(-d[0], -d[2]), pitch: Math.asin(Math.max(-1, Math.min(1, d[1]))) };
  }
  const CENTRE_ROSE = [0, SC.HC, SC.ZG];
  /* les quatre regards : position, point visé, champ vertical (portrait, paysage) */
  const REGARDS = {
    oeil: { nom: 'Contre le verre', pos: [0, SC.HC, SC.ZG + 3.4], cible: CENTRE_ROSE, champ: [92, 72] },
    centre: { nom: 'Centre de la nef', pos: [2.4, 1.65, 30.5], cible: [-1.6, 7.6, 2.0], champ: [80, 56] },
    sol: { nom: 'Au ras du sol', pos: [-1.2, 0.36, 28.0], cible: [-6.2, 1.5, 20.6], champ: [74, 54] },
    dalle: { nom: 'La dalle de midi', cache: true, pos: [-3.0, 1.7, 18.1], cible: [-4.75, 0.17, 15.2], champ: [70, 50] },
    arrivee: { nom: 'Arrivée', cache: true, pos: [-1.6, 1.15, 22.6], cible: [0.2, 1.97, -0.9], posL: [-1.4, 0.75, 27.5], cibleL: [0.4, 7.6, -0.9], champ: [82, 48] },
    voute: { nom: 'Sous la voûte', pos: [0, 1.65, 20.6], cible: [0, 30, 15.5], champ: [96, 80] }
  };
  const cam = { pos: REGARDS.centre.pos.slice(), yaw: 0, pitch: 0, champ: 60 * DEG, regard: 'centre', trajet: null };
  Object.assign(cam, viser(cam.pos, REGARDS.centre.cible));
  const champDe = (r) => (KC.vue.portrait ? r.champ[0] : r.champ[1]) * DEG;
  const posDe = (r) => (!KC.vue.portrait && r.posL ? r.posL : r.pos), cibleDe = (r) => (!KC.vue.portrait && r.cibleL ? r.cibleL : r.cible);

  /* ───────────── état GL ───────────── */
  let gl = null, OG = null;
  let progNef = null, progRose = null, progTon = null, vao = null, vaoVide = null, geo = null;
  let hdr = null, cleHdr = '';
  let texPierre = null, texDallage = null, texVerre = null, texGris = null, imagesDemandees = false;
  function texBlanc() {
    if (!texGris) { texGris = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texGris); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255])); }
    return texGris;
  }
  let temps = 0, dernierRecul = 0, etapes = {};
  let enCours = false;

  function init(g) {
    gl = g; OG = KC.vitrail.gl;
    progNef = progRose = progTon = progRai = null; vao = null; hdr = null; cleHdr = ''; texPierre = texDallage = texVerre = texGris = null; imagesDemandees = false;
    vaoVide = gl.createVertexArray();
    if (KC.lumiere && KC.lumiere.init && !KC.lumiere._parNef) { /* le noyau appelle lui-même lumiere.init */ }
  }

  function preparer() {
    if (!progNef) {
      progNef = OG.programme(gl, VS_NEF, fsNef(), 'nef');
      progRose = OG.programme(gl, VS_ROSE, fsRose(), 'nef-rose');
      progTon = OG.programme(gl, OG.VS_PLEIN, FS_TON, 'nef-ton');
    }
    if (!vao) {
      if (!geo) geo = construire();
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, geo.v, gl.STATIC_DRAW);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
      const S = 36;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, S, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, S, 32);
      gl.bindVertexArray(null);
    }
    if (!imagesDemandees) {
      imagesDemandees = true;
      KC.image('kc-pierre-calcaire').then((i) => { if (i && gl) texPierre = OG.texImage(gl, i, { srgb: true }); });
      KC.image('kc-dallage').then((i) => { if (i && gl) texDallage = OG.texImage(gl, i, { srgb: true }); });
      KC.image('kc-verre-coule').then((i) => { if (i && gl) texVerre = OG.texImage(gl, i, {}); });
    }
    // cible HDR multiéchantillonnée (antialiasing des arêtes), résolue dans une texture
    const caps = OG.capacites(gl);
    const ech = KC.niveau === 'eco' ? 0.75 : 1;
    const w = Math.max(1, Math.round(KC.vue.w * ech)), h = Math.max(1, Math.round(KC.vue.h * ech));
    const nb = KC.niveau === 'beau' ? Math.min(4, caps.maxEch || 0) : 0;   // ailleurs : bords adoucis dans la tonalité
    const cle = w + 'x' + h + '/' + nb;
    if (cle !== cleHdr) {
      cleHdr = cle;
      if (hdr) { OG.liberer(gl, hdr.res); gl.deleteFramebuffer(hdr.fbo); gl.deleteRenderbuffer(hdr.rc); gl.deleteRenderbuffer(hdr.rd); }
      const res = OG.cible(gl, w, h, { format: 'rgba16f' });
      const fmt = res.format === 'rgba16f' ? gl.RGBA16F : gl.RGBA8;
      const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      const rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rc);
      if (nb > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, nb, fmt, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
      const rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rd);
      if (nb > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, nb, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      hdr = { fbo, rc, rd, res, w, h, ech };
    }
  }

  /* ───────────── le recul ───────────── */
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  function etapesRecul(r) {
    return {
      plombs: ss(0.02, 0.22, r),
      rose: ss(0.18, 0.46, r),
      ouvre: ss(0.16, 0.44, r),       // la lunette s'efface
      serre: ss(0.18, 0.46, r),       // la rosace rétrécit légèrement
      recul: ss(0.42, 1.0, r),        // la caméra recule
      kid: 1 - ss(0.44, 0.66, r),     // l'image du tube cède la place au verre éclairé
      ombre: ss(0.4, 0.72, r),        // le mur sort de l'ombre (lumière de la rose)
      amb: ss(0.5, 0.88, r),          // la nef s'éclaire
      soleil: ss(0.7, 0.97, r)        // le soleil sort du nuage
    };
  }

  /* caméra pendant le recul : de l'œil contre le verre (la rose couvre exactement le cercle de la lunette) au centre de la nef */
  function cameraRecul(e) {
    const v = KC.vueTube(), W = hdr.w, H = hdr.h, k = hdr.ech;
    const Rpx = v.R * k * lerp(1, 0.9, e.serre), cx = v.cx * k, cy = v.cy * k;
    const F0 = (KC.vue.portrait ? 110 : 96) * DEG;
    const f0 = (H / 2) / Math.tan(F0 / 2);
    let d0 = (SC.RR * f0) / Rpx;
    d0 = Math.max(2.0, Math.min(26, d0));
    const fin = REGARDS.arrivee;
    const t = e.recul, ty = Math.pow(t, 1.5);
    const fp = posDe(fin), fc = cibleDe(fin);
    const pos = [lerp(0, fp[0], t), lerp(SC.HC, fp[1], ty), lerp(SC.ZG + d0, fp[2], t)];
    // champ : interpolé sur la focale (tan), point principal ramené au centre
    const fFin = (H / 2) / Math.tan(champDe(fin) / 2);
    const fDep = (Rpx * d0) / SC.RR;                       // focale (px) qui met la rose exactement dans la lunette
    const fActuel = Math.exp(lerp(Math.log(fDep), Math.log(fFin), t));
    const champ = 2 * Math.atan((H / 2) / fActuel);
    const ox = lerp((2 * (cx - W / 2)) / W, 0, t), oy = lerp((2 * (cy - H / 2)) / H, 0, t);
    const tc = ss(0.25, 1, t);
    const cib = [lerp(CENTRE_ROSE[0], fc[0], tc), lerp(CENTRE_ROSE[1], fc[1], tc), lerp(CENTRE_ROSE[2], fc[2], tc)];
    const vise = viser(pos, cib);
    return { pos, yaw: vise.yaw, pitch: vise.pitch, champ, ox, oy, masque: v.rd ? v.rd * k / Math.max(1e-3, 1 - e.ouvre) : 0, cx, cy };
  }

  /* ───────────── dessin ───────────── */
  /* ───────────── calques : un autre module peut prendre la main sur la nef (D : lanterne, nuit) ─────────────
     KC.nef.calque(nom, { actif() → bool, dessiner(dt), geste(g) → bool, boutons() → [...], cadran: bool })
     Le dernier calque actif inscrit gagne ; ses fonctions absentes retombent sur celles de la nef. Renvoie une fonction
     qui le retire ; réinscrire le même nom remplace. cadran:true garde le cadran des heures visible (masqué sinon). */
  const calques = [];
  function calque(nom, c) {
    const i = calques.findIndex((x) => x.nom === nom);
    if (i >= 0) calques.splice(i, 1);
    const e = Object.assign({ nom }, c);
    calques.push(e);
    return () => { const k = calques.indexOf(e); if (k >= 0) calques.splice(k, 1); };
  }
  function calqueActif() {
    for (let i = calques.length - 1; i >= 0; i--) { const c = calques[i]; try { if (!c.actif || c.actif()) return c; } catch (e) { /* calque fautif : ignoré */ } }
    return null;
  }

  function dessiner(dt) {
    const c = calqueActif();
    if (c && c.dessiner) {
      if (cad && !c.cadran) cad.el.style.display = 'none';
      else if (c.cadran) majCadran();
      return c.dessiner(dt);
    }
    return dessinerNef(dt);
  }
  function dessinerNef(dt) {
    const e0 = KC.etat, r = e0.recul;
    temps += dt;
    if (r <= 1e-4 && e0.espace !== 'lanterne') {
      dernierRecul = 0; etapes = {}; if (cad) cad.el.style.display = 'none';
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, KC.vue.w, KC.vue.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      KC.miroirs.dessiner(null, KC.vueTube());
      return;
    }
    preparer();
    // gel : au départ du recul, ou quand la composition change (nef vivante, pièce modifiée)
    if (!enCours || dernierRecul === 0 || (KC.pieces && KC.vitrail.fige && KC.vitrail.fige.version !== KC.pieces.version)) KC.vitrail.figer(false);
    enCours = true;
    const e = etapesRecul(r);
    signaler(r);
    dernierRecul = r;
    KC.vitrail.anim.plombs = e.plombs; KC.vitrail.anim.rose = e.rose;
    KC.vitrail.lumiere();
    const L = KC.lumiere;
    L.pas(dt);
    L.etat.entree = e.soleil;
    rendezvous();
    majCadran();
    // la carte d'ombre (seulement les opaques)
    L.ombres([-12.5, -1, -2, 12.5, 27, SC.L + 1], 'nef1', (p) => {
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, geo.nOpaque, gl.UNSIGNED_INT, 0);
      void p;
    });

    // caméra
    let C;
    if (r < 0.9999) {
      C = cameraRecul(e);
      // à l'arrivée, la caméra libre reprend exactement là où le recul la pose
      const R = REGARDS.arrivee, v = viser(posDe(R), cibleDe(R));
      cam.pos = posDe(R).slice(); cam.yaw = v.yaw; cam.pitch = v.pitch; cam.champ = champDe(R); cam.regard = 'arrivee'; cam.trajet = null;
      cam.respire = 3.5;          // on reste un moment au plus près, puis la vue s'élargit d'elle-même
    } else {
      if (cam.respire > 0) { cam.respire -= dt; if (cam.respire <= 0) allerA('centre', 12); }
      avancerTrajet(dt);
      C = { pos: cam.pos, yaw: cam.yaw, pitch: cam.pitch, champ: cam.champ, ox: 0, oy: 0, masque: 0 };
      if (cam.trajet === null && !cam.libre) { /* immobile */ }
    }
    cam.dernier = C;
    const B = base(C.yaw, C.pitch);
    const P = perspective(C.champ, hdr.w / hdr.h, 0.25, 120, C.ox, C.oy);
    const Vm = vueDepuis(C.pos, B.F, B.R, B.U);
    const VP = mul(P, Vm);
    cam.VP = VP; cam.B = B; cam.P = C;

    // passe principale
    gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.fbo);
    gl.viewport(0, 0, hdr.w, hdr.h);
    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const amb = Math.max(e.amb, 0) * 1.0;
    const tex = KC.vitrail.textures();
    // nef
    gl.useProgram(progNef);
    gl.uniformMatrix4fv(progNef.u('uVP'), false, VP);
    gl.uniform3f(progNef.u('uCam'), C.pos[0], C.pos[1], C.pos[2]);
    gl.uniform1f(progNef.u('uAmb'), amb);
    gl.uniform1f(progNef.u('uRoseL'), 0.75 * e.ombre * (0.35 + 0.65 * (0.4 + 0.6 * e.soleil)));
    const moy = KC.vitrail.moyenne;
    gl.uniform3f(progNef.u('uRoseMoy'), moy[0], moy[1], moy[2]);
    const pas = KC.niveau === 'eco' ? 0 : KC.niveau === 'beau' ? 14 : 9;
    gl.uniform1f(progNef.u('uRaisPas'), pas);
    gl.uniform1f(progNef.u('uRaisD'), 0.0045 * L.etat.poussiere);
    gl.uniform1f(progNef.u('uTemps'), temps);
    const pil = new Float32Array(36);
    PILIERS.forEach((p, i) => { pil[3 * i] = p[0]; pil[3 * i + 1] = p[1]; });
    gl.uniform3fv(progNef.u('uPiliers[0]'), pil);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texPierre); gl.uniform1i(progNef.u('uPierre'), 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texDallage); gl.uniform1i(progNef.u('uDallage'), 3);
    gl.uniform1f(progNef.u('uTexOk'), texPierre && texDallage ? 1 : 0);
    const mq = marque();
    gl.uniform4f(progNef.u('uMarque'), mq.x, mq.y, mq.z, 1);
    gl.uniform3f(progNef.u('uMarqueK'), mq.k[0], mq.k[1], mq.k[2]);
    gl.uniform1f(progNef.u('uMarqueT'), Math.max(0.3, KC.vitrail.reglages.poire));
    L.poser(progNef, 0, 1, SC.ROSE);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, geo.nTotal, gl.UNSIGNED_INT, 0);
    // rose
    gl.useProgram(progRose);
    gl.uniformMatrix4fv(progRose.u('uVP'), false, VP);
    gl.uniform4f(progRose.u('uRoseG'), 0, SC.HC, SC.ZG, SC.RR);
    gl.uniform3f(progRose.u('uCam'), C.pos[0], C.pos[1], C.pos[2]);
    const fige = KC.vitrail.fige, reg = KC.vitrail.reglages;
    gl.uniform1f(progRose.u('uEchRose'), fige ? fige.echRose : 0.04);
    gl.uniform1f(progRose.u('uPlombL'), reg.plomb * e.plombs);
    gl.uniform1f(progRose.u('uKid'), e.kid);
    gl.uniform1f(progRose.u('uIdent'), 0);
    gl.uniform1f(progRose.u('uMartele'), reg.martele); gl.uniform1f(progRose.u('uTransp'), reg.transparence); gl.uniform1f(progRose.u('uBulles'), reg.bulles);
    gl.uniform1f(progRose.u('uAmb'), amb);
    gl.uniform1f(progRose.u('uVide'), reg.vide);
    KC.vitrail.poserRemplage(progRose);
    L.poser(progRose, 0, 1, SC.ROSE);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.couleur); gl.uniform1i(progRose.u('uCouleur'), 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.plomb); gl.uniform1i(progRose.u('uPlomb'), 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, texVerre || texBlanc()); gl.uniform1i(progRose.u('uVerre'), 4);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, texPierre || texBlanc()); gl.uniform1i(progRose.u('uPierre'), 5);
    gl.bindVertexArray(vaoVide);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    dessinerRai(dt, VP, C);
    gl.disable(gl.DEPTH_TEST);

    // résolution puis tonalité vers l'écran
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, hdr.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hdr.res.fbo);
    gl.blitFramebuffer(0, 0, hdr.w, hdr.h, 0, 0, hdr.w, hdr.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, KC.vue.w, KC.vue.h);
    gl.useProgram(progTon);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, hdr.res.tex); gl.uniform1i(progTon.u('uHdr'), 0);
    gl.uniform1f(progTon.u('uExpo'), 1.0);
    gl.uniform1f(progTon.u('uLisse'), KC.niveau === 'beau' && OG.capacites(gl).maxEch > 1 ? 0 : 1);
    const k = 1 / hdr.ech;
    gl.uniform4f(progTon.u('uMasque'), (C.cx || 0) * k, (C.cy || 0) * k, (C.masque || 0) * k, 0);
    gl.bindVertexArray(vaoVide);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    OG.rendre(gl);
  }

  function signaler(r) {
    const seuils = [['plombs', 0.04], ['rose', 0.22], ['nef', 0.5], ['soleil', 0.78]];
    for (const [nom, s] of seuils) if (dernierRecul < s && r >= s && !etapes[nom]) { etapes[nom] = true; KC.bus.emettre('vitrail', { etape: nom }); }
    if (r < 0.02) etapes = {};
  }

  /* ───────────── regards et gestes ───────────── */
  function allerA(id, duree) {
    const R = REGARDS[id]; if (!R) return;
    if (!duree) cam.respire = 0;
    const v = viser(posDe(R), cibleDe(R));
    cam.trajet = { de: { pos: cam.pos.slice(), yaw: cam.yaw, pitch: cam.pitch, champ: cam.champ }, a: { pos: posDe(R).slice(), yaw: v.yaw, pitch: v.pitch, champ: champDe(R) }, t: 0, duree: duree || 2.6 };
    cam.regard = id;
  }
  function avancerTrajet(dt) {
    const T = cam.trajet; if (!T) return;
    T.t = Math.min(1, T.t + dt / T.duree);
    const s = T.t * T.t * (3 - 2 * T.t);
    for (let i = 0; i < 3; i++) cam.pos[i] = lerp(T.de.pos[i], T.a.pos[i], s);
    let dy = T.a.yaw - T.de.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    cam.yaw = T.de.yaw + dy * s; cam.pitch = lerp(T.de.pitch, T.a.pitch, s); cam.champ = lerp(T.de.champ, T.a.champ, s);
    if (T.t >= 1) cam.trajet = null;
  }
  function borner() {
    cam.pos[0] = Math.max(-SC.XA + 0.6, Math.min(SC.XA - 0.6, cam.pos[0]));
    cam.pos[1] = Math.max(0.25, Math.min(SC.YC - 1.5, cam.pos[1]));
    cam.pos[2] = Math.max(SC.ZG + 1.2, Math.min(SC.L - 0.8, cam.pos[2]));
    cam.pitch = Math.max(-80 * DEG, Math.min(85 * DEG, cam.pitch));
  }
  /* rayon depuis un point du canevas (px, origine en bas à gauche) */
  function rayon(x, y) {
    const C = cam.P, B = cam.B; if (!C) return null;
    const W = KC.vue.w, H = KC.vue.h;
    const nx = (2 * x) / W - 1 - C.ox, ny = (2 * y) / H - 1 - C.oy;
    const t = Math.tan(C.champ / 2), a = W / H;
    const d = nz([B.F[0] + B.R[0] * nx * t * a + B.U[0] * ny * t, B.F[1] + B.R[1] * nx * t * a + B.U[1] * ny * t, B.F[2] + B.R[2] * nx * t * a + B.U[2] * ny * t]);
    return { o: C.pos.slice(), d };
  }
  /* toucher une tache : le point du sol touché → le point de la rose → la pièce d'origine */
  function enquete(x, y) {
    const R = rayon(x, y); if (!R || R.d[1] >= -1e-3) return null;
    let t = (0 - R.o[1]) / R.d[1], P = [R.o[0] + R.d[0] * t, 0, R.o[2] + R.d[2] * t];
    if (solY(P[0], P[2]) > 0) { t = (SC.MARCHE_H - R.o[1]) / R.d[1]; P = [R.o[0] + R.d[0] * t, SC.MARCHE_H, R.o[2] + R.d[2] * t]; }
    const w = KC.lumiere.versRose(P, SC.ROSE);
    const ob = obstacle(P);
    if (!w || (ob && ob.nom === 'pilier' && ob.Q[1] < SC.YA)) {
      // à l'ombre : le rayon montre l'obstacle
      if (ob) rai = { A: P, B: ob.Q, coul: [0.5, 0.42, 0.32], t: 0, duree: 5 };
      return { sol: P, rose: null, obstacle: ob && ob.nom };
    }
    const q = KC.vitrail.pieceEn(w.u, w.v);
    const pc = q && q.piece && q.piece.couleur ? q.piece.couleur : [0.8, 0.8, 0.8];
    const m = Math.max(pc[0], pc[1], pc[2], 0.05);
    rai = { A: P, B: w.W, coul: [pc[0] / m * 1.4, pc[1] / m * 1.4, pc[2] / m * 1.4], t: 0, duree: 7 };
    if (q && q.piece) KC.bus.emettre('tache', { piece: q.piece, sol: P, rose: [w.u, w.v], cellule: q.cellule });
    return { sol: P, rose: [w.u, w.v], origine: q };
  }

  /* ───────────── la dalle de midi ───────────── */
  // La poire de laiton est posée là où la lumière d'un point précis de la rose (MIDI.uv) arrive à MIDI.heure.
  // Le rendez-vous est testé pour de vrai : à chaque image, toutes les images de la bulle du cobalt dans le vitrail
  // courant sont projetées par le soleil du moment ; la note ne sonne que si l'une d'elles coïncide (à 2 cm près).
  const MIDI = { uv: [0.25, -0.375], heure: 12.75, tol: 0.02 };
  let laMarque = null;
  function marque() {
    if (laMarque) return laMarque;
    const s = KC.lumiere.soleil(MIDI.heure).dir, W = [SC.RR * MIDI.uv[0], SC.HC + SC.RR * MIDI.uv[1], SC.ZG];
    let y = 0, t = (W[1] - y) / s[1], P = [W[0] - s[0] * t, y, W[2] - s[2] * t];
    if (solY(P[0], P[2]) > 0) { y = SC.MARCHE_H; t = (W[1] - y) / s[1]; P = [W[0] - s[0] * t, y, W[2] - s[2] * t]; }
    laMarque = { x: P[0], y, z: P[2], k: [SC.RR, s[0] / s[1], s[2] / s[1]] };
    return laMarque;
  }
  const rdv = { d: Infinity, sonne: false, poire: null };
  function rendezvous() {
    const f = KC.vitrail.fige, L = KC.lumiere.etat, s = L.sol, M = marque();
    rdv.d = Infinity;
    if (!f || !f.poires || !f.poires.length || L.E <= 0 || s[1] <= 0.02 || s[2] >= -0.01 || L.entree < 0.9 || KC.etat.recul < 0.999) { if (rdv.d > MIDI.tol * 3) rdv.sonne = false; return; }
    for (const [u, v] of f.poires) {
      const Wx = SC.RR * u, Wy = SC.HC + SC.RR * v, t = (Wy - M.y) / s[1];
      const d = Math.hypot(Wx - s[0] * t - M.x, SC.ZG - s[2] * t - M.z);
      if (d < rdv.d) { rdv.d = d; rdv.poire = [u, v]; }
    }
    if (rdv.d < MIDI.tol && !rdv.sonne) {
      rdv.sonne = true;
      if (KC.son && KC.son.pret && KC.son.cristal) KC.son.cristal(1, -0.3);
      KC.bus.emettre('rendezvous', { heure: KC.etat.heure, ecart: rdv.d });
    } else if (rdv.d > MIDI.tol * 3) rdv.sonne = false;
  }
  /* composition dédiée : place l'éclat cobalt pour que sa bulle passe par MIDI.uv, et l'heure un peu avant */
  function compositionMidi() {
    if (KC.etat.charge !== 'eclats') KC.regler({ charge: 'eclats' });
    const b = KC.vitrail.bulleCellule(); if (!b) return false;
    const q = KC.vitrail.uvVersCellule(MIDI.uv[0], MIDI.uv[1], KC.etat.angle);
    b.piece.x += q[0] - b.x; b.piece.y += q[1] - b.y;
    KC.pieces.version++;
    KC.lumiere.etat.journee = false;
    KC.regler({ heure: MIDI.heure - 0.3 });
    allerA('dalle');
    return true;
  }

  /* ───────────── le rayon de l'enquête ───────────── */
  let rai = null, progRai = null;
  const VS_RAI = `#version 300 es
uniform mat4 uVP; uniform vec3 uA, uB, uCam; uniform float uL;
out vec2 vQ;
void main(){
  float s = (gl_VertexID & 1) == 1 ? 1.0 : 0.0, c = (gl_VertexID & 2) == 2 ? 1.0 : -1.0;
  vec3 P = mix(uA, uB, s), D = normalize(uB - uA);
  vec3 cote = normalize(cross(D, uCam - P));
  float w = uL * length(uCam - P);
  vQ = vec2(s, c);
  gl_Position = uVP * vec4(P + cote * w * c, 1.0);
}`;
  const FS_RAI = `#version 300 es
precision highp float;
in vec2 vQ; out vec4 o;
uniform vec3 uCoul; uniform float uT, uI;
void main(){
  float coeur = exp(-vQ.y * vQ.y * 9.0);
  float onde = 0.55 + 0.45 * smoothstep(0.14, 0.0, abs(fract(vQ.x - uT * 0.45) - 0.5) - 0.36);
  o = vec4(uCoul * coeur * onde * uI, 0.0);
}`;
  function obstacle(P) {
    // le rayon vers le soleil : un pilier l'arrête-t-il ? sinon le mur (hors de la rose)
    const s = KC.lumiere.etat.sol;
    let best = null;
    const h = Math.hypot(s[0], s[2]) || 1e-6, dx = s[0] / h, dz = s[2] / h;
    for (const [cx, cz] of PILIERS) {
      const ox = P[0] - cx, oz = P[2] - cz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - 0.95 * 0.95, D = b * b - c;
      if (D < 0) continue;
      const th = -b - Math.sqrt(D); if (th <= 0.02) continue;
      const t = th / h, y = P[1] + s[1] * t;
      if (y < SC.YA && (!best || t < best.t)) best = { t, nom: 'pilier' };
    }
    if (!best && s[2] < 0) best = { t: (0 - P[2]) / s[2], nom: 'mur' };
    if (!best) return null;
    return { Q: [P[0] + s[0] * best.t, P[1] + s[1] * best.t, P[2] + s[2] * best.t], nom: best.nom };
  }
  function dessinerRai(dt, VP, C) {
    if (!rai) return;
    rai.t += dt;
    const I = Math.min(1, rai.t / 0.6) * Math.min(1, Math.max(0, (rai.duree - rai.t) / 1.5));
    if (rai.t > rai.duree) { rai = null; return; }
    if (!progRai) progRai = OG.programme(gl, VS_RAI, FS_RAI, 'nef-rai');
    gl.useProgram(progRai);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.uniformMatrix4fv(progRai.u('uVP'), false, VP);
    gl.uniform3fv(progRai.u('uA'), rai.A); gl.uniform3fv(progRai.u('uB'), rai.B); gl.uniform3fv(progRai.u('uCam'), C.pos);
    gl.uniform1f(progRai.u('uL'), 0.0034);
    gl.uniform3fv(progRai.u('uCoul'), rai.coul); gl.uniform1f(progRai.u('uT'), rai.t); gl.uniform1f(progRai.u('uI'), I);
    gl.bindVertexArray(vaoVide);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /* ───────────── l'heure au doigt : un cadran en bas de l'écran ───────────── */
  let cad = null;
  function cadran() {
    if (cad) return cad;
    const couche = document.getElementById('kc-couche'); if (!couche) return null;
    const st = document.createElement('style');
    st.textContent = `.kc-cadran{position:absolute;left:50%;bottom:calc(78px + var(--kc-bas,0px));transform:translateX(-50%);width:min(560px,calc(100% - 24px));height:44px;display:none;align-items:center;gap:8px;pointer-events:none}
.kc-cadran button{pointer-events:auto;width:40px;height:40px;border-radius:20px;border:1px solid #d8ac5c55;background:rgba(18,11,8,.62);color:#f3e9d4;font-size:15px}
.kc-cadran button.actif{color:#ffd98a;border-color:#ffd98a}
.kc-cadran-bande{position:relative;flex:1;height:40px;border-radius:20px;background:linear-gradient(90deg,#1a1020cc,#4a2c14cc 30%,#7a5520cc 50%,#4a2c14cc 70%,#1a1020cc);border:1px solid #d8ac5c40;pointer-events:auto;touch-action:none;overflow:hidden}
.kc-cadran-bande i{position:absolute;top:28px;width:1px;height:8px;background:#d8ac5c88}
.kc-cadran-soleil{position:absolute;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:radial-gradient(#fff6d0,#ffc24a 55%,#ffc24a00 72%);box-shadow:0 0 14px #ffcf6a}
.kc-cadran-heure{min-width:84px;font:600 13px/1 system-ui,sans-serif;color:#f3e9d4;text-align:center;text-shadow:0 1px 3px #000}
.kc-cadran.rdv .kc-cadran-heure{color:#9fd0ff}`;
    document.head.appendChild(st);
    const el = document.createElement('div');
    el.className = 'kc-chrome kc-cadran';
    el.innerHTML = '<button class="kc-cadran-jour" aria-label="La journée passe seule">▶</button><div class="kc-cadran-bande" aria-label="Heure du soleil : glisser ; lentement pour le dernier millimètre"><div class="kc-cadran-soleil"></div></div><span class="kc-cadran-heure"></span>';
    couche.appendChild(el);
    const bande = el.querySelector('.kc-cadran-bande');
    for (let h = 7; h <= 19; h++) { const i = document.createElement('i'); i.style.left = ((h - H0) / (H1 - H0) * 100) + '%'; bande.appendChild(i); }
    let tient = null;
    bande.addEventListener('pointerdown', (ev) => { tient = { x: ev.clientX, t: ev.timeStamp }; bande.setPointerCapture(ev.pointerId); KC.lumiere.etat.journee = false; ev.preventDefault(); });
    bande.addEventListener('pointermove', (ev) => {
      if (!tient) return;
      const dx = ev.clientX - tient.x, dtm = Math.max(1, ev.timeStamp - tient.t), v = Math.abs(dx) / dtm;
      // lent : une seconde d'heure par pixel ou presque (le dernier millimètre) ; vif : l'arc entier d'un geste
      const gain = 0.00035 + 0.012 * Math.min(1, (v / 1.2) * (v / 1.2));
      tient.x = ev.clientX; tient.t = ev.timeStamp; tient.fin = v < 0.15;
      KC.regler({ heure: Math.max(H0, Math.min(H1, KC.etat.heure + dx * gain)) });
    });
    const lacher = () => { tient = null; };
    bande.addEventListener('pointerup', lacher); bande.addEventListener('pointercancel', lacher);
    el.querySelector('.kc-cadran-jour').addEventListener('click', () => { KC.lumiere.etat.journee = !KC.lumiere.etat.journee; });
    cad = { el, soleil: el.querySelector('.kc-cadran-soleil'), heure: el.querySelector('.kc-cadran-heure'), jour: el.querySelector('.kc-cadran-jour'), fin: () => tient && tient.fin };
    return cad;
  }
  const H0 = 6.5, H1 = 19.5;
  KC.bus.on('etat', (e) => {
    if (!cad || !e.cles.some((c) => c === 'espace' || c === 'ouvert' || c === 'recul')) return;
    const E = KC.etat;
    if (E.recul < 0.95 || E.espace === 'neon' || E.espace === 'bain' || E.ouvert) cad.el.style.display = 'none';
  });
  function majCadran() {
    const c = cadran(); if (!c) return;
    const ca = calqueActif();
    const vis = KC.etat.recul > 0.95 && KC.etat.espace !== 'neon' && KC.etat.espace !== 'bain' && !KC.etat.ouvert && (ca ? !!ca.cadran : !(KC.nuit && KC.nuit.actif));
    c.el.style.display = vis ? 'flex' : 'none';
    if (!vis) return;
    const h = KC.etat.heure;
    c.soleil.style.left = ((h - H0) / (H1 - H0) * 100) + '%';
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60), ss = Math.floor(((h - hh) * 60 - mm) * 60);
    c.heure.textContent = hh + ' h ' + String(mm).padStart(2, '0') + (c.fin() ? ' min ' + String(ss).padStart(2, '0') + ' s' : '');
    c.jour.classList.toggle('actif', !!KC.lumiere.etat.journee);
    c.jour.textContent = KC.lumiere.etat.journee ? '❚❚' : '▶';
    c.el.classList.toggle('rdv', rdv.d < MIDI.tol * 4);
  }

  let glisse = null, dernierTap = null;
  function geste(g) {
    const ca = calqueActif();
    if (ca && ca.geste) return ca.geste(g);
    if (KC.etat.recul < 0.999) return false;
    if (g.type === 'debut') { glisse = { x: g.x, y: g.y }; cam.trajet = null; cam.respire = 0; return true; }
    if (g.type === 'bouge' && glisse) {
      const k = cam.champ / KC.vue.h;
      cam.yaw += (g.dx || 0) * k; cam.pitch -= (g.dy || 0) * k;
      borner(); cam.regard = null; return true;
    }
    if (g.type === 'fin') { glisse = null; return true; }
    if (g.type === 'pincer') {
      const B = base(cam.yaw, cam.pitch), a = Math.log(g.echelle || 1) * 6;
      for (let i = 0; i < 3; i++) cam.pos[i] += B.F[i] * a;
      borner(); cam.regard = null; return true;
    }
    if (g.type === 'tap') {
      const now = performance.now();
      if (dernierTap && now - dernierTap.t < 8000 && Math.hypot(g.x - dernierTap.x, g.y - dernierTap.y) < 60 * KC.vue.dpr && dernierTap.res && dernierTap.res.origine && dernierTap.res.origine.piece) {
        // seconde pression : retour au tube, la pièce d'origine désignée
        const o = dernierTap.res.origine;
        KC.bus.emettre('retrouver', { piece: o.piece, cellule: o.cellule, image: o.image, rose: dernierTap.res.rose });
        dernierTap = null; rai = null;
        KC.recul.viser(0);
        return true;
      }
      const res = enquete(g.x, g.y);
      dernierTap = { x: g.x, y: g.y, t: now, res };
      return true;
    }
    return false;
  }

  KC.nef = {
    sources: () => [[VS_NEF, fsNef(), 'nef'], [VS_ROSE, fsRose(), 'nef-rose'], [KC.vitrail.gl.VS_PLEIN, FS_TON, 'nef-ton'], [VS_RAI, FS_RAI, 'nef-rai']],
    SC, REGARDS, init, dessiner, geste, calque, dessinerNef,
    get calqueActif() { return calqueActif(); },
    allerA, enquete, rayon,
    get camera() { return cam; },
    compositionMidi, marque, get rendezvous() { return rdv; }, MIDI,
    get rai() { return rai; },
    get geo() { return geo || (geo = construire()); },
    boutons() {
      const ca = calqueActif();
      if (ca && ca.boutons) return ca.boutons();
      const b = Object.keys(REGARDS).filter((id) => !REGARDS[id].cache).map((id) => ({ id, nom: REGARDS[id].nom, actif: cam.regard === id, faire: () => allerA(id) }));
      b.push({ id: 'midi', nom: 'Dalle de midi', actif: cam.regard === 'dalle', faire: compositionMidi });
      return b;
    },
    redim() { cleHdr = ''; }
  };
})();

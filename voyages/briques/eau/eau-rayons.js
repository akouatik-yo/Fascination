/*
 * L'Eau — rayons de houle (agent D). Global `EAU_RAYONS`. Script classique, sans dépendance, sans DOM (sauf `dessiner`).
 *
 * Montre où la houle se concentre : des lignes qui suivent la direction de propagation et se courbent vers l'eau
 * la moins profonde (réfraction, loi de Snell). Là où elles se resserrent, la vague grossit (Kr = √(b0/b)) ; la levée
 * sur le fond ajoute Ks = √(cg0/cg). Ce que ça ne fait pas : la diffraction ni la réflexion (le noyau, lui, les fait) ;
 * les rayons montrent l'optique géométrique de la houle, pas la vague elle-même.
 *
 * Méthode : intégration synchrone dans le temps (toutes les crêtes au même instant), donc l'écart entre deux rayons
 * voisins est bien l'écart le long de la crête :
 *     dp/dt = c·t ,   dt/dt = −(∇c − (∇c·t)·t)          (t : vecteur direction, c : vitesse de phase)
 * c vient de la relation de dispersion linéaire ω² = g·k·tanh(k·h) (Newton), pas de √(g·h) : au large, la houle longue
 * va à g·T/2π, pas à √(g·h). Référence : Dean et Dalrymple (1991), Water Wave Mechanics for Engineers and Scientists.
 *
 * Repère du FOND (CONTRAT § 0) : x le long du rivage, y de la terre vers le large ; direction `dir` en degrés,
 * 0 = droit vers la terre, positif = vers x croissant. La houle entre par le bord du large (y maximal).
 *
 *   const R = EAU_RAYONS.calculer(fond, { Tp: 17, dir: 10, Hs: 6 }, { n: 60, maree: 0 });
 *   R.rayons[i] = { x: Float32Array, y: Float32Array, A: Float32Array (H/H0), h: Float32Array, casse: index | -1 }
 *   R.maxA ; R.focales  (points où Kr dépasse 1,6) ; EAU_RAYONS.versLignes(R, surface) pour le rendu 3D ;
 *   EAU_RAYONS.dessiner(ctx, R, fond, { x0, y0, w, h }) pour une carte vue du dessus.
 */
(function (root) {
  'use strict';
  const G = 9.81, D2R = Math.PI / 180;

  // Relation de dispersion : k pour une période T et une profondeur h.
  function nombreOnde(T, h) {
    const w = 2 * Math.PI / T, k0 = w * w / G;
    let k = k0 / Math.sqrt(Math.tanh(Math.max(k0 * h, 1e-6)));           // départ : Eckart
    for (let i = 0; i < 4; i++) {
      const th = Math.tanh(k * h), f = G * k * th - w * w;
      const df = G * th + G * k * h * (1 - th * th);
      k -= f / df;
    }
    return k;
  }
  function celerites(T, h) {                                             // { c: phase, cg: groupe, k }
    const k = nombreOnde(T, h), w = 2 * Math.PI / T, kh2 = 2 * k * h;
    const n = 0.5 * (1 + (kh2 > 40 ? 0 : kh2 / Math.sinh(kh2)));
    return { k, c: w / k, cg: n * w / k, n };
  }

  // Champ de c sur la grille du fond, lissé d'un passage (le fond a des arêtes que la réfraction n'a pas à suivre).
  function champC(fond, T, maree, lissage) {
    const { nx, ny, z } = fond, N = nx * ny, niveau = (fond.niveau || 0) + (maree || 0);
    let c = new Float32Array(N), h = new Float32Array(N);
    const HMIN = 0.15;
    // table c(h) : h de 0 à 400 m par 0,25 m (le calcul de k à chaque case coûterait trop)
    const PAS = 0.25, TAB = []; for (let i = 0; i <= 1700; i++) TAB.push(celerites(T, Math.max(i * PAS, 0.05)));
    const tab = (hh) => { const f = Math.min(hh / PAS, 1699), i = f | 0, t = f - i; return [TAB[i].c * (1 - t) + TAB[i + 1].c * t, TAB[i].cg * (1 - t) + TAB[i + 1].cg * t]; };
    const cg = new Float32Array(N);
    for (let m = 0; m < N; m++) {
      const hh = niveau - z[m]; h[m] = hh;
      if (hh <= HMIN) { c[m] = 0; cg[m] = 0; continue; }
      const q = hh > 420 ? [TAB[1700].c, TAB[1700].cg] : tab(hh);
      c[m] = q[0]; cg[m] = q[1];
    }
    for (let p = 0; p < (lissage == null ? 1 : lissage); p++) {            // flou 3×3, la terre (c = 0) reste à 0
      const o = new Float32Array(N);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const m = j * nx + i; if (c[m] === 0) continue;
        let s = 0, w = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
          const v = c[jj * nx + ii]; if (v === 0) continue;
          const ww = (di === 0 ? 2 : 1) * (dj === 0 ? 2 : 1); s += v * ww; w += ww;
        }
        o[m] = s / w;
      }
      c = o;
    }
    return { c, h, cg, nx, ny, dx: fond.dx, ox: fond.origine ? fond.origine.x : 0, oy: fond.origine ? fond.origine.y : 0 };
  }

  // Valeur et gradient de c en (x, y) : interpolation bilinéaire, gradient par différences des quatre voisines.
  function lireC(C, x, y, out) {
    const fx = (x - C.ox) / C.dx - 0.5, fy = (y - C.oy) / C.dx - 0.5;
    if (fx < 0 || fy < 0 || fx >= C.nx - 1 || fy >= C.ny - 1) return false;
    const i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, nx = C.nx;
    const a = C.c[j * nx + i], b = C.c[j * nx + i + 1], c = C.c[(j + 1) * nx + i], d = C.c[(j + 1) * nx + i + 1];
    if (a === 0 || b === 0 || c === 0 || d === 0) return false;           // la terre arrête le rayon
    out.c = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    out.gx = ((b - a) * (1 - ty) + (d - c) * ty) / C.dx;
    out.gy = ((c - a) * (1 - tx) + (d - b) * tx) / C.dx;
    const m = j * nx + i;
    out.h = (C.h[m] * (1 - tx) + C.h[m + 1] * tx) * (1 - ty) + (C.h[m + nx] * (1 - tx) + C.h[m + nx + 1] * tx) * ty;
    out.cg = (C.cg[m] * (1 - tx) + C.cg[m + 1] * tx) * (1 - ty) + (C.cg[m + nx] * (1 - tx) + C.cg[m + nx + 1] * tx) * ty;
    return true;
  }

  /**
   * Calcule les rayons. houle : { Tp, dir, Hs? } ; opts : { n (nombre de rayons, 60), maree (m), seuilCasse (0,78), lissage (1) }.
   * Chaque rayon part du bord du large, à égale distance, dans la direction `dir` (même direction pour tous : houle
   * monochromatique, étalement nul).
   */
  function calculer(fond, houle, opts) {
    opts = opts || {};
    const n = opts.n || 60, T = houle.Tp, Hs = houle.Hs || 1, seuil = opts.seuilCasse || 0.78;
    const C = champC(fond, T, opts.maree, opts.lissage);
    const W = fond.nx * fond.dx, Hy = fond.ny * fond.dx;
    const phi0 = (houle.dir || 0) * D2R;
    const tx0 = Math.sin(phi0), ty0 = -Math.cos(phi0);                     // vers la terre : y décroît
    // départs : un peu en retrait du bord du large, sur toute la largeur (les rayons obliques sortent par les côtés)
    const yStart = C.oy + Hy - 1.5 * fond.dx;
    const R = [], etat = [];
    const q = { c: 0, gx: 0, gy: 0, h: 0, cg: 0 };
    let cmax = 1;
    for (let i = 0; i < n; i++) {
      const x = C.ox + W * (i + 0.5) / n;
      if (!lireC(C, x, yStart, q)) continue;
      cmax = Math.max(cmax, q.c);
      R.push({ x: [x], y: [yStart], A: [1], h: [q.h], casse: -1, vie: true });
      etat.push({ x, y: yStart, tx: tx0, ty: ty0, c0: q.c, cg0: q.cg, A: 1, k: i });
    }
    // état de chaque rayon : voisin gauche / droit, écart initial perpendiculaire à la direction
    const b0 = W / n * Math.abs(Math.cos(phi0));
    const nR = R.length;
    const PAS_SORTIE = Math.max(fond.dx, 1) * 1.5;
    let dtMax = 0.5 * fond.dx / cmax, t = 0, maxA = 1, focales = [];
    let dernier = etat.map(e => [e.x, e.y]);
    for (let pas = 0; pas < 40000; pas++) {
      let actifs = 0, cm = 0;
      for (let i = 0; i < nR; i++) if (R[i].vie) { actifs++; if (etat[i].cc > cm) cm = etat[i].cc; }
      if (!actifs) break;
      // pas de temps : au plus une demi-case pour le rayon le plus rapide
      let dt = dtMax;
      for (let i = 0; i < nR; i++) if (R[i].vie) { const e = etat[i]; if (lireC(C, e.x, e.y, q)) { e.cc = q.c; const d = 0.5 * fond.dx / q.c; if (d < dt) dt = d; } }
      // sans cela, la phase lente (près du bord) ferait des milliers de pas pour rien : on borne par le rayon le plus lent
      for (let i = 0; i < nR; i++) {
        if (!R[i].vie) continue;
        const e = etat[i];
        if (!lireC(C, e.x, e.y, q)) { R[i].vie = false; continue; }
        // point milieu (RK2)
        let tx = e.tx, ty = e.ty;
        const gdt = q.gx * tx + q.gy * ty;
        const dtx = -(q.gx - gdt * tx), dty = -(q.gy - gdt * ty);
        const mx = e.x + 0.5 * dt * q.c * tx, my = e.y + 0.5 * dt * q.c * ty;
        let txm = tx + 0.5 * dt * dtx, tym = ty + 0.5 * dt * dty;
        let nm = Math.hypot(txm, tym); txm /= nm; tym /= nm;
        const q2 = { c: 0, gx: 0, gy: 0, h: 0, cg: 0 };
        if (!lireC(C, mx, my, q2)) { R[i].vie = false; continue; }
        const gdt2 = q2.gx * txm + q2.gy * tym;
        const ex = e.x + dt * q2.c * txm, ey = e.y + dt * q2.c * tym;
        let ntx = tx - dt * (q2.gx - gdt2 * txm), nty = ty - dt * (q2.gy - gdt2 * tym);
        nm = Math.hypot(ntx, nty); ntx /= nm; nty /= nm;
        e.x = ex; e.y = ey; e.tx = ntx; e.ty = nty;
      }
      t += dt;
      // écarts entre voisins, amplitude, casse, sortie
      for (let i = 0; i < nR; i++) {
        if (!R[i].vie) continue;
        const e = etat[i];
        if (!lireC(C, e.x, e.y, q)) { R[i].vie = false; continue; }
        // voisin vivant à gauche et à droite (le plus proche en indice)
        let l = i - 1; while (l >= 0 && !R[l].vie) l--;
        let r = i + 1; while (r < nR && !R[r].vie) r++;
        let b = null;
        if (l >= 0 && r < nR) b = 0.5 * (ecart(etat[l], e) / Math.max(1, i - l) + ecart(e, etat[r]) / Math.max(1, r - i));
        else if (l >= 0) b = ecart(etat[l], e) / Math.max(1, i - l);
        else if (r < nR) b = ecart(e, etat[r]) / Math.max(1, r - i);
        const bb = b == null ? b0 : Math.max(b, 0.02 * b0);
        const Kr = Math.sqrt(b0 / bb), Ks = Math.sqrt(e.cg0 / Math.max(q.cg, 0.05));
        e.A = Math.min(Kr * Ks, 6);
        if (e.A > maxA) maxA = e.A;
        const Hloc = Hs * e.A;
        if (Hloc >= seuil * q.h && q.h < 60 && R[i].casse < 0) { R[i].casse = R[i].x.length; }
        const d = Math.hypot(e.x - dernier[i][0], e.y - dernier[i][1]);
        if (d >= PAS_SORTIE) {
          R[i].x.push(e.x); R[i].y.push(e.y); R[i].A.push(e.A); R[i].h.push(q.h);
          dernier[i] = [e.x, e.y];
          if (Kr > 1.6) focales.push([e.x, e.y, Kr]);
        }
        if (R[i].casse >= 0 && R[i].x.length > R[i].casse + 1) R[i].vie = false;
        if (q.h < 0.3) R[i].vie = false;
      }
    }
    const rayons = R.map(r => ({ x: Float32Array.from(r.x), y: Float32Array.from(r.y), A: Float32Array.from(r.A), h: Float32Array.from(r.h), casse: r.casse }));
    return { rayons, maxA, focales, T, dir: houle.dir || 0, temps: t };
  }

  // écart le long de la crête entre deux rayons voisins : composante perpendiculaire à la direction moyenne
  function ecart(a, b) {
    let tx = a.tx + b.tx, ty = a.ty + b.ty; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    const dx = b.x - a.x, dy = b.y - a.y;
    return Math.abs(dx * ty - dy * tx);
  }

  // Couleur d'un facteur d'amplitude : bleu pâle (1) → blanc → orange → rouge (≥ 2,5). RGB 0..255.
  function couleur(A) {
    const t = Math.min(1, Math.max(0, (A - 0.7) / 1.8));
    const r = 90 + 165 * t, g = 190 - 90 * Math.max(0, t - 0.4) + 40 * Math.min(t, 0.4) * 2.5 * (t < 0.4 ? 1 : 0), b = 235 - 200 * t;
    return [r | 0, Math.max(60, g) | 0, Math.max(30, b) | 0];
  }

  // Pour le rendu 3D (B) : bandes de lignes. `surface` : altitude d'affichage (m). Rend { positions: Float32Array (x, altitude, y),
  // couleurs: Float32Array (r, g, b, a ∈ 0..1), bandes: [[début, nombre], …] } ; une bande par rayon.
  function versLignes(R, surface) {
    let tot = 0; R.rayons.forEach(r => { tot += r.x.length; });
    const pos = new Float32Array(tot * 3), col = new Float32Array(tot * 4), bandes = [];
    let k = 0;
    R.rayons.forEach(r => {
      const d = k;
      for (let i = 0; i < r.x.length; i++, k++) {
        pos[k * 3] = r.x[i]; pos[k * 3 + 1] = surface == null ? 0.4 : surface; pos[k * 3 + 2] = r.y[i];
        const c = couleur(r.A[i]);
        col[k * 4] = c[0] / 255; col[k * 4 + 1] = c[1] / 255; col[k * 4 + 2] = c[2] / 255;
        col[k * 4 + 3] = 0.55 + 0.4 * Math.min(1, (r.A[i] - 1) * 0.8 + 0.2);
      }
      bandes.push([d, r.x.length]);
    });
    return { positions: pos, couleurs: col, bandes };
  }

  // Carte vue du dessus (Canvas 2D) : le fond en teintes de bleu, la terre en sable, les rayons colorés, un point où ça casse.
  // zone : { x, y, w, h } en pixels. Le large est en haut (comme vu depuis la plage).
  function dessiner(ctx, R, fond, zone) {
    const { nx, ny, dx, z } = fond, niveau = fond.niveau || 0;
    const W = nx * dx, H = ny * dx, s = Math.min(zone.w / W, zone.h / H);
    const ox = zone.x + (zone.w - W * s) / 2, oy = zone.y + (zone.h - H * s) / 2;
    const px = (x) => ox + x * s, py = (y) => oy + (H - y) * s;
    const pas = Math.max(1, Math.round(1.5 / (s * dx)));
    ctx.save(); ctx.beginPath(); ctx.rect(zone.x, zone.y, zone.w, zone.h); ctx.clip();
    for (let j = 0; j < ny; j += pas) for (let i = 0; i < nx; i += pas) {
      const h = niveau - z[j * nx + i];
      let col;
      if (h <= 0) col = h > -3 ? '#d9c79a' : '#8a8a72';
      else { const t = 1 - Math.exp(-h / 40); col = 'rgb(' + ((40 - 30 * t) | 0) + ',' + ((150 - 100 * t) | 0) + ',' + ((190 - 80 * t) | 0) + ')'; }
      ctx.fillStyle = col;
      ctx.fillRect(px(i * dx), py((j + pas) * dx), pas * dx * s + 1, pas * dx * s + 1);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    R.rayons.forEach(r => {
      for (let i = 1; i < r.x.length; i++) {
        const c = couleur(r.A[i]);
        ctx.strokeStyle = 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',0.9)';
        ctx.lineWidth = Math.max(1, Math.min(3, 1 + (r.A[i] - 1) * 1.2));
        ctx.beginPath(); ctx.moveTo(px(r.x[i - 1]), py(r.y[i - 1])); ctx.lineTo(px(r.x[i]), py(r.y[i])); ctx.stroke();
      }
      if (r.casse >= 0 && r.casse < r.x.length) {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(r.x[r.casse]), py(r.y[r.casse]), 2.2, 0, 6.283); ctx.fill();
      }
    });
    ctx.restore();
  }

  const API = { calculer, celerites, nombreOnde, versLignes, dessiner, couleur, champC };
  root.EAU_RAYONS = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);

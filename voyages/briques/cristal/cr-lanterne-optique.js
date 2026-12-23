/* Le Cristal · la lanterne : l'optique et les trois plaques d'essai.
   CR.lanterneOptique
     projecteur(cible, base, hauteurAxe)  : axe, lentille, ouverture du cône ;
     rayonFlou(distance, mise)            : tache de mise au point (en rayons d'image), lentille mince ;
     facettesQuartz(roulis, bascule)      : les images données par les faces d'un quartz interposé (OPTIQUE SIMPLIFIÉE) ;
     essai(id)                            : plaques d'essai au format commun (flocon, givre, quartz), calculées.
   Flocon : automate hexagonal de C. A. Reiter (Chaos, Solitons & Fractals 23, 2005), réécrit ici.
   Quartz : épaisseur traversée de polyèdres convexes. Givre : arborescence courbe (plaque de démonstration). */
(function (CR) {
  'use strict';
  const O = (CR.lanterneOptique = {});
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  /* ── la mise au point ──
     Lentille mince : quand l'objectif est réglé pour la distance « mise », un point situé à « d » s'étale en un disque
     proportionnel à l'ouverture × |d − mise| / mise. Le résultat est en unités « rayon de l'image ». */
  O.OUVERTURE = 0.36;
  O.rayonFlou = (d, mise) => borne((O.OUVERTURE * Math.abs(d - mise)) / Math.max(0.3, mise), 0, 0.2);

  /* ── le quartz interposé ──
     Sa pointe regarde le mur : la lumière sort par les six faces de la pyramide, chacune la dévie comme un petit prisme.
     Trois grandes faces (rhomboèdre r) et trois petites (z) alternent. La déviation réelle (≈ 35°) jetterait les images
     hors du mur : les écarts sont très réduits et la dispersion grossie. La géométrie (quelles faces, où) est respectée. */
  O.facettesQuartz = function (roulis, bascule) {
    const incl = (38.2 * Math.PI) / 180, tx = Math.sin(bascule), tz = Math.cos(bascule);
    const f = [];
    let somme = 0;
    for (let i = 0; i < 6; i++) {
      const phi = roulis + (i * Math.PI) / 3, grande = i % 2 === 0;
      const n = [Math.sin(incl) * Math.cos(phi), Math.sin(incl) * Math.sin(phi), Math.cos(incl)];
      /* aire vue par le faisceau : la face tournée vers lui en reçoit davantage */
      const vue = Math.max(0, n[0] * tx + n[2] * tz), w = (grande ? 1 : 0.16) * Math.pow(vue, 4);
      const ecart = (grande ? 0.66 : 0.9) * (1 + 0.5 * (vue - Math.cos(incl)));
      f.push({ x: -Math.cos(phi) * ecart, y: -Math.sin(phi) * ecart, w, grande, face: i });
      somme += w;
    }
    /* une part traverse par les faces parallèles du prisme : décalée seulement */
    const part = 0.12;
    f.forEach((a) => { a.w = (a.w / somme) * (1 - part); });
    f.push({ x: tx * 0.3, y: 0, w: part, grande: false, face: -1 });
    return f;
  };
  /* dispersion : déviation relative par couleur (indices du quartz ≈ 1,541 · 1,548 · 1,556), grossie quatre fois */
  O.DISPERSION = [1 - 4 * 0.0128, 1, 1 + 4 * 0.0142];

  /* ── flocon d'essai : Reiter sur une grille hexagonale ── */
  function reiter(R, meteo, graine) {
    const N = 2 * R + 3, n = N * N, c = R + 1;
    const s = new Float32Array(n), d = new Float32Array(n), rec = new Uint8Array(n), age = new Int32Array(n).fill(-1), dist = new Int16Array(n), bruit = new Float32Array(n);
    const rnd = CR.noyau.alea(graine), cellules = [];
    for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
      const x = q - c, z = r - c, dd = Math.max(Math.abs(x), Math.abs(z), Math.abs(x + z)), i = r * N + q;
      dist[i] = dd; if (dd <= R) cellules.push(i);
      s[i] = meteo(0)[0]; bruit[i] = 1 + (rnd() - 0.5) * 0.28;
    }
    cellules.sort((i, j) => dist[i] - dist[j]);
    const compte = new Int32Array(R + 2);
    for (let dd = 0, k = 0; dd <= R; dd++) { while (k < cellules.length && dist[cellules[k]] <= dd) k++; compte[dd] = k; }
    const idx = Int32Array.from(cellules), c0 = c * N + c;
    s[c0] = 1; age[c0] = 0;
    let maxd = 0, pas = 0;
    while (maxd < R - 4 && pas < 6000) {
      pas++;
      const [beta, gamma] = meteo(maxd / (R - 4));
      const M = compte[Math.min(R - 1, maxd + 20)], M2 = compte[Math.min(R, maxd + 22)];
      for (let k = 0; k < M; k++) {
        const i = idx[k];
        const r = s[i] >= 1 || s[i + 1] >= 1 || s[i - 1] >= 1 || s[i + N] >= 1 || s[i - N] >= 1 || s[i + N - 1] >= 1 || s[i - N + 1] >= 1;
        rec[i] = r ? 1 : 0; d[i] = r ? 0 : s[i];
      }
      for (let k = M; k < M2; k++) d[idx[k]] = beta;
      for (let k = 0; k < M; k++) {
        const i = idx[k];
        const m = (d[i + 1] + d[i - 1] + d[i + N] + d[i - N] + d[i + N - 1] + d[i - N + 1]) / 6;
        let v = d[i] + 0.5 * (m - d[i]);
        if (rec[i]) v += s[i] + gamma * bruit[i];
        if (s[i] < 1 && v >= 1) { age[i] = pas; if (dist[i] > maxd) maxd = dist[i]; }
        s[i] = v;
      }
    }
    return { s, age, N, c, pas, rayon: maxd };
  }

  /* grille hexagonale → carte carrée, interpolée sur le réseau triangulaire (bords lisses) */
  function carteHex(g, L, emprise) {
    const ep = new Float32Array(L * L), ag = new Float32Array(L * L), ori = new Float32Array(L * L);
    const { s, age, N, c } = g, k = (g.rayon / emprise) / (L / 2), pas = g.pas;
    let smax = 0;
    for (let i = 0; i < s.length; i++) if (age[i] >= 0 && s[i] > smax) smax = s[i];
    const val = (q, r, sortie) => {
      const X = q + c, Z = r + c;
      if (X < 0 || Z < 0 || X >= N || Z >= N) return 0;
      const i = Z * N + X;
      if (age[i] < 0) return 0;
      sortie[0] = age[i] / pas;
      return 0.22 + 0.78 * borne(Math.pow(Math.max(0, s[i] - 1) / Math.max(0.3, smax - 1), 0.62), 0, 1);
    };
    const a1 = [0], a2 = [0], a3 = [0];
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const px = (x + 0.5 - L / 2) * k, py = (y + 0.5 - L / 2) * k;
      const rr = py / 0.8660254, qq = px - rr / 2;
      const iq = Math.floor(qq), ir = Math.floor(rr), fq = qq - iq, fr = rr - ir;
      let v1, v2, v3, w1, w2, w3;
      if (fq + fr <= 1) { v1 = val(iq, ir, a1); v2 = val(iq + 1, ir, a2); v3 = val(iq, ir + 1, a3); w1 = 1 - fq - fr; w2 = fq; w3 = fr; }
      else { v1 = val(iq + 1, ir + 1, a1); v2 = val(iq, ir + 1, a2); v3 = val(iq + 1, ir, a3); w1 = fq + fr - 1; w2 = 1 - fq; w3 = 1 - fr; }
      const i = y * L + x, v = v1 * w1 + v2 * w2 + v3 * w3;
      ep[i] = v;
      if (v > 0) {
        const wa = (v1 > 0 ? w1 : 0) + (v2 > 0 ? w2 : 0) + (v3 > 0 ? w3 : 0);
        ag[i] = wa > 0 ? ((v1 > 0 ? a1[0] * w1 : 0) + (v2 > 0 ? a2[0] * w2 : 0) + (v3 > 0 ? a3[0] * w3 : 0)) / wa : 0;
        ori[i] = 0;
      }
    }
    return { ep, ag, ori };
  }

  function essaiFlocon() {
    const graine = 20261223;
    /* une plaque d'abord (air « chaud » et très chargé), puis une dentelle quand la couche change */
    const g = reiter(132, (f) => (f < 0.2 ? [0.66, 0.0032] : f < 0.82 ? [0.37, 0.001] : [0.54, 0.0028]), graine);
    const L = 512, c = carteHex(g, L, 0.82);
    return CR.noyau.plaqueCreer({
      type: 'flocon', nom: 'Flocon d’essai', graine, l: L, h: L, epaisseur: c.ep, orientation: c.ori, age: c.ag,
      journal: [{ de: 0, a: 0.2, air: 'plaque' }, { de: 0.2, a: 0.82, air: 'dentelle' }, { de: 0.82, a: 1, air: 'pointes' }]
    });
  }

  /* ── givre d'essai : des plumes courbes parties du bord de la plaque ── */
  function essaiGivre() {
    const L = 512, rnd = CR.noyau.alea(7741);
    const toile = () => { const c = document.createElement('canvas'); c.width = c.height = L; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, L, L); x.lineCap = 'round'; return x; };
    const E = toile(), A = toile();
    E.globalCompositeOperation = 'lighter';
    const segs = [];
    function branche(x, y, ang, long, larg, courbe, age, niveau) {
      const n = Math.max(3, Math.round(long / (niveau > 1 ? 3 : 4.5))), pas = long / n;
      let a = ang, px = x, py = y;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        a += courbe / n + (rnd() - 0.5) * 0.09;
        const nx = px + Math.cos(a) * pas, ny = py + Math.sin(a) * pas, w = larg * (1 - u * 0.8);
        segs.push([px, py, nx, ny, w, age + (i * pas), niveau, a]);
        if (niveau < 2 && i > 0) for (const c of [-1, 1]) {
          if (rnd() < 0.14) continue;
          const l2 = long * (niveau ? 0.3 : 0.34) * (1 - u * 0.86) * (0.6 + rnd() * 0.7);
          if (l2 > 3.5) branche(nx, ny, a + c * (0.82 + rnd() * 0.22), l2, w * 0.55, -c * (0.25 + rnd() * 0.3) + courbe * 0.25, age + i * pas, niveau + 1);
        }
        px = nx; py = ny;
      }
    }
    const plume = (x, y, a, l, c, age) => branche(x, y, a, l, 4.6, c, age || 0, 0);
    plume(70, 420, -0.95, 330, -0.75); plume(118, 474, -0.35, 300, -1.1, 30);
    plume(40, 330, -1.35, 230, 0.9, 60); plume(230, 500, -1.6, 190, 0.8, 40);
    plume(460, 390, -2.55, 170, 0.7, 90); plume(375, 488, -2.15, 140, -0.6, 120);
    plume(35, 190, 0.15, 130, 0.9, 150); plume(300, 20, 1.9, 110, 0.8, 190);
    let amax = 1; for (const s of segs) amax = Math.max(amax, s[5]);
    for (const [x0, y0, x1, y1, w, age, niv, a] of segs) {
      const v = niv === 0 ? 120 : niv === 1 ? 82 : 56;
      E.strokeStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; E.lineWidth = Math.max(0.8, w);
      E.beginPath(); E.moveTo(x0, y0); E.lineTo(x1, y1); E.stroke();
      const o = Math.round((((a / Math.PI) % 1) + 1) % 1 * 255);
      A.strokeStyle = 'rgb(0,' + o + ',' + Math.round((age / amax) * 255) + ')'; A.lineWidth = Math.max(1.6, w + 1);
      A.beginPath(); A.moveTo(x0, y0); A.lineTo(x1, y1); A.stroke();
    }
    /* givre grenu près du bord */
    for (let i = 0; i < 9000; i++) {
      const t = rnd() * 6.283, r = 250 - Math.pow(rnd(), 2.4) * 80 * (0.4 + 0.6 * Math.max(0, Math.sin(t)));
      const x = 256 + Math.cos(t) * r, y = 256 + Math.sin(t) * r, v = 20 + rnd() * 40;
      E.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ')'; E.beginPath(); E.arc(x, y, 0.6 + rnd() * 1.5, 0, 7); E.fill();
    }
    const e = E.getImageData(0, 0, L, L).data, a = A.getImageData(0, 0, L, L).data;
    const ep = new Uint8Array(L * L), ori = new Uint8Array(L * L), ag = new Uint8Array(L * L);
    for (let i = 0; i < L * L; i++) { ep[i] = e[i * 4]; ori[i] = a[i * 4 + 1]; ag[i] = a[i * 4 + 2]; }
    return CR.noyau.plaqueCreer({ type: 'givre', nom: 'Givre d’essai', graine: 7741, l: L, h: L, epaisseur: ep, orientation: ori, age: ag });
  }

  /* ── quartz d'essai : des prismes à six pans terminés en pyramide, vus par transmission ── */
  function essaiQuartz() {
    const L = 512;
    const cristaux = [
      /* base (x, y bas → haut), inclinaison dans le plan, vers l'avant, rayon du prisme, longueur, roulis */
      { b: [0.02, -0.66, 0], a: 0.05, p: 0.16, r: 0.19, l: 0.98, t: 0.22 },
      { b: [-0.16, -0.66, 0.05], a: 0.62, p: -0.2, r: 0.12, l: 0.66, t: 0.7 },
      { b: [0.2, -0.66, -0.04], a: -0.56, p: 0.3, r: 0.135, l: 0.72, t: -0.15 },
      { b: [-0.3, -0.66, 0], a: 1.12, p: 0.1, r: 0.075, l: 0.36, t: 0.4 },
      { b: [0.34, -0.66, 0], a: -1.18, p: -0.1, r: 0.068, l: 0.34, t: 0.1 }
    ];
    const rnd = CR.noyau.alea(5);
    for (let i = 0; i < 17; i++) {
      const x = -0.46 + (i / 16) * 0.92 + (rnd() - 0.5) * 0.06;
      cristaux.push({ b: [x, -0.78 + 0.1 * Math.cos(x * 2.6) * rnd(), (rnd() - 0.5) * 0.2], a: -x * 1.5 + (rnd() - 0.5) * 0.9, p: (rnd() - 0.5) * 0.9, r: 0.04 + rnd() * 0.038, l: 0.08 + rnd() * 0.15, t: rnd() });
    }
    const plans = cristaux.map((q) => {
      const ca = Math.cos(q.a), sa = Math.sin(q.a), cp = Math.cos(q.p), sp = Math.sin(q.p);
      const axe = [-sa * cp, ca * cp, sp], u = [ca, sa, 0], w = [u[1] * axe[2] - u[2] * axe[1], u[2] * axe[0] - u[0] * axe[2], u[0] * axe[1] - u[1] * axe[0]];
      const liste = [];
      const ajouter = (n, point, face) => liste.push([n[0], n[1], n[2], n[0] * point[0] + n[1] * point[1] + n[2] * point[2], face]);
      for (let i = 0; i < 6; i++) {
        const f = q.t + (i * Math.PI) / 3, c = Math.cos(f), s = Math.sin(f);
        const rad = [u[0] * c + w[0] * s, u[1] * c + w[1] * s, u[2] * c + w[2] * s];
        const rr = q.r * (i % 2 ? 0.94 : 1.04);
        const p0 = [q.b[0] + rad[0] * rr, q.b[1] + rad[1] * rr, q.b[2] + rad[2] * rr];
        ajouter(rad, p0, 1 + i);
        /* faces de la pointe : normales à 38° de l'axe de part et d'autre, grandes et petites alternées */
        const k = Math.cos(0.905), k2 = Math.sin(0.905), n = [rad[0] * k + axe[0] * k2, rad[1] * k + axe[1] * k2, rad[2] * k + axe[2] * k2];
        const haut = q.l - (i % 2 ? q.r * 0.34 : 0);
        ajouter(n, [p0[0] + axe[0] * haut, p0[1] + axe[1] * haut, p0[2] + axe[2] * haut], 7 + i);
      }
      ajouter([-axe[0], -axe[1], -axe[2]], q.b, 13);
      /* boîte à l'écran, pour ne pas essayer chaque cristal sur chaque point */
      const bx = q.b[0] + axe[0] * (q.l + q.r * 1.3), by = q.b[1] + axe[1] * (q.l + q.r * 1.3), m = q.r * 1.3;
      return { liste, axe, q, boite: [Math.min(q.b[0], bx) - m, Math.max(q.b[0], bx) + m, Math.min(q.b[1], by) - m, Math.max(q.b[1], by) + m] };
    });
    const ep = new Float32Array(L * L), ori = new Uint8Array(L * L), ag = new Float32Array(L * L);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const px = ((x + 0.5) / L) * 2 - 1, py = 1 - ((y + 0.5) / L) * 2, i = y * L + x;
      let total = 0, face = 0, avant = -1e9, haut = 0;
      for (const c of plans) {
        const bo = c.boite;
        if (px < bo[0] || px > bo[1] || py < bo[2] || py > bo[3]) continue;
        let t0 = -2, t1 = 2, f1 = 0, ok = true;
        for (const [nx, ny, nz, dd, f] of c.liste) {
          const num = dd - nx * px - ny * py;
          if (Math.abs(nz) < 1e-6) { if (num < 0) { ok = false; break; } continue; }
          const t = num / nz;
          if (nz > 0) { if (t < t1) { t1 = t; f1 = f; } } else if (t > t0) t0 = t;
          if (t0 > t1) { ok = false; break; }
        }
        if (!ok || t1 <= t0) continue;
        total += t1 - t0;
        if (t1 > avant) { avant = t1; face = f1; const q = c.q; haut = ((px - q.b[0]) * c.axe[0] + (py - q.b[1]) * c.axe[1]) / q.l; }
      }
      if (total > 0) { ep[i] = borne(total / 0.5, 0.04, 1); ori[i] = face * 17; ag[i] = borne(haut, 0, 1); }
    }
    return CR.noyau.plaqueCreer({ type: 'quartz', nom: 'Pointes d’essai', graine: 5, l: L, h: L, epaisseur: ep, orientation: ori, age: ag });
  }

  const faites = {};
  O.ESSAIS = [{ id: 'flocon', nom: 'Flocon' }, { id: 'givre', nom: 'Givre' }, { id: 'quartz', nom: 'Quartz' }];
  O.essai = function (id) {
    if (!faites[id]) faites[id] = id === 'givre' ? essaiGivre() : id === 'quartz' ? essaiQuartz() : essaiFlocon();
    return faites[id];
  };
})(window.CR);

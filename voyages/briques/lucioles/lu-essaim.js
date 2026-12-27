/* Les lucioles — l'essaim (pur calcul, testable dans node).
   Photinus carolinus : salves de 5 à 8 éclats, puis le noir. Chaque luciole a sa cadence ; elle ne se règle que sur les salves
   qu'elle VOIT (distance, haie, lumière ambiante), d'une petite fraction de l'écart, jamais plus de 0,7 s à la fois. */
'use strict';
var LU = typeof LU !== 'undefined' ? LU : require('./lu-base.js');
(function () {
  const IW = 1536, T0 = 10.5;
  const interp = (x, X, Y) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1]; };
  /* le même sol que la carte de profondeur (repère de l'image 1536 × 1024) */
  const bas = (x) => interp(x, [0, 120, 300, 480, 540, 700, 900, 1060, 1130, 1300, 1440, 1536], [415, 440, 480, 505, 515, 520, 525, 520, 500, 475, 450, 440]);
  const zLoin = (x) => interp(x, [0, 500, 768, 1060, 1536], [5.5, 7.5, 9, 7.5, 5.5]);
  const ySol = (x, z) => { const t = Math.pow(LU.borne((Math.log(zLoin(x)) - Math.log(z)) / (Math.log(zLoin(x)) - Math.log(0.95)), 0, 1), 1 / 0.62), b = bas(x); return b + t * (1024 - b); };
  /* la haie : elle file du premier plan vers le fond */
  const HAIE = { z0: 2.35, z1: 10, u0: 872, u1: 632 };
  const X0 = (HAIE.u0 - 768) * HAIE.z0 / 900, X1 = (HAIE.u1 - 768) * HAIE.z1 / 900;
  const xHaie = (z) => X0 + (X1 - X0) * (z - HAIE.z0) / (HAIE.z1 - HAIE.z0);
  const uHaie = (z) => 768 + 900 * xHaie(z) / z;
  /* le contour d'une trouée : irrégulier, jamais un rond */
  const forme = (h, a) => { const g = h.g || 0; return 1 + 0.17 * Math.sin(2 * a + g) + 0.14 * Math.sin(3 * a + g * 2.7) + 0.10 * Math.sin(7 * a + g * 5.1); };
  /* ce que la trouée visible laisse passer en un point de l'écran (repère image) */
  const passage = (trous, x, y) => { let o = 0; for (let i = 0; i < trous.length; i++) { const h = trous[i]; if (h.s <= 0.01) continue; const d = Math.hypot(x - h.x, y - h.y), R = h.r * forme(h, Math.atan2(y - h.y, x - h.x)); if (d < R * 1.1) o = Math.max(o, h.s * (1 - LU.lisse(R * 0.55, R * 1.1, d))); } return o; };

  /* par tranches : `yield` laisse la page respirer */
  function* creerParTranches(graine, n) {
    const h = LU.graine(graine), F = () => new Float32Array(n), D = () => new Float64Array(n);
    const E = { n, T0, u: F(), v: F(), z: F(), X: F(), alt: F(), cote: new Int8Array(n), T: F(), tn: D(), deb: D(), nb: new Uint8Array(n), courage: F(), I: F(), x: F(), y: F(), dx: F(), dh: F(), vx: F(), vh: F(), cap: F(), tour: F(), elan: F(), choix: F(), pousse: F(), fuite: F(), ph: F(), acc: F(), poids: F(), solo: D(), trous: [], P: 0, traverses: 0 };
    for (let i = 0; i < n; i++) {
      let u, z, c;
      do { z = Math.exp(Math.log(1.15) + Math.pow(h(), 0.68) * (Math.log(8.8) - Math.log(1.15))); u = 20 + h() * (IW - 40); c = 900 * 0 + (u - 768) * z / 900 - xHaie(z); } while (Math.abs(c) < 0.22);
      /* quelques-unes tout près, au-dessus des grandes feuilles du premier plan */
      const pres = i < 14; if (pres) { z = 1.06 + h() * 0.08; u = [330, 560, 1230, 1010, 430, 200, 1330][i % 7] + (h() - 0.5) * 70; c = (u - 768) * z / 900 - xHaie(z); }
      E.u[i] = u; E.z[i] = z; E.v[i] = ySol(u, z); E.X[i] = (u - 768) * z / 900; E.cote[i] = c < 0 ? 0 : 1;
      E.alt[i] = 0.06 + Math.pow(h(), 1.7) * 0.62;
      E.T[i] = T0 * (1 + (h() - 0.5) * 0.05); E.nb[i] = 5 + (h() * 4 | 0); E.courage[i] = h(); E.ph[i] = h() * 100; if (i < 14) { E.courage[i] *= 0.3; E.alt[i] = 0.14 + h() * 0.2; }
      /* départ : chaque pré presque d'accord avec lui-même, les deux à 0,38 période l'un de l'autre ; le réveil va de près en loin */
      E.tn[i] = 6.4 + (E.cote[i] ? 0.38 * T0 : 0) + Math.log(z) * 1.15 + h() * 0.55; E.deb[i] = -100; E.solo[i] = 7 + h() * 34;
    }
    yield;
    /* qui peut voir qui : 14 voisines du même pré, 6 d'en face (à travers la haie) */
    const SI = [], SJ = [], SW = [], SX = [], SY = [], X = E.X, Z = Float32Array.from(E.z, (z) => z * 0.8), cote = E.cote, km = new Float64Array(n), kf = new Float64Array(n);
    /* une clef par voisine : la distance, puis son rang (les tableaux typés se trient sans rien allouer) */
    for (let j = 0; j < n; j++) {
      let nm = 0, nf = 0; const xj = X[j], zj = Z[j], cj = cote[j];
      for (let i = 0; i < n; i++) { if (i === j) continue; const dx = X[i] - xj; if (dx > 3.2 || dx < -3.2) continue; const dz = Z[i] - zj, d = dx * dx + dz * dz; if (cote[i] === cj) { if (d < 6.76) km[nm++] = Math.floor(d * 1e9) * 2048 + i; } else if (d < 10.24) kf[nf++] = Math.floor(d * 1e9) * 2048 + i; }
      const m = km.subarray(0, nm).sort(), f = kf.subarray(0, nf).sort();
      const ami = (q) => { const i = q % 2048, d = Math.floor(q / 2048) / 1e9; SI.push(i); SJ.push(j); SW.push(1 / (1 + d * 0.7)); SX.push(-1); SY.push(0); };
      /* quelques regards lointains dans le même pré : sans eux il se fragmente */
      for (let k = 0; k < Math.min(11, nm); k++) ami(m[k]); for (let k = 0; k < 4 && nm > 11; k++) ami(m[11 + (h() * (nm - 11) | 0)]);
      for (let k = 0; k < Math.min(7, nf); k++) {
        const i = f[k] % 2048, d = Math.floor(f[k] / 2048) / 1e9, a = X[i] - xHaie(E.z[i]), b = xj - xHaie(E.z[j]), t = a / (a - b), z = E.z[i] + (E.z[j] - E.z[i]) * t, H = E.alt[i] + (E.alt[j] - E.alt[i]) * t;
        const cu = uHaie(z), cy = ySol(cu, z) - H * 585 / z;
        if (z >= HAIE.z0 - 0.3) { SI.push(i); SJ.push(j); SW.push(5.5 / (1 + d * 0.35)); SX.push(cu); SY.push(cy); }
      }
      if (j % 25 === 24) yield;
    }
    const src = SI.map((i, k) => k); src.sort((a, b) => SI[a] - SI[b]); yield;
    E.debutA = new Int32Array(n + 1); E.aQui = new Int32Array(src.length); E.aW = new Float32Array(src.length); E.aX = new Float32Array(src.length); E.aY = new Float32Array(src.length);
    src.forEach((q, k) => { E.debutA[SI[q] + 1]++; E.aQui[k] = SJ[q]; E.aW[k] = SW[q]; E.aX[k] = SX[q]; E.aY[k] = SY[q]; });
    for (let i = 0; i < n; i++) E.debutA[i + 1] += E.debutA[i];
    E.r = h; E.rv = LU.graine(graine + 991);
    for (let i = 0; i < n; i++) { E.cap[i] = E.rv() * 6.28; E.choix[i] = E.rv() * 2; E.dx[i] = (E.rv() - 0.5) * 0.3; E.dh[i] = (E.rv() - 0.5) * 0.1; }
    return E;
  }
  const creer = (graine, n) => LU.dUnTrait(creerParTranches(graine, n));

  /* Le vol. Une luciole ne glisse pas : elle s'élance, courbe, s'arrête sur place en battant des ailes, se laisse descendre dans le
     noir et remonte d'un coup de reins quand elle s'allume. dx, dh : l'écart à son territoire (mètres) ; cap, tour, elan : son humeur. */
  function voler(E, i, dt, t, I) {
    const r = E.rv, pres = E.z[i] < 1.2 ? 0.55 : 1;
    if (t > E.choix[i]) {
      const q = r(), loin = Math.hypot(E.dx[i], E.dh[i] * 1.6);
      if (q < 0.38 && E.elan[i] > 0) { E.elan[i] = 0; E.tour[i] = (r() - 0.5) * 2; E.choix[i] = t + 0.35 + r() * r() * 2.4; }                                     /* sur place */
      else { E.elan[i] = (0.07 + 0.25 * r() * r() + (q > 0.93 ? 0.20 : 0)) * pres; E.cap[i] += (r() + r() - 1) * 1.9; E.tour[i] = (r() + r() - 1) * 3.4; E.choix[i] = t + 0.5 + r() * 1.7;
        if (loin > 0.30 * pres) E.cap[i] = Math.atan2(-E.dh[i], -E.dx[i]) + (r() - 0.5) * 1.1; }                                                 /* elle revient vers son coin */
    }
    E.cap[i] += E.tour[i] * dt; E.fuite[i] *= 1 - 1.4 * dt;
    /* le coup de reins de l'éclat, puis la lente descente */
    if (I > 0.5) E.pousse[i] += (0.27 * (0.55 + (E.ph[i] * 3.7) % 0.9) * pres - E.pousse[i]) * Math.min(1, dt * 11); else E.pousse[i] += (-0.03 - 0.34 * E.dh[i] - E.pousse[i]) * Math.min(1, dt * 3.2);
    const e = E.elan[i], a = E.cap[i], vx = e * Math.cos(a), vh = e * 0.55 * Math.sin(a) + E.pousse[i], k = Math.min(1, dt * (e > 0 ? 3.4 : 6.5));
    E.vx[i] += (vx - E.vx[i]) * k; E.vh[i] += (vh - E.vh[i]) * k;
    let x = E.dx[i] + E.vx[i] * dt, y = E.dh[i] + E.vh[i] * dt; const L = 0.52 * pres, haut = 0.30 * pres, bas = -E.alt[i] + 0.05;
    if (x > L || x < -L) { E.vx[i] -= (x - Math.sign(x) * L) * 9 * dt; if (E.fuite[i] < 0.1) E.cap[i] = x > 0 ? 3.14 : 0; }
    if (y > haut) E.vh[i] -= (y - haut) * 12 * dt; if (y < bas) { y += (bas - y) * Math.min(1, dt * 8); if (E.vh[i] < 0) E.vh[i] *= 0.8; }
    E.dx[i] = x; E.dh[i] = y;
  }
  /* le doigt : elle s'écarte d'un trait, puis revient d'elle-même */
  function fuir(E, i, x, y, f) { const k = 585 / E.z[i], q = Math.hypot(x, y) || 1; E.vx[i] += x / q * f / k; E.vh[i] -= y / q * f / k; E.cap[i] = Math.atan2(-y, x); E.elan[i] = 0.4; E.tour[i] = (E.rv() - 0.5) * 3; E.choix[i] = Math.max(E.choix[i] || 0, 0); E.fuite[i] = 1; }

  const eclat = (s) => (s < 0 ? 0 : s < 0.09 ? s / 0.09 : Math.exp(-(s - 0.09) / 0.19));
  function pas(E, dt, t) {
    const actif = 1 - 0.62 * E.P;
    for (let i = 0; i < E.n; i++) {
      if (t >= E.tn[i]) {
        E.deb[i] = E.tn[i];
        /* les autres la voient ; près des lumières, celle qui n'ose pas ne lance qu'une lueur discrète */
        for (let k = E.debutA[i], f = E.debutA[i + 1]; k < f; k++) {
          const j = E.aQui[k]; let w = E.aW[k] * (E.courage[i] < actif ? 1 : 1 - 0.55 * E.P);
          if (E.aX[k] >= 0) { const o = passage(E.trous, E.aX[k], E.aY[k]); if (o <= 0.02) continue; w *= o; E.traverses++; }
          const T = E.T[j]; let d = (t - E.tn[j]) % T; if (d > T / 2) d -= T; else if (d < -T / 2) d += T;
          E.acc[j] += w * d; E.poids[j] += w;
        }
        let c = 0; if (E.poids[i] > 0.12) c = LU.borne(0.45 * E.acc[i] / E.poids[i], -0.7, 0.7);
        E.tn[i] += E.T[i] + c + (E.r() - 0.5) * 0.12; E.acc[i] = 0; E.poids[i] = 0;
      }
      let I = 0;
      if (E.courage[i] < actif) {
        const s = t - E.deb[i] - (E.ph[i] % 1) * 0.42;
        if (s >= 0 && s < E.nb[i] * 0.55 + 0.8) { const k = Math.min(E.nb[i] - 1, s / 0.55 | 0); I = eclat(s - k * 0.55) + (k ? eclat(s - (k - 1) * 0.55) * 0.2 : 0); }
        /* retardataires : un éclat seul, dans le silence */
        const so = t - E.solo[i]; if (so > 0) { I = Math.max(I, 0.85 * eclat(so)); if (so > 1.4) E.solo[i] = t + 9 + E.r() * 34; }
      }
      E.I[i] = I;
      voler(E, i, dt, t, I);
      const a = E.ph[i], k = 585 / E.z[i];
      E.x[i] = E.u[i] + (E.dx[i] + (Math.sin(t * 9.1 + a) + Math.sin(t * 13.7 + a * 2.3)) * 0.0022) * k;
      E.y[i] = E.v[i] - (E.alt[i] + E.dh[i] + Math.sin(t * 11.3 + a * 1.7) * 0.0026) * k;
    }
  }
  /* accord de chaque pré (0..1) et écart de phase entre les deux (en secondes) */
  function ordre(E) {
    const c = [0, 0], s = [0, 0], m = [0, 0];
    for (let i = 0; i < E.n; i++) { const a = 2 * Math.PI * E.tn[i] / E.T0, k = E.cote[i]; c[k] += Math.cos(a); s[k] += Math.sin(a); m[k]++; }
    let d = (Math.atan2(s[1], c[1]) - Math.atan2(s[0], c[0])) / (2 * Math.PI); d -= Math.round(d);
    return { gauche: Math.hypot(c[0], s[0]) / m[0], droite: Math.hypot(c[1], s[1]) / m[1], ecart: d * E.T0 };
  }
  LU.essaim = { creer, creerParTranches, fuir, pas, ordre, passage, forme, bas, ySol, HAIE, xHaie, uHaie, T0 };
})();
if (typeof module !== 'undefined') module.exports = LU;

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

  function creer(graine, n) {
    const h = LU.graine(graine), F = () => new Float32Array(n), D = () => new Float64Array(n);
    const E = { n, T0, u: F(), v: F(), z: F(), X: F(), alt: F(), cote: new Int8Array(n), T: F(), tn: D(), deb: D(), nb: new Uint8Array(n), courage: F(), I: F(), x: F(), y: F(), ox: F(), oy: F(), ph: F(), acc: F(), poids: F(), solo: D(), trous: [], P: 0, traverses: 0 };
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
    /* qui peut voir qui : 14 voisines du même pré, 6 d'en face (à travers la haie) */
    const src = [];
    for (let j = 0; j < n; j++) {
      const meme = [], face = [];
      for (let i = 0; i < n; i++) { if (i === j) continue; const dx = E.X[i] - E.X[j], dz = (E.z[i] - E.z[j]) * 0.8, d = Math.hypot(dx, dz); if (E.cote[i] === E.cote[j]) { if (d < 2.6) meme.push([d, i]); } else if (d < 3.2) face.push([d, i]); }
      meme.sort((a, b) => a[0] - b[0]); face.sort((a, b) => a[0] - b[0]);
      /* quelques regards lointains dans le même pré : sans eux il se fragmente */
      const choisis = meme.slice(0, 11); for (let k = 0; k < 4 && meme.length > 11; k++) choisis.push(meme[11 + (h() * (meme.length - 11) | 0)]);
      for (const [d, i] of choisis) src.push([i, j, 1 / (1 + d * d * 0.7), -1, 0]);
      for (const [d, i] of face.slice(0, 7)) {
        const a = E.X[i] - xHaie(E.z[i]), b = E.X[j] - xHaie(E.z[j]), t = a / (a - b), z = E.z[i] + (E.z[j] - E.z[i]) * t, H = E.alt[i] + (E.alt[j] - E.alt[i]) * t;
        const cu = uHaie(z), cy = ySol(cu, z) - H * 585 / z;
        if (z >= HAIE.z0 - 0.3) src.push([i, j, 5.5 / (1 + d * d * 0.35), cu, cy]);
      }
    }
    src.sort((a, b) => a[0] - b[0]);
    E.debutA = new Int32Array(n + 1); E.aQui = new Int32Array(src.length); E.aW = new Float32Array(src.length); E.aX = new Float32Array(src.length); E.aY = new Float32Array(src.length);
    src.forEach(([i, j, w, x, y], k) => { E.debutA[i + 1]++; E.aQui[k] = j; E.aW[k] = w; E.aX[k] = x; E.aY[k] = y; });
    for (let i = 0; i < n; i++) E.debutA[i + 1] += E.debutA[i];
    E.r = h;
    return E;
  }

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
      const a = E.ph[i], k = 585 / E.z[i];
      E.ox[i] *= 0.985; E.oy[i] *= 0.985;
      E.x[i] = E.u[i] + (Math.sin(t * 0.31 + a) * 0.11 + Math.sin(t * 0.83 + a * 2.1) * 0.035) * k + E.ox[i];
      E.y[i] = E.v[i] - (E.alt[i] + Math.sin(t * 0.47 + a * 1.7) * 0.05 + (I > 0.05 ? 0.03 * Math.min(1, (t - E.deb[i]) % 0.55 * 3) : 0)) * k + E.oy[i];
    }
  }
  /* accord de chaque pré (0..1) et écart de phase entre les deux (en secondes) */
  function ordre(E) {
    const c = [0, 0], s = [0, 0], m = [0, 0];
    for (let i = 0; i < E.n; i++) { const a = 2 * Math.PI * E.tn[i] / E.T0, k = E.cote[i]; c[k] += Math.cos(a); s[k] += Math.sin(a); m[k]++; }
    let d = (Math.atan2(s[1], c[1]) - Math.atan2(s[0], c[0])) / (2 * Math.PI); d -= Math.round(d);
    return { gauche: Math.hypot(c[0], s[0]) / m[0], droite: Math.hypot(c[1], s[1]) / m[1], ecart: d * E.T0 };
  }
  LU.essaim = { creer, pas, ordre, passage, forme, bas, ySol, HAIE, xHaie, uHaie, T0 };
})();
if (typeof module !== 'undefined') module.exports = LU;

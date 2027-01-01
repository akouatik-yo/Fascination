/* Le manoir · le sable du sablier, calculé à part (se charge aussi dans Node) : profil du verre, tas qui coulent par avalanches,
   et niveau du sable quand le sablier penche. Repère du verre : axe Y, col à 0, bulbes vers ±6,4 m. */
(function (racine) {
  'use strict';
  const MR = racine.MR = racine.MR || {};
  const POINTS = [[0, .30], [.35, .315], [.8, .42], [1.4, .72], [2.1, 1.18], [2.8, 1.62], [3.5, 1.98], [4.25, 2.2], [5, 2.13], [5.6, 1.87], [6.05, 1.5], [6.3, 1.2], [6.4, 1.02]];
  const BOUT = MR.BOUT = 6.4, EPAIS = MR.EPAIS = .07, LARGE = 4.25;
  /* courbe monotone par morceaux (Fritsch-Carlson) */
  const n = POINTS.length, pente = [], m = [];
  for (let i = 0; i < n - 1; i++) pente.push((POINTS[i + 1][1] - POINTS[i][1]) / (POINTS[i + 1][0] - POINTS[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? 0 : i === n - 1 ? pente[n - 2] * 1.6 : pente[i - 1] * pente[i] <= 0 ? 0 : 2 * pente[i - 1] * pente[i] / (pente[i - 1] + pente[i]));
  const rayon = MR.rayonVerre = (y) => { const s = Math.min(Math.abs(y), BOUT); let i = 0; while (i < n - 2 && s > POINTS[i + 1][0]) i++; const [a, p] = POINTS[i], [b, q] = POINTS[i + 1], h = b - a, t = (s - a) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * q + (t3 - t2) * h * m[i + 1]; };
  const dedans = MR.rayonDedans = (y) => rayon(y) - EPAIS;
  /* inverse du profil intérieur, des deux côtés du plus large */
  const inverse = (r, a, b) => { const sens = dedans(b) > dedans(a); for (let k = 0; k < 40; k++) { const c = (a + b) / 2; if ((dedans(c) < r) === sens) a = c; else b = c; } return (a + b) / 2; };

  /* points réguliers à l'intérieur d'un bulbe (y, z) : volume, et niveau pour une inclinaison donnée */
  const PTS = [], alea = MR.hasard(7); let volume = 0;
  { const pas = .19; for (let y = pas / 2; y < BOUT; y += pas) { const R = dedans(y); volume += Math.PI * R * R * pas; for (let x = -2.28; x < 2.3; x += pas) for (let z = -2.28; z < 2.3; z += pas) if (x * x + z * z < R * R) PTS.push(y + (alea() - .5) * pas, z + (alea() - .5) * pas); } }
  MR.volumeBulbe = volume;
  const proj = new Float32Array(PTS.length / 2);
  /* hauteur d du plan (P·n = d) qui laisse la fraction fr du bulbe +Y dessous ; n = (0, ny, nz) */
  MR.niveau = (ny, nz, fr) => { for (let i = 0; i < proj.length; i++) proj[i] = PTS[2 * i] * ny + PTS[2 * i + 1] * nz; proj.sort(); const k = MR.borne ? MR.borne(fr, 0, .9999) * (proj.length - 1) : fr * (proj.length - 1), i = Math.floor(k); return proj[i] + (proj[Math.min(i + 1, proj.length - 1)] - proj[i]) * (k - i); };

  /* un tas : champ de hauteur sur un carré de ±L ; 'cou' = posé contre le col, 'fond' = posé au bout du bulbe */
  const N = MR.TAS_N = 96, L = MR.TAS_L = 2.3, D = 2 * L / N, TS = Math.tan(35 * Math.PI / 180) * D, TR = Math.tan(29.5 * Math.PI / 180) * D;
  const RUG = Float32Array.from({ length: N * N }, () => .90 + .2 * alea()), sol = { cou: new Float32Array(N * N), fond: new Float32Array(N * N) }, dans = new Uint8Array(N * N), rho = new Float32Array(N * N), large = dedans(LARGE);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, r = Math.hypot((i + .5) * D - L, (j + .5) * D - L); rho[k] = r; dans[k] = r < large + D ? 1 : 0; const q = Math.min(r, large - .004); sol.cou[k] = q < dedans(0) ? 0 : inverse(q, 0, LARGE); sol.fond[k] = q < dedans(BOUT) ? 0 : BOUT - inverse(q, LARGE, BOUT); }
  const VERS = new Uint16Array(N * N); for (let k = 0; k < N * N; k++) { const i = k % N, j = Math.floor(k / N), f = Math.max(0, 1 - 1.5 * D / rho[k]); VERS[k] = Math.floor((((j + .5) * D - L) * f + L) / D) * N + Math.floor((((i + .5) * D - L) * f + L) / D); }
  /* hors du verre, la surface se prolonge : pour chaque case, quatre cases du bord et leurs poids */
  const DEHORS = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, R = large - D * 1.6; if (rho[k] <= large - D * .8) continue; const f = R / rho[k], x = (((i + .5) * D - L) * f + L) / D - .5, y = (((j + .5) * D - L) * f + L) / D - .5, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, q = b * N + a; DEHORS.push([k, q, (1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]); }
  const VOIS = [[1, 1], [-1, 1], [N, 1], [-N, 1], [N + 1, Math.SQRT2], [N - 1, Math.SQRT2], [-N + 1, Math.SQRT2], [-N - 1, Math.SQRT2]];
  const SAUT = new Int32Array(VOIS.map((v) => v[0])), LOIN = new Float64Array(VOIS.map((v) => v[1]));
  MR.Tas = class {
    constructor(mode, hasard) { this.h = new Float32Array(N * N); this.vif = new Float32Array(N * N); this.bouge = new Uint8Array(N * N); this.tex = new Float32Array(N * N * 2); this.hasard = hasard; this.sens = 0; this.poser(mode, 0); }
    poser(mode, niveau, relief) { this.mode = mode; this.g = sol[mode]; for (let k = 0; k < N * N; k++) { const x = (k % N + .5) * D - L, y = (Math.floor(k / N) + .5) * D - L; this.h[k] = Math.max(this.g[k], niveau + (relief ? relief(x, y, rho[k]) : 0)); this.vif[k] = 0; this.bouge[k] = 0; } return this; }
    volume() { let v = 0; for (let k = 0; k < N * N; k++) if (dans[k] && rho[k] < large) v += this.h[k] - this.g[k]; return v * D * D; }
    /* ajoute (v > 0) ou retire (v < 0) un volume près du centre */
    verser(v, r, cx = 0, cy = 0) {
      const a = Math.max(1, Math.floor((cx - r + L) / D)), b = Math.min(N - 2, Math.ceil((cx + r + L) / D)), c = Math.max(1, Math.floor((cy - r + L) / D)), d = Math.min(N - 2, Math.ceil((cy + r + L) / D)); let s = 0;
      for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const x = (i + .5) * D - L - cx, y = (j + .5) * D - L - cy, w = 1 - (x * x + y * y) / (r * r); if (w > 0) s += w; }
      if (!s) return; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const x = (i + .5) * D - L - cx, y = (j + .5) * D - L - cy, w = 1 - (x * x + y * y) / (r * r), k = j * N + i; if (w > 0) this.h[k] = Math.max(this.g[k], this.h[k] + v * w / (s * D * D)); }
    }
    /* une passe d'avalanches : le sable tient jusqu'à 35°, puis glisse jusqu'à 29,5° */
    couler() {
      const { h, g, bouge, vif } = this, av = (this.sens = (this.sens + 1) & 3), dx = av & 1 ? -1 : 1, dy = av & 2 ? -1 : 1, o = this.sens * 2;
      for (let jj = 1; jj < N - 1; jj++) { const j = dy > 0 ? jj : N - 1 - jj; for (let ii = 1; ii < N - 1; ii++) { const k = j * N + (dx > 0 ? ii : N - 1 - ii); if (!dans[k]) continue; let prof = h[k] - g[k]; if (prof < 1e-4) { bouge[k] = 0; continue; }
        let parti = 0; const seuil = (bouge[k] ? TR : TS) * RUG[k], tr = TR * RUG[k];
        for (let q = 0; q < 8; q++) { const s = (q + o) & 7, l = LOIN[s], v = k + SAUT[s]; if (!dans[v] || rho[v] > large) continue; const e = h[k] - h[v]; if (e > seuil * l) { const m = Math.min(prof, (e - tr * l) * .22); if (m > 2e-5) { h[k] -= m; h[v] += m; prof -= m; parti += m; bouge[v] = 3; vif[v] = Math.min(1, vif[v] + m * 45); } } }
        if (parti) { bouge[k] = 3; vif[k] = Math.min(1, vif[k] + parti * 45); } else if (bouge[k]) bouge[k]--; } }
      /* arrondit ce qui vient de bouger : un cône, pas une pyramide */
      for (let j = 2; j < N - 2; j++) for (let i = 2; i < N - 2; i++) { const k = j * N + i; if (!bouge[k] || rho[k] > large - 2 * D || h[k] - g[k] < .03) continue; if (h[k - 1] - g[k - 1] > .02 && h[k + 1] - g[k + 1] > .02 && h[k - N] - g[k - N] > .02 && h[k + N] - g[k + N] > .02) { const c = ((h[k - 1] + h[k + 1] + h[k - N] + h[k + N]) / 4 - h[k]) * .16; h[k] += c; h[k - 1] -= c / 4; h[k + 1] -= c / 4; h[k - N] -= c / 4; h[k + N] -= c / 4; } }
    }
    calmer(dt) { const f = Math.exp(-dt / .45); for (let k = 0; k < N * N; k++) this.vif[k] *= f; }
    /* tire le relief vers un tertre (rêve : le sable aspiré se dresse) */
    dresser(moyen, dt) { const a = 1 - Math.exp(-dt / 1.6); for (let k = 0; k < N * N; k++) { const r = rho[k]; if (r > large) continue; const b = .62 * Math.exp(-r * r / 1.1) + .05 * Math.sin(r * 9 - this.phase) * Math.exp(-r) - .16; this.h[k] += (Math.max(this.g[k], moyen + b) - this.h[k]) * a; } this.phase = (this.phase || 0) + dt * 2.2; }
    centre() { const c = N / 2; return (this.h[c * N + c] + this.h[(c - 1) * N + c] + this.h[c * N + c - 1] + this.h[(c - 1) * N + c - 1]) / 4; }
    /* texture : hauteur au-dessus du niveau moyen, vivacité ; hors du verre, on prolonge ; là où il n'y a pas de sable, la surface passe derrière le verre */
    remplir(ref) {
      const { tex, h, g, vif } = this; for (let k = 0; k < N * N; k++) { const v = VERS[k]; tex[2 * k] = (h[k] - g[k] < 2e-3 ? (h[v] - g[v] < 2e-3 ? g[v] - .05 : Math.min(h[v], g[k]) - .03) : h[k]) - ref; tex[2 * k + 1] = vif[k]; }
      for (const [k, q, a, b, c, d] of DEHORS) { tex[2 * k] = Math.min(tex[2 * q] * a + tex[2 * q + 2] * b + tex[2 * q + 2 * N] * c + tex[2 * q + 2 * N + 2] * d, 9); tex[2 * k + 1] = vif[q]; } return tex;
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MR;
})(typeof window !== 'undefined' ? window : globalThis);

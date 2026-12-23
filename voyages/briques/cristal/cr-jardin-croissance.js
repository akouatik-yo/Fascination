/* Le Cristal · le jardin, le calcul (sans dessin) : un verre d'eau saturée, un germe au bout d'un fil.
   - La forme vient de la maille. Sulfate de cuivre pentahydraté, triclinique : a 6,122, b 10,722, c 5,968 Å, α 82,35°,
     β 107,33°, γ 102,60° (Bacon et Titterton, Z. Kristallogr. 141, 330, 1975). Loi de Bravais, Friedel, Donnay et Harker : une face avance
     d'autant plus vite que ses plans d'atomes sont serrés. Pour l'alun (octaèdre) et le sel (cube), cubiques, on prend
     l'allure observée.
   - L'eau s'évapore : la solution se concentre, la matière en trop va sur les cristaux (croissance selon la sursaturation et
     la surface offerte), au fond (nouveaux germes si on force) et en liseré sur le verre. Bilan de matière tenu.
   Un jour vaut une trentaine de secondes. */
(function (CR) {
  'use strict';
  const R = Math.PI / 180;
  const SELS = {
    cuivre: { nom: 'Sulfate de cuivre', maille: [6.122, 10.722, 5.968, 82.35 * R, 107.33 * R, 102.6 * R], faces: 7, indice: 1.53, solu: (T) => 0.23 + 0.0062 * (T - 0), rho: 2.29,
      absorb: [8.5, 2.5, 0.30], eau: [0.95, 0.24, 0.03] },
    alun: { nom: 'Alun', formes: [[1, 1, 1, 1], [1, 0, 0, 1.52], [1, 1, 0, 1.36]], indice: 1.456, solu: (T) => 0.055 + 0.0032 * T, rho: 1.76, absorb: [0.10, 0.06, 0.05], eau: [0.02, 0.01, 0.005] },
    sel: { nom: 'Sel', formes: [[1, 0, 0, 1]], indice: 1.544, solu: (T) => 0.357 + 0.0001 * T, rho: 2.17, absorb: [0.10, 0.06, 0.05], eau: [0.02, 0.01, 0.005] }
  };
  /* faces → [[nx, ny, nz, distance relative]], paires opposées comprises */
  function habit(sel) {
    const s = SELS[sel], o = [];
    if (s.formes) {
      for (const [h, k, l, d] of s.formes) {
        const vus = new Set();
        for (const p of [[h, k, l], [k, l, h], [l, h, k], [h, l, k], [k, h, l], [l, k, h]]) for (let m = 0; m < 8; m++) {
          const v = [p[0] * (m & 1 ? -1 : 1), p[1] * (m & 2 ? -1 : 1), p[2] * (m & 4 ? -1 : 1)].map((x) => x + 0), cle = v.join();
          if (vus.has(cle)) continue; vus.add(cle); const n = Math.hypot(...v); o.push([v[0] / n, v[1] / n, v[2] / n, d]);
        }
      }
      return o;
    }
    const [a, b, c, al, be, ga] = s.maille, cg = Math.cos(ga), sg = Math.sin(ga), cx = Math.cos(be), cy = (Math.cos(al) - cx * cg) / sg, cz = Math.sqrt(1 - cx * cx - cy * cy);
    const A = [a, 0, 0], B = [b * cg, b * sg, 0], C = [c * cx, c * cy, c * cz];
    const croix = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const V = A[0] * (B[1] * C[2] - B[2] * C[1]), r = [croix(B, C), croix(C, A), croix(A, B)].map((v) => v.map((x) => x / V)), l2 = [];
    for (let h = -2; h <= 2; h++) for (let k = -2; k <= 2; k++) for (let l = -2; l <= 2; l++) {
      if (!h && !k && !l) continue; if (h < 0 || (h === 0 && k < 0) || (h === 0 && k === 0 && l < 0)) continue;
      const g = (x, y) => { while (y) [x, y] = [y, x % y]; return Math.abs(x); }; if (g(g(h, k), l) !== 1) continue;
      const n = [0, 1, 2].map((i) => h * r[0][i] + k * r[1][i] + l * r[2][i]); l2.push([Math.hypot(...n), n]);
    }
    l2.sort((x, y) => x[0] - y[0]); const ref = l2[1][0];
    for (const [d, n] of l2.slice(0, s.faces)) for (const g of [1, -1]) o.push([g * n[0] / d, g * n[1] / d, g * n[2] / d, d / ref]);
    return o;
  }
  const FMAX = 26, CMAX = 12;

  class Verre {
    constructor(sel, graine) {
      this.sel = sel; this.graine = graine >>> 0; const S = SELS[sel], al = CR.noyau.alea(this.graine);
      this.S = S; this.T = 18; this.jour = 0; this.niveau0 = 2.05; this.niveau = 2.05; this.evap = 1; this.hab = habit(sel);
      this.dissous = S.solu(this.T) * 1.02 * this.volume(); this.lisere = 0; this.cristaux = []; this.version = 0; this.sursat = 0.02;
      const B = CR.bismuth, un = (pos, t, r, fond) => {
        const q = B.qMul(B.qAxe([al() - 0.5, al() - 0.5, al() - 0.5], al() * 6.28), [0, 0, 0, 1]);
        const plans = this.hab.map((f) => [f[0], f[1], f[2], f[3] * (sel === 'cuivre' ? 0.74 + 0.5 * al() : 0.93 + 0.14 * al())]);
        this.cristaux.push({ pos, M: B.rot(q), plans, t, vit: r, fond });
      };
      const c = [0, 0.98, 0];
      if (sel === 'cuivre') {
        un(c.slice(), 0.10, 1, false);
        for (let i = 0; i < 5; i++) { const a = i * 1.26 + al() * 0.6, e = (al() - 0.45) * 1.7; un([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], 0.05, 0.36 + 0.3 * al(), false); this.cristaux[i + 1].lie = 0.82 + 0.3 * al(); }
      } else un(c.slice(), 0.12, 1, false);
      for (let i = 0; i < 5; i++) { const a = al() * 6.28, r = 0.25 + 0.5 * Math.sqrt(al()); un([Math.cos(a) * r, 0.17, Math.sin(a) * r], 0.012, 0.16 + 0.14 * al(), true); }
    }
    volume() { return Math.PI * 0.92 * 0.92 * (this.niveau - 0.14); }
    /* dj : jours écoulés */
    avancer(dj) {
      const S = this.S;
      while (dj > 1e-6) {
        const p = Math.min(0.02, dj); dj -= p; this.jour += p;
        const bas = 1.25; this.niveau -= p * 0.055 * this.evap * Math.max(0.35, 1 + (this.T - 18) * 0.05) * (this.niveau > bas ? 1 : 0);
        const V = this.volume(), eq = S.solu(this.T); this.sursat = this.dissous / V / eq - 1;
        let pris = 0; const v = 0.75 * this.sursat * (1 + 0.04 * (this.T - 18));
        for (const c of this.cristaux) { const dt = p * v * 3.2 * c.vit, t = Math.max(0.004, c.t + dt); pris += 3.0 * (t * t * t - c.t * c.t * c.t) * S.rho * 0.4; c.t = t; }
        const l = Math.max(0, this.sursat) * p * 0.05; this.lisere = Math.min(1, this.lisere + l * 6 + p * 0.05); this.dissous -= pris;
      }
      this.version++;
    }
    /* plans en repère monde, à la file : [nx, ny, nz, d] × FMAX par cristal ; boules englobantes */
    plans(P, S) {
      const m = this.cristaux[0], n = Math.min(CMAX, this.cristaux.length);
      for (let i = 0; i < n; i++) {
        const c = this.cristaux[i], pos = c.lie ? [0, 1, 2].map((k) => m.pos[k] + c.pos[k] * m.t * c.lie) : c.pos; let r = 0;
        for (let f = 0; f < FMAX; f++) {
          const q = c.plans[f], j = (i * FMAX + f) * 4;
          if (!q) { P[j] = 0; P[j + 1] = 1; P[j + 2] = 0; P[j + 3] = 1e3; continue; }
          const w = [0, 1, 2].map((k) => q[0] * c.M[0][k] + q[1] * c.M[1][k] + q[2] * c.M[2][k]), d = q[3] * c.t;
          P[j] = w[0]; P[j + 1] = w[1]; P[j + 2] = w[2]; P[j + 3] = d + w[0] * pos[0] + w[1] * pos[1] + w[2] * pos[2]; r = Math.max(r, d);
        }
        S[i * 4] = pos[0]; S[i * 4 + 1] = pos[1]; S[i * 4 + 2] = pos[2]; S[i * 4 + 3] = r * 1.75;
      }
      return n;
    }
    etat() { return { sel: this.sel, graine: this.graine, jour: this.jour, niveau: this.niveau, T: this.T, evap: this.evap, dissous: this.dissous, lisere: this.lisere, t: this.cristaux.map((c) => +c.t.toFixed(5)) }; }
    static de(e) { const v = new Verre(e.sel || 'cuivre', e.graine || 1); for (const k of ['jour', 'niveau', 'T', 'evap', 'dissous', 'lisere']) if (typeof e[k] === 'number') v[k] = e[k]; (e.t || []).forEach((t, i) => { if (v.cristaux[i]) v.cristaux[i].t = t; }); return v; }
  }
  CR.jardinCroissance = { SELS, habit, Verre, FMAX, CMAX };
})(typeof window !== 'undefined' ? window.CR : globalThis.CR);

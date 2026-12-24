/* Le Cristal · le jardin, le calcul (sans dessin) : un verre d'eau saturée, un germe au bout d'un fil.
   - La forme vient de la maille. Sulfate de cuivre pentahydraté, triclinique : a 6,141, b 10,736, c 5,986 Å, α 82,27°,
     β 107,43°, γ 102,67° (G. E. Bacon et D. H. Titterton, Z. Kristallogr. 141, 330-341, 1975, valeurs relevées dans la base
     de structures de l'American Mineralogist). Loi de Bravais, Friedel, Donnay et Harker : une face avance d'autant plus vite
     que ses plans d'atomes sont serrés. Pour l'alun (octaèdre) et le sel (cube), cubiques, on prend l'allure observée.
   - L'eau s'évapore : la solution se concentre, la matière en trop va sur les cristaux et en liseré sur le verre. Le sel qui
     pousse trop vite se creuse en trémie : ses arêtes, mieux nourries, devancent le milieu des faces.
   Solubilités et vitesses approchées, réglées pour qu'un jour vaille une trentaine de secondes. */
(function (CR) {
  'use strict';
  const R = Math.PI / 180;
  const SELS = {
    cuivre: { nom: 'Sulfate de cuivre', maille: [6.141, 10.736, 5.986, 82.27 * R, 107.43 * R, 102.67 * R], faces: 7, indice: 1.53, solu: (T) => 0.23 + 0.0062 * T, rho: 2.29, absorb: [6.2, 1.75, 0.20], eau: [0.95, 0.24, 0.03], evap: 1, lune: [0.75, 0.86, 1.0] },
    alun: { nom: 'Alun', formes: [[1, 1, 1, 1], [1, 0, 0, 1.52], [1, 1, 0, 1.36]], indice: 1.456, solu: (T) => 0.055 + 0.0032 * T, rho: 1.76, absorb: [0.10, 0.05, 0.05], eau: [0.02, 0.01, 0.005], evap: 1, lune: [1, 1, 1] },
    sel: { nom: 'Sel', formes: [[1, 0, 0, 1]], indice: 1.544, solu: (T) => 0.357 + 0.0001 * T, rho: 2.17, absorb: [0.12, 0.07, 0.05], eau: [0.02, 0.01, 0.005], evap: 1.4, tremie: true, lune: [1, 1, 1] }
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
  const FMAX = 26, CMAX = 14, FOND = 0.13;

  class Verre {
    constructor(sel, graine) {
      this.sel = sel; this.graine = graine >>> 0; const S = SELS[sel]; this.al = CR.noyau.alea(this.graine);
      this.S = S; this.T = 18; this.jour = 0; this.niveau0 = 2.05; this.niveau = 2.05; this.evap = 1; this.hab = habit(sel); this.creux = 0;
      this.dissous = S.solu(this.T) * 1.02 * this.volume(); this.lisere = 0; this.cristaux = []; this.version = 0; this.sursat = 0.02; this.semes = [];
      const al = this.al, m = [0, sel === 'cuivre' ? 1.02 : 1.0, 0];
      this.un(m, 0.10, 1, false);
      if (sel === 'cuivre') for (let i = 0; i < 5; i++) { const a = i * 1.26 + al() * 0.6, e = (al() - 0.45) * 1.7; this.un([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], 0.05, 0.36 + 0.3 * al(), false, 0.82 + 0.3 * al()); }
      else for (let i = 0; i < 2; i++) { const a = i * 2.6 + al() * 2; this.un([Math.cos(a), -0.45 + 0.7 * al(), Math.sin(a)], 0.04, 0.34 + 0.2 * al(), false, 0.85); }
      for (let i = 0; i < 5; i++) { const a = i * 1.257 + al() * 0.8, r = 0.34 + 0.36 * Math.sqrt(al()); this.un([Math.cos(a) * r, 0, Math.sin(a) * r], 0.03, 0.20 + 0.16 * al(), true); }
    }
    /* un cristal ; posé au fond, il repose sur sa plus grande face */
    un(pos, t, vit, fond, lie, y) {
      const al = this.al, B = CR.bismuth, plans = this.hab.map((f) => [f[0], f[1], f[2], f[3] * (this.sel === 'cuivre' ? 0.74 + 0.5 * al() : this.sel === 'sel' ? 0.86 + 0.28 * al() : 0.93 + 0.14 * al())]);
      let q = B.qAxe([al() - 0.5, al() - 0.5, al() - 0.5], al() * 6.28), bas = 0;
      if (this.sel === 'sel' && !fond) q = B.qMul(B.qAxe([1, 0, 0], 0.5 + 0.2 * al()), B.qAxe([0, 1, 0], 0.5 + 0.4 * al()));
      if (fond) { let k = 0; plans.forEach((p, i) => { if (p[3] < plans[k][3]) k = i; }); bas = plans[k][3]; const n = plans[k], ax = [n[2], 0, -n[0]], l = Math.hypot(...ax), an = Math.acos(Math.max(-1, Math.min(1, -n[1]))); q = B.qMul(B.qAxe([0, 1, 0], al() * 6.28), l < 1e-6 ? (n[1] < 0 ? [0, 0, 0, 1] : [1, 0, 0, 0]) : B.qAxe([-ax[0], 0, -ax[2]], an)); const M = B.rot(q), y1 = n[0] * M[0][1] + n[1] * M[1][1] + n[2] * M[2][1]; if (y1 > -0.99) { q = B.qMul(B.qAxe([ax[0], 0, ax[2]], an), [0, 0, 0, 1]); } }
      this.cristaux.push({ pos, q, M: B.rot(q), plans, t, vit, fond: !!fond, bas, lie, y: y || 0, vy: 0 });
      return this.cristaux[this.cristaux.length - 1];
    }
    /* un doigt sème : le germe tombe lentement, puis pousse là où il s'est posé */
    semer(x, y, z) {
      const r = Math.hypot(x, z), k = Math.min(1, 0.72 / Math.max(r, 1e-6)); if (this.cristaux.length >= CMAX) { const i = this.cristaux.findIndex((c) => c.fond); if (i < 0) return false; this.cristaux.splice(i, 1); }
      this.semes.push([x * k, z * k]); this.un([x * k, 0, z * k], 0.035, 0.5 + 0.2 * this.al(), true, undefined, Math.max(0, Math.min(this.niveau, y) - FOND - 0.05)); this.version++; return true;
    }
    volume() { return Math.PI * 0.92 * 0.92 * (this.niveau - 0.14); }
    /* chute des germes, en secondes réelles */
    tomber(dt) { let bouge = false; for (const c of this.cristaux) if (c.y > 0) { c.y = Math.max(0, c.y - dt * 0.55); bouge = true; } return bouge; }
    /* dj : jours écoulés */
    avancer(dj) {
      const S = this.S;
      while (dj > 1e-6) {
        const p = Math.min(0.02, dj); dj -= p; this.jour += p;
        this.niveau -= p * 0.055 * this.evap * S.evap * Math.max(0.35, 1 + (this.T - 18) * 0.05) * Math.max(0, Math.min(1, (this.niveau - 1.42) / 0.12));
        const V = this.volume(), eq = S.solu(this.T); this.sursat = this.dissous / V / eq - 1;
        let pris = 0; const v = 0.75 * this.sursat * (1 + 0.04 * (this.T - 18));
        for (const c of this.cristaux) { const max = S.tremie ? (c.lie || c.fond ? 0.20 : 0.37) : c.lie || c.fond ? 0.30 : 0.50, dt = p * v * 3.2 * c.vit * Math.max(0, 1 - Math.pow(c.t / max, 4)), t = Math.max(0.004, c.t + dt); pris += 3.0 * (t * t * t - c.t * c.t * c.t) * S.rho * 0.4; c.t = t; }
        const vide = this.niveau < 1.46 ? 1 : 0; this.creux += (Math.min(1, Math.max(0, this.sursat) * 22) - this.creux) * p * 0.35 * Math.min(1, Math.max(0, this.sursat) * 40);
        this.lisere = Math.min(1, this.lisere + Math.max(0, this.sursat) * p * 0.3 + p * 0.05); this.dissous = vide ? Math.min(this.dissous - pris, V * eq * 1.01) : this.dissous - pris;
      }
      this.version++;
    }
    /* plans en repère monde, à la file : [nx, ny, nz, d] × FMAX par cristal, puis la boule [x, y, z, r], puis ses axes et sa taille.
       P : Float32Array de CMAX × (FMAX + 4) × 4 */
    plans(P) {
      const m = this.cristaux[0], n = Math.min(CMAX, this.cristaux.length), L = FMAX + 4;
      for (let i = 0; i < n; i++) {
        const c = this.cristaux[i], pos = c.lie ? [0, 1, 2].map((k) => m.pos[k] + c.pos[k] * m.t * c.lie) : c.fond ? [c.pos[0], FOND + 0.002 + c.bas * c.t + c.y, c.pos[2]] : c.pos; let r = 0; c.la = pos;
        for (let f = 0; f < FMAX; f++) {
          const q = c.plans[f], j = (i * L + f) * 4; if (!q) { P[j] = 0; P[j + 1] = 1; P[j + 2] = 0; P[j + 3] = 1e3; continue; }
          const w = [0, 1, 2].map((k) => q[0] * c.M[0][k] + q[1] * c.M[1][k] + q[2] * c.M[2][k]), d = q[3] * c.t;
          P[j] = w[0]; P[j + 1] = w[1]; P[j + 2] = w[2]; P[j + 3] = d + w[0] * pos[0] + w[1] * pos[1] + w[2] * pos[2]; r = Math.max(r, d);
        }
        const j = (i * L + FMAX) * 4, D = this.sel === 'sel' ? [0, 1, 2].map((a) => c.t * Math.max(...c.plans.filter((p) => Math.abs(p[a]) > 0.9).map((p) => p[3]))) : [c.t, c.t, c.t];
        P[j] = pos[0]; P[j + 1] = pos[1]; P[j + 2] = pos[2]; P[j + 3] = r * 1.75;
        for (let a = 0; a < 3; a++) { P[j + 4 + a * 4] = c.M[a][0]; P[j + 5 + a * 4] = c.M[a][1]; P[j + 6 + a * 4] = c.M[a][2]; P[j + 7 + a * 4] = D[a]; }
      }
      return n;
    }
    etat() { return { sel: this.sel, graine: this.graine, jour: this.jour, niveau: this.niveau, T: this.T, evap: this.evap, dissous: this.dissous, lisere: this.lisere, creux: this.creux, cris: this.cristaux.map((c) => ({ pos: c.pos, q: c.q, d: c.plans.map((p) => +p[3].toFixed(4)), t: +c.t.toFixed(5), vit: c.vit, fond: c.fond, bas: c.bas, lie: c.lie })) }; }
    static de(e) {
      const v = new Verre(SELS[e.sel] ? e.sel : 'cuivre', e.graine || 1); for (const k of ['jour', 'niveau', 'T', 'evap', 'dissous', 'lisere', 'creux']) if (typeof e[k] === 'number') v[k] = e[k];
      if (Array.isArray(e.cris) && e.cris.length) v.cristaux = e.cris.slice(0, CMAX).map((c) => ({ pos: c.pos.slice(), q: c.q, M: CR.bismuth.rot(c.q), plans: v.hab.map((f, i) => [f[0], f[1], f[2], c.d[i] || f[3]]), t: c.t, vit: c.vit, fond: c.fond, bas: c.bas, lie: c.lie, y: 0, vy: 0 }));
      return v;
    }
  }
  CR.jardinCroissance = { SELS, habit, Verre, FMAX, CMAX, FOND };
})(typeof window !== 'undefined' ? window.CR : globalThis.CR);

/* bu-mousse.js — la ville de savon : un graphe de cellules à parois PARTAGÉES, sans aucun dessin.
   Unités : centimètres, secondes. y vers le haut. Essayable dans Node.
   Sommets (jonctions, 3 parois), parois (ligne de 2 à 8 points, cellule à gauche g et à droite d),
   cellules (identité stable, aire visée a0). -1 = le dehors (bord en superellipse).
   Dynamique visqueuse : tension le long de la paroi + différence de pression ; les 120° en sortent seuls. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};

  function hasard(graine) {
    let s = (graine >>> 0) || 1;
    return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const REG = { pas: 1 / 120, mobilite: 16, tension: 1, raideur: 5, seg: 0.55, court: 0.30, grossissement: 0, aireMin: 0.35, aireRef: 4, exposant: 24 };
  const PMAX = 56;
  /* 2 à 8 points ; les très longues parois (grandes places, bord) en prennent davantage */

  class Mousse {
    constructor(opt) {
      opt = opt || {};
      this.reg = Object.assign({}, REG, opt.reglages);
      this.a = opt.a || 34; this.b = opt.b || 22;       // demi-axes du bord
      this.S = []; this.P = []; this.C = [];
      this.ruelle = opt.ruelle || null;                 // { x, ampli, onde, phase, demi } : deux fils sinueux
      this.disparues = {};                              // identité -> comment elle a disparu
      this.libS = []; this.libP = [];
      this.temps = 0; this.reste = 0; this.evenements = [];
      this.version = 0;                                  // change à chaque retouche du graphe
    }
    /* ---------- construction : Voronoï découpé dans le bord (et, s'il y a une ruelle, dans chaque quartier) ---------- */
    rayonBord(t) {
      const n = this.reg.exposant;
      return Math.pow(Math.pow(Math.abs(Math.cos(t) / this.a), n) + Math.pow(Math.abs(Math.sin(t) / this.b), n), -1 / n);
    }
    rive(y, cote) { const r = this.ruelle; return r.x + r.ampli * Math.sin(y * r.onde + r.phase) + (cote === 2 ? -r.demi : r.demi); }
    _domaines() {
      const arc = (t0, t1, out) => {
        const n = Math.ceil((t1 - t0) / (Math.PI / 200));
        for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * i / n, k = this.rayonBord(t); out.push({ x: Math.cos(t) * k, y: Math.sin(t) * k, l: -1 }); }
      };
      if (!this.ruelle) { const out = []; arc(0, Math.PI * 2, out); return [{ poly: out, dedans: () => true }]; }
      const bout = (cote, signe) => {                     // hauteur où la rive rencontre le bord
        let lo = 0, hi = this.b;
        for (let i = 0; i < 50; i++) {
          const m = (lo + hi) / 2, x = this.rive(signe * m, cote);
          if (Math.hypot(x, m) < this.rayonBord(Math.atan2(signe * m, x))) lo = m; else hi = m;
        }
        return signe * lo;
      };
      return [2, 4].map(cote => {
        const bas = bout(cote, -1), haut = bout(cote, 1), out = [];
        const tb = Math.atan2(bas, this.rive(bas, cote)), th = Math.atan2(haut, this.rive(haut, cote));
        const n = 90, etiq = cote === 2 ? -2 : -3;
        if (cote === 2) {
          for (let i = 0; i < n; i++) { const y = bas + (haut - bas) * i / n; out.push({ x: this.rive(y, cote), y, l: etiq }); }
          arc(th, tb + 2 * Math.PI, out);
        } else {
          for (let i = 0; i < n; i++) { const y = haut + (bas - haut) * i / n; out.push({ x: this.rive(y, cote), y, l: etiq }); }
          arc(tb, th, out);
        }
        return { poly: out, dedans: g => cote === 2 ? g.x < this.rive(g.y, cote) : g.x > this.rive(g.y, cote) };
      });
    }
    static voronoi(germes, opt) {
      const m = new Mousse(opt);
      const domaines = m._domaines();
      const dom = germes.map(g => domaines.findIndex(d => d.dedans(g)));
      const n = germes.length, polys = [];
      for (let i = 0; i < n; i++) {
        const g = germes[i];
        const voisins = germes.map((h, j) => [j, (h.x - g.x) ** 2 + (h.y - g.y) ** 2]).filter(v => v[0] !== i && dom[v[0]] === dom[i]).sort((u, v) => u[1] - v[1]);
        let poly = domaines[dom[i]].poly;
        for (const [j, d2] of voisins) {
          let rmax = 0;
          for (const p of poly) rmax = Math.max(rmax, (p.x - g.x) ** 2 + (p.y - g.y) ** 2);
          if (d2 > 4 * rmax) break;
          const h = germes[j], nx = h.x - g.x, ny = h.y - g.y, c = (nx * (g.x + h.x) + ny * (g.y + h.y)) / 2;
          const out = [];
          for (let k = 0; k < poly.length; k++) {
            const p = poly[k], q = poly[(k + 1) % poly.length];
            const dp = nx * p.x + ny * p.y - c, dq = nx * q.x + ny * q.y - c;
            if (dp <= 0) out.push(p);
            if ((dp <= 0) !== (dq <= 0)) {
              const t = dp / (dp - dq), x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
              out.push({ x, y, l: dp <= 0 ? j : p.l });
            }
          }
          poly = out;
        }
        polys.push(poly);
      }
      const sommets = new Map();
      const sommet = (i, l1, l2, p) => {
        const cle = [i, l1, l2].sort((u, v) => u - v).join(',');
        let s = sommets.get(cle);
        if (s === undefined) { s = m._sommet(p.x, p.y); sommets.set(cle, s); }
        return s;
      };
      for (let i = 0; i < n; i++) m.C.push({ id: i, a0: 0, aire: 0, p: 0, par: new Set(), mort: 0, germe: germes[i] });
      for (let i = 0; i < n; i++) {
        const poly = polys[i], N = poly.length;
        const debuts = [];
        for (let k = 0; k < N; k++) if (poly[k].l !== poly[(k + N - 1) % N].l) debuts.push(k);
        for (let d = 0; d < debuts.length; d++) {
          const k0 = debuts[d], k1 = debuts[(d + 1) % debuts.length], l = poly[k0].l;
          if (l >= 0 && l < i) continue;
          const avant = poly[(k0 + N - 1) % N].l, apres = poly[k1].l;
          const pts = [];
          for (let k = k0; ; k = (k + 1) % N) { pts.push(poly[k].x, poly[k].y); if (k === k1) break; }
          const s0 = sommet(i, avant, l, poly[k0]), s1 = sommet(i, l, apres, poly[k1]);
          if (s0 === s1) continue;
          if (m.ruelle) m.S[s0].cote = m.S[s1].cote = dom[i] ? 4 : 2;
          if (avant < 0 && l < 0) { m.S[s0].fixe = true; m.C[i].coin = true; }
          if (apres < 0 && l < 0) { m.S[s1].fixe = true; m.C[i].coin = true; }
          m._paroi(s0, s1, i, l < 0 ? -1 : l, pts, l === -1 ? 1 : l === -2 ? 2 : l === -3 ? 4 : 0);
        }
      }
      for (const c of m.C) { c.a0 = m.aireDe(c.id); c.aire = c.a0; }
      for (let e = 0; e < m.P.length; e++) if (m.P[e]) m._remailler(e);
      return m;
    }
    _nseg(L) { const k = L / this.reg.seg; return Math.max(1, Math.min(PMAX - 1, Math.round(k < 7 ? k : Math.max(7, k / 2)))); }
    _sommet(x, y) {
      const id = this.libS.length ? this.libS.pop() : this.S.length;
      this.S[id] = { x, y, par: [], fx: 0, fy: 0, bord: 0, fixe: false, cote: 0 };
      return id;
    }
    _paroi(a, b, g, d, pts, rive) {
      const id = this.libP.length ? this.libP.pop() : this.P.length;
      const p = { a, b, g, d, q: new Float64Array(PMAX * 2), n: 2, f: new Float64Array(PMAX * 2), long: 0, repos: 0, rive: rive || 0 };
      this.P[id] = p;
      this.S[a].par.push(id); this.S[b].par.push(id);
      if (g >= 0) this.C[g].par.add(id);
      if (d >= 0) this.C[d].par.add(id);
      if (p.rive) { this.S[a].bord |= p.rive; this.S[b].bord |= p.rive; }
      this._poser(id, pts || [this.S[a].x, this.S[a].y, this.S[b].x, this.S[b].y]);
      return id;
    }
    /* repose une ligne quelconque (liste x,y) en points équidistants sur la paroi */
    _poser(e, src) {
      const p = this.P[e], N = src.length / 2;
      let L = 0; const cum = [0];
      for (let i = 1; i < N; i++) { L += Math.hypot(src[2 * i] - src[2 * i - 2], src[2 * i + 1] - src[2 * i - 1]); cum.push(L); }
      const ns = this._nseg(L);
      const q = p.q; let j = 1;
      for (let i = 0; i <= ns; i++) {
        const s = L * i / ns;
        while (j < N - 1 && cum[j] < s) j++;
        const t = (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1);
        q[2 * i] = src[2 * j - 2] + (src[2 * j] - src[2 * j - 2]) * t;
        q[2 * i + 1] = src[2 * j - 1] + (src[2 * j + 1] - src[2 * j - 1]) * t;
      }
      p.n = ns + 1; p.long = L;
      const A = this.S[p.a], B = this.S[p.b];
      q[0] = A.x; q[1] = A.y; q[2 * ns] = B.x; q[2 * ns + 1] = B.y;
      if (p.rive) for (let i = 1; i < ns; i++) this._auBord(q, 2 * i, p.rive);
    }
    _ligne(e) { const p = this.P[e]; return Array.from(p.q.subarray(0, 2 * p.n)); }
    _remailler(e) {
      const p = this.P[e], A = this.S[p.a], B = this.S[p.b];
      const l = this._ligne(e); l[0] = A.x; l[1] = A.y; l[l.length - 2] = B.x; l[l.length - 1] = B.y;
      this._poser(e, l);
    }
    /* ramène un point sur le bord (1) et/ou sur une rive (2, 4), PERPENDICULAIREMENT : sinon les bulles glissent sans fin */
    _surCadre(t, i, seulementDehors) {
      const n = this.reg.exposant, u = t[i] / this.a, v = t[i + 1] / this.b;
      const au = Math.abs(u), av = Math.abs(v), m = Math.max(au, av);
      if (m < 1e-9) return;
      const s = Math.pow(au / m, n) + Math.pow(av / m, n), G = m * Math.pow(s, 1 / n);
      if (seulementDehors && G <= 0.999) return;
      const k = Math.pow(s, 1 / n - 1);
      const gx = Math.sign(u) * Math.pow(au / m, n - 1) * k / this.a, gy = Math.sign(v) * Math.pow(av / m, n - 1) * k / this.b;
      const d = (G - (seulementDehors ? 0.999 : 1)) / (gx * gx + gy * gy || 1);
      t[i] -= d * gx; t[i + 1] -= d * gy;
    }
    _auBord(t, i, m) {
      for (let k = 0; k < (m === 1 ? 2 : m === 2 || m === 4 ? 1 : 4); k++) {
        if (m & 6) {
          const r = this.ruelle, cote = m & 2 ? 2 : 4, F = t[i] - this.rive(t[i + 1], cote), p = -r.ampli * r.onde * Math.cos(t[i + 1] * r.onde + r.phase);
          const d = F / (1 + p * p); t[i] -= d; t[i + 1] -= d * p;
        }
        if (m & 1) this._surCadre(t, i, false);
      }
      if (!(m & 1)) this._dedans(t, i);                 // un point d'une rive ne passe pas sous le cadre
    }
    /* les deux fils de la ruelle arrêtent tout : rien d'un quartier ne passe dans l'autre, ni au-delà d'un angle */
    _rive(t, i, cote) {
      const r = this.ruelle;
      if (!cote || Math.abs(t[i] - r.x) > r.ampli + r.demi + 0.5) return false;
      const F = t[i] - this.rive(t[i + 1], cote);
      if (cote === 2 ? F <= 0 : F >= 0) return false;
      const p = -r.ampli * r.onde * Math.cos(t[i + 1] * r.onde + r.phase), d = F / (1 + p * p);
      t[i] -= d; t[i + 1] -= d * p; return true;
    }
    /* rien ne sort du cadre : une paroi bombée contre le bord s'y écrase */
    _dedans(t, i) {
      if (Math.abs(t[i]) < this.a * 0.86 && Math.abs(t[i + 1]) < this.b * 0.86) return;
      this._surCadre(t, i, true);
    }
    _sommetAuBord(s) { if (s.fixe || !s.bord) return; const t = [s.x, s.y]; this._auBord(t, 0, s.bord); s.x = t[0]; s.y = t[1]; }
    _retenir(s) {
      const t = Mousse._tmp; t[0] = s.x; t[1] = s.y;
      if (this._rive(t, 0, s.cote)) { if (s.bord & 1) this._surCadre(t, 0, false); s.x = t[0]; s.y = t[1]; }
    }
    _masque(i) { let m = 0; for (const e of this.S[i].par) m |= this.P[e].rive; return m; }
    /* ---------- mesures ---------- */
    _lacet(p) { const q = p.q; let s = 0; for (let i = 0; i < p.n - 1; i++) s += q[2 * i] * q[2 * i + 3] - q[2 * i + 2] * q[2 * i + 1]; return s / 2; }
    aireDe(c) { let s = 0; for (const e of this.C[c].par) { const p = this.P[e]; s += p.g === c ? this._lacet(p) : -this._lacet(p); } return s; }
    mesurer() {
      for (const c of this.C) if (c) c.aire = 0;
      for (const p of this.P) {
        if (!p) continue;
        const s = this._lacet(p);
        if (p.g >= 0) this.C[p.g].aire += s;
        if (p.d >= 0) this.C[p.d].aire -= s;
      }
    }
    cellules() { return this.C.filter(Boolean); }
    voisines(c) {
      const out = new Set();
      for (const e of this.C[c].par) { const p = this.P[e], o = p.g === c ? p.d : p.g; if (o >= 0) out.add(o); }
      return [...out];
    }
    /* contour ordonné, sens direct : {pts:[x,y,…], sommets:[indices des points de jonction], voisines:[…]} */
    contour(c) {
      const restes = [...this.C[c].par];
      const depart = new Map();
      for (const e of restes) { const p = this.P[e]; depart.set(p.g === c ? p.a : p.b, e); }
      const pts = [], som = [], vois = [];
      let e = restes[0]; if (e === undefined) return { pts, sommets: som, voisines: vois };
      for (let k = 0; k < restes.length; k++) {
        const p = this.P[e], sens = p.g === c;
        som.push(pts.length / 2); vois.push(sens ? p.d : p.g);
        for (let i = 0; i < p.n - 1; i++) { const j = sens ? i : p.n - 1 - i; pts.push(p.q[2 * j], p.q[2 * j + 1]); }
        e = depart.get(sens ? p.b : p.a);
        if (e === undefined) break;
      }
      return { pts, sommets: som, voisines: vois };
    }
    centre(c) {
      let x = 0, y = 0, w = 0;
      for (const e of this.C[c].par) {
        const p = this.P[e], s = p.g === c ? 1 : -1, q = p.q;
        for (let i = 0; i < p.n - 1; i++) {
          const cr = s * (q[2 * i] * q[2 * i + 3] - q[2 * i + 2] * q[2 * i + 1]);
          w += cr; x += (q[2 * i] + q[2 * i + 2]) * cr; y += (q[2 * i + 1] + q[2 * i + 3]) * cr;
        }
      }
      return w ? { x: x / (3 * w), y: y / (3 * w) } : { x: 0, y: 0 };
    }
    celluleEn(x, y) {
      for (const c of this.C) {
        if (!c) continue;
        let dedans = false;
        for (const e of c.par) {
          const p = this.P[e], q = p.q;
          for (let i = 0; i < p.n - 1; i++) {
            const y0 = q[2 * i + 1], y1 = q[2 * i + 3];
            if ((y0 > y) !== (y1 > y) && x < q[2 * i] + (q[2 * i + 2] - q[2 * i]) * (y - y0) / (y1 - y0)) dedans = !dedans;
          }
        }
        if (dedans) return c.id;
      }
      return -1;
    }
    distanceParoi(e, x, y) {
      const p = this.P[e], q = p.q; let bd = 1e18;
      for (let i = 0; i < p.n - 1; i++) {
        const ax = q[2 * i], ay = q[2 * i + 1], dx = q[2 * i + 2] - ax, dy = q[2 * i + 3] - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        bd = Math.min(bd, (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2);
      }
      return Math.sqrt(bd);
    }
    paroiProche(x, y, rayon) {
      let best = -1, bd = rayon;
      this.P.forEach((p, e) => {
        if (!p || p.g < 0 || p.d < 0) return;
        const d = this.distanceParoi(e, x, y);
        if (d < bd) { bd = d; best = e; }
      });
      return best;
    }
    sommetProche(x, y) {
      let best = -1, bd = 1e18;
      this.S.forEach((s, i) => { if (!s || s.bord) return; const d = (s.x - x) ** 2 + (s.y - y) ** 2; if (d < bd) { bd = d; best = i; } });
      return best;
    }
    /* ---------- dynamique (pas fixe) ---------- */
    avancer(dt) {
      this.reste = Math.min(this.reste + dt, 12 * this.reg.pas);
      let n = 0;
      while (this.reste >= this.reg.pas - 1e-9) { this.pas(); this.reste -= this.reg.pas; n++; }
      return n;
    }
    pas() {
      const R = this.reg, h = R.pas, S = this.S, P = this.P, C = this.C;
      this.temps += h;
      this._mourants(h);
      this.mesurer();
      for (const c of C) if (c) c.p = R.raideur * (c.a0 - c.aire) / Math.max(c.a0, R.aireRef);
      for (const s of S) if (s) { s.fx = 0; s.fy = 0; }
      const T = R.tension;
      for (const p of P) {
        if (!p) continue;
        const q = p.q, f = p.f, n = p.n;
        f.fill(0);
        const bord = p.g < 0 || p.d < 0;
        /* px, py : poussée par tronçon, de la cellule la plus comprimée vers l'autre */
        const dp = bord ? (p.g >= 0 ? C[p.g].p : -C[p.d].p) : C[p.g].p - C[p.d].p;
        const t = bord ? 0 : T;
        for (let i = 0; i < n - 1; i++) {
          const k = 2 * i;
          const dx = q[k + 2] - q[k], dy = q[k + 3] - q[k + 1], l = Math.sqrt(dx * dx + dy * dy) || 1e-9;
          const ux = dx / l * t, uy = dy / l * t, px = dp * dy / 2, py = -dp * dx / 2;
          f[k] += ux + px; f[k + 1] += uy + py;
          f[k + 2] += -ux + px; f[k + 3] += -uy + py;
        }
        const A = S[p.a], B = S[p.b];
        A.fx += f[0]; A.fy += f[1]; B.fx += f[2 * n - 2]; B.fy += f[2 * n - 1];
      }
      const M = R.mobilite * h, max = R.court * 0.25;
      for (const s of S) {
        if (!s || s.fixe) continue;
        let dx = s.fx * M * 0.8, dy = s.fy * M * 0.8;
        const d = Math.hypot(dx, dy); if (d > max) { dx *= max / d; dy *= max / d; }
        s.x += dx; s.y += dy;
        if (s.bord) this._sommetAuBord(s);
        else { const t = Mousse._tmp; t[0] = s.x; t[1] = s.y; this._dedans(t, 0); s.x = t[0]; s.y = t[1]; }
        if (s.cote) this._retenir(s);
      }
      for (let e = 0; e < P.length; e++) {
        const p = P[e]; if (!p) continue;
        const q = p.q, f = p.f, n = p.n;
        for (let i = 1; i < n - 1; i++) {
          let dx = f[2 * i] * M, dy = f[2 * i + 1] * M;
          const d = Math.sqrt(dx * dx + dy * dy); if (d > max) { dx *= max / d; dy *= max / d; }
          q[2 * i] += dx; q[2 * i + 1] += dy;
        }
        this._retendre(e);
      }
      if (R.grossissement > 0) this._gaz(h);
      this._topologie();
    }
    /* remet les points d'une paroi à intervalles égaux (le glissement le long de la paroi est libre) */
    _retendre(e) {
      const p = this.P[e], q = p.q, n = p.n, A = this.S[p.a], B = this.S[p.b];
      q[0] = A.x; q[1] = A.y; q[2 * n - 2] = B.x; q[2 * n - 1] = B.y;
      let L = 0; const c = Mousse._cum, t = Mousse._tmp;
      c[0] = 0;
      for (let i = 1; i < n; i++) { const dx = q[2 * i] - q[2 * i - 2], dy = q[2 * i + 1] - q[2 * i - 1]; L += Math.sqrt(dx * dx + dy * dy); c[i] = L; }
      p.long = L;
      const ns = this._nseg(L);
      if (ns + 1 !== n && (Math.abs(ns - n + 1) > 1 || Math.abs(L / this.reg.seg - (n - 1)) > 0.7)) { this._poser(e, this._ligne(e)); return; }
      for (let i = 0; i < 2 * n; i++) t[i] = q[i];
      let j = 1;
      for (let i = 1; i < n - 1; i++) {
        const s = L * i / (n - 1);
        while (j < n - 1 && c[j] < s) j++;
        const u = (s - c[j - 1]) / (c[j] - c[j - 1] || 1);
        q[2 * i] = t[2 * j - 2] + (t[2 * j] - t[2 * j - 2]) * u;
        q[2 * i + 1] = t[2 * j - 1] + (t[2 * j + 1] - t[2 * j - 1]) * u;
        if (p.rive) this._auBord(q, 2 * i, p.rive); else { this._dedans(q, 2 * i); if (A.cote) this._rive(q, 2 * i, A.cote); }
      }
    }
    /* le gaz traverse les parois, des petites vers les grandes (réglable, nul par défaut) */
    _gaz(h) {
      const C = this.C, g = this.reg.grossissement;
      for (const p of this.P) {
        if (!p || p.g < 0 || p.d < 0) continue;
        const G = C[p.g], D = C[p.d];
        if (G.mort || D.mort) continue;
        /* pression de Laplace ~ 1/rayon */
        const flux = g * h * p.long * (1 / Math.sqrt(Math.max(G.aire, 0.3)) - 1 / Math.sqrt(Math.max(D.aire, 0.3)));
        G.a0 -= flux; D.a0 += flux;
      }
      for (const c of C) if (c && !c.mort && c.a0 < this.reg.aireMin * 2) this.percer(c.id);
    }
    _mourants(h) {
      for (const c of this.C) {
        if (!c || !c.mort) continue;
        const perte = Math.min(c.a0, c.mort * h);
        if (perte <= 0) continue;
        let tot = 0; const parts = [];
        for (const e of c.par) { const p = this.P[e], o = p.g === c.id ? p.d : p.g; if (o >= 0 && !this.C[o].mort) { parts.push([o, p.long]); tot += p.long; } }
        if (!tot) continue;
        c.a0 -= perte;
        for (const [o, l] of parts) this.C[o].a0 += perte * l / tot;
      }
    }
    /* ---------- retouches du graphe ---------- */
    _topologie() {
      const court = this.reg.court;
      for (let e = 0; e < this.P.length; e++) {
        const p = this.P[e];
        /* une paroi qui vient de basculer doit devenir bien plus courte avant de rebasculer : pas de va-et-vient */
        if (p && this.temps >= p.repos && p.long < (p.rive || this.temps - p.repos < 3 && p.repos ? court * 0.35 : court)) this.t1(e);
      }
      for (const c of this.C) {
        if (!c) continue;
        /* une bulle d'angle ne peut ni basculer hors de son angle ni s'effacer : écrasée, sa paroi cède et la voisine l'absorbe */
        if (c.coin && c.aire < 1.2) { for (const e of [...c.par]) if (!this.P[e].rive && this.rompre(e) >= 0) break; continue; }
        const petite = c.aire < this.reg.aireMin || (c.mort && c.aire < 1.0);
        const k = c.par.size;
        if (k <= 2) { if (petite || k < 2 || c.aire < 1.2) this._effacer(c.id); continue; }
        if (!petite) continue;
        if (k === 3) this._effacer(c.id);
        else {
          const liste = [...c.par].sort((u, v) => this.P[u].long - this.P[v].long);
          /* une cellule qui se ferme, ou retournée, ne doit jamais rester coincée, même entre de longues parois */
          const toute = c.mort || c.aire <= 0;
          for (const e of liste) if ((toute || this.P[e].long < 1.4) && this.t1(e, true)) break;
        }
      }
    }
    _autres(s, e) { return this.S[s].par.filter(x => x !== e); }
    _autreCellule(p, c) { return p.g === c ? p.d : p.g; }
    _borde(e, c) { const p = this.P[e]; return p.g === c || p.d === c; }
    _adjacentes(c, d) {
      if (c < 0 || d < 0) return false;
      for (const e of this.C[c].par) if (this._borde(e, d)) return true;
      return false;
    }
    /* échange de voisins : la paroi e (entre G et D) disparaît, une paroi naît entre les deux cellules des bouts */
    t1(e, force) {
      const p = this.P[e]; if (!p) return false;
      const a = p.a, b = p.b, L = p.g, R = p.d, A = this.S[a], B = this.S[b];
      if (A.par.length !== 3 || B.par.length !== 3) return false;
      const ea = this._autres(a, e), eb = this._autres(b, e);
      if (ea.some(x => eb.includes(x))) return false;    // lentille : c'est l'affaire de l'effacement
      const e1 = ea.find(x => this._borde(x, L)), e2 = ea.find(x => x !== e1);
      const e3 = eb.find(x => this._borde(x, L)), e4 = eb.find(x => x !== e3);
      if (e1 === undefined || e3 === undefined || !this._borde(e2, R) || !this._borde(e4, R)) return false;
      const Cc = this._autreCellule(this.P[e1], L), Dd = this._autreCellule(this.P[e3], L);
      if (Cc === Dd || L === R) return false;
      if ((L >= 0 && this.C[L].par.size <= 2) || (R >= 0 && this.C[R].par.size <= 2)) return false;
      if (!force && this._adjacentes(Cc, Dd)) return false;
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      let dx = B.x - A.x, dy = B.y - A.y;
      const l = Math.hypot(dx, dy) || 1e-9; dx /= l; dy /= l;
      const h = this.reg.court * 0.75;
      const lignes = [e1, e2, e3, e4].map(x => this._ligne(x));
      const debuts = [this.P[e1].a === a, this.P[e2].a === a, this.P[e3].a === b, this.P[e4].a === b];
      A.x = mx - dy * h; A.y = my + dx * h; B.x = mx + dy * h; B.y = my - dx * h;
      const rive = Cc < 0 ? this.P[e1].rive : Dd < 0 ? this.P[e3].rive : 0;
      /* e2 passe de a à b, e3 passe de b à a */
      if (debuts[1]) this.P[e2].a = b; else this.P[e2].b = b;
      if (debuts[2]) this.P[e3].a = a; else this.P[e3].b = a;
      A.par = [e, e1, e3]; B.par = [e, e2, e4];
      if (L >= 0) this.C[L].par.delete(e);
      if (R >= 0) this.C[R].par.delete(e);
      p.g = Dd; p.d = Cc;
      if (Dd >= 0) this.C[Dd].par.add(e);
      if (Cc >= 0) this.C[Cc].par.add(e);
      p.repos = this.temps + (rive ? 0.4 : 0.15); p.rive = rive;
      A.bord = this._masque(a); B.bord = this._masque(b);
      this._sommetAuBord(A); this._sommetAuBord(B);
      this._poser(e, [A.x, A.y, B.x, B.y]);
      this._etirer(e1, lignes[0], debuts[0], A); this._etirer(e2, lignes[1], debuts[1], B);
      this._etirer(e3, lignes[2], debuts[2], A); this._etirer(e4, lignes[3], debuts[3], B);
      this.version++;
      this.evenements.push({ type: 't1', x: mx, y: my, t: this.temps });
      return true;
    }
    /* un bout de paroi a sauté en S : le déplacement s'étale le long de la ligne */
    _etirer(e, l, auDebut, S) {
      const n = l.length / 2, i0 = auDebut ? 0 : n - 1;
      const dx = S.x - l[2 * i0], dy = S.y - l[2 * i0 + 1];
      for (let i = 0; i < n; i++) {
        const t = auDebut ? 1 - i / (n - 1) : i / (n - 1);
        l[2 * i] += dx * t; l[2 * i + 1] += dy * t;
      }
      this._poser(e, l);
    }
    _oterParoi(e) {
      const p = this.P[e];
      for (const s of [p.a, p.b]) if (this.S[s]) this.S[s].par = this.S[s].par.filter(x => x !== e);
      if (p.g >= 0 && this.C[p.g]) this.C[p.g].par.delete(e);
      if (p.d >= 0 && this.C[p.d]) this.C[p.d].par.delete(e);
      this.P[e] = null; this.libP.push(e);
    }
    _oterSommet(s) { this.S[s] = null; this.libS.push(s); }
    _inverser(l) { const o = []; for (let i = l.length - 2; i >= 0; i -= 2) o.push(l[i], l[i + 1]); return o; }
    /* fond en une seule les deux parois qui restent à un sommet devenu simple point */
    _souder(s) {
      const [e, f] = this.S[s].par;
      const p = this.P[e], q = this.P[f];
      let lp = this._ligne(e), lq = this._ligne(f), a, b, g, d;
      if (p.b === s) { a = p.a; g = p.g; d = p.d; } else { a = p.b; g = p.d; d = p.g; lp = this._inverser(lp); }
      if (q.a === s) b = q.b; else { b = q.a; lq = this._inverser(lq); }
      const ligne = lp.concat(lq.slice(2)), rive = p.rive | q.rive;
      this._oterParoi(e); this._oterParoi(f); this._oterSommet(s);
      return this._paroi(a, b, g, d, ligne, rive);
    }
    /* peut-on rompre la paroi e ? */
    rompable(e) {
      const p = this.P[e];
      if (!p || p.g < 0 || p.d < 0 || p.g === p.d) return false;
      let communes = 0;
      for (const x of this.C[p.g].par) if (this._borde(x, p.d)) communes++;
      if (communes !== 1) return false;
      const ea = this._autres(p.a, e), eb = this._autres(p.b, e);
      if (ea.length !== 2 || eb.length !== 2 || ea.some(x => eb.includes(x))) return false;
      return this.C[p.g].par.size + this.C[p.d].par.size - 4 >= 2;
    }
    rompre(e) {
      if (!this.rompable(e)) return -1;
      const p = this.P[e], G = this.C[p.g], D = this.C[p.d];
      const reste = G.a0 >= D.a0 ? G : D, part = reste === G ? D : G;
      const sa = p.a, sb = p.b, ligne = this._ligne(e);
      const milieu = { x: p.q[2 * (p.n >> 1)], y: p.q[2 * (p.n >> 1) + 1] };
      this._oterParoi(e);
      for (const x of part.par) { const q = this.P[x]; if (q.g === part.id) q.g = reste.id; else q.d = reste.id; reste.par.add(x); }
      reste.a0 += part.a0; reste.mort = 0;
      this.C[part.id] = null;
      reste.coin = reste.coin || part.coin;
      this.disparues[part.id] = { type: 'rupture', avec: reste.id, t: this.temps };
      this._souder(sa); this._souder(sb);
      this.version++;
      this.evenements.push({ type: 'rupture', x: milieu.x, y: milieu.y, ligne, cellule: reste.id, partie: part.id, t: this.temps });
      return reste.id;
    }
    percer(c, duree) {
      const C = this.C[c];
      if (!C || C.mort || C.coin || this.cellules().length < 8) return false;
      C.mort = Math.max(C.a0, 3) / (duree || 0.45);
      const o = this.centre(c);
      this.evenements.push({ type: 'perce', x: o.x, y: o.y, cellule: c, t: this.temps });
      return true;
    }
    /* effacement d'une cellule de 2 ou 3 côtés (T2) */
    _effacer(c) {
      const C = this.C[c], k = C.par.size;
      if (k > 3 || k < 2) return false;
      const par = [...C.par];
      const soms = [...new Set(par.flatMap(e => [this.P[e].a, this.P[e].b]))];
      if (soms.length !== k) return false;
      const dehors = soms.map(s => this.S[s].par.filter(e => !C.par.has(e)));
      if (dehors.some(d => d.length !== 1)) return false;
      const ext = dehors.map(d => d[0]);
      if (new Set(ext).size !== k) return false;
      const vois = par.map(e => this._autreCellule(this.P[e], c));
      if (new Set(vois).size !== k) return false;
      /* l'aire visée restante va aux voisines */
      const vivantes = vois.filter(v => v >= 0);
      for (const v of vivantes) this.C[v].a0 += C.a0 / vivantes.length;
      let cx = 0, cy = 0;
      for (const s of soms) { cx += this.S[s].x / k; cy += this.S[s].y / k; }
      const lignes = ext.map(e => this._ligne(e));
      const debut = ext.map((e, i) => this.P[e].a === soms[i]);
      this.disparues[c] = { type: C.mort ? 'perce' : 't2', t: this.temps };
      for (const e of par) this._oterParoi(e);
      this.C[c] = null;
      const s0 = soms[0], S = this.S[s0];
      S.x = cx; S.y = cy;
      for (let i = 1; i < k; i++) {
        const q = this.P[ext[i]];
        if (debut[i]) q.a = s0; else q.b = s0;
        S.par.push(ext[i]);
        this._oterSommet(soms[i]);
      }
      S.bord = this._masque(s0);
      this._sommetAuBord(S);
      ext.forEach((e, i) => this._etirer(e, lignes[i], debut[i], S));
      if (k === 2) this._souder(s0);
      this.version++;
      this.evenements.push({ type: 't2', x: cx, y: cy, cellule: c, t: this.temps });
      return true;
    }
    /* ---------- gestes ---------- */
    /* toucher : paroi (rompre) ou cellule (percer) */
    viser(x, y, rayon) {
      const e = this.paroiProche(x, y, rayon);
      if (e >= 0 && this.rompable(e)) return { type: 'paroi', id: e };
      const c = this.celluleEn(x, y);
      return c >= 0 ? { type: 'cellule', id: c } : null;
    }
    pousser(x, y, dx, dy, r) {
      const d = Math.hypot(dx, dy), max = this.reg.court * 0.6;
      const n = Math.min(12, Math.max(1, Math.ceil(d / max)));
      if (d > max * n) { dx *= max * n / d; dy *= max * n / d; }
      for (let k = 0; k < n; k++) {
        this._champ(x + dx * k / n, y + dy * k / n, r, w => [dx / n * w, dy / n * w]);
        this.mesurer();
        this._topologie();
      }
    }
    /* deux doigts : resserre (k>0) ou écarte (k<0) autour d'un point */
    comprimer(x, y, k, r) {
      k = Math.max(-0.02, Math.min(0.02, k));
      this._champ(x, y, r, (w, px, py) => [(x - px) * k * w, (y - py) * k * w]);
    }
    _champ(x, y, r, f) {
      const r2 = r * r;
      const bouger = (t, i) => {
        const d = ((t[i] - x) ** 2 + (t[i + 1] - y) ** 2) / r2;
        if (d >= 1) return false;
        const v = f((1 - d) * (1 - d), t[i], t[i + 1]); t[i] += v[0]; t[i + 1] += v[1]; return true;
      };
      const t = [0, 0];
      for (const s of this.S) {
        if (!s || s.fixe) continue;
        t[0] = s.x; t[1] = s.y;
        if (bouger(t, 0)) { if (s.bord) this._auBord(t, 0, s.bord); s.x = t[0]; s.y = t[1]; }
        if (s.cote) this._retenir(s);
      }
      this.P.forEach((p, e) => {
        if (!p) return;
        for (let i = 1; i < p.n - 1; i++) if (bouger(p.q, 2 * i) && p.rive) this._auBord(p.q, 2 * i, p.rive);
        this._retendre(e);
      });
    }
    /* doigt maintenu : la cellule gonfle, toutes les autres cèdent un peu */
    gonfler(c, da) {
      const C = this.C[c]; if (!C || C.mort) return false;
      let tot = 0;
      for (const o of this.C) if (o) tot += o.a0;
      if (C.a0 + da > tot * 0.08) return false;
      for (const o of this.C) if (o && o !== C) o.a0 -= da * o.a0 / (tot - C.a0);
      C.a0 += da;
      return true;
    }
    /* pinceau : une petite bulle naît à la jonction la plus proche (l'inverse d'un effacement) */
    semer(x, y, r, portee) {
      /* la jonction la plus proche dont les trois parois sont assez longues pour l'accueillir */
      let s = -1, bd = (portee || 2.5) ** 2;
      this.S.forEach((o, i) => {
        if (!o || o.bord || o.par.length !== 3) return;
        const d = (o.x - x) ** 2 + (o.y - y) ** 2;
        if (d < bd && o.par.every(e => this.P[e].long >= r * 1.25 && !this.P[e].rive)) { bd = d; s = i; }
      });
      if (s < 0) return -1;
      const S = this.S[s];
      const par = S.par.slice();
      if (par.some(e => this.P[e].long < r * 1.25 || this.P[e].g < 0 || this.P[e].d < 0)) return -1;
      const branches = par.map(e => {
        const p = this.P[e], debut = p.a === s;
        const l = debut ? this._ligne(e) : this._inverser(this._ligne(e));
        const N = l.length / 2;
        let reste = r, i = 0, d = 0;
        for (;;) { d = Math.hypot(l[2 * i + 2] - l[2 * i], l[2 * i + 3] - l[2 * i + 1]); if (d >= reste || i >= N - 2) break; reste -= d; i++; }
        const u = Math.min(0.9, reste / (d || 1));
        const px = l[2 * i] + (l[2 * i + 2] - l[2 * i]) * u, py = l[2 * i + 1] + (l[2 * i + 3] - l[2 * i + 1]) * u;
        return { e, debut, px, py, suite: [px, py].concat(l.slice(2 * i + 2)), g: debut ? p.g : p.d, d: debut ? p.d : p.g };
      });
      /* l'ordre autour du carrefour se lit dans le graphe, pas sur le dessin : après la branche i vient celle qui a sa cellule à droite */
      const b1 = branches.find((b, i) => i && b.d === branches[0].g);
      if (!b1) return -1;
      branches.splice(0, 3, branches[0], b1, branches.find((b, i) => i && b !== b1));
      const cellules = branches.map(b => b.g);          // entre la branche i et i+1 : la cellule à gauche de i
      if (new Set(cellules).size !== 3 || branches[2].d !== cellules[1] || branches[0].d !== cellules[2]) return -1;
      if (cellules.some(v => this.C[v].mort || this.C[v].a0 < 0.6)) return -1;
      const id = this.C.length;
      const c = { id, a0: 0, aire: 0, p: 0, par: new Set(), mort: 0, germe: { x: S.x, y: S.y } };
      this.C.push(c);
      const soms = branches.map(b => this._sommet(b.px, b.py));
      for (const i of soms) this.S[i].cote = S.cote;
      branches.forEach((b, i) => {
        const p = this.P[b.e], loin = b.debut ? p.b : p.a, g = p.g, d = p.d;
        this._oterParoi(b.e);
        if (b.debut) this._paroi(soms[i], loin, g, d, b.suite); else this._paroi(loin, soms[i], g, d, this._inverser(b.suite));
      });
      this._oterSommet(s);
      for (let i = 0; i < 3; i++) this._paroi(soms[i], soms[(i + 1) % 3], id, cellules[i]);
      this.mesurer();
      c.a0 = Math.max(c.aire * 1.8, r * r * 2.4);
      /* chaque voisine cède à proportion de sa taille : aucune aire visée ne peut devenir négative */
      const somme = cellules.reduce((t, v) => t + this.C[v].a0, 0);
      c.a0 = Math.min(c.a0, somme * 0.3);
      for (const v of cellules) this.C[v].a0 -= c.a0 * this.C[v].a0 / somme;
      this.version++;
      this.evenements.push({ type: 'seme', x: c.germe.x, y: c.germe.y, cellule: id, t: this.temps });
      return id;
    }
    /* ---------- copie et vérification ---------- */
    exporter() {
      return JSON.stringify({ a: this.a, b: this.b, ruelle: this.ruelle, reg: this.reg, temps: this.temps, nc: this.C.length,
        S: this.S.map(s => s ? [s.x, s.y, s.bord, s.fixe ? 1 : 0, s.cote] : null),
        P: this.P.map((p, e) => p ? [p.a, p.b, p.g, p.d, this._ligne(e), p.rive] : null),
        C: this.cellules().map(c => [c.id, c.a0, c.germe.x, c.germe.y, c.coin ? 1 : 0]) });
    }
    static importer(txt) {
      const o = JSON.parse(txt), m = new Mousse({ a: o.a, b: o.b, ruelle: o.ruelle, reglages: o.reg });
      m.temps = o.temps;
      m.C = new Array(o.nc).fill(null);
      for (const [id, a0, x, y, coin] of o.C) m.C[id] = { id, a0, aire: 0, p: 0, par: new Set(), mort: 0, germe: { x, y }, coin: !!coin };
      o.S.forEach((s, i) => { if (s) m.S[i] = { x: s[0], y: s[1], par: [], fx: 0, fy: 0, bord: s[2], fixe: !!s[3], cote: s[4] || 0 }; else { m.S[i] = null; m.libS.push(i); } });
      o.P.forEach((p, i) => {
        if (!p) { m.P[i] = null; m.libP.push(i); return; }
        const [a, b, g, d, l, rive] = p, q = new Float64Array(PMAX * 2); q.set(l);
        let L = 0; for (let k = 1; k < l.length / 2; k++) L += Math.hypot(l[2 * k] - l[2 * k - 2], l[2 * k + 1] - l[2 * k - 1]);
        m.P[i] = { a, b, g, d, q, n: l.length / 2, f: new Float64Array(PMAX * 2), long: L, repos: 0, rive };
        m.S[a].par.push(i); m.S[b].par.push(i);
        if (g >= 0) m.C[g].par.add(i);
        if (d >= 0) m.C[d].par.add(i);
      });
      m.mesurer();
      return m;
    }
    verifier() {
      const err = [];
      this.S.forEach((s, i) => { if (!s) return; if (s.par.length !== (s.fixe ? 2 : 3)) err.push('sommet ' + i + ' de degré ' + s.par.length); for (const e of s.par) if (!this.P[e] || (this.P[e].a !== i && this.P[e].b !== i)) err.push('sommet ' + i + ' paroi perdue ' + e); if (!isFinite(s.x + s.y)) err.push('sommet ' + i + ' non fini'); });
      this.P.forEach((p, e) => {
        if (!p) return;
        if (p.g === p.d) err.push('paroi ' + e + ' même cellule des deux côtés');
        if (p.a === p.b) err.push('paroi ' + e + ' bouclée');
        for (const c of [p.g, p.d]) if (c >= 0 && (!this.C[c] || !this.C[c].par.has(e))) err.push('paroi ' + e + ' cellule ' + c);
      });
      for (const c of this.cellules()) {
        for (const e of c.par) if (!this.P[e]) err.push('cellule ' + c.id + ' paroi morte');
        const t = this.contour(c.id);
        if (t.sommets.length !== c.par.size) err.push('cellule ' + c.id + ' contour ouvert ' + t.sommets.length + '/' + c.par.size);
      }
      return err;
    }
    croisements() {
      const g = new Map(), segs = [];
      this.P.forEach((p, e) => {
        if (!p) return;
        for (let i = 0; i < p.n - 1; i++) {
          const s = [p.q[2 * i], p.q[2 * i + 1], p.q[2 * i + 2], p.q[2 * i + 3], e, i === 0 ? p.a : -1, i === p.n - 2 ? p.b : -1];
          const k = segs.push(s) - 1;
          const x0 = Math.floor(Math.min(s[0], s[2])), x1 = Math.floor(Math.max(s[0], s[2])), y0 = Math.floor(Math.min(s[1], s[3])), y1 = Math.floor(Math.max(s[1], s[3]));
          for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const c = x + ',' + y; if (!g.has(c)) g.set(c, []); g.get(c).push(k); }
        }
      });
      const vus = new Set(); let n = 0;
      const o = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      for (const l of g.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
        const s = segs[l[i]], t = segs[l[j]];
        if (s[4] === t[4]) continue;
        if ([s[5], s[6]].some(v => v >= 0 && (v === t[5] || v === t[6]))) continue;
        if (o(s[0], s[1], s[2], s[3], t[0], t[1]) * o(s[0], s[1], s[2], s[3], t[2], t[3]) < -1e-12 &&
            o(t[0], t[1], t[2], t[3], s[0], s[1]) * o(t[0], t[1], t[2], t[3], s[2], s[3]) < -1e-12) {
          const c = Math.min(l[i], l[j]) + ':' + Math.max(l[i], l[j]);
          if (!vus.has(c)) { vus.add(c); n++; }
        }
      }
      return n;
    }
    /* écart des angles de jonction à 120° (tangente au sommet, corrigée de la courbure) */
    angles() {
      let somme = 0, n = 0, max = 0;
      this.S.forEach((s, i) => {
        if (!s || s.bord) return;
        const a = s.par.map(e => {
          const p = this.P[e], l = p.a === i ? this._ligne(e) : this._inverser(this._ligne(e));
          let t = Math.atan2(l[3] - l[1], l[2] - l[0]);
          if (l.length > 4) { let d = Math.atan2(l[5] - l[3], l[4] - l[2]) - t; d = Math.atan2(Math.sin(d), Math.cos(d)); t -= d / 2; }
          return t;
        }).sort((u, v) => u - v);
        for (let k = 0; k < 3; k++) {
          let d = (a[(k + 1) % 3] - a[k]) * 180 / Math.PI; if (d <= 0) d += 360;
          const ec = Math.abs(d - 120); somme += ec; n++; max = Math.max(max, ec);
        }
      });
      return { moyen: somme / n, max, n: n / 3 };
    }
  }
  Mousse._cum = new Float64Array(PMAX);
  Mousse._tmp = new Float64Array(PMAX * 2);

  /* la ville de départ : le vieux quartier serré à gauche, la ruelle sinueuse, les grandes places à droite */
  function ville(a, b, graine, maille) {
    const r = hasard(graine || 5), g = [];
    const ruelle = { x: -a * 0.17, ampli: Math.min(3.4, a * 0.1), onde: Math.PI * 2 / (b * 1.45), phase: 0.5, demi: 1.25 };
    const m0 = new Mousse({ a, b, ruelle });
    const d = maille || 2.15, h = 2 * b / Math.round(2 * b / (d * 0.866));
    for (let j = 0, y = -b + h * 0.5; y < b; j++, y += h)
      for (let x = -a + d * (j % 2 ? 0.95 : 0.45); x < m0.rive(y, 2) - 0.7; x += d) if (r() > 0.075) g.push({ x: x + (r() - 0.5) * 1.15, y: y + (r() - 0.5) * 0.95 });
    /* le long de la ruelle, côté places : des échoppes minuscules sur deux rangs */
    for (let y = -b + 0.9, k = 0; y < b - 0.6; y += 0.82, k++) g.push({ x: m0.rive(y, 4) + (k % 2 ? 2.05 : 0.7) + (r() - 0.5) * 0.3, y: y + (r() - 0.5) * 0.25 });
    const premiere = g.length;
    const x0 = ruelle.x + ruelle.demi + 3.4, nx = Math.max(3, Math.round((a - x0) / 10)), ny = 4;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const y = -b + (j + 0.5 + (i % 2 ? 0.28 : -0.22)) * 2 * b / ny + (r() - 0.5) * 6;
      const x = Math.max(x0 + (a - x0) * (i + 0.5) / nx + (r() - 0.5) * 6, m0.rive(y, 4) + 5.2);
      g.push({ x, y });
    }
    const m = Mousse.voronoi(g, { a, b, ruelle });
    /* les places ne sont pas toutes de la même taille */
    let avant = 0, apres = 0;
    for (let i = premiere; i < g.length; i++) { const C = m.C[i]; avant += C.a0; C.a0 *= 0.45 + r() * 1.25; apres += C.a0; }
    for (let i = premiere; i < g.length; i++) m.C[i].a0 *= avant / apres;
    /* le vieux quartier non plus : de petites et de moins petites maisons */
    let s0 = 0, s1 = 0;
    for (let i = 0; i < premiere; i++) { const C = m.C[i]; if (C.coin) continue; s0 += C.a0; C.a0 *= 0.55 + Math.pow(r(), 2) * 1.35; s1 += C.a0; }
    for (let i = 0; i < premiere; i++) if (!m.C[i].coin) m.C[i].a0 *= s0 / s1;
    return m;
  }

  BU.mousse = { Mousse, hasard, ville };
  if (typeof module !== 'undefined') module.exports = BU.mousse;
})(typeof window !== 'undefined' ? window : globalThis);

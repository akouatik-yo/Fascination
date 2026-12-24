/* Les Îles de la casserole · la lave (IL.lave) : une couche visqueuse qui descend le relief, refroidit, se fige, et devient relief.
   Modèle local, distinct de celui de l'édifice (il-terrain.js). Sans dessin ni DOM : marche aussi sous Node.
   - écoulement : couche mince de fluide de Bingham entre cases voisines (Dragoni et al. 1986 ; forme de MAGFLOW,
     Vicari et al., Environ. Model. Softw. 2007) : Q = Sy hc² L / (3 η) (a³ − 3/2 a² + 1/2), a = h / hc,
     hc = Sy √(ΔE² + L²) / (ρ g ΔE) : la lave ne bouge que si elle est assez épaisse pour la pente ;
   - viscosité selon la température (Giordano et Dingwell, Earth Planet. Sci. Lett. 2003), seuil selon Ishihara et al. 1990 ;
   - refroidissement : rayonnement et air à travers la croûte, bien plus fort dans l'eau ;
   - sous la température de figeage, la case devient roche (champ.roche) : les coulées suivantes la contournent ;
   - bilan : injecté = mobile + figé (+ sorti), à la précision des nombres près.
   Le temps simulé est accéléré par le banc, qui l'annonce. */
(typeof window !== 'undefined' ? window.IL : globalThis.IL).module('lave', function (IL) {
  'use strict';
  const L = (IL.lave = IL.lave || {});
  const RHO = 2600, G = 9.81, CP = 1150, SIG = 5.67e-8;

  L.creer = function (champ, o) {
    o = o || {};
    const c = champ, l = c.l, h = c.h, n = l * h, D = c.cote, A = D * D;
    const e = {
      champ: c, t: 0, dt: o.dt || 1,
      p: Object.assign({ fluidite: 1, froid: 1, eau: 1, Tinj: 1150, Tsol: 860, vmax: 12 }, o.p || {}),
      sources: [],                               // { x, z, debit (m³/s), rayon (m) }
      bilan: { injecte: 0, fige: 0, sorti: 0 },
      T: new Float32Array(n),                    // température du cœur (°C)
      peau: new Float32Array(n).fill(1e6),       // âge de la peau (s) : une peau neuve luit
      ouvert: new Float32Array(n),               // part de la surface fendue 0..1
      vx: new Float32Array(n), vz: new Float32Array(n),
      vapeur: new Float32Array(n),               // chaleur cédée à l'eau pendant le dernier relevé (J)
      reste: new Float32Array(n),                // chaleur encore visible dans les fentes de la roche figée, 0..1
      version: 0
    };
    const act = new Int32Array(n), dans = new Uint8Array(n), dh = new Float64Array(n), dq = new Float64Array(n);   // variation d'épaisseur ; variation de chaleur (h·T)
    const q8 = new Float64Array(8), v8 = new Int32Array(8);
    let na = 0;
    const activer = (k) => { if (!dans[k]) { dans[k] = 1; act[na++] = k; } };
    for (let k = 0; k < n; k++) if (c.lave[k] > 0) { e.T[k] = e.T[k] || 1100; activer(k); }
    /* tables : viscosité et seuil par degré (600..1200 °C) */
    const eta = new Float64Array(700), sy = new Float64Array(700);
    for (let i = 0; i < 700; i++) {
      const K = 600 + i + 273.15, eau = 0.1;
      eta[i] = Math.pow(10, -4.643 + (5812.44 - 427.04 * eau) / (K - 499.31 + 28.74 * Math.log(eau)));
      sy[i] = 420 * Math.pow(10, 13.00997 - 0.0089 * K);   // relevé : la croûte et les cristaux tiennent les bords (levées)
    }
    const idx = (T) => (T < 600 ? 0 : T > 1299 ? 699 : (T - 600) | 0);
    e.viscosite = (T) => eta[idx(T)] / e.p.fluidite; e.seuil = (T) => sy[idx(T)] / Math.sqrt(e.p.fluidite);

    e.pas = function (nb) {
      nb = nb || 1;
      const { lave, roche, sable, recif, fond, chaleur, ne } = c, { T, peau, ouvert, vx, vz, vapeur } = e, dt = e.dt, p = e.p;
      for (let q = 0; q < nb; q++) {
        /* 1. les bouches */
        for (const s of e.sources) {
          if (!(s.debit > 0)) continue;
          const r = Math.max(1, Math.ceil((s.rayon || 14) / D)), i0 = Math.round((s.x - c.x0) / D), j0 = Math.round((s.z - c.z0) / D);
          let m = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) m++;
          const d = s.debit * dt / (m * A);
          for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
            if (i * i + j * j > r * r) continue; const a = i0 + i, b = j0 + j; if (a < 1 || b < 1 || a > l - 2 || b > h - 2) continue;
            const k = b * l + a, hh = lave[k]; T[k] = (T[k] * hh + p.Tinj * d) / (hh + d); lave[k] = hh + d; peau[k] = Math.min(peau[k], 2); e.bilan.injecte += d * A; activer(k);
          }
        }
        /* 2. les flux entre cases (8 voisins ; largeurs de passage 0,586 et 0,414 : une pente donne le même débit dans toutes les directions) */
        const m0 = na;
        for (let q2 = 0; q2 < m0; q2++) { const k = act[q2]; vx[k] *= 0.6; vz[k] *= 0.6; }
        for (let q2 = 0; q2 < m0; q2++) {
          const k = act[q2], hk = lave[k]; if (hk <= 0) continue;
          const i = k % l; if (i < 1 || i > l - 2 || k < l || k >= n - l) continue;
          const zk = fond[k] + roche[k] + sable[k] + recif[k], Tk = T[k], ix = idx(Tk), S = sy[ix] / Math.sqrt(p.fluidite), Eta = eta[ix] / p.fluidite;
          let som = 0; const Q0 = q8, V = v8; V[0] = k + 1; V[1] = k - 1; V[2] = k + l; V[3] = k - l; V[4] = k + l + 1; V[5] = k + l - 1; V[6] = k - l + 1; V[7] = k - l - 1;
          for (let d = 0; d < 8; d++) { Q0[d] = 0; const diag = d > 3, A1 = diag ? 2 * A : A, D1 = D * (diag ? 0.414 : 0.586);
            const v = V[d], zv = fond[v] + roche[v] + sable[v] + recif[v], dE = zk + hk - zv - lave[v]; if (dE <= 1e-4) continue;
            const hc = S * Math.sqrt(dE * dE + A1) / (RHO * G * dE), he = Math.min(hk, Math.max(zk + hk - Math.max(zv, zk), 0)), a = he / hc; if (a <= 1) continue;
            let Qf = S * hc * hc * D1 / (3 * Eta) * (a * a * a - 1.5 * a * a + 0.5) * dt;
            Qf = Math.min(Qf, p.vmax * he * D1 * dt, dE * A * (diag ? 0.075 : 0.13));       // vitesse bornée (régime turbulent non résolu), stabilité
            Q0[d] = Qf; som += Qf;
          }
          if (som <= 0) continue;
          const lim = hk * A * 0.8, f = som > lim ? lim / som : 1;
          for (let d = 0; d < 8; d++) { const w = Q0[d] * f / A; if (w <= 0) continue; const v = V[d]; dh[k] -= w; dq[k] -= w * Tk; dh[v] += w; dq[v] += w * Tk; activer(v); }
          const ux = (Q0[0] - Q0[1] + 0.707 * (Q0[4] - Q0[5] + Q0[6] - Q0[7])) * f / (Math.max(0.3, hk) * D * dt), uz = (Q0[2] - Q0[3] + 0.707 * (Q0[4] + Q0[5] - Q0[6] - Q0[7])) * f / (Math.max(0.3, hk) * D * dt);
          vx[k] += 0.4 * ux; vz[k] += 0.4 * uz;
        }
        /* 3. mise à jour, peau, refroidissement, figeage */
        let nn = 0;
        for (let q2 = 0; q2 < na; q2++) {
          const k = act[q2]; let hk = lave[k], ch = hk * T[k];
          const neuf = dh[k] > 0 ? dh[k] : 0;
          if (neuf > 0) peau[k] = hk > 0.05 ? peau[k] * (1 - 0.5 * Math.min(1, neuf / hk)) : 1.5;
          hk += dh[k]; ch += dq[k]; dh[k] = 0; dq[k] = 0;
          if (hk < 1e-3) { if (hk > 0) { roche[k] += hk; e.bilan.fige += hk * A; } lave[k] = 0; dans[k] = 0; ouvert[k] = 0; vx[k] = vz[k] = 0; continue; }
          let Tk = ch / hk;
          const zs = fond[k] + roche[k] + sable[k] + recif[k] + hk, bord = k > l && k < n - l && zs < c.mer + 6 && (fond[k + 1] + roche[k + 1] + sable[k + 1] < c.mer || fond[k - 1] + roche[k - 1] + sable[k - 1] < c.mer || fond[k + l] + roche[k + l] + sable[k + l] < c.mer || fond[k - l] + roche[k - l] + sable[k - l] < c.mer), noye = zs < c.mer, v = Math.hypot(vx[k], vz[k]);
          /* la peau s'épaissit et isole ; le mouvement la déchire */
          peau[k] += dt;
          const dechire = Math.min(1, v / 7), ov = Math.min(1, 0.05 + 0.95 * dechire) * Math.min(1, 14 / Math.sqrt(peau[k] + 14)) + 0.05 * Math.min(1, (Tk - p.Tsol) / 200);
          ouvert[k] += (Math.min(1, ov * 1.6) - ouvert[k]) * 0.12;
          const Kc = Tk + 273.15, Tp = 303 + 850 / (1 + Math.pow(peau[k] / 6, 0.42)), Kp = Tp + 273.15;
          let flux = 0.9 * SIG * (ouvert[k] * Kc * Kc * Kc * Kc + (1 - ouvert[k]) * 0.16 * Kp * Kp * Kp * Kp) + 60 * (Tp - 25) * 0.15;
          flux *= p.froid;
          if (noye) {   // en profondeur, la vapeur se recondense avant la surface
            const fe = 5.5e5 * p.eau * (0.25 + 0.75 * Math.min(1, 30 / Math.sqrt(peau[k] + 1))); vapeur[k] += fe * A * dt * Math.exp((zs - c.mer) / 5); flux += fe; } else if (bord) { const fe = 1.6e5 * p.eau; vapeur[k] += fe * A * dt; flux += fe; }   // le front que les vagues lèchent
          Tk -= flux * dt / (RHO * CP * Math.max(0.25, hk));
          chaleur[k] = Math.min(1150, Tp * (1 - ouvert[k]) + Tk * ouvert[k]); e.reste[k] = Math.max(e.reste[k], borne((Tk - 600) / 450));
          if (Tk < p.Tsol && v < 0.4 || Tk < p.Tsol - 60) {
            roche[k] += hk; e.bilan.fige += hk * A; ne[k] = c.an; lave[k] = 0; dans[k] = 0; ouvert[k] *= 0.3; vx[k] = vz[k] = 0; e.reste[k] = Math.max(e.reste[k], 0.55); continue;
          }
          lave[k] = hk; T[k] = Tk; act[nn++] = k;
        }
        na = nn; e.t += dt;
      }
      e.version++;
      return e;
    };
    const borne = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
    /* la roche figée pâlit : à appeler de temps en temps (s simulées écoulées) */
    e.tiedir = function (ds) {
      const f = Math.exp(-ds / (520 / e.p.froid)), g = Math.exp(-ds / (900 / e.p.froid)), { reste } = e, { chaleur, lave } = c;
      for (let k = 0; k < n; k++) {
        if (lave[k] > 0) continue;
        if (reste[k] > 0.004) { const noye = c.fond[k] + c.roche[k] + c.sable[k] < c.mer; reste[k] *= noye ? f * f * f : f; } else reste[k] = 0;
        if (chaleur[k] > 30) chaleur[k] = 22 + (chaleur[k] - 22) * g;
      }
    };
    /* où la lave cède sa chaleur à l'eau : foyers de vapeur { x, z, q (0..) }, regroupés par grosses mailles */
    e.vapeurs = function (max, ds) {
      const M = 24, gr = new Map();
      for (let k = 0; k < n; k++) { const v = e.vapeur[k]; if (v <= 0) continue; const i = k % l, j = (k / l) | 0, g = ((j / M) | 0) * 1000 + ((i / M) | 0); let u = gr.get(g); if (!u) gr.set(g, (u = [0, 0, 0])); u[0] += v; u[1] += v * i; u[2] += v * j; e.vapeur[k] = 0; }
      return [...gr.values()].sort((a, b) => b[0] - a[0]).slice(0, max || 6).map((u) => ({ x: c.x0 + u[1] / u[0] * D, z: c.z0 + u[2] / u[0] * D, q: u[0] / Math.max(1e-6, ds || 1) }));
    };
    e.mobile = function () { let s = 0; for (let k = 0; k < n; k++) s += c.lave[k]; return s * A; };
    e.actives = () => na;
    e.rapide = function () { let v = 0; for (let q = 0; q < na; q++) v = Math.max(v, Math.hypot(e.vx[act[q]], e.vz[act[q]])); return v; };
    /* relit les cases mobiles après une restauration du champ */
    e.reprendre = function () { na = 0; dans.fill(0); for (let k = 0; k < n; k++) if (c.lave[k] > 0) activer(k); };
    e.etat = function () { const N = IL.noyau; return { t: e.t, p: e.p, sources: e.sources, bilan: e.bilan, T: N.coder(e.T), peau: N.coder(e.peau), reste: N.coder(e.reste), ouvert: N.coder(e.ouvert), vx: N.coder(e.vx), vz: N.coder(e.vz) }; };
    e.restaurer = function (s) { const N = IL.noyau; e.t = s.t; Object.assign(e.p, s.p); e.sources = s.sources; Object.assign(e.bilan, s.bilan); for (const k of ['T', 'peau', 'reste', 'ouvert', 'vx', 'vz']) if (s[k]) e[k].set(N.decoder(s[k])); e.reprendre(); };
    return e;
  };
});

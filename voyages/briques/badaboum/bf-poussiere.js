/* Badaboum & Fils · la poussière, vedette du spectacle.
   1. BF.nuage(film, options) : un petit fluide sur grille (l'air chassé par les planchers qui tombent, freiné par le sol, contournant les voisins)
      porte des centaines de volutes ; tout est ENREGISTRÉ image par image, donc relisible au ralenti et à l'envers. Sans DOM, par tranches.
   2. BF.volutes(s) : chaque volute est un vrai chou-fleur de 640 sommets qui roule, éclairé par plans et encré dans ses creux. Un appel de dessin.
   Le dépôt (ce qui poudre le sol, les toits et les voisins) est une carte { quand, combien } : elle aussi suit le temps dans les deux sens. */
(function (R) {
'use strict';
const BF = R.BF = R.BF || {}, T = R.THREE;
const borne = (x, a, b) => x < a ? a : x > b ? b : x, liss = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const hasard = BF.hasard = (g) => { let s = g >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ═══ 1. le fluide ═══ */
const POUDRE = { acier: .22, bois: .6, eau: 0, verre: .4 };
const NF = 13; /* par volute et par image : x y z r qx qy qz qw aplat ombre + pente du nuage (3) */
BF.nuage = function (film, o) {
  o = Object.assign({ n: 760, cadence: 15, apres: 15, graine: 5, force: 1, voisins: [], cibles: [] }, o || {});
  const SY = o.solY || 0, pasF = film.pas || 1 / 30, mo = film.morceaux, al = hasard(o.graine), dt = 1 / o.cadence;
  /* boîte de l'immeuble au départ, pour choisir l'échelle */
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = 0, E0 = 0; const masse = new Float32Array(4000), IM = film.images, P = IM[0];
  const dens = { beton: 2.4, acier: 7.8, brique: 1.9, bois: 0.7, verre: 2.5, pierre: 2.6 };
  const peser = (i) => { const m = mo[i], t = m.taille; return masse[i] = t[0] * t[1] * t[2] * (dens[m.matiere] || 2) * (m.genre === 'facade' ? 0.5 : m.genre === 'enseigne' || m.genre === 'citerne' ? .15 : 1); };
  for (let i = 0; i < P.length / 7; i++) { const t = mo[i].taille; peser(i); const k = i * 7, x = P[k], y = P[k + 1], z = P[k + 2], r = t[0] / 2, q = t[2] / 2; x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - q); z1 = Math.max(z1, z + q); y1 = Math.max(y1, y + t[1] / 2); E0 += masse[i] * 9.81 * Math.max(0, y); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = Math.max(9, y1), ech = borne(Math.pow(H / 24, 0.55), 0.7, 1.7);
  const demX = Math.max(46 * ech, Math.min(130, H * 1.35) + (x1 - x0) / 2), h = Math.max(3 * ech, Math.cbrt(2 * demX * 72 * ech * (H * 1.25 + 12) / 15000)), nx = Math.ceil(2 * demX / h), nz = Math.ceil(72 * ech / h), ny = Math.ceil((H * 1.25 + 12) / h), gx = cx - nx * h / 2, gz = cz - nz * h / 2 + 4 * ech, N = nx * ny * nz, sy = nx, sz = nx * ny;
  const F = () => new Float32Array(N); let u = F(), v = F(), w = F(), u2 = F(), v2 = F(), w2 = F(); const p = F(), dv = F(), src = F(), rho = F(), omb = F(), sol = new Uint8Array(N), poids = F(), tu = F(), tv = F(), tw = F(), cu = F(), cv = F(), cw = F(), cm = F(), lis = F();
  const boites = o.voisins.map((b) => ({ x0: b.x - b.l / 2, x1: b.x + b.l / 2, y1: b.h, z0: (b.z || 0) - b.p / 2, z1: (b.z || 0) + b.p / 2 }));
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = gx + (i + .5) * h, y = (j + .5) * h, z = gz + (k + .5) * h; for (const b of boites) if (x > b.x0 && x < b.x1 && y < b.y1 && z > b.z0 && z < b.z1) sol[i + j * sy + k * sz] = 1; }
  const max = o.n, dureeF = film.fini === false ? o.dureeMax || 14 : film.duree || (IM.length - 1) * pasF; { let M = 0; for (let i = 0; i < P.length / 7; i++) M += masse[i]; o.force *= borne(Math.pow(M / 1500, .5), .42, 1); }
  const arrivees = o.cibles.map(() => 1e9); let tOnde = 1e9;
  let nT = Math.ceil((dureeF + o.apres) * o.cadence) + 1; const donnees = new Float32Array(nT * max * NF), nes = new Float32Array(max).fill(1e9), morts = new Float32Array(max).fill(1e9), graine = new Float32Array(max), teinte = new Float32Array(max);
  const X = new Float32Array(max * 3), V = new Float32Array(max * 3), Q = new Float32Array(max * 4), R0 = new Float32Array(max), R1 = new Float32Array(max), RR = new Float32Array(max), AP = new Float32Array(max); let nb = 0;
  /* carte de dépôt : par case, instant moyen et quantité */
  const DN = 96, dep = { n: DN, x0: cx - 64 * ech, z0: cz - 64 * ech + 6, l: 128 * ech, q: new Float32Array(DN * DN), t: new Float32Array(DN * DN), version: 0 };
  const vPrec = new Float32Array(4000 * 3); let im = 0, credit = 0;
  const G = { film, max, get nT() { return nT; }, cadence: o.cadence, donnees, nes, morts, graine, teinte, depot: dep, ech, fait: 0, get pret() { return im >= nT; }, get jusqua() { return (im - 1) * dt; }, get nb() { return nb; }, arrivees, get tOnde() { return tOnde; }, get duree() { return (nT - 1) * dt; }, chocs: [] };
  const cel = (x, m) => { const i = Math.floor(x); return i < 0 ? 0 : i > m ? m : i; };
  function lire(A, x, y, z) { let a = (x - gx) / h - .5, b = y / h - .5, c = (z - gz) / h - .5; a = borne(a, 0, nx - 1.001); b = borne(b, 0, ny - 1.001); c = borne(c, 0, nz - 1.001); const i = a | 0, j = b | 0, k = c | 0, q = i + j * sy + k * sz; a -= i; b -= j; c -= k; return ((A[q] * (1 - a) + A[q + 1] * a) * (1 - b) + (A[q + sy] * (1 - a) + A[q + sy + 1] * a) * b) * (1 - c) + ((A[q + sz] * (1 - a) + A[q + sz + 1] * a) * (1 - b) + (A[q + sz + sy] * (1 - a) + A[q + sz + sy + 1] * a) * b) * c; }
  /* une bouffée : une grosse volute et ses satellites, jamais une boule toute seule */
  function bouffee(x, y, z, vx, vy, vz, r, t, te) { naitre(x, y, z, vx, vy, vz, r, t, te); const n = 2 + (al() * 2.4 | 0), a0 = al() * 6.283; for (let i = 0; i < n; i++) { const a = a0 + i * 6.283 / n + (al() - .5), q = r * (.42 + al() * .36), d = r * .5 + q * .35, b = (al() - .35) * .9; naitre(x + Math.cos(a) * d, y + b * d, z + Math.sin(a) * d, vx * (.9 + al() * .25), vy * (.8 + al() * .4) + b, vz * (.9 + al() * .25), q, t + al() * .06, te); } }
  const mer = o.eau, noye = (x, y, z) => mer && y < (mer.y || 0) + 7 && x > (mer.x0 == null ? -1e9 : mer.x0) && x < (mer.x1 == null ? 1e9 : mer.x1) && z > (mer.z0 == null ? -1e9 : mer.z0) && z < (mer.z1 == null ? 1e9 : mer.z1);
  /* l'eau répandue rabat la poussière : elle naît moins, et ce qui flotte retombe */ const trempe = [], fete = [], humide = (x) => { for (const q of trempe) if (Math.abs(x - q.x) < q.r) return true; return false; };
  function naitre(x, y, z, vx, vy, vz, r, t, te) { if (noye(x, y, z)) return; for (const q of fete) if (t < q.t1 && Math.hypot(x - q.x, z - q.z) < q.r && al() < .85) return; /* chez la Farceuse, la poussière sort en confettis */ const mou = trempe.length && humide(x); if (mou && al() < .72) return;
    if (nb >= max) return; const i = nb++, a = al() * 6.283, b = Math.acos(2 * al() - 1), g = al() * 6.283, s = Math.sin(g / 2); X[i * 3] = x; X[i * 3 + 1] = Math.max((o.solY || 0) + r * .4, y); X[i * 3 + 2] = z; V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz;
    Q[i * 4] = Math.sin(b) * Math.cos(a) * s; Q[i * 4 + 1] = Math.sin(b) * Math.sin(a) * s; Q[i * 4 + 2] = Math.cos(b) * s; Q[i * 4 + 3] = Math.cos(g / 2); R0[i] = r * .45; R1[i] = r; RR[i] = R0[i]; nes[i] = t; morts[i] = y > 7 && r < 2.6 * ech ? t + 1.7 + al() * 1.9 : t + (mou ? 1.4 + al() * 2.2 : 5.5 + al() * 9.5); graine[i] = al(); teinte[i] = te || 0;
    const c = cel((x - gx) / h, nx - 1) + cel(y / h, ny - 1) * sy + cel((z - gz) / h, nz - 1) * sz; src[c] += r * r * r * 2.2;
  }
  let iEv = 0;
  function corps(t) {
    /* les morceaux en mouvement entraînent l'air ; l'énergie qu'ils perdent d'un coup devient poussière */
    const f = t / pasF, f0 = Math.floor(f), f1 = f0 + Math.max(1, Math.round(dt / pasF)); if (f1 >= IM.length) return; const A7 = IM[f0], B7 = IM[f1], n = A7.length / 7, dT = (f1 - f0) * pasF;
    poids.fill(0); tu.fill(0); tv.fill(0); tw.fill(0);
    for (let i = 0; i < n; i++) {
      const m = mo[i]; if (m.ne > t + 1e-6 || (m.mort != null && m.mort <= t + dT)) continue; if (!masse[i]) { peser(i); if (m.parent >= 0) { vPrec[i * 3] = vPrec[m.parent * 3]; vPrec[i * 3 + 1] = vPrec[m.parent * 3 + 1]; vPrec[i * 3 + 2] = vPrec[m.parent * 3 + 2]; } } const k = i * 7, x = A7[k], y = A7[k + 1], z = A7[k + 2], vx = (B7[k] - x) / dT, vy = (B7[k + 1] - y) / dT, vz = (B7[k + 2] - z) / dT, vi = Math.hypot(vx, vy, vz), i3 = i * 3;
      const ox = vPrec[i3], oy = vPrec[i3 + 1], oz = vPrec[i3 + 2], avant = Math.hypot(ox, oy, oz); vPrec[i3] = vx; vPrec[i3 + 1] = vy; vPrec[i3 + 2] = vz; if (vi < .4 && avant < .4) continue;
      const tx = m.taille[0], ty = m.taille[1], tz = m.taille[2];
      if (vi > .4) { const nxs = Math.max(1, Math.round(tx / h)), nzs = Math.max(1, Math.round(tz / h)), nys = Math.max(1, Math.round(ty / h)), aire = Math.max(tx * tz * Math.abs(vy), ty * Math.max(tx, tz) * Math.hypot(vx, vz)) / vi / (nxs * nzs * nys) / (h * h), qx = A7[k + 3], qy = A7[k + 4], qz = A7[k + 5], qw = A7[k + 6];
        for (let e = 0; e < nxs; e++) for (let g = 0; g < nzs; g++) for (let d = 0; d < nys; d++) { const lx = ((e + .5) / nxs - .5) * tx, ly = ((d + .5) / nys - .5) * ty, lz = ((g + .5) / nzs - .5) * tz, ax = 2 * (qy * lz - qz * ly), ay = 2 * (qz * lx - qx * lz), az = 2 * (qx * ly - qy * lx), px = x + lx + qw * ax + qy * az - qz * ay, py = y + ly + qw * ay + qz * ax - qx * az, pz = z + lz + qw * az + qx * ay - qy * ax; if (py < 0) continue; const c = cel((px - gx) / h, nx - 1) + cel(py / h, ny - 1) * sy + cel((pz - gz) / h, nz - 1) * sz; poids[c] += aire; tu[c] += vx * aire; tv[c] += vy * aire; tw[c] += vz * aire; } }
      /* énergie dissipée : freinage + friction de chute */
      const perte = Math.max(0, avant * avant - vi * vi) * .5 + Math.max(0, avant - vi) * .2 + (vi > 2 && y < 6 ? vi * dt * 1.6 : 0); if (perte > .5) { credit += (POUDRE[m.matiere] == null ? 1 : POUDRE[m.matiere]) * masse[i] * perte / E0 * max * (y > 10 ? .12 : y > 4.5 ? .5 : 4.6) * o.force; if (credit > 60) credit = 60;
        while (credit > 3 && nb < max * .97) { credit -= 3.6 + al() * .8; const lx = (al() - .5) * tx, lz = (al() - .5) * tz, dx = x + lx - cx, dz = z + lz - cz, dd = Math.hypot(dx, dz) + 1, pousse = (2 + 5 * al()) * borne(avant / 9, .3, 1.5), r = ech * (2.5 + 3.2 * Math.pow(al(), 1.4)) * (y > 7 ? .56 : 1.05); bouffee(x + lx, y + (al() - .3) * 1.5, z + lz, ox * .3 + dx / dd * pousse, oy * .22 + al() * .9, oz * .3 + dz / dd * pousse, r, t, 0); }
        if (perte > 14 && masse[i] > 1) { const fo = borne(perte / 90, .1, 1); if (y < 4.5 && fo > .28 && t < tOnde) tOnde = t; G.chocs.push({ t, x, y: Math.max(0, y - ty / 2), z, force: fo, i }); } }
    }
    for (let c = 0; c < N; c++) if (poids[c] > 0) { const q = poids[c], k = Math.min(.92, q * .85); u[c] += (tu[c] / q - u[c]) * k; v[c] += (tv[c] / q - v[c]) * k; w[c] += (tw[c] / q - w[c]) * k; }
  }
  function evenements(t) { const evs = film.evenements || []; while (iEv < evs.length && evs[iEv].t <= t + dt) { const e = evs[iEv++]; if (e.type === 'coule' && e.quoi === 'eau') { const q = { x: e.x + (e.sens || 0) * (e.id ? 2 : 7), r: e.id ? 17 : 10 }; trempe.push(q); for (let i = 0; i < nb; i++) if (Math.abs(X[i * 3] - q.x) < q.r) morts[i] = Math.min(morts[i], t + 1 + al() * 2.6); continue; } if (e.type === 'confettis') { fete.push({ x: e.x, z: e.z || 0, r: (e.rayon || 12) + 1, t1: e.t + (e.duree || 6) }); continue; } if (e.type !== 'charge') continue; const f = e.force == null ? .6 : e.force, n = Math.round(3 + f * 7); for (let i = 0; i < n; i++) { const a = al() * 6.283, s = 3 + al() * 7 * f; naitre(e.x + Math.cos(a) * .5, e.y + (al() - .4), e.z + Math.sin(a) * .5, Math.cos(a) * s, al() * 2.5, Math.sin(a) * s * 1.2, ech * (.7 + al() * 1.1), t, e.teinte || .12); } } }
  function densite() {
    rho.fill(0); const cv3 = h * h * h; for (let i = 0; i < nb; i++) { const r = RR[i] * (AP[i] || 1); if (r < .05) continue; const c = cel((X[i * 3] - gx) / h, nx - 1) + cel(X[i * 3 + 1] / h, ny - 1) * sy + cel((X[i * 3 + 2] - gz) / h, nz - 1) * sz; rho[c] += Math.min(2.5, r * r * r * 4 / cv3); }
    for (let c = sz; c < N - sz; c++) lis[c] = rho[c] * .28 + (rho[c - 1] + rho[c + 1] + rho[c - sz] + rho[c + sz]) * .12 + ((rho[c - sy] || 0) + (rho[c + sy] || 0)) * .12;
    /* étale un peu, puis ombre : ce qu'il y a au-dessus et du côté du soleil */
    for (let c = 1; c < N - 1; c++) omb[c] = rho[c] * .5 + (rho[c - 1] + rho[c + 1]) * .16 + ((rho[c - sz] || 0) + (rho[c + sz] || 0)) * .16; for (let j = ny - 2; j >= 0; j--) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const c = i + j * sy + k * sz, d = i > 0 ? c + sy - 1 : c + sy, e = k < nz - 1 ? d + sz : d; omb[c] = rho[c] * .35 + (omb[d] + omb[e]) * .5 * .86 + (omb[c] - rho[c]) * .1; }
  }
  function forces(t) {
    for (let c = 0; c < N; c++) { const d = rho[c]; if (d > .02) { const j = ((c % sz) / sy) | 0; v[c] -= dt * Math.min(2.2, d) * (j > 1 ? 4.8 : 1.0); } }
    /* on garde les rouleaux : confinement des tourbillons */
    const i2 = .5 / h; for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const c = i + j * sy + k * sz; cu[c] = (w[c + sy] - w[c - sy] - v[c + sz] + v[c - sz]) * i2; cv[c] = (u[c + sz] - u[c - sz] - w[c + 1] + w[c - 1]) * i2; cw[c] = (v[c + 1] - v[c - 1] - u[c + sy] + u[c - sy]) * i2; cm[c] = Math.hypot(cu[c], cv[c], cw[c]); }
    const ep = .30 * h; for (let k = 2; k < nz - 2; k++) for (let j = 1; j < ny - 1; j++) for (let i = 2; i < nx - 2; i++) { const c = i + j * sy + k * sz; if (cm[c] < .05) continue; let a = cm[c + 1] - cm[c - 1], b = cm[c + sy] - cm[c - sy], e = cm[c + sz] - cm[c - sz]; const l = Math.hypot(a, b, e) + 1e-4; a /= l; b /= l; e /= l; const f = ep * dt; u[c] += (b * cw[c] - e * cv[c]) * f; v[c] += (e * cu[c] - a * cw[c]) * f; w[c] += (a * cv[c] - b * cu[c]) * f; }
  }
  function bords() { for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const c = i + k * sz; if (v[c] < 0) v[c] *= .15; } for (let c = 0; c < N; c++) if (sol[c]) u[c] = v[c] = w[c] = 0; }
  /* projection en trois temps, pour ne jamais bloquer longtemps : divergence, relaxation (par paquets), correction */
  function diverger() {
    const i2 = .5 / h, h2 = h * h; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + j * sy + k * sz; if (sol[c]) { dv[c] = 0; continue; }
      const a = i > 0 ? u[c - 1] : u[c], b = i < nx - 1 ? u[c + 1] : u[c], d = j > 0 ? v[c - sy] : -v[c], e = j < ny - 1 ? v[c + sy] : v[c], f = k > 0 ? w[c - sz] : w[c], g = k < nz - 1 ? w[c + sz] : w[c]; dv[c] = ((b - a + e - d + g - f) * i2 - Math.min(2.4, src[c] / (h2 * h) / dt * .24)) * h2; }
    src.fill(0);
  }
  function relaxer(ka, kb) { for (let k = Math.floor(nz * ka); k < Math.floor(nz * kb); k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + j * sy + k * sz; if (sol[c]) continue; const q = p[c]; let s = 0; s += i > 0 ? (sol[c - 1] ? q : p[c - 1]) : 0; s += i < nx - 1 ? (sol[c + 1] ? q : p[c + 1]) : 0; s += j > 0 ? (sol[c - sy] ? q : p[c - sy]) : q; s += j < ny - 1 ? (sol[c + sy] ? q : p[c + sy]) : 0; s += k > 0 ? (sol[c - sz] ? q : p[c - sz]) : 0; s += k < nz - 1 ? (sol[c + sz] ? q : p[c + sz]) : 0; p[c] = q + ((s - dv[c]) / 6 - q) * 1.5; } }
  function corriger() { const i2 = .5 / h; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + j * sy + k * sz; if (sol[c]) continue; const q = p[c]; u[c] -= ((i < nx - 1 ? (sol[c + 1] ? q : p[c + 1]) : 0) - (i > 0 ? (sol[c - 1] ? q : p[c - 1]) : 0)) * i2; v[c] -= ((j < ny - 1 ? (sol[c + sy] ? q : p[c + sy]) : 0) - (j > 0 ? (sol[c - sy] ? q : p[c - sy]) : q)) * i2; w[c] -= ((k < nz - 1 ? (sol[c + sz] ? q : p[c + sz]) : 0) - (k > 0 ? (sol[c - sz] ? q : p[c - sz]) : 0)) * i2; } }
  function transporter(ka, kb) {
    const f = Math.exp(-.22 * dt), kd = dt / h; for (let k = Math.floor(nz * ka); k < Math.floor(nz * kb); k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = i + j * sy + k * sz, U = u[c], W = w[c], Y = v[c]; if (sol[c]) { u2[c] = v2[c] = w2[c] = 0; continue; } if (Math.abs(U) + Math.abs(W) + Math.abs(Y) < .02) { u2[c] = U; v2[c] = Y; w2[c] = W; continue; }
      let a = borne(i - U * kd, 0, nx - 1.001), b = borne(j - Y * kd, 0, ny - 1.001), e = borne(k - W * kd, 0, nz - 1.001); const I = a | 0, J = b | 0, K = e | 0, q = I + J * sy + K * sz; a -= I; b -= J; e -= K; const m0 = (1 - a) * (1 - b) * (1 - e), m1 = a * (1 - b) * (1 - e), m2 = (1 - a) * b * (1 - e), m3 = a * b * (1 - e), m4 = (1 - a) * (1 - b) * e, m5 = a * (1 - b) * e, m6 = (1 - a) * b * e, m7 = a * b * e, q2 = q + sy, q4 = q + sz, q6 = q4 + sy;
      u2[c] = f * (u[q] * m0 + u[q + 1] * m1 + u[q2] * m2 + u[q2 + 1] * m3 + u[q4] * m4 + u[q4 + 1] * m5 + u[q6] * m6 + u[q6 + 1] * m7); v2[c] = f * (v[q] * m0 + v[q + 1] * m1 + v[q2] * m2 + v[q2 + 1] * m3 + v[q4] * m4 + v[q4 + 1] * m5 + v[q6] * m6 + v[q6 + 1] * m7); w2[c] = f * (w[q] * m0 + w[q + 1] * m1 + w[q2] * m2 + w[q2 + 1] * m3 + w[q4] * m4 + w[q4 + 1] * m5 + w[q6] * m6 + w[q6 + 1] * m7); }
    if (kb < 1) return; let t = u; u = u2; u2 = t; t = v; v = v2; v2 = t; t = w; w = w2; w2 = t;
  }
  function volutes(t) {
    const base = im * max * NF; for (let i = 0; i < nb; i++) {
      const a = i * 3, age = t - nes[i], reste = morts[i] - t, fin = 1 - liss(0, Math.min(5, (morts[i] - nes[i]) * .5), reste); let x = X[a], y = X[a + 1], z = X[a + 2]; const i4 = i * 4, d = base + i * NF;
      if (reste <= 0) { donnees[d + 3] = 0; donnees[d + 7] = 1; RR[i] = 0; continue; }
      const U = lire(u, x, y, z), Y = lire(v, x, y, z), W = lire(w, x, y, z), k = 1 - Math.exp(-dt * (4.2 / (.6 + .22 * R1[i]))), r = (R0[i] + (R1[i] - R0[i]) * (1 - Math.exp(-age / 1.05)) + age * .07 * ech) * (1 - .86 * fin * fin);
      V[a] += (U * 1.06 - V[a]) * k; V[a + 1] += (Y + .22 - V[a + 1] - fin * .5) * k; V[a + 2] += (W * 1.06 - V[a + 2]) * k; x += V[a] * dt; y += V[a + 1] * dt; z += V[a + 2] * dt;
      const bas = SY + r * (.42 - .22 * fin); if (y < bas) { y += (bas - y) * .5; if (V[a + 1] < 0) V[a + 1] *= .3; }
      for (const b of boites) { const q = r * .45; if (x > b.x0 - q && x < b.x1 + q && z > b.z0 - q && z < b.z1 + q && y < b.y1 + q) { const dx0 = x - b.x0 + q, dx1 = b.x1 + q - x, dz0 = z - b.z0 + q, dz1 = b.z1 + q - z, dy = b.y1 + q - y, m = Math.min(dx0, dx1, dz0, dz1, dy); if (m === dx0) { x -= m * .4; V[a] = Math.min(0, V[a]); } else if (m === dx1) { x += m * .4; V[a] = Math.max(0, V[a]); } else if (m === dz0) { z -= m * .4; V[a + 2] = Math.min(0, V[a + 2]); } else if (m === dz1) { z += m * .4; V[a + 2] = Math.max(0, V[a + 2]); } else { y += m * .4; V[a + 1] = Math.max(0, V[a + 1]); } } }
      X[a] = x; X[a + 1] = y; X[a + 2] = z; RR[i] = r; const ap = AP[i] = 1 - .5 * fin * (1 - liss(r * .6, r * 1.6, y));
      /* la volute roule : tourbillon de l'air, et sol qui la fait tourner comme une roue */
      const pres = 1 - liss(0, r * 1.6, y - bas), g = .5; let ox = lire(cu, x, y, z) * g + pres * V[a + 2] / r * .55, oy = lire(cv, x, y, z) * g, oz = lire(cw, x, y, z) * g - pres * V[a] / r * .55; const om = Math.hypot(ox, oy, oz), lim = 2.4; if (om > lim) { const e = lim / om; ox *= e; oy *= e; oz *= e; } ox += (graine[i] - .5) * .25; oy += (graine[i] * 7 % 1 - .5) * .3;
      let A = Q[i4], B = Q[i4 + 1], C = Q[i4 + 2], D = Q[i4 + 3]; const e = dt * .5, a1 = A + e * (ox * D + oy * C - oz * B), b1 = B + e * (oy * D + oz * A - ox * C), c1 = C + e * (oz * D + ox * B - oy * A), d1 = D - e * (ox * A + oy * B + oz * C), l = 1 / Math.hypot(a1, b1, c1, d1); Q[i4] = A = a1 * l; Q[i4 + 1] = B = b1 * l; Q[i4 + 2] = C = c1 * l; Q[i4 + 3] = D = d1 * l;
      donnees[d] = x; donnees[d + 1] = y; donnees[d + 2] = z; donnees[d + 3] = r; donnees[d + 4] = A; donnees[d + 5] = B; donnees[d + 6] = C; donnees[d + 7] = D; donnees[d + 8] = ap; donnees[d + 9] = borne(lire(omb, x, y + r * .3, z) * .85, 0, 1); { const e = h * .9; let a1 = lire(lis, x - e, y, z) - lire(lis, x + e, y, z), b1 = lire(lis, x, y - e, z) - lire(lis, x, y + e, z), c1 = lire(lis, x, y, z - e) - lire(lis, x, y, z + e); const l = Math.hypot(a1, b1, c1) + .22; donnees[d + 10] = a1 / l; donnees[d + 11] = b1 / l; donnees[d + 12] = c1 / l; }
      if (r > .4) for (let c = 0; c < o.cibles.length; c++) { const b = o.cibles[c]; if (arrivees[c] > 1e8 && Math.abs(x - b.x) < b.l / 2 + r * .7 && Math.abs(z - (b.z || 0)) < b.p / 2 + r * .7 && y < SY + r + 2.2) arrivees[c] = t; }
      if (y < SY + r * 1.5 || boites.length) { const q = dt * .055 * r * (age < 1 ? .4 : 1), e2 = r * .8, n2 = DN / dep.l, i0 = Math.max(0, Math.floor((x - e2 - dep.x0) * n2)), i1 = Math.min(DN - 1, Math.floor((x + e2 - dep.x0) * n2)), k0 = Math.max(0, Math.floor((z - e2 - dep.z0) * n2)), k1 = Math.min(DN - 1, Math.floor((z + e2 - dep.z0) * n2)); for (let kk = k0; kk <= k1; kk++) for (let ii = i0; ii <= i1; ii++) { const c = ii + kk * DN; dep.q[c] += q; dep.t[c] += q * t; } }
    }
  }
  /* un pas de temps = des étapes courtes ; on peut s'arrêter entre deux */ let et = 0; const ETAPES = [(t) => { evenements(t); corps(t); }, densite, forces, () => { bords(); diverger(); }, ...Array.from({ length: 16 }, (_, i) => () => relaxer(i & 1 ? .5 : 0, i & 1 ? 1 : .5)), corriger, () => transporter(0, .5), () => transporter(.5, 1), (t) => { bords(); volutes(t); }];
  G.avancer = function (budget) { /* ms de calcul ; rend la part faite */
    const hor = typeof performance !== 'undefined' ? performance : Date, t0 = hor.now(); while (im < nT) { const t = im * dt; if (!et) { if (film.fini === false && t > (IM.length - 1) * pasF - dt * 2) break; if (film.fini && !G.clos) { G.clos = true; nT = Math.min(nT, Math.ceil(((film.duree || (IM.length - 1) * pasF) + o.apres) * o.cadence) + 1); if (im >= nT) break; } }
      ETAPES[et](t); if (++et === ETAPES.length) { et = 0; im++; } G.fait = im / nT; if (hor.now() - t0 >= (budget || 8)) break; }
    dep.version++; return G.fait;
  };
  /* image interpolée au temps t : remplit A (NF par volute), rend le nombre de volutes nées */
  G.lire = function (t, A) { const f = borne(t / dt, 0, Math.max(0, im - 1.001)), i = Math.floor(f), k = f - i, a = i * max * NF, b = Math.min(im - 1, i + 1) * max * NF; for (let n = 0; n < nb; n++) { const o1 = a + n * NF, o2 = b + n * NF, d = n * NF; if (im < 1 || nes[n] > t || morts[n] <= t) { A[d + 3] = 0; continue; } const vierge = donnees[o1 + 7] === 0 && donnees[o1 + 3] === 0, q = vierge ? 1 : k, o0 = vierge ? o2 : o1; for (let e = 0; e < NF; e++) A[d + e] = donnees[o0 + e] + (donnees[o2 + e] - donnees[o0 + e]) * q; if (vierge) A[d + 3] *= k; } return nb; };
  return G;
};
BF.nuage.NF = NF;
if (!T) return;

/* ═══ 2. la forme : un paquet de bosses rondes qui se recouvrent vraiment (chacune cache un peu la suivante : ce sont ces recouvrements que la plume cerne) ═══ */
/* la peau de chaque bosse : des festons (union de petites boules), cuits en hauteur pour les sommets et en cube { normale, pli } pour le dessin */
let peau = null;
function festons() {
  if (peau) return peau; const al = hasard(77), S = [[0, 0, 0, .86]], n = 30; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996, r = .22 + al() * al() * .26, c = [Math.cos(a) * q + (al() - .5) * .42, y + (al() - .5) * .42, Math.sin(a) * q + (al() - .5) * .42], l = Math.hypot(...c), k = 1.0 - r + (al() - .3) * .06; S.push([c[0] / l * k, c[1] / l * k, c[2] / l * k, r]); }
  const lancer = (x, y, z) => { let m = 0, m2 = 0, q = 0, q2 = 0; for (let i = 0; i < S.length; i++) { const s = S[i], b = x * s[0] + y * s[1] + z * s[2], c = s[0] * s[0] + s[1] * s[1] + s[2] * s[2] - s[3] * s[3], e = b * b - c; if (e <= 0) continue; const t = b + Math.sqrt(e); if (t > m) { m2 = m; q2 = q; m = t; q = i; } else if (t > m2) { m2 = t; q2 = i; } } return [m, m2, q, q2]; };
  const N = 128, faces = [], D = [[1, 0, 0, 0, 0, -1, 0, -1, 0], [-1, 0, 0, 0, 0, 1, 0, -1, 0], [0, 1, 0, 1, 0, 0, 0, 0, 1], [0, -1, 0, 1, 0, 0, 0, 0, -1], [0, 0, 1, 1, 0, 0, 0, -1, 0], [0, 0, -1, -1, 0, 0, 0, -1, 0]];
  for (const f of D) { const d = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (i + .5) / N * 2 - 1, b = (j + .5) / N * 2 - 1; let x = f[0] + a * f[3] + b * f[6], y = f[1] + a * f[4] + b * f[7], z = f[2] + a * f[5] + b * f[8]; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const [t, t2, q, q2] = lancer(x, y, z), s = S[q], s2 = S[q2], o = (j * N + i) * 4; d[o] = 127.5 + 127 * (x * t - s[0]) / s[3]; d[o + 1] = 127.5 + 127 * (y * t - s[1]) / s[3]; d[o + 2] = 127.5 + 127 * (z * t - s[2]) / s[3]; const ca = ((x * t - s[0]) * (x * t2 - s2[0]) + (y * t - s[1]) * (y * t2 - s2[1]) + (z * t - s[2]) * (z * t2 - s2[2])) / s[3] / s2[3]; d[o + 3] = Math.min(255, (t - t2) * 900 + Math.max(0, ca - .72) * 500); } const t = new T.DataTexture(d, N, N, T.RGBAFormat, T.UnsignedByteType); t.needsUpdate = true; faces.push(t); }
  const cube = new T.CubeTexture(faces); cube.format = T.RGBAFormat; cube.magFilter = T.LinearFilter; cube.minFilter = T.LinearMipmapLinearFilter; cube.generateMipmaps = true; cube.flipY = false; cube.needsUpdate = true; return peau = { lancer, cube };
}
let forme = null;
function paquet() {
  if (forme) return forme; const F = festons(), al = hasard(41), S = [[0, -.04, 0, .60]];
  for (const [n, d, r0, dr, dec] of [[7, .54, .36, .14, .3], [4, .72, .22, .10, 1.4]]) for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + dec, k = d * (.88 + al() * .26), c = [Math.cos(a) * q + (al() - .5) * .4, y + (al() - .5) * .4, Math.sin(a) * q + (al() - .5) * .4], l = Math.hypot(...c); S.push([c[0] / l * k * 1.08, c[1] / l * k * .94, c[2] / l * k, r0 + al() * dr]); }
  const geo = (d1, d2, combien) => { const P = [], N = [], X = [], L = S.slice(0, combien || S.length); L.forEach((s, i) => { const g = new T.IcosahedronGeometry(1, i < 8 ? d1 : d2), a = g.attributes.position, map = new Map(), id = []; for (let v = 0; v < a.count; v++) { let x = a.getX(v), y = a.getY(v), z = a.getZ(v); const c = Math.round(x * 5e3) + '_' + Math.round(y * 5e3) + '_' + Math.round(z * 5e3); if (!map.has(c)) { const q = Math.hypot(x, y, z); x /= q; y /= q; z /= q; map.set(c, P.length / 4); const hh = s[3] * F.lancer(x, y, z)[0], px = s[0] + x * hh, py = s[1] + y * hh, pz = s[2] + z * hh; let m = 1; L.forEach((o, k) => { if (k !== i) m = Math.min(m, Math.hypot(px - o[0], py - o[1], pz - o[2]) - o[3]); }); P.push(px, py, pz, i ? (i * .618) % 1 : .5); N.push(x, y, z, m); } id.push(map.get(c)); } for (let v = 0; v < id.length; v += 3) if (Math.max(N[id[v] * 4 + 3], N[id[v + 1] * 4 + 3], N[id[v + 2] * 4 + 3]) > -.015) X.push(id[v], id[v + 1], id[v + 2]); g.dispose(); });
    /* retire les sommets devenus inutiles */ const nu = new Map(), p = [], n = [], x = X.map((i) => { if (!nu.has(i)) { nu.set(i, p.length / 4); p.push(P[i * 4], P[i * 4 + 1], P[i * 4 + 2], P[i * 4 + 3]); n.push(N[i * 4], N[i * 4 + 1], N[i * 4 + 2], N[i * 4 + 3]); } return nu.get(i); }); return { v: new Float32Array(p), n: new Float32Array(n), ix: x }; };
  return forme = { geo, tres: geo(7, 5), fin: geo(4, 2), moyen: geo(2, 1), gros: geo(1, 0, 9), ombre: geo(1, 1, 1) };
}
const ROT = 'vec3 tq(vec4 q, vec3 v){ vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); } vec3 tqi(vec4 q, vec3 v){ return tq(vec4(-q.xyz, q.w), v); }';
BF.geoBosses = (d1, d2) => { paquet(); return forme.geo(d1, d2); };
BF.volutes = function (s, max) {
  const FC = R.FC, C = paquet(), I = (L) => { const g = new T.InstancedBufferGeometry(); g.setAttribute('aD', new T.BufferAttribute(L.v, 4)); g.setAttribute('aN', new T.BufferAttribute(L.n, 4)); g.setIndex(L.ix); return g; };
  const vert = (ombre) => `attribute vec4 aD, aN, iX, iQ; attribute vec4 iE; attribute vec3 iG; uniform float uTf; ${ombre ? '' : 'varying vec3 vN, vD, vP, vG; varying vec4 vE, vQ; varying vec2 vL;'} ${ROT}
  void main(){ if (iX.w < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec3 d = aD.xyz; float g = iE.z * 40.0; d += aN.xyz * (0.035 * sin(uTf * 1.6 + g + aD.w * 30.0) ); d *= vec3(1.0 + 0.16 * sin(g), 1.0 + 0.12 * sin(g * 1.7), 1.0); vec3 p = tq(iQ, d) * iX.w ${ombre ? '* 1.45' : ''}; p.y *= iE.x; p += iX.xyz; p.y = max(p.y, 0.03 + 0.02 * iX.w); ${ombre ? '' : 'vN = aN.xyz; vQ = iQ; vD = tq(iQ, normalize(d)); vP = p; vE = iE; vG = iG; vL = vec2(fract(aD.w + iE.z * 7.0), aN.w);'} gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
  const frag = `varying vec3 vN, vD, vP, vG; varying vec4 vE, vQ; varying vec2 vL; uniform samplerCube uCube; ${ROT} ${FC.GLSL.commun} ${BF.GLSL.ombre} ${BF.GLSL.hachB} uniform vec3 uPc[4]; uniform vec4 uFlash; uniform vec3 uTeinteD;
  void main(){ vec3 dl = normalize(vN); vec4 cu = textureCube(uCube, dl); vec3 n0 = tq(vQ, dl), n1 = tq(vQ, cu.xyz * 2.0 - 1.0), n = normalize(n0 * 0.70 + n1 * 0.55), V = normalize(uCam - vP); float dist = length(uCam - vP); vec2 uv = vec2(n.x * 0.9 + n.z * 0.7, n.y * 1.5) * 1.6; vec2 h2 = hachuresB(uv); float h = h2.x, grain = texture2D(uBruit, vP.xy * 0.10 + vP.z * 0.06).r;
    vec3 nb = normalize(n * 0.80 + normalize(vD) * 0.26 + vG * 0.75); float nl = dot(nb, uSol), enf = vE.y, om = ombreBF(vP + n * 0.5 + uSol * 0.9, 0.0025); om *= 1.0 - 0.5 * smoothstep(0.3, 0.95, enf); float base = smoothstep(0.0, 0.16, vL.y);
    float li = nl * 0.58 + 0.27 + 0.20 * n.y + (grain - 0.5) * 0.18; li *= mix(0.56, 1.0, om); li -= 0.26 * smoothstep(0.35, 1.0, enf) * (1.0 - 0.4 * n.y) + 0.20 * (1.0 - base) * smoothstep(0.5, -0.4, n0.y);
    float q = li + (h - 0.5) * 0.06; vec3 col = mix(uPc[3], uPc[2], smoothstep(0.02, 0.06, q)); col = mix(col, uPc[1], smoothstep(0.22, 0.27, q)); col = mix(col, uPc[0], smoothstep(0.50, 0.55, q)); col = mix(col, vec3(1.0, 0.985, 0.90), smoothstep(0.80, 0.84, q) * 0.8);
    col = mix(col, col * vec3(0.94, 0.98, 1.10), smoothstep(0.2, 0.9, n.y) * (1.0 - smoothstep(0.25, 0.5, q)) * 0.5); col = mix(col, col * vec3(1.05, 0.95, 0.85), smoothstep(0.0, -0.8, n.y) * 0.6);
    /* hachures à la base des bosses et dans l'ombre */ float nuit = 0.40 - li; float ha = trait(h, nuit * 1.05 + 0.02, 0.10) * 0.46; ha = max(ha, trait(h2.y, nuit * 0.9 - 0.26, 0.12) * 0.45); col = mix(col, uPc[3] * 0.50, ha * smoothstep(240.0, 50.0, dist));
    col = mix(col, col * vec3(1.0, 0.78, 0.55), vE.w); col += uFlash.rgb * uFlash.w * max(0.0, 0.4 + 0.6 * dot(n, normalize(uFlash.rgb)));
    /* festons : petits arcs sur le dos des plis */ { float fw = max(fwidth(cu.a), 0.006), pl = 0.5 + 1.3 * texture2D(uBruit, dl.xy * 0.6 + vE.z + vL.x).b; float tr = (1.0 - smoothstep(0.45 * pl * uPx, 1.15 * pl * uPx, cu.a / fw)) * smoothstep(-0.15, 0.40, n1.y - n0.y * 0.4 - 0.2 * n1.x + 0.5 * (pl - 1.1)) * smoothstep(0.55, 0.15, fw); col = mix(col, mix(uEncre, vec3(0.32, 0.19, 0.12), 0.6), tr * 0.50); col *= 1.0 - 0.08 * (1.0 - smoothstep(0.0, 0.35, cu.a)) * (1.0 - tr); }
    col *= uTeinteD;
    /* numéro de bosse sur le dos seulement : le tirage y trace un arc qui s'éteint vers la base */ float dos = smoothstep(-0.25, 0.20, n0.y - 0.2 * n0.x + (grain - 0.5) * 0.5); gl_FragColor = vec4(clamp(col, 0.0, 1.0), mix(0.83, 0.88 + 0.115 * vL.x, dos)); }`;
  const pal = [new T.Color(1.0, .945, .785), new T.Color(.955, .850, .650), new T.Color(.820, .665, .480), new T.Color(.560, .420, .320)];
  const un = FC.uniformes(Object.assign({ uCube: { value: festons().cube }, uTf: { value: 0 }, uPc: { value: pal }, uFlash: { value: new T.Vector4(0, 0, 0, 0) } }, BF.UO));
  const mat = new T.ShaderMaterial({ uniforms: un, vertexShader: vert(false), fragmentShader: frag }), matO = new T.ShaderMaterial({ uniforms: { uTf: un.uTf }, vertexShader: vert(true), fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' }); mat.toneMapped = false;
  const N = max || 700, dyn = (g, nom, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(nom, a); return a; };
  const lots = [C.tres, C.fin, C.moyen, C.gros].map((L) => { const g = I(L), l = { g, x: dyn(g, 'iX', 4), q: dyn(g, 'iQ', 4), e: dyn(g, 'iE', 4), p: dyn(g, 'iG', 3), n: 0 }; g.instanceCount = 0; l.mesh = new T.Mesh(g, mat); l.mesh.frustumCulled = false; l.mesh.renderOrder = 20; l.mesh.userData.sansOmbre = true; return l; });
  /* l'ombre se contente de la forme la plus simple, en un seul appel */ const go = I(C.ombre), oX = dyn(go, 'iX', 4), oQ = dyn(go, 'iQ', 4), oE = dyn(go, 'iE', 4), oG = dyn(go, 'iG', 3), mo2 = new T.Mesh(go, matO); mo2.frustumCulled = false; mo2.userData.ombre = matO; mo2.userData.seulOmbre = true; go.instanceCount = 0;
  const A = new Float32Array(N * NF), ordre = new Uint16Array(N), dist = new Float32Array(N), V = { groupe: new T.Group(), mat, palette: pal, uniformes: un, vivantes: 0 }; for (const l of lots) V.groupe.add(l.mesh); V.groupe.add(mo2); V.nuage = null; const pousser = (a, n, k) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = n > 0; };
  const GX = 72, GY = 45, couvert = new Uint8Array(GX * GY);
  V.maj = function (t, cam) {
    const G = V.nuage; un.uTf.value = t; for (const l of lots) l.n = 0; V.vivantes = 0; if (!G) { for (const l of lots) l.g.instanceCount = 0; go.instanceCount = 0; return; } const nb = G.lire(t, A), c = cam.position; let n = 0;
    for (let i = 0; i < nb; i++) { const k = i * NF; if (A[k + 3] < .05) continue; dist[i] = Math.hypot(A[k] - c.x, A[k + 1] - c.y, A[k + 2] - c.z) - A[k + 3]; ordre[n++] = i; }
    const o = ordre.subarray(0, n); o.sort((a, b) => dist[a] - dist[b]); V.vivantes = n; const kp = cam.projectionMatrix.elements[5] * (V.hauteur || 800) * .5;
    /* tri par ce qu'on voit : les volutes sont rangées de la plus proche à la plus lointaine ; une grille d'écran retient ce qui est déjà bouché, et celles qui sont entièrement derrière ne sont pas dessinées */
    const E = cam.matrixWorldInverse.elements, PM = cam.projectionMatrix.elements, asp = PM[5] / PM[0]; couvert.fill(0); let no2 = 0; V.montrees = 0;
    for (let j = 0; j < n; j++) { const i = o[j], k = i * NF; let r = A[k + 3]; const dc = dist[i] + r; if (dc < r * 2.1) { r = dc / 2.1; A[k + 3] = r; }
      if (A[k + 9] < .93 || j % 3 === 0) { const q4 = no2++ * 4; for (let d = 0; d < 4; d++) { oX.array[q4 + d] = A[k + d]; oQ.array[q4 + d] = A[k + 4 + d]; } oE.array[q4] = A[k + 8]; oE.array[q4 + 2] = G.graine[i]; }
      const x = A[k], y = A[k + 1], z = A[k + 2], vz = -(E[2] * x + E[6] * y + E[10] * z + E[14]); if (vz < -r) continue; const w = Math.max(.3, vz), sx = ((E[0] * x + E[4] * y + E[8] * z + E[12]) * PM[0] / w * .5 + .5) * GX, sy = ((E[1] * x + E[5] * y + E[9] * z + E[13]) * PM[5] / w * .5 + .5) * GY, ry = r * PM[5] / w * .5 * GY, rx = ry / asp * GX / GY, R1 = 1.22; if (sx + rx * R1 < 0 || sx - rx * R1 > GX || sy + ry * R1 < 0 || sy - ry * R1 > GY) continue;
      if (vz > r * 2) { const a0 = Math.max(0, Math.floor(sx - rx * R1)), a1 = Math.min(GX - 1, Math.floor(sx + rx * R1)), b0 = Math.max(0, Math.floor(sy - ry * R1)), b1 = Math.min(GY - 1, Math.floor(sy + ry * R1)); let libre = false; for (let b = b0; b <= b1 && !libre; b++) for (let a = a0; a <= a1; a++) if (!couvert[b * GX + a]) { const u = (Math.max(a, Math.min(a + 1, sx)) - sx) / rx, v = (Math.max(b, Math.min(b + 1, sy)) - sy) / ry; if (u * u + v * v < R1 * R1) { libre = true; break; } } if (!libre) continue;
        if (A[k + 8] > .85) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) { const u = Math.max(Math.abs(a - sx), Math.abs(a + 1 - sx)) / rx, v = Math.max(Math.abs(b - sy), Math.abs(b + 1 - sy)) / ry; if (u * u + v * v < .62) couvert[b * GX + a] = 1; } }
      V.montrees++; const px = r / Math.max(2, dc) * kp * (V.detail || 1) * (1 - .62 * liss(.45, .9, A[k + 9])), l = lots[px > 250 ? 0 : px > 124 ? 1 : px > 46 ? 2 : 3], m = l.n++ * 4; for (let d = 0; d < 4; d++) { l.x.array[m + d] = A[k + d]; l.q.array[m + d] = A[k + 4 + d]; } l.e.array[m] = A[k + 8]; l.e.array[m + 1] = A[k + 9]; l.e.array[m + 2] = G.graine[i]; l.e.array[m + 3] = G.teinte[i]; const g3 = (l.n - 1) * 3; for (let d = 0; d < 3; d++) l.p.array[g3 + d] = A[k + 10 + d]; }
    for (const l of lots) { l.g.instanceCount = l.n; pousser(l.x, l.n, 4); pousser(l.q, l.n, 4); pousser(l.e, l.n, 4); pousser(l.p, l.n, 3); } go.instanceCount = no2; pousser(oX, no2, 4); pousser(oQ, no2, 4); pousser(oE, no2, 4);
  };
  V.donnees = A; return V;
};
})(typeof window !== 'undefined' ? window : globalThis);

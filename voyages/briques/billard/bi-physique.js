/* Le billard · la physique, sans DOM : pas fixe et fin, glissement puis roulement, effets, bandes, poches, relief, et les boules à caractère.
   Repère : plan x (long) z (court), y en haut. Mètres, secondes. */
(function (r) {
  'use strict';
  const BI = r.BI = r.BI || {};
  const G = 9.81, H = 1 / 600;
  const P = BI.P = { lx: 1.4, lz: .7, R: .038, mords: .086, Vmax: 5.2 };
  /* les huit à caractère : masse, rayon, rebond de bande, frottement (facteur) */
  const CAR = BI.CARACTERES = {
    blanche: {}, pleine: {},
    bombe: { m: 1.3, nom: 'La Bombe', dit: 'Saute à la première boule qu’elle touche.' },
    aimant: { m: 1.4, nom: 'L’Aimant', dit: 'Amoureux : il rappelle tout le monde à lui.' },
    neige: { m: 1, nom: 'La Boule de neige', dit: 'Laisse une plaque de givre : on y file.' },
    savon: { m: .8, mu: .35, nom: 'La Savonnette', dit: 'Glisse, zigzague et mousse.' },
    gluante: { m: 1.1, e: .25, mu: 1.5, nom: 'La Gluante', dit: 'Emmène avec elle la première venue.' },
    dormeuse: { m: 2.6, r: 1.18, e: .35, mu: 2.2, nom: 'La Dormeuse', dit: 'Très lourde. Elle sème son sable.' },
    ressort: { m: .75, e: 1.08, mu: .8, nom: 'Le Ressort', dit: 'Repart des bandes plus vite qu’il n’arrive.' },
    panique: { m: .9, nom: 'La Panique', dit: 'S’enfuit avant qu’on la touche.' }
  };
  BI.boule = (id, type, x, z, o = {}) => { const c = CAR[type] || {}; return Object.assign({ id, type, x, z, y: 0, vx: 0, vz: 0, vy: 0, wx: 0, wy: 0, wz: 0, r: P.R * (c.r || 1), m: c.m || 1, e: c.e === undefined ? .78 : c.e, mu: c.mu || 1, on: true, charge: 0, t: 0, dodo: 0, lien: null, air: false }, o); };
  BI.changer = (b, type) => { const n = BI.boule(b.id, type, b.x, b.z); Object.assign(b, { type, r: n.r, m: n.m, e: n.e, mu: n.mu, charge: 0, t: 0 }); };
  /* les bandes du billard, coupées aux six poches ; (nx, nz) : vers le tapis */
  BI.table = () => {
    const { lx, lz } = P, c = .105, m = .082, q = .055, S = [], P6 = [];
    const seg = (ax, az, bx, bz, nx, nz, dos) => S.push({ ax, az, bx, bz, nx, nz, dos });
    for (const s of [-1, 1]) {
      const z = s * lz, x = s * lx;
      for (const [a, b] of [[-lx + c, -m], [m, lx - c]]) { seg(a, z, b, z, 0, -s, true); }
      seg(x, -lz + c, x, lz - c, -s, 0, true);
      for (const [a, d] of [[-lx + c, -1], [-m, 1], [m, -1], [lx - c, 1]]) seg(a, z, a + d * q * (Math.abs(a) < .2 ? .35 : .8), z + s * q);
      for (const [a, d] of [[-lz + c, -1], [lz - c, 1]]) seg(x, a, x + s * q, a + d * q * .8);
    }
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) P6.push({ x: x * (lx + .022), z: z * (lz + (x ? .022 : .05)), r: x ? P.mords : .075, n: P6.length });
    return { boules: [], segments: S, trous: P6, zones: [], ev: [], t: 0, relief: null, lx: lx + .07, lz: lz + .08, reste: 0 };
  };
  const V = (b) => Math.hypot(b.vx, b.vz);
  BI.bouge = (M) => M.boules.some((b) => b.on && (b.vx || b.vz || b.wy || b.air || b.t > 0));
  /* le coup de queue : force en m/s, effet ex (côté) ey (dessus +, rétro −) de −1 à 1 */
  BI.frapper = (M, b, dx, dz, v, ex = 0, ey = 0) => {
    const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n; b.lien = null; M.boules.forEach((o) => { if (o.lien === b) o.lien = null; });
    b.vx = dx * v; b.vz = dz * v; const k = ey * 1.6 * v / b.r; b.wx = dz * k; b.wz = -dx * k; b.wy = -ex * 1.3 * v / b.r; b.dodo = 0; M.t = 0;
    b.charge = b.type === 'ressort' ? 6 : b.type === 'panique' ? 3 : b.type === 'bombe' || b.type === 'neige' || b.type === 'gluante' ? 1 : b.type === 'dormeuse' ? 9 : 0;
    b.t = b.type === 'aimant' ? 3.5 : 0; b.seme = 0;
  };
  function avancer(M, b, h, vieux) {
    if (b.air) { b.x += b.vx * h; b.z += b.vz * h; b.vy -= G * h; b.y += b.vy * h; const s = M.relief ? M.relief(b.x, b.z).h : 0; if (b.y <= s) { b.y = s; if (b.vy < -.7) { M.ev.push({ k: 'sol', b, f: -b.vy }); b.vy *= -.32; b.vx *= .8; b.vz *= .8; } else { b.air = false; b.vy = 0; } } return; }
    let mu = b.mu, glace = 1;
    for (const z of M.zones) { const dx = b.x - z.x, dz = b.z - z.z; if (dx * dx + dz * dz < z.r * z.r) { if (z.k === 'givre') { mu *= .22; glace = .2; } else if (z.k === 'sable') mu *= 4; else if (z.k === 'mousse') mu *= 2.2; } }
    const ms = .2 * mu * G * glace, mr = .034 * mu * G + (M.t > 14 ? (M.t - 14) * .4 : 0);
    const ux = b.vx + b.r * b.wz, uz = b.vz - b.r * b.wx, u = Math.hypot(ux, uz);
    if (!M.relief && u > 3.5 * ms * h + 1e-4 && M.t < 14) {   // elle glisse
      const ax = -ms * ux / u, az = -ms * uz / u; b.vx += ax * h; b.vz += az * h; b.wx -= 2.5 * az / b.r * h; b.wz += 2.5 * ax / b.r * h;
    } else {   // elle roule
      let v = V(b), gx = 0, gz = 0, pente = 0;
      if (M.relief) { const q = M.relief(b.x, b.z); gx = q.gx; gz = q.gz; pente = Math.hypot(gx, gz); const k = G * 5 / 7 / (1 + pente * pente) * h; b.vx -= gx * k; b.vz -= gz * k; v = V(b); }
      const f = (M.relief ? (.055 * mu * G + v * .25) * (M.frein ? M.frein(b.x, b.z) : 1) : mr + v * v * .012) * h + (M.t > 14 ? v * (M.t - 14) * h : 0);
      if (v <= f) { b.vx = b.vz = 0; } else { b.vx *= 1 - f / v; b.vz *= 1 - f / v; }
      b.wx = b.vz / b.r; b.wz = -b.vx / b.r;
    }
    if (b.wy) { const d = (7 + Math.abs(b.wy) * .6) * h; b.wy = Math.abs(b.wy) <= d ? 0 : b.wy - Math.sign(b.wy) * d; }
    if (b.type === 'savon') { const v = V(b); if (v > .15) { const a = Math.sin(M.t * 11 + b.id) * 2.4 * h, c = Math.cos(a), s = Math.sin(a), x = b.vx; b.vx = x * c - b.vz * s; b.vz = x * s + b.vz * c; } }
    const v = V(b);
    if (v < .012) { b.dodo += h; if (b.dodo > .18 && (!M.relief || Math.hypot(M.relief(b.x, b.z).gx, M.relief(b.x, b.z).gz) < .075 || b.dodo > .9)) { b.vx = b.vz = b.wx = b.wz = 0; if (v === 0) b.wy = 0; } if (M.relief && b.dodo > 1.6) b.vx = b.vz = 0; } else b.dodo = 0;
    b.x += b.vx * h; b.z += b.vz * h;
    if (M.relief) { const s = M.relief(b.x, b.z); const y = s.h; if (b.y - y > .022 || b.y - y > .012 && v > .7) { b.air = true; b.vy = Math.max(0, (b.y - vieux) / h); M.ev.push({ k: 'saut', b }); } else b.y = y; }
  }
  function choc(M, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, s = a.r + b.r, d2 = dx * dx + dz * dz; if (d2 >= s * s || Math.abs(dy) > s * .8) return;
    const d = Math.sqrt(d2) || 1e-6, nx = d2 ? dx / d : 1, nz = d2 ? dz / d : 0, p = s - d, ma = 1 / a.m, mb = 1 / b.m, k = p / (ma + mb);
    a.x -= nx * k * ma; a.z -= nz * k * ma; b.x += nx * k * mb; b.z += nz * k * mb;
    const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (vn >= 0) return;
    const e = vn < -.08 ? .945 : .2, J = -(1 + e) * vn / (ma + mb);
    a.vx -= J * nx * ma; a.vz -= J * nz * ma; b.vx += J * nx * mb; b.vz += J * nz * mb; if (vn < -.04) a.dodo = b.dodo = 0;
    if (vn < -.05) M.ev.push({ k: 'choc', a, b, f: -vn });
    for (const [q, o] of [[a, b], [b, a]]) {
      if (q.type === 'bombe' && q.charge && -vn > .15) { q.charge = 0; sauter(M, q); }
      else if (q.type === 'neige' && q.charge) { q.charge = 0; M.zones.push({ k: 'givre', x: q.x, z: q.z, r: .26, vie: 3 }); M.ev.push({ k: 'givre', b: q }); }
      else if (q.type === 'gluante' && q.charge && !o.lien) { q.charge = 0; o.lien = q; const vx = (q.vx * q.m + o.vx * o.m) / (q.m + o.m), vz = (q.vz * q.m + o.vz * o.m) / (q.m + o.m); q.vx = o.vx = vx; q.vz = o.vz = vz; M.ev.push({ k: 'colle', a: q, b: o }); }
      if (q.lien === o) q.lien = null;
    }
  }
  function sauter(M, q) {
    M.ev.push({ k: 'boum', b: q });
    for (const o of M.boules) { if (o === q || !o.on) continue; const dx = o.x - q.x, dz = o.z - q.z, d = Math.hypot(dx, dz) || 1e-3; if (d > .55) continue; const k = 2.4 * (1 - d / .55) / Math.sqrt(o.m); o.vx += dx / d * k; o.vz += dz / d * k; o.dodo = 0; o.lien = null; }
    q.vx *= .2; q.vz *= .2; q.saute = true;
  }
  function bande(M, b, s) {
    const ex = s.bx - s.ax, ez = s.bz - s.az, l2 = ex * ex + ez * ez; let t = ((b.x - s.ax) * ex + (b.z - s.az) * ez) / l2;
    let nx, nz, p;
    if (s.dos && t >= 0 && t <= 1) { const d = (b.x - s.ax) * s.nx + (b.z - s.az) * s.nz; if (d >= b.r || d < -.06) return; nx = s.nx; nz = s.nz; p = b.r - d; }
    else { t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = b.x - s.ax - ex * t, dz = b.z - s.az - ez * t, d = Math.hypot(dx, dz); if (d >= b.r || d < 1e-6) return; nx = dx / d; nz = dz / d; p = b.r - d; }
    if (s.sol !== undefined ? b.y > s.sol - .018 : b.air && b.y > .06) return;
    b.x += nx * p; b.z += nz * p; const vn = b.vx * nx + b.vz * nz; if (vn >= 0) return;
    let e = s.e || b.e; if (b.type === 'ressort') e = b.charge > 0 ? 1.08 : .8;
    const tx = -nz, tz = nx; let vt = b.vx * tx + b.vz * tz; vt = vt * .92 + (M.relief ? 0 : b.r * b.wy * .28); b.wy *= .55;
    let n = -vn * e; if (b.type === 'ressort' && b.charge > 0) { b.charge--; n = Math.min(n, 3.4); }
    b.vx = nx * n + tx * vt; b.vz = nz * n + tz * vt; b.wx = b.wx * .4 + b.vz / b.r * .6; b.wz = b.wz * .4 - b.vx / b.r * .6; if (vn < -.04) b.dodo = 0;
    if (vn < -.06) M.ev.push({ k: 'bande', b, f: -vn });
  }
  function caracteres(M, h) {
    for (const b of M.boules) {
      if (!b.on) continue;
      if (b.type === 'aimant' && b.t > 0) { b.t -= h; for (const o of M.boules) { if (o === b || !o.on) continue; const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz); if (d > .5 || d < b.r + o.r + .004) continue; const k = 1.5 * (1 - d / .5) * h / o.m; o.vx += dx / d * k; o.vz += dz / d * k; o.dodo = 0; } if (b.t < 0) b.t = 0; }
      if (b.type === 'panique' && b.charge > 0) { for (const o of M.boules) { if (o === b || !o.on) continue; const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz); if (d > .17) continue; if ((o.vx - b.vx) * dx + (o.vz - b.vz) * dz < .05 * d) continue; const k = Math.min(1.5, Math.hypot(o.vx, o.vz) * .9 + .3), c = (dx * o.vz - dz * o.vx) > 0 ? -1 : 1; b.vx = (dx / d * .6 - dz / d * c * .8) * k; b.vz = (dz / d * .6 + dx / d * c * .8) * k; b.charge--; b.dodo = 0; M.ev.push({ k: 'fuite', b }); break; } }
      if ((b.type === 'dormeuse' && b.charge > 0) || b.type === 'savon') { const v = V(b); if (v > .05) { b.seme = (b.seme || 0) + v * h; if (b.seme > .2) { b.seme = 0; const savon = b.type === 'savon'; M.zones.push({ k: savon ? 'mousse' : 'sable', x: b.x, z: b.z, r: .065, vie: 2 }); if (!savon) b.charge--; while (M.zones.length > 36) M.zones.shift(); } } }
      if (b.lien) { const o = b.lien; if (!o.on) { b.lien = null; continue; } const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 1e-6, s = b.r + o.r, p = (d - s) / (b.m + o.m), nx = dx / d, nz = dz / d; b.x -= nx * p * o.m; b.z -= nz * p * o.m; o.x += nx * p * b.m; o.z += nz * p * b.m; const vn = (b.vx - o.vx) * nx + (b.vz - o.vz) * nz; b.vx -= nx * vn * o.m / (b.m + o.m); b.vz -= nz * vn * o.m / (b.m + o.m); o.vx += nx * vn * b.m / (b.m + o.m); o.vz += nz * vn * b.m / (b.m + o.m); }
    }
  }
  /* les plots : troncs, piliers, carapace */
  function plot(M, b, p) {
    const dx = b.x - p.x, dz = b.z - p.z, s = b.r + p.r, d2 = dx * dx + dz * dz; if (d2 >= s * s || d2 < 1e-10 || (b.air && b.y > (p.h || .12))) return;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d; b.x = p.x + nx * s; b.z = p.z + nz * s; const vn = b.vx * nx + b.vz * nz; if (vn >= 0) return;
    const e = p.e || .65; b.vx -= (1 + e) * vn * nx; b.vz -= (1 + e) * vn * nz; if (vn < -.04) b.dodo = 0; if (vn < -.06) M.ev.push({ k: 'plot', b, p, f: -vn });
  }
  /* l'eau : elle freine, éclabousse, et garde celles qui traînent */
  function eau(M, b, h) {
    const E = M.eau, ou = E.dans(b.x, b.z);
    if (ou !== 1 || b.y > E.y + .004) { if (!ou) { b.rx = b.x; b.rz = b.z; } b.mouille = 0; return; }
    const v = V(b); b.vx *= 1 - 1.7 * h; b.vz *= 1 - 1.7 * h;
    if (!b.mouille && v > .15) M.ev.push({ k: 'eclabousse', b, f: v }); b.mouille = (b.mouille || 0) + h; if (v > .35 && b.mouille > .07) { b.mouille = .001; M.ev.push({ k: 'eclabousse', b, f: v * .6 }); }
    if (v < .16) { b.on = false; b.vx = b.vz = b.wx = b.wz = 0; b.dodo = 1; M.ev.push({ k: 'plouf', b }); }
  }
  function trous(M, b) {
    for (const t of M.trous) {
      const dx = b.x - t.x, dz = b.z - t.z; if (dx * dx + dz * dz > t.r * t.r || (b.air && b.y > (t.h || 0) + .02)) continue;
      if (t.vmax && V(b) > t.vmax) continue;
      b.on = false; b.vx = b.vz = b.wx = b.wy = b.wz = 0; b.t = 0; b.lien = null; b.air = false; M.ev.push({ k: 'trou', b, t }); return;
    }
    if (Math.abs(b.x) > M.lx || Math.abs(b.z) > M.lz) { if (M.relief) { b.x = Math.max(-M.lx, Math.min(M.lx, b.x)); b.z = Math.max(-M.lz, Math.min(M.lz, b.z)); b.vx *= -.5; b.vz *= -.5; return; } const t = M.trous.reduce((a, c) => (Math.hypot(c.x - b.x, c.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? c : a)); b.on = false; b.vx = b.vz = b.wy = 0; b.t = 0; M.ev.push({ k: 'trou', b, t }); }
  }
  function un(M, h) {
    M.t += h;
    for (const b of M.boules) if (b.on && (b.vx || b.vz || b.wy || b.air || M.relief && b.dodo < .2)) avancer(M, b, h, b.y);
    caracteres(M, h);
    for (let it = 0; it < 3; it++) {
      const L = M.boules;
      for (let i = 0; i < L.length; i++) if (L[i].on) for (let j = i + 1; j < L.length; j++) if (L[j].on) choc(M, L[i], L[j]);
      for (const b of L) if (b.on) { for (const s of M.segments) bande(M, b, s); if (M.plots) for (const p of M.plots) plot(M, b, p); }
    }
    for (const b of M.boules) if (b.on) { const v = V(b); if (v > 7) { b.vx *= 7 / v; b.vz *= 7 / v; } if (M.eau && (b.vx || b.vz)) eau(M, b, h); if (b.on) trous(M, b); }
    if (M.t > 24) for (const b of M.boules) { b.vx = b.vz = b.wx = b.wy = b.wz = 0; b.t = 0; b.air = false; }
  }
  /* avance de dt secondes ; les événements s'accumulent dans M.ev */
  BI.pas = (M, dt) => { M.reste += dt; let n = Math.min(Math.floor(M.reste / H), 90); M.reste -= n * H; if (M.reste > H) M.reste = 0; while (n--) un(M, H); };
  /* fin d'un coup : les traces au sol vieillissent */
  BI.vieillir = (M) => { M.zones = M.zones.filter((z) => --z.vie > 0); };
  /* jusqu'où va la blanche : première boule ou première bande */
  BI.viser = (M, b, dx, dz) => {
    let t = 9, boule = null, mur = null;
    for (const o of M.boules) { if (o === b || !o.on) continue; const ex = o.x - b.x, ez = o.z - b.z, p = ex * dx + ez * dz, s = b.r + o.r, q = ex * ex + ez * ez - p * p; if (p <= 0 || q > s * s) continue; const u = p - Math.sqrt(s * s - q); if (u < t) { t = u; boule = o; } }
    for (const s of M.segments) { if (!s.dos) continue; const vn = dx * s.nx + dz * s.nz; if (vn >= -1e-4) continue; const u = (b.r - ((b.x - s.ax) * s.nx + (b.z - s.az) * s.nz)) / vn; if (u < 0 || u >= t) continue; const x = b.x + dx * u, z = b.z + dz * u, k = ((x - s.ax) * (s.bx - s.ax) + (z - s.az) * (s.bz - s.az)) / ((s.bx - s.ax) ** 2 + (s.bz - s.az) ** 2); if (k < 0 || k > 1) continue; t = u; boule = null; mur = s; }
    if (t === 9) t = .5;
    return { t, x: b.x + dx * t, z: b.z + dz * t, boule, mur };
  };
  if (typeof module !== 'undefined') module.exports = BI;
})(typeof window !== 'undefined' ? window : globalThis);

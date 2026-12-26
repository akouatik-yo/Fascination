/* La peau du ciel · la rupture : trou né au point touché, bourrelet qui grossit et se plisse, gouttelettes, perles sur l'anneau.
   Tout est fonction du temps depuis le contact (rien n'est accumulé) : au ralenti comme en vrai, le même éclat, sans saccade. */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const E = BU.eclat = { liste: [], perles: [], max: 700, vus: 0 };
  const h = BU.hasard ? BU.hasard(11) : Math.random; if (!h.entre) h.entre = (a, b) => a + (b - a) * h();
  const norme = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const M = (b, n) => { const Q = b.Q, C = b.Qc, k = b.fixe ? 0.25 : 1, q = (i) => Q[i] * k + C[i]; return [(1 + q(0)) * n[0] + q(3) * n[1] + q(4) * n[2], q(3) * n[0] + (1 + q(1)) * n[1] + q(5) * n[2], q(4) * n[0] + q(5) * n[1] + (1 + q(2)) * n[2]]; };
  E.M = M;
  /* ev : événement « eclat » de BU.bulles, t : temps de la scène */
  E.ajouter = (ev, t) => {
    const b = ev.bulle, r = b.r, dir = norme(ev.dir), a = norme(Math.abs(dir[1]) < 0.9 ? croix([0, 1, 0], dir) : croix([1, 0, 0], dir)), c = croix(dir, a);
    /* 4 à 6 m/s : la bulle immense met 6 centièmes de seconde, une petite moins d'un centième (deux images au moins pour l'œil) */
    const V = 380 + 12 * r, T = Math.max(0.018, Math.PI * r / V), fin = b.fixe ? Math.PI - Math.asin(Math.min(1, BU.bulles.anneau.a / r)) * 0.5 : Math.PI;
    const e = { b, dir, a, c, r, t0: t, T, V, fin, m: Math.round(8 + 7 * Math.sqrt(r)), g: h() * 40, plan: null, gouttes: [] };
    if (ev.paire) { const u = ev.paire.u; e.plan = [-u[0], -u[1], -u[2], -(b.x * u[0] + b.y * u[1] + b.z * u[2]) - ev.paire.x]; }
    const occupe = E.liste.reduce((s, x) => s + x.gouttes.length, 0), n = Math.min(Math.round(16 + 26 * r), Math.max(10, E.max - occupe));
    for (let i = 0; i < n; i++) {
      const s = 0.10 + 0.88 * Math.pow(h(), 0.8), th = s * Math.PI, phi = (Math.floor(h() * e.m) + 0.5 + 0.35 * (h() - 0.5)) / e.m * 6.28318, cp = Math.cos(phi), sp = Math.sin(phi), ct = Math.cos(th), st = Math.sin(th);
      const cote = [a[0] * cp + c[0] * sp, a[1] * cp + c[1] * sp, a[2] * cp + c[2] * sp], N = [dir[0] * ct + cote[0] * st, dir[1] * ct + cote[1] * st, dir[2] * ct + cote[2] * st], tg = [-dir[0] * st + cote[0] * ct, -dir[1] * st + cote[1] * ct, -dir[2] * st + cote[2] * ct], w = M(b, N);
      const v = V * h.entre(0.10, 0.42), dehors = h.entre(-0.05, 0.55), taille = (0.020 + 0.075 * Math.pow(h(), 3)) * (0.75 + 0.12 * r) * (r < 2 ? 0.8 : 1);
      if (e.plan && w[0] * r * e.plan[0] + w[1] * r * e.plan[1] + w[2] * r * e.plan[2] < -ev.paire.x) continue;
      if (b.fixe && b.y + w[1] * r < 0.1) continue;
      e.gouttes.push({ t: s * T, x: b.x + w[0] * r, y: b.y + w[1] * r, z: b.z + w[2] * r, vx: b.vx + tg[0] * v + N[0] * v * dehors + (h() - 0.5) * v * 0.3, vy: b.vy + tg[1] * v + N[1] * v * dehors + (h() - 0.5) * v * 0.3, vz: b.vz + tg[2] * v + N[2] * v * dehors + (h() - 0.5) * v * 0.3, r: taille, tau: 0.03 + 0.9 * taille, vie: h.entre(0.45, 1.3) });
    }
    if (b.fixe) for (let i = 0; i < 16; i++) E.perler(t + T * (0.9 + h()), h() * 6.283, h.entre(0.10, 0.23));
    E.liste.push(e); E.vus++; return e;
  };
  E.perler = (t, phi, r) => { E.perles.push({ t, phi, r, chute: 0 }); if (E.perles.length > 60) E.perles.shift(); };
  /* angle du trou et rayon du bourrelet à l'instant t ; null quand la membrane a fini de disparaître */
  E.etat = (e, t) => { const s = (t - e.t0) / e.T; if (s >= 1) return null; const th = Math.max(0.012, s * e.fin), p = Math.min(3.2, Math.tan(Math.min(1.45, th / 2))); return { th, s, bourrelet: (0.055 + 0.125 * Math.sqrt(p)) * Math.sqrt(e.r / 5) * (0.35 + 0.65 * Math.min(1, e.r / 4)), pli: Math.min(1, s * 1.7) }; };
  E.position = (g, a, o) => { const k = g.tau * (1 - Math.exp(-a / g.tau)), vt = -Math.min(120, 981 * g.tau); o[0] = g.x + g.vx * k; o[1] = g.y + g.vy * k + vt * (a - k); o[2] = g.z + g.vz * k; return o; };
  E.menage = (t) => { for (let i = E.liste.length; i--;) { const e = E.liste[i]; if (t - e.t0 > e.T + 1.4) E.liste.splice(i, 1); } };
  E.vider = () => { E.liste.length = 0; };
})(typeof window !== 'undefined' ? window : globalThis);

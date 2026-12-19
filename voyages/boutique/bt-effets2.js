/* Voyages · boutique — effets d'ambiance supplémentaires (même interface que bt-ambiance.js) :
   lueur (vacillement, respiration), pluie, ondulation (anneaux de gouttes, caustiques), gouttes, reflet, ciel, brume, appel (rappel périodique d'un objet). */
(function () {
  'use strict';
  const BT = window.BT, A = BT.ambiance, E = BT.effets;
  const rgb = A.rgb, R0 = (s) => BT.hasard(s);
  const halo = (c, col, x, y, r, a) => { c.globalAlpha = a; c.drawImage(A.lueur(col), x - r, y - r, r * 2, r * 2); };
  const zoneDe = (z, m) => z || [0, 0, m.l, m.h];
  const nombre = (n) => Math.max(1, Math.round(n * A.qualite));

  /* lueur diégétique qui vacille : { points:[[x,y]…] | x,y, r, couleur, vacillement, respiration } */
  E.lueur = (p) => {
    const pts = p.points || [[p.x, p.y]], r = p.r || 60, col = p.couleur || '#ffb060', vac = p.vacillement == null ? 0.2 : p.vacillement, resp = p.respiration || 0;
    return { maj() {}, dessiner(c, t) {
      c.globalCompositeOperation = 'lighter';
      pts.forEach((q, i) => { const f = Math.sin(t * 7.3 + i * 2.1) * 0.5 + Math.sin(t * 17.9 + i) * 0.3 + Math.sin(t * 3.1 + i * 5) * 0.2, k = resp ? 0.5 + 0.5 * Math.sin(t * 6.283 / resp + i) : 0.6; halo(c, col, q[0], q[1], r * (1 + f * vac * 0.4), Math.max(0.05, Math.min(1, 0.45 + f * vac + k * 0.25))); });
    } };
  };

  /* pluie : traits obliques dans une zone : { zone, n, angle, intensite, couleur } */
  E.pluie = (p, m) => {
    const z = zoneDe(p.zone, m), N = Math.round((p.n || 140) * (p.intensite || 1)), R = R0(7), ang = (p.angle == null ? 12 : p.angle) * Math.PI / 180, L = p.longueur || 34, v = p.vitesse || 900;
    const P = []; for (let i = 0; i < N; i++) P.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3], v: 0.7 + R() * 0.6, a: 0.25 + R() * 0.4 });
    const dx = Math.sin(ang), dy = Math.cos(ang);
    return { maj(dt) { for (const q of P) { q.x += dx * v * q.v * dt; q.y += dy * v * q.v * dt; if (q.y > z[1] + z[3] || q.x > z[0] + z[2] + 60) { q.y = z[1] - 20; q.x = z[0] + R() * z[2] - dy * 40; } } },
      dessiner(c) { c.globalCompositeOperation = 'lighter'; const [r, g, b] = rgb(p.couleur || '#bcd0e8'); c.lineWidth = 1.5; c.lineCap = 'round'; const n = nombre(P.length); for (let i = 0; i < n; i++) { const q = P[i]; c.strokeStyle = `rgba(${r},${g},${b},${q.a * (p.force || 0.6)})`; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - dx * L * q.v, q.y - dy * L * q.v); c.stroke(); } c.globalAlpha = 1; } };
  };

  /* anneaux qui s'élargissent (gouttes dans une flaque, caustiques) : { zone, couleur, periode, nombre } */
  E.ondulation = (p, m) => {
    const z = zoneDe(p.zone, m), N = p.nombre || 5, R = R0(13), per = p.periode || 2.4, col = p.couleur || '#cfe4ff';
    const P = []; for (let i = 0; i < N; i++) P.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3], ph: R() * per, per: per * (0.7 + R() * 0.8), r: Math.min(z[2], z[3]) * (0.06 + R() * 0.08) });
    return { maj() {}, dessiner(c, t) {
      c.globalCompositeOperation = 'lighter'; const [r, g, b] = rgb(col);
      for (const q of P) { const k = ((t + q.ph) % q.per) / q.per; c.globalAlpha = (1 - k) * 0.55; c.strokeStyle = `rgb(${r},${g},${b})`; c.lineWidth = 1.6; c.beginPath(); c.ellipse(q.x, q.y, q.r * (0.2 + k), q.r * (0.2 + k) * 0.32, 0, 0, 6.283); c.stroke(); }
      if (p.caustiques) { c.globalAlpha = 0.12; for (let i = 0; i < 9; i++) { const x = z[0] + (Math.sin(t * 0.3 + i * 1.7) * 0.5 + 0.5) * z[2], y = z[1] + (Math.cos(t * 0.23 + i * 2.3) * 0.5 + 0.5) * z[3]; halo(c, col, x, y, Math.min(z[2], z[3]) * 0.22, 0.14); } }
    } };
  };

  /* une goutte qui se forme, tombe et fait un rond : { zone, periode, couleur } */
  E.gouttes = (p, m) => {
    const z = zoneDe(p.zone, m), per = p.periode || 3, R = R0(3); let x = z[0] + z[2] / 2, debut = -R() * per;
    return { maj(dt, t) { if (t - debut > per) { debut = t + R() * per * 0.5; x = z[0] + R() * z[2]; } },
      dessiner(c, t) { const k = (t - debut) / per; if (k < 0 || k > 1) return; c.globalCompositeOperation = 'lighter'; const col = p.couleur || '#cfe4ff';
        if (k < 0.55) { const kk = k / 0.55, y = z[1] + kk * kk * z[3] * 0.9; halo(c, col, x, y, 6, 0.8); }
        else { const kk = (k - 0.55) / 0.45; c.globalAlpha = (1 - kk) * 0.6; c.strokeStyle = col; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, z[1] + z[3] * 0.9, 4 + kk * 26, (4 + kk * 26) * 0.3, 0, 0, 6.283); c.stroke(); } } };
  };

  /* reflet qui glisse sur une surface : { zone, periode, couleur } */
  E.reflet = (p, m) => {
    const z = zoneDe(p.zone, m), per = p.periode || 11, col = p.couleur || '#ffffff';
    return { maj() {}, dessiner(c, t) { const k = (t % per) / per; if (k > 0.35) return; const kk = k / 0.35, a = Math.sin(kk * Math.PI) * 0.22, x = z[0] - z[2] * 0.2 + kk * z[2] * 1.4; c.globalCompositeOperation = 'lighter'; c.save(); c.beginPath(); c.rect(z[0], z[1], z[2], z[3]); c.clip(); const g = c.createLinearGradient(x - z[2] * 0.18, 0, x + z[2] * 0.18, 0); const [r, gg, b] = rgb(col); g.addColorStop(0, `rgba(${r},${gg},${b},0)`); g.addColorStop(0.5, `rgba(${r},${gg},${b},${a})`); g.addColorStop(1, `rgba(${r},${gg},${b},0)`); c.fillStyle = g; c.globalAlpha = 1; c.transform(1, 0, -0.35, 1, z[1] * 0.35, 0); c.fillRect(x - z[2] * 0.3, z[1], z[2] * 0.6, z[3]); c.restore(); } };
  };

  /* ciel : étoiles qui scintillent, étoiles filantes rares, nuages lents : { zone, etoiles, filantes, nuages, eclairs } */
  E.ciel = (p, m) => {
    const z = zoneDe(p.zone, m), R = R0(19), N = (p.etoiles === false || p.etoiles === 0 || p.etoiles == null && false) ? 0 : Math.min(60, typeof p.etoiles === 'number' ? p.etoiles : 30);
    const S = []; for (let i = 0; i < N; i++) S.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3] * 0.7, per: 2 + R() * 4, ph: R() * 6, s: 1 + R() * 1.5 });
    const nu = []; for (let i = 0; i < (p.nuages ? 4 : 0); i++) nu.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3] * 0.5, v: 4 + R() * 6, w: z[2] * (0.18 + R() * 0.2) });
    let f = null, prochaine = 8 + R() * 10, eclair = 0, tEcl = 12 + R() * 20;
    return { maj(dt, t) {
      for (const q of nu) { q.x += q.v * dt; if (q.x > z[0] + z[2] + q.w) q.x = z[0] - q.w; }
      if (p.filantes && !f && t > prochaine) { f = { x: z[0] + R() * z[2] * 0.7, y: z[1] + R() * z[3] * 0.25, t0: t }; prochaine = t + 15 + R() * 25; }
      if (f && t - f.t0 > 0.9) f = null;
      if (p.eclairs && t > tEcl) { eclair = 0.35; tEcl = t + 14 + R() * 30; } if (eclair > 0) eclair -= dt;
    }, dessiner(c, t) {
      c.globalCompositeOperation = 'lighter';
      const n = S.length ? nombre(S.length) : 0; for (let i = 0; i < n; i++) { const q = S[i]; halo(c, '#fff6d8', q.x, q.y, q.s * 3, 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 6.283 / q.per + q.ph))); }
      for (const q of nu) halo(c, '#9aa8c8', q.x, q.y, q.w, 0.06);
      if (f) { const k = (t - f.t0) / 0.9, x = f.x + k * z[2] * 0.12, y = f.y + k * z[3] * 0.1; c.globalAlpha = Math.sin(k * Math.PI); c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - z[2] * 0.04, y - z[3] * 0.033); c.stroke(); halo(c, '#fff', x, y, 8, 0.9); }
      if (eclair > 0) halo(c, '#dfe8ff', z[0] + z[2] * 0.6, z[1] + z[3] * 0.25, z[2] * 0.35, Math.min(1, eclair * 2.5) * 0.45);
    } };
  };

  /* brume : de grandes bouffées molles qui glissent : { zone, couleur, vitesse } */
  E.brume = (p, m) => {
    const z = zoneDe(p.zone, m), R = R0(23), v = (p.vitesse || 0.4) * 14, P = []; for (let i = 0; i < 7; i++) P.push({ x: z[0] + R() * z[2], y: z[1] + z[3] * (0.3 + R() * 0.6), r: z[2] * (0.1 + R() * 0.1), a: 0.05 + R() * 0.05 });
    return { maj(dt) { for (const q of P) { q.x += v * dt; if (q.x - q.r > z[0] + z[2]) q.x = z[0] - q.r; } },
      dessiner(c) { c.globalCompositeOperation = 'source-over'; for (const q of P) halo(c, p.couleur || '#c8d0e0', q.x, q.y, q.r, q.a); } };
  };

  /* appel : un objet de module se rappelle à l'attention, de temps en temps, sans jamais chevaucher un autre appel.
     { zone, periode, anim, couleur, calque } */
  let enCours = 0;
  E.appel = (p) => {
    const z = p.zone, cx = z[0] + z[2] / 2, cy = z[1] + z[3] / 2, per = p.periode || 25, R = R0(Math.round(cx + cy)); let proch = 6 + R() * 10;
    return { maj(dt, t) {
      if (t < proch || t < enCours) return; proch = t + per * (0.8 + R() * 0.5); enCours = t + 2.5;
      const a = p.anim || 'scintillement', col = p.couleur;
      if (a === 'etincelles' || a === 'scintillement' || a === 'lueur' || a === 'rai' || a === 'reflet') { A.jaillir('etincelles', cx, cy - z[3] * 0.2, { couleur: col || '#ffe6a0' }); A.jaillir('onde', cx, cy, { couleur: col || '#ffe6a0', rayon: Math.max(z[2], z[3]) * 0.8 }); }
      else if (p.calque && BT.vue.joue) BT.vue.joue(p.calque, a === 'respiration' ? 'gonfle' : a === 'sprite' ? 'saut' : 'bascule');
      else A.jaillir('onde', cx, cy, { couleur: '#ffe6a0', rayon: Math.max(z[2], z[3]) });
    }, dessiner() {} };
  };

  /* gouttes qui ruissellent sur une vitre : { zone, n, couleur } — de petites perles fixes, et quelques-unes qui glissent en laissant une traînée */
  E.vitre = (p, m) => {
    const z = zoneDe(p.zone, m), N = Math.min(40, p.n || 26), R = R0(29), col = p.couleur || '#dfeaff';
    const P = []; for (let i = 0; i < N; i++) P.push({ x: z[0] + R() * z[2], y: z[1] + R() * z[3], r: 1.6 + R() * 3.2, glisse: R() < 0.35, v: 0, att: R() * 8, traj: 0 });
    return {
      maj(dt, t) { for (const q of P) { if (!q.glisse) continue; q.att -= dt; if (q.att > 0) continue; q.v = Math.min(70, q.v + 90 * dt * (0.4 + R())); q.y += q.v * dt; q.traj += q.v * dt; if (q.y > z[1] + z[3]) { q.y = z[1] + R() * z[3] * 0.2; q.x = z[0] + R() * z[2]; q.v = 0; q.traj = 0; q.att = 3 + R() * 9; } else if (R() < dt * 0.9) q.v *= 0.2; } },
      dessiner(c) {
        c.globalCompositeOperation = 'lighter'; const n = nombre(P.length);
        for (let i = 0; i < n; i++) { const q = P[i]; if (q.glisse && q.traj > 2) { c.globalAlpha = 0.18; c.strokeStyle = col; c.lineWidth = q.r * 0.5; c.beginPath(); c.moveTo(q.x, q.y - Math.min(q.traj, 60)); c.lineTo(q.x, q.y); c.stroke(); } halo(c, col, q.x, q.y, q.r * 2.6, 0.55); c.globalAlpha = 0.9; c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x - q.r * 0.3, q.y - q.r * 0.3, Math.max(0.6, q.r * 0.28), 0, 6.283); c.fill(); }
      },
    };
  };
})();

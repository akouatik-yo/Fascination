/* L'Auberge · la nuit derrière les vitres (AU.m3.nuit) : lune, brume, collines, un village endormi. Peinte par calcul, raccordée
   à gauche et à droite. L'horizon est à 42 % de la hauteur ; l'image est retournée (la carte graphique compte de bas en haut). */
(function (AU) {
  'use strict';
  const m3 = (AU.m3 = AU.m3 || {});
  let toile = null;
  m3.nuit = function (L) {
    if (toile) return toile;
    const cv = document.createElement('canvas'); cv.width = cv.height = L; const c = cv.getContext('2d'), al = AU.noyau.alea(31), TAU = Math.PI * 2, HZ = L * 0.58;
    c.translate(0, L); c.scale(1, -1);
    const g = c.createLinearGradient(0, 0, 0, HZ); g.addColorStop(0, '#0a1533'); g.addColorStop(0.45, '#1c3161'); g.addColorStop(0.8, '#44608f'); g.addColorStop(1, '#8396b4'); c.fillStyle = g; c.fillRect(0, 0, L, L);
    for (let i = 0; i < 520; i++) { const x = al() * L, y = Math.pow(al(), 1.3) * HZ * 0.86, r = 0.4 + 1.1 * Math.pow(al(), 5); c.fillStyle = 'rgba(' + (220 + al() * 35 | 0) + ',228,255,' + (0.25 + 0.7 * al()) * (1 - y / HZ) + ')'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    /* lune et son halo */
    const mx = L * 0.66, my = L * 0.43, mr = L * 0.030; for (const [r, a] of [[11, 0.20], [5.5, 0.22], [2.4, 0.35]]) { const h = c.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * r); h.addColorStop(0, 'rgba(226,232,240,' + a + ')'); h.addColorStop(1, 'rgba(180,200,235,0)'); c.fillStyle = h; c.fillRect(0, 0, L, L); }
    c.save(); c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.clip(); c.fillStyle = '#fbf3dc'; c.fillRect(mx - mr, my - mr, 2 * mr, 2 * mr); for (const [x, y, r, a] of [[-0.35, -0.3, 0.34, 0.2], [0.15, -0.45, 0.24, 0.17], [0.3, 0.1, 0.3, 0.17], [-0.2, 0.32, 0.26, 0.14], [0.45, 0.5, 0.16, 0.12]]) { c.fillStyle = 'rgba(120,120,128,' + a + ')'; c.beginPath(); c.arc(mx + x * mr, my + y * mr, r * mr, 0, TAU); c.fill(); } c.restore();
    /* nuages effilés, éclairés par la lune */
    for (let k = 0; k < 13; k++) { const y0 = L * (0.17 + 0.30 * al()), x0 = al() * L, w = L * (0.12 + 0.2 * al()), p = 1 - Math.min(1, Math.hypot((x0 + w * 0.0 - mx) / (L * 0.5), (y0 - my) / (L * 0.3))); for (let i = 0; i < 70; i++) { const t = al() * 2 - 1, x = x0 + t * w, y = y0 + (al() - 0.5) * L * 0.018 * (1 - t * t) + t * L * 0.008, r = L * (0.006 + 0.018 * al()) * (1.1 - Math.abs(t)); for (const d of [-L, 0, L]) { const h = c.createRadialGradient(x + d, y, 0, x + d, y, r * 2.2); h.addColorStop(0, 'rgba(' + (90 + 130 * p | 0) + ',' + (108 + 118 * p | 0) + ',' + (150 + 85 * p | 0) + ',0.055)'); h.addColorStop(1, 'rgba(120,140,180,0)'); c.fillStyle = h; c.beginPath(); c.ellipse(x + d, y, r * 2.2, r * 1.1, 0, 0, TAU); c.fill(); } } }
    /* collines, de la plus lointaine à la plus proche, et la brume entre elles */
    const crete = (g0, amp, base) => { const q = []; for (let f = 1; f < 9; f++) q.push([f, amp / Math.pow(f, 1.05) * (0.5 + al()), al() * TAU]); return (x) => base - q.reduce((s, [f, a, p]) => s + a * Math.sin(x / L * TAU * f + p), 0); };
    const rangs = [[0.018, 0.565, '#5d7599'], [0.022, 0.60, '#3f5678'], [0.026, 0.65, '#263a57'], [0.020, 0.735, '#142236'], [0.018, 0.86, '#080f1a']];
    rangs.forEach(([a, b, col], i) => {
      const f = crete(i, a * L, b * L); c.fillStyle = col; c.beginPath(); c.moveTo(0, L); for (let x = 0; x <= L; x += 2) c.lineTo(x, f(x)); c.lineTo(L, L); c.fill();
      if (i === 2) {
        /* le village : toits, clocher, quelques fenêtres encore éclairées */
        const vx = L * 0.30; for (let k = 0; k < 17; k++) { const x = vx + (al() - 0.5) * L * 0.17, y = f(x) + L * 0.010 + al() * L * 0.016, w = L * (0.007 + 0.006 * al()), h = w * 0.7; c.fillStyle = '#131f33'; c.fillRect(x - w, y - h, 2 * w, h * 2.4); c.beginPath(); c.moveTo(x - w * 1.25, y - h); c.lineTo(x, y - h * 2.3); c.lineTo(x + w * 1.25, y - h); c.fill(); if (al() < 0.66) { const lx = x + (al() - 0.5) * w; const hh = c.createRadialGradient(lx, y, 0, lx, y, L * 0.012); hh.addColorStop(0, 'rgba(255,190,96,.55)'); hh.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = hh; c.fillRect(lx - 14, y - 14, 28, 28); c.fillStyle = '#ffd38a'; c.fillRect(lx - 1.4, y - 2, 2.8, 4); } }
        const y = f(vx); c.fillStyle = '#131f33'; c.fillRect(vx - L * 0.0065, y - L * 0.034, L * 0.013, L * 0.05); c.beginPath(); c.moveTo(vx - L * 0.0085, y - L * 0.034); c.lineTo(vx, y - L * 0.076); c.lineTo(vx + L * 0.0085, y - L * 0.034); c.fill(); c.fillStyle = '#ffd38a'; c.fillRect(vx - 1.6, y - L * 0.027, 3.2, 5);
      }
      if (i > 2) for (let k = 0; k < (i === 3 ? 95 : 46); k++) { const x = al() * L, h = L * (i === 3 ? 0.016 + 0.024 * al() : 0.05 + 0.075 * al()), y = f(x) + 3, w = h * 0.24; c.fillStyle = col; for (const d of [-L, 0, L]) { c.beginPath(); c.moveTo(x + d, y - h); for (let s = 1; s <= 7; s++) { const t = s / 7; c.lineTo(x + d + w * t * (s & 1 ? 1 : 0.72), y - h + h * t); } for (let s = 7; s >= 1; s--) { const t = s / 7; c.lineTo(x + d - w * t * (s & 1 ? 1 : 0.72), y - h + h * t); } c.fill(); } }
      if (i < 4) { const y = b * L, m = c.createLinearGradient(0, y - L * 0.01, 0, y + L * 0.10); const o = [0.30, 0.34, 0.34, 0.26][i]; m.addColorStop(0, 'rgba(160,180,212,0)'); m.addColorStop(0.62, 'rgba(150,172,206,' + o + ')'); m.addColorStop(1, 'rgba(140,164,200,' + o * 0.5 + ')'); c.save(); c.beginPath(); c.moveTo(0, L); for (let x = 0; x <= L; x += 4) c.lineTo(x, f(x)); c.lineTo(L, L); c.clip(); c.fillStyle = m; c.fillRect(0, y - L * 0.05, L, L); c.restore(); }
    });
    return (toile = cv);
  };
})(window.AU);

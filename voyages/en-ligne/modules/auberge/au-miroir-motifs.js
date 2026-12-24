/* L'Auberge · trois images originales pour la table aux miroirs (toile 768 × 1024, fond transparent). Dessinées ici, à l'encre et au pochoir. */
(function (AU) {
  'use strict';
  const M = (AU.motifs = AU.motifs || {}), TAU = Math.PI * 2, W = 768, H = 1024, ENCRE = '#1d1714';
  const tr = (c, l, s) => { c.lineWidth = l; c.strokeStyle = s || ENCRE; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
  const chemin = (c, p, ferme) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 4) c.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); if (ferme) c.closePath(); };
  const feuille = (c, x, y, a, l, col) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -l * 0.34, l, 0); c.quadraticCurveTo(l * 0.45, l * 0.34, 0, 0); c.fillStyle = col; c.fill(); tr(c, 4); c.beginPath(); c.moveTo(0, 0); c.lineTo(l * 0.86, 0); for (let i = 1; i < 5; i++) { const u = l * i / 5.4; c.moveTo(u, 0); c.lineTo(u + l * 0.1, -l * 0.1); c.moveTo(u, 0); c.lineTo(u + l * 0.1, l * 0.1); } tr(c, 2.4); c.restore(); };
  M.chouette = { nom: 'La chouette', dessiner(c) {
    const g = c.createRadialGradient(384, 330, 60, 384, 330, 330); g.addColorStop(0, '#ffe9ad'); g.addColorStop(1, '#eeb851'); c.fillStyle = g; c.beginPath(); c.arc(384, 336, 306, 0, TAU); c.fill(); tr(c, 7);
    c.save(); c.clip(); for (const [x, y, r] of [[230, 180, 46], [560, 230, 34], [520, 470, 52], [190, 420, 30]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(190,120,40,.28)'; c.fill(); } c.restore();
    /* branche */
    chemin(c, [18, 868, 200, 790, 400, 838, 590, 884, 752, 800]); tr(c, 40); chemin(c, [18, 868, 200, 790, 400, 838, 590, 884, 752, 800]); tr(c, 28, '#6d3d1f'); for (let i = 0; i < 9; i++) { chemin(c, [60 + i * 76, 846 - 8 * Math.sin(i), 90 + i * 76, 836, 116 + i * 76, 842 + 8 * Math.sin(i * 2)]); tr(c, 3, '#321a0c'); }
    [[90, 836, -2.2, 120], [66, 862, 2.5, 96], [668, 838, -0.9, 128], [700, 836, 0.75, 104], [610, 866, 1.5, 96], [172, 812, 1.9, 92]].forEach(([x, y, a, l], i) => feuille(c, x, y, a, l, i & 1 ? '#3d6b3a' : '#5f8a3f'));
    /* corps */
    chemin(c, [384, 210, 190, 210, 196, 470, 196, 760, 384, 812, 572, 760, 572, 470, 578, 210, 384, 210], 1); c.fillStyle = '#7c4a26'; c.fill(); tr(c, 9);
    c.save(); c.clip(); chemin(c, [384, 420, 262, 430, 270, 600, 280, 780, 384, 800, 488, 780, 498, 600, 506, 430, 384, 420], 1); c.fillStyle = '#ecd2a0'; c.fill();
    for (let j = 0; j < 9; j++) for (let i = -4; i <= 4; i++) { const x = 384 + (i + (j & 1) * 0.5) * 46, y = 468 + j * 38; c.beginPath(); c.arc(x, y, 23, 0.15, Math.PI - 0.15); tr(c, 3.6, Math.abs(x - 384) < 108 ? '#8a5a2c' : '#3a1f10'); }
    c.restore();
    for (const s of [-1, 1]) { c.save(); c.translate(384, 0); c.scale(s, 1); chemin(c, [150, 380, 226, 470, 196, 640, 176, 740, 112, 776, 96, 610, 150, 380], 1); c.fillStyle = '#5b3217'; c.fill(); tr(c, 8); for (let k = 0; k < 5; k++) { chemin(c, [146 - k * 2, 456 + k * 56, 180, 476 + k * 54, 190 - k * 8, 520 + k * 48]); tr(c, 4, '#d9a55c'); }
      chemin(c, [60, 250, 120, 196, 178, 150, 186, 220, 160, 300], 0); c.lineTo(60, 250); c.fillStyle = '#7c4a26'; c.fill(); tr(c, 8);
      c.beginPath(); c.arc(82, 338, 84, 0, TAU); c.fillStyle = '#f7e6c2'; c.fill(); tr(c, 8); for (let k = 0; k < 26; k++) { const a = k / 26 * TAU; c.beginPath(); c.moveTo(82 + 60 * Math.cos(a), 338 + 60 * Math.sin(a)); c.lineTo(82 + 77 * Math.cos(a), 338 + 77 * Math.sin(a)); tr(c, 3.2, '#a5713a'); }
      c.beginPath(); c.arc(80, 338, 50, 0, TAU); c.fillStyle = '#f0a21d'; c.fill(); tr(c, 6); c.beginPath(); c.arc(78, 338, 29, 0, TAU); c.fillStyle = '#15100e'; c.fill(); c.beginPath(); c.arc(66, 324, 10, 0, TAU); c.fillStyle = '#fff'; c.fill();
      for (let k = 0; k < 3; k++) { chemin(c, [36 + k * 20, 796, 30 + k * 22, 836, 44 + k * 20, 858]); tr(c, 17); chemin(c, [36 + k * 20, 796, 30 + k * 22, 836, 44 + k * 20, 856]); tr(c, 9, '#e8a33b'); } c.restore(); }
    chemin(c, [384, 356, 424, 380, 384, 446, 344, 380, 384, 356], 1); c.fillStyle = '#d98a24'; c.fill(); tr(c, 7);
    for (const [x, y, r] of [[60, 90, 7], [700, 110, 9], [730, 520, 6], [36, 560, 8], [120, 660, 5], [664, 660, 6]]) { c.fillStyle = '#35599a'; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * TAU / 8, q = k & 1 ? r : r * 3; c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); } c.fill(); }
  } };
  M.navire = { nom: 'Le trois-mâts', dessiner(c) {
    const g = c.createLinearGradient(0, 60, 0, 760); g.addColorStop(0, '#f6c776'); g.addColorStop(1, '#f3e3bd'); c.fillStyle = g; c.beginPath(); c.roundRect(24, 24, W - 48, H - 48, 40); c.fill(); c.save(); c.clip();
    c.beginPath(); c.arc(596, 236, 88, 0, TAU); c.fillStyle = '#d8492c'; c.fill(); for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(500 - k * 7, 236 + k * 14 - 26); c.lineTo(692 + k * 5, 236 + k * 14 - 26); tr(c, 4, '#f6c776'); }
    for (const [x, y, s] of [[150, 170, 1], [96, 330, 0.7], [660, 420, 0.6]]) { c.fillStyle = 'rgba(255,250,235,.92)'; c.beginPath(); c.arc(x, y, 34 * s, 0, TAU); c.arc(x + 42 * s, y - 14 * s, 44 * s, 0, TAU); c.arc(x + 92 * s, y, 32 * s, 0, TAU); c.rect(x - 4, y, 100 * s, 32 * s); c.fill(); }
    /* mâts, voiles gonflées */
    const mat = (x, h, b) => { c.beginPath(); c.moveTo(x, b); c.lineTo(x + (x - 380) * 0.02, h); tr(c, 15); c.beginPath(); c.moveTo(x, b); c.lineTo(x + (x - 380) * 0.02, h); tr(c, 7, '#8b5a2b'); };
    c.beginPath(); for (const [x, y] of [[214, 250], [388, 130], [552, 262]]) { c.moveTo(x, y); c.lineTo(120, 748); c.moveTo(x, y); c.lineTo(664, 740); } tr(c, 3, '#5a4632');
    mat(214, 232, 750); mat(388, 110, 760); mat(552, 244, 750);
    const voile = (x, y, l, h, col) => { chemin(c, [x - l * 0.44, y, x, y + 14, x + l * 0.44, y, x + l * 0.80, y + h * 0.55, x + l * 0.56, y + h, x + l * 0.08, y + h * 0.84, x - l * 0.52, y + h, x - l * 0.24, y + h * 0.5, x - l * 0.44, y], 1); c.fillStyle = col; c.fill(); tr(c, 7); c.save(); c.clip(); for (let k = 1; k < 4; k++) { chemin(c, [x - l * 0.5 + l * k * 0.26, y - 4, x - l * 0.28 + l * k * 0.3, y + h * 0.55, x - l * 0.5 + l * k * 0.27, y + h]); tr(c, 2.6, '#b79a6c'); } c.restore(); c.beginPath(); c.moveTo(x - l * 0.52, y); c.lineTo(x + l * 0.52, y); tr(c, 9, '#5a3418'); };
    voile(214, 300, 132, 128, '#fff6e0'); voile(214, 452, 172, 178, '#f7e4bd'); voile(388, 176, 138, 120, '#fff6e0'); voile(388, 318, 186, 150, '#e9573a'); voile(388, 488, 216, 172, '#f7e4bd'); voile(552, 316, 124, 122, '#fff6e0'); voile(552, 460, 162, 172, '#f7e4bd');
    for (const [x, y, s] of [[214, 232, 1], [388, 108, 1.3], [552, 244, 1]]) { chemin(c, [x, y, x + 34 * s, y - 14 * s, x + 70 * s, y + 4 * s, x + 34 * s, y + 10 * s, x, y + 24 * s], 1); c.fillStyle = '#2d5a9b'; c.fill(); tr(c, 4); }
    /* coque */
    chemin(c, [78, 706, 120, 742, 170, 744, 400, 772, 640, 734, 700, 722, 740, 668, 726, 800, 640, 868, 400, 890, 190, 868, 104, 800, 78, 706], 1); c.fillStyle = '#4b2513'; c.fill(); tr(c, 9); c.save(); c.clip(); c.fillStyle = '#d99a35'; c.fillRect(60, 782, 700, 22); c.fillStyle = '#f5e6c4'; for (let k = 0; k < 9; k++) c.fillRect(176 + k * 54, 812, 24, 20); for (let k = 0; k < 9; k++) { c.fillStyle = '#17100c'; c.fillRect(180 + k * 54, 815, 16, 14); } c.restore();
    c.beginPath(); c.moveTo(712, 690); c.lineTo(764, 610); tr(c, 12); c.beginPath(); c.moveTo(712, 690); c.lineTo(764, 610); tr(c, 5, '#8b5a2b');
    /* vagues */
    for (let j = 0; j < 4; j++) { const y = 846 + j * 42; c.beginPath(); c.moveTo(-40, H); c.lineTo(-40, y); for (let x = -40; x < W + 80; x += 76) { const o = (j & 1) * 38; c.quadraticCurveTo(x + o + 22, y - 34, x + o + 48, y - 6); c.quadraticCurveTo(x + o + 60, y + 10, x + o + 76, y); } c.lineTo(W + 60, H); c.fillStyle = ['#3f86a6', '#2b6c95', '#1f5480', '#173f66'][j]; c.fill(); tr(c, 5, '#0f2a45'); }
    c.restore(); c.beginPath(); c.roundRect(24, 24, W - 48, H - 48, 40); tr(c, 10);
    for (const [x, y] of [[92, 470], [130, 520], [690, 560]]) { c.beginPath(); c.moveTo(x - 22, y - 6); c.quadraticCurveTo(x - 8, y - 18, x, y); c.quadraticCurveTo(x + 8, y - 18, x + 22, y - 6); tr(c, 5); }
  } };
  M.ballon = { nom: 'La montgolfière', dessiner(c) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d3c78'); g.addColorStop(0.65, '#6f9cc8'); g.addColorStop(1, '#f1c98d'); c.fillStyle = g; c.beginPath(); c.ellipse(384, 512, 356, 486, 0, 0, TAU); c.fill(); c.save(); c.clip();
    for (let k = 0; k < 34; k++) { const x = (k * 197) % 760, y = (k * 89) % 420, r = 2 + (k * 7) % 4; c.fillStyle = '#fff4cf'; c.beginPath(); for (let q = 0; q < 8; q++) { const a = q * TAU / 8, z = q & 1 ? r * 0.6 : r * 2; c.lineTo(x + z * Math.cos(a), y + z * Math.sin(a)); } c.fill(); }
    c.fillStyle = '#ffe9ad'; c.beginPath(); c.arc(610, 190, 60, 0, TAU); c.fill(); c.fillStyle = '#2b4f8c'; c.beginPath(); c.arc(636, 176, 52, 0, TAU); c.fill();
    for (const [x, y, s] of [[60, 760, 1.5], [500, 800, 1.7], [240, 890, 2.1], [600, 610, 0.9], [70, 540, 0.8]]) { c.fillStyle = 'rgba(255,246,228,.95)'; c.beginPath(); c.arc(x, y, 40 * s, 0, TAU); c.arc(x + 48 * s, y - 20 * s, 50 * s, 0, TAU); c.arc(x + 108 * s, y, 38 * s, 0, TAU); c.fill(); c.fillRect(x - 10, y, 120 * s, 40 * s); }
    c.restore(); c.beginPath(); c.ellipse(384, 512, 356, 486, 0, 0, TAU); tr(c, 10);
    /* enveloppe : douze fuseaux */
    const cx = 372, cy = 366, rx = 214, ry = 226, bord = (u, t) => { const y = -1 + 2.28 * t, w = t < 0.62 ? Math.sqrt(Math.max(0, 1 - Math.pow(-1 + t / 0.62 * 1.18, 2) * (t < 0.525 ? 1 : 1))) : null; const k = t < 0.56 ? Math.sin(Math.acos(Math.max(-1, Math.min(1, 1 - 2 * t / 0.98)))) : Math.sin(Math.acos(1 - 2 * 0.56 / 0.98)) * Math.pow(1 - (t - 0.56) / 0.44, 0.62) * 0.86 + 0.14; return [cx + u * rx * k, cy + y * ry * 0.98 + (w ? 0 : 0)]; };
    const N = 7, cols = ['#c9372a', '#f6e3b4', '#e8a02c', '#f6e3b4', '#c9372a', '#f6e3b4', '#e8a02c'], U = (i) => Math.sin((i / N - 0.5) * Math.PI);
    for (let i = 0; i < N; i++) { c.beginPath(); for (let k = 0; k <= 40; k++) c.lineTo(...bord(U(i), k / 40)); for (let k = 40; k >= 0; k--) c.lineTo(...bord(U(i + 1), k / 40)); c.closePath(); c.fillStyle = cols[i]; c.fill(); tr(c, 5); }
    const b0 = []; for (let k = 0; k <= 40; k++) b0.push(bord(-1, 0.38 + 0 * k)[1]); c.save(); c.beginPath(); for (let k = 0; k <= 40; k++) c.lineTo(...bord(-1, k / 40)); for (let k = 40; k >= 0; k--) c.lineTo(...bord(1, k / 40)); c.clip();
    c.fillStyle = '#24427c'; chemin(c, [130, 330, 372, 400, 620, 330, 620, 372, 620, 400, 372, 472, 130, 400], 1); c.fill(); tr(c, 6); for (let k = 0; k < 7; k++) { const u = U(k + 0.5), x = cx + u * 206, y = 366 + 68 * (1 - u * u) * 0.98; c.fillStyle = '#f7c64b'; c.beginPath(); for (let q = 0; q < 10; q++) { const a = q * TAU / 10 - 0.3, z = q & 1 ? 8 : 20; c.lineTo(x + z * Math.cos(a) * Math.sqrt(1.05 - u * u), y + z * Math.sin(a)); } c.fill(); }
    c.fillStyle = 'rgba(20,10,30,.20)'; c.beginPath(); c.ellipse(cx + 150, 400, 130, 330, 0.15, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(cx - 118, 260, 40, 120, 0.35, 0, TAU); c.fill(); c.restore(); c.beginPath(); for (let k = 0; k <= 40; k++) c.lineTo(...bord(-1, k / 40)); for (let k = 40; k >= 0; k--) c.lineTo(...bord(1, k / 40)); c.closePath(); tr(c, 9);
    /* nacelle et ses deux passagers */
    const yb = bord(0, 1)[1]; c.beginPath(); for (const x of [-34, -12, 12, 34]) { c.moveTo(cx + x * 0.9, yb); c.lineTo(cx + x * 1.35, yb + 96); } tr(c, 4.5);
    for (const [x, col, ch] of [[-24, '#2d5a9b', 1], [22, '#c9372a', 0]]) { c.fillStyle = col; c.beginPath(); c.ellipse(cx + x, yb + 104, 17, 26, 0, 0, TAU); c.fill(); tr(c, 4); c.fillStyle = '#e9b48c'; c.beginPath(); c.arc(cx + x, yb + 68, 13, 0, TAU); c.fill(); tr(c, 4); c.fillStyle = ENCRE; if (ch) { c.fillRect(cx + x - 16, yb + 52, 32, 6); c.fillRect(cx + x - 10, yb + 32, 20, 22); } else { c.beginPath(); c.arc(cx + x, yb + 62, 15, Math.PI, 0); c.fill(); } }
    c.fillStyle = '#a4652a'; c.beginPath(); c.roundRect(cx - 52, yb + 96, 104, 76, 12); c.fill(); tr(c, 7); for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(cx - 44 + i * 20, yb + 112 + j * 20); c.quadraticCurveTo(cx - 34 + i * 20, yb + 104 + j * 20 + (i & 1) * 14, cx - 24 + i * 20, yb + 112 + j * 20); tr(c, 3.4, '#5c3212'); }
    c.beginPath(); c.moveTo(cx - 56, yb + 100); c.lineTo(cx + 56, yb + 100); tr(c, 11, '#5c3212');
  } };
})(window.AU);

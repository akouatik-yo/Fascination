/* Lucarnes · les cartes du manoir, dessinées par code. Une carte = un entier 0..51 : enseigne = n / 13 | 0
   (0 pique, 1 cœur, 2 trèfle, 3 carreau), rang = n % 13 + 1 (1 as … 13 roi).
   Douze figures, en miroir comme sur les cartes anciennes : rois (blaireau horloger, hérisson pâtissier, crapaud
   jardinier, renard au sablier), dames (à la chouette, à la théière, aux papillons, au chat), valets (escargot facteur,
   souris au ballon, lièvre jongleur, pie chapardeuse). Dos : la rosace.
   Repère d'une carte : 160 × 224 ; l'atlas la cuit à 240 × 336. */
(function (g) {
  'use strict';
  const LU = g.LU;
  const C = (LU.cartes = { L: 160, H: 224, E: 1.5 });
  C.enseigne = (n) => (n / 13) | 0;
  C.rang = (n) => (n % 13) + 1;
  C.rouge = (n) => C.enseigne(n) % 2 === 1;
  C.nomRang = (r) => ({ 1: 'A', 11: 'V', 12: 'D', 13: 'R' }[r] || String(r));
  C.signe = ['♠', '♥', '♣', '♦'];
  const ENCRE = ['#1d2147', '#b8233f', '#14513c', '#c4461b'];
  const OR = '#d9a944', OR_C = '#ffe7a3', OR_F = '#8a5f1e';

  /* ── outils ── */
  const chemin = (c, d, f, s, l) => { const p = new Path2D(d); if (f) { c.fillStyle = f; c.fill(p); } if (s) { c.strokeStyle = s; c.lineWidth = l || 1; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(p); } return p; };
  const rond = (c, x, y, r, f, s, l) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = l || 1; c.stroke(); } };
  const ovale = (c, x, y, a, b, f, an, s, l) => { c.beginPath(); c.ellipse(x, y, a, b, an || 0, 0, 7); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = l || 1; c.stroke(); } };
  const doux = (c, x, y, r, a, b) => { const d = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.15); d.addColorStop(0, a); d.addColorStop(1, b); return d; };
  const joue = (c, x, y) => { const d = c.createRadialGradient(x, y, 0, x, y, 5); d.addColorStop(0, 'rgba(230,90,110,.55)'); d.addColorStop(1, 'rgba(230,90,110,0)'); rond(c, x, y, 5, d); };
  const dorure = (c, y0, y1) => { const d = c.createLinearGradient(0, y0, 12, y1); d.addColorStop(0, OR_C); d.addColorStop(0.35, OR); d.addColorStop(0.55, '#fff2c0'); d.addColorStop(0.75, OR); d.addColorStop(1, OR_F); return d; };
  const etoile = (c, x, y, r, f, n) => { n = n || 5; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * 0.44 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = f; c.fill(); };

  C.couleur = function (c, e, x, y, t, col) {   // la forme d'une enseigne, centrée, de hauteur t
    const s = t / 2;
    c.save(); c.translate(x, y); c.fillStyle = col || ENCRE[e]; c.beginPath();
    if (e === 1) { c.moveTo(0, s); c.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.9, -s * 1.35, 0, -s * 0.5); c.bezierCurveTo(s * 0.9, -s * 1.35, s * 1.5, -s * 0.1, 0, s); }
    else if (e === 3) { c.moveTo(0, -s * 1.05); c.quadraticCurveTo(s * 0.3, -s * 0.35, s * 0.8, 0); c.quadraticCurveTo(s * 0.3, s * 0.35, 0, s * 1.05); c.quadraticCurveTo(-s * 0.3, s * 0.35, -s * 0.8, 0); c.quadraticCurveTo(-s * 0.3, -s * 0.35, 0, -s * 1.05); }
    else if (e === 0) { c.moveTo(0, -s); c.bezierCurveTo(s * 1.5, s * 0.05, s * 0.85, s * 1.05, 0.1 * s, s * 0.4); c.lineTo(s * 0.35, s); c.lineTo(-s * 0.35, s); c.lineTo(-0.1 * s, s * 0.4); c.bezierCurveTo(-s * 0.85, s * 1.05, -s * 1.5, s * 0.05, 0, -s); }
    else { for (const [a, b] of [[0, -s * 0.5], [-s * 0.52, s * 0.18], [s * 0.52, s * 0.18]]) { c.moveTo(a + s * 0.46, b); c.arc(a, b, s * 0.46, 0, 7); } c.moveTo(0, 0); c.lineTo(s * 0.35, s); c.lineTo(-s * 0.35, s); }
    c.fill(); c.restore();
  };

  /* ── visages ── */
  function oeil(c, x, y, r, genre, dx) {
    if (genre === 'rit') { chemin(c, `M${x - r} ${y + 1}Q${x} ${y - r * 1.1} ${x + r} ${y + 1}`, null, '#24161c', 1.4); return; }
    if (genre === 'clos') { chemin(c, `M${x - r} ${y}Q${x} ${y + r * 0.9} ${x + r} ${y}M${x - r} ${y}l-1.5 -1.2M${x + r} ${y}l1.5 -1.2`, null, '#24161c', 1.2); return; }
    ovale(c, x, y, r, r * 1.05, '#fffdf6', 0, '#24161c', 0.6);
    rond(c, x + (dx || 0) * r * 0.4, y + r * 0.1, r * 0.66, '#3a2430'); rond(c, x + (dx || 0) * r * 0.4, y + r * 0.1, r * 0.34, '#0e080c');
    rond(c, x + (dx || 0) * r * 0.4 - r * 0.25, y - r * 0.25, r * 0.24, '#fff');
    if (genre === 'mi') { chemin(c, `M${x - r - 0.6} ${y - r * 0.15}Q${x} ${y - r * 1.5} ${x + r + 0.6} ${y - r * 0.15}Z`, '#caa58a'); chemin(c, `M${x - r - 0.6} ${y - r * 0.15}L${x + r + 0.6} ${y - r * 0.15}`, null, '#24161c', 1); }
  }
  const sourire = (c, x, y, l) => chemin(c, `M${x - l} ${y}Q${x} ${y + l * 0.9} ${x + l} ${y}`, null, '#5a2230', 1.3);
  const rire = (c, x, y, l) => { chemin(c, `M${x - l} ${y}Q${x} ${y + l * 1.7} ${x + l} ${y}Z`, '#5a1a28', '#5a2230', 0.8); ovale(c, x, y + l * 0.55, l * 0.45, l * 0.22, '#e8707c'); };

  /* ── parures ── */
  function couronne(c, y, l, h, joyau, pointes) {
    let d = `M${-l} ${y}L${-l - 2} ${y - h}`;
    const n = pointes || 3;
    for (let i = 0; i < n; i++) { const x0 = -l + (2 * l) * i / n, x1 = -l + (2 * l) * (i + 1) / n; d += `Q${(x0 + x1) / 2} ${y - h * 0.15} ${i === n - 1 ? l + 2 : x1} ${y - h}`; }
    d += `L${l} ${y}Z`;
    chemin(c, d, dorure(c, y - h, y), OR_F, 0.8);
    c.fillStyle = OR_F; c.fillRect(-l, y - 3.6, 2 * l, 0.7);
    for (let i = 0; i <= n; i++) rond(c, i === 0 ? -l - 2 : i === n ? l + 2 : -l + 2 * l * i / n, y - h, 2.1, '#fff6d0', OR_F, 0.5);
    for (let i = -1; i <= 1; i++) ovale(c, i * l * 0.55, y - 2, 2.2, 1.6, i ? '#3fa7c4' : joyau, 0, OR_F, 0.5);
  }
  function robe(c, col, ombre, motif) {
    const p = new Path2D('M-52 86C-46 66 -36 55 -17 50L17 50C36 55 46 66 52 86Z');
    const d = c.createLinearGradient(-50, 50, 45, 86); d.addColorStop(0, col); d.addColorStop(1, ombre);
    c.fillStyle = d; c.fill(p);
    c.save(); c.clip(p);
    for (let j = 0; j < 5; j++) for (let i = -6; i <= 6; i++) {
      const x = i * 10 + (j % 2) * 5, y = 55 + j * 8;
      motif(c, x, y);
    }
    // les plis
    for (const x of [-34, -21, 22, 35]) chemin(c, `M${x * 0.5} 54Q${x * 0.9} 68 ${x} 88`, null, 'rgba(0,0,0,.22)', 2.2);
    c.restore();
    c.strokeStyle = OR; c.lineWidth = 2.2; c.stroke(p);
    // le plastron brodé
    chemin(c, 'M-9 52L9 52L6 86L-6 86Z', dorure(c, 52, 86), OR_F, 0.6);
    for (let y = 58; y < 86; y += 7) { rond(c, 0, y, 2, '#fff6d0', OR_F, 0.5); chemin(c, `M-5 ${y + 3.5}Q0 ${y + 1} 5 ${y + 3.5}`, null, OR_F, 0.7); }
  }
  function hermine(c) {
    chemin(c, 'M-27 53Q0 70 27 53L31 59Q0 80 -31 59Z', '#fffaf0', '#b9a888', 0.8);
    for (let i = -3; i <= 3; i++) chemin(c, `M${i * 7.4} ${68 - i * i * 1.1}l-1.6 3.4h3.2z`, '#1d1822');
  }
  function dentelle(c, col) {
    for (let i = -4; i <= 4; i++) { const x = i * 5.6, y = 55.5 + (16 - i * i) * 0.42; rond(c, x, y, 4.4, '#fffaf2', '#cbb592', 0.7); rond(c, x, y + 1.2, 1, col); }
  }
  function fraise(c, a, b) {
    for (let i = -4; i <= 4; i++) { const x = i * 6, y = 53 + (16 - i * i) * 0.35; chemin(c, `M${x - 4} ${y - 2}L${x + 4} ${y - 2}L${x} ${y + 9}Z`, i % 2 ? a : b, OR_F, 0.6); rond(c, x, y + 9, 1.4, OR_C, OR_F, 0.4); }
  }
  function buste(c, col, x, y, r1, r2) { ovale(c, x || 0, y || 33, r1, r2, doux(c, x || 0, y || 33, Math.max(r1, r2), col[0], col[1]), 0, 'rgba(50,25,20,.45)', 0.8); }
  const main = (c, x, y, col) => { ovale(c, x, y, 5.5, 4.6, col, 0, 'rgba(60,30,20,.55)', 0.7); chemin(c, `M${x - 2.5} ${y - 1}v4M${x} ${y - 1}v4.6M${x + 2.5} ${y - 1}v4`, null, 'rgba(60,30,20,.45)', 0.6); };
  const PEAU = { pale: ['#ffeede', '#eebb9c'], rose: ['#ffe2d4', '#e9a58c'], brune: ['#c98d62', '#8d5a3a'] };

  function visageDame(c, peau, yeux, bouche, dx) {
    c.fillStyle = PEAU[peau][1]; c.fillRect(-6, 42, 12, 11);
    chemin(c, 'M-15 29C-16 15 16 15 15 29C15 41 6 49 0 49C-6 49 -15 41 -15 29Z', doux(c, 0, 30, 20, PEAU[peau][0], PEAU[peau][1]), 'rgba(80,35,30,.45)', 0.8);
    if (yeux === 'clin') { oeil(c, -6.5, 31, 3, 'ouvert', 0.5); oeil(c, 6.5, 31, 3, 'rit'); }
    else { oeil(c, -6.5, 31, 3, yeux, dx); oeil(c, 6.5, 31, 3, yeux, dx); }
    chemin(c, 'M-10 26Q-6.5 24 -3 26M3 26Q6.5 24 10 26', null, '#5a3326', 0.9);
    chemin(c, 'M0.5 32q2 4 -1 5', null, 'rgba(140,70,50,.6)', 0.8);
    joue(c, -9.5, 37); joue(c, 9.5, 37);
    if (bouche === 'rire') rire(c, 0, 40.5, 4.4); else { chemin(c, 'M-4 41Q-2 39.4 0 40.6Q2 39.4 4 41Q0 45 -4 41Z', '#b8233f'); if (bouche === 'moue') chemin(c, 'M4 41q2 -0.5 3 -2', null, '#b8233f', 1); }
  }

  /* ── les douze : chacune peint son demi-portrait, repère x ∈ [-65, 65], y ∈ [0, 84] ── */
  const FIG = [];
  /* rois */
  FIG[12] = (c) => {                                   // ♠ le blaireau horloger, grave
    robe(c, '#3b4590', '#1a1d47', (c, x, y) => { rond(c, x, y, 2.6, null, 'rgba(255,220,130,.5)', 1); rond(c, x, y, 0.8, OR_C); });
    hermine(c);
    for (const s of [-1, 1]) { rond(c, s * 17, 18, 7, '#221c27'); rond(c, s * 17, 19, 3.2, '#e9d6cc'); }
    chemin(c, 'M-19 30C-19 14 19 14 19 30C19 40 9 52 0 53C-9 52 -19 40 -19 30Z', doux(c, 0, 30, 24, '#fffdf6', '#d9d0bd'), '#3a2c30', 0.8);
    chemin(c, 'M-14 17C-7 19 -4 30 -4 44C-9 44 -15 36 -17 26Z', '#221c27'); chemin(c, 'M14 17C7 19 4 30 4 44C9 44 15 36 17 26Z', '#221c27');
    oeil(c, -8.5, 30, 2.8, 'mi'); oeil(c, 8.5, 30, 2.8, 'mi');
    chemin(c, 'M-15 24L-4 27M15 24L4 27', null, '#b9ae9c', 1.6);
    ovale(c, 0, 43, 5.6, 4, '#181218'); rond(c, -1.8, 41.6, 1.2, '#8d8494');
    chemin(c, 'M0 47v2M-6 50Q0 48.5 6 50', null, '#6b5a55', 1);
    rond(c, 8.5, 30, 6, 'rgba(190,230,255,.2)', OR, 1.6); chemin(c, 'M13 34Q22 48 18 62', null, OR, 0.8);
    couronne(c, 18, 14, 13, '#c0364f');
    rond(c, 0, 9, 4.4, null, OR_F, 1.4); for (let i = 0; i < 8; i++) { const a = i * 0.785; chemin(c, `M${Math.cos(a) * 4} ${9 + Math.sin(a) * 4}l${Math.cos(a) * 2} ${Math.sin(a) * 2}`, null, OR_F, 1.4); }
    // la montre
    chemin(c, 'M38 53q-4 -8 -14 -2', null, OR, 1.4);
    rond(c, 40, 66, 13, dorure(c, 53, 79), OR_F, 0.8); rond(c, 40, 66, 9.6, '#fffaee', OR_F, 0.6); rond(c, 40, 52, 3, null, OR, 1.8);
    for (let i = 0; i < 12; i++) rond(c, 40 + Math.cos(i * 0.5236) * 7.6, 66 + Math.sin(i * 0.5236) * 7.6, i % 3 ? 0.4 : 0.8, '#1d1822');
    chemin(c, 'M40 66V60M40 66l4.5 2', null, '#1d1822', 1.1);
    main(c, 40, 80, '#3a3040');
  };
  FIG[25] = (c) => {                                   // ♥ le hérisson pâtissier, hilare
    robe(c, '#c9304e', '#6e1029', (c, x, y) => C.couleur(c, 1, x, y, 5, 'rgba(255,214,190,.5)'));
    hermine(c);
    for (let i = 0; i < 34; i++) { const a = Math.PI * (0.78 + i / 33 * 1.44), r = 31 + (i % 2) * 4; chemin(c, `M${Math.cos(a - 0.13) * 20} ${33 + Math.sin(a - 0.13) * 19}L${Math.cos(a) * r} ${33 + Math.sin(a) * r * 0.9}L${Math.cos(a + 0.13) * 20} ${33 + Math.sin(a + 0.13) * 19}Z`, i % 2 ? '#6b4226' : '#8a5a32', '#3f2716', 0.5); }
    buste(c, ['#ffe6c4', '#dfae80'], 0, 35, 19, 18);
    oeil(c, -7.5, 30, 3.4, 'rit'); oeil(c, 7.5, 30, 3.4, 'rit');
    ovale(c, 0, 37, 4.6, 3.6, '#2a1a1c'); rond(c, -1.4, 35.8, 1, '#fff');
    rire(c, 0, 42.5, 7); joue(c, -12, 39); joue(c, 12, 39);
    couronne(c, 17, 13, 12, '#fff'); rond(c, 0, 4, 4, '#d3203f', '#6e1029', 0.7); chemin(c, 'M0 1q3 -5 8 -4', null, '#3f7a3a', 1);
    // la tarte
    chemin(c, 'M27 66L55 66L50 76L32 76Z', '#d99a4e', '#7a4a1e', 0.8); for (let x = 31; x < 52; x += 5) chemin(c, `M${x} 67l2 8`, null, '#9a6428', 0.7);
    ovale(c, 41, 66, 14.5, 4.5, '#b8233f', 0, '#7a4a1e', 1.2); for (const x of [32, 38, 44, 50]) { rond(c, x, 63.5, 3, doux(c, x, 63.5, 3, '#ff7d8e', '#a80f2e')); }
    chemin(c, 'M36 55q-3 -4 0 -8M45 54q3 -4 0 -8', null, 'rgba(255,255,255,.8)', 1.2);
    main(c, 41, 79, '#dfae80');
  };
  FIG[38] = (c) => {                                   // ♣ le crapaud jardinier, béat
    robe(c, '#2f8a62', '#0e3d2d', (c, x, y) => { ovale(c, x, y, 3.6, 1.6, 'rgba(215,245,160,.45)', 0.7); chemin(c, `M${x - 2.5} ${y + 2}l5 -4`, null, 'rgba(20,60,40,.6)', 0.5); });
    hermine(c);
    chemin(c, 'M-26 38C-27 24 -17 22 0 22C17 22 27 24 26 38C25 50 13 53 0 53C-13 53 -25 50 -26 38Z', doux(c, 0, 36, 28, '#c4e27c', '#6d9636'), '#33521f', 0.9);
    for (const s of [-1, 1]) { rond(c, s * 13, 22, 9, doux(c, s * 13, 22, 10, '#c4e27c', '#6d9636'), '#33521f', 0.9); oeil(c, s * 13, 22, 5.6, 'mi'); }
    chemin(c, 'M-18 40Q0 49 18 40q2 -1 2.5 -3M-18 40q-2 -1 -2.5 -3', null, '#2f4a18', 1.4);
    rond(c, -3, 34, 0.9, '#33521f'); rond(c, 3, 34, 0.9, '#33521f'); joue(c, -17, 39); joue(c, 17, 39);
    for (const [x, y] of [[-20, 32], [19, 30], [-9, 47], [12, 46]]) rond(c, x, y, 1.6, 'rgba(60,100,30,.45)');
    for (let i = -3; i <= 3; i++) ovale(c, i * 5.4, 11 + Math.abs(i) * 1.6, 2.8, 7, i % 2 ? '#4f9a46' : '#79bd55', i * 0.28, '#23501f', 0.6);
    couronne(c, 17, 11, 6, '#f2a7c3'); rond(c, 0, 5, 3, '#ffd34d', '#b9801a', 0.6);
    // l'arrosoir
    chemin(c, 'M30 58h19l-2 20h-15Z', '#7ba7b8', '#31525f', 0.9); chemin(c, 'M49 62q11 2 0 11', null, '#31525f', 2.4); chemin(c, 'M30 66L18 55', null, '#6f98a8', 3.6); ovale(c, 17, 54, 2.4, 5, '#31525f', -0.75); chemin(c, 'M31 63h17', null, OR, 1.4);
    for (let i = 0; i < 5; i++) rond(c, 13 - (i % 3) * 3, 58 + i * 4.4, 1.2, '#bfe8ff');
    main(c, 51, 70, '#8db649');
  };
  FIG[51] = (c) => {                                   // ♦ le renard au sablier, rusé
    robe(c, '#e07a28', '#8a3410', (c, x, y) => chemin(c, `M${x - 5} ${y}l5 -3.5l5 3.5`, null, 'rgba(255,236,170,.6)', 1.3));
    hermine(c);
    for (const s of [-1, 1]) { chemin(c, `M${s * 8} 22L${s * 23} 4L${s * 22} 30Z`, '#d8661f', '#6a2a0c', 0.9); chemin(c, `M${s * 12} 21L${s * 20.5} 10L${s * 20} 25Z`, '#3a1c14'); }
    chemin(c, 'M-22 30C-20 17 20 17 22 30C24 35 14 40 10 44L0 53L-10 44C-14 40 -24 35 -22 30Z', doux(c, 0, 30, 25, '#ffa24a', '#c9561a'), '#6a2a0c', 0.9);
    chemin(c, 'M-22 31C-13 32 -7 36 0 40C7 36 13 32 22 31C22 36 14 40 10 44L0 53L-10 44C-14 40 -22 36 -22 31Z', '#fff4e4');
    chemin(c, 'M-14 28Q-9 24.5 -4 29Q-9 31 -14 28ZM14 28Q9 24.5 4 29Q9 31 14 28Z', '#ffe27a', '#3a1c14', 0.9);
    ovale(c, -8, 28.4, 1, 2.2, '#1b1216'); ovale(c, 10, 28.4, 1, 2.2, '#1b1216');
    chemin(c, 'M-16 22L-4 25.5M16 20L4 25', null, '#6a2a0c', 1.5);
    ovale(c, 0, 45, 4, 3, '#1b1216'); chemin(c, 'M-6 49Q1 52.5 8 46', null, '#6a2a0c', 1.2); chemin(c, 'M4 49.8l1.5 2.6l1.2 -3.2z', '#fff');
    couronne(c, 18, 12, 11, '#2f8a62', 4); C.couleur(c, 3, 0, 6, 9, '#c4461b');
    // le sablier
    chemin(c, 'M30 53h22M30 79h22', null, '#6a3a16', 3.6);
    chemin(c, 'M32 55h18C50 63 43 64 42 66C43 68 50 69 50 77H32C32 69 39 68 40 66C39 64 32 63 32 55Z', 'rgba(190,230,255,.75)', '#4a6a80', 0.8);
    chemin(c, 'M34 59h14L41 65ZM34 76q7 -9 14 0Z', '#e9b244'); chemin(c, 'M41 65v8', null, '#e9b244', 0.9);
    main(c, 51, 68, '#3a1c14');
  };
  /* dames */
  FIG[11] = (c) => {                                   // ♠ à la chouette, paisible
    chemin(c, 'M-21 24C-24 6 24 6 21 24C24 40 22 50 30 58L12 58L0 40L-12 58L-30 58C-22 50 -24 40 -21 24Z', doux(c, 0, 24, 30, '#4a3a60', '#1c1230'), '#140c24', 0.8);
    robe(c, '#4a4fa8', '#181a48', (c, x, y) => etoile(c, x, y, 2.8, 'rgba(255,230,160,.65)'));
    visageDame(c, 'pale', 'clos');
    chemin(c, 'M-15 30C-17 14 2 13 4 18C-4 19 -11 22 -15 30ZM15 30C16 22 12 17 4 18C9 21 13 24 15 30Z', '#2a1b40');
    dentelle(c, '#3b4590');
    couronne(c, 18, 10, 10, '#c0364f', 4); etoile(c, 0, 4, 4.5, OR_C);
    for (const s of [-1, 1]) { rond(c, s * 16.5, 39, 2, OR_C, OR_F, 0.5); etoile(c, s * 16.5, 45, 3, OR_C); }
    // la chouette
    chemin(c, 'M28 54C27 35 55 35 54 54C55 70 48 77 41 77C34 77 27 70 28 54Z', doux(c, 41, 54, 20, '#c89466', '#7a4e30'), '#4a2c18', 0.9);
    chemin(c, 'M30 45L28 33L38 40ZM52 45L54 33L44 40Z', '#8a5a38');
    ovale(c, 41, 65, 8, 10, '#f3e0bc'); for (let j = 0; j < 3; j++) for (let i = -1; i <= 1; i++) chemin(c, `M${39 + i * 5} ${60 + j * 5}l2 2.4l2 -2.4`, null, '#a8744a', 0.9);
    for (const x of [35, 47]) { rond(c, x, 49, 6.4, '#fff6e0', '#7a4e30', 0.8); rond(c, x, 49, 4, '#e9a52c'); oeil(c, x, 49, 2.4); }
    chemin(c, 'M41 52l-3 3l3 4l3 -4z', '#e8892c', '#8a4a10', 0.5);
    chemin(c, 'M36 77v3M40 77v3M43 77v3M47 77v3', null, '#e8892c', 1.6);
    main(c, -30, 76, '#eebb9c');
  };
  FIG[24] = (c) => {                                   // ♥ à la théière, tendre
    for (const s of [-1, 1]) { rond(c, s * 19, 27, 10, doux(c, s * 19, 27, 11, '#d9743c', '#8a3a1c'), '#5a2410', 0.8); chemin(c, `M${s * 14} 24q${s * 10} -3 ${s * 9} 8`, null, '#f0a060', 1); }
    rond(c, 0, 24, 18.5, '#a84a22');
    robe(c, '#d84a62', '#8a1436', (c, x, y) => { rond(c, x, y, 2.4, 'rgba(255,190,200,.55)'); rond(c, x, y, 0.9, '#fff3c4'); ovale(c, x + 3, y + 2, 2, 0.9, 'rgba(120,190,110,.7)', 0.6); });
    visageDame(c, 'rose', 'ouvert', 'rouge', 0.6);
    chemin(c, 'M-15.5 31C-17 13 17 13 15.5 31C12 22 5 20 0 24C-4 19 -12 22 -15.5 31Z', '#c0602c');
    dentelle(c, '#c9304e');
    couronne(c, 17, 10, 9, '#3fa7c4'); C.couleur(c, 1, 0, 5, 9, '#d3203f');
    for (const s of [-1, 1]) C.couleur(c, 1, s * 16, 40, 6, '#d3203f');
    // la théière
    ovale(c, 39, 68, 14, 11.5, doux(c, 39, 68, 15, '#fffdf6', '#d9cdb8'), 0, '#8a7a60', 0.9);
    chemin(c, 'M27 68Q18 66 17 55', null, '#e4dac8', 4.4); chemin(c, 'M52 61q10 3 0 14', null, '#d9cdb8', 3.4);
    ovale(c, 39, 57, 8, 2.6, dorure(c, 55, 60), 0, OR_F, 0.6); rond(c, 39, 53.5, 2.6, '#c9304e');
    chemin(c, 'M26 70q13 5 26 0', null, OR, 1.4); C.couleur(c, 1, 39, 66, 8, '#c9304e');
    chemin(c, 'M16 50q-6 -5 -1 -10q5 -5 -1 -10', null, 'rgba(255,255,255,.85)', 1.6);
    main(c, 40, 80, '#e9a58c');
  };
  FIG[37] = (c) => {                                   // ♣ aux papillons, qui rit
    for (let i = 0; i < 22; i++) { const a = Math.PI * (0.7 + i / 21 * 1.6); rond(c, Math.cos(a) * 19, 29 + Math.sin(a) * 18, 7.5, i % 2 ? '#2c1a14' : '#3d251a'); }
    robe(c, '#3f9a5c', '#10462c', (c, x, y) => { chemin(c, `M${x} ${y + 3.5}v-7M${x} ${y - 1}l-3 -2.5M${x} ${y - 1}l3 -2.5M${x} ${y + 2}l-3 -2.5M${x} ${y + 2}l3 -2.5`, null, 'rgba(220,250,180,.5)', 0.8); });
    visageDame(c, 'brune', 'rit', 'rire');
    chemin(c, 'M-15 25C-12 14 12 14 15 25C8 19 -8 19 -15 25Z', '#2c1a14');
    dentelle(c, '#2f8a62');
    for (const [x, y, col] of [[-13, 15, '#ff9db4'], [-2, 11, '#fff3c4'], [10, 13, '#c9a6ff'], [18, 22, '#ffb45a']]) { for (let i = 0; i < 5; i++) rond(c, x + Math.cos(i * 1.257) * 3.4, y + Math.sin(i * 1.257) * 3.4, 2.7, col, 'rgba(90,40,40,.4)', 0.5); rond(c, x, y, 2, '#e9a52c'); }
    for (const s of [-1, 1]) rond(c, s * 16, 41, 3.4, null, OR, 1.4);
    const papillon = (x, y, t, a, b) => { c.save(); c.translate(x, y); c.scale(t, t); c.rotate(-0.2); for (const s of [-1, 1]) { chemin(c, `M0 0C${s * 5} -14 ${s * 18} -11 ${s * 14} -2C${s * 12} 2 ${s * 5} 1 0 0Z`, a, '#3a1c2a', 0.9); chemin(c, `M0 1C${s * 14} 1 ${s * 12} 12 ${s * 6} 11C${s * 2} 10 ${s} 5 0 1Z`, b, '#3a1c2a', 0.9); rond(c, s * 10, -5, 2, '#fff6d0'); } ovale(c, 0, 1, 1.6, 7, '#2a1a1c'); chemin(c, 'M0 -5q-2 -5 -5 -6M0 -5q2 -5 5 -6', null, '#2a1a1c', 0.8); c.restore(); };
    papillon(40, 58, 1, '#3fc4d8', '#7b5ad0'); papillon(-42, 40, 0.65, '#ffb02e', '#e0557a'); papillon(38, 20, 0.45, '#ff8fb0', '#ffd34d');
    main(c, 36, 74, '#b07650');
  };
  FIG[50] = (c) => {                                   // ♦ au chat, mutine
    const tresse = (s) => { for (let i = 0; i < 8; i++) ovale(c, s * (18 + i * 1.6), 27 + i * 6, 6 - i * 0.3, 4.6, i % 2 ? '#f3c454' : '#dca232', s * 0.5, '#8a5a14', 0.6); chemin(c, `M${s * 31} 74l${s * 5} 5m${-s * 5} -5l${-s} 7`, null, '#c4461b', 2.4); };
    rond(c, 0, 24, 18, '#e4ac3a');
    robe(c, '#ee9436', '#a8440e', (c, x, y) => { chemin(c, `M${x} ${y - 4}l5 4l-5 4l-5 -4z`, null, 'rgba(255,240,190,.55)', 0.9); rond(c, x, y, 0.9, '#7a1c0c'); });
    tresse(-1); tresse(1);
    visageDame(c, 'pale', 'clin', 'moue');
    chemin(c, 'M-15.5 30C-18 12 18 12 15.5 30C9 22 -2 24 -4 19C-7 24 -12 25 -15.5 30Z', '#eab846');
    dentelle(c, '#c4461b');
    chemin(c, 'M-15 20Q0 12 15 20', null, dorure(c, 12, 20), 3.6);
    for (const [x, y, t] of [[0, 11, 10], [-10, 15, 6], [10, 15, 6]]) C.couleur(c, 3, x, y, t, '#3fa7c4');
    // le chat
    chemin(c, 'M26 84C24 66 30 60 40 60C50 60 56 66 54 84Z', '#241c2e', '#0e0a14', 0.8);
    chemin(c, 'M53 80q10 -4 4 -18', null, '#241c2e', 4.6);
    chemin(c, 'M28 52L28 36L36 43L44 43L52 36L52 52C52 64 28 64 28 52Z', doux(c, 40, 50, 16, '#453858', '#1a1324'), '#0e0a14', 0.8);
    for (const x of [35, 45]) { ovale(c, x, 51, 3.4, 3, '#bff26a'); ovale(c, x, 51, 0.9, 2.8, '#0e0a14'); rond(c, x - 1.2, 49.8, 0.8, '#fff'); }
    chemin(c, 'M38.6 56h2.8l-1.4 1.6z', '#ff9db4'); chemin(c, 'M40 58q-2 2 -4 1M40 58q2 2 4 1M34 56l-9 -2M34 58l-9 1M46 56l9 -2M46 58l9 1', null, 'rgba(255,255,255,.7)', 0.6);
    chemin(c, 'M30 63q10 5 20 0', null, '#c4461b', 2.4); rond(c, 40, 67, 2.6, OR_C, OR_F, 0.6);
    main(c, 30, 76, '#eebb9c');
  };
  /* valets */
  const corps = (c, col, cl) => { chemin(c, 'M-12 55C-16 44 -12 38 0 38C12 38 16 44 12 55Z', doux(c, 0, 46, 16, col, cl)); };
  FIG[10] = (c) => {                                   // ♠ l'escargot facteur, fier
    rond(c, -38, 58, 24, doux(c, -38, 58, 27, '#6a74c8', '#252a66'), '#141740', 1);
    c.beginPath(); for (let a = 0; a < 16; a += 0.2) { const r = 22 - a * 1.35, x = -38 + Math.cos(a) * r, y = 58 + Math.sin(a) * r; a ? c.lineTo(x, y) : c.moveTo(x, y); } c.strokeStyle = OR_C; c.lineWidth = 2; c.stroke();
    robe(c, '#34408a', '#141840', (c, x, y) => { c.fillStyle = 'rgba(255,255,255,.17)'; c.fillRect(x - 5, y - 1, 10, 2.6); });
    for (const s of [-1, 1]) { chemin(c, `M${s * 8} 25Q${s * 10} 14 ${s * 17} 11`, null, '#a8c870', 4.6); rond(c, s * 18, 10, 6.6, doux(c, s * 18, 10, 8, '#e2f0b8', '#a8c870'), '#52702c', 0.8); oeil(c, s * 18, 10, 4, 'ouvert', -s * 0.5); }
    buste(c, ['#e2f0b8', '#94b45c'], 0, 39, 17, 17);
    chemin(c, 'M-9 36q3 -2 6 0M3 36q3 -2 6 0', null, '#52702c', 1.2); sourire(c, 0, 44, 7); joue(c, -11, 43); joue(c, 11, 43);
    fraise(c, '#3b4590', '#fff6e0');
    chemin(c, 'M-16 28C-16 14 16 14 16 28Z', '#2a3478', '#141740', 0.9); c.fillStyle = OR; c.fillRect(-16, 24.5, 32, 3.6); chemin(c, 'M-16 28q16 6 24 1', null, '#141740', 3); C.couleur(c, 0, 0, 19, 8, OR_C);
    // la lettre
    c.save(); c.translate(39, 62); c.rotate(-0.22); chemin(c, 'M-15 -10h30v21h-30z', '#fffaee', '#8a7450', 0.9); chemin(c, 'M-15 -10L0 3L15 -10M-15 11L-4 0M15 11L4 0', null, '#b39a72', 0.9); rond(c, 0, 3, 4.6, '#b8233f', '#6e1029', 0.7); C.couleur(c, 1, 0, 3, 4, '#ffb4c0'); c.restore();
    main(c, 46, 74, '#a8c870');
  };
  FIG[23] = (c) => {                                   // ♥ la souris au ballon, émerveillée
    robe(c, '#e2607a', '#94203e', (c, x, y) => { c.fillStyle = 'rgba(255,255,255,.2)'; if ((Math.round(x / 10) + Math.round(y / 8)) % 2) c.fillRect(x - 5, y - 4, 10, 8); });
    for (const s of [-1, 1]) { rond(c, s * 20, 21, 12.5, doux(c, s * 20, 21, 14, '#d5c8d2', '#9a8898'), '#5c4a5a', 0.9); rond(c, s * 20, 22, 7.4, '#f4aab8'); }
    chemin(c, 'M-17 32C-17 14 17 14 17 32C17 42 6 52 0 53C-6 52 -17 42 -17 32Z', doux(c, 0, 32, 22, '#efe6ee', '#b4a2b2'), '#5c4a5a', 0.9);
    oeil(c, -7, 30, 4.8, 'ouvert', 0.6); oeil(c, 7, 30, 4.8, 'ouvert', 0.6);
    chemin(c, 'M-11 21q4 -3 7 -1M11 21q-4 -3 -7 -1', null, '#5c4a5a', 1);
    ovale(c, 0, 40, 3.4, 2.6, '#e8637f'); rire(c, 0, 45, 3.6); chemin(c, 'M-3 45.4h6v2.4h-6z', '#fff');
    chemin(c, 'M-5 41L-22 38M-5 43L-21 45M5 41L22 38M5 43L21 45', null, 'rgba(70,50,70,.6)', 0.6); joue(c, -12, 38); joue(c, 12, 38);
    fraise(c, '#c9304e', '#fff6e0');
    chemin(c, 'M-12 17C-10 4 12 6 13 17Q0 12 -12 17Z', '#c9304e', '#6e1029', 0.8); chemin(c, 'M9 10C18 -4 34 0 30 8C24 5 16 8 11 13Z', '#fff3c4', '#b9801a', 0.7); chemin(c, 'M11 12q8 -7 17 -6', null, '#b9801a', 0.6);
    // le ballon
    chemin(c, 'M46 40q-8 16 -4 36', null, '#7a6a5c', 0.8);
    C.couleur(c, 1, 46, 26, 30, '#d3203f'); ovale(c, 40, 20, 3, 5, 'rgba(255,255,255,.65)', 0.6); chemin(c, 'M46 40l-3 4h6z', '#a80f2e');
    main(c, 42, 74, '#b4a2b2');
  };
  FIG[36] = (c) => {                                   // ♣ le lièvre jongleur, appliqué
    robe(c, '#2f8a62', '#0f4630', (c, x, y) => chemin(c, `M${x} ${y - 4}l5 4l-5 4l-5 -4z`, (Math.round(x / 10) + Math.round(y / 8)) % 2 ? 'rgba(255,214,90,.6)' : 'rgba(10,50,35,.5)'));
    for (const s of [-1, 1]) { ovale(c, s * 11, 12, 5.6, 18, doux(c, s * 11, 12, 18, '#e4bd8c', '#a8764a'), s * 0.32, '#5a3a20', 0.9); ovale(c, s * 11.5, 12, 2.6, 13, '#f4aab8', s * 0.32); }
    chemin(c, 'M-16 34C-16 18 16 18 16 34C19 43 8 53 0 53C-8 53 -19 43 -16 34Z', doux(c, 0, 34, 22, '#eecb9c', '#b4825a'), '#5a3a20', 0.9);
    oeil(c, -7, 32, 3.8, 'ouvert', -0.9); oeil(c, 7, 32, 3.8, 'ouvert', -0.9);
    chemin(c, 'M-12 26L-3 28.5M12 26L3 28.5', null, '#5a3a20', 1.2);
    ovale(c, 0, 41, 3.4, 2.4, '#c9576c'); chemin(c, 'M0 43v3M-6 46q3 3 6 0q3 3 6 0', null, '#5a3a20', 0.9); ovale(c, 2.6, 49, 2.6, 3, '#e8707c', 0, '#8a2a3a', 0.6);
    chemin(c, 'M-6 42L-23 40M-6 44L-22 47M6 42L23 40M6 44L22 47', null, 'rgba(90,58,32,.6)', 0.6); joue(c, -12, 40); joue(c, 12, 40);
    fraise(c, '#e9b244', '#2f8a62');
    for (const [s, col] of [[-1, '#d3203f'], [1, '#e9b244']]) { chemin(c, `M${s * 4} 23C${s * 14} 12 ${s * 30} 14 ${s * 33} 30C${s * 25} 22 ${s * 18} 22 ${s * 13} 24Z`, col, '#4a2a10', 0.8); rond(c, s * 33, 31, 3, OR_C, OR_F, 0.7); }
    // les balles
    chemin(c, 'M-44 52Q-40 -2 44 20', null, 'rgba(120,90,40,.35)', 0.8);
    for (const [x, y, a, b] of [[-43, 44, '#ff8a8a', '#a80f2e'], [-31, 14, '#9ad7ff', '#1f5fa8'], [42, 21, '#ffe58a', '#b9801a'], [44, 55, '#c4f08a', '#3f7a2a']]) rond(c, x, y, 6.6, doux(c, x, y, 7, a, b), 'rgba(0,0,0,.35)', 0.7);
    main(c, -42, 66, '#b4825a'); main(c, 42, 70, '#b4825a');
  };
  FIG[49] = (c) => {                                   // ♦ la pie chapardeuse, sournoise
    robe(c, '#d96a20', '#7a2a0a', (c, x, y) => { for (const s of [-1, 1]) chemin(c, `M${x + s * 5} ${y + 3}Q${x} ${y - 5} ${x - s * 5} ${y + 3}`, null, 'rgba(255,225,150,.4)', 0.9); });
    chemin(c, 'M-18 32C-20 12 20 12 18 32C20 42 14 52 0 55C-14 52 -20 42 -18 32Z', doux(c, -2, 30, 26, '#3c3f5c', '#12121e'), '#07070e', 0.9);
    chemin(c, 'M-13 55C-14 44 -8 42 0 46C8 42 14 44 13 55Q0 60 -13 55Z', '#fffaf2', '#b9b0a0', 0.7);
    chemin(c, 'M15 38q6 5 5 12M-15 38q-6 5 -5 12', null, '#3a7aaa', 1.8);
    for (const s of [-1, 1]) { ovale(c, s * 8, 29, 6.4, 5.4, '#fffdf6'); rond(c, s * 8 + 2.4, 29.6, 2.6, '#1b1216'); rond(c, s * 8 + 1.6, 28.6, 0.8, '#fff'); chemin(c, `M${s * 8 - 6.6} ${s < 0 ? 27 : 25}L${s * 8 + 6.6} ${s < 0 ? 25 : 27}L${s * 8 + 6} 22L${s * 8 - 6} 22Z`, '#262840'); }
    chemin(c, 'M-7 36Q2 32 9 36L3 50Q-1 47 -7 36Z', dorure(c, 34, 50), '#6a4a10', 0.8); chemin(c, 'M-6 37.5Q1 41 8.5 36.5', null, '#6a4a10', 0.8);
    chemin(c, 'M3 49l10 3l-4 6l-9 -3z', '#7fe0f0', '#1f6a90', 0.8); chemin(c, 'M3 49l2 8M13 52l-13 3', null, '#fff', 0.6);
    fraise(c, '#c4461b', '#fff6e0');
    ovale(c, 0, 18, 24, 4.6, '#8a2a0a', -0.08, '#4a1404', 0.8); chemin(c, 'M-13 17C-12 1 12 0 13 15Z', '#c4461b', '#4a1404', 0.8); chemin(c, 'M-13 13q13 -4 26 -2', null, OR, 2.6);
    chemin(c, 'M10 10C20 -6 40 -3 44 6C34 4 24 8 14 14Z', '#2fa7a0', '#0f5a58', 0.7); chemin(c, 'M12 12q12 -10 30 -7', null, '#c9fff4', 0.7);
    // le butin
    chemin(c, 'M30 66C28 56 52 56 50 66C58 72 56 84 40 84C24 84 22 72 30 66Z', doux(c, 40, 72, 18, '#c99a62', '#6a4a24'), '#3a2610', 0.9); chemin(c, 'M31 65q9 4 18 0', null, OR, 2.2);
    C.couleur(c, 3, 40, 74, 12, OR_C); rond(c, 47, 58, 4, null, OR, 1.6); rond(c, 34, 58, 2.6, '#ff8fb0', '#8a1c40', 0.6);
    main(c, 28, 66, '#2a2c44');
  };

  function fond(c, col, bord) {
    c.beginPath(); c.roundRect(1.5, 1.5, 157, 221, 12); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = bord; c.stroke();
    c.beginPath(); c.roundRect(5, 5, 150, 214, 9); c.lineWidth = 0.8; c.strokeStyle = 'rgba(170,125,50,.55)'; c.stroke();
  }
  function figure(c, n) {
    const e = C.enseigne(n);
    const X = 14, Y = 47, L = 132, H = 170, M = Y + H / 2;
    const FOND = [['#c9d2f6', '#8f9ad4'], ['#ffd9c2', '#f09f9a'], ['#d3ecc4', '#8fc3a2'], ['#ffe6ac', '#f2b266']][e];
    const moitie = () => {
      c.save(); c.beginPath(); c.rect(X, Y, L, H / 2); c.clip();
      const d = c.createRadialGradient(80, Y + 34, 5, 80, Y + 50, 90); d.addColorStop(0, '#fffaf0'); d.addColorStop(0.35, FOND[0]); d.addColorStop(1, FOND[1]); c.fillStyle = d; c.fillRect(X, Y, L, H / 2);
      for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; chemin(c, `M80 ${Y + 34}L${80 + Math.cos(a - 0.06) * 110} ${Y + 34 + Math.sin(a - 0.06) * 110}L${80 + Math.cos(a + 0.06) * 110} ${Y + 34 + Math.sin(a + 0.06) * 110}Z`, 'rgba(255,255,255,.2)'); }
      for (let i = 0; i < 9; i++) etoile(c, X + 8 + (i * 61) % 116, Y + 6 + (i * 29) % 52, 2 + (i % 2), 'rgba(255,252,225,.9)', 4);
      c.translate(80, Y + 0.5); FIG[n](c);
      c.restore();
    };
    moitie();
    c.save(); c.translate(80, M); c.rotate(Math.PI); c.translate(-80, -M); moitie(); c.restore();
    // la ceinture du milieu
    c.fillStyle = ENCRE[e]; c.fillRect(X, M - 3.2, L, 6.4);
    c.fillStyle = dorure(c, M - 3, M + 3); c.fillRect(X, M - 3.4, L, 1.2); c.fillRect(X, M + 2.2, L, 1.2);
    for (let i = 0; i < 9; i++) { const x = X + 10 + i * 14; i % 2 ? rond(c, x, M, 1.5, OR_C) : C.couleur(c, 3, x, M, 5, OR_C); }
    // le cadre, deux filets d'or et ses coins
    c.lineWidth = 3; c.strokeStyle = dorure(c, Y, Y + H); c.strokeRect(X, Y, L, H);
    c.lineWidth = 0.8; c.strokeStyle = OR_F; c.strokeRect(X - 2.6, Y - 2.6, L + 5.2, H + 5.2); c.strokeRect(X + 2.6, Y + 2.6, L - 5.2, H - 5.2);
    for (const [x, y] of [[X, Y], [X + L, Y], [X, Y + H], [X + L, Y + H]]) { rond(c, x, y, 5, dorure(c, y - 5, y + 5), OR_F, 0.8); rond(c, x, y, 2, ENCRE[e]); }
  }

  const PIPS = { 2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
    6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]], 7: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -0.5]],
    8: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1], [0, -0.5], [0, 0.5]], 9: [[-1, -1], [1, -1], [-1, -0.33], [1, -0.33], [-1, 0.33], [1, 0.33], [-1, 1], [1, 1], [0, 0]],
    10: [[-1, -1], [1, -1], [-1, -0.33], [1, -0.33], [-1, 0.33], [1, 0.33], [-1, 1], [1, 1], [0, -0.66], [0, 0.66]] };

  function as(c, e) {
    const y = 132, col = ENCRE[e];
    for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; chemin(c, `M${80 + Math.cos(a) * 44} ${y + Math.sin(a) * 44}L${80 + Math.cos(a) * (i % 2 ? 60 : 68)} ${y + Math.sin(a) * (i % 2 ? 60 : 68)}`, null, 'rgba(190,140,50,.7)', i % 2 ? 0.8 : 1.6); }
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, x = 80 + Math.cos(a) * 50, yy = y + Math.sin(a) * 50;
      if (e === 1) { rond(c, x, yy, 7, doux(c, x, yy, 8, '#ff9aa8', '#b8233f'), OR_F, 0.6); chemin(c, `M${x - 3} ${yy}q3 -4 6 0q-3 4 -4 0`, null, '#fff0f0', 0.8); }
      else if (e === 2) ovale(c, x, yy, 11, 4.4, i % 2 ? '#2f8a62' : '#79bd55', a + 0.5, '#14513c', 0.6);
      else if (e === 3) C.couleur(c, 3, x, yy, i % 2 ? 10 : 16, i % 2 ? '#f2b244' : '#c4461b');
      else { ovale(c, x, yy, 10, 3.6, i % 2 ? '#3b4590' : OR, a, '#1d2147', 0.6); etoile(c, 80 + Math.cos(a + 0.196) * 56, y + Math.sin(a + 0.196) * 56, 3, '#3b4590'); } }
    rond(c, 80, y, 42, dorure(c, y - 42, y + 42), OR_F, 1); rond(c, 80, y, 37.5, doux(c, 80, y, 42, '#fffdf4', '#f3e2bd'), OR_F, 0.8);
    for (let i = 0; i < 36; i++) rond(c, 80 + Math.cos(i * 0.1745) * 34, y + Math.sin(i * 0.1745) * 34, 0.9, OR);
    C.couleur(c, e, 80, y + 1.5, 53, OR); C.couleur(c, e, 80, y + 1, 48);
    if (e === 0) { rond(c, 80, y - 2, 9, '#fffaee', OR, 1.4); chemin(c, `M80 ${y - 2}v-6M80 ${y - 2}l4.5 2`, null, col, 1.3); }
    else { C.motif(c, 80, y - 2, OR_C); rond(c, 80, y - 2, 2.2, OR); }
    chemin(c, 'M40 201Q80 190 120 201L114 207L120 214Q80 203 40 214L46 207Z', col, OR, 1.2);
    c.fillStyle = OR_C; c.font = 'italic 9px Georgia, serif'; c.textAlign = 'center'; c.fillText(['les Heures', 'le Four', 'la Serre', 'le Trésor'][e], 80, 205.5);
    for (const s of [-1, 1]) chemin(c, `M${80 + s * 20} 58q${s * 22} -12 ${s * 44} 4q${-s * 8} 6 ${-s * 12} 0M${80 + s * 10} 60q${s * 10} 8 ${s * 24} 4`, null, OR, 1.4);
    etoile(c, 80, 56, 7, OR);
  }
  C.motif = (c, x, y, col) => { for (let i = 0; i < 4; i++) ovale(c, x + Math.cos(i * 1.57) * 3.5, y + Math.sin(i * 1.57) * 3.5, 3, 1.6, col, i * 1.57); };

  C.dessinerFace = function (c, n) {
    const e = C.enseigne(n), r = C.rang(n);
    const p = c.createLinearGradient(0, 0, 160, 224); p.addColorStop(0, '#fffbf0'); p.addColorStop(1, '#f0e2c4'); fond(c, p, '#7a6348');
    if (r > 10) figure(c, n);
    else if (r === 1) as(c, e);
    else {
      chemin(c, 'M14 60q0 -12 12 -12M146 60q0 -12 -12 -12M14 204q0 12 12 12M146 204q0 12 -12 12', null, 'rgba(190,140,50,.6)', 1.4);
      for (const [a, b] of PIPS[r]) { const x = 80 + a * 34, y = 132 + b * 64, t = r > 7 ? 28 : 34; C.couleur(c, e, x + 0.8, y + 1.2, t, 'rgba(160,120,60,.3)'); C.couleur(c, e, x, y, t); rond(c, x - t * 0.14, y - t * 0.14, t * 0.05, 'rgba(255,255,255,.55)'); }
    }
    // l'index : rang et enseigne sur une seule ligne, lisible quand la carte est recouverte
    c.fillStyle = ENCRE[e]; c.textBaseline = 'middle'; c.textAlign = 'left'; c.font = 'bold 40px Georgia, serif';
    c.fillText(C.nomRang(r), 9, 25, 50); C.couleur(c, e, r === 10 ? 74 : 57, 24, 29);
    C.couleur(c, e, 138, 24, 24);
  };
  C.dessinerDos = function (c) {
    fond(c, '#161a40', OR);
    const d = c.createRadialGradient(80, 112, 10, 80, 112, 130); d.addColorStop(0, '#3a3f86'); d.addColorStop(1, '#12142f'); c.fillStyle = d; c.beginPath(); c.roundRect(9, 9, 142, 206, 7); c.fill();
    c.save(); c.clip();
    for (let i = -14; i < 22; i++) { chemin(c, `M${i * 16} 0l224 224`, null, 'rgba(217,169,68,.28)', 0.7); chemin(c, `M${i * 16} 224l224 -224`, null, 'rgba(217,169,68,.28)', 0.7); }
    for (let y = 0; y <= 224; y += 16) for (let x = 0; x <= 160; x += 16) etoile(c, x, y, 2, 'rgba(255,231,163,.65)', 4);
    c.restore();
    c.lineWidth = 2.4; c.strokeStyle = dorure(c, 0, 224); c.strokeRect(11, 11, 138, 202); c.lineWidth = 0.8; c.strokeRect(15, 15, 130, 194);
    for (const [x, y, sx, sy] of [[15, 15, 1, 1], [145, 15, -1, 1], [15, 209, 1, -1], [145, 209, -1, -1]]) { chemin(c, `M${x} ${y + sy * 34}C${x + sx * 4} ${y + sy * 14} ${x + sx * 14} ${y + sy * 4} ${x + sx * 34} ${y}`, null, OR_C, 1.6); chemin(c, `M${x + sx * 6} ${y + sy * 22}q${sx * 14} ${-sy * 2} ${sx * 16} ${-sy * 16}q${sx * 4} ${sy * 12} ${-sx * 8} ${sy * 10}`, null, OR, 1.2); rond(c, x + sx * 10, y + sy * 10, 3, '#c0364f', OR_C, 1); }
    rond(c, 80, 112, 56, '#161a40', OR, 2.4); rond(c, 80, 112, 51, null, OR, 0.7);
    for (let i = 0; i < 40; i++) rond(c, 80 + Math.cos(i * 0.157) * 53.5, 112 + Math.sin(i * 0.157) * 53.5, 1, OR_C);
    const V = ['#d3405a', '#3a93c4', '#eeaa44', '#48a67a', '#9058b8', '#e8713f'];
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = 80 + Math.cos(a) * 33, y = 112 + Math.sin(a) * 33; ovale(c, x, y, 17, 8, doux(c, x, y, 17, '#fff0d0', V[i % 6]), a, dorure(c, y - 8, y + 8), 1.8); rond(c, 80 + Math.cos(a + 0.262) * 44, 112 + Math.sin(a + 0.262) * 44, 2.4, V[(i + 3) % 6], OR_C, 0.6); }
    rond(c, 80, 112, 19, dorure(c, 93, 131), OR_F, 0.8); rond(c, 80, 112, 14.5, '#31386f', OR_F, 0.6);
    for (let i = 0; i < 6; i++) rond(c, 80 + Math.cos(i * 1.047) * 8, 112 + Math.sin(i * 1.047) * 8, 4.2, V[i], '#fff', 0.5);
    rond(c, 80, 112, 3.8, '#fff6d0');
    for (const [y, s] of [[34, 1], [190, -1]]) { c.save(); c.translate(80, y); c.scale(1, s); chemin(c, 'M-15 10V-2L0 -15L15 -2V10Z', dorure(c, -15, 10), OR_F, 0.8); chemin(c, 'M-7 7V-2Q0 -10 7 -2V7Z', '#ffdf85', '#5a2a10', 1); chemin(c, 'M0 -6V7M-7 1H7', null, '#5a2a10', 0.9); for (const k of [-1, 1]) chemin(c, `M${k * 18} 8q${k * 14} 0 ${k * 20} -10q${-k * 2} 8 ${-k * 8} 5`, null, OR, 1.2); c.restore(); }
  };

  /* atlas : 13 colonnes × 4 rangées pour les faces, cellule (0, 4) pour le dos */
  const CL = 240, CH = 336;
  let atlas = null;
  C.atlas = function () {
    if (atlas) return atlas;
    atlas = document.createElement('canvas'); atlas.width = 13 * CL; atlas.height = 5 * CH;
    const c = atlas.getContext('2d');
    for (let n = 0; n <= 52; n++) { c.save(); c.translate((n % 13) * CL, ((n / 13) | 0) * CH); c.beginPath(); c.rect(0, 0, CL, CH); c.clip(); c.scale(1.5, 1.5); n < 52 ? C.dessinerFace(c, n) : C.dessinerDos(c); c.restore(); }
    return atlas;
  };
  /* n = null : le dos */
  C.poser = function (c, n, x, y, l, h) {
    const k = n == null ? 52 : n;
    c.drawImage(C.atlas(), (k % 13) * CL, ((k / 13) | 0) * CH, CL, CH, x, y, l || 80, h || 112);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);

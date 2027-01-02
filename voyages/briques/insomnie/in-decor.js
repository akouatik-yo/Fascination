/* insomnie · les peintures : le plateau (le manoir en coupe, la nuit), le bois, la rosace, les halos. Tout au pinceau du navigateur. */
(function (r) {
  'use strict';
  const IN = r.IN = r.IN || {};
  const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const D = IN.decor = {};
  let g = 7; const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  D.halo = () => { const c = toile(64, 64), x = c.getContext('2d'), d = x.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.25, 'rgba(255,255,255,.55)'); d.addColorStop(.6, 'rgba(255,255,255,.14)'); d.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64); return c; };
  D.bois = () => {
    const c = toile(256, 256), x = c.getContext('2d'); x.fillStyle = '#3a1c10'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 170; i++) { const y = alea() * 256; x.strokeStyle = alea() < .5 ? 'rgba(14,5,2,.35)' : 'rgba(150,84,40,.22)'; x.lineWidth = .6 + alea() * 2.4; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(80, y + alea() * 14 - 7, 170, y + alea() * 14 - 7, 256, y); x.stroke(); }
    return c;
  };
  D.rosace = () => {
    const c = toile(256, 256), x = c.getContext('2d'); x.translate(128, 128); const C = IN.COULEURS;
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
      const a = i * Math.PI / 2 + k * Math.PI / 6; x.fillStyle = C[i]; x.globalAlpha = k === 1 ? 1 : .72; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 116, a, a + Math.PI / 6); x.fill();
      x.globalAlpha = 1; x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(Math.cos(a + .26) * 80, Math.sin(a + .26) * 80, 24, 11, a + .26, 0, 7); x.fill();
    }
    x.globalAlpha = 1; x.strokeStyle = '#d9b060'; x.lineWidth = 5;
    for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(i * Math.PI / 6) * 118, Math.sin(i * Math.PI / 6) * 118); x.stroke(); }
    for (const ray of [120, 52, 20]) { x.beginPath(); x.arc(0, 0, ray, 0, 7); x.lineWidth = ray > 100 ? 12 : 5; x.stroke(); }
    return c;
  };
  /* l'édredon : un patchwork de velours, piqué d'or */
  D.edredon = () => {
    const c = toile(1024, 128), x = c.getContext('2d'), C = ['#5a2a6a', '#7b3060', '#2f3f7a', '#8a4a3a', '#33605c']; g = 23;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { const a = i * 64, b = j * 64; x.fillStyle = C[(i * 2 + j * 3) % 5]; x.fillRect(a, b, 64, 64); x.strokeStyle = 'rgba(255,215,140,.75)'; x.lineWidth = 3; x.setLineDash([7, 6]); x.strokeRect(a + 6, b + 6, 52, 52); x.setLineDash([]);
      x.fillStyle = '#f2c96a'; x.beginPath(); if ((i + j) % 2) { for (let k = 0; k < 10; k++) { const t = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? 6 : 14; x.lineTo(a + 32 + Math.cos(t) * q, b + 32 + Math.sin(t) * q); } } else x.arc(a + 32, b + 32, 7, 0, 7); x.fill(); }
    return c;
  };
  /* la couverture qui borde : moutarde à petites étoiles, le revers de drap en haut */
  D.couverture = () => {
    const c = toile(256, 192), x = c.getContext('2d'); x.fillStyle = '#d9902f'; x.fillRect(0, 0, 256, 192);
    x.strokeStyle = 'rgba(120,60,10,.35)'; x.lineWidth = 2; for (let i = -6; i < 10; i++) { x.beginPath(); x.moveTo(i * 40, 0); x.lineTo(i * 40 + 192, 192); x.moveTo(i * 40 + 192, 0); x.lineTo(i * 40, 192); x.stroke(); }
    x.fillStyle = '#fff0c8'; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const a = 30 + i * 52 + (j % 2) * 26, b = 62 + j * 36; x.beginPath(); for (let k = 0; k < 10; k++) { const t = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? 3 : 8; x.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); } x.fill(); }
    x.fillStyle = '#fbf2dc'; x.fillRect(0, 0, 256, 34); x.strokeStyle = '#b05a7a'; x.lineWidth = 3; x.setLineDash([8, 6]); x.beginPath(); x.moveTo(0, 25); x.lineTo(256, 25); x.stroke();
    return c;
  };
  IN.COULEURS = ['#e8485c', '#f2b134', '#3fbf8f', '#4e8df0'];
  /* le plateau : 1650 points par mètre */
  D.plateau = () => {
    const K = 1650, c = toile(1024, 1980), x = c.getContext('2d'), X = (v) => (v + .31) * K, Y = (s) => (.6 - s) * K, T = IN.TABLE, CX = T.CX;
    g = 11;
    const rr = (a, b, w, h, q) => { x.beginPath(); x.moveTo(a + q, b); x.arcTo(a + w, b, a + w, b + h, q); x.arcTo(a + w, b + h, a, b + h, q); x.arcTo(a, b + h, a, b, q); x.arcTo(a, b, a + w, b, q); x.closePath(); };
    const ciel = x.createLinearGradient(0, 0, 0, c.height); ciel.addColorStop(0, '#16214d'); ciel.addColorStop(.35, '#222a5e'); ciel.addColorStop(1, '#14122f'); x.fillStyle = ciel; x.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 260; i++) { const a = alea() * c.width, b = alea() * c.height * .42, q = alea(); x.fillStyle = `rgba(255,${225 + q * 30 | 0},${170 + q * 80 | 0},${.25 + q * .6})`; x.beginPath(); x.arc(a, b, .8 + q * q * 2.6, 0, 7); x.fill(); }
    /* le toit d'ardoises et la tour */
    const toit = (pts, coul) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, X(p[0]), Y(p[1]))); x.closePath(); x.fillStyle = coul; x.fill(); x.save(); x.clip(); x.strokeStyle = 'rgba(190,200,255,.16)'; x.lineWidth = 3; for (let l = 0; l < 30; l++) for (let m = 0; m < 30; m++) { x.beginPath(); x.arc(m * 40 + (l % 2) * 20, Y(.58) + l * 22, 20, 0, Math.PI); x.stroke(); } x.restore(); x.strokeStyle = '#d6a95a'; x.lineWidth = 6; x.stroke(); };
    toit([[-.3, .375], [-.17, .51], [CX, .56], [.14, .5], [.255, .375]], '#33265c');
    toit([[-.275, .42], [-.225, .55], [-.175, .42]], '#2a3a70');
    /* les chambres : papier peint, plancher, objets */
    const piece = (x0, s0, x1, s1, papier, motif, arc) => {
      const a = X(x0), b = Y(s1), w = X(x1) - a, h = Y(s0) - b;
      x.save(); rr(a, b, w, h, arc || 22); x.clip(); x.fillStyle = papier; x.fillRect(a, b, w, h);
      x.fillStyle = motif; for (let i = 0; i < w / 34; i++) for (let j = 0; j < h / 40; j++) { const u = a + i * 34 + (j % 2) * 17, v = b + j * 40; x.beginPath(); x.ellipse(u, v, 5, 8, 0, 0, 7); x.fill(); }
      const o = x.createRadialGradient(a + w / 2, b + h * .45, 10, a + w / 2, b + h / 2, Math.max(w, h) * .75); o.addColorStop(0, 'rgba(8,10,40,0)'); o.addColorStop(1, 'rgba(8,8,30,.6)'); x.fillStyle = o; x.fillRect(a, b, w, h);
      x.fillStyle = '#5a3018'; x.fillRect(a, b + h - 20, w, 20); x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; for (let u = a; u < a + w; u += 38) { x.beginPath(); x.moveTo(u, b + h - 20); x.lineTo(u - 8, b + h); x.stroke(); }
      x.restore(); rr(a, b, w, h, arc || 22); x.strokeStyle = '#2a140c'; x.lineWidth = 12; x.stroke(); x.strokeStyle = '#b8863c'; x.lineWidth = 4; x.stroke();
    };
    const lit = (cx, s, w, couette) => { const a = X(cx) - w / 2, b = Y(s); x.fillStyle = '#6b3a1c'; rr(a - 8, b - 46, 14, 56, 5); x.fill(); rr(a + w - 6, b - 26, 12, 36, 5); x.fill(); x.fillStyle = '#f4ecd8'; rr(a, b - 30, w * .34, 20, 9); x.fill(); x.fillStyle = '#e9b996'; x.beginPath(); x.arc(a + w * .2, b - 30, 11, 0, 7); x.fill(); x.strokeStyle = '#4a2a1a'; x.lineWidth = 2.5; x.beginPath(); x.arc(a + w * .17, b - 30, 3.5, 0, Math.PI); x.stroke(); x.fillStyle = couette; rr(a + w * .28, b - 30, w * .72, 30, 13); x.fill(); x.strokeStyle = 'rgba(255,255,255,.3)'; for (let u = a + w * .36; u < a + w - 8; u += 18) { x.beginPath(); x.moveTo(u, b - 28); x.lineTo(u - 6, b - 3); x.stroke(); } };
    const tapis = (cx, s, rx, ry, col) => { for (let i = 3; i > 0; i--) { x.strokeStyle = i % 2 ? col : '#d6a95a'; x.lineWidth = 7; x.beginPath(); x.ellipse(X(cx), Y(s), rx * i / 3, ry * i / 3, 0, 0, 7); x.stroke(); } };
    const cadre = (cx, s, col) => { x.fillStyle = '#d6a95a'; rr(X(cx) - 22, Y(s) - 28, 44, 54, 20); x.fill(); x.fillStyle = col; rr(X(cx) - 15, Y(s) - 21, 30, 40, 14); x.fill(); };
    piece(-.305, .19, -.15, .375, '#275c52', 'rgba(190,240,200,.16)');            // bibliothèque
    for (let i = 0; i < 4; i++) { const b = Y(.355) + i * 62; x.fillStyle = '#5a3018'; x.fillRect(X(-.258), b + 40, 150, 9); for (let u = X(-.255); u < X(-.17); u += 14) { x.fillStyle = IN.COULEURS[(u | 0) % 4]; x.fillRect(u, b + 8 + alea() * 10, 11, 32); } }
    piece(-.305, .025, -.125, .18, '#7a2c46', 'rgba(255,200,170,.14)'); tapis(-.2, .05, 100, 36, '#e8485c'); cadre(-.16, .14, '#3a4a8a');   // salon
    piece(-.305, -.21, -.14, .015, '#3c3550', 'rgba(150,140,210,.15)', 70);      // caves
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) { const u = X(-.285) + j * 46 + i * 23, v = Y(-.06) - i * 38; x.fillStyle = '#8a5428'; x.beginPath(); x.arc(u, v, 22, 0, 7); x.fill(); x.strokeStyle = '#d6a95a'; x.lineWidth = 3; x.stroke(); x.beginPath(); x.arc(u, v, 11, 0, 7); x.stroke(); }
    piece(.085, .21, .258, .375, '#244a78', 'rgba(180,210,255,.15)'); tapis(.17, .225, 88, 28, '#4e8df0'); cadre(.115, .33, '#7a2c46');   // horloge
    piece(.08, .03, .258, .2, '#86561f', 'rgba(255,230,150,.15)');               // escalier
    for (let i = 0; i < 7; i++) { x.fillStyle = '#b8863c'; x.fillRect(X(.095) + i * 30, Y(.05) - i * 18, 34, 10 + i * 18); }
    piece(-.135, .15, .07, .36, '#4a2f6e', 'rgba(255,190,255,.13)', 100);        // les chambres à coucher
    lit(CX - .065, .255, 130, '#c2455f'); lit(CX + .06, .165, 120, '#3f8fbf'); tapis(CX, .29, 130, 70, '#c9a0ff');
    piece(-.115, -.105, .075, .11, '#1f4f6e', 'rgba(160,230,255,.12)', 140);     // la verrière du sablier
    x.strokeStyle = 'rgba(214,169,90,.55)'; x.lineWidth = 4; for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; x.beginPath(); x.moveTo(X(CX), Y(0)); x.lineTo(X(CX) + Math.cos(a) * 150, Y(0) + Math.sin(a) * 170); x.stroke(); } for (const q of [70, 115, 158]) { x.beginPath(); x.arc(X(CX), Y(0), q, Math.PI, 2 * Math.PI); x.stroke(); }
    piece(.085, -.1, .258, .02, '#5d6a2c', 'rgba(230,255,170,.12)'); lit(.17, -.075, 150, '#e0913a');
    piece(-.135, -.25, .085, -.12, '#6e3a24', 'rgba(255,210,150,.14)'); lit(CX, -.225, 160, '#3fbf8f'); cadre(.05, -.16, '#244a78'); cadre(-.1, -.16, '#5d6a2c');
    /* le grand lit du bas */
    const bas = Y(-.43);
    const drap = x.createLinearGradient(0, bas, 0, c.height); drap.addColorStop(0, '#5a2348'); drap.addColorStop(1, '#2a0f30'); x.fillStyle = drap; x.fillRect(0, Y(-.5), X(T.couloir), c.height - Y(-.5));
    x.fillStyle = '#f2e9d6'; for (const dx of [-.075, .075]) { rr(X(CX + dx) - 95, Y(-.515), 190, 62, 30); x.fill(); }
    x.fillStyle = '#7b3060'; x.beginPath(); x.moveTo(0, Y(-.548)); for (let i = 0; i <= 10; i++) x.quadraticCurveTo(i * X(T.couloir) / 10 - 22, Y(-.538), i * X(T.couloir) / 10, Y(-.548)); x.lineTo(X(T.couloir), c.height); x.lineTo(0, c.height); x.fill();
    for (let i = 0; i < 60; i++) { x.fillStyle = '#d6a95a'; const u = alea() * X(T.couloir), v = Y(-.556) + alea() * 70; x.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, q = k % 2 ? 2.5 : 7; x.lineTo(u + Math.cos(a) * q, v + Math.sin(a) * q); } x.fill(); }
    /* les murs, les lianes et le lierre entre les pièces */
    x.strokeStyle = 'rgba(214,169,90,.5)'; x.lineWidth = 3;
    for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { x.beginPath(); const u = X(CX + k * (.14 + i * .014)); x.moveTo(u, Y(-.28 - i * .012)); x.quadraticCurveTo(X(CX + k * .05), Y(-.34 - i * .03), X(CX), Y(-.3 - i * .035)); x.stroke(); }
    for (let i = 0; i < 520; i++) { const a = alea() < .5 ? X(-.305) + alea() * 30 : X(T.couloir) - alea() * 30, b = Y(.34) + alea() * .9 * K; x.fillStyle = `rgba(${60 + alea() * 50 | 0},${120 + alea() * 70 | 0},90,.5)`; x.beginPath(); x.ellipse(a, b, 9, 5, alea() * 3, 0, 7); x.fill(); }
    /* le couloir du lanceur : un long tapis */
    const a = X(T.couloir); x.fillStyle = '#4a1020'; x.fillRect(a, Y(.34), c.width - a, c.height); x.strokeStyle = '#d6a95a'; x.lineWidth = 3; for (let v = Y(.3); v < c.height; v += 70) { x.beginPath(); x.moveTo(a + 40, v); x.lineTo(a + 20, v + 30); x.moveTo(a + 40, v); x.lineTo(a + 60, v + 30); x.stroke(); }
    /* ——— le détail : ce qui traîne la nuit ——— */
    const etoile = (u, v, q, col) => { x.fillStyle = col; x.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, d = k % 2 ? q * .42 : q; x.lineTo(u + Math.cos(a) * d, v + Math.sin(a) * d); } x.fill(); };
    const lueur = (u, v, q, col) => { const d = x.createRadialGradient(u, v, 1, u, v, q); d.addColorStop(0, col); d.addColorStop(1, 'rgba(255,160,60,0)'); x.fillStyle = d; x.fillRect(u - q, v - q, q * 2, q * 2); };
    const rond = (u, v, q, col) => { x.fillStyle = col; x.beginPath(); x.arc(u, v, q, 0, 7); x.fill(); };
    const ov = (u, v, a, b, col, t) => { x.fillStyle = col; x.beginPath(); x.ellipse(u, v, a, b, t || 0, 0, 7); x.fill(); };
    /* constellations et nuages de laine dans le ciel */
    x.strokeStyle = 'rgba(255,225,160,.35)'; x.lineWidth = 2;
    for (const pts of [[[-.29, .57], [-.25, .585], [-.22, .555], [-.19, .575]], [[.17, .56], [.2, .585], [.235, .565], [.27, .58], [.285, .54]]]) { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, X(p[0]), Y(p[1]))); x.stroke(); pts.forEach((p) => etoile(X(p[0]), Y(p[1]), 9, '#ffe9b0')); }
    for (const [px, ps] of [[-.28, .47], [.27, .46], [.21, .53]]) for (let k = 0; k < 7; k++) ov(X(px) + (k - 3) * 22, Y(ps) + Math.sin(k * 2) * 8, 30, 20, 'rgba(150,160,230,.28)');
    /* le hall du bas : un grand tapis d'orient, à franges */
    const tx0 = X(CX - .145), tx1 = X(CX + .145), ty0 = Y(-.262), ty1 = Y(-.43);
    x.save(); rr(tx0, ty0, tx1 - tx0, ty1 - ty0, 26); x.fillStyle = '#6d1f3c'; x.fill(); x.clip();
    for (let k = 0; k < 5; k++) { x.strokeStyle = ['#d6a95a', '#2a6a8a', '#e0913a', '#3fbf8f', '#d6a95a'][k]; x.lineWidth = 7; rr(tx0 + 10 + k * 14, ty0 + 10 + k * 14, tx1 - tx0 - 20 - k * 28, ty1 - ty0 - 20 - k * 28, 22); x.stroke(); }
    const mx = (tx0 + tx1) / 2, my = (ty0 + ty1) / 2; for (let k = 0; k < 16; k++) ov(mx + Math.cos(k * Math.PI / 8) * 56, my + Math.sin(k * Math.PI / 8) * 44, 24, 9, IN.COULEURS[k % 4], k * Math.PI / 8); rond(mx, my, 40, '#2a1a4e'); etoile(mx, my, 34, '#f2c14e');
    for (let k = 0; k < 90; k++) rond(tx0 + alea() * (tx1 - tx0), ty0 + alea() * (ty1 - ty0), 2.4, 'rgba(255,230,180,.45)');
    x.restore(); rr(tx0, ty0, tx1 - tx0, ty1 - ty0, 26); x.strokeStyle = '#d6a95a'; x.lineWidth = 6; x.stroke();
    x.strokeStyle = '#e8c880'; x.lineWidth = 3; for (let u = tx0 + 16; u < tx1 - 10; u += 13) { x.beginPath(); x.moveTo(u, ty0); x.lineTo(u + 3, ty0 - 16); x.moveTo(u, ty1); x.lineTo(u - 3, ty1 + 16); x.stroke(); }
    /* un chat roulé en boule, des chaussons, une tasse, des cubes, une toupie, un ours */
    const chat = (u, v, col) => { ov(u, v, 44, 31, col); ov(u - 24, v - 12, 21, 18, col); for (const k of [-1, 1]) { x.fillStyle = col; x.beginPath(); x.moveTo(u - 24 + k * 6, v - 26); x.lineTo(u - 24 + k * 19, v - 40); x.lineTo(u - 24 + k * 20, v - 17); x.fill(); } x.strokeStyle = '#3a1c10'; x.lineWidth = 2.5; for (const k of [-1, 1]) { x.beginPath(); x.arc(u - 24 + k * 8, v - 13, 5, 0, Math.PI); x.stroke(); } x.strokeStyle = col; x.lineWidth = 13; x.lineCap = 'round'; x.beginPath(); x.arc(u + 4, v + 4, 38, .1, 2.4); x.stroke(); };
    chat(X(-.262), Y(-.33), '#e0a050'); chat(X(.222), Y(-.16), '#8a88a8');
    const chausson = (u, v, a, col) => { x.save(); x.translate(u, v); x.rotate(a); ov(0, 0, 16, 30, col); ov(0, -8, 12, 13, '#2a0f20'); rond(0, -22, 8, '#f6eedc'); x.restore(); };
    chausson(X(.215), Y(-.325), .5, '#4e78d0'); chausson(X(.233), Y(-.352), -.2, '#4e78d0'); chausson(X(-.25), Y(-.41), -.6, '#c2455f'); chausson(X(-.278), Y(-.425), .1, '#c2455f');
    for (const [px, ps, a] of [[-.27, -.255, .3], [-.245, -.268, -.2], [.21, -.255, .7]]) { x.save(); x.translate(X(px), Y(ps)); x.rotate(a); x.fillStyle = IN.COULEURS[alea() * 4 | 0]; rr(-18, -18, 36, 36, 6); x.fill(); x.strokeStyle = '#f6eedc'; x.lineWidth = 3; rr(-12, -12, 24, 24, 4); x.stroke(); etoile(0, 0, 9, '#f6eedc'); x.restore(); }
    rond(X(.22), Y(-.405), 24, '#f6eedc'); rond(X(.22), Y(-.405), 17, '#7a3b18'); x.strokeStyle = '#f6eedc'; x.lineWidth = 6; x.beginPath(); x.arc(X(.22) + 27, Y(-.405), 10, -1.4, 1.4); x.stroke();
    const ours = (u, v) => { for (const [a, b, q] of [[-17, -34, 9], [17, -34, 9], [-24, 6, 11], [24, 6, 11], [-15, 30, 13], [15, 30, 13]]) rond(u + a, v + b, q, '#9a6030'); ov(u, v + 8, 23, 28, '#a86c38'); rond(u, v - 22, 20, '#b0743e'); ov(u, v - 15, 11, 9, '#e8c890'); rond(u, v - 19, 3.5, '#2a140c'); rond(u - 7, v - 27, 3, '#2a140c'); rond(u + 7, v - 27, 3, '#2a140c'); };
    ours(X(-.262), Y(-.19)); ours(X(CX + .105), Y(-.2));
    /* la cheminée du salon, l'échelle de la bibliothèque, les portraits de l'escalier */
    lueur(X(-.276), Y(.06), 70, 'rgba(255,170,60,.85)'); x.fillStyle = '#6b3a1c'; rr(X(-.3), Y(.105), 66, 100, 8); x.fill(); x.fillStyle = '#180806'; rr(X(-.293), Y(.085), 44, 62, 20); x.fill(); for (let k = 0; k < 5; k++) ov(X(-.287) + k * 8, Y(.052) - (k % 2) * 8, 6, 17, k % 2 ? '#ffd060' : '#ff7a20');
    x.strokeStyle = '#d6a95a'; x.lineWidth = 5; x.beginPath(); x.moveTo(X(-.195), Y(.2)); x.lineTo(X(-.17), Y(.34)); x.moveTo(X(-.17), Y(.2)); x.lineTo(X(-.145) - 12, Y(.34)); for (let k = 0; k < 7; k++) { const t = k / 7; x.moveTo(X(-.195 + .025 * t), Y(.2 + .14 * t)); x.lineTo(X(-.17 + .025 * t) - 12 * t, Y(.2 + .14 * t)); } x.stroke();
    for (const [px, ps] of [[.105, .185], [.14, .17], [.235, .185]]) { cadre(px, ps, '#2a5a6a'); rond(X(px), Y(ps) - 6, 7, '#f0c0a0'); ov(X(px), Y(ps) + 12, 10, 12, '#7a2c46'); }
    /* des guirlandes de fanions et des étoiles peintes partout */
    const guirlande = (a, b, c, d) => { x.strokeStyle = '#d6a95a'; x.lineWidth = 2; x.beginPath(); x.moveTo(X(a), Y(b)); x.quadraticCurveTo(X((a + c) / 2), Y(Math.min(b, d) - .03), X(c), Y(d)); x.stroke(); for (let k = 1; k < 9; k++) { const t = k / 9, u = (1 - t) * (1 - t) * X(a) + 2 * t * (1 - t) * X((a + c) / 2) + t * t * X(c), v = (1 - t) * (1 - t) * Y(b) + 2 * t * (1 - t) * Y(Math.min(b, d) - .03) + t * t * Y(d); x.fillStyle = IN.COULEURS[k % 4]; x.beginPath(); x.moveTo(u - 9, v); x.lineTo(u + 9, v); x.lineTo(u, v + 22); x.fill(); } };
    guirlande(-.3, .385, -.13, .375); guirlande(.07, .375, .255, .385); guirlande(CX - .14, -.105, CX + .1, -.105);
    for (let k = 0; k < 170; k++) { const u = X(-.3) + alea() * X(T.couloir - .012), v = Y(.38) + alea() * .88 * K; etoile(u, v, 3 + alea() * 5, 'rgba(255,215,130,.5)'); }
    /* les flèches peintes des couloirs, et le liseré d'or du plateau */
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const u = X(CX + k * .232), v = Y(-.27 - i * .035); x.strokeStyle = IN.COULEURS[i]; x.lineWidth = 9; x.beginPath(); x.moveTo(u - 18, v - 14); x.lineTo(u, v); x.lineTo(u + 18, v - 14); x.stroke(); }
    /* les flaques de lumière des lampes */
    x.globalCompositeOperation = 'lighter';
    for (const [px, ps, q] of [[-.22, .27, 130], [.17, .3, 130], [-.2, .12, 120], [.17, .13, 140], [CX, .27, 210], [CX, -.34, 220], [.17, -.04, 120], [CX, -.17, 150], [-.24, -.36, 100], [.21, -.36, 100], [CX - .2, .46, 100], [CX + .2, .46, 100]]) lueur(X(px), Y(ps), q, 'rgba(255,150,60,.2)');
    x.globalCompositeOperation = 'source-over';
    /* ombres portées sous les reliefs */
    x.fillStyle = 'rgba(0,0,0,.42)'; x.filter = 'blur(9px)';
    for (const q of T.ronds) { x.beginPath(); x.arc(X(q.x) + 12, Y(q.y) + 16, q.r * K * 1.08, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineCap = 'round'; for (const m of T.murs) { x.lineWidth = m.r * K * 2.4; x.beginPath(); x.moveTo(X(m.ax) + 9, Y(m.ay) + 12); x.lineTo(X(m.bx) + 9, Y(m.by) + 12); x.stroke(); }
    /* l'ombre des rails et du tunnel, posée sur le plateau */
    x.strokeStyle = 'rgba(0,0,0,.34)'; x.lineJoin = 'round';
    for (const [c, l] of [[T.escalier, 14], [T.tunnel, 34]]) { x.lineWidth = l; x.beginPath(); c.pts.forEach((p, i) => { const u = X(p[0]) + 8 + p[2] * K * .25, v = Y(p[1]) + 8 + p[2] * K * .4; if (i) x.lineTo(u, v); else x.moveTo(u, v); }); x.stroke(); }
    x.filter = 'none';
    for (const t of T.trous) { const d = x.createRadialGradient(X(t.x), Y(t.y), 2, X(t.x), Y(t.y), t.r * K * 1.5); d.addColorStop(0, '#000'); d.addColorStop(.62, '#0a0416'); d.addColorStop(.72, '#d6a95a'); d.addColorStop(1, 'rgba(90,60,20,0)'); x.fillStyle = d; x.beginPath(); x.arc(X(t.x), Y(t.y), t.r * K * 1.5, 0, 7); x.fill(); }
    return c;
  };
})(typeof window !== 'undefined' ? window : globalThis);

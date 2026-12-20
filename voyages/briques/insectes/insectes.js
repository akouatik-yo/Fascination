/* Voyages · insectes — dessiner une fourmi, une araignée ou un objet détouré d'une planche, à une taille et dans une pose données. Global INSECTES.
   Canvas 2D, aucune dépendance, aucune requête réseau. Repère : le corps pointe vers +x avant rotation (angle en radians, 0 = vers la droite) ;
   L = longueur du corps en pixels (fourmi : tête à gastre ; araignée : céphalothorax + abdomen). `phase` = phase de marche en radians (avance-la avec INSECTES.phase).
   Anatomie des fourmis de la première Fourmilière : gastre segmenté, pétiole, thorax, tête à yeux et mandibules, antennes coudées, six pattes à trois articles,
   démarche en trépieds alternés ; noir lustré de la fourmi noire des jardins. Araignée : huit pattes à deux articles posées au sol, marche en tétrapodes alternés (Arachnofolies).
   INSECTES.fourmi(ctx, x, y, L, { angle, phase, espece: 'noire', couleurs, vue: 'dessus' | 'profil', epines, jabot: '#rrggbb', ombre: true, lustre })
   INSECTES.araignee(ctx, x, y, L, { angle, phase, espece: 'epeire', couleurs, motif, ombre: true })
   INSECTES.phase(phase, vitesse_px_s, L, dt) → nouvelle phase          INSECTES.ESPECES (fourmis) · INSECTES.ARAIGNEES
   INSECTES.cuire(type, L, opts, n = 8) → { canvas, n, t, dessiner(ctx, x, y, angle, phaseIndex?, k?) }   atlas de n phases (rapide pour des colonies entières)
   INSECTES.planches.charger(id, url, json) · .objet(ctx, id, indice, x, y, hauteur, angle) · .liste(id) : objets détourés (images générées de la Fourmilière) */
(function (g) {
  'use strict';
  const TAU = Math.PI * 2;
  const lum = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v))); return 'rgb(' + f((n >> 16) * k) + ',' + f(((n >> 8) & 255) * k) + ',' + f((n & 255) * k) + ')'; };
  // couleurs : [tête, thorax, gastre, pattes, lustre 0..1]
  const ESPECES = {
    noire:      { nom: 'Fourmi noire des jardins', latin: 'Lasius niger', col: ['#1a1511', '#17120e', '#15110d', '#241c15', 0.85], mm: 4 },
    jaune:      { nom: 'Fourmi jaune des prés', latin: 'Lasius flavus', col: ['#c9a24a', '#c39a3f', '#bd9238', '#d6b56a', 0.55], mm: 3 },
    rouge:      { nom: 'Fourmi rouge', latin: 'Myrmica rubra', col: ['#a8481e', '#a14319', '#8f3a14', '#b9602f', 0.7], mm: 5 },
    rousse:     { nom: 'Fourmi rousse des bois', latin: 'Formica rufa', col: ['#2a1d14', '#b0431f', '#2a1c14', '#7a3318', 0.75], mm: 8 },
    coupeuse:   { nom: 'Fourmi coupeuse de feuilles', latin: 'Atta cephalotes', col: ['#6b2d17', '#6a2c16', '#5e2712', '#7d3a20', 0.6], mm: 8, epines: true },
    legionnaire:{ nom: 'Fourmi légionnaire', latin: 'Eciton burchellii', col: ['#8a2b17', '#7c2514', '#6e2010', '#9a3a22', 0.55], mm: 9 }
  };
  const ARAIGNEES = {
    epeire:  { nom: 'Épeire diadème', latin: 'Araneus diadematus', col: ['#6a4a2a', '#7c5a34', '#8a6a3c', 0.5], motif: 'croix' },
    argiope: { nom: 'Argiope frelon', latin: 'Argiope bruennichi', col: ['#2a2420', '#d8c04a', '#2a2420', 0.6], motif: 'bandes' },
    theridion:{ nom: 'Théridion', latin: 'Steatoda sp.', col: ['#2a1a18', '#3a2220', '#2a1a18', 0.8], motif: 'sablier' },
    agelene: { nom: 'Agélène', latin: 'Agelena labyrinthica', col: ['#7a5a38', '#8c6a40', '#6a4a2a', 0.3], motif: 'chevrons' },
    zygielle:{ nom: 'Zygielle', latin: 'Zygiella x-notata', col: ['#5a4a3a', '#8a7a5a', '#6a5a46', 0.3], motif: 'feuille' }
  };
  const cles = (o) => Object.assign({}, o);

  // ───────────── la fourmi, vue de dessus ─────────────
  function dessus(c, L, col, o) {
    const [ct, cth, cg, cp, lustre] = col, ph = o.phase || 0;
    c.lineCap = 'round'; c.lineJoin = 'round';
    const pat = [[0.15, 1], [0.07, -1], [-0.01, 1]];
    for (let s = -1; s <= 1; s += 2) pat.forEach(([x], i) => {
      // trépieds alternés : les pattes 1 et 3 d'un côté bougent avec la 2 du côté opposé
      const pas = Math.sin(ph + (((i + (s > 0 ? 1 : 0)) % 2) ? Math.PI : 0)) * L * 0.06;
      const ax = x * L, ay = s * L * 0.045, kx = ax + (i === 0 ? 0.08 : i === 1 ? 0 : -0.1) * L + pas * 0.5, ky = s * L * (0.2 + i * 0.02), fx = kx + (i === 0 ? 0.1 : i === 1 ? 0 : -0.14) * L + pas, fy = s * L * (0.33 + i * 0.03);
      c.strokeStyle = lum(cp, 0.8); c.lineWidth = Math.max(1, L * 0.028); c.beginPath(); c.moveTo(ax, ay); c.lineTo(kx, ky); c.stroke();
      c.lineWidth = Math.max(0.8, L * 0.02); c.beginPath(); c.moveTo(kx, ky); c.lineTo(fx, fy); c.lineTo(fx + (i === 0 ? 0.02 : -0.01) * L, fy + s * L * 0.04); c.stroke();
    });
    c.strokeStyle = lum(cp, 0.75); c.lineWidth = Math.max(0.8, L * 0.022);
    for (let s = -1; s <= 1; s += 2) { c.beginPath(); c.moveTo(L * 0.33, s * L * 0.03); c.lineTo(L * 0.46, s * L * 0.11); c.lineTo(L * 0.56, s * L * 0.06 + s * L * 0.1 * Math.sin(ph * 0.5)); c.stroke(); }
    const piece = (x, y, rx, ry, base, k) => {
      const gr = c.createRadialGradient(x - rx * 0.35, y - ry * 0.5, 0, x, y, Math.max(rx, ry) * 1.1); gr.addColorStop(0, lum(base, 1 + lustre * 1.6 * k)); gr.addColorStop(0.35, lum(base, 1 + lustre * 0.35 * k)); gr.addColorStop(1, lum(base, 0.55));
      c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
    };
    piece(-L * 0.3, 0, L * 0.23, L * 0.145, cg, 1);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = Math.max(0.6, L * 0.008); for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(-L * (0.12 + i * 0.07), 0, L * 0.01, L * 0.13 * (1 - i * 0.08), 0, -1.45, 1.45); c.stroke(); }
    piece(-L * 0.075, 0, L * 0.04, L * 0.042, cth, 0.6);
    piece(L * 0.06, 0, L * 0.165, L * 0.075, cth, 1);
    if (o.epines) { c.fillStyle = lum(cth, 0.7); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-L * 0.02, s * L * 0.05); c.lineTo(-L * 0.07, s * L * 0.11); c.lineTo(0, s * L * 0.07); c.fill(); } }
    piece(L * 0.285, 0, L * 0.095, L * 0.085, ct, 1);
    c.fillStyle = lum(ct, 0.6); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(L * 0.355, s * L * 0.02); c.lineTo(L * 0.42, s * L * 0.055); c.lineTo(L * 0.38, s * L * 0.005); c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(8,6,4,.9)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(L * 0.3, s * L * 0.068, L * 0.018, L * 0.024, 0, 0, TAU); c.fill(); }
    if (o.jabot) { c.fillStyle = o.jabot; c.globalAlpha = 0.75; c.beginPath(); c.ellipse(-L * 0.27, 0, L * 0.13, L * 0.08, 0, 0, TAU); c.fill(); c.globalAlpha = 1; }
  }
  // ───────────── la fourmi, de profil (tête à droite) ─────────────
  function profil(c, L, col, o) {
    const [ct, cth, cg, cp, lustre] = col, ph = o.phase || 0;
    c.lineCap = 'round'; c.lineJoin = 'round';
    const pied = L * 0.17; // le sol est à y = pied
    const patte = (ax, i, loin) => {
      const pas = Math.sin(ph + (i % 2 ? Math.PI : 0) + (loin ? Math.PI : 0)), lev = Math.max(0, Math.cos(ph + (i % 2 ? Math.PI : 0) + (loin ? Math.PI : 0)));
      const fx = ax + (i === 0 ? 0.12 : i === 1 ? 0.02 : -0.13) * L + pas * L * 0.05, fy = pied - lev * L * 0.05, kx = ax + (i === 0 ? 0.08 : i === 1 ? 0.0 : -0.1) * L + pas * L * 0.02, ky = -L * 0.02 - lev * L * 0.02;
      c.strokeStyle = lum(cp, loin ? 0.55 : 0.85); c.lineWidth = Math.max(1, L * (loin ? 0.02 : 0.026)); c.beginPath(); c.moveTo(ax, L * 0.02); c.lineTo(kx, ky); c.lineTo(fx, fy); c.lineTo(fx + L * 0.025, fy); c.stroke();
    };
    [0, 1, 2].forEach((i) => patte(L * [0.1, 0.05, -0.0][i], i, true));
    const piece = (x, y, rx, ry, base, k) => { const gr = c.createRadialGradient(x - rx * 0.3, y - ry * 0.6, 0, x, y, Math.max(rx, ry) * 1.15); gr.addColorStop(0, lum(base, 1 + lustre * 1.7 * k)); gr.addColorStop(0.4, lum(base, 1 + lustre * 0.3 * k)); gr.addColorStop(1, lum(base, 0.5)); c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
    c.save(); c.translate(0, -L * 0.04); // le corps est posé un peu au-dessus des pattes
    piece(-L * 0.3, L * 0.0, L * 0.24, L * 0.15, cg, 1);
    piece(-L * 0.08, -L * 0.03, L * 0.035, L * 0.06, cth, 0.6);       // pétiole : un nœud dressé
    piece(L * 0.07, -L * 0.01, L * 0.17, L * 0.085, cth, 1);
    piece(L * 0.285, L * 0.01, L * 0.095, L * 0.08, ct, 1);
    c.strokeStyle = lum(cp, 0.8); c.lineWidth = Math.max(0.8, L * 0.022); c.beginPath(); c.moveTo(L * 0.36, -L * 0.01); c.lineTo(L * 0.44, -L * 0.1); c.lineTo(L * 0.54, -L * 0.07 + Math.sin(ph * 0.5) * L * 0.02); c.stroke();
    c.fillStyle = lum(ct, 0.55); c.beginPath(); c.moveTo(L * 0.36, L * 0.02); c.lineTo(L * 0.42, L * 0.06); c.lineTo(L * 0.37, L * 0.0); c.fill();
    c.fillStyle = 'rgba(8,6,4,.9)'; c.beginPath(); c.arc(L * 0.3, -L * 0.005, L * 0.02, 0, TAU); c.fill();
    c.restore();
    [0, 1, 2].forEach((i) => patte(L * [0.1, 0.05, -0.0][i], i, false));
  }
  function fourmi(c, x, y, L, o) {
    o = o || {}; const E = ESPECES[o.espece || 'noire'] || ESPECES.noire, col = o.couleurs || E.col.slice(); if (o.lustre != null) col[4] = o.lustre; const op = Object.assign({ epines: E.epines }, o);
    c.save(); c.translate(x, y); c.rotate(o.angle || 0);
    if (o.ombre !== false) { const om = c.createRadialGradient(0, L * 0.05, 0, 0, L * 0.05, L * 0.62); om.addColorStop(0, 'rgba(0,0,0,.35)'); om.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(L * 0.03, L * 0.06); c.scale(1.3, o.vue === 'profil' ? 0.25 : 0.62); c.fillStyle = om; c.beginPath(); c.arc(0, 0, L * 0.62, 0, TAU); c.fill(); c.restore(); }
    if (o.vue === 'profil') profil(c, L, col, op); else dessus(c, L, col, op);
    c.restore();
  }
  // ───────────── l'araignée, vue de dessus ─────────────
  const SOCLES = [[0.2, 0.05, -0.52, 1.0], [0.12, 0.07, -1.1, 0.9], [0.04, 0.07, -1.8, 0.82], [-0.04, 0.06, -2.45, 0.95]]; // x, y(demi-largeur), angle de repos, longueur relative
  function araignee(c, x, y, L, o) {
    o = o || {}; const E = ARAIGNEES[o.espece || 'epeire'] || ARAIGNEES.epeire, [cc, ca, cp, lustre] = o.couleurs || E.col, ph = o.phase || 0; const motif = o.motif || E.motif;
    c.save(); c.translate(x, y); c.rotate(o.angle || 0); c.lineCap = 'round'; c.lineJoin = 'round';
    if (o.ombre !== false) { c.save(); c.translate(L * 0.04, L * 0.08); c.scale(1.5, 1.1); const om = c.createRadialGradient(0, 0, 0, 0, 0, L * 0.7); om.addColorStop(0, 'rgba(0,0,0,.3)'); om.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = om; c.beginPath(); c.arc(0, 0, L * 0.7, 0, TAU); c.fill(); c.restore(); }
    // huit pattes : deux articles, genou plié vers l'extérieur ; deux tétrapodes (0,3,4,7 / 1,2,5,6) alternent
    for (let s = -1; s <= 1; s += 2) SOCLES.forEach(([px, py, ang, kL], i) => {
      const groupe = ((i + (s > 0 ? 1 : 0)) % 2) ? Math.PI : 0, cyc = ph + groupe, bal = Math.sin(cyc), lev = Math.max(0, Math.cos(cyc));
      const a = s > 0 ? -ang : ang + 0, R = L * 0.62 * kL, ax = px * L, ay = s * py * L;     // a : direction de repos (0 = vers l'avant)
      const fa = a + bal * 0.17 * s * (i < 2 ? -1 : 1);                                       // la patte balance d'avant en arrière
      const fx = ax + Math.cos(fa) * R, fy = ay + Math.sin(fa) * R;
      const mx = (ax + fx) / 2, my = (ay + fy) / 2, nx = -Math.sin(fa) * s, ny = Math.cos(fa) * s;   // normale tournée vers l'extérieur du corps
      const out = (Math.abs(ny) > 1e-3 ? Math.sign(ny * s) : 1) * 0 + 1, plie = R * (0.3 + lev * 0.12);
      const kx = mx + Math.sign(ny || s) * 0 + (ny >= 0 ? 1 : -1) * 0 + nx * plie * 0 + Math.cos(fa - s * 1.57) * plie, ky = my + Math.sin(fa - s * 1.57) * plie + (ay >= 0 ? 0 : 0) * out;
      const epais = Math.max(1, L * 0.034 * (1 - i * 0.07));
      c.strokeStyle = lum(cp, 0.55); c.lineWidth = epais; c.beginPath(); c.moveTo(ax, ay); c.lineTo(kx, ky); c.stroke();
      c.strokeStyle = lum(cp, 0.78); c.lineWidth = epais * 0.78; c.beginPath(); c.moveTo(kx, ky); c.lineTo(fx, fy); c.stroke();
      c.fillStyle = lum(cp, 0.4); c.beginPath(); c.arc(kx, ky, epais * 0.62, 0, TAU); c.fill();
    });
    const piece = (x0, y0, rx, ry, base, k) => { const gr = c.createRadialGradient(x0 - rx * 0.3, y0 - ry * 0.5, 0, x0, y0, Math.max(rx, ry) * 1.1); gr.addColorStop(0, lum(base, 1 + lustre * 1.5 * k)); gr.addColorStop(0.4, lum(base, 1 + lustre * 0.3 * k)); gr.addColorStop(1, lum(base, 0.5)); c.fillStyle = gr; c.beginPath(); c.ellipse(x0, y0, rx, ry, 0, 0, TAU); c.fill(); };
    // abdomen (derrière), motif ; pédicelle ; céphalothorax ; yeux, chélicères, pédipalpes
    piece(-L * 0.28, 0, L * 0.34, L * 0.27, ca, 1);
    c.save(); c.beginPath(); c.ellipse(-L * 0.28, 0, L * 0.34, L * 0.27, 0, 0, TAU); c.clip();
    c.fillStyle = 'rgba(244,236,214,.55)';
    if (motif === 'croix') { for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(-L * (0.12 + i * 0.07), 0, L * 0.018, 0, TAU); c.fill(); } for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(-L * (0.26 + i * 0.07), s * L * 0.1, L * 0.016, 0, TAU); c.fill(); } }
    else if (motif === 'bandes') { c.fillStyle = 'rgba(20,16,12,.8)'; for (let i = 0; i < 5; i++) { c.fillRect(-L * (0.5 - i * 0.1) - L * 0.02, -L * 0.3, L * 0.05, L * 0.6); } }
    else if (motif === 'sablier') { c.fillStyle = 'rgba(170,40,30,.8)'; c.beginPath(); c.ellipse(-L * 0.36, 0, L * 0.05, L * 0.08, 0, 0, TAU); c.fill(); }
    else if (motif === 'chevrons') { c.strokeStyle = 'rgba(30,20,10,.55)'; c.lineWidth = L * 0.02; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-L * (0.12 + i * 0.09), -L * 0.1); c.lineTo(-L * (0.19 + i * 0.09), 0); c.lineTo(-L * (0.12 + i * 0.09), L * 0.1); c.stroke(); } }
    else { c.fillStyle = 'rgba(30,24,16,.35)'; c.beginPath(); c.ellipse(-L * 0.28, 0, L * 0.16, L * 0.2, 0, 0, TAU); c.fill(); }
    c.restore();
    piece(-L * 0.01, 0, L * 0.05, L * 0.05, cc, 0.5); piece(L * 0.12, 0, L * 0.2, L * 0.16, cc, 1);
    c.fillStyle = 'rgba(8,6,4,.92)'; for (const [ex, ey, er] of [[0.25, -0.05, 0.022], [0.25, 0.05, 0.022], [0.285, -0.025, 0.016], [0.285, 0.025, 0.016]]) { c.beginPath(); c.arc(L * ex, L * ey, L * er, 0, TAU); c.fill(); }
    c.strokeStyle = lum(cc, 0.6); c.lineWidth = Math.max(1, L * 0.035); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(L * 0.3, s * L * 0.04); c.lineTo(L * 0.4, s * L * 0.07); c.lineTo(L * 0.44, s * L * 0.045); c.stroke(); }
    c.restore();
  }
  const phase = (ph, v, L, dt) => ph + (v * dt) / Math.max(1, L * 0.1);
  // ───────────── atlas de phases (colonies entières) ─────────────
  function cuire(type, L, o, n) {
    n = n || 8; o = o || {}; const T = Math.ceil(L * 1.6), cv = document.createElement('canvas'); cv.width = T * n; cv.height = T; const c = cv.getContext('2d');
    for (let i = 0; i < n; i++) { const opt = Object.assign({}, o, { phase: (i / n) * TAU, angle: 0, ombre: o.ombre !== false }); (type === 'araignee' ? araignee : fourmi)(c, i * T + T / 2, T / 2, L, opt); }
    return { canvas: cv, n, t: T, dessiner(ctx, x, y, angle, k, echelle) { const idx = Math.floor(((k || 0) % 1 + 1) % 1 * n) % n, s = echelle || 1; ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0); ctx.drawImage(cv, idx * T, 0, T, T, -T * s / 2, -T * s / 2, T * s, T * s); ctx.restore(); } };
  }
  // ───────────── objets détourés des planches ─────────────
  const PL = {};
  const planches = {
    /* json : { fichier?, grille: [c, l], objets: [noms], rects?: [[sx, sy, sw, sh], …] } ; sans rects, la planche est découpée en grille égale. */
    charger(id, url, json, cb) { const im = new Image(); im.decoding = 'async'; const e = PL[id] = { im, ok: false, json: json || {} }; im.onload = () => { e.ok = true; cb && cb(e); }; im.onerror = () => { e.ok = false; }; im.src = url; return e; },
    liste: (id) => (PL[id] && PL[id].json.objets) || [],
    objet(c, id, i, x, y, h, angle) {
      const e = PL[id]; if (!e || !e.ok) return false; const j = e.json, gr = j.grille || [1, 1], W = e.im.naturalWidth, H = e.im.naturalHeight;
      let r = j.rects && j.rects[i] ? j.rects[i] : null; if (r && r.every((v) => v <= 1.0001)) r = [r[0] * W, r[1] * H, (r[2] - r[0]) * W, (r[3] - r[1]) * H];
      r = r || [(i % gr[0]) * (W / gr[0]), Math.floor(i / gr[0]) * (H / gr[1]), W / gr[0], H / gr[1]]; const k = h / Math.max(r[2], r[3]);
      c.save(); c.translate(x, y); c.rotate(angle || 0); c.drawImage(e.im, r[0], r[1], r[2], r[3], -r[2] * k / 2, -r[3] * k / 2, r[2] * k, r[3] * k); c.restore(); return true;
    }
  };
  g.INSECTES = { fourmi, araignee, phase, cuire, planches, ESPECES, ARAIGNEES, TAU };
})(typeof window !== 'undefined' ? window : globalThis);

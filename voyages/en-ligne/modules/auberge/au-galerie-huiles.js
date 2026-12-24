/* L'Auberge · les huiles : tableaux dont le décor est peint une fois (AU.huile) et gardé en mémoire.
   Les surfaces comparées, les bords inducteurs et tout ce qui bouge sont dessinés par-dessus, exacts. Même contrat que au-galerie-tableaux.js. */
(function (AU) {
  'use strict';
  const P = AU.peintre, Hu = AU.huile, { def, rgb, gris, disque, trait, poly, ombre, ton, degrade, halo, laiton, clamp, NEUTRE } = P, { champ, fbm, bruit, gamme, hexa, mix, pas, toile, piece, peindre } = Hu;
  const TAU = Math.PI * 2, OBJ = ['obj-dej', 'obj-bib', 'obj-hor', 'obj-nat'];
  const tx = (c, n, x, y, l, h, t, secours) => P.fond(c, n, x, y, l, h, t, secours);
  const sous = (c, mode, f) => { c.save(); c.globalCompositeOperation = mode; f(); c.restore(); };
  const voile = (c, L, H, couleur, mode) => sous(c, mode || 'multiply', () => ton(c, 0, 0, L, H, couleur));
  const lueur = (c, x, y, r, rvb, a) => sous(c, 'screen', () => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rvb + ',' + a + ')'); g.addColorStop(0.35, 'rgba(' + rvb + ',' + a * 0.42 + ')'); g.addColorStop(1, 'rgba(' + rvb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); });
  const coins = (c, L, H, a) => { const g = c.createRadialGradient(L / 2, H * 0.46, Math.min(L, H) * 0.42, L / 2, H * 0.5, Math.hypot(L, H) * 0.6); g.addColorStop(0, 'rgba(12,5,0,0)'); g.addColorStop(1, 'rgba(12,5,0,' + (a == null ? 0.5 : a) + ')'); ton(c, 0, 0, L, H, g); };
  const poser = (c, cle, L, H, scene, o) => c.drawImage(peindre(cle, L, H, scene, Object.assign({ images: OBJ }, o)), 0, 0);

  /* ───── le ciel : dégradé, nuages éclairés de côté ───── */
  function ciel(c, L, h, o) {
    const G = gamme(o.gamme), s2 = [0, 0, 0], asp = L / h, n = o.nuages, cl = n && hexa(n.clair), om = n && hexa(n.ombre), so = o.soleil || [0.5, 0.8], g0 = o.graine || 0, f = (n && n.f) || 3;
    champ(c, 0, 0, L, h, (u, v, s) => {
      G(v, s);
      const dx = (u - so[0]) * asp, dy = v - so[1], ds = Math.sqrt(dx * dx + dy * dy);
      if (o.lueur) { const k = Math.exp(-ds * ds / (o.lueur[1] * o.lueur[1])) * o.lueur[2], q = o.lueur[3]; s[0] = mix(s[0], q[0], k); s[1] = mix(s[1], q[1], k); s[2] = mix(s[2], q[2], k); }
      if (!n) return;
      const z = 1 / (1.16 - v), X = (u - 0.5) * asp * f * z * (n.etire || 0.62) + g0, Y = z * f * 1.15 + g0 * 0.7;
      const w = fbm(X * 0.7 + 5, Y * 0.7, 3) - 0.5, b = 1 - Math.abs(2 * fbm(X + w * 1.3, Y + w, 5) - 1), m = 0.62 * fbm(X * 0.55 + w, Y * 0.8 + w, 4) + 0.38 * b;
      const d = pas(n.seuil, n.seuil + (n.doux || 0.16), m); if (d <= 0) return;
      const lx = -dx / (ds + 0.05), ly = -dy / (ds + 0.05), e = 0.16, m2 = 0.62 * fbm((X + lx * e) * 0.55 + w, (Y + ly * e) * 0.8 + w, 4) + 0.38 * (1 - Math.abs(2 * fbm(X + lx * e + w * 1.3, Y + ly * e + w, 5) - 1));
      const k = clamp(0.42 + (m - m2) * 5.5 - (m - n.seuil) * 1.1, 0, 1), pr = Math.exp(-ds * 1.5);
      s2[0] = mix(om[0], cl[0], k); s2[1] = mix(om[1], cl[1], k); s2[2] = mix(om[2], cl[2], k);
      const q = d * (n.force || 0.9) * pas(1.02, 0.86, v) * (0.75 + 0.25 * pr); s[0] = mix(s[0], s2[0], q); s[1] = mix(s[1], s2[1], q); s[2] = mix(s[2], s2[2], q);
    }, 460);
  }
  /* ───── une ligne de collines : fn(u) → hauteur en px ; bas embrumé ───── */
  function colline(c, L, H, y, fn, haut, bas, dy) {
    c.beginPath(); c.moveTo(-2, H + 2); for (let i = 0; i <= 90; i++) c.lineTo(i / 90 * L, y - fn(i / 90)); c.lineTo(L + 2, H + 2); c.closePath(); c.fillStyle = degrade(c, 0, y - (dy || H * 0.08), 0, y + (dy || H * 0.08) * 0.6, [[0, haut], [1, bas]]); c.fill();
  }
  /* bois en houppes sur une crête */
  function bois(c, L, y, fn, n, t, coul, graine, u0, u1) {
    for (let i = 0; i < n; i++) { const u = mix(u0 || 0, u1 || 1, (i + bruit(i * 7.3 + graine, 1) * 1.4) / n), r = t * (0.6 + 0.8 * bruit(i * 3.1, graine)); c.fillStyle = coul[(bruit(i * 5.7, graine + 9) * coul.length) | 0]; const X = u * L, Y = y - fn(u); for (let j = 0; j < 4; j++) { c.beginPath(); c.ellipse(X + (bruit(i + j * 9, 3) - 0.5) * r, Y - r * (0.2 + j * 0.28), r * (0.62 - j * 0.11), r * 0.42, 0, 0, TAU); c.fill(); } }
  }

  /* ───── toits de tuiles (ou de neige) : quadrilatère [hg, hd, bd, bg] ───── */
  function toit(c, q, rangs, teintes, o) {
    o = o || {}; const A = (t, s) => [mix(mix(q[0][0], q[1][0], s), mix(q[3][0], q[2][0], s), t), mix(mix(q[0][1], q[1][1], s), mix(q[3][1], q[2][1], s), t)];
    c.save(); poly(c, q, teintes[0]); c.clip();
    const lg = Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1]), ht = Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) / rangs, n = Math.max(3, Math.round(lg / (ht * 0.92)));
    for (let r = 0; r <= rangs; r++) for (let i = -1; i <= n; i++) {
      const s0 = (i + (r & 1) * 0.5) / n, s1 = s0 + 1 / n, a = A(r / rangs, s0), b = A(r / rangs, s1), d = A((r + 1.25) / rangs, s1), e = A((r + 1.25) / rangs, s0), z = bruit(i * 3.7 + r * 11.1, r * 5.3 + (o.graine || 0));
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(mix(b[0], d[0], 0.62), mix(b[1], d[1], 0.62)); c.quadraticCurveTo((d[0] + e[0]) / 2 + (d[0] - b[0]) * 0.1, (d[1] + e[1]) / 2 + (d[1] - b[1]) * 0.12, mix(a[0], e[0], 0.62), mix(a[1], e[1], 0.62)); c.closePath();
      c.fillStyle = teintes[(z * teintes.length) | 0]; c.fill(); c.strokeStyle = 'rgba(10,4,6,.42)'; c.lineWidth = Math.max(0.8, ht * 0.09); c.stroke();
      c.beginPath(); c.moveTo(mix(a[0], b[0], 0.15), mix(a[1], e[1], 0.34)); c.lineTo(mix(a[0], b[0], 0.85), mix(b[1], d[1], 0.34)); c.strokeStyle = 'rgba(255,215,170,' + (o.eclat == null ? 0.2 : o.eclat) * (0.4 + z) + ')'; c.lineWidth = ht * 0.16; c.stroke();
    }
    c.restore();
  }
  /* fenêtre éclairée de l'intérieur */
  function fenetre(c, x, y, l, h, o) {
    o = o || {}; const e = Math.max(1, l * 0.09);
    ton(c, x - e * 1.5, y - e * 1.5, l + 3 * e, h + 3 * e, o.cadre || '#5b4a3c'); ton(c, x - e * 2.2, y + h + e, l + 4.4 * e, e * 1.3, o.appui || '#a89478');
    ton(c, x, y, l, h, o.eteinte ? degrade(c, x, y, x + l, y + h, [[0, '#46506e'], [0.5, '#1d2338'], [1, '#2a3048']]) : degrade(c, 0, y, 0, y + h, [[0, '#ffd98a'], [0.55, '#ffbe5a'], [1, '#d9812c']]));
    if (!o.eteinte) { poly(c, [[x, y], [x + l * 0.34, y], [x + l * 0.1, y + h * 0.6], [x, y + h]], 'rgba(150,60,30,.5)'); poly(c, [[x + l, y], [x + l * 0.66, y], [x + l * 0.9, y + h * 0.6], [x + l, y + h]], 'rgba(150,60,30,.5)'); }
    ton(c, x + l / 2 - e * 0.4, y, e * 0.8, h, o.cadre || '#4b3526'); ton(c, x, y + h * 0.42, l, e * 0.7, o.cadre || '#4b3526');
    if (!o.eteinte) lueur(c, x + l / 2, y + h / 2, l * (o.halo || 2.4), '255,170,70', o.force || 0.4);
  }
  /* une maison, face au regard : (x, y) coin bas gauche */
  function maison(c, x, y, l, h, o) {
    const ht = h * (o.toit || 0.62), d = l * 0.06, f = o.fuite == null ? 0.12 : o.fuite;
    c.fillStyle = degrade(c, x, 0, x + l, 0, o.murs || [[0, '#a48f86'], [1, '#5c4c5c']]); c.fillRect(x, y - h, l, h);
    sous(c, 'multiply', () => { c.globalAlpha = 0.6; tx(c, 'au-tx-platre', x, y - h, l, h, h * 1.6, '#cfc4b4'); });
    if (o.colombage) { const m = o.colombage, w = l * 0.022, T = (a, b, e, g) => trait(c, x + a * l, y - h * b, x + e * l, y - h * g, m, w); T(0, 0.97, 1, 0.97); T(0, 0.5, 1, 0.5); for (let i = 0; i <= 4; i++) T(i / 4, 0, i / 4, 1); T(0.02, 0.5, 0.23, 0.95); T(0.98, 0.5, 0.77, 0.95); }
    for (const [u, v, w, k, e] of o.fenetres || []) fenetre(c, x + u * l, y - v * h, w * l, k * h, Object.assign({ eteinte: e }, o.vitres));
    ton(c, x, y - h, l, h * 0.14, degrade(c, 0, y - h, 0, y - h * 0.86, [[0, 'rgba(10,4,14,.6)'], [1, 'rgba(10,4,14,0)']]));
    for (const [u, k] of o.cheminees || []) { const cx = x + u * l, w = l * 0.075, y1 = y - h - ht * k; ton(c, cx, y1, w, ht * 0.8, degrade(c, cx, 0, cx + w, 0, [[0, o.brique || '#8a5142'], [1, '#3b2228']])); ton(c, cx - w * 0.14, y1, w * 1.28, w * 0.22, o.neige || '#b49a86'); }
    toit(c, [[x + l * f, y - h - ht], [x + l * (1 - f), y - h - ht], [x + l + d, y - h + ht * 0.05], [x - d, y - h + ht * 0.05]], o.rangs || 7, o.tuiles || ['#5a2b28', '#6d3530', '#4a2428', '#7a4034'], { graine: x, eclat: o.eclat });
    if (o.neige) { const Q = [[x + l * f, y - h - ht], [x + l * (1 - f), y - h - ht], [x + l + d, y - h - ht * 0.02], [x - d, y - h - ht * 0.02]]; c.save(); c.beginPath(); c.moveTo(Q[0][0], Q[0][1] - l * 0.012); c.lineTo(Q[1][0], Q[1][1] - l * 0.012); c.lineTo(Q[2][0], Q[2][1]); for (let i = 12; i >= 0; i--) { const u = i / 12; c.quadraticCurveTo(mix(Q[3][0], Q[2][0], u + 0.04), Q[2][1] + ht * (0.03 + 0.12 * bruit(i * 1.9 + x, 4)), mix(Q[3][0], Q[2][0], u), Q[2][1] + ht * 0.03 * bruit(i * 2.7, x)); } c.closePath(); c.fillStyle = degrade(c, Q[3][0], Q[0][1], Q[2][0], Q[2][1], [[0, o.neige], [0.5, o.neige2 || '#9aa6cc'], [1, o.neige3 || '#6b76a6']]); c.fill(); c.restore(); }
  }
  function fumee(c, x, y, r, n, rvb, vent, a) { for (let i = 0; i < n; i++) { const t = i / n; halo(c, x + vent * t * t * r * 10 + (bruit(i * 0.7, x) - 0.5) * r * 2 * t, y - t * r * 11, r * (0.5 + 2.4 * t), rvb, a * (1 - t)); } }
  /* un fruit rond, à la lampe */
  function fruit(c, x, y, r, coul, o) {
    o = o || {}; const a = hexa(coul), lx = -0.55, ly = -0.62, lz = 0.56;
    c.save(); c.translate(x + r * 0.25, y + r * 0.86); c.scale(1, 0.3); halo(c, 0, 0, r * 1.25, '10,4,0', 0.6); c.restore();
    champ(c, x - r, y - r, 2 * r, 2 * r, (u, v, s) => {
      const X = u * 2 - 1, Y = v * 2 - 1, d = X * X + Y * Y; if (d > 1) { s[3] = 0; return; }
      const Z = Math.sqrt(1 - d), g = o.grain == null ? 0.16 : o.grain, bx = (bruit(X * 26 + 9 + x, Y * 26 + y) - 0.5) * g, by = (bruit(X * 26 + 50 + x, Y * 26 + y) - 0.5) * g;
      const nl = clamp((X + bx) * lx + (Y + by) * ly + Z * lz, 0, 1), rz = 2 * nl * Z - lz, sp = Math.pow(clamp(rz, 0, 1), 22) * 0.55, rb = Math.pow(1 - Z, 2.5) * clamp(X * 0.6 + Y * 0.5, 0, 1) * 0.5, k = 0.16 + 0.95 * nl, creux = 1 - 0.7 * Math.exp(-((X - 0.08) * (X - 0.08) + (Y + 0.62) * (Y + 0.62)) * 60);
      for (let i = 0; i < 3; i++) s[i] = (a[i] * k * (i === 2 ? 0.75 + 0.3 * nl : 1) + 255 * sp * (i === 2 ? 0.75 : 1) + [120, 60, 24][i] * rb) * creux;
      s[3] = pas(1, 0.955, d);
    }, 200);
  }
  function feuille(c, x, y, l, a, coul) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.4, -l * 0.36, l, 0); c.quadraticCurveTo(l * 0.45, l * 0.3, 0, 0); c.fillStyle = degrade(c, 0, -l * 0.3, 0, l * 0.3, [[0, coul || '#7fa04a'], [0.5, '#3f6b30'], [1, '#1f3d20']]); c.fill(); trait(c, 0, 0, l * 0.94, 0, 'rgba(200,220,140,.5)', Math.max(0.8, l * 0.03)); c.restore(); }

  /* révéler : un carton neutre glisse sur la peinture, il ne laisse voir que ce qu'on compare */
  function carton(c, L, H, k, bx, by) {
    const x = Math.round(L * bx), y = Math.round(H * by), u = Math.min(L, H); c.save(); c.globalAlpha = k; c.shadowColor = 'rgba(8,3,0,.75)'; c.shadowBlur = u * 0.04; c.shadowOffsetX = u * 0.008; c.shadowOffsetY = u * 0.018; ton(c, x, y, L - 2 * x, H - 2 * y, rgb(NEUTRE)); c.restore();
  }

  AU.pinceau = { OBJ, carton: (...a) => carton(...a), drap: (...a) => drap(...a), flamme: (...a) => flamme(...a), ciel, colline, bois, toit, fenetre, maison, fumee, fruit, feuille, lueur, coins, poser, voile, sous, tx };

  /* ══════════ gris : Kanizsa, « les trois lunes » ══════════ */
  const NUIT = '#1d2a52';
  function lunes(L, H) {
    const u = Math.min(L, H), P0 = L < H, R = u * (P0 ? 0.34 : 0.29), cx = L / 2, cy = P0 ? H * 0.4 + R * 0.14 : H * 0.445;
    return { u, r: u * (P0 ? 0.158 : 0.135), R, cx, cy, p: [0, 1, 2].map((i) => { const a = -Math.PI / 2 + i * TAU / 3; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R, a + Math.PI]; }) };
  }
  function lacDeNuit(c, L, H) {
    const T = lunes(L, H), u = T.u, ye = H * 0.835, P0 = L < H;
    ton(c, 0, 0, L, H, NUIT);
    /* haut du ciel et horizon : les seules parties qui varient */
    champ(c, 0, 0, L, ye, (a, b, s) => {
      const X = (a * L - T.cx) / u, Y = (b * ye - T.cy) / u, d = Math.hypot(X, Y), n = fbm(X * 1.5 + 7, Y * 3.6 + 2, 5), k = pas(0.5, 0.72, d) * pas(0.4, 0.68, n) * 0.62, l = clamp(0.5 + (n - fbm(X * 1.5 + 7 - X * 0.12, Y * 3.6 + 2 - Y * 0.3, 5)) * 5, 0, 1);
      s[0] = mix(36, 150, l); s[1] = mix(48, 156, l); s[2] = mix(88, 184, l); s[3] = k;
    }, 420);
    for (let i = 0; i < 150; i++) { const x = bruit(i * 3.7, 1.5) * 1.3 - 0.15, y = bruit(i * 5.3, 8.5) * 0.75 - 0.05, d = Math.hypot(x * L - T.cx, y * H - T.cy) / u; if (d > 0.53) disque(c, x * L, y * H, u * (0.0022 + 0.003 * bruit(i, 30)), 'rgba(255,240,205,.95)'); }
    const y0 = H * (P0 ? 0.7 : 0.745);
    ton(c, 0, y0, L, ye - y0, degrade(c, 0, y0, 0, ye, [[0, 'rgba(120,140,190,0)'], [0.6, 'rgba(112,130,180,.6)'], [1, 'rgba(236,190,140,.85)']]));
    const m1 = (x) => H * (0.012 + 0.088 * (0.72 * (1 - Math.abs(2 * bruit(x * 4.6 + 3.2, 1.7) - 1)) + 0.28 * (1 - Math.abs(2 * bruit(x * 13 + 1, 5.7) - 1)) + 0.08 * bruit(x * 40, 2))), m2 = (x) => H * (0.012 + 0.062 * fbm(x * 5 + 20, 4, 4)), m3 = (x) => H * (0.004 + 0.022 * fbm(x * 7 + 40, 8, 4) + 0.03 * pas(0.35, 0, x) + 0.022 * pas(0.75, 1, x));
    colline(c, L, H, ye, m1, '#5c6d9e', '#8b93b4', H * 0.1);
    champ(c, 0, ye - H * 0.14, L, H * 0.14, (a, b, s) => {      // flancs et neiges, éclairés par la droite
      const y = (1 - b) * H * 0.14, h0 = m1(a); if (y > h0 - 1) { s[3] = 0; return; }
      const X = a * L / u, e = 0.012, r = (x, z) => 1 - Math.abs(2 * fbm(x * 7 + 4, z * 1.6 + 9, 5) - 1), p = (r(X + e, y / u * 6) - r(X - e, y / u * 6)) / e * 0.075, q = clamp(0.5 - p, 0, 1), n = pas(0.3, 0.95, y / h0 + 0.5 * (r(X, y / u * 9) - 0.5)) * pas(0.2, 0.75, q);
      s[0] = mix(mix(48, 104, q), 128 + 66 * q, n); s[1] = mix(mix(60, 118, q), 142 + 60 * q, n); s[2] = mix(mix(100, 158, q), 186 + 38 * q, n); s[3] = pas(0, 0.45, y / h0) * 0.92;
    }, 420);
    colline(c, L, H, ye, m2, '#36466f', '#5d6890', H * 0.06);
    colline(c, L, H, ye, m3, '#182138', '#141b30', H * 0.03);
    bois(c, L, ye, m3, 54, u * 0.022, ['#121a2e', '#18233a', '#0f1628'], 3);
    /* l'eau */
    champ(c, 0, ye, L, H - ye, (a, v, s) => {
      const z = 1 / (0.09 + v), n = fbm(a * L / u * 5 * (0.5 + z * 0.12), z * 7, 3), k = pas(0, 0.6, v), o = pas(0.5, 0.72, n) * 0.55;
      s[0] = mix(mix(150, 30, k), 170, o * (1 - k * 0.5)); s[1] = mix(mix(140, 43, k), 180, o * (1 - k * 0.5)); s[2] = mix(mix(150, 84, k), 214, o * (1 - k * 0.5));
      if (n < 0.42) { const q = (0.42 - n) * 3; s[0] *= 1 - q; s[1] *= 1 - q; s[2] *= 1 - q * 0.8; }
    }, 420);
    trait(c, 0, ye, L, ye, 'rgba(8,10,24,.7)', Math.max(1.5, H * 0.004));
    /* les trois reflets */
    T.p.forEach((p, j) => { for (let i = 0; i < 26; i++) { const t = i / 26, y = ye + (H - ye) * (0.05 + t * 0.95), w = T.r * (j ? 0.75 : 0.5) * (0.35 + 0.8 * bruit(i * 2.3, j * 9 + 1)) * (1 - 0.3 * t), x = p[0] + (bruit(i * 1.7, j * 5) - 0.5) * T.r * 0.7; c.beginPath(); c.ellipse(x, y, w, Math.max(1, (H - ye) * (0.008 + 0.016 * t)), 0, 0, TAU); c.fillStyle = 'rgba(248,226,170,' + (j ? 0.75 : 0.5) * (0.5 + 0.5 * bruit(i, j)) + ')'; c.fill(); } });
    /* l'auberge au bord de l'eau, ses fenêtres et leurs reflets */
    const ax = L * (P0 ? 0.045 : 0.08), al = u * 0.2, ah = u * 0.075, ay = ye + H * 0.004;
    maison(c, ax, ay, al, ah, { murs: [[0, '#5d5a72'], [1, '#33344e']], tuiles: ['#2b2438', '#372c42', '#231e32'], fenetres: [[0.1, 0.72, 0.13, 0.42], [0.36, 0.72, 0.13, 0.42], [0.72, 0.72, 0.13, 0.42]], cheminees: [[0.7, 1.25]], vitres: { halo: 2.6, force: 0.5 }, rangs: 5, eclat: 0.08 });
    fumee(c, ax + al * 0.74, ay - ah * 1.85, u * 0.007, 14, '150,160,190', -0.6, 0.35);
    for (const k of [0.165, 0.425, 0.785]) for (let i = 0; i < 7; i++) ton(c, ax + al * k - u * (0.012 + 0.006 * bruit(i, k * 9)), ay + (H - ye) * (0.05 + i * 0.06), u * 0.024, Math.max(1, H * 0.003), 'rgba(255,186,90,' + (0.7 - i * 0.09) + ')');
    /* premier plan : ponton, barque à la lanterne, roseaux */
    const bx = L * (P0 ? 0.72 : 0.8), by = H * 0.955, bl = u * 0.3;
    c.beginPath(); c.moveTo(bx - bl * 0.55, by - bl * 0.14); c.quadraticCurveTo(bx, by + bl * 0.03, bx + bl * 0.5, by - bl * 0.2); c.quadraticCurveTo(bx + bl * 0.4, by + bl * 0.1, bx + bl * 0.18, by + bl * 0.13); c.lineTo(bx - bl * 0.3, by + bl * 0.13); c.quadraticCurveTo(bx - bl * 0.48, by + bl * 0.06, bx - bl * 0.55, by - bl * 0.14); c.fillStyle = degrade(c, 0, by - bl * 0.1, 0, by + bl * 0.14, [[0, '#6b4a34'], [0.4, '#3a2620'], [1, '#120c14']]); c.fill();
    c.beginPath(); c.moveTo(bx - bl * 0.55, by - bl * 0.14); c.quadraticCurveTo(bx, by + bl * 0.03, bx + bl * 0.5, by - bl * 0.2); c.strokeStyle = '#d69a5a'; c.lineWidth = Math.max(1.5, u * 0.006); c.stroke();
    trait(c, bx + bl * 0.42, by - bl * 0.16, bx + bl * 0.42, by - bl * 0.46, '#1a1210', u * 0.008); trait(c, bx + bl * 0.42, by - bl * 0.46, bx + bl * 0.3, by - bl * 0.44, '#1a1210', u * 0.006);
    piece(c, 'hor', 15, bx + bl * 0.3, by - bl * 0.17, bl * 0.27); lueur(c, bx + bl * 0.3, by - bl * 0.33, bl * 0.5, '255,170,80', 0.9); lueur(c, bx + bl * 0.3, by - bl * 0.33, bl * 0.09, '255,240,190', 1);
    for (let i = 0; i < 8; i++) ton(c, bx + bl * (0.26 + 0.05 * bruit(i, 2)), by + bl * (0.12 + i * 0.03), bl * 0.12, Math.max(1, H * 0.003), 'rgba(255,190,100,' + (0.6 - i * 0.07) + ')');
    for (const [x, h, m] of P0 ? [[-0.02, 0.17, 0], [0.12, 0.13, 1], [0.24, 0.09, 0], [0.4, 0.06, 1], [1.0, 0.15, 1]] : [[0, 0.2, 0], [0.1, 0.16, 1], [0.2, 0.1, 0], [0.99, 0.2, 1], [0.92, 0.12, 0]]) piece(c, 'nat', 7, x * L, H * 1.02, h * H * 1.25, { miroir: !!m, teinte: 'rgba(12,16,36,.84)' });
    coins(c, L, H, 0);
  }
  function disqueLune(r) {
    const n = Math.min(360, Math.max(24, Math.round(r * 2)));
    return peindre('lune', n, n, (c) => champ(c, 0, 0, n, n, (a, b, s) => {
      const X = a * 2 - 1, Y = b * 2 - 1, d = X * X + Y * Y, Z = Math.sqrt(Math.max(0, 1 - d)), m = fbm(X * 1.7 + 4, Y * 1.7 + 8, 5), mer = pas(0.5, 0.66, m) * 0.36, g = fbm(X * 9, Y * 9, 3) - 0.5;
      let k = 1 - mer + g * 0.13; for (const [x, y, r0] of [[-0.35, 0.45, 0.13], [0.42, 0.3, 0.1], [0.2, -0.5, 0.12], [-0.55, -0.2, 0.09], [0.6, -0.15, 0.07], [0.02, 0.72, 0.08], [-0.1, 0.12, 0.07]]) { const e = Math.hypot(X - x, Y - y) / r0; if (e < 1.5) k += e < 0.85 ? -0.1 * (1 - e * 0.6) * (X - x + Y - y > 0 ? 0.3 : 1.2) : 0.13 * (1 - Math.abs(e - 1) * 2.2); }
      k *= 0.93 + 0.07 * Z; s[0] = 252 * k; s[1] = 236 * k * (0.985 + 0.02 * Z); s[2] = 192 * k * (0.96 + 0.05 * k);
    }, 360), { taille: 2.2, relief: 0.9, graine: 12 });
  }
  def({
    id: 'kanizsa', cadre: 1, nom: 'Les trois lunes', famille: 'Les gris trompeurs', phrase: 'Une forme plus noire que la nuit cache leurs coins. Fais tourner les lunes.',
    huile: true,
    legende: { titre: 'Un triangle qui n’existe pas', texte: 'Il n’y a que trois lunes entaillées et trois vols d’oiseaux interrompus. Ton regard préfère imaginer une forme posée devant plutôt qu’une coïncidence : il lui invente des bords et la trouve plus sombre que le ciel, dont elle a pourtant exactement la couleur. (D’après Gaetano Kanizsa, 1955.)' },
    instrument: 'pipette', params: [],
    creer: () => ({ tour: [0, 0, 0] }),
    dessiner(c, L, H, s, k) {
      const T = lunes(L, H), P0 = L < H;
      /* le ciel est un aplat exact entre les deux limites : la matière ne commence qu'au-delà */
      poser(c, 'lac', L, H, lacDeNuit, { sens: (x, y) => (y > 0.8 ? 0.02 : 0.25), graine: 3, lisse(g, l, h) { const a = P0 ? 0.68 : 0.735, q = lunes(l, h), r = g.createRadialGradient(q.cx, q.cy, q.u * 0.5, q.cx, q.cy, q.u * 0.62); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, l, h); g.globalCompositeOperation = 'destination-out'; g.fillStyle = degrade(g, 0, 0, 0, h, [[a, 'rgba(0,0,0,0)'], [a + 0.05, '#000']]); g.fillRect(0, 0, l, h); } });
      /* trois vols en V : la moitié de chaque aile passe là où le regard invente le triangle */
      c.save(); const dehors = new Path2D(); dehors.rect(0, 0, L, H); T.p.forEach((p, i) => (i ? dehors.lineTo(p[0], p[1]) : dehors.moveTo(p[0], p[1]))); dehors.closePath(); c.clip(dehors, 'evenodd');
      for (let i = 0; i < 3; i++) {
        const a = Math.PI / 2 + i * TAU / 3, x = T.cx + Math.cos(a) * T.R * 0.98, y = T.cy + Math.sin(a) * T.R * 0.98, l = T.R * 0.6;
        for (const d of [-Math.PI / 6, Math.PI / 6]) for (let j = d < 0 ? 0 : 1; j < 7; j++) { const q = j / 6 * l, z = [1, 4, 1, 4, 1, 4, 1][j]; piece(c, 'nat', z, x + Math.cos(a + Math.PI + d) * q, y + Math.sin(a + Math.PI + d) * q + T.u * 0.012, T.u * 0.034 * (z === 1 ? 0.56 : 0.72), { teinte: 'rgba(250,226,176,.4)' }); }
      }
      c.restore();
      const D = disqueLune(T.r);
      T.p.forEach((p, i) => {
        const a = p[2] + s.tour[i];
        c.save(); c.beginPath(); c.moveTo(p[0], p[1]); c.arc(p[0], p[1], T.r, a + Math.PI / 6, a - Math.PI / 6 + TAU); c.closePath(); c.fillStyle = '#eddcae'; c.fill(); c.clip(); c.translate(p[0], p[1]); c.rotate(s.tour[i] + i * 1.1); c.drawImage(D, -T.r * 1.02, -T.r * 1.02, T.r * 2.04, T.r * 2.04); c.restore();
        if (k > 0) { c.globalAlpha = k; c.lineWidth = Math.max(1.5, T.u * 0.006); c.setLineDash([T.u * 0.015, T.u * 0.012]); c.beginPath(); c.arc(p[0], p[1], T.r, a - Math.PI / 6, a + Math.PI / 6); c.strokeStyle = '#ff8a5c'; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      });
    },
    toucher(s, x, y, L, H) { const T = lunes(L, H), i = T.p.findIndex((p) => Math.hypot(x - p[0], y - p[1]) < T.r * 1.5); return i < 0 ? null : { i, a: Math.atan2(y - T.p[i][1], x - T.p[i][0]) - s.tour[i] }; },
    glisser(s, q, x, y, L, H) { const p = lunes(L, H).p[q.i]; s.tour[q.i] = Math.atan2(y - p[1], x - p[0]) - q.a; },
    echantillons(s, L, H) { const T = lunes(L, H); return [[Math.round(T.cx), Math.round(T.cy)], [Math.round(T.cx - T.u * 0.42), Math.round(T.cy)]]; }
  });

  /* ══════════ figure ambiguë : la girouette ══════════ */
  /* silhouette du coq (tête à droite, pattes sur la flèche), points de passage et courbes ramenés à une ligne brisée */
  const COQ = (() => {
    const chemin = (d) => { const o = []; let x = 0, y = 0; for (const q of d) { if (q.length === 2) { [x, y] = q; o.push([x, y]); } else { const [a, b, e, f, g, h] = q; for (let i = 1; i <= 9; i++) { const t = i / 9, m = 1 - t; o.push([m * m * m * x + 3 * m * m * t * a + 3 * m * t * t * e + t * t * t * g, m * m * m * y + 3 * m * m * t * b + 3 * m * t * t * f + t * t * t * h]); } x = g; y = h; } } return o; };
    return [
      chemin([[0.0, 0], [0.012, -0.1], [-0.02, -0.12, -0.06, -0.12, -0.1, -0.13], [-0.16, -0.12, -0.2, -0.1, -0.27, -0.03], [-0.27, -0.12, -0.24, -0.17, -0.2, -0.2], [-0.3, -0.18, -0.38, -0.12, -0.44, -0.04], [-0.46, -0.16, -0.36, -0.26, -0.24, -0.27], [-0.36, -0.29, -0.47, -0.25, -0.56, -0.15], [-0.56, -0.3, -0.42, -0.37, -0.26, -0.34], [-0.38, -0.4, -0.5, -0.4, -0.6, -0.32], [-0.58, -0.46, -0.42, -0.5, -0.25, -0.42], [-0.34, -0.51, -0.46, -0.55, -0.55, -0.52], [-0.47, -0.63, -0.3, -0.6, -0.19, -0.44], [-0.15, -0.36, -0.08, -0.31, 0.0, -0.32], [0.08, -0.34, 0.12, -0.41, 0.145, -0.5], [0.12, -0.52, 0.1, -0.55, 0.1, -0.585], [0.14, -0.6, 0.16, -0.585, 0.17, -0.56], [0.17, -0.6, 0.18, -0.63, 0.2, -0.65], [0.23, -0.63, 0.235, -0.6, 0.235, -0.575], [0.25, -0.6, 0.27, -0.62, 0.3, -0.62], [0.31, -0.59, 0.3, -0.56, 0.285, -0.545], [0.3, -0.54, 0.31, -0.525, 0.315, -0.51], [0.385, -0.485], [0.31, -0.47], [0.33, -0.44, 0.335, -0.4, 0.31, -0.375], [0.28, -0.375, 0.27, -0.4, 0.27, -0.43], [0.27, -0.36, 0.3, -0.3, 0.27, -0.23], [0.24, -0.16, 0.18, -0.12, 0.12, -0.11], [0.115, -0.03], [0.15, -0.012], [0.15, 0], [0.075, 0], [0.085, -0.105], [0.055, -0.102], [0.04, -0.03], [0.07, -0.012], [0.07, 0]]),
      chemin([[0.232, -0.505], [0.232, -0.52, 0.258, -0.52, 0.258, -0.505], [0.258, -0.49, 0.232, -0.49, 0.232, -0.505]]),
      chemin([[-0.12, -0.24], [-0.06, -0.3, 0.06, -0.3, 0.13, -0.24], [0.1, -0.18, 0.0, -0.17, -0.1, -0.19], [-0.03, -0.195, 0.05, -0.21, 0.085, -0.24], [0.03, -0.265, -0.05, -0.26, -0.12, -0.24]]),
      chemin([[0.12, -0.41], [0.15, -0.4, 0.19, -0.36, 0.2, -0.31], [0.17, -0.34, 0.13, -0.36, 0.1, -0.36], [0.11, -0.38, 0.115, -0.39, 0.12, -0.41]])
    ];
  })();
  function toitDuSoir(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, hz = H * 0.72, cx = L / 2, fy = H * (P0 ? 0.775 : 0.8);
    ciel(c, L, hz * 1.03, { gamme: [[0, '#3a4a78'], [0.3, '#7c7a9c'], [0.55, '#d79f86'], [0.78, '#f6c877'], [1, '#ffe2a0']], soleil: [0.5, 0.72], lueur: [0, 0.42, 0.8, [255, 226, 160]], graine: 6.3, nuages: { seuil: 0.53, doux: 0.12, f: 2.1, etire: 0.42, clair: '#ffdca6', ombre: '#5c4c7c', force: 0.95 } });
    lueur(c, cx, hz * 0.7, u * 0.6, '255,214,140', 0.5);
    const m1 = (x) => H * (0.012 + 0.05 * fbm(x * 3.3 + 2, 6, 4)), m2 = (x) => H * (0.004 + 0.032 * fbm(x * 4 + 11, 2, 4) + 0.014 * pas(0.5, 0, x)), m3 = (x) => H * (-0.012 + 0.03 * fbm(x * 3 + 31, 3, 3) + 0.02 * pas(0.5, 1, x));
    colline(c, L, H, hz, m1, '#b58a94', '#e0ae8c', H * 0.05); colline(c, L, H, hz + H * 0.012, m2, '#7d6480', '#b98a7c', H * 0.05);
    bois(c, L, hz + H * 0.012, m2, 40, u * 0.012, ['#6a5470', '#5c4866'], 5);
    /* le bourg et son clocher */
    for (let i = 0; i < 13; i++) { const x = L * (0.05 + 0.25 * i / 13 + 0.02 * bruit(i, 2)), w = u * (0.03 + 0.02 * bruit(i, 5)), y = hz + H * (0.012 + 0.012 * bruit(i * 3, 1)); ton(c, x, y - w * 0.6, w, w * 1.4, i & 1 ? '#a87e78' : '#8a6672'); poly(c, [[x - w * 0.12, y - w * 0.6], [x + w * 0.5, y - w * 1.25], [x + w * 1.12, y - w * 0.6]], '#64404e'); if (i % 2) ton(c, x + w * 0.35, y - w * 0.3, w * 0.24, w * 0.32, '#ffd27a'); }
    { const x = L * 0.17, w = u * 0.03, y = hz + H * 0.01; ton(c, x, y - w * 2.6, w, w * 3, '#9a7074'); poly(c, [[x - w * 0.15, y - w * 2.6], [x + w * 0.5, y - w * 5], [x + w * 1.15, y - w * 2.6]], '#55384a'); }
    colline(c, L, H, hz + H * 0.03, m3, '#4e3f52', '#33283c', H * 0.05); bois(c, L, hz + H * 0.03, m3, 44, u * 0.02, ['#40344a', '#362b3f', '#4d3b4c'], 8);
    /* l'arbre au bord, puis notre toit */
    piece(c, 'nat', 5, L * 0.93, H * 0.86, u * 0.36, { teinte: 'rgba(42,28,44,.8)' }); piece(c, 'nat', 5, L * 0.03, H * 0.88, u * 0.24, { teinte: 'rgba(46,32,48,.82)' });
    const chx = L * (P0 ? 0.8 : 0.73), chw = u * 0.1, chy = fy - u * 0.1;
    ton(c, chx, chy, chw, u * 0.4, degrade(c, chx, 0, chx + chw, 0, [[0, '#e09a6a'], [0.25, '#a65c44'], [1, '#4a2630']])); for (let j = 0; j < 9; j++) { trait(c, chx, chy + j * u * 0.022, chx + chw, chy + j * u * 0.022, 'rgba(40,16,20,.45)', Math.max(1, u * 0.003)); for (let i = 0; i < 3; i++) trait(c, chx + (i + (j & 1) * 0.5) * chw / 3, chy + j * u * 0.022, chx + (i + (j & 1) * 0.5) * chw / 3, chy + (j + 1) * u * 0.022, 'rgba(40,16,20,.45)', Math.max(1, u * 0.003)); }
    ton(c, chx - chw * 0.12, chy - u * 0.018, chw * 1.24, u * 0.022, degrade(c, chx, 0, chx + chw, 0, [[0, '#f3c491'], [1, '#6a4244']])); for (const k of [0.2, 0.62]) { ton(c, chx + chw * k, chy - u * 0.05, chw * 0.2, u * 0.034, '#8a4a38'); }
    fumee(c, chx + chw * 0.32, chy - u * 0.05, u * 0.014, 26, '236,206,190', 0.35, 0.3);
    const T = ['#7a3830', '#8c4434', '#69302e', '#9a5038', '#743a3a', '#5a2a30'];
    toit(c, [[L * 0.02, fy], [L * 0.98, fy], [L * 1.35, H * 1.1], [-L * 0.35, H * 1.1]], P0 ? 9 : 7, T, { eclat: 0.34 });
    ton(c, 0, fy, L, H - fy, degrade(c, 0, fy, 0, H, [[0, 'rgba(255,190,120,.24)'], [0.3, 'rgba(60,20,40,.1)'], [1, 'rgba(24,8,24,.62)']]));
    /* faîtières */
    for (let i = 0; i * u * 0.075 < L * 0.96; i++) { const x = L * 0.02 + i * u * 0.075; c.beginPath(); c.roundRect(x, fy - u * 0.022, u * 0.08, u * 0.036, u * 0.012); c.fillStyle = degrade(c, 0, fy - u * 0.022, 0, fy + u * 0.014, [[0, '#f0b080'], [0.4, '#a45a42'], [1, '#4a2430']]); c.fill(); }
    /* la lucarne de la mansarde */
    const lx = L * (P0 ? 0.24 : 0.25), ly = H * 0.965, lw = u * 0.19, lh = u * 0.15;
    ton(c, lx, ly - lh, lw, lh * 1.4, degrade(c, lx, 0, lx + lw, 0, [[0, '#c79a80'], [1, '#6a4a54']])); fenetre(c, lx + lw * 0.24, ly - lh * 0.86, lw * 0.52, lh * 0.8, { halo: 2.6, force: 0.55 });
    poly(c, [[lx - lw * 0.18, ly - lh * 0.94], [lx + lw * 0.5, ly - lh * 1.62], [lx + lw * 1.18, ly - lh * 0.94], [lx + lw * 1.1, ly - lh * 0.84], [lx + lw * 0.5, ly - lh * 1.42], [lx - lw * 0.1, ly - lh * 0.84]], '#5a2c2c'); trait(c, lx - lw * 0.18, ly - lh * 0.94, lx + lw * 0.5, ly - lh * 1.62, '#f0b080', Math.max(1.5, u * 0.006));
    /* la chouette attend la nuit */
    piece(c, 'bib', 28, L * (P0 ? 0.13 : 0.075), fy - u * 0.012, u * 0.15, { teinte: 'rgba(70,34,40,.22)' });
    coins(c, L, H, 0.34);
  }
  const FER = '#1c1018';
  def({
    id: 'girouette', cadre: 10, nom: 'La girouette indécise', famille: 'Les figures qui hésitent', phrase: 'Dans quel sens tourne le coq ? Regarde encore.', anime: true, mouvement: 'Une girouette tourne sur le toit.',
    huile: true,
    legende: { titre: 'Les deux sens sont justes', texte: 'Le tableau ne montre qu’une silhouette qui s’élargit et se resserre : rien ne dit quel bout passe devant. Ton cerveau en choisit un, puis parfois change d’avis. Révéler ajoute la profondeur, et le doute disparaît.' },
    instrument: 'regle', params: [{ cle: 'v', nom: 'Vitesse', type: 'curseur', min: 0.3, max: 1.6, pas: 0.1, valeur: 0.8 }],
    creer: () => ({ v: 0.8 }),
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), P0 = L < H, cx = L / 2, cy = H * (P0 ? 0.5 : 0.53), a = t * s.v + 0.6, E = u * 0.72, ca = Math.cos(a), sa = Math.sin(a), fy = H * (P0 ? 0.775 : 0.8);
      poser(c, 'toit', L, H, toitDuSoir, { sens: (x, y) => (y < 0.7 ? 0.12 + 0.7 * (bruit(x * 3, y * 4) - 0.5) : 0.1), graine: 8 });
      c.lineCap = 'round'; c.lineJoin = 'round';
      /* le mât et sa ferronnerie, vus de face : ils ne disent rien du sens */
      poly(c, [[cx - u * 0.011, fy], [cx - u * 0.006, cy], [cx + u * 0.006, cy], [cx + u * 0.011, fy]], FER); disque(c, cx, fy - u * 0.02, u * 0.022, FER);
      const cr = cy + u * 0.115; trait(c, cx - u * 0.17, cr, cx + u * 0.17, cr, FER, u * 0.009); disque(c, cx, cr, u * 0.017, FER);
      for (const v of [-1, 1]) { c.lineWidth = u * 0.007; c.strokeStyle = FER; for (const [r, d] of [[0.034, 0.05], [0.024, 0.1]]) { c.beginPath(); c.arc(cx + v * u * d, cr + v * 0 + u * r, u * r, -Math.PI / 2, v > 0 ? Math.PI * 0.9 : Math.PI * 0.1, v < 0); c.stroke(); } }
      c.fillStyle = FER; c.font = 'bold ' + Math.round(u * 0.058) + 'px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('O', cx - u * 0.205, cr); c.fillText('E', cx + u * 0.205, cr);
      disque(c, cx, cy + u * 0.03, u * 0.02, FER);
      /* sans profondeur : une projection plate, les deux sens de rotation donnent la même suite d'images */
      const pt = (x, y) => { const z = 1 + k * 0.45 * x * sa; return [cx + (x + 0.02) * ca * E * z, cy + y * E * z]; };
      const forme = new Path2D(); for (const tr of COQ) { tr.forEach((q, i) => { const p = pt(q[0], q[1]); i ? forme.lineTo(p[0], p[1]) : forme.moveTo(p[0], p[1]); }); forme.closePath(); }
      c.fillStyle = FER; c.fill(forme, 'evenodd'); c.strokeStyle = FER; c.lineWidth = u * 0.0045; c.stroke(forme);
      const g = pt(-0.56, 0), d = pt(0.5, 0); trait(c, g[0], g[1], d[0], d[1], FER, u * 0.013);
      poly(c, [pt(0.48, -0.05), pt(0.63, 0), pt(0.48, 0.05), pt(0.51, 0)], FER); poly(c, [pt(-0.5, 0), pt(-0.58, -0.05), pt(-0.68, -0.05), pt(-0.6, 0), pt(-0.68, 0.05), pt(-0.58, 0.05)], FER);
      if (k > 0) { c.globalAlpha = k; c.beginPath(); c.ellipse(cx, cy, E * 0.66, E * 0.15, 0, 0, TAU); c.strokeStyle = '#fff0c8'; c.lineWidth = Math.max(1.5, u * 0.004); c.stroke(); disque(c, cx + E * 0.66 * ca, cy + E * 0.15 * sa, u * (0.016 + 0.009 * sa), '#ffe9a8'); c.globalAlpha = 1; }
    }
  });

  /* ══════════ couleur : un même ruban sur deux étoffes ══════════ */
  const RUBAN = [150, 130, 120];
  function etoffes(L, H, s) {
    const P0 = L < H, l = Math.round(P0 ? L * 0.5 : L * 0.22), e = Math.round(Math.min(L, H) * 0.085);
    const places = P0 ? [[s.a[0], s.a[1] * 0.5], [s.b[0], 0.5 + s.b[1] * 0.5]] : [[s.a[0] * 0.5, s.a[1]], [0.5 + s.b[0] * 0.5, s.b[1]]];
    return { P: P0, l, e, q: Math.round(Math.min(e * 2.1, (P0 ? L : L / 2) / 2 - l / 2 - e * 0.45)), r: places.map((q) => [Math.round(q[0] * L - l / 2), Math.round(q[1] * H - e / 2)]) };
  }
  /* une étoffe : hauteur(u, v) en largeurs d'étoffe, éclairée d'en haut à gauche ; lustre = reflet des plis */
  function drap(c, x, y, l, h, o) {
    const e = Math.min(1, 460 / Math.max(l, h)), W = Math.max(4, Math.round(l * e)), Ht = Math.max(4, Math.round(h * e)), Z = new Float32Array((W + 2) * (Ht + 2));
    for (let j = 0; j < Ht + 2; j++) for (let i = 0; i < W + 2; i++) Z[j * (W + 2) + i] = o.hauteur(i / W, j / Ht);
    const G = gamme(o.gamme);
    champ(c, x, y, l, h, (u, v, s) => {
      const i = (u * W) | 0, j = (v * Ht) | 0, k = j * (W + 2) + i, gx = (Z[k + 1] - Z[k]) * W, gy = (Z[k + W + 2] - Z[k]) * W, n = Math.sqrt(gx * gx + gy * gy + 1), nl = (gx * 0.62 + gy * 0.45 + 0.64) / n;
      const ra = 1 - 1 / n, tr = 0.97 + 0.06 * bruit(u * W * 0.9, v * Ht * 0.35);
      G(clamp(0.52 + (nl - 0.64) * (o.contraste || 0.9), 0, 1), s);
      const q = (o.velours || 0) * Math.pow(ra, 0.8) * 90 + (o.soie || 0) * Math.pow(clamp(nl, 0, 1), 26) * 120, a = o.ombres ? o.ombres(u, v) : 1;
      s[0] = (s[0] + q) * tr * a; s[1] = (s[1] + q * 0.82) * tr * a; s[2] = (s[2] + q * 0.62) * tr * a;
      if (o.bord) s[3] = o.bord(u, v);
    }, 460);
  }
  function bobine(c, x, y, h, coul, a) {
    const w = h * 0.5; c.save(); c.translate(x, y); c.rotate(a || 0); c.save(); c.scale(1, 0.3); halo(c, w * 0.25, 0, w * 1.2, '10,4,0', 0.6); c.restore();
    const bois = degrade(c, -w / 2, 0, w / 2, 0, [[0, '#7a4a22'], [0.3, '#e0ac6c'], [1, '#4a2810']]);
    for (const Y of [-h, -h * 0.16]) { c.beginPath(); c.roundRect(-w / 2, Y, w, h * 0.16, h * 0.05); c.fillStyle = bois; c.fill(); }
    c.beginPath(); c.moveTo(-w * 0.36, -h * 0.86); c.quadraticCurveTo(-w * 0.5, -h * 0.5, -w * 0.36, -h * 0.14); c.lineTo(w * 0.36, -h * 0.14); c.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.36, -h * 0.86); c.closePath(); c.fillStyle = coul; c.fill(); c.save(); c.clip();
    for (let i = 0; i < 14; i++) trait(c, -w * 0.5, -h * (0.86 - i * 0.054), w * 0.5, -h * (0.88 - i * 0.054), i & 1 ? 'rgba(0,0,0,.3)' : 'rgba(255,240,210,.35)', h * 0.02);
    ton(c, -w * 0.5, -h, w, h, degrade(c, -w / 2, 0, w / 2, 0, [[0, 'rgba(0,0,0,.25)'], [0.3, 'rgba(255,240,210,.35)'], [0.55, 'rgba(0,0,0,0)'], [1, 'rgba(10,0,10,.6)']])); c.restore();
    c.beginPath(); c.ellipse(0, -h, w * 0.5, h * 0.05, 0, 0, TAU); c.fillStyle = '#e8bd82'; c.fill(); disque(c, 0, -h, h * 0.03, '#2a1408'); c.restore();
  }
  function ciseaux(c, x, y, t, a) {
    c.save(); c.translate(x, y); c.rotate(a); c.shadowColor = 'rgba(8,3,0,.6)'; c.shadowBlur = t * 0.05; c.shadowOffsetX = t * 0.02; c.shadowOffsetY = t * 0.04; c.lineCap = 'round';
    for (const v of [-1, 1]) {
      c.save(); c.rotate(v * 0.16); poly(c, [[0, -t * 0.02], [t * 0.56, -v * t * 0.004], [0, t * 0.034 * v], [-t * 0.06, 0]], degrade(c, 0, -t * 0.03, 0, t * 0.03, [[0, '#f4efe2'], [0.5, '#9a958c'], [1, '#4c4844']]));
      c.lineWidth = t * 0.034; c.strokeStyle = degrade(c, -t * 0.4, -t * 0.1, -t * 0.1, t * 0.1, [[0, '#6b4716'], [0.45, '#f6d78e'], [1, '#7a5420']]); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-t * 0.14, v * t * 0.0, -t * 0.2, -v * t * 0.02); c.stroke(); c.beginPath(); c.ellipse(-t * 0.31, -v * t * 0.045, t * 0.105, t * 0.068, 0, 0, TAU); c.stroke(); c.restore();
    }
    disque(c, 0, 0, t * 0.022, '#f8e2a4'); c.restore();
  }
  function mercerie(c, L, H) {
    const P0 = L < H, u = Math.min(L, H), W = P0 ? L : L / 2, h = P0 ? H / 2 : H;
    const plat = (x, y, a, b) => 0.3 + 0.7 * pas(0.12, 0.42, Math.hypot((x - 0.5) * a, (y - 0.5) * b));
    /* l'orangée, tendue sur deux clous, plis en éventail ; la bleue, jetée par-dessus */
    const pli = (x, y, px, py, n, g) => { const dx = x - px, dy = (y - py) * h / W, a = Math.atan2(dx, dy), r = Math.hypot(dx, dy), w = bruit(a * 5 + g, r * 1.6 + g) * 1.8, q = 0.5 + 0.5 * Math.sin(a * n + w * 2.4); return Math.pow(q, 1.5) * 0.04 * (0.35 + r) * Math.exp(-r * 0.35); };
    const h1 = (x, y) => (pli(x, y, 0.02, -0.12, 21, 3) + pli(x, y, 0.98, -0.12, 21, 8) + 0.016 * fbm(x * 3, y * 3 * h / W, 3)) * plat(x, y, 1, 1.1);
    const h2 = (x, y) => (pli(x, y, 1.1, 1.12, 24, 14) + pli(x, y, -0.12, 0.9, 17, 21) + 0.02 * fbm(x * 2.4 + 9, y * 3 * h / W, 3)) * plat(x, y, 1, 1.1);
    drap(c, 0, 0, W, h + (P0 ? u * 0.03 : 0), { hauteur: h1, gamme: [[0, '#5e1d06'], [0.3, '#a8440e'], [0.52, '#d96a1c'], [0.8, '#f08c30'], [1, '#ffbe6a']], velours: 0.35, contraste: 0.8 });
    const X = P0 ? 0 : L / 2, Y = P0 ? H / 2 : 0, lis = (t) => (P0 ? Y : X) + u * (0.014 * Math.sin(t * 9 + 1) + 0.01 * Math.sin(t * 21));
    /* l'ombre que la bleue jette sur l'orangée */
    c.save(); c.shadowColor = 'rgba(30,6,0,.85)'; c.shadowBlur = u * 0.05; c.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60, q = lis(t); P0 ? (i ? c.lineTo(t * L, q) : c.moveTo(0, q)) : (i ? c.lineTo(q, t * H) : c.moveTo(q, 0)); } P0 ? (c.lineTo(L, H), c.lineTo(0, H)) : (c.lineTo(L, H), c.lineTo(L, 0)); c.closePath(); c.fillStyle = '#157684'; c.fill(); c.shadowColor = 'transparent'; c.clip();
    drap(c, X - (P0 ? 0 : u * 0.03), Y - (P0 ? u * 0.03 : 0), W + (P0 ? 0 : u * 0.03), h + (P0 ? u * 0.03 : 0), { hauteur: h2, gamme: [[0, '#04242c'], [0.3, '#0e5662'], [0.52, '#157684'], [0.8, '#2f9aa4'], [1, '#9adcd8']], soie: 0.5, velours: 0.15, contraste: 0.85 }); c.restore();
    /* le galon d'or le long de sa lisière */
    for (let i = 0; i < (P0 ? L : H) / (u * 0.017); i++) { const t = (i + 0.5) * u * 0.017 / (P0 ? L : H), q = lis(t) + u * 0.013, x = P0 ? t * L : q, y = P0 ? q : t * H; c.beginPath(); c.ellipse(x, y, u * 0.013, u * 0.008, P0 ? -0.7 : 0.8, 0, TAU); c.fillStyle = i & 1 ? '#f3cd78' : '#a8742c'; c.fill(); for (let j = 0; j < 2; j++) trait(c, P0 ? x + j * u * 0.008 : x - u * 0.01, P0 ? y - u * 0.012 : y + j * u * 0.008, P0 ? x + j * u * 0.008 - u * 0.002 : x - u * 0.034, P0 ? y - u * 0.034 : y + j * u * 0.008, j ? '#8a5a20' : '#e8bd68', Math.max(1, u * 0.003)); }
    /* clous de tapissier et mercerie posée dans les coins */
    const obj = P0
      ? [() => bobine(c, L * 0.12, H * 0.985, u * 0.16, '#b3262e'), () => bobine(c, L * 0.235, H * 0.995, u * 0.13, '#e9dcc0'), () => bobine(c, L * 0.045, H * 1.005, u * 0.13, '#3b2f6e'), () => piece(c, 'bib', 26, L * 0.84, H * 0.992, u * 0.17, { ombre: 1 }), () => ciseaux(c, L * 0.5, H * 0.93, u * 0.3, -0.12), () => piece(c, 'dej', 21, L * 0.925, H * 0.18, u * 0.18, { ombre: 0.7 })]
      : [() => bobine(c, L * 0.05, H * 0.95, u * 0.17, '#b3262e'), () => bobine(c, L * 0.115, H * 0.97, u * 0.14, '#e9dcc0'), () => bobine(c, L * 0.165, H * 0.94, u * 0.12, '#3b2f6e'), () => piece(c, 'bib', 26, L * 0.91, H * 0.97, u * 0.19, { ombre: 1 }), () => ciseaux(c, L * 0.72, H * 0.88, u * 0.32, -0.12), () => piece(c, 'dej', 21, L * 0.07, H * 0.27, u * 0.2, { ombre: 0.7 })];
    obj.forEach((f) => f());
    const fx = L * (P0 ? 0.925 : 0.07), fy = H * (P0 ? 0.18 : 0.27) - u * (P0 ? 0.185 : 0.205); lueur(c, fx, fy, u * 0.65, '255,190,100', 0.42); flamme(c, fx, fy + u * 0.02, u * 0.055);
    /* épingles */
    for (let i = 0; i < 7; i++) { const x = L * (P0 ? 0.62 + 0.09 * bruit(i, 1) : 0.83 + 0.05 * bruit(i, 1)), y = H * (P0 ? 0.955 : 0.93) + u * 0.05 * bruit(i, 7), a = 5 * bruit(i, 3); trait(c, x, y, x + Math.cos(a) * u * 0.045, y + Math.sin(a) * u * 0.03, '#e8e2d4', Math.max(1, u * 0.003)); disque(c, x, y, u * 0.006, ['#f0e2c0', '#d8323a', '#f3c23c'][i % 3]); }
    coins(c, L, H, 0.4);
  }
  function flamme(c, x, y, h) { lueur(c, x, y - h * 0.4, h * 1.6, '255,190,90', 0.9); c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + h * 0.36, y - h * 0.4, x + h * 0.26, y, x, y); c.bezierCurveTo(x - h * 0.26, y, x - h * 0.34, y - h * 0.4, x, y - h); c.fillStyle = degrade(c, 0, y - h, 0, y, [[0, '#ffb23c'], [0.45, '#fff3c4'], [0.85, '#ffd768'], [1, '#8a6ac0']]); c.fill(); }
  /* le ruban : la bande x..x+l est un aplat exact ; seules ses deux queues, hors mesure, ondulent (une seule peinture, posée quatre fois) */
  function queue(e, l) {
    const h = Math.round(e * 1.9);
    return peindre('queue', l, h, (c) => {
      const y0 = e * 0.35, haut = (t) => y0 + e * (0.16 * Math.sin(t * 5.2) + 0.2 * t * t), bas = (t) => haut(t) + e * (1 - 0.1 * Math.sin(t * 5.2));
      const forme = () => { c.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30; c.lineTo(t * l * 0.94, haut(t)); } c.lineTo(l * 0.8, (haut(1) + bas(1)) / 2); for (let i = 30; i >= 0; i--) { const t = i / 30; c.lineTo(t * l * 0.94, bas(t)); } c.closePath(); };
      const g = c.createLinearGradient(0, 0, l * 0.94, e * 0.3); for (let i = 0; i <= 12; i++) { const t = i / 12, k = 1 + (0.24 * Math.sin(t * 7.4 + 0.1) - 0.08 * t) * pas(0, 0.2, t); g.addColorStop(t, 'rgb(' + RUBAN.map((v) => Math.min(255, Math.round(v * k))) + ')'); }
      forme(); c.fillStyle = g; c.fill(); c.save(); c.clip();
      for (let j = 0; j < 9; j++) { c.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20; c.lineTo(t * l * 0.94, mix(haut(t), bas(t), (j + 0.5) / 9)); } c.strokeStyle = j & 1 ? 'rgba(60,40,34,.14)' : 'rgba(255,240,225,.12)'; c.lineWidth = e * 0.04; c.stroke(); } c.restore();
    }, { decoupe: rgb(RUBAN), taille: 1.6, relief: 0.35, sens: () => 0.15 });
  }
  function rubanPose(c, x, y, l, e, lq, ombres) {
    const Q = queue(e, lq), dy = Math.round(e * 0.35);
    if (ombres) for (const v of [-1, 1]) { c.save(); c.translate(v < 0 ? x : x + l, y - dy); if (v < 0) c.scale(-1, 1); c.shadowColor = 'rgba(10,2,0,.6)'; c.shadowBlur = e * 0.16; c.shadowOffsetX = e * 0.05; c.shadowOffsetY = e * 0.1; c.drawImage(Q, -1, 0); c.restore(); }
    if (ombres) { c.fillStyle = degrade(c, 0, y + e, 0, y + e * 1.15, [[0, 'rgba(10,2,0,.45)'], [1, 'rgba(10,2,0,0)']]); c.fillRect(x, y + e, l, e * 0.15); }
    ton(c, x, y, l, e, rgb(RUBAN));
  }
  def({
    id: 'etoffes', cadre: 4, nom: 'Le ruban de la mercière', famille: 'Les couleurs fantômes', phrase: 'Le même ruban paraît bleuté sur l’une, rosé sur l’autre. Déplace-le.',
    huile: true,
    legende: { titre: 'La voisine teinte', texte: 'Les deux rubans ont exactement la même couleur. Entouré d’orangé, un gris rosé paraît tirer vers le bleu ; entouré de bleu-vert, vers l’orangé : ton regard pousse une couleur à l’opposé de son entourage. (M.-E. Chevreul, 1839.)' },
    instrument: 'pipette', params: [],
    creer: () => ({ a: [0.5, 0.5], b: [0.5, 0.5] }),
    dessiner(c, L, H, s, k) {
      const E = etoffes(L, H, s);
      poser(c, 'mercerie', L, H, mercerie, { graine: 21, sens: (x, y) => (E.P ? (y < 0.5 ? 1.2 : -0.7) : x < 0.5 ? 1.2 : -0.7) });
      if (k > 0) carton(c, L, H, k, E.P ? 0.055 : 0.03, E.P ? 0.055 : 0.08);
      for (const [x, y] of E.r) rubanPose(c, x, y, E.l, E.e, E.q, k < 1);
    },
    toucher(s, x, y, L, H) { const E = etoffes(L, H, s), i = (E.P ? y < H / 2 : x < L / 2) ? 'a' : 'b'; return { i, x, y, v: s[i].slice(), P: E.P }; },
    glisser(s, p, x, y, L, H) { s[p.i] = [clamp(p.v[0] + (x - p.x) / (p.P ? L : L / 2), 0.32, 0.68), clamp(p.v[1] + (y - p.y) / (p.P ? H / 2 : H), 0.15, 0.85)]; },
    echantillons(s, L, H) { const E = etoffes(L, H, s); return E.r.map((q) => [q[0] + (E.l >> 1), q[1] + (E.e >> 1)]); }
  });

  /* ══════════ Munker : les oranges du marché derrière le store ══════════ */
  const FRUIT = [222, 92, 60];
  function etal(L, H) {
    const h = Math.max(3, Math.round(H / 84)), u = Math.min(L, H), P0 = L < H, r = Math.round(u * (P0 ? 0.14 : 0.125));
    const p = P0 ? [[0.3, 0.27], [0.7, 0.27], [0.3, 0.56], [0.7, 0.56]] : [[0.17, 0.42], [0.37, 0.42], [0.63, 0.42], [0.83, 0.42]];
    /* la baie : un nombre entier de lames */
    const x0 = Math.round(L * (P0 ? 0.09 : 0.055)), y0 = Math.round(H * 0.1 / h) * h, n = Math.round((P0 ? 0.62 : 0.6) * H / h);
    return { h, r, x0, y0, l: L - 2 * x0, H: n * h, fruits: p.map((q, i) => [Math.round(L * q[0]), Math.round(H * q[1]), i > 1 ? 1 : 0]) };
  }
  let store = null;
  function lames(L, H, E) {        // aplats exacts autour des fruits, fondus vers la peinture au-delà de 1,3 rayon
    if (store && store.width === L && store.height === H) return store;
    const t = toile(L, H), g = t.getContext('2d'), m = toile(L, H), q = m.getContext('2d');
    for (let j = 0; j * E.h < E.H; j++) ton(g, E.x0, E.y0 + j * E.h, E.l, E.h, j & 1 ? '#2a4fbf' : '#f2d32a');
    for (const [x, y] of E.fruits) { const r = q.createRadialGradient(x, y, E.r * 1.3, x, y, E.r * 1.62); r.addColorStop(0, '#000'); r.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = r; q.fillRect(0, 0, L, H); }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); return (store = t);
  }
  function marche(c, L, H) {
    const E = etal(L, H), u = Math.min(L, H), P0 = L < H, yb = E.y0 + E.H, bx = u * 0.035;
    tx(c, 'au-tx-noyer', 0, 0, L, H, u * 0.7, '#3a2113'); voile(c, L, H, '#a87c62');
    /* embrasure de bois tourné */
    for (const X of [0, L - E.x0 + bx]) { const l = E.x0 - bx; ton(c, X, 0, l, yb + u * 0.03, degrade(c, X, 0, X + l, 0, [[0, 'rgba(255,190,120,.35)'], [0.35, 'rgba(120,60,30,.1)'], [1, 'rgba(10,4,0,.6)']])); for (const y of [0.2, 0.42, 0.62]) { ton(c, X, H * y, l, u * 0.014, 'rgba(255,205,140,.4)'); ton(c, X, H * y + u * 0.014, l, u * 0.01, 'rgba(10,4,0,.6)'); } }
    ton(c, E.x0 - bx, E.y0, bx, E.H, '#1c0f08'); ton(c, E.x0 + E.l, E.y0, bx, E.H, '#1c0f08'); ton(c, E.x0 - bx * 0.4, E.y0, bx * 0.4, E.H, '#8a5a30'); ton(c, E.x0 + E.l, E.y0, bx * 0.3, E.H, '#5a3418');
    /* le store lui-même est repeint, exact, par-dessus */
    for (let j = 0; j * E.h < E.H; j++) ton(c, E.x0, E.y0 + j * E.h, E.l, E.h, j & 1 ? '#2a4fbf' : '#f2d32a');
    ton(c, E.x0, E.y0, E.l, E.h * 6, degrade(c, 0, E.y0, 0, E.y0 + E.h * 6, [[0, 'rgba(20,6,10,.7)'], [1, 'rgba(20,6,10,0)']])); ton(c, E.x0, yb - E.h * 5, E.l, E.h * 5, degrade(c, 0, yb - E.h * 5, 0, yb, [[0, 'rgba(20,6,10,0)'], [1, 'rgba(20,6,10,.45)']]));
    for (const X of [E.x0 + u * 0.02, E.x0 + E.l - u * 0.032]) { ton(c, X, E.y0, u * 0.012, E.H, '#e9dcc0'); ton(c, X + u * 0.012, E.y0, u * 0.005, E.H, 'rgba(10,4,10,.5)'); }
    /* l'auvent à festons et son ombre */
    const n = P0 ? 9 : 13, f = L / n, ha = E.y0 - u * 0.012;
    for (let i = 0; i < n; i++) { const x = i * f, col = i & 1 ? ['#8e2430', '#5c121e'] : ['#efe0bd', '#b59a74']; c.beginPath(); c.moveTo(x, -2); c.lineTo(x + f, -2); c.lineTo(x + f, ha * 0.72); c.quadraticCurveTo(x + f / 2, ha * 1.24, x, ha * 0.72); c.closePath(); c.fillStyle = degrade(c, 0, 0, 0, ha, [[0, col[1]], [0.45, col[0]], [0.72, col[0]], [0.76, col[1]], [1, col[0]]]); c.fill(); ton(c, x, 0, f * 0.12, ha * 0.8, 'rgba(0,0,0,.16)'); trait(c, x, ha * 0.7, x + f, ha * 0.7, 'rgba(240,200,120,.8)', Math.max(1, u * 0.004)); }
    /* l'étal : cageots, oranges de Noël, panier, balance de lumière */
    ton(c, 0, yb, L, H - yb, '#1a0e08'); tx(c, 'au-tx-chene', 0, yb + u * 0.02, L, H - yb, u * 0.55, '#6a4424'); ton(c, 0, yb, L, H - yb, degrade(c, 0, yb, 0, H, [[0, 'rgba(20,6,0,.75)'], [0.3, 'rgba(60,24,4,.35)'], [1, 'rgba(14,5,0,.6)']]));
    ton(c, 0, yb, L, u * 0.03, degrade(c, 0, yb, 0, yb + u * 0.03, [[0, '#e9b878'], [0.5, '#8a5428'], [1, '#2a1408']]));
    const cageot = (x, y, l, h, rang, coul, r) => {
      ton(c, x + l * 0.02, y - h * 0.5, l * 0.96, h * 0.5, '#180c05');
      rang.forEach(([a, b], i) => fruit(c, x + a * l, y - h * 0.78 - b * r, r, coul[i % coul.length], { grain: 0.2 }));
      rang.forEach(([a, b], i) => { if (i % 3 === 0) { feuille(c, x + a * l + r * 0.1, y - h * 0.78 - b * r - r * 0.72, r * 0.8, -0.5 - i * 0.3); } });
      for (let j = 0; j < 3; j++) { const Y = y - h * (0.86 - j * 0.3); c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = u * 0.012; c.shadowOffsetY = u * 0.005; ton(c, x, Y, l, h * 0.23, degrade(c, x, Y, x + l, Y + h * 0.23, [[0, '#d9a468'], [0.5, '#a8713a'], [1, '#6a4018']])); c.restore(); for (let i = 0; i < 5; i++) trait(c, x + l * 0.04, Y + h * (0.03 + i * 0.04), x + l * 0.96, Y + h * (0.03 + i * 0.04 + 0.01 * bruit(i, j)), 'rgba(70,34,8,.3)', 1); }
      for (const X of [0.05, 0.95]) { ton(c, x + l * X - l * 0.03, y - h * 0.9, l * 0.06, h * 0.92, '#7a4c22'); for (let j = 0; j < 3; j++) disque(c, x + l * X, y - h * (0.75 - j * 0.3), u * 0.005, '#2a1a10'); }
    };
    const O = ['#f08a1c', '#f59a2a', '#e87a14'], tas = [[0.14, 0], [0.31, 0.12], [0.49, 0], [0.67, 0.1], [0.85, 0], [0.23, 1.25], [0.42, 1.4], [0.6, 1.3], [0.77, 1.2]];
    if (P0) { const r = u * 0.052; cageot(L * 0.05, H * 0.95, L * 0.5, H * 0.1, tas, O, r); piece(c, 'dej', 7, L * 0.87, H * 0.93, u * 0.24, { ombre: 1 }); piece(c, 'dej', 14, L * 0.68, H * 0.985, u * 0.13, { ombre: 1 }); piece(c, 'dej', 13, L * 0.6, H * 0.985, u * 0.17, { ombre: 1 }); }
    else { const r = u * 0.05; cageot(L * 0.05, H * 0.96, L * 0.34, H * 0.12, tas, O, r); piece(c, 'dej', 13, L * 0.45, H * 0.97, u * 0.2, { ombre: 1 }); piece(c, 'dej', 12, L * 0.53, H * 0.975, u * 0.15, { ombre: 1 }); piece(c, 'dej', 14, L * 0.65, H * 0.96, u * 0.15, { ombre: 1 }); piece(c, 'dej', 7, L * 0.84, H * 0.96, u * 0.25, { ombre: 1 }); }
    const fx = P0 ? L * 0.62 : L * 0.72, fy = yb + u * 0.01; void fx; void fy;
    /* le quinquet pendu au montant */
    piece(c, 'hor', 15, L - E.x0 * 0.5, H * (P0 ? 0.6 : 0.62), u * 0.16); lueur(c, L - E.x0 * 0.5, H * (P0 ? 0.6 : 0.62) - u * 0.09, u * 0.42, '255,180,90', 0.7); lueur(c, L * 0.2, yb + u * 0.1, u * 0.6, '255,170,80', 0.3);
    coins(c, L, H, 0.45);
  }
  def({
    id: 'munker', cadre: 10, nom: 'Les oranges sous le store', famille: 'Les couleurs fantômes', phrase: 'Deux paires de fruits : les uns roses, les autres orangés ?',
    huile: true,
    legende: { titre: 'Un seul rouge orangé', texte: 'Les quatre fruits sont peints de la même couleur. Les lames qui passent devant les teintent : quand ce sont les bleues qui traversent, le fruit vire à l’orangé ; quand ce sont les jaunes, au rose. La couleur se mêle à ses voisines immédiates. (Hans Munker, 1970.)' },
    instrument: 'pipette', params: [],
    creer: () => ({}),
    dessiner(c, L, H, s, k) {
      const E = etal(L, H), u = Math.min(L, H);
      poser(c, 'marche', L, H, marche, { graine: 31, sens: (x, y) => (y > 0.1 && y < 0.7 ? 0 : 0.2), lisse(g, l, h) { const q = etal(l, h); g.fillStyle = 'rgba(255,255,255,.72)'; g.fillRect(q.x0, q.y0 + q.h * 4, q.l, q.H - q.h * 8); for (const [x, y] of q.fruits) { const r = g.createRadialGradient(x, y, q.r * 1.3, x, y, q.r * 1.7); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, l, h); } } });
      /* tout autour des fruits, les lames sont des aplats exacts ; plus loin, elles gardent la touche du peintre */
      c.drawImage(lames(L, H, E), 0, 0);
      if (k > 0) { c.globalAlpha = k; ton(c, E.x0, E.y0, E.l, E.H, '#d6d1c6'); c.globalAlpha = 1; }
      for (const [x, y, g] of E.fruits) {
        /* le fruit n'est peint que sur les lames d'un seul rang : les autres passent « devant » ; sa feuille aussi */
        const rang = new Path2D(); for (let j = Math.floor((y - E.r * 1.9 - E.y0) / E.h); E.y0 + j * E.h < y + E.r; j++) if (((j % 2) + 2) % 2 === g) rang.rect(x - E.r * 1.3, E.y0 + j * E.h, E.r * 2.6, E.h);
        c.save(); c.clip(rang); trait(c, x, y - E.r * 0.9, x + E.r * 0.08, y - E.r * 1.24, '#4a2c12', Math.max(2, u * 0.01)); feuille(c, x + E.r * 0.04, y - E.r * 0.98, E.r * 0.95, -0.62); feuille(c, x + E.r * 0.02, y - E.r * 0.98, E.r * 0.66, -2.35); c.restore();
        for (let j = Math.floor((y - E.r - E.y0) / E.h); E.y0 + j * E.h < y + E.r; j++) {
          if (((j % 2) + 2) % 2 !== g) continue;
          const dy = E.y0 + j * E.h + E.h / 2 - y; if (Math.abs(dy) >= E.r) continue;
          const d = Math.round(Math.sqrt(E.r * E.r - dy * dy)); ton(c, x - d, E.y0 + j * E.h, 2 * d, E.h, rgb(FRUIT));
        }
      }
    },
    echantillons(s, L, H) { const E = etal(L, H); return [E.fruits[0], E.fruits[2]].map(([x, y, g]) => { let j = Math.floor((y - E.y0) / E.h); if ((j & 1) !== g) j++; return [x, E.y0 + j * E.h + (E.h >> 1)]; }); }
  });
  /* ══════════ gris : contraste simultané, « les deux voisins » ══════════ */
  const GRIS_C = 132;
  function voisins(L, H, s) {
    const u = Math.min(L, H), t = Math.round(u * 0.17);
    const cases = L < H ? [[L / 2, H * 0.3], [L / 2, H * 0.7]] : [[L * 0.3, H / 2], [L * 0.7, H / 2]];
    return { t, cases: cases.map((p) => [Math.round(p[0] - t / 2), Math.round(p[1] - t / 2)]), R: Math.round(u * (L < H ? 0.33 : 0.31)), velours: [s.vx * L, s.vy * H], lin: [s.lx * L, s.ly * H] };
  }
  function tableGrise(c, L, H) {
    const P0 = L < H, u = Math.min(L, H), m = u * 0.055;
    tx(c, 'au-tx-ronce', 0, 0, L, H, u * 0.8, '#4a2a15'); voile(c, L, H, '#b08a6a'); lueur(c, 0, 0, u * 0.8, '255,180,90', 0.4);
    c.save(); c.shadowColor = 'rgba(6,2,0,.8)'; c.shadowBlur = u * 0.04; c.shadowOffsetX = u * 0.008; c.shadowOffsetY = u * 0.016; c.fillStyle = rgb(NEUTRE); c.beginPath(); c.roundRect(m, m, L - 2 * m, H - 2 * m, u * 0.07); c.fill(); c.restore();
    c.save(); c.beginPath(); c.roundRect(m, m, L - 2 * m, H - 2 * m, u * 0.07); c.clip();
    champ(c, 0, 0, L, H, (a, b, s) => { const n = 1 + 0.1 * (fbm(a * L / u * 9, b * H / u * 9, 4) - 0.5) + 0.05 * (bruit(a * L / u * 90, b * H / u * 90) - 0.5); s[0] = 128 * n; s[1] = 125 * n; s[2] = 120 * n; }, 460); c.restore();
    c.lineWidth = u * 0.012; c.strokeStyle = '#8c6a34'; c.beginPath(); c.roundRect(m + u * 0.02, m + u * 0.02, L - 2 * m - u * 0.04, H - 2 * m - u * 0.04, u * 0.055); c.stroke(); c.lineWidth = u * 0.005; c.strokeStyle = '#e9c67c'; c.setLineDash([u * 0.012, u * 0.007]); c.stroke(); c.setLineDash([]);
    const o = { ombre: 0.9 };
    if (P0) { piece(c, 'dej', 21, L * 0.12, H * 0.155, u * 0.15, o); flamme(c, L * 0.12, H * 0.155 - u * 0.153, u * 0.045); piece(c, 'hor', 23, L * 0.885, H * 0.145, u * 0.18, o); piece(c, 'hor', 29, L * 0.86, H * 0.965, u * 0.19, o); piece(c, 'bib', 27, L * 0.13, H * 0.965, u * 0.13, { ombre: 0.9 }); piece(c, 'bib', 19, L * 0.09, H * 0.56, u * 0.15, { couche: 1, angle: 0.5 }); piece(c, 'bib', 5, L * 0.9, H * 0.535, u * 0.1, { couche: 1, angle: 0.5 }); }
    else { piece(c, 'dej', 21, L * 0.09, H * 0.24, u * 0.24, o); flamme(c, L * 0.09, H * 0.24 - u * 0.245, u * 0.055); piece(c, 'hor', 23, L * 0.92, H * 0.25, u * 0.24, o); piece(c, 'hor', 29, L * 0.91, H * 0.96, u * 0.2, o); piece(c, 'bib', 27, L * 0.1, H * 0.95, u * 0.15, { ombre: 0.9 }); piece(c, 'bib', 19, L * 0.5, H * 0.2, u * 0.16, { couche: 1, angle: 0.5 }); piece(c, 'bib', 5, L * 0.5, H * 0.95, u * 0.12, { couche: 1, angle: 0.4 }); }
    lueur(c, L * (P0 ? 0.13 : 0.09), H * (P0 ? 0.05 : 0.05), u * 0.5, '255,180,90', 0.35); coins(c, L, H, 0.4);
  }
  /* le coussin de velours : presque noir au milieu, là où vient le carreau */
  function coussin(R) {
    const n = 2 * R;
    return peindre('coussin', n, n, (c) => {
      c.save(); c.beginPath(); c.arc(R, R, R * 0.88, 0, TAU); c.clip();
      champ(c, 0, 0, n, n, (a, b, s) => { const X = (a * 2 - 1) / 0.88, Y = (b * 2 - 1) / 0.88, d = Math.hypot(X, Y), g = Math.atan2(Y, X), q = pas(0.55, 1, d), pl = Math.pow(0.5 + 0.5 * Math.sin(g * 26 + 3 * bruit(g * 4 + 9, d * 3)), 2) * pas(0.6, 0.95, d) * 26, l = Math.max(0, -(X * 0.6 + Y * 0.7)) * q * 74 + Math.max(0, X * 0.6 + Y * 0.7) * q * 20 + pl * (0.6 - 0.4 * (X + Y)), t = 2.4 * (bruit(X * 60, Y * 60) - 0.5); s[0] = 22 + t + l * 0.98; s[1] = 16 + t + l * 0.5; s[2] = 27 + t + l * 0.86; }, 420); c.restore();
      for (let i = 0; i < 74; i++) { const a = i * TAU / 74; c.save(); c.translate(R + Math.cos(a) * R * 0.88, R + Math.sin(a) * R * 0.88); c.rotate(a + 0.9); c.beginPath(); c.ellipse(0, 0, R * 0.045, R * 0.021, 0, 0, TAU); c.fillStyle = degrade(c, 0, -R * 0.02, 0, R * 0.02, [[0, '#f6d78e'], [0.5, '#b98434'], [1, '#5c3c10']]); c.fill(); c.restore(); }
    }, { decoupe: '#4a3220', taille: 1.3, relief: 0.8, graine: 9 });
  }
  /* le napperon de lin : plein au milieu, ajouré au bord */
  function napperon(R) {
    const n = 2 * R;
    return peindre('napperon', n, n, (c) => {
      const f = '#f8f2e4', P2 = (r, a) => [R + Math.cos(a) * R * r, R + Math.sin(a) * R * r];
      disque(c, R, R, R * 0.6, f);
      c.lineCap = 'round'; const w = (k) => { c.lineWidth = Math.max(1.2, R * k); }; c.strokeStyle = f;
      for (const [r, k] of [[0.63, 0.03], [0.74, 0.02], [0.85, 0.022]]) { w(k); c.beginPath(); c.arc(R, R, R * r, 0, TAU); c.stroke(); }
      for (let i = 0; i < 48; i++) { const a = i * TAU / 48; w(0.016); c.beginPath(); c.moveTo(...P2(0.63, a)); c.lineTo(...P2(0.74, a + 0.065)); c.lineTo(...P2(0.63, a + 0.13)); c.stroke(); }
      for (let i = 0; i < 24; i++) { const a = i * TAU / 24; w(0.02); c.beginPath(); c.arc(...P2(0.795, a), R * 0.043, 0, TAU); c.stroke(); disque(c, ...P2(0.795, a), R * 0.018, f); disque(c, ...P2(0.795, a + TAU / 48), R * 0.024, f); w(0.026); c.beginPath(); c.arc(...P2(0.875, a), R * 0.098, a - 1.5, a + 1.5); c.stroke(); w(0.013); c.beginPath(); c.arc(...P2(0.865, a), R * 0.055, a - 1.5, a + 1.5); c.stroke(); disque(c, ...P2(0.98, a), R * 0.015, f); }
      sous(c, 'source-atop', () => { for (const [r, m] of [[0.57, 48], [0.53, 48]]) for (let i = 0; i < m; i++) disque(c, ...P2(r, (i + (r < 0.55 ? 0.5 : 0)) * TAU / m), R * 0.011, 'rgba(120,104,84,.8)'); for (let i = 0; i < 16; i++) { const a = i * TAU / 16; c.beginPath(); c.ellipse(...P2(0.475, a), R * 0.036, R * 0.015, a, 0, TAU); c.strokeStyle = 'rgba(150,134,110,.55)'; c.lineWidth = R * 0.008; c.stroke(); } ton(c, 0, 0, n, n, degrade(c, R * 0.3, R * 0.2, R * 1.7, R * 1.8, [[0, 'rgba(255,236,196,.25)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(110,84,70,.3)']])); });
    }, { decoupe: '#cfc4b0', taille: 0.8, relief: 0.7, graine: 14 });
  }
  def({
    id: 'contraste', cadre: 7, nom: 'Les deux voisins', famille: 'Les gris trompeurs', phrase: 'Approche le velours ou le lin d’un carreau gris : il change.',
    huile: true,
    legende: { titre: 'Le gris n’est jamais seul', texte: 'Les deux carreaux gris restent identiques et immobiles. Près du velours sombre, l’un paraît plus clair ; près du lin, plus sombre. Ton regard juge une teinte par ce qui l’entoure. (Michel-Eugène Chevreul, 1839.)' },
    instrument: 'pipette', params: [],
    creer: () => ({ vx: 0.5, vy: 0.3, lx: 0.5, ly: 0.7, init: false }),
    dessiner(c, L, H, s, k) {
      if (!s.init) { s.init = true; if (L < H) { s.vx = 0.5; s.vy = 0.3; s.lx = 0.5; s.ly = 0.7; } else { s.vx = 0.3; s.vy = 0.5; s.lx = 0.7; s.ly = 0.5; } }
      const V = voisins(L, H, s), R = V.R;
      poser(c, 'table', L, H, tableGrise, { graine: 41, relief: 0.5 });
      if (k > 0) carton(c, L, H, k, L < H ? 0.12 : 0.1, L < H ? 0.1 : 0.13);
      c.globalAlpha = 1 - k;
      for (const [p, f] of [[V.velours, coussin], [V.lin, napperon]]) { ombre(c, p[0] + R * 0.05, p[1] + R * 0.09, R * (f === coussin ? 1.06 : 1.02), R * (f === coussin ? 1.06 : 1.02), f === coussin ? 0.75 : 0.45); c.drawImage(f(R), Math.round(p[0] - R), Math.round(p[1] - R)); }
      c.globalAlpha = 1;
      c.fillStyle = gris(GRIS_C); for (const p of V.cases) c.fillRect(p[0], p[1], V.t, V.t);
      if (k > 0) { const [a, b] = V.cases, e = Math.round(V.t * 0.3), v = L < H; if (v) c.fillRect(a[0] + (V.t - e) / 2 | 0, a[1] + V.t, e, Math.round((b[1] - a[1] - V.t) * k)); else c.fillRect(a[0] + V.t, a[1] + (V.t - e) / 2 | 0, Math.round((b[0] - a[0] - V.t) * k), e); }
    },
    toucher(s, x, y, L, H) { const V = voisins(L, H, s), dv = Math.hypot(x - V.velours[0], y - V.velours[1]), dl = Math.hypot(x - V.lin[0], y - V.lin[1]); if (Math.min(dv, dl) > V.R) return null; const q = dv < dl ? 'v' : 'l'; return { q, dx: s[q + 'x'] - x / L, dy: s[q + 'y'] - y / H }; },
    glisser(s, p, x, y, L, H) { s[p.q + 'x'] = clamp(x / L + p.dx, 0, 1); s[p.q + 'y'] = clamp(y / H + p.dy, 0, 1); },
    echantillons(s, L, H) { const V = voisins(L, H, s); return V.cases.map((p) => [p[0] + (V.t >> 1), p[1] + (V.t >> 1)]); }
  });

  /* ══════════ Poggendorff : la corde derrière la cheminée, un soir de neige ══════════ */
  function corde(L, H) {
    const x0 = Math.round(L * 0.39), x1 = Math.round(L * 0.61), p = Math.min(1.1, H / L * 0.55), y = (x) => H * 0.5 - (x - L / 2) * p;
    return { x0, x1, p, y, ga: L * 0.09, dr: L * 0.915, haut: Math.round(H * 0.17) };
  }
  function toitsDeNeige(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, C = corde(L, H), hz = H * 0.8;
    ciel(c, L, hz * 1.04, { gamme: [[0, '#2f4478'], [0.35, '#5f76a6'], [0.62, '#a3a6c4'], [0.84, '#eec4a4'], [1, '#ffd79c']], soleil: [0.3, 0.95], lueur: [0, 0.6, 0.55, [255, 214, 160]], graine: 21, nuages: { seuil: 0.55, doux: 0.2, f: 1.7, etire: 0.4, clair: '#f3d6c8', ombre: '#7e88b2', force: 0.6 } });
    const m1 = (x) => H * (0.02 + 0.06 * fbm(x * 3 + 5, 1, 4)), m2 = (x) => H * (0.0 + 0.045 * fbm(x * 4 + 15, 3, 4));
    colline(c, L, H, hz, m1, '#a9aecb', '#dcc6c4', H * 0.05); colline(c, L, H, hz + H * 0.02, m2, '#8790b8', '#b9b0c4', H * 0.05); bois(c, L, hz + H * 0.02, m2, 46, u * 0.014, ['#6d779f', '#7d86ac', '#5f6a94'], 2);
    /* le bourg enneigé, du fond vers nous */
    const N1 = { neige: '#f3ecf0', neige2: '#c3cbe6', neige3: '#8b97c4', tuiles: ['#4a3550', '#55405a'], brique: '#7d4c4a' };
    const v = { halo: 2.2, force: 0.42, cadre: '#4a3432' };
    const M = P0
      ? [[-0.02, 0.86, 0.24, 0.05], [0.24, 0.855, 0.2, 0.045], [0.6, 0.86, 0.2, 0.055], [0.8, 0.87, 0.24, 0.05]]
      : [[0.0, 0.85, 0.15, 0.07], [0.17, 0.86, 0.13, 0.06], [0.63, 0.86, 0.14, 0.07], [0.78, 0.86, 0.16, 0.06]];
    M.forEach(([x, y, l, h], i) => { maison(c, x * L, y * H, l * L, h * H, Object.assign({ murs: [[0, '#9c8fa6'], [1, '#6c6790']], fenetres: [[0.12, 0.7, 0.12, 0.42, i === 1], [0.42, 0.7, 0.12, 0.42], [0.72, 0.7, 0.12, 0.42, i === 2]], cheminees: [[i & 1 ? 0.2 : 0.72, 1.15]], vitres: v, rangs: 5 }, N1)); fumee(c, (x + l * (i & 1 ? 0.24 : 0.76)) * L, (y - h * 1.75) * H, u * 0.008, 16, '236,226,232', i & 1 ? 0.4 : -0.3, 0.34); });
    { const x = L * (P0 ? 0.245 : 0.31), w = u * 0.05, y = H * 0.86; ton(c, x, y - w * 3.4, w, w * 3.6, degrade(c, x, 0, x + w, 0, [[0, '#b6a4b0'], [1, '#6e688e']])); poly(c, [[x - w * 0.16, y - w * 3.4], [x + w * 0.5, y - w * 6], [x + w * 1.16, y - w * 3.4]], '#4e4468'); poly(c, [[x - w * 0.16, y - w * 3.4], [x + w * 0.5, y - w * 6], [x + w * 0.42, y - w * 3.7]], '#eef0fa'); ton(c, x + w * 0.36, y - w * 2.9, w * 0.28, w * 0.6, '#ffc868'); }
    /* les deux grandes maisons du premier plan : leur bas sort du tableau */
    maison(c, L * -0.1, H * 1.03, L * (P0 ? 0.42 : 0.34), H * 0.1, Object.assign({}, N1, { murs: [[0, '#8f7f8e'], [1, '#5c557a']], fenetres: [[0.36, 0.86, 0.13, 0.6], [0.64, 0.86, 0.13, 0.6]], vitres: v, toit: 0.9, rangs: 5 }));
    maison(c, L * (P0 ? 0.68 : 0.72), H * 1.04, L * 0.46, H * 0.11, Object.assign({}, N1, { murs: [[0, '#a08c94'], [1, '#645c80']], fenetres: [[0.16, 0.86, 0.12, 0.6], [0.44, 0.86, 0.12, 0.6]], vitres: v, toit: 0.8, rangs: 5 }));
    for (const [x, y, h] of P0 ? [[0.3, 1.0, 0.24], [0.02, 0.93, 0.13], [0.67, 1.01, 0.2], [0.98, 0.955, 0.12]] : [[0.27, 1.0, 0.26], [0.33, 1.02, 0.18], [0.66, 1.02, 0.24], [0.99, 0.95, 0.14]]) { piece(c, 'nat', 5, x * L, y * H, h * u, { teinte: 'rgba(48,52,96,.74)' }); piece(c, 'nat', 5, x * L - u * 0.003, y * H - h * u * 0.035, h * u * 0.95, { teinte: 'rgba(236,238,250,.93)', alpha: 0.6 }); }
    fumee(c, L * 0.44, C.haut - u * 0.07, u * 0.014, 24, '232,226,236', -0.45, 0.4);
    /* les deux mâts où la corde est nouée */
    const mat = (x, y0, y1) => { const w = u * 0.017; ton(c, x - w / 2, y0, w, y1 - y0, degrade(c, x - w / 2, 0, x + w / 2, 0, [[0, '#a87a58'], [0.4, '#5a3a30'], [1, '#22141c']])); c.beginPath(); c.ellipse(x, y0, w * 0.9, w * 0.55, 0, 0, TAU); c.fillStyle = '#f6f2f6'; c.fill(); };
    mat(C.ga, C.y(C.ga) - u * 0.1, H * 0.9); mat(C.dr, C.y(C.dr) - H * 0.16 < H * 0.03 ? H * 0.03 : C.y(C.dr) - H * 0.16, H * 0.93);
    for (let i = 0; i < 130; i++) { const x = bruit(i * 2.7, 3) * 1.3 - 0.15, y = bruit(i * 4.1, 6) * 1.3 - 0.15; disque(c, x * L, y * H, u * (0.0016 + 0.0024 * bruit(i, 9)), 'rgba(255,250,250,' + (0.3 + 0.5 * bruit(i, 12)) + ')'); }
    coins(c, L, H, 0.3);
  }
  function souche(c, l, h) {      // la cheminée seule, peinte à part : ses deux bords restent des droites exactes
    const b = l / 4.6, B = ['#96503c', '#a65c44', '#88463a', '#b06a4c', '#7a3e38'];
    ton(c, 0, 0, l, h, '#b9a698');
    for (let j = 0; j * b * 0.46 < h; j++) for (let i = -1; i < 6; i++) { const x = (i + (j & 1) * 0.5) * b, y = j * b * 0.46, z = bruit(i * 5.1 + j * 3.3, j * 1.7); c.fillStyle = B[(z * 5) | 0]; c.beginPath(); c.roundRect(x + b * 0.03, y + b * 0.03, b * 0.94, b * 0.4, b * 0.04); c.fill(); trait(c, x + b * 0.08, y + b * 0.06, x + b * 0.9, y + b * 0.06, 'rgba(255,214,176,.45)', b * 0.045); trait(c, x + b * 0.08, y + b * 0.41, x + b * 0.92, y + b * 0.41, 'rgba(30,8,20,.4)', b * 0.05); if (z > 0.72) { c.beginPath(); c.ellipse(x + b * 0.5, y + b * 0.05, b * 0.42, b * 0.05, 0, 0, TAU); c.fillStyle = 'rgba(244,242,250,.9)'; c.fill(); } }
    ton(c, 0, 0, l, h, degrade(c, 0, 0, l, 0, [[0, 'rgba(255,196,140,.34)'], [0.3, 'rgba(255,196,140,0)'], [0.65, 'rgba(40,24,70,.16)'], [1, 'rgba(26,16,56,.62)']]));
    ton(c, 0, 0, l, h * 0.06, degrade(c, 0, 0, 0, h * 0.06, [[0, 'rgba(20,10,30,.6)'], [1, 'rgba(20,10,30,0)']]));
  }
  function couronne(c, l, h) {     // chapeau de pierre enneigé, mitres et chouette
    const e = l * 0.09, w = l - 2 * e, y = h * 0.86;
    for (const k of [0.16, 0.44]) { const x = e + w * k; ton(c, x, y - h * 0.3, w * 0.19, h * 0.3, degrade(c, x, 0, x + w * 0.19, 0, [[0, '#d08a62'], [0.4, '#9a5240'], [1, '#4c2634']])); c.beginPath(); c.ellipse(x + w * 0.095, y - h * 0.3, w * 0.12, h * 0.022, 0, 0, TAU); c.fillStyle = '#f4f0f6'; c.fill(); }
    ton(c, 0, y - h * 0.02, l, h * 0.15, degrade(c, 0, 0, l, 0, [[0, '#e6d2c0'], [0.4, '#a8988f'], [1, '#554c66']])); ton(c, 0, y + h * 0.09, l, h * 0.05, 'rgba(24,12,34,.5)');
    c.beginPath(); c.moveTo(-1, y + h * 0.015); for (let i = 0; i <= 10; i++) c.quadraticCurveTo((i - 0.5) / 10 * l, y - h * (0.075 + 0.03 * bruit(i, 2)), i / 10 * l, y - h * (0.03 + 0.03 * bruit(i, 5))); c.lineTo(l + 1, y + h * 0.02); for (let i = 10; i >= 0; i--) c.quadraticCurveTo((i + 0.5) / 10 * l, y + h * (0.03 + 0.05 * bruit(i, 8)), i / 10 * l, y + h * 0.01); c.closePath(); c.fillStyle = degrade(c, 0, y - h * 0.08, 0, y + h * 0.05, [[0, '#fffaf6'], [1, '#a9b4d8']]); c.fill();
    piece(c, 'bib', 28, e + w * 0.8, y - h * 0.005, h * 0.62, { teinte: 'rgba(60,50,90,.12)' });
  }
  def({
    id: 'poggendorff', cadre: 5, nom: 'La corde et la cheminée', famille: 'Les lignes impossibles', phrase: 'La corde ressort-elle au bon endroit ? Ajuste le bout de droite.',
    huile: true,
    legende: { titre: 'L’angle trompe', texte: 'Au départ, les deux bouts sont exactement dans le prolongement l’un de l’autre. Là où une oblique rencontre un bord vertical, ton regard écarte l’angle aigu, et le bout de droite paraît trop haut. (Johann Poggendorff, 1860.)' },
    instrument: 'regle', params: [],
    creer: () => ({ dy: 0, taille: 1, valide: false }),
    ajuste: { nom: 'Fais glisser le bout de droite jusqu’à ce qu’il prolonge l’autre, puis valide.', ecart: (s) => s.taille - 1 },
    suite: () => '',
    dessiner(c, L, H, s, k) {
      const C = corde(L, H), u = Math.min(L, H), ep = Math.max(3, u * 0.012), dy = (s.taille - 1) * H, l = C.x1 - C.x0;
      poser(c, 'neige', L, H, toitsDeNeige, { graine: 51, sens: (x, y) => (y < 0.75 ? 0.3 * (bruit(x * 4, y * 5) - 0.5) : 0.1) });
      const bout = (xa, xb, d, m) => {
        trait(c, xa, C.y(xa) + d, xb, C.y(xb) + d, '#170d12', ep); trait(c, xa, C.y(xa) + d - ep * 0.14, xb, C.y(xb) + d - ep * 0.14, '#5c4034', ep * 0.24);
        ton(c, m - u * 0.014, C.y(m) + d - u * 0.018, u * 0.028, u * 0.036, '#2a1814'); for (const q of [-0.011, -0.002, 0.007]) ton(c, m - u * 0.015, C.y(m) + d + u * q, u * 0.03, u * 0.005, '#b08a5c');
      };
      c.lineCap = 'butt'; bout(C.ga, C.x0 + 1, 0, C.ga); bout(C.x1 - 1, C.dr, dy, C.dr);
      c.globalAlpha = 1 - 0.82 * k;
      c.drawImage(peindre('souche', l, H - C.haut, souche, { images: OBJ, taille: 1.6, relief: 0.9, sens: () => 0.05, graine: 52 }), C.x0, C.haut);
      const e = Math.round(l * 0.11), hc = Math.round(Math.min(l * 0.95, C.haut + l * 0.12)); c.drawImage(peindre('couronne', l + 2 * e, hc, couronne, { images: OBJ, decoupe: '#7c88b0', taille: 1.7, relief: 0.8, graine: 53 }), C.x0 - e, C.haut - Math.round(hc * 0.86));
      c.globalAlpha = 1;
      if (k > 0) { c.globalAlpha = k; trait(c, C.ga, C.y(C.ga), C.dr, C.y(C.dr), '#e8301e', Math.max(1.5, ep * 0.4)); c.globalAlpha = 1; }
    },
    toucher(s, x, y, L, H) { return x > L / 2 ? { y, v: s.taille } : null; },
    glisser(s, p, x, y, L, H) { s.taille = clamp(p.v + (y - p.y) / H, 0.8, 1.2); s.valide = false; }
  });

  /* ══════════ Zöllner : les épis du soir ══════════ */
  function moisson(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, hz = H * 0.56;
    ciel(c, L, hz * 1.03, { gamme: [[0, '#8fa6c4'], [0.35, '#d9c3b0'], [0.7, '#fbd08a'], [1, '#ffe6ac']], soleil: [0.62, 0.86], lueur: [0, 0.5, 0.95, [255, 240, 190]], graine: 33, nuages: { seuil: 0.54, doux: 0.2, f: 1.8, etire: 0.4, clair: '#fff0cc', ombre: '#c49a94', force: 0.75 } });
    disque(c, L * 0.62, hz * 0.86, u * 0.05, '#fffbe6'); lueur(c, L * 0.62, hz * 0.86, u * 0.4, '255,240,180', 0.8);
    const m1 = (x) => H * (0.012 + 0.05 * fbm(x * 3 + 2, 9, 4)), m2 = (x) => H * (0.0 + 0.03 * fbm(x * 4 + 8, 5, 4));
    colline(c, L, H, hz, m1, '#c79a8e', '#efc08e', H * 0.05); colline(c, L, H, hz + H * 0.012, m2, '#a8866e', '#d8a870', H * 0.04); bois(c, L, hz + H * 0.012, m2, 40, u * 0.016, ['#94805e', '#86745a', '#a08a62'], 12, 0, 0.5);
    maison(c, L * (P0 ? 0.13 : 0.16), hz + H * 0.016, u * 0.15, u * 0.055, { murs: [[0, '#d9b79a'], [1, '#e9cfa8']], tuiles: ['#a8604a', '#b8705a'], fenetres: [[0.15, 0.7, 0.13, 0.4], [0.45, 0.7, 0.13, 0.4], [0.74, 0.7, 0.13, 0.4]], vitres: { halo: 1.4, force: 0.3 }, cheminees: [[0.7, 1.2]], rangs: 4 }); piece(c, 'nat', 12, L * (P0 ? 0.36 : 0.32), hz + H * 0.022, u * 0.13, { teinte: 'rgba(150,120,80,.5)' }); fumee(c, L * (P0 ? 0.13 : 0.16) + u * 0.11, hz - u * 0.1, u * 0.006, 12, '255,240,220', 0.4, 0.5);
    /* les blés, vague après vague */
    champ(c, 0, hz + H * 0.014, L, H - hz - H * 0.014, (a, b, s) => { const z = 1 / (0.06 + b), w = fbm((a - 0.5) * z * 1.1 * L / u, z * 2.2, 4), f = bruit((a - 0.5) * 210 * (0.3 + z * 0.12), b * 34 + w * 3), l = clamp(0.35 + (w - 0.5) * 1.3 + (f - 0.5) * 0.5 + 0.3 * Math.exp(-((a - 0.62) * (a - 0.62)) * 14), 0, 1), k = pas(0, 0.9, b); s[0] = mix(mix(206, 178, k), mix(255, 250, k), l); s[1] = mix(mix(148, 118, k), mix(222, 206, k), l); s[2] = mix(mix(78, 50, k), mix(140, 118, k), l); }, 460);
    for (let i = 0; i < 60; i++) { const t = Math.pow(bruit(i * 1.9, 2), 1.4), y = hz + H * (0.05 + 0.4 * t), x = bruit(i * 3.3, 7) * 1.3 * L - 0.15 * L, r = u * (0.005 + 0.02 * t); trait(c, x, y, x + r * 0.4, y + r * 4, '#8a8a4a', Math.max(1, r * 0.16)); c.beginPath(); c.ellipse(x - r * 0.4, y, r * 0.8, r * 0.7, 0.3, 0, TAU); c.ellipse(x + r * 0.4, y - r * 0.1, r * 0.8, r * 0.75, -0.3, 0, TAU); c.fillStyle = i % 3 ? '#e4573c' : '#f0785a'; c.fill(); disque(c, x, y, r * 0.25, '#5a2420'); }
    ton(c, 0, 0, L, H, 'rgba(255,236,196,.16)');
  }
  function epi(c, x, y, a, l, w) {       // une barbe exacte : la même droite de part et d'autre de la tige, un grain à chaque pied
    const dx = Math.sin(a) * l, dy = Math.cos(a) * l; trait(c, x - dx, y - dy, x + dx, y + dy, '#45260a', w * 0.8);
    for (const v of [-1, 1]) {
      c.save(); c.translate(x, y); c.rotate(Math.atan2(v * dy, v * dx));
      const g = (e, p) => { c.beginPath(); c.moveTo(l * 0.02, 0); c.bezierCurveTo(l * 0.18, -w * 1.55 * e, l * 0.46, -w * 1.45 * e, l * 0.74, 0); c.bezierCurveTo(l * 0.46, w * 1.45 * p, l * 0.18, w * 1.55 * p, l * 0.02, 0); };
      g(1, 1); c.fillStyle = '#45260a'; c.fill(); c.translate(l * 0.035, 0); c.scale(0.9, 0.66); g(1, 1); c.fillStyle = '#a86a1e'; c.fill(); g(1, -0.1); c.fillStyle = '#e8b458'; c.fill(); c.restore();
    }
  }
  def({
    id: 'zollner', cadre: 7, nom: 'Les épis du soir', famille: 'Les lignes impossibles', phrase: 'Les tiges semblent se pencher les unes vers les autres.',
    huile: true,
    legende: { titre: 'Toutes parallèles', texte: 'Les tiges sont droites, verticales et parallèles. Les barbes en biais font paraître l’angle aigu plus ouvert qu’il n’est, et chaque tige semble pivoter à l’opposé de ses barbes. (Johann Zöllner, 1860.)' },
    instrument: 'regle', params: [{ cle: 'a', nom: 'Inclinaison des barbes', type: 'curseur', min: 15, max: 90, pas: 1, valeur: 34, unite: '°' }],
    creer: () => ({ a: 34 }),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), n = L < H ? 5 : 7, dx = L / n, a = s.a * Math.PI / 180, l = dx * 0.45, w = Math.max(2.2, u * 0.0115);
      poser(c, 'moisson', L, H, moisson, { graine: 61, relief: 0.75, sens: (x, y) => (y > 0.6 ? 1.45 : 0.1) });
      c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const x = Math.round((i + 0.5) * dx), sens = i & 1 ? 1 : -1;
        c.globalAlpha = 1 - k; for (let y = -l + (i & 1) * u * 0.02; y < H + l; y += u * 0.064) epi(c, x, y, sens > 0 ? a : Math.PI - a, l, w); c.globalAlpha = 1;
        const e = Math.max(3, Math.round(u * 0.015)); ton(c, x - (e >> 1), 0, e, H, '#3a2008'); ton(c, x - (e >> 1), 0, Math.max(1, Math.round(e * 0.3)), H, '#c98a34');
      }
    }
  });

  /* ══════════ figure ambiguë : la cage du serin ══════════ */
  function chambreDuSerin(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, a = u * 0.5, d = a * 0.42, yt = H * (P0 ? 0.86 : 0.88);
    champ(c, 0, 0, L, H, (x, y, s) => { const X = x * L / u, Y = y * H / u, l = 0.42 + 0.75 * Math.exp(-((X - L / u * 0.42) * (X - L / u * 0.42) + (Y - H / u * 0.46) * (Y - H / u * 0.46)) * 1.7), n = 0.95 + 0.1 * fbm(X * 5, Y * 5, 4), r = Math.sin(X * 34) > 0.55 ? 0.94 : 1, q = l * n * r; s[0] = 236 * q; s[1] = 206 * q * (0.95 + 0.05 * l); s[2] = 152 * q * (0.86 + 0.14 * l); }, 460);
    /* semis de fleurettes du papier peint, éteint derrière la cage */
    for (let j = 0; j < 14; j++) for (let i = 0; i < 12; i++) { const x = (i + (j & 1) * 0.5) * u * 0.184, y = j * u * 0.13; const k = 0.12 + 0.3 * pas(0.3, 0.5, Math.hypot(x - L / 2, y - H / 2) / u); for (let q = 0; q < 5; q++) disque(c, x + Math.cos(q * TAU / 5) * u * 0.011, y + Math.sin(q * TAU / 5) * u * 0.011, u * 0.0075, 'rgba(150,64,50,' + k + ')'); trait(c, x, y + u * 0.016, x + u * 0.004, y + u * 0.042, 'rgba(70,90,50,' + k + ')', Math.max(1, u * 0.004)); }
    /* rideau et fenêtre au crépuscule, sur le côté */
    const fx = L * (P0 ? 0.86 : 0.88), fl = L * 0.2; if (!P0) { fenetre(c, fx - u * 0.06, H * 0.18, u * 0.3, u * 0.46, { eteinte: true, cadre: '#6b4a30' }); }
    for (const v of P0 ? [0] : [0, 1]) { const x = v ? 0 : L - fl * (P0 ? 0.62 : 0.5), l = v ? L * 0.06 : fl * 0.7; champ(c, x, 0, l, yt, (p, q, s) => { const w = 0.5 + 0.5 * Math.sin(p * 17 + Math.sin(q * 3) * 1.2 + (v ? 2 : 0)), k = 0.35 + 0.75 * w; s[0] = 132 * k; s[1] = 40 * k; s[2] = 38 * k; s[3] = v ? 1 : pas(0, 0.05, p - 0.12 * (1 - Math.sin(q * 2.8 + 0.2)) + 0.03); }, 300); }
    /* le dessous : console de noyer et ses objets */
    tx(c, 'au-tx-noyer', 0, yt, L, H - yt, u * 0.5, '#3a2113'); ton(c, 0, yt, L, H - yt, degrade(c, 0, yt, 0, H, [[0, 'rgba(255,196,130,.42)'], [0.18, 'rgba(255,170,90,.12)'], [0.24, 'rgba(12,4,0,.62)'], [1, 'rgba(12,4,0,.5)']])); trait(c, 0, yt, L, yt, '#ffd9a0', Math.max(1.5, u * 0.005));
    for (const [x0, x1] of P0 ? [[0.05, 0.48], [0.52, 0.95]] : [[0.04, 0.33], [0.355, 0.645], [0.67, 0.96]]) { const y0 = yt + (H - yt) * 0.4, y1 = H * 1.02, X = x0 * L, l = (x1 - x0) * L; ton(c, X, y0, l, y1 - y0, 'rgba(255,170,90,.1)'); trait(c, X, y0, X + l, y0, 'rgba(255,206,150,.55)', Math.max(1.5, u * 0.006)); trait(c, X, y0, X, y1, 'rgba(255,206,150,.35)', Math.max(1.5, u * 0.005)); trait(c, X + l, y0, X + l, y1, 'rgba(6,2,0,.8)', Math.max(1.5, u * 0.007)); disque(c, X + l / 2, mix(y0, H, 0.55), u * 0.021, laiton(c, X + l / 2 - u * 0.02, mix(y0, H, 0.55) - u * 0.02, X + l / 2 + u * 0.02, mix(y0, H, 0.55) + u * 0.02)); }
    const yp = yt + (H - yt) * 0.14;
    if (P0) { piece(c, 'bib', 0, L * 0.17, yp, u * 0.18, { ombre: 1 }); piece(c, 'dej', 25, L * 0.42, yp, u * 0.17, { ombre: 0.9 }); piece(c, 'hor', 0, L * 0.66, yp, u * 0.2, { ombre: 1 }); piece(c, 'bib', 25, L * 0.9, yp, u * 0.2, { ombre: 1 }); }
    else { piece(c, 'bib', 0, L * 0.12, yp, u * 0.17, { ombre: 1 }); piece(c, 'dej', 25, L * 0.24, yp, u * 0.16, { ombre: 0.9 }); piece(c, 'hor', 0, L * 0.77, yp, u * 0.2, { ombre: 1 }); piece(c, 'bib', 25, L * 0.88, yp, u * 0.21, { ombre: 1 }); }
    lueur(c, L * (P0 ? 0.9 : 0.88), yp - u * 0.15, u * 0.42, '255,190,100', 0.6);
    /* l'ombre portée de la cage : la même figure, à plat ; elle ne trahit aucune des deux lectures */
    const G = cage(L, H), o = u * 0.045; c.globalAlpha = 0.2; for (const [p, q] of G.aretes) trait(c, p[0] + o, p[1] + o * 1.1, q[0] + o, q[1] + o * 1.1, '#4a2410', G.ep * 1.6); c.globalAlpha = 1; void d;
    coins(c, L, H, 0.45);
  }
  function cage(L, H) {
    const u = Math.min(L, H), P0 = L < H, a = u * 0.46, d = a * 0.42, x = L / 2 - (a + d) / 2, y = H * (P0 ? 0.47 : 0.49) - (a - d) / 2, F = [[x, y], [x + a, y], [x + a, y + a], [x, y + a]], B = F.map((p) => [p[0] + d, p[1] - d]), aretes = [];
    for (let i = 0; i < 4; i++) { aretes.push([F[i], F[(i + 1) % 4]], [B[i], B[(i + 1) % 4]], [F[i], B[i]]); }
    /* barreaux fins, sur les quatre côtés debout : autant sur chaque façade */
    const fins = []; for (const S of [F, B]) for (let i = 1; i < 6; i++) fins.push([[mix(S[0][0], S[1][0], i / 6), S[0][1]], [mix(S[3][0], S[2][0], i / 6), S[3][1]]]); for (const k of [0, 1]) for (let i = 1; i < 3; i++) fins.push([[mix(F[k][0], B[k][0], i / 3), mix(F[k][1], B[k][1], i / 3)], [mix(F[3 - k][0], B[3 - k][0], i / 3), mix(F[3 - k][1], B[3 - k][1], i / 3)]]);
    return { u, a, d, x, y, F, B, aretes, fins, ep: Math.max(3, u * 0.014), cx: L / 2, cy: y + (a - d) / 2 };
  }
  function serin(n) {
    return peindre('serin', n, n, (c) => {
      const e = n; c.lineCap = 'round'; trait(c, e * 0.12, e * 0.8, e * 0.88, e * 0.8, '#6a4424', e * 0.045); trait(c, e * 0.12, e * 0.79, e * 0.88, e * 0.79, '#d8a468', e * 0.014);
      poly(c, [[e * 0.36, e * 0.62], [e * 0.1, e * 0.94], [e * 0.16, e * 0.97], [e * 0.24, e * 0.94], [e * 0.46, e * 0.72]], '#a87818');
      c.beginPath(); c.moveTo(e * 0.3, e * 0.66); c.bezierCurveTo(e * 0.3, e * 0.42, e * 0.46, e * 0.36, e * 0.52, e * 0.26); c.bezierCurveTo(e * 0.56, e * 0.14, e * 0.76, e * 0.14, e * 0.78, e * 0.29); c.bezierCurveTo(e * 0.8, e * 0.4, e * 0.76, e * 0.5, e * 0.72, e * 0.6); c.bezierCurveTo(e * 0.66, e * 0.78, e * 0.44, e * 0.82, e * 0.3, e * 0.66); c.closePath(); const g = c.createRadialGradient(e * 0.56, e * 0.34, 0, e * 0.56, e * 0.5, e * 0.42); g.addColorStop(0, '#fff2a0'); g.addColorStop(0.45, '#f6c92c'); g.addColorStop(1, '#b87a10'); c.fillStyle = g; c.fill();
      c.beginPath(); c.moveTo(e * 0.5, e * 0.42); c.bezierCurveTo(e * 0.64, e * 0.5, e * 0.52, e * 0.68, e * 0.24, e * 0.82); c.bezierCurveTo(e * 0.3, e * 0.64, e * 0.34, e * 0.48, e * 0.5, e * 0.42); c.fillStyle = degrade(c, e * 0.5, e * 0.4, e * 0.3, e * 0.8, [[0, '#e0aa24'], [1, '#7a5a1c']]); c.fill(); for (let i = 0; i < 4; i++) trait(c, e * (0.48 - i * 0.03), e * (0.52 + i * 0.05), e * (0.32 - i * 0.02), e * (0.68 + i * 0.035), 'rgba(255,236,150,.8)', e * 0.012);
      poly(c, [[e * 0.77, e * 0.25], [e * 0.89, e * 0.3], [e * 0.77, e * 0.33]], '#e8925a'); disque(c, e * 0.695, e * 0.255, e * 0.026, '#140c08'); disque(c, e * 0.703, e * 0.247, e * 0.009, '#fff'); for (const x of [0.5, 0.58]) trait(c, e * x, e * 0.73, e * (x + 0.01), e * 0.79, '#c98a6a', e * 0.018);
    }, { decoupe: '#e0b54a', taille: 2.2, relief: 0.8, graine: 6 });
  }
  def({
    id: 'cage', cadre: 4, nom: 'La cage à deux façades', famille: 'Les figures qui hésitent', phrase: 'Quelle façade est devant ? Fixe la cage un moment.',
    huile: true,
    legende: { titre: 'Deux cages en une', texte: 'Ces tiges dessinent aussi bien une cage vue d’en haut qu’une cage vue d’en bas. Faute d’ombres ou de recouvrements, ton cerveau essaie l’une puis l’autre. Révéler en choisit une. (D’après le cube de Louis-Albert Necker, 1832.)' },
    instrument: 'regle', params: [],
    creer: () => ({ face: 0 }),
    dessiner(c, L, H, s, k) {
      const G = cage(L, H), ep = G.ep, u = G.u;
      poser(c, 'serinette', L, H, chambreDuSerin, { graine: 71, relief: 0.5, sens: () => 1.4 });
      c.lineCap = 'round';
      const n = Math.round(u * 0.17); c.drawImage(serin(n), Math.round(G.cx - n / 2), Math.round(G.cy - n * 0.62));
      if (k > 0) { c.globalAlpha = 0.72 * k; poly(c, s.face ? G.B : G.F, '#7a4a86'); c.globalAlpha = 1; }
      const h = G.y - G.d / 2; trait(c, G.cx, 0, G.cx, h - ep * 2.4, '#3a2208', ep * 0.55); for (let y = 0; y < h - ep * 3; y += ep * 2.2) { c.beginPath(); c.ellipse(G.cx, y, ep * 0.42, ep * 0.95, 0, 0, TAU); c.strokeStyle = '#d8a850'; c.lineWidth = Math.max(1, ep * 0.26); c.stroke(); } c.beginPath(); c.arc(G.cx, h - ep * 1.3, ep * 1.4, 0, TAU); c.lineWidth = ep * 0.6; c.strokeStyle = '#3a2208'; c.stroke(); c.lineWidth = ep * 0.26; c.strokeStyle = '#f0c870'; c.stroke();
      /* toutes les tiges sont égales : aucune ne passe devant une autre */
      for (const [p, q] of G.fins) trait(c, p[0], p[1], q[0], q[1], 'rgba(74,44,14,.62)', Math.max(1, ep * 0.2));
      for (const [p, q] of G.aretes) trait(c, p[0], p[1], q[0], q[1], '#33200a', ep); for (const [p, q] of G.aretes) trait(c, p[0], p[1], q[0], q[1], '#b98434', ep * 0.6); for (const [p, q] of G.aretes) trait(c, p[0] - ep * 0.1, p[1] - ep * 0.1, q[0] - ep * 0.1, q[1] - ep * 0.1, '#ffe3a0', ep * 0.17);
      for (const p of [...G.F, ...G.B]) { disque(c, p[0], p[1], ep * 1.1, '#33200a'); disque(c, p[0], p[1], ep * 0.8, '#d09a44'); disque(c, p[0] - ep * 0.24, p[1] - ep * 0.24, ep * 0.28, '#fff0c0'); }
    },
    toucher(s) { s.face ^= 1; return null; }
  });
})(window.AU);

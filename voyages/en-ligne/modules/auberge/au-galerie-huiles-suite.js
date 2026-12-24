/* L'Auberge · seconde salle des huiles : ce qui bouge, les couleurs fantômes, les droites. Même main que au-galerie-huiles.js :
   décor peint une fois par AU.huile, stimulus exact par-dessus. `anime` : le tableau bouge (toujours annoncé) ; t = secondes d'observation. */
(function (AU) {
  'use strict';
  const P = AU.peintre, Hu = AU.huile, Q = AU.pinceau, { def, rgb, disque, trait, poly, ombre, ton, degrade, halo, laiton, clamp, NEUTRE } = P, { champ, fbm, bruit, mix, pas, toile, piece, peindre } = Hu;
  const { ciel, colline, bois, toit, fenetre, maison, fumee, feuille, lueur, coins, poser, voile, sous, tx, OBJ, flamme } = Q, TAU = Math.PI * 2;
  const rond = (c, x, y, l, h, r, f) => { c.beginPath(); c.roundRect(x, y, l, h, r); c.fillStyle = f; c.fill(); };
  const cerne = (c, x, y, r, f, w) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = f; c.lineWidth = w; c.stroke(); };
  const tombee = (c, u, fn) => { c.save(); c.shadowColor = 'rgba(6,2,0,.75)'; c.shadowBlur = u * 0.035; c.shadowOffsetX = u * 0.008; c.shadowOffsetY = u * 0.016; fn(); c.restore(); };
  const bronze = (c, x, y, r, w) => { cerne(c, x, y, r, laiton(c, x - r, y - r, x + r, y + r), w); cerne(c, x, y, r - w * 0.42, 'rgba(30,14,2,.65)', w * 0.14); cerne(c, x, y, r + w * 0.42, 'rgba(30,14,2,.65)', w * 0.14); cerne(c, x, y, r - w * 0.12, 'rgba(255,240,190,.5)', w * 0.1); };
  const vis = (c, x, y, r, a) => { disque(c, x + r * 0.2, y + r * 0.35, r * 1.1, 'rgba(20,8,0,.6)'); disque(c, x, y, r, laiton(c, x - r, y - r, x + r, y + r)); trait(c, x - Math.cos(a) * r * 0.7, y - Math.sin(a) * r * 0.7, x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, '#3a2208', r * 0.24); };
  /* panneau de ronce encadré de moulures, éclairé d'en haut à gauche */
  function lambris(c, L, H, sombre) {
    const u = Math.min(L, H), m = u * 0.045; tx(c, 'au-tx-ronce', 0, 0, L, H, u * 0.85, '#4a2a15'); voile(c, L, H, sombre || '#9c7458');
    for (const [k, w, a, b] of [[1, 0.012, 'rgba(255,206,140,.55)', 'rgba(8,3,0,.75)'], [1.5, 0.006, 'rgba(8,3,0,.6)', 'rgba(255,206,140,.4)']]) { const e = m * k; trait(c, e, e, L - e, e, b, u * w); trait(c, e, e, e, H - e, b, u * w); trait(c, e, H - e, L - e, H - e, a, u * w); trait(c, L - e, e, L - e, H - e, a, u * w); }
    lueur(c, L * 0.12, 0, u * 0.95, '255,190,110', 0.45);
  }

  /* ══════════ Pinna-Brelstaff : le cadran qui tourne quand on s'approche ══════════ */
  function etabliHorloger(c, L, H) {
    const u = Math.min(L, H), cx = L / 2, cy = H / 2, R = u * 0.47; lambris(c, L, H);
    const rouage = (x, y, r, n, coul) => { c.save(); c.translate(x, y); tombee(c, u, () => { c.beginPath(); for (let i = 0; i < n * 4; i++) { const a = i * TAU / (n * 4), q = (i % 4 < 2 ? 1 : 0.86) * r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.moveTo(r * 0.66, 0); c.arc(0, 0, r * 0.66, 0, TAU, true); c.fillStyle = coul || laiton(c, -r, -r, r, r); c.fill('evenodd'); c.lineWidth = r * 0.12; c.strokeStyle = coul || laiton(c, -r, -r, r, r); for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * TAU / 5) * r * 0.7, Math.sin(i * TAU / 5) * r * 0.7); c.stroke(); } disque(c, 0, 0, r * 0.2, laiton(c, -r * 0.2, -r * 0.2, r * 0.2, r * 0.2)); }); disque(c, 0, 0, r * 0.08, '#2a1606'); c.restore(); };
    if (H > L) {
      const y0 = (cy - R) * 0.5, y1 = H - y0; rouage(L * 0.17, y0 * 1.02, u * 0.1, 16); rouage(L * 0.305, y0 * 0.72, u * 0.06, 11, '#a8683c'); piece(c, 'hor', 4, L * 0.55, y0 + u * 0.1, u * 0.22, { couche: 1 }); piece(c, 'hor', 3, L * 0.84, y0 + u * 0.12, u * 0.22, { couche: 1 });
      piece(c, 'hor', 14, L * 0.17, y1 + u * 0.1, u * 0.19, { ombre: 1 }); piece(c, 'hor', 28, L * 0.42, y1 + u * 0.1, u * 0.17, { ombre: 1 }); piece(c, 'hor', 18, L * 0.63, y1 + u * 0.06, u * 0.12, { couche: 1, angle: 0.3 }); rouage(L * 0.84, y1 * 1.0, u * 0.1, 16); rouage(L * 0.72, y1 + u * 0.09, u * 0.05, 9, '#a8683c');
    } else {
      const x0 = (cx - R) * 0.5; piece(c, 'hor', 4, x0, H * 0.45, u * 0.36, { couche: 1 }); rouage(x0 * 0.8, H * 0.62, u * 0.085, 15); rouage(x0 * 1.55, H * 0.7, u * 0.05, 9, '#a8683c'); piece(c, 'hor', 14, x0, H * 0.96, u * 0.18, { ombre: 1 });
      piece(c, 'hor', 3, L - x0, H * 0.33, u * 0.24, { couche: 1 }); piece(c, 'hor', 18, L - x0, H * 0.5, u * 0.13, { couche: 1, angle: 0.4 }); rouage(L - x0 * 0.9, H * 0.65, u * 0.09, 15); piece(c, 'hor', 28, L - x0, H * 0.96, u * 0.18, { ombre: 1 });
    }
    tombee(c, u * 1.6, () => disque(c, cx, cy, R, '#5a3d14')); bronze(c, cx, cy, R * 0.955, R * 0.09);
    for (let i = 0; i < 12; i++) vis(c, cx + Math.cos((i + 0.5) * TAU / 12) * R * 0.955, cy + Math.sin((i + 0.5) * TAU / 12) * R * 0.955, R * 0.016, i * 1.7);
    disque(c, cx, cy, R * 0.91, '#7f7c78'); coins(c, L, H, 0.4);
  }
  def({
    id: 'pinna', huile: true, cadre: 3, nom: 'Le cadran qui s’approche', famille: 'Les images qui bougent', phrase: 'Glisse le doigt de haut en bas : les deux anneaux semblent tourner.',
    legende: { titre: 'Elles ne font que grandir', texte: 'Sous ton doigt, chaque petit trait s’éloigne ou se rapproche du centre en ligne droite. Mais un trait penché vu par une petite fenêtre de ta rétine ne dit pas dans quel sens il glisse : ton œil choisit la perpendiculaire, et toute la couronne paraît tourner. (Baingio Pinna et Gavin Brelstaff, 2000.)' },
    instrument: 'regle', params: [{ cle: 'zoom', nom: 'Distance', type: 'curseur', min: 0.75, max: 1.3, pas: 0.01, valeur: 1 }],
    creer: () => ({ zoom: 1 }),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, R = u * 0.47, z = s.zoom;
      poser(c, 'horloger', L, H, etabliHorloger, { graine: 81, lisse(g, l, h) { const r = Math.min(l, h) * 0.47; disque(g, l / 2, h / 2, r * 0.89, '#fff'); } });
      disque(c, cx, cy, R * 0.9, '#7f7c78'); c.lineCap = 'butt';
      for (const [r0, n, sens] of [[0.72, 46, 1], [0.5, 32, -1]]) {
        const r = R * r0 * z / 1.02, e = R * 0.07 * z;
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, b = a + sens * Math.PI / 4, dx = Math.cos(b) * e, dy = Math.sin(b) * e, nx = -Math.sin(b) * e * 0.22, ny = Math.cos(b) * e * 0.22;
          if (k < 1) { trait(c, x - dx + nx, y - dy + ny, x + dx + nx, y + dy + ny, '#f8f6f0', e * 0.42); trait(c, x - dx - nx, y - dy - ny, x + dx - nx, y + dy - ny, '#0f0d0c', e * 0.42); }
          if (k > 0) { c.globalAlpha = k; trait(c, cx, cy, cx + Math.cos(a) * R * 0.88, cy + Math.sin(a) * R * 0.88, 'rgba(200,40,30,.5)', Math.max(1, u / 500)); c.globalAlpha = 1; }
        }
      }
      disque(c, cx, cy, R * 0.055, laiton(c, cx - R * 0.06, cy - R * 0.06, cx + R * 0.06, cy + R * 0.06)); disque(c, cx, cy, R * 0.018, '#1b130b');
    },
    toucher: (s, x, y) => ({ y, v: s.zoom }),
    glisser(s, p, x, y, L, H) { s.zoom = clamp(p.v + (p.y - y) / (H * 0.8), 0.75, 1.3); }
  });

  /* ══════════ les pieds qui marchent : deux savates sur un tapis rayé ══════════ */
  const descente = (L, H) => { const y0 = Math.round(H * 0.31), h = Math.round(H * 0.49); return { y0, h, yi: y0 + Math.round(h * 0.075), hi: Math.round(h * 0.85) }; };
  function chambreEndormie(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, T = descente(L, H), ym = T.y0 - H * 0.025, lx = L * (P0 ? 0.05 : 0.08), ll = L * (P0 ? 0.6 : 0.5), hb = ym * 0.52;
    tx(c, 'au-tx-parquet', 0, 0, L, H, u * 0.75, '#4a2e18'); voile(c, L, H, '#b88a68');
    tx(c, 'au-tx-papier', 0, 0, L, ym * 0.74, u * 0.42, '#3c4a38'); ton(c, 0, 0, L, ym * 0.74, 'rgba(24,12,28,.42)'); tx(c, 'au-tx-lambris', 0, ym * 0.74, L, ym * 0.26, u * 0.3, '#3a2113'); ton(c, 0, ym * 0.73, L, u * 0.012, '#b98a50'); ton(c, 0, ym - u * 0.012, L, u * 0.022, '#2a160a');
    /* la fenêtre et sa lune, au-dessus du chevet */
    const fx = L * (P0 ? 0.665 : 0.64), fy = ym * 0.1, fl = u * 0.19, fh = ym * 0.42; ton(c, fx - u * 0.014, fy - u * 0.014, fl + u * 0.028, fh + u * 0.028, '#6b4526'); ton(c, fx, fy, fl, fh, degrade(c, 0, fy, 0, fy + fh, [[0, '#1c2a5c'], [1, '#4c5f9c']])); disque(c, fx + fl * 0.3, fy + fh * 0.32, u * 0.024, '#fbf0cc'); lueur(c, fx + fl * 0.3, fy + fh * 0.32, u * 0.1, '190,205,255', 0.6); ton(c, fx + fl / 2 - u * 0.005, fy, u * 0.01, fh, '#6b4526'); ton(c, fx, fy + fh * 0.5, fl, u * 0.009, '#6b4526');
    /* le lit : bois tourné, oreiller, bonnet de nuit, édredon en patchwork */
    tombee(c, u, () => { rond(c, lx, ym * 0.2, u * 0.05, ym * 0.8, u * 0.015, degrade(c, lx, 0, lx + u * 0.05, 0, [[0, '#a4683a'], [0.4, '#6b3c1e'], [1, '#2c1608']])); rond(c, lx + ll - u * 0.04, ym * 0.46, u * 0.045, ym * 0.54, u * 0.014, degrade(c, lx + ll, 0, lx + ll + u * 0.045, 0, [[0, '#9a6034'], [1, '#2c1608']])); });
    disque(c, lx + u * 0.025, ym * 0.18, u * 0.032, laiton(c, lx, ym * 0.15, lx + u * 0.05, ym * 0.21)); ton(c, lx + u * 0.03, ym * 0.86, ll - u * 0.05, ym * 0.09, '#5a3218');
    champ(c, lx + u * 0.04, ym * 0.4, u * 0.27, ym * 0.32, (a, b, s) => { const X = a * 2 - 1, Y = b * 2 - 1, d = Math.pow(Math.abs(X), 3.4) + Math.pow(Math.abs(Y), 2.6); if (d > 1) { s[3] = 0; return; } const k = 0.72 + 0.3 * (0.5 - Y * 0.35 + 0.25 * X) + 0.16 * (fbm(a * 5, b * 4, 3) - 0.5); s[0] = 262 * k; s[1] = 246 * k; s[2] = 214 * k; s[3] = pas(1, 0.86, d); }, 220);
    /* le dormeur : une joue, une moustache, un bonnet */
    const bx = lx + u * 0.2, by = ym * 0.53, br = u * 0.058; disque(c, bx, by, br * 1.08, degrade(c, bx - br, by - br, bx + br, by + br, [[0, '#f4bf98'], [1, '#b06e50']])); c.beginPath(); c.moveTo(bx - br * 1.0, by - br * 0.25); c.quadraticCurveTo(bx - br * 0.2, by - br * 2.5, bx - br * 1.9, by - br * 2.0); c.quadraticCurveTo(bx - br * 3.3, by - br * 1.5, bx - br * 3.2, by + br * 0.1); c.quadraticCurveTo(bx - br * 2.6, by - br * 1.0, bx - br * 1.6, by - br * 0.6); c.lineTo(bx + br * 0.5, by - br * 0.95); c.lineTo(bx - br * 1, by - br * 0.25); c.closePath(); c.moveTo(bx + br * 0.6, by - br * 0.9); c.quadraticCurveTo(bx - br * 0.4, by - br * 2.6, bx - br * 1.9, by - br * 2.0); c.lineTo(bx - br, by - br * 0.2); c.closePath(); c.fillStyle = '#4a6a94'; c.fill(); c.save(); c.clip(); for (let i = 0; i < 7; i++) trait(c, bx - br * (3.6 - i * 0.62), by - br * 3, bx - br * (3.0 - i * 0.62), by + br, '#e8dcc0', br * 0.17); c.restore(); disque(c, bx - br * 3.2, by + br * 0.2, br * 0.42, '#f6ecd6'); trait(c, bx - br * 0.95, by - br * 0.3, bx + br * 0.72, by - br * 0.86, '#f6ecd6', br * 0.42);
    c.beginPath(); c.moveTo(bx + br * 0.2, by + br * 0.35); c.quadraticCurveTo(bx + br * 1.1, by + br * 0.1, bx + br * 1.5, by + br * 0.5); c.quadraticCurveTo(bx + br * 0.8, by + br * 0.8, bx + br * 0.2, by + br * 0.35); c.fillStyle = '#d8c6a4'; c.fill(); trait(c, bx + br * 0.3, by - br * 0.2, bx + br * 0.75, by - br * 0.26, '#5a2c1c', br * 0.12);
    const ex = lx + u * 0.235, el = ll - u * 0.255, CO = [[150, 44, 50], [214, 160, 70], [52, 84, 108], [228, 212, 178], [92, 112, 66]];
    champ(c, ex, ym * 0.42, el, ym * 0.5, (a, b, s) => { const corps = 0.2 * Math.exp(-Math.pow((a - 0.2) / 0.2, 2)) + 0.13 * Math.exp(-Math.pow((a - 0.72) / 0.2, 2)), y = b - (0.32 - corps); if (y < 0 || (b > 0.94 + 0.03 * Math.sin(a * 40))) { s[3] = 0; return; } const i = Math.floor(a * el / (u * 0.052)), j = Math.floor(y * ym * 0.5 / (u * 0.052)), q = CO[(((i * 7 + j * 3) % 5) + 5) % 5], fx2 = (a * el / (u * 0.052)) % 1, fy2 = (y * ym * 0.5 / (u * 0.052)) % 1, bo = Math.min(1, Math.min(fx2, 1 - fx2, fy2, 1 - fy2) * 7), k = (0.5 + 0.55 * bo) * (1.12 - 0.7 * y) * (0.82 + 0.4 * fbm(a * 6, b * 5, 3)); s[0] = q[0] * k; s[1] = q[1] * k; s[2] = q[2] * k; }, 380);
    /* le chevet et sa bougie */
    const cx = L * (P0 ? 0.825 : 0.78), cl = u * 0.24, cy = ym * 0.7; tombee(c, u, () => ton(c, cx - cl / 2, cy, cl, ym - cy, '#6b3f20')); tx(c, 'au-tx-noyer', cx - cl / 2, cy, cl, ym - cy, u * 0.3, '#6b3f20'); ton(c, cx - cl * 0.55, cy - u * 0.008, cl * 1.1, u * 0.02, '#c08a50'); disque(c, cx, cy + (ym - cy) * 0.45, u * 0.011, '#f0cd7a');
    piece(c, 'dej', 21, cx + cl * 0.3, cy, u * 0.13, { ombre: 1 }); flamme(c, cx + cl * 0.3, cy - u * 0.133, u * 0.042); piece(c, 'bib', 1, cx - cl * 0.24, cy + u * 0.004, u * 0.055, { ombre: 0.8 }); lueur(c, cx + cl * 0.3, cy - u * 0.15, u * 0.5, '255,185,90', 0.65);
    /* le tapis : galon et franges ; ses rayures sont peintes exactes, par-dessus */
    tombee(c, u, () => ton(c, -9, T.y0, L + 18, T.h, '#6e1d26')); for (const v of [0, 1]) { const y = v ? T.y0 + T.h : T.y0; for (let x = 0; x < L; x += u * 0.011) trait(c, x, y, x + (bruit(x, 3) - 0.5) * u * 0.008, y + (v ? 1 : -1) * u * 0.017, bruit(x, 1) > 0.5 ? '#e2c48c' : '#a8804a', Math.max(1, u * 0.005)); const yb = v ? T.yi + T.hi : T.y0, hb2 = T.yi - T.y0; for (let i = 0; i * hb2 * 1.6 < L; i++) { const x = (i + 0.5) * hb2 * 1.6; poly(c, [[x, yb + hb2 * 0.14], [x + hb2 * 0.6, yb + hb2 * 0.5], [x, yb + hb2 * 0.86], [x - hb2 * 0.6, yb + hb2 * 0.5]], '#e0b25c'); disque(c, x, yb + hb2 * 0.5, hb2 * 0.15, '#24406a'); } }
    const yb = H * 0.975; piece(c, 'bib', 27, L * 0.86, yb - u * 0.01, u * 0.1, { ombre: 0.9 }); piece(c, 'dej', 16, L * (P0 ? 0.6 : 0.62), yb, u * 0.15, { ombre: 0.9 }); piece(c, 'bib', 26, L * 0.17, yb, u * 0.16, { ombre: 1 }); piece(c, 'hor', 24, L * (P0 ? 0.38 : 0.36), yb - u * 0.02, u * 0.075, { couche: 1 });
    void hb; coins(c, L, H, 0.45);
  }
  /* vue de dessus : talon rond, taille pincée, bout large ; les deux bouts restent francs, c'est eux que l'œil suit */
  function savate(c, l, h, f, cl) {
    const x = 0, y = 0, m = h / 2; c.beginPath(); c.moveTo(x, m - h * 0.34); c.quadraticCurveTo(x, y + h * 0.04, x + l * 0.1, y + h * 0.06); c.bezierCurveTo(x + l * 0.4, y + h * 0.2, x + l * 0.5, y, x + l * 0.8, y + h * 0.01); c.quadraticCurveTo(x + l, y + h * 0.04, x + l, m); c.quadraticCurveTo(x + l, h * 0.96, x + l * 0.8, h * 0.99); c.bezierCurveTo(x + l * 0.5, h, x + l * 0.4, h * 0.8, x + l * 0.1, h * 0.94); c.quadraticCurveTo(x, h * 0.96, x, m + h * 0.34); c.closePath(); c.fillStyle = f; c.fill();
    c.beginPath(); c.ellipse(l * 0.3, m, l * 0.21, h * 0.22, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.4)'; c.fill(); c.lineWidth = Math.max(1, h * 0.05); c.strokeStyle = cl; c.stroke();
    c.beginPath(); c.moveTo(l * 0.56, h * 0.1); c.quadraticCurveTo(l * 0.47, m, l * 0.56, h * 0.9); c.lineWidth = Math.max(1, h * 0.06); c.stroke(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; disque(c, l * 0.76 + Math.cos(a) * h * 0.15, m + Math.sin(a) * h * 0.15, h * 0.06, cl); } disque(c, l * 0.76, m, h * 0.06, f);
  }
  def({
    id: 'pieds', huile: true, cadre: 6, nom: 'Les savates de l’aubergiste', famille: 'Les images qui bougent', phrase: 'La jaune et la bleue marchent… l’une après l’autre ?', anime: true, mouvement: 'Deux savates traversent un tapis rayé.',
    legende: { titre: 'Elles glissent ensemble', texte: 'Les deux savates avancent à la même vitesse, sans un à-coup. Quand le bord d’une savate passe sur une rayure de luminosité voisine, il se voit à peine et elle semble s’arrêter ; sur une rayure contrastée, elle semble bondir. (Stuart Anstis, 2003.)' },
    instrument: 'regle', params: [{ cle: 'v', nom: 'Allure', type: 'curseur', min: 0.3, max: 2, pas: 0.1, valeur: 1 }],
    creer: () => ({ v: 1 }),
    dessiner(c, L, H, s, k, t) {
      const T = descente(L, H), step = Math.max(4, Math.round(L / 36)) * 2, { yi, hi } = T;
      poser(c, 'dormeur', L, H, chambreEndormie, { graine: 91 });
      ton(c, 0, yi, L, hi, '#f4f1ea'); for (let x = 0; x < L; x += step) ton(c, x, yi, step / 2, hi, '#100e0d');
      if (k > 0) { c.globalAlpha = k; ton(c, 0, yi, L, hi, rgb(NEUTRE)); c.globalAlpha = 1; }
      const l = step * 4, ep = Math.round(Math.min(hi * 0.27, l * 0.44)), x = Math.round(((t * s.v * L * 0.07 + L * 0.2) % (L + l)) - l);
      const S = (n, f, cl) => peindre('savate' + n, l, ep, (g, a, b) => savate(g, a, b, f, cl), { decoupe: f, relief: 0.25, taille: 1.6, images: OBJ });
      c.drawImage(S(1, '#e6d23c', '#f6eca0'), x, yi + Math.round(hi * 0.3 - ep / 2)); c.drawImage(S(2, '#1c2260', '#3c4690'), x, yi + Math.round(hi * 0.7 - ep / 2));
      if (k > 0) { c.globalAlpha = k; for (const xx of [x, x + l]) trait(c, xx, yi, xx, yi + hi, '#fff6d8', Math.max(1, L / 300)); c.globalAlpha = 1; }
    }
  });

  /* ══════════ l'enseigne du barbier ══════════ */
  const rayBarbier = (c, L, H, u, cx, cy, t) => {
    const p = u * 0.1, sh = (t * u * 0.09) % (4 * p), cols = ['#a82a30', '#efe7d6', '#27447a', '#efe7d6'];
    c.save(); c.translate(cx, cy); c.rotate(-Math.PI / 4); const R = Math.hypot(L, H); for (let i = -Math.ceil(R / p) - 4; i < R / p + 4; i++) ton(c, i * p + sh, -R, p + 0.5, 2 * R, cols[((i % 4) + 4) % 4]); c.restore();
  };
  function rueDuBarbier(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, yt = H * 0.14, yl = H * 0.8;
    /* crépi au soir, corniche, colombage */
    tx(c, 'au-tx-platre', 0, 0, L, H, u * 0.7, '#c8b69a'); voile(c, L, H, '#a88468'); champ(c, 0, 0, L, H, (a, b, s) => { const n = fbm(a * L / u * 3 + 4, b * H / u * 3, 4); s[0] = 60; s[1] = 34; s[2] = 40; s[3] = clamp((n - 0.42) * 1.1, 0, 0.4) + 0.12 * b; }, 260);
    for (const x of [0.0, 0.965]) ton(c, L * x, 0, L * 0.035, yl, degrade(c, L * x, 0, L * (x + 0.035), 0, [[0, '#7a4c2c'], [1, '#32190c']])); ton(c, 0, yt + H * 0.012, L, u * 0.03, degrade(c, 0, yt + H * 0.012, 0, yt + H * 0.012 + u * 0.03, [[0, '#a87446'], [1, '#32190c']]));
    /* enseigne peinte */
    tombee(c, u, () => rond(c, L * 0.14, H * 0.03, L * 0.72, yt - H * 0.04, u * 0.02, degrade(c, 0, H * 0.03, 0, yt, [[0, '#1e4a50'], [1, '#0e2a30']]))); c.lineWidth = Math.max(1.5, u * 0.007); c.strokeStyle = '#e0b45e'; c.beginPath(); c.roundRect(L * 0.14 + u * 0.014, H * 0.03 + u * 0.014, L * 0.72 - u * 0.028, yt - H * 0.04 - u * 0.028, u * 0.012); c.stroke();
    c.fillStyle = '#f6d88e'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold ' + Math.round(Math.min(u * 0.085, H * 0.06)) + 'px Georgia, serif'; c.fillText('AU BARBIER', L / 2, H * 0.03 + (yt - H * 0.04) / 2 + u * 0.004);
    /* deux vitrines, leurs étagères */
    const vl = L * (P0 ? 0.255 : 0.2), rang = [[['dej', 22], ['bib', 14]], [['bib', 20], ['hor', 9]], [['dej', 5], ['hor', 5]]], rang2 = [[['bib', 21], ['dej', 27]], [['hor', 1], ['dej', 24]], [['bib', 15], ['dej', 4]]];
    [[L * 0.05, rang], [L * 0.95 - vl, rang2]].forEach(([x, R], n) => {
      const y0 = H * 0.21, h = yl - y0 - u * 0.02; tombee(c, u, () => ton(c, x, y0, vl, h, '#3a1f10')); ton(c, x + u * 0.018, y0 + u * 0.018, vl - u * 0.036, h - u * 0.036, degrade(c, 0, y0, 0, y0 + h, [[0, '#f8cc7c'], [0.5, '#e0983e'], [1, '#8a4a1c']]));
      R.forEach((o, i) => { const y = y0 + h * (0.34 + i * 0.31), t = Math.min(h * 0.23, vl * 0.62); o.forEach(([pl, k], j) => piece(c, pl, k, x + vl * (0.31 + j * 0.38), y, t * (pl === 'hor' && k === 9 ? 0.8 : 1), { ombre: 0.8, teinte: 'rgba(140,60,10,.12)' })); ton(c, x + u * 0.018, y, vl - u * 0.036, u * 0.014, '#5a3218'); ton(c, x + u * 0.018, y, vl - u * 0.036, u * 0.004, '#e8b878'); });
      ton(c, x + vl / 2 - u * 0.005, y0, u * 0.01, h, '#4a2814'); poly(c, [[x + u * 0.02, y0 + u * 0.02], [x + vl * 0.3, y0 + u * 0.02], [x + u * 0.02, y0 + h * 0.4]], 'rgba(255,255,240,.13)'); lueur(c, x + vl / 2, y0 + h * 0.4, vl * 1.1, '255,180,80', 0.35); void n;
    });
    /* soubassement et pavés luisants */
    tx(c, 'au-tx-lambris', 0, yl, L, H * 0.1, u * 0.36, '#3a2113'); ton(c, 0, yl - u * 0.006, L, u * 0.018, '#c79a5c'); ton(c, 0, H * 0.9, L, H * 0.1, '#2e2a30');
    for (let r = 0; r < 4; r++) for (let i = -1; i < 15; i++) { const x = (i + (r & 1) * 0.5) * L / 13, y = H * (0.913 + r * 0.027), z = bruit(i * 3, r * 7); c.beginPath(); c.ellipse(x, y, L / 28, H * 0.0125, 0, 0, TAU); c.fillStyle = degrade(c, x, y - H * 0.013, x, y + H * 0.013, [[0, z > 0.5 ? '#a89486' : '#8a7c7c'], [1, '#3c363e']]); c.fill(); }
    for (const x of [0.17, 0.83]) for (let i = 0; i < 5; i++) ton(c, L * x - vl * 0.3 * (1 - i * 0.12), H * (0.905 + i * 0.018), vl * 0.6 * (1 - i * 0.12), H * 0.005, 'rgba(255,190,100,.4)');
    piece(c, 'bib', 16, L * (P0 ? 0.335 : 0.27), H * 0.955, u * 0.16, { ombre: 1, teinte: 'rgba(30,16,16,.25)' }); lueur(c, L / 2, H * 0.16, u * 0.6, '255,190,100', 0.35); coins(c, L, H, 0.45);
  }
  const lucarne = (forme, u, H) => ({ haute: [u * 0.25, Math.min(H * 0.6, u * 0.95)], large: [u * 0.86, u * 0.26], ronde: [u * 0.62, u * 0.62] }[forme]).map(Math.round);
  def({
    id: 'barbier', huile: true, cadre: 9, nom: 'La lucarne du barbier', famille: 'Les images qui bougent', phrase: 'Change la forme de la lucarne : les rayures changent de direction.', anime: true, mouvement: 'Des rayures défilent derrière une ouverture.',
    legende: { titre: 'La lucarne décide', texte: 'Les rayures avancent toujours de la même façon. Un bord droit vu seul ne dit pas comment il glisse le long de lui-même : ton regard tranche d’après la forme de l’ouverture, et suit son plus grand côté. (Hans Wallach, 1935.)' },
    instrument: 'regle', params: [{ cle: 'forme', nom: 'Ouverture', type: 'choix', valeur: 'haute', options: [{ id: 'haute', nom: 'Haute' }, { id: 'large', nom: 'Large' }, { id: 'ronde', nom: 'Ronde' }] }, { cle: 'v', nom: 'Vitesse', type: 'curseur', min: 0.3, max: 2, pas: 0.1, valeur: 0.8 }],
    creer: () => ({ forme: 'haute', v: 0.8 }),
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), cx = Math.round(L / 2), cy = Math.round(H * 0.5), d = lucarne(s.forme, u, H), e = Math.round(u * 0.035);
      poser(c, 'barbier', L, H, rueDuBarbier, { graine: 101, relief: 0.8, lisse(g, l, h) { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(l * 0.22, h * 0.05, l * 0.56, h * 0.065); } });
      const chemin = (g, x, y) => { g.beginPath(); if (s.forme === 'ronde') g.arc(x, y, d[0] / 2, 0, TAU); else g.rect(x - d[0] / 2, y - d[1] / 2, d[0], d[1]); };
      const l = d[0] + 6 * e, h = d[1] + 6 * e; c.drawImage(peindre('lucarne-' + s.forme, l, h, (g) => { for (const v of [-1, 1]) disque(g, l / 2, h / 2 + v * (d[1] / 2 + e * 1.9), e * 0.75, laiton(g, l / 2 - e, h / 2 + v * d[1] / 2 - e, l / 2 + e, h / 2 + v * d[1] / 2 + e)); tombee(g, u, () => { g.lineWidth = e * 2.6; g.strokeStyle = laiton(g, 0, 0, l, h); chemin(g, l / 2, h / 2); g.stroke(); }); g.lineWidth = e * 0.24; g.strokeStyle = 'rgba(40,20,4,.8)'; chemin(g, l / 2, h / 2); g.stroke(); }, { decoupe: '#7a5628', taille: 1.6, relief: 0.8, images: OBJ }), cx - (l >> 1), cy - (h >> 1));
      c.save(); chemin(c, cx, cy); c.clip(); rayBarbier(c, L, H, u, cx, cy, t * s.v); c.restore();
      if (k > 0) { c.globalAlpha = 0.6 * k; rayBarbier(c, L, H, u, cx, cy, t * s.v); c.globalAlpha = 1; c.lineWidth = Math.max(2, u * 0.005); c.strokeStyle = '#ffe2a0'; chemin(c, cx, cy); c.stroke(); }
    }
  });

  /* ══════════ le carré qui respire ══════════ */
  const NUIT2 = '#1b2136';
  function toitsLaNuit(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, cx = L / 2, cy = H / 2;
    ton(c, 0, 0, L, H, NUIT2);
    champ(c, 0, 0, L, H, (a, b, s) => { const X = (a * L - cx) / u, Y = (b * H - cy) / u, d = Math.max(Math.abs(X), Math.abs(Y) * (P0 ? 1 : 0.94)), n = fbm(X * 1.6 + 3, Y * 4 + 5, 5), k = pas(0.43, 0.56, d) * pas(0.42, 0.7, n) * 0.6; s[0] = 104; s[1] = 112; s[2] = 150; s[3] = k; }, 420);
    for (let i = 0; i < 120; i++) { const x = bruit(i * 3.7, 11) * 1.3 - 0.15, y = bruit(i * 5.3, 18) * 1.3 - 0.15; if (Math.max(Math.abs(x * L - cx), Math.abs(y * H - cy)) / u > 0.44) disque(c, x * L, y * H, u * (0.002 + 0.003 * bruit(i, 30)), 'rgba(255,240,205,.9)'); }
    const mx = L * (P0 ? 0.82 : 0.9), my = H * (P0 ? 0.085 : 0.13); lueur(c, mx, my, u * 0.13, '220,225,255', 0.6); disque(c, mx, my, u * 0.045, '#f6eed2'); disque(c, mx + u * 0.016, my - u * 0.01, u * 0.04, 'rgba(210,200,170,.45)');
    const M = { murs: [[0, '#5a5670'], [1, '#2e2e48']], tuiles: ['#2b2438', '#372c42', '#231e32', '#40324a'], rangs: 6, eclat: 0.1, vitres: { halo: 2.6, force: 0.5 } };
    const Mz = P0 ? [[0.02, 0.965, 0.2, 0.055, [[0.2, 1.3]]], [0.27, 0.975, 0.17, 0.05, [[0.7, 1.2]]], [0.52, 0.97, 0.18, 0.055, []], [0.77, 0.96, 0.24, 0.065, [[0.6, 1.3]]]] : [[-0.03, 0.96, 0.17, 0.14, [[0.7, 1.3]]], [0.87, 0.97, 0.17, 0.17, [[0.25, 1.3]]], [0.16, 1.02, 0.17, 0.07, []], [0.4, 1.04, 0.2, 0.08, []], [0.66, 1.02, 0.17, 0.07, []]];
    for (const [x, y, l, h, ch] of Mz) { maison(c, x * L, y * H, l * L, h * H, Object.assign({}, M, { fenetres: [[0.12, 0.72, 0.16, 0.42], [0.42, 0.72, 0.16, 0.42, x > 0.5], [0.72, 0.72, 0.16, 0.42]], cheminees: ch })); if (ch[0]) fumee(c, (x + l * (ch[0][0] + 0.04)) * L, (y - h * 1.85) * H, u * 0.007, 12, '150,156,190', -0.4, 0.3); }
    ton(c, 0, H * (P0 ? 0.965 : 0.985), L, H, '#14121e'); piece(c, 'bib', 16, L * (P0 ? 0.36 : 0.23), H * (P0 ? 0.905 : 0.93), u * 0.07, { teinte: 'rgba(12,10,22,.94)' });
  }
  def({
    id: 'respire', huile: true, cadre: 1, nom: 'La lanterne qui respire', famille: 'Les images qui bougent', phrase: 'La grande lanterne au-dessus des toits enfle et se resserre.', anime: true, mouvement: 'Une forme tourne derrière un panneau.',
    legende: { titre: 'Un carré rigide', texte: 'C’est un carré qui tourne, sans changer de taille. Quatre caches de la couleur du ciel en masquent les coins : avec les seuls côtés, ton regard reconstruit une forme qui palpite. Révèle pour voir les caches. (D’après Maggie Shiffrar et Misha Pavel, 1991.)' },
    instrument: 'regle', params: [{ cle: 'v', nom: 'Vitesse', type: 'curseur', min: 0.2, max: 1.4, pas: 0.1, valeur: 0.7 }],
    creer: () => ({ v: 0.7 }),
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, d = u * 0.25, a = t * s.v + 0.35;
      /* le ciel est un aplat exact partout où passent la lanterne et ses caches */
      poser(c, 'toits', L, H, toitsLaNuit, { graine: 111, lisse(g, l, h) { const q = Math.min(l, h) * 0.43; g.filter = 'blur(' + Math.round(q * 0.05) + 'px)'; ton(g, l / 2 - q, h / 2 - q, 2 * q, 2 * q, '#fff'); g.filter = 'none'; } });
      c.save(); c.translate(cx, cy); c.rotate(a); ton(c, -d, -d, 2 * d, 2 * d, '#f0b64a'); c.restore();
      const e = d * 0.72;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const w = d * 1.6 - e * 0.55, x = cx + (sx < 0 ? -d * 1.6 : e * 0.55), y = cy + (sy < 0 ? -d * 1.6 : e * 0.55);
        ton(c, x, y, w, w, NUIT2);
        if (k > 0) { c.globalAlpha = k; ton(c, x, y, w, w, '#6d5a86'); c.strokeStyle = '#e8c170'; c.lineWidth = Math.max(2, u * 0.004); c.strokeRect(x, y, w, w); c.globalAlpha = 0.6 * k; c.save(); c.translate(cx, cy); c.rotate(a); c.strokeStyle = '#ffdc94'; c.strokeRect(-d, -d, 2 * d, 2 * d); c.restore(); c.globalAlpha = 1; }
      }
    }
  });

  /* ══════════ image rémanente : le bouquet fantôme ══════════
     Un seul bouquet, peint en couleurs vraies, dont on tire deux toiles : ses teintes retournées à clarté presque égale,
     puis sa grisaille (rouge = vert = bleu en chaque point). L'œil fatigué par la première recolore la seconde. */
  function pavot(c, x, y, r, cl, mo, so, a) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(1, 0.62 + 0.36 * bruit(x * 0.13, y * 0.17)); const n = 6;
    for (const [q, d] of [[1, 0], [0.74, 0.5]]) for (let i = 0; i < n; i++) { c.save(); c.rotate((i + d) * TAU / n + 0.2 * bruit(i, x)); const g = c.createRadialGradient(0, 0, r * 0.1, 0, -r * 0.5 * q, r * 0.75 * q); g.addColorStop(0, so); g.addColorStop(0.55, mo); g.addColorStop(1, cl); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-r * 0.7 * q, -r * 0.3 * q, -r * 0.62 * q, -r * 1.06 * q, -r * 0.08, -r * 0.98 * q); c.bezierCurveTo(r * 0.6 * q, -r * 1.08 * q, r * 0.7 * q, -r * 0.3 * q, 0, 0); c.fillStyle = g; c.fill(); c.lineWidth = r * 0.025; c.strokeStyle = 'rgba(70,10,20,.35)'; c.stroke(); c.restore(); }
    disque(c, 0, 0, r * 0.2, '#2c3418'); for (let i = 0; i < 14; i++) disque(c, Math.cos(i * TAU / 14) * r * 0.25, Math.sin(i * TAU / 14) * r * 0.25, r * 0.036, '#f6d860'); c.restore();
  }
  function bouquetVrai(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, cx = L / 2, yt = H * (P0 ? 0.8 : 0.84), q = P0 ? 1 : 0.76;
    champ(c, 0, 0, L, yt, (a, b, s) => { const n = fbm(a * L / u * 2.2, b * yt / u * 2.2 + 3, 4) - 0.5, k = 1 + 0.16 * n - 0.16 * Math.hypot(a - 0.35, b - 0.25); s[0] = 118 * k; s[1] = 172 * k; s[2] = 236 * k; }, 300);
    champ(c, 0, yt, L, H - yt, (a, b, s) => { const n = 0.9 + 0.24 * (fbm(a * 7, b * 3, 3) - 0.5) + 0.1 * Math.sin(a * 44 + Math.sin(b * 5)), k = n * (1.08 - 0.24 * b); s[0] = 246 * k; s[1] = 172 * k; s[2] = 58 * k; }, 300); trait(c, 0, yt, L, yt, 'rgba(120,50,10,.6)', u * 0.006);
    c.save(); c.translate(cx + u * 0.1, yt + u * 0.075); c.scale(1, 0.24); halo(c, 0, 0, u * 0.32, '80,20,0', 0.7); c.restore();
    /* feuillage puis fleurs, la fleur du milieu porte le point à fixer */
    const by = yt + u * 0.05, col = by - u * 0.34 * q, F = [[0, -0.36, 0.13, 0], [-0.26, -0.3, 0.125, 1], [0.27, -0.32, 0.125, 1], [-0.15, -0.52, 0.115, 2], [0.15, -0.55, 0.12, 0], [0.33, -0.14, 0.1, 2], [-0.33, -0.12, 0.1, 0], [0, -0.7, 0.1, 1], [-0.11, -0.17, 0.095, 2], [0.12, -0.16, 0.1, 1]];
    for (const [x, y] of F) { c.beginPath(); c.moveTo(cx, col + u * 0.06); c.quadraticCurveTo(cx + x * u * 0.3 * q, col + y * u * 0.5 * q, cx + x * u * q, col + y * u * q); c.lineWidth = u * 0.012; c.strokeStyle = '#3c8a34'; c.stroke(); }
    for (let i = 0; i < 70; i++) { const a = -Math.PI * (0.06 + 0.88 * bruit(i * 2.3, 4)), r = u * (0.1 + 0.4 * bruit(i * 1.7, 9)) * q; feuille(c, cx + Math.cos(a) * r, col + Math.sin(a) * r * 1.35 - u * 0.02, u * (0.1 + 0.07 * bruit(i, 6)), a + (bruit(i, 2) - 0.5) * 1.6, ['#6cc048', '#4aa83c', '#8ace5a'][i % 3]); }
    F.slice().sort((a, b) => b[1] - a[1]).reverse().forEach(([x, y, r, t], i) => pavot(c, cx + x * u * q, col + y * u * q, r * u * q, ...[['#ff7a5c', '#e8301e', '#a81414'], ['#fff08a', '#f8c81c', '#d88c08'], ['#ffb4d4', '#ec5c9c', '#b02468']][t], i * 0.7));
    /* le vase de faïence */
    const w = u * 0.13, v = () => { c.beginPath(); c.moveTo(cx - w * 0.72, col); c.bezierCurveTo(cx - w * 0.5, col + u * 0.08, cx - w * 1.55, col + u * 0.14, cx - w * 0.86, by); c.quadraticCurveTo(cx, by + u * 0.03, cx + w * 0.86, by); c.bezierCurveTo(cx + w * 1.55, col + u * 0.14, cx + w * 0.5, col + u * 0.08, cx + w * 0.72, col); c.quadraticCurveTo(cx, col + u * 0.03, cx - w * 0.72, col); c.closePath(); };
    v(); c.fillStyle = degrade(c, cx - w * 1.3, 0, cx + w * 1.3, 0, [[0, '#2c50b0'], [0.3, '#5c8cf0'], [0.42, '#a8c4ff'], [0.55, '#3c68d8'], [1, '#182c78']]); c.fill(); c.save(); v(); c.clip(); for (let i = 0; i < 7; i++) { const x = cx + (i - 3) * w * 0.42, y = col + u * 0.19 * q; for (let j = 0; j < 5; j++) disque(c, x + Math.cos(j * TAU / 5) * u * 0.011, y + Math.sin(j * TAU / 5) * u * 0.011, u * 0.0085, '#f2f0e4'); disque(c, x, y, u * 0.006, '#f6d860'); } trait(c, cx - w * 2, col + u * 0.12 * q, cx + w * 2, col + u * 0.12 * q, '#f2f0e4', u * 0.006); c.restore();
    for (const [x, y, r] of [[-0.31, 0.075, 0.055], [-0.22, 0.095, 0.05], [0.3, 0.085, 0.056]]) Q.fruit(c, cx + x * u, yt + y * u, r * u, x < 0 ? '#e83c24' : '#7cc22c', { grain: 0.05 });
  }
  const tirages = { cle: null };
  function deuxToiles(L, H) {
    const src = peindre('bouquet', L, H, bouquetVrai, { graine: 121, relief: 0.6, images: OBJ }); if (tirages.src === src) return tirages;
    const d = src.getContext('2d').getImageData(0, 0, L, H), a = d.data, neg = toile(L, H), gri = toile(L, H), g = neg.getContext('2d'), q = g.createImageData(L, H), n = q.data;
    for (let i = 0; i < a.length; i += 4) { const y = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2], b = 128 + (y - 128) * 0.16 + 14, k = 1.05; n[i] = b + (y - a[i]) * k; n[i + 1] = b + (y - a[i + 1]) * k; n[i + 2] = b + (y - a[i + 2]) * k; n[i + 3] = 255; a[i] = a[i + 1] = a[i + 2] = Math.round(66 + y * 0.62); }
    g.putImageData(q, 0, 0); gri.getContext('2d').putImageData(d, 0, 0); tirages.src = src; tirages.neg = neg; tirages.gri = gri; return tirages;
  }
  const DUREE = 20;
  def({
    id: 'remanence', huile: true, cadre: 2, nom: 'Le bouquet fantôme', famille: 'Les couleurs fantômes', phrase: 'Fixe le point blanc sans bouger : le bouquet gris prendra des couleurs.', anime: true, mouvement: 'Vingt secondes à fixer un point, puis un tableau gris. Sans flash.',
    legende: { titre: 'Les couleurs sont dans ton œil', texte: 'Le second tableau est une grisaille : pas une touche de couleur, la pipette le confirme. Les cellules de ta rétine qui ont longtemps vu une teinte se fatiguent ; sur le gris, sa couleur opposée l’emporte quelques secondes, et le premier tableau était peint exprès à l’envers. (Décrit par Goethe, 1810.)' },
    instrument: 'pipette', params: [],
    creer: () => ({ gris: false }),
    arret: (s) => s.gris,
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), T = deuxToiles(L, H), g = s.gris || t >= DUREE || k > 0.5, px = L / 2, py = H * 0.44;
      c.drawImage(g ? T.gri : T.neg, 0, 0);
      disque(c, px, py, u * 0.02, '#000'); disque(c, px, py, u * 0.016, '#fff'); disque(c, px, py, u * 0.006, '#000');
      if (!g) { ton(c, L * 0.12, H * 0.955, L * 0.76, Math.max(3, H * 0.007), 'rgba(40,40,40,.35)'); ton(c, L * 0.12, H * 0.955, L * 0.76 * (1 - t / DUREE), Math.max(3, H * 0.007), '#f4f4f4'); }
    },
    toucher: (s) => { s.gris = !s.gris; return null; }
  });

  /* ══════════ Hering : deux cordons devant une verrière ══════════ */
  function jardinDHiver(c, L, H) {
    const u = Math.min(L, H), cx = L / 2, cy = H / 2;
    champ(c, 0, 0, L, H, (a, b, s) => { const X = (a * L - cx) / u, Y = (b * H - cy) / u, d = Math.hypot(X, Y), n = fbm(X * 2.2 + 3, Y * 2.6 + 6, 5), k = pas(0.0, 0.75, d), w = pas(0.44, 0.68, n) * 0.75; s[0] = mix(mix(255, 150, k), 255, w); s[1] = mix(mix(238, 178, k), 236, w); s[2] = mix(mix(196, 206, k), 214, w); }, 460);
    lueur(c, cx, cy, u * 0.6, '255,240,200', 0.5);
    /* le jardin d'hiver pousse contre la verrière */
    const G = [[8, 0.0, 1.06, 0.5, 0], [8, 1.0, 1.05, 0.46, 1], [10, 0.22, 1.05, 0.3, 0], [7, 0.82, 1.06, 0.36, 1], [9, 0.05, 0.42, 0.24, 0], [9, 1.0, 0.36, 0.24, 1]];
    for (const [i, x, y, h, m] of G) piece(c, 'nat', i === 7 ? 7 : i, x * L, y * H, h * u, { miroir: !!m, teinte: 'rgba(66,96,92,.42)' });
    /* deux rosiers grimpants, le long des bords */
    for (const v of [0, 1]) for (const [x0, am, g] of [[0.03, 0.05, 1], [0.075, 0.06, 5]]) {
      const X = (y) => { const x = x0 + am * (bruit(y * 3.4 + g, v * 9 + g) - 0.35); return (v ? 1 - x : x) * L; };
      c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo(X(i / 40), i / 40 * H); c.lineWidth = u * 0.007; c.strokeStyle = '#5c6a48'; c.stroke();
      for (let i = 0; i < 26; i++) { const y = (i + 0.6 * bruit(i, g)) / 26; feuille(c, X(y), y * H, u * (0.045 + 0.05 * bruit(i, 3 + g)), (i & 1 ? 0.5 : Math.PI - 0.5) + (bruit(i, 7 + v) - 0.5) * 1.4, ['#8cb06a', '#6c9a64', '#a4be78'][i % 3]); }
      for (let i = 0; i < 6; i++) { const y = (i + bruit(i, 40 + g + v)) / 6; pavot(c, X(y) + (i & 1 ? 1 : -1) * u * 0.02, y * H, u * (0.026 + 0.012 * bruit(i, 8)), '#ffd8cc', '#f29a8a', '#c85858', i); }
    }
    coins(c, L, H, 0.2);
  }
  def({
    id: 'hering', huile: true, cadre: 8, nom: 'La verrière aux deux cordons', famille: 'Les lignes impossibles', phrase: 'Les cordons rouges paraissent bombés.',
    legende: { titre: 'Droits comme des règles', texte: 'Les deux cordons sont parfaitement droits et parallèles. Les rayons qui les croisent sous des angles changeants suggèrent un tunnel ; ton regard corrige une perspective qui n’existe pas et courbe les droites. (Ewald Hering, 1861.)' },
    instrument: 'regle', params: [{ cle: 'n', nom: 'Nombre de rayons', type: 'curseur', min: 0, max: 72, pas: 2, valeur: 44 }],
    creer: () => ({ n: 44 }),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, R = Math.hypot(L, H) / 2 + 4;
      poser(c, 'hiver', L, H, jardinDHiver, { graine: 131, relief: 0.6, sens: (x, y) => Math.atan2(y - 0.5, x - 0.5) + Math.PI / 2 });
      c.globalAlpha = 1 - k;
      for (let i = 0; i < s.n; i++) { const a = (i + 0.5) * TAU / s.n, q = (w, f) => poly(c, [[cx, cy], [cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R], [cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R]], f); q(0.0125, '#24304e'); q(0.003, '#8a9cc0'); }
      const r = u * 0.085; disque(c, cx + r * 0.05, cy + r * 0.1, r * 1.1, 'rgba(20,20,40,.35)'); disque(c, cx, cy, r, laiton(c, cx - r, cy - r, cx + r, cy + r)); disque(c, cx, cy, r * 0.6, '#27406a'); disque(c, cx - r * 0.12, cy - r * 0.14, r * 0.34, '#5a7ab0'); for (let i = 0; i < 8; i++) disque(c, cx + Math.cos(i * TAU / 8) * r * 0.79, cy + Math.sin(i * TAU / 8) * r * 0.79, r * 0.09, '#5a3a10');
      c.globalAlpha = 1;
      /* les cordons : deux rectangles exacts, torsadés à l'intérieur de leurs bords */
      const e = Math.round(Math.max(4, u * 0.024));
      for (const X of [cx - u * 0.16, cx + u * 0.16]) { const x = Math.round(X - e / 2); ton(c, x, 0, e, H, '#a62a22'); c.save(); c.beginPath(); c.rect(x + 1, 0, e - 2, H); c.clip(); for (let y = -e; y < H + e; y += e * 0.72) trait(c, x, y + e * 0.5, x + e, y - e * 0.1, '#d8604c', Math.max(1, e * 0.2)); c.restore(); }
    }
  });

  /* ══════════ Ōuchi : le hublot ══════════ */
  function cabine(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, cx = L >> 1, cy = H >> 1, R = Math.round(u * 0.46); lambris(c, L, H, '#8a6a58');
    if (P0) { const y0 = (cy - R) * 0.5; piece(c, 'bib', 7, L * 0.24, y0 + u * 0.09, u * 0.17, { couche: 1 }); piece(c, 'bib', 8, L * 0.52, y0 + u * 0.11, u * 0.21, { couche: 1 }); piece(c, 'bib', 11, L * 0.83, y0 + u * 0.085, u * 0.17, { couche: 1 }); const y1 = H - u * 0.055; piece(c, 'bib', 10, L * 0.18, y1, u * 0.17, { ombre: 1 }); piece(c, 'bib', 25, L * 0.4, y1 + u * 0.03, u * 0.15, { ombre: 1 }); piece(c, 'bib', 6, L * 0.63, y1 + u * 0.03, u * 0.15, { ombre: 1 }); piece(c, 'bib', 24, L * 0.87, y1, u * 0.14, { ombre: 1 }); lueur(c, L * 0.4, y1 - u * 0.05, u * 0.3, '255,180,90', 0.7); }
    else { const x0 = (cx - R) * 0.5; piece(c, 'bib', 8, x0, H * 0.32, u * 0.2, { couche: 1 }); piece(c, 'bib', 11, L - x0, H * 0.3, u * 0.18, { couche: 1 }); piece(c, 'bib', 7, x0, H * 0.58, u * 0.16, { couche: 1 }); piece(c, 'bib', 25, x0, H * 0.95, u * 0.23, { ombre: 1 }); piece(c, 'bib', 10, L - x0, H * 0.6, u * 0.17, { couche: 1 }); piece(c, 'bib', 6, L - x0, H * 0.95, u * 0.22, { ombre: 1 }); lueur(c, x0, H * 0.82, u * 0.4, '255,180,90', 0.7); }
    tombee(c, u * 1.5, () => disque(c, cx, cy, R + u * 0.05, '#5a3d14')); bronze(c, cx, cy, R + u * 0.022, u * 0.062); for (let i = 0; i < 16; i++) vis(c, cx + Math.cos((i + 0.5) * TAU / 16) * (R + u * 0.025), cy + Math.sin((i + 0.5) * TAU / 16) * (R + u * 0.025), u * 0.0125, i * 2.1); coins(c, L, H, 0.42);
  }
  def({
    id: 'ouchi', huile: true, cadre: 11, nom: 'Le hublot', famille: 'Les images qui bougent', phrase: 'Le verre du milieu flotte et glisse. Promène ton regard.',
    legende: { titre: 'Tout est soudé', texte: 'Le disque central ne bouge pas d’un pixel. Tes yeux tremblent sans cesse ; les briquettes couchées et les briquettes debout ne renvoient pas la même impression de ce tremblement, et ton regard conclut que le centre se détache. (Hajime Ōuchi, 1977.)' },
    instrument: 'regle', params: [],
    creer: () => ({}),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L >> 1, cy = H >> 1, R = Math.round(u * 0.445), r = Math.round(R * 0.56), a = Math.max(2, Math.round(u / 84)), b = a * 4;
      poser(c, 'cabine', L, H, cabine, { graine: 141 });
      const damier = (w, h) => { ton(c, cx - R, cy - R, 2 * R, 2 * R, '#f1ece0'); c.fillStyle = '#14120f'; for (let j = 0, y = cy - R; y < cy + R; j++, y += h) for (let x = cx - R + (j & 1) * w; x < cx + R; x += 2 * w) c.fillRect(x, y, w, h); };
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip(); damier(b, a); c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip(); damier(a, b); c.restore(); c.restore();
      if (k > 0) { c.globalAlpha = k; cerne(c, cx, cy, r, '#e0301e', Math.max(2, u * 0.01)); trait(c, cx - R, cy, cx + R, cy, '#e0301e', Math.max(1.5, u * 0.003)); trait(c, cx, cy - R, cx, cy + R, '#e0301e', Math.max(1.5, u * 0.003)); c.globalAlpha = 1; }
    }
  });

  /* ══════════ Troxler : les feux follets ══════════ */
  const BRUME = [141, 141, 146];
  function marais(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, cx = L / 2, cy = H / 2; ton(c, 0, 0, L, H, rgb(BRUME));
    /* hors du champ des lueurs seulement : brume plus claire en haut, eau et roseaux en bas, saules sur les bords */
    champ(c, 0, 0, L, H, (a, b, s) => { const n = fbm(a * L / u * 1.6, b * H / u * 5, 4), h = pas(0.16, 0, b) * 0.5 * n, e = pas(0.84, 1, b) * (0.35 + 0.6 * n); if (b < 0.5) { s[0] = 176; s[1] = 178; s[2] = 186; s[3] = h; } else { s[0] = 58; s[1] = 64; s[2] = 76; s[3] = e; } }, 300);
    for (const [i, x, y, h, m, a] of P0 ? [[11, 0.05, 0.955, 0.3, 0, 0.42], [12, 0.97, 0.95, 0.26, 1, 0.34]] : [[11, 0.06, 0.97, 0.34, 0, 0.42], [12, 0.95, 0.96, 0.3, 1, 0.34]]) if (a) piece(c, 'nat', i, x * L, y * H, h * u, { miroir: !!m, teinte: 'rgba(72,78,88,.94)', alpha: a });
    for (const [x, h, m] of [[0.02, 0.16, 0], [0.16, 0.1, 1], [0.3, 0.075, 0], [0.7, 0.075, 1], [0.85, 0.11, 0], [0.99, 0.17, 1]]) piece(c, 'nat', 7, x * L, H * 1.015, h * u * 1.15, { miroir: !!m, teinte: 'rgba(40,46,56,.94)', alpha: 0.85 });
    for (let i = 0; i < 9; i++) ton(c, cx - u * (0.012 + 0.02 * bruit(i, 4)), H * (0.93 + i * 0.008), u * 0.04, Math.max(1, H * 0.002), 'rgba(240,190,110,' + (0.5 - i * 0.045) + ')');
    /* le piquet de la lanterne */
    poly(c, [[cx - u * 0.006, cy + u * 0.04], [cx + u * 0.006, cy + u * 0.04], [cx + u * 0.01, H * 0.93], [cx - u * 0.01, H * 0.93]], degrade(c, 0, cy, 0, H * 0.93, [[0, '#5a5250'], [1, '#383438']]));
  }
  def({
    id: 'troxler', huile: true, cadre: 0, nom: 'Les feux follets', famille: 'Les couleurs fantômes', phrase: 'Fixe la petite flamme sans bouger : les lueurs s’éteignent.',
    legende: { titre: 'Elles sont toujours là', texte: 'Rien ne change dans le tableau. Ce qui reste parfaitement immobile au bord de ton regard cesse d’être signalé : sans contour net, les lueurs se fondent dans la brume. Bouge les yeux, elles reviennent. (Ignaz Troxler, 1804.)' },
    instrument: 'pipette', params: [],
    creer: () => ({}),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2;
      /* aucune touche dans la brume : un grain visible au bord du regard empêcherait les lueurs de s'éteindre */
      poser(c, 'marais', L, H, marais, { graine: 151, relief: 0.6, sens: () => 0, lisse(g, l, h) { g.fillStyle = degrade(g, 0, 0, 0, h, [[0, 'rgba(255,255,255,0)'], [0.13, '#fff'], [0.86, '#fff'], [0.93, 'rgba(255,255,255,0)']]); g.fillRect(0, 0, l, h); } });
      ['190,130,170', '110,160,190', '170,170,110', '130,120,190', '190,145,120', '120,175,145', '175,125,185', '115,150,200'].forEach((t, i) => {
        const a = i * TAU / 8 + 0.2, x = cx + Math.cos(a) * L * 0.33, y = cy + Math.sin(a) * H * 0.31;
        halo(c, x, y, u * 0.2, t, 0.85);
        if (k > 0) { c.globalAlpha = k; c.setLineDash([u * 0.012, u * 0.012]); cerne(c, x, y, u * 0.13, '#2b2b30', Math.max(1.5, u * 0.004)); c.setLineDash([]); c.globalAlpha = 1; }
      });
      /* la lanterne, seul point net */
      const n = Math.round(u * 0.13); c.drawImage(peindre('lanterne', n, Math.round(n * 1.3), (g, l, h) => { const x = l / 2; g.lineWidth = l * 0.04; g.strokeStyle = '#2a2220'; g.beginPath(); g.arc(x, h * 0.13, l * 0.12, 0, TAU); g.stroke(); poly(g, [[l * 0.2, h * 0.34], [x, h * 0.17], [l * 0.8, h * 0.34]], '#3a2e28'); ton(g, l * 0.27, h * 0.34, l * 0.46, h * 0.46, degrade(g, 0, h * 0.34, 0, h * 0.8, [[0, '#ffdc8c'], [1, '#d07c28']])); g.beginPath(); g.moveTo(x, h * 0.4); g.bezierCurveTo(x + l * 0.13, h * 0.58, x + l * 0.1, h * 0.7, x, h * 0.7); g.bezierCurveTo(x - l * 0.1, h * 0.7, x - l * 0.13, h * 0.58, x, h * 0.4); g.fillStyle = '#fffbe0'; g.fill(); for (const q of [0.25, 0.71]) ton(g, l * q, h * 0.33, l * 0.05, h * 0.48, '#2a2220'); ton(g, l * 0.18, h * 0.8, l * 0.64, h * 0.08, '#3a2e28'); }, { decoupe: '#3a2e28', taille: 1.8, relief: 0.6, images: OBJ }), Math.round(cx - n / 2), Math.round(cy - n * 0.72));
    }
  });

  /* ══════════ spirale et effet consécutif : la toupie de l'aubergiste ══════════ */
  function tableDeJeu(c, L, H) {
    const u = Math.min(L, H), P0 = L < H, cx = L / 2, cy = H / 2, R = u * 0.44; tx(c, 'au-tx-chene', 0, 0, L, H, u * 0.8, '#6a4424'); voile(c, L, H, '#b48a68'); lueur(c, 0, 0, u * 1.0, '255,190,110', 0.5);
    for (let i = 1; i < 5; i++) trait(c, 0, H * i / 5 + u * 0.01 * bruit(i, 3), L, H * i / 5, 'rgba(24,8,0,.55)', u * 0.006);
    if (P0) { const y0 = (cy - R) * 0.88, y1 = H * 0.975; piece(c, 'dej', 21, L * 0.14, y0, u * 0.17, { ombre: 1 }); flamme(c, L * 0.14, y0 - u * 0.174, u * 0.05); piece(c, 'bib', 29, L * 0.46, y0, u * 0.17, { ombre: 1 }); piece(c, 'dej', 3, L * 0.82, y0, u * 0.14, { ombre: 1 }); piece(c, 'hor', 26, L * 0.2, y1, u * 0.19, { ombre: 1 }); piece(c, 'dej', 12, L * 0.5, y1, u * 0.12, { ombre: 1 }); piece(c, 'bib', 18, L * 0.81, y1, u * 0.15, { ombre: 1 }); }
    else { const x0 = (cx - R) * 0.46; piece(c, 'dej', 21, x0, H * 0.32, u * 0.2, { ombre: 1 }); flamme(c, x0, H * 0.32 - u * 0.205, u * 0.055); piece(c, 'hor', 26, x0, H * 0.94, u * 0.2, { ombre: 1 }); piece(c, 'bib', 29, L - x0, H * 0.27, u * 0.18, { ombre: 1 }); piece(c, 'dej', 12, L - x0 * 0.9, H * 0.92, u * 0.14, { ombre: 1 }); }
    ombre(c, cx + u * 0.03, cy + u * 0.05, R * 1.22, R * 1.22, 0.75); disque(c, cx, cy, R * 1.07, '#5a3d14'); bronze(c, cx, cy, R * 1.03, R * 0.075); coins(c, L, H, 0.4);
  }
  def({
    id: 'toupie', huile: true, cadre: 2, nom: 'La grande toupie', famille: 'La lanterne des mouvements', phrase: 'Regarde le centre tourner, puis touche la toupie pour la figer.', anime: true, mouvement: 'Une spirale tourne. Regarde le centre, puis fige-la.',
    legende: { titre: 'Le monde repart à l’envers', texte: 'Une fois figée, la toupie ne bouge plus d’un pixel : regarde ta main ou le bois, ils semblent s’enfler en sens contraire. Les cellules qui guettaient un mouvement se sont lassées, leurs rivales prennent le dessus quelques secondes. (Effet de cascade, décrit par Robert Addams en 1834.)' },
    instrument: 'regle', params: [{ cle: 'bras', nom: 'Branches', type: 'curseur', min: 2, max: 8, pas: 1, valeur: 4 }, { cle: 'v', nom: 'Vitesse', type: 'curseur', min: 0.3, max: 2, pas: 0.1, valeur: 1 }, { cle: 'sens', nom: 'Sens', type: 'choix', valeur: 'rentre', options: [{ id: 'rentre', nom: 'Qui aspire' }, { id: 'sort', nom: 'Qui repousse' }] }, { cle: 'teinte', nom: 'Teintes', type: 'choix', valeur: 'ivoire', options: [{ id: 'ivoire', nom: 'Ivoire' }, { id: 'ambre', nom: 'Ambre' }, { id: 'lac', nom: 'Lac' }] }],
    creer: () => ({ bras: 4, v: 1, sens: 'rentre', teinte: 'ivoire', fige: null }),
    arret: (s) => s.fige !== null,
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, R = u * 0.44, [f, g] = { ivoire: ['#f0e6cc', '#231a14'], ambre: ['#f3c566', '#47204a'], lac: ['#cfe3e0', '#173f52'] }[s.teinte] || [];
      poser(c, 'jeu', L, H, tableDeJeu, { graine: 161 });
      disque(c, cx, cy, R, f);
      const a0 = (s.fige !== null ? s.fige : t * s.v * 1.7) * (s.sens === 'rentre' ? 1 : -1);
      for (let b = 0; b < s.bras; b++) {
        c.beginPath();
        for (const [d, n] of [[0, 1], [Math.PI / s.bras, -1]]) for (let i = n > 0 ? 0 : 90; i >= 0 && i <= 90; i += n) { const q = i / 90, a = b * TAU / s.bras + d + a0 + q * 7, x = cx + Math.cos(a) * q * R, y = cy + Math.sin(a) * q * R; if (i === 0 && n > 0) c.moveTo(x, y); else c.lineTo(x, y); if (i === 90 && n > 0) c.arc(cx, cy, R, a, a + Math.PI / s.bras); }
        c.fillStyle = g; c.fill();
      }
      disque(c, cx, cy, R * 0.075, laiton(c, cx - R * 0.08, cy - R * 0.08, cx + R * 0.08, cy + R * 0.08)); disque(c, cx, cy, R * 0.028, '#c2241c');
      if (s.fige !== null) { const h = u * 0.085, l = u * 0.6, y = Math.min(H - h * 1.1, cy + R - h * 0.4); rond(c, cx - l / 2, y, l, h, h * 0.3, 'rgba(24,12,4,.82)'); c.fillStyle = '#f4e3bd'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic ' + Math.round(u * 0.05) + 'px Georgia, serif'; c.fillText('Figée. Regarde ta main.', cx, y + h * 0.52); }
    },
    toucher(s) { s.fige = s.fige === null ? (s._t || 0) * s.v * 1.7 : null; return null; }
  });

  /* rangés par salles */
  AU.ordre = ['echiquier', 'derive', 'cafe', 'ebbinghaus', 'white', 'mullerlyer', 'pinna', 'contraste', 'kanizsa', 'ponzo', 'pieds', 'cornsweet', 'etoffes', 'poggendorff', 'barbier', 'munker', 'hering', 'respire', 'troxler', 'zollner', 'ouchi', 'remanence', 'cage', 'toupie', 'girouette'];
})(window.AU);

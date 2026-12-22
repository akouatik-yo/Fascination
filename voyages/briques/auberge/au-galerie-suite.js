/* L'Auberge · la suite de la galerie : mouvement, couleurs, droites, figures qui hésitent.
   Même contrat que au-galerie-tableaux.js. `anime` : le tableau bouge (toujours annoncé) ; t = secondes d'observation. */
(function (AU) {
  'use strict';
  const { def, fond, ton, degrade, halo, plan, objet, rgb, gris, disque, trait, poly, ombre, laiton, clamp, NEUTRE } = AU.peintre;
  const TAU = Math.PI * 2;
  const rond = (c, x, y, l, h, r, f) => { c.beginPath(); c.roundRect(x, y, l, h, r); c.fillStyle = f; c.fill(); };
  const cerne = (c, x, y, r, f, w) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = f; c.lineWidth = w; c.stroke(); };
  const nuit = (c, L, H, haut, bas) => ton(c, 0, 0, L, H, degrade(c, 0, 0, 0, H, [[0, haut], [1, bas]]));
  const etoiles = (c, L, H, n, ym) => { for (let i = 0; i < n; i++) disque(c, (i * 89 % 103) / 103 * L, (i * 41 % 97) / 97 * H * ym, Math.min(L, H) * 0.0025 * (1 + (i % 3) * 0.4), 'rgba(255,244,215,.75)'); };
  const boiserie = (c, L, H, voile) => { fond(c, 'au-tx-ronce', 0, 0, L, H, Math.min(L, H) * 0.8, '#4a2a15'); ton(c, 0, 0, L, H, 'rgba(14,6,0,' + (voile == null ? 0.42 : voile) + ')'); halo(c, L * 0.2, H * 0.1, Math.max(L, H) * 0.7, '255,190,110', 0.3); };
  const tombee = (c, x, y, l, h, fn) => { c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = Math.min(l, h) * 0.1; c.shadowOffsetY = Math.min(l, h) * 0.04; fn(); c.restore(); };

  /* ══════════ Pinna-Brelstaff : la pendule qui tourne quand on s'approche ══════════ */
  def({
    id: 'pinna', cadre: 3, nom: 'Le cadran qui s’approche', famille: 'Les images qui bougent', phrase: 'Glisse le doigt de haut en bas : les deux anneaux semblent tourner.',
    legende: { titre: 'Elles ne font que grandir', texte: 'Sous ton doigt, chaque petit trait s’éloigne ou se rapproche du centre en ligne droite. Mais un trait penché vu par une petite fenêtre de ta rétine ne dit pas dans quel sens il glisse : ton œil choisit la perpendiculaire, et toute la couronne paraît tourner. (Baingio Pinna et Gavin Brelstaff, 2000.)' },
    instrument: 'regle', params: [{ cle: 'zoom', nom: 'Distance', type: 'curseur', min: 0.75, max: 1.3, pas: 0.01, valeur: 1 }],
    creer: () => ({ zoom: 1 }),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, R = u * 0.47, z = s.zoom;
      boiserie(c, L, H, 0.5);
      for (const [dy, f] of [[-1, 0.62], [1, 0.62]]) if (H > L * 1.2) { const y = cy + dy * (R + u * 0.17); tombee(c, cx - u * 0.13, y - u * 0.13, u * 0.26, u * 0.26, () => disque(c, cx, y, u * 0.12, laiton(c, cx - u * 0.12, y - u * 0.12, cx + u * 0.12, y + u * 0.12))); disque(c, cx, y, u * 0.09, '#e9dfc6'); trait(c, cx, y, cx, y - u * 0.065, '#1b130b', u * 0.008); trait(c, cx, y, cx + dy * u * 0.045, y + u * 0.02, '#1b130b', u * 0.012); }
      tombee(c, cx - R, cy - R, R * 2, R * 2, () => disque(c, cx, cy, R, laiton(c, cx - R, cy - R, cx + R, cy + R)));
      disque(c, cx, cy, R * 0.93, '#7f7c78');
      c.lineCap = 'butt';
      for (const [r0, n, sens] of [[0.72, 46, 1], [0.5, 32, -1]]) {
        const r = R * r0 * z / 1.02, e = R * 0.07 * z;
        for (let i = 0; i < n; i++) {
          const a = i * TAU / n, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r, b = a + sens * Math.PI / 4, dx = Math.cos(b) * e, dy = Math.sin(b) * e, nx = -Math.sin(b) * e * 0.22, ny = Math.cos(b) * e * 0.22;
          if (k < 1) { trait(c, x - dx + nx, y - dy + ny, x + dx + nx, y + dy + ny, '#f8f6f0', e * 0.42); trait(c, x - dx - nx, y - dy - ny, x + dx - nx, y + dy - ny, '#0f0d0c', e * 0.42); }
          if (k > 0) { c.globalAlpha = k; trait(c, cx, cy, cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9, 'rgba(200,40,30,.5)', 1); c.globalAlpha = 1; }
        }
      }
      disque(c, cx, cy, R * 0.055, laiton(c, cx - R * 0.06, cy - R * 0.06, cx + R * 0.06, cy + R * 0.06)); disque(c, cx, cy, R * 0.018, '#1b130b');
    },
    toucher: (s, x, y) => ({ y, v: s.zoom }),
    glisser(s, p, x, y, L, H) { s.zoom = clamp(p.v + (p.y - y) / (H * 0.8), 0.75, 1.3); }
  });

  /* ══════════ les pieds qui marchent : deux savates sur un tapis rayé ══════════ */
  /* vue de dessus : talon rond, taille pincée, bout large ; les deux bouts restent francs, c'est eux que l'œil suit */
  function savate(c, x, y, l, h, f) {
    const m = y + h / 2;
    c.beginPath(); c.moveTo(x, m - h * 0.34); c.quadraticCurveTo(x, y + h * 0.04, x + l * 0.14, y + h * 0.06); c.bezierCurveTo(x + l * 0.4, y + h * 0.22, x + l * 0.5, y - h * 0.06, x + l * 0.78, y); c.quadraticCurveTo(x + l, y + h * 0.04, x + l, m);
    c.quadraticCurveTo(x + l, y + h * 0.96, x + l * 0.78, y + h); c.bezierCurveTo(x + l * 0.5, y + h * 1.06, x + l * 0.4, y + h * 0.78, x + l * 0.14, y + h * 0.94); c.quadraticCurveTo(x, y + h * 0.96, x, m + h * 0.34); c.closePath(); c.fillStyle = f; c.fill();
    c.beginPath(); c.ellipse(x + l * 0.3, m, l * 0.2, h * 0.2, 0, 0, TAU); c.fillStyle = 'rgba(0,0,0,.28)'; c.fill();
    c.beginPath(); c.moveTo(x + l * 0.56, y + h * 0.08); c.quadraticCurveTo(x + l * 0.47, m, x + l * 0.56, y + h * 0.92); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = Math.max(1, h * 0.07); c.stroke();
  }
  def({
    id: 'pieds', cadre: 6, nom: 'Les savates de l’aubergiste', famille: 'Les images qui bougent', phrase: 'La jaune et la bleue marchent… l’une après l’autre ?', anime: true, mouvement: 'Deux savates traversent un tapis rayé.',
    legende: { titre: 'Elles glissent ensemble', texte: 'Les deux savates avancent à la même vitesse, sans un à-coup. Quand le bord d’une savate passe sur une rayure de luminosité voisine, il se voit à peine et elle semble s’arrêter ; sur une rayure contrastée, elle semble bondir. (Stuart Anstis, 2003.)' },
    instrument: 'regle', params: [{ cle: 'v', nom: 'Allure', type: 'curseur', min: 0.3, max: 2, pas: 0.1, valeur: 1 }],
    creer: () => ({ v: 1 }),
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), pas = Math.max(4, Math.round(L / 36)) * 2, y0 = Math.round(H * 0.28), h = Math.round(H * 0.52);
      fond(c, 'au-tx-parquet', 0, 0, L, H, u * 0.7, '#4a2e18'); ton(c, 0, 0, L, H, 'rgba(20,8,0,.35)');
      /* la chambre : mur, lit à l'édredon, chevet et chandelle */
      const ym = y0 - Math.round(H * 0.015);
      fond(c, 'au-tx-papier', 0, 0, L, ym, u * 0.55, '#3c4a38'); ton(c, 0, 0, L, ym, 'rgba(20,10,30,.3)'); ton(c, 0, ym - H * 0.012, L, H * 0.012, '#c79a5c');
      tombee(c, L * 0.04, ym * 0.3, L * 0.58, ym * 0.7, () => { rond(c, L * 0.04, ym * 0.12, L * 0.07, ym * 0.88, L * 0.025, '#4a2814'); rond(c, L * 0.08, ym * 0.55, L * 0.52, ym * 0.34, ym * 0.1, '#8c2b33'); });
      rond(c, L * 0.12, ym * 0.42, L * 0.16, ym * 0.2, ym * 0.09, '#f1e9d6');
      for (let i = 0; i < 6; i++) trait(c, L * (0.2 + i * 0.07), ym * 0.57, L * (0.17 + i * 0.07), ym * 0.87, 'rgba(255,220,160,.3)', Math.max(1, u * 0.005));
      halo(c, L * 0.8, ym * 0.45, u * 0.4, '255,185,90', 0.6);
      tombee(c, L * 0.68, ym * 0.66, L * 0.26, ym * 0.34, () => fond(c, 'au-tx-noyer', L * 0.68, ym * 0.66, L * 0.24, ym * 0.34, u * 0.3, '#3a2113'));
      objet(c, 'dej', 21, L * 0.8, ym * 0.67, ym * 0.62, { ombre: 0.7 });
      objet(c, 'bib', 26, L * 0.2, H * 0.965, H * 0.13, { ombre: 0.8 }); objet(c, 'hor', 24, L * 0.8, H * 0.93, H * 0.08, { ombre: 0.6 });
      tombee(c, 0, y0, L, h, () => ton(c, -5, y0, L + 10, h, '#77202a'));
      for (let y = y0 + 3; y < y0 + h; y += h - 16) for (let x = 0; x < L; x += u * 0.03) ton(c, x, y, u * 0.015, 8, '#d8ab5c');
      const yi = y0 + Math.round(h * 0.07), hi = Math.round(h * 0.86);
      ton(c, 0, yi, L, hi, '#f4f1ea'); for (let x = 0; x < L; x += pas) ton(c, x, yi, pas / 2, hi, '#100e0d');
      if (k > 0) { c.globalAlpha = k; ton(c, 0, yi, L, hi, rgb(NEUTRE)); c.globalAlpha = 1; }
      const l = pas * 4, ep = Math.round(hi * 0.16), x = Math.round(((t * s.v * L * 0.07 + L * 0.2) % (L + l)) - l);
      savate(c, x, yi + Math.round(hi * 0.24), l, ep, '#e6d23c'); savate(c, x, yi + Math.round(hi * 0.63), l, ep, '#1c2260');
      if (k > 0) { c.globalAlpha = k; for (const xx of [x, x + l]) trait(c, xx, yi, xx, yi + hi, '#fff6d8', Math.max(1, L / 300)); c.globalAlpha = 1; }
    }
  });

  /* ══════════ l'enseigne du barbier ══════════ */
  def({
    id: 'barbier', cadre: 9, nom: 'La lucarne du barbier', famille: 'Les images qui bougent', phrase: 'Change la forme de la lucarne : les rayures changent de direction.', anime: true, mouvement: 'Des rayures défilent derrière une ouverture.',
    legende: { titre: 'La lucarne décide', texte: 'Les rayures avancent toujours de la même façon. Un bord droit vu seul ne dit pas comment il glisse le long de lui-même : ton regard tranche d’après la forme de l’ouverture, et suit son plus grand côté. (Hans Wallach, 1935.)' },
    instrument: 'regle', params: [{ cle: 'forme', nom: 'Ouverture', type: 'choix', valeur: 'haute', options: [{ id: 'haute', nom: 'Haute' }, { id: 'large', nom: 'Large' }, { id: 'ronde', nom: 'Ronde' }] }, { cle: 'v', nom: 'Vitesse', type: 'curseur', min: 0.3, max: 2, pas: 0.1, valeur: 0.8 }],
    creer: () => ({ forme: 'haute', v: 0.8 }),
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), cx = L / 2, cy = Math.round(H * 0.52);
      fond(c, 'au-tx-platre', 0, 0, L, H, u * 0.6, '#8a7b66'); ton(c, 0, 0, L, H, 'rgba(40,20,30,.55)');
      halo(c, L * 0.5, H * 0.08, u * 0.6, '255,190,100', 0.5);
      for (const x of [0.015, 0.775]) {      // deux vitrines éclairées et leur soubassement de bois
        tombee(c, L * x, H * 0.24, L * 0.21, H * 0.5, () => ton(c, L * x, H * 0.24, L * 0.21, H * 0.5, '#2c1a10'));
        ton(c, L * (x + 0.02), H * 0.26, L * 0.17, H * 0.46, degrade(c, 0, H * 0.26, 0, H * 0.72, [[0, '#f0b866'], [1, '#7a3c18']]));
        for (const y of [0.4, 0.56]) ton(c, L * (x + 0.02), H * y, L * 0.17, H * 0.012, '#2c1a10'); ton(c, L * (x + 0.1), H * 0.26, L * 0.01, H * 0.46, '#2c1a10');
        objet(c, x < 0.5 ? 'dej' : 'bib', x < 0.5 ? 22 : 14, L * (x + 0.06), H * 0.4, H * 0.09); objet(c, 'hor', x < 0.5 ? 10 : 18, L * (x + 0.13), H * 0.56, H * 0.09);
      }
      fond(c, 'au-tx-lambris', 0, H * 0.76, L, H * 0.18, u * 0.4, '#3a2113'); ton(c, 0, H * 0.76, L, H * 0.012, '#c79a5c'); ton(c, 0, H * 0.94, L, H * 0.06, '#2a2320');
      tombee(c, L * 0.2, H * 0.05, L * 0.6, H * 0.1, () => rond(c, L * 0.2, H * 0.05, L * 0.6, H * 0.09, u * 0.02, '#14343c'));
      c.fillStyle = '#f2d48a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold ' + Math.round(u * 0.07) + 'px Georgia, serif'; c.fillText('BARBIER', cx, H * 0.096);
      const d = { haute: [u * 0.26, Math.min(H * 0.68, u * 0.95)], large: [u * 0.86, u * 0.26], ronde: [u * 0.64, u * 0.64] }[s.forme];
      const chemin = () => { c.beginPath(); if (s.forme === 'ronde') c.arc(cx, cy, d[0] / 2, 0, TAU); else c.rect(cx - d[0] / 2, cy - d[1] / 2, d[0], d[1]); };
      const e = u * 0.035; tombee(c, cx - d[0] / 2 - e, cy - d[1] / 2 - e, d[0] + 2 * e, d[1] + 2 * e, () => { c.lineWidth = e * 2; c.strokeStyle = laiton(c, cx - d[0] / 2, cy - d[1] / 2, cx + d[0] / 2, cy + d[1] / 2); chemin(); c.stroke(); });
      const rayures = (a) => {
        const p = u * 0.1, sh = (t * s.v * u * 0.09) % (4 * p), cols = ['#a82a30', '#efe7d6', '#27447a', '#efe7d6'];
        c.globalAlpha = a; c.save(); c.translate(cx, cy); c.rotate(-Math.PI / 4);
        const R = Math.hypot(L, H); for (let i = -Math.ceil(R / p) - 4; i < R / p + 4; i++) ton(c, i * p + sh, -R, p + 0.5, 2 * R, cols[((i % 4) + 4) % 4]);
        c.restore(); c.globalAlpha = 1;
      };
      c.save(); chemin(); c.clip(); rayures(1); c.restore();
      if (k > 0) { rayures(0.6 * k); c.lineWidth = 2; c.strokeStyle = '#ffe2a0'; chemin(); c.stroke(); }
      for (const y of [cy - d[1] / 2 - e * 1.6, cy + d[1] / 2 + e * 1.6]) disque(c, cx, y, e * 0.7, laiton(c, cx - e, y - e, cx + e, y + e));
    }
  });

  /* ══════════ le carré qui respire ══════════ */
  def({
    id: 'respire', cadre: 1, nom: 'La lanterne qui respire', famille: 'Les images qui bougent', phrase: 'La lumière derrière la grille enfle et se resserre.', anime: true, mouvement: 'Une forme tourne derrière un panneau.',
    legende: { titre: 'Un carré rigide', texte: 'C’est un carré qui tourne, sans changer de taille. Quatre caches de la couleur du fond en masquent les coins : avec les seuls côtés, ton regard reconstruit une forme qui palpite. Révèle pour voir les caches. (D’après Maggie Shiffrar et Misha Pavel, 1991.)' },
    instrument: 'regle', params: [{ cle: 'v', nom: 'Vitesse', type: 'curseur', min: 0.2, max: 1.4, pas: 0.1, valeur: 0.7 }],
    creer: () => ({ v: 0.7 }),
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, fondC = '#1b2136', d = u * 0.25, a = t * s.v + 0.35;
      ton(c, 0, 0, L, H, fondC);
      c.save(); c.translate(cx, cy); c.rotate(a); ton(c, -d, -d, 2 * d, 2 * d, '#f0b64a'); c.restore();
      /* les caches, aux quatre coins de la fenêtre */
      const e = d * 0.72;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = cx + (sx < 0 ? -d * 1.6 : d * 1.6 - (d * 1.6 - e * 0.55)), y = cy + (sy < 0 ? -d * 1.6 : d * 1.6 - (d * 1.6 - e * 0.55)), w = d * 1.6 - e * 0.55;
        ton(c, x, y, w, w, fondC);
        if (k > 0) { c.globalAlpha = k; ton(c, x, y, w, w, '#6d5a86'); c.strokeStyle = '#e8c170'; c.lineWidth = 2; c.strokeRect(x, y, w, w); c.globalAlpha = 0.6 * k; c.save(); c.translate(cx, cy); c.rotate(a); c.strokeStyle = '#ffdc94'; c.strokeRect(-d, -d, 2 * d, 2 * d); c.restore(); c.globalAlpha = 1; }
      }
      etoiles(c, L, H * 0.22, 18, 1);
      if (H > L) {
        halo(c, L * 0.8, H * 0.09, u * 0.16, '240,235,255', 0.35); disque(c, L * 0.8, H * 0.09, u * 0.045, '#eee9d8');
        const toits = [[0, 0.88, 0.2], [0.17, 0.83, 0.24], [0.39, 0.89, 0.22], [0.58, 0.81, 0.2], [0.76, 0.86, 0.26]];
        for (const [x, y, w] of toits) { poly(c, [[x * L, H], [x * L, y * H], [(x + w / 2) * L, (y - 0.055) * H], [(x + w) * L, y * H], [(x + w) * L, H]], '#0d1020'); for (let i = 0; i < 2; i++) ton(c, (x + w * (0.22 + i * 0.42)) * L, (y + 0.03 + i * 0.015) * H, L * 0.035, H * 0.028, '#e9a94a'); }
        poly(c, [[L * 0.64, H * 0.8], [L * 0.68, H * 0.7], [L * 0.72, H * 0.8]], '#0d1020'); ton(c, L * 0.65, H * 0.8, L * 0.06, H * 0.2, '#0d1020');
      }
    }
  });

  /* ══════════ image rémanente : le bouquet fantôme ══════════ */
  function bouquet(c, L, H, couleurs) {
    const u = Math.min(L, H), cx = L / 2, by = H * 0.82, col = (i, secours) => (couleurs ? couleurs[i] : secours);
    const fleur = (x, y, r, f, coeur) => { for (let i = 0; i < 7; i++) { const a = i * TAU / 7; c.beginPath(); c.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, r * 0.34, a, 0, TAU); c.fillStyle = f; c.fill(); if (!couleurs) { c.strokeStyle = '#6c6860'; c.lineWidth = 1; c.stroke(); } } disque(c, x, y, r * 0.34, coeur); if (!couleurs) cerne(c, x, y, r * 0.34, '#6c6860', 1); };
    const tiges = [[-0.26, 0.3], [0, 0.2], [0.27, 0.32], [-0.14, 0.45], [0.16, 0.47]];
    for (const [dx, y] of tiges) { c.beginPath(); c.moveTo(cx, by - u * 0.25); c.quadraticCurveTo(cx + dx * u * 0.3, H * (y + 0.2), cx + dx * u, H * y); c.strokeStyle = col(1, '#6c6860'); c.lineWidth = couleurs ? u * 0.014 : 1.2; c.stroke(); c.beginPath(); c.ellipse(cx + dx * u * 0.62, H * (y + 0.14), u * 0.07, u * 0.028, dx < 0 ? 0.6 : -0.6, 0, TAU); if (couleurs) { c.fillStyle = col(1); c.fill(); } else { c.lineWidth = 1; c.stroke(); } }
    tiges.forEach(([dx, y], i) => fleur(cx + dx * u, H * y, u * (i < 3 ? 0.12 : 0.095), col(i < 3 ? 0 : 3, 'rgba(0,0,0,0)'), col(2, 'rgba(0,0,0,0)')));
    c.beginPath(); c.moveTo(cx - u * 0.1, by - u * 0.27); c.bezierCurveTo(cx - u * 0.06, by - u * 0.18, cx - u * 0.24, by - u * 0.1, cx - u * 0.13, by); c.lineTo(cx + u * 0.13, by); c.bezierCurveTo(cx + u * 0.24, by - u * 0.1, cx + u * 0.06, by - u * 0.18, cx + u * 0.1, by - u * 0.27); c.closePath();
    if (couleurs) { c.fillStyle = col(4); c.fill(); } else { c.strokeStyle = '#6c6860'; c.lineWidth = 1.2; c.stroke(); }
    trait(c, L * 0.12, by + 2, L * 0.88, by + 2, col(5, '#6c6860'), couleurs ? u * 0.012 : 1.2);
    const px = cx, py = H * 0.43; disque(c, px, py, u * 0.016, '#fff'); disque(c, px, py, u * 0.009, '#000');
  }
  const DUREE = 20;
  def({
    id: 'remanence', cadre: 2, nom: 'Le bouquet fantôme', famille: 'Les couleurs fantômes', phrase: 'Fixe le point blanc, puis regarde le gris.', anime: true, mouvement: 'Vingt secondes à fixer un point, puis un gris. Sans flash.',
    legende: { titre: 'Les couleurs sont dans ton œil', texte: 'Le second tableau est gris, avec un simple trait : aucune couleur n’y est peinte. Les cellules de ta rétine qui ont longtemps vu une teinte se fatiguent ; sur le gris, ses opposées l’emportent quelques secondes. (Décrit par Goethe, 1810.)' },
    instrument: 'pipette', params: [],
    creer: () => ({ gris: false }),
    arret: (s) => s.gris,
    dessiner(c, L, H, s, k, t) {
      ton(c, 0, 0, L, H, '#c6c2ba');
      if (s.gris || t >= DUREE || k > 0.5) { bouquet(c, L, H, null); return; }
      bouquet(c, L, H, ['#26b7c9', '#c2479c', '#2b52c4', '#3fc7a4', '#e39a24', '#7b63c6']);
      ton(c, L * 0.12, H * 0.93, L * 0.76 * (1 - t / DUREE), Math.max(2, H * 0.006), '#6c6860');
    },
    toucher: (s) => { s.gris = !s.gris; return null; }
  });

  /* ══════════ Hering : deux tringles devant une rosace ══════════ */
  def({
    id: 'hering', cadre: 8, nom: 'La rosace aux deux tringles', famille: 'Les lignes impossibles', phrase: 'Les tringles rouges paraissent bombées.',
    legende: { titre: 'Droites comme des règles', texte: 'Les deux tringles sont parfaitement droites et parallèles. Les rayons qui les croisent sous des angles changeants suggèrent un tunnel ; ton regard corrige une perspective qui n’existe pas et courbe les droites. (Ewald Hering, 1861.)' },
    instrument: 'regle', params: [{ cle: 'n', nom: 'Nombre de rayons', type: 'curseur', min: 0, max: 72, pas: 2, valeur: 44 }],
    creer: () => ({ n: 44 }),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, R = Math.hypot(L, H) / 2;
      ton(c, 0, 0, L, H, degrade(c, 0, 0, 0, H, [[0, '#f1dcae'], [0.5, '#fbeecb'], [1, '#e2bd86']]));
      c.globalAlpha = 1 - k;
      for (let i = 0; i < s.n; i++) { const a = (i + 0.5) * TAU / s.n; poly(c, [[cx, cy], [cx + Math.cos(a - 0.012) * R, cy + Math.sin(a - 0.012) * R], [cx + Math.cos(a + 0.012) * R, cy + Math.sin(a + 0.012) * R]], '#3a4a6c'); }
      disque(c, cx, cy, u * 0.085, laiton(c, cx - u * 0.09, cy - u * 0.09, cx + u * 0.09, cy + u * 0.09)); disque(c, cx, cy, u * 0.05, '#27406a'); for (let i = 0; i < 8; i++) disque(c, cx + Math.cos(i * TAU / 8) * u * 0.067, cy + Math.sin(i * TAU / 8) * u * 0.067, u * 0.008, '#27406a');
      c.globalAlpha = 1;
      const e = Math.round(Math.max(4, u * 0.022));
      for (const x of [cx - u * 0.16, cx + u * 0.16]) { ton(c, Math.round(x - e / 2), 0, e, H, '#a62a22'); ton(c, Math.round(x - e / 2), 0, Math.max(1, e * 0.22), H, '#e8705c'); }
    }
  });

  /* ══════════ Ōuchi : le hublot ══════════ */
  def({
    id: 'ouchi', cadre: 11, nom: 'Le hublot', famille: 'Les images qui bougent', phrase: 'Le verre du milieu flotte et glisse. Promène ton regard.',
    legende: { titre: 'Tout est soudé', texte: 'Le disque central ne bouge pas d’un pixel. Tes yeux tremblent sans cesse ; les briquettes couchées et les briquettes debout ne renvoient pas la même impression de ce tremblement, et ton regard conclut que le centre se détache. (Hajime Ōuchi, 1977.)' },
    instrument: 'regle', params: [],
    creer: () => ({}),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L >> 1, cy = H >> 1, R = Math.round(u * 0.46), r = Math.round(R * 0.56), a = Math.max(2, Math.round(u / 84)), b = a * 4;
      boiserie(c, L, H, 0.55);
      for (let i = 0; i < 16; i++) { const g = i * TAU / 16; disque(c, cx + Math.cos(g) * (R + u * 0.028), cy + Math.sin(g) * (R + u * 0.028), u * 0.011, '#e8c170'); }
      tombee(c, cx - R, cy - R, 2 * R, 2 * R, () => cerne(c, cx, cy, R + u * 0.012, laiton(c, cx - R, cy - R, cx + R, cy + R), u * 0.075));
      const damier = (w, h) => { ton(c, cx - R, cy - R, 2 * R, 2 * R, '#f1ece0'); c.fillStyle = '#14120f'; for (let j = 0, y = cy - R; y < cy + R; j++, y += h) for (let x = cx - R + (j & 1) * w; x < cx + R; x += 2 * w) c.fillRect(x, y, w, h); };
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip(); damier(b, a);
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip(); damier(a, b); c.restore(); c.restore();
      if (k > 0) { c.globalAlpha = k; cerne(c, cx, cy, r, '#e0301e', Math.max(2, u * 0.01)); trait(c, cx - R, cy, cx + R, cy, '#e0301e', 1.5); trait(c, cx, cy - R, cx, cy + R, '#e0301e', 1.5); c.globalAlpha = 1; }
    }
  });

  /* ══════════ Troxler : les feux follets ══════════ */
  def({
    id: 'troxler', cadre: 0, nom: 'Les feux follets', famille: 'Les couleurs fantômes', phrase: 'Fixe la petite flamme sans bouger : les lueurs s’éteignent.',
    legende: { titre: 'Elles sont toujours là', texte: 'Rien ne change dans le tableau. Ce qui reste parfaitement immobile au bord de ton regard cesse d’être signalé : sans contour net, les lueurs se fondent dans la brume. Bouge les yeux, elles reviennent. (Ignaz Troxler, 1804.)' },
    instrument: 'pipette', params: [],
    creer: () => ({}),
    dessiner(c, L, H, s, k) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2;
      ton(c, 0, 0, L, H, '#8d8d92');
      const teintes = ['190,130,170', '110,160,190', '170,170,110', '130,120,190', '190,145,120', '120,175,145', '175,125,185', '115,150,200'];
      teintes.forEach((t, i) => {
        const a = i * TAU / 8 + 0.2, x = cx + Math.cos(a) * L * 0.33, y = cy + Math.sin(a) * H * 0.33;
        halo(c, x, y, u * 0.2, t, 0.85);
        if (k > 0) { c.globalAlpha = k; c.setLineDash([5, 5]); cerne(c, x, y, u * 0.13, '#2b2b30', 1.5); c.setLineDash([]); c.globalAlpha = 1; }
      });
      trait(c, cx, cy + u * 0.03, cx, cy + u * 0.075, '#3a2c22', u * 0.02);
      c.beginPath(); c.moveTo(cx, cy - u * 0.045); c.bezierCurveTo(cx + u * 0.035, cy, cx + u * 0.025, cy + u * 0.028, cx, cy + u * 0.028); c.bezierCurveTo(cx - u * 0.025, cy + u * 0.028, cx - u * 0.035, cy, cx, cy - u * 0.045); c.fillStyle = '#ffb02e'; c.fill(); disque(c, cx, cy + u * 0.008, u * 0.009, '#fff6d0');
    }
  });

  /* ══════════ spirale et effet consécutif : la toupie de l'aubergiste ══════════ */
  def({
    id: 'toupie', cadre: 2, nom: 'La grande toupie', famille: 'La lanterne des mouvements', phrase: 'Regarde le centre tourner, puis touche la toupie pour la figer.', anime: true, mouvement: 'Une spirale tourne. Regarde le centre, puis fige-la.',
    legende: { titre: 'Le monde repart à l’envers', texte: 'Une fois figée, la toupie ne bouge plus d’un pixel : regarde ta main ou le bois, ils semblent s’enfler en sens contraire. Les cellules qui guettaient un mouvement se sont lassées, leurs rivales prennent le dessus quelques secondes. (Effet de cascade, décrit par Robert Addams en 1834.)' },
    instrument: 'regle', params: [{ cle: 'bras', nom: 'Branches', type: 'curseur', min: 2, max: 8, pas: 1, valeur: 4 }, { cle: 'v', nom: 'Vitesse', type: 'curseur', min: 0.3, max: 2, pas: 0.1, valeur: 1 }, { cle: 'sens', nom: 'Sens', type: 'choix', valeur: 'rentre', options: [{ id: 'rentre', nom: 'Qui aspire' }, { id: 'sort', nom: 'Qui repousse' }] }, { cle: 'teinte', nom: 'Teintes', type: 'choix', valeur: 'ivoire', options: [{ id: 'ivoire', nom: 'Ivoire' }, { id: 'ambre', nom: 'Ambre' }, { id: 'lac', nom: 'Lac' }] }],
    creer: () => ({ bras: 4, v: 1, sens: 'rentre', teinte: 'ivoire', fige: null }),
    arret: (s) => s.fige !== null,
    dessiner(c, L, H, s, k, t) {
      const u = Math.min(L, H), cx = L / 2, cy = H / 2, R = u * 0.44;
      fond(c, 'au-tx-chene', 0, 0, L, H, u * 0.7, '#6a4424'); ton(c, 0, 0, L, H, 'rgba(20,8,0,.3)');
      const [f, g] = { ivoire: ['#f0e6cc', '#231a14'], ambre: ['#f3c566', '#47204a'], lac: ['#cfe3e0', '#173f52'] }[s.teinte] || [];
      ombre(c, cx + u * 0.03, cy + u * 0.05, R * 1.22, R * 1.22, 0.6);
      disque(c, cx, cy, R * 1.06, laiton(c, cx - R, cy - R, cx + R, cy + R));
      disque(c, cx, cy, R, f);
      const a0 = (s.fige !== null ? s.fige : t * s.v * 1.7) * (s.sens === 'rentre' ? 1 : -1);
      for (let b = 0; b < s.bras; b++) {
        c.beginPath();
        for (const [d, n] of [[0, 1], [Math.PI / s.bras, -1]]) for (let i = n > 0 ? 0 : 90; i >= 0 && i <= 90; i += n) { const q = i / 90, a = b * TAU / s.bras + d + a0 + q * 7, x = cx + Math.cos(a) * q * R, y = cy + Math.sin(a) * q * R; if (i === 0 && n > 0) c.moveTo(x, y); else c.lineTo(x, y); }
        c.fillStyle = g; c.fill();
      }
      disque(c, cx, cy, R * 0.075, laiton(c, cx - R * 0.08, cy - R * 0.08, cx + R * 0.08, cy + R * 0.08)); disque(c, cx, cy, R * 0.028, '#c2241c');
      if (s.fige !== null) { c.fillStyle = '#f4e3bd'; c.textAlign = 'center'; c.font = 'italic ' + Math.round(u * 0.05) + 'px Georgia, serif'; c.fillText('Figée. Regarde ta main.', cx, Math.min(H * 0.95, cy + R + u * 0.13)); }
    },
    toucher(s) { s.fige = s.fige === null ? (s._t || 0) * s.v * 1.7 : null; return null; }
  });

  AU.ordre.push('pinna', 'pieds', 'barbier', 'respire', 'etoffes', 'munker', 'remanence', 'poggendorff', 'hering', 'zollner', 'ouchi', 'troxler', 'toupie', 'girouette', 'cage');
  /* rangés par salles */
  AU.ordre = ['echiquier', 'derive', 'cafe', 'ebbinghaus', 'white', 'mullerlyer', 'pinna', 'contraste', 'kanizsa', 'ponzo', 'pieds', 'cornsweet', 'etoffes', 'poggendorff', 'barbier', 'munker', 'hering', 'respire', 'troxler', 'zollner', 'ouchi', 'remanence', 'cage', 'toupie', 'girouette'];
})(window.AU);

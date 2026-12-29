/* L'Auberge · l'atelier du fabricant de mirages : cinq familles de tours réglables au doigt, un carnet, et le défi à deux.
   Ce qui est « vrai » vient toujours des réglages eux-mêmes. Aucun score, aucun chronomètre. */
(function (AU) {
  'use strict';
  const N = AU.noyau, TAU = Math.PI * 2;
  const SERIF = "'Voyages Serif', Georgia, serif";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const copie = (o) => JSON.parse(JSON.stringify(o));
  const fr = (v, d) => v.toFixed(d || 0).replace('.', ',');
  const gris = (v) => 'rgb(' + v + ',' + v + ',' + v + ')';
  const disque = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = f; c.fill(); };
  const trait = (c, x1, y1, x2, y2, f, w) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = f; c.lineWidth = w; c.stroke(); };
  const ecrit = (c, s, x, y, t, f, style) => { c.font = (style || '') + ' ' + Math.round(t) + 'px ' + SERIF; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = f; c.fillText(s, x, y); };
  const curseur = (cle, nom, min, max, pas, unite) => ({ cle, nom, type: 'curseur', min, max, pas, unite });
  const bascule = (cle, nom) => ({ cle, nom, type: 'bascule' });
  const choix = (cle, nom, o) => ({ cle, nom, type: 'choix', options: o.map(([id, n]) => ({ id, nom: n })) });

  /* matières de l'auberge : une image répétée dans un rectangle, à l'échelle voulue */
  const img = (n) => (AU.pretes || {})[n];
  function matiere(c, n, x, y, l, h, cote, secours, voile) {
    const i = img(n);
    c.save(); c.beginPath(); c.rect(x, y, l, h); c.clip();
    if (i) for (let yy = y; yy < y + h; yy += cote) for (let xx = x; xx < x + l; xx += cote) c.drawImage(i, xx, yy, cote + 1, cote + 1);
    else { c.fillStyle = secours; c.fillRect(x, y, l, h); }
    if (voile) { c.fillStyle = voile; c.fillRect(x, y, l, h); }
    c.restore();
  }
  const degrade = (c, x0, y0, x1, y1, arrets) => { const g = c.createLinearGradient(x0, y0, x1, y1); arrets.forEach((a) => g.addColorStop(a[0], a[1])); return g; };
  const halo = (c, x, y, r, rvb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rvb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rvb + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const boule = (c, x, y, r) => { const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r); g.addColorStop(0, '#fff0bc'); g.addColorStop(0.5, '#b98a3c'); g.addColorStop(1, '#4a3010'); disque(c, x, y, r, g); };

  /* objets de la photographie : [planche, numéro, nom] */
  const OBJETS = { tasse: ['dej', 2, 'La tasse'], theiere: ['dej', 1, 'La théière'], pomme: ['dej', 12, 'La pomme'], pendule: ['hor', 0, 'La pendulette'], coucou: ['hor', 4, 'Le coucou'], globe: ['hor', 25, 'Le globe'], buste: ['bib', 21, 'Le buste'], chouette: ['bib', 28, 'La chouette'], souris: ['bib', 27, 'La souris'], chat: ['bib', 16, 'Le chat de bronze'] };

  /* chaque famille : valeurs de départ, réglages, dessin(c, L, H, p, preuve), gestes, question et vérité */
  const FAMILLES = {
    longueurs: {
      nom: 'Longueurs', phrase: 'Deux tringles et leurs pointes.',
      depart: { a: 0.56, b: 0.56, pa: 140, pb: 35, garder: true },
      params: [curseur('a', 'Longueur du haut', 0.3, 0.7, 0.005), curseur('b', 'Longueur du bas', 0.3, 0.7, 0.005), bascule('garder', 'Garder les deux égales'), curseur('pa', 'Pointes du haut', 20, 160, 1, '°'), curseur('pb', 'Pointes du bas', 20, 160, 1, '°')],
      question: 'Laquelle est la plus longue ?', votes: ['Celle du haut', 'Égales', 'Celle du bas'],
      verite: (p) => (Math.abs(p.a - p.b) < 0.004 ? 1 : p.a > p.b ? 0 : 2),
      dit: (p) => 'Haut : ' + fr(100 * p.a, 1) + ' % de la planche. Bas : ' + fr(100 * p.b, 1) + ' %.',
      preuves: [['regle', 'La règle'], ['caches', 'Sans les pointes']],
      dessiner(c, L, H, p, preuve) {
        matiere(c, 'au-tx-platre', 0, 0, L, H, Math.min(L, H) * 0.7, '#e6dcc4', 'rgba(248,238,214,.72)');
        for (let x = L * 0.03; x < L; x += L * 0.094) { c.fillStyle = 'rgba(130,70,55,.09)'; c.fillRect(x, 0, L * 0.028, H); }
        matiere(c, 'au-tx-lambris', 0, H * 0.82, L, H * 0.18, L * 0.34, '#5a3a20');
        c.fillStyle = degrade(c, 0, H * 0.81, 0, H * 0.835, [[0, '#d8a864'], [1, '#4a2a12']]); c.fillRect(0, H * 0.81, L, H * 0.025);
        halo(c, L * 0.5, H * 0.04, L * 0.8, '255,196,120', 0.3);
        const e = Math.max(4, L * 0.02);
        [[p.a, p.pa, H * 0.3], [p.b, p.pb, H * 0.6]].forEach(([l, a, y]) => {
          const x0 = L / 2 - l * L / 2, x1 = L / 2 + l * L / 2, r = a * Math.PI / 180, b = L * 0.11;
          c.lineCap = 'round';
          c.save(); c.shadowColor = 'rgba(40,20,0,.45)'; c.shadowBlur = e; c.shadowOffsetY = e * 0.8;
          if (preuve !== 'caches') for (const [x, s] of [[x0, 1], [x1, -1]]) for (const v of [-1, 1]) { const xf = x + s * Math.cos(r) * b, yf = y + v * Math.sin(r) * b; trait(c, x, y, xf, yf, '#4a2c10', e); c.shadowColor = 'transparent'; trait(c, x, y, xf, yf, '#c4933f', e * 0.45); boule(c, xf, yf, e * 0.62); c.shadowColor = 'rgba(40,20,0,.45)'; }
          c.lineCap = 'butt'; trait(c, x0, y, x1, y, '#4a2c10', e * 1.3); c.shadowColor = 'transparent';
          c.fillStyle = '#e0a83a'; c.fillRect(x0, y - e * 0.34, x1 - x0, e * 0.68);
          c.fillStyle = 'rgba(255,244,200,.85)'; c.fillRect(x0, y - e * 0.28, x1 - x0, Math.max(1, e * 0.14));
          boule(c, x0, y, e * 0.85); boule(c, x1, y, e * 0.85); c.restore();
        });
        if (preuve === 'regle') for (const s of [-1, 1]) { const xa = L / 2 + s * p.a * L / 2, xb = L / 2 + s * p.b * L / 2; trait(c, xa, H * 0.16, xa, H * 0.45, '#c0271c', 2); trait(c, xb, H * 0.45, xb, H * 0.75, '#1c5fc0', 2); }
      },
      toucher(p, x, y, L, H) { const haut = y < H * 0.45; return { cle: haut ? 'a' : 'b' }; },
      glisser(p, q, x, y, L) { p[q.cle] = clamp(Math.round(Math.abs(x - L / 2) * 2 / L * 200) / 200, 0.3, 0.7); if (p.garder) p.a = p.b = p[q.cle]; },
      regle(p, cle) { if (p.garder) { if (cle === 'a') p.b = p.a; else if (cle === 'b') p.a = p.b; else if (cle === 'garder') p.b = p.a; } },
      hasard(al) { const g = al() < 0.5, a = 0.42 + Math.round(al() * 30) / 200; return { a, b: g ? a : a + (al() < 0.5 ? -1 : 1) * (0.02 + Math.round(al() * 8) / 200), garder: g, pa: al() < 0.5 ? 140 : 35, pb: al() < 0.5 ? 140 : 35 }; }
    },
    couleurs: {
      nom: 'Couleurs', phrase: 'Deux carreaux, leurs fonds et une ombre.',
      depart: { g: 130, d: 130, fg: 40, fd: 220, teinte: 'gris', ombre: false, xg: 0.27, yg: 0.5, xd: 0.73, yd: 0.5 },
      params: [curseur('g', 'Carreau de gauche', 60, 200, 1), curseur('d', 'Carreau de droite', 60, 200, 1), curseur('fg', 'Fond de gauche', 0, 255, 1), curseur('fd', 'Fond de droite', 0, 255, 1), choix('teinte', 'Teinte des fonds', [['gris', 'Gris'], ['couleur', 'Orange et bleu']]), bascule('ombre', 'Une ombre en travers')],
      question: 'Quel carreau est le plus clair ?', votes: ['Gauche', 'Pareils', 'Droite'],
      verite: (p) => { const v = (x, y, b) => Math.round(b * (p.ombre && x + y * 0.5 > 0.92 ? 0.62 : 1)); const a = v(p.xg, p.yg, p.g), b = v(p.xd, p.yd, p.d); return Math.abs(a - b) < 2 ? 1 : a > b ? 0 : 2; },
      dit: (p) => 'À l’écran : ' + Math.round(p.g * (p.ombre && p.xg + p.yg * 0.5 > 0.92 ? 0.62 : 1)) + ' à gauche, ' + Math.round(p.d * (p.ombre && p.xd + p.yd * 0.5 > 0.92 ? 0.62 : 1)) + ' à droite (sur 255).',
      preuves: [['pipette', 'La pipette'], ['caches', 'Sans les fonds']],
      dessiner(c, L, H, p, preuve) {
        const t = Math.min(L, H) * 0.2, fond = (v, rvb) => (p.teinte === 'gris' ? gris(v) : 'rgb(' + rvb.map((q) => Math.round(q * (0.35 + v / 255 * 0.65))).join(',') + ')');
        c.fillStyle = fond(p.fg, [255, 150, 50]); c.fillRect(0, 0, L / 2, H); c.fillStyle = fond(p.fd, [50, 130, 255]); c.fillRect(L / 2, 0, L - L / 2, H);
        /* deux tentures : un tissage et des plis très doux, sous les carreaux */
        const trame = img('au-tx-platre');
        if (trame) { c.save(); c.globalCompositeOperation = 'soft-light'; c.drawImage(trame, 0, 0, L, H); c.restore(); }
        for (let i = 0; i < 8; i++) { c.fillStyle = degrade(c, i * L / 8, 0, (i + 1) * L / 8, 0, [[0, 'rgba(0,0,0,.14)'], [0.5, 'rgba(255,255,255,.07)'], [1, 'rgba(0,0,0,.14)']]); c.fillRect(i * L / 8, 0, L / 8 + 1, H); }
        c.fillStyle = degrade(c, L / 2 - 4, 0, L / 2 + 4, 0, [[0, '#4a3010'], [0.5, '#e8c474'], [1, '#4a3010']]); c.fillRect(L / 2 - 4, 0, 8, H);
        c.fillStyle = degrade(c, 0, 0, 0, H * 0.05, [[0, '#f0d28c'], [1, '#6a4818']]); c.fillRect(0, 0, L, H * 0.035);
        for (let i = 0; i < 9; i++) boule(c, (i + 0.5) * L / 9, H * 0.035, H * 0.016);
        if (p.ombre) { c.fillStyle = 'rgba(0,0,0,.38)'; c.beginPath(); c.moveTo(L * 0.92, 0); c.lineTo(L, 0); c.lineTo(L, H); c.lineTo(L * (0.92 - 0.5), H); c.closePath(); c.fill(); }
        if (preuve === 'caches') { c.fillStyle = '#807d78'; c.fillRect(0, 0, L, H); }
        const v = (x, y, b) => Math.round(b * (p.ombre && x + y * 0.5 > 0.92 ? 0.62 : 1));
        const vg = v(p.xg, p.yg, p.g), vd = v(p.xd, p.yd, p.d);
        for (const [x, y, q] of [[p.xg, p.yg, vg], [p.xd, p.yd, vd]]) {
          const px = Math.round(x * L - t / 2), py = Math.round(y * H - t / 2), c2 = Math.round(t);
          c.save(); if (preuve !== 'caches') { c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = t * 0.18; c.shadowOffsetY = t * 0.1; } c.fillStyle = gris(q); c.fillRect(px, py, c2, c2); c.restore();
        }
        if (preuve === 'pipette') [[vg, L * 0.36], [vd, L * 0.64]].forEach(([q, x]) => { c.fillStyle = '#fff'; c.fillRect(x - t * 0.55, H * 0.82, t * 1.1, t * 0.9); c.fillStyle = gris(q); c.fillRect(x - t * 0.45, H * 0.82 + t * 0.08, t * 0.9, t * 0.5); ecrit(c, String(q), x, H * 0.82 + t * 0.74, t * 0.24, '#111', 'bold'); });
      },
      toucher(p, x, y, L, H) { const s = Math.hypot(x - p.xg * L, y - p.yg * H) < Math.hypot(x - p.xd * L, y - p.yd * H) ? 'g' : 'd'; return { s }; },
      glisser(p, q, x, y, L, H) { p['x' + q.s] = clamp(x / L, q.s === 'g' ? 0.12 : 0.62, q.s === 'g' ? 0.38 : 0.88); p['y' + q.s] = clamp(y / H, 0.12, 0.76); },
      hasard(al) { const m = al() < 0.5, g = 100 + Math.round(al() * 70); return { g, d: m ? g : g + (al() < 0.5 ? -1 : 1) * (8 + Math.round(al() * 18)), fg: al() < 0.5 ? 35 : 220, fd: al() < 0.5 ? 60 : 200, ombre: al() < 0.3 }; }
    },
    mouvement: {
      nom: 'Mouvement', phrase: 'Des rosaces faites de cellules et d’une règle de luminance.',
      depart: { ordre: 'derive', anneaux: 4, cellules: 16, taille: 3.2, vrai: false },
      params: [choix('ordre', 'Ordre des luminances', [['derive', 'Noir, bleu, blanc, or'], ['inverse', 'À rebours'], ['muette', 'Deux tons']]), curseur('anneaux', 'Anneaux', 2, 6, 1), curseur('cellules', 'Cellules par anneau', 8, 24, 2), curseur('taille', 'Rosaces en largeur', 2, 5, 0.2), bascule('vrai', 'Une rosace tourne pour de vrai (lentement)')],
      question: 'Une des rosaces tourne-t-elle vraiment ?', votes: ['Oui, pour de vrai', 'Je ne sais pas', 'Non, aucune'],
      verite: (p) => (p.vrai ? 0 : 2),
      dit: (p) => (p.vrai ? 'Oui : celle du centre tourne pour de bon.' : 'Non : pas un pixel ne bouge.'),
      preuves: [['reperes', 'Des repères fixes'], ['instants', 'Deux instants']],
      anime: (p) => p.vrai,
      dessiner(c, L, H, p, preuve, t) {
        c.fillStyle = '#8d8494'; c.fillRect(0, 0, L, H);
        const ordre = { derive: [0, 1, 2, 3], inverse: [0, 3, 2, 1], muette: [0, 2, 0, 2] }[p.ordre].map((i) => N.SUITE[i]);
        const R = L / (p.taille * 2), dy = R * 1.8, nj = Math.ceil(H / dy) + 1, y0 = (H - (nj - 1) * dy) / 2;
        let choisie = null, dm = 1e9; const l = [];
        for (let j = 0; j < nj; j++) for (let i = -1; i <= p.taille + 1; i++) { const x = R + i * 2 * R + (j & 1 ? R : 0), y = y0 + j * dy, d = Math.hypot(x - L / 2, y - H / 2); l.push([x, y, (i + j) % 2 ? -1 : 1]); if (d < dm) { dm = d; choisie = l.length - 1; } }
        const rosace = (x, y, s, decal) => {
          let r1 = R * 0.98;
          for (let a = 0; a < p.anneaux; a++) {
            const r0 = r1 * 0.72, pas = TAU / p.cellules;
            for (let q = 0; q < p.cellules; q++) { let u = (q + (a % 2) * 0.5) * pas + decal; [1, 2, 1, 2].forEach((w, j) => { const v = u + s * w / 6 * pas; c.beginPath(); c.arc(x, y, r1, u, v, s < 0); c.arc(x, y, r0, v, u, s > 0); c.closePath(); c.fillStyle = ordre[j]; c.fill(); u = v; }); }
            r1 = r0;
          }
          disque(c, x, y, r1, '#8a7f9c');
        };
        l.forEach(([x, y, s], i) => rosace(x, y, s, p.vrai && i === choisie ? (t || 0) * 0.12 : 0));
        /* un marli de noyer et ses clous de laiton, au bord seulement */
        const m = Math.max(8, L * 0.035);
        for (const [x, y, w, h] of [[0, 0, L, m], [0, H - m, L, m], [0, m, m, H - 2 * m], [L - m, m, m, H - 2 * m]]) matiere(c, 'au-tx-ronce', x, y, w, h, L * 0.4, '#4a2814');
        c.strokeStyle = '#d8a95a'; c.lineWidth = 2; c.strokeRect(m, m, L - 2 * m, H - 2 * m);
        for (const x of [m / 2, L - m / 2]) for (const y of [m / 2, H / 2, H - m / 2]) boule(c, x, y, m * 0.26);
        if (preuve === 'reperes' || preuve === 'instants') for (const [x, y] of l) for (const [col, w] of [['#000', 5], ['#ff4b3a', 2]]) { trait(c, x - R, y, x - R * 0.72, y, col, w); trait(c, x, y - R, x, y - R * 0.72, col, w); }
        if (preuve === 'instants' && p.vrai) { const [x, y] = l[choisie]; for (const d of [0, (t || 0) * 0.12]) trait(c, x, y, x + Math.cos(d) * R, y + Math.sin(d) * R, d ? '#1cff7a' : '#fff', 3); }
      },
      toucher: () => null, glisser() {},
      hasard(al) { return { ordre: al() < 0.7 ? 'derive' : 'muette', vrai: al() < 0.4, anneaux: 3 + Math.floor(al() * 3), taille: 3 }; }
    },
    contours: {
      nom: 'Contours', phrase: 'Des disques entaillés à poser et à tourner.',
      depart: { n: 3, plus: 0, pts: [[0.5, 0.26], [0.78, 0.66], [0.22, 0.66], [0.5, 0.82]], tours: [0, 0, 0, 0] },
      params: [curseur('n', 'Nombre de disques', 3, 4, 1), curseur('plus', 'Forme réellement plus claire', 0, 24, 1)],
      question: 'La forme du milieu est-elle plus claire que le papier ?', votes: ['Oui, peinte en plus clair', 'Je ne sais pas', 'Non, même couleur'],
      verite: (p) => (p.plus > 0 ? 0 : 2),
      dit: (p) => 'Papier : 214. Forme : ' + (214 + p.plus) + (p.plus ? '.' : ', exactement le même.'),
      preuves: [['pipette', 'La pipette'], ['caches', 'Sans les disques']],
      dessiner(c, L, H, p, preuve) {
        c.fillStyle = gris(214); c.fillRect(0, 0, L, H);
        /* la feuille : un filet d'encre et des rinceaux aux quatre coins, loin de la forme */
        const m = L * 0.035;
        c.strokeStyle = '#5a4630'; c.lineWidth = 1.5; c.strokeRect(m, m, L - 2 * m, H - 2 * m); c.lineWidth = 0.8; c.strokeRect(m * 1.5, m * 1.5, L - 3 * m, H - 3 * m);
        for (const [x, y, sx, sy] of [[m, m, 1, 1], [L - m, m, -1, 1], [m, H - m, 1, -1], [L - m, H - m, -1, -1]]) { c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + sx * m * 3.4, y + sy * m * 0.9); c.bezierCurveTo(x + sx * m * 1.2, y + sy * m * 0.6, x + sx * m * 0.6, y + sy * m * 1.2, x + sx * m * 0.9, y + sy * m * 3.4); c.stroke(); for (let i = 1; i < 4; i++) { disque(c, x + sx * (m * 0.95 + i * m * 0.62), y + sy * m * (1.25 + 0.16 * i), m * 0.16, '#6a5238'); disque(c, x + sx * m * (1.25 + 0.16 * i), y + sy * (m * 0.95 + i * m * 0.62), m * 0.16, '#6a5238'); } }
        const r = Math.min(L, H) * 0.14, pts = p.pts.slice(0, p.n).map(([x, y]) => [x * L, y * H]), cx = pts.reduce((s, q) => s + q[0], 0) / p.n, cy = pts.reduce((s, q) => s + q[1], 0) / p.n;
        const ordre = pts.map((q, i) => i).sort((a, b) => Math.atan2(pts[a][1] - cy, pts[a][0] - cx) - Math.atan2(pts[b][1] - cy, pts[b][0] - cx));
        c.beginPath(); ordre.forEach((i, j) => (j ? c.lineTo(...pts[i]) : c.moveTo(...pts[i]))); c.closePath(); c.fillStyle = gris(214 + p.plus); c.fill();
        if (preuve !== 'caches') ordre.forEach((i, j) => {
          const [x, y] = pts[i], v = [ordre[(j + 1) % p.n], ordre[(j + p.n - 1) % p.n]].map((q) => Math.atan2(pts[q][1] - y, pts[q][0] - x));
          let d = ((v[1] - v[0]) % TAU + TAU) % TAU;
          const a0 = v[0] + p.tours[i], a1 = a0 + d;
          const cire = c.createRadialGradient(x - r * 0.4, y - r * 0.45, 0, x, y, r); cire.addColorStop(0, '#b0342c'); cire.addColorStop(0.7, '#7a1a18'); cire.addColorStop(1, '#4a0c0c');
          c.save(); c.shadowColor = 'rgba(60,20,0,.35)'; c.shadowBlur = r * 0.16; c.shadowOffsetY = r * 0.07;
          c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a1, a0 + TAU); c.closePath(); c.fillStyle = cire; c.fill(); c.restore();
          c.strokeStyle = 'rgba(255,190,150,.28)'; c.lineWidth = Math.max(1, r * 0.05); c.beginPath(); c.arc(x, y, r * 0.76, a1, a0 + TAU); c.stroke();
        });
        if (preuve === 'pipette') [[214, L * 0.3, 'papier'], [214 + p.plus, L * 0.7, 'forme']].forEach(([q, x, n]) => { const t = r * 1.1; c.fillStyle = '#333'; c.fillRect(x - t / 2 - 3, H * 0.9 - t / 2 - 3, t + 6, t * 0.8 + 6); c.fillStyle = gris(q); c.fillRect(x - t / 2, H * 0.9 - t / 2, t, t * 0.8); ecrit(c, n + ' ' + q, x, H * 0.9 - t * 0.1, t * 0.22, '#111', 'bold'); });
      },
      toucher(p, x, y, L, H) { const r = Math.min(L, H) * 0.14; for (let i = 0; i < p.n; i++) { const dx = x - p.pts[i][0] * L, dy = y - p.pts[i][1] * H, d = Math.hypot(dx, dy); if (d < r * 1.5) return { i, tourne: d > r * 0.55, a: Math.atan2(dy, dx) - p.tours[i] }; } return null; },
      glisser(p, q, x, y, L, H) { if (q.tourne) p.tours[q.i] = Math.atan2(y - p.pts[q.i][1] * H, x - p.pts[q.i][0] * L) - q.a; else p.pts[q.i] = [clamp(x / L, 0.08, 0.92), clamp(y / H, 0.08, 0.92)]; },
      hasard(al) { return { plus: al() < 0.5 ? 0 : 5 + Math.round(al() * 9), n: al() < 0.6 ? 3 : 4, tours: [0, 0, 0, 0] }; }
    },
    photo: {
      nom: 'Perspective forcée', phrase: 'Une photographie : avance et recule les objets.',
      depart: { g: 'tasse', d: 'buste', tg: 10, td: 40, zg: 1.2, zd: 4.6, xg: 0.3, xd: 0.7 },
      params: [choix('g', 'Objet de gauche', Object.entries(OBJETS).map(([id, o]) => [id, o[2]])), choix('d', 'Objet de droite', Object.entries(OBJETS).map(([id, o]) => [id, o[2]])), curseur('tg', 'Vraie hauteur à gauche', 5, 45, 1, 'cm'), curseur('td', 'Vraie hauteur à droite', 5, 45, 1, 'cm'), curseur('zg', 'Profondeur à gauche', 1, 6, 0.1, 'm'), curseur('zd', 'Profondeur à droite', 1, 6, 0.1, 'm')],
      question: 'Lequel est vraiment le plus grand ?', votes: ['Gauche', 'Pareils', 'Droite'],
      verite: (p) => (Math.abs(p.tg - p.td) < 2 ? 1 : p.tg > p.td ? 0 : 2),
      dit: (p) => 'Gauche : ' + p.tg + ' cm à ' + fr(p.zg, 1) + ' m. Droite : ' + p.td + ' cm à ' + fr(p.zd, 1) + ' m.',
      preuves: [['vue', 'La vue de côté'], ['etalons', 'Des étalons de 20 cm']],
      dessiner(c, L, H, p, preuve) {
        const hz = H * 0.4, oeil = 0.3, F = H * 0.53 / oeil;
        /* sténopé : le pied d'un objet et sa hauteur à l'image se calculent avec sa distance */
        const pied = (z) => hz + F * oeil / z, haut = (cm, z) => F * (cm / 100) / z;
        const OB = (o) => OBJETS[o];
        if (preuve === 'vue') {
          /* le même agencement vu de côté, à l'échelle */
          matiere(c, 'au-tx-platre', 0, 0, L, H, L * 0.7, '#efe7d3', 'rgba(246,238,218,.82)');
          const loin = Math.max(p.zg, p.zd) + 0.5, X = (z) => L * 0.08 + z / loin * L * 0.86, sol = H * 0.7, E = Math.min(L * 0.86 / loin / 100, H * 0.55 / Math.max(p.tg, p.td, 40));
          /* la pièce, pour situer : papier peint pâli, lambris, parquet */
          matiere(c, 'au-tx-papier', 0, 0, L, sol, L * 0.6, '#cbbd9c', 'rgba(246,238,218,.8)');
          matiere(c, 'au-tx-lambris', 0, sol - H * 0.06, L, H * 0.3, L * 0.34, '#8a6a44', 'rgba(246,238,218,.55)');
          matiere(c, 'au-tx-parquet', 0, sol + H * 0.23, L, H * 0.1, L * 0.4, '#6a4424', 'rgba(246,238,218,.25)');
          ecrit(c, 'Vue de côté, à l’échelle', L / 2, H * 0.08, 16, '#3a2414', 'italic');
          matiere(c, 'au-tx-chene', L * 0.05, sol, L * 0.9, H * 0.035, L * 0.3, '#5a3a20');
          c.fillStyle = '#4a2c14'; for (const x of [L * 0.1, L * 0.87]) c.fillRect(x, sol + H * 0.035, L * 0.025, H * 0.2);
          const yo = sol - oeil * 100 * E;
          c.fillStyle = '#2a1c14'; c.fillRect(X(0) - 16, yo - 11, 24, 22); disque(c, X(0) + 9, yo, 7, '#c99c4a'); disque(c, X(0) + 9, yo, 3.5, '#1b2140'); trait(c, X(0) - 6, yo + 11, X(0) - 6, sol, '#2a1c14', 3);
          ecrit(c, 'l’appareil', L * 0.15, yo - 24, 13, '#1b2140');
          for (const [o, cm, z, col] of [[p.g, p.tg, p.zg, '#b3261a'], [p.d, p.td, p.zd, '#1c5fc0']]) {
            const h = cm * E; AU.poser(c, OB(o)[0], OB(o)[1], X(z), sol, h, {}); trait(c, X(0) + 9, yo, X(z), sol - h, col, 1.2); ecrit(c, cm + ' cm', X(z), sol - h - 13, 14, col, 'bold'); ecrit(c, fr(z, 1) + ' m', X(z), sol + H * 0.035 + 14, 13, col, 'bold');
          }
          return;
        }
        /* le mur du fond : papier peint, lambris, une fenêtre sur la nuit */
        const bas = hz + H * 0.09;
        matiere(c, 'au-tx-papier', 0, 0, L, bas, L * 0.55, '#3c4a38', 'rgba(20,10,4,.3)');
        const fx = L * 0.2, fl = L * 0.6, fy = H * 0.045, fh = H * 0.34;
        c.save(); c.beginPath(); c.rect(fx, fy, fl, fh); c.clip();
        c.fillStyle = degrade(c, 0, fy, 0, fy + fh, [[0, '#0f1740'], [0.55, '#4a5a98'], [0.75, '#d59a74']]); c.fillRect(fx, fy, fl, fh);
        for (let i = 0; i < 30; i++) disque(c, fx + (i * 89 % 103) / 103 * fl, fy + (i * 37 % 71) / 71 * fh * 0.45, 0.9, 'rgba(255,246,220,.85)');
        halo(c, fx + fl * 0.74, fy + fh * 0.2, fl * 0.16, '255,244,214', 0.45); disque(c, fx + fl * 0.74, fy + fh * 0.2, fl * 0.045, '#f7efd8');
        const colline = (y0, a, g, col) => { c.beginPath(); c.moveTo(fx, fy + fh); for (let i = 0; i <= 20; i++) c.lineTo(fx + fl * i / 20, fy + fh * (y0 - a * Math.abs(Math.sin(i / 20 * g + 1)))); c.lineTo(fx + fl, fy + fh); c.fillStyle = col; c.fill(); };
        colline(0.74, 0.16, 5, '#59628e'); colline(0.83, 0.1, 8, '#2e3662');
        c.fillStyle = degrade(c, 0, fy + fh * 0.82, 0, fy + fh, [[0, '#7682ac'], [1, '#141a38']]); c.fillRect(fx, fy + fh * 0.82, fl, fh * 0.18);
        for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,236,190,.4)'; c.fillRect(fx + fl * (0.68 + (i % 3) * 0.03), fy + fh * (0.84 + i * 0.017), fl * (0.1 - (i % 3) * 0.02), 1); }
        const mx = fx + fl * 0.2, my = fy + fh * 0.78;
        c.fillStyle = '#171a30'; c.fillRect(mx, my, fl * 0.09, fh * 0.07); c.beginPath(); c.moveTo(mx - fl * 0.012, my); c.lineTo(mx + fl * 0.045, my - fh * 0.05); c.lineTo(mx + fl * 0.102, my); c.fill();
        c.fillStyle = '#ffc766'; c.fillRect(mx + fl * 0.02, my + fh * 0.018, fl * 0.016, fh * 0.028); c.fillRect(mx + fl * 0.056, my + fh * 0.018, fl * 0.016, fh * 0.028); halo(c, mx + fl * 0.045, my + fh * 0.03, fl * 0.09, '255,190,90', 0.35);
        for (let i = 0; i < 7; i++) { const x = fx + fl * (0.32 + i * 0.022 + (i % 2) * 0.01), h = fh * (0.08 + (i % 3) * 0.025); c.fillStyle = '#141830'; c.beginPath(); c.moveTo(x - fl * 0.014, fy + fh * 0.84); c.lineTo(x, fy + fh * 0.84 - h); c.lineTo(x + fl * 0.014, fy + fh * 0.84); c.fill(); }
        c.restore();
        /* huisserie et rideaux */
        const bois = Math.max(5, L * 0.018);
        c.strokeStyle = '#2c1a0c'; c.lineWidth = bois * 1.8; c.strokeRect(fx, fy, fl, fh); c.strokeStyle = '#8a5c30'; c.lineWidth = bois; c.strokeRect(fx, fy, fl, fh);
        trait(c, fx + fl / 2, fy, fx + fl / 2, fy + fh, '#6a4422', bois * 0.7); trait(c, fx, fy + fh * 0.36, fx + fl, fy + fh * 0.36, '#6a4422', bois * 0.7);
        for (const s of [-1, 1]) {
          const bord = s < 0 ? fx - L * 0.02 : fx + fl + L * 0.02;
          c.beginPath(); c.moveTo(bord + s * L * 0.15, 0); c.lineTo(bord - s * L * 0.075, 0); c.bezierCurveTo(bord - s * L * 0.06, H * 0.2, bord + s * L * 0.02, H * 0.24, bord + s * L * 0.035, H * 0.29); c.bezierCurveTo(bord + s * L * 0.01, H * 0.36, bord - s * L * 0.02, H * 0.42, bord - s * L * 0.02, bas); c.lineTo(bord + s * L * 0.15, bas); c.closePath();
          c.fillStyle = degrade(c, bord - s * L * 0.06, 0, bord + s * L * 0.15, 0, [[0, '#8c282b'], [0.3, '#4a1014'], [0.55, '#7a2024'], [0.8, '#3a0a0e'], [1, '#5a161a']]); c.fill();
          trait(c, bord - s * L * 0.0, H * 0.29, bord + s * L * 0.15, H * 0.27, '#d8a95a', Math.max(2, L * 0.012));
        }
        matiere(c, 'au-tx-lambris', 0, hz + H * 0.01, L, bas - hz - H * 0.01, L * 0.28, '#3a2113', 'rgba(14,6,0,.35)');
        c.fillStyle = '#c79a5c'; c.fillRect(0, hz + H * 0.01, L, Math.max(2, H * 0.006));
        /* le plancher, puis la longue table en perspective, rang de pixels par rang de pixels */
        c.fillStyle = degrade(c, 0, bas, 0, H, [[0, '#0d0704'], [1, '#22140b']]); c.fillRect(0, bas, L, H - bas);
        const chene = img('au-tx-chene'), demi = (y) => 0.72 * (y - hz) / oeil, loin = pied(6.6), pres = H;
        for (let y = Math.floor(loin); y < pres; y += 1) {
          const z = F * oeil / (y + 0.5 - hz), d = demi(y);
          if (chene) c.drawImage(chene, 0, Math.floor(((z * 0.42) % 1) * (chene.height - 3)), chene.width, 2, L / 2 - d, y, 2 * d, 1.6);
          else { c.fillStyle = '#6a4424'; c.fillRect(L / 2 - d, y, 2 * d, 1.6); }
        }
        const table = () => { c.beginPath(); c.moveTo(L / 2 - demi(loin), loin); c.lineTo(L / 2 + demi(loin), loin); c.lineTo(L / 2 + demi(pres), pres); c.lineTo(L / 2 - demi(pres), pres); c.closePath(); };
        c.save(); table(); c.clip();
        c.fillStyle = degrade(c, 0, loin, 0, H, [[0, 'rgba(16,8,30,.5)'], [0.35, 'rgba(40,16,0,.16)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, loin, L, H - loin);
        for (let i = -3; i <= 3; i++) trait(c, L / 2 + i / 3.4 * demi(loin), loin, L / 2 + i / 3.4 * demi(pres), pres, 'rgba(20,8,0,.4)', 1.2);
        halo(c, L * 0.5, pied(2.2), L * 0.6, '255,184,100', 0.24);
        c.restore();
        table(); c.strokeStyle = '#d9a760'; c.lineWidth = 1.5; c.stroke();
        AU.poser(c, 'dej', 21, L * 0.07, hz + H * 0.075, H * 0.14, { cote: -1 }); halo(c, L * 0.07, hz - H * 0.04, L * 0.2, '255,190,100', 0.5);
        const liste = [['g', p.g, p.tg, p.zg, p.xg], ['d', p.d, p.td, p.zd, p.xd]].sort((a, b) => b[3] - a[3]);
        for (const [, o, cm, z, x] of liste) {
          const y = Math.min(H - 4, pied(z));
          AU.poser(c, OB(o)[0], OB(o)[1], x * L, y, haut(cm, z), { cote: -1 });
          if (preuve === 'etalons') { const h = haut(20, z), ex = x * L + (x < 0.5 ? -1 : 1) * L * 0.16; c.fillStyle = '#fff3d0'; c.fillRect(ex - 3, y - h, 6, h); for (let i = 0; i <= 4; i++) c.fillRect(ex - 8, y - h * i / 4 - 1, 16, 2); ecrit(c, '20 cm', ex, y + 12, 12, '#fff3d0', 'bold'); }
        }
        const v = c.createRadialGradient(L / 2, H * 0.55, L * 0.35, L / 2, H * 0.55, Math.hypot(L, H) * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,2,0,.45)'); c.fillStyle = v; c.fillRect(0, 0, L, H);
      },
      toucher(p, x, y, L) { const s = Math.abs(x - p.xg * L) < Math.abs(x - p.xd * L) ? 'g' : 'd'; return { s, x, y, x0: p['x' + s], z0: p['z' + s] }; },
      glisser(p, q, x, y, L, H) { p['x' + q.s] = clamp(q.x0 + (x - q.x) / L, 0.1, 0.9); p['z' + q.s] = clamp(Math.round(q.z0 * Math.exp((q.y - y) / H * 3) * 10) / 10, 1, 6); },
      hasard(al) {
        const k = Object.keys(OBJETS), g = k[Math.floor(al() * k.length)], d = k[(k.indexOf(g) + 1 + Math.floor(al() * (k.length - 1))) % k.length];
        const tg = 8 + Math.floor(al() * 30), td = al() < 0.3 ? tg : 8 + Math.floor(al() * 30), zg = 1.2 + Math.round(al() * 8) / 10, vise = tg * (0.8 + al() * 0.5);
        return { g, d, tg, td, zg, zd: clamp(Math.round(zg * td / vise * 25) / 10, 1, 6), xg: 0.3, xd: 0.7 };
      }
    }
  };
  /* tours préparés */
  const TOURS = [
    { id: 't-geant', nom: 'La tasse géante', famille: 'photo', p: { g: 'tasse', d: 'buste', tg: 9, td: 45, zg: 1, zd: 5.4, xg: 0.3, xd: 0.72 } },
    { id: 't-jumeaux', nom: 'Les faux jumeaux', famille: 'couleurs', p: { g: 128, d: 128, fg: 15, fd: 240, teinte: 'gris', ombre: false, xg: 0.3, yg: 0.45, xd: 0.7, yd: 0.45 } },
    { id: 't-piege', nom: 'Le piège à l’envers', famille: 'longueurs', p: { a: 0.54, b: 0.5, pa: 35, pb: 140, garder: false } }
  ];
  AU.atelier = { FAMILLES, TOURS, OBJETS };
  const CLE = 'auberge:carnet';
  const lireCarnet = () => { try { const l = JSON.parse(localStorage.getItem(CLE) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const ecrireCarnet = (l) => { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) { /* stockage refusé : le carnet vit jusqu'à la fermeture */ } };
  AU.carnetDeTours = { liste: lireCarnet, ecrire: ecrireCarnet };
  /* un tour importé n'est accepté que champ par champ, avec des valeurs du bon genre */
  function valider(tour) {
    const F = tour && Object.prototype.hasOwnProperty.call(FAMILLES, tour.famille) && FAMILLES[tour.famille];
    if (!F || !tour.p) return null;
    const p = copie(F.depart);
    for (const k of Object.keys(p)) { const v = tour.p[k]; if (typeof v !== typeof p[k]) continue; if (typeof v === 'number' && !Number.isFinite(v)) continue; if (Array.isArray(p[k])) { if (Array.isArray(v) && v.length === p[k].length) p[k] = copie(v); } else p[k] = v; }
    for (const r of F.params) { if (r.type === 'curseur') p[r.cle] = clamp(p[r.cle], r.min, r.max); if (r.type === 'choix' && !r.options.some((o) => o.id === p[r.cle])) p[r.cle] = F.depart[r.cle]; }
    return { nom: String(tour.nom || 'Sans nom').slice(0, 40), famille: tour.famille, p };
  }
  AU.atelier.valider = valider;

  AU.bancs.atelier = {
    id: 'atelier', nom: 'L’atelier des mirages', phrase: 'Fabrique un tour, puis fais-le deviner.',
    creer(hote, ctx) {
      const T = N.toile(hote, { budget: 2.4e6 }), cv = T.canvas, c = cv.getContext('2d');
      const planche = document.createElement('canvas'), cp = planche.getContext('2d');
      let W = 2, H = 2, k = 1, actif = true, sale = true, R = null, t = 0;
      let famille = 'longueurs', p = copie(FAMILLES.longueurs.depart), mode = 'creer', vote = null, preuve = null, geste = null, graine = 1 + (Date.now() % 9000), carnet = lireCarnet();
      const F = () => FAMILLES[famille];
      const salir = () => { sale = true; };
      AU.charger && AU.charger(Object.keys(AU.images).filter((n) => /^(obj-|au-tx-)/.test(n)), salir);
      const change = () => { salir(); ctx.emettre('reglages'); };
      function cadrer() {
        const m = ctx.marges(), y0 = m.haut * k, h = H - (m.haut + m.bas) * k, court = H / k < 500, tete = (court ? 26 : 58) * k;
        const rive = H > W ? 66 * k : 0;                              // en portrait, une rive d'établi sous la planche
        let l = Math.min(W - 34 * k, 900 * k), ht = h - tete - 14 * k - rive;
        if (l / ht > 1.4) l = ht * 1.4; else if (ht / l > 1.4) ht = l * 1.4;
        R = { x: Math.round((W - l) / 2), y: Math.round(y0 + tete + (h - tete - rive - ht) / 2), l: Math.round(l), h: Math.round(ht), tete: y0, rive, court };
        planche.width = R.l; planche.height = R.h; salir();
      }
      function titres() {
        if (mode === 'creer') return ['Fabrique : ' + F().nom.toLowerCase(), 'Glisse sur la planche, ou ouvre les réglages.'];
        if (mode === 'passer') return [!window.VoyagesAndroid && matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Laisse la place' : 'Passe la tablette', 'La personne qui juge touche la planche quand elle est prête.'];
        if (mode === 'juger') return [F().question, 'Regarde bien, puis réponds. Aucune hâte.'];
        const juste = vote === F().verite(p);
        return [preuve ? F().dit(p) : 'Choisis ta preuve', preuve ? (juste ? 'Ton œil disait vrai.' : 'Ton œil disait autre chose : c’est tout l’intérêt.') : 'Ta réponse : « ' + F().votes[vote] + ' ».'];
      }
      /* les outils du fabricant, posés tout autour de la planche, jamais dessus */
      function outils() {
        halo(c, W * 0.5, R.y - 30 * k, Math.max(W, H) * 0.55, '255,190,110', 0.2);
        const pose = (pl, i, x, y, h) => AU.poser(c, pl, i, x, y, h, { cote: x < W / 2 ? -1 : 1 });
        if (R.rive) {
          const y = R.y + R.h + 67 * k;
          [['hor', 15, 0.09, 54], ['hor', 9, 0.27, 24], ['hor', 23, 0.45, 50], ['hor', 6, 0.63, 38], ['hor', 5, 0.79, 50], ['bib', 0, 0.91, 36]].forEach(([pl, i, x, h]) => pose(pl, i, x * W, y, h * k));
        } else {
          const g = R.x / 2, d = W - R.x / 2, u = Math.min(R.x * 0.62, R.h * 0.24);
          if (u > 40 * k) { pose('hor', 15, g, R.y + R.h * 0.34, u); pose('hor', 23, g, R.y + R.h * 0.68, u * 0.85); pose('hor', 22, g, R.y + R.h, u * 0.55); pose('hor', 5, d, R.y + R.h * 0.34, u * 0.9); pose('hor', 6, d, R.y + R.h * 0.68, u * 0.7); pose('hor', 9, d, R.y + R.h, u * 0.4); }
        }
      }
      function composer() {
        const bois = AU.pretes && AU.pretes['au-tx-chene'];
        c.fillStyle = bois ? c.createPattern(bois, 'repeat') : '#4a2f1a'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(14,6,2,.55)'; c.fillRect(0, 0, W, H);
        outils();
        const [a, b] = titres(), ajuste = (s, y, taille, col, style) => { c.font = (style || '') + ' ' + taille + 'px ' + SERIF; while (c.measureText(s).width > W - 16 * k && taille > 9 * k) { taille *= 0.95; c.font = (style || '') + ' ' + taille + 'px ' + SERIF; } ecrit(c, s, W / 2, y, taille, col, style); };
        if (R.court) ajuste(a, R.y - 15 * k, 15 * k, '#f4dfae', 'bold');
        else { ajuste(a, R.y - 36 * k, 18 * k, '#f4dfae', 'bold'); ajuste(b, R.y - 15 * k, 13.5 * k, '#e6d4b0', 'italic'); }
        c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 20 * k; c.shadowOffsetY = 8 * k; c.fillStyle = '#c99c4a'; c.fillRect(R.x - 7 * k, R.y - 7 * k, R.l + 14 * k, R.h + 14 * k); c.restore();
        c.strokeStyle = '#5a3d14'; c.lineWidth = 2 * k; c.strokeRect(R.x - 3 * k, R.y - 3 * k, R.l + 6 * k, R.h + 6 * k);
        cp.save(); cp.clearRect(0, 0, R.l, R.h);
        if (mode === 'passer') { for (let i = 0; i < 9; i++) { const g = cp.createLinearGradient(i * R.l / 9, 0, (i + 1) * R.l / 9, 0); g.addColorStop(0, '#2a0a0e'); g.addColorStop(0.5, '#8c282b'); g.addColorStop(1, '#2a0a0e'); cp.fillStyle = g; cp.fillRect(i * R.l / 9, 0, R.l / 9 + 1, R.h); } ecrit(cp, 'Le tour est caché', R.l / 2, R.h / 2, 22 * k, '#f4e3bd'); }
        else F().dessiner(cp, R.l, R.h, p, mode === 'preuve' ? preuve : null, t);
        cp.restore(); c.drawImage(planche, R.x, R.y);
      }

      function defier() { mode = 'passer'; vote = preuve = null; change(); }
      function hasard() {
        graine = (graine * 31 + 17) % 100003;
        const al = N.alea(graine), l = Object.keys(FAMILLES);
        famille = l[Math.floor(al() * l.length)]; p = Object.assign(copie(F().depart), F().hasard(al));
        mode = 'juger'; vote = preuve = null; t = 0; change();
      }
      function poser(tour) { const v = valider(tour); if (!v) return false; famille = v.famille; p = v.p; mode = 'creer'; vote = preuve = null; t = 0; change(); return true; }
      function ouvrirCarnet() {
        const d = N.el('div', 'au-carnet');
        const rendre = () => {
          d.innerHTML = '';
          const nom = N.el('input', '', null, { type: 'text', maxlength: '40', placeholder: 'Le nom de ton tour', 'aria-label': 'Nom du tour' });
          const garder = N.el('button', 'au-puce au-fort', 'Garder ce tour', { type: 'button' });
          garder.onclick = () => { carnet.push({ nom: nom.value.trim() || F().nom + ' ' + (carnet.length + 1), famille, p: copie(p) }); ecrireCarnet(carnet); rendre(); };
          d.append(nom, garder);
          for (const [liste, mien] of [[carnet, true], [TOURS, false]]) {
            if (liste.length) d.appendChild(N.el('h3', '', mien ? 'Mes tours' : 'Tours de la maison'));
            liste.forEach((tour, i) => {
              const l = N.el('div', 'au-tour'), o = N.el('button', 'au-puce', N.esc(tour.nom), { type: 'button' });
              o.onclick = () => { poser(tour); ctx.fermerFeuille(); }; l.appendChild(o);
              if (mien) { const x = N.el('button', 'au-puce', '×', { type: 'button', 'aria-label': 'Effacer ' + tour.nom }); x.onclick = () => { carnet.splice(i, 1); ecrireCarnet(carnet); rendre(); }; l.appendChild(x); }
              d.appendChild(l);
            });
          }
          d.appendChild(N.el('h3', '', 'Partager'));
          const zone = N.el('textarea', '', null, { rows: '4', 'aria-label': 'Texte du carnet', placeholder: 'Colle ici le carnet de quelqu’un, puis « Ajouter ».' });
          const exporter = N.el('button', 'au-puce', 'Écrire mon carnet', { type: 'button' }), importer = N.el('button', 'au-puce', 'Ajouter', { type: 'button' });
          exporter.onclick = () => { zone.value = JSON.stringify({ auberge: 1, tours: carnet.length ? carnet : [{ nom: F().nom, famille, p }] }); zone.select(); };
          importer.onclick = () => {
            let l = [];
            try { const j = JSON.parse(zone.value); l = (j && Array.isArray(j.tours) ? j.tours : []).map(valider).filter(Boolean); } catch (e) { /* texte illisible */ }
            if (!l.length) { ctx.toast('Ce texte n’est pas un carnet de l’auberge.'); return; }
            carnet = carnet.concat(l); ecrireCarnet(carnet); ctx.toast(l.length + (l.length > 1 ? ' tours ajoutés.' : ' tour ajouté.')); rendre();
          };
          d.append(zone, exporter, importer);
        };
        rendre(); ctx.feuille('Le carnet de tours', d);
      }

      const local = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width - R.x, (e.clientY - r.top) * H / r.height - R.y]; };
      cv.addEventListener('pointerdown', (e) => {
        const q = local(e); if (q[0] < 0 || q[1] < 0 || q[0] >= R.l || q[1] >= R.h || geste) return;
        if (mode === 'passer') { mode = 'juger'; change(); return; }
        if (mode !== 'creer') return;
        const prise = F().toucher(p, q[0], q[1], R.l, R.h);
        if (!prise) return;
        try { cv.setPointerCapture(e.pointerId); } catch (x) { /* déjà relâché */ }
        geste = { id: e.pointerId, prise }; ctx.son.jouer('touche');
      });
      cv.addEventListener('pointermove', (e) => { if (!geste || geste.id !== e.pointerId) return; const q = local(e); F().glisser(p, geste.prise, q[0], q[1], R.l, R.h); salir(); });
      const fin = (e) => { if (geste && geste.id === e.pointerId) { geste = null; ctx.emettre('action'); } };
      cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);

      const inst = {
        taille(l, h, dpr) { const q = T.tailler(l, h, dpr, ctx.qualite.niveau === 'eco' ? 0.75 : 1); W = q.w; H = q.h; k = q.k; cadrer(); },
        image(temps, dt) {
          if (!actif || !R) return;
          if (F().anime && F().anime(p) && !ctx.reduit && mode !== 'passer') { t += Math.min(0.5, dt); salir(); }
          if (sale) { composer(); sale = false; }
        },
        regler(cle, v) { p[cle] = v; if (F().regle) F().regle(p, cle); salir(); },
        reglages: () => (mode === 'creer' ? F().params.map((r) => Object.assign({}, r, { valeur: p[r.cle] })) : []),
        prereglages: () => (mode === 'creer' ? Object.entries(FAMILLES).map(([id, f]) => ({ id, nom: f.nom, phrase: f.phrase })).concat(TOURS.map((q) => ({ id: q.id, nom: q.nom, phrase: 'un tour de la maison' }))) : []),
        appliquer(id) { if (FAMILLES[id]) poser({ famille: id, p: FAMILLES[id].depart }); else { const q = TOURS.find((x) => x.id === id); if (q) poser(q); } },
        actions() {
          if (mode === 'creer') return [{ id: 'defier', nom: 'Défier quelqu’un', vif: true }, { id: 'hasard', nom: 'Me mettre au défi' }, { id: 'carnet', nom: 'Carnet' }];
          if (mode === 'juger') return F().votes.map((v, i) => ({ id: 'v' + i, nom: v }));
          if (mode === 'preuve') return F().preuves.map(([id, nom]) => ({ id: 'p-' + id, nom, actif: preuve === id })).concat([{ id: 'retour', nom: 'Autre tour', vif: true }]);
          return [{ id: 'retour', nom: 'Annuler' }];
        },
        agir(a) {
          if (a === 'defier') defier(); else if (a === 'hasard') hasard(); else if (a === 'carnet') ouvrirCarnet();
          else if (a === 'retour') { mode = 'creer'; vote = preuve = null; change(); }
          else if (a[0] === 'v' && mode === 'juger') { vote = +a.slice(1); mode = 'preuve'; preuve = null; ctx.son.jouer('bois'); change(); }
          else if (a.startsWith('p-') && mode === 'preuve') { preuve = a.slice(2); ctx.son.jouer('revele'); ctx.emettre('decouvert'); change(); }
        },
        recommencer() { p = copie(F().depart); mode = 'creer'; vote = preuve = null; t = 0; change(); },
        legende: () => null,
        /* la feuille « Garder » des menus communs */
        garder() { carnet.push({ nom: F().nom + ' ' + (carnet.length + 1), famille, p: copie(p) }); ecrireCarnet(carnet); },
        relireCarnet() { carnet = lireCarnet(); },
        actif(oui) { actif = oui; if (oui) salir(); else geste = null; },
        etat: () => ({ v: 1, banc: 'atelier', famille, p: copie(p), mode, vote, preuve }),
        restaurer(e) { if (!e || !poser(e)) return; if (e.mode && e.mode !== 'creer') { mode = e.mode; vote = e.vote; preuve = e.preuve; change(); } },
        photo() { const q = document.createElement('canvas'); q.width = R.l; q.height = R.h; q.getContext('2d').drawImage(planche, 0, 0); return Promise.resolve(q); },
        detruire() { cv.remove(); },
        vu: () => ({ famille, p, mode, vote, preuve, R, planche })
      };
      return inst;
    }
  };
})(window.AU);

/* insomnie · la table et les règles, sans image : tourne aussi sans écran (essais.mjs).
   Plan du jeu : x vers la droite, s vers le haut de la table (le lit est en bas, s < 0). Mètres, secondes. */
(function (r) {
  'use strict';
  const IN = r.IN = r.IN || {};
  const CX = -0.024, R = 0.016, H = 1 / 960, G = 1.25, VMAX = 3.4, RAD = Math.PI / 180;
  const T = IN.TABLE = { CX, R, larg: 0.62, long: 1.2, couloir: 0.262, depart: -0.52, perte: -0.552 };
  const mir = (dx) => [CX - dx, CX + dx];
  /* ——— murs (capsules) ——— */
  const murs = T.murs = [];
  const mur = (ax, ay, bx, by, o) => { const m = Object.assign({ ax, ay, bx, by, r: 0.004, e: 0.42 }, o || {}); murs.push(m); return m; };
  const ligne = (pts, o) => { for (let i = 1; i < pts.length; i++) mur(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], o); };
  ligne([[-0.31, -0.6], [-0.31, 0.36]]); ligne([[0.31, -0.6], [0.31, 0.36]]);
  const arc = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI; arc.push([0.31 * Math.cos(a), 0.36 + 0.235 * Math.sin(a)]); }
  ligne(arc);
  ligne([[T.couloir, -0.6], [T.couloir, 0.345]]);
  mur(T.couloir, -0.545, 0.31, -0.545, { e: 0.15, id: 'butee' });
  T.porte = mur(T.couloir, 0.345, 0.31, 0.395, { e: 0.2, sens: [-0.7214, 0.6925], id: 'porte' });
  /* les deux couloirs de retour et les frondes */
  for (const k of [-1, 1]) {
    const X = (dx) => CX + k * dx;
    ligne([[X(0.214), -0.285], [X(0.214), -0.392], [X(0.109), -0.4475]], { e: 0.25 });
    const a = [X(0.162), -0.292], b = [X(0.162), -0.368], c = [X(0.104), -0.399];
    ligne([a, b, c], { e: 0.3 });
    mur(c[0], c[1], a[0], a[1], { e: 0.35, fronde: k < 0 ? 'g' : 'd', id: 'fronde' });
  }
  /* ——— les pièces de la maison ——— */
  const ronds = T.ronds = [];
  const rond = (id, x, y, ray, o) => { const q = Object.assign({ id, x, y, r: ray, e: 0.4 }, o || {}); ronds.push(q); return q; };
  rond('chevet', CX - 0.075, 0.315, 0.03, { pop: 0.95, n: 0 }); rond('chevet', CX + 0.075, 0.315, 0.03, { pop: 0.95, n: 1 }); rond('chevet', CX, 0.215, 0.03, { pop: 0.95, n: 2 });
  T.sablier = rond('sablier', CX, 0.0, 0.026, { e: 0.55 });
  T.horloge = rond('horloge', 0.17, 0.25, 0.03, { e: 0.55 });
  /* quatre cibles de couleur (allumées par la rosace) */
  T.cibles = [[-0.305, -0.06, -0.305, -0.012], [-0.305, 0.002, -0.305, 0.05], [0.255, -0.06, 0.255, -0.012], [0.255, 0.002, 0.255, 0.05]].map((c, i) => {
    const d = c[0] < 0 ? 0.012 : -0.012; return mur(c[0] + d, c[1], c[2] + d, c[3], { e: 0.55, r: 0.005, id: 'cible', n: i });
  });
  /* la bibliothèque : cinq livres */
  T.livres = [0, 1, 2, 3, 4].map((i) => mur(-0.278, 0.205 + i * 0.03, -0.278, 0.228 + i * 0.03, { e: 0.5, r: 0.006, id: 'livre', n: i }));
  mur(-0.31, 0.37, -0.278, 0.352, { e: 0.35 }); mur(-0.31, 0.19, -0.278, 0.203, { e: 0.35 });
  /* les trous : la chouette du salon, le lustre-manège, la trappe des caves */
  T.trous = [
    { id: 'chouette', x: -0.222, y: 0.082, r: 0.024, duree: 1.35, sortie: [0.78, -0.35] },
    { id: 'lustre', x: 0.168, y: 0.405, r: 0.024, duree: 1.9, sortie: [-0.75, -0.25] },
    { id: 'trappe', x: -0.2, y: -0.155, r: 0.027, duree: 0, sortie: [0, 0] }];
  /* la rosace, à plat sous le verre */
  T.rosace = { x: CX, y: 0.445, r: 0.05 };
  /* les chemins suspendus : [x, s, hauteur] */
  const chemin = (pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2])); return { pts, L, long: L[L.length - 1] }; };
  const esc = [[0.092, 0.035, 0], [0.115, 0.075, 0.012]];
  for (let i = 0; i <= 20; i++) { const a = (200 - i * 27) * RAD; esc.push([0.155 + 0.05 * Math.cos(a), 0.115 + 0.044 * Math.sin(a), 0.018 + i * 0.0032]); }
  esc.push([0.11, 0.165, 0.072], [-0.02, 0.135, 0.062], [-0.14, 0.02, 0.05], [-0.2, -0.12, 0.04], [CX - 0.235, -0.22, 0.026], [CX - 0.235, -0.3, 0.006]);
  T.escalier = chemin(esc);
  T.escalier.entree = { x: 0.092, y: 0.035, r: 0.032, dir: [0.5, 0.87] };
  /* sortie de l'escalier dans le couloir de retour gauche */
  T.escalier.pts[T.escalier.pts.length - 1] = [CX - 0.183, -0.31, 0]; T.escalier.pts[T.escalier.pts.length - 2] = [CX - 0.2, -0.24, 0.022];
  T.escalier = Object.assign(chemin(T.escalier.pts), { entree: T.escalier.entree });
  T.tunnel = chemin([[-0.2, -0.155, -0.004], [-0.255, -0.11, 0.03], [-0.268, 0.04, 0.045], [-0.25, 0.17, 0.055], [-0.2, 0.33, 0.05], [-0.13, 0.41, 0.038], [CX - 0.07, 0.4, 0.004]]);
  IN.surChemin = (c, t) => { let i = 1; while (i < c.L.length - 1 && c.L[i] < t) i++; const a = c.pts[i - 1], b = c.pts[i], d = c.L[i] - c.L[i - 1] || 1e-6, k = Math.max(0, Math.min(1, (t - c.L[i - 1]) / d)); return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, h: a[2] + (b[2] - a[2]) * k, dx: (b[0] - a[0]) / d, dy: (b[1] - a[1]) / d, dh: (b[2] - a[2]) / d }; };
  /* les batteurs : deux oreillers */
  const batteur = (k) => ({ k, px: CX + k * 0.108, py: -0.458, L: 0.082, r1: 0.014, r2: 0.0095, repos: -29 * RAD, haut: 31 * RAD, a: -29 * RAD, w: 0, presse: false });
  /* les billes : acier, puis celles du billard */
  IN.BILLES = {
    acier: { nom: 'acier', seuil: 0, e: 1, frein: 0.1, g: 1, pop: 1 },
    verre: { nom: 'verre', seuil: 100000, e: 1.25, frein: 0.06, g: 0.9, pop: 1 },
    savon: { nom: 'savonnette', seuil: 300000, e: 0.75, frein: 0.02, g: 1, pop: 1.1 },
    feu: { nom: 'explosive', seuil: 600000, e: 1, frein: 0.1, g: 1, pop: 1.45 }
  };
  IN.ORDRE_BILLES = ['acier', 'verre', 'savon', 'feu'];
  /* les chambres à réveiller */
  IN.CHAMBRES = [{ id: 'biblio', besoin: 3 }, { id: 'salon', besoin: 1 }, { id: 'horloge', besoin: 2 }, { id: 'rosace', besoin: 2 }, { id: 'escalier', besoin: 1 }, { id: 'caves', besoin: 1 }];

  /* ——————————————————————— la partie ——————————————————————— */
  IN.Partie = function (o) {
    o = o || {};
    let graine = o.graine || 1; const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
    const P = { t: 0, score: 0, billes: [], batteurs: [batteur(-1), batteur(1)], ev: [], etat: 'attente', reste: 3, choix: o.bille || 'acier', sablier: 0, coups: 0, inverse: 0, grogne: 0, secousses: [], multi: 0, niveau: 1, heures: 0, cordon: 0, sauve: 0, livres: [0, 0, 0, 0, 0], couleurs: [0, 0, 0, 0], teinte: 0, rosace: 0, frondes: { g: 0, d: 0 }, coinces: 0, dehors: 0, chambres: {}, temps: {} };
    for (const c of IN.CHAMBRES) P.chambres[c.id] = { n: 0, eveil: false };
    const dire = (t, x) => { if (P.ev.length < 200) P.ev.push(Object.assign({ t }, x || {})); };
    const gagne = (n, x, y) => { n *= P.niveau * (P.multi ? 2 : 1); P.score += n; dire('points', { n, x, y }); };
    const bille = (o2) => Object.assign({ x: (T.couloir + 0.31) / 2, y: T.depart, vx: 0, vy: 0, mode: 'libre', genre: P.choix, t: 0, calme: 0, depuis: 0, chemin: null, trou: null, ignore: 0, roule: 0 }, o2 || {});
    const servir = () => { P.gratis = 0; P.depuisLance = null; const b = bille({ mode: 'lanceur' }); P.billes.push(b); dire('servie'); return b; };
    P.commencer = () => { Object.assign(P, { score: 0, reste: 3, etat: 'jeu', niveau: 1, heures: 0, multi: 0, inverse: 0, coups: 0, sablier: 0 }); P.billes.length = 0; for (const c of IN.CHAMBRES) P.chambres[c.id] = { n: 0, eveil: false }; P.livres.fill(0); P.couleurs.fill(0); choisir(); servir(); };
    const avance = (id, n) => {
      const c = P.chambres[id], def = IN.CHAMBRES.find((d) => d.id === id); if (c.eveil || P.multi) return;
      c.n = Math.min(def.besoin, c.n + (n || 1)); if (c.n < def.besoin) return;
      c.eveil = true; gagne(5000); dire('reveil', { id });
      if (P.mission === id) { gagne(10000); dire('mission'); }
      if (P.mission === id || !P.mission) choisir();
      /* au premier tour, cinq chambres suffisent : le bruit réveille la sixième */
      if (IN.CHAMBRES.filter((d) => P.chambres[d.id].eveil).length >= (P.niveau > 1 ? 6 : 5)) { for (const d of IN.CHAMBRES) P.chambres[d.id] = { n: d.besoin, eveil: true }; multibille(); }
    };
    /* la mission : une chambre encore endormie, tirée au sort */
    const choisir = () => { const L = IN.CHAMBRES.filter((d) => !P.chambres[d.id].eveil); P.mission = L.length ? L[alea() * L.length | 0].id : null; };
    const multibille = () => {
      P.multi = 1; P.sauve = 12; dire('multi'); gagne(15000);
      P.billes.push(bille({ mode: 'chemin', chemin: T.tunnel, s: 0, v: 1.1, depuis: 0 }));
      P.billes.push(bille({ mode: 'trou', trou: T.trous[1], attente: 0.9, x: T.trous[1].x, y: T.trous[1].y }));
    };
    const recoucher = () => { P.multi = 0; P.niveau = Math.min(5, P.niveau + 1); for (const c of IN.CHAMBRES) P.chambres[c.id] = { n: 0, eveil: false }; P.livres.fill(0); P.couleurs.fill(0); P.heures = 0; choisir(); dire('recoucher'); };
    P.batteur = (cote, on) => { const f = P.batteurs[cote]; if (on && !f.presse && !P.grogne) dire('batteur', { cote }); f.presse = !!on && !P.grogne; };
    P.tirer = (k) => { P.cordon = Math.max(0, Math.min(1, k)); };
    P.lancer = (k) => {
      const b = P.billes.find((q) => q.mode === 'lanceur'); if (!b) return false;
      k = k === undefined ? P.cordon : k; P.cordon = 0; b.mode = 'libre'; b.y = Math.max(b.y, T.depart); b.vy = 1.75 + 0.85 * Math.max(0, Math.min(1, k)); b.vx = 0; if (P.depuisLance === null) P.depuisLance = P.t; if (!P.sauve && !P.multi) P.sauve = 11; dire('lance', { k }); return true;
    };
    P.secousse = (dx, dy) => {
      if (P.etat !== 'jeu' || P.grogne) return; P.secousses = P.secousses.filter((t) => P.t - t < 4); P.secousses.push(P.t);
      if (P.secousses.length > 3) { P.grogne = 2.2; P.batteurs.forEach((f) => (f.presse = false)); P.secousses.length = 0; dire('grogne'); return; }
      const n = Math.hypot(dx, dy) || 1; for (const b of P.billes) if (b.mode === 'libre' && b.x < T.couloir) { b.vx += 0.28 * dx / n; b.vy += 0.28 * Math.max(0.3, dy / n); }
      dire('secousse', { dx: dx / n, dy: dy / n });
    };
    /* contact avec une capsule ; vs = vitesse de la surface au point de contact */
    const contact = (b, qx, qy, ray, e, vsx, vsy) => {
      const dx = b.x - qx, dy = b.y - qy, d2 = dx * dx + dy * dy, m = R + ray; if (d2 >= m * m) return 0;
      const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d; b.x = qx + nx * m; b.y = qy + ny * m;
      const rvx = b.vx - vsx, rvy = b.vy - vsy, vn = rvx * nx + rvy * ny; if (vn >= 0) return 0;
      const B = IN.BILLES[b.genre], k = vn > -0.1 ? 0 : Math.min(0.92, e * B.e), tx = -ny, ty = nx, vt = (rvx * tx + rvy * ty) * (vn < -0.1 ? 0.985 : 1);
      b.vx = vsx - k * vn * nx + vt * tx; b.vy = vsy - k * vn * ny + vt * ty; b.nx = nx; b.ny = ny; return -vn || 1e-9;
    };
    const proche = (b, m) => { const ux = m.bx - m.ax, uy = m.by - m.ay, k = Math.max(0, Math.min(1, ((b.x - m.ax) * ux + (b.y - m.ay) * uy) / (ux * ux + uy * uy))); return [m.ax + ux * k, m.ay + uy * k]; };
    const froid = (k, d) => { if ((P.temps[k] || 0) > P.t) return false; P.temps[k] = P.t + d; return true; };
    const toucher = (b, m, v) => {
      if (m.fronde) { if (v > 0.12 && froid('f' + m.fronde, 0.12)) { const k = m.fronde === 'g' ? 1 : -1; b.vx += k * 0.62; b.vy += 0.5; P.frondes[m.fronde] = 1; dire('fronde', { cote: m.fronde }); gagne(110); } }
      else if (m.id === 'cible') { if (v > 0.1 && froid('c' + m.n, 0.25)) { dire('cible', { n: m.n }); gagne(250, m.ax, m.ay); if (!P.couleurs[m.n]) { if (P.teinte === m.n || P.couleurs.filter(Boolean).length >= 1) { P.couleurs[m.n] = 1; gagne(750); avance('rosace'); } } } }
      else if (m.id === 'livre') { if (v > 0.08 && froid('l' + m.n, 0.3)) { dire('livre', { n: m.n }); gagne(200, m.ax, m.ay); if (!P.livres[m.n]) { P.livres[m.n] = 1; avance('biblio'); if (P.livres.every(Boolean)) { gagne(3000); if (P.chambres.biblio.eveil) P.temps.ranger = P.t + 1.5; } } } }
      else if (m.id === 'porte') { if (v > 0.2 && froid('porte', 0.2)) dire('toc', { v }); }
      else if (v > 0.25 && froid('toc', 0.05)) dire('toc', { v });
    };
    const heurter = (b, q, v) => {
      if (q.pop) { if (froid('p' + q.n, 0.09)) { const p = q.pop * IN.BILLES[b.genre].pop * (0.9 + 0.2 * alea()), a = Math.atan2(b.ny, b.nx) + (alea() - 0.5) * 0.35; b.vx = Math.cos(a) * p; b.vy = Math.sin(a) * p; dire('chevet', { n: q.n, feu: b.genre === 'feu' }); gagne(500, q.x, q.y); } return; }
      if (q.id === 'sablier') { if (v > 0.08 && froid('sab', 0.4)) { gagne(750, q.x, q.y); if (P.inverse <= 0) { P.coups++; dire('sablier', { n: P.coups }); if (P.coups >= 3) { P.coups = 0; P.inverse = 4.2; gagne(3000); dire('retourne'); } } } }
      else if (q.id === 'horloge') { if (v > 0.08 && froid('hor', 0.5)) { P.heures = P.heures % 12 + 1; dire('heure', { n: P.heures }); gagne(300 * P.heures, q.x, q.y); avance('horloge'); } }
      else if (v > 0.15 && froid('toc', 0.05)) dire('toc', { v });
    };
    const perdre = (i) => {
      const b = P.billes[i]; P.billes.splice(i, 1);
      /* une bille rendue gratuitement si elle file trop tôt (une fois par bille) */
      const rendue = !P.sauve && !P.multi && !P.gratis && P.depuisLance !== null && P.t - P.depuisLance < 24; if (rendue) P.gratis = 1;
      if (P.sauve > 0 || rendue) { dire('sauve'); P.billes.push(bille({ mode: 'lanceur', genre: b.genre, auto: 0.9 })); return; }
      dire('dodo', { x: b.x });
      if (P.billes.length) { if (P.billes.length === 1 && P.multi) recoucher(); return; }
      if (P.multi) recoucher();
      P.reste--; P.inverse = 0; P.coups = 0;
      if (P.reste > 0) servir(); else { P.etat = 'fini'; dire('fin', { score: P.score }); }
    };
    const pasBille = (b, i, h) => {
      if (b.mode === 'lanceur') { b.vx = b.vy = 0; b.y = T.depart - 0.012 * P.cordon; if (b.auto !== undefined) { b.auto -= h; if (b.auto <= 0) { delete b.auto; P.lancer(0.55); } } return; }
      if (b.mode === 'trou') {
        b.attente -= h; if (b.attente > 0) return;
        const q = b.trou; b.mode = 'libre'; b.ignore = P.t + 0.7; b.vx = q.sortie[0] + (alea() - 0.5) * 0.25; b.vy = q.sortie[1] + (alea() - 0.5) * 0.2; dire(q.id === 'chouette' ? 'atchoum' : 'lache', { x: q.x, y: q.y }); return;
      }
      if (b.mode === 'chemin') {
        const c = b.chemin, p = IN.surChemin(c, b.s), tube = c === T.tunnel;
        b.v += (tube ? 0 : -3.2 * p.dh - 0.18 * Math.sign(b.v)) * h; b.s += b.v * h; b.roule += b.v * h;
        const q = IN.surChemin(c, b.s); b.x = q.x; b.y = q.y; b.h = q.h;
        if (b.s <= 0) { b.mode = 'libre'; b.h = 0; b.ignore = P.t + 0.4; const v = Math.max(0.25, -b.v) * 0.9; b.vx = -q.dx * v; b.vy = -q.dy * v; dire('recule'); }
        else if (b.s >= c.long) {
          b.mode = 'libre'; b.h = 0; b.ignore = P.t + 0.4;
          if (tube) { b.vx = 0.45 + 0.25 * alea(); b.vy = -0.2; dire('lache'); } else { b.vx = 0; b.vy = -0.35; gagne(2500, b.x, b.y); dire('arrivee'); avance('escalier'); }
        }
        return;
      }
      const B = IN.BILLES[b.genre], couloir = b.x > T.couloir, gs = (P.inverse > 0 && !couloir ? -0.62 : 1) * G * B.g;
      b.vy -= gs * h; const fr = 1 - B.frein * h; b.vx *= fr; b.vy *= fr;
      const v2 = b.vx * b.vx + b.vy * b.vy; if (v2 > VMAX * VMAX) { const k = VMAX / Math.sqrt(v2); b.vx *= k; b.vy *= k; }
      b.x += b.vx * h; b.y += b.vy * h; b.roule += Math.sqrt(v2) * h;
      for (const m of murs) {
        if (m.sens && (b.x - m.ax) * m.sens[0] + (b.y - m.ay) * m.sens[1] <= 0) continue;
        if (Math.min(m.ax, m.bx) - b.x > 0.03 || b.x - Math.max(m.ax, m.bx) > 0.03 || Math.min(m.ay, m.by) - b.y > 0.03 || b.y - Math.max(m.ay, m.by) > 0.03) continue;
        const q = proche(b, m), v = contact(b, q[0], q[1], m.r, m.e, 0, 0); if (v) toucher(b, m, v);
      }
      for (const q of ronds) { const v = contact(b, q.x, q.y, q.r, q.e, 0, 0); if (v) heurter(b, q, v); }
      for (const f of P.batteurs) {
        const c = Math.cos(f.a), s = Math.sin(f.a), ux = -f.k * c * f.L, uy = s * f.L, dx = b.x - f.px, dy = b.y - f.py;
        if (dx * dx + dy * dy > 0.015) continue;
        const k = Math.max(0, Math.min(1, (dx * ux + dy * uy) / (f.L * f.L))), qx = f.px + ux * k, qy = f.py + uy * k, w = -f.k * f.w;
        const v = contact(b, qx, qy, f.r1 + (f.r2 - f.r1) * k, f.w ? 0.18 : 0.3, -w * (qy - f.py), w * (qx - f.px));
        if (v > 0.5 && froid('bat', 0.08)) dire('paf', { v });
      }
      for (const t of T.trous) {
        if (b.ignore > P.t) break;
        const d = Math.hypot(b.x - t.x, b.y - t.y), v = Math.hypot(b.vx, b.vy);
        if (d < t.r && v < 2.2) {
          b.x = t.x; b.y = t.y; b.vx = b.vy = 0;
          if (t.id === 'trappe') { b.mode = 'chemin'; b.chemin = T.tunnel; b.s = 0; b.v = 0.85; dire('trappe'); gagne(1500, t.x, t.y); avance('caves'); }
          else { b.mode = 'trou'; b.trou = t; b.attente = t.duree; dire(t.id === 'chouette' ? 'gobe' : 'manege'); gagne(t.id === 'chouette' ? 2000 : 2500, t.x, t.y); if (t.id === 'chouette') avance('salon'); }
          return;
        }
      }
      const e = T.escalier.entree;
      if (b.ignore <= P.t && Math.hypot(b.x - e.x, b.y - e.y) < e.r) { const v = b.vx * e.dir[0] + b.vy * e.dir[1]; if (v > 0.3) { b.mode = 'chemin'; b.chemin = T.escalier; b.s = 0; b.v = Math.min(2.2, Math.max(0.75, v * 1.15)); dire('escalier'); return; } }
      const ro = T.rosace; if (Math.hypot(b.x - ro.x, b.y - ro.y) < ro.r && froid('ros', 0.6)) { P.teinte = Math.floor(P.rosace * 4 / (2 * Math.PI)) % 4; dire('rosace', { n: P.teinte }); gagne(150, ro.x, ro.y); }
      /* hors de la table : ne doit jamais arriver */
      if (Math.abs(b.x) > 0.315 || b.y > 0.6 || b.y < -0.65 || !(b.x === b.x)) { P.dehors++; b.x = CX; b.y = 0.1; b.vx = b.vy = 0; }
      if (b.y < T.perte && !couloir) { perdre(i); return; }
      /* endormie quelque part : on la chatouille (le berceau d'un batteur levé ne compte pas) */
      const dort = Math.abs(b.y - (b.ry || 0)) + Math.abs(b.x - (b.rx || 0)) < 0.012;
      b.depuis += h; if (!dort) { b.rx = b.x; b.ry = b.y; b.depuis = 0; }
      else if (b.depuis > 2.5 && !(b.y < -0.4 && P.batteurs.some((f) => f.presse))) {
        if (couloir) { b.mode = 'lanceur'; b.y = T.depart; } else { P.coinces++; (P.ou || (P.ou = [])).push([+b.x.toFixed(3), +b.y.toFixed(3)]); b.vx += (alea() - 0.5) * 0.6; b.vy += 0.5; dire('chatouille', { x: b.x, y: b.y }); }
        b.depuis = 0;
      }
    };
    const billes2 = () => {
      const L = P.billes;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j]; if (a.mode !== 'libre' || b.mode !== 'libre') continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * R || !d) continue;
        const nx = dx / d, ny = dy / d, p = (2 * R - d) / 2; a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn < 0) { const k = vn * 0.95; a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny; if (vn < -0.2) dire('tic'); }
      }
    };
    const substep = (h) => {
      P.t += h;
      for (const f of P.batteurs) { const but = f.presse ? f.haut : f.repos, pas = (f.presse ? 22 : 13) * h, d = Math.max(-pas, Math.min(pas, but - f.a)); f.a += d; f.w = d / h; }
      if (P.etat !== 'jeu') return;
      if (P.inverse > 0) { P.inverse -= h; if (P.inverse <= 0) dire('redresse'); }
      if (P.grogne > 0) P.grogne = Math.max(0, P.grogne - h);
      if (P.sauve > 0) P.sauve = Math.max(0, P.sauve - h);
      P.rosace = (P.rosace + 1.7 * h) % (2 * Math.PI);
      if (P.temps.ranger && P.t > P.temps.ranger) { P.temps.ranger = 0; P.livres.fill(0); }
      for (let i = P.billes.length - 1; i >= 0; i--) if (P.billes[i]) pasBille(P.billes[i], i, h);
      if (P.billes.length > 1) billes2();
    };
    let reliquat = 0;
    P.avancer = (dt) => { reliquat += dt; while (reliquat >= H) { substep(H); reliquat -= H; } P.frondes.g = Math.max(0, P.frondes.g - dt * 6); P.frondes.d = Math.max(0, P.frondes.d - dt * 6); };
    return P;
  };
  if (typeof module !== 'undefined') module.exports = IN;
})(typeof window !== 'undefined' ? window : globalThis);

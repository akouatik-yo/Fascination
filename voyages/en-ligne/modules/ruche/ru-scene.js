/* Ruche — la scène : un paysage en aquarelle vivante, peint en direct par la brique `aquarelle` (utilisée telle quelle), qui évolue avec les
   saisons et l'histoire ; des origamis animés par-dessus (atlas ru-sprites.js, vols ru-vols.js) ; le soleil et la lune du temps du jeu.
   Le panorama regarde plein sud : l'est est à gauche, l'ouest à droite (azimut 70° à 290°). Une danse pointe donc vers un vrai point du paysage.
   Calques (du fond vers le haut) : #ru-aq (la feuille) · #ru-aq-ancien (la feuille précédente qui se délave) · #ru-sp (le monde en papier plié)
   · #ru-teinte (la lumière du jour, en produit) · #ru-haut (soleil, lune, étoiles, fenêtre du rayon, rosette : ce qui éclaire ou vit à l'intérieur).
   La peinture suit la manière d'Aquarêve : chaque passe est un masque fait de centaines de petites taches à opacité variable (des bords mouillés,
   jamais un aplat), posé par bandes sur peu d'eau ; le blanc des nuages et de la neige est le papier réservé. */
(function (g) {
  'use strict';
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
  const AZ0 = 70, AZL = 220;
  const CLES_FLEURS = ['saule', 'crocus', 'amandier', 'pissenlit', 'cerisier', 'colza', 'pommier', 'coquelicot', 'robinier', 'trefle', 'bourrache', 'phacelie', 'tilleul', 'chataignier', 'ronce', 'lavande', 'tournesol', 'sarrasin', 'bruyere', 'lierre', 'mahonia', 'hellebore', 'plastique', 'rond'];
  // planche « monde vu du ciel » (6 × 5) : ce qu'on survole à chaque étape de la Traversée
  const TUILES = { 'traversee-1': [0, 27, 28, 14, 21, 29], 'traversee-2': [10, 25, 12, 5, 13, 11], 'traversee-3': [2, 3, 16, 26, 24, 17], 'traversee-4': [1, 6, 7, 8, 4, 9] };

  let F = null, cvAq, cvSp, cvHaut, cvAncien, c2, ch, W = 0, H = 0, dpr = 1, S = null, V = null, boutonEl, teinte;
  let t0 = 0, dernier = 0, partition = null, file = [], sechage = 0, qual = null, brillance = 0, cle = null, vernis = 0, graineCompo = 3, teinteTxt = '';
  let gpu = { cloture: null, t: 0, cout: 0, attente: 0, essais: 0 }, sechageReel = 0;
  const scene = { nuages: [], flocons: [], aigrettes: [], etoiles: [], tuiles: [], tuileT: 0, tuileI: 0, dernierChamp: null, lune: { k: -1 }, meteo: 'beau', meteoT: 0 };

  /* ───────── géométrie (la façade S est partagée avec les vols et l'interface) ───────── */
  S = {
    W: 0, H: 0, hy: 0, hive: { x: 0, y: 0, h: 0, ex: 0, ey: 0 }, rayon: null, bouton: { x: 0, y: 0, r: 60 }, rosette: { x: 0, y: 0, r: 30 }, arbre: { x: 0, y: 0 },
    vers(az, dist) {
      const x = cl((az - AZ0) / AZL, 0.04, 0.96) * W, prof = cl(Math.log(Math.max(0.15, dist) / 0.15) / Math.log(40), 0, 1);
      return { x, y: lerp(H * 0.87, H * 0.585, prof) };
    },
    depuis(x, y) {
      if (y < H * 0.56 || y > H * 0.9) return null;
      const prof = cl((H * 0.87 - y) / (H * 0.87 - H * 0.585), 0, 1); return { az: AZ0 + (x / W) * AZL, dist: 0.15 * Math.pow(40, prof) };
    },
    indexFleur(f) {
      // le récit numérote les cases de la planche à partir de 1, dans l'ordre du catalogue
      if (typeof f.sprite === 'number') return cl(Math.round(f.sprite) - 1, 0, 23);
      const sec = { sainfoin: 9, melilot: 5, bleuet: 10, viperine: 10, 'tilleul-lavoir': 12 }; if (sec[f.id] != null) return sec[f.id];
      const s = String(f.sprite || f.id).toLowerCase();
      const i = CLES_FLEURS.findIndex((k) => s.includes(k) || (k === 'rond' && /rond/.test(s))); return i >= 0 ? i : 3;
    },
    // échelle de profondeur : une abeille au ras de l'horizon est trois fois plus petite qu'au premier plan
    ech(y) { return lerp(0.42, 1.08, cl((y - H * 0.5) / (H * 0.42), 0, 1)); },
    // la zone de la fleur-bouton : rien de vivant ne s'y pose
    zoneFleur(x, y, marge) { const b = S.bouton, m = marge || 0; return Math.hypot((x - b.x) / (b.r * 1.25 + m), (y - b.y) / (b.r * 1.35 + m)) < 1; },
  };
  function geometrie() {
    const r = cvSp.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(2, g.devicePixelRatio || 1);
    for (const cv of [cvSp, cvHaut]) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cvAq.style.width = W + 'px'; cvAq.style.height = H + 'px';
    S.W = W; S.H = H; S.hy = H * 0.52;
    const hh = Math.min(H * 0.23, 100), hs = hh * 1.18; S.hive = { x: W * 0.79, y: H * 0.665, h: hh, hs, ex: W * 0.79 - hs * 0.22, ey: H * 0.665 - hs * 0.21 };   // le trou de vol, au-dessus de la planche
    const rw = Math.min(150, W * 0.3), rh = rw / 1.3; S.rayon = { x: Math.max(8, W * 0.03), y: Math.max(44, H * 0.1), w: rw, h: rh };
    const b = boutonEl.getBoundingClientRect(); S.bouton = { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2, r: b.width / 2 };
    S.rosette = { x: W - 40, y: H - 42, r: 32 };
    const C = compo(); S.arbre = { x: C.arbres[0].x * W, y: (C.arbres[0].y - C.arbres[0].h * 0.72) * H, r: C.arbres[0].r * Math.min(W, H) };
  }

  /* ───────── hasard à graine : le même lieu à chaque repeinte ───────── */
  function alea(n) { let f = n >>> 0; return () => { f += 1831565813; let l = f; l = Math.imul(l ^ (l >>> 15), l | 1); l ^= l + Math.imul(l ^ (l >>> 7), l | 61); return ((l ^ (l >>> 14)) >>> 0) / 4294967296; }; }
  let compoCache = null;
  function compo() {
    if (compoCache && compoCache.graine === graineCompo) return compoCache;
    const r = alea(graineCompo * 7919 + 13), R = (a, b) => a + (b - a) * r(), ph = [R(0, 7), R(0, 7), R(0, 7), R(0, 7), R(0, 7), R(0, 7)];
    const C = { graine: graineCompo };
    C.nuages = [{ x: R(0.1, 0.3), y: R(0.15, 0.24), a: R(0.13, 0.17), b: R(0.035, 0.05) }, { x: R(0.44, 0.6), y: R(0.08, 0.15), a: R(0.1, 0.14), b: R(0.03, 0.042) }, { x: R(0.76, 0.94), y: R(0.22, 0.31), a: R(0.08, 0.12), b: R(0.026, 0.036) }];
    C.loin = (x) => 0.468 - 0.03 * (0.6 * Math.sin(x * 6.3 + ph[0]) + 0.4 * Math.sin(x * 13.1 + ph[1]));
    C.colline = (x) => 0.53 - 0.026 * (0.55 * Math.sin(x * 4.1 + ph[2]) + 0.45 * Math.sin(x * 9.7 + ph[3]));
    C.lis1 = (x) => C.colline(x) + 0.045 + 0.012 * Math.sin(x * 5.3 + ph[4]);
    C.lis2 = (x) => C.lis1(x) + 0.05 + 0.014 * Math.sin(x * 3.7 + ph[5]);
    // champs du plan moyen : deux rangées, coupées par des lisières obliques
    C.coupes1 = [0, R(0.16, 0.26), R(0.38, 0.5), R(0.6, 0.7), R(0.82, 0.9), 1].map((x, i, a) => (i === 0 || i === a.length - 1 ? [x, x] : [x, x + R(-0.05, 0.05)]));
    C.coupes2 = [0, R(0.1, 0.2), R(0.3, 0.42), R(0.56, 0.66), R(0.74, 0.86), 1].map((x, i, a) => (i === 0 || i === a.length - 1 ? [x, x] : [x, x + R(-0.08, 0.08)]));
    C.typeChamp = Array.from({ length: 12 }, () => (r() < 0.62 ? (r() < 0.5 ? 0 : 1) : -1));
    // arbres : le grand chêne à gauche, un arbre moyen, des arbres de haie au loin
    C.arbres = [{ x: 0.13, y: 0.66, h: 0.3, r: 0.105, gros: true, pen: R(-0.02, 0.01) }, { x: R(0.56, 0.66), y: 0, h: 0.12, r: 0.045, pen: R(-0.01, 0.01) }];
    C.arbres[1].y = C.lis1(C.arbres[1].x) + 0.004;
    for (let i = 0; i < 5; i++) { let x = R(0.04, 0.96); if (Math.abs(x - 0.79) < 0.08) x = (x + 0.2) % 1; const y = (i % 2 ? C.lis1(x) : C.colline(x) + 0.012); C.arbres.push({ x, y, h: R(0.045, 0.07) * (i % 2 ? 1 : 0.75), r: R(0.018, 0.028) * (i % 2 ? 1 : 0.75), pen: R(-0.01, 0.01) }); }
    C.vu = r(); compoCache = C; return C;
  }

  /* ───────── outils de masque : coordonnées 0-1, y vers le bas ; f.rx, f.ry : rayons en fraction du petit côté (cercle vrai) ───────── */
  function outils(f) {
    const R = (a, b) => a + (b - a) * Math.random(), rx = f ? f.rx : 1, ry = f ? f.ry : 1;
    const O = {
      R, rx, ry,
      ov(gc, x, y, a, b, an, k) { gc.globalAlpha = cl(k == null ? 1 : k, 0, 1); gc.beginPath(); gc.ellipse(x, y, Math.max(a * rx, 1e-5), Math.max(b * ry, 1e-5), an || 0, 0, TAU); gc.fill(); gc.globalAlpha = 1; },
      // nuée de petites taches : un lavis aux bords mouillés, irréguliers
      nuee(gc, x, y, a, b, n, k0, k1) { for (let i = 0; i < (n || 60); i++) { const t = Math.random() * TAU, d = Math.sqrt(Math.random()); O.ov(gc, x + a * rx * d * Math.cos(t), y + b * ry * d * Math.sin(t), a * R(0.05, 0.32), b * R(0.05, 0.3), R(-0.4, 0.4), R(k0 == null ? 0.06 : k0, k1 == null ? 0.48 : k1)); } },
      taches(gc, x, y, a, b, n, s, k) { for (let i = 0; i < n; i++) { const t = Math.random() * TAU, d = Math.random() ** 0.7; O.ov(gc, x + a * rx * d * Math.sin(t), y + b * ry * d * Math.cos(t), R(0.1, 1) * s, R(0.1, 0.6) * s, R(-1, 1), Math.random() * (k || 0.6)); } },
      trait(gc, x, y, u, v, w, k) { gc.globalAlpha = k == null ? 1 : k; gc.lineWidth = w; gc.beginPath(); gc.moveTo(x, y); gc.lineTo(u, v); gc.stroke(); gc.globalAlpha = 1; },
      effile(gc, x, y, X, Y, r) { const t = Math.atan2(Y - y, X - x); gc.beginPath(); gc.moveTo(x - r * Math.sin(t), y + r * Math.cos(t)); gc.lineTo(X, Y); gc.lineTo(x + r * Math.sin(t), y - r * Math.cos(t)); gc.fill(); },
      rameau(gc, x, y, r, t, dep, w) { const u = x + r * Math.cos(t) * rx, v = y + r * Math.sin(t) * ry; O.trait(gc, x, y, u, v, Math.max(0.0012, w), R(0.55, 0.95)); if (dep > 0) { O.rameau(gc, u, v, r * R(0.62, 0.84), t + R(-0.42, 0.42), dep - 1, w * 0.66); O.rameau(gc, u, v, r * R(0.46, 0.74), t + (Math.random() < 0.5 ? -1 : 1) * R(0.35, 0.95), dep - 1, w * 0.6); } },
      creux(gc, fn) { gc.save(); gc.globalCompositeOperation = 'destination-out'; fn(gc); gc.restore(); },
      // une crête de collines en mille traits verticaux (les bois lointains d'Aquarêve)
      crete(gc, fy, bas, n, w) { n = n || 230; for (let i = 0; i < n; i++) { const x = i / (n - 1), y = fy(x) + R(-0.008, 0.008); O.trait(gc, x, y, x + R(-0.003, 0.003), bas, w || 0.007, R(0.17, 0.5)); } },
      // une colline en lavis : un aplat léger sous la crête, une crête rongée de taches mouillées, un pied qui se fond
      colline(gc, fy, bas, k, n) { gc.globalAlpha = k || 0.45; gc.beginPath(); gc.moveTo(0, bas); for (let x = 0; x <= 1.0001; x += 0.01) gc.lineTo(x, fy(x) + 0.006); gc.lineTo(1, bas); gc.closePath(); gc.fill(); gc.globalAlpha = 1; for (let x = -0.02; x < 1.02; x += 0.012) O.nuee(gc, x, fy(x) + 0.006, 0.03, 0.012, n || 12, 0.08, 0.5); O.fondu(gc, bas - 0.06, bas + 0.01); },
      // éclaircit la prairie derrière la fleur-bouton : elle se détache toujours
      clairiere(gc, k) { O.creux(gc, (h) => { const gr = h.createRadialGradient(0.5, 0.9, 0.02, 0.5, 0.9, 0.3); gr.addColorStop(0, 'rgba(255,255,255,' + (k || 0.7) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); h.fillStyle = gr; h.fillRect(0, 0.5, 1, 0.5); }); },
      fondu(gc, y0, y1, haut) { O.creux(gc, (h) => { const gr = h.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, haut ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0)'); gr.addColorStop(1, haut ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,1)'); h.fillStyle = gr; h.fillRect(0, haut ? 0 : y0, 1, haut ? y1 : 1.1 - y0); }); },
    };
    return O;
  }
  const AQ = g.AQUARELLE, K = (ch, k) => (AQ ? new Float32Array(AQ.charge(ch, k == null ? 1 : k)) : ch);

  /* ───────── formes du lieu ───────── */
  function cumulus(gc, O, C) { for (const n of C.nuages) { gc.save(); gc.beginPath(); gc.rect(0, 0, 1, n.y + n.b * 0.55); gc.clip(); for (let i = 0; i < 6; i++) { const u = (i / 5 - 0.5) * 1.6; O.ov(gc, n.x + u * n.a * O.rx, n.y - (1 - u * u) * n.b * 0.9, n.a * (0.36 - Math.abs(u) * 0.09), n.b * (1.15 - Math.abs(u) * 0.35)); } gc.restore(); } }
  function champs(gc, O, C, quels, kmax) {
    // chaque champ : un lavis clair dans sa parcelle, puis des taches qui le rendent inégal (sillons, herbes, bords qui boivent)
    const rang = (fh, fb, coupes, base) => { for (let j = 0; j < coupes.length - 1; j++) { const t = C.typeChamp[(base + j) % 12]; if (!quels.includes(t)) continue; const [a0, a1] = coupes[j], [b0, b1] = coupes[j + 1]; gc.save(); gc.beginPath(); const n = 10; for (let i = 0; i <= n; i++) { const x = lerp(a0, b0, i / n); gc.lineTo(x, fh(x) + 0.004); } for (let i = n; i >= 0; i--) { const x = lerp(a1, b1, i / n); gc.lineTo(x, fb(x)); } gc.closePath(); gc.globalAlpha = O.R(0.25, (kmax || 0.85) * 0.6); gc.fill(); gc.clip(); const cx = (a0 + b1) / 2, cy = (fh(cx) + fb(cx)) / 2; for (let k = 0; k < 5; k++) O.nuee(gc, lerp(Math.min(a0, a1), Math.max(b0, b1), Math.random()), cy, 0.08, 0.02, 30, 0.08, (kmax || 0.85) * 0.7); gc.restore(); } gc.globalAlpha = 1; };
    rang(C.colline, C.lis1, C.coupes1, 0); rang(C.lis1, C.lis2, C.coupes2, 6);
  }
  function haies(gc, O, C, dens) {
    for (const fy of [C.lis1, C.lis2]) for (let x = -0.01; x < 1.01; x += 0.009) if (Math.random() < (dens || 0.85)) O.nuee(gc, x, fy(x) - 0.004, 0.016, 0.009, 7, 0.2, 0.7);
    for (const [coupes, f0, f1] of [[C.coupes1, C.colline, C.lis1], [C.coupes2, C.lis1, C.lis2]]) for (let j = 1; j < coupes.length - 1; j++) { const [a, b] = coupes[j]; for (let u = 0; u <= 1; u += 0.12) { const x = lerp(a, b, u), y = lerp(f0(a), f1(b), u); if (Math.random() < (dens || 0.85) * 0.8) O.nuee(gc, x, y, 0.012, 0.007, 6, 0.2, 0.65); } }
  }
  const couronne = (t) => ({ x: t.x + t.pen, y: t.y - t.h * 0.72 });
  function feuillages(gc, O, C, k) { for (const t of C.arbres) { const c = couronne(t); O.nuee(gc, c.x, c.y, t.r, t.r * 0.9, t.gros ? 260 : 70, 0.08, k || 0.5); O.nuee(gc, c.x - t.r * 0.5 * O.rx, c.y + t.r * 0.35 * O.ry, t.r * 0.62, t.r * 0.55, t.gros ? 120 : 30, 0.08, k || 0.5); O.nuee(gc, c.x + t.r * 0.55 * O.rx, c.y + t.r * 0.25 * O.ry, t.r * 0.6, t.r * 0.55, t.gros ? 120 : 30, 0.08, k || 0.5); } }
  function troncs(gc, O, C, nu) {
    for (const t of C.arbres) {
      const c = couronne(t), w = t.r * (t.gros ? 0.12 : 0.1) * O.rx; O.effile(gc, t.x, t.y + 0.004, c.x, c.y + t.r * 0.1 * O.ry, w);
      const dep = nu ? (t.gros ? 6 : 4) : (t.gros ? 3 : 1), n = nu ? (t.gros ? 7 : 3) : (t.gros ? 4 : 0);
      for (let i = 0; i < n; i++) { const u = 0.35 + 0.6 * (i / Math.max(1, n - 1)), x = lerp(t.x, c.x, u), y = lerp(t.y, c.y, u); O.rameau(gc, x, y, t.r * (nu ? 0.55 : 0.4), -Math.PI / 2 + (i % 2 ? 1 : -1) * O.R(0.35, 1.1), dep, w * 0.55); }
    }
  }
  function coeurs(gc, O, C, n) { for (const t of C.arbres) { const c = couronne(t); O.taches(gc, c.x + t.r * 0.3 * O.rx, c.y + t.r * 0.3 * O.ry, t.r * 0.9, t.r * 0.7, Math.round((t.gros ? 320 : 50) * (n || 1)), t.r * 0.12, 0.7); } }
  function ombres(gc, O, C) { O.nuee(gc, 0.785, 0.652, 0.075, 0.02, 110, 0.1, 0.45); for (const t of C.arbres) O.nuee(gc, t.x + 0.005, t.y + 0.003, t.r * 1.1, t.r * 0.13, t.gros ? 90 : 20, 0.1, 0.45); }
  function herbes(gc, O, n, h) { for (let i = 0; i < (n || 170); i++) { const x = Math.random(), z = Math.abs(x - 0.5); const hh = (h || 1) * O.R(0.03, 0.13) * (z < 0.2 ? 0.35 : 1); O.effile(gc, x, 1.02, x + O.R(-0.05, 0.05), 1 - hh, O.R(0.0018, 0.0048)); } for (let i = 0; i < (n || 170) * 0.6; i++) { const x = Math.random(), y = O.R(0.6, 0.86); if (Math.abs(x - 0.79) < 0.07 && y < 0.7) continue; O.effile(gc, x, y, x + O.R(-0.008, 0.008), y - O.R(0.008, 0.024) * (y - 0.45) * 2.2, O.R(0.0008, 0.002)); } }
  function fleursPres(F2, liste, dens) {
    let d = 0; const b = S.bouton;
    for (const [ch, n] of liste) for (let i = 0; i < Math.round(n * (dens || 1)); i++) {
      const v = 0.6 + Math.random() ** 0.8 * 0.37, u = Math.random(); const px = u * W, py = v * H;
      if (S.zoneFleur(px, py, 10) || (Math.abs(u - 0.79) < 0.07 && v < 0.7)) continue;
      const r = (0.0028 + (v - 0.6) * 0.014) * (0.7 + Math.random() * 0.6);
      F2.goutte(u, v, r, { eau: 0.2, pigment: 0.98, charge: K(ch), delai: (d += 70) });
      if (Math.random() < 0.4) F2.goutte(u + r * 1.4, v + r * 0.4, r * 0.7, { eau: 0.18, pigment: 0.98, charge: K(ch), delai: d + 40 });
    }
  }
  function fleursArbres(F2, C, ch, n) { let d = 0; const m0 = Math.min(W, H), rx = m0 / W, ry = m0 / H; for (const t of C.arbres) { const c = couronne(t), m = t.gros ? n : Math.round(n / 6); for (let i = 0; i < m; i++) { const a = Math.random() * TAU, q = Math.sqrt(Math.random()); F2.goutte(c.x + Math.cos(a) * q * t.r * 0.95 * rx, c.y + Math.sin(a) * q * t.r * 0.85 * ry, 0.004 + Math.random() * 0.004, { eau: 0.3, pigment: 0.95, charge: K(ch), delai: (d += 50) }); } } }

  /* ───────── palettes : charges des douze godets (0 outremer, 1 phtalo, 2 céruléum, 3 citron, 4 jaune indien, 5 ocre, 6 Sienne brûlée,
     7 ombre brûlée, 8 cadmium, 9 quinacridone, 10 émeraude) ───────── */
  const COQUELICOT = [8, 0.62, 9, 0.2], BLEUET = [0, 0.4, 9, 0.08, 2, 0.1], CITRON = [3, 0.6, 4, 0.08], VIOLETTE = [0, 0.28, 9, 0.32];
  const PAL = {
    printemps: { ciel: 'azur', lueur: [4, 0.1, 9, 0.05], ventre: [0, 0.06, 9, 0.04, 7, 0.02], loin: [2, 0.08, 0, 0.05], colline: 'seve', pre: 'tilleul', champs: ['tilleul', [3, 0.5, 4, 0.12]], haie: 'vert', feuil: 'tilleul', feuil2: 'seve', arbreFleur: 'rose', tronc: 'terre', ombre: [0, 0.12, 7, 0.1, 9, 0.04], herbe: 'seve', fleurs: [['rose', 16], [CITRON, 9], [VIOLETTE, 6]] },
    ete: { ciel: [2, 0.12, 1, 0.07, 0, 0.05], cielK: 0.85, lueur: 'miel', ventre: 'ardoise', loin: 'azur', colline: 'vert', pre: [5, 0.22, 4, 0.14, 10, 0.06], champs: ['or', 'ocre'], haie: 'pin', feuil: 'vert', feuil2: 'pin', tronc: 'terre', ombre: [0, 0.14, 7, 0.12], herbe: 'vert', fleurs: [[COQUELICOT, 12], ['or', 6], [BLEUET, 6]] },
    automne: { ciel: [2, 0.07, 9, 0.03], lueur: [8, 0.1, 4, 0.12], ventre: 'ardoise', loin: 'crepuscule', colline: 'ocre', pre: [5, 0.3, 6, 0.06], champs: ['terre', 'ocre'], haie: 'rouille', feuil: 'rouille', feuil2: 'terre', tronc: 'terre', ombre: [0, 0.12, 7, 0.14], herbe: [5, 0.25, 10, 0.08, 7, 0.06], fleurs: [['rouille', 7], ['or', 4]] },
    // l'hiver tiède : il ne gèle pas, il délave ; le papier revient, l'herbe reste verte (ce n'est pas normal)
    hiver: { ciel: [2, 0.04, 9, 0.015], cielK: 0.9, lueur: [5, 0.07, 9, 0.03], ventre: [0, 0.04, 7, 0.03], loin: [0, 0.05, 7, 0.035], colline: [5, 0.1, 7, 0.05, 10, 0.03], pre: [5, 0.09, 10, 0.05, 7, 0.02], champs: [[7, 0.1, 6, 0.05], [5, 0.12]], haie: [7, 0.16, 10, 0.05], nu: true, tronc: [7, 0.4, 0, 0.1], ombre: [0, 0.08, 7, 0.06], herbe: [10, 0.16, 5, 0.08], fleurs: [['rose', 2], [CITRON, 1]], eau: 0.02, pale: true },
    serre: { ciel: [5, 0.05, 2, 0.03], lueur: [5, 0.09, 4, 0.04], ventre: [0, 0.04, 7, 0.03], loin: [0, 0.05, 7, 0.04], colline: [5, 0.12, 10, 0.04], pre: [5, 0.1, 10, 0.06, 7, 0.02], champs: [[5, 0.14], [7, 0.1, 10, 0.04]], haie: [7, 0.16, 10, 0.06], nu: true, tronc: [7, 0.4, 0, 0.1], ombre: [0, 0.1, 7, 0.08], herbe: [10, 0.18, 5, 0.08], fleurs: [[VIOLETTE, 5]], eau: 0.02, pale: true },
    neige: { ciel: [2, 0.09, 0, 0.04], cielK: 0.8, lueur: [9, 0.03, 2, 0.03], ventre: [0, 0.06, 2, 0.04], loin: [2, 0.12, 0, 0.06], neige: true, haie: [7, 0.26, 0, 0.12], nu: true, tronc: [7, 0.5, 0, 0.2], ombre: [2, 0.16, 0, 0.08], herbe: [7, 0.3, 0, 0.1], fleurs: [] },
    final: { ciel: 'azur', lueur: [9, 0.06, 4, 0.08], ventre: [0, 0.05, 9, 0.04], loin: [2, 0.08, 0, 0.05], colline: 'seve', pre: 'tilleul', champs: ['tilleul', [3, 0.5, 4, 0.12]], haie: 'vert', feuil: 'tilleul', feuil2: 'seve', arbreFleur: 'rose', tronc: 'terre', ombre: [0, 0.12, 7, 0.1, 9, 0.04], herbe: 'seve', fleurs: [['rose', 22], [CITRON, 12], [VIOLETTE, 8]], eau: 0.05, mouille: true },
  };
  const CIEL_ETAPE = {
    'traversee-1': { ciel: [5, 0.08, 9, 0.03], lueur: 'ocre', loin: [7, 0.08, 0, 0.05], t1: 'ocre', t2: [7, 0.24, 6, 0.12], route: 'ardoise', haie: 'terre' },
    'traversee-2': { ciel: [0, 0.08, 7, 0.06], lueur: [9, 0.06, 5, 0.1], loin: 'ardoise', t1: [7, 0.22, 0, 0.12], t2: [5, 0.26, 7, 0.12], route: [7, 0.4, 0, 0.2], haie: [7, 0.3, 0, 0.1] },
    'traversee-3': { ciel: [5, 0.1, 8, 0.03], lueur: [8, 0.2, 4, 0.2], loin: [6, 0.08, 0, 0.05], t1: 'ocre', t2: [6, 0.3, 5, 0.2], route: [7, 0.5, 0, 0.25], haie: 'terre' },
    'traversee-4': { ciel: [2, 0.08, 5, 0.05], lueur: [3, 0.1, 5, 0.08], loin: [2, 0.08, 7, 0.04], t1: [10, 0.12, 5, 0.15], t2: [5, 0.25], route: 'ardoise', haie: [7, 0.24, 10, 0.06], verre: true },
  };

  /* ───────── partitions : la séance du peintre ───────── */
  function passe(L, nom, charge, eau, duree, dessin, x) { L.push(Object.assign({ nom, charge: charge ? K(charge) : null, eau, duree, dessin }, x || {})); }
  function paysage(P) {
    const C = compo(), L = [], e0 = P.eau || 0;
    passe(L, 'Le ciel mouillé', P.ciel, 0.07 + e0, 3.2, (gc, f) => { const O = outils(f); for (let i = 0; i < 34; i++) O.nuee(gc, Math.random(), O.R(-0.06, 0.42), O.R(0.16, 0.4), O.R(0.05, 0.16), 44); O.creux(gc, (h) => cumulus(h, O, C)); O.fondu(gc, 0.44, 0.6); }, { flou: 0.012, densite: 0.92 * (P.cielK || 1) });
    passe(L, 'La lumière basse', P.lueur, 0.05 + e0, 2.6, (gc, f) => { const O = outils(f); for (let i = 0; i < 36; i++) O.nuee(gc, Math.random(), O.R(0.34, 0.53), O.R(0.12, 0.3), O.R(0.02, 0.06), 40); O.creux(gc, (h) => cumulus(h, O, C)); }, { flou: 0.02 });
    passe(L, 'Le ventre des nuages', P.ventre, 0.035, 2.2, (gc, f) => { const O = outils(f); for (const n of C.nuages) O.nuee(gc, n.x, n.y + n.b * 0.35, n.a * 0.85, n.b * 0.45, 110, 0.06, 0.45); }, { densite: 0.7 });
    passe(L, 'Les lointains', P.loin, 0.045 + e0, 2.8, (gc, f) => { const O = outils(f); O.colline(gc, C.loin, 0.6, 0.4, 10); O.crete(gc, C.loin, 0.5, 120, 0.004); }, { flou: 0.006 });
    if (P.neige) {
      // la neige est le papier réservé : seules les ombres bleues dessinent les collines
      passe(L, 'Les ombres de la neige', [2, 0.1, 0, 0.05], 0.05, 3, (gc, f) => { const O = outils(f); for (let x = 0; x < 1; x += 0.004) { const y = C.colline(x); O.trait(gc, x, y + O.R(0, 0.012), x + O.R(-0.004, 0.004), y + O.R(0.02, 0.06), 0.006, O.R(0.1, 0.4)); } for (let i = 0; i < 26; i++) O.nuee(gc, Math.random(), O.R(0.6, 0.98), O.R(0.12, 0.3), O.R(0.01, 0.03), 30, 0.05, 0.3); O.clairiere(gc, 0.85); }, { flou: 0.008 });
      passe(L, 'Les lisières sous la neige', P.haie, 0.02, 2.6, (gc, f) => haies(gc, outils(f), C, 0.45));
    } else {
      passe(L, 'Les collines', P.colline, 0.05 + e0, 3, (gc, f) => { const O = outils(f); O.colline(gc, C.colline, 0.7, 0.5, 14); for (let x = 0; x < 1; x += 0.05) O.nuee(gc, x, C.colline(x) + 0.04, 0.06, 0.03, 26, 0.05, 0.35); }, { flou: 0.004 });
      passe(L, 'La prairie', P.pre, 0.06 + e0, 3.4, (gc, f) => { const O = outils(f); for (let i = 0; i < 64; i++) O.nuee(gc, Math.random(), O.R(0.57, 1.04), O.R(0.15, 0.35), O.R(0.05, 0.12), 50, 0.1, 0.55); O.clairiere(gc, P.pale ? 0.55 : 0.7); }, { flou: 0.01 });
      passe(L, 'Les champs', P.champs[0], 0.04, 2.6, (gc, f) => champs(gc, outils(f), C, [0], P.pale ? 0.55 : 0.85), { flou: 0.008 });
      passe(L, 'Les autres champs', P.champs[1], 0.04, 2.4, (gc, f) => champs(gc, outils(f), C, [1], P.pale ? 0.55 : 0.85), { flou: 0.008 });
      passe(L, 'Les haies', P.haie, 0.03, 2.6, (gc, f) => haies(gc, outils(f), C, P.pale ? 0.6 : 0.9));
    }
    if (!P.nu) passe(L, 'Les feuillages', P.feuil, 0.045 + e0, 3, (gc, f) => feuillages(gc, outils(f), C));
    passe(L, P.nu ? 'Les branches nues' : 'Troncs et rameaux', P.tronc, 0.012, 2.8, (gc, f) => troncs(gc, outils(f), C, P.nu));
    if (!P.nu) passe(L, 'Le cœur des feuillages', P.feuil2, 0.02, 2.4, (gc, f) => coeurs(gc, outils(f), C));
    passe(L, 'Les ombres posées', P.ombre, 0.03, 2.4, (gc, f) => ombres(gc, outils(f), C), { densite: 0.7 });
    passe(L, 'Les herbes du premier plan', P.herbe, 0.014, 2.6, (gc, f) => herbes(gc, outils(f), P.neige ? 50 : P.pale ? 110 : 170, P.neige ? 0.6 : 1));
    passe(L, 'Les fleurs des prés', null, 0, P.fleurs.length ? 3 : 0.5, null, { apres: (F2) => { fleursPres(F2, P.fleurs, 1); if (P.arbreFleur) fleursArbres(F2, C, P.arbreFleur, 40); if (P.mouille) for (let i = 0; i < 6; i++) F2.goutte(0.1 + Math.random() * 0.8, 0.62 + Math.random() * 0.3, 0.016, { eau: 0.8, pigment: 0.25, charge: K('seve'), delai: 400 + i * 300 }); } });
    if (P.neige) passe(L, 'Le grain du froid', null, 0, 2, null, { apres: (F2) => { for (let i = 0; i < 18; i++) F2.sel(0.05 + Math.random() * 0.9, 0.05 + Math.random() * 0.4, { rayon: 1 + Math.random() * 1.4 }); } });
    return L;
  }
  // la Traversée : le monde vu du ciel, un parcellaire en perspective qui fuit vers un horizon haut
  function vueDuCiel(P) {
    const C = compo(), L = [], VP = 0.22;
    const ligne = (v) => 0.3 + 0.75 * v ** 2.2, xs = (bx, v) => 0.5 + (bx - 0.5) * ((v - VP) / (1 - VP));
    const rr = alea(graineCompo + 101), rangs = [], N = 9, M = 11;
    for (let i = 0; i <= N; i++) rangs.push(ligne(i / N));
    const jit = Array.from({ length: (N + 1) * (M + 1) }, () => (rr() - 0.5) * 0.18), types = Array.from({ length: N * M }, () => (rr() < 0.8 ? (rr() < 0.5 ? 0 : 1) : -1));
    const riviere = (gc) => { gc.lineWidth = 0.018; gc.beginPath(); for (let i = 0; i <= 40; i++) { const v = 0.31 + (i / 40) * 0.72, x = 0.5 + Math.sin(i / 40 * 5 + C.vu * 6) * 0.06 * (v - VP) / (1 - VP) * 3 - 0.18 * (v - VP); gc.lineTo(x, v); } gc.stroke(); };
    const parcelles = (gc, O, quel) => { for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { if (types[i * M + j] !== quel) continue; const b0 = -1.2 + j * 0.35, b1 = b0 + 0.35, v0 = rangs[i], v1 = rangs[i + 1]; const j00 = jit[i * (M + 1) + j], j01 = jit[i * (M + 1) + j + 1], j10 = jit[(i + 1) * (M + 1) + j], j11 = jit[(i + 1) * (M + 1) + j + 1]; const k = O.R(0.35, 0.78); gc.globalAlpha = k; gc.beginPath(); gc.moveTo(xs(b0 + j00, v0), v0 + 0.002); gc.lineTo(xs(b1 + j01, v0), v0 + 0.002); gc.lineTo(xs(b1 + j11, v1), v1 - 0.002); gc.lineTo(xs(b0 + j10, v1), v1 - 0.002); gc.closePath(); gc.fill(); const cx = (xs(b0 + j00, v0) + xs(b1 + j11, v1)) / 2, cy = (v0 + v1) / 2; O.nuee(gc, cx, cy, (xs(b1, cy) - xs(b0, cy)) * 0.5 / O.rx, (v1 - v0) * 0.5 / O.ry, 14, 0.05, 0.3); } gc.globalAlpha = 1; O.creux(gc, riviere); O.clairiere(gc, 0.6); };
    passe(L, 'Un ciel de poussière', P.ciel, 0.06, 3, (gc, f) => { const O = outils(f); for (let i = 0; i < 26; i++) O.nuee(gc, Math.random(), O.R(-0.05, 0.27), O.R(0.15, 0.4), O.R(0.04, 0.1), 40); O.fondu(gc, 0.26, 0.34); }, { flou: 0.015 });
    passe(L, 'L’horizon brûlé', P.lueur, 0.045, 2.4, (gc, f) => { const O = outils(f); for (let i = 0; i < 30; i++) O.nuee(gc, Math.random(), O.R(0.22, 0.33), O.R(0.12, 0.3), O.R(0.015, 0.04), 36); }, { flou: 0.02 });
    passe(L, 'Les lointains', P.loin, 0.04, 2.6, (gc, f) => { const O = outils(f); O.colline(gc, (x) => 0.3 - 0.008 * Math.sin(x * 9 + C.vu * 5) - 0.005 * Math.sin(x * 23), 0.4, 0.4, 10); }, { flou: 0.008 });
    passe(L, 'La terre nue', P.t1, 0.06, 2.6, (gc, f) => { const O = outils(f); for (let i = 0; i < 40; i++) O.nuee(gc, Math.random(), O.R(0.32, 1.02), O.R(0.15, 0.35), O.R(0.04, 0.1), 40, 0.04, 0.25); O.creux(gc, riviere); O.clairiere(gc, 0.7); }, { flou: 0.01, densite: 0.6 });
    passe(L, 'Le parcellaire', P.t1, 0.05, 3.2, (gc, f) => parcelles(gc, outils(f), 0), { flou: 0.005 });
    passe(L, 'Les friches', P.t2, 0.045, 3, (gc, f) => parcelles(gc, outils(f), 1), { flou: 0.005 });
    passe(L, 'Les routes', P.route, 0.012, 2.6, (gc, f) => { const O = outils(f); for (const bx of [-0.6, 1.45]) { gc.beginPath(); gc.moveTo(xs(bx, 0.31) - 0.0005, 0.31); gc.lineTo(xs(bx, 1.05) - 0.006, 1.05); gc.lineTo(xs(bx, 1.05) + 0.006, 1.05); gc.lineTo(xs(bx, 0.31) + 0.0005, 0.31); gc.closePath(); gc.globalAlpha = 0.45; gc.fill(); } gc.globalAlpha = 1; O.trait(gc, 0, rangs[5] + 0.004, 1, rangs[5] - 0.006, 0.004, 0.4); O.fondu(gc, 0.3, 0.42, true); O.clairiere(gc, 0.9); }, { flou: 0.003 });
    passe(L, 'Les haies mortes', P.haie, 0.02, 2.4, (gc, f) => { const O = outils(f); for (let i = 2; i < N; i++) for (let x = Math.random() * 0.03; x < 1; x += O.R(0.008, 0.04)) if (Math.random() < 0.4) O.nuee(gc, x, rangs[i] + O.R(-0.003, 0.003), 0.006 + rangs[i] * 0.01, 0.003 + rangs[i] * 0.004, 5, 0.2, 0.8); O.clairiere(gc, 0.8); });
    if (P.verre) passe(L, 'Des reflets de verre', null, 0, 2, null, { apres: (F2) => { for (let i = 0; i < 9; i++) F2.goutte(Math.random(), 0.38 + Math.random() * 0.3, 0.006, { eau: 0.5, pigment: 0.6, charge: K([2, 0.3]), delai: i * 120 }); } });
    return L;
  }
  // le Cratère : des montagnes dont la neige est le blanc du papier, l'outremer qui granule dans les ombres
  function cratere() {
    const L = [], C = compo(), pics = (x, k) => 0.42 - k * (0.12 * Math.abs(Math.sin(x * 4.2 + C.vu * 3)) + 0.05 * Math.abs(Math.sin(x * 11 + 1)) + 0.02 * Math.sin(x * 29));
    passe(L, 'Le ciel froid', [2, 0.1, 0, 0.05], 0.07, 3, (gc, f) => { const O = outils(f); for (let i = 0; i < 30; i++) O.nuee(gc, Math.random(), O.R(-0.06, 0.38), O.R(0.16, 0.4), O.R(0.05, 0.14), 40); O.fondu(gc, 0.36, 0.5); }, { flou: 0.012 });
    passe(L, 'Les sommets lointains', [0, 0.14, 2, 0.08], 0.045, 3, (gc, f) => { const O = outils(f); for (let i = 0; i < 260; i++) { const x = i / 259, y = pics(x, 0.8); if (y < 0.36) O.trait(gc, x, Math.max(y, 0.35) + O.R(0, 0.02), x, 0.56, 0.007, O.R(0.2, 0.55)); else O.trait(gc, x, y + O.R(-0.006, 0.006), x, 0.56, 0.007, O.R(0.2, 0.55)); } });
    passe(L, 'Les ombres des pentes', [0, 0.4, 2, 0.12, 7, 0.05], 0.04, 3, (gc, f) => { const O = outils(f); for (let i = 0; i < 70; i++) { const x = Math.random(), y = pics(x, 1.1) + O.R(0.02, 0.1); O.effile(gc, x, y, x + O.R(0.03, 0.08), y + O.R(0.06, 0.14), O.R(0.006, 0.016)); } O.creux(gc, (h) => { h.fillRect(0, 0.62, 1, 0.5); }); });
    passe(L, 'La neige du premier plan', [2, 0.1, 0, 0.05], 0.05, 2.6, (gc, f) => { const O = outils(f); for (let i = 0; i < 30; i++) O.nuee(gc, Math.random(), O.R(0.58, 1), O.R(0.12, 0.3), O.R(0.01, 0.03), 30, 0.05, 0.3); O.clairiere(gc, 0.9); });
    passe(L, 'Les roches', [7, 0.4, 0, 0.2], 0.012, 2.4, (gc, f) => { const O = outils(f); for (let i = 0; i < 26; i++) { const x = Math.random(), y = O.R(0.5, 0.95); if (S.zoneFleur(x * W, y * H, 16)) continue; O.ov(gc, x, y, O.R(0.004, 0.014), O.R(0.003, 0.007), O.R(-0.4, 0.4), O.R(0.4, 0.9)); } });
    passe(L, 'Le grain du froid', null, 0, 2, null, { apres: (F2) => { for (let i = 0; i < 22; i++) F2.sel(0.05 + Math.random() * 0.9, 0.3 + Math.random() * 0.3, { rayon: 1 + Math.random() * 1.6 }); } });
    return L;
  }
  const PASSES = {
    printemps: () => paysage(PAL.printemps), ete: () => paysage(PAL.ete), automne: () => paysage(PAL.automne), hiver: () => paysage(PAL.hiver),
    serre: () => paysage(PAL.serre), neige: () => paysage(PAL.neige), final: () => paysage(PAL.final), cratere,
    'traversee-1': () => vueDuCiel(CIEL_ETAPE['traversee-1']), 'traversee-2': () => vueDuCiel(CIEL_ETAPE['traversee-2']), 'traversee-3': () => vueDuCiel(CIEL_ETAPE['traversee-3']), 'traversee-4': () => vueDuCiel(CIEL_ETAPE['traversee-4']),
  };
  // vernis : ce que l'histoire ajoute sur la feuille sans la refaire
  const VERNIS = {
    ete: () => { const C = compo(), L = []; passe(L, 'L’été mûrit les champs', 'or', 0.035, 2.6, (gc, f) => champs(gc, outils(f), C, [0, 1], 0.6), { flou: 0.01 }); passe(L, 'Les feuillages foncent', 'pin', 0.02, 2.4, (gc, f) => coeurs(gc, outils(f), C, 0.7)); passe(L, 'Les coquelicots', null, 0, 2.4, null, { apres: (F2) => fleursPres(F2, PAL.ete.fleurs, 0.8) }); return L; },
    automne: () => { const C = compo(), L = []; passe(L, 'Les feuilles tournent', 'rouille', 0.03, 2.8, (gc, f) => feuillages(gc, outils(f), C, 0.42)); passe(L, 'La prairie roussit', [5, 0.22, 6, 0.05], 0.04, 3, (gc, f) => { const O = outils(f); for (let i = 0; i < 40; i++) O.nuee(gc, Math.random(), O.R(0.57, 1.02), O.R(0.12, 0.3), O.R(0.04, 0.1), 36, 0.05, 0.35); O.clairiere(gc, 0.75); }); passe(L, 'Feuilles mortes', null, 0, 2, null, { apres: (F2) => fleursPres(F2, PAL.automne.fleurs, 1.2) }); return L; },
    'faux-printemps': () => { const C = compo(), L = []; passe(L, 'Un faux printemps', null, 0, 3, null, { apres: (F2) => { fleursPres(F2, [['rose', 14], [CITRON, 7]], 1); fleursArbres(F2, C, 'rose', 30); } }); return L; },
    gel: () => { const L = []; passe(L, 'Le givre', 'ardoise', 0.1, 3.4, (gc, f) => { const O = outils(f); for (let i = 0; i < 40; i++) O.nuee(gc, Math.random(), O.R(0.56, 1.02), O.R(0.12, 0.3), O.R(0.04, 0.1), 36, 0.04, 0.3); }, { densite: 0.5 }); passe(L, 'Le sel du gel', null, 0, 2.5, null, { apres: (F2) => { for (let k = 0; k < 26; k++) F2.sel(0.03 + Math.random() * 0.94, 0.6 + Math.random() * 0.36, { rayon: 1 + Math.random() * 1.6 }); } }); return L; },
    pluie: () => { const L = []; passe(L, 'La pluie', null, 0, 3, null, { apres: (F2) => { F2.vaporiser(0.3, 0.2, { rayon: 0.18, eau: 0.5, charge: K('pluie'), pigment: 0.2 }); F2.vaporiser(0.72, 0.26, { rayon: 0.18, eau: 0.5, charge: K('pluie'), pigment: 0.2 }); F2.vaporiser(0.5, 0.75, { rayon: 0.2, eau: 0.4 }); } }); return L; },
    canicule: () => { const L = []; passe(L, 'La chaleur', 'orange', 0.045, 2.6, (gc, f) => { const O = outils(f); for (let i = 0; i < 30; i++) O.nuee(gc, Math.random(), O.R(0.3, 0.55), O.R(0.12, 0.3), O.R(0.02, 0.06), 36, 0.04, 0.3); }, { densite: 0.5 }); return L; },
    champ: () => { const L = []; passe(L, 'Un champ retrouvé', null, 0, 2.5, null, { apres: (F2) => { const p = scene.dernierChamp || { x: 0.5, y: 0.75 }; F2.goutte(p.x, p.y, 0.03, { eau: 0.7, pigment: 0.85, charge: K('crepuscule') }); F2.goutte(p.x + 0.02, p.y + 0.01, 0.018, { eau: 0.6, pigment: 0.9, charge: K('rose'), delai: 200 }); F2.goutte(p.x - 0.02, p.y + 0.008, 0.014, { eau: 0.6, pigment: 0.9, charge: K(CITRON), delai: 380 }); } }); return L; },
  };

  /* ───────── conduite de la feuille : repeindre (feuille neuve, l'ancienne se délave par-dessus) ou vernir ───────── */
  function cleDe(e) {
    if (!e) return 'printemps';
    if (e.fin || e.scene === 'epilogue' || e.peinture === 'printemps-final') return 'final';
    const sc = e.scene || 'prairie';
    if (sc === 'serre') return 'serre';
    if (sc === 'cratere' || sc === 'traversee-5') return 'cratere';
    if (sc === 'chambre-froide') return 'neige';
    if (/^traversee-[1-4]$/.test(sc)) return sc;
    if (e.saison === 'hiver') return 'hiver';
    return e.saison === 'printemps' ? 'printemps' : e.saison === 'ete' ? 'ete' : 'automne';
  }
  function lancer(passes, vitesse) {
    const k = vitesse || 1; for (const q of passes) q.duree = (q.duree || 3) * k;
    file.push(...passes); if (!partition || !partition.active) suivante();
  }
  function suivante() {
    if (!F || !file.length) { partition = null; return; }
    const lot = file.splice(0, file.length);
    try { partition = F.partition(lot, { fin: 1 }); } catch (x) { partition = null; }
    sechage = 12;
  }
  function instantane(delave) {
    if (!F || !cvAncien) return;
    try { F.avancer(0.0001, true); const c = cvAncien.getContext('2d'); cvAncien.width = cvAq.width; cvAncien.height = cvAq.height; c.drawImage(cvAq, 0, 0); } catch (x) { return; }
    const s = cvAncien.style; s.transition = 'none'; s.opacity = '1'; s.filter = 'none'; void cvAncien.offsetWidth;
    if (delave) { s.transition = 'filter 7s ease-out, opacity 14s cubic-bezier(.6,0,.9,1)'; s.filter = 'saturate(.12) brightness(1.18) contrast(.7)'; }
    else s.transition = 'opacity 9s cubic-bezier(.5,0,.9,1)';
    s.opacity = '0';
  }
  function repeindre(k, fondu, vitesse) {
    if (!F) { cle = k; return; }
    if (fondu) instantane(k === 'hiver' || k === 'serre');
    try { F.feuille({ papier: 'grain', graine: graineCompo }); } catch (x) { return; }
    file.length = 0; partition = null; vernis = 0; cle = k;
    lancer((PASSES[k] || PASSES.printemps)(), vitesse || (fondu ? 0.8 : 1));
  }
  function vernir(nom) {
    if (!F || !VERNIS[nom]) return;
    if (++vernis > 7 && !(partition && partition.active)) { repeindre(cle, true, 0.7); return; }
    lancer(VERNIS[nom](), 1);
  }
  function evaluer(neuf) {
    const e = RU.etat; if (!e) return; graineCompo = (e.graine || 3) % 100000;
    const k = cleDe(e); if (!neuf && k === cle) return;
    const ancienne = cle;
    if (neuf || !ancienne) { repeindre(k, false, 1); return; }
    if ((ancienne === 'printemps' && k === 'ete') || (ancienne === 'ete' && k === 'automne')) { cle = k; vernir(k); return; }
    repeindre(k, true);
  }
  const BASE = { printemps: 'printemps', ete: 'ete', automne: 'automne', delave: 'hiver', 'printemps-final': 'final' };
  function peindre(n) {
    const e = RU.etat; if (!e || e.horsLigne) return;   // les effets rejoués en silence (saut, reprise) ne repeignent pas
    if (VERNIS[n]) { if (n === 'champ' || cle && !/^traversee|cratere/.test(cle)) vernir(n); return; }
    let k = BASE[n];
    if (n === 'ruines') k = /^traversee-[1-4]$/.test(e.scene) ? e.scene : 'traversee-1';
    if (n === 'neige') k = e.scene === 'chambre-froide' || (e.drapeaux && e.drapeaux.voie === 'rester') ? 'neige' : 'cratere';
    if (k && k !== cle) repeindre(k, true);
  }

  /* ───────── lumière : le jour du jeu en produit sur la feuille et le papier plié ───────── */
  const LUM = [
    [-14, [58, 66, 124], [86, 94, 154], [118, 124, 170]],
    [-6, [116, 110, 170], [212, 150, 152], [168, 150, 172]],
    [0, [238, 198, 192], [255, 192, 152], [240, 206, 184]],
    [6, [255, 238, 222], [255, 226, 194], [255, 238, 218]],
    [16, [255, 255, 255], [255, 255, 255], [255, 255, 255]],
  ];
  function lumiere(alt) {
    let i = 0; while (i < LUM.length - 2 && alt > LUM[i + 1][0]) i++;
    const a = LUM[i], b = LUM[i + 1], t = cl((alt - a[0]) / (b[0] - a[0]), 0, 1), m = (k) => a[k].map((v, j) => Math.round(lerp(v, b[k][j], t)));
    return { haut: m(1), horizon: m(2), sol: m(3), nuit: cl((-alt - 2) / 10, 0, 1), crepuscule: cl(1 - Math.abs(alt - 1) / 9, 0, 1) };
  }
  const rgb = (c) => 'rgb(' + c.join(',') + ')';
  // la lune vient du moteur, à l'heure du ciel ; relue quatre fois par seconde au plus
  function lune(e) {
    const k = Math.round(e.temps * 4); if (scene.lune.k === k) return scene.lune;
    const r = RU.lune() || { az: 0, alt: -90, fr: 0, croissante: true }; r.k = k; scene.lune = r; return r;
  }
  // Le temps qu'il fait À L'ÉCRAN : le moteur tire la météo toutes les demi-journées du jeu (5 à 7 s), trop vite pour l'œil et pour un vol. La scène
  // garde ce qu'elle montre une demi-minute, puis relève le tirage en cours : les proportions restent, l'économie lit toujours E.meteo.
  const METEO_S = 28;
  function suivreMeteo(e, dt) {
    if (scene.meteoDe !== e) { scene.meteoDe = e; scene.meteo = e.meteo || 'beau'; scene.meteoT = METEO_S; }
    scene.meteoT -= dt; if (scene.meteoT <= 0) { scene.meteo = e.meteo || 'beau'; scene.meteoT = METEO_S; }
    if (e.fin || (e.choixEnCours && e.choixEnCours.mode === 'attente')) scene.meteo = 'beau';   // la Dernière Fleur a droit à une aube claire
    S.meteo = scene.meteo;
  }
  function imposerMeteo(m) { scene.meteo = S.meteo = m; scene.meteoT = METEO_S; }

  /* ───────── dessin du monde en papier plié ───────── */
  function spriteBouton(e) {
    if (e.acte === 3 && ((e.choixEnCours && e.choixEnCours.id === 'derniere-fleur') || e.choixFaits['derniere-fleur'] || e.drapeaux.fleur || e.scene === 'serre' || e.scene === 'epilogue')) {
      if (e.drapeaux.fleur === 'cueillie') return ['pulsatille', 8]; if (e.drapeaux.fleur === 'epargnee') return ['pulsatille', e.fin ? 7 : 6];
      return ['pulsatille', e.choixEnCours ? 3 : 4];
    }
    const ligne = e.saison === 'printemps' ? 0 : e.saison === 'ete' ? (e.jour % 180 > 40 ? 2 : 1) : e.saison === 'automne' ? 4 : (e.acte >= 2 ? 3 : 4);
    const cols = { ferme: 0, demi: 1, ouvert: 2, givre: 4 }, col = cols[e.bouton] != null ? cols[e.bouton] : 2;
    return ['bouton', ligne * 6 + (e.bouton === 'graines' ? 5 : col)];
  }
  // ombre douce posée sur le sol, portée à l'opposé du soleil (le soleil est devant nous, au sud : les ombres viennent vers le bas)
  function ombre(c, x, y, rx, ry, sol, k) {
    const jour = cl((sol.alt + 2) / 10, 0, 1), long = 1 + cl((25 - sol.alt) / 25, 0, 1) * 0.9, sx = cl((sol.az - AZ0) / AZL, 0, 1) * W, dx = cl((x - sx) / W, -1, 1) * rx * 0.9 * long;
    c.save(); c.globalAlpha = (k || 0.26) * (0.35 + 0.65 * jour); const gr = c.createRadialGradient(x + dx, y + ry * 0.4, 1, x + dx, y + ry * 0.4, rx * long);
    gr.addColorStop(0, 'rgba(58,40,28,.9)'); gr.addColorStop(0.55, 'rgba(58,40,28,.45)'); gr.addColorStop(1, 'rgba(58,40,28,0)');
    c.fillStyle = gr; c.translate(x + dx, y + ry * 0.4); c.scale(1, ry / (rx * long)); c.translate(-(x + dx), -(y + ry * 0.4)); c.beginPath(); c.arc(x + dx, y + ry * 0.4, rx * long, 0, TAU); c.fill(); c.restore();
  }
  /* ───────── ce qui touche le sol : ombre portée par le soleil du ciel, ombre de contact, pierres et herbes au pied ───────── */
  // direction et longueur de l'ombre d'un objet de hauteur 1 (le panorama regarde le sud : le soleil de midi ramène les ombres vers nous)
  function porte(sol) {
    const alt = Math.max(sol.alt, 5) * Math.PI / 180, L = Math.min(2.3, 1 / Math.tan(alt)), az = sol.az * Math.PI / 180, k = cl((sol.alt + 1) / 9, 0, 1);
    return { dx: Math.sin(az) * L, dy: -Math.cos(az) * L * 0.42, k: k * k * (3 - 2 * k) * (S.meteo === 'pluie' ? 0.2 : S.meteo === 'gel' ? 0.7 : 1) };
  }
  function enveloppe(P) {   // enveloppe convexe (chaîne monotone)
    const q = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), demi = (l) => { const h = []; for (const p of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    return demi(q).concat(demi(q.reverse()));
  }
  // polygone au bord fondu : douze aplats très légers, du plus petit au plus grand (aucun filtre, rien à garder en mémoire)
  function flou(c, P, coul, a, bord) {
    let gx = 0, gy = 0, rx = 1, ry = 1; for (const p of P) { gx += p[0] / P.length; gy += p[1] / P.length; } for (const p of P) { rx = Math.max(rx, Math.abs(p[0] - gx)); ry = Math.max(ry, Math.abs(p[1] - gy)); }
    c.save(); c.fillStyle = coul; const n = 12, b = Math.min(bord, ry * 0.9), al = 1 - Math.pow(1 - a, 1 / n);
    for (let i = 0; i < n; i++) { const d = b * (2 * (i + 0.5) / n - 1), sx = 1 + d / rx, sy = 1 + d / ry; c.globalAlpha = al; c.beginPath(); P.forEach((p, j) => { const x = gx + (p[0] - gx) * sx, y = gy + (p[1] - gy) * sy; if (j) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.fill(); }
    c.restore();
  }
  // les appuis de chaque ruche de la planche, en fraction de sa case : coin avant, pied gauche, pied droit
  const APPUIS = { 0: [0.545, 0.98, 0.13, 0.915, 0.885, 0.785], 1: [0.53, 0.98, 0.14, 0.92, 0.87, 0.8], 2: [0.55, 0.98, 0.14, 0.915, 0.885, 0.81], 3: [0.51, 0.98, 0.145, 0.9, 0.875, 0.78], 4: [0.51, 0.98, 0.1, 0.905, 0.875, 0.78], 7: [0.58, 0.975, 0.205, 0.905, 0.85, 0.755], 11: [0.495, 0.98, 0.03, 0.8, 0.975, 0.775] };
  const HERBE = { printemps: ['#6f8d4c', '#8aa45a', '#5a7741', '#9db26a'], final: ['#6f8d4c', '#8aa45a', '#5a7741', '#9db26a'], ete: ['#7f8a48', '#9a9450', '#66763d', '#b0a35c'], automne: ['#94803f', '#a8904c', '#7c6c38', '#8b8a4a'], hiver: ['#8b9670', '#a39f79', '#75805f', '#b1a987'], serre: ['#8b9670', '#a39f79', '#75805f', '#b1a987'], neige: ['#9a9384', '#b7b1a2', '#857e70', '#c8c4b8'] };
  const brins = (() => { const r = alea(4021); return Array.from({ length: 96 }, () => ({ u: r(), v: r(), h: 0.45 + 0.55 * r(), p: (r() - 0.5) * 1.1, c: (r() * 4) | 0, w: 0.8 + r() * 0.6, ph: r() * 6.3 })); })();
  // une touffe d'herbe pliée au pied d'un objet : des brins effilés, couchés de quelques degrés, que le vent remue à peine
  function touffe(c, x, y, larg, haut, n, t, dep) {
    const pal = HERBE[cle] || HERBE.printemps, vent = S.meteo === 'vent' ? 2.6 : 1;
    for (let i = 0; i < n; i++) {
      const b = brins[(dep + i) % 96], X = x + (b.u - 0.5) * larg, Y = y + (b.v - 0.5) * haut * 0.22, h = haut * b.h, w = b.w * (0.5 + haut * 0.045), tx = X + b.p * h * 0.6 + Math.sin(t * 1.5 + b.ph + X * 0.03) * h * 0.05 * vent;
      c.fillStyle = pal[b.c]; c.beginPath(); c.moveTo(X - w, Y); c.quadraticCurveTo(X - w * 0.3 + b.p * h * 0.12, Y - h * 0.6, tx, Y - h); c.quadraticCurveTo(X + w * 0.8 + b.p * h * 0.12, Y - h * 0.55, X + w, Y); c.fill();
    }
  }
  // une pierre plate en papier plié : le dessus clair, deux facettes d'ombre
  function pierre(c, x, y, l, i) {
    const s = i % 2 ? -1 : 1, q = l * 0.5, P = (a, b) => [x + s * a * q, y + b * q], poly = (co, pts) => { c.fillStyle = co; c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); };
    const A = P(-1, 0.02), B = P(-0.55, -0.24), C = P(0.4, -0.27), D2 = P(1, -0.02), E2 = P(0.62, 0.16), F2 = P(-0.5, 0.2), G2 = P(-0.42, 0.46), H2 = P(0.55, 0.42), I2 = P(0.98, 0.22), J2 = P(-0.94, 0.26);
    poly('#8d8272', [A, F2, G2, J2]); poly('#7a7062', [F2, E2, H2, G2]); poly('#9a8f7e', [E2, D2, I2, H2]); poly('#c3b8a3', [A, B, C, D2, E2, F2]); poly('#d2c8b4', [B, C, E2]);
  }
  // pose un objet de la planche « ruche » sur le sol : ombre portée, contact, pierres, l'objet, puis l'herbe qui monte devant lui
  function poser(c, idx, x, y, hs, sol, t, o) {
    const r = RUSP.rect('ruche', idx) || [0, 0, 100, 100], w = hs * r[2] / r[3], A = APPUIS[idx] || APPUIS[0], X = (u) => x + (u - 0.5) * w, Y = (v) => y - (1 - v) * hs;
    const av = [X(A[0]), Y(A[1])], ga = [X(A[2]), Y(A[3])], dr = [X(A[4]), Y(A[5])], fo = [ga[0] + dr[0] - av[0], ga[1] + dr[1] - av[1]], base = [av, ga, fo, dr], p = porte(sol), z = hs * (o.haut || 0.66);
    if (p.k > 0.01) flou(c, enveloppe(base.concat(base.map((q) => [q[0] + p.dx * z, q[1] + p.dy * z]))), 'rgb(38,44,66)', (o.ombre || 0.32) * p.k, hs * (0.07 + 0.03 * Math.min(2, Math.hypot(p.dx, p.dy))));
    const cx = (av[0] + fo[0]) / 2, cy = (av[1] + fo[1]) / 2;
    flou(c, base.map((q) => [cx + (q[0] - cx) * 1.04, cy + (q[1] - cy) * 1.02 + hs * 0.012]), 'rgb(38,32,28)', 0.62, hs * 0.05);
    if (o.pierres) { pierre(c, dr[0] - w * 0.045, dr[1] + hs * 0.004, w * 0.17, 1); pierre(c, ga[0] + w * 0.045, ga[1] + hs * 0.006, w * 0.18, 0); pierre(c, av[0] - w * 0.005, av[1] + hs * 0.006, w * 0.2, 1); }
    RUSP.dessiner(c, 'ruche', idx, x, y, hs, { ancre: 'bas' });
    const L = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], hb = hs * 0.13;
    [[ga, av, 0.02, 9, 0.75], [ga, av, 0.33, 7, 0.55], [ga, av, 0.66, 8, 0.6], [av, dr, 0.02, 12, 0.95], [av, dr, 0.36, 8, 0.7], [av, dr, 0.68, 8, 0.8], [av, dr, 1, 9, 0.9]].forEach(([a, b, k, n, h], i) => { const q = L(a, b, k); touffe(c, q[0], q[1] + hs * 0.045, w * 0.2, hb * h, cle === 'neige' ? Math.ceil(n * 0.4) : n, t, i * 13); });
    if (cle === 'neige') for (let i = 0; i < 7; i++) { const q = i < 4 ? L(ga, av, i / 3) : L(av, dr, (i - 3) / 3); c.fillStyle = 'rgba(250,251,253,' + (0.75 + (i % 3) * 0.08) + ')'; c.beginPath(); c.ellipse(q[0], q[1] + hs * 0.035, w * (0.09 + (i % 3) * 0.02), hs * 0.026, 0, 0, TAU); c.fill(); }
  }
  // l'ombre d'un arbre peint : le houppier couché sur le pré, qui tourne avec le soleil du ciel
  function ombreArbre(c, tr, sol, nu) {
    const p = porte(sol); if (p.k < 0.02) return; const m = Math.min(W, H), x = tr.x * W, y = tr.y * H, h = tr.h * 0.72 * H, r = tr.r * m * 1.05, a = p.k * (nu ? 0.1 : 0.2), L = Math.hypot(p.dx, p.dy / 0.42);
    const X = x + p.dx * h, Y = Math.max(y + p.dy * h, H * 0.57); c.save(); c.globalAlpha = a; const gt = c.createLinearGradient(x, y, X, Y); gt.addColorStop(0, 'rgba(38,44,66,.75)'); gt.addColorStop(0.8, 'rgba(38,44,66,0)'); c.strokeStyle = gt; for (let i = 1; i < 4; i++) { c.lineWidth = r * 0.07 * i; c.globalAlpha = a * 0.5; c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke(); } c.globalAlpha = a;
    c.translate(X, Y); c.rotate(Math.atan2(p.dy, p.dx)); c.scale(1 + 0.35 * Math.min(1.6, L), 0.42 + 0.3 * Math.abs(Math.sin(Math.atan2(p.dy, p.dx)))); const gr = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.15); gr.addColorStop(0, 'rgba(38,44,66,1)'); gr.addColorStop(0.62, 'rgba(38,44,66,.75)'); gr.addColorStop(1, 'rgba(38,44,66,0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, r * 1.15, 0, TAU); c.fill(); c.restore();
  }
  // le pied d'une fleur : contact, petite ombre portée, quelques brins (les vols dessinent les fleurs du pré avec S.pied)
  S.pied = (c, x, y, larg, haut, t, n, graine) => {
    const p = porte(RU.soleil()); c.save(); c.fillStyle = 'rgb(40,38,36)'; c.globalAlpha = 0.3; c.beginPath(); c.ellipse(x, y + 0.5, larg * 0.5, larg * 0.16, 0, 0, TAU); c.fill();
    if (p.k > 0.02) {   // une tache allongée du pied vers la tête, plus dense près de la tige
      const q = Math.min(1, 1.5 / Math.hypot(p.dx, p.dy)), vx = p.dx * haut * q, vy = p.dy * haut * q, d = Math.hypot(vx, vy) || 1; c.globalAlpha = 0.24 * p.k; c.translate(x + vx * 0.56, y + vy * 0.56); c.rotate(Math.atan2(vy, vx)); c.scale(1, Math.min(1, larg * 0.32 / (d * 0.6)));
      const gr = c.createRadialGradient(d * 0.18, 0, 0, 0, 0, d * 0.6); gr.addColorStop(0, 'rgba(38,44,66,1)'); gr.addColorStop(0.5, 'rgba(38,44,66,.55)'); gr.addColorStop(1, 'rgba(38,44,66,0)'); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, d * 0.6, 0, TAU); c.fill();
    }
    c.restore();
  };
  S.touffe = touffe;
  function dessinerTuiles(c, e, t, dt, sol) {
    const liste = TUILES[e.scene] || TUILES['traversee-1'];
    if (scene.tuileCle !== e.scene) { scene.tuileCle = e.scene; scene.tuiles = []; for (let i = 0; i < 6; i++) scene.tuiles.push(nouvelleTuile(liste, i / 6)); }
    scene.tuileT -= dt; if (scene.tuileT <= 0) { scene.tuileT = 5 + Math.random() * 4; scene.tuiles.push(nouvelleTuile(liste, 0)); }
    scene.tuiles = scene.tuiles.filter((q) => q.z < 1);
    scene.tuiles.sort((a, b) => a.z - b.z);
    for (const q of scene.tuiles) {
      q.z += dt / 46; const v = 0.3 + 0.75 * q.z ** 2.2, x = (0.5 + q.cote * q.off * ((v - 0.22) / 0.78)) * W, y = v * H, s = Math.min(150, W * lerp(0.05, 0.3, q.z ** 1.4));
      const a = cl(q.z / 0.08, 0, 1) * cl((0.86 - q.z) / 0.14, 0, 1); if (a <= 0.01 || S.zoneFleur(x, y, s * 0.3)) continue;
      c.save(); c.globalAlpha = a; ombre(c, x, y, s * 0.45, s * 0.1, sol, 0.18); RUSP.dessiner(c, 'monde', q.i, x, y, s, { ancre: 'bas', largeur: s }); c.restore();
    }
  }
  function nouvelleTuile(liste, z) { scene.tuileI++; return { i: liste[scene.tuileI % liste.length], z, cote: scene.tuileI % 2 ? 1 : -1, off: 0.28 + Math.random() * 0.4 }; }
  const hautCiel = () => (cle && /^traversee/.test(cle) ? 0.3 : 0.47);
  // le soleil bas passe derrière les houppiers peints : on ne garde de lui que des éclats entre les feuilles
  function derriere(c, C, sx, sy, s) {
    const nu = /hiver|neige|serre/.test(cle || ''), m = Math.min(W, H);
    for (let i = 0; i < 2; i++) { const tr = C.arbres[i], x = (tr.x + tr.pen) * W, y = (tr.y - tr.h * 0.72) * H, r = tr.r * m * 1.12; if (Math.hypot(sx - x, sy - y) > r + s) continue;
      c.save(); c.globalCompositeOperation = 'destination-out'; const gr = c.createRadialGradient(x, y, r * 0.35, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,' + (nu ? 0.3 : 0.78) + ')'); gr.addColorStop(0.7, 'rgba(0,0,0,' + (nu ? 0.2 : 0.6) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); }
  }
  function dessinerFond(c, e, t, dt) {
    const sol = RU.soleil(), sc = e.scene || 'prairie', C = compo();
    // le soleil d'origami est posé dans le ciel du monde : il passe derrière la serre, la ruche, les collines (son halo, lui, est au-dessus)
    if (sol.alt > -3) { const ciel = hautCiel(), sx = cl((sol.az - AZ0) / AZL, 0.02, 0.98) * W, sy = H * ciel - cl(sol.alt, -4, 70) / 70 * H * (ciel - 0.08), s = Math.min(36, W * 0.085); c.save(); c.beginPath(); c.rect(0, 0, W, H * (ciel + 0.01)); c.clip(); RUSP.dessiner(c, 'structures', 12, sx, sy, s, { rot: t * 0.05, alpha: cl((sol.alt + 3) / 8, 0, 1) }); c.restore(); if (!/^traversee|cratere/.test(cle || '')) derriere(c, C, sx, sy, s); }
    // nuages de papier : deux ou trois, hauts et lents, plus nombreux quand il pleut
    const nbN = S.meteo === 'pluie' ? 4 : S.meteo === 'vent' ? 3 : 2;
    for (let i = 0; i < scene.nuages.length; i++) { const n = scene.nuages[i]; n.x += n.v * dt * (S.meteo === 'vent' ? 3 : 1); if (n.x > W + 60) n.x = -60; if (i < nbN && !/^traversee|cratere/.test(cle || '')) RUSP.dessiner(c, 'structures', 14, n.x, n.y * H, n.h, { alpha: S.meteo === 'pluie' ? 0.92 : 0.82 }); }
    if (/^traversee-[1-4]$/.test(sc)) { dessinerTuiles(c, e, t, dt, sol); return; }
    if (cle === 'cratere') {
      const s1 = Math.min(W * 0.3, 170); ombre(c, W * 0.34, H * 0.62, s1 * 0.45, s1 * 0.08, sol, 0.2); RUSP.dessiner(c, 'monde', 18, W * 0.34, H * 0.62, s1, { ancre: 'bas', largeur: s1 });
      RUSP.dessiner(c, 'monde', 19, W * 0.66, H * 0.5, s1 * 0.38, { ancre: 'bas', largeur: s1 * 0.38, alpha: 0.9 }); RUSP.dessiner(c, 'monde', 20, W * 0.84, H * 0.6, s1 * 0.5, { ancre: 'bas', largeur: s1 * 0.5 });
      return;
    }
    // au loin, ce qui reste des humains : une maison crevée sur la colline, un rucher abandonné
    if (e.acte >= 2 && cle !== 'final') {
      const x1 = 0.33, s1 = Math.min(W * 0.085, 54); RUSP.dessiner(c, 'monde', 10, x1 * W, (C.colline(x1) + 0.012) * H, s1, { ancre: 'bas', largeur: s1, alpha: 0.92 });
      const x2 = 0.95, s2 = Math.min(W * 0.1, 60); RUSP.dessiner(c, 'ruche', 9, x2 * W, (C.colline(x2) + 0.018) * H, s2 * 0.32, { ancre: 'bas', alpha: 0.85 });
    }
    // la ruche (ou la serre) posée sur son sol, avec son ombre
    const h = S.hive;
    if (sc === 'serre') { const hs = h.h * 1.75; ombreArbre(c, C.arbres[0], sol, true); poser(c, 11, h.x - W * 0.02, h.y + 2, hs, sol, t, { ombre: 0.2, haut: 0.6 }); }
    else {
      // 2 : le carnet de l'apiculteur oublié sur le toit (on peut le toucher) ; 1 : la hausse posée ; 3 : l'hiver qui grise ; 7 : le givre ; 4 : l'abandon
      let hi = e.saison === 'hiver' ? 3 : 2; if (sc === 'chambre-froide' || sc === 'siege' || cle === 'neige') hi = 7; if (e.vieux === 'mort' && e.acte >= 3 && sc !== 'siege' && cle !== 'neige') hi = 4;
      if (hi === 2 && e.achats && (e.achats.hausse || 0) > 0) hi = 1;
      const nu = /hiver|neige/.test(cle || ''); ombreArbre(c, C.arbres[0], sol, nu); ombreArbre(c, C.arbres[1], sol, nu); poser(c, hi, h.x, h.y + 2, h.hs, sol, t, { pierres: true });
    }
    // champs secrets trouvés : des fleurs d'origami qui se déplient
    for (const id of e.champs || []) { const chp = ((RU.donnees.cache || {}).champs || []).find((x) => x.id === id); if (!chp) continue; const p = S.vers(chp.angle, chp.distance); const k = cl((e.temps - (scene['ch' + id] || (scene['ch' + id] = e.temps))) / 2.5, 0, 1); for (let i = 0; i < 6; i++) RUSP.dessiner(c, 'fleurs', 15, p.x + (i - 2.5) * 7, p.y + ((i * 7) % 5) - 3, 22 * k * S.ech(p.y), { ancre: 'bas', rot: Math.sin(t + i) * 0.05 }); }
    // la neige ne tombe que là où il fait vraiment froid (l'hiver tiède ne neige pas)
    if (cle === 'neige') for (const f of scene.flocons) { f.y += f.v * dt; f.x += Math.sin(t + f.p) * 18 * dt; if (f.y > H) { f.y = -5; f.x = Math.random() * W; } RUSP.dessiner(c, 'structures', 16, f.x, f.y, 5 + f.p % 5, { alpha: 0.85, rot: t * 0.6 + f.p }); }
    // aigrettes de pissenlit portées par l'air, au printemps et en été ; l'hiver tiède en garde quelques-unes, désorientées
    if (/printemps|ete|final|hiver/.test(cle || '') && sol.alt > 0) {
      const n = cle === 'hiver' ? 2 : 5;
      for (let i = 0; i < n; i++) { const a = scene.aigrettes[i]; a.x += (a.v + Math.sin(t * 0.7 + a.p) * 6) * dt * (S.meteo === 'vent' ? 3 : 1); a.y += Math.sin(t * 0.9 + a.p) * 6 * dt - 1.5 * dt; if (a.x > W + 20 || a.y < -20) { a.x = -10; a.y = H * (0.3 + Math.random() * 0.45); } RUSP.dessiner(c, 'structures', 25, a.x, a.y, 9 * S.ech(a.y), { rot: Math.sin(t + a.p) * 0.4 - 0.3, alpha: 0.9 }); }
    }
  }
  function dessinerBouton(c, e, t) {
    const [pl, idx] = spriteBouton(e), b = S.bouton, k = 1 + brillance * 0.12 + Math.sin(t * 1.4) * 0.015, hgt = b.r * 2.1 * k, sw = Math.sin(t * 1.1) * 0.025;
    const pre = !/^traversee|cratere/.test(cle || ''); if (pre) S.pied(c, b.x, b.y + b.r * 0.89, b.r * 0.62, b.r * 1.3, t); else ombre(c, b.x, b.y + b.r * 0.84, b.r * 0.62, b.r * 0.12, RU.soleil(), 0.3);
    RUSP.dessiner(c, pl, idx, b.x, b.y + b.r * 0.9, hgt, { ancre: 'bas', rot: sw + brillance * 0.03 });
    if (pre) { touffe(c, b.x - b.r * 0.1, b.y + b.r * 0.97, b.r * 0.75, b.r * 0.3, cle === 'neige' ? 5 : 13, t, 5); touffe(c, b.x + b.r * 0.12, b.y + b.r * 1.0, b.r * 0.5, b.r * 0.2, cle === 'neige' ? 3 : 9, t, 41); }
  }
  function dessinerRosette(c, e) {
    const r = S.rosette, d = (((e.jour - 1) % 360) + 360) % 360; c.save(); c.translate(r.x, r.y);
    c.fillStyle = 'rgba(244,236,216,.72)'; c.shadowColor = 'rgba(60,40,10,.3)'; c.shadowBlur = 6; c.beginPath(); c.arc(0, 0, r.r + 3, 0, TAU); c.fill(); c.shadowColor = 'transparent';
    RUSP.dessiner(c, 'interface', 7, 0, 0, r.r * 2, { rot: (d / 360) * TAU });
    RUSP.dessiner(c, 'interface', 8, 0, 0, r.r * 1.18, { rot: ((d - (e.sigma || 0)) / 360) * TAU });
    c.strokeStyle = '#c8452c'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -r.r - 3); c.lineTo(0, -r.r + 7); c.stroke(); c.restore();
  }
  // les étoiles sont au-dessus de la teinte : on retire celles que la ruche, le grand arbre ou un nuage de papier cachent
  function cachee(x, y) {
    if (!/^traversee|cratere/.test(cle || '')) { const h = S.hive; if (Math.abs(x - h.x) < h.hs * 0.62 && y > h.y - h.hs * 1.04) return true; if (Math.hypot(x - S.arbre.x, y - S.arbre.y) < S.arbre.r * 0.95) return true; }
    for (const n of scene.nuages) if (Math.abs(x - n.x) < n.h * 0.95 && Math.abs(y - n.y * H) < n.h * 0.55) return true;
    return false;
  }
  // le ciel qui éclaire : soleil d'origami, lune à sa vraie phase, étoiles de papier ; au-dessus de la teinte, ils restent lumineux
  function dessinerCiel(c, e, t, lum) {
    const sol = RU.soleil(), ciel = hautCiel();
    if (lum.nuit > 0.02) for (const s of scene.etoiles) { if (s.v > ciel - 0.04 || cachee(s.u * W, s.v * H)) continue; const a = lum.nuit * (0.55 + 0.45 * Math.sin(t * s.w + s.p)); c.globalAlpha = a; c.fillStyle = '#fff6dc'; const x = s.u * W, y = s.v * H, r = s.r; c.beginPath(); c.moveTo(x, y - r * 2); c.lineTo(x + r * 0.5, y - r * 0.5); c.lineTo(x + r * 2, y); c.lineTo(x + r * 0.5, y + r * 0.5); c.lineTo(x, y + r * 2); c.lineTo(x - r * 0.5, y + r * 0.5); c.lineTo(x - r * 2, y); c.lineTo(x - r * 0.5, y - r * 0.5); c.fill(); }
    c.globalAlpha = 1;
    if (sol.alt > -3) {
      const sx = cl((sol.az - AZ0) / AZL, 0.02, 0.98) * W, sy = H * ciel - cl(sol.alt, -4, 70) / 70 * H * (ciel - 0.08), s = Math.min(36, W * 0.085);
      const a = cl((sol.alt + 3) / 8, 0, 1), gl = c.createRadialGradient(sx, sy, 2, sx, sy, s * 3.2); gl.addColorStop(0, 'rgba(255,222,140,' + 0.5 * a + ')'); gl.addColorStop(1, 'rgba(255,214,120,0)');
      c.globalCompositeOperation = 'screen'; c.fillStyle = gl; c.fillRect(sx - s * 3.2, sy - s * 3.2, s * 6.4, s * 6.4); c.globalCompositeOperation = 'source-over';
    }
    c.save(); c.beginPath(); c.rect(0, 0, W, H * (ciel + 0.01)); c.clip(); const L = lune(e);
    if (L.alt > 0 && lum.nuit > 0.05 && L.fr > 0.03 && L.az > 62 && L.az < 298) {
      const mx = cl((L.az - AZ0) / AZL, 0.03, 0.97) * W, my = H * ciel - cl(L.alt, 2, 70) / 70 * H * (ciel - 0.08), r = Math.min(13, W * 0.03), a = cl(lum.nuit * 1.4, 0, 1);
      c.globalAlpha = a; const hl = c.createRadialGradient(mx, my, r, mx, my, r * 4); hl.addColorStop(0, 'rgba(255,246,214,' + 0.25 * L.fr + ')'); hl.addColorStop(1, 'rgba(255,246,214,0)'); c.fillStyle = hl; c.fillRect(mx - r * 4, my - r * 4, r * 8, r * 8);
      c.translate(mx, my); c.rotate(-0.35); if (!L.croissante) c.scale(-1, 1);
      c.fillStyle = 'rgba(70,80,130,.35)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      const q = 1 - 2 * L.fr; c.fillStyle = '#f6edd2'; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); c.ellipse(0, 0, Math.abs(q) * r + 0.01, r, 0, Math.PI / 2, -Math.PI / 2, q > 0); c.fill();
      // les plis du papier : trois facettes à peine marquées
      c.strokeStyle = 'rgba(150,130,90,.35)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(r * 0.2, -r * 0.9); c.lineTo(r * 0.45, r * 0.1); c.lineTo(r * 0.15, r * 0.92); c.moveTo(r * 0.45, r * 0.1); c.lineTo(r * 0.95, 0); c.stroke();
    }
    c.restore(); c.globalAlpha = 1;
  }

  /* ───────── boucle ───────── */
  // Le peintre ne retient pas les abeilles : la feuille n'avance que lorsque la carte graphique a fini le coup de pinceau précédent, et jamais plus de
  // 60 % du temps. Le coût est celui de la carte, mesuré par une clôture (pas la durée d'image) ; une feuille lente se peint à 8 ou 10 images par
  // seconde sans que les vols en pâtissent. Une clôture qui ne répond pas est abandonnée au bout d'une seconde.
  function mener(dt) {
    const m = F.moteur, gl = m.gl, t = performance.now(); gpu.attente = Math.min(0.5, gpu.attente + dt);
    if (gpu.cloture || t - gpu.t < gpu.cout * 1.65) return;
    const s0 = m.simTime; m.opts.pasParImage = gpu.cout < 9 ? 2 : 1;
    try { F.avancer(gpu.attente, true); } catch (x) { return; }
    gpu.attente = 0; gpu.t = t; sechage -= (m.simTime - s0) / 27;
    if (!gl.fenceSync) return; gpu.cloture = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    const lire = () => {
      if (!gpu.cloture) return; const d = performance.now() - gpu.t; let r = gl.WAIT_FAILED; try { r = gl.clientWaitSync(gpu.cloture, 0, 0); } catch (x) { /* contexte perdu */ }
      if (r === gl.TIMEOUT_EXPIRED && d < 1000) { setTimeout(lire, 3); return; }
      try { gl.deleteSync(gpu.cloture); } catch (x) { /* */ } gpu.cloture = null; gpu.cout = gpu.cout ? lerp(gpu.cout, Math.min(d, 400), 0.3) : Math.min(d, 60);
    };
    setTimeout(lire, 1);
  }
  function boucle(ts) {
    requestAnimationFrame(boucle); if (!c2) return; const dt = cl((ts - dernier) / 1000 || 0.016, 0.001, 0.5); dernier = ts; const t = (ts - t0) / 1000;   // temps réel jusqu'à 500 ms par image
    const e = RU.etat; if (!e) return; if (qual) qual.image();
    if (!S.W) geometrie();
    suivreMeteo(e, dt);
    // la feuille ne travaille que pendant que le peintre peint, puis pendant qu'elle sèche ; ensuite elle se fige
    if (F) {
      if ((!partition || !partition.active) && file.length) suivante();
      if (partition && partition.active) { partition.update(dt); sechage = 12; sechageReel = 30; }
      if (sechage > 0 && !document.hidden) { mener(dt); sechageReel -= dt; if (sechageReel <= 0) sechage = 0; }
    }
    brillance = Math.max(0, brillance - dt * 3);
    const sol = RU.soleil(), lum = lumiere(sol.alt);
    const txt = 'linear-gradient(180deg,' + rgb(lum.haut) + ' 0%,' + rgb(lum.horizon) + ' 47%,' + rgb(lum.sol) + ' 60%,' + rgb(lum.sol.map((v) => Math.round(lerp(v, 255, 0.28)))) + ' 100%)';
    const sombre = lum.nuit > 0.25; if (sombre !== scene.sombre) { scene.sombre = sombre; cvSp.parentNode.classList.toggle('nuit', sombre); }
    if (txt !== teinteTxt) { teinteTxt = txt; teinte.style.background = txt; }
    c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, W, H);
    dessinerFond(c2, e, t, dt); for (let n = Math.max(1, Math.ceil(dt / 0.034)), i = 0; i < n; i++) V.maj(dt / n, t); V.dessiner(c2, t); dessinerBouton(c2, e, t);
    ch.setTransform(dpr, 0, 0, dpr, 0, 0); ch.clearRect(0, 0, W, H);
    dessinerCiel(ch, e, t, lum); V.dessinerHaut(ch, t); dessinerRosette(ch, e);
  }

  /* ───────── interactions et événements ───────── */
  function toucher(ev) {
    const r = cvSp.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    const h = S.hive; if (Math.abs(x - h.x) < h.h * 0.5 && y > h.y - h.h * 1.18 && y < h.y - h.h * 0.75) { RU.toucher('carnet'); V.clic(x, y); return; }
    V.clic(x, y); viser(x, y);
  }
  // un doigt là où la dernière danse envoyait les recrues ; la fleur-bouton passe aussi par ici, car en portrait elle recouvre un des champs
  function viser(x, y) { const q = S.depuis(x, y); if (!q || !RU.toucherPaysage(q.az, q.dist)) return false; scene.dernierChamp = { x: x / W, y: y / H }; return true; }
  function brancher() {
    RU.on('peindre', (n) => { if (!RU.etat.horsLigne && (n === 'pluie' || n === 'canicule' || n === 'gel')) imposerMeteo(n); peindre(n); });
    const suivre = () => { if (!RU.etat.horsLigne) evaluer(false); };
    RU.on('saison', suivre); RU.on('scene', suivre); RU.on('acte', suivre); RU.on('fin', suivre);
    RU.on('danse', (d) => V.danse(d));
    RU.on('son', (n) => { if (n === 'frelon') V.evt('frelon'); if (n === 'pluie') imposerMeteo('pluie'); if (n === 'stop' && RU.etat.danse) V.danse({ genre: 'stop', az: 180, dist: 0.5, duree: 4 }); });
    RU.on('evenement', (ev) => { if (/humain/.test(ev.id)) V.evt('humain'); if (/frelon/.test(ev.id)) V.evt('frelon'); });
    RU.on('essaimage', () => V.evt('essaimage'));
    RU.on('clic', () => { brillance = 1; });
    RU.on('nouvelle', () => { compoCache = null; scene.tuileCle = null; evaluer(true); });
    RU.on('saut', () => { scene.tuileCle = null; setTimeout(() => evaluer(true), 0); });
  }
  function init() {
    cvAq = document.getElementById('ru-aq'); cvSp = document.getElementById('ru-sp'); boutonEl = document.getElementById('ru-fleur'); c2 = cvSp.getContext('2d');
    cvAncien = document.createElement('canvas'); cvAncien.id = 'ru-aq-ancien'; cvAq.parentNode.insertBefore(cvAncien, cvAq.nextSibling); cvAncien.style.opacity = '0';
    teinte = document.createElement('div'); teinte.id = 'ru-teinte'; cvSp.parentNode.insertBefore(teinte, cvSp.nextSibling);
    cvHaut = document.createElement('canvas'); cvHaut.id = 'ru-haut'; teinte.parentNode.insertBefore(cvHaut, teinte.nextSibling); ch = cvHaut.getContext('2d');
    RUSP.charger(); V = RUVOLS.creer(S); g.RUSCENE = { S, V, viser, peindre, geometrie, gpu, imposerMeteo, info: () => ({ meteo: scene.meteo, coutFeuille: Math.round(gpu.cout), cle, vernis, file: file.length, actif: !!(partition && partition.active), sechage }) };
    for (let i = 0; i < 4; i++) scene.nuages.push({ x: Math.random() * 500, y: 0.14 + Math.random() * 0.16, v: 2 + Math.random() * 3, h: 26 + Math.random() * 18 });
    for (let i = 0; i < 40; i++) scene.flocons.push({ x: Math.random() * 500, y: Math.random() * 500, v: 9 + Math.random() * 14, p: Math.random() * 9 });
    for (let i = 0; i < 6; i++) scene.aigrettes.push({ x: Math.random() * 500, y: 120 + Math.random() * 160, v: 6 + Math.random() * 8, p: Math.random() * 9 });
    const ra = alea(77); for (let i = 0; i < 46; i++) scene.etoiles.push({ u: ra(), v: 0.03 + ra() ** 1.3 * 0.45, r: 0.6 + ra() * 1.1, w: 0.6 + ra() * 2, p: ra() * 9 });
    graineCompo = ((RU.etat && RU.etat.graine) || 3) % 100000;
    geometrie();
    try { if (g.QUALITE) qual = g.QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-ruche', depart: 'auto', mode: 'auto', cible: 60 }); } catch (x) { qual = null; }
    const grille = qual ? ({ eco: 240, normal: 336, beau: 384 })[qual.niveau] || 336 : 336;
    try {
      F = g.AQUARELLE.creer(cvAq, { grille, annulations: 0, pasParImage: 1, suspendu: () => document.hidden });
      cvAq.addEventListener('webglcontextlost', (ev) => ev.preventDefault()); cvAq.addEventListener('webglcontextrestored', () => repeindre(cle || cleDe(RU.etat), false, 0.5));
    } catch (x) { F = null; }
    cvSp.addEventListener('pointerdown', toucher);
    let rz = 0, premier = true; const refaire = () => { geometrie(); if (F) { try { F.redimensionner(); } catch (x) { /* */ } if (premier) { premier = false; evaluer(true); } else repeindre(cle || cleDe(RU.etat), false, 0.45); } };
    addEventListener('resize', () => { geometrie(); clearTimeout(rz); rz = setTimeout(refaire, 450); });
    brancher(); t0 = performance.now(); dernier = t0; requestAnimationFrame(boucle);
    setTimeout(refaire, 350);
  }
  g.RUSCENE_INIT = init; g.RUSCENE_RESET = () => evaluer(true);
})(window);

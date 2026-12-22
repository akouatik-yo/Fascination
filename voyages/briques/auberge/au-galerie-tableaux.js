/* L'Auberge · les tableaux de la galerie. Chaque illusion :
   AU.illusions[id] = { id, nom, famille, phrase, legende:{titre,texte}, mouvement?,
     params: [réglages], instrument: 'pipette'|'regle'|'gabarit',
     creer() → s                      état JSON (positions relatives au tableau, 0..1)
     dessiner(c, L, H, s, k)          k = 0..1 : avancement de la révélation (le contexte s'efface, jamais ce qu'on compare)
     toucher?(s, x, y, L, H) → prise  glisser?(s, prise, x, y, L, H)   (pixels du tableau)
     echantillons?(s, L, H) → [[x,y],[x,y]]   deux points annoncés égaux au pixel
     ajuste?: { nom, ecart(s) → fraction }   « à ton œil » : la mesure ne s'affiche qu'après validation }
   Aucun effet n'est posé par-dessus le tableau : les couleurs prélevées sont celles qu'on a dessinées. */
(function (AU) {
  'use strict';
  const N = AU.noyau, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rgb = (c) => 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  const gris = (v) => rgb([v, v, v]);
  const NEUTRE = [128, 125, 120];
  const disque = (c, x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = f; c.fill(); };
  const trait = (c, x1, y1, x2, y2, f, w) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = f; c.lineWidth = w; c.stroke(); };
  const poly = (c, pts, f) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); if (f) { c.fillStyle = f; c.fill(); } };
  const ombre = (c, x, y, rx, ry, a) => { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); disque(c, 0, 0, rx, g); c.restore(); };
  const laiton = (c, x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); [[0, '#5a3d14'], [0.22, '#c99c4a'], [0.42, '#fbe6a8'], [0.62, '#b4853a'], [1, '#4a3010']].forEach((s) => g.addColorStop(s[0], s[1])); return g; };
  const papier = (c, L, H, a, b) => {
    const g = c.createRadialGradient(L * 0.5, H * 0.42, 0, L * 0.5, H * 0.5, Math.hypot(L, H) * 0.62);
    g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, L, H);
  };
  const def = (o) => { AU.illusions[o.id] = o; };
  const img = (n) => (AU.pretes || {})[n];
  const fond = (c, n, x, y, l, h, taille, secours) => {       // une matière répétée dans un rectangle
    const i = img(n);
    c.save(); c.beginPath(); c.rect(x, y, l, h); c.clip();
    if (!i) { c.fillStyle = secours; c.fillRect(x, y, l, h); }
    else for (let yy = y; yy < y + h; yy += taille) for (let xx = x; xx < x + l; xx += taille) c.drawImage(i, xx, yy, taille + 1, taille + 1);
    c.restore();
  };
  const ton = (c, x, y, l, h, f) => { c.fillStyle = f; c.fillRect(x, y, l, h); };
  const degrade = (c, x0, y0, x1, y1, arrets) => { const g = c.createLinearGradient(x0, y0, x1, y1); arrets.forEach((a) => g.addColorStop(a[0], a[1])); return g; };
  const halo = (c, x, y, r, rvb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + rvb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rvb + ',0)'); disque(c, x, y, r, g); };
  /* une paroi vue de biais : de (xa, haut a, bas a) à (xb, haut b, bas b), la matière suit la perspective */
  function paroi(c, n, xa, a0, a1, xb, b0, b1, rep, teinte, secours) {
    const i = img(n), sens = Math.sign(xb - xa), long = Math.abs(xb - xa), ha = a1 - a0, hb = b1 - b0;
    poly(c, [[xa, a0], [xb, b0], [xb, b1], [xa, a1]], secours);
    if (i) for (let k = 0; k < long; k += 2) {
      const t = (k + 1) / long, u = t * hb / ((1 - t) * ha + t * hb), x = xa + sens * k;
      const y0 = a0 + (b0 - a0) * (k + 1) / long, y1 = a1 + (b1 - a1) * (k + 1) / long;
      c.drawImage(i, (u * rep * i.width) % (i.width - 4), 0, 3, i.height, Math.min(x, x + sens * 2) - 0.3, y0, 2.6, y1 - y0);
    }
    if (teinte) poly(c, [[xa, a0], [xb, b0], [xb, b1], [xa, a1]], teinte);
  }
  /* un sol (ou plafond) en perspective, calculé point par point et gardé en mémoire ; q = [fond g, fond d, devant d, devant g] */
  const plans = {};
  function plan(c, cle, L, H, q, n, repU, repV, ombrer, secours) {
    const i = img(n);
    if (!i) { poly(c, q, secours); return; }
    const k = cle + ':' + L + 'x' + H;
    if (!plans[cle] || plans[cle].k !== k) {
      const t = document.createElement('canvas'); t.width = t.height = 512; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 512, 512);
      const src = g.getImageData(0, 0, 512, 512).data, cv = document.createElement('canvas'); cv.width = L; cv.height = H;
      const gg = cv.getContext('2d'), im = gg.createImageData(L, H), d = im.data, Ho = homographie(q);
      const y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1]))), y1 = Math.min(H, Math.ceil(Math.max(q[2][1], q[3][1])));
      for (let y = y0; y < y1; y++) for (let x = 0; x < L; x++) {
        let [u, v] = Ho.u(x + 0.5, y + 0.5); u /= CASES; v /= CASES;
        if (u < 0 || v < 0 || u > 1 || v > 1) continue;
        const j = ((((v * repV * 512) | 0) & 511) * 512 + (((u * repU * 512) | 0) & 511)) * 4, o = (y * L + x) * 4, f = ombrer ? ombrer(u, v) : 1;
        d[o] = src[j] * f; d[o + 1] = src[j + 1] * f; d[o + 2] = src[j + 2] * f; d[o + 3] = 255;
      }
      gg.putImageData(im, 0, 0); plans[cle] = { k, cv };
    }
    c.drawImage(plans[cle].cv, 0, 0);
  }
  const objet = (c, pl, i, x, y, h, o) => AU.objet && AU.objet(c, pl, i, x, y, h, o);
  AU.ordre = ['echiquier', 'derive', 'cafe', 'ebbinghaus', 'white', 'mullerlyer', 'contraste', 'kanizsa', 'ponzo', 'cornsweet'];

  /* les outils de peinture, partagés avec la suite de la galerie et les jeux */
  AU.peintre = { def, img, fond, ton, degrade, halo, paroi, plan, objet, rgb, gris, disque, trait, poly, ombre, papier, laiton, clamp, NEUTRE };

  /* ══════════ gris : l'échiquier à la chandelle ══════════ */
  const CLAIR = [214, 200, 172], FACTEUR = 0.52;
  const SOMBRE = CLAIR.map((v) => Math.round(v * FACTEUR));       // la case claire à l'ombre vaut exactement la case sombre éclairée
  const CASES = 6, A = [3, 5], B = [2, 3], P0 = [5.0, 1.9], P1 = [1.6, 3.7], RAYON = 1.36, BORD = 0.3;
  function homographie(q) {   // carré [0,CASES]² → quadrilatère q (hg, hd, bd, bg)
    const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
    const M = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
    const [a, b, c, d, e, f, gg, hh, i] = M;
    const inv = [e * i - f * hh, c * hh - b * i, b * f - c * e, f * gg - d * i, a * i - c * gg, c * d - a * f, d * hh - e * gg, b * gg - a * hh, a * e - b * d];
    return {
      p(u, v) { const s = u / CASES, t = v / CASES, w = g * s + h * t + 1; return [(a * s + b * t + c) / w, (d * s + e * t + f) / w]; },
      u(x, y) { const w = inv[6] * x + inv[7] * y + inv[8]; return [CASES * (inv[0] * x + inv[1] * y + inv[2]) / w, CASES * (inv[3] * x + inv[4] * y + inv[5]) / w]; }
    };
  }
  const quad = (L, H) => (L < H
    ? [[L * 0.13, H * 0.34], [L * 0.87, H * 0.34], [L * 1.09, H * 0.95], [-L * 0.09, H * 0.95]]
    : [[L * 0.22, H * 0.26], [L * 0.78, H * 0.26], [L * 0.95, H * 0.95], [L * 0.05, H * 0.95]]);
  const distOmbre = (u, v) => {
    const ax = P1[0] - P0[0], ay = P1[1] - P0[1], t = clamp(((u - P0[0]) * ax + (v - P0[1]) * ay) / (ax * ax + ay * ay), 0, 1);
    return Math.hypot(u - P0[0] - ax * t, v - P0[1] - ay * t);
  };
  const facteur = (u, v) => { const t = clamp((distOmbre(u, v) - RAYON + BORD) / (2 * BORD), 0, 1); return FACTEUR + (1 - FACTEUR) * (t * t * (3 - 2 * t)); };
  let plateau = null;
  function peindrePlateau(L, H, o) {
    const cle = L + 'x' + H + ':' + o;
    if (plateau && plateau.cle === cle) return plateau.cv;
    const cv = document.createElement('canvas'); cv.width = L; cv.height = H;
    const c = cv.getContext('2d'), Ho = homographie(quad(L, H)), im = c.createImageData(L, H), d = im.data;
    const couleur = (x, y, hors) => {
      const [u, v] = Ho.u(x, y);
      if (u < 0 || v < 0 || u > CASES || v > CASES) return hors;
      const f = o ? facteur(u, v) : 1, base = ((u | 0) + (v | 0)) & 1 ? CLAIR : SOMBRE;
      return [Math.round(base[0] * f), Math.round(base[1] * f), Math.round(base[2] * f)];
    };
    const q = quad(L, H), y0 = Math.max(0, Math.floor(q[0][1]) - 2), y1 = Math.min(H, Math.ceil(q[2][1]) + 2);
    for (let y = y0; y < y1; y++) for (let x = 0; x < L; x++) {
      const hors = [-1];
      const s = [couleur(x + 0.25, y + 0.25, hors), couleur(x + 0.75, y + 0.25, hors), couleur(x + 0.25, y + 0.75, hors), couleur(x + 0.75, y + 0.75, hors)];
      let r = 0, g = 0, b = 0, n = 0;
      for (const p of s) if (p !== hors) { r += p[0]; g += p[1]; b += p[2]; n++; }
      if (!n) continue;
      const i = (y * L + x) * 4; d[i] = Math.round(r / n); d[i + 1] = Math.round(g / n); d[i + 2] = Math.round(b / n); d[i + 3] = Math.round(255 * n / 4);
    }
    c.putImageData(im, 0, 0);
    plateau = { cle, cv };
    return cv;
  }
  function pichet(c, x, y, h) {   // pichet d'étain, posé en (x, y)
    const w = h * 0.3;
    const g = c.createLinearGradient(x - w, 0, x + w, 0);
    [[0, '#181512'], [0.18, '#4b4640'], [0.42, '#6e675d'], [0.7, '#c6b89c'], [0.8, '#f6e6c0'], [0.9, '#8a7e68'], [1, '#2e2922']].forEach((s) => g.addColorStop(s[0], s[1]));
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + w * 0.7, y - h * 0.72); c.bezierCurveTo(x + w * 1.75, y - h * 0.74, x + w * 1.6, y - h * 0.25, x + w * 0.8, y - h * 0.24);
    c.strokeStyle = '#5d564b'; c.lineWidth = h * 0.055; c.stroke(); c.strokeStyle = '#d8c8a4'; c.lineWidth = h * 0.012; c.stroke();
    c.beginPath(); c.moveTo(x - w, y);
    c.bezierCurveTo(x - w * 1.18, y - h * 0.3, x - w * 0.55, y - h * 0.62, x - w * 0.62, y - h * 0.76);
    c.lineTo(x - w * 0.95, y - h * 0.92); c.lineTo(x + w * 0.66, y - h * 0.9);
    c.bezierCurveTo(x + w * 0.5, y - h * 0.62, x + w * 1.18, y - h * 0.3, x + w, y);
    c.quadraticCurveTo(x, y + w * 0.34, x - w, y); c.fillStyle = g; c.fill();
    c.beginPath(); c.ellipse(x - w * 0.14, y - h * 0.91, w * 0.82, w * 0.17, 0.02, 0, TAU); c.fillStyle = '#231f1a'; c.fill(); c.lineWidth = h * 0.016; c.strokeStyle = g; c.stroke();
    for (const [k, l] of [[0.06, 0.99], [0.36, 1.03], [0.74, 0.62]]) { c.beginPath(); c.ellipse(x, y - h * k, w * l, w * 0.22, 0, 0.08, Math.PI - 0.08); c.lineWidth = h * 0.02; c.strokeStyle = g; c.stroke(); }
  }
  function chandelle(c, x, y, h) {
    const halo = c.createRadialGradient(x, y - h, 0, x, y - h, h * 1.5);
    halo.addColorStop(0, 'rgba(255,190,100,.30)'); halo.addColorStop(1, 'rgba(255,170,80,0)');
    disque(c, x, y - h, h * 1.5, halo);
    c.beginPath(); c.ellipse(x, y, h * 0.2, h * 0.05, 0, 0, TAU); c.fillStyle = laiton(c, x - h * 0.2, 0, x + h * 0.2, 0); c.fill();
    c.fillStyle = laiton(c, x - h * 0.05, 0, x + h * 0.05, 0); c.fillRect(x - h * 0.028, y - h * 0.34, h * 0.056, h * 0.34);
    c.beginPath(); c.ellipse(x, y - h * 0.34, h * 0.09, h * 0.026, 0, 0, TAU); c.fillStyle = laiton(c, x - h * 0.09, 0, x + h * 0.09, 0); c.fill();
    const cire = c.createLinearGradient(0, y - h * 0.8, 0, y - h * 0.34); cire.addColorStop(0, '#ffe7b0'); cire.addColorStop(0.35, '#e8d5ae'); cire.addColorStop(1, '#a8977a');
    c.fillStyle = cire; c.fillRect(x - h * 0.05, y - h * 0.8, h * 0.1, h * 0.46);
    trait(c, x, y - h * 0.8, x, y - h * 0.84, '#2a1c10', h * 0.012);
    const f = c.createRadialGradient(x, y - h * 0.9, 0, x, y - h * 0.92, h * 0.12); f.addColorStop(0, '#fffdf0'); f.addColorStop(0.5, '#ffd36a'); f.addColorStop(1, '#e8741c');
    c.beginPath(); c.moveTo(x, y - h * 1.06); c.bezierCurveTo(x + h * 0.07, y - h * 0.93, x + h * 0.05, y - h * 0.83, x, y - h * 0.83); c.bezierCurveTo(x - h * 0.05, y - h * 0.83, x - h * 0.06, y - h * 0.93, x, y - h * 1.06); c.fillStyle = f; c.fill();
  }
  /* le coin de la salle : mur à l'enduit, étagère, tonneau, chaise de la table */
  function taverne(c, L, H) {
    const Q = AU.pinceau, V = AU.huile, u = Math.min(L, H), q = quad(L, H), yt = q[0][1], P0 = L < H;
    fond(c, 'au-tx-platre', 0, 0, L, H, u * 0.8, '#a89a84'); Q.voile(c, L, H, '#8a6448'); V.champ(c, 0, 0, L, H, (a, b, s) => { const n = V.fbm(a * L / u * 3, b * H / u * 3, 4); s[0] = 34; s[1] = 18; s[2] = 12; s[3] = V.clamp((n - 0.35) * 0.9 + 0.2, 0, 0.75); }, 260);
    fond(c, 'au-tx-lambris', 0, yt * 0.78, L, H, u * 0.4, '#3a2113'); ton(c, 0, yt * 0.78, L, H, 'rgba(20,8,2,.5)'); ton(c, 0, yt * 0.775, L, u * 0.018, '#b98a50');
    const ye = yt * (P0 ? 0.56 : 0.64), h = P0 ? u * 0.2 : Math.min(u * 0.15, ye * 0.8), O = P0 ? [['dej', 0, 0.09, 1], ['bib', 0, 0.28, 0.72], ['dej', 5, 0.47, 0.6], ['dej', 20, 0.64, 0.8]] : [['dej', 0, 0.08, 1], ['bib', 0, 0.18, 0.72], ['dej', 5, 0.29, 0.62], ['dej', 20, 0.4, 0.8], ['dej', 1, 0.52, 0.7]];
    ton(c, 0, ye + u * 0.022, L, u * 0.02, 'rgba(10,4,0,.6)'); for (const [p, i, x, k] of O) V.piece(c, p, i, x * L, ye, h * k, { ombre: 1, teinte: 'rgba(40,18,4,.3)' });
    ton(c, 0, ye, L, u * 0.022, degrade(c, 0, ye, 0, ye + u * 0.022, [[0, '#d09a5c'], [1, '#4a2810']])); 
    const fl = [Math.min(L - u * 0.05, 1e9)]; Q.lueur(c, fl[0], yt - u * 0.35, u * 1.1, '255,180,90', 0.5);
    /* le chant de la table et ce qu'on devine dessous */
    ton(c, 0, q[2][1], L, H - q[2][1], '#120a06'); fond(c, 'au-tx-noyer', 0, q[2][1], L, H * 0.04, u * 0.5, '#3b2415'); ton(c, 0, q[2][1], L, H * 0.007, '#c08c54'); ton(c, 0, q[2][1] + H * 0.03, L, H * 0.02, 'rgba(8,2,0,.6)');
    fond(c, 'au-tx-noyer', 0, yt, L, q[2][1] - yt, u * 0.6, '#3b2415'); ton(c, 0, yt, L, q[2][1] - yt, 'rgba(30,12,2,.35)'); poly(c, [[q[0][0] - u * 0.02, yt - u * 0.012], [q[1][0] + u * 0.02, yt - u * 0.012], [q[2][0] + u * 0.05, q[2][1]], [q[3][0] - u * 0.05, q[2][1]]], '#7a4c28');
    Q.coins(c, L, H, 0.5);
  }
  const tuile = (Ho, t, m) => [Ho.p(t[0] + m, t[1] + m), Ho.p(t[0] + 1 - m, t[1] + m), Ho.p(t[0] + 1 - m, t[1] + 1 - m), Ho.p(t[0] + m, t[1] + 1 - m)];
  def({
    id: 'echiquier', huile: true, cadre: 0, nom: 'L’échiquier à la chandelle', famille: 'Les gris trompeurs', phrase: 'La case A paraît bien plus sombre que la case B.',
    legende: { titre: 'Deux cases, un seul gris', texte: 'A et B ont exactement la même couleur à l’écran. Ton regard devine l’ombre et la « retire » : il te montre la couleur qu’aurait la case en pleine lumière, pas celle qui arrive à ton œil. (D’après une idée d’Edward Adelson.)' },
    instrument: 'pipette', params: [{ cle: 'ombre', nom: 'L’ombre du pichet', type: 'bascule', valeur: true }],
    creer: () => ({ ombre: true }),
    dessiner(c, L, H, s, k) {
      const Ho = homographie(quad(L, H)), q = quad(L, H), u = Math.min(L, H * 0.8);
      const pied = Ho.p(5.25, 1.75), B0 = Math.min(L - u * 0.05, pied[0] + u * 0.17);
      AU.pinceau.poser(c, 'taverne', L, H, taverne, { graine: 201, relief: 0.8 });
      /* le damier est rendu point par point, exact : la touche n'y passe pas */
      c.drawImage(peindrePlateau(L, H, s.ombre), 0, 0);
      if (s.ombre) {
        const w = Math.round(u * 0.62), h = Math.round(u * 0.7), x0 = Math.round(pied[0] - u * 0.24), y0 = Math.round(pied[1] - u * 0.6);
        c.drawImage(AU.huile.peindre('pichet', w, h, (g) => { g.translate(-x0, -y0); chandelle(g, B0, pied[1] - u * 0.06, u * (L < H ? 0.5 : 0.3)); ombre(g, pied[0], pied[1], u * 0.15, u * 0.045, 0.55); pichet(g, pied[0], pied[1], u * 0.42); }, { decoupe: '#6a5c48', taille: 1.3, relief: 0.8, images: AU.pinceau.OBJ }), x0, y0);
      }
      const ca = Ho.p(A[0] + 0.5, A[1] + 0.5), cb = Ho.p(B[0] + 0.5, B[1] + 0.5);
      const va = s.ombre ? SOMBRE : SOMBRE, vb = s.ombre ? SOMBRE : CLAIR;
      if (k > 0) {
        /* tout le reste s'efface ; les deux cases, intactes, sont reliées par une réglette de la couleur de A */
        c.globalAlpha = k; const voile = new Path2D(); voile.rect(L * 0.045, H * (L < H ? 0.13 : 0.06), L * 0.91, H * (L < H ? 0.84 : 0.905));
        for (const t of [A, B]) { tuile(Ho, t, 0.02).forEach((p, i) => (i ? voile.lineTo(p[0], p[1]) : voile.moveTo(p[0], p[1]))); voile.closePath(); }
        c.fillStyle = rgb(NEUTRE); c.fill(voile, 'evenodd');
        const dx = cb[0] - ca[0], dy = cb[1] - ca[1], n = Math.hypot(dx, dy), e = u * 0.035, nx = -dy / n * e, ny = dx / n * e, a = Math.min(1, k * 1.2);
        c.globalAlpha = 1;
        poly(c, [[ca[0] + nx, ca[1] + ny], [ca[0] + dx * a + nx, ca[1] + dy * a + ny], [ca[0] + dx * a - nx, ca[1] + dy * a - ny], [ca[0] - nx, ca[1] - ny]], rgb(SOMBRE));
      }
      c.globalAlpha = 1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold ' + Math.round(u * 0.05) + 'px Georgia, serif';
      const dec = Math.abs(Ho.p(A[0] + 1, A[1])[0] - Ho.p(A[0], A[1])[0]) * 0.22;
      c.fillStyle = '#fff6e0'; c.fillText('A', ca[0] - dec, ca[1]); c.fillStyle = '#15100c'; c.fillText('B', cb[0] - dec, cb[1]);
    },
    /* intérieur des deux cases comparées (pour les contrôles) */
    zones(s, L, H) { const Ho = homographie(quad(L, H)); return [tuile(Ho, A, 0.08), tuile(Ho, B, 0.08)]; },
    echantillons(s, L, H) { const Ho = homographie(quad(L, H)); return [Ho.p(A[0] + 0.66, A[1] + 0.5), Ho.p(B[0] + 0.66, B[1] + 0.5)].map((p) => [Math.round(p[0]), Math.round(p[1])]); }
  });

  /* ══════════ mouvement : la dérive périphérique ══════════ */
  /* la treille : un feuillage gris-mauve de clarté presque constante, pour laisser l'effet aux fleurs */
  function treille(c, L, H) {
    const V = AU.huile, u = Math.min(L, H); ton(c, 0, 0, L, H, '#857d8c');
    for (let i = 0; i < 520; i++) { const x = V.bruit(i * 1.71, 3) * 1.4 - 0.2, y = V.bruit(i * 2.37, 9) * 1.4 - 0.2, a = V.bruit(i, 5) * 9, l = u * (0.035 + 0.035 * V.bruit(i, 8)); c.save(); c.translate(x * L, y * H); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -l * 0.42, l, 0); c.quadraticCurveTo(l * 0.45, l * 0.42, 0, 0); c.fillStyle = ['#8f8e92', '#7c8582', '#99909f', '#74797c', '#8a9489'][i % 5]; c.fill(); trait(c, 0, 0, l * 0.9, 0, 'rgba(180,176,186,.7)', Math.max(0.7, l * 0.04)); c.restore(); }
  }
  const SUITES = { derive: [0, 1, 2, 3], inverse: [0, 3, 2, 1], muette: [0, 2, 0, 2] };
  const rosaces = (L, H) => {
    const R = Math.min(L, H) / 3.9, dx = R * 2.02, dy = R * 1.76, l = [];
    const nj = Math.ceil(H / dy) + 1, ni = Math.ceil(L / dx) + 1, y0 = (H - (nj - 1) * dy) / 2, x0 = (L - (ni - 1) * dx) / 2;
    for (let j = 0; j < nj; j++) for (let i = -1; i < ni; i++) l.push({ x: x0 + i * dx + (j & 1 ? dx / 2 : 0), y: y0 + j * dy, R, sens: (i + j * 2) % 2 ? -1 : 1 });
    return l;
  };
  def({
    id: 'derive', huile: true, cadre: 11, nom: 'La roseraie qui tourne', famille: 'Les images qui bougent', phrase: 'Promène ton regard d’une fleur à l’autre : les autres tournent.', mouvement: 'Ce tableau, pourtant immobile, semble tourner.',
    legende: { titre: 'Rien ne bouge', texte: 'Chaque pétale enchaîne noir, bleu, blanc puis or. Ton œil traite les forts contrastes un peu plus vite que les faibles : ce décalage, renouvelé à chaque saccade, est lu comme un mouvement. Change l’ordre des couleurs et le sens change. (D’après les recherches d’Akiyoshi Kitaoka.)' },
    instrument: 'regle', params: [{ cle: 'suite', nom: 'Ordre des couleurs', type: 'choix', valeur: 'derive', options: [{ id: 'derive', nom: 'Qui tourne' }, { id: 'inverse', nom: 'À rebours' }, { id: 'muette', nom: 'Noir et blanc' }] }],
    creer: () => ({ suite: 'derive' }),
    dessiner(c, L, H, s, k) {
      AU.pinceau.poser(c, 'roseraie', L, H, treille, { graine: 211, relief: 0.4 });
      const ordre = SUITES[s.suite] || SUITES.derive, suite = ordre.map((i) => N.SUITE[i]);
      for (const r of rosaces(L, H)) N.rosace(c, r.x, r.y, r.R, r.sens, suite, 0);
      if (k > 0) {
        /* des repères fixes épinglés aux fleurs : on peut vérifier que rien ne se déplace */
        c.globalAlpha = k; const w = Math.max(2, Math.min(L, H) / 260);
        for (const r of rosaces(L, H)) {
          for (const [col, ep] of [['#000', w * 2.4], ['#ff4b3a', w]]) {
            trait(c, r.x - r.R, r.y, r.x - r.R * 0.7, r.y, col, ep); trait(c, r.x + r.R * 0.7, r.y, r.x + r.R, r.y, col, ep);
            trait(c, r.x, r.y - r.R, r.x, r.y - r.R * 0.7, col, ep); trait(c, r.x, r.y + r.R * 0.7, r.x, r.y + r.R, col, ep);
          }
          disque(c, r.x, r.y, w * 2.6, '#000'); disque(c, r.x, r.y, w * 1.5, '#ff4b3a');
        }
        c.globalAlpha = 1;
      }
    }
  });

  /* ══════════ lignes : le mur du café, une façade au crépuscule ══════════ */
  function facade(L, H, s) {
    const c = L < H ? { x: Math.round(L * 0.075), y: Math.round(H * 0.27), l: Math.round(L * 0.85), h: Math.round(H * 0.6) } : { x: Math.round(L * 0.13), y: Math.round(H * 0.31), l: Math.round(L * 0.74), h: Math.round(H * 0.59) };
    const n = 13, m = Math.max(2, Math.round(c.h / n * 0.085)), h = Math.floor((c.h - (n - 1) * m) / n), w = h * 1.08;
    c.h = n * h + (n - 1) * m;
    return { c, n, m, h, w };
  }
  const enseigne = (L, H) => { const y0 = facade(L, H, {}).c.y, u = Math.min(L, H), y = y0 * 0.47 + u * 0.04; return { x: L * 0.19, y, l: L * 0.62, h: y0 - y - u * 0.04 }; };
  function devanture(c, L, H, M) {
    const C = M.c, u = Math.min(L, H);
    const V = AU.huile, Q = AU.pinceau; Q.ciel(c, L, C.y * 0.5, { gamme: [[0, '#222c5c'], [0.5, '#6a5482'], [1, '#e89a68']], soleil: [0.75, 1.1], graine: 4, nuages: { seuil: 0.5, doux: 0.2, f: 1.3, etire: 0.5, clair: '#f6b690', ombre: '#4a3c68', force: 0.8 } });
    /* toit de tuiles */
    const yt = C.y * 0.27, ht = C.y * 0.2, tl = u * 0.055;
    void tl; Q.toit(c, [[-L * 0.02, yt], [L * 1.02, yt], [L * 1.06, yt + ht], [-L * 0.06, yt + ht]], 5, ['#7a3426', '#8a3c2a', '#6d2d22', '#9a4a32'], { graine: 3 });
    for (const x of [0.12, 0.8]) { ton(c, L * x, yt - u * 0.05, u * 0.07, u * 0.075, '#7a4436'); ton(c, L * x - u * 0.008, yt - u * 0.058, u * 0.086, u * 0.014, '#c8a88c'); Q.fumee(c, L * x + u * 0.035, yt - u * 0.06, u * 0.008, 12, '236,206,200', 0.3, 0.35); }
    fond(c, 'au-tx-platre', 0, yt + ht, L, H - yt - ht, u * 0.6, '#a89a84');
    ton(c, 0, yt + ht, L, H - yt - ht, 'rgba(92,60,40,.45)');
    ton(c, 0, yt + ht, L, u * 0.02, degrade(c, 0, yt + ht, 0, yt + ht + u * 0.02, [[0, '#e4d2ae'], [1, '#6a5238']]));
    /* enseigne */
    const ex = L * 0.19, el = L * 0.62, ey = yt + ht + u * 0.04, eh = C.y - ey - u * 0.04;
    c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = u * 0.03; c.shadowOffsetY = u * 0.012; c.beginPath(); c.roundRect(ex, ey, el, eh, eh * 0.2); c.fillStyle = degrade(c, 0, ey, 0, ey + eh, [[0, '#1f4a3c'], [1, '#0f2a23']]); c.fill(); c.restore();
    c.lineWidth = Math.max(1.5, u * 0.006); c.strokeStyle = '#d5ab5c'; c.beginPath(); c.roundRect(ex + u * 0.012, ey + u * 0.012, el - u * 0.024, eh - u * 0.024, eh * 0.16); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f2d48a';
    let t = eh * 0.46; c.font = 'bold ' + t + 'px Georgia, serif'; while (c.measureText('CAFÉ DE LA LUNE').width > el * 0.86) { t *= 0.95; c.font = 'bold ' + t + 'px Georgia, serif'; }
    c.fillText('CAFÉ DE LA LUNE', L / 2, ey + eh * 0.52);
    /* encadrement de pierre et soubassement */
    const e = u * 0.022;
    ton(c, C.x - e, C.y - e, C.l + 2 * e, C.h + 2 * e, degrade(c, C.x - e, C.y - e, C.x + e, C.y + e, [[0, '#f0e0bc'], [1, '#8d7656']]));
    ton(c, C.x - e * 0.4, C.y - e * 0.4, C.l + e * 0.8, C.h + e * 0.8, '#3d2c1e');
    const ys = C.y + C.h + e, hs = H - ys;
    fond(c, 'au-tx-noyer', 0, ys, L, hs * 0.45, u * 0.3, '#3a2113');
    ton(c, 0, ys, L, e * 0.5, '#e6cf9c');
    ton(c, 0, ys + hs * 0.45, L, hs * 0.55, '#3b3430');
    for (let r = 0; r < 3; r++) for (let i = -1; i < 13; i++) { const x = (i + (r & 1) * 0.5) * L / 11, y = ys + hs * (0.55 + r * 0.17); c.beginPath(); c.ellipse(x, y, L / 24, hs * 0.075, 0, 0, TAU); c.fillStyle = degrade(c, x, y - hs * 0.08, x, y + hs * 0.08, [[0, '#8b7d6e'], [1, '#4a413a']]); c.fill(); }
    for (const [x, m] of [[0.07, 0], [0.93, 1]]) V.piece(c, 'bib', 15, x * L, H * 0.975, Math.min(u * 0.17, hs * 1.3), { ombre: 1, miroir: !!m });
    V.piece(c, 'bib', 16, L * 0.24, H * 0.975, Math.min(u * 0.12, hs * 0.95), { ombre: 1, teinte: 'rgba(30,18,16,.35)' });
    /* lanternes, hors du carrelage */
    for (const sens of [1, -1]) {
      const x = L / 2 + sens * L * 0.4, y = ey + eh * 0.35, g = u * 0.05;
      halo(c, x, y + g * 0.6, g * 2.6, '255,180,80', 0.55);
      c.strokeStyle = '#140e0a'; c.lineWidth = Math.max(1.5, u * 0.008); c.beginPath(); c.moveTo(x, y - g * 0.75); c.quadraticCurveTo(x + sens * g * 0.3, y - g * 1.3, x + sens * g, y - g * 1.15); c.stroke();
      poly(c, [[x - g * 0.42, y], [x + g * 0.42, y], [x + g * 0.3, y + g * 1.1], [x - g * 0.3, y + g * 1.1]], degrade(c, x, y, x, y + g * 1.1, [[0, '#fff1c0'], [1, '#e89434']]));
      poly(c, [[x - g * 0.62, y], [x, y - g * 0.75], [x + g * 0.62, y]], '#1c140e');
      ton(c, x - g * 0.36, y + g * 1.1, g * 0.72, g * 0.16, '#1c140e'); trait(c, x, y, x, y + g * 1.1, '#3a2410', Math.max(1, g * 0.07));
    }
    for (const v of [1, -1]) Q.lueur(c, L / 2 + v * L * 0.4, ey + eh * 0.5, u * 0.34, '255,180,80', 0.5); Q.coins(c, L, H, 0.4);
  }
  def({
    id: 'cafe', huile: true, nom: 'La façade du café', famille: 'Les lignes impossibles', phrase: 'Les joints penchent, tantôt à gauche, tantôt à droite.', cadre: 9,
    legende: { titre: 'Parfaitement horizontaux', texte: 'Chaque joint est droit et parallèle aux autres. Le gris du joint, entre des carreaux sombres et clairs décalés, dessine de minuscules biseaux que ton regard prolonge sur toute la ligne. Fais glisser une rangée pour voir l’effet naître et mourir. (Observé par Richard Gregory et Priscilla Heard sur un café de Bristol.)' },
    instrument: 'regle', params: [{ cle: 'joint', nom: 'Couleur du joint', type: 'curseur', min: 0, max: 255, pas: 1, valeur: 128 }, { cle: 'decal', nom: 'Décalage des rangées', type: 'curseur', min: 0, max: 0.5, pas: 0.01, valeur: 0.25 }],
    creer: () => ({ joint: 128, decal: 0.25, pousse: [] }),
    champ: (L, H) => facade(L, H, { pousse: [] }).c,
    dessiner(c, L, H, s, k) {
      const M = facade(L, H, s), C = M.c, j0 = [0, 1, 2, 1];
      AU.pinceau.poser(c, 'devanture', L, H, (g) => devanture(g, L, H, facade(L, H, s)), { graine: 221, relief: 0.8, lisse(g, l, h) { const E = enseigne(l, h); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(E.x + E.l * 0.06, E.y + E.h * 0.2, E.l * 0.88, E.h * 0.6); } });
      c.save(); c.beginPath(); c.rect(C.x, C.y, C.l, C.h); c.clip();
      ton(c, C.x, C.y, C.l, C.h, gris(s.joint));
      for (let j = 0; j < M.n; j++) {
        const y = C.y + j * (M.h + M.m), d = (j0[j % 4] * s.decal + (s.pousse[j] || 0)) * M.w;
        for (let i = -Math.ceil(d / M.w) - 2; i * M.w + d < C.l + M.w; i++) ton(c, C.x + i * M.w + d, y, M.w, M.h, ((i % 2) + 2) % 2 ? '#f2ead8' : '#241c19');
      }
      if (k > 0) {
        /* les carreaux s'effacent : restent les joints, droits */
        c.globalAlpha = k; c.fillStyle = rgb(NEUTRE);
        for (let j = 0; j < M.n; j++) c.fillRect(C.x, C.y + j * (M.h + M.m), C.l, M.h);
        c.fillStyle = '#211a15'; for (let j = 0; j < M.n - 1; j++) c.fillRect(C.x, C.y + j * (M.h + M.m) + M.h, C.l, M.m);
        c.globalAlpha = 1;
      }
      c.restore();
    },
    toucher(s, x, y, L, H) { const M = facade(L, H, s), j = Math.floor((y - M.c.y) / (M.h + M.m)); return j >= 0 && j < M.n ? { j, x, v: s.pousse[j] || 0 } : null; },
    glisser(s, p, x, y, L, H) { s.pousse[p.j] = p.v + (x - p.x) / facade(L, H, s).w; }
  });

  /* ══════════ lignes : Ebbinghaus, « les deux tablées » ══════════ */
  function tablees(L, H, s) {
    const u = L < H ? Math.min(L, H / 2) : Math.min(L / 2, H), r = u * 0.118;
    const c = L < H ? [[L / 2, H * 0.27], [L / 2, H * 0.74]] : [[L * 0.27, H / 2], [L * 0.74, H / 2]];
    return { u, r, a: c[0], b: c[1], rb: r * s.taille };
  }
  function assiette(c, x, y, r) {
    ombre(c, x + r * 0.1, y + r * 0.16, r * 1.24, r * 1.24, 0.5);
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#fbf8ef'); g.addColorStop(1, '#c9c2b2');
    disque(c, x, y, r, g);
    c.lineWidth = r * 0.07; c.strokeStyle = '#28406e'; c.beginPath(); c.arc(x, y, r * 0.88, 0, TAU); c.stroke();
    c.lineWidth = r * 0.02; c.beginPath(); c.arc(x, y, r * 0.64, 0, TAU); c.stroke();
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; disque(c, x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76, r * 0.055, '#28406e'); }
    c.lineWidth = r * 0.015; c.strokeStyle = 'rgba(120,105,80,.45)'; c.beginPath(); c.arc(x, y, r * 0.56, 0, TAU); c.stroke();
  }
  /* l'assiette peinte une fois, au bord net, puis posée partout */
  function faience(c, x, y, r) {
    const n = Math.max(8, Math.round(r * 2.6)); c.drawImage(AU.huile.peindre('faience' + (r > n ? 1 : 0), n, n, (g) => assiette(g, n / 2, n / 2, r), { decoupe: '#cfc6b4', taille: r * 2.6 > 90 ? 1.1 : 2.4, relief: 0.6, images: AU.pinceau.OBJ }), Math.round(x - n / 2), Math.round(y - n / 2));
  }
  const MIEL = '#d97b23';
  function nappe(c, L, H) {
    const u = Math.min(L, H);
    fond(c, 'au-tx-chene', 0, 0, L, H, u * 0.7, '#5a3a20');
    ton(c, 0, 0, L, H, 'rgba(30,12,0,.3)');
    const x = L * (L < H ? 0.07 : 0.018), y = H * 0.035, l = L - 2 * x, h = H * 0.93;
    c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = u * 0.05; c.shadowOffsetY = u * 0.015;
    ton(c, x, y, l, h, '#6f7a6c'); c.restore();
    for (let xx = x; xx < x + l; xx += u * 0.012) ton(c, xx, y, u * 0.004, h, 'rgba(255,250,230,.05)');
    for (let yy = y; yy < y + h; yy += u * 0.012) ton(c, x, yy, l, u * 0.004, 'rgba(20,20,10,.07)');
    c.strokeStyle = '#d9c99c'; c.lineWidth = Math.max(1, u * 0.005); c.setLineDash([u * 0.012, u * 0.008]); c.strokeRect(x + u * 0.025, y + u * 0.025, l - u * 0.05, h - u * 0.05); c.setLineDash([]);
    ton(c, 0, 0, L, H, degrade(c, 0, 0, L, H, [[0, 'rgba(255,200,120,.16)'], [0.5, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.3)']]));
  }
  /* le couvert et le service, tenus aux bords : rien près des deux disques comparés */
  function couverts(c, L, H, T) {
    const u = T.u, o = { ombre: 0.8 };
    objet(c, 'dej', 0, L * 0.86, H * 0.17, u * 0.3, o); objet(c, 'dej', 25, L * 0.14, H * 0.15, u * 0.27, o);
    if (L > H) { objet(c, 'dej', 18, L * 0.515, H * 0.72, u * 0.24, { angle: 0.75 }); objet(c, 'dej', 19, L * 0.475, H * 0.72, u * 0.24, { angle: -0.75 }); objet(c, 'dej', 23, L * 0.5, H * 0.3, u * 0.17, o); objet(c, 'dej', 24, L * 0.5, H * 0.95, u * 0.17, o); objet(c, 'dej', 10, L * 0.93, H * 0.94, u * 0.22, o); objet(c, 'dej', 7, L * 0.76, H * 0.94, u * 0.24, o); return; }
    objet(c, 'dej', 18, L * 0.87, H * 0.6, u * 0.2, { angle: 0.75 }); objet(c, 'dej', 19, L * 0.13, H * 0.6, u * 0.2, { angle: -0.75 });
    objet(c, 'dej', 10, L * 0.14, H * 0.95, u * 0.2, o); objet(c, 'dej', 7, L * 0.83, H * 0.955, u * 0.2, o);
    objet(c, 'dej', 23, L * 0.87, H * 0.47, u * 0.14, o); objet(c, 'dej', 24, L * 0.14, H * 0.47, u * 0.13, o);
  }
  def({
    id: 'ebbinghaus', huile: true, cadre: 6, nom: 'Les deux tablées', famille: 'Les lignes impossibles', phrase: 'Le rond orange du haut semble plus petit. Règle l’autre.',
    legende: { titre: 'Jugées par leurs voisines', texte: 'Au départ les deux disques orange ont le même diamètre. Entouré de grandes assiettes, un disque paraît petit ; entouré de petites, il paraît grand : ton regard évalue une taille par comparaison. (Hermann Ebbinghaus, vers 1890.)' },
    instrument: 'gabarit', params: [],
    creer: () => ({ taille: 1, valide: false }),
    ajuste: { nom: 'Fais glisser le disque de droite (ou du bas) vers le haut ou le bas jusqu’à l’égalité, puis valide.', ecart: (s) => s.taille - 1 },
    dessiner(c, L, H, s, k) {
      const T = tablees(L, H, s);
      const Q = AU.pinceau, op = { graine: 231, relief: 0.7 };
      Q.poser(c, 'nappe', L, H, nappe, op); c.globalAlpha = 1 - k; Q.poser(c, 'tablee', L, H, (g) => { nappe(g, L, H); couverts(g, L, H, T); }, op);
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2, d = T.r * 2.75; faience(c, T.a[0] + Math.cos(a) * d, T.a[1] + Math.sin(a) * d, T.r * 1.5); }
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 - Math.PI / 2, d = Math.max(T.r, T.rb) + T.r * 0.55; faience(c, T.b[0] + Math.cos(a) * d, T.b[1] + Math.sin(a) * d, T.r * 0.34); }
      c.globalAlpha = 1;
      disque(c, T.a[0], T.a[1], T.r, MIEL); disque(c, T.b[0], T.b[1], T.rb, MIEL);
      if (k > 0) {
        /* les deux diamètres, à la même échelle, entre deux fils tendus */
        c.globalAlpha = k; const v = L < H;
        for (const d of [-T.r, T.r]) v ? trait(c, T.a[0] + d, T.a[1], T.a[0] + d, T.a[1] + (T.b[1] - T.a[1]) * k, '#fff3d6', Math.max(1.5, T.u / 260)) : trait(c, T.a[0], T.a[1] + d, T.a[0] + (T.b[0] - T.a[0]) * k, T.a[1] + d, '#fff3d6', Math.max(1.5, T.u / 260));
        c.globalAlpha = 1;
      }
    },
    toucher(s, x, y, L, H) { const T = tablees(L, H, s); return Math.hypot(x - T.b[0], y - T.b[1]) < T.r * 3 ? { y, v: s.taille } : null; },
    glisser(s, p, x, y, L, H) { s.taille = clamp(p.v + (p.y - y) / (Math.min(L, H) * 0.7), 0.5, 1.6); s.valide = false; }
  });

  /* ══════════ lignes : Müller-Lyer, les deux angles (le dehors et le dedans d'une maison) ══════════ */
  function angles(L, H) {
    const m = L >> 1, x1 = Math.round(L * 0.25), x2 = Math.round(L * 0.75), l = Math.round(Math.min(H * 0.34, L * 0.62)), cy = Math.round(H * 0.5), a = Math.max(x1, L - x2);
    return { m, x1, x2, l, cy, a };
  }
  /* les deux mondes, peints une fois dans leur géométrie de départ : 40° et arêtes égales */
  const PENTE = 40;
  function mondes(c, L, H) {
    const Q = AU.pinceau, V = AU.huile, A = angles(L, H), p = Math.tan(PENTE * Math.PI / 180), u = Math.min(L, H), y0 = A.cy - A.l / 2, y1 = A.cy + A.l / 2;
    {   /* à gauche, le coin de la maison, la nuit, dehors */
      const x = A.x1; c.save(); c.beginPath(); c.rect(0, 0, A.m, H); c.clip();
      Q.ciel(c, A.m, H * 0.62, { gamme: [[0, '#141c48'], [0.6, '#3a4684'], [1, '#8a7ea4']], soleil: [0.7, 0.1], graine: 9, nuages: { seuil: 0.52, doux: 0.2, f: 1.6, etire: 0.6, clair: '#8c94c4', ombre: '#20284e', force: 0.7 } });
      for (let i = 0; i < 40; i++) disque(c, V.bruit(i * 3.1, 2) * 1.3 * A.m, V.bruit(i * 2.3, 6) * H * 0.4, u * (0.002 + 0.002 * V.bruit(i, 4)), '#fbf2d8');
      Q.lueur(c, A.m * 0.74, H * 0.09, u * 0.2, '220,225,255', 0.5); disque(c, A.m * 0.74, H * 0.09, u * 0.04, '#f8efd2');
      V.piece(c, 'nat', 5, A.m * 0.04, H * 0.72, u * 0.36, { teinte: 'rgba(24,28,60,.86)' }); V.piece(c, 'nat', 5, A.m * 0.97, H * 0.71, u * 0.3, { teinte: 'rgba(24,28,60,.86)' });
      /* la place pavée sous la neige fondue */
      ton(c, 0, H * 0.6, A.m, H * 0.4, degrade(c, 0, H * 0.6, 0, H, [[0, '#2a2c4a'], [1, '#14121e']])); for (let r = 0; r < 15; r++) for (let i = -1; i < 12; i++) { const t = r / 15, y = H * (0.64 + 0.37 * t * t + 0.02 * t), w = A.m * (0.05 + 0.1 * t), z = V.bruit(i * 4.1 + r, r * 3.3), X = A.m / 2 + (i - 5 + (r & 1) * 0.5 + 0.35 * (z - 0.5)) * w * 1.04; c.beginPath(); c.ellipse(X, y + (z - 0.5) * w * 0.16, w * (0.44 + 0.1 * z), w * (0.17 + 0.06 * z), 0, 0, TAU); c.fillStyle = degrade(c, 0, y - w * 0.2, 0, y + w * 0.2, [[0, ['#7e84a8', '#6a7096', '#8c90b0'][(i + r + 9) % 3]], [1, '#23243a']]); c.fill(); }
      for (const v of [-1, 1]) {
        const lg = Math.min(A.a * 1.15, A.l * 0.4 / p), xf = x + v * lg, f0 = y0 + lg * p, f1 = y1 - lg * p, P = (t, h) => [x + (xf - x) * t, (y0 + (f0 - y0) * t) * (1 - h) + (y1 + (f1 - y1) * t) * h];
        paroi(c, 'au-tx-platre', x, y0, y1, xf, f0, f1, 1.6, v < 0 ? 'rgba(120,80,70,.42)' : 'rgba(40,30,70,.6)', '#8d8270');
        for (const h of [0.03, 0.5, 0.97]) poly(c, [P(0, h - 0.018), P(1, h - 0.018), P(1, h + 0.018), P(0, h + 0.018)], v < 0 ? '#5a3424' : '#2e1a20'); for (const t of [0.12, 0.5, 0.88]) poly(c, [P(t - 0.018, 0), P(t + 0.018, 0), P(t + 0.018, 1), P(t - 0.018, 1)], v < 0 ? '#5a3424' : '#2e1a20');
        Q.toit(c, v < 0 ? [[xf, f0 - A.l * 0.12], [x, y0 - A.l * 0.24], P(0, 0.02), P(1, 0.02)] : [[x, y0 - A.l * 0.24], [xf, f0 - A.l * 0.12], P(1, 0.02), P(0, 0.02)], 5, v < 0 ? ['#7a3a30', '#8c4634', '#682e2c'] : ['#4a2430', '#562c36', '#3c1e2a'], { eclat: v < 0 ? 0.25 : 0.1, graine: v });
        for (const [t0, t1, h0, h1, off] of [[0.2, 0.42, 0.12, 0.4], [0.58, 0.8, 0.12, 0.4, v > 0], [0.2, 0.42, 0.58, 0.88], [0.58, 0.8, 0.58, 0.88, v < 0]]) {
          const q = [P(t0, h0), P(t1, h0), P(t1, h1), P(t0, h1)], m = P((t0 + t1) / 2, (h0 + h1) / 2);
          c.lineWidth = u * 0.016; c.strokeStyle = '#d8c4a0'; poly(c, q, off ? '#26304e' : '#ffc860'); c.stroke(); c.lineWidth = u * 0.005; c.strokeStyle = '#4a2c18'; c.stroke();
          const cr = [[P((t0 + t1) / 2, h0), P((t0 + t1) / 2, h1)], [P(t0, h0 + (h1 - h0) * 0.42), P(t1, h0 + (h1 - h0) * 0.42)]]; for (const [a, b] of cr) trait(c, a[0], a[1], b[0], b[1], '#4a2c18', u * 0.005);
          if (!off) Q.lueur(c, m[0], m[1], A.l * 0.2, '255,175,80', 0.42);
        }
      }
      for (const v of [-1, 1]) for (let i = 0; i < 5; i++) ton(c, x + v * A.a * 0.3 - u * 0.03, y1 + u * (0.05 + i * 0.03), u * 0.06, u * 0.006, 'rgba(255,190,100,' + (0.5 - i * 0.08) + ')');
      V.piece(c, 'bib', 15, A.m * 0.86, H * 0.93, u * 0.13, { ombre: 1 }); V.piece(c, 'bib', 16, A.m * 0.2, H * 0.95, u * 0.12, { ombre: 1, teinte: 'rgba(20,14,34,.6)' }); c.restore();
    }
    {   /* à droite, le fond d'une chambre */
      const x = A.x2, l = A.l, d = A.a * p; c.save(); c.beginPath(); c.rect(A.m, 0, L - A.m, H); c.clip(); ton(c, A.m, 0, L - A.m, H, '#2b1b10');
      for (const v of [-1, 1]) {
        const xf = x + v * A.a * 1.1, f0 = y0 - d * 1.1, f1 = y1 + d * 1.1, P = (t, h) => [x + (xf - x) * t, (y0 + (f0 - y0) * t) * (1 - h) + (y1 + (f1 - y1) * t) * h];
        paroi(c, 'au-tx-papier', x, y0, y0 + l * 0.66, xf, f0, f0 + (f1 - f0) * 0.66, 0.8, v < 0 ? 'rgba(255,180,90,.1)' : 'rgba(40,14,0,.28)', '#4c5540');
        paroi(c, 'au-tx-lambris', x, y0 + l * 0.66, y1, xf, f0 + (f1 - f0) * 0.66, f1, 0.9, v < 0 ? 'rgba(255,170,90,.12)' : 'rgba(30,10,0,.3)', '#3a2113');
        poly(c, [P(0, 0.65), P(1, 0.65), P(1, 0.68), P(0, 0.68)], '#c79a5c'); poly(c, [P(0, 0.96), P(1, 0.96), P(1, 1), P(0, 1)], '#4a2814');
        poly(c, [P(0, 1), P(1, 1), [xf, H], [x, H]], v < 0 ? '#74492a' : '#5c3820'); for (let i = 1; i < 6; i++) trait(c, x + v * A.a * 0.0, y1 + (H - y1) * 0.0, x + v * A.a * i / 4, H, 'rgba(20,6,0,.5)', u * 0.004);
        poly(c, [P(0, 0), P(1, 0), [xf, 0], [x, 0]], v < 0 ? '#e4d2ac' : '#c4b28e'); poly(c, [P(0, 0), P(1, 0), P(1, 0.03), P(0, 0.03)], '#f0dcb0');
      }
      /* un tapis, une gravure, une horloge, un guéridon et sa lampe */
      c.beginPath(); c.ellipse(x, H * 0.95, A.a * 0.85, H * 0.075, 0, 0, TAU); c.fillStyle = '#7a2428'; c.fill(); c.lineWidth = u * 0.012; c.strokeStyle = '#d8a85a'; c.stroke(); c.beginPath(); c.ellipse(x, H * 0.95, A.a * 0.6, H * 0.05, 0, 0, TAU); c.lineWidth = u * 0.006; c.stroke();
      const g = (t, h) => [x - A.a * t, (y0 - d * t) * (1 - h) + (y1 + d * t) * h]; poly(c, [g(0.3, 0.18), g(0.74, 0.18), g(0.74, 0.48), g(0.3, 0.48)], '#d0a050'); poly(c, [g(0.34, 0.21), g(0.7, 0.21), g(0.7, 0.45), g(0.34, 0.45)], '#2c4a6c'); poly(c, [g(0.34, 0.36), g(0.7, 0.33), g(0.7, 0.45), g(0.34, 0.45)], '#3c5a34'); const s0 = g(0.6, 0.27); disque(c, s0[0], s0[1], u * 0.012, '#f6dc9c');
      V.piece(c, 'hor', 4, x + A.a * 0.52, y0 + l * 0.48, u * 0.17, { couche: 1 });
      const gx = x + A.a * 0.66, gy = Math.min(H * 0.92, y1 + d * 0.62); ton(c, gx - u * 0.008, gy - u * 0.13, u * 0.016, u * 0.13, '#4a2614'); c.beginPath(); c.ellipse(gx, gy, u * 0.05, u * 0.012, 0, 0, TAU); c.fillStyle = '#4a2614'; c.fill(); c.beginPath(); c.ellipse(gx, gy - u * 0.13, u * 0.085, u * 0.022, 0, 0, TAU); c.fillStyle = '#a8683a'; c.fill(); V.piece(c, 'bib', 25, gx, gy - u * 0.125, u * 0.15, { ombre: 0.8 }); Q.lueur(c, gx, gy - u * 0.22, u * 0.42, '255,185,95', 0.7);
      c.restore();
    }
    const e = u * 0.016; ton(c, A.m - e, 0, 2 * e, H, degrade(c, A.m - e, 0, A.m + e, 0, [[0, '#2c180a'], [0.35, '#e0b45e'], [0.6, '#a87434'], [1, '#2c180a']])); Q.coins(c, L, H, 0.42);
  }
  /* autre pente, autre hauteur : la peinture est étirée colonne par colonne, le haut, le mur et le bas gardant leurs bords */
  let etire = null;
  function mondesEtires(img, L, H, s) {
    const cle = L + 'x' + H + ':' + s.angle + ':' + s.taille; if (etire && etire.cle === cle && etire.img === img) return etire.t;
    const t = document.createElement('canvas'); t.width = L; t.height = H; const g = t.getContext('2d'), A = angles(L, H), p0 = Math.tan(PENTE * Math.PI / 180), p = Math.tan(s.angle * Math.PI / 180), pasC = Math.max(1, Math.round(L / 500));
    for (let x = 0; x < L; x += pasC) {
      let xs = x, a, b, a2, b2;
      if (x < A.m) { const l0 = Math.min(A.a * 1.15, A.l * 0.4 / p0), l1 = Math.min(A.a * 1.15, A.l * 0.4 / p), r = Math.abs(x - A.x1), v = Math.sign(x - A.x1), q = r < l1 ? r * l0 / l1 : l0 + (r - l1) * (A.x1 - l0) / Math.max(1, A.x1 - l1); xs = clamp(A.x1 + v * q, 0, A.m - pasC); const m0 = Math.min(q, l0) * p0, m1 = Math.min(r, l1) * p; a = A.cy - A.l / 2 + m0; b = A.cy + A.l / 2 - m0; a2 = A.cy - A.l / 2 + m1; b2 = A.cy + A.l / 2 - m1; }
      else { const r = Math.abs(x - A.x2), h = A.l * s.taille / 2; a = A.cy - A.l / 2 - r * p0; b = A.cy + A.l / 2 + r * p0; a2 = A.cy - h - r * p; b2 = A.cy + h + r * p; }
      const c1 = Math.max(0, a), c2 = Math.min(H, b), d1 = a2 + (c1 - a) * (b2 - a2) / (b - a), d2 = a2 + (c2 - a) * (b2 - a2) / (b - a);
      if (a > 0.5 && a2 > 0) g.drawImage(img, xs, 0, pasC, a, x, 0, pasC, a2 + 0.6); g.drawImage(img, xs, c1, pasC, c2 - c1, x, d1, pasC, d2 - d1); if (b < H - 0.5 && b2 < H) g.drawImage(img, xs, b, pasC, H - b, x, b2 - 0.6, pasC, H - b2 + 0.6);
    }
    etire = { cle, img, t }; return t;
  }
  const OR_A = '#e8b23c';
  def({
    id: 'mullerlyer', huile: true, cadre: 2, nom: 'Les deux angles', famille: 'Les lignes impossibles', phrase: 'L’arête de la chambre paraît plus haute que le coin de la maison.',
    legende: { titre: 'Les lignes de fuite font la hauteur', texte: 'Les deux arêtes dorées mesurent la même hauteur au départ. Au coin de la maison, les lignes de fuite se referment vers elle ; au fond de la chambre, elles s’en écartent : ton regard mesure la figure entière, pas seulement l’arête. (D’après Franz Müller-Lyer, 1889, et la lecture qu’en a faite Richard Gregory.)' },
    instrument: 'regle', params: [{ cle: 'angle', nom: 'Pente des lignes de fuite', type: 'curseur', min: 15, max: 55, pas: 1, valeur: 40, unite: '°' }],
    creer: () => ({ angle: 40, taille: 1, valide: false }),
    ajuste: { nom: 'Étire l’arête de la chambre jusqu’à ce que les deux te paraissent égales, puis valide.', ecart: (s) => s.taille - 1 },
    dessiner(c, L, H, s, k) {
      const A = angles(L, H), p = Math.tan(s.angle * Math.PI / 180), ep = Math.max(3, Math.round(L * 0.012)), u = Math.min(L, H);
      ton(c, 0, 0, L, H, '#171a2e'); c.globalAlpha = 1 - 0.84 * k;
      const img = AU.huile.peindre('mondes', L, H, mondes, { graine: 271, relief: 0.75, images: AU.pinceau.OBJ });
      c.drawImage(s.angle === PENTE && s.taille === 1 ? img : mondesEtires(img, L, H, s), 0, 0);
      /* les lignes de fuite qui touchent les arêtes sont tracées exactes */
      { const e = Math.max(2, L * 0.009), lg = Math.min(A.a * 1.15, A.l * 0.4 / p), y0 = A.cy - A.l / 2, y1 = A.cy + A.l / 2, h = A.l * s.taille / 2; c.save(); c.beginPath(); c.rect(0, 0, A.m - u * 0.016, H); c.rect(A.m + u * 0.016, 0, L, H); c.clip(); for (const v of [-1, 1]) { trait(c, A.x1, y0, A.x1 + v * lg, y0 + lg * p, '#f0dfb8', e); trait(c, A.x1, y1, A.x1 + v * lg, y1 - lg * p, '#f0dfb8', e); trait(c, A.x2, A.cy - h, A.x2 + v * A.a * 1.1, A.cy - h - A.a * 1.1 * p, '#fbeac4', e); trait(c, A.x2, A.cy + h, A.x2 + v * A.a * 1.1, A.cy + h + A.a * 1.1 * p, '#2a160a', e * 1.2); } c.restore(); }
      c.globalAlpha = 1;
      /* les deux arêtes : même matière, même largeur */
      const arete = (x, l) => { ton(c, x - (ep >> 1) - 1, Math.round(A.cy - l / 2), ep + 2, Math.round(l), '#2a1a08'); ton(c, x - (ep >> 1), Math.round(A.cy - l / 2), ep, Math.round(l), OR_A); };
      arete(A.x1, A.l); arete(A.x2, A.l * s.taille);
      if (k > 0) {
        c.globalAlpha = k;
        for (const v of [-1, 1]) { const y = Math.round(A.cy + v * A.l / 2); trait(c, A.x1 + ep, y, A.x1 + ep + (A.x2 - A.x1 - 2 * ep) * k, y, '#f3e8cc', Math.max(1, L / 350)); }
        c.globalAlpha = 1;
      }
    },
    toucher(s, x, y, L, H) { const A = angles(L, H); return Math.abs(x - A.x2) < L * 0.22 ? { y, v: s.taille, sens: y < A.cy ? -1 : 1 } : null; },
    glisser(s, p, x, y, L, H) { s.taille = clamp(p.v + 2 * p.sens * (y - p.y) / angles(L, H).l, 0.45, 1.6); s.valide = false; },
    aretes: angles
  });

  /* ══════════ gris : White, deux lunes derrière les volets ══════════ */
  const GRIS_W = 128;
  function persiennes(L, H) {
    const P = L < H, fl = Math.round(P ? L * 0.56 : L * 0.3), fh = Math.round(P ? H * 0.37 : H * 0.7);
    const fen = P ? [[Math.round((L - fl) / 2), Math.round(H * 0.065)], [Math.round((L - fl) / 2), Math.round(H * 0.565)]] : [[Math.round(L * 0.25 - fl / 2), Math.round(H * 0.15)], [Math.round(L * 0.75 - fl / 2), Math.round(H * 0.15)]];
    const n = 23, h = Math.max(3, Math.floor(fh / n)), r = Math.round(Math.min(fl, n * h) * 0.38);
    /* morceaux de lune : dans les lames sombres (rangs impairs) en haut, dans les claires en bas */
    const lunes = fen.map((f) => [f[0] + (fl >> 1), f[1] + (n * h >> 1), r]);
    const morceaux = fen.map((f, i) => {
      const m = [];
      for (let j = 0; j < n; j++) {
        if ((j & 1) !== (i ? 0 : 1)) continue;
        const dy = f[1] + j * h + h / 2 - lunes[i][1];
        if (Math.abs(dy) >= r) continue;
        const d = Math.round(Math.sqrt(r * r - dy * dy));
        m.push([lunes[i][0] - d, f[1] + j * h, 2 * d, h]);
      }
      return m;
    });
    return { fen, fl, fh: n * h, n, h, lunes, morceaux };
  }
  function muraille(c, L, H, P) {
    const u = Math.min(L, H), fl = P.fl;
    fond(c, 'au-tx-platre', 0, 0, L, H, u * 0.55, '#59616e');
    ton(c, 0, 0, L, H, 'rgba(22,32,62,.68)');
    halo(c, L * 0.5, H * 0.5, u * 0.55, '255,170,80', 0.3);
    for (let i = 0; i < 34; i++) { const x = (i * 131 % 211) / 211 * L, y = (i * 71 % 197) / 197 * H, w = u * 0.09; ton(c, x, y, w, u * 0.038, 'rgba(10,14,30,.22)'); ton(c, x, y, w, u * 0.006, 'rgba(200,210,240,.1)'); }
    for (const [x, y] of P.fen) {
      const e = u * 0.028, h = P.fh, vl = Math.min(x - e * 1.4, fl * 0.36, u * 0.17);
      c.save(); c.shadowColor = 'rgba(0,0,0,.65)'; c.shadowBlur = u * 0.04; c.shadowOffsetY = u * 0.018;
      ton(c, x - e, y - e, fl + 2 * e, h + 2 * e, '#c9b591');
      /* les vantaux ouverts, rabattus contre le mur */
      for (const sens of [-1, 1]) {
        const vx = sens < 0 ? x - e - vl : x + fl + e;
        ton(c, vx, y - e * 0.4, vl, h + e * 0.8, '#2f5c52'); c.shadowColor = 'transparent';
        for (let i = 1; i < 4; i++) trait(c, vx + vl * i / 4, y, vx + vl * i / 4, y + h, 'rgba(0,0,0,.35)', Math.max(1, u * 0.004));
        for (const yy of [y + h * 0.14, y + h * 0.82]) { ton(c, vx + vl * 0.06, yy, vl * 0.88, h * 0.055, '#3d7265'); ton(c, sens < 0 ? vx + vl * 0.45 : vx, yy + h * 0.02, vl * 0.55, h * 0.016, '#14100d'); }
        ton(c, vx, y - e * 0.4, vl, h + e * 0.8, degrade(c, vx, 0, vx + vl, 0, [[0, 'rgba(255,220,160,.18)'], [1, 'rgba(0,0,0,.35)']]));
      }
      c.restore();
      ton(c, x - e * 0.45, y - e * 0.45, fl + e * 0.9, h + e * 0.9, '#3b2718');
      /* rebord de pierre et pot de fleurs */
      ton(c, x - e * 2, y + h + e, fl + 4 * e, e * 1.1, degrade(c, 0, y + h + e, 0, y + h + e * 2.1, [[0, '#e6d7b4'], [1, '#6c5c43']]));
    }
    /* jardinières de géraniums, lierre qui grimpe entre les fenêtres */
    const V = AU.huile, Q = AU.pinceau;
    for (const [x, y] of P.fen) {
      const yb = y + P.fh + u * 0.03, hb = u * 0.05; ton(c, x + fl * 0.04, yb + u * 0.012, fl * 0.92, hb, degrade(c, 0, yb, 0, yb + hb, [[0, '#a4603c'], [0.2, '#7c4428'], [1, '#3a1c12']]));
      for (let i = 0; i < 46; i++) Q.feuille(c, x + fl * (0.05 + 0.9 * V.bruit(i * 1.9, y)), yb + u * (0.012 - 0.03 * V.bruit(i, 7)), u * (0.03 + 0.02 * V.bruit(i, 2)), -Math.PI * V.bruit(i * 2.7, 4) + (V.bruit(i, 9) > 0.7 ? 2.4 : 0), ['#5c8a52', '#467044', '#6c9a58'][i % 3]);
      for (let i = 0; i < 17; i++) { const X = x + fl * (0.05 + 0.9 * V.bruit(i * 3.3, y + 5)), Y = yb - u * (0.002 + 0.022 * V.bruit(i, 11)); for (let j = 0; j < 7; j++) disque(c, X + u * 0.013 * (V.bruit(i, j) - 0.5) * 2, Y + u * 0.011 * (V.bruit(j, i) - 0.5) * 2, u * 0.0075, ['#e8504a', '#c8303a', '#ff8a7a'][j % 3]); }
    }
    const li = L < H ? [[0.03, 1.0, 0.03, 0.4], [0.97, 1.0, 0.97, 0.42], [0.1, 0.0, 0.42, 0.03], [0.9, 0.0, 0.6, 0.025]] : [[0.5, 1.0, 0.5, 0.1], [0.02, 1, 0.02, 0.35], [0.98, 1, 0.98, 0.35]];
    li.forEach(([x0, y0, x1, y1], q) => { for (let i = 0; i < 80; i++) { const t = i / 80, w = 0.045 * (1 - t * 0.5), x = V.mix(x0, x1, t) + (V.bruit(i * 2.1, q + 3) - 0.5) * w * 2, y = V.mix(y0, y1, t) + (V.bruit(i * 1.3, q + 13) - 0.5) * w * 1.6; Q.feuille(c, x * L, y * H, u * (0.025 + 0.022 * V.bruit(i, q)), V.bruit(i, 21) * 7, ['#4c7a5a', '#3a6250', '#64906a'][i % 3]); } });
    Q.lueur(c, L * 0.08, H * 0.02, u * 0.9, '150,180,255', 0.28); Q.coins(c, L, H, 0.45);
  }
  def({
    id: 'white', huile: true, nom: 'Les lunes aux volets', famille: 'Les gris trompeurs', phrase: 'Une lune semble bien plus claire que l’autre.', cadre: 4,
    legende: { titre: 'Le même gris pour les deux lunes', texte: 'Les deux lunes sont peintes du même gris. La plus claire en apparence est prise dans les lames sombres, et touche surtout du clair : ton regard rattache chaque gris à la lame qu’il prolonge, à rebours du contraste habituel. (Michael White, 1979.)' },
    instrument: 'pipette', params: [],
    creer: () => ({}),
    dessiner(c, L, H, s, k) {
      const P = persiennes(L, H);
      AU.pinceau.poser(c, 'volets', L, H, (g) => muraille(g, L, H, P), { graine: 251, relief: 0.8 });
      for (const [x, y] of P.fen) for (let j = 0; j < P.n; j++) ton(c, x, y + j * P.h, P.fl, P.h, j & 1 ? '#17141c' : '#f4efe4');
      if (k > 0) {
        c.globalAlpha = k; for (const [x, y] of P.fen) ton(c, x, y, P.fl, P.fh, '#c9c4ba');
        c.lineWidth = Math.max(1.5, L / 400); c.strokeStyle = '#4a443c'; c.setLineDash([L / 60, L / 80]);
        for (const l of P.lunes) { c.beginPath(); c.arc(l[0], l[1], l[2] + 2, 0, TAU); c.stroke(); }
        c.setLineDash([]); c.globalAlpha = 1;
      }
      c.fillStyle = gris(GRIS_W);
      for (const m of P.morceaux) for (const b of m) c.fillRect(b[0], b[1], b[2], b[3]);
    },
    echantillons(s, L, H) { return persiennes(L, H).morceaux.map((m) => { const b = m[m.length >> 1]; return [b[0] + (b[2] >> 1), b[1] + (b[3] >> 1)]; }); }
  });

  /* ══════════ lignes : Ponzo, « le couloir » ══════════ */
  function couloir(L, H) {
    const fx = L / 2, fy = H * 0.3, sol = (t, x) => [fx + x * L * 0.62 * t, fy + (H - fy) * t];
    return { fx, fy, sol, l: L * 0.34, y1: fy + (H - fy) * 0.26, y2: fy + (H - fy) * 0.74 };
  }
  function corridor(c, L, H) {
      const C = couloir(L, H), F = C.fy, fx = C.fx;
      ton(c, 0, 0, L, H, '#1a100a');
      const bas = (t, v) => C.sol(t, v), hautP = (t, v) => [bas(t, v)[0], F - t * H * 0.42];
      /* plafond à poutres, murs de papier peint sur lambris, parquet et long tapis */
      poly(c, [hautP(0.04, -1), hautP(0.04, 1), [L * 1.3, -H * 0.2], [-L * 0.3, -H * 0.2]], '#3a281b');
      for (let i = 1; i < 9; i++) { const t = Math.pow(i / 8, 1.8); poly(c, [hautP(t, -1), hautP(t, 1), [hautP(t, 1)[0], hautP(t, 1)[1] + t * H * 0.035], [hautP(t, -1)[0], hautP(t, -1)[1] + t * H * 0.035]], '#1f130b'); }
      for (const v of [-1, 1]) {
        const a = 0.04, b = 1.12, P = (t, h) => { const y0 = hautP(t, v)[1], y1 = bas(t, v)[1]; return [bas(t, v)[0], y0 + (y1 - y0) * h]; };
        paroi(c, 'au-tx-papier', P(b, 0)[0], P(b, 0)[1], P(b, 0.63)[1], P(a, 0)[0], P(a, 0)[1], P(a, 0.63)[1], 5, v < 0 ? 'rgba(30,12,0,.34)' : 'rgba(60,24,0,.2)', '#4c5540');
        paroi(c, 'au-tx-lambris', P(b, 0.63)[0], P(b, 0.63)[1], P(b, 1)[1], P(a, 0.63)[0], P(a, 0.63)[1], P(a, 1)[1], 5, v < 0 ? 'rgba(20,8,0,.3)' : 'rgba(20,8,0,.15)', '#3a2113');
        trait(c, P(a, 0.63)[0], P(a, 0.63)[1], P(b, 0.63)[0], P(b, 0.63)[1], '#c79a5c', Math.max(1.5, L * 0.006));
        for (const [t0, t1] of [[0.1, 0.14], [0.19, 0.26], [0.34, 0.46], [0.62, 0.86]]) {
          const Q = (t, h, d) => [P(t, h)[0] - v * (d || 0), P(t, h)[1]], e = (t1 - t0) * 0.09;
          poly(c, [Q(t0, 1), Q(t0, 0.2), Q(t1, 0.2), Q(t1, 1)], '#1b0f07');
          paroi(c, 'au-tx-noyer', P(t1 - e, 0.23)[0], P(t1 - e, 0.23)[1], P(t1 - e, 1)[1], P(t0 + e, 0.23)[0], P(t0 + e, 0.23)[1], P(t0 + e, 1)[1], 0.7, 'rgba(90,40,0,.16)', '#5d3b20');
          const m = t0 + (t1 - t0) * 0.5;
          for (const [h0, h1] of [[0.3, 0.54], [0.6, 0.9]]) { c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = Math.max(1, t1 * L * 0.006); c.beginPath(); [[t0 + e * 3, h0], [t1 - e * 3, h0], [t1 - e * 3, h1], [t0 + e * 3, h1]].forEach((q, i) => { const p = P(q[0], q[1]); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.stroke(); }
          disque(c, P(m - (t1 - t0) * 0.28, 0.6)[0], P(m - (t1 - t0) * 0.28, 0.6)[1], Math.max(1.5, m * L * 0.011), '#f0cd7a');
        }
      }
      const sol = [bas(0.04, -1), bas(0.04, 1), bas(1.45, 1), bas(1.45, -1)];
      plan(c, 'sol', L, H, sol, 'au-tx-parquet', 3, 9, (u, v) => 0.4 + 0.75 * Math.min(1, v * 1.6), '#7a5836'); AU.pinceau.sous(c, 'soft-light', () => poly(c, sol, 'rgba(255,140,50,.75)'));
      plan(c, 'tapis', L, H, [bas(0.04, -0.56), bas(0.04, 0.56), bas(1.45, 0.56), bas(1.45, -0.56)], 'au-tx-tapis', 1, 5, (u, v) => (0.34 + 0.48 * Math.min(1, v * 1.6)) * (u < 0.06 || u > 0.94 ? 1.25 : 1), '#6e2220');
      /* la fenêtre du bout et les lanternes */
      const fl = L * 0.05, fh = H * 0.05;
      ton(c, fx - fl / 2, F - fh, fl, fh, '#2a3f74'); disque(c, fx + fl * 0.15, F - fh * 0.68, fl * 0.12, '#f4efd8'); trait(c, fx, F - fh, fx, F, '#140c06', 1.5);
      halo(c, fx, F, L * 0.16, '255,200,120', 0.45);
      for (const v of [-1, 1]) for (const t of [0.163, 0.3, 0.54, 1.0]) {
        const x = bas(t, v)[0] - v * t * L * 0.035, y = F - t * H * 0.14, g = t * L * 0.03;
        halo(c, x, y, g * 5.5, '255,176,80', 0.62);
        poly(c, [[x - g * 0.5, y - g], [x + g * 0.5, y - g], [x + g * 0.35, y + g * 0.6], [x - g * 0.35, y + g * 0.6]], '#ffdc94'); poly(c, [[x - g * 0.8, y - g], [x, y - g * 1.8], [x + g * 0.8, y - g]], '#2a1a0c'); ton(c, x - g * 0.45, y + g * 0.6, g * 0.9, g * 0.25, '#2a1a0c');
      }
      AU.pinceau.coins(c, L, H, 0.4);
  }
  def({
    id: 'ponzo', huile: true, cadre: 8, nom: 'Le couloir des chambres', famille: 'Les lignes impossibles', phrase: 'La baguette du fond paraît plus longue. Règle la plus proche.',
    legende: { titre: 'Loin, donc grand', texte: 'Les deux baguettes dorées ont la même longueur à l’écran au départ. Les lattes qui convergent disent « loin » : ton regard agrandit ce qu’il croit éloigné. (Mario Ponzo, 1911.)' },
    instrument: 'regle', params: [],
    creer: () => ({ taille: 1, valide: false }),
    ajuste: { nom: 'Étire la baguette du bas jusqu’à ce qu’elles te paraissent égales, puis valide.', ecart: (s) => s.taille - 1 },
    dessiner(c, L, H, s, k) {
      const C = couloir(L, H), F = C.fy, fx = C.fx;
      void F; void fx; ton(c, 0, 0, L, H, '#1a100a'); c.globalAlpha = 1 - 0.84 * k; AU.pinceau.poser(c, 'couloir', L, H, corridor, { graine: 241, relief: 0.7 });
      c.globalAlpha = 1;
      const barre = (y, l) => { const h = Math.max(6, Math.round(H * 0.028)), x = Math.round(C.fx - l / 2); c.fillStyle = '#f0b62c'; c.fillRect(x, Math.round(y - h / 2), Math.round(l), h); c.lineWidth = Math.max(1, h * 0.14); c.strokeStyle = '#2a1604'; c.strokeRect(x, Math.round(y - h / 2), Math.round(l), h); };
      barre(C.y1, C.l); barre(C.y2, C.l * s.taille);
      if (k > 0) { c.globalAlpha = k; for (const d of [-C.l / 2, C.l / 2]) trait(c, C.fx + d, C.y1 - H * 0.05, C.fx + d, C.y1 + (C.y2 - C.y1 + H * 0.05) * k, '#fff3d6', Math.max(1.5, L / 300)); c.globalAlpha = 1; }
    },
    toucher(s, x, y, L, H) { const C = couloir(L, H); return Math.abs(y - C.y2) < H * 0.16 ? { x, v: s.taille, sens: x < C.fx ? -1 : 1 } : null; },
    glisser(s, p, x, y, L, H) { s.taille = clamp(p.v + 2 * p.sens * (x - p.x) / couloir(L, H).l, 0.45, 1.8); s.valide = false; }
  });

  /* ══════════ gris : Cornsweet, la marche de pierre (dessus et devant, lumière venue d'en haut) ══════════ */
  function dalle(L, H) {
    const P = L < H, l = Math.round(L * (P ? 0.76 : 0.56)), x = (L - l) >> 1, h = Math.round(H * (P ? 0.24 : 0.28)), ym = Math.round(H * 0.47);
    return { x, l, h, ym, fuite: Math.round(l * 0.09) };
  }
  let pierre = null;
  function faces(D, L, H, force) {
    const cle = L + 'x' + H + ':' + force;
    if (pierre && pierre.cle === cle) return pierre.cv;
    const cv = document.createElement('canvas'); cv.width = L; cv.height = H;
    const g = cv.getContext('2d'), im = g.createImageData(L, H), d = im.data, dmax = D.h * 0.62, lam = D.h * 0.13;
    for (let y = D.ym - D.h; y < D.ym + D.h; y++) {
      const dessus = y < D.ym, e = Math.abs(y + 0.5 - D.ym), t = e < dmax ? 1 - e / dmax : 0;
      const v = Math.round(137 + (dessus ? -1 : 1) * force * Math.exp(-e / lam) * Math.min(1, t * 2.5));
      const q = dessus ? Math.round(D.fuite * (D.ym - y) / D.h) : 0;
      for (let x = D.x + q; x < D.x + D.l - q; x++) { const i = (y * L + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    }
    g.putImageData(im, 0, 0); pierre = { cle, cv };
    return cv;
  }
  function tonneau(c, x, y, r) {      // vu de face, couché
    c.save(); c.translate(x, y); c.save(); c.translate(r * 0.1, r * 0.98); c.scale(1, 0.2); halo(c, 0, 0, r * 1.2, '0,0,0', 0.8); c.restore();
    disque(c, 0, 0, r, degrade(c, -r, -r, r, r, [[0, '#a87446'], [0.5, '#5c3418'], [1, '#1c0e06']])); c.lineWidth = r * 0.07; c.strokeStyle = degrade(c, -r, -r, r, r, [[0, '#b0a89c'], [0.4, '#5a544c'], [1, '#1a1814']]); c.beginPath(); c.arc(0, 0, r * 0.96, 0, TAU); c.stroke();
    c.beginPath(); c.arc(0, 0, r * 0.82, 0, TAU); c.fillStyle = '#5a3216'; c.fill(); c.save(); c.clip(); for (let i = -4; i < 5; i++) { ton(c, i * r * 0.2, -r, r * 0.19, 2 * r, ['#9a6438', '#87542c', '#a87044'][(i + 6) % 3]); ton(c, i * r * 0.2 + r * 0.185, -r, r * 0.02, 2 * r, '#2a1408'); } ton(c, -r, -r, 2 * r, 2 * r, degrade(c, -r, -r, r, r, [[0, 'rgba(255,200,130,.3)'], [0.45, 'rgba(0,0,0,0)'], [1, 'rgba(8,2,0,.75)']])); ton(c, -r, -r * 0.08, 2 * r, r * 0.17, 'rgba(60,30,10,.75)'); c.restore();
    disque(c, 0, r * 0.52, r * 0.07, '#c89a5c'); ton(c, -r * 0.03, r * 0.52, r * 0.06, r * 0.2, '#b08a4c'); c.restore();
  }
  /* la cave de l'auberge : voûte de briques, tonneaux, dalles ; le bloc de pierre au milieu */
  function cave(c, L, H) {
    const Q = AU.pinceau, V = AU.huile, D = dalle(L, H), u = Math.min(L, H), bas = D.ym + D.h, haut = D.ym - D.h, ys = H * 0.56, P0 = L < H;
    const b = u * 0.075; ton(c, 0, 0, L, H, '#2a1c18');
    for (let j = 0; j * b * 0.45 < ys + b; j++) for (let i = -1; i * b < L + b; i++) { const x = (i + (j & 1) * 0.5) * b, y = j * b * 0.45, z = V.bruit(i * 5.3 + j, j * 2.1); c.fillStyle = ['#7a4a3a', '#8c5642', '#6a4034', '#98644c', '#5c3a32'][(z * 5) | 0]; c.beginPath(); c.roundRect(x + b * 0.03, y + b * 0.03, b * 0.94, b * 0.39, b * 0.05); c.fill(); trait(c, x + b * 0.08, y + b * 0.05, x + b * 0.9, y + b * 0.05, 'rgba(255,206,160,.25)', b * 0.04); }
    plan(c, 'cave-sol', L, H, [[-L * 0.1, ys], [L * 1.1, ys], [L * 1.9, H * 1.12], [-L * 0.9, H * 1.12]], 'au-tx-dallage', 3, 2, (x, y) => 0.45 + 0.4 * y, '#4a423a');
    /* arc de pierre, tonneaux dans son ombre */
    const ra = L * (P0 ? 0.46 : 0.34), ya = H * (P0 ? 0.34 : 0.42); c.beginPath(); c.arc(L / 2, ya, ra, Math.PI, 0); c.lineTo(L / 2 + ra, ys); c.lineTo(L / 2 - ra, ys); c.closePath(); c.fillStyle = degrade(c, 0, ya - ra, 0, ys, [[0, '#1c1210'], [1, '#0c0706']]); c.fill();
    for (let i = 0; i <= 18; i++) { const a = Math.PI + i * Math.PI / 18; c.save(); c.translate(L / 2 + Math.cos(a) * ra * 1.05, ya + Math.sin(a) * ra * 1.05); c.rotate(a); c.beginPath(); c.roundRect(-ra * 0.07, -ra * 0.08, ra * 0.15, ra * 0.16, ra * 0.015); c.fillStyle = ['#b0a08a', '#9a8a76', '#c0b098'][i % 3]; c.fill(); c.lineWidth = u * 0.004; c.strokeStyle = 'rgba(20,10,8,.8)'; c.stroke(); c.restore(); }
    const rt = P0 ? L * 0.135 : L * 0.09, yb = P0 ? H * 0.225 : H * 0.23; for (const [i, j] of [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1]]) if (P0 || j < 2) tonneau(c, L / 2 + i * rt * 2.03, yb + rt * 0.2 - j * rt * 1.76, rt);
    if (P0) for (const v of [-1, 1]) tonneau(c, L / 2 + v * L * 0.5, H * 0.5, rt * 1.0); else for (const v of [-1, 1]) tonneau(c, L / 2 + v * L * 0.41, H * 0.52, rt * 1.35);
    Q.lueur(c, D.x + D.l * 0.2, haut - u * 0.2, u * 0.75, '255,185,100', 0.55); Q.lueur(c, D.x + D.l * 0.8, haut - u * 0.15, u * 0.6, '255,180,90', 0.45);
    ombre(c, L / 2, bas + u * 0.035, D.l * 0.7, u * 0.09, 0.9);
    /* les chants, hors des faces comparées */
    for (const v of [-1, 1]) {
      const xb = v < 0 ? D.x : D.x + D.l, e = u * 0.055, F = [[xb - v * D.fuite, haut], [xb, D.ym], [xb, bas], [xb + v * e, bas - e * 0.5], [xb + v * e, D.ym - e * 0.3], [xb - v * D.fuite + v * e * 0.5, haut + e * 0.2]];
      c.save(); poly(c, F, '#8a8278'); c.clip(); fond(c, 'au-tx-pierre', Math.min(xb - D.fuite, xb - e), haut, D.fuite * 2 + 2 * e, bas - haut, u * 0.5, '#8a8278'); poly(c, F, degrade(c, 0, haut, 0, bas, [[0, 'rgba(255,240,215,.35)'], [0.45, 'rgba(60,50,44,.35)'], [0.55, 'rgba(24,18,16,.65)'], [1, 'rgba(10,6,6,.85)']])); c.restore();
    }
    c.beginPath(); c.roundRect(D.x - u * 0.004, bas - 2, D.l + u * 0.008, u * 0.035, u * 0.018); c.fillStyle = degrade(c, 0, bas, 0, bas + u * 0.035, [[0, '#6d665c'], [1, '#141210']]); c.fill();
    V.piece(c, 'dej', 21, D.x + D.l * 0.2, haut + u * 0.006, u * 0.19, { ombre: 0.9 }); Q.flamme(c, D.x + D.l * 0.2, haut - u * 0.19, u * 0.055); V.piece(c, 'dej', 22, D.x + D.l * 0.5, haut + u * 0.006, u * 0.15, { ombre: 0.8 }); V.piece(c, 'dej', 23, D.x + D.l * 0.62, haut + u * 0.006, u * 0.08, { ombre: 0.8 }); V.piece(c, 'hor', 15, D.x + D.l * 0.8, haut + u * 0.006, u * 0.22, { ombre: 0.9 });
    V.piece(c, 'bib', 27, L * 0.9, bas + u * 0.12, u * 0.1, { ombre: 1 }); Q.coins(c, L, H, 0.5);
  }
  def({
    id: 'cornsweet', huile: true, cadre: 5, nom: 'La marche de pierre', famille: 'Les gris trompeurs', phrase: 'Le dessus paraît sombre, le devant clair. Cache l’arête avec la latte.',
    legende: { titre: 'Tout se joue à l’arête', texte: 'Loin de l’arête, le dessus et le devant ont exactement le même gris. Un mince dégradé, sombre au-dessus et clair au-dessous, les sépare ; et comme la lumière semble venir d’en haut, ton regard conclut : pierre foncée dessus, pierre pâle devant. (D’après Tom Cornsweet, 1970, et les travaux de Dale Purves et Beau Lotto.)' },
    instrument: 'pipette', params: [{ cle: 'force', nom: 'Force de l’arête', type: 'curseur', min: 0, max: 90, pas: 1, valeur: 70 }],
    creer: () => ({ force: 70, ry: 0.93 }),
    dessiner(c, L, H, s, k) {
      const D = dalle(L, H), u = Math.min(L, H), bas = D.ym + D.h, haut = D.ym - D.h;
      ton(c, 0, 0, L, H, '#0f0d12'); c.globalAlpha = 1 - k * 0.85; AU.pinceau.poser(c, 'cave', L, H, cave, { graine: 261, relief: 0.8 }); void bas; void haut;
      c.globalAlpha = 1;
      c.drawImage(faces(D, L, H, s.force), 0, 0);
      /* la latte de noyer : posée au sol, ou glissée sur l'arête */
      const e = Math.round(D.h * 0.62), y = Math.round(D.ym + (s.ry * H - D.ym) * (1 - k)), x0 = D.x - u * 0.06, l = D.l + u * 0.12;
      const w = Math.round(l), h = Math.round(e), T = AU.huile.peindre('latte', w, h, (g) => { g.beginPath(); g.roundRect(0, 0, w, h, h * 0.14); g.clip(); fond(g, 'au-tx-ronce', 0, 0, w, h, u * 0.6, '#6b4220'); ton(g, 0, 0, w, h * 0.12, 'rgba(255,220,160,.5)'); ton(g, 0, h * 0.86, w, h * 0.14, 'rgba(12,4,0,.6)'); for (const x of [h * 0.3, w - h * 0.3]) { disque(g, x, h * 0.5, h * 0.09, 'rgba(12,4,0,.7)'); disque(g, x - h * 0.01, h * 0.48, h * 0.08, '#e8c170'); } }, { images: AU.pinceau.OBJ, decoupe: '#4a2810', taille: 1.3, relief: 0.7 });
      c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = u * 0.03; c.shadowOffsetY = u * 0.015; c.drawImage(T, Math.round(x0), Math.round(y - e / 2)); c.restore();
    },
    toucher(s, x, y, L, H) { return { y, v: s.ry }; },
    glisser(s, p, x, y, L, H) { s.ry = clamp(p.v + (y - p.y) / H, 0.06, 0.95); if (Math.abs(s.ry * H - dalle(L, H).ym) < H * 0.05) s.ry = dalle(L, H).ym / H; },
    echantillons(s, L, H) { const D = dalle(L, H); return [[L >> 1, Math.round(D.ym - D.h * 0.8)], [L >> 1, Math.round(D.ym + D.h * 0.8)]]; }
  });
})(window.AU);

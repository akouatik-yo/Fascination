/* Fourmilière (Voyages) — cuisson des fourmis en atlas.
   Le dessin est celui de la première fourmilière (anatomie fine : gastre segmenté, pétiole, mésosome à plis, tête à
   yeux, mandibules, antennes coudées, six pattes à trois articles, démarche en trépieds alternés), vu de dessus et
   de profil, rendu paramétrable par espèce et par caste (fo-especes.js : proportions, épines, nœuds du pétiole,
   soies, couleurs). Chaque image est cuite en deux passes :
     - couleur (albédo, sans reflet peint : la lumière vient du nuanceur) ;
     - relief : hauteur (dôme de chaque pièce) et masque des pièces (pattes / corps / gastre), d'où l'on tire les
       normales (Sobel). Le nuanceur de fo-rendu.js éclaire alors la fourmi avec la lumière du décor : reflet de
       cuticule, ombre propre, contre-jour sur les soies.
   8 phases de marche par vue. Repère local : tête vers +x, unités du dessin d'origine (corps ≈ 20 unités).
   Dépend de : fo-outils.js, fo-especes.js. */
(function fabrique(FOU) {
  'use strict';
  const { TAU, lerp, clamp, hex } = FOU.outils;

  const PHASES = 8;
  const UNITES_CORPS = 20;      // longueur tête-gastre du dessin, en unités ; L_mm correspond à ces 20 unités

  function rgb(c, k) { const a = hex(c); k = k == null ? 1 : k; return 'rgb(' + Math.round(clamp(a[0] * k, 0, 1) * 255) + ',' + Math.round(clamp(a[1] * k, 0, 1) * 255) + ',' + Math.round(clamp(a[2] * k, 0, 1) * 255) + ')'; }

  // Paramètres d'un morphe : espèce + caste → proportions concrètes
  function morphe(especeId, caste, ailes) {
    const E = FOU.ESPECES[especeId], S = E.sprites;
    const m = {
      id: especeId + ':' + caste + (ailes ? ':ailes' : ''), espece: especeId, caste, ailes: !!ailes,
      forme: S.forme, tete: S.tete, gastre: S.gastre, meso: S.mesosome, pattes: S.pattes, ant: S.antennes,
      epines: S.epines, poils: S.poils, yeux: S.yeux, mand: S.mandibules, sabre: 0, crane: 0,
      c: E.couleurs
    };
    if (caste === 'reine') { m.gastre *= 1.5; m.meso *= 1.22; m.tete *= 1.05; m.pattes *= 0.95; }
    if (caste === 'male') { m.tete *= 0.72; m.yeux *= 1.9; m.gastre *= 0.82; m.mand *= 0.5; m.meso *= 1.18; m.ant *= 1.08; }
    if (caste === 'major') { m.tete *= 1.35; m.mand *= 1.25; m.crane = 0.5; }
    if (caste === 'soldat') {
      if (S.forme === 'doryline') { m.sabre = 1; m.tete *= 1.12; m.c = Object.assign({}, m.c, { tete: '#d8b06a' }); }
      else { m.tete *= 1.45; m.mand *= 1.35; m.crane = 1; }
    }
    if (caste === 'minime') { m.tete *= 0.95; m.pattes *= 0.95; }
    // cadre : carré de S unités centré sur (cx, cy) ; les ailes demandent plus de place vers l'arrière
    m.S = ailes ? 38 : (caste === 'reine' || m.sabre || m.crane >= 1 ? 32 : 28);
    m.cx = ailes ? -2 : (m.crane >= 1 ? 3 : 1); m.cy = 0;
    m.Sp = m.S; m.cxp = m.cx; m.cyp = 2.5;   // profil : les pieds touchent y = 7,05
    return m;
  }

  // ---------- Peinture : une pièce = remplissage de couleur (passe couleur) ou dôme de hauteur (passe relief) ----------
  // P : { c: contexte couleur, r: contexte relief } ; la passe relief dessine en « lighten » sur fond noir :
  // R = hauteur (dôme), G = masque de pièce (40 pattes, 128 corps, 255 gastre).
  function ellipse(P, x, y, rx, ry, rot, couleur, h, masque, assomb) {
    const c = P.c, r = P.r;
    if (c) {
      c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(rx, ry);
      const g = c.createRadialGradient(-0.25, -0.3, 0.05, 0, 0, 1.02);
      g.addColorStop(0, rgb(couleur, 1.08)); g.addColorStop(0.75, rgb(couleur, 1)); g.addColorStop(1, rgb(couleur, assomb == null ? 0.62 : assomb));
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
    }
    if (r) {
      r.save(); r.translate(x, y); r.rotate(rot || 0); r.scale(rx, ry);
      const g = r.createRadialGradient(0, 0, 0, 0, 0, 1);
      const hh = Math.round(255 * h), m = masque;
      g.addColorStop(0, 'rgb(' + hh + ',' + m + ',0)'); g.addColorStop(0.55, 'rgb(' + Math.round(hh * 0.84) + ',' + m + ',0)');
      g.addColorStop(0.85, 'rgb(' + Math.round(hh * 0.52) + ',' + m + ',0)'); g.addColorStop(1, 'rgb(' + Math.round(hh * 0.1) + ',' + m + ',0)');
      r.fillStyle = g; r.beginPath(); r.arc(0, 0, 1, 0, TAU); r.fill(); r.restore();
    }
  }
  // trait (patte, antenne) : cylindre ; en relief, trois passes (bord bas, âme haute)
  function trait(P, pts, largeur, couleur, h, masque, courbe) {
    const tracer = (ctx) => {
      ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
      if (courbe && pts.length === 6) ctx.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
      else for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.stroke();
    };
    if (P.c) { P.c.strokeStyle = rgb(couleur, 0.85); P.c.lineWidth = largeur; tracer(P.c); P.c.strokeStyle = rgb(couleur, 1.05); P.c.lineWidth = largeur * 0.55; tracer(P.c); }
    if (P.r) {
      const hh = Math.round(255 * h);
      P.r.strokeStyle = 'rgb(' + Math.round(hh * 0.35) + ',' + masque + ',0)'; P.r.lineWidth = largeur; tracer(P.r);
      P.r.strokeStyle = 'rgb(' + Math.round(hh * 0.75) + ',' + masque + ',0)'; P.r.lineWidth = largeur * 0.6; tracer(P.r);
      P.r.strokeStyle = 'rgb(' + hh + ',' + masque + ',0)'; P.r.lineWidth = largeur * 0.25; tracer(P.r);
    }
  }
  function chemin(P, fn, couleur, h, masque, cx, cy, rad) {
    if (P.c) {
      const g = P.c.createRadialGradient(cx - rad * 0.25, cy - rad * 0.3, rad * 0.05, cx, cy, rad);
      g.addColorStop(0, rgb(couleur, 1.08)); g.addColorStop(0.7, rgb(couleur, 1)); g.addColorStop(1, rgb(couleur, 0.6));
      P.c.fillStyle = g; P.c.beginPath(); fn(P.c); P.c.closePath(); P.c.fill();
    }
    if (P.r) {
      const hh = Math.round(255 * h);
      const g = P.r.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, 'rgb(' + hh + ',' + masque + ',0)'); g.addColorStop(0.6, 'rgb(' + Math.round(hh * 0.8) + ',' + masque + ',0)'); g.addColorStop(1, 'rgb(' + Math.round(hh * 0.15) + ',' + masque + ',0)');
      P.r.fillStyle = g; P.r.beginPath(); fn(P.r); P.r.closePath(); P.r.fill();
    }
  }
  // sillons (segments du gastre, sutures du mésosome) : un trait sombre en couleur, un creux en relief
  function sillon(P, fn, largeur, alpha) {
    if (P.c) { P.c.strokeStyle = 'rgba(0,0,0,' + alpha + ')'; P.c.lineWidth = largeur; P.c.beginPath(); fn(P.c); P.c.stroke(); }
    if (P.r) { P.r.save(); P.r.globalCompositeOperation = 'source-over'; P.r.globalAlpha = 0.35 * alpha; P.r.strokeStyle = '#000'; P.r.lineWidth = largeur * 1.4; P.r.beginPath(); fn(P.r); P.r.stroke(); P.r.restore(); }
  }
  function soies(P, rng, cx, cy, rx, ry, n, longueur, couleur) {
    if (!P.c || n <= 0) return;
    P.c.save(); P.c.strokeStyle = rgb(couleur, 2.4); P.c.globalAlpha = 0.5; P.c.lineWidth = 0.09;
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU, ex = cx + Math.cos(a) * rx * (0.92 + rng() * 0.08), ey = cy + Math.sin(a) * ry * (0.92 + rng() * 0.08);
      const la = a + (rng() - 0.5) * 0.8, l = longueur * (0.6 + rng() * 0.6);
      P.c.beginPath(); P.c.moveTo(ex, ey); P.c.lineTo(ex + Math.cos(la) * l - 0.15 * l, ey + Math.sin(la) * l); P.c.stroke();
    }
    P.c.restore();
  }
  function aile(P, x0, y0, longueur, largeur, angle, opacite) {
    const forme = (g) => { g.moveTo(0, 0); g.bezierCurveTo(longueur * 0.3, -largeur, longueur * 0.85, -largeur * 0.9, longueur, -largeur * 0.15); g.bezierCurveTo(longueur * 0.9, largeur * 0.5, longueur * 0.4, largeur * 0.55, 0, 0); };
    if (P.c) {
      P.c.save(); P.c.translate(x0, y0); P.c.rotate(angle);
      const g = P.c.createLinearGradient(0, 0, longueur, 0);
      g.addColorStop(0, 'rgba(210,200,190,' + (0.55 * opacite) + ')'); g.addColorStop(0.5, 'rgba(225,230,240,' + (0.32 * opacite) + ')'); g.addColorStop(1, 'rgba(230,235,245,' + (0.22 * opacite) + ')');
      P.c.fillStyle = g; P.c.beginPath(); forme(P.c); P.c.fill();
      P.c.strokeStyle = 'rgba(70,55,45,' + (0.55 * opacite) + ')'; P.c.lineWidth = 0.12;
      P.c.beginPath(); P.c.moveTo(0, 0); P.c.lineTo(longueur * 0.92, -largeur * 0.3); P.c.moveTo(longueur * 0.25, -largeur * 0.35); P.c.lineTo(longueur * 0.6, largeur * 0.25); P.c.moveTo(longueur * 0.45, -largeur * 0.6); P.c.lineTo(longueur * 0.55, 0); P.c.stroke();
      P.c.fillStyle = 'rgba(60,45,35,' + (0.6 * opacite) + ')'; P.c.beginPath(); P.c.ellipse(longueur * 0.62, -largeur * 0.5, longueur * 0.06, largeur * 0.1, 0, 0, TAU); P.c.fill();
      P.c.restore();
    }
    if (P.r) { P.r.save(); P.r.translate(x0, y0); P.r.rotate(angle); P.r.fillStyle = 'rgb(150,30,0)'; P.r.beginPath(); forme(P.r); P.r.fill(); P.r.restore(); }
  }

  function rngFixe(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function mandibule(P, x, y, rot, L, s, couleur) {
    const f = (g) => { g.moveTo(-0.2, -0.5 * s); g.quadraticCurveTo(L * 0.7, -0.75 * s, L, 0.05 * s); g.quadraticCurveTo(L * 0.6, 0.5 * s, -0.05, 0.5 * s); g.closePath(); };
    if (P.c) {
      P.c.save(); P.c.translate(x, y); P.c.rotate(rot);
      P.c.fillStyle = rgb(couleur, 0.8); P.c.beginPath(); f(P.c); P.c.fill();
      P.c.strokeStyle = 'rgba(0,0,0,.5)'; P.c.lineWidth = 0.12; for (let k = 1; k < 5; k++) { const tx = L * k / 5; P.c.beginPath(); P.c.moveTo(tx, 0.1 * s); P.c.lineTo(tx - 0.15, 0.35 * s); P.c.stroke(); }
      P.c.restore();
    }
    if (P.r) { P.r.save(); P.r.translate(x, y); P.r.rotate(rot); P.r.fillStyle = 'rgb(150,128,0)'; P.r.beginPath(); f(P.r); P.r.fill(); P.r.restore(); }
  }

  // ---------- Vue de dessus ----------
  function dessus(P, m, phase, vol) {
    const C = m.c, ph = phase;
    const kp = m.pattes, gx = -4.85 - (m.gastre - 1) * 3.6 - (m.forme === 'myrmicine' || m.forme === 'doryline' ? 1.1 : 0);
    const grx = 4.55 * m.gastre, gry = 3.25 * (m.forme === 'doryline' ? 0.85 : 1) * Math.sqrt(m.gastre);
    const mx = 2.35, mk = m.meso;
    const hx = 6.1 + (m.tete - 1) * 1.4 + (mk - 1) * 1.2, hr = 2.6 * m.tete;
    const rng = rngFixe(7 + (m.espece.length * 31));

    // 1. pattes (trépieds alternés) : trois articles, la patte levée se replie et monte
    const anchorX = [4.15, 2.85, 1.55].map(v => (v - 2.35) * mk + mx), footDX = [4.8, 0.2, -4.7], footY = [5.7, 6.9, 6.6];
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const p = ph + (s > 0 ? (i === 1 ? 0 : Math.PI) : (i === 1 ? Math.PI : 0));
      const sw = Math.sin(p) * 1.9, lev = Math.max(0, Math.cos(p));
      const rep = vol ? 0.55 : 1 - lev * 0.28;
      const ax = anchorX[i], ay = s * 1.35 * mk;
      const fx = ax + (footDX[i] * kp + sw) * rep, fy = s * (footY[i] * kp * rep + 0.6);
      const kx = lerp(ax, fx, 0.42) + (i === 0 ? 0.5 : i === 2 ? -0.5 : 0) * kp, ky = lerp(ay, fy, 0.6) + s * 0.9 * kp;
      const tx = lerp(kx, fx, 0.72), ty = lerp(ky, fy, 0.7) + s * 0.25;
      const h = 0.34 + lev * 0.22;
      trait(P, [ax, ay, kx, ky], 1.0 * Math.sqrt(kp), C.pattes, h + 0.08, 40);
      trait(P, [kx, ky, tx, ty], 0.7 * Math.sqrt(kp), C.pattes, h, 40);
      trait(P, [tx, ty, fx, fy], 0.42, C.pattes, h - 0.05, 40);
      ellipse(P, kx, ky, 0.5, 0.5, 0, C.pattes, h + 0.1, 40, 0.7);
    }
    // 2. ailes déployées (en vol)
    if (m.ailes && vol) {
      const bat = Math.sin(ph) * 0.35;
      for (const s of [-1, 1]) { aile(P, mx + 0.6, s * 1.2, 15 * mk, 3.2, s * (1.25 + bat), 0.75); aile(P, mx - 0.6, s * 1.0, 10.5 * mk, 2.4, s * (1.75 + bat), 0.6); }
    }
    // 3. gastre segmenté (masque « gastre » pour le jabot et le traceur)
    ellipse(P, gx, 0, grx, gry, -0.045, C.gastre, 1, 255);
    for (const k of [-0.42, -0.18, 0.08]) {
      const xx = gx + k * grx, yy = gry * 0.96 * Math.sqrt(Math.max(0, 1 - k * k));
      sillon(P, (c) => { c.moveTo(xx, -yy); c.quadraticCurveTo(xx + 0.55, 0, xx, yy); }, 0.34, 0.55);
    }
    soies(P, rng, gx, 0, grx, gry, Math.round(m.poils * 46), 0.9, C.gastre);
    if (m.forme === 'dolichoderine') sillon(P, (c) => { c.moveTo(gx + grx * 0.75, -gry * 0.7); c.quadraticCurveTo(gx + grx * 1.02, 0, gx + grx * 0.75, gry * 0.7); }, 0.3, 0.4);
    // 4. pétiole : une écaille (formicines), deux nœuds (myrmicines, dorylines), plat (dolichodérines)
    if (m.forme === 'myrmicine' || m.forme === 'doryline') {
      ellipse(P, -0.35, 0, 0.75, 0.62, 0, C.thorax, 0.55, 128);
      ellipse(P, -1.75, 0, 0.9, 0.95 * (m.forme === 'doryline' ? 0.95 : 1.1), 0, C.gastre, 0.62, 128);
    } else if (m.forme === 'dolichoderine') {
      ellipse(P, -0.25, 0, 0.55, 0.85, 0, C.thorax, 0.4, 128);
    } else ellipse(P, -0.2, 0, 0.74, 1.05, 0.08, C.thorax, 0.55, 128);
    // 5. mésosome (pronotum, mésonotum, propodéum), sutures, épines
    const W = (m.caste === 'reine' || m.caste === 'male') ? 1.25 : 1;
    const mesoPath = (c) => {
      c.moveTo(mx - 2.25 * mk, -1.05 * W); c.bezierCurveTo(mx - 1.4 * mk, -1.95 * W, mx + 1.1 * mk, -2.1 * W, mx + 2.45 * mk, -0.8 * W);
      c.bezierCurveTo(mx + 2.8 * mk, -0.2, mx + 2.8 * mk, 0.2, mx + 2.45 * mk, 0.8 * W);
      c.bezierCurveTo(mx + 1.1 * mk, 2.1 * W, mx - 1.4 * mk, 1.95 * W, mx - 2.25 * mk, 1.05 * W);
    };
    chemin(P, mesoPath, C.thorax, 0.86, 128, mx + 0.2, 0, 2.6 * mk);
    sillon(P, (c) => { c.moveTo(mx - 0.7 * mk, -1.7 * W); c.quadraticCurveTo(mx - 0.2 * mk, 0, mx - 0.7 * mk, 1.7 * W); }, 0.3, 0.5);
    sillon(P, (c) => { c.moveTo(mx + 0.9 * mk, -1.75 * W); c.quadraticCurveTo(mx + 1.35 * mk, 0, mx + 0.9 * mk, 1.75 * W); }, 0.3, 0.5);
    if (m.ailes || m.caste === 'reine') for (const s of [-1, 1]) ellipse(P, mx + 0.2, s * 1.55 * W, 0.6, 0.35, 0, C.thorax, 0.7, 128, 0.5);
    if (m.epines >= 1) for (const s of [-1, 1]) trait(P, [mx - 1.9 * mk, s * 0.6, mx - 3.0 * mk, s * 1.5], 0.32, C.thorax, 0.7, 128);
    if (m.epines >= 3) for (const s of [-1, 1]) { trait(P, [mx + 1.9 * mk, s * 1.3, mx + 2.4 * mk, s * 2.3], 0.34, C.thorax, 0.75, 128); trait(P, [mx + 0.4 * mk, s * 1.4, mx + 0.2 * mk, s * 2.2], 0.28, C.thorax, 0.7, 128); }
    soies(P, rng, mx, 0, 2.3 * mk, 1.8 * W, Math.round(m.poils * 22), 0.7, C.thorax);
    // ailes repliées par-dessus le gastre
    if (m.ailes && !vol) for (const s of [-1, 1]) { aile(P, mx + 0.4, s * 0.8, 15 * mk, 2.6, Math.PI + s * 0.12, 0.9); aile(P, mx - 0.4, s * 0.6, 11 * mk, 2.0, Math.PI + s * 0.2, 0.7); }
    // 6. cou et tête : antennes coudées, mandibules, capsule, yeux
    ellipse(P, hx + 0.25, 0, 1.05, 0.95, 0, C.thorax, 0.6, 128);
    const hcx = hx + 1.55 * m.tete, hrx = hr * (m.forme === 'doryline' ? 1.05 : 1), hry = hr * (m.forme === 'doryline' ? 0.82 : 0.93);
    const sa = m.ant, sc = m.forme === 'doryline' ? 0.85 : 1;
    for (const s of [-1, 1]) {
      const pa = ph * 0.5 + s * 1.3;
      const bx = hcx + hrx * 0.62, by = s * hry * 0.42;
      const kx = bx + 1.6 * sa * sc + 0.4, ky = s * (hry * 0.62 + 1.4 * sa);
      const ex = kx + (2.6 + Math.sin(pa) * 0.45) * sa, ey = s * (Math.abs(ky) + (0.9 + Math.cos(pa) * 0.6) * sa) - s * 0.3;
      trait(P, [bx, by, kx, ky], 0.5, C.pattes, 0.62, 40);
      trait(P, [kx, ky, (kx + ex) / 2 + 0.3, (ky + ey) / 2 + s * 0.25, ex, ey], 0.44, C.pattes, 0.55, 40, true);
      ellipse(P, ex, ey, 0.38 * sa, 0.3 * sa, 0, C.pattes, 0.6, 40, 0.8);
    }
    const mo = 0.32 + 0.12 * Math.sin(ph * 0.5);
    for (const s of [-1, 1]) {
      const bx = hcx + hrx * 0.8, by = s * hry * 0.34;
      if (m.sabre) trait(P, [bx, by, bx + 3.2, s * (hry * 0.55 + 1.6), bx + 5.2, s * 0.6], 0.55, '#3a2412', 0.7, 128, true);
      else mandibule(P, bx, by, s * (0.3 + mo * 0.4), 2.4 * m.mand * (m.crane ? 1.15 : 1), s, C.tete);
    }
    if (m.crane) {
      const cr = (c) => {
        c.moveTo(hcx + hrx * 0.95, 0); c.bezierCurveTo(hcx + hrx * 0.9, -hry * 0.9, hcx - hrx * 0.2, -hry * 1.12, hcx - hrx * 0.8, -hry * 0.55);
        c.quadraticCurveTo(hcx - hrx * 0.55, 0, hcx - hrx * 0.8, hry * 0.55);
        c.bezierCurveTo(hcx - hrx * 0.2, hry * 1.12, hcx + hrx * 0.9, hry * 0.9, hcx + hrx * 0.95, 0);
      };
      chemin(P, cr, C.tete, 0.82, 128, hcx, 0, hrx * 1.05);
      sillon(P, (c) => { c.moveTo(hcx - hrx * 0.62, 0); c.lineTo(hcx + hrx * 0.2, 0); }, 0.25, 0.4);
      if (m.epines >= 3) for (const s of [-1, 1]) trait(P, [hcx - hrx * 0.65, s * hry * 0.62, hcx - hrx * 1.0, s * hry * 0.9], 0.3, C.tete, 0.7, 128);
    } else ellipse(P, hcx, 0, hrx, hry, 0, C.tete, 0.82, 128);
    soies(P, rng, hcx, 0, hrx, hry, Math.round(m.poils * 14), 0.55, C.tete);
    if (m.yeux > 0.2) for (const e of [-1, 1]) {
      const ex = hcx + hrx * 0.18, ey = e * hry * 0.74, ry = 0.46 * m.yeux, rx = 0.68 * m.yeux;
      ellipse(P, ex, ey, rx, ry, e * 0.35, '#0b0807', 0.95, 128, 0.9);
      if (P.c) { P.c.fillStyle = 'rgba(160,160,150,0.18)'; for (let k = 0; k < 5; k++) { P.c.beginPath(); P.c.arc(ex - rx * 0.4 + k * rx * 0.2, ey + ((k % 2) - 0.5) * ry * 0.5, 0.07, 0, TAU); P.c.fill(); } }
    }
    sillon(P, (c) => { c.moveTo(hcx + hrx * 0.55, -hry * 0.4); c.quadraticCurveTo(hcx + hrx * 0.85, 0, hcx + hrx * 0.55, hry * 0.4); }, 0.22, 0.35);
  }

  // ---------- Profil (tête vers +x, pattes vers +y ; le sol est à y = 7,05) ----------
  function profil(P, m, phase) {
    const C = m.c, ph = phase, kp = m.pattes, mk = m.meso;
    const sol = 7.05;
    const gxp = -4.7 - (m.gastre - 1) * 3.4 - (m.forme === 'myrmicine' || m.forme === 'doryline' ? 1.1 : 0), grx = 4.55 * m.gastre, gry = 2.9 * Math.sqrt(m.gastre) * (m.forme === 'doryline' ? 0.85 : 1);
    const hxp = 6.0 + (m.tete - 1) * 1.4 + (mk - 1) * 1.2;
    const rng = rngFixe(13 + m.espece.length * 7);
    const hips = [4.0, 2.85, 1.7].map(v => (v - 1.9) * mk + 1.9), dxs = [2.9, 0.15, -3.15];
    const hauteur = (m.pattes - 1) * 2.2;
    const dy = -hauteur;
    const kdx = [1.6, 0.4, -1.9], fdx = [5.2, 0.9, -5.6];
    const patte = (i, loin) => {
      const p = ph + (i % 2 ? 0 : Math.PI) + (loin ? Math.PI : 0), sw = Math.sin(p) * 1.8, lev = Math.max(0, Math.cos(p));
      const hx = hips[i] + (loin ? -0.3 : 0), hy = 1.0 + dy;
      const fx = hx + fdx[i] * kp + sw, fy = sol - lev * 1.1 - (loin ? 0.35 : 0);
      const kx = hx + kdx[i] * kp + sw * 0.35, ky = 0.2 + dy * 0.5 - lev * 0.6;
      const ax = lerp(kx, fx, 0.78) + (fdx[i] >= 0 ? 0.2 : -0.2), ay = lerp(ky, fy, 0.74);
      const c = loin ? 0.7 : 1, h = loin ? 0.22 : 0.48;
      trait(P, [hx, hy, kx, ky], 0.95 * c, C.pattes, h + 0.05, 40);
      trait(P, [kx, ky, (kx + ax) / 2 + (fdx[i] >= 0 ? 0.3 : -0.3), (ky + ay) / 2 - 0.2, ax, ay], 0.62 * c, C.pattes, h, 40, true);
      trait(P, [ax, ay, fx, fy], 0.38 * c, C.pattes, h - 0.05, 40);
      if (!loin) ellipse(P, kx, ky, 0.48, 0.48, 0, C.pattes, h + 0.08, 40, 0.7);
    };
    for (let i = 0; i < 3; i++) patte(i, true);
    if (m.ailes) aile(P, 1.6, -1.6 + dy, 15 * mk, 1.6, Math.PI - 0.05, 0.8);
    ellipse(P, gxp, -0.2 + dy, grx, gry, 0, C.gastre, 1, 255);
    for (const k of [-0.56, -0.22, 0.12, 0.42]) {
      const xx = gxp + k * grx, yy = gry * Math.sqrt(Math.max(0, 1 - k * k));
      sillon(P, (c) => { c.moveTo(xx, -0.2 + dy - yy + 0.2); c.quadraticCurveTo(xx + 0.55, -0.2 + dy - gry * 0.3, xx, -0.2 + dy + yy - 0.25); }, 0.32, 0.5);
    }
    soies(P, rng, gxp, -0.2 + dy, grx, gry, Math.round(m.poils * 40), 0.9, C.gastre);
    if (m.forme === 'myrmicine' || m.forme === 'doryline') {
      ellipse(P, -0.45, -0.55 + dy, 0.7, 0.75, 0, C.thorax, 0.55, 128);
      ellipse(P, -1.75, -0.45 + dy, 0.85, 0.95, 0, C.gastre, 0.6, 128);
    } else ellipse(P, -0.55, -0.4 + dy, 0.62, m.forme === 'dolichoderine' ? 0.6 : 1.05, 0.15, C.thorax, 0.55, 128);
    const ox = 1.9, oy = -0.5 + dy, W = (m.caste === 'reine' || m.caste === 'male') ? 1.25 : 1;
    const mp = (c) => {
      c.moveTo(ox - 2.75 * mk, oy + 0.35); c.bezierCurveTo(ox - 2.4 * mk, oy - 1.35 * W, ox - 1.15 * mk, oy - 2.05 * W, ox + 0.35 * mk, oy - 2.05 * W);
      c.bezierCurveTo(ox + 1.75 * mk, oy - 2.05 * W, ox + 2.75 * mk, oy - 1.35 * W, ox + 2.85 * mk, oy + 0.15);
      c.bezierCurveTo(ox + 2.9 * mk, oy + 1.05, ox + 2.05 * mk, oy + 1.5, ox + 1.15 * mk, oy + 1.45);
      c.bezierCurveTo(ox - 0.35 * mk, oy + 1.4, ox - 1.6 * mk, oy + 0.95, ox - 2.75 * mk, oy + 0.35);
    };
    chemin(P, mp, C.thorax, 0.86, 128, ox, oy - 0.6, 2.8 * mk);
    sillon(P, (c) => { c.moveTo(ox - 0.65 * mk, oy - 1.7); c.quadraticCurveTo(ox - 0.35 * mk, oy - 0.4, ox - 0.6 * mk, oy + 0.9); }, 0.28, 0.45);
    sillon(P, (c) => { c.moveTo(ox + 0.95 * mk, oy - 1.5); c.quadraticCurveTo(ox + 1.25 * mk, oy - 0.2, ox + 0.95 * mk, oy + 1.1); }, 0.28, 0.45);
    if (m.epines >= 1) trait(P, [ox - 2.3 * mk, oy - 0.6, ox - 3.3 * mk, oy - 1.9], 0.3, C.thorax, 0.7, 128);
    if (m.epines >= 3) { trait(P, [ox + 1.8 * mk, oy - 1.8, ox + 2.2 * mk, oy - 2.9], 0.3, C.thorax, 0.7, 128); trait(P, [ox + 0.2 * mk, oy - 2.0, ox - 0.1 * mk, oy - 2.8], 0.26, C.thorax, 0.7, 128); }
    soies(P, rng, ox, oy - 0.4, 2.6 * mk, 1.7, Math.round(m.poils * 18), 0.7, C.thorax);
    const hcx = hxp + 1.55 * m.tete, hcy = -0.6 + dy, hrx = 2.45 * m.tete, hry = 2.0 * m.tete * (m.crane ? 1.1 : 1);
    ellipse(P, hxp + 0.1, -0.55 + dy, 0.95, 0.9, 0, C.thorax, 0.6, 128);
    const sa = m.ant;
    const antenne = (s, loin) => {
      const wob = Math.sin(ph * 0.5 + s * 1.3) * 0.45;
      const bx = hcx + hrx * 0.1, by = hcy - hry * 0.42, kx = bx + 1.9 * sa, ky = by - 1.4 * sa + s * 0.25;
      const ex = kx + 2.4 * sa + wob, ey = ky + 1.15 * sa + Math.sin(ph * 0.5 + s) * 0.5;
      trait(P, [bx, by, kx, ky], loin ? 0.4 : 0.5, C.pattes, loin ? 0.3 : 0.6, 40);
      trait(P, [kx, ky, kx + 1.3 * sa, ky - 0.2, ex, ey], loin ? 0.36 : 0.44, C.pattes, loin ? 0.3 : 0.55, 40, true);
      if (!loin) ellipse(P, ex, ey, 0.32, 0.28, 0, C.pattes, 0.6, 40, 0.8);
    };
    antenne(-1, true);
    ellipse(P, hcx, hcy, hrx, hry, 0, C.tete, 0.82, 128);
    soies(P, rng, hcx, hcy, hrx, hry, Math.round(m.poils * 12), 0.5, C.tete);
    if (m.yeux > 0.2) ellipse(P, hcx + hrx * 0.22, hcy - hry * 0.36, 0.64 * m.yeux, 0.42 * m.yeux, -0.2, '#0b0807', 0.95, 128, 0.9);
    if (m.sabre) trait(P, [hcx + hrx * 0.8, hcy + hry * 0.3, hcx + hrx * 0.8 + 3, hcy + hry * 0.6, hcx + hrx * 0.8 + 5, hcy - 0.4], 0.55, '#3a2412', 0.7, 128, true);
    else {
      const mo = 0.35 + 0.15 * Math.sin(ph * 0.5), L = 2.25 * m.mand;
      const f = (g) => { g.moveTo(-0.25, 0.5); g.quadraticCurveTo(L * 0.7, 0.8, L, 0.12); g.quadraticCurveTo(L * 0.6, 0.32, -0.05, 0.05); g.closePath(); };
      if (P.c) { P.c.save(); P.c.translate(hcx + hrx * 0.83, hcy + hry * 0.32); P.c.rotate(0.22 + mo * 0.5); P.c.fillStyle = rgb(C.tete, 0.8); P.c.beginPath(); f(P.c); P.c.fill(); P.c.restore(); }
      if (P.r) { P.r.save(); P.r.translate(hcx + hrx * 0.83, hcy + hry * 0.32); P.r.rotate(0.22 + mo * 0.5); P.r.fillStyle = 'rgb(140,128,0)'; P.r.beginPath(); f(P.r); P.r.fill(); P.r.restore(); }
    }
    antenne(1, false);
    for (let i = 0; i < 3; i++) patte(i, false);
  }

  // ---------- Atlas ----------
  // liste : [{ espece, caste, ailes }] ; F : côté d'une image en pixels (marge comprise)
  // Rend { albedo: canvas, normales: Uint8Array RGBA (nx, ny, hauteur, masque), w, h, F,
  //        morphes: { id: { m, dessus: [uv x8], profil: [uv x8], vol: [uv x8], S, cx, cy, Sp, cxp, cyp } } }
  // uv = [u0, v0, du, dv] sur la zone utile d'une image ; S = côté de cette zone en unités du dessin.
  function cuire(liste, F, toile) {      // toile(w, h) : un OffscreenCanvas dans le travailleur
    F = F || 128;
    const marge = Math.max(2, Math.round(F * 0.04));
    const morphes = liste.map(o => morphe(o.espece, o.caste || 'ouvriere', o.ailes));
    let nImages = 0; for (const m of morphes) nImages += PHASES * (m.ailes ? 3 : 2);
    const maxCol = Math.max(1, Math.floor(4096 / F));
    const cols = Math.min(maxCol, Math.ceil(Math.sqrt(nImages)));
    const rows = Math.ceil(nImages / cols);
    const w = cols * F, h = rows * F;
    const faire = toile || ((l, ht) => { const c = document.createElement('canvas'); c.width = l; c.height = ht; return c; });
    const cA = faire(w, h), cR = faire(w, h);
    const gA = cA.getContext('2d', { willReadFrequently: true }), gR = cR.getContext('2d', { willReadFrequently: true });
    gR.fillStyle = '#000'; gR.fillRect(0, 0, w, h);
    gR.globalCompositeOperation = 'lighten';
    const res = { w, h, F, morphes: {} };
    let k = 0;
    const place = (fn, S, cx, cy) => {
      const col = k % cols, row = (k / cols) | 0; k++;
      const x0 = col * F, y0 = row * F, sc = (F - 2 * marge) / S;
      for (const g of [gA, gR]) { g.save(); g.beginPath(); g.rect(x0, y0, F, F); g.clip(); g.setTransform(sc, 0, 0, sc, x0 + F / 2 - cx * sc, y0 + F / 2 - cy * sc); g.lineCap = 'round'; g.lineJoin = 'round'; }
      fn({ c: gA, r: gR });
      gA.restore(); gR.restore();
      return [(x0 + marge) / w, (y0 + marge) / h, (F - 2 * marge) / w, (F - 2 * marge) / h];
    };
    for (const m of morphes) {
      const e = { m, dessus: [], profil: [], vol: [], S: m.S, cx: m.cx, cy: m.cy, Sp: m.Sp, cxp: m.cxp, cyp: m.cyp };
      for (let i = 0; i < PHASES; i++) { const ph = i / PHASES * TAU; e.dessus.push(place(P => dessus(P, m, ph, false), m.S, m.cx, m.cy)); }
      for (let i = 0; i < PHASES; i++) { const ph = i / PHASES * TAU; e.profil.push(place(P => profil(P, m, ph), m.Sp, m.cxp, m.cyp)); }
      if (m.ailes) for (let i = 0; i < PHASES; i++) { const ph = i / PHASES * TAU; e.vol.push(place(P => dessus(P, m, ph, true), m.S, m.cx, m.cy)); }
      res.morphes[m.id] = e;
    }
    // normales par différences centrées sur la hauteur (R) ; masque (G) gardé en alpha
    const src = gR.getImageData(0, 0, w, h).data;
    const alb = gA.getImageData(0, 0, w, h).data;
    const out = new Uint8Array(w * h * 4);
    const force = 2.6 * (F / 128);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (alb[i + 3] < 2) { out[i] = 128; out[i + 1] = 128; out[i + 2] = 0; out[i + 3] = 0; continue; }
        const xm = x > 0 ? i - 4 : i, xp = x < w - 1 ? i + 4 : i, ym = y > 0 ? i - w * 4 : i, yp = y < h - 1 ? i + w * 4 : i;
        const dx = (src[xp] - src[xm]) / 255, dy = (src[yp] - src[ym]) / 255;
        let nx = -dx * force, ny = -dy * force; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l;
        out[i] = Math.round((nx * 0.5 + 0.5) * 255); out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        out[i + 2] = src[i]; out[i + 3] = src[i + 1];
      }
    }
    res.albedo = cA; res.normales = out; res.relief = cR;
    return res;
  }

  // ---------- Bouchons : visiteurs dessinés quand les planches manquent ----------
  // Petit animal stylisé (vue de dessus, tête vers le haut, -y) dans un carré de côté 1 centré.
  function visiteurBouchon(g, v) {
    const c = v.couleur || '#444';
    g.save(); g.lineCap = 'round';
    const corps = (rx, ry, y, col) => { const gr = g.createRadialGradient(-rx * 0.3, y - ry * 0.4, 0, 0, y, Math.max(rx, ry)); gr.addColorStop(0, rgb(col, 1.4)); gr.addColorStop(1, rgb(col, 0.6)); g.fillStyle = gr; g.beginPath(); g.ellipse(0, y, rx, ry, 0, 0, TAU); g.fill(); };
    if (v.deplacement === 'rampe') {
      corps(0.14, 0.46, 0, c);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 0.01; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(-0.13, i * 0.09); g.lineTo(0.13, i * 0.09); g.stroke(); }
      if (v.id === 'escargot') { const gr = g.createRadialGradient(-0.05, 0.05, 0.02, 0, 0.08, 0.32); gr.addColorStop(0, '#d8b88a'); gr.addColorStop(0.6, '#8a5f3a'); gr.addColorStop(1, '#4a3020'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0.08, 0.3, 0, TAU); g.fill(); }
    } else {
      g.strokeStyle = rgb(c, 0.6); g.lineWidth = 0.03;
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = -0.08 + i * 0.12; g.beginPath(); g.moveTo(0, y); g.lineTo(s * 0.3, y - 0.06 + i * 0.08); g.lineTo(s * 0.42, y + 0.06 + i * 0.12); g.stroke(); }
      corps(0.17, 0.26, 0.1, c); corps(0.12, 0.09, -0.24, c);
      if (v.id === 'coccinelle') { g.fillStyle = '#111'; for (const p of [[0, 0.1], [-0.08, 0.0], [0.08, 0.0], [-0.09, 0.2], [0.09, 0.2]]) { g.beginPath(); g.arc(p[0], p[1], 0.035, 0, TAU); g.fill(); } }
      g.beginPath(); g.moveTo(-0.04, -0.32); g.lineTo(-0.16, -0.48); g.moveTo(0.04, -0.32); g.lineTo(0.16, -0.48); g.stroke();
    }
    g.restore();
  }

  FOU.sprites = { cuire, morphe, PHASES, UNITES_CORPS, visiteurBouchon };
  (FOU.fabriques || (FOU.fabriques = {})).sprites = fabrique;
})(window.FOU = window.FOU || {});

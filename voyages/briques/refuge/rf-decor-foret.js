/* Le refuge vivant — rf-decor-foret.js (agent F, v2) : le village des terriers, en low poly doux.
   Un talus au bord d'une lisière, tranché à la verticale : treize terriers voûtés, sur deux rangées, s'ouvrent dans la
   face coupée (diorama toujours ouvert, sans « dedans » à actionner) ; sol plat devant, dalle de lisière au-dessus.
   Au milieu de la clairière : le vieux chêne (sa branche porte la liane et un petit palier de planches : les Hautes
   Branches) et la bauge à ses pieds. Devant : le ruisseau (gué, pont de racines, mare au nénuphar), le verger de
   l'ancien temps, la prairie. Même mise en page, mêmes cellules, même graphe et mêmes agrès que la version 1 ;
   tout ce qui change est la fabrication : couleurs de sommets, facettes, un matériau commun, trois textures peintes
   (toile de fond, face coupée, sol), aucune ombre portée (les contacts sont peints ou cuits dans les sommets).

   Contrat : RF.decors.foret.creer(THREE, KIT, graine) → decor   (kit v2 : refuge2/KIT-LOWPOLY.md)
     racine, village 'foret', version 2, style 'lowpoly', toile, cameras, bornes, obstacles, mesures
     nav { points, aretes, courbe… }   styles : walk, tube (galerie, racine creuse), steps (marches), chute, pont, saut
     cellules [{ id, nom, etage, entree, point, centre, rayon, sol, places, petits, reserve, capacite, cote, bornes }]
     bauge (KIT.creerBauge)   agres [{ id, type, nom, famille, ancres, point, etat, animer(t, etat) }]
     sources [{ id, type, nom, fruit, pos, point, cueillette, stock, max, au, cueillir(), secouer() }]   fruits
     hauteur(x, z) : altitude du sol où l'on marche ; eau(x, z) ; secouer(id) ; creuser(id, niveau) ; coupe(k) (sans effet)
     ambiance(h) : clés v1 + clés lp* du matériau commun ; animer(dt, t, h) ; heureDoree 0,40 ; heureNuit 0,95
   Repère : y vers le haut, la caméra regarde vers −z ; la face coupée est le plan z = ZC, tournée vers +z ; les créatures
   marchent dans les terriers au plan z = ZN, à 0,62 derrière la face. Rayon d'une créature adulte : 0,25. */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  RF.decors = RF.decors || {};

  // ------------------------------------------------------------------ géométrie du village (inchangée)
  const ZC = -3;        // plan de la face coupée
  const PROF = 1.3;     // profondeur des terriers derrière la face
  const ZN = ZC - 0.62; // plan où l'on marche dans les galeries
  const PEAU = 2.6;     // largeur du parvis au pied du talus
  const XC = 21;        // demi-largeur de la partie creusée
  const XW = 28;        // demi-largeur construite (la caméra ne va pas plus loin)
  const NIVEAU_EAU = -0.2;
  const BAUGE = { x: 0, z: 3.85, r: 1.55, prof: 0.42 };
  const CHENE = { x: 0, z: 0.85 };
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lit = (x) => 7.2 + 1.5 * Math.sin(0.15 * x + 0.6) + 0.55 * Math.sin(0.41 * x + 1.7);     // axe du ruisseau
  const largeur = (x) => 0.95 + 0.2 * Math.sin(0.53 * x + 0.4) + 1.15 * Math.exp(-((x + 9.5) * (x + 9.5)) / 7);   // mare vers x = −9,5
  const hautTalus = (x) => 5.3 + 0.32 * Math.sin(0.21 * x + 0.8) + 0.18 * Math.sin(0.57 * x + 2.1);
  const XTUN = -23.2, XMAR = 23.2, XPONT = 11, XGUE = -3.2;

  // ------------------------------------------------------------------ outils géométriques 2D
  // courbes de niveau d'un champ f(x, y) (négatif dedans) par carrés marchants → boucles fermées [[x, y], …]
  function* contourer(f, x0, x1, y0, y1, pas) {
    const nx = Math.round((x1 - x0) / pas), ny = Math.round((y1 - y0) / pas), W = nx + 1;
    const v = new Float32Array(W * (ny + 1));
    for (let j = 0; j <= ny; j++) { yield; for (let i = 0; i <= nx; i++) v[j * W + i] = f(x0 + i * pas, y0 + j * pas); }
    const pts = new Map(), adj = new Map();
    // arête horizontale (i, j)-(i+1, j) : clé 2(jW+i) ; verticale (i, j)-(i, j+1) : clé 2(jW+i)+1
    const clefH = (i, j) => 2 * (j * W + i), clefV = (i, j) => 2 * (j * W + i) + 1;
    const point = (k, a, b, horiz, i, j) => {
      let p = pts.get(k); if (p) return k;
      const t = a / (a - b);
      p = horiz ? [x0 + (i + t) * pas, y0 + j * pas] : [x0 + i * pas, y0 + (j + t) * pas]; pts.set(k, p); return k;
    };
    const lier = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = v[j * W + i], b = v[j * W + i + 1], c = v[(j + 1) * W + i + 1], d = v[(j + 1) * W + i];
      const ia = a < 0, ib = b < 0, ic = c < 0, id = d < 0;
      if (ia === ib && ib === ic && ic === id) continue;
      const E = [];                                            // arêtes traversées : 0 bas, 1 droite, 2 haut, 3 gauche
      if (ia !== ib) E[0] = point(clefH(i, j), a, b, true, i, j);
      if (ib !== ic) E[1] = point(clefV(i + 1, j), b, c, false, i + 1, j);
      if (id !== ic) E[2] = point(clefH(i, j + 1), d, c, true, i, j + 1);
      if (ia !== id) E[3] = point(clefV(i, j), a, d, false, i, j);
      const n = E.filter((e) => e !== undefined).length;
      if (n === 2) { const l = E.filter((e) => e !== undefined); lier(l[0], l[1]); }
      else if (n === 4) {
        const centre = (a + b + c + d) / 4 < 0;
        if (ia === ic) { if (ia === centre) { lier(E[0], E[1]); lier(E[2], E[3]); } else { lier(E[3], E[0]); lier(E[1], E[2]); } }
        else if (ib === centre) { lier(E[3], E[0]); lier(E[1], E[2]); } else { lier(E[0], E[1]); lier(E[2], E[3]); }
      }
    }
    const vu = new Set(), boucles = [];
    for (const [k0] of adj) {
      if (vu.has(k0)) continue;
      const b = [k0]; vu.add(k0); let prec = -1, k = k0;
      for (;;) {
        const vs = adj.get(k); let nxt = vs[0] === prec && vs.length > 1 ? vs[1] : vs[0];
        if (nxt === prec && vs.length > 1) nxt = vs[1];
        if (nxt === k0 || vu.has(nxt)) break;
        vu.add(nxt); b.push(nxt); prec = k; k = nxt;
      }
      if (b.length > 5) boucles.push(b.map((q) => pts.get(q)));
    }
    return boucles;
  }
  const aire = (L) => { let s = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
  function rdp(P, tol) {                                       // Douglas–Peucker sur une polyligne
    if (P.length < 3) return P.slice();
    const a = P[0], b = P[P.length - 1]; let dm = 0, im = 0; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9;
    for (let i = 1; i < P.length - 1; i++) { const d = Math.abs((P[i][0] - a[0]) * dy - (P[i][1] - a[1]) * dx) / L; if (d > dm) { dm = d; im = i; } }
    if (dm <= tol) return [a, b];
    return rdp(P.slice(0, im + 1), tol).slice(0, -1).concat(rdp(P.slice(im), tol));
  }
  function simplifier(L, tol) {                                // boucle fermée
    let k = 0, dm = -1; for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i][0] - L[0][0], L[i][1] - L[0][1]); if (d > dm) { dm = d; k = i; } }
    const A = L.slice(0, k + 1), B = L.slice(k).concat([L[0]]);
    return rdp(A, tol).slice(0, -1).concat(rdp(B, tol).slice(0, -1));
  }

  // ------------------------------------------------------------------ peintures (canevas)
  const pinceau = (cv) => cv.getContext('2d', { alpha: false });
  function texture(THREE, cv) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }

  // face coupée : strates (feutre de racines, humus, terre brune, argile ocre) en polygones ondulés, lit de cailloux,
  // poches grises, grain, ombres douces autour des ouvertures (boucles) ; R = [x0, y0, x1, y1] du monde
  function* peindreFace(THREE, R, hT, boucles, rnd, etat) {
    const W = 3200, H = 400;
    if (etat.base) { const c = pinceau(etat.cv); c.drawImage(etat.base, 0, 0); yield* halos(c, R, boucles, W, H); etat.tex.needsUpdate = true; return etat.tex; }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = pinceau(cv);
    const X = (x) => (x - R[0]) / (R[2] - R[0]) * W, Y = (y) => (R[3] - y) / (R[3] - R[1]) * H, S = W / (R[2] - R[0]);
    const ond = (x, k) => Math.sin(x * 0.22 + 1.3 + k) * 0.2 + 0.07 * Math.sin(x * 1.1 + k * 3) + 0.03 * Math.sin(x * 3.1 + k);
    c.fillStyle = '#b4885a'; c.fillRect(0, 0, W, H);
    const bandes = [[3.1, '#a87a4c'], [2.2, '#94683f'], [0.95, '#7a5234'], [0.22, '#5a3c26'], [0.0, '#5a5430']];   // [profondeur sous le haut, couleur]
    bandes.forEach(([d, col], k) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, Y(R[3]));
      for (let px = 0; px <= W; px += 4) { const x = R[0] + px / S; c.lineTo(px, Y(hT(x) - (d ? d + ond(x, k) : -0.5))); }
      c.lineTo(W, Y(R[3])); c.closePath(); c.fill();
      if (d) { c.strokeStyle = 'rgba(255,226,180,.2)'; c.lineWidth = 3; c.beginPath(); for (let px = 0; px <= W; px += 4) { const x = R[0] + px / S; const y = Y(hT(x) - d - ond(x, k)) + 4; px ? c.lineTo(px, y) : c.moveTo(px, y); } c.stroke();
        c.strokeStyle = 'rgba(40,22,10,.3)'; c.lineWidth = 2.2; c.beginPath(); for (let px = 0; px <= W; px += 4) { const x = R[0] + px / S; const y = Y(hT(x) - d - ond(x, k)); px ? c.lineTo(px, y) : c.moveTo(px, y); } c.stroke(); }
    });
    // lavis : taches claires et sombres douces
    for (let i = 0; i < 150; i++) { yield; const x = R[0] + rnd() * (R[2] - R[0]), y = R[1] + rnd() * (R[3] - R[1]), g = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), (0.4 + rnd() * 0.9) * S); const cl = rnd() < 0.5; g.addColorStop(0, cl ? 'rgba(255,230,190,.16)' : 'rgba(60,34,16,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(X(x) - 90, Y(y) - 90, 180, 180); }
    // lit de cailloux (bande pointillée vers 2,1 de profondeur) et poches d'argile grise
    for (let i = 0; i < 900; i++) { yield;
      const x = R[0] + rnd() * (R[2] - R[0]), y = hT(x) - 2.1 - ond(x, 1) + (rnd() - 0.5) * 0.2; if (y < 0 || y > R[3]) continue;
      c.fillStyle = `rgba(${196 + rnd() * 44 | 0},${176 + rnd() * 34 | 0},${146 + rnd() * 34 | 0},${0.55 + rnd() * 0.35})`; c.beginPath(); c.ellipse(X(x), Y(y), (0.03 + rnd() * 0.07) * S, (0.025 + rnd() * 0.04) * S, rnd() * 3, 0, TAU); c.fill();
    }
    for (let i = 0; i < 40; i++) { yield; const x = R[0] + rnd() * (R[2] - R[0]), y = rnd() * 3.0, g = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), (0.3 + rnd() * 0.5) * S); g.addColorStop(0, 'rgba(176,170,152,.45)'); g.addColorStop(1, 'rgba(176,170,152,0)'); c.fillStyle = g; c.fillRect(X(x) - 80, Y(y) - 60, 160, 120); }
    // grain
    for (let i = 0; i < 9000; i++) { yield; c.fillStyle = rnd() < 0.5 ? `rgba(255,236,200,${0.06 + rnd() * 0.12})` : `rgba(40,22,10,${0.08 + rnd() * 0.14})`; const s = 0.8 + rnd() * 2; c.fillRect(rnd() * W, rnd() * H, s, s); }
    etat.base = document.createElement('canvas'); etat.base.width = W; etat.base.height = H; yield; pinceau(etat.base).drawImage(cv, 0, 0); yield;
    yield* halos(c, R, boucles, W, H);
    etat.cv = cv; etat.tex = texture(THREE, cv); return etat.tex;
  }
  // ombres de contact autour des ouvertures : le contour flou est peint hors du trou
  function* halos(c, R, boucles, W, H) {
    const X = (x) => (x - R[0]) / (R[2] - R[0]) * W, Y = (y) => (R[3] - y) / (R[3] - R[1]) * H, S = W / (R[2] - R[0]);
    c.save(); c.shadowColor = 'rgba(30,16,6,.85)'; c.shadowBlur = 0.22 * S; c.fillStyle = 'rgba(30,16,6,1)';
    for (const L of boucles) { yield; c.save(); c.translate(-9000, 0); c.shadowOffsetX = 9000; c.beginPath(); L.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.closePath(); c.fill(); c.restore(); }
    c.restore();
  }

  // sol : prairie (taches de vert), terre battue des sentiers, galets du ruisseau, boue de la bauge, argile de la glissière,
  // ombres de contact (liste de taches), fleurs et litière ; rect = [x0, z0, x1, z1]
  function* peindreSol(THREE, R, rnd, o) {
    const W = 2048, H = 1024, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = pinceau(cv);
    const X = (x) => (x - R[0]) / (R[2] - R[0]) * W, Z = (z) => (R[3] - z) / (R[3] - R[1]) * H, S = W / (R[2] - R[0]);
    c.fillStyle = '#86a850'; c.fillRect(0, 0, W, H);
    const tache = (x, z, rx, rz, rgb, a) => { c.save(); c.translate(X(x), Z(z)); c.scale(rx * S, rz * S); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.6, `rgba(${rgb},${a * 0.5})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore(); };
    for (let i = 0; i < 260; i++) { yield; const x = R[0] + rnd() * (R[2] - R[0]), z = R[1] + rnd() * (R[3] - R[1]); const k = rnd(); tache(x, z, 0.8 + rnd() * 2.2, 0.6 + rnd() * 1.4, k < 0.4 ? '104,150,64' : k < 0.7 ? '176,200,96' : '140,150,64', 0.2 + rnd() * 0.25); }
    // pied du talus : terre sèche et mousse
    yield; { const g = c.createLinearGradient(0, Z(ZC), 0, Z(ZC + PEAU + 1.6)); g.addColorStop(0, 'rgba(96,80,50,.9)'); g.addColorStop(0.5, 'rgba(104,100,56,.4)'); g.addColorStop(1, 'rgba(104,100,56,0)'); c.fillStyle = g; c.fillRect(0, Z(ZC), W, Z(ZC + PEAU + 1.6) - Z(ZC)); }
    // ruisseau : berges mouillées puis galets, lit sombre
    const bord = (dec, ep, couleur, a) => { c.strokeStyle = couleur; c.globalAlpha = a; c.lineWidth = ep * S; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (let x = R[0]; x <= R[2]; x += 0.4) { const z = lit(x) + dec(x), px = X(x), pz = Z(z); if (x === R[0]) c.moveTo(px, pz); else c.lineTo(px, pz); } c.stroke(); c.globalAlpha = 1; };
    bord(() => 0, 2 * 3.1, '#6f7a44', 0.55); bord(() => 0, 2 * 2.5, '#807658', 0.9); bord((x) => 0, 2 * 1.9, '#9a9078', 1);
    for (let x = R[0]; x <= R[2]; x += 0.08) for (const sg of [-1, 1]) { yield; const w = largeur(x); if (rnd() < 0.6) { c.fillStyle = `rgba(${140 + rnd() * 70 | 0},${130 + rnd() * 60 | 0},${110 + rnd() * 50 | 0},${0.5 + rnd() * 0.4})`; const z = lit(x) + sg * (w * (0.75 + rnd() * 0.5) + rnd() * 0.5); c.beginPath(); c.ellipse(X(x), Z(z), (0.03 + rnd() * 0.07) * S, (0.025 + rnd() * 0.05) * S, rnd() * 3, 0, TAU); c.fill(); } }
    for (let x = R[0]; x <= R[2]; x += 0.35) { yield; const w = largeur(x), z = lit(x); const g = c.createLinearGradient(0, Z(z + w), 0, Z(z - w)); g.addColorStop(0, 'rgba(46,58,44,0)'); g.addColorStop(0.5, 'rgba(46,58,44,.85)'); g.addColorStop(1, 'rgba(46,58,44,0)'); c.fillStyle = g; c.fillRect(X(x) - 0.2 * S, Z(z + w), 0.4 * S, 2 * w * S); }
    // sentiers (terre battue), traits doux puis net
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [lw, a, col] of [[1.1, 0.16, '176,148,96'], [0.8, 0.3, '180,152,100'], [0.52, 0.7, '182,156,104']]) { yield;
      c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = lw * S;
      for (const sg of o.sentiers) { yield; c.beginPath(); sg.forEach((p, i) => (i ? c.lineTo(X(p[0]), Z(p[1])) : c.moveTo(X(p[0]), Z(p[1])))); c.stroke(); }
    }
    // bauge : boue
    tache(BAUGE.x, BAUGE.z, BAUGE.r * 2.2, BAUGE.r * 2.0, '116,86,52', 0.95); tache(BAUGE.x, BAUGE.z, BAUGE.r * 1.35, BAUGE.r * 1.25, '84,58,34', 1);
    // glissière d'argile
    yield; { const x = 4.6, zr = lit(x) - largeur(x); c.strokeStyle = 'rgba(176,118,72,.95)'; c.lineWidth = 0.9 * S; c.beginPath(); c.moveTo(X(x), Z(zr - 2.0)); c.lineTo(X(x + 0.1), Z(zr + 0.1)); c.stroke(); c.strokeStyle = 'rgba(206,150,98,.8)'; c.lineWidth = 0.4 * S; c.stroke(); }
    // litière : feuilles mortes autour du chêne et des arbres, brins
    const feuilles = (x, z, rr, n) => { for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr; const cc = [[176, 98, 40], [150, 70, 30], [196, 140, 60], [120, 72, 38], [160, 120, 50]][Math.floor(rnd() * 5)]; c.fillStyle = `rgba(${cc},${0.55 + rnd() * 0.35})`; c.save(); c.translate(X(x + Math.cos(a) * d), Z(z + Math.sin(a) * d)); c.rotate(rnd() * 6); c.beginPath(); c.ellipse(0, 0, (0.045 + rnd() * 0.05) * S, (0.02 + rnd() * 0.025) * S, 0, 0, TAU); c.fill(); c.restore(); } };
    feuilles(CHENE.x, CHENE.z, 3.4, 260); for (const a of o.arbres) feuilles(a[0], a[1], 2.2, 90);
    for (let i = 0; i < 140; i++) { yield; feuilles(R[0] + rnd() * (R[2] - R[0]), R[1] + rnd() * (R[3] - R[1]), 0.1, 1); }
    // herbes (traits fins) et fleurs
    for (let i = 0; i < 7000; i++) { yield; const x = R[0] + rnd() * (R[2] - R[0]), z = R[1] + rnd() * (R[3] - R[1]); c.strokeStyle = rnd() < 0.5 ? `rgba(60,100,40,${0.2 + rnd() * 0.3})` : `rgba(206,226,120,${0.15 + rnd() * 0.3})`; c.lineWidth = 1 + rnd(); c.beginPath(); c.moveTo(X(x), Z(z)); c.lineTo(X(x) + (rnd() - 0.5) * 5, Z(z) - 3 - rnd() * 7); c.stroke(); }
    const fl = ['#fff4d8', '#ffe27a', '#f4b4c0', '#b6c8f4', '#ffffff', '#f2954a'];
    for (let i = 0; i < 900; i++) { yield; const x = R[0] + rnd() * (R[2] - R[0]), z = R[1] + rnd() * (R[3] - R[1]); if (z < ZC + PEAU || Math.abs(z - lit(x)) < largeur(x) + 0.3) continue; c.fillStyle = fl[Math.floor(rnd() * fl.length)]; c.beginPath(); c.arc(X(x), Z(z), 1.6 + rnd() * 1.8, 0, TAU); c.fill(); }
    // contacts : ombres douces sous les objets posés
    for (const t of o.contacts) { yield; tache(t.x, t.z, t.rx, t.rz, '28,34,14', t.k); }
    return texture(THREE, cv);
  }

  // toile de fond : ciel clair, soleil voilé, lisière lointaine en bandes bleu-vert, brume
  function* peindreToile(c, W, H, rnd) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9cc4d8'); g.addColorStop(0.3, '#c8dcd0'); g.addColorStop(0.5, '#f0ecc4'); g.addColorStop(0.62, '#d4e0b0'); g.addColorStop(1, '#7ea060');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const sol = c.createRadialGradient(W * 0.3, H * 0.36, 0, W * 0.3, H * 0.36, W * 0.3); sol.addColorStop(0, 'rgba(255,250,214,.95)'); sol.addColorStop(0.12, 'rgba(255,244,196,.6)'); sol.addColorStop(1, 'rgba(255,236,180,0)'); c.fillStyle = sol; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { yield; c.fillStyle = `rgba(255,255,248,${0.05 + rnd() * 0.1})`; c.beginPath(); c.ellipse(rnd() * W, H * (0.08 + rnd() * 0.3), 40 + rnd() * 160, 4 + rnd() * 12, 0, 0, TAU); c.fill(); }
    const hor = H * 0.58;
    const lisiere = (base, haut, dens, col, jitter) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); let x = 0; c.lineTo(0, base); while (x < W) { const h = haut * (0.45 + rnd() * 0.75) * (1 + 0.3 * Math.sin(x * 0.004 + jitter)), w = 10 + rnd() * 16; c.lineTo(x, base - h * 0.18); c.lineTo(x + w * 0.5, base - h); c.lineTo(x + w, base - h * 0.18); x += w * dens; } c.lineTo(W, base); c.lineTo(W, H); c.closePath(); c.fill(); };
    lisiere(hor - 8, 110, 0.9, 'rgba(120,160,150,.55)', 1); lisiere(hor + 6, 86, 0.85, 'rgba(92,138,112,.75)', 2.6); lisiere(hor + 26, 70, 0.8, 'rgba(70,116,82,.9)', 4.1);
    c.fillStyle = 'rgba(244,240,200,.4)'; c.fillRect(0, hor - 26, W, 40);
    lisiere(hor + 52, 54, 0.75, '#5a9060', 5.5);
    // (D) sous-bois : deux rangs de troncs et de houppiers peints (bleuté au loin, plus vert devant), trouées de lumière
    for (const [n, base, hT, wT, colT, colF, a] of [[46, hor + 40, 220, 7, 'rgba(84,118,112,.75)', 'rgba(104,146,128,.7)', .9], [30, hor + 70, 300, 12, 'rgba(66,84,58,.9)', 'rgba(78,124,70,.85)', 1]]) { yield;
      for (let i = 0; i < n; i++) { yield; const x = (i + rnd() * .8) / n * W, h = hT * (.7 + rnd() * .5), w = wT * (.7 + rnd() * .6);
        c.fillStyle = colT; c.beginPath(); c.moveTo(x - w, base); c.lineTo(x - w * .5, base - h); c.lineTo(x + w * .5, base - h); c.lineTo(x + w, base); c.fill();
        c.fillStyle = colF; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x + (rnd() - .5) * w * 9, base - h - rnd() * 60 + 30, 26 + rnd() * 40 * a, 18 + rnd() * 26 * a, 0, 0, TAU); c.fill(); }
        c.fillStyle = 'rgba(200,226,150,.25)'; c.beginPath(); c.ellipse(x - w * 2, base - h + 10, 14, 9, 0, 0, TAU); c.fill(); }
    }
    yield; { const g3 = c.createLinearGradient(0, hor + 40, 0, H); g3.addColorStop(0, 'rgba(110,150,80,.0)'); g3.addColorStop(1, 'rgba(90,130,64,.85)'); c.fillStyle = g3; c.fillRect(0, hor + 40, W, H); }
    for (let i = 0; i < 7; i++) { yield; const x = rnd() * W, g2 = c.createLinearGradient(x, 0, x + 60, H * 0.7); g2.addColorStop(0, 'rgba(255,248,200,.07)'); g2.addColorStop(1, 'rgba(255,248,200,0)'); c.fillStyle = g2; c.beginPath(); c.moveTo(x, H * 0.2); c.lineTo(x + 120, H * 0.2); c.lineTo(x + 300, H * 0.7); c.lineTo(x + 100, H * 0.7); c.closePath(); c.fill(); }
  }

  // ═══════════════════════════════════════════════════════════════════════════════════════════
  function* creerG(THREE, KIT, graine) {
    KIT = KIT && KIT.materiauLP ? KIT : RF.kit; KIT.init(THREE); KIT.assurerU();
    const t0 = performance.now(); const LP = KIT.lp, C = LP.couleur;
    const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], kC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const r = KIT.alea(typeof graine === 'number' ? graine * 7919 + 13 : (graine || 'foret'));
    const racine = new THREE.Group(); racine.name = 'village-terriers';
    const ajouter = (m, nom) => { if (nom) m.name = nom; racine.add(m); return m; };
    const semer = (L, geo, mats, cols) => { const b = geo.index ? geo.toNonIndexed() : geo; mats.forEach((m, i) => { const h = b.clone().applyMatrix4(m); if (cols) { if (!h.attributes.color) LP.colorer(h, () => [1, 1, 1]); const c = h.attributes.color; for (let k = 0; k < c.count; k++) c.setXYZ(k, c.getX(k) * cols[i][0], c.getY(k) * cols[i][1], c.getZ(k) * cols[i][2]); } L.ajouter(h); }); };
    const bruit = (x, y, s = 0) => 0.5 + 0.5 * KIT.bruit2(x + s * 17.3, y + s * 5.7);
    const fb = (x, y, s = 0) => 0.5 + 0.5 * KIT.fbm2(x + s * 17.3, y + s * 5.7, 3);
    // KIT.tube donne des triangles tournés vers l'axe : on les retourne pour que la face visible soit l'extérieur
    const tube = (pts, ray, cotes) => { const g = KIT.tube(pts, ray, cotes); const iv = g.index.array, p = g.attributes.position, n = g.attributes.normal; const a = iv[0], b = iv[1], c = iv[2]; const ux = p.getX(b) - p.getX(a), uy = p.getY(b) - p.getY(a), uz = p.getZ(b) - p.getZ(a), vx = p.getX(c) - p.getX(a), vy = p.getY(c) - p.getY(a), vz = p.getZ(c) - p.getZ(a); const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; if (fx * n.getX(a) + fy * n.getY(a) + fz * n.getZ(a) < 0) for (let i = 0; i < iv.length; i += 3) { const t = iv[i + 1]; iv[i + 1] = iv[i + 2]; iv[i + 2] = t; } return g; };
    const lot = KIT.lot('foret-statique'); 
    const obstacles = [], contacts = [];
    // couleurs
    const BOIS = [C('#7c5c3e'), C('#5a4230')], ECORCE = C('#8a6a4c'), PIERRE = [C('#8f8a7c'), C('#c4bba4'), C('#a2745a')];

    // ================================================================ TERRIERS : cellules et champ de distance (plan de la face)
    const cellules = [], formes = [], sorties = [], entreesBas = [];
    const rangs = [{ y: 0.25, xs: [-15, -9, -3, 3, 9, 15] }, { y: 2.65, xs: [-18, -12, -6, 0, 6, 12, 18] }];
    const coteBas = { '-3': 1, '3': -1 };
    const entaille = (x, z) => { let e = 0; for (const xt of sorties) e += 0.55 * Math.exp(-((x - xt) * (x - xt)) / 0.22 - ((z - ZN) * (z - ZN)) / 0.4); return e; };
    const hautCoupe = (x) => hautTalus(x) - entaille(x, ZC);
    rangs.forEach((rg, ri) => rg.xs.forEach((x0b) => {
      const id = 't' + cellules.length;
      const x0 = x0b + (r() - 0.5) * 0.5, yF = rg.y + (r() - 0.5) * 0.12;
      const s = ri === 0 ? (coteBas[x0b] ?? (r() < 0.5 ? -1 : 1)) : (r() < 0.5 ? -1 : 1);
      const hw = 1.35 + r() * 0.2, H = 1.62 + r() * 0.12, hh = H / 2;
      const c = { id, rangee: ri, x0, yF, s, hw, hh, H, hwBase: hw, hhBase: hh, HBase: H, creuse: 0, formes: [] };
      const F = (f) => { c.formes.push(f); formes.push(f); return f; };
      c.forme = F({ t: 'v', x: x0, y0: yF, hw, H });                                                          // chambre familiale
      F({ t: 'v', x: x0 + s * 2.15, y0: yF, hw: 0.66, H: 0.98 });                                              // chambre des petits
      F({ t: 'g', ax: x0 + s * 1.1, ay: yF + 0.34, bx: x0 + s * 1.7, by: yF + 0.34, r: 0.32 });
      if (ri === 0) {
        F({ t: 'v', x: x0 - s * 2.1, y0: yF + 0.8, hw: 0.46, H: 0.7 });                                         // réserve (au-dessus de la galerie)
        F({ t: 'g', ax: x0 - s * 1.2, ay: yF + 1.08, bx: x0 - s * 1.8, by: yF + 1.08, r: 0.26 });
        c.xe = x0 - s * 2.6;
        F({ t: 'g', ax: x0 - s * 1.0, ay: yF + 0.36, bx: c.xe, by: 0.36, r: 0.34 });                             // galerie vers le pied du talus
        c.reserve = { x: x0 - s * 2.1, y: yF + 0.82, z: ZN };
        entreesBas.push(c.xe);
      } else {
        F({ t: 'v', x: x0 - s * 2.1, y0: yF, hw: 0.48, H: 0.72 });                                              // réserve
        F({ t: 'g', ax: x0 - s * 1.1, ay: yF + 0.3, bx: x0 - s * 1.7, by: yF + 0.3, r: 0.28 });
        c.xt = x0 + s * 1.5; c.yPorte = hautTalus(c.xt) - 1.05;
        c.fGal = F({ t: 'g', ax: x0 + s * 0.6, ay: yF + 1.2 + 0.34, bx: c.xt, by: c.yPorte + 0.34, r: 0.34 });          // galerie vers le haut du talus
        c.reserve = { x: x0 - s * 2.1, y: yF + 0.03, z: ZN };
        sorties.push(c.xt);
      }
      cellules.push(c);
    }));
    // (D) la porte haute est sur le sol dessiné du plateau (même formule que hautPlateau, encoche comprise) : graphe et sol d'accord
    for (const c of cellules) if (c.rangee === 1) {
      const z = ZN, recul = clamp((ZC - z) / 10);
      c.yPorte = hautTalus(c.xt) - recul * 1.6 + 0.3 * recul * recul + (fb(c.xt * 0.3, z * 0.3, 7) - 0.5) * 0.35 * lisse(0, 1.5, ZC - z) - entaille(c.xt, z);
      c.fGal.by = c.yPorte + 0.34;
    }
    for (const f of formes) { yield;
      if (f.t === 'v') { f.xa = f.x - f.hw; f.xb = f.x + f.hw; f.ya = f.y0; f.yb = f.y0 + f.H; }
      else { f.xa = Math.min(f.ax, f.bx) - f.r; f.xb = Math.max(f.ax, f.bx) + f.r; f.ya = Math.min(f.ay, f.by) - f.r; f.yb = Math.max(f.ay, f.by) + f.r; }
    }
    const sdBoite = (px, py, f) => { const qx = Math.abs(px - f.x) - (f.hw - f.r), qy = Math.abs(py - f.y) - (f.hh - f.r); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - f.r; };
    const sdVoute = (px, py, f) => {
      const bas = sdBoite(px, py, { x: f.x, y: f.y0 + f.H * 0.28, hw: f.hw, hh: f.H * 0.28, r: 0.12 });
      const ex = (px - f.x) / f.hw, ey = (py - (f.y0 + f.H * 0.5)) / (f.H * 0.5); const ell = (Math.hypot(ex, Math.max(ey, 0)) - 1) * Math.min(f.hw, f.H * 0.5);
      return Math.min(bas, py < f.y0 + f.H * 0.5 ? Math.max(Math.abs(px - f.x) - f.hw, f.y0 - py) : ell);
    };
    const sdGelule = (px, py, f) => { const bx = f.bx - f.ax, by = f.by - f.ay, ax = px - f.ax, ay = py - f.ay; const h = clamp((ax * bx + ay * by) / (bx * bx + by * by)); return Math.hypot(ax - bx * h, ay - by * h) - f.r; };
    const sdForme = (x, y, f) => (f.t === 'v' ? sdVoute(x, y, f) : sdGelule(x, y, f));
    const champ = (x, y) => { let d = 9; for (const f of formes) { if (x < f.xa - 0.4 || x > f.xb + 0.4 || y < f.ya - 0.4 || y > f.yb + 0.4) continue; d = Math.min(d, sdForme(x, y, f)); } return d + 0.032 * KIT.bruit2(x * 3.1 + 9, y * 3.1); };

    // ─ la face coupée : mur triangulé avec ses trous, intérieurs des terriers (extrusion arrondie des contours)
    const R_FACE = [-XW, -0.3, XW, 6.8];
    const surf = { mesh: null, int: null, tex: null, boucles: [], peint: {} };
    const TERRE = [C('#5a5430'), C('#5a3c26'), C('#7a5234'), C('#94683f'), C('#a87a4c')];
    function* construireTerriers() {
      // 1. contours des cavités (carrés marchants sur le champ, puis polygone simplifié)
      const act = [];
      const boucles = (yield* contourer(champ, -XW + 0.5, XW - 0.5, -0.2, 5.4, 0.06)).map((L) => (aire(L) < 0 ? L.reverse() : L)).filter((L) => aire(L) > 0.05).map((L) => simplifier(L, 0.035)).filter((L) => L.length >= 6);
      void act; surf.boucles = boucles;
      // 2. mur : contour extérieur (haut = lèvre du talus) et trous
      const contour = [[-XW, -0.3], [XW, -0.3]]; for (let x = XW; x >= -XW - 1e-6; x -= 0.4) contour.push([x, hautCoupe(x)]);
      const pos = [], col = [], lue = [], idx = [];
      const pv = (x, y, z, cr, cg, cb, l) => { pos.push(x, y, z); col.push(cr, cg, cb); lue.push(l); return pos.length / 3 - 1; };
      const posI = [], colI = [], lueI = [], idxI = [];
      const pvI = (x, y, z, cr, cg, cb, l) => { posI.push(x, y, z); colI.push(cr, cg, cb); lueI.push(l); return posI.length / 3 - 1; };
      // terre des parois : couleur de la strate à cette profondeur sous le haut du talus
      const terre = (x, y) => { const pr = hautCoupe(x) - y; return pr < 0.22 ? TERRE[0] : pr < 0.95 ? TERRE[1] : pr < 2.2 ? TERRE[2] : pr < 3.1 ? TERRE[3] : TERRE[4]; };
      {
        const v2 = (p) => new THREE.Vector2(p[0], p[1]); const tous = contour.slice(); const trous = boucles.map((L) => L.map(v2)); for (const L of boucles) for (const p of L) tous.push(p);
        const tri = THREE.ShapeUtils.triangulateShape(contour.map(v2), trous);
        const b0 = pos.length / 3; for (const p of tous) pv(p[0], p[1], ZC, 1, 1, 1, 0);
        for (const t of tri) { const a = tous[t[0]], b = tous[t[1]], c = tous[t[2]]; const z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (z > 0) idx.push(b0 + t[0], b0 + t[1], b0 + t[2]); else idx.push(b0 + t[0], b0 + t[2], b0 + t[1]); }
      }
      yield;
      // 3. intérieurs : anneaux de plus en plus profonds et resserrés, fond lisse
      const S = [0, 0.12, 0.38, 0.72, 1], D = S.map((s) => PROF * Math.sqrt(1 - (1 - s) * (1 - s)));
      for (const L of boucles) { yield;
        const n = L.length; const nrm = [], dedans = [], marge = [];
        for (let i = 0; i < n; i++) {
          const p = L[(i + n - 1) % n], q = L[i], u = L[(i + 1) % n];
          let e1x = q[0] - p[0], e1y = q[1] - p[1], e2x = u[0] - q[0], e2y = u[1] - q[1]; const l1 = Math.hypot(e1x, e1y) || 1, l2 = Math.hypot(e2x, e2y) || 1; e1x /= l1; e1y /= l1; e2x /= l2; e2y /= l2;
          let nx = e1y + e2y, ny = -(e1x + e2x); const ln = Math.hypot(nx, ny) || 1; nx /= ln; ny /= ln; nrm.push([nx, ny]);
          const ix = -nx, iy = -ny; dedans.push([ix, iy]);
          // marge : combien on peut se resserrer ici (sol : peu ; voûte : beaucoup ; côtés : moyen), sans traverser la cavité
          const kmax = iy > 0 ? mix(0.3, 0.06, clamp(iy * 1.4)) : mix(0.3, 0.5, clamp(-iy * 1.4));
          let t = 0.05; while (t < 1.4 && champ(q[0] + ix * t, q[1] + iy * t) < 0) t += 0.04;
          marge.push(Math.min(kmax, 0.42 * t));
        }
        const anneaux = [];
        S.forEach((s, k) => {
          const d = D[k], t = d / PROF, ring = [];
          for (let i = 0; i < n; i++) {
            const m = s * marge[i], x = L[i][0] + dedans[i][0] * m, y = L[i][1] + dedans[i][1] * m;
            const sol = dedans[i][1] > 0.5, voute = dedans[i][1] < -0.3;
            let a = 0.86 - 0.46 * Math.pow(t, 0.8); if (voute) a *= 0.78; if (k === 0) a = 1.0; 
            let [cr, cg, cb] = kC(mixC(terre(x, y), C('#b86a3a'), 0.45 * t), a * (0.9 + 0.2 * KIT.bruit3(x * 3.1, y * 3.1, d * 2)));
            if (sol && k >= 1) { cr = a * 0.95 * (0.9 + 0.2 * KIT.bruit3(x * 5, 1, d * 3)); cg = a * 0.66 * (0.9 + 0.2 * KIT.bruit3(x * 5, 2, d * 3)); cb = a * 0.3; }
            ring.push(pvI(x, y, ZC - d, cr, cg, cb, 0.35 + 0.6 * t));
          }
          anneaux.push(ring);
        });
        for (let k = 0; k < S.length - 1; k++) for (let i = 0; i < n; i++) {
          const A = anneaux[k][i], B = anneaux[k][(i + 1) % n], Cc = anneaux[k + 1][i], Dd = anneaux[k + 1][(i + 1) % n];
          idxI.push(A, B, Cc, B, Dd, Cc);
        }
        // fond : polygone du dernier anneau (sommets partagés : arête arrondie)
        const last = anneaux[S.length - 1], P = last.map((id) => [posI[id * 3], posI[id * 3 + 1]]);
        const tri = THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[0], p[1])), []);
        for (const t of tri) { const a = P[t[0]], b = P[t[1]], c = P[t[2]]; const z = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (z > 0) idxI.push(last[t[0]], last[t[1]], last[t[2]]); else idxI.push(last[t[0]], last[t[2]], last[t[1]]); }
      }
      const mk = (P, Cc, Lu, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.setAttribute('aLueur', new THREE.Float32BufferAttribute(Lu, 1)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); return g; };
      return { mur: mk(pos, col, lue, idx), int: mk(posI, colI, lueI, idxI) };
    }
    function* peindreEtMaillerG() {
      const { mur: geo, int: geoI } = yield* construireTerriers(); yield;
      surf.tex = yield* peindreFace(THREE, R_FACE, hautCoupe, surf.boucles, KIT.alea(57), surf.peint);
      if (!surf.mat) surf.mat = KIT.materiauLP({ carte: surf.tex, carteRect: R_FACE, carteAxe: 'xy' });
      surf.mat.uniforms.uCarte.value = surf.tex;
      if (surf.mesh) { surf.mesh.geometry.dispose(); surf.mesh.geometry = geo; } else { surf.mesh = new THREE.Mesh(geo, surf.mat); surf.mesh.name = 'face-coupee'; surf.mesh.frustumCulled = false; racine.add(surf.mesh); }
      if (surf.int) { surf.int.geometry.dispose(); surf.int.geometry = geoI; } else { surf.int = new THREE.Mesh(geoI, KIT.materiauLP()); surf.int.name = 'terriers'; surf.int.frustumCulled = false; racine.add(surf.int); }
      // (D) la lèvre de chaque ouverture : un boudin de terre claire, éclairé par le haut (on lit tout de suite chaque terrier)
      const LL = KIT.lot('levres');
      for (const f of formes) { yield;
        if (f.t !== 'v') continue;
        // pourtour de la voûte (côtés et cintre), gardé seulement là où il est sur le vrai bord de la cavité
        const P = []; const N = 36, ym = f.y0 + f.H * 0.5;
        for (let i = 0; i <= 6; i++) P.push([f.x + f.hw, f.y0 + 0.06 + (ym - f.y0 - 0.06) * i / 6]);
        for (let i = 1; i <= N; i++) { const a = Math.PI * i / N; P.push([f.x + f.hw * Math.cos(a), ym + f.H * 0.5 * Math.sin(a)]); }
        for (let i = 1; i <= 6; i++) P.push([f.x - f.hw, ym - (ym - f.y0 - 0.06) * i / 6]);
        const runs = []; let run = [];
        for (const [x, y] of P) { const ok = Math.abs(champ(x, y)) < 0.07 && y > f.y0 + 0.05; if (ok) run.push({ x, y, z: ZC + 0.04 }); else { if (run.length > 3) runs.push(run); run = []; } }
        if (run.length > 3) runs.push(run);
        for (const R0 of runs) {
          const g = LP.facettes(tube(R0, (q) => 0.065 + 0.018 * Math.sin(q * 23), 6)); LP.lisser(g, 1);
          LP.colorer(g, (x, y, z, nx, ny, nz) => { const k = 0.82 + 0.4 * clamp(ny * 0.7 + nz * 0.4 + 0.2) - 0.25 * clamp(-ny); return kC(mixC(C('#9a7048'), C('#dcb484'), clamp(ny * 0.5 + 0.5)), k); });
          LP.lueur(g, () => 0.35); LL.ajouter(g);
        }
      }
      const mL = LL.maillage(KIT.materiauLP({ double: true })); mL.frustumCulled = false;
      if (surf.levres) { surf.levres.geometry.dispose(); surf.levres.geometry = mL.geometry; } else { surf.levres = mL; mL.name = 'levres'; racine.add(mL); }
    }
    const peindreEtMailler = () => KIT.derouler(peindreEtMaillerG());
    yield* peindreEtMaillerG();

    // ================================================================ SOL : plateau, prairie, ruisseau, bauge
    const profilBauge = (rr) => {                                 // même profil que la cuvette du kit
      const Rb = BAUGE.r, pf = BAUGE.prof, y0 = -pf;
      if (rr < Rb) return y0 + pf * Math.pow(rr / Rb, 2.2) * 0.95;
      const L = [[Rb, y0 + pf * 0.95], [Rb + 0.08, y0 + pf + 0.09], [Rb + 0.14, y0 + pf + 0.06], [Rb + 0.24, -0.005]];
      for (let i = 0; i < 3; i++) if (rr <= L[i + 1][0]) return mix(L[i][1], L[i + 1][1], (rr - L[i][0]) / (L[i + 1][0] - L[i][0]));
      return null;
    };
    const hauteurSol = (x, z) => {
      const rb = Math.hypot(x - BAUGE.x, z - BAUGE.z);
      const pb = profilBauge(rb); if (pb !== null) return pb;
      let y = (fb(x * 0.12, z * 0.12, 5) - 0.5) * 0.35 * lisse(ZC + PEAU, ZC + PEAU + 3, z);
      y *= lisse(BAUGE.r + 0.8, BAUGE.r + 1.9, rb);               // plat autour de la bauge
      const dz = Math.abs(z - lit(x)), w = largeur(x);
      const creux = 1 - lisse(w * 0.55, w + 0.55, dz);
      y = mix(y, -0.62 - (fb(x * 0.8, z * 0.8, 6) - 0.5) * 0.15, creux);
      y += 0.12 * Math.exp(-Math.pow((dz - w - 0.9) / 0.6, 2));       // berges un peu relevées
      const gx = Math.abs(x - 4.6), zr = lit(4.6) - largeur(4.6);       // glissière d'argile
      if (gx < 0.8 && z > zr - 1.9 && z < zr + 0.2) y -= 0.16 * (1 - gx / 0.8) * lisse(zr - 1.9, zr - 1.4, z);
      if (z < ZC + PEAU + 0.4) y *= lisse(ZC + PEAU - 0.4, ZC + PEAU + 0.4, z);   // pied du talus : plat
      return y;
    };
    // (D) trouée : derrière la lisière (au-delà de 2,4 du bord), le plateau descend vers un vallon : la toile de sous-bois se voit au-dessus du talus
    const trouee = (x, z) => lisse(-9.5, -7.5, x) * (1 - lisse(-1.5, 0.5, x)) * lisse(ZC - 2.4, ZC - 4.2, z) * 14;
    const hautPlateau = (x, z) => {
      const recul = clamp((ZC - z) / 10);
      return hautTalus(x) - recul * 1.6 + 0.3 * recul * recul - trouee(x, z) + (fb(x * 0.3, z * 0.3, 7) - 0.5) * 0.35 * lisse(0, 1.5, ZC - z) - entaille(x, z);
    };
    const hauteur = (x, z) => (z < ZC ? hautPlateau(x, z) : hauteurSol(x, z));
    const hautMarche = hauteur;

    // sentiers battus : des entrées vers la bauge, le gué, le pont
    const sentiers = [];
    entreesBas.forEach((xe) => sentiers.push([[xe, ZC + PEAU + 0.4], [mix(xe, BAUGE.x, 0.55), mix(ZC + PEAU + 0.6, BAUGE.z, 0.6)], [BAUGE.x + Math.sign(xe) * 1.6, BAUGE.z]]));
    sentiers.push([[-22, ZC + PEAU + 0.6], [-12, ZC + PEAU + 0.8], [-3, 0.4], [3, 0.4], [12, ZC + PEAU + 0.8], [22, ZC + PEAU + 0.6]]);
    sentiers.push([[BAUGE.x - 1.4, BAUGE.z + 1.0], [-3, lit(-3) - largeur(-3) - 0.4]]);
    sentiers.push([[BAUGE.x + 1.5, BAUGE.z + 0.8], [8, 4.6], [11, lit(11) - largeur(11) - 0.6]]);
    const distSegment = (px, pz, a, b) => { const bx = b[0] - a[0], bz = b[1] - a[1]; const h = clamp(((px - a[0]) * bx + (pz - a[1]) * bz) / (bx * bx + bz * bz)); return Math.hypot(px - a[0] - bx * h, pz - a[1] - bz * h); };
    const surSentier = (x, z) => { let d = 9; for (const s of sentiers) for (let i = 0; i < s.length - 1; i++) d = Math.min(d, distSegment(x, z, s[i], s[i + 1])); return d; };

    // ─ prairie : grille alignée sur le ruisseau (27 rangées), vertex dans la cuvette de la bauge enfoncés puis recouverts
    const RECT_S = [-XW, -3.2, XW, 22];
    const solGeo = (() => {
      const NX = 56, xs = []; for (let i = 0; i <= NX; i++) xs.push(-XW + i * 2 * XW / NX);
      const rangs2 = (x) => {
        const w = largeur(x), L = lit(x), zb = L - w - 1.4, zf = L + w + 1.4, z = [];
        for (let k = 0; k <= 9; k++) z.push(mix(ZC, zb, Math.pow(k / 9, 1.1)));
        for (const o of [-w - 0.6, -w - 0.15, -w * 0.6, 0, w * 0.6, w + 0.15, w + 0.6, w + 1.4]) if (L + o > z[z.length - 1] + 0.05) z.push(L + o);
        for (let k = 1; k <= 9; k++) z.push(mix(zf, 22, Math.pow(k / 9, 1.2)));
        return z;
      };
      const Z = xs.map(rangs2); const NZ = Z[0].length - 1; for (const z of Z) if (z.length - 1 !== NZ) throw new Error('rangs du sol incohérents');
      const g = KIT.grille(NX, NZ, (u, v, i, j) => {
        const x = xs[i], z = Z[i][j]; let y = hauteurSol(x, z);
        if (Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r + 0.5) y = -0.7;
        return [x, y, z];
      });
      LP.colorer(g, (x, y, z) => { const e = Math.abs(z - lit(x)) < largeur(x) + 0.5 ? 0.78 + 0.22 * lisse(-0.6, 0.0, y) : 1; return [e, e, e]; });
      LP.sansLueur(g);
      // anneau posé autour de la bauge : recouvre la pente des cellules coupées (même peinture, même couleur)
      const NA = 28, anneau = []; const pa = [], ia = [], ca = [];
      for (let k = 0; k <= 3; k++) for (let a = 0; a < NA; a++) { const rr = mix(BAUGE.r + 0.24, BAUGE.r + 1.6, k / 3), an = a / NA * TAU; pa.push(BAUGE.x + Math.cos(an) * rr, k === 0 ? profilBauge(rr) + 0.004 : 0.012, BAUGE.z + Math.sin(an) * rr); ca.push(1, 1, 1); }
      for (let k = 0; k < 3; k++) for (let a = 0; a < NA; a++) { const A = k * NA + a, B = k * NA + (a + 1) % NA, Cc = (k + 1) * NA + a, D = (k + 1) * NA + (a + 1) % NA; ia.push(A, Cc, B, B, Cc, D); }
      void anneau;
      const ga = new THREE.BufferGeometry(); ga.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); ga.setAttribute('color', new THREE.Float32BufferAttribute(ca, 3)); ga.setIndex(ia); ga.computeVertexNormals(); LP.sansLueur(ga);
      return KIT.fusionner([g, ga]);
    })();
    // (la peinture du sol est faite plus bas, quand on connaît les arbres et les contacts)

    // ─ plateau de la lisière (dessus du talus) : lèvre de terre puis herbe
    yield; {
      const xs = []; for (let x = -XW; x <= XW + 1e-6; x += 1.6) xs.push(x);
      for (const xt of sorties) for (const dx of [-0.9, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.9]) { yield; xs.push(xt + dx); }
      xs.sort((a, b) => a - b);
      const zs = [ZC, ZC - 0.3, ZC - 0.8, ZC - 1.6, ZC - 3, ZC - 5.5, ZC - 9, ZC - 13];
      const g = KIT.grille(xs.length - 1, zs.length - 1, (u, v, i, j) => [xs[i], hautPlateau(xs[i], zs[j]), zs[j]], { inverse: true });
      const sent = (z) => Math.exp(-Math.pow((z - (ZC - 1.9)) / 0.28, 2));
      LP.colorer(g, (x, y, z) => {
        const t = clamp((ZC - z) / 0.5), n = bruit(x * 0.35, z * 0.5, 3), n2 = bruit(x * 1.3, z * 1.1, 4);
        const herbe = mixC(mixC(C('#6f9a42'), C('#a8c868'), n), C('#5e8a3a'), clamp((n2 - 0.5) * 1.4));
        let c = mixC(C('#7a5a3a'), herbe, t); c = mixC(c, C('#b09468'), 0.7 * sent(z) * lisse(0.35, 0.6, bruit(x * 0.5, 2, 9)));
        const e = entaille(x, z); c = mixC(c, C('#5c422c'), clamp(e * 1.8));
        const fond = 1 - 0.28 * lisse(ZC - 4, ZC - 13, z); return kC(c, fond);
      });
      LP.sansLueur(g); lot.ajouter(g);
      // buissons bas et rochers de la lisière
      for (let q = 0; q < 14; q++) { yield; const x = (r() * 2 - 1) * 26, z = ZC - 1.0 - r() * 9; if (Math.abs(z - (ZC - 1.9)) < 0.5) continue; const sz = 0.35 + r() * 0.45; const gb = LP.galet(Math.floor(r() * 999), sz * 1.2, sz * 0.8, sz, 1, 0.18); LP.lisser(gb, 0.6); gb.translate(x, hautPlateau(x, z) + sz * 0.25, z); LP.colorer(gb, (px, py) => kC(mixC(C('#4f7c3a'), C('#92b85a'), clamp((py - hautPlateau(x, z)) / (sz * 1.1))), 0.75 + 0.3 * clamp((py - hautPlateau(x, z)) / sz))); lot.ajouter(gb); }
    }

    // ================================================================ EAU
    yield; {
      const NX = 66, xs = []; for (let i = 0; i <= NX; i++) xs.push(-XW + i * 2 * XW / NX);
      const g = KIT.grille(NX, 4, (u, v, i, j) => { const x = xs[i], w = largeur(x) + 0.6; return [x, NIVEAU_EAU, lit(x) + (v * 2 - 1) * w, 0, 0]; });
      const m = KIT.creerEau({ geometrie: g, couleur: 0x4f8f88, couleurFond: 0x6c7a52, ecoulement: [0.5, 0], opacite: 0.82 }); m.name = 'eau'; racine.add(m);
    }

    // ================================================================ ARBRES (modèles à facettes douces)
    // modèle : tronc en prisme effilé, trois à six touffes de feuillage (icosaèdres bosselés), fruits en pastilles
    function modeleArbre(o, graineA) {
      const ra = KIT.alea(graineA), L = [];
      const tg = LP.prisme(o.tr, o.tr * 0.5, o.h * o.partTronc, 6); LP.colorer(tg, (x, y) => kC(mixC(BOIS[0], BOIS[1], clamp(y / (o.h * o.partTronc))), 0.62 + 0.45 * clamp(y / 0.9))); L.push(tg);
      if (o.racines) for (let k = 0; k < o.racines; k++) { const a = k / o.racines * TAU + ra() * 0.5; const g = LP.prisme(o.tr * 0.42, o.tr * 0.1, o.tr * 2.3, 4); g.rotateZ(1.25); g.rotateY(a); g.translate(Math.cos(a) * o.tr * 0.6, o.tr * 0.2, Math.sin(a) * o.tr * 0.6); LP.colorer(g, (x, y) => kC(BOIS[0], 0.75 + 0.3 * clamp(y * 3))); L.push(g); }
      const yt = o.h * o.partTronc, fruits = [];
      for (let k = 0; k < o.blobs; k++) {
        const a = ra() * TAU, d = o.rc * (k === 0 ? 0 : 0.4 + ra() * 0.5), cy = yt + o.rc * (0.45 + 0.7 * ra() * o.etire) + (k === 0 ? 0.2 : 0) * o.rc, sz = o.rc * (0.62 + ra() * 0.36);
        const g = LP.galet(Math.floor(ra() * 999), sz, sz * (o.ovale ?? 0.85), sz, o.niveau ?? 1, 0.17); LP.lisser(g, 0.65);
        g.translate(Math.cos(a) * d, cy, Math.sin(a) * d); const [dk, cl] = [C(o.vert[0]), C(o.vert[1])];
        LP.colorer(g, (x, y, z) => { const t = clamp((y - (cy - sz)) / (2 * sz)); const ao = 0.6 + 0.45 * Math.pow(t, 0.8); const v = 0.92 + 0.16 * KIT.bruit3(x * 2, y * 2, z * 2); return kC(mixC(dk, cl, Math.pow(t, 0.9)), ao * v); }); L.push(g);
        if (o.fruit) for (let q = 0; q < o.fruit.n / o.blobs; q++) { const th = ra() * TAU, ph = 0.2 + ra() * 0.7; fruits.push([Math.cos(a) * d + Math.cos(th) * Math.sin(ph) * sz * 0.98, cy - Math.cos(ph) * sz * 0.8 * (o.ovale ?? 0.85), Math.sin(a) * d + Math.sin(th) * Math.sin(ph) * sz * 0.98]); }
      }
      if (o.fruit) { const fc = C(o.fruit.couleur); for (const p of fruits) { const g = LP.galet(Math.floor(ra() * 99), o.fruit.s, o.fruit.s, o.fruit.s, 0, 0.1); g.translate(p[0], p[1], p[2]); LP.colorer(g, (x, y) => kC(fc, 0.85 + 0.3 * clamp((y - p[1]) / o.fruit.s * 0.5 + 0.5))); L.push(g); } }
      const geo = KIT.fusionner(L.map((g) => (g.index ? g : g))); LP.sansLueur(geo); return { geo, fruits };
    }
    const MODELES = {
      chene: { h: 8.6, tr: 0.34, partTronc: 0.62, rc: 2.0, blobs: 10, etire: 1.2, ovale: 0.78, vert: ['#3e6a2e', '#a6cc5e'], racines: 6, niveau: 2 },
      lisiere: { h: 7.2, tr: 0.4, partTronc: 0.58, rc: 1.7, blobs: 4, etire: 1.0, ovale: 0.9, vert: ['#4f7c3a', '#92b85a'], racines: 4 },
      pommier: { h: 3.3, tr: 0.2, partTronc: 0.48, rc: 1.05, blobs: 4, etire: 0.8, ovale: 0.85, vert: ['#5b8a3c', '#a6cc66'], fruit: { couleur: '#c9462c', s: 0.06, n: 8 }, racines: 3 },
      merisier: { h: 4.7, tr: 0.2, partTronc: 0.55, rc: 0.95, blobs: 4, etire: 1.3, ovale: 1.0, vert: ['#4c7a3a', '#94bc58'], fruit: { couleur: '#8e1424', s: 0.045, n: 9 }, racines: 3 },
      noisetier: { h: 3.0, tr: 0.1, partTronc: 0.35, rc: 1.1, blobs: 5, etire: 0.9, ovale: 0.8, vert: ['#5a8a38', '#a2c864'] },
    };

    // le vieux chêne de la bauge (et son palier)
    const sources = [];
    const arbresInfo = [];                       // [x, z] pour les contacts peints
    yield; {
      const m = modeleArbre(MODELES.chene, 11); lot.ajouter(m.geo, KIT.matrice(CHENE.x, 0, CHENE.z, 0.4, 1)); contacts.push({ x: CHENE.x, z: CHENE.z, rx: 2.0, rz: 1.5, k: 0.5 });
      arbresInfo.push([CHENE.x, CHENE.z]);
    }
    // lisière sur le talus (statique) et arbres lointains devant
    yield; {
      const m1 = modeleArbre(MODELES.lisiere, 21), m2 = modeleArbre(MODELES.noisetier, 31);
      for (let i = 0; i < 7; i++) { yield; const x = -24 + i * 8 + (r() - 0.5) * 2.5, z = ZC - 5 - r() * 3.5; lot.ajouter(i % 3 ? m1.geo : m2.geo, KIT.matrice(x, hautPlateau(x, z) - 0.05, z, r() * TAU, 0.85 + r() * 0.35)); }
      // (D) lisière proche : troncs et feuillages au bord du talus (ils cadrent le haut de l'écran), noisetiers entre eux
      for (let i = 0; i < 12; i++) { yield; const x = -25 + i * 4.6 + (r() - 0.5) * 1.6, z = ZC - 1.6 - r() * 1.8; if (sorties.some((xt) => Math.abs(xt - x) < 1.3)) continue; lot.ajouter(i % 2 ? m1.geo : m2.geo, KIT.matrice(x, hautPlateau(x, z) - 0.05, z, r() * TAU, i % 2 ? 0.75 + r() * 0.25 : 1.1 + r() * 0.3)); }
      for (let i = 0; i < 4; i++) { yield; const x = -26 + i * 17 + (r() - 0.5) * 3; if (Math.abs(x) < 8) continue; const z = 19.5 + r() * 2; lot.ajouter(m1.geo, KIT.matrice(x, hauteurSol(x, z) - 0.05, z, r() * TAU, 0.8 + r() * 0.25)); }
    }
    // l'ancien verger : arbres sources (instanciés pour pouvoir les secouer)
    const fruitiers = [
      ['merisier', -18.5, 3.6], ['pommier', 17.5, 3.2], ['pommier', -14, 12], ['merisier', -8.5, 13.2],
      ['pommier', -21, 9.5], ['merisier', 9.5, 13.5, 'prune'], ['pommier', 15, 11.8], ['merisier', 22, 9.8], ['pommier', 5.5, 15.5],
    ];
    const arbresMaillages = {};
    yield; {
      const lots = { pommier: [], merisier: [] };
      fruitiers.forEach(([nom, x, z, fr], i) => {
        const id = 'arbre' + i, fruit = fr || (nom === 'pommier' ? 'pomme' : 'merise');
        const y = hauteurSol(x, z);
        sources.push({ id, type: fruit === 'prune' ? 'prunier' : nom, nom: { pomme: 'Le pommier sauvage', merise: 'Le merisier', prune: 'Le prunier' }[fruit], fruit, pos: { x, y, z }, arbre: true });
        obstacles.push({ x, z, r: 0.45 }); contacts.push({ x, z, rx: 1.3, rz: 1.0, k: 0.5 }); arbresInfo.push([x, z]);
        lots[nom].push({ id, x, y, z, s: 0.95 + r() * 0.2, ry: r() * TAU });
      });
      for (const nom in lots) { yield;
        const liste = lots[nom]; if (!liste.length) continue;
        const M = modeleArbre(MODELES[nom], nom === 'pommier' ? 41 : 51);
        const mats = liste.map((a) => KIT.matrice(a.x, a.y - 0.05, a.z, a.ry, a.s));
        const im = KIT.instancesLP(M.geo, mats, { nom: 'arbres-' + nom }); const ids = liste.map((a) => a.id); im.userData.sources = ids;
        liste.forEach((a, k) => { arbresMaillages[a.id] = { mesh: im, k, base: mats[k].clone(), secousse: 0 }; const src = sources.find((s) => s.id === a.id); src.fruitsArbre = M.fruits.length; });
        racine.add(im);
      }
    }

    // ================================================================ PIERRES, RACINES, DÉTAILS DE LA FACE
    const caillou = (graineP, sx, sy, sz, niv = 1) => { const g = LP.galet(graineP, sx, sy, sz, niv, 0.2); LP.lisser(g, 0.6); return g; };
    const colPierre = (g, y0, haut) => LP.colorer(g, (x, y, z, nx, ny, nz) => { const t = clamp(ny * 0.5 + 0.5); const b = mixC(PIERRE[0], PIERRE[1], t * 0.8 + 0.1 * KIT.bruit3(x * 5, y * 5, z * 5)); return kC(b, 1 - 0.35 * (1 - lisse(y0, y0 + haut, y))); });
    // cailloux pris dans la face (hors des trous)
    for (let i = 0; i < 64; i++) { yield;
      const x = (r() * 2 - 1) * (XC + 3), y = 0.2 + r() * (hautCoupe(x) - 0.7); if (champ(x, y) < 0.4) continue;
      const s = 0.06 + r() * r() * 0.2; const g = caillou(Math.floor(r() * 999), s * 1.3, s * 0.85, s * 0.6, s > 0.14 ? 1 : 0); g.translate(x, y, ZC + 0.01); colPierre(g, y - s, s * 2); lot.ajouter(g);
    }
    // racines qui pendent du haut de la face (la lèvre du talus) et de longues racines dans les chambres
    yield; {
      const tg = [];
      for (let i = 0; i < 26; i++) { yield;
        const x = (r() * 2 - 1) * (XC + 3), top = hautCoupe(x) - 0.05, Lr = 0.5 + r() * (r() < 0.3 ? 2.0 : 1.0); const pts = []; let px = x, py = top;
        for (let k = 0; k <= 5; k++) { if (champ(px, py) < 0.12) break; pts.push({ x: px, y: py, z: ZC + 0.035 + 0.02 * Math.sin(k) }); px += (r() - 0.5) * 0.14; py -= Lr / 5; if (py < 0.3) break; }
        if (pts.length > 2) { const g = LP.facettes(tube(pts, (q) => 0.045 * (1 - q * 0.75) + 0.006, 4)); LP.colorer(g, (gx, gy) => kC(C('#d6bd96'), 0.78 + 0.25 * clamp((top - gy) / 1.0))); lot.ajouter(g); tg.push(g); }
      }
      // racines pendant du plafond des chambres (au plan de marche)
      for (const c of cellules) { yield;
        const x = c.x0 + c.s * (c.rangee === 1 ? 0.35 : -0.5) + (r() - 0.5) * 0.4, top = c.yF + c.H * 0.92, Lr = 0.5 + r() * 0.4, pts = [];
        for (let k = 0; k <= 4; k++) pts.push({ x: x + (r() - 0.5) * 0.05, y: top - Lr * k / 4, z: ZN - 0.35 - 0.02 * k });
        const g = LP.facettes(tube(pts, (q) => 0.04 * (1 - q * 0.6) + 0.008, 4)); LP.colorer(g, (gx, gy) => kC(C('#cdb48c'), 0.6 + 0.3 * clamp((top - gy) / Lr))); lot.ajouter(g);
      }
    }
    // dans les chambres : couches de paille, galets, tas de provisions dans les réserves ; racines-rampes
    for (const c of cellules) { yield;
      const paille = [C('#b8935a'), C('#c8a468'), C('#a8834c')];
      const lit1 = (x, z, sx, sz, k) => { const g = LP.galet(Math.floor(r() * 999), sx, 0.07, sz, 0, 0.2); g.translate(x, c.yF - 0.005, z); LP.colorer(g, (px, py, pz, nx, ny) => kC(paille[k % 3], 0.78 + 0.3 * clamp(ny))); lot.ajouter(g); };
      lit1(c.x0 - c.s * 0.1, ZN - 0.05, 0.58, 0.4, 0); lit1(c.x0 + c.s * 2.15, ZN, 0.42, 0.3, 2);
      // galets et quelques provisions
      const g = caillou(Math.floor(r() * 999), 0.09, 0.06, 0.07, 0); g.translate(c.x0 + c.s * 0.9, c.yF + 0.03, ZN - 0.32); colPierre(g, c.yF, 0.1); lot.ajouter(g);
      { const base = c.reserve; for (let q = 0; q < 3; q++) { const nt = LP.galet(q + 5, 0.05, 0.045, 0.05, 0, 0.1); nt.translate(base.x + (q - 1) * 0.14, base.y + 0.035 + (q === 1 ? 0.0 : 0), ZN + [-0.12, 0.1, -0.02][q]); LP.colorer(nt, () => (q % 2 ? C('#7a4e2c') : C('#b78a48'))); lot.ajouter(nt); } }
    }
    // racines-rampes (tubes obliques au plan de marche) : leurs extrémités sont les points du graphe
    const rampes = [];
    for (const c of cellules) { yield;
      if (c.rangee === 1) rampes.push([{ x: c.x0 + c.s * 0.1, y: c.yF - 0.1 }, { x: c.x0 + c.s * 0.6, y: c.yF + 1.2 - 0.14 }]);   // le graphe monte le long de cette rampe
      else rampes.push([{ x: c.x0 - c.s * 1.05, y: c.yF - 0.1 }, { x: c.x0 - c.s * 1.64, y: c.yF + 0.82 - 0.14 }]);
    }
    rampes.forEach((p, i) => {
      const pts = []; for (let k = 0; k <= 5; k++) { const f = k / 5; pts.push({ x: mix(p[0].x, p[1].x, f), y: mix(p[0].y, p[1].y, f) + 0.12 * Math.sin(f * Math.PI) * 0.3, z: ZN - 0.04 + 0.02 * Math.sin(f * 5 + i) }); }
      const g = LP.facettes(tube(pts, 0.13, 5)); LP.colorer(g, (x, y, z, nx, ny) => kC(mixC(ECORCE, C('#a68660'), clamp(ny * 0.5 + 0.5)), 0.85 + 0.2 * KIT.bruit3(x * 5, y * 5, z * 5))); lot.ajouter(g);
    });

    // ================================================================ AGRÈS ET ANIMAUX DU DÉCOR
    obstacles.push({ x: CHENE.x, z: CHENE.z, r: 0.75 });
    const agres = [];
    const ajouterAgres = (id, type, nom, ancres, objet, animer, famille, etat) => {
      if (objet) objet.traverse((o) => { o.userData.agres = id; });
      const an = ancres.map((a) => (Array.isArray(a) ? { x: a[0], y: a[1], z: a[2], role: a[3] } : a));
      const ag = { id, type, nom, famille, ancres: an, etat: etat || {}, objet, animer: animer || (() => {}) };
      agres.push(ag); return ag;
    };
    const R_ = (p, role) => ({ x: p.x, y: p.y, z: p.z, role });
    const surSol = (x, z, dy = 0) => ({ x, y: hauteurSol(x, z) + dy, z });
    const matM = KIT.materiauLP({ double: true });                  // objets animés (tirage à part : ils bougent)
    const mesh = (g, nom, mat) => { LP.sansLueur(g); const m = new THREE.Mesh(g, mat || KIT.materiauLP()); m.name = nom; m.frustumCulled = false; return m; };
    const inverser = (g) => { const h = g.index ? g.toNonIndexed() : g; const p = h.attributes.position, n = h.attributes.normal; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)], b = [p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)]; p.setXYZ(i + 1, ...b); p.setXYZ(i + 2, ...a); } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return h; };
    // ─ la branche porteuse du chêne, un palier de planches et une lanterne (les Hautes Branches, coin du village)
    const LIANE = { x: 2.7, y: 4.2, z: 1.05, L: 3.55 };
    yield; {
      const br = [{ x: 0.2, y: 4.55, z: 0.9 }, { x: 1.2, y: 4.5, z: 1.0 }, { x: 2.3, y: 4.38, z: 1.05 }, { x: 3.3, y: 4.26, z: 1.1 }];
      const g = LP.facettes(tube(br, (q) => 0.2 - 0.12 * q, 6)); LP.colorer(g, (x, y, z, nx, ny) => kC(mixC(BOIS[1], BOIS[0], clamp(ny * 0.5 + 0.5)), 0.85)); lot.ajouter(g);
      // palier à gauche du tronc (planches rondes + garde-corps de cordes), lanterne qui pend
      const pl = LP.prisme(1.15, 1.1, 0.12, 10); pl.translate(-1.15, 4.05, 0.8); LP.colorer(pl, (x, y, z, nx, ny) => kC(ny > 0.5 ? C('#c9a066') : C('#8a6a44'), 0.9 + 0.15 * Math.sin(Math.atan2(z - 0.8, x + 1.15) * 7))); lot.ajouter(pl);
      for (let i = 0; i < 9; i++) { yield; const a = Math.PI * 0.5 + i / 8 * Math.PI * 1.2 - 0.2, px = -1.15 + Math.cos(a) * 1.05, pz = 0.8 + Math.sin(a) * 1.05; const po = LP.prisme(0.04, 0.035, 0.5, 4); po.translate(px, 4.1, pz); LP.colorer(po, () => C('#6a4c32')); lot.ajouter(po); }
      { const pts = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * 0.5 + i / 14 * Math.PI * 1.2 - 0.2; pts.push({ x: -1.15 + Math.cos(a) * 1.05, y: 4.58 + 0.04 * Math.sin(i * 1.7), z: 0.8 + Math.sin(a) * 1.05 }); } const cg = LP.facettes(tube(pts, 0.018, 4)); LP.colorer(cg, () => C('#d6c08a')); lot.ajouter(cg); }
      // échelle de corde jusqu'au sol (décor seulement)
      for (const dx of [-0.2, 0.2]) { yield; const pts = [{ x: -1.9 + dx, y: 4.05, z: 1.7 }, { x: -2.0 + dx, y: 2.0, z: 2.1 }, { x: -2.05 + dx, y: 0.1, z: 2.3 }]; const cg = LP.facettes(tube(pts, 0.016, 4)); LP.colorer(cg, () => C('#d6c08a')); lot.ajouter(cg); }
      for (let k = 0; k < 9; k++) { yield; const t = k / 8, y = mix(3.8, 0.35, t), x = mix(-1.9, -2.05, t), z = mix(1.76, 2.3, t); const ba = LP.prisme(0.03, 0.03, 0.46, 4); ba.rotateZ(Math.PI / 2); ba.translate(x - 0.23, y, z); LP.colorer(ba, () => C('#8a6a44')); lot.ajouter(ba); }
      // lanterne au bout de la branche
      const lan = LP.prisme(0.1, 0.12, 0.2, 6); lan.translate(3.1, 3.4, 1.1); LP.colorer(lan, () => C('#ffd98a')); LP.lueur(lan, () => 1); lot.ajouter(lan);
      const fil = LP.facettes(tube([{ x: 3.1, y: 4.28, z: 1.1 }, { x: 3.1, y: 3.62, z: 1.1 }], 0.012, 3)); LP.colorer(fil, () => C('#4a3a2a')); lot.ajouter(fil);
      // lierre qui pend de la branche
      const feu = LP.prisme(0.05, 0, 0.12, 4); feu.rotateX(Math.PI);
      for (let k = 0; k < 18; k++) { yield; const x = r.entre(0.4, 3.2), y = 4.5 - (x * 0.04) - r.entre(0, 0.2); const pts = [{ x, y, z: 1.0 }, { x: x + 0.03, y: y - 0.5, z: 1.04 }, { x: x - 0.02, y: y - r.entre(0.7, 1.4), z: 1.02 }]; const tg = LP.facettes(tube(pts, 0.012, 3)); LP.colorer(tg, () => C('#5a7a3a')); lot.ajouter(tg);
        const q = pts[2]; const f = feu.clone(); f.translate(q.x, q.y, q.z); LP.colorer(f, () => C(k % 3 ? '#6a9a46' : '#88b058')); lot.ajouter(f); }
    }
    // liane du vieux chêne (balançoire)
    yield; {
      const g = new THREE.Group(); g.position.set(LIANE.x, LIANE.y, LIANE.z);
      const pts = []; for (let k = 0; k <= 8; k++) pts.push({ x: Math.sin(k * 1.3) * 0.02, y: -k / 8 * LIANE.L, z: Math.cos(k * 1.1) * 0.02 });
      const v = LP.facettes(tube(pts, 0.04, 4)); LP.colorer(v, () => C('#7a9a52'));
      const boucle = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * TAU; boucle.push({ x: Math.cos(a) * 0.22, y: -LIANE.L + Math.sin(a) * 0.08 - 0.05, z: Math.sin(a) * 0.22 }); }
      const bg = LP.facettes(tube(boucle, 0.055, 4)); LP.colorer(bg, () => C('#8a6a44'));
      const lf = LP.prisme(0.07, 0, 0.14, 4); const parts = [v, bg];
      for (let k = 0; k < 9; k++) { yield; const f = lf.clone(); f.rotateX(Math.PI / 2); f.rotateY(r() * TAU); f.translate((r() - 0.5) * 0.15, -r() * LIANE.L * 0.85, (r() - 0.5) * 0.15); LP.colorer(f, () => C(k % 2 ? '#6a9a46' : '#88b058')); parts.push(f); }
      const m = mesh(KIT.fusionner(parts), 'liane', matM); g.add(m); racine.add(g);
      ajouterAgres('liane', 'balancoire', 'La liane du vieux chêne', [[LIANE.x, LIANE.y, LIANE.z, 'accroche'], [LIANE.x, LIANE.y - LIANE.L + 0.05, LIANE.z, 'siege'], R_(surSol(LIANE.x, LIANE.z + 1.2), 'devant')], g, (t, e) => {
        const ang = e && e.angle !== undefined && e.actif !== false && e.angle !== null ? e.angle : 0.06 * Math.sin(t * 1.1);
        g.rotation.z = ang; g.rotation.x = 0.03 * Math.sin(t * 0.8);
      }, 'balance', { angle: null });
    }
    // tronc creux couché (tunnel)
    yield; {
      const x = -6.6, z = 2.4, y = hauteurSol(x, z), pts = [];
      for (let k = 0; k <= 8; k++) { yield; pts.push({ x: x - 1.6 + k * 0.4, y: y + 0.42 + Math.sin(k * 0.6) * 0.03, z: z + Math.sin(k * 0.4) * 0.08 }); }
      const ext = LP.facettes(tube(pts, (q) => 0.48 - q * 0.04, 9, { })); LP.colorer(ext, (px, py, pz, nx, ny) => kC(mixC(ECORCE, C('#b8966c'), clamp(ny * 0.7)), 0.82 + 0.3 * clamp(ny * 0.5 + 0.5) + 0.12 * KIT.bruit3(px * 4, py * 4, pz * 4))); LP.lisser(ext, 0.5);
      const intr = inverser(LP.facettes(tube(pts, (q) => 0.4 - q * 0.04, 9))); LP.colorer(intr, () => C('#4a3322')); LP.lueur(intr, () => 0.6);
      lot.ajouter(ext); lot.ajouter(intr);
      for (const e of [0, 8]) { yield; const a0 = pts[e]; const an = LP.prisme(0.5, 0.5, 0.02, 9); an.rotateZ(Math.PI / 2); an.translate(a0.x, a0.y, a0.z); LP.colorer(an, () => C('#c9a46e')); lot.ajouter(an); }
      ajouterAgres('tronc', 'tunnel', 'Le tronc creux', [R_(surSol(x - 2.0, z), 'entree'), R_(surSol(x + 2.0, z), 'sortie')], null, null, 'tunnel');
      obstacles.push({ x: x - 0.8, z, r: 0.55 }, { x: x + 0.8, z, r: 0.55 }); contacts.push({ x, z, rx: 1.9, rz: 0.8, k: 0.55 });
    }
    // branche posée sur une pierre (bascule)
    yield; {
      const x = 6.6, z = 2.1, y = hauteurSol(x, z);
      { const g = caillou(8, 0.38, 0.3, 0.34, 1); g.translate(x, y + 0.12, z); colPierre(g, y, 0.4); lot.ajouter(g); }
      const g = new THREE.Group(); g.position.set(x, y + 0.5, z);
      const pts = []; for (let k = 0; k <= 8; k++) { const f = k / 8; pts.push({ x: (f - 0.5) * 3.4, y: 0.06 * Math.sin(f * Math.PI) - 0.0, z: 0.1 * Math.sin(f * 3) }); }
      const b = LP.facettes(tube(pts, (q) => 0.11 - Math.abs(q - 0.5) * 0.02, 6)); LP.colorer(b, (px, py, pz, nx, ny) => kC(mixC(BOIS[1], ECORCE, clamp(ny * 0.5 + 0.5)), 0.9));
      g.add(mesh(b, 'bascule', matM)); racine.add(g);
      ajouterAgres('bascule', 'bascule', 'La branche qui bascule', [[x - 1.5, y + 0.6, z, 'boutA'], [x + 1.5, y + 0.6, z, 'boutB'], [x, y + 0.5, z, 'pivot']], g, (t, e) => { g.rotation.z = (e && Number.isFinite(e.inclinaison) ? e.inclinaison : 0.8) * 0.27; }, 'bascule', { inclinaison: 0.8 });
      obstacles.push({ x, z, r: 0.45 }); contacts.push({ x, z, rx: 0.6, rz: 0.4, k: 0.5 });
    }
    // souche plate (guet)
    yield; {
      const x = -10.4, z = 1.3, y = hauteurSol(x, z);
      const g = LP.prisme(0.64, 0.54, 0.72, 9); LP.colorer(g, (px, py, pz, nx, ny) => (ny > 0.5 ? kC(mixC(C('#d4b078'), C('#b8925e'), clamp(Math.hypot(px - x, pz - z) / 0.5)), 0.9 + 0.12 * Math.sin(Math.hypot(px - x, pz - z) * 26)) : kC(mixC(BOIS[1], ECORCE, 0.5), 0.7 + 0.5 * clamp(py / 0.7)))); g.translate(x, y - 0.02, z);
      lot.ajouter(g);
      for (let k = 0; k < 5; k++) { yield; const a = k / 5 * TAU + 0.3; const rc = LP.prisme(0.18, 0.06, 1.0, 4); rc.rotateZ(1.2); rc.rotateY(a); rc.translate(x + Math.cos(a) * 0.5, y + 0.12, z + Math.sin(a) * 0.5); LP.colorer(rc, () => kC(BOIS[1], 0.85)); lot.ajouter(rc); }
      ajouterAgres('souche', 'guet', 'La souche du guetteur', [[x, y + 0.73, z, 'bout'], R_(surSol(x, z + 1.0), 'pied')], null, null, 'guet');
      obstacles.push({ x, z, r: 0.75 }); contacts.push({ x, z, rx: 1.0, rz: 0.8, k: 0.5 });
    }
    // champignon géant (rebond)
    yield; {
      const x = 9.6, z = 3.9, y = hauteurSol(x, z), s = 1.55;
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
      const pied = LP.prisme(0.22, 0.16, 0.7, 7); LP.colorer(pied, (px, py) => kC(C('#efe4cd'), 0.78 + 0.28 * clamp(py / 0.7)));
      const cap = LP.galet(4, 0.62, 0.34, 0.62, 1, 0.08); LP.lisser(cap, 0.75); cap.translate(0, 0.72, 0); LP.colorer(cap, (px, py, pz, nx, ny) => { const pt = Math.sin(Math.atan2(pz, px) * 5 + py * 9) > 0.86 && ny > 0.2; return kC(pt ? C('#f6ecdc') : C('#c8503a'), 0.65 + 0.5 * clamp((py - 0.5) / 0.4)); });
      const lam = LP.prisme(0.55, 0.2, 0.06, 9); lam.translate(0, 0.66, 0); LP.colorer(lam, () => C('#d8c3a0'));
      g.add(mesh(KIT.fusionner([pied, cap, lam]), 'champignon', matM)); racine.add(g);
      obstacles.push({ x, z, r: 0.45 }); contacts.push({ x, z, rx: 1.2, rz: 0.9, k: 0.5 });
      ajouterAgres('champignon', 'rebond', 'Le grand champignon', [[x, y + s * 0.94, z, 'chapeau'], R_(surSol(x, z + 1.3), 'pied')], g, (t, e) => { const ec = e && Number.isFinite(e.ecrase) ? e.ecrase : 0; g.scale.set(s * (1 + ec * 0.1), s * (1 - ec * 0.24), s * (1 + ec * 0.1)); }, 'rebond', { ecrase: 0 });
    }
    // tas de feuilles mortes
    yield; {
      const x = 13.8, z = 2.2, y = hauteurSol(x, z);
      const g = new THREE.Group(); g.position.set(x, y, z);
      const base = LP.galet(12, 1.1, 0.42, 0.95, 1, 0.22); LP.lisser(base, 0.6); const pal = [C('#b0622a'), C('#96461e'), C('#c48c3c'), C('#78482a'), C('#a8742c')];
      LP.colorer(base, (px, py, pz, nx, ny) => kC(pal[Math.abs(Math.floor(px * 6 + pz * 5 + py * 4)) % 5], 0.78 + 0.3 * clamp(ny * 0.5 + 0.5)));
      const parts = [base]; const feu = LP.prisme(0.12, 0, 0.02, 4); feu.scale(1, 1, 1.7);
      for (let k = 0; k < 18; k++) { yield; const f = feu.clone(); f.rotateY(r() * TAU); const a = r() * TAU, d = Math.sqrt(r()) * 1.1; f.translate(Math.cos(a) * d, 0.02 + r() * 0.05, Math.sin(a) * d * 0.85); LP.colorer(f, () => kC(pal[k % 5], 0.9)); parts.push(f); }
      g.add(mesh(KIT.fusionner(parts), 'feuilles', matM)); racine.add(g);
      ajouterAgres('feuilles', 'plongeon', 'Le tas de feuilles', [[x, y + 0.4, z, 'centre'], R_(surSol(x - 1.6, z + 0.4), 'elan')], g, (t, e) => { const ec = e && Number.isFinite(e.ecrase) ? e.ecrase : 0; g.scale.set(1 + ec * 0.15, 1 - ec * 0.5, 1 + ec * 0.15); }, 'plonge', { ecrase: 0 });
      contacts.push({ x, z, rx: 1.4, rz: 1.1, k: 0.35 });
    }
    // glissière d'argile (au bord du ruisseau) : creusée dans le sol et peinte ; ancres seules
    yield; {
      const x = 4.6, zr = lit(x) - largeur(x);
      ajouterAgres('glissiere', 'glissade', "La glissière d'argile", [R_(surSol(x, zr - 1.9, 0.02), 'haut'), R_(surSol(x, zr + 0.1, 0.02), 'bas')], null, null, 'glisse', { glisse: 0 });
    }
    // pierres de gué
    const gue = [];
    yield; {
      const z0 = lit(XGUE) - largeur(XGUE) - 0.3, z1 = lit(XGUE) + largeur(XGUE) + 0.3;
      for (let k = 0; k < 5; k++) { yield; const f = (k + 0.5) / 5, z = mix(z0, z1, f), x = XGUE + Math.sin(k * 1.7) * 0.25; const g = caillou(70 + k, 0.4, 0.28, 0.34, 1); g.translate(x, NIVEAU_EAU - 0.1, z); colPierre(g, NIVEAU_EAU - 0.3, 0.5); lot.ajouter(g); gue.push({ x, y: NIVEAU_EAU + 0.2, z }); }
      ajouterAgres('gue', 'gue', 'Les pierres du gué', gue.map((p) => R_(p, 'pierre')), null, null, 'sautille');
    }
    // nénuphar qui tourne (mare)
    yield; {
      const x = -9.5, z = lit(x) + 0.2;
      const g = new THREE.Group(); g.position.set(x, NIVEAU_EAU + 0.015, z);
      const pad = (rr) => { const p = LP.prisme(rr, rr, 0.015, 11); LP.colorer(p, (px, py, pz) => kC(mixC(C('#3f6a2c'), C('#5e8a3a'), clamp(Math.hypot(px, pz) / rr)), 0.9)); return p; };
      const parts = [pad(0.75)]; for (let k = 0; k < 3; k++) { const p = pad(0.3); p.translate(Math.cos(k * 2.2) * 1.3, 0.004, Math.sin(k * 2.2) * 0.9); parts.push(p); }
      for (let k = 0; k < 8; k++) { yield; const pe = LP.prisme(0.06, 0, 0.15, 4); pe.scale(1, 1, 1.6); pe.rotateX(0.5); pe.rotateY(k / 8 * TAU); pe.translate(0.35, 0.03, -0.2); LP.colorer(pe, () => C('#f6e6ee')); parts.push(pe); }
      g.add(mesh(KIT.fusionner(parts), 'nenuphar', matM)); racine.add(g);
      let angN = 0, tN = 0;
      ajouterAgres('nenuphar', 'tourbillon', 'Le nénuphar qui tourne', [[x, NIVEAU_EAU + 0.05, z, 'centre'], R_(surSol(x, lit(x) - largeur(x) - 0.5), 'bord')], g, (t, e) => {
        const dt = Math.min(0.1, Math.max(0, t - tN)); tN = t; angN += dt * (0.05 + 2.2 * (e && Number.isFinite(e.force) ? e.force : 0)); g.rotation.y = angN;
      }, 'tourne', { force: 0 });
    }
    // vesse-de-loup (balle qu'on pousse)
    yield; {
      const x = 3.7, z = 5.0, y0 = hauteurSol(x, z);
      const g = new THREE.Group(); g.position.set(x, y0, z);
      const sg = LP.galet(9, 0.32, 0.3, 0.32, 1, 0.06); LP.lisser(sg, 0.8); sg.translate(0, 0.27, 0); LP.colorer(sg, (px, py, pz, nx, ny) => kC(C('#f2ead8'), 0.7 + 0.35 * clamp(ny * 0.5 + 0.5)));
      const balle = mesh(sg, 'vesse', matM); g.add(balle); racine.add(g);
      ajouterAgres('vesse', 'ballon', 'La vesse-de-loup', [[x, y0 + 0.3, z, 'position']], g, (t, e) => {
        if (e && Number.isFinite(e.x)) { g.position.set(e.x, hauteurSol(e.x, e.z), e.z); balle.rotation.set(0, 0, -(e.angle || 0)); }
        const s = e && Number.isFinite(e.souffle) ? e.souffle : 0; balle.scale.set(1 + s * 0.05, 1 - s * 0.15, 1 + s * 0.05);
      }, 'pousse', { x, z, angle: 0, souffle: 0 });
    }
    // pont de racines, racine creuse (tunnel de la lisière) et marches de racines : tracés puis maillés
    const zP0 = lit(XPONT) - largeur(XPONT) - 0.7, zP1 = lit(XPONT) + largeur(XPONT) + 0.7;
    const pontCourbe = (f) => ({ x: XPONT + Math.sin(f * Math.PI) * 0.25, y: mix(hauteurSol(XPONT, zP0), hauteurSol(XPONT, zP1), f) + Math.sin(f * Math.PI) * 0.85 + 0.12, z: mix(zP0, zP1, f) });
    const tunnelCourbe = (f) => ({ x: XTUN + Math.sin(f * Math.PI * 2) * 0.35, y: mix(hautCoupe(XTUN) - 0.1, 0.22, f), z: ZC + 0.4 + 0.1 * Math.sin(f * Math.PI) });
    const marchesCourbe = (f) => ({ x: XMAR + mix(-1.7, 1.7, f), y: mix(hautCoupe(XMAR - 1.7) - 0.1, 0.1, f), z: ZC + 0.36 });
    yield; {
      for (let b = 0; b < 3; b++) { yield;                              // brins entrelacés
        const pts = []; for (let k = 0; k <= 16; k++) { const f = k / 16, p = pontCourbe(f), a = f * 9 + b * TAU / 3; pts.push({ x: p.x + Math.cos(a) * 0.12, y: p.y - 0.14 + Math.sin(a) * 0.07, z: p.z }); }
        pts.unshift({ x: pts[0].x - 0.2, y: pts[0].y - 0.35, z: pts[0].z - 0.7 }); pts.push({ x: pts[pts.length - 1].x + 0.2, y: pts[pts.length - 1].y - 0.35, z: pts[pts.length - 1].z + 0.7 });
        const g = LP.facettes(tube(pts, (q, k) => 0.13 + 0.03 * Math.sin(k * 0.7 + b), 5)); LP.colorer(g, (x, y, z, nx, ny) => kC(mixC(BOIS[1], C('#a98862'), clamp(ny * 0.5 + 0.5)), 0.8 + 0.25 * Math.sin(x * 7 + b))); lot.ajouter(g);
      }
      // racine creuse : gouttière ouverte vers le spectateur, collée à la face (on voit passer les créatures)
      const NS = 16, Ra = 0.46, pos = [], idx = [], col = [];
      for (let k = 0; k <= NS; k++) { yield; const p = tunnelCourbe(k / NS); for (let q = 0; q <= 8; q++) { const phi = (q / 8 * 2 - 1) * 2.0; const rr = Ra + 0.04 * Math.sin(k * 0.9); const ox = Math.sin(phi) * rr, oz = -Math.cos(phi) * rr; pos.push(p.x + ox, p.y + 0.26, p.z + oz + 0.12); const sh = 0.55 + 0.4 * Math.abs(phi) / 2.0; col.push(...kC(mixC(C('#cdb48c'), BOIS[0], clamp(Math.abs(phi) / 2.0)), sh)); } }
      for (let k = 0; k < NS; k++) for (let q = 0; q < 8; q++) { yield; const A = k * 9 + q, B = A + 1, Cc = A + 9, D = A + 10; idx.push(A, Cc, B, B, Cc, D); }
      const gt = new THREE.BufferGeometry(); gt.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gt.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gt.setIndex(idx); gt.computeVertexNormals();
      { const n = gt.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getZ(i); if (s < 0) { const iv = gt.index.array; for (let i = 0; i < iv.length; i += 3) { const t = iv[i + 1]; iv[i + 1] = iv[i + 2]; iv[i + 2] = t; } gt.computeVertexNormals(); } }
      LP.sansLueur(gt); lot.ajouter(gt);
      // marches : troncs travers diagonaux plantés dans la face
      for (let k = 0; k < 9; k++) { yield; const p = marchesCourbe((k + 0.5) / 9); const g = LP.prisme(0.13, 0.11, 1.4, 6); g.rotateZ(Math.PI / 2); g.translate(p.x, p.y - 0.12, p.z + 0.03); LP.colorer(g, (x, y, z, nx, ny) => kC(mixC(BOIS[1], ECORCE, clamp(ny * 0.5 + 0.5)), 0.85 + 0.1 * Math.sin(k + y * 9))); lot.ajouter(g); }
      // un tronc diagonal contre la face, qui porte les marches
      { const g = LP.facettes(tube([{ x: XMAR - 1.8, y: hautCoupe(XMAR - 1.8) + 0.1, z: ZC + 0.14 }, { x: XMAR + 1.8, y: -0.05, z: ZC + 0.14 }], 0.1, 5)); LP.colorer(g, () => kC(BOIS[1], 0.8)); lot.ajouter(g); }
    }

    // ─ pierres : berges, prairie, plateau
    yield; {
      for (let i = 0; i < 26; i++) { yield; const x = (r() * 2 - 1) * XC * 1.2, side = r() < 0.5 ? -1 : 1, z = lit(x) + side * (largeur(x) + 0.1 + r() * 0.8), s = 0.1 + r() * 0.28; const g = caillou(Math.floor(r() * 999), s, s * 0.7, s * 0.85, s > 0.3 ? 1 : 0); g.rotateY(r() * 6); g.translate(x, hauteurSol(x, z) + s * 0.1, z); colPierre(g, hauteurSol(x, z) - s * 0.3, s); lot.ajouter(g); }
      for (let i = 0; i < 9; i++) { yield;
        const x = (r() * 2 - 1) * 24, z = ZC + PEAU + 1.5 + r() * 12; if (Math.abs(z - lit(x)) < largeur(x) + 1.4 || Math.hypot(x - BAUGE.x, z - BAUGE.z) < 3 || surSentier(x, z) < 0.8) continue;
        const s = 0.2 + r() * 0.35; const g = caillou(Math.floor(r() * 999), s * 1.1, s * 0.7, s * 0.9, 1); g.rotateY(r() * 6); g.translate(x, hauteurSol(x, z) + s * 0.1, z); colPierre(g, hauteurSol(x, z) - s * 0.3, s * 1.2); lot.ajouter(g);
        contacts.push({ x, z, rx: s * 1.6, rz: s * 1.2, k: 0.5 }); if (s > 0.3) obstacles.push({ x, z, r: s * 0.9 });
      }
      for (let i = 0; i < 4; i++) { yield; const x = (r() * 2 - 1) * 24, z = ZC - 2.5 - r() * 5, s = 0.4 + r() * 0.5; const g = caillou(Math.floor(r() * 999), s, s * 0.7, s, 1); g.translate(x, hautPlateau(x, z) - s * 0.2, z); colPierre(g, hautPlateau(x, z) - s * 0.3, s * 1.2); lot.ajouter(g); }
    }
    // buissons de mûres (sources), champignons et un buisson de lisière
    const buissons = [[-11.5, 4.6], [12.6, 5.0], [-20, 1.6], [19.8, 1.8]];
    buissons.forEach(([bx, bz], i) => {
      const y0 = hauteurSol(bx, bz);
      for (let k = 0; k < 4; k++) { const a = r() * TAU, d = r() * 0.7, sz = 0.55 + r() * 0.35; const g = LP.galet(Math.floor(r() * 999), sz, sz * 0.78, sz, 1, 0.18); LP.lisser(g, 0.6); g.translate(bx + Math.cos(a) * d, y0 + 0.4 + r() * 0.35, bz + Math.sin(a) * d * 0.8); LP.colorer(g, (x, y, z) => kC(mixC(C('#41683a'), C('#86ae52'), clamp((y - y0 - 0.1) / 1.1)), 0.7 + 0.4 * clamp((y - y0) / 1.0))); lot.ajouter(g); }
      for (let k = 0; k < 8; k++) { const a = r() * TAU, d = 0.2 + r() * 0.75; const g = LP.galet(k, 0.05, 0.045, 0.045, 0, 0.1); g.translate(bx + Math.cos(a) * d, y0 + 0.3 + r() * 0.7, bz + Math.sin(a) * d * 0.8); LP.colorer(g, () => C(k % 3 ? '#2a0d22' : '#5a1a48')); lot.ajouter(g); }
      sources.push({ id: 'ronce' + i, type: 'ronce', nom: 'Le roncier', fruit: 'mure', pos: { x: bx, y: y0, z: bz }, buisson: true, rayon: 1.1 });
      obstacles.push({ x: bx, z: bz, r: 1.0 }); contacts.push({ x: bx, z: bz, rx: 1.5, rz: 1.2, k: 0.55 });
    });
    yield; {
      const pg = LP.prisme(0.2, 0.15, 0.7, 6), cg = LP.galet(2, 0.55, 0.3, 0.55, 1, 0.06); LP.lisser(cg, 0.7);
      [[1.7, 0.2], [2.2, 0.6], [-1.8, 0.45], [-14.8, 2.4], [16.3, 2.2], [1.95, 0.05], [-9.6, 1.9]].forEach(([x, z], i) => {
        const sc = 0.22 + (i * 0.37 % 1) * 0.16, y = hauteurSol(x, z); const ry = i * 1.7;
        const p = pg.clone(); LP.colorer(p, () => C('#efe4cd')); const c = cg.clone().translate(0, 0.66, 0); LP.colorer(c, (px, py, pz, nx, ny) => kC(i % 2 ? C('#c8503a') : C('#c89a4a'), 0.7 + 0.4 * clamp(ny)));
        const m = KIT.matrice(x, y - 0.02, z, ry, sc); lot.ajouter(p, m); lot.ajouter(c, m);
      });
    }

    // ================================================================ BAUGE ET FRUITS
    const bauge = KIT.creerBauge({ centre: { x: BAUGE.x, y: -BAUGE.prof, z: BAUGE.z }, rayon: BAUGE.r, profondeur: BAUGE.prof, capacite: 40, types: ['pomme', 'merise', 'mure', 'prune', 'pomme'], hauteur: hauteurSol, places: 90, visuel: 1, echelleFruits: 1.9, pasPlaces: 0.62, tailleGouttes: 0.05, cuvette: { couleur: '#8d6a46' } });
    bauge.groupe.userData.bauge = true; ajouter(bauge.groupe, 'bauge');
    obstacles.push({ x: CHENE.x, z: CHENE.z, r: 0.75 });
    const fruits = KIT.creerFruits({ max: 320, detail: 0, lisse: 0.4 }); fruits.mesh.name = 'fruits'; racine.add(fruits.mesh);
    for (const src of sources) { yield;
      const { x, z } = src.pos, rr = src.buisson ? 1.45 : 0.95;
      src.cueillette = [];
      for (let q = 0; q < 4; q++) { yield; const a = q / 4 * TAU + 0.5, cx = x + Math.cos(a) * rr, cz = z + Math.sin(a) * rr; if (Math.abs(cz - lit(cx)) < largeur(cx) + 0.3) continue; src.cueillette.push({ x: cx, y: hauteurSol(cx, cz), z: cz }); }
      if (!src.cueillette.length) src.cueillette.push({ x, y: hauteurSol(x, z + 1.2), z: z + 1.2 });
      src.max = src.buisson ? 8 : 6; src.stock = 0; src.au = []; src._t = 0; src._repousse = 12 + r() * 14;
      src._tomber = () => {
        if (src.au.length >= src.max) return false;
        let fx, fy, fz;
        if (src.buisson) { const a = r() * TAU, d = r() * 0.9; fx = x + Math.cos(a) * d; fz = z + Math.sin(a) * d * 0.8; fy = hauteurSol(x, z) + 0.35 + r() * 0.55; }
        else { const a = r() * TAU, d = 0.5 + r() * 1.1; fx = x + Math.cos(a) * d; fz = z + Math.sin(a) * d; fy = hauteurSol(fx, fz) - 0.02; }
        const i = fruits.ajouter(src.fruit, fx, fy, fz, src.buisson ? 0.8 : 1); if (i < 0) return false;
        src.au.push(i); src.stock = src.au.length; return true;
      };
      src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; fruits.retirer(i); src.stock = src.au.length; return src.fruit; };
      src.secouer = () => { let n = 0; for (let q = 0; q < 3; q++) if (src._tomber()) n++; const A = arbresMaillages[src.id]; if (A) A.secousse = 1.2; return n; };
      for (let q = 0; q < (src.buisson ? 5 : 3); q++) { yield; src._tomber(); }
    }

    // ================================================================ HERBES, FLEURS, PETITES VIES
    yield; {
      const ph = [];
      const touffe = (x, z, s, teinte) => ph.push({ x, y: hauteurSol(x, z) - 0.01, z, s, r: r() * TAU, teinte });
      // le long du ruisseau (joncs, plus hauts), au pied du talus, autour des arbres et des sentiers
      for (let i = 0; i < 34; i++) { yield; const x = (r() * 2 - 1) * XC * 1.15, side = r() < 0.5 ? -1 : 1, z = lit(x) + side * (largeur(x) * (0.8 + r() * 0.4) + r() * 0.5); touffe(x, z, 1.5 + r() * 1.2, [0.85, 1.0, 0.8]); }
      for (let i = 0; i < 24; i++) { yield; const x = (r() * 2 - 1) * XC * 1.15, z = ZC + 0.15 + r() * 0.6; touffe(x, z, 0.8 + r() * 0.6); }
      for (let i = 0; i < 30; i++) { yield; const x = (r() * 2 - 1) * 25, z = ZC + PEAU + 0.8 + Math.pow(r(), 0.8) * 12; if (Math.abs(z - lit(x)) < largeur(x) + 0.9 || Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r + 1.3 || surSentier(x, z) < 0.6) continue; touffe(x, z, 0.7 + r() * 0.8); }
      for (let i = 0; i < 14; i++) { yield; const x = (r() * 2 - 1) * 27, z = lit(x) + largeur(x) + 1.6 + r() * 9; if (z > 20) continue; touffe(x, z, 0.9 + r() * 0.9); }
      for (let i = 0; i < 18; i++) { yield; const x = (r() * 2 - 1) * XW, z = ZC - 0.1 - r() * 0.4; touffe(x, hautPlateau(x, z) - hauteurSol(x, z) + 0, 1, null); ph.pop(); ph.push({ x, y: hautPlateau(x, z) - 0.01, z, s: 0.9 + r() * 0.7, r: r() * TAU }); }
      const h = KIT.creerTouffes({ positions: ph, couleurs: ['#4f7a30', '#b6d070'], brins: 7, hauteur: 0.3, largeur: 0.36, souplesse: 2.5, graine: 5, nom: 'herbes', fusion: true }); racine.add(h);
      racine.userData.herbes = h;
    }
    // papillons (un seul maillage instancié) et lucioles (points additifs, la nuit)
    const papillons = (() => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.09, 0, -0.07, 0.09, 0, 0.07, 0, 0, 0, -0.09, 0, 0.07, -0.09, 0, -0.07], 3));
      g.computeVertexNormals(); LP.colorer(g, () => [1, 1, 1]); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); } LP.sansLueur(g);
      const cols = [C('#f0c060'), C('#f3f0e8'), C('#e89a50'), C('#9fb8e8'), C('#f0c060'), C('#e89a50')];
      const mats = cols.map(() => new THREE.Matrix4());
      const im = KIT.instancesLP(g, mats, { couleurs: cols.map((c) => kC(c, 1.4)), double: true, nom: 'papillons' }); im.frustumCulled = false;
      const L = cols.map((_, i) => ({ cx: (r() * 2 - 1) * 16, cz: 2 + r() * 12, ph: r() * TAU, r: 1 + r() * 2, i }));
      return { im, L };
    })();
    const lucioles = (() => {
      const n = 120, pos = new Float32Array(n * 3), base = [];
      for (let i = 0; i < n; i++) base.push(i < 40 ? [(r() * 2 - 1) * 19, 0.3 + r() * 4.2, ZC + 0.4 + r() * 1.8, r() * TAU] : [(r() * 2 - 1) * 22, 0.4 + r() * 2.4, 0.5 + r() * 13, r() * TAU]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const U = { uNuit: KIT.u.nuit, uPx: { value: 60 } };
      const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        vertexShader: 'uniform float uNuit, uPx; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(uPx * .016, 1.5, 7.); }',
        fragmentShader: 'uniform float uNuit; void main(){ vec2 v = gl_PointCoord - .5; float r = dot(v, v); gl_FragColor = vec4(1., .95, .6, uNuit * (exp(-r * 60.) + .3 * exp(-r * 12.))); }' });
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.name = 'lucioles'; pts.renderOrder = 7; pts.visible = false;
      const vt = new THREE.Vector2();
      pts.onBeforeRender = (rd, s, cam) => { rd.getDrawingBufferSize(vt); const h = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : 8; U.uPx.value = vt.y / Math.max(0.1, h) * 3; };
      racine.add(pts); return { pts, base, pos };
    })();
    racine.add(papillons.im);

    // ================================================================ PEINTURE DU SOL, ASSEMBLAGE
    yield; {
      const mat = KIT.materiauLP({ carte: yield* peindreSol(THREE, RECT_S, KIT.alea(91), { sentiers, arbres: arbresInfo, contacts }), carteRect: RECT_S });
      const sol = new THREE.Mesh(solGeo, mat); sol.name = 'sol'; sol.frustumCulled = false; racine.add(sol);
    }
    // (D) premier plan : fougères et herbes hautes qui débordent du cadre (coins bas), rais de soleil filtré
    yield; {
      const LS = KIT.lot('premier-plan');
      const fougere = (x, z, sc, rot) => { const y0 = hauteur(x, z);
        for (let q = 0; q < 7; q++) { const phi = rot + q / 7 * TAU + r() * 0.3, Lf = (0.9 + r() * 0.5) * sc; let px = x, py = y0 + 0.02, pz = z, e = 1.1 - r() * 0.3; const spn = [];
          for (let i = 0; i <= 7; i++) { spn.push([px, py, pz]); const dl = Lf / 7; px += Math.cos(e) * Math.cos(phi) * dl; py += Math.sin(e) * dl; pz += Math.cos(e) * Math.sin(phi) * dl; e -= 0.3; }
          const side = [-Math.sin(phi), 0, Math.cos(phi)], pos = [];
          for (let i = 0; i < 7; i++) { const f = (i + 0.5) / 7, w = 0.16 * sc * Math.sin(Math.PI * Math.min(1, f * 1.05 + 0.05)); const [ax, ay, az] = spn[i], [bx, by, bz] = spn[i + 1];
            for (const sg of [-1, 1]) pos.push(ax, ay, az, bx, by, bz, (ax + bx) / 2 + side[0] * w * sg, (ay + by) / 2 - w * 0.3, (az + bz) / 2 + side[2] * w * sg); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.6, 0.8);
          LP.colorer(g, (gx, gy, gz) => mixC(C('#2f5a26'), C('#8cbc50'), clamp(Math.hypot(gx - x, gz - z) / Lf + 0.15 * KIT.bruit2(gx * 4, gz * 4))));
          LP.souplesse(g, (gx, gy, gz) => 0.1 * (Math.hypot(gx - x, gz - z) / Lf) ** 2); LS.ajouter(g); }
      };
      const herbe = (x, z, sc) => { const y0 = hauteur(x, z); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + r() * 0.5, h = (0.35 + r() * 0.3) * sc; const g = LP.lame(h, 0.05 * sc, (r() - 0.3) * 0.5); g.rotateY(a); g.translate(x + Math.cos(a) * 0.05, y0, z + Math.sin(a) * 0.05); const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 0.6, 0.8);
        LP.colorer(g, (gx, gy) => mixC(C('#3e6a2a'), C('#b8d070'), clamp((gy - y0) / h))); LP.souplesse(g, (gx, gy) => 0.12 * ((gy - y0) / h) ** 2); LS.ajouter(g); } };
      for (const [x, z, sc] of [[-6.6, 3.9, 1.5], [-5.9, 4.5, 1.2], [-2.6, 4.4, 1.4], [-3.4, 4.9, 1.1], [-9.5, 4.2, 1.4], [3.8, 4.6, 1.3], [8.5, 4.4, 1.5], [-12.5, 4.0, 1.3], [12.6, 4.2, 1.4]]) { yield; fougere(x, z, sc, r() * TAU); }
      // (D) bord de la lisière : buissons ronds, fougères et herbes sur le plateau, juste derrière la lèvre du talus
      for (let i = 0; i < 26; i++) { yield; const x = -24 + i * 1.9 + (r() - 0.5) * 1.2, z = ZC - 0.9 - r() * 2.6; if (sorties.some((xt) => Math.abs(xt - x) < 0.9)) continue; const y = hautPlateau(x, z);
        if (r() < 0.45) { const sz = 0.45 + r() * 0.5; for (let k = 0; k < 3; k++) { const g = LP.galet(Math.floor(r() * 999), sz * (0.8 + r() * 0.3), sz * 0.75, sz * 0.8, 1, 0.2); LP.lisser(g, 0.7); const ox = (k - 1) * sz * 0.7, oy = sz * (0.45 + (k === 1 ? 0.3 : 0)); g.translate(x + ox, y + oy, z + (r() - 0.5) * 0.3);
            LP.colorer(g, (gx, gy, gz) => { const t = clamp((gy - y) / (sz * 1.6)); return kC(mixC(C('#335e2a'), C('#9cc458'), t), 0.75 + 0.35 * t); }); LS.ajouter(g); } }
        else if (r() < 0.6) fougere(x, z, 1.2 + r() * 0.5, r() * TAU); else herbe(x, z, 1.3); }
      // (D) souches et champignons au bord de la lisière
      for (const [x, z, h, rr] of [[-8.6, ZC - 0.8, 0.42, 0.32], [-2.4, ZC - 1.1, 0.3, 0.26], [5.2, ZC - 0.9, 0.38, 0.3], [-14.5, ZC - 1.0, 0.34, 0.28]]) { yield;
        if (sorties.some((xt) => Math.abs(xt - x) < 0.9)) continue; const y = hautPlateau(x, z);
        const g = LP.prisme(rr, rr * 0.85, h, 8); g.translate(x, y - 0.04, z); LP.colorer(g, (gx, gy, gz, nx, ny) => (ny > 0.7 ? C('#d8b888') : kC(ECORCE, 0.75 + 0.25 * clamp((gy - y) / h)))); lot.ajouter(g);
        for (let k = 0; k < 3; k++) { const a = r() * TAU, d = rr + 0.12 + r() * 0.15, mx = x + Math.cos(a) * d, mz = z + Math.sin(a) * d * 0.6, my = hautPlateau(mx, mz), hs = 0.09 + r() * 0.07;
          const st = LP.prisme(0.022, 0.018, hs, 5); st.translate(mx, my, mz); LP.colorer(st, () => C('#efe4cc')); lot.ajouter(st);
          const cap = LP.galet(Math.floor(r() * 99), 0.065, 0.035, 0.065, 1, 0.08); LP.lisser(cap, 0.8); cap.translate(mx, my + hs, mz); LP.colorer(cap, (gx, gy, gz, nx, ny) => (ny > 0 ? (k % 2 ? C('#c8482c') : C('#d89a4a')) : C('#e8dcc0'))); lot.ajouter(cap); }
      }
      for (const [x, z, sc] of [[-7.2, 3.4, 1.4], [-5.2, 4.1, 1.2], [-2.2, 3.7, 1.2], [-3.9, 4.3, 1.5], [-8.4, 4.8, 1.3], [2.6, 4.2, 1.2], [6.2, 4.0, 1.3], [-11, 4.6, 1.2]]) { yield; herbe(x, z, sc); }
      ajouter(LS.maillage(KIT.materiauLP({ souple: 1, soupleAttr: true, double: true })), 'premier-plan');
      // deux rais de soleil filtré (un plan additif étroit chacun) : du haut de la lisière vers le parvis
      const U = { uT: KIT.u.temps, uNuit: KIT.u.nuit };
      const mR = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
        vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'uniform float uT, uNuit; varying vec2 vU; void main(){ float b = smoothstep(0., .35, vU.x) * smoothstep(1., .65, vU.x) * smoothstep(0., .3, vU.y) * smoothstep(1., .6, vU.y); float g = .85 + .15 * sin(vU.y * 19. - uT * .6); gl_FragColor = vec4(vec3(1., .88, .58) * b * g * .14 * (1. - uNuit), 1.); }' });
      for (const [x, z, rot] of [[-7.5, 0.2, 0.45], [-1.8, 0.6, 0.4]]) { yield; const gR = new THREE.PlaneGeometry(1.1, 7.5); gR.translate(0, 3.75, 0); const m = new THREE.Mesh(gR, mR); m.position.set(x, 0, z); m.rotation.set(0, 0, rot); m.renderOrder = 6; m.frustumCulled = false; m.name = 'rai'; racine.add(m); }
    }
    for (const g of lot.liste) { yield; const p = g.attributes.position; let a = g.attributes.aLueur; const arr = a ? a.array : new Float32Array(p.count); let touche = false;
      for (let i = 0; i < p.count; i++) { yield; const z = p.getZ(i); if (z < ZC + 0.05 && z > ZC - PROF - 0.2 && champ(p.getX(i), p.getY(i)) < 0.05) { arr[i] = Math.max(arr[i], 0.55); touche = true; } }
      if (touche && !a) g.setAttribute('aLueur', new THREE.BufferAttribute(arr, 1)); else if (a) a.needsUpdate = true; }
    yield; ajouter(lot.maillage(KIT.materiauLP()), 'decor');

    // ================================================================ TOILE DE FOND
    const EL = 0.52;
    yield; const toile = yield* KIT.creerToileG({ px: [2048, 768], largeur: 56, hauteur: 21, decalage: [0, 4.5], parallaxe: [0.16, 0.1], graine: 29, reference: { cible: { x: 0, y: 2.2, z: 0 }, elevation: EL }, nuit: { teinte: [0.1, 0.15, 0.24], etoiles: true }, peindre: peindreToile });
    racine.add(toile.mesh);

    // ================================================================ LUMIÈRE
    const tableAmb = KIT.ambiances([
      { h: 0.0, soleilCouleur: '#9fb4e6', soleilIntensite: 0.85, cielHaut: '#16244c', cielZenith: '#101a38', cielHorizon: '#33416a', cielBas: '#1c2a22', hemiIntensite: 0.6, brumeCouleur: '#26324e', brumeDensite: 0, expo: 1, nuit: 1,
        lpSoleil: '#46568a', lpCiel: '#3a4c74', lpSol: '#2a3424', lpContre: '#1c2a48', lpBrume: '#26324e' },
      { h: 0.22, soleilCouleur: '#ffc89a', soleilIntensite: 1.5, cielHaut: '#c8b0a0', cielZenith: '#7a90b0', cielHorizon: '#f0c8a8', cielBas: '#55663f', hemiIntensite: 0.55, brumeCouleur: '#dcc4aa', brumeDensite: 0, expo: 1, nuit: 0.35,
        lpSoleil: '#a88468', lpCiel: '#8a8478', lpSol: '#4a4a30', lpContre: '#304060', lpBrume: '#d4c0a4' },
      { h: 0.3, soleilCouleur: '#ffe6bc', soleilIntensite: 2.3, cielHaut: '#b8d0d8', cielZenith: '#8aaed0', cielHorizon: '#eaead0', cielBas: '#6c7e4c', hemiIntensite: 0.75, brumeCouleur: '#d4e0c0', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#c8ac88', lpCiel: '#b4b8a2', lpSol: '#6a7040', lpContre: '#26324a', lpBrume: '#d4e0c0' },
      { h: 0.4, soleilCouleur: '#ffe0b0', soleilIntensite: 2.4, cielHaut: '#c0d8e0', cielZenith: '#98b8d4', cielHorizon: '#f2eccc', cielBas: '#748654', hemiIntensite: 0.78, brumeCouleur: '#d8e4c0', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#d8b88e', lpCiel: '#c2c4aa', lpSol: '#707a44', lpContre: '#283452', lpBrume: '#d8e4c0' },
      { h: 0.66, soleilCouleur: '#ffd29a', soleilIntensite: 2.2, cielHaut: '#c8d4c8', cielZenith: '#90acc8', cielHorizon: '#f2dcb4', cielBas: '#70804c', hemiIntensite: 0.72, brumeCouleur: '#e0d4a8', brumeDensite: 0, expo: 1, nuit: 0,
        lpSoleil: '#cc9e70', lpCiel: '#b4b098', lpSol: '#6a6c3c', lpContre: '#24304a', lpBrume: '#e0d4a8' },
      { h: 0.8, soleilCouleur: '#ff9e6a', soleilIntensite: 1.6, cielHaut: '#b4847a', cielZenith: '#506a8a', cielHorizon: '#e89a70', cielBas: '#4a4030', hemiIntensite: 0.5, brumeCouleur: '#c08a70', brumeDensite: 0, expo: 1, nuit: 0.3,
        lpSoleil: '#a86848', lpCiel: '#7a7078', lpSol: '#3e3a28', lpContre: '#2a3456', lpBrume: '#b88a70' },
      { h: 0.88, soleilCouleur: '#8aa0e0', soleilIntensite: 0.6, cielHaut: '#26304e', cielZenith: '#121a30', cielHorizon: '#2a3150', cielBas: '#1e2820', hemiIntensite: 0.3, brumeCouleur: '#1a1a28', brumeDensite: 0, expo: 1, nuit: 1,
        lpSoleil: '#46568a', lpCiel: '#3a4c74', lpSol: '#2a3424', lpContre: '#1c2a48', lpBrume: '#26324e' },
    ]);
    const dirJour = new THREE.Vector3(-5.4, 8.5, 4.2).normalize(), dirLune = new THREE.Vector3(-0.3, 0.9, 0.35).normalize();
    const GAIN = { lpSoleil: 1.25, lpCiel: 1.1, lpSol: 1.05, lpContre: 0.9, lpBrume: 1 };
    function ambiance(h) { const a = tableAmb(h); a.soleilDir = dirJour.clone().lerp(dirLune, a.nuit).normalize(); for (const k in GAIN) if (a[k]) a[k].multiplyScalar(GAIN[k]); return a; }
    const LANTERNE = { x: 3.1, y: 3.4, z: 1.1 };
    function eclairer(h) {
      const a = ambiance(h); KIT.reglerLumiere(a); const u = KIT.u, n = a.nuit;
      u.lueurs.value[0].set(LANTERNE.x, LANTERNE.y, LANTERNE.z, 4.2); u.lueursC.value[0].setRGB(1.05 * n, 0.66 * n, 0.3 * n);
      u.lueurs.value[1].set(BAUGE.x, 0.4, BAUGE.z, 3.2); u.lueursC.value[1].setRGB(0.35 * n, 0.22 * n, 0.1 * n);
      for (let k = 2; k < 4; k++) u.lueursC.value[k].setRGB(0, 0, 0);
      u.flaque.value.set(0, 0, 3, 0);
      u.brume.value.copy(a.lpBrume); u.brumeZ.value.set(-7, -20, 0.72);
      return a;
    }
    eclairer(0.4);

    // ================================================================ GRAPHE DE DÉPLACEMENT (mise en page de la v1)
    const nav = KIT.creerGraphe();
    const P3 = (x, y, z) => ({ x, y, z });
    const pt = (x, y, z, genre, extra) => { const id = nav.point({ x, y, z }, genre); if (extra) Object.assign(nav.points[id], extra); return id; };
    const ptSol = (x, z, genre = 'sol', extra) => pt(x, hauteurSol(x, z), z, genre, extra);
    const echant = (fn, n = 18, f0 = 0, f1 = 1) => { const l = []; for (let k = 0; k <= n; k++) { const p = fn(mix(f0, f1, k / n)); l.push({ x: p.x, y: p.y, z: p.z }); } return l; };
    const lier = (a, b, style = 'walk', o) => nav.relier(a, b, style, o);
    const marcheSol = (a, b) => {
      const A = nav.points[a], B = nav.points[b], L = Math.hypot(B.x - A.x, B.z - A.z), n = Math.max(2, Math.ceil(L / 0.5)), ch = [];
      for (let i = 0; i <= n; i++) { const t = i / n, x = mix(A.x, B.x, t), z = mix(A.z, B.z, t); ch.push({ x, y: i === 0 ? A.y : i === n ? B.y : hautMarche(x, z), z }); }
      return lier(a, b, 'walk', { chemin: ch });
    };
    const cellulesPub = [], pied = [], sortiesHautes = [];
    cellules.forEach((c, ci) => {
      const yF = c.yF;
      const cel = (x, y) => pt(x, y, ZN, 'cellule', { cellule: c.id });
      const ic = cel(c.x0, yF + 0.02), ip = cel(c.x0 + c.s * 2.15, yF + 0.02), ir = cel(c.reserve.x, c.reserve.y);
      lier(ic, ip, 'tube');
      let porte;
      if (c.rangee === 0) {
        const g1 = cel(c.x0 - c.s * 1.0, yF + 0.0);
        porte = pt(c.xe, 0.02, ZC + 0.25, 'porte', { cellule: c.id });
        const devant = ptSol(c.xe, ZC + PEAU + 0.45, 'sol');
        lier(ic, ir, 'tube', { chemin: [nav.points[ic], P3(c.x0 - c.s * 1.05, yF + 0.02, ZN), nav.points[ir]] });
        lier(ic, g1, 'tube'); lier(g1, porte, 'tube', { chemin: [nav.points[g1], P3(c.xe, 0.02, ZN), nav.points[porte]] });
        lier(porte, devant, 'tube');
        pied.push(devant);
      } else {
        const g1 = cel(c.x0 + c.s * 0.1, yF + 0.02);            // (D) pied de la racine-rampe, sur le sol de la chambre
        lier(ic, ir, 'tube');
        lier(ic, g1, 'tube');
        porte = pt(c.xt, c.yPorte + 0.02, ZN, 'porte', { cellule: c.id });
        const dehors = pt(c.xt, hautPlateau(c.xt, ZC - 1.9), ZC - 1.9, 'sol');
        lier(g1, porte, 'tube', { chemin: [nav.points[g1], P3(c.x0 + c.s * 0.6, yF + 1.2, ZN), P3(c.fGal.ax, c.fGal.ay - 0.32, ZN), nav.points[porte]] });
        { const A = nav.points[porte], B = nav.points[dehors]; const ch = []; for (let i = 0; i <= 6; i++) { const t = i / 6, z = mix(A.z, B.z, t); ch.push(P3(c.xt, i === 0 ? A.y : i === 6 ? B.y : hautPlateau(c.xt, z), z)); } lier(porte, dehors, 'walk', { chemin: ch }); }
        sortiesHautes.push(dehors);
      }
      const places = [];
      if (c.rangee === 0) for (let k = 0; k < 7; k++) places.push({ x: c.x0 + c.s * (-0.35 + k * 0.23), y: yF + 0.02, z: ZN + (k % 2 ? 0.26 : -0.22) });
      else for (let k = 0; k < 7; k++) { const f = k / 6; places.push({ x: c.x0 + (f - 0.5) * 2 * (c.hw - 0.38), y: yF + 0.02, z: ZN + (k % 2 ? 0.26 : -0.22) }); }
      const petits = [];
      for (let k = 0; k < 3; k++) petits.push({ x: c.x0 + c.s * 2.15 + (k - 1) * 0.32, y: yF + 0.02, z: ZN + (k % 2 ? 0.2 : -0.15) });
      const xa = Math.min(c.x0 - c.hw, c.x0 + c.s * 2.15 - 0.6), xb = Math.max(c.x0 + c.hw, c.x0 + c.s * 2.15 + 0.6);
      c.pub = {
        id: c.id, nom: 'Terrier ' + (ci + 1), famille: null, etage: c.rangee, entree: porte, point: ic,
        centre: { x: c.x0, y: yF + c.hh, z: ZN }, rayon: c.hw + 0.9, sol: yF, places, petits, reserve: c.reserve,
        capacite: places.length + petits.length, cote: c.s,
        bornes: { x0: xa + 0.2, x1: xb - 0.2, y0: yF, y1: yF + 2 * c.hh, z0: ZC - PROF + 0.15, z1: ZC - 0.05 },
      };
      cellulesPub.push(c.pub);
    });
    // sentier de la lisière, racine creuse (gauche) et marches (droite)
    const l0 = pt(XTUN + 0.3, hautPlateau(XTUN + 0.3, ZC - 1.9), ZC - 1.9, 'sol'), l1 = pt(XMAR - 2.0, hautPlateau(XMAR - 2.0, ZC - 1.9), ZC - 1.9, 'sol');
    const seqL = [l0, ...sortiesHautes, l1].sort((a, b) => nav.points[a].x - nav.points[b].x);
    for (let i = 0; i < seqL.length - 1; i++) { yield; marcheSol(seqL[i], seqL[i + 1]); }
    const tunHaut = pt(tunnelCourbe(0).x, tunnelCourbe(0).y, tunnelCourbe(0).z, 'agres', { agres: 'racine-creuse' });
    const tunBas = ptSol(tunnelCourbe(1).x, tunnelCourbe(1).z, 'agres', { agres: 'racine-creuse' });
    yield; { const B = nav.points[tunHaut]; const bord = pt(B.x, hautPlateau(B.x, ZC - 0.3), ZC - 0.3, 'sol'); marcheSol(l0, bord); lier(bord, tunHaut, 'steps'); }
    lier(tunHaut, tunBas, 'tube', { chemin: echant(tunnelCourbe, 20) });
    const marHaut = pt(marchesCourbe(0).x, marchesCourbe(0).y, marchesCourbe(0).z, 'agres', { agres: 'marches' });
    const marBas = ptSol(marchesCourbe(1).x, marchesCourbe(1).z, 'agres', { agres: 'marches' });
    yield; { const B = nav.points[marHaut]; const bord = pt(B.x, hautPlateau(B.x, ZC - 0.3), ZC - 0.3, 'sol'); marcheSol(l1, bord); lier(bord, marHaut, 'steps'); }
    lier(marHaut, marBas, 'steps', { chemin: echant(marchesCourbe, 18) });
    ajouterAgres('racine-creuse', 'tunnel', 'La racine creuse', [R_(tunnelCourbe(0), 'entree'), R_(tunnelCourbe(1), 'sortie')], null, null, 'tunnel').ancres.forEach((an, k) => (an.nav = k ? tunBas : tunHaut));
    ajouterAgres('marches', 'marches', 'Les marches de racines', [R_(marchesCourbe(0), 'haut'), R_(marchesCourbe(1), 'bas')], null, null, 'passage').ancres.forEach((an, k) => (an.nav = k ? marBas : marHaut));
    ajouterAgres('pont', 'pont', 'Le pont de racines', [R_(pontCourbe(0), 'entree'), R_(pontCourbe(0.5), 'sommet'), R_(pontCourbe(1), 'sortie')], null, null, 'passage');
    // pied du talus
    pied.push(tunBas, marBas, ptSol(-19, ZC + PEAU + 0.6), ptSol(19, ZC + PEAU + 0.6), ptSol(0, ZC + PEAU + 0.45));
    pied.sort((a, b) => nav.points[a].x - nav.points[b].x);
    for (let i = 0; i < pied.length - 1; i++) { yield; marcheSol(pied[i], pied[i + 1]); }
    const ptsSol = [...pied];
    // bauge : couronne de points et le fond
    const pBauge = [];
    for (let q = 0; q < 8; q++) { yield;
      const a = q / 8 * TAU + 0.2, x = BAUGE.x + Math.cos(a) * (BAUGE.r + 0.6), z = BAUGE.z + Math.sin(a) * (BAUGE.r + 0.6);
      if (Math.hypot(x - CHENE.x, z - CHENE.z) < 1.1) continue;
      const id = ptSol(x, z, 'bauge'); pBauge.push(id); ptsSol.push(id);
    }
    const pCentre = pt(BAUGE.x, hauteurSol(BAUGE.x, BAUGE.z) + 0.05, BAUGE.z, 'bauge', { dansBauge: true });
    pBauge.forEach((id, q) => { if (q % 2 === 0) lier(id, pCentre, 'walk'); });
    for (const [x, z] of [[-7, 4.0], [7.5, 3.6], [-13, 3.4], [13, 3.5], [-17, 4.6], [17, 4.8], [-3.5, 1.9], [3.5, 1.8], [-1.5, 5.6], [2, 5.8], [-8, 5.6], [8.5, 5.7], [-15.5, 6.5], [15.5, 6.8], [-11, 1.4], [11, 1.4]]) { yield; if (Math.abs(z - lit(x)) < largeur(x) + 0.6 || obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 0.2)) continue; ptsSol.push(ptSol(x, z)); }
    for (const [x, z] of [[-18, 11.5], [-12, 11.4], [-5, 11.8], [0, 11.6], [5.5, 12], [12, 11.4], [17.5, 13], [21, 11.8], [-3, 15], [9, 15.8], [-12, 15], [16, 15.6], [24, 14]]) { yield; if (Math.abs(z - lit(x)) < largeur(x) + 0.6) continue; ptsSol.push(ptSol(x, z)); }
    const voyage = ptSol(29, 14.5, 'voyage'); ptsSol.push(voyage);
    // gué et pont
    const gueA = ptSol(XGUE, lit(XGUE) - largeur(XGUE) - 0.75), gueB = ptSol(XGUE, lit(XGUE) + largeur(XGUE) + 0.75);
    yield; { let prec = gueA; const ag = agres.find((a) => a.id === 'gue');
      gue.forEach((p, k) => { const i = pt(p.x, p.y, p.z, 'agres', { agres: 'gue', role: 'pierre' }); ag.ancres[k].nav = i; lier(prec, i, 'saut'); prec = i; });
      lier(prec, gueB, 'saut'); }
    ptsSol.push(gueA, gueB);
    const pontA = ptSol(XPONT, zP0 - 0.35, 'agres', { agres: 'pont' }), pontB = ptSol(XPONT, zP1 + 0.35, 'agres', { agres: 'pont' });
    lier(pontA, pontB, 'pont', { chemin: [nav.points[pontA], ...echant(pontCourbe, 20, 0.02, 0.98), nav.points[pontB]] });
    yield; { const ag = agres.find((a) => a.id === 'pont'); ag.ancres[0].nav = pontA; ag.ancres[2].nav = pontB; }
    ptsSol.push(pontA, pontB);
    // sources et agrès au sol
    for (const s of sources) { yield; const c = s.cueillette[0]; const id = pt(c.x, c.y, c.z, 'source', { source: s.id }); s.point = id; s.nav = id; ptsSol.push(id); }
    const sansPoint = new Set(['gue', 'pont', 'racine-creuse', 'marches']);
    for (const a of agres) { yield;
      if (sansPoint.has(a.id)) { a.point = a.ancres[0].nav ?? null; continue; }
      for (const an of a.ancres) { yield;
        if (Math.abs(an.y - hauteurSol(an.x, an.z)) > 0.3 || ['pivot', 'accroche', 'sommet', 'chapeau', 'centre', 'siege', 'bout', 'position', 'boutA', 'boutB'].includes(an.role)) continue;
        if (a.id === 'glissiere' && an.role === 'bas') continue;
        const id = pt(an.x, an.y, an.z, 'agres', { agres: a.id, role: an.role }); an.nav = id; ptsSol.push(id);
        if (a.point === undefined) a.point = id;
      }
      if (a.point === undefined) { const an = a.ancres[0]; const id = ptSol(an.x + 0.9, an.z + 0.9, 'agres', { agres: a.id }); a.point = id; ptsSol.push(id); }
    }
    yield; { const gl = agres.find((a) => a.id === 'glissiere'), h = gl.ancres[0], b = gl.ancres[1];
      const bas = ptSol(b.x + 0.5, b.z - 0.55, 'agres', { agres: 'glissiere', role: 'bas' }); b.nav = bas;
      lier(h.nav, bas, 'chute', { sens: 1, chemin: echant((f) => { const x = mix(h.x, b.x, f), z = mix(h.z, b.z, f); return { x, y: hauteurSol(x, z) + 0.02, z }; }, 10) });
      ptsSol.push(bas); }
    // obstacles du ruisseau (sauf au gué et au pont)
    for (let x = -XC - 4; x <= XC + 4; x += 0.9) { yield; if (Math.abs(x - XGUE) < 0.9 || Math.abs(x - XPONT) < 0.9) continue; obstacles.push({ x, z: lit(x), r: largeur(x) * 0.85 }); }
    // liaisons au sol : voisins proches sans traverser l'eau, la bauge ni les obstacles ; puis connexité
    const traverseEau = (A, B) => { for (let k = 0; k <= 14; k++) { const x = mix(A.x, B.x, k / 14), z = mix(A.z, B.z, k / 14); if (Math.abs(z - lit(x)) < largeur(x) + 0.2) return true; } return false; };
    const coupeObstacle = (A, B) => {
      for (const o of obstacles) { const vx = B.x - A.x, vz = B.z - A.z, L2 = vx * vx + vz * vz || 1, t = clamp(((o.x - A.x) * vx + (o.z - A.z) * vz) / L2); if (Math.hypot(A.x + vx * t - o.x, A.z + vz * t - o.z) < o.r * 0.9 && t > 0.05 && t < 0.95) return true; }
      for (let k = 1; k < 10; k++) { const x = mix(A.x, B.x, k / 10), z = mix(A.z, B.z, k / 10); if (Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r * 0.85) return true; }
      return false;
    };
    const deja = new Set(nav.aretes.map((e) => Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b)));
    const lierSol = (a, b) => { const k = Math.min(a, b) + ':' + Math.max(a, b); if (deja.has(k) || a === b) return false; deja.add(k); marcheSol(a, b); return true; };
    const uniq = [...new Set(ptsSol)];
    for (const a of uniq) { yield;
      const A = nav.points[a];
      const proches = uniq.filter((b) => b !== a).map((b) => [b, Math.hypot(nav.points[b].x - A.x, nav.points[b].z - A.z)]).sort((p, q) => p[1] - q[1]);
      let n = 0;
      for (const [b, d] of proches) { yield; if (d > 6.5 || n >= 4) break; const B = nav.points[b]; if (traverseEau(A, B) || coupeObstacle(A, B)) continue; lierSol(a, b); n++; }
    }
    yield; {
      const comp = () => { const c = new Int32Array(nav.points.length).fill(-1); let k = 0; for (let s0 = 0; s0 < nav.points.length; s0++) { if (c[s0] >= 0) continue; const pile = [s0]; c[s0] = k; while (pile.length) { const u = pile.pop(); for (const v of nav.voisins(u)) if (c[v] < 0) { c[v] = k; pile.push(v); } for (const e of nav.aretes) if (e.b === u && c[e.a] < 0) { c[e.a] = k; pile.push(e.a); } } k++; } return c; };
      for (let it = 0; it < 16; it++) { yield;
        const c = comp(), ref = c[pCentre]; const autres = uniq.filter((p) => c[p] !== ref); if (!autres.length) break;
        let best = null; for (const a of autres) for (const b of uniq) if (c[b] === ref) { const A = nav.points[a], B = nav.points[b]; if (traverseEau(A, B)) continue; const d = Math.hypot(A.x - B.x, A.z - B.z); if (!best || d < best[2]) best = [a, b, d]; }
        if (best) lierSol(best[0], best[1]); else break;
      }
    }

    // ================================================================ CREUSER : la famille agrandit son terrier (niveau 0..4)
    function creuser(id, niveau) {
      const c = cellules.find((q) => q.id === id); if (!c) return;
      const k = clamp(Math.floor(niveau || 0), 0, 4); if (k <= (c.creuse || 0)) return; c.creuse = k;
      c.forme.hw = c.hwBase + 0.12 * k; c.forme.H = c.HBase + 0.05 * k; c.forme.xa = c.forme.x - c.forme.hw; c.forme.xb = c.forme.x + c.forme.hw; c.forme.yb = c.forme.y0 + c.forme.H;
      if (k >= 3 && !c.alcove) { c.alcove = { t: 'v', x: c.x0 - c.s * 0.25, y0: c.yF + c.HBase - 0.05, hw: 0.5, H: 0.5 }; c.alcove.xa = c.alcove.x - 0.5; c.alcove.xb = c.alcove.x + 0.5; c.alcove.ya = c.alcove.y0; c.alcove.yb = c.alcove.y0 + 0.5; formes.push(c.alcove); c.formes.push(c.alcove); }
      peindreEtMailler();
      const pub = c.pub; if (pub) {
        while (pub.places.length < 7 + k) { const n = pub.places.length; pub.places.push({ x: c.x0 + ((n % 2 ? 1 : -1) * (c.forme.hw - 0.3)), y: c.yF + 0.02, z: ZN + (n % 2 ? -0.1 : 0.12) }); }
        pub.capacite = pub.places.length + pub.petits.length; pub.rayon = c.forme.hw + 0.9;
      }
    }

    // ================================================================ API
    let temps = 0;
    const mm = new THREE.Matrix4();
    function animer(dt, t, h) {
      dt = Math.min(dt || 0, 0.1); temps = t ?? temps + dt; KIT.u.temps.value = temps;
      const raf = 0.45 + 0.35 * Math.sin(temps * 0.23) + 0.2 * Math.sin(temps * 0.71); KIT.u.vent.value.set(0.09 * raf, 0.03 * raf);
      let heure = typeof h === 'number' ? h : h && typeof h.heure === 'number' ? h.heure : (RF.monde && RF.monde.temps && typeof RF.monde.temps.heure === 'number' ? RF.monde.temps.heure : null);
      if (heure !== null) eclairer(heure);
      if (h && typeof h === 'object' && Number.isFinite(h.nuit)) KIT.u.nuit.value = h.nuit;
      const n = KIT.u.nuit.value;
      bauge.animer(dt);
      for (const ag of agres) ag.animer(temps, ag.etat);
      for (const s of sources) { if (!s._tomber) continue; s._t += dt; if (s._t > s._repousse) { s._t = 0; s._tomber(); } }
      papillons.im.visible = n < 0.5;
      if (papillons.im.visible) papillons.L.forEach((p, i) => {
        const a = temps * 0.35 + p.ph, x = p.cx + Math.cos(a) * p.r, z = p.cz + Math.sin(a * 1.3) * p.r, y = hauteurSol(x, z) + 0.6 + 0.3 * Math.sin(temps * 1.7 + p.ph);
        const fl = 0.25 + 0.75 * Math.abs(Math.sin(temps * 14 + p.ph)); mm.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(1, 1, fl)); papillons.im.setMatrixAt(i, mm);
        papillons.im.instanceMatrix.needsUpdate = true;
      });
      lucioles.pts.visible = n > 0.01;
      if (n > 0.01) {
        lucioles.base.forEach((b, i) => { lucioles.pos[i * 3] = b[0] + Math.sin(temps * 0.3 + b[3]) * 0.8; lucioles.pos[i * 3 + 1] = b[1] + Math.sin(temps * 0.7 + b[3] * 2) * 0.3; lucioles.pos[i * 3 + 2] = b[2] + Math.cos(temps * 0.25 + b[3]) * 0.8; });
        lucioles.pts.geometry.attributes.position.needsUpdate = true;
      }
      for (const id in arbresMaillages) {
        const A = arbresMaillages[id]; if (A.secousse <= 0) continue; A.secousse = Math.max(0, A.secousse - dt);
        const m = A.base.clone(); m.multiply(new THREE.Matrix4().makeRotationZ(Math.sin(temps * 30) * 0.03 * A.secousse)); A.mesh.setMatrixAt(A.k, m); A.mesh.instanceMatrix.needsUpdate = true;
      }
    }
    const decor = {
      version: 2, style: 'lowpoly',
      racine, village: 'foret', nom: 'Le village des terriers',
      hauteur, bornes: { x0: -20, x1: 20, z0: ZC + PEAU + 0.5, z1: 13.5, y1: 6 }, obstacles,
      nav, cellules: cellulesPub, bauge, agres, sources, fruits,
      coupe() {}, plan: { z: ZC, x0: -XC, x1: XC, y0: 0, y1: 4.9 },
      cameras: {
        // (D) vue par défaut : le chêne cadre à droite, deux rangées de terriers, la lisière au-dessus, le parvis en bas
        village: { cible: { x: -4.5, y: 3.7, z: 0 }, hauteur: 10.4, hauteurPaysage: 6.4, angle: EL, elevation: EL, position: { x: 0, y: 12, z: 30 }, fov: 34, panorama: { x0: -20, x1: 20, v0: 4.5, v1: 13 } },
        gros: { cible: { x: 0, y: 1.6, z: ZN }, hauteur: 4.6, hauteurPaysage: 3.6, angle: EL, elevation: EL },
        coupe: { cible: { x: 0, y: 2.0, z: ZC }, hauteur: 6, angle: EL, elevation: EL, position: { x: 0, y: 2.6, z: 12 }, fov: 30 },
        bauge: { cible: { x: BAUGE.x, y: 0.0, z: BAUGE.z }, hauteur: 3.4, hauteurPaysage: 2.8, angle: EL, elevation: EL, position: { x: 0.5, y: 3.6, z: 10 }, fov: 36 },
      },
      heureDoree: 0.4, heureNuit: 0.95,
      ambiance, toile, accent: '#6f8f4a',
      lumiere: { fond: '#cfe0c4', lueurs: [{ x: LANTERNE.x, y: LANTERNE.y, z: LANTERNE.z, portee: 4, couleur: [1, 0.66, 0.3] }, ...cellulesPub.map((c) => ({ x: c.centre.x, y: c.centre.y + 0.2, z: ZC - 0.35, portee: 3, couleur: [1, 0.69, 0.44] }))] },
      ciel: { mesh: toile.mesh, regler() {} },
      eau(x, z) { return Math.abs(z - lit(x)) < largeur(x) * 0.9 ? NIVEAU_EAU : null; },
      secouer(id) { const s = sources.find((q) => q.id === id); if (s && s.secouer) return s.secouer(); const A = arbresMaillages[id]; if (A) A.secousse = 1.2; return 0; },
      creuser, animer,
      qualite(niveau) { const bas = niveau === 'reduite' || niveau === 'legere'; if (racine.userData.herbes) racine.userData.herbes.visible = !bas; },
      constantes: { ZC, ZN, PROF, PEAU, XC, NIVEAU_EAU },
      sol: '#7d9a52', paroi: '#6a4a32',
      mesures: { ms: 0 },
      _diag: { champ, hauteurSol, hautPlateau },
      detruire() { racine.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.lowpoly && o.material.dispose) o.material.dispose(); }); if (surf.tex) surf.tex.dispose(); toile.detruire(); racine.removeFromParent(); },
    };
    decor.coupe(0);
    for (const ag of agres) { yield; ag.animer(0, ag.etat); }
    animer(0, 0, 0.4);
    decor.mesures = { ms: Math.round(performance.now() - t0) };
    Object.assign(decor.mesures, KIT.mesurer(racine));
    return decor;
  }

  const creer = (...a) => RF.kit.derouler(creerG(...a));   // d'un coup ; l'interface avance creerG par tranches
  RF.decors.foret = { creer, creerG, nom: 'Le village des terriers' };
})();

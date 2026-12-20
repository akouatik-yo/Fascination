/* Le refuge vivant — rf-decor-foret.js : le village des terriers (champs et forêts).
   Talus au bord d'une lisière, terriers familiaux construits dans une tranche verticale (« dalle de coupe ») :
   la peau avant du talus (herbe et terre) se dissout avec coupe(k) et découvre la face coupée (strates,
   racines, cailloux) et les chambres des familles. Au milieu de la clairière : la bauge au pied du vieux chêne.
   Devant : le ruisseau (gué, pont de racines, mare au nénuphar), les arbres fruitiers de l'ancien verger,
   la prairie fleurie. Agrès d'aspect naturel uniquement.

   Contrat : RF.decors.foret.creer(THREE, KIT, graine) → decor
     racine (THREE.Group), village 'foret', bornes { x0, x1, z0, z1 }
     nav { points: [{ x, y, z, zone, cellule? }], aretes: [[a, b, style, longueur]], courbe(i, f) → {x,y,z} }
         styles : walk (sol), tube (galerie, racine creuse), steps (marches de racines), chute (glissière),
                  pont (pont de racines), gue (pierres de gué : petits sauts)
     cellules [{ id, rangee, entree {x,y,z,point}, centre {x,y,z}, rayon, places [{x,y,z}], petits [{x,y,z}], reserve {x,y,z}, point }]
     bauge { centre, rayon, remplir(k), ecraser(k) }   remplir : tas de fruits 0..1 ; ecraser : purée 0..1 (festin)
     agres [{ id, type, nom, ancres [{x,y,z}], point, animer(t, etat) }]
     sources [{ id, type, pos, point, fruits }]  + secouer(id) fait trembler l'arbre
     coupe(k)  k ∈ [0,1] : dissolution de la peau avant (0 = talus fermé, 1 = coupe ouverte)
     hauteur(x, z) : altitude du sol où l'on marche ; eau(x, z) : niveau de l'eau ou null
     animer(t, dt) : vent, eau, papillons, lucioles ; ambiance({ nuit }) : lueurs des terriers la nuit
     ciel : ['#haut', '#horizon'] (+ .haut .horizon .dome) ; lumiere { soleil, ciel, brume } ; sol, paroi (couleurs de repli)
   Les maillages cliquables portent userData.agres / userData.source (ou userData.sources[instanceId]).
   Textures : procédurales (provisoires) ; RF.images.<nom> (si présent) les remplace. */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  RF.decors = RF.decors || {};

  // ------------------------------------------------------------------ géométrie du village
  const ZC = -3;        // plan de la coupe (face avant de la tranche)
  const PROF = 1.3;     // profondeur des terriers derrière la coupe
  const ZN = ZC - 0.62; // plan où l'on marche dans les galeries
  const PEAU = 2.6;     // emprise au sol de la peau avant (talus)
  const XC = 21;        // demi-largeur de la partie coupée
  const XM = 36;        // demi-largeur du monde construit
  const ZF = 30;        // limite avant
  const NIVEAU_EAU = -0.2;
  const YB = -4.5;      // bas de la face coupée (sous-sol)
  const BAUGE = { x: 0, z: 3.85, r: 1.55 };
  const CHENE = { x: 0, z: 0.85 };
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // ------------------------------------------------------------------ bruit (JS)
  function hache(i, j, s) {
    let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function bruit(x, y, s = 0, per = 0) {
    let xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    let x1 = xi + 1, y1 = yi + 1;
    if (per) { xi = ((xi % per) + per) % per; yi = ((yi % per) + per) % per; x1 = (xi + 1) % per; y1 = (yi + 1) % per; }
    const a = hache(xi, yi, s), b = hache(x1, yi, s), c = hache(xi, y1, s), d = hache(x1, y1, s);
    return mix(mix(a, b, ux), mix(c, d, ux), uy);
  }
  function fbm(x, y, s = 0, oct = 4, per = 0) {
    let v = 0, a = 0.5, f = 1, n = 0;
    for (let o = 0; o < oct; o++) { v += a * bruit(x * f, y * f, s + o * 17, per ? per * f : 0); n += a; a *= 0.5; f *= 2; }
    return v / n;
  }
  function voronoi(x, y, s, per) { // distance au germe le plus proche et second (cellules raccordables)
    const xi = Math.floor(x), yi = Math.floor(y);
    let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j, wx = ((cx % per) + per) % per, wy = ((cy % per) + per) % per;
      const px = cx + hache(wx, wy, s), py = cy + hache(wx, wy, s + 5);
      const d = Math.hypot(px - x, py - y);
      if (d < d1) { d2 = d1; d1 = d; id = hache(wx, wy, s + 9); } else if (d < d2) d2 = d;
    }
    return [d1, d2, id];
  }

  // ------------------------------------------------------------------ formes du terrain
  const lit = (x) => 7.2 + 1.5 * Math.sin(0.15 * x + 0.6) + 0.55 * Math.sin(0.41 * x + 1.7); // axe du ruisseau
  const largeur = (x) => 0.95 + 0.2 * Math.sin(0.53 * x + 0.4) + 1.15 * Math.exp(-((x + 9.5) * (x + 9.5)) / 7); // mare vers x = -9.5
  const hautTalus = (x) => 5.3 + 0.32 * Math.sin(0.21 * x + 0.8) + 0.18 * Math.sin(0.57 * x + 2.1);

  // ------------------------------------------------------------------ textures procédurales (provisoires)
  const cacheTex = new Map();
  let KITm = null; // kit de décor (RF.kit) quand il est là : textures partagées, images générées (RF_IMAGES)
  function texData(THREE, nom, taille, couleur, opts = {}) {
    if (KITm && KITm.texture && KITm.enregistrerGenerateur) {
      // générateur inscrit sous le nom de l'image : le kit pose l'image générée dès qu'elle existe
      if (!KITm.generateurs || !KITm.generateurs[nom]) {
        KITm.enregistrerGenerateur(nom, (N, A) => {
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = couleur(i / N, j / N); A.mettre(j * N + i, clamp(r[0]), clamp(r[1]), clamp(r[2]), r[3]); }
        }, { relief: (opts.relief || 2.5) * 0.35, taille: Math.min(taille, 512) });
      }
      const t = KITm.texture(nom, opts.kit);
      return { carte: t.couleur, normale: t.normale, kit: t };
    }
    const cle = nom + taille;
    if (cacheTex.has(cle)) return cacheTex.get(cle);
    const img = RF.images && RF.images[nom];
    const n = taille, h = new Float32Array(n * n);
    const col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const r = couleur(x / n, y / n);
      const k = y * n + x;
      h[k] = r[3];
      col[k * 4] = clamp(r[0]) * 255; col[k * 4 + 1] = clamp(r[1]) * 255; col[k * 4 + 2] = clamp(r[2]) * 255;
      col[k * 4 + 3] = r.length > 4 ? clamp(r[4]) * 255 : 255;
    }
    const force = opts.relief || 2.5;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const g = h[y * n + ((x + 1) % n)] - h[y * n + ((x - 1 + n) % n)];
      const d = h[((y + 1) % n) * n + x] - h[((y - 1 + n) % n) * n + x];
      let nx = -g * force, ny = d * force, nz = 1; const l = Math.hypot(nx, ny, nz);
      const k = (y * n + x) * 4;
      nor[k] = (nx / l * 0.5 + 0.5) * 255; nor[k + 1] = (ny / l * 0.5 + 0.5) * 255; nor[k + 2] = (nz / l * 0.5 + 0.5) * 255; nor[k + 3] = 255;
    }
    const fab = (data, srgb) => {
      const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true; return t;
    };
    let carte = fab(col, true);
    if (img && img.isTexture) carte = img; // image générée prête (rf-images.js)
    const res = { carte, normale: fab(nor, false) };
    cacheTex.set(cle, res);
    return res;
  }
  function texCanvas(THREE, nom, taille, dessiner, hauteur) {
    const cle = 'c' + nom;
    if (cacheTex.has(cle)) return cacheTex.get(cle);
    const cv = document.createElement('canvas'); cv.width = taille; cv.height = hauteur || taille;
    dessiner(cv.getContext('2d'), cv.width, cv.height);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    cacheTex.set(cle, t);
    return t;
  }

  // Retire le liseré blanc du détourage : couleur ramenée vers celle du sujet là où l'alpha est partiel.
  function decontaminer(c, W, H) {
    const im = c.getImageData(0, 0, W, H), d = im.data;
    for (let k = 0; k < W * H; k++) {
      const a = d[k * 4 + 3] / 255; if (a <= 0 || a >= 0.98) continue;
      for (let q = 0; q < 3; q++) d[k * 4 + q] = clamp((d[k * 4 + q] / 255 - (1 - a)) / Math.max(a, 0.2)) * 255 * 0.85;
      d[k * 4 + 3] = Math.min(255, d[k * 4 + 3] * 1.15);
    }
    c.putImageData(im, 0, 0);
  }
  function textures(THREE) {
    const T = {};
    // Herbe vue de dessus : brins sombres et clairs, trèfles, terre entre les touffes.
    T.herbe = texData(THREE, 'rf-herbe-sol', 512, (u, v) => {
      const b = fbm(u * 8, v * 8, 1, 4, 8), fin = fbm(u * 64, v * 64, 2, 2, 64), brin = bruit(u * 180, v * 40, 3, 180) * bruit(u * 40, v * 190, 4, 40);
      const terre = lisse(0.62, 0.72, fbm(u * 5, v * 5, 5, 3, 5));
      const tr = voronoi(u * 26, v * 26, 6, 26), trefle = tr[2] > 0.82 ? lisse(0.32, 0.18, tr[0]) : 0;
      const g = 0.55 + 0.45 * fin + 0.3 * brin;
      let r = (0.22 + 0.1 * b) * g, gg = (0.36 + 0.14 * b) * g, bb = 0.12 * g;
      r = mix(r, 0.36 * (0.7 + 0.3 * fin), terre * 0.7); gg = mix(gg, 0.27 * (0.7 + 0.3 * fin), terre * 0.7); bb = mix(bb, 0.17, terre * 0.7);
      r = mix(r, 0.27, trefle * 0.8); gg = mix(gg, 0.5, trefle * 0.8); bb = mix(bb, 0.17, trefle * 0.8);
      const fleur = tr[2] < 0.012 ? lisse(0.08, 0.03, tr[0]) * 0.8 : 0;
      r = mix(r, 0.95, fleur); gg = mix(gg, 0.94, fleur); bb = mix(bb, 0.88, fleur);
      return [r, gg, bb, 0.4 * g + 0.3 * brin - terre * 0.3];
    }, { relief: 1.6 });
    // Terre battue des sentiers.
    // Terre de forêt des sentiers : humus brun, feuilles tombées, brindilles, petits cailloux.
    T.terre = texData(THREE, 'rf-terre-foret', 512, (u, v) => {
      const b = fbm(u * 6, v * 6, 11, 5, 6), g = fbm(u * 48, v * 48, 12, 2, 48), hum = lisse(0.4, 0.62, fbm(u * 3, v * 3, 16, 3, 3));
      const vo = voronoi(u * 12 + fbm(u * 5, v * 5, 14, 2, 5) * 0.9, v * 12, 13, 12), cail = vo[2] > 0.9 ? lisse(0.3, 0.15, vo[0] + (bruit(u * 50, v * 50, 15, 50) - 0.5) * 0.15) : 0;
      // feuilles : cellules allongées dans des directions variées
      const fv = voronoi(u * 20, v * 20, 17, 20), ang = fv[2] * 6.283, fx = Math.cos(ang), fy = Math.sin(ang);
      const qx = u * 20 - Math.floor(u * 20), qy = v * 20 - Math.floor(v * 20);
      const feuille = fv[2] > 0.35 ? lisse(0.16, 0.08, fv[0] * (1 + 0.8 * Math.abs(fx * (qy - 0.5) - fy * (qx - 0.5)))) : 0;
      const brind = Math.pow(Math.abs(Math.sin((u * 7 + v * 3 + fbm(u * 4, v * 4, 18, 2, 4)) * TAU * 2)), 60) * lisse(0.6, 0.7, bruit(u * 6, v * 6, 19, 6));
      const l = 0.7 + 0.3 * b + 0.14 * (g - 0.5);
      let r = mix(0.36, 0.24, hum) * l, gg = mix(0.26, 0.17, hum) * l, bb = mix(0.17, 0.11, hum) * l;
      const ft = fv[2] * 3 % 1, fc = [mix(0.58, 0.42, ft), mix(0.36, 0.28, ft), mix(0.16, 0.12, ft)];
      r = mix(r, fc[0] * l, feuille * 0.85); gg = mix(gg, fc[1] * l, feuille * 0.85); bb = mix(bb, fc[2] * l, feuille * 0.85);
      r = mix(r, 0.3, brind); gg = mix(gg, 0.22, brind); bb = mix(bb, 0.14, brind);
      const om = 0.7 + 0.5 * clamp(0.5 - (vo[0] - 0.2) * 2); r = mix(r, (0.5 + vo[2] * 0.15) * om, cail); gg = mix(gg, (0.46 + vo[2] * 0.1) * om, cail); bb = mix(bb, 0.4 * om, cail);
      return [r, gg, bb, b * 0.5 + g * 0.2 + cail * 0.5 + feuille * 0.25 + brind * 0.3];
    }, { relief: 2.2 });
    // Galets de rivière.
    T.galets = texData(THREE, 'rf-galets', 512, (u, v) => {
      const vo = voronoi(u * 10, v * 10, 21, 10), bord = lisse(0.0, 0.16, vo[1] - vo[0]);
      const teinte = vo[2], g = fbm(u * 60, v * 60, 22, 2, 60);
      const base = [mix(0.5, 0.66, teinte), mix(0.48, 0.58, teinte), mix(0.45, 0.5, teinte)];
      if (teinte > 0.8) { base[0] = 0.62; base[1] = 0.46; base[2] = 0.34; }
      const l = (0.55 + 0.45 * bord) * (0.85 + 0.25 * g);
      const sable = 1 - bord;
      return [mix(base[0] * l, 0.4, sable * 0.6), mix(base[1] * l, 0.34, sable * 0.6), mix(base[2] * l, 0.26, sable * 0.6), Math.sqrt(bord) * 0.9 + g * 0.1];
    }, { relief: 3 });
    // Boue et mousse (bauge, berges).
    T.boue = texData(THREE, 'rf-boue-mousse', 512, (u, v) => {
      const b = fbm(u * 7, v * 7, 31, 5, 7), m = 0, g = fbm(u * 70, v * 70, 33, 2, 70); // boue nue (plus de mousse : elle faisait des taches vertes floues dans la bauge)
      let r = mix(0.27, 0.2, b), gg = mix(0.2, 0.15, b), bb = mix(0.13, 0.1, b);
      r = mix(r, 0.2 + 0.08 * g, m); gg = mix(gg, 0.34 + 0.12 * g, m); bb = mix(bb, 0.1, m);
      return [r, gg, bb, b * 0.5 + m * 0.3 * g];
    }, { relief: 2 });
    // Terre de la face coupée : grain, graviers, radicelles (les strates viennent des couleurs de sommets).
    T.coupe = texData(THREE, 'rf-terre-coupe-grain', 512, (u, v) => {
      const b = fbm(u * 5, v * 5, 41, 5, 5), g = fbm(u * 90, v * 90, 42, 2, 90);
      const vo = voronoi(u * 14 + fbm(u * 6, v * 6, 46, 2, 6) * 0.8, v * 14, 43, 14), grav = vo[2] > 0.93 ? lisse(0.34, 0.16, vo[0] + (bruit(u * 60, v * 60, 47, 60) - 0.5) * 0.12) : 0;
      const rad = Math.pow(1 - Math.abs(Math.sin((u * 3 + fbm(u * 2, v * 9, 44, 3, 2) * 1.5) * TAU * 2)), 40) * lisse(0.5, 0.7, bruit(u * 4, v * 4, 45, 4));
      const strie = 1;
      const l = (0.78 + 0.3 * b + 0.18 * (g - 0.5)) * strie;
      let r = l, gg = l * 0.97, bb = l * 0.92;
      const om = 0.75 + 0.5 * clamp(0.5 - (vo[0] - 0.2) * 2); r = mix(r, (0.8 + 0.3 * vo[2]) * om, grav); gg = mix(gg, (0.76 + 0.2 * vo[2]) * om, grav); bb = mix(bb, 0.72 * om, grav);
      r = mix(r, 1.15, rad * 0.5); gg = mix(gg, 1.0, rad * 0.5); bb = mix(bb, 0.8, rad * 0.5);
      return [r * 0.85, gg * 0.85, bb * 0.85, b * 0.5 + g * 0.2 + grav * 0.6 - rad * 0.2];
    }, { relief: 2.6 });
    // Paroi de terrier tassée (gorges des entrées, intérieur du tronc creux).
    T.galerie = texData(THREE, 'rf-terre-galerie', 512, (u, v) => {
      const b = fbm(u * 6, v * 6, 47, 5, 6), g = fbm(u * 70, v * 70, 48, 2, 70), gr = Math.pow(Math.abs(Math.sin((u * 2 + v * 7 + b) * TAU * 3)), 30) * 0.3;
      const l = 0.75 + 0.3 * b + 0.12 * (g - 0.5) - gr * 0.3;
      return [0.55 * l, 0.36 * l, 0.22 * l, b * 0.6 + g * 0.2 - gr];
    }, { relief: 2.2 });
    // Écorce (sillons verticaux).
    T.ecorce = texData(THREE, 'rf-ecorce', 512, (u, v) => {
      // écorce de chêne : crêtes verticales ondulées, plaques coupées de fissures horizontales, mousse et lichen
      const w = fbm(u * 2, v * 0.8, 50, 3, 2) * 1.6;
      const cr = 1 - Math.abs(2 * fbm(u * 9 + w, v * 2.2, 51, 4, 9) - 1);              // crêtes
      const plaques = lisse(0.42, 0.5, Math.abs(Math.sin((v * 11 + fbm(u * 8, v * 4, 52, 3, 8) * 1.4) * Math.PI))); // ruptures
      const rid = Math.pow(cr, 1.6) * (0.55 + 0.45 * plaques);
      const g = fbm(u * 70, v * 70, 53, 2, 70), lich = lisse(0.64, 0.7, fbm(u * 6, v * 4, 54, 4, 6)) * rid, mousse = lisse(0.6, 0.72, fbm(u * 3, v * 2, 55, 3, 3)) * (1 - rid * 0.6);
      const l = (0.18 + 0.82 * rid) * (0.82 + 0.3 * g);
      let r = 0.4 * l, gg = 0.35 * l, bb = 0.29 * l;
      r = mix(r, 0.62 * l + 0.08, lich * 0.55); gg = mix(gg, 0.62 * l + 0.08, lich * 0.55); bb = mix(bb, 0.45 * l, lich * 0.55);
      r = mix(r, 0.2, mousse * 0.7); gg = mix(gg, 0.3, mousse * 0.7); bb = mix(bb, 0.1, mousse * 0.7);
      return [r, gg, bb, rid * 0.85 + g * 0.1];
    }, { relief: 5 });
    // Roche moussue.
    T.roche = texData(THREE, 'rf-roche-moussue', 512, (u, v) => {
      const b = fbm(u * 6, v * 6, 61, 5, 6), g = fbm(u * 50, v * 50, 62, 2, 50);
      const mousse = lisse(0.55, 0.66, fbm(u * 3, v * 3, 63, 4, 3) + g * 0.1), lich = lisse(0.7, 0.75, fbm(u * 9, v * 9, 64, 3, 9));
      const l = 0.6 + 0.35 * b + 0.15 * (g - 0.5);
      let r = 0.56 * l, gg = 0.54 * l, bb = 0.49 * l;
      r = mix(r, 0.24 + 0.1 * g, mousse); gg = mix(gg, 0.36 + 0.14 * g, mousse); bb = mix(bb, 0.12, mousse);
      r = mix(r, 0.75, lich * 0.7); gg = mix(gg, 0.72, lich * 0.7); bb = mix(bb, 0.45, lich * 0.7);
      return [r, gg, bb, b * 0.7 + mousse * g * 0.3];
    }, { relief: 2.4 });
    // Litière d'herbe sèche (chambres).
    T.litiere = texData(THREE, 'rf-litiere-nid', 256, (u, v) => {
      let s = 0;
      for (let k = 0; k < 3; k++) s = Math.max(s, Math.pow(Math.abs(Math.sin((u * Math.cos(k * 2.1) * 6 + v * Math.sin(k * 2.1) * 6 + fbm(u * 3, v * 3, 70 + k, 2, 3) * 1.5) * TAU * 3)), 18));
      const b = fbm(u * 8, v * 8, 75, 3, 8);
      const l = 0.55 + 0.45 * s;
      return [0.78 * l * (0.8 + 0.3 * b), 0.62 * l * (0.8 + 0.3 * b), 0.36 * l, s * 0.7 + b * 0.3];
    }, { relief: 2 });
    // Chapeau de champignon.
    T.champi = texData(THREE, 'rf-champignon-chapeau', 256, (u, v) => {
      const vo = voronoi(u * 14, v * 14, 81, 14), ec = lisse(0.25, 0.12, vo[0]) * (vo[2] > 0.5 ? 1 : 0);
      const b = fbm(u * 5, v * 5, 82, 4, 5);
      const l = 0.85 + 0.2 * b;
      return [mix(0.66 * l, 0.93, ec), mix(0.46 * l, 0.88, ec), mix(0.3 * l, 0.78, ec), b * 0.4 + ec * 0.6];
    }, { relief: 2 });

    // Grappes de feuilles (atlas 2 × 2 : chêne, pommier, merisier, noisetier), dessinées.
    T.feuilles = texCanvas(THREE, 'feuilles', 1024, (c, W) => {
      const r = RF.PCG ? RF.PCG(77).suivant : Math.random;
      const genres = [
        { fond: [44, 74, 30], clair: [118, 150, 70], forme: 'chene', n: 95, t: 30 },
        { fond: [48, 86, 34], clair: [132, 168, 84], forme: 'ovale', n: 110, t: 26 },
        { fond: [42, 80, 36], clair: [120, 160, 80], forme: 'pointe', n: 95, t: 30 },
        { fond: [56, 92, 38], clair: [140, 172, 86], forme: 'rond', n: 85, t: 32 },
      ];
      genres.forEach((g, gi) => {
        const ox = (gi % 2) * W / 2, oy = Math.floor(gi / 2) * W / 2, S = W / 2;
        // rameau
        c.strokeStyle = 'rgba(70,52,36,1)'; c.lineWidth = 4;
        c.beginPath(); c.moveTo(ox + S * 0.5, oy + S * 0.98); c.quadraticCurveTo(ox + S * 0.45, oy + S * 0.6, ox + S * 0.52, oy + S * 0.15); c.stroke();
        for (let i = 0; i < g.n; i++) {
          const a = r() * TAU, rr = Math.pow(r(), 0.6) * S * 0.4;
          const x = ox + S * 0.5 + Math.cos(a) * rr, y = oy + S * 0.47 + Math.sin(a) * rr * 0.95;
          const ang = Math.atan2(y - (oy + S * 0.9), x - (ox + S * 0.5)) + (r() - 0.5) * 1.2;
          const t = g.t * (0.7 + r() * 0.5), sombre = 0.55 + 0.45 * (1 - rr / (S * 0.4)) * r();
          const col = g.fond.map((v, k) => Math.round(mix(v, g.clair[k], sombre)));
          c.save(); c.translate(x, y); c.rotate(ang);
          c.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
          c.beginPath();
          if (g.forme === 'chene') { // lobes
            c.moveTo(0, 0);
            for (let k = 0; k <= 10; k++) { const f = k / 10, w = t * 0.32 * Math.sin(f * Math.PI) * (1 + 0.35 * Math.sin(f * Math.PI * 9)); c.lineTo(f * t * 1.5, -w); }
            for (let k = 10; k >= 0; k--) { const f = k / 10, w = t * 0.32 * Math.sin(f * Math.PI) * (1 + 0.35 * Math.sin(f * Math.PI * 9 + 0.6)); c.lineTo(f * t * 1.5, w); }
          } else {
            const L = g.forme === 'pointe' ? t * 1.7 : g.forme === 'rond' ? t * 1.15 : t * 1.4, Wd = g.forme === 'rond' ? t * 0.5 : t * 0.36;
            c.moveTo(0, 0); c.quadraticCurveTo(L * 0.45, -Wd * 1.3, L, 0); c.quadraticCurveTo(L * 0.45, Wd * 1.3, 0, 0);
          }
          c.fill();
          c.strokeStyle = `rgba(${col[0] + 40},${col[1] + 40},${col[2] + 20},0.55)`; c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(1, 0); c.lineTo(t * 1.2, 0); c.stroke();
          c.restore();
        }
      });
    });
    // Touffes d'herbe et fleurs (atlas 4 colonnes : 2 touffes, marguerites, boutons d'or).
    T.touffes = texCanvas(THREE, 'touffes', 1024, (c, W, H) => {
      const r = RF.PCG ? RF.PCG(91).suivant : Math.random, S = W / 4;
      for (let col = 0; col < 4; col++) {
        const ox = col * S;
        const n = col < 2 ? 120 : 40;
        for (let i = 0; i < n; i++) {
          const bx = ox + S * (0.5 + (r() - 0.5) * 0.35), haut = H * (0.45 + r() * 0.5) * (col < 2 ? 1 : 0.8);
          const pench = (r() - 0.5) * S * 0.7, w = 3 + r() * 5;
          const l = 0.6 + r() * 0.5, sec = r() < 0.15 ? 1 : 0;
          const g = c.createLinearGradient(0, H, 0, H - haut);
          const base = sec ? [120, 112, 60] : [40, 70, 28], pointe = sec ? [196, 180, 112] : [128 * l, 170 * l, 70 * l];
          g.addColorStop(0, `rgb(${base})`); g.addColorStop(1, `rgb(${pointe.map(Math.round)})`);
          c.fillStyle = g;
          c.beginPath(); c.moveTo(bx - w, H); c.quadraticCurveTo(bx - w * 0.5 + pench * 0.3, H - haut * 0.6, bx + pench, H - haut);
          c.quadraticCurveTo(bx + w * 0.5 + pench * 0.3, H - haut * 0.6, bx + w, H); c.fill();
        }
        if (col >= 2) {
          for (let i = 0; i < 6; i++) {
            const fx = ox + S * (0.2 + r() * 0.6), fy = H * (0.12 + r() * 0.4);
            c.strokeStyle = 'rgb(62,96,44)'; c.lineWidth = 3;
            c.beginPath(); c.moveTo(fx, fy); c.quadraticCurveTo(fx + (r() - 0.5) * 30, (fy + H) / 2, ox + S * 0.5 + (r() - 0.5) * 40, H); c.stroke();
            const R = 13 + r() * 8;
            if (col === 2) { // marguerite
              for (let p = 0; p < 16; p++) { c.save(); c.translate(fx, fy); c.rotate(p / 16 * TAU); c.fillStyle = `rgb(${245 - p % 3 * 6},${244 - p % 3 * 6},${236})`; c.beginPath(); c.ellipse(R * 0.6, 0, R * 0.55, R * 0.16, 0, 0, TAU); c.fill(); c.restore(); }
              c.fillStyle = 'rgb(232,178,40)'; c.beginPath(); c.arc(fx, fy, R * 0.32, 0, TAU); c.fill();
            } else { // bouton d'or
              for (let p = 0; p < 5; p++) { c.save(); c.translate(fx, fy); c.rotate(p / 5 * TAU); c.fillStyle = 'rgb(246,204,30)'; c.beginPath(); c.ellipse(R * 0.42, 0, R * 0.45, R * 0.34, 0, 0, TAU); c.fill(); c.restore(); }
              c.fillStyle = 'rgb(200,150,20)'; c.beginPath(); c.arc(fx, fy, R * 0.2, 0, TAU); c.fill();
            }
          }
        }
      }
    }, 256);
    // Images générées détourées (fond blanc) : rameaux → grappes de feuilles, touffes → cartes d'herbe.
    const imgs = window.RF_IMAGES || {};
    if (KITm && KITm.chargerImage && imgs['rf-feuillage-decoupe'] && !T.feuilles.userData.image) {
      T.feuilles.userData.image = true;
      KITm.chargerImage(imgs['rf-feuillage-decoupe'], { detourer: true, raccord: false, aplatir: false, taille: 1024 }).then((r) => {
        if (!r) return;
        const cv = T.feuilles.image, c = cv.getContext('2d'), W = cv.width, src = r.couleur, cs = src.width / 3;
        const al = RF.PCG ? RF.PCG(78).suivant : Math.random;
        c.clearRect(0, 0, W, W);
        const lignes = [0, 2, 2, 1]; // chêne, pommier, merisier, noisetier
        lignes.forEach((ligne, gi) => {
          const ox = (gi % 2) * W / 2, oy = Math.floor(gi / 2) * W / 2, S = W / 2;
          for (let k = 0; k < 9; k++) { // quelques rameaux entiers en bouquet, les bords de la case restent vides (pas de silhouette carrée)
            const col = Math.floor(al() * 3), a = k * 2.39996 + al() * 0.4, d = S * (0.03 + Math.sqrt(al()) * 0.12), sc = S / cs * (0.46 + al() * 0.12);
            c.save(); c.translate(ox + S / 2 + Math.cos(a) * d, oy + S / 2 + Math.sin(a) * d); c.rotate(a + Math.PI / 2 + (al() - 0.5) * 0.6);
            c.filter = `brightness(${0.75 + al() * 0.35})`;
            c.drawImage(src, col * cs, ligne * cs, cs, cs, -cs * sc / 2, -cs * sc * 0.85, cs * sc, cs * sc);
            c.restore();
          }
        });
        c.filter = 'none'; decontaminer(c, W, W); T.feuilles.needsUpdate = true;
      });
    }
    if (KITm && KITm.chargerImage && imgs['rf-touffes-decoupe'] && !T.touffes.userData.image) {
      T.touffes.userData.image = true;
      KITm.chargerImage(imgs['rf-touffes-decoupe'], { detourer: true, raccord: false, aplatir: false, taille: 1024 }).then((r) => {
        if (!r) return;
        const cv = T.touffes.image, c = cv.getContext('2d'), W = cv.width, H = cv.height, src = r.couleur, cw = src.width / 4, ch = src.height / 3;
        c.clearRect(0, 0, W, H);
        const choix = [[1, 1], [1, 0], [2, 0], [0, 1]]; // herbe, herbe, marguerites, boutons d'or
        choix.forEach(([cx, cy], k) => { const sc = H / ch; c.drawImage(src, cx * cw, cy * ch, cw, ch, k * W / 4 + (W / 4 - cw * sc) / 2, 0, cw * sc, H); });
        decontaminer(c, W, H); T.touffes.needsUpdate = true;
      });
    }
    // Paille de litière (brins secs couchés), même gabarit que les touffes.
    T.paille = texCanvas(THREE, 'paille', 1024, (c, W, H) => {
      const r = RF.PCG ? RF.PCG(93).suivant : Math.random, S = W / 4;
      for (let col = 0; col < 4; col++) for (let i = 0; i < 90; i++) {
        const bx = col * S + S * (0.15 + r() * 0.7), haut = H * (0.3 + r() * 0.6), pench = (r() - 0.5) * S * 0.9, w = 1.5 + r() * 2.5;
        const l = 0.75 + r() * 0.4, cc = [Math.round(196 * l), Math.round(164 * l), Math.round(96 * l)];
        c.strokeStyle = `rgb(${cc})`; c.lineWidth = w;
        c.beginPath(); c.moveTo(bx, H); c.quadraticCurveTo(bx + pench * 0.4, H - haut * 0.6, bx + pench, H - haut); c.stroke();
      }
    }, 256);
    return T;
  }

  // ------------------------------------------------------------------ outils de géométrie
  function Paquet() { // accumule des triangles indexés (position, normale, uv, couleur)
    const p = [], n = [], u = [], c = [], idx = [];
    return {
      p, n, u, c, idx,
      sommet(x, y, z, nx, ny, nz, uu, vv, r = 1, g = 1, b = 1) { p.push(x, y, z); n.push(nx, ny, nz); u.push(uu, vv); c.push(r, g, b); return p.length / 3 - 1; },
      tri(a, b, d) { idx.push(a, b, d); },
      geometrie(THREE, normalesCalculees) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
        g.setIndex(idx);
        if (normalesCalculees) g.computeVertexNormals();
        g.computeBoundingSphere();
        return g;
      },
    };
  }
  // Grille (i, j) → sommet(fn(i/nu, j/nv)) ; fn rend [x, y, z, u, v, r, g, b]
  function grille(P, nu, nv, fn, inverse) {
    const base = P.p.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const s = fn(i / nu, j / nv, i, j);
      P.sommet(s[0], s[1], s[2], 0, 1, 0, s[3], s[4], s[5] ?? 1, s[6] ?? 1, s[7] ?? 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      if (inverse) { P.tri(a, b, d); P.tri(b, e, d); } else { P.tri(a, d, b); P.tri(b, d, e); }
    }
  }
  // Tube effilé le long d'une suite de points (rayons par point), uv cylindriques.
  function tube(P, pts, rayons, radial, couleur = [1, 1, 1], ferme = true) {
    const base = P.p.length / 3, N = pts.length;
    let prevN = null;
    let lng = 0;
    for (let k = 0; k < N; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(N - 1, k + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      if (k > 0) lng += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]);
      // repère : normale transportée
      let nx, ny, nz;
      if (!prevN) { const up = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0]; nx = up[1] * tz - up[2] * ty; ny = up[2] * tx - up[0] * tz; nz = up[0] * ty - up[1] * tx; }
      else { const d = prevN[0] * tx + prevN[1] * ty + prevN[2] * tz; nx = prevN[0] - d * tx; ny = prevN[1] - d * ty; nz = prevN[2] - d * tz; }
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; prevN = [nx, ny, nz];
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      const r = rayons[k];
      for (let i = 0; i <= radial; i++) {
        const an = i / radial * TAU, ca = Math.cos(an), sa = Math.sin(an);
        const ox = nx * ca + bx * sa, oy = ny * ca + by * sa, oz = nz * ca + bz * sa;
        P.sommet(pts[k][0] + ox * r, pts[k][1] + oy * r, pts[k][2] + oz * r, ox, oy, oz, i / radial * Math.max(1, Math.round(r * 8)) , lng * 1.2, couleur[0], couleur[1], couleur[2]);
      }
    }
    for (let k = 0; k < N - 1; k++) for (let i = 0; i < radial; i++) {
      const a = base + k * (radial + 1) + i, b = a + 1, d = a + radial + 1, e = d + 1;
      P.tri(a, b, d); P.tri(b, e, d);
    }
    if (ferme) { // bouchon au bout (pointe)
      const last = pts[N - 1];
      const t = P.sommet(last[0], last[1], last[2], 0, 1, 0, 0.5, lng * 1.2, couleur[0], couleur[1], couleur[2]);
      const s0 = base + (N - 1) * (radial + 1);
      for (let i = 0; i < radial; i++) P.tri(s0 + i, s0 + i + 1, t);
    }
  }
  function courbe(a, b, c, n) { // Bézier quadratique
    const out = [];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]); }
    return out;
  }
  // Caillou : icosphère bosselée, uv projetées par la face dominante.
  function caillou(THREE, graine, detail = 2, aplat = 0.6) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const d = 1 + 0.28 * (fbm(x * 1.3 + graine, y * 1.3 + z, graine, 3) - 0.5) * 2 + 0.06 * (bruit(x * 6 + graine, z * 6 + y * 3, graine + 3) - 0.5);
      x *= d; y *= d * (y < 0 ? 0.55 : aplat); z *= d;
      pos.setXYZ(i, x, y, z);
      const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
      if (ay >= ax && ay >= az) { uv[i * 2] = x * 0.5; uv[i * 2 + 1] = z * 0.5; } else if (ax >= az) { uv[i * 2] = z * 0.5; uv[i * 2 + 1] = y * 0.5; } else { uv[i * 2] = x * 0.5; uv[i * 2 + 1] = y * 0.5; }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const y = pos.getY(i); const o = 0.65 + 0.35 * clamp(y * 1.4 + 0.5); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = o; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }

  // ------------------------------------------------------------------ morceaux de nuanceurs
  const GLSL_BRUIT = `
    float rfHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float rfBruit(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(rfHash(i), rfHash(i + vec3(1,0,0)), f.x), mix(rfHash(i + vec3(0,1,0)), rfHash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(rfHash(i + vec3(0,0,1)), rfHash(i + vec3(1,0,1)), f.x), mix(rfHash(i + vec3(0,1,1)), rfHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float rfDissout(vec3 p){ return 0.62 * rfBruit(p * 1.35) + 0.38 * rfBruit(p * 4.3 + 7.1); }
    // rideau : la peau s'efface du haut vers le bas, bord net légèrement ondulé (jamais d'îlots)
    float rfRideau(vec3 p){ return p.y / 4.9 + (rfBruit(p * 2.2) - 0.5) * 0.05 + sin(p.x * 0.6) * 0.012; }
    float rfSeuilRideau(float k){ return 1.08 - k * 1.2; }
  `;
  // Position monde (avec instanciation) dans le nuanceur de sommets.
  const GLSL_MONDE = (nom = 'rfMonde') => `
    vec4 ${nom} = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      ${nom} = instanceMatrix * ${nom};
    #endif
    ${nom} = modelMatrix * ${nom};
  `;

  // Matériau qui se dissout avec la coupe (peau avant, gorge des entrées, herbes du talus).
  function rendreDissoluble(mat, U, opts = {}) {
    const avant = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (avant) avant(sh, r);
      sh.uniforms.uCoupe = U.uCoupe; sh.uniforms.uTrous = U.uTrous;
      sh.vertexShader = 'varying vec3 vRfM;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + GLSL_MONDE('rfMondeD') + '\n vRfM = rfMondeD.xyz;');
      sh.fragmentShader = 'uniform float uCoupe; uniform float uTrous[8]; varying vec3 vRfM;\n' + GLSL_BRUIT + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float rfH = rfRideau(vRfM), rfSeuil = rfSeuilRideau(uCoupe);
        float rfDans = step(abs(vRfM.x), ${XC.toFixed(1)});
        if (rfDans > 0.5 && rfH > rfSeuil) discard;
        float rfBord = rfDans * (1.0 - smoothstep(0.0, 0.022, rfSeuil - rfH)) * step(0.001, uCoupe);
        ${opts.trous ? `for (int i = 0; i < 8; i++) { float dx = vRfM.x - uTrous[i]; if (abs(dx) < 0.5 && vRfM.y < 0.74 - dx * dx * 1.5 && vRfM.z > ${(ZC + 0.6).toFixed(2)}) discard; }` : ''}
      `).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.2, 0.12) * (0.7 + 0.5 * rfBruit(vRfM * 40.0)), rfBord * 0.85);`);
    };
    mat.customProgramCacheKey = () => 'rfDissout' + (opts.trous ? 't' : '') + (opts.cle || '');
    return mat;
  }

  // Sol en mélange de quatre textures (herbe, terre, galets, boue) selon l'attribut aMix.
  function materiauSol(THREE, T, U, proj = 'xz', extra = '') {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, {
        tA: { value: T.herbe.carte }, tB: { value: T.terre.carte }, tC: { value: T.galets.carte }, tD: { value: T.boue.carte },
        nA: { value: T.herbe.normale }, nB: { value: T.terre.normale }, nC: { value: T.galets.normale }, nD: { value: T.boue.normale },
      });
      sh.vertexShader = 'attribute vec4 aMix; varying vec4 vMix; varying vec3 vRfS;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + GLSL_MONDE('rfMondeS') + '\n vRfS = rfMondeS.xyz; vMix = aMix;');
      const P = proj === 'xz' ? 'vRfS.xz' : 'vec2(vRfS.x, -vRfS.y)';
      sh.fragmentShader = 'uniform sampler2D tA, tB, tC, tD, nA, nB, nC, nD; varying vec4 vMix; varying vec3 vRfS;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `
          vec2 uvA = ${P} * 0.42, uvB = ${P} * 0.35, uvC = ${P} * 0.55, uvD = ${P} * 0.4;
          vec4 cA = texture2D(tA, uvA) * mix(1.0, texture2D(tA, uvA * 0.11).g * 1.6 + 0.2, 0.35);
          vec4 cB = texture2D(tB, uvB), cC = texture2D(tC, uvC), cD = texture2D(tD, uvD);
          vec4 w = vMix + vec4(dot(cA.rgb, vec3(0.3)), dot(cB.rgb, vec3(0.3)), dot(cC.rgb, vec3(0.3)), dot(cD.rgb, vec3(0.3))) * 0.35 * vMix;
          float wm = max(max(w.x, w.y), max(w.z, w.w));
          w = max(w - wm + 0.18, 0.0); w /= (w.x + w.y + w.z + w.w + 1e-4);
          vec4 rfC = cA * w.x + cB * w.y + cC * w.z + cD * w.w;
          diffuseColor.rgb *= rfC.rgb;
          vec3 rfNt = (texture2D(nA, uvA).xyz * w.x + texture2D(nB, uvB).xyz * w.y + texture2D(nC, uvC).xyz * w.z + texture2D(nD, uvD).xyz * w.w) * 2.0 - 1.0;
          float rfRug = 0.96 * w.x + 0.9 * w.y + 0.62 * w.z + 0.45 * w.w;
          if (vRfS.y < ${(NIVEAU_EAU + 0.02).toFixed(2)}) { float rfP = clamp((${NIVEAU_EAU.toFixed(2)} - vRfS.y) * 3.0, 0.0, 1.0); diffuseColor.rgb *= mix(vec3(0.7, 0.68, 0.6), vec3(0.38, 0.42, 0.34), rfP); rfRug = 0.3; }
          ${extra}
        `)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * rfRug;')
        .replace('#include <normal_fragment_maps>', `
          ${proj === 'xz'
            ? 'normal = normalize(normal + (viewMatrix * vec4(rfNt.x, 0.0, -rfNt.y, 0.0)).xyz * 0.9);'
            : 'normal = normalize(normal + (viewMatrix * vec4(rfNt.x, rfNt.y, 0.0, 0.0)).xyz * 0.9);'}
        `);
    };
    mat.customProgramCacheKey = () => 'rfSol' + proj + extra.length;
    return mat;
  }

  // Végétation en cartes : vent (uniforme uTemps) ; option dissolution par la coupe.
  function materiauCarte(THREE, carte, U, dissoluble, atlas = true) {
    const mat = new THREE.MeshStandardMaterial({ map: carte, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, metalness: 0, vertexColors: true });
    mat.alphaToCoverage = true;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTemps = U.uTemps; sh.uniforms.uCoupe = U.uCoupe; sh.uniforms.uVent = U.uVent;
      sh.vertexShader = 'uniform float uTemps; uniform float uCoupe; uniform float uVent;\n' + (atlas ? 'attribute float aCol;\n' : '') + GLSL_BRUIT + sh.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n' + (atlas ? 'vMapUv.x += aCol * 0.25;' : ''))
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 rfBase = vec3(0.0);
          #ifdef USE_INSTANCING
            rfBase = instanceMatrix[3].xyz;
          #endif
          float rfH = max(position.y, 0.0);
          float rfPh = dot(rfBase, vec3(0.37, 0.0, 0.23));
          transformed.x += rfH * rfH * uVent * (0.07 * sin(uTemps * 1.9 + rfPh) + 0.035 * sin(uTemps * 4.3 + rfPh * 2.7));
          transformed.z += rfH * rfH * uVent * 0.04 * sin(uTemps * 1.4 + rfPh * 1.3);
          ${dissoluble ? `vec3 rfW = (modelMatrix * vec4(rfBase, 1.0)).xyz; if (abs(rfW.x) < ${XC.toFixed(1)} && rfRideau(rfW) > rfSeuilRideau(uCoupe) - 0.02) transformed *= 0.0;` : ''}
        `);
      // normales arrondies : la touffe reçoit la lumière comme un volume
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + (atlas ? ' normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.55));'
          // feuillage : normale du houppier sans retournement sur la face arrière (sinon taches sombres en damier)
          : ' normal = normalize(vNormal); nonPerturbedNormal = normal;'))
        // lumière traversante : à contre-jour, les feuilles s'allument (transmission), et un peu de lumière diffuse dans le houppier
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
            float rfTr = pow(max(dot(-geometryViewDir, directionalLights[0].direction), 0.0), 3.0);
            reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.95, 1.0, 0.6) * directionalLights[0].color * rfTr * ${atlas ? '0.25' : '0.6'};
          #endif
          reflectedLight.indirectDiffuse += diffuseColor.rgb * ${atlas ? '0.04' : '0.1'};`);
    };
    mat.customProgramCacheKey = () => 'rfCarte' + (dissoluble ? 'd' : '') + (atlas ? 'a' : '');
    return mat;
  }

  // ------------------------------------------------------------------ arbres
  // Génère un arbre : bois (tubes) et feuillage (cartes orientées, normales sphériques) ; fruits possibles.
  function arbre(THREE, spec, alea) {
    const bois = Paquet(), fe = Paquet(), fruits = [];
    const centre = [0, spec.hauteur * 0.72, 0];
    const brancher = (orig, dir, long, rayon, niveau) => {
      const pts = [], ray = [];
      const seg = niveau === 0 ? 7 : niveau === 1 ? 5 : 3;
      let p = orig.slice(), d = dir.slice();
      for (let k = 0; k <= seg; k++) {
        pts.push(p.slice()); ray.push(rayon * mix(1, spec.effile ?? 0.45, k / seg));
        // courbure : un peu de hasard, gravité pour les branches basses, montée pour le tronc
        d[0] += (alea() - 0.5) * 0.35; d[2] += (alea() - 0.5) * 0.35; d[1] += niveau === 0 ? 0.08 : -0.03 * niveau + (spec.monte || 0);
        const l = Math.hypot(d[0], d[1], d[2]); d = d.map((v) => v / l);
        p = [p[0] + d[0] * long / seg, p[1] + d[1] * long / seg, p[2] + d[2] * long / seg];
      }
      if (niveau === 0 && spec.evase) { ray[0] *= 1.7; ray[1] *= 1.2; }
      tube(bois, pts, ray, niveau === 0 ? 10 : niveau === 1 ? 6 : 4, [1, 1, 1], true);
      if (niveau < spec.niveaux) {
        const nb = niveau === 0 ? spec.branches : spec.ramif;
        for (let b = 0; b < nb; b++) {
          const f = niveau === 0 ? mix(spec.depart ?? 0.45, 0.95, (b + alea() * 0.6) / nb) : mix(0.3, 1, alea());
          const k = Math.min(seg, Math.round(f * seg)), q = pts[k];
          const a = b * 2.39996 + alea() * 0.8;
          const ouv = niveau === 0 ? spec.ouverture : 0.9;
          let nd = [Math.cos(a) * Math.sin(ouv) + d[0] * 0.4, Math.cos(ouv) + (niveau ? 0.1 : 0), Math.sin(a) * Math.sin(ouv) + d[2] * 0.4];
          const l = Math.hypot(...nd); nd = nd.map((v) => v / l);
          brancher(q, nd, long * (niveau === 0 ? spec.ratio : 0.55) * (0.75 + alea() * 0.4), ray[k] * 0.58, niveau + 1);
        }
      }
      if (niveau >= spec.niveaux - 1 && niveau > 0) {
        // grappes de feuilles le long et au bout de la branche (moins sur les branches porteuses, pour qu'aucune ne dépasse nue)
        const nc = niveau === spec.niveaux ? spec.cartes : Math.round(spec.cartes * 0.4);
        for (let c = 0; c < nc; c++) {
          const k = Math.min(seg, Math.floor(seg * (0.35 + alea() * 0.65)));
          const q = pts[k];
          const s = spec.tailleCarte * (0.7 + alea() * 0.6);
          const cx = q[0] + (alea() - 0.5) * s, cy = q[1] + (alea() - 0.3) * s * 0.8, cz = q[2] + (alea() - 0.5) * s;
          carte(fe, cx, cy, cz, s, alea, centre, spec.atlas);
          if (spec.fruit && alea() < spec.fruit) fruits.push([cx + (alea() - 0.5) * s * 0.5, cy - s * 0.25, cz + (alea() - 0.5) * s * 0.5]);
        }
      }
    };
    brancher([0, 0, 0], [0, 1, 0], spec.hauteur * (spec.tronc ?? 0.55), spec.rayon, 0);
    // racines en contrefort
    if (spec.racines) {
      for (let k = 0; k < spec.racines; k++) {
        const a = k / spec.racines * TAU + alea() * 0.5, L = spec.rayon * (2.4 + alea() * 1.2);
        const pts = courbe([0, spec.rayon * 1.6, 0], [Math.cos(a) * L * 0.35, spec.rayon * 0.4, Math.sin(a) * L * 0.35], [Math.cos(a) * L, -0.15, Math.sin(a) * L], 6);
        tube(bois, pts, pts.map((_, i) => spec.rayon * 0.55 * (1 - i / 7) + 0.03), 6, [1, 1, 1], true);
      }
    }
    return { bois: bois.geometrie(THREE), feuilles: fe.geometrie(THREE), fruits, centre };
  }
  function carte(P, cx, cy, cz, s, alea, centre, atlas) {
    // quad orienté au hasard ; normale = direction depuis le centre du houppier (éclairage de volume)
    const a = alea() * TAU, b = (alea() - 0.5) * 1.2;
    const ux = Math.cos(a), uz = Math.sin(a);
    const vx = -Math.sin(b) * uz, vy = Math.cos(b), vz = Math.sin(b) * ux;
    let nx = cx - centre[0], ny = (cy - centre[1]) * 1.3 + 0.3, nz = cz - centre[2]; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const col = atlas % 2 * 0.5, row = Math.floor(atlas / 2) * 0.5;
    const o = 0.75 + 0.25 * clamp(ny * 0.5 + 0.5) + (alea() - 0.5) * 0.15; // occlusion grossière (dessous plus sombre)
    const h = s * 0.5, base = P.p.length / 3;
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const tr = 0.9 + alea() * 0.22, tg = 0.92 + alea() * 0.14, tb = 0.8 + alea() * 0.2; // jeunes pousses claires, feuilles plus sombres
    for (const [i, j] of C) {
      P.sommet(cx + (ux * i + vx * j) * h, cy + vy * j * h, cz + (uz * i + vz * j) * h, nx, ny, nz, col + (i + 1) * 0.25, 1 - (row + (1 - (j + 1) * 0.5) * 0.5), o * tr, o * tg, o * tb * 0.95);
    }
    P.tri(base, base + 1, base + 2); P.tri(base, base + 2, base + 3);
  }

  // ------------------------------------------------------------------ CRÉATION
  function creer(THREE, KIT, graine) {
    const t0 = performance.now();
    if (KIT && KIT.init) KIT.init(THREE);
    KITm = KIT && KIT.texture ? KIT : null;
    const G = RF.PCG ? RF.PCG('foret-' + (graine || 1)) : { suivant: Math.random };
    const alea = G.suivant;
    const T = textures(THREE);
    const racine = new THREE.Group(); racine.name = 'village-terriers';
    const U = {
      uCoupe: { value: 0 }, uTemps: { value: 0 }, uVent: { value: 1 }, uNuit: { value: 0 },
      uTrous: { value: new Array(8).fill(999) },
    };
    const animations = [];
    let lueurGorge = null;
    const obstacles = [];
    const ombres = (m, porte = true, recoit = true) => { m.castShadow = porte; m.receiveShadow = recoit; return m; };

    // ================================================================ TERRIERS (plan 2D de la coupe)
    const cellules = [], formes = []; // formes : { type:'boite'|'gelule', ... } pour le champ de distance
    const sorties = []; // sorties hautes (rangée du haut)
    const entreesBas = [];
    const rangs = [
      { y: 0.25, xs: [-15, -9, -3, 3, 9, 15] },
      { y: 2.65, xs: [-18, -12, -6, 0, 6, 12, 18] },
    ];
    // côtés imposés près du chêne : pas d'entrée derrière son tronc
    const coteBas = { '-3': 1, '3': -1 };
    rangs.forEach((rg, ri) => rg.xs.forEach((x0b) => {
      const id = 't' + cellules.length;
      const x0 = x0b + (alea() - 0.5) * 0.5, yF = rg.y + (alea() - 0.5) * 0.12;
      const s = ri === 0 ? (coteBas[x0b] ?? (alea() < 0.5 ? -1 : 1)) : (alea() < 0.5 ? -1 : 1);
      // chambres voûtées : sol plat, plafond en berceau, assez hautes pour qu'on voie la famille dedans
      const hw = 1.35 + alea() * 0.2, H = 1.62 + alea() * 0.12, hh = H / 2;
      const c = { id, rangee: ri, x0, yF, s, hw, hh, H, hwBase: hw, hhBase: hh, HBase: H, creuse: 0 };
      c.forme = { t: 'v', x: x0, y0: yF, hw, H }; formes.push(c.forme);                               // chambre familiale
      formes.push({ t: 'v', x: x0 + s * 2.15, y0: yF, hw: 0.66, H: 0.98 });                          // chambre des petits
      formes.push({ t: 'g', ax: x0 + s * 1.1, ay: yF + 0.34, bx: x0 + s * 1.7, by: yF + 0.32, r: 0.32 });
      if (ri === 0) {
        formes.push({ t: 'v', x: x0 - s * 2.1, y0: yF + 0.8, hw: 0.46, H: 0.7 });                      // réserve (au-dessus de la galerie)
        formes.push({ t: 'g', ax: x0 - s * 1.2, ay: yF + 1.05, bx: x0 - s * 1.8, by: yF + 1.08, r: 0.22 });
        const xe = x0 - s * 2.6;
        formes.push({ t: 'g', ax: x0 - s * 1.0, ay: yF + 0.36, bx: xe, by: 0.36, r: 0.38 });            // galerie vers le pied du talus
        c.xe = xe; c.reserve = { x: x0 - s * 2.1, y: yF + 0.82, z: ZN };
        entreesBas.push(xe);
      } else {
        formes.push({ t: 'v', x: x0 - s * 2.1, y0: yF, hw: 0.48, H: 0.72 });                           // réserve
        formes.push({ t: 'g', ax: x0 - s * 1.1, ay: yF + 0.3, bx: x0 - s * 1.7, by: yF + 0.3, r: 0.24 });
        const xt = x0 + s * 1.5;
        formes.push({ t: 'g', ax: x0 + s * 0.6, ay: yF + 1.35, bx: xt, by: hautTalus(xt) + 0.35, r: 0.36 }); // galerie vers le haut du talus
        c.xt = xt; c.reserve = { x: x0 - s * 2.1, y: yF + 0.03, z: ZN };
        sorties.push(xt);
      }
      cellules.push(c);
    }));
    entreesBas.forEach((x, i) => { U.uTrous.value[i] = x; });

    const sdBoite = (px, py, f) => {
      const qx = Math.abs(px - f.x) - (f.hw - f.r), qy = Math.abs(py - f.y) - (f.hh - f.r);
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - f.r;
    };
    const sdVoute = (px, py, f) => { // base droite (coins à peine arrondis) + berceau elliptique
      const bas = sdBoite(px, py, { x: f.x, y: f.y0 + f.H * 0.28, hw: f.hw, hh: f.H * 0.28, r: 0.12 });
      const ex = (px - f.x) / f.hw, ey = (py - (f.y0 + f.H * 0.5)) / (f.H * 0.5);
      const ell = (Math.hypot(ex, Math.max(ey, 0)) - 1) * Math.min(f.hw, f.H * 0.5);
      return Math.min(bas, py < f.y0 + f.H * 0.5 ? Math.max(Math.abs(px - f.x) - f.hw, f.y0 - py) : ell);
    };
    const sdGelule = (px, py, f) => {
      const bx = f.bx - f.ax, by = f.by - f.ay, ax = px - f.ax, ay = py - f.ay;
      const h = clamp((ax * bx + ay * by) / (bx * bx + by * by));
      return Math.hypot(ax - bx * h, ay - by * h) - f.r;
    };
    const champ = (x, y) => { // distance signée à la réunion des cavités (négatif dedans), bords irréguliers
      let d = 9;
      for (const f of formes) {
        if (Math.abs(x - (f.x ?? (f.ax + f.bx) / 2)) > 3.5) continue;
        d = Math.min(d, f.t === 'b' ? sdBoite(x, y, f) : f.t === 'v' ? sdVoute(x, y, f) : sdGelule(x, y, f));
      }
      return d + (bruit(x * 3.1, y * 3.1, 501) - 0.5) * 0.08;
    };
    // Entaille du rebord au-dessus des sorties hautes.
    const entaille = (x, z) => { let e = 0; for (const xt of sorties) e += 0.55 * Math.exp(-((x - xt) * (x - xt)) / 0.22 - ((z - ZN) * (z - ZN)) / 0.4); return e; };
    const hautCoupe = (x) => hautTalus(x) - entaille(x, ZC);
    const profondeur = (x, y) => {
      const d = -champ(x, y);
      if (d <= 0) return 0;
      // pente du champ : bord du bas (sol) → marche nette, le sol devient un vrai plancher ; bord du haut → voûte arrondie
      const gy = (champ(x, y + 0.08) - champ(x, y - 0.08)) / 0.16;
      const R = gy > 0 ? mix(0.3, 0.06, clamp(gy)) : mix(0.3, 0.5, clamp(-gy));
      const s = clamp(d / R);
      return PROF * Math.sqrt(1 - (1 - s) * (1 - s));
    };
    // Strates de la face coupée : herbe et racines, humus, terre brune, argile claire, lit de cailloux.
    const strate = (x, y, hTop) => {
      const pr = hTop - y + (fbm(x * 0.35, y * 0.5, 510, 3) - 0.5) * 0.5;
      const ond = Math.sin(x * 0.22 + 1.3) * 0.18;
      let r, g, b;
      if (pr < 0.2) { r = 0.33; g = 0.27; b = 0.16; }                                                   // feutre de racines
      else if (pr < 0.9 + ond) { const k = lisse(0.2, 0.9 + ond, pr); r = mix(0.2, 0.27, k); g = mix(0.14, 0.18, k); b = mix(0.09, 0.11, k); } // humus
      else if (pr < 2.6 + ond) { const k = lisse(0.9, 2.6 + ond, pr); r = mix(0.36, 0.45, k); g = mix(0.24, 0.3, k); b = mix(0.14, 0.17, k); } // terre brune
      else { const k = lisse(2.6, 3.8, pr + ond); r = mix(0.55, 0.66, k); g = mix(0.36, 0.45, k); b = mix(0.2, 0.26, k); }                       // argile ocre
      const poche = lisse(0.66, 0.72, fbm(x * 0.5, y * 0.9, 516, 3)) * lisse(2.8, 3.4, pr) * 0.5;                                             // poches d'argile grise
      r = mix(r, 0.52, poche); g = mix(g, 0.5, poche); b = mix(b, 0.45, poche);
      const lit2 = Math.exp(-Math.pow((pr - 2.1 - ond * 1.5) / 0.09, 2)) * lisse(0.4, 0.6, fbm(x * 0.4, 3, 515, 2));
      r = mix(r, 0.6, lit2); g = mix(g, 0.54, lit2); b = mix(b, 0.46, lit2);
      const v = 0.85 + 0.3 * fbm(x * 1.7, y * 1.7, 520, 3);
      return [Math.pow(r * v, 2.2), Math.pow(g * v, 2.2), Math.pow(b * v, 2.2)];
    };

    // ---------------------------------------------------------------- face coupée (champ de hauteur creusé)
    const T_coupe = T.coupe;
    // la photo de coupe de talus (image générée), si elle existe, donne la couleur ; le grain procédural garde le relief
    const PANO = !!(KITm && (window.RF_IMAGES || {})['rf-terre-coupe']);
    const carteCoupe = PANO ? KITm.texture('rf-terre-coupe', { raccord: 'x', panorama: true }).couleur : T_coupe.carte;
    T_coupe.normale.channel = 1;
    const avecUv1 = (g, f) => { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const r = f(p.getX(i), p.getY(i), p.getZ(i)); a[i * 2] = r[0]; a[i * 2 + 1] = r[1]; } g.setAttribute('uv1', new THREE.BufferAttribute(a, 2)); return g; };
    const uvMurXY = (x, y) => [x * 0.45, y * 0.45];
    const matCoupe = new THREE.MeshStandardMaterial({ map: carteCoupe, normalMap: T_coupe.normale, normalScale: new THREE.Vector2(0.9, 0.9), vertexColors: true, roughness: 0.97, metalness: 0 });
    matCoupe.onBeforeCompile = (sh) => {
      sh.uniforms.uNuit = U.uNuit; sh.uniforms.tLit = { value: T.litiere.carte }; sh.uniforms.tGal = { value: T.galerie.carte };
      sh.vertexShader = 'attribute vec2 aCav; varying vec2 vCav; varying vec3 vRfC;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + GLSL_MONDE() + '\n vCav = aCav; vRfC = rfMonde.xyz;');
      sh.fragmentShader = 'uniform float uNuit; uniform sampler2D tLit, tGal; varying vec2 vCav; varying vec3 vRfC;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          // parois intérieures : terre tassée et lissée (comme une galerie), distincte des strates de la face coupée
          vec3 rfGal = texture2D(tGal, vec2(vRfC.x * 0.5 + vRfC.z * 0.35, vRfC.y * 0.5)).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, rfGal * vec3(0.78, 0.7, 0.62), smoothstep(0.1, 0.8, vCav.x) * 0.75);
          vec3 rfLit = texture2D(tLit, vRfC.xz * vec2(0.9, 1.4)).rgb;
          diffuseColor.rgb = mix(diffuseColor.rgb, rfLit * vec3(1.15, 0.95, 0.6), clamp(vCav.y * 1.3, 0.0, 1.0));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // lumière renvoyée par la terre dans les chambres (chaude), et lueur des terriers la nuit
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.78, 0.55) * (vCav.x * 0.2 + vCav.y * 0.15);
          totalEmissiveRadiance += vec3(1.0, 0.6, 0.28) * uNuit * (0.4 * vCav.x + 0.015) * diffuseColor.rgb * 4.0;`);
    };
    matCoupe.customProgramCacheKey = () => 'rfCoupe';
    // la face coupée descend sous le sol jusqu'à YB (sous-sol, roche mère) : l'écran haut d'un téléphone reste plein
    const MUR = { nx: 420, ny: 68, sous: 12, geo: null };
    const yMur = (v, hT) => { const jj = v * MUR.ny; return jj < MUR.sous ? YB * (1 - jj / MUR.sous) : (jj - MUR.sous) / (MUR.ny - MUR.sous) * hT; };
    const vPano = (y, hT) => { if (y >= 0) return clamp(y / hT, 0.012, 0.996); const t = (-y / hT) % 0.7; return 0.012 + (t < 0.35 ? t : 0.7 - t); }; // miroir sous le sol (sans toucher le bord bas de la photo)
    const sousSol = (y) => 1 - 0.36 * lisse(0, -4.5, y);
    const sommetMur = (u, v, cav) => {
        const x = mix(-XC, XC, u), hT = hautCoupe(x), y = yMur(v, hT);
        const d = profondeur(x, y);
        const col = strate(x, y, hT);
        const dn = d / PROF, dIn0 = -champ(x, y);
        // plafond des cavités plus sombre que le sol ; fond plus sombre que le bord
        const plafond = d > 0 ? clamp(-champ(x, y - 0.25) < 0 ? 0 : 1) : 0;
        const haut = d > 0 ? lisse(0.0, 0.6, -champ(x, y + 0.35) < 0 ? 0.6 : 0) : 0;
        const ao = (1 - 0.58 * Math.pow(dn, 1.3)) * (1 - 0.28 * haut);
        const dIn = -champ(x, y);
        // litière : bas des chambres (pas les galeries étroites)
        const sol = d > 0.02 ? clamp(1 - (y - (y < 2.3 ? 0.25 : 2.65)) / 0.3) * lisse(0.02, 0.25, d) * (y < 2.0 || (y > 2.5 && y < 4.4) ? 1 : 0) : 0;
        cav.push(lisse(0.05, 0.6, d / PROF), sol * 0.85);
        const ss = sousSol(y);
        if (PANO) { const w = (0.92 + 0.08 * (1 - d / PROF)) * ss; return [x, y, ZC - d, x / 8, vPano(y, hT), ao * w, ao * w * 0.97, ao * w * 0.93]; }
        return [x, y, ZC - d, x * 0.45, y * 0.45, col[0] * ao * ss, col[1] * ao * ss, col[2] * ao * ss];
    };
    function majMur(xa, xb) { // recalcule la face coupée entre xa et xb (après creusage)
      const g = MUR.geo, pos = g.attributes.position, col = g.attributes.color, ca = g.attributes.aCav, nu = MUR.nx;
      const i0 = Math.max(0, Math.floor((xa + XC) / (2 * XC) * nu)), i1 = Math.min(nu, Math.ceil((xb + XC) / (2 * XC) * nu));
      for (let j = 0; j <= MUR.ny; j++) for (let i = i0; i <= i1; i++) {
        const k = j * (nu + 1) + i, cav = [], r = sommetMur(i / nu, j / MUR.ny, cav);
        pos.setXYZ(k, r[0], r[1], r[2]); col.setXYZ(k, r[5], r[6], r[7]); ca.setXY(k, cav[0], cav[1]); g.attributes.uv.setXY(k, r[3], r[4]); g.attributes.uv1.setXY(k, r[0] * 0.45, r[1] * 0.45);
      }
      pos.needsUpdate = col.needsUpdate = ca.needsUpdate = g.attributes.uv.needsUpdate = g.attributes.uv1.needsUpdate = true; g.computeVertexNormals();
    }
    {
      const P = Paquet(), cav = [];
      grille(P, MUR.nx, MUR.ny, (u, v) => sommetMur(u, v, cav), true);
      const g = avecUv1(P.geometrie(THREE, true), uvMurXY); MUR.geo = g;
      g.setAttribute('aCav', new THREE.Float32BufferAttribute(cav, 2));
      const m = ombres(new THREE.Mesh(g, matCoupe), true, true); m.name = 'face-coupee';
      racine.add(m);
      // prolongements sans cavités (au-delà de la partie coupée)
      for (const sg of [-1, 1]) {
        const Q = Paquet();
        grille(Q, 30, 16, (u, v) => {
          const x = sg < 0 ? mix(-XM, -XC, u) : mix(XC, XM, u), hT = hautCoupe(x), y = mix(YB, hT, v), col = strate(x, y, hT), ss = sousSol(y);
          return PANO ? [x, y, ZC, x / 8, vPano(y, hT), ss, 0.97 * ss, 0.93 * ss] : [x, y, ZC, x * 0.45, y * 0.45, col[0] * ss, col[1] * ss, col[2] * ss];
        }, true);
        const gg = avecUv1(Q.geometrie(THREE, true), uvMurXY); gg.setAttribute('aCav', new THREE.Float32BufferAttribute(new Float32Array(Q.p.length / 3 * 2), 2));
        racine.add(ombres(new THREE.Mesh(gg, matCoupe)));
      }
      // tranches latérales de la peau (visibles quand la coupe est ouverte)
      for (const sg of [-1, 1]) {
        const Q = Paquet(), x = sg * XC, hT = hautCoupe(x), nu = 16;
        const base = Q.p.length / 3;
        for (let k = 0; k <= nu; k++) {
          const uu = k / nu, y = hT * (1 - uu), z = ZC + PEAU * Math.pow(uu, 1.3);
          const c1 = strate(x, y, hT), c0 = strate(x, 0, hT);
          if (PANO) { Q.sommet(x, y, z, -sg, 0, 0, z / 8, y / hT, 1, 0.97, 0.93); Q.sommet(x, YB, z, -sg, 0, 0, z / 8, vPano(YB, hT), 0.68, 0.66, 0.63); }
          else { Q.sommet(x, y, z, -sg, 0, 0, z * 0.45, y * 0.45, c1[0], c1[1], c1[2]); Q.sommet(x, YB, z, -sg, 0, 0, z * 0.45, YB * 0.45, c0[0] * 0.68, c0[1] * 0.68, c0[2] * 0.68); }
        }
        for (let k = 0; k < nu; k++) {
          const a = base + k * 2;
          if (sg < 0) { Q.tri(a, a + 2, a + 1); Q.tri(a + 1, a + 2, a + 3); } else { Q.tri(a, a + 1, a + 2); Q.tri(a + 1, a + 3, a + 2); }
        }
        const gg = avecUv1(Q.geometrie(THREE), (x, y, z) => [z * 0.45, y * 0.45]); gg.setAttribute('aCav', new THREE.Float32BufferAttribute(new Float32Array(Q.p.length / 3 * 2), 2));
        racine.add(ombres(new THREE.Mesh(gg, matCoupe), false, true));
      }
    }

    // ---------------------------------------------------------------- dessus du talus (plateau de la lisière)
    const hautPlateau = (x, z) => {
      const recul = clamp((ZC - z) / 10);
      return hautTalus(x) + recul * recul * 2.2 + (fbm(x * 0.3, z * 0.3, 530, 3) - 0.5) * 0.35 * lisse(0, 1.5, ZC - z) - entaille(x, z);
    };
    const melangePlateau = (x, z) => {
      const sentier = Math.exp(-Math.pow((z - (ZC - 1.9)) / 0.35, 2)) * lisse(0.4, 0.6, fbm(x * 0.5, 1, 531, 2) + 0.15);
      const terre = Math.max(sentier, entaille(x, z) * 1.5);
      const mousse = lisse(0.55, 0.7, fbm(x * 0.25, z * 0.25, 532, 3)) * 0.8;
      return [1 - terre, terre, 0, mousse * (1 - terre)];
    };
    const matSol = materiauSol(THREE, T, U, 'xz');
    {
      const P = Paquet(), mixes = [];
      grille(P, 150, 34, (u, v) => {
        const x = mix(-XM, XM, u), z = mix(ZC, -17, Math.pow(v, 1.3)), y = hautPlateau(x, z);
        mixes.push(...melangePlateau(x, z));
        const o = 0.85 + 0.15 * fbm(x * 0.2, z * 0.2, 533, 2);
        return [x, y, z, 0, 0, o, o, o];
      }, true);
      const g = P.geometrie(THREE, true); g.setAttribute('aMix', new THREE.Float32BufferAttribute(mixes, 4));
      const m = ombres(new THREE.Mesh(g, matSol), false, true); m.name = 'plateau';
      racine.add(m);
    }

    // ---------------------------------------------------------------- peau avant (talus herbeux, se dissout)
    const matPeau = rendreDissoluble(materiauSol(THREE, T, U, 'xy'), U, { trous: true });
    {
      const P = Paquet(), mixes = [];
      grille(P, 280, 18, (u, v) => {
        const x = mix(-XM, XM, u), hT = hautCoupe(x);
        const y = hT * (1 - v), zb = ZC + PEAU * Math.pow(v, 1.3);
        const bos = (fbm(x * 0.6, y * 0.6, 540, 3) - 0.5) * 0.35 * Math.sin(v * Math.PI);
        const z = zb + Math.max(bos, -0.05) + (v < 0.06 ? 0.08 * Math.sin(v / 0.06 * Math.PI) : 0); // petit surplomb de mottes
        // terre nue autour des entrées et en griffures ; herbe ailleurs
        let ent = 0; for (const xe of entreesBas) ent = Math.max(ent, Math.exp(-((x - xe) * (x - xe)) / 0.9) * lisse(0.55, 0.9, v));
        for (const xt of sorties) ent = Math.max(ent, Math.exp(-((x - xt) * (x - xt)) / 0.5) * lisse(0.25, 0.0, v));
        const nu = lisse(0.58, 0.72, fbm(x * 0.35, y * 0.5, 541, 3)) * 0.8;
        const terre = Math.max(ent, nu);
        mixes.push(1 - terre, terre * 0.85, terre * 0.15 * nu, 0.25 * (1 - terre));
        return [x, y, z, 0, 0, 1, 1, 1];
      }, false);
      const g = P.geometrie(THREE, true); g.setAttribute('aMix', new THREE.Float32BufferAttribute(mixes, 4));
      // la peau ne porte pas d'ombre : le soleil vient toujours de devant, son ombre tomberait seulement sur la coupe
      // (et une carte d'ombre figée la garderait après dissolution)
      const m = ombres(new THREE.Mesh(g, matPeau), false, true); m.name = 'peau-avant';
      m.customDepthMaterial = rendreDissoluble(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U, { trous: true, cle: 'prof' });
      racine.add(m);
      // gorges sombres des entrées (de la peau jusqu'à la coupe)
      const Q = Paquet();
      for (const xe of entreesBas) {
        const pts = [], ray = [];
        for (let k = 0; k <= 6; k++) { const f = k / 6; pts.push([xe, 0.18, mix(ZC + PEAU + 0.2, ZC - 0.1, f)]); ray.push(0.44 - f * 0.06); }
        tube(Q, pts, ray, 10, [0.16, 0.11, 0.07], false);
      }
      const matGorge = rendreDissoluble(new THREE.MeshStandardMaterial({ vertexColors: true, map: T.galerie.carte, roughness: 1, side: THREE.BackSide, emissive: 0xff9a50, emissiveIntensity: 0 }), U, { cle: 'g' });
      lueurGorge = matGorge; // la nuit, une lueur chaude sort des entrées
      racine.add(new THREE.Mesh(Q.geometrie(THREE), matGorge));
    }

    // ---------------------------------------------------------------- sol de la clairière, ruisseau, bauge
    const hauteurSol = (x, z) => {
      let y = (fbm(x * 0.12, z * 0.12, 550, 3) - 0.5) * 0.35 * lisse(ZC + PEAU, ZC + PEAU + 3, z);
      // ruisseau
      const dz = Math.abs(z - lit(x)), w = largeur(x);
      const creux = 1 - lisse(w * 0.55, w + 0.55, dz);
      y = mix(y, -0.62 - (fbm(x * 0.8, z * 0.8, 551, 2) - 0.5) * 0.15, creux);
      y += 0.12 * Math.exp(-Math.pow((dz - w - 0.9) / 0.6, 2)); // berges un peu relevées
      // glissière d'argile vers l'eau (x ≈ 4.6)
      const gx = Math.abs(x - 4.6), zr = lit(4.6) - largeur(4.6);
      if (gx < 0.8 && z > zr - 1.9 && z < zr + 0.2) y -= 0.16 * (1 - gx / 0.8) * lisse(zr - 1.9, zr - 1.4, z);
      // bauge
      const db = Math.hypot(x - BAUGE.x, z - BAUGE.z) / BAUGE.r;
      y += -0.42 * (1 - lisse(0.0, 1.0, db)) + 0.1 * Math.exp(-Math.pow((db - 1.08) / 0.18, 2));
      // pied du talus : sol plat sous la peau
      if (z < ZC + PEAU + 0.4) y *= lisse(ZC + PEAU - 0.4, ZC + PEAU + 0.4, z);
      return y;
    };
    // sentiers battus : des entrées vers la bauge, le gué, le pont
    const sentiers = [];
    entreesBas.forEach((xe) => sentiers.push([[xe, ZC + PEAU + 0.4], [mix(xe, BAUGE.x, 0.55), mix(ZC + PEAU + 0.6, BAUGE.z, 0.6)], [BAUGE.x + Math.sign(xe) * 1.6, BAUGE.z]]));
    sentiers.push([[-22, ZC + PEAU + 0.6], [-12, ZC + PEAU + 0.8], [-3, 0.4], [3, 0.4], [12, ZC + PEAU + 0.8], [22, ZC + PEAU + 0.6]]);
    sentiers.push([[BAUGE.x - 1.4, BAUGE.z + 1.0], [-3, lit(-3) - largeur(-3) - 0.4]]);
    sentiers.push([[BAUGE.x + 1.5, BAUGE.z + 0.8], [8, 4.6], [11, lit(11) - largeur(11) - 0.6]]);
    const distSegment = (px, pz, a, b) => { const bx = b[0] - a[0], bz = b[1] - a[1]; const h = clamp(((px - a[0]) * bx + (pz - a[1]) * bz) / (bx * bx + bz * bz)); return Math.hypot(px - a[0] - bx * h, pz - a[1] - bz * h); };
    const surSentier = (x, z) => { let d = 9; for (const s of sentiers) for (let i = 0; i < s.length - 1; i++) d = Math.min(d, distSegment(x, z, s[i], s[i + 1])); return d; };
    const melangeSol = (x, z, y) => {
      const dz = Math.abs(z - lit(x)), w = largeur(x);
      const galet = 1 - lisse(w * 0.9, w + 0.75, dz);
      const db = Math.hypot(x - BAUGE.x, z - BAUGE.z) / BAUGE.r;
      const boue = Math.max(1 - lisse(0.85, 1.25, db), (Math.abs(x - 4.6) < 0.8 && galet < 0.9 && z > lit(4.6) - w - 2 && z < lit(4.6)) ? 0.9 : 0);
      const ss = surSentier(x, z), bruitS = fbm(x * 0.6, z * 0.6, 560, 2);
      const terre = (1 - lisse(0.25, 0.85, ss + (bruitS - 0.5) * 0.5)) * 0.85 + lisse(ZC + PEAU + 1.2, ZC + PEAU, z) * 0.6 + lisse(ZC + PEAU + 0.2, ZC + PEAU - 0.3, z) * 2;
      const mousse = Math.exp(-Math.pow((dz - w - 0.6) / 0.5, 2)) * 0.5; // berges du ruisseau seulement
      let a = 1, b = clamp(terre), c = galet, d = boue;
      a *= 1 - Math.max(b, c, d) * 0.9; a = Math.max(a, mousse * 0.8 * (1 - boue));
      // bauge et son bord : terre et boue seulement, aucune herbe qui transparaisse
      const dansB = 1 - lisse(1.05, 1.45, db); a *= 1 - dansB; b = Math.max(b, dansB * (1 - boue) * 0.9);
      return [a, b, c, d];
    };
    {
      const P = Paquet(), mixes = [];
      // grille plus fine près du centre
      const xs = [], zs = [];
      for (let i = 0; i <= 200; i++) { const t = i / 200 * 2 - 1; xs.push(Math.sign(t) * Math.pow(Math.abs(t), 1.35) * XM); }
      for (let j = 0; j <= 110; j++) { const t = j / 110; zs.push(mix(ZC - 0.02, ZF, Math.pow(t, 1.45))); }
      grille(P, 200, 110, (u, v, i, j) => {
        const x = xs[i], z = zs[j], y = hauteurSol(x, z);
        mixes.push(...melangeSol(x, z, y));
        const o = 0.8 + 0.2 * clamp(1 + y * 0.6); // un peu plus sombre au fond du ruisseau
        // au ras de la coupe : terre claire et chaude, raccord avec la face coupée (le plan proche de la vue Coupe laisse voir cette bande)
        const pr = 1 - lisse(ZC + 0.2, ZC + 1.4, z);
        return [x, y, z, 0, 0, o * mix(1, 4.2, pr), o * mix(1, 3.2, pr), o * mix(1, 2.3, pr)];
      }, false);
      const g = P.geometrie(THREE, true); g.setAttribute('aMix', new THREE.Float32BufferAttribute(mixes, 4));
      const m = ombres(new THREE.Mesh(g, matSol), false, true); m.name = 'sol';
      racine.add(m);
    }

    // ---------------------------------------------------------------- eau du ruisseau
    const matEau = new THREE.MeshStandardMaterial({ color: 0x2c3a2c, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false });
    matEau.onBeforeCompile = (sh) => {
      sh.uniforms.uTemps = U.uTemps; sh.uniforms.uCielH = { value: new THREE.Color('#9ec3e4') }; sh.uniforms.uCielB = { value: new THREE.Color('#e6eee4') };
      sh.vertexShader = 'varying vec3 vRfE;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + GLSL_MONDE() + '\n vRfE = rfMonde.xyz;');
      sh.fragmentShader = 'uniform float uTemps; uniform vec3 uCielH, uCielB; varying vec3 vRfE;\n' + GLSL_BRUIT + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', `
          vec2 q = vRfE.xz * vec2(0.9, 1.7) - vec2(uTemps * 0.7, 0.0);
          float e = 0.02;
          float h0 = rfBruit(vec3(q, uTemps * 0.6)) + 0.5 * rfBruit(vec3(q * 2.7, uTemps * 0.9));
          float hx = rfBruit(vec3(q + vec2(e, 0.0), uTemps * 0.6)) + 0.5 * rfBruit(vec3((q + vec2(e, 0.0)) * 2.7, uTemps * 0.9));
          float hz = rfBruit(vec3(q + vec2(0.0, e), uTemps * 0.6)) + 0.5 * rfBruit(vec3((q + vec2(0.0, e)) * 2.7, uTemps * 0.9));
          vec3 rfN = normalize(vec3(-(hx - h0) / e * 0.025, 1.0, -(hz - h0) / e * 0.025));
          normal = normalize((viewMatrix * vec4(rfN, 0.0)).xyz);`)
        .replace('#include <opaque_fragment>', `
          vec3 rfV = normalize(cameraPosition - vRfE);
          float rfF = 0.04 + 0.96 * pow(1.0 - max(dot(rfV, vec3(0.0, 1.0, 0.0)), 0.0), 5.0);
          vec3 rfCiel = mix(uCielB, uCielH, clamp(reflect(-rfV, vec3(0.0,1.0,0.0)).y * 2.0, 0.0, 1.0));
          outgoingLight = mix(outgoingLight, rfCiel * 0.8, rfF * 0.6);
          diffuseColor.a = mix(diffuseColor.a, 0.95, rfF * 0.8);
          #include <opaque_fragment>`);
    };
    matEau.customProgramCacheKey = () => 'rfEau';
    {
      const P = Paquet();
      grille(P, 260, 6, (u, v) => { const x = mix(-XM, XM, u), w = largeur(x) + 0.7; return [x, NIVEAU_EAU, lit(x) + (v * 2 - 1) * w, 0, 0]; }, false);
      const m = new THREE.Mesh(P.geometrie(THREE, true), matEau); m.name = 'eau'; m.renderOrder = 2; m.receiveShadow = true;
      racine.add(m);
    }

    // ---------------------------------------------------------------- matériaux partagés
    const matEcorce = new THREE.MeshStandardMaterial({ map: T.ecorce.carte, normalMap: T.ecorce.normale, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.95, vertexColors: true });
    const matRacine = new THREE.MeshStandardMaterial({ map: T.ecorce.carte, normalMap: T.ecorce.normale, color: 0xb59a80, roughness: 0.9, vertexColors: true });
    const matRoche = new THREE.MeshStandardMaterial({ map: T.roche.carte, normalMap: T.roche.normale, roughness: 0.9, vertexColors: true });
    const matFeuilles = materiauCarte(THREE, T.feuilles, U, false, false);
    matFeuilles.alphaTest = 0.5;
    const matTouffes = materiauCarte(THREE, T.touffes, U, false);
    const matTouffesPeau = materiauCarte(THREE, T.touffes, U, true);
    const matPaille = materiauCarte(THREE, T.paille, U, false);

    // ---------------------------------------------------------------- arbres (modèles instanciés)
    const MODELES = {
      chene: { hauteur: 10, rayon: 0.55, tronc: 0.62, niveaux: 3, branches: 7, ramif: 4, ouverture: 0.72, ratio: 0.52, cartes: 23, tailleCarte: 0.87, atlas: 0, evase: true, racines: 7, depart: 0.72, monte: 0.06 },
      chenelisiere: { hauteur: 10, rayon: 0.42, tronc: 0.5, niveaux: 2, branches: 8, ramif: 5, ouverture: 0.8, ratio: 0.6, cartes: 34, tailleCarte: 1.1, atlas: 0, evase: true },
      pommier: { hauteur: 4.6, rayon: 0.2, tronc: 0.35, niveaux: 2, branches: 6, ramif: 4, ouverture: 1.05, ratio: 0.8, cartes: 26, tailleCarte: 0.6, atlas: 1, fruit: 0.16, evase: true },
      merisier: { hauteur: 6.5, rayon: 0.22, tronc: 0.5, niveaux: 2, branches: 6, ramif: 4, ouverture: 0.75, ratio: 0.65, cartes: 26, tailleCarte: 0.67, atlas: 2, fruit: 0.3, monte: 0.04 },
      noisetier: { hauteur: 4, rayon: 0.1, tronc: 0.75, niveaux: 1, branches: 9, ramif: 0, ouverture: 0.35, ratio: 0.85, cartes: 42, tailleCarte: 0.69, atlas: 3, depart: 0.05 },
    };
    const modeles = {};
    const modele = (nom, graineM) => {
      const cle = nom + graineM;
      if (!modeles[cle]) modeles[cle] = arbre(THREE, MODELES[nom], RF.PCG ? RF.PCG(nom + graineM).suivant : Math.random);
      return modeles[cle];
    };
    const instancesArbres = {}; // cle → [{ x, y, z, s, r, id }]
    const planter = (nom, variante, x, z, s, r, id) => {
      const cle = nom + '|' + variante; (instancesArbres[cle] = instancesArbres[cle] || []).push({ x, y: z < ZC ? hautPlateau(x, z) : hauteurSol(x, z), z, s, r, id });
    };
    // le vieux chêne de la bauge
    planter('chene', 1, CHENE.x, CHENE.z, 1, 0.4, 'chene');
    // lisière sur le talus
    for (let i = 0; i < 17; i++) {
      const x = -32 + i * 4 + (alea() - 0.5) * 2, z = -6.5 - alea() * 6.5;
      planter(alea() < 0.62 ? 'chenelisiere' : 'noisetier', i % 2, x, z, 0.8 + alea() * 0.45, alea() * TAU);
    }
    for (let i = 0; i < 12; i++) planter('noisetier', 0, -30 + i * 5.3 + (alea() - 0.5) * 2, ZC - 3 - alea() * 2, 0.6 + alea() * 0.3, alea() * TAU);
    // l'ancien verger (fruitiers), sur les côtés et au-delà du ruisseau
    const fruitiers = [
      ['merisier', -18.5, 3.6], ['pommier', 17.5, 3.2], ['pommier', -14, 12], ['merisier', -8.5, 13.2],
      ['pommier', -21, 9.5], ['merisier', 9.5, 13.5, 'prune'], ['pommier', 15, 11.8], ['merisier', 22, 9.8], ['pommier', 5.5, 15.5],
    ];
    const sources = [];
    fruitiers.forEach(([nom, x, z, fr], i) => {
      const id = 'arbre' + i;
      planter(nom, i % 2, x, z, 0.9 + alea() * 0.25, alea() * TAU, id);
      const fruit = fr || (nom === 'pommier' ? 'pomme' : 'merise');
      sources.push({ id, type: fruit === 'prune' ? 'prunier' : nom, nom: { pomme: 'Le pommier sauvage', merise: 'Le merisier', prune: 'Le prunier' }[fruit], fruit, pos: { x, y: hauteurSol(x, z), z }, arbre: true });
      obstacles.push({ x, z, r: 0.45 });
    });
    // arbres lointains devant (cadre), hors de l'axe de la caméra
    for (let i = 0; i < 9; i++) { const x = -32 + i * 8 + (alea() - 0.5) * 3; if (Math.abs(x) < 9) continue; planter(alea() < 0.5 ? 'chenelisiere' : 'merisier', i % 2, x, 19 + alea() * 8, 0.8 + alea() * 0.3, alea() * TAU); }

    const arbresMaillages = {}; // id → { mesh, index } pour secouer
    const fruitsArbres = []; // positions monde des fruits, par source
    for (const cle in instancesArbres) {
      const [nom, variante] = cle.split('|');
      const M = modele(nom, variante), liste = instancesArbres[cle];
      const ib = ombres(new THREE.InstancedMesh(M.bois, matEcorce, liste.length));
      const ifl = ombres(new THREE.InstancedMesh(M.feuilles, matFeuilles, liste.length));
      const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
      const ids = [];
      liste.forEach((a, k) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a.r); sc.setScalar(a.s); ps.set(a.x, a.y - 0.05, a.z);
        mm.compose(ps, q, sc); ib.setMatrixAt(k, mm); ifl.setMatrixAt(k, mm);
        ids.push(a.id || null);
        if (a.id) {
          arbresMaillages[a.id] = { bois: ib, feuilles: ifl, k, base: mm.clone(), secousse: 0 };
          const src = sources.find((s) => s.id === a.id);
          if (src) {
            const fr = M.fruits.map((f) => new THREE.Vector3(...f).applyMatrix4(mm));
            fruitsArbres.push({ src, fr });
            src.fruitsArbre = fr.length;
          }
        }
      });
      ib.userData.sources = ids; ifl.userData.sources = ids;
      ib.name = 'arbres-' + nom; ifl.name = 'feuillage-' + nom;
      racine.add(ib, ifl);
    }
    // fruits sur les arbres (une seule instanciation, couleur par instance)
    const geoFruit = new THREE.IcosahedronGeometry(1, 1);
    const matFruit = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0 });
    {
      const tot = fruitsArbres.reduce((n, f) => n + f.fr.length, 0);
      const im = ombres(new THREE.InstancedMesh(geoFruit, matFruit, Math.max(1, tot)), true, false);
      const mm = new THREE.Matrix4(), col = new THREE.Color();
      let k = 0;
      for (const { src, fr } of fruitsArbres) for (const p of fr) {
        const r = src.fruit === 'pomme' ? 0.085 : src.fruit === 'prune' ? 0.06 : 0.045;
        mm.makeScale(r, r * 0.95, r); mm.setPosition(p.x, p.y, p.z); im.setMatrixAt(k, mm);
        col.set(src.fruit === 'pomme' ? (alea() < 0.5 ? '#c8462e' : '#d99a3a') : src.fruit === 'prune' ? (alea() < 0.6 ? '#4a2a5a' : '#6a3a6e') : (alea() < 0.6 ? '#8e1424' : '#b0202a'));
        im.setColorAt(k, col); k++;
      }
      im.name = 'fruits-arbres'; racine.add(im);
    }

    // ---------------------------------------------------------------- racines : dans la coupe, sur le talus, pont, marches
    {
      const P = Paquet();
      // racines qui pendent dans la face coupée et les chambres
      for (let i = 0; i < 70; i++) {
        const x = (alea() * 2 - 1) * (XC - 0.5), hT = hautCoupe(x), L = 0.4 + alea() * (alea() < 0.3 ? 2.2 : 1.0);
        const z0 = ZC - PROF * (0.1 + alea() * 0.85);
        const pts = [];
        let px = x, py = hT + 0.1, pz = Math.min(z0, ZC - profondeur(x, hT - 0.4) + 0.05);
        for (let k = 0; k <= 6; k++) {
          pts.push([px, py, Math.min(pz, ZC - profondeur(px, py) - 0.02 + 0.03)]);
          px += (alea() - 0.5) * 0.12; py -= L / 6; if (py < 0.1) break;
        }
        if (pts.length > 2) tube(P, pts, pts.map((_, k) => 0.035 * (1 - k / pts.length) + 0.006), 4, [0.85, 0.75, 0.62], true);
      }
      // grosses racines du chêne : l'une forme un rebord autour de la bauge
      for (let k = 0; k < 3; k++) {
        const a = -0.9 + k * 0.9;
        const fin = [BAUGE.x + Math.sin(a) * (BAUGE.r + 0.45), 0.02, BAUGE.z - Math.cos(a) * (BAUGE.r + 0.4)];
        const pts = courbe([CHENE.x + Math.sin(a) * 0.4, 0.5, CHENE.z + 0.2], [CHENE.x + Math.sin(a) * 1.2, 0.45, CHENE.z + 0.9], fin, 10);
        tube(P, pts, pts.map((_, i) => 0.2 * (1 - i / 12) + 0.04), 7, [1, 1, 1], true);
      }
      racine.add(ombres(new THREE.Mesh(P.geometrie(THREE), matRacine)));
    }
    // pont de racines au-dessus du ruisseau (x ≈ 11) et racine creuse (tunnel) à gauche du talus, marches à droite
    const xPont = 11, zP0 = lit(xPont) - largeur(xPont) - 0.7, zP1 = lit(xPont) + largeur(xPont) + 0.7;
    const pontCourbe = (f) => ({ x: xPont + Math.sin(f * Math.PI) * 0.25, y: mix(hauteurSol(xPont, zP0), hauteurSol(xPont, zP1), f) + Math.sin(f * Math.PI) * 0.85 + 0.12, z: mix(zP0, zP1, f) });
    const xTun = -23.2, xMar = 23.2;
    const tunnelCourbe = (f) => { // de la lisière (haut) au pied du talus, le long de la peau
      const u = mix(0.02, 1.08, f), hT = hautCoupe(xTun);
      return { x: xTun + Math.sin(f * Math.PI) * 0.6, y: Math.max(0, hT * (1 - u)) + 0.25, z: ZC + PEAU * Math.pow(Math.min(u, 1), 1.3) + (u > 1 ? (u - 1) * 6 : 0) + 0.35 - (f < 0.1 ? (0.1 - f) * 18 : 0) };
    };
    const marchesCourbe = (f) => { const u = mix(0.0, 1.06, f), hT = hautCoupe(xMar); return { x: xMar, y: Math.max(0, hT * (1 - u)) + 0.08, z: ZC + PEAU * Math.pow(Math.min(u, 1), 1.3) + (u > 1 ? (u - 1) * 5 : 0) + 0.12 - (f < 0.08 ? (0.08 - f) * 22 : 0) }; };
    {
      const P = Paquet();
      for (let b = 0; b < 4; b++) { // brins entrelacés
        const pts = [];
        for (let k = 0; k <= 24; k++) { const f = k / 24, p = pontCourbe(f), a = f * 9 + b * TAU / 4; pts.push([p.x + Math.cos(a) * 0.13, p.y - 0.12 + Math.sin(a) * 0.08, p.z]); }
        pts.unshift([pts[0][0] - 0.2, pts[0][1] - 0.4, pts[0][2] - 0.8]); pts.push([pts[pts.length - 1][0] + 0.2, pts[pts.length - 1][1] - 0.4, pts[pts.length - 1][2] + 0.8]);
        tube(P, pts, pts.map((_, k) => 0.11 + 0.05 * Math.sin(k * 0.7 + b)), 6, [1, 1, 1], true);
      }
      // racine creuse : tube ouvert (on voit les créatures passer par les fentes)
      const tp = [], tr = [];
      for (let k = 0; k <= 30; k++) { const p = tunnelCourbe(k / 30); tp.push([p.x, p.y, p.z]); tr.push(0.42 + 0.06 * Math.sin(k * 0.9)); }
      tube(P, tp, tr, 9, [0.95, 0.9, 0.85], false);
      // marches de racines
      for (let k = 0; k < 9; k++) {
        const p = marchesCourbe((k + 0.5) / 9);
        tube(P, [[p.x - 0.75, p.y - 0.05, p.z], [p.x, p.y + 0.03, p.z + 0.08], [p.x + 0.75, p.y - 0.05, p.z]], [0.13, 0.15, 0.12], 6, [1, 1, 1], true);
      }
      const m = ombres(new THREE.Mesh(P.geometrie(THREE), matRacine.clone()));
      m.material.side = THREE.DoubleSide; m.name = 'racines-passages';
      racine.add(m);
    }

    // ---------------------------------------------------------------- pierres (gué, berges, cailloux pris dans la coupe)
    const geoPierres = [caillou(THREE, 1.3), caillou(THREE, 4.7), caillou(THREE, 8.1, 2, 0.8)];
    const pierres = [[], [], []];
    const poser = (x, y, z, sx, sy, sz, r) => pierres[Math.floor(alea() * 3)].push([x, y, z, sx, sy, sz, r]);
    const gue = [];
    { // pierres de gué
      const xg = -3.2, z0 = lit(xg) - largeur(xg) - 0.3, z1 = lit(xg) + largeur(xg) + 0.3;
      for (let k = 0; k < 5; k++) { const f = (k + 0.5) / 5, z = mix(z0, z1, f), x = xg + Math.sin(k * 1.7) * 0.25; poser(x, NIVEAU_EAU + 0.02, z, 0.36, 0.3, 0.32, alea() * TAU); gue.push({ x, y: NIVEAU_EAU + 0.2, z }); }
    }
    for (let i = 0; i < 70; i++) { // berges et lit
      const x = (alea() * 2 - 1) * XM, side = alea() < 0.5 ? -1 : 1, z = lit(x) + side * (largeur(x) + 0.1 + alea() * 0.9);
      const s = 0.12 + alea() * 0.35; poser(x, hauteurSol(x, z) - s * 0.25, z, s, s * 0.7, s * 0.85, alea() * TAU);
    }
    for (let i = 0; i < 26; i++) { // dans la prairie
      const x = (alea() * 2 - 1) * 30, z = ZC + PEAU + 1 + alea() * 24;
      if (Math.abs(z - lit(x)) < largeur(x) + 1.2 || Math.hypot(x - BAUGE.x, z - BAUGE.z) < 3) continue;
      const s = 0.15 + alea() * 0.5; poser(x, hauteurSol(x, z) - s * 0.3, z, s, s * 0.6, s * 0.8, alea() * TAU);
    }
    pierres.push([], [], []); pierres[3].coupe = pierres[4].coupe = pierres[5].coupe = true; geoPierres.push(...geoPierres);
    for (let i = 0; i < 70; i++) { // sous-sol : cailloux et galets de la roche mère
      const x = (alea() * 2 - 1) * (XM - 1), y = YB + 0.15 + alea() * 4.3 * Math.sqrt(alea());
      const s = 0.07 + alea() * alea() * (y < -1.5 ? 0.4 : 0.22); pierres[3 + Math.floor(alea() * 3)].push([x, y, ZC + 0.01, s, s * 0.8, s * 0.6, alea() * TAU]);
    }
    for (let i = 0; i < 55; i++) { // cailloux pris dans la face coupée
      const x = (alea() * 2 - 1) * (XC - 0.3), y = 0.15 + alea() * (hautCoupe(x) - 0.4);
      if (profondeur(x, y) > 0.01 || champ(x, y) < 0.15) continue;
      const s = 0.06 + alea() * alea() * 0.2; pierres[3 + Math.floor(alea() * 3)].push([x, y, ZC + 0.01, s, s * 0.8, s * 0.6, alea() * TAU]);
    }
    // rochers sur le plateau
    for (let i = 0; i < 10; i++) { const x = (alea() * 2 - 1) * 30, z = ZC - 2.5 - alea() * 8, s = 0.4 + alea() * 0.6; poser(x, hautPlateau(x, z) - s * 0.3, z, s, s * 0.7, s, alea() * TAU); }
    const matCaillou = new THREE.MeshStandardMaterial({ map: T.galets.carte, normalMap: T.galets.normale, roughness: 0.8, vertexColors: true });
    pierres.forEach((liste, i) => {
      if (!liste.length) return;
      const im = ombres(new THREE.InstancedMesh(geoPierres[i], liste.coupe ? matCaillou : matRoche, liste.length));
      const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      liste.forEach((p, k) => { e.set((alea() - 0.5) * 0.3, p[6], (alea() - 0.5) * 0.3); q.setFromEuler(e); mm.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(p[3], p[4], p[5])); im.setMatrixAt(k, mm); });
      im.name = 'pierres'; racine.add(im);
    });

    // ---------------------------------------------------------------- végétation basse instanciée
    const qualiteVeg = (RF.qualiteDecor || 1);
    const geoTouffe = (() => { // deux cartes croisées, base au sol
      const P = Paquet();
      for (let k = 0; k < 2; k++) {
        const a = k * Math.PI / 2, cx = Math.cos(a) * 0.5, cz = Math.sin(a) * 0.5, b = P.p.length / 3;
        P.sommet(-cx, 0, -cz, 0, 1, 0, 0, 0); P.sommet(cx, 0, cz, 0, 1, 0, 0.25, 0); P.sommet(cx, 1, cz, 0, 1, 0, 0.25, 1); P.sommet(-cx, 1, -cz, 0, 1, 0, 0, 1);
        P.tri(b, b + 1, b + 2); P.tri(b, b + 2, b + 3);
      }
      return P.geometrie(THREE);
    })();
    const vegetation = (nom, nb, mat, tirage) => {
      const liste = [];
      for (let i = 0; i < nb * 3 && liste.length < nb; i++) { const p = tirage(); if (p) liste.push(p); }
      if (!liste.length) return null;
      // une géométrie par colonne d'atlas : on décale les uv par instance via 4 maillages
      // un seul maillage instancié par groupe : la colonne de l'atlas passe par l'attribut aCol
      const g = geoTouffe.clone(), aCol = new Float32Array(liste.length);
      const im = new THREE.InstancedMesh(g, mat, liste.length);
      const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), col3 = new THREE.Color();
      liste.forEach((p, k) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.r);
        if (p.incl) q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), p.incl));
        mm.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.l, p.h, p.l)); im.setMatrixAt(k, mm);
        col3.setRGB(p.t[0], p.t[1], p.t[2]); im.setColorAt(k, col3); aCol[k] = p.col;
      });
      g.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 1));
      im.receiveShadow = true; im.castShadow = false; im.name = nom;
      racine.add(im);
      return im;
    };
    const teinte = (sec) => { const v = 0.6 + alea() * 0.3; return sec ? [v * 1.1, v, v * 0.75] : [v * 0.95, v, v * 0.85]; };
    // prairie et clairière
    vegetation('herbes', Math.round(9000 * qualiteVeg), matTouffes, () => {
      const x = (alea() * 2 - 1) * XM, z = ZC + PEAU + 0.2 + Math.pow(alea(), 0.8) * (ZF - ZC - PEAU);
      const dz = Math.abs(z - lit(x)), w = largeur(x);
      if (dz < w * 0.85) return null;
      if (Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r * 1.15) return null;
      if (surSentier(x, z) < 0.45 + alea() * 0.3) return null;
      if (Math.abs(x - 4.6) < 0.9 && z > lit(4.6) - w - 2 && z < lit(4.6)) return null;
      const rive = dz < w + 0.9;
      // herbe rase (plus basse qu'un petit) sur la place, autour de la bauge, le long des chemins et devant les terriers ;
      // herbe haute seulement au bord du ruisseau, au loin et en lisière
      const place = Math.abs(x) < 22 && z < lit(x) - w - 0.8;
      const pres = surSentier(x, z) < 1.6 || Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r + 2.5 || z < ZC + PEAU + 2;
      const loin = Math.abs(x) > 22 || z > 15;
      const h = rive ? 0.5 * (0.6 + alea() * 0.8) : place || pres ? 0.07 + alea() * 0.07 : loin ? 0.3 * (0.7 + alea() * 0.8) : 0.12 + alea() * 0.1;
      const fleur = !rive && !(place && pres) && alea() < 0.09;
      return { x, y: hauteurSol(x, z) - 0.02, z, r: alea() * TAU, l: h * (fleur ? 0.9 : 1.2), h, col: fleur ? 2 + (alea() < 0.5 ? 1 : 0) : (alea() < 0.5 ? 0 : 1), t: teinte(alea() < 0.15) };
    });
    // talus (se dissolvent avec la peau)
    vegetation('herbes-talus', Math.round(2600 * qualiteVeg), matTouffesPeau, () => {
      const x = (alea() * 2 - 1) * XM, v = alea(), hT = hautCoupe(x);
      let pres = false; for (const xe of entreesBas) if (Math.abs(x - xe) < 0.75 && v > 0.75) pres = true;
      if (pres) return null;
      const y = hT * (1 - v), z = ZC + PEAU * Math.pow(v, 1.3) + 0.04;
      const h = 0.25 + alea() * 0.35;
      return { x, y, z, r: alea() * TAU, l: h * 1.2, h, incl: -0.3 * (1 - v), col: alea() < 0.06 ? 2 : (alea() < 0.5 ? 0 : 1), t: teinte(alea() < 0.2) };
    });
    // plateau
    vegetation('herbes-plateau', Math.round(2600 * qualiteVeg), matTouffes, () => {
      const x = (alea() * 2 - 1) * XM, z = ZC - 0.15 - Math.pow(alea(), 1.5) * 13;
      if (Math.abs(z - (ZC - 1.9)) < 0.35) return null;
      const h = 0.3 + alea() * 0.4;
      return { x, y: hautPlateau(x, z) - 0.02, z, r: alea() * TAU, l: h * 1.2, h, col: alea() < 0.05 ? 3 : (alea() < 0.5 ? 0 : 1), t: teinte(alea() < 0.25) };
    });
    // litière des chambres (brins secs couchés)
    vegetation('litiere', Math.round(900 * qualiteVeg), matPaille, () => {
      const c = cellules[Math.floor(alea() * cellules.length)];
      const pet = alea() < 0.3;
      const x = pet ? c.x0 + c.s * 2.15 + (alea() - 0.5) * 0.9 : c.x0 + (alea() * 2 - 1) * (c.hw - 0.25);
      const z = ZC - 0.2 - alea() * (PROF - 0.35);
      const h = 0.1 + alea() * 0.08;
      return { x, y: c.yF - 0.03, z, r: alea() * TAU, l: 0.45, h, col: Math.floor(alea() * 4), t: teinte(false) };
    });
    // joncs au bord de l'eau
    vegetation('joncs', Math.round(700 * qualiteVeg), matTouffes, () => {
      const x = (alea() * 2 - 1) * XM, side = alea() < 0.5 ? -1 : 1, z = lit(x) + side * (largeur(x) * (0.7 + alea() * 0.5));
      const h = 0.7 + alea() * 0.7;
      return { x, y: hauteurSol(x, z), z, r: alea() * TAU, l: 0.45, h, col: alea() < 0.5 ? 0 : 1, t: [0.75, 0.95, 0.7] };
    });

    // ---------------------------------------------------------------- buissons de mûres et champignons (sources)
    const matBuisson = matFeuilles;
    const buissons = [[-11.5, 4.6], [12.6, 5.0], [-20, 1.6], [19.8, 1.8]];
    {
      const P = Paquet(), PB = Paquet(), baies = [];
      buissons.forEach(([bx, bz], i) => {
        const y0 = hauteurSol(bx, bz);
        for (let k = 0; k < 34; k++) {
          const a = alea() * TAU, rr = Math.sqrt(alea()) * 1.1, h = alea() * 0.9;
          const cx = bx + Math.cos(a) * rr, cz = bz + Math.sin(a) * rr * 0.8, cy = y0 + 0.25 + h * (1 - rr * 0.5);
          carte(P, cx, cy, cz, 0.75, alea, [bx, y0, bz], 3);
          if (alea() < 0.55) baies.push([cx + (alea() - 0.5) * 0.3, cy - 0.1, cz + (alea() - 0.5) * 0.3]);
        }
        for (let k = 0; k < 6; k++) { const a = alea() * TAU; tube(PB, courbe([bx, y0, bz], [bx + Math.cos(a) * 0.6, y0 + 1.1, bz + Math.sin(a) * 0.6], [bx + Math.cos(a) * 1.2, y0 + 0.3, bz + Math.sin(a) * 1.0], 6), new Array(7).fill(0.02), 3, [0.6, 0.4, 0.35], true); }
        sources.push({ id: 'ronce' + i, type: 'ronce', nom: 'Le roncier', fruit: 'mure', pos: { x: bx, y: y0, z: bz }, buisson: true, rayon: 1.1 });
        obstacles.push({ x: bx, z: bz, r: 1.0 });
      });
      const mf = ombres(new THREE.Mesh(P.geometrie(THREE), matBuisson)); mf.name = 'ronciers'; racine.add(mf);
      racine.add(new THREE.Mesh(PB.geometrie(THREE), matRacine));
      const im = ombres(new THREE.InstancedMesh(geoFruit, matFruit, baies.length), true, false);
      const mm = new THREE.Matrix4(), col = new THREE.Color('#2a0d22');
      baies.forEach((b, k) => { mm.makeScale(0.05, 0.05, 0.05); mm.setPosition(b[0], b[1], b[2]); im.setMatrixAt(k, mm); im.setColorAt(k, col); });
      racine.add(im);

    }
    const matChapeau = new THREE.MeshStandardMaterial({ map: T.champi.carte, normalMap: T.champi.normale, roughness: 0.7 });
    const matPied = new THREE.MeshStandardMaterial({ color: 0xe9dfcc, roughness: 0.8 });
    const champignon = (x, z, s, id) => {
      const g = new THREE.Group(); g.position.set(x, hauteurSol(x, z), z); g.scale.setScalar(s);
      const pied = ombres(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.7, 14, 3), matPied)); pied.position.y = 0.35;
      const cg = new THREE.SphereGeometry(0.55, 28, 12, 0, TAU, 0, Math.PI * 0.5); cg.scale(1, 0.55, 1);
      const chap = ombres(new THREE.Mesh(cg, matChapeau)); chap.position.y = 0.66;
      const lamelle = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), new THREE.MeshStandardMaterial({ color: 0xcdb79a, roughness: 0.9 }));
      lamelle.rotation.x = Math.PI / 2; lamelle.position.y = 0.661;
      g.add(pied, chap, lamelle); racine.add(g);
      if (id) g.userData.source = id;
      return { g, chap };
    };
    { // petits champignons au pied du chêne et des souches : un seul maillage (chapeau, pied, lamelles fusionnés)
      const pg = new THREE.CylinderGeometry(0.16, 0.22, 0.7, 10, 1); pg.translate(0, 0.35, 0);
      const cg = new THREE.SphereGeometry(0.55, 18, 8, 0, TAU, 0, Math.PI * 0.5); cg.scale(1, 0.55, 1); cg.translate(0, 0.66, 0);
      const teint = (g, r, v, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = v; c[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.toNonIndexed ? g : g; };
      const P = Paquet();
      const ajouterGeo = (g, m4, rgb) => {
        const gi = g.index ? g.toNonIndexed() : g; gi.applyMatrix4(m4); const p = gi.attributes.position, n = gi.attributes.normal, uv = gi.attributes.uv;
        for (let i = 0; i < p.count; i += 3) { const a = P.sommet(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), uv.getX(i), uv.getY(i), ...rgb), b = P.sommet(p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1), n.getX(i + 1), n.getY(i + 1), n.getZ(i + 1), uv.getX(i + 1), uv.getY(i + 1), ...rgb), c = P.sommet(p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2), n.getX(i + 2), n.getY(i + 2), n.getZ(i + 2), uv.getX(i + 2), uv.getY(i + 2), ...rgb); P.tri(a, b, c); }
      };
      const Pc = Paquet(); const PcAdd = (g, m4) => { const gi = g.toNonIndexed(); gi.applyMatrix4(m4); const p = gi.attributes.position, n = gi.attributes.normal, uv = gi.attributes.uv; for (let i = 0; i < p.count; i += 3) { const ids = [0, 1, 2].map((q) => Pc.sommet(p.getX(i + q), p.getY(i + q), p.getZ(i + q), n.getX(i + q), n.getY(i + q), n.getZ(i + q), uv.getX(i + q), uv.getY(i + q))); Pc.tri(...ids); } };
      [[1.7, 0.2], [2.2, 0.6], [-1.8, 0.45], [-14.8, 2.4], [16.3, 2.2], [1.95, 0.05], [-9.6, 1.9]].forEach(([x, z]) => {
        const sc = 0.22 + alea() * 0.16, m4 = new THREE.Matrix4().compose(new THREE.Vector3(x, hauteurSol(x, z) - 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((alea() - 0.5) * 0.2, alea() * TAU, (alea() - 0.5) * 0.2)), new THREE.Vector3(sc, sc, sc));
        ajouterGeo(pg, m4, [0.91, 0.87, 0.8]); PcAdd(cg, m4);
      });
      racine.add(ombres(new THREE.Mesh(P.geometrie(THREE), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }))));
      racine.add(ombres(new THREE.Mesh(Pc.geometrie(THREE), new THREE.MeshStandardMaterial({ map: T.champi.carte, normalMap: T.champi.normale, roughness: 0.7, side: THREE.DoubleSide }))));
    }

    // ---------------------------------------------------------------- bauge
    let bauge;
    if (KIT && KIT.creerBauge) {
      const yFond = hauteurSol(BAUGE.x, BAUGE.z);
      bauge = KIT.creerBauge({ centre: { x: BAUGE.x, y: yFond, z: BAUGE.z }, rayon: BAUGE.r, profondeur: 0.42, capacite: 40, types: ['pomme', 'merise', 'mure', 'prune', 'pomme'], hauteur: hauteurSol, places: 90 });
      bauge.groupe.userData.bauge = true;
      racine.add(bauge.groupe);
    } else {
      const B = { x: BAUGE.x, z: BAUGE.z }, yFond = hauteurSol(B.x, B.z);
      const groupe = new THREE.Group(); groupe.name = 'bauge'; groupe.position.set(B.x, 0, B.z);
      const matPuree = new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.35, metalness: 0 });
      const disque = new THREE.Mesh(new THREE.CircleGeometry(BAUGE.r * 0.92, 40), matPuree);
      disque.rotation.x = -Math.PI / 2; disque.position.y = yFond + 0.03; disque.receiveShadow = true;
      groupe.add(disque);
      const N = 64, fr = new THREE.InstancedMesh(geoFruit, matFruit, N);
      fr.castShadow = true; fr.count = 0;
      const tas = [], col = new THREE.Color(), palette = ['#c8462e', '#d99a3a', '#8e1424', '#2a0d22', '#b0202a', '#e0b24a'];
      for (let k = 0; k < N; k++) {
        const a = k * 2.39996, rr = Math.sqrt((k + 0.5) / N) * BAUGE.r * 0.78;
        const hTas = (1 - rr / BAUGE.r) * 0.5;
        const t = palette[Math.floor(alea() * palette.length)], s = t === '#2a0d22' ? 0.06 : t === '#8e1424' || t === '#b0202a' ? 0.055 : 0.09;
        tas.push({ x: Math.cos(a) * rr, y: yFond + 0.07 + hTas * (k / N) * 0.8 + s, z: Math.sin(a) * rr, s, r: alea() * TAU });
        col.set(t); fr.setColorAt(k, col);
      }
      groupe.add(fr); racine.add(groupe);
      let kRemp = 0, kEcr = 0;
      const maj = () => {
        const n = Math.round(clamp(kRemp) * N);
        const mm = new THREE.Matrix4(), q = new THREE.Quaternion();
        for (let k = 0; k < n; k++) {
          const t = tas[k], ec = clamp(kEcr * 1.6 - (k / N) * 0.6);
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.r);
          mm.compose(new THREE.Vector3(t.x, mix(t.y, yFond + 0.06, ec), t.z), q, new THREE.Vector3(t.s * (1 + ec * 0.8), t.s * (1 - ec * 0.85), t.s * (1 + ec * 0.8)));
          fr.setMatrixAt(k, mm);
        }
        fr.count = n; fr.instanceMatrix.needsUpdate = true;
        // purée : la surface monte et prend la couleur des fruits
        disque.position.y = yFond + 0.03 + kEcr * 0.16 * clamp(kRemp + 0.3);
        matPuree.color.set(0x5a3a26).lerp(new THREE.Color(0x9a2d2a), clamp(kEcr * 1.2));
        matPuree.roughness = mix(0.45, 0.15, kEcr);
      };
      bauge = {
        centre: { x: B.x, y: yFond, z: B.z }, rayon: BAUGE.r,
        remplir(k) { kRemp = clamp(k); maj(); },
        ecraser(k) { kEcr = clamp(k); maj(); },
        maillage: groupe,
      };
      groupe.userData.bauge = true;
    }

    // ---------------------------------------------------------------- agrès naturels
    obstacles.push({ x: CHENE.x, z: CHENE.z, r: 0.75 });
    const agres = [];
    // ancres : [x, y, z, role] ; etat : valeurs pilotées par l'esprit (sinon mouvement de repos)
    const ajouterAgres = (id, type, nom, ancres, objet, animer, famille, etat) => {
      if (objet) objet.traverse((o) => { o.userData.agres = id; });
      const an = ancres.map((a) => (Array.isArray(a) ? { x: a[0], y: a[1], z: a[2], role: a[3] } : a));
      const ag = { id, type, nom, famille, ancres: an, etat: etat || {}, objet, animer: animer || (() => {}) };
      agres.push(ag); return ag;
    };
    const R = (p, role) => ({ x: p.x, y: p.y, z: p.z, role });
    const surSol = (x, z, dy = 0) => ({ x, y: hauteurSol(x, z) + dy, z });
    // liane du vieux chêne (balançoire)
    {
      const haut = new THREE.Vector3(2.7, 4.2, 1.05), L = 3.55;
      const g = new THREE.Group(); g.position.copy(haut);
      const P = Paquet();
      const pts = []; for (let k = 0; k <= 16; k++) pts.push([Math.sin(k * 1.3) * 0.02, -k / 16 * L, Math.cos(k * 1.1) * 0.02]);
      tube(P, pts, pts.map(() => 0.035), 5, [0.75, 0.85, 0.6], true);
      // boucle de liane (assise) et feuilles de lierre
      const boucle = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU; boucle.push([Math.cos(a) * 0.22, -L + Math.sin(a) * 0.08 - 0.05, Math.sin(a) * 0.22]); }
      tube(P, boucle, boucle.map(() => 0.05), 5, [0.75, 0.85, 0.6], false);
      const Pf = Paquet(); for (let k = 0; k < 14; k++) carte(Pf, (alea() - 0.5) * 0.15, -alea() * L * 0.9, (alea() - 0.5) * 0.15, 0.35, alea, [0, -L / 2, 0], 3);
      g.add(ombres(new THREE.Mesh(P.geometrie(THREE), matRacine)), ombres(new THREE.Mesh(Pf.geometrie(THREE), matFeuilles)));
      racine.add(g);
      // branche porteuse
      const Pb = Paquet(); tube(Pb, courbe([0.4, 4.6, 0.95], [1.6, 4.4, 1.0], [3.2, 4.25, 1.1], 8), new Array(9).fill(0).map((_, i) => 0.16 - i * 0.012), 7, [1, 1, 1], true);
      racine.add(ombres(new THREE.Mesh(Pb.geometrie(THREE), matEcorce)));
      ajouterAgres('liane', 'balancoire', 'La liane du vieux chêne', [[haut.x, haut.y, haut.z, 'accroche'], [haut.x, haut.y - L + 0.05, haut.z, 'siege'], R(surSol(haut.x, haut.z + 1.2), 'devant')], g, (t, e) => {
        const ang = e && e.angle !== undefined && e.actif !== false && e.angle !== null ? e.angle : 0.06 * Math.sin(t * 1.1);
        g.rotation.z = ang; g.rotation.x = 0.03 * Math.sin(t * 0.8);
      }, 'balance', { angle: null });
    }
    // tronc creux couché (tunnel)
    {
      const x = -6.6, z = 2.4, y = hauteurSol(x, z);
      const P = Paquet(), pts = [];
      for (let k = 0; k <= 10; k++) pts.push([x - 1.6 + k * 0.32, y + 0.42 + Math.sin(k * 0.6) * 0.03, z + Math.sin(k * 0.4) * 0.08]);
      tube(P, pts, pts.map((_, k) => 0.48 - k * 0.006), 14, [1, 1, 1], false);
      const ext = ombres(new THREE.Mesh(P.geometrie(THREE), matEcorce));
      const intr = new THREE.Mesh(P.geometrie(THREE), new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 1, side: THREE.BackSide, map: T.terre.carte }));
      intr.scale.setScalar(1);
      const g = new THREE.Group(); g.add(ext, intr);
      // cernes aux extrémités
      for (const e of [0, 10]) { const r = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.5, 20), new THREE.MeshStandardMaterial({ color: 0xa88760, roughness: 0.9, side: THREE.DoubleSide })); r.position.set(pts[e][0], pts[e][1], pts[e][2]); r.rotation.y = Math.PI / 2; g.add(r); }
      racine.add(g);
      ajouterAgres('tronc', 'tunnel', 'Le tronc creux', [R(surSol(x - 2.0, z), 'entree'), R(surSol(x + 2.0, z), 'sortie')], g, null, 'tunnel');
      obstacles.push({ x: x - 0.8, z, r: 0.55 }, { x: x + 0.8, z, r: 0.55 });
    }
    // branche posée sur une pierre (bascule)
    {
      const x = 6.6, z = 2.1, y = hauteurSol(x, z);
      poserUnique(x, y + 0.15, z, 0.38, 0.32, 0.34);
      const g = new THREE.Group(); g.position.set(x, y + 0.5, z);
      const P = Paquet(); tube(P, courbe([-1.7, 0, 0.05], [0, 0.06, -0.08], [1.7, 0, 0.1], 10), new Array(11).fill(0).map((_, i) => 0.11 - Math.abs(i - 5) * 0.004), 7, [1, 1, 1], true);
      g.add(ombres(new THREE.Mesh(P.geometrie(THREE), matEcorce)));
      racine.add(g);
      ajouterAgres('bascule', 'bascule', 'La branche qui bascule', [[x - 1.5, y + 0.6, z, 'boutA'], [x + 1.5, y + 0.6, z, 'boutB'], [x, y + 0.5, z, 'pivot']], g, (t, e) => {
        // inclinaison −1 : bout A en bas
        g.rotation.z = (e && Number.isFinite(e.inclinaison) ? e.inclinaison : 0.8) * 0.27;
      }, 'bascule', { inclinaison: 0.8 });
      obstacles.push({ x, z, r: 0.45 });
    }
    function poserUnique(x, y, z, sx, sy, sz) {
      const m = ombres(new THREE.Mesh(geoPierres[0], matRoche)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); racine.add(m); return m;
    }
    // souche plate (guet)
    {
      const x = -10.4, z = 1.3, y = hauteurSol(x, z);
      const g = new THREE.Group(); g.position.set(x, y, z);
      const P = Paquet(); tube(P, [[0, 0, 0], [0, 0.35, 0], [0, 0.72, 0]], [0.62, 0.55, 0.53], 16, [1, 1, 1], false);
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + 0.3; tube(P, courbe([Math.cos(a) * 0.35, 0.3, Math.sin(a) * 0.35], [Math.cos(a) * 0.8, 0.12, Math.sin(a) * 0.8], [Math.cos(a) * 1.1, -0.1, Math.sin(a) * 1.1], 5), [0.18, 0.15, 0.12, 0.09, 0.06, 0.03], 6, [1, 1, 1], true); }
      g.add(ombres(new THREE.Mesh(P.geometrie(THREE), matEcorce)));
      const cernes = texCanvas(THREE, 'cernes', 256, (c, W) => { c.fillStyle = '#b8936a'; c.fillRect(0, 0, W, W); for (let r = 4; r < W / 2; r += 4 + Math.random() * 3) { c.strokeStyle = `rgba(90,60,35,${0.25 + Math.random() * 0.3})`; c.lineWidth = 1.5; c.beginPath(); c.arc(W / 2 + 3, W / 2 - 2, r, 0, TAU); c.stroke(); } c.strokeStyle = 'rgba(60,40,25,0.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2, W / 2); c.lineTo(W * 0.9, W * 0.3); c.stroke(); });
      const dessus = ombres(new THREE.Mesh(new THREE.CircleGeometry(0.53, 24), new THREE.MeshStandardMaterial({ map: cernes, roughness: 0.85 })), false, true);
      dessus.rotation.x = -Math.PI / 2; dessus.position.y = 0.721; g.add(dessus);
      racine.add(g);
      ajouterAgres('souche', 'guet', 'La souche du guetteur', [[x, y + 0.73, z, 'bout'], R(surSol(x, z + 1.0), 'pied')], g, null, 'guet');
      obstacles.push({ x, z, r: 0.75 });
    }
    // champignon géant (rebond)
    let geant;
    {
      const x = 9.6, z = 3.9;
      geant = champignon(x, z, 1.55, null);
      obstacles.push({ x, z, r: 0.45 });
      ajouterAgres('champignon', 'rebond', 'Le grand champignon', [[x, hauteurSol(x, z) + 1.55 * 0.94, z, 'chapeau'], R(surSol(x, z + 1.3), 'pied')], geant.g, (t, e) => {
        const ec = e && Number.isFinite(e.ecrase) ? e.ecrase : 0;
        geant.chap.scale.set(1 + ec * 0.12, 1 - ec * 0.3, 1 + ec * 0.12);
      }, 'rebond', { ecrase: 0 });
    }
    // tas de feuilles mortes
    {
      const x = 13.8, z = 2.2, y = hauteurSol(x, z);
      const feuillesMortes = texCanvas(THREE, 'feuilles-mortes', 512, (c, W) => {
        const r = RF.PCG ? RF.PCG(55).suivant : Math.random;
        for (let i = 0; i < 160; i++) {
          const fx = r() * W, fy = r() * W, t = 14 + r() * 18, a = r() * TAU, cc = [[176, 98, 40], [150, 70, 30], [196, 140, 60], [120, 72, 38]][Math.floor(r() * 4)];
          c.save(); c.translate(fx, fy); c.rotate(a); c.fillStyle = `rgb(${cc})`; c.beginPath(); c.moveTo(0, 0);
          for (let k = 0; k <= 10; k++) { const f = k / 10, w = t * 0.35 * Math.sin(f * Math.PI) * (1 + 0.3 * Math.sin(f * 28)); c.lineTo(f * t * 1.5, -w); }
          for (let k = 10; k >= 0; k--) { const f = k / 10, w = t * 0.35 * Math.sin(f * Math.PI) * (1 + 0.3 * Math.sin(f * 28 + 1)); c.lineTo(f * t * 1.5, w); }
          c.fill(); c.restore();
        }
      });
      const matFM = new THREE.MeshStandardMaterial({ map: feuillesMortes, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 });
      matFM.alphaToCoverage = true;
      const P = Paquet();
      for (let k = 0; k < 90; k++) {
        const a = alea() * TAU, rr = Math.sqrt(alea()) * 1.05, hh = (1 - rr / 1.1) * 0.6 * alea() + 0.03;
        const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr * 0.85, b = P.p.length / 3, s = 0.28 + alea() * 0.2, r0 = alea() * TAU;
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.sommet(cx + (Math.cos(r0) * i - Math.sin(r0) * j) * s, hh + (alea() - 0.5) * 0.05, cz + (Math.sin(r0) * i + Math.cos(r0) * j) * s, 0, 1, 0, (i + 1) / 2, (j + 1) / 2);
        P.tri(b, b + 2, b + 1); P.tri(b, b + 3, b + 2);
      }
      const m = ombres(new THREE.Mesh(P.geometrie(THREE), matFM)); m.position.set(x, y, z);
      racine.add(m);
      ajouterAgres('feuilles', 'plongeon', 'Le tas de feuilles', [[x, y + 0.4, z, 'centre'], R(surSol(x - 1.6, z + 0.4), 'elan')], m, (t, e) => { const ec = e && Number.isFinite(e.ecrase) ? e.ecrase : 0; m.scale.set(1 + ec * 0.15, 1 - ec * 0.5, 1 + ec * 0.15); }, 'plonge', { ecrase: 0 });
    }
    // glissière d'argile (au bord du ruisseau)
    {
      const x = 4.6, zr = lit(x) - largeur(x);
      ajouterAgres('glissiere', 'glissade', "La glissière d'argile", [R(surSol(x, zr - 1.9, 0.02), 'haut'), R(surSol(x, zr + 0.1, 0.02), 'bas')], null, null, 'glisse', { glisse: 0 });
    }
    // pierres de gué
    ajouterAgres('gue', 'gue', 'Les pierres du gué', gue.map((p) => R(p, 'pierre')), null, null, 'sautille');
    // nénuphar qui tourne (mare)
    {
      const x = -9.5, z = lit(x) + 0.2;
      const nenu = texCanvas(THREE, 'nenuphar', 256, (c, W) => {
        const g = c.createRadialGradient(W / 2, W / 2, 5, W / 2, W / 2, W / 2); g.addColorStop(0, '#4f7a2c'); g.addColorStop(1, '#2f5a22');
        c.fillStyle = g; c.beginPath(); c.moveTo(W / 2, W / 2); c.arc(W / 2, W / 2, W / 2 - 2, 0.25, TAU - 0.05); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(160,190,90,0.5)'; c.lineWidth = 2; for (let k = 0; k < 14; k++) { const a = 0.3 + k / 14 * (TAU - 0.4); c.beginPath(); c.moveTo(W / 2, W / 2); c.lineTo(W / 2 + Math.cos(a) * W * 0.47, W / 2 + Math.sin(a) * W * 0.47); c.stroke(); }
      });
      const matN = new THREE.MeshStandardMaterial({ map: nenu, alphaTest: 0.5, roughness: 0.4, side: THREE.DoubleSide });
      const g = new THREE.Group(); g.position.set(x, NIVEAU_EAU + 0.015, z);
      const feuille = new THREE.Mesh(new THREE.CircleGeometry(0.75, 32), matN); feuille.rotation.x = -Math.PI / 2; feuille.receiveShadow = true;
      g.add(feuille);
      for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), matN); p.rotation.x = -Math.PI / 2; p.rotation.z = k; p.position.set(Math.cos(k * 2.2) * 1.3, 0.003, Math.sin(k * 2.2) * 0.9); g.add(p); }
      // fleur
      const fl = new THREE.Group(); fl.position.set(0.35, 0.02, -0.2);
      const pet = new THREE.SphereGeometry(0.09, 10, 6); pet.scale(1, 0.4, 2.2);
      for (let k = 0; k < 10; k++) { const m = new THREE.Mesh(pet, new THREE.MeshStandardMaterial({ color: 0xf6e6ee, roughness: 0.6 })); m.rotation.y = k / 10 * TAU; m.rotation.x = 0.5; m.position.set(Math.sin(k / 10 * TAU) * 0.08, 0.04, Math.cos(k / 10 * TAU) * 0.08); fl.add(m); }
      g.add(fl); racine.add(g);
      let angN = 0, tN = 0;
      ajouterAgres('nenuphar', 'tourbillon', 'Le nénuphar qui tourne', [[x, NIVEAU_EAU + 0.05, z, 'centre'], R(surSol(x, lit(x) - largeur(x) - 0.5), 'bord')], g, (t, e) => {
        const dt = Math.min(0.1, Math.max(0, t - tN)); tN = t;
        angN += dt * (0.05 + 2.2 * (e && Number.isFinite(e.force) ? e.force : 0)); g.rotation.y = angN;
      }, 'tourne', { force: 0 });
    }
    // vesse-de-loup (balle qui souffle un petit nuage)
    {
      const x = 3.7, z = 5.0, y0 = hauteurSol(x, z);
      const g = new THREE.Group(); g.position.set(x, y0, z);
      const sg = new THREE.SphereGeometry(0.32, 28, 18); const pp = sg.attributes.position;
      for (let i = 0; i < pp.count; i++) { const yy = pp.getY(i); const k = 1 + 0.04 * (bruit(pp.getX(i) * 12, pp.getZ(i) * 12 + yy * 9, 600) - 0.5); pp.setXYZ(i, pp.getX(i) * k, (yy < 0 ? yy * 0.7 : yy * 0.95) * k, pp.getZ(i) * k); }
      sg.computeVertexNormals();
      const balle = ombres(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: T.champi.carte, color: 0xf2ead8, roughness: 0.85, normalMap: T.champi.normale }))); balle.position.y = 0.24;
      g.add(balle);
      const nuage = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc8b78f, transparent: true, opacity: 0, roughness: 1, depthWrite: false }));
      nuage.position.y = 0.6; g.add(nuage); racine.add(g);
      ajouterAgres('vesse', 'ballon', 'La vesse-de-loup', [[x, y0 + 0.3, z, 'position']], g, (t, e) => {
        if (e && Number.isFinite(e.x)) { g.position.set(e.x, hauteurSol(e.x, e.z), e.z); balle.rotation.set(0, 0, -(e.angle || 0)); }
        const s = e && Number.isFinite(e.souffle) ? e.souffle : 0;
        nuage.material.opacity = 0.5 * s * (1 - s) * 4 * 0.5; nuage.scale.setScalar(0.5 + s * 2); nuage.position.y = 0.5 + s * 0.6;
        balle.scale.set(1 + s * 0.05, 1 - s * 0.15, 1 + s * 0.05);
      }, 'pousse', { x, z, angle: 0, souffle: 0 });
    }
    // pont de racines, racine-tunnel et marches : agrès de passage (déjà maillés)
    ajouterAgres('pont', 'pont', 'Le pont de racines', [R(pontCourbe(0), 'entree'), R(pontCourbe(0.5), 'sommet'), R(pontCourbe(1), 'sortie')], null, null, 'passage');
    ajouterAgres('racine-creuse', 'tunnel', 'La racine creuse', [R(tunnelCourbe(0), 'entree'), R(tunnelCourbe(1), 'sortie')], null, null, 'tunnel');
    ajouterAgres('marches', 'marches', 'Les marches de racines', [R(marchesCourbe(0), 'haut'), R(marchesCourbe(1), 'bas')], null, null, 'passage');

    // ---------------------------------------------------------------- litière au sol : objets détourés des planches de la Fourmilière
    // (feuilles mortes de chêne, de hêtre et d'érable, brindilles, écorce, pommes de pin, mousse, lichens, trèfle, pâquerettes…),
    // posés à plat sous les arbres, au bord des sentiers, au pied du talus et, plus clairsemés, dans la clairière. Un seul maillage
    // instancié (deux triangles par objet) et un atlas de 8 × 4 cases ; sans les planches, des feuilles dessinées (repli).
    {
      const PLF = RF.planchesFo, imgs = window.RF_IMAGES || {};
      // [planche, objet, zone] ; zones : a = sous les arbres, s = sentiers, o = clairière (ouvert), t = pied du talus
      const CHOIX = [
        ['litiere', 7, 'ast'], ['litiere', 8, 'ast'], ['litiere', 9, 'ast'], ['litiere', 18, 'at'], ['litiere', 10, 'as'],
        ['litiere', 0, 'st'], ['litiere', 1, 'ast'], ['litiere', 2, 'st'], ['litiere', 5, 'ast'], ['litiere', 6, 'as'],
        ['litiere', 15, 'ast'], ['litiere', 16, 'at'], ['litiere', 17, 's'], ['litiere', 22, 'at'], ['litiere', 23, 'a'], ['litiere', 24, 'at'],
        ['litiere', 20, 'so'], ['litiere', 21, 'so'],
        ['vegetation', 3, 'o'], ['vegetation', 4, 'o'], ['vegetation', 5, 'o'], ['vegetation', 10, 'o'], ['vegetation', 12, 'o'],
        ['vegetation', 14, 'ot'], ['vegetation', 15, 'at'], ['vegetation', 16, 'at'], ['vegetation', 17, 'at'], ['vegetation', 22, 'at'],
        ['vegetation', 26, 'ao'], ['vegetation', 27, 'at'], ['vegetation', 19, 'o'], ['vegetation', 20, 'so'],
      ];
      const NC = 8, NR = 4, CASE = 256;
      const cv = document.createElement('canvas'); cv.width = NC * CASE; cv.height = NR * CASE;
      const texL = new THREE.CanvasTexture(cv);
      texL.colorSpace = THREE.SRGBColorSpace; texL.anisotropy = 4; texL.generateMipmaps = true; texL.minFilter = THREE.LinearMipmapLinearFilter;
      const mmDe = (pl, k) => (PLF && PLF[pl] && PLF[pl].mm[k]) || 35;
      const dessinerCases = (planches) => {
        const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
        CHOIX.forEach(([pl, k], i) => {
          const im = planches[pl], r = PLF[pl].rects[k]; if (!im || !r) return;
          const sx = r[0] * im.width, sy = r[1] * im.height, sw = (r[2] - r[0]) * im.width, sh = (r[3] - r[1]) * im.height;
          const m = CASE * 0.06, k2 = Math.min((CASE - 2 * m) / sw, (CASE - 2 * m) / sh);
          const x0 = (i % NC) * CASE + (CASE - sw * k2) / 2, y0 = Math.floor(i / NC) * CASE + (CASE - sh * k2) / 2;
          c.drawImage(im, sx, sy, sw, sh, x0, y0, sw * k2, sh * k2);
        });
        texL.needsUpdate = true;
      };
      if (PLF && imgs['fo-planche-litiere'] && imgs['fo-planche-vegetation']) {
        const planches = {}; let n = 0;
        for (const pl of ['litiere', 'vegetation']) { const im = new Image(); im.onload = () => { planches[pl] = im; if (++n === 2) dessinerCases(planches); }; im.src = imgs['fo-planche-' + pl]; }
      } else {
        // repli : feuilles dessinées (la texture des feuilles mortes de l'agrès), une par case
        const fm = texCanvas(THREE, 'feuilles-mortes', 512, () => {}); const c = cv.getContext('2d');
        if (fm.image) for (let i = 0; i < NC * NR; i++) c.drawImage(fm.image, (i % NC) * CASE, Math.floor(i / NC) * CASE, CASE, CASE);
        texL.needsUpdate = true;
      }
      const mat = new THREE.MeshStandardMaterial({ map: texL, alphaTest: 0.5, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
      mat.alphaToCoverage = true;
      mat.onBeforeCompile = (sh) => {
        sh.vertexShader = 'attribute float aCase;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
          vMapUv = (vMapUv + vec2(mod(aCase, ${NC.toFixed(1)}), ${(NR - 1).toFixed(1)} - floor(aCase / ${NC.toFixed(1)}))) / vec2(${NC.toFixed(1)}, ${NR.toFixed(1)});`);
        // un peu de lumière traversante à contre-jour (feuilles minces), comme les touffes
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
            reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.9, 0.6) * directionalLights[0].color * pow(max(dot(-geometryViewDir, directionalLights[0].direction), 0.0), 3.0) * 0.12;
          #endif`);
      };
      mat.customProgramCacheKey = () => 'rfLitiereFo';
      const parZone = { a: [], s: [], o: [], t: [] };
      CHOIX.forEach(([, , z], i) => { for (const ch of z) parZone[ch].push(i); });
      const pos = [];
      const tirer = (zone) => parZone[zone][Math.floor(alea() * parZone[zone].length)];
      const autour = (x, z, r, n, zone) => { for (let k = 0; k < n; k++) { const a = alea() * TAU, d = Math.pow(alea(), 0.7) * r; pos.push([x + Math.cos(a) * d, z + Math.sin(a) * d, tirer(alea() < 0.85 ? zone : 'o')]); } };
      const q0 = (RF.qualiteDecor || 1);
      autour(CHENE.x, CHENE.z, 3.6, Math.round(150 * q0), 'a');
      for (const s0 of sources) if (s0.arbre) autour(s0.pos.x, s0.pos.z, 2.2, Math.round(40 * q0), 'a');
      for (let k = 0; k < Math.round(240 * q0); k++) { const sg = sentiers[Math.floor(alea() * sentiers.length)], i = Math.floor(alea() * (sg.length - 1)), f = alea(); const x = mix(sg[i][0], sg[i + 1][0], f) + (alea() - 0.5) * 1.9, z = mix(sg[i][1], sg[i + 1][1], f) + (alea() - 0.5) * 1.9; pos.push([x, z, tirer('s')]); }
      for (let k = 0; k < Math.round(140 * q0); k++) pos.push([(alea() * 2 - 1) * 24, ZC + PEAU + 0.25 + Math.pow(alea(), 1.6) * 1.6, tirer('t')]);
      for (let k = 0; k < Math.round(420 * q0); k++) { const x = (alea() * 2 - 1) * 26, z = ZC + PEAU + 1 + Math.pow(alea(), 1.3) * 18; pos.push([x, z, tirer(alea() < 0.3 ? 'a' : 'o')]); }
      const ok = pos.filter(([x, z]) => Math.abs(z - lit(x)) > largeur(x) + 0.25 && Math.hypot(x - BAUGE.x, z - BAUGE.z) > BAUGE.r + 0.15 && Math.abs(x) < XM && z < ZF);
      const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
      const aCase = new Float32Array(ok.length);
      const im = new THREE.InstancedMesh(g, mat, ok.length), mm = new THREE.Matrix4(), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), col = new THREE.Color();
      const AX_Y = new THREE.Vector3(0, 1, 0), AX_X = new THREE.Vector3(1, 0, 0);
      const K_MM = 0.0125;   // taille au sol : un millimètre de la planche → 1,25 cm du village (une feuille de chêne ≈ une petite créature)
      ok.forEach(([x, z, i], k) => {
        const [pl, ob] = CHOIX[i];
        const tl = mmDe(pl, ob) * K_MM * (pl === 'vegetation' ? 1.6 : 1) * (0.75 + alea() * 0.5), cote = tl / 0.88;   // l'objet occupe 88 % de sa case (carrée)
        q.setFromAxisAngle(AX_Y, alea() * TAU); qi.setFromAxisAngle(AX_X, (alea() - 0.5) * 0.12); q.multiply(qi);
        mm.compose(new THREE.Vector3(x, hauteurSol(x, z) + 0.014 + k * 0.00002, z), q, new THREE.Vector3(cote, 1, cote)); im.setMatrixAt(k, mm);
        const v = 0.82 + alea() * 0.26; col.setRGB(v, v * (0.97 + alea() * 0.05), v * 0.95); im.setColorAt(k, col);
        aCase[k] = i;
      });
      g.setAttribute('aCase', new THREE.InstancedBufferAttribute(aCase, 1));
      im.receiveShadow = true; im.castShadow = false; im.name = 'litiere-sol'; racine.add(im);
    }

    // ---------------------------------------------------------------- fruits portés et sources (cueillette)
    const fruits = KIT && KIT.creerFruits ? KIT.creerFruits({ max: 320 }) : null;
    if (fruits) { fruits.mesh.name = 'fruits'; racine.add(fruits.mesh); }
    for (const src of sources) {
      const { x, z } = src.pos, rr = src.buisson ? 1.45 : 0.95;
      src.cueillette = [];
      for (let q = 0; q < 4; q++) { const a = q / 4 * TAU + 0.5, cx = x + Math.cos(a) * rr, cz = z + Math.sin(a) * rr; if (Math.abs(cz - lit(cx)) < largeur(cx) + 0.3) continue; src.cueillette.push({ x: cx, y: hauteurSol(cx, cz), z: cz }); }
      if (!src.cueillette.length) src.cueillette.push({ x, y: hauteurSol(x, z + 1.2), z: z + 1.2 });
      src.max = src.buisson ? 8 : 6; src.stock = 0; src.au = []; src._t = 0; src._repousse = 12 + alea() * 14;
      // les fruits mûrs tombent au pied de l'arbre ; ceux du roncier restent sur le buisson
      src._tomber = () => {
        if (!fruits || src.au.length >= src.max) return false;
        let fx, fy, fz;
        if (src.buisson) { const a = alea() * TAU, d = alea() * 0.9; fx = x + Math.cos(a) * d; fz = z + Math.sin(a) * d * 0.8; fy = hauteurSol(x, z) + 0.35 + alea() * 0.55; }
        else { const a = alea() * TAU, d = 0.5 + alea() * 1.1; fx = x + Math.cos(a) * d; fz = z + Math.sin(a) * d; fy = hauteurSol(fx, fz) - 0.02; }
        const i = fruits.ajouter(src.fruit, fx, fy, fz, src.buisson ? 0.8 : 1); if (i < 0) return false;
        src.au.push(i); src.stock = src.au.length; return true;
      };
      src.cueillir = () => { const i = src.au.pop(); if (i === undefined) return null; fruits.retirer(i); src.stock = src.au.length; return src.fruit; };
      src.secouer = () => { let n = 0; for (let q = 0; q < 3; q++) if (src._tomber()) n++; const A = arbresMaillages[src.id]; if (A) A.secousse = 1.2; return n; };
      for (let q = 0; q < (src.buisson ? 5 : 3); q++) src._tomber();
    }

    // ---------------------------------------------------------------- graphe de déplacement
    const nav = KIT && KIT.creerGraphe ? KIT.creerGraphe() : grapheLocal();
    const P3 = (x, y, z) => ({ x, y, z });
    const pt = (x, y, z, genre, extra) => { const id = nav.point({ x, y, z }, genre); if (extra) Object.assign(nav.points[id], extra); return id; };
    const ptSol = (x, z, genre = 'sol', extra) => pt(x, hauteurSol(x, z), z, genre, extra);
    const echant = (fn, n = 18, f0 = 0, f1 = 1) => { const l = []; for (let k = 0; k <= n; k++) { const p = fn(mix(f0, f1, k / n)); l.push({ x: p.x, y: p.y, z: p.z }); } return l; };
    const lier = (a, b, style = 'walk', o) => nav.relier(a, b, style, o);
    const marcheSol = (a, b) => {
      const A = nav.points[a], B = nav.points[b], L = Math.hypot(B.x - A.x, B.z - A.z), n = Math.max(2, Math.ceil(L / 0.5)), ch = [];
      for (let i = 0; i <= n; i++) { const t = i / n, x = mix(A.x, B.x, t), z = mix(A.z, B.z, t); ch.push({ x, y: i === 0 ? A.y : i === n ? B.y : (z < ZC ? hautPlateau(x, z) : hauteurSol(x, z)), z }); } // sur la lisière : le dessus du talus
      return lier(a, b, 'walk', { chemin: ch });
    };
    // terriers : chambre, chambre des petits, réserve, galerie, seuil (porte)
    const cellulesPub = [];
    const pied = [], sortiesHautes = [];
    cellules.forEach((c, ci) => {
      const yF = c.yF;
      const cel = (x, y) => pt(x, y, ZN, 'cellule', { cellule: c.id });
      const ic = cel(c.x0, yF + 0.02), ip = cel(c.x0 + c.s * 2.15, yF + 0.02), ir = cel(c.reserve.x, c.reserve.y);
      lier(ic, ip, 'tube'); lier(ic, ir, 'tube');
      let porte;
      if (c.rangee === 0) {
        const g1 = cel(c.x0 - c.s * 1.0, yF + 0.0);
        porte = pt(c.xe, 0.02, ZC + 0.25, 'porte', { cellule: c.id });
        const devant = ptSol(c.xe, ZC + PEAU + 0.45, 'sol');
        lier(ic, g1, 'tube'); lier(g1, porte, 'tube', { chemin: [nav.points[g1], P3(c.xe, 0.02, ZN), nav.points[porte]] });
        lier(porte, devant, 'tube'); // sous la peau du talus
        pied.push(devant);
      } else {
        const g1 = cel(c.x0 + c.s * 0.6, yF + 1.2);
        porte = pt(c.xt, hautCoupe(c.xt) - 0.12, ZN, 'porte', { cellule: c.id });
        const dehors = pt(c.xt, hautPlateau(c.xt, ZC - 1.9), ZC - 1.9, 'sol');
        lier(ic, g1, 'tube'); lier(g1, porte, 'tube'); lier(porte, dehors, 'walk');
        sortiesHautes.push(dehors);
      }
      const places = [];
      for (let k = 0; k < 7; k++) { const f = k / 6; places.push({ x: c.x0 + (f - 0.5) * 2 * (c.hw - 0.38), y: yF + 0.02, z: ZN + (k % 2 ? 0.26 : -0.22) }); }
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
    const l0 = pt(xTun + 0.3, hautPlateau(xTun + 0.3, ZC - 1.9), ZC - 1.9, 'sol'), l1 = pt(xMar - 0.3, hautPlateau(xMar - 0.3, ZC - 1.9), ZC - 1.9, 'sol');
    const seqL = [l0, ...sortiesHautes, l1].sort((a, b) => nav.points[a].x - nav.points[b].x);
    for (let i = 0; i < seqL.length - 1; i++) marcheSol(seqL[i], seqL[i + 1]);
    const tunHaut = pt(tunnelCourbe(0).x, tunnelCourbe(0).y, tunnelCourbe(0).z, 'agres', { agres: 'racine-creuse' });
    const tunBas = ptSol(tunnelCourbe(1).x, tunnelCourbe(1).z, 'agres', { agres: 'racine-creuse' });
    marcheSol(l0, tunHaut); lier(tunHaut, tunBas, 'tube', { chemin: echant(tunnelCourbe, 24) });
    const marHaut = pt(marchesCourbe(0).x, marchesCourbe(0).y, marchesCourbe(0).z, 'agres', { agres: 'marches' });
    const marBas = ptSol(marchesCourbe(1).x, marchesCourbe(1).z, 'agres', { agres: 'marches' });
    marcheSol(l1, marHaut); lier(marHaut, marBas, 'steps', { chemin: echant(marchesCourbe, 18) });
    agres.find((a) => a.id === 'racine-creuse').ancres.forEach((an, k) => (an.nav = k ? tunBas : tunHaut));
    agres.find((a) => a.id === 'marches').ancres.forEach((an, k) => (an.nav = k ? marBas : marHaut));
    // pied du talus
    pied.push(tunBas, marBas, ptSol(-19, ZC + PEAU + 0.6), ptSol(19, ZC + PEAU + 0.6), ptSol(0, ZC + PEAU + 0.45));
    pied.sort((a, b) => nav.points[a].x - nav.points[b].x);
    for (let i = 0; i < pied.length - 1; i++) marcheSol(pied[i], pied[i + 1]);
    const ptsSol = [...pied];
    // bauge : couronne de points et le fond
    const pBauge = [];
    for (let q = 0; q < 8; q++) {
      const a = q / 8 * TAU + 0.2, x = BAUGE.x + Math.cos(a) * (BAUGE.r + 0.6), z = BAUGE.z + Math.sin(a) * (BAUGE.r + 0.6);
      if (Math.hypot(x - CHENE.x, z - CHENE.z) < 1.1) continue;
      const id = ptSol(x, z, 'bauge'); pBauge.push(id); ptsSol.push(id);
    }
    const pCentre = pt(BAUGE.x, hauteurSol(BAUGE.x, BAUGE.z) + 0.05, BAUGE.z, 'bauge', { dansBauge: true });
    pBauge.forEach((id, q) => { if (q % 2 === 0) lier(id, pCentre, 'walk'); });
    // clairière, prairie d'en face, route des voyageurs
    for (const [x, z] of [[-7, 4.0], [7.5, 3.6], [-13, 3.4], [13, 3.5], [-17, 4.6], [17, 4.8], [-3.5, 1.9], [3.5, 1.8], [-1.5, 5.6], [2, 5.8], [-8, 5.6], [8.5, 5.7], [-15.5, 6.5], [15.5, 6.8], [-11, 1.4], [11, 1.4]]) { if (Math.abs(z - lit(x)) < largeur(x) + 0.6) continue; ptsSol.push(ptSol(x, z)); }
    for (const [x, z] of [[-18, 11.5], [-12, 11.4], [-5, 11.8], [0, 11.6], [5.5, 12], [12, 11.4], [17.5, 13], [21, 11.8], [-3, 15], [9, 15.8], [-12, 15], [16, 15.6], [24, 14]]) { if (Math.abs(z - lit(x)) < largeur(x) + 0.6) continue; ptsSol.push(ptSol(x, z)); }
    const voyage = ptSol(29, 14.5, 'voyage'); ptsSol.push(voyage);
    // gué (petits sauts de pierre en pierre) et pont de racines
    const xg = -3.2, gueA = ptSol(xg, lit(xg) - largeur(xg) - 0.75), gueB = ptSol(xg, lit(xg) + largeur(xg) + 0.75);
    { let prec = gueA; const ag = agres.find((a) => a.id === 'gue');
      gue.forEach((p, k) => { const i = pt(p.x, p.y, p.z, 'agres', { agres: 'gue', role: 'pierre' }); ag.ancres[k].nav = i; lier(prec, i, 'saut'); prec = i; });
      lier(prec, gueB, 'saut'); }
    ptsSol.push(gueA, gueB);
    const pontA = ptSol(xPont, zP0 - 0.35, 'agres', { agres: 'pont' }), pontB = ptSol(xPont, zP1 + 0.35, 'agres', { agres: 'pont' });
    lier(pontA, pontB, 'walk', { chemin: [nav.points[pontA], ...echant(pontCourbe, 20, 0.02, 0.98), nav.points[pontB]] });
    { const ag = agres.find((a) => a.id === 'pont'); ag.ancres[0].nav = pontA; ag.ancres[2].nav = pontB; }
    ptsSol.push(pontA, pontB);
    // sources et agrès au sol
    for (const s of sources) { const c = s.cueillette[0]; const id = pt(c.x, c.y, c.z, 'source', { source: s.id }); s.point = id; s.nav = id; ptsSol.push(id); }
    const sansPoint = new Set(['gue', 'pont', 'racine-creuse', 'marches']);
    for (const a of agres) {
      if (sansPoint.has(a.id)) { a.point = a.ancres[0].nav ?? null; continue; }
      for (const an of a.ancres) {
        if (Math.abs(an.y - hauteurSol(an.x, an.z)) > 0.3 || ['pivot', 'accroche', 'sommet', 'chapeau', 'centre', 'siege', 'bout', 'position', 'boutA', 'boutB'].includes(an.role)) continue;
        if (a.id === 'glissiere' && an.role === 'bas') continue;
        const id = pt(an.x, an.y, an.z, 'agres', { agres: a.id, role: an.role }); an.nav = id; ptsSol.push(id);
        if (a.point === undefined) a.point = id;
      }
      if (a.point === undefined) { const an = a.ancres[0]; const id = ptSol(an.x + 0.9, an.z + 0.9, 'agres', { agres: a.id }); a.point = id; ptsSol.push(id); }
    }
    // la glissière : on ne fait que la descendre
    { const gl = agres.find((a) => a.id === 'glissiere'), h = gl.ancres[0], b = gl.ancres[1];
      const bas = ptSol(b.x + 0.5, b.z - 0.55, 'agres', { agres: 'glissiere', role: 'bas' }); b.nav = bas;
      lier(h.nav, bas, 'chute', { sens: 1, chemin: echant((f) => { const x = mix(h.x, b.x, f), z = mix(h.z, b.z, f); return { x, y: hauteurSol(x, z) + 0.02, z }; }, 10) });
      ptsSol.push(bas); }
    // liaisons au sol : voisins proches, sans traverser l'eau, la bauge ni les obstacles ; puis connexité
    const traverseEau = (A, B) => { for (let k = 0; k <= 14; k++) { const x = mix(A.x, B.x, k / 14), z = mix(A.z, B.z, k / 14); if (Math.abs(z - lit(x)) < largeur(x) + 0.2) return true; } return false; };
    const coupeObstacle = (A, B) => {
      for (const o of obstacles) { const vx = B.x - A.x, vz = B.z - A.z, L2 = vx * vx + vz * vz || 1, t = clamp(((o.x - A.x) * vx + (o.z - A.z) * vz) / L2); if (Math.hypot(A.x + vx * t - o.x, A.z + vz * t - o.z) < o.r * 0.9 && t > 0.05 && t < 0.95) return true; }
      for (let k = 1; k < 10; k++) { const x = mix(A.x, B.x, k / 10), z = mix(A.z, B.z, k / 10); if (Math.hypot(x - BAUGE.x, z - BAUGE.z) < BAUGE.r * 0.85) return true; }
      return false;
    };
    const deja = new Set(nav.aretes.map((e) => Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b)));
    const lierSol = (a, b) => { const k = Math.min(a, b) + ':' + Math.max(a, b); if (deja.has(k) || a === b) return false; deja.add(k); marcheSol(a, b); return true; };
    const uniq = [...new Set(ptsSol)];
    for (const a of uniq) {
      const A = nav.points[a];
      const proches = uniq.filter((b) => b !== a).map((b) => [b, Math.hypot(nav.points[b].x - A.x, nav.points[b].z - A.z)]).sort((p, q) => p[1] - q[1]);
      let n = 0;
      for (const [b, d] of proches) { if (d > 6.5 || n >= 4) break; const B = nav.points[b]; if (traverseEau(A, B) || coupeObstacle(A, B)) continue; lierSol(a, b); n++; }
    }
    { // connexité : chaque composante se relie à la principale par sa paire la plus proche (sans traverser l'eau)
      const comp = () => { const c = new Int32Array(nav.points.length).fill(-1); let k = 0; for (let s0 = 0; s0 < nav.points.length; s0++) { if (c[s0] >= 0) continue; const pile = [s0]; c[s0] = k; while (pile.length) { const u = pile.pop(); for (const e of nav.aretes) { const v = e.a === u ? e.b : e.b === u ? e.a : -1; if (v >= 0 && c[v] < 0) { c[v] = k; pile.push(v); } } } k++; } return c; };
      for (let it = 0; it < 16; it++) {
        const c = comp(), ref = c[pCentre]; const autres = uniq.filter((p) => c[p] !== ref); if (!autres.length) break;
        let best = null; for (const a of autres) for (const b of uniq) if (c[b] === ref) { const A = nav.points[a], B = nav.points[b]; if (traverseEau(A, B)) continue; const d = Math.hypot(A.x - B.x, A.z - B.z); if (!best || d < best[2]) best = [a, b, d]; }
        if (best) lierSol(best[0], best[1]); else break;
      }
    }

    // ---------------------------------------------------------------- creuser : la famille agrandit son terrier (niveau 0..4)
    function creuser(id, niveau) {
      const c = cellules.find((q) => q.id === id); if (!c) return;
      const k = clamp(Math.floor(niveau || 0), 0, 4); if (k <= (c.creuse || 0)) return; c.creuse = k;
      c.forme.hw = c.hwBase + 0.12 * k; c.forme.H = c.HBase + 0.05 * k;
      if (k >= 3 && !c.alcove) { c.alcove = { t: 'v', x: c.x0 - c.s * 0.25, y0: c.yF + c.HBase - 0.05, hw: 0.5, H: 0.5 }; formes.push(c.alcove); }
      majMur(c.x0 - 4.2, c.x0 + 4.2);
      const pub = c.pub; if (pub) {
        while (pub.places.length < 7 + k) { const n = pub.places.length; pub.places.push({ x: c.x0 + ((n % 2 ? 1 : -1) * (c.forme.hw - 0.3)), y: c.yF + 0.02, z: ZN + (n % 2 ? -0.1 : 0.12) }); }
        pub.capacite = pub.places.length + pub.petits.length; pub.rayon = c.forme.hw + 0.9;
      }
    }

    // ---------------------------------------------------------------- ciel et lumière du jour
    let ciel = null, ambiance;
    if (KIT && KIT.creerCiel && KIT.ambiances) {
      ciel = KIT.creerCiel({ image: 'rf-foret-ciel', imageNuit: 'rf-foret-nuit', horizonV: 0.73, hautV: 0.9 });
      racine.add(ciel.mesh);
      const table = KIT.ambiances([
        // nuit de clair de lune : bleutée mais lisible (on voit les créatures et les terriers)
        { h: 0.00, soleilCouleur: '#9fb4e6', soleilIntensite: 0.85, cielHaut: '#16244c', cielHorizon: '#33416a', cielBas: '#1c2a22', hemiIntensite: 0.6, brumeCouleur: '#26324e', brumeDensite: 0.006, expo: 1.35, nuit: 1, expoCiel: 0.65 },
        { h: 0.21, soleilCouleur: '#9fb4e6', soleilIntensite: 0.8, cielHaut: '#1a2852', cielHorizon: '#3a4670', cielBas: '#1e2a22', hemiIntensite: 0.58, brumeCouleur: '#2c3652', brumeDensite: 0.006, expo: 1.35, nuit: 0.9, expoCiel: 0.65 },
        { h: 0.27, soleilCouleur: '#ffb88a', soleilIntensite: 1.2, cielHaut: '#4a6a9c', cielHorizon: '#f0c4a4', cielBas: '#55663f', hemiIntensite: 0.55, brumeCouleur: '#cdbcae', brumeDensite: 0.006, expo: 1, nuit: 0.12, expoCiel: 0.9 },
        { h: 0.36, soleilCouleur: '#fff0dc', soleilIntensite: 2.6, cielHaut: '#4f86c6', cielHorizon: '#dbe7e8', cielBas: '#6c7e4c', hemiIntensite: 0.8, brumeCouleur: '#d0dcd8', brumeDensite: 0.004, expo: 0.95, nuit: 0, expoCiel: 1 },
        { h: 0.50, soleilCouleur: '#fff6e8', soleilIntensite: 3.0, cielHaut: '#4a86cc', cielHorizon: '#e2ecea', cielBas: '#748654', hemiIntensite: 0.85, brumeCouleur: '#d8e2dc', brumeDensite: 0.0035, expo: 0.9, nuit: 0, expoCiel: 1 },
        { h: 0.66, soleilCouleur: '#ffe8c0', soleilIntensite: 2.8, cielHaut: '#4a80c0', cielHorizon: '#ece2c8', cielBas: '#70804c', hemiIntensite: 0.8, brumeCouleur: '#e0dcc8', brumeDensite: 0.0038, expo: 0.92, nuit: 0, expoCiel: 1 },
        { h: 0.75, soleilCouleur: '#ffbe7a', soleilIntensite: 2.3, cielHaut: '#4a6ea2', cielHorizon: '#f2c79a', cielBas: '#66663f', hemiIntensite: 0.65, brumeCouleur: '#e0c0a0', brumeDensite: 0.0045, expo: 1, nuit: 0, expoCiel: 1 },
        { h: 0.81, soleilCouleur: '#ff9055', soleilIntensite: 1.3, cielHaut: '#334f86', cielHorizon: '#e89466', cielBas: '#4a4030', hemiIntensite: 0.45, brumeCouleur: '#b88468', brumeDensite: 0.005, expo: 1.05, nuit: 0.3, expoCiel: 0.85 },
        { h: 0.87, soleilCouleur: '#8e9cd2', soleilIntensite: 0.75, cielHaut: '#1a2550', cielHorizon: '#4a4a6e', cielBas: '#1e2820', hemiIntensite: 0.55, brumeCouleur: '#2e3450', brumeDensite: 0.006, expo: 1.3, nuit: 0.8, expoCiel: 0.65 },
      ]);
      const vS = new THREE.Vector3();
      ambiance = (h) => {
        const a = table(h), jour = (h - 0.25) / 0.55; // 0 lever (à gauche), 1 coucher (à droite) ; le soleil passe devant la coupe
        if (jour > -0.06 && jour < 1.06) { const ang = clamp(jour, 0, 1) * Math.PI; vS.set(-Math.cos(ang), Math.max(0.05, Math.sin(ang) * 1.1), 0.75 + 0.2 * Math.sin(ang)).normalize(); }
        else vS.set(-0.3, 0.8, 0.6).normalize(); // la lune
        a.soleilDir = vS.clone(); return a;
      };
    } else {
      // repli sans kit : dôme en dégradé
      const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { uH: { value: new THREE.Color('#86b4dc') }, uB: { value: new THREE.Color('#e2ece4') }, uNuit: U.uNuit },
        vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }',
        fragmentShader: `uniform vec3 uH, uB; uniform float uNuit; varying vec3 vD;
          void main(){ float h = clamp(vD.y, 0.0, 1.0); vec3 c = mix(uB, uH, pow(h, 0.55)); c = mix(c, vec3(0.03, 0.05, 0.12), uNuit); gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }));
      dome.renderOrder = -10; dome.frustumCulled = false; dome.name = 'ciel-dome'; racine.add(dome);
      ciel = { mesh: dome, regler(a) { if (a) U.uNuit.value = a.nuit; } };
      ambiance = (h) => {
        const j = clamp(Math.sin((h - 0.25) / 0.55 * Math.PI));
        return { soleilDir: new THREE.Vector3(-0.42, 0.62, 0.66).normalize(), soleilCouleur: new THREE.Color('#fff0d8'), soleilIntensite: 0.3 + 2.8 * j, cielHaut: new THREE.Color('#86b4dc'), cielHorizon: new THREE.Color('#e2ece4'), cielBas: new THREE.Color('#6f7a4a'), hemiIntensite: 0.3 + 0.8 * j, brumeCouleur: new THREE.Color('#d6e2da'), brumeDensite: 0.004, expo: 1, nuit: 1 - j };
      };
    }

    // ---------------------------------------------------------------- petites vies : papillons, lucioles
    const papillons = [];
    {
      const geoAile = new THREE.PlaneGeometry(0.16, 0.12); geoAile.translate(0.08, 0, 0);
      const couleurs = [0xf0c060, 0xf3f0e8, 0xe89a50, 0x9fb8e8];
      for (let i = 0; i < 8; i++) {
        const mat = new THREE.MeshStandardMaterial({ color: couleurs[i % 4], side: THREE.DoubleSide, roughness: 0.7 });
        const g = new THREE.Group(), ga = new THREE.Mesh(geoAile, mat), dr = new THREE.Mesh(geoAile, mat);
        dr.scale.x = -1; g.add(ga, dr); racine.add(g);
        papillons.push({ g, ga, dr, cx: (alea() * 2 - 1) * 16, cz: 2 + alea() * 12, ph: alea() * TAU, r: 1 + alea() * 2 });
      }
    }
    const lucioles = (() => {
      const n = 140, pos = new Float32Array(n * 3), base = [];
      for (let i = 0; i < n; i++) base.push(i < 40 ? [(alea() * 2 - 1) * 19, 0.3 + alea() * 4.2, ZC + 0.4 + alea() * 1.8, alea() * TAU] : [(alea() * 2 - 1) * 22, 0.4 + alea() * 2.4, 0.5 + alea() * 13, alea() * TAU]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff6b0, size: 0.16, map: texCanvas(THREE, 'luciole', 64, (c, W) => { const g = c.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2); g.addColorStop(0, 'rgba(255,255,220,1)'); g.addColorStop(0.25, 'rgba(255,240,150,0.8)'); g.addColorStop(1, 'rgba(255,220,100,0)'); c.fillStyle = g; c.fillRect(0, 0, W, W); }), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      m.frustumCulled = false; m.name = 'lucioles'; racine.add(m);
      return { m, base, pos };
    })();

    // ---------------------------------------------------------------- API
    const yPeau = (x, z) => { const u = Math.pow(clamp((z - ZC) / PEAU), 1 / 1.3); return hautCoupe(x) * (1 - u); };
    function hauteur(x, z) {
      if (z < ZC) return hautPlateau(x, z);
      if (z < ZC + PEAU) return Math.max(hauteurSol(x, z), yPeau(x, z)); // le talus (les galeries sont dessous)
      return hauteurSol(x, z);
    }
    // obstacles au sol : l'eau (sauf au gué et au pont), troncs, rochers
    for (let x = -XC - 4; x <= XC + 4; x += 0.9) { if (Math.abs(x - xg) < 0.9 || Math.abs(x - xPont) < 0.9) continue; obstacles.push({ x, z: lit(x), r: largeur(x) * 0.85 }); }
    let kCoupe = 0, temps = 0, ombresCoupees = false;
    const tAnim = { t: 0 };
    function animer(dt, t, h) {
      dt = Math.min(dt || 0, 0.1); temps = t ?? temps + dt;
      U.uTemps.value = temps;
      if (KIT && KIT.u) {
        KIT.u.temps.value = temps;
        if (!KIT.u.vent.value) KIT.u.vent.value = new THREE.Vector2(0.5, 0.2);
        const raf = 0.45 + 0.35 * Math.sin(temps * 0.23) + 0.2 * Math.sin(temps * 0.71); KIT.u.vent.value.set(0.55 * raf, 0.2 * raf);
        U.uVent.value = 0.6 + raf * 0.8;
      }
      // h : heure ∈ [0,1) (contrat du kit) ou { nuit, heure?, coupe, camera } (appel du rendu)
      let heure = typeof h === 'number' ? h : h && typeof h.heure === 'number' ? h.heure : (RF.monde && RF.monde.temps && typeof RF.monde.temps.heure === 'number' ? RF.monde.temps.heure : null);
      if (heure !== null) { const a = ambiance(heure); if (ciel) ciel.regler(a); U.uNuit.value = a.nuit; if (KIT && KIT.u) KIT.u.nuit.value = a.nuit; }
      if (h && typeof h === 'object' && Number.isFinite(h.nuit)) { U.uNuit.value = h.nuit; if (KIT && KIT.u) KIT.u.nuit.value = h.nuit; }
      if (bauge.animer) bauge.animer(dt);
      for (const ag of agres) ag.animer(temps, ag.etat);
      for (const s of sources) { if (!s._tomber) continue; s._t += dt; if (s._t > s._repousse) { s._t = 0; s._tomber(); } }
      for (const p of papillons) {
        const a = temps * 0.35 + p.ph;
        p.g.position.set(p.cx + Math.cos(a) * p.r, hauteurSol(p.cx, p.cz) + 0.6 + 0.3 * Math.sin(temps * 1.7 + p.ph), p.cz + Math.sin(a * 1.3) * p.r);
        p.g.rotation.y = -a; const b = Math.sin(temps * 16 + p.ph) * 1.1; p.ga.rotation.y = b; p.dr.rotation.y = -b;
        p.g.visible = U.uNuit.value < 0.5;
      }
      const n = U.uNuit.value;
      if (lueurGorge) lueurGorge.emissiveIntensity = n * 0.9;
      lucioles.m.material.opacity = n; lucioles.m.visible = n > 0.01;
      if (n > 0.01) {
        lucioles.base.forEach((b, i) => { lucioles.pos[i * 3] = b[0] + Math.sin(temps * 0.3 + b[3]) * 0.8; lucioles.pos[i * 3 + 1] = b[1] + Math.sin(temps * 0.7 + b[3] * 2) * 0.3; lucioles.pos[i * 3 + 2] = b[2] + Math.cos(temps * 0.25 + b[3]) * 0.8; });
        lucioles.m.geometry.attributes.position.needsUpdate = true;
      }
      for (const id in arbresMaillages) {
        const A = arbresMaillages[id];
        if (A.secousse <= 0) continue;
        A.secousse = Math.max(0, A.secousse - dt);
        const m = A.base.clone(); m.multiply(new THREE.Matrix4().makeRotationZ(Math.sin(temps * 30) * 0.03 * A.secousse));
        A.feuilles.setMatrixAt(A.k, m); A.feuilles.instanceMatrix.needsUpdate = true;
        A.bois.setMatrixAt(A.k, m); A.bois.instanceMatrix.needsUpdate = true;
      }
    }
    const decor = {
      racine, village: 'foret', nom: 'Le village des terriers',
      hauteur, bornes: { x0: -20, x1: 20, z0: ZC + PEAU + 0.5, z1: 13.5 }, obstacles,
      nav, cellules: cellulesPub, bauge, agres, sources, fruits,
      coupe(k) {
        kCoupe = clamp(k); U.uCoupe.value = kCoupe;
        // coupe ouverte : le houppier du vieux chêne ne fait plus d'ombre sur la face coupée
        // coupe ouverte : rien du décor ne porte d'ombre sur la face coupée (troncs, houppiers, agrès) ; la coupe reste lisible
        const ouverte = kCoupe >= 0.5;
        if (ouverte !== ombresCoupees) {
          ombresCoupees = ouverte;
          racine.traverse((o) => { if (!o.isMesh) return; if (o.userData.ombreOrig === undefined) o.userData.ombreOrig = o.castShadow; o.castShadow = ouverte ? false : o.userData.ombreOrig; });
        }
        // l'eau (transparente) apparaissait en trait sombre au ras de la coupe dans la vue Dedans : on la retire quand la coupe est ouverte
        const e = racine.getObjectByName('eau'); if (e) e.visible = kCoupe < 0.6;
      },
      plan: { z: ZC, x0: -XC, x1: XC, y0: 0, y1: 4.9 },
      cameras: {
        village: { position: { x: 0, y: 12, z: 30 }, cible: { x: 0, y: 1.6, z: 0 }, fov: 34 },
        coupe: { position: { x: 0, y: 2.6, z: 12 }, cible: { x: 0, y: 2.0, z: ZC }, fov: 30 },
        bauge: { position: { x: 0.5, y: 3.6, z: 10 }, cible: { x: 0, y: 0.3, z: BAUGE.z }, fov: 36 },
      },
      ombre: { centre: { x: 0, y: 2, z: 1 }, rayon: 24 },
      ambiance, ciel, animer, accent: '#6f8f4a',
      eau(x, z) { return Math.abs(z - lit(x)) < largeur(x) * 0.9 ? NIVEAU_EAU : null; },
      secouer(id) { const s = sources.find((q) => q.id === id); if (s && s.secouer) return s.secouer(); const A = arbresMaillages[id]; if (A) A.secousse = 1.2; return 0; },
      creuser,
      constantes: { ZC, ZN, PROF, PEAU, XC, NIVEAU_EAU },
      sol: '#7d9a52', paroi: '#6a4a32',
      mesures: { ms: 0, triangles: 0 },
      detruire() { racine.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); }); racine.removeFromParent(); },
    };
    {
      const a = ambiance(0.42), hex = (c) => '#' + c.getHexString();
      decor.lumiere = {
        soleil: hex(a.soleilCouleur), intensite: a.soleilIntensite, ciel: hex(a.cielHaut), sol: hex(a.cielBas),
        brume: { couleur: hex(a.brumeCouleur), densite: a.brumeDensite }, exposition: a.expo, direction: a.soleilDir.toArray(),
        lueurs: cellulesPub.map((c) => ({ x: c.centre.x, y: c.centre.y + 0.2, z: ZC - 0.35, portee: 3, couleur: '#ffb070' })),
      };
    }
    // ombres : les herbes et la paille n'en portent pas (le rendu lit userData.porteOmbre)
    racine.traverse((o) => { if (o.isMesh && !o.castShadow) o.userData.porteOmbre = false; });
    decor.coupe(0);
    for (const ag of agres) ag.animer(0, ag.etat);
    { const a = ambiance(0.42); if (ciel) ciel.regler(a); }
    animer(0, 0);
    let tri = 0; racine.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.index) tri += o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1); });
    decor.mesures = { ms: Math.round(performance.now() - t0), triangles: Math.round(tri) };
    return decor;
  }

  // Graphe minimal (même forme que KIT.creerGraphe) quand le kit est absent.
  function grapheLocal() {
    const G = { points: [], aretes: [] };
    G.point = (p, genre) => { const id = G.points.length; G.points.push({ x: p.x, y: p.y, z: p.z, id, genre: genre || 'sol' }); return id; };
    G.relier = (a, b, style, o) => {
      o = o || {}; const A = G.points[a], B = G.points[b], ch = o.chemin || [A, B].map((p) => ({ x: p.x, y: p.y, z: p.z }));
      let L = 0; const cum = [0]; for (let i = 1; i < ch.length; i++) { L += Math.hypot(ch[i].x - ch[i - 1].x, ch[i].y - ch[i - 1].y, ch[i].z - ch[i - 1].z); cum.push(L); }
      const courbe = (f) => { const d = clamp(f) * L; let i = 1; while (i < ch.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return { x: mix(ch[i - 1].x, ch[i].x, t), y: mix(ch[i - 1].y, ch[i].y, t), z: mix(ch[i - 1].z, ch[i].z, t) }; };
      const e = { id: G.aretes.length, a, b, i: a, j: b, style: style || 'walk', chemin: ch, longueur: Math.max(0.05, L), sens: o.sens || 0, courbe };
      G.aretes.push(e); return e;
    };
    G.voisins = (id) => G.aretes.filter((e) => e.a === id || (e.b === id && !e.sens)).map((e) => (e.a === id ? e.b : e.a));
    G.plusProche = (x, y, z, filtre) => { let best = -1, bd = Infinity; for (const p of G.points) { if (filtre && !filtre(p)) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2 + 2 * (p.y - y) ** 2; if (d < bd) { bd = d; best = p.id; } } return best; };
    G.chemin = (a, b) => {
      const n = G.points.length, D = new Float64Array(n).fill(Infinity), Pr = new Int32Array(n).fill(-1), vu = new Uint8Array(n); D[a] = 0;
      for (;;) { let u = -1, m = Infinity; for (let i = 0; i < n; i++) if (!vu[i] && D[i] < m) { m = D[i]; u = i; } if (u < 0 || u === b) break; vu[u] = 1;
        for (const e of G.aretes) { let v = -1; if (e.a === u) v = e.b; else if (e.b === u && !e.sens) v = e.a; if (v < 0) continue; const c = D[u] + e.longueur; if (c < D[v]) { D[v] = c; Pr[v] = u; } } }
      if (D[b] === Infinity) return null; const l = []; for (let v = b; v >= 0; v = Pr[v]) l.unshift(v); return l;
    };
    return G;
  }

  RF.decors.foret = { creer };
})();

/* Le refuge vivant — rf-kit-decor.js (agent D) : le kit commun des décors.
   Hasard à graine, bruits, textures procédurales provisoires (remplacées sans rien changer d'autre par les
   images générées dès que rf-images.js les fournit), matériaux triplanaires sur MeshStandardMaterial (même
   lumière, mêmes ombres que les créatures), maillage de champs de distance (surface nets), contours par
   marching squares, dalle de coupe à peau dissoute, bauge et fruits, eau, touffes instanciées, graphe de
   déplacement, ciel. v2 (en fin de fichier) : kit low poly, un seul matériau éclairé par sommet, toile peinte, fruits et bauge low poly.
   Script classique : RF.kit = KIT. Les fonctions prennent THREE dans KIT.THREE (posé par KIT.init) ou window.THREE.
   Méthodes publiées : bruit de gradient (Perlin 2002), bruit cellulaire (Worley 1996), surface nets (Gibson 1998),
   triplanaire à mélange de normales « whiteout » (Golus 2017), occlusion par marche dans un champ de distance
   (Quilez), ShapeUtils de three.js pour la triangulation (MIT). */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const KIT = {};
  const T = () => KIT.THREE || window.THREE;
  KIT.init = function (THREE) { if (THREE) KIT.THREE = THREE; return KIT; };
  // les décors sont écrits en générateurs (un « yield » entre deux petits travaux) : l'interface les avance par tranches ; ceci les déroule d'un coup
  KIT.derouler = (g) => { let s; do s = g.next(); while (!s.done); return s.value; };
  KIT.reglages = { tailleTexture: 384, anisotropie: 8 };
  // images générées : RF.images (rf-images.js) ou window.RF_IMAGES, { nom: 'data:image/…' } (nom sans extension)
  const IMG = (nom) => { const a = RF.images || {}, b = window.RF_IMAGES || {}; const v = a[nom] ?? b[nom] ?? a[nom + '.png'] ?? b[nom + '.png']; return typeof v === 'string' ? v : null; };
  KIT.image = IMG;

  // ═════════════════════════ hasard et bruits ═════════════════════════
  function hacher(t) { let x = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  // mulberry32 : rapide, 32 bits d'état, assez pour placer des cailloux
  function alea(graine) {
    let s = (typeof graine === 'number' ? graine : hacher(graine)) >>> 0;
    const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    f.entre = (a, b) => a + (b - a) * f();
    f.entier = (n) => Math.floor(f() * n);
    f.choix = (l) => l[Math.floor(f() * l.length)];
    f.signe = () => (f() < .5 ? -1 : 1);
    return f;
  }
  KIT.hacher = hacher; KIT.alea = alea;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  KIT.M = { clamp, mix, lisse };

  // bruit de gradient 3D (permutation fixe à graine 1 : le même partout, déterministe)
  const P = new Uint8Array(512);
  (function () { const r = alea(1); const p = []; for (let i = 0; i < 256; i++) p.push(i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; })();
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function grad3(h, x, y, z) { const u = (h & 15) < 8 ? x : y, v = (h & 15) < 4 ? y : ((h & 15) === 12 || (h & 15) === 14) ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
  function bruit3(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z; const xi = X & 255, yi = Y & 255, zi = Z & 255;
    const u = fade(x), v = fade(y), w = fade(z);
    const A = P[xi] + yi, AA = P[A] + zi, AB = P[A + 1] + zi, B = P[xi + 1] + yi, BA = P[B] + zi, BB = P[B + 1] + zi;
    return mix(mix(mix(grad3(P[AA], x, y, z), grad3(P[BA], x - 1, y, z), u), mix(grad3(P[AB], x, y - 1, z), grad3(P[BB], x - 1, y - 1, z), u), v),
      mix(mix(grad3(P[AA + 1], x, y, z - 1), grad3(P[BA + 1], x - 1, y, z - 1), u), mix(grad3(P[AB + 1], x, y - 1, z - 1), grad3(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  const bruit2 = (x, y) => bruit3(x, y, .5);
  function fbm2(x, y, oct = 4, gain = .5) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * bruit3(x, y, i * 7.31); n += a; a *= gain; x *= 2.03; y *= 2.03; } return s / n; }
  function fbm3(x, y, z, oct = 4, gain = .5) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * bruit3(x, y, z); n += a; a *= gain; x *= 2.03; y *= 2.03; z *= 2.03; } return s / n; }
  // cellules de Worley (non périodiques), pour la géométrie : renvoie [f1, f2]
  function worley2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y); let f1 = 9, f2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j; const h = P[(P[cx & 255] + cy) & 255], h2 = P[(h + 71) & 255];
      const dx = cx + h / 255 - x, dy = cy + h2 / 255 - y; const d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
    return [f1, f2];
  }
  Object.assign(KIT, { bruit2, bruit3, fbm2, fbm3, worley2 });

  // ═════════════════════════ textures procédurales (raccordables) ═════════════════════════
  // Un générateur reçoit (N, A) et remplit A.rgb (Float32Array N*N*3, linéaire 0..1, espace sRGB d'affichage)
  // et A.h (hauteur 0..1). A fournit des couches de bruit périodiques précalculées.
  function outilsTexture(N, graine) {
    const r = alea(graine);
    const A = { N, r, rgb: new Float32Array(N * N * 3), h: new Float32Array(N * N) };
    // bruit de gradient périodique (période entière px en cellules) en une couche N×N
    A.perlin = function (freq, oct = 4, gain = .5, g = 0) {
      const out = new Float32Array(N * N); let amp = 1, tot = 0;
      const fx = new Float32Array(N), ix0 = new Int32Array(N), ix1 = new Int32Array(N), ux = new Float32Array(N);
      for (let o = 0; o < oct; o++) {
        const f = freq << o; const rr = alea(hacher('p' + g + ':' + o + ':' + graine));
        const gx = new Float32Array(f * f), gy = new Float32Array(f * f); for (let i = 0; i < f * f; i++) { const a = rr() * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
        for (let i = 0; i < N; i++) { const x = i / N * f, xi = Math.floor(x); fx[i] = x - xi; ix0[i] = xi % f; ix1[i] = (xi + 1) % f; ux[i] = fade(fx[i]); }
        for (let j = 0; j < N; j++) {
          const y = j / N * f, yi = Math.floor(y), yf = y - yi, y0 = (yi % f) * f, y1 = ((yi + 1) % f) * f, v = fade(yf), row = j * N;
          for (let i = 0; i < N; i++) {
            const xf = fx[i], x0 = ix0[i], x1 = ix1[i], u = ux[i];
            const n00 = gx[y0 + x0] * xf + gy[y0 + x0] * yf, n10 = gx[y0 + x1] * (xf - 1) + gy[y0 + x1] * yf;
            const n01 = gx[y1 + x0] * xf + gy[y1 + x0] * (yf - 1), n11 = gx[y1 + x1] * (xf - 1) + gy[y1 + x1] * (yf - 1);
            const a = n00 + (n10 - n00) * u, b = n01 + (n11 - n01) * u;
            out[row + i] += amp * (a + (b - a) * v) * 1.42;
          }
        }
        tot += amp; amp *= gain;
      }
      for (let i = 0; i < out.length; i++) out[i] /= tot;
      return out;
    };
    // cellules de Worley périodiques : f1, f2 (en unités de cellule), identifiant de cellule (0..1)
    A.worley = function (cel, g = 0, jitter = 1) {
      const rr = alea(hacher('w' + g + ':' + graine));
      const pts = new Float32Array(cel * cel * 3);
      for (let i = 0; i < cel * cel; i++) { pts[i * 3] = .5 + (rr() - .5) * jitter; pts[i * 3 + 1] = .5 + (rr() - .5) * jitter; pts[i * 3 + 2] = rr(); }
      const f1 = new Float32Array(N * N), f2 = new Float32Array(N * N), id = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = i / N * cel, y = j / N * cel, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, k1 = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          const cx = xi + a, cy = yi + b, wx = ((cx % cel) + cel) % cel, wy = ((cy % cel) + cel) % cel, q = (wy * cel + wx) * 3;
          const dx = cx + pts[q] - x, dy = cy + pts[q + 1] - y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < d1) { d2 = d1; d1 = d; k1 = pts[q + 2]; } else if (d < d2) d2 = d;
        }
        const k = j * N + i; f1[k] = d1; f2[k] = d2; id[k] = k1;
      }
      return { f1, f2, id };
    };
    A.mettre = function (k, rr, gg, bb, hh) { A.rgb[k * 3] = rr; A.rgb[k * 3 + 1] = gg; A.rgb[k * 3 + 2] = bb; if (hh !== undefined) A.h[k] = hh; };
    A.hex = function (h) { const c = parseInt(h.replace('#', ''), 16); return [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]; };
    // traits à la plume sur un canevas 2D raccordable (fibres, brins) : dessin(ctx) reçoit le contexte, répété en 3×3
    A.dessiner = function (dessin) {
      const cv = document.createElement('canvas'); cv.width = cv.height = N; const ctx = cv.getContext('2d');
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { ctx.save(); ctx.translate(ox * N, oy * N); dessin(ctx, alea(hacher('d' + graine))); ctx.restore(); }
      return ctx.getImageData(0, 0, N, N).data;
    };
    return A;
  }
  const generateurs = {};
  KIT.enregistrerGenerateur = function (nom, fn, options) { generateurs[nom] = { fn, options: options || {} }; };
  KIT.generateurs = generateurs;

  // hauteur → carte de normales (Sobel, raccordable), force = pente
  function normalesDepuis(h, N, force) {
    const out = new Uint8ClampedArray(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const im = (i - 1 + N) % N, ip = (i + 1) % N, jm = (j - 1 + N) % N, jp = (j + 1) % N;
      const tl = h[jm * N + im], t = h[jm * N + i], tr = h[jm * N + ip], l = h[j * N + im], r = h[j * N + ip], bl = h[jp * N + im], b = h[jp * N + i], br = h[jp * N + ip];
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl), dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * force, ny = dy * force, nz = 1; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
      const k = (j * N + i) * 4; out[k] = (nx * .5 + .5) * 255; out[k + 1] = (ny * .5 + .5) * 255; out[k + 2] = (nz * .5 + .5) * 255; out[k + 3] = 255;
    }
    return out;
  }
  function canevas(N, data) { const cv = document.createElement('canvas'); cv.width = cv.height = N; const ctx = cv.getContext('2d'); const im = ctx.createImageData(N, N); im.data.set(data); ctx.putImageData(im, 0, 0); return cv; }

  const cacheTex = {};
  // KIT.texture(nom) → { couleur, normale, nom, image: bool } ; les textures sont partagées et se mettent à jour seules
  KIT.texture = function (nom, opts) {
    if (cacheTex[nom]) return cacheTex[nom];
    const THREE = T(); opts = opts || {};
    const gen = generateurs[nom]; const go = Object.assign({}, gen ? gen.options : {}, opts);
    const N = go.taille || KIT.reglages.tailleTexture;
    const couleur = new THREE.CanvasTexture(document.createElement('canvas'));
    const normale = new THREE.CanvasTexture(document.createElement('canvas'));
    for (const t of [couleur, normale]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = KIT.reglages.anisotropie; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; }
    couleur.colorSpace = THREE.SRGBColorSpace; normale.colorSpace = THREE.NoColorSpace;
    const ent = { nom, couleur, normale, image: false, moyenne: [0.6, 0.5, 0.4] };
    cacheTex[nom] = ent;
    // changement de taille d'image : on libère d'abord la texture côté carte graphique (stockage immuable en WebGL 2)
    const poser = (cvC, cvN) => { couleur.dispose(); couleur.image = cvC; couleur.needsUpdate = true; if (cvN) { normale.dispose(); normale.image = cvN; normale.needsUpdate = true; } };
    const src = IMG(nom);
    // procédural tout de suite (ou un aplat le temps du décodage de l'image)
    if (gen && !src) {
      const A = outilsTexture(N, hacher(nom));
      gen.fn(N, A);
      const d = new Uint8ClampedArray(N * N * 4); let mr = 0, mg = 0, mb = 0;
      for (let k = 0; k < N * N; k++) { d[k * 4] = A.rgb[k * 3] * 255; d[k * 4 + 1] = A.rgb[k * 3 + 1] * 255; d[k * 4 + 2] = A.rgb[k * 3 + 2] * 255; d[k * 4 + 3] = go.alpha ? A.alpha[k] * 255 : 255; mr += A.rgb[k * 3]; mg += A.rgb[k * 3 + 1]; mb += A.rgb[k * 3 + 2]; }
      ent.moyenne = [mr / N / N, mg / N / N, mb / N / N];
      poser(canevas(N, d), canevas(N, normalesDepuis(A.h, N, go.relief || 2.5)));
    } else {
      const c = go.aplat || '#b08060'; const cv = document.createElement('canvas'); cv.width = cv.height = 4; const ctx = cv.getContext('2d'); ctx.fillStyle = c; ctx.fillRect(0, 0, 4, 4);
      const cn = document.createElement('canvas'); cn.width = cn.height = 4; const cx2 = cn.getContext('2d'); cx2.fillStyle = '#8080ff'; cx2.fillRect(0, 0, 4, 4);
      poser(cv, cn);
    }
    if (src) KIT.chargerImage(src, go).then((r) => { if (!r) return; ent.image = true; ent.moyenne = r.moyenne; poser(r.couleur, r.normale); }).catch(() => {});
    return ent;
  };
  KIT.textureExiste = (nom) => !!(generateurs[nom] || IMG(nom));

  // Image générée → raccord refait sur les bords, éclairage aplati, normales déduites de la luminance.
  // options : raccord ('xy' | 'x' | false), aplatir (bool), relief, taille (côté de sortie), detourer (fond blanc → alpha)
  KIT.chargerImage = function (src, go) {
    go = go || {};
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        try {
          const W = go.taille || Math.min(1024, img.width), H = go.raccord === 'x' || go.panorama ? Math.round(W * img.height / img.width) : W;
          const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d');
          ctx.drawImage(img, 0, 0, W, H);
          let im = ctx.getImageData(0, 0, W, H); let d = im.data;
          if (go.detourer) {
            for (let k = 0; k < W * H; k++) { const r = d[k * 4], g = d[k * 4 + 1], b = d[k * 4 + 2]; const m = Math.min(r, g, b), s = Math.max(r, g, b) - m; const blanc = clamp((m - 200) / 45) * clamp(1 - s / 40); d[k * 4 + 3] = (1 - blanc) * 255; }
          }
          if (go.aplatir !== false && !go.detourer && !go.panorama) d = aplatirLumiere(d, W, H);
          const rac = go.raccord === undefined ? 'xy' : go.raccord;
          if (rac) d = raccorder(d, W, H, rac);
          im = new ImageData(d, W, H); ctx.putImageData(im, 0, 0);
          let mr = 0, mg = 0, mb = 0; const h = new Float32Array(W * H);
          for (let k = 0; k < W * H; k++) { mr += d[k * 4]; mg += d[k * 4 + 1]; mb += d[k * 4 + 2]; h[k] = (d[k * 4] * .3 + d[k * 4 + 1] * .55 + d[k * 4 + 2] * .15) / 255; }
          const moyenne = [mr / W / H / 255, mg / W / H / 255, mb / W / H / 255];
          let cvN = null;
          if (W === H && !go.detourer && !go.panorama) { const hb = flou(h, W, 1); cvN = canevas(W, normalesDepuis(hb, W, go.relief || 2.5)); }
          res({ couleur: cv, normale: cvN, moyenne });
        } catch (e) { console.warn('[RF kit] image', e); res(null); }
      };
      img.onerror = () => res(null);
      img.src = src;
    });
  };
  function flou(h, N, r) { // boîte séparable raccordable
    const a = new Float32Array(N * N), b = new Float32Array(N * N), n = 2 * r + 1;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += h[j * N + ((i + k + N) % N)]; a[j * N + i] = s / n; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += a[((j + k + N) % N) * N + i]; b[j * N + i] = s / n; }
    return b;
  }
  // divise par la luminance très floue (retire les dégradés d'éclairage de la photo), garde la moyenne
  function aplatirLumiere(d, W, H) {
    const g = 16, gw = Math.ceil(W / g), gh = Math.ceil(H / g), L = new Float32Array(gw * gh), C = new Float32Array(gw * gh);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, q = Math.floor(y / g) * gw + Math.floor(x / g); L[q] += d[k] * .3 + d[k + 1] * .55 + d[k + 2] * .15; C[q]++; }
    let moy = 0; for (let q = 0; q < L.length; q++) { L[q] /= C[q]; moy += L[q]; } moy /= L.length;
    // lissage de la grille
    const L2 = new Float32Array(L.length);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let s = 0, n = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const xx = (x + a + gw) % gw, yy = (y + b + gh) % gh; s += L[yy * gw + xx]; n++; } L2[y * gw + x] = s / n; }
    const out = new Uint8ClampedArray(d.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const fx = x / g - .5, fy = y / g - .5, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const s = (xx, yy) => L2[(((yy % gh) + gh) % gh) * gw + (((xx % gw) + gw) % gw)];
      const l = mix(mix(s(x0, y0), s(x0 + 1, y0), tx), mix(s(x0, y0 + 1), s(x0 + 1, y0 + 1), tx), ty);
      const f = clamp(moy / Math.max(8, l), .55, 1.8), k = (y * W + x) * 4;
      out[k] = d[k] * f; out[k + 1] = d[k + 1] * f; out[k + 2] = d[k + 2] * f; out[k + 3] = d[k + 3];
    }
    return out;
  }
  // raccord par axe : mélange avec la copie décalée d'une demi-image près des bords (la couture tombe au milieu, là où son poids est nul)
  function raccorder(d, W, H, axes) {
    let a = d;
    const pass = (horiz) => {
      const out = new Uint8ClampedArray(a.length), n = horiz ? W : H;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const t = horiz ? x : y; const dc = Math.abs(t - n / 2) / (n / 2); const w = lisse(.55, 1, dc);
        const xs = horiz ? (x + W / 2) % W : x, ys = horiz ? y : (y + H / 2) % H;
        const k = (y * W + x) * 4, ks = (ys * W + xs) * 4;
        for (let c = 0; c < 4; c++) out[k + c] = a[k + c] * (1 - w) + a[ks + c] * w;
      }
      a = out;
    };
    if (axes.indexOf('x') >= 0) pass(true);
    if (axes.indexOf('y') >= 0) pass(false);
    return a;
  }

  // ─── générateurs communs aux deux villages ───
  // litière de fibres sèches (palme effilochée au désert, herbe sèche en forêt)
  KIT.enregistrerGenerateur('rf-litiere-nid', (N, A) => {
    const base = A.perlin(4, 4, .55, 1);
    const data = A.dessiner((ctx, r) => {
      ctx.fillStyle = '#7a5a32'; ctx.fillRect(0, 0, N, N);
      for (let i = 0; i < 1400; i++) {
        const x = r() * N, y = r() * N, a = r() * Math.PI, l = N * (.04 + r() * .12), c = r();
        const col = c < .5 ? [196, 160, 96] : c < .8 ? [222, 190, 128] : c < .95 ? [150, 112, 64] : [240, 222, 180];
        ctx.strokeStyle = 'rgba(' + col.join(',') + ',' + (.55 + r() * .45) + ')'; ctx.lineWidth = .6 + r() * 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a + .3) * l * .5, y + Math.sin(a + .3) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
      }
    });
    for (let k = 0; k < N * N; k++) { const v = .88 + base[k] * .25; const r = data[k * 4] / 255 * v, g = data[k * 4 + 1] / 255 * v, b = data[k * 4 + 2] / 255 * v; A.mettre(k, r, g, b, r * .4 + g * .6); }
  }, { relief: 3 });

  // purée de fruits écrasés (enduit des créatures, contenu de la bauge)
  KIT.enregistrerGenerateur('rf-puree', (N, A) => {
    const n1 = A.perlin(3, 4, .55, 1), n2 = A.perlin(5, 3, .5, 2), n3 = A.perlin(16, 2, .5, 3), w = A.worley(22, 4);
    const pal = [A.hex('#a8202c'), A.hex('#d8662a'), A.hex('#5e1f4e'), A.hex('#e3b23c'), A.hex('#c23b3b')];
    for (let k = 0; k < N * N; k++) {
      const t = clamp(n1[k] * .9 + .5) * 4; const i = Math.floor(t), f = t - i; const a = pal[Math.min(4, i)], b = pal[Math.min(4, i + 1)];
      let r = mix(a[0], b[0], f), g = mix(a[1], b[1], f), bb = mix(a[2], b[2], f);
      const pulpe = clamp(n2[k] * 2 + .2); r = mix(r, r * 1.25 + .05, pulpe * .4); g = mix(g, g * 1.2 + .04, pulpe * .4);
      const graine = w.f1[k] < .09 && w.id[k] > .55 ? 1 : 0; if (graine) { r *= .35; g *= .3; bb *= .3; }
      A.mettre(k, r, g, bb, .5 + n2[k] * .3 + n3[k] * .1 + graine * .15);
    }
  }, { relief: 1.6 });

  // planche 3×3 de peaux de fruits, même ordre que l'image générée attendue
  KIT.FRUITS = {
    figue: { case: 0, couleur: '#b8324a', puree: '#c8304e', taille: .065, forme: [1, 1.25, 1] },
    datte: { case: 1, couleur: '#b5621e', puree: '#a0521c', taille: .045, forme: [.75, 1.45, .75] },
    pomme: { case: 2, couleur: '#c8452c', puree: '#e8b04a', taille: .07, forme: [1, .9, 1] },
    mure: { case: 3, couleur: '#2c1430', puree: '#5a1a48', taille: .035, forme: [1, 1.15, 1] },
    merise: { case: 4, couleur: '#7a1018', puree: '#9a1a2a', taille: .034, forme: [1, .95, 1] },
    prune: { case: 5, couleur: '#4a2a6a', puree: '#c06a3a', taille: .055, forme: [1, 1.1, .95] },
    coing: { case: 6, couleur: '#d8b23c', puree: '#e8c860', taille: .075, forme: [1, 1.1, 1] },
    sureau: { case: 7, couleur: '#20142a', puree: '#4a1a4a', taille: .026, forme: [1, 1, 1] },
    melon: { case: 8, couleur: '#d8c04a', puree: '#f0a040', taille: .13, forme: [1, .85, 1] },
  };
  KIT.enregistrerGenerateur('rf-fruits-peaux', (N, A) => {
    const n = A.perlin(12, 3, .5, 1), nf = A.perlin(48, 2, .5, 2), w = A.worley(36, 3), wg = A.worley(24, 5);
    const noms = Object.keys(KIT.FRUITS);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, cx = Math.floor(i / N * 3), cy = Math.floor(j / N * 3), c = cy * 3 + cx; const nom = noms.find((q) => KIT.FRUITS[q].case === c);
      const base = A.hex(KIT.FRUITS[nom].couleur); let [r, g, b] = base; let h = .5 + n[k] * .2;
      const u = (i / N * 3) % 1, v = (j / N * 3) % 1;
      if (nom === 'figue') { const ar = w.f1[k] < .12 ? 1 : 0; r = mix(r, .85, ar * .6); g = mix(g, .75, ar * .6); b = mix(b, .4, ar * .6); h += ar * .2; r = mix(r, .9, clamp(n[k] + .2) * .3); g = mix(g, .45, clamp(n[k] + .2) * .3); }
      else if (nom === 'datte') { const ri = Math.abs(Math.sin(v * 40 + n[k] * 6)); r *= .8 + ri * .3; g *= .8 + ri * .25; h += ri * .2; }
      else if (nom === 'pomme') { const st = Math.sin(u * 50 + n[k] * 8) * .5 + .5; r = mix(.95, r, .6 + st * .4); g = mix(.75, g, .5 + st * .5); b = mix(.25, b, .7); if (wg.f1[k] < .05) { r += .2; g += .2; b += .15; } }
      else if (nom === 'mure' || nom === 'sureau') { const dr = 1 - clamp(w.f1[k] / .5); r *= .6 + dr * .8; g *= .6 + dr * .6; b *= .6 + dr * .9; h += dr * .4; }
      else if (nom === 'merise') { r *= .9 + nf[k] * .2; }
      else if (nom === 'prune') { const bloom = clamp(n[k] * 1.5 + .4); r = mix(r, .62, bloom * .45); g = mix(g, .58, bloom * .45); b = mix(b, .72, bloom * .45); }
      else if (nom === 'coing') { r *= .95 + nf[k] * .1; g *= .95 + nf[k] * .1; const t = clamp(n[k] + .3); g = mix(g, .62, t * .2); }
      else if (nom === 'melon') { const net = clamp(1 - (wg.f2[k] - wg.f1[k]) / .06); r = mix(r, .55, net * .7); g = mix(g, .58, net * .5); b = mix(b, .35, net * .5); h -= net * .2; const bd = Math.sin(u * Math.PI * 10) > .7 ? 1 : 0; g = mix(g, .5, bd * .25); r = mix(r, .55, bd * .2); }
      A.mettre(k, clamp(r), clamp(g), clamp(b), h);
    }
  }, { relief: 1.4 });

  // galets ronds (lits de galets, éboulis) : forêt et désert
  KIT.enregistrerGenerateur('rf-galets', (N, A) => {
    const w = A.worley(9, 1, .8), n = A.perlin(24, 3, .5, 2), nb = A.perlin(4, 2, .5, 3);
    const pal = [A.hex('#8d8274'), A.hex('#b5a58c'), A.hex('#a2745a'), A.hex('#6e6a64'), A.hex('#c7b8a0')];
    for (let k = 0; k < N * N; k++) {
      const e = w.f2[k] - w.f1[k]; const dome = clamp(e / .35); const c = pal[Math.floor(w.id[k] * 5) % 5];
      const joint = clamp(e / .06); const v = (.55 + .45 * Math.sqrt(dome)) * (.92 + n[k] * .15) * (.95 + nb[k] * .1);
      A.mettre(k, c[0] * v * joint + .18 * (1 - joint), c[1] * v * joint + .15 * (1 - joint), c[2] * v * joint + .12 * (1 - joint), Math.sqrt(dome) * .9 + n[k] * .05);
    }
  }, { relief: 3 });

  // ═════════════════════════ matériaux ═════════════════════════
  // Uniformes partagés par tous les matériaux du kit (le décor les fait avancer dans animer()).
  KIT.u = { temps: { value: 0 }, vent: { value: null }, nuit: { value: 0 } };
  KIT.uniforme = (v) => ({ value: v });

  const GLSL_BRUIT = `
float rfH3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rfN3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(rfH3(i), rfH3(i + vec3(1,0,0)), f.x), mix(rfH3(i + vec3(0,1,0)), rfH3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(rfH3(i + vec3(0,0,1)), rfH3(i + vec3(1,0,1)), f.x), mix(rfH3(i + vec3(0,1,1)), rfH3(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
  const GLSL_TRI = `
vec3 rfPoids(vec3 n){ vec3 w = pow(abs(n), vec3(4.)); return w / max(dot(w, vec3(1.)), 1e-4); }
vec4 rfTri(sampler2D t, vec3 p, vec3 w, float s){
  return texture2D(t, p.zy * s) * w.x + texture2D(t, p.xz * s + .37) * w.y + texture2D(t, p.xy * s + .71) * w.z;
}
vec3 rfTriN(sampler2D t, vec3 p, vec3 n, vec3 w, float s, float k){
  vec3 tx = texture2D(t, p.zy * s).xyz * 2. - 1.; vec3 ty = texture2D(t, p.xz * s + .37).xyz * 2. - 1.; vec3 tz = texture2D(t, p.xy * s + .71).xyz * 2. - 1.;
  tx.xy *= k; ty.xy *= k; tz.xy *= k;
  tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x);
  ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y);
  tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
  return normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z);
}
`;
  const coul = (c) => { const THREE = T(); return c instanceof THREE.Color ? c : new THREE.Color(c); };
  const texDe = (t) => (!t ? null : typeof t === 'string' ? KIT.texture(t) : t);

  // Code de rejet commun (dissolution de la peau avant, trous elliptiques des entrées) : partagé avec l'ombre.
  function codeRejet(o) {
    let s = '';
    if (o.trous && o.trous.length) s += `
  for (int i = 0; i < ${o.trous.length}; i++) { vec4 tr = uRfTrous[i]; vec2 dd = (vRfP.xy - tr.xy) / tr.zw;
    float q = dd.y < 0. ? pow(abs(dd.x), 2.6) + pow(abs(dd.y), 3.2) : dot(dd, dd);
    q += (rfN3(vRfP * 5.3) - .5) * .22 + (rfN3(vRfP * 13.) - .5) * .08;
    if (q < 1.) discard; }`;
    if (o.dissolution) s += `
  float rfDs = rfN3(vRfP * 1.9) * .6 + rfN3(vRfP * 6.7) * .28 + rfN3(vRfP * 21.) * .12;
  vec4 rfB = uRfCadre; float rfDb = min(min(vRfP.x - rfB.x, rfB.y - vRfP.x), min(vRfP.y - rfB.z, rfB.w - vRfP.y));
  float rfS = uRfCoupe * 1.3 * smoothstep(.1, 1.4, rfDb) - .12;
  if (rfDs < rfS) discard;
  float rfLis = (1. - smoothstep(0., .045, rfDs - rfS)) * step(.002, uRfCoupe);`;
    return s;
  }
  function declRejet(o) {
    let s = 'varying vec3 vRfP;\n';
    if (o.trous && o.trous.length) s += `uniform vec4 uRfTrous[${o.trous.length}];\n`;
    if ((o.trous && o.trous.length) || o.dissolution) s += GLSL_BRUIT;
    if (o.dissolution) s += 'uniform float uRfCoupe; uniform vec4 uRfCadre;\n';
    return s;
  }
  const VS_POS = `
  { vec4 rfW = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    rfW = instanceMatrix * rfW;
  #endif
    vRfP = (modelMatrix * rfW).xyz; }`;

  /* KIT.materiau(o) → MeshStandardMaterial triplanaire.
     o.texture      nom de texture (ou {couleur, normale}) ; o.echelle (unités par motif, défaut 2) ; o.normaleForce
     o.projection   'tri' (défaut) | 'xy' (plan de coupe) ; o.teinte ; o.rugosite ; o.double ; o.couleursSommets (défaut vrai)
     o.melange      { texture, echelle, teinte, rugosite } mêlée par l'attribut de sommet aMelange (0..1)
     o.dessus       { texture, echelle, seuil, douceur, bruit, teinte, rugosite } sur les faces tournées vers le ciel
     o.strates      { couleurs: [4], periode, inclinaison: [ax, az], force, ondulation }  (bandes en hauteur, teinte multiplicative)
     o.coulures     { texture?, couleur, force, echelle }  vernis du désert sur les faces verticales
     o.dissolution  true : peau avant ; uniformes o.coupe (KIT.uniforme(0)) et o.cadre (vec4 x0, x1, y0, y1)
     o.trous        [{x, y, rx, ry}] : ellipses (plan XY) rejetées (entrées percées dans la peau)
     o.emissif, o.lueur (couleur émise la nuit, × KIT.u.nuit), o.interieur { couleur, jour, nuit } (lumière douce du dedans × couleur de sommet) */
  KIT.materiau = function (o) {
    const THREE = T(); o = o || {};
    const tA = texDe(o.texture || 'rf-galets');
    const m = new THREE.MeshStandardMaterial({ color: coul(o.teinte ?? 0xffffff), roughness: o.rugosite ?? .92, metalness: 0, vertexColors: o.couleursSommets !== false, side: o.double ? THREE.DoubleSide : THREE.FrontSide, emissive: coul(o.emissif ?? 0x000000) });
    const U = {
      tRfA: { value: tA.couleur }, tRfAN: { value: tA.normale }, uRfEch: { value: 1 / (o.echelle || 2) }, uRfNk: { value: o.normaleForce ?? 1 },
      uRfNuit: KIT.u.nuit, uRfLueur: { value: coul(o.lueur ?? 0x000000) },
      uRfInt: { value: new THREE.Vector3(...(o.interieur ? coul(o.interieur.couleur ?? 0xffb070).toArray() : [0, 0, 0])) }, uRfIntK: { value: new THREE.Vector2(o.interieur ? o.interieur.jour ?? .3 : 0, o.interieur ? o.interieur.nuit ?? .5 : 0) },
    };
    const tri = o.projection !== 'xy';
    let frag = '';
    const mel = o.melange && texDe(o.melange.texture), des = o.dessus && texDe(o.dessus.texture), cou = o.coulures, str = o.strates;
    if (mel) Object.assign(U, { tRfB: { value: mel.couleur }, tRfBN: { value: mel.normale }, uRfEchB: { value: 1 / (o.melange.echelle || 2) }, uRfTeB: { value: coul(o.melange.teinte ?? 0xffffff) } });
    if (des) Object.assign(U, { tRfD: { value: des.couleur }, tRfDN: { value: des.normale }, uRfEchD: { value: 1 / (o.dessus.echelle || 2) }, uRfTeD: { value: coul(o.dessus.teinte ?? 0xffffff) }, uRfSeuilD: { value: new THREE.Vector3(o.dessus.seuil ?? .7, o.dessus.douceur ?? .12, o.dessus.bruit ?? .25) } });
    if (cou) { const tv = cou.texture && texDe(cou.texture); Object.assign(U, { uRfCou: { value: coul(cou.couleur ?? 0x2a1a12) }, uRfCouK: { value: new THREE.Vector2(cou.force ?? .6, cou.echelle ?? 1) } }); if (tv) U.tRfV = { value: tv.couleur }; }
    if (str) { const cs = (str.couleurs || ['#ffffff', '#f0d8c0', '#e0b890', '#fff0e0']).map(coul); Object.assign(U, { uRfStr: { value: cs }, uRfStrK: { value: new THREE.Vector4(str.periode ?? .5, str.force ?? .5, str.ondulation ?? .3, 0) }, uRfStrI: { value: new THREE.Vector2(...(str.inclinaison || [.04, .02])) } }); }
    if (o.macro) U.uRfMacro = { value: new THREE.Vector2(1 / (o.macro.echelle || 18), o.macro.force ?? .5) };
    if (o.dissolution) { U.uRfCoupe = o.coupe || KIT.uniforme(0); U.uRfCadre = { value: o.cadre || new THREE.Vector4(-1e3, 1e3, -1e3, 1e3) }; }
    if (o.trous && o.trous.length) U.uRfTrous = { value: o.trous.map((t) => new THREE.Vector4(t.x, t.y, t.rx, t.ry)) };

    frag += `
  vec3 rfN0 = normalize(vRfN);
  #ifdef DOUBLE_SIDED
    rfN0 *= gl_FrontFacing ? 1. : -1.;
  #endif
  ${codeRejet(o)}
  vec3 rfWt = ${tri ? 'rfPoids(rfN0)' : 'vec3(0., 0., 1.)'};
  vec3 rfAlb = rfTri(tRfA, vRfP, rfWt, uRfEch).rgb;
  vec3 rfNw = rfTriN(tRfAN, vRfP, rfN0, rfWt, uRfEch, uRfNk);
  float rfRough = 1.;${o.macro ? `
  { vec3 mc = rfTri(tRfA, vRfP * .5, rfWt, uRfMacro.x).rgb; float lm = dot(mc, vec3(.3, .55, .15)); float la = dot(rfAlb, vec3(.3, .55, .15));
    vec3 moy = textureLod(tRfA, vec2(.5), 12.).rgb; float lmoy = max(dot(moy, vec3(.3, .55, .15)), .05);
    rfAlb *= mix(1., clamp(lm / lmoy, .6, 1.45), uRfMacro.y);
    rfAlb *= 1. + (rfN3(vRfP * vec3(.08, .2, .08)) - .5) * uRfMacro.y * .5; }` : ''}`;
    if (mel) frag += `
  float rfM = clamp(vRfM, 0., 1.);
  if (rfM > .002) { rfM = smoothstep(0., 1., clamp(rfM + (rfN3(vRfP * 2.3) - .5) * .5 * (1. - abs(rfM * 2. - 1.)), 0., 1.));
    rfAlb = mix(rfAlb, rfTri(tRfB, vRfP, rfWt, uRfEchB).rgb * uRfTeB, rfM);
    rfNw = normalize(mix(rfNw, rfTriN(tRfBN, vRfP, rfN0, rfWt, uRfEchB, uRfNk), rfM)); rfRough = mix(rfRough, ${(o.melange.rugosite ?? 1).toFixed(3)}, rfM); }`;
    if (str) frag += `
  { float hh = vRfP.y + dot(vRfP.xz, uRfStrI) + (rfN3(vRfP * vec3(.35, .9, .35)) - .5) * uRfStrK.z * 2.;
    float b = hh / uRfStrK.x; float i0 = floor(b); float f = fract(b);
    float s0 = rfH3(vec3(i0, 1.7, 3.1)), s1 = rfH3(vec3(i0 + 1., 1.7, 3.1));
    int k0 = int(floor(s0 * 3.999)), k1 = int(floor(s1 * 3.999));
    vec3 c0 = uRfStr[0], c1 = uRfStr[0];
    for (int q = 0; q < 4; q++) { if (q == k0) c0 = uRfStr[q]; if (q == k1) c1 = uRfStr[q]; }
    vec3 cs = mix(c0, c1, smoothstep(.82, 1., f));
    rfAlb *= mix(vec3(1.), cs, uRfStrK.y); }`;
    if (cou) frag += `
  { float vert = 1. - smoothstep(.35, .75, abs(rfN0.y));
    float st = rfN3(vec3(vRfP.x * 2.6 + vRfP.z * 2.6, vRfP.y * .18 * uRfCouK.y, 3.)) * .7 + rfN3(vec3(vRfP.x * 9. + vRfP.z * 9., vRfP.y * .5, 7.)) * .3;
    float bande = smoothstep(.52, .7, st) * smoothstep(.2, .6, rfN3(vRfP * vec3(.25, .08, .25)));
    float kk = vert * bande * uRfCouK.x;
    ${U.tRfV ? 'vec3 vc = rfTri(tRfV, vRfP, rfWt, uRfEch * .8).rgb; rfAlb = mix(rfAlb, mix(vc, uRfCou, .5), kk);' : 'rfAlb = mix(rfAlb, uRfCou, kk);'}
    rfRough = mix(rfRough, .55, kk); }`;
    if (des) frag += `
  { float nb = (rfN3(vRfP * 1.3) - .5) * uRfSeuilD.z * 2. + (rfN3(vRfP * 5.1) - .5) * uRfSeuilD.z * .6;
    float wd = smoothstep(uRfSeuilD.x - uRfSeuilD.y, uRfSeuilD.x + uRfSeuilD.y, rfN0.y + nb);
    if (wd > .002) { vec3 wD = rfPoids(rfN0); rfAlb = mix(rfAlb, rfTri(tRfD, vRfP, wD, uRfEchD).rgb * uRfTeD, wd);
      rfNw = normalize(mix(rfNw, rfTriN(tRfDN, vRfP, rfN0, wD, uRfEchD, uRfNk), wd)); rfRough = mix(rfRough, ${(o.dessus.rugosite ?? 1).toFixed(3)}, wd); } }`;
    if (o.dissolution) frag += `
  { float gr = step(.45, rfH3(floor(vRfP * 38.)));
    rfAlb = mix(rfAlb, rfAlb * vec3(1.35, 1.12, .86) + vec3(.06, .03, 0.), rfLis * (.55 + .45 * gr));
    totalEmissiveRadiance += vec3(1., .62, .32) * rfLis * .18; }`;
    frag += `
  diffuseColor.rgb *= rfAlb;
  #ifdef USE_COLOR
    totalEmissiveRadiance += uRfLueur * uRfNuit * vColor.rgb * vColor.rgb;
    // intérieur qui luit doucement (niches, terriers, refuge) : la couleur du matériau, éclairée du dedans, plus fort au fond et au sol
    totalEmissiveRadiance += diffuseColor.rgb * uRfInt * mix(uRfIntK.x, uRfIntK.y, uRfNuit) * vColor.r * vColor.r;
  #else
    totalEmissiveRadiance += uRfLueur * uRfNuit;
  #endif`;

    const cle = 'rfmat:' + [!!o.macro, tri, !!mel, !!des, !!cou, !!str, !!U.tRfV, !!o.dissolution, (o.trous || []).length, o.melange && o.melange.rugosite, o.dessus && o.dessus.rugosite].join(',');
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRfP; varying vec3 vRfN;' + (mel ? '\nattribute float aMelange; varying float vRfM;' : ''))
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
${VS_POS}
  { vec3 rfn = objectNormal;
  #ifdef USE_INSTANCING
    rfn = mat3(instanceMatrix) * rfn;
  #endif
    vRfN = normalize(mat3(modelMatrix) * rfn); }
  ${mel ? 'vRfM = aMelange;' : ''}`);
      let decl = declRejet(o) + 'varying vec3 vRfN;\nuniform sampler2D tRfA, tRfAN; uniform float uRfEch, uRfNk, uRfNuit; uniform vec3 uRfLueur, uRfInt; uniform vec2 uRfIntK;\n';
      if (mel) decl += 'varying float vRfM; uniform sampler2D tRfB, tRfBN; uniform float uRfEchB; uniform vec3 uRfTeB;\n';
      if (des) decl += 'uniform sampler2D tRfD, tRfDN; uniform float uRfEchD; uniform vec3 uRfTeD, uRfSeuilD;\n';
      if (cou) decl += 'uniform vec3 uRfCou; uniform vec2 uRfCouK;\n' + (U.tRfV ? 'uniform sampler2D tRfV;\n' : '');
      if (str) decl += 'uniform vec3 uRfStr[4]; uniform vec4 uRfStrK; uniform vec2 uRfStrI;\n';
      if (o.macro) decl += 'uniform vec2 uRfMacro;\n';
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + decl + ((o.trous && o.trous.length) || o.dissolution ? '' : GLSL_BRUIT) + GLSL_TRI)
        .replace('#include <map_fragment>', frag)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor *= rfRough;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(rfNw, 0.)).xyz);');
      m.userData.shader = sh;
    };
    m.customProgramCacheKey = () => cle;
    m.userData.rf = { U, o };
    return m;
  };

  // Matériau d'ombre (carte d'ombre du soleil) qui rejette les mêmes fragments : la peau dissoute ne fait plus d'ombre.
  KIT.materiauOmbre = function (mat) {
    const THREE = T(); const o = mat.userData.rf.o, U = mat.userData.rf.U;
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = (sh) => {
      if (U.uRfCoupe) { sh.uniforms.uRfCoupe = U.uRfCoupe; sh.uniforms.uRfCadre = U.uRfCadre; }
      if (U.uRfTrous) sh.uniforms.uRfTrous = U.uRfTrous;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRfP;').replace('#include <project_vertex>', '#include <project_vertex>\n' + VS_POS);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + declRejet(o)).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + codeRejet(o));
    };
    d.customProgramCacheKey = () => 'rfombre:' + !!o.dissolution + ':' + (o.trous || []).length;
    return d;
  };

  // Végétation en cartes (touffes, joncs, palmes) : alpha découpé (alpha-to-coverage), balancement au vent.
  // o.carte (texture RGBA), o.teinte, o.souplesse (0..1), o.translucide (lumière qui traverse, 0..1)
  KIT.materiauVegetal = function (o) {
    const THREE = T(); o = o || {};
    if (!KIT.u.vent.value) KIT.u.vent.value = new THREE.Vector2(.6, .25);
    const m = new THREE.MeshStandardMaterial({ map: o.carte, color: coul(o.teinte ?? 0xffffff), roughness: o.rugosite ?? .78, metalness: 0, alphaTest: o.alphaTest ?? .42, side: THREE.DoubleSide, vertexColors: !!o.couleursSommets });
    m.alphaToCoverage = true;
    const U = { uRfT: KIT.u.temps, uRfVent: KIT.u.vent, uRfSouple: { value: o.souplesse ?? .5 }, uRfTrans: { value: o.translucide ?? .35 } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uRfT, uRfSouple; uniform vec2 uRfVent;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec3 rfB = vec3(0.);
  #ifdef USE_INSTANCING
    rfB = instanceMatrix[3].xyz;
  #endif
    rfB += modelMatrix[3].xyz;
    float rfK = pow(clamp(uv.y, 0., 1.), 1.7) * uRfSouple * max(position.y, 0.);
    float rfPh = dot(rfB.xz, vec2(.37, .21));
    float rfG = sin(uRfT * 1.7 + rfPh) * .55 + sin(uRfT * 3.9 + rfPh * 2.3) * .2 + sin(uRfT * .53 + rfPh * .3) * .4 + .4;
    transformed.xz += uRfVent * rfG * rfK; transformed.y -= length(uRfVent) * abs(rfG) * rfK * .25; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRfTrans;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse += diffuseColor.rgb * uRfTrans * .25;');
    };
    m.customProgramCacheKey = () => 'rfveg';
    return m;
  };

  // ═════════════════════════ géométrie ═════════════════════════
  // fusion de géométries (indexées ou non) en une seule, indexée ; attributs absents remplis par défaut
  KIT.fusionner = function (liste) {
    const THREE = T(); liste = liste.filter(Boolean); if (!liste.length) return new THREE.BufferGeometry();
    const noms = ['position', 'normal', 'color', 'uv', 'aMelange'].filter((n) => liste.some((g) => g.attributes[n]));
    const taille = { position: 3, normal: 3, color: 3, uv: 2, aMelange: 1 }, defaut = { color: [1, 1, 1], uv: [0, 0], aMelange: [0], normal: [0, 1, 0] };
    let nv = 0, ni = 0; for (const g of liste) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const out = {}; for (const n of noms) out[n] = new Float32Array(nv * taille[n]);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let ov = 0, oi = 0;
    for (const g of liste) {
      const c = g.attributes.position.count;
      for (const n of noms) {
        const a = g.attributes[n], s = taille[n];
        if (a) { if (a.itemSize === s) out[n].set(a.array.subarray ? a.array.subarray(0, c * s) : a.array, ov * s); else for (let i = 0; i < c; i++) for (let k = 0; k < s; k++) out[n][(ov + i) * s + k] = a.array[i * a.itemSize + k] ?? defaut[n][k]; }
        else for (let i = 0; i < c; i++) for (let k = 0; k < s; k++) out[n][(ov + i) * s + k] = defaut[n][k];
      }
      if (g.index) { const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[oi + i] = gi[i] + ov; oi += gi.length; }
      else { for (let i = 0; i < c; i++) idx[oi + i] = ov + i; oi += c; }
      ov += c;
    }
    const r = new THREE.BufferGeometry();
    for (const n of noms) r.setAttribute(n, new THREE.BufferAttribute(out[n], taille[n]));
    r.setIndex(new THREE.BufferAttribute(idx, 1));
    r.computeBoundingSphere(); r.computeBoundingBox();
    return r;
  };
  // applique une matrice (THREE.Matrix4) à une géométrie (copie)
  KIT.transformer = function (g, m) { const c = g.clone(); c.applyMatrix4(m); return c; };
  KIT.matrice = function (x, y, z, ry = 0, s = 1, sy, rx = 0, rz = 0) {
    const THREE = T(); const m = new THREE.Matrix4(); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, sy ?? s, s)); return m;
  };
  // couleurs de sommets (occlusion, teinte) : fn(x, y, z, nx, ny, nz) → [r, g, b]
  KIT.teinter = function (g, fn) {
    const THREE = T(); const p = g.attributes.position, n = g.attributes.normal; const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i), n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0, i); c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };
  // surface paramétrée (u, v) ∈ [0,1]² → [x, y, z] ; nu × nv quadrilatères ; normales calculées
  KIT.grille = function (nu, nv, f, opts) {
    const THREE = T(); opts = opts || {};
    const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i; const p = f(i / nu, j / nv, i, j); pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2]; uv[k * 2] = i / nu; uv[k * 2 + 1] = j / nv; }
    const idx = []; const garder = opts.garder;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (garder && !garder(i, j)) continue;
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (opts.inverse) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  // icosphère (niveau 0..5) ; rayon 1
  KIT.icosphere = function (niveau) {
    const THREE = T(); const g = new THREE.IcosahedronGeometry(1, niveau || 2); return g;
  };
  // rocher : icosphère déformée par du bruit (faces plates de grès, arêtes émoussées)
  KIT.rocher = function (o) {
    const THREE = T(); o = o || {}; const r = alea(o.graine ?? 7);
    const g = new THREE.IcosahedronGeometry(1, o.niveau ?? 3); const p = g.attributes.position;
    const sx = o.sx ?? 1, sy = o.sy ?? .7, sz = o.sz ?? 1, rug = o.rugosite ?? .25, off = r() * 100;
    const plans = []; for (let i = 0; i < (o.facettes ?? 5); i++) { const v = new THREE.Vector3(r() - .5, (r() - .3) * .8, r() - .5).normalize(); plans.push([v, .72 + r() * .2]); }
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const n = v.clone().normalize();
      let d = 1 + fbm3(n.x * 1.6 + off, n.y * 1.6, n.z * 1.6, 4) * rug * 2 + bruit3(n.x * 6 + off, n.y * 6, n.z * 6) * rug * .25;
      for (const [pn, pd] of plans) { const t = n.dot(pn); if (t * d > pd) d = mix(d, pd / Math.max(t, .2), .85); }
      v.copy(n).multiplyScalar(d); p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    }
    g.deleteAttribute('uv'); g.computeVertexNormals();
    g.computeBoundingBox(); if (o.assise !== false) { g.translate(0, -g.boundingBox.min.y * (o.enfoncer ?? .8), 0); g.computeBoundingBox(); }
    KIT.teinter(g, (x, y, z, nx, ny) => { const a = .62 + .38 * clamp((y - g.boundingBox.min.y) / (sy * 1.2)); const t = a * (.85 + .15 * ny); return [t, t * .98, t * .96]; });
    return g;
  };
  // tube le long d'une suite de points [{x,y,z}], rayon(f) ; cotes autour ; fermer les bouts en option
  KIT.tube = function (pts, rayon, cotes = 8, opts) {
    const THREE = T(); opts = opts || {}; const n = pts.length; const V = (p) => new THREE.Vector3(p.x, p.y, p.z);
    const pos = [], nor = [], uv = [], idx = []; let prevN = null; let L = 0;
    for (let i = 0; i < n; i++) {
      const p = V(pts[i]); const t = V(pts[Math.min(n - 1, i + 1)]).sub(V(pts[Math.max(0, i - 1)])).normalize();
      if (i > 0) L += p.distanceTo(V(pts[i - 1]));
      let nn = prevN ? prevN.clone().sub(t.clone().multiplyScalar(prevN.dot(t))).normalize() : (Math.abs(t.y) < .9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).cross(t).normalize();
      prevN = nn; const b = t.clone().cross(nn).normalize(); const r = typeof rayon === 'function' ? rayon(i / (n - 1), i) : rayon;
      for (let k = 0; k <= cotes; k++) {
        const a = k / cotes * Math.PI * 2; const d = nn.clone().multiplyScalar(Math.cos(a)).add(b.clone().multiplyScalar(Math.sin(a)));
        const rr = r * (opts.bosse ? 1 + opts.bosse(i / (n - 1), k / cotes) : 1);
        pos.push(p.x + d.x * rr, p.y + d.y * rr, p.z + d.z * rr); nor.push(d.x, d.y, d.z); uv.push(k / cotes, L);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < cotes; k++) { const a = i * (cotes + 1) + k, b = a + 1, c = a + cotes + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  };
  // instances : liste de Matrix4 → InstancedMesh (ombres portées et reçues)
  KIT.instances = function (geom, mat, matrices, opts) {
    const THREE = T(); opts = opts || {};
    const im = new THREE.InstancedMesh(geom, mat, Math.max(1, matrices.length));
    matrices.forEach((m, i) => im.setMatrixAt(i, m)); im.count = matrices.length; im.instanceMatrix.needsUpdate = true;
    im.castShadow = opts.ombre !== false; im.receiveShadow = true; im.computeBoundingSphere && im.computeBoundingSphere();
    return im;
  };

  /* ─── champs de distance ───
     KIT.mailler(sdf, min, max, pas, opts) → BufferGeometry : surface nets (une pastille par cube traversé,
     quadrilatères le long des arêtes qui changent de signe), normales par le gradient, occlusion par marche
     dans le champ (couleur de sommet). sdf(x, y, z) < 0 = air (creux), > 0 = matière ; opts.inverse pour l'inverse.
     opts.ao (vrai par défaut), opts.couleur(x, y, z, nx, ny, nz, ao) → [r,g,b], opts.serrer(p) pour borner les sommets. */
  KIT.mailler = function (sdf0, min, max, pas, opts) {
    const THREE = T(); opts = opts || {};
    const sdf = opts.inverse ? (x, y, z) => -sdf0(x, y, z) : sdf0;
    const nx = Math.ceil((max[0] - min[0]) / pas) + 1, ny = Math.ceil((max[1] - min[1]) / pas) + 1, nz = Math.ceil((max[2] - min[2]) / pas) + 1;
    const V = new Float32Array(nx * ny * nz); const I = (i, j, k) => (k * ny + j) * nx + i;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[I(i, j, k)] = sdf(min[0] + i * pas, min[1] + j * pas, min[2] + k * pas);
    const cx = nx - 1, cy = ny - 1, cz = nz - 1; const C = new Int32Array(cx * cy * cz).fill(-1); const IC = (i, j, k) => (k * cy + j) * cx + i;
    const pos = []; const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const co = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]; const val = new Float32Array(8);
    for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
      let m = 0; for (let q = 0; q < 8; q++) { const v = V[I(i + co[q][0], j + co[q][1], k + co[q][2])]; val[q] = v; if (v < 0) m |= 1 << q; }
      if (m === 0 || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (const [a, b] of E) { if ((val[a] < 0) === (val[b] < 0)) continue; const t = val[a] / (val[a] - val[b]); sx += co[a][0] + (co[b][0] - co[a][0]) * t; sy += co[a][1] + (co[b][1] - co[a][1]) * t; sz += co[a][2] + (co[b][2] - co[a][2]) * t; n++; }
      C[IC(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / n) * pas, min[1] + (j + sy / n) * pas, min[2] + (k + sz / n) * pas);
    }
    const idx = [];
    // quadrilatère autour d'une arête qui change de signe, tourné vers l'air (valeurs négatives)
    const quad = (a, b, c, d, airAvant) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (airAvant) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const v0 = V[I(i, j, k)] < 0;
      if (i < cx && j >= 1 && j < cy && k >= 1 && k < cz && (V[I(i + 1, j, k)] < 0) !== v0) quad(C[IC(i, j - 1, k - 1)], C[IC(i, j, k - 1)], C[IC(i, j, k)], C[IC(i, j - 1, k)], v0);
      if (j < cy && i >= 1 && i < cx && k >= 1 && k < cz && (V[I(i, j + 1, k)] < 0) !== v0) quad(C[IC(i - 1, j, k - 1)], C[IC(i - 1, j, k)], C[IC(i, j, k)], C[IC(i, j, k - 1)], v0);
      if (k < cz && i >= 1 && i < cx && j >= 1 && j < cy && (V[I(i, j, k + 1)] < 0) !== v0) quad(C[IC(i - 1, j - 1, k)], C[IC(i, j - 1, k)], C[IC(i, j, k)], C[IC(i - 1, j, k)], v0);
    }
    // normales par le gradient (vers l'air), occlusion
    const nv = pos.length / 3, nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3); const e = pas * .5;
    const sg = 1;
    for (let q = 0; q < nv; q++) {
      let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2];
      let gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
      // vers l'air = vers les valeurs négatives : la normale de la paroi vue de l'air est -gradient
      let L = Math.hypot(gx, gy, gz) || 1; gx = -gx / L * sg; gy = -gy / L * sg; gz = -gz / L * sg;
      nor[q * 3] = gx; nor[q * 3 + 1] = gy; nor[q * 3 + 2] = gz;
      let ao = 1;
      if (opts.ao !== false) {
        let occ = 0, w = 1; const D = opts.aoPortee || .6;
        for (let s = 1; s <= 5; s++) { const d = D * s / 5; const v = -sdf(x + gx * d, y + gy * d, z + gz * d) * sg; occ += w * Math.max(0, d - v); w *= .6; }
        ao = clamp(1 - occ * (opts.aoForce || 2.2) / D);
      }
      const c = opts.couleur ? opts.couleur(x, y, z, gx, gy, gz, ao) : [ao, ao, ao];
      col[q * 3] = c[0]; col[q * 3 + 1] = c[1]; col[q * 3 + 2] = c[2];
      if (opts.serrer) { const p = opts.serrer(x, y, z); pos[q * 3] = p[0]; pos[q * 3 + 1] = p[1]; pos[q * 3 + 2] = p[2]; }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    g.computeBoundingSphere(); return g;
  };
  // primitives de distance (formules publiées, Quilez)
  KIT.sd = {
    boite(px, py, pz, bx, by, bz, r = 0) { const qx = Math.abs(px) - bx + r, qy = Math.abs(py) - by + r, qz = Math.abs(pz) - bz + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; },
    ellipsoide(px, py, pz, rx, ry, rz) { const k0 = Math.hypot(px / rx, py / ry, pz / rz), k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz)); return k0 * (k0 - 1) / (k1 || 1e-6); },
    capsule(px, py, pz, ax, ay, az, bx, by, bz, r) { const pax = px - ax, pay = py - ay, paz = pz - az, bax = bx - ax, bay = by - ay, baz = bz - az; const h = clamp((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz)); return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r; },
    umin(a, b, k) { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); },
    umax(a, b, k) { return -KIT.sd.umin(-a, -b, k); },
  };

  /* ─── contours d'une coupe : marching squares sur f(x, y) (< 0 dedans) → boucles [[x,y],...] simplifiées ─── */
  KIT.contours = function (f, x0, y0, x1, y1, pas, tol) {
    const nx = Math.ceil((x1 - x0) / pas) + 1, ny = Math.ceil((y1 - y0) / pas) + 1; const V = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = f(x0 + i * pas, y0 + j * pas);
    const pt = new Map(); // clé d'arête → point
    const P2 = (key, ia, ja, ib, jb) => { if (!pt.has(key)) { const a = V[ja * nx + ia], b = V[jb * nx + ib], t = a / (a - b); pt.set(key, [x0 + (ia + (ib - ia) * t) * pas, y0 + (ja + (jb - ja) * t) * pas]); } return key; };
    const suivant = new Map();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = V[j * nx + i] < 0, b = V[j * nx + i + 1] < 0, c = V[(j + 1) * nx + i + 1] < 0, d = V[(j + 1) * nx + i] < 0;
      const cas = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0); if (cas === 0 || cas === 15) continue;
      const eB = 'h' + i + ',' + j, eR = 'v' + (i + 1) + ',' + j, eT = 'h' + i + ',' + (j + 1), eL = 'v' + i + ',' + j;
      const kB = () => P2(eB, i, j, i + 1, j), kR = () => P2(eR, i + 1, j, i + 1, j + 1), kT = () => P2(eT, i, j + 1, i + 1, j + 1), kL = () => P2(eL, i, j, i, j + 1);
      // segments orientés : l'intérieur (négatif) à gauche
      const seg = (p, q) => suivant.set(p, q);
      switch (cas) {
        case 1: seg(kL(), kB()); break; case 2: seg(kB(), kR()); break; case 3: seg(kL(), kR()); break;
        case 4: seg(kR(), kT()); break; case 5: seg(kL(), kT()); seg(kR(), kB()); break; case 6: seg(kB(), kT()); break;
        case 7: seg(kL(), kT()); break; case 8: seg(kT(), kL()); break; case 9: seg(kT(), kB()); break;
        case 10: seg(kB(), kL()); seg(kT(), kR()); break; case 11: seg(kT(), kR()); break; case 12: seg(kR(), kL()); break;
        case 13: seg(kR(), kB()); break; case 14: seg(kB(), kL()); break;
      }
    }
    const boucles = []; const vu = new Set();
    for (const depart of suivant.keys()) {
      if (vu.has(depart)) continue; const b = []; let k = depart;
      while (k !== undefined && !vu.has(k)) { vu.add(k); b.push(pt.get(k)); k = suivant.get(k); }
      if (b.length > 4) boucles.push(simplifier(b, tol || pas * .3));
    }
    return boucles;
  };
  function simplifier(pts, tol) { // Douglas-Peucker sur une boucle (coupée en deux)
    const dp = (l) => {
      if (l.length < 3) return l; const a = l[0], b = l[l.length - 1]; let dm = 0, im = 0; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9;
      for (let i = 1; i < l.length - 1; i++) { const d = Math.abs((l[i][0] - a[0]) * dy - (l[i][1] - a[1]) * dx) / L; if (d > dm) { dm = d; im = i; } }
      if (dm <= tol) return [a, b]; const g = dp(l.slice(0, im + 1)), h = dp(l.slice(im)); return g.slice(0, -1).concat(h);
    };
    const m = Math.floor(pts.length / 2); const g = dp(pts.slice(0, m + 1)), h = dp(pts.slice(m).concat([pts[0]]));
    return g.slice(0, -1).concat(h.slice(0, -1));
  }
  // face plane trouée : contour extérieur [[x,y]] + trous → BufferGeometry dans le plan z (normale +z), uv = xy
  KIT.facePlane = function (exterieur, trous, z) {
    const THREE = T(); const V2 = (l) => l.map((p) => new THREE.Vector2(p[0], p[1]));
    const ext = V2(exterieur), ho = trous.map(V2);
    if (THREE.ShapeUtils.isClockWise(ext)) ext.reverse(); for (const h of ho) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
    const tris = THREE.ShapeUtils.triangulateShape(ext, ho); const tous = ext.concat(...ho);
    const pos = new Float32Array(tous.length * 3), nor = new Float32Array(tous.length * 3);
    tous.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = z; nor[i * 3 + 2] = 1; });
    const idx = []; for (const t of tris) idx.push(t[0], t[1], t[2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx);
    return g;
  };

  // ═════════════════════════ fruits ═════════════════════════
  /* KIT.creerFruits({ max }) → réservoir de fruits instanciés (un appel de dessin) :
     { mesh, ajouter(type, x, y, z, s?) → i, placer(i, x, y, z, ry?), ecraser(i, k 0..1), retirer(i), vider(), type(i), actifs() } */
  KIT.creerFruitsV1 = function (o) {
    const THREE = T(); o = o || {}; const max = o.max || 160;
    const g = new THREE.IcosahedronGeometry(1, o.detail ?? 2); const p = g.attributes.position; const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); uv[i * 2] = .5 + Math.atan2(z, x) / (Math.PI * 2); uv[i * 2 + 1] = .5 + Math.asin(clamp(y, -1, 1)) / Math.PI; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const aCase = new THREE.InstancedBufferAttribute(new Float32Array(max), 1), aEcr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    g.setAttribute('aCase', aCase); g.setAttribute('aEcrase', aEcr);
    const tex = KIT.texture('rf-fruits-peaux', { raccord: false, aplatir: false });
    const mat = new THREE.MeshStandardMaterial({ map: tex.couleur, roughness: .42, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCase, aEcrase; varying float vEcr;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(mod(aCase, 3.), 2. - floor(aCase / 3.)) / 3. + clamp(uv, .03, .97) / 3.;\n#endif\n vEcr = aEcrase;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n { float e = aEcrase; vec3 n0 = normalize(position); float bosse = sin(n0.x * 9. + n0.z * 7.) * sin(n0.y * 8. + n0.x * 5.); transformed *= 1. - e * .38; transformed.y *= 1. - e * .45; transformed += n0 * bosse * e * .12; transformed.y -= e * .35; }');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEcr;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .18, vEcr);')
        .replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(1., .7, vEcr);');
    };
    mat.customProgramCacheKey = () => 'rffruit';
    const mesh = new THREE.InstancedMesh(g, mat, max); mesh.count = 0; mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    const etat = []; const libres = []; const m4 = new THREE.Matrix4(); const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero);
    const poser = (i) => {
      const e = etat[i]; if (!e || !e.actif) { mesh.setMatrixAt(i, zero); } else {
        const F = KIT.FRUITS[e.type] || KIT.FRUITS.figue; const s = F.taille * e.s;
        m4.compose(new THREE.Vector3(e.x, e.y + s * F.forme[1] * (1 - e.k * .7), e.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(e.rx, e.ry, 0)), new THREE.Vector3(s * F.forme[0], s * F.forme[1], s * F.forme[2]));
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    const R = {
      mesh,
      ajouter(type, x, y, z, s) {
        let i = libres.length ? libres.pop() : etat.length; if (i >= max) return -1;
        const F = KIT.FRUITS[type] || KIT.FRUITS.figue;
        etat[i] = { actif: true, type, x, y, z, s: s || 1, k: 0, ry: Math.random() * 6.28, rx: (Math.random() - .5) * .5 };
        aCase.setX(i, F.case); aCase.needsUpdate = true; aEcr.setX(i, 0); aEcr.needsUpdate = true;
        mesh.count = Math.max(mesh.count, i + 1); poser(i); return i;
      },
      placer(i, x, y, z, ry) { const e = etat[i]; if (!e) return; e.x = x; e.y = y; e.z = z; if (ry !== undefined) e.ry = ry; poser(i); },
      ecraser(i, k) { const e = etat[i]; if (!e) return; e.k = clamp(k); aEcr.setX(i, e.k); aEcr.needsUpdate = true; poser(i); },
      retirer(i) { const e = etat[i]; if (!e || !e.actif) return; e.actif = false; libres.push(i); poser(i); },
      vider() { for (let i = 0; i < etat.length; i++) if (etat[i] && etat[i].actif) R.retirer(i); },
      type: (i) => etat[i] && etat[i].type, etat: (i) => etat[i],
      actifs: () => etat.reduce((n, e) => n + (e && e.actif ? 1 : 0), 0),
    };
    return R;
  };

  // ═════════════════════════ bauge ═════════════════════════
  /* KIT.creerBauge(o) : la cuvette où l'on entasse les fruits, puis où l'on rebondit et se roule.
     o = { centre: {x,y,z} (y = fond), rayon, profondeur, capacite (fruits), types: ['figue','datte'], materiauBord, hauteur(x,z) }
     → { groupe, centre, rayon, fond, capacite, places, niveau, fruits, remplir(k), ajouter(type) → n, ecraser(k), vider(k),
         eclabousser(x, z, force), surface(x, z), couleurPuree (THREE.Color), animer(dt) } */
  KIT.creerBaugeV1 = function (o) {
    const THREE = T(); o = o || {};
    const C = o.centre || { x: 0, y: 0, z: 0 }, R = o.rayon || 1.6, prof = o.profondeur || .45, cap = o.capacite || 40;
    const groupe = new THREE.Group(); groupe.name = 'bauge';
    const VIS = o.visuel || 5, MV = cap * VIS;   // instances visibles par fruit compté
    const fruits = KIT.creerFruits({ max: MV + 8, detail: 1 }); groupe.add(fruits.mesh);
    // la cuvette d'argile creusée : fond en creux, bord en bourrelet, raccord en pente douce au sol (o.cuvette = { materiau })
    const fondA = (r) => prof * Math.pow(Math.min(1, r / R), 2.2) * .95;
    if (o.cuvette) {
      const NA = 64, NR = 18, pos = [], col = [], idx = [];
      for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) {
        const a = i / NA * Math.PI * 2, t = j / NR; const rr = t * (R + .6); const x = C.x + Math.cos(a) * rr, z = C.z + Math.sin(a) * rr;
        const bruit = KIT.bruit2(Math.cos(a) * 3 + rr, Math.sin(a) * 3) * .025;
        let y;
        if (rr <= R) y = C.y + fondA(rr);
        else { const u = (rr - R) / .6; const sol = o.hauteur ? o.hauteur(x, z) : C.y + prof; const crete = C.y + prof + .09; y = u < .3 ? mix(C.y + prof, crete, u / .3) : mix(crete, sol - .015, lisse(.3, 1, u)); }
        pos.push(x, y + (j < NR ? bruit : 0), z);
        const hum = rr < R ? .62 + .38 * (rr / R) : .9 + .1 * Math.min(1, (rr - R) / .3); col.push(hum, hum * .96, hum * .93);
      }
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a0 = j * (NA + 1) + i, b0 = a0 + 1, c0 = a0 + NA + 1, d0 = c0 + 1; idx.push(a0, b0, c0, b0, d0, c0); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      const mc = new THREE.Mesh(g, o.cuvette.materiau); mc.receiveShadow = true; mc.name = 'cuvette'; groupe.add(mc);
    }
    // purée : surface bosselée, opaque et brillante, qui monte dans la cuvette
    const tp = KIT.texture('rf-puree');
    const gP = (() => { const NA = 48, NR = 10, pos = [], uv = [], idx = []; for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, t = j / NR; const x = Math.cos(a) * t, z = Math.sin(a) * t; const b = (KIT.bruit2(x * 5, z * 5) * .5 + KIT.bruit2(x * 13, z * 13) * .25) * (1 - t * t); pos.push(x, b, z); uv.push(.5 + x * .5, .5 + z * .5); } for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a0 = j * (NA + 1) + i, b0 = a0 + 1, c0 = a0 + NA + 1, d0 = c0 + 1; idx.push(a0, b0, c0, b0, d0, c0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
    const mP = new THREE.MeshStandardMaterial({ map: tp.couleur, normalMap: tp.normale, roughness: .22, metalness: 0 });
    mP.normalScale.set(.8, .8);
    const puree = new THREE.Mesh(gP, mP); puree.receiveShadow = true; puree.visible = false; groupe.add(puree);
    // le tas : un dôme de fruits mêlés qui remplit la cuvette par le fond (il ne déborde jamais : il s'arrête là où la paroi le rejoint)
    const gT = gP.clone(); const baseT = gT.attributes.position.array.slice();
    { const uvT = gT.attributes.uv; for (let k = 0; k < uvT.count; k++) uvT.setXY(k, uvT.getX(k) * 2.5, uvT.getY(k) * 2.5); }
    const mT = new THREE.MeshStandardMaterial({ map: tp.couleur, normalMap: tp.normale, roughness: .55, metalness: 0, color: 0xa88878 });
    const tas = new THREE.Mesh(gT, mT); tas.receiveShadow = true; tas.castShadow = true; tas.visible = false; groupe.add(tas);
    const niveauY = (nv) => C.y + prof * .78 * Math.pow(clamp(nv), .8);
    const bordA = (yL) => R * Math.pow(clamp((yL - C.y) / (prof * .95)), 1 / 2.2);
    // éclaboussures : points recyclés
    const NE = 220, eP = new Float32Array(NE * 3), eV = new Float32Array(NE * 3), eT = new Float32Array(NE), eC = new Float32Array(NE * 3);
    const gE = new THREE.BufferGeometry(); gE.setAttribute('position', new THREE.BufferAttribute(eP, 3)); gE.setAttribute('color', new THREE.BufferAttribute(eC, 3));
    const mE = new THREE.PointsMaterial({ size: .06, vertexColors: true, transparent: true, opacity: .95, depthWrite: false, sizeAttenuation: true });
    const goutt = new THREE.Points(gE, mE); goutt.frustumCulled = false; groupe.add(goutt); let eI = 0;
    for (let i = 0; i < NE; i++) eP[i * 3 + 1] = -99;
    // places autour (cercles concentriques : les petits devant)
    const places = []; let rr = R + .55, anneau = 0;
    while (places.length < (o.places || 90)) { const n = Math.floor(2 * Math.PI * rr / .62); for (let k = 0; k < n && places.length < (o.places || 90); k++) { const a = (k + anneau * .5) / n * Math.PI * 2; const x = C.x + Math.cos(a) * rr, z = C.z + Math.sin(a) * rr; places.push({ x, y: o.hauteur ? o.hauteur(x, z) : C.y + prof, z, anneau }); } rr += .62; anneau++; }
    const B = {
      groupe, centre: { x: C.x, y: C.y, z: C.z }, rayon: R, fond: C.y, profondeur: prof, capacite: cap, places, niveau: 0, ecrase: 0, fruits: [],
      couleurPuree: new THREE.Color(0xb83a3a), types: o.types || ['figue', 'datte'],
      // le tas de fruits monte (k = fraction de la capacité) ; ajoute ou retire des instances
      n: 0,
      remplir(k) {
        const n = Math.round(clamp(k) * cap);
        while (B.n < n) B.ajouter(B.types[B.n % B.types.length], true);
        while (B.n > n) { B.n--; for (let v = 0; v < VIS; v++) { const i = B.fruits.pop(); if (i !== undefined) fruits.retirer(i); } }
        B.niveau = B.n / cap; B._placer(); B._majPuree();
      },
      ajouter(type, silencieux) {
        if (B.n >= cap) return B.n;
        for (let v = 0; v < VIS; v++) {
          const q = B.fruits.length; const t = v === 0 ? type : B.types[(q * 7 + v) % B.types.length];
          const i = fruits.ajouter(t, C.x, C.y, C.z, 1.35 + Math.random() * .45); if (i >= 0) { B.fruits.push(i); B._param[i] = [q * 2.39996 + Math.random() * .4, Math.sqrt(Math.random())]; if (B.ecrase > 0) fruits.ecraser(i, 0); }
        }
        B.n++; B.niveau = B.n / cap; if (!silencieux) B._placer(); B._majPuree(); return B.n;
      },
      _param: {},
      // hauteur du dessus du tas à la distance r du centre
      dessusTas(r) { const yL = niveauY(B.niveau), rb = bordA(yL); if (r > rb || B.niveau <= 0) return null; const dome = (.06 + .14 * B.niveau) * (1 - B.ecrase * .85); return yL + dome * (1 - (r / Math.max(rb, .01)) ** 2); },
      _placer() {
        const yL = niveauY(B.niveau), rb = bordA(yL);
        // dôme du tas
        if (B.niveau > .01) { const pa = gT.attributes.position; const dome = (.06 + .14 * B.niveau) * (1 - B.ecrase * .85);
          for (let k = 0; k < pa.count; k++) { const x = baseT[k * 3], bz = baseT[k * 3 + 2], t = Math.hypot(x, bz); pa.setXYZ(k, C.x + x * rb, yL + dome * (1 - t * t) + baseT[k * 3 + 1] * .05 * (1 - t), C.z + bz * rb); }
          pa.needsUpdate = true; gT.computeVertexNormals(); gT.computeBoundingSphere(); tas.visible = B.ecrase < .7; } else tas.visible = false;
        // les fruits posés dessus
        for (const i of B.fruits) { const pr = B._param[i]; if (!pr) continue; const r = pr[1] * rb * .94; const x = C.x + Math.cos(pr[0]) * r, z = C.z + Math.sin(pr[0]) * r; const y = (B.dessusTas(r) ?? (C.y + fondA(r))) - .02; fruits.placer(i, x, y, z); }
      },
      fondA,
      // les juvéniles rebondissent : k = fraction écrasée ; la purée monte, les fruits s'aplatissent et s'enfoncent
      ecraser(k) {
        B.ecrase = clamp(k);
        B.fruits.forEach((i, q) => { const seuil = (q * 0.618) % 1; fruits.ecraser(i, clamp((B.ecrase - seuil * .6) / .4)); });
        B._placer(); B._majPuree();
      },
      // la bauge se vide (k = fraction restante) : fruits et purée descendent
      vider(k) {
        k = clamp(k ?? 0); const n = Math.round(B.n * k);
        while (B.n > n) { B.n--; for (let v = 0; v < VIS; v++) { const i = B.fruits.pop(); if (i !== undefined) fruits.retirer(i); } }
        B.ecrase *= k; if (k <= 0) B.ecrase = 0;
        B.niveau = B.n / cap; B._placer(); B._majPuree();
      },
      _majPuree() {
        // couleur moyenne des fruits présents
        if (B.fruits.length) { const c = new THREE.Color(0, 0, 0); for (const i of B.fruits) c.add(new THREE.Color(KIT.FRUITS[fruits.type(i)]?.puree || '#b83a3a')); c.multiplyScalar(1 / B.fruits.length); B.couleurPuree.copy(c); }
        // la purée monte au niveau du tas quand les petits l'écrasent ; elle reste dans la cuvette
        const yP = B.niveau > .01 ? niveauY(B.niveau) + (.06 + .14 * B.niveau) * (1 - B.ecrase * .85) * .35 * (1 - B.ecrase) + .012 : C.y + .015;
        const r = bordA(yP) * .995;
        puree.position.set(C.x, yP, C.z); puree.scale.set(Math.max(.05, r), .05 + .08 * B.ecrase, Math.max(.05, r)); mP.color.copy(B.couleurPuree).lerp(new THREE.Color(1, 1, 1), .5);
        mT.color.copy(B.couleurPuree).lerp(new THREE.Color(.55, .45, .4), .55);
        puree.visible = B.ecrase > .12;
      },
      surface(x, z) { const r = Math.hypot(x - C.x, z - C.z); if (r > R) return o.hauteur ? o.hauteur(x, z) : C.y + prof; const base = C.y + fondA(r); const t = B.dessusTas(r); return Math.max(base, t ?? base, puree.visible ? puree.position.y : base); },
      eclabousser(x, z, force) {
        force = force ?? 1; const n = Math.round(10 + force * 16); const c = B.couleurPuree;
        for (let q = 0; q < n; q++) { const i = eI++ % NE; const a = Math.random() * 6.283, v = (.8 + Math.random() * 1.6) * force;
          eP[i * 3] = x; eP[i * 3 + 1] = B.surface(x, z) + .05; eP[i * 3 + 2] = z; eV[i * 3] = Math.cos(a) * v * .6; eV[i * 3 + 1] = 1.2 + Math.random() * 2 * force; eV[i * 3 + 2] = Math.sin(a) * v * .6; eT[i] = 1.2;
          const t = .75 + Math.random() * .4; eC[i * 3] = c.r * t; eC[i * 3 + 1] = c.g * t; eC[i * 3 + 2] = c.b * t; }
        gE.attributes.color.needsUpdate = true;
      },
      animer(dt) {
        let actif = false;
        for (let i = 0; i < NE; i++) { if (eT[i] <= 0) continue; actif = true; eT[i] -= dt; eV[i * 3 + 1] -= 9.8 * dt; eP[i * 3] += eV[i * 3] * dt; eP[i * 3 + 1] += eV[i * 3 + 1] * dt; eP[i * 3 + 2] += eV[i * 3 + 2] * dt; const s = B.surface(eP[i * 3], eP[i * 3 + 2]); if (eP[i * 3 + 1] < s) { eP[i * 3 + 1] = s + .005; eV[i * 3] *= .2; eV[i * 3 + 1] = 0; eV[i * 3 + 2] *= .2; } if (eT[i] <= 0) eP[i * 3 + 1] = -99; }
        if (actif) gE.attributes.position.needsUpdate = true;
      },
      reservoir: fruits,
    };
    return B;
  };

  // ═════════════════════════ eau ═════════════════════════
  /* KIT.creerEau({ geometrie (plan horizontal, y = surface), couleurFond, couleurProfonde, ecoulement: [dx, dz] (0 = mare), clarte })
     → Mesh (transparent, reflets de l'environnement, rides animées par KIT.u.temps). La profondeur peut venir de l'attribut color.r. */
  KIT.creerEauV1 = function (o) {
    const THREE = T(); o = o || {};
    const m = new THREE.MeshStandardMaterial({ color: coul(o.couleur ?? 0x3e6a66), roughness: .06, metalness: 0, transparent: true, opacity: o.opacite ?? .78, envMapIntensity: 1.3, depthWrite: false });
    const U = { uRfT: KIT.u.temps, uRfFlux: { value: new THREE.Vector2(...(o.ecoulement || [0, 0])) }, uRfFond: { value: coul(o.couleurFond ?? 0x8a7a5a) } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRfP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n' + VS_POS);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRfP; uniform float uRfT; uniform vec2 uRfFlux; uniform vec3 uRfFond;\n' + GLSL_BRUIT +
        `float rfOnde(vec2 p){ vec2 f = uRfFlux * uRfT; return rfN3(vec3(p * 3.1 - f * 1.3, uRfT * .45)) * .6 + rfN3(vec3(p * 7.7 - f * 2.1, uRfT * .9 + 3.)) * .3 + rfN3(vec3(p * 17. - f * 3., uRfT * 1.6 + 7.)) * .1; }`)
        .replace('#include <normal_fragment_maps>', `{ float e = .03; float h0 = rfOnde(vRfP.xz); vec2 gd = vec2(rfOnde(vRfP.xz + vec2(e, 0.)) - h0, rfOnde(vRfP.xz + vec2(0., e)) - h0) / e;
          vec3 nw = normalize(vec3(-gd.x * .06, 1., -gd.y * .06)); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }`)
        .replace('#include <opaque_fragment>', `{ vec3 V = normalize(cameraPosition - vRfP); float fr = pow(abs(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.)), 4.);
          diffuseColor.a = mix(diffuseColor.a * .55, 1., fr * .7); outgoingLight = mix(outgoingLight + uRfFond * .08, outgoingLight, .5); }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'rfeau';
    const mesh = new THREE.Mesh(o.geometrie, m); mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'eau';
    return mesh;
  };

  // ═════════════════════════ touffes et cartes ═════════════════════════
  /* KIT.carteBrins(o) → CanvasTexture RGBA de brins (herbes, joncs) en éventail, raccord inutile.
     o = { brins, couleurs: [base, pointe], largeur (px), courbure, epis (fleurs/épis au bout : couleur ou null), taille } */
  KIT.carteBrins = function (o) {
    const THREE = T(); o = o || {}; const N = o.taille || 256; const r = alea(o.graine ?? 3);
    const cv = document.createElement('canvas'); cv.width = cv.height = N; const ctx = cv.getContext('2d');
    const nb = o.brins || 26; const [c0, c1] = o.couleurs || ['#5a6a2a', '#c8c070'];
    for (let i = 0; i < nb; i++) {
      const x0 = N * (.5 + (r() - .5) * .35), h = N * (.55 + r() * .43), lean = (r() - .5) * N * (o.courbure ?? .5), w = (o.largeur || 4) * (.6 + r() * .8);
      const g = ctx.createLinearGradient(0, N, 0, N - h); g.addColorStop(0, c0); g.addColorStop(1, r() < .3 ? '#d8c890' : c1);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - w / 2, N); ctx.quadraticCurveTo(x0 + lean * .3, N - h * .6, x0 + lean, N - h); ctx.quadraticCurveTo(x0 + lean * .3 + w * .2, N - h * .6, x0 + w / 2, N); ctx.fill();
      if (o.epis && r() < .5) { ctx.fillStyle = o.epis; ctx.beginPath(); ctx.ellipse(x0 + lean, N - h, w * .8, w * 2.4, Math.atan2(lean, h) * .8, 0, Math.PI * 2); ctx.fill(); }
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  /* KIT.creerTouffes({ carte, positions: [{x,y,z,s,r}], largeur, hauteur, teinte, plans (2 ou 3), souplesse }) → InstancedMesh
     (cartes croisées, normales tournées vers le haut pour une lumière douce) */
  KIT.creerTouffesV1 = function (o) {
    const THREE = T(); o = o || {}; const nP = o.plans || 3, L = o.largeur || .5, H = o.hauteur || .45;
    const geos = [];
    for (let k = 0; k < nP; k++) { const g = new THREE.PlaneGeometry(L, H, 1, 3); g.translate(0, H / 2, 0); g.rotateY(k / nP * Math.PI); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); geos.push(g); }
    const g = KIT.fusionner(geos);
    const mat = o.materiau || KIT.materiauVegetal({ carte: o.carte, teinte: o.teinte, souplesse: o.souplesse ?? .6 });
    const mats = (o.positions || []).map((p) => KIT.matrice(p.x, p.y, p.z, p.r ?? 0, p.s ?? 1));
    const im = KIT.instances(g, mat, mats, { ombre: o.ombre ?? false }); im.name = o.nom || 'touffes';
    return im;
  };

  // ═════════════════════════ graphe de déplacement ═════════════════════════
  /* KIT.creerGraphe() → { points: [{x,y,z,id,genre}], aretes: [{id,a,b,i,j,style,chemin,longueur,sens,courbe(f)}],
       point(p, genre) → id, relier(a, b, style, { chemin, sens }) → arête, voisins(id), chemin(a, b) → [ids],
       plusProche(x, y, z, filtre) → id }.
     Styles (lus par rf-mouvement.js) : 'walk' (marche), 'tube' (tunnel, passage), 'chute' (glissade, sens a → b),
     'steps' (marches, rochers), 'saut' (cheminée, rebord : on saute). sens : 0 = deux sens, 1 = seulement de a vers b. */
  KIT.creerGraphe = function () {
    const G = { points: [], aretes: [] };
    G.point = function (p, genre) { const id = G.points.length; G.points.push({ x: p.x, y: p.y, z: p.z, id, genre: genre || p.genre || 'sol' }); return id; };
    G.relier = function (a, b, style, o) {
      o = o || {}; const A = G.points[a], B = G.points[b]; const ch = o.chemin || [A, B].map((p) => ({ x: p.x, y: p.y, z: p.z }));
      let L = 0; const cum = [0]; for (let i = 1; i < ch.length; i++) { L += Math.hypot(ch[i].x - ch[i - 1].x, ch[i].y - ch[i - 1].y, ch[i].z - ch[i - 1].z); cum.push(L); }
      const courbe = (f) => { const d = clamp(f) * L; let i = 1; while (i < ch.length - 1 && cum[i] < d) i++; const t = (d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return { x: mix(ch[i - 1].x, ch[i].x, t), y: mix(ch[i - 1].y, ch[i].y, t), z: mix(ch[i - 1].z, ch[i].z, t) }; };
      const e = { id: G.aretes.length, a, b, i: a, j: b, style: style || 'walk', chemin: ch, longueur: Math.max(.05, L), sens: o.sens || 0, courbe };
      G.aretes.push(e); return e;
    };
    G.voisins = (id) => G.aretes.filter((e) => e.a === id || (e.b === id && !e.sens)).map((e) => (e.a === id ? e.b : e.a));
    G.plusProche = function (x, y, z, filtre) { let best = -1, bd = Infinity; for (const p of G.points) { if (filtre && !filtre(p)) continue; const d = (p.x - x) ** 2 + (p.z - z) ** 2 + 2 * (p.y - y) ** 2; if (d < bd) { bd = d; best = p.id; } } return best; };
    G.chemin = function (a, b) { // Dijkstra simple
      const n = G.points.length, D = new Float64Array(n).fill(Infinity), Pr = new Int32Array(n).fill(-1), vu = new Uint8Array(n); D[a] = 0;
      for (;;) { let u = -1, m = Infinity; for (let i = 0; i < n; i++) if (!vu[i] && D[i] < m) { m = D[i]; u = i; } if (u < 0 || u === b) break; vu[u] = 1;
        for (const e of G.aretes) { let v = -1; if (e.a === u) v = e.b; else if (e.b === u && !e.sens) v = e.a; if (v < 0) continue; const c = D[u] + e.longueur; if (c < D[v]) { D[v] = c; Pr[v] = u; } } }
      if (D[b] === Infinity) return null; const l = []; for (let v = b; v >= 0; v = Pr[v]) l.unshift(v); return l;
    };
    return G;
  };

  // ═════════════════════════ ciel ═════════════════════════
  /* KIT.creerCiel({ rayon, image, imageNuit, horizonV, hautV }) → { mesh, regler(amb) }
     Dôme qui suit la caméra (dessiné en premier, sans profondeur). Dégradé physique simplifié + halo du soleil ;
     l'image panoramique (raccordable à gauche et à droite) s'y pose dès qu'elle est là (horizon à la ligne horizonV,
     mesurée du haut ; hautV = élévation en radians du haut de l'image). amb = sortie de ambiance(h) du décor. */
  KIT.creerCiel = function (o) {
    const THREE = T(); o = o || {}; const R = o.rayon || 450;
    const U = {
      uZen: { value: new THREE.Color(0x3a6aa8) }, uHor: { value: new THREE.Color(0xf0c890) }, uSol: { value: new THREE.Color(0xc09060) },
      uSoleil: { value: new THREE.Vector3(.5, .2, .5).normalize() }, uSolC: { value: new THREE.Color(0xffe0b0) }, uNuit: { value: 0 },
      tJour: { value: null }, tNuit: { value: null }, uImg: { value: new THREE.Vector2(0, 0) }, uExpo: { value: 1 },
      uImgJ: { value: new THREE.Vector3(o.horizonV ?? .8, o.hautV ?? 1.05, o.tours ?? 2) }, uImgN: { value: new THREE.Vector3(o.horizonVNuit ?? o.horizonV ?? .8, o.hautVNuit ?? o.hautV ?? 1.05, o.tours ?? 2) },
    };
    const vide = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); vide.needsUpdate = true; U.tJour.value = vide; U.tNuit.value = vide;
    const charger = (nom, cle, k) => {
      const src = IMG(nom); if (!src) return;
      KIT.chargerImage(src, { panorama: true, raccord: 'x', taille: 1536 }).then((r) => { if (!r) return; const t = new THREE.CanvasTexture(r.couleur); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; U[cle].value = t; U.uImg.value[k] = 1; });
    };
    if (o.image) charger(o.image, 'tJour', 'x'); if (o.imageNuit) charger(o.imageNuit, 'tNuit', 'y');
    const mat = new THREE.ShaderMaterial({
      uniforms: U, depthWrite: false, depthTest: false, side: THREE.BackSide, fog: false,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * .99999; }`,
      fragmentShader: `varying vec3 vD; uniform vec3 uZen, uHor, uSol, uSoleil, uSolC; uniform float uNuit, uExpo; uniform sampler2D tJour, tNuit; uniform vec2 uImg; uniform vec3 uImgJ, uImgN;
${GLSL_BRUIT}
void main(){
  vec3 d = normalize(vD); float e = d.y;
  vec3 c = mix(uHor, uZen, pow(clamp(e * 1.25, 0., 1.), .9));
  c = mix(c, uSol, smoothstep(0., -.12, e));
  float cs = max(dot(d, uSoleil), 0.);
  c += uSolC * (pow(abs(cs), 6.) * .35 + pow(cs, 64.) * .6) * (1. - uNuit * .8);
  c += uSolC * smoothstep(.9994, .9998, cs) * 6. * (1. - uNuit);
  float az = atan(d.x, -d.z) / 6.2831853 + .5; float el = asin(clamp(e, -1., 1.));
  if (uImg.x > 0. || uImg.y > 0.) {
    // v mesuré du haut (0) vers le bas ; l'image fait « tours » fois le tour de l'horizon
    float vj = uImgJ.x - el / uImgJ.y * uImgJ.x, vn = uImgN.x - el / uImgN.y * uImgN.x;
    vec3 cj = texture2D(tJour, vec2(az * uImgJ.z, 1. - clamp(vj, 0., 1.))).rgb, cn = texture2D(tNuit, vec2(az * uImgN.z, 1. - clamp(vn, 0., 1.))).rgb;
    float kj = uImg.x * smoothstep(-.05, .0, el) * (1. - smoothstep(uImgJ.y * .85, uImgJ.y, el));
    float kn = uImg.y * smoothstep(-.2, -.1, el) * (1. - smoothstep(uImgN.y * .85, uImgN.y, el));
    vec3 cJ = mix(c, cj * uExpo, kj), cN = mix(c, cn * uExpo, kn);
    c = mix(cJ, cN, uNuit);
  }
  // étoiles la nuit
  vec3 cell = floor(d * 260.); float hs = rfH3(cell); vec3 f = fract(d * 260.) - .5;
  c += vec3(.8, .85, 1.) * smoothstep(.996, 1., hs) * smoothstep(.42, 0., length(f)) * smoothstep(0., .15, e) * uNuit * 1.4;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), mat); mesh.frustumCulled = false; mesh.renderOrder = -10; mesh.name = 'ciel';
    mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); };
    return {
      mesh, uniformes: U,
      regler(a) { if (!a) return; U.uZen.value.copy(a.cielZenith || a.cielHaut); U.uHor.value.copy(a.cielHorizon || a.brumeCouleur); U.uSol.value.copy(a.cielBas); U.uSoleil.value.copy(a.soleilDir); U.uSolC.value.copy(a.soleilCouleur); U.uNuit.value = a.nuit; U.uExpo.value = a.expoCiel ?? 1; },
    };
  };

  // interpolation d'une table d'ambiances (clés triées par heure ∈ [0,1), boucle) → fonction h → ambiance
  KIT.ambiances = function (cles) {
    const THREE = T();
    const C = cles.map((k) => { const r = { h: k.h }; for (const n in k) if (n !== 'h') r[n] = typeof k[n] === 'string' ? new THREE.Color(k[n]) : k[n]; return r; });
    return function (h) {
      h = ((h % 1) + 1) % 1; let i = 0; while (i < C.length - 1 && C[i + 1].h <= h) i++;
      const a = C[i], b = C[(i + 1) % C.length]; const span = ((b.h - a.h) + 1) % 1 || 1; const t = lisse(0, 1, (((h - a.h) + 1) % 1) / span);
      const r = {}; for (const n in a) { if (n === 'h') continue; const va = a[n], vb = b[n]; r[n] = va && va.isColor ? va.clone().lerp(vb, t) : typeof va === 'number' ? mix(va, vb, t) : va; }
      return r;
    };
  };


  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // ═════════════════════════ v2 : kit LOW POLY (contrat : refuge2/KIT-LOWPOLY.md) ═════════════════════════
  // Un seul matériau éclairé par sommet (hémisphère + soleil + contre-jour, comme les structures de la version reçue),
  // couleurs de sommets, facettes, aucune ombre portée, aucune texture de matière ; une toile peinte par décor.
  // ═════════════════════════════════════════════════════════════════════════════════════════════

  // sRGB → linéaire (les couleurs de sommets sont linéaires, la sortie passe par colorspace_fragment)
  const s2l = (c) => (c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4));
  function lin(hex) { const c = parseInt(String(hex).replace('#', ''), 16); return [s2l((c >> 16 & 255) / 255), s2l((c >> 8 & 255) / 255), s2l((c & 255) / 255)]; }
  const melange3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const fois3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  // uniformes partagés du matériau commun (créés au premier besoin : il faut THREE)
  function assurerU() {
    const THREE = T(); const u = KIT.u;
    if (u.soleilDir) return u;
    u.vent.value = u.vent.value || new THREE.Vector2(.08, .04);
    Object.assign(u, {
      soleilDir: { value: new THREE.Vector3(-5.4, 8.5, 4.2).normalize() },
      soleil: { value: new THREE.Color(0xfff0cd).multiplyScalar(2.12 / Math.PI) },
      ciel: { value: new THREE.Color(0xfff0d6).multiplyScalar(2.08 / Math.PI) },
      sol: { value: new THREE.Color(0x767c57).multiplyScalar(2.08 / Math.PI) },
      contre: { value: new THREE.Color(0x95b6e6).multiplyScalar(.72 / Math.PI) },
      contreDir: { value: new THREE.Vector3(6, 5, -6.8).normalize() },
      brume: { value: new THREE.Color(0xe8c89a) },
      brumeZ: { value: new THREE.Vector3(-4, -14, 0) },
      lueurChaude: { value: new THREE.Color(1, .55, .22) },
      lueurs: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -99, 0, 1)) },
      lueursC: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) },
      flaque: { value: new THREE.Vector4(0, 0, 2, 0) },
    });
    return u;
  }
  KIT.assurerU = assurerU;

  const VS_LP = `
uniform float uTemps, uNuit, uSouple; uniform vec2 uVent;
uniform vec3 uSoleilDir, uSoleil, uCiel, uSol, uContre, uContreDir, uBrume, uBrumeZ, uLueurChaude;
uniform vec4 uLueurs[4]; uniform vec3 uLueursC[4]; uniform vec4 uFlaque;
attribute float aLueur;
#ifdef SOUPLE_ATTR
attribute float aSouple;
#endif
#ifdef ECRASE
attribute float aEcrase;
#endif
varying vec3 vC; varying float vB;
#ifdef CARTE
uniform vec4 uCarteRect; varying vec2 vUvC;
#endif
void main(){
  vec3 p = position;
#ifdef ECRASE
  { float e = aEcrase; vec3 n0 = normalize(position); float bosse = sin(n0.x * 9. + n0.z * 7.) * sin(n0.y * 8. + n0.x * 5.);
    p *= 1. - e * .38; p.y *= 1. - e * .45; p += n0 * bosse * e * .12; p.y -= e * .35; }
#endif
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
#endif
  vec4 w = m * vec4(p, 1.);
#ifdef SOUPLE
  {
#ifdef SOUPLE_ATTR
    float k = uSouple * aSouple;
#else
    float k = uSouple * max(p.y, 0.) * max(p.y, 0.);
#endif
    float ph = uTemps * 1.7 + w.x * 1.3 + w.z * .9;
    w.xz += uVent * k * (1. + .45 * sin(ph)) + vec2(sin(ph * 1.9), cos(ph * 1.3)) * k * .02; }
#endif
  vec3 n = normalize(mat3(m) * normal);
  vec3 alb = color;
#ifdef USE_INSTANCING_COLOR
  alb *= instanceColor;
#endif
  vec3 L = mix(uSol, uCiel, n.y * .5 + .5);
  float d = dot(n, uSoleilDir);
  L += uSoleil * max(d * .75 + .25, 0.);
  L += uContre * max(dot(n, uContreDir), 0.);
  for (int i = 0; i < 4; i++) {
    vec3 dl = uLueurs[i].xyz - w.xyz; float a = max(0., 1. - length(dl) / uLueurs[i].w);
    L += uLueursC[i] * a * a * (.35 + .65 * max(dot(n, normalize(dl + 1e-4)), 0.));
  }
  vec2 fq = (w.xz - uFlaque.xy) / uFlaque.z; L += uLueurChaude * exp(-dot(fq, fq)) * uFlaque.w;
  vec3 c = alb * L + uLueurChaude * alb * aLueur * (.12 + .7 * uNuit);
  vB = clamp((uBrumeZ.x - w.z) / max(.01, uBrumeZ.x - uBrumeZ.y), 0., 1.) * uBrumeZ.z;
  vC = c;
#ifdef CARTE
#ifdef CARTE_XY
  vUvC = (w.xy - uCarteRect.xy) / (uCarteRect.zw - uCarteRect.xy);
#else
  vUvC = (w.xz - uCarteRect.xy) / (uCarteRect.zw - uCarteRect.xy);
#endif
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
  const FS_LP = `
uniform vec3 uBrume; uniform float uOpacite;
varying vec3 vC; varying float vB;
#ifdef CARTE
uniform sampler2D uCarte; varying vec2 vUvC;
#endif
void main(){
  vec3 c = vC;
#ifdef CARTE
  c *= texture2D(uCarte, vUvC).rgb;
#endif
  gl_FragColor = vec4(mix(c, uBrume, vB), uOpacite);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
  const cacheMatLP = {};
  // KIT.materiauLP({ souple, double, transparent, instanceCouleur, ecrase }) → ShaderMaterial partagé
  KIT.materiauLP = function (o) {
    const THREE = T(); o = o || {}; const u = assurerU();
    const cle = [o.souple || 0, o.soupleAttr ? 1 : 0, o.double ? 1 : 0, o.transparent || 0, o.ecrase ? 1 : 0, o.carte ? o.carte.uuid + (o.carteAxe || '') : 0].join(':');
    if (cacheMatLP[cle]) return cacheMatLP[cle];
    const defines = {}; if (o.souple) defines.SOUPLE = 1; if (o.souple && o.soupleAttr) defines.SOUPLE_ATTR = 1; if (o.ecrase) defines.ECRASE = 1; if (o.carte) defines.CARTE = 1; if (o.carte && o.carteAxe === 'xy') defines.CARTE_XY = 1;
    const m = new THREE.ShaderMaterial({
      defines, vertexColors: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide, fog: false, lights: false,
      transparent: !!o.transparent, depthWrite: !o.transparent,
      uniforms: {
        uTemps: u.temps, uNuit: u.nuit, uVent: u.vent, uSouple: { value: o.souple || 0 },
        uSoleilDir: u.soleilDir, uSoleil: u.soleil, uCiel: u.ciel, uSol: u.sol, uContre: u.contre, uContreDir: u.contreDir,
        uBrume: u.brume, uBrumeZ: u.brumeZ, uLueurChaude: u.lueurChaude, uLueurs: u.lueurs, uLueursC: u.lueursC, uFlaque: u.flaque,
        uOpacite: { value: o.transparent || 1 },
        uCarte: { value: o.carte || null }, uCarteRect: { value: new THREE.Vector4(...(o.carteRect || [-1, -1, 1, 1])) },
      },
      vertexShader: VS_LP, fragmentShader: FS_LP,
    });
    m.name = 'rf-lowpoly'; m.userData.lowpoly = true;
    cacheMatLP[cle] = m; return m;
  };

  // Un maillage vide par programme du refuge : de quoi compiler les matériaux communs avant que le décor soit construit.
  KIT.modelesLP = function () {
    const THREE = T(); KIT.assurerU(); const g = new THREE.BufferGeometry(), t = new THREE.Texture(), M = KIT.materiauLP;
    for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3), 3));   // three.js choisit le programme selon la présence de ces attributs
    const inst = new THREE.InstancedMesh(g, M({ ecrase: true }), 1); inst.setColorAt(0, new THREE.Color());
    return [new THREE.Mesh(g, M({ double: true })), new THREE.Mesh(g, M({ carte: t })), new THREE.Mesh(g, M({ carte: t, carteAxe: 'xy' })), new THREE.Mesh(g, M({ souple: 3, double: true })), inst];
  };
  // Décor quitté pour de bon : ses peintures et leurs matériaux partent (les autres matériaux du kit restent partagés).
  KIT.oublierCartes = function (racine) {
    racine.traverse((o) => { const m = o.material, c = m && m.userData && m.userData.lowpoly && m.uniforms.uCarte.value; if (!c) return; c.dispose(); m.dispose(); for (const k in cacheMatLP) if (cacheMatLP[k] === m) delete cacheMatLP[k]; });
  };

  // ─── géométries à facettes (non indexées, normales plates) avec couleurs de sommets ───
  const LP = {};
  const DOUBLES = {};
  LP.couleur = lin;
  // désindexe et met des normales plates (l'aspect « facettes douces » de la version reçue)
  LP.facettes = function (g) { const h = g.index ? g.toNonIndexed() : g; h.computeVertexNormals(); if (h !== g) g.dispose(); return h; };
  // couleurs de sommets : fn(x, y, z, nx, ny, nz, i) → [r, g, b] linéaires ; une seule couleur par face si parFace
  LP.colorer = function (g, fn, parFace) {
    const THREE = T(); const p = g.attributes.position, n = g.attributes.normal; const c = new Float32Array(p.count * 3);
    if (parFace && !g.index) {
      for (let f = 0; f < p.count; f += 3) {
        const x = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, y = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3, z = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3;
        const v = fn(x, y, z, n ? n.getX(f) : 0, n ? n.getY(f) : 1, n ? n.getZ(f) : 0, f);
        for (let k = 0; k < 3; k++) { c[(f + k) * 3] = v[0]; c[(f + k) * 3 + 1] = v[1]; c[(f + k) * 3 + 2] = v[2]; }
      }
    } else { const P3 = p.array, N3 = n && n.array; for (let i = 0, j = 0; i < p.count; i++, j += 3) { const v = fn(P3[j], P3[j + 1], P3[j + 2], N3 ? N3[j] : 0, N3 ? N3[j + 1] : 1, N3 ? N3[j + 2] : 0, i); c[j] = v[0]; c[j + 1] = v[1]; c[j + 2] = v[2]; } }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };
  // lueur intérieure (aLueur 0..1) : fn(x, y, z) → k
  LP.lueur = function (g, fn) { const THREE = T(); const p = g.attributes.position; const a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = fn(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('aLueur', new THREE.BufferAttribute(a, 1)); return g; };
  // attribut aLueur nul s'il manque (sinon l'attribut désactivé garde une valeur quelconque du pilote)
  LP.sansLueur = function (g) { if (!g.attributes.aLueur) { const THREE = T(); g.setAttribute('aLueur', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); } return g; };
  // prisme (cylindre à facettes) de r0 (bas) à r1 (haut), base à y = 0
  LP.prisme = function (r0, r1, h, cotes, o) { const THREE = T(); o = o || {}; const g = new THREE.CylinderGeometry(r1, r0, h, cotes || 6, o.etages || 1, !!o.ouvert); g.translate(0, h / 2, 0); return LP.facettes(g); };
  // galet : icosaèdre bosselé (niveau 1 = 80 faces), aplati à la base
  LP.galet = function (graine, sx, sy, sz, niveau, bosse) {
    const THREE = T(); const r = alea(graine ?? 5); const g = new THREE.IcosahedronGeometry(1, niveau ?? 1); const p = g.attributes.position; const off = r() * 50;
    // les sommets confondus de l'icosaèdre sont repérés une fois par niveau (premier sommet au même endroit à 1e-4 près)
    const n = niveau ?? 1; let dbl = DOUBLES[n];
    if (!dbl) { dbl = DOUBLES[n] = new Int32Array(p.count); const vus = new Map(); for (let i = 0; i < p.count; i++) { const c = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; if (!vus.has(c)) vus.set(c, i); dbl[i] = vus.get(c); } }
    const kk = new Float64Array(p.count), A = p.array, ax = sx ?? 1, ay = sy ?? 1, az = sz ?? 1;
    for (let i = 0, j = 0; i < p.count; i++, j += 3) {
      const x = A[j], y = A[j + 1], z = A[j + 2]; const k = kk[i] = dbl[i] < i ? kk[dbl[i]] : 1 + bruit3(x * 1.3 + off, y * 1.3, z * 1.3) * (bosse ?? .22);
      A[j] = x * k * ax; A[j + 1] = Math.max(y * k, -.35) * ay; A[j + 2] = z * k * az;
    }
    return LP.facettes(g);
  };
  LP.tore = function (R, r, segR, segT) { const THREE = T(); const g = new THREE.TorusGeometry(R, r, segT || 6, segR || 12); g.rotateX(-Math.PI / 2); return LP.facettes(g); };
  // tour (révolution) d'un profil [[r, y], …] de bas en haut
  LP.tour = function (profil, cotes) { const THREE = T(); const g = new THREE.LatheGeometry(profil.map(([r, y]) => new THREE.Vector2(r, y)), cotes || 10); return LP.facettes(g); };
  // brin : lame effilée (3 triangles) de longueur L, largeur l, courbée vers +x
  // poids de balancement (attribut aSouple, matériau { souple, soupleAttr: true }) : fn(x, y, z) → déplacement par unité de vent
  LP.souplesse = function (g, fn) { const THREE = T(); const p = g.attributes.position; const a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) a[i] = fn(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('aSouple', new THREE.BufferAttribute(a, 1)); return g; };
  LP.lame = function (L, l, courbe) {
    const THREE = T(); const c = courbe ?? .25; const pts = [[-l / 2, 0, 0], [l / 2, 0, 0], [-l * .32 + c * .35 * L, L * .55, 0], [l * .32 + c * .35 * L, L * .55, 0], [c * L, L, 0]];
    const pos = []; const tri = (a, b, d) => pos.push(...pts[a], ...pts[b], ...pts[d]); tri(0, 1, 2); tri(1, 3, 2); tri(2, 3, 4);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, .6, .8);   // éclairée comme une surface tournée vers la caméra
    return g;
  };
  // normales lissées par position partagée (géométrie non indexée) : « low poly doux » ; k ∈ [0,1] mélange plat → lisse
  LP.lisser = function (g, k) {
    k = k ?? 1; const p = g.attributes.position; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.normal, P3 = p.array, N3 = n.array, nb = p.count;
    let T2 = 16; while (T2 < nb * 2) T2 *= 2; const table = new Int32Array(T2).fill(-1), Q = new Int32Array(nb * 3), grp = new Int32Array(nb), acc = new Float64Array(nb * 3);
    for (let i = 0, j = 0; i < nb; i++, j += 3) {
      const a = Q[j] = Math.round(P3[j] * 1e3), b = Q[j + 1] = Math.round(P3[j + 1] * 1e3), c = Q[j + 2] = Math.round(P3[j + 2] * 1e3);
      let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)); h = (h ^ (h >>> 15)) & (T2 - 1);
      let q; while ((q = table[h]) >= 0 && (Q[q * 3] !== a || Q[q * 3 + 1] !== b || Q[q * 3 + 2] !== c)) h = (h + 1) & (T2 - 1);
      if (q < 0) table[h] = q = i;
      grp[i] = q; acc[q * 3] += N3[j]; acc[q * 3 + 1] += N3[j + 1]; acc[q * 3 + 2] += N3[j + 2];
    }
    for (let i = 0, j = 0; i < nb; i++, j += 3) { const q = grp[i] * 3, a0 = acc[q], a1 = acc[q + 1], a2 = acc[q + 2]; const L = Math.hypot(a0, a1, a2) || 1; const x = mix(N3[j], a0 / L, k), y = mix(N3[j + 1], a1 / L, k), z = mix(N3[j + 2], a2 / L, k); const M = Math.hypot(x, y, z) || 1; N3[j] = x / M; N3[j + 1] = y / M; N3[j + 2] = z / M; }
    n.needsUpdate = true; return g;
  };
  // terrasses : rabat une partie des hauteurs sur des paliers (corniches de grès)
  LP.terrasses = function (g, pas, k, y0) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) - (y0 || 0); const q = Math.round(y / pas) * pas; p.setY(i, (y0 || 0) + mix(y, q, k)); } g.computeVertexNormals(); return g; };
  KIT.lp = LP;

  // ─── lots : tout ce qui est statique sous le matériau commun → un seul maillage ───
  KIT.lot = function (nom) {
    const THREE = T(); const liste = [];
    return {
      liste,
      ajouter(g, m) { if (!g) return; let h = m ? g.clone().applyMatrix4(m) : g; if (h.index) h = h.toNonIndexed(); liste.push(h); return h; },
      maillage(mat) {
        const noms = ['position', 'normal', 'color', 'aLueur', 'aSouple']; const taille = { position: 3, normal: 3, color: 3, aLueur: 1, aSouple: 1 };
        let nv = 0; for (const g of liste) nv += g.attributes.position.count;
        const out = {}; for (const n of noms) out[n] = new Float32Array(nv * taille[n]); out.color.fill(1);
        let o = 0;
        for (const g of liste) { const c = g.attributes.position.count; for (const n of noms) { const a = g.attributes[n]; if (a) out[n].set(a.array.subarray(0, c * taille[n]), o * taille[n]); else if (n === 'color') out[n].fill(1, o * 3, (o + c) * 3); } o += c; }
        const geo = new THREE.BufferGeometry(); for (const n of noms) geo.setAttribute(n, new THREE.BufferAttribute(out[n], taille[n]));
        geo.computeBoundingSphere(); for (const g of liste) g.dispose(); liste.length = 0;
        const mesh = new THREE.Mesh(geo, mat || KIT.materiauLP()); mesh.name = nom || 'lot'; mesh.matrixAutoUpdate = false; return mesh;
      },
    };
  };
  // InstancedMesh au matériau commun ; couleurs: [[r,g,b]] linéaires par instance
  KIT.instancesLP = function (geo, matrices, o) {
    const THREE = T(); o = o || {};
    LP.sansLueur(geo); const im = new THREE.InstancedMesh(geo, o.materiau || KIT.materiauLP({ souple: o.souple, double: o.double }), Math.max(1, matrices.length));
    matrices.forEach((m, i) => im.setMatrixAt(i, m)); im.count = matrices.length; im.instanceMatrix.needsUpdate = true;
    if (o.couleurs) { const c = new THREE.Color(); o.couleurs.forEach((v, i) => im.setColorAt(i, c.setRGB(v[0], v[1], v[2], THREE.LinearSRGBColorSpace))); if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    im.computeBoundingSphere(); im.name = o.nom || 'instances'; return im;
  };

  // ─── toile peinte : plan plein écran qui se cale seul sur la caméra (orthographique ou perspective) ───
  /* o = { peindre(ctx, w, h, r) (repère : ctx en pixels), px: [w, h] du canevas, largeur, hauteur (unités de vue couvertes),
         decalage: [dx, dy] (centre de la peinture par rapport au centre de la vue de référence), reference: { cible, elevation, azimut },
         parallaxe: [px, py] (0 = collée à l'écran comme un ciel infini, 1 = posée dans le monde), nuit: { teinte, etoiles } } */
  KIT.creerToile = (o) => KIT.derouler(KIT.creerToileG(o));
  KIT.creerToileG = function* (o) {
    const THREE = T(); o = o || {}; const [W, H] = o.px || [1024, 512];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d', { alpha: false });
    if (o.peindre) { const p = o.peindre(ctx, W, H, alea(o.graine ?? 11)); if (p && p.next) yield* p; }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const ref = o.reference || { cible: { x: 0, y: 0, z: 0 }, elevation: .46 };
    const el = ref.elevation ?? .46, ce = Math.cos(el), se = Math.sin(el);
    const U = {
      uArt: { value: tex }, uNuit: KIT.u.nuit, uTemps: KIT.u.temps,
      uProjInv: { value: new THREE.Matrix4() }, uCamM: { value: new THREE.Matrix4() },
      uRef: { value: new THREE.Vector2(ref.cible.x, ref.cible.y * ce - ref.cible.z * se) },
      uPar: { value: new THREE.Vector2(...(o.parallaxe || [.25, .25])) },
      uTaille: { value: new THREE.Vector2(o.largeur || 16, o.hauteur || 8) }, uDecal: { value: new THREE.Vector2(...(o.decalage || [0, 0])) },
      uNuitTeinte: { value: new THREE.Color(...((o.nuit && o.nuit.teinte) || [.16, .2, .36])) }, uEtoiles: { value: o.nuit && o.nuit.etoiles ? 1 : 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: U, depthTest: true, depthWrite: false, fog: false,
      vertexShader: `uniform mat4 uProjInv, uCamM; uniform vec2 uRef, uPar, uTaille, uDecal; varying vec2 vUv; varying vec2 vP;
void main(){
  vec2 ndc = position.xy;
  vec4 a = uProjInv * vec4(ndc, -1., 1.); a /= a.w; vec4 b = uProjInv * vec4(ndc, 1., 1.); b /= b.w;
  vec3 dir = b.xyz - a.xyz; float t = (-14. - a.z) / (abs(dir.z) > 1e-5 ? dir.z : -1.); vec3 q = a.xyz + dir * max(t, 0.);
  vec3 cr = uCamM[0].xyz, cu = uCamM[1].xyz, cp = uCamM[3].xyz;
  vec2 c = vec2(dot(cp, cr), dot(cp, cu)) - uRef;
  vP = c * uPar + q.xy - uDecal;
  vUv = vP / uTaille + .5;
  gl_Position = vec4(ndc, .99999, 1.);
}`,
      fragmentShader: `uniform sampler2D uArt; uniform float uNuit, uTemps, uEtoiles; uniform vec3 uNuitTeinte; varying vec2 vUv; varying vec2 vP;
float h21(vec2 p){ return fract(sin(dot(p, vec2(41.7, 289.1))) * 43758.5453); }
void main(){
  vec3 c = texture2D(uArt, clamp(vUv, vec2(.001), vec2(.999))).rgb;
  if (uNuit > .001) {
    float l = dot(c, vec3(.3, .55, .15));
    vec3 n = uNuitTeinte * (.25 + 1.1 * l) + vec3(.9, .55, .25) * pow(abs(max(c.r - .82, 0.) * 5.), 2.) * .25;
    if (uEtoiles > .5) { vec2 cell = floor(vP * 9.); float s = h21(cell); vec2 f = fract(vP * 9.) - .5;
      n += vec3(.85, .9, 1.) * step(.985, s) * smoothstep(.22, 0., length(f)) * smoothstep(.45, .8, vUv.y) * (.6 + .4 * sin(uTemps * 2. + s * 40.)); }
    c = mix(c, n, uNuit);
  }
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); mesh.frustumCulled = false; mesh.renderOrder = 1000; mesh.name = 'toile';   // opaque, dessinée en dernier tout au fond : les pixels cachés sont rejetés par la profondeur
    mesh.onBeforeRender = (r, s, cam) => { cam.updateMatrixWorld(); U.uProjInv.value.copy(cam.projectionMatrixInverse); U.uCamM.value.copy(cam.matrixWorld); };
    return { mesh, texture: tex, canevas: cv, uniformes: U, detruire() { tex.dispose(); mat.dispose(); mesh.geometry.dispose(); } };
  };

  // ─── sol : grille à couleurs de sommets ───
  KIT.creerSol = function (o) {
    const THREE = T(); o = o || {}; const x0 = o.x0 ?? -10, x1 = o.x1 ?? 10, z0 = o.z0 ?? -8, z1 = o.z1 ?? 12, nx = o.nx || 24, nz = o.nz || 20;
    const h = o.hauteur || (() => 0), col = o.couleur || (() => [.6, .5, .4]);
    const g = KIT.grille(nx, nz, (u, v) => { const x = mix(x0, x1, u), z = mix(z0, z1, v); return [x + (o.jitter ? (bruit2(x * 3.1, z * 3.1)) * o.jitter : 0), h(x, z), z + (o.jitter ? bruit2(z * 3.1 + 7, x * 3.1) * o.jitter : 0)]; });
    const f = LP.facettes(g); LP.colorer(f, (x, y, z) => col(x, z, y), !!o.parFace); LP.sansLueur(f);
    const m = new THREE.Mesh(f, o.materiau || KIT.materiauLP()); m.name = 'sol'; return m;
  };

  // ─── fruits (même API qu'en v1) : icosaèdre niveau 1, couleur par instance, un appel de dessin ───
  KIT.creerFruits = function (o) {
    const THREE = T(); o = o || {}; const max = o.max || 160;
    const g = LP.facettes(new THREE.IcosahedronGeometry(1, o.detail ?? 1)); LP.lisser(g, o.lisse ?? .85);
    // un peu de modelé : épaule plus claire, base plus sombre, petite queue sombre en haut
    LP.colorer(g, (x, y) => { const t = .78 + .3 * clamp(y * .5 + .5); return y > .96 ? [.3, .24, .12] : [t, t, t]; });
    const aEcr = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('aEcrase', aEcr); LP.sansLueur(g);
    const mat = KIT.materiauLP({ ecrase: true });
    const mesh = new THREE.InstancedMesh(g, mat, max); mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'fruits';
    const col = new THREE.Color(); mesh.setColorAt(0, col.setRGB(1, 1, 1));
    const etat = []; const libres = []; const m4 = new THREE.Matrix4(); const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const vP = new THREE.Vector3(), q = new THREE.Quaternion(), eu = new THREE.Euler(), vS = new THREE.Vector3();
    for (let i = 0; i < max; i++) mesh.setMatrixAt(i, zero);
    const poser = (i) => {
      const e = etat[i]; if (!e || !e.actif) mesh.setMatrixAt(i, zero); else {
        const F = KIT.FRUITS[e.type] || KIT.FRUITS.figue; const s = F.taille * e.s;
        m4.compose(vP.set(e.x, e.y + s * F.forme[1] * (1 - e.k * .7), e.z), q.setFromEuler(eu.set(e.rx, e.ry, e.rz || 0, 'YXZ')), vS.set(s * F.forme[0], s * F.forme[1], s * F.forme[2]));
        mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    const R = {
      mesh,
      ajouter(type, x, y, z, s) {
        const i = libres.length ? libres.pop() : etat.length; if (i >= max) return -1;
        const F = KIT.FRUITS[type] || KIT.FRUITS.figue;
        etat[i] = { actif: true, type, x, y, z, s: s || 1, k: 0, ry: Math.random() * 6.28, rx: (Math.random() - .5) * .5, rz: 0 };
        const c = lin(F.couleur); mesh.setColorAt(i, col.setRGB(c[0] * 1.25, c[1] * 1.25, c[2] * 1.25, THREE.LinearSRGBColorSpace)); mesh.instanceColor.needsUpdate = true;
        aEcr.setX(i, 0); aEcr.needsUpdate = true;
        mesh.count = Math.max(mesh.count, i + 1); poser(i); return i;
      },
      placer(i, x, y, z, ry, rx, rz) { const e = etat[i]; if (!e) return; e.x = x; e.y = y; e.z = z; if (ry !== undefined) e.ry = ry; if (rx !== undefined) e.rx = rx; if (rz !== undefined) e.rz = rz; poser(i); },
      ecraser(i, k) { const e = etat[i]; if (!e) return; e.k = clamp(k); aEcr.setX(i, e.k); aEcr.needsUpdate = true; poser(i); },
      retirer(i) { const e = etat[i]; if (!e || !e.actif) return; e.actif = false; libres.push(i); poser(i); },
      vider() { for (let i = 0; i < etat.length; i++) if (etat[i] && etat[i].actif) R.retirer(i); },
      type: (i) => etat[i] && etat[i].type, etat: (i) => etat[i],
      actifs: () => etat.reduce((n, e) => n + (e && e.actif ? 1 : 0), 0),
    };
    return R;
  };

  // ─── purée de fruits : surface épaisse et brillante, qui ondule sous ceux qui s'y baignent ───
  // Hauteur = houle lente + ronds (8 sources : x, z, instant, force) ; la normale vient de cette hauteur, au pixel. La couleur suit la lumière du
  // décor (mêmes uniformes que le matériau low poly) : pulpe marbrée, plus claire et plus fine au bord, quelques graines, un reflet du soleil.
  KIT.materiauPuree = function () {
    const THREE = T(), u = assurerU();
    return new THREE.ShaderMaterial({
      name: 'rf-puree-vive', fog: false, lights: false,
      uniforms: { uTemps: u.temps, uSoleilDir: u.soleilDir, uSoleil: u.soleil, uCiel: u.ciel, uSol: u.sol, uContre: u.contre, uContreDir: u.contreDir, uLueurChaude: u.lueurChaude, uNuit: u.nuit,
        uPulpe: { value: new THREE.Color(0xb83a3a) }, uFrais: { value: 1 }, uRonds: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) } },
      vertexShader: `uniform float uTemps; uniform vec4 uRonds[8]; varying vec3 vP; varying vec2 vD;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vD = position.xz; vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTemps, uFrais, uNuit; uniform vec4 uRonds[8]; uniform vec3 uSoleilDir, uSoleil, uCiel, uSol, uContre, uContreDir, uLueurChaude, uPulpe; varying vec3 vP; varying vec2 vD;
float h2(vec2 p){ p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x * 7.13); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float haut(vec2 p){
  float h = .010 * sin(p.x * 3.1 + uTemps * .9 + 1.7 * sin(p.y * 1.7 + uTemps * .37)) + .008 * sin(p.y * 4.3 - uTemps * .7 + p.x * 1.3) + .012 * br(p * 3.2 + uTemps * .05);
  for (int i = 0; i < 8; i++) { float a = uTemps - uRonds[i].z; if (a < 0. || a > 3.2) continue; float d = distance(p, uRonds[i].xy), o = d - a * .62;
    h += uRonds[i].w * .034 * exp(-a * 1.5) * exp(-min(o * o * 26., 30.)) * cos(o * 17.); }
  return h; }
void main(){
  vec2 p = vP.xz; float e = .012, h0 = haut(p); vec3 n = normalize(vec3((h0 - haut(p + vec2(e, 0.))) / e, 1., (h0 - haut(p + vec2(0., e))) / e));
  float r = length(vD), bord = smoothstep(.62, 1., r);
  vec2 q = p * 2.1 + vec2(br(p * 1.3 + uTemps * .03), br(p * 1.3 + 7.)) * 2.2; float m = br(q) * .6 + br(q * 2.7) * .4;
  vec3 alb = uPulpe * mix(.62, 1.32, smoothstep(.25, .8, m)); alb = mix(alb, uPulpe * vec3(1.5, 1.55, 1.3) + vec3(.05, .025, .01), bord * .55 + .25 * smoothstep(.66, .9, m));
  vec2 g = p * 15., gi = floor(g), gf = fract(g) - .5 - (vec2(h2(gi), h2(gi + 9.)) - .5) * .6; float graine = step(.86, h2(gi + 31.)) * smoothstep(.2, .07, length(gf * mix(vec2(1., 1.9), vec2(1.7, 1.), h2(gi + 5.)))); alb = mix(alb, vec3(.86, .62, .24), graine * .7);
  vec3 L = mix(uSol, uCiel, n.y * .5 + .5) + uSoleil * max(dot(n, uSoleilDir) * .75 + .25, 0.) + uContre * max(dot(n, uContreDir), 0.) + uLueurChaude * .25;
  vec3 v = normalize(cameraPosition - vP), hv = normalize(v + uSoleilDir); float sp = pow(max(dot(n, hv), 0.), 70.), sl = pow(max(dot(n, hv), 0.), 12.);
  vec3 rv = normalize(v + normalize(vec3(-.25, .62, .55))); float re = smoothstep(.945, .992, dot(n, rv)); // le ciel clair au-dessus de la cuvette, en reflets mous
  vec3 c = alb * L * mix(.9, 1.06, clamp(h0 * 14. + .5, 0., 1.)) + uSoleil * (.34 * sp + .07 * sl) + uCiel * re * mix(.16, .3, uFrais);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  };

  // ─── bauge (même API qu'en v1), low poly ───
  KIT.creerBauge = function (o) {
    const THREE = T(); o = o || {};
    const C = o.centre || { x: 0, y: 0, z: 0 }, R = o.rayon || 1.6, prof = o.profondeur || .45, cap = o.capacite || 40;
    const groupe = new THREE.Group(); groupe.name = 'bauge';
    const VIS = o.visuel || 4, MV = cap * VIS, ech = o.echelleFruits || 1.35;
    const fruits = KIT.creerFruits({ max: MV + 8 }); groupe.add(fruits.mesh);
    const fondA = (r) => prof * Math.pow(Math.min(1, r / R), 2.2) * .95;
    if (o.cuvette) {
      // tour à 12 côtés : fond, paroi, bourrelet, raccord au sol
      const sol = o.hauteur ? o.hauteur(C.x + R + .5, C.z) - C.y : prof;
      const prof2 = [[0, 0], [R * .45, fondA(R * .45)], [R * .8, fondA(R * .8)], [R, prof * .95], [R + .08, prof + .09], [R + .14, prof + .06], [R + .24, sol - .005]];
      const g = LP.tour(prof2, 14); g.translate(C.x, C.y, C.z); LP.lisser(g, .7);
      { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
      const cc = o.cuvette.couleur ? lin(o.cuvette.couleur) : lin('#b9875c');
      LP.colorer(g, (x, y, z) => { const r = Math.hypot(x - C.x, z - C.z); const t = r < R ? .62 + .38 * (r / R) : r < R + .1 ? 1.12 : 1; return fois3(cc, t); });
      LP.sansLueur(g); const mc = new THREE.Mesh(g, KIT.materiauLP({ double: true })); mc.name = 'cuvette'; groupe.add(mc);
    }
    // disque à facettes (purée, tas) : 12 côtés × 3 anneaux
    const disque = () => { const pos = []; const NA = 12, NR = 3; for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
      const a0 = i / NA * 6.2832, a1 = (i + 1) / NA * 6.2832, r0 = j / NR, r1 = (j + 1) / NR;
      const P = (a, r) => [Math.cos(a) * r, (1 - r * r) * .5 + bruit2(Math.cos(a) * r * 4, Math.sin(a) * r * 4) * .15 * (1 - r), Math.sin(a) * r];
      const A = P(a0, r0), B = P(a1, r0), Cc = P(a0, r1), D = P(a1, r1); if (j === 0) pos.push(...A, ...D, ...Cc); else pos.push(...A, ...B, ...Cc, ...B, ...D, ...Cc); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    const gT = disque(); const baseT = gT.attributes.position.array.slice(); gT.setAttribute('color', new THREE.BufferAttribute(new Float32Array(gT.attributes.position.count * 3).fill(1), 3));
    const gP = new THREE.CircleGeometry(1, 40); gP.rotateX(-Math.PI / 2);   // plane : le relief et le reflet sont faits au pixel
    const matP = KIT.materiauPuree(), ronds = matP.uniforms.uRonds.value; let iR = 0, tR = 0;
    const rond = (x, z, f) => { ronds[iR++ % 8].set(x, z, KIT.u.temps.value, Math.min(1.6, f)); };
    LP.sansLueur(gT); const tas = new THREE.Mesh(gT, KIT.materiauLP()); tas.visible = false; groupe.add(tas);
    const puree = new THREE.Mesh(gP, matP); puree.visible = false; groupe.add(puree);
    const teindre = (g, c, k) => { const a = g.attributes.color; for (let i = 0; i < a.count; i++) { const t = k * (.85 + .15 * ((i * 7) % 5) / 4); a.setXYZ(i, c[0] * t, c[1] * t, c[2] * t); } a.needsUpdate = true; };
    const niveauY = (nv) => C.y + prof * .78 * Math.pow(clamp(nv), .8);
    const bordA = (yL) => R * Math.pow(clamp((yL - C.y) / (prof * .95)), 1 / 2.2);
    // éclaboussures
    const NE = 160, eP = new Float32Array(NE * 3), eV = new Float32Array(NE * 3), eT = new Float32Array(NE), eC = new Float32Array(NE * 3);
    const gE = new THREE.BufferGeometry(); gE.setAttribute('position', new THREE.BufferAttribute(eP, 3)); gE.setAttribute('color', new THREE.BufferAttribute(eC, 3));
    const mE = new THREE.PointsMaterial({ size: o.tailleGouttes || .06, vertexColors: true, transparent: true, opacity: .95, depthWrite: false, sizeAttenuation: true });
    const goutt = new THREE.Points(gE, mE); goutt.frustumCulled = false; goutt.visible = false; groupe.add(goutt); let eI = 0;
    for (let i = 0; i < NE; i++) eP[i * 3 + 1] = -99;
    const places = []; let rr = R + .55, anneau = 0; const pas = o.pasPlaces || .62;
    while (places.length < (o.places || 90)) { const n = Math.max(3, Math.floor(2 * Math.PI * rr / pas)); for (let k = 0; k < n && places.length < (o.places || 90); k++) { const a = (k + anneau * .5) / n * Math.PI * 2; const x = C.x + Math.cos(a) * rr, z = C.z + Math.sin(a) * rr; places.push({ x, y: o.hauteur ? o.hauteur(x, z) : C.y + prof, z, anneau }); } rr += pas; anneau++; }
    const cPuree = new THREE.Color(0xb83a3a);
    const B = {
      groupe, centre: { x: C.x, y: C.y, z: C.z }, rayon: R, fond: C.y, profondeur: prof, capacite: cap, places, niveau: 0, ecrase: 0, fruits: [],
      couleurPuree: cPuree, types: o.types || ['figue', 'datte'], n: 0, _param: {},
      remplir(k) { const n = Math.round(clamp(k) * cap); while (B.n < n) B.ajouter(B.types[B.n % B.types.length], true); while (B.n > n) { B.n--; for (let v = 0; v < VIS; v++) { const i = B.fruits.pop(); if (i !== undefined) fruits.retirer(i); } } B.niveau = B.n / cap; B._placer(); B._majPuree(); },
      ajouter(type, silencieux) {
        if (B.n >= cap) return B.n;
        for (let v = 0; v < VIS; v++) { const q = B.fruits.length; const t = v === 0 ? type : B.types[(q * 7 + v) % B.types.length];
          const i = fruits.ajouter(t, C.x, C.y, C.z, ech + Math.random() * .45); if (i >= 0) { B.fruits.push(i); B._param[i] = [q * 2.39996 + Math.random() * .4, Math.sqrt(Math.random())]; } }
        B.n++; B.niveau = B.n / cap; if (!silencieux) B._placer(); B._majPuree(); return B.n;
      },
      dessusTas(r) { const yL = niveauY(B.niveau), rb = bordA(yL); if (r > rb || B.niveau <= 0) return null; const dome = (.06 + .14 * B.niveau) * (1 - B.ecrase * .85) * (R / 1.6); return yL + dome * (1 - (r / Math.max(rb, .01)) ** 2); },
      _placer() {
        const yL = niveauY(B.niveau), rb = bordA(yL);
        if (B.niveau > .01) { const pa = gT.attributes.position; const dome = (.06 + .14 * B.niveau) * (1 - B.ecrase * .85) * (R / 1.6);
          for (let k = 0; k < pa.count; k++) { const x = baseT[k * 3], bz = baseT[k * 3 + 2], t = Math.hypot(x, bz); pa.setXYZ(k, C.x + x * rb, yL + dome * (1 - t * t) + baseT[k * 3 + 1] * .04 * (1 - t), C.z + bz * rb); }
          pa.needsUpdate = true; gT.computeVertexNormals(); gT.computeBoundingSphere(); tas.visible = B.ecrase < .7; } else tas.visible = false;
        for (const i of B.fruits) { const pr = B._param[i]; if (!pr) continue; const r = pr[1] * rb * .94; const x = C.x + Math.cos(pr[0]) * r, z = C.z + Math.sin(pr[0]) * r; const y = (B.dessusTas(r) ?? (C.y + fondA(r))) - .02; fruits.placer(i, x, y, z); }
      },
      fondA,
      ecraser(k) { B.ecrase = clamp(k); B.fruits.forEach((i, q) => { const seuil = (q * .618) % 1; fruits.ecraser(i, clamp((B.ecrase - seuil * .6) / .4)); }); B._placer(); B._majPuree(); },
      vider(k) { k = clamp(k ?? 0); const n = Math.round(B.n * k); while (B.n > n) { B.n--; for (let v = 0; v < VIS; v++) { const i = B.fruits.pop(); if (i !== undefined) fruits.retirer(i); } } B.ecrase *= k; if (k <= 0) B.ecrase = 0; B.niveau = B.n / cap; B._placer(); B._majPuree(); },
      _majPuree() {
        if (B.fruits.length) { const c = [0, 0, 0]; for (const i of B.fruits) { const v = lin(KIT.FRUITS[fruits.type(i)]?.puree || '#b83a3a'); c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; } const k = 1 / B.fruits.length; cPuree.setRGB(c[0] * k, c[1] * k, c[2] * k, THREE.LinearSRGBColorSpace); }
        const yP = B.niveau > .01 ? niveauY(B.niveau) + (.06 + .14 * B.niveau) * (1 - B.ecrase * .85) * .35 * (1 - B.ecrase) * (R / 1.6) + .012 : C.y + .015;
        const r = bordA(yP) * .995;
        puree.position.set(C.x, yP, C.z); puree.scale.set(Math.max(.05, r), 1, Math.max(.05, r));
        const cp = [cPuree.r, cPuree.g, cPuree.b]; matP.uniforms.uPulpe.value.setRGB(cp[0] * .76, cp[1] * .72, cp[2] * .76, THREE.LinearSRGBColorSpace); teindre(gT, melange3(cp, lin('#8c7462'), .5), 1);
        puree.visible = B.ecrase > .12;
      },
      surface(x, z) { const r = Math.hypot(x - C.x, z - C.z); if (r > R) return o.hauteur ? o.hauteur(x, z) : C.y + prof; const base = C.y + fondA(r); const t = B.dessusTas(r); return Math.max(base, t ?? base, puree.visible ? puree.position.y : base); },
      eclabousser(x, z, force) {
        force = force ?? 1; const n = Math.round(8 + force * 12); const c = cPuree; goutt.visible = true; rond(x, z, .5 + force * .8);
        for (let q = 0; q < n; q++) { const i = eI++ % NE; const a = Math.random() * 6.283, v = (.8 + Math.random() * 1.6) * force * (R / 1.6 + .3);
          eP[i * 3] = x; eP[i * 3 + 1] = B.surface(x, z) + .05; eP[i * 3 + 2] = z; eV[i * 3] = Math.cos(a) * v * .6; eV[i * 3 + 1] = 1.2 + Math.random() * 2 * force; eV[i * 3 + 2] = Math.sin(a) * v * .6; eT[i] = 1.2;
          const t = .75 + Math.random() * .4; eC[i * 3] = c.r * t; eC[i * 3 + 1] = c.g * t; eC[i * 3 + 2] = c.b * t; }
        gE.attributes.color.needsUpdate = true;
      },
      animer(dt) {
        // ceux qui remuent dans la purée y laissent des ronds
        if (puree.visible && (tR += dt) > .3) { tR = 0; for (const c of (RF.monde && RF.monde.creatures) || []) { if (c._absent || Math.hypot(c.x - C.x, c.z - C.z) > R * .96) continue; const v = c._bx == null ? 0 : Math.hypot(c.x - c._bx, c.z - c._bz); c._bx = c.x; c._bz = c.z; if (v > .02 || Math.random() < .12) rond(c.x, c.z, .25 + v * 3); } }
        if (!goutt.visible) return; let actif = false;
        for (let i = 0; i < NE; i++) { if (eT[i] <= 0) continue; actif = true; eT[i] -= dt; eV[i * 3 + 1] -= 9.8 * dt; eP[i * 3] += eV[i * 3] * dt; eP[i * 3 + 1] += eV[i * 3 + 1] * dt; eP[i * 3 + 2] += eV[i * 3 + 2] * dt; const s = B.surface(eP[i * 3], eP[i * 3 + 2]); if (eP[i * 3 + 1] < s) { eP[i * 3 + 1] = s + .005; eV[i * 3] *= .2; eV[i * 3 + 1] = 0; eV[i * 3 + 2] *= .2; } if (eT[i] <= 0) eP[i * 3 + 1] = -99; }
        gE.attributes.position.needsUpdate = true; if (!actif) goutt.visible = false;
      },
      reservoir: fruits,
    };
    return B;
  };

  // ─── eau : surface transparente à rides de couleur (sans reflet d'environnement) ───
  KIT.creerEau = function (o) {
    const THREE = T(); o = o || {}; assurerU();
    const U = { uT: KIT.u.temps, uNuit: KIT.u.nuit, uC: { value: new THREE.Color(o.couleur ?? 0x4a7a74) }, uF: { value: new THREE.Color(o.couleurFond ?? 0x8a7a5a) }, uFlux: { value: new THREE.Vector2(...(o.ecoulement || [0, 0])) }, uO: { value: o.opacite ?? .8 } };
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform float uT, uNuit, uO; uniform vec3 uC, uF; uniform vec2 uFlux; varying vec3 vW;
void main(){ vec2 p = vW.xz - uFlux * uT; float r = sin(p.x * 7. + sin(p.y * 5. + uT) * 1.3) * sin(p.y * 9. - uT * 1.2 + p.x * 2.);
  vec3 c = mix(uF, uC, .7) + vec3(.16, .18, .16) * smoothstep(.55, .95, r); c *= mix(1., .3, uNuit);
  gl_FragColor = vec4(c, uO);
  #include <colorspace_fragment>
}` });
    const mesh = new THREE.Mesh(o.geometrie, m); mesh.renderOrder = 1; mesh.name = 'eau'; return mesh;
  };

  // ─── touffes : brins en lames (géométrie), instanciées, balancées au vent ───
  KIT.creerTouffes = function (o) {
    o = o || {}; if (o.carte) return KIT.creerTouffesV1(o);
    const THREE = T(); const r = alea(o.graine ?? 9); const nb = o.brins || 6, H = o.hauteur || .45, L = o.largeur || .4;
    const [c0, c1] = (o.couleurs || ['#8a6a3a', '#e8cf94']).map(lin);
    const lot = [];
    for (let i = 0; i < nb; i++) {
      const a = i / nb * 6.2832 + r() * .6, h = H * (.6 + r() * .5); const g = LP.lame(h, .04 + r() * .03, (r() - .3) * .5);
      g.rotateY(a); g.translate(Math.cos(a) * L * .12, 0, Math.sin(a) * L * .12);
      LP.colorer(g, (x, y) => melange3(c0, c1, clamp(y / H)));
      lot.push(g);
    }
    const g = KIT.fusionner(lot);
    if (o.geometrie) return g;                                   // la touffe seule (à poser soi-même dans un lot)
    if (o.fusion) {                                              // un seul maillage statique (un appel), teinte par touffe (p.teinte)
      const L = KIT.lot(o.nom || 'touffes'); const base = g.index ? g.toNonIndexed() : g;
      for (const p of o.positions || []) { const h = base.clone().applyMatrix4(KIT.matrice(p.x, p.y, p.z, p.r ?? 0, p.s ?? 1)); if (p.teinte) { const c = h.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * p.teinte[0], c.getY(i) * p.teinte[1], c.getZ(i) * p.teinte[2]); } L.ajouter(h); }
      return L.maillage(KIT.materiauLP({ souple: o.souplesse ?? .6, double: true }));
    }
    const mats = (o.positions || []).map((p) => KIT.matrice(p.x, p.y, p.z, p.r ?? 0, p.s ?? 1));
    const im = KIT.instancesLP(g, mats, { souple: o.souplesse ?? .6, double: true, nom: o.nom || 'touffes' });
    return im;
  };

  // mesures d'un décor : triangles, appels (maillages visibles), textures
  KIT.mesurer = function (racine) {
    let tri = 0, appels = 0; const tex = new Set();
    racine.traverse((ob) => {
      if (!(ob.isMesh || ob.isPoints) || !ob.visible) return; appels++;
      const g = ob.geometry; const n = g.index ? g.index.count : g.attributes.position.count; if (ob.isMesh) tri += n / 3 * (ob.isInstancedMesh ? ob.count : 1);
      const u = ob.material && ob.material.uniforms; if (u) for (const k in u) if (u[k].value && u[k].value.isTexture) tex.add(u[k].value.uuid);
      if (ob.material && ob.material.map) tex.add(ob.material.map.uuid);
    });
    return { triangles: Math.round(tri), appels, textures: tex.size };
  };
  // règle les uniformes communs depuis une ambiance (sortie de ambiance(h) avec les clés lp*)
  KIT.reglerLumiere = function (a) {
    const u = assurerU(); if (!a) return;
    if (a.soleilDir) u.soleilDir.value.copy(a.soleilDir).normalize();
    if (a.lpSoleil) u.soleil.value.copy(a.lpSoleil); if (a.lpCiel) u.ciel.value.copy(a.lpCiel); if (a.lpSol) u.sol.value.copy(a.lpSol);
    if (a.lpContre) u.contre.value.copy(a.lpContre); if (a.lpBrume) u.brume.value.copy(a.lpBrume);
    u.nuit.value = a.nuit || 0;
  };

  RF.kit = KIT;
})();

/* Voyages — briques/artifice · le moteur : vue, rendu WebGL2, régulateur, repli 2D
   ARTIFICE.creer(hote, reglages) → api (voir en bas : tirer, tirerPiece, regler, etat, vue, projeter, versSol, objets, …)
   Chaque image :
     1. la simulation avance (pas subdivisés), le spectacle lance ses pièces ;
     2. persistance : deux tampons HDR (courte τ ≈ 0,09 s, longue τ ≈ 0,5 s) effacés par mélange
        (dst × e^(−dt/τ) − ε) où chaque étoile dépose le segment parcouru depuis l'image précédente,
        multiplié par la visibilité du décor (les arbres, la jetée cachent ce qui est derrière eux) ;
     3. lumière de la scène = persistances + têtes nettes ; fumée à mi-définition ; pièces posées ; halo ;
     4. composition : la photo de l'étang (ciel animé, eau qui ondule, reflets, re-éclairage par les éclats)
        ou le sol du bac à sable, puis la fumée, le halo, la courbe filmique.
   Décors : « etang » (la photo et ses masques), « plage » (bac à sable), « noir » (vignettes du magasin).
   Sans WebGL2 : repli en canevas 2D (la photo, persistance par voile noir, traînées additives). */
(function () {
  'use strict';
  const GL = () => window.ARTIFICE_GLSL;
  const PIECES = () => window.ARTIFICE_PIECES;

  // la photo : dimensions, horizon, focale estimée (px de photo), objets repérés (voir NOTES.md, « Le décor »)
  const PHOTO = { W: 1672, H: 941, hz: 393, F: 1300, cx: 836, camH: 1.8, lanterne: [532, 725],
    // barques : centre du pont (px de photo), profondeur (m) — d'après leur ligne de flottaison
    barques: [{ nom: 'barque de gauche', px: 345, z: 17.7, y: 0.45 }, { nom: 'barque du milieu', px: 828, z: 37.7, y: 0.4 }, { nom: 'barque de droite', px: 1440, z: 17.7, y: 0.45 }],
    // cadrage : ce qu'il faut garder à l'écran en portrait (px de photo)
    cle: [430, 1180],
    // profondeur (m) de la rive selon la colonne (px de photo : seuils, puis profondeurs) ; barques : colonnes et profondeurs
    prof: { x: [600, 1050, 1350], z: [95, 130, 280, 160] }, bq: [600, 1000, 37.7, 17.7] };
  // [Images générées, déc. 2026] la baie : une petite ville de l'autre côté de l'eau (image générée, voir NOTES.md) ;
  // pas de barque ni de premier plan ; la rive (rangée 547) à ≈ 420 m, l'horizon 5,6 px plus haut ; les bombes partent des collines, derrière
  const PHOTO_BAIE = { W: 1672, H: 941, hz: 541, F: 1300, cx: 836, camH: 1.8, lanterne: [-1e5, -1e5], barques: [], cle: [760, 1370],
    prof: { x: [1e5, 1e5, 1e5], z: [420, 420, 420, 420] }, bq: [0, 0, 40, 40] };
  const PHOTOS = { etang: PHOTO, baie: PHOTO_BAIE };
  const DECORS = {
    etang: { nom: 'L’étang', sous: 'forêt, barques, ponton et sa lanterne', photo: true, zTirs: [520, 640], zLoin: 580, zDevant: 88, zBarges: 76,
      amb: [0.0016, 0.0022, 0.0042] },
    baie: { nom: 'La baie', sous: 'une petite ville de l’autre côté de l’eau', photo: true, image: 'baie', zTirs: [560, 700], zLoin: 630, zDevant: 88, zBarges: 76,
      amb: [0.0016, 0.0022, 0.0042] },
    plage: { nom: 'La plage', sous: 'le bac à sable, sur la berge de l’étang', photo: false, sol: true, zLoin: 260, zDevant: 1e6, amb: [0.0034, 0.0044, 0.0085] },
    noir: { nom: 'Noir', sous: '', photo: false, noir: true, zLoin: 400, zDevant: 0, amb: [0, 0, 0] },
  };

  // Le bruit ne dépend de rien : calculé une seule fois pour tous les moteurs (la scène et les vignettes), les gradients de chaque
  // grille rangés d'avance (mêmes nombres qu'en les recalculant à chaque point, cent fois moins de sinus).
  const BRUITS = {};
  function donneesBruit(N) {
    if (BRUITS[N]) return BRUITS[N];
    const f1 = new Float32Array(N * N), f2 = new Float32Array(N * N), s1 = new Float64Array(N * N), s2 = new Float64Array(N * N);
    let amp = 0.5;
    for (let o = 0; o < 5; o++) {
      const per = 4 << o, k = per / N;
      for (let c = 0; c < 2; c++) {
        const sd = c ? 5 + o : 0, somme = c ? s2 : s1, G = new Float64Array(per * per * 2);
        for (let y = 0; y < per; y++) for (let x = 0; x < per; x++) {
          const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453, a = (h - Math.floor(h)) * Math.PI * 2;
          G[(y * per + x) * 2] = Math.cos(a); G[(y * per + x) * 2 + 1] = Math.sin(a);
        }
        for (let j = 0; j < N; j++) {
          const y = j * k, iy = Math.floor(y), fy = y - iy, v = fy * fy * (3 - 2 * fy);
          const l0 = ((iy + sd * 31) % per) * per * 2, l1 = ((iy + 1 + sd * 31) % per) * per * 2;
          for (let i = 0; i < N; i++) {
            const x = i * k, ix = Math.floor(x), fx = x - ix, u = fx * fx * (3 - 2 * fx);
            const c0 = ((ix + sd * 17) % per) * 2, c1 = ((ix + 1 + sd * 17) % per) * 2;
            const g00 = G[l0 + c0] * fx + G[l0 + c0 + 1] * fy, g10 = G[l0 + c1] * (fx - 1) + G[l0 + c1 + 1] * fy;
            const g01 = G[l1 + c0] * fx + G[l1 + c0 + 1] * (fy - 1), g11 = G[l1 + c1] * (fx - 1) + G[l1 + c1 + 1] * (fy - 1);
            somme[j * N + i] += amp * ((g00 * (1 - u) + g10 * u) * (1 - v) + (g01 * (1 - u) + g11 * u) * v);
          }
        }
      }
      amp *= 0.5;
    }
    f1.set(s1); f2.set(s2);
    const d = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, v = f1[k];
      const dx = f1[j * N + ((i + 1) % N)] - f1[j * N + ((i - 1 + N) % N)], dy = f1[((j + 1) % N) * N + i] - f1[((j - 1 + N) % N) * N + i];
      d[k * 4] = Math.max(0, Math.min(255, (v * 0.9 + 0.5) * 255)); d[k * 4 + 1] = Math.max(0, Math.min(255, (dx * 6 + 0.5) * 255));
      d[k * 4 + 2] = Math.max(0, Math.min(255, (dy * 6 + 0.5) * 255)); d[k * 4 + 3] = Math.max(0, Math.min(255, (f2[k] * 0.9 + 0.5) * 255));
    }
    return (BRUITS[N] = d);
  }

  function creer(hote, reglages) {
    reglages = Object.assign({ decor: 'etang', halo: 1, fumee: 1, trainee: 1, qualite: 'normale', pause: false, spectacle: true, vitesse: 1, camera: null }, reglages || {});
    const C = window.ARTIFICE_COULEURS, PZ = PIECES();
    let PHOTO = PHOTOS.etang;                          // la photo du décor courant (l'étang aussi pour le bac à sable)
    const auto = !!navigator.webdriver;
    let canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    hote.appendChild(canvas);

    const sim = window.ARTIFICE_SIM({ max: reglages.maxEtoiles || 30000, maxFumee: reglages.maxFumee });
    PZ.preparer(sim);
    const son = !reglages.sansSon && window.ARTIFICE_SON ? window.ARTIFICE_SON.creer() : null;
    let vueCour = null;
    sim.son = (type, x, y, z, p) => { if (son && vueCour) son.evenement(type, x, y, z, p, vueCour.camH); };

    // ───── qualité ─────
    const Q = { legere: { rs: 0.72, dens: 0.62, fum: 0.6, dpr: 1.25 }, normale: { rs: 1, dens: 1, fum: 1, dpr: 1.5 }, fine: { rs: 1, dens: 1.15, fum: 1.15, dpr: 2 } };
    let palier = 0, vif = 0, remontees = 0;
    const PALIERS = [{ rs: 1, d: 1 }, { rs: 0.85, d: 0.85 }, { rs: 0.72, d: 0.7 }, { rs: 0.6, d: 0.56 }];

    let gl = null, mode = 'gl';
    if (!reglages.forcer2D) {
      try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!reglages.capture }); } catch (e) { gl = null; }
    }
    let flottant = false;
    if (gl) { flottant = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); }
    let c2d = null;
    if (!gl) { mode = '2d'; c2d = canvas.getContext('2d'); }

    // ───── les images (photo et masques), embarquées en base64 ─────
    const IMG = { photo: null, masq: null, pret: false };
    (function charger() {
      const src = reglages.differe ? {} : window.ARTIFICE_IMAGES || {};     // les vignettes (fond noir) n'ont besoin d'aucune photo
      let n = 0;
      const fini = () => { if (++n === 5) { IMG.pret = true; texs = null; } };
      // Décodées d'avance, hors du fil principal, avec les réglages de la carte (ni alpha multiplié ni conversion) : sinon l'envoi
      // de la texture les redécode sur place. L'image reste là pour ses dimensions, et en repli.
      const decoder = (k) => { fetch(src[k]).then((r) => r.blob()).then((o) => createImageBitmap(o, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((b) => { IMG.bm[k] = b; fini(); }, fini); };
      IMG.bm = {};
      if (reglages.differe) IMG.pret = true;
      else for (const k of ['photo', 'masq', 'photoBaie', 'masqBaie', 'sable']) {
        if (!src[k]) { fini(); continue; }
        const im = new Image(); im.onload = () => (gl ? decoder(k) : fini()); im.onerror = () => { console.warn('artifice : image illisible', k); fini(); }; im.src = src[k]; IMG[k] = im;
      }
    })();

    // ───── WebGL : programmes ─────
    const P = {};
    let vaoSegC, vaoSegL, vaoSegS, vboC, vboL, vboS, vaoFum, vboFum, vaoVide, texBruit, vaoObj, vboObj;
    let texLune = null, texPhoto = null, texMasq = null, texs = null, texAtlas = null, atlasN = [1, 1], atlasSrc = null;
    const OBJ_MAX = 512, objBuf = new Float32Array(OBJ_MAX * 16);
    let objN = 0;
    // Les programmes partent tous d'un coup, sans rien leur demander : la première lecture (état, uniformes) attendrait la fin de la
    // compilation et gèlerait l'écran. Une clôture posée derrière eux dit, sans bloquer, quand la carte y est passée.
    let pretGL = false, tourGL = 0;
    function lancer(vs, fs) {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
      const p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
      return { p, v, f };
    }
    function conclure(e) {
      const p = e.p;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(e.v) || gl.getShaderInfoLog(e.f) || gl.getProgramInfoLog(p));
      gl.deleteShader(e.v); gl.deleteShader(e.f);
      const u = {}; const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < nu; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, inf.name); }
      return { p, u };
    }
    function compiler(liste) {
      const tour = ++tourGL, lances = Object.entries(liste).map(([k, [vs, fs]]) => [k, lancer(vs, fs)]);
      pretGL = false;
      const finir = () => { for (const [k, e] of lances) P[k] = conclure(e); pretGL = true; };
      if ((reglages.manuel || reglages.capture) && !reglages.differe) return finir();          // vignettes et bancs : ils dessinent tout de suite
      const clot = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush();
      const attendre = () => {
        if (tour !== tourGL || fini || gl.isContextLost()) return;
        if (clot && performance.now() - t0 < 15000 && gl.getSyncParameter(clot, gl.SYNC_STATUS) !== gl.SIGNALED) return void setTimeout(attendre, 16);
        if (clot) gl.deleteSync(clot);
        try { finir(); } catch (err) { console.warn('artifice : nuanceur refusé', err && err.message); }
      };
      setTimeout(attendre, 16);
    }
    // texture de bruit périodique : r = fbm, g/b = pente (∂x, ∂y), a = un second fbm
    function bruit(N) {
      const d = donneesBruit(N);
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    }
    const bitmap = (im) => { for (const k in IMG.bm) if (IMG[k] === im) return IMG.bm[k]; return im; };
    function texImage(im, mip, repete) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap(im));
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const enr = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, enr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, enr);
      return t;
    }
    let provisoire = false;
    function texturesImages() {
      if (texs && !(provisoire && IMG.pret)) { choisirTex(); return; }
      const vide = new Uint8Array([20, 30, 60, 255]);
      const un = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, vide); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; };
      if (texs) { for (const k of ['etang', 'baie']) if (texs[k]) { gl.deleteTexture(texs[k][0]); gl.deleteTexture(texs[k][1]); } gl.deleteTexture(texs.sable); }
      provisoire = !IMG.pret;
      const ok = (im) => IMG.pret && im && im.naturalWidth;
      texs = {};
      // chaque photo n'est envoyée à la carte qu'au premier usage (la baie ne coûte rien tant qu'on ne la choisit pas)
      texs.sable = ok(IMG.sable) ? texImage(IMG.sable, true, true) : un();
      gl.bindTexture(gl.TEXTURE_2D, texs.sable); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, ok(IMG.sable) ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR);
      texs.faire = (k) => { const [ip, im] = k === 'baie' ? [IMG.photoBaie, IMG.masqBaie] : [IMG.photo, IMG.masq]; texs[k] = [ok(ip) ? texImage(ip, true) : un(), ok(im) ? texImage(im, false) : un()]; };
      choisirTex();
      decorCuit = null;
    }
    // la photo et les masques du décor courant (l'étang pour le bac à sable)
    function choisirTex() {
      const k = (vue && vue.decor.image) || 'etang';
      if (!texs[k]) { texs.faire(k); decorCuit = null; }
      texPhoto = texs[k][0]; texMasq = texs[k][1];
    }
    function initGL() {
      flottant = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
      const G = GL();
      compiler({ seg: [G.VS_SEG, G.FS_SEG], fondu: [G.QUAD, G.FS_FONDU], somme: [G.QUAD, G.FS_SOMME], fum: [G.VS_FUM, G.FS_FUM],
        bas: [G.QUAD, G.FS_BAS], haut: [G.QUAD, G.FS_HAUT], cuire: [G.QUAD, G.FS_CUIRE], compo: [G.QUAD, G.FS_COMPO],
        obj: [G.VS_OBJ, G.FS_OBJ], lumi: [G.QUAD, G.FS_LUMI] });
      const segVao = (vbo) => {
        const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(0, 1);
        gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(1, 1);
        return v;
      };
      vboC = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vboC); gl.bufferData(gl.ARRAY_BUFFER, sim.instC.buf.byteLength, gl.DYNAMIC_DRAW);
      vboL = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vboL); gl.bufferData(gl.ARRAY_BUFFER, sim.instL.buf.byteLength, gl.DYNAMIC_DRAW);
      vboS = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vboS); gl.bufferData(gl.ARRAY_BUFFER, sim.instS.buf.byteLength, gl.DYNAMIC_DRAW);
      vaoSegC = segVao(vboC); vaoSegL = segVao(vboL); vaoSegS = segVao(vboS);
      vboFum = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vboFum); gl.bufferData(gl.ARRAY_BUFFER, sim.instF.buf.byteLength, gl.DYNAMIC_DRAW);
      vaoFum = gl.createVertexArray(); gl.bindVertexArray(vaoFum); gl.bindBuffer(gl.ARRAY_BUFFER, vboFum);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 0); gl.vertexAttribDivisor(0, 1);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 16); gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 40, 32); gl.vertexAttribDivisor(2, 1);
      vboObj = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vboObj); gl.bufferData(gl.ARRAY_BUFFER, objBuf.byteLength, gl.DYNAMIC_DRAW);
      vaoObj = gl.createVertexArray(); gl.bindVertexArray(vaoObj); gl.bindBuffer(gl.ARRAY_BUFFER, vboObj);
      for (let a = 0; a < 4; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 64, a * 16); gl.vertexAttribDivisor(a, 1); }
      vaoVide = gl.createVertexArray();
      gl.bindVertexArray(null);
      texBruit = bruit(256);
      texPhoto = null; texMasq = null; texs = null; if (atlasSrc) texAtlas = texImage(atlasSrc.canvas, true);
    }
    function cible(w, h, hdr, filtre) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (hdr && flottant) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const f = filtre || gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, fb, w, h };
    }
    const libere = (c) => { if (c) { gl.deleteTexture(c.t); gl.deleteFramebuffer(c.fb); } };
    let T = null;
    let W = 2, H = 2, cssW = 1, cssH = 1, pxS = 1, vueId = 0;
    let vue = null, decorCuit = null;

    // ───── le cadrage de la photo : remplir la largeur, l'horizon à sa place, garder ce qui compte ─────
    function cadrerPhoto(W, H) {
      const portrait = W < H, r = W / H;
      // l'horizon, en fraction de la hauteur ; une vue très large et basse (téléphone couché, aperçu du compositeur)
      // le descend pour garder du ciel au-dessus des éclats
      const hT = portrait ? 0.66 : r > 2.4 ? 0.72 : r > 1.9 ? 0.66 : 0.6;
      // échelle : au moins toute la largeur, assez pour descendre jusqu'au bas ; en portrait, une fenêtre d'environ 45 %
      let s = Math.max(W / PHOTO.W, (1 - hT) * H / (PHOTO.H - PHOTO.hz - 1));
      if (portrait) s = Math.max(s, W / (PHOTO.W * 0.46));
      // en paysage large, ne pas couper le bas de la lanterne (rangée ≈ 790)
      const larg = W / s;
      // colonne : centrée sur ce qui compte (la lanterne, la jetée, la barque du milieu)
      const cle = (PHOTO.cle[0] + PHOTO.cle[1]) / 2;
      const ox = Math.max(0, Math.min(PHOTO.W - larg, cle - larg / 2 + (portrait ? -60 : 0)));
      const oy = PHOTO.hz - hT * H / s;
      return { s, ox, oy };
    }

    function calculerVue() {
      const D = DECORS[reglages.decor] || DECORS.etang;
      PHOTO = PHOTOS[D.image || 'etang'];
      const portrait = W < H;
      vueId++;
      let f, cx, y0, camH, cad = null, zref;
      if (D.photo) {
        cad = cadrerPhoto(W, H);
        f = PHOTO.F * cad.s; cx = (PHOTO.cx - cad.ox) * cad.s; y0 = (PHOTO.hz - cad.oy) * cad.s; camH = PHOTO.camH; zref = 500;
      } else if (D.sol) {
        // bac à sable : caméra haute de quelques mètres, horizon haut, le sol en bas ; zoom réglable
        const cam = Object.assign({ hauteur: 9, cible: 60, largeur: portrait ? 34 : 64, horizon: portrait ? 0.42 : 0.36 }, reglages.camera || {});
        camH = cam.hauteur; f = (W / 2) * cam.cible / (cam.largeur / 2); y0 = H * cam.horizon; cx = W / 2 + (cam.decalage || 0) * f / cam.cible; zref = 500;
      } else {
        // vignette : un ciel noir, la pièce cadrée par celui qui appelle
        const cam = Object.assign({ hauteur: 1.5, cible: 400, largeur: 300, horizon: 0.9 }, reglages.camera || {});
        camH = cam.hauteur; f = (W / 2) * cam.cible / (cam.largeur / 2); y0 = H * cam.horizon; cx = W / 2; zref = cam.zref || 500;
      }
      const visTop = (D.photo ? y0 * D.zLoin / f : 300) + camH;
      vue = { id: vueId, f, cx, y0, camH, W, H, zref: 0.8 * pxS * zref, minW: Math.max(1, 0.85 * pxS), wMax: 1.7, decor: D, cle: reglages.decor, portrait, cad,
        altEch: D.photo ? Math.min(1.35, Math.max(1, visTop / 300)) : 1, echFumee: 1, pxS };
      vueCour = vue;
      sim.zDevant = D.zDevant;
      if (son) son.decor(reglages.decor === 'plage' ? 'plage' : 'lac');
    }

    function dimensionner() {
      const r = hote.getBoundingClientRect();
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
      const q = Q[reglages.qualite] || Q.normale, pa = PALIERS[palier];
      const dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
      let s = dpr * q.rs * pa.rs;
      const long = Math.max(cssW, cssH) * s; if (long > 2048) s *= 2048 / long;
      if (reglages.pxFixe) s = reglages.pxFixe;
      pxS = s;
      const w = Math.max(2, Math.round(cssW * s)), h = Math.max(2, Math.round(cssH * s));
      sim.densite = q.dens * pa.d; sim.fumeeDensite = reglages.fumee * q.fum * (palier > 1 ? 0.8 : 1);
      if (w === W && h === H && T) { calculerVue(); decorCuit = null; return; }
      W = w; H = h; canvas.width = W; canvas.height = H;
      calculerVue();
      if (mode !== 'gl') return;
      if (T) { for (const k in T) if (Array.isArray(T[k])) T[k].forEach(libere); else libere(T[k]); }
      T = { pc: cible(W, H, true), pl: cible(W, H, true), s: cible(W, H, true), fum: cible(Math.ceil(W / 2), Math.ceil(H / 2), true),
        b: cible(W, H, false, gl.NEAREST), obj: cible(W, H, true), lum: cible(Math.ceil(W / 4), Math.ceil(H / 4), true), bas: [], haut: [] };
      let w2 = W, h2 = H;
      for (let i = 0; i < 6; i++) { w2 = Math.max(1, Math.ceil(w2 / 2)); h2 = Math.max(1, Math.ceil(h2 / 2)); T.bas.push(cible(w2, h2, true)); T.haut.push(cible(w2, h2, true)); }
      decorCuit = null;
    }

    const modeDecor = () => (vue.decor.photo ? 0 : vue.decor.sol ? 1 : 2);
    /* [Lot 5] la Lune. « réelle » : phase, bord éclairé, hauteur et azimut d'Astronomy Engine à l'heure de l'appareil et pour le lieu par
       défaut (ciel-reel.js) ; « d'origine » : le croissant fixe du bac à sable, et pas de lune sur la photo.
       [Lot 6, apports d'Astéria] la face est la vraie carte de la Lune (lune-carte.js), orientée par le repère que donne ciel-reel.js
       (libration et axe compris), et les planètes à l'œil nu (Mercure, Vénus, Mars, Jupiter, Saturne) sont posées dans le même ciel.
       Le beau prime sur le réel : l'azimut est replié sur l'écran (le Sud au centre, l'Est et l'Ouest vers les bords) et la
       hauteur compressée dans le ciel visible (de la cime des arbres à l'ouverture du cadre), si bien que la Lune levante ou
       couchante passe derrière la forêt et qu'une Lune haute reste dans l'image ; sous l'horizon, elle n'est pas dessinée
       (le décor garde son éclairage), et son éclat n'éclaire le décor que de ±8 % (la photo est déjà une nuit lumineuse). */
    let luneEtat = null, luneT = -1e9;
    const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const SANS_PLANETE = new Float32Array(20), PLANETE_C = new Float32Array(15);
    const ID3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    function planetesUnif(E, lune) {
      const pl = new Float32Array(20), co = new Float32Array(15), k = Math.max(0.7, H / 900);
      (E.planetes || []).forEach((q, i) => {
        const vis = lisse(-0.8, 3, q.alt); if (vis <= 0) return;
        const du = (((q.az - 180) % 360) + 540) % 360 - 180, u = Math.max(-1.3, Math.min(1.3, du / 95));
        const e = 0.38 + 0.52 * (1 - Math.exp(-Math.max(0, q.alt) / 28));
        const bas = lisse(0, 12, q.alt), ext = 0.4 + 0.6 * bas;                          // l'air épais près de l'horizon : plus terne, plus chaud
        // un point fixe et net (pas de scintillement), plus vif que les étoiles sans jamais crier : l'éclat suit la magnitude, très compressé
        const eclat = Math.min(1.5, Math.max(0.4, 0.45 + 0.22 * (1.5 - q.mag))) * ext * vis;
        const rayon = k * Math.min(1.7, Math.max(0.85, 0.95 + 0.11 * (1.5 - q.mag)));
        let x = W * (0.5 + 0.42 * Math.tanh(1.1 * u)), y = vue.y0 * (1 - e);
        if (lune) {       // le beau prime : une planète ne se pose jamais sur le disque de la Lune (l'écran replie le ciel : 3,4 rayons au moins)
          let dx = x - lune[0], dy = y - lune[1], dm = Math.hypot(dx, dy), mini = 3.4 * lune[2];
          if (dm < mini) { if (dm < 1e-3) { dx = 0.6; dy = -0.8; dm = 1; } x = lune[0] + dx / dm * mini; y = lune[1] + dy / dm * mini; }
        }
        pl.set([x, y, rayon, eclat], i * 4);
        co.set([q.couleur[0], q.couleur[1] * (0.8 + 0.2 * bas), q.couleur[2] * (0.55 + 0.45 * bas)], i * 3);
      });
      return { pl, co };
    }
    function luneUnif() {
      const origine = reglages.lune === 'origine' || !window.CIEL_REEL;
      const R = Math.max(8, H * 0.024), bac = modeDecor() === 1, hors = [-1e4, -1e4, R];
      const rien = { xyr: hors, S: [0, 0, 1, 0], M: ID3, C: [0, 0, 0], B: 1, nuit: 1, pl: SANS_PLANETE, plC: PLANETE_C };
      if (origine) {
        if (!bac) return rien;
        return { xyr: [W * (W > H ? 0.2 : 0.24), vue.y0 * 0.3, Math.max(6, H * 0.016)], S: [0.92 * 0.917, -0.39 * 0.917, -0.4, 1], M: ID3, C: [0.9, 0.855, 0.756], B: 1, nuit: 1, pl: SANS_PLANETE, plC: PLANETE_C };
      }
      const now = performance.now();
      if (!luneEtat || now - luneT > 5000) { luneT = now; luneEtat = window.CIEL_REEL.etat(); if (luneEtat) luneEtat.cache = null; }
      const L = luneEtat && luneEtat.lune;
      if (!L) return rien;
      const vis = lisse(-0.8, 3, L.alt);
      const du = (((L.az - 180) % 360) + 540) % 360 - 180, u = Math.max(-1.3, Math.min(1.3, du / 95));
      const e = 0.38 + 0.52 * (1 - Math.exp(-Math.max(0, L.alt) / 28));
      const ca = luneEtat.cache;
      if (!ca || ca.W !== W || ca.H !== H || ca.y0 !== vue.y0) luneEtat.cache = Object.assign({ W, H, y0: vue.y0 }, planetesUnif(luneEtat, vis > 0 ? [W * (0.5 + 0.42 * Math.tanh(1.1 * u)), vue.y0 * (1 - e), R] : null));
      const chaud = lisse(0, 14, L.alt), t0 = [1, 0.72, 0.45], t1 = [1, 0.95, 0.84];
      const teinte = t0.map((a, i) => (a + (t1[i] - a) * chaud) * 0.9 * vis);
      return {
        xyr: vis > 0 ? [W * (0.5 + 0.42 * Math.tanh(1.1 * u)), vue.y0 * (1 - e), R] : hors,
        S: [L.soleilEcran[0], L.soleilEcran[1], L.soleilEcran[2], vis], M: L.repere, C: teinte,
        B: 0.6 + 0.4 * Math.sqrt(L.lumiere), nuit: 0.94 + 0.14 * L.lumiere, pl: luneEtat.cache.pl, plC: luneEtat.cache.co,
      };
    }
    function uniformesCadre(p) {
      const cad = vue.cad || { s: 1, ox: 0, oy: 0 };
      gl.uniform2f(p.u.uImg, PHOTO.W, PHOTO.H); gl.uniform2f(p.u.uOrig, cad.ox, cad.oy); gl.uniform1f(p.u.uEchI, cad.s);
    }
    function cuireDecor() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.b.fb); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      const p = P.cuire; gl.useProgram(p.p);
      gl.uniform2f(p.u.uRes, W, H); gl.uniform1i(p.u.uMode, modeDecor()); uniformesCadre(p);
      tex(p.u.uMasq, 0, texMasq);
      gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      decorCuit = reglages.decor + W + 'x' + H + ':' + vue.id;
    }

    // ───── projection (pour les pièces posées et les gestes) ─────
    function projeter(x, y, z) { const iz = 1 / Math.max(0.5, z); return { x: (vue.cx + vue.f * x * iz) * cssW / W, y: (vue.y0 - vue.f * (y - vue.camH) * iz) * cssH / H, k: vue.f * iz * cssW / W }; }
    function versSol(sx, sy) {   // pixel CSS → point du sol (y = 0) ; null au-dessus de l'horizon
      const px = sx * W / cssW, py = sy * H / cssH;
      const dy = (vue.y0 - py) / vue.f; if (dy > -1e-4) return null;
      const t = vue.camH / -dy; return { x: (px - vue.cx) / vue.f * t, z: t };
    }
    function versMonde(sx, sy, z) { const px = sx * W / cssW, py = sy * H / cssH; return { x: (px - vue.cx) * z / vue.f, y: vue.camH + (vue.y0 - py) * z / vue.f, z }; }

    // ───── les postes de tir de la photo ─────
    // visible à la profondeur z : de xG à xD (m)
    const visibleA = (z) => ({ g: (0 - vue.cx) * z / vue.f, d: (W - vue.cx) * z / vue.f });
    function barquesVisibles() {
      if (!vue.cad) return [];
      return PHOTO.barques.map((b) => {
        const sx = (b.px - vue.cad.ox) * vue.cad.s;
        return Object.assign({ x: (b.px - PHOTO.cx) * b.z / PHOTO.F, sx }, b);
      }).filter((b) => b.sx > W * 0.1 && b.sx < W * 0.9);
    }
    // o : { u (−1 à 1 sur la largeur visible), x, z, h, poste: 'ciel'|'barque'|'barge', … } → placement complet pour l'interprète
    // la vue de référence (le compositeur rétrécit la scène pendant l'édition) : l'agrandissement des altitudes (portrait)
    // est celui de l'écran entier, pour que l'aperçu et la lecture en plein écran tirent à la même hauteur ; le plafond
    // (haut de l'écran moins la gerbe), lui, reste celui de la vue, pour que l'aperçu montre ses éclats
    function refHaut() {
      const r = reglages.reference, R = { y0: vue.y0, f: vue.f, H, altEch: vue.altEch };
      if (!r || !vue.decor.photo) return R;
      const w = r.w * pxS, h = r.h * pxS, c = cadrerPhoto(w, h), f = PHOTO.F * c.s, y0 = (PHOTO.hz - c.oy) * c.s;
      R.altEch = Math.min(1.35, Math.max(1, (y0 * vue.decor.zLoin / f + PHOTO.camH) / 300));
      return R;
    }
    function placement(piece, o) {
      const D = vue.decor, t = piece.type;
      const aerien = t === 'bombe' || t === 'salve' || t === 'fusee';
      const grand = t === 'mine' || t === 'comete' || t === 'chandelle' || t === 'batterie' || t === 'rampe' || t === 'cascade' || t === 'lance' || t === 'roue' || t === 'tourbillon' || t === 'girandole';
      const q = Object.assign({}, o);
      if (D.photo) {
        if (o.poste === 'libre') {
          // position libre : x, z (m) sur l'eau ; devant la forêt (z < 88 m) on la voit devant les arbres, derrière sinon
          const z = Math.max(12, Math.min(900, o.z || 150)), v = visibleA(z), mil = (v.g + v.d) / 2, demi = (v.d - v.g) / 2;
          q.z = z; q.x = o.x != null ? o.x : mil + (o.u || 0) * demi * 0.86; q.y0 = aerien ? 0 : 0.3;
          if (aerien) { const R = refHaut(), cal = o.calibre || piece.calibre || 100; q.hautMax = Math.max(40, (R.y0 - R.H * 0.04) * z / R.f + vue.camH - 0.62 * cal * Math.pow(cal / 100, -0.2)); if (q.hauteur) q.hauteur *= R.altEch; else q.altEch = R.altEch; }
          else if (z < 60) { q.echelle = o.echelle || Math.max(0.3, Math.min(1, z / 60)); q.eclat = o.eclat || 0.5; q.densite = (o.densite || 1) * 0.7; q.tailleFlamme = 6; }
          else { if (t === 'cascade') { q.largeur = Math.min(90, demi * 0.9); q.hauteurCascade = 11; q.vieChute = 0.9; } if (t === 'lance') q.tailleLance = 9; if (t === 'rampe') q.echelle = 2.2; if (t === 'roue') q.echelle = 2.6; if (t === 'tourbillon' || t === 'girandole') q.echelle = 2.2; }
        } else if (aerien || o.poste === 'ciel') {
          const z = o.z || (D.zTirs[0] + D.zTirs[1]) / 2, v = visibleA(z), mil = (v.g + v.d) / 2, demi = (v.d - v.g) / 2;
          q.z = z; q.x = o.x != null ? o.x : mil + (o.u || 0) * demi * 0.86; q.y0 = 0;
          // l'éclat ne sort pas par le haut : son altitude est bornée au haut de l'écran moins le rayon de la gerbe
          const R = refHaut(), cal = o.calibre || piece.calibre || 100; q.hautMax = Math.max(60, (R.y0 - R.H * 0.04) * z / R.f + vue.camH - 0.62 * cal * Math.pow(cal / 100, -0.2));
          if (q.hauteur) q.hauteur *= (o.brut ? 1 : R.altEch); else if (!o.brut) q.altEch = R.altEch;
        } else if (grand || o.poste === 'barge' || !barquesVisibles().length) {
          const z = D.zBarges, v = visibleA(z), mil = (v.g + v.d) / 2, demi = (v.d - v.g) / 2;
          q.z = z; q.x = o.x != null ? o.x : mil + (o.u || 0) * demi * 0.8; q.y0 = 0.3;
          if (t === 'cascade') { q.largeur = Math.min(90, demi * (vue.portrait ? 1.25 : 1.5)); q.hauteurCascade = 11; q.x = o.x != null ? o.x : mil; q.vieChute = 0.9; }
          if (t === 'lance') q.tailleLance = 9;
          if (t === 'rampe') q.echelle = 2.2;
          if (t === 'roue') q.echelle = 2.6; if (t === 'tourbillon' || t === 'girandole') q.echelle = 2.2;
        } else {
          // les petites pièces au sol : sur la barque visible la plus proche
          const bs = barquesVisibles(), sx = o.sx != null ? o.sx : W / 2 + (o.u || 0) * W * 0.4;
          let best = bs[0]; for (const b of bs) if (Math.abs(b.sx - sx) < Math.abs(best.sx - sx)) best = b;
          q.x = best.x + (o.dx || 0); q.z = best.z; q.y0 = best.y; q.echelle = o.echelle || (best.z < 25 ? 0.3 : 0.5); q.eclat = o.eclat || (best.z < 25 ? 0.4 : 0.45); q.densite = (o.densite || 1) * 0.6;
          q.tailleFlamme = best.z < 25 ? 5 : 7;
        }
      } else {
        q.x = o.x || 0; q.z = o.z || 60; q.y0 = o.y0 || 0;
      }
      return q;
    }
    function trouver(id) { const M = window.ARTIFICE_MAGASIN; return typeof id === 'string' ? (M && M.PAR_ID[id]) : id; }
    // tirer une pièce (description ou identifiant) à un placement
    function tirerPiece(desc, o) {
      const piece = trouver(desc); if (!piece || !vue) return null;
      const norm = PZ.normaliser(piece);
      return PZ.tirer(sim, norm, placement(norm, o || {}));
    }
    // un toucher à (sx, sy) en pixels CSS : une pièce aérienne éclate là ; une pièce au sol part du poste le plus proche
    function tirer(id, sx, sy, o) {
      const piece = trouver(id); if (!piece || !vue) return null;
      const norm = PZ.normaliser(piece), aerien = norm.type === 'bombe' || norm.type === 'salve' || norm.type === 'fusee';
      const px = sx * W / cssW;
      if (vue.decor.photo && aerien) {
        const z = vue.decor.zLoin, m = versMonde(sx, sy, z);
        // la position touchée l'emporte sur les réglages de hauteur de la pièce
        return tirerPiece(piece, Object.assign({}, o || {}, { x: m.x, z, hauteur: Math.max(40, m.y), brut: true, u: undefined }));
      }
      return tirerPiece(piece, Object.assign({ sx: px, u: (px / W) * 2 - 1 }, o || {}));
    }

    const spectacle = window.ARTIFICE_SPECTACLE && !reglages.sansSpectacle ? window.ARTIFICE_SPECTACLE.creer({ tirer: tirerPiece, sim, decor: () => reglages.decor, vue: () => vue }) : null;

    // ───── rendu WebGL ─────
    let tCour = 0;
    const lp = new Float32Array(48), lc = new Float32Array(48), lw = new Float32Array(48);
    const LOT = { k: [1.2, 0.97, 0, 0], bl: [0, 0] };
    (function () {
      const a = 1.18, d = 0.96, mi = 0.18, mo = 0.2, hm = 14, Pw = Math.pow, ad = a * d;
      const b = (-Pw(mi, a) + Pw(hm, a) * mo) / ((Pw(hm, ad) - Pw(mi, ad)) * mo);
      const c = (Pw(hm, ad) * Pw(mi, a) - Pw(hm, a) * Pw(mi, ad) * mo) / ((Pw(hm, ad) - Pw(mi, ad)) * mo);
      LOT.k = [a, d, b, c]; LOT.bl = [Math.log2(1.6), 1 / Math.log2(hm / 1.6)];
    })();
    const TAU_C = 0.085, TAU_L = 0.5;
    let expo = 1;
    const q8 = () => (flottant ? 1 : 1 / 6);

    function dessinerSeg(vao, vbo, inst, cibleT, modeTete, gain, etal, envoyer) {      // têtes : la visibilité du décor est appliquée au fragment
      if (!inst.n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); if (envoyer !== false) gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst.buf, 0, inst.n * 8);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cibleT.fb); gl.viewport(0, 0, cibleT.w, cibleT.h);
      const p = P.seg; gl.useProgram(p.p);
      gl.uniform2f(p.u.uRes, W, H); gl.uniform1f(p.u.uMode, modeTete ? 1 : 0); gl.uniform1f(p.u.uGain, gain);
      gl.uniform1f(p.u.uTete, 2.2); gl.uniform1f(p.u.uEtal, etal); gl.uniform1f(p.u.uMinW, vue.minW); gl.uniform1f(p.u.uAvecVis, modeTete ? 1 : 0);
      tex(p.u.uVis, 0, T.b.t);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, inst.n);
    }
    function fondu(c, k, eps) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.viewport(0, 0, c.w, c.h);
      gl.useProgram(P.fondu.p); gl.uniform4f(P.fondu.u.uE, eps, eps, eps, eps);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT); gl.blendFunc(gl.ONE, gl.CONSTANT_COLOR); gl.blendColor(k, k, k, k);
      gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.blendEquation(gl.FUNC_ADD);
    }
    function vider(c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    function plein(p, c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c ? c.fb : null); gl.viewport(0, 0, c ? c.w : W, c ? c.h : H); gl.useProgram(p.p); gl.bindVertexArray(vaoVide); }
    function tex(u, unite, t) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unite); }

    function rendreGL(dt, lums, gele) {
      texturesImages();
      if (provisoire && !vue.decor.noir) return;         // la photo n'est pas encore décodée : on attend (≈ 20 ms)
      if (decorCuit !== reglages.decor + W + 'x' + H + ':' + vue.id) cuireDecor();
      const g8 = q8();
      const kc = Math.exp(-dt / (TAU_C * reglages.trainee)), kl = Math.exp(-dt / (TAU_L * reglages.trainee));
      const eps = flottant ? 0.0004 : 1 / 255;
      if (!gele) {
        fondu(T.pc, kc, eps); fondu(T.pl, kl, eps);
        const dC = Math.min(1, dt / TAU_C) * 0.55 * g8, dL = Math.min(1, dt / (TAU_L * reglages.trainee)) * 0.9 * g8;
        dessinerSeg(vaoSegC, vboC, sim.instC, T.pc, false, dC, 1);
        dessinerSeg(vaoSegL, vboL, sim.instL, T.pl, false, dL, 1);
        dessinerSeg(vaoSegS, vboS, sim.instS, T.pl, false, dL * 1.6, 1);
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, vboC); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim.instC.buf, 0, sim.instC.n * 8);
        gl.bindBuffer(gl.ARRAY_BUFFER, vboL); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim.instL.buf, 0, sim.instL.n * 8);
      }
      gl.disable(gl.BLEND);
      plein(P.somme, T.s); tex(P.somme.u.uC, 0, T.pc.t); tex(P.somme.u.uL, 1, T.pl.t); tex(P.somme.u.uVis, 2, T.b.t); gl.uniform1f(P.somme.u.uGc, 1); gl.uniform1f(P.somme.u.uGl, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // les têtes nettes
      dessinerSeg(vaoSegC, vboC, sim.instC, T.s, true, 0.75 * g8, 0.35, false);
      dessinerSeg(vaoSegL, vboL, sim.instL, T.s, true, 0.75 * g8, 0.35, false);
      // fumée, à mi-définition, alpha prémultiplié
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fum.fb); gl.viewport(0, 0, T.fum.w, T.fum.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (sim.instF.n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vboFum); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim.instF.buf, 0, sim.instF.n * 10);
        const p = P.fum; gl.useProgram(p.p); gl.uniform2f(p.u.uRes, T.fum.w, T.fum.h); gl.uniform2f(p.u.uEch, T.fum.w / W, T.fum.h / H); gl.uniform1f(p.u.uT, tCour);
        tex(p.u.uBruit, 0, texBruit); tex(p.u.uVis, 1, T.b.t);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vaoFum); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, sim.instF.n);
      }
      // halo
      gl.disable(gl.BLEND);
      let src = T.s;
      for (let i = 0; i < T.bas.length; i++) {
        const d = T.bas[i]; plein(P.bas, d); tex(P.bas.u.uT, 0, src.t); gl.uniform2f(P.bas.u.uTx, 1 / src.w, 1 / src.h); gl.uniform1f(P.bas.u.uFirst, i === 0 ? 1 : 0); gl.uniform1f(P.bas.u.uTram, flottant ? 0 : 1); gl.uniform1f(P.bas.u.uIn, i === 0 ? 1 / g8 : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3); src = d;
      }
      let bas = T.bas[T.bas.length - 1];
      for (let i = T.bas.length - 2; i >= 0; i--) {
        const d = T.haut[i]; plein(P.haut, d); tex(P.haut.u.uSmall, 0, bas.t); tex(P.haut.u.uCur, 1, T.bas[i].t);
        gl.uniform2f(P.haut.u.uTx, 1 / bas.w, 1 / bas.h); gl.uniform1f(P.haut.u.uK, 1); gl.uniform1f(P.haut.u.uTram, flottant ? 0 : 1); gl.drawArrays(gl.TRIANGLES, 0, 3); bas = d;
      }
      // lumières
      const nL = Math.min(12, lums.length);
      let tot = 0;
      for (let i = 0; i < nL; i++) {
        const L = lums[i], iz = 1 / Math.max(2, L.z);
        lp[i * 4] = vue.cx + vue.f * L.x * iz; lp[i * 4 + 1] = vue.y0 - vue.f * (L.y - vue.camH) * iz; lp[i * 4 + 2] = Math.max(2, L.z); lp[i * 4 + 3] = L.y < 14 ? -Math.max(0.5, L.ray) : L.ray;
        lc[i * 4] = L.r; lc[i * 4 + 1] = L.g; lc[i * 4 + 2] = L.b; lc[i * 4 + 3] = L.I * 0.05;
        lw[i * 4] = L.x; lw[i * 4 + 1] = L.y; lw[i * 4 + 2] = L.z; lw[i * 4 + 3] = Math.min(L.ray, 6);
        tot += L.I;
      }
      const cibleE = 1 / (1 + tot * (vue.decor.sol ? 0.006 : 0.0025));
      expo += (cibleE - expo) * Math.min(1, dt * 2.5);
      // les pièces posées (bac à sable)
      vider(T.obj);
      if (objN && texAtlas) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vboObj); gl.bufferSubData(gl.ARRAY_BUFFER, 0, objBuf, 0, objN * 16);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.obj.fb); gl.viewport(0, 0, W, H);
        const p = P.obj; gl.useProgram(p.p);
        gl.uniform2f(p.u.uRes, W, H); gl.uniform2f(p.u.uAtlasNb, atlasN[0], atlasN[1]);
        tex(p.u.uAtlas, 0, texAtlas);
        gl.uniform4fv(p.u.uLw, lw); gl.uniform4fv(p.u.uLc, lc); gl.uniform1i(p.u.uNL, nL);
        const A = vue.decor.amb; gl.uniform3f(p.u.uAmb, A[0] * 26, A[1] * 26, A[2] * 26); gl.uniform3f(p.u.uE, 0, 0, 0); gl.uniform1f(p.u.uT, tCour % 1000);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(vaoObj); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, objN);
        gl.disable(gl.BLEND);
      }
      // l'éclairage des surfaces par les éclats, en quart de définition (il varie lentement dans l'image)
      const uniLum = (p) => {
        gl.uniform2f(p.u.uRes, W, H); gl.uniform1f(p.u.uF, vue.f); gl.uniform1f(p.u.uCx, vue.cx); gl.uniform1f(p.u.uY0, vue.y0); gl.uniform1f(p.u.uCamH, vue.camH);
        gl.uniform1f(p.u.uZloin, vue.decor.zLoin); gl.uniform4fv(p.u.uLp, lp); gl.uniform4fv(p.u.uLc, lc); gl.uniform1i(p.u.uNL, nL);
        gl.uniform1f(p.u.uFI, PHOTO.F); gl.uniform1f(p.u.uHzI, PHOTO.hz); gl.uniform1f(p.u.uCxI, PHOTO.cx); uniformesCadre(p);
        if (p.u.uProfX) { const pf = PHOTO.prof; gl.uniform3f(p.u.uProfX, pf.x[0], pf.x[1], pf.x[2]); gl.uniform4f(p.u.uProfZ, pf.z[0], pf.z[1], pf.z[2], pf.z[3]); gl.uniform4f(p.u.uBqX, PHOTO.bq[0], PHOTO.bq[1], PHOTO.bq[2], PHOTO.bq[3]); }
      };
      if (modeDecor() !== 2) {
        const pl = P.lumi; plein(pl, T.lum); tex(pl.u.uB, 0, T.b.t); gl.uniform1i(pl.u.uMode, modeDecor()); uniLum(pl);
        if (nL) gl.drawArrays(gl.TRIANGLES, 0, 3); else { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      }
      // composition
      const p = P.compo; plein(p, null);
      tex(p.u.uS, 0, T.s.t); tex(p.u.uH, 1, T.haut[0].t); tex(p.u.uE, 2, T.haut[3].t); tex(p.u.uFum, 3, T.fum.t);
      tex(p.u.uB, 4, T.b.t); tex(p.u.uBruit, 5, texBruit); tex(p.u.uPhoto, 6, texPhoto); tex(p.u.uMasq, 7, texMasq); tex(p.u.uObj, 8, T.obj.t); tex(p.u.uLumT, 9, T.lum.t);
      if (p.u.uSable) tex(p.u.uSable, 10, texs.sable);
      gl.uniform1i(p.u.uMode, modeDecor());
      gl.uniform2f(p.u.uRes, W, H); gl.uniform1f(p.u.uF, vue.f); gl.uniform1f(p.u.uCx, vue.cx); gl.uniform1f(p.u.uY0, vue.y0); gl.uniform1f(p.u.uCamH, vue.camH);
      gl.uniform1f(p.u.uT, tCour % 1000); gl.uniform1f(p.u.uExpo, 1.05 * expo); gl.uniform1f(p.u.uLum, 1 / g8); gl.uniform1f(p.u.uLumH, 1);
      gl.uniform1f(p.u.uHalo, 0.5 * reglages.halo); gl.uniform1f(p.u.uZloin, vue.decor.zLoin); gl.uniform1f(p.u.uZdev, Math.min(1e5, vue.decor.zDevant));
      gl.uniform4fv(p.u.uLp, lp); gl.uniform4fv(p.u.uLc, lc); gl.uniform1i(p.u.uNL, nL);
      gl.uniform4f(p.u.uK, LOT.k[0], LOT.k[1], LOT.k[2], LOT.k[3]); gl.uniform2f(p.u.uBl, LOT.bl[0], LOT.bl[1]);
      const A = vue.decor.amb; gl.uniform3f(p.u.uAmb, A[0], A[1], A[2]);
      uniformesCadre(p);
      gl.uniform1f(p.u.uFI, PHOTO.F); gl.uniform1f(p.u.uHzI, PHOTO.hz); gl.uniform1f(p.u.uCxI, PHOTO.cx);
      const LU = luneUnif();
      gl.uniform3f(p.u.uGrade, (reglages.nuit || 0.42) * LU.nuit, 0.8, 0);
      gl.uniform1f(p.u.uRive, 100); gl.uniform2f(p.u.uLant, PHOTO.lanterne[0], PHOTO.lanterne[1]);
      gl.uniform3f(p.u.uLune, LU.xyr[0], LU.xyr[1], LU.xyr[2]); gl.uniform4f(p.u.uLuneA, LU.S[0], LU.S[1], LU.S[2], LU.S[3]);
      gl.uniform3f(p.u.uLuneX, LU.M[0], LU.M[1], LU.M[2]); gl.uniform3f(p.u.uLuneY, LU.M[3], LU.M[4], LU.M[5]); gl.uniform3f(p.u.uLuneZ, LU.M[6], LU.M[7], LU.M[8]);
      gl.uniform3f(p.u.uLuneC, LU.C[0], LU.C[1], LU.C[2]); gl.uniform1f(p.u.uLuneB, LU.B);
      gl.uniform4fv(p.u.uPl, LU.pl); gl.uniform3fv(p.u.uPlC, LU.plC);
      if (!texLune) texLune = window.CIEL_REEL.textureLune(gl, 11);
      tex(p.u.uLuneT, 11, texLune);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // ───── repli 2D ─────
    let voile2d = null;
    function rendre2D(dt) {
      if (!voile2d || voile2d.width !== W || voile2d.height !== H) { voile2d = document.createElement('canvas'); voile2d.width = W; voile2d.height = H; }
      const v = voile2d.getContext('2d');
      v.globalCompositeOperation = 'source-over'; v.fillStyle = 'rgba(0,0,0,' + (1 - Math.exp(-dt / 0.25)).toFixed(3) + ')'; v.fillRect(0, 0, W, H);
      v.globalCompositeOperation = 'lighter'; v.lineCap = 'round';
      const enc = (x) => Math.round(255 * Math.min(1, Math.pow(Math.max(0, x), 1 / 2.2)));
      for (const inst of [sim.instC, sim.instL, sim.instS]) {
        const b = inst.buf;
        for (let i = 0; i < inst.n; i++) {
          const o = i * 8, I = Math.max(b[o + 5], b[o + 6], b[o + 7]); if (I < 0.05) continue;
          const k = Math.min(1, I / 2.5);
          v.strokeStyle = 'rgba(' + enc(b[o + 5] / I) + ',' + enc(b[o + 6] / I) + ',' + enc(b[o + 7] / I) + ',' + k.toFixed(3) + ')';
          v.lineWidth = Math.abs(b[o + 4]) * 1.6; v.beginPath(); v.moveTo(b[o], b[o + 1]); v.lineTo(b[o + 2] + 0.01, b[o + 3]); v.stroke();
        }
      }
      const c = c2d;
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#03050b'; c.fillRect(0, 0, W, H);
      const IP = vue.decor.image === 'baie' ? IMG.photoBaie : IMG.photo;
      if (vue.cad && IP && IP.naturalWidth) {
        const s = vue.cad.s, top = -vue.cad.oy * s;
        if (top > 0) { const g = c.createLinearGradient(0, 0, 0, top); g.addColorStop(0, '#02040b'); g.addColorStop(1, '#050f24'); c.fillStyle = g; c.fillRect(0, 0, W, top + 1); }
        c.globalAlpha = 0.55; c.drawImage(IP, -vue.cad.ox * s, top, PHOTO.W * s, PHOTO.H * s); c.globalAlpha = 1;
      } else if (vue.decor.sol) {
        const g = c.createLinearGradient(0, 0, 0, vue.y0); g.addColorStop(0, '#04060e'); g.addColorStop(1, '#0d1424'); c.fillStyle = g; c.fillRect(0, 0, W, vue.y0);
        c.fillStyle = '#0b0d12'; c.fillRect(0, vue.y0, W, H - vue.y0);
        // les pièces posées : un trait de leur couleur, de la base au sommet
        c.lineCap = 'butt';
        for (let i = 0; i < objN; i++) {
          const k = i * 16, t = objBuf;
          c.strokeStyle = 'rgb(' + Math.round(70 + 120 * t[k + 12] * (1 - t[k + 6])) + ',' + Math.round(70 + 120 * t[k + 13] * (1 - t[k + 6])) + ',' + Math.round(80 + 120 * t[k + 14] * (1 - t[k + 6])) + ')';
          c.lineWidth = Math.max(2, t[k + 4] * 2); c.beginPath(); c.moveTo(t[k], t[k + 1]); c.lineTo(t[k + 2], t[k + 3]); c.stroke();
          if (t[k + 7] > 0) { c.fillStyle = '#ffb060'; c.beginPath(); c.arc(t[k], t[k + 1], 3, 0, 7); c.fill(); }
        }
      }
      c.globalCompositeOperation = 'lighter'; c.drawImage(voile2d, 0, 0);
      c.globalCompositeOperation = 'source-over';
    }

    // ───── boucle ─────
    let dernier = performance.now(), raf = 0, fini = false;
    const mesures = { n: 0, somme: 0, ema: 16, ecart: 0, images: 0, debut: performance.now() };
    let regTemps = 0, lent = 0;
    const abonnes = [];      // fonctions appelées à chaque image (dt) : bac à sable, interface
    function etape(d, dtReel) {
      if (d > 0) {
        tCour += d;
        if (spectacle && reglages.spectacle) spectacle.maj(d);
        for (const f of abonnes) f(d);
        sim.maj(d);
      }
      sim.construire(vue);
      const lums = sim.lumieres(12);
      const amb = vue.decor.amb;
      sim.construireFumee(vue, lums, [amb[0] * 6, amb[1] * 6, amb[2] * 6]);
      if (mode === 'gl') { if (!perdu && pretGL) rendreGL(Math.max(d, 1e-4), lums, d === 0); } else rendre2D(Math.max(d, 1e-3));
      if (photoAttente) { const f = photoAttente; photoAttente = null; f(copieToile()); }
    }
    // [Lot 5] photo de la scène seule : une copie du canevas, prise dans la même tâche que le dessin (le tampon WebGL
    // n'est pas gardé) ; l'interface est faite d'éléments HTML posés par-dessus, elle n'y est donc jamais
    let photoAttente = null;
    function copieToile() { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); return c; }
    function image(now) {
      if (fini) return;
      raf = requestAnimationFrame(image);
      let dt = (now - dernier) / 1000; dernier = now;
      if (!(dt > 0)) dt = 1 / 60;
      const dtr = Math.min(dt, 0.1);
      mesures.ema += (dt * 1000 - mesures.ema) * 0.05; mesures.images++;
      if (document.hidden || reglages.figer) return;          // figer : la boucle ne dessine plus (bancs d'essai pas à pas)
      const vit = reglages.pause ? 0 : reglages.vitesse;
      etape(dtr * vit, dt);
      if (!auto && reglages.qualite !== 'fine' && !reglages.manuel && (pretGL || mode !== 'gl')) {
        regTemps += dt;
        if (mesures.ema > 26) lent += dt; else lent = Math.max(0, lent - dt * 0.5);
        if (lent > 2.5 && palier < 3 && regTemps > 3) { palier++; lent = 0; vif = 0; regTemps = 0; dimensionner(); }
        // la finesse remonte après 12 s fluides, deux fois au plus (pas d'allers-retours)
        vif = mesures.ema < 18.5 ? vif + dt : 0;
        if (vif > 12 && palier > 0 && remontees < 2) { palier--; remontees++; vif = 0; regTemps = 0; dimensionner(); }
      }
    }
    function onResize() { dimensionner(); }

    try {
      if (mode === 'gl') initGL();
    } catch (e) {
      console.warn('artifice : WebGL2 incomplet, repli 2D', e && e.message);
      mode = '2d'; gl = null;
      const c = document.createElement('canvas'); c.style.cssText = canvas.style.cssText; hote.replaceChild(c, canvas);
      canvas = c; c2d = c.getContext('2d'); W = 0;
    }
    dimensionner();
    if (!reglages.manuel) window.addEventListener('resize', onResize);
    let perdu = false;
    if (mode === 'gl') {
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; });
      canvas.addEventListener('webglcontextrestored', () => { try { initGL(); T = null; decorCuit = null; W = H = 0; dimensionner(); perdu = false; } catch (err) { console.warn('artifice : contexte non rétabli', err && err.message); } });
    }
    if (spectacle && reglages.spectacle && !reglages.sansPrechauffe) { sim.silence = true; for (let i = 0; i < 60; i++) { spectacle.maj(1 / 30); sim.maj(1 / 30); } sim.silence = false; }
    if (!reglages.manuel) raf = requestAnimationFrame((t) => { dernier = t; image(t); });

    // ───── l'atlas des pièces posées (dessiné ailleurs, au canevas 2D) ─────
    function atlas(canvasAtlas, nx, ny) {
      atlasSrc = { canvas: canvasAtlas }; atlasN = [nx, ny];
      if (mode === 'gl') { if (texAtlas) gl.deleteTexture(texAtlas); texAtlas = texImage(canvasAtlas, true); }
    }
    // les pièces posées : [{ x, y, z (base, m), axe: [ax, ay, az], h, l (m), cellule, brule (0..1), meche (0..1), teinte: [r, g, b], sel }]
    function objets(liste) {
      objN = 0; if (!vue) return;
      const tri = liste.slice().sort((a, b) => b.z - a.z);
      for (const o of tri) {
        if (objN >= OBJ_MAX) break;
        const iz = 1 / Math.max(0.5, o.z);
        const bx = vue.cx + vue.f * o.x * iz, by = vue.y0 - vue.f * (o.y - vue.camH) * iz;
        const tx = o.x + o.axe[0] * o.h, ty = o.y + o.axe[1] * o.h, tz = o.z + o.axe[2] * o.h, it = 1 / Math.max(0.5, tz);
        let sx = vue.cx + vue.f * tx * it, sy = vue.y0 - vue.f * (ty - vue.camH) * it;
        // une pièce couchée vers l'œil : on garde une longueur minimale pour la voir
        const L = Math.hypot(sx - bx, sy - by), Lmin = vue.f * iz * o.h * 0.25;
        if (L < Lmin) { const a = Math.atan2(sy - by, sx - bx) || -Math.PI / 2; sx = bx + Math.cos(a) * Lmin; sy = by + Math.sin(a) * Lmin; }
        const k = objN * 16;
        objBuf[k] = bx; objBuf[k + 1] = by; objBuf[k + 2] = sx; objBuf[k + 3] = sy;
        objBuf[k + 4] = Math.max(2, vue.f * iz * o.l * 0.5); objBuf[k + 5] = o.cellule || 0; objBuf[k + 6] = o.brule || 0; objBuf[k + 7] = o.meche || 0;
        objBuf[k + 8] = o.x; objBuf[k + 9] = o.y; objBuf[k + 10] = o.z; objBuf[k + 11] = o.h;
        const c = o.teinte || [1, 1, 1]; objBuf[k + 12] = c[0]; objBuf[k + 13] = c[1]; objBuf[k + 14] = c[2]; objBuf[k + 15] = o.sel ? 1 : 0;
        objN++;
      }
    }

    const api = {
      sim, spectacle, son, tirer, tirerPiece, placement, projeter, versSol, versMonde, objets, atlas,
      abonner(f) { abonnes.push(f); return () => { const i = abonnes.indexOf(f); if (i >= 0) abonnes.splice(i, 1); }; },
      regler(o) {
        const avant = Object.assign({}, reglages);
        Object.assign(reglages, o);
        if ((o.decor && o.decor !== avant.decor) || o.camera) {
          if (o.decor && o.decor !== avant.decor) { sim.vider(); if (spectacle) spectacle.recommencer(); }
          dimensionner(); api.effacerTraces();
        }
        if (o.qualite && o.qualite !== avant.qualite) { palier = 0; dimensionner(); }
        if (o.fumee != null) sim.fumeeDensite = reglages.fumee * (Q[reglages.qualite] || Q.normale).fum;
      },
      // [Lot 5] ce que dit le ciel : { lune réelle (phase, hauteur, azimut), à l'écran ou non, prochain lever/coucher } pour la page
      ciel() {
        const E = window.CIEL_REEL && window.CIEL_REEL.etat(); if (!E) return null;
        const L = E.lune, d = E.date, C = window.CIEL_REEL;
        return { nom: L.nom, pct: Math.round(L.fraction * 100), alt: L.alt, az: L.az, visible: L.alt > -0.8, lieu: E.lieu.nom,
          leve: L.alt > -0.8 ? null : C.prochain(d, true), couche: L.alt > -0.8 ? C.prochain(d, false) : null, date: d,
          planetes: (E.planetes || []).filter((q) => q.alt > -0.8).map((q) => ({ nom: q.nom, alt: q.alt, az: q.az, mag: q.mag })) };
      },
      photo() { return new Promise((ok) => { photoAttente = ok; setTimeout(() => { if (photoAttente === ok) { photoAttente = null; ok(copieToile()); } }, 1500); }); },
      effacerTraces() { if (T && mode === 'gl') { vider(T.pc); vider(T.pl); } },
      reglages: () => Object.assign({}, reglages),
      vue: () => vue,
      decors: DECORS, PHOTO,
      barques: () => barquesVisibles(),
      redimensionner: () => dimensionner(),
      // d'un point de l'écran (px CSS) vers un placement : { u, hauteur (m, avant l'agrandissement), z } selon le poste
      versPlacement(sx, sy, o) {
        o = o || {}; const D = vue.decor, px = sx * W / cssW;
        if (!D.photo) return null;
        const aer = !!o.aerien, poste = o.poste || (aer ? 'ciel' : 'barge');
        if (poste === 'barque') return { u: Math.max(-1, Math.min(1, (px - W / 2) / (W * 0.4))) };
        let z = poste === 'barge' ? D.zBarges : o.z || (D.zTirs[0] + D.zTirs[1]) / 2;
        if (poste === 'libre' && !aer) { const s = versSol(sx, sy); if (s && s.z > 12) z = Math.min(900, s.z); }
        const v = visibleA(z), mil = (v.g + v.d) / 2, demi = (v.d - v.g) / 2, m = versMonde(sx, sy, z);
        const r = { u: Math.max(-1.2, Math.min(1.2, (m.x - mil) / (demi * (poste === 'barge' ? 0.8 : 0.86)))) };
        if (poste === 'libre') r.z = +z.toFixed(1);
        if (aer) r.hauteur = Math.max(25, m.y / refHaut().altEch);
        return r;
      },
      // où une pièce part et éclate à l'écran (px CSS) : { base, eclat, rayon (px), q (le placement final) }
      positionEcran(desc, o) {
        const piece = trouver(desc); if (!piece || !vue) return null;
        const norm = PZ.normaliser(piece), q = placement(norm, o || {});
        const b = projeter(q.x || 0, q.y0 || 0, q.z || 60);
        const aer = norm.type === 'bombe' || norm.type === 'salve' || norm.type === 'fusee';
        let e = null, ray = 0;
        if (aer) { const h = PZ.hEff(Object.assign({}, norm, { calibre: q.calibre || norm.calibre }), q); e = projeter(q.x, h, q.z); const cal = q.calibre || norm.calibre || 100; ray = 0.62 * cal * Math.pow(cal / 100, -0.2) * e.k; }
        return { base: b, eclat: e, rayon: ray, q, aerien: aer };
      },
      pret: () => IMG.pret,
      compile: () => mode !== 'gl' || pretGL,
      // mode manuel (vignettes) : avancer et dessiner une image
      pas(dt) { etape(dt, dt); },
      avancer(dt) { tCour += dt; sim.maj(dt); },
      canvas: () => canvas,
      taille(w, h) { hote.style.width = w + 'px'; hote.style.height = h + 'px'; dimensionner(); },
      etat: () => ({ mode, flottant, W, H, pxS, palier, ema: mesures.ema, images: mesures.images, n: sim.n, nf: sim.nf, bombes: sim.bombes.length, instC: sim.instC.n, instL: sim.instL.n, instS: sim.instS.n, fum: sim.instF.n, t: tCour, expo, objets: objN, chapitre: spectacle ? spectacle.chapitre() : null, pret: IMG.pret }),
      _vis(x, y) { if (!T) return null; const r = new Uint8Array(4); gl.bindFramebuffer(gl.FRAMEBUFFER, T.b.fb); gl.readPixels(Math.round(x), H - 1 - Math.round(y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, r); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return Array.from(r); },
      detruire() { fini = true; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); if (son) son.fermer(); try { const e = gl && gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (err) { /* rien */ } canvas.remove(); },
    };
    return api;
  }
  window.ARTIFICE = { creer, DECORS, PHOTO };
})();

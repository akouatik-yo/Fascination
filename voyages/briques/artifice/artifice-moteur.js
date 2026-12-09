/* Voyages — briques/artifice · le moteur : vue, rendu WebGL2, régulateur, repli 2D
   ARTIFICE.creer(hote, reglages) → { tirer(id, x, y), tirerMonde(id, o), regler(o), etat(), vue(), detruire(), sim, spectacle }
   Chaque image :
     1. la simulation avance (pas subdivisés), le spectacle lance ses pièces ;
     2. persistance : deux tampons HDR (courte τ ≈ 0,09 s, longue τ ≈ 0,5 s) qu'on efface par mélange
        (dst × e^(−dt/τ) − ε) puis où chaque étoile dépose le segment parcouru depuis l'image précédente :
        des traînées continues à toute cadence, sans historique de positions ;
     3. lumière de la scène = persistances + têtes nettes ; fumée à mi-définition ; halo en pyramide ;
     4. composition : ciel, décor cuit éclairé par les groupes, eau (reflets miroir autour de la ligne des
        barges, ondes, scintillement), fumée, halo, courbe filmique.
   Sans WebGL2 : repli en canevas 2D (persistance par voile noir, traînées en lignes additives). */
(function () {
  'use strict';
  const GL = () => window.ARTIFICE_GLSL;

  const DECORS = {
    lac: { nom: 'Le lac', sous: 'barges sur l’eau, montagnes, village', camH: 10, zref: 380, hP: 0.75, hV: 0.66, eau: true, lune: [0.8, 0.17],
      emi: [1.0, 0.6, 0.28], amb: [0.0016, 0.0022, 0.0042], tirsZ: [350, 470], sol: 1.4,
      barges: [{ u: -0.58, z: 365 }, { u: 0.02, z: 430 }, { u: 0.6, z: 350 }] },
    remparts: { nom: 'Les remparts', sous: 'la cité fortifiée, la prairie, la foule', camH: 6, zref: 420, hP: 0.74, hV: 0.73, eau: false, lune: [0.22, 0.14],
      emi: [1.0, 0.55, 0.22], amb: [0.0018, 0.0022, 0.0036], tirsZ: [380, 480], murZ: 300 },
  };
  const colline = (X) => 10 + 14 * Math.exp(-Math.pow(X / 260, 2)) + 2;

  function creer(hote, reglages) {
    reglages = Object.assign({ decor: 'lac', halo: 1, fumee: 1, trainee: 1, qualite: 'normale', pause: false, spectacle: true, vitesse: 1 }, reglages || {});
    const C = window.ARTIFICE_COULEURS, K = window.ARTIFICE_CATALOGUE;
    const auto = !!navigator.webdriver;
    let canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    hote.appendChild(canvas);

    const sim = window.ARTIFICE_SIM({ max: 30000 });
    K.preparer(sim);
    const son = window.ARTIFICE_SON ? window.ARTIFICE_SON.creer() : null;
    let vueCour = null;
    sim.son = (type, x, y, z, p) => { if (son && vueCour) son.evenement(type, x, y, z, p, vueCour.camH); };

    // ───── qualité ─────
    const Q = { legere: { rs: 0.72, dens: 0.62, fum: 0.6, dpr: 1.25 }, normale: { rs: 1, dens: 1, fum: 1, dpr: 1.5 }, fine: { rs: 1, dens: 1.15, fum: 1.15, dpr: 2 } };
    let palier = 0;          // baisses automatiques (0 à 3)
    const PALIERS = [{ rs: 1, d: 1 }, { rs: 0.85, d: 0.85 }, { rs: 0.72, d: 0.7 }, { rs: 0.6, d: 0.56 }];

    let gl = null, mode = 'gl';
    if (!reglages.forcer2D) {
      try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!reglages.capture }); } catch (e) { gl = null; }
    }
    let flottant = false;
    if (gl) { flottant = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); }
    let c2d = null;
    if (!gl) { mode = '2d'; c2d = canvas.getContext('2d'); }

    // ───── WebGL : programmes ─────
    const P = {};
    let vaoSegC, vaoSegL, vaoSegS, vboC, vboL, vboS, vaoFum, vboFum, vaoVide, texBruit;
    function prog(vs, fs) {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < nu; i++) { const inf = gl.getActiveUniform(p, i); u[inf.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, inf.name); }
      return { p, u };
    }
    // texture de bruit périodique : r = fbm, g/b = pente (∂x, ∂y), a = un second fbm
    function bruit(N) {
      const grad = (ix, iy, per) => { const h = Math.sin(((ix % per + per) % per) * 127.1 + ((iy % per + per) % per) * 311.7) * 43758.5453; const a = (h - Math.floor(h)) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
      const perlin = (x, y, per, sd) => {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        const d = (gx, gy) => { const g = grad(ix + gx + sd * 17, iy + gy + sd * 31, per); return g[0] * (fx - gx) + g[1] * (fy - gy); };
        const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        return (d(0, 0) * (1 - u) + d(1, 0) * u) * (1 - v) + (d(0, 1) * (1 - u) + d(1, 1) * u) * v;
      };
      const f1 = new Float32Array(N * N), f2 = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        let s = 0, s2 = 0, a = 0.5;
        for (let o = 0; o < 5; o++) { const per = 4 << o, k = per / N; s += a * perlin(i * k, j * k, per, 0); s2 += a * perlin(i * k, j * k, per, 5 + o); a *= 0.5; }
        f1[j * N + i] = s; f2[j * N + i] = s2;
      }
      const d = new Uint8Array(N * N * 4);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, v = f1[k];
        const dx = f1[j * N + ((i + 1) % N)] - f1[j * N + ((i - 1 + N) % N)], dy = f1[((j + 1) % N) * N + i] - f1[((j - 1 + N) % N) * N + i];
        d[k * 4] = Math.max(0, Math.min(255, (v * 0.9 + 0.5) * 255)); d[k * 4 + 1] = Math.max(0, Math.min(255, (dx * 6 + 0.5) * 255));
        d[k * 4 + 2] = Math.max(0, Math.min(255, (dy * 6 + 0.5) * 255)); d[k * 4 + 3] = Math.max(0, Math.min(255, (f2[k] * 0.9 + 0.5) * 255));
      }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    }
    function initGL() {
      // les extensions sont à redemander après un contexte perdu puis rétabli
      flottant = !!gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
      const G = GL();
      P.seg = prog(G.VS_SEG, G.FS_SEG); P.fondu = prog(G.QUAD, G.FS_FONDU); P.somme = prog(G.QUAD, G.FS_SOMME);
      P.fum = prog(G.VS_FUM, G.FS_FUM); P.bas = prog(G.QUAD, G.FS_BAS); P.haut = prog(G.QUAD, G.FS_HAUT);
      P.decor = prog(G.QUAD, G.FS_DECOR); P.compo = prog(G.QUAD, G.FS_COMPO);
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
      vaoVide = gl.createVertexArray();
      gl.bindVertexArray(null);
      texBruit = bruit(256);
    }
    // cibles de rendu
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
    let T = null;    // toutes les cibles
    let W = 2, H = 2, cssW = 1, cssH = 1, pxS = 1, vueId = 0;
    let vue = null, decorCuit = null;

    function calculerVue() {
      const D = DECORS[reglages.decor] || DECORS.lac;
      const portrait = W < H;
      const f = Math.min(H * 1.15, (W / 2) * D.zref / 130);   // paysage : la hauteur ; portrait : ±130 m à la distance des tirs
      const y0 = H * (portrait ? D.hV : D.hP);
      const cx = W / 2;
      const visTop = y0 * D.zref / f + D.camH;
      vueId++;
      vue = { id: vueId, f, cx, y0, camH: D.camH, W, H, zref: 0.8 * pxS * D.zref, minW: Math.max(1, 0.85 * pxS), decor: D, portrait,
        altEch: Math.min(1.35, Math.max(1, visTop / 300)), demi: (W / 2) / f, yf: y0 + f * D.camH / D.zref, ys: y0 + f * D.camH / 760, echFumee: 1 };
      vueCour = vue;
      sim.zDevant = D.murZ ? D.murZ - 1 : 0;
      if (son) son.decor(reglages.decor);
    }

    function dimensionner() {
      const r = hote.getBoundingClientRect();
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
      const q = Q[reglages.qualite] || Q.normale, pa = PALIERS[palier];
      const dpr = Math.min(window.devicePixelRatio || 1, q.dpr);
      let s = dpr * q.rs * pa.rs;
      const long = Math.max(cssW, cssH) * s; if (long > 2048) s *= 2048 / long;
      pxS = s;
      const w = Math.max(2, Math.round(cssW * s)), h = Math.max(2, Math.round(cssH * s));
      sim.densite = q.dens * pa.d; sim.fumeeDensite = reglages.fumee * q.fum * (palier > 1 ? 0.8 : 1);
      if (w === W && h === H && T) { calculerVue(); return; }
      W = w; H = h; canvas.width = W; canvas.height = H;
      calculerVue();
      if (mode !== 'gl') return;
      if (T) { for (const k in T) if (Array.isArray(T[k])) T[k].forEach(libere); else libere(T[k]); }
      T = { pc: cible(W, H, true), pl: cible(W, H, true), s: cible(W, H, true), fum: cible(Math.ceil(W / 2), Math.ceil(H / 2), true),
        a: cible(W, H, false, gl.NEAREST), b: cible(W, H, false, gl.NEAREST), bas: [], haut: [] };
      let w2 = W, h2 = H;
      for (let i = 0; i < 6; i++) { w2 = Math.max(1, Math.ceil(w2 / 2)); h2 = Math.max(1, Math.ceil(h2 / 2)); T.bas.push(cible(w2, h2, true)); T.haut.push(cible(w2, h2, true)); }
      decorCuit = null;
    }

    // le paysage, cuit une fois par taille et par décor (deux sorties)
    function cuireDecor() {
      const D = vue.decor;
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.a.t, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, T.b.t, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, W, H); gl.disable(gl.BLEND);
      const p = P.decor; gl.useProgram(p.p);
      gl.uniform2f(p.u.uRes, W, H); gl.uniform1f(p.u.uF, vue.f); gl.uniform1f(p.u.uCx, vue.cx); gl.uniform1f(p.u.uY0, vue.y0);
      gl.uniform1f(p.u.uCamH, vue.camH); gl.uniform1f(p.u.uDemi, vue.demi); gl.uniform1i(p.u.uDecor, D === DECORS.lac ? 0 : 1);
      gl.uniform1f(p.u.uMurZ, D.murZ || 300);
      const bg = new Float32Array(16);
      if (D.barges) D.barges.forEach((b, i) => { bg[i * 4] = b.u * vue.demi * b.z; bg[i * 4 + 1] = b.z; bg[i * 4 + 2] = 22; bg[i * 4 + 3] = 1; });
      gl.uniform4fv(p.u.uBarge, bg);
      gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);
      decorCuit = reglages.decor + W + 'x' + H;
    }

    // ───── tirs ─────
    const postes = {
      // une pièce aérienne à la fraction u de la demi-largeur visible
      xDe: (u, z) => u * vue.demi * z * 0.86,
    };
    function tirerMonde(id, o) {
      const p = K.PAR_ID[id]; if (!p) return false;
      const D = vue.decor;
      const z = o.z || D.zref;
      let x = o.x != null ? o.x : postes.xDe(o.u || 0, z);
      const q = { x, z, h: (o.h || 150) * (o.brut ? 1 : vue.altEch), echelle: o.echelle || 1, c: o.c, c2: o.c2, angle: o.angle };
      if (p.sol) {
        if (p.eau && !D.eau) return false;
        if (D.eau) {
          if (id === 'cascade') { q.x = o.x != null ? o.x : 0; q.z = 400; q.largeur = Math.min(180, vue.demi * 400 * 1.5); q.hauteur = 52; }
          else if (!p.eau) { let best = D.barges[0], bd = 1e9; for (const b of D.barges) { const bx = b.u * vue.demi * b.z; const dd = Math.abs(bx - x * b.z / z); if (dd < bd) { bd = dd; best = b; } } q.x = best.u * vue.demi * best.z + (o.dx || 0); q.z = best.z; q.y0 = D.sol; }
        } else {
          q.z = (D.murZ || 300) - 5; q.x = Math.max(-320, Math.min(320, x * q.z / z)); q.y0 = colline(q.x) + 12.5;
          if (id === 'cascade') { q.hauteur = colline(q.x) + 44; q.largeur = Math.min(170, vue.demi * q.z * 1.4); q.x = o.x != null ? q.x : 0; q.vieChute = 0.72; }   // le rideau s'arrête au pied du mur
        }
      }
      p.tirer(sim, q);
      return true;
    }
    // un toucher à (sx, sy) en pixels CSS : la pièce éclate là
    function tirer(id, sx, sy) {
      const p = K.PAR_ID[id]; if (!p || !vue) return false;
      const px = sx * W / cssW, py = sy * H / cssH;
      const D = vue.decor, z = D.zref;
      const X = (px - vue.cx) * z / vue.f, Y = D.camH + (vue.y0 - py) * z / vue.f;
      return tirerMonde(id, { x: X, z, h: Math.max(45, Y), brut: true, echelle: 1 });
    }

    const spectacle = window.ARTIFICE_SPECTACLE ? window.ARTIFICE_SPECTACLE.creer({ tirer: tirerMonde, sim, decor: () => reglages.decor, vue: () => vue }) : null;

    // ───── rendu WebGL ─────
    let tCour = 0;
    const lp = new Float32Array(48), lc = new Float32Array(48);
    const LOT = { k: [1.2, 0.97, 0, 0], bl: [0, 0] };
    (function () {   // courbe de Lottes (comme FKR.courbeLottes) : contraste, épaule, milieu → sortie, max
      const a = 1.18, d = 0.96, mi = 0.18, mo = 0.2, hm = 14, Pw = Math.pow, ad = a * d;
      const b = (-Pw(mi, a) + Pw(hm, a) * mo) / ((Pw(hm, ad) - Pw(mi, ad)) * mo);
      const c = (Pw(hm, ad) * Pw(mi, a) - Pw(hm, a) * Pw(mi, ad) * mo) / ((Pw(hm, ad) - Pw(mi, ad)) * mo);
      LOT.k = [a, d, b, c]; LOT.bl = [Math.log2(1.6), 1 / Math.log2(hm / 1.6)];
    })();
    const TAU_C = 0.085, TAU_L = 0.5;
    let expo = 1;
    const q8 = () => (flottant ? 1 : 1 / 6);    // sans tampons flottants, on stocke la lumière divisée

    function dessinerSeg(vao, vbo, inst, cibleT, modeTete, gain, etal) {
      if (!inst.n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst.buf, 0, inst.n * 8);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cibleT.fb); gl.viewport(0, 0, cibleT.w, cibleT.h);
      const p = P.seg; gl.useProgram(p.p);
      gl.uniform2f(p.u.uRes, W, H); gl.uniform1f(p.u.uMode, modeTete ? 1 : 0); gl.uniform1f(p.u.uGain, gain);
      gl.uniform1f(p.u.uTete, 2.2); gl.uniform1f(p.u.uEtal, etal); gl.uniform1f(p.u.uMinW, vue.minW);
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
    function plein(p, c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c ? c.fb : null); gl.viewport(0, 0, c ? c.w : W, c ? c.h : H); gl.useProgram(p.p); gl.bindVertexArray(vaoVide); }
    function tex(u, unite, t) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unite); }

    function rendreGL(dt, lums, gele) {
      if (decorCuit !== reglages.decor + W + 'x' + H) cuireDecor();
      const g8 = q8();
      const kc = Math.exp(-dt / (TAU_C * reglages.trainee)), kl = Math.exp(-dt / (TAU_L * reglages.trainee));
      const eps = flottant ? 0.0004 : 1 / 255;
      if (!gele) {                    // en pause, la persistance reste telle quelle
        fondu(T.pc, kc, eps); fondu(T.pl, kl, eps);
        // dépôts : énergie de dt/τ ; une étoile immobile atteint son éclat en régime
        const dC = Math.min(1, dt / TAU_C) * 0.55 * g8, dL = Math.min(1, dt / (TAU_L * reglages.trainee)) * 0.9 * g8;
        dessinerSeg(vaoSegC, vboC, sim.instC, T.pc, false, dC, 1);
        dessinerSeg(vaoSegL, vboL, sim.instL, T.pl, false, dL, 1);
        // les étincelles de sillage : un peu plus de dépôt, pas de tête (elles bougent à peine)
        dessinerSeg(vaoSegS, vboS, sim.instS, T.pl, false, dL * 1.6, 1);
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, vboC); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim.instC.buf, 0, sim.instC.n * 8);
        gl.bindBuffer(gl.ARRAY_BUFFER, vboL); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim.instL.buf, 0, sim.instL.n * 8);
      }
      // la lumière de la scène : persistances, puis les têtes nettes
      gl.disable(gl.BLEND);
      plein(P.somme, T.s); tex(P.somme.u.uC, 0, T.pc.t); tex(P.somme.u.uL, 1, T.pl.t); gl.uniform1f(P.somme.u.uGc, 1); gl.uniform1f(P.somme.u.uGl, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // (les instances sont déjà dans les tampons)
      const tete = (vao, inst) => { if (!inst.n) return; gl.bindFramebuffer(gl.FRAMEBUFFER, T.s.fb); gl.viewport(0, 0, W, H);
        const p = P.seg; gl.useProgram(p.p); gl.uniform2f(p.u.uRes, W, H); gl.uniform1f(p.u.uMode, 1); gl.uniform1f(p.u.uGain, 0.75 * g8); gl.uniform1f(p.u.uTete, 2.2); gl.uniform1f(p.u.uEtal, 0.35); gl.uniform1f(p.u.uMinW, vue.minW);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, inst.n); };
      tete(vaoSegC, sim.instC); tete(vaoSegL, sim.instL);
      // fumée, à mi-définition, alpha prémultiplié
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fum.fb); gl.viewport(0, 0, T.fum.w, T.fum.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (sim.instF.n) {
        gl.bindBuffer(gl.ARRAY_BUFFER, vboFum); gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim.instF.buf, 0, sim.instF.n * 10);
        const p = P.fum; gl.useProgram(p.p); gl.uniform2f(p.u.uRes, T.fum.w, T.fum.h); gl.uniform2f(p.u.uEch, T.fum.w / W, T.fum.h / H); gl.uniform1f(p.u.uT, tCour);
        tex(p.u.uBruit, 0, texBruit);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vaoFum); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, sim.instF.n);
      }
      // halo : réduction puis remontée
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
        const L = lums[i], iz = 1 / Math.max(5, L.z);
        lp[i * 4] = vue.cx + vue.f * L.x * iz; lp[i * 4 + 1] = vue.y0 - vue.f * (L.y - vue.camH) * iz; lp[i * 4 + 2] = L.z; lp[i * 4 + 3] = L.ray;
        lc[i * 4] = L.r; lc[i * 4 + 1] = L.g; lc[i * 4 + 2] = L.b; lc[i * 4 + 3] = L.I * 0.05;
        tot += L.I;
      }
      // exposition : un peu moins quand le ciel est plein (le final ne sature pas)
      const cible = 1 / (1 + tot * 0.0025);
      expo += (cible - expo) * Math.min(1, dt * 2.5);
      // composition
      const p = P.compo; plein(p, null);
      tex(p.u.uS, 0, T.s.t); tex(p.u.uH, 1, T.haut[0].t); tex(p.u.uE, 2, T.haut[3].t); tex(p.u.uFum, 3, T.fum.t);
      tex(p.u.uA, 4, T.a.t); tex(p.u.uB, 5, T.b.t); tex(p.u.uBruit, 6, texBruit);
      gl.uniform2f(p.u.uRes, W, H); gl.uniform1f(p.u.uF, vue.f); gl.uniform1f(p.u.uCx, vue.cx); gl.uniform1f(p.u.uY0, vue.y0); gl.uniform1f(p.u.uCamH, vue.camH);
      gl.uniform1f(p.u.uYf, vue.yf); gl.uniform1f(p.u.uYs, vue.ys); gl.uniform1f(p.u.uT, tCour % 1000); gl.uniform1f(p.u.uExpo, 1.05 * expo); gl.uniform1f(p.u.uLum, 1 / g8); gl.uniform1f(p.u.uLumH, 1);
      gl.uniform1f(p.u.uHalo, 0.5 * reglages.halo); gl.uniform1f(p.u.uEau, vue.decor.eau ? 1 : 0);
      const D = vue.decor;
      gl.uniform1f(p.u.uLune, D.lune ? 1 : 0); gl.uniform2f(p.u.uLuneP, (D.lune ? D.lune[0] : 0) * W, (D.lune ? D.lune[1] : 0) * H);
      gl.uniform4fv(p.u.uLp, lp); gl.uniform4fv(p.u.uLc, lc); gl.uniform1i(p.u.uNL, nL);
      gl.uniform4f(p.u.uK, LOT.k[0], LOT.k[1], LOT.k[2], LOT.k[3]); gl.uniform2f(p.u.uBl, LOT.bl[0], LOT.bl[1]);
      gl.uniform3f(p.u.uEmi, D.emi[0], D.emi[1], D.emi[2]); gl.uniform3f(p.u.uAmb, D.amb[0], D.amb[1], D.amb[2]);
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
          v.lineWidth = b[o + 4] * 1.6; v.beginPath(); v.moveTo(b[o], b[o + 1]); v.lineTo(b[o + 2] + 0.01, b[o + 3]); v.stroke();
        }
      }
      const c = c2d;
      const g = c.createLinearGradient(0, 0, 0, vue.y0); g.addColorStop(0, '#02040b'); g.addColorStop(1, '#0b1220');
      c.globalCompositeOperation = 'source-over'; c.fillStyle = g; c.fillRect(0, 0, W, vue.y0);
      c.fillStyle = vue.decor.eau ? '#03070d' : '#040604'; c.fillRect(0, vue.y0, W, H - vue.y0);
      c.globalCompositeOperation = 'lighter'; c.drawImage(voile2d, 0, 0);
      if (vue.decor.eau) { c.save(); c.globalAlpha = 0.35; c.translate(0, 2 * vue.yf); c.scale(1, -1); c.drawImage(voile2d, 0, 0); c.restore(); }
      c.globalCompositeOperation = 'source-over'; c.fillStyle = '#05070a';
      c.beginPath(); c.moveTo(0, vue.y0); for (let x = 0; x <= W; x += 8) c.lineTo(x, vue.y0 - 8 - 14 * Math.abs(Math.sin(x * 0.007) + 0.5 * Math.sin(x * 0.023))); c.lineTo(W, vue.y0); c.fill();
      if (!vue.decor.eau) c.fillRect(0, vue.y0, W, H - vue.y0);
    }

    // ───── boucle ─────
    let dernier = performance.now(), raf = 0, fini = false;
    const mesures = { n: 0, somme: 0, ema: 16, ecart: 0, images: 0, debut: performance.now() };
    let regTemps = 0, lent = 0;
    function image(now) {
      if (fini) return;
      raf = requestAnimationFrame(image);
      let dt = (now - dernier) / 1000; dernier = now;
      if (!(dt > 0)) dt = 1 / 60;
      const dtr = Math.min(dt, 0.1);
      mesures.ema += (dt * 1000 - mesures.ema) * 0.05; mesures.images++;
      if (document.hidden) return;
      const vit = reglages.pause ? 0 : reglages.vitesse;
      const d = dtr * vit;
      if (d > 0) {
        tCour += d;
        if (spectacle && reglages.spectacle) spectacle.maj(d);
        sim.maj(d);
      }
      sim.construire(vue);
      const lums = sim.lumieres(12);
      const amb = vue.decor.amb;
      sim.construireFumee(vue, lums, [amb[0] * 6, amb[1] * 6, amb[2] * 6]);
      if (mode === 'gl') { if (!perdu) rendreGL(Math.max(d, 1e-4), lums, d === 0); } else rendre2D(Math.max(d, 1e-3));
      // régulateur : tôt, au plus trois baisses, jamais sous automate
      if (!auto && reglages.qualite !== 'fine') {
        regTemps += dt;
        if (mesures.ema > 26) lent += dt; else lent = Math.max(0, lent - dt * 0.5);
        if (lent > 2.5 && palier < 3 && regTemps > 3) { palier++; lent = 0; regTemps = 0; dimensionner(); }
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
    window.addEventListener('resize', onResize);
    // contexte perdu (application mise en arrière-plan sur Android) : on attend, puis on reconstruit tout
    let perdu = false;
    if (mode === 'gl') {
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdu = true; });
      canvas.addEventListener('webglcontextrestored', () => { try { initGL(); T = null; decorCuit = null; W = H = 0; dimensionner(); perdu = false; } catch (err) { console.warn('artifice : contexte non rétabli', err && err.message); } });
    }
    // un départ en régime : quelques secondes déjà jouées, sans bruit
    if (spectacle && reglages.spectacle && !reglages.sansPrechauffe) { sim.silence = true; for (let i = 0; i < 60; i++) { spectacle.maj(1 / 30); sim.maj(1 / 30); } sim.silence = false; }
    raf = requestAnimationFrame((t) => { dernier = t; image(t); });

    const api = {
      sim, spectacle, son, tirer, tirerMonde,
      regler(o) {
        const avant = Object.assign({}, reglages);
        Object.assign(reglages, o);
        if (o.decor && o.decor !== avant.decor) { sim.vider(); dimensionner(); if (spectacle) spectacle.recommencer(); if (T) { for (const c of [T.pc, T.pl]) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } } }
        if (o.qualite && o.qualite !== avant.qualite) { palier = 0; dimensionner(); }
        if (o.fumee != null) sim.fumeeDensite = reglages.fumee * (Q[reglages.qualite] || Q.normale).fum;
      },
      reglages: () => Object.assign({}, reglages),
      vue: () => vue,
      decors: DECORS,
      etat: () => ({ mode, flottant, W, H, pxS, palier, ema: mesures.ema, images: mesures.images, n: sim.n, nf: sim.nf, bombes: sim.bombes.length, instC: sim.instC.n, instL: sim.instL.n, instS: sim.instS.n, fum: sim.instF.n, t: tCour, expo, chapitre: spectacle ? spectacle.chapitre() : null }),
      // pour les bancs : le décor cuit en un pixel (couleur, occultation ; normale, émission, nature)
      _decor(x, y) { if (!T) return null; const r = new Uint8Array(4), q = new Uint8Array(4); const py = H - 1 - Math.round(y);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.a.fb); gl.readPixels(Math.round(x), py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, r);
        gl.bindFramebuffer(gl.FRAMEBUFFER, T.b.fb); gl.readPixels(Math.round(x), py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return { A: Array.from(r), B: Array.from(q), nat: Math.round(q[3] / 255 * 8) }; },
      detruire() { fini = true; cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); if (son) son.fermer(); canvas.remove(); },
    };
    return api;
  }
  window.ARTIFICE = { creer, DECORS };
})();

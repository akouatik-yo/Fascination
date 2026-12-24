/* Le Cristal · le quartz, moteur de rendu (voir CONTRAT.md). Demande ../gl/gl.js, cr-pierre-croissance.js et cr-quartz-glsl.js.
   Trois règles de coût, tirées des mesures sur tablette :
   1. aucun nuanceur n'est attendu : ils sont lancés par lots, on demande s'ils sont finis (KHR_parallel_shader_compile) et la scène se
      contente de ceux qui sont prêts (le caillou fermé n'en demande que trois) ;
   2. le temps de la carte graphique est MESURÉ (clôtures GL), jamais déduit de la cadence : il règle la définition de l'image en
      mouvement et la hauteur des bandes de l'image posée ;
   3. l'image posée se calcule bande par bande ; l'écran ne change qu'à la fin d'une passe entière. */
(function (CR) {
  'use strict';
  const Q = CR.quartzRendu = {};
  /* absorption par unité de longueur (rayon de pierre = 1) ; roche : [clarté, -, part de gris] */
  Q.MATIERES = {
    amethyste: { nom: 'Améthyste', sigma: [20, 41, 4.4], sigma2: [13.5, 42, 6.6], teinte: 1, lait: 1, laitC: [0.82, 0.76, 0.91] },
    roche: { nom: 'Cristal de roche', sigma: [0.2, 0.2, 0.2], sigma2: [0.2, 0.2, 0.2], teinte: 0.2, lait: 0.9, laitC: [0.88, 0.90, 0.93] },
    fume: { nom: 'Quartz fumé', sigma: [13, 18, 25], sigma2: [11, 17, 25], teinte: 1, lait: 0.8, laitC: [0.84, 0.80, 0.76] },
    citrine: { nom: 'Citrine', sigma: [1.6, 9, 34], sigma2: [2.4, 11, 34], teinte: 0.9, lait: 0.9, laitC: [0.92, 0.86, 0.76] },
    fluorite: { nom: 'Fluorite', cube: 1, indice: 1.434, sigma: [9, 17, 3.2], sigma2: [8.5, 1.6, 5.2], teinte: 1, lait: 0.4, laitC: [0.80, 0.80, 0.84], roche: [0.95, 0, 0.75] },
    pyrite: { nom: 'Pyrite', cube: 1, metal: [0.88, 0.70, 0.40], sigma: [1, 1, 1], sigma2: [1, 1, 1], teinte: 0, lait: 0, laitC: [0.55, 0.52, 0.48], roche: [0.62, 0, 0.9] }
  };

  Q.creer = function (canvas, o) {
    o = o || {};
    const G = CR.quartzGLSL, Pc = CR.pierreCroissance;
    const M = { perdu: false, w: 0, h: 0, part: 0.6, bornes: [0.4, 0.8], mesures: { vif: 0, pose: 0, part: 0.6 }, scelle: false };
    const C = window.VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'quartz', perdu() { M.perdu = true; }, restaure() { tout(); M.perdu = false; if (o.restaure) o.restaure(); } });
    if (!C) return null;
    const gl = C.gl; M.C = C; M.gl = gl;
    let R = null, geos = [null, null, null], cadre = null, vif = null, nCumul = 0, par = null, images = {}, tour = 0, attente = null, passe = null, sondeCle = '', sondeFace = 6;

    /* ── nuanceurs sans attente ── */
    const def = (fin, reb, cube) => '#define FIN ' + fin + '\n#define REBONDS ' + reb + '\n#define SEUIL ' + (fin === 2 ? '.52' : '.84') + '\n#define CUBE ' + cube + '\n';
    const cri = (fin, reb, cube) => [G.VS_CRI, G.TETE + def(fin, reb, cube) + G.MONDE + G.PIERRE + G.CRISTAL + G.FIN_CRI], coupe = (fin, reb, cube) => [G.VS_COUPE, G.TETE + def(fin, reb, cube) + G.MONDE + G.PIERRE + G.CRISTAL + G.ROCHE + G.FS_COUPE];
    const SOURCES = {
      fond: () => [G.PLEIN, G.TETE + G.MONDE + G.FS_FOND], roche: () => [G.VS_SURF, G.TETE + G.MONDE + G.PIERRE + G.ROCHE + G.FS_ROCHE], tirage: () => [G.PLEIN, G.FS_TIRAGE], bas: () => [G.PLEIN, G.FS_BAS], haut: () => [G.PLEIN, G.FS_HAUT], cumul: () => [G.PLEIN, G.FS_CUMUL],
      paroi: () => [G.VS_SURF, G.TETE + G.MONDE + G.PIERRE + G.FS_PAROI], nuit: () => [G.VS_CRI, G.FS_NUIT],
      cri00: () => cri(0, 2, 0), cri10: () => cri(1, 3, 0), cri20: () => cri(2, 6, 0), coupe10: () => coupe(1, 3, 0), coupe20: () => coupe(2, 6, 0), tranche0: () => [G.VS_TRANCHE, G.TETE + def(1, 1, 0) + G.MONDE + G.PIERRE + G.CRISTAL + G.FS_TRANCHE],
      cri01: () => cri(0, 2, 1), cri11: () => cri(1, 3, 1), cri21: () => cri(2, 6, 1), coupe11: () => coupe(1, 3, 1), coupe21: () => coupe(2, 6, 1), tranche1: () => [G.VS_TRANCHE, G.TETE + def(1, 1, 1) + G.MONDE + G.PIERRE + G.CRISTAL + G.FS_TRANCHE]
    };
    const BL = CR.pierreBloc;
    Object.assign(SOURCES, { veines: () => [G.PLEIN, G.TETE + BL.FS_VEINES], coupeB1: () => [G.VS_COUPE, G.TETE + G.MONDE + G.PIERRE + G.ROCHE + BL.FS_SERP], coupeB2: () => [G.VS_COUPE, G.TETE + G.MONDE + G.PIERRE + G.ROCHE + BL.FS_MASSE], peauB2: () => [G.VS_SURF, G.TETE + G.MONDE + G.PIERRE + G.ROCHE + BL.FS_PEAU] });
    let lances = {}, P = {};
    /* l'un après l'autre (la file du noyau) : la carte n'est jamais prise longtemps, et aucun programme n'est interrogé avant d'être fini */
    function lancer(noms) {
      for (const n of noms) {
        if (lances[n]) continue; const L = lances[n] = { p: null, v: null, f: null, fini: false, t: 0 };
        CR.noyau.compilerPlusTard({ gl, lancer() {
          if (gl.isContextLost() || lances[n] !== L) return; const [vs, fs] = SOURCES[n](), v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER), p = gl.createProgram(); L.t = performance.now();
          gl.shaderSource(v, vs); gl.compileShader(v); gl.shaderSource(f, fs); gl.compileShader(f); gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); L.p = p; L.v = v; L.f = f;
        }, verifier() { L.fini = !!L.p; } });
      }
    }
    function pret(n) {
      if (P[n]) return P[n]; const L = lances[n]; if (!L) { lancer([n]); return null; } if (L.rate || !L.fini) return null;
      if (!gl.getProgramParameter(L.p, gl.LINK_STATUS)) { if (!gl.isContextLost()) { L.rate = true; console.error('nuanceur ' + n + ' : ' + gl.getProgramInfoLog(L.p) + (gl.getShaderInfoLog(L.v) || '') + (gl.getShaderInfoLog(L.f) || '')); } return null; }
      const u = {}, t = {}, k = gl.getProgramParameter(L.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < k; i++) { const a = gl.getActiveUniform(L.p, i), nom = a.name.replace(/\[0\]$/, ''); u[nom] = gl.getUniformLocation(L.p, a.name); t[nom] = a.type; }
      gl.deleteShader(L.v); gl.deleteShader(L.f); M.compile = Math.round(performance.now() - L.t); return (P[n] = { p: L.p, u, t });
    }
    const tous = (L) => { let ok = true; for (const n of L) if (!pret(n)) ok = false; return ok; };
    const LOT = { pierre: ['fond', 'roche', 'tirage', 'bas', 'haut'], vif: (c) => ['fond', 'tirage', 'bas', 'haut', 'paroi', 'nuit', 'cri0' + c, 'cri1' + c, 'coupe1' + c, 'tranche' + c], seul: (c) => ['fond', 'tirage', 'bas', 'haut', 'nuit', 'cri1' + c], pose: (c) => ['cumul', 'cri2' + c, 'coupe2' + c], poseSeul: (c) => ['cumul', 'cri2' + c] };
    /* ce qu'on peut montrer : 0 rien, 1 la pierre fermée, 2 les cristaux, 3 aussi l'image posée */
    M.pret = function (V) {
      const blo = blocDe(V); if (blo) { const k = [...LOT.pierre, 'peauB2']; lancer(k); if (!tous(k)) return 0; const q = blo === 1 ? ['veines', 'coupeB1', 'cumul'] : ['coupeB2', 'cumul']; lancer(q); return tous(q) ? 3 : 1; }
      const c = cubeDe(V), seul = V.seul; if (!seul && !tous(LOT.pierre)) return 0; const a = seul ? LOT.seul(c) : LOT.vif(c); lancer(a);
      if (!tous(a)) return seul ? 0 : 1; const b = seul ? LOT.poseSeul(c) : LOT.pose(c); lancer(b); return tous(b) ? 3 : 2;
    };
    const blocDe = (V) => (Q.MATIERES[V.matiere] || {}).bloc || 0;
    const cubeDe = (V) => ((Q.MATIERES[V.matiere] || {}).cube ? 1 : 0);

    /* uniformes typés, cubes et entiers compris */
    function poser(p, u) {
      gl.useProgram(p.p); let un = 0;
      for (const k in p.u) {
        const l = p.u[k], v = u[k]; if (v == null) continue; const t = p.t[k];
        if (t === gl.SAMPLER_2D || t === gl.UNSIGNED_INT_SAMPLER_2D || t === gl.SAMPLER_CUBE) { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(t === gl.SAMPLER_CUBE ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, v.t || v); gl.uniform1i(l, un++); }
        else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v);
        else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v);
      }
    }
    /* bruit raccordable, quatre voies : nuages, nuages serrés, filaments, grain */
    let BR = null;
    function bruit() {
      const n = 256; if (BR) return BR; const D = new Uint8Array(n * n * 4), r = Pc.alea(77);
      const champ = (oct, pers, base) => {
        const F = new Float32Array(n * n); let a = 1;
        for (let e = 0; e < oct; e++) {
          const c = base << e; if (c > n) break; const g = Float32Array.from({ length: c * c }, r), I = new Int32Array(n), J = new Int32Array(n), W = new Float32Array(n);
          for (let x = 0; x < n; x++) { const u = x * c / n, i = Math.floor(u), f = u - i; I[x] = i; J[x] = (i + 1) % c; W[x] = f * f * (3 - 2 * f); }
          for (let y = 0; y < n; y++) { const j = I[y] * c, k = J[y] * c, fy = W[y]; for (let x = 0; x < n; x++) { const i = I[x], m = J[x], f = W[x], h = g[j + i] + (g[j + m] - g[j + i]) * f, b = g[k + i] + (g[k + m] - g[k + i]) * f; F[y * n + x] += a * (h + (b - h) * fy); } }
          a *= pers;
        }
        let mn = 9, mx = -9; for (let i = 0; i < n * n; i++) { if (F[i] < mn) mn = F[i]; if (F[i] > mx) mx = F[i]; } for (let i = 0; i < n * n; i++) F[i] = (F[i] - mn) / (mx - mn); return F;
      };
      const A = champ(5, 0.55, 4), B = champ(5, 0.6, 8), E = champ(4, 0.6, 6), H = champ(3, 0.8, 32);
      for (let i = 0; i < n * n; i++) { D[i * 4] = A[i] * 255; D[i * 4 + 1] = B[i] * 255; D[i * 4 + 2] = (1 - Math.abs(2 * E[i] - 1)) * 255; D[i * 4 + 3] = H[i] * 255; }
      return (BR = D);
    }
    const uni = (r, v, b, a) => C.texture(1, 1, { donnees: new Uint8Array([r, v, b, a == null ? 255 : a]), repete: true });
    function cube(n, fi, fo, ty, data) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, fi, n, n, 0, fo, ty, Array.isArray(data) ? data[f] : data || null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
      return t;
    }
    function tout() {
      const retour = geos; geos = [null, null, null]; cadre = null; vif = null; lances = {}; P = {}; attente = null; passe = null; nCumul = 0; sondeCle = ''; par = gl.getExtension('KHR_parallel_shader_compile'); R = {}; lancer(LOT.pierre);
      R.bruit = C.texture(256, 256, { donnees: bruit(), repete: true, mip: true, aniso: true }); R.tRoche = uni(120, 105, 95); R.tAgate = uni(170, 178, 192); R.tBois = uni(92, 92, 94); R.tVoile = uni(30, 30, 30); R.tDecor = uni(70, 74, 92);
      for (const k in images) M.image(k, images[k]);
      R.cubeN = 128; R.cube = C.caps.cible16 ? cube(R.cubeN, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT) : cube(R.cubeN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); R.noir = cube(1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 5, 10, 255]));
      R.cubeF = gl.createFramebuffer(); R.cubeZ = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.cubeZ); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, R.cubeN, R.cubeN);
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.cubeF); gl.clearColor(0.05, 0.045, 0.055, 1); for (let f = 0; f < 6; f++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, R.cube, 0); gl.clear(gl.COLOR_BUFFER_BIT); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      R.lissage = C.caps.cible16 ? Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])[0] || 0) : 0; R.vide = gl.createVertexArray(); retour.forEach((g, i) => { if (g) { if (g.source.peau) M.peau(g.source.peau, i); if (g.fiss) M.fissures(g.fiss, i); if (g.source.corps) M.corps(g.source.corps, i); } }); if (M.w) { const w = M.w, h = M.h; M.w = 0; M.taille(w, h); }
    }
    M.image = (k, i) => { if (!i) return; images[k] = i; k = 't' + k[0].toUpperCase() + k.slice(1); if (R) { C.liberer(R[k]); R[k] = C.texture(0, 0, { source: i, repete: k !== 'tDecor', mip: true, aniso: true }); } M.sonderTout(); };

    const vao = (data, tailles, indices) => {
      const v = gl.createVertexArray(), b = gl.createBuffer(), n = tailles.reduce((a, x) => a + x, 0); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      let d = 0, e = null; tailles.forEach((t, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, n * 4, d * 4); d += t; });
      if (indices) { e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW); } gl.bindVertexArray(null);
      return { v, b, e, n: indices ? indices.length : data.length / n };
    };
    const jeter = (g) => { if (g) { gl.deleteVertexArray(g.v); gl.deleteBuffer(g.b); if (g.e) gl.deleteBuffer(g.e); } };
    const geo = (i) => geos[i] || (geos[i] = { source: {}, cle: '', cote: '' });
    /* la peau : la roche et la paroi (arrivent en premier) */
    M.peau = function (p, i) { const g = geo(i || 0); g.source.peau = p; jeter(g.ext); jeter(g.int); if (g.forme) gl.deleteTexture(g.forme); g.ext = vao(p.ext.D, [3, 3], p.ext.I); g.int = vao(p.int.D, [3, 3], p.int.I); g.forme = cube(p.n, gl.RGBA16F, gl.RGBA, gl.FLOAT, p.forme); M.sonderTout(); };
    /* le corps : les cristaux. X = { L (cristaux allégés), duree, d, g, s, seul } */
    M.corps = function (X, i) {
      const g = geo(i || 0); g.source.corps = X; jeter(g.cri); jeter(g.qui); C.liberer(g.tex); C.liberer(g.tranche); if (g.tete) { gl.deleteTexture(g.tete); gl.deleteTexture(g.liste); } g.tranche = X.seul ? null : C.cible(1024, 1024, { format: 'rgba16f', filtre: 'proche', profondeur: true }); g.L = X.L; g.duree = X.duree; g.seul = !!X.seul; g.bornes = X.s.bornes; g.grille = X.g;
      g.tex = C.texture(X.d.l, X.d.h, { format: 'rgba32f', filtre: 'proche', donnees: X.d.D }); g.cri = vao(X.s.v, [4]); g.qui = null; g.cle = ''; g.plages = [[0, g.cri.n]]; g.coteCle = '';
      const ent = (l, h, fi, fo, ty, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, fi, l, h, 0, fo, ty, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
      g.tete = ent(X.g.cote * X.g.cote, X.g.cote, gl.RG32UI, gl.RG_INTEGER, gl.UNSIGNED_INT, X.g.tete); g.liste = ent(X.g.lS, X.g.hS, gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, X.g.corps);
      if (!g.forme) g.forme = cube(1, gl.RGBA16F, gl.RGBA, gl.FLOAT, new Float32Array([1, 1, 1, 1])); M.sonderTout();
    };
    M.vider = (i) => { const g = geos[i]; if (!g) return; ['cri', 'ext', 'int', 'qui'].forEach((k) => jeter(g[k])); C.liberer(g.tex); C.liberer(g.tranche); C.liberer(g.veines); if (g.forme) gl.deleteTexture(g.forme); if (g.tete) { gl.deleteTexture(g.tete); gl.deleteTexture(g.liste); } geos[i] = null; };
    M.a = (i) => ({ peau: !!(geos[i || 0] && geos[i || 0].ext), corps: !!(geos[i || 0] && geos[i || 0].cri) });

    /* ── cibles ── */
    function jeterVif() { if (!vif) return; C.liberer(vif.hdr); if (vif.ms) { gl.deleteFramebuffer(vif.ms); gl.deleteRenderbuffer(vif.mc); gl.deleteRenderbuffer(vif.mz); } vif = null; }
    function faireVif() {
      /* une seule cible, à la plus grande part permise ; on n'en emploie qu'un coin. En refaire une oblige à attendre la carte graphique (gel). */
      const w = Math.max(2, Math.ceil(M.w * Math.max(M.part, M.bornes[1]))), h = Math.max(2, Math.ceil(M.h * Math.max(M.part, M.bornes[1]))); if (vif && vif.w >= w && vif.h >= h && vif.de === M.w + 'x' + M.h) return; jeterVif();
      vif = { w, h, de: M.w + 'x' + M.h, hdr: C.cible(w, h, { format: 'rgba16f', profondeur: true }) };
      const n = R.lissage; if (n < 2) return;
      vif.ms = gl.createFramebuffer(); vif.mc = gl.createRenderbuffer(); vif.mz = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, vif.ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, vif.mc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, vif.mc);
      gl.bindRenderbuffer(gl.RENDERBUFFER, vif.mz); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, vif.mz);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(vif.ms); gl.deleteRenderbuffer(vif.mc); gl.deleteRenderbuffer(vif.mz); vif.ms = null; }
    }
    M.taille = function (w, h) {
      if (cadre && M.w === w && M.h === h) return; M.w = w; M.h = h; if (cadre) { C.liberer(cadre.hdr); C.liberer(cadre.cumul); cadre.bas.concat(cadre.haut).forEach((c) => C.liberer(c)); }
      cadre = { hdr: C.cible(w, h, { format: 'rgba16f', profondeur: true }), cumul: C.double(w, h, { format: 'rgba32f', filtre: 'proche' }), bas: [], haut: [] };
      let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); cadre.bas.push(C.cible(a, b, { format: 'rgba16f' })); if (i < 5) cadre.haut.push(C.cible(a, b, { format: 'rgba16f' })); }
      nCumul = 0; passe = null; M.sonderTout();
    };
    /* halo en pyramide, puis courbe de tons, vers l'écran */
    function plein(p, cible, u) { gl.bindFramebuffer(gl.FRAMEBUFFER, cible ? cible.f : null); gl.viewport(0, 0, cible ? cible.w : M.w, cible ? cible.h : M.h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); poser(p, u); gl.bindVertexArray(R.vide); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    let ech = [1, 1, 1, 1]; const UN = [1, 1, 1, 1];      // le coin employé de la cible vive
    const COMP = { expo: 1, halo: 0.75, vignette: 0.36, grain: 1 / 255 };
    function tirer1(source, c) {
      c = Object.assign({}, COMP, c || {}); let s = source; for (let i = 0; i < 6; i++) { plein(P.bas, cadre.bas[i], { uS: s, uTx: [0.5 / cadre.bas[i].w, 0.5 / cadre.bas[i].h], uPremier: i ? 0 : 1, uEch: s === (vif && vif.hdr) ? ech : UN }); s = cadre.bas[i]; }
      for (let i = 4; i >= 0; i--) { plein(P.haut, cadre.haut[i], { uS: s, uC: cadre.bas[i], uTx: [0.7 / s.w, 0.7 / s.h] }); s = cadre.haut[i]; }
      plein(P.tirage, null, { uS: source, uEch: source === (vif && vif.hdr) ? ech : UN, uHalo: s, uExpo: c.expo, uK: c.halo / 6, uVignette: c.vignette, uGrain: c.grain, uTrait: c.trait || [0, 0] });
    }

    const inv = (m, p) => { const x = p[0] - m[12], y = p[1] - m[13], z = p[2] - m[14]; return [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z]; };   // rotation + translation
    const mul = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + l] * b[c * 4 + k]; r[c * 4 + l] = s; } return r; };
    M.inv = inv; M.mul = mul;
    M.repere = (N) => { const A = Pc.unit(Math.abs(N[1]) < 0.9 ? Pc.croix([0, 1, 0], N) : Pc.croix([1, 0, 0], N)); return [A, Pc.croix(N, A)]; };

    /* uniformes d'une moitié : V = la vue (voir dessiner), m = { M, coupe: [n, d] | null, miroir } */
    function commun(V, m, g) {
      const mat = Q.MATIERES[V.matiere] || Q.MATIERES.amethyste, N = m.coupe || [0, 0, 1, 9], [A, B] = M.repere(N), r = V.lampe.p, L = V.lampe, k = (a, b) => (a == null ? b : a);
      return { uM: m.M, uLampe: r, uLampeC: L.c || [1, 0.90, 0.76], uLampeR: L.r, uLampeI: L.i, uLueur: L.lueur || [0.03, 1.5], uAube: V.aube, uAmb: k(V.ambiance, 0.02), uUV: k(V.uv, 0), uBruit: R.bruit, uBois: R.tBois, uDecor: R.tDecor,
        uForme: g.forme, uCoupe: N, uFente: V.fente || [0, 0, 1, 9], uOuvert: m.coupe ? 1 : 0, uDedans: V.dedans ? 1 : 0, uT: V.temps == null ? g.duree || 1 : V.temps, uDuree: g.duree || 1, uSeul: g.seul ? 1 : 0, uLG: inv(m.M, r), uFG: inv(m.M, [-0.9, 3.4, -3.6]),
        uCri: g.tex, uVoile: R.tVoile, uSonde: R.cube, uSigma: mat.sigma, uSigma2: mat.sigma2, uLaitC: mat.laitC, uTeinte: mat.teinte * k(V.teinte, 1), uLait: mat.lait * k(V.lait, 1), uIris: k(V.iris, 1), uIndice: (mat.indice || 1.546) + (V.disp || 0), uMetal: mat.metal ? 1 : 0, uMetalC: mat.metal || [1, 1, 1], uSym: k(V.sym, 0), uSecret: V.secret || [0, 0, 0, 0],
        uRocheC: mat.roche || [1, 0, 0], uRocheT: mat.rocheT || [1, 1, 1], uFa: g.fiss && g.fiss.a, uFb: g.fiss && g.fiss.b, uVeines: g.veines, uLentille: V.lentille || [0, 0, 0, 0], uCanal: V.canal || [0.6, 0.64, 0.48], uAgateK: mat.cube ? 0 : 1, uTete: g.tete, uListe: g.liste, uCote: g.grille ? g.grille.cote : 1, uB: g.grille ? g.grille.B : 1, uA: A, uB2: B, uE: 1.12, uMiroir: m.miroir || 1, uTranche: g.tranche, uRoche: R.tRoche, uAgate: R.tAgate, uOeil: m.oeil, uPix: V.pix, uImage: V.n || 0, uVP: m.vp, uTrait: V.trait || [0, 0, 1, 9], uCraie: V.craie || 0 };
    }
    function tirer(g, prog, u, plages) { poser(prog, u); gl.bindVertexArray(g.v); if (g.e) gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); else if (plages) for (const [a, n] of plages) gl.drawArrays(gl.TRIANGLES, a, n); else gl.drawArrays(gl.TRIANGLES, 0, g.n); }
    /* chaque moitié ne dessine que les cristaux de son côté, par plages contiguës */
    function plagesDe(g, m) {
      if (m.seul != null) return [[g.bornes[m.seul], g.bornes[m.seul + 1] - g.bornes[m.seul]]]; if (!m.coupe) return [[0, g.cri.n]]; const N = m.coupe, cle = N.map((v) => v.toFixed(4)).join(); g.pl = g.pl || {}; if (g.pl[m.miroir] && g.pl[m.miroir].cle === cle) return g.pl[m.miroir].L;
      const L = []; let d = -1; for (let i = 0; i <= g.L.length; i++) { const c = g.L[i], in1 = c && Pc.scal(c.p, N) - N[3] < c.rayon; if (in1 && d < 0) d = i; if (!in1 && d >= 0) { const a = g.bornes[d], z = g.bornes[i], q = L[L.length - 1]; if (q && a - (q[0] + q[1]) < 600) q[1] = z - q[0]; else L.push([a, z - a]); d = -1; } }
      g.pl[m.miroir] = { cle, L }; return L;
    }
    /* à qui appartient chaque point du plan : refait quand la coupe ou le temps change. La seconde moitié (normale et A retournés) la lit en miroir. */
    function trancher(g, u, prog) {
      if (!g.tranche) g.tranche = C.cible(1024, 1024, { format: 'rgba16f', filtre: 'proche', profondeur: true });
      const cle = [...u.uCoupe, u.uT].map((v) => v.toFixed(5)).join(); if (g.cle === cle) return; g.cle = cle; const N = u.uCoupe, ids = [];
      g.L.forEach((c, i) => { if (Math.abs(c.p[0] * N[0] + c.p[1] * N[1] + c.p[2] * N[2] - N[3]) < c.rayon) ids.push(i); });
      jeter(g.qui); g.qui = vao(new Float32Array(ids.length ? ids : [0]), [1]); C.versCible(g.tranche); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!ids.length) return; poser(prog, Object.assign({}, u, { uTranche: null })); gl.bindVertexArray(g.qui.v); gl.vertexAttribDivisor(0, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ids.length); gl.bindVertexArray(null);
    }
    M.fissures = (f, i) => { const g = geo(i || 0); g.fiss = f; g.cleV = ''; if (!g.veines) g.veines = C.cible(1280, 1280, { format: 'rgba16f', filtre: 'proche' }); };
    /* la carte des veines : refaite seulement quand la coupe change */
    function veiner(g, u) { const cle = [...u.uCoupe].map((v) => v.toFixed(5)).join(); if (g.cleV === cle) return; g.cleV = cle; if (!g.veines) g.veines = C.cible(1280, 1280, { format: 'rgba16f', filtre: 'proche' }); plein(P.veines, g.veines, Object.assign({}, u, { uVeines: null })); }
    /* la cavité vue de son centre : une face du cube */
    const CUBE = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]], dot = Pc.scal;
    function sonder(V, m, g, f) {
      const [a, h] = CUBE[f], z = a.map((v) => -v), x = Pc.croix(h, z), o2 = m.coupe ? [-0.16 * m.coupe[0], -0.16 * m.coupe[1], -0.16 * m.coupe[2]] : [0, 0, 0], n = 0.02, l = 4, c = cubeDe(V);
      const W = new Float32Array([x[0], h[0], z[0], 0, x[1], h[1], z[1], 0, x[2], h[2], z[2], 0, -dot(x, o2), -dot(h, o2), -dot(z, o2), 1]), Pr = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0]);
      const u = commun(V, Object.assign({}, m, { vp: mul(Pr, W), oeil: o2 }), g); u.uSonde = R.noir; u.uPix = 2 / R.cubeN; gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.cubeF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, R.cube, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.cubeZ);
      gl.viewport(0, 0, R.cubeN, R.cubeN); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clearColor(0.05, 0.045, 0.055, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);   // le bord de la coupe n'est pas dessiné ici : gris pâle, pas noir
      if (g.int) tirer(g.int, P.paroi, u); tirer(g.cri, P['cri0' + c], u, plagesDe(g, m));
    }
    /* la sonde ne dépend pas du regard : on ne la refait que si la lampe, la coupe, le temps ou la matière ont bougé */
    function sonderAuBesoin(V, g, fort) {
      const m = V.moities[0], cle = (m.coupe ? 1 : 0) + '|' + V.matiere + '|' + (V.dedans ? 1 : 0), fin = [...inv(m.M, V.lampe.p), ...(m.coupe || [0]), V.temps || 0, V.aube, V.uv || 0, V.teinte || 0].map((x) => (+x).toFixed(2)).join();
      if (sondeCle !== cle || M.neuf) { sondeCle = cle; M.sondeFin = fin; M.neuf = false; sondeFace = 0; if (!fort) { sonder(V, m, g, 0); sondeFace = 1; return; } }      // une face par image : pas d'à-coup à l'ouverture
      if (fort) { while (sondeFace < 6) sonder(V, m, g, sondeFace++); M.encore = false; }
      if (M.sondeFin !== fin) { M.sondeFin = fin; if (sondeFace > 5) sondeFace = 0; else M.encore = true; }
      if (sondeFace < 6) { sonder(V, m, g, sondeFace++); if (sondeFace > 5 && M.encore) { M.encore = false; sondeFace = 0; } }
    }
    M.sonderTout = () => { M.neuf = true; };

    /* V = { camera: { vp, oeil, regard(9), champ, decal }, moities: [{ M, coupe, miroir }], lampe: { p, r, i, c }, aube, dedans, temps, matiere, pixH, ombres, fermee, seul, sansTable, autre: { geo: 1, x } }
       fin : 1 = en mouvement, 2 = posée ; bande : [y0, y1] en pixels, ou rien */
    const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    function scene(V, fin, bande) {
      if (fin === 1) faireVif(); const cible = fin === 1 ? vif.hdr : cadre.hdr, ms = fin === 1 && vif.ms, w = fin === 1 ? Math.min(vif.w, Math.round(M.w * M.part)) : cible.w, h = fin === 1 ? Math.min(vif.h, Math.round(M.h * M.part)) : cible.h; if (fin === 1) { vif.we = w; vif.he = h; } if (fin === 1) ech = [w / vif.w, h / vif.h, (w - 0.6) / vif.w, (h - 0.6) / vif.h]; V.pix = V.pixH / h; const y0 = bande ? bande[0] : 0, y1 = bande ? bande[1] : h;
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms ? vif.ms : cible.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.SCISSOR_TEST);
      const xs = V.autre && geos[1] && geos[1].cri ? Math.round(w * V.autre.x) : w;
      for (const [i, a, b] of [[V.seul ? 2 : 0, 0, xs], [1, xs, w]]) {
        if (b <= a) continue; const g = geos[i]; gl.scissor(a, y0, b - a, y1 - y0); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
        const f = commun(V, { M: ID, coupe: null, oeil: V.camera.oeil, vp: V.camera.vp }, g); Object.assign(f, { uRegard: V.camera.regard, uChamp: V.camera.champ, uDecal: V.camera.decal, uSimple: +V.sansTable || 0 });
        poser(P.fond, f); const om = new Float32Array(8); (V.ombres || []).slice(0, 2).forEach((q, j) => om.set(q, j * 4)); if (P.fond.u.uOmbre) gl.uniform4fv(P.fond.u.uOmbre, om); gl.bindVertexArray(R.vide); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
        const c = cubeDe(V), blo = blocDe(V);
        if (V.voisine && geos[1] && geos[1].ext) { const m = V.voisine, W = Object.assign({}, V, { matiere: m.matiere, craie: 0 }); m.vp = mul(V.camera.vp, m.M); m.oeil = inv(m.M, V.camera.oeil); gl.depthFunc(gl.LEQUAL); tirer(geos[1].ext, m.bloc === 2 ? P.peauB2 : P.roche, commun(W, m, geos[1])); }
        for (const m of V.moities) {
          if (blo) { m.vp = mul(V.camera.vp, m.M); m.oeil = inv(m.M, V.camera.oeil); const u = commun(V, m, g); gl.depthFunc(gl.LEQUAL); tirer(g.ext, blo === 2 ? P.peauB2 : P.roche, u); if (m.coupe) { poser(P['coupeB' + blo], u); gl.bindVertexArray(R.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } continue; }
          m.vp = mul(V.camera.vp, m.M); m.oeil = inv(m.M, V.camera.oeil); const u = commun(V, m, g); gl.depthFunc(gl.LEQUAL);
          if (g.ext && !g.seul && !V.dedans) tirer(g.ext, P.roche, u); if (V.fermee) continue; if (g.int && !g.seul) tirer(g.int, P.paroi, u);
          if (m.coupe && g.ext && !V.dedans) { poser(P['coupe' + fin + c], u); gl.bindVertexArray(R.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
          const pl = plagesDe(g, m); gl.colorMask(false, false, false, false); tirer(g.cri, P.nuit, u, pl); gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL); gl.depthMask(false); tirer(g.cri, P['cri' + fin + c], u, pl); gl.depthMask(true);
        }
      }
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null);
      if (ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, vif.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cible.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    }
    function preparer(V, fort) {
      if (blocDe(V)) { if (!V.fermee && blocDe(V) === 1) { const g = geos[0]; veiner(g, commun(V, V.moities[0], g)); } return; }
      if (V.fermee || V.seul) return; const c = cubeDe(V);
      if (V.moities[0].coupe && !V.dedans) for (const g of V.autre && geos[1] && geos[1].cri ? [geos[0], geos[1]] : [geos[0]]) trancher(g, commun(V, V.moities[0], g), P['tranche' + c]);
      sonderAuBesoin(V, geos[0], fort);
    }

    /* ── le temps de la carte graphique, mesuré par une clôture relue toutes les 3 ms (au plus une à la fois, abandonnée après 2 s) ── */
    function mesurer(fini) {
      const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (!s) { fini(16); return; } const t0 = performance.now(), jeton = (attente = {});
      const voir = () => { if (attente !== jeton) { if (!M.perdu) gl.deleteSync(s); return; } const t = performance.now() - t0, e = M.perdu ? gl.SIGNALED : gl.getSyncParameter(s, gl.SYNC_STATUS); if (e === gl.SIGNALED || t > 2000) { if (!M.perdu) gl.deleteSync(s); attente = null; fini(t); } else setTimeout(voir, 3); };
      setTimeout(voir, 3);
    }
    M.occupee = () => !!attente;
    let dernierReglage = 0, lignes = 0;
    const CIBLE_VIF = 21, CIBLE_BANDE = 13;
    /* une image en mouvement ; rend faux si la carte n'a pas fini la précédente (l'écran garde la sienne) */
    M.vif = function (V, comp) {
      if (M.perdu || attente) return false; passe = null; nCumul = 0; preparer(V); scene(V, 1); tirer1(vif.hdr, comp);
      if (!V.fermee && !M.scelle) mesurer((t) => { const m = M.mesures; m.vif = m.vif ? m.vif * 0.8 + t * 0.2 : t; const now = performance.now(); if (now - dernierReglage < 450) return; let p = M.part; if (m.vif > CIBLE_VIF * 1.25) p *= Math.max(0.75, Math.sqrt(CIBLE_VIF / m.vif)); else if (m.vif < CIBLE_VIF * 0.62) p *= 1.10; else return; p = Math.min(M.bornes[1], Math.max(M.bornes[0], p)); if (Math.abs(p - M.part) > 0.02) { M.part = p; m.vif = 0; } m.part = M.part; dernierReglage = now; });
      return true;
    };
    /* un morceau d'image posée. suite() donne la vue de la passe n ; rend le nombre de passes finies. o2 : { memoire (passes gardées), brut } */
    M.pose = function (suite, comp, o2) {
      if (M.perdu || attente) return nCumul; o2 = o2 || {};
      if (!passe) {
        const V = suite(nCumul); V.n = nCumul; if (!nCumul && !o2.brut) { preparer(V, true); scene(V, 1); plein(P.cumul, cadre.cumul.ecrire, { uNeuf: vif.hdr, uPart: 1, uEch: ech }); cadre.cumul.echanger(); }   // l'image vive sert d'amorce : pas de grain au moment où la vue se pose
        else preparer(V, !nCumul); passe = { V, y: 0 }; if (!lignes) lignes = Math.max(24, Math.round(M.h / 12)); if (!nCumul && !o2.brut) { mesurer(() => {}); return 0; }
      }
      const y1 = o2.entier ? M.h : Math.min(M.h, passe.y + lignes), n = y1 - passe.y; scene(passe.V, 2, [passe.y, y1]); passe.y = y1;
      if (y1 >= M.h) { const poids = o2.brut ? 0 : 3, part = 1 / Math.min(nCumul + 1 + poids, o2.memoire || 1e9); plein(P.cumul, cadre.cumul.ecrire, { uNeuf: cadre.hdr, uVieux: cadre.cumul.lire, uPart: part, uEch: UN }); cadre.cumul.echanger(); nCumul++; passe = null; tirer1(cadre.cumul.lire, comp); }
      if (!o2.entier) mesurer((t) => { M.mesures.pose = M.mesures.pose * 0.8 + t / n * M.h * 0.2; const k = Math.max(0.4, Math.min(1.5, CIBLE_BANDE / Math.max(t, 1))); lignes = Math.max(12, Math.min(M.h, Math.round(lignes * (0.4 + 0.6 * k)))); });
      return nCumul;
    };
    M.recommencer = () => { nCumul = 0; passe = null; };
    M.passes = () => nCumul;
    M.remontrer = (comp) => tirer1(nCumul ? cadre.cumul.lire : vif.hdr, comp);
    M.lire = () => (nCumul ? C.lire(cadre.cumul.lire) : C.lire(vif.hdr, 0, 0, vif.we, vif.he));
    M.battre = () => { tour++; };
    M.lancer = lancer;
    /* attendre pour de bon (photo, essais) */
    M.fini = async (V, n) => { for (let i = 0; i < 1500 && M.pret(V) < (n || 3); i++) { M.battre(); await new Promise((k) => setTimeout(k, 12)); } while (attente) await new Promise((k) => setTimeout(k, 4)); };
    M.detruire = function () { attente = null; [0, 1, 2].forEach(M.vider); if (C.garde && C.garde.detruire) C.garde.detruire(); C.toutLiberer(); M.perdu = true; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    tout();
    return M;
  };
})(window.CR);

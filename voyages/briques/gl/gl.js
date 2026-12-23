/* Voyages — socle WebGL 2 commun (global VGL). Brique générique.
   D'après la Fourmilière (`fo-gl.js` : aucun état global, erreurs de nuanceur nommées avec le source numéroté,
   cibles flottantes avec repli 8 bits, tampon d'instances qui double), complété de ce que chaque module refaisait :
   table des uniformes typée (une passe se règle par un simple objet), paire de cibles à échanger (simulations),
   formats flottants détectés une fois, budget de pixels, boucle qui se met en pause quand l'onglet est caché,
   garde de perte de contexte (passe par `SOCLE.gardeGL` de `briques/socle/garde-gl.js` quand il est chargé).
   Script classique, aucune dépendance, aucune requête réseau, marche en file://. Écrit pour Voyages (GPL-3.0).

   const C = VGL.creer(canvas, { alpha, antialias, preserve, perdu(), restaure(C) })   (null sans WebGL 2)
   C.gl  C.caps  C.programme(vs, fs, nom)  C.texture(w, h, o)  C.cible(w, h, o)  C.double(w, h, o)
   C.passe(P, cible | null, uniformes, { melange, vue, effacer })  C.plein()  C.taille({ budget, dprMax })
   C.lire(cible)  C.liberer(x)  C.toutLiberer()  C.perdu
   VGL.boucle(f)  VGL.Instances  VGL.VS_PLEIN  VGL.GLSL.{ hash, bruit, rampe, couleur }  — détails : NOTES.md */
(function () {
  'use strict';

  /* ── formats ── */
  // nom → [format interne, format, type, composantes, flottant]
  const FORMATS = {
    rgba8: ['RGBA8', 'RGBA', 'UNSIGNED_BYTE', 4, 0],
    rgba16f: ['RGBA16F', 'RGBA', 'HALF_FLOAT', 4, 16],
    rgba32f: ['RGBA32F', 'RGBA', 'FLOAT', 4, 32],
    rg16f: ['RG16F', 'RG', 'HALF_FLOAT', 2, 16],
    rg32f: ['RG32F', 'RG', 'FLOAT', 2, 32],
    r16f: ['R16F', 'RED', 'HALF_FLOAT', 1, 16],
    r32f: ['R32F', 'RED', 'FLOAT', 1, 32],
    r8: ['R8', 'RED', 'UNSIGNED_BYTE', 1, 0],
  };
  const SUITE_REPLI = { rgba32f: ['rgba32f', 'rgba16f', 'rgba8'], rgba16f: ['rgba16f', 'rgba32f', 'rgba8'], rg32f: ['rg32f', 'rg16f', 'rgba8'], rg16f: ['rg16f', 'rg32f', 'rgba8'], r32f: ['r32f', 'r16f', 'rgba8'], r16f: ['r16f', 'r32f', 'rgba8'], rgba8: ['rgba8'], r8: ['r8', 'rgba8'] };

  /* ── nuanceurs ── */
  const VS_PLEIN = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = gl_VertexID==0 ? vec2(-1.0,-1.0) : (gl_VertexID==1 ? vec2(3.0,-1.0) : vec2(-1.0,3.0));
  vUv = p*0.5+0.5; gl_Position = vec4(p,0.0,1.0); }`;
  const GLSL = {
    hash: `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`,
    // bruit de valeur et fBm de la Fourmilière
    bruit: `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vbruit(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*vbruit(p); p=p*2.03+vec2(17.1,9.7); a*=0.5; } return v; }
float fbm3(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<3;i++){ v+=a*vbruit(p); p=p*2.03+vec2(17.1,9.7); a*=0.5; } return v; }
`,
    // smoothstep qui accepte des bornes décroissantes (smoothstep(a, b, x) n'est pas défini en GLSL quand a ≥ b)
    rampe: `
float rampe(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
`,
    couleur: `
vec3 versLineaire(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 versSRGB(vec3 c){ c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float luminance(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
`,
  };

  function numeroter(src) { return src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'); }

  /* ── tampon d'instances (Fourmilière) : n flottants par instance, capacité qui double au besoin ── */
  function Instances(gl, flottantsParInstance, attributs, capacite, sommetsParDefaut) {
    this.gl = gl; this.k = flottantsParInstance; this.cap = capacite || 1024; this.sommets = sommetsParDefaut || 4;
    this.data = new Float32Array(this.cap * this.k); this.n = 0;
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    let off = 0;
    for (let i = 0; i < attributs.length; i++) {
      gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, attributs[i], gl.FLOAT, false, this.k * 4, off * 4);
      gl.vertexAttribDivisor(i, 1); off += attributs[i];
    }
    gl.bindVertexArray(null);
  }
  Instances.prototype.vider = function () { this.n = 0; };
  Instances.prototype.place = function () {
    if (this.n >= this.cap) {
      const nd = new Float32Array(this.cap * 2 * this.k); nd.set(this.data); this.data = nd; this.cap *= 2;
      const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    }
    return (this.n++) * this.k;
  };
  Instances.prototype.envoyer = function () {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.n * this.k);
  };
  Instances.prototype.tirer = function (sommets) {
    if (!this.n) return; const gl = this.gl;
    gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, sommets || this.sommets, this.n); gl.bindVertexArray(null);
  };
  Instances.prototype.liberer = function () { const gl = this.gl; gl.deleteBuffer(this.buf); gl.deleteVertexArray(this.vao); };

  /* ══ compilation sans attente (ajout du 23/12) ══
     VGL.preparer(gl, [[vs | null, fs, nom, attributs], …], { urgent, calme() }) → { promesse, presser(), fini }
     Les programmes sont compilés d'avance, par petits lots, sans jamais demander leur état avant la fin : par
     KHR_parallel_shader_compile s'il existe, sinon par une clôture (fenceSync) posée derrière chaque lot, qui dit sans bloquer
     quand la carte y est passée. C.programme() trouve ensuite le programme tout prêt. Qui n'appelle pas preparer() ne voit
     aucune différence. Pressé : un lot après l'autre ; au repos : un programme à la fois, espacé, quand calme() le permet. */
  const TABLES = new WeakMap();
  const cleDe = (vs, fs, at) => (vs || VS_PLEIN) + '\u0001' + fs + '\u0001' + (at ? at.join() : '');
  const FINI = 0x91B1, DELAI = 15000;
  function tableDe(gl) {
    let T = TABLES.get(gl); if (T) return T;
    TABLES.set(gl, (T = { m: new Map(), khr: gl.getExtension('KHR_parallel_shader_compile'), formats: new Set(), forces: [] }));
    if (gl.canvas && gl.canvas.addEventListener) gl.canvas.addEventListener('webglcontextlost', () => { T.m.clear(); T.formats.clear(); });
    return T;
  }
  function lancer(gl, E) {
    const s = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    E.v = s(gl.VERTEX_SHADER, E.vs || VS_PLEIN); E.f = s(gl.FRAGMENT_SHADER, E.fs);
    E.p = gl.createProgram(); gl.attachShader(E.p, E.v); gl.attachShader(E.p, E.f);
    if (E.at) E.at.forEach((a, i) => gl.bindAttribLocation(E.p, i, a));
    gl.linkProgram(E.p); E.etat = 1; E.t0 = performance.now();
  }
  /* la carte a fini : une seule question, puis la table des uniformes ; un échec rend la main au chemin ordinaire, qui l'écrit dans la console */
  function conclure(gl, T, E, nomC) {
    const p = E.p; E.etat = 2; gl.deleteShader(E.v); gl.deleteShader(E.f);
    if (gl.isContextLost()) return null;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl.deleteProgram(p); T.m.delete(E.cle); return undefined; }
    E.P = decrire(gl, p, E.nom); E.P.commun = true; return E.P;
  }
  function decrire(gl, p, nom) {
    const u = {}, types = {}, tailles = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i), nm = inf.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, inf.name); types[nm] = inf.type; tailles[nm] = inf.size; }
    return { p, u, types, tailles, nom, _type: 'programme' };
  }
  function trouver(gl, vs, fs, nom, at) {
    const T = TABLES.get(gl), E = T && T.m.get(cleDe(vs, fs, at)); if (!E) return undefined;
    if (E.etat === 2) return E.P;
    T.forces.push(nom); if (!E.etat) lancer(gl, E);   // demandé avant l'heure : attendu ici, comme autrefois
    return conclure(gl, T, E);
  }
  const travaux = []; let bat = false, vol = null, derniere = 0, duree = 0;
  function battre() {
    if (bat) return; bat = true; let passe = false;
    const tour = () => { if (passe) return; passe = true; bat = false; try { avancer(); } catch (e) { console.warn(e); } if (travaux.length) battre(); };
    requestAnimationFrame(tour); setTimeout(tour, 60);
  }
  function avancer() {
    const t = performance.now();
    if (vol) {   // un lot en route
      const { gl, T, lot, clot, t0 } = vol, perdu = gl.isContextLost();
      const ok = perdu || t - t0 > DELAI || (T.khr ? lot.every((E) => E.etat !== 1 || gl.getProgramParameter(E.p, FINI)) : !clot || gl.getSyncParameter(clot, gl.SYNC_STATUS) === gl.SIGNALED);
      if (!ok) return;
      if (clot && !perdu) gl.deleteSync(clot);
      for (const E of lot) if (E.etat === 1) conclure(gl, T, E);
      vol = null; derniere = t; duree = t - t0;
    }
    while (travaux.length && !travaux.some((w) => w.liste.length)) for (const w of travaux.splice(0)) w.finir();
    for (let i = travaux.length - 1; i >= 0; i--) if (!travaux[i].liste.length || travaux[i].gl.isContextLost()) travaux.splice(i, 1)[0].finir();
    const w = travaux.find((x) => x.urgent) || travaux[0]; if (!w) return;
    if (!w.urgent && (t - derniere < Math.max(350, 4 * duree) || (w.calme && !w.calme()))) return;
    const gl = w.gl, T = w.T, lot = []; let n = 0; const max = w.urgent ? w.lot : 1;
    while (w.liste.length) { const E = w.liste[0]; if (E.etat) { w.liste.shift(); continue; } const k = E.fs.length + (E.vs ? E.vs.length : 0); if (lot.length && n + k > max) break; w.liste.shift(); lancer(gl, E); lot.push(E); n += k; }
    if (!lot.length) return;
    const clot = T.khr ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    vol = { gl, T, lot, clot, t0: t };
  }
  function preparer(gl, liste, o) {
    o = o || {}; const T = tableDe(gl), L = [];
    for (const [vs, fs, nom, at] of liste) { const cle = cleDe(vs, fs, at); let E = T.m.get(cle); if (!E) T.m.set(cle, (E = { vs, fs, nom, at, cle, etat: 0, P: null })); if (E.etat < 2) L.push(E); }
    const w = { gl, T, liste: L, urgent: !!o.urgent, calme: o.calme, lot: o.lot || 9000, fini: false, presser() { w.urgent = true; battre(); } };
    w.promesse = new Promise((ok) => { w.finir = () => { w.fini = true; ok(w); }; });
    travaux.push(w); battre(); return w;
  }
  /* promesse tenue quand la carte a vraiment fini ce qui lui a été demandé (ou après `delai` ms) */
  function apres(gl, delai) {
    return new Promise((ok) => {
      const s = gl.isContextLost() ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); if (s) gl.flush();
      const f = () => { if (!s || gl.isContextLost() || performance.now() - t0 > (delai || 1500) || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) { if (s) gl.deleteSync(s); ok(); } else setTimeout(f, 12); };
      setTimeout(f, 12);
    });
  }

  /* ── le contexte ── */
  function creer(canvas, opts) {
    opts = opts || {};
    const attrs = { alpha: !!opts.alpha, premultipliedAlpha: opts.premultipliedAlpha !== false, antialias: !!opts.antialias, depth: opts.depth !== false,
      stencil: false, preserveDrawingBuffer: !!opts.preserve, powerPreference: opts.puissance || 'high-performance' };
    const gl = canvas.getContext('webgl2', attrs);
    if (!gl) return null;
    const C = { gl, canvas, caps: null, perdu: false, nom: opts.nom || 'gl' };
    const ressources = new Set();
    let vaoVide = null;

    function detecter() {
      const cbf = !!gl.getExtension('EXT_color_buffer_float');
      const cbh = !!gl.getExtension('EXT_color_buffer_half_float');
      const lin = !!gl.getExtension('OES_texture_float_linear');
      const an = gl.getExtension('EXT_texture_filter_anisotropic');
      C.caps = {
        cible32: cbf, cible16: cbf || cbh, lineaire32: lin, aniso: an ? Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0,
        maxTexture: gl.getParameter(gl.MAX_TEXTURE_SIZE), unites: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
      };
      C._an = an;
      vaoVide = gl.createVertexArray();
    }
    detecter();

    function suivre(o) { ressources.add(o); return o; }

    /* programme + table des uniformes typée */
    function nuanceur(type, src, nom) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        const log = gl.getShaderInfoLog(s);
        console.warn('[' + C.nom + '] nuanceur ' + (nom || '') + ' :\n' + log + '\n' + numeroter(src).slice(0, 8000));
        gl.deleteShader(s); return null;
      }
      return s;
    }
    function programme(vs, fs, nom, attributs) {
      nom = nom || 'programme';
      const deja = trouver(gl, vs, fs, nom, attributs); if (deja !== undefined) return deja;   // préparé d'avance
      const v = nuanceur(gl.VERTEX_SHADER, vs || VS_PLEIN, nom + ' (sommets)'), f = nuanceur(gl.FRAGMENT_SHADER, fs, nom + ' (pixels)');
      if (!v || !f) return null;
      const p = gl.createProgram(); gl.attachShader(p, v); gl.attachShader(p, f);
      if (attributs) attributs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
      gl.linkProgram(p); gl.deleteShader(v); gl.deleteShader(f);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { console.warn('[' + C.nom + '] lien ' + nom + ' : ' + gl.getProgramInfoLog(p)); return null; }
      const u = {}, types = {}, tailles = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) {
        const inf = gl.getActiveUniform(p, i); const nm = inf.name.replace(/\[0\]$/, '');
        u[nm] = gl.getUniformLocation(p, inf.name); types[nm] = inf.type; tailles[nm] = inf.size;
      }
      return suivre({ p, u, types, tailles, nom, _type: 'programme' });
    }

    /* textures */
    function regler(o, flottant) {
      const fl32 = flottant === 32 && !C.caps.lineaire32;
      const fi = (o.filtre === 'proche' || fl32) ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip && !fl32 ? gl.LINEAR_MIPMAP_LINEAR : fi);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fi);
      const wr = o.repete ? gl.REPEAT : (o.miroir ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
      if (o.aniso && C._an) gl.texParameterf(gl.TEXTURE_2D, C._an.TEXTURE_MAX_ANISOTROPY_EXT, C.caps.aniso);
    }
    // o : { format ('rgba8' par défaut), filtre ('lineaire' | 'proche'), repete, miroir, mip, aniso, source (image, canevas, vidéo), donnees (tableau typé), premult, flipY }
    function texture(w, h, o) {
      o = o || {};
      const nomF = o.format || 'rgba8', F = FORMATS[nomF] || FORMATS.rgba8;
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      if (o.source) {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premult); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flipY);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, o.source);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        w = o.source.naturalWidth || o.source.videoWidth || o.source.width; h = o.source.naturalHeight || o.source.videoHeight || o.source.height;
      } else {
        // un Float32Array va dans une texture 16 bits sans conversion (WebGL 2 accepte FLOAT pour RGBA16F)
        const type = o.donnees instanceof Float32Array ? gl.FLOAT : gl[F[2]];
        gl.texImage2D(gl.TEXTURE_2D, 0, gl[F[0]], w, h, 0, gl[F[1]], type, o.donnees || null);
      }
      regler(o, o.source ? 0 : F[4]);
      if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
      return suivre({ t, w, h, format: o.source ? 'rgba8' : nomF, _type: 'texture', o });
    }
    // remplace le contenu d'une texture (même taille) : données typées ou image
    function envoyer(tx, src, o) {
      o = o || {};
      gl.bindTexture(gl.TEXTURE_2D, tx.t || tx);
      if (src && src.BYTES_PER_ELEMENT) {
        const F = FORMATS[tx.format] || FORMATS.rgba8;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, tx.w, tx.h, gl[F[1]], src instanceof Float32Array ? gl.FLOAT : gl[F[2]], src);
      } else {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.premult); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !!o.flipY);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        if (tx.o && tx.o.mip) gl.generateMipmap(gl.TEXTURE_2D);
      }
    }

    /* cibles de rendu : flottantes si possible, repli en chaîne (32 → 16 → 8 bits) */
    function cibleFormat(nomF) {
      const F = FORMATS[nomF];
      if (!F[4]) return true;
      return F[4] === 32 ? C.caps.cible32 : C.caps.cible16;
    }
    // o : { format ('rgba16f' par défaut), filtre, repete, profondeur (tampon de profondeur), donnees }
    function cible(w, h, o) {
      o = o || {};
      w = Math.max(1, w | 0); h = Math.max(1, h | 0);
      const suite = SUITE_REPLI[o.format || 'rgba16f'] || [o.format];
      for (const nomF of suite) {
        if (!cibleFormat(nomF)) continue;
        const tx = texture(w, h, Object.assign({}, o, { format: nomF }));
        const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx.t, 0);
        let rb = null;
        if (o.profondeur) {
          rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
          gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
        }
        /* contexte préparé d'avance : un format déjà accepté n'est pas redemandé (chaque question fait attendre la carte) */
        const TF = TABLES.get(gl), cf = nomF + (o.profondeur ? '+p' : ''), st = TF && TF.formats.has(cf) ? gl.FRAMEBUFFER_COMPLETE : gl.checkFramebufferStatus(gl.FRAMEBUFFER);
        if (TF && st === gl.FRAMEBUFFER_COMPLETE) TF.formats.add(cf);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        ressources.delete(tx);
        if (st === gl.FRAMEBUFFER_COMPLETE || gl.isContextLost()) return suivre({ t: tx.t, f, rb, w, h, format: nomF, _type: 'cible' });
        gl.deleteTexture(tx.t); gl.deleteFramebuffer(f); if (rb) gl.deleteRenderbuffer(rb);
      }
      return null;
    }
    // deux cibles qui s'échangent (simulation : on lit l'une, on écrit l'autre)
    function double(w, h, o) {
      const a = cible(w, h, o), b = cible(w, h, o);
      if (!a || !b) return null;
      const d = { lire: a, ecrire: b, w: a.w, h: a.h, format: a.format, _type: 'double', echanger() { const x = d.lire; d.lire = d.ecrire; d.ecrire = x; } };
      ressources.delete(a); ressources.delete(b);
      return suivre(d);
    }

    /* une passe : programme, cible (null : l'écran), uniformes par nom */
    const PLEIN = { t: 'plein' };
    function lier(P, nom, v, unite) {
      const l = P.u[nom]; if (l == null) return unite;
      const T = P.types[nom];
      switch (T) {
        case gl.SAMPLER_2D: case gl.SAMPLER_3D: case gl.SAMPLER_2D_ARRAY: case gl.INT_SAMPLER_2D: case gl.UNSIGNED_INT_SAMPLER_2D: {
          let tx = v;
          if (tx && tx._type === 'double') tx = tx.lire;
          if (tx && tx.t) tx = tx.t;
          gl.activeTexture(gl.TEXTURE0 + unite);
          gl.bindTexture(T === gl.SAMPLER_3D ? gl.TEXTURE_3D : T === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, tx || null);
          gl.uniform1i(l, unite); return unite + 1;
        }
        case gl.FLOAT: if (P.tailles[nom] > 1) gl.uniform1fv(l, v); else gl.uniform1f(l, +v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(l, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(l, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(l, v); break;
        case gl.INT: case gl.BOOL: if (P.tailles[nom] > 1) gl.uniform1iv(l, v); else gl.uniform1i(l, v | 0); break;
        case gl.INT_VEC2: gl.uniform2iv(l, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(l, false, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(l, false, v); break;
        case gl.FLOAT_MAT2: gl.uniformMatrix2fv(l, false, v); break;
        default: break;
      }
      return unite;
    }
    function utiliser(P, uniformes) {
      gl.useProgram(P.p);
      let unite = 0;
      if (uniformes) for (const k in uniformes) { const v = uniformes[k]; if (v !== undefined && v !== null) unite = lier(P, k, v, unite); }
      return unite;
    }
    function versCible(c, vue) {
      const fb = c && c._type === 'double' ? c.ecrire : c;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.f : null);
      if (vue) gl.viewport(vue[0], vue[1], vue[2], vue[3]);
      else if (fb) gl.viewport(0, 0, fb.w, fb.h);
      else gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    }
    function melange(m) {
      if (!m) { gl.disable(gl.BLEND); return; }
      gl.enable(gl.BLEND);
      if (m === 'add') gl.blendFunc(gl.ONE, gl.ONE);
      else if (m === 'premult') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      else if (m === 'ecran') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      else gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    // passe plein écran ; o : { melange: null | 'alpha' | 'premult' | 'add' | 'ecran', vue: [x, y, w, h], effacer: [r, g, b, a], echanger (double : true par défaut) }
    function passe(P, c, uniformes, o) {
      if (!P || C.perdu) return;
      o = o || {};
      versCible(c, o.vue);
      if (o.effacer) { gl.clearColor(o.effacer[0], o.effacer[1], o.effacer[2], o.effacer[3]); gl.clear(gl.COLOR_BUFFER_BIT); }
      melange(o.melange);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      utiliser(P, uniformes);
      plein();
      if (o.melange) gl.disable(gl.BLEND);
      if (c && c._type === 'double' && o.echanger !== false) c.echanger();
    }
    function plein() { gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 3); }

    /* taille du canevas : densité de pixels bornée par un budget de pixels */
    function taille(o) {
      o = o || {};
      const w = Math.max(1, canvas.clientWidth || canvas.width), h = Math.max(1, canvas.clientHeight || canvas.height);
      const dpr = Math.min(window.devicePixelRatio || 1, o.dprMax || 2);
      const k = Math.min(dpr, Math.sqrt((o.budget || 2.2e6) / (w * h))) * (o.echelle || 1);
      const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
      const change = canvas.width !== W || canvas.height !== H;
      if (change) { canvas.width = W; canvas.height = H; }
      return { w: W, h: H, k, cssW: w, cssH: h, change };
    }

    /* lecture (essais, sondes) : la cible entière, en flottants */
    function lire(c, x, y, w, h) {
      const fb = c && c._type === 'double' ? c.lire : c;
      x = x || 0; y = y || 0; w = w || (fb ? fb.w : gl.drawingBufferWidth); h = h || (fb ? fb.h : gl.drawingBufferHeight);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb ? fb.f : null);
      let out;
      if (fb && FORMATS[fb.format][4]) { out = new Float32Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.FLOAT, out); }
      else { out = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return out;
    }

    function liberer(x) {
      if (!x) return;
      if (x._type === 'double') { liberer(x.lire); liberer(x.ecrire); ressources.delete(x); return; }
      if (x._type === 'programme' && !x.commun) gl.deleteProgram(x.p);
      if (x._type === 'texture' || x._type === 'cible') gl.deleteTexture(x.t);
      if (x._type === 'cible') { gl.deleteFramebuffer(x.f); if (x.rb) gl.deleteRenderbuffer(x.rb); }
      if (x instanceof Instances) x.liberer();
      ressources.delete(x);
    }
    function toutLiberer() { for (const x of Array.from(ressources)) liberer(x); ressources.clear(); }

    /* perte et retour du contexte : tout ce qui était sur le GPU est perdu ; le module recrée ses ressources dans restaure(C) */
    function surPerdu() { C.perdu = true; ressources.clear(); if (opts.perdu) try { opts.perdu(C); } catch (e) { console.warn(e); } }
    function surRestaure() {
      C.perdu = false; detecter();
      if (opts.restaure) try { opts.restaure(C); } catch (e) { console.warn(e); }
    }
    const extPerte = gl.getExtension('WEBGL_lose_context');   // pour les essais : simuler la perte et le retour
    C.forcerPerte = () => { if (extPerte) extPerte.loseContext(); return !!extPerte; };
    C.forcerRetour = () => { if (extPerte) extPerte.restoreContext(); return !!extPerte; };
    if (window.SOCLE && typeof window.SOCLE.gardeGL === 'function') {
      C.garde = window.SOCLE.gardeGL(canvas, { perdu: surPerdu, restaure: surRestaure });
    } else {
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); surPerdu(); }, false);
      canvas.addEventListener('webglcontextrestored', () => surRestaure(), false);
    }

    Object.assign(C, { programme, texture, envoyer, cible, double, passe, utiliser, versCible, melange, plein, taille, lire, liberer, toutLiberer,
      instances: (k, attributs, cap, sommets) => suivre(new Instances(gl, k, attributs, cap, sommets)), PLEIN });
    return C;
  }

  /* boucle d'images : dt en secondes, borné ; s'arrête quand l'onglet est caché (pas de saut de temps au retour) */
  function boucle(f, o) {
    o = o || {};
    let id = 0, avant = 0, actif = true, pause = false;
    const dtMax = o.dtMax || 0.1;
    function tour(t) {
      id = requestAnimationFrame(tour);
      if (pause || document.hidden) { avant = 0; return; }
      const dt = avant ? Math.min(dtMax, (t - avant) / 1000) : 1 / 60; avant = t;
      try { f(dt, t / 1000); } catch (e) { console.error(e); cancelAnimationFrame(id); actif = false; }
    }
    const vis = () => { avant = 0; };
    document.addEventListener('visibilitychange', vis);
    id = requestAnimationFrame(tour);
    return {
      arreter() { cancelAnimationFrame(id); actif = false; document.removeEventListener('visibilitychange', vis); },
      pause(p) { pause = p === undefined ? !pause : !!p; avant = 0; return pause; },
      get actif() { return actif; }, get enPause() { return pause; },
    };
  }

  window.VGL = { creer, preparer, apres, enTravail: () => !!vol || travaux.some((w) => w.urgent), boucle, Instances, VS_PLEIN, GLSL, FORMATS };
})();

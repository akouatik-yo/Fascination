/* Sillage — la lumière des visions : la même chaîne que les autres voyages (lumière commune de Nimbus,
   brique `nimbus/nimbus-lumiere.js`, adaptée ici aux visions) :
   1. la vision dessine au canevas 2D comme avant, mais dans deux calques : la matière (fonds, silhouettes) et
      l'émission (tout ce qui est tracé en mode « lighter »). Un contexte double aiguille chaque tracé ;
   2. l'émission devient une lumière à grande dynamique (× EMAX), gardée dans deux persistances (rémanence de l'œil) ;
   3. halo en pyramide (13 lectures, moyenne de Karis au premier palier, remontée en tente) : sans carreaux ;
   4. un fond peint (image générée) est éclairé par une ambiance et par la lumière portée des paliers larges du halo ;
   5. tirage AgX (approximation adaptée de three.js, MIT), grain, vignette douce.
   Aucune variable globale : tout passe par Sillage.interne (la page peut aussi charger la brique de Nimbus). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});

  const EMAX = 6; // une valeur 1 du calque d'émission vaut 6 en lumière
  const NIVEAUX = 6; // paliers du halo : 1/2 … 1/64

  // contexte double : ce qui est tracé en « lighter » va dans l'émission, le reste dans la matière
  function doubleContexte(A, E, rE) {
    let cur = A;
    const p = {};
    const deux = ["save", "restore", "translate", "rotate", "scale", "transform", "beginPath", "moveTo", "lineTo",
      "bezierCurveTo", "quadraticCurveTo", "arc", "arcTo", "ellipse", "rect", "roundRect", "closePath", "clip",
      "clearRect", "setLineDash"];
    const un = ["fill", "stroke", "fillRect", "strokeRect", "drawImage", "fillText", "strokeText", "measureText",
      "createRadialGradient", "createLinearGradient", "createConicGradient", "createPattern", "putImageData",
      "isPointInPath"];
    // (vision tout en lumière : la matière n'est pas touchée, les tracés ne sont construits qu'une fois)
    for (const m of deux) p[m] = (...a) => { if (!p.toutEmission && A[m]) A[m](...a); if (E[m]) return E[m](...a); };
    for (const m of un) p[m] = (...a) => cur[m](...a);
    p.setTransform = (a, b, c, d, e, f) => {
      if (typeof a === "object") { A.setTransform(a); E.setTransform(a); return; }
      const k = rE() / p.dprA;
      A.setTransform(a, b, c, d, e, f);
      E.setTransform(a * k, b * k, c * k, d * k, e * k, f * k);
    };
    p.resetTransform = () => { A.resetTransform(); E.resetTransform(); };
    p.getTransform = () => A.getTransform();
    for (const k of ["fillStyle", "strokeStyle", "lineWidth", "globalAlpha", "font", "textAlign", "textBaseline", "filter",
      "lineCap", "lineJoin", "shadowBlur", "shadowColor", "shadowOffsetX", "shadowOffsetY", "miterLimit",
      "imageSmoothingEnabled", "lineDashOffset", "letterSpacing"])
      Object.defineProperty(p, k, { get: () => cur[k], set: (v) => { A[k] = v; E[k] = v; } });
    Object.defineProperty(p, "globalCompositeOperation", {
      get: () => (cur === E ? "lighter" : A.globalCompositeOperation),
      set: (v) => {
        if (v === "lighter" || v === "screen" || v === "plus-lighter" || p.toutEmission) cur = E;
        else { cur = A; A.globalCompositeOperation = v; }
      },
    });
    Object.defineProperty(p, "canvas", { get: () => A.canvas });
    p.emission = () => { cur = E; };
    p.matiere = () => { cur = p.toutEmission ? E : A; A.globalCompositeOperation = "source-over"; };
    p.dprA = 1;
    p.toutEmission = false; // vision dessinée en traits : tout ce qu'elle trace devient lumière
    p.fondPeint = false; // un fond peint est posé : les fonds dessinés (fondSombre, fondDegrade) s'effacent
    E.globalCompositeOperation = "lighter";
    return p;
  }

  const VS = `#version 300 es
in vec2 aP; out vec2 vUv; void main(){ vUv = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`;
  const HEAD = `#version 300 es
precision highp float; in vec2 vUv;
`;
  const AGX = `
vec3 agx(vec3 v){
  const mat3 to2020=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956);
  const mat3 toSRGB=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
  const mat3 inset=mat3(0.856627,0.137319,0.111898,0.095121,0.761242,0.076799,0.048252,0.101439,0.811302);
  const mat3 outset=mat3(1.127101,-0.141330,-0.141330,-0.110607,1.157824,-0.110607,-0.016494,-0.016494,1.251936);
  vec3 x = inset*to2020*v;
  x = clamp((log2(max(x,vec3(0.00001)))+12.47393)/16.5, 0., 1.);
  vec3 q=x*x, r=q*q;
  vec3 s = 15.5*r*q-40.14*r*x+31.96*r-6.868*q*x+0.4298*q+0.1191*x-0.00232;
  vec3 y = toSRGB*pow(max(vec3(0.0),outset*s),vec3(2.2));
  float lum=dot(y,vec3(0.2126,0.7152,0.0722));
  return max(vec3(0.0),mix(vec3(lum),y,1.2));
}
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;
  const FS = {
    // émission 8 bits (prémultipliée) → lumière, avec les deux persistances
    source: HEAD + `uniform sampler2D uE, uP1, uP2; uniform float uEmax, uPers; out vec4 o;
void main(){ vec3 e = texture(uE, vUv).rgb * uEmax;
  o = vec4(e + uPers * (texture(uP1, vUv).rgb * .6 + texture(uP2, vUv).rgb * .3), 1.); }`,
    // persistance : p ← p·e^(−dt/τ) + e·(1 − e^(−dt/τ)) ; le −ε éteint ce qui traîne
    pers: HEAD + `uniform sampler2D uE, uP; uniform float uA, uEmax; out vec4 o;
void main(){ vec3 p = texture(uP, vUv).rgb * uA + texture(uE, vUv).rgb * uEmax * (1. - uA); o = vec4(max(p - .0015, 0.), 1.); }`,
    down: HEAD + `uniform sampler2D uT; uniform vec2 uTx; uniform float uFirst; out vec4 o;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 kw(vec3 a, vec3 b, vec3 c, vec3 d){ float wa = 1. / (1. + lum(a)), wb = 1. / (1. + lum(b)), wc = 1. / (1. + lum(c)), wd = 1. / (1. + lum(d)); return (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd); }
vec3 rd(vec2 uv){ return clamp(texture(uT, uv).rgb, 0., 6e4); }
void main(){ vec2 t = uTx;
  vec3 A = rd(vUv + t * vec2(-2., 2.)), B = rd(vUv + t * vec2(0., 2.)), C = rd(vUv + t * vec2(2., 2.));
  vec3 D = rd(vUv + t * vec2(-1., 1.)), E = rd(vUv + t * vec2(1., 1.));
  vec3 F = rd(vUv + t * vec2(-2., 0.)), G = rd(vUv), H = rd(vUv + t * vec2(2., 0.));
  vec3 I = rd(vUv + t * vec2(-1., -1.)), J = rd(vUv + t * vec2(1., -1.));
  vec3 K = rd(vUv + t * vec2(-2., -2.)), L = rd(vUv + t * vec2(0., -2.)), M = rd(vUv + t * vec2(2., -2.));
  vec3 c = uFirst > .5
    ? kw(D, E, I, J) * .5 + kw(A, B, F, G) * .125 + kw(B, C, G, H) * .125 + kw(F, G, K, L) * .125 + kw(G, H, L, M) * .125
    : (D + E + I + J) * .125 + (A + C + K + M) * .03125 + (B + F + H + L) * .0625 + G * .125;
  o = vec4(c, 1.); }`,
    up: HEAD + `uniform sampler2D uSmall, uCur; uniform vec2 uTx; out vec4 o;
void main(){ vec2 t = uTx;
  vec3 s = texture(uSmall, vUv).rgb * 4.;
  s += (texture(uSmall, vUv + vec2(t.x, 0.)).rgb + texture(uSmall, vUv - vec2(t.x, 0.)).rgb + texture(uSmall, vUv + vec2(0., t.y)).rgb + texture(uSmall, vUv - vec2(0., t.y)).rgb) * 2.;
  s += texture(uSmall, vUv + t).rgb + texture(uSmall, vUv - t).rgb + texture(uSmall, vUv + vec2(t.x, -t.y)).rgb + texture(uSmall, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(texture(uCur, vUv).rgb + s / 16., 1.); }`,
    // composition : fond peint éclairé (ambiance + lumière portée), matière par-dessus, émission et halo, tirage AgX
    compo: HEAD + AGX + `uniform sampler2D uS, uB, uL, uPh, uA; uniform vec2 uRes; uniform vec4 uRect;
uniform float uExpo, uHalo, uAmb, uPortee, uT, uVign, uSat, uAvecPh, uGainE; uniform vec3 uFond, uTeinte; out vec4 o;
vec3 lin(vec3 c){ return pow(max(c, vec3(0.)), vec3(2.2)); }
void main(){
  vec2 uv = vUv; vec2 px = vec2(uv.x, 1. - uv.y) * uRes;
  vec3 ph = lin(uFond);
  if (uAvecPh > .5) { vec2 q = (px - uRect.xy) / uRect.zw; ph = lin(texture(uPh, clamp(q, 0., 1.)).rgb) * uTeinte; }
  vec4 a = texture(uA, uv);
  vec3 base = ph * (1. - a.a) + lin(a.rgb);
  vec3 l = texture(uL, uv).rgb * (1. / 3.) * uGainE;
  vec3 c = base * (uAmb + uPortee * l) + (texture(uS, uv).rgb + texture(uB, uv).rgb * uHalo * (1. / 6.)) * uGainE;
  vec3 d = agx(c * uExpo);
  float g = dot(d, vec3(.2126, .7152, .0722)); d = max(mix(vec3(g), d, uSat), 0.);
  vec2 cv = uv - .5; d *= 1. - uVign * dot(cv, cv) * 1.6;
  d = pow(d, vec3(1. / 2.2));
  d += (hash(gl_FragCoord.xy + uT) - .5) / 200.;
  o = vec4(clamp(d, 0., 1.), 1.);
}`,
    // vision sans lumière : la matière telle quelle (rendu identique au canevas 2D)
    copie: HEAD + `uniform sampler2D uA; out vec4 o; void main(){ o = vec4(texture(uA, vUv).rgb, 1.); }`,
  };

  // creer(canevas?) : renvoie la chaîne, ou null sans WebGL 2 (la vision dessine alors directement en 2D)
  // Android peut reprendre le contexte WebGL (écran éteint, application en arrière-plan) : à son retour, la chaîne est refaite
  // sur le même canevas et celle que le reste de l'application tient en main la suit (SOCLE.gardeGL, socle/garde-gl.js).
  function creer(canvas = document.createElement("canvas")) {
    let cur = creerBrut(canvas);
    if (!cur || !window.SOCLE || !window.SOCLE.gardeGL) return cur;
    window.SOCLE.gardeGL(canvas, { restaure() { try { const n = creerBrut(canvas); if (n) cur = n; } catch (e) { console.warn(e); } } });
    return new Proxy({}, { get: (_, k) => cur[k], set: (_, k, v) => { cur[k] = v; return true; }, has: (_, k) => k in cur });
  }
  function creerBrut(canvas) {
    let gl = null;
    try {
      gl = canvas.getContext("webgl2", { alpha: false, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false });
    } catch {}
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) return null;
    gl.getExtension("OES_texture_float_linear");
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    function prog(fs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(t);
        gl.shaderSource(sh, s);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error("Sillage lumière : " + gl.getShaderInfoLog(sh));
        gl.attachShader(p, sh);
      }
      gl.bindAttribLocation(p, 0, "aP");
      gl.linkProgram(p);
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    const P = {};
    for (const k in FS) P[k] = prog(FS[k]);
    function tex8(w, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    }
    function cible(w, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, fb, w, h };
    }
    const cE = document.createElement("canvas");
    const cA = document.createElement("canvas");
    const xE = cE.getContext("2d");
    const xA = cA.getContext("2d");
    let W = 0, H = 0, eW = 1, eH = 1, rE = 1, kA = 1, sale = true;
    let tE = null, tA = null, tPh = null, phSrc = null, S = null, P1 = null, P2 = null, Q = [], U = [];
    const ctx = doubleContexte(xA, xE, () => rE);
    // taille(w, h, k, budgetE) : w × h en px CSS, k = définition de la sortie et de la matière, budgetE = pixels d'émission
    function taille(w, h, k, budgetE = 5e5) {
      if (!Number.isFinite(w) || !Number.isFinite(h) || !(k > 0)) return;
      w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
      const r = Math.min(k, Math.sqrt(budgetE / (w * h)));
      if (w === W && h === H && k === kA && Math.abs(r - rE) < 1e-3) return;
      W = w; H = h; kA = k; rE = r; ctx.dprA = k;
      canvas.width = cA.width = Math.round(W * k); canvas.height = cA.height = Math.round(H * k);
      eW = cE.width = Math.max(2, Math.round(W * rE)); eH = cE.height = Math.max(2, Math.round(H * rE));
      for (const t of [tE, tA]) if (t) gl.deleteTexture(t);
      tE = tex8(eW, eH); tA = tex8(cA.width, cA.height);
      for (const c of [S, P1, P2, ...Q, ...U]) if (c) { gl.deleteFramebuffer(c.fb); gl.deleteTexture(c.t); }
      S = cible(eW, eH); P1 = cible(eW, eH); P2 = cible(eW, eH); Q = []; U = [];
      let w2 = eW, h2 = eH;
      for (let i = 0; i < NIVEAUX; i++) { w2 = Math.max(1, w2 >> 1); h2 = Math.max(1, h2 >> 1); Q.push(cible(w2, h2)); U.push(cible(w2, h2)); }
      effacer();
    }
    function photo(img) {
      if (phSrc === img) return;
      phSrc = img;
      if (tPh) gl.deleteTexture(tPh);
      tPh = null;
      if (!img || !(img.naturalWidth || img.width)) { phSrc = null; return; }
      tPh = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tPh);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    // une nouvelle image : les deux calques repartent de rien, transformées en px CSS
    // (avecLumiere false : la matière garde l'image précédente, comme un canevas 2D ordinaire — traînées des visions)
    function debut(avecLumiere = true) {
      if (!W) return; // pas encore de taille
      xE.setTransform(1, 0, 0, 1, 0, 0); xE.clearRect(0, 0, eW, eH); xE.setTransform(rE, 0, 0, rE, 0, 0);
      xA.setTransform(1, 0, 0, 1, 0, 0); if (avecLumiere) xA.clearRect(0, 0, cA.width, cA.height); xA.setTransform(kA, 0, 0, kA, 0, 0);
      for (const x of [xE, xA]) { x.globalAlpha = 1; x.shadowBlur = 0; x.filter = "none"; }
      xE.globalCompositeOperation = "lighter";
      ctx.matiere();
    }
    function passe(pr, fb, w, h, set) {
      gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      let unit = 0;
      set((n, v) => {
        const l = pr.u[n];
        if (l == null) return;
        if (v && v.t !== undefined) v = v.t;
        if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); }
        else if (typeof v === "number") gl.uniform1f(l, v);
        else if (v.length === 2) gl.uniform2fv(l, v);
        else if (v.length === 3) gl.uniform3fv(l, v);
        else gl.uniform4fv(l, v);
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // r : { dt, expo, halo, persistance, amb, portee, fond:[r,g,b], image, rect:[x,y,w,h] px CSS, teinte, vignette,
    //       saturation, gainE (force de l'émission : < 1 pour des visions écrites pour le 2D) }
    function rendre(r) {
      if (!W) return; // pas encore de taille
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, tE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cE);
      gl.bindTexture(gl.TEXTURE_2D, tA);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      const dt = Math.max(0, Math.min(0.1, r.dt || 0));
      const taus = r.taus || [0.085, 0.5];
      if (dt > 0) for (const [p, tau] of [[P1, taus[0]], [P2, taus[1]]]) {
        passe(P.pers, S.fb, eW, eH, (u) => { u("uE", tE); u("uP", p); u("uA", Math.exp(-dt / tau)); u("uEmax", EMAX); });
        const t = p.t, f = p.fb; p.t = S.t; p.fb = S.fb; S.t = t; S.fb = f;
      }
      passe(P.source, S.fb, eW, eH, (u) => { u("uE", tE); u("uP1", P1); u("uP2", P2); u("uEmax", EMAX); u("uPers", r.persistance ?? 1); });
      let src = S;
      for (let i = 0; i < NIVEAUX; i++) {
        const d = Q[i];
        passe(P.down, d.fb, d.w, d.h, (u) => { u("uT", src); u("uTx", [1 / src.w, 1 / src.h]); u("uFirst", i === 0 ? 1 : 0); });
        src = d;
      }
      let small = Q[NIVEAUX - 1];
      for (let i = NIVEAUX - 2; i >= 0; i--) {
        const d = U[i];
        passe(P.up, d.fb, d.w, d.h, (u) => { u("uSmall", small); u("uCur", Q[i]); u("uTx", [1 / small.w, 1 / small.h]); });
        small = d;
      }
      photo(r.image || null);
      const avec = !!(tPh && r.image);
      const rc = r.rect || [0, 0, W, H];
      passe(P.compo, null, canvas.width, canvas.height, (u) => {
        u("uS", S); u("uB", U[0]); u("uL", U[3] || U[U.length - 1]); u("uPh", tPh || tA); u("uA", tA);
        u("uRes", [canvas.width, canvas.height]); u("uRect", [rc[0] * kA, rc[1] * kA, rc[2] * kA, rc[3] * kA]);
        u("uAvecPh", avec ? 1 : 0); u("uExpo", r.expo ?? 1); u("uHalo", r.halo ?? 0.9); u("uAmb", r.amb ?? 0.8);
        u("uPortee", r.portee ?? 1); u("uT", (performance.now() / 1000) % 100); u("uVign", r.vignette ?? 0.35);
        u("uSat", r.saturation ?? 1); u("uGainE", r.gainE ?? 1); u("uFond", r.fond || [0.012, 0.014, 0.02]); u("uTeinte", r.teinte || [1, 1, 1]);
      });
    }
    // vision sans lumière : la matière est copiée telle quelle à l'écran
    function rendreDirect() {
      if (!W) return; // pas encore de taille
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.bindTexture(gl.TEXTURE_2D, tA);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cA);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      passe(P.copie, null, canvas.width, canvas.height, (u) => u("uA", tA));
    }
    // efface les persistances (changement de vision : rien ne doit traîner d'une vision à l'autre)
    function effacer() {
      for (const c of [P1, P2]) if (c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    }
    return {
      canvas, ctx, taille, debut, rendre, rendreDirect, effacer, EMAX,
      ctx2d: xA, // la matière seule, contexte 2D ordinaire (visions sans lumière)
      get W() { return W; },
      get H() { return H; },
    };
  }

  // rect « couvrir » d'une image dans w × h, avec une dérive lente (zoom et glissement) pour les longues écoutes
  function rectCouvrir(img, w, h, t = 0, derive = 0.04, ancreY = 0.5) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const s = Math.max(w / iw, h / ih) * (1 + derive * (0.5 + 0.5 * Math.sin(t * 0.021)));
    const rw = iw * s, rh = ih * s;
    const dx = (w - rw) * (0.5 + 0.35 * Math.sin(t * 0.013));
    const dy = (h - rh) * ancreY;
    return [dx, dy, rw, rh];
  }


  // poserFond(o, nom, options) : pose le fond peint d'une vision. Avec la chaîne de lumière, l'image devient le fond
  // éclairé (o.lumiere) ; sans elle, elle est dessinée directement. nom : un nom, ou { portrait, paysage }.
  // options : derive (zoom lent), ancreY (0 haut, 1 bas), voile (assombrit, 0..1), repli (couleur sans image).
  function poserFond(o, nom, options = {}) {
    const { ctx, w, h, time } = o;
    const n = typeof nom === "string" ? nom : h > w * 1.15 ? nom.portrait : nom.paysage;
    const img = interne.imageFond ? interne.imageFond(n) : null;
    const repli = options.repli || "#03050a";
    if (!img) {
      ctx.fillStyle = repli;
      if (o.lumiere) { o.lumiere.image = null; o.lumiere.fond = options.fondLin || [0.012, 0.014, 0.022]; }
      else ctx.fillRect(0, 0, w, h);
      return false;
    }
    const rc = rectCouvrir(img, w, h, time, options.derive ?? 0.04, options.ancreY ?? 0.5);
    if (o.lumiere) {
      o.lumiere.image = img;
      o.lumiere.rect = rc;
    } else {
      ctx.drawImage(img, rc[0], rc[1], rc[2], rc[3]);
      if (options.voile) { ctx.fillStyle = `rgba(0,0,0,${options.voile})`; ctx.fillRect(0, 0, w, h); }
    }
    return true;
  }

  Object.assign(interne, { lumiereVisions: { creer, rectCouvrir, doubleContexte, EMAX }, poserFond });
})((window.Sillage = window.Sillage || {}));

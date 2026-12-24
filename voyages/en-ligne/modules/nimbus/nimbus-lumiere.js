/* Nimbus — la lumière commune (« LUMIERE »)
   Tout ce qui brille par-dessus le ciel (éclairs, méduses, harpes, arbres, cristaux, phare, lucioles)
   et tout ce qui brille dans les créations de la foudre passe par ici, pour avoir la même lumière que le ciel :
   1. on dessine au canevas 2D, comme avant, mais dans DEUX calques : la matière (ce qui est éclairé :
      silhouettes, jouets) et l'émission (ce qui émet : traits, lueurs). Un contexte double (`doubleContexte`)
      aiguille chaque tracé : mode « lighter » → émission, sinon → matière. Le code de dessin ne change presque pas ;
   2. l'émission est envoyée au GPU comme une lumière à grande dynamique (valeur × EMAX), gardée dans deux
      persistances (τ ≈ 0,09 s et 0,5 s : la rémanence de l'œil, brique `artifice` 1) ;
   3. halo en pyramide (13 lectures, moyenne de Karis au premier palier, remontée en tente : brique `feu` 1) ;
   4. le palier le plus large sert de lumière portée : il éclaire la photo et les jouets (créations), ou la mer,
      le lac et le sol sous l'horizon (ciel) ; sur l'eau, la lumière se reflète autour de la ligne d'horizon,
      ridée, avec Fresnel (brique `artifice` 5) ;
   5. tirage : la même exposition et la même courbe que le ciel (AgX de jour, épaule neutre de nuit : `develop`
      du moteur du ciel), puis grain.
   Sortie : sur le ciel, un canevas posé en « screen » (le noir ne change rien) ; dans les créations, une image opaque.
   Écrit pour Voyages (GPL-3.0). AgX : approximation adaptée de three.js (MIT), comme dans le ciel. */
'use strict';
const LUMIERE = (() => {
  const EMAX = 6;            // une valeur 1 du calque d'émission vaut 6 en lumière
  const NIVEAUX = 6;         // 1/2 … 1/64

  /* ── contexte double : matière / émission ── */
  function doubleContexte(A, E, rE = () => 1) {
    let cur = A;
    const p = {};
    const deux = ['save', 'restore', 'translate', 'rotate', 'scale', 'transform', 'beginPath', 'moveTo', 'lineTo', 'bezierCurveTo',
      'quadraticCurveTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'closePath', 'clip', 'clearRect'];
    const un = ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText', 'strokeText', 'measureText',
      'createRadialGradient', 'createLinearGradient', 'createPattern'];
    // la matrice courante (px CSS), suivie ici pour les lumières dessinées par le GPU (L.lueur, L.trait)
    p.M = [1, 0, 0, 1, 0, 0]; const pile = [];
    const mul = (a, b, c, d, e, f) => { const m = p.M; p.M = [m[0] * a + m[2] * b, m[1] * a + m[3] * b, m[0] * c + m[2] * d, m[1] * c + m[3] * d, m[0] * e + m[2] * f + m[4], m[1] * e + m[3] * f + m[5]]; };
    const suit = { save() { pile.push(p.M); }, restore() { if (pile.length) p.M = pile.pop(); }, translate(x, y) { mul(1, 0, 0, 1, x, y); }, rotate(a) { const c = Math.cos(a), t = Math.sin(a); mul(c, t, -t, c, 0, 0); }, scale(x, y) { mul(x, 0, 0, y, 0, 0); }, transform: mul };
    for (const m of deux) { const f = suit[m]; p[m] = f ? (...a) => { f(...a); A[m](...a); E[m](...a); } : (...a) => { if (A[m]) A[m](...a); if (E[m]) return E[m](...a); }; }
    p.lumiere = () => cur === E;
    // la matière n'est envoyée au GPU que si l'on y a dessiné (p.sale)
    p.sale = false;
    for (const m of un) p[m] = (...a) => { if (m !== 'measureText' && m.indexOf('create') !== 0) { if (cur === A) p.sale = true; else E.canvas.sale = true; } return cur[m](...a); };
    p.setTransform = (a, b, c, d, e, f) => {
      if (typeof a !== 'object') p.M = [a, b, c, d, e, f];
      if (typeof a === 'object') { A.setTransform(a); E.setTransform(a); return; }
      const r = rE(); A.setTransform(a, b, c, d, e, f); E.setTransform(a * r, b * r, c * r, d * r, e * r, f * r);
    };
    p.resetTransform = () => { p.M = [1, 0, 0, 1, 0, 0]; A.resetTransform(); E.resetTransform(); };
    for (const k of ['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'font', 'textAlign', 'textBaseline', 'filter',
      'lineCap', 'lineJoin', 'shadowBlur', 'shadowColor', 'miterLimit', 'imageSmoothingEnabled', 'lineDashOffset'])
      Object.defineProperty(p, k, { get: () => cur[k], set: (v) => { A[k] = v; E[k] = v; } });
    Object.defineProperty(p, 'globalCompositeOperation', {
      get: () => (cur === E ? 'lighter' : A.globalCompositeOperation),
      set: (v) => { if (v === 'lighter' || v === 'screen' || v === 'plus-lighter') cur = E; else { cur = A; A.globalCompositeOperation = v; } },
    });
    Object.defineProperty(p, 'canvas', { get: () => A.canvas });
    p.emission = () => { cur = E; };
    p.matiere = () => { cur = A; A.globalCompositeOperation = 'source-over'; };
    E.globalCompositeOperation = 'lighter';
    return p;
  }

  /* ── nuanceurs ── */
  const VS = `#version 300 es
in vec2 aP; out vec2 vUv; void main(){ vUv = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`;
  // une image posée par le GPU dans l'émission (L.image) : boîte en px CSS, matrice du contexte double
  const VS_IMG = `#version 300 es
in vec2 aP; out vec2 vUv; uniform vec4 uM, uBoite, uPos;
void main(){ vec2 q = aP * .5 + .5, p = uBoite.xy + q * uBoite.zw; vUv = q; p = (vec2(uM.x * p.x + uM.z * p.y, uM.y * p.x + uM.w * p.y) + uPos.xy) / uPos.zw; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`;
  const HEAD = `#version 300 es
precision highp float; in vec2 vUv;
`;
  const AGX = `
vec3 agx(vec3 lightValue){
  const mat3 to2020=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956);
  const mat3 toSRGB=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
  const mat3 inset=mat3(0.856627,0.137319,0.111898,0.095121,0.761242,0.076799,0.048252,0.101439,0.811302);
  const mat3 outset=mat3(1.127101,-0.141330,-0.141330,-0.110607,1.157824,-0.110607,-0.016494,-0.016494,1.251936);
  vec3 x = inset*to2020*lightValue;
  x = clamp((log2(max(x,vec3(0.00001)))+12.47393)/16.5, 0., 1.);
  vec3 q=x*x, r=q*q;
  vec3 s = 15.5*r*q-40.14*r*x+31.96*r-6.868*q*x+0.4298*q+0.1191*x-0.00232;
  vec3 y = toSRGB*pow(max(vec3(0.0),outset*s),vec3(2.2));
  float lum=dot(y,vec3(0.2126,0.7152,0.0722));
  return max(vec3(0.0),mix(vec3(lum),y,1.16));
}
// le tirage du ciel : AgX de jour, épaule neutre de nuit (qui garde les émissions étroites), mêlés par uNuit
vec3 develop(vec3 c, float nuit){
  c = max(c, vec3(0.));
  float peak = max(1e-6, max(c.r, max(c.g, c.b)));
  float excess = max(0., peak - 1.75);
  vec3 bounded = c * ((peak - excess + excess / (1. + excess / 2.8)) / peak);
  vec3 jour = agx(bounded);
  jour *= min(1., .923 / max(1e-5, max(jour.r, max(jour.g, jour.b))));
  float over = max(0., peak - .53);
  float mapped = peak - over + over / (1. + over / .47);
  vec3 n = mix(c * (mapped / peak), vec3(mapped), over / (over + 6.4));
  vec3 r = mix(jour, n, nuit);
  return pow(max(r, vec3(0.)), vec3(1. / 2.2));
}
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;
  /* Les lumières dessinées par le GPU, en flottants : lueurs rondes et traits gaussiens. Le canevas 2D n'a que 256 niveaux, multipliés
     ensuite par EMAX : les grandes lueurs y faisaient des anneaux et des trames de points ; et ses tracés coûtent cher à remplir puis à envoyer.
     Une instance = 12 nombres : x0, y0, x1, y1 (px du calque) · r, v, b, taille · genre, cœur blanc, cos/sin libres.
     Le trait est l'intégrale d'un point gaussien le long du segment : deux segments bout à bout se raccordent sans perle ni trou. */
  const VS_LUM = `#version 300 es
in vec4 aS, aC, aG; uniform vec2 uRes; out vec2 vP; flat out vec4 vS, vC, vG;
void main(){ vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vec2 a = aS.xy, b = aS.zw, p;
  if (aG.x > 1.5 && aG.x < 2.8){ vec2 d = b - a; float l = length(d); d = l > 1e-4 ? d / l : vec2(1., 0.); vec2 n = vec2(-d.y, d.x); float m = max(aC.w * (aG.x > 2.5 ? .4 : 1.6), .6) * 2.8 + 1.;
    vP = vec2(k.x < 0. ? -m : l + m, k.y * m); p = a + d * vP.x + n * vP.y; }
  else { vP = k; p = a + k * (aG.x > 3.5 ? aC.w * 1.35 : aC.w); }
  vS = vec4(length(b - a), 0., 0., 0.); vC = aC; vG = aG; gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); }`;
  const FS_LUM = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vS, vC, vG; uniform vec4 uCercle; uniform vec2 uRes; out vec4 o;
float bout(float x){ return tanh(clamp(x * .85, -8., 8.)); }
float trait(float s0){ float s = max(s0, .52); return s0 / s * exp(-vP.y * vP.y / (2. * s * s)) * .5 * (bout(vP.x / s) - bout((vP.x - vS.x) / s)); }
void main(){
  vec3 c = vec3(0.); float g = vG.x;
  if (g < .5){ float r = length(vP); if (r >= 1.) discard; c = vC.rgb * exp(-4.4 * r) * (1. - r * r * r); }                         // lueur des salles
  else if (g < 1.5){ float r = length(vP); if (r >= 1.) discard; c = vC.rgb * (r < .18 ? mix(1., .35, r / .18) : .35 * pow((1. - r) / .82, 2.)); }   // lueur du ciel
  else if (g < 2.5) c = vC.rgb * (.45 * trait(vC.w * .68) + .10 * trait(vC.w * 1.6)) + vec3(1., .98, 1.) * vG.y * trait(vC.w * .32);  // trait : corps, voile, cœur
  else if (g < 3.5) c = vC.rgb * trait(vC.w * .4);                                                                                 // trait nu
  else {                                                                                                                           // le halo de 22° : rien au-dedans, un bord net et rouge, puis une nappe qui blanchit et s'éteint
    float r = length(vP) * 1.35; vec3 q = (vec3(r) - vec3(.985, 1.002, 1.022)) / .016; vec3 b = smoothstep(-1., 1., q) * exp(-max(q, 0.) * vec3(.34, .22, .17));
    float an = atan(vP.y, vP.x); float cote = pow(abs(cos(an)), 14.); c = vC.rgb * (b * (.55 + 1.6 * cote) + .06 * smoothstep(1.0, 1.05, r) * smoothstep(1.35, 1.05, r)); c *= smoothstep(1.34, 1.2, r); }
  if (uCercle.z > 0.) c *= smoothstep(uCercle.z + 1., uCercle.z - 1., distance(vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), uCercle.xy));
  o = vec4(max(c, 0.), 0.); }`;
  const FS = {
    // le calque dessiné (8 bits) devient de la lumière ; les lueurs et les traits du GPU s'y ajoutent ensuite
    depot: HEAD + `uniform sampler2D uE; uniform float uEmax; out vec4 o; void main(){ o = vec4(texture(uE, vUv).rgb * uEmax, 1.); }`,
    image: HEAD + `uniform sampler2D uT; uniform float uK; out vec4 o; void main(){ o = vec4(texture(uT, vUv).rgb * uK, 0.); }`,
    // émission (bornée comme l'était le calque : EMAX par couleur) → lumière, avec les deux persistances
    source: HEAD + `uniform sampler2D uE, uP1, uP2; uniform float uK1, uK2, uEmax, uPers; out vec4 o;
void main(){ vec3 e = min(texture(uE, vUv).rgb, vec3(uEmax));
  o = vec4(e + uPers * (texture(uP1, vUv).rgb * .55 + texture(uP2, vUv).rgb * .22), 1.); }`,
    // persistance : p ← p·e^(−dt/τ) + e·(1 − e^(−dt/τ)) ; le −ε éteint ce qui traîne
    pers: HEAD + `uniform sampler2D uE, uP; uniform float uA, uEmax; out vec4 o;
void main(){ vec3 p = texture(uP, vUv).rgb * uA + min(texture(uE, vUv).rgb, vec3(uEmax)) * (1. - uA); o = vec4(max(p - .0015, 0.), 1.); }`,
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
    up: HEAD + `uniform sampler2D uSmall, uCur; uniform vec2 uTx; uniform float uK; out vec4 o;
void main(){ vec2 t = uTx;
  vec3 s = texture(uSmall, vUv).rgb * 4.;
  s += (texture(uSmall, vUv + vec2(t.x, 0.)).rgb + texture(uSmall, vUv - vec2(t.x, 0.)).rgb + texture(uSmall, vUv + vec2(0., t.y)).rgb + texture(uSmall, vUv - vec2(0., t.y)).rgb) * 2.;
  s += texture(uSmall, vUv + t).rgb + texture(uSmall, vUv - t).rgb + texture(uSmall, vUv + vec2(t.x, -t.y)).rgb + texture(uSmall, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(texture(uCur, vUv).rgb + uK * s / 16., 1.); }`,
    // composition sur le ciel (sortie posée en « screen »)
    ciel: HEAD + AGX + `uniform sampler2D uS, uB, uL; uniform vec2 uRes; uniform float uExpo, uNuit, uHalo, uHor, uEau, uT, uPortee, uJour;
uniform vec3 uTeinte; out vec4 o;
vec3 lum(vec2 uv){ return texture(uS, uv).rgb + texture(uB, uv).rgb * uHalo * (1. / 6.); }
void main(){
  vec2 uv = vUv; float y = 1. - uv.y;               // y vers le bas, comme le canevas
  vec3 c = lum(uv);
  float sous = y - uHor;
  if (sous > 0. && uHor < .999){
    // la lumière portée sur la mer, le lac ou le sol, plus forte près de la source
    vec3 l = texture(uL, vec2(uv.x, clamp(1. - (uHor - sous * .6), 0., 1.))).rgb * (1. / 3.);
    c += l * uPortee * uTeinte * (.35 + .65 * exp(-sous * 9.));
    if (uEau > .5){
      // reflet autour de la ligne d'eau : ridé, étiré, et d'autant plus fort que le regard est rasant (Fresnel)
      float k = sous / max(.02, 1. - uHor);
      float rid = sin(y * uRes.y * .55 + uT * 2.3 + sin(uv.x * 37. + uT) * 1.7) * .0035 * (1. + k * 6.);
      vec2 m = vec2(uv.x + rid, 1. - (uHor - sous * (1. + .35 * k)));
      vec3 r = vec3(0.);
      for (int i = 0; i < 4; i++) r += lum(vec2(m.x, m.y + float(i) * .006 * (.3 + k)));
      float fres = .02 + .98 * pow(1. - clamp(k * 1.25 + .05, 0., 1.), 5.);
      c += r * .25 * (.18 + .82 * fres) * (1. - .55 * k);
    }
  }
  vec3 d = develop(c * uExpo, uNuit);
  d += (hash(gl_FragCoord.xy + uT) - .5) / 255.;
  o = vec4(clamp(d, 0., 1.) * uJour, 1.);
}`,
    // composition d'une photo éclairée par ses propres éclats (créations de la foudre)
    // la photo du décor en lumière linéaire, cuite une fois à la définition de l'image (elle ne change qu'avec la taille ou la salle)
    decor: HEAD + `uniform sampler2D uPh; uniform vec2 uRes; uniform vec4 uRect; uniform float uLod; uniform vec3 uFond; out vec4 o;
vec3 lin(vec3 c){ return pow(max(c, vec3(0.)), vec3(2.2)); }
void main(){
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes; vec2 q = (px - uRect.xy) / max(uRect.zw, vec2(1e-3)); vec3 ph;
  bool dedans = q.x >= 0. && q.y >= 0. && q.x <= 1. && q.y <= 1.;
  if (uRect.z > 0. && dedans) ph = lin(texture(uPh, q).rgb);
  else if (uRect.z > 0.) {
    // hors du cadre de la photo (portrait) : son prolongement flou et sombre, plutôt qu'une bande noire
    ph = lin(textureLod(uPh, clamp(q, vec2(0.), vec2(1.)), uLod).rgb) * .42;
    ph *= smoothstep(1.6, 0., length(max(abs(q - .5) - .5, 0.)) * 2.);
  } else ph = lin(uFond);
  o = vec4(ph, 1.);
}`,
    photo: HEAD + AGX + `uniform sampler2D uS, uB, uL, uDecor, uA; uniform float uExpo, uHalo, uAmb, uPortee, uT; out vec4 o;
void main(){
  vec2 uv = vUv; vec4 a = texture(uA, uv);         // matière (prémultipliée)
  vec3 base = texture(uDecor, uv).rgb; if (a.a > .002) base = base * (1. - a.a) + pow(max(a.rgb, vec3(0.)), vec3(2.2));
  vec3 l = texture(uL, uv).rgb * (1. / 3.);          // lumière portée : les paliers les plus larges du halo
  vec3 c = (base * (uAmb + uPortee * l) + texture(uS, uv).rgb + texture(uB, uv).rgb * uHalo * (1. / 6.)) * uExpo;
  // le tirage de jour de develop (le seul utilisé ici)
  float peak = max(1e-6, max(c.r, max(c.g, c.b))), excess = max(0., peak - 1.75);
  vec3 d = agx(c * ((peak - excess + excess / (1. + excess / 2.8)) / peak)); d *= min(1., .923 / max(1e-5, max(d.r, max(d.g, d.b))));
  d = pow(max(d, vec3(0.)), vec3(1. / 2.2)); d += (hash(gl_FragCoord.xy + uT) - .5) / 255.;
  o = vec4(clamp(d, 0., 1.), 1.);
}`,
  };

  function creer(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { alpha: false, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: !!opts.preserve });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
    gl.getExtension('OES_texture_float_linear');
    const half = gl.getExtension('EXT_color_buffer_half_float');
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    function prog(fs, vs) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs || VS], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
        gl.attachShader(p, sh);
      }
      gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p);
      return { p, u: null };
    }
    function lire(pr) {
      const p = pr.p; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('LUMIERE : ' + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s) || '').join(' '));
      const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      pr.u = u;
    }
    const P = {}; for (const k in FS) if (opts.photo ? k !== 'ciel' && k !== 'image' : k !== 'photo' && k !== 'decor') P[k] = null;
    /* les programmes se compilent l'un après l'autre, sans interroger la carte avant qu'elle ait fini (clôture) ; rendre() attend qu'ils soient tous là */
    const aFaire = Object.keys(P); let enCours = null, clot = null, tousPrets = false, casse = false;
    function avancerProgrammes() {
      if (tousPrets || casse || gl.isContextLost()) return tousPrets;
      if (enCours) { if (gl.getSyncParameter(clot, gl.SYNC_STATUS) !== gl.SIGNALED) return false; gl.deleteSync(clot); try { if (enCours === 'lumieres') lireLumieres(); else lire(P[enCours]); } catch (e) { casse = true; console.warn(e); return false; } enCours = null; }
      const k = aFaire.shift(); if (!k) return (tousPrets = true);
      if (k === 'lumieres') lancerLumieres(); else P[k] = prog(FS[k], k === 'image' ? VS_IMG : VS);
      enCours = k; clot = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return false;
    }
    aFaire.push('lumieres'); { const t = setInterval(() => { if (avancerProgrammes() || casse) clearInterval(t); }, 30); }
    function tex(w, h, f, data = null) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (f === 'h') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    }
    function cible(w, h) {
      const t = tex(w, h, half ? 'h' : 'h'); const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, fb, w, h };
    }
    /* ── lueurs et traits du GPU ── */
    const N = 12; let don = new Float32Array(N * 2048), nL = 0, cercle = [0, 0, 0, 0], glaces = null;
    const pL = gl.createProgram(); let uL = null;
    function lancerLumieres() {
      for (const [t, sr] of [[gl.VERTEX_SHADER, VS_LUM], [gl.FRAGMENT_SHADER, FS_LUM]]) { const sh = gl.createShader(t); gl.shaderSource(sh, sr); gl.compileShader(sh); gl.attachShader(pL, sh); }
      ['aS', 'aC', 'aG'].forEach((n, i) => gl.bindAttribLocation(pL, i, n)); gl.linkProgram(pL);
    }
    function lireLumieres() {
      if (!gl.getProgramParameter(pL, gl.LINK_STATUS)) throw Error('LUMIERE : ' + gl.getProgramInfoLog(pL) + gl.getAttachedShaders(pL).map((s) => gl.getShaderInfoLog(s) || '').join(' '));
      uL = { res: gl.getUniformLocation(pL, 'uRes'), cercle: gl.getUniformLocation(pL, 'uCercle') };
    }
    const bufL = gl.createBuffer(), vaoL = gl.createVertexArray(); let capL = 0;
    gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, bufL);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, N * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);
    // une couleur CSS → [r, v, b] (0 à 1, déjà multipliée par son opacité), gardée en mémoire
    const lues = new Map(), lecteur = document.createElement('canvas').getContext('2d');
    function couleur(c) {
      if (typeof c !== 'string') return c; let v = lues.get(c);
      if (!v) { lecteur.fillStyle = '#000'; lecteur.fillStyle = c; const h = lecteur.fillStyle; let m; if (h[0] === '#') v = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255); else { m = h.match(/[\d.]+/g).map(Number); v = [0, 1, 2].map((i) => m[i] / 255 * (m[3] ?? 1)); } if (lues.size > 3000) lues.clear(); lues.set(c, v); }
      return v;
    }
    function poser(x0, y0, x1, y1, c, k, t, genre, blanc) {
      if (nL * N >= don.length) { const d = new Float32Array(don.length * 2); d.set(don); don = d; }
      const o = nL++ * N; don[o] = x0; don[o + 1] = y0; don[o + 2] = x1; don[o + 3] = y1; don[o + 4] = c[0] * k; don[o + 5] = c[1] * k; don[o + 6] = c[2] * k; don[o + 7] = t; don[o + 8] = genre; don[o + 9] = blanc || 0;
    }
    // x, y, r en px CSS dans le repère m (la matrice du contexte double) ; a : intensité (1 = le blanc du calque) ; genre 0 : salles, 1 : ciel, 4 : halo de 22°
    function lueur(m, x, y, rayon, col, a, genre) { const e = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), X = (m[0] * x + m[2] * y + m[4]) * rE, Y = (m[1] * x + m[3] * y + m[5]) * rE; poser(X, Y, X, Y, couleur(col), a * EMAX, rayon * e * rE, genre || 0); }
    // un tracé brisé ; feu : corps teinté, voile et cœur blanc (sinon un trait nu) ; ciel : trait nu continu des concerts (genre 2,6 ; le genre 3 des salles reste tel quel)
    function trait(m, p, col, w, a, feu, ciel) {
      const c = couleur(col), k = a * EMAX, t = w * Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) * rE, X = (q) => (m[0] * q[0] + m[2] * q[1] + m[4]) * rE, Y = (q) => (m[1] * q[0] + m[3] * q[1] + m[5]) * rE;
      let x = X(p[0]), y = Y(p[0]); for (let i = 1; i < p.length; i++) { const u = X(p[i]), v = Y(p[i]); poser(x, y, u, v, c, k, t, feu ? 2 : ciel ? 2.6 : 3, feu ? k * .7 : 0); x = u; y = v; }
    }
    // une image dans l'émission : sa texture est envoyée une fois, puis elle ne coûte plus que ses pixels (rien ne passe par le calque 2D)
    let poses = []; const textures = new Map();
    function image(m, im, x, y, w, h, a) { poses.push([im, m, x, y, w, h, a * EMAX]); }
    function texImage(im) {
      let t = textures.get(im); if (t) return t; if (textures.size > 40) { for (const x of textures.values()) gl.deleteTexture(x); textures.clear(); }
      t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); textures.set(im, t); return t;
    }
    function tirerLumieres() {
      for (const q of poses) q[7] = texImage(q[0]);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (const [, m, x, y, w, h, k, t] of poses) passe(P.image, F.fb, eW, eH, (u) => { u('uT', t); u('uM', [m[0], m[1], m[2], m[3]]); u('uBoite', [x, y, w, h]); u('uPos', [m[4], m[5], W, H]); u('uK', k); });
      if (nL) {
        gl.useProgram(pL); gl.uniform2f(uL.res, eW, eH); gl.uniform4f(uL.cercle, cercle[0] * rE, cercle[1] * rE, cercle[2] * rE, 0);
        gl.bindVertexArray(vaoL); gl.bindBuffer(gl.ARRAY_BUFFER, bufL);
        if (capL < nL) { capL = Math.max(2048, nL * 2); gl.bufferData(gl.ARRAY_BUFFER, capL * N * 4, gl.DYNAMIC_DRAW); }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, don, 0, nL * N); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nL); gl.bindVertexArray(null);
      }
      if (glaces) { glaces(gl, eW, eH, rE); glaces = null; }
      gl.disable(gl.BLEND);
    }
    // calques 2D
    const cE = document.createElement('canvas'), cA = opts.matiere || document.createElement('canvas');
    const xE = cE.getContext('2d'), xA = cA.getContext('2d');
    let W = 1, H = 1, eW = 1, eH = 1, rE = 1, dprA = 1, aEnvoyee = true;
    let tE = null, tA = null, tPh = null, phSrc = null, S = null, F = null, P1 = null, P2 = null, Q = [], U = [], L = null, D = null, cleDecor = '', nPhoto = 0;
    const ctx = doubleContexte(xA, xE, () => rE);
    function taille(w, h, opt = {}) {
      W = Math.max(1, Math.round(w)); H = Math.max(1, Math.round(h));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      // définition du rendu : comme le ciel, un budget de pixels ; l'émission est à mi-définition (les traits y deviennent doux)
      const budget = opt.budget || 1.4e6, k = Math.min(dpr, Math.sqrt(budget / (W * H)));
      canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
      rE = Math.min(1, Math.sqrt((opt.budgetE || 4.2e5) / (W * H)));
      eW = cE.width = Math.max(2, Math.round(W * rE)); eH = cE.height = Math.max(2, Math.round(H * rE));
      if (!opts.matiere) { dprA = k; cA.width = Math.round(W * k); cA.height = Math.round(H * k); }
      [tE, tA].forEach((t) => t && gl.deleteTexture(t));
      tE = tex(eW, eH, 8); tA = tex(cA.width, cA.height, 8);
      for (const c of [S, F, P1, P2, ...Q, ...U]) if (c) { gl.deleteFramebuffer(c.fb); gl.deleteTexture(c.t); }
      S = cible(eW, eH); F = cible(eW, eH); P1 = cible(eW, eH); P2 = cible(eW, eH); Q = []; U = [];
      let w2 = eW, h2 = eH;
      for (let i = 0; i < NIVEAUX; i++) { w2 = Math.max(1, w2 >> 1); h2 = Math.max(1, h2 >> 1); Q.push(cible(w2, h2)); U.push(cible(w2, h2)); }
      for (const c of [P1, P2]) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      xE.setTransform(rE, 0, 0, rE, 0, 0); xE.globalCompositeOperation = 'lighter';
      if (!opts.matiere) xA.setTransform(dprA, 0, 0, dprA, 0, 0);
    }
    function photo(img) {
      if (phSrc === img) return; phSrc = img; nPhoto++;
      if (tPh) gl.deleteTexture(tPh); tPh = null;
      if (!img || !img.naturalWidth) { phSrc = null; return; }
      tPh = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tPh);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    // on commence une image : les deux calques repartent de rien
    // garder : la matière de l'image d'avant reste telle quelle (rien n'est effacé ni renvoyé)
    let garde = false;
    function debut(garder) {
      if (cE.sale !== false) { xE.save(); xE.setTransform(1, 0, 0, 1, 0, 0); xE.clearRect(0, 0, eW, eH); xE.restore(); cE.sale = false; }
      nL = 0; poses = []; cercle = [0, 0, 0, 0]; glaces = null; garde = !!garder;
      if (!opts.matiere && !garde) { xA.save(); xA.setTransform(1, 0, 0, 1, 0, 0); xA.clearRect(0, 0, cA.width, cA.height); xA.restore(); }
      ctx.matiere(); ctx.sale = false;
    }
    function passe(pr, fb, w, h, set) {
      gl.useProgram(pr.p); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      let unit = 0;
      set((n, v) => {
        const l = pr.u[n]; if (l == null) return;
        if (v && v.t !== undefined) v = v.t;
        if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); }
        else if (typeof v === 'number') gl.uniform1f(l, v);
        else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v);
      });
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // r : { dt, expo, nuit, halo, persistance, horizon (0–1 depuis le haut, ou 1 sans sol), eau, portee, teinte, jour,
    //       photo : { rect:[x,y,w,h] en px CSS }, amb, fond }
    function rendre(r) {
      if (!tousPrets && !avancerProgrammes()) return;
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      if (cE.sale) { gl.bindTexture(gl.TEXTURE_2D, tE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cE); }
      if (opts.photo && !garde && (ctx.sale || aEnvoyee)) { gl.bindTexture(gl.TEXTURE_2D, tA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cA); aEnvoyee = ctx.sale; }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      const dt = Math.max(0, Math.min(.3, r.dt || 0));
      gl.disable(gl.BLEND);
      if (cE.sale) passe(P.depot, F.fb, eW, eH, (u) => { u('uE', tE); u('uEmax', EMAX); });
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, F.fb); gl.viewport(0, 0, eW, eH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      tirerLumieres();
      // persistances (en pause, rien n'est effacé ni déposé)
      // S sert de tampon d'échange : on écrit la nouvelle persistance dans S, puis S et p échangent leurs textures
      if (dt > 0) for (const [p, tau] of [[P1, .085], [P2, .5]]) {
        passe(P.pers, S.fb, eW, eH, (u) => { u('uE', F); u('uP', p); u('uA', Math.exp(-dt / tau)); u('uEmax', EMAX); });
        const t = p.t, f = p.fb; p.t = S.t; p.fb = S.fb; S.t = t; S.fb = f;
      }
      passe(P.source, S.fb, eW, eH, (u) => { u('uE', F); u('uP1', P1); u('uP2', P2); u('uEmax', EMAX); u('uPers', r.persistance ?? 1); });
      // pyramide
      let src = S;
      for (let i = 0; i < NIVEAUX; i++) {
        const d = Q[i];
        passe(P.down, d.fb, d.w, d.h, (u) => { u('uT', src); u('uTx', [1 / src.w, 1 / src.h]); u('uFirst', i === 0 ? 1 : 0); });
        src = d;
      }
      let small = Q[NIVEAUX - 1];
      for (let i = NIVEAUX - 2; i >= 0; i--) {
        const d = U[i];
        passe(P.up, d.fb, d.w, d.h, (u) => { u('uSmall', small); u('uCur', Q[i]); u('uTx', [1 / small.w, 1 / small.h]); u('uK', 1); });
        small = d;
      }
      const halo = U[0], large = U[3] || U[U.length - 1];
      const t = performance.now() / 1000;
      if (!opts.photo) {
        passe(P.ciel, null, canvas.width, canvas.height, (u) => {
          u('uS', S); u('uB', halo); u('uL', large); u('uRes', [canvas.width, canvas.height]); u('uExpo', r.expo ?? 1); u('uNuit', r.nuit ?? 1);
          u('uHalo', r.halo ?? .9); u('uHor', r.horizon ?? 1); u('uEau', r.eau ? 1 : 0); u('uT', t); u('uPortee', r.portee ?? .5);
          u('uTeinte', r.teinte || [1, 1, 1]); u('uJour', r.jour ?? 1);
        });
      } else {
        const pr = r.photo && tPh ? r.photo.rect : [0, 0, 0, 0];
        const k = canvas.width / W, fo = r.fond || [.01, .01, .03], cle = [canvas.width, canvas.height, ...pr, ...fo, tPh ? nPhoto : 0].join();
        if (cle !== cleDecor || !D) {
          if (D) { gl.deleteFramebuffer(D.fb); gl.deleteTexture(D.t); } D = cible(canvas.width, canvas.height); cleDecor = cle;
          passe(P.decor, D.fb, D.w, D.h, (u) => { u('uPh', tPh || tA); u('uRes', [D.w, D.h]); u('uRect', [pr[0] * k, pr[1] * k, pr[2] * k, pr[3] * k]); u('uLod', 5); u('uFond', fo); });
        }
        passe(P.photo, null, canvas.width, canvas.height, (u) => {
          u('uS', S); u('uB', halo); u('uL', large); u('uDecor', D); u('uA', tA); u('uExpo', r.expo ?? 1); u('uHalo', r.halo ?? .9);
          u('uAmb', r.amb ?? .8); u('uPortee', r.portee ?? 1.2); u('uT', t);
        });
      }
    }
    // efface les persistances (changement de scène : rien ne doit traîner d'une scène à l'autre)
    function effacer() { for (const c of [P1, P2]) if (c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } }
    return { gl, canvas, ctx, lueur, trait, image, decouper(x, y, rayon) { cercle = [x, y, rayon, 0]; }, glace(f) { glaces = f; }, debut, rendre, taille, photo, effacer, emission: cE, matiere: cA, get W() { return W; }, get H() { return H; }, EMAX };
  }
  return { creer, doubleContexte, EMAX };
})();

/* Voyages — Laboratoire · moteur des réactions visuelles (B) : outillage WebGL 2 et nuanceurs.
   Fluide « stable fluids » (Stam 1999) avec confinement de la vorticité (Fedkiw, Stam, Jensen 2001), comme briques/feu ;
   halo en pyramide 13 lectures + moyenne de Karis + remontée en tente (Jimenez 2014), comme briques/feu et nimbus ;
   filtrage B-spline cubique d'un champ grossier (Sigg et Hadwiger 2005) ; contenu des récipients par Beer-Lambert.
   Écrit pour Voyages (GPL-3.0). */
(function () {
  'use strict';
  var LBFX = window.LBFX = window.LBFX || {};

  /* ---------- outillage ---------- */
  LBFX._kit = function (gl) {
    var VS_PLEIN = '#version 300 es\nout vec2 vUv;\nvoid main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
    var fl = !!gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    var FMT = {
      rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], rg16f: [gl.RG16F, gl.RG, gl.HALF_FLOAT], r16f: [gl.R16F, gl.RED, gl.HALF_FLOAT],
      rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], srgb: [gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE]
    };
    if (!fl) { FMT.rgba16f = FMT.rgba8; FMT.rg16f = FMT.rgba8; FMT.r16f = FMT.rgba8; }
    var vao = gl.createVertexArray();
    function sh(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { var l = gl.getShaderInfoLog(s); console.error(l, src.split('\n').map(function (x, i) { return (i + 1) + ' ' + x; }).join('\n')); throw new Error('nuanceur : ' + l); }
      return s;
    }
    /* les programmes sont compilés d'avance, sans attendre (VGL.preparer, lancé par le moteur), puis relevés à leur premier emploi */
    var V = window.VGL, VC = null, liste = [];
    if (V && V.preparer) {
      var g = window.SOCLE && window.SOCLE.gardeGL;
      if (g) window.SOCLE.gardeGL = null;
      try { VC = V.creer(gl.canvas, { nom: 'labo' }); } catch (e) { VC = null; } finally { if (g) window.SOCLE.gardeGL = g; }
    }
    function prevoir(fs, vs) { liste.push([vs || VS_PLEIN, fs, 'labo ' + liste.length]); }
    function relever(fs, vs) {
      var info = {}, k;
      if (VC) {
        var P = VC.programme(vs || VS_PLEIN, fs, 'labo');
        if (!P) throw new Error('nuanceur refusé');
        for (k in P.u) info[k] = { loc: P.u[k], type: P.types[k], n: P.tailles[k] };
        return { p: P.p, info: info };
      }
      var p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, vs || VS_PLEIN)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('liaison : ' + gl.getProgramInfoLog(p));
      var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i), nom = a.name.replace(/\[0\]$/, ''); info[nom] = { loc: gl.getUniformLocation(p, a.name), type: a.type, n: a.size }; }
      return { p: p, info: info };
    }
    var relevables = [];
    function prog(fs, vs) {
      var fait = null; prevoir(fs, vs);
      function r() { return fait || (fait = relever(fs, vs)); }
      relevables.push(r);
      return { get p() { return r().p; }, get info() { return r().info; } };
    }
    /* tout compiler sans geler, puis `suite(true)` (ou `suite(false)` si un nuanceur est refusé) */
    function preparer(suite) {
      var faire = function () { if (gl.isContextLost()) return; try { relevables.forEach(function (r) { r(); }); } catch (e) { console.warn(e); suite(false); return; } suite(true); };
      if (VC) V.preparer(gl, liste, { urgent: true }).promesse.then(faire); else faire();
    }
    var unite = 0;
    function set(P, u) {
      for (var k in u) {
        var d = P.info[k], v = u[k]; if (!d || v == null) continue;
        switch (d.type) {
          case gl.FLOAT: if (d.n > 1) gl.uniform1fv(d.loc, v); else gl.uniform1f(d.loc, v); break;
          case gl.FLOAT_VEC2: gl.uniform2fv(d.loc, v); break;
          case gl.FLOAT_VEC3: gl.uniform3fv(d.loc, v); break;
          case gl.FLOAT_VEC4: gl.uniform4fv(d.loc, v); break;
          case gl.FLOAT_MAT2: gl.uniformMatrix2fv(d.loc, false, v); break;
          case gl.INT: case gl.BOOL: gl.uniform1i(d.loc, v | 0); break;
          case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); gl.uniform1i(d.loc, unite); unite++; break;
        }
      }
    }
    function tex(w, h, fmt, filtre, data, rep) {
      var f = FMT[fmt || 'rgba16f'], t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], data instanceof Float32Array ? gl.FLOAT : f[2], data || null);
      var m = filtre === 'near' ? gl.NEAREST : gl.LINEAR;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, m);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      return t;
    }
    function cible(w, h, fmt, filtre) {
      w = Math.max(1, w | 0); h = Math.max(1, h | 0);
      var t = tex(w, h, fmt, filtre), fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex: t, fb: fb, w: w, h: h };
    }
    function double(w, h, fmt) { var a = cible(w, h, fmt), b = cible(w, h, fmt); return { a: a, b: b, w: a.w, h: a.h, swap: function () { var t = this.a; this.a = this.b; this.b = t; } }; }
    var fbMrt = gl.createFramebuffer();
    function lier(sorties) {
      if (!sorties) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); return; }
      if (!Array.isArray(sorties)) { gl.bindFramebuffer(gl.FRAMEBUFFER, sorties.fb); gl.viewport(0, 0, sorties.w, sorties.h); return; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbMrt);
      var att = [];
      for (var i = 0; i < 4; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, i < sorties.length ? sorties[i].tex : null, 0);
      for (i = 0; i < sorties.length; i++) att.push(gl.COLOR_ATTACHMENT0 + i);
      gl.drawBuffers(att); gl.viewport(0, 0, sorties[0].w, sorties[0].h);
    }
    function plein(P, sortie, u) {
      lier(sortie); gl.useProgram(P.p); unite = 0; set(P, u || {});
      gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (Array.isArray(sortie)) gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    }
    function utiliser(P, u) { gl.useProgram(P.p); unite = 0; set(P, u || {}); }
    function vider(c, r, g, b, a) { lier(c); gl.clearColor(r || 0, g || 0, b || 0, a || 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    function liberer(c) { if (!c) return; if (c.a) { liberer(c.a); liberer(c.b); return; } if (c.tex) gl.deleteTexture(c.tex); if (c.fb) gl.deleteFramebuffer(c.fb); }
    return { gl: gl, flottant: fl, prog: prog, prevoir: prevoir, preparer: preparer, set: set, tex: tex, cible: cible, double: double, plein: plein, utiliser: utiliser, lier: lier, vider: vider, liberer: liberer, vao: vao };
  };

  /* ---------- nuanceurs ---------- */
  var HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D; precision highp int;\n' +
    'uint pcgU(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }\n' +
    'float alea(vec2 p){ uvec2 u = uvec2(ivec2(floor(p)) + 32768); return float(pcgU(u.x ^ pcgU(u.y))) * (1. / 4294967296.); }\n' +
    'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);\n' +
    '  return mix(mix(alea(i), alea(i + vec2(1, 0)), u.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), u.x), u.y); }\n' +
    'float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }\n' +
    'vec3 srgb2lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }\n';

  // éclairage commun : ambiance du labo, lumière portée (halo large de l'image précédente), lampes et sources dynamiques
  var ECL = '\nuniform vec3 uAmb; uniform sampler2D uLM; uniform float uLMk; uniform vec2 uRes; uniform int uNL; uniform vec4 uLP[10]; uniform vec4 uLC[10];\n' +
    'vec3 eclairage(vec2 px){ vec3 e = uAmb + uLMk * texture(uLM, vec2(px.x / uRes.x, 1. - px.y / uRes.y)).rgb;\n' +
    '  for (int i = 0; i < 10; i++){ if (i >= uNL) break; vec2 d = px - uLP[i].xy; float r = uLP[i].z; e += uLC[i].rgb * uLC[i].a / (1. + dot(d, d) / (r * r)); }\n' +
    '  return e; }\n';

  // quadrilatère posé par une matrice image → écran (px CSS)
  var VS_QUAD = '#version 300 es\nuniform vec4 uM; uniform vec2 uTr; uniform vec2 uRes; uniform vec4 uBord;\n' +
    'out vec2 vImg; out vec2 vPx;\n' +
    'void main(){ vec2 q = vec2(gl_VertexID == 1 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : 0., gl_VertexID == 2 || gl_VertexID == 3 || gl_VertexID == 5 ? 1. : 0.);\n' +
    '  vec2 img = mix(uBord.xy, uBord.zw, q); vImg = img; vec2 px = vec2(uM.x * img.x + uM.z * img.y, uM.y * img.x + uM.w * img.y) + uTr; vPx = px;\n' +
    '  gl_Position = vec4(px.x / uRes.x * 2. - 1., 1. - px.y / uRes.y * 2., 0., 1.); }';

  var F = {};

  // décor : la plaque de A, en « cover » dans son rectangle, éclairée
  F.decor = HEAD + ECL + `
in vec2 vUv; uniform sampler2D uDec; uniform vec4 uDR; uniform vec4 uDUV; uniform float uOpaque;
out vec4 o;
void main(){
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  vec2 q = (px - uDR.xy) / uDR.zw;
  vec2 uv = uDUV.xy + q * uDUV.zw;
  vec3 c = texture(uDec, uv).rgb;   // texture sRGB : lue en linéaire
  float dedans = step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.);
  o = vec4(c * eclairage(px) * dedans, dedans);
}`;

  // sprite éclairé (appareils confiés à B)
  F.sprite = HEAD + ECL + `
in vec2 vImg; in vec2 vPx; uniform sampler2D uImg; uniform vec2 uTaille; uniform float uEmis, uAlpha;
out vec4 o;
void main(){ vec4 c = texture(uImg, vImg / uTaille); c.rgb = srgb2lin(c.rgb / max(c.a, 1e-4)) * c.a; o = vec4(c.rgb * (eclairage(vPx) + uEmis), c.a) * uAlpha; }`;

  /* contenu d'un récipient — le cœur du rendu.
     Profil intérieur (rangées xg, xd), section supposée circulaire : épaisseur traversée t = 2 R √(1 − u²).
     Surface horizontale dans le monde (le récipient peut tourner), ménisque, vortex, clapotis ; jusqu'à 4 couches non miscibles ;
     champ de teinte (absorbances), diffusion (trouble), précipité en flocons, paillettes, luminescence ; solides peints. */
  F.recipient = HEAD + ECL + `
in vec2 vImg; in vec2 vPx;
uniform sampler2D uProf, uGA, uGB, uSol, uDec;
uniform vec4 uPY;           // y0, y1 du profil (px dessin), l, h du dessin
uniform vec4 uGR;           // rectangle de la grille : x0, y0, x1, y1 (px dessin)
uniform float uCm, uEch;    // cm par px dessin, px écran par px dessin
uniform vec4 uSurf;         // niveau (y écran au point uSurf.z), pente, x de référence, creux du vortex (px)
uniform float uMen, uCap, uT, uVide, uOpaque, uDessus, uBuee, uOnde, uAng;
uniform int uNC; uniform float uLev[4]; uniform vec4 uAbs[4]; uniform vec4 uAlb[4]; uniform vec4 uFlu[4]; uniform int uGL;
uniform vec3 uPrecC; uniform float uPaillettes, uPrecK; uniform vec4 uDR; uniform vec4 uDUV; uniform float uHasDec;
uniform vec3 uFluoC; uniform float uFluoK; uniform vec3 uVerre;
out vec4 o;
vec3 fond(vec2 px, float lod){
  if (uHasDec < .5) return vec3(.62, .62, .6);
  vec2 q = (px - uDR.xy) / uDR.zw; vec2 uv = uDUV.xy + clamp(q, 0., 1.) * uDUV.zw;
  return textureLod(uDec, uv, lod).rgb * eclairage(px);
}
void main(){
  float tp = (vImg.y - uPY.x) / (uPY.y - uPY.x);
  if (tp < 0. || tp > 1.) discard;
  vec2 g = texture(uProf, vec2(tp, .5)).rg;
  if (vImg.x < g.x || vImg.x > g.y || g.y - g.x < .5) discard;
  float R = .5 * (g.y - g.x), c = .5 * (g.x + g.y), u = clamp((vImg.x - c) / R, -1., 1.), au = abs(u);
  float sq = sqrt(max(1. - u * u, 0.)), Rs = R * uEch, tcm = 2. * R * uCm * sq;
  vec2 guv = vec2((vImg.x - uGR.x) / (uGR.z - uGR.x), (vImg.y - uGR.y) / (uGR.w - uGR.y));
  vec4 A = texture(uGA, guv), B = texture(uGB, guv);
  vec2 px = vPx;
  vec3 L = eclairage(px);
  vec4 sol = texture(uSol, vImg / uPY.zw);
  if (uDessus > .01){
    // boîte vue d'en haut : une nappe d'épaisseur constante
    float ep = uDessus * 10. * (1. - .35 * pow(abs(au), 6.));   // la couleur donnée est celle qu'on voit dans la boîte
    vec3 a = uAbs[0].rgb + max(A.rgb, -uAbs[0].rgb);
    float s = uAbs[0].a + A.a, pr = B.r;
    vec3 Tr = exp(-(a + vec3(s * 3. + pr * 6.)) * ep);
    vec3 bg = L * vec3(.93, .93, .9) * (.92 + .08 * vnoise(vImg * .3));   // boîte posée sur un papier blanc, vue de dessus
    vec3 col = bg * Tr + L * (uAlb[0].rgb * (1. - exp(-s * 3. * ep)) + uPrecC * (1. - exp(-pr * 6. * ep))) * .9;
    col += uFluoC * (uFlu[0].a + B.g) * uFluoK * (1. - exp(-ep * 2.));
    col *= 1. - .35 * smoothstep(.82, .97, au);                                     // ménisque contre la paroi
    col += L * .55 * smoothstep(.955, .985, au) * smoothstep(1., .985, au);          // bord de verre qui brille
    col = mix(col, sol.rgb * L, sol.a);
    if (uVide > .5 && sol.a < .01){ if (uOpaque < .5) discard; col = fond(px, 0.); }
    o = vec4(col, 1.);
    if (uOpaque < .5){ float a2 = clamp(1. - dot(Tr, vec3(.333)) + .4 * sol.a, 0., 1.); o = vec4(max(col - vec3(.62) * (1. - a2), 0.), a2); }
    return;
  }
  // surface : horizontale dans le monde, ménisque contre la paroi, creux du vortex, ondes du clapotis
  float men = uMen * exp(-(1. - au) * R * uEch / max(uCap, .5));
  float ys = uSurf.x + uSurf.y * (px.x - uSurf.z) - men + uSurf.w * (1. - u * u) + uOnde * sin(px.x * .08 + uT * 7.) * sq;
  float e = Rs * .11 * sq;                   // demi-hauteur de l'ellipse de surface vue un peu d'en haut
  vec3 bgAir = fond(px + vec2(-u * Rs * .06, 0.), 0.) * uVerre;
  vec3 col; float alpha = 1.;
  if (uVide > .5 || px.y < ys - e){
    // air dans le récipient : le fond vu à travers deux parois ; buée si chaud
    col = bgAir;
    float bu = uBuee * (.55 + .45 * vnoise(vImg * .9)) * smoothstep(0., 30., ys - e - px.y + 30.);
    col = mix(col, L * .9, bu * .6);
    col = mix(col, sol.rgb * L, sol.a);
    alpha = clamp(bu * .6 + sol.a, 0., 1.);
    if (uOpaque > .5) alpha = 1.;
    o = vec4(uOpaque > .5 ? col : col * alpha, alpha);
    return;
  }
  // dans quelle couche ? (couches rangées de haut en bas, frontières horizontales)
  int k = 0; for (int i = 1; i < 4; i++){ if (i < uNC){ float yl = uLev[i] + uSurf.y * (px.x - uSurf.z); if (px.y > yl) k = i; } }
  vec4 ab = uAbs[k]; vec3 alb = uAlb[k].rgb; float flu = uFlu[k].a;
  vec3 a = ab.rgb; float s = ab.a, pr = 0.;
  if (k == uGL){ a = max(a + A.rgb, 0.); s = max(s + A.a, 0.); pr = max(B.r, 0.); flu += B.g; }
  // flocons du précipité : de la matière, pas un voile
  if (pr > .001){
    float floc = fbm(vImg * .16 + vec2(0., -uT * .35)) * .7 + .3 * fbm(vImg * .7 + vec2(0., -uT * .6));
    pr *= .15 + 1.9 * smoothstep(.3, .72, floc);
  }
  bool dessus = px.y < ys + e;              // on voit la surface d'en haut
  float tt = dessus ? tcm * 1.6 : tcm;
  float sS = s * 2.2, sP = pr * uPrecK;
  vec3 Tr = exp(-(a + vec3(sS + sP)) * tt);
  float lod = clamp(log2(1. + (sS + sP) * 6.), 0., 5.);
  vec3 bg = fond(px + vec2(-u * Rs * .42, (px.y - ys) * .04), lod) * uVerre;
  vec3 diff = L * (alb * (1. - exp(-sS * tt)) * exp(-a * tt * .35) + uPrecC * (1. - exp(-sP * tt)) * exp(-a * tt * .25));
  col = bg * Tr + diff;
  // paillettes (pluie d'or) : des facettes qui accrochent la lumière en tournant
  if (uPaillettes > 0.){
    // paillettes : de petites facettes qui tournent en descendant et renvoient la lumière par éclairs (deux tailles)
    float prb = max(B.r, 0.);
    for (int k2 = 0; k2 < 2; k2++){
      float sc = k2 == 0 ? .45 : 1.1;
      vec2 cel = floor(vImg * sc + vec2(uT * .15 * float(k2 * 2 - 1), uT * (.5 + .4 * float(k2)))); float h = alea(cel), ph = alea(cel + 7.3);
      vec2 fp = fract(vImg * sc + vec2(uT * .15 * float(k2 * 2 - 1), uT * (.5 + .4 * float(k2)))) - vec2(.3 + .4 * ph, .3 + .4 * h);
      float pt = exp(-dot(fp, fp) * (k2 == 0 ? 60. : 30.));
      float gl = pow(max(sin(uT * (3. + 4. * h) + ph * 40.), 0.), 12.) * step(.35, h) * pt;
      float dn = min(prb * 12., 1.); col += uPrecC * L * gl * uPaillettes * step(1. - dn, alea(cel + 3.7)) * 4. + uPrecC * L * pt * step(.35, h) * dn * uPaillettes * .25;
    }
  }
  col += (uFluoC * uFluoK + uFlu[k].rgb * max(flu, 0.)) * (1. - exp(-tt * .9)) * .8;
  // solides peints (tas de poudre, cristaux, barreau, sédiment), vus à travers la moitié du liquide
  col = mix(col, sol.rgb * L * sqrt(Tr), sol.a);
  // bord : réflexion totale contre la paroi, la teinte se fonce
  col *= 1. - .35 * smoothstep(.8, 1., au) * (1. - dot(Tr, vec3(.33)));
  if (dessus){
    // la surface vue en rasant : le liquide vu en long, et le reflet de ce qui est au-dessus (Fresnel)
    float fz = clamp((px.y - (ys - e)) / max(2. * e, .5), 0., 1.);      // 0 au bord arrière, 1 au bord avant
    vec3 refl = fond(vec2(px.x, ys - e - (px.y - ys + e) * 3. - 20.), 2.) * .9;
    float fr = .12 + .25 * (1. - fz);
    col = mix(col * .85, refl, fr);
  }
  col += L * .22 * exp(-pow(abs((px.y - (ys + e)) / 1.1), 2.)) * (1. - au * .5);
  // mince ligne sombre du ménisque vu de face
  col *= 1. - .25 * exp(-pow(abs((px.y - (ys + e) - 2.2) / 1.1), 2.));
  if (uOpaque < .5){
    float a2 = clamp(1. - dot(Tr, vec3(.333)) * (1. - .5 * sol.a), 0., 1.);
    a2 = max(a2, .25);
    o = vec4(max(col - vec3(.62, .62, .6) * uVerre * (1. - a2), 0.), a2); return;
  }
  o = vec4(col, 1.);
}`;

  /* ---------- fluide global (fumées, gaz, flammes, chaleur) ---------- */
  var SRC = '\nuniform int uNS; uniform vec4 uSA[16]; uniform vec4 uSB[16]; uniform vec4 uSC[16]; uniform vec4 uSD[16];\n';
  // uSA : x, y (cellules), rayon (cellules), sorte (0 fumée, 1 flamme, 2 chaleur seule, 3 souffle radial, 4 jet)
  // uSB : vx, vy (cellules/s), densité de fumée, chaleur · uSC : couleur de fumée (albédo rgb), combustible · uSD : couleur de flamme rgb (0 = corps noir), part
  F.advect = HEAD + `
in vec2 vUv; uniform sampler2D uVel, uSrc; uniform vec2 uTx; uniform float uDt, uKeep;
out vec4 o;
void main(){ vec2 v1 = texture(uVel, vUv).xy; vec2 vm = texture(uVel, vUv - .5 * uDt * v1 * uTx).xy; o = texture(uSrc, vUv - uDt * vm * uTx) * uKeep; }`;
  F.advect3 = HEAD + SRC + `
in vec2 vUv; uniform sampler2D uVel, uS, uF, uC; uniform vec2 uTx, uN; uniform float uDt, uSol, uT;
uniform vec4 uKeep;  // fumée, chaleur, combustible, couleur
layout(location = 0) out vec4 oS; layout(location = 1) out vec4 oF; layout(location = 2) out vec4 oC;
void main(){
  vec2 v1 = texture(uVel, vUv).xy; vec2 vm = texture(uVel, vUv - .5 * uDt * v1 * uTx).xy; vec2 q = vUv - uDt * vm * uTx;
  vec4 S = texture(uS, q), Fh = texture(uF, q), C = texture(uC, q);
  // combustion : le combustible brûle là où il fait chaud, donne chaleur et suie
  float fuel = Fh.g, heat = Fh.r;
  float burn = min(fuel, fuel * uDt * (1.5 + 6. * smoothstep(.15, .6, heat)));
  fuel -= burn; heat += burn * 2.2;
  float suie = burn * .25 * (1. - min(C.a * 2., 1.));
  S += vec4(vec3(.06) * suie, suie);
  heat *= pow(uKeep.y, uDt * 60.);
  S *= pow(uKeep.x, uDt * 60.); C *= pow(uKeep.w, uDt * 60.); fuel *= pow(uKeep.z, uDt * 60.);
  vec2 cell = vec2(vUv.x * uN.x, (1. - vUv.y) * uN.y);
  for (int i = 0; i < 16; i++){
    if (i >= uNS) break;
    vec2 d = cell - uSA[i].xy; float r = uSA[i].z; float w = exp(-dot(d, d) / (r * r)) * uDt;
    if (w < 1e-5 * uDt) continue;
    float sorte = uSA[i].w;
    if (sorte > 2.5 && sorte < 3.5){ w *= .3; }
    float den = uSB[i].z * w; S.rgb += uSC[i].rgb * den; S.a += den;
    heat += uSB[i].w * w; fuel += uSC[i].a * w;
    C += vec4(uSD[i].rgb * uSD[i].a, uSD[i].a) * w;
  }
  if (cell.y > uSol + 1.) { S *= .6; }
  oS = max(S, 0.); oF = vec4(max(heat, 0.), max(fuel, 0.), 0., 0.); oC = max(C, 0.);
}`;
  F.curl = HEAD + `
in vec2 vUv; uniform sampler2D uVel; uniform vec2 uTx; out vec4 o;
void main(){ float L = texture(uVel, vUv - vec2(uTx.x, 0.)).y, R = texture(uVel, vUv + vec2(uTx.x, 0.)).y, B = texture(uVel, vUv - vec2(0., uTx.y)).x, T = texture(uVel, vUv + vec2(0., uTx.y)).x; o = vec4(.5 * (R - L - T + B), 0., 0., 1.); }`;
  F.force = HEAD + SRC + `
in vec2 vUv; uniform sampler2D uVel, uCurl, uF, uS; uniform vec2 uTx, uN; uniform float uDt, uVort, uFlot, uLourd, uSol, uT, uTurb;
uniform vec4 uHotte; uniform float uAsp;
out vec4 o;
void main(){
  vec2 v = texture(uVel, vUv).xy;
  vec2 cell = vec2(vUv.x * uN.x, (1. - vUv.y) * uN.y);
  float heat = texture(uF, vUv).r; vec4 S = texture(uS, vUv);
  // poussée : la chaleur monte ; la fumée froide et dense (brouillard, gaz lourds) descend
  v.y += (heat * uFlot - S.a * uLourd * step(heat, .05)) * uDt;
  // confinement de la vorticité
  float L = abs(texture(uCurl, vUv - vec2(uTx.x, 0.)).x), R = abs(texture(uCurl, vUv + vec2(uTx.x, 0.)).x);
  float B = abs(texture(uCurl, vUv - vec2(0., uTx.y)).x), T = abs(texture(uCurl, vUv + vec2(0., uTx.y)).x), C = texture(uCurl, vUv).x;
  vec2 n = vec2(R - L, T - B); n /= length(n) + 1e-5;
  v += uVort * vec2(n.y, -n.x) * C * uDt * (.3 + min(heat, 2.));
  // turbulence douce dans les panaches
  float a = 6.2832 * vnoise(cell * .09 + vec2(0., -uT * .6));
  v += uTurb * vec2(cos(a), sin(a)) * min(heat + S.a, 1.5) * uDt;
  for (int i = 0; i < 16; i++){
    if (i >= uNS) break;
    vec2 d = cell - uSA[i].xy; float r = uSA[i].z; float w = exp(-dot(d, d) / (r * r));
    float sorte = uSA[i].w;
    if (sorte > 2.5 && sorte < 3.5){ float dl = length(d) + 1e-3; v += vec2(d.x, -d.y) / dl * uSB[i].x * w * uDt * 60. * smoothstep(0., r * .3, dl); }
    else v = mix(v, vec2(uSB[i].x, -uSB[i].y), clamp(w * uDt * 8., 0., 1.) * step(.01, length(uSB[i].xy)));
  }
  // hotte : aspiration vers le haut dans son rectangle, appel d'air en dessous
  if (uAsp > 0.){
    vec2 hc = vec2(uHotte.x + uHotte.z * .5, uHotte.y + uHotte.w * .5);
    vec2 dd = (cell - hc) / (uHotte.zw * .5 + 1.);
    float dedans = smoothstep(1.3, .7, max(abs(dd.x), abs(dd.y)));
    v += vec2(-dd.x * 6., 30.) * uAsp * dedans * uDt * 4.;
    float sous = smoothstep(2.2, 1., abs(dd.x)) * smoothstep(5., 1., dd.y) * step(1., dd.y);
    v += vec2(-dd.x * 3., 12.) * uAsp * sous * uDt * 3.;
  }
  v *= .999;
  if (cell.y > uSol){ v.y = max(v.y, 0.) * .2; v.x *= .97; }   // le plan de travail : on ne passe pas dessous
  o = vec4(v, 0., 1.);
}`;
  F.div = HEAD + `
in vec2 vUv; uniform sampler2D uVel; uniform vec2 uTx; out vec4 o;
void main(){ float L = texture(uVel, vUv - vec2(uTx.x, 0.)).x, R = texture(uVel, vUv + vec2(uTx.x, 0.)).x, B = texture(uVel, vUv - vec2(0., uTx.y)).y, T = texture(uVel, vUv + vec2(0., uTx.y)).y;
  if (vUv.x - uTx.x < 0.) L = -texture(uVel, vUv).x; if (vUv.x + uTx.x > 1.) R = -texture(uVel, vUv).x; if (vUv.y - uTx.y < 0.) B = -texture(uVel, vUv).y;
  o = vec4(.5 * (R - L + T - B), 0., 0., 1.); }`;
  F.jacobi = HEAD + `
in vec2 vUv; uniform sampler2D uP, uD; uniform vec2 uTx; out vec4 o;
void main(){ float L = texture(uP, vUv - vec2(uTx.x, 0.)).x, R = texture(uP, vUv + vec2(uTx.x, 0.)).x, B = texture(uP, vUv - vec2(0., uTx.y)).x, T = texture(uP, vUv + vec2(0., uTx.y)).x;
  o = vec4((L + R + B + T - texture(uD, vUv).x) * .25, 0., 0., 1.); }`;
  F.grad = HEAD + `
in vec2 vUv; uniform sampler2D uP, uVel; uniform vec2 uTx; out vec4 o;
void main(){ float L = texture(uP, vUv - vec2(uTx.x, 0.)).x, R = texture(uP, vUv + vec2(uTx.x, 0.)).x, B = texture(uP, vUv - vec2(0., uTx.y)).x, T = texture(uP, vUv + vec2(0., uTx.y)).x;
  o = vec4(texture(uVel, vUv).xy - .5 * vec2(R - L, T - B), 0., 1.); }`;

  var BSPLINE = `
vec4 bspline(sampler2D t, vec2 uv, vec2 n){
  vec2 p = uv * n - .5, f = fract(p), i = p - f; vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - 3. * f + 3. * f2 - f3) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w2 = (1. + 3. * f + 3. * f2 - 3. * f3) / 6., w3 = f3 / 6.;
  vec2 s0 = w0 + w1, s1 = w2 + w3; vec2 t0 = (i - .5 + w1 / s0) / n, t1 = (i + 1.5 + w3 / s1) / n;
  return s0.y * (s0.x * texture(t, vec2(t0.x, t0.y)) + s1.x * texture(t, vec2(t1.x, t0.y))) + s1.y * (s0.x * texture(t, vec2(t0.x, t1.y)) + s1.x * texture(t, vec2(t1.x, t1.y)));
}
`;
  // composition des fumées et des flammes dans la scène (alpha prémultiplié)
  F.fumee = HEAD + ECL + BSPLINE + `
in vec2 vUv; uniform sampler2D uS, uF, uC, uCN; uniform vec2 uN; uniform float uT, uFlam, uSm;
out vec4 o;
void main(){
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  vec4 S0 = texture(uS, vUv), F0 = texture(uF, vUv);
  if (S0.a < .002 && F0.r < .015 && F0.g < .01) discard;   // rien ici : on épargne le bruit
  vec4 S = bspline(uS, vUv, uN); vec4 Fh = bspline(uF, vUv, uN); vec4 C = bspline(uC, vUv, uN);
  // détail sous la maille : des volutes (bruit déformé par la vitesse du panache), bords rongés
  vec2 wv = vec2(fbm(px * .02 + vec2(uT * .15, 0.)), fbm(px * .02 + vec2(3.1, -uT * .2))) - .5;
  float det = .35 + 1.3 * fbm(px * .05 + wv * 6. + vec2(0., uT * .5));
  float den = max(S.a, 0.);
  den *= mix(det, 1., smoothstep(2.5, 7., den));   // le cœur dense reste plein, les bords s'effilochent
  float al = (1. - exp(-den * 1.8)) * uSm;
  vec3 alb = S.a > 1e-4 ? clamp(S.rgb / S.a, 0., 1.) : vec3(.7);
  vec3 L = eclairage(px);
  float heat = max(Fh.r, 0.), fuel = max(Fh.g, 0.);
  // ombre propre : la lumière vient d'en haut, le dessous du nuage est plus sombre
  float dh = texture(uS, vUv + vec2(0., 2.5 / uN.y)).a - texture(uS, vUv - vec2(0., 2.5 / uN.y)).a;
  float om = clamp(.85 - dh * .25, .5, 1.1) * (1. - .3 * smoothstep(2., 8., den));
  // la fumée est éclairée par la flamme qu'elle contient
  vec3 col = alb * (L * om + vec3(1., .45, .15) * min(heat, 2.) * .3) * al;
  // flamme : corps noir selon la chaleur, ou couleur des sels / flamme bleue
  float fn = fbm(px * .03 + wv * 9. - vec2(0., uT * 1.6));
  float fl = smoothstep(.3, 1.6, heat) * (.12 + min(fuel * 2.5, 1.)) * (.2 + 1.6 * smoothstep(.3, .78, fn));   // langues de feu, pas un aplat
  vec4 cn = texture(uCN, vec2(clamp(min(heat, 2.6) * .33, 0., 1.), .5));
  float part = clamp(C.a * 1.5, 0., 1.);
  vec3 sc = C.a > 1e-4 ? C.rgb / C.a : vec3(0.);
  vec3 em = mix(cn.rgb * min(cn.a, 2.5) * 1.6, sc * 2.2, part) * fl * uFlam;
  o = vec4(col + em, al);
}`;
  // flamme du bec Bunsen (procédurale) : cône intérieur, enveloppe, flamme jaune éclairante si l'air est fermé
  F.bec = HEAD + `
in vec2 vImg; in vec2 vPx; uniform float uT, uGaz, uAir, uH, uW; uniform vec3 uSel; uniform float uSelK; uniform sampler2D uCN;
out vec4 o;
void main(){
  vec2 p = vImg;            // x : -1..1 largeur, y : 0 (buse) .. 1 (haut)
  float y = p.y, x = p.x;
  float tr = fbm(vec2(x * 2.5, y * 3. - uT * 5.)) - .5;
  float flick = .9 + .1 * sin(uT * 23. + y * 9.);
  // flamme bleue (air ouvert) : cône intérieur net, enveloppe pâle
  float wOut = (.38 + .2 * y) * (1. - smoothstep(.55, 1., y)) * (1. + .2 * tr);
  float dOut = abs(x + tr * .25 * y) / max(wOut, .01);
  float env = smoothstep(1., .6, dOut) * smoothstep(0., .04, y) * smoothstep(1.0, .55, y + tr * .2);
  float hc = .38 * (.6 + .4 * uAir);
  float wIn = .24 * (1. - y / hc);
  float cone = smoothstep(1., .75, abs(x) / max(wIn, .005)) * step(y, hc) * smoothstep(0., .03, y);
  float coneBord = cone * smoothstep(.55, .95, abs(x) / max(wIn, .005));
  vec3 bleu = vec3(.15, .35, 1.) * env * .9 + vec3(.25, .9, 1.2) * coneBord * 3. + vec3(.1, .3, .9) * cone * .6;
  // flamme jaune (air fermé) : haute, molle, éclairante (suie à ~1 400 K)
  float yy = y * .75;
  float wJ = (.42 + .1 * sin(yy * 6. - uT * 3.)) * (1. - smoothstep(.3, 1., yy)) * (1. + .35 * tr);
  float dJ = abs(x + tr * .5 * yy) / max(wJ, .01);
  float jaune = smoothstep(1., .45, dJ) * smoothstep(0., .08, yy) * smoothstep(1., .5, yy + tr * .3);
  vec4 cn = texture(uCN, vec2(.42 + .15 * (1. - yy), .5));
  vec3 J = cn.rgb * cn.a * jaune * 2.6 + vec3(.1, .2, .8) * smoothstep(.15, 0., yy) * jaune;
  float sk = min(uSelK, 1.);
  bleu = bleu * (1. - .8 * sk) + vec3(.25, .9, 1.2) * coneBord * 2. * sk;   // le sel domine l'enveloppe, le cône reste
  vec3 col = mix(J, bleu, uAir) * uGaz * flick;
  // sel : l'enveloppe prend la couleur des raies
  col += uSel * uSelK * env * 3.4 * uGaz * (1. - .6 * cone) * (.8 + .4 * fbm(vec2(x * 4., y * 6. - uT * 7.)));
  o = vec4(col, 0.);
}`;

  /* ---------- particules (instances) ---------- */
  // instance : a = x, y, taille, sorte ; b = vx, vy (étirement px), rotation, vie ; c = couleur rgb, intensité
  F.VS_PART = '#version 300 es\nlayout(location=0) in vec4 aA; layout(location=1) in vec4 aB; layout(location=2) in vec4 aC;\n' +
    'uniform vec2 uRes; out vec2 vQ; out vec4 vC; flat out float vSorte; out float vLen; out float vVie; out vec2 vPx;\n' +
    'void main(){ vec2 q = vec2(gl_VertexID == 1 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : -1., gl_VertexID == 2 || gl_VertexID == 3 || gl_VertexID == 5 ? 1. : -1.);\n' +
    '  float s = aA.z, so = aA.w; vec2 st = aB.xy; float L = length(st); vec2 dir = L > 1e-3 ? st / L : vec2(cos(aB.z), sin(aB.z)); vec2 nor = vec2(-dir.y, dir.x);\n' +
    '  float hl = s + .5 * L; vec2 p = aA.xy + dir * q.x * hl + nor * q.y * s;\n' +
    '  vQ = vec2(q.x * hl, q.y * s); vLen = .5 * L; vC = aC; vSorte = so; vVie = aB.w; vPx = p;\n' +
    '  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); }';
  F.VS_PART = F.VS_PART.replace('out vec2 vPx;', 'out vec2 vPx; out float vR;').replace('vPx = p;', 'vPx = p; vR = s;');
  F.part = HEAD + ECL + `
in vec2 vQ; in vec4 vC; flat in float vSorte; in float vLen; in float vVie; in vec2 vPx; in float vR;
out vec4 o;
void main(){
  int so = int(vSorte + .5);
  vec2 q = vQ; float dx = max(abs(q.x) - vLen, 0.); float d = length(vec2(dx, q.y)) / vR;   // 0 au cœur, 1 au bord
  if (so == 6) d = length(vec2(q.x / (vLen + vR), q.y / vR));
  if (d > 1.) discard;
  if (so == 0){ // étincelle : profil gaussien ramené à zéro au bord, l'énergie s'étale sur la traînée
    float g = (exp(-d * d * 5.) - exp(-5.)) / (1. - exp(-5.));
    float k = vR / (vR + vLen);
    o = vec4(vC.rgb * vC.a * g * k * 1.6, 0.); return;
  }
  if (so == 1){ // bulle : bord sombre, reflet, cœur clair
    float rim = smoothstep(.62, .95, d) * (1. - smoothstep(.95, 1., d));
    vec2 hp = vQ / vR - vec2(-.35, -.35); float hi = exp(-dot(hp, hp) * 18.);
    vec3 L = eclairage(vPx);
    vec3 c = L * (vC.rgb * .25 * rim + hi * 1.2) + vec3(.02) * rim;
    float a = clamp(rim * .55 + hi * .6, 0., 1.) * vC.a;
    o = vec4(c * vC.a, a); return;
  }
  if (so == 2){ // gouttelette : sphère de liquide
    vec3 L = eclairage(vPx);
    float z = sqrt(max(1. - d * d, 0.));
    vec2 hp = vQ / vR - vec2(-.4, -.45); float hi = exp(-dot(hp, hp) * 14.);
    vec3 c = vC.rgb * L * (.45 + .55 * z) + L * hi * .9;
    float a = smoothstep(1., .8, d) * vC.a;
    o = vec4(c * a, a); return;
  }
  if (so == 3){ // éclat de verre ou débris : facette qui scintille
    vec3 L = eclairage(vPx);
    float f = smoothstep(1., .7, d);
    float gl = pow(max(sin(vVie * 30. + vPx.x * .1), 0.), 8.);
    vec3 c = vC.rgb * L * .7 + L * gl * 1.5;
    o = vec4(c * f * vC.a, f * vC.a * .9); return;
  }
  if (so == 4){ // lueur ronde (perle de métal, cœur d'arc)
    float g = exp(-d * d * 4.) ;
    o = vec4(vC.rgb * vC.a * g, 0.); return;
  }
  if (so == 5){ // bouchon, morceau opaque
    vec3 L = eclairage(vPx);
    float f = smoothstep(1., .85, d);
    o = vec4(vC.rgb * L * (.6 + .4 * (1. - d)) * f, f); return;
  }
  if (so == 7){ // suie : tache sombre irrégulière (vC.r : graine)
    float n = fbm(vQ / vR * 2.2 + vC.r) ;
    float f = smoothstep(1., .2, d) * smoothstep(.35, .75, n + .35 * (1. - d));
    o = vec4(vec3(.015, .012, .01) * f * vC.a, f * vC.a); return;
  }
  // 6 : flaque (ellipse aplatie) — un film mince : à peine teinté, un liseré qui brille au bord
  vec3 L = eclairage(vPx);
  float f = smoothstep(1., .9, d);
  float bord = smoothstep(.7, .97, d) * f;
  float hi = exp(-pow(abs(vQ.y / vR + .55), 2.) * 30.) * .6;
  o = vec4((vC.rgb * L * .35 + L * (hi + bord * .35)) * f * vC.a, f * vC.a * (.3 + .3 * bord));
}`;

  // filet de liquide : ruban dont la coordonnée transverse donne la normale du cylindre
  F.VS_FILET = '#version 300 es\nlayout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform vec2 uRes; out float vX; out vec4 vC; out vec2 vPx;\n' +
    'void main(){ vX = aP.z; vC = aC; vPx = aP.xy; gl_Position = vec4(aP.x / uRes.x * 2. - 1., 1. - aP.y / uRes.y * 2., 0., 1.); }';
  F.filet = HEAD + ECL + `
in float vX; in vec4 vC; in vec2 vPx; uniform sampler2D uDec; uniform vec4 uDR, uDUV; uniform float uHasDec, uT;
out vec4 o;
void main(){
  float x = vX, z = sqrt(max(1. - x * x, 0.));
  vec3 L = eclairage(vPx);
  vec3 bg = vec3(.6);
  if (uHasDec > .5){ vec2 q = (vPx + vec2(-x * 6., 0.) - uDR.xy) / uDR.zw; bg = texture(uDec, uDUV.xy + clamp(q, 0., 1.) * uDUV.zw).rgb * L; }
  vec3 Tr = exp(-vC.rgb * (.6 + 2.6 * z) * vC.a);   // vC.rgb : absorbance/cm ; vC.a : épaisseur en cm
  float hi = exp(-pow(abs((x + .35) * 5.), 2.)) * .8 + exp(-pow(abs((x - .6) * 7.), 2.)) * .2;
  float ond = .9 + .1 * sin(vPx.y * .6 - uT * 40.);
  vec3 c = bg * Tr * ond + L * hi;
  float a = smoothstep(1., .8, abs(x));
  o = vec4(c * a, a);
}`;

  // mousse : dépôt des bulles en gaussiennes, puis surface lissée, éclairée, piquée de petites bulles
  F.VS_MSPLAT = '#version 300 es\nlayout(location=0) in vec4 aA; layout(location=1) in vec4 aC; uniform vec2 uRes; uniform float uK; out vec2 vQ; out vec4 vC;\n' +
    'void main(){ vec2 q = vec2(gl_VertexID == 1 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : -1., gl_VertexID == 2 || gl_VertexID == 3 || gl_VertexID == 5 ? 1. : -1.);\n' +
    '  vec2 p = aA.xy + q * aA.z * 2.6; vQ = q * 2.6; vC = aC; gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); }';
  F.msplat = HEAD + `
in vec2 vQ; in vec4 vC; out vec4 o;
void main(){ float d2 = dot(vQ, vQ); float w = exp(-d2 * 0.9) * step(d2, 6.7) * vC.a; o = vec4(vC.rgb * w, w); }`;
  F.mousse = HEAD + ECL + `
in vec2 vUv; uniform sampler2D uM; uniform vec2 uTx; uniform float uT, uSeuil;
out vec4 o;
float cell(vec2 p){ vec2 i = floor(p), f = fract(p); float m = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 r = g + vec2(alea(i + g), alea(i + g + 3.1)) - f; m = min(m, dot(r, r)); } return sqrt(m); }
void main(){
  vec4 m = texture(uM, vUv);
  float f = m.a;
  if (f < uSeuil * .8) discard;
  float a = smoothstep(uSeuil * .9, uSeuil * 1.1, f);
  vec2 t2 = uTx * 1.5;
  float l = texture(uM, vUv - vec2(t2.x, 0.)).a, r = texture(uM, vUv + vec2(t2.x, 0.)).a, b = texture(uM, vUv - vec2(0., t2.y)).a, t = texture(uM, vUv + vec2(0., t2.y)).a;
  // occlusion : la mousse est plus sombre dans les creux (champ local plus faible que le champ large)
  vec2 t3 = uTx * 7.;
  float lw = (texture(uM, vUv - vec2(t3.x, 0.)).a + texture(uM, vUv + vec2(t3.x, 0.)).a + texture(uM, vUv - vec2(0., t3.y)).a + texture(uM, vUv + vec2(0., t3.y)).a) * .25;
  float ao = clamp(1. - (lw - f) / max(f, .3) * .9, .5, 1.);
  float bord = 1. - smoothstep(uSeuil, uSeuil * 1.8, f);
  vec3 n = normalize(vec3((l - r) / max(f, .3) * 1.2, (b - t) / max(f, .3) * 1.2, .6 - bord * .25));
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  vec3 L = eclairage(px);
  vec3 alb = m.rgb / max(m.a, 1e-4);
  vec3 ld = normalize(vec3(-.3, .75, .6));
  float dif = .32 + .68 * max(dot(n, ld), 0.);
  float sss = .18 * bord;
  float c1 = cell(px * .3), c2 = cell(px * .8 + 11.);
  float bul = .93 + .07 * smoothstep(.05, .45, c1) - .1 * (1. - smoothstep(.0, .12, c2));
  float spec = pow(max(dot(reflect(-ld, n), vec3(0., 0., 1.)), 0.), 30.) * .3 * smoothstep(.12, .0, c2 - .05);
  float mouille = pow(max(dot(reflect(-ld, n), vec3(0., 0., 1.)), 0.), 70.) * .55;   // reflet humide
  vec3 col = alb * L * (dif * bul * ao + sss) + L * (spec + mouille);
  o = vec4(col * a, a);
}`;

  // mousse continue : hauteur = union de sphères (mélange MAX), couleur = couloirs additifs ; puis surface éclairée
  F.VS_SPH = '#version 300 es\nlayout(location=0) in vec4 aA; layout(location=1) in vec4 aC; uniform vec2 uRes; out vec2 vQ; out float vR, vB;\n' +
    'void main(){ vec2 q = vec2(gl_VertexID == 1 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : -1., gl_VertexID == 2 || gl_VertexID == 3 || gl_VertexID == 5 ? 1. : -1.);\n' +
    '  vec2 p = aA.xy + q * aA.z; vQ = q; vR = aA.z; vB = aA.w; gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); }';
  F.sph = HEAD + 'in vec2 vQ; in float vR, vB; out vec4 o; void main(){ float d2 = dot(vQ, vQ); if (d2 > 1.) discard; float h = vB + vR * sqrt(1. - d2); o = vec4(h, 0., 0., h); }';
  F.mousse2 = HEAD + ECL + `
in vec2 vUv; uniform sampler2D uH, uC; uniform vec2 uTx; uniform float uT, uPx, uK;
out vec4 o;
float cell(vec2 p){ vec2 i = floor(p), f = fract(p); float m = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 r = g + vec2(alea(i + g), alea(i + g + 3.1)) - f; m = min(m, dot(r, r)); } return sqrt(m); }
float H(vec2 d){ return texture(uH, vUv + d * uTx).r; }
void main(){
  float h = H(vec2(0.));
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  // bord : couverture moyennée sur neuf lectures (la hauteur d'une sphère part à la verticale : un seuil sur une seule lecture faisait des dents de scie)
  float cov = smoothstep(0., 2.5, h) * 2., large = 0., loin = 0.;
  if (h + H(vec2(1.3, 0.)) + H(vec2(-1.3, 0.)) + H(vec2(0., 1.3)) + H(vec2(0., -1.3)) <= 0.){   // le plus souvent rien ici : on épargne les vingt-quatre lectures qui suivent
    float a0 = .3 * smoothstep(0., 8., H(vec2(-2., 5.)) + H(vec2(0., 10.)) * .6) * step(.99, uK);
    if (a0 < .01) discard;
    o = vec4(0., 0., 0., a0); return;
  }
  for (int i = 0; i < 8; i++){ float a = 6.2832 * (float(i) + .5) / 8.; vec2 d = vec2(cos(a), sin(a)); cov += smoothstep(0., 2.5, H(d * 1.3)); large += H(d * 4.); loin += H(d * 11.); }
  cov *= .1; large *= .125; loin *= .125;
  vec3 L = eclairage(px);
  if (cov < .02){
    // ombre de contact : la mousse au-dessus assombrit ce qui est juste dessous
    float hs = H(vec2(-2., 5.)) + H(vec2(0., 10.)) * .6;
    float a = .3 * smoothstep(0., 8., hs);
    if (a < .01) discard;
    o = vec4(0., 0., 0., a) * step(.99, uK); return;
  }
  float a = smoothstep(.2, .7, cov) * uK;
  vec4 cc = texture(uC, vUv); vec3 alb = cc.a > 1e-4 ? cc.rgb / cc.a : vec3(.95);
  float noir = smoothstep(.09, .03, dot(alb, vec3(.33)));   // charbon (serpent de sucre) ou mousse de savon
  // normale : la surface (hauteur en px d'écran, uPx px par texel), plus des irrégularités plus fines que les bulles posées
  vec2 gr = vec2(H(vec2(-1., 0.)) - H(vec2(1., 0.)), H(vec2(0., -1.)) - H(vec2(0., 1.))) / (2. * uPx);
  gr /= 1. + length(gr) * .35;
  vec2 q = px * mix(.16, .13, noir); float f0 = fbm(q), e = .35;
  gr += vec2(f0 - fbm(q + vec2(e, 0.)), fbm(q + vec2(0., e)) - f0) / e * mix(.35, 1.5, noir);
  vec3 n = normalize(vec3(gr, 1.)), ld = normalize(vec3(-.35, .7, .62)), hv = normalize(ld + vec3(0., 0., 1.));
  // creux entre les boudins et entre les grappes de bulles : moins de lumière du ciel
  float ao = clamp(1. - (max(large - h, 0.) * .11 + max(loin - h, 0.) * .045) * smoothstep(3., 14., h), .25, 1.);   // pas au bord : le vide voisin n'est pas un creux
  float ndl = dot(n, ld), mince = 1. - smoothstep(1., 10., h);
  // mousse : diffusion large, ombres teintées par la matière (la lumière la traverse), bulles ouvertes de trois tailles
  float c1 = cell(px * .34 + f0 * 2.), c2 = cell(px * .95 + 7.), c3 = cell(px * .13 + 3.);
  float pores = .1 * (1. - smoothstep(.05, .3, c2)) + .13 * (1. - smoothstep(.04, .2, c1)) + .16 * (1. - smoothstep(.05, .16, c3));
  float levre = .1 * smoothstep(.16, .24, c1) * smoothstep(.36, .26, c1) + .09 * smoothstep(.13, .18, c3) * smoothstep(.25, .19, c3);
  float dif = .44 + .62 * clamp(ndl * .75 + .25, 0., 1.);
  vec3 ombre = mix(alb * alb * 1.05, alb, smoothstep(.45, 1., dif * ao));
  vec3 savon = ombre * L * (dif * ao * (1. - pores) + levre * dif + .16 * mince) + L * (pow(max(dot(n, hv), 0.), 26.) * .1 + step(.93, 1. - c2) * .16 * max(ndl, 0.)) * ao;
  // charbon : noir, poreux, crevassé ; seules les arêtes vitrifiées accrochent la lumière
  float crete = 1. - abs(2. * fbm(px * .11 + 4.) - 1.), trou = 1. - smoothstep(.1, .34, cell(px * .2 + f0 * 3.));
  float gl = pow(max(dot(n, hv), 0.), 18.) * .3 + pow(max(dot(n, hv), 0.), 60.) * .35 * smoothstep(.5, .9, crete);
  vec3 charbon = L * (vec3(.017, .016, .018) + vec3(.05, .046, .046) * max(ndl, 0.) * crete + vec3(.9, .95, 1.) * gl * .42 + vec3(.05, .055, .07) * pow(1. - n.z, 2.)) * ao * (1. - .85 * trou);
  o = vec4(mix(savon, charbon, noir) * a, a);
}`;

  /* ---------- halo et tirage ---------- */
  F.bas = HEAD + `
in vec2 vUv; uniform sampler2D uSrc; uniform vec2 uTx; uniform float uPremier, uSeuil;
out vec4 o;
vec3 pre(vec3 c){ if (uPremier < .5) return c; float l = max(c.r, max(c.g, c.b)); float k = max(l - uSeuil, 0.); k = k * k / (l * .5 + k + 1e-4); return c * k / max(l, 1e-4); }
float kar(vec3 c){ return 1. / (1. + max(c.r, max(c.g, c.b))); }
void main(){
  vec2 t = uTx;
  vec3 A = texture(uSrc, vUv + t * vec2(-2, -2)).rgb, B = texture(uSrc, vUv + t * vec2(0, -2)).rgb, C = texture(uSrc, vUv + t * vec2(2, -2)).rgb;
  vec3 D = texture(uSrc, vUv + t * vec2(-1, -1)).rgb, E = texture(uSrc, vUv + t * vec2(1, -1)).rgb, Fc = texture(uSrc, vUv + t * vec2(-2, 0)).rgb;
  vec3 G = texture(uSrc, vUv).rgb, H = texture(uSrc, vUv + t * vec2(2, 0)).rgb, I = texture(uSrc, vUv + t * vec2(-1, 1)).rgb;
  vec3 J = texture(uSrc, vUv + t * vec2(1, 1)).rgb, K = texture(uSrc, vUv + t * vec2(-2, 2)).rgb, L = texture(uSrc, vUv + t * vec2(0, 2)).rgb, M = texture(uSrc, vUv + t * vec2(2, 2)).rgb;
  A = pre(A); B = pre(B); C = pre(C); D = pre(D); E = pre(E); Fc = pre(Fc); G = pre(G); H = pre(H); I = pre(I); J = pre(J); K = pre(K); L = pre(L); M = pre(M);
  vec3 r;
  if (uPremier > .5){
    vec3 g0 = (D + E + I + J) * .25, g1 = (A + B + Fc + G) * .25, g2 = (B + C + G + H) * .25, g3 = (Fc + G + K + L) * .25, g4 = (G + H + L + M) * .25;
    float w0 = kar(g0) * .5, w1 = kar(g1) * .125, w2 = kar(g2) * .125, w3 = kar(g3) * .125, w4 = kar(g4) * .125;
    r = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  } else r = (D + E + I + J) * .125 + (A + C + K + M) * .03125 + (B + Fc + H + L) * .0625 + G * .125;
  o = vec4(r, 1.);
}`;
  F.haut = HEAD + `
in vec2 vUv; uniform sampler2D uSrc, uBas; uniform vec2 uTx; uniform float uK;
out vec4 o;
void main(){
  vec2 t = uTx;
  vec3 s = texture(uSrc, vUv).rgb * 4. + (texture(uSrc, vUv + vec2(t.x, 0.)).rgb + texture(uSrc, vUv - vec2(t.x, 0.)).rgb + texture(uSrc, vUv + vec2(0., t.y)).rgb + texture(uSrc, vUv - vec2(0., t.y)).rgb) * 2.
    + texture(uSrc, vUv + t).rgb + texture(uSrc, vUv - t).rgb + texture(uSrc, vUv + vec2(t.x, -t.y)).rgb + texture(uSrc, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(texture(uBas, vUv).rgb + s / 16. * uK, 1.);
}`;
  F.final = HEAD + `
in vec2 vUv; uniform sampler2D uScene, uHalo, uChal; uniform float uHaloK, uNoir, uFlash, uOpaque, uT, uChalK, uExpo;
uniform int uNO; uniform vec4 uOnde[4]; uniform vec2 uRes; uniform vec3 uVign;
out vec4 o;
float epaule(float x){ float a = max(x - .8, 0.); return min(x, .8) + .2 * (1. - exp(-a / .2)); }
vec3 tirage(vec3 x){ // identité jusqu'à .8 (le décor de A garde son aspect), épaule douce au-delà, teinte gardée ; un éclat très fort blanchit un peu
  float m = max(x.r, max(x.g, x.b)); if (m <= .8) return x;
  float tm = epaule(m); vec3 c = x * (tm / m);
  return mix(c, vec3(tm), smoothstep(1.5, 9., m) * .55); }
void main(){
  vec2 uv = vUv; vec2 px = vec2(uv.x, 1. - uv.y) * uRes;
  // ondes de choc : un anneau qui déforme l'image
  for (int i = 0; i < 4; i++){ if (i >= uNO) break; vec2 d = px - uOnde[i].xy; float r = length(d); float x = (r - uOnde[i].z) / 14.;
    float k = uOnde[i].w * exp(-x * x) * x; uv -= d / max(r, 1.) * k * 18. / uRes * vec2(1., -1.); }
  // air chaud : réfraction par le gradient de chaleur
  if (uChalK > 0.){ float h = texture(uChal, uv).r; float hx = texture(uChal, uv + vec2(.006, 0.)).r - h, hy = texture(uChal, uv + vec2(0., .006)).r - h;
    uv += vec2(hx, hy) * uChalK * (.6 + .4 * sin(uT * 20. + px.y * .2)) * .012; }
  vec4 s = texture(uScene, uv);
  vec3 h = texture(uHalo, uv).rgb;
  vec3 c = (s.rgb + h * uHaloK) * uExpo + uFlash * vec3(1., .97, .92) * s.a;
  float a = s.a;
  if (uOpaque > .5){ vec2 v = vUv - .5; c *= mix(1., 1. - dot(v, v) * uVign.x, uVign.y); a = 1.; }
  c = tirage(c);
  c = pow(c, vec3(1. / 2.2));
  c += (alea(px + fract(uT) * 917.) - .5) / 255.;
  o = vec4(c, a);
}`;
  F.copie = HEAD + 'in vec2 vUv; uniform sampler2D uSrc; out vec4 o; void main(){ o = texture(uSrc, vUv); }';
  F.noir = HEAD + 'in vec2 vUv; uniform float uA; out vec4 o; void main(){ o = vec4(0., 0., 0., uA); }';

  LBFX._G = { HEAD: HEAD, ECL: ECL, VS_QUAD: VS_QUAD, F: F };
})();

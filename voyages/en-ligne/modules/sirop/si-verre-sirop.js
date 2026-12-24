/* La Lettre dans le sirop · ce qui rend le sirop visible : microbulles, reflets lents à la surface, repères de geste, filet de laiton du volet.
   Les bulles sont prises dans le sirop : chacune garde son départ (r, ψ) et suit exactement la même loi que l'encre, θ = ψ + phi · w(r).
   Toutes les passes se posent sur l'image finie (valeurs d'affichage). */
(function (SI) {
  'use strict';
  const TETE = '#version 300 es\nprecision highp float; precision highp int;\n';
  const VS_BULLE = TETE + `
in vec4 aB; uniform mat4 uVP; uniform vec4 uMode, uCen; uniform float uPhi, uK, uZL; out float vR; flat out float vG;      // uCen : centre, échelle px, distance ; uMode : loupe (qx, qy, demi-côté, demi-px)
void main(){
  float r = aB.x, t = aB.y + uPhi * uK * (1. / (r * r) - 1.); vec2 p = r * vec2(cos(t), sin(t)); float z = uZL - (uZL - aB.z) / 1.47;
  if (uMode.z > 0.){ gl_Position = vec4((p - uMode.xy) / uMode.z, 0., 1.); gl_PointSize = 2.3 * aB.w / uMode.z * uMode.w; }
  else { gl_Position = uVP * vec4(p + uCen.xy, z, 1.); gl_PointSize = 2.3 * aB.w * uCen.z * uCen.w / gl_Position.w; }
  vG = gl_PointSize; gl_PointSize = max(gl_PointSize, 2.); gl_Position.z = 0.;
}`;
  const FS_BULLE = TETE + `
flat in float vG; out vec4 o; uniform int uLum;
void main(){
  vec2 q = (gl_PointCoord * 2. - 1.) * vec2(1., -1.) * 1.12; float r = length(q), e = 2.4 / max(vG, 2.4), f = min(1., vG / 2.4); if (r > 1.12) discard;
  float dedans = 1. - smoothstep(1. - e, 1. + e * .4, r), anneau = smoothstep(.30, .90, r) * dedans;
  float ecl = exp(-dot(q - vec2(-.34, .42), q - vec2(-.34, .42)) * 26.), bas = smoothstep(.55, .86, r) * smoothstep(.25, .95, dot(q, vec2(.55, -.83))) * dedans;
  if (uLum == 1) o = vec4((vec3(.20, .16, .52) * anneau * (.25 + .75 * abs(q.x)) + vec3(.55, .55, .9) * ecl + vec3(.08, .24, .38) * bas) * f, 1.);
  else o = vec4(((uLum == 2 ? vec3(1., .94, .82) : vec3(1.)) * (ecl * .75 + bas * .30)) * f, 1. - (uLum == 2 ? .42 : .50) * anneau * f);
}`;
  const FS_NAPPE = TETE + `
in vec2 vUv; out vec4 o; uniform mat3 uLab; uniform float uT, uPhi; uniform int uLum;
float on(vec2 p){ return sin(p.x * 3.1 + uT * .31 + 1.3 * sin(p.y * 2.3 - uT * .19)) + sin(p.y * 4.3 - uT * .23 + 1.1 * sin(p.x * 3.7 + uT * .13)) * .7; }
void main(){
  vec3 h = uLab * vec3(vUv * 2. - 1., 1.); vec2 p = h.xy / h.z; float r = length(p); if (r < .405 || r > .995) discard;
  float bord = smoothstep(.405, .45, r) * (1. - smoothstep(.93, .995, r));
  float a = on(p), s = dot(p, vec2(.62, .78)) + .035 * a;                                              // la fenêtre de la pièce, à la surface d'un liquide presque immobile
  float b = exp(-pow(abs((s - .52) / .075), 2.)) * smoothstep(.70, .30, abs(dot(p, vec2(.78, -.62)) + .12)) + .55 * exp(-pow(abs((s - .345) / .022), 2.)) * smoothstep(.62, .25, abs(dot(p, vec2(.78, -.62)) + .12));
  float c = pow(1. - abs(sin(a * 1.7 + p.x * 2.6 - p.y * 1.9)), 7.);                                   // et des veines de densité, comme de l'eau sucrée qui se mêle
  vec3 t = uLum == 1 ? vec3(.055, .040, .16) : uLum == 2 ? vec3(.13, .12, .10) : vec3(.085);
  o = vec4(t * b * bord, 1. - (uLum == 1 ? 0. : .026) * c * bord);
}`;
  const FS_REPERE = TETE + `
in vec2 vUv; out vec4 o; uniform mat3 uLab; uniform vec4 uR; uniform float uNuit, uPxl;      // x, y, rayon, force
void main(){ vec3 h = uLab * vec3(vUv * 2. - 1., 1.); vec2 p = h.xy / h.z - uR.xy; float d = abs(length(p) - uR.z), w = max(.006, uPxl * 1.1);
  float a = (1. - smoothstep(w * .6, w * 1.6, d)) * uR.w, b = (1. - smoothstep(w * 1.6, w * 4., d)) * uR.w * .35; if (max(a, b) < .003) discard;
  o = vec4(mix(vec3(.62, .40, .12), vec3(.95, .75, .40), uNuit) * a, 1. - max(a, b)); }`;

  function creer(C, v) {
    const gl = C.gl; let P = {}, B = null; const K = SI.taylor.R1 ** 2 / (1 - SI.taylor.R1 ** 2), NB = 84;
    function monter() {
      P = { bulle: C.programme(VS_BULLE, FS_BULLE, 'bulles', ['aB']), nappe: C.programme(null, FS_NAPPE, 'nappe'), repere: C.programme(null, FS_REPERE, 'repère') };
      const A = SI.noyau.alea(1966), d = new Float32Array(NB * 4);
      for (let i = 0; i < NB; i++) { const r = Math.sqrt(0.19 + A() * 0.76), g = A(); d.set([r, A() * Math.PI * 2, 0.04 + A() * 0.23, 0.0028 + 0.0105 * g * g * g * g + 0.0016 * g], i * 4); }
      const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); B = { vao, b };
    }
    const LUMS = { blanc: 0, noir: 1, atelier: 2 }, poser = () => { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.SRC_ALPHA); };
    const S = {};
    S.bulles = (o) => {       // { lumiere, phis, loupe: [qx, qy, demi-côté, demi-px], cible, i }
      if (!P.bulle) return; C.versCible(o.cible || null); poser(); const cam = v.cam;
      C.utiliser(P.bulle, { uVP: cam.vp, uK: K, uZL: SI.verre.Z.liquide, uLum: LUMS[o.lumiere] || 0, uMode: o.loupe || [0, 0, 0, 0] }); gl.bindVertexArray(B.vao);
      v.centres.forEach((c, i) => { if (o.loupe && i !== (o.i || 0)) return; gl.uniform4f(P.bulle.u.uCen, c[0], c[1], cam.f, cam.D); gl.uniform1f(P.bulle.u.uPhi, o.phis[i]); gl.drawArrays(gl.POINTS, 0, NB); });
      gl.bindVertexArray(null); gl.disable(gl.BLEND);
    };
    S.nappe = (o) => { if (!P.nappe) return; C.versCible(null); poser(); v.centres.forEach((c, i) => { C.utiliser(P.nappe, { uLab: v.lab(SI.verre.Z.liquide, c), uT: o.t + i * 7, uPhi: o.phis[i], uLum: LUMS[o.lumiere] || 0 }); C.plein(); }); gl.disable(gl.BLEND); };
    S.repere = (o) => { if (!P.repere) return; C.versCible(null); poser(); C.utiliser(P.repere, { uLab: v.lab(null, o.centre), uR: [o.x, o.y, o.r, o.force], uNuit: o.lumiere === 'noir' ? 1 : 0, uPxl: 1 / v.cam.f }); C.plein(); gl.disable(gl.BLEND); };
    /* le bord du volet : un fil de laiton */
    S.filet = (px, y0, y1, lumiere) => { const e = Math.max(1, Math.round(v.cam.f / 170)), H = v.cam.h, bande = (x, l, c) => { gl.scissor(Math.round(x), Math.max(0, Math.round(H - y1)), l, Math.round(y1 - y0)); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); }, k = lumiere === 'noir' ? 0.5 : 1;
      C.versCible(null); gl.enable(gl.SCISSOR_TEST); bande(px - e, e, [0.80 * k, 0.60 * k, 0.32 * k]); bande(px, e, [0.98 * k, 0.86 * k, 0.60 * k]); bande(px + e, e, [0.36 * k, 0.24 * k, 0.12 * k]); gl.disable(gl.SCISSOR_TEST); };
    S.restaurerContexte = monter;
    S.detruire = () => { for (const k in P) C.liberer(P[k]); if (B) { gl.deleteBuffer(B.b); gl.deleteVertexArray(B.vao); } P = {}; };
    monter(); return S;
  }
  const programmes = () => [[VS_BULLE, FS_BULLE, 'bulles', ['aB']], [null, FS_NAPPE, 'nappe'], [null, FS_REPERE, 'repère']];
  SI.sirop = { programmes, creer };
})(window.SI);

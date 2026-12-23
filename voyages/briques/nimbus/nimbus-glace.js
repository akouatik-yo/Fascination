/* Nimbus — les cristaux du palais de givre (« GLACE »)
   De vrais prismes de glace hexagonaux (colonnes et plaques), calculés par pixel : le rayon de l'œil entre par une face, se réfracte (indice 1,31),
   rebondit au plus trois fois sur les faces (réflexion totale comprise) et ressort vers la nuit, la neige ou la lanterne ; trois couleurs, trois
   indices (la dispersion, exagérée environ deux fois). Les arêtes sont rabattues : c'est le petit biseau qui attrape la lumière.
   La plaque de glace photographiée (bulles, fêlures) donne le givre de surface. Dessiné dans l'émission de LUMIERE, donc avec son halo.
   const G = GLACE.creer(gl, image) ; LUM.glace((gl, w, h, r) => G.dessiner(gl, w, h, r, cristaux, { centre, t }))
   cristal : { x, y, z (px CSS autour de la lanterne, z vers l'œil), r (rayon), h (demi-hauteur), a, b, c (rotations) }. Écrit pour Voyages (GPL-3.0). */
'use strict';
const GLACE = (() => {
  const VS = `#version 300 es
in vec4 aP, aF, aR; uniform vec2 uRes, uC; uniform float uK; out vec2 vP; flat out vec4 vF, vPos; flat out mat3 vM;
void main(){ float B = length(vec2(aF.x, aF.y)) * 1.04; vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float pr = 1. + aP.z * aP.w; vP = k * B; vF = aF; vPos = aP;
  float ca = cos(aR.x), sa = sin(aR.x), cb = cos(aR.y), sb = sin(aR.y), cc = cos(aR.z), sc = sin(aR.z);
  vM = mat3(cc, sc, 0., -sc, cc, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cb, sb, 0., -sb, cb) * mat3(ca, 0., -sa, 0., 1., 0., sa, 0., ca);
  vec2 p = (uC + (aP.xy + vP) * pr * vec2(1., -1.)) * uK; gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); }`;
  const FS = `#version 300 es
precision highp float; in vec2 vP; flat in vec4 vF, vPos; flat in mat3 vM; uniform sampler2D uG; uniform float uT, uPx, uForce; out vec4 o;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// la nuit autour, vue par un cristal posé en vPos : ciel, neige bleutée en bas, la lanterne, la Lune basse et froide
vec3 dehors(vec3 d){
  vec3 c = mix(vec3(.010, .022, .060), vec3(.002, .005, .020), smoothstep(.1, .9, d.y));
  // droit derrière, on ne voit que le vrai ciel (la glace est claire) ; tout ce qui est dévié ramasse les lueurs du bord du ciel
  float dev = smoothstep(-.985, -.80, d.z); c *= dev; float cr = exp(-pow((d.y - .05) / .16, 2.)) * dev;
  c += mix(vec3(.11, .20, .36), vec3(.75, .36, .20), pow(clamp(d.x * .8 + .2, 0., 1.), 3.)) * cr * .62;   // le crépuscule fait le tour, chaud au couchant seulement
  c += vec3(.10, .17, .30) * smoothstep(-.12, -.30, d.y) * (.55 + .45 * d.x) * dev;                                                                             // la neige
  vec3 L = normalize(vec3(-vPos.xy, -vPos.z)); float a = max(dot(d, L), 0.), dl = length(vPos.xyz) / uForce;
  float pr = 1. / (.35 + dl * dl); c += vec3(1., .80, .52) * (pow(a, 60.) * 13. + pow(a, 9.) * 1.1) * pr;
  float m = max(dot(d, normalize(vec3(.62, .55, .56))), 0.); c += vec3(.72, .86, 1.) * (pow(m, 120.) * 9. + pow(m, 10.) * .35);
  float n = max(dot(d, normalize(vec3(-.75, .15, -.55))), 0.); c += vec3(.35, .55, .95) * pow(n, 14.) * .55;
  return c; }
const vec3 N3[3] = vec3[3](vec3(.8660254, 0., .5), vec3(0., 0., 1.), vec3(-.8660254, 0., .5));
// prisme : entre-t-on ? distances et faces d'entrée et de sortie ; e : écart à la deuxième face la plus proche (l'arête)
bool prisme(vec3 p, vec3 d, out float t0, out float t1, out vec3 n0, out vec3 n1, out float e0, out vec3 v0){
  float ap = vF.x * .8660254; t0 = -1e5; t1 = 1e5; n0 = n1 = v0 = vec3(0.); float t0b = -1e5; vec3 nb = vec3(0.);
  for (int i = 0; i < 4; i++){ vec3 n = i < 3 ? N3[i] : vec3(0., 1., 0.); float k = i < 3 ? ap : vF.y, a = dot(p, n), b = dot(d, n);
    if (abs(b) < 1e-4) b = b < 0. ? -1e-4 : 1e-4;
    float s = sign(b), u = (-s * k - a) / b, v = (s * k - a) / b;
    if (u > t0){ t0b = t0; nb = n0; t0 = u; n0 = -s * n; } else if (u > t0b){ t0b = u; nb = -s * n; }
    if (v < t1){ t1 = v; n1 = s * n; } }
  e0 = t0 - t0b; v0 = nb; return t1 > max(t0, 0.); }
float arete(vec3 q, vec3 n){ // distance à l'arête la plus proche de la face n
  float ap = vF.x * .8660254, e = 1e5; for (int i = 0; i < 4; i++){ vec3 m = i < 3 ? N3[i] : vec3(0., 1., 0.); if (abs(dot(m, n)) > .99) continue; e = min(e, (i < 3 ? ap : vF.y) - abs(dot(q, m))); } return e; }
void main(){
  mat3 I = transpose(vM); vec3 p = I * vec3(vP, 900.), d = I * vec3(0., 0., -1.); float t0, t1, e0; vec3 n0, n1, v0;
  prisme(p, d, t0, t1, n0, n1, e0, v0); float corde = t1 - t0, al; { vec3 a = vM * n0, b = vM * n1; vec2 gc = b.xy / (abs(b.z) < 1e-4 ? -1e-4 : b.z) - a.xy / (abs(a.z) < 1e-4 ? 1e-4 : a.z); al = clamp(corde / max(length(gc) * uPx * 1.4, 1e-3) + .5, 0., 1.); }   // la corde change de signe à la silhouette : bord lissé
  if (al <= 0.) discard;
  vec3 q = p + d * t0; float ar = arete(q, n0), bis = vF.x * .055, px = uPx * 1.2;
  // le biseau : près d'une arête, la normale bascule vers la face voisine
  vec3 n = normalize(mix(n0, n0 + v0 * .9, smoothstep(bis, bis * .35, ar)));
  // givre de surface : la photo de la plaque, posée à plat sur chaque face
  vec3 u = abs(n0.y) > .5 ? vec3(1., 0., 0.) : vec3(-n0.z, 0., n0.x), w = abs(n0.y) > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
  vec2 g = vec2(dot(q, u), dot(q, w)) / vF.x; vec3 tx = texture(uG, abs(n0.y) > .5 ? g * .43 + .5 : fract(vec2(g.x * .32 + .5, g.y * .22 + .5 + vF.z))).rgb; float gv = dot(tx, vec3(.33));
  // marques de croissance : gradins hexagonaux sur les bases (les vraies colonnes sont creusées en trémie), stries sur les flancs
  if (abs(n0.y) > .5){ float rr = ar / vF.x, st = sin(rr * 34. + vF.z * 9.); n += v0 * st * .11 * smoothstep(.06, .16, rr) * smoothstep(.95, .3, rr); }
  else n += w * (sin(q.y / vF.x * 21. + vF.z * 40.) * .5 + sin(q.y / vF.x * 53.)) * .022;
  n = normalize(n + (gv - .3) * .30 * u + (h1(floor(g * 70.)) - .5) * .012 * w);
  float cv = max(dot(-d, n), 0.), F = .018 + .982 * pow(1. - cv, 5.); vec3 c = vM * reflect(d, n); vec3 col = dehors(c) * F * 1.6;
  float ch = 0.;
  for (int k = 0; k < 3; k++){
    float ior = 1.295 + .016 * float(k); vec3 r = refract(d, n, 1. / ior), a = q - n0 * .01; float T = 1. - F, s = 0.;
    for (int j = 0; j < 4; j++){
      float ta, tb, e; vec3 na, nb, vv; prisme(a, r, ta, tb, na, nb, e, vv); vec3 b = a + r * tb; ch += tb * T;
      float bi = smoothstep(bis, bis * .3, arete(b, nb)); vec3 nn = normalize(nb + (h1(floor(b.xz * .5) + float(j)) - .5) * .008);
      vec3 ou = refract(r, -nn, ior); float ci = max(dot(r, nn), 0.), f = dot(ou, ou) < .01 ? 1. : .018 + .982 * pow(1. - sqrt(max(0., 1. - ior * ior * (1. - ci * ci))), 5.);
      if (f < .999) s += T * (1. - f) * (dehors(vM * ou)[k] * (1. + bi * .8) + bi * .05);
      T *= f; if (T < .03) break; r = reflect(r, nn); a = b - nb * .01; }
    s += T * .03; col[k] += s; }
  // la matière : un lait léger dans l'épaisseur (bulles), éclairé par la lanterne ; plus dense près du givre
  float dl = length(vPos.xyz) / uForce, lam = .5 + .5 * dot(vM * n0, normalize(vec3(-vPos.xy, -vPos.z)));
  vec3 lum = vec3(1., .83, .60) * (1. / (.5 + dl * dl)) * .55 * lam + vec3(.20, .33, .60) * .22;
  col += lum * (1. - exp(-ch / 3. / vF.x * .05)) + lum * pow(gv, 1.8) * .95;
  // le fil des arêtes, fin et irrégulier
  float fil = smoothstep(bis * .55 + px, bis * .2, ar) * (.45 + .75 * gv); col += mix(vec3(.55, .74, 1.), vec3(1., .85, .62), lam * .6) * fil * (.20 + .5 / (.6 + dl * dl));
  o = vec4(max(col, 0.) * vF.w * al, al * .80);   // la glace cache en partie ce qui est derrière elle
 }`;
  function creer(gl, image) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error('GLACE : ' + gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
    ['aP', 'aF', 'aR'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('GLACE : ' + gl.getProgramInfoLog(p));
    const U = {}; for (const n of ['uRes', 'uC', 'uK', 'uG', 'uT', 'uPx', 'uForce']) U[n] = gl.getUniformLocation(p, n);
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), don = new Float32Array(12 * 24); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, don.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([60, 64, 70, 255]));
    gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return {
      dessiner(gl, w, h, k, cristaux, r) {
        const n = Math.min(24, cristaux.length);
        for (let i = 0; i < n; i++) { const q = cristaux[i]; don.set([q.x, q.y, q.z, 1 / (r.force * 5), q.r, q.h, q.g || 0, q.e == null ? 1 : q.e, q.a, q.b, q.c, 0], i * 12); }
        gl.useProgram(p); gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uC, r.centre[0], r.centre[1]); gl.uniform1f(U.uK, k); gl.uniform1f(U.uT, r.t); gl.uniform1f(U.uPx, 1 / k); gl.uniform1f(U.uForce, r.force);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uG, 0);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, don, 0, n * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(null);
      },
    };
  }
  return { creer };
})();

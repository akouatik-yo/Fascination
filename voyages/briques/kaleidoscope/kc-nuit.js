/* La Cathédrale de poche · la lanterne des voûtes et la Nuit des verriers.
   La géométrie de la nef (KC.nef.geo) est rendue ici avec une autre lumière : clair de lune, et une lanterne posée au sol
   qui projette en direct l'oculaire (ou le bain, ou une mer de cobalt) sur les surfaces réelles, avec leur ombre (carte
   de profondeur vue depuis la lampe), le grain de la pierre et le faisceau dans l'air. La Nuit : cinq mouvements (10 min)
   décrits comme des fonctions du temps, donc accessibles directement ; on peut suspendre, prendre la main, revenir.
   Pose KC.nuit ; prend la main sur la nef, par un calque, pour l'espace « lanterne » et pendant la Nuit. */
(function () {
  'use strict';
  const KC = window.KC;
  const d = document;
  const TAU = Math.PI * 2, DEG = Math.PI / 180;

  /* ───────────── petits outils ───────────── */
  const lerp = (a, b, t) => a + (b - a) * t;
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ss = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nz = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mele = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t));
  /* courbe à points clés [[t, v], …], adoucie */
  function kf(t, l) {
    if (t <= l[0][0]) return l[0][1];
    for (let i = 1; i < l.length; i++) if (t < l[i][0]) return mele(l[i - 1][1], l[i][1], ss(l[i - 1][0], l[i][0], t));
    return l[l.length - 1][1];
  }
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
    return o;
  }
  function perspective(fy, asp, n, f) {
    const t = 1 / Math.tan(fy / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f);
    return m;
  }
  function baseVue(pos, cible, roulis) {
    const F = nz(sub(cible, pos));
    let R = cr(F, Math.abs(F[1]) > 0.995 ? [0, 0, -1] : [0, 1, 0]); R = nz(R);
    let U = cr(R, F);
    if (roulis) { const c = Math.cos(roulis), s = Math.sin(roulis), r = R, u = U; R = [0, 1, 2].map((i) => c * r[i] + s * u[i]); U = [0, 1, 2].map((i) => c * u[i] - s * r[i]); }
    return { F, R, U };
  }
  function matriceVue(pos, B) {
    const m = new Float32Array(16), { F, R, U } = B;
    m[0] = R[0]; m[4] = R[1]; m[8] = R[2]; m[1] = U[0]; m[5] = U[1]; m[9] = U[2]; m[2] = -F[0]; m[6] = -F[1]; m[10] = -F[2];
    m[12] = -dot(R, pos); m[13] = -dot(U, pos); m[14] = dot(F, pos); m[15] = 1;
    return m;
  }

  /* ───────────── nuanceurs ───────────── */
  const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUv; layout(location=3) in float aMat;
uniform mat4 uVP; uniform float uTorsion, uHC, uZG;
out vec3 vP; out vec3 vW; out vec3 vN; out vec2 vUv; flat out int vMat;
void main(){
  vec3 W = aP, N = aN;
  if (uTorsion != 0.0) { // la nef vrillée autour de l'axe de la rose
    float a = uTorsion * max(aP.z - uZG - 3.0, 0.0), c = cos(a), s = sin(a); mat2 m = mat2(c, s, -s, c);
    W.xy = m * (aP.xy - vec2(0.0, uHC)) + vec2(0.0, uHC); N.xy = m * aN.xy;
  }
  vP = aP; vW = W; vN = N; vUv = aUv; vMat = int(aMat + 0.5); gl_Position = uVP * vec4(W, 1.0);
}`;

  const COMMUN = `
uniform vec3 uLampe, uLF[3], uLR[3], uLU[3];
uniform float uLT[3], uLI[3], uLFlou[3];
uniform int uLS[3];
uniform sampler2D uOcu, uBain, uRoseC;
uniform highp sampler2DShadow uOmbre; uniform mat4 uOmbreMat;
uniform float uTemps;
uniform vec4 uPerle;     // centre (uv du faisceau 0), rayon, force
uniform vec4 uPoire;     // centre, taille, angle
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h12(i), h12(i + vec2(1,0)), f.x), mix(h12(i + vec2(0,1)), h12(i + vec2(1,1)), f.x), f.y); }
vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
float poire(vec2 p, float r1, float r2, float h){ p.x = abs(p.x); float b = (r1 - r2) / h, a = sqrt(1. - b * b), k = dot(p, vec2(-b, a));
  if (k < 0.) return length(p) - r1; if (k > a * h) return length(p - vec2(0., h)) - r2; return dot(p, vec2(a, b)) - r1; }
/* la mer de cobalt et sa bulle en poire */
vec3 cobalt(vec2 uv){
  float t = uTemps * .05;
  vec2 w = uv * 2.2 + vec2(br(uv * 3. + t), br(uv * 3. - t + 5.)) * .8;
  float m = br(w * 1.7 + t) * .6 + br(w * 4.3 - t) * .4;
  vec3 c = mix(vec3(.004, .012, .09), vec3(.02, .11, .62), m);
  c += vec3(.03, .2, .7) * pow(1. - abs(br(w * 3.1 + 2.) * 2. - 1.), 9.) * .5;
  vec2 q = uv - uPoire.xy; float cs = cos(uPoire.w), sn = sin(uPoire.w); q = mat2(cs, -sn, sn, cs) * q;
  float s = uPoire.z, dd = poire(q + vec2(0., s * .5), s, s * .42, s * 1.55);
  if (dd < 0.) { float k = clamp(-dd / s, 0., 1.); c = mix(vec3(.18, .34, .72), c * 1.4, smoothstep(0., .55, k));
    c += vec3(1.) * smoothstep(s * .22, 0., length(q - vec2(-s * .35, s * .05))) * .9; }
  c += vec3(.7, .88, 1.) * exp(-pow(abs(dd / (s * .07)), 2.)) * .8;
  return c;
}
vec3 source(int t, vec2 uv, float lod){
  if (t == 0) return lin(textureLod(uOcu, uv * .5 + .5, lod).rgb);
  if (t == 1) return lin(textureLod(uBain, uv * .5 + .5, lod).rgb);
  if (t == 2) return lin(textureLod(uRoseC, uv * .5 + .5, lod).rgb);
  return cobalt(uv);
}
/* coordonnées de P dans le faisceau k : xy dans le disque unité, z = distance ; z < 0 : hors faisceau */
vec3 faisceau(int k, vec3 P){
  vec3 D = P - uLampe; float l = length(D); vec3 dir = D / max(l, 1e-3);
  float z = dot(dir, uLF[k]); if (z < .1) return vec3(0, 0, -1);
  vec2 uv = vec2(dot(dir, uLR[k]), dot(dir, uLU[k])) / (z * uLT[k]);
  if (dot(uv, uv) > 1.) return vec3(0, 0, -1);
  return vec3(uv, l);
}
/* la bille : une lentille qui déforme tout le faisceau */
vec2 lentille(vec2 uv, out float ombre, out float eclat){
  ombre = 1.; eclat = 0.;
  if (uPerle.w <= 0.) return uv;
  vec2 q = uv - uPerle.xy; float r = length(q) / uPerle.z;
  if (r < 1.) {
    float z = sqrt(1. - r * r);
    ombre = mix(1., .35 + .75 * smoothstep(0., .5, z), uPerle.w);
    eclat = smoothstep(.22, 0., length(q / uPerle.z - vec2(-.38, .42))) * uPerle.w;
    return mix(uv, uPerle.xy - q * (.55 + 1.5 * r * r), uPerle.w);
  }
  float dev = uPerle.z * .5 / (r * r) * uPerle.w;
  ombre = 1. + smoothstep(1.5, 1., r) * .5 * uPerle.w;
  return uv - q / max(length(q), 1e-4) * dev;
}
float ombreLampe(vec3 P){
  vec4 c = uOmbreMat * vec4(P, 1.0);
  if (c.w <= 0.) return 1.;
  vec3 t = c.xyz / c.w * .5 + .5;
  if (any(lessThan(t.xy, vec2(0.))) || any(greaterThan(t.xy, vec2(1.)))) return 1.;
  float tx = 1. / float(textureSize(uOmbre, 0).x), s = 0.;
  s += texture(uOmbre, vec3(t.xy + vec2(-.6, -.6) * tx, t.z)); s += texture(uOmbre, vec3(t.xy + vec2(.6, -.6) * tx, t.z));
  s += texture(uOmbre, vec3(t.xy + vec2(-.6, .6) * tx, t.z)); s += texture(uOmbre, vec3(t.xy + vec2(.6, .6) * tx, t.z));
  return s * .25;
}`;

  const FS_NEF = `#version 300 es
precision highp float; precision highp int;
in vec3 vP; in vec3 vW; in vec3 vN; in vec2 vUv; flat in int vMat;
out vec4 o;
uniform vec3 uCam, uRoseMoy;
uniform float uLune, uRoseL, uJour, uEtoiles, uFaisceau, uTexOk, uPas, uHC;
uniform vec4 uDalle;    // x, z, rayon, force : la dernière dalle
uniform vec3 uDalleC;
uniform sampler2D uPierre, uDallage;
${COMMUN}
float joint(float x, float l){ float f = fract(x / l); return min(f, 1. - f) * l; }
vec3 pierre(vec2 uv){
  vec3 t = uTexOk > .5 ? texture(uPierre, uv / 2.6).rgb : vec3(.48, .33, .15) * (.85 + .3 * br(uv * 3.));
  return t * (.82 + .34 * br(uv * .23));
}
vec3 appareil(vec2 uv, float h){
  float rang = floor(uv.y / h), u = uv.x + h12(vec2(rang, 3.7)) * 1.7, lon = .95 + .75 * h12(vec2(rang, 9.1));
  float j = min(joint(u, lon), joint(uv.y, h));
  return pierre(uv) * (.84 + .28 * h12(vec2(floor(u / lon), rang))) * mix(.62, 1., smoothstep(.006, .006 + fwidth(uv.y) * 1.2, j));
}
float etoile(vec2 p){ float a = atan(p.y, p.x), r = length(p); float k = cos(floor(.5 + a / 1.2566) * 1.2566 - a) * r; return k - .5 - .5 * (1. - smoothstep(0., .63, abs(fract(a / 1.2566) - .5) * 1.2566)) ; }
void main(){
  vec3 N = normalize(vN + vec3(0, 1e-6, 0));
  vec3 alb; vec3 emis = vec3(0); float spec = 0.;
  if (vMat == 0) {
    vec3 t = uTexOk > .5 ? texture(uDallage, vP.xz / 3.4).rgb : vec3(.2, .17, .12);
    alb = t * (.9 + .2 * br(vP.xz * .35)); spec = .12;
  } else if (vMat == 2) alb = appareil(vec2(vUv.x * 2., vUv.y), .52);
  else if (vMat == 3) {
    alb = appareil(vUv, .32);
    // le ciel peint de la voûte : étoiles d'or
    vec2 g = vUv / 1.45; vec2 id = floor(g); vec2 f = fract(g) - .5 - (vec2(h12(id), h12(id + 7.)) - .5) * .5;
    float rs = .06 + .05 * h12(id + 3.), r = length(f), a = atan(f.y, f.x);
    float br5 = rs * (.45 + .55 * pow(abs(cos(a * 2.5)), 6.));
    float e = smoothstep(fwidth(r), -fwidth(r), r - br5) * step(.35, h12(id + 1.));
    alb = mix(alb * vec3(.62, .68, .86), vec3(1.0, .74, .28) * 1.3, e * uEtoiles);
    emis += vec3(.55, .68, 1.) * e * uEtoiles * (.035 + .02 * sin(uTemps * .4 + h12(id) * 40.)) * (1. - uJour);
  }
  else if (vMat == 4 || vMat == 8) alb = pierre(vUv * 3.) * 1.08;
  else if (vMat == 5) { alb = vec3(.62, .36, .07); spec = .8; }
  else if (vMat == 7) {
    vec2 q = vUv * vec2(4., 14.), f = abs(fract(vec2(q.x + q.y, q.x - q.y) * .5) - .5);
    float pl = smoothstep(.035, .07, min(f.x, f.y));
    emis = mix(vec3(.028, .05, .12) * uLune, vec3(1.5, 1.4, 1.2), uJour) * pl * (.7 + .3 * br(vUv * 23.));
    alb = vec3(.01);
  } else if (vMat == 9) {
    alb = appareil(vUv, .56);
    float u = mod(vUv.x, 1.1) - .55, v = vUv.y;
    alb *= mix(1., .18, step(abs(u), .36) * step(.12, v) * step(v, 1.12 - 2.3 * u * u));
  } else alb = appareil(vUv, .56);

  float y = vP.y;
  float ao = 1. - .35 * exp(-max(y, 0.) / .8) * step(abs(N.y), .7);
  if (y > 16.) ao *= .8 + .2 * smoothstep(16., 23., y);
  float haut = .5 + .5 * smoothstep(0., 20., y);
  // nuit : la lune par les fenêtres hautes et par la rose
  vec3 E = vec3(.010, .017, .040) * uLune * haut * ao * (1. + 1.6 * max(0., -N.x * sign(vP.x)) * smoothstep(6., 18., y));
  E += vec3(.008, .012, .024) * uLune * max(N.y, 0.);
  // jour doré
  vec3 ciel = mix(vec3(.3, .23, .15), vec3(.75, .68, .56), .5 + .5 * N.y);
  E = mix(E, ciel * haut * ao * 1.1, uJour);
  vec3 Lr = vec3(0., uHC, 0.) - vP; float d2 = dot(Lr, Lr); vec3 l = Lr * inversesqrt(d2);
  float cRose = max(0., -l.z) * max(0., dot(vN, l));
  E += uRoseMoy * uRoseL * cRose * 66. / (d2 + 21.) * mix(vec3(.45, .62, 1.), vec3(1.), uJour);
  // la dernière dalle
  if (uDalle.w > 0. && N.y > .7) {
    vec2 q = (vP.xz - uDalle.xy) / (uDalle.z * vec2(1., 1.7));
    float r = length(q);
    if (r < 1.) E += (lin(textureLod(uRoseC, vec2(q.x, -q.y) * .5 + .5, 2.5).rgb) + .25) * uDalleC * uDalle.w * smoothstep(1., .82, r);
  }
  // les faisceaux de la lanterne
  float sh = -1.; vec3 lum = vec3(0);
  for (int k = 0; k < 3; k++) {
    if (uLI[k] <= 0.) continue;
    vec3 f = faisceau(k, vW); if (f.z < 0.) continue;
    if (sh < 0.) sh = uJour > .5 ? 1. : ombreLampe(vW + N * .06);
    float om = 1., ec = 0.; vec2 uv = f.xy;
    if (k == 0) uv = lentille(uv, om, ec);
    vec3 c = source(uLS[k], uv, uLFlou[k] + max(0., log2(f.z / 18.)));
    float bord = smoothstep(1., .9, length(f.xy));
    float inc = .28 + .72 * max(dot(N, normalize(uLampe - vW)), 0.);
    lum += (c * om + ec * .8) * bord * inc * uLI[k] / (1. + f.z * f.z * .0011);
  }
  E += lum * sh * 3.6;
  vec3 c = (alb * 1.15 + .012) * E + emis;
  if (spec > 0.) c += lum * sh * spec * .12;
  // l'air : brume et faisceaux visibles
  float dist = length(uCam - vW);
  vec3 brume = mix(vec3(.0016, .0028, .0075) * uLune, vec3(.33, .25, .15), uJour) + uRoseMoy * uRoseL * mix(.004, .02, uJour);
  c = mix(c, brume, (1. - exp(-dist * .012)) * .55);
  if (uPas > .5 && uFaisceau > 0.) {
    vec3 acc = vec3(0);
    float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    for (int i = 0; i < 20; i++) {
      if (float(i) >= uPas) break;
      vec3 X = mix(uCam, vW, (float(i) + j) / uPas);
      float s = -1.;
      for (int k = 0; k < 3; k++) {
        if (uLI[k] <= 0.) continue;
        vec3 f = faisceau(k, X); if (f.z < 0.) continue;
        if (s < 0.) s = ombreLampe(X) * (.55 + .9 * br(X.xy * .7 + vec2(X.z * .4, uTemps * .06)));
        float om, ec; vec2 uv = f.xy; if (k == 0) uv = lentille(uv, om, ec);
        acc += source(uLS[k], uv, 5.5) * smoothstep(1., .5, length(f.xy)) * uLI[k] * s * 9. / (9. + f.z * f.z * .25);
      }
    }
    c += acc / uPas * min(dist, 40.) * uFaisceau * .0035;
  }
  o = vec4(c, 1.);
}`;

  const VS_ROSE = `#version 300 es
uniform mat4 uVP; uniform float uHC, uZG, uRR, uTorsion;
out vec2 vUv;
void main(){ vec2 c = vec2((gl_VertexID & 1) == 1 ? 1. : -1., (gl_VertexID & 2) == 2 ? 1. : -1.) * 1.01; vUv = c;
  gl_Position = uVP * vec4(c.x * uRR, uHC + c.y * uRR, uZG, 1.); }`;
  const fsRose = () => `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uImg, uPlomb, uDroste;
uniform float uEchRose, uPlombL, uLum, uJour, uMode, uRot, uTemps;
${KC.vitrail.GLSL_REMPLAGE}
void main(){
  float r = length(vUv); if (r > 1.004) discard;
  vec2 t = vUv * .5 + .5;
  if (uMode > 1.5) { // la cathédrale dans la cathédrale
    float c = cos(uRot), s = sin(uRot);
    vec3 col = texture(uDroste, mat2(c, -s, s, c) * vUv * .5 + .5).rgb;
    o = vec4(col + vec3(1.4, .9, .35) * smoothstep(.022, 0., abs(r - .99)), 1.); return;
  }
  vec3 T = pow(texture(uImg, t).rgb, vec3(2.2));
  float plomb;
  if (uMode > .5) { // empreinte du bain : les plombs suivent les limites de couleur
    vec2 e = vec2(1.6 / 1024., 0.);
    float g = length(texture(uImg, t + e.xy).rgb - texture(uImg, t - e.xy).rgb) + length(texture(uImg, t + e.yx).rgb - texture(uImg, t - e.yx).rgb);
    plomb = smoothstep(.22, .5, g);
  } else {
    float dP = texture(uPlomb, t).r * uEchRose, a = fwidth(dP) * .75 + 1e-5;
    plomb = 1. - smoothstep(uPlombL - a, uPlombL + a, dP);
  }
  vec2 pr = kcPierre(vUv);
  float aS = fwidth(pr.x) * .75 + 1e-5, pierre = 1. - smoothstep(-aS, aS, pr.x);
  if (uMode > .5) pierre = smoothstep(.96, .97, r);
  vec3 verre = (T + .004) * uLum * mix(vec3(.5, .66, 1.), vec3(1.25, 1.18, 1.08), uJour);
  vec3 col = mix(mix(verre, vec3(.002), plomb), mix(vec3(.006, .007, .012), vec3(.12, .09, .06), uJour) * (.6 + .4 * sqrt(pr.y)), pierre);
  o = vec4(col, 1.);
}`;

  const FS_TON = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uHdr; uniform float uExpo, uFondu;
${KC.LISSE_GLSL}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec3 c = lisse(vUv, texture(uHdr, vUv).rgb, uExpo) * uExpo;
  vec3 halo = vec3(0);
  for (int i = 0; i < 8; i++) { float a = float(i) * .785; vec2 q = vUv + vec2(cos(a), sin(a)) * .012; halo += max(texture(uHdr, q).rgb * uExpo - .55, 0.); }
  c += halo * .045;
  vec3 t = aces(c * .9);
  t = pow(t, vec3(1. / 2.2));
  vec2 q = vUv - .5; t *= 1. - .3 * dot(q, q);
  t *= uFondu;
  t += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
  o = vec4(t, 1.);
}`;

  /* la cathédrale passée aux miroirs (fin du mouvement IV) */
  const fsPliNef = () => `#version 300 es
precision highp float; precision highp int;
out vec4 o;
uniform sampler2D uImg; uniform vec2 uTaille; uniform float uPli, uRot, uRayon, uFondu, uCadre;
${KC.miroirs.glsl}
void main(){
  vec2 d = gl_FragCoord.xy - uTaille * .5;
  float m = max(uTaille.x, uTaille.y);
  vec3 droit = texture(uImg, gl_FragCoord.xy / uTaille).rgb;
  float cs = cos(uRot), sn = sin(uRot);
  vec2 p = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / uRayon;
  vec3 c = kcPlier(p * min(1., 1. / max(length(p), 1e-4)));
  vec2 uv = vec2(.5, .56) + c.xy * vec2(min(1., uTaille.y / uTaille.x), min(1., uTaille.x / uTaille.y)) * .62;
  vec3 plie = texture(uImg, uv).rgb * pow(.94, min(c.z, 8.));
  vec3 col = mix(droit, plie, uPli);
  float r = length(d);
  float dedans = clamp(uRayon - r + .5, 0., 1.);
  col *= mix(1., dedans, uCadre);
  col += vec3(.55, .38, .14) * uCadre * exp(-pow(abs((r - uRayon - 5.) / 4.), 2.));
  o = vec4(col * uFondu, 1.);
}`;

  /* mouvement V : une seule pièce cobalt dans son logement de laiton, la nef dans sa bulle */
  const FS_PIECE = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uC; uniform float uR, uAngle, uVue, uFondu, uTemps, uOuvre;
uniform sampler2D uNef;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h12(i), h12(i + vec2(1,0)), f.x), mix(h12(i + vec2(0,1)), h12(i + vec2(1,1)), f.x), f.y); }
float poire(vec2 p, float r1, float r2, float h){ p.x = abs(p.x); float b = (r1 - r2) / h, a = sqrt(1. - b * b), k = dot(p, vec2(-b, a));
  if (k < 0.) return length(p) - r1; if (k > a * h) return length(p - vec2(0., h)) - r2; return dot(p, vec2(a, b)) - r1; }
float eclat(vec2 p){ // contour d'un éclat de verre : polygone irrégulier
  vec2 v[7] = vec2[7](vec2(-.30,-.37), vec2(.14,-.44), vec2(.39,-.17), vec2(.33,.22), vec2(.06,.46), vec2(-.26,.33), vec2(-.41,-.02));
  float d = dot(p - v[0], p - v[0]), s = 1.;
  for (int i = 0, j = 6; i < 7; j = i, i++) { vec2 e = v[j] - v[i], w = p - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.);
    d = min(d, dot(b, b)); bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; }
  return s * sqrt(d);
}
void main(){
  vec2 p = (gl_FragCoord.xy - uC) / uR;
  float r = length(p), px = 1.5 / uR, a = atan(p.y, p.x);
  // le velours du logement, éclairé par dessous ; la couronne de laiton
  vec3 col = vec3(.012, .02, .055) * (1. + 2.4 * exp(-r * r * 2.6)) * (.85 + .3 * br(gl_FragCoord.xy * .7));
  float anneau = smoothstep(1. - px, 1. + px, r) * (1. - smoothstep(1.17 - px, 1.17 + px, r));
  float prof = (r - 1.) / .17;
  vec3 laiton = vec3(.45, .3, .1) * (.25 + .75 * pow(abs(sin(a * .5 + 1.9)), 3.) + .5 * pow(max(cos(a + .8), 0.), 24.)) * (.5 + sin(prof * 3.14) * .8) * (.92 + .16 * br(vec2(a * 160., r * 30.)));
  col = mix(col, vec3(0.), smoothstep(1.17, 1.19, r) * .92);
  col = mix(col, laiton, anneau);
  // l'éclat
  float cs = cos(uAngle), sn = sin(uAngle);
  vec2 q = mat2(cs, -sn, sn, cs) * p;
  float sd = eclat(q);
  col *= 1. - .6 * exp(-pow(abs(max(eclat(mat2(cs, -sn, sn, cs) * (p + vec2(-.035, .05))), 0.) / .07), 2.)) * step(0., sd) * step(r, 1.);
  col += vec3(.01, .07, .34) * exp(-pow(abs(max(sd, 0.) / .16), 2.)) * step(0., sd) * step(r, 1.) * .35;
  if (sd < px) {
    float bord = smoothstep(.075, 0., -sd);
    float stries = br(q * vec2(5., 19.) + 3.) * .6 + br(q * 37.) * .4;
    vec3 v = mix(vec3(.006, .035, .24), vec3(.04, .2, .82), br(q * 3.1) * .7 + stries * .45);
    v *= 1.15 - .7 * length(q);
    float cote = dot(normalize(q + 1e-5), vec2(cs * -.6 - sn * .8, sn * -.6 + cs * .8));
    v = mix(v, mix(vec3(.01, .03, .12), vec3(.45, .7, 1.), pow(max(cote, 0.), 2.)), bord * .8);
    // la bulle en poire et ce qu'on y voit
    vec2 b = q - vec2(.03, -.06);
    float dd = poire(b + vec2(0., .085), .15, .062, .23);
    if (dd < 0.) {
      vec2 n = p - (mat2(cs, sn, -sn, cs) * vec2(.03, -.06));       // la nef reste droite quand la pièce tourne
      float rr = dot(n, n) / .03;
      vec2 uvn = n * (1. + .25 * rr) / .37 + vec2(.5, .56);
      vec3 nef = texture(uNef, uvn).rgb;
      v = mix(nef * vec3(.82, .92, 1.1), v * 1.4, smoothstep(-.05, -.0, dd));
      v += vec3(.8, .92, 1.) * smoothstep(.035, 0., length(b - vec2(-.07, .02))) * .8;
      v += vec3(.6, .8, 1.) * smoothstep(.01, 0., length(b - vec2(.05, -.1))) * .6;
    }
    v += vec3(.55, .75, 1.) * exp(-pow(abs(dd / .011), 2.)) * .7;
    v += vec3(.6, .75, 1.) * pow(max(1. - abs(dot(q, vec2(.8, .6)) - .2 - .06 * sin(uTemps * .3)) * 9., 0.), 3.) * .22;
    col = mix(col, v, smoothstep(px, -px, sd));
  }
  col += (h12(gl_FragCoord.xy) - .5) / 255.;
  o = vec4(col * uFondu, uOuvre);
}`;

  /* ───────────── état GL ───────────── */
  let gl = null, OG = null;
  let prog = {}, vao = null, vide = null, geo = null, cible = null, cibleD = [null, null], texOcu = null, texBain = null, ombre = null, progOmbre = null, cleOmbre = '';
  let texPierre = null, texDallage = null, texNef = null, texEcran = null, imagesDemandees = false, vitrailCle = '', noir = null;

  function init(g) {
    gl = g; OG = KC.vitrail.gl; prog = {}; vao = null; cible = null; cibleD = [null, null]; texOcu = texBain = ombre = progOmbre = null; cleOmbre = ''; texPierre = texDallage = texNef = texEcran = noir = null; imagesDemandees = false; vitrailCle = '';
    brancher();
  }
  /* la géométrie de la nef, les grands triangles recoupés le long de z (sinon la torsion du IV les déchire) */
  function geometrie() {
    const G = KC.nef.geo, v = Array.from(G.v), idx = [], milieux = new Map();
    const milieu = (a, b) => {
      const cle = a < b ? a * 1e7 + b : b * 1e7 + a;
      let m = milieux.get(cle);
      if (m === undefined) { m = v.length / 9; for (let c = 0; c < 9; c++) v.push(c === 8 ? v[a * 9 + 8] : (v[a * 9 + c] + v[b * 9 + c]) / 2); milieux.set(cle, m); }
      return m;
    };
    const couper = (a, b, c, n) => {
      const z = (i) => v[i * 9 + 2], l = [Math.abs(z(a) - z(b)), Math.abs(z(b) - z(c)), Math.abs(z(c) - z(a))], k = l.indexOf(Math.max(...l));
      if (l[k] <= 1.8 || n > 9) { idx.push(a, b, c); return; }
      if (k === 1) [a, b, c] = [b, c, a]; else if (k === 2) [a, b, c] = [c, a, b];
      const m = milieu(a, b); couper(a, m, c, n + 1); couper(m, b, c, n + 1);
    };
    let nOpaque = 0;
    for (let i = 0; i < G.nTotal; i += 3) { if (i === G.nOpaque) nOpaque = idx.length; couper(G.idx[i], G.idx[i + 1], G.idx[i + 2], 0); }
    return { v: new Float32Array(v), idx: new Uint32Array(idx), nOpaque: nOpaque || idx.length, nTotal: idx.length };
  }
  function preparer() {
    if (!vao) {
      geo = geometrie();
      prog.nef = OG.programme(gl, VS, FS_NEF, 'nuit');
      prog.rose = OG.programme(gl, VS_ROSE, fsRose(), 'nuit-rose');
      prog.ton = OG.programme(gl, OG.VS_PLEIN, FS_TON, 'nuit-ton');
      vide = gl.createVertexArray();
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, geo.v, gl.STATIC_DRAW);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
      [[3, 0], [3, 12], [2, 24], [1, 32]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); });
      gl.bindVertexArray(null);
      noir = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noir); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    }
    if (!imagesDemandees) {
      imagesDemandees = true;
      KC.image('kc-pierre-calcaire').then((i) => { if (i && gl) texPierre = OG.texImage(gl, i, { srgb: true }); });
      KC.image('kc-dallage').then((i) => { if (i && gl) texDallage = OG.texImage(gl, i, { srgb: true }); });
    }
    // le vitrail de l'utilisateur, figé au montage courant
    const cle = KC.etat.montage + '|' + KC.etat.charge + '|' + KC.etat.palette + '|' + KC.etat.nombre;
    if (cle !== vitrailCle || !KC.vitrail.fige) { vitrailCle = cle; KC.vitrail.figer(false); }
    KC.vitrail.anim.plombs = 1; KC.vitrail.anim.rose = 1;
    KC.vitrail.lumiere();
  }
  function tampon(w, h) {
    const nb = KC.niveau === 'beau' ? Math.min(4, OG.capacites(gl).maxEch || 0) : 0;   // ailleurs : bords adoucis dans la tonalité
    const res = OG.cible(gl, w, h, { format: 'rgba16f' });
    const fmt = res.format === 'rgba16f' ? gl.RGBA16F : gl.RGBA8;
    const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    const rbs = [[gl.COLOR_ATTACHMENT0, fmt], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]].map(([att, f]) => {
      const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      if (nb > 1) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, nb, f, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, rb); return rb;
    });
    return { fbo, res, rbs, w, h, nb };
  }
  function lacher(t) { if (!t) return; OG.liberer(gl, t.res); gl.deleteFramebuffer(t.fbo); t.rbs.forEach((r) => gl.deleteRenderbuffer(r)); }
  const dim = () => { const k = KC.niveau === 'eco' ? 0.66 : 1; return [Math.max(1, Math.round(KC.vue.w * k)), Math.max(1, Math.round(KC.vue.h * k))]; };

  function sources(sc) {
    const veut = (t) => sc.lanternes.some((l) => l && l.I > 0 && l.src === t);
    const N = KC.niveau === 'eco' ? 512 : 1024;
    if (veut(0)) {
      if (!texOcu || texOcu.w !== N) { OG.liberer(gl, texOcu); texOcu = OG.cible(gl, N, N, { mip: true }); }
      KC.miroirs.dessiner({ fbo: texOcu.fbo, w: N, h: N }, { cx: N / 2, cy: N / 2, R: N / 2, rot: KC.etat.angle, rd: N / 2 });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texOcu.tex); gl.generateMipmap(gl.TEXTURE_2D);
    }
    if (veut(1) && KC.bain) {
      if (!texBain || texBain.w !== N) { OG.liberer(gl, texBain); texBain = OG.cible(gl, N, N, { mip: true }); }
      const R = N / 2;
      KC.bain.rendre({ cx: R, cy: R, R: KC.bain.miroirs ? R : R * 1.04, rot: KC.etat.angle, rd: KC.bain.miroirs ? R : 0 }, { fbo: texBain.fbo, w: N, h: N }, KC.bain.miroirs);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texBain.tex); gl.generateMipmap(gl.TEXTURE_2D);
    }
  }

  /* la lampe : base de chaque faisceau et carte d’ombre très ouverte, commune aux trois */
  const baseFaisceau = (lampe, vers) => baseVue(lampe, vers, 0);
  function ombres(lampe) {
    const N = KC.niveau === 'eco' ? 1024 : 2048;
    if (!ombre || ombre.N !== N) {
      if (ombre) { gl.deleteTexture(ombre.tex); gl.deleteFramebuffer(ombre.fbo); }
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, N, N);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      ombre = { tex, fbo, N, mat: null }; cleOmbre = '';
    }
    const cle = lampe.map((v) => v.toFixed(1)).join(',');
    if (cle === cleOmbre) return;
    cleOmbre = cle;
    const B = baseVue(lampe, [lampe[0], lampe[1] + 10, lampe[2] - 7], 0);
    ombre.mat = mul(perspective(146 * DEG, 1, 0.5, 90), matriceVue(lampe, B));
    if (!progOmbre) progOmbre = OG.programme(gl, '#version 300 es\nlayout(location=0) in vec3 aP; uniform mat4 uM; void main(){ gl_Position = uM * vec4(aP, 1.); }', '#version 300 es\nprecision mediump float; void main(){}', 'nuit-ombre');
    gl.bindFramebuffer(gl.FRAMEBUFFER, ombre.fbo); gl.viewport(0, 0, N, N);
    gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
    gl.useProgram(progOmbre); gl.uniformMatrix4fv(progOmbre.u('uM'), false, ombre.mat);
    gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, geo.nOpaque, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    OG.rendre(gl);
  }

  /* dessine la scène sc dans le tampon t, avec la caméra cam ; drosteTex : image montrée dans la rose */
  function scene(sc, t, cam, drosteTex) {
    const B = baseVue(cam.pos, cam.cib, cam.roulis || 0);
    const VP = mul(perspective(cam.champ * DEG, t.w / t.h, 0.25, 130), matriceVue(cam.pos, B));
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.viewport(0, 0, t.w, t.h);
    gl.clearColor(...(sc.jour ? [0.3, 0.22, 0.13, 1] : [0.0005, 0.0008, 0.0022, 1])); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    const p = prog.nef, SC = KC.nef.SC;
    gl.useProgram(p);
    gl.uniformMatrix4fv(p.u('uVP'), false, VP);
    gl.uniform1f(p.u('uTorsion'), sc.torsion || 0); gl.uniform1f(p.u('uHC'), SC.HC); gl.uniform1f(p.u('uZG'), SC.ZG);
    gl.uniform3fv(p.u('uCam'), cam.pos);
    gl.uniform3fv(p.u('uRoseMoy'), KC.vitrail.moyenne);
    gl.uniform1f(p.u('uLune'), sc.lune); gl.uniform1f(p.u('uRoseL'), sc.rose * 0.8); gl.uniform1f(p.u('uJour'), sc.jour || 0);
    gl.uniform1f(p.u('uEtoiles'), sc.etoiles); gl.uniform1f(p.u('uFaisceau'), sc.brume); gl.uniform1f(p.u('uTemps'), temps);
    gl.uniform1f(p.u('uPas'), KC.niveau === 'eco' ? 0 : KC.niveau === 'beau' ? 18 : 12);
    const da = sc.dalle;
    gl.uniform4f(p.u('uDalle'), da ? da.x : 0, da ? da.z : 0, da ? da.r : 1, da ? da.f : 0);
    gl.uniform3fv(p.u('uDalleC'), da ? da.c : [0, 0, 0]);
    const lf = new Float32Array(9), lr = new Float32Array(9), lu = new Float32Array(9), lt = new Float32Array([1, 1, 1]), li = new Float32Array(3), lfl = new Float32Array(3), lsr = new Int32Array(3);
    sc.lanternes.forEach((l, k) => {
      if (!l || k > 2) return;
      const b = baseFaisceau(sc.lampe, l.vers);
      lf.set(b.F, 3 * k); lr.set(b.R, 3 * k); lu.set(b.U, 3 * k); lt[k] = Math.tan(l.angle * DEG); li[k] = l.I; lfl[k] = l.flou || 0; lsr[k] = l.src;
    });
    gl.uniform3fv(p.u('uLampe'), sc.lampe);
    gl.uniform3fv(p.u('uLF[0]'), lf); gl.uniform3fv(p.u('uLR[0]'), lr); gl.uniform3fv(p.u('uLU[0]'), lu);
    gl.uniform1fv(p.u('uLT[0]'), lt); gl.uniform1fv(p.u('uLI[0]'), li); gl.uniform1fv(p.u('uLFlou[0]'), lfl); gl.uniform1iv(p.u('uLS[0]'), lsr);
    gl.uniform4fv(p.u('uPerle'), sc.perle || [0, 0, 1, 0]);
    gl.uniform4fv(p.u('uPoire'), sc.poire || [0, 0, 0.3, 0]);
    const tx = KC.vitrail.textures();
    const lier = (u, unite, tex) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, tex || noir); gl.uniform1i(p.u(u), unite); };
    lier('uOcu', 0, texOcu && texOcu.tex); lier('uBain', 1, texBain && texBain.tex); lier('uRoseC', 2, tx.couleur);
    lier('uPierre', 4, texPierre); lier('uDallage', 5, texDallage);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, ombre.tex); gl.uniform1i(p.u('uOmbre'), 3);
    gl.uniformMatrix4fv(p.u('uOmbreMat'), false, ombre.mat);
    gl.uniform1f(p.u('uTexOk'), texPierre && texDallage ? 1 : 0);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, geo.nTotal, gl.UNSIGNED_INT, 0);
    // la rose
    const q = prog.rose, fige = KC.vitrail.fige;
    gl.useProgram(q);
    gl.uniformMatrix4fv(q.u('uVP'), false, VP);
    gl.uniform1f(q.u('uHC'), SC.HC); gl.uniform1f(q.u('uZG'), SC.ZG); gl.uniform1f(q.u('uRR'), SC.RR);
    const emp = sc.roseBain && KC.bain ? KC.bain.empreinte() : null;
    const mode = drosteTex ? 2 : emp ? 1 : 0;
    gl.uniform1f(q.u('uMode'), mode); gl.uniform1f(q.u('uRot'), sc.tour || 0);
    gl.uniform1f(q.u('uEchRose'), fige ? fige.echRose : 0.04); gl.uniform1f(q.u('uPlombL'), KC.vitrail.reglages.plomb);
    gl.uniform1f(q.u('uLum'), sc.roseLum != null ? sc.roseLum : 0.14 * sc.lune + 1.5 * (sc.jour || 0)); gl.uniform1f(q.u('uJour'), sc.jour || 0);
    KC.vitrail.poserRemplage(q);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, emp || tx.couleur); gl.uniform1i(q.u('uImg'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tx.plomb); gl.uniform1i(q.u('uPlomb'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, drosteTex || noir); gl.uniform1i(q.u('uDroste'), 2);
    gl.bindVertexArray(vide);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.res.fbo);
    gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  }
  function tonalite(tex, sortie, w, h, expo, fondu) {
    const p = prog.ton;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sortie); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND);
    gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(p.u('uHdr'), 0);
    gl.uniform1f(p.u('uExpo'), expo); gl.uniform1f(p.u('uFondu'), fondu); gl.uniform1f(p.u('uLisse'), KC.niveau === 'beau' ? 0 : 1);
    gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function assurer() {
    const [w, h] = dim();
    if (!cible || cible.w !== w || cible.h !== h || (cible.nb > 1) !== (KC.niveau === 'beau')) { lacher(cible); cible = tampon(w, h); }
  }
  function rendreScene(sc, fondu) {
    assurer(); sources(sc); ombres(sc.lampe);
    scene(sc, cible, sc.cam, null);
    tonalite(cible.res.tex, null, KC.vue.w, KC.vue.h, sc.expo || 1, fondu);
    OG.rendre(gl);
  }

  /* la cathédrale dans la cathédrale : un vol vers la rose, qui contient la nef, qui contient sa rose… sans couture */
  function vol(sc, s, sortie) {
    assurer(); sources(sc); ombres(sc.lampe);
    const SC = KC.nef.SC, demi = Math.hypot(cible.w, cible.h) / 2;
    const S = Math.min(2048, Math.round(demi * 2.02 * (KC.niveau === 'beau' ? 1 : 0.8)));
    if (!cibleD[0] || cibleD[0].w !== S) { cibleD.forEach(lacher); cibleD = [tampon(S, S), tampon(S, S)]; cibleD.forEach((t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.res.fbo); gl.clearColor(0.05, 0.03, 0.02, 1); gl.clear(gl.COLOR_BUFFER_BIT); }); amorce = 3; }
    const champ = KC.vue.portrait ? 80 : 62;
    const f = (cible.h / 2) / Math.tan((champ * DEG) / 2);
    const d1 = (f * SC.RR) / (demi * 1.01), d0 = 34;
    const champD = (2 * Math.atan((demi * 1.01) / f)) / DEG;
    const depart = { pos: [0, SC.HC, SC.ZG + d0], cib: [0, SC.HC, SC.ZG], champ: champD };
    do {
      scene(sc, cibleD[1], depart, cibleD[0].res.tex);
      cibleD.reverse();
    } while (--amorce > 0);
    amorce = 0;
    const dist = d0 * Math.pow(d1 / d0, s), e = Math.sin(Math.PI * s);
    const cam = { pos: [0, SC.HC - 1.1 * e * e, SC.ZG + dist], cib: [0, SC.HC, SC.ZG], champ, roulis: (sc.tour || 0) * s };
    scene(sc, cible, cam, cibleD[0].res.tex);
    tonalite(cible.res.tex, sortie, sortie ? cible.w : KC.vue.w, sortie ? cible.h : KC.vue.h, sc.expo || 1, sc.fondu);
    OG.rendre(gl);
  }
  let amorce = 0;

  /* ───────────── la partition ───────────── */
  const MOUVEMENTS = [
    { nom: 'La dernière dalle', duree: 90, sous: 'Le soir quitte la pierre.' },
    { nom: 'Le poids d’une perle', duree: 130, sous: 'Une bille, et toute la lumière se déplace.' },
    { nom: 'Le fleuve au plafond', duree: 130, sous: 'Une goutte d’ambre dans un bain bleu nuit.' },
    { nom: 'La cathédrale dans la cathédrale', duree: 150, sous: 'Entre dans la rose.' },
    { nom: 'Ce qui tenait dans la main', duree: 100, sous: 'Un seul éclat de verre.' }
  ];
  const ROMAINS = ['I', 'II', 'III', 'IV', 'V'];
  const LAMPE = [0, 0.9, 25];
  const scVide = () => ({ cam: { pos: [1.4, 1.65, 31], cib: [0, 13, 4], champ: KC.vue.portrait ? 84 : 60 }, lune: 1, rose: 0.6, jour: 0, etoiles: 1, brume: 0.6, lampe: LAMPE, lanternes: [null, null, null], expo: 1.1, fondu: 1 });
  const fais = (vers, angle, I, src, flou) => ({ vers, angle, I, src, flou: flou || 0 });

  const SCORES = [
    // I. La dernière dalle
    (t) => {
      const sc = scVide();
      const k = ss(2, 44, t);
      sc.cam = { pos: kf(t, [[0, [0.5, 2.6, 23.5]], [34, [0.5, 2.4, 22.5]], [62, [1.2, 1.7, 31]], [90, [0.6, 1.6, 30]]]), cib: kf(t, [[0, [-0.4, 0, 16]], [32, [-0.6, 0.4, 14]], [58, [0, 12, 2]], [72, [0, 16, 6]], [90, [0, 19, 9]]]), champ: KC.vue.portrait ? 80 : 58 };
      sc.lune = kf(t, [[0, 0.25], [30, 0.4], [55, 1]]);
      sc.rose = kf(t, [[0, 0.5], [38, 0.08], [60, 0.7]]);
      sc.roseLum = kf(t, [[0, 0.6], [36, 0.05], [60, 0.16]]);
      sc.dalle = { x: lerp(-0.2, -2.3, k), z: lerp(17.5, 14, k), r: lerp(2.1, 0.45, k), f: kf(t, [[0, 0.9], [30, 0.6], [46, 0]]), c: [2.6, lerp(1.7, 0.6, k), lerp(0.9, 0.16, k)] };
      sc.lanternes[0] = fais(kf(t, [[55, [0, 22, 16]], [90, [0, 23.5, 10]]]), kf(t, [[58, 2.5], [90, 17]]), kf(t, [[56, 0], [62, 1.1]]), 0, 0.6);
      return sc;
    },
    // II. Le poids d'une perle
    (t) => {
      const sc = scVide();
      sc.cam = { pos: kf(t, [[0, [0.6, 1.6, 30]], [70, [-1.6, 1.5, 28]], [82, [0, 0.6, 24]], [130, [0.8, 1.2, 32]]]), cib: kf(t, [[0, [0, 19, 9]], [70, [0, 21, 11]], [82, [0, 24, 13]], [100, [0, 20, 9]], [130, [0, 16, 5]]]), champ: KC.vue.portrait ? 84 : 62 };
      sc.rose = 0.5;
      const sus = ss(66, 74, t) * (1 - ss(82, 84.5, t));              // la bille s'arrête, tout retient son souffle
      const av = ss(83, 88, t);
      const I = 1.15 * (1 - 0.82 * sus);
      sc.lanternes[0] = fais(kf(t, [[0, [0, 23.5, 10]], [40, [-2.5, 23, 12]], [70, [0, 23.5, 12]], [100, [1.5, 23, 9]], [130, [0, 21, 6]]]), kf(t, [[0, 17], [66, 20], [76, 9], [84, 9], [89, 31], [130, 27]]), I + av * 0.25, 0);
      if (av > 0) {
        sc.lanternes[1] = fais([-9, 13, 9 + 4 * Math.sin((t - 83) * 0.09)], 19, av * 0.9, 0, 1.2);
        sc.lanternes[2] = fais([9, 13, 12 - 4 * Math.sin((t - 83) * 0.11)], 19, av * 0.9, 0, 1.2);
      }
      const px = t < 66 ? 0.82 * Math.sin((t - 14) * 0.085) : lerp(0.82 * Math.sin(52 * 0.085), 0, ss(66, 74, t));
      const py = t < 66 ? 0.42 * Math.sin((t - 14) * 0.17) - 0.1 : lerp(0.42 * Math.sin(52 * 0.17) - 0.1, 0, ss(66, 74, t));
      sc.perle = [px, py, lerp(0.34, 0.6, ss(66, 80, t)), ss(10, 16, t) * (1 - ss(82.5, 84, t))];
      sc.brume = 0.6 + 0.6 * av;
      return sc;
    },
    // III. Le fleuve au plafond
    (t) => {
      const sc = scVide();
      sc.cam = { pos: kf(t, [[0, [0, 0.5, 27]], [130, [0, 0.5, 19]]]), cib: kf(t, [[0, [0, 22, 11]], [40, [0, 24, 13]], [90, [0, 24, 8]], [130, [0, 18, 3]]]), champ: KC.vue.portrait ? 88 : 72, roulis: 0.08 * Math.sin(t * 0.045) };
      sc.lampe = [0, 0.9, 23];
      sc.lune = 0.55; sc.rose = 0.3; sc.brume = 0.25; sc.etoiles = 0.5;
      sc.lanternes[0] = fais(kf(t, [[0, [0, 23.5, 14]], [50, [0, 23.5, 14]], [80, [0, 24, 9]], [130, [0, 23, 4]]]),
        kf(t, [[0, 4], [16, 19], [50, 27]]), kf(t, [[0, 0], [5, 1.05]]), 1, 0);
      sc.lanternes[1] = fais([-10, 12, 12], 11, ss(58, 72, t) * 0.55, 1, 0.3);
      sc.lanternes[2] = fais([10, 12, 12], 11, ss(64, 80, t) * 0.55, 1, 0.3);
      return sc;
    },
    // IV. La cathédrale dans la cathédrale (le vol est dessiné à part)
    (t) => {
      const sc = scVide();
      sc.jour = 1; sc.lune = 1; sc.rose = 1; sc.brume = 0.45; sc.etoiles = 1; sc.expo = 0.95;
      sc.lampe = [0, 0.9, 27];
      const p = ss(10, 40, t) * 0.55;
      sc.lanternes[0] = fais([4 * Math.sin(t * 0.21), 21, 12 + 6 * Math.sin(t * 0.13)], 26, p, 0, 0.6);
      sc.lanternes[1] = fais([-9, 10, 13 + 8 * Math.sin(t * 0.17)], 22, p, 0, 1.5);
      sc.lanternes[2] = fais([9, 10, 17 - 8 * Math.sin(t * 0.15)], 22, p, 0, 1.5);
      sc.torsion = 0.032 * ss(14, 60, t) * (1 + 0.35 * Math.sin((t - 60) * 0.06) * ss(60, 80, t));
      sc.tour = 60 * DEG * ss(3, 30, t);
      return sc;
    },
    // V. Ce qui tenait dans la main
    (t) => {
      const sc = scVide();
      sc.lune = kf(t, [[0, 0.8], [30, 0.25]]); sc.rose = kf(t, [[0, 0.5], [22, 0]]); sc.roseLum = kf(t, [[0, 0.14], [24, 0.01]]);
      sc.etoiles = kf(t, [[0, 1], [30, 0.6]]);
      sc.cam = { pos: kf(t, [[0, [0, 1.4, 30]], [26, [0, 0.8, 27]], [44, [0, 1.4, 27]]]), cib: kf(t, [[0, [0, 17, 6]], [14, [0, 23, 13]], [28, [0, 23, 13]], [44, [0, 3, 22]]]), champ: kf(t, [[0, 84], [30, 66]]) };
      sc.lanternes[0] = fais([0, 23.5, 13], kf(t, [[0, 26], [26, 15], [44, 6]]), 1.25, 3);
      sc.poire = [kf(t, [[0, 0.55], [18, 0.05], [30, 0]]), kf(t, [[0, -0.45], [18, -0.05], [30, 0]]), 0.27, 0.35 * Math.sin(t * 0.11)];
      return sc;
    }
  ];

  /* ───────────── le son de la nuit ───────────── */
  let nappe = null, shepard = null;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function creerNappe() {
    const son = KC.son, ctx = son && son.contexte; if (!ctx || nappe) return;
    const g = ctx.createGain(); g.gain.value = 0; g.connect(son.entree); const e = ctx.createGain(); e.gain.value = 0.7; g.connect(e); e.connect(son.reverb);
    const voix = [0, 1, 2, 3].map((i) => {
      const gv = ctx.createGain(); gv.gain.value = [0.5, 0.3, 0.2, 0.14][i]; gv.connect(g);
      return [-3, 4].map((dt) => { const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.detune.value = dt; o.frequency.value = hz([38, 45, 50, 57][i]); o.connect(gv); o.start(); return o; });
    });
    nappe = { g, voix };
  }
  function creerShepard() {
    const son = KC.son, ctx = son && son.contexte; if (!ctx || shepard) return;
    const g = ctx.createGain(); g.gain.value = 0; g.connect(son.entree); g.connect(son.reverb);
    const v = [];
    for (let i = 0; i < 7; i++) for (const [mul2, vol] of [[1, 1], [1.5, 0.45]]) {
      const o = ctx.createOscillator(), gg = ctx.createGain(); o.frequency.value = 40; gg.gain.value = 0; o.connect(gg); gg.connect(g); o.start(); v.push({ o, g: gg, i, mul: mul2, vol });
    }
    shepard = { g, v };
  }
  function sonner(mv, t, muet) {
    const ctx = KC.son && KC.son.contexte; if (!ctx) return;
    creerNappe(); creerShepard();
    const now = ctx.currentTime;
    const ACCORDS = [[38, 45, 50, 57], [36, 43, 52, 59], [33, 45, 52, 57], [38, 45, 54, 61], [34, 41, 50, 53]];
    let acc = ACCORDS[mv];
    if (mv === 2 && Math.floor(t / 22) % 2) acc = [31, 43, 50, 55];
    let vol = [kf(t, [[0, 0], [20, 0], [60, 0.05]]), 0.06 * (1 - ss(70, 75, t) * (1 - ss(83, 85, t))) + 0.03 * ss(84, 90, t), 0.07, 0.05, kf(t, [[0, 0.05], [70, 0.035], [82, 0]])][mv];
    if (muet) vol = 0;
    nappe.g.gain.setTargetAtTime(vol, now, muet ? 0.15 : 0.8);
    nappe.voix.forEach((paire, i) => paire.forEach((o) => o.frequency.setTargetAtTime(hz(acc[i]), now, 2)));
    // IV : une montée qui ne finit jamais (glissando de Shepard), au pas du vol
    const sv = mv === 3 && !muet ? 0.05 * ss(4, 16, t) * (1 - ss(130, 146, t)) : 0;
    shepard.g.gain.setTargetAtTime(sv, now, muet ? 0.1 : 0.5);
    if (mv === 3) {
      const phase = ((t / 18) % 1 + 1) % 1;
      for (const v of shepard.v) {
        const x = v.i + phase, f = 36.7 * Math.pow(2, x) * v.mul;
        v.o.frequency.setTargetAtTime(Math.min(f, 12000), now, phase < 0.03 ? 0.001 : 0.05);
        v.g.gain.setTargetAtTime(v.vol * Math.pow(Math.sin((Math.PI * x) / 7), 2) * 0.28, now, 0.05);
      }
    }
  }
  const note = (m, f, pan) => KC.son && KC.son.celesta(m, f, pan || 0);
  /* événements : [instant, action] ; on ne rattrape pas ceux d'avant un accès direct */
  function evenements(mv) {
    const e = [], al = KC.alea(100 + mv);
    const penta = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
    const semer = (de, a, ecart, force) => { for (let t = de; t < a; t += ecart * (0.6 + al() * 0.8)) { const n = penta[(al() * penta.length) | 0], p = al() * 2 - 1; e.push([t, () => note(n, force, p)]); } };
    const secouer = (t, f) => { const x = al() - 0.5, y = al() - 0.5; e.push([t, () => KC.physique && KC.physique.secouer(x, y, f)]); };
    if (mv === 0) { e.push([1.5, () => note(74, 0.9)]); semer(14, 56, 9, 0.45); semer(58, 89, 4, 0.55); e.push([62, () => KC.son.accord([50, 57, 62, 66], 7)]); }
    if (mv === 1) {
      semer(3, 66, 5, 0.5);
      [20, 36, 52].forEach((t) => secouer(t, 0.3));
      [72, 75.5].forEach((t) => e.push([t, () => note(86, 0.3)]));
      for (let i = 0; i < 12; i++) secouer(83 + i * 0.7 + i * i * 0.09, 0.95 - i * 0.05);
      for (let i = 0; i < 46; i++) { const t = 83 + i * 0.11 + i * i * 0.004, n = penta[10 - (i % 11)] + (i > 22 ? 0 : 12), p = al() * 2 - 1; e.push([t, () => note(n, 0.75 - i * 0.008, p)]); }
      semer(100, 128, 3, 0.45);
    }
    if (mv === 2) { e.push([0.5, () => note(69, 0.8)]); semer(8, 126, 6.5, 0.4); for (let t = 16; t < 120; t += 22) e.push([t, () => KC.son.accord([43, 55, 62], 9)]); }
    if (mv === 3) { e.push([0.3, () => KC.son.accord([50, 57, 62, 66, 69, 74], 8)]); semer(20, 104, 2.6, 0.35); e.push([106, () => KC.son.accord([50, 57, 62, 66], 8)]); e.push([136, () => KC.son.cristal(0.8, 0)]); }
    if (mv === 4) { e.push([1, () => note(74, 0.6)]); [9, 19, 31].forEach((t, i) => e.push([t, () => note(81 - i * 5, 0.45)])); e.push([48, () => KC.son.cristal(0.45, 0)]); e.push([64, () => note(69, 0.35)]); e.push([84, () => KC.son.cristal(0.7, 0)]); }
    return e.sort((a, b) => a[0] - b[0]);
  }

  /* III : le bain se peint tout seul, huit gestes par seconde, rejouables à l'identique. Peu de formes, larges et lentes :
     une goutte d'ambre cernée de fines bagues, que de longues coulées étirent en un fleuve sur le bleu nuit. */
  let bainPas = 0, bainSauve = null;
  function bainScript(t) {
    const B = KC.bain; if (!B) return;
    const voulu = Math.floor(t * 8);
    let faits = 0;
    const AMBRE = 1, OR = 4, IVOIRE = 5, COBALT = 0, GRENAT = 2;
    /* une coulée : la pointe va de gauche à droite (ou l'inverse) en ondulant, pendant n gestes */
    const coulee = (k, de, n, x0, x1, y, amp, phase, larg) => {
      if (k < de || k >= de + n) return;
      const at = (u) => [lerp(x0, x1, u), y + amp * Math.sin(u * TAU + phase)];
      const a = at((k - de) / n), b = at((k - de + 1) / n);
      B.trait(a[0], a[1], (b[0] - a[0]) * 1.75, (b[1] - a[1]) * 1.75, larg, 1, 0);
    };
    while (bainPas <= voulu && faits < 240) {
      const k = bainPas++; faits++;
      if (k === 0) { B.fond('#10276e'); B.goutte(-0.42, 0, 0.2, AMBRE); continue; }
      if (k <= 112 && k % 14 === 0) { const n = k / 14; B.goutte(-0.42, 0, n % 2 ? 0.075 : 0.2 - n * 0.006, n % 2 ? [IVOIRE, COBALT, OR, GRENAT][(n >> 1) % 4] : AMBRE); }
      coulee(k, 128, 150, -0.66, 0.86, 0, 0.3, 0, 0.17);
      coulee(k, 278, 100, -0.7, 0.86, -0.04, 0.3, 0.5, 0.1);
      if (k >= 300 && k <= 370 && k % 14 === 0) { const n = (k - 300) / 14; B.goutte(0.3, -0.48, n % 2 ? 0.07 : 0.17, n % 2 ? IVOIRE : OR); }
      coulee(k, 390, 140, 0.8, -0.8, -0.34, 0.16, 1.6, 0.14);
      if (k >= 540 && k <= 596 && k % 14 === 0) { const n = (k - 540) / 14; B.goutte(-0.2, 0.52, n % 2 ? 0.065 : 0.16, n % 2 ? COBALT : AMBRE); }
      coulee(k, 610, 140, -0.8, 0.8, 0.34, 0.14, 3.6, 0.14);
      if (k > 760) { const u = (k - 760) / 8; B.tourbillon(-0.34, 0.1, 0.022 * Math.min(1, u / 6), 0.34); B.tourbillon(0.38, -0.12, -0.022 * Math.min(1, u / 6), 0.34); }
    }
  }

  /* ───────────── conduite ───────────── */
  let actif = false, mv = 0, t = 0, temps = 0, suspendu = false, libre = false, melange = 0, dernierInstant = 0, evs = [], iEv = 0, sauve = null, titre = null, minuteurTitre = 0, nefCopie = false, reflet = false, angleV = 0, vitV = 0, fini = false;
  const main = { yaw: 0, pitch: 0, vers: null, angle: null };
  let sceneCourante = null;

  function annoncer() {
    if (!titre) return;
    titre.innerHTML = '<small>' + ROMAINS[mv] + '</small><b>' + MOUVEMENTS[mv].nom + '</b><span>' + MOUVEMENTS[mv].sous + '</span>';
    titre.classList.add('on');
    clearTimeout(minuteurTitre); minuteurTitre = setTimeout(() => titre.classList.remove('on'), 6500);
  }
  function entrer(i, instant) {
    mv = borne(i | 0, 0, MOUVEMENTS.length - 1); t = instant || 0; suspendu = false; libre = false; melange = 0; fini = false; main.yaw = main.pitch = 0; main.vers = null;
    evs = evenements(mv); iEv = evs.findIndex((e) => e[0] >= t); if (iEv < 0) iEv = evs.length;
    bainPas = 0; nefCopie = false; reflet = false; angleV = 0; vitV = 0; amorce = 3;
    if (KC.bain && bainSauve) KC.bain.restaurer(bainSauve);
    if (mv === 2 && KC.bain) { KC.bain.miroirs = false; }
    dernierInstant = performance.now();
    annoncer();
  }
  function demarrer(i, instant) {
    if (!KC.nef || !gl) return;
    preparer();
    if (!actif) {
      sauve = { promenade: KC.etat.promenade, vivant: KC.etat.vivant, pieces: KC.pieces.exporter ? KC.pieces.exporter() : null, angle: KC.etat.angle };
      bainSauve = KC.bain ? KC.bain.instantane() : null;
      if (KC.bain) sauve.miroirsBain = KC.bain.miroirs;
      actif = true;
      KC.orgue && KC.orgue.ouvert && KC.orgue.fermer();
      KC.regler({ espace: 'nuit', ouvert: false, recul: 1, promenade: true, plein: KC.etat.plein });
      KC.recul.viser(1);
      if (!titre) { titre = d.createElement('div'); titre.className = 'kc-nt-titre'; d.getElementById('kc-couche').appendChild(titre); }
    }
    entrer(i || 0, instant);
  }
  function arreter() {
    if (!actif) return;
    actif = false;
    if (titre) titre.classList.remove('on');
    if (nappe) nappe.g.gain.setTargetAtTime(0, KC.son.contexte.currentTime, 0.4);
    if (shepard) shepard.g.gain.setTargetAtTime(0, KC.son.contexte.currentTime, 0.4);
    if (sauve) {
      if (sauve.pieces && KC.pieces.importer) KC.pieces.importer(sauve.pieces);
      if (KC.bain) { KC.bain.restaurer(bainSauve); KC.bain.miroirs = sauve.miroirsBain; }
      KC.regler({ promenade: sauve.promenade, vivant: sauve.vivant, angle: sauve.angle });
    }
    bainSauve = sauve = null;
    if (KC.etat.espace === 'nuit') { KC.regler({ espace: 'nef' }); if (KC.interface) KC.interface.aller('nef'); }
  }
  function pas(dt) {
    temps += dt;
    const e = KC.etat;
    if (!actif) { suivreLanterne(); return; }
    if (e.espace !== 'nuit') { arreter(); return; }
    // horloge de la partition : le temps réel, pas le nombre d'images
    const maint = performance.now();
    const reel = dernierInstant ? Math.min(0.5, (maint - dernierInstant) / 1000) : dt;
    dernierInstant = maint;
    melange = borne(melange + (libre ? dt * 2 : -dt * 0.5), 0, 1);
    if (!suspendu) {
      t += Math.max(reel, 0);
      while (iEv < evs.length && evs[iEv][0] <= t) evs[iEv++][1]();
      if (t >= MOUVEMENTS[mv].duree) {
        if (mv < MOUVEMENTS.length - 1) entrer(mv + 1);
        else { t = MOUVEMENTS[mv].duree; fini = true; }
      }
    }
    if (mv === 2) bainScript(t);
    if (mv === 2 && KC.bain) KC.bain.avancer(dt);
    if (mv === 4 && t > 40) { angleV += vitV * dt + (suspendu ? 0 : dt * 0.09 * ss(40, 55, t) * (1 - ss(82, 90, t))); vitV *= Math.exp(-1.6 * dt); }
    sonner(mv, t, suspendu);
  }

  function appliquerMain(sc) {
    if (melange <= 0) return sc;
    const c = sc.cam, F = nz(sub(c.cib, c.pos));
    const yaw = Math.atan2(-F[0], -F[2]) + main.yaw * melange, p = borne(Math.asin(borne(F[1], -1, 1)) + main.pitch * melange, -1.2, 1.5);
    c.cib = [c.pos[0] - Math.sin(yaw) * Math.cos(p), c.pos[1] + Math.sin(p), c.pos[2] - Math.cos(yaw) * Math.cos(p)];
    if (main.vers && sc.lanternes[0]) sc.lanternes[0].vers = mele(sc.lanternes[0].vers, main.vers, melange);
    return sc;
  }

  function dessiner() {
    preparer();
    const fonduDebut = ss(0, 2.5, t);
    let sc = SCORES[mv](t);
    sc = appliquerMain(sc);
    sceneCourante = sc;
    if (mv === 3) return dessinerQuatre(sc, fonduDebut);
    if (mv === 4) return dessinerCinq(sc, fonduDebut);
    rendreScene(sc, fonduDebut * (mv === 2 ? 1 - ss(126.5, 130, t) : mv === 0 ? 1 : 1 - ss(MOUVEMENTS[mv].duree - 3, MOUVEMENTS[mv].duree, t)));
  }

  /* IV : on entre dans la rose, encore et encore ; puis toute la cathédrale passe aux miroirs et tient dans la lunette */
  function dessinerQuatre(sc, debut) {
    const s = t < 4 ? 0 : (((t - 4) / 18) % 1);
    const pli = ss(106, 118, t), cadre = ss(130, 142, t);
    sc.fondu = debut * (pli > 0 ? 1 : 1);
    if (pli <= 0) return vol(sc, s, null);
    assurer();
    if (!texEcran || texEcran.w !== cible.w || texEcran.h !== cible.h) { OG.liberer(gl, texEcran); texEcran = OG.cible(gl, cible.w, cible.h, {}); gl.bindTexture(gl.TEXTURE_2D, texEcran.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); }
    vol(sc, s, texEcran.fbo);
    if (!prog.pli || prog.pliGlsl !== KC.miroirs.glsl) { prog.pli = OG.programme(gl, OG.VS_PLEIN, fsPliNef(), 'nuit-pli'); prog.pliGlsl = KC.miroirs.glsl; }
    const p = prog.pli, W = KC.vue.w, H = KC.vue.h, grand = Math.hypot(W, H) * 0.52, lunette = KC.rayonLunette() * KC.vue.dpr;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(p); gl.bindVertexArray(vide);
    KC.miroirs.uniformes(p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texEcran.tex); gl.uniform1i(p.u('uImg'), 0);
    gl.uniform2f(p.u('uTaille'), W, H); gl.uniform1f(p.u('uPli'), pli); gl.uniform1f(p.u('uRot'), (t - 106) * 0.07);
    gl.uniform1f(p.u('uRayon'), lerp(grand, lunette * lerp(1, 0.45, ss(142, 149, t)), cadre)); gl.uniform1f(p.u('uCadre'), cadre);
    gl.uniform1f(p.u('uFondu'), 1 - ss(146, 150, t));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    OG.rendre(gl);
  }

  /* V : la poire à la voûte, puis la pièce seule dans son logement */
  const vuePiece = () => ({ x: KC.vue.w / 2, y: KC.vue.h * 0.52, R: Math.min(KC.vue.w, KC.vue.h) * 0.4 });
  function copierNef() {
    // la photographie de la cathédrale de l'utilisateur, avec son vitrail, en plein midi
    const SC = KC.nef.SC, S = 768;
    const sc = scVide(); sc.jour = 1; sc.rose = 1; sc.brume = 0; sc.lanternes = [null, null, null];
    const tm = tampon(S, S);
    ombres(sc.lampe);
    scene(sc, tm, { pos: [0, 4, 30], cib: [0, 11, 0], champ: 66 }, null);
    if (!texNef) texNef = OG.cible(gl, S, S, {});
    tonalite(tm.res.tex, texNef.fbo, S, S, 1.05, 1);
    lacher(tm);
    OG.rendre(gl);
    nefCopie = true;
    return SC;
  }
  function dessinerCinq(sc, debut) {
    assurer();
    if (!nefCopie) copierNef();
    const ouvre = ss(38, 48, t);
    if (ouvre < 1) rendreScene(sc, debut);
    if (ouvre <= 0) return;
    if (!prog.piece) prog.piece = OG.programme(gl, OG.VS_PLEIN, FS_PIECE, 'nuit-piece');
    const p = prog.piece, v = vuePiece();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, KC.vue.w, KC.vue.h);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(p); gl.bindVertexArray(vide);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texNef.tex); gl.uniform1i(p.u('uNef'), 0);
    const zoom = kf(t, [[38, 2.6], [56, 1]]);
    gl.uniform2f(p.u('uC'), v.x, v.y); gl.uniform1f(p.u('uR'), v.R * zoom); gl.uniform1f(p.u('uAngle'), angleV - 0.2);
    gl.uniform1f(p.u('uTemps'), temps); gl.uniform1f(p.u('uFondu'), 1); gl.uniform1f(p.u('uOuvre'), ouvre);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    OG.rendre(gl);
    reflet = ouvre >= 1;
  }

  /* ───────────── la lanterne jouée (espace « lanterne ») ───────────── */
  const lan = { allumee: true, ouverture: 22, flou: 0, I: 1.15, vers: [0, 22.5, 10], sol: false, src: 'oculaire', entree: 0, reglages: false, roseBain: false };
  let panneau = null, prise = null, derniere = false, vivantAvant = false, camL = null;
  function suivreLanterne() {
    const on = KC.etat.espace === 'lanterne';
    if (on !== derniere) {
      derniere = on;
      if (on) { vivantAvant = KC.etat.vivant; lan.entree = 0; if (!KC.vue.portrait && lan.vers[1] > 22) lan.vers = [0, 21, 8]; KC.regler({ vivant: true }); }
      else { KC.regler({ vivant: vivantAvant }); lan.reglages = false; if (prise) { KC.physique && KC.physique.lacher(); prise = null; } }
      if (panneau) panneau.classList.toggle('on', on && lan.reglages);
    }
  }
  function sceneLanterne() {
    const sc = scVide();
    const cam = lan.sol ? { pos: [0, 0.4, 21], cib: [0, 24, 13.5], champ: KC.vue.portrait ? 92 : 76 } : { pos: [1.4, 1.65, 31], cib: [0, KC.vue.portrait ? 14.5 : 17.5, 4], champ: KC.vue.portrait ? 84 : 60 };
    if (!camL) camL = { pos: cam.pos.slice(), cib: cam.cib.slice(), champ: cam.champ };
    for (const k of ['pos', 'cib', 'champ']) camL[k] = mele(camL[k], cam[k], 0.08);
    sc.cam = { pos: camL.pos, cib: camL.cib, champ: camL.champ };
    sc.roseBain = lan.roseBain;
    if (lan.roseBain) sc.roseLum = 0.7;
    const src = lan.src === 'bain' && KC.bain ? 1 : 0;
    const o = KC.orgue && KC.orgue.ouvert ? KC.orgue.jeux() : null;
    sc.lanternes[0] = fais(lan.vers, lan.ouverture, lan.allumee ? lan.I * (o ? 0.25 + 0.85 * o[0] : 1) : 0, src, lan.flou);
    if (o) {
      // l'orgue : chaque tirette ouvre son faisceau
      if (o[1] > 0.02) sc.lanternes[1] = fais([-9, 14, 11], 20, o[1], 2, 1.5);
      if (o[2] > 0.02 && KC.bain) sc.lanternes[2] = fais([9, 14, 11], 20, o[2], 1, 0.6);
    }
    return sc;
  }
  function dessinerLanterne(dt) {
    preparer();
    lan.entree = Math.min(1, lan.entree + dt / 1.6);
    if (lan.src === 'bain' && KC.bain) KC.bain.avancer(dt);
    const sc = sceneLanterne();
    sceneCourante = sc;
    rendreScene(sc, 0.15 + 0.85 * lan.entree);
  }

  /* rayon depuis un point du canevas → premier point de la nef (lancer sur le maillage, par paquets de 48 triangles) */
  let boites = null;
  function lancer(x, y) {
    const sc = sceneCourante; if (!sc || !geo) return null;
    const B = baseVue(sc.cam.pos, sc.cam.cib, sc.cam.roulis || 0), th = Math.tan((sc.cam.champ * DEG) / 2), a = KC.vue.w / KC.vue.h;
    const nx = (2 * x) / KC.vue.w - 1, ny = (2 * y) / KC.vue.h - 1;
    const D = nz([0, 1, 2].map((i) => B.F[i] + B.R[i] * nx * th * a + B.U[i] * ny * th));
    const O = sc.cam.pos, V = geo.v, I = geo.idx, P = 48 * 3;
    if (!boites) {
      boites = new Float32Array(Math.ceil(geo.nOpaque / P) * 6);
      for (let k = 0, j = 0; k < geo.nOpaque; k += P, j += 6) {
        const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
        for (let i = k; i < Math.min(k + P, geo.nOpaque); i++) for (let c = 0; c < 3; c++) { const v = V[I[i] * 9 + c]; if (v < b[c]) b[c] = v; if (v > b[c + 3]) b[c + 3] = v; }
        boites.set(b, j);
      }
    }
    let best = 200;
    for (let k = 0, j = 0; k < geo.nOpaque; k += P, j += 6) {
      let t0 = 0, t1 = best;
      for (let c = 0; c < 3; c++) {
        const u = (boites[j + c] - O[c]) / (D[c] || 1e-9), v = (boites[j + c + 3] - O[c]) / (D[c] || 1e-9);
        t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));
      }
      if (t0 > t1) continue;
      for (let i = k; i < Math.min(k + P, geo.nOpaque); i += 3) {
        const i0 = I[i] * 9, i1 = I[i + 1] * 9, i2 = I[i + 2] * 9;
        const e1x = V[i1] - V[i0], e1y = V[i1 + 1] - V[i0 + 1], e1z = V[i1 + 2] - V[i0 + 2], e2x = V[i2] - V[i0], e2y = V[i2 + 1] - V[i0 + 1], e2z = V[i2 + 2] - V[i0 + 2];
        const px = D[1] * e2z - D[2] * e2y, py = D[2] * e2x - D[0] * e2z, pz = D[0] * e2y - D[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-9) continue;
        const tx = O[0] - V[i0], ty = O[1] - V[i0 + 1], tz = O[2] - V[i0 + 2], u = (tx * px + ty * py + tz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const h = (e2x * qx + e2y * qy + e2z * qz) / det;
        if (h > 0.05 && h < best) best = h;
      }
    }
    return best < 200 ? [0, 1, 2].map((i) => O[i] + D[i] * best) : null;
  }
  /* point de la nef → point du faisceau (disque unité) → cellule, à travers les miroirs */
  function versCellule(P) {
    const b = baseFaisceau(LAMPE, lan.vers), D = nz(sub(P, LAMPE)), z = dot(D, b.F);
    if (z < 0.1) return null;
    const k = z * Math.tan(lan.ouverture * DEG), u = dot(D, b.R) / k, v = dot(D, b.U) / k;
    if (u * u + v * v > 0.96) return null;
    const c = Math.cos(KC.etat.angle), s = Math.sin(KC.etat.angle);
    const q = KC.miroirs.replier(c * u + s * v, -s * u + c * v);
    return { cellule: [q[0], q[1]], reflets: q[2], uv: [u, v] };
  }
  function viserLampe(P) {
    if (!P) return;
    lan.vers = [borne(P[0], -11, 11), borne(P[1], 1, 24.5), borne(P[2], 0, 33)];
  }
  function gesteLanterne(g) {
    if (g.type === 'debut') {
      const P = lancer(g.x, g.y);
      prise = null;
      // attraper une forme projetée : sa pièce suit la main, à travers les miroirs
      if (P && lan.allumee && lan.src === 'oculaire') {
        const q = versCellule(P);
        const piece = q && KC.pieces.sous(q.cellule[0], q.cellule[1]);
        if (piece && KC.physique.saisir) { prise = { piece }; KC.physique.saisir(piece, q.cellule[0], q.cellule[1]); if (KC.son) KC.son.cristal(0.4, 0); return true; }
      }
      viserLampe(P);
      return true;
    }
    if (g.type === 'bouge') {
      const P = lancer(g.x, g.y);
      if (prise) { const q = P && versCellule(P); if (q) KC.physique.tirer(q.cellule[0], q.cellule[1]); }
      else viserLampe(P);
      return true;
    }
    if (g.type === 'fin') { if (prise) { KC.physique.lacher(); prise = null; } return true; }
    if (g.type === 'pincer') { lan.ouverture = borne(lan.ouverture * Math.pow(g.echelle || 1, 0.15), 6, 38); return true; }
    if (g.type === 'tap') { if (!prise) viserLampe(lancer(g.x, g.y)); return true; }
    return true;
  }

  /* pendant la Nuit : la main regarde et déplace la lumière (« prendre la main »), ou tourne la pièce (V) */
  let glisse = false;
  function gesteNuit(g) {
    if (mv === 4 && t > 40) {
      const v = vuePiece();
      if (g.type === 'bouge') { vitV = 0; const da = ((g.x - v.x) * (g.dy || 0) - (g.y - v.y) * (g.dx || 0)) / Math.max(v.R * v.R * 0.1, (g.x - v.x) ** 2 + (g.y - v.y) ** 2); angleV += da; }
      if (g.type === 'tap' && reflet && Math.hypot(g.x - v.x - 0.03 * v.R, g.y - v.y + 0.06 * v.R) < v.R * 0.3) toucherBulle();
      return true;
    }
    if (g.type === 'debut') glisse = true;
    if (g.type === 'bouge') {
      if (!libre) { libre = true; KC.interface && KC.interface.toast('Tu as la main. « Partition » la lui rend.'); }
      const k = (sceneCourante ? sceneCourante.cam.champ : 70) * DEG / KC.vue.h;
      main.yaw += (g.dx || 0) * k; main.pitch -= (g.dy || 0) * k;
    }
    if (g.type === 'tap' && libre) main.vers = lancer(g.x, g.y) || main.vers;
    if (g.type === 'fin') glisse = false;
    return true;
  }
  function toucherBulle() {
    KC.son && KC.son.cristal(0.8, 0);
    arreter();
    if (KC.nef.allerA) KC.nef.allerA('centre');
  }

  /* ───────────── boutons et panneau ───────────── */
  function boutonsNuit() {
    const l = [
      { id: 'n-susp', nom: suspendu ? 'Reprendre' : 'Pause', actif: suspendu, faire: () => { suspendu = !suspendu; dernierInstant = performance.now(); } },
      { id: 'n-prec', nom: '‹ ' + ROMAINS[Math.max(0, mv - 1)], faire: () => entrer(t > 8 ? mv : mv - 1) },
      { id: 'n-suiv', nom: ROMAINS[Math.min(4, mv + 1)] + ' ›', faire: () => { if (mv < 4) entrer(mv + 1); } },
      { id: 'n-main', nom: libre ? 'Partition' : 'Ma main', actif: libre, faire: () => { libre = !libre; if (!libre) { main.yaw = main.yaw % TAU; } else { main.yaw = main.pitch = 0; main.vers = null; melange = 0; } } }
    ];
    if (mv === 4 && t > 45) l.splice(1, 3, { id: 'n-bulle', nom: 'Toucher la bulle', faire: toucherBulle }, { id: 'n-encore', nom: 'Une perle de plus', faire: () => entrer(1, 0) });
    return l;
  }
  function construirePanneau() {
    panneau = d.createElement('div'); panneau.className = 'kc-nt-reg';
    for (const [nom, k, min, max, pas2] of [['Ouverture', 'ouverture', 6, 38, 1], ['Netteté (flou)', 'flou', 0, 6, 0.1], ['Intensité', 'I', 0.2, 2.2, 0.05]]) {
      const l = d.createElement('label'); l.textContent = nom;
      const i = d.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = pas2; i.value = lan[k];
      i.addEventListener('input', () => { lan[k] = +i.value; });
      l.appendChild(i); panneau.appendChild(l);
    }
    d.getElementById('kc-couche').appendChild(panneau);
  }
  function boutonsLanterne() {
    const l = [
      { id: 'l-lampe', nom: lan.allumee ? 'Éteindre' : 'Allumer', actif: lan.allumee, faire: () => { lan.allumee = !lan.allumee; } },
      { id: 'l-sol', nom: 'Allongé', actif: lan.sol, faire: () => { lan.sol = !lan.sol; } },
      { id: 'l-reg', nom: 'Réglages', actif: lan.reglages, faire: () => { lan.reglages = !lan.reglages; if (!panneau) construirePanneau(); panneau.classList.toggle('on', lan.reglages); } }
    ];
    if (KC.bain) l.push({ id: 'l-src', nom: lan.src === 'bain' ? 'Le bain' : 'Le tube', faire: () => { lan.src = lan.src === 'bain' ? 'oculaire' : 'bain'; } });
    if (KC.orgue) l.push({ id: 'l-orgue', nom: 'Orgue', actif: KC.orgue.ouvert, faire: () => (KC.orgue.ouvert ? KC.orgue.fermer() : KC.orgue.ouvrir()) });
    if (lan.roseBain) l.push({ id: 'l-rose', nom: 'Ma rose', faire: () => { lan.roseBain = false; } });
    return l;
  }

  /* la lanterne et la nuit prennent la main sur la nef par ses calques (CONTRAT.md §5) */
  let branche = false;
  function brancher() {
    if (branche || !KC.nef) return;
    branche = true;
    KC.nef.calque('lanterne', { actif: () => !actif && KC.etat.espace === 'lanterne', dessiner: dessinerLanterne, geste: gesteLanterne, boutons: boutonsLanterne, cadran: false });
    KC.nef.calque('nuit', { actif: () => actif, dessiner, geste: gesteNuit, boutons: boutonsNuit, cadran: false });
    const st = d.createElement('style');
    st.textContent = '.kc-nt-titre{position:absolute;left:0;right:0;top:19%;text-align:center;opacity:0;transition:opacity 2.2s;pointer-events:none;font-family:var(--v-serif,Georgia,serif);text-shadow:0 1px 3px #000,0 2px 12px #000,0 0 30px #000,0 0 60px #000;padding:0 16px}' +
      '.kc-nt-titre.on{opacity:.95}.kc-nt-titre small{display:block;color:var(--kc-or);letter-spacing:.12em}.kc-nt-titre b{display:block;font-weight:400;font-size:24px;margin:4px 0}.kc-nt-titre span{font-size:13px;opacity:.8}' +
      '.kc-nt-reg{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(74px + var(--kc-bas));display:none;width:min(340px,calc(100% - 24px));padding:10px 16px;border-radius:20px;background:var(--kc-voile);border:1px solid #d8ac5c40;pointer-events:auto}' +
      '.kc-nt-reg.on{display:block}.kc-nt-reg label{display:block;font-size:12px}.kc-nt-reg input{width:100%;height:32px;accent-color:var(--kc-or);touch-action:none}';
    d.head.appendChild(st);
  }

  KC.nuit = {
    sources: () => [[VS, FS_NEF, 'nuit'], [VS_ROSE, fsRose(), 'nuit-rose'], [KC.vitrail.gl.VS_PLEIN, FS_TON, 'nuit-ton'], ['#version 300 es\nlayout(location=0) in vec3 aP; uniform mat4 uM; void main(){ gl_Position = uM * vec4(aP, 1.); }', '#version 300 es\nprecision mediump float; void main(){}', 'nuit-ombre'], [KC.vitrail.gl.VS_PLEIN, fsPliNef(), 'nuit-pli'], [KC.vitrail.gl.VS_PLEIN, FS_PIECE, 'nuit-piece']],
    init, pas, demarrer, arreter, MOUVEMENTS,
    get actif() { return actif; },
    redim() { lacher(cible); cible = null; cleOmbre = ''; },
    aller(i, instant) { if (!actif) demarrer(i, instant); else entrer(i, instant); },
    get instant() { return { mouvement: mv, t, suspendu, fini, libre }; },
    lanterne: lan,
    source(s) { lan.src = s; },
    vitrailBain() { lan.roseBain = true; lan.src = 'bain'; if (KC.interface) { KC.interface.aller('lanterne'); KC.interface.toast('Ta feuille est montée dans la rose.'); } },
    viserLampe, lancer, versCellule
  };
})();

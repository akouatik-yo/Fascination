/* Voyages — briques/feu · les shaders (WebGL2, GLSL ES 3.00)
   Fluide « stable fluids » (Stam 1999) avec confinement de la vorticité (Fedkiw, Stam, Jensen 2001),
   chimie de combustion simplifiée (combustible, chaleur, suie, vapeur, sels), lumière par la loi de Planck.
   Base : le feu de Fascinations (s-feu.js), étendu ici pour les scènes Front de feu et Boule de feu,
   les huit outils, des étincelles en quadrilatères doux et un halo à pyramide de mip (sans carrés).
   Code tiers : psrdnoise 3D (Gustavson et McEwan, MIT, voir LICENCE-psrdnoise-MIT.txt). */
(function () {
  'use strict';

  // triangle plein écran sans attribut
  const VS = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

  const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; precision highp int;
in vec2 vUv;
// hachage entier PCG (Jarzynski et Olano 2020), le même que le moteur de Fascinations : robuste loin de l'origine
uint pcgU(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float alea(vec2 p){ uvec2 u = floatBitsToUint(p); return float(pcgU(u.x ^ pcgU(u.y))) * (1. / 4294967296.); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(alea(i), alea(i + vec2(1, 0)), u.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

  /* psrdnoise 3D — (c) 2021 Stefan Gustavson et Ian McEwan, licence MIT, https://github.com/stegu/psrdnoise
     (version 2021-12-02, sans la périodicité, inutile ici). Bruit simplexe dont les gradients tournent d'un
     angle alpha : en faisant varier alpha, le motif « coule » sur place sans translation du domaine. */
  const PSRD = `
vec4 psrdPermute(vec4 i){ vec4 im = mod(i, 289.); return mod(((im * 34.) + 10.) * im, 289.); }
float psrdnoise(vec3 x, float alpha, out vec3 gradient){
  const mat3 M = mat3(0., 1., 1., 1., 0., 1., 1., 1., 0.);
  const mat3 Mi = mat3(-.5, .5, .5, .5, -.5, .5, .5, .5, -.5);
  vec3 uvw = M * x; vec3 i0 = floor(uvw), f0 = fract(uvw);
  vec3 g_ = step(f0.xyx, f0.yzz), l_ = 1. - g_;
  vec3 g = vec3(l_.z, g_.xy), l = vec3(l_.xy, g_.z);
  vec3 o1 = min(g, l), o2 = max(g, l);
  vec3 i1 = i0 + o1, i2 = i0 + o2, i3 = i0 + vec3(1.);
  vec3 v0 = Mi * i0, v1 = Mi * i1, v2 = Mi * i2, v3 = Mi * i3;
  vec3 x0 = x - v0, x1 = x - v1, x2 = x - v2, x3 = x - v3;
  vec4 hash = psrdPermute(psrdPermute(psrdPermute(vec4(i0.z, i1.z, i2.z, i3.z)) + vec4(i0.y, i1.y, i2.y, i3.y)) + vec4(i0.x, i1.x, i2.x, i3.x));
  vec4 theta = hash * 3.883222077, sz = hash * -.006920415 + .996539792, psi = hash * .108705628;
  vec4 Ct = cos(theta), St = sin(theta), szp = sqrt(max(1. - sz * sz, 0.));
  vec4 px = Ct * szp, py = St * szp, pz = sz;
  vec4 Sp = sin(psi), Cp = cos(psi), Ctp = St * Sp - Ct * Cp;
  vec4 qx = mix(Ctp * St, Sp, sz), qy = mix(-Ctp * Ct, Cp, sz), qz = -(py * Cp + px * Sp);
  vec4 Sa = vec4(sin(alpha)), Ca = vec4(cos(alpha));
  vec4 gx = Ca * px + Sa * qx, gy = Ca * py + Sa * qy, gz = Ca * pz + Sa * qz;
  vec3 g0 = vec3(gx.x, gy.x, gz.x), g1 = vec3(gx.y, gy.y, gz.y), g2 = vec3(gx.z, gy.z, gz.z), g3 = vec3(gx.w, gy.w, gz.w);
  vec4 w = max(.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.);
  vec4 w2 = w * w, w3 = w2 * w;
  vec4 gdotx = vec4(dot(g0, x0), dot(g1, x1), dot(g2, x2), dot(g3, x3));
  vec4 dw = -6. * w2 * gdotx;
  gradient = 39.5 * (w3.x * g0 + dw.x * x0 + w3.y * g1 + dw.y * x1 + w3.z * g2 + dw.z * x2 + w3.w * g3 + dw.w * x3);
  return 39.5 * dot(w3, gdotx);
}
`;

  // filtrage B-spline cubique en 4 lectures bilinéaires : la grille du fluide ne se voit plus en losanges
  const BSPLINE = `
vec4 bspline(sampler2D t, vec2 uv, vec2 n){
  vec2 p = uv * n - .5, f = fract(p), i = p - f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - 3. * f + 3. * f2 - f3) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w2 = (1. + 3. * f + 3. * f2 - 3. * f3) / 6., w3 = f3 / 6.;
  vec2 s0 = w0 + w1, s1 = w2 + w3;
  vec2 t0 = (i - .5 + w1 / s0) / n, t1 = (i + 1.5 + w3 / s1) / n;
  return s0.y * (s0.x * texture(t, vec2(t0.x, t0.y)) + s1.x * texture(t, vec2(t1.x, t0.y)))
       + s1.y * (s0.x * texture(t, vec2(t0.x, t1.y)) + s1.x * texture(t, vec2(t1.x, t1.y)));
}
`;

  // déclarations partagées : éléments qui brûlent (bûches), impulsions des outils, foyers du front
  const EMIT_DECL = `
uniform int uN; uniform vec4 uEA[12]; uniform vec4 uEB[12]; uniform vec4 uEG[12]; uniform vec4 uEI[12]; uniform vec4 uEC[12];
uniform int uNI; uniform vec4 uIA[8]; uniform vec4 uIB[8]; uniform vec4 uIC[8];
uniform vec4 uFoci[7];
uniform int uScene; uniform vec3 uSph;
// front de feu : x hauteur de la ligne de feu dans l'herbe (part de l'écran), y hauteur visée des flammes au-dessus d'elle, z largeur/hauteur de l'écran
uniform vec3 uSol;
float solX(float x){ x *= uSol.z; return uSol.x + .007 * sin(x * 5.3 + 1.) + .004 * sin(x * 13.1 + 4.) + .002 * sin(x * 31.); }
`;
  // uEA : extrémités (px) · uEB : rayon, essence, flamme, retournée · uEG : charbon, braise, humidité, graine
  // uEI : combustible, flamme pilote, fumée, graine · uEC : sel (rgb), vapeur
  // uIA : x, y, rayon (px), sorte · uIB : direction (dans le repère du fluide), force, vitesse (cellules/s) · uIC : couleur

  const FS = {
    advect: HEAD + `
uniform sampler2D uVel, uSrc; uniform vec2 uVt; uniform float uDt; uniform vec4 uKeep;
out vec4 o;
void main(){
  vec2 v1 = texture(uVel, vUv).xy;
  vec2 vm = texture(uVel, vUv - .5 * uDt * v1 * uVt).xy;   // Runge-Kutta d'ordre 2 : les tourbillons tiennent mieux
  o = texture(uSrc, vUv - uDt * vm * uVt) * uKeep;
}`,

    advect2: HEAD + `
uniform sampler2D uVel, uS, uC; uniform vec2 uVt, uRes; uniform float uDt, uTop; uniform vec4 uKeepS, uKeepC;
uniform int uScene; uniform vec3 uSph;
layout(location = 0) out vec4 oS; layout(location = 1) out vec4 oC;
void main(){
  vec2 v1 = texture(uVel, vUv).xy;
  vec2 vm = texture(uVel, vUv - .5 * uDt * v1 * uVt).xy;
  vec2 q = vUv - uDt * vm * uVt;
  float edge;
  if (uScene == 2){ vec2 d = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y) - uSph.xy; edge = smoothstep(uSph.z * 2.3, uSph.z * 3.6, length(d)); }
  else edge = smoothstep(.84, 1., vUv.y);
  float top = mix(1., uTop, edge);
  oS = texture(uS, q) * uKeepS * top; oC = texture(uC, q) * uKeepC * top;
}`,

    curl: HEAD + `
uniform sampler2D uVel; uniform vec2 uVt; out vec4 o;
void main(){
  float L = texture(uVel, vUv - vec2(uVt.x, 0.)).y, R = texture(uVel, vUv + vec2(uVt.x, 0.)).y;
  float B = texture(uVel, vUv - vec2(0., uVt.y)).x, T = texture(uVel, vUv + vec2(0., uVt.y)).x;
  o = vec4(.5 * (R - L - T + B), 0., 0., 1.);
}`,

    force: HEAD + EMIT_DECL + `
uniform sampler2D uVel, uCurl, uS; uniform vec2 uVt, uRes, uCell; uniform float uDt, uBuoy, uWeight, uVort, uTurb, uTime, uDrag, uJet, uVmax;
uniform vec2 uWind;
out vec4 o;
void main(){
  vec2 v = texture(uVel, vUv).xy;
  vec4 s = texture(uS, vUv);
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  float heat = s.r + .35 * s.a;
  float rS = 0., outS = 1.;
  if (uScene == 2){
    // boule : l'air chaud fuit le cœur dans toutes les directions (poussée radiale), sans pesanteur
    vec2 d = p - uSph.xy; rS = length(d);
    vec2 rd = rS > 1e-3 ? vec2(d.x, -d.y) / rS : vec2(0., 1.);
    outS = smoothstep(uSph.z * .55, uSph.z * .95, rS);
    v += rd * uDt * uBuoy * (heat + .4 * s.g) * outS;
    if (rS < uSph.z * .58) v *= exp(-4.5 * uDt);
  } else {
    // poussée d'Archimède (approximation de Boussinesq) : l'air chaud et la vapeur montent, la suie pèse
    v.y += uDt * (uBuoy * heat - uWeight * s.b);
  }
  // confinement de la vorticité : rend aux tourbillons l'énergie que la grille leur fait perdre
  float L = texture(uCurl, vUv - vec2(uVt.x, 0.)).x, R = texture(uCurl, vUv + vec2(uVt.x, 0.)).x;
  float B = texture(uCurl, vUv - vec2(0., uVt.y)).x, T = texture(uCurl, vUv + vec2(0., uVt.y)).x, C = texture(uCurl, vUv).x;
  vec2 f = .5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  f /= length(f) + 1e-4; f *= uVort * C * (.55 + .9 * smoothstep(.08, .7, s.r)); f.y = -f.y;
  v += f * uDt;
  // turbulence : rotationnel d'un bruit, plus fort là où il fait chaud
  vec2 q = vec2(vUv.x * uRes.x / uRes.y, vUv.y) * 8. + vec2(0., -uTime * 1.6);
  float e = .04, n0 = fbm(q), nx = fbm(q + vec2(e, 0.)), ny = fbm(q + vec2(0., e));
  v += vec2(ny - n0, n0 - nx) / e * uTurb * smoothstep(.04, .6, s.r) * uDt;
  // courant d'air (tirage) : plie ce qui est chaud ou chargé de fumée ; autour de la boule seulement au-dehors
  float matter = smoothstep(0., .3, s.r + s.b + s.a);
  v += uWind * uDt * matter * (uScene == 2 ? smoothstep(uSph.z * .85, uSph.z * 1.5, rS) : 1.);
  if (uScene == 1){
    // front : les foyers les plus vifs lancent des colonnes montantes
    float ySol = vUv.y - solX(vUv.x);
    for (int i = 0; i < 7; i++){
      vec4 F = uFoci[i];
      float dx = (vUv.x - F.x) / max(.03, F.z * .85);
      v.y += exp(-dx * dx) * max(0., F.y - .35) * smoothstep(.4, .0, ySol) * uJet * uDt;
    }
  }
  if (uScene == 1){
    // le sol freine l'air qui le longe : sans ce frottement, le confinement de la vorticité nourrit
    // sur toute la largeur un vent latéral qui s'emballe (une couche cisaillée sans fin)
    float ySol = vUv.y - solX(vUv.x);
    v.x *= exp(-uDt * (.3 + 1.2 * smoothstep(.15, 0., ySol)));
    v *= exp(-uDt * 3. * smoothstep(.05 / uSol.z, 0., min(vUv.x, 1. - vUv.x)));   // les flammes ne grimpent pas le long des bords de l'écran
    v *= smoothstep(-.012, .008, ySol);                                             // sous la ligne de feu : la terre
  }
  if (uScene == 0){
    // les bûches freinent l'air qui les traverse
    for (int i = 0; i < 12; i++){
      if (i >= uN) break;
      vec2 a = uEA[i].xy, b = uEA[i].zw, ab = b - a; float r = uEB[i].x;
      float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1.), 0., 1.);
      float dd = length(p - a - ab * h) - r * .85;
      v *= mix(1., exp(-10. * uDt), 1. - smoothstep(-r * .2, r * .15, dd));
    }
  }
  // les outils : souffle, eau, essence, pétard, sels, lycopode, comète
  for (int i = 0; i < 8; i++){
    if (i >= uNI) break;
    vec4 A = uIA[i], Bi = uIB[i];
    float r = max(A.z, 2.); int k = int(A.w + .5);
    vec2 d = p - A.xy; float dist = length(d), nd = dist / r;
    if (nd > 2.6) continue;
    float g = exp(-nd * nd * 2.1);
    vec2 od = dist > .5 ? vec2(d.x, -d.y) / dist : vec2(0., 1.);
    vec2 dir = Bi.xy; float str = Bi.z, sp = Bi.w;
    if (k == 1) v += dir * g * str * sp;
    else if (k == 2) v += (od * .72 + dir * .95) * g * str * sp * .5;
    else if (k == 3) v += (od * .45 + dir * 1.15) * g * str * sp * .45;
    else if (k == 4){ float ring = exp(-pow(abs((nd - .55) / .48), 2.)); v += (od * 1.85 + dir * .45) * (g * .7 + ring * .9) * str * sp * .8; }
    else if (k == 5) v += dir * g * str * sp * .12;
    else if (k == 6){ float ring = exp(-pow(abs((nd - .62) / .42), 2.)); vec2 tg = vec2(-od.y, od.x); v += (od * 1.15 + tg * .65 + dir * .95) * (g * .5 + ring * .9) * str * sp * .55; }
    else if (k == 7) v += (od * .35 + dir * .65) * g * str * sp * .25;
  }
  float sp = length(v); if (sp > uVmax) v *= uVmax / sp;   // garde-fou
  o = vec4(v * uDrag, 0., 1.);
}`,

    div: HEAD + `
uniform sampler2D uVel; uniform vec2 uVt; uniform float uWall; out vec4 o;
void main(){
  vec2 C = texture(uVel, vUv).xy;
  float L = texture(uVel, vUv - vec2(uVt.x, 0.)).x, R = texture(uVel, vUv + vec2(uVt.x, 0.)).x;
  float B = texture(uVel, vUv - vec2(0., uVt.y)).y, T = texture(uVel, vUv + vec2(0., uVt.y)).y;
  if (uWall > .5 && vUv.y - uVt.y < 0.) B = -C.y;   // un sol : l'air ne le traverse pas
  if (uWall > 1.5){ if (vUv.x - uVt.x < 0.) L = -C.x; if (vUv.x + uVt.x > 1.) R = -C.x; }   // front : des parois sur les côtés
  o = vec4(.5 * (R - L + T - B), 0., 0., 1.);
}`,

    jacobi: HEAD + `
uniform sampler2D uP, uDiv; uniform vec2 uVt; uniform float uWall; out vec4 o;
void main(){
  float L = texture(uP, vUv - vec2(uVt.x, 0.)).x, R = texture(uP, vUv + vec2(uVt.x, 0.)).x;
  float B = texture(uP, vUv - vec2(0., uVt.y)).x, T = texture(uP, vUv + vec2(0., uVt.y)).x;
  if (vUv.y + uVt.y > 1.) T = 0.;                          // le haut est ouvert : la fumée s'échappe
  float Cp = texture(uP, vUv).x;
  if (uWall > 1.5){ if (vUv.x - uVt.x < 0.) L = Cp; if (vUv.x + uVt.x > 1.) R = Cp; }   // front : parois (Neumann)
  else { if (vUv.x - uVt.x < 0.) L = 0.; if (vUv.x + uVt.x > 1.) R = 0.; }          // côtés ouverts : l'air frais entre
  if (uWall < .5 && vUv.y - uVt.y < 0.) B = 0.;              // boule : ouvert aussi par le bas
  o = vec4((L + R + B + T - texture(uDiv, vUv).x) * .25, 0., 0., 1.);
}`,

    grad: HEAD + `
uniform sampler2D uP, uVel; uniform vec2 uVt; uniform float uWall; out vec4 o;
void main(){
  float L = texture(uP, vUv - vec2(uVt.x, 0.)).x, R = texture(uP, vUv + vec2(uVt.x, 0.)).x;
  float B = texture(uP, vUv - vec2(0., uVt.y)).x, T = texture(uP, vUv + vec2(0., uVt.y)).x;
  if (vUv.y + uVt.y > 1.) T = 0.;
  float Cp = texture(uP, vUv).x;
  if (uWall > 1.5){ if (vUv.x - uVt.x < 0.) L = Cp; if (vUv.x + uVt.x > 1.) R = Cp; }
  else { if (vUv.x - uVt.x < 0.) L = 0.; if (vUv.x + uVt.x > 1.) R = 0.; }
  if (uWall < .5 && vUv.y - uVt.y < 0.) B = 0.;
  o = vec4(texture(uVel, vUv).xy - .5 * vec2(R - L, T - B), 0., 1.);
}`,

    inject: HEAD + PSRD + EMIT_DECL + `
uniform sampler2D uS, uC; uniform vec2 uRes; uniform float uDt, uTime, uFuelK, uInt, uDraft;
uniform vec4 uBed, uBedK; uniform vec4 uRev[6];
layout(location = 0) out vec4 oS; layout(location = 1) out vec4 oC;
void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  vec4 s = texture(uS, vUv), c = texture(uC, vUv);
  float damp = clamp(1. - s.a * .65, .1, 1.);   // la vapeur étouffe localement
  if (uScene == 0){
    for (int i = 0; i < 12; i++){
      if (i >= uN) break;
      vec4 A = uEA[i], B = uEB[i], I = uEI[i];
      float r = B.x;
      // les gaz de pyrolyse sortent en langues au-dessus du bois
      vec2 a = A.xy, b = A.zw, ab = b - a; float Lg = max(length(ab), 1.);
      float h = clamp(dot(p - a, ab) / (Lg * Lg), 0., 1.); vec2 n = p - (a + ab * h); float d = length(n);
      float shell = (1. - smoothstep(r, r * 1.5, d)) * smoothstep(r * .55, r * .95, d);
      float up = 1. - smoothstep(-.55, .3, n.y / max(d, 1e-3));
      float tong = smoothstep(.3, .85, vnoise(vec2(h * Lg / (r * 1.15) + I.w * 13., uTime * 1.7 + I.w * 7.)));
      float w = shell * up * (.45 + .8 * tong);
      if (w < 1e-4) continue;
      float fuel = I.x * w * uDt * uFuelK * damp;
      s.g += fuel;
      s.r = max(s.r, I.y * w * damp);
      s.b += I.z * w * uDt;
      s.a += uEC[i].a * w * uDt;
      c.rgb += uEC[i].rgb * fuel;
    }
    // lit de braises : il entretient une flamme pilote et un peu de gaz
    if (uBed.z > 0.){
      vec2 q = (p - uBed.xy) / uBed.zw;
      float w = max(0., 1. - dot(q, q)) * smoothstep(.0, .5, -q.y + .6);
      float br = .55 + .45 * vnoise(vec2(p.x * .03, uTime * .7));
      s.r = max(s.r, uBedK.x * w * br * damp);
      s.g += uBedK.y * w * br * uDt * uFuelK * damp;
      for (int i = 0; i < 6; i++){
        vec4 R = uRev[i]; if (R.w <= .01) continue;
        vec2 dd = p - R.xy; float wr = exp(-dot(dd, dd) / (R.z * R.z)) * R.w;
        s.r = max(s.r, .7 * wr * damp); s.g += 1.2 * wr * uDt * damp;
      }
    }
  } else if (uScene == 1){
    // front de feu : sept foyers qui s'intensifient, se creusent et fusionnent d'un bord à l'autre
    float en = 0., tall = 0., large = smoothstep(.8, 1.7, uSol.z);   // écran large : sept foyers ne suffisent pas à couvrir la ligne, ils s'élargissent et l'herbe entre eux brûle plus haut
    for (int i = 0; i < 7; i++){
      vec4 F = uFoci[i];
      float dx = (vUv.x - F.x) / max(.025, F.z * (1. + .4 * large)), bell = exp(-dx * dx);
      en += bell * F.y * (.72 + .28 * sin(uTime * 4.2 + F.w + vUv.x * 18.));
      tall = max(tall, bell * max(0., F.y - .65));
    }
    float sh = uTime * (.28 + .45 * uDraft);
    float n1 = fbm(vec2(vUv.x * 9.5 * uRes.x / uRes.y - sh, uTime * .9));
    float n2 = vnoise(vec2(vUv.x * 26. * uRes.x / uRes.y - sh * 1.6, uTime * 2.3));
    float base = .16 + .34 * smoothstep(.35, .8, n1) + large * (.12 + .5 * smoothstep(.3, .7, n1));   // l'herbe brûle partout, bas là où aucun foyer ne passe
    float hE = .02 + clamp(en * .03, 0., .07), ySol = vUv.y - solX(vUv.x);
    float band = smoothstep(hE + .025, 0., ySol) * smoothstep(-.006, .002, ySol);
    // des langues séparées : le combustible sort par flammèches qui naissent, glissent et meurent
    float ax = vUv.x * uRes.x / uRes.y;
    float lang = smoothstep(.38, .72, vnoise(vec2(ax * 16. - sh * 2., uTime * .9))) * (.6 + .4 * vnoise(vec2(ax * 5. + 3.1, uTime * .5)));
    float lit = clamp(base + en * .9, 0., 1.6) * (.25 + .75 * lang);
    float total = band * lit + smoothstep(.62, .95, n2) * smoothstep(.06, 0., ySol) * smoothstep(-.006, .002, ySol) * .4;
    s.g += total * uDt * uFuelK * 8. * damp;
    s.r += total * uDt * uFuelK * 2.2 * damp;   // la chaleur du front entretient l'allumage, quel que soit le mélange
    s.r = max(s.r, band * smoothstep(.08, .5, lit) * (.55 + .35 * tall) * damp);
    // au-dessus de la hauteur visée, l'air frais dilue ce qui n'a pas brûlé : ni nuage de feu détaché, ni écran envahi
    float haut = smoothstep(uSol.y * .75, uSol.y * 1.6, ySol);
    s.rg *= exp(-uDt * vec2(1.6, 5.) * haut);
    s *= smoothstep(-.02, -.004, ySol);
  } else {
    // boule : une coquille de combustible qui jaillit en éruptions ; un cœur chaud au centre
    vec2 d = p - uSph.xy; float r = length(d); vec2 dir = d / max(r, 1e-3);
    float shell = exp(-pow(abs((r - uSph.z) / (uSph.z * .24)), 2.));
    if (shell > .002){
      float rot = uTime * .28; mat2 Rm = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
      vec3 g1, g2;
      float n1 = psrdnoise(vec3(Rm * dir * 2.9, uTime * .72), uTime * 1.1, g1);
      float n2 = psrdnoise(vec3(dir * 6.4, -uTime * 1.35 + 11.4), -uTime * 1.8, g2);
      float erupt = smoothstep(-.32, .72, n1 * .65 + n2 * .35), jet = smoothstep(.42, .9, n2);
      float emit = shell * (.34 + 1.25 * erupt + .55 * jet);
      s.g += emit * uDt * uFuelK * 3.2 * damp;
      s.r = max(s.r, shell * .55 * damp);
    }
    s.r = max(s.r, smoothstep(uSph.z * 1.02, uSph.z * .65, r) * (.6 + .45 * uInt) * damp);
  }
  // les outils
  for (int i = 0; i < 8; i++){
    if (i >= uNI) break;
    vec4 A = uIA[i], Bi = uIB[i]; vec3 col = uIC[i].rgb;
    float r = max(A.z, 2.); int k = int(A.w + .5);
    vec2 d = p - A.xy; float nd = length(d) / r;
    if (nd > 2.6) continue;
    float g = exp(-nd * nd * 2.1), str = Bi.z;
    if (k == 1){ s.r += g * str * .5 * smoothstep(.15, .65, s.r); }                     // souffle : l'oxygène attise
    else if (k == 2){                                                                     // eau : éteint, vaporise
      float qn = clamp(g * str * .92, 0., .95);
      s.r *= 1. - qn * .88; s.g *= 1. - qn * .92; s.a += g * str * 1.7; c.rgb *= 1. - qn * .5;
    } else if (k == 3){ s.g += g * str * 1.5; s.r = max(s.r, g * str * 1.1); c.a += g * str * .5; }   // essence
    else if (k == 4){ float ring = exp(-pow(abs((nd - .55) / .48), 2.)); s.r += g * str * 1.4; s.b += (g + ring * .5) * str * .5; }   // pétard
    else if (k == 5){ c.rgb += col * g * str * .55; s.r = max(s.r, g * str * .5); s.g += g * str * .3; }                       // sels
    else if (k == 6){ float ring = exp(-pow(abs((nd - .62) / .42), 2.)); s.g += (g * .5 + ring * .9) * str * .9; s.r = max(s.r, (g * .5 + ring * .9) * str * .9); }   // lycopode
    else if (k == 7){ s.r += g * str * .6; s.g += g * str * .3; c.rgb += col * g * str * .12; }                                // comète
  }
  oS = clamp(s, vec4(0.), vec4(3., 3., 2., 3.)); oC = clamp(c, vec4(0.), vec4(4.));
}`,

    react: HEAD + `
uniform sampler2D uS, uC; uniform vec2 uSt; uniform float uDt, uO2, uIgn, uBurn, uHeat, uSoot, uRad, uConv, uVent; uniform vec4 uDiff;
layout(location = 0) out vec4 oS; layout(location = 1) out vec4 oC;
void main(){
  vec4 s = texture(uS, vUv), c = texture(uC, vUv);
  vec4 lap = texture(uS, vUv + vec2(uSt.x, 0.)) + texture(uS, vUv - vec2(uSt.x, 0.)) + texture(uS, vUv + vec2(0., uSt.y)) + texture(uS, vUv - vec2(0., uSt.y)) - 4. * s;
  s += min(uDiff * uDt, vec4(.22)) * lap;   // diffusion moléculaire
  float T = max(s.r, 0.), F = max(s.g, 0.);
  float pm = clamp(c.a / max(F, 1e-4), 0., 1.);   // part du combustible déjà mélangée à l'air
  float ign = smoothstep(uIgn, uIgn + .12, T);
  float rate = uBurn * (1. + 3. * pm) * uO2 * uVent * ign;
  float burn = F * (1. - exp(-rate * uDt));
  float keep = F > 1e-5 ? (F - burn) / F : 0.;
  s.g = F - burn; c.a *= keep;
  s.r = T + burn * uHeat * (.85 + .5 * pm);
  s.b += burn * uSoot * (1. - pm) * (1.6 - .6 * min(uO2, 1.5)) * uVent;        // la suie naît des flammes riches
  s.b *= exp(-uDt * .8 * smoothstep(.8, 1.25, T) * min(uO2, 1.5));            // et brûle au sommet de la flamme
  s.r -= uDt * (uRad * T * T * T * T + uConv * T);                             // rayonnement (T⁴) et mélange avec l'air frais
  s.r = max(s.r - s.a * .7 * uDt, 0.);
  oS = max(s, vec4(0.)); oC = max(c, vec4(0.));
}`,

    // étincelles : l'état vit dans des textures (position, vitesse / vie, température, sorte / teinte)
    part: HEAD + EMIT_DECL + `
uniform sampler2D uP, uQ, uT, uVel; uniform vec2 uRes, uCell; uniform float uDt, uTime, uG, uSpawnK, uShellK;
uniform vec4 uEK[12];
uniform int uNB; uniform vec4 uBA[6]; uniform vec4 uBB[6]; uniform vec4 uBC[6];
layout(location = 0) out vec4 oP; layout(location = 1) out vec4 oQ; layout(location = 2) out vec4 oT;
void main(){
  vec4 P = texture(uP, vUv), Q = texture(uQ, vUv), Tn = texture(uT, vUv);
  if (Q.x <= 0.){
    float h1 = alea(vUv * 913.1 + uTime * 17.3), h2 = alea(vUv * 377.7 + uTime * 23.1 + 5.), h3 = alea(vUv * 251.3 - uTime * 13.7 + 9.), h4 = alea(vUv * 619.9 + uTime * 7.9 + 2.);
    vec2 pos = vec2(0.), vel = vec2(0.); bool born = false; vec4 tint = vec4(0.); float hot = .8 + .35 * h2, lifeK = 1.;
    float acc = 0.;
    for (int i = 0; i < 6; i++){
      if (i >= uNB) break;
      float pr = uBA[i].z;
      if (h1 >= acc && h1 < acc + pr){
        vec2 dir = uBB[i].xy; float sp = uBA[i].w * (.35 + 1.1 * h3);
        float a = h4 * 6.2831853;
        pos = uBA[i].xy + vec2(cos(a), sin(a)) * h2 * 6.;
        vel = (vec2(cos(a), sin(a)) * uBB[i].z + dir * .85) * sp;
        tint = uBC[i]; hot = 1. + .25 * h2; lifeK = uBB[i].w; born = true;
      }
      acc += pr;
    }
    if (!born && h1 >= acc){
      float u = (h1 - acc) / max(1. - acc, 1e-3);
      if (uScene == 0 && uN > 0){
        int i = min(int(h2 * float(uN)), uN - 1);
        if (u < uEK[i].x * uSpawnK * uDt){
          vec4 A = uEA[i]; float r = uEB[i].x;
          pos = mix(A.xy, A.zw, h3) + vec2((h4 - .5) * r, -r * .7);
          vel = vec2((h4 - .5) * 90., -50. - 150. * h3) * uEK[i].y; born = true;
        }
      } else if (uScene == 1){
        int i = min(int(h2 * 7.), 6); vec4 F = uFoci[i];
        if (u < max(.08, F.y) * uSpawnK * uDt){
          pos.x = (F.x + (h4 - .5) * F.z * 2.2) * uRes.x; pos.y = uRes.y * (.995 - solX(pos.x / uRes.x) - .07 * h3);
          vel = vec2((h4 - .5) * 70., -(90. + 230. * h3) * (.7 + .45 * F.y)); born = true;
        }
      } else if (uScene == 2){
        if (u < uShellK * uSpawnK * uDt){
          float a = h2 * 6.2831853; vec2 dir = vec2(cos(a), sin(a));
          pos = uSph.xy + dir * uSph.z * (.98 + .1 * h3);
          vel = dir * (60. + 200. * h4); born = true;
        }
      }
    }
    if (born){
      float typ = step(.8, fract(h4 * 7.13 + h3));
      float life = (typ > .5 ? 2.5 + 3.5 * h2 : .5 + 1.7 * h3) * lifeK;
      oP = vec4(pos, vel); oQ = vec4(life, life, hot, typ); oT = tint; return;
    }
    oP = P; oQ = Q; oT = Tn; return;
  }
  vec2 pos = P.xy, vel = P.zw; float typ = Q.w;
  vec2 fv = texture(uVel, vec2(pos.x / uRes.x, 1. - pos.y / uRes.y)).xy;
  vec2 flow = vec2(fv.x / uCell.x, -fv.y / uCell.y);
  float k = typ > .5 ? 4.5 : 1.4;
  vel += (flow - vel) * (1. - exp(-k * uDt));
  vel.y += uG * (typ > .5 ? 20. : 150.) * uDt;
  vel += (vec2(alea(vUv * 71. + uTime), alea(vUv * 37. - uTime)) - .5) * 260. * uDt;
  pos += vel * uDt;
  float life = Q.x - uDt;
  if (pos.x < -30. || pos.x > uRes.x + 30. || pos.y < -60. || pos.y > uRes.y + 60.) life = 0.;
  oP = vec4(pos, vel); oQ = vec4(life, Q.y, Q.z * exp(-(typ > .5 ? .16 : .85) * uDt), typ); oT = Tn;
}`,

    // la boule de feu en volume : lancer de rayons dans une coquille de flammes autour d'un cœur qui bout
    vol: HEAD + PSRD + `
uniform sampler2D uBB, uC, uAvant; uniform vec2 uRes; uniform float uTime, uInt, uDraft, uGarde; uniform vec3 uSph; uniform float uSteps;
out vec4 o;
vec3 bb(float T){ return texture(uBB, vec2(clamp((T * 1250. - 300.) / 1600., 0., 1.), .5)).rgb; }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., s, 0., 1., 0., -s, 0., c); }
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, -s, 0., s, c); }
vec2 sph(vec3 ro, vec3 rd, float R){ float b = dot(ro, rd), c = dot(ro, ro) - R * R, h = b * b - c; if (h < 0.) return vec2(-1.); h = sqrt(h); return vec2(-b - h, -b + h); }
/* Densité et température de la coquille. Le motif coule vers l'extérieur par la phase de rotation des
   gradients (alpha dépend du rayon), et non en retranchant direction × temps au domaine : cette
   translation-là fait croître sans fin la fréquence angulaire du bruit, d'où des rayons issus du centre. */
vec2 plume(vec3 q, float R, float t, mat3 S){
  float r = length(q), h = (r - R) / (R * (.88 + .42 * uInt));
  if (h < -.06 || h > .93) return vec2(0.);   // au-delà, l'enveloppe laisse moins de 3 % de matière : inutile d'y calculer deux bruits
  vec3 bq = q - vec3(uDraft * .42 * max(h, 0.) * max(h, 0.), 0., 0.);
  vec3 ps = S * bq * (2.6 / R);
  vec3 g1, g2;
  float f1 = psrdnoise(ps * .95, t * 1.4 - h * 3.2, g1);
  float f2 = psrdnoise(ps * 2.15 + g1 * .1 + vec3(9.2, -4.1, 6.3), -t * 2.1 + h * 4.5, g2);
  float ridge = 1. - abs(f1 * .65 + f2 * .35);
  float pl = smoothstep(.18 + h * .52, .92, ridge * .72 + (f1 * .5 + .5) * .45);
  float env = smoothstep(-.06, .06, h) * pow(max(0., 1. - max(h, 0.)), 1.35);
  float dens = pl * env * (.62 + .72 * uInt);
  return vec2(dens, dens * (1.35 - .55 * clamp(h, 0., 1.)) + smoothstep(.5, 1.8, length(g1)) * dens * .28);
}
vec3 saltTint(vec3 col, vec3 dye){
  float e = dye.r + dye.g + dye.b; if (e < .01) return col;
  float l = dot(col, vec3(.28, .58, .14));
  return mix(col, dye / e * l * 2.2, clamp(e * .9, 0., .85));
}
void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  vec2 q2 = vec2(p.x - uSph.x, uSph.y - p.y) / uRes.y;
  float camZ = 2.6; vec3 ro = vec3(0., 0., camZ), rd = normalize(vec3(q2, -camZ));
  float R = uSph.z / uRes.y, Rc = R * .94, Ro = Rc * (1. + .93 * (.88 + .42 * uInt));
  vec2 hO = sph(ro, rd, Ro);
  if (hO.y <= 0.){ o = vec4(0.); return; }
  vec2 hC = sph(ro, rd, Rc);
  mat3 S = rotY(uTime * .24 + uDraft * .35) * rotX(.22 * sin(uTime * .19));
  vec3 dye = texture(uC, vUv).rgb;
  float t0 = max(0., hO.x), t1 = hC.x > 0. ? hC.x : hO.y;
  int N = int(uSteps); float dt = (t1 - t0) / uSteps, j = .5 + (alea(gl_FragCoord.xy + fract(uTime * 7.31) * 517.) - .5) * .55;   // bruit blanc : le bruit entrelacé laissait des hachures une fois agrandi
  float tr = 1.; vec3 acc = vec3(0.);
  for (int i = 0; i < 24; i++){
    if (i >= N) break;
    vec3 q = ro + rd * (t0 + (float(i) + j) * dt);
    vec2 dv = plume(q, Rc, uTime, S);
    if (dv.x > .005){
      float a = 1. - exp(-dv.x * dt * (11.5 / max(R, .05)));
      vec3 e = saltTint(bb(dv.y * .9) * 1.15, dye);
      acc += tr * e * a * mix(.76, 1.15, smoothstep(-Rc, Rc, q.z));
      tr *= 1. - a * .72;
      if (tr < .04) break;
    }
  }
  vec3 col = acc; float alpha = 1. - tr;
  if (hC.x > 0.){
    vec3 hp = ro + rd * hC.x, N = normalize(hp), sN = S * N;
    vec3 g1, g2;
    float c1 = psrdnoise(sN * 3.4, uTime * .85, g1), c2 = psrdnoise(sN * 7.8 + g1 * .08, -uTime * 1.3, g2);
    float cells = c1 * .62 + c2 * .38;
    float fis = smoothstep(-.18, .58, 1. - abs(cells)), hs = smoothstep(.15, .82, cells);
    float ndv = clamp(dot(N, -rd), 0., 1.), limb = pow(1. - ndv, 2.2);
    float heat = mix(.36, 1.08, fis * .72 + hs * .42) * (.7 + .4 * uInt);
    heat = heat * (.62 + .38 * ndv) + limb * (.5 + .4 * uInt);
    vec3 core = saltTint(bb(heat) * 1.05, dye * .75) + vec3(.16, .36, 1.15) * smoothstep(.45, .92, hs) * ndv * .2 * uInt;
    float m = smoothstep(0., .16, ndv);
    col = acc + tr * core * m; alpha = 1. - tr * (1. - m);
  }
  o = mix(vec4(col, alpha), texture(uAvant, vUv), uGarde);   // un peu de l'image d'avant : le grain du pas de rayon se fond
}`,

    emit: HEAD + BSPLINE + EMIT_DECL + `
uniform sampler2D uS, uC, uBB, uV; uniform vec2 uRes, uGS; uniform float uTime, uO2, uIgn, uBurn, uVent, uFlame, uSalt, uBlue0, uWob, uDecor, uInt, uDetail;
uniform vec4 uBed, uBedK; uniform vec4 uRev[6];
out vec4 o;
vec3 bb(float T){ return texture(uBB, vec2(clamp((T * 1250. - 300.) / 1600., 0., 1.), .5)).rgb; }
float crack(vec2 p){ vec2 n = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
    vec2 g = vec2(float(i), float(j)); vec2 r = g + vec2(alea(n + g), alea(n + g + 31.7)) - f; float d = dot(r, r);
    if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return sqrt(d2) - sqrt(d1); }
void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  float T0 = texture(uS, vUv).r;
  // la flamme ondule d'elle-même (petits tourbillons sous la maille)
  vec2 off = (vec2(vnoise(p * .05 + vec2(0., uTime * 2.4)), vnoise(p * .05 + vec2(17., uTime * 2.4))) - .5) / uGS * uWob * smoothstep(.1, .8, T0);
  vec4 s = bspline(uS, vUv + off, uGS), c = bspline(uC, vUv + off, uGS);
  float T = max(s.r, 0.), F = max(s.g, 0.);
  // détail : plis et nervures là où la température change vite (les voiles de flamme qui s'enroulent)
  vec2 gs = 1.6 / uGS;
  float gx = texture(uS, vUv + off + vec2(gs.x, 0.)).r - texture(uS, vUv + off - vec2(gs.x, 0.)).r;
  float gy = texture(uS, vUv + off + vec2(0., gs.y)).r - texture(uS, vUv + off - vec2(0., gs.y)).r;
  float fold = smoothstep(.03, .3, length(vec2(gx, gy)));
  float rib = fbm(p * .045 + vec2(0., -uTime * 3.1));
  T *= 1. + uDetail * (.24 * (rib - .5) + .12 * fold) * smoothstep(.15, .6, T);
  float pm = clamp(c.a / max(F, 1e-4), 0., 1.);
  float rate = uBurn * (1. + 3. * pm) * uO2 * uVent * smoothstep(uIgn, uIgn + .12, T);
  vec3 e = bb(T) * (1. - exp(-s.b * 3.2)) * 1.25;                  // suie incandescente (corps noir)
  float saltI = c.r + c.g + c.b;
  e += vec3(.12, .3, 1.) * F * rate * (uBlue0 + 1.3 * pm) * .5 * exp(-s.b * 2.5 - saltI * 4.);   // CH* 431 nm, C₂* 516 nm
  e += bb(T) * .12 * smoothstep(.35, 1., T);                         // gaz chauds
  if (saltI > .004){
    // sels : leurs raies s'ajoutent et colorent la lumière de la suie (une flamme teintée, pas un voile)
    float l = dot(e, vec3(.28, .58, .14));
    e = mix(e, c.rgb / saltI * l * 1.9, clamp(saltI * 1.2, 0., .82));
    e += c.rgb * smoothstep(.25, .7, T) * uSalt;
  }
  e *= uFlame;
  if (uScene == 2){
    vec4 V = texture(uV, vUv);
    e = e * (1. - V.a * .55) + V.rgb;
  }
  if (uDecor > .5 && uScene == 0){
    for (int i = 0; i < 12; i++){
      if (i >= uN) break;
      vec4 A = uEA[i], B = uEB[i], G = uEG[i];
      // braises : craquelures du charbon de bois, qui respirent
      vec2 a = A.xy, b = A.zw, ab = b - a; float L = max(length(ab), 1.); vec2 ax = ab / L, nr = vec2(-ax.y, ax.x);
      if (nr.y > 0.) nr = -nr;
      float sx = dot(p - a, ax), q = dot(p - a, nr);
      float d = length(p - (a + ax * clamp(sx, 0., L))) - B.x;
      if (d > 0.) continue;
      float qn = clamp(q / B.x, -1., 1.), cover = clamp(-d, 0., 1.);
      float cr = crack(vec2(sx / (B.x * .5), q / (B.x * .3)) + G.w * 7.);
      float lines = 1. - smoothstep(.03, .13, cr);
      float charAt = smoothstep(-.9, .6, qn + G.x * 1.7 - .6);
      float breath = .55 + .45 * vnoise(vec2(sx * .03 + G.w * 9., uTime * .6 + G.w * 5.));
      float g = G.y * charAt * breath;
      float under = 1. - smoothstep(-1., .2, qn);
      // retournée : la face qui était en dessous, encore rouge, regarde maintenant le ciel
      float top = B.w * smoothstep(-.2, .8, qn) * breath;
      e += bb(.42 + .32 * g) * (lines * g * 2.4 + g * g * .45 + under * g * .5) * cover;
      e += bb(.45 + .3 * top) * (lines * 2.2 + .4) * top * cover;
    }
    // lit de braises : morceaux de charbon dont les joints rougeoient au rythme de l'air
    if (uBed.z > 0.){
      vec2 q = (p - uBed.xy) / uBed.zw;
      float m = 1. - dot(q, q);
      if (m > 0.){
        float cr = crack(p / (uBed.w * .55) + 3.1);
        float joint = 1. - smoothstep(.02, .16, cr);
        float air = .6 + .4 * vnoise(p * .02 + vec2(uTime * .5, 0.));
        float heat = uBedK.z * air * smoothstep(0., .35, m);
        for (int i = 0; i < 6; i++){ vec4 R = uRev[i]; if (R.w <= .01) continue; vec2 dd = p - R.xy; heat += R.w * 1.3 * exp(-dot(dd, dd) / (R.z * R.z)); }
        e += bb(.38 + .3 * min(heat, 1.4)) * (joint * 1.6 + .25 + .4 * heat) * heat * smoothstep(0., .25, m);
      }
    }
  }
  if (uScene == 1){
    // le liseré de braises tout en bas du front
    float y = 1. - p.y / uRes.y - solX(vUv.x);
    float bed = smoothstep(.016, 0., abs(y)) * (.35 + .65 * clamp(T + F * .6, 0., 1.2)) * (.55 + .45 * vnoise(vec2(p.x * .05, uTime * .65)));
    e += bb(.4 + .35 * bed) * bed * (.7 + .55 * uInt) * 1.6;
  }
  o = vec4(e, 1.);
}`,

    // halo : réduction 2:1 à 13 lectures (Jimenez 2014), moyenne de Karis au premier palier
    down: HEAD + `
uniform sampler2D uT; uniform vec2 uTx; uniform float uFirst; out vec4 o;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 kw(vec3 a, vec3 b, vec3 c, vec3 d){ float wa = 1. / (1. + lum(a)), wb = 1. / (1. + lum(b)), wc = 1. / (1. + lum(c)), wd = 1. / (1. + lum(d)); return (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd); }
vec3 rd(vec2 uv){ vec3 c = texture(uT, uv).rgb; return clamp(c, 0., 6e4) * step(0., c.r + c.g + c.b); }
void main(){
  vec2 t = uTx;
  vec3 A = rd(vUv + t * vec2(-2., 2.)), B = rd(vUv + t * vec2(0., 2.)), C = rd(vUv + t * vec2(2., 2.));
  vec3 D = rd(vUv + t * vec2(-1., 1.)), E = rd(vUv + t * vec2(1., 1.));
  vec3 F = rd(vUv + t * vec2(-2., 0.)), G = rd(vUv), H = rd(vUv + t * vec2(2., 0.));
  vec3 I = rd(vUv + t * vec2(-1., -1.)), J = rd(vUv + t * vec2(1., -1.));
  vec3 K = rd(vUv + t * vec2(-2., -2.)), L = rd(vUv + t * vec2(0., -2.)), M = rd(vUv + t * vec2(2., -2.));
  vec3 c;
  if (uFirst > .5){
    // un point minuscule et très vif (une étincelle) ne fait ni clignoter ni carreler le halo
    c = kw(D, E, I, J) * .5 + kw(A, B, F, G) * .125 + kw(B, C, G, H) * .125 + kw(F, G, K, L) * .125 + kw(G, H, L, M) * .125;
  } else {
    c = (D + E + I + J) * .125 + (A + C + K + M) * .03125 + (B + F + H + L) * .0625 + G * .125;
  }
  o = vec4(c, 1.);
}`,

    // remontée : filtre en tente 3×3, ajouté au palier courant
    up: HEAD + `
uniform sampler2D uSmall, uCur; uniform vec2 uTx; uniform float uK; out vec4 o;
void main(){
  vec2 t = uTx;
  vec3 s = texture(uSmall, vUv).rgb * 4.;
  s += (texture(uSmall, vUv + vec2(t.x, 0.)).rgb + texture(uSmall, vUv - vec2(t.x, 0.)).rgb + texture(uSmall, vUv + vec2(0., t.y)).rgb + texture(uSmall, vUv - vec2(0., t.y)).rgb) * 2.;
  s += texture(uSmall, vUv + t).rgb + texture(uSmall, vUv - t).rgb + texture(uSmall, vUv + vec2(t.x, -t.y)).rgb + texture(uSmall, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(texture(uCur, vUv).rgb + uK * s / 16., 1.);
}`,

    comp: HEAD + EMIT_DECL + `
uniform sampler2D uBg, uHt, uS, uE, uBl, uLt, uBark; uniform vec2 uRes, uHtx; uniform float uTime, uAmb, uBloom, uSmoke, uExpo, uDecor, uVig, uRelief, uBarkOn, uFond;
uniform vec3 uAmbCol; uniform vec4 uL[12]; uniform int uNL, uSel; uniform float uInt;
out vec4 o;
// brins d'herbe sèche en silhouette devant le pied des flammes : q en hauteurs d'écran, y = 0 à la ligne de feu ; renvoie la couverture
float brins(vec2 q, float pas, float haut, float gr){
  float c = 0., k = floor(q.x / pas);
  for (int i = -2; i <= 2; i++){
    float n = k + float(i), a = alea(vec2(n, gr)), b = alea(vec2(n, gr + 7.));
    float h = haut * (.25 + .75 * a * a) * (.45 + .9 * vnoise(vec2(n * .13, gr * 3.))), y = q.y / h; if (y > 1. || y < -1.) continue;
    float x = (n + .5 + (b - .5) * .9) * pas + (b - .5) * 2.4 * pas * max(y, 0.) * max(y, 0.) + sin(uTime * 2.1 + n) * .12 * pas * max(y, 0.);
    float w = pas * .13 * (1. - max(y, 0.) * .85);
    c = max(c, 1. - smoothstep(w, w + 1.3 / uRes.y, abs(q.x - x)));
  }
  return c;
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 bark(float code, float sx, float q, float sd, float r){
  if (uBarkOn > .5 && code < 2.5){
    // écorce de l'image générée : les sillons suivent la bûche et s'enroulent sur sa rondeur
    vec2 uv = vec2(sx / (3.1416 * r), asin(clamp(q / r, -1., 1.)) / 3.1416) + fract(sd * vec2(7.31, 3.17));
    vec3 t = texture(uBark, uv).rgb * 2.;
    return t * (code < 1.5 ? vec3(.2, .17, .14) : vec3(.36, .19, .1));
  }
  if (code < 1.5){ float f = vnoise(vec2(sx * .035, q * .45) + sd * 9.); return mix(vec3(.12, .1, .085), vec3(.32, .27, .22), smoothstep(.35, .78, f)); }
  if (code < 2.5){ float f = vnoise(vec2(sx * .07, q * .18) + sd * 9.); return mix(vec3(.2, .1, .06), vec3(.58, .3, .15), smoothstep(.45, .82, f)); }
  float f = vnoise(vec2(sx * .45, q * .06) + sd * 9.), g = vnoise(vec2(sx * .04, q * .3) + sd * 3.);
  return mix(vec3(.38, .35, .31), vec3(.06, .05, .05), clamp(smoothstep(.74, .8, f) + smoothstep(.76, .92, g) * .6, 0., 1.));
}
void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  vec3 glow = texture(uLt, vUv).rgb;
  vec3 col = vec3(0.), illum = vec3(0.);
  if (uDecor > .5 && uScene == 0){
    // le décor peint, éclairé par les flammes : lumières ponctuelles et relief des pierres
    vec3 bg = pow(texture(uBg, vUv).rgb, vec3(2.2));
    float hc = texture(uHt, vUv).r;
    vec3 N = normalize(vec3((texture(uHt, vUv - vec2(uHtx.x, 0.)).r - texture(uHt, vUv + vec2(uHtx.x, 0.)).r) * uRelief,
                            (texture(uHt, vUv - vec2(0., uHtx.y)).r - texture(uHt, vUv + vec2(0., uHtx.y)).r) * uRelief, 1.));
    float fire = 0.; vec3 Ld = vec3(0.);
    for (int i = 0; i < 12; i++){
      if (i >= uNL) break;
      vec4 Lt = uL[i]; if (Lt.z <= 0.) continue;
      vec2 d = (Lt.xy - p) / uRes.y;
      float w = Lt.z / (.06 + dot(d, d) * 7.);
      fire += w; Ld += w * normalize(vec3(d.x, -d.y, .22));
    }
    float lam = .35 + 1.05 * max(dot(N, normalize(Ld + vec3(0., 0., 1e-3))), 0.);
    illum = uAmbCol * uAmb + vec3(1., .56, .26) * fire * lam + glow * 1.1 * (.6 + .5 * lam);
    col = bg * illum * (.75 + .5 * hc);
    // les bûches
    for (int i = 0; i < 12; i++){
      if (i >= uN) break;
      vec4 A = uEA[i], B = uEB[i], G = uEG[i];
      vec2 a = A.xy, b = A.zw, ab = b - a; float L = max(length(ab), 1.); vec2 ax = ab / L, nr = vec2(-ax.y, ax.x);
      if (nr.y > 0.) nr = -nr;
      float sx = dot(p - a, ax), q = dot(p - a, nr);
      float d = length(p - (a + ax * clamp(sx, 0., L))) - B.x;
      if (d > 1.) continue;
      float qn = clamp(q / B.x, -1., 1.);
      vec3 alb = bark(B.y, sx, q, G.w, B.x);
      vec3 ch = vec3(.035, .03, .028) * (.7 + .6 * vnoise(vec2(sx, q) * .2));
      alb = mix(alb, ch, smoothstep(-.9, .6, qn + G.x * 1.7 - .6));
      alb = mix(alb, alb * vec3(.55, .5, .48), G.z);                       // bois mouillé, plus sombre
      float cyl = sqrt(max(0., 1. - qn * qn));
      vec3 c = alb * illum * (.22 + .6 * (.5 + .5 * qn)) * .8;
      // liseré : l'arête du dessus attrape la lumière des flammes qui la lèchent
      c += alb * glow * 2.2 * smoothstep(.55, .95, qn) * (1. - cyl * .5);
      col = mix(col, c, clamp(.5 - d, 0., 1.));
      if (i == uSel) col += vec3(1., .78, .45) * .18 * smoothstep(2.5, 0., abs(d + 1.2));   // bûche saisie : un liseré clair
    }
  } else if (uFond > .5){
    // la lisière de nuit (image) : à peine visible d'elle-même, éclairée par la lueur du front
    vec3 bg = pow(texture(uBg, vUv).rgb, vec3(2.2));
    illum = glow * 1.1;
    // le pied des flammes éclaire l'herbe devant lui (lumière rasante, en 1/d²), et le sous-bois derrière
    float yS = vUv.y - solX(vUv.x), sous = max(-yS, 0.);
    vec3 pied = texture(uLt, vec2(vUv.x, vUv.y - yS + .03 + sous * .35)).rgb;
    float ras = yS < 0. ? 1. / (1. + sous * sous * 420.) : smoothstep(.1, 0., yS);
    col = bg * (.55 + glow * 2.4 + pied * ras * 5.) + glow * .03 + bg * vec3(1., .5, .2) * smoothstep(.85, .2, vUv.y) * .5 * uInt;
  } else {
    // fond noir : seule une brume chaude, éclairée par le halo, trahit l'air
    illum = glow * 1.1;
    col = glow * .035;
  }
  vec4 s = texture(uS, vUv);
  float sm = (1. - exp(-s.b * uSmoke)) * (1. - .75 * smoothstep(.3, .75, s.r));
  float stv = 1. - exp(-s.a * 1.8);
  vec3 em = texture(uE, vUv).rgb + texture(uBl, vUv).rgb * uBloom;
  col = mix(col, vec3(.028, .025, .023) + glow * .3 + illum * .035, sm * .92);
  col = mix(col, vec3(.62, .64, .68) * (illum * .55 + glow * .4 + .03), stv * .7);
  if (uFond > .5){
    float yb = vUv.y - solX(vUv.x);
    if (yb < .034 && yb > -.03){
      vec2 q = vec2(vUv.x * uSol.z, yb + .012);
      float m = max(max(brins(q, .0043, .03, 1.) * .8, brins(q + vec2(.002, .007), .0075, .044, 5.)) * smoothstep(-.016, .004, yb),
                    brins(q + vec2(.004, .012), .0062, .034, 9.) * .6 * smoothstep(-.024, -.008, yb));
      vec3 br = col * .5 + em * .16 + vec3(.004, .003, .002);   // à contre-jour : sombres, un peu traversés par la lumière
      vec3 t = mix(col + em, br, m * .82); em = vec3(0.); col = t;
    }
  }
  col = aces((col + em) * uExpo);
  if (uVig > 0.){ vec2 d = vUv - .5; col *= clamp(1. - dot(d * vec2(.85, .72), d * vec2(.85, .72)) * uVig, .5, 1.); }
  col = pow(col, vec3(1. / 2.2)) + (alea(p * 1.37 + fract(uTime) * 91.) - .5) / 255.;
  o = vec4(col, 1.);
}`,
  };

  /* étincelles en quadrilatères : un segment arrondi au profil gaussien, ramené à zéro au bord
     (ni carré ni arête visible même très exposé), allongé selon la vitesse */
  const VS_SPARK = `#version 300 es
precision highp float; precision highp sampler2D; precision highp int;
uniform sampler2D uP, uQ, uT, uBB; uniform vec2 uRes; uniform int uSide; uniform float uStreak, uGain, uW;
out vec2 vLoc; out float vLen, vW; out vec3 vCol;
void main(){
  int id = gl_VertexID, pi = id / 6, k = id - pi * 6;
  vec2 cn = k == 0 ? vec2(0., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(0., 1.) : k == 3 ? vec2(0., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  ivec2 tc = ivec2(pi % uSide, pi / uSide);
  vec4 P = texelFetch(uP, tc, 0), Q = texelFetch(uQ, tc, 0), Tn = texelFetch(uT, tc, 0);
  if (Q.x <= 0.){ gl_Position = vec4(9., 9., 0., 1.); vLoc = vec2(0.); vLen = 0.; vW = 1.; vCol = vec3(0.); return; }
  float big = Q.w > .5 ? 1.25 : 1.;
  float w = uW * big;
  vec2 d = P.zw * uStreak; float L = length(d);
  if (L > 7. * w) { d *= 7. * w / L; L = 7. * w; }
  vec2 ax = L > 1e-3 ? d / L : vec2(0., -1.), nr = vec2(-ax.y, ax.x);
  vec2 tail = P.xy - d;
  float along = mix(-2. * w, L + 2. * w, cn.x), across = cn.y * 2. * w;
  vec2 pos = tail + ax * along + nr * across;
  gl_Position = vec4(pos.x / uRes.x * 2. - 1., 1. - pos.y / uRes.y * 2., 0., 1.);
  vLoc = vec2(along, across); vLen = L; vW = w;
  float fade = smoothstep(0., .4, Q.x) * smoothstep(0., .05, Q.y - Q.x + .001);
  vec3 bc = texture(uBB, vec2(clamp((Q.z * 1250. - 300.) / 1600., 0., 1.), .5)).rgb;
  vec3 tc3 = Tn.rgb * (.6 + .8 * Q.z);
  // l'énergie d'une étincelle se répartit sur sa traînée : une étincelle rapide est plus longue, pas plus vive
  float norm = 1. / (1. + L / (6. * w));
  vCol = mix(bc, tc3, Tn.a) * fade * uGain * (Q.w > .5 ? 1.6 : 1.) * (.45 + .55 * norm);
}`;
  const FS_SPARK = `#version 300 es
precision highp float;
in vec2 vLoc; in float vLen, vW; in vec3 vCol; uniform float uLdr; out vec4 o;
void main(){
  float t = clamp(vLoc.x, 0., vLen);
  vec2 q = vec2(vLoc.x - t, vLoc.y) / vW;
  float k = max(0., exp(-dot(q, q)) - exp(-4.)) / (1. - exp(-4.));
  float head = mix(.18, 1., vLen > 1e-3 ? t / vLen : 1.);
  vec3 c = vCol * k * head;
  if (uLdr > .5) c = pow(1. - exp(-c), vec3(1. / 2.2));
  o = vec4(c, 0.);
}`;

  window.FEU_GLSL = { VS, FS, VS_SPARK, FS_SPARK };
})();

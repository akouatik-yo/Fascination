/* La Lettre dans le sirop · la cuve : deux cylindres de verre sur une table lumineuse, manivelle de laiton, compte-tours, loupe.
   Le décor immobile (verre, table, bois) est calculé par lancer de rayons analytique (solide de révolution, réfraction et
   réflexion de Fresnel) une fois par cadrage, puis gardé ; il s'affine sur quelques images. Seuls le laiton et l'ivoire qui
   bougent sont redessinés. Unité : le rayon intérieur de la grande cuve = 1. z vers l'observateur, y vers le haut de l'écran.

   const v = SI.verre.creer(C);  v.cadrer({ l, h, haut, bas, zoom, cx, cy, droite, duo });  v.fixe(lumiere) → texture (rgb : fond, a : reflets)
   v.lab() → mat3 du plan de l'encre ;  v.versPlan(px, py, z) → [x, y] ;  v.versEcran(x, y, z) → [px, py] (origine en haut, pixels du canevas)
   duo : deux cuves jumelles (côte à côte, ou l'une au-dessus de l'autre en portrait) ; leurs centres sont dans v.centres
   v.objets({ lumiere, phis, plaques: [{ v, unite }], bielle })  manivelles, compte-tours et bielle qui les couple ; v.ombre, v.monture (loupe) */
(function (SI) {
  'use strict';
  const R1 = 0.40, R2 = 1.0, RV = 1.06;
  const Z = { liquide: 0.29, bord: 0.36, centre: 0.38, encre: 0.14 };
  const ZA = Z.liquide - (Z.liquide - Z.encre) / 1.47;        // hauteur apparente de l'encre, vue à travers la surface
  const PAN = [1.62, 1.72];                                    // demi-côtés du panneau lumineux
  const LUMS = { blanc: 0, noir: 1, atelier: 2 };

  const GL_ENV = `
uniform int uLum;
float bte(vec2 u, vec2 c, vec2 d, float f){ vec2 q = abs(u - c) - d; return (1. - smoothstep(-f, f, q.x)) * (1. - smoothstep(-f, f, q.y)); }
/* la pièce : ce que reflètent le verre et le laiton. r = flou du reflet */
vec3 piece(vec3 d, float r){
  float haut = smoothstep(-.12 - r, .10 + r, d.z); vec2 u = d.xy / max(abs(d.z), .08); float f = .05 + r * 1.3; vec3 c;
  if (uLum == 1){
    c = mix(vec3(.012, .010, .035), vec3(.006, .005, .018), haut);
    c += haut * (vec3(.26, .12, 1.05) * 1.5 * bte(u, vec2(-.62, .50), vec2(.15, 1.2), f) + vec3(.08, .34, 1.00) * .9 * bte(u, vec2(.95, -.15), vec2(.10, 1.1), f) + vec3(.10, .05, .30) * .35 * bte(u, vec2(0.), vec2(1.2), .5));
    return c;
  }
  if (uLum == 2){
    c = mix(vec3(.62, .54, .42), mix(vec3(.20, .165, .13), vec3(.10, .085, .07), clamp(d.z, 0., 1.)), haut);
    float v = bte(u, vec2(-.95, .85), vec2(.52, .60), f * .8), b = 1. - .85 * max(1. - smoothstep(.03, .06 + r, abs(u.x + .95)), 1. - smoothstep(.03, .06 + r, abs(u.y - .85)));
    return c + haut * v * b * vec3(1., .94, .82) * 3.4 + haut * vec3(.5, .42, .30) * .5 * bte(u, vec2(1.3, -.6), vec2(.3, 1.), f * 2.);
  }
  c = mix(vec3(.90, .90, .885), mix(vec3(.17, .145, .125), vec3(.075, .066, .06), clamp(d.z, 0., 1.)), haut);
  c += haut * (vec3(1., .95, .86) * 2.7 * bte(u, vec2(-.62, .74), vec2(.50, .34), f) + vec3(.80, .90, 1.) * 1.1 * bte(u, vec2(1.05, -.15), vec2(.10, .95), f) + vec3(1., .82, .6) * .5 * bte(u, vec2(.1, -1.1), vec2(.7, .16), f));
  return c;
}`;

  const FS_FIXE = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vUv; out vec4 o;
uniform vec3 uC, uF, uR, uU; uniform vec2 uDec, uJit; uniform sampler2D uBois, uGrav, uGrav2; uniform vec2 uPan, uCen[2]; uniform int uNb; uniform float uEtend;
vec2 gC = vec2(0.); int gI = 0;      // centre de la cuve qui occupe ce pixel
const float R1 = ${R1.toFixed(3)}, R2 = ${R2.toFixed(3)}, RV = ${RV.toFixed(3)}, ZL = ${Z.liquide.toFixed(3)}, ZB = ${Z.bord.toFixed(3)}, ZC = ${Z.centre.toFixed(3)}, N = 1.49;
` + GL_ENV + `
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
/* la table, vue du dessus : opaline gravée, cadre, établi de noyer */
vec3 sol(vec2 p, float cz){          // cz : inclinaison du rayon qui arrive (un panneau de photographe éclaire surtout droit devant lui)
  vec2 G = p + gC, q = abs(G) - (uPan - .10); float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .10; float r = length(p);
  vec3 c;
  if (d < 0.){
    float g = 0.; if (max(abs(p.x), abs(p.y)) < 1.44) g = gI == 0 ? textureLod(uGrav, p / 2.9 + .5, 0.).r : textureLod(uGrav2, p / 2.9 + .5, 0.).r;
    float rg = length(G / max(vec2(1.), uPan / 1.72));
    if (uLum == 0){
      c = vec3(.955, .957, .950) * (1.035 - .040 * rg * rg) * (1. - .22 * exp(d * 26.)); c *= 1. + (br(G * 2.3) - .5) * .008;
      c *= 1. - .055 * exp(-max(r - RV, 0.) * 13.) * step(RV, r); c *= 1. - .80 * g;
    } else if (uLum == 1){
      c = vec3(.0022, .0016, .0078) * (1.5 - .45 * min(rg, 2.5)) * (1. - .4 * exp(d * 20.)) + vec3(.05, .20, .30) * g;
    } else {
      /* le jour entre par la fenêtre : deux battants de clarté couchés sur la porcelaine */
      vec2 s = mat2(.80, .60, -.60, .80) * (G / uEtend - vec2(.10, -.05)); s.x += s.y * .22;
      float v = (1. - smoothstep(1.06, 1.24, abs(s.y))) * (1. - smoothstep(1.16, 1.36, abs(s.x))), b = smoothstep(.030, .085, abs(s.x)) * smoothstep(.024, .075, abs(s.y - .28));
      c = mix(vec3(.55, .505, .455), vec3(1.0, .945, .83), v * mix(.35, 1., b)) * (.90 + .05 * br(G * 1.7)) * (.985 + .03 * (br(G * 70.) - .5));
      float an = dot(p / max(r, .01), vec2(.60, -.80)), hors = step(RV, r) * exp(-(r - RV) * 9.);
      c *= 1. - .42 * hors * smoothstep(-.4, 1., an); c += vec3(1., .92, .74) * .55 * smoothstep(.45, 1., an) * exp(-pow(abs((r - RV - .085) / .028), 2.)) * v;       // ombre et caustique du verre
      c *= 1. - .62 * g; c *= 1. - .25 * exp(d * 22.);
    }
    if (uLum != 1) c *= .10 + .90 * smoothstep(.30, .93, cz);
    return c;
  }
  const float LC = .075;
  if (d < LC){
    /* cadre de bronze sombre, chanfreiné */
    float x = d / LC, s = x < .22 ? -(1. - x / .22) : x > .80 ? (x - .80) / .20 : 0.;
    vec2 g = q.x > q.y ? vec2(sign(G.x), 0.) : vec2(0., sign(G.y)); if (q.x > 0. && q.y > 0.) g = normalize(q) * sign(G);
    vec3 n = normalize(vec3(g * s * .9 + (vec2(br(G * vec2(400., 9.)), br(G * vec2(9., 400.))) - .5) * .05, 1.)), e = reflect(normalize(vec3(G, 0.) - uC), n);
    c = piece(e, .22) * vec3(.62, .47, .30) * (uLum == 1 ? .75 : .62);
    if (uLum == 0) c += vec3(.30, .28, .25) * smoothstep(.25, 0., x) * .9;
    if (uLum == 1) c += vec3(.004);
    return c;
  }
  /* noyer ciré */
  float e = d - LC; vec3 b = texture(uBois, G * .37 + vec2(.13, .02)).rgb; b = pow(b, vec3(2.2)); b = mix(vec3(dot(b, vec3(.4, .45, .15))), b, .80) * vec3(.86, .92, 1.);
  float ombre = 1. - .75 * exp(-e * 16.);
  if (uLum == 0) c = b * (vec3(.62, .60, .58) * (.42 + 1.35 * exp(-e * 2.9)) * ombre) + vec3(.010, .008, .007) + b * vec3(.9, .8, .65) * .55 * smoothstep(1.4, -.6, length(G - vec2(-1.8, 2.4)) - .7);
  else if (uLum == 1) c = b * vec3(.030, .017, .085) * ombre + vec3(.0012, .0008, .0035);
  else { float j = smoothstep(2.6, -1.4, dot(G, vec2(.62, -.55))); c = b * mix(vec3(.45, .40, .36), vec3(1.7, 1.5, 1.2), j) * ombre; }
  return c;
}
bool cyl(vec3 a, vec3 d, float r, float z0, float z1, inout float t, out vec3 n){
  float A = dot(d.xy, d.xy), B = dot(a.xy, d.xy), C = dot(a.xy, a.xy) - r * r, D = B * B - A * C; if (D < 0. || A < 1e-9) return false;
  D = sqrt(D); bool ok = false;
  for (int i = 0; i < 2; i++){ float s = (i == 0 ? -B - D : -B + D) / A, z = a.z + s * d.z; if (s > 2e-4 && s < t && z > z0 && z < z1){ t = s; n = vec3((a.xy + s * d.xy) / r, 0.); ok = true; break; } }
  return ok;
}
bool disque(vec3 a, vec3 d, float z, float r0, float r1, inout float t){
  if (abs(d.z) < 1e-6) return false; float s = (z - a.z) / d.z; if (s < 2e-4 || s >= t) return false; float r = length(a.xy + s * d.xy); if (r < r0 || r > r1) return false; t = s; return true;
}
const float B = .016;
/* solide de verre et de sirop (même indice, ou presque) : sept surfaces de révolution, arêtes adoucies, ménisques */
int touche(vec3 a, vec3 d, out float t, out vec3 n){
  t = 1e4; int id = 0; vec3 m;
  if (disque(a, d, ZC, 0., R1, t)){ id = 1; vec3 p = a + t * d; float r = length(p.xy); n = normalize(vec3(p.xy / max(r, 1e-4) * smoothstep(R1 - B, R1, r) * .9, 1.)); }
  if (disque(a, d, ZL, R1, R2, t)){ id = 2; vec3 p = a + t * d; float r = length(p.xy); n = normalize(vec3(p.xy / r * (.95 * exp(-(r - R1) / .016) - .95 * exp(-(R2 - r) / .016)), 1.)); }
  if (disque(a, d, ZB, R2, RV, t)){ id = 3; vec3 p = a + t * d; float r = length(p.xy), x = (r - (R2 + RV) * .5) / ((RV - R2) * .5); n = normalize(vec3(p.xy / r * x * abs(x) * 1.1, 1.)); }
  if (disque(a, d, 0., 0., RV, t)){ id = 4; n = vec3(0., 0., -1.); }
  if (cyl(a, d, R1, ZL, ZC, t, m)){ id = 5; float z = a.z + t * d.z; n = normalize(m + vec3(0., 0., .8 * smoothstep(ZC - B, ZC, z))); }
  if (cyl(a, d, R2, ZL, ZB, t, m)){ id = 6; float z = a.z + t * d.z; n = normalize(-m + vec3(0., 0., .8 * smoothstep(ZB - B, ZB, z))); }
  if (cyl(a, d, RV, 0., ZB, t, m)){ id = 7; float z = a.z + t * d.z; n = normalize(m + vec3(0., 0., .8 * smoothstep(ZB - B, ZB, z) - .5 * smoothstep(B, 0., z))); }
  return id;
}
float fres(float c, float n){ float r = (n - 1.) / (n + 1.); r *= r; return r + (1. - r) * pow(1. - clamp(c, 0., 1.), 5.); }
void main(){
  vec2 x = (vUv + uJit) * 2. - 1. - uDec;
  vec3 a = uC, d = normalize(uF + x.x * uR + x.y * uU), col = vec3(0.), th = vec3(1.); float refl = 0.; bool dedans = false, fini = false;
  if (uNb > 1){ vec2 q = a.xy + d.xy * (.2 - a.z) / d.z; if (dot(q - uCen[1], q - uCen[1]) < dot(q - uCen[0], q - uCen[0])) gI = 1; }
  gC = uCen[gI]; a.xy -= gC;
  for (int k = 0; k < 7; k++){
    float t; vec3 n; int id = touche(a, d, t, n);
    if (id == 0) break;
    vec3 p = a + t * d; float r = length(p.xy);
    if (dedans){
      vec3 mi = a + d * t * .5; bool sirop = dot(mi.xy, mi.xy) < R2 * R2 && dot(mi.xy, mi.xy) > R1 * R1 && mi.z < ZL + .02;
      th *= exp(-t * (sirop ? vec3(.020, .125, .46) * (uLum == 2 ? 1.5 : 1.) : vec3(.105, .040, .070)));
      if (id == 4){
        vec3 m = p - d * (${(Z.encre / 0.92).toFixed(3)}); float rm = length(m.xy);
        float paroi = .20 * exp(-pow(abs((rm - R2) / .0045), 2.)) + .20 * exp(-pow(abs((rm - R1) / .0045), 2.));      // les parois noyées restent à peine visibles
        col = th * sol(p.xy, sqrt(max(0., 1. - N * N * (1. - d.z * d.z)))) * (1. - paroi) * mix(.62, 1., smoothstep(.255, .40, rm)); fini = true; break;
      }
      vec3 q = refract(d, -n, N); if (dot(n, d) < 0.) q = refract(d, n, N);
      if (dot(q, q) < .1){ d = reflect(d, n); a = p; continue; }
      float f = fres(abs(dot(d, n)), N); th *= 1. - f; a = p + q * 1e-3; d = q; dedans = false;
    } else {
      if (dot(n, d) > 0.) n = normalize(n - 1.02 * dot(n, d) * d);
      float f = fres(-dot(d, n), N); vec3 e = reflect(d, n);
      if (id != 4) refl += dot(th, vec3(.33)) * f * dot(piece(e, .02), vec3(.3, .5, .2)) * (id == 2 ? .8 : 1.6);
      th *= 1. - f; d = refract(d, n, 1. / N); a = p + d * 1e-3; dedans = true;
    }
  }
  if (!fini){ if (d.z < -.001){ float t = -a.z / d.z; vec2 p = a.xy + t * d.xy; col = th * sol(p, -d.z); } else col = th * piece(d, .1); }
  o = vec4(max(col, 0.), min(refl, 4.));
}`;


  const FS_OMBRE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform mat3 uLab; uniform vec2 uA;
float cap(vec2 p, vec2 a, vec2 b, float r, float f){ vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return 1. - smoothstep(-f, f, length(p - a - t * d) - r); }
void main(){
  vec3 h = uLab * vec3(vUv * 2. - 1., 1.); vec2 p = h.xy / h.z, s = vec2(.60, -.80); if (dot(p, p) > 1.3) discard;
  float m = max(1. - smoothstep(-.035, .035, length(p - s * .27) - .262), cap(p, s * .33 - uA * .15, s * .33 + uA * ${(0.262).toFixed(3)}, .026, .034));
  m = max(m, cap(p, s * .36 + uA * .262, s * .47 + uA * .262, .056, .040));
  m *= smoothstep(.255, .275, length(p)); o = vec4(mix(vec3(1.), vec3(.60, .60, .66), m), 1.);
}`;

  /* ── objets : laiton, ébène, ivoire ── */
  const VS_OBJ = `#version 300 es
in vec3 aP, aN; in vec2 aM; uniform mat4 uVP; uniform vec4 uPose; uniform vec3 uOri; uniform float uLong; out vec3 vP, vN, vL; out vec2 vM;      // uPose : cos, sin, échelle, z
void main(){ vec3 p = aP * uPose.z; vL = aP; vec2 m = aM; if (m.y > 5.){ m.y -= 10.; p.x += uLong; } /* le second bout d'une bielle */ p = vec3(uPose.x * p.x - uPose.y * p.y, uPose.y * p.x + uPose.x * p.y, p.z + uPose.w) + vec3(uOri.xy, 0.); vec3 n = vec3(uPose.x * aN.x - uPose.y * aN.y, uPose.y * aN.x + uPose.x * aN.y, aN.z);
  vP = p; vN = n; vM = m; gl_Position = uVP * vec4(p, 1.); }`;
  const FS_OBJ = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 vP, vN, vL; in vec2 vM; out vec4 o; uniform vec3 uC, uOri; uniform vec4 uPose; uniform sampler2D uTxt, uBois;
` + GL_ENV + `
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 srgb(vec3 c){ c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 aniso(vec3 d, vec3 n, vec3 t, float e, float r){ vec3 s = vec3(0.); for (int i = -3; i <= 3; i++){ float x = float(i) / 3.; s += piece(reflect(d, normalize(n + t * x * e)), r) * (1.15 - x * x); } return s / 6.05; }
void main(){
  vec3 n = normalize(vN), d = normalize(vP - uC), c; int m = int(vM.x + .5); if (dot(n, d) > 0.) n = -n;
  float f = pow(1. - max(-dot(n, d), 0.), 5.); vec3 or = mix(vec3(.90, .62, .27), vec3(1., .90, .70), f);
  if (uLum == 1) or = mix(or, vec3(.75, .66, .85), .45);
  float ao = vM.y;
  if (m == 0){                                         // disque tourné : stries circulaires, reflet en éventail
    float r = length(vL.xy); vec2 rd = vP.xy - uOri.xy; vec3 t = vec3(rd / max(length(rd), 1e-4), 0.);
    float st = br(vec2(r * 900., 3.)) * .6 + br(vec2(r * 260., 9.)) * .4;
    c = aniso(d, normalize(n + t * (st - .5) * .10), t, .34, .10) * or * (.80 + .34 * st);
    float a = atan(vL.y, vL.x) / 6.2831853, q = abs(fract(a * 60. + .5) - .5) / 60. * 6.2831853 * r, l = abs(fract(a * 12. + .5) - .5) / 12. * 6.2831853 * r;
    float g = (1. - smoothstep(.0008, .0022, q)) * smoothstep(.2145, .2165, r) * (1. - smoothstep(.238, .240, r)); g = max(g, (1. - smoothstep(.0012, .0030, l)) * smoothstep(.2000, .2025, r) * (1. - smoothstep(.238, .240, r)));
    g = max(g, 1. - smoothstep(.0008, .0024, abs(r - .197))); if (n.z > .9) c *= 1. - .82 * g;
  } else if (m == 1){ c = piece(reflect(d, n), .05) * or; }
  else if (m == 2){                                    // ébène poli
    vec3 b = vec3(.022, .014, .010) + .05 * pow(texture(uBois, vec2(atan(vL.y - 0., vL.x) * .16, vL.z * 1.2)).rgb, vec3(2.2)) * vec3(1., .7, .5);
    c = b * (uLum == 0 ? 1.3 : uLum == 1 ? .3 : 1.6) + piece(reflect(d, n), .035) * (.045 + .8 * f);
  } else if (m == 3){                                  // bras brossé en long
    vec3 t = vec3(-uPose.y, uPose.x, 0.); float st = br(vec2(vL.y * 700., vL.x * 9.)); c = aniso(d, normalize(n + t * (st - .5) * .06), t, .16, .08) * or * (.86 + .22 * st);
  } else if (m == 4){ c = uLum == 1 ? vec3(.02, .10, .14) : vec3(.012, .011, .012); }
  else if (m == 5){                                    // fenêtre du compte-tours
    vec2 u = vL.xy / vec2(.236, .062) * .5 + .5; vec3 k = pow(texture(uTxt, vec2(u.x, 1. - u.y)).rgb, vec3(2.2)); c = k * (uLum == 0 ? .92 : uLum == 1 ? .10 : .95); if (uLum == 1) c = k * vec3(.05, .16, .20);
    vec2 b = smoothstep(vec2(0.), vec2(.05, .22), u) * smoothstep(vec2(0.), vec2(.03, .10), 1. - u); c *= .35 + .65 * b.x * b.y;
  } else if (m == 7){                                  // tige de la bielle : un jonc poli, clair sur son arête
    c = or * (.20 + .95 * smoothstep(-.35, .85, dot(n, normalize(vec3(-.55, .62, .55))))) * (uLum == 1 ? .10 : .92) + piece(reflect(d, n), .08) * or * .35;
  } else {                                             // plaque : brossée en travers
    float st = br(vec2(vL.y * 620., vL.x * 7. + 40.)); c = aniso(d, normalize(n + vec3(0., (st - .5) * .07, 0.)), vec3(0., 1., 0.), .22, .10) * or * (.84 + .26 * st);
  }
  c *= ao; if (uLum == 1) c += or * vec3(.004, .003, .010);
  vec3 g = c - .78; c = mix(c, .78 + .22 * (1. - exp(-g / .22)), step(.78, c));
  o = vec4(srgb(c), 1.);
}`;

  /* solides : sommets (position, normale, matière, occlusion) */
  function Forme() { this.v = []; }
  Forme.prototype.tri = function (a, b, c) { this.v.push(...a, ...b, ...c); };
  Forme.prototype.quad = function (a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); };
  /* tour : profil [[r, z, ao?]…] ; les angles vifs (> 38°) gardent leur arête */
  Forme.prototype.tour = function (prof, mat, n, ox, oy) {
    const S = []; ox = ox || 0; oy = oy || 0;
    for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; S.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); }
    const nor = (i, j) => { const s = S[i], t = S[j]; if (!t || s[0] * t[0] + s[1] * t[1] < 0.79) return s; const x = s[0] + t[0], y = s[1] + t[1], l = Math.hypot(x, y); return [x / l, y / l]; };
    for (let i = 0; i < S.length; i++) {
      const a = prof[i], b = prof[i + 1], na = nor(i, i - 1), nb = nor(i, i + 1);
      for (let k = 0; k < n; k++) {
        const t0 = k / n * 6.283185307, t1 = (k + 1) / n * 6.283185307, V = (p, q, t) => [ox + p[0] * Math.cos(t), oy + p[0] * Math.sin(t), p[1], q[0] * Math.cos(t), q[0] * Math.sin(t), q[1], mat, p[2] == null ? 1 : p[2]];
        this.quad(V(a, na, t0), V(b, nb, t0), V(b, nb, t1), V(a, na, t1));
      }
    }
  };
  /* barre à largeur variable le long de x : contour y = ±h(x), chanfreinée */
  Forme.prototype.barre = function (xs, h, z0, z1, b, mat) {
    const L = xs.map((x) => { const e = 1e-3, k = (h(x + e) - h(x - e)) / (2 * e), l = Math.hypot(1, k); return { x, h: Math.max(h(x), 1e-4), nx: -k / l, ny: 1 / l }; });
    for (let i = 0; i < L.length - 1; i++) for (const s of [1, -1]) {
      const A = L[i], B = L[i + 1], V = (p, d, z, nz, nh, ao) => [p.x - p.nx * d * 0.6, s * Math.max(0, p.h - d), z, p.nx * nh, s * p.ny * nh, nz, mat, ao];
      this.quad(V(A, 0, z0, 0, 1, 0.45), V(B, 0, z0, 0, 1, 0.45), V(B, 0, z1 - b, 0, 1, 1), V(A, 0, z1 - b, 0, 1, 1));
      this.quad(V(A, 0, z1 - b, 0.2, 0.98, 1), V(B, 0, z1 - b, 0.2, 0.98, 1), V(B, b, z1, 0.9, 0.43, 1), V(A, b, z1, 0.9, 0.43, 1));
      const T = (p) => [p.x - p.nx * b * 0.6, s * Math.max(0, p.h - b), z1, 0, 0, 1, mat, 1], M = (p) => [p.x - p.nx * b * 0.6, 0, z1, 0, 0, 1, mat, 1];
      this.quad(T(A), T(B), M(B), M(A));
    }
  };
  const RK = 0.262;                                            // bras de la manivelle : distance de la poignée à l'axe
  function manivelle() {
    const F = new Forme(), z = Z.centre;
    F.tour([[0.262, z, 0.5], [0.262, z + 0.022, 0.9], [0.256, z + 0.030], [0.188, z + 0.030, 0.95], [0.182, z + 0.036], [0.090, z + 0.038, 0.8], [0.070, z + 0.040, 0.6]], 0, 120);
    F.tour([[0.070, z + 0.038, 0.55], [0.070, z + 0.052, 0.8], [0.060, z + 0.058]], 1, 72);
    const h = (x) => { const c = (a, r) => { const d = r * r - (x - a) * (x - a); return d > 0 ? Math.sqrt(d) : 0; }, u = (x + 0.150) / (RK + 0.150); return Math.max(c(-0.150, 0.040), c(0, 0.056), c(RK, 0.046), u > 0 && u < 1 ? 0.0185 + 0.006 * Math.abs(u - 0.4) : 0); };
    const xs = []; for (let i = 0; i <= 120; i++) { const t = i / 120; xs.push(-0.1899 + (RK + 0.0459 + 0.1899) * t); }
    for (const a of [-0.150, RK]) for (let i = 1; i < 14; i++) xs.push(a + (a < 0 ? -1 : 1) * (a < 0 ? 0.040 : 0.046) * Math.sin(i / 14 * Math.PI / 2)); xs.sort((a, b) => a - b);
    F.barre(xs, h, z + 0.056, z + 0.084, 0.007, 3);
    /* écrou central, contrepoids */
    F.tour([[0.040, z + 0.084, 0.6], [0.040, z + 0.104], [0.035, z + 0.110], [0.020, z + 0.114], [0.016, z + 0.110, 0.7], [0, z + 0.109, 0.8]], 1, 48);
    F.tour([[0.034, z + 0.083, 0.6], [0.033, z + 0.100], [0.026, z + 0.108], [0, z + 0.112]], 1, 40, -0.150, 0);
    /* poignée : embase de laiton, olive d'ébène, bouton */
    F.tour([[0.036, z + 0.083, 0.6], [0.036, z + 0.094], [0.026, z + 0.100], [0.024, z + 0.112]], 1, 44, RK, 0);
    const o = []; for (let i = 0; i <= 18; i++) { const t = i / 18; o.push([0.026 + 0.034 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.86)), 0.8), z + 0.112 + 0.150 * t, 0.7 + 0.3 * t]); }
    o.push([0.022, z + 0.264]); F.tour(o, 2, 44, RK, 0);
    F.tour([[0.0225, z + 0.262, 0.7], [0.021, z + 0.269], [0.012, z + 0.274], [0, z + 0.2755]], 1, 32, RK, 0);
    /* index gravé dans le verre, du laiton jusqu'au bord du cylindre */
    const y = z + 0.001, q = (x0, y0, x1, y1, x2, y2, x3, y3) => { const V = (a, b) => [a, b, y, 0, 0, 1, 4, 1]; F.quad(V(x0, y0), V(x1, y1), V(x2, y2), V(x3, y3)); };
    q(0.262, -0.0022, 0.372, -0.0022, 0.372, 0.0022, 0.262, 0.0022); q(0.362, -0.013, 0.392, 0, 0.392, 0, 0.362, 0.013);
    for (let k = 1; k < 24; k++) { const a = k / 24 * 6.283185307, c = Math.cos(a), s = Math.sin(a), r0 = k % 6 ? (k % 2 ? 0.385 : 0.375) : 0.352, r1 = 0.392, e = k % 6 ? 0.0011 : 0.0018; q(r0 * c + e * s, r0 * s - e * c, r1 * c + e * s, r1 * s - e * c, r1 * c - e * s, r1 * s + e * c, r0 * c - e * s, r0 * s + e * c); }
    return F.v;
  }
  function plaque() {
    const F = new Forme(), a = 0.300, b = 0.098, k = 0.010, z0 = 0.0, z1 = 0.030;
    const V = (x, y, z, nx, ny, nz, m, ao) => [x, y, z, nx, ny, nz, m, ao];
    F.quad(V(-a + k, -b + k, z1, 0, 0, 1, 6, 1), V(a - k, -b + k, z1, 0, 0, 1, 6, 1), V(a - k, b - k, z1, 0, 0, 1, 6, 1), V(-a + k, b - k, z1, 0, 0, 1, 6, 1));
    const c = [[-a, -b], [a, -b], [a, b], [-a, b]], n = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4], m = n[i], s = (v) => [v[0] - Math.sign(v[0]) * k, v[1] - Math.sign(v[1]) * k], P = s(p), Q = s(q), w = 0.72;
      F.quad(V(p[0], p[1], z1 - k, m[0] * w, m[1] * w, w, 6, 1), V(q[0], q[1], z1 - k, m[0] * w, m[1] * w, w, 6, 1), V(Q[0], Q[1], z1, m[0] * w, m[1] * w, w, 6, 1), V(P[0], P[1], z1, m[0] * w, m[1] * w, w, 6, 1));
      F.quad(V(p[0], p[1], z0, m[0], m[1], 0, 6, 0.4), V(q[0], q[1], z0, m[0], m[1], 0, 6, 0.4), V(q[0], q[1], z1 - k, m[0], m[1], 0, 6, 1), V(p[0], p[1], z1 - k, m[0], m[1], 0, 6, 1)); }
    const y = z1 + 0.0006; F.quad(V(-0.236, -0.062, y, 0, 0, 1, 5, 1), V(0.236, -0.062, y, 0, 0, 1, 5, 1), V(0.236, 0.062, y, 0, 0, 1, 5, 1), V(-0.236, 0.062, y, 0, 0, 1, 5, 1));
    for (const x of [-0.268, 0.268]) F.tour([[0.013, z1, 0.6], [0.012, z1 + 0.005], [0.006, z1 + 0.008], [0, z1 + 0.0085]], 1, 20, x, 0);
    return F.v;
  }
  /* bielle d'accouplement, comme entre les roues d'une locomotive : deux yeux, une tige ; longueur 1, étirée au dessin */
  function bielle() {
    const F = new Forme(), z = Z.centre + 0.0955;
    for (const e of [0, 1]) { const n = F.v.length; F.tour([[0.040, z, 0.6], [0.040, z + 0.011], [0.036, z + 0.015], [0.024, z + 0.015]], 1, 40, 0, 0); for (let i = n; i < F.v.length; i += 8) F.v[i + 7] += 10 * e; }
    const w = 0.0095, a = 0.037, V = (x, y, zz, ny, nz, e) => [x, y, zz, 0, ny, nz, 7, 1 + 10 * e];
    for (const [y0, z0, y1, z1, ny, nz] of [[-w, z + 0.003, 0, z + 0.006, -0.42, 0.9], [0, z + 0.006, w, z + 0.003, 0.42, 0.9], [-w - 0.003, z - 0.003, -w, z + 0.003, -0.7, 0.7], [w, z + 0.003, w + 0.003, z - 0.003, 0.7, 0.7]]) F.quad(V(a, y0, z0, ny, nz, 0), V(-a, y0, z0, ny, nz, 1), V(-a, y1, z1, ny, nz, 1), V(a, y1, z1, ny, nz, 0));
    return F.v;
  }
  function monture() {       // loupe de rayon 1 : anneau de laiton, manche d'ébène vers le bas à droite
    const F = new Forme(), t = [];
    for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2 - Math.PI / 2; t.push([1.045 + 0.050 * Math.cos(a), 0.05 + 0.055 * Math.sin(a), 0.75 + 0.25 * Math.max(0, Math.sin(a))]); }
    F.tour(t, 1, 120);
    const prof = [[1.08, 0.045, 1], [1.20, 0.045, 1], [1.205, 0.062, 1], [1.27, 0.062, 1], [1.275, 0.050, 2], [1.40, 0.070, 2], [1.75, 0.082, 2], [2.02, 0.066, 2], [2.08, 0.052, 2], [2.085, 0.056, 1], [2.13, 0.050, 1], [2.15, 0.002, 1]];
    const c = Math.cos(-0.85), s = Math.sin(-0.85), n = 20;
    for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < n; k++) {
      const p = prof[i], q = prof[i + 1], pente = -(q[1] - p[1]) / Math.max(1e-3, q[0] - p[0]), V = (g, a) => { const y = g[1] * Math.cos(a), z = g[1] * Math.sin(a) + 0.05, l = Math.hypot(1, pente), nx = pente / l, ny = Math.cos(a) / l, nz = Math.sin(a) / l; return [g[0] * c - y * s, g[0] * s + y * c, z, nx * c - ny * s, nx * s + ny * c, nz, p[2], 0.6 + 0.4 * Math.max(0, Math.sin(a))]; };
      const a0 = k / n * 6.283185307, a1 = (k + 1) / n * 6.283185307; F.quad(V(p, a0), V(q, a0), V(q, a1), V(p, a1));
    }
    return F.v;
  }

  /* gravures de l'opaline : graduation et quarts de tour (rouge = noirceur) */
  function gravures(etiquette) {
    const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), k = S / 2.9;
    x.fillStyle = '#000'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2); x.strokeStyle = x.fillStyle = '#fff';
    for (let i = 0; i < 120; i++) { if (i % 60 === 0) continue; const a = i / 120 * Math.PI * 2, g = i % 30 === 0 ? 2 : i % 10 === 0 ? 1 : 0; x.globalAlpha = [0.60, 0.80, 1][g]; x.lineWidth = [2.4, 3.2, 4.4][g]; const r0 = 1.098, r1 = r0 + [0.016, 0.026, 0.036][g]; x.beginPath(); x.moveTo(Math.cos(a) * r0 * k, Math.sin(a) * r0 * k); x.lineTo(Math.cos(a) * r1 * k, Math.sin(a) * r1 * k); x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = 0.95; x.font = '400 ' + Math.round(0.070 * k) + 'px "Voyages Serif", Georgia, serif';
    [['0', 0, -1], ['¼', 1, 0], ['½', 0, 1], ['¾', -1, 0]].forEach(([t, a, b]) => x.fillText(t, a * 1.172 * k, (b < 0 ? -1.250 : b * 1.185) * k + 2));
    if (etiquette) { x.textAlign = 'left'; x.globalAlpha = 0.9; x.font = 'italic 400 ' + Math.round(0.120 * k) + 'px "Voyages Serif", Georgia, serif'; x.fillText(etiquette, -1.21 * k, 1.13 * k); }
    return c;
  }
  /* compte-tours : rouleaux d'ivoire, le dernier tourne en continu */
  function rouleaux(x, L, H, tours, unite) {
    const v = Math.abs(tours) * 100, neg = tours < -0.004; x.save(); x.fillStyle = '#17110c'; x.fillRect(0, 0, L, H);
    const cols = unite === '%' ? 4 : 5, lc = L / (cols + 0.55), F = Math.round(H * 0.66) + 'px "Voyages Serif", Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const pos = (i) => { const p = Math.pow(10, 3 - i), e = v / p, b = Math.floor(e), f = e - b; return b % 10 + (p === 1 ? Math.pow(Math.max(0, (f - 0.55) / 0.45), 1.5) : Math.max(0, f - 1 + 1 / p) * p); };
    let X = 0; const cases = unite === '%' ? [0, 1, ',', 2, '%'] : ['s', 0, 1, ',', 2, 3];
    for (const c of cases) {
      const w = c === ',' ? lc * 0.55 : lc;
      const g = x.createLinearGradient(0, 0, 0, H); if (c === ',') { x.fillStyle = '#17110c'; } else { g.addColorStop(0, '#6d5f49'); g.addColorStop(0.22, '#d9ccb0'); g.addColorStop(0.5, '#f6eeda'); g.addColorStop(0.8, '#d3c5a6'); g.addColorStop(1, '#5e513d'); x.fillStyle = g; }
      x.fillRect(X + 1.5, 0, w - 3, H); x.save(); x.beginPath(); x.rect(X + 1, 0, w - 2, H); x.clip(); x.font = F;
      if (c === ',') { x.fillStyle = '#efe5cc'; x.fillText(',', X + w / 2, H * 0.50); }
      else if (c === '%') { x.fillStyle = '#2a211a'; x.fillText('%', X + w / 2, H * 0.52); }
      else if (c === 's') { x.fillStyle = neg ? '#8c1f14' : '#2a211a'; x.fillText(Math.abs(tours) < 0.004 ? '' : neg ? '−' : '+', X + w / 2, H * 0.52); }
      else { const p = pos(c), a = Math.floor(p), f = p - a; x.fillStyle = c >= 2 ? '#8c1f14' : '#2a211a'; x.fillText(a, X + w / 2, H * (0.53 - f)); x.fillText((a + 1) % 10, X + w / 2, H * (1.53 - f)); }
      x.restore(); X += w;
    }
    x.restore();
  }

  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl; let P = {}, fixe = null, acc = 0, cleFixe = '', tx = {}, M = {}, cam = null, cv = null, dernierTxt = [];
    const v = { ZA, Z, R1, R2, RK, PAN, grav: null };
    const N_ECH = 14;
    function monter() {
      P = { fixe: C.programme(null, FS_FIXE, 'verre'), obj: C.programme(VS_OBJ, FS_OBJ, 'objets', ['aP', 'aN', 'aM']) };
      fixe = null; acc = 0; tx = {};
      tx.bois = C.texture(1, 1, { donnees: new Uint8Array([92, 48, 26, 255]), repete: true });
      const im = new Image(); im.onload = () => { if (C.perdu || !P.fixe) return; const t = C.texture(0, 0, { source: im, mip: true, repete: true, aniso: true }); C.liberer(tx.bois); tx.bois = t; acc = 0; v.neuf = true; }; im.src = "images/noyer.webp";
      const grav = () => { if (!P.fixe) return; ['grav', 'grav1', 'grav2'].forEach((k, i) => { if (tx[k]) C.liberer(tx[k]); tx[k] = null; if (i && !opts.duo) return; const s = gravures(i ? opts.duo[i - 1] : null); tx[k] = C.texture(0, 0, { source: s, mip: true, flipY: true, aniso: true }); s.width = 1; }); acc = 0; v.neuf = true; };
      grav(); if (document.fonts && document.fonts.load) document.fonts.load('40px "Voyages Serif"', '0¼½¾').then((f) => { if (f.length) { grav(); dernierTxt = []; } }).catch(() => {});
      cv = document.createElement('canvas'); cv.width = 512; cv.height = 134; tx.txt0 = C.texture(0, 0, { source: cv }); tx.txt1 = C.texture(0, 0, { source: cv }); dernierTxt = [];
      M = {}; for (const [k, f] of [['manivelle', manivelle], ['plaque', plaque], ['monture', monture], ['bielle', bielle]]) {
        const d = new Float32Array(f()), vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        [[0, 3, 0], [1, 3, 12], [2, 2, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); }); gl.bindVertexArray(null); M[k] = { vao, b, n: d.length / 8 };
      }
    }
    /* ── caméra ── */
    v.cadrer = (o) => {
      const l = o.l, h = o.h, D = o.duo ? 11 : 5.8, tau = o.droite ? 0 : 0.20, haut = o.haut || 0, bas = o.bas || 0, paysage = l > h * 1.12;
      const utile = h - haut - bas, zoom = o.zoom || 1;
      const duo = !!o.duo; v.duo = duo; v.paysage = paysage; v.centres = !duo ? [[0, 0]] : paysage ? [[-1.32, 0], [1.32, 0]] : [[0, 1.31], [0, -1.31]];
      v.pan = !duo ? PAN : paysage ? [2.86, 1.72] : [1.62, 2.80]; v.plaqueEn = v.centres.map((c) => (duo ? [c[0] + 0.955, c[1] - 1.095] : paysage ? [1.255, -1.02] : [0, -1.44])); v.plaqueR = duo ? 0.78 : 1;
      /* demi-largeur et demi-hauteur du plan à montrer autour du centre */
      const dl = duo ? (paysage ? 2.72 : 1.27) : paysage ? 1.76 : 1.21, dh = duo ? (paysage ? 1.27 : 2.60) : paysage ? 1.25 : 1.42;
      const f0 = Math.min(l / (2 * dl), utile / (2 * dh)) * (o.serre || 1);                              // pixels par unité, au plan de l'encre
      const f = f0 * zoom, cx = o.cx || 0, cy = o.cy || 0;
      const Cc = [0, -Math.sin(tau) * D, Math.cos(tau) * D + ZA], F = [0, Math.sin(tau), -Math.cos(tau)], R = [1, 0, 0], U = [0, Math.cos(tau), Math.sin(tau)];
      const kx = l / (2 * f * D), ky = h / (2 * f * D);     // demi-champ
      const milieu = haut + utile / 2 - (paysage || duo ? 0 : 0.13 * f0);
      const dec = [-cx * f * 2 / l + (o.decx || 0), 1 - 2 * milieu / h - cy * f * 2 / h];
      v.milieu = [l / 2, milieu];
      cam = { l, h, C: Cc, F, R: R.map((x) => x * kx), U: U.map((x) => x * ky), dec, f, D, tau };
      const n = 0.5, loin = 20, A = -(loin + n) / (loin - n), B = -2 * loin * n / (loin - n), T = (e) => -(e[0] * Cc[0] + e[1] * Cc[1] + e[2] * Cc[2]);
      const X = R, Y = U, W = F.map((x) => -x), a = 1 / kx, b = 1 / ky;
      const col = (i) => [a * X[i] - dec[0] * W[i], b * Y[i] - dec[1] * W[i], A * W[i], -W[i]];
      cam.vp = new Float32Array([...col(0), ...col(1), ...col(2), a * T(X) - dec[0] * T(W), b * T(Y) - dec[1] * T(W), A * T(W) + B, -T(W)]);
      acc = 0; v.cam = cam; return cam;
    };
    v.lab = (z, cen) => {       // colonnes : coefficients de x, de y, de 1
      z = z == null ? ZA : z; const { C: c, F, R, U, dec } = cam, e = [F[0] - dec[0] * R[0] - dec[1] * U[0], F[1] - dec[0] * R[1] - dec[1] * U[1], F[2] - dec[0] * R[2] - dec[1] * U[2]], k = z - c[2];
      const q = (d) => [c[0] * d[2] + k * d[0], c[1] * d[2] + k * d[1], d[2]];
      const m = [...q(R), ...q(U), ...q(e)]; if (cen) for (let i = 0; i < 9; i += 3) { m[i] -= cen[0] * m[i + 2]; m[i + 1] -= cen[1] * m[i + 2]; } return new Float32Array(m);
    };
    v.versPlan = (px, py, z) => { const m = v.lab(z), x = px / cam.l * 2 - 1, y = 1 - py / cam.h * 2, w = m[2] * x + m[5] * y + m[8]; return [(m[0] * x + m[3] * y + m[6]) / w, (m[1] * x + m[4] * y + m[7]) / w]; };
    v.versEcran = (x, y, z) => { const m = cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * cam.l, (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * cam.h]; };

    /* ── décor immobile : une image tout de suite, puis l'anticrénelage s'accumule ── */
    v.fixe = (lumiere, tout) => {
      const cle = [cam.l, cam.h, lumiere, v.duo].join(), w = cam.l, h = cam.h;
      if (!fixe || fixe.w !== w || fixe.h !== h) { C.liberer(fixe); fixe = C.cible(w, h, {}); acc = 0; }
      if (cle !== cleFixe) { cleFixe = cle; acc = 0; }
      v.change = acc < N_ECH;
      do {
        if (acc >= N_ECH) break;
        const g = 0.7548776662, g2 = 0.5698402910, jx = acc ? (0.5 + acc * g) % 1 - 0.5 : 0, jy = acc ? (0.5 + acc * g2) % 1 - 0.5 : 0;
        if (acc) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, 1 / (acc + 1)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
        C.versCible(fixe); if (!acc) gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
        C.utiliser(P.fixe, { uC: cam.C, uF: cam.F, uR: cam.R, uU: cam.U, uDec: cam.dec, uJit: [jx / w, jy / h], uBois: tx.bois, uGrav: v.duo ? tx.grav1 : tx.grav, uGrav2: tx.grav2 || tx.grav, uPan: v.pan, uCen: v.centres.concat(v.centres).slice(0, 2).flat(), uNb: v.centres.length, uEtend: v.duo ? 1.6 : 1, uLum: LUMS[lumiere] || 0 }); C.plein(); gl.disable(gl.BLEND);
        acc++;
      } while (tout);
      return fixe;
    };
    v.pret = () => acc >= N_ECH;

    v.objets = (o) => {
      const lum = LUMS[o.lumiere] || 0; if (!P.obj) return;
      (o.plaques || []).forEach((p, i) => { const t = p.v.toFixed(3) + p.unite; if (t !== dernierTxt[i]) { dernierTxt[i] = t; rouleaux(cv.getContext('2d'), cv.width, cv.height, p.v, p.unite); C.envoyer(tx['txt' + i], cv); } });
      C.versCible(null); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      C.utiliser(P.obj, { uVP: cam.vp, uC: cam.C, uLum: lum, uTxt: tx.txt0, uBois: tx.bois, uLong: 0 });
      const tir = (m, pose, ori) => { gl.uniform4fv(P.obj.u.uPose, pose); gl.uniform3fv(P.obj.u.uOri, ori); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
      (o.plaques || []).forEach((p, i) => { if (i) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.txt1.t); } tir(M.plaque, [1, 0, v.plaqueR, 0], [v.plaqueEn[i][0], v.plaqueEn[i][1], 0]); });
      v.centres.forEach((c, i) => { const a = o.phis[i]; tir(M.manivelle, [Math.cos(a), Math.sin(a), 1, 0], [c[0], c[1], 0]); });
      if (o.bielle && v.duo) {
        const [a, b] = v.centres, k = (c, f) => [c[0] + RK * Math.cos(f), c[1] + RK * Math.sin(f)], p = k(a, o.phis[0]), q = k(b, o.phis[1]), L = Math.hypot(q[0] - p[0], q[1] - p[1]), t = Math.atan2(q[1] - p[1], q[0] - p[0]);
        gl.uniform1f(P.obj.u.uLong, L); tir(M.bielle, [Math.cos(t), Math.sin(t), 1, 0], [p[0], p[1], 0]); gl.uniform1f(P.obj.u.uLong, 0);
      }
      gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
    };
    /* fenêtre d'atelier : la manivelle porte ombre sur la porcelaine (à multiplier sur l'image) */
    v.ombre = (o) => {
      if (o.lumiere !== 'atelier') return;
      if (!P.ombre) P.ombre = C.programme(null, FS_OMBRE, 'ombre'); if (!P.ombre) return;
      gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_COLOR); C.versCible(null); gl.disable(gl.DEPTH_TEST);
      v.centres.forEach((c, i) => { C.utiliser(P.ombre, { uLab: v.lab(0.02, c), uA: [Math.cos(o.phis[i]), Math.sin(o.phis[i])] }); C.plein(); }); gl.disable(gl.BLEND);
    };
    v.monture = (o) => {     // par-dessus tout : { x, y, z, r }
      C.versCible(null); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); C.utiliser(P.obj, { uVP: cam.vp, uC: cam.C, uLum: LUMS[o.lumiere] || 0, uTxt: tx.txt0, uBois: tx.bois, uLong: 0 });
      /* le manche sort toujours de la cuve */ const t = o.x < -0.05 ? Math.PI + 1.7 : 0; gl.uniform4fv(P.obj.u.uPose, [Math.cos(t), Math.sin(t), o.r, o.z]); gl.uniform3fv(P.obj.u.uOri, [o.x, o.y, 0]);  gl.bindVertexArray(M.monture.vao); gl.drawArrays(gl.TRIANGLES, 0, M.monture.n); gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
    };
    v.restaurerContexte = monter;
    v.detruire = () => { C.liberer(fixe); for (const k in tx) C.liberer(tx[k]); for (const k in P) C.liberer(P[k]); for (const k in M) { gl.deleteBuffer(M[k].b); gl.deleteVertexArray(M[k].vao); } P = {}; };
    monter();
    return v;
  }

  const programmes = () => [[null, FS_FIXE, 'verre'], [VS_OBJ, FS_OBJ, 'objets', ['aP', 'aN', 'aM']], [null, FS_OMBRE, 'ombre']];
  SI.verre = { programmes, creer, Z, ZA, RK, rouleaux };
})(window.SI);

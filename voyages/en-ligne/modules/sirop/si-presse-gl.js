/* La Lettre dans le sirop · la presse : nuanceurs et géométries (voir si-presse.js). Pose SI.presseGL.
   Repère : la table est le plan z = 0, x à droite, y vers le fond (haut de l'écran) ; la cuve mesure au plus 1.
   La feuille est une surface développable : une ligne de pli avance, au-delà le papier suit un arc puis file droit. */
(function (SI) {
  'use strict';
  const T = '#version 300 es\nprecision highp float; precision highp sampler2D;\n';
  const LUM = `
const vec3 SOLEIL = normalize(vec3(-.45, .55, .70));
uniform int uLum; uniform sampler2D uOmbre;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ombreFeuille(vec3 w){
  vec2 uv = (w.xy - SOLEIL.xy / SOLEIL.z * w.z) / 3.2 + .5;
  vec4 a = textureLod(uOmbre, uv, 1.2);
  float h = a.g / max(a.r, 1e-4);
  float lod = 1.2 + clamp(h * 14., 0., 4.5);
  float s = textureLod(uOmbre, uv, lod).r;
  return 1. - s * mix(.55, .2, clamp(h * 2.5, 0., 1.));
}
vec3 teinteJour(vec3 c){ if (uLum == 1) return c * vec3(.10, .085, .17); if (uLum == 2) return c * vec3(1.10, .93, .74); return c; }
`;
  /* maillages ordinaires : position, normale, uv */
  const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform mat4 uPV; out vec3 vP, vN; out vec2 vU;
void main(){ vP = aP; vN = aN; vU = aU; gl_Position = uPV * vec4(aP, 1.); }`;

  const FS_BOIS = T + LUM + `
in vec3 vP, vN; in vec2 vU; out vec4 o; uniform sampler2D uTex; uniform vec3 uOeil, uTeinte; uniform float uMetal; uniform vec4 uCadre;
void main(){
  vec3 n = normalize(vN), v = normalize(uOeil - vP);
  vec3 c = pow(texture(uTex, vU).rgb, vec3(2.2)) * uTeinte;
  float d = max(dot(n, SOLEIL), 0.);
  float spec = pow(max(dot(reflect(-SOLEIL, n), v), 0.), mix(34., 60., uMetal));
  vec3 col = c * (.36 + 1.25 * d) + spec * mix(vec3(.20, .15, .10), c * 3.5 + .12, uMetal);
  col += c * pow(abs(1. - abs(n.z)), 2.) * .25;
  col *= ombreFeuille(vP);
  col = teinteJour(col);
  o = vec4(pow(col / (1. + col * .12), vec3(1. / 2.2)), 1.);
}`;

  const FS_TABLE = T + LUM + `
in vec3 vP; out vec4 o; uniform sampler2D uTex; uniform vec4 uCadre; uniform vec3 uOeil;
float boite(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
void main(){
  vec2 uv = vP.xy * .62 + .5;
  vec3 c = pow(texture(uTex, vec2(uv.y, uv.x)).rgb, vec3(2.2));
  float d = boite(vP.xy - uCadre.xy - vec2(.035, -.04), uCadre.zw);
  float occ = 1. - .62 * exp(-max(d, 0.) / .045);
  float fen = exp(-dot((vP.xy - vec2(-.75, .7)) * vec2(.8, 1.), (vP.xy - vec2(-.75, .7))) * .75);
  vec3 col = c * (.55 + 1.55 * fen) * occ;
  vec3 v = normalize(uOeil - vP);
  col += vec3(.16, .10, .06) * pow(max(dot(reflect(-SOLEIL, vec3(0, 0, 1)), v), 0.), 14.) * occ;
  col *= ombreFeuille(vP);
  col = teinteJour(col);
  col *= 1. - .3 * smoothstep(.6, 1.9, length(vP.xy));
  o = vec4(pow(col, vec3(1. / 2.2)) + (h21(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

  /* les encres : absorbance de Beer-Lambert */
  const ENCRES = `
uniform vec3 uA[5]; uniform vec3 uE[5];
vec3 absorbance(vec4 c0, float k){ return uA[0] * c0.x + uA[1] * c0.y + uA[2] * c0.z + uA[3] * c0.w + uA[4] * k; }
vec3 emission(vec4 c0, float k){ return uE[0] * c0.x + uE[1] * c0.y + uE[2] * c0.z + uE[3] * c0.w + uE[4] * k; }
`;
  /* le fond de la cuve : la table lumineuse vue à travers le sirop */
  const FS_CUVE = T + LUM + ENCRES + `
in vec3 vP; in vec2 vU; out vec4 o;
uniform sampler2D uC0, uC1, uTrace; uniform int uRot, uVierge; uniform vec2 uDim, uTexel; uniform float uT;
vec2 champ(vec2 a){ return uRot == 1 ? vec2(a.y, 1. - a.x) : a; }
void main(){
  vec2 uv = champ(vU);
  vec4 c0 = texture(uC0, uv), c1 = texture(uC1, uv);
  float sol = c1.a;
  vec3 ab = absorbance(c0, c1.r);
  if (uVierge == 1) ab = texture(uTrace, uv).rgb;
  vec2 bord = min(vU, 1. - vU) * uDim;
  float m = min(bord.x, bord.y);
  float halo = 1. - .16 * dot(vU - .5, vU - .5) * 2.;
  vec3 col;
  if (uLum == 1) col = vec3(.006, .005, .016) + (uVierge == 1 ? ab * .2 : emission(c0, c1.r) * .9) * (1. - sol);
  else {
    vec3 fond = (uLum == 2 ? vec3(.86, .80, .66) : vec3(.955, .945, .915)) * halo;
    if (uLum == 2) fond *= .9 + .25 * smoothstep(.9, 0., length((vU - vec2(.2, .85)) * vec2(1., 1.6)));
    col = fond * exp(-ab * 1.05);
  }
  /* le ménisque et l'ombre du verre */
  col *= 1. - .30 * exp(-m / .014) - .10 * exp(-m / .06);
  col += (uLum == 1 ? .03 : .22) * exp(-pow(abs((m - .011) / .0032), 2.));
  /* le galet : pierre polie */
  if (sol > .02) {
    float a = texture(uC1, uv + vec2(uTexel.x * 4., 0.)).a - texture(uC1, uv - vec2(uTexel.x * 4., 0.)).a;
    float b = texture(uC1, uv + vec2(0., uTexel.y * 4.)).a - texture(uC1, uv - vec2(0., uTexel.y * 4.)).a;
    vec2 g = uRot == 1 ? vec2(-b, a) : vec2(a, b);
    vec2 n2 = -g / max(length(g), 1e-4) * min(1., length(g) * 1.3);
    vec3 n = normalize(vec3(n2.x, -n2.y, .75));
    vec3 pierre = vec3(.055, .048, .044) * (.6 + 1.6 * max(dot(n, SOLEIL), 0.)) * (.85 + .3 * h21(floor(vU * uDim * 420.)));
    pierre += .5 * pow(max(dot(reflect(-SOLEIL, n), vec3(0, 0, 1)), 0.), 24.);
    col = mix(col, teinteJour(pierre), smoothstep(.3, .7, sol));
  }
  col *= mix(1., ombreFeuille(vP), .8);
  o = vec4(pow(max(col, 0.), vec3(1. / 2.2)) + (h21(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

  const FS_VERRE = T + LUM + `
in vec3 vP, vN; out vec4 o; uniform vec3 uOeil;
void main(){
  vec3 n = normalize(vN), v = normalize(uOeil - vP);
  float f = pow(1. - max(dot(n, v), 0.), 3.);
  float s = pow(max(dot(reflect(-SOLEIL, n), v), 0.), 60.) + .5 * pow(max(dot(reflect(-normalize(vec3(.6, -.3, .6)), n), v), 0.), 30.);
  vec3 c = vec3(.42, .60, .55) * (.25 + .5 * f) + s * 1.3;
  o = vec4(teinteJour(c), clamp(.22 + .5 * f + s, 0., .92));
}`;

  /* ── la feuille ── aU = (a, b) : a vers la droite, b vers le bas, sur la cuve */
  const VS_FEUILLE = `#version 300 es
layout(location=0) in vec2 aU;
uniform mat4 uPV; uniform vec2 uDim, uCentre; uniform float uPli, uZ, uVol, uOmbrer; uniform vec4 uPose; uniform vec2 uPoseDim; uniform float uPoseK;
out vec3 vP, vN; out vec2 vU; out float vCreux;
const float R = .075, TM = 2.86;
void main(){
  vec3 P = vec3((aU.x - .5) * uDim.x + uCentre.x, (.5 - aU.y) * uDim.y + uCentre.y, uZ), N = vec3(0, 0, 1);
  float s = (1. - aU.y) * uDim.y, c = uPli * (uDim.y + .10) + (aU.x - .5) * .10 * sin(3.14159 * min(uPli, 1.)) * step(.001, uPli);
  vCreux = 0.;
  if (s < c) {
    float u = c - s, th = min(u / R, TM), dy, z;
    if (u < R * TM) { dy = R * sin(th); z = R * (1. - cos(th)); }
    else { float r = u - R * TM; dy = R * sin(TM) + r * cos(TM); z = R * (1. - cos(TM)) + r * sin(TM) * .85; }
    P.y = uCentre.y - uDim.y * .5 + c - dy; P.z = uZ + z; N = vec3(0., sin(th), cos(th)); vCreux = exp(-pow(abs((u - R * 1.6) / (R * 2.)), 2.));
  }
  /* la feuille descend (uVol) : elle flotte en ondulant */
  P.z += uVol * (.42 + .05 * sin(aU.x * 3.3 + uVol * 4.) + .09 * (1. - aU.y)); P.y += uVol * .16;
  /* la feuille présentée : retournée, à plat, face à l'œil */
  if (uPoseK > 0.) {
    float k = uPoseK * uPoseK * (3. - 2. * uPoseK);
    vec3 Q = vec3((.5 - aU.x) * uPoseDim.x + uPose.x, (.5 - aU.y) * uPoseDim.y + uPose.y, uPose.z);
    P = mix(P, Q, k); P.z += sin(3.14159 * k) * .10 * (1. - abs(aU.x - .5));
    N = normalize(mix(N, vec3(0, 0, -1), k) + vec3(0., (1. - k) * k, 0.)); vCreux *= 1. - k;
  }
  vP = P; vN = N; vU = aU;
  if (uOmbrer > .5) { vec3 SOL = normalize(vec3(-.45, .55, .70)); gl_Position = vec4((P.xy - SOL.xy / SOL.z * P.z) / 1.6, 0., 1.); }
  else gl_Position = uPV * vec4(P, 1.);
}`;
  const FS_OMBRE = T + 'in vec3 vP; out vec4 o; void main(){ o = vec4(1., clamp(vP.z, 0., 1.), 0., 1.); }';
  const FS_FEUILLE = T + LUM + `
in vec3 vP, vN; in vec2 vU; in float vCreux; out vec4 o;
uniform sampler2D uPage, uPapier; uniform vec3 uOeil; uniform float uMouille, uPoseK, uPresente, uRevele; uniform vec2 uDim;
float vn(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
void main(){
  vec3 n = normalize(vN), v = normalize(uOeil - vP);
  if (uPresente > .5) n = vec3(0, 0, -1);
  float face = dot(n, v);
  bool imprimee = face < 0.;
  if (imprimee) n = -n;
  /* le bord à la forme : une déchirure douce, des fibres qui dépassent, l'épaisseur qui prend la lumière */
  vec2 d = min(vU, 1. - vU) * uDim, q = vU * uDim;
  float bd = min(d.x, d.y) + (vn(q * 31.) - .5) * .0050 + (vn(q * 83. + 11.) - .5) * .0022 - .0016;
  float px = max(fwidth(bd), 4e-4);
  float a = smoothstep(-px, px, bd);
  float travers_ = d.x < d.y ? q.y : q.x, dedans = d.x < d.y ? d.x : d.y;
  float fil = smoothstep(.56, .80, vn(vec2(travers_ * 420. + vn(q * 160.) * 3., dedans * 110.)));
  a = max(a, fil * .34 * smoothstep(-.0032, -.0003, bd));
  if (a < .02) discard;
  vec2 uvp = vec2(1. - vU.x, vU.y);
  vec3 c;
  if (imprimee) {
    c = texture(uPage, uvp).rgb;
    if (uRevele < 1.) {                                     // le papier boit : l'encre monte par taches
      vec2 p = uvp * uDim;
      float n = vn(p * 9.) * .65 + vn(p * 37.) * .25 + vn(p * 160.) * .10;
      vec3 blanc = texture(uPapier, p * 1.7).rgb * vec3(.995, .982, .950);
      c = mix(blanc, c, smoothstep(n - .10, n + .10, uRevele * 1.3 - .15));
    }
  }
  else {
    vec3 pap = texture(uPapier, vec2(vU.x * uDim.x, vU.y * uDim.y) * 1.7).rgb;
    vec3 travers = textureLod(uPage, uvp, 3.2).rgb / max(textureLod(uPage, vec2(.012, .012), 3.).rgb, vec3(.2));
    c = pap * vec3(.985, .972, .94) * mix(vec3(1.), min(travers, vec3(1.)), .30 * uMouille * (1. - vCreux) * step(1., uRevele));
  }
  vec3 lin = pow(c, vec3(2.2));
  float l = dot(n, SOLEIL);
  float lum = mix(.62 + .52 * max(l, 0.), 1.04, uPoseK);
  lum += .10 * max(-l, 0.) * (1. - uPoseK);
  lum *= 1. - .30 * vCreux * (imprimee ? 1. : .6);
  vec2 cote = d.x < d.y ? vec2(vU.x < .5 ? -1. : 1., 0.) : vec2(0., vU.y < .5 ? 1. : -1.);
  if (imprimee && uPoseK > .5) cote.x = -cote.x;
  float tranche = 1. - smoothstep(0., .0075, bd);
  lum *= 1. + tranche * (dot(cote, vec2(-.6, .8)) > 0. ? .07 : -.14) - .04 * (1. - smoothstep(0., .03, bd));
  if (uPoseK >= 1.) lum *= 1.02 - .07 * dot(vU - vec2(.65, .3), vU - vec2(.65, .3));
  vec3 col = lin * lum;
  col = uLum == 1 ? col * mix(vec3(.14, .12, .22), vec3(.80, .77, .84), uPoseK) : uLum == 2 ? col * vec3(1.02, .93, .80) : col;
  o = vec4(pow(col, vec3(1. / 2.2)) + (h21(gl_FragCoord.xy) - .5) / 255., a);
}`;

  /* ── la page : le papier et ce qu'il a bu ── vUv.y = 0 en haut de la page */
  const FS_PAGE = T + ENCRES + `
in vec2 vUv; out vec4 o;
uniform sampler2D uC0, uC1, uV, uTrace, uPapier, uLegende;
uniform int uTech, uTour, uMiroir, uCuveRot; uniform vec4 uCadre; uniform vec2 uDim; uniform float uSeuil, uVmax, uForce;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
void main(){
  vec2 p = vUv * uDim;                                     // en unités de table
  vec3 papier = texture(uPapier, p * 1.7).rgb;
  float g = bruit(p * 520.) * .55 + bruit(p * 1300.) * .45, nuage = bruit(p * 17.) * .6 + bruit(p * 47.) * .4;
  float relief = dot(texture(uPapier, p * 1.7 + vec2(.0012, .0012)).rgb - papier, vec3(1.)) * 6.;
  vec3 col = papier * vec3(.995, .982, .950) * (.985 + .03 * nuage);
  vec2 a = (vUv - uCadre.xy) / uCadre.zw;                   // dans le cadre de l'image (lecture)
  /* la cuvette : le bord de l'empreinte */
  vec2 db = (abs(a - .5) - .5) * uCadre.zw * uDim; float bord = max(db.x, db.y);
  col *= 1. - .045 * exp(-pow(abs((bord - .012) / .0016), 2.)) + .05 * exp(-pow(abs((bord - .0150) / .0014), 2.));
  if (bord < .012) col *= .992;
  if (bord < 0.) {
    vec2 q = a;
    if (uMiroir == 1) q.x = 1. - q.x;
    if (uTour == 1) q = vec2(q.y, 1. - q.x); else if (uTour == 2) q = 1. - q; else if (uTour == 3) q = vec2(1. - q.y, q.x);
    vec2 uv = uCuveRot == 1 ? vec2(q.y, 1. - q.x) : q;
    /* le papier boit : un tremblement à l'échelle des fibres */
    vec2 bave = vec2(bruit(p * 340. + 7.), bruit(p * 340. + 31.)) - .5;
    uv += bave * .0022;
    float prise = .80 + .40 * g + relief * .12;
    vec4 c0 = texture(uC0, uv), c1 = texture(uC1, uv);
    float sol = c1.a;
    if (uTech == 0) {
      vec2 e = vec2(.0022, 0.);
      vec3 ab = absorbance(c0, c1.r), ab2 = .25 * (absorbance(texture(uC0, uv + e.xy), texture(uC1, uv + e.xy).r) + absorbance(texture(uC0, uv - e.xy), texture(uC1, uv - e.xy).r)
        + absorbance(texture(uC0, uv + e.yx), texture(uC1, uv + e.yx).r) + absorbance(texture(uC0, uv - e.yx), texture(uC1, uv - e.yx).r));
      ab = max(ab + (ab - ab2) * .9, 0.);                   // l'encre se rassemble au bord des filets
      vec3 od = ab * 1.20 * uForce * prise * (.93 + .14 * nuage);
      od = 2.9 * (1. - exp(-od / 2.9));
      col *= exp(-od * (1. - sol));
    } else if (uTech == 1) {
      float w = texture(uV, uv).r / uVmax;
      for (int k = 0; k < 2; k++) {
        float x = (k == 0 ? w : -w);
        vec3 ab = k == 0 ? vec3(.10, 1.25, 1.75) : vec3(1.95, 1.05, .30);
        float s = uSeuil, fw = fwidth(x) + 1e-4;
        float aplat = smoothstep(s - fw, s + fw, x);
        float ton = aplat * (.08 + .50 * pow(clamp((x - s) / (1.15 - s), 0., 1.), .8));
        /* les lignes de même rotation, en taille-douce */
        float n = log(max(x, s) / s) * 4.6, fn = fwidth(n) + 1e-4;
        float trait = aplat * (1. - smoothstep(.14, .14 + fn * 1.2, abs(fract(n + .5) - .5)));
        col *= exp(-ab * (ton + trait * .85) * uForce * prise * (1. - sol));
      }
    } else {
      vec3 od = texture(uTrace, uv).rgb;
      col *= exp(-2.3 * (1. - exp(-od * uForce / 2.3)) * prise * (1. - sol));
    }
    if (uTech == 1 && sol > .5) col *= .93;
  }
  vec4 l = texture(uLegende, vUv);
  col = mix(col, vec3(.27, .24, .22), l.a * (.62 + .35 * g));
  o = vec4(col, 1.);
}`;

  const VS_TRAIT = `#version 300 es
layout(location=0) in vec2 aP; layout(location=1) in vec3 aC; out vec3 vC;
void main(){ vC = aC; gl_Position = vec4(aP * 2. - 1., 0., 1.); }`;
  const FS_TRAIT = T + 'in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 0.); }';

  /* la loupe : un disque de la page, grossi, cerclé de laiton */
  const FS_LOUPE = T + `
in vec2 vUv; out vec4 o; uniform sampler2D uPage, uTex; uniform vec2 uC, uUv, uEch; uniform float uR; uniform int uLum;
void main(){
  vec2 d = (gl_FragCoord.xy - uC) / uR; float r = length(d);
  if (r > 1.34) discard;
  vec3 col = vec3(0.); float a = 0.;
  if (r < 1.) {
    float grossi = 1. - .10 * r * r * r * r;
    vec2 uv = uUv + vec2(d.x, -d.y) * uR * uEch * grossi;
    col = texture(uPage, uv).rgb;
    if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) col = vec3(.20, .11, .06);
    col *= 1. - .22 * smoothstep(.72, 1., r);
    col += .20 * exp(-pow(abs((length(d - vec2(-.35, .45)) - .1) / .22), 2.)) + .10 * exp(-pow(abs((r - .93) / .025), 2.)) * smoothstep(-.2, .8, d.y - d.x);
    if (uLum == 1) col *= vec3(.82, .79, .86);
    a = 1.;
  }
  if (r >= .985 && r < 1.12) {
    float t = (r - 1.05) / .07;
    vec3 n = normalize(vec3(d / r * t, sqrt(max(0., 1. - t * t)) + .2));
    vec3 lt = texture(uTex, vec2(atan(d.y, d.x) * .3, r)).rgb;
    col = lt * (.45 + .9 * max(dot(n, normalize(vec3(-.45, .55, .7))), 0.)) + pow(max(dot(reflect(-normalize(vec3(-.45, .55, .7)), n), vec3(0, 0, 1)), 0.), 18.) * vec3(1., .9, .7) * .8;
    a = smoothstep(.985, 1., r) * (1. - smoothstep(1.10, 1.12, r));
    if (r < 1.) a = 1.;
  } else if (r >= 1.12) { a = .28 * (1. - smoothstep(1.12, 1.34, length(d - vec2(.07, -.09)) )); }
  o = vec4(col, a);
}`;

  /* ── géométries ── sommets [position 3, normale 3, uv 2] ── */
  function pave(F, cx, cy, cz, lx, ly, lz, r, fil, ech) {
    const h = [lx / 2, ly / 2, lz / 2]; r = Math.min(r, Math.min(...h) * .95);
    const axes = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
    const bords = (i) => { const e = h[i], v = []; v.push(-e); for (let k = 1; k <= 3; k++) v.push(-e + r * k / 3); for (let k = 0; k <= 2; k++) v.push(e - r + r * k / 3); v.push(e); return v; };
    for (const [n, u, v] of axes) for (const s of [-1, 1]) {
      const U = bords(u), V = bords(v), base = F.v.length / 8;
      for (const b of V) for (const a of U) {
        const p = [0, 0, 0]; p[n] = s * h[n]; p[u] = a; p[v] = b;
        const q = p.map((x, i) => Math.max(-(h[i] - r), Math.min(h[i] - r, x)));
        const d = p.map((x, i) => x - q[i]), L = Math.hypot(...d) || 1, N = d.map((x) => x / L);
        const P = q.map((x, i) => x + N[i] * r);
        /* le fil du bois suit l'axe `fil` */
        const long = P[fil], trav = fil === 0 ? P[1] + P[2] : fil === 1 ? P[0] + P[2] : P[0] + P[1];
        F.v.push(P[0] + cx, P[1] + cy, P[2] + cz, N[0], N[1], N[2], trav * ech + cx * .7, long * ech + cy * .37);
      }
      for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < U.length - 1; i++) {
        const k = base + j * U.length + i;
        if (s > 0) F.i.push(k, k + 1, k + U.length + 1, k, k + U.length + 1, k + U.length); else F.i.push(k, k + U.length + 1, k + 1, k, k + U.length, k + U.length + 1);
      }
    }
    return F;
  }
  /* pièce tournée : profil [[rayon, z], …] autour de la verticale posée en (cx, cy) */
  function tour(F, cx, cy, prof, n, ech) {
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, z0] = prof[k], [r1, z1] = prof[k + 1], L = Math.hypot(r1 - r0, z1 - z0) || 1, nr = (z1 - z0) / L, nz = -(r1 - r0) / L, base = F.v.length / 8;
      for (let j = 0; j <= n; j++) {
        const t = j / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        F.v.push(cx + r0 * c, cy + r0 * s, z0, nr * c, nr * s, nz, (cx + r0 * c) * ech, (cy + r0 * s) * ech);
        F.v.push(cx + r1 * c, cy + r1 * s, z1, nr * c, nr * s, nz, (cx + r1 * c) * ech, (cy + r1 * s) * ech);
      }
      for (let j = 0; j < n; j++) { const a = base + j * 2; F.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    }
    return F;
  }

  SI.presseGL = { VS, FS_BOIS, FS_TABLE, FS_CUVE, FS_VERRE, VS_FEUILLE, FS_OMBRE, FS_FEUILLE, FS_PAGE, VS_TRAIT, FS_TRAIT, FS_LOUPE, pave, tour };
})(window.SI);

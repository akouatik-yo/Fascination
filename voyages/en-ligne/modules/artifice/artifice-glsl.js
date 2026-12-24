/* Voyages — briques/artifice · les nuanceurs (WebGL2, GLSL ES 3.00)
   SEG    : une étoile = un segment doux (profil gaussien ramené à zéro au bord du quadrilatère, largeur
            minimale, énergie étalée le long du segment) ; deux usages : le dépôt dans les tampons de
            persistance (segment parcouru depuis l'image précédente) et la tête nette ; la lumière est
            multipliée, dès le dépôt, par la visibilité du décor (cachée derrière les arbres, la jetée…) ;
   FONDU  : la persistance s'efface : dst × exp(−dt/τ) − ε, par le mélange seul (pas de lecture) ;
   SOMME  : persistance courte + longue → lumière de la scène ;
   FUMEE  : bouffées éclairées (couleur calculée sur le processeur), bord doux, texture de bruit ;
   CUIRE  : une fois par cadrage, en définition d'écran : visibilité des feux lointains (le ciel de la
            photo), des feux proches (tout sauf le premier plan), nature du pixel, proximité du ciel ;
   OBJ    : les pièces posées au sol (bac à sable), en sprites d'un atlas, éclairées par les feux ;
   BAS/HAUT : le halo en pyramide de briques/feu (13 lectures, moyenne de Karis, remontée en tente) ;
   LUMI   : l'éclairage des surfaces par les éclats, en vrai 3D, en quart de définition ;
   COMPO  : la photo de l'étang (étoiles animées, eau qui ondule, reflets des feux, re-éclairage par
            les éclats d'après des masques et une profondeur déduite de l'image) ou le sol du bac à sable
            (plage de nuit éclairée par les feux en vrai 3D, lac, rive lointaine tirée de la photo), la
            fumée, les pièces, le halo, la courbe filmique de FKR (Lottes), vignetage, tramage. */
(function () {
  'use strict';
  const V = `#version 300 es
precision highp float; precision highp sampler2D; precision highp int;
`;
  const HASH = `
// hachage entier PCG (Jarzynski et Olano 2020), le même que le moteur de Fascinations : robuste loin de l'origine
uint pcgU(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float alea(vec2 p){ uvec2 u = floatBitsToUint(p); return float(pcgU(u.x ^ pcgU(u.y))) * (1. / 4294967296.); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(alea(i), alea(i + vec2(1, 0)), u.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), u.x), u.y); }
`;
  const QUAD = V + `
out vec2 vUv;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  // ───── segments (étoiles) ─────
  const VS_SEG = V + `
layout(location = 0) in vec4 aP;   // x0, y0, x1, y1 (pixels du tampon, y vers le bas)
layout(location = 1) in vec4 aC;   // largeur (négative : « devant »), r, g, b (déjà multipliés par l'éclat)
uniform vec2 uRes; uniform float uMode, uGain, uTete, uEtal, uMinW;
out vec2 vLoc; out float vLen, vW, vDev; out vec3 vCol;
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(0., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(0., 1.) : k == 3 ? vec2(0., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  float w0 = abs(aC.x);
  vDev = aC.x < 0. ? 1. : 0.;
  float w = max(w0, uMinW);
  vec2 p0 = aP.xy, p1 = aP.zw, d = p1 - p0;
  float L = length(d);
  if (uMode > .5){ float hl = min(L, uTete * w); p0 = p1 - (L > 1e-4 ? d / L * hl : vec2(0.)); d = p1 - p0; L = hl; }
  vec2 ax = L > 1e-3 ? d / L : vec2(1., 0.), nr = vec2(-ax.y, ax.x);
  float along = mix(-2. * w, L + 2. * w, cn.x), across = cn.y * 2. * w;
  vec2 pos = p0 + ax * along + nr * across;
  gl_Position = vec4(pos.x / uRes.x * 2. - 1., 1. - pos.y / uRes.y * 2., 0., 1.);
  vLoc = vec2(along, across); vLen = L; vW = w;
  float e = w0 / w;
  vCol = aC.yzw * uGain * e / (1. + uEtal * L / w);
}`;
  const FS_SEG = V + `
in vec2 vLoc; in float vLen, vW, vDev; in vec3 vCol; uniform float uMode, uAvecVis; uniform sampler2D uVis; uniform vec2 uRes; out vec4 o;
void main(){
  float t = clamp(vLoc.x, 0., vLen);
  vec2 q = vec2(vLoc.x - t, vLoc.y) / vW;
  float k = max(0., exp(-dot(q, q)) - .0183) * 1.0187;
  if (uMode > .5) k *= mix(.35, 1., vLen > 1e-3 ? t / vLen : 1.);
  // les têtes nettes : le décor les cache tout de suite (la persistance, elle, l'est dans la somme)
  if (uAvecVis > .5){ vec4 vis = texture(uVis, gl_FragCoord.xy / uRes); k *= vDev > .5 ? vis.g : vis.r; }
  o = vec4(vCol * k, k * vDev * min(1., dot(vCol, vec3(1.)) * 4.));
}`;

  const FS_FONDU = V + `uniform vec4 uE; out vec4 o; void main(){ o = uE; }`;
  const FS_SOMME = V + `
in vec2 vUv; uniform sampler2D uC, uL, uVis; uniform float uGc, uGl; out vec4 o;
// le décor cache la lumière : le ciel de la photo pour les feux lointains, tout sauf le premier plan pour les proches
// (la part « devant » est gardée dans l'alpha des tampons)
void main(){ vec4 c = texture(uC, vUv), l = texture(uL, vUv), v = texture(uVis, vUv); float a = c.a + l.a;
  o = max(vec4((c.rgb * uGc + l.rgb * uGl) * mix(v.r, v.g, clamp(a * 3., 0., 1.)), a), 0.); }`;

  // ───── fumée ─────
  const VS_FUM = V + `
layout(location = 0) in vec4 aP;   // sx, sy, rayon (négatif : « devant »), opacité
layout(location = 1) in vec4 aC;   // r, g, b, graine
layout(location = 2) in vec2 aD;   // côté éclairé (écran)
uniform vec2 uRes, uEch;
out vec2 vQ; out vec4 vC; out vec2 vD; out float vA, vS, vDev;
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(-1., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(-1., 1.) : k == 3 ? vec2(-1., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  float r = abs(aP.z);
  vec2 pos = aP.xy * uEch + cn * r * uEch.x;
  gl_Position = vec4(pos.x / uRes.x * 2. - 1., 1. - pos.y / uRes.y * 2., 0., 1.);
  vQ = cn; vC = aC; vD = aD; vA = aP.w; vS = aC.w; vDev = aP.z < 0. ? 1. : 0.;
}`;
  const FS_FUM = V + `
in vec2 vQ; in vec4 vC; in vec2 vD; in float vA, vS, vDev; uniform sampler2D uBruit, uVis; uniform float uT; uniform vec2 uRes; out vec4 o;
void main(){
  float r2 = dot(vQ, vQ); if (r2 >= 1.) discard;
  float a0 = vS * 2.399, ca = cos(a0), sa = sin(a0);
  vec2 q = mat2(ca, -sa, sa, ca) * vQ;
  vec4 b1 = texture(uBruit, q * .32 + vec2(vS * .137, vS * .071) + vec2(uT * .004, 0.));
  vec4 b2 = texture(uBruit, q * .7 + vec2(vS * .31, .5) - vec2(0., uT * .006));
  float m = (1. - r2); m *= m;
  float n = b1.r * .65 + b2.a * .35;
  float d = m * smoothstep(.22, .78, n * .85 + m * .45);
  vec2 g = (b1.gb - .5) * 2. + (b2.gb - .5);
  float sh = .62 + .38 * clamp(dot(normalize(g + vec2(1e-4)), vD) * .8 + .2, -1., 1.);
  vec4 vis = texture(uVis, gl_FragCoord.xy / uRes);
  float a = d * vA * (vDev > .5 ? vis.g : vis.r);
  o = vec4(vC.rgb * sh * a, a);
}`;

  // ───── les pièces posées (bac à sable) : sprites d'un atlas, éclairés par les feux ─────
  // aA : x0, y0 (base, écran), x1, y1 (sommet, écran) ; aB : demi-largeur (px), cellule de l'atlas, état (0 neuf → 1 brûlé), lueur de mèche
  // aC : position du monde de la base (x, y, z), hauteur (m) ; aD : teinte (r, g, b), sélection
  const VS_OBJ = V + `
layout(location = 0) in vec4 aA; layout(location = 1) in vec4 aB; layout(location = 2) in vec4 aC; layout(location = 3) in vec4 aD;
uniform vec2 uRes; uniform vec2 uAtlasNb;
out vec2 vUv, vLoc; out vec4 vB, vC, vD; out vec3 vAx;
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(-1., 0.) : k == 1 ? vec2(1., 0.) : k == 2 ? vec2(-1., 1.) : k == 3 ? vec2(-1., 1.) : k == 4 ? vec2(1., 0.) : vec2(1., 1.);
  vec2 b = aA.xy, t = aA.zw, ax = t - b; float L = max(length(ax), 1.);
  vec2 u = ax / L, n = vec2(-u.y, u.x);
  // un peu de marge sous la base pour l'ombre de contact
  float ext = aB.x * .35;
  vec2 pos = b + u * mix(-ext, L, cn.y) + n * cn.x * aB.x * 1.25;
  gl_Position = vec4(pos.x / uRes.x * 2. - 1., 1. - pos.y / uRes.y * 2., 0., 1.);
  float cell = aB.y;
  vec2 c = vec2(mod(cell, uAtlasNb.x), floor(cell / uAtlasNb.x));
  vLoc = vec2(cn.x * 1.25, mix(-ext / L, 1., cn.y));
  vUv = (c + vec2(cn.x * 1.25 * .5 + .5, 1. - mix(-ext / L, 1., cn.y))) / uAtlasNb;
  vB = aB; vC = aC; vD = aD; vAx = vec3(u, L);
}`;
  const FS_OBJ = V + `
in vec2 vUv, vLoc; in vec4 vB, vC, vD; in vec3 vAx;
uniform sampler2D uAtlas; uniform vec4 uLw[12]; uniform vec4 uLc[12]; uniform int uNL; uniform vec3 uAmb; uniform vec3 uE; uniform float uT;
out vec4 o;
void main(){
  // ombre de contact : une ellipse sombre sous la base
  float sh = 0.;
  if (vLoc.y < .04){ float d = length(vec2(vLoc.x / 1.25, vLoc.y * vAx.z / max(vB.x, 1.) * 1.6)); sh = .55 * (1. - smoothstep(.55, 1., d)); }
  vec4 a = (abs(vLoc.x) <= 1. && vLoc.y >= 0.) ? texture(uAtlas, vUv) : vec4(0.);
  if (a.a < .02 && sh < .01) discard;
  vec3 alb = a.rgb * a.rgb * mix(vec3(1.), vD.rgb, .55);
  alb *= 1. - .82 * vB.z;                         // brûlée : noircie
  // normale de cylindre : d'un bord à l'autre, tournée vers l'œil
  float nx = clamp(vLoc.x, -1., 1.); vec3 n = normalize(vec3(nx * .9, .25, -sqrt(max(0., 1. - nx * nx * .81))));
  vec3 P = vC.xyz + vec3(0., vC.w * clamp(vLoc.y, 0., 1.), 0.);
  vec3 L = uAmb * (.7 + .3 * n.y) + uE * .35;
  for (int i = 0; i < 12; i++){
    if (i >= uNL) break;
    vec3 d = uLw[i].xyz - P; float dd = dot(d, d), r = uLw[i].w;
    float att = 1. / (dd + r * r * .25 + 1.);
    L += uLc[i].rgb * uLc[i].a * att * .35 * (max(dot(n, d * inversesqrt(dd + 1e-4)), 0.) * .85 + .15);
  }
  vec3 col = alb * L;
  // la mèche allumée : un point qui grésille au pied
  float fl = vB.w * (.7 + .3 * sin(uT * 47. + vC.x * 13.)) * exp(-pow(abs(length(vec2(vLoc.x * .7, (vLoc.y - .05) * vAx.z / max(vB.x, 1.))) * 2.2), 2.));
  col += vec3(1., .55, .2) * fl * 6.;
  // sélection : un liseré clair
  if (vD.a > .5){ float e = smoothstep(.75, 1., abs(vLoc.x)) * a.a; col += vec3(.9, .75, .45) * e * .25; }
  float al = max(a.a, sh * (1. - a.a));
  o = vec4(a.a > .02 ? col * a.a : vec3(0.), al);
}`;

  // ───── halo : pyramide (repris de briques/feu) ─────
  const FS_BAS = V + `
in vec2 vUv; uniform sampler2D uT; uniform vec2 uTx; uniform float uFirst, uTram, uIn; out vec4 o;
float tram(){ vec3 p3 = fract(vec3(gl_FragCoord.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z) - .5; }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 kw(vec3 a, vec3 b, vec3 c, vec3 d){ float wa = 1. / (1. + lum(a)), wb = 1. / (1. + lum(b)), wc = 1. / (1. + lum(c)), wd = 1. / (1. + lum(d)); return (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd); }
vec3 rd(vec2 uv){ vec3 c = texture(uT, uv).rgb * uIn; return clamp(c, 0., 6e4) * step(0., c.r + c.g + c.b); }
void main(){
  vec2 t = uTx;
  vec3 A = rd(vUv + t * vec2(-2., 2.)), B = rd(vUv + t * vec2(0., 2.)), C = rd(vUv + t * vec2(2., 2.));
  vec3 D = rd(vUv + t * vec2(-1., 1.)), E = rd(vUv + t * vec2(1., 1.));
  vec3 F = rd(vUv + t * vec2(-2., 0.)), G = rd(vUv), H = rd(vUv + t * vec2(2., 0.));
  vec3 I = rd(vUv + t * vec2(-1., -1.)), J = rd(vUv + t * vec2(1., -1.));
  vec3 K = rd(vUv + t * vec2(-2., -2.)), L = rd(vUv + t * vec2(0., -2.)), M = rd(vUv + t * vec2(2., -2.));
  vec3 c;
  if (uFirst > .5) c = kw(D, E, I, J) * .5 + kw(A, B, F, G) * .125 + kw(B, C, G, H) * .125 + kw(F, G, K, L) * .125 + kw(G, H, L, M) * .125;
  else c = (D + E + I + J) * .125 + (A + C + K + M) * .03125 + (B + F + H + L) * .0625 + G * .125;
  o = vec4(max(c + tram() * uTram / 255., 0.), 1.);
}`;
  const FS_HAUT = V + `
in vec2 vUv; uniform sampler2D uSmall, uCur; uniform vec2 uTx; uniform float uK, uTram; out vec4 o;
float tram(){ vec3 p3 = fract(vec3(gl_FragCoord.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z) - .5; }
void main(){
  vec2 t = uTx;
  vec3 s = texture(uSmall, vUv).rgb * 4.;
  s += (texture(uSmall, vUv + vec2(t.x, 0.)).rgb + texture(uSmall, vUv - vec2(t.x, 0.)).rgb + texture(uSmall, vUv + vec2(0., t.y)).rgb + texture(uSmall, vUv - vec2(0., t.y)).rgb) * 2.;
  s += texture(uSmall, vUv + t).rgb + texture(uSmall, vUv - t).rgb + texture(uSmall, vUv + vec2(t.x, -t.y)).rgb + texture(uSmall, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(max(texture(uCur, vUv).rgb + uK * s / 16. + tram() * uTram / 255., 0.), 1.);
}`;

  // ───── le cadrage : passer de l'écran à la photo ─────
  // uImg : taille de la photo (px) ; uOrig : coin de l'écran dans la photo (px) ; uEchI : pixels d'écran par pixel de photo
  const CADRE = `
uniform vec2 uImg, uOrig; uniform float uEchI;
vec2 versImg(vec2 p){ return p / uEchI + uOrig; }            // pixel d'écran → pixel de photo
vec2 uvImg(vec2 q){ return q / uImg; }
`;


  // ───── l'éclairage par les éclats, en vrai 3D (commun à la composition et à la passe d'éclairage) ─────
  const LUMI = `
uniform vec2 uRes; uniform float uF, uCx, uY0, uCamH, uZloin;
uniform vec4 uLp[12]; uniform vec4 uLc[12]; uniform int uNL;
uniform float uFI, uHzI, uCxI;                      // la photo : focale, rangée de l'horizon, colonne de l'axe (px de photo)
float lu(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
// position du monde d'un pixel d'écran à la profondeur z
vec3 monde(vec2 p, float z){ return vec3((p.x - uCx) * z / uF, uCamH + (uY0 - p.y) * z / uF, z); }
vec3 lumiere(int i, out float zl){ vec4 lp = uLp[i]; zl = lp.z; return vec3((lp.x - uCx) * lp.z / uF, uCamH + (uY0 - lp.y) * lp.z / uF, lp.z); }
// l'éclairage d'un point P de normale n par les éclats (vrai 3D, source étendue de rayon ray)
vec3 eclairer(vec3 P, vec3 n, float wrap, float rim){
  vec3 L = vec3(0.);
  for (int i = 0; i < 8; i++){
    if (i >= uNL) break;
    float zl; vec3 Lw = lumiere(i, zl);
    vec3 d = Lw - P; float dd = dot(d, d), r = abs(uLp[i].w);
    // une pièce au sol (rayon négatif) : son intensité lumineuse est bien moindre que celle d'une bombe
    float att = (uLp[i].w < 0. ? .07 : 1.) / (dd + r * r * .3 + 2.);
    float ndl = dot(n, d * inversesqrt(dd + 1e-3));
    float lit = max(ndl, 0.) * (1. - wrap) + wrap + rim * step(P.z, zl) * .9;
    L += uLc[i].rgb * uLc[i].a * att * lit;
  }
  L *= 1500.;
  return L / (1. + lu(L) * 1.2);                     // pas de surexposition : la lumière reçue sature doucement
}
`;

  // ───── cuisson : visibilité, nature, proximité du ciel (une fois par cadrage) ─────
  // B : r = visibilité des feux lointains, g = des feux proches, b = nature / 8, a = proximité du ciel (liseré)
  // nature : 0 ciel, 1 arbres et rive, 2 eau, 3 barques, 4 premier plan (jetée, poteaux, lanterne, roseaux), 5 sol (bac à sable)
  const FS_CUIRE = V + CADRE + `
in vec2 vUv; uniform vec2 uRes; uniform int uMode; uniform sampler2D uMasq; out vec4 oB;
vec4 masq(vec2 q){ vec2 uv = uvImg(q); if (uv.y < 0.) return vec4(1., 0., 0., 0.); return texture(uMasq, clamp(uv, vec2(.0005), vec2(.9995))); }
void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  if (uMode != 0){ oB = vec4(1., 1., (uMode == 1 ? 5. : 0.) / 8., 0.); return; }
  vec2 q = versImg(p);
  vec4 m = masq(q);
  float ciel = m.r, eau = m.g, avant = smoothstep(.7, .9, m.b), barque = smoothstep(.2, .35, m.b) * (1. - avant);
  float nat = ciel > .5 ? 0. : avant > .5 ? 4. : barque > .5 ? 3. : eau > .5 ? 2. : 1.;
  // proximité du ciel (pour le liseré des arbres à contre-jour) : moyenne du masque du ciel alentour
  float bord = 0.;
  for (int i = 0; i < 8; i++){ float a = float(i) * .785; bord += masq(q + vec2(cos(a), sin(a)) * 7.).r + masq(q + vec2(cos(a + .39), sin(a + .39)) * 16.).r * .5; }
  bord /= 12.;
  oB = vec4(ciel, 1. - avant, nat / 8., bord * (1. - ciel));
}`;


  // ───── l’éclairage des surfaces, en quart de définition (le plus cher : une boucle sur les lumières par pixel) ─────
  const FS_LUMI = V + CADRE + LUMI + `
in vec2 vUv; uniform sampler2D uB; uniform int uMode; out vec4 o;
uniform vec3 uProfX; uniform vec4 uProfZ, uBqX;     // la rive : seuils de colonnes et profondeurs ; barques : colonnes et profondeurs
void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  vec4 B = texture(uB, vUv);
  float nat = floor(B.b * 8. + .5);
  vec3 L = vec3(0.);
  if (uMode == 0){
    if (nat != 2.){
      vec2 q = versImg(p);
      float rangee = q.y - uHzI;
      // la profondeur d'après la nature du pixel : forêt (95 à 280 m), barques, ponton et roseaux (sur un plan à 0,4 m)
      float zz = nat == 3. ? (q.x > uBqX.x && q.x < uBqX.y ? uBqX.z : uBqX.w)
               : nat == 4. ? (uCamH - .4) * uFI / max(rangee, 25.)
               : (q.x < uProfX.x ? uProfZ.x : q.x < uProfX.y ? uProfZ.y : q.x < uProfX.z ? uProfZ.z : uProfZ.w);
      vec3 P = monde(p, zz);
      vec3 n = nat == 4. && rangee > 340. ? normalize(vec3(0., 1.4, -1.)) : nat == 3. ? normalize(vec3(0., .6, -.8)) : vec3(0., .25, -1.);
      float wrap = nat == 1. || nat == 0. ? .35 : .25, rim = nat == 1. || nat == 0. ? B.a * 2.2 : nat == 3. ? .15 : .05;
      L = eclairer(P, normalize(n), wrap, rim);
    }
  } else if (uMode == 1){
    vec3 d = vec3((p.x - uCx) / uF, (uY0 - p.y) / uF, 1.);
    if (d.y < -1e-4){ float t = uCamH / -d.y; vec3 P = d * t; P.y = 0.; L = eclairer(P, vec3(0., 1., 0.), .05, 0.); }
    else { L = eclairer(vec3(d.x * uZloin, uCamH + d.y * uZloin, uZloin), normalize(vec3(0., .2, -1.)), .35, 0.); }
  }
  o = vec4(L, 1.);
}`;

  // ───── composition ─────
  const FS_COMPO = V + HASH + CADRE + LUMI + `
in vec2 vUv;
uniform sampler2D uS, uH, uE, uFum, uB, uBruit, uPhoto, uMasq, uObj;
uniform int uMode;                                  // 0 la photo, 1 le sol du bac à sable, 2 fond noir (vignettes)
uniform float uT, uExpo, uHalo, uLum, uLumH, uZdev;
uniform vec4 uK; uniform vec2 uBl; uniform vec3 uAmb;
uniform sampler2D uLumT;                            // l’éclairage des surfaces, calculé en quart de définition
uniform sampler2D uSable;                           // [images générées, déc. 2026] le sable de la berge, vu de dessus (texture raccordable)
uniform vec3 uGrade;                                // la nuit de la photo : exposition, désaturation, part du bleu de lune
uniform float uRive;                                // bac à sable : profondeur de l'eau ; rive lointaine à uZloin
uniform vec2 uLant;                                 // la lanterne (px de photo)
uniform vec3 uLune;                                 // la lune : x, y en pixels d'écran, rayon (hors écran : pas de lune)
uniform vec4 uLuneA;                                // sa phase : la direction du soleil dans le repère de l'écran (x à droite, y en haut, z vers l'œil), brillance (0 : pas de lune)
uniform vec3 uLuneX, uLuneY, uLuneZ;                // l'écran vers le repère de la lune (lignes de la matrice : libration et axe compris)
uniform sampler2D uLuneT;                           // la carte de la lune (équirectangulaire, niveaux de gris, face visible au centre)
uniform vec4 uPl[5];                                // les planètes : x, y en pixels d'écran, rayon du point, éclat (0 : sous l'horizon)
uniform vec3 uPlC[5];                               // leur teinte
uniform vec3 uLuneC;                                // sa teinte (rougie près de l'horizon)
uniform float uLuneB;                               // éclat de la lumière de lune sur le décor (1 : celui d'origine)
out vec4 o;
float courbe(float x, vec4 k){ x = max(x, 0.); return pow(x, k.x) / (pow(x, k.x * k.y) * k.z + k.w); }
vec3 tonFilm(vec3 c, vec4 k, vec2 b){
  c = max(c, 0.); float pic = max(c.r, max(c.g, c.b));
  if (pic < 1e-7) return vec3(0.);
  float q = clamp(courbe(pic, k), 0., 1.);
  float w = clamp((log2(pic) - b.x) * b.y, 0., 1.);
  return q * mix(c / pic, vec3(1.), w * w);
}
vec3 lin(vec3 s){ return s * s * (s * .2 + .8); }      // sRGB → linéaire (assez juste, sans pow)
// la nuit : la photo est une « nuit américaine » claire ; on l'assombrit, on retire un peu de bleu
vec3 nuit(vec3 c){ float l = lu(c); c = mix(vec3(l), c, uGrade.y); return c * uGrade.x; }
// albédo estimé : la couleur sous une lumière blanche (on retire le bleu de la lune), bornée
vec3 albedo(vec3 c){ vec3 a = c / vec3(.055, .085, .16) * .4; return clamp(a, 0., .8); }
// étoiles du ciel (grille de hachage, scintillement)
vec3 etoiles(vec2 p, float u){
  vec2 g = p / (uRes.y * .0105); vec2 ci = floor(g), f = fract(g) - .5;
  float h = alea(ci);
  if (h < .88) return vec3(0.);
  vec2 off = (vec2(alea(ci + 3.1), alea(ci + 7.7)) - .5) * .6;
  float m = pow(abs((h - .88) / .12), 4.) * 1.5;
  float tw = .6 + .4 * sin(uT * (1. + h * 3.) + h * 60.);
  return mix(vec3(.75, .85, 1.), vec3(1., .9, .76), alea(ci + 1.3)) * exp(-dot(f - off, f - off) * 110.) * m * tw * .35 * smoothstep(0., .05, u);
}
// la lune d'après sa phase réelle : disque éclairé du côté du soleil (terminateur adouci), vraies mers (carte de la lune), lumière cendrée, halo
// s : coordonnées du disque en rayons (y en haut) ; la normale de l'écran est portée dans le repère de la lune (libration, axe) pour lire la carte
vec3 luneCiel(vec2 p){
  if (uLune.z <= 0. || uLuneA.w <= 0.) return vec3(0.);
  vec2 s = vec2(p.x - uLune.x, uLune.y - p.y) / uLune.z;
  float lr = length(s), px1 = 1.2 / uLune.z;
  vec3 c = vec3(.32, .4, .6) * (exp(-lr * .35) * .012 + exp(-lr * 1.4) * .03) * (.25 + .75 * uLuneA.w);
  if (lr < 1. + px1 * 2.){
    float bord = smoothstep(1. + px1, 1. - px1, lr);
    vec3 n = vec3(s, sqrt(max(1. - dot(s, s), 0.)));
    vec3 b = vec3(dot(uLuneX, n), dot(uLuneY, n), dot(uLuneZ, n));
    float tx = texture(uLuneT, vec2(atan(b.y, b.x) * .15915494 + .5, asin(clamp(b.z, -1., 1.)) * .31830989 + .5)).r;
    float lit = smoothstep(-.03, .12, dot(n, uLuneA.xyz));
    float alb = .1 + 1.05 * pow(tx, 1.25);
    float cendre = .04 * (1. - uLuneA.z) * .5;                                   // la lumière cendrée : surtout près de la nouvelle lune
    c += bord * uLuneC * alb * (lit * .62 + (1. - lit) * cendre * vec3(.8, .95, 1.4));
  }
  return c;
}
// les planètes à l'œil nu : des points fixes, nets (ni scintillement ni aigrettes), un très léger halo ; plus vifs que les étoiles, jamais criards
vec3 planetes(vec2 p){
  vec3 c = vec3(0.);
  for (int i = 0; i < 5; i++){
    if (uPl[i].w <= 0.) continue;
    vec2 d = p - uPl[i].xy; float r2 = dot(d, d), s = uPl[i].z;
    if (r2 > 900. * s * s) continue;
    c += uPlC[i] * uPl[i].w * (exp(-r2 / (s * s)) + .1 * exp(-sqrt(r2) / (s * 3.5)));
  }
  return c;
}
// le ciel au-dessus de la photo : on prolonge sa couleur du haut, en fonçant vers le zénith
vec3 cielHaut(vec2 q){
  vec3 c0 = lin(textureLod(uPhoto, vec2(q.x / uImg.x, .003), 3.).rgb);
  float u = clamp(-q.y / (uImg.y * .9), 0., 1.);
  return mix(c0, c0 * vec3(.45, .5, .62), smoothstep(0., 1., u));
}
// bac à sable : une barque tirée sur la berge, prise dans la photo (la barque de droite), et une lanterne à sa proue
const vec4 BQ = vec4(1306., 457., 267., 73.);       // la barque dans la photo (px) : x, y, largeur, hauteur
const float BQX = -23.5, BQZ = 70., BQL = 4.2;     // sur la berge (m) : bord gauche, profondeur, longueur
const vec2 LANT = vec2(-18.8, 68.8);                // la lanterne (x, z en m)
vec4 barquePlage(vec2 p){
  float Hb = BQL * BQ.w / BQ.z;
  float sx0 = uCx + uF * BQX / BQZ, sx1 = uCx + uF * (BQX + BQL) / BQZ;
  float sb = uY0 + uF * (uCamH + .12) / BQZ, st = uY0 + uF * (uCamH - Hb + .12) / BQZ;      // un peu enfoncée dans le sable
  if (p.x < sx0 || p.x > sx1 || p.y < st || p.y > sb) return vec4(0.);
  vec2 q = vec2(BQ.x + (p.x - sx0) / (sx1 - sx0) * BQ.z, BQ.y + (p.y - st) / (sb - st) * BQ.w);
  float a = 0.;      // le masque (barque : 0,5), ses petits trous bouchés par un maximum 3 × 3
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++){ float b = texture(uMasq, (q + vec2(float(i), float(j)) * 3.) / uImg).b; a = max(a, smoothstep(.2, .3, b) * (1. - smoothstep(.65, .75, b))); }
  return vec4(lin(textureLod(uPhoto, q / uImg, max(0., log2(BQ.z / (sx1 - sx0)))).rgb), a);
}
// bac à sable : le ciel de la photo (son dégradé, pris dans une colonne où la forêt est basse), u = hauteur à l'écran (0 : horizon)
vec3 cielPlage(float x, float u){
  float row = 330. - u * 400.;
  vec3 c = lin(textureLod(uPhoto, vec2(.69 + (x / uRes.x - .5) * .06, max(row, 2.) / uImg.y), 4.).rgb);
  return row < 2. ? mix(c, c * vec3(.45, .5, .62), clamp((2. - row) / 420., 0., 1.)) : c;
}
// bac à sable : la rive d'en face, prise dans la photo de l'étang, ramenée à uZloin ; (X, Y) en mètres sur cette rive
// rgb : la couleur de nuit de la photo, a : la part de forêt (le masque du ciel de la photo la découpe) ; lb : flou en plus
const float SXF = .16, SYF = .1;                    // m par pixel de photo (la forêt un peu tassée en hauteur)
vec4 riveEnFace(float X, float Y, float lb){
  if (Y < -.5 || Y > 60.) return vec4(0.);
  float uu = X / SXF / uImg.x + .5; uu = abs(mod(uu + 1., 2.) - 1.);          // une largeur de photo, puis en miroir
  vec2 q = vec2(uu * uImg.x, 397. - Y / SYF);
  if (q.y < 0.) return vec4(0.);
  float lod = max(0., log2(uZloin / uF / SXF)) + lb;
  float ciel = textureLod(uMasq, q / uImg, lb * .6).r;
  vec3 ph = lin(textureLod(uPhoto, q / uImg, lod).rgb);
  return vec4(nuit(ph), clamp((.75 - ciel) * 3., 0., 1.));
}
// reflets des feux dans l'eau : miroir autour de la ligne d'eau de la profondeur des sources
vec3 reflets(vec2 p, vec2 dsp, float amp, out vec3 Rh){
  float yF = uY0 + uF * uCamH / uZloin;               // ligne des feux lointains
  vec3 R = vec3(0.);
  for (int j = 0; j < 4; j++){
    float yy = 2. * yF - p.y + dsp.y + (float(j) - 1.5) * (2. + 5. * amp) * uRes.y / 800.;
    vec2 q = vec2((p.x + dsp.x) / uRes.x, 1. - yy / uRes.y);
    if (q.y > 0. && q.y < 1.){ vec4 s = texture(uS, q); R += s.rgb * (1. - clamp(s.a * 3., 0., 1.)); }
  }
  R *= .25 * uLum;
  vec2 qh = vec2((p.x + dsp.x * 2.) / uRes.x, 1. - (2. * yF - p.y + dsp.y * 2.) / uRes.y);
  Rh = qh.y > 0. && qh.y < 1. ? texture(uH, qh).rgb * uLumH : vec3(0.);
  // les feux proches (pièces sur les barques) : la ligne d'eau de la lumière proche la plus voisine
  float wsum = 0., ysum = 0.;
  for (int i = 0; i < 12; i++){
    if (i >= uNL) break;
    vec4 lp = uLp[i]; if (lp.z >= uZdev) continue;
    float w = exp(-pow(abs((p.x - lp.x) / (uRes.x * .12 + abs(lp.w) * uF / lp.z)), 2.)) * uLc[i].a + 1e-5;
    wsum += w; ysum += w * (uY0 + uF * uCamH / lp.z);
  }
  if (wsum > 1e-4){
    float yN = ysum / wsum;
    for (int j = 0; j < 3; j++){
      float yy = 2. * yN - p.y + dsp.y * 1.5 + (float(j) - 1.) * (2. + 5. * amp) * uRes.y / 800.;
      vec2 q = vec2((p.x + dsp.x * 1.5) / uRes.x, 1. - yy / uRes.y);
      if (q.y > 0. && q.y < 1.){ vec4 s = texture(uS, q); R += s.rgb * clamp(s.a * 3., 0., 1.) * uLum / 3.; }
    }
  }
  return R;
}
// scintillement : chaque lumière trace une colonne de reflets sur les crêtes
vec3 colonnes(vec2 p, float crete, float fres){
  vec3 c = vec3(0.);
  for (int i = 0; i < 12; i++){
    if (i >= uNL) break;
    vec4 lp = uLp[i];
    float ly = 2. * (uY0 + uF * uCamH / lp.z) - lp.y;
    float wd = (abs(lp.w) / lp.z * uF * .5 + 5.);
    float g = exp(-pow(abs((p.x - lp.x) / wd), 2.)) * exp(-abs(p.y - ly) / (uRes.y * .3)) * step(uY0, p.y);
    c += uLc[i].rgb * uLc[i].a * g * crete;
  }
  return c * fres * .05;
}

void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  vec4 B = texture(uB, vUv);
  float nat = floor(B.b * 8. + .5);
  vec3 E = textureLod(uE, vUv, 0.).rgb * uLumH;                     // la lumière ambiante des éclats (halo très large)
  vec4 S4 = texture(uS, vUv); vec3 S = S4.rgb * uLum, Hb = texture(uH, vUv).rgb * uLumH;
  vec3 col;
  float hy = uY0 - p.y;
  float voileFum = 1.;
  if (uMode == 2){
    col = mix(vec3(.004, .005, .009), vec3(.0012, .0016, .003), vUv.y) + S + E * .03;
  } else if (uMode == 0){
    // ══════════ la photo de l'étang ══════════
    vec2 q = versImg(p);
    vec2 uvI = uvImg(q);
    float lod = max(0., log2(1. / uEchI));
    if (nat == 2.){
      // ── l'eau : la photo qui ondule, les reflets des feux, le scintillement ──
      float z = uCamH * uF / max(p.y - uY0, .5);
      float X = (p.x - uCx) * z / uF;
      float l2 = clamp(log2(z / 8.), 0., 6.);
      vec4 w1 = textureLod(uBruit, vec2(X * .09 + uT * .01, z * .2 - uT * .03), l2 * .7);
      vec4 w2 = textureLod(uBruit, vec2(X * .23 - uT * .014, z * .45 + uT * .02) + .37, l2 * .7);
      vec2 nw = ((w1.gb - .5) + (w2.gb - .5) * .6) * 2.;
      float amp = 1. / (1. + z / 60.);
      vec2 dsp = vec2(nw.x * 5., nw.y * 14.) * amp * uRes.y / 800.;
      // la photo de l'eau, déplacée par les ondes (sans prendre la couleur d'un objet voisin)
      vec2 q2 = q + dsp / uEchI * vec2(.6, .8);
      vec4 m2 = texture(uMasq, uvImg(q2));
      vec3 ph = lin(textureLod(uPhoto, uvImg(m2.g > .5 ? q2 : q), lod).rgb);
      float cosI = clamp((p.y - uY0) / uF, 0., 1.);
      float fres = .04 + .96 * pow(abs(1. - cosI), 4.);
      vec3 Rh; vec3 R = reflets(p, dsp, amp, Rh);
      float crete = smoothstep(.5, .95, w1.r * .6 + w2.a * .6);
      // le paysage reflété s'éclaire aussi : la lumière ambiante des éclats, sur l'albédo de la photo
      col = nuit(ph) + albedo(ph) * E * .5 * fres;
      col += (R * 1.05 + Rh * .9) * fres;
      col += colonnes(p, crete, fres);
      { float lw = uLune.z * (1.2 + 3. * (p.y - uY0) / uRes.y * 4.);                 // le chemin de la lune sur l'étang
        col += vec3(.55, .62, .75) * exp(-pow(abs((p.x + dsp.x * 2. - uLune.x) / lw), 2.)) * (.15 + crete) * fres * .2 * uLuneA.w * (.25 + .75 * (1. - uLuneA.z) * .5); }
      voileFum = .6;
    } else if (q.y < 0. || nat == 0.){
      // ── le ciel : celui de la photo (sans ses étoiles), prolongé vers le zénith, étoiles animées ──
      vec3 c = q.y < 0. ? cielHaut(q) : lin(textureLod(uPhoto, uvI, lod).rgb);
      col = nuit(c) + etoiles(p, clamp(hy / uRes.y, 0., 1.)) * B.r * smoothstep(uLune.z * 3., uLune.z * 9., length(p - uLune.xy)) + luneCiel(p) + planetes(p);
      col += E * .05 * B.r;                                    // l'air éclairé
    } else {
      // ── arbres, barques, premier plan : la photo re-éclairée par les éclats ──
      vec3 ph = lin(textureLod(uPhoto, uvI, lod).rgb);
      // la lanterne : sa flamme vacille, et la lumière qu'elle pose sur la jetée avec elle
      float dl = length((q - uLant) / vec2(1., 1.25));
      float fl = .86 + .14 * sin(uT * 6.7) * sin(uT * 2.4 + 1.2) + .05 * sin(uT * 17.);
      ph *= mix(1., fl, exp(-dl / 120.));
      // le relief tiré des variations de la photo module un peu l'éclairage précalculé (feuillage, planches)
      float l0 = lu(ph), lx = lu(lin(textureLod(uPhoto, uvImg(q + vec2(2., 0.)), lod).rgb));
      vec3 Lf = texture(uLumT, vUv).rgb * clamp(1. + (l0 - lx) * 9., .6, 1.5);
      vec3 al = albedo(ph);
      // le halo des éclats (lumière diffuse du ciel) touche la forêt ; bien moins le premier plan, tout près de l'œil
      col = nuit(ph) + al * (Lf + E * (nat == 1. ? .6 : nat == 3. ? .35 : .1));
      voileFum = nat == 4. ? .1 : 1.;
    }
    col += S;
  } else {
    // ══════════ le bac à sable : la berge de l'étang, la nuit ══════════
    // la rive d'en face et le ciel viennent de la photo de l'étang (la même forêt, le même ciel), le sable est calculé
    vec3 d = vec3((p.x - uCx) / uF, (uY0 - p.y) / uF, 1.);
    float u = clamp(hy / uRes.y, 0., 1.);
    // au-dessus de la ligne d'eau de la rive d'en face (un peu sous l'horizon : l'œil est à quelques mètres), la rive
    // et le ciel ; dessous, l'étang et le sable (la bande entre les deux faisait un collage)
    if (uCamH + d.y * uZloin < 0.){
      float t = uCamH / -d.y; vec3 P = d * t; P.y = 0.;
      float z = P.z;
      // la ligne d'eau : une rive qui ondule, et la vague qui vient lécher le sable
      float vague = .7 * sin(uT * .55 + P.x * .07) + .35 * sin(uT * 1.1 - P.x * .13);
      float rive = uRive + 22. * (vn2(vec2(P.x / 40., 1.7)) - .5) + 6. * (vn2(vec2(P.x / 11., 4.2)) - .5) + 1.5 * (vn2(vec2(P.x / 3., 8.1)) - .5);
      float bord = rive + vague;
      vec4 bq = barquePlage(p);
      if (z < bord){
        // ── le sable : rides de vent, petites dunes, laisse d'algues, coquillages ; mouillé près de l'eau ──
        float pxm = z / uF;                                     // mètres par pixel à cette distance
        vec4 n1 = textureLod(uBruit, P.xz / 9., clamp(log2(pxm * 256. / 9.), 0., 7.));
        vec4 n2 = textureLod(uBruit, P.xz / vec2(1.7, 2.8) + .3, clamp(log2(pxm * 256. / 1.7), 0., 7.));
        vec4 n0 = textureLod(uBruit, P.xz / 37. + .61, clamp(log2(pxm * 256. / 37.), 0., 7.));
        float fr = 1. - smoothstep(.04, .12, pxm);              // les détails disparaissent quand ils deviennent plus fins qu'un pixel
        float frR = 1. - smoothstep(.012, .035, pxm);           // les rides de vent (≈ 25 cm), de près seulement
        float rw = P.z * 24. + P.x * 7. + n1.r * 16. + n2.g * 5.;
        float ride = sin(rw);
        // l'albédo : une texture de sable de plage (grains, coquillages, petits galets, brins d'algues), lue à deux échelles
        // et deux orientations mêlées au gré d'un bruit lent (pour casser la répétition)
        vec2 sa = P.xz / 1.6, sb = mat2(.87, .5, -.5, .87) * P.xz / 2.7 + .37;
        float lsa = clamp(log2(pxm * 512. / 1.6), 0., 9.), lsb = clamp(log2(pxm * 512. / 2.7), 0., 9.);
        float ms = smoothstep(.35, .65, n0.r);
        // (une seule lecture là où une seule échelle se voit : le rendu sans carte graphique paie chaque lecture)
        vec3 ts = ms < .99 ? lin(textureLod(uSable, sa, lsa).rgb) : vec3(0.);
        if (ms > .01) ts = mix(ts, lin(textureLod(uSable, sb, lsb).rgb), ms);
        vec3 n = normalize(vec3((n2.g - .5) * .4 * fr + (n1.g - .5) * .45 + (n0.g - .5) * 1.1 + cos(rw) * .04 * frR, 1.,
                                (n2.b - .5) * .4 * fr + (n1.b - .5) * .45 + (n0.b - .5) * 1.1 + cos(rw) * .1 * frR + cos(P.z * 2.6 + n1.r * 7.) * .12 * fr));
        // puis les variations de grande échelle (sable plus ou moins tassé), un peu plus clair que la texture de jour
        // sable blond : la teinte tirée vers le miel, le grain et les coquillages de la texture gardés
        vec3 alb = mix(ts, lu(ts) * vec3(1.75, 1.02, .42), .75) * 2.15 * mix(1., .84, smoothstep(.3, .75, n1.a)) * (.92 + .14 * n2.r * fr + .03 * ride * frR);
        float humide = smoothstep(bord - 9., bord - .6, z + (n1.r - .5) * 5.);
        float lg = max(1., pxm * 4.);                                      // au loin, un liseré d'au moins quelques pixels
        float trempe = smoothstep(rive - 1.2 * lg - .6, rive + vague - .2, z);    // ce que la vague vient de mouiller
        alb *= 1. - .48 * max(humide, trempe * .8);
        // la laisse : une ligne d'algues et de bois flotté, sombre, à quelques mètres de l'eau
        float lz = rive - 5.5 + (n0.r - .5) * 5.;
        float laisse = smoothstep(.9, .15, abs(z - lz)) * smoothstep(.35, .7, n2.a * .7 + n1.g * .5);
        alb = mix(alb, vec3(.12, .11, .08), laisse * .85 * fr);
        // galets et coquillages : de petits points clairs qui accrochent la lune et les feux
        vec2 cg = floor(P.xz * 7.); float hg = alea(cg + 17.3);
        vec2 fg = fract(P.xz * 7.) - .5 - (vec2(alea(cg + 2.1), alea(cg + 5.9)) - .5) * .5;
        float coq = step(.975, hg) * smoothstep(.16, .06, length(fg)) * fr * (1. - laisse);
        alb = mix(alb, vec3(.82, .8, .74), coq * .6);
        // l'ombre de la barque, et la lanterne posée à sa proue (sa lumière vacille sur le sable)
        float ob = smoothstep(1.6, .2, max(abs(P.x - BQX - BQL * .5) - BQL * .5, 0.) + max(BQZ - .3 - z, z - BQZ - .9) * 1.4);
        alb *= 1. - .45 * ob;
        vec3 Lf = texture(uLumT, vUv).rgb * (.75 + .25 * n.y + (n.x + n.z) * .3);
        vec3 dl = vec3(LANT.x, .45, LANT.y) - P; float fl = .86 + .14 * sin(uT * 6.7) * sin(uT * 2.4 + 1.2) + .05 * sin(uT * 17.);
        Lf += vec3(1., .58, .25) * .06 * fl * max(dot(n, normalize(dl)), 0.) / (dot(dl, dl) + .6);
        // la lune éclaire de biais, depuis la gauche et derrière : les rides et les dunes prennent du relief
        float lune = max(dot(n, normalize(vec3(-.55, .5, .65))), 0.);
        col = alb * (uAmb * vec3(1.22, 1.12, .86) * (5. + 27. * lune * lune * 1.3 * uLuneB) + Lf * .9 + E * .12);
        // le sable mouillé reflète le ciel, la lune et les feux
        float fresS = .04 + .5 * pow(1. - clamp((p.y - uY0) / uF, 0., 1.), 5.);
        vec3 Rh; vec3 R = reflets(p, vec2(0.), .2, Rh);
        float hm = max(humide, trempe);
        col += (nuit(cielPlage(p.x, 0.)) * .55 + R * .5 + Rh * .4) * hm * fresS;
        float lw = uLune.z * (1.5 + 10. * (p.y - uY0) / uRes.y);
        col += vec3(.55, .62, .75) * exp(-pow(abs((p.x - uLune.x) / lw), 2.)) * hm * fresS * .05 * (.5 + n2.r);
        col += vec3(.9, .85, .75) * coq * (uAmb.b * 3. + lu(Lf) * .6);
        // l'écume : un liseré clair qui suit la vague
        float ec = smoothstep(.9 * lg, .1, abs(z - bord + .35 * lg)) * (.55 + .45 * n2.r) * (.6 + .4 * sin(uT * .55 + P.x * .07 + 1.2));
        col += vec3(.05, .06, .07) * uAmb.b * 110. * ec + vec3(.05) * lu(Lf) * ec;
      } else {
        // ── l'étang : miroir du ciel et de la rive d'en face (la photo), ondes, reflets des feux, chemin de lune ──
        float l2 = clamp(log2(z / 20.), 0., 6.);
        vec4 w1 = textureLod(uBruit, vec2(P.x * .05 + uT * .01, z * .1 - uT * .03), l2 * .7);
        vec4 w2 = textureLod(uBruit, vec2(P.x * .13 - uT * .014, z * .22 + uT * .02) + .37, l2 * .7);
        vec2 nw = ((w1.gb - .5) + (w2.gb - .5) * .6) * 2.;
        float amp = 1. / (1. + z / 300.);
        vec2 dsp = vec2(nw.x * 4., nw.y * 9.) * amp * uRes.y / 800.;
        float cosI = clamp((p.y - uY0) / uF, 0., 1.);
        float fres = .04 + .96 * pow(abs(1. - cosI), 4.);
        vec3 Rh; vec3 R = reflets(p, dsp, amp, Rh);
        float crete = smoothstep(.5, .95, w1.r * .6 + w2.a * .6);
        // la rive d'en face reflétée : en miroir autour de sa ligne d'eau, un peu floue
        vec2 pm = vec2(p.x + dsp.x, 2. * (uY0 + uF * uCamH / uZloin) - p.y + dsp.y);
        float Ym = uCamH + (uY0 - pm.y) / uF * uZloin, Xm = (pm.x - uCx) / uF * uZloin;
        vec4 rf = riveEnFace(Xm, Ym, 1.8);
        vec3 ciel = nuit(cielPlage(pm.x, clamp((uY0 - pm.y) / uRes.y, 0., 1.)));
        col = mix(ciel, rf.rgb * .75, rf.a) * fres * .9 + vec3(.0012, .0018, .003) * (1. - fres);
        col += (R * 1.05 + Rh * .9) * fres + colonnes(p, crete, fres);
        float lw = uLune.z * (1.2 + 3. * (p.y - uY0) / uRes.y * 4.);
        col += vec3(.55, .62, .75) * exp(-pow(abs((p.x + dsp.x * 2. - uLune.x) / lw), 2.)) * (.15 + crete) * fres * .06;
        voileFum = .6;
      }
      if (bq.a > 0.){
        vec3 Lb = texture(uLumT, vUv).rgb;
        vec3 dl = vec3(LANT.x, .45, LANT.y) - vec3((p.x - uCx) * BQZ / uF, 0., BQZ);
        float fl = .86 + .14 * sin(uT * 6.7) * sin(uT * 2.4 + 1.2);
        vec3 cb = nuit(bq.rgb) * .9 + albedo(bq.rgb) * (Lb * .8 + E * .25 + vec3(1., .58, .25) * .05 * fl / (dot(dl, dl) + .8));
        col = mix(col, cb, bq.a);
      }
      // la flamme de la lanterne : un point chaud et son halo
      vec2 sl = vec2(uCx + uF * LANT.x / LANT.y, uY0 + uF * (uCamH - .5) / LANT.y);
      float rl = length(p - sl) / max(1., uF / LANT.y * .12);
      col += vec3(1., .62, .3) * (exp(-rl * rl * 2.5) * 1.4 + exp(-rl * .9) * .035) * (.88 + .12 * sin(uT * 6.7) * sin(uT * 2.4 + 1.2));
    } else {
      // ── le ciel de la photo (sans ses étoiles), étoiles animées, la lune ; la rive d'en face, prise dans la photo ──
      vec3 c = nuit(cielPlage(p.x, u)) + etoiles(p, u) * smoothstep(uLune.z * 3., uLune.z * 9., length(p - uLune.xy)) + luneCiel(p) + planetes(p);
      float Y = uCamH + d.y * uZloin, X = d.x * uZloin;
      vec4 rf = riveEnFace(X, Y, 0.);
      if (rf.a > 0.){
        // la forêt d'en face, éclairée par les feux ; une brume légère à son pied, sur l'eau
        vec3 ph = rf.rgb;
        vec3 arbre = ph + albedo(ph) * (texture(uLumT, vUv).rgb + E * .5);
        arbre = mix(arbre, nuit(cielPlage(p.x, 0.)) * .8, exp(-max(Y, 0.) / 1.1) * .18);
        c = mix(c, arbre, rf.a);
      }
      col = c + E * .04 * (1. - rf.a);
    }
    col += S;
    // les pièces posées : par-dessus le sol, sous la lumière des feux (ajoutée avant) — on les remet devant
    vec4 ob = texture(uObj, vUv);
    col = col * (1. - ob.a) + ob.rgb + S * ob.a * .6;
  }
  // la fumée : elle voile et s'allume
  vec4 fu = texture(uFum, vUv);
  col = col * (1. - fu.a * .82 * voileFum) + (fu.rgb + fu.a * E * .5) * voileFum;
  // halo et tirage
  col += Hb * uHalo;
  col *= uExpo;
  vec3 t = tonFilm(col, uK, uBl);
  vec2 dv = vUv - .5; t *= 1. - dot(dv * vec2(.8, .9), dv * vec2(.8, .9)) * .5;
  t = pow(t, vec3(1. / 2.2)) + (alea(p + fract(uT * 7.3) * 97.) - .5) / 255.;
  o = vec4(t, 1.);
}`;

  window.ARTIFICE_GLSL = { QUAD, VS_SEG, FS_SEG, FS_FONDU, FS_SOMME, VS_FUM, FS_FUM, VS_OBJ, FS_OBJ, FS_BAS, FS_HAUT, FS_CUIRE, FS_LUMI, FS_COMPO };
})();

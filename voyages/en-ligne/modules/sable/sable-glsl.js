/* Voyages — briques/sable · les shaders (WebGL2, GLSL ES 3.00)
   Chaîne : RELIEF (à la définition du champ : pentes, ombre douce au soleil, occlusion du ciel, hauteur
   d'ombre pour la poussière) → TERRAIN, LOIN (désert procédural jusqu'à l'horizon), CIEL, GRAINS
   (segments doux filés, poussière en bouffées) dans une image HDR → AIR (poussière éclairée, rayons
   d'ombre des crêtes, à mi-définition) → halo en pyramide (repris de briques/feu) → COMPO (film, vignetage).
   Écrit pour Voyages ; idées de rendu des versions « Dune vivante » (rides asymétriques, stries de coulée,
   éclats de quartz, diffusion avant des grains), réécrites. Méthodes publiées : ombres douces par marche
   dans un champ de hauteur (Quilez), occlusion par horizon (Bavoil et Sainz 2008, simplifiée), fonction
   de phase de Henyey et Greenstein (1941), halo par réduction à 13 lectures et moyenne de Karis (Jimenez
   2014), ajustement ACES (Narkowicz 2016), bruit de gradient entrelacé (Jimenez 2014). */
(function () {
  'use strict';

  const VS_PLEIN = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  // le ciel, au fond : dessiné après le reste, seulement là où rien ne l'a caché
  const VS_FOND = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUv = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;

  const TETE = `#version 300 es
precision highp float; precision highp sampler2D; precision highp int;
`;
  const OUTILS = `
// hachage entier PCG (Jarzynski et Olano 2020), le même que le moteur de Fascinations : robuste loin de l'origine
uint pcgU(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float alea(vec2 p){ uvec2 u = floatBitsToUint(p); return float(pcgU(u.x ^ pcgU(u.y))) * (1. / 4294967296.); }
float alea3(vec3 p){ uvec3 u = floatBitsToUint(p); return float(pcgU(u.x ^ pcgU(u.y ^ pcgU(u.z)))) * (1. / 4294967296.); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(alea(i), alea(i + vec2(1, 0)), u.x), mix(alea(i + vec2(0, 1)), alea(i + vec2(1, 1)), u.x), u.y); }
float ign(vec2 px){ return fract(52.9829189 * fract(dot(px, vec2(.06711056, .00583715)))); }
float phaseHG(float c, float g){ float g2 = g * g; return (1. - g2) / (12.566371 * pow(max(1. + g2 - 2. * g * c, 1e-4), 1.5)); }
`;
  // éclairage et ciel communs (uniformes de scène)
  const SCENE = `
uniform vec3 uSun, uSunCol, uSkyHi, uSkyLo, uHor, uBounce, uGlow, uMist;
uniform vec3 uPal[5]; uniform vec3 uBed; uniform sampler2D uBruit;
uniform vec3 uCam; uniform float uTime, uScene, uFogK, uHaze;
#ifdef ARCHIPEL
#define SCN(a, b) (a)
#else
#define SCN(a, b) (b)
#endif
uniform vec2 uWorld;
#ifdef SUSPENDU
uniform sampler2D uMer, uBronze; uniform float uMerK, uBronzeK;     // [images générées, déc. 2026] (sable-images.js)
// le bronze patiné, projeté sur trois plans (une plaque ≈ 0,7 m), en linéaire
vec3 bronzeTex(vec3 p, vec3 n){
  vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z;
  vec3 c = texture(uBronze, p.zy * 1.4).rgb * w.x + texture(uBronze, p.xz * 1.4 + .31).rgb * w.y + texture(uBronze, p.xy * 1.4 + .67).rgb * w.z;
  return pow(c, vec3(2.2));
}
// les plateaux suspendus comme écrans à la lune : rectangle incliné, pénombre qui grandit avec la distance
uniform vec4 uPlA[5];   // pivot (x, y, z), inclinaison
uniform vec4 uPlB[5];   // demi-largeur, demi-profondeur
float ombrePl(vec3 p, int sauf){
  float v = 1.;
  for (int k = 0; k < 5; k++){
    if (k == sauf) continue;
    vec4 A = uPlA[k]; vec2 B = uPlB[k].xy;
    float c = cos(A.w), s = sin(A.w);
    vec3 q = p - A.xyz;
    vec3 ql = vec3(c * q.x + s * q.y, -s * q.x + c * q.y, q.z);
    vec3 Ll = vec3(c * uSun.x + s * uSun.y, -s * uSun.x + c * uSun.y, uSun.z);
    if (Ll.y < .02) continue;
    float t = (.03 - ql.y) / Ll.y;
    if (t <= .02) continue;
    vec2 hh = ql.xz + Ll.xz * t;
    vec2 d = abs(hh) - B;
    float e = max(d.x, d.y), pen = .012 + t * .05;
    v *= .12 + .88 * smoothstep(-pen, pen, e);
  }
  return v;
}
#endif
vec3 palette(float t){ t = clamp(t, 0., 1.) * 4.; float fi = floor(t), f = t - fi; f = f * f * (3. - 2. * f); int a = int(fi), b = min(a + 1, 4); return mix(uPal[a], uPal[b], f); }
// la brume de l'Archipel : densité exponentielle en hauteur, intégrée le long du rayon (forme exacte)
#ifdef SUSPENDU
const float MER_Y = -2.95, BRUME_Y = -2.75;
#else
const float MER_Y = -.5, BRUME_Y = -.35;
#endif
float brumeEp(float y0, float y1, float D){
  const float Hb = .6, yb = BRUME_Y;
  float dy = y1 - y0, e0 = exp(-(y0 - yb) / Hb), e1 = exp(-(y1 - yb) / Hb);
  return abs(dy) < 1e-3 ? D * e0 : D * Hb * (e0 - e1) / dy;
}
vec3 couleurBrume(float y){ return uMist * (.18 + 1.6 * smoothstep(MER_Y, MER_Y - 5.5, y)); }
// la mer de brume vue dans une direction : des nuages argentés par la lune, la lueur chaude dans les trouées
vec3 merBrume(vec3 d){
  float t = (uCam.y - MER_Y) / max(-d.y, .03);
  vec2 q = (uCam.xz + d.xz * t) * .3;
  float v = textureLod(uBruit, (q + vec2(uTime * .02, uTime * .008)) / 8., 0.).r * .62 + textureLod(uBruit, (q * 2.6 - uTime * .015) / 24., 0.).g * .38;
  float v2 = textureLod(uBruit, (q * 7. + uTime * .03) / 64., 0.).b;
  float loinH = smoothstep(.25, .0, -d.y);                               // vers l'horizon, la brume s'unifie
  v = mix(v, .55, loinH * .7);
#ifdef SUSPENDU
  // sous la pile : une mer de nuages argentée, la lueur chaude seulement au fond des trouées
  float crete = smoothstep(.45, .85, v);
  vec3 froid = uSunCol * .03 * (.18 + .9 * v * v + .35 * crete + .2 * v2) * (.6 + .7 * max(dot(normalize(vec3(d.x, .3, d.z)), uSun), 0.));
  vec3 chaud = uGlow * .1 * pow(clamp(1. - v * 1.35, 0., 1.), 3.) * (1. - loinH * .7);
  return froid + chaud + vec3(.006, .008, .014);
#else
  vec3 froid = uSunCol * .028 * (.35 + 1.1 * v + .25 * v2) * (.7 + .6 * max(dot(normalize(vec3(d.x, .3, d.z)), uSun), 0.));
  vec3 chaud = uGlow * .16 * pow(clamp(1. - v * 1.15, 0., 1.), 2.2) * (1. - loinH * .6);
  return froid + chaud + uMist * .15;
#endif
}
#ifdef SUSPENDU
// [images générées, déc. 2026] le fond seulement (le ciel dessiné derrière tout) : la mer de nuages photographiée, vue de
// haut (horizon au tiers de l'image) ; l'azimut en largeur (≈ 162° par largeur, en miroir au-delà), la hauteur sous
// l'horizon en hauteur ; elle dérive très lentement. Reflets et voile gardent la brume calculée, moins chère.
vec3 merFond(vec3 d){
  vec3 proc = merBrume(d);
  if (uMerK <= 0.) return proc;
  float loinH = smoothstep(.25, .0, -d.y);
  float az = atan(d.x, -d.z), dep = atan(max(-d.y, 0.), length(d.xz) + 1e-4);
  vec2 uv = vec2(.5 + az * .3535 + uTime * .0005, .3333 + dep * .6285);
  vec3 im = pow(textureLod(uMer, vec2(uv.x, min(uv.y, .995)), 0.).rgb, vec3(2.2));
  vec3 img = im * uSunCol * vec3(.3, .29, .27) + uGlow * .015 * (1. - loinH * .7) + vec3(.002, .003, .005);
  return mix(proc, img, uMerK * mix(.5, 1., smoothstep(-.005, -.04, d.y)));
}
#endif
#ifdef ARCHIPEL
// [Lot 5] la lune d'après sa phase réelle : disque éclairé du côté du soleil (terminateur adouci), vraies mers (carte de la lune), lumière cendrée, halo.
// Le disque est dessiné autour de uMoonDir (qui peut différer de la direction de la lumière : le décor garde son éclairage d'origine) ;
// [Lot 6] la normale de l'écran (x à droite, y vers le zénith, z vers l'œil) est portée dans le repère de la lune (libration et axe compris) pour lire la carte.
uniform vec3 uMoonDir, uMoonCol, uMoonX, uMoonY, uMoonZ; uniform vec4 uMoonPh; uniform sampler2D uMoonT;
uniform vec4 uPlD[5], uPlC[5];      // les planètes : direction et rayon du point (radians) ; teinte et éclat (0 : sous l'horizon)
vec3 luneReelle(vec3 d){
  if (uMoonPh.w <= 0.) return vec3(0.);
  float s = dot(d, uMoonDir);
  if (s < .97) return vec3(0.);
  vec3 up = normalize(vec3(0., 1., 0.) - uMoonDir * uMoonDir.y), rt = cross(uMoonDir, up);
  vec2 q = vec2(dot(d, rt), dot(d, up)) / .03;
  float lr = length(q), px = .05;
  vec3 c = uMoonCol * (exp(-lr * .6) * .03 + exp(-lr * .2) * .006) * (.3 + .7 * uMoonPh.w) * smoothstep(.97, .995, s);
  if (lr < 1. + px * 2.){
    float bord = smoothstep(1. + px, 1. - px, lr);
    vec3 n = vec3(q, sqrt(max(1. - dot(q, q), 0.)));
    vec3 b = vec3(dot(uMoonX, n), dot(uMoonY, n), dot(uMoonZ, n));
    float tx = texture(uMoonT, vec2(atan(b.y, b.x) * .15915494 + .5, asin(clamp(b.z, -1., 1.)) * .31830989 + .5)).r;
    float lit = smoothstep(-.03, .12, dot(n, uMoonPh.xyz));
    float alb = .1 + 1.05 * pow(tx, 1.25);
    float cendre = .02 * (1. - uMoonPh.z);                                         // la lumière cendrée, surtout près de la nouvelle lune
    c += bord * uMoonCol * alb * (lit + (1. - lit) * cendre * vec3(.8, .95, 1.4));
  }
  return c;
}
// [Lot 6] les planètes à l'œil nu : des points fixes, nets (ni scintillement ni aigrettes), un très léger halo ; plus vifs que les étoiles, jamais criards
vec3 planetes(vec3 d){
  vec3 c = vec3(0.);
  for (int i = 0; i < 5; i++){
    if (uPlC[i].w <= 0. || dot(d, uPlD[i].xyz) < .99) continue;
    vec3 cr = cross(d, uPlD[i].xyz); float a2 = dot(cr, cr), r = uPlD[i].w;
    c += uPlC[i].rgb * uPlC[i].w * (exp(-a2 / (r * r)) + .1 * exp(-sqrt(a2) / (r * 3.5)));
  }
  return c;
}
#endif
// le ciel dans une direction : dégradé, auréole et disque du soleil (ou de la lune), étoiles la nuit
vec3 ciel(vec3 d, bool disque){
  float y = d.y;
  vec3 c = mix(uHor, uSkyHi, smoothstep(-.02, .45, y));
  c = mix(c, uSkyLo, smoothstep(.0, -.3, y));
  float s = max(dot(d, uSun), 0.);
  c += uSunCol * (.035 * pow(abs(s), 6.) + .12 * pow(s, 60.)) * SCN(.5, 1.);
#ifdef ARCHIPEL
  if (disque) c += uSunCol * 14. * smoothstep(.99978, .99986, s) * (1. - uMoonPh.w) + luneReelle(d);      // sans lune réelle : le disque d'origine
#else
  if (disque) c += uSunCol * 26. * smoothstep(.99955, .99975, s);
#endif
#ifdef ARCHIPEL
#ifdef SUSPENDU
  c = mix(c, disque ? merFond(d) : merBrume(d), smoothstep(.04, -.12, y));     // sous l'horizon : la mer de brume (la photographiée au fond)
#else
  c = mix(c, merBrume(d), smoothstep(.04, -.12, y));     // sous l'horizon : la mer de brume
#endif
#endif
  return c;
}
// le voile (perspective aérienne) : la lumière de l'air vers l'horizon, plus vive à contre-jour
vec3 voile(vec3 col, vec3 d, float dist){
#ifdef ARCHIPEL
  vec3 pb = uCam + d * dist;
  col = mix(col, merBrume(d), 1. - exp(-brumeEp(uCam.y, pb.y, dist) * .5));
#endif
  float f = 1. - exp(-max(dist - 2.5, 0.) * uFogK);
  vec3 fc = ciel(normalize(vec3(d.x, max(d.y, .02), d.z)), false);
  fc += uSunCol * .06 * phaseHG(dot(d, uSun), .72) * uHaze;
  return mix(col, fc, f);
}
`;

  // [vague 2] le ciel de Nimbus (briques/ciel/ciel-gl.js) derrière les Dunes : rendu en lumière linéaire dans uCielT, à la
  // définition de l'image, avec la caméra des Dunes. Sous l'horizon, ce ciel donne la couleur de l'horizon dans la même
  // direction : c'est la couleur du voile, si bien que le désert lointain se fond exactement dans le ciel qui le surmonte.
  // Nuanceurs de pixels seulement (gl_FragCoord) ; sans ciel (uCielK = 0), le voile d'origine.
  const CIEL_F = `
uniform sampler2D uCielT; uniform float uCielK; uniform vec2 uPixC;
vec3 voileF(vec3 col, vec3 d, float dist){
  if (uCielK <= 0.) return voile(col, d, dist);
  float f = 1. - exp(-max(dist - 2.5, 0.) * uFogK);
  f = max(f, smoothstep(42., 84., dist));                 // le bout du désert lointain se fond dans l'horizon
  vec3 fc = texture(uCielT, gl_FragCoord.xy * uPixC).rgb;
  fc += uSunCol * .045 * phaseHG(dot(d, uSun), .72) * uHaze;   // la poussière à contre-jour
  return mix(col, fc, f);
}
`;

  /* ───────── RELIEF : une texel par case du champ ───────── */
  const FS_RELIEF = TETE + `
in vec2 vUv;
uniform sampler2D uH0, uH1; uniform float uMix, uDX; uniform vec2 uN; uniform vec3 uSun;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
float Hc(ivec2 c){ c = clamp(c, ivec2(0), ivec2(uN) - 1); return mix(texelFetch(uH0, c, 0).r, texelFetch(uH1, c, 0).r, uMix); }
#ifdef LINEAIRE
float Hb(vec2 p){ vec2 uv = (p + .5) / uN; return mix(texture(uH0, uv).r, texture(uH1, uv).r, uMix); }
#else
float Hb(vec2 p){ vec2 i = floor(p), f = p - i; ivec2 c = ivec2(i);
  return mix(mix(Hc(c), Hc(c + ivec2(1, 0)), f.x), mix(Hc(c + ivec2(0, 1)), Hc(c + ivec2(1, 1)), f.x), f.y); }
#endif
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 p = vec2(c);
  float h = Hc(c), hl = Hc(c - ivec2(1, 0)), hr = Hc(c + ivec2(1, 0)), hd = Hc(c - ivec2(0, 1)), hu = Hc(c + ivec2(0, 1));
  float gx = (hr - hl) / (2. * uDX), gz = (hu - hd) / (2. * uDX);
  // sur les parois raides, un gradient lissé sur 3 × 3 cases : le contour en escalier de la grille ne se voit plus
  float G = length(vec2(gx, gz));
  if (G > 1.1){
    float sx = 0., sz = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){
      ivec2 q = c + ivec2(i, j) * 2;
      sx += Hc(q + ivec2(2, 0)) - Hc(q - ivec2(2, 0)); sz += Hc(q + ivec2(0, 2)) - Hc(q - ivec2(0, 2));
    }
    vec2 gl = vec2(sx, sz) / (9. * 4. * uDX);
    float k = smoothstep(1.1, 2.4, G);
    gx = mix(gx, gl.x, k); gz = mix(gz, gl.y, k);
  }
  // ombre au soleil : marche vers le soleil ; vis = pénombre douce, yS = hauteur sous laquelle l'air est à l'ombre
  float L = max(length(uSun.xz), 1e-3);
  vec2 d2 = uSun.xz / L; float tanE = uSun.y / L;
  float vis = 1., yS = -1e3, t = 1.2;
  for (int k = 0; k < 30; k++){
    vec2 q = p + d2 * t;
    if (q.x < 0. || q.y < 0. || q.x > uN.x - 1. || q.y > uN.y - 1.) break;
    float hq = Hb(q), rise = t * uDX * tanE;
    vis = min(vis, 9. * (h + .004 + rise - hq) / (t * uDX));
    yS = max(yS, hq - rise);
    if (h + rise > 4. && hq < h + rise - 3.) break;
    t += .9 + t * .14;
  }
  vis = smoothstep(0., 1., clamp(vis, 0., 1.));
  // occlusion du ciel : l'horizon dans six directions
  float occ = 0.;
  for (int k = 0; k < 6; k++){
    float a = float(k) * 1.0472 + .4;
    vec2 dir = vec2(cos(a), sin(a));
    float m = 0.;
    for (int j = 0; j < 3; j++){
      float r = 2. * pow(3.2, float(j));
      float s = (Hb(p + dir * r) - h) / (r * uDX);
      m = max(m, s);
    }
    occ += m / sqrt(1. + m * m);
  }
  float ao = clamp(1. - occ / 6., 0., 1.);
  float lap = (hl + hr + hd + hu - 4. * h) / (uDX * uDX);
  o0 = vec4(gx, gz, vis, ao);
  o1 = vec4(h, yS, lap, 0.);
}`;

  /* ───────── TERRAIN : le champ de sable ───────── */
  const VS_TERRAIN = TETE + `
uniform sampler2D uH0, uH1; uniform float uMix, uDX; uniform vec2 uN, uWorld; uniform mat4 uVP;
out vec3 vW; out vec2 vUv;
void main(){
  ivec2 c = ivec2(gl_VertexID % int(uN.x), gl_VertexID / int(uN.x));
  float h = mix(texelFetch(uH0, c, 0).r, texelFetch(uH1, c, 0).r, uMix);
  vec3 p = vec3((float(c.x) + .5) * uDX - uWorld.x * .5, h, (float(c.y) + .5) * uDX - uWorld.y * .5);
  vW = p; vUv = (vec2(c) + .5) / uN;
  gl_Position = uVP * vec4(p, 1.);
}`;

  const FS_TERRAIN = TETE + OUTILS + SCENE + CIEL_F + `
in vec3 vW; in vec2 vUv;
uniform sampler2D uRel, uRel2, uA, uB;
// bruits pré-calculés (texture répétée, mip-mappée) : r = basse fréquence, g = moyenne, b, a = grain
float nb(vec2 p){ return texture(uBruit, p).r; }
uniform vec4 uFilet;   // x, z, y de l'impact, intensité : l'ombre du filet sur le sable
uniform vec4 uCurseur; // x, z, rayon, présence
uniform vec3 uCurCol;
uniform float uEclats;
out vec4 o;
float ombreFilet(vec3 p){
  vec2 d = uSun.xz; float dd = dot(d, d);
  float t = dot(uFilet.xy - p.xz, d) / dd;
  if (t <= 0. || uFilet.w <= 0.) return 1.;
  float dist = length(p.xz + d * t - uFilet.xy), y = p.y + uSun.y * t;
  if (y < uFilet.z) return 1.;
  return 1. - (1. - smoothstep(.006, .03 + .01 * t, dist)) * .5 * min(uFilet.w, 1.);
}
void main(){
#ifdef ARCHIPEL
  { // noyé dans la mer de brume : rien d'autre à calculer
    vec3 d0 = normalize(vW - uCam); float D0 = length(vW - uCam);
    if (brumeEp(uCam.y, vW.y, D0) * .5 > 6.) { o = vec4(merBrume(d0), D0); return; }
  }
#endif
  vec4 R = texture(uRel, vUv), R2 = texture(uRel2, vUv), A = texture(uA, vUv), B = texture(uB, vUv);
  vec2 P = vW.xz;
  vec2 fg = R.xy; float slope = length(fg);
  float pal = A.r, rip = A.g, fresh = A.b, wet = A.a, thick = B.r;
  float px = length(fwidth(P)), pres = 1. - smoothstep(.004, .016, px);
  bool roche = SCN(thick < .04 && slope > .8, false);
  // rides éoliennes asymétriques : face au vent douce, face sous le vent raide
  vec2 Pw = P * vec2(.9, 1.6) / 8.;
  float wa = texture(uBruit, Pw).r, wb = texture(uBruit, P * vec2(2.7, 4.1) / 24.).g;
  float w0 = wa * 1.2 + wb * .35;
  float dwdz = dFdy(w0) / max(abs(dFdy(P.y)), 1e-4) * .2, lambda = .085;   // la pente du gauchissement, lue entre pixels voisins
  float ph = (P.x + w0 * .32 - uTime * .0035) / lambda, fr = fract(ph);
  float dr = 1.333 - 5.333 * smoothstep(.66, .78, fr) + 5.333 * smoothstep(.93, 1., fr);
  float defauts = smoothstep(.2, .62, texture(uBruit, (P * vec2(2.2, 6.) + floor(ph) * .37) / 24.).g);
  float aaR = 1. - smoothstep(.18, .5, fwidth(ph));
  float rAmp = rip * (1. - smoothstep(.22, .5, slope)) * (1. - .9 * fresh) * (1. - wet) * defauts * aaR * smoothstep(.05, .4, thick);
  vec2 g = fg + vec2(1., .32 * dwdz) * (.0017 * rAmp * dr / lambda);
  // stries de coulée sur les traces fraîches
  vec2 gd = slope > 1e-4 ? fg / slope : vec2(1., 0.), gp = vec2(-gd.y, gd.x);
  float stA = fresh * smoothstep(.25, .5, slope) * (1. - smoothstep(1., 1.6, slope)) * pres;
  float strie = stA > 0. ? (texture(uBruit, vec2(dot(P, gp) * 46., dot(P, gd) * 2.6) / 64.).b - .5) * .7 + (texture(uBruit, vec2(dot(P, gp) * 120., dot(P, gd) * 5.) / 64.).a - .5) * .5 : 0.;
  g += gp * strie * .16 * stA;
  // micro-relief des grains
  if (pres > 0.){ g += (texture(uBruit, P * 170. / 64.).ba - .5) * .12 * pres * (1. - smoothstep(.8, 1.4, slope)) * (1. - .6 * wet); }
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  // parois raides (falaises) : la normale vraie du triangle, et des matières qui ne dépendent pas de la case
  vec3 ng = normalize(vec3(-fg.x, 1., -fg.y));                  // la normale lisse du relief (sans détail)
  float raide = smoothstep(1.3, 2.6, slope);
  n = normalize(mix(n, ng, raide));
  roche = roche || SCN(raide > .5, false);
  vec3 V = normalize(uCam - vW), Ls = uSun;

  // albédo : couches colorées, socle sous le sable mince, sable remanié plus sombre, sable mouillé sombre et saturé
  vec3 alb = palette(pal);
  alb = mix(uBed, alb, smoothstep(0., .22, thick));
  float sp = alea(floor(P * 210.)), plat = 1. - smoothstep(.8, 1.4, slope);
  alb *= mix(1., .84 + .32 * sp, pres * .85 * plat);
  alb *= 1. - .3 * step(.982, sp) * pres * plat;           // minéraux sombres
  alb *= 1. - .14 * fresh;
  alb *= 1. + strie * .28 * stA;
  if (roche){
    // falaises des terrasses : roche litée, des bancs clairs et sombres le long de la hauteur
    // roche litée et cannelée : des bancs le long de la hauteur, des rigoles verticales creusées par le sable qui coule
    vec2 tg = normalize(vec2(-ng.z, ng.x) + 1e-4);
    // grès lissé par le vent : des strates fines et souples, dans les couleurs du sable
    float u = dot(P, tg);
    float b = vW.y * 3.6 + vnoise(P * .8) * 1.3 + vnoise(vec2(u * 2.2, vW.y * .8)) * .35;
    float sb = fract(b * .17);
    vec3 strate = mix(mix(vec3(.42, .27, .19), vec3(.62, .45, .32), smoothstep(.1, .4, sb)), mix(vec3(.36, .27, .25), vec3(.55, .5, .43), smoothstep(.6, .9, sb)), smoothstep(.35, .65, sb));
    float ligne = smoothstep(.86, 1., fract(b * 1.7)) * .35 + smoothstep(.9, 1., fract(b * 5.3)) * .15;
    alb = strate * mix(.5, .72, vnoise(vec2(u * 3., vW.y * 6.))) * (1. - ligne);
    n = normalize(n + vec3(0., 1., 0.) * (fract(b * 1.7) - .5) * .25);
  }
  vec3 albSec = alb;
  alb = mix(alb, alb * alb * 1.15, wet * .85);              // l'eau assombrit et sature
  float ao = mix(clamp(R.w, 0., 1.), .45 + .55 * smoothstep(-6., 3., vW.y), raide);
  float cav = clamp(.5 + R2.z * .004, 0., 1.);                 // creux un peu plus sombres, crêtes plus claires
  ao *= mix(.75, 1.08, cav);

  // lumière : soleil (ombre douce + ombre du filet), ciel (occlusion), rebond chaud dans les ombres
  float sh = mix(R.z, smoothstep(-.1, .3, dot(ng, Ls)), raide) * ombreFilet(vW);
  float ndl = dot(n, Ls);
  float dif = clamp((ndl + .08) / 1.08, 0., 1.);
  float cv = dot(V, Ls);
  float avant = pow(abs(max(-dot(V, Ls) * 0. + cv, 0.)), 4.) * .25;    // grains vus à contre-jour : le bord des crêtes s'allume
  float rasant = pow(1. - max(dot(n, V), 0.), 3.) * smoothstep(-.2, .6, cv);
  vec3 col = alb * uSunCol * dif * sh * (1. + avant + rasant * .6 * (1. - wet));
  col += alb * mix(uSkyLo, uSkyHi, .5 + .5 * n.y) * ao * .9;
  col += alb * uBounce * (1. - .5 * n.y) * (.5 + .5 * ao);
  // Archipel : la lueur de l'abîme éclaire les falaises par en dessous
#ifdef ARCHIPEL
  col += alb * uGlow * exp(-max(vW.y + 6., 0.) * .32) * (.3 + .7 * (1. - n.y)) * (.6 + .4 * ao);
#endif
  // sable mouillé : un reflet lisse du soleil et du ciel
  if (wet > .01){
    vec3 H = normalize(Ls + V);
    float nh = max(dot(n, H), 0.), rug = mix(.5, .12, wet);
    float a2 = rug * rug * rug * rug, dd = nh * nh * (a2 - 1.) + 1.;
    float D = a2 / (3.14159 * dd * dd);
    float F = .02 + .98 * pow(1. - max(dot(n, V), 0.), 5.);
    col += uSunCol * D * F * sh * max(ndl, 0.) * wet * .25;
    col += ciel(reflect(-V, n), false) * F * wet * .7 * ao;
  }
  // éclats de quartz : des facettes qui accrochent le soleil ; le motif se retire quand la surface bouge
  if (uEclats > 0. && !roche && px < .006){
    vec2 sc = floor(P * 260.); float hq = floor(R2.x * 330.);
    float r1 = alea(sc + hq * 1.37);
    vec3 fn = normalize(n + vec3(alea(sc + 3.1) - .5, 0., alea(sc + 7.7) - .5) * 1.6);
    vec3 Hh = normalize(Ls + V);
    vec2 sub = fract(P * 260.) - .5;
    float disque = smoothstep(.5, .1, length(sub));
    float e = pow(max(dot(fn, Hh), 0.), 320.) * step(.9, r1) * disque;
    float vis = 1. - smoothstep(.002, .006, px);              // seulement là où une facette couvre un pixel
    col += uSunCol * e * sh * 40. * vis * uEclats * (1. - wet * .7) * thick;
  }
  // le curseur du doigt, posé sur le relief
  if (uCurseur.w > 0.){
    float d = length(P - uCurseur.xy) / uCurseur.z;
    float anneau = smoothstep(.12, .0, abs(d - .92)) * uCurseur.w;
    col = mix(col, uCurCol * 1.4, anneau * .55);
    col += uCurCol * smoothstep(1., .0, d) * .05 * uCurseur.w;
  }
  float dist = length(uCam - vW);
  col = voileF(col, -V, dist);
  o = vec4(col, dist);
}`;

  /* ───────── LOIN : le désert jusqu'à l'horizon (Dunes seulement) ───────── */
  const BRUIT_LOIN = `
uniform sampler2D uErg; uniform float uErgK;     // [images générées, déc. 2026] le relief de l'erg (sable-images.js)
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hh(i), hh(i + vec2(1, 0)), u.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), u.x), u.y); }
// cordons de dunes transverses au vent, déformés, avec des crêtes en lame
float loin(vec2 p, vec2 W){
  vec2 q = abs(p) - W * .5; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.);
  float k = smoothstep(.0, 9., d);
  float gauchi = vn(p * .045) * 6.;
  float c = 1. - abs(sin((p.x * .16 + gauchi + vn(p * .02) * 3.) ));
  c = pow(c, 2.2);
  // [images générées] une carte de hauteurs d'erg (dunes transverses à face d'avalanche, ≈ 22 m d'une crête à l'autre),
  // 110 m par image (en miroir au-delà, vers les bords et l'horizon), crêtes face à la caméra comme les cordons calculés,
  // durcies (puissance 1,5) pour qu'elles se lisent de loin ; les cordons calculés la remplacent tant qu'elle n'est pas décodée
  if (uErgK > 0.) c = mix(c, pow(textureLod(uErg, p / 110. + .5, 0.).r, 1.5) * 2.4, uErgK);
  float m = .45 + .55 * vn(p * .03 + 4.);
  return k * (c * 1.15 * m + vn(p * .12) * .25 + vn(p * .013) * 1.4) - .04 + (1. - k) * -.06;
}`;
  const VS_LOIN = TETE + BRUIT_LOIN + `
uniform mat4 uVP; uniform vec2 uWorld; uniform int uG;
out vec3 vW; out vec3 vN;
void main(){
  int i = gl_VertexID % uG, j = gl_VertexID / uG;
  vec2 u = vec2(float(i), float(j)) / float(uG - 1) * 2. - 1.;
  vec2 xz = sign(u) * pow(abs(u), vec2(2.3)) * 85.;
  float h = loin(xz, uWorld);
  float e = .25;
  vN = normalize(vec3(loin(xz - vec2(e, 0.), uWorld) - loin(xz + vec2(e, 0.), uWorld), 2. * e, loin(xz - vec2(0., e), uWorld) - loin(xz + vec2(0., e), uWorld)));
  vW = vec3(xz.x, h, xz.y);
  gl_Position = uVP * vec4(vW, 1.);
}`;
  const FS_LOIN = TETE + OUTILS + SCENE + CIEL_F + BRUIT_LOIN + `
in vec3 vW; in vec3 vN; out vec4 o;
void main(){
  vec3 n = normalize(vN), V = normalize(uCam - vW);
  // [vague 2] des mégarides sur le désert proche (λ ≈ 2,4 m, gauchies), qui s'effacent quand elles deviennent plus fines qu'un pixel :
  // sous le ciel clair, le plat entre le champ et les cordons n'est plus une nappe uniforme
  {
    vec2 P = vW.xz;
    float g = texture(uBruit, P / 70.).r * 7. + texture(uBruit, P / 23.).g * 1.6;
    float ph = (P.x + g) * 2.618;                                  // 2π / 2,4 m
    float aa = 1. - smoothstep(.25, .9, fwidth(ph));
    float amp = .24 * aa * (.55 + .45 * texture(uBruit, P / 41.).b);
    float dr = cos(ph) + .35 * cos(2. * ph + 1.3);
    n = normalize(n + vec3(-dr * amp, 0., -dr * amp * .25));
  }
  vec3 alb = mix(uBed, palette(.55), .6) * (.9 + .2 * vnoise(vW.xz * .3));
  float dif = clamp((dot(n, uSun) + .08) / 1.08, 0., 1.);
  float self = smoothstep(-.05, .25, dot(n, uSun));               // les faces à l'ombre de leur propre crête
  // une crête voisine cache-t-elle la lumière ? quelques pas vers le Soleil ou la Lune dans la même carte de hauteurs : les creux de l'erg
  // se remplissent d'ombre au lieu de former une nappe pâle ; les creux reçoivent aussi moins de ciel
  float pris = 1., bx = 0.; { vec2 dl = uSun.xz / max(length(uSun.xz), 1e-3); float tn = uSun.y / max(length(uSun.xz), 1e-3);
    for (int i = 1; i <= 5; i++){ float t = float(i * i) * .42 + .5; float h = loin(vW.xz + dl * t, uWorld) - vW.y; pris = min(pris, 1. - smoothstep(-.10, .16, (h - t * tn) / (.35 + t * .10))); bx = max(bx, h / (t + 1.)); } }
  self *= mix(.16, 1., pris); float creux = 1. - .45 * clamp(bx * 1.6, 0., 1.);
  vec3 col = alb * uSunCol * dif * self + (alb * mix(uSkyLo, uSkyHi, .5 + .5 * n.y) * .9 + alb * uBounce * (1. - .5 * n.y)) * creux;
  float dist = length(uCam - vW);
  col = voileF(col, -V, dist);
  o = vec4(col, dist);
}`;

  /* ───────── CIEL ───────── */
  const FS_CIEL = TETE + OUTILS + SCENE + CIEL_F + `
in vec2 vUv; uniform mat4 uIVP; out vec4 o;
void main(){
  vec4 a = uIVP * vec4(vUv * 2. - 1., -1., 1.), b = uIVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
#ifndef ARCHIPEL
  if (uCielK > 0.) { o = vec4(texture(uCielT, vUv).rgb, 400.); return; }      // [vague 2] le ciel de Nimbus
#endif
  vec3 c = ciel(d, true);
#ifdef ARCHIPEL
  {
    // la nuit de l'Archipel : étoiles fines, voie lactée diffuse, et la lueur de l'abîme qui monte
    vec3 cell = floor(d * 300.);
    float hs = alea3(cell);
    vec3 f = fract(d * 300.) - .5;
    float star = smoothstep(.9975, 1., hs) * smoothstep(.45, .0, length(f)) * smoothstep(-.05, .2, d.y);
    float tw = .6 + .4 * sin(uTime * (1. + hs * 3.) + hs * 40.);
    c += vec3(.75, .82, 1.) * star * tw * 1.6;
    c += planetes(d) * smoothstep(-.05, .06, d.y);
    float bande = exp(-pow(abs(dot(d, normalize(vec3(.3, .2, -1.))) * 3.), 2.)) * smoothstep(0., .3, d.y);
    c += vec3(.03, .035, .06) * bande * (.6 + .8 * vnoise(d.xy * 18. + d.z * 7.));
  }
#endif
  o = vec4(c, 400.);
}`;

  /* ───────── GRAINS : segments doux (repris des étincelles de briques/feu), bouffées de poussière ───────── */
  const VS_GRAIN = TETE + OUTILS + SCENE + `
layout(location = 0) in vec4 aP;   // position, taille
layout(location = 1) in vec4 aV;   // vitesse, opacité
layout(location = 2) in vec4 aT;   // teinte, graine, sorte, filet
uniform mat4 uVP; uniform vec2 uRes; uniform float uTau, uFocus, uDof, uExpo, uPx;
uniform sampler2D uRel2;
out vec2 vLoc; out float vLen, vW, vSorte, vA; out vec3 vCol;
vec3 versEcran(vec3 p){ vec4 c = uVP * vec4(p, 1.); return vec3((c.xy / c.w * .5 + .5) * uRes, c.w); }
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(0., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(0., 1.) : k == 3 ? vec2(0., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  float sorte = aT.z; vSorte = sorte;
  vec3 v = aV.xyz;
  vec3 p = aP.xyz + v * uTau;
  if (sorte < 1.5) p.y -= 3.5 * uTau * uTau;                    // en vol : la pesanteur pendant le temps écoulé
  vec3 tete = versEcran(p);
  if (aV.w <= .001 || tete.z <= .05){ gl_Position = vec4(9., 9., 0., 1.); vLoc = vec2(0.); vLen = 0.; vW = 1.; vCol = vec3(0.); vA = 0.; return; }
  float px = aP.w * uRes.y * uPx / tete.z;                       // diamètre en pixels
  vec3 queue = sorte < 2.5 ? versEcran(p - v * uExpo) : tete;   // la traînée pendant la pose
  float coc = sorte > 3.5 && sorte < 4.5 ? min(abs(tete.z - uFocus) * uDof * .6, 9.) : min(abs(tete.z - uFocus) * uDof * .25, 3.);
  float w, alpha = aV.w;
  if (sorte > 4.5){ w = max(px * .5, 3.); alpha *= .22; }       // bouffée : un nuage mou
  else { w = max(px * (sorte > 1.5 ? .3 : .42), .6) + coc; alpha *= clamp(px * px * .25 / (w * w) * 4., .04, 1.) * (aT.w > .5 ? 1. : sorte > 1.5 ? .12 : .7); }
  vec2 d = tete.xy - queue.xy; float L = length(d);
  if (L > 40. * w) { d *= 40. * w / L; L = 40. * w; }
  vec2 ax = L > 1e-3 ? d / L : vec2(0., 1.), nr = vec2(-ax.y, ax.x);
  vec2 q0 = tete.xy - d;
  float along = mix(-2. * w, L + 2. * w, cn.x), across = cn.y * 2. * w;
  vec2 pos = q0 + ax * along + nr * across;
  gl_Position = vec4(pos / uRes * 2. - 1., 0., 1.);
  // profondeur : le grain derrière une crête est caché
  vec4 cl = uVP * vec4(p, 1.); gl_Position.z = cl.z / cl.w; gl_Position.xy *= 1.;
  gl_Position.z = clamp(gl_Position.z, -1., 1.);
  vLoc = vec2(along, across); vLen = L; vW = w;
  // lumière du grain : au soleil s'il est au-dessus de la hauteur d'ombre de sa colonne
  vec2 uv = (p.xz + uWorld * .5) / uWorld;
  float yS = (uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) ? texture(uRel2, uv).g : -1e3;
  float sol = smoothstep(-.015, .03, p.y - yS);
  vec3 V = normalize(uCam - p);
  float c = dot(-V, uSun);
  vec3 base = palette(aT.x);
  float s = aT.y;
  float eclat = 0.;
  if (s < .04) base = vec3(.24, .17, .12);
  else if (s < .2) { base = mix(base, vec3(.95, .9, .82), .3); eclat = step(.7, fract(s * 37. + uTime * (1. + s * 3.))); }
  else base *= .82 + .36 * fract(s * 13.7);
  float fwd = phaseHG(c, .6) * 1.1;                               // le quartz translucide s'allume à contre-jour
  vec3 col;
  if (sorte > 4.5) {                                              // poussière fine : diffusion avant marquée
    col = mix(base, vec3(1.), .35) * (uSunCol * sol * (.12 + phaseHG(c, .7) * 1.2) + uSkyHi * .6 + uGlow * .5 * exp(-max(p.y + 6., 0.) * .32));
  } else if (sorte > 3.5) {                                       // poussière en suspension devant l'objectif
    col = vec3(1., .95, .85) * (uSunCol * sol * (.1 + phaseHG(c, .75) * 1.6) + uSkyHi * .4 + uGlow * .3) * .6;
  } else {
    float vol = sorte < 1.5 ? 1. : .08;                          // en vol, le grain s'allume ; posé, il est comme le sable
    base = mix(base, vec3(dot(base, vec3(.33))), .25);
    col = base * (uSunCol * sol * (.28 + fwd * vol * (aT.w > .5 ? 1.5 : .7)) + uSkyHi * .5 + uBounce * .35 + uGlow * .6 * exp(-max(p.y + 6., 0.) * .32));
    col += uSunCol * sol * eclat * 1.2 * vol;
  }
  // l'énergie se répartit sur la traînée : un grain rapide est plus long, pas plus vif
  col *= 1. / (1. + L / (8. * w));
  float dist = length(uCam - p);
  col = voile(col, -V, dist);
  vCol = col; vA = alpha;
}`;
  const FS_GRAIN = TETE + `
in vec2 vLoc; in float vLen, vW, vSorte, vA; in vec3 vCol; out vec4 o;
void main(){
  float t = clamp(vLoc.x, 0., vLen);
  vec2 q = vec2(vLoc.x - t, vLoc.y) / vW;
  float k = max(0., exp(-dot(q, q) * (vSorte > 4.5 ? .9 : 1.6)) - exp(-6.4)) / (1. - exp(-6.4));
  float a = vA * k;
  o = vec4(vCol * a, a);
}`;

  /* ───────── AIR : la poussière éclairée, mi-définition ───────── */
  const FS_AIR = TETE + OUTILS + SCENE + `
in vec2 vUv;
uniform sampler2D uImg, uRel2; uniform mat4 uIVP; uniform vec2 uRes; uniform float uFrame, uAir;
out vec4 o;
void main(){
  vec4 a = uIVP * vec4(vUv * 2. - 1., -1., 1.), b = uIVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 ro = uCam, rd = normalize(b.xyz / b.w - a.xyz / a.w);
  float dist = min(texture(uImg, vUv).a, 60.);
#ifdef ARCHIPEL
  dist = min(dist, (uCam.y - MER_Y + .7) / max(-rd.y, .02));   // sous la mer de brume, plus rien ne passe
#endif
  float j = ign(gl_FragCoord.xy + uFrame * 5.588238);
  const int NS = 10;
  float pasL = dist / float(NS);
  vec3 acc = vec3(0.); float tr = 1.;
  float ph = phaseHG(dot(rd, uSun), SCN(.55, .72));
  for (int i = 0; i < NS; i++){
    float t = (float(i) + j) * pasL;
    vec3 p = ro + rd * t;
#ifdef SUSPENDU
    float lit = ombrePl(p, -1);
#else
    vec2 uv = (p.xz + uWorld * .5) / uWorld;
    float yS = (uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) ? texture(uRel2, uv).g : -1e3;
    float lit = smoothstep(-.03, .06, p.y - yS);
#endif
    float dens;
    vec3 L;
#ifdef SUSPENDU
    dens = .05 + .55 * exp(-max(p.y - MER_Y + .3, 0.) / 1.1) + .05 * exp(-abs(p.z) * .8);   // la brume basse, un voile autour de la pile : les plateaux y découpent des pans d'ombre
    L = uSunCol * lit * ph * 1.3;
#elif defined(ARCHIPEL)
    dens = .04 + .6 * exp(-max(p.y + 2.6, 0.) / 1.25);               // la lune dans la brume : des pans d'ombre
    L = uSunCol * lit * ph * 1.2;
#else
    dens = .03 + .35 * exp(-max(p.y, 0.) * 1.7);                     // poussière basse, sur les dunes
    L = uSunCol * lit * ph * 1.6 + uSkyHi * .04;
#endif
    float s = dens * pasL * uHaze * .018;
    acc += L * s * tr;
    tr *= exp(-s * .6);
  }
  o = vec4(acc * uAir, 1.);
}`;

  /* ───────── halo : réduction 13 lectures (Karis au premier palier), remontée en tente — repris de briques/feu ───────── */
  const FS_BAS = TETE + `
in vec2 vUv; uniform sampler2D uT, uAir; uniform vec2 uTx; uniform float uFirst; out vec4 o;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 kw(vec3 a, vec3 b, vec3 c, vec3 d){ float wa = 1. / (1. + lum(a)), wb = 1. / (1. + lum(b)), wc = 1. / (1. + lum(c)), wd = 1. / (1. + lum(d)); return (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd); }
vec3 rd(vec2 uv){ vec3 c = texture(uT, uv).rgb; return clamp(c, 0., 6e4) * step(0., c.r + c.g + c.b); }
void main(){
  vec2 t = uTx;
  if (uFirst > .5){
    // premier palier : quatre lectures bilinéaires (chacune moyenne 2 × 2 texels), moyenne de Karis
    o = vec4(kw(rd(vUv + t * vec2(-1., 1.)), rd(vUv + t * vec2(1., 1.)), rd(vUv + t * vec2(-1., -1.)), rd(vUv + t * vec2(1., -1.))), 1.);
    return;
  }
  vec3 A = rd(vUv + t * vec2(-2., 2.)), B = rd(vUv + t * vec2(0., 2.)), C = rd(vUv + t * vec2(2., 2.));
  vec3 D = rd(vUv + t * vec2(-1., 1.)), E = rd(vUv + t * vec2(1., 1.));
  vec3 F = rd(vUv + t * vec2(-2., 0.)), G = rd(vUv), H = rd(vUv + t * vec2(2., 0.));
  vec3 I = rd(vUv + t * vec2(-1., -1.)), J = rd(vUv + t * vec2(1., -1.));
  vec3 K = rd(vUv + t * vec2(-2., -2.)), L = rd(vUv + t * vec2(0., -2.)), M = rd(vUv + t * vec2(2., -2.));
  vec3 c;
  if (uFirst > .5) c = kw(D, E, I, J) * .5 + kw(A, B, F, G) * .125 + kw(B, C, G, H) * .125 + kw(F, G, K, L) * .125 + kw(G, H, L, M) * .125;
  else c = (D + E + I + J) * .125 + (A + C + K + M) * .03125 + (B + F + H + L) * .0625 + G * .125;
  o = vec4(c, 1.);
}`;
  const FS_HAUT = TETE + `
in vec2 vUv; uniform sampler2D uSmall, uCur; uniform vec2 uTx; uniform float uK; out vec4 o;
void main(){
  vec2 t = uTx;
  vec3 s = texture(uSmall, vUv).rgb * 4.;
  s += (texture(uSmall, vUv + vec2(t.x, 0.)).rgb + texture(uSmall, vUv - vec2(t.x, 0.)).rgb + texture(uSmall, vUv + vec2(0., t.y)).rgb + texture(uSmall, vUv - vec2(0., t.y)).rgb) * 2.;
  s += texture(uSmall, vUv + t).rgb + texture(uSmall, vUv - t).rgb + texture(uSmall, vUv + vec2(t.x, -t.y)).rgb + texture(uSmall, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(texture(uCur, vUv).rgb + uK * s / 16., 1.);
}`;

  /* ───────── COMPO : image + air + halo, profondeur de champ douce, film ───────── */
  const FS_COMPO = TETE + OUTILS + `
in vec2 vUv;
uniform sampler2D uScene, uAir, uBl, uFlou; uniform vec2 uRes; uniform float uExpo, uBloom, uVig, uTime, uFocus, uDofK, uNuit;
out vec4 o;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec4 s = texture(uScene, vUv);
  vec3 col = s.rgb + texture(uAir, vUv).rgb;
  // profondeur de champ : le loin et le très près glissent vers l'image réduite (macro)
  float coc = clamp(abs(1. / max(s.a, .1) - 1. / uFocus) * uDofK, 0., 1.);
  col = mix(col, texture(uFlou, vUv).rgb, smoothstep(.15, 1., coc) * .85);
  col += texture(uBl, vUv).rgb * uBloom;
  col = aces(col * uExpo);
  // [vague 2] la nuit sous le ciel de Nimbus : le sable perd ses couleurs vers le bleu (vision de nuit), le ciel garde les siennes
  if (uNuit > 0.){ float l = dot(col, vec3(.2126, .7152, .0722)); col = mix(col, l * vec3(.78, .9, 1.16), uNuit * .6 * (1. - smoothstep(150., 390., s.a))); }
  vec2 d = vUv - .5; d.x *= uRes.x / uRes.y;
  col *= mix(1., clamp(1. - dot(d, d) * .55, 0., 1.), uVig);
  col = pow(col, vec3(1. / 2.2));
  col += (ign(gl_FragCoord.xy + fract(uTime * 7.) * 117.) - .5) / 255.;
  o = vec4(col, 1.);
}`;

  window.SABLE_GLSL = { TETE, OUTILS, SCENE, VS_FOND, VS_PLEIN, FS_RELIEF, VS_TERRAIN, FS_TERRAIN, VS_LOIN, FS_LOIN, FS_CIEL, VS_GRAIN, FS_GRAIN, FS_AIR, FS_BAS, FS_HAUT, FS_COMPO };
})();

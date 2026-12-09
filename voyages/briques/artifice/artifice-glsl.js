/* Voyages — briques/artifice · les nuanceurs (WebGL2, GLSL ES 3.00)
   SEG    : une étoile = un segment doux (profil gaussien ramené à zéro au bord du quadrilatère, largeur
            minimale, énergie étalée le long du segment) ; deux usages : le dépôt dans les tampons de
            persistance (segment parcouru depuis l'image précédente) et la tête nette (fin du segment) ;
   FONDU  : la persistance s'efface : dst × exp(−dt/τ) − ε, par le mélange seul (pas de lecture) ;
   SOMME  : persistance courte + longue → lumière de la scène ;
   FUMEE  : bouffées éclairées (couleur calculée sur le processeur), bord doux, texture de bruit ;
   DECOR  : le paysage cuit une fois par taille d'écran (deux sorties : couleur + occultation ; normale,
            émission, nature) ;
   BAS/HAUT : le halo en pyramide de briques/feu (13 lectures, moyenne de Karis, remontée en tente) ;
   COMPO  : ciel, nuages, décor éclairé par les éclats, eau (reflets, ondes, scintillement), fumée,
            halo, courbe filmique de FKR (Lottes) qui blanchit les cœurs trop vifs, vignetage, tramage. */
(function () {
  'use strict';
  const V = `#version 300 es
precision highp float; precision highp sampler2D; precision highp int;
`;
  const HASH = `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float n1(float x){ float i = floor(x), f = fract(x); float u = f * f * (3. - 2. * f); return mix(hash11(i), hash11(i + 1.), u); }
float fbm1(float x){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a * n1(x); x = x * 2.07 + 13.1; a *= .5; } return s; }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y); }
`;
  const QUAD = V + `
out vec2 vUv;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  // ───── segments (étoiles) ─────
  const VS_SEG = V + `
layout(location = 0) in vec4 aP;   // x0, y0, x1, y1 (pixels du tampon, y vers le bas)
layout(location = 1) in vec4 aC;   // largeur, r, g, b (déjà multipliés par l'éclat)
uniform vec2 uRes; uniform float uMode, uGain, uTete, uEtal, uMinW;
out vec2 vLoc; out float vLen, vW, vDev; out vec3 vCol;
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(0., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(0., 1.) : k == 3 ? vec2(0., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  float w0 = abs(aC.x);
  vDev = aC.x < 0. ? 1. : 0.;            // largeur négative : l'étoile est devant le décor proche (posée sur les murs)
  float w = max(w0, uMinW);
  vec2 p0 = aP.xy, p1 = aP.zw, d = p1 - p0;
  float L = length(d);
  if (uMode > .5){ float hl = min(L, uTete * w); p0 = p1 - (L > 1e-4 ? d / L * hl : vec2(0.)); d = p1 - p0; L = hl; }
  vec2 ax = L > 1e-3 ? d / L : vec2(1., 0.), nr = vec2(-ax.y, ax.x);
  float along = mix(-2. * w, L + 2. * w, cn.x), across = cn.y * 2. * w;
  vec2 pos = p0 + ax * along + nr * across;
  gl_Position = vec4(pos.x / uRes.x * 2. - 1., 1. - pos.y / uRes.y * 2., 0., 1.);
  vLoc = vec2(along, across); vLen = L; vW = w;
  // énergie conservée : plus large que nature → moins vive ; plus longue → étalée sur sa longueur
  float e = w0 / w;
  vCol = aC.yzw * uGain * e / (1. + uEtal * L / w);
}`;
  const FS_SEG = V + `
in vec2 vLoc; in float vLen, vW, vDev; in vec3 vCol; uniform float uMode; out vec4 o;
void main(){
  float t = clamp(vLoc.x, 0., vLen);
  vec2 q = vec2(vLoc.x - t, vLoc.y) / vW;
  float k = max(0., exp(-dot(q, q)) - .0183) * 1.0187;
  if (uMode > .5) k *= mix(.35, 1., vLen > 1e-3 ? t / vLen : 1.);
  o = vec4(vCol * k, k * vDev * min(1., dot(vCol, vec3(1.)) * 4.));
}`;

  const FS_FONDU = V + `uniform vec4 uE; out vec4 o; void main(){ o = uE; }`;
  const FS_SOMME = V + `
in vec2 vUv; uniform sampler2D uC, uL; uniform float uGc, uGl; out vec4 o;
void main(){ vec4 c = texture(uC, vUv), l = texture(uL, vUv); o = max(vec4(c.rgb * uGc + l.rgb * uGl, c.a + l.a), 0.); }`;

  // ───── fumée ─────
  const VS_FUM = V + `
layout(location = 0) in vec4 aP;   // sx, sy, rayon, opacité
layout(location = 1) in vec4 aC;   // r, g, b, graine
layout(location = 2) in vec2 aD;   // côté éclairé (écran)
uniform vec2 uRes, uEch;
out vec2 vQ; out vec4 vC; out vec2 vD; out float vA, vS;
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(-1., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(-1., 1.) : k == 3 ? vec2(-1., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  vec2 pos = aP.xy * uEch + cn * aP.z * uEch.x;
  gl_Position = vec4(pos.x / uRes.x * 2. - 1., 1. - pos.y / uRes.y * 2., 0., 1.);
  vQ = cn; vC = aC; vD = aD; vA = aP.w; vS = aC.w;
}`;
  const FS_FUM = V + `
in vec2 vQ; in vec4 vC; in vec2 vD; in float vA, vS; uniform sampler2D uBruit; uniform float uT; out vec4 o;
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
  float a = d * vA;
  o = vec4(vC.rgb * sh * a, a);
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

  // ───── décor cuit ─────
  // A : couleur sous la lune (rgb), occultation des feux (a) ; B : normale (xy), émission (b), nature/8 (a)
  // nature : 0 ciel, 1 montagnes, 2 collines, 3 rive et village, 4 barges et remparts, 5 premier plan, 6 eau, 7 sol
  // pour l'eau : B.r = ombre des objets proches qui s'y reflètent, B.g = reflet des lanternes
  const FS_DECOR = V + HASH + `
in vec2 vUv;
uniform vec2 uRes; uniform float uF, uCx, uY0, uCamH, uDemi; uniform int uDecor;
uniform vec4 uBarge[4]; uniform float uMurZ;
layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB;
vec3 A; float occ; vec2 N; float emi; float nat;
void pose(vec3 c, float o, vec2 n, float e, float k){ A = c; occ = o; N = n; emi = e; nat = k; }

// ── le lac ──
float hMont(float X){ return 700. + 900. * fbm1(X / 3200. + 3.1) + 220. * fbm1(X / 900. + 9.); }
float hColl(float X){ float b = 40. + 190. * fbm1(X / 1300. + 1.3); return b + 18. * pow(n1(X / 9.), 1.5) + 8. * n1(X / 3.1); }
float maisons(float X, out float fen, out float clocher){
  fen = 0.; clocher = 0.;
  if (X < -470. || X > -130.) return 0.;
  float c = floor(X / 13.), f = fract(X / 13.);
  float hm = 7. + 8. * hash11(c * 1.7 + 3.);
  float toit = (1. - abs(f * 2. - 1.)) * 4.5 * step(.25, hash11(c * 3.1));
  float h = hm + toit;
  if (f < .08 || f > .92) h = max(5., h - 3.);
  float tx = abs(X + 300.);
  if (tx < 4.5){ h = max(h, 30.); clocher = 1.; }
  if (tx < 4.5) h = max(h, 30. + (4.5 - tx) * 3.2);
  fen = hm;
  return h;
}
float hRive(float X, out float fen, out float cl){
  float base = 3. + 6. * fbm1(X / 240. + 5.);
  float arb = 9. + 9. * fbm1(X / 60. + 2.);
  arb += 5. * pow(n1(X / 4.), 2.) + 3. * n1(X / 1.7);
  float m = maisons(X, fen, cl);
  float village = smoothstep(-500., -460., X) * (1. - smoothstep(-140., -100., X));
  return base + mix(arb, max(m, arb * .35), village);
}
// la jetée : planches sur pieux, du premier plan vers le lac, à droite
float jetee(vec3 o, vec3 d, out vec2 n, out float lant){
  lant = 0.; n = vec2(0.);
  float xj = .62 * uDemi * 14., hw = 1.3, y = 1.25, z0 = 7., z1 = 75.;
  float best = 1e9;
  if (d.y < 0.){
    float t = (y - o.y) / d.y; vec3 p = o + d * t;
    if (p.z > z0 && p.z < z1 && abs(p.x - xj) < hw){ best = t; n = vec2(0., .9); }
  }
  { float t = (xj - hw - o.x) / d.x; vec3 p = o + d * t;
    if (t > 0. && p.z > z0 && p.z < z1 && p.y < y && p.y > y - .45 && t < best){ best = t; n = vec2(-.8, 0.); } }
  for (int i = 0; i < 16; i++){
    float zp = z0 + float(i) * 4.5 + 1.;
    for (int s = 0; s < 2; s++){
      float xp = xj + (s == 0 ? -hw : hw);
      float t = (zp - o.z) / d.z; vec3 p = o + d * t;
      float hp = (i == 15 && s == 0) ? 3.2 : 2.1;
      if (t > 0. && abs(p.x - xp) < .14 && p.y < hp && p.y > -1. && t < best){ best = t; n = vec2(sign(p.x - xp) * .7, .1); if (i == 15 && s == 0 && p.y > hp - .5) lant = 1.; }
    }
  }
  return best;
}
// la lanterne au bout de la jetée (position du monde)
vec3 lanterne(){ return vec3(.62 * uDemi * 14. - 1.3, 3.3, 7. + 15. * 4.5 + 1.); }
// roseaux au premier plan, à gauche (dans l'écran)
float roseaux(vec2 p){
  float hgt = uRes.y, w = uRes.x;
  float r = 0.;
  for (int i = 0; i < 26; i++){
    float fi = float(i);
    float bx = (hash11(fi * 3.7 + .2) * .3 - .03) * w, h = (.08 + .2 * hash11(fi * 1.3 + 7.)) * hgt, cb = (hash11(fi * 5.1) - .5) * .5;
    float t = (hgt - p.y) / h; if (t < 0. || t > 1.) continue;
    float x = bx + cb * t * t * h * .5;
    float lw = mix(2.6, .5, t) * hgt / 800.;
    if (i % 5 == 0 && t > .72 && t < .92) lw *= 2.4;   // une massette
    r = max(r, smoothstep(lw, lw * .4, abs(p.x - x)));
  }
  return r;
}
// ── les remparts ──
float colline(float X){ return 10. + 14. * exp(-pow(X / 260., 2.)) + 4. * fbm1(X / 90.); }
float rempart(float X, out float tour, out float fen, out float toit){
  tour = 0.; fen = 0.; toit = 0.;
  float hc = colline(X);
  if (abs(X) > 330.) return hc + 3. * n1(X / 5.);
  float h = hc + 12.;
  float cr = fract(X / 3.2); if (cr < .45) h += 1.6;     // créneaux
  float spac = 82., ti = floor(X / spac + .5), tx = X - ti * spac;
  if (abs(tx) < 7.5){                                   // tours rondes à toit conique
    float hr = hc + 22. + 4. * hash11(ti + 4.);
    float cone = (7.5 - abs(tx)) * 1.9;
    h = max(h, hr + cone * step(.35, hash11(ti * 7.1)));
    h = max(h, hr + 1.6 * step(fract(X / 2.6), .45));
    tour = 1.; toit = step(hr, h - .01);
    fen = hr - 6.;
  }
  if (abs(X - 40.) < 26.){                              // le donjon
    float hd = hc + 44.;
    h = max(h, hd + 2. * step(fract(X / 3.), .5));
    if (abs(X - 40.) < 6.) h = max(h, hd + 18. - abs(X - 40.) * 1.2);
    tour = 1.; fen = hd - 10.;
  }
  return h;
}
float hLoin(float X){ return 90. + 160. * fbm1(X / 1500. + 7.) + 20. * pow(n1(X / 9.), 2.); }
float foule(vec2 p){
  float hgt = uRes.y, w = uRes.x, s = hgt / 800.;
  float base = hgt - 50. * s, r = 0.;
  for (int i = 0; i < 40; i++){
    float fi = float(i);
    float cx = (fi + .5 + (hash11(fi * 2.3) - .5) * .7) / 40. * w;
    float hh = (18. + 22. * hash11(fi * 1.9)) * s, rr = (11. + 4. * hash11(fi * 4.1)) * s;
    if (hash11(fi * 9.7) > .9) hh += 34. * s;             // un enfant sur des épaules
    vec2 c = vec2(cx, base - hh);
    vec2 q = (p - c) / vec2(rr * .8, rr);
    r = max(r, smoothstep(1.05, .95, length(q)));
    float ep = abs(p.x - cx) / (rr * 2.4);               // épaules
    if (p.y > c.y + rr * .9) r = max(r, smoothstep(1.02, .96, ep + max(0., (c.y + rr * 2.2 - p.y) / (rr * 1.6))));
  }
  r = max(r, step(base + 10. * s, p.y));
  return r;
}

void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  vec3 o = vec3(0., uCamH, 0.), d = vec3((p.x - uCx) / uF, (uY0 - p.y) / uF, 1.);
  pose(vec3(0.), 0., vec2(0.), 0., 0.);
  float zEau = d.y < 0. ? uCamH / -d.y : 1e9;
  if (uDecor == 0){
    // montagnes (6 km), collines boisées (1,8 km), rive et village (760 m)
    float z = 6000., X = d.x * z, Y = uCamH + d.y * z;
    if (Y < hMont(X) && z < zEau){
      float s = (hMont(X + 20.) - hMont(X - 20.)) / 40.;
      float rug = vn2(vec2(X / 90., Y / 45.)) * .6 + vn2(vec2(X / 25., Y / 14.)) * .4;
      pose(vec3(.030, .038, .060) * (.8 + .4 * rug) * (.75 + .25 * smoothstep(0., 600., Y)), 0., vec2(-s * .6, .35 + .2 * rug), 0., 1.);
    }
    z = 1800.; X = d.x * z; Y = uCamH + d.y * z;
    if (Y < hColl(X) && z < zEau){
      float s = (hColl(X + 6.) - hColl(X - 6.)) / 12.;
      pose(vec3(.014, .019, .024) * (.75 + .5 * vn2(vec2(X / 9., Y / 5.))), 0., vec2(-s * .3 + (vn2(vec2(X / 4., Y / 3.)) - .5) * .5, .5), 0., 2.);
    }
    z = 760.; X = d.x * z; Y = uCamH + d.y * z;
    float fen, cl, hr = hRive(X, fen, cl);
    if (Y < hr && z < zEau){
      float e = 0.;
      if (fen > 0. && Y < fen && Y > 2.5){
        vec2 c = floor(vec2(X / 2.2, Y / 2.6)), f = fract(vec2(X / 2.2, Y / 2.6));
        if (hash12(c) > .62 && f.x > .3 && f.x < .75 && f.y > .3 && f.y < .8) e = .55 + .45 * hash12(c + 7.);
      }
      if (cl > 0. && Y > 21. && Y < 24.) e = max(e, .4 * step(.5, fract(X / 1.5)));
      pose(vec3(.008, .009, .011) * (.8 + .4 * vn2(vec2(X / 3., Y / 2.))), 0., vec2((vn2(vec2(X / 2., Y)) - .5) * .6, .4), e, 3.);
    }
    // l'eau
    if (d.y < 0. && nat == 0.){
      // reflets d'objets proches : la jetée (ombre) et sa lanterne
      vec3 w = o + d * zEau, rd = vec3(d.x, -d.y, d.z);
      vec2 nn; float lt; float tj = jetee(w, rd, nn, lt);
      float ombre = tj < 1e8 ? 1. : 0.;
      vec3 L = lanterne(); vec2 lp = vec2(L.x / L.z * uF + uCx, uY0 + (uCamH + L.y) / L.z * uF);
      float lr = .45 * exp(-pow((p.x - lp.x) / max(1.2, uF * .6 / L.z), 2.)) * smoothstep(lp.y + uF * 6. / L.z, lp.y - uF * 2. / L.z, p.y) * step(uY0 + uF * uCamH / L.z, p.y);
      pose(vec3(0.), 0., vec2(ombre, lr), 0., 6.);
    }
    // barges de tir, sur l'eau
    for (int i = 0; i < 4; i++){
      vec4 b = uBarge[i]; if (b.w < .5) continue;
      float t = b.y / d.z; vec3 q = o + d * t;
      if (abs(q.x - b.x) < b.z * .5 && q.y > -.2 && q.y < 1.6 + .5 * step(abs(q.x - b.x - b.z * .3), .6) && t < zEau + 5.){
        float e = (abs(q.x - b.x + b.z * .42) < .35 && q.y > 1.2) ? 3. : 0.;
        pose(vec3(.012, .011, .012), 1., vec2(0., .2), e, 4.);
      }
    }
    // la jetée et les roseaux
    vec2 nn; float lt; float tj = jetee(o, d, nn, lt);
    if (tj < 1e8){ pose(vec3(.03, .022, .016) * (.7 + .5 * hash11(floor((o + d * tj).z * 3.))), 1., nn, lt * 6., 5.); }
    float rs = roseaux(p);
    if (rs > .5) pose(vec3(.012, .016, .010), 1., vec2(.3, .5), 0., 5.);
  } else {
    // remparts : collines lointaines, la cité sur sa butte, la prairie, la foule
    float z = 4200., X = d.x * z, Y = uCamH + d.y * z;
    if (Y < hLoin(X) && z < zEau){
      pose(vec3(.012, .016, .026) * (.8 + .4 * fbm1(X / 50.)), 0., vec2(0., .5), 0., 1.);
    }
    z = uMurZ; X = d.x * z; Y = uCamH + d.y * z;
    float tour, fen, toit; float hm = rempart(X, tour, fen, toit);
    if (Y < hm && Y > -.5){
      float hc = colline(X);
      vec3 c = vec3(.05, .043, .034);                    // pierre calcaire
      float pierre = vn2(vec2(X / 2.6, Y / 1.6)) * .6 + vn2(vec2(X / 9., Y / 5.)) * .4;
      c *= .7 + .55 * pierre;
      vec2 n = vec2(0.);
      if (tour > 0.){ float tx = fract(X / 82. + .5) - .5; n = vec2(clamp(tx * 82. / 7.5, -1., 1.) * .8, 0.); }
      if (toit > 0.){ c = vec3(.03, .02, .018); n.y = .6; }
      if (Y < hc){ c = vec3(.008, .010, .006) * (.7 + .6 * vn2(vec2(X / 6., Y / 3.))); n = vec2(0., .8); }   // la butte, herbe et buissons
      float e = 0.;
      if (fen > 0. && Y < fen + 4. && Y > fen && fract(X / 4.) > .4 && fract(X / 4.) < .6 && hash11(floor(X / 4.)) > .5) e = .7;
      // projecteurs au pied des murs : une lumière chaude qui monte
      float proj = Y > hc ? exp(-(Y - hc) / 9.) * (.6 + .4 * cos(X / 21.)) * step(abs(X), 330.) : 0.;
      pose(c, 1., n, e + proj * .5, Y < hc ? 7. : 4.);
    }
    // la prairie (sol), puis la foule
    if (nat == 0. && d.y < 0.){
      vec3 w = o + d * zEau;
      float herbe = vn2(vec2(w.x / 2.5, w.z / 5.)) * .6 + vn2(vec2(w.x / 9., w.z / 22.)) * .4;
      pose(vec3(.006, .008, .005) * (.6 + .8 * herbe), 1., vec2((herbe - .5) * .3, .95), 0., 7.);
    }
    float fo = foule(p);
    if (fo > .5) pose(vec3(.006, .006, .008), 1., vec2(0., .3), 0., 5.);
  }
  oA = vec4(sqrt(A), occ);
  oB = vec4(N * .5 + .5, sqrt(clamp(emi / 8., 0., 1.)), nat / 8.);   // émission en racine : pas de paliers en 8 bits
}`;

  // ───── composition ─────
  const FS_COMPO = V + HASH + `
in vec2 vUv;
uniform sampler2D uS, uH, uE, uFum, uA, uB, uBruit;
uniform vec2 uRes; uniform float uF, uCx, uY0, uCamH, uYf, uYs, uT, uExpo, uHalo, uEau, uLune, uLum, uLumH;
uniform vec4 uLp[12]; uniform vec4 uLc[12]; uniform int uNL;
uniform vec4 uK; uniform vec2 uBl; uniform vec3 uEmi, uAmb; uniform vec2 uLuneP;
out vec4 o;
float courbe(float x, vec4 k){ x = max(x, 0.); return pow(x, k.x) / (pow(x, k.x * k.y) * k.z + k.w); }
vec3 tonFilm(vec3 c, vec4 k, vec2 b){
  c = max(c, 0.); float pic = max(c.r, max(c.g, c.b));
  if (pic < 1e-7) return vec3(0.);
  float q = clamp(courbe(pic, k), 0., 1.);
  float w = clamp((log2(pic) - b.x) * b.y, 0., 1.);
  return q * mix(c / pic, vec3(1.), w * w);
}
// le ciel de nuit à la hauteur hy (pixels au-dessus de l'horizon), étoiles, lune, nuages éclairés
vec3 ciel(vec2 p, float hy, vec3 E, bool reflet){
  float u = clamp(hy / uRes.y, 0., 1.);
  vec3 c = mix(vec3(.016, .019, .032), vec3(.0022, .0034, .0085), smoothstep(0., .5, u));
  c += vec3(.012, .007, .003) * exp(-hy / (uRes.y * .05)) * uEmi.x;          // halo des lumières du village
  // étoiles (grille de hachage, scintillement)
  if (!reflet){
    vec2 g = p / (uRes.y * .011); vec2 ci = floor(g), f = fract(g) - .5;
    float h = hash12(ci);
    if (h > .9){
      vec2 off = (vec2(hash12(ci + 3.1), hash12(ci + 7.7)) - .5) * .6;
      float m = pow((h - .9) / .1, 4.) * 1.4;
      float tw = .65 + .35 * sin(uT * (1. + h * 3.) + h * 60.);
      c += mix(vec3(.75, .85, 1.), vec3(1., .88, .72), hash12(ci + 1.3)) * exp(-dot(f - off, f - off) * 90.) * m * tw * .5 * smoothstep(0., .06, u);
    }
  }
  // lune
  if (uLune > 0.){
    vec2 lq = (p - uLuneP) / (uRes.y * .016);
    float r = length(lq), px1 = 1. / (uRes.y * .016);
    float disque = smoothstep(1. + px1, 1. - px1, r) * smoothstep(.92 - px1, .92 + px1, length(lq - vec2(-.38, .2)));
    c += vec3(1., .95, .84) * disque * .9 * uLune + vec3(.45, .55, .8) * (exp(-r * .45) * .02 + exp(-r * 2.) * .04) * uLune;
  }
  // nuages d'altitude : une couche plane vue en perspective, éclairée par la lune et les éclats
  float pz = 1. / max(hy / uRes.y + .04, .04);
  vec2 cu = vec2((p.x - uCx) / uRes.y * pz * .35 + uT * .0025, pz * .5);
  vec4 b = texture(uBruit, cu * .25);
  float nu = smoothstep(.45, .85, b.r * .7 + b.a * .45) * smoothstep(.02, .14, u) * (1. - smoothstep(.55, .95, u));
  c = mix(c, vec3(.006, .008, .014) + E * .16 + uAmb * .4, nu * .55);
  c += E * (.03 + .05 * (1. - u));                                          // l'air éclairé
  return c;
}
vec3 decor(vec2 p, vec4 a, vec4 b, vec3 E){
  vec3 alb = a.rgb * a.rgb;
  vec2 n2 = b.xy * 2. - 1.;
  vec3 n = vec3(n2.x, n2.y, -sqrt(max(0., 1. - dot(n2, n2))));
  float nat = b.a * 8.;
  float zd = nat < 1.5 ? 6000. : nat < 2.5 ? 1800. : nat < 3.5 ? 760. : nat < 4.5 ? 320. : 40.;
  vec3 L = uAmb * (.6 + .4 * n.y);
  for (int i = 0; i < 12; i++){
    if (i >= uNL) break;
    vec4 lp = uLp[i], lc = uLc[i];
    vec3 dl = vec3((lp.x - p.x) / uF, (p.y - lp.y) / uF, (lp.z - zd) / max(lp.z, zd));
    float dd = length(dl.xy) * lp.z;
    float att = 1. / (1. + dd * dd / (lp.w * lp.w + 1.)) / (1. + abs(lp.z - zd) / 350.);
    float ndl = dot(n, normalize(dl));
    // éclairage « enveloppant » : même par derrière, les arêtes s'allument (liseré)
    float lit = max(ndl, 0.) + .25 * max(0., 1. - abs(n.z)) + (lp.z < zd ? .08 : .015);
    L += lc.rgb * lc.a * att * lit;
  }
  // montagnes (6 km) et collines (1,8 km) : de face mais loin ; rive : de face ; murs, foule, jetée : à contre-jour
  float front = nat < 1.5 ? .12 : nat < 2.5 ? .35 : nat < 3.5 ? .8 : nat > 6.5 ? .7 : .12;
  float sol = nat > 6.5 ? .22 * clamp(1. - (p.y - uY0) / (uRes.y * .3), .1, 1.) : 1.;   // la prairie : moins éclairée en s'approchant
  L += (E * (.6 + .4 * max(n.y, 0.)) * .9 * front + E * .3 * max(n.y, 0.) * (1. - front)) * sol;
  return alb * L * 12. + uEmi * b.b * b.b * 8. * (.92 + .08 * sin(uT * 2.3 + floor(p.x / 37.) * 1.7));
}
void main(){
  vec2 p = vec2(vUv.x * uRes.x, (1. - vUv.y) * uRes.y);
  vec4 a = texture(uA, vUv), b = texture(uB, vUv);
  float nat = floor(b.a * 8. + .5);
  vec3 E = textureLod(uE, vUv, 0.).rgb * uLumH;                       // la lumière ambiante des éclats (halo très large)
  vec4 S4 = texture(uS, vUv); vec3 S = S4.rgb * uLum, Hb = texture(uH, vUv).rgb * uLumH;
  float occ = a.a * (1. - clamp(S4.a * 3., 0., 1.));
  float hy = uY0 - p.y;
  vec3 col;
  if (nat == 6.){
    // ── l'eau ──
    float z = uCamH * uF / max(p.y - uY0, .5);
    float X = (p.x - uCx) * z / uF;
    float lod = clamp(log2(z / 60.), 0., 6.);
    vec4 w1 = textureLod(uBruit, vec2(X * .045 + uT * .006, z * .09 - uT * .02), lod * .7);
    vec4 w2 = textureLod(uBruit, vec2(X * .11 - uT * .01, z * .21 + uT * .015) + .37, lod * .7);
    vec2 nw = ((w1.gb - .5) + (w2.gb - .5) * .6) * 2.;
    float cosI = clamp((p.y - uY0) / uF, 0., 1.);
    float fres = .02 + .98 * pow(1. - cosI, 5.);
    float amp = 1. / (1. + z / 900.);
    // reflet des feux : miroir autour de la ligne d'eau des barges, ondes, traînée verticale
    float dyo = nw.y * 26. * amp * uRes.y / 800., dxo = nw.x * 7. * amp * uRes.y / 800.;
    float yr = 2. * uYf - p.y + dyo;
    vec3 R = vec3(0.);
    for (int j = 0; j < 4; j++){
      float yy = yr + (float(j) - 1.5) * (2. + 5. * amp) * uRes.y / 800.;
      vec2 q = vec2((p.x + dxo) / uRes.x, 1. - yy / uRes.y);
      if (q.y > 0. && q.y < 1.) R += texture(uS, q).rgb * uLum * (1. - texture(uA, q).a * .9);
    }
    R *= .25;
    vec2 qh = vec2((p.x + dxo * 2.) / uRes.x, 1. - (yr + dyo) / uRes.y);
    vec3 Rh = qh.y > 0. && qh.y < 1. ? texture(uH, qh).rgb * uLumH : vec3(0.);
    // reflet du ciel et du paysage lointain (miroir autour de la rive)
    float ys = 2. * uYs - p.y + dyo * .5;
    vec2 qs = vec2((p.x + dxo) / uRes.x, 1. - ys / uRes.y);
    vec4 aa = texture(uA, qs), bb = texture(uB, qs);
    vec3 Es = textureLod(uE, qs, 0.).rgb * uLumH;
    vec3 sk = (bb.a * 8. > .5 && bb.a * 8. < 4.5) ? decor(vec2(p.x, ys), aa, bb, Es) : ciel(vec2(p.x, ys), uY0 - ys, Es, true);
    vec2 wr = b.rg * 2. - 1.;                  // pour l'eau : ombre des objets proches, reflet de la lanterne
    float ombre = wr.x > .5 ? 1. : 0.;
    col = (sk * .9 + R * 1.05 + Rh * .9) * fres * (1. - ombre * .85);
    col += vec3(.0015, .0026, .004) * (1. - fres);                       // l'eau elle-même, sombre
    // scintillement : chaque lumière trace une colonne de reflets sur les crêtes des vagues
    float crete = smoothstep(.55, .95, w1.r * .6 + w2.a * .6);
    for (int i = 0; i < 8; i++){
      if (i >= uNL) break;
      vec4 lp = uLp[i], lc = uLc[i];
      float ly = 2. * uYf - lp.y;
      float wd = (lp.w / lp.z * uF * .5 + 6.) * (.6 + .8 * amp);
      float g = exp(-pow((p.x - lp.x) / wd, 2.)) * exp(-abs(p.y - ly) / (uRes.y * .35));
      col += lc.rgb * lc.a * g * crete * fres * .05;
    }
    col += vec3(1., .72, .4) * max(wr.y, 0.) * (.15 + 1.6 * crete);
    // les fenêtres du village et la lune s'allongent en colonnes qui tremblent sur l'eau
    float emr = 0.;
    for (int j = 0; j < 4; j++){
      float yy = ys + (float(j) - 1.5) * (1.5 + 4. * amp) * uRes.y / 800.;
      float eb = texture(uB, vec2((p.x + dxo * 1.5) / uRes.x, 1. - yy / uRes.y)).b; emr += eb * eb;
    }
    col += uEmi * emr * .25 * 8. * fres * (.4 + 1.2 * crete) * .5;
    if (uLune > 0.){
      float lw = uRes.y * .012 * (1. + 1.5 * (p.y - uY0) / uRes.y);
      col += vec3(.55, .6, .7) * exp(-pow((p.x + dxo * 2. - uLuneP.x) / lw, 2.)) * crete * fres * .05 * uLune;
    }              // la lanterne de la jetée
    col += E * .05 * fres;
  } else if (nat == 0.){
    col = ciel(p, hy, E, false) + S;
  } else {
    col = decor(p, a, b, E);
    col += S * (1. - occ);                     // le paysage lointain est derrière les feux ; le proche les cache
  }
  // la fumée : elle voile et s'allume
  vec4 fu = texture(uFum, vUv);
  float voile = nat == 6. ? .6 : 1. - occ * .92;
  col = col * (1. - fu.a * .82 * voile) + (fu.rgb + fu.a * E * .5) * voile;
  // halo (débordant un peu sur les silhouettes) et tirage
  col += Hb * uHalo * (1. - occ * .45);
  col *= uExpo;
  vec3 t = tonFilm(col, uK, uBl);
  vec2 dv = vUv - .5; t *= 1. - dot(dv * vec2(.8, .9), dv * vec2(.8, .9)) * .55;
  t = pow(t, vec3(1. / 2.2)) + (hash12(p + fract(uT * 7.3) * 97.) - .5) / 255.;
  o = vec4(t, 1.);
}`;

  window.ARTIFICE_GLSL = { QUAD, VS_SEG, FS_SEG, FS_FONDU, FS_SOMME, VS_FUM, FS_FUM, FS_BAS, FS_HAUT, FS_DECOR, FS_COMPO };
})();

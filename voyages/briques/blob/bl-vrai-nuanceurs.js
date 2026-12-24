/* Le Blob · nuanceurs du vrai Physarum (WebGL2). Tout est calculé : bois mouillé, avoine, sel, voile, veines, granules. */
(function (racine) {
  'use strict';
  const BL = racine.BL = racine.BL || {};
  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  /* Écran (pixels, y vers le bas) -> plateau (cm) par une homographie : la vue peut être droite ou penchée. */
  const COMMUN = TETE + `
uniform mat3 uEP; uniform vec2 uTaille; uniform vec2 uMonde; uniform sampler2D uBruit; uniform float uPx;
vec2 plateau(vec2 e){ vec3 q = uEP * vec3(e, 1.0); return q.xy / q.z; }
vec4 br(vec2 p){ return textureLod(uBruit, p, 0.0); }
vec4 bq(vec2 p){ vec2 q = p * 256.0 - 0.5, i = floor(q), f = q - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return br((i + f + 0.5) / 256.0); }
float bl(vec2 p){ return bq(p).x; }
`;
  const PLEIN = TETE + `void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;

  /* Le sol : couleur + relief (mm). Repeint seulement quand la vue, les flocons ou le sel changent. */
  const SOL = COMMUN + `
uniform sampler2D uChamp2, uPlanche, uPlancheH; uniform vec4 uPl; uniform float uPlRelief; uniform vec4 uFl[24]; uniform vec4 uFl2[24]; uniform int uNbFl; out vec4 sortie;
// bruit dont la finesse suit le grossissement : toujours du détail à l'échelle du pixel, jamais de fourmillement
float fin(vec2 p, float f0, vec2 et){ float s = 0.0, a = 0.5, f = f0; for(int i = 0; i < 8; i++){ float vis = 1.0 - smoothstep(0.12, 0.42, f * 8.0 * uPx * max(et.x, et.y)); if(vis <= 0.0) break; s += (bl(p * et * f + float(i) * 0.37) - 0.5) * a * vis; a *= 0.62; f *= 2.03; } return s; }
float flocon(vec2 p, vec4 f, vec4 g, out vec2 loc, out float bord){
  vec2 d = p - f.xy; float c = cos(g.x), s = sin(g.x); d = vec2(c * d.x + s * d.y, -s * d.x + c * d.y) / f.z; d.x /= 1.12; d.y *= 1.1; loc = d;
  float a = atan(d.y, d.x), n = br(vec2(cos(a), sin(a)) * 0.055 + g.y).x - 0.5, n2 = br(vec2(cos(a), sin(a)) * 0.24 + g.y * 1.7).y - 0.5;
  float entaille = 0.13 * exp(-pow(abs(a) * 5.0, 2.0)); bord = 0.93 + 0.42 * n + 0.1 * n2 - entaille; return length(d) - bord; }
void main(){
  vec2 p = plateau(vec2(gl_FragCoord.x, uTaille.y - gl_FragCoord.y));
  float h = 0.0, grain = fin(p + 3.0, 0.5, vec2(1.0)); vec3 col = vec3(0.0); float pla = 0.0, dc = 0.0; if(uPl.x > 0.5){ dc = length(p - uPl.zw) + (br(p * 0.03 + 0.4).x - 0.5) * 7.0 + (br(p * 0.15).y - 0.5) * 1.6; pla = smoothstep(-0.5, 0.5, dc - uPl.y); }
  if(pla < 1.0){
  // bois : fibres couchées, qui ondulent autour de deux nœuds
  vec2 q = p; q.y += 0.9 * (br(p * 0.011 + 0.3).x - 0.5) * 4.0 + 0.35 * (br(p * vec2(0.03, 0.05)).y - 0.5) * 2.0;
  vec2 nd = p - vec2(-9.6, 5.2); float no = exp(-dot(nd, nd) * 0.16); q.y += no * 2.1 * nd.y / (abs(nd.y) + 0.8) * exp(-abs(nd.y) * 0.4);
  float fibre = fin(q, 0.09, vec2(0.13, 1.6)), fin2 = fin(q + 7.0, 0.35, vec2(0.1, 1.0));
  float cerne = br(vec2(q.x * 0.006, q.y * 0.055)).z;
  float fente = br(vec2(q.x * 0.021 + 0.5, q.y * 0.30)).w; fente = smoothstep(0.70, 0.86, fente + fibre * 0.22);
  h = fibre * 0.95 + fin2 * 0.4 + grain * 0.28 - fente * 0.75;
  col = mix(vec3(0.026, 0.015, 0.010), vec3(0.135, 0.075, 0.040), clamp(0.42 + fibre * 1.6 + (cerne - 0.5) * 1.3 + fin2 * 0.7, 0.0, 1.0));
  col = mix(col, vec3(0.070, 0.050, 0.036), clamp((br(p * 0.017 + 0.11).y - 0.45) * 1.6, 0.0, 0.55)); col *= 1.0 - 0.80 * fente; col *= 0.86 + grain * 0.95;
  float lich = smoothstep(0.60, 0.74, br(p * 0.031 + 0.63).z + grain * 0.35) * smoothstep(0.45, 0.62, br(p * 0.009 + 0.2).w);
  col = mix(col, vec3(0.040, 0.047, 0.018) * (0.7 + 1.6 * grain + 0.6), lich * 0.75); h += lich * (0.18 + grain * 0.8);
  }
  // une autre planche (émail, carte…) à la place du bois ; le front du vrai part de la bête et la gagne : uPl = (présente, rayon du front, centre)
  if(pla > 0.0){ vec2 up = p / uMonde + 0.5; vec3 cp = textureLod(uPlanche, up, max(0.0, log2(uPx / uMonde.x * float(textureSize(uPlanche, 0).x)) - 0.3)).rgb; float lis = 1.0 - smoothstep(0.0, 1.0, abs(dc - uPl.y) * 0.9); cp *= 1.0 - 0.75 * lis * step(0.01, uPl.y); col = mix(col, cp, pla); h = mix(h, uPlRelief > 0.0 ? textureLod(uPlancheH, up, 0.0).r * uPlRelief + grain * 0.1 : grain * 0.02, pla); }
  // petits minéraux
  vec2 cg = floor(p * 2.6), fg = fract(p * 2.6) - 0.5; vec4 hz = br((cg + 0.5) / 256.0 * 7.31); if(hz.x > 0.755 && pla < 0.5){ float rr = 0.05 + 0.16 * fract(hz.y * 17.0); vec2 dd = fg - (hz.zw - 0.5) * 1.2; float a = atan(dd.y, dd.x), dm = length(dd) - rr * (0.86 + 0.5 * (br(vec2(cos(a), sin(a)) * 0.04 + hz.x).y - 0.5)); float k = smoothstep(uPx * 3.0, -uPx * 3.0, dm); h = mix(h, 0.5 + sqrt(max(0.0, -dm)) * 1.7, k); col = mix(col, mix(vec3(0.10, 0.075, 0.05), vec3(0.21, 0.18, 0.14), fract(hz.z * 9.0)) * (0.75 + grain * 1.1), k); }
  vec4 c2 = texture(uChamp2, p / uMonde + 0.5);
  // murs du labyrinthe : lames d'ardoise posées à plat
  float mu = smoothstep(0.36, 0.62, c2.x + grain * 0.12); if(mu > 0.0){ float t = clamp((c2.x - 0.4) * 2.6, 0.0, 1.0); h = mix(h, 1.3 * sqrt(t) + grain * 0.35, mu); col = mix(col, vec3(0.050, 0.050, 0.052) * (0.8 + grain * 1.5 + fin(p, 0.2, vec2(0.4, 1.0)) * 0.9), mu); }
  // sel : cristaux
  if(c2.y > 0.02){ vec2 g = p * 11.0; vec2 ci = floor(g); float pres = 0.0, cr = 0.0; for(int i = -1; i <= 1; i++) for(int j = -1; j <= 1; j++){ vec2 o = ci + vec2(i, j); vec4 r = br((o + 0.5) / 256.0 * 5.17); r = fract(r * vec4(37.0, 53.0, 29.0, 71.0)); vec2 d = g - o - 0.5 - (r.xy - 0.5) * 0.9; float an = r.z * 6.28; d = mat2(cos(an), -sin(an), sin(an), cos(an)) * d; float cube = max(abs(d.x) * (0.8 + 0.5 * r.x), abs(d.y)) - 0.16 - 0.30 * r.w; float vis = step(1.0 - c2.y * 1.1, fract(r.y * 13.0)); float k = smoothstep(0.03 + uPx * 9.0, -0.03 - uPx * 5.0, cube) * vis; pres = max(pres, k); cr = max(cr, k * (0.45 + 0.75 * fract(r.x * 31.0) - (d.x + d.y) * 0.6)); } float loin = smoothstep(0.012, 0.035, uPx); float moy = clamp(c2.y * 1.3 - 0.35 + grain * 2.6 + (br(p * 0.9).x - 0.5) * 1.2, 0.0, 1.0); pres = mix(pres, moy, loin); cr = mix(cr, 0.55 + grain * 1.5, loin); h = mix(h, 0.5 + cr * 0.7, pres); col = mix(col, vec3(0.62, 0.63, 0.62) * (0.55 + 0.45 * cr), pres * 0.93); }
  // flocons d'avoine
  for(int i = 0; i < uNbFl; i++){
    vec4 f = uFl[i]; vec2 dv = p - f.xy; if(dot(dv, dv) > f.z * f.z * 2.9) continue;
    vec2 L; float B, d = flocon(p, f, uFl2[i], L, B); float r = length(L), a = atan(L.y, L.x), sd = d * f.z;
    float k = smoothstep(uPx, -uPx, sd); col *= 1.0 - 0.62 * exp(-max(sd, 0.0) * 9.0) * (1.0 - k);   // ombre de contact
    if(k <= 0.0) continue; float reste = uFl2[i].z;
    float dome = 1.0 - exp(-max(0.0, -sd) * 15.0), pli = exp(-pow(abs(L.y + 0.06 * sin(L.x * 5.0)) * 17.0, 2.0)) * smoothstep(-0.9, 0.2, L.x) * 0.9;
    float rides = fin(L * 0.55 + uFl2[i].y * 9.0 + 0.10 * (br(L * 0.05 + uFl2[i].y).xy - 0.5), 0.30, vec2(0.22, 1.0)), far = fin(p + 11.0, 0.8, vec2(1.0));
    float hf = dome * (0.85 + 0.35 * r * r) - pli * 0.45 + rides * 0.55 + far * 0.32;
    vec3 cf = mix(vec3(0.40, 0.255, 0.115), vec3(0.67, 0.52, 0.315), clamp(0.55 + rides * 1.5 + far * 1.3 + dome * 0.25 - pli * 0.65, 0.0, 1.0)); cf = mix(cf, vec3(0.33, 0.18, 0.07), smoothstep(-0.10, 0.0, d) * 0.5 + 0.22 * smoothstep(0.60, 0.72, br(L * 0.12 + uFl2[i].y).z));
    cf = mix(vec3(0.36, 0.25, 0.12) * (0.7 + dome * 0.4 + rides), cf, 0.25 + 0.75 * reste); h = mix(h, hf * (0.35 + 0.65 * reste) + 0.25, k); col = mix(col, cf, k);
  }
  sortie = vec4(col, h);
}`;

  /* La matière : r = voile (mm), g = somme des (rayon·profil)^3 des veines, b = granules, a = marge du voile */
  const VOILE = COMMUN + `
uniform sampler2D uChamp; uniform vec2 uGrille; uniform float uTemps; out vec4 sortie;
vec4 cubique(vec2 uv){ vec2 s = uv * uGrille - 0.5, i = floor(s), f = s - i; vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); 
  // B-spline : lisse, sans escalier (la grille fait 1 mm)
  vec2 g0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, g1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, g3 = f * f * f / 6.0, g2 = 1.0 - g0 - g1 - g3;
  vec2 a = g0 + g1, b = g2 + g3, u = i + 0.5 - 1.0 + g1 / a, v = i + 0.5 + 1.0 + g3 / b; vec2 T = 1.0 / uGrille;
  return (texture(uChamp, vec2(u.x, u.y) * T) * a.x + texture(uChamp, vec2(v.x, u.y) * T) * b.x) * a.y + (texture(uChamp, vec2(u.x, v.y) * T) * a.x + texture(uChamp, vec2(v.x, v.y) * T) * b.x) * b.y; }
void main(){
  vec2 p = plateau(vec2(gl_FragCoord.x, uTaille.y - gl_FragCoord.y)), uv = p / uMonde + 0.5; vec4 c = cubique(uv); sortie = vec4(0.0);
  if(c.x < 0.004 && c.y < 0.004) return;
  // bord festonné : le seuil est agité par un bruit de plus en plus fin, le contact reste net à tout grossissement
  float n = (br(p * 0.055).x - 0.5) * 0.17 + (br(p * 0.17 + 0.4).y - 0.5) * 0.13 + (br(p * 0.6 + 0.1).z - 0.5) * 0.05;
  float v = c.x + n * smoothstep(0.02, 0.35, c.x) - 0.105; float e = 0.05;
  vec2 gx = vec2(cubique(uv + vec2(e, 0.0) / uMonde).x - cubique(uv - vec2(e, 0.0) / uMonde).x, cubique(uv + vec2(0.0, e) / uMonde).x - cubique(uv - vec2(0.0, e) / uMonde).x) / (2.0 * e);
  float d = v / max(length(gx), 0.55);                                  // distance au bord, en cm
  float menisque = d > 0.0 ? 1.0 - exp(-d / 0.045) : 0.0;
  sortie = vec4(menisque * (0.045 + 0.30 * pow(clamp(c.x, 0.0, 1.5), 1.5)) * (0.55 + 0.9 * br(p * 0.09 + 0.21).x) * (1.0 + 0.9 * exp(-d * 7.0)), 0.0, 0.0, 0.0);
}`;

  /* Veines : un ruban courbe (Hermite) par tube, profil rond ; canal a : la plus haute (MAX, un pli ne se voit pas) ; canal g : somme des ^4, dont le rapport au max, flouté, fond les carrefours. */
  const RUBAN_V = TETE + `
uniform mat3 uPE; uniform vec2 uTaille; uniform float uEch;
layout(location=0) in vec4 aAB; layout(location=1) in vec4 aT; layout(location=2) in vec4 aR; out vec4 vV; out vec2 vP;
void main(){
  int k = gl_VertexID, c = k / 2; float u = clamp(float(c - 1) / 6.0, 0.0, 1.0), cap = c == 0 && aR.x < 0.0 ? -1.0 : c == 8 && aR.y < 0.0 ? 1.0 : 0.0, s = (k & 1) == 0 ? -1.0 : 1.0; vec2 a = aAB.xy, b = aAB.zw, ta = aT.xy * distance(a, b), tb = aT.zw * distance(a, b); float u2 = u * u, u3 = u2 * u;
  vec2 p = (2.0 * u3 - 3.0 * u2 + 1.0) * a + (u3 - 2.0 * u2 + u) * ta + (3.0 * u2 - 2.0 * u3) * b + (u3 - u2) * tb;
  vec2 t = (6.0 * u2 - 6.0 * u) * a + (3.0 * u2 - 4.0 * u + 1.0) * ta + (6.0 * u - 6.0 * u2) * b + (3.0 * u2 - 2.0 * u) * tb; t = normalize(t + 1e-7);
  if(u == 0.0){ p = a; t = aT.xy; } if(u == 1.0){ p = b; t = aT.zw; }   // bouts identiques au bit près d'un ruban au suivant : pas de fente
  vec2 n = vec2(-t.y, t.x);
  float r = mix(abs(aR.x), abs(aR.y), u), rp = max(r, 0.9 / uEch); float w = 2.1; vV = vec4(s * w, r, r / rp, cap * 2.1); vP = p + (n * s * w + t * cap * 2.1) * rp;
  vec3 q = uPE * vec3(vP, 1.0); gl_Position = vec4(q.x * 2.0 / uTaille.x - q.z, q.z - q.y * 2.0 / uTaille.y, 0.0, q.z);   /* homogène : ce qui est derrière l'oeil est coupé, au lieu de revenir en grandes nappes */
}`;
  const RUBAN_F = TETE + `uniform sampler2D uBruit; in vec4 vV; in vec2 vP; out vec4 sortie;
void main(){ float b = textureLod(uBruit, vP * 0.21, 0.0).x - 0.5, b2 = textureLod(uBruit, vP * 0.75 + 0.3, 0.0).y - 0.5; b *= vV.z; b2 *= vV.z;
  float v = length(vec2(vV.x, vV.w)) * (1.0 + b * 0.42 + b2 * 0.16), corps = v < 0.86 ? sqrt(1.0 - v * v) : 0.51 * exp(-(v - 0.86) * 5.2), jupe = 0.15 * smoothstep(0.0, 0.35, 1.0 + 0.95 * smoothstep(-0.12, 0.30, textureLod(uBruit, vP * 0.045 + 0.13, 0.0).z - 0.5 + b * 0.35) - length(vec2(vV.x, vV.w)) + b2 * 0.3);   // rond, un pied qui s'évase, une jupe de voile
  float h = max(corps * smoothstep(2.0, 1.3, v), jupe) * vV.y * 10.0 * sqrt(vV.z) * 2.7; float h2 = h * h; sortie = vec4(0.0, h2 * h2, 0.0, h / 3.0); }`;

  /* Granules : points posés dans les tubes, position calculée côté page avec le vrai débit. */
  const GRAIN_V = TETE + `uniform mat3 uPE; uniform vec2 uTaille; uniform float uEch; layout(location=0) in vec4 aG; out vec2 vA;
void main(){ vec3 q = uPE * vec3(aG.xy, 1.0); vec2 e = q.xy / max(q.z, 1e-3); float d = aG.z * uEch, dp = clamp(d, 1.7, 40.0); gl_PointSize = dp; vA = vec2(aG.w * min(1.0, d * d / (dp * dp) * 2.2), dp); gl_Position = q.z > 1e-3 ? vec4(e.x / uTaille.x * 2.0 - 1.0, 1.0 - e.y / uTaille.y * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0); }`;
  const GRAIN_F = TETE + `in vec2 vA; out vec4 sortie; void main(){ vec2 d = gl_PointCoord * 2.0 - 1.0; float r = length(d); if(r > 1.0) discard; float k = smoothstep(1.0, 0.35, r); sortie = vec4(0.0, 0.0, k * vA.x, 0.0); }`;

  const FLOU = TETE + `uniform sampler2D uT; uniform vec2 uPas; uniform int uMode; out vec4 sortie;
void main(){ ivec2 s = textureSize(uT, 0); vec2 uv = gl_FragCoord.xy * uPas.xy; 
  if(uMode == 0){ vec4 a = vec4(0.0); vec2 e = 1.0 / vec2(s); for(int i = 0; i < 4; i++){ vec2 o = vec2(i & 1, i >> 1) * 2.0 - 1.0; vec4 t = texture(uT, uv + o * e); float s4 = sqrt(sqrt(max(t.y, 0.0))) / 3.0; a += vec4(t.x + t.w, t.z, t.w > 0.01 ? clamp(s4 / t.w - 1.0, 0.0, 0.7) : 0.0, 0.0); } sortie = a * 0.25; }
  else { vec2 e = (uMode == 1 ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) / vec2(s); vec4 a = texture(uT, uv) * 0.227; a += (texture(uT, uv + e * 1.385) + texture(uT, uv - e * 1.385)) * 0.316; a += (texture(uT, uv + e * 3.231) + texture(uT, uv - e * 3.231)) * 0.0703; sortie = a; } }`;

  /* L'image : bois mouillé vu au travers d'une matière jaune qui diffuse, reflets étroits, ombre de contact. */
  const IMAGE = COMMUN + `
uniform sampler2D uSol, uMat, uDoux, uDoux2, uChamp, uChamp2; uniform float uTemps, uEch, uOpacite, uDeDessous, uMucus, uLin; out vec4 sortie;
const vec3 LUM = vec3(-0.62, -0.46, 0.60);

float conge;   // les creux des carrefours se comblent, seulement de près
float hauteur(vec2 e){ vec4 m = texelFetch(uMat, ivec2(clamp(e, vec2(0.0), uTaille - 1.0)), 0); vec4 d = texture(uDoux, e / uTaille); float h = m.x + m.w * (1.0 + d.z) * 1.12; return h + max(0.0, d.x - h) * conge; }
float hsol(vec2 e){ return texelFetch(uSol, ivec2(clamp(e, vec2(0.0), uTaille - 1.0)), 0).w; }
vec3 ciel(vec3 r){ // boîte à lumière étroite, bandeau de fenêtre, noir d'atelier
  float b1 = smoothstep(0.13, 0.0, abs(r.x + 0.40) - 0.07) * smoothstep(0.15, 0.0, abs(r.y + 0.34) - 0.16) * step(0.0, r.z);
  float b2 = smoothstep(0.10, 0.0, abs(r.x - 0.52) - 0.05) * smoothstep(0.12, 0.0, abs(r.y - 0.12) - 0.42);
  return vec3(1.0, 0.965, 0.90) * b1 * 1.25 + vec3(0.55, 0.70, 0.95) * b2 * 0.05 + vec3(0.040, 0.044, 0.050) * (0.6 + 0.4 * r.y); }
void main(){
  vec2 e = gl_FragCoord.xy; vec2 pe = vec2(e.x, uTaille.y - e.y), p = plateau(pe), uv = e / uTaille;
  vec4 S = texelFetch(uSol, ivec2(e), 0), M = texelFetch(uMat, ivec2(e), 0), c1 = texture(uChamp, p / uMonde + 0.5), c2 = texture(uChamp2, p / uMonde + 0.5);
  conge = 0.65 * smoothstep(90.0, 420.0, uEch); float tb = M.w, H = hauteur(e), mm = uEch * 0.1;            // mm : pixels par millimètre
  vec4 D1 = texture(uDoux, uv), D2 = texture(uDoux2, uv);
  // lumières
  float lampe = c1.w; vec3 L = normalize(LUM), Lum = vec3(1.0, 0.93, 0.82) * 1.85 + vec3(1.0, 0.82, 0.52) * lampe * 4.2; vec3 amb = vec3(0.30, 0.33, 0.38) + vec3(0.35, 0.27, 0.15) * lampe;
  // --- sol
  float ps = max(1.0, mm * (H > 0.004 ? 0.32 : 0.05));   // sous la matière, seules les grandes bosses du bois se devinent
  vec2 gs = vec2(hsol(e + vec2(ps, 0.0)) - hsol(e - vec2(ps, 0.0)), hsol(e + vec2(0.0, ps)) - hsol(e - vec2(0.0, ps))) * mm / (2.0 * ps); gs = gs / (1.0 + length(gs) * 0.35);
  vec3 ns = normalize(vec3(-gs.x * 0.75, -gs.y * 0.75, 1.0)); vec3 Ls = vec3(L.x, -L.y, L.z);   // repère de l'image : y vers le haut
  vec2 om = vec2(L.x, -L.y) * mm; float ombre = 0.0; ombre += max(0.0, texture(uDoux, uv + om * 0.8 / uTaille).x - 0.10) * 0.9; ombre += max(0.0, texture(uDoux2, uv + om * 2.2 / uTaille).x - 0.05) * 0.7; ombre = clamp(ombre * 1.15, 0.0, 0.84);
  float mu = uMucus * smoothstep(0.15, 0.6, c1.y) * (1.0 - smoothstep(0.0, 0.1, H)); float moire = br(p * 0.23).x;
  vec3 sol = S.rgb * (Lum * max(0.0, dot(ns, Ls)) * (1.0 - ombre) + amb * (1.0 - 0.5 * ombre)); sol *= 1.0 - 0.20 * mu; sol += mu * vec3(0.030, 0.029, 0.018) * (0.4 + moire);
  vec3 vue = vec3(0.0, 0.0, 1.0), rs = reflect(-vue, ns); float mouille = 0.35 + 0.65 * smoothstep(0.45, 0.62, br(p * 0.05 + 0.7).y); vec3 hv = normalize(Ls + vue);
  sol += Lum * (1.0 - ombre) * (pow(max(0.0, dot(ns, hv)), 90.0) * 0.20 * mouille / (1.0 + dot(gs, gs) * 1.2) * (1.0 - 0.75 * smoothstep(90.0, 500.0, uEch)) + mu * pow(max(0.0, dot(normalize(ns + vec3(0.0, 0.0, 1.5)), hv)), 60.0) * 0.05);
  if(H < 0.002){ sol += vec3(0.10, 0.066, 0.010) * D1.x * 0.30; float vg = 1.0 - 0.34 * dot(uv - 0.5, uv - 0.5) * 2.0; vec3 o = sol * vg; if(uLin > 0.5){ sortie = vec4(sol, 1.0); return; } o = o * (2.51 * o + 0.03) / (o * (2.43 * o + 0.59) + 0.14); sortie = vec4(pow(o, vec3(0.4545)), 1.0) ; return; }
  // --- la matière : relief fin (granulation et plis, à l'échelle du grossissement)
  float zoom = clamp(log2(uEch / 40.0) / 4.0, 0.0, 1.0); vec2 pf = p; float voile = smoothstep(0.0, 0.05, M.x);
  float g1 = br(pf * 0.42).y, g2 = bq(pf * 1.3 + 0.2).z, g3 = br(pf * 4.1 + 0.6).x, res = 1.0 - abs(br(pf * 0.24 + 0.05).w * 2.0 - 1.0); res = pow(clamp(res, 0.0, 1.0), 5.0);
  float pp = max(1.0, mm * 0.045); vec2 gh = vec2(hauteur(e + vec2(pp, 0.0)) - hauteur(e - vec2(pp, 0.0)), hauteur(e + vec2(0.0, pp)) - hauteur(e - vec2(0.0, pp))) * mm / (2.0 * pp);
  float ef = 0.0045; vec2 gf; gf.x = bq((pf + vec2(ef, 0.0)) * 1.3 + 0.2).z - g2; gf.y = -(bq((pf + vec2(0.0, ef)) * 1.3 + 0.2).z - g2); gf /= ef * 10.0;
  vec2 gr; gr.x = 1.0 - abs(br((pf + vec2(0.02, 0.0)) * 0.24 + 0.05).w * 2.0 - 1.0); gr.y = 1.0 - abs(br((pf + vec2(0.0, 0.02)) * 0.24 + 0.05).w * 2.0 - 1.0); gr = pow(clamp(gr, 0.0, 1.0), vec2(5.0)) - res; gr.y = -gr.y; gr /= 0.2;
  float suit = exp(-H * 1.1); vec2 gt = gh * 0.85 + gs * 0.55 * suit + gf * 0.045 * (0.5 + 0.8 * voile) + gr * 0.07 * voile * (0.35 + 0.65 * zoom) * exp(-tb * 3.0);
  gt = gt / (1.0 + 0.22 * length(gt)); vec3 N = normalize(vec3(-gt, 1.0));
  // épaisseur optique : citron pâle quand c'est mince, soufre, puis ocre ambré
  float ep = H * (0.88 + 0.30 * (g1 - 0.5) + 0.22 * (g3 - 0.5) * zoom) + res * 0.07 * voile;
  float dens = 1.0 - exp(-ep * 4.0); vec3 trans = exp(-ep * vec3(0.55, 1.35, 9.0));
  vec3 citron = vec3(0.95, 0.67, 0.045), soufre = vec3(0.84, 0.445, 0.012), ambre = vec3(0.50, 0.165, 0.004);
  float prof = smoothstep(0.08, 0.50, ep), prof2 = smoothstep(0.45, 1.5, ep); vec3 alb = mix(mix(citron, soufre, prof), ambre, prof2 * 0.75);
  float creux = clamp((D1.x - H) * 1.4, 0.0, 1.0); alb = mix(alb, ambre * 0.8, creux * 0.55);
  // granules : grains clairs et sombres dans le courant, grains fixes dans le voile
  float gra = M.z; float fixe = smoothstep(0.60, 0.80, g3) * 0.5 * zoom + smoothstep(0.62, 0.78, g2) * 0.30; alb = mix(alb, vec3(1.0, 0.78, 0.20), clamp(gra * 0.55, 0.0, 0.55)); alb *= 1.0 - 0.30 * fixe * voile - 0.12 * (0.5 - g1);
  alb *= 1.0 - 0.22 * clamp(D1.y * 0.9 - gra, 0.0, 1.0) * step(0.02, tb);
  // diffusion : la lumière entre d'un côté et ressort de l'autre, d'autant plus rouge que c'est épais
  float nl = dot(N, Ls), dif = clamp((nl + 0.22) / 1.22, 0.0, 1.0); dif *= dif * 0.45 + 0.55; vec3 bordl = vec3(1.0, 0.60, 0.10) * pow(clamp(1.0 - N.z, 0.0, 1.0), 1.4) * 0.55;
  float omb2 = clamp((texture(uDoux, uv + om * 1.0 / uTaille).x - H) * 0.85, 0.0, 0.6);
  vec3 corps = alb * (Lum * dif * (1.0 - omb2) * 0.60 + amb * 0.62 + bordl * (1.0 - omb2)); corps += alb * vec3(0.9, 0.55, 0.12) * exp(-ep * 1.5) * 0.28;
  corps += uDeDessous * vec3(1.0, 0.62, 0.10) * exp(-ep * vec3(0.7, 1.5, 5.0)) * (0.8 + 0.9 * gra);
  vec3 dessous = sol * trans * vec3(1.02, 0.96, 0.7); vec3 col = mix(dessous, corps, dens * (0.90 + 0.08 * prof));
  // pellicule humide : reflets étroits, cassés par la granulation
  vec3 R = reflect(-vue, N); float fr = 0.035 + 0.65 * pow(1.0 - clamp(N.z, 0.0, 1.0), 4.0); vec3 rf = ciel(R);
  float spec = pow(max(0.0, dot(N, hv)), 260.0) * 1.1 + pow(max(0.0, dot(N, hv)), 38.0) * 0.045; float net = smoothstep(0.004, 0.06, H);
  float veine = smoothstep(0.02, 0.35, tb); col += (rf * (fr * 5.0 + 0.10) * (0.45 + 0.55 * veine) + Lum * spec * 0.42) * net * (1.0 - 0.6 * omb2);
  col = mix(sol, col, uOpacite * smoothstep(0.0, 0.012, H));
  float vg = 1.0 - 0.34 * dot(uv - 0.5, uv - 0.5) * 2.0; vec3 o = col * vg; if(uLin > 0.5){ sortie = vec4(max(col, 0.0), 1.0); return; } o = o * (2.51 * o + 0.03) / (o * (2.43 * o + 0.59) + 0.14); sortie = vec4(pow(clamp(o, 0.0, 1.0), vec3(0.4545)), 1.0);
}`;
  BL.VRAI_GLSL = { PLEIN, SOL, VOILE, RUBAN_V, RUBAN_F, GRAIN_V, GRAIN_F, FLOU, IMAGE };
})(typeof globalThis !== 'undefined' ? globalThis : this);

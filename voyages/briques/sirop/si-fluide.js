/* La Lettre dans le sirop · le solveur des quatre cuves (voir NOTES.md, CONTRAT.md).
   Navier-Stokes incompressible en 2D, WebGL 2.
   · Vitesses sur grille décalée (Harlow et Welch 1965) : la divergence s'annule vraiment, sans damier.
   · Transport semi-lagrangien (Stam 1999), remontée d'ordre 2, relevé bicubique : peu de viscosité parasite.
   · Pression par multigrille (V-cycle, Gauss-Seidel rouge et noir), coefficients = part ouverte de chaque face
     (parois obliques lisses, d'après Batty, Bertails et Bridson 2007), entrée imposée, sortie à pression nulle.
   · Encres par carte de retour : au lieu de refondre l'encre à chaque pas, on transporte la carte « d'où vient ce point »
     (lisse, donc précise sur une petite grille) et on ne relit l'encre qu'une fois tous les K pas
     (principe des « characteristic maps », Tessendorf et Pelfrey 2011, Nave et coll. 2010). Écrit pour ce module.
   Unités : cases (y vers le haut), secondes. Une encre versée en cours de route est déposée dans les coordonnées de la matière. */
(function (SI) {
  'use strict';
  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vUv;
uniform vec2 uN; uniform float uPer;
#define N ivec2(uN)
`;
  const VIT = `
uniform sampler2D uVel;
vec2 vitesse(vec2 p){
  vec2 a = p + vec2(.5, 0.), b = p + vec2(0., .5);
  if (uPer > .5){ a.x = mod(p.x, uN.x) + .5; b.x = mod(p.x - .5, uN.x) + .5; }
  return vec2(texture(uVel, a / (uN + 1.)).x, texture(uVel, b / (uN + 1.)).y);
}
vec2 origine(vec2 p, float dt){ vec2 v = vitesse(p); return p - dt * vitesse(p - .5 * dt * v); }
vec4 poidsCR(float t){ float t2 = t * t, t3 = t2 * t; return .5 * vec4(-t3 + 2. * t2 - t, 3. * t3 - 5. * t2 + 2., -3. * t3 + 4. * t2 + t, t3 - t2); }
`;
  /* carte de retour D (en cases) et encres de référence : d'où l'on tire l'encre de n'importe quel point */
  const CARTE = `
uniform sampler2D uD, uC0, uC1; uniform vec2 uTC;
vec4 cub(sampler2D s, vec2 px, vec2 T){
  px -= .5; vec2 i = floor(px), f = px - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = -.5 * f3 + f2 - .5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1., w3 = .5 * f3 - .5 * f2, w2 = 1. - w0 - w1 - w3, w12 = w1 + w2;
  vec2 t0 = (i - .5) / T, t12 = (i + .5 + w2 / w12) / T, t3 = (i + 2.5) / T;
  return (texture(s, vec2(t0.x, t0.y)) * w0.x + texture(s, vec2(t12.x, t0.y)) * w12.x + texture(s, vec2(t3.x, t0.y)) * w3.x) * w0.y
       + (texture(s, vec2(t0.x, t12.y)) * w0.x + texture(s, t12) * w12.x + texture(s, vec2(t3.x, t12.y)) * w3.x) * w12.y
       + (texture(s, vec2(t0.x, t3.y)) * w0.x + texture(s, vec2(t12.x, t3.y)) * w12.x + texture(s, vec2(t3.x, t3.y)) * w3.x) * w3.y;
}
uniform float uFC;   // finesse de la carte, par case
vec2 provenance(vec2 p){ return p + cub(uD, p * uFC, uN * uFC).xy; }
vec4 net(sampler2D s, vec2 px){   // bicubique borné aux quatre voisins : net, sans auréole
  vec2 b = (floor(px - .5) + .5) / uTC, u = 1. / uTC;
  vec4 a0 = texture(s, b), a1 = texture(s, b + vec2(u.x, 0.)), a2 = texture(s, b + vec2(0., u.y)), a3 = texture(s, b + u);
  vec4 m = min(min(a0, a1), min(a2, a3)), M = max(max(a0, a1), max(a2, a3)); if (all(lessThan(M - m, vec4(.0015)))) return texture(s, px / uTC);   // eau claire ou nappe unie : rien à affiner
  vec4 c = cub(s, px, uTC), g = .18 * (M - m);
  return clamp(c, max(m - g, min(m, 0.)), M + g);   // un peu de jeu : les traits très fins ne se découpent pas en perles
}
`;
  /* distances signées aux solides (cases), formes analytiques */
  const FORMES = `
uniform int uNF; uniform vec4 uF[12]; uniform vec4 uG[12];   // F : x, y, taille, angle ; G : genre, minceur, vx, vy
float forme(int k, vec2 p){
  vec2 q = p - uF[k].xy; float a = uF[k].w, s = uF[k].z, g = uG[k].x, e = uG[k].y;
  float ca = cos(a), sa = sin(a); q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y);
  if (g < .5) return length(q) - s;
  if (g < 1.5){ float r = length(q), t = atan(q.y, q.x);
    float R = 1. + .13 * cos(2. * t + .3) + .045 * cos(3. * t + 1.1) + .018 * cos(5. * t + 2.4);
    float R1 = -.26 * sin(2. * t + .3) - .135 * sin(3. * t + 1.1) - .09 * sin(5. * t + 2.4);
    return (r - s * R) / sqrt(1. + (R1 * R1) / (R * R)); }
  if (g < 2.5){ vec2 b = vec2(s, max(1.4, s * e)); float c = min(b.y * .95, 2.2 + s * .04); vec2 d = abs(q) - b + c; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - c; }
  // aile : profil symétrique épais au bord d'attaque, effilé au bord de fuite
  float x = clamp(q.x / (2. * s) + .5, 0., 1.), yt = 2. * s * max(e, .06) * 5. * (.2969 * sqrt(x) - .126 * x - .3516 * x * x + .2843 * x * x * x - .1015 * x * x * x * x) + .35;
  float dy = abs(q.y) - yt, dx = abs(q.x) - s;
  return dx > 0. ? length(vec2(dx, max(abs(q.y) - .35, 0.))) : (dy > 0. ? dy * .92 : max(dy, -40.));
}
`;
  /* le poids des encres entre au moment de la pression, dans la divergence et dans la correction : au repos les deux
     s'annulent exactement, paroi ou pas (ajouté plus tôt, le frottement des parois en mangeait une part et créait un courant) */
  const POIDS = `
uniform sampler2D uRho; uniform vec2 uG0;
float rh(ivec2 e){ e.x = uPer > .5 ? (e.x + N.x) % N.x : clamp(e.x, 0, N.x - 1); return texelFetch(uRho, ivec2(e.x, clamp(e.y, 0, N.y - 1)), 0).x; }
vec2 poids(ivec2 tu, ivec2 tv){ if (uG0.x == 0. && uG0.y == 0.) return vec2(0.); return .5 * uG0 * vec2(rh(tu) + rh(tu - ivec2(1, 0)), rh(tv) + rh(tv - ivec2(0, 1))); }
`;
  const FS = {
    /* distance aux solides, à la finesse de l'encre ; les murs dessinés s'ajoutent ensuite par minimum */
    phi: TETE + FORMES + `out vec4 o;
void main(){ vec2 p = vUv * uN; float d = 99.; for (int k = 0; k < 12; k++){ if (k >= uNF) break; d = min(d, forme(k, p)); } o = vec4(d, 0., 0., 1.); }`,
    capsules: TETE + `uniform vec4 uS[48]; uniform int uNS; uniform float uR; out vec4 o;
void main(){ vec2 p = vUv * uN; float d = 99.;
  for (int k = 0; k < 48; k++){ if (k >= uNS) break; vec2 a = uS[k].xy, b = uS[k].zw - a, q = p - a; float t = clamp(dot(q, b) / max(dot(b, b), 1e-6), 0., 1.); d = min(d, length(q - b * t) - uR); }
  o = vec4(d, 0., 0., 1.); }`,
    /* forme dessinée, fermée : distance signée à un polygone (I. Quilez, méthode du nombre de tours) */
    polygone: TETE + `uniform vec2 uPts[64]; uniform int uNP; out vec4 o;
void main(){ vec2 p = vUv * uN; float d = dot(p - uPts[0], p - uPts[0]), s = 1.; int j = uNP - 1;
  for (int i = 0; i < 64; i++){ if (i >= uNP) break; vec2 e = uPts[j] - uPts[i], w = p - uPts[i], b = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.); d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= uPts[i].y, p.y < uPts[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; j = i; }
  o = vec4(s * sqrt(d), 0., 0., 1.); }`,
    /* part ouverte des faces et vitesse des solides : (au, av, vitesse u, vitesse v) */
    faces: TETE + FORMES + `uniform sampler2D uPhi; uniform ivec4 uBords; uniform vec4 uEntree;   // entrée : u = x + y · tanh((t - z) / w)
 out vec4 o;
float ph(vec2 p){ if (uPer > .5) p.x = mod(p.x, uN.x); return texture(uPhi, p / uN).x; }
float ouv(float a, float b){ if (a > 0. && b > 0.) return 1.; if (a <= 0. && b <= 0.) return 0.; float r = max(a, b) / (abs(a) + abs(b)); return r < .08 ? 0. : r; }
vec2 vs(vec2 p){ float d = 1.5; vec2 v = vec2(0.); for (int k = 0; k < 12; k++){ if (k >= uNF) break; float e = forme(k, p); if (e < d){ d = e; v = uG[k].zw; } } return v; }
void main(){
  ivec2 t = ivec2(gl_FragCoord.xy); vec2 p = vec2(t);
  float c = ph(p), d = ph(p + vec2(0., 1.)), e = ph(p + vec2(1., 0.));
  vec4 r = vec4(ouv(c, d), ouv(c, e), vs(p + vec2(0., .5)).x, vs(p + vec2(.5, 0.)).y);
  if (uPer < .5){
    if (t.x == 0){ r.x = uBords.x == 2 ? 2. : 0.; r.z = uBords.x == 1 ? uEntree.x + uEntree.y * tanh((clamp((p.y + .5) / uN.y, 0., 1.) - uEntree.z) / uEntree.w) : 0.; }
    if (t.x == N.x){ r.x = uBords.y == 2 ? 2. : 0.; r.z = 0.; }
  }
  if (t.y == 0){ r.y = uBords.z == 2 ? 2. : 0.; r.w = 0.; }
  if (t.y == N.y){ r.y = uBords.w == 2 ? 2. : 0.; r.w = 0.; }
  if (t.y == N.y) r.x = 0.; if (t.x == N.x) r.y = 0.;
  o = r;
}`,
    somme: TETE + `uniform sampler2D uA; out vec4 o;   // coefficients du laplacien : (au, av, diagonale)
void main(){ ivec2 t = ivec2(gl_FragCoord.xy); vec2 a = texelFetch(uA, t, 0).xy; float d = 0.;
  if (t.x < N.x && t.y < N.y) d = a.x + a.y + texelFetch(uA, t + ivec2(1, 0), 0).x + texelFetch(uA, t + ivec2(0, 1), 0).y;
  o = vec4(a, d, 1.); }`,
    grossir: TETE + `uniform sampler2D uA; out vec4 o;   // uN : grille grossière
void main(){ ivec2 t = ivec2(gl_FragCoord.xy), f = 2 * t;
  float a = t.y < N.y ? .5 * (texelFetch(uA, f, 0).x + texelFetch(uA, f + ivec2(0, 1), 0).x) : 0.;
  float b = t.x < N.x ? .5 * (texelFetch(uA, f, 0).y + texelFetch(uA, f + ivec2(1, 0), 0).y) : 0.;
  o = vec4(a, b, 0., 1.); }`,
    /* transport de la vitesse */
    avance: TETE + VIT + `uniform sampler2D uS; uniform float uDt; out vec4 o;
float lu(vec2 q, int c){
  vec2 g = c == 0 ? vec2(q.x, q.y - .5) : vec2(q.x - .5, q.y); vec2 i = floor(g), f = g - i; ivec2 b = ivec2(i);
  vec4 wx = poidsCR(f.x), wy = poidsCR(f.y); float s = 0.;
  ivec2 lim = c == 0 ? ivec2(N.x, N.y - 1) : ivec2(N.x - 1, N.y);
  for (int j = 0; j < 4; j++) for (int k = 0; k < 4; k++){
    ivec2 e = b + ivec2(k - 1, j - 1); e.y = clamp(e.y, 0, lim.y);
    e.x = uPer > .5 ? (e.x + 4 * N.x) % N.x : clamp(e.x, 0, lim.x);
    float v = texelFetch(uVel, e, 0)[c]; s += v * wx[k] * wy[j];
  }
  return s;
}
void main(){
  ivec2 t = ivec2(gl_FragCoord.xy); vec4 S = texelFetch(uS, t, 0);
  vec2 pu = vec2(float(t.x), float(min(t.y, N.y - 1)) + .5), pv = vec2(float(uPer > .5 ? t.x : min(t.x, N.x - 1)) + .5, float(t.y));
  vec2 qu = origine(pu, uDt), qv = origine(pv, uDt);
  if (uPer < .5){ qu.x = clamp(qu.x, 0., uN.x); qv.x = clamp(qv.x, 0., uN.x); }
  qu.y = clamp(qu.y, 0., uN.y); qv.y = clamp(qv.y, 0., uN.y);
  o = vec4(lu(qu, 0), lu(qv, 1), 0., 1.);
}`,
    /* forces : poids des encres, doigts, frottement du verre ; viscosité explicite quand elle est faible */
    forces: TETE + `uniform sampler2D uVel, uS; uniform float uDt, uNu, uFrein, uAdh, uBruit; uniform int uND; uniform vec4 uDa[10]; uniform vec4 uDb[10]; uniform vec4 uEntree; uniform vec3 uEponge; out vec4 o;
ivec2 pr(ivec2 e, int c){ ivec2 l = c == 0 ? ivec2(N.x, N.y - 1) : ivec2(N.x - 1, N.y); return ivec2(uPer > .5 ? (e.x + 2 * N.x) % N.x : clamp(e.x, 0, l.x), clamp(e.y, 0, l.y)); }
float V(ivec2 e, int c){ return texelFetch(uVel, pr(e, c), 0)[c]; }
float lap(ivec2 t, int c, float m){
  float h = V(t + ivec2(0, 1), c), b = V(t - ivec2(0, 1), c), d = V(t + ivec2(1, 0), c), g = V(t - ivec2(1, 0), c);
  if (c == 0){ if (t.y == 0) b = m * uAdh; if (t.y >= N.y - 1) h = m * uAdh; }
  else if (uPer < .5){ if (t.x == 0) g = m * uAdh; if (t.x >= N.x - 1) d = m * uAdh; }
  return h + b + d + g - 4. * m;
}
void main(){
  ivec2 t = ivec2(gl_FragCoord.xy), tu = ivec2(t.x, min(t.y, N.y - 1)), tv = ivec2(uPer > .5 ? t.x : min(t.x, N.x - 1), t.y);
  vec4 S = texelFetch(uS, t, 0); vec2 v = texelFetch(uVel, t, 0).xy;
  if (uNu > 0.) v += uNu * uDt * vec2(lap(tu, 0, v.x), lap(tv, 1, v.y));
  v *= 1. / (1. + uDt * uFrein);
  vec2 pu = vec2(tu) + vec2(0., .5), pv = vec2(tv) + vec2(.5, 0.);
  for (int k = 0; k < 10; k++){ if (k >= uND) break;
    vec2 a = uDa[k].xy, b = uDa[k].zw - a; float bb = max(dot(b, b), 1e-5), r2 = uDb[k].z * uDb[k].z;
    vec2 e = pu - a; e -= b * clamp(dot(e, b) / bb, 0., 1.); v.x = mix(v.x, uDb[k].x, uDb[k].w * exp(-dot(e, e) / r2));
    e = pv - a; e -= b * clamp(dot(e, b) / bb, 0., 1.); v.y = mix(v.y, uDb[k].y, uDb[k].w * exp(-dot(e, e) / r2)); }
  /* avant la sortie (hors de l'écran) : le courant est ramené doucement à son profil, rien ne remonte par la sortie ouverte */
  if (uEponge.z > 0.) v.y *= exp(-uDt * uEponge.z * (1. - smoothstep(.0, .16, pv.x / uN.x)));   // eau stratifiée : les ondes qui remontent s'éteignent avant l'entrée
  if (uEponge.y > 0.){ vec2 w = 1. - exp(-uDt * uEponge.y * smoothstep(vec2(uEponge.x), vec2(1.), vec2(pu.x, pv.x) / uN.x)); v = mix(v, vec2(uEntree.x + uEntree.y * tanh((pu.y / uN.y - uEntree.z) / (uEntree.w * 3.)), 0.), w); if (t.x == N.x) v.x = max(v.x, 0.); }
  vec2 ch = vec2(1.) - smoothstep(vec2(.15), vec2(.75), S.xy);
  v = mix(v, S.zw, ch);
  o = vec4(v, 0., 1.);
}`,
    /* viscosité forte : implicite, quelques tours de Jacobi */
    visqueux: TETE + `uniform sampler2D uX, uB0, uS; uniform float uAl, uAdh; out vec4 o;
ivec2 pr(ivec2 e, int c){ ivec2 l = c == 0 ? ivec2(N.x, N.y - 1) : ivec2(N.x - 1, N.y); return ivec2(uPer > .5 ? (e.x + 2 * N.x) % N.x : clamp(e.x, 0, l.x), clamp(e.y, 0, l.y)); }
float V(ivec2 e, int c){ return texelFetch(uX, pr(e, c), 0)[c]; }
float som(ivec2 t, int c){ float m = V(t, c), h = V(t + ivec2(0, 1), c), b = V(t - ivec2(0, 1), c), d = V(t + ivec2(1, 0), c), g = V(t - ivec2(1, 0), c);
  if (c == 0){ if (t.y == 0) b = m * uAdh; if (t.y >= N.y - 1) h = m * uAdh; } else if (uPer < .5){ if (t.x == 0) g = m * uAdh; if (t.x >= N.x - 1) d = m * uAdh; }
  return h + b + d + g; }
void main(){ ivec2 t = ivec2(gl_FragCoord.xy), tu = ivec2(t.x, min(t.y, N.y - 1)), tv = ivec2(uPer > .5 ? t.x : min(t.x, N.x - 1), t.y);
  vec4 S = texelFetch(uS, t, 0); vec2 v = (texelFetch(uB0, t, 0).xy + uAl * vec2(som(tu, 0), som(tv, 1))) / (1. + 4. * uAl);
  o = vec4(mix(v, S.zw, vec2(1.) - smoothstep(vec2(.15), vec2(.75), S.xy)), 0., 1.); }`,
    div: TETE + POIDS + `uniform sampler2D uVel, uS; out vec4 o;
vec2 F(ivec2 t){ vec4 S = texelFetch(uS, t, 0); return mix(S.zw, texelFetch(uVel, t, 0).xy + poids(t, t), min(S.xy, 1.)); }
void main(){ ivec2 t = ivec2(gl_FragCoord.xy); vec2 a = F(t);
  int xd = uPer > .5 ? (t.x + 1) % N.x : t.x + 1;
  o = vec4(F(ivec2(xd, t.y)).x - a.x + F(t + ivec2(0, 1)).y - a.y, 0., 0., 1.); }`,
    /* multigrille */
    lisse: TETE + `uniform sampler2D uP, uB0, uA; uniform int uC; uniform float uZero, uSor; out vec4 o;
float P(ivec2 e){ if (uPer > .5) e.x = (e.x + N.x) % N.x; return e.x < 0 || e.y < 0 || e.x >= N.x || e.y >= N.y ? 0. : texelFetch(uP, e, 0).x; }
void main(){ ivec2 t = ivec2(gl_FragCoord.xy); float c = uZero > .5 ? 0. : texelFetch(uP, t, 0).x;
  if (((t.x + t.y) & 1) == uC){
    vec4 A = texelFetch(uA, t, 0);
    if (A.z < 1e-4) c = 0.;
    else { float s = 0.; if (uZero < .5) s = A.x * P(t - ivec2(1, 0)) + A.y * P(t - ivec2(0, 1)) + texelFetch(uA, t + ivec2(1, 0), 0).x * P(t + ivec2(1, 0)) + texelFetch(uA, t + ivec2(0, 1), 0).y * P(t + ivec2(0, 1));
      c = mix(c, (s - texelFetch(uB0, t, 0).x) / A.z, uSor); }
  }
  if (!(abs(c) < 1e6)) c = 0.;
  o = vec4(c, 0., 0., 1.); }`,
    residu: TETE + `uniform sampler2D uP, uB0, uA; out vec4 o;   // uN : grille fine ; la cible est la grille grossière
float P(ivec2 e){ if (uPer > .5) e.x = (e.x + N.x) % N.x; return e.x < 0 || e.y < 0 || e.x >= N.x || e.y >= N.y ? 0. : texelFetch(uP, e, 0).x; }
float r(ivec2 t){ vec4 A = texelFetch(uA, t, 0); if (A.z < 1e-4) return 0.;
  return texelFetch(uB0, t, 0).x - (A.x * P(t - ivec2(1, 0)) + A.y * P(t - ivec2(0, 1)) + texelFetch(uA, t + ivec2(1, 0), 0).x * P(t + ivec2(1, 0)) + texelFetch(uA, t + ivec2(0, 1), 0).y * P(t + ivec2(0, 1)) - A.z * P(t)); }
void main(){ ivec2 t = 2 * ivec2(gl_FragCoord.xy); o = vec4(r(t) + r(t + ivec2(1, 0)) + r(t + ivec2(0, 1)) + r(t + ivec2(1, 1)), 0., 0., 1.); }`,
    monte: TETE + `uniform sampler2D uP, uQ, uA, uAg; out vec4 o;   // P fine + correction grossière Q (bilinéaire, cases ouvertes seulement)
void main(){ ivec2 t = ivec2(gl_FragCoord.xy), g = t >> 1, s = ivec2((t.x & 1) * 2 - 1, (t.y & 1) * 2 - 1), M = N / 2; float p = texelFetch(uP, t, 0).x;
  if (texelFetch(uA, t, 0).z > 1e-4){ float w = 0., v = 0.;
    for (int k = 0; k < 4; k++){ ivec2 e = g + ivec2((k & 1) * s.x, (k >> 1) * s.y); float q = ((k & 1) == 0 ? .75 : .25) * ((k >> 1) == 0 ? .75 : .25);
      if (uPer > .5) e.x = (e.x + M.x) % M.x; if (e.x < 0 || e.y < 0 || e.x >= M.x || e.y >= M.y || texelFetch(uAg, e, 0).z < 1e-4) continue;
      w += q; v += q * texelFetch(uQ, e, 0).x; }
    if (w > 0.) p += v / w; }
  o = vec4(p, 0., 0., 1.); }`,
    gradient: TETE + POIDS + `uniform sampler2D uVel, uS, uP; uniform float uMax; out vec4 o;
float P(ivec2 e){ if (uPer > .5) e.x = (e.x + N.x) % N.x; return e.x < 0 || e.y < 0 || e.x >= N.x || e.y >= N.y ? 0. : texelFetch(uP, e, 0).x; }
void main(){ ivec2 t = ivec2(gl_FragCoord.xy); 
  ivec2 tu = ivec2(t.x, min(t.y, N.y - 1)), tv = ivec2(uPer > .5 ? t.x : min(t.x, N.x - 1), t.y);
  vec4 Su = texelFetch(uS, tu, 0), Sv = texelFetch(uS, tv, 0); vec2 v = vec2(texelFetch(uVel, tu, 0).x, texelFetch(uVel, tv, 0).y) + poids(tu, tv);
  float ku = Su.x > 1.5 ? 2. : 1., kv = Sv.y > 1.5 ? 2. : 1.;
  v.x = Su.x > 0. ? v.x - ku * (P(tu) - P(tu - ivec2(1, 0))) : Su.z;
  v.y = Sv.y > 0. ? v.y - kv * (P(tv) - P(tv - ivec2(0, 1))) : Sv.w;
  // garde-fou : une vitesse folle est bornée, une valeur perdue repart de zéro ; la cuve ne meurt jamais
  v = clamp(v, -uMax, uMax);
  if (isnan(v.x) || isinf(v.x)) v.x = 0.; if (isnan(v.y) || isinf(v.y)) v.y = 0.;
  o = vec4(v, 0., 1.); }`,
    tourbillon: TETE + `uniform sampler2D uVel, uS; out vec4 o;
void main(){ ivec2 t = ivec2(gl_FragCoord.xy); ivec2 g = t - ivec2(1, 0), b = t - ivec2(0, 1);
  if (uPer > .5){ t.x %= N.x; b.x %= N.x; g.x = (g.x + N.x) % N.x; } else { g.x = max(g.x, 0); t.x = min(t.x, N.x - (t.x == N.x ? 1 : 0)); }
  b.y = max(b.y, 0);
  o = vec4(texelFetch(uVel, ivec2(t.x, t.y), 0).y - texelFetch(uVel, g, 0).y - texelFetch(uVel, ivec2(b.x, min(t.y, N.y - 1)), 0).x + texelFetch(uVel, b, 0).x, 0., 0., 1.); }`,
    /* carte de retour */
    carte: TETE + VIT + `uniform sampler2D uD; uniform float uDt, uEn, uFC; out vec4 o;
void main(){ vec2 p = gl_FragCoord.xy / uFC, q = origine(p, uDt), c = q;
  if (uPer < .5) c.x = clamp(c.x, 0., uN.x); c.y = clamp(c.y, 0., uN.y);
  vec2 g = c * uFC - .5, i = floor(g), f = g - i; ivec2 b = ivec2(i), M = ivec2(uN * uFC + .5); vec4 wx = poidsCR(f.x), wy = poidsCR(f.y); vec2 s = vec2(0.);
  for (int j = 0; j < 4; j++) for (int k = 0; k < 4; k++){ ivec2 e = b + ivec2(k - 1, j - 1); e.y = clamp(e.y, 0, M.y - 1); e.x = uPer > .5 ? (e.x + 4 * M.x) % M.x : clamp(e.x, 0, M.x - 1);
    s += texelFetch(uD, e, 0).xy * wx[k] * wy[j]; }
  // par l'entrée arrive de l'eau neuve : elle garde la hauteur où elle a franchi le râteau
  if (uEn > .5 && q.x < 0.) s = vec2(0., mix(q.y, p.y, q.x / (q.x - p.x)) - q.y);
  o = vec4(s + q - p, 0., 1.); }`,
    /* l'encre relue : nouvelle référence (dans la cuve) ou image tournée et cadrée (vers l'écran) */
    encre: TETE + VIT + CARTE + `uniform float uAv; uniform vec2 uCoupe; uniform sampler2D uPhi, uRat; uniform vec4 uCadre; uniform vec4 uAxes; uniform float uRef, uXr, uGarde, uGardeD, uSur, uJac, uVide;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){
  vec2 u = uCadre.xy + vUv * uCadre.zw; vec2 s = vec2(dot(uAxes.xy, u - .5), dot(uAxes.zw, u - .5)) + .5;
  vec2 p = s * uN, q = provenance(uAv > 0. ? p - uAv * vitesse(p - .5 * uAv * vitesse(p)) : p) / uN * uTC;   // entre deux pas, l'image glisse avec le courant
  vec4 a, b;
  if (uSur > .5){   // image plus petite que l'encre : moyenne de quatre lectures, pas de pointillés
    a = b = vec4(0.); vec2 qx = dFdx(q) * .25, qy = dFdy(q) * .25;
    for (int k = 0; k < 4; k++){ vec2 e = q + (float(k & 1) * 2. - 1.) * qx + (float(k >> 1) * 2. - 1.) * qy; a += .25 * texture(uC0, e / uTC); b += .25 * texture(uC1, e / uTC); }
  } else if (uRef > .5){ a = net(uC0, q); b = net(uC1, q); } else { a = max(cub(uC0, q, uTC), 0.); b = max(cub(uC1, q, uTC), 0.); }
  if (uRef < .5 && ((uPer < .5 && (s.x < 0. || s.x > 1.)) || s.y < 0. || s.y > 1.)){ a = vec4(0.); b = vec4(0.); }
  if (uRef < .5 && uCoupe.y > 0. && abs((uCoupe.x > .5 ? s.y : s.x) - .5) < .5 * uCoupe.y){ a = vec4(0.); b = vec4(0.); }   // l'intervalle entre deux cuves
  if (uRef > .5){
    /* conservation : la carte dilate ou resserre un peu la matière ; on compense par son jacobien */
    float j = 1.; if (uJac > 0.){ vec2 X = q / uTC * uN, dx = dFdx(X), dy = dFdy(X); vec2 T = uTC / uN;
      j = mix(1., clamp((dx.x * dy.y - dx.y * dy.x) * T.x * T.y, .9, 1.1), smoothstep(1., 3., min(min(p.x, uN.x - p.x), min(p.y, uN.y - p.y)))); }
    a *= uGarde * j; b *= vec4(uGarde, uGardeD, uGarde, uGarde) * j;
    if (p.x < uXr){ a = texture(uRat, vec2(s.y, .25)); b = texture(uRat, vec2(s.y, .75)); }
    float d = texture(uPhi, s).x; if (d < -uVide){ a = vec4(0.); b = vec4(0.); }
  }
  o0 = a; o1 = b;
}`,
    /* profondeur de la cuve : les tranches voisines vivent le même mouvement avec un peu de retard ;
       on les ajoute, plus pâles, le long du courant. Les nappes deviennent des voiles au lieu de simples traits */
    profondeur: TETE + VIT + `uniform sampler2D uE0, uE1; uniform vec4 uCadre, uAxes; uniform float uPasT; uniform int uK; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ vec2 u = uCadre.xy + vUv * uCadre.zw, s = vec2(dot(uAxes.xy, u - .5), dot(uAxes.zw, u - .5)) + .5, p = s * uN, av = p;
  vec4 a = vec4(0.), b = vec4(0.); float W = 0.;
  for (int k = 0; k < 7; k++){ if (k >= uK) break;
    vec2 d = (av - p) / uN; d = vec2(uAxes.x * d.x + uAxes.z * d.y, uAxes.y * d.x + uAxes.w * d.y) / uCadre.zw; float g = uK > 5 ? 1. - .13 * float(k) : 1.;
    a += g * texture(uE0, vUv + d); b += g * texture(uE1, vUv + d); W += g; av += uPasT * vitesse(av - .0 * p); }
  o0 = a / W; o1 = b / W; }`,
    /* trait net + voile */
    accord: TETE + `uniform sampler2D uE0, uE1, uV0, uV1; uniform float uPart; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ o0 = mix(texture(uE0, vUv), texture(uV0, vUv), uPart); o1 = mix(texture(uE1, vUv), texture(uV1, vUv), uPart); }`,
    /* moyenne exacte par blocs de 16 × 16 (chaque lecture bilinéaire en couvre quatre) */
    blocs: TETE + `uniform sampler2D uE0, uE1; out vec4 o;
void main(){ vec2 p = floor(gl_FragCoord.xy) * 16., T = vec2(textureSize(uE0, 0)); float a = 0., d = 0.;
  for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++){ vec2 u = (p + vec2(float(i), float(j)) * 2. + 1.) / T; vec4 c = texture(uE0, u), e = texture(uE1, u); a += dot(c, vec4(1.)) + e.x; d += e.y; }
  o = vec4(a / 64., d / 64., 0., 1.); }`,
    densite: TETE + CARTE + `uniform vec4 uRef4; out vec4 o;   // densité vue par une case : moyenne de l'encre qu'elle contient
void main(){ vec2 p = gl_FragCoord.xy; float s = 0.;
  for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++){ vec2 q = provenance(p + vec2(float(k) - .5, float(j) - .5) * .5) / uN; s += texture(uC1, q).y; }
  o = vec4(.25 * s - uRef4.x * tanh((p.y / uN.y - uRef4.y) / uRef4.z), 0., 0., 1.); }`,   // l'équilibre au repos est retiré : la sortie ouverte ne le sent pas
    /* une goutte, déposée dans les coordonnées de la matière */
    goutte: TETE + `uniform sampler2D uD; uniform vec4 uPt; uniform vec4 uQ0, uQ1; uniform vec4 uForme; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ vec2 X = vUv * uN, p = uPt.xy; 
  vec2 D0 = texture(uD, p / uN).xy, dx = (texture(uD, (p + vec2(.5, 0.)) / uN).xy - texture(uD, (p - vec2(.5, 0.)) / uN).xy), dy = (texture(uD, (p + vec2(0., .5)) / uN).xy - texture(uD, (p - vec2(0., .5)) / uN).xy);
  mat2 J = mat2(1. + dx.x, dx.y, dy.x, 1. + dy.y); vec2 e = X - p - D0; if (uPer > .5) e.x -= uN.x * round(e.x / uN.x);
  vec2 l = inverse(J) * e; float r = length(l), t = atan(l.y, l.x);
  float R = uPt.z * (1. + uForme.x * (.5 * cos(2. * t + uForme.y) + .3 * cos(3. * t + uForme.z) + .2 * cos(5. * t + uForme.w)));
  float g = 1. - smoothstep(R * (1. - uPt.w), R * (1. + uPt.w), r);
  o0 = uQ0 * g; o1 = uQ1 * g; }`,
    /* une vitesse gardée (petite image signée), reposée sur la grille ; uR : cases de la grille par case gardée */
    poser: TETE + `uniform sampler2D uT; uniform vec2 uTT; uniform float uR, uEch, uCentre; out vec4 o;
void main(){ vec2 t = floor(gl_FragCoord.xy), pu = vec2(t.x, min(t.y, uN.y - 1.) + .5) / uR, pv = vec2(min(t.x, uN.x - 1.) + .5, t.y) / uR; pu.x += uCentre; pv.x += uCentre;
  o = vec4((texture(uT, pu / uTT).r * 2. - 1.) * uEch, (texture(uT, pv / uTT).g * 2. - 1.) * uEch, 0., 1.); }`,
    /* l'encre en 8 bits, à pleine finesse : quatre encres par image */
    tasser: TETE + CARTE + `uniform vec4 uM0, uM1, uZ0, uZ1; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ vec2 q = provenance(vUv * uN) / uN * uTC; vec4 b = net(uC1, q) * uM1 + uZ1;   // racine : les voiles pâles gardent leurs nuances ; la densité, signée, reste droite
  o0 = sqrt(max(net(uC0, q) * uM0, 0.)); o1 = vec4(sqrt(max(b.x, 0.)), b.yzw); }`,
    detasser: TETE + CARTE + `uniform sampler2D uT0, uT1; uniform vec2 uTT; uniform vec4 uM0, uM1, uZ0, uZ1; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ vec2 q = vUv * uTT; bool un = all(lessThan(abs(uTT - uTC), vec2(.5))); vec4 a = max(un ? texture(uT0, vUv) : cub(uT0, q, uTT), 0.), b = un ? texture(uT1, vUv) : cub(uT1, q, uTT); o0 = a * a * uM0; b.x = max(b.x, 0.); o1 = vec4(b.x * b.x, b.yzw - uZ1.yzw) * uM1; }`,
    /* une autre grille reprend le mouvement là où il en est (qualité changée, écran tourné) */
    reprise: TETE + VIT + `uniform vec2 uNb; out vec4 o;   // uN : ancienne grille, uNb : nouvelle
void main(){ vec2 t = floor(gl_FragCoord.xy), k = uNb / uN; vec2 pu = vec2(t.x, min(t.y, uNb.y - 1.) + .5), pv = vec2(min(t.x, uNb.x - 1.) + .5, t.y); o = vec4(vitesse(pu / k).x * k.x, vitesse(pv / k).y * k.y, 0., 1.); }`,
    recopier: TETE + `uniform sampler2D uT0, uT1; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ o0 = texture(uT0, vUv); o1 = texture(uT1, vUv); }`,
    filer: TETE + `uniform sampler2D uRat; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main(){ o0 = texture(uRat, vec2(vUv.y, .25)); o1 = texture(uRat, vec2(vUv.y, .75)); }`,
    /* vers l'écran : vitesse tournée, tourbillon, distance au solide */
    champs: TETE + VIT + `uniform sampler2D uW, uPhi; uniform vec4 uCadre, uAxes; uniform vec2 uMoy; out vec4 o;
void main(){ vec2 u = uCadre.xy + vUv * uCadre.zw; vec2 s = vec2(dot(uAxes.xy, u - .5), dot(uAxes.zw, u - .5)) + .5; vec2 p = s * uN;
  vec2 v = vitesse(p) - uMoy; o = vec4(v.x * uAxes.x + v.y * uAxes.z, v.x * uAxes.y + v.y * uAxes.w, texture(uW, (p + .5) / (uN + 1.)).x, texture(uPhi, s).x); }`,
  };

  const PAROI = 0, ENTREE = 1, SORTIE = 2, PERIO = 3;

  /* o : { n, m (cases, multiples de 32), encre: finesse de l'encre par case, bords: [gauche, droite, bas, haut],
           adherent (parois où le liquide colle), relire (pas entre deux relectures de l'encre), cycles } */
  function creer(C, o) {
    const gl = C.gl, n = o.n, m = o.m, fin = o.encre || 4, bords = o.bords || [0, 0, 0, 0], per = bords[0] === PERIO ? 1 : 0;
    const P = {}; const u0 = { uN: [n, m], uPer: per, uFC: o.carte || 1 };
    const prog = (k) => P[k] || (P[k] = C.programme(null, FS[k], 'fluide ' + k));
    const passe = (k, cible, u, op) => C.passe(prog(k), cible, Object.assign({}, u0, u), op);
    const f16 = (w, h, format, plus) => C.cible(w, h, Object.assign({ format, repete: !!per }, plus));
    const d16 = (w, h, format, plus) => C.double(w, h, Object.assign({ format, repete: false }, plus));

    /* deux textures d'encre dans un même tampon */
    const paires = [];
    function paire(w, h, repX) {
      const t0 = C.texture(w, h, { format: 'rgba16f' }), t1 = C.texture(w, h, { format: 'rgba16f' });
      if (repX) for (const t of [t0, t1]) { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); }
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t0.t, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t1.t, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const p = { f, w, h, t0, t1 }; paires.push(p); return p;
    }
    const jeter = (p) => { if (!p) return; C.liberer(p.t0); C.liberer(p.t1); gl.deleteFramebuffer(p.f); const i = paires.indexOf(p); if (i >= 0) paires.splice(i, 1); };
    const vider = (c, v) => { const l = c._type === 'double' ? [c.lire, c.ecrire] : [c]; for (const x of l) { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.clearColor(v || 0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };

    const vel = d16(n + 1, m + 1, 'rg16f'), base = f16(n + 1, m + 1, 'rg16f', { repete: false });
    const S = f16(n + 1, m + 1, 'rgba16f', { repete: false, filtre: 'proche' }), W = f16(n + 1, m + 1, 'r16f', { repete: false });
    const fc = o.carte || 1, D = C.double(n * fc, m * fc, { format: 'rg16f' });
    if (per) for (const x of [D.lire, D.ecrire]) { gl.bindTexture(gl.TEXTURE_2D, x.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); }
    const rho = f16(n, m, 'r16f', { filtre: 'proche', repete: false });
    const wE = n * fin, hE = m * fin;
    let ref = paire(wE, hE, per), autre = paire(wE, hE, per);
    const phi = f16(n * Math.min(fin, 3), m * Math.min(fin, 3), 'r16f', { repete: false });
    const rateau = C.texture(Math.max(256, hE), 2, { format: 'rgba16f' });
    const niveaux = [];
    for (let a = n, b = m; ; a >>= 1, b >>= 1) {
      niveaux.push({ n: a, m: b, A: f16(a + 1, b + 1, 'rgba16f', { filtre: 'proche', repete: false }), P: C.double(a, b, { format: 'r32f', filtre: 'proche' }), B: C.cible(a, b, { format: 'r32f', filtre: 'proche' }) });
      if ((a & 1) || (b & 1) || Math.min(a, b) <= 4) break;
    }
    const tmpA = niveaux.map((L) => f16(L.n + 1, L.m + 1, 'rgba16f', { filtre: 'proche', repete: false }));
    for (const c of [vel, base, D, rho, ...niveaux.map((L) => L.P)]) vider(c);

    const F = {
      n, m, fin, C, bords, wE, hE,
      nu: 0.1, frein: 0, gravite: [0, 0], entree: 0, relire: o.relire || 10, cycles: o.cycles || 1, garde: 1, gardeD: 1, xRateau: 0,
      vmax: 900, fond: 4, jacobien: 1, fane: 0, voile: 0, voileTemps: 0.3, voileFin: 2, temps: 0, pasFaits: 0, formes: [], murs: [], polys: [], rayonMur: 1.6, doigts: [], pese: false,
      get vitesse() { return vel.lire; }, get tourbillon() { return W; }, get phi() { return phi; }, get carte() { return D.lire; }, get reference() { return ref; }, get rho() { return rho; }
    };
    let depuis = 0, solidesSales = true;

    /* solides : liste de formes { genre: 'cylindre'|'galet'|'plaque'|'aile', x, y, taille, angle, minceur, vx, vy } ; murs : [[x,y,x,y]…] */
    const GENRES = { cylindre: 0, galet: 1, plaque: 2, aile: 3 };
    function uniformesFormes() {
      const a = new Float32Array(48), b = new Float32Array(48);
      F.formes.slice(0, 12).forEach((q, i) => { a.set([q.x, q.y, q.taille, q.angle || 0], i * 4); b.set([GENRES[q.genre] || 0, q.minceur == null ? 0.12 : q.minceur, q.vx || 0, q.vy || 0], i * 4); });
      return { uNF: Math.min(12, F.formes.length), uF: a, uG: b };
    }
    const entree = () => [F.entree, F.ecart || 0, F.limite == null ? 0.5 : F.limite, F.epaisseur || 1];
    /* l'entrée seule a changé (frémissement de la frontière) : une passe, sans refaire la pression */
    F.entrer = function () { if (solidesSales) return; passe('faces', S, Object.assign({ uPhi: phi, uEntree: entree() }, uniformesFormes())); };
    function poserSolides() {
      solidesSales = false;
      const uf = uniformesFormes();
      passe('phi', phi, uf);
      for (let i = 0; i < F.murs.length; i += 48) {
        const lot = F.murs.slice(i, i + 48), a = new Float32Array(192); lot.forEach((s, k) => a.set(s, k * 4));
        C.versCible(phi); gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.blendFunc(gl.ONE, gl.ONE);
        C.utiliser(prog('capsules'), Object.assign({}, u0, { uS: a, uNS: lot.length, uR: F.rayonMur })); C.plein();
        gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
      }
      for (const q of F.polys) {
        const a = new Float32Array(128), k = Math.min(64, q.length); for (let i = 0; i < k; i++) a.set(q[Math.floor(i * q.length / k)], i * 2);
        C.versCible(phi); gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.blendFunc(gl.ONE, gl.ONE); C.utiliser(prog('polygone'), Object.assign({}, u0, { uPts: a, uNP: k })); C.plein(); gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);
      }
      passe('faces', S, Object.assign({ uPhi: phi, uEntree: entree() }, uf));
      for (let k = 0; k < niveaux.length; k++) {
        const L = niveaux[k], u = { uN: [L.n, L.m] };
        if (k) passe('grossir', tmpA[k], Object.assign({ uA: tmpA[k - 1] }, u));
        else { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tmpA[0].f); gl.blitFramebuffer(0, 0, n + 1, m + 1, 0, 0, n + 1, m + 1, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
        passe('somme', L.A, Object.assign({ uA: tmpA[k] }, u));
      }
    }
    prog('faces'); 
    // les bords sont un ivec4 : uniforme posé une fois pour toutes
    gl.useProgram(P.faces.p); gl.uniform4i(P.faces.u.uBords, bords[0], bords[1], bords[2], bords[3]);

    function lisser(L, fois, zero, sor) {
      const u = { uN: [L.n, L.m], uB0: L.B, uA: L.A, uSor: sor || 1 };
      for (let i = 0; i < fois; i++) for (let c = 0; c < 2; c++) { u.uP = L.P; u.uC = c; u.uZero = zero && !i && !c ? 1 : 0; passe('lisse', L.P, u); }
    }
    function cycle(k) {
      const L = niveaux[k];
      if (k === niveaux.length - 1) { lisser(L, F.fond, k > 0, 1.5); return; }   // petite grille du fond : surrelaxation
      lisser(L, 1, k > 0);
      const G = niveaux[k + 1];
      passe('residu', G.B, { uN: [L.n, L.m], uP: L.P, uB0: L.B, uA: L.A });
      cycle(k + 1);
      passe('monte', L.P, { uN: [L.n, L.m], uP: L.P, uQ: G.P, uA: L.A, uAg: G.A });
      lisser(L, 1);
    }
    F.projeter = function (fois, dt) {
      const g = F.pese && dt ? [F.gravite[0] * dt, F.gravite[1] * dt] : [0, 0];
      passe('div', niveaux[0].B, { uVel: vel, uS: S, uRho: rho, uG0: g });
      for (let i = 0; i < (fois || F.cycles); i++) cycle(0);
      passe('gradient', vel, { uVel: vel, uS: S, uP: niveaux[0].P, uRho: rho, uG0: g, uMax: F.vmax });
    };

    const uEncre = () => ({ uD: D, uC0: ref.t0, uC1: ref.t1, uTC: [wE, hE] });
    F.relireEncre = function () {
      if (solidesSales) poserSolides();
      passe('encre', autre, Object.assign(uEncre(), { uPhi: phi, uRat: rateau, uCadre: [0, 0, 1, 1], uAxes: [1, 0, 0, 1], uRef: 1, uSur: 0, uAv: 0, uJac: F.jacobien, uVide: F.plein ? 999 : 1.2, uXr: F.xRateau, uGarde: F.garde, uGardeD: F.gardeD }));
      const x = ref; ref = autre; autre = x; vider(D); depuis = 0; F.garde = F.gardeD = 1;
      if (!ferme || F.plein) return;   // (deux cuves dans une grille : rien à rendre de l'une à l'autre)
      /* cuve fermée : l'encre n'a nulle part où aller. Une fois par seconde, on pèse et on rend l'écart de calcul (quelques pour mille) */
      if (F.fane > 0) { const f = Math.exp(-(F.temps - vu) / F.fane); F.garde *= f; F.gardeD *= f; du *= f; dd *= f; } vu = F.temps;
      if (F.temps - pesee < 1 && F.temps >= pesee) return; pesee = F.temps;
      const q = F.peser(), borne = (a, b) => (Math.abs(b) > 1 && a * b > 0 ? Math.min(1.04, Math.max(0.96, a / b)) : 1);
      if (verse) { du = q[0] * F.garde; dd = q[1] * F.gardeD; verse = false; } else { F.garde *= borne(du, q[0] * F.garde); F.gardeD *= borne(dd, q[1] * F.gardeD); }
    };
    const ferme = bords.every((b) => b === PAROI || b === PERIO); let du = 0, dd = 0, verse = true, pesee = 0, vu = 0, Kb = null;
    F.peser = function () {
      if (!Kb) Kb = C.cible(Math.floor(wE / 16), Math.floor(hE / 16), { format: 'rgba16f', filtre: 'proche' });
      passe('blocs', Kb, { uE0: ref.t0, uE1: ref.t1 }); const d = C.lire(Kb); const k = 256 / (fin * fin); let s = 0, t = 0; for (let i = 0; i < d.length; i += 4) { s += d[i]; t += d[i + 1]; } return [s * k, t * k];
    };

    F.solides = function () { solidesSales = true; }; F.paire = paire; F.jeterPaire = jeter;
    F.pas = function (dt) {
      if (C.perdu) return;
      if (solidesSales) poserSolides();
      const u = { uVel: vel, uS: S, uDt: dt };
      passe('carte', D, Object.assign({ uD: D, uEn: bords[0] === ENTREE ? 1 : 0 }, u));
      // la densité est lue APRÈS le déplacement de l'encre : l'aller-retour poids-mouvement reste stable (ondes internes)
      if (F.pese) passe('densite', rho, Object.assign(uEncre(), { uRef4: F.strates || [0, 0.5, 1, 0] }));
      passe('avance', vel, u);
      const da = new Float32Array(40), db = new Float32Array(40), nd = Math.min(10, F.doigts.length);
      for (let i = 0; i < nd; i++) { const q = F.doigts[i]; da.set([q.x0, q.y0, q.x1, q.y1], i * 4); db.set([q.vx, q.vy, q.r, q.k == null ? 0.6 : q.k], i * 4); }
      const al = F.nu * dt, faible = al < 0.2, adh = o.adherent ? -1 : 1;
      passe('forces', vel, { uVel: vel, uS: S, uDt: dt, uEntree: entree(), uEponge: F.eponge || [1, 0, 0], uNu: faible ? F.nu : 0, uFrein: F.frein, uAdh: adh, uND: nd, uDa: da, uDb: db });
      if (!faible) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, vel.lire.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, base.f); gl.blitFramebuffer(0, 0, n + 1, m + 1, 0, 0, n + 1, m + 1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        const t = Math.min(16, 4 + Math.ceil(al * 4));
        for (let i = 0; i < t; i++) passe('visqueux', vel, { uX: vel, uB0: base, uS: S, uAl: al, uAdh: adh });
      }
      F.projeter(0, dt);
      F.doigts.length = 0;
      F.temps += dt; F.pasFaits++;
      if (++depuis >= F.relire) F.relireEncre();
    };

    /* verser : x, y, r en cases ; q = [fluo, rhod, sépia, bleu, permanganate, densité, libre, libre] ; flou 0..1 ; galbe : irrégularité */
    F.verser = function (x, y, r, q, flou, galbe, graine) {
      if (depuis > 5 && r > 4) F.relireEncre();
      const s = graine || 0; verse = true;
      // la matière qui est ici maintenant était ailleurs à la dernière relecture : on dépose là-bas
      C.versCible(ref); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      C.utiliser(prog('goutte'), Object.assign({}, u0, { uD: D, uPt: [x, y, r, Math.min(0.95, Math.max(0.02, flou == null ? 0.25 : flou))], uQ0: [q[0], q[1], q[2], q[3]], uQ1: [q[4] || 0, q[5] || 0, q[6] || 0, q[7] || 0], uForme: [galbe || 0, s * 1.7, s * 3.1, s * 5.3] }));
      C.plein(); gl.disable(gl.BLEND);
    };
    /* râteau : fonction t (0..1 en travers) → [8 concentrations] ; tenu en amont de xRateau */
    F.poserRateau = function (f) {
      const w = rateau.w, a = new Float32Array(w * 8);
      for (let i = 0; i < w; i++) { const v = f((i + .5) / w); a.set(v.slice(0, 4), i * 4); a.set([v[4] || 0, v[5] || 0, v[6] || 0, v[7] || 0], (w + i) * 4); }
      C.envoyer(rateau, a);
    };
    /* départ calculé : deux morceaux de GLSL, vec2 vit(vec2 s) (cases/s, s en 0..1) et void enc(vec2 s, out vec4 a, out vec4 b) */
    F.partir = function (glslVit, glslEnc, u) {
      const cle = 'dep' + (glslVit || '') + (glslEnc || '');
      const h = GLSL_BRUIT + 'uniform float uGr; uniform vec4 uK0, uK1;\n';
      if (glslVit) {
        const k = 'v' + cle; if (!P[k]) P[k] = C.programme(null, TETE + h + glslVit + 'out vec4 o; void main(){ vec2 t = floor(gl_FragCoord.xy); vec2 pu = vec2(t.x, min(t.y, uN.y - 1.) + .5), pv = vec2(uPer > .5 ? t.x + .5 : min(t.x, uN.x - 1.) + .5, t.y); o = vec4(vit(pu / uN).x, vit(pv / uN).y, 0., 1.); }', 'départ vitesse');
        C.passe(P[k], vel, Object.assign({}, u0, u));
        for (const L of niveaux) vider(L.P);
        if (solidesSales) poserSolides();
        F.projeter(6);
      }
      if (glslEnc) {
        const k = 'e' + cle; if (!P[k]) P[k] = C.programme(null, TETE + h + glslEnc + 'layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; void main(){ enc(vUv, o0, o1); }', 'départ encre');
        C.passe(P[k], ref, Object.assign({}, u0, u)); vider(D); depuis = 0; verse = true;
      }
    };
    /* k : { l, h, max, v: Uint8Array(l*h*2) } vitesses au centre des cases gardées, en part de `echelle` */
    F.poserVitesse = function (k, echelle, centre) {
      const a = new Uint8Array(k.l * k.h * 4); for (let i = 0; i < k.l * k.h; i++) { a[i * 4] = k.v[i * 2]; a[i * 4 + 1] = k.v[i * 2 + 1]; a[i * 4 + 3] = 255; }
      const T = C.texture(k.l, k.h, { donnees: a });
      if (solidesSales) poserSolides();
      passe('poser', vel, { uT: T, uTT: [k.l, k.h], uR: m / k.h, uEch: k.max * echelle, uCentre: centre || 0 }); C.liberer(T);
      for (const L of niveaux) vider(L.P);
      passe('forces', vel, { uVel: vel, uS: S, uEponge: [1, 0, 0], uDt: 0, uNu: 0, uFrein: 0, uAdh: 1, uND: 0 });
      F.projeter(5);
    };
    F.garderVitesse = function (r, echelle) {   // moyenne r × r, 8 bits
      const V = C.lire(vel.lire), l = n / r, h = m / r, W1 = n + 1, x = new Float32Array(l * h * 2); let max = 1e-6;
      for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) { let a = 0, b = 0;
        for (let q = 0; q < r; q++) for (let p = 0; p < r; p++) { const c = ((j * r + q) * W1 + i * r + p) * 4; a += .5 * (V[c] + V[c + 4]); b += .5 * (V[c + 1] + V[c + W1 * 4 + 1]); }
        a /= r * r * echelle; b /= r * r * echelle; x[(j * l + i) * 2] = a; x[(j * l + i) * 2 + 1] = b; max = Math.max(max, Math.abs(a), Math.abs(b)); }
      const v = new Uint8Array(l * h * 2); for (let i = 0; i < v.length; i++) v[i] = Math.round((x[i] / max * .5 + .5) * 255);
      return { l, h, max, v };
    };
    /* l'encre en petit : [A, B] deux tableaux RGBA (y vers le haut), et retour */
    F.garderEncre = function (l) {
      const h = Math.max(8, Math.round(l * m / n)), K = paire(l, h), A = new Float32Array(l * h * 4), B = new Float32Array(l * h * 4);
      passe('encre', K, Object.assign(uEncre(), { uPhi: phi, uRat: rateau, uCadre: [0, 0, 1, 1], uAxes: [1, 0, 0, 1], uRef: 0, uXr: -1, uGarde: 1, uGardeD: 1, uAv: 0, uJac: 0, uVide: F.plein ? 999 : 1.2, uCoupe: F.coupe || [0, 0], uSur: wE / l > 1.35 ? 1 : 0 }));
      gl.bindFramebuffer(gl.FRAMEBUFFER, K.f); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, l, h, gl.RGBA, gl.FLOAT, A); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, l, h, gl.RGBA, gl.FLOAT, B);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); jeter(K); return { l, h, A, B };
    };
    const mesurer = () => { const g = F.garderEncre(192), M = new Float32Array(8), m = new Float32Array(8); for (let c = 0; c < 8; c++) { const T = c < 4 ? g.A : g.B; for (let i = c % 4; i < T.length; i += 4) { if (T[i] > M[c]) M[c] = T[i]; if (T[i] < m[c]) m[c] = T[i]; } } return { M, m }; };
    F.serrerEncre = function (place) {
      const { M, m: b } = mesurer(), bornes = [], ku = [], zu = [];
      for (let c = 0; c < 8; c++) { const vif = c < 6 && (M[c] > 0.004 || b[c] < -0.004), h = vif ? M[c] * 1.18 + 0.02 : 1, l = c === 5 && b[c] < -0.004 ? b[c] * 1.18 - 0.02 : 0, zero = Math.round(-l / (h - l) * 255), e = (h - l); if (vif) bornes.push({ c, e: +e.toFixed(4), z: zero }); ku.push(1 / e); zu.push(vif ? zero / 255 : 0); }
      const f8 = [0, 1].map(() => C.texture(wE, hE)), K = { f: gl.createFramebuffer(), w: wE, h: hE }; gl.bindFramebuffer(gl.FRAMEBUFFER, K.f); f8.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t.t, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      passe('tasser', K, Object.assign(uEncre(), { uM0: ku.slice(0, 4), uM1: ku.slice(4), uZ0: zu.slice(0, 4), uZ1: zu.slice(4) }));
      const lots = [0, 1].map((i) => { if (!bornes.some((q) => (q.c >> 2) === i)) return null; const v = new Uint8Array(wE * hE * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, K.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.pixelStorei(gl.PACK_ALIGNMENT, 1); gl.readPixels(0, 0, wE, hE, gl.RGBA, gl.UNSIGNED_BYTE, v); return v; });
      gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(K.f); f8.forEach((t) => C.liberer(t));
      const plans = bornes.map((q) => ({ v: lots[q.c >> 2], d: q.c & 3, s: 4, zero: q.z })); let pas = 3, o = null;
      for (let k = 0; k < 5; k++) { const p = SI.serrer(plans, wE, hE, pas, 5).length * 5 * 0.97; if (p <= place) break; pas = Math.min(60, Math.ceil(pas * Math.max(1.15, Math.pow(p / place, 1.25)))); }
      while ((o = SI.serrer(plans, wE, hE, pas)).length > place * 1.08 && pas < 60) pas = Math.ceil(pas * 1.3);
      return { l: wE, h: hE, pas, bornes, o };
    };
    F.desserrerEncre = function (e) {
      const pl = SI.desserrer(e.o, e.l, e.h, e.bornes.map((q) => q.z), e.pas), N4 = e.l * e.h * 4, lots = [null, null], ku = new Array(8).fill(0), zu = new Array(8).fill(0);
      e.bornes.forEach((q, i) => { const L = lots[q.c >> 2] || (lots[q.c >> 2] = new Uint8Array(N4)), v = pl[i]; for (let k = q.c & 3, j = 0; k < N4; k += 4, j++) L[k] = v[j]; ku[q.c] = q.e; zu[q.c] = q.z / 255; });
      const t = lots.map((v) => (v ? C.texture(e.l, e.h, { donnees: v }) : C.texture(1, 1, { donnees: new Uint8Array(4) })));
      verse = true; passe('detasser', ref, Object.assign(uEncre(), { uC0: autre.t0, uC1: autre.t1, uT0: t[0], uT1: t[1], uTT: [e.l, e.h], uM0: ku.slice(0, 4), uM1: ku.slice(4), uZ0: zu.slice(0, 4), uZ1: zu.slice(4) })); t.forEach((x) => C.liberer(x)); vider(D); depuis = 0;
    };
    F.reprendre = function (A) {   // A : solveur d'une autre taille, encore vivant ; les formes sont remises à l'échelle par l'appelant
      if (solidesSales) poserSolides();
      passe('reprise', vel, { uN: [A.n, A.m], uNb: [n, m], uVel: A.vitesse }); for (const L of niveaux) vider(L.P);
      A.relireEncre(); verse = true; passe('recopier', ref, { uT0: A.reference.t0, uT1: A.reference.t1 }); vider(D); depuis = 0; F.temps = A.temps; F.pasFaits = A.pasFaits; vu = pesee = F.temps;
      F.projeter(4);
    };
    F.poserEncre = function (e) {
      const a = C.texture(e.l, e.h, { format: 'rgba16f', donnees: e.A }), b = C.texture(e.l, e.h, { format: 'rgba16f', donnees: e.B });
      verse = true; passe('recopier', ref, { uT0: a, uT1: b }); C.liberer(a); C.liberer(b); vider(D); depuis = 0;
    };
    /* quantité d'encre dans la cuve (par canal), en cases pleines */
    F.bilan = function () { const e = F.garderEncre(wE), s = new Float64Array(8), k = 1 / (fin * fin); for (let i = 0; i < e.A.length; i += 4) for (let c = 0; c < 4; c++) { s[c] += e.A[i + c] * k; s[c + 4] += e.B[i + c] * k; } return [...s]; };
    F.filer = function () { passe('filer', ref, { uRat: rateau }); vider(D); depuis = 0; };
    F.vider = function () { vider(vel); vider(D); vider(ref); vider(autre); for (const L of niveaux) vider(L.P); depuis = 0; F.temps = 0; F.pasFaits = 0; verse = true; pesee = 0; vu = 0; solidesSales = true; };

    /* image tournée et cadrée de l'encre et des champs ; axes : [a, b, c, d] : (s, t) cuve = matrice × (uv écran - ½) + ½ */
    let ecran = null, champs = null, voile = null, va = null, vb = null;
    F.montrer = function (w, h, cadre, axes, avance) {
      if (!ecran || ecran.w !== w || ecran.h !== h) { jeter(ecran); ecran = paire(w, h); }
      if (solidesSales) poserSolides();
      passe('encre', ecran, Object.assign(uEncre(), { uPhi: phi, uRat: rateau, uCadre: cadre || [0, 0, 1, 1], uAxes: axes || [1, 0, 0, 1], uRef: 0, uXr: -1, uGarde: 1, uVel: vel, uAv: avance || 0, uCoupe: F.coupe || [0, 0], uSur: (cadre ? Math.max(cadre[2], cadre[3]) : 1) * Math.max(wE, hE) / Math.max(w, h) > 1.35 ? 1 : 0 }));
      if (F.voile > 0) {
        const w2 = Math.ceil(w / F.voileFin), h2 = Math.ceil(h / F.voileFin);
        if (!voile || voile.w !== w || voile.h !== h || va.w !== w2) { jeter(voile); jeter(va); jeter(vb); voile = paire(w, h); va = paire(w2, h2); vb = paire(w2, h2); }
        // deux passes : 4 petits pas, puis 7 grands ; 28 tranches sans marches visibles
        const uv = { uVel: vel, uCadre: cadre || [0, 0, 1, 1], uAxes: axes || [1, 0, 0, 1] }, T = F.voileTemps / 28;
        let src = ecran;
        if (uv.uCadre[2] < 0.5) { passe('profondeur', vb, Object.assign({ uE0: ecran.t0, uE1: ecran.t1, uPasT: T / 4, uK: 4 }, uv)); src = vb; }   // à la loupe, un cran plus fin
        passe('profondeur', va, Object.assign({ uE0: src.t0, uE1: src.t1, uPasT: T, uK: 4 }, uv));
        passe('profondeur', vb, Object.assign({ uE0: va.t0, uE1: va.t1, uPasT: T * 4, uK: 7 }, uv));
        passe('accord', voile, { uE0: ecran.t0, uE1: ecran.t1, uV0: vb.t0, uV1: vb.t1, uPart: F.voile });
        return voile;
      }
      return ecran;
    };
    F.montrerChamps = function (w, h, cadre, axes, moyenne) {
      if (!champs || champs.w !== w || champs.h !== h) { if (champs) C.liberer(champs); champs = C.cible(w, h, { format: 'rgba16f' }); }
      if (solidesSales) poserSolides();
      passe('tourbillon', W, { uVel: vel, uS: S });
      passe('champs', champs, { uVel: vel, uW: W, uPhi: phi, uMoy: moyenne || [0, 0], uCadre: cadre || [0, 0, 1, 1], uAxes: axes || [1, 0, 0, 1] });
      return champs;
    };

    /* lectures (essais, sonde, états) */
    F.lireVitesse = () => C.lire(vel.lire);
    F.sonde = function (x, y) {   // vitesse locale en cases/s (lecture d'un point, à espacer)
      const a = C.lire(vel.lire, Math.max(0, Math.min(n, Math.round(x))), Math.max(0, Math.min(m - 1, Math.floor(y))), 1, 1), b = C.lire(vel.lire, Math.max(0, Math.min(n - 1, Math.floor(x))), Math.max(0, Math.min(m, Math.round(y))), 1, 1);
      return [a[0], b[1]];
    };
    /* en un point : [u, v, vorticité] (une seule petite lecture, 4 × 4) */
    F.sonder = function (x, y) {
      const i = Math.max(1, Math.min(n - 3, Math.floor(x))), j = Math.max(1, Math.min(m - 3, Math.floor(y))), V = C.lire(vel.lire, i - 1, j - 1, 4, 4), u = (a, b) => V[((b + 1) * 4 + a + 1) * 4], w = (a, b) => V[((b + 1) * 4 + a + 1) * 4 + 1];
      const fx = Math.min(1, Math.max(0, x - i)), fy = Math.min(1, Math.max(0, y - j));
      return [(u(0, 0) * (1 - fx) + u(1, 0) * fx), (w(0, 0) * (1 - fy) + w(0, 1) * fy), .5 * (w(1, 0) - w(-1, 0) + w(1, 1) - w(-1, 1)) * .5 - .25 * (u(0, 1) - u(0, -1) + u(1, 1) - u(1, -1))];
    };
    F.residu = function () {   // plus grande divergence et vitesse maximale, pour les essais
      passe('div', niveaux[0].B, { uVel: vel, uS: S, uRho: rho, uG0: [0, 0] });
      const d = C.lire(niveaux[0].B), v = C.lire(vel.lire), k = d.length / (n * m), A = C.lire(niveaux[0].A), r = { max: 0, moy: 0, vmax: 0 };
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { if (A[(j * (n + 1) + i) * 4 + 2] < 1e-3) continue; const e = Math.abs(d[(j * n + i) * k]); r.max = Math.max(r.max, e); r.moy += e / (n * m); }
      for (let i = 0; i < v.length; i++) if (i % (v.length / ((n + 1) * (m + 1))) < 2) r.vmax = Math.max(r.vmax, Math.abs(v[i]));
      return r;
    };
    F.detruire = function () {
      paires.slice().forEach(jeter);
      for (const c of [vel, base, S, W, D, rho, phi, rateau, champs, Kb, ...tmpA]) if (c) C.liberer(c);
      for (const L of niveaux) { C.liberer(L.A); C.liberer(L.P); C.liberer(L.B); }
      for (const k in P) if (P[k]) C.liberer(P[k]);
    };
    return F;
  }
  const GLSL_BRUIT = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vb(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
`;
  const programmes = () => Object.keys(FS).map((k) => [null, FS[k], 'fluide ' + k]);
  SI.fluide = { programmes, creer, PAROI, ENTREE, SORTIE, PERIO, GLSL_BRUIT, FORMES };
})(window.SI);

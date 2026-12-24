/* Le Graveur à deux mains — matières et lumière (GV.matieres).
   Un seul nuanceur pour tout l'atelier : noyer verni (bois + vernis brillant), laiton poli ou brossé (reflet étiré dans le
   sens du tour), acier, papier, plancher, mur. La lumière : un soleil bas qui entre par une fenêtre à petits bois (gabarit
   calculé), la pièce entière cuite dans un cube de reflets, une ombre du ciel floue pour le dessous des choses.
   Pièce, reflets et gabarit sont des formules ; les photos de matières viennent de images/mt-*.webp (repli : teintes unies). */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});

  /* ── les matières : teinte, couche de texture (−1 : aucune), taille du motif en mm, métal, rugosité, vernis, étirement ── */
  const M = {
    noyer:   { t: [.80, .86, .80], c: 0, e: 330, m: 0, r: .62, v: .9, a: 0 },
    ronce:   { t: [.50, .52, .47], c: 7, e: 330, m: 0, r: .62, v: .9, a: 0 },
    laiton:  { t: [.95, .70, .335], c: 1, e: 150, m: 1, r: .17, v: 0, a: .35 },
    brosse:  { t: [.80, .555, .25], c: 1, e: 90, m: 1, r: .42, v: 0, a: .7 },
    gradue:  { t: [.60, .60, .61], c: 3, e: 120, m: 1, r: .28, v: 0, a: .4 },
    acier:   { t: [.60, .60, .61], c: 3, e: 120, m: 1, r: .26, v: 0, a: .5 },
    feuille: { t: [1, 1, 1], c: 4, e: 160, m: 0, r: .85, v: 0, a: 0 },
    parquet: { t: [.33, .29, .25], c: 2, e: 900, m: 0, r: .6, v: 0, a: 0 },
    mur:     { t: [1, 1, 1], c: -1, e: 1, m: 0, r: .95, v: 0, a: 0 },
    noir:    { t: [.010, .008, .006], c: -1, e: 1, m: 0, r: .9, v: 0, a: 0 },
    ebene:   { t: [.022, .017, .014], c: -1, e: 1, m: 0, r: .4, v: .9, a: 0 },
    tranche: { t: [.80, .74, .60], c: -1, e: 1, m: 0, r: .9, v: 0, a: 0 },
    gravure: { t: [.92, .90, .84], c: 5, e: 1, m: 0, r: .5, v: .5, a: 0 },
    verre:   { t: [.035, .050, .034], c: -1, e: 1, m: 0, r: .3, v: 1, a: 0 },
    toile:   { t: [.075, .026, .020], c: -1, e: 1, m: 0, r: .8, v: .1, a: 0 },
    lampe:   { t: [1, .62, .26], c: -1, e: 1, m: 0, r: .5, v: .6, a: 0 },
    corde:   { t: [.50, .37, .21], c: -1, e: 1, m: 0, r: .85, v: 0, a: 0 },
    cuir:    { t: [.10, .036, .018], c: -1, e: 1, m: 0, r: .6, v: .12, a: 0 },
    vieux:   { t: [.62, .43, .20], c: 1, e: 110, m: 1, r: .42, v: 0, a: .3 },
  };
  const NOMS = Object.keys(M); NOMS.forEach((n, i) => { M[n].i = i; });
  const COUCHES = ['mt-noyer', 'mt-laiton', 'mt-chene', 'mt-acier', 'mt-grain-papier', null, 'mt-enduit', 'mt-ronce'];
  const REPLI = [[96, 48, 26], [176, 146, 84], [150, 104, 56], [140, 140, 140], [236, 226, 204], [226, 214, 188], [66, 98, 80], [140, 74, 30]];

  const LAMPE = [905, 1545, 345];                                          // la lampe à huile, sur l'étagère
  // direction vers le soleil (monde : x droite, y fond, z haut) : fenêtre au fond à gauche, soleil bas
  const n3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const SOLEIL = n3([-.76, .40, .47]);
  const cx = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const SU = n3(cx([0, 0, 1], SOLEIL)), SV = cx(SOLEIL, SU);
  const v3 = (v) => `vec3(${v.map((x) => x.toFixed(6)).join(',')})`;

  const GLSL_PIECE = `
const vec3 SOLEIL = ${v3(SOLEIL)}, SU = ${v3(SU)}, SV = ${v3(SV)};
// une source rectangulaire vue dans la direction d, floue de s
float volet(float x, float a, float s){ return smoothstep(-s, s, x + a) * smoothstep(-s, s, a - x); }
float cadre(vec3 d, vec3 n, vec3 u, vec3 v, vec2 t, float s){ float k = dot(d, n); if (k < .02) return 0.; vec2 p = vec2(dot(d, u), dot(d, v)) / k; return volet(p.x, t.x, s) * volet(p.y, t.y, s) * t.x * t.y / ((t.x + s * .7) * (t.y + s * .7)); }
// la pièce, vue du centre de la table, déjà floue pour une rugosité r
vec3 piece(vec3 d, float r){
  float s = .012 + r * r * 1.3;
  float haut = smoothstep(-.35 - r * .5, .35 + r * .5, d.z);
  vec3 c = mix(vec3(.050, .026, .013), vec3(.115, .086, .060), haut);
  c += vec3(.10, .062, .032) * exp(-6. * d.z * d.z / (1. + 6. * r)) * .5;
  // la grande fenêtre, au fond à gauche : ciel doré en haut, plus chaud vers l'horizon
  vec3 n = normalize(vec3(-.80, .52, .30)), u = normalize(cross(vec3(0., 0., 1.), n)), v = cross(n, u);
  float f = cadre(d, n, u, v, vec2(.42, .62), s); float k = max(.02, dot(d, n)); vec2 p = vec2(dot(d, u), dot(d, v)) / k;
  if (f > .001){ float bois = 1.; float e = s * .8 + .004;
    float q = min(abs(p.x - .14), abs(p.x + .14)), w = min(min(abs(p.y), abs(p.y - .31)), abs(p.y + .31));
    bois = mix(smoothstep(.012 - e, .012 + e, q) * smoothstep(.012 - e, .012 + e, w), .9, smoothstep(.05, .35, s));
    c += f * bois * mix(vec3(9.5, 5.2, 2.2), vec3(7.6, 6.5, 5.0), smoothstep(-.5, .6, p.y)); }
  // une autre fenêtre, à droite, dans l'ombre : ciel bleuté et pâle
  n = normalize(vec3(.92, -.20, .24)); u = normalize(cross(vec3(0., 0., 1.), n)); v = cross(n, u);
  c += cadre(d, n, u, v, vec2(.24, .42), s) * vec3(.95, 1.10, 1.30) * 1.15;
  // derrière celui qui regarde : le mur que le soleil finit par toucher
  n = normalize(vec3(.45, -.86, .10)); u = normalize(cross(vec3(0., 0., 1.), n)); v = cross(n, u);
  c += cadre(d, n, u, v, vec2(.60, .34), s + .10) * vec3(1.7, 1.0, .48);
  // une lampe à huile sur l'établi
  c += vec3(1., .52, .17) * 5. * exp(-(1. - dot(d, normalize(vec3(.48, .82, .19)))) / (.0009 + r * r * .20)) * .012 / (.0025 + r * r * .20);
  return c;
}`;

  const GLSL_GABARIT = `
// le soleil à travers les petits bois : 1 dans un carreau, 0 derrière un montant ; flou selon la distance à la fenêtre
float gabarit(vec3 p){
  vec2 q = vec2(dot(p, SU), dot(p, SV)) - uFenetre; float f = 16. + max(0., dot(p, -SOLEIL) + 200.) * .016;
  vec2 c = vec2(370., 440.), g = q / c + vec2(.5, 0.), i = floor(g), r = (abs(fract(g) - .5) * -1. + .5) * c;   // distance au montant le plus proche
  float m = smoothstep(17. - f, 17. + f, r.x) * smoothstep(17. - f, 17. + f, r.y);
  float bord = volet(q.x, c.x * 1.5 - 1., f + 12.) ; bord *= volet(q.y + c.y * .5, c.y * 2.5 - 1., f + 12.);
  return m * bord;
}`;

  // disque de Vogel, tiré une fois pour toutes ; une seule rotation par pixel
  const vogel = (n) => `vec2[${n}](` + Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + .5) / n), a = i * 2.39996323; return `vec2(${(r * Math.cos(a)).toFixed(4)},${(r * Math.sin(a)).toFixed(4)})`; }).join(',') + ')';
  const GLSL_OMBRE = `
const vec2 V5[5] = ${vogel(5)}; const vec2 V12[12] = ${vogel(12)};
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float doux(sampler2DShadow m, vec4 q, float t, int n, mat2 R){ if (any(greaterThan(abs(q.xy), vec2(.99))) || q.z > 1.) return 1.;
  vec3 s = q.xyz * .5 + .5; float o = 0.;
  if (n > 5){ for (int i = 0; i < 12; i++) o += texture(m, vec3(s.xy + R * V12[i] * t, s.z - .0004)); return o / 12.; }
  for (int i = 0; i < 5; i++) o += texture(m, vec3(s.xy + R * V5[i] * t, s.z - .0004)); return o * .2; }
mat2 tourne(){ float a = ign(gl_FragCoord.xy) * 6.2832, c = cos(a), s = sin(a); return mat2(c, s, -s, c); }`;

  const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aT; layout(location=3) in vec4 aU; // uv, matière, creux
uniform mat4 uM, uVP; out vec3 vP, vN, vT, vL; out vec2 vU; flat out int vMat; out float vC;
void main(){ vec4 p = uM * vec4(aP, 1.); vP = p.xyz; vL = aP; vN = mat3(uM) * aN; vT = mat3(uM) * aT; vU = aU.xy; vMat = int(aU.z + .5); vC = aU.w; gl_Position = uVP * p; }`;

  const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; precision highp sampler2DArray;
in vec3 vP, vN, vT, vL; in vec2 vU; flat in int vMat; in float vC; out vec4 sortie;
uniform vec3 uOeil; uniform float uT, uDemi, uSurbrillance; uniform vec2 uFenetre, uPixel; uniform vec3 uTouche;
uniform vec4 uTeinte[${NOMS.length}], uNature[${NOMS.length}], uPlus[${NOMS.length}];   // teinte + couche ; métal, rugosité, vernis, étirement ; motif
uniform int uMode, uPrises;   // 0 : tout sauf le soleil ; 1 : le soleil seul (ombre des pièces fixes) ; 2 : tout
uniform sampler2DArray uMat; uniform samplerCube uPiece; uniform sampler2DShadow uOmbre, uOmbreV; uniform sampler2D uCiel, uFeuille;
uniform mat4 uVPOmbre, uVPOmbreV, uVPCiel; uniform float uTexOmbre, uFlou, uFlouV, uSouffle; const vec3 LAMPE = ${v3(LAMPE)};
const float PI = 3.14159265;
${GLSL_PIECE}
${GLSL_GABARIT}
${GLSL_OMBRE}
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vb(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float ombre(vec3 p, vec3 n){ // pièces fixes, puis pièces mobiles
  vec4 q = vec4(p + n * (uTexOmbre * 1.6), 1.); mat2 R = tourne(); float o = doux(uOmbre, uVPOmbre * q, uFlou, uPrises, R);
  if (uMode == 2 && o > .004) o *= doux(uOmbreV, uVPOmbreV * q, uFlouV, 5, R); return o; }
// le ciel vu du point : moments flous de la hauteur (Chebyshev)
float ciel(vec3 p){ vec4 q = uVPCiel * vec4(p, 1.); vec2 s = q.xy * .5 + .5; if (any(greaterThan(abs(q.xy), vec2(1.)))) return 1.;
  vec2 m = texture(uCiel, s).rg; float z = q.z * .5 + .5 - .004, d = z - m.x; if (d <= 0.) return 1.; float v = max(m.y - m.x * m.x, 2e-5), k = v / (v + d * d); return clamp((k - .08) / .92, 0., 1.); }
vec3 reflet(vec3 r, float rug, vec3 p){ // la pièce est une boîte : on corrige la direction
  vec3 b1 = (vec3(2600., 1900., 1900.) - p) / r, b2 = (vec3(-2300., -2600., -940.) - p) / r, f = max(b1, b2); float d = min(min(f.x, f.y), f.z); vec3 q = p + r * d;
  return textureLod(uPiece, vec3(q.x, q.y, q.z) , rug * 5.).rgb; }
vec2 dfg(float nv, float r){ vec4 a = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float b = min(a.x * a.x, exp2(-9.28 * nv)) * a.x + a.y; return vec2(-1.04, 1.04) * b + a.zw; }
float ggx(vec3 n, vec3 h, vec3 t, vec3 b, float at, float ab){ float x = dot(h, t) / at, y = dot(h, b) / ab, z = dot(n, h), d = x * x + y * y + z * z; return 1. / (PI * at * ab * d * d); }
float vis(float nl, float nv, float a){ float a2 = a * a; return .5 / (nl * sqrt(nv * nv * (1. - a2) + a2) + nv * sqrt(nl * nl * (1. - a2) + a2) + 1e-5); }
vec3 lin(vec3 c){ return c * (c * (c * .305306011 + .682171111) + .012522878); }
void main(){
  vec3 n = normalize(vN), v = normalize(uOeil - vP), t = normalize(vT - n * dot(vT, n) + 1e-5); if (!gl_FrontFacing) n = -n;
  vec4 T = uTeinte[vMat], N = uNature[vMat]; float motif = uPlus[vMat].x; int couche = int(T.w);
  vec3 alb = T.rgb; float rug = N.y, metal = N.x, creux = min(vC, 1.); if (vC > 1.2) rug += .45 * smoothstep(.10, .45, length(fwidth(vP)));   // arête plus fine qu'un pixel : elle ne scintille plus
  vec3 lum = vec3(0.);
  if (couche >= 0){ vec3 k = lin(texture(uMat, vec3(vU / motif, float(couche))).rgb); float l = dot(k, vec3(.3, .6, .1));
    if (metal > .5){ alb *= .78 + .7 * l; rug *= .78 + 1.0 * (1. - smoothstep(.12, .42, l)); }
    else if (vMat == ${M.feuille.i}) { vec2 e = vec2(1.2 / motif, 0.); vec2 g = vU / motif; // le grain du papier accroche la lumière rasante
      float a = texture(uMat, vec3(g + e.xy, 4.)).g - texture(uMat, vec3(g - e.xy, 4.)).g, b = texture(uMat, vec3(g + e.yx, 4.)).g - texture(uMat, vec3(g - e.yx, 4.)).g; n = normalize(n - (t * a + cross(n, t) * b) * 1.1); }
    else { alb *= k; if (couche == 0 || couche == 7){ alb = mix(vec3(dot(alb, vec3(.35, .5, .15))) * vec3(1.22, .93, .64), alb, .38) * 1.8; } rug += .1 * (.5 - l); } }
  if (vMat == ${M.feuille.i}){ alb = lin(texture(uFeuille, vec2(vL.x, -vL.y) / 240. + .5, -.7).rgb) * .94; }
  if (vMat == ${M.mur.i}){
    { float z = vP.z + 930.; float g = vb(vP.xz * .004) * .6 + vb(vP.xz * .013) * .3; vec3 k = lin(texture(uMat, vec3(vec2(vP.x + vP.y, vP.z) / 1400., 6.)).rgb); alb = mix(vec3(.060, .066, .048), vec3(.105, .105, .076), g) * mix(.45, 1.75, smoothstep(.02, .16, k.g)); // enduit vert-de-gris, lambris
      if (z < 1050.){ float l = abs(fract((vP.x + vP.y) / 460.) - .5) * 460.; float c = smoothstep(150., 156., l) + smoothstep(858., 864., z) + smoothstep(150., 144., z); c = min(c, 1.); alb = mix(vec3(.036, .017, .008), vec3(.050, .024, .012), c) * (.8 + .4 * vb(vec2((vP.x + vP.y) * .06, vP.z * .004))); } } }
  if (vMat == ${M.parquet.i}){ float l = vP.x / 165., i = floor(l), f = fract(l); alb *= .7 + .55 * h21(vec2(i, 3.)); float j = min(f, 1. - f) * 165., fx = fwidth(vP.x), fy = fwidth(vP.y); alb *= 1. - .75 * smoothstep(3.5 + fx, .8, j) * min(1., 5. / (5. + fx)); float w = fract(vP.y / 1500. + h21(vec2(i, 8.))) * 1500.; alb *= 1. - .7 * smoothstep(3. + fy, 1., min(w, 1500. - w)) * min(1., 4. / (4. + fy * 2.)); }
  if (vMat == ${M.corde.i}){ float k = dot(vP, t) * 1.9 + atan(dot(n, vec3(0., 0., 1.)), dot(n, cross(t, vec3(0., 0., 1.)))), w = fwidth(k); alb *= mix(.72 + .5 * sin(k), .72, smoothstep(1.2, 3., w)); }     // le toron
  // la tige graduée : un trait par centimètre, un plus long tous les dix ; s'efface de loin au lieu de scintiller
  if (vMat == ${M.gradue.i}){ float z = -vL.z, w = max(fwidth(z), .05), k = abs(fract(z / 10. + .5) - .5) * 10., d = abs(fract(z / 100. + .5) - .5) * 100., a = abs(atan(vL.x, -vL.y));
    float g = (1. - smoothstep(.35, .35 + w, k)) * smoothstep(1.3, 1.2, a) * smoothstep(3., 1., w), q = (1. - smoothstep(.7, .7 + w, d)) * smoothstep(6., 2., w); g = max(g, q) * step(75., z) * step(z, 865.); alb *= 1. - .9 * g; rug += .4 * g; }
  // le tour laisse de fins sillons ; la patine reste dans les creux
  if (metal > .5){ alb *= mix(vec3(.30, .22, .15), vec3(1.), smoothstep(.15, .85, creux)); rug = mix(rug + .25, rug, creux); }
  else alb *= mix(.35, 1., creux);
  rug = clamp(rug, .06, 1.);
  float nv = max(dot(n, v), 1e-3), nf = max(nv, clamp(fwidth(nv) * 1.6, .05, .55));                    // un liseré plus fin qu'un pixel pointillerait
  float lu = max(dot(n, SOLEIL), 0.), S = 0.;
  if (uMode > 0 && lu > 0.){ S = gabarit(vP); if (S > .002) S *= ombre(vP, normalize(vN)) * uSouffle; }
  vec3 sol = vec3(0.);
  if (vMat == ${M.feuille.i}) S = mix(S, 1., .30);                                          // les bielles ombrent la feuille sans cacher le dessin
  float cv = ciel(vP + n * 14.); float ao = mix(.20, 1., cv) * mix(.45, 1., creux);
  ao *= 1. + 1.6 * smoothstep(1350., 1640., vP.y) * smoothstep(-300., 500., vP.z);                      // le haut du mur, en face de la clarté de la pièce
  // le dessous de la table reçoit encore la clarté du plancher
  vec3 rebond = vec3(.085, .046, .022) * max(0., .5 - .5 * n.z) * (1. - .6 * cv);
  const vec3 SO = vec3(10.2, 6.9, 3.8);
  vec3 dif = textureLod(uPiece, n, 5.).rgb * ao + rebond, h = normalize(v + SOLEIL); float nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  vec3 b = cross(n, t);
  if (metal > .5){
    float A = N.w, at = max(rug * rug * (1. + A), .004), ab = max(rug * rug * (1. - A * .8), .004);
    vec3 ta = cross(t, v), na = cross(ta, t), nb = normalize(mix(n, na, A * .55 * clamp(rug * 2.4, 0., 1.))); vec3 r = reflect(-v, nb); r = mix(r, n, rug * rug * .5);
    vec2 g = dfg(nf, rug); vec3 F = alb * g.x + g.y;
    float oc = mix(.30, 1., cv) * mix(.4, 1., creux);
    lum += reflet(normalize(r), rug, vP) * F * oc;
    vec3 Fs = alb + (1. - alb) * pow(1. - vh, 5.);
    float bord = smoothstep(.02, .22, nv) * smoothstep(.55, .12, fwidth(nv));
    sol += bord * SO * .7 * S * lu * Fs * min(ggx(n, h, b, t, ab, at), 40.) * vis(lu, nv, rug * rug);
    lum += alb * dif * .10;
  } else {
    lum += alb * dif; sol += alb * SO * S * lu / PI;
    if (vMat == ${M.feuille.i}) sol += alb * SO * S * .05;                                   // un papier laisse passer un peu de jour
    float c = N.z; if (c > 0.){ float rc = mix(.42, .13, c) + .10 * (1. - creux); vec3 nc = n; vec3 r = reflect(-v, nc); float F = .04 + .96 * pow(1. - nf, 5.);
      F = mix(F, .04 + .5 * pow(1. - nf, 5.), .4); sol *= 1. - F * c; lum = lum * (1. - F * c) + reflet(r, rc, vP) * F * c * mix(.25, 1., cv);
      float a = rc * rc; sol += smoothstep(.02, .22, nv) * SO * S * lu * (.04 + .96 * pow(1. - vh, 5.)) * min(ggx(n, h, t, b, a, a), 40.) * vis(lu, nv, a) * c; }
  }
  // la pièce que la main tient se réchauffe un peu
  lum += uSurbrillance * (vec3(.34, .15, .035) * pow(1. - nv, 2.2) + alb * vec3(.30, .16, .06));
  // la lampe à huile : une petite flamme, sans ombre portée
  { vec3 k = LAMPE - vP; float d2 = dot(k, k); vec3 e = k / sqrt(d2); float g = max(dot(n, e), 0.) * (.93 + .05 * sin(uT * 7.3) * sin(uT * 3.1) + .02 * sin(uT * 23.)) * 95000. / (d2 + 9000.);
    if (vMat == ${M.lampe.i}) { sol = vec3(0.); lum = vec3(5.4, 2.7, .95) * mix(.25, 1., smoothstep(60., 6., abs(vP.z - LAMPE.z + 10.))); }
    else lum += vec3(1., .50, .17) * g * alb * (metal > .5 ? .25 : 1.) * mix(.4, 1., creux); }
  // comprimé pour que le lissage des bords ne soit pas emporté par les éclats ; la passe suivante rend les vraies valeurs
  lum = uMode == 1 ? sol : uMode == 2 ? lum + sol : lum;
  sortie = vec4(lum / (1. + max(lum.r, max(lum.g, lum.b))), 1.);
}`;

  const FS_CUBE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform vec3 uA, uB, uC; uniform float uR;
${GLSL_PIECE}
void main(){ vec2 p = vUv * 2. - 1.; o = vec4(piece(normalize(uC + uA * p.x + uB * p.y), uR), 1.); }`;

  // le cube de reflets : 6 faces × 6 niveaux, chaque niveau calculé pour sa rugosité
  function cuire(C, taille) {
    const gl = C.gl, P = pCube(C), n = 6, t = taille || 128, tex = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, n, gl.RGBA16F, t, t);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const F = [[[0, 0, -1], [0, -1, 0], [1, 0, 0]], [[0, 0, 1], [0, -1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[1, 0, 0], [0, -1, 0], [0, 0, 1]], [[-1, 0, 0], [0, -1, 0], [0, 0, -1]]];
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + k, tex, i); gl.viewport(0, 0, t >> i, t >> i);
      C.utiliser(P, { uA: F[k][0], uB: F[k][1], uC: F[k][2], uR: i / (n - 1) }); C.plein();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); return tex;
  }

  /* les photos de matières, dans une texture à couches. GV.images[nom] (données intégrées par construire.mjs) sinon images/nom.webp */
  const adresse = (nom) => (GV.images && GV.images[nom]) || 'images/' + nom + '.webp';
  /* décodée hors du fil principal quand c'est possible : sinon le premier dessin de l'image la décode sur place */
  function photo(nom) {
    const sur = () => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = adresse(nom); }), u = adresse(nom);
    if (u.slice(0, 5) !== 'data:' || !window.createImageBitmap) return sur();
    try { const b = atob(u.slice(u.indexOf(',') + 1)), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return createImageBitmap(new Blob([o], { type: 'image/webp' })).catch(sur); } catch (e) { return sur(); }
  }
  const suivante = () => new Promise((ok) => requestAnimationFrame(() => ok()));
  function couches(C, taille) {
    const gl = C.gl, t = taille || 1024, tex = gl.createTexture(), niv = Math.log2(t) + 1 | 0;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, niv, gl.RGBA8, t, t, COUCHES.length);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
    if (C._an) gl.texParameterf(gl.TEXTURE_2D_ARRAY, C._an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, C.caps.aniso));
    // une toile neuve par couche : ouverte en file://, une image « souillée » est refusée et ne doit pas gâter les autres
    const envoyer = (i, src) => { gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, t, t, 1, gl.RGBA, gl.UNSIGNED_BYTE, src); };
    const poser = (i, im) => { if (C.perdu) return; if (im && im.width === t && im.height === t) return envoyer(i, im); const cv = document.createElement('canvas'); cv.width = cv.height = t; const c = cv.getContext('2d'); if (im) c.drawImage(im, 0, 0, t, t); else repli(c, i, t); envoyer(i, cv); };
    // en attendant les photos : un aplat de la teinte, peint par la carte (rien à dessiner ni à envoyer)
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    COUCHES.forEach((n, i) => { if (!n) return; gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tex, 0, i); gl.clearBufferfv(gl.COLOR, 0, String(REPLI[i]).split(',').map((v) => v / 255).concat(1)); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
    COUCHES.forEach((n, i) => { if (!n) poser(i, null); }); if (GV.cine) poser(5, tableaux(t)); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    // les photos : une couche par image affichée
    const pret = Promise.all(COUCHES.map((n) => (n ? photo(n) : null))).then(async (l) => {
      for (let i = 0; i < l.length; i++) { if (!l[i]) continue; await suivante(); if (C.perdu || !gl.isTexture(tex)) return; try { poser(i, l[i]); } catch (e) { poser(i, null); } }
      await suivante(); if (!gl.isTexture(tex)) return; gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    });
    return { tex, pret };
  }
  // sans photo : un veinage simple, le long du fil (v) pour le bois, dans le sens du tour (u) pour le métal
  function repli(c, i, t) {
    c.fillStyle = `rgb(${REPLI[i]})`; c.fillRect(0, 0, t, t); let s = 7 + i * 91; const al = () => (s = (s * 16807) % 2147483647) / 2147483647; if (i > 3) return;
    for (let k = 0; k < 900; k++) { const a = al() * t, l = (.2 + al() * .8) * t, b = al() * t, g = 1 + al() * (i ? 1.5 : 4); c.fillStyle = al() < .6 ? `rgba(20,8,2,${.03 + al() * .09})` : `rgba(255,225,180,${.02 + al() * .05})`; if (i === 0) c.fillRect(a, b - l / 2, g, l); else c.fillRect(b - l / 2, a, l, g); }
  }
  /* les gravures encadrées au mur : quatre dessins que les machines de l'atelier ont vraiment tracés */
  function tableaux(t) {
    const cv = document.createElement('canvas'); cv.width = cv.height = t; const c = cv.getContext('2d'), q = t / 2, C = GV.cine;
    c.fillStyle = '#e6dcc4'; c.fillRect(0, 0, t, t);
    [['pendules', { f: [.6, .9022, .55], a: [80, 80, 0], p: [0, Math.PI / 2, 0], d: [.010, .012, .01], plateau: false }, 95], ['compas', { R: 105, r: 80, trou: .82, module: 1.5 }, 0], ['pendules', { f: [.7, .7045, .55], a: [84, 84, 0], p: [0, 1.2, 0], d: [.013, .013, .01], plateau: false }, 90], ['compas', { R: 96, r: 52, trou: .7, module: 1.55 }, 0]].forEach(([m, p, d], i) => {
      const s = C.tracer(m, p, d ? { duree: d, maxi: 5 } : { maxi: 5 }), x = (i % 2 + .5) * q, y = ((i >> 1) + .5) * q, e = q / 262; c.strokeStyle = 'rgba(30,20,14,.8)'; c.lineWidth = t / 1024 * 1.5; c.beginPath();
      for (let k = 0; k < s.length; k += 4) k ? c.lineTo(x + s[k] * e, y - s[k + 1] * e) : c.moveTo(x + s[k] * e, y - s[k + 1] * e); c.stroke(); });
    return cv;
  }
  // les tableaux d'uniformes des matières
  function tables() {
    const T = new Float32Array(NOMS.length * 4), N = new Float32Array(NOMS.length * 4), P = new Float32Array(NOMS.length * 4);
    NOMS.forEach((n, i) => { const m = M[n]; T.set([...m.t, m.c], i * 4); N.set([m.m, m.r, m.v, m.a], i * 4); P.set([m.e, 0, 0, 0], i * 4); });
    return { uTeinte: T, uNature: N, uPlus: P };
  }
  const pCube = (C) => C.programme(null, FS_CUBE, 'pièce');
  GV.matieres = { programmes: pCube, LAMPE, M, NOMS, COUCHES, SOLEIL, SU, SV, VS, FS, GLSL_PIECE, GLSL_GABARIT, GLSL_OMBRE, cuire, couches, photo, adresse, tables };
})();

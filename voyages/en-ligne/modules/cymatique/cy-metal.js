/* La Note qu'on peut ramasser — le métal, la table et la lumière du cabinet (nuanceurs ; global CY.metal).
   Une seule scène de lumière pour la plaque, les grains, la vis et la loupe : CABINET(p, d, rug) rend la luminance vue du point p
   dans la direction d, floutée par la rugosité. Une lampe chaude basse à gauche, une fenêtre froide à droite, le noir ailleurs.
   Métal brossé : les normales s'étalent en travers des rayures (on moyenne la lumière sur cet éventail), donc le reflet s'étire
   de lui-même en travers du brossage. Longueurs en millimètres, z vers le haut, plaque en z = 0. */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});

  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const LUMIERE = `
const vec3 LAMPE = vec3(-430., 350., 330.);          // centre de l'abat-jour
const vec3 TEINTE_LAMPE = vec3(1., .77, .50), TEINTE_FENETRE = vec3(.42, .60, 1.);
uniform float uLampe, uFenetre;
float pave(vec2 p, vec2 c, vec2 h, float b){ vec2 q = abs(p - c) - h; vec2 s = smoothstep(vec2(b), vec2(-b), q); return s.x * s.y * (h.x * h.y) / ((h.x + b * .55) * (h.y + b * .55)); }
vec3 CABINET(vec3 p, vec3 d, float rug){
  float h = max(d.z, .02), b = 14. + rug * 620.;
  vec2 q = p.xy + d.xy / h * (LAMPE.z - p.z), f = p.xy + d.xy / h * (520. - p.z);
  vec3 c = TEINTE_LAMPE * uLampe * 15. * pave(q, LAMPE.xy, vec2(120., 70.), b);
  c += TEINTE_FENETRE * uFenetre * 1.5 * pave(f, vec2(520., 260.), vec2(110., 260.), b * .8 + 24.);
  c += TEINTE_LAMPE * uLampe * .16 * pave(f, vec2(-120., 620.), vec2(620., 240.), b + 260.);    // le mur du fond, à peine éclairé
  c += TEINTE_LAMPE * uLampe * (9. * pave(f, vec2(190., 330.), vec2(26., 26.), 8. + rug * 420.) + 7. * pave(f, vec2(-90., -420.), vec2(30., 22.), 8. + rug * 420.));   // deux petites flammes plus loin
  float bas = smoothstep(-.12, .1, d.z);
  return c * bas + mix(vec3(.030, .017, .010), vec3(.016, .017, .024), bas) * (.5 + .5 * uLampe);
}
// éclairement direct de la lampe et de la fenêtre sur une facette n en p (diffus)
vec3 DIFFUS(vec3 p, vec3 n){
  vec3 l = LAMPE - p; float r2 = dot(l, l); l /= sqrt(r2);
  float k = 420000. / r2;
  vec3 lf = normalize(vec3(.62, .30, .62));
  return TEINTE_LAMPE * uLampe * 2.6 * k * max(dot(n, l), 0.) + TEINTE_FENETRE * uFenetre * .22 * max(dot(n, lf) * .8 + .2, 0.) + vec3(.020, .018, .020) * (n.z * .5 + .5);
}
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float fil(float x){ float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(h11(i + 17.), h11(i + 18.), f) - .5; }     // rayures fines
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

  // le décor entier en une passe : rayon par pixel → plaque (dessus, tranche) ou table
  // deux emplois : directement, ou en deux couches gardées en mémoire tant que rien ne bouge (COUCHES), que FS_COMPO rassemble avec les ombres du moment
  const ASSEMBLER = `
// X : ce que la lampe éclaire droit ; Y : ce qui vient du reste de la pièce ; les grains retiennent l'un et l'autre
vec3 assembler(vec3 X, vec3 Y, float w, vec3 p, float om, float ombre, float h, int mat, vec3 F0, vec3 teinte, float lueur){
  float direct = exp(-om * 1.5) * mix(1., ombre, .85), amb = exp(-h * 1.3 - om * .25); vec3 c = X * direct * amb + Y * mix(1., amb * amb, w);
  // poli : le tas se reflète au pied, le métal prend sa couleur
  if (mat > 0) c = mix(c, c * .25 + teinte * DIFFUS(p, vec3(0., 0., 1.)) * .10 * F0 * amb, clamp(h * 1.1, 0., .75) * w);
  return c + teinte * lueur * h * .5 * w;
}
`;
  const F0_MAT = `vec3 f0Mat(){ return uMat == 1 ? vec3(.55, .57, .59) : uMat == 2 ? vec3(.95, .52, .34) : uMat == 3 ? vec3(.88, .68, .36) : vec3(.05); }
`;
  const FS_COMPO = TETE + LUMIERE + ASSEMBLER + `
in vec2 vUv; out vec4 o; uniform sampler2D uX, uY, uH, uO, uVo; uniform mat4 uInv; uniform vec3 uOeil; uniform float uD, uLueur, uCercle; uniform vec4 uOFen; uniform int uMat; uniform vec3 uTeinteGrain;
` + F0_MAT + `
void main(){
  if (uCercle > 0. && length(vUv * 2. - 1.) > uCercle) discard;
  vec4 X = texture(uX, vUv), Y = texture(uY, vUv); vec3 c = Y.rgb;
  if (Y.a > 0.){ vec4 a = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = a.xyz / a.w - uOeil, p = uOeil - rd * uOeil.z / rd.z; vec2 uv = p.xy / (2. * uD) + .5; c = assembler(X.rgb, Y.rgb, Y.a, p, texture(uO, (p.xy - uOFen.xy) / (2. * uOFen.z) + .5).x, texture(uVo, uv).x, texture(uH, uv).x, uMat, f0Mat(), uTeinteGrain, uLueur); }
  o = vec4(min(c, vec3(60.)), X.a);
}`;
  const DECOR = LUMIERE + ASSEMBLER + `
in vec2 vUv;
#ifdef COUCHES
layout(location=0) out vec4 o; layout(location=1) out vec4 oY;
#else
out vec4 o;
#endif
uniform sampler2D uVo; uniform float uCercle;                                    // ombre des tas ; loupe : rayon utile
uniform mat4 uInv; uniform vec3 uOeil; uniform float uD, uEp, uTable, uPx;     // uPx : taille d'un pixel (rad)
uniform sampler2D uS, uF, uH, uO, uTex, uBois; uniform vec4 uOFen;               // fenêtre de l'ombre fine : centre, demi-côté
uniform int uMat; uniform float uOnde, uVmax, uVis, uFlou, uCompact; uniform vec2 uPhase; uniform vec4 uSource;   // x, y, rayon, visible
uniform vec3 uTeinteGrain; uniform float uLueur; uniform float uDetoure;                      // 1 : la plaque seule et son ombre, sans table (salle de concert)
uniform vec2 uDecal;                     // décalage de la matière (une plaque découpée ailleurs dans la tôle)
uniform vec4 uCoupe; uniform vec4 uTole; uniform vec4 uTete; uniform float uEclat;         // avancement (tours), durée d'un tour (s), hauteur de la chute, présence ; tôle : centre, demi-côté ; tête de coupe ; éclat qui court (tours, <0 : aucun)
vec2 uvP(vec2 p){ return p / (2. * uD) + .5; }
float sdf(vec2 p){ vec2 e = max(abs(p) - uD * .995, 0.); return texture(uS, uvP(clamp(p, -uD * .995, uD * .995))).x + length(e); }
float onde(vec2 p){ vec2 v = texture(uF, uvP(p)).xy; return uOnde * (v.x * uPhase.x - v.y * uPhase.y) / uVmax; }
` + F0_MAT + `
float nap(vec2 x){ vec2 i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + 1.), f.x), f.y); }
// la matière du dessus de la plaque
void matierePlaque(vec3 p, vec3 v, vec3 nG, float d, float px, out vec3 X, out vec3 Y){
  vec3 n = nG, c; vec2 q = p.xy;
  // chant abattu
  float ch = uMat == 0 ? 1.4 : .9; vec2 gs = texture(uS, uvP(q)).yz; float bo = smoothstep(-ch, -.05, d);
  if (uMat == 0){
    // ardoise : feuilletage, poussière prise dans le grain, éclats de mica
    vec2 t = (q + uDecal) / 260.; float e = 1.2 / 1024. + px / 260. * .7;
    vec3 a = texture(uTex, t).rgb; float g0 = a.g, gx = texture(uTex, t + vec2(e, 0.)).g - texture(uTex, t - vec2(e, 0.)).g, gy = texture(uTex, t + vec2(0., e)).g - texture(uTex, t - vec2(0., e)).g;
    float relief = 1. / (1. + px * 1.2);
    n = normalize(n + vec3(-vec2(gx, gy) * 4.6 * relief, 0.));
    float pr = smoothstep(.16, .03, px); if (pr > 0.){ vec2 e2 = vec2(.05, 0.); vec2 u = vec2(q.x * .8 + q.y * .6, (q.y * .8 - q.x * .6) * 2.2); vec2 mg = vec2(nap(u * 3. + e2.xy * 3.) - nap(u * 3. - e2.xy * 3.), nap(u * 3. + e2.yx * 3.) - nap(u * 3. - e2.yx * 3.)) + .5 * vec2(nap(u * 9. + e2.xy * 9.) - nap(u * 9. - e2.xy * 9.), nap(u * 9. + e2.yx * 9.) - nap(u * 9. - e2.yx * 9.)); n = normalize(n - vec3(mg * .55 * pr, 0.)); }   // de près : le grain de la pierre
    float ecl = h21(floor(q * 2.4)), ecl2 = h21(floor(q * 5.1 + 40.));                                     // facettes du chant taillé
    n = normalize(n + vec3(gs * bo * 1.1 + (vec2(ecl, ecl2) - .5) * bo * .9, 0.));
    vec3 al = pow(a, vec3(2.2)) * vec3(.42, .50, .62) * (.55 + 2.2 * g0) * (1. + bo * 1.1);
    X = al * DIFFUS(p, n) * 1.25;
    vec3 r = reflect(-v, n); float f = .04 + .5 * pow(1. - max(dot(n, v), 0.), 5.);
    Y = CABINET(p, r, .34 - .1 * g0) * f * .75; X += Y;
    float mi = h21(floor(q * 3.3)); if (mi > .985){ vec2 k = fract(q * 3.3) - .5; vec3 nm = normalize(n + vec3((h21(floor(q * 3.3) + 7.) - .5) * .9, (h21(floor(q * 3.3) + 19.) - .5) * .9, 0.)); X += CABINET(p, reflect(-v, nm), .02) * .05 * smoothstep(.35, .1, length(k)) / (1. + px * 3.); }
  } else {
    vec3 F0 = f0Mat(); vec2 dir; float ecart, fin, mic;
    vec3 tx; vec2 q0 = q; q += uDecal; float R = length(q);
    if (uMat == 1){                                                                                        // acier : brossé en rond, au tour
      vec2 t = vec2(atan(q.y, q.x) * 1.2732395, R / 95.); vec2 gg = vec2(.6 / max(R, 4.), .010) * (px + .06);
      tx = textureGrad(uTex, t, vec2(gg.x, 0.), vec2(0., gg.y)).rgb; dir = vec2(-q.y, q.x) / max(R, .01); ecart = .215; mic = .085;
    } else if (uMat == 2){ tx = texture(uTex, q / 230.).rgb; dir = normalize(vec2(1., .35 * sin(q.y * .012) + .2)); ecart = .13; mic = .10; }   // cuivre poli, micro-rayures
    else { tx = texture(uTex, q / 200.).rgb; dir = vec2(1., 0.); ecart = .19; mic = .09; }
    float g = tx.g - (uMat == 1 ? .70 : uMat == 2 ? .50 : .58);
    vec2 tr = vec2(-dir.y, dir.x);
    // rayures plus fines que la photo, quand on s'approche ; elles se fondent au loin
    float co = uMat == 1 ? R : dot(q, tr) + (uMat == 2 ? 2. * sin(dot(q, dir) * .05) : 0.); float f1 = 1. - smoothstep(.10, .45, px), f2 = 1. - smoothstep(.02, .12, px);
    g += (fil(co * 2.1) * .16 + fil(co * 5.3) * .12) * f1 + (fil(co * 13.) * .14 + fil(co * 31.) * .10) * f2;
    n = normalize(n + vec3(gs * bo * bo * .95 + tr * g * (uMat == 2 ? .30 : .42), 0.));
    // ce que vibre la plaque trouble son reflet
    vec3 vb = texture(uF, uvP(q0)).xyz; float flou = min(length(vb) / 400., 1.) * uFlou;
    c = vec3(0.); float s = 0.;
    for (int i = -4; i <= 4; i++){ float k = float(i) / 4., w = exp(-k * k * 1.8); vec3 m = normalize(n + vec3(tr * k * ecart * 2.6, 0.)); vec3 r = reflect(-v, m); c += w * CABINET(p, r, mic + flou * .12); s += w; }
    c /= s;
    vec3 F = F0 + (1. - F0) * pow(1. - max(dot(n, v), 0.), 5.);
    vec3 di = DIFFUS(p, n);
    float br = 1. - .18 * exp(-abs(d + ch) * 3.); c *= F * (1. + g * 1.7) * br; X = c * .65 + F * di * .030 * (1. + g * 2.) * br; Y = c * .35;      // un peu de diffus : la micro-rugosité
  }
}
vec3 plaque(vec3 p, vec3 v, vec3 nG, float d, float px){
  vec3 X, Y; matierePlaque(p, v, nG, d, px, X, Y); vec2 uv = uvP(p.xy); return assembler(X, Y, 1., p, texture(uO, (p.xy - uOFen.xy) / (2. * uOFen.z) + .5).x, texture(uVo, uv).x, texture(uH, uv).x, uMat, f0Mat(), uTeinteGrain, uLueur);
}
// la découpe : part du haut, dans le sens des aiguilles ; le trait refroidit derrière la tête
float tour(vec2 p){ return fract(.25 - atan(p.y, p.x) / 6.2831853); }
vec3 braise(vec2 p, float d){
  float f = tour(p), age = (uCoupe.x - f) * uCoupe.y; vec3 c = vec3(0.);
  if (age > 0.){ float ch = exp(-age * 1.5), l = exp(-abs(d) * (.55 + age * .25)); c += vec3(5.2 * pow(ch, .7), 1.25 * ch, .16 * ch * ch) * l * ch * 1.4 + vec3(9., 6.5, 4.) * exp(-abs(d) * 2.2) * exp(-age * 9.); }
  if (uTete.z > 0.){ float r = length(p - uTete.xy); c += vec3(1., .72, .46) * uTete.z * (11. * exp(-r * r * .55) + .42 * exp(-r * .13)); }
  if (uEclat >= 0.){ float a = fract(f - uEclat + .5) - .5; c += vec3(1., .74, .42) * exp(-abs(d) * .7) * (1.6 * exp(-a * a * 1500.) + .5 * exp(-max(-a, 0.) * 14.) * step(a, 0.)); }
  return c;
}
#ifdef COUCHES
#define POSER(co, al) { fixe = mix(fixe, co, al); w *= 1. - (al); }
#else
#define POSER(co, al) { s = mix(s, co, al); }
#endif
// têtes de vis : dôme de laiton tourné, fente ; centre a.xy, rayon a.z
vec4 bouton(vec3 p, vec3 v, vec2 ce, float R, float fente, vec3 F0, float px){
  vec2 q = (p.xy - ce) / R; float r = length(q); float cou = smoothstep(1. + px / R, 1. - px / R, r); if (cou <= 0.) return vec4(0.);
  float ra = smoothstep(.80, .84, r); vec2 dr = q / max(r, 1e-3);
  float pente = r < .82 ? r * .55 : 1.6 * smoothstep(.82, 1., r) + .1;
  vec3 n = normalize(vec3(dr * pente, 1.));
  float fe = 1.; if (fente > .5){ vec2 w = vec2(q.x * .8 + q.y * .6, -q.x * .6 + q.y * .8); float sl = smoothstep(.13, .09, abs(w.x)) * smoothstep(.80, .74, r); fe = 1. - .88 * sl; n = normalize(n + vec3(vec2(.8, .6) * sign(w.x) * smoothstep(.2, .1, abs(w.x)) * smoothstep(.05, .1, abs(w.x)) * .5, 0.)); }
  n = normalize(n + vec3(dr * (h11(floor(r * 46.)) - .5) * .07, 0.));
  vec3 c = vec3(0.); for (int i = -1; i <= 1; i++) c += CABINET(p, reflect(-v, normalize(n + vec3(dr * float(i) * .10, 0.))), .05) / 3.;
  c = F0 * (c + DIFFUS(p, n) * .10) * fe * (1. - .5 * smoothstep(.76, .81, r) * (1. - ra));
  return vec4(c, cou);
}
vec3 table(vec3 p, vec3 v){
  vec2 q = p.xy; vec3 a = texture(uBois, vec2(q.y, q.x) / 420. + .13, uCompact > .5 ? 0. : .6).rgb; a = pow(a, vec3(2.2)); a = mix(vec3(dot(a, vec3(.5, .4, .1))), a, .34) * vec3(.78, .74, .70);
  vec3 l = normalize(LAMPE - p); float ht = -p.z;
  vec2 s = q + l.xy / l.z * ht;                                                                             // point de la plaque qui cache la lampe
  float om = smoothstep(-26., 30., sdf(s)), oc = smoothstep(-70., 70., sdf(q));
  vec3 lum = DIFFUS(p, vec3(0., 0., 1.)); float rr = length(p.xy - vec2(-90., 70.));
  float cone = 1. / (1. + pow(rr / 330., 3.));                                                              // l'abat-jour borne la flaque de lumière
  vec3 c = a * lum * mix(.09, 1., om) * cone * .60;
  vec3 n = normalize(vec3((a.g - .02) * .3, 0., 1.)); float f = .035 + .6 * pow(1. - max(dot(n, v), 0.), 5.);
  c += CABINET(p, reflect(-v, n), .16) * f * mix(.15, 1., oc) * .8 * mix(.25, 1., cone);
  return c * mix(.35, 1., oc);
}
void main(){
  vec2 nd = vUv * 2. - 1.; if (uCercle > 0. && length(nd) > uCercle) discard; vec4 a = uInv * vec4(nd, 1., 1.); vec3 rd = normalize(a.xyz / a.w - uOeil); vec3 v = -rd;
  float t = -uOeil.z / rd.z; vec3 p = uOeil + rd * t;
  if (uOnde > 0.) for (int i = 0; i < 4; i++){ float z = sdf(p.xy) < 4. ? onde(p.xy) : 0.; t = (z - uOeil.z) / rd.z; p = uOeil + rd * t; }
  float px = uPx * t / max(-rd.z, .15), d = sdf(p.xy), pxi = uPx * t;
  float tt = (-uTable - uOeil.z) / rd.z; vec3 pt = uOeil + rd * tt;
  vec3 c; float av = smoothstep(pxi * .9, -pxi * .9, d);
  vec3 fond = vec3(0.); float alpha = 1.;
  if (av < 1.){
    // la tranche : le rayon entre-t-il sous le bord ?
    float tr = 0.; vec3 pe = p; for (int i = 1; i <= 5; i++){ float z = -uEp * float(i) / 5.; vec3 k = uOeil + rd * ((z - uOeil.z) / rd.z); if (uOnde > 0. && sdf(k.xy) < 3.) k = uOeil + rd * ((z + onde(k.xy) - uOeil.z) / rd.z); if (tr < .5 && sdf(k.xy) < 0.){ tr = 1.; pe = k; } }
    if (tr > .5){ vec2 g = texture(uS, uvP(pe.xy)).yz; vec3 n = normalize(vec3(g, .12)); vec3 F0 = f0Mat();
      if (uMat == 0){ float s = h21(vec2(floor(pe.z * 6.), floor(dot(pe.xy, vec2(-g.y, g.x)) * .6))); fond = vec3(.035, .040, .050) * (.6 + .8 * s) * DIFFUS(pe, normalize(n + vec3(0., 0., s * .5))); }
      else fond = F0 * (CABINET(pe, reflect(-v, n), .12) + DIFFUS(pe, n) * .12); }
    else if (uDetoure > .5){ vec3 l = normalize(LAMPE - pt); float om = smoothstep(-30., 34., sdf(pt.xy + l.xy / l.z * uTable)), oc = smoothstep(-70., 60., sdf(pt.xy)); alpha = 1. - mix(.34, 1., om) * mix(.52, 1., oc); }
    else fond = tt > 0. ? table(pt, v) : vec3(0.);
  }
  // la tôle autour de la plaque : elle tient encore tant que la coupe n'a pas fait le tour, puis elle tombe
  if (uCoupe.w > 0.){
    float z = uCoupe.z, tz = (z - uOeil.z) / rd.z; vec3 q = uOeil + rd * tz; float ds = sdf(q.xy), bo = max(abs(q.x - uTole.x), abs(q.y - uTole.y)) - uTole.z; float ouvert = tour(q.xy) < uCoupe.x ? .45 : 0., dt = max(bo, ouvert - ds);
    float a = smoothstep(pxi, -pxi, dt) * uCoupe.w; if (ouvert == 0. && z > -.01) a = max(a, smoothstep(pxi, -pxi, bo) * step(-1., ds) * uCoupe.w);
    if (a > 0.){ vec3 m = plaque(vec3(q.xy, 0.), v, vec3(0., 0., 1.), max(bo, ouvert > 0. ? -ds : -9.), px); m *= mix(1., .45, clamp(-z / 46., 0., 1.)); fond = mix(fond, m + braise(q.xy, ds), a); }
  }
#ifdef COUCHES
  vec3 cX = vec3(0.); vec4 cY = vec4(fond * (1. - av), 0.);
#endif
  c = fond;
  if (av > 0.){
    vec3 n = vec3(0., 0., 1.);
    if (uOnde > 0.){ float e = uD / 90.; n = normalize(vec3(-(onde(p.xy + vec2(e, 0.)) - onde(p.xy - vec2(e, 0.))), -(onde(p.xy + vec2(0., e)) - onde(p.xy - vec2(0., e))), 2. * e)); }
#ifdef COUCHES
    vec3 X, Y; matierePlaque(p, v, n, d, px, X, Y); vec3 s = vec3(1.); float w = 1.; vec3 fixe = vec3(0.);
#else
    vec3 s = plaque(p, v, n, d, px);
#endif
    if (uCoupe.y > 0. || uEclat >= 0.) s += braise(p.xy, d);
    // ombre portée des boutons
    vec3 l = normalize(LAMPE - p); vec2 lo = l.xy / l.z;
    if (uVis > 0.){ float r = length(p.xy + lo * 1.6); s *= 1. - .75 * smoothstep(uVis * 1.25, uVis * .75, r); r = length(p.xy) - uVis; s *= 1. - .5 * exp(-max(r, 0.) * .8); vec4 b = bouton(p, v, vec2(0.), uVis, 1., vec3(.90, .69, .36), pxi); POSER(b.rgb, b.a) }
    if (uSource.w > 0.){ float R = uSource.z; vec2 q = p.xy - uSource.xy; float r = length(q + lo * 1.2); s *= 1. - .7 * uSource.w * smoothstep(R * 1.3, R * .75, r); vec4 b = bouton(p, v, uSource.xy, R, 0., vec3(.90, .69, .36), pxi);
      POSER(b.rgb, b.a * uSource.w) float g = length(q) / R; vec3 ru = vec3(.55, .02, .03) * (.25 + 2.2 * pow(max(0., 1. - length(q / R - vec2(-.18, .16)) * 2.6), 3.)) + CABINET(p, reflect(-v, normalize(vec3(q / R * 1.6, 1.))), .03) * .10; POSER(ru * (uLampe * .8 + .2), smoothstep(.50, .44, g) * uSource.w) }
#ifdef COUCHES
    cX = X * s * w * av; cY += vec4((Y * s * w + fixe) * av, w * av);
#else
    c = mix(fond, s, av);
#endif
  }
#ifdef COUCHES
  o = vec4(min(cX, vec3(60.)), mix(alpha, 1., av)); oY = vec4(min(cY.rgb, vec3(60.)), cY.a);
#else
  o = vec4(min(c, vec3(60.)), mix(alpha, 1., av));
#endif
}`;

  const FS_DECOR = TETE + DECOR, FS_COUCHES = TETE.replace('precision', '#define COUCHES\nprecision') + DECOR;
  CY.metal = { TETE, LUMIERE, FS_DECOR, FS_COUCHES, FS_COMPO, INDICE: { ardoise: 0, acier: 1, cuivre: 2, laiton: 3 } };
})();

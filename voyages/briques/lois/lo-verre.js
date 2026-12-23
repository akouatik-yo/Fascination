/* L'Aquarium des lois minuscules · matières de Lenia (LO.matieres.lenia), voir CONTRAT.md §4.
   Dessin seul : rien n'est écrit dans l'état. Ce que l'on voit vient de trois champs calculés par le moteur :
     A  la matière           → côtes, nerfs, masses de gelée
     u  le voisinage ressenti → le voile translucide tendu entre les côtes (là où la foule est presque à la bonne mesure)
     δ  ce qui vient de changer → lumière froide où la matière naît, braise où elle se défait
   La vitesse d'une forme est retrouvée dans le champ lui-même (moindres carrés de δ + v·∇A = 0) : elle porte les granules de la gelée
   et pousse une petite nappe d'eau incompressible, qui entraîne le plancton et laisse des remous.
   CE QUI N'EST PAS CALCULÉ PAR LENIA : les fibres et les granules de la gelée sont un grain ajouté au dessin (bruit à graine fixe). Le champ
   leur donne leur direction, leur place et leur lumière, et la vitesse mesurée les porte avec le corps ; leur détail, lui, est inventé.
   Le style « Le champ, tel quel » montre les valeurs sans rien ajouter.
   Entre deux cellules, tout est lu en B-spline cubique (valeur, pentes et courbures) : pas de trame, même à la loupe.
   Chaque couche est dessinée par tuiles, seulement là où il y a de la matière : l'eau vide ne coûte rien.
   Dépend, à la création, de lo-noyau.js, ../gl/gl.js, ../tirage/tirage.js (halo, AgX). */
(function (LO) {
  'use strict';

  const STYLES = [
    { id: 'gelee', nom: 'Verre et gelée' },
    { id: 'nuit', nom: 'Lueur des abysses' },
    { id: 'nacre', nom: 'Encre et nacre' },
    { id: 'valeurs', nom: 'Le champ, tel quel' },
  ];
  /* teintes, en lumière linéaire : voile, chair, naissance, braise */
  const TEINTES = {
    raie: [[0.04, 0.26, 0.74], [0.56, 0.80, 1.00], [0.05, 0.56, 1.00], [0.60, 0.14, 0.95]],
    eventail: [[0.10, 0.45, 0.50], [0.85, 1.00, 0.92], [0.15, 0.95, 0.80], [0.30, 0.40, 1.00]],
    papillon: [[0.38, 0.16, 0.62], [0.93, 0.78, 1.00], [0.45, 0.45, 1.00], [1.00, 0.30, 0.40]],
    orbium: [[0.05, 0.50, 0.40], [0.72, 1.00, 0.90], [0.10, 1.00, 0.70], [0.20, 0.45, 1.00]],
    peigne: [[0.55, 0.27, 0.04], [1.00, 0.94, 0.78], [1.00, 0.78, 0.35], [1.00, 0.35, 0.18]],
    carapace: [[0.64, 0.17, 0.09], [1.00, 0.86, 0.72], [1.00, 0.62, 0.25], [0.95, 0.18, 0.35]],
    anneau: [[0.45, 0.14, 0.34], [1.00, 0.80, 0.90], [1.00, 0.40, 0.70], [0.45, 0.30, 1.00]],
    roue: [[0.52, 0.30, 0.05], [1.00, 0.92, 0.72], [1.00, 0.75, 0.30], [0.95, 0.30, 0.15]],
    spirale: [[0.12, 0.30, 0.65], [0.80, 0.88, 1.00], [0.30, 0.60, 1.00], [0.80, 0.30, 0.95]],
    croissant: [[0.08, 0.48, 0.52], [0.80, 1.00, 0.98], [0.15, 0.95, 0.95], [0.95, 0.35, 0.55]],
    etoile: [[0.52, 0.18, 0.16], [1.00, 0.84, 0.78], [1.00, 0.50, 0.35], [0.80, 0.25, 0.85]],
  };
  const RANGS = ['raie', 'papillon', 'croissant', 'carapace'];

  const T = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vUv; out vec4 o;
`;
  const suite = (n) => [...Array(n).keys()];
  /* état, état d'avant, potentiels → un canal : (A, u / mu, δ, 1) */
  const FS_CHAMPS = T + `
uniform sampler2D uS, uP, uU; uniform int uC, uK, uGn, uPlie; uniform float uDt; uniform vec2 uL;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); float a = texelFetch(uS, p, 0)[uC], b = texelFetch(uP, p, 0)[uC], u = uPlie > 0 ? texelFetch(uU, ivec2(p.x, p.y >> 1), 0)[p.y & 1] : texelFetch(uU, p, 0)[uK];
  // état tout juste écrit (greffe, retour, sauvegarde) : pas de passé, on montre ce que la loi s'apprête à faire
  if (uGn > 0){ float d = (u - uL.x)/uL.y, q = max(0., 1. - d*d/9.), g = uGn == 2 ? exp(-.5*d*d)*2. - 1. : uGn == 3 ? (abs(d) <= 1. ? 1. : -1.) : q*q*q*q*2. - 1.; b = a; a = clamp(a + uDt*g, 0., 1.); }
  o = vec4(uGn > 0 ? b : a, u/uL.x, clamp((a - b) / uDt, -1., 1.), 1.); }`;
  const FS_MELE = T + `
uniform sampler2D uA, uB; uniform float uK;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = mix(texelFetch(uA, p, 0), texelFetch(uB, p, 0), uK); }`;
  /* champ lissé, à demi-définition : (A lissé, naissance, défaite, A) ; le rayon du lissage suit R */
  const FS_LISSE = T + `
uniform sampler2D uV; uniform vec2 uG; uniform float uR;
void main(){ vec4 s = vec4(0.); float p = 0.; vec2 e = uR*.085/uG;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){ if (abs(i) + abs(j) > 2) continue; vec2 d = vec2(i, j); float w = exp(-dot(d, d)*.36); vec4 v = texture(uV, vUv + d*e); s += w*vec4(v.x, max(v.z, 0.), max(-v.z, 0.), 0.); p += w; }
  o = s/p; }`;
  /* mouvement apparent de la forme, à la définition / 8 : sommes de ∇A∇Aᵀ et ∇A·δ, puis résolution sur un voisinage */
  const FS_TENSEUR = T + `
uniform sampler2D uL; uniform vec2 uE; uniform int uQ;
void main(){ vec4 s = vec4(0.);
  for (int k = 0; k < 4; k++){ vec2 q = vUv + (vec2(float(k & 1), float(k >> 1)) - .5)*uE*4.; vec4 c = textureLod(uL, q, 0.);
    vec2 g = vec2(textureLod(uL, q + vec2(uE.x, 0.), 0.).x - textureLod(uL, q - vec2(uE.x, 0.), 0.).x, textureLod(uL, q + vec2(0., uE.y), 0.).x - textureLod(uL, q - vec2(0., uE.y), 0.).x)*.25;
    float t = c.y - c.z; s += uQ == 0 ? vec4(g.x*g.x, g.x*g.y, g.y*g.y, g.x*t) : vec4(g.y*t, c.x, 0., 0.); }
  o = uQ == 0 ? s*64. : vec4(s.x*64., s.y*.25, 0., 1.); }`;
  const FS_ALLURE = T + `
uniform sampler2D uA, uB; uniform vec2 uE;
void main(){ vec4 a = vec4(0.); vec2 b = vec2(0.);
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){ vec2 d = vec2(i, j); float w = exp(-dot(d, d)*.24); a += w*texture(uA, vUv + d*uE); b += w*texture(uB, vUv + d*uE).xy; }
  float e = .002 + .002*(a.x + a.z), xx = a.x + e, yy = a.z + e, D = xx*yy - a.y*a.y; vec2 v = -vec2(yy*a.w - a.y*b.x, xx*b.x - a.y*a.w)/D;
  // et l'orientation dominante de la pente, en angle double : lisse, sans étoile là où la pente s'annule ; sa longueur dit la cohérence
  o = vec4(clamp(v, -40., 40.), vec2(a.x - a.z, 2.*a.y)/(a.x + a.z + .02)); }`;

  /* ── lecture B-spline : seize cellules, valeur, pentes, courbures ── */
  const SPLINE = `
void poids(vec2 f, out vec4 wx, out vec4 wy, out vec4 dx, out vec4 dy){
  vec2 g = 1. - f, f2 = f*f, f3 = f2*f, g2 = g*g; vec2 a = g2*g/6., b = (4. - 6.*f2 + 3.*f3)/6., d = f3/6., c = 1. - a - b - d;
  wx = vec4(a.x, b.x, c.x, d.x); wy = vec4(a.y, b.y, c.y, d.y);
  vec2 p = -.5*g2, q = 1.5*f2 - 2.*f, s = .5*f2, r = -p - q - s; dx = vec4(p.x, q.x, r.x, s.x); dy = vec4(p.y, q.y, r.y, s.y); }
void spline(sampler2D s, vec2 c, ivec2 m, out vec4 v, out vec4 gx, out vec4 gy){
  vec2 p = c - .5, i = floor(p); vec4 wx, wy, dx, dy; poids(p - i, wx, wy, dx, dy); ivec2 b = ivec2(i); v = gx = gy = vec4(0.);
  for (int j = 0; j < 4; j++){ vec4 r = vec4(0.), q = vec4(0.);
    for (int k = 0; k < 4; k++){ vec4 t = texelFetch(s, (b + ivec2(k - 1, j - 1)) & m, 0); r += wx[k]*t; q += dx[k]*t; }
    v += wy[j]*r; gx += wy[j]*q; gy += dy[j]*r; } }
void splineC(sampler2D s, vec2 c, ivec2 m, out vec4 v, out vec4 gx, out vec4 gy, out vec3 cx){
  vec2 p = c - .5, i = floor(p), f = p - i; vec4 wx, wy, dx, dy; poids(f, wx, wy, dx, dy); ivec2 b = ivec2(i); v = gx = gy = vec4(0.); cx = vec3(0.);
  vec4 hx = vec4(1. - f.x, 3.*f.x - 2., 1. - 3.*f.x, f.x), hy = vec4(1. - f.y, 3.*f.y - 2., 1. - 3.*f.y, f.y);
  for (int j = 0; j < 4; j++){ vec4 r = vec4(0.), q = vec4(0.); float h = 0.;
    for (int k = 0; k < 4; k++){ vec4 t = texelFetch(s, (b + ivec2(k - 1, j - 1)) & m, 0); r += wx[k]*t; q += dx[k]*t; h += hx[k]*t.x; }
    v += wy[j]*r; gx += wy[j]*q; gy += dy[j]*r; cx += vec3(wy[j]*h, dy[j]*q.x, hy[j]*r.x); } }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

  /* ── l'eau : noire, une clarté qui tombe d'en haut, une neige lointaine et floue ── */
  const FS_EAU = T + `
uniform vec2 uVue, uCentre; uniform float uZoom, uT, uR, uStyle;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1,0)), f.x), mix(h1(i + vec2(0,1)), h1(i + vec2(1,1)), f.x), f.y); }
void main(){
  vec2 q = (gl_FragCoord.xy - .5*uVue) / min(uVue.x, uVue.y), m = vec2(uCentre.x, -uCentre.y) / uR; float haut = vUv.y;
  vec3 c = mix(vec3(.00015, .0003, .0008), vec3(.0004, .0021, .0044), haut*haut);
  float an = q.x / (2.3 - q.y) * 9., r = br(vec2(an*1.6 + uT*.03, uT*.05)) * br(vec2(an*3.7 - uT*.04, 7. + uT*.03));
  c += vec3(.0011, .0052, .0092) * smoothstep(.16, .8, r) * haut * haut * (1. - .6*uStyle);
  // nappes : un voile de brume à peine bleu, qui glisse moins vite que la forme
  float b = br(q*1.5 + m*.10 + vec2(uT*.012, -uT*.008)); c += vec3(.0007, .0021, .0042) * b*b;
  // la neige du fond, hors du point : plus elle est loin, plus elle est large, pâle et lente
  for (int k = 0; k < 2; k++){
    float z = float(k), g = 4.6 - 1.9*z; vec2 p = q*g + m*(.10 + .12*z)*g*.62 + vec2(uT*.02, -uT*.014)*(1. + z) + z*17.3, i = floor(p), f = fract(p) - .5, h = h2(i + z*31.); float a = h1(i + 3.7*z + 5.);
    if (a < .55) continue;
    float ray = mix(.045, .17, h.x*h.x), d = length(f - (h - .5)*(1. - 2.*ray)*.98)/ray, disque = smoothstep(1., .55, d)*(.75 + .25*smoothstep(.3, .9, d));
    c += mix(vec3(.05, .14, .20), vec3(.05, .09, .22), h.y) * disque * .030 * (.12/ray)*(a - .5) * (.7 + .3*sin(uT*.4 + a*40.));
  }
  o = vec4(c, 1.);
}`;

  /* ── les corps, tuile par tuile ── */
  const VS_TUILES = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uL; uniform vec2 uG, uVue, uCentre; uniform float uZoom; uniform ivec4 uCopies;   // tuiles l, h ; copies l, h
out vec2 vD;
void main(){
  int n = uCopies.x*uCopies.y, k = gl_InstanceID % n, cp = gl_InstanceID / n; vec2 t = vec2(k % uCopies.x, k / uCopies.x), pas = uG/vec2(uCopies.xy), mi = (t + .5)*pas;
  float a = 0.; for (int i = 0; i < 9; i++) a = max(a, textureLod(uL, (mi + (vec2(i % 3, i / 3) - 1.)*pas*.9)/uG, 2.).x);
  vec2 d = mi - uCentre; d -= uG*floor(d/uG + .5); d += (vec2(cp % uCopies.z, cp / uCopies.z) - floor(.5*vec2(uCopies.zw - 1) + .5))*uG;
  vD = d + (vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5)*pas;
  gl_Position = a < .003 ? vec4(3., 3., 0., 1.) : vec4(vec2(vD.x, -vD.y)*uZoom/(.5*uVue), 0., 1.);
}`;
  const CORPS_TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 vD; out vec4 o;
` + SPLINE + `
uniform sampler2D uEau, uV, uL, uPeau, uTrame, uAllure; uniform float uPhase; uniform vec2 uVue, uCentre, uG, uBrume; uniform float uZoom, uR, uT; uniform vec3 uTeinte[4];
vec3 eau(vec2 px){ return texture(uEau, clamp(px/uVue, .002, .998)).rgb; }
float brume(){ vec2 b = 1. - smoothstep(.27, .49, abs(vD)/uG)*uBrume; float f = b.x*b.y; return f*f; }   // au carré : l'œil voit encore très bien 5 % de lumière

// le grain attaché au corps : un bruit étiré le long de l'orientation dominante de la pente, comme les fibres d'un muscle.
// Il est ajouté au dessin (Lenia ne le calcule pas) ; le champ lui donne sa direction, sa place et sa lumière.
vec3 grain(vec2 c){
  vec4 D = texture(uPeau, c/uG); vec2 q2 = texture(uAllure, c/uG).zw; float coh = length(q2), an = .5*atan(q2.y, q2.x + 1e-5); vec2 dir = vec2(cos(an), sin(an));
  float px = uR*uZoom, e = 1./(uR*.022*512.), k = smoothstep(.18, .32, uPhase)*(1. - smoothstep(.68, .82, uPhase)), fort = smoothstep(11., 60., px)*mix(1., .5, smoothstep(75., 150., px))*smoothstep(.10, .45, coh); vec3 r = vec3(0.); int saut = px < 48. ? 3 : 1;
  for (int f = 0; f < 2; f++){ float poids = f == 0 ? k : 1. - k; if (poids < .01) continue; vec2 q = (c - (f == 0 ? D.xy : D.zw))*e + float(f)*.37; float s = 0., p = 0.;
    if (fort > .02) for (int i = -6; i <= 6; i += saut){ float t = float(i)/7., w = 1. - t*t; s += w*textureLod(uTrame, q + dir*(float(i)*uR*.034*e), 0.).r; p += w; } else p = 1., s = .5;
    r += poids*vec3((s/p - .5)*(saut > 1 ? 8. : 13.)*fort, textureLod(uTrame, q*.60 + .21, 0.).g, textureLod(uTrame, q*.21, 0.).b); }
  return r; }
// trait posé sur la ligne de crête (sens > 0) d'un champ : distance à la ligne d'après la courbure principale
float ligne(vec2 g, vec3 h, float sens, float large, float seuil){
  float t = .5*(h.x + h.z), r = sqrt(.25*(h.x - h.z)*(h.x - h.z) + h.y*h.y), l = sens > 0. ? t - r : t + r; if (l*sens > -1e-5) return 0.;
  vec2 e = abs(h.y) > 1e-6 ? normalize(vec2(h.y, l - h.x)) : (abs(h.x - l) < abs(h.z - l) ? vec2(1., 0.) : vec2(0., 1.));
  float d = dot(g, e)/l, autre = sens > 0. ? t + r : t - r; return exp(-d*d/(large*large))*smoothstep(seuil, seuil*4., -l*sens)*smoothstep(1., .35, abs(autre/l)); }
`;
  const FS_GELEE = CORPS_TETE + `
vec3 ciel(vec3 r, float k){ float h = -r.y; return mix(vec3(.002, .008, .020), vec3(.13, .40, .62), smoothstep(-.1, 1., h)) + vec3(.8, .95, 1.)*smoothstep(.84, .99, dot(r, normalize(vec3(-.42, -.78, .46))))*.9*k; }
void main(){
  vec2 ou = uCentre + vD; ivec2 m = ivec2(uG) - 1; vec4 v, vx, vy, s, sx, sy; vec3 K;
  float loin = textureLod(uL, ou/uG, 2.).x; if (loin < .003) discard;
  splineC(uL, ou*.5, (ivec2(uG) >> 1) - 1, s, sx, sy, K);
  if (uZoom > 3.) spline(uV, ou, m, v, vx, vy);
  else { vec2 e = 1./uG, c = ou*e; v = textureLod(uV, c, 0.); vx = textureLod(uV, c + vec2(e.x, 0.), 0.) - v; vy = textureLod(uV, c + vec2(0., e.y), 0.) - v; }   // de loin, la B-spline ne se distingue plus
  vec3 voile = uTeinte[0], chair = uTeinte[1], nait = uTeinte[2], braise = uTeinte[3];
  float a = clamp(v.x, 0., 1.), u = v.y, am = s.x, n = s.y, d = s.z, brm = brume();
  vec2 gm = vec2(sx.x, sy.x)*.5*uR, gu = vec2(vx.y, vy.y)*uR, ga = vec2(vx.x, vy.x)*uR; vec3 kr = K*.25*uR*uR;
  // le voile : tendu là où le voisinage approche la bonne mesure, et jamais loin de la matière
  float tient = smoothstep(.004, .045, loin + am*.5), vl = smoothstep(.64, .92, u)*tient, bord = 4.*vl*(1. - vl), front = 4.*a*(1. - a);
  // une goutte de gelée : l'épaisseur monte vite au bord puis s'arrondit
  float ga1 = 1. - am, ep = .16*vl + .95*am*(1. - .35*am);
  vec2 pente = gm*(.10 + .30*ga1*ga1) + gu*.07*vl + ga*.040;
  vec3 N = normalize(vec3(-pente, 1.)), L = normalize(vec3(-.42, -.78, .46)), H = normalize(L + vec3(0., 0., 1.));
  float rase = 1. - N.z, corps = clamp(vl + am*1.4, 0., 1.), jour = .5 + .5*dot(N, L), contre = clamp(.5 - .5*dot(N, L), 0., 1.); jour *= jour;
  vec3 gr = grain(ou); float fib = clamp(.5 + .5*gr.x, 0., 1.), fin = .22 + 1.50*fib*fib, nuage = .55 + .9*gr.z;
  // ce qu'on voit à travers : l'eau, déviée et teintée
  vec2 px = gl_FragCoord.xy, dev = vec2(N.x, -N.y)*(.30 + ep)*uR*uZoom*.75; float passe = exp(-ep*1.35 - bord*.12);
  vec3 c = (vec3(eau(px + dev*.92).r, eau(px + dev).g, eau(px + dev*1.09).b) - eau(px))*passe*corps;
  vec3 profond = mix(voile, voile*.45 + braise*.40, .8*(1. - jour));
  // la gelée : sombre au cœur, claire là où le regard la traverse en biais
  float limbe = 1. - exp(-1.9*rase); limbe *= limbe;
  c += voile*vl*(.012 + .046*jour)*mix(1., fin, .55)*nuage + profond*vl*(1. - am)*.016*nuage + profond*am*am*(.008 + .040*jour) + profond*contre*contre*am*.050;
  c += mix(voile, chair, .35 + .5*jour)*limbe*corps*(.030 + .42*jour)*fin + mix(voile, braise, .35)*limbe*contre*corps*.12;
  // le bord du voile, mince comme une soie
  c += mix(voile, chair, .45)*bord*bord*(.020 + .14*jour)*(.4 + .6*smoothstep(.2, 2.4, length(gu)));
  // nervures : les lignes de crête de la matière
  float w = max(uR*.022, .62/uZoom), nerf = ligne(gm/uR, kr/(uR*uR), 1., w, 1.6/(uR*uR));
  c += mix(voile, chair, .7)*nerf*(.022 + .11*jour + .34*n)*smoothstep(.04, .3, am)*(.25 + .8*nuage);
  // ce qui naît éclaire la gelée de l'intérieur ; ce qui se défait rougeoie à peine
  c += nait*(n*n*.050 + n*.020)*nuage*mix(1., fin, .6) + mix(nait, chair, .15 + .4*fib)*front*n*(.040 + .33*n)*fin + braise*(d*d*.040*(.3 + am) + front*front*d*.040*fin) + voile*loin*.055 + mix(nait, voile, .5)*n*.030;
  // granules : quelques grains dans l'épaisseur, plus vifs là où la matière croît
  c += mix(chair, nait, .35)*gr.y*gr.y*corps*(.05 + .16*am + 1.5*n)*(.35 + jour);
  // film mince et reflets
  vec3 irise = .5 + .5*cos(6.2832*(ep*.8 + rase*1.1 + u*.16 + vec3(.48, .40, .12))), r = reflect(vec3(0., 0., -1.), N);
  c += ciel(r, smoothstep(.15, .5, am))*(.02 + .98*pow(rase, 2.4))*corps*mix(vec3(1.), irise*1.7, .55)*.70 + irise*voile*bord*.030;
  // la peau mouillée est plus bombée que la masse : son reflet reste un trait
  vec3 Np = normalize(vec3(-(gm*(.42 + .75*ga1) + gu*.10*vl + ga*.05) - (gr.x*normalize(gu + 1e-4).yx*vec2(-1., 1.))*.05, 1.)); float hn = max(dot(Np, H), 0.);
  c += vec3(.80, .95, 1.)*(pow(hn, 340.)*.95 + pow(hn, 60.)*.050)*smoothstep(.16, .5, am)*smoothstep(.03, .16, 1. - Np.z)*(.35 + .65*fib);
  o = vec4(max(c, -.02)*brm, mix(1., passe, corps*brm));
}`;
  /* le corps est presque noir ; ce qui luit, ce sont des points FIXES dans l'eau, qui s'allument quand la forme les traverse : rien ne se déplace, sauf la forme */
  const FS_NUIT = CORPS_TETE + `
void main(){
  vec2 ou = uCentre + vD; vec4 s, sx, sy, v, vx, vy; vec3 K; splineC(uL, ou*.5, (ivec2(uG) >> 1) - 1, s, sx, sy, K);
  float loin = textureLod(uL, ou/uG, 2.).x; if (s.x < .001 && loin < .0015) discard;
  spline(uV, ou, ivec2(uG) - 1, v, vx, vy);
  vec3 voile = uTeinte[0], chair = uTeinte[1], nait = uTeinte[2], braise = uTeinte[3];
  float vl = smoothstep(.64, .92, v.y)*smoothstep(.004, .045, textureLod(uL, ou/uG, 2.).x + s.x*.5), bord = 4.*vl*(1. - vl), w = max(uR*.018, .62/uZoom), nerf = ligne(vec2(sx.x, sy.x)*.5, K*.25, 1., w, 1.6/(uR*uR));
  vec3 e = voile*bord*bord*.050 + chair*nerf*(.05 + .30*s.y) + voile*s.x*.022 + nait*s.y*s.y*.10 + braise*s.z*s.z*.020;
  float p = uR*.15; vec2 i0 = floor(ou/p);
  for (int k = 0; k < 9; k++){
    vec2 i = i0 + vec2(k % 3, k / 3) - 1., g = mod(i, ceil(uG/p)), j = vec2(h21(g + 3.1), h21(g + 7.7)) - .5, c = (i + .5 + j*.8)*p;
    float f = h21(g + 1.3), r = max(p*mix(.09, .24, f*f), .8/uZoom), t = length(ou - c)/r; if (t > 4.) continue;
    vec4 q = textureLod(uV, c/uG, 0.); float pn = max(q.z, 0.), pd = max(-q.z, 0.);
    e += (nait*pn*(.35 + 1.6*pn) + braise*pd*pd*.55 + chair*q.x*.05)*(exp(-t*t*1.5) + .10*exp(-t*.9)*(1. - smoothstep(2., 4., t)))*(.35 + 1.3*f);
  }
  float b = brume(); o = vec4(e*b, 1. - .7*vl*b);
}`;
  const FS_NACRE = CORPS_TETE + `
void main(){
  vec2 ou = uCentre + vD; vec4 s, sx, sy, v, vx, vy; vec3 K; splineC(uL, ou*.5, (ivec2(uG) >> 1) - 1, s, sx, sy, K); spline(uV, ou, ivec2(uG) - 1, v, vx, vy);
  if (v.x < .004 && v.y < .55) discard;
  vec3 voile = uTeinte[0], chair = uTeinte[1]; float a = clamp(v.x, 0., 1.), corps = smoothstep(.03, .32, a), vl = smoothstep(.64, .92, v.y)*smoothstep(.004, .045, textureLod(uL, ou/uG, 2.).x + s.x*.5);
  vec3 N = normalize(vec3(-(vec2(vx.x, vy.x)*.30 + vec2(sx.x, sy.x)*.24)*uR, 1.)), L = normalize(vec3(-.42, -.78, .46)), H = normalize(L + vec3(0., 0., 1.));
  float rase = 1. - N.z, w = max(uR*.02, .62/uZoom), nerf = ligne(vec2(sx.x, sy.x)*.5, K*.25, 1., w, 1.6/(uR*uR)); vec3 film = .5 + .5*cos(6.2832*(a*.6 + rase*1.3 + v.y*.35 + vec3(0., .31, .62)));
  vec3 c = mix(chair, film*chair, .7)*(.02 + .42*pow(.5 + .5*dot(N, L), 3.)) + film*pow(rase, 1.3)*.70 + pow(max(dot(N, H), 0.), 80.)*.9 + film*nerf*.10;
  vec3 e = voile*film*.10*vl; float b = brume(); o = vec4(mix(e, c, corps)*b, 1. - max(corps, vl*.7)*b);
}`;
  // inferno approché (Matt Zucker, CC0) : une échelle de valeurs, monotone, sans aucun relief, une case par cellule
  const FS_VALEURS = (n) => T + `
uniform sampler2D ${suite(n).map((i) => 'uV' + i).join(', ')}; uniform vec2 uVue, uCentre, uG, uBrume; uniform float uZoom;
vec3 echelle(float t){ const vec3 c0=vec3(.00022,.00165,-.01948),c1=vec3(.10651,.56396,3.93271),c2=vec3(11.60249,-3.97285,-15.94239),c3=vec3(-41.70400,17.43640,44.35415),c4=vec3(77.16294,-33.40236,-81.80731),c5=vec3(-71.31943,32.62606,73.20952),c6=vec3(25.13113,-12.24267,-23.07033);
  return clamp(c0+t*(c1+t*(c2+t*(c3+t*(c4+t*(c5+t*c6))))), 0., 1.); }
void main(){
  vec2 d = (gl_FragCoord.xy - .5*uVue)/uZoom; d.y = -d.y; ivec2 p = ivec2(floor(uCentre + d)) & (ivec2(uG) - 1); float a = 0.;
  ${suite(n).map((i) => `a = max(a, texelFetch(uV${i}, p, 0).x);`).join(' ')}
  vec2 b = 1. - smoothstep(.499, .5, abs(d)/uG)*uBrume;
  o = vec4(pow(echelle(clamp(a, 0., 1.)), vec3(2.2))*b.x*b.y, 1.);
}`;

  /* ── le sillage : une nappe d'eau incompressible (grille / 4), poussée par la vitesse des formes ; xy vitesse (cellules/s), w : corps ── */
  const FS_NAPPE = (n) => T + `
uniform sampler2D uW, uP, ${suite(n).map((i) => `uL${i}, uA${i}`).join(', ')}; uniform vec2 uG, uX; uniform float uDt, uAllure;
void main(){
  vec4 z = texture(uW, vUv); vec2 v = texture(uW, vUv - z.xy*uDt/uG).xy;
  v -= .5*vec2(texture(uP, vUv + vec2(uX.x, 0.)).x - texture(uP, vUv - vec2(uX.x, 0.)).x, texture(uP, vUv + vec2(0., uX.y)).x - texture(uP, vUv - vec2(0., uX.y)).x);
  vec2 k = .25*(texture(uW, vUv + vec2(uX.x, 0.)).xy + texture(uW, vUv - vec2(uX.x, 0.)).xy + texture(uW, vUv + vec2(0., uX.y)).xy + texture(uW, vUv - vec2(0., uX.y)).xy) - z.xy;
  v = (v + k*min(.5, uDt*1.6))*exp(-uDt/2.6); float c = 0., q;
  ${suite(n).map((i) => `q = smoothstep(.05, .30, texture(uL${i}, vUv).x); v = mix(v, texture(uA${i}, vUv).xy*uAllure, q*min(1., uDt*14.)); c = max(c, q);`).join('\n  ')}
  o = vec4(clamp(v, -400., 400.), 0., c);
}`;
  const FS_PRESSION = T + `
uniform sampler2D uW, uP; uniform vec2 uX;
void main(){ vec4 a = vec4(texture(uP, vUv + vec2(uX.x, 0.)).x, texture(uP, vUv - vec2(uX.x, 0.)).x, texture(uP, vUv + vec2(0., uX.y)).x, texture(uP, vUv - vec2(0., uX.y)).x);
  float d = .5*(texture(uW, vUv + vec2(uX.x, 0.)).x - texture(uW, vUv - vec2(uX.x, 0.)).x + texture(uW, vUv + vec2(0., uX.y)).y - texture(uW, vUv - vec2(0., uX.y)).y);
  o = vec4((a.x + a.y + a.z + a.w - d)*.25); }`;
  const H4 = 'vec4 h4(vec2 p){ vec4 q = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }';
  const FS_GRAINS = T + `
uniform sampler2D uP, uW; uniform vec2 uG; uniform float uDt, uT, uR, uInit; ${H4}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy); vec4 s = h4(vec2(p) + 7.); if (uInit > .5){ o = vec4(s.xy*uG, 0., 0.); return; }
  vec4 g = texelFetch(uP, p, 0), w = texture(uW, g.xy/uG); vec2 q = g.xy/uR, lent = vec2(sin(q.y*.9 + uT*.11 + s.x*2.), cos(q.x*.8 - uT*.09 + s.y*2.) - .25)*.04*uR;
  g.xy += (w.xy*(.75 + .4*s.z) + lent)*uDt; g.xy -= uG*floor(g.xy/uG);
  g.z = max(g.z*exp(-uDt/(.8 + 2.6*s.w*s.w)), smoothstep(.42, 1.45, length(w.xy)/uR)); g.w = mix(g.w, w.w, min(1., uDt*8.)); o = g;
}`;
  /* coordonnées de la gelée : D = chemin parcouru par la forme depuis la dernière remise à zéro, deux phases qui se relaient (x − D suit le corps) */
  const FS_PEAU = T + `
uniform sampler2D uP, uA, uL; uniform vec2 uG; uniform float uTemps; uniform vec2 uZero;
void main(){ vec2 v = texture(uA, vUv).xy*uTemps; vec4 d = texture(uP, vUv - v/uG); d = (d + v.xyxy)*vec4(uZero.xx, uZero.yy); o = d*step(.0015, textureLod(uL, vUv, 2.).x); }`;
  const PIED = 'vec2 d = g.xy - uCentre; d -= uG*floor(d/uG + .5); vec2 e = vec2(d.x, -d.y)*uZoom/(.5*uVue), bz = 1. - smoothstep(.27, .49, abs(d)/uG)*uBrume;';
  const VS_POINTS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uP; uniform vec2 uG, uVue, uCentre, uBrume; uniform float uZoom, uR, uT, uStyle; out vec3 vC; flat out float vR; flat out float vFlou; ${H4}
void main(){
  ivec2 p = ivec2(gl_VertexID & 63, gl_VertexID >> 6); vec4 g = texelFetch(uP, p, 0), s = h4(vec2(p) + 91.); ${PIED} float r, k; vFlou = 0.;
  // plancton : presque éteint au repos, il s'allume dans le remous
  r = uR*uZoom*mix(.011, .034, s.x*s.x); float pal = .5 + .5*sin(uT*(.5 + s.y) + s.z*40.), rare = smoothstep(.80, 1., s.z);
  vC = vec3(.10, .20, .25)*(.012 + .36*rare*pal) + mix(vec3(.04, .42, 1.), vec3(.28, 1., .80), s.w*s.w)*g.z*g.z*(.05 + 2.6*g.z*g.z)*(.4 + 1.2*s.y)*(.9 + uStyle*1.1); vC *= 1. - .98*smoothstep(.0, .6, g.w);
  vR = max(r, .75); k = min(1., r*r/.5625); vC *= k*bz.x*bz.y; gl_PointSize = vR*6. + 1.;
  gl_Position = vec4(abs(e.x) > 1.1 || abs(e.y) > 1.1 || max(vC.r, max(vC.g, vC.b)) < .0008 ? vec2(3.) : e, 0., 1.);
}`;
  /* quelques poussières tout près de l'œil, hors du point */
  const VS_PRES = `#version 300 es
precision highp float; uniform vec2 uVue, uCentre; uniform float uR, uT; out vec3 vC; flat out float vR; flat out float vFlou; ${H4}
void main(){ vec4 s = h4(vec2(float(gl_VertexID)*3.7, 12.)); float mn = min(uVue.x, uVue.y); vec2 a = uVue/mn, q = s.xy*a*1.5 + vec2(-uCentre.x, uCentre.y)/uR*(.20 + .14*s.z) + vec2(uT*.010, uT*.006); q = mod(q, a*1.5) - .25*a;
  vR = mn*mix(.012, .034, s.w); vFlou = 1.; gl_PointSize = vR*2.; gl_Position = vec4(q/a*2. - 1., 0., 1.); vC = mix(vec3(.05, .16, .22), vec3(.09, .10, .24), s.z)*.045*(.6 + .4*sin(uT*.5 + s.x*30.)); }`;
  const FS_POINT = `#version 300 es
precision highp float; in vec3 vC; flat in float vR; flat in float vFlou; out vec4 o;
void main(){ vec2 p = gl_PointCoord - .5; if (vFlou > .5){ float d = length(p)*2.; o = vec4(vC*(1. - smoothstep(.72, 1., d))*(.7 + .3*smoothstep(.2, .9, d)), 0.); return; }
  p *= vR*6. + 1.; float d = dot(p, p)/(vR*vR); o = vec4(vC*(exp(-d*1.4) + .10*exp(-d*.4))*(1. - smoothstep(4., 9., d)), 0.); }`;
  const fsFin = () => T + TIRAGE.GLSL.agx + `
uniform sampler2D uS, uB; uniform float uHalo, uExpo, uT, uBrut;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 c = max(texture(uS, vUv).rgb, 0.);
  if (uBrut > .5){ o = vec4(pow(c, vec3(1./2.2)), 1.); return; }
  c = (c + texture(uB, vUv).rgb * uHalo) * uExpo;
  float pic = max(c.r, max(c.g, c.b)), ep = pic < .6 ? pic : .6 + (pic - .6)/(1. + (pic - .6)/.55);   // épaule qui garde la teinte
  vec3 d = mix(c * (ep / max(pic, 1e-5)), agx(c), .14);
  vec2 v = vUv - .5; d *= 1. - .5*dot(v, v);
  d = pow(max(d, 0.), vec3(1./2.2)); d += (hash(gl_FragCoord.xy + fract(uT)*91.7) - .5) / 255.;
  o = vec4(clamp(d, 0., 1.), 1.);
}`;

  function creer(gl) {
    const C = LO.noyau.vgl(gl), TI = TIRAGE.creer(C, { niveaux: 6 }), P = {};
    // chaque programme n'est compilé que la première fois qu'il sert
    const prog = (nom, vs, fs) => P[nom] || (P[nom] = C.programme(vs, typeof fs === 'function' ? fs() : fs, nom));
    const vao = gl.createVertexArray();
    let taille = '', couches = [], W = null, Pr = null, G = null, trame = null, phase = 0, vus = null, eau = null, scene = null, defini = '', vierge = true, avantTemps = null, allure = 0, tourne = 0, anciens = false;

    /* grain de la gelée, tiré une fois pour toutes (graine fixe) : r bruit fin, g grains clairs, b nuages */
    function faireTrame() {
      const N = 512, al = LO.noyau.alea(643), d = new Uint8Array(N * N * 4), v = new Float32Array(N * N), g = new Float32Array(N * N), b = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) v[i] = al();
      for (let k = 0; k < 2600; k++) { const x0 = al() * N, y0 = al() * N, r = 1.1 + 2.1 * al() * al(), f = 0.25 + 0.75 * al(), q = Math.ceil(r * 3); for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) { const X = Math.floor(x0) + x, Y = Math.floor(y0) + y, e = Math.exp(-((X + .5 - x0) ** 2 + (Y + .5 - y0) ** 2) / (r * r)), i = (Y & N - 1) * N + (X & N - 1); g[i] = Math.max(g[i], e * f); } }
      for (const [M, p] of [[8, .5], [16, .3], [32, .2]]) { const t = Float32Array.from({ length: M * M }, al), e = N / M, li = (a) => a * a * (3 - 2 * a); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / e, Y = y / e, i = X | 0, j = Y | 0, fx = li(X - i), fy = li(Y - j), at = (a, c) => t[(c % M) * M + a % M]; b[y * N + x] += p * ((at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy); } }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, l = y * N + ((x + 1) & N - 1), h = ((y + 1) & N - 1) * N + x; d[i * 4] = 255 * (v[i] * .4 + v[l] * .3 + v[h] * .3); d[i * 4 + 1] = 255 * g[i]; d[i * 4 + 2] = 255 * b[i]; d[i * 4 + 3] = 255; }
      return C.texture(N, N, { donnees: d, repete: true });
    }
    function liberer() { couches.forEach((k) => { for (const x in k) C.liberer(k[x]); }); couches = []; for (const x of [W, Pr, G]) if (x) C.liberer(x); W = Pr = G = null; }
    function preparer(m) {
      const cle = [m.l, m.h, m.canaux].join(); if (cle === taille) return;
      liberer(); taille = cle; vus = null; vierge = true; anciens = false;
      const f = { format: 'rgba16f', repete: true }, l = m.l, h = m.h;
      couches = suite(m.canaux).map(() => ({ a: C.cible(l, h, f), b: C.cible(l, h, f), v: C.cible(l, h, f), s: C.cible(l >> 1, h >> 1, Object.assign({ mip: true }, f)), t1: C.cible(l >> 3, h >> 3, f), t2: C.cible(l >> 3, h >> 3, f), al: C.cible(l >> 3, h >> 3, f), p: C.double(l >> 2, h >> 2, f) }));
      W = C.double(l >> 2, h >> 2, f); Pr = C.double(l >> 2, h >> 2, Object.assign({}, f, { format: 'r16f' }));
      G = C.double(64, 64, { format: 'rgba32f', filtre: 'proche' });
      for (const d of [W, Pr, G].concat(couches.map((k) => k.p))) for (const c of [d.lire, d.ecrire]) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function definir(w, h) {
      const cle = w + ',' + h; if (cle === defini) return; defini = cle;
      if (scene) C.liberer(scene); if (eau) C.liberer(eau);
      TI.taille(w, h); scene = C.cible(w, h, { format: 'rgba16f' }); eau = C.cible(Math.max(2, w >> 1), Math.max(2, h >> 1), { format: 'rgba16f' });
    }
    const teintes = (m, lois) => { const t = new Float32Array(m.canaux * 12); for (let c = 0; c < m.canaux; c++) { const nom = lois.noms && lois.noms[c], e = LO.especes && LO.especes.liste.find((x) => nom && nom.startsWith(x.nom)); (TEINTES[e ? e.id : RANGS[c % RANGS.length]]).forEach((v, i) => t.set(v, c * 12 + i * 3)); } return t; };

    /* o : { cible, vue, centre, zoom, style, t, dt } du contrat, plus facultatifs :
       melange (0..1, entre l'état d'avant et l'état courant : fluidité seulement), echelle (définition interne), expo, plancton (0..1),
       couches ([0, 2…] : ne dessiner que celles-là), unique (une seule image de la cuve : au-delà, l'eau s'assombrit au lieu de se répéter),
       chrono(nom) appelé après chaque poste (mesures) */
    function dessiner(m, o) {
      const vue = o.vue, st = Math.max(0, STYLES.findIndex((s) => s.id === (o.style || 'gelee'))), dt = Math.max(0, Math.min(.1, o.dt || 0)), t = o.t || 0, top = o.chrono || (() => {});
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST);
      preparer(m);
      const lois = m.lois, tous = suite(couches.length), n = couches.length, sceau = m.revision, R = m.R, g = [m.l, m.h];
      const pChamps = prog('champs', null, FS_CHAMPS), pMele = prog('mele', null, FS_MELE);
      const neuf = !vus || vus.m !== m || vus.g !== sceau;
      if (neuf) {
        const suit = vus && vus.m === m && m.generation === vus.n + 1;
        for (const c of tous) {
          const k = couches[c], q = m.couche(c), x = k.a; k.a = k.b; k.b = x;
          C.passe(pChamps, k.b, { uS: q.tex, uP: q.avant, uU: q.u, uC: q.compo, uK: q.compoU, uPlie: q.plie ? 1 : 0, uDt: m.dt, uGn: q.frais ? q.gn : 0, uL: [q.mu, q.sigma] });
          // un saut de plusieurs générations, un retour, une greffe : pas de fondu entre deux états étrangers
          if (!suit) { C.passe(pMele, k.a, { uA: k.b, uB: k.b, uK: 1 }); anciens = false; }
        }
        vus = { m, g: sceau, n: m.generation };
      }
      top('champs');
      const mel = o.melange == null ? 1 : Math.max(0, Math.min(1, o.melange)), S = {}, champ = (c) => (mel >= 1 ? couches[c].b : couches[c].v);
      tourne++;
      for (const c of tous) {
        const k = couches[c]; S['uL' + c] = k.s; S['uA' + c] = k.al;
        // beaucoup de couches : une sur deux par image, l'autre garde un instant son relief d'avant
        if (n > 3 && anciens && !o.couches && (tourne + c) % 2) { if (mel < 1) C.passe(pMele, k.v, { uA: k.a, uB: k.b, uK: mel }); continue; }
        if (mel < 1) C.passe(pMele, k.v, { uA: k.a, uB: k.b, uK: mel });
        C.passe(prog('lisse', null, FS_LISSE), k.s, { uV: champ(c), uG: g, uR: R }); gl.bindTexture(gl.TEXTURE_2D, k.s.t); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null);
      }
      anciens = true;
      top('lissage');
      const teinte = teintes(m, lois), x4 = [4 / m.l, 4 / m.h], anime = st < 2 && !o.fixe;
      if (anime && (dt > 0 || vierge)) {
        // temps simulé écoulé depuis la dernière image : les granules avancent avec la forme, pas avec l'horloge
        const ici = m.generation - 1 + mel; let dg = avantTemps == null || vierge ? 0 : ici - avantTemps; avantTemps = ici; if (dg < 0 || dg > 40) dg = 0;
        allure += (dt > 0 ? dg * m.dt / dt - allure : 0) * Math.min(1, dt * 6);
        if (neuf || vierge) for (const c of tous) {
          const k = couches[c], e2 = [2 / m.l, 2 / m.h], pT = prog('tenseur', null, FS_TENSEUR);
          C.passe(pT, k.t1, { uL: k.s, uE: e2, uQ: 0 }); C.passe(pT, k.t2, { uL: k.s, uE: e2, uQ: 1 }); C.passe(prog('allure', null, FS_ALLURE), k.al, { uA: k.t1, uB: k.t2, uE: [8 / m.l, 8 / m.h] });
        }
        C.passe(prog('nappe' + n, null, () => FS_NAPPE(n)), W, Object.assign({ uW: W.lire, uP: Pr.lire, uG: g, uX: x4, uDt: dt, uAllure: allure }, S));
        for (let i = 0; i < 6; i++) C.passe(prog('pression', null, FS_PRESSION), Pr, { uW: W.lire, uP: Pr.lire, uX: x4 });
        C.passe(prog('grains', null, FS_GRAINS), G, { uP: G.lire, uW: W.lire, uG: g, uDt: dt, uT: t, uR: R, uInit: vierge ? 1 : 0 });
        // la peau avance avec la forme ; chaque phase repart de zéro quand elle est éteinte
        const avant = phase; phase = (phase + dg / 260) % 1; const z0 = phase < avant ? 0 : 1, z1 = avant < .5 && phase >= .5 ? 0 : 1;
        for (const c of tous) { const k = couches[c]; C.passe(prog('peau', null, FS_PEAU), k.p, { uP: k.p.lire, uA: k.al, uL: k.s, uG: g, uTemps: vierge ? 0 : dg * m.dt, uZero: [z0, z1] }); }
        vierge = false;
      }
      top('remous et grains');
      // la scène, en lumière linéaire, à une définition interne bornée
      const e = o.echelle || 1, w = Math.max(2, Math.round(vue[2] * e)), h = Math.max(2, Math.round(vue[3] * e)), z = o.zoom * w / vue[2];
      definir(w, h);
      // la cuve est plus petite que l'image : en version unique, ses bords se perdent dans le noir
      const brume = o.unique ? [w / z > m.l * .84 ? 1 : 0, h / z > m.h * .84 ? 1 : 0] : [0, 0], cadre = { uVue: [w, h], uCentre: o.centre, uZoom: z, uT: t, uR: R, uG: g, uBrume: brume };
      const visibles = o.couches || tous;
      if (st === 3) { const V = {}; tous.forEach((c) => { V['uV' + c] = visibles.includes(c) ? champ(c) : couches[visibles[0]].b; }); C.passe(prog('valeurs' + n, null, () => FS_VALEURS(n)), scene, Object.assign(V, cadre)); }
      else {
        C.passe(prog('eau', null, FS_EAU), eau, { uVue: [eau.w, eau.h], uCentre: o.centre, uZoom: z / 2, uT: t, uR: R, uStyle: st === 1 ? 1 : 0 });
        C.passe(prog('pose', null, T + 'uniform sampler2D uS; void main(){ o = texture(uS, vUv); }'), scene, { uS: eau });
        top('eau');
        const tl = m.l >> 3, th = m.h >> 3, kx = o.unique ? 1 : Math.ceil(w / z / m.l) + (w / z > m.l * .5 ? 1 : 0), ky = o.unique ? 1 : Math.ceil(h / z / m.h) + (h / z > m.h * .5 ? 1 : 0);
        const cx = kx % 2 ? kx : kx + 1, cy = ky % 2 ? ky : ky + 1, pC = prog(['gelee', 'nuit', 'nacre'][st], VS_TUILES, [FS_GELEE, FS_NUIT, FS_NACRE][st]);
        for (let i = visibles.length - 1; i >= 0; i--) {
          const c = visibles[i], k = couches[c];
          C.versCible(scene); C.utiliser(pC, Object.assign({ uEau: eau, uV: champ(c), uL: k.s, uPeau: k.p.lire, uAllure: k.al, uTrame: trame || (trame = faireTrame()), uPhase: phase, uTeinte: teinte.subarray(c * 12, c * 12 + 12) }, cadre)); gl.uniform4i(pC.u.uCopies, tl, th, cx, cy);
          gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.SRC_ALPHA, gl.ZERO, gl.ONE); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tl * th * cx * cy); gl.disable(gl.BLEND);
        }
        top('corps');
        const pl = o.plancton == null ? 1 : o.plancton, pP = prog('points', VS_POINTS, FS_POINT);
        if (anime) {
          C.versCible(scene); C.melange('add'); gl.bindVertexArray(vao);
          if (pl > 0) { C.utiliser(pP, Object.assign({ uP: G.lire, uStyle: st }, cadre)); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, Math.round(4096 * pl)); }
          if (pl > 0) { C.utiliser(prog('pres', VS_PRES, FS_POINT), cadre); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, 16); }
          C.melange(null);
        }
        top('points');
      }
      const halo = st === 3 ? null : TI.halo(scene, { seuil: [0.02, 0.5], poids: [.5, .8, 1, 1.1, 1, .8] });
      top('halo');
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(vue[0], vue[1], vue[2], vue[3]); gl.disable(gl.BLEND);
      C.utiliser(prog('fin', null, fsFin), { uS: scene, uB: halo || eau, uHalo: halo ? [.21, .22, .08, 0][st] : 0, uExpo: o.expo || [2.15, 1.5, 1.15, 1][st], uT: t, uBrut: st === 3 ? 1 : 0 });
      C.plein(); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      top('tirage');
    }
    return {
      preparer,   // les cibles peuvent être faites d'avance, avant que la carte ait une file de calculs
      dessiner,
      /* le champ lissé d'une couche (demi-définition, avec ses réductions), pour les sondes du banc (suivi, carte) */
      champ: (c) => couches[c || 0] && couches[c || 0].s, allure: (c) => couches[c || 0] && couches[c || 0].al,
      detruire() { liberer(); for (const x of [eau, scene, trame]) if (x) C.liberer(x); TI.liberer(); for (const k in P) C.liberer(P[k]); gl.deleteVertexArray(vao); },
    };
  }
  /* les programmes de la brique `tirage`, relevés sans rien compiler */
  const tirages = () => { const l = []; TIRAGE.creer({ gl: {}, programme: (...a) => { l.push(a); return null; }, texture: () => null, liberer() {} }, {}); return l; };
  const programmes = () => [FS_CHAMPS, FS_MELE, FS_LISSE, FS_TENSEUR, FS_ALLURE, FS_NAPPE(1), FS_PRESSION, FS_GRAINS, FS_PEAU, FS_EAU, T + 'uniform sampler2D uS; void main(){ o = texture(uS, vUv); }', fsFin()].map((f) => [null, f, 'verre'])
    .concat([[VS_TUILES, FS_GELEE, 'gelee'], [VS_POINTS, FS_POINT, 'points'], [VS_PRES, FS_POINT, 'pres']]).concat(tirages());
  LO.matieres.lenia = { programmes, styles: STYLES, teintes: TEINTES, creer,
    /* à montrer dans la fiche : ce qui est calculé, ce qui est ajouté */
    note: 'La silhouette, les côtes, les nervures et la nage viennent du calcul. Les fibres et les petits grains de la gelée sont ajoutés au dessin. Pour voir les seules valeurs, choisis « Le champ, tel quel ».' };
})(window.LO);

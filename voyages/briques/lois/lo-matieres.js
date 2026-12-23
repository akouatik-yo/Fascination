/* L'Aquarium des lois minuscules · les matières des automates et de Wireworld (le dessin seul : il lit le moteur,
   il n'écrit jamais dedans). Contrat : CONTRAT.md §4.

   Trois tampons de dessin, à la taille de la grille :
     mémoire  : (état, âge ou temps depuis la mort, traînée, naissance/disparition à l'instant) ; c'est ici, et ici
                seulement, que vivent les traces. La cellule réelle reste dessinée autrement que son souvenir.
     lumière  : la couleur que chaque cellule émet dans la matière choisie (avec réductions : la vue de loin)
     halos    : cinq flous de la lumière (1/2 à 1/32 : du liseré à la brume), relus en bicubique pour ne jamais laisser voir de carrés
   De près, chaque cellule est un objet calculé pixel par pixel (relief, reflets) ; de loin, la grille devient lumière
   et brume (ou encre et lavis). La bascule suit le nombre de pixels par cellule.

   Options de dessiner(), en plus du contrat : phase (0..1, avancement entre deux générations, pour les naissances),
   qualite ('eco' | 'normal' | 'beau'). */
(function (LO) {
  'use strict';

  const VS = `#version 300 es
void main(){ vec2 p = gl_VertexID==0 ? vec2(-1.,-1.) : (gl_VertexID==1 ? vec2(3.,-1.) : vec2(-1.,3.)); gl_Position = vec4(p,0.,1.); }`;
  const PRE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o;
`;

  /* ── mémoire ── */
  const FS_MEMO = PRE + `
uniform sampler2D uS, uM; uniform float uEch, uK, uDec; uniform int uNeuf, uWW;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  float s = floor(texelFetch(uS, c, 0).r * uEch + .5);
  vec4 m = floor(texelFetch(uM, c, 0) * 255. + .5);
  if (uNeuf == 1) m = vec4(s, 0., s == 1. ? 255. : 0., 0.);
  float avant = m.r;
  bool vit = s == 1., vivait = avant == 1.;
  float age = m.g, trace = m.b, ev = m.a;
  if (uK > 0.) {
    ev = vit && !vivait ? 255. : (!vit && vivait ? 128. : 0.);
    if (uWW == 1) age = s == avant ? min(255., age + uK) : 0.;
    else age = vit ? (vivait ? min(255., age + uK) : 0.) : (vivait ? 0. : min(255., age + uK));
    trace = vit ? 255. : floor(trace * pow(uDec, uK));
    if (uWW == 1) trace = s == 1. ? 255. : floor(m.b * pow(uDec, uK));
  } else {
    if (s != avant) { age = 0.; ev = vit ? 255. : 0.; }
    if (vit) trace = 255.; else if (vivait) trace = 0.;    // gommé : le souvenir part avec la cellule
  }
  o = vec4(s, age, trace, ev) / 255.;
}`;

  /* ── réductions floues (halos) ── */
  const FS_FLOU = PRE + `
uniform sampler2D uS; uniform vec2 uPas; uniform vec2 uTaille;
void main(){
  vec2 uv = gl_FragCoord.xy / uTaille;
  vec4 c = texture(uS, uv) * 4.;
  c += (texture(uS, uv + vec2(uPas.x, 0.)) + texture(uS, uv - vec2(uPas.x, 0.)) + texture(uS, uv + vec2(0., uPas.y)) + texture(uS, uv - vec2(0., uPas.y))) * 2.;
  c += texture(uS, uv + uPas) + texture(uS, uv - uPas) + texture(uS, uv + vec2(uPas.x, -uPas.y)) + texture(uS, uv + vec2(-uPas.x, uPas.y));
  o = c / 16.;
}`;

  /* ── commun aux affichages ── */
  const COMMUN = PRE + `
uniform sampler2D uM, uL, uH1, uH2, uH3, uH5, uB;
uniform vec4 uVue; uniform vec2 uCentre; uniform float uZoom, uT, uPhase;
uniform ivec2 uN; uniform int uTore, uQ;

float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
/* la trame de bruit (une texture, calculée une fois) : seize unités par tour ; r, g nuages, b grain moyen, a grain fin.
   nf : p est la grille multipliée par e, la réduction suit le zoom ; np : p en unités libres, jamais réduit */
vec4 nf(vec2 p, float e){ return textureLod(uB, p / 16., max(0., log2(16. * e / uZoom))); }
vec4 np(vec2 p){ return textureLod(uB, p / 16., 0.); }
float fbm(vec2 p){ if (uQ == 0) return .14 + .66 * np(p).r; float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a * bruit(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return v; }
float pas01(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t*t*(3.-2.*t); }

/* (état, âge, traînée, événement) de la cellule c ; au-delà du bord : le tore se répète, ou le vide */
vec4 memo(ivec2 c){
  if (uTore == 1) c -= uN * ivec2(floor(vec2(c) / vec2(uN)));
  else if (c.x < 0 || c.y < 0 || c.x >= uN.x || c.y >= uN.y) return vec4(0.);
  return floor(texelFetch(uM, c, 0) * 255. + .5);
}
vec4 bicub(sampler2D s, vec2 uv){
  if (uQ == 0) return texture(s, uv);      /* qualité économe : une seule lecture */
  vec2 ts = vec2(textureSize(s, 0)); vec2 p = uv * ts - .5; vec2 i = floor(p), f = p - i;
  vec2 f2 = f*f, f3 = f2*f;
  vec2 w0 = (1. - 3.*f + 3.*f2 - f3) / 6., w1 = (4. - 6.*f2 + 3.*f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, p0 = (i + w1/g0 - .5) / ts, p1 = (i + w3/g1 + 1.5) / ts;
  return g0.y * (g0.x * texture(s, p0) + g1.x * texture(s, vec2(p1.x, p0.y))) + g1.y * (g0.x * texture(s, vec2(p0.x, p1.y)) + g1.x * texture(s, p1));
}
/* lumière vue de loin : la réduction qui correspond à la taille d'une cellule à l'écran, adoucie */
vec4 loin(vec2 g){
  float lod = max(0., log2(1. / uZoom)) + .35;
  vec2 uv = g / vec2(uN), e = vec2(.5 / uZoom) / vec2(uN);
  return .25 * (textureLod(uL, uv + e * vec2(.6, .2), lod) + textureLod(uL, uv - e * vec2(.6, .2), lod)
              + textureLod(uL, uv + e * vec2(-.2, .6), lod) + textureLod(uL, uv - e * vec2(-.2, .6), lod));
}
/* la même, en deux lectures (une en éco) */
vec4 loin2(vec2 g){
  float lod = max(0., log2(1. / uZoom)) + (uQ == 0 ? .6 : .45);
  vec2 uv = g / vec2(uN), e = vec2(.30, .22) / uZoom / vec2(uN);
  return uQ == 0 ? textureLod(uL, uv, lod) : .5 * (textureLod(uL, uv + e, lod) + textureLod(uL, uv - e, lod));
}
float dehors(vec2 g){
  if (uTore == 1) return 0.;
  vec2 d = max(-g, g - vec2(uN));
  return step(0., max(d.x, d.y));
}
vec2 pixelCase(){ return vec2(gl_FragCoord.x - uVue.x, uVue.y + uVue.w - gl_FragCoord.y); }
vec2 grille(){ return uCentre + (pixelCase() - uVue.zw * .5) / uZoom; }
/* naissance : la cellule grandit avec la phase ; disparition : elle s'efface */
float presence(vec4 m){
  if (m.r == 1.) return m.a == 255. ? .6 + .4 * pas01(0., .55, uPhase) : 1.;
  if (m.a == 128.) return 1. - pas01(0., .45, uPhase);    /* la disparue s'efface vite : on ne la confond pas avec une vivante */
  return 0.;
}
vec3 epaule(vec3 c){ vec3 d = max(c - .78, 0.); return min(c, vec3(.78)) + .22 * (1. - exp(-d / .22)); }
void sortir(vec3 c){ o = vec4(c + (h21(gl_FragCoord.xy + fract(uT)) - .5) / 255., 1.); }
`;

  /* ═══════════ phosphorescence de nuit (matière de départ) : gelées de lumière dans une eau noire ═══════════ */
  const PHOSPHO_TEINTES = `
vec3 teinte(float age){
  float a = clamp(age / 48., 0., 1.);
  vec3 c0 = vec3(.55, 1., .86), c1 = vec3(.05, .95, .70), c2 = vec3(.04, .55, 1.), c3 = vec3(.47, .28, 1.);
  return a < .08 ? mix(c0, c1, a / .08) : a < .4 ? mix(c1, c2, (a - .08) / .32) : mix(c2, c3, (a - .4) / .6);
}
vec3 braise(float s){ return mix(vec3(1., .56, .30), vec3(.78, .14, .52), clamp((s - 2.) / 3., 0., 1.)); }
vec3 sature(vec3 c){ return max(vec3(0.), mix(vec3(dot(c, vec3(.3, .5, .2))), c, 1.45)); }
`;
  const L_PHOSPHO = PHOSPHO_TEINTES + `
vec4 lumiere(vec4 m){
  if (m.r == 1.) return vec4(teinte(m.g), 1.);
  if (m.r > 1.) return vec4(braise(m.r) * .55, .6);
  float t = m.b / 255.;
  return vec4(mix(vec3(.10, .05, .30), vec3(.01, .26, .32), t) * t * t * 1.5, t * .2);
}`;
  const V_PHOSPHO = COMMUN + PHOSPHO_TEINTES + `
/* la même eau noire que la ménagerie : une clarté qui tombe d'en haut, un voile qui glisse, une neige hors du point */
vec3 eau(vec2 g){
  vec2 px = pixelCase(), q = (px - .5 * uVue.zw) / min(uVue.z, uVue.w), dec = uCentre * uZoom / min(uVue.z, uVue.w);
  float haut = 1. - px.y / uVue.w; haut *= haut;
  vec3 c = mix(vec3(.004, .007, .014), vec3(.022, .046, .066), haut);
  if (haut > .03) {
    float an = q.x / (2.3 + q.y) * 9.;
    float r = np(vec2(an * .8 + uT * .015, uT * .025)).r * np(vec2(an * 1.9 - uT * .02, 7. + uT * .015)).g;
    c += vec3(.022, .062, .088) * pas01(.14, .62, r) * haut;
  }
  float b = np(q * .8 + dec * .06 + vec2(uT * .006, -uT * .004)).r; c += vec3(.006, .015, .025) * b * b;
  for (int k = 0; k < 3; k++) {
    if (k > uQ) break;                     /* éco : une seule neige */
    float z = float(k), e = k == 0 ? 15. : k == 1 ? 7.5 : 3.2;
    vec2 p = (q + dec * (.30 - .10 * z)) * e + vec2(uT * .021, uT * -.013) * (1. + z * .4) + z * 17.3, i = floor(p), f = p - i - .5;
    float a = h21(i + 3.7 * z + 5.); if (a < .5) continue;
    vec2 h = h22(i + z * 31.);
    float ray = (k == 0 ? .045 : k == 1 ? .07 : .13) * (.6 + .8 * h.x), d = length(f - (h - .5) * (1. - 2.2 * ray)) / ray;
    c += mix(vec3(.20, .46, .56), vec3(.30, .32, .62), h.y) * pas01(1., k == 0 ? .1 : .6, d) * (k == 0 ? .50 : k == 1 ? .16 : .055) * (a - .35) * (.7 + .3 * sin(uT * .6 + a * 40.));
  }
  return c;
}
void main(){
  vec2 g = grille(), uv = g / vec2(uN);
  vec3 fond = eau(g), col = fond;
  float pres = pas01(10., 12., uZoom); vec4 net = uZoom > 1.6 ? bicub(uL, uv) : vec4(0.);
  vec4 a1 = bicub(uH2, uv), a5 = bicub(uH5, uv);
  vec3 h1 = texture(uH1, uv).rgb, h2 = a1.rgb, h3 = bicub(uH3, uv).rgb;
  float D = a1.a, massif = pas01(.34, .82, D);
  /* la brume : la lumière des cellules prise dans une eau trouble, en volutes lentes, de plus en plus bleue en s'éloignant */
  float v1 = nf(g * .040 + vec2(uT * .010, -uT * .007), .040).r, v2 = uQ == 0 ? v1 : nf(g * .115 + vec2(-uT * .013, uT * .016) + v1 * .7, .115).g;
  vec3 brume = h3 * (.25 + 1.0 * v2 * v2) * .95 + a5.rgb * vec3(.55, .90, 1.45) * (.30 + 2.2 * v1 * v1 * (.45 + v2)) * 2.3;
  brume = brume / (1. + 1.9 * brume) * mix(1.08, .50, pas01(4., 26., uZoom));    /* de près, l'eau s'éclaircit : on est dedans */
  /* plancton que cette lumière réveille : des poussières qui n'existent que près du vivant */
  float eveil = min(1., (h3.g + h3.b) * 2.2 + (a5.g + a5.b) * 1.2);
  if (eveil > .03 && uQ > 0) {
    vec2 q = g * .62 + vec2(uT * .02, -uT * .03) + v1 * 5., i = floor(q); float a = h21(i + 11.);
    if (a > .70) { vec2 h = h22(i + 3.); float ray = max(.035, .9 * .62 / uZoom), d = length(q - i - .15 - h * .7) / ray;
    brume += mix(vec3(.45, 1., .95), vec3(.62, .55, 1.), h.x) * exp(-d * d) * eveil * .50 * (.55 + .45 * sin(uT * 1.1 + a * 60.)); }
  }
  if (pres < 1.) {
    /* de loin : chaque cellule est un point de lumière dans son halo ; les grands massifs gardent un liseré vif et des veines profondes */
    /* agrandie, la grille est relue en courbes : des points ronds qui fondent en nappes, jamais des carrés ni des anneaux */
    float gros = pas01(1.6, 3.4, uZoom); vec3 l = vec3(0.); float grain = 0.;
    if (gros < 1.) l = loin2(g).rgb;
    if (gros > 0.) {
      l = mix(l, net.rgb * .74, gros);
      vec4 mc = memo(ivec2(floor(g)));
      if (mc.r == 1.) { vec2 d = fract(g) - .5; float r2 = dot(d, d); grain = exp(-r2 / .060) * pas01(.25, .12, r2) * presence(mc) * gros * (1. - massif); }
    }
    l = sature(pow(l, vec3(.82)));
    if (massif > 0.) {
      vec4 w = nf(g * .085 + uT * .012, .085);
      float veine = nf(g * .13 + w.rg * 1.6, .13).r, filet = pow(1. - abs(2. * nf(g * .075 + w.gr * 1.9, .075).g - 1.), 7.);
      l *= mix(1., .05 + 1.1 * veine * veine * veine + .5 * filet, massif);
    }
    vec3 coeur = l * l * (.55 + .45 * l.g);
    float foule = 1. / (1. + 1.1 * a5.a * 3.);
    col = fond + (l * .72 + coeur * vec3(.95, .62, .52)) * mix(.75, 1.08, foule) + sature(h1 * .20 + h2 * .32) * foule * mix(1., .16, massif) + sature(brume) * mix(1., .35, massif);
    if (grain > 0.) { float g3 = grain * grain; col = mix(col, sature(teinte(memo(ivec2(floor(g))).g)) * .92, grain * .9) + vec3(.70, .55, .45) * g3 * g3 * .75; }
    col += vec3(.04, .42, .55) * exp(-pow(abs((D - .42) / .17), 2.)) * pas01(.16, .34, D) * .5;
  }
  if (pres > 0.) {
    ivec2 c = ivec2(floor(g)); vec2 f = g - vec2(c); ivec2 k0 = ivec2(f.x > .5 ? 0 : -1, f.y > .5 ? 0 : -1);
    float F = 0., poids = 0.; vec2 G = vec2(0.); vec3 teint = vec3(0.);
    vec4 nn = nf(g * .9 + uT * .05, .9);
    for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
      ivec2 v = k0 + ivec2(i, j);
      vec4 m = memo(c + v);
      vec2 d = f - vec2(v) - .5;
      float s = presence(m);
      if (s > 0.) {
        float r = m.a == 255. ? mix(.6, 1., s) : (m.r == 1. ? 1. : .8 + .2 * s);
        if (m.r != 1.) s *= .7;
        float k = 1. / (.19 * r * r), w = s * exp(-dot(d, d) * k) * pas01(1., .75, max(abs(d.x), abs(d.y)));
        F += w; G -= 2. * k * d * w; teint += teinte(m.g) * w; poids += w;
      }
    }
    /* la traînée, relue en courbes elle aussi : ce qui a été allumé, moins ce qui l'est encore */
    float T = a1.a < .002 ? 0. : max(0., bicub(uM, uv).b - net.a - .01) * 1.25; T *= sqrt(T) * 1.5;
    vec3 pr = fond + sature(brume) * mix(1., .55, massif) + (sature(h1 * .10 + h2 * .24)) * (1. - .65 * massif);
    /* la traînée : une phosphorescence diffuse, sans bord ni noyau (on ne la confond pas avec une cellule), qui
       vire au violet en s'éteignant et se défait en étincelles */
    if (T > 0.) {
      float t = 1. - exp(-T * .7);
      pr += mix(vec3(.085, .035, .26), vec3(.012, .34, .36), t * t) * t * (.35 + 1.0 * nn.r) * .85;
      vec2 q = g * 6. + vec2(0., uT * .10), i = floor(q), dq = q - i - .5 - (h22(i) - .5) * .5; float a = h21(i + 7.);
      pr += mix(vec3(.62, .50, 1.), vec3(.45, 1., .82), t) * step(.90, a) * exp(-dot(dq, dq) * 34.) * t * (.45 + .55 * sin(uT * 2.3 + a * 900.)) * .9;
    }
    vec4 m0 = memo(c);
    /* la gelée : un voile mince qui réunit les voisines, au liseré clair ; à travers, on devine la brume */
    if (poids > 1e-4) {
      teint /= poids;
      float e = F - .27, aa = max(.7 * length(G) / uZoom, .004);
      float corps = pas01(-aa - .012, aa + .012, e), bord = exp(-pow(abs((e - .045) / (.045 + aa)), 2.));
      vec3 n = normalize(vec3(-G * .5, 1.));
      float jour = max(dot(n, vec3(-.55, -.65, .52)), 0.), contre = max(dot(n, vec3(.55, .65, .52)), 0.);
      float onde = nf(g * .23 + vec2(uT * .035, -uT * .022), .23).r;
      vec3 gel = teint * (.035 + .16 * jour + .30 * contre * contre * contre + .10 * nn.g) + vec3(.0, .012, .030);
      gel *= mix(1., .25 + 1.5 * onde * onde, massif);
      pr = mix(pr, gel + pr * .55, corps * .9);
      pr += teint * bord * (.24 + .42 * jour + .25 * contre) * mix(1., .35 + .8 * onde, massif);
      pr += teint * exp(-max(-e, 0.) * 13.) * (1. - corps) * .22;
    }
    /* la perle : chaque cellule vivante, une à une. Une bille de verre où brûle une lueur : on les compte à l'œil */
    if (m0.r == 1. || m0.a == 128.) {
      float s0 = presence(m0), al = h21(vec2(c)), souffle = .5 + .5 * sin(uT * (1.1 + .7 * al) + al * 40.);
      vec2 d = f - .5 - .018 * vec2(sin(uT * 1.7 + al * 30.), cos(uT * 1.3 + al * 50.));
      float R = (.385 + .018 * souffle) * (m0.r == 1. ? s0 : .8 + .2 * s0), r = length(d) / R, aa = 1.1 / (uZoom * R);
      float neuf = m0.a == 255. ? 1. - uPhase * .55 : 0.;
      float bille = pas01(1. + aa, 1. - aa, r) * s0;
      vec3 t = m0.r == 1. ? teinte(m0.g) : vec3(.25, .30, .85);
      if (bille > 0.) {
        float z = sqrt(max(0., 1. - r * r)); vec3 N = vec3(d / R, z);
        float rase = 1. - z, jour = max(dot(N, normalize(vec3(-.55, -.65, .52))), 0.);
        float foyer = pas01(.35, .95, dot(N.xy, vec2(.62, .74))) * pas01(1.02, .72, r);      /* la lumière traverse la bille et se rassemble de l'autre côté */
        vec3 fil = .5 + .5 * cos(6.2832 * (rase * 1.1 + al * .4 + vec3(.05, .35, .62)));       /* film mince, à peine */
        vec2 dedans = N.xy * (.55 + .45 * rase) * 1.6 + al * 9.;
        float nerf = 0.;
        if (uZoom > 8.) { nerf = 1. - abs(2. * np(dedans + vec2(uT * .05, -uT * .04)).r - 1.); nerf *= nerf; nerf *= nerf * nerf * pas01(8., 12., uZoom); }
        vec3 v = pr * .35 + t * t * (.10 + .16 * jour);
        v += t * pow(rase, 1.6) * (.55 + .55 * jour) * mix(vec3(1.), fil * 1.5, .22);
        v += mix(t, vec3(.75, 1., .95), .25) * foyer * .75;
        v += t * vec3(.55, .95, 1.1) * nerf * z * (.30 + .25 * souffle);
        vec2 dn = d / R - vec2(.05, .07) - .10 * vec2(sin(uT * .8 + al * 20.), cos(uT * .6 + al * 33.));
        float n2 = dot(dn, dn);
        v += mix(t, vec3(1.), .72) * exp(-n2 / .050) * (.88 + .16 * souffle + neuf * .5) + t * exp(-n2 / .24) * (.42 + neuf * .5);
        vec2 ds = d / R + vec2(.40, .46); float el = dot(ds, ds) + 1.6 * dot(ds, vec2(.75, -.66)) * dot(ds, vec2(.75, -.66)) * -.5;
        v += vec3(.92, 1., 1.) * exp(-el / .016) * .85 * pas01(7., 14., uZoom);
        pr = mix(pr, v * mix(1., .80, massif), bille * (m0.r == 1. ? 1. : .8));
      }
      pr += t * exp(-max(r - 1., 0.) * 5.) * (1. - bille) * .16 * s0 * (m0.r == 1. ? 1. : 0.);
    }
    /* état de repos (Generations) : un anneau de braise, plus petit à chaque temps */
    if (m0.r > 1.) {
      vec2 d = f - .5; float r = length(d), ray = .30 - .04 * min(m0.r - 2., 4.);
      vec3 b = braise(m0.r);
      pr += b * (exp(-pow(abs((r - ray) / .06), 2.)) * (.55 + .5 * pas01(.3, -.3, d.x + d.y)) + exp(-r * r / .05) * .16);
    }
    /* de très près, un semis discret marque les coins des cases */
    if (uZoom > 13.) {
      vec2 d = (f - floor(f + .5)) * uZoom;
      pr += vec3(.05, .16, .22) * exp(-dot(d, d) / 2.2) * pas01(13., 24., uZoom);
    }
    col = mix(col, pr, pres);
  }
  if (dehors(g) > 0.) col = fond * .45 + brume * .3;
  vec2 q = pixelCase() / uVue.zw - .5;
  col *= 1. - dot(q, q) * .5;
  sortir(epaule(col));
}`;

  /* ═══════════ mosaïque de verre : un vitrail rétro-éclairé ═══════════ */
  const VERRE_TEINTES = `
vec3 teinte(float age){
  float a = clamp(age / 60., 0., 1.);
  vec3 c0 = vec3(1., .88, .46), c1 = vec3(1., .54, .10), c2 = vec3(.88, .10, .16), c3 = vec3(.50, .12, .66), c4 = vec3(.07, .27, .80);
  return a < .05 ? mix(c0, c1, a / .05) : a < .18 ? mix(c1, c2, (a - .05) / .13) : a < .45 ? mix(c2, c3, (a - .18) / .27) : mix(c3, c4, (a - .45) / .55);
}
vec3 givre(float s){ return mix(vec3(.45, .72, .66), vec3(.18, .34, .45), clamp((s - 2.) / 3., 0., 1.)); }
`;
  const L_VERRE = VERRE_TEINTES + `
vec4 lumiere(vec4 m){
  if (m.r == 1.) return vec4(teinte(m.g), 1.);
  if (m.r > 1.) return vec4(givre(m.r) * .6, .6);
  float t = m.b / 255.;
  return vec4(vec3(.16, .09, .12) * t * t, t * .15);
}`;
  const V_VERRE = COMMUN + VERRE_TEINTES + `
float boite(vec2 p, float b, float r){ vec2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
/* les grands massifs sont sertis en larges verres irréguliers : (hasard du verre, distance au plomb) */
vec2 verres(vec2 p){
  vec2 i = floor(p), f = p - i; float d1 = 9., d2 = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 v = vec2(x, y), c = v + h22(i + v) - f; float d = dot(c, c);
    if (d < d1) { d2 = d1; d1 = d; id = h21(i + v + 5.); } else if (d < d2) d2 = d;
  }
  return vec2(id, sqrt(d2) - sqrt(d1));
}
vec3 verreDe(float h){
  return h < .2 ? vec3(.86, .10, .17) : h < .4 ? vec3(.42, .11, .66) : h < .6 ? vec3(.05, .25, .78) : h < .75 ? vec3(.02, .45, .52) : h < .9 ? vec3(.95, .50, .08) : vec3(.95, .80, .30);
}
void main(){
  vec2 g = grille(), uv = g / vec2(uN);
  float pres = pas01(3., 8., uZoom);
  vec4 a1 = bicub(uH2, uv);
  vec3 h1 = bicub(uH1, uv).rgb, h2 = a1.rgb, h3 = bicub(uH3, uv).rgb;
  vec3 fond = vec3(.018, .014, .022) + vec3(.02, .012, .014) * fbm(g * .045 + 3.);
  vec3 col = fond;
  if (pres < 1.) {
    vec4 l = loin(g);
    float grain = mix(1., .72 + .56 * h21(floor(pixelCase() / 2.5)), pas01(.4, 2., uZoom));
    col = fond + l.rgb * 1.3 * grain + h1 * .3 + h2 * .45 + h3 * .55;
    float massif = pas01(.45, .85, a1.a);
    if (massif > 0.) {
      vec2 v = verres(g / 7.5 + (vec2(fbm(g * .09), fbm(g * .09 + 19.)) - .5) * .9);
      float plombs = pas01(.02, .13, v.y);
      vec3 serti = verreDe(v.x) * (.30 + .75 * fbm(g * .23 + v.x * 20.)) * (.75 + .5 * bruit(g * .9)) * plombs + vec3(.02, .015, .025);
      col = mix(col, serti + h3 * .12, massif);
    }
    col += vec3(1., .66, .25) * exp(-pow(abs((a1.a - .42) / .16), 2.)) * pas01(.16, .34, a1.a) * .22;
  }
  if (pres > 0.) {
    ivec2 c = ivec2(floor(g)); vec2 f = g - vec2(c) - .5;
    vec4 m = memo(c);
    vec2 r = h22(vec2(c)); float r3 = h21(vec2(c) + 17.);
    /* chaque pièce est taillée à la main : un peu de travers, bords inégaux */
    float an = (r.x - .5) * .09; f = mat2(cos(an), sin(an), -sin(an), cos(an)) * (f - (r - .5) * .025);
    float demi = .455 - r3 * .018;
    float d = boite(f, demi, .13) + (bruit(g * 7.) - .5) * .022;
    float aa = 1. / uZoom;
    float piece = 1. - pas01(-aa, aa, d);
    vec2 e = vec2(.012, 0.);
    vec2 gr = vec2(boite(f + e.xy, demi, .13) - boite(f - e.xy, demi, .13), boite(f + e.yx, demi, .13) - boite(f - e.yx, demi, .13)) / .024;
    float chanfrein = pas01(-.17, 0., d);
    vec2 bomb = f * .55 + (vec2(fbm(g * 2.3 + r * 9.), fbm(g * 2.3 + 31.)) - .5) * .55;
    vec3 n = normalize(vec3(gr * chanfrein * 1.5 + bomb, 1.));
    vec3 lum = normalize(vec3(-.55, -.68, .48)), H = normalize(lum + vec3(0., 0., 1.));
    float spec = pow(max(dot(n, H), 0.), 70.), spec2 = pow(max(dot(n, H), 0.), 9.);
    /* le plomb */
    vec3 plomb = vec3(.030, .028, .034) + vec3(.09, .085, .095) * pow(max(0., dot(normalize(vec3(-gr * .9, .6)), lum)), 4.) * pas01(.09, 0., d);
    plomb += (h1 * .42 + h2 * .28) + vec3(.008, .008, .012);
    /* le verre */
    float s = presence(m);
    float veine = fbm(vec2(f.x * 2. + f.y * .7, f.y * 5.5) * (1. + r3) + r * 20.);
    float bulles = 0.;
    for (int k = 0; k < 2; k++) { vec2 b = h22(vec2(c) + float(k) * 7.3) - .5; vec2 q = f - b * .62; float ray = .012 + .02 * h21(vec2(c) + float(k));
      bulles += (exp(-pow(abs((length(q) - ray) / .008), 2.)) * .5 + exp(-dot(q - vec2(-ray, -ray) * .4, q - vec2(-ray, -ray) * .4) / .00006)) * step(.45, h21(vec2(c) + 2. + float(k))); }
    vec3 sombre = mix(vec3(.030, .050, .092), vec3(.066, .034, .086), r.x) * (.45 + 1.1 * veine) + vec3(.020) * r3 + vec3(.012, .022, .030) * fbm(g * .16);
    vec3 v = sombre + vec3(.30, .34, .46) * spec * .28 + vec3(.05, .05, .08) * spec2;
    v += (h1 * .30 + h2 * .26) * (.6 + .8 * veine);
    float t = m.b / 255.;
    if (m.r != 1.) v += vec3(.30, .13, .20) * t * t * (.35 + .65 * veine);
    if (s > 0.) {
      vec3 t0 = teinte(m.g) * (.88 + .24 * r.y);
      float massif = pas01(.45, .85, a1.a);
      if (massif > 0.) {
        vec2 v = verres(g / 7.5 + (vec2(fbm(g * .09), fbm(g * .09 + 19.)) - .5) * .9);
        t0 = mix(t0, verreDe(v.x) * (.85 + .3 * r.y), massif * .85) * mix(1., .35 + .65 * pas01(.02, .12, v.y), massif);
      }
      vec2 foyer = f - vec2(.10, .13);
      float centre = exp(-dot(f, f) / .14);
      vec3 allume = t0 * (.34 + .52 * veine + .30 * centre);
      allume += mix(t0, vec3(1., .96, .86), .55) * exp(-dot(foyer, foyer) / .014) * .55;   /* la lumière concentrée par la bosse */
      allume *= 1. - .48 * chanfrein * chanfrein;
      allume += t0 * pas01(-.07, -.02, d) * pas01(0., .6, dot(gr, vec2(.6, .8))) * .45;    /* liseré éclairé par dessous */
      allume += vec3(1., .97, .92) * (spec * .95 + spec2 * .10) + mix(t0, vec3(1.), .5) * bulles * .35;
      float eclat = m.a == 255. ? (1. - uPhase) * .55 : 0.;
      allume += vec3(1., .9, .6) * eclat * centre;
      v = mix(v, allume, s);
    }
    if (m.r > 1.) {
      vec3 gv = givre(m.r) * (.24 + .42 * fbm(g * 9.) + .18 * veine);
      v = mix(v, gv + vec3(1.) * spec * .35, .9) * (1. - .35 * chanfrein);
    }
    vec3 pr = mix(plomb, v, piece);
    col = mix(col, pr, pres);
  }
  if (dehors(g) > 0.) col = fond * .5 + h3 * .2;
  vec2 q = pixelCase() / uVue.zw - .5; col *= 1. - dot(q, q) * .55;
  sortir(epaule(col));
}`;

  /* ═══════════ encre sur papier : une taille-douce, foulée dans un papier vergé ═══════════ */
  const ENCRE_TEINTES = `
vec3 encre(float age){
  float a = clamp(age / 36., 0., 1.);
  vec3 c0 = vec3(.74, .13, .075), c1 = vec3(.30, .07, .17), c2 = vec3(.050, .075, .185), c3 = vec3(.034, .042, .088);
  return a < .02 ? c0 : a < .10 ? mix(c1, c2, (a - .02) / .08) : mix(c2, c3, (a - .10) / .90);
}
vec3 ocre(float s){ return mix(vec3(.60, .30, .08), vec3(.66, .49, .28), clamp((s - 2.) / 3., 0., 1.)); }
`;
  const L_ENCRE = ENCRE_TEINTES + `
vec4 lumiere(vec4 m){
  if (m.r == 1.) return vec4(encre(m.g), 1.);
  if (m.r > 1.) return vec4(ocre(m.r) * .55, .55);
  float t = m.b / 255.;
  return vec4(vec3(.45, .33, .23) * t * t * .18, t * t * .18);
}`;
  const V_ENCRE = COMMUN + ENCRE_TEINTES + `
vec3 papier(vec2 p){
  vec4 a = np(vec2(p.x * .012, p.y * .10)), b = np(vec2(p.x * .11, p.y * .013) + 5.), t = np(p * .0034 + 11.);
  float fib = a.r * .5 + b.g * .5;
  vec3 c = vec3(.952, .918, .842) - vec3(.045, .058, .085) * t.r * t.r * 1.3 - vec3(.07, .07, .08) * (fib - .5);
  c -= vec3(.012, .013, .016) * (.5 + .5 * sin(p.y * 1.05 + a.g)) + vec3(.014) * exp(-pow(abs((fract(p.x / 74.) - .5) * 30.), 2.));   /* vergeures et pontuseaux */
  float brin = a.b * b.a; c -= vec3(.05, .06, .07) * pas01(.72, .95, b.b) * (.3 + a.r) * .6;
  c += (h21(floor(p)) - .5) * .032;
  return c;
}
/* tailles du graveur : des traits parallèles dont la largeur dit le ton ; leur pas suit l'échelle par octaves fondues */
float tailles(float x, float ton, float parPixel){
  float o = log2(max(1e-4, parPixel * 5.)), i = ceil(o), k = i - o; float r = 0.;
  for (int n = 0; n < 2; n++) {
    float pas = exp2(i - float(n)), l = abs(fract(x / pas) - .5) * 2., aa = 2. * parPixel / pas;
    r += pas01(ton + aa, ton - aa, l) * (n == 0 ? 1. - k : k);
  }
  return r;
}
void main(){
  vec2 px = pixelCase(), g = grille(), uv = g / vec2(uN), p = px + uCentre * uZoom;
  vec3 pap = papier(p), col = pap;
  float pres = pas01(3.4, 6., uZoom), pp = 1. / uZoom;
  vec4 lav = bicub(uH1, uv), lav2 = bicub(uH2, uv), lav3 = bicub(uH3, uv), lav5 = texture(uH5, uv);
  vec4 gn = nf(g * .55, .55);
  float grain = np(p * .09).r;
  /* les eaux : comme au bord des côtes d'une carte ancienne, des filets suivent la forme et s'espacent en s'éloignant */
  float champ = lav2.a * .45 + lav3.a * .55, dist = -log(champ + .0012);
  float pasL = .150 / uZoom, pente = fwidth(dist) / (pasL * 7.);
  float force = pas01(.004, .09, champ) * pas01(.50, .16, lav2.a);
  float eaux = tailles(dist + (gn.g - .5) * pasL * 1.6, .10 + .20 * force, pasL) * force * pas01(.95, .45, pente);
  vec3 encreFine = vec3(.17, .16, .24);
  col = mix(col, encreFine, eaux * (.66 + .34 * grain) * mix(1., .45, pas01(6., 22., uZoom)) * mix(1., .45, pas01(.05, .20, lav5.a)));
  vec3 marge = col;
  if (pres < 1.) {
    vec4 l = loin2(g);
    float a = clamp(l.a * 1.35, 0., 1.), bord = pas01(.20, .62, a + (grain - .5) * .10);
    vec3 ci = l.rgb / max(l.a, .02);
    vec2 e = vec2(1.6 / uZoom) / vec2(uN);
    float foul = textureLod(uH1, uv + e, 0.).a - textureLod(uH1, uv - e, 0.).a;
    col += foul * .30 * (1. - bord);                                                 /* le foulage : le papier bombe autour du trait */
    col = mix(col, ci * (.80 + .35 * grain) + pap * .045, bord * (.93 + .06 * gn.r));
  }
  if (pres > 0.) {
    ivec2 c = ivec2(floor(g)); vec2 f = g - vec2(c); ivec2 k0 = ivec2(f.x > .5 ? 0 : -1, f.y > .5 ? 0 : -1);
    float F = 0., poids = 0., T = 0., R = 0., etat = 2.; vec2 G = vec2(0.); vec3 teint = vec3(0.);
    vec4 fin = nf(g * 2.2, 2.2);
    vec2 flou = (fin.rg - .5) * .085;
    for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
      ivec2 v = k0 + ivec2(i, j); vec4 m = memo(c + v);
      vec2 d = f - vec2(v) - .5 + flou, d2 = d * d;
      float s = presence(m), q = dot(d2, d2) + 1.1 * d2.x * d2.y;     /* un carré aux coins ronds : le coup de l'échoppe */
      if (s > 0.) {
        float r = m.a == 255. ? mix(.55, 1., s) : 1., k = 9.5 / (r * r * r * r), w = s * exp(-q * k);
        F += w; G += w * k * d * (d2 + .55 * d2.yx) * 4.; teint += encre(m.r == 1. ? m.g : 6.) * w; poids += w;
      }
      float w = exp(-q * 12.);
      if (m.r > 1.) { R += w; etat = max(etat, m.r); }
      else if (m.r == 0. && m.b > 0. && m.a != 128.) { float t = m.b / 255.; T += t * w; }
    }
    vec3 pr = marge;
    /* le souvenir : des tailles légères, de plus en plus maigres ; le repos : des tailles croisées à la sanguine */
    if (T > .02) { float t = min(T, 1.); pr = mix(pr, vec3(.36, .29, .33), tailles((g.x + g.y) * .7071 + (gn.r - .5) * .10, t * .62, pp * .9) * pas01(.02, .3, t) * .62); }
    if (R > .02) { float t = pas01(.42, .72, R + (fin.b - .5) * .1), ton = etat < 2.5 ? .72 : .46;
      pr = mix(pr, ocre(etat), max(tailles((g.x - g.y) * .7071, ton, pp * .9), etat < 2.5 ? tailles((g.x + g.y) * .7071, ton * .8, pp * .9) : 0.) * t * .88);
      pr *= mix(vec3(1.), ocre(etat) + .35, t * .38); }
    if (poids > 1e-4) {
      teint /= poids;
      float lg = length(G), e = F - .60 + (fin.r - .5) * .10, aa = max(lg * pp * .75, .02), a = pas01(-aa, aa, e);
      vec2 L = vec2(-.62, -.78);
      float bombe = dot(G, L) * exp(-max(-e, 0.) * 5.5) * (1. - a);
      pr += bombe * .040;                                                             /* le papier refoulé prend la lumière d'un côté, l'ombre de l'autre */
      float bourrelet = exp(-pow(abs((e - .10) / .10), 2.));                                  /* l'encre, chassée par la presse, s'épaissit au bord */
      float manque = pas01(.80, .97, fin.b * .55 + grain * .5) * (1. - bourrelet);        /* le grain du papier qui perce */
      vec3 en = teint * (.86 + .42 * (gn.r - .5)) * (1. - .22 * bourrelet) + vec3(.10, .10, .13) * max(0., dot(G, L)) * .10 * bourrelet;
      vec2 fb = abs(f - floor(f + .5));                                                   /* une taille fine sépare les cases : on les compte même en aplat */
      float joint = max(exp(-pow(abs(fb.x / max(.030, pp * .6)), 2.)), exp(-pow(abs(fb.y / max(.030, pp * .6)), 2.))) * pas01(7., 12., uZoom);
      en += (pap * .34 - en * .2) * joint * pas01(.12, .5, e) * .55;
      pr = mix(pr, en + pap * (.02 + .30 * manque), a * .985);
    }
    /* quadrillage à la mine, de très près */
    if (uZoom > 11.) {
      vec2 d = abs(f - floor(f + .5)) * uZoom;
      pr *= 1. - max(1. - pas01(0., 1.3, d.x), 1. - pas01(0., 1.3, d.y)) * .10 * (.4 + grain) * pas01(13., 24., uZoom);
    }
    col = mix(col, pr, pres);
  }
  if (dehors(g) > 0.) col = pap * vec3(.78, .74, .68);
  vec2 q = px / uVue.zw - .5; col *= 1. - dot(q, q) * vec3(.26, .30, .38);
  sortir(col);
}`;

  /* ═══════════ broderie : fils d'or et d'argent couchés sur un velours de nuit ═══════════ */
  const FIL_TEINTES = `
vec3 metal(float age){
  float a = clamp(age / 60., 0., 1.);
  vec3 c0 = vec3(1., .86, .48), c1 = vec3(1., .70, .27), c2 = vec3(.98, .62, .38), c3 = vec3(.84, .86, .90), c4 = vec3(.62, .74, .94);
  return a < .06 ? mix(c0, c1, a / .06) : a < .25 ? mix(c1, c2, (a - .06) / .19) : a < .5 ? mix(c2, c3, (a - .25) / .25) : mix(c3, c4, (a - .5) / .5);
}
vec3 argent(float s){ return mix(vec3(.80, .85, .96), vec3(.46, .46, .66), clamp((s - 2.) / 2., 0., 1.)); }
`;
  const L_BRODERIE = FIL_TEINTES + `
vec4 lumiere(vec4 m){
  if (m.r == 1.) return vec4(metal(m.g), 1.);
  if (m.r > 1.) return vec4(argent(m.r) * .55, .62);
  float t = m.b / 255.;
  return vec4(vec3(.10, .11, .20) * t * t, 0.);
}`;
  const V_BRODERIE = COMMUN + FIL_TEINTES + `
/* le velours : un poil court et serré, couché par plages ; il ne brille que de biais */
vec3 velours(vec2 g, vec2 px, float presse){
  vec4 a = nf(g * .022 + 4., .022), b = nf(g * .075 + a.rg * .6, .075);
  vec2 q = px / uVue.zw - .5;
  float couche = a.r * .75 + b.g * .25, pli = pas01(.30, .95, couche + .10 * sin(q.x * 3. - q.y * 4.));
  float poil = np((px + uCentre * uZoom) * vec2(.33, .21)).a, meche = nf(g * vec2(1.7, .8) + b.r * .6, 1.7).b;
  vec3 c = mix(vec3(.018, .015, .050), vec3(.088, .070, .205), pli * pli) * (.62 + .55 * meche) * (.72 + .56 * poil);
  c += vec3(.050, .044, .120) * pow(max(0., 1. - length(q - vec2(-.18, -.26)) * 1.25), 2.) * (.6 + .8 * poil);
  return c * (1. - .55 * presse);
}
/* un fil retors : t en travers (-1..1), s le long (en tours), T sa direction */
vec3 fil(float t, float s, vec2 u, float penche, vec3 te, vec3 lum, float relief){
  vec2 v = vec2(-u.y, u.x);
  float torse = sin(6.2832 * (s + t * .32)), z = sqrt(max(.04, 1. - t * t));
  vec3 n = normalize(vec3(v * t * .95 + u * (penche + torse * .36 * relief), z + .12));
  vec3 H = normalize(lum + vec3(0., 0., 1.));
  float diff = max(dot(n, lum), 0.), sp = max(dot(n, H), 0.); sp *= sp; sp *= sp; float large = sp * sp; sp = large * large; sp *= sp;
  float creux = mix(1., .60 + .40 * torse, .55 * relief) * (.35 + .65 * z);
  return (te * te * (.07 + .42 * diff) + te * (.03 + large * .92)) * creux + mix(te, vec3(1., .98, .92), .55) * sp * 1.5;
}
void main(){
  vec2 px = pixelCase(), g = grille(), uv = g / vec2(uN);
  float pres = pas01(3.8, 6.4, uZoom);
  vec4 a1 = bicub(uH1, uv); vec3 h1 = a1.rgb, h2 = bicub(uH2, uv).rgb, h3 = bicub(uH3, uv).rgb;
  /* une chandelle qui bouge à peine : c'est elle qui fait courir l'éclat sur les fils */
  vec3 lum = normalize(vec3(-.50 + .16 * sin(uT * .31), -.66 + .12 * cos(uT * .23), .60));
  vec2 dc = px / uVue.zw - .5; lum = normalize(lum + vec3(dc * vec2(.55, .8), 0.));
  ivec2 c = ivec2(floor(g)); vec2 f = g - vec2(c);
  vec4 m0 = memo(c);
  float presse = m0.r == 0. ? m0.b / 255. : 0.;
  vec3 vel = velours(g, px, presse * .5 * pres);
  /* l'or éclaire le poil autour de lui, et le relief lui fait de l'ombre */
  vec2 om = vec2(-.42, -.55);
  float ombre = textureLod(uL, (g + om) / vec2(uN), 0.).a;
  vec3 fond = vel * (1. - .80 * ombre) * (1. + (h1 + h2) * 2.2) + (h1 * .045 + h2 * .085 + h3 * .13) * (1. - .6 * ombre);
  vec3 col = fond;
  float pair = float((c.x + c.y) & 1);
  if (pres < 1.) {
    /* de loin : un aplat de couchure qui change de reflet case à case, et le relief du bourrage */
    vec4 l = loin2(g); vec2 e = vec2(.9 + .6 / uZoom) / vec2(uN);
    vec2 gr = vec2(textureLod(uH1, uv + vec2(e.x, 0.), 0.).a - textureLod(uH1, uv - vec2(e.x, 0.), 0.).a, textureLod(uH1, uv + vec2(0., e.y), 0.).a - textureLod(uH1, uv - vec2(0., e.y), 0.).a);
    vec3 n = normalize(vec3(-gr * 1.5, 1.)); float diff = max(dot(n, lum), 0.), sp = pow(max(dot(n, normalize(lum + vec3(0., 0., 1.))), 0.), 22.);
    float a = pas01(.10, .60, l.a), al = h21(vec2(c));
    vec3 te = l.rgb / max(l.a, .05);
    float soie = mix(1., mix(.62, 1.28, pair) * (.80 + .4 * al), pas01(1.2, 2.6, uZoom));
    float raie = .74 + .26 * sin(6.2832 * 3. * (pair > .5 ? f.y : f.x) ); soie *= mix(1., raie, pas01(2.4, 4.5, uZoom));
    vec3 or_ = te * te * (.16 + .72 * diff) * soie + te * (.20 + .95 * sp) * soie;
    float scin = pow(max(0., sin(uT * (.5 + al) + al * 90.)), 24.) * step(.80, h21(vec2(c) + 4.));
    or_ += vec3(1., .94, .80) * scin * .6;
    col = mix(fond, or_, a);
  }
  if (pres > 0.) {
    vec3 pr = fond;
    float pp = 1. / uZoom, s = presence(m0);
    /* le point défait : le poil reste marqué, avec les trous de l'aiguille */
    if (presse > 0.) {
      float t3 = (pair > .5 ? f.y : f.x) * 3., tr = abs(fract(t3) - .5) * 2., le = pair > .5 ? f.x : f.y;
      float dans = pas01(.02, .12, min(le, 1. - le));
      pr += vec3(.10, .10, .22) * presse * presse * pas01(.9, .3, tr) * dans * .55;
      vec2 tq = vec2((fract(t3) - .5) / 3., min(le, 1. - le) - .05); pr *= 1. - .8 * presse * exp(-dot(tq, tq) / .0016);
    }
    if (s > 0. || m0.r > 1.) {
      float vif = m0.r > 1. ? 0. : 1.;
      vec2 u = pair > .5 ? vec2(1., 0.) : vec2(0., 1.);
      float le = pair > .5 ? f.x : f.y, tv = pair > .5 ? f.y : 1. - f.x;                 /* v = (-u.y, u.x) */
      float k3 = floor(tv * 3.), t = fract(tv * 3.) * 2. - 1., r = h21(vec2(c) * 3. + k3);
      le += (r - .5) * .05;
      float tire = m0.a == 255. ? pas01(k3 * .12 - .25, k3 * .12 + .30, uPhase) : 1.;      /* à la naissance, l'aiguille tire les fils l'un après l'autre */
      float bout = min(le, 1. - le), couv = pas01(-pp, pp, bout - .01) * pas01(-pp, pp, tire * 1.04 - le) * pas01(1.02, 1.02 - 2.6 * 3. * pp * .5, abs(t));
      float penche = (le - .5) * mix(.55, .95, vif) + (r - .5) * .16;
      vec3 te = vif > .5 ? metal(m0.g) * (.90 + .18 * r) : argent(m0.r);
      vec3 brin = fil(t * (vif > .5 ? 1. : 1.02), le * 3.6 + r, u, penche, te, lum, pas01(9., 20., uZoom) * .8 + .2) * mix(1., .42 + .58 * pas01(0., .22, bout), .9) * 1.28;
      brin += te * te * (h1 * .10);
      if (vif < .5) brin *= .74;                                                          /* l'argent qui s'en va : plus plat, plus mat */
      pr = mix(pr, brin, couv * (vif > .5 ? s : .92));
      float eclat = step(.86, r) * exp(-(t * t * 3. + pow(abs((le - .42) * 9.), 2.))) * (.5 + .5 * sin(uT * 1.3 + r * 200.));
      pr += vec3(1., .95, .82) * eclat * .8 * vif * couv;
    }
    /* le cordonnet : un fil retors plus gros, cousu sur le contour des formes vivantes. Seules les quatre cases du coin comptent */
    {
      ivec2 k = ivec2(f.x > .5 ? 1 : -1, f.y > .5 ? 1 : -1);
      vec4 mb = memo(c + ivec2(k.x, 0)), mc = memo(c + ivec2(0, k.y)), md = memo(c + k);
      bool A = m0.r == 1., B = mb.r == 1., C = mc.r == 1., Dd = md.r == 1.;
      if (A != B || A != C || A != Dd) {
        vec2 q = min(f, 1. - f) ; vec2 sens = vec2(-k);                                     /* q : distance aux deux bords proches */
        float d = length(q); vec2 dir = q / max(d, 1e-4) * sens, le = vec2(1., 0.);
        if (A != C && q.y < d) { d = q.y; dir = vec2(0., sens.y); le = vec2(1., 0.); }
        if (A != B && q.x < d) { d = q.x; dir = vec2(sens.x, 0.); le = vec2(0., 1.); }
        float ep = .098, vie = A ? presence(m0) : B ? presence(mb) : C ? presence(mc) : presence(md);
        vec3 te = metal(A ? m0.g : B ? mb.g : C ? mc.g : md.g); te = mix(te, vec3(1., .74, .30), .45);
        vec2 v = vec2(-le.y, le.x); float t = clamp(dot(dir, v) * d / ep, -1., 1.);
        if (!A) pr *= 1. - .5 * exp(-pow(abs(max(0., d - ep) / .07), 2.)) * vie;
        float couv = pas01(ep + pp * .8, ep - pp * .8, d) * vie;
        if (couv > 0.) pr = mix(pr, fil(t, dot(g, le) * 5. , le, 0., te, lum, 1.) * 1.2, couv);
      }
    }
    col = mix(col, pr, pres);
  }
  if (dehors(g) > 0.) col = vel * .4;
  col *= 1. - dot(dc, dc) * .75;
  sortir(epaule(col));
}`;

  /* ═══════════ organisme au microscope : fluorescence à trois marqueurs (membranes, squelette, noyaux) ═══════════ */
  const MICRO_TEINTES = `
vec3 teinte(float age){
  float a = clamp(age / 34., 0., 1.);
  vec3 c0 = vec3(.42, 1., .50), c1 = vec3(.10, .92, .46), c2 = vec3(.98, .70, .14), c3 = vec3(1., .26, .36);
  return a < .06 ? mix(c0, c1, a / .06) : a < .4 ? mix(c1, c2, (a - .06) / .34) : mix(c2, c3, (a - .4) / .6);
}
vec3 fletri(float s){ return mix(vec3(.86, .20, .78), vec3(.30, .20, .72), clamp((s - 2.) / 3., 0., 1.)); }
`;
  const L_MICRO = MICRO_TEINTES + `
vec4 lumiere(vec4 m){
  if (m.r == 1.) return vec4(teinte(m.g) * .85, 1.);
  if (m.r > 1.) return vec4(fletri(m.r) * .55, .5);
  float t = m.b / 255.;
  return vec4(vec3(.05, .10, .10) * t * t, t * .12);
}`;
  const V_MICRO = COMMUN + MICRO_TEINTES + `
/* le milieu : un noir bleu-vert, des poussières hors du point cerclées de franges, le grain du capteur */
vec3 lame(vec2 px){
  vec2 p = px / max(uVue.z, uVue.w), dec = uCentre * uZoom / max(uVue.z, uVue.w);
  vec4 n = np(p * 1.6 + dec * .4 + uT * .004);
  vec3 c = vec3(.012, .030, .044) + vec3(.014, .056, .064) * n.r * n.r + vec3(.018, .010, .036) * n.g * n.g;
  for (int k = 0; k < 2; k++) {
    if (k == 1 && uQ == 0) break;
    float e = k == 0 ? 6. : 11.;
    vec2 q = (p + dec * .3) * e + vec2(sin(uT * .05 + float(k)), uT * .012), i = floor(q);
    float a = h21(i + 4.); if (a < .62) continue;
    vec2 r = h22(i + float(k) * 13.);
    float ray = .05 + .15 * r.x * r.x, d = length(q - i - .25 - r * .5) / ray;
    c += mix(vec3(.05, .16, .15), vec3(.12, .08, .20), r.y) * (exp(-pow(abs((d - 1.) * 5.), 2.)) * .55 + exp(-pow(abs((d - .62) * 6.), 2.)) * .20 + pas01(1.05, .8, d) * .16);
  }
  return c;
}
void main(){
  vec2 px = pixelCase(), g = grille(), uv = g / vec2(uN);
  vec3 fond = lame(px), col = fond;
  float pres = pas01(4.7, 5.5, uZoom);
  vec3 h1 = bicub(uH1, uv).rgb, h3 = bicub(uH3, uv).rgb, h5 = bicub(uH5, uv).rgb; vec4 a2 = bicub(uH2, uv); vec3 h2 = a2.rgb;
  vec4 tr = nf(g * .06 + uT * .004, .06);
  /* la lumière des plans hors du point : elle voile tout, par nappes */
  vec3 voile = h2 * .16 + h3 * (.16 + .34 * tr.g) + h5 * vec3(.6, 1., 1.2) * (.35 + 1.0 * tr.r) * 1.2; voile *= mix(1., .42, pas01(6., 28., uZoom)); voile /= 1. + 1.6 * voile;
  voile = mix(dot(voile, vec3(.5, .4, .2)) * vec3(.22, .95, 1.15), voile, .35);
  float dense = pas01(.10, .34, texture(uH5, uv).a); voile *= 1. - .62 * dense;
  if (pres < 1.) {
    vec4 l = loin2(g); vec4 net = textureLod(uL, uv, max(0., log2(1.4 / uZoom)));
    float n = nf(g * .8, .8).r;
    float serre = pas01(.45, .9, a2.a), nap = nf(g * .11 + 3., .11).r;
    col = fond + voile + (l.rgb * l.rgb * (.85 + .80 * n) + h1 * .52) * mix(1., .10 + .62 * nap * nap, serre);
    col += vec3(.12, .26, 1.) * net.a * net.a * net.a * .62 * (1. - .85 * serre);
    /* dans un tissu, chaque noyau reste un point bleu, et la coloration varie par plages */
    vec4 mc = memo(ivec2(floor(g)));
    if (serre > 0. && mc.r == 1.) {
      vec2 d = fract(g) - .5; float k = exp(-dot(d, d) / .055) * pas01(2., 3.6, uZoom);
      col = mix(col, teinte(8. + 30. * tr.r) * (.22 + .72 * nap) * (.6 + .5 * n), serre * .85);
      col = mix(col, vec3(.16, .30, 1.) * (.75 + .5 * n), k * serre * .85);
    }     /* les noyaux */
  }
  if (pres > 0.) {
    ivec2 c = ivec2(floor(g)); vec2 f = g - vec2(c); ivec2 k0 = ivec2(f.x > .5 ? 0 : -1, f.y > .5 ? 0 : -1);
    vec4 nm = nf(g * .8 + uT * .05, .8), nd = uQ == 0 || uZoom < 8. ? nm.gbra : nf(g * 2.6 + vec2(uT * .02), 2.6);
    vec2 ondul = (nm.rg - .5) * .20;
    float F = 0., poids = 0., T = 0., d1 = 9., d2 = 9.; vec3 teint = vec3(0.); vec2 G = vec2(0.);
    for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
      ivec2 k = k0 + ivec2(i, j), v = c + k; vec4 m = memo(v);
      vec2 d = f + ondul - vec2(k) - .5 - (h22(vec2(v)) - .5) * .16;
      float s = presence(m), r2 = dot(d, d);
      if (s > 0.) {
        float r = m.a == 255. ? mix(.62, 1., s) : (m.r == 1. ? 1. : .85), kk = 1. / (.235 * r * r);
        float w = s * exp(-r2 * kk) * pas01(1.05, .8, max(abs(f.x - float(k.x) - .5), abs(f.y - float(k.y) - .5)));
        F += w; G -= 2. * kk * d * w; teint += teinte(m.g) * w; poids += w;
        float l = sqrt(r2) / (.8 + .2 * s); if (m.r == 1.) { if (l < d1) { d2 = d1; d1 = l; } else if (l < d2) d2 = l; }
      }
      if (m.r == 0. && m.a != 128. && m.b > 0.) { float t = m.b / 255.; T += t * t * exp(-r2 / .16) * pas01(1., .6, max(abs(f.x - float(k.x) - .5), abs(f.y - float(k.y) - .5))); }
    }
    vec3 pr = fond + voile + h1 * .05;
    if (T > 0.) pr += vec3(.030, .105, .115) * min(T, 1.) * (.25 + nm.b) + vec3(.10, .24, .22) * pas01(.80, .95, nd.b) * min(T, 1.) * .35;
    vec4 m0 = memo(c);
    vec2 al = h22(vec2(c)); float a1 = h21(vec2(c) + 2.);
    vec2 site = f + ondul * .6 - .5 - (al - .5) * .16;
    if (poids > 1e-4) {
      teint /= poids; teint = mix(teint, teinte(10. + 26. * tr.g), pas01(.38, .62, tr.r) * .95 * dense);   /* la coloration prend inégalement dans la masse */
      float e = F - .33, aa = max(.9 * length(G) / uZoom, .02), dans = pas01(-aa, aa, e);
      float ourlet = exp(-pow(abs((e - .035) / (.050 + aa * .6)), 2.));                     /* membrane extérieure */
      float cloison = exp(-pow(abs((d2 - d1) / max(.055, 1.5 / uZoom)), 2.));                  /* membrane entre deux voisines */
      /* le squelette : des fibres qui rayonnent autour du noyau */
      float an = atan(site.y, site.x), rr = length(site);
      float fib = uZoom < 8. ? .8 : np(vec2(an * 1.9099 + a1 * 8., rr * .9 + a1 * 5. - uT * .02)).r, fib2 = mix(.8, nd.r, pas01(8., 11., uZoom)); fib = mix(.8, fib, pas01(8., 11., uZoom));
      float trame = pow(abs(1. - abs(2. * fib - 1.)), 4.) * pas01(.08, .22, rr) + .55 * pow(abs(1. - abs(2. * fib2 - 1.)), 6.);
      float relief = dot(G, normalize(vec2(.6, .8)));                                      /* contraste interférentiel : éclairé d'un côté, ombré de l'autre */
      float serre = pas01(.45, .9, a2.a), nap = uQ == 0 ? .5 : nf(g * .13 + 3., .13).r;       /* un tissu serré : plus sombre, par plages */
      vec3 v = pr * mix(.7, .25, serre) + teint * (1. + .8 * dense) * (.085 + .17 * nm.r + .06 * pas01(0., .6, e));
      v += teint * trame * .42;
      v += mix(teint, vec3(.25, .95, 1.), .55) * cloison * .50;
      v += vec3(1., .55, .22) * pas01(.84, .97, nd.b) * .30 * pas01(.5, .2, rr);           /* granules */
      v *= (1. + clamp(relief * .22, -.45, .6)) * mix(1., .28 + .85 * nap, serre);
      pr = mix(pr, v, dans);
      pr += mix(teint * mix(vec3(1.), teint, dense * .8), vec3(.30, 1., .95), .45 * (1. - dense)) * (1. + .25 * dense) * ourlet * (.84 - .18 * dense + clamp(relief * .16, -.3, .4));
      pr += vec3(.18, .40, .85) * exp(-pow(abs((e + .13) / .07), 2.)) * .10 * (1. - dans);
    }
    /* le noyau : un par cellule, on les compte à l'œil */
    float s0 = m0.r == 1. ? presence(m0) : 0.;
    if (s0 > 0.) {
      float jeune = m0.a == 255. ? 1. - .5 * uPhase : pas01(6., 0., m0.g);
      vec2 d = site - .02 * vec2(sin(uT * .9 + al.x * 20.), cos(uT * .7 + al.y * 20.));
      float a = al.y * 6.3; d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d; d.y *= 1.18 + .2 * al.x;
      float ray = (.178 + .03 * a1) * s0, l = length(d) / ray, na = 1.3 / (uZoom * ray), z = sqrt(max(0., 1. - l * l));
      float chro = np(d * 5.5 + al * 9.).r, co = pas01(1. + na, 1. - na, l);
      vec3 bleu = mix(vec3(.13, .27, 1.), vec3(.45, .70, 1.), jeune * .5);
      vec3 no = bleu * (1. + .5 * dense) * (.40 + .62 * z + .75 * (chro - .42)) * (1. + .5 * jeune) + bleu * exp(-pow(abs((l - .93) / .12), 2.)) * .38;
      no += vec3(.42, .50, .62) * pas01(.62, .95, chro) * .5;
      vec2 nu = d / ray - (al - .5) * .8; no *= 1. - .62 * exp(-dot(nu, nu) / .05);
      no += vec3(1., .30, .62) * exp(-dot(nu, nu) / .022) * .45;
      pr = mix(pr, no + pr * .22, co * .95);
      pr += bleu * exp(-max(l - 1., 0.) * 3.) * .13 * (1. - co);
    }
    /* au repos (Generations) : la cellule se ratatine et bourgeonne */
    if (m0.r > 1.) {
      float k = m0.r - 2., r = length(site), an = atan(site.y, site.x);
      float ray = (.25 - .045 * min(k, 3.)) * (1. + .20 * sin(an * 5. + al.x * 9. + uT * .4) * al.y), l = r / ray, na = 1.2 / (uZoom * ray);
      vec3 b = fletri(m0.r);
      pr += b * (pas01(1. + na, 1. - na, l) * (.16 + .30 * nd.g) + exp(-pow(abs((l - .95) / (.13 + na * .3)), 2.)) * .62);
      for (int q = 0; q < 3; q++) { float w = al.x * 6.3 + float(q) * 2.1 + al.y; vec2 dq = site - vec2(cos(w), sin(w)) * ray * .45; pr += mix(b, vec3(.45, .45, 1.), .6) * exp(-dot(dq, dq) / .0034) * .55; }
    }
    col = mix(col, pr, pres);
  }
  /* isolées, les cellules n'ont pas de voile autour d'elles : leur propre fluorescence monte, avec un halo */
  float seul = 1. - pas01(.06, .30, a2.a);
  col += max(col - fond - voile, 0.) * .75 * seul + (h1 * .75 + h2 * .9) * seul;
  if (dehors(g) > 0.) col = fond * .4;
  /* l'oculaire : le champ s'assombrit en rond, avec un soupçon d'aberration */
  vec2 q = (px - .5 * uVue.zw) / max(uVue.z, uVue.w) * 2.; float r2 = dot(q, q);
  col *= mix(vec3(1.), vec3(.30, .34, .42), pas01(.45, 1.25, r2));
  col += (h21(floor(px) + floor(uT * 12.)) - .5) * .018;
  col = max(col, 0.); float haut = max(col.r, max(col.g, col.b));      /* l'éclat se tasse sans blanchir : la teinte reste */
  if (haut > .62 && uZoom > 0.) col *= (.62 + .36 * (1. - exp(-(haut - .62) / .36))) / haut;
  sortir(col);
}`;

  /* ═══════════ Wireworld : une plaque de verre épais, des pistes de cuivre poli, des électrons de lumière ═══════════ */
  /* rgb : la lumière des électrons (et ce qu'il en reste dans le métal) ; a : le cuivre */
  const L_CUIVRE = `
vec4 lumiere(vec4 m){
  if (m.r == 1.) return vec4(.34, .90, 1., 1.);
  if (m.r == 2.) return vec4(.90, .36, .09, 1.);
  float t = m.b / 255.;
  if (m.r == 3.) return vec4(vec3(.30, .11, .02) * t * t, 1.);
  return vec4(0.);
}`;
  const V_CUIVRE = COMMUN + `
float K[9];
vec2 seg(vec2 p, vec2 b){ return p - b * clamp(dot(p, b) / dot(b, b), 0., 1.); }
/* la pièce autour de l'établi : une verrière en haut à gauche, une lampe chaude au loin, le noir du dessous */
vec3 piece(vec3 r){
  float v = pas01(.60, .84, dot(r, normalize(vec3(-.50, -.72, .48)))) * (1. - .45 * exp(-pow(abs((r.x - r.y * .7 - .04) / .05), 2.)));
  vec3 c = mix(vec3(.012, .012, .016), vec3(.20, .22, .26), pas01(-.1, 1., r.z)) + vec3(.10, .12, .15) * pas01(.2, -.8, r.y);
  c += vec3(1., .98, .96) * v * 1.45;
  c += vec3(1., .56, .24) * pas01(.72, .98, dot(r, normalize(vec3(.70, .52, .42)))) * .55;
  return c;
}
void main(){
  vec2 px = pixelCase(), g = grille(), uv = g / vec2(uN), q0 = px / uVue.zw - .5;
  vec4 a1 = bicub(uH1, uv), a2 = bicub(uH2, uv), a3 = bicub(uH3, uv), a5 = texture(uH5, uv);
  vec3 h1 = a1.rgb, h2 = a2.rgb, h3 = a3.rgb;
  float mx = max(uVue.z, uVue.w), pp = 1. / uZoom;
  vec2 p = px / mx, dec = uCentre * uZoom / mx;
  /* sous le verre : le bois huilé de l'établi, assombri et verdi par l'épaisseur */
  vec4 pat = nf(g * .035 + 3., .035);
  vec2 bo = p + dec * .55; bo = vec2(bo.x * .30 + bo.y * .95, bo.y * .30 - bo.x * .95);      /* des planches, en biais */
  float pl = floor(bo.y * 5.), jeu = abs(fract(bo.y * 5.) - .5) * 2.; vec4 ray = np(vec2(bo.x * 1.1 + pl * 3.7, bo.y * 26. + pat.r * .8 + pl * 5.1));
  float veine = ray.r * .6 + ray.b * .4;
  vec3 etabli = mix(vec3(.040, .030, .026), vec3(.225, .128, .074), veine * veine) * (.72 + .5 * h21(vec2(pl, 3.))) * (1. - .75 * pas01(.93, .99, jeu)) * vec3(.70, .95, .98) + vec3(.002, .016, .020);
  /* le verre : teinté dans la masse, avec le reflet pâle d'une verrière qui glisse quand on se déplace */
  vec2 w = p + dec * .10; w.x += (pat.g - .5) * .05;
  float bande = fract((w.x * .86 + w.y * .42) * 1.35), carreau = fract((w.y * .86 - w.x * .42) * 3.1);
  float vitre = pas01(.02, .12, bande) * pas01(.52, .40, bande) * pas01(.01, .05, carreau) * pas01(.99, .95, carreau);
  float gloire = pow(max(0., 1. - length(q0 - vec2(-.22, -.34)) * 1.05), 2.);
  vec3 verre = etabli * (.75 + .9 * gloire) + vec3(.034, .056, .064) * vitre * (.35 + 1.5 * gloire) + vec3(.016, .034, .040) * gloire;
  /* la ville : loin, les pistes sont des avenues ; entre elles, des toits que leurs lampes effleurent */
  float loinV = pas01(10., 5., uZoom), pouls = uT * 1.7;
  float ville = pas01(9.5, 5.5, uZoom) * pas01(.9, 2., uZoom);
  float quartier = (pas01(.03, .30, a2.a) + pas01(.02, .16, a3.a) * .35) * pas01(.55, .25, a1.a);
  if (ville * quartier > .01 && uQ > 0) {
    vec2 b = g / 2.7, i = floor(b), fb = b - i, h = h22(i); vec2 demi = .26 + .16 * h22(i + 9.);
    vec2 db = abs(fb - .5 - (h - .5) * .12) - demi; float dd = max(db.x, db.y), toit = pas01(pp, -pp, dd);
    if (toit > 0.) {
    float haut = h21(i + 5.);
    float arete = exp(-pow(abs(dd / (pp * .9)), 2.)) * step(fb.x + fb.y, .98);
    vec3 im = (vec3(.050, .078, .098) * (.35 + haut) + vec3(.20, .27, .31) * arete * .6) * toit;
    vec2 fe = (fb * 5.), fi = floor(fe); float fen = step(.60, h21(fi + i * 7.)) * step(.55, h21(i + 21.)) * exp(-dot(fe - fi - .5, fe - fi - .5) * 9.) * pas01(.0, -.06, dd);
    im += mix(vec3(1., .62, .24), vec3(.72, .86, 1.), step(.82, h.y)) * fen * 1.7 * (.62 + .38 * sin(uT * (.5 + haut) + haut * 50. + fi.x * 3. + fi.y * 7.));
    verre = mix(verre, verre * .6 + im, quartier * ville * toit); }
  }
  /* ombre des pistes au fond du verre, décalée et douce ; la lumière des électrons descend la chercher */
  vec2 fondOmbre = (g - vec2(.85, 1.15)) / vec2(uN);
  float ombre = texture(uH1, fondOmbre).a;
  verre *= 1. - .72 * clamp(ombre * 1.5, 0., 1.);
  vec3 bas = texture(uH2, (g - vec2(.7, .95)) / vec2(uN)).rgb;
  verre += bas * (.10 + .30 * ray.g * pat.r) + h1 * .10 + h2 * .24 + h3 * .42 + a5.rgb * .50;
  /* la ville éclaire sa propre brume */
  verre += (vec3(1., .47, .17) * (a2.a * .085 + a3.a * .16) + h2 * .35 + h3 * .8) * loinV;
  vec3 col = verre;
  float pres = pas01(2.7, 4.4, uZoom);
  const vec3 CU = vec3(.96, .47, .245);
  if (pres < 1.) {
    vec4 l = loin2(g); float a = pas01(.05, .55, l.a), n = nf(g * .3, .3).r;
    col = mix(verre, CU * (.34 + .30 * n) * (.8 + .5 * gloire), a);
    col += vec3(1., .60, .24) * (a * .30 + a1.a * .14) + vec3(1., .72, .38) * pas01(.72, 1., h21(floor(g) + 2.)) * a * (.55 + .45 * sin(pouls + h21(floor(g)) * 40.)) * .55 + l.rgb * 1.7 + pow(l.rgb, vec3(2.)) * 1.2 + h1 * .5;
  }
  if (pres > 0.) {
    vec3 pr = verre; vec2 f0 = fract(g);
    /* la case, gravée au diamant dans le verre */
    vec2 dg = abs(f0 - floor(f0 + .5)) * uZoom;
    if (uZoom > 8.) pr += vec3(.045, .080, .088) * (max(exp(-dg.x * dg.x), exp(-dg.y * dg.y)) * .22 + exp(-dot(dg, dg) * .35) * .6) * pas01(8., 16., uZoom) * (.4 + gloire);
    if (a1.a > .002) {      /* loin du cuivre, il n'y a que le verre */
    ivec2 c = ivec2(floor(g)); vec2 f = g - vec2(c);
    vec4 M[9];
    for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) { M[j*3+i] = memo(c + ivec2(i - 1, j - 1)); K[j*3+i] = M[j*3+i].r > 0. ? 1. : 0.; }
    vec2 q = f - .5, u = vec2(9.), dirs = vec2(0.); float d = 9., liens = 0.;
    /* la case du milieu vers ses huit voisines (une diagonale seulement si aucun coude ne relie déjà) */
    if (K[4] > 0.) {
      u = q; d = length(q);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        if ((i == 0 && j == 0) || K[(j+1)*3+i+1] == 0.) continue;
        if (i != 0 && j != 0 && (K[3+i+1] > 0. || K[(j+1)*3+1] > 0.)) continue;
        vec2 e = seg(q, vec2(i, j)); float l = length(e); liens += 1.; dirs += vec2(i, j);
        if (l < d) { d = l; u = e; }
      }
    } else
    /* les diagonales qui frôlent un coin de la case */
    for (int j = -1; j <= 1; j += 2) for (int i = -1; i <= 1; i += 2)
      if (K[3+i+1] > 0. && K[(j+1)*3+1] > 0. && K[(j+1)*3+i+1] == 0.) { vec2 e = seg(q - vec2(i, 0), vec2(-i, j)); float l = length(e); if (l < d) { d = l; u = e; } }
    float demi = mix(.37, .245, pas01(4., 11., uZoom));    /* de loin, la piste garde une épaisseur visible */
    float piste = pas01(demi + pp * .8, demi - pp * .8, d);
    /* ombre de contact et filet de lumière au pied de la piste */
    pr *= 1. - .60 * exp(-pow(abs(max(0., d - demi) / .10), 2.)) * (1. - piste);
    vec4 br = nf(vec2(g.x + g.y, (g.x - g.y) * 7.) * .7, 4.);
    if (piste > 0.) {
      vec2 n = u / demi; float nl = dot(n, n);
      vec3 N = normalize(vec3(n * (.62 + .38 * nl) + (br.rg - .5) * .045 + (pat.rg - .5) * .20, sqrt(max(0., 1. - nl * .92)) + .10));
      vec3 R = vec3(2. * N.z * N.xy, 2. * N.z * N.z - 1.); R = normalize(R + vec3(q0 * .5, 0.));
      vec3 patine = mix(vec3(1.), vec3(.62, .50, .52), pas01(.55, .85, nf(g * .21 + 5., .21).g) * .7);
      vec3 cu = CU * patine * (piece(R) * (1.35 + .40 * br.b) + .075 + .10 * pas01(9., 4., uZoom)) + vec3(.035, .010, .003);
      cu += CU * (h1 * 1.5 + h2 * .9) * (.45 + .55 * N.z);           /* le cuivre renvoie la lumière des électrons */
      /* la soudure : une goutte d'étain là où les pistes se rejoignent ou s'arrêtent */
      if (K[4] > 0. && (liens >= 3. || liens <= 1.) && uZoom > 5.) {
        float rs = .335, ls = length(q) / rs, gs = pas01(1. + pp / rs, 1. - pp / rs, ls) * pas01(5., 9., uZoom);
        vec3 Ns = normalize(vec3(q / rs * (.4 + .6 * ls) + (br.gr - .5) * .10, sqrt(max(0., 1. - ls * ls * .9)) + .12));
        vec3 Rs = vec3(2. * Ns.z * Ns.xy, 2. * Ns.z * Ns.z - 1.);
        vec3 et = vec3(.78, .80, .82) * (piece(Rs) * .95 + .03) + vec3(.75, .85, .9) * (h1 * .9 + h2 * .4);
        cu = mix(cu, et, gs);
      }
      pr = mix(pr, cu, piste);
    }
    if (K[4] > 0. && (liens >= 3. || liens <= 1.) && uZoom > 5.) {       /* le bord de la goutte qui déborde sur le verre */
      float rs = .335, ls = length(q) / rs, gs = pas01(1. + pp / rs, 1. - pp / rs, ls) * pas01(5., 9., uZoom) * (1. - piste);
      vec3 Ns = normalize(vec3(q / rs * (.4 + .6 * ls), sqrt(max(0., 1. - ls * ls * .9)) + .12));
      vec3 Rs = vec3(2. * Ns.z * Ns.xy, 2. * Ns.z * Ns.z - 1.);
      pr *= 1. - .5 * exp(-pow(abs(max(0., ls - 1.) / .3), 2.)) * pas01(5., 9., uZoom) * (1. - piste);
      pr = mix(pr, vec3(.78, .80, .82) * (piece(Rs) * .95 + .03) + vec3(.75, .85, .9) * (h1 * .9 + h2 * .4), gs);
    }
    /* de loin, chaque case de cuivre est un réverbère */
    if (M[4].r > 0.) pr += vec3(1., .60, .25) * (exp(-dot(q, q) / .05) * .32 + exp(-dot(q, q) / .11) * step(.72, h21(vec2(c))) * (.55 + .45 * sin(pouls * (.5 + h21(vec2(c) + 3.)) + h21(vec2(c) + 8.) * 40.)) * .95) * loinV;
    /* les électrons : la tête s'allume, la queue rougeoie et s'éteint à mesure que la phase avance */
    for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
      vec4 m = M[j*3+i]; if (m.r == 0. || (m.r == 3. && m.b == 0.)) continue;
      vec2 e = q - vec2(i - 1, j - 1);
      float r2 = dot(e, e), fen = pas01(1., .45, max(abs(e.x), abs(e.y)));
      if (m.r == 1.) {
        float a = (.55 + .45 * pas01(0., .7, uPhase)) * fen;
        float croix = exp(-abs(e.x) * 9.) * exp(-e.y * e.y / .0016) + exp(-abs(e.y) * 9.) * exp(-e.x * e.x / .0016);
        pr += (vec3(.20, .78, 1.) * exp(-r2 / .12) * 1.1 + vec3(.95, 1., 1.) * (exp(-r2 / .022) * 1.15 + croix * .35 * pas01(9., 16., uZoom)) + vec3(.08, .32, .60) * exp(-r2 / .35) * (.45 + .9 * loinV)) * a * (1. + .5 * loinV);
      } else if (m.r == 2.) {
        vec3 chaud = mix(vec3(.55, .80, .75), vec3(1., .36, .05), pas01(0., .8, uPhase));
        pr += chaud * (exp(-r2 / .070) * mix(.95, .70, uPhase) + exp(-r2 / .3) * .16) * fen;
      } else { float t = m.b / 255.; pr += vec3(.60, .13, .02) * t * t * t * exp(-r2 / .06) * .6 * piste; }
    }
    }
    col = mix(col, pr, pres);
  }
  /* de loin, le cuivre garde sa lumière : le métal s'éclaire et baigne le verre autour de lui */
  col += col * smoothstep(.04, .30, col.r - col.b) * .35 * loinV + CU * (a1.a * .30 + a2.a * .22 + a3.a * .14) * loinV;
  if (dehors(g) > 0.) {   /* la plaque s'arrête : un chant de verre poli, puis l'établi */
    vec2 dv = max(-g, g - vec2(uN)); float d = max(dv.x, dv.y) * uZoom;
    col = etabli * .5 + vec3(.10, .26, .25) * exp(-d / 3.) + a5.rgb * .2;
  }
  col *= 1. - dot(q0, q0) * mix(.95, .55, loinV);
  sortir(epaule(col));
}`;

  /* Wireworld à l'encre : le schéma sur papier, pour lire un montage d'un coup d'œil */
  const L_PLAN = `
vec4 lumiere(vec4 m){
  if (m.r == 1.) return vec4(.75, .10, .08, 1.);
  if (m.r == 2.) return vec4(.85, .50, .15, .9);
  if (m.r == 3.) return vec4(.10, .13, .25, .55);
  return vec4(0.);
}`;
  const V_PLAN = COMMUN + `
void main(){
  vec2 px = pixelCase(), g = grille();
  vec2 p = px + uCentre * uZoom;
  vec3 pap = vec3(.94, .915, .85) - .05 * fbm(p * .006) + (h21(floor(p)) - .5) * .04 + (bruit(p * .4) - .5) * .04;
  vec3 col = pap;
  float pres = pas01(2.5, 6., uZoom);
  if (pres < 1.) { vec4 l = loin(g); col = mix(pap, l.rgb / max(l.a, .02), clamp(l.a * 2.2, 0., 1.)); }
  if (pres > 0.) {
    ivec2 c = ivec2(floor(g)); vec2 f = g - vec2(c) - .5;
    vec4 m = memo(c);
    vec3 pr = pap;
    vec2 dg = abs(f + .5 - floor(f + 1.)) * uZoom;
    pr *= 1. - .12 * max(1. - pas01(0., 1.3, dg.x), 1. - pas01(0., 1.3, dg.y)) * pas01(8., 16., uZoom);
    if (m.r > 0.) {
      float d = max(abs(f.x), abs(f.y)) - .44 + (bruit(g * 8.) - .5) * .06;
      float a = 1. - pas01(-1. / uZoom, 1. / uZoom, d);
      vec3 e = m.r == 1. ? vec3(.76, .10, .08) : m.r == 2. ? vec3(.90, .55, .14) : vec3(.11, .14, .27);
      pr = mix(pr, e * (.85 + .3 * fbm(g * 3.)), a * (m.r == 3. ? .86 : .96));
    }
    col = mix(col, pr, pres);
  }
  if (dehors(g) > 0.) col = pap * .8;
  sortir(col);
}`;

  const STYLES_AUTOMATE = [
    { id: 'phosphorescence', nom: 'Phosphorescence de nuit', L: L_PHOSPHO, V: V_PHOSPHO, traine: 11 },
    { id: 'vitrail', nom: 'Mosaïque de verre', L: L_VERRE, V: V_VERRE, traine: 6 },
    { id: 'encre', nom: 'Encre sur papier', L: L_ENCRE, V: V_ENCRE, traine: 8 },
    { id: 'broderie', nom: 'Broderie métallique', L: L_BRODERIE, V: V_BRODERIE, traine: 14 },
    { id: 'microscope', nom: 'Sous le microscope', L: L_MICRO, V: V_MICRO, traine: 7 },
  ];
  const STYLES_WW = [
    { id: 'cuivre', nom: 'Cuivre sur verre', L: L_CUIVRE, V: V_CUIVRE, traine: 2.5 },
    { id: 'plan', nom: 'Plan à l’encre', L: L_PLAN, V: V_PLAN, traine: 2 },
  ];

  const FS_LUMIERE = (corps) => PRE + 'uniform sampler2D uM;\n' + corps + '\nvoid main(){ o = lumiere(floor(texelFetch(uM, ivec2(gl_FragCoord.xy), 0) * 255. + .5)); }';

  function creer(gl, STYLES, ww) {
    const progs = {};
    const vao = gl.createVertexArray();
    const flott = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    let T = null;               // { l, h, memo: [a, b], k, lum, h1, h2, h3, h4, h5 }
    let vu = { gen: -1, version: -1, moteur: null, style: null, bord: null, zone: null, mips: false };
    /* La zone à tenir à jour : les cases visibles et une marge (les halos débordent), par blocs de 64 pour qu'un petit
       déplacement ne coûte rien. De près, sur une grande grille, cela évite de repasser un million de cases à chaque
       génération ; les traces hors champ sont les seules à en souffrir. null : toute la grille (vue de loin, ou à
       cheval sur le bord). */
    function zoneVisible(m, o) {
      const demi = [o.vue[2] / o.zoom / 2 + 40, o.vue[3] / o.zoom / 2 + 40];
      const x0 = Math.floor((o.centre[0] - demi[0]) / 64) * 64, y0 = Math.floor((o.centre[1] - demi[1]) / 64) * 64;
      const x1 = Math.ceil((o.centre[0] + demi[0]) / 64) * 64, y1 = Math.ceil((o.centre[1] + demi[1]) / 64) * 64;
      if (x0 < 0 || y0 < 0 || x1 > m.l || y1 > m.h || (x1 - x0) * (y1 - y0) > 0.6 * m.l * m.h) return null;
      return [x0, y0, x1, y1];
    }
    const contient = (a, b) => !a || (b && a[0] <= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] >= b[3]);

    function programme(nom, fs) {
      let P = progs[nom];
      if (P) return P;
      const q = LO.noyau.vgl(gl).programme(VS, fs, 'matiere');
      if (!q && !gl.isContextLost()) throw new Error('matière ' + nom + ' refusée');
      return (progs[nom] = q || { p: null, u: {} });
    }
    function cible(w, h, flottant, mips) {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
      if (flottant && flott) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, f, w, h };
    }
    let trame = null;
    /* 256 × 256, sans couture : deux nuages (cinq octaves), un grain moyen, un grain fin */
    function faireTrame() {
      const n = 256, h = LO.noyau.alea(20261), d = new Uint8Array(n * n * 4);
      const nuage = (base, oct) => {
        const v = new Float32Array(n * n); let a = 1;
        for (let o = 0; o < oct; o++, a *= 0.5) {
          const c = base << o, g = Float32Array.from({ length: c * c }, h), e = c / n;
          for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const X = x * e, Y = y * e, i = X | 0, j = Y | 0, i1 = (i + 1) % c, j1 = (j + 1) % c;
            let u = X - i, w = Y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
            v[y * n + x] += a * ((g[j * c + i] * (1 - u) + g[j * c + i1] * u) * (1 - w) + (g[j1 * c + i] * (1 - u) + g[j1 * c + i1] * u) * w);
          }
        }
        let m = 1e9, M = -1e9; for (const x of v) { if (x < m) m = x; if (x > M) M = x; }
        return v.map((x) => (x - m) / (M - m));
      };
      const c = [nuage(16, 4), nuage(16, 4), nuage(64, 2)];
      for (let i = 0; i < n * n; i++) { for (let k = 0; k < 3; k++) d[i * 4 + k] = c[k][i] * 255; d[i * 4 + 3] = h() * 255; }
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }
    const lacher = (c) => { gl.deleteTexture(c.t); gl.deleteFramebuffer(c.f); };
    function liberer() {
      if (!T) return;
      [...T.memo, T.lum, T.h1, T.h2, T.h3, T.h4, T.h5].forEach(lacher);
      T = null;
    }
    function allouer(l, h) {
      liberer();
      const d = (v, n) => Math.max(1, Math.round(v / n));
      T = { l, h, k: 0, memo: [cible(l, h), cible(l, h)], lum: cible(l, h, false, true),
        h1: cible(d(l, 2), d(h, 2), true), h2: cible(d(l, 4), d(h, 4), true), h3: cible(d(l, 8), d(h, 8), true),
        h4: cible(d(l, 16), d(h, 16), true), h5: cible(d(l, 32), d(h, 32), true) };
      vu.version = -1; vu.gen = -1;
    }
    function tex(unite, t) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); }
    function passe(P, cib, zone) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, cib.f); gl.viewport(0, 0, cib.w, cib.h);
      if (zone) {
        const kx = cib.w / T.l, ky = cib.h / T.h;
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(Math.floor(zone[0] * kx), Math.floor(zone[1] * ky), Math.ceil((zone[2] - zone[0]) * kx), Math.ceil((zone[3] - zone[1]) * ky));
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (zone) gl.disable(gl.SCISSOR_TEST);
    }
    function preparer() {
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
      gl.colorMask(true, true, true, true); gl.bindVertexArray(vao);
    }
    /* suivre le moteur : mémoire, lumière, halos ; rien si rien n'a changé */
    function observer(m, st, o) {
      const bord = (m.lois && m.lois.bord) || 'tore';
      if (!T || T.l !== m.l || T.h !== m.h) allouer(m.l, m.h);
      const version = m.version === undefined ? m.generation : m.version;
      const neuf = vu.moteur !== m || vu.version < 0 || m.generation < vu.gen || m.generation - vu.gen > 600;
      const zone = zoneVisible(m, o), mips = o.zoom < 10;
      const horsZone = !neuf && !contient(vu.zone, zone);
      const change = neuf || horsZone || vu.version !== version || vu.gen !== m.generation;
      const relumiere = change || vu.style !== st.id || vu.bord !== bord || (mips && !vu.mips);
      if (!relumiere) return;
      if (change) {
        const s = m.texture();
        preparer();
        const P = programme('memo', FS_MEMO);
        gl.useProgram(P.p);
        tex(0, s.tex); tex(1, T.memo[T.k].t);
        gl.uniform1i(P.u.uS, 0); gl.uniform1i(P.u.uM, 1); gl.uniform1f(P.u.uEch, s.echelle);
        gl.uniform1f(P.u.uK, neuf ? 0 : m.generation - vu.gen); gl.uniform1i(P.u.uNeuf, neuf ? 1 : 0); gl.uniform1i(P.u.uWW, ww ? 1 : 0);
        gl.uniform1f(P.u.uDec, Math.exp(-1 / st.traine));
        passe(P, T.memo[1 - T.k], zone);
        T.k = 1 - T.k;
      } else preparer();
      const rep = bord === 'tore' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      for (const c of [T.lum, T.h1, T.h2, T.h3, T.h4, T.h5]) { tex(0, c.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep); }
      const PL = programme('lum-' + st.id, FS_LUMIERE(st.L));
      gl.useProgram(PL.p); tex(0, T.memo[T.k].t); gl.uniform1i(PL.u.uM, 0);
      passe(PL, T.lum, zone);
      tex(0, T.lum.t);
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);    /* les réductions ne servent qu'à la vue de loin */
      const PF = programme('flou', FS_FLOU);
      gl.useProgram(PF.p); gl.uniform1i(PF.u.uS, 0);
      let source = T.lum;
      for (const c of [T.h1, T.h2, T.h3, T.h4, T.h5]) {
        tex(0, source.t);
        if (source === T.lum) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform2f(PF.u.uPas, 1.0 / source.w, 1.0 / source.h); gl.uniform2f(PF.u.uTaille, c.w, c.h);
        passe(PF, c, zone);
        if (source === T.lum) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        source = c;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      /* la zone réellement à jour : ailleurs, la mémoire date */
      vu = { gen: m.generation, version, moteur: m, style: st.id, bord, zone, mips };
    }

    return {
      dessiner(m, o) {
        if (gl.isContextLost()) return;
        const st = STYLES.find((s) => s.id === o.style) || STYLES[0];
        observer(m, st, o);
        if (!trame) trame = faireTrame();
        preparer();
        const P = programme('vue-' + st.id, st.V);
        const [vx, vy, vl, vh] = o.vue;
        gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null);
        gl.viewport(vx, vy, vl, vh);
        gl.useProgram(P.p);
        tex(0, T.memo[T.k].t); tex(1, T.lum.t); tex(2, T.h1.t); tex(3, T.h2.t); tex(4, T.h3.t); tex(5, T.h5.t); tex(6, trame);
        const u = P.u;
        if (u.uM) gl.uniform1i(u.uM, 0); if (u.uL) gl.uniform1i(u.uL, 1);
        if (u.uH1) gl.uniform1i(u.uH1, 2); if (u.uH2) gl.uniform1i(u.uH2, 3); if (u.uH3) gl.uniform1i(u.uH3, 4);
        if (u.uH5) gl.uniform1i(u.uH5, 5); if (u.uB) gl.uniform1i(u.uB, 6);
        gl.uniform4f(u.uVue, vx, vy, vl, vh);
        gl.uniform2f(u.uCentre, o.centre[0], o.centre[1]);
        gl.uniform1f(u.uZoom, o.zoom);
        if (u.uT) gl.uniform1f(u.uT, (o.t || 0) % 3600);
        if (u.uPhase) gl.uniform1f(u.uPhase, o.phase === undefined ? 1 : Math.max(0, Math.min(1, o.phase)));
        gl.uniform2i(u.uN, m.l, m.h);
        gl.uniform1i(u.uTore, vu.bord === 'mort' ? 0 : 1);
        if (u.uQ) gl.uniform1i(u.uQ, o.qualite === 'eco' ? 0 : o.qualite === 'beau' ? 2 : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        for (let i = 6; i >= 0; i--) tex(i, null);
      },
      /* oublier les traces (nouveau départ) */
      oublier() { vu.version = -1; vu.moteur = null; },
      detruire() {
        liberer(); if (trame) gl.deleteTexture(trame);
        for (const k in progs) if (!progs[k].commun) gl.deleteProgram(progs[k].p);
        gl.deleteVertexArray(vao);
      },
    };
  }

  const fiche = (s) => ({ id: s.id, nom: s.nom });
  /* les programmes d'un banc d'automate, pour les compiler d'avance (mêmes textes que ceux demandés au dessin) */
  const liste = (STYLES) => () => [FS_MEMO, FS_FLOU, ...STYLES.flatMap((s) => [FS_LUMIERE(s.L), s.V])].map((f) => [VS, f, 'matiere']);
  LO.matieres.automate = { programmes: liste(STYLES_AUTOMATE), styles: STYLES_AUTOMATE.map(fiche), creer: (gl) => creer(gl, STYLES_AUTOMATE, false) };
  LO.matieres.wireworld = { programmes: liste(STYLES_WW), styles: STYLES_WW.map(fiche), creer: (gl) => creer(gl, STYLES_WW, true) };
})(window.LO);

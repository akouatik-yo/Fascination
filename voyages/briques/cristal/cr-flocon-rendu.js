/* Le Cristal · le flocon : l'image (agent A). WebGL 2, briques gl (VGL) et tirage (TIRAGE).
   1. matiere : la grille hexagonale de la croissance → une carte cartésienne à la finesse de l'écran, qui ne couvre que ce
      qu'on regarde (présence, hauteur, naissance). Les bords restent nets à toute échelle ;
   2. relief : hauteur du dessus (biseau, nervures, creux) et sa pente ;
   3. glace : lancer de rayons dans une plaque d'épaisseur variable : reflet de Fresnel, réfraction, réflexion interne sur
      la face du dessous, sortie vers le fond. Aucune arête claire n'est peinte : une arête brille quand sa pente renvoie la lampe ;
   4. mise au point : disque de flou selon la distance au plan net ; puis halo et tirage communs. */
(function (CR) {
  'use strict';

  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D;
in vec2 vUv; out vec4 o;
`;
  const MATIERE = TETE + `
uniform usampler2D uCel; uniform vec4 uFen; uniform float uC; uniform int uN; uniform vec2 uChoix, uTour;
void main(){
  vec2 X = uFen.xy + (vUv - .5) * uFen.zw; X = vec2(X.x * uTour.x + X.y * uTour.y, X.y * uTour.x - X.x * uTour.y);   // le flocon n'est pas d'équerre
  float rr = X.y / .8660254, qq = X.x - rr * .5; ivec2 b = ivec2(floor(vec2(qq, rr) + .5));
  float w = 0., a = 0., wi = 0., h = 0., n = 0., ch = 0.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){
    ivec2 c = b + ivec2(i, j); vec2 d = vec2(c) - vec2(qq, rr); d = vec2(d.x + d.y * .5, d.y * .8660254);
    float dd = dot(d, d), k = max(1. - dd / 3.2, 0.), kh = max(1. - dd / 5.4, 0.); if (kh <= 0.) continue; k = k * k * k; kh *= kh;
    ivec2 t = c + ivec2(uC); if (t.x < 0 || t.y < 0 || t.x >= uN || t.y >= uN) { w += k; continue; }
    vec4 v = vec4(texelFetch(uCel, t, 0)) / 65535.; float p = v.r;
    w += k; a += k * p;
    if (v.g > 0. || v.b > 0.) { wi += kh; h += kh * v.g; n += kh * v.b; ch += kh * step(uChoix.x, v.b) * step(v.b, uChoix.y); }
  }
  wi = max(wi, 1e-4);
  o = vec4(a / w, h / wi, n / wi, ch / wi);
}`;

  /* hauteur du dessus, en part de l'épaisseur ; le flou vient des étages de la carte */
  const HAUT = `
uniform float uTx;                          // texels par cellule
float lod(float cellules){ return max(0., log2(max(cellules * uTx, 1.))); }
float hautDe(sampler2D M, vec2 uv){
  vec4 m = texture(M, uv); if (m.r < .02) return 0.;
  m.g = mix(m.g, textureLod(M, uv, lod(2.2)).g, smoothstep(5., 12., uTx) * .75);      // de près, la maille du calcul s'efface
  vec4 l = textureLod(M, uv, lod(9.)), g = textureLod(M, uv, lod(34.));
  float biseau = clamp((m.r - .40) / .46, 0., 1.); biseau = 1. - pow(1. - biseau, 1.4);      // un chanfrein presque plan : la glace a des arêtes, pas des bourrelets
  float hl = l.g / 1., ne = l.b;
  float nervure = m.g - hl;                                                     // plus épais que ses voisins : la trace d'une pointe
  float creux = clamp((m.b - ne) * 7. - .12, 0., .5) * smoothstep(.75, 1., l.r); // comblé bien après ses voisins : un creux, une bulle
  float bourrelet = smoothstep(1., .55, l.r) * .10;                               // le bord croît plus vite que le milieu
  return biseau * clamp(.30 + .34 * m.g + 1.5 * nervure + bourrelet - creux * .9, .10, 1.2);
}`;
  const RELIEF = TETE + `uniform sampler2D uM; uniform vec2 uT;` + HAUT + `
void main(){
  float a = hautDe(uM, vUv + vec2(uT.x, 0.)), b = hautDe(uM, vUv - vec2(uT.x, 0.)), c = hautDe(uM, vUv + vec2(0., uT.y)), d = hautDe(uM, vUv - vec2(0., uT.y));
  float h = hautDe(uM, vUv);
  o = vec4(vec2(a - b, c - d) * .5 * uTx, h, texture(uM, vUv).r);
}`;

  const GLACE = TETE + `
uniform sampler2D uM, uR, uV;
uniform vec4 uFen; uniform float uTx, uPx, uD, uEp, uZf, uOuv, uGros, uBrume, uLoin, uPresence, uEcart, uCouches, uLueur, uT;
uniform vec2 uRes, uCam, uPos, uDecale; uniform mat3 uRep;   // colonnes : axes du flocon dans le monde
uniform vec3 uL, uCoulL, uLum; uniform int uPas, uFin;
const float IOR = 1.31;
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float puis(float x, float n){ return pow(max(x, 0.), n); }
vec2 uvDe(vec2 p){ return (p - uFen.xy) / uFen.zw + .5; }

/* ── ce qui éclaire ── */
/* au-dessus : la pièce sombre, la lampe rasante, un reste d'aube à l'opposé */
vec3 dessus(vec3 d){
  float c = clamp(dot(d, uL), 0., 1.);
  vec3 l = uCoulL * (900. * puis(c, 700.) + 190. * puis(c, 90.)) + vec3(.44, .78, 1.32) * (24. * puis(c, 18.) + .9 * puis(c, 4.));
  vec3 L2 = normalize(vec3(-uL.y * .55 - uL.x * .8, uL.x * .55 - uL.y * .8, .34));
  float c2 = clamp(dot(d, L2), 0., 1.);
  l += vec3(.16, .38, 1.) * (60. * puis(c2, 60.) + 2.4 * puis(c2, 10.));
  vec3 piece = mix(vec3(.02, .04, .10), vec3(.05, .11, .28), smoothstep(-.2, .9, d.z));
  // la fenêtre de la cabane : une grande tache pâle, sans bord : une face s'allume quand elle la renvoie
  vec2 f = d.xy / max(d.z, .05) - vec2(-.62, .80);
  float fen = smoothstep(.62, .12, abs(f.x)) * smoothstep(.70, .14, abs(f.y)) * step(0., d.z);
  return (l * mix(1., .5, uLum.y) + piece + vec3(.27, .64, 1.40) * fen * 1.35 * (1. - .75 * uLum.y)) * (1. - .75 * uLum.z);
}
/* derrière : le velours éclairé de biais */
vec3 velours(vec2 w, float ombre){
  vec2 ax = normalize(uL.xy + 1e-4); float le = dot(w, ax) / 260., tr = dot(w, vec2(-ax.y, ax.x)) / 260.;
  float nappe = exp(-(le - .75) * (le - .75) * .85 - tr * tr * .75);
  float poil = texture(uV, w / 150.).r - .5, gros = bruit(w / 46.) * .6 + bruit(w / 17.) * .4 - .5;
  float g = 1. + poil * .55 + gros * .30;
  vec3 c = vec3(.0009, .0019, .0085) * g + vec3(.0050, .0115, .050) * nappe * g;
  return c * ombre;
}
/* derrière, lumières colorées : quatre lampes de couleur sous la platine ; la pente de la glace choisit la sienne */
vec3 couleurs(vec2 w, vec3 d){
  vec2 s = w / 1700. + d.xy / max(-d.z, .25) * 2.1; s = s / (1. + .16 * length(s));
  float a = .55 * sin(uT * .05); s = mat2(cos(a), -sin(a), sin(a), cos(a)) * s;
  vec3 c = vec3(.006, .020, .085) + vec3(.006, .030, .15) * exp(-dot(s, s) * 1.6);
  vec2 q = s - vec2(-1.05, .35); c += vec3(.01, .16, 1.35) * exp(-dot(q, q) * 2.6);
  q = s - vec2(-.15, -1.25); c += vec3(.95, .045, .75) * exp(-dot(q, q) * 3.0);
  q = s - vec2(1.20, -.35); c += vec3(2.1, .52, .05) * exp(-dot(q, q) * 3.2);
  q = s - vec2(.50, 1.20); c += vec3(.02, .85, .85) * exp(-dot(q, q) * 3.0);
  return c;
}
/* derrière, fond clair : une ouverture ronde ; ce que la glace dévie trop tombe dans le noir */
vec3 clair(vec2 w, vec3 d){
  float s = length(d.xy) / max(-d.z, .2);
  float ouv = .5 * smoothstep(.70, .20, s) + .24 * smoothstep(.34, .0, s) + .26 * smoothstep(.15, .0, s);
  float c = 1. - .20 * smoothstep(60., 460., length(w));
  return mix(vec3(.035, .075, .17), vec3(.93, 1.02, 1.12) * c, ouv);
}
vec3 fond(vec3 P, vec3 d, float ombre){
  float dz = max(-d.z, .10); vec2 w = P.xy + d.xy / dz * (P.z + uEcart);
  vec3 c = vec3(0.);
  if (uLum.x > .001) { c += uLum.x * mix(velours(w, ombre), vec3(.004, .009, .030), smoothstep(.35, .12, -d.z)); }
  if (uLum.y > .001) c += uLum.y * couleurs(w, d) * mix(1., ombre, .4);
  if (uLum.z > .001) c += uLum.z * clair(w, d) * mix(1., ombre, .35);
  return c;
}
/* l'ombre de la glace sur le velours : pâle, bordée de clair (la glace concentre ce qu'elle laisse passer) */
float ombreEn(vec2 w, float flou){
  vec3 n = uRep[2]; vec3 P = vec3(w, -uEcart); float k = dot(uL, n);
  vec3 H = P + uL * (dot(vec3(uPos, uLoin) - P, n) / max(k, .12)) - vec3(uPos, uLoin);
  vec2 u = uvDe(vec2(dot(H, uRep[0]), dot(H, uRep[1])));
  float a = textureLod(uM, u, log2(max(flou * uTx, 1.))).r, b = textureLod(uM, u, log2(max(flou * 3. * uTx, 1.))).r;
  return clamp(1. - .42 * a + .8 * max(b - a, 0.), .3, 1.5);
}

vec4 lireR(vec2 u){
  if (uFin == 0) return texture(uR, u, uBrume);
  // vue rapprochée : lecture bicubique (quatre lectures), les reflets restent lisses
  vec2 T = vec2(textureSize(uR, 0)), p = u * T - .5, f = fract(p); p -= f;
  vec2 f2 = f * f, f3 = f2 * f, w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3, ua = (p - .5 + w1 / a) / T, ub = (p + 1.5 + w3 / b) / T;
  return a.y * (a.x * texture(uR, ua) + b.x * texture(uR, vec2(ub.x, ua.y))) + b.y * (a.x * texture(uR, vec2(ua.x, ub.y)) + b.x * texture(uR, ub));
}

void main(){
  vec2 e = (gl_FragCoord.xy - .5 * uRes - uDecale) * uPx;          // cellules, dans le plan du flocon
  vec3 oeil = vec3(uCam, uD), d = normalize(vec3(e, -uD));
  // le fond, vu directement
  vec2 wf = uCam + e * (uD + uEcart) / uD;
  float om = ombreEn(wf, 13.);
  vec3 col = fond(vec3(uCam + e, 0.), d, om);
  float coc = 0.;
  // dans le repère du flocon
  vec3 O = oeil - vec3(uPos, uLoin); vec3 ro = vec3(dot(O, uRep[0]), dot(O, uRep[1]), dot(O, uRep[2])), rd = vec3(dot(d, uRep[0]), dot(d, uRep[1]), dot(d, uRep[2]));
  if (rd.z > -.05) { o = vec4(col, coc); return; }
  float t0 = (uEp * 1.1 - ro.z) / rd.z, t1 = (-uEp * .45 - ro.z) / rd.z;
  // marche dans l'épaisseur : d'abord grossière, puis resserrée ; de face, un seul pas suffit
  float t = t1, dt = (t1 - t0) / float(uPas), ta = t0; bool pris = false; vec4 R = vec4(0.); float cote = 0.;
  for (int i = 0; i <= uPas; i++){
    float ti = t0 + dt * float(i); vec3 q = ro + rd * ti; float h = textureLod(uR, uvDe(q.xy), uBrume).b * uEp;
    if (h > .02 * uEp && q.z <= h && q.z >= -.42 * h - .03 * uEp) { pris = true; t = ti; if (i > 0) { float a = ti - dt, b = ti; for (int k = 0; k < 4; k++) { float m = .5 * (a + b); vec3 s = ro + rd * m; float hm = textureLod(uR, uvDe(s.xy), uBrume).b * uEp; if (hm > .02 * uEp && s.z <= hm) b = m; else a = m; } t = b; } break; }
  }
  vec3 q = ro + rd * t; vec2 u = uvDe(q.xy);
  R = lireR(u);
  float bord = clamp(uPx * .42, .03, .38), presence = smoothstep(.45 - bord, .45 + bord, R.a) * uPresence;   // bord lissé sur un pixel
  if (pris && uPas > 10) presence = max(presence, uPresence * smoothstep(.02, .06, R.b));
  if (presence > .003){
    vec4 M = texture(uM, u);
    vec3 V = -rd; vec2 g = R.rg * uEp;
    // marches de croissance : la naissance découpe des terrasses, fines comme un cheveu, exactes à toute échelle
    vec2 du = vec2(1.2 / uTx / uFen.z, 0.), dv = vec2(0., 1.2 / uTx / uFen.w);
    vec2 gn = vec2(texture(uM, u + du).b - texture(uM, u - du).b, texture(uM, u + dv).b - texture(uM, u - dv).b) * uTx / 2.4;
    float ph = M.b * uCouches + 1.1 * sin(M.b * 61.) + .7 * sin(M.b * 143. + 1.), fr = fract(ph), pente = length(gn) * uCouches, large = max(pente * uPx * 1.4, .10);
    float marche = smoothstep(large, 0., min(fr, 1. - fr)) * smoothstep(.40, .10, pente * uPx) * smoothstep(.8, .98, M.r);
    g += gn / max(length(gn), 1e-5) * marche * .26 * (.5 + .5 * hash(vec2(floor(ph + .5), 3.)));
    // rugosité vraie : la glace n'est jamais un miroir parfait
    g += (vec2(bruit(q.xy * 1.7), bruit(q.xy * 1.7 + 31.)) - .5) * .045 + (vec2(bruit(q.xy * .23), bruit(q.xy * .23 + 17.)) - .5) * .05;
    vec3 N = normalize(vec3(-g, 1.)); float nv = max(dot(N, V), .02);
    float F = .018 + .982 * puis(1. - nv, 5.);
    vec3 P = vec3(uPos, uLoin) + uRep * q;
    // reflet du dessus
    vec3 r = uRep * reflect(rd, N); r.z = max(r.z, .001);
    vec3 cr = dessus(normalize(r));
    // dans la glace
    vec3 T = refract(rd, N, 1. / IOR); float ep = max(R.b, .04) * uEp * 1.42, tz = max(-T.z, .2); vec2 q2 = q.xy + T.xy / tz * ep; float trajet = ep / tz;
    vec4 B = textureLod(uR, uvDe(q2), max(1.2, uBrume)); vec3 Nb = normalize(vec3(-B.rg * uEp * .42, -1.));   // face du dessous, vers le bas
    vec3 dehors = refract(T, -Nb, IOR); float cb = max(dot(T, Nb), 0.);
    float Fb = dot(dehors, dehors) < .01 ? 1. : .018 + .982 * puis(1. - max(dot(dehors, Nb), 0.), 5.);
    // vers le bas : le fond, dévié
    vec3 cbas = vec3(0.);
    if (Fb < .999) { vec3 dw = uRep * dehors; vec3 Pb = P - uRep[2] * ep; vec2 wv = Pb.xy + dw.xy / max(-dw.z, .1) * (Pb.z + uEcart); cbas = fond(Pb, dw, ombreEn(wv, 6.)); }
    // vers le haut : renvoyé par la face du dessous, ressort par le dessus (ou reste pris : la glace s'allume de l'intérieur)
    vec3 mont = reflect(T, -Nb); vec2 q3 = q2 + mont.xy / max(mont.z, .2) * ep; vec4 H3 = textureLod(uR, uvDe(q3), max(.8, uBrume)); vec3 N3 = normalize(vec3(-H3.rg * uEp, 1.));
    vec3 sort = refract(mont, -N3, IOR); vec3 chaut; vec3 guide = uCoulL * vec3(.42, .62, 1.) * .16 + vec3(.012, .026, .07);
    chaut = dot(sort, sort) < .01 ? guide : dessus(normalize(uRep * sort)); chaut = chaut / (1. + .11 * max(chaut.r, max(chaut.g, chaut.b)));
    vec3 teinte = exp(-trajet * vec3(.020, .0075, .0032));
    vec3 dedans = mix(cbas, chaut, clamp(Fb, 0., 1.)) * teinte;
    // la lampe qui entre par les flancs et se perd dans la matière : un voile bleu, plus dense où c'est épais ou fendu
    float flanc = puis(dot(normalize(vec3(-g * 1.6, .35)), vec3(dot(uL, uRep[0]), dot(uL, uRep[1]), dot(uL, uRep[2]))) - uL.z * 1.1, 1.3);
    vec3 voile = uCoulL * vec3(.30, .52, .95) * (.001 + .20 * flanc) * (.15 + R.b) * (uLum.x + .35 * uLum.y);
    // bulles et creux : de minuscules miroirs dans la profondeur
    float n1 = bruit(q.xy * .9 + 5.), bu = smoothstep(.80, .90, n1) * smoothstep(.55, 1., R.b) * smoothstep(.9, 1., M.r);
    dedans = mix(dedans, dedans * .55 + voile * 1.8, bu * .7);
    vec3 glace = (cr * F + dedans * (1. - F) + voile) * (1. + uLum.x * .9);
    // passage choisi dans le ciel : la matière née alors s'éclaire
    glace += vec3(1., .56, .20) * M.a * uLueur * (.05 + .5 * R.b * R.b);
    col = mix(col, glace, presence);
    coc = P.z - uZf;
  } else coc = -uEcart * .0;
  coc = clamp(coc * uOuv / uPx, -uGros, uGros);
  o = vec4(max(col, 0.), coc);
}`;

  /* mise au point : 28 lectures en spirale ; chacune ne déborde que si son propre flou l'y porte */
  const NET = TETE + `
uniform sampler2D uS, uG; uniform vec2 uT;
void main(){
  vec4 c = textureLod(uS, vUv, 0.); float r0 = abs(c.a);
  float rm = max(r0, texture(uG, vUv).r);
  if (rm < .6) { o = vec4(c.rgb, 1.); return; }
  vec3 s = c.rgb; float w = 1., ld = max(0., log2(rm / 3.2));
  for (int i = 1; i <= 34; i++){
    float f = sqrt(float(i) / 34.), a = float(i) * 2.39996; vec2 dd = vec2(cos(a), sin(a)) * f * rm;
    vec4 e = textureLod(uS, vUv + dd * uT, ld); float ok = smoothstep(f * rm - 1., f * rm + 1., max(abs(e.a), r0 * .9));
    vec3 v = min(e.rgb, vec3(24.)); s += v * ok; w += ok;
  }
  o = vec4(s / w, 1.);
}`;
  /* le plus grand flou des environs, sur une petite image : un bord flou déborde ainsi sur ce qui l'entoure, sans franges */
  const GROS = TETE + `uniform sampler2D uS; uniform vec2 uT; uniform float uPremier;
void main(){ float m = 0.;
  if (uPremier > .5) { for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) m = max(m, abs(textureLod(uS, vUv + (vec2(i, j) - 1.5) * uT * 2., 0.).a)); }
  else for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) { float e = texture(uS, vUv + vec2(i, j) * uT).r; if (e * .125 + 1. > length(vec2(i, j))) m = max(m, e); }
  o = vec4(m, 0., 0., 1.); }`;

  const LUMIERES = {
    velours: { p: [1, 0, 0] },
    couleurs: { p: [0, 1, 0] },
    clair: { p: [0, 0, 1] }
  };

  /* F = CR.floconRendu.creer(canvas, noyau) */
  CR.floconRendu = {
    LUMIERES,
    creer(canvas, K, surPerte) {
      const N = K.N;
      let X = VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'flocon', perdu() { surPerte && surPerte(true); }, restaure() { construire(); surPerte && surPerte(false); } });
      if (!X) return null;
      let gl = X.gl, P = {}, T = null, cel = null, tM = null, tR = null, tV = null, sc = null, net = null, g1 = null, g2 = null, W = 0, H = 0, fenetre = null, sale = true, neuf = true, choix = [2, -1], imgV = null;
      function construire() {
        gl = X.gl; P = { matiere: X.programme(null, MATIERE, 'matière'), relief: X.programme(null, RELIEF, 'relief'), glace: X.programme(null, GLACE, 'glace'), net: X.programme(null, NET, 'net'), gros: X.programme(null, GROS, 'grand flou') };
        T = TIRAGE.creer(X, { niveaux: 6 });
        cel = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, cel);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16UI, N, N);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        tM = tR = sc = net = g1 = g2 = null; tV = X.texture(1, 1, { donnees: new Uint8Array([128, 128, 128, 255]) }); if (imgV) velours(imgV);
        const w = W, h = H; W = H = 0; sale = neuf = true; if (w) taille(w, h);
      }
      function velours(img) {
        imgV = img; const t = document.createElement('canvas'); t.width = t.height = 512; const c = t.getContext('2d'); c.drawImage(img, 0, 0, 512, 512);
        X.liberer(tV); tV = X.texture(512, 512, { source: t, repete: true, mip: true, aniso: true });
      }
      const mips = (c) => { gl.bindTexture(gl.TEXTURE_2D, c.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
      function taille(w, h) {
        if (w === W && h === H) return; W = w; H = h;
        for (const c of [tM, tR, sc, net, g1, g2]) X.liberer(c);
        // carte de matière : les proportions de l'écran, 1,5 million de texels au plus
        const k = Math.min(1.25, Math.sqrt(1.5e6 / (w * h))), mw = Math.round(w * k), mh = Math.round(h * k);
        tM = X.cible(mw, mh, {}); tR = X.cible(mw, mh, {}); mips(tM); mips(tR);
        sc = X.cible(w, h, {}); mips(sc); net = X.cible(w, h, {}); g1 = X.cible(Math.ceil(w / 8), Math.ceil(h / 8), {}); g2 = X.cible(g1.w, g1.h, {}); T.taille(w, h); sale = neuf = true;
      }
      /* cellules : Uint16Array N×N×4 ; lignes : [première, dernière] */
      function matiere(cellules, lignes) {
        gl.bindTexture(gl.TEXTURE_2D, cel); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        const a = neuf || !lignes ? 0 : lignes[0], b = neuf || !lignes ? N - 1 : lignes[1];
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, N, b - a + 1, gl.RGBA_INTEGER, gl.UNSIGNED_SHORT, cellules, a * N * 4); sale = true; neuf = false;
      }
      /* la carte suit le regard : refaite si la matière change, si l'on s'approche, ou si l'on sort de la marge */
      function carte(v) {
        // le point du flocon au milieu de l'écran, et ce que l'écran en couvre (davantage s'il penche)
        const px = v.px, m = v.repere, O = [v.cam[0] - v.pos[0], v.cam[1] - v.pos[1], v.D - v.loin], d = [-v.decale[0] * px, -v.decale[1] * px, -v.D], s = (a, i) => a[0] * m[i] + a[1] * m[i + 1] + a[2] * m[i + 2];
        const t = -s(O, 6) / s(d, 6), cx = s(O, 0) + t * s(d, 0), cy = s(O, 3) + t * s(d, 3), k = t * (1.04 + 1.1 * (1 / Math.max(0.35, m[8]) - 1)), vw = W * px * k, vh = H * px * k, f = fenetre;
        const bon = f && Math.abs(W / H - f[2] / f[3]) < 0.01 && f[2] < vw * 1.36 && Math.abs(cx - f[0]) < (f[2] - vw) / 2 && Math.abs(cy - f[1]) < (f[3] - vh) / 2;
        if (bon && !sale) return;
        if (!bon) fenetre = [cx, cy, vw * 1.13, vh * 1.13];
        sale = false;
        const tx = tM.w / fenetre[2];
        X.passe(P.matiere, tM, { uCel: cel, uFen: fenetre, uC: K.C, uN: N, uChoix: choix, uTour: v.tour });
        gl.bindTexture(gl.TEXTURE_2D, tM.t); gl.generateMipmap(gl.TEXTURE_2D);
        X.passe(P.relief, tR, { uM: tM, uT: [1 / tM.w, 1 / tM.h], uTx: tx });
        gl.bindTexture(gl.TEXTURE_2D, tR.t); gl.generateMipmap(gl.TEXTURE_2D);
      }
      function dessiner(v, sortie) {
        if (X.perdu || !tM) return false;
        carte(v);
        const tx = tM.w / fenetre[2];
        X.passe(P.glace, sc, {
          uM: tM, uR: tR, uV: tV, uFen: fenetre, uTx: tx, uPx: v.px, uD: v.D || 1150, uEp: v.ep || 8, uZf: v.zf || 0, uOuv: v.ouverture || 0, uGros: v.gros || 22, uBrume: v.brume || 0,
          uLoin: v.loin || 0, uPresence: v.presence == null ? 1 : v.presence, uEcart: v.ecart || 16, uCouches: v.couches || 52, uLueur: v.lueur || 0, uT: v.t || 0, uRes: [W, H], uCam: v.cam, uPos: v.pos, uDecale: v.decale,
          uRep: v.repere, uL: v.lampe, uCoulL: v.couleur || [1, .93, .82], uLum: v.lum, uPas: v.pas || 1, uFin: tx * v.px < 0.6 ? 1 : 0
        });
        let src = sc;
        if (v.ouverture > 0) { gl.bindTexture(gl.TEXTURE_2D, sc.t); gl.generateMipmap(gl.TEXTURE_2D); X.passe(P.gros, g1, { uS: sc, uT: [1 / W, 1 / H], uPremier: 1 }); X.passe(P.gros, g2, { uS: g1, uT: [1 / g1.w, 1 / g1.h], uPremier: 0 }); X.passe(P.net, net, { uS: sc, uG: g2, uT: [1 / W, 1 / H] }); src = net; }
        const m = v.lum; T.composer(src, sortie || null, { halo: (0.55 * m[0] + 0.42 * m[1] + 0.06 * m[2]), seuil: [0.5, 2.2], poids: [0.9, 1, 1, 0.8, 0.6, 0.5], courbe: 'epaule', genou: 0.62, blanc: 0.4, expo: 1 + 0.32 * m[0] + 0.2 * m[1], vignette: 0.55 * m[0] + 0.7 * m[1] + 0.22 * m[2], grain: 1.6 / 255, t: v.t || 0 });
        return true;
      }
      construire();
      const perdre = () => X.toutLiberer();
      return {
        canvas, taille, matiere, dessiner, velours, gl: () => gl, contexte: () => X,
        choisir(a, b) { if (a !== choix[0] || b !== choix[1]) { choix = [a, b]; sale = true; } },
        detruire() { perdre(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
      };
    }
  };
})(window.CR);

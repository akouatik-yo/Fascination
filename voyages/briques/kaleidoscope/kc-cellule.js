/* La Cathédrale de poche · kc-cellule.js : la chambre éclairée par derrière (agent A). Contrat : CONTRAT.md §4.
   Rendu de la seule partie utile de la cellule ([-E, E]², E donné par les miroirs) à la densité de l'écran × zoom :
   les contours sont calculés dans le nuanceur (distance signée au polygone), donc nets à toute définition, sans atlas.
   Passes (cibles RGBA16F si la carte le permet, sinon 8 bits ×4) :
     1. TRANSMISSION (mélange multiplicatif) : chaque pièce de verre multiplie la lumière par T = exp(−σ·épaisseur)
        (Beer-Lambert : deux verres superposés = produit, dans n'importe quel ordre) ; l'alpha garde la part non couverte.
        Épaisseur : plateau, biseaux polis ou cassures obliques (largeur par arête), bords ébréchés, stries, bulles ; les biseaux
        dévient la lumière (bord assombri, trois longueurs d'onde décalées : liseré de dispersion au bord seulement).
     2. AJOUTS (mélange additif) : petites concentrations de lumière au pied des biseaux, reflets directionnels d'une lampe
        fixe dans la pièce (ils glissent quand le tube tourne), éclat des métaux, lueur du phosphore.
     3. ASSEMBLAGE : source × transmission + fond × part non couverte + ajouts.
        Fond « noir » : une source chaude limitée à la cellule, qui ne passe qu'à travers le verre (le reste est un noir de velours).
        Fond « jour » : verre dépoli crème, grain très fin.
     4. LENTILLES (mélange par alpha, par-dessus) : billes qui lisent ce qu'il y a derrière elles (image renversée), perles
        percées, perles de métal, cabochons laiteux, gouttes d'huile, perles de lumière.
   La texture finale (KC.cellule.texture()) est en lumière LINÉAIRE ; le développement est fait par les miroirs. */
(function () {
  'use strict';
  const KC = (window.KC = window.KC || {});
  const MAXP = 160, LARG = 16;
  const LENTILLES = new Set([2, 3, 4, 5, 11]);   // les gouttes d'huile (9) ont leur propre passe (champ qui fusionne)

  const VS_QUAD = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID & 1) << 2), float((gl_VertexID & 2) << 1)) - 1.; gl_Position = vec4(p, 0., 1.); }`;

  const COMMUN = `
precision highp float; precision highp int;
uniform highp sampler2D uDon;
uniform float uE, uPx, uFond, uTemps;
uniform vec2 uLum;      // direction de la lampe de la pièce, dans le repère du tube
uniform float uSource;  // 1 ; presque 0 pour le phosphore (abysses)
float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
/* la source derrière la cellule et le fond entre les pièces (lumière linéaire) */
vec3 kcSource(vec2 x){
  float r2 = dot(x, x);
  if (uFond > .5) return vec3(1., .962, .9) * 1.15 * (1. - .1 * r2) * mix(.25, 1., uSource);
  return vec3(1., .8, .56) * 2.6 * (1. - .3 * r2) * uSource;
}
vec3 kcFondCell(vec2 x){
  if (uFond > .5){
    float g = bruit(x * 900.) * .6 + bruit(x * 2300.) * .4;           // verre dépoli
    float fade = clamp(1.5 - uPx * 1400., 0., 1.);                       // pas de grain plus fin qu'un texel
    return kcSource(x) * (1. + (g - .5) * .03 * fade);
  }
  // noir de velours : pas un trou plat, une très faible lueur chaude qui ondule
  float v = bruit(x * 7. + 3.) * .6 + bruit(x * 23.) * .4;
  return mix(vec3(.0016, .0022, .0045), vec3(.006, .0045, .003) * (.6 + .8 * v), uSource) * (1. - .4 * dot(x, x));
}
`;

  /* ---------- pièces plates (passes 1 et 2) ---------- */
  const VS_PIECE = `#version 300 es
${COMMUN}
uniform int uBase;
flat out int vId;
out vec2 vL;
void main(){
  int id = gl_InstanceID + uBase;
  vec4 t0 = texelFetch(uDon, ivec2(0, id), 0);
  vec2 q = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : 0., gl_VertexID >= 2 && gl_VertexID != 3 ? 1. : 0.);
  vec4 bb = texelFetch(uDon, ivec2(14, id), 0);
  vec2 l = mix(bb.xy - 3. * uPx, bb.zw + 3. * uPx, q); vL = l; vId = id;
  float ca = cos(t0.z), sa = sin(t0.z);
  vec2 w = t0.xy + vec2(ca * l.x - sa * l.y, sa * l.x + ca * l.y);
  gl_Position = vec4(w / uE, 0., 1.);
}`;

  const FS_PIECE = `#version 300 es
${COMMUN}
uniform float uEchT, uEchelle; // codage des cibles (1 en virgule flottante ; réduit en 8 bits)
uniform sampler2D uVerre;   // verre coulé (image générée, niveaux de gris raccordables) : stries, martelage, bulles
uniform sampler2D uAtlas;   // planche de l'artisan (24 objets détourés)
uniform float uAtlasOK;
uniform float uLampe;       // 0 : passe en cache (profondeur optique + lumière qui ne dépend pas de la lampe) ; 1 : reflets de la lampe seuls
uniform float uChaud;       // tiroir du doreur : une source chaude derrière l'or (bord de lumière, reflets plus chauds)
flat in int vId;
in vec2 vL;
layout(location = 0) out vec4 o;    // profondeur optique (rgb) et « profondeur de couverture » (a) : on les additionne
layout(location = 1) out vec4 oA;   // lumière ajoutée
vec4 T(int i){ return texelFetch(uDon, ivec2(i, vId), 0); }
vec2 sommet(int i){ vec4 t = T(6 + i / 2); return (i & 1) == 0 ? t.xy : t.zw; }
float capsule(vec2 p, float r1, float r2, float h){ // goutte (poire) : deux cercles reliés, le grand en bas
  p.x = abs(p.x); float b = (r1 - r2) / h, a = sqrt(1. - b * b), k = dot(p, vec2(-b, a));
  if (k < 0.) return length(p) - r1; if (k > a * h) return length(p - vec2(0., h)) - r2; return dot(p, vec2(a, b)) - r1;
}
void main(){
  vec4 t0 = T(0), t1 = T(1), t2 = T(2), t3 = T(3), t4 = T(4), t5 = T(5);
  int nat = int(t2.x + .5), n = int(t2.y + .5);
  float graine = t2.z, bw0 = max(t2.w, 1e-4), ep = t1.w;
  vec3 sig = t1.rgb;
  vec2 p = vL;
  float ca = cos(t0.z), sa = sin(t0.z);
  vec2 lum = vec2(ca * uLum.x + sa * uLum.y, -sa * uLum.x + ca * uLum.y);  // lampe dans le repère de la pièce
  vec2 xc = t0.xy + vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);       // point de la cellule
  // ---- silhouette : distance signée au contour, et distance normalisée au biseau le plus proche ----
  float sd, u = 1e3, dmin = 1e3; vec2 grad = vec2(0.); float obl = 0.;
  if (nat == 7){ // rouage : dents carrées arrondies, moyeu percé, quatre rayons
    float R = t0.w, a = atan(p.y, p.x), dents = t5.w, rr = length(p);
    float dent = smoothstep(-.25, .25, sin(a * dents)) ;
    sd = rr - R * (.8 + .2 * dent);
    float creux = max(rr - R * .62, R * .2 - rr);
    float rayon = abs(fract(a / 1.5708 + graine) - .5) * 1.5708 * rr - R * .07;
    sd = max(sd, -max(-creux, -rayon));
    sd = max(sd, -(R * .1 - rr));
    u = clamp(-sd / (R * .08), 0., 1.); grad = normalize(p + 1e-6);
  } else if (nat == 8){ // boucle de fil
    float R = t0.w; sd = abs(length(p) - R * .82) - R * ep * .9; u = clamp(-sd / (R * ep), 0., 1.); grad = normalize(p + 1e-6);
  } else {
    vec2 v0 = sommet(0); float d2 = dot(p - v0, p - v0), s = 1., mIn = 1e3;
    float eb = t3.x;
    for (int i = 0; i < 16; i++){
      if (i >= n) break;
      int j = i + 1 == n ? 0 : i + 1;
      vec2 vi = sommet(i), vj = sommet(j), e = vj - vi, w = p - vi;
      float le2 = dot(e, e), tt = clamp(dot(w, e) / le2, 0., 1.);
      vec2 b = w - e * tt;
      float bb = dot(b, b); d2 = min(d2, bb);
      bvec3 c = bvec3(p.y >= vi.y, p.y < vj.y, e.x * w.y > e.y * w.x);
      if (all(c) || all(not(c))) s = -s;
      float hi = h11(graine * 91. + float(i) * 7.3);
      float bwi = bw0 * (hi > .62 ? 1.8 + 3. * (hi - .62) : .6 + .5 * hi);   // cassure oblique (large) ou bord poli (étroit)
      float di = sqrt(bb);
      // éclats de conchoïde : quelques écailles franches sur les arêtes ébréchées (pas de grain)
      float ec = 0.;
      if (eb > 0. && h11(graine * 17. + float(i) * 3.1) < eb){
        float Lc = bw0 * 9., ta = tt * sqrt(le2) / Lc, ce = floor(ta), fe = fract(ta);
        float hc = h11(graine * 53. + float(i) * 11. + ce * 1.7);
        if (hc > .64 && tt > .06 && tt < .94){ float q = 1. - pow(abs(2. * fe - 1.), 2.); ec = bw0 * (.6 + 2. * (hc - .64)) * pow(max(q, 0.), .6); }
      }
      float de = di - ec, ui = max(de, 0.) / bwi;
      mIn = min(mIn, de);
      if (ui < u){ u = ui; dmin = di; grad = di > 1e-7 ? -b / di : vec2(0.); obl = hi > .62 ? 1. : 0.; }
    }
    sd = s > 0. ? sqrt(d2) : -mIn;
    if (s > 0.) u = 0.;
  }
  float cov = clamp(.5 - sd / uPx, 0., 1.);
  if (cov <= 0.) discard;
  float noir0 = 1. - uFond;
  if (nat == 12 && uAtlasOK > .5){ // un objet de la planche : sa photo détourée, éclairée de face, et ce qu'il laisse passer
    vec4 tw = T(15);
    vec4 im = texture(uAtlas, tw.xy + vec2(p.x * tw.z, -p.y * tw.w));
    float c2 = im.a * step(sd, uPx);
    if (c2 <= .004) discard;
    vec3 col = pow(im.rgb, vec3(2.2)), Ls0 = kcSource(xc);
    float tr = t5.w;
    vec3 Tro = min(vec3(1.), tr * pow(col, vec3(.75)) * 1.25);
    float metal = t3.w > 1.5 ? 1. : 0.;     // t3.w : 2 = métal (reflets qui tournent avec la lampe)
    float dl = max(dot(normalize(p + 1e-6), lum), 0.);
    if (uLampe > .5){
      vec3 sp = col * metal * .5 * dl * (uFond > .5 ? 1. : .8) + vec3(1., .95, .85) * metal * pow(dl, 12.) * smoothstep(.3, 1., length(p) / t0.w) * (uFond > .5 ? 1.2 : .9);
      o = vec4(sp * c2 / uEchelle, 1.); oA = vec4(0.);
      return;
    }
    o = vec4(-log(max(mix(vec3(1.), Tro, c2), vec3(1e-4))), -log(max(1. - c2, 1e-4))) * uEchT;
    vec3 chaud = mix(vec3(1.), vec3(1., .82, .6), uChaud);
    vec3 add = col * chaud * (uFond > .5 ? .8 : .3 + .22 * uChaud) * (1. - .55 * tr) * (.7 + .3 * metal) + Ls0 * col * tr * noir0 * .12;
    // derrière l'objet opaque, la source chaude déborde sur son bord (contre-jour)
    float bordA = clamp(4. * im.a * (1. - im.a), 0., 1.);
    add += noir0 * Ls0 * mix(col, vec3(1.), .4) * bordA * (.25 + .45 * uChaud);
    oA = vec4(add * c2 / uEchelle, 1.);
    return;
  }
  u = clamp(u, 0., 1.);
  // ---- épaisseur et pente du biseau ----
  float h, dh;
  if (obl > .5){ h = .55 + .45 * u; dh = .9; }                          // facette oblique de la cassure
  else { float v = 1. - u; h = .4 + .6 * sqrt(max(1. - v * v, 0.)); dh = .8 * v / max(sqrt(max(1. - v * v, 1e-4)), .12); } // arrondi poli
  h *= ep;
  float pente = dh * (obl > .5 ? .55 : 1.) * mix(1., ep, .5) * step(u, .999);
  if (uLampe > .5 && nat != 6 && !(nat == 7 || nat == 8)){   // passe des reflets seuls, verre : la teinte ne sert pas, on ne la calcule pas
    float f0 = max(dot(-grad, lum), 0.);
    vec3 sp0 = vec3(1., .96, .9) * (pow(f0, 24.) * 3. + pow(abs(f0), 6.) * .3) * min(pente, 1.5) * step(u, .99) * (uFond > .5 ? 1. : .8);
    o = vec4(sp0 * cov / uEchelle, 1.); oA = vec4(0.); return;
  }
  // verre coulé : la matière de l'image (stries, martelage, petites bulles), tournée et décalée pour chaque pièce
  float ag = graine * 6.2832; vec2 pv = vec2(cos(ag) * p.x - sin(ag) * p.y, sin(ag) * p.x + cos(ag) * p.y) * 2.6 + graine * vec2(7.13, 3.71);
  float gv = texture(uVerre, pv).r, gx = texture(uVerre, pv + vec2(.004, 0.)).r - gv, gy = texture(uVerre, pv + vec2(0., .004)).r - gv;
  h *= 1. + .45 * (gv - .55);
  // stries internes
  if (t3.y > 0.){ float a = graine * 6.283; h *= 1. + t3.y * .07 * sin(dot(p, vec2(cos(a), sin(a))) * 260. + 4. * bruit(p * 30. + graine * 9.)); }
  // bulles
  float bulle = 0., anneau = 0., poire = 0.;
  int nb = int(t3.z + .5);
  for (int i = 0; i < 3; i++){
    if (i >= nb) break;
    vec2 c = (vec2(h11(graine * 13. + float(i)), h11(graine * 29. + float(i) * 3.)) - .5) * t0.w * .9;
    float r = t0.w * (.014 + .024 * h11(graine * 7. + float(i)));
    float q = length(p - c) / r;
    if (q < 1.){ bulle = max(bulle, .5 * sqrt(1. - q * q)); }
    anneau = max(anneau, .8 * exp(-pow(abs((q - .88) / .14), 2.)));
  }
  if (t4.z > 0.){ // la bulle en poire du cobalt (solidaire du verre)
    float a = t4.w; vec2 q = p - t4.xy; q = vec2(cos(a) * q.x + sin(a) * q.y, -sin(a) * q.x + cos(a) * q.y);
    float s0 = t4.z, d = capsule(q, s0, s0 * .45, s0 * 1.5);
    if (d < 0.) { poire = sqrt(clamp(-d / (s0 * .7), 0., 1.)); bulle = max(bulle, poire); }
    anneau = max(anneau, exp(-pow(abs(d / (s0 * .16)), 2.)));
  }
  bulle *= cov;
  float hv = max(h - ep * .78 * bulle, 0.);
  // ---- couleur transmise ----
  vec3 Tr;
  bool opaque = nat == 7 || nat == 8;
  if (opaque) Tr = vec3(0.);
  else if (nat == 6){ // feuille d'or : transmet un vert sourd, froissée
    float f = bruit(p * 140. + graine * 20.) * .7 + bruit(p * 420.) * .3;
    Tr = mix(exp(-sig * (.5 + 1.2 * f)) * .3, vec3(.62, .44, .16) * (.35 + .5 * f), uChaud * (1. - uFond));
  } else {
    Tr = exp(-sig * hv);
    // le biseau dévie la lumière : bord sombre, trois longueurs d'onde (dispersion)
    vec3 k = vec3(.93, 1., 1.09) * pente;
    Tr *= exp(-k * k * 1.2);
    Tr *= 1. - .7 * anneau * cov;
    Tr *= clamp(1. + (gx - gy) * 16., .5, 1.55);          // le relief de la coulée dévie un peu la lumière
    // épaisseur visible : le bord s'assombrit sur une bande large, le cœur reste lumineux
    float coeur = smoothstep(0., t0.w * .42, -sd);
    Tr *= mix(.42, 1., coeur);
    if (nat == 10) Tr = mix(vec3(1.), Tr, .5);
  }
  vec3 Ls = kcSource(xc);
  // Beer-Lambert : les transmissions se multiplient, donc leurs logarithmes s'additionnent (une seule passe, mélange additif)
  o = vec4(-log(max(mix(vec3(1.), Tr, cov), vec3(1e-4))), -log(max(1. - cov, 1e-4))) * uEchT;
  // ---- ajouts ----
  vec3 add = vec3(0.), spec = vec3(0.);
  float noir = 1. - uFond;
  float face = max(dot(-grad, lum), 0.);                       // biseau tourné vers la lampe
  if (opaque || nat == 6){
    vec3 metal = t5.rgb;
    float rim = pow(1. - u, 3.);
    float fr = nat == 6 ? .35 + .65 * bruit(p * 160. + graine * 7.) : .6;
    vec3 chaud = mix(vec3(1.), vec3(1., .84, .62), uChaud);
    add = metal * chaud * (uFond > .5 ? .6 : .32 + .2 * uChaud) * (.35 + .65 * fr);
    add += noir * Ls * metal * exp(-u * 7.) * (.15 + .4 * uChaud);              // contre-jour sur la tranche
    spec = metal * rim * face * (uFond > .5 ? 1.4 : 1.);
    if (nat == 6) {                                                              // or battu froissé
      add = vec3(1., .74, .3) * (uFond > .5 ? .75 : .42 + .25 * uChaud) * (.3 + .9 * fr) + noir * Ls * vec3(1., .7, .3) * exp(-u * 5.) * .3 * uChaud;
      spec = vec3(1., .9, .6) * pow(abs(fr), 6.) * (pow(abs(face), 2.) + .5 * max(dot(normalize(vec2(fr - .5, .3)), lum), 0.)) * 1.2;
    }
  } else {
    // petite concentration de lumière au pied du biseau et dans les bulles
    float caus = exp(-pow(abs((u - .85) / .12), 2.)) * min(pente, 1.2) * .6 * (1. - .7 * step(.001, t3.x));
    add += Ls * sqrt(Tr) * caus * (.25 + .4 * noir);
    add += Ls * exp(-sig * hv * .3) * (bulle * bulle * .12 + poire * poire * (.45 + .9 * noir)) * (1. - .5 * anneau);
    // reflet de la lampe sur les biseaux (passe de la lampe)
    spec += vec3(1., .96, .9) * (pow(face, 24.) * 3. + pow(abs(face), 6.) * .3) * min(pente, 1.5) * step(u, .99) * (uFond > .5 ? 1. : .8);
    // dans le noir, la tranche du verre diffuse la lumière (liseré) et le cœur rayonne un peu
    float coeur2 = smoothstep(0., t0.w * .42, -sd);
    add += noir * Ls * mix(sqrt(Tr), vec3(1.), .2) * (exp(-u * 6.) * .38 + exp(-pow(abs((u - .5) / .25), 2.)) * .06);
    add += noir * Ls * Tr * coeur2 * .22;
    if (nat == 10){ // phosphore (matière Noctiluca) : liseré qui luit, voile intérieur, trait blanc, lente respiration
      vec3 c = t5.rgb;
      float pouls = .78 + .22 * sin(uTemps * .4 + graine * 40.);
      float a2 = graine * 9.; vec2 dir = vec2(cos(a2), sin(a2));
      float trait = exp(-pow(abs(dot(p, vec2(-dir.y, dir.x)) / (t0.w * .035)), 2.)) * smoothstep(t0.w * .7, 0., abs(dot(p, dir))) * step(.45, h11(graine * 3.));
      add += (c * (.012 + 1.4 * exp(-u * 6.) + 1.7 * exp(-u * 22.)) + vec3(.85, 1., 1.) * trait * .8) * pouls;
    }
  }
  if (uLampe > .5){ o = vec4(spec * cov / uEchelle, 1.); oA = vec4(0.); return; }
  oA = vec4(add * cov / uEchelle, 1.);
}`;

  /* ---------- assemblage ---------- */
  const FS_COMP = `#version 300 es
${COMMUN}
uniform sampler2D uT1, uT2, uH, uS;
uniform vec2 uTaille;
uniform float uEchelle, uEchT, uHuile, uSEch;
out vec4 o;
vec3 compo(vec2 uv){
  vec2 x = (uv * 2. - 1.) * uE;
  vec4 t = exp(-texture(uT1, uv) / uEchT); vec3 a = texture(uT2, uv).rgb * uEchelle;
  return kcSource(x) * max(t.rgb - t.a, 0.) + kcFondCell(x) * t.a + a;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uTaille, x = (uv * 2. - 1.) * uE;
  vec3 c = compo(uv) + texture(uS, uv * uSEch).rgb * uEchelle;   // reflets de la lampe (refaits seuls quand le tube tourne)
  if (uHuile > .5){
    // l'huile : la somme des champs des gouttes ; au-dessus du seuil, une lentille molle. Deux gouttes proches se rejoignent
    vec4 h = texture(uH, uv);
    float f = h.a;
    if (f > .2){
      vec2 tx = 1. / uTaille;
      float fx = texture(uH, uv + vec2(tx.x, 0.)).a - texture(uH, uv - vec2(tx.x, 0.)).a;
      float fy = texture(uH, uv + vec2(0., tx.y)).a - texture(uH, uv - vec2(0., tx.y)).a;
      vec2 g = vec2(fx, fy) * .5;
      float aa = max(length(g) * 1.2, 1e-3);
      float dedans = clamp((f - .3) / aa + .5, 0., 1.);
      vec3 coul = clamp(h.rgb / f, .02, .99), sig = -log(coul);
      vec3 bg = compo(uv - g * 14. * tx / max(length(g), 1e-3) * min(length(g) * 40., 6.));
      float prof = .5 + 1.4 * clamp(f - .3, 0., 1.);
      vec3 hl = bg * exp(-sig * prof);
      float bord = 1. - smoothstep(.3, .46, f);
      hl *= 1. - .55 * bord;                                                   // ménisque sombre
      hl += kcSource(x) * coul * bord * .18;                                    // et son fil de lumière
      vec3 n = normalize(vec3(-g * 26., 1.)), hv = normalize(vec3(uLum * .55, 1.) + vec3(0., 0., 1.));
      hl += vec3(1., .97, .92) * pow(max(dot(n, hv), 0.), 60.) * .8;
      c = mix(c, hl, dedans);
    }
  }
  float r = length(x);
  c *= smoothstep(1.0, .995, r);     // le bord de la cellule
  o = vec4(c / uEchelle, 1.);
}`;

  /* ---------- lentilles et objets ronds (passe 4) ---------- */
  const VS_LENT = `#version 300 es
${COMMUN}
uniform int uBase;
flat out int vId;
out vec2 vL;
void main(){
  int id = gl_InstanceID + uBase;
  vec4 t0 = texelFetch(uDon, ivec2(0, id), 0);
  vec2 q = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : -1., gl_VertexID >= 2 && gl_VertexID != 3 ? 1. : -1.);
  float rb = t0.w * (int(texelFetch(uDon, ivec2(2, id), 0).x + .5) == 11 ? 2.2 : 1.) + 3. * uPx;
  vec2 l = q * rb; vL = l; vId = id;
  float ca = cos(t0.z), sa = sin(t0.z);
  gl_Position = vec4((t0.xy + vec2(ca * l.x - sa * l.y, sa * l.x + ca * l.y)) / uE, 0., 1.);
}`;
  const FS_LENT = `#version 300 es
${COMMUN}
uniform sampler2D uT1, uT2;
uniform float uEchelle, uEchT;
flat in int vId;
in vec2 vL;
out vec4 o;
vec4 T(int i){ return texelFetch(uDon, ivec2(i, vId), 0); }
vec3 derriere(vec2 x){
  vec2 uv = x / (2. * uE) + .5;
  vec4 t = exp(-texture(uT1, uv) / uEchT); vec3 a = texture(uT2, uv).rgb * uEchelle;
  return kcSource(x) * max(t.rgb - t.a, 0.) + kcFondCell(x) * t.a + a;
}
void main(){
  vec4 t0 = T(0), t1 = T(1), t2 = T(2), t5 = T(5);
  int nat = int(t2.x + .5);
  float R = t0.w, graine = t2.z;
  vec2 p = vL / R; float rho = length(p);
  float ca = cos(t0.z), sa = sin(t0.z);
  vec2 lum = vec2(ca * uLum.x + sa * uLum.y, -sa * uLum.x + ca * uLum.y);
  vec2 rot(vec2 q);
  float aa = uPx / R;
  float cov = clamp((1. - rho) / aa + .5, 0., 1.);
  vec2 xc = t0.xy + vec2(ca * vL.x - sa * vL.y, sa * vL.x + ca * vL.y);
  vec3 Ls = kcSource(t0.xy);
  float noir = 1. - uFond;
  vec3 sig = t1.rgb, coul = t5.rgb;
  if (nat == 11){ // perle de lumière (phosphore) : cœur blanc, corps coloré, halo doux
    float pouls = .8 + .2 * sin(uTemps * .5 + graine * 30.);
    float z = sqrt(max(1. - rho * rho, 0.));
    vec3 c = coul * (1.4 * pow(z, .5) + 2.5 * exp(-rho * rho * 9.)) * pouls + vec3(1.) * exp(-rho * rho * 30.) * 1.5;
    float halo = exp(-max(rho - 1., 0.) * 3.2) * (rho > 1. ? .35 : 0.);
    vec3 bg = derriere(xc);
    vec3 col = rho < 1. ? mix(bg, c, cov) : bg + coul * halo * pouls;
    o = vec4(col / uEchelle, 1.);
    return;
  }
  if (cov <= 0.) discard;
  float z = sqrt(max(1. - rho * rho, 0.));
  vec3 n = vec3(p, z), hv = normalize(vec3(lum * .55, 1.) + vec3(0., 0., 1.));
  float spec = pow(max(dot(n, hv), 0.), 70.), fres = .04 + .96 * pow(1. - z, 5.);
  vec3 env = uFond > .5 ? vec3(.62, .6, .56) : vec3(.035, .028, .022);
  vec3 col;
  float alpha = cov;
  if (nat == 2 || nat == 9){ // bille de verre (image renversée) / goutte d'huile (loupe douce)
    // posée sur le verre, la bille est une loupe : image droite, grossie (×2,4 au centre), qui se tord vers le bord
    float m = nat == 2 ? .42 * (1. + .55 * rho * rho) : .78 + .12 * rho * rho;
    vec2 q = vec2(ca * p.x - sa * p.y, sa * p.x + ca * p.y);
    vec3 bg = derriere(t0.xy + q * R * m);
    bg += Ls * exp(-sig * .8) * noir * (nat == 2 ? .45 : .25) * (1. - .7 * rho * rho);   // dans le noir, le verre de la bille porte la source
    float chemin = nat == 2 ? .35 + .8 * z : (.6 + .8 * z) * t1.w;
    vec3 tint = exp(-sig * chemin);
    col = bg * tint * (1. - fres);
    if (nat == 2){
      col *= mix(1., .18, smoothstep(.84, .995, rho));                      // réflexion totale au bord
      vec2 foc = -lum * .34;
      col += Ls * tint * (exp(-dot(p - foc, p - foc) / .02) * 1.6 + exp(-dot(p - foc, p - foc) / .12) * .25);   // la bille concentre la lumière
      col += env * fres + vec3(1., .97, .92) * (spec * 2.2 + pow(max(dot(n, hv), 0.), 12.) * .12) * (uFond > .5 ? 1. : .8);
      col += vec3(1.) * exp(-pow(abs((rho - .93) / .03), 2.)) * max(dot(p, lum), 0.) * .5;   // fil de lumière sur le bord éclairé
    } else {
      col *= mix(1., .55, smoothstep(.75, 1., rho));                          // ménisque
      col += Ls * tint * exp(-pow(abs((rho - .86) / .06), 2.)) * .25 + vec3(1.) * spec * .35;
    }
  } else if (nat == 3){ // perle percée : nacre éclairée de face, trou qui laisse voir le fond
    float trou = t5.w;
    if (rho < trou){ float c2 = clamp((rho - trou) / aa + .5, 0., 1.); alpha = c2 * cov; }
    float lam = .35 + .65 * max(dot(n, normalize(vec3(lum * .6, .8))), 0.);
    vec3 irid = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + rho * 1.3 + graine));
    vec3 face = coul * lam * (uFond > .5 ? .95 : .12) * (1. + .08 * irid);
    vec3 tranche = Ls * coul * pow(abs(1. - z), 2.) * .35;                     // la nacre laisse passer un peu de lumière au bord
    col = face + tranche + vec3(1.) * spec * (uFond > .5 ? .6 : .3);
    col *= mix(1., .55, smoothstep(trou, trou + .12, rho) * smoothstep(trou + .25, trou, rho));
  } else if (nat == 4){ // perle de métal : un petit miroir sphérique
    vec3 r = reflect(vec3(0., 0., -1.), n);
    float haut = dot(r.xy, lum) * .5 + .5;
    vec3 ciel = uFond > .5 ? mix(vec3(.25, .22, .2), vec3(1.2, 1.15, 1.05), haut) : mix(vec3(.01), Ls * .35, haut * haut);
    col = coul * ciel * (.6 + .4 * z) + vec3(1.) * spec * (uFond > .5 ? 1.6 : .9);
    col *= mix(1., .3, smoothstep(.85, 1., rho));
  } else { // cabochon laiteux : lumière diffusée, fond flou
    vec3 bg = .25 * (derriere(xc + vec2(.3, .1) * R) + derriere(xc - vec2(.1, .3) * R) + derriere(xc + vec2(-.25, .2) * R) + derriere(xc));
    col = bg * coul * .35 + Ls * coul * (.25 + .45 * z) * (noir > .5 ? .55 : .6) + env * fres + vec3(1.) * spec * .5;
  }
  o = vec4(col / uEchelle, alpha);
}`.replace('  vec2 rot(vec2 q);\n', '');

  /* ---------- grains (couche décorative) : petits éclats, perles minuscules, paillettes, plancton ---------- */
  const VS_GRAIN = `#version 300 es
${COMMUN}
uniform highp sampler2D uDG;
flat out int vId;
out vec2 vL;
void main(){
  vec4 g0 = texelFetch(uDG, ivec2(0, gl_InstanceID), 0);
  vec2 q = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : -1., gl_VertexID >= 2 && gl_VertexID != 3 ? 1. : -1.);
  vec2 l = q * (g0.w + 2. * uPx);
  float ca = cos(g0.z), sa = sin(g0.z);
  vL = vec2(ca * l.x + sa * l.y, -sa * l.x + ca * l.y); vId = gl_InstanceID;
  gl_Position = vec4((g0.xy + l) / uE, 0., 1.);
}`;
  const FS_GRAIN = `#version 300 es
${COMMUN}
uniform highp sampler2D uDG;
uniform float uEchT, uEchelle, uLampe, uChaud;
flat in int vId;
in vec2 vL;
layout(location = 0) out vec4 o;
layout(location = 1) out vec4 oA;
void main(){
  vec4 g0 = texelFetch(uDG, ivec2(0, vId), 0), g1 = texelFetch(uDG, ivec2(1, vId), 0), g2 = texelFetch(uDG, ivec2(2, vId), 0);
  float r = g0.w; vec2 p = vL / r; int ty = int(g1.w + .5);
  float sd;
  if (ty == 0){ // éclat : trois à cinq demi-plans
    int k = 3 + int(h11(g2.x * 7.) * 2.99); sd = -1e3;
    for (int i = 0; i < 5; i++){ if (i >= k) break; float a = 6.2832 * (float(i) + .35 * h11(g2.x * 13. + float(i))) / float(k);
      sd = max(sd, dot(p, vec2(cos(a), sin(a))) - (.5 + .45 * h11(g2.x * 3. + float(i)))); }
  } else sd = length(p) - (ty == 3 ? 1. : .85);
  float cov = clamp(.5 - sd * r / uPx, 0., 1.);
  if (cov <= 0.) discard;
  float ca = cos(g0.z), sa = sin(g0.z);
  vec2 lum = vec2(ca * uLum.x + sa * uLum.y, -sa * uLum.x + ca * uLum.y);
  vec3 c = g1.rgb, Ls = kcSource(g0.xy), Tr = vec3(1.), add = vec3(0.), spec = vec3(0.);
  float noir = 1. - uFond;
  if (ty == 0){
    float u = clamp(-sd / .3, 0., 1.);
    Tr = mix(c, sqrt(c), .5) * mix(.55, 1., u);
    add = noir * Ls * mix(sqrt(c), vec3(1.), .3) * (exp(-u * 4.) * .5 + .12);
    spec = vec3(1.) * pow(max(dot(normalize(p + 1e-5), lum), 0.), 16.) * (1. - u) * 1.2;
  } else if (ty == 1){ // perle minuscule : opaque, éclairée de face, bord lumineux à contre-jour
    float z = sqrt(max(1. - dot(p, p) / .72, 0.));
    Tr = vec3(0.);
    add = c * (uFond > .5 ? .8 : .2) * (.4 + .6 * z) + noir * Ls * c * pow(abs(1. - z), 2.) * .6;
    spec = vec3(1.) * pow(max(dot(vec3(p / .85, z), normalize(vec3(lum * .6, 1.))), 0.), 30.) * (uFond > .5 ? 1.2 : .9);
  } else if (ty == 2){ // paillette : petit miroir incliné, percé ; elle s'allume quand elle fait face à la lampe
    cov *= 1. - .9 * step(length(p), .24);
    Tr = vec3(0.);
    add = c * (uFond > .5 ? .55 : .2 + .2 * uChaud) + noir * Ls * c * (.12 + .2 * uChaud) * exp(-max(sd, -1.) * -4.);
    float gl2 = max(dot(normalize(vec3(g2.yz, 1.)), normalize(vec3(lum * .8, 1.))), 0.);
    spec = mix(c, vec3(1.), .5) * pow(gl2, 50.) * 3.5;
  } else { // plancton lumineux (phosphore)
    float d2 = dot(p, p); if (d2 > 1.) discard;
    add = c * exp(-d2 * 3.) * 1.4 * (.65 + .35 * sin(uTemps * .7 + g2.x * 50.));
    cov = 1.;
  }
  if (uLampe > .5){ o = vec4(spec * cov / uEchelle, 1.); oA = vec4(0.); return; }
  o = ty == 3 ? vec4(0.) : vec4(-log(max(mix(vec3(1.), Tr, cov), vec3(1e-4))), -log(max(1. - cov, 1e-4))) * uEchT;
  oA = vec4(add * cov / uEchelle, 1.);
}`;

  /* ---------- huile : champ de chaque goutte (additif) ---------- */
  const VS_HUILE = VS_LENT.replace('float rb = t0.w * (int(texelFetch(uDon, ivec2(2, id), 0).x + .5) == 11 ? 2.2 : 1.) + 3. * uPx;', 'float rb = t0.w * 1.6 + 2. * uPx;');
  const FS_HUILE = `#version 300 es
${COMMUN}
flat in int vId;
in vec2 vL;
out vec4 o;
void main(){
  vec4 t0 = texelFetch(uDon, ivec2(0, vId), 0), t5 = texelFetch(uDon, ivec2(5, vId), 0);
  float q = dot(vL, vL) / (t0.w * t0.w * 2.56);
  if (q >= 1.) discard;
  float k = (1. - q) * (1. - q);
  o = vec4(t5.rgb * k, k);
}`;

  /* ---------- chambre ouverte : la cellule vue de face ---------- */
  const FS_OUVERT = `#version 300 es
precision highp float; precision highp int;
${''}
uniform sampler2D uT;
uniform vec4 uVue;
uniform float uRot, uE, uEchelle;
uniform float uDomType, uDomN; uniform vec3 uDomP[4]; uniform int uDomNP;
out vec4 o;
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 developper(vec3 c){
  float L = dot(c, vec3(.2126, .7152, .0722)), Lt = L * (1. + L / 9.) / (1. + L);
  c *= L > 1e-6 ? Lt / L : 0.;
  float m = max(c.r, max(c.g, c.b)); if (m > 1.) { float k = clamp((m - 1.) / (m + .6), 0., 1.); c = mix(c / m, vec3(1.), k); }
  return c;
}
void main(){
  vec2 d = gl_FragCoord.xy - uVue.xy; float cs = cos(uRot), sn = sin(uRot);
  vec2 x = vec2(cs * d.x + sn * d.y, -sn * d.x + cs * d.y) / uVue.z;
  float r = length(x), px = 1. / uVue.z;
  vec3 col = vec3(0.);
  if (r < 1.) col = texture(uT, x / (2. * uE) + .5).rgb * uEchelle;
  col = developper(col);
  // le domaine des miroirs : un trait de laiton fin
  float dd = 1e3, dedans = 0.;
  if (uDomType < .5){
    float w = 3.14159265 / uDomN, th = atan(x.y, x.x) + 1.5707963 + w * .5;
    if (th > 0. && th < w){ dedans = 1.; }
    float a1 = -1.5707963 - w * .5, a2 = a1 + w;
    vec2 e1 = vec2(cos(a1), sin(a1)), e2 = vec2(cos(a2), sin(a2));
    float t1 = dot(x, e1), t2 = dot(x, e2);
    dd = min(t1 > 0. ? abs(x.x * e1.y - x.y * e1.x) : 1e3, t2 > 0. ? abs(x.x * e2.y - x.y * e2.x) : 1e3);
  } else {
    dedans = 1.;
    for (int j = 0; j < 4; j++){ if (j >= uDomNP) break; float s = dot(x, uDomP[j].xy) - uDomP[j].z; if (s > 0.) dedans = 0.; }
    for (int j = 0; j < 4; j++){ if (j >= uDomNP) break; float s = abs(dot(x, uDomP[j].xy) - uDomP[j].z);
      bool surBord = true; for (int k = 0; k < 4; k++){ if (k >= uDomNP || k == j) continue; if (dot(x, uDomP[k].xy) - uDomP[k].z > px) surBord = false; }
      if (surBord) dd = min(dd, s); }
  }
  if (r < 1.){ col *= mix(.55, 1., dedans); col = mix(col, vec3(.93, .78, .45), exp(-pow(abs(dd / (1.1 * px)), 2.)) * .8); }
  float bague = smoothstep(1. + 2. * px, 1., r) * smoothstep(1. - 1.5 * px, 1., r);
  col = mix(col, vec3(.72, .56, .3), bague * .9);
  o = vec4(srgb(col), 1.);
}`;

  /* ---------- état GL ---------- */
  let gl = null, HDR = false, P = {}, donnees = null, tampon = new Float32Array(LARG * 4 * MAXP);
  let verre = null, echT = 1, atlas = null, atlasOK = false;
  const MAXG = 512, LG = 3; let donneesG = null, tamponG = new Float32Array(LG * 4 * MAXG), nG = 0;
  let cleBase = '', cleLampe = '', angleAvant = null, tFixe = 0, tAvant = 0, sEch = 1;
  let cibles = null, N = 0, cleVue = 0, echelleTex = 1, nPlat = 0, nLent = 0, nHuile = 0, Ecour = 1, temps = 0;
  let margeLent = 0, coupe = null;   // coupe : [x0, y0, x1, y1] en texels de ce que les miroirs lisent au tube (null : toute la cellule)

  /* Au tube, les miroirs ne lisent que leur domaine (pour douze poires : un secteur de 30°, un treizième du carré). On ne peint
     que ce rectangle ; même image, bien moins de points. Partout ailleurs (ouvert, recul, nuit, nef…) : la cellule entière. */
  function domaineLu(E, n) {
    const e = KC.etat || {};
    if (e.ouvert || e.recul > 0 || e.espace !== 'tube' || (KC.nuit && KC.nuit.actif) || !(KC.miroirs && KC.miroirs.geo)) return null;
    const g = KC.miroirs.geo();
    let x0 = 0, y0 = 0, x1 = 0, y1 = 0;
    if (g.type === 0) { x1 = E * Math.sin(Math.PI / (2 * g.n)); x0 = -x1; y0 = -E; }
    else if (g.sommets) for (const s of g.sommets) { x0 = Math.min(x0, s[0]); y0 = Math.min(y0, s[1]); x1 = Math.max(x1, s[0]); y1 = Math.max(y1, s[1]); }
    else return null;
    const t = (v) => (v / (2 * E) + 0.5) * n;
    return [Math.floor(t(x0)) - 4, Math.floor(t(y0)) - 4, Math.ceil(t(x1)) + 4, Math.ceil(t(y1)) + 4];
  }
  /* limite le dessin (et l'effacement) au domaine lu, élargi de `marge` texels, dans une cible à l'échelle k */
  function borner(marge, k) {
    if (!coupe) return;
    const x = Math.max(0, Math.floor((coupe[0] - marge) * k)), y = Math.max(0, Math.floor((coupe[1] - marge) * k));
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, y, Math.max(1, Math.ceil((coupe[2] + marge) * k) - x), Math.max(1, Math.ceil((coupe[3] + marge) * k) - y));
  }

  function programme(vs, fs, nom) {
    const p = KC.programme(gl, vs, fs, nom || 'cellule');
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nom = a.name.replace(/\[0\]$/, ''); u[nom] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function texture(w, h, fmt) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    const [ifmt, f, ty] = fmt === 'f16' ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : fmt === 'f32' ? [gl.RGBA32F, gl.RGBA, gl.FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, f, ty, null);
    const filt = fmt === 'f32' ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function cible(w, h, fmt) {
    const t = texture(w, h, fmt), fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return ok ? { t, fbo, w, h } : null;
  }
  function cibleDouble(w, h, fmt) {
    const t1 = texture(w, h, fmt), t2 = texture(w, h, fmt), fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t1, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, t2, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok) { gl.deleteTexture(t1); gl.deleteTexture(t2); gl.deleteFramebuffer(fbo); return null; }
    return { t: t1, t2, fbo, w, h };
  }
  function libererCibles() {
    if (!cibles) return;
    for (const c of Object.values(cibles)) { if (!c) continue; /* carte perdue pendant l'allocation */ gl.deleteTexture(c.t); if (c.t2) gl.deleteTexture(c.t2); gl.deleteFramebuffer(c.fbo); }
    cibles = null;
  }
  function allouer(n) {
    libererCibles();
    const fmt = HDR ? 'f16' : 'u8';
    cibles = { t1: cibleDouble(n, n, fmt), d: cible(n, n, fmt), h: cible(n >> 1, n >> 1, fmt), s: cible(n, n, fmt) };
    if (!cibles.t1 || !cibles.d || !cibles.h || !cibles.s) {
      libererCibles(); HDR = false;
      cibles = { t1: cibleDouble(n, n, 'u8'), d: cible(n, n, 'u8'), h: cible(n >> 1, n >> 1, 'u8'), s: cible(n, n, 'u8') };
    }
    cleBase = cleLampe = '';
    echelleTex = HDR ? 1 : 4; echT = HDR ? 1 : 1 / 12;
    N = n;
  }

  /* ---------- données des pièces (une ligne de 16 texels par pièce) ---------- */
  function remplir(E) {
    const L = (KC.pieces && KC.pieces.liste) || [];
    const vis = (p) => { const r = (p.r || 0.3) * 1.5 + 0.02; return Math.abs(p.x) < E + r && Math.abs(p.y) < E + r; };
    const plats = [], lents = [], huiles = [];
    for (const p of L) { if (!vis(p)) continue; (p.nature === 9 ? huiles : LENTILLES.has(p.nature) ? lents : plats).push(p); }
    lents.sort((a, b) => a.couche - b.couche);
    margeLent = 0;   // jusqu'où les billes et cabochons lisent autour d'eux (unités de cellule)
    for (const p of lents) margeLent = Math.max(margeLent, (p.r || 0.1) * (p.nature === 2 ? 1.8 : p.nature === 5 ? 0.6 : 0));
    const tous = plats.concat(lents, huiles).slice(0, MAXP);
    nPlat = Math.min(plats.length, MAXP); nLent = Math.min(lents.length, tous.length - nPlat); nHuile = tous.length - nPlat - nLent;
    tampon.fill(0);
    tous.forEach((p, i) => {
      const o = i * LARG * 4, c = p.couleur || [0.8, 0.8, 0.8];
      let rb = p.r || 0.1;
      if (p.local) { rb = 0; for (let k = 0; k < p.local.length; k += 2) rb = Math.max(rb, Math.hypot(p.local[k], p.local[k + 1])); }
      if (p.nature === 7 || p.nature === 8) rb = p.r;
      const sig = c.map((v) => -Math.log(Math.max(0.002, Math.min(0.999, v))));
      tampon.set([p.x, p.y, p.a, rb], o);
      tampon.set([sig[0], sig[1], sig[2], p.epaisseur || 1], o + 4);
      tampon.set([p.nature || 0, p.local ? Math.min(16, p.local.length / 2) : 0, p.graine || 0, p.biseau || 0.012], o + 8);
      tampon.set([p.ebreche || 0, p.stries || 0, p.bulles || 0, p.matiere === 'metal' || p.matiere === 'or' ? 2 : 0], o + 12);
      const d = p.decor && p.decor[0];
      if (d) tampon.set(d, o + 16);
      tampon.set([c[0], c[1], c[2], p.nature === 12 ? p.trans || 0 : p.trou || p.dents || 0], o + 20);
      if (p.nature === 12 && KC.planche && KC.planche[p.objet]) { // cadre de l'objet dans la planche (1536 × 1024)
        const q = KC.planche[p.objet], m = Math.max(q.w, q.h) / 2, s = p.echelleObjet || 0.1;
        tampon.set([(q.x + q.w / 2) / 1536, (q.y + q.h / 2) / 1024, m / s / 1536, m / s / 1024], o + 60);
      }
      if (p.local) for (let k = 0; k < Math.min(32, p.local.length); k++) tampon[o + 24 + k] = p.local[k];
      if (p.local && p.nature !== 7 && p.nature !== 8) {
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (let k = 0; k < p.local.length; k += 2) { x0 = Math.min(x0, p.local[k]); x1 = Math.max(x1, p.local[k]); y0 = Math.min(y0, p.local[k + 1]); y1 = Math.max(y1, p.local[k + 1]); }
        tampon.set([x0, y0, x1, y1], o + 56);
      } else tampon.set([-rb, -rb, rb, rb], o + 56);
    });
    gl.bindTexture(gl.TEXTURE_2D, donnees);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LARG, MAXP, gl.RGBA, gl.FLOAT, tampon);
  }

  function remplirGrains(E) {
    const G = (KC.pieces && KC.pieces.grains) || [];
    tamponG.fill(0); nG = 0;
    for (const g of G) {
      if (nG >= MAXG) break;
      const h = g.h, c = Math.cos(h.a), s = Math.sin(h.a);
      const x = h.x + c * g.lx - s * g.ly, y = h.y + s * g.lx + c * g.ly;
      if (Math.abs(x) > E + 0.03 || Math.abs(y) > E + 0.03 || x * x + y * y > 0.995) continue;
      const o = nG * LG * 4;
      tamponG.set([x, y, h.a + g.la, g.r, g.c[0], g.c[1], g.c[2], g.t, g.g, g.tx, g.ty, 0], o);
      nG++;
    }
    gl.bindTexture(gl.TEXTURE_2D, donneesG);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LG, MAXG, gl.RGBA, gl.FLOAT, tamponG);
  }
  function dessinerGrains(E, lampe) {
    if (!nG) return;
    gl.useProgram(P.grain.p); communs(P.grain, E);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, donneesG); gl.uniform1i(P.grain.u.uDG, 6);
    gl.uniform1f(P.grain.u.uLampe, lampe ? 1 : 0);
    if (lampe && sEch !== 1) gl.uniform1f(P.grain.u.uPx, (2 * E) / (N * sEch));
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nG);
  }
  function communs(pr, E) {
    const u = pr.u, e = KC.etat || {};
    if (u.uDon) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, donnees); gl.uniform1i(u.uDon, 3); }
    if (u.uVerre) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, verre); gl.uniform1i(u.uVerre, 4); }
    if (u.uE) gl.uniform1f(u.uE, E);
    if (u.uPx) gl.uniform1f(u.uPx, (2 * E) / N);
    if (u.uFond) gl.uniform1f(u.uFond, e.fond === 'jour' ? 1 : 0);
    if (u.uTemps) gl.uniform1f(u.uTemps, temps);
    if (u.uEchelle) gl.uniform1f(u.uEchelle, echelleTex);
    if (u.uEchT) gl.uniform1f(u.uEchT, echT);
    const ch = KC.pieces && KC.pieces.reglage ? KC.pieces.reglage.charge : '';
    if (u.uSource) gl.uniform1f(u.uSource, ch === 'phosphore' ? 0 : 1);
    if (u.uChaud) gl.uniform1f(u.uChaud, ch === 'doreur' ? 1 : 0);
    if (u.uLampe) gl.uniform1f(u.uLampe, 0);
    if (u.uAtlas) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.uniform1i(u.uAtlas, 5); gl.uniform1f(u.uAtlasOK, atlasOK ? 1 : 0); }
    // la lampe qui donne les reflets est attachée au tube (en haut à gauche de la chambre) : la texture ne change
    // pas quand seul le tube tourne, on ne la refait que si une pièce bouge
    const a = 2.3 - (e.angle || 0);
    if (u.uLum) gl.uniform2f(u.uLum, Math.cos(a), Math.sin(a));
  }

  // ce que la passe d'assemblage lit autour du domaine : billes (réfraction) et gouttes d'huile (décalées de 84 texels au plus)
  const margeSource = (E) => Math.ceil(Math.max(margeLent * N / (2 * E), nHuile ? 90 : 0)) + 4;
  function rendreDans(E, tout) {
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
    if (tout) {
      remplir(E); remplirGrains(E);
      gl.viewport(0, 0, N, N);
      // 1. passe en cache : profondeur optique (cible 0) et lumière ajoutée hors lampe (cible 1), additives ; pièces puis grains
      gl.bindFramebuffer(gl.FRAMEBUFFER, cibles.t1.fbo);
      borner(margeSource(E), 1);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(P.piece.p); communs(P.piece, E); gl.uniform1i(P.piece.u.uBase, 0);
      if (nPlat) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nPlat);
      dessinerGrains(E, false);
    }
    // 1 bis. reflets de la lampe seuls (à demi-définition pendant que le tube tourne, pleine au repos)
    const sN = Math.max(64, Math.round(N * sEch));
    gl.bindFramebuffer(gl.FRAMEBUFFER, cibles.s.fbo); gl.viewport(0, 0, sN, sN);
    gl.disable(gl.SCISSOR_TEST); borner(4, sN / N);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(P.piece.p); communs(P.piece, E); gl.uniform1i(P.piece.u.uBase, 0); gl.uniform1f(P.piece.u.uLampe, 1);
    if (sEch !== 1) gl.uniform1f(P.piece.u.uPx, (2 * E) / sN);
    if (nPlat) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nPlat);
    dessinerGrains(E, true);
    gl.viewport(0, 0, N, N);
    if (!tout) { gl.disable(gl.BLEND); return assembler(E); }
    // 2. huile : champ des gouttes, à demi-définition (il est doux)
    if (nHuile) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, cibles.h.fbo); gl.viewport(0, 0, N >> 1, N >> 1);
      gl.disable(gl.SCISSOR_TEST); borner(4, 0.5);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(P.huile.p); communs(P.huile, E); gl.uniform1i(P.huile.u.uBase, nPlat + nLent);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nHuile);
      gl.viewport(0, 0, N, N);
    }
    gl.disable(gl.BLEND);
    assembler(E);
  }
  function assembler(E) {
    // 3. assemblage
    gl.disable(gl.BLEND); gl.viewport(0, 0, N, N);
    gl.bindFramebuffer(gl.FRAMEBUFFER, cibles.d.fbo);
    gl.disable(gl.SCISSOR_TEST); borner(0, 1);
    gl.useProgram(P.comp.p); communs(P.comp, E);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cibles.t1.t); gl.uniform1i(P.comp.u.uT1, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cibles.t1.t2); gl.uniform1i(P.comp.u.uT2, 1);
    gl.uniform2f(P.comp.u.uTaille, N, N);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, cibles.h.t); gl.uniform1i(P.comp.u.uH, 2);
    gl.uniform1f(P.comp.u.uHuile, nHuile ? 1 : 0);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, cibles.s.t); gl.uniform1i(P.comp.u.uS, 3);
    gl.uniform1f(P.comp.u.uSEch, (Math.max(64, Math.round(N * sEch))) / N);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 4. lentilles
    if (nLent) {
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(P.lent.p); communs(P.lent, E);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cibles.t1.t); gl.uniform1i(P.lent.u.uT1, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, cibles.t1.t2); gl.uniform1i(P.lent.u.uT2, 1);
      gl.uniform1i(P.lent.u.uBase, nPlat);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nLent);
      gl.disable(gl.BLEND);
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
  }

  function plafond() {
    const niv = KC.niveau || 'normal', max = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 2048;
    return Math.min(max, niv === 'eco' ? 1152 : niv === 'beau' ? 2304 : 1792);
  }

  const C = (KC.cellule = {
    etendue: 1, stats: { n: 0, tout: 0, lampe: 0 },
    get hdr() { return HDR; },
    get echelleTexture() { return echelleTex; },  // la texture vaut lumière / échelle (1 en HDR, 4 sinon)
    get taille() { return N; },
    sources: () => [[VS_PIECE, FS_PIECE], [VS_QUAD, FS_COMP], [VS_LENT, FS_LENT], [VS_QUAD, FS_OUVERT], [VS_HUILE, FS_HUILE], [VS_GRAIN, FS_GRAIN]].map((s) => [...s, 'cellule']),
    init(g) {
      gl = g; cibles = null; N = 0; cleVue++;
      HDR = !!gl.getExtension('EXT_color_buffer_float');
      gl.getExtension('OES_texture_float_linear');
      donnees = texture(LARG, MAXP, 'f32');
      P.piece = programme(VS_PIECE, FS_PIECE);
      P.comp = programme(VS_QUAD, FS_COMP);
      P.lent = programme(VS_LENT, FS_LENT);
      P.ouvert = programme(VS_QUAD, FS_OUVERT);
      P.huile = programme(VS_HUILE, FS_HUILE);
      P.grain = programme(VS_GRAIN, FS_GRAIN);
      donneesG = texture(LG, MAXG, 'f32');
      // verre coulé : gris neutre en attendant l'image (ou si elle manque)
      verre = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, verre);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([140, 140, 140, 255]));
      const g0 = gl;
      atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0])); atlasOK = false;
      if (KC.image) KC.image('kc-planche-artisan').then((img) => {
        if (!img || gl !== g0) return;
        gl.bindTexture(gl.TEXTURE_2D, atlas);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D, null);
        atlasOK = true; cleVue++;
      });
      if (KC.image) KC.image('kc-verre-coule').then((img) => {
        if (!img || gl !== g0) return;
        gl.bindTexture(gl.TEXTURE_2D, verre);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.bindTexture(gl.TEXTURE_2D, null);
        cleVue++;
      });
    },
    redim() { cleVue++; },
    /* met à jour la texture ; ne fait rien si rien n'a changé (ni pièces, ni vue, ni fond, ni montage) */
    rendre(force) {
      if (!gl) return;
      const e = KC.etat || {};
      let E, px;
      if (e.ouvert) { const v = KC.vueOuverte ? KC.vueOuverte() : { R: 400 }; E = 1.0; px = v.R; }
      else {
        const v = KC.vueTube ? KC.vueTube() : { cx: 400, cy: 400, R: 400, rd: 400 };
        const b = KC.miroirs && KC.miroirs.besoin ? KC.miroirs.besoin(v, KC.vue ? KC.vue.w : 800, KC.vue ? KC.vue.h : 800) : { E: 1, px: v.R };
        E = b.E; px = b.px;
      }
      let n = Math.ceil((2 * E * px) / 64) * 64;
      n = Math.max(128, Math.min(plafond(), n));
      E = Math.min(1.02, E + 3 * (2 * E) / n);                       // marge de quelques texels pour le filtrage au bord
      if (n !== N || !cibles) allouer(n);
      temps = (KC.temps !== undefined ? KC.temps : performance.now() / 1000);
      const phos = KC.pieces && KC.pieces.liste && KC.pieces.liste.some((p) => p.matiere === 'phosphore');
      // repos ou rotation : pendant que le tube tourne, les reflets se refont à demi-définition ; 0,4 s après, en pleine
      const maintenant = performance.now() / 1000, a = e.angle || 0;
      if (angleAvant === null || Math.abs(a - angleAvant) > 1e-5) tFixe = 0; else tFixe += Math.min(0.1, maintenant - tAvant);
      angleAvant = a; tAvant = maintenant;
      sEch = tFixe < 0.4 ? 0.5 : 1;
      const lu = domaineLu(E, N);
      const base = [KC.pieces ? KC.pieces.version : 0, e.fond, e.montage, E.toFixed(5), N, phos ? Math.floor(temps * 20) : 0, atlasOK, cleVue, lu].join('|');
      const lampe = [Math.round(a * 250), sEch].join('|');
      if (!force && base === cleBase && lampe === cleLampe) return;
      const tout = force || base !== cleBase;
      cleBase = base; cleLampe = lampe; Ecour = E; C.etendue = E; coupe = lu;
      rendreDans(E, tout);
      C.stats.n++; if (tout) C.stats.tout++; else C.stats.lampe++;
    },
    texture: () => (cibles && cibles.d ? cibles.d.t : null),
    /* chambre ouverte, vue de face (vue.R = rayon de la cellule en px) : même état, même instant */
    dessiner(cib, vue) {
      if (!gl || !cibles) return;
      const W = cib ? cib.w : KC.vue.w, H = cib ? cib.h : KC.vue.h, pr = P.ouvert;
      gl.bindFramebuffer(gl.FRAMEBUFFER, cib ? cib.fbo : null); gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
      gl.useProgram(pr.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cibles.d.t); gl.uniform1i(pr.u.uT, 0);
      gl.uniform4f(pr.u.uVue, vue.cx, vue.cy, vue.R, vue.rd || 0); gl.uniform1f(pr.u.uRot, vue.rot || 0);
      gl.uniform1f(pr.u.uE, Ecour); gl.uniform1f(pr.u.uEchelle, echelleTex);
      const g = KC.miroirs && KC.miroirs.geo ? KC.miroirs.geo() : { type: 0, n: 6, plans: [] };
      gl.uniform1f(pr.u.uDomType, g.type === 0 ? 0 : 1); gl.uniform1f(pr.u.uDomN, g.n || 6);
      const a = new Float32Array(12); (g.plans || []).forEach((q, i) => a.set(q, i * 3));
      gl.uniform3fv(pr.u.uDomP, a); gl.uniform1i(pr.u.uDomNP, (g.plans || []).length);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  });
})();

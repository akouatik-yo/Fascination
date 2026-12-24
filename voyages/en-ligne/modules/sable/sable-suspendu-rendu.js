/* Voyages — briques/sable · le rendu de l'Archipel suspendu (WebGL2), appelé par le moteur.
   SABLE_SUSPENDU_RENDU.creer(gl, outils) → { champ(img), dessiner(s), uniformesPlateaux(P, s), poses(s), ... }

   Ce qui est dessiné, dans l'image HDR du moteur (canal a = distance, pour l'air, le flou et le halo) :
   - le sable de chaque plateau : un maillage 62 × 38 déplacé par son champ de hauteur (atlas des cinq plateaux),
     tourné avec le plateau ; le fond de bronze lisse apparaît sous le sable mince ; sable mouillé sombre et
     brillant, flaques, traces fraîches, ombre propre par marche vers la lune dans le champ du plateau,
     ombre des autres plateaux (rectangles inclinés, pénombre qui grandit avec la distance) ;
   - le bronze et le fer : mât, bras, anses, quilles, plateaux, cadre de la vitrine (maillages faits ici) ;
     les chaînes, maillon par maillon (un maillon en anneau étiré, tracé en instances), qui frémissent ;
   - la vitrine : la coupe du bassin (automate 2D) sur la vitre avant, la surface du sable derrière, la paroi
     du fond, puis le verre (reflet de Fresnel) par-dessus les grains ;
   - les grains (repris des segments doux de briques/feu) : rideaux de sable, filet, gouttes de pluie,
     éclaboussures, tourbillon lumineux, flocons du nuage, poussières.
   Écrit pour Voyages. Méthodes publiées : GGX (Walter et al. 2007), Fresnel de Schlick, ombres douces par
   marche dans un champ de hauteur (Quilez). */
(function () {
  'use strict';

  function creer(gl, X) {
    const S = window.SABLE_SUSPENDU();
    const { NXp, NZp, NP, PLATEAUX, BASSIN, MAT, RIM } = S;
    const G = X.G;
    const BW = BASSIN.NX, BH = BASSIN.NY;
    const DEF = '#define ARCHIPEL\n#define SUSPENDU\n#define NXP ' + NXp + '\n#define NZP ' + NZp + '\n#define NPL ' + NP + '\n' + (X.lineaire ? '#define LINEAIRE\n' : '');
    const tete = G.TETE + DEF;

    /* ═════════ les nuanceurs ═════════ */
    // lumière commune du bronze, du fer et du sable : lune, ciel, lueur de l'abîme, ombres des plateaux
    const LUM = `
float D_GGX(float nh, float r){ float a2 = r * r * r * r, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * d * d); }
// ce que le métal reflète de la nuit : au-dessus, le ciel sombre et la grande lueur de la lune ; à l'horizon, une bande d'argent ; en dessous,
// la mer de nuages elle-même (floue selon la rugosité) et la braise de l'abîme. Sans ce contraste, le bronze n'était qu'un brun uni.
vec3 refletMetal(vec3 r, float rug){
  vec3 c = mix(uHor * 1.1, uSkyHi * .7, smoothstep(0., .5, r.y));
  c += uSunCol * (.13 * exp(-pow((r.y - .07) / (.06 + rug * .22), 2.)) + .16 * pow(max(dot(r, uSun) * .5 + .5, 0.), 6.));
  if (r.y < .12){
    vec2 uv = vec2(.5 + atan(r.x, -r.z) * .3535, .3333 + atan(max(-r.y, 0.), length(r.xz) + 1e-3) * .4);
    vec3 m = pow(textureLod(uMer, uv, 1.5 + rug * 5.).rgb, vec3(2.2)) * uSunCol * vec3(.62, .60, .56) + uGlow * (.03 + .30 * pow(max(-r.y, 0.), 2.));
    c = mix(c, mix(merBrume(r) * 1.5, m, uMerK), smoothstep(.12, -.06, r.y));
  }
  return c;
}
vec3 eclaire(vec3 p, vec3 n, vec3 V, vec3 alb, float metal, float rug, float ombre, float ao){
  vec3 L = uSun, H = normalize(L + V);
  float ndl = max(dot(n, L), 0.), nv = max(dot(n, V), 1e-3), nh = max(dot(n, H), 0.);
  vec3 F0 = mix(vec3(.04), alb, metal);
  vec3 F = F0 + (1. - F0) * pow(1. - max(dot(H, V), 0.), 5.);
  vec3 spec = D_GGX(nh, rug) * F * .25 / max(nv * ndl, .05) * ndl;
  vec3 dif = alb * (1. - metal * .85) * ndl;
  vec3 col = (dif + spec) * uSunCol * ombre;
  // le ciel et ses reflets
  vec3 Fv = F0 + (1. - F0) * pow(1. - nv, 5.);
  col += alb * (1. - metal * .7) * mix(uSkyLo, uSkyHi, .5 + .5 * n.y) * ao * 1.4;
  col += (metal > .3 ? refletMetal(reflect(-V, n), rug) * 1.5 : ciel(reflect(-V, n), false)) * Fv * (1. - rug * .7) * ao * .8;
  // la lueur chaude de la mer de brume, par en dessous
  float bas = exp(-max(p.y - MER_Y, 0.) * .38);
  col += alb * uGlow * bas * (.35 + .65 * max(-n.y, 0.) + .2 * (1. - abs(n.y))) * (.5 + .5 * ao);
  col += F0 * uGlow * bas * max(-n.y, 0.) * .6;
  return col;
}
`;
    const VS_PL = tete + G.OUTILS + G.SCENE + `
uniform sampler2D uH0, uH1; uniform float uMix, uDx; uniform int uK; uniform vec4 uPose; uniform mat4 uVP;
out vec3 vW, vN, vL; out vec2 vG;
float Hc(ivec2 c){ c = clamp(c, ivec2(1), ivec2(NXP - 2, NZP - 2)); ivec2 a = ivec2(c.x, c.y + uK * NZP); return mix(texelFetch(uH0, a, 0).r, texelFetch(uH1, a, 0).r, uMix); }
void main(){
  int nx = NXP - 2;
  ivec2 c = ivec2(gl_VertexID % nx + 1, gl_VertexID / nx + 1);
  float h = Hc(c);
  vec2 g = vec2(c), ge = g;
  if (c.x == 1) ge.x = .5; if (c.x == NXP - 2) ge.x = float(NXP) - 1.5;
  if (c.y == 1) ge.y = .5; if (c.y == NZP - 2) ge.y = float(NZP) - 1.5;
  vec3 l = vec3((ge.x - float(NXP - 1) * .5) * uDx, h, (ge.y - float(NZP - 1) * .5) * uDx);
  float gx = (Hc(c + ivec2(1, 0)) - Hc(c - ivec2(1, 0))) / (2. * uDx), gz = (Hc(c + ivec2(0, 1)) - Hc(c - ivec2(0, 1))) / (2. * uDx);
  vec3 nl = normalize(vec3(-gx, 1., -gz));
  float cs = cos(uPose.w), sn = sin(uPose.w);
  vW = uPose.xyz + vec3(cs * l.x - sn * l.y, sn * l.x + cs * l.y, l.z);
  vN = vec3(cs * nl.x - sn * nl.y, sn * nl.x + cs * nl.y, nl.z);
  vL = l; vG = ge;
  gl_Position = uVP * vec4(vW, 1.);
}`;
    const FS_PL = tete + G.OUTILS + G.SCENE + LUM + `
in vec3 vW, vN, vL; in vec2 vG;
uniform sampler2D uH0, uH1, uA, uB; uniform float uMix, uDx; uniform int uK; uniform vec4 uPose;
uniform vec4 uCurseur; uniform vec3 uCurCol; uniform int uCurK; uniform float uEclats;
out vec4 o;
vec2 auv(vec2 g){ return vec2((g.x + .5) / float(NXP), (g.y + .5 + float(uK * NZP)) / float(NZP * NPL)); }
float Hc(ivec2 c){ c = clamp(c, ivec2(1), ivec2(NXP - 2, NZP - 2)); ivec2 a = ivec2(c.x, c.y + uK * NZP); return mix(texelFetch(uH0, a, 0).r, texelFetch(uH1, a, 0).r, uMix); }
float Hb(vec2 g){ vec2 i = floor(g), f = g - i; ivec2 c = ivec2(i);
  return mix(mix(Hc(c), Hc(c + ivec2(1, 0)), f.x), mix(Hc(c + ivec2(0, 1)), Hc(c + ivec2(1, 1)), f.x), f.y); }
void main(){
  vec2 uv = auv(clamp(vG, vec2(1.), vec2(float(NXP) - 2., float(NZP) - 2.)));
  vec4 A = texture(uA, uv), B = texture(uB, uv);
  vec3 sable = pow(A.rgb, vec3(2.2)) * .72;
  float wet = A.a, flaque = B.r * 255. / 5000., fresh = B.g, epais = B.a * 255. / 1200.;
  vec3 V = normalize(uCam - vW);
  vec3 n = normalize(vN);
  float cs = cos(uPose.w), sn = sin(uPose.w);
  vec2 P = vL.xz;
  float px = length(fwidth(vW)), pres = 1. - smoothstep(.003, .012, px);
  // le fond de bronze lisse, patiné de vert-de-gris, sous le sable mince
  float pat = texture(uBruit, P * .3 + float(uK) * .17).r;
  vec3 bronze = mix(vec3(.2, .12, .055), vec3(.07, .14, .11), smoothstep(.5, .78, pat) * .7) * (.8 + .35 * texture(uBruit, P * 1.7).g);
  bronze = mix(bronze, pow(texture(uBronze, P * 1.4 + float(uK) * .23).rgb, vec3(2.2)) * 1.1, uBronzeK);     // [images générées] le bronze
  // le fond : poli au milieu par le sable qui glisse (rayures en long), vert-de-gris vers les bords
  float gris = smoothstep(.34, .74, texture(uBruit, P * vec2(.9, 1.7) + float(uK) * .31).r * .55 + texture(uBruit, P * 3.1 + .4).g * .30 + .26 * smoothstep(.12, .42, abs(P.y)));
  float ray = texture(uBruit, vec2(P.x * .22, P.y * 9.)).a; bronze = mix(mix(bronze, vec3(.50, .31, .14), .4) * (.60 + .6 * ray), vec3(.060, .115, .090) * (.6 + .8 * ray), gris * .55);
  float couvre = smoothstep(.0, .01, epais);
  // micro-relief des grains, stries des coulées fraîches
  vec3 nl0 = vec3(cs * n.x + sn * n.y, -sn * n.x + cs * n.y, n.z);    // normale dans le repère du plateau
  vec2 gt = nl0.xz; float pente = length(gt) / max(nl0.y, .1);
  if (pres > 0. && couvre > .5) {
    vec2 mg = (texture(uBruit, P * 140. / 64.).ba - .5) * .16 * pres * (1. - .6 * wet);
    vec2 gd = length(gt) > 1e-3 ? normalize(gt) : vec2(1., 0.), gp = vec2(-gd.y, gd.x);
    float strie = fresh * smoothstep(.2, .5, pente) * ((texture(uBruit, vec2(dot(P, gp) * 46., dot(P, gd) * 2.6) / 64.).b - .5) * .8);
    mg += gp * strie * .25;
    vec3 dl = vec3(mg.x, 0., mg.y);
    n = normalize(n + vec3(cs * dl.x, sn * dl.x, dl.z));
  }
  float sp = alea(floor(P * 260.));
  vec3 alb = sable * mix(1., .82 + .36 * sp, pres * .8);
  alb *= 1. - .3 * step(.985, sp) * pres;
  alb *= 1. - .16 * fresh;
  alb = mix(bronze, alb, couvre);
  alb = mix(alb, alb * alb * 1.25, wet * .82 * couvre);                 // l'eau assombrit et sature
  // ombre propre : marche vers la lune dans le champ du plateau
  vec3 Ll = vec3(cs * uSun.x + sn * uSun.y, -sn * uSun.x + cs * uSun.y, uSun.z);
  float Lh = max(length(Ll.xz), 1e-3), tanE = Ll.y / Lh;
  vec2 d2 = Ll.xz / Lh;
  float vis = 1., t = 1.;
  for (int k = 0; k < 12; k++){
    vec2 q = vG + d2 * t;
    if (q.x < 1. || q.y < 1. || q.x > float(NXP) - 2. || q.y > float(NZP) - 2.) break;
    float hq = Hb(q), ray = vL.y + .004 + t * uDx * tanE;
    vis = min(vis, 7. * (ray - hq) / (t * uDx));
    t += 1. + t * .25;
  }
  if (Ll.y < .05) vis = 0.;
  vis = smoothstep(0., 1., clamp(vis, 0., 1.));
  float sh = vis * ombrePl(vW, uK);
  float ao = clamp(.55 + .45 * smoothstep(-.03, .12, vL.y) - .25 * smoothstep(.4, 1.4, pente), .3, 1.);
  float rug = mix(couvre > .5 ? .62 : .3, .14, wet * couvre);
  float metal = (1. - couvre) * mix(.95, .3, gris); if (couvre < .5) rug = mix(.28, .7, gris);
  vec3 col = eclaire(vW, n, V, alb, metal, rug, sh, ao);
  // grains vus à contre-jour : les crêtes s'allument
  col += alb * uSunCol * sh * pow(1. - max(dot(n, V), 0.), 3.) * .25 * couvre * (1. - wet);
  // les flaques : un miroir sombre du ciel, la lune en traînée
  if (flaque > .0005){
    float f = smoothstep(.0005, .004, flaque);
    vec3 nw = vec3(-sn, cs, 0.);
    float Fw = .02 + .98 * pow(1. - max(dot(nw, V), 0.), 5.);
    vec3 refl = ciel(reflect(-V, nw), true) * Fw * 1.4 + uSunCol * D_GGX(max(dot(nw, normalize(uSun + V)), 0.), .08) * Fw * sh * .2;
    col = mix(col, col * .45 + refl, f * .8);
  }
  // éclats du quartz sous la lune
  if (uEclats > 0. && couvre > .5 && px < .006){
    vec2 sc = floor(P * 240.); float r1 = alea(sc + floor(vL.y * 300.) * 1.37);
    vec3 fn = normalize(n + vec3(alea(sc + 3.1) - .5, 0., alea(sc + 7.7) - .5) * 1.6);
    float e = pow(max(dot(fn, normalize(uSun + V)), 0.), 300.) * step(.9, r1) * smoothstep(.5, .1, length(fract(P * 240.) - .5));
    col += uSunCol * e * sh * 30. * (1. - smoothstep(.002, .006, px)) * uEclats * (1. - wet * .6);
  }
  // le doigt
  if (uCurseur.w > 0. && uCurK == uK){
    float d = length(P - uCurseur.xy) / uCurseur.z;
    col = mix(col, uCurCol * .9, smoothstep(.12, .0, abs(d - .92)) * uCurseur.w * .55);
    col += uCurCol * smoothstep(1., .0, d) * .03 * uCurseur.w;
  }
  float dist = length(uCam - vW);
  col = voile(col, -V, dist);
  o = vec4(col, dist);
}`;
    // le métal : maillages statiques (mât, bras, cadre) et attachés aux plateaux (tôle, anse, quille), maillons en instances
    const VS_MET = tete + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in float aM;
layout(location = 3) in vec4 aI0; layout(location = 4) in vec4 aI1;
uniform mat4 uVP, uModele; uniform int uInst;
out vec3 vW, vN; out float vM;
void main(){
  vec3 p = aP, n = aN;
  if (uInst == 1){
    // un maillon : l'axe de la chaîne, tourné d'un quart de tour un maillon sur deux
    vec3 a = normalize(aI1.xyz), r = abs(a.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);
    vec3 u = normalize(cross(a, r)), w = cross(a, u);
    float c = cos(aI0.w), s = sin(aI0.w);
    vec3 u2 = u * c + w * s, w2 = -u * s + w * c;
    p = aI0.xyz + (u2 * aP.x + a * aP.y + w2 * aP.z) * aI1.w;
    n = u2 * aN.x + a * aN.y + w2 * aN.z;
    vW = p; vN = n; vM = aM;
  } else {
    vec4 q = uModele * vec4(p, 1.); vW = q.xyz; vN = mat3(uModele) * n; vM = aM;
  }
  gl_Position = uVP * vec4(vW, 1.);
}`;
    const FS_MET = tete + G.OUTILS + G.SCENE + LUM + `
in vec3 vW, vN; in float vM; uniform int uSauf; out vec4 o;
void main(){
  vec3 n = normalize(vN), V = normalize(uCam - vW);
  if (dot(n, V) < 0.) n = -n;
  int m = int(floor(vM + .5)); float usure = clamp((vM + .5 - floor(vM + .5)) * 2.2, 0., 1.);   // la partie décimale : l'arête usée par les mains et le sable
  float pat = texture(uBruit, vW.xz * .45 + vW.y * .13).r, gr = texture(uBruit, (vW.xy + vW.zy) * 2.3).g;
  vec3 alb; float metal = 1., rug = .45;
  vec3 bt = bronzeTex(vW, n); float bl = dot(bt, vec3(.3, .55, .15));                                                           // [images générées] le bronze
  if (m == 0) { alb = mix(vec3(.5, .32, .14), vec3(.12, .26, .2), smoothstep(.52, .8, pat) * .75); rug = .32 + .2 * gr;           // bronze patiné
                alb = mix(alb, bt * 1.35, uBronzeK); rug = mix(rug, .5 - bl * 1.2, uBronzeK); }
  else if (m == 1) { alb = vec3(.16, .15, .15) * (.8 + .4 * gr); rug = .34 + .2 * pat; }                                          // fer
  else if (m == 2) { alb = mix(vec3(.32, .21, .11), vec3(.1, .2, .17), smoothstep(.45, .8, pat) * .7); rug = .5;                 // mât, bras
                     alb = mix(alb, bt * 1.25, uBronzeK); rug = mix(rug, .56 - bl * 1.1, uBronzeK); }
  else if (m == 3) { alb = vec3(.80, .55, .25); rug = .19 + .12 * gr; }                                                             // quille polie
  else if (m == 4) { alb = mix(vec3(.5, .34, .17), vec3(.2, .34, .28), smoothstep(.55, .85, pat) * .6) * (.85 + .3 * gr); rug = .4; metal = .55;   // cadre et auge de la vitrine
                     alb = mix(alb, bt * 1.15, uBronzeK); }
  else { alb = vec3(.035, .036, .045); metal = .2; rug = .25; }                                                                    // fond sombre de la vitrine
  // la patine se dépose dans les creux (vert-de-gris mat), l'usure met à nu le bronze clair et poli le long des arêtes
  if (m == 0 || m == 2 || m == 4){
    float creux = clamp(.30 + smoothstep(.36, .62, pat + .30 * (gr - .5)), 0., 1.) * (1. - usure);
    alb = mix(alb * vec3(1.05, .98, .88), vec3(.085, .215, .185) * (.6 + .8 * gr), creux * .72); metal = mix(max(metal, .9), .22, creux * .72); rug = mix(rug, .78, creux * .6);
    float us = smoothstep(.40, 1., usure + .35 * (gr - .5)); alb = mix(alb, vec3(.83, .53, .23), us * .85); rug = mix(rug, .24, us * .8); metal = mix(metal, 1., us);
    // coulures verticales sous les rebords
    alb *= 1. - .30 * smoothstep(.55, .8, texture(uBruit, vec2(vW.x * 1.9 + vW.z * 1.3, vW.y * .16)).g) * (1. - us);
  }
  float sh = ombrePl(vW, uSauf);
  float ao = .55 + .45 * clamp(n.y * .5 + .5, 0., 1.);
  vec3 col = eclaire(vW, n, V, alb, metal, rug, sh, ao);
  float dist = length(uCam - vW);
  col = voile(col, -V, dist);
  o = vec4(col, dist);
}`;
    // la vitrine : la coupe du bassin sur la vitre avant
    const VS_BAS = tete + `
uniform mat4 uVP; uniform vec4 uRect; uniform float uZ; out vec3 vW; out vec2 vUv;
void main(){
  vec2 c = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1. : 0., gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5 ? 1. : 0.);
  vUv = c; vW = vec3(mix(uRect.x, uRect.z, c.x), mix(uRect.y, uRect.w, c.y), uZ);
  gl_Position = uVP * vec4(vW, 1.);
}`;
    const FS_BAS = tete + G.OUTILS + G.SCENE + LUM + `
in vec3 vW; in vec2 vUv; uniform sampler2D uBas; uniform vec2 uNb; out vec4 o;
void main(){
  vec2 g = vUv * uNb - .5;
  vec2 i = floor(g), f = g - i; ivec2 c = ivec2(i);
  vec4 t00 = texelFetch(uBas, clamp(c, ivec2(0), ivec2(uNb) - 1), 0), t10 = texelFetch(uBas, clamp(c + ivec2(1, 0), ivec2(0), ivec2(uNb) - 1), 0);
  vec4 t01 = texelFetch(uBas, clamp(c + ivec2(0, 1), ivec2(0), ivec2(uNb) - 1), 0), t11 = texelFetch(uBas, clamp(c + ivec2(1, 1), ivec2(0), ivec2(uNb) - 1), 0);
  float o00 = step(.001, t00.r + t00.g + t00.b), o10 = step(.001, t10.r + t10.g + t10.b), o01 = step(.001, t01.r + t01.g + t01.b), o11 = step(.001, t11.r + t11.g + t11.b);
  float w00 = (1. - f.x) * (1. - f.y), w10 = f.x * (1. - f.y), w01 = (1. - f.x) * f.y, w11 = f.x * f.y;
  float occ = o00 * w00 + o10 * w10 + o01 * w01 + o11 * w11;
  float eauL = (1. - o00) * step(.5, t00.a) * w00 + (1. - o10) * step(.5, t10.a) * w10 + (1. - o01) * step(.5, t01.a) * w01 + (1. - o11) * step(.5, t11.a) * w11;
  if (occ < .5 && eauL < .5) discard;
  vec3 V = normalize(uCam - vW), n = vec3(0., 0., 1.);
  vec3 col;
  if (occ >= .5){
    // la couleur la plus proche (couches nettes), adoucie à peine par ses voisines de même nature
    ivec2 cn = ivec2(floor(vUv * uNb));
    vec4 tn = texelFetch(uBas, clamp(cn, ivec2(0), ivec2(uNb) - 1), 0);
    if (tn.r + tn.g + tn.b < .001) tn = (t00 * o00 * w00 + t10 * o10 * w10 + t01 * o01 * w01 + t11 * o11 * w11) / max(occ, 1e-3);
    vec4 tm = (t00 * o00 * w00 + t10 * o10 * w10 + t01 * o01 * w01 + t11 * o11 * w11) / max(occ, 1e-3);
    vec3 alb = pow(mix(tn.rgb, tm.rgb, .35), vec3(2.2));
    float wet = mix(tn.a, tm.a, .5);
    // le grain du sable contre la vitre
    vec2 sg = vW.xy * 330.;
    float gr = alea(floor(sg)), gr2 = alea(floor(sg * .5) + 7.);
    alb *= .8 + .32 * gr;
    alb *= 1. - .35 * step(.975, gr2);
    alb = mix(alb, alb * alb * 1.3, smoothstep(.13, .6, wet) * .85);
    float sh = ombrePl(vW, -1);
    col = eclaire(vW, n, V, alb, 0., mix(.7, .25, smoothstep(.3, .9, wet)), sh, 1.);
    col += alb * vec3(.06, .055, .05) * 1.6;                   // un peu de jour dans la coupe : les couches se lisent
  } else {
    col = vec3(.02, .03, .045) + ciel(reflect(-V, n), false) * .25;
  }
  float dist = length(uCam - vW);
  col = voile(col, -V, dist);
  o = vec4(col, dist);
}`;
    // la surface du sable dans la vitrine, derrière la vitre
    const VS_DES = tete + `
uniform sampler2D uProf, uBas; uniform mat4 uVP; uniform vec4 uRect; uniform vec2 uZs; uniform vec2 uNb;
out vec3 vW, vN; out vec3 vC;
void main(){
  int x = gl_VertexID / 2, f = gl_VertexID % 2;
  int nb = int(uNb.x);
  float y = texelFetch(uProf, ivec2(x, 0), 0).r;
  float yl = texelFetch(uProf, ivec2(max(x - 1, 0), 0), 0).r, yr = texelFetch(uProf, ivec2(min(x + 1, nb - 1), 0), 0).r;
  float cx = (uRect.z - uRect.x) / uNb.x;
  vW = vec3(uRect.x + (float(x) + .5) * cx, y, f == 0 ? uZs.x : uZs.y);
  vN = normalize(vec3(-(yr - yl) / (2. * cx), 1., 0.));
  // la couleur du dessus, moyennée sur quelques colonnes (le sable vu d'en haut se mêle)
  vec4 t = vec4(0.); float nw = 0.;
  for (int j = -12; j <= 12; j += 2){
    int xx = clamp(x + j, 0, nb - 1);
    float yy = texelFetch(uProf, ivec2(xx, 0), 0).r;
    int row = int((yy - uRect.y) / cx + .5) - 1;
    vec4 tj = texelFetch(uBas, ivec2(xx, clamp(row, 0, int(uNb.y) - 1)), 0);
    float wj = step(.001, tj.r + tj.g + tj.b) * (1. - abs(float(j)) / 13.);
    t += tj * wj; nw += wj;
  }
  t /= max(nw, 1e-3);
  vC = t.rgb * (1. - .45 * smoothstep(.13, .6, t.a));   // le sable mouillé, plus sombre
  gl_Position = uVP * vec4(vW, 1.);
}`;
    const FS_DES = tete + G.OUTILS + G.SCENE + LUM + `
in vec3 vW, vN, vC; out vec4 o;
void main(){
  vec3 V = normalize(uCam - vW), n = normalize(vN);
  // le dessus du sable dans la vitrine : la couleur mêlée, marbrée, dans l'ombre des parois
  float marbre = texture(uBruit, vW.xz * vec2(.9, 1.6)).r * .6 + texture(uBruit, vW.xz * 3.1).g * .4;
  vec3 alb = pow(max(vC, vec3(.02)), vec3(2.2)) * (.7 + .45 * marbre) * (.85 + .3 * alea(floor(vW.xz * 240.)));
  // l'auge au-dessus fait de l'ombre : on devine le dessus plus qu'on ne le voit
  vec3 col = eclaire(vW, n, V, alb, 0., .7, ombrePl(vW, -1) * .18, .45) * .8;
  float dist = length(uCam - vW);
  col = voile(col, -V, dist);
  o = vec4(col, dist);
}`;
    // le verre de la vitrine, par-dessus tout : reflet de Fresnel, arêtes claires
    const FS_VERRE = tete + G.OUTILS + G.SCENE + `
in vec3 vW; in vec2 vUv; out vec4 o;
void main(){
  vec3 V = normalize(uCam - vW), n = vec3(0., 0., 1.);
  float F = .04 + .96 * pow(1. - max(dot(n, V), 0.), 5.);
  vec3 r = ciel(reflect(-V, n), false) * 1.2 + uSunCol * pow(max(dot(reflect(-V, n), uSun), 0.), 400.) * 3.;
  float bord = smoothstep(.985, 1., max(abs(vUv.x - .5), abs(vUv.y - .5)) * 2.);
  float traces = (texture(uBruit, vW.xy * .9).r - .5) * .05;
  float a = clamp(F * 1.3 + bord * .25 + traces, 0., .5);
  o = vec4((r + vec3(.5, .6, .7) * bord * .3) * a, a);
}`;
    // les grains de l'Archipel : sable (couleur portée), gouttes, éclaboussures, tourbillon, nuée, poussières
    const VS_GR = tete + G.OUTILS + G.SCENE + `
layout(location = 0) in vec4 aP; layout(location = 1) in vec4 aV; layout(location = 2) in vec4 aT;
uniform mat4 uVP; uniform vec2 uRes; uniform float uTau, uFocus, uDof, uExpo, uPx;
out vec2 vLoc; out float vLen, vW, vSorte, vA; out vec3 vCol;
vec3 versEcran(vec3 p){ vec4 c = uVP * vec4(p, 1.); return vec3((c.xy / c.w * .5 + .5) * uRes, c.w); }
vec3 rgb(float v){ float r = floor(v / 65536.), g = floor((v - r * 65536.) / 256.), b = v - r * 65536. - g * 256.; return vec3(r, g, b) / 255.; }
void main(){
  int k = gl_VertexID;
  vec2 cn = k == 0 ? vec2(0., -1.) : k == 1 ? vec2(1., -1.) : k == 2 ? vec2(0., 1.) : k == 3 ? vec2(0., 1.) : k == 4 ? vec2(1., -1.) : vec2(1., 1.);
  float sorte = aT.z; vSorte = sorte;
  bool vol = sorte < 1.5 || (sorte > 5.5 && sorte < 7.5);
  vec3 v = aV.xyz, p = aP.xyz + v * uTau;
  if (vol) p.y -= 4.9 * uTau * uTau;
  vec3 tete = versEcran(p);
  if (aV.w <= .001 || tete.z <= .05){ gl_Position = vec4(9., 9., 0., 1.); vLoc = vec2(0.); vLen = 0.; vW = 1.; vCol = vec3(0.); vA = 0.; vSorte = 0.; return; }
  float px = aP.w * uRes.y * uPx / tete.z;
  float pose = sorte > 5.5 && sorte < 6.5 ? uExpo * 2.2 : uExpo;      // la pluie : des traits plus longs
  vec3 queue = (vol || sorte > 7.5 && sorte < 8.5) ? versEcran(p - v * pose) : tete;
  float coc = min(abs(tete.z - uFocus) * uDof * .25, 3.);
  float w, alpha = aV.w;
  if (sorte > 8.5) { w = max(px * .45, 3.); alpha *= .8; }                                    // flocons du nuage
  else if (sorte > 4.5 && sorte < 5.5) { w = max(px * .5, 3.); alpha *= .22; }               // poussière soulevée
  else if (sorte > 3.5 && sorte < 4.5) { w = max(px * .42, .6) + min(abs(tete.z - uFocus) * uDof * .6, 9.); alpha *= clamp(px * px * .25 / (w * w) * 4., .04, 1.) * .7; }
  else { w = max(px * (sorte > 5.5 && sorte < 6.5 ? .28 : .42), .6) + coc; alpha *= clamp(px * px * .25 / (w * w) * 4., .05, 1.); }
  vec2 d = tete.xy - queue.xy; float L = length(d);
  if (L > 60. * w) { d *= 60. * w / L; L = 60. * w; }
  vec2 ax = L > 1e-3 ? d / L : vec2(0., 1.), nr = vec2(-ax.y, ax.x);
  vec2 q0 = tete.xy - d;
  float along = mix(-2. * w, L + 2. * w, cn.x), across = cn.y * 2. * w;
  gl_Position = vec4((q0 + ax * along + nr * across) / uRes * 2. - 1., 0., 1.);
  vec4 cl = uVP * vec4(p, 1.); gl_Position.z = clamp(cl.z / cl.w, -1., 1.);
  vLoc = vec2(along, across); vLen = L; vW = w;
  float sol = ombrePl(p, -1);
  vec3 V = normalize(uCam - p);
  float c = dot(-V, uSun), fwd = phaseHG(c, .6) * 1.1;
  float bas = exp(-max(p.y - MER_Y, 0.) * .38);
  vec3 col;
  if (sorte > 8.5) {                                              // le nuage de pluie : gris sombre, argenté par la lune au-dessus
    col = vec3(.42, .44, .5) * (uSunCol * (.06 + phaseHG(c, .5) * .3) + uSkyHi * 1.6);
  } else if (sorte > 7.5) {                                       // le tourbillon : du sable qui luit doucement en montant
    vec3 b = pow(rgb(aT.x), vec3(2.2));
    col = b * (uSunCol * sol * (.35 + fwd * 1.1) + uSkyHi * .8 + uGlow * (.8 + 1.5 * bas)) + (b + vec3(.25, .2, .12)) * vec3(.09, .07, .05) * 1.6;
  } else if (sorte > 6.5) {                                       // éclaboussure
    col = vec3(.8, .88, 1.) * (uSunCol * (.4 + phaseHG(c, .7) * 2.) + uSkyHi * 2.);
  } else if (sorte > 5.5) {                                       // goutte de pluie, ou goutte chargée de sable
    col = (aT.w > .5 ? pow(rgb(aT.x), vec3(2.2)) * .5 : vec3(.75, .85, 1.)) * (uSunCol * sol * (.4 + phaseHG(c, .75) * 2.4) + uSkyHi * 3. + uGlow * bas);
    alpha *= aT.w > .5 ? 1. : .8;
  } else if (sorte > 4.5) {
    col = mix(pow(rgb(aT.x), vec3(2.2)), vec3(1.), .35) * (uSunCol * sol * (.12 + phaseHG(c, .7) * 1.2) + uSkyHi * .6 + uGlow * .5 * bas);
  } else if (sorte > 3.5) {
    col = vec3(1., .95, .85) * (uSunCol * sol * (.1 + phaseHG(c, .75) * 1.6) + uSkyHi * .4 + uGlow * .3) * .6;
  } else {
    vec3 b = pow(rgb(aT.x), vec3(2.2)) * .8;
    float s = aT.y;
    if (s < .04) b *= .3;
    col = b * (uSunCol * sol * (.4 + fwd * (aT.w > .2 ? .4 : .3)) + uSkyHi * .6 + uBounce * .35 + uGlow * (.5 + bas));
    if (aT.w > .2 && aT.w < .8) alpha *= .75;
    if (s > .04 && s < .16) col += uSunCol * sol * step(.75, fract(s * 37. + uTime * (1. + s * 3.))) * .9;
  }
  col *= 1. / (1. + L / (8. * w));
  float dist = length(uCam - p);
  col = voile(col, -V, dist);
  vCol = col; vA = alpha;
}`;
    const FS_GR = G.TETE + `
in vec2 vLoc; in float vLen, vW, vSorte, vA; in vec3 vCol; out vec4 o;
void main(){
  float t = clamp(vLoc.x, 0., vLen);
  vec2 q = vec2(vLoc.x - t, vLoc.y) / vW;
  bool mou = (vSorte > 4.5 && vSorte < 5.5) || vSorte > 8.5;
  float k = max(0., exp(-dot(q, q) * (mou ? .9 : 1.6)) - exp(-6.4)) / (1. - exp(-6.4));
  float a = vA * k;
  vec3 c = vCol;
  // un flocon du nuage : rond, plus clair du côté de la lune (en haut à gauche), sombre dessous
  if (vSorte > 8.5) { float l = dot(q, vec2(.62, .78)); c *= .45 + 1.3 * smoothstep(-.9, .9, l); a *= smoothstep(1.6, .4, length(q)); }
  o = vec4(c * a, a);
}`;

    const P = {
      sable: X.prog('s_sable', VS_PL, FS_PL),
      met: X.prog('s_metal', VS_MET, FS_MET),
      bas: X.prog('s_bassin', VS_BAS, FS_BAS),
      des: X.prog('s_dessus', VS_DES, FS_DES),
      verre: X.prog('s_verre', VS_BAS, FS_VERRE),
      grain: X.prog('s_grain', VS_GR, FS_GR),
    };

    /* ═════════ la géométrie ═════════ */
    function Maille() { this.v = []; }
    Maille.prototype.tri = function (a, b, c, na, nb, nc, m) { this.v.push(...a, ...na, m, ...b, ...nb, m, ...c, ...nc, m); };
    Maille.prototype.quad = function (a, b, c, d, n, m) { this.tri(a, b, c, n, n, n, m); this.tri(a, c, d, n, n, n, m); };
    Maille.prototype.boite = function (x0, x1, y0, y1, z0, z1, m, sansHaut) {
      const p = (x, y, z) => [x, y, z];
      this.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), [0, 0, 1], m);
      this.quad(p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0), [0, 0, -1], m);
      this.quad(p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), [1, 0, 0], m);
      this.quad(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), [-1, 0, 0], m);
      this.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), [0, -1, 0], m);
      if (!sansHaut) this.quad(p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0), [0, 1, 0], m);
    };
    // un tube le long d'une ligne brisée (repère qui suit la courbe)
    Maille.prototype.tube = function (pts, r, m, seg) {
      seg = seg || 8;
      const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
      const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const anneaux = [];
      let ref = [0, 0, 1];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const t = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        if (Math.abs(t[0] * ref[0] + t[1] * ref[1] + t[2] * ref[2]) > 0.9) ref = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const u = nrm(cr(t, ref)), w = cr(t, u); ref = u;
        const ann = [];
        const rr = Array.isArray(r) ? r[i] : r;
        for (let s = 0; s <= seg; s++) { const a_ = s / seg * Math.PI * 2, c = Math.cos(a_), sn = Math.sin(a_); const n = [u[0] * c + w[0] * sn, u[1] * c + w[1] * sn, u[2] * c + w[2] * sn]; ann.push([[pts[i][0] + n[0] * rr, pts[i][1] + n[1] * rr, pts[i][2] + n[2] * rr], n]); }
        anneaux.push(ann);
      }
      for (let i = 0; i < anneaux.length - 1; i++) for (let s = 0; s < seg; s++) {
        const a = anneaux[i][s], b = anneaux[i][s + 1], c = anneaux[i + 1][s + 1], d = anneaux[i + 1][s];
        this.tri(a[0], c[0], b[0], a[1], c[1], b[1], m); this.tri(a[0], d[0], c[0], a[1], d[1], c[1], m);
      }
    };
    Maille.prototype.sphere = function (c, r, m, ry) {
      const N = 12, M = 8;
      const pt = (i, j) => { const th = i / N * Math.PI * 2, ph = j / M * Math.PI; const n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)]; return [[c[0] + n[0] * r, c[1] + n[1] * r * (ry || 1), c[2] + n[2] * r], n]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = pt(i, j), b = pt(i + 1, j), cc = pt(i + 1, j + 1), d = pt(i, j + 1); this.tri(a[0], cc[0], b[0], a[1], cc[1], b[1], m); this.tri(a[0], d[0], cc[0], a[1], d[1], cc[1], m); }
    };
    // une bande galbée le long de x : pts = [[y, z, ny, nz, usure], …] (normales douces, usure en partie décimale de la matière)
    Maille.prototype.galbe = function (x0, x1, pts, m) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], P = (x, q) => [x, q[0], q[1]], N = (q) => { const l = Math.hypot(q[2], q[3]) || 1; return [0, q[2] / l, q[3] / l]; };
        const ma = m + a[4] * 0.45, mb = m + b[4] * 0.45;
        const v = (x, q, mm) => [...P(x, q), ...N(q), mm];
        this.v.push(...v(x0, a, ma), ...v(x1, a, ma), ...v(x1, b, mb), ...v(x0, a, ma), ...v(x1, b, mb), ...v(x0, b, mb));
      }
    };
    // une bague tournée autour d'un axe vertical : profil [[y, rayon, usure], …]
    Maille.prototype.bague = function (cx, cy, cz, prof, m, seg) {
      seg = seg || 20;
      const nor = prof.map((q, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], dy = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dy, dr) || 1; return [dy / l, -dr / l]; });
      for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < seg; k++) {
        const v = (j, q) => { const t = q / seg * Math.PI * 2, c = Math.cos(t), n = Math.sin(t); return [cx + c * prof[j][1], cy + prof[j][0], cz + n * prof[j][1], c * nor[j][0], nor[j][1], n * nor[j][0], m + (prof[j][2] || 0) * 0.45]; };
        const a = v(i, k), b = v(i, k + 1), c = v(i + 1, k + 1), d = v(i + 1, k); this.v.push(...a, ...c, ...b, ...a, ...d, ...c);
      }
    };
    function charger(maille) {
      const d = new Float32Array(maille.v), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
      gl.bindVertexArray(null);
      return { vao, n: d.length / 7, buf: b };
    }
    const arc = (a, b, h, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * h, a[2] + (b[2] - a[2]) * t]); } return o; };
    // les éléments fixes : mât, bras, vitrine, berceau
    const fixe = new Maille();
    const yHaut = 8.25, yBas = S.MER - 0.7;
    fixe.tube([[MAT.x, yBas, MAT.z], [MAT.x, yHaut, MAT.z]], 0.058, 2, 20);
    // des bagues tournées, aux gorges sombres et aux filets usés ; un épi au sommet
    const BAGUE = [[-0.085, 0.058, 0], [-0.075, 0.074, 1], [-0.06, 0.076, 1], [-0.05, 0.066, 0], [-0.03, 0.082, 0.5], [0, 0.092, 1], [0.03, 0.082, 0.5], [0.05, 0.066, 0], [0.06, 0.076, 1], [0.075, 0.074, 1], [0.085, 0.058, 0]];
    for (let y = 0; y < 8.2; y += 1.25) fixe.bague(MAT.x, y, MAT.z, BAGUE, 2);
    fixe.bague(MAT.x, yHaut, MAT.z, [[-0.02, 0.06, 0], [0, 0.10, 1], [0.03, 0.10, 1], [0.05, 0.05, 0], [0.08, 0.055, 0.6], [0.12, 0.10, 1], [0.18, 0.125, 1], [0.24, 0.105, 1], [0.29, 0.05, 1], [0.36, 0.022, 1], [0.44, 0.001, 1]], 3);
    PLATEAUX.forEach((p) => {
      const y = p.bras, R = 0.18, sg = Math.sign(p.x) || 1, pts = [[MAT.x, y, MAT.z]];
      const xc = p.x - sg * R;
      pts.push([xc, y, MAT.z]);
      for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push([xc + sg * Math.sin(a) * R, y, MAT.z + (1 - Math.cos(a)) * R]); }
      pts.push([p.x, y, -0.04]);
      fixe.tube(pts, 0.029, 2, 12);
      fixe.bague(MAT.x, y, MAT.z, [[-0.055, 0.058, 0], [-0.05, 0.08, 1], [0.05, 0.08, 1], [0.055, 0.058, 0]], 2);   // le collier qui tient le bras
      fixe.tube([[p.x, y, -0.06], [p.x, y - 0.06, 0]], 0.022, 1, 6);    // le crochet
      fixe.tube([[MAT.x, y - 0.25, MAT.z], [MAT.x + Math.sign(p.x) * 0.25, y - 0.01, MAT.z]], 0.018, 2, 6);   // jambe de force
    });
    const { x0, x1, y0, y1 } = BASSIN, zf = BASSIN.vue / 2, ep = 0.03, ZA = BASSIN.auge;
    // le cadre de la vitrine : montants, traverses, lèvre de la trémie
    [[x0, -zf], [x1, -zf], [x0, zf], [x1, zf]].forEach(([x, z]) => fixe.boite(x - ep, x + ep, y0 - 0.12, y1 + 0.03, z - ep, z + ep, 4));
    [y0 - 0.12, y1].forEach((y) => { fixe.boite(x0 - ep, x1 + ep, y - 0.02, y + 0.05, zf - ep, zf + ep, 4); fixe.boite(x0 - ep, x1 + ep, y - 0.02, y + 0.05, -zf - ep, -zf + ep, 4); fixe.boite(x0 - ep, x0 + ep, y - 0.02, y + 0.05, -zf, zf, 4); fixe.boite(x1 - ep, x1 + ep, y - 0.02, y + 0.05, -zf, zf, 4); });
    // une lèvre étroite, évasée, au-dessus des deux verres
    const yA = y1 + 0.09;
    fixe.quad([x0, y1 + 0.03, zf], [x1, y1 + 0.03, zf], [x1, yA, ZA], [x0, yA, ZA], [0, 0.55, -0.83], 4);
    fixe.quad([x1, y1 + 0.03, -zf], [x0, y1 + 0.03, -zf], [x0, yA, -ZA], [x1, yA, -ZA], [0, 0.55, 0.83], 4);
    fixe.tube([[x0, yA, ZA], [x1, yA, ZA]], 0.016, 4, 8); fixe.tube([[x0, yA, -ZA], [x1, yA, -ZA]], 0.016, 4, 8);
    // le fond et la paroi arrière, sombres ; les deux entonnoirs de vidange
    fixe.boite(x0, x1, y0 - 0.12, y0, -zf, zf, 4);
    fixe.quad([x1, y0, -zf + 0.005], [x0, y0, -zf + 0.005], [x0, y1, -zf + 0.005], [x1, y1, -zf + 0.005], [0, 0, 1], 5);
    BASSIN.orifices.forEach((ox) => {
      const x = x0 + (ox + 0.5) * BASSIN.c, pts = [], rr = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([x, y0 - 0.12 - t * 0.32, 0]); rr.push(0.16 * (1 - t) + 0.025); }
      fixe.tube(pts, rr, 4, 12);
    });
    // le berceau : deux poutres depuis le mât
    [-0.12, 0.12].forEach((z) => fixe.tube([[MAT.x, y0 - 0.2, MAT.z], [MAT.x, y0 - 0.2, z], [x0 + 0.3, y0 - 0.16, z], [x1 - 0.3, y0 - 0.16, z]], 0.03, 2, 6));
    const gFixe = charger(fixe);
    // chaque plateau dans son repère : tôle (côtés et dessous), axes, quille ; l'anse à part (elle ne tourne pas)
    const gPl = PLATEAUX.map((p) => {
      const m = new Maille(), W2 = p.W / 2, D2 = p.D / 2, e = 0.035;
      m.boite(-W2, W2, -e, 0.0, -D2, D2, 0, true);
      // les rebords (leur dessus est le maillage du sable) : devant, derrière, et les murets des bouts percés d'un bec
      const RB = S.RIM_BOUT, EN = S.ENCOCHE;
      // devant et derrière : une tôle galbée (gorge en bas, ventre, retour sous le boudin), et non une planche
      for (const s of [1, -1]) {
        const g = [[-e - 0.004, -0.004, -0.8, 0.5, 0.9], [-e + 0.004, 0.006, -0.3, 1, 1], [-0.012, 0.004, 0.25, 1, 0], [0.004, 0.002, -0.15, 1, 0], [0.02, 0.007, -0.45, 1, 0.1], [0.038, 0.014, 0, 1, 0.45], [0.054, 0.011, 0.5, 1, 0.1], [RIM - 0.004, 0.004, 0.7, 1, 0]].map(([y, z, ny, nz, us]) => [y, s * (D2 + z), ny, s * nz, us]);
        m.galbe(s > 0 ? -W2 : W2, s > 0 ? W2 : -W2, g, 0);
        m.tube([[-W2 - 0.006, RIM + 0.004, s * D2], [W2 + 0.006, RIM + 0.004, s * D2]], 0.0125, 0.42, 10);           // le boudin du bord, poli par l'usage
        for (const q of [-1, 1]) m.sphere([q * W2, RIM + 0.004, s * D2], 0.021, 3);                                    // une bille à chaque coin
        m.tube([[0, 0.012, s * (D2 + 0.008)], [0, 0.012, s * (D2 + 0.034)]], 0.042, 3, 18); m.sphere([0, 0.012, s * (D2 + 0.034)], 0.030, 3);   // le tourillon
      }
      for (const q of [-1, 1]) for (const s of [-1, 1]) m.tube([[q * W2, RB + 0.004, s * D2], [q * W2, RB + 0.004, s * EN]], 0.0105, 0.42, 8);
      [1, -1].forEach((sx) => {
        const x = sx * W2, n = [sx, 0, 0];
        m.quad([x, 0, sx * D2], [x, 0, sx * EN], [x, RB, sx * EN], [x, RB, sx * D2], n, 0);
        m.quad([x, 0, -sx * EN], [x, 0, -sx * D2], [x, RB, -sx * D2], [x, RB, -sx * EN], n, 0);
        // le bec : une petite gouttière qui dépasse
        const xa = sx > 0 ? x : x - 0.07, xb = sx > 0 ? x + 0.07 : x;
        m.boite(xa, xb, -0.012, 0.0, -EN, EN, 0);
        m.boite(xa, xb, 0.0, 0.03, EN, EN + 0.012, 0);
        m.boite(xa, xb, 0.0, 0.03, -EN - 0.012, -EN, 0);
      });
      // nervures sous la tôle
      for (let i = -2; i <= 2; i++) m.boite(i * W2 * 0.4 - 0.012, i * W2 * 0.4 + 0.012, -e - 0.025, -e, -D2 * 0.95, D2 * 0.95, 0);
      m.tube([[0, 0.01, -D2 - 0.05], [0, 0.01, D2 + 0.05]], 0.016, 1, 8);              // l'axe
      m.tube([[0, -e, 0], [0, -p.dq + 0.06, 0]], 0.014, 0, 6);                            // la tige de la quille
      // le lest : une poire tournée, gorge et pointe
      { const q = (0.075 + 0.01 * PLATEAUX.indexOf(p)) / 0.075; m.bague(0, -p.dq, 0, [[0.115, 0.014, 0], [0.105, 0.03, 1], [0.092, 0.03, 1], [0.084, 0.02, 0], [0.066, 0.036, 0.4], [0.035, 0.062, 1], [0, 0.074, 1], [-0.035, 0.066, 1], [-0.065, 0.044, 0.8], [-0.088, 0.02, 0.5], [-0.12, 0.001, 1]].map((v) => [v[0] * q, v[1] * q, v[2]]), 3, 22); }
      const a = new Maille(), pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI; pts.push([0, Math.sin(t) * p.anse, -Math.cos(t) * (D2 + 0.05)]); }
      a.tube(pts, 0.018, 0, 8);
      a.sphere([0, p.anse + 0.02, 0], 0.03, 1);
      return { tole: charger(m), anse: charger(a) };
    });
    // le maillon : un anneau étiré (deux demi-cercles et deux droites), axe le long de y
    const maillon = (() => {
      const m = new Maille(), Lm = 0.022, Rm = 0.02, r = 0.006, N = 20, Mm = 6;
      const chemin = (u) => {   // u ∈ [0, 1) le long de l'anneau : position et tangente dans le plan (x, y)
        const per = 2 * Math.PI * Rm + 4 * Lm, s = u * per;
        if (s < 2 * Lm) return [[Rm, -Lm + s], [0, 1]];
        if (s < 2 * Lm + Math.PI * Rm) { const a = (s - 2 * Lm) / Rm; return [[Rm * Math.cos(a), Lm + Rm * Math.sin(a)], [-Math.sin(a), Math.cos(a)]]; }
        if (s < 4 * Lm + Math.PI * Rm) { const t = s - 2 * Lm - Math.PI * Rm; return [[-Rm, Lm - t], [0, -1]]; }
        const a = Math.PI + (s - 4 * Lm - Math.PI * Rm) / Rm; return [[Rm * Math.cos(a), -Lm + Rm * Math.sin(a)], [-Math.sin(a), Math.cos(a)]];
      };
      const pt = (i, j) => {
        const [c, t] = chemin(i / N), a = j / Mm * Math.PI * 2;
        const nx = t[1], ny = -t[0];   // normale dans le plan, vers l'extérieur
        const n = [nx * Math.cos(a), ny * Math.cos(a), Math.sin(a)];
        return [[c[0] + n[0] * r, c[1] + n[1] * r, n[2] * r], n];
      };
      for (let i = 0; i < N; i++) for (let j = 0; j < Mm; j++) { const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1); m.tri(a[0], b[0], c[0], a[1], b[1], c[1], 1); m.tri(a[0], c[0], d[0], a[1], c[1], d[1], 1); }
      return m;
    })();
    const gMail = charger(maillon);
    const MAXM = 160, instM = new Float32Array(MAXM * 8), bufM = gl.createBuffer();
    gl.bindVertexArray(gMail.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufM); gl.bufferData(gl.ARRAY_BUFFER, instM.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(3, 1);
    gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(4, 1);
    gl.bindVertexArray(null);
    // le maillage du sable d'un plateau : (NXp-2) × (NZp-2) sommets, partagé par les cinq
    const nx = NXp - 2, nz = NZp - 2, nIdx = (nx - 1) * (nz - 1) * 6;
    const vaoPl = gl.createVertexArray(); gl.bindVertexArray(vaoPl);
    const idx = new Uint32Array(nIdx); let k = 0;
    for (let z = 0; z < nz - 1; z++) for (let x = 0; x < nx - 1; x++) { const a = z * nx + x, b = a + 1, c = a + nx, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const vaoV = gl.createVertexArray();
    // les grains
    const vaoG = gl.createVertexArray(); gl.bindVertexArray(vaoG);
    const vbG = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbG); gl.bufferData(gl.ARRAY_BUFFER, 16000 * 48, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null);

    /* ═════════ les textures ═════════ */
    const H_ = NZp * NP;
    const FL = X.lineaire ? gl.LINEAR : gl.NEAREST;
    const tH = [X.tex(NXp, H_, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST), X.tex(NXp, H_, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST)];
    const tA = X.tex(NXp, H_, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), tB = X.tex(NXp, H_, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    const tBas = X.tex(BW, BH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
    const tProf = X.tex(BW, 1, gl.R32F, gl.RED, gl.FLOAT, gl.NEAREST);
    void FL;
    let courant = 0, aRecu = false, nG = 0;
    const poses0 = new Float32Array(NP * 16), poses1 = new Float32Array(NP * 16);
    function champ(img) {
      courant ^= 1;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.bindTexture(gl.TEXTURE_2D, tH[courant]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NXp, H_, gl.RED, gl.FLOAT, img.hp);
      if (!aRecu) { gl.bindTexture(gl.TEXTURE_2D, tH[courant ^ 1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NXp, H_, gl.RED, gl.FLOAT, img.hp); }
      gl.bindTexture(gl.TEXTURE_2D, tA); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NXp, H_, gl.RGBA, gl.UNSIGNED_BYTE, img.ap);
      gl.bindTexture(gl.TEXTURE_2D, tB); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NXp, H_, gl.RGBA, gl.UNSIGNED_BYTE, img.bp);
      gl.bindTexture(gl.TEXTURE_2D, tBas); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BW, BH, gl.RGBA, gl.UNSIGNED_BYTE, img.bassin);
      gl.bindTexture(gl.TEXTURE_2D, tProf); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BW, 1, gl.RED, gl.FLOAT, img.profil);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbG); gl.bufferSubData(gl.ARRAY_BUFFER, 0, img.g, 0, img.ng * 12);
      nG = img.ng;
      if (aRecu) poses0.set(poses1); else poses0.set(img.poses);
      poses1.set(img.poses);
      aRecu = true;
    }

    /* ═════════ les poses du moment (entre les deux dernières images) ═════════ */
    const pose = new Float32Array(NP * 16);
    function poses(mix) {
      for (let i = 0; i < NP * 16; i++) pose[i] = poses0[i] + (poses1[i] - poses0[i]) * mix;
      return pose;
    }
    const uPlA = new Float32Array(NP * 4), uPlB = new Float32Array(NP * 4);
    function uniformesPlateaux(Pr) {
      if (Pr.u.uPlA) gl.uniform4fv(Pr.u.uPlA, uPlA);
      if (Pr.u.uPlB) gl.uniform4fv(Pr.u.uPlB, uPlB);
    }
    // les maillons de chaque chaîne, du crochet du bras au sommet de l'anse ; ils frémissent quand la chaîne se tend
    function chaines(t) {
      let n = 0;
      for (let k = 0; k < NP; k++) {
        const p = PLATEAUX[k], o = k * 16;
        const ax = p.x, ay = p.bras - 0.06, az = 0;
        const bx = pose[o], by = pose[o + 1] + p.anse + 0.035, bz = pose[o + 2];
        const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
        const nM = Math.max(2, Math.round(L / 0.06)), fr = pose[o + 5];
        const ux = dx / L, uy = dy / L, uz = dz / L;
        for (let i = 0; i < nM && n < MAXM; i++) {
          const s = (i + 0.5) / nM;
          const amp = 0.012 * fr * Math.sin(Math.PI * s), ph = t * (19 + k * 2.3);
          const ox = amp * Math.sin(ph + s * 2.1), oz = amp * Math.cos(ph * 1.31 + s * 3.3) * 0.7;
          const q = n * 8;
          instM[q] = ax + dx * s + ox; instM[q + 1] = ay + dy * s; instM[q + 2] = az + dz * s + oz; instM[q + 3] = (i % 2) * Math.PI / 2 + k * 0.4 + 0.15 * Math.sin(i * 1.7);
          instM[q + 4] = ux + amp * 2 * Math.cos(ph + s * 2.1); instM[q + 5] = uy; instM[q + 6] = uz; instM[q + 7] = L / nM / 0.06;
          n++;
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, bufM); gl.bufferSubData(gl.ARRAY_BUFFER, 0, instM, 0, n * 8);
      return n;
    }

    const lier = (unite, t) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); };
    const modele = new Float32Array(16);
    function matrice(px, py, pz, th) {
      const c = Math.cos(th), s = Math.sin(th);
      modele.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, px, py, pz, 1]);
      return modele;
    }
    const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

    /* ═════════ dessiner la scène (dans l'image HDR déjà liée, profondeur active) ═════════ */
    function dessiner(s) {
      if (!aRecu) return;
      const ps = poses(s.mix);
      for (let k = 0; k < NP; k++) {
        const o = k * 16, p = PLATEAUX[k];
        uPlA[k * 4] = ps[o]; uPlA[k * 4 + 1] = ps[o + 1]; uPlA[k * 4 + 2] = ps[o + 2]; uPlA[k * 4 + 3] = ps[o + 3];
        uPlB[k * 4] = p.W / 2; uPlB[k * 4 + 1] = p.D / 2; uPlB[k * 4 + 2] = ps[o + 6]; uPlB[k * 4 + 3] = ps[o + 5];
      }
      // le métal
      let Pr = P.met; gl.useProgram(Pr.p); X.uScene(Pr, s); uniformesPlateaux(Pr);
      gl.uniform1i(Pr.u.uInst, 0); gl.uniform1i(Pr.u.uSauf, -1);
      gl.uniformMatrix4fv(Pr.u.uModele, false, ID);
      gl.bindVertexArray(gFixe.vao); gl.drawArrays(gl.TRIANGLES, 0, gFixe.n);
      for (let k = 0; k < NP; k++) {
        const o = k * 16;
        gl.uniform1i(Pr.u.uSauf, k);
        gl.uniformMatrix4fv(Pr.u.uModele, false, matrice(ps[o], ps[o + 1], ps[o + 2], ps[o + 3]));
        gl.bindVertexArray(gPl[k].tole.vao); gl.drawArrays(gl.TRIANGLES, 0, gPl[k].tole.n);
        gl.uniform1i(Pr.u.uSauf, -1);
        gl.uniformMatrix4fv(Pr.u.uModele, false, matrice(ps[o], ps[o + 1], ps[o + 2], 0));
        gl.bindVertexArray(gPl[k].anse.vao); gl.drawArrays(gl.TRIANGLES, 0, gPl[k].anse.n);
      }
      const nM = chaines(s.t);
      gl.uniform1i(Pr.u.uInst, 1); gl.uniform1i(Pr.u.uSauf, -1);
      gl.bindVertexArray(gMail.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, gMail.n, nM);
      // le sable des plateaux
      Pr = P.sable; gl.useProgram(Pr.p); X.uScene(Pr, s); uniformesPlateaux(Pr);
      lier(0, tH[courant ^ 1]); lier(1, tH[courant]); lier(2, tA); lier(3, tB);
      gl.uniform1i(Pr.u.uH0, 0); gl.uniform1i(Pr.u.uH1, 1); gl.uniform1i(Pr.u.uA, 2); gl.uniform1i(Pr.u.uB, 3);
      gl.uniform1f(Pr.u.uMix, s.mix); gl.uniform4fv(Pr.u.uCurseur, s.curseurPl || [0, 0, 0.3, 0]); gl.uniform3fv(Pr.u.uCurCol, s.curCol); gl.uniform1i(Pr.u.uCurK, s.curK === undefined ? -1 : s.curK);
      gl.uniform1f(Pr.u.uEclats, s.eclats);
      X.lierBruit(Pr);
      gl.bindVertexArray(vaoPl);
      for (let k = 0; k < NP; k++) {
        const o = k * 16;
        gl.uniform1i(Pr.u.uK, k); gl.uniform1f(Pr.u.uDx, PLATEAUX[k].dx);
        gl.uniform4f(Pr.u.uPose, ps[o], ps[o + 1], ps[o + 2], ps[o + 3]);
        gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_INT, 0);
      }
      // la vitrine : la surface du sable, puis la coupe sur la vitre
      Pr = P.des; gl.useProgram(Pr.p); X.uScene(Pr, s); uniformesPlateaux(Pr);
      lier(0, tProf); lier(1, tBas); gl.uniform1i(Pr.u.uProf, 0); gl.uniform1i(Pr.u.uBas, 1);
      gl.uniform4f(Pr.u.uRect, x0, y0, x1, y1); gl.uniform2f(Pr.u.uZs, -zf + 0.01, zf - 0.004); gl.uniform2f(Pr.u.uNb, BW, BH);
      X.lierBruit(Pr);
      gl.bindVertexArray(vaoV); gl.drawArrays(gl.TRIANGLE_STRIP, 0, BW * 2);
      Pr = P.bas; gl.useProgram(Pr.p); X.uScene(Pr, s); uniformesPlateaux(Pr);
      lier(0, tBas); gl.uniform1i(Pr.u.uBas, 0); gl.uniform2f(Pr.u.uNb, BW, BH);
      gl.uniform4f(Pr.u.uRect, x0, y0, x1, y0 + BH * BASSIN.c); gl.uniform1f(Pr.u.uZ, zf);
      X.lierBruit(Pr);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    // les grains et le verre, après le ciel (profondeur lue, non écrite)
    function dessinerGrains(s) {
      if (!aRecu || nG === 0) return;
      const Pr = P.grain; gl.useProgram(Pr.p); X.uScene(Pr, s); uniformesPlateaux(Pr);
      gl.uniform2f(Pr.u.uRes, s.W, s.H); gl.uniform1f(Pr.u.uTau, s.tau); gl.uniform1f(Pr.u.uFocus, s.focus); gl.uniform1f(Pr.u.uDof, s.dofGrain * s.H / 800);
      gl.uniform1f(Pr.u.uExpo, 1 / 75); gl.uniform1f(Pr.u.uPx, s.px);
      gl.bindVertexArray(vaoG); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, nG);
    }
    function dessinerVerre(s) {
      const Pr = P.verre; gl.useProgram(Pr.p); X.uScene(Pr, s);
      X.lierBruit(Pr);
      gl.uniform4f(Pr.u.uRect, x0, y0, x1, y1 + 0.02); gl.uniform1f(Pr.u.uZ, zf + 0.008);
      gl.bindVertexArray(vaoV); gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    return {
      champ, dessiner, dessinerGrains, dessinerVerre, uniformesPlateaux, poses,
      oublier() { aRecu = false; nG = 0; },
      get recu() { return aRecu; },
    };
  }
  window.SABLE_SUSPENDU_RENDU = { creer };
})();

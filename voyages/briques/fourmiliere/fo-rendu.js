/* Fourmilière (Voyages) — rendu WebGL 2 et instance du moteur (FOU.creer, contrat en tête de fo-outils.js).
   Une seule lumière pour tout : le sol (photo raccordable + relief tiré de sa luminance + calque d'usure : sentiers
   battus, monticules de déblais éclairés, sol mouillé qui brille, entrées en cratère), le décor tiré des planches
   (ombres portées décalées et floues selon la hauteur), les fourmis cuites en atlas (albédo + normales : reflet de
   cuticule, contre-jour, jabot qui luit, traceur qui brille), les visiteurs, la pluie, les lucioles.
   Trois ambiances : jour doré (lumière rasante, ombres de nuages, taches de soleil sous les tropiques), nuit des
   phéromones (clair de lune, pistes en lueur douce), néon (sol noir, reliefs en filets bleus, pistes vives,
   silhouettes cernées de lumière, halo). Post-traitement : lueur, profondeur de champ macro, vignettage, grain.
   Vues : terrain, dessus (même caméra), coupe (fo-coupe.js), duo (les deux, séparation déplaçable).
   Repli Canvas 2D simplifié si WebGL 2 manque.
   Dépend de : tous les fichiers fo-* du moteur. */
(function (FOU) {
  'use strict';
  const O = FOU.outils, GLU = FOU.gl, K = FOU.colonie;
  const { TAU, clamp, lerp, lisse, angleDiff } = O;
  const DT = 1 / 30;

  // ---------- Nuanceurs ----------
  const VS_SPRITE = `#version 300 es
precision highp float;
layout(location=0) in vec4 iA;   // x, y, angle, largeur (négative = retournée)
layout(location=1) in vec4 iUV;  // u0, v0, du, dv
layout(location=2) in vec4 iT;   // paramètres (selon le mode)
layout(location=3) in vec4 iB;   // mode, hauteur, aspect, extra
uniform vec3 uCam;   // x, y, échelle (px de la cible par mm)
uniform vec2 uRes;
uniform vec2 uOmbre; // décalage d'ombre par mm de hauteur
uniform float uGros;  // agrandissement (décor vu de loin)
out vec2 vUv; out vec2 vC; out vec4 vT; out vec4 vB; out vec2 vRot; out float vFl; out vec2 vW;
void main(){
  int id = gl_VertexID; vec2 c = vec2(float(id & 1), float(id >> 1)) - 0.5;
  float t = iA.w; float fl = t < 0.0 ? -1.0 : 1.0; t = abs(t) * uGros;
  vec2 loc = c * vec2(t, t * iB.z);
  float ca = cos(iA.z), sa = sin(iA.z);
  vec2 w = iA.xy + vec2(loc.x*ca - loc.y*sa, loc.x*sa + loc.y*ca);
  int mode = int(iB.x + 0.5);
  if (mode == 2) w += uOmbre * iB.y;
  vec2 s = (w - uCam.xy) * uCam.z;
  gl_Position = vec4(s.x / uRes.x * 2.0, -s.y / uRes.y * 2.0, 0.0, 1.0);
  vec2 cu = vec2(c.x * fl, c.y) + 0.5;
  vUv = iUV.xy + cu * iUV.zw; vC = c; vT = iT; vB = iB; vRot = vec2(ca, sa); vFl = fl; vW = w;
}`;
  const FS_SPRITE = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vC; in vec4 vT; in vec4 vB; in vec2 vRot; in float vFl; in vec2 vW;
uniform sampler2D uTex; uniform sampler2D uNrm;
uniform vec3 uL; uniform vec3 uSoleil; uniform vec3 uAmb; uniform float uNeon; uniform float uNuit; uniform float uTemps; uniform float uPluie;
out vec4 o;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  int mode = int(vB.x + 0.5);
  if (mode == 2) { float a = texture(uTex, vUv, vB.w).a; o = vec4(0.0, 0.0, 0.0, a * vT.a); return; }
  if (mode == 3) { float d = length(vC) * 2.0; float a = exp(-d*d*3.2) * (1.0 - smoothstep(0.85, 1.0, d)); o = vec4(vT.rgb * a * vT.a, 0.0); return; }
  if (mode == 7) { float d = length(vC * vec2(1.0, 2.4)) * 2.0; float a = (1.0 - smoothstep(0.55, 1.0, d)) * vT.a; o = vec4(vT.rgb * a, a); return; }
  if (mode == 6) { float a = (1.0 - abs(vC.x * 2.0)) * smoothstep(-0.5, 0.5, vC.y) * vT.a; o = vec4(vT.rgb * a, a * 0.3); return; }
  if (mode == 5) { // flaque : reflet du ciel, bord humide, ronds de pluie
    float d = length(vC) * 2.0; float n = h21(floor(vW * 0.7)) * 0.08;
    float bord = 1.0 - smoothstep(0.78 - n, 1.0, d);
    if (bord <= 0.0) discard;
    vec3 ciel = mix(vec3(0.42, 0.48, 0.58), vec3(0.95, 0.78, 0.55), (1.0 - uNuit) * 0.55) * (1.0 - uNuit * 0.8);
    float f = pow(abs(1.0 - clamp(vC.y + 0.5, 0.0, 1.0)), 2.0);
    vec3 c = mix(vec3(0.04, 0.035, 0.03), ciel, 0.35 + 0.4 * f);
    float r = 0.0; for (int k = 0; k < 3; k++) { vec2 p = vec2(h21(vec2(float(k), floor(uTemps*0.8+float(k)*0.33))), h21(vec2(floor(uTemps*0.8+float(k)*0.33), float(k)+3.0))) - 0.5; float dd = length(vC - p*0.7) * 14.0; float ph = fract(uTemps*0.8 + float(k)*0.33); r += sin(dd - ph * 22.0) * exp(-dd * 0.3) * (1.0 - ph) * step(dd, ph * 22.0); }
    c += vec3(0.3) * r * uPluie;
    c += uSoleil * pow(max(0.0, 1.0 - length(vC - vec2(-0.18, -0.2)) * 3.0), 6.0) * 1.5;
    if (uNeon > 0.5) c = vec3(0.02, 0.05, 0.1) + vec3(0.1, 0.5, 0.9) * (1.0 - smoothstep(0.7, 0.95, d)) * 0.08 + vec3(0.2, 0.7, 1.0) * smoothstep(0.85, 0.97, d) * (1.0 - smoothstep(0.97, 1.0, d));
    o = vec4(c, 0.92) * bord * vT.a; return;
  }
  vec4 al = texture(uTex, vUv);
  if (al.a < 0.004) discard;
  if (mode == 0) { // photo (décor, nourriture, visiteur, charge)
    vec3 lum = uAmb * 0.5 + uSoleil * 0.6;
    vec3 c = al.rgb * vT.rgb * lum;
    if (uNeon > 0.5) {
      float e = clamp(length(vec2(dFdx(al.a), dFdy(al.a))) * 2.2, 0.0, 1.0);
      float l = dot(al.rgb, vec3(0.3, 0.5, 0.2));
      c = al.rgb * 0.02 + vec3(0.12, 0.55, 1.0) * e * 1.2 * vB.w * vB.w + vec3(0.1, 0.3, 0.6) * l * 0.04 * vB.w;
    }
    o = vec4(c, al.a) * vT.a; return;
  }
  // fourmi éclairée (1) ou néon (4)
  vec4 nm = texture(uNrm, vUv);
  vec2 nxy = nm.xy * 2.0 - 1.0; nxy.x *= vFl;
  vec2 r = vec2(nxy.x*vRot.x - nxy.y*vRot.y, nxy.x*vRot.y + nxy.y*vRot.x);
  vec3 N = normalize(vec3(r, sqrt(max(0.0, 1.0 - dot(nxy, nxy)))));
  float gas = smoothstep(0.78, 0.97, nm.a);
  float e = vB.w; float jb = mod(e, 256.0) / 255.0; float tr = floor(e / 256.0) / 255.0;
  float rim = pow(1.0 - N.z, 2.2);
  if (mode == 4) {
    vec3 col = vT.rgb;
    vec3 c = al.rgb * 0.05 + col * (rim * 2.4 + 0.18) * al.a + col * 0.6 * smoothstep(0.0, 0.5, 1.0 - al.a) * al.a;
    c += vec3(1.0, 0.75, 0.3) * jb * gas * al.a * 0.9 + vec3(1.0, 0.5, 0.1) * tr * gas * al.a * 2.0;
    o = vec4(c, al.a) * vT.a; return;
  }
  float lustre = vT.x;
  vec3 L = normalize(uL);
  float wrapd = clamp((dot(N, L) + 0.3) / 1.3, 0.0, 1.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float nh = max(dot(N, H), 0.0);
  float ao = mix(0.45, 1.0, smoothstep(0.0, 0.55, nm.b));
  // cuticule : un vernis (diélectrique), pas un métal : reflet large et doux, petit point net et faible, teinté chaud ;
  // reflet du ciel sur les bords (Fresnel) ; d'après l'araignée d'Arachnofolies (lustre doux, contre-jour ambré)
  float sheen = pow(nh, mix(10.0, 24.0, lustre)) * (0.04 + 0.12 * lustre);
  float point = pow(nh, mix(40.0, 110.0, lustre)) * (0.04 + 0.3 * lustre);
  float fres = pow(abs(1.0 - N.z), 4.0);
  vec3 c = al.rgb * (uAmb * ao * 0.62 * (0.55 + 0.45 * N.z) + uSoleil * wrapd * 0.8);
  c += uSoleil * mix(vec3(1.0, 0.9, 0.76), al.rgb * 4.0 + 0.3, 0.25) * (sheen + point) * ao * al.a * (0.7 + 0.3 * gas);
  c += uAmb * fres * (0.05 + 0.07 * lustre) * al.a;
  // contre-jour : le bord tourné à l'opposé du soleil laisse passer une lumière ambrée (chitine mince : pattes,
  // antennes, pétiole, bord du gastre) ; côté soleil, un liseré chaud et fin
  vec2 nW = normalize(r + 1e-4), lW = normalize(L.xy + 1e-4);
  float dos = clamp(-dot(nW, lW), 0.0, 1.0), face = clamp(dot(nW, lW), 0.0, 1.0);
  float mince = 1.0 - smoothstep(0.12, 0.6, nm.b);
  float trans = pow(1.0 - N.z, 1.5) * dos * (0.3 + 0.7 * mince);
  vec3 ambre = vec3(0.6, 0.27, 0.08) + al.rgb * 1.5;
  c += uSoleil * ambre * trans * 0.42 * al.a;
  c += uSoleil * vec3(1.0, 0.84, 0.6) * pow(1.0 - N.z, 3.0) * face * 0.1 * al.a;
  // jabot plein : le gastre devient ambré, translucide (lumière qui traverse)
  vec3 miel = vec3(0.62, 0.36, 0.09);
  c = mix(c, c + miel * jb * (0.25 + 0.75 * wrapd) * al.a * 0.5 + uSoleil * miel * jb * pow(max(0.0, -dot(N.xy, L.xy)), 2.0) * 0.4 * al.a, gas);
  c += vec3(1.0, 0.52, 0.14) * tr * gas * al.a * (1.2 + 0.4 * sin(uTemps * 3.0));
  o = vec4(c, al.a) * vT.y;
}`;

  const FS_SOL = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec2 uRes; uniform vec4 uVp; uniform vec3 uCam; uniform vec2 uTerrain;
uniform sampler2D uSol1; uniform sampler2D uSol2; uniform sampler2D uUsure; uniform sampler2D uPhA; uniform sampler2D uPhB; uniform sampler2D uMasque;
uniform float uEchelle; uniform float uEchelle2; uniform vec3 uL; uniform vec3 uSoleil; uniform vec3 uAmb;
uniform float uNuit; uniform float uNeon; uniform float uChimie; uniform float uPluie; uniform float uTemps; uniform float uPont; uniform float uMelange; uniform float uTaches; uniform float uNuages;
uniform vec3 uCol[6]; uniform vec3 uColN[6]; uniform int uNCol;
uniform sampler2D uFond; uniform float uFondOk; uniform vec2 uOmbreS;
uniform vec4 uEntrees[24]; uniform int uNE;
uniform sampler2D uRelief; uniform vec4 uReliefT; uniform float uReliefCell;   // relief : hauteur (mm), écart à la moyenne
out vec4 o;
${GLU.GLSL_BRUIT}
float lum(vec3 c){ return dot(c, vec3(0.3, 0.55, 0.15)); }
vec2 rel(vec2 w){ vec2 uv = (w / uReliefT.xy) * (uReliefT.zw - 1.0) / uReliefT.zw + 0.5 / uReliefT.zw; return texture(uRelief, uv).rg; }
void main(){
  vec2 px = gl_FragCoord.xy - uVp.xy; px.y = uVp.w - px.y;
  vec2 w = uCam.xy + (px - uVp.zw * 0.5) / uCam.z;
  float pxmm = 1.0 / uCam.z;  // mm par pixel
  // deux échelles et une rotation pour casser la répétition
  vec2 t1 = w / uEchelle;
  vec2 t2 = mat2(0.8, -0.6, 0.6, 0.8) * w / (uEchelle * 1.73) + vec2(0.37, 0.71);
  float loin = clamp(1.6 - uCam.z * 0.9, 0.0, 1.5);   // de loin, le sol se lisse : les fourmis ressortent
  vec3 a1 = texture(uSol1, t1, loin).rgb, a2 = texture(uSol1, t2, loin).rgb;
  float mel = smoothstep(0.3, 0.7, fbm3(w / 95.0 + 5.0));
  vec3 alb = mix(a1, a2, mel * 0.55);
  float p2 = smoothstep(0.44, 0.72, fbm(w / 320.0 + 11.0)) * uMelange * 0.85;
  if (p2 > 0.001) { vec3 b = mix(texture(uSol2, w / uEchelle2 + 0.5).rgb, texture(uSol2, t2 * 1.1).rgb, 0.3); alb = mix(alb, b, p2); }
  float macro = fbm3(w / 260.0), macro2 = fbm3(w / 900.0 + 3.0);
  alb *= (0.8 + 0.4 * macro) * (0.86 + 0.28 * macro2);
  // grain à deux échelles plus fines (×6,1 puis ×31), tournées pour ne jamais s'aligner sur la photo de base ; leur
  // relief est lu dans la direction du soleil (estampage en lumière rasante) : les grains s'éclairent d'un côté
  float mag = uCam.z * uEchelle / 1024.0;                // pixels d'écran par texel de la photo de base
  float fd1 = smoothstep(0.8, 2.4, mag), fd2 = smoothstep(0.8, 2.4, mag / 6.1);
  float relD = 0.0;
  vec2 dirS = normalize(uL.xy + 1e-5);
  if (fd1 > 0.001) {
    mat2 m1 = mat2(0.6, 0.8, -0.8, 0.6); float e1 = uEchelle / 6.1;
    vec2 td1 = m1 * w / e1 + vec2(0.21, 0.63);
    float moy1 = max(0.04, lum(texture(uSol1, td1, 4.0).rgb));
    float d1 = lum(texture(uSol1, td1).rgb) / moy1, d1s = lum(texture(uSol1, td1 + m1 * dirS * (0.9 / 1024.0) * 2.0).rgb) / moy1;
    alb *= mix(1.0, clamp(d1, 0.6, 1.45), fd1 * 0.55);
    relD += clamp(d1 - d1s, -0.5, 0.5) * fd1;
    if (fd2 > 0.001) {
      mat2 m2 = mat2(-0.28, 0.96, -0.96, -0.28); float e2 = uEchelle / 31.0;
      vec2 td2 = m2 * w / e2 + vec2(0.53, 0.17);
      float moy2 = max(0.04, lum(texture(uSol1, td2, 4.0).rgb));
      float d2 = lum(texture(uSol1, td2).rgb) / moy2, d2s = lum(texture(uSol1, td2 + m2 * dirS * (0.9 / 1024.0) * 2.0).rgb) / moy2;
      alb *= mix(1.0, clamp(d2, 0.65, 1.4), fd2 * 0.45);
      relD += clamp(d2 - d2s, -0.5, 0.5) * fd2 * 0.8;
    }
  }
  // relief tiré de la luminance (estompé quand on s'éloigne)
  float eps = max(1.0 / 1024.0, pxmm / uEchelle);
  float hx = lum(texture(uSol1, t1 + vec2(eps, 0.0)).rgb) - lum(texture(uSol1, t1 - vec2(eps, 0.0)).rgb);
  float hy = lum(texture(uSol1, t1 + vec2(0.0, eps)).rgb) - lum(texture(uSol1, t1 - vec2(0.0, eps)).rgb);
  float kr = 1.3 * clamp(1.4 / (pxmm * 8.0 + 0.4), 0.15, 1.0);
  vec3 n = normalize(vec3(-hx * kr, -hy * kr, 1.0));
  // calque d'usure : sentiers (R), déblais (G), humide (B), dépôts (A)
  vec2 uu = w / uTerrain;
  vec4 us = texture(uUsure, uu);
  vec2 du = 2.5 / vec2(textureSize(uUsure, 0));
  float ux1 = texture(uUsure, uu + vec2(du.x, 0.0)).g, ux0 = texture(uUsure, uu - vec2(du.x, 0.0)).g;
  float uy1 = texture(uUsure, uu + vec2(0.0, du.y)).g, uy0 = texture(uUsure, uu - vec2(0.0, du.y)).g;
  float gx = ux1 - ux0, gy = uy1 - uy0;
  float gm = (ux1 + ux0 + uy1 + uy0 + us.g * 2.0) / 6.0;
  float deb = smoothstep(0.03, 0.55, gm);
  float grains = deb > 0.0 ? vbruit(w * 1.7) * 0.6 + vbruit(w * 4.1) * 0.4 : 0.0;   // le grain des déblais, là où il y en a
  vec3 coulDeb = (alb * 1.04 + vec3(0.012, 0.008, 0.002)) * (0.78 + 0.44 * grains);
  alb = mix(alb, coulDeb, deb * 0.6);
  n = normalize(n + vec3(-gx * 1.3, -gy * 1.3, 0.0) + (deb > 0.0 ? vec3((vbruit(w * 2.3) - 0.5), (vbruit(w * 2.3 + 7.0) - 0.5), 0.0) * deb * 0.7 : vec3(0.0)));
  float sent = smoothstep(0.08, 0.7, us.r);
  vec3 lisseA = texture(uSol1, t1, 3.5).rgb * (0.84 + 0.32 * macro);
  alb = mix(alb, lisseA * 0.8, sent * 0.55);
  n = normalize(mix(n, vec3(0.0, 0.0, 1.0), sent * 0.6));
  float hum = clamp(us.b * 1.4 + uPluie * 0.5, 0.0, 1.0);
  alb *= 1.0 - hum * 0.38;
  alb *= 1.0 - smoothstep(0.1, 0.8, us.a) * 0.45;
  // le pont : un carton épais posé au-dessus du bassin du décor ; ombre portée sur l'eau, tranche visible
  float eauPont = 0.0;
  if (uPont > 0.5) {
    float m = texture(uMasque, uu).r;
    float carton = 1.0 - smoothstep(0.4, 0.6, m);
    vec2 tP = uOmbreS * 7.0 / uTerrain;                       // le carton est à 7 mm au-dessus de l'eau
    float mO = texture(uMasque, uu - tP, 1.5).r;
    float ombreC = (1.0 - smoothstep(0.3, 0.75, mO)) * (1.0 - carton);
    float mT = texture(uMasque, uu - vec2(0.0, 2.6) / uTerrain).r;   // la tranche : 2,6 mm vers le bas de l'écran
    float tranche = (1.0 - smoothstep(0.4, 0.6, mT)) * (1.0 - carton);
    // bassin : la photo du décor (eau sombre, reflets du laboratoire), posée sur le monde ; sinon une eau dessinée
    vec3 eau = vec3(0.05, 0.07, 0.08) + vec3(0.1, 0.12, 0.13) * fbm3(w / 40.0 + uTemps * 0.02);
    // bassin : une seule zone d'eau de la photo du décor, agrandie et très adoucie (aucune répétition), plus un bruit doux et des reflets lents
    if (uFondOk > 0.5) { vec2 fu = clamp((w - uTerrain * 0.5) / (max(uTerrain.x, uTerrain.y) * 1.6) + 0.5, 0.0, 1.0); fu = vec2(0.36, 0.42) + fu * vec2(0.5, 0.36); eau = texture(uFond, fu, 4.0).rgb * vec3(0.6, 0.64, 0.66); }
    eau *= 0.9 + 0.16 * fbm3(w / 90.0 + vec2(uTemps * 0.01, 0.0));
    eau += vec3(0.05, 0.055, 0.06) * smoothstep(0.62, 0.85, fbm3(w / 55.0 + vec2(0.0, uTemps * 0.03))) * (1.0 - uNuit * 0.7);
    eau *= 1.0 - ombreC * 0.55;
    // carton : fibres, cannelures en long, légers creux, bord coupé plus clair
    float fibre = vbruit(w * vec2(4.0, 0.5)) * 0.5 + vbruit(w * 11.0) * 0.3 + vbruit(w * vec2(0.6, 7.0)) * 0.2;
    vec3 fib = vec3(0.74, 0.63, 0.46) * (0.88 + 0.2 * fibre);
    float bordC = smoothstep(0.15, 0.45, m) * carton;
    fib = mix(fib, vec3(0.86, 0.77, 0.6), bordC * 0.6);
    vec3 trancheC = vec3(0.5, 0.4, 0.28) * (0.8 + 0.3 * vbruit(vec2(w.x * 3.0, w.y * 0.3)));
    alb = mix(mix(eau, trancheC, tranche), fib, carton);
    n = carton > 0.5 ? normalize(vec3((vbruit(w * 5.0) - 0.5) * 0.18, (vbruit(w * 5.0 + 3.0) - 0.5) * 0.18, 1.0)) : vec3(0.0, 0.0, 1.0);
    hum = carton > 0.5 ? 0.0 : 0.7 * (1.0 - tranche);
    eauPont = (1.0 - carton) * (1.0 - tranche);
  }
  // entrées : cratère sombre, bord éclairé côté soleil
  float trou = 0.0, bordT = 0.0;
  for (int k = 0; k < 24; k++) {
    if (k >= uNE) break;
    vec4 en = uEntrees[k];
    vec2 d = w - en.xy;
    float r = en.z * (en.w > 0.5 ? 1.0 : 0.35);
    if (length(d) > r * 2.4 + en.z * 0.13) continue;   // hors de portée du cratère : ni creux ni bord
    float dl = length(d) + (vbruit(w * 1.3) - 0.5) * en.z * 0.25;
    float tt = 1.0 - smoothstep(r * 0.45, r, dl);
    trou = max(trou, tt);
    float b = smoothstep(r * 0.6, r, dl) * (1.0 - smoothstep(r, r * 2.4, dl));
    bordT += b * dot(normalize(d + 1e-4), -normalize(uL.xy));
  }
  vec3 L = normalize(uL);
  // relief de grande échelle (champ de hauteur de la scène) : normale, occlusion des creux, ombre douce portée
  // par une marche vers le soleil rasant (comme la passe relief de Sable) ; plus appuyé de loin, où il fait le paysage
  vec2 r0 = rel(w);
  float ce = uReliefCell;
  float rx = rel(w + vec2(ce, 0.0)).r - rel(w - vec2(ce, 0.0)).r, ry = rel(w + vec2(0.0, ce)).r - rel(w - vec2(0.0, ce)).r;
  float recul = clamp(loin, 0.0, 1.0);
  float kR = 1.3 + 1.7 * recul;
  vec2 pR = vec2(rx, ry) / (2.0 * ce) * kR;
  n = normalize(vec3(n.xy / n.z - pR, 1.0));
  float creux = clamp(r0.g / 4.0, -1.0, 1.0);             // < 0 : creux (humides, à l'abri) ; > 0 : bosses (sèches)
  alb *= mix(vec3(1.0), creux < 0.0 ? vec3(0.8, 0.78, 0.74) : vec3(1.09, 1.07, 1.02), abs(creux));
  // de loin, les creux gardent l'eau (terre sombre, verdie) et les crêtes sèchent (terre claire) : le paysage se lit
  if (uPont < 0.5) alb *= mix(vec3(1.0), creux < 0.0 ? vec3(0.74, 0.86, 0.62) : vec3(1.5, 1.36, 1.12), min(1.0, abs(creux) * 1.3) * recul * 0.75);
  float ombreR = 1.0;
  if (uPont < 0.5 && uNeon < 0.5) {
    vec2 dirL = normalize(L.xy + 1e-5); float penteL = L.z / max(0.05, length(L.xy));
    float pas = ce * 1.5;
    for (int k = 0; k < 9; k++) {
      float hp = rel(w + dirL * pas).r;
      ombreR = min(ombreR, clamp(0.5 + (penteL - (hp - r0.r) / pas) * 5.0 * kR, 0.0, 1.0));
      pas *= 1.5;
    }
    ombreR = smoothstep(0.0, 1.0, ombreR);
  }
  float aoR = clamp(1.0 + creux * 0.22, 0.72, 1.08);
  float sh = clamp(dot(n, L) / max(0.2, L.z), 0.0, 2.2);
  float ombre = mix(0.42, 1.0, ombreR);
  if (uNuages > 0.0) ombre *= 1.0 - uNuages * smoothstep(0.48, 0.72, fbm3(w / 620.0 + vec2(uTemps * 0.006, uTemps * 0.003)));
  if (uTaches > 0.0) { float tch = smoothstep(0.52, 0.6, fbm3(w / 48.0 + vec2(uTemps * 0.01, 0.0))); ombre *= mix(1.0 - uTaches * 0.55, 1.0 + uTaches * 0.35, tch); }
  vec3 c = alb * (uAmb * 0.45 * (0.7 + 0.3 * n.z) * aoR + uSoleil * 0.56 * mix(1.0, sh, 0.8) * ombre);
  c *= 1.0 + relD * 0.55 * ombre;   // grains en lumière rasante
  c += alb * uSoleil * vec3(0.32, 0.16, 0.07) * (1.0 - ombreR) * 0.22 * aoR;   // rebond chaud dans l'ombre (Sable)
  c *= 1.0 + bordT * 0.35;
  c = mix(c, c * 0.06 + vec3(0.006, 0.004, 0.003), trou);
  if (uPont > 0.5) c = mix(c, alb * (0.75 + 0.35 * (1.0 - uNuit)), eauPont);
  // sol mouillé : reflet du soleil
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  c += uSoleil * pow(max(dot(n, H), 0.0), 60.0) * hum * 0.9 * ombre;
  c += uSoleil * pow(max(dot(n, H), 0.0), 20.0) * sent * 0.06;
  // phéromones
  vec4 pa = texture(uPhA, uu), pb = texture(uPhB, uu);
  float piste[6]; piste[0] = pa.r; piste[1] = pa.g; piste[2] = pa.b; piste[3] = pb.r; piste[4] = pb.g; piste[5] = pb.b;
  float alarme = pa.a, odeurNid = pb.a;
  vec3 lueur = vec3(0.0); float tot = 0.0;
  float vis = mix(0.4, 1.0, clamp(loin, 0.0, 1.0));
  for (int k = 0; k < 6; k++) { if (k >= uNCol) break; float p = smoothstep(0.22, 0.95, piste[k]); lueur += uCol[k] * p * vis; tot += p; }
  float al = smoothstep(0.05, 0.6, alarme) * (0.7 + 0.3 * sin(uTemps * 6.0));
  if (uNeon > 0.5) {
    float rel = length(vec2(hx, hy)) * 6.0;
    vec3 base = vec3(0.004, 0.005, 0.011) + vec3(0.01, 0.035, 0.08) * smoothstep(0.1, 0.6, rel) * clamp(1.2 / (pxmm * 3.0 + 0.3), 0.3, 1.0);
    base += vec3(0.02, 0.05, 0.12) * deb * (0.4 + 0.6 * grains) * 0.5 + vec3(0.0, 0.02, 0.04) * sent;
    base = mix(base, vec3(0.0), trou);
    if (uPont > 0.5) { float m = texture(uMasque, uu).r; base = mix(base, vec3(0.03, 0.04, 0.08) + vec3(0.2, 0.5, 1.0) * 0.05, 1.0 - smoothstep(0.35, 0.65, m)); float bord = smoothstep(0.3, 0.5, m) * (1.0 - smoothstep(0.5, 0.7, m)); base += vec3(0.25, 0.7, 1.0) * bord * 0.6; }
    c = base + lueur * lueur * 0.5 + lueur * 0.38 + uColN[0] * smoothstep(0.05, 0.8, odeurNid) * 0.05 + vec3(1.0, 0.15, 0.25) * al * 0.5;
  } else if (uNuit > 0.5) {
    c = c * 0.95 + lueur * 0.32 * (0.8 + 0.2 * sin(uTemps * 0.7 + w.x * 0.02)) + vec3(1.0, 0.2, 0.25) * al * 0.35;
  } else if (uChimie < 0.5) {
    float fl = clamp(loin, 0.2, 1.0);
    c *= 1.0 - clamp(tot, 0.0, 1.0) * 0.14 * fl;
    c += (lueur * 0.5 + vec3(0.55, 0.42, 0.2) * clamp(tot, 0.0, 1.0)) * 0.11 * fl * (1.0 - uNuit);   // pistes en lueur douce   // de jour, les grandes pistes se devinent comme des sentes
  }
  if (uChimie > 0.5 && uNeon < 0.5 && uNuit < 0.5) {
    c = mix(c, c * 0.5 + lueur * 0.6, clamp(tot, 0.0, 0.85)) + uColN[0] * smoothstep(0.05, 0.8, odeurNid) * 0.06 + vec3(0.9, 0.15, 0.2) * al * 0.4;
  }
  // bord du terrain
  vec2 dd = min(w, uTerrain - w);
  float dans = uPont > 0.5 ? 1.0 : smoothstep(-2.0, 18.0, min(dd.x, dd.y));
  c *= mix(0.12, 1.0, dans);
  o = vec4(c, 1.0);
}`;

  const FS_FLOU = `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D uTex; uniform vec2 uDir; out vec4 o;
void main(){ vec2 d = uDir; vec4 s = texture(uTex, vUv) * 0.227027;
  s += (texture(uTex, vUv + d * 1.3846) + texture(uTex, vUv - d * 1.3846)) * 0.3162162;
  s += (texture(uTex, vUv + d * 3.2308) + texture(uTex, vUv - d * 3.2308)) * 0.0702703; o = s; }`;
  const FS_REDUIRE = `#version 300 es
precision highp float;
in vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
void main(){ o = 0.25 * (texture(uTex, vUv + uPx * vec2(-1.0, -1.0)) + texture(uTex, vUv + uPx * vec2(1.0, -1.0)) + texture(uTex, vUv + uPx * vec2(-1.0, 1.0)) + texture(uTex, vUv + uPx * vec2(1.0, 1.0))); }`;
  const FS_POST = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene; uniform sampler2D uB1; uniform sampler2D uB2;
uniform float uLueur; uniform float uSeuil; uniform float uFlou; uniform float uVignette; uniform vec3 uGain; uniform vec3 uLift; uniform float uTemps; uniform float uExpo; uniform vec4 uZoneFlou; uniform float uGrain;
out vec4 o;
${GLU.GLSL_TONS}
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
void main(){
  vec3 c = texture(uScene, vUv).rgb;
  vec3 b1 = texture(uB1, vUv).rgb, b2 = texture(uB2, vUv).rgb;
  // profondeur de champ macro : le haut et le bas de chaque vue s'adoucissent
  float zy = (vUv.y - uZoneFlou.x) / max(1e-3, uZoneFlou.y);
  float f = smoothstep(0.62, 1.0, abs(zy * 2.0 - 1.0)) * uFlou * step(0.0, zy) * step(zy, 1.0);
  c = mix(c, mix(b1, b2, 0.35), f);
  vec3 bl = max(b1 - uSeuil, 0.0) * 0.6 + max(b2 - uSeuil * 0.8, 0.0) * 1.0;
  c += bl * uLueur;
  c *= uExpo;
  vec2 v = vUv - 0.5; float vg = 1.0 - dot(v, v) * uVignette * 1.6;
  c *= vg;
  c = uLift + c * uGain;
  c = tons(c * 1.05);
  c += (h21(vUv * 913.0 + fract(uTemps)) - 0.5) * uGrain;
  o = vec4(c, 1.0);
}`;

  // ---------- Images : planches, sols, bouchons ----------
  const COUL_BOUCHON = { graines: ['#a07a48', '#5b4128', '#d8c49a'], litiere: ['#7a5432', '#a27b4c', '#4b3320'], mineral: ['#9b968e', '#d8d2c6', '#6e655a'],
    vegetation: ['#5d8a3a', '#3f6a2a', '#9cba5a'], couvain: ['#efe6cf', '#e6d4a8', '#c9a877'], petits: ['#6f9a42', '#2b2a26', '#c03a22'], grands: ['#2b2f2a', '#5a4a3a', '#7a6a50'],
    nourritures: ['#f0eee8', '#c58a2a', '#9a3020'], coupe: ['#6a4a2e', '#8a6a4a', '#3e2a1a'], jardin: ['#6aa040', '#e8e2d0', '#4a6a2a'] };
  const GRILLES = { graines: [5, 5], litiere: [5, 5], mineral: [5, 5], vegetation: [5, 6], couvain: [5, 4], petits: [5, 5], grands: [5, 4], nourritures: [5, 5], coupe: [5, 5], jardin: [5, 4] };
  function plancheBouchon(id) {
    const [c, r] = GRILLES[id] || [5, 5]; const cw = 128, chh = 128;
    const cv = document.createElement('canvas'); cv.width = c * cw; cv.height = r * chh; const g = cv.getContext('2d');
    const rng = O.mulberry32(id.length * 977); const cols = COUL_BOUCHON[id] || ['#777', '#999', '#555'];
    for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
      const x = i * cw + cw / 2, y = j * chh + chh / 2, k = j * c + i, col = cols[k % 3];
      g.save(); g.translate(x, y);
      const grd = g.createRadialGradient(-12, -14, 4, 0, 0, 50); grd.addColorStop(0, col); grd.addColorStop(1, '#000');
      g.fillStyle = grd; g.globalAlpha = 0.95;
      if (id === 'litiere' && k < 7) { g.fillRect(-55, -5, 110, 10); }
      else if (id === 'litiere' || id === 'vegetation' || id === 'jardin') { g.beginPath(); g.ellipse(0, 0, 50, 26, 0, 0, TAU); g.fill(); }
      else { g.beginPath(); for (let a = 0; a < TAU; a += 0.5) { const rr = 34 + rng() * 14; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.8); } g.fill(); }
      g.restore();
    }
    return { src: cv, grille: [c, r], objets: null };
  }
  function solBouchon(id) {
    const N = 512, cv = document.createElement('canvas'); cv.width = N; cv.height = N; const g = cv.getContext('2d');
    const im = g.createImageData(N, N), d = im.data;
    const base = { jardin: [92, 64, 42], prairie: [84, 78, 46], gravier: [170, 156, 132], tropical: [58, 40, 26] }[id] || [90, 70, 50];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      // bruit raccordable (périodique sur N)
      const f = (s, oc) => { let v = 0, a = 0.5, fr = s; for (let o = 0; o < oc; o++) { v += a * perio(x * fr / N, y * fr / N, fr, o + id.length * 5); a *= 0.5; fr *= 2; } return v; };
      const n = f(16, 4), gr = perio(x * 96 / N, y * 96 / N, 96, 9), fin = perio(x * 192 / N, y * 192 / N, 192, 2);
      let k = 0.78 + n * 0.35 + (gr - 0.5) * 0.35 + (fin - 0.5) * 0.25 + (gr > 0.86 ? 0.3 : 0);
      if (id === 'gravier' && perio(x * 40 / N, y * 40 / N, 40, 3) > 0.8) k += 0.35;
      if (id === 'tropical') { const fe = perio(x * 10 / N, y * 10 / N, 10, 4); if (fe > 0.66) k = k * 1.1 + 0.15 * (fe - 0.66) * 4; }
      const i = (y * N + x) * 4; d[i] = clamp(base[0] * k, 0, 255); d[i + 1] = clamp(base[1] * k, 0, 255); d[i + 2] = clamp(base[2] * k, 0, 255); d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return cv;
  }
  function perio(x, y, P, s) { // bruit de valeur périodique de période P
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const H = (a, b) => O.hash2(((a % P) + P) % P, ((b % P) + P) % P, s);
    return lerp(lerp(H(xi, yi), H(xi + 1, yi), u), lerp(H(xi, yi + 1), H(xi + 1, yi + 1), u), v);
  }

  // couleurs des colonies pour les phéromones (jour/nuit, néon)
  const COUL_PISTE = [[1.0, 0.62, 0.18], [0.35, 0.85, 1.0], [0.95, 0.35, 0.55], [0.6, 1.0, 0.35], [0.8, 0.5, 1.0], [1.0, 0.9, 0.3]];
  const COUL_NEON = [[1.0, 0.18, 0.75], [0.2, 0.95, 1.0], [1.0, 0.55, 0.12], [0.45, 1.0, 0.35], [0.7, 0.4, 1.0], [1.0, 0.95, 0.3]];
  const COUL_NUIT = [[0.95, 0.7, 0.3], [0.35, 0.9, 0.85], [0.95, 0.45, 0.6], [0.55, 0.95, 0.45], [0.7, 0.55, 1.0], [1.0, 0.9, 0.45]];

  // ============================================================================================================
  function creer(cont, opts) {
    opts = opts || {};
    const canvas = cont.canvas || cont, overlay = cont.overlay || null;
    const ev = new O.Emetteur();
    let gl = null;
    try { gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    const inst = { sur: (e, f) => ev.sur(e, f) };
    const S = {
      scene: opts.scene || 'jardin', vue: opts.vue || null, ambiance: opts.ambiance || 'jour', outil: 'regarder', graine: opts.graine,
      reglages: { vitesse: 1, pause: false, chimie: false, cycle: true, heure: 17.4, 'duree-jour': 12, evenements: true, taille: 1, population: 1, qualite: opts.qualite != null ? opts.qualite : 'auto', partage: 0.5, masquer: false, etiquettes: true, odeur: 1, branches: 'inegal', retard: false },
      qualite: FOU.niveauTenu != null ? FOU.niveauTenu : 2, acc: 0, tReel: 0, ips: 60, tempsImages: [], dernierStats: 0, pret: false, fondu: 0
    };
    if (opts.qualite != null && opts.qualite !== 'auto') S.qualite = +opts.qualite;
    let monde = null, api = null;
    const cam = { x: 0, y: 0, z: 2, cx: 0, cy: 0, cz: 2, anim: null, suivi: -1, fx: new O.OneEuro(1.2, 0.02), fy: new O.OneEuro(1.2, 0.02) };
    const camC = { x: 150, y: 150, z: 2, anim: null, fx: new O.OneEuro(1.2, 0.02), fy: new O.OneEuro(1.2, 0.02) };
    let W = 1, H = 1, dpr = 1, rs = 1;   // taille CSS, ratio, échelle de rendu
    const R = { gl, S };

    // ---------- Ressources GL ----------
    let progSprite, progSol, progFlou, progReduire, progPost, vaoVide;
    let texBlanc, atlas = null, atlasMacro = null, cibles = null;
    const planches = {}, sols = {};
    const lots = new Map();      // clé → Instances
    let texPhA, texPhB, texUsure, texMasque, phBufA, phBufB, masqueVersion = -1;
    let decorVersion = -1;

    function initGL() {
      if (GLU.amorcer) GLU.amorcer(gl);
      progSprite = GLU.programme(gl, VS_SPRITE, FS_SPRITE, 'sprite');
      progSol = GLU.programme(gl, GLU.VS_PLEIN, FS_SOL, 'sol');
      progFlou = GLU.programme(gl, GLU.VS_PLEIN, FS_FLOU, 'flou');
      progReduire = GLU.programme(gl, GLU.VS_PLEIN, FS_REDUIRE, 'reduire');
      progPost = GLU.programme(gl, GLU.VS_PLEIN, FS_POST, 'post');
      if (!progSprite || !progSol || !progPost) throw new Error('nuanceurs');
      vaoVide = gl.createVertexArray();
      texBlanc = GLU.texture(gl, 1, 1, { donnees: new Uint8Array([255, 255, 255, 255]) });
      R.progSprite = progSprite; R.vaoVide = vaoVide; R.texBlanc = texBlanc;
    }
    function lot(cle) { let l = lots.get(cle); if (!l) { l = new GLU.Instances(gl, 16, [4, 4, 4, 4], 256); lots.set(cle, l); } return l; }
    R.lot = lot; R.lots = lots;

    // Les photos sont décodées hors du fil principal, puis envoyées à la carte une par image ; tant que les premières manquent,
    // la scène reste noire (plutôt que des formes d'attente qui changent sous les yeux).
    let attendues = 0;
    const envois = [];
    function envoyerEnAttente() { const f = envois.shift(); if (f) { attendues--; f(); } if (envois.length) requestAnimationFrame(envoyerEnAttente); }
    function photo(src, premult, f) {
      attendues++;
      const file = (img) => { envois.push(() => { if (!detruit && img) f(img); }); if (envois.length === 1) requestAnimationFrame(envoyerEnAttente); };
      let b = null;
      try { const t = atob(src.slice(src.indexOf(',') + 1)), o = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) o[i] = t.charCodeAt(i); b = new Blob([o], { type: 'image/webp' }); } catch (e) { b = null; }
      if (b && /^data:/.test(src)) createImageBitmap(b, { premultiplyAlpha: premult ? 'premultiply' : 'none' }).then(file, () => O.chargerImage(src, file));
      else O.chargerImage(src, file);
    }
    const uni = (c) => GLU.texture(gl, 1, 1, { donnees: new Uint8Array(c), repete: true });

    // planches : texture + rectangles (uv) + taille réelle
    function planche(id) {
      if (planches[id]) return planches[id];
      const IM = O.images(), src = IM && IM.planches && IM.planches[id];
      const p = { id, tex: null, rects: [], mm: [], pret: false };
      planches[id] = p;
      const bouchon = () => {
        const b = plancheBouchon(id); const [c, r] = b.grille;
        p.tex = GLU.texture(gl, 0, 0, { source: b.src, mip: true, premult: true });
        for (let k = 0; k < c * r; k++) { const i = k % c, j = (k / c) | 0; p.rects.push([(i + 0.12) / c, (j + 0.12) / r, 0.76 / c, 0.76 / r, 1]); }
        p.pret = true; p.bouchon = true;
      };
      if (!src || !O.srcValide(src.src)) { bouchon(); return p; }
      photo(src.src, true, (img) => {
        let source = img;
        const maxW = S.qualite >= 2 ? 1536 : 1024;
        if (img.width > maxW) { const cv = document.createElement('canvas'); cv.width = maxW; cv.height = Math.round(img.height * maxW / img.width); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); source = cv; }
        const t = GLU.texture(gl, 0, 0, { source, mip: true, premult: true, aniso: true });
        const [c, r] = src.grille || GRILLES[id] || [5, 5];
        const rects = [], mm = [];
        for (let k = 0; k < c * r; k++) {
          const ob = src.objets && src.objets[k];
          if (ob && ob.r) { const [x, y, l, h] = ob.r; rects.push([x / img.width, y / img.height, l / img.width, h / img.height, h / Math.max(1, l)]); }
          else { const i = k % c, j = (k / c) | 0; rects.push([(i + 0.05) / c, (j + 0.05) / r, 0.9 / c, 0.9 / r, (img.height / r) / (img.width / c)]); }
          mm.push(ob && ob.mm ? ob.mm : 0);
        }
        p.tex = t; p.rects = rects; p.mm = mm; p.pret = true; p.bouchon = false; decorVersion = -1;
      });
      return p;
    }
    function sol(id) {
      if (sols[id]) return sols[id];
      const IM = O.images(), src = IM && IM.sols && IM.sols[id];
      const vraie = src && O.srcValide(src);
      const s = { tex: vraie ? uni([90, 70, 50, 255]) : GLU.texture(gl, 0, 0, { source: solBouchon(id), mip: true, repete: true, aniso: true }), bouchon: true };
      sols[id] = s;
      if (vraie) photo(src, false, (img) => { const t = GLU.texture(gl, 0, 0, { source: img, mip: true, repete: true, aniso: true }); gl.deleteTexture(s.tex); s.tex = t; s.bouchon = false; });
      return s;
    }
    const decors = {};
    function decor(id) {
      if (decors[id]) return decors[id];
      const d = { tex: texBlanc, ok: false }; decors[id] = d;
      const IM = O.images(), src = IM && IM.decors && IM.decors[id];
      if (src && O.srcValide(src)) photo(src, false, (img) => { d.tex = GLU.texture(gl, 0, 0, { source: img, mip: true }); d.ok = true; });
      return d;
    }
    R.planche = planche; R.sol = sol; R.decor = decor;

    // atlas des fourmis de la scène
    function morphesScene() {
      const set = new Map();
      const add = (espece, caste, ailes) => { const k = espece + ':' + caste + (ailes ? ':ailes' : ''); if (!set.has(k)) set.set(k, { espece, caste, ailes }); };
      for (const co of monde.colonies) {
        add(co.espece, 'ouvriere');
        const cs = co.E.castes;
        if (cs.reine) add(co.espece, 'reine');
        if (cs.soldat) add(co.espece, 'soldat');
        if (cs.major) add(co.espece, 'major');
        if (cs.minime) add(co.espece, 'minime');
        if (cs.male) add(co.espece, 'male', true);
        if (cs.reine && !co.bivouac) add(co.espece, 'reine', true);
      }
      return [...set.values()];
    }
    // La cuisson des atlas (près d'une seconde ici, plusieurs sur une tablette) se fait dans un travailleur : le terrain tourne et
    // s'affiche pendant ce temps, les fourmis arrivent quand leur atlas est prêt. Sans travailleur, elle se fait sur place.
    let cuiseur = null, cuiseurMort = false, demandes = 0, detruit = false;
    const enCuisson = new Map();
    function lancerCuiseur() {
      if (cuiseur || cuiseurMort) return cuiseur;
      try {
        const F = FOU.fabriques;
        const code = 'var FOU={};' + [F.outils, F.especes, F.sprites].map((f) => '(' + f.toString() + ')(FOU);').join('\n') +
          'onmessage=(e)=>{const d=e.data;try{const A=FOU.sprites.cuire(d.liste,d.F,(w,h)=>new OffscreenCanvas(w,h));const al=A.albedo.transferToImageBitmap();' +
          'postMessage({id:d.id,A:{w:A.w,h:A.h,F:A.F,morphes:A.morphes,albedo:al,normales:A.normales}},[al,A.normales.buffer])}catch(err){postMessage({id:d.id,err:String(err)})}}';
        const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
        cuiseur = new Worker(url);
        cuiseur.onmessage = (e) => { const q = enCuisson.get(e.data.id); if (!q) return; enCuisson.delete(e.data.id); q.f(e.data.A || FOU.sprites.cuire(q.liste, q.F)); };
        cuiseur.onerror = (e) => { console.warn('[fourmilière] cuisson sur place', e && e.message); cuiseurMort = true; cuiseur.terminate(); cuiseur = null; const l = [...enCuisson.values()]; enCuisson.clear(); for (const q of l) q.f(FOU.sprites.cuire(q.liste, q.F)); };
      } catch (e) { cuiseurMort = true; cuiseur = null; }
      return cuiseur;
    }
    function cuireDeCote(liste, F, f) {
      if (!lancerCuiseur()) { f(FOU.sprites.cuire(liste, F)); return; }
      const id = ++demandes; enCuisson.set(id, { liste, F, f }); cuiseur.postMessage({ id, liste, F });
    }
    const texturesAtlas = (A) => ({ A, tA: GLU.texture(gl, 0, 0, { source: A.albedo, mip: true, premult: true }), tN: GLU.texture(gl, A.w, A.h, { donnees: A.normales, mip: true }) });
    let cleVoulue = '', macroDemandee = '';
    function cuireAtlas() {
      const liste = morphesScene();
      const cle = liste.map(m => m.espece + m.caste + (m.ailes ? 'a' : '')).join('|');
      if (cle === cleVoulue) return;
      cleVoulue = cle; atlasMacro = null; macroDemandee = '';
      // en attendant : un atlas sans aucune fourmi (ou l'ancien, qui ne montre que les espèces communes)
      if (!atlas) atlas = { A: { w: 1, h: 1, morphes: {} }, tA: texBlanc, tN: texBlanc };
      cuireDeCote(liste, S.qualite >= 1 ? 128 : 96, (A) => {
        if (detruit || cle !== cleVoulue) return;
        if (atlas.tA !== texBlanc) { gl.deleteTexture(atlas.tA); gl.deleteTexture(atlas.tN); }
        atlas = texturesAtlas(A);
      });
    }
    function cuireMacro() {
      if (atlasMacro || (macroDemandee && macroDemandee === cleVoulue)) return;
      macroDemandee = cleVoulue;
      const cle = cleVoulue, co = monde.colonies[monde.coupeCol] || monde.colonies[0];
      const liste = [{ espece: co.espece, caste: 'ouvriere' }];
      if (co.E.castes.reine && !co.bivouac) liste.push({ espece: co.espece, caste: 'reine' });
      if (co.E.castes.soldat) liste.push({ espece: co.espece, caste: 'soldat' });
      cuireDeCote(liste, 320, (A) => { if (!detruit && cle === cleVoulue) atlasMacro = texturesAtlas(A); });
    }

    function cibler() {
      const w = Math.max(2, Math.round(W * dpr * rs)), h = Math.max(2, Math.round(H * dpr * rs));
      if (cibles && cibles.w === w && cibles.h === h) return;
      if (cibles) for (const k of ['scene', 'sol', 'a4', 'b4', 'a8', 'b8']) GLU.libererCible(gl, cibles[k]);
      const w4 = Math.max(2, w >> 2), h4 = Math.max(2, h >> 2), w8 = Math.max(2, w >> 3), h8 = Math.max(2, h >> 3);
      cibles = { w, h, scene: GLU.cible(gl, w, h, true), a4: GLU.cible(gl, w4, h4, true), b4: GLU.cible(gl, w4, h4, true), a8: GLU.cible(gl, w8, h8, true), b8: GLU.cible(gl, w8, h8, true) };
    }

    // textures de phéromones et d'usure
    function texturesMonde() {
      const G = monde.G, U = monde.U;
      if (texPhA) { gl.deleteTexture(texPhA); gl.deleteTexture(texPhB); gl.deleteTexture(texUsure); }
      texPhA = GLU.texture(gl, G.W, G.H, {}); texPhB = GLU.texture(gl, G.W, G.H, {});
      phBufA = new Uint8Array(G.W * G.H * 4); phBufB = new Uint8Array(G.W * G.H * 4);
      phVide = new Uint8Array(G.sale.length).fill(1); phCurseur = 0; phTout = true;
      G.sale.fill(1);
      texUsure = GLU.texture(gl, U.W, U.H, { donnees: U.d });
      U.sale.fill(0);
      reliefMonde();
      if (!texMasque) texMasque = GLU.texture(gl, 1, 1, { donnees: new Uint8Array(4) });
      masqueVersion = -1;
    }
    // relief du terrain (d'après la passe « relief » de Sable) : un champ de hauteur en mm, calculé une fois par scène
    // (grandes ondulations, bosses, mottes), et son occlusion (creux plus sombres que la moyenne alentour). Le nuanceur
    // du sol en tire la normale et une ombre douce portée par marche vers le soleil rasant : le terrain ne paraît plus plat.
    let texRelief = null, reliefCell = 2;
    function reliefMonde() {
      const L = monde.l, Hm = monde.h;
      reliefCell = Math.max(1.5, Math.max(L, Hm) / 384);
      const W = Math.max(2, Math.ceil(L / reliefCell) + 1), H = Math.max(2, Math.ceil(Hm / reliefCell) + 1);
      const g = (monde.graine | 0) & 0xffff, f = O.fbm2, plat = monde.pont ? 0 : 1;
      const trop = monde.T0 && monde.T0.type === 'tropical' ? 1 : 0;
      const h = new Float32Array(W * H), N = W * H;
      // trois couches, chacune ramenée à un écart type voulu (mm) : grandes ondulations, bosses (taupinières, racines), mottes
      const couche = (fn, ecart) => {
        const a = new Float32Array(N); let m = 0, m2 = 0;
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const v = fn(i * reliefCell, j * reliefCell); a[j * W + i] = v; m += v; m2 += v * v; }
        m /= N; const sd = Math.sqrt(Math.max(1e-9, m2 / N - m * m));
        for (let k = 0; k < N; k++) h[k] += plat * (a[k] - m) / sd * ecart;
      };
      couche((x, y) => f(x / 520, y / 520, g + 3, 3) + 0.5 * f(x / 260 + 3, y / 260, g + 5, 2), 8 + 3 * trop);
      couche((x, y) => Math.pow(f(x / 130 + 7, y / 130, g + 11, 3), 2.4), 2.6);
      couche((x, y) => f(x / 40, y / 40, g + 29, 2), 0.7);
      // occlusion : écart à la moyenne (flou en boîte, deux passes séparables, rayon ~ 26 mm)
      const r = Math.max(2, Math.round(26 / reliefCell)), tmp = new Float32Array(W * H), moy = new Float32Array(W * H);
      for (let j = 0; j < H; j++) { let acc = 0, n = 0; for (let i = -r; i < W + r; i++) { if (i + r < W) { acc += h[j * W + i + r]; n++; } if (i - r - 1 >= 0) { acc -= h[j * W + i - r - 1]; n--; } if (i >= 0 && i < W) tmp[j * W + i] = acc / n; } }
      for (let i = 0; i < W; i++) { let acc = 0, n = 0; for (let j = -r; j < H + r; j++) { if (j + r < H) { acc += tmp[(j + r) * W + i]; n++; } if (j - r - 1 >= 0) { acc -= tmp[(j - r - 1) * W + i]; n--; } if (j >= 0 && j < H) moy[j * W + i] = acc / n; } }
      const d = new Float32Array(W * H * 2);
      for (let k = 0; k < W * H; k++) { d[k * 2] = h[k]; d[k * 2 + 1] = h[k] - moy[k]; }
      if (texRelief) gl.deleteTexture(texRelief);
      texRelief = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texRelief);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, W, H, 0, gl.RG, gl.FLOAT, d);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      texRelief.taille = [(W - 1) * reliefCell, (H - 1) * reliefCell, W, H];
    }
    // Phéromones vers la carte graphique. L'évaporation ne se calcule que 5 fois par seconde : inutile de tout reconvertir à
    // chaque image. Les tuiles sales sont reprises à tour de rôle, toute la carte en 0,15 s quelle que soit la cadence, et
    // envoyées par bandes de tuiles voisines (un appel au lieu d'un par tuile).
    let phCurseur = 0, phTout = true, phTemps = 0, phVide = null;
    const phNid = new Float32Array(32 * 32);
    // convertit la tuile t dans les deux images miroirs ; renvoie vrai s'il faut l'envoyer (non vide, ou qui vient de se vider)
    function convertirTuile(G, t) {
      const nc = monde.colonies.length, W = G.W, tx = t % G.TX, ty = (t / G.TX) | 0, i0 = tx * 32, j0 = ty * 32;
      const w = Math.min(32, W - i0), h = Math.min(32, G.H - j0);
      let plein = 0;
      const canal = (a, buf, dec, k) => {
        for (let j = 0; j < h; j++) {
          let s = (j0 + j) * W + i0, d = s * 4 + dec;
          for (let i = 0; i < w; i++, s++, d += 4) { const v = a[s]; if (v > 0) { const q = Math.sqrt(v) * k; buf[d] = q < 255 ? q : 255; plein = 1; } else buf[d] = 0; }
        }
      };
      for (let c = 0; c < 3; c++) {
        if (c < nc) canal(G.c[c * 2], phBufA, c, 230);
        if (c + 3 < nc) canal(G.c[(c + 3) * 2], phBufB, c, 230);
      }
      canal(G.c[monde.canAlarme], phBufA, 3, 200);
      phNid.fill(0);
      for (let c = 0; c < nc; c++) {
        const a = G.c[c * 2 + 1];
        for (let j = 0; j < h; j++) { let s = (j0 + j) * W + i0; for (let i = 0, q = j * 32; i < w; i++, s++, q++) if (a[s] > phNid[q]) phNid[q] = a[s]; }
      }
      for (let j = 0; j < h; j++) {
        let d = ((j0 + j) * W + i0) * 4 + 3;
        for (let i = 0, q = j * 32; i < w; i++, q++, d += 4) { const v = phNid[q]; if (v > 0) { const x = Math.sqrt(v) * 120; phBufB[d] = x < 255 ? x : 255; plein = 1; } else phBufB[d] = 0; }
      }
      const avant = phVide[t]; phVide[t] = plein ? 0 : 1;
      return plein === 1 || !avant;
    }
    function envoyerBande(G, tx0, tx1, ty) {
      const i0 = tx0 * 32, j0 = ty * 32, w = Math.min(G.W, tx1 * 32) - i0, h = Math.min(32, G.H - j0), dec = (j0 * G.W + i0) * 4;
      gl.bindTexture(gl.TEXTURE_2D, texPhA); gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, phBufA, dec);
      gl.bindTexture(gl.TEXTURE_2D, texPhB); gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, phBufB, dec);
    }
    let usCurseur = 0;
    function envoyerPheromones() {
      const G = monde.G, nT = G.sale.length;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const ecoule = clamp(S.tReel - phTemps, 0, 0.15); phTemps = S.tReel;
      let reste = phTout ? nT : Math.max(1, Math.ceil(nT * ecoule / 0.15)); phTout = false;
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, G.W);
      let debut = -1, fin = -1, rang = -1, vues_ = 0, t = phCurseur % nT;
      for (; vues_ < nT && reste > 0; vues_++, t = t + 1 === nT ? 0 : t + 1) {
        if (!G.sale[t]) continue; G.sale[t] = 0; reste--;
        if (!convertirTuile(G, t)) continue;
        const tx = t % G.TX, ty = (t / G.TX) | 0;
        if (ty === rang && tx === fin) { fin++; continue; }
        if (rang >= 0) envoyerBande(G, debut, fin, rang);
        debut = tx; fin = tx + 1; rang = ty;
      }
      if (rang >= 0) envoyerBande(G, debut, fin, rang);
      phCurseur = t;
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
      // usure (sentiers, traces) : elle change lentement, la carte entière est reprise en 0,5 s, directement depuis son tableau
      const U = monde.U, nU = U.sale.length;
      let du = Math.max(1, Math.ceil(nU * ecoule / 0.5)), u = usCurseur % nU, rangU = -1, d0 = 0, f0 = 0;
      const bandeU = () => {
        const i0 = d0 * 32, j0 = rangU * 32;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, Math.min(U.W, f0 * 32) - i0, Math.min(32, U.H - j0), gl.RGBA, gl.UNSIGNED_BYTE, U.d, (j0 * U.W + i0) * 4);
      };
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, U.W); gl.bindTexture(gl.TEXTURE_2D, texUsure);
      for (let n = 0; n < nU && du > 0; n++, u = u + 1 === nU ? 0 : u + 1) {
        if (!U.sale[u]) continue; U.sale[u] = 0; du--;
        const tx = u % U.TX, ty = (u / U.TX) | 0;
        if (ty === rangU && tx === f0) { f0++; continue; }
        if (rangU >= 0) bandeU();
        d0 = tx; f0 = tx + 1; rangU = ty;
      }
      if (rangU >= 0) bandeU();
      usCurseur = u;
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
      if (monde.pont && masqueVersion !== monde.B.version) {
        masqueVersion = monde.B.version; const B = monde.B, d = new Uint8Array(B.W * B.H * 4);
        const f = new Float32Array(B.W * B.H); for (let i = 0; i < B.W * B.H; i++) f[i] = B.d[i] ? 1 : 0;
        const g2 = new Float32Array(B.W * B.H);
        for (let passe = 0; passe < 2; passe++) {
          for (let y = 0; y < B.H; y++) for (let x = 0; x < B.W; x++) { let sm = 0, n = 0; for (let k = -1; k <= 1; k++) { const xx = x + k; if (xx >= 0 && xx < B.W) { sm += f[y * B.W + xx]; n++; } } g2[y * B.W + x] = sm / n; }
          for (let y = 0; y < B.H; y++) for (let x = 0; x < B.W; x++) { let sm = 0, n = 0; for (let k = -1; k <= 1; k++) { const yy = y + k; if (yy >= 0 && yy < B.H) { sm += g2[yy * B.W + x]; n++; } } f[y * B.W + x] = sm / n; }
        }
        for (let i = 0; i < B.W * B.H; i++) d[i * 4] = Math.round(f[i] * 255);
        gl.deleteTexture(texMasque); texMasque = GLU.texture(gl, B.W, B.H, { donnees: d, mip: true });
      }
    }

    // ---------- Lumière de la scène ----------
    const lumiere = { L: [-0.6, -0.5, 0.5], soleil: [1, 0.9, 0.7], amb: [0.4, 0.42, 0.5], ombre: [1, 1], nuit: 0, neon: 0 };
    function calculerLumiere() {
      const amb = S.ambiance, m = monde;
      const s = clamp(m.soleil, 0, 1), cr = m.crepuscule, nu = amb === 'nuit' ? 1 : m.nuit;
      const elev = (10 + 26 * Math.pow(s, 0.7)) * Math.PI / 180;
      const az = Math.atan2(-0.55, -0.62) + (m.heure - 13) * 0.04;
      let L = [Math.cos(az) * Math.cos(elev), Math.sin(az) * Math.cos(elev), Math.sin(elev)];
      let sol = [1.0, 0.9, 0.72].map((v, k) => v * (1.25 + 0.0 * k));
      sol = [lerp(sol[0], 1.25, cr * 0.4), lerp(sol[1], 0.86, cr * 0.6), lerp(sol[2], 0.5, cr * 0.8)];
      let a = [0.36, 0.39, 0.47];
      const pl = m.pluie;
      sol = sol.map(v => v * (1 - pl * 0.6)); a = a.map((v, k) => v * (1 + pl * 0.25) + (k === 2 ? pl * 0.05 : 0));
      // nuit : clair de lune
      const lune = [0.42, 0.55, 0.85], aN = [0.1, 0.12, 0.19], Ln = [0.45, -0.55, 0.62];
      const k = nu;
      if (k > 0) { L = L.map((v, i) => lerp(v, Ln[i], k)); sol = sol.map((v, i) => lerp(v, lune[i] * 0.55, k)); a = a.map((v, i) => lerp(v, aN[i], k)); }
      const ln = Math.hypot(L[0], L[1], L[2]); L = L.map(v => v / ln);
      lumiere.L = L; lumiere.soleil = sol; lumiere.amb = a; lumiere.nuit = amb === 'nuit' ? 1 : 0; lumiere.neon = amb === 'neon' ? 1 : 0;
      if (amb === 'neon') { lumiere.soleil = [0.25, 0.3, 0.45]; lumiere.amb = [0.05, 0.06, 0.1]; }
      const z = Math.max(0.18, L[2]);
      lumiere.ombre = [-L[0] / z, -L[1] / z];
      lumiere.nuitVisuelle = k;
    }
    R.lumiere = lumiere;

    // ---------- Remplissage des instances ----------
    function poser(l, x, y, a, larg, uv, t0, t1, t2, t3, mode, h, aspect, extra) {
      const o = l.place(), d = l.data;
      d[o] = x; d[o + 1] = y; d[o + 2] = a; d[o + 3] = larg;
      d[o + 4] = uv[0]; d[o + 5] = uv[1]; d[o + 6] = uv[2]; d[o + 7] = uv[3];
      d[o + 8] = t0; d[o + 9] = t1; d[o + 10] = t2; d[o + 11] = t3;
      d[o + 12] = mode; d[o + 13] = h; d[o + 14] = aspect; d[o + 15] = extra;
    }
    R.poser = poser;
    // objet de planche : taille = plus grande dimension (mm) ; l'image est « tête en haut », angle 0 = vers le haut
    function poserObjet(l, lo, p, k, x, y, a, taille, h, teinte, alpha, ombreForce) {
      const r = p.rects[k % p.rects.length]; if (!r) return;
      const asp = r[4] || 1;
      const larg = asp > 1 ? taille / asp : taille;
      if (lo && ombreForce > 0) poser(lo, x, y, a, larg, r, 0, 0, 0, ombreForce * alpha, 2, h, asp, Math.min(4.5, 0.6 + h * cam.cz * dpr * rs * 0.06));
      poser(l, x, y, a, larg, r, teinte, teinte, teinte, alpha, 0, h, asp, 1);
    }
    R.poserObjet = poserObjet;

    function construireDecor() {
      // instances statiques du décor, par planche et par couche
      for (const [k, l] of lots) if (k.startsWith('d')) l.vider();
      for (const it of monde.decor) {
        const p = planche(it.planche);
        const c = it.couche;
        const l = lot('d' + c + ':' + it.planche), lo = lot('do' + c + ':' + it.planche);
        const r = p.rects[it.objet % p.rects.length]; if (!r) continue;
        const asp = r[4] || 1, larg = asp > 1 ? it.taille / asp : it.taille;
        poser(lo, it.x, it.y, it.a, larg, r, 0, 0, 0, c ? 0.55 : 0.32, 2, it.h, asp, Math.min(5, 1 + it.h * 0.35));
        poser(l, it.x, it.y, it.a, larg, r, it.teinte, it.teinte * 0.98, it.teinte * 0.95, 1, 0, it.h, asp, c ? 0.35 : 0.18);
      }
      for (const [k, l] of lots) if (k.startsWith('d')) l.envoyer();
      decorVersion = monde.decorVersion;
    }

    // couleurs d'état en néon
    function couleurNeon(i) {
      const P = monde.P, st = P.etat[i], E = K.E;
      if (st === E.FUIT || st === E.DUEL || P.alarme[i] > 0.6) return [1.0, 0.25, 0.32];
      if (st === E.RAID || st === E.BIVOUAC) return [1.0, 0.55, 0.15];
      if (st === E.COUPE || P.charge[i] === K.CH.FEUILLE) return [0.45, 1.0, 0.35];
      if (P.charge[i] || P.jabot[i] > 0.25) return [1.0, 0.78, 0.25];
      if (st === E.RENTRE) return [0.68, 0.45, 1.0];
      return [0.2, 0.9, 1.0];
    }

    // une fourmi dans un lot (dessus ou profil)
    function poserFourmi(lf, lo, i, x, y, a, profil, flip, alpha, neon, macro) {
      const P = monde.P, co = monde.colonies[P.col[i]];
      const caste = K.CASTES[P.caste[i]];
      const ailes = P.ailes && P.ailes[i] && P.lieu[i] !== K.L_NID;
      const A = macro && atlasMacro ? atlasMacro : atlas;
      let e = A.A.morphes[co.espece + ':' + caste + (ailes ? ':ailes' : '')] || A.A.morphes[co.espece + ':' + caste] || A.A.morphes[co.espece + ':ouvriere'];
      if (!e) return false;
      const L = co.E.L_mm * P.taille[i];
      const u = L / FOU.sprites.UNITES_CORPS;
      const ph = ((Math.floor(P.g[i] / TAU * 8) % 8) + 8) % 8;
      const vol = P.lieu[i] === K.L_VOL;
      const frames = profil ? e.profil : (vol && e.vol.length ? e.vol : e.dessus);
      const uv = frames[vol ? ((Math.floor(monde.t * 30 + i) % 8) + 8) % 8 : ph];
      const Su = profil ? e.Sp : e.S, cx = profil ? e.cxp : e.cx, cy = profil ? e.cyp : e.cy;
      let boost = 1;
      if (!profil) { const px = L * cam.cz * dpr * rs, mini = (lumiere.neon > 0.5 ? 8 : 7) * dpr * rs; if (px < mini) boost = mini / Math.max(0.3, px); }
      const fl = flip ? -1 : 1;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ox = cx * u * boost * fl, oy = cy * u * boost;
      const px = x + ox * ca - oy * sa, py = y + ox * sa + oy * ca;
      const larg = Su * u * boost;
      const extra = Math.floor(clamp(P.jabot[i] > 1e-3 ? P.traceur[i] / P.jabot[i] : 0, 0, 1) * (P.traceur[i] > 0.02 ? 255 : 0)) * 256 + Math.floor(clamp(P.jabot[i], 0, 1) * 255);
      const hh = (vol ? P.h[i] : (P.etat[i] === K.E.PERCHEE ? P.h[i] : 0)) + L * 0.18;
      if (lo) poser(lo, px, py, a, larg * fl, uv, 0, 0, 0, (vol ? 0.35 : 0.5) * alpha, 2, hh, 1, Math.min(3.5, 0.8 + hh * 0.3));
      if (!profil && !neon && boost > 1.05 && !vol) {   // de loin : un point sombre lisible, allongé dans le sens de la marche
        const lp = L * boost * 0.8, lc = lot('fp');
        const cc = co.espece === 'lasius-flavus' ? [0.42, 0.3, 0.12] : co.espece === 'atta-cephalotes' || co.espece === 'myrmica-rubra' || co.espece === 'eciton-burchellii' ? [0.22, 0.08, 0.03] : [0.02, 0.015, 0.012];
        poser(lc, x, y, a, lp, uv, cc[0], cc[1], cc[2], 0.85 * alpha, 7, 0, 0.6, 0);
      }
      if (neon) { const c = couleurNeon(i); poser(lf, px, py, a, larg * fl, uv, c[0], c[1], c[2], alpha, 4, 0, 1, extra); }
      else poser(lf, px, py, a, larg * fl, uv, co.E.couleurs.lustre, alpha, 0, 0, 1, 0, 1, extra);
      return true;
    }
    R.poserFourmi = poserFourmi;

    // charge portée devant les mandibules ; pref / prefO : préfixes des lots (le lot dépend de la planche)
    function poserCharge(pref, prefO, i, x, y, a, profil, flip) {
      const P = monde.P, ch = P.charge[i]; if (!ch || ch === K.CH.SUCRE) return;
      const co = monde.colonies[P.col[i]], L = co.E.L_mm * P.taille[i];
      const fl = flip ? -1 : 1;
      const d = L * (profil ? 0.62 : 0.66);
      const ca = Math.cos(a) * fl, sa = Math.sin(a) * fl;
      const cx = x + ca * d, cy = y + sa * d + (profil ? L * 0.08 : 0);
      let pid, k, t, h = L * 0.35, ang = a + Math.PI / 2;
      const ci = monde.charges[i];
      if (ch === K.CH.FEUILLE) { pid = 'jardin'; k = P.chargeV[i] % 9; t = L * 1.45; h = L * 0.9; ang = a + 0.4 + Math.sin(i) * 0.4; }
      else if (ch === K.CH.BOULETTE) { pid = 'coupe'; k = 15; t = L * 0.42; }
      else if (ch === K.CH.DECHET) { pid = 'jardin'; k = 17; t = L * 0.42; }
      else if (ch === K.CH.COUVAIN) { pid = 'couvain'; k = [1, 5, 9][P.chargeV[i] % 3]; t = L * 0.5; }
      else if (ci && ci.planche) { pid = ci.planche; k = ci.objet; t = Math.min(ci.taille, L * 1.1); }
      else if (ch === K.CH.CADAVRE || (ci && ci.cadavre != null)) {
        const e = atlas.A.morphes[co.espece + ':ouvriere']; if (!e) return;
        const u = L / 20; poser(lot(pref + ':atlas'), cx, cy, a + Math.PI * 0.5, e.S * u * 0.9, e.dessus[3], 0.5, 1, 0, 0, 1, 0, 1, 0); return;
      } else { pid = 'graines'; k = 3; t = L * 0.4; }
      poserObjet(lot(pref + ':' + pid), prefO ? lot(prefO + ':' + pid) : null, planche(pid), k, cx, cy, ang, t, h, 1, 1, profil ? 0 : 0.4);
    }
    R.poserCharge = poserCharge;

    // ---------- Dessin de la vue de dessus ----------
    function remplirDessus(alpha, vp) {
      const P = monde.P, neon = lumiere.neon > 0.5;
      const zx = cam.cz * dpr * rs;
      const marge = 40;
      const x0 = cam.cx - vp.w / 2 / zx - marge, x1 = cam.cx + vp.w / 2 / zx + marge, y0 = cam.cy - vp.h / 2 / zx - marge, y1 = cam.cy + vp.h / 2 / zx + marge;
      const dedans = (x, y, r) => x + r > x0 && x - r < x1 && y + r > y0 && y - r < y1;
      for (const k of ['oo', 'ob', 'f', 'fo', 'fm', 'fmo', 'fp', 'c', 'v', 'vo', 'eau', 'lu', 'vol', 'volo', 'pl']) for (const [kk, l] of lots) if (kk === k || kk.startsWith(k + ':')) l.vider();
      // objets (nourriture, proies, feuilles, pucerons, eau)
      for (const ob of monde.objets) {
        if (!ob.actif || !dedans(ob.x, ob.y, ob.taille)) continue;
        if (ob.type === 'eau') { poser(lot('eau'), ob.x, ob.y, 0, ob.taille, [0, 0, 1, 1], 1, 1, 1, Math.min(1, ob.duree / 20), 5, 0, 0.8, 0); continue; }
        if (ob.type === 'pucerons') {
          const p = planche('petits');
          for (const pu of ob.pucerons) poserObjet(lot('ob:petits'), lot('oo:petits'), p, pu.o, ob.x + pu.dx, ob.y + pu.dy, pu.a, pu.t, 0.5, 1, 1, 0.4);
          if (ob.traite && monde.t - ob.traite < 3) for (let q = 0; q < 2; q++) { const pu = ob.pucerons[q]; poser(lot('lu'), ob.x + pu.dx, ob.y + pu.dy, 0, 2.2, [0, 0, 1, 1], 1, 0.85, 0.5, 0.25, 3, 0, 1, 0); }
          continue;
        }
        if (ob.type === 'feuille') { remplirFeuille(ob); continue; }
        if (ob.cadavre != null) {
          const co = monde.colonies[ob.cadavre], e = atlas.A.morphes[co.espece + ':ouvriere'];
          if (e) { const u = ob.taille / 20; poser(lot('ob:atlas'), ob.x, ob.y, ob.a, e.S * u, e.dessus[2], co.E.couleurs.lustre * 0.5, 0.85, 0, 0, 1, 0, 1, 0); }
          continue;
        }
        if (!ob.planche) continue;
        const p = planche(ob.planche);
        const t = ob.type === 'sucre' || ob.type === 'miel' ? ob.taille * (0.55 + 0.45 * Math.sqrt(Math.max(0.05, ob.reste / ob.max))) : ob.taille;
        poserObjet(lot('ob:' + ob.planche), lot('oo:' + ob.planche), p, ob.objet, ob.x, ob.y, ob.a, t, ob.type === 'proie' ? 1.2 : 0.5, 1, 1, 0.45);
        if (ob.traceur) poser(lot('lu'), ob.x, ob.y, 0, t * 3.2, [0, 0, 1, 1], 1, 0.55, 0.18, 0.55 + 0.2 * Math.sin(monde.t * 3), 3, 0, 1, 0);
        if (neon) poser(lot('lu'), ob.x, ob.y, 0, t * 3, [0, 0, 1, 1], ob.type === 'proie' ? 0.9 : 1, ob.type === 'proie' ? 0.3 : 0.75, 0.2, 0.5, 3, 0, 1, 0);
      }
      // fourmis
      if (!S.reglages.masquer) {
        const pxL = (monde.colonies[0].E.L_mm) * zx;
        const macro = pxL > 95 && S.qualite >= 1;
        if (macro) cuireMacro();
        for (let i = 0; i < P.n; i++) {
          const li = P.lieu[i]; if (li !== K.L_SURF && li !== K.L_VOL) continue;
          let x = lerp(P.px[i], P.x[i], alpha), y = lerp(P.py[i], P.y[i], alpha);
          if (!dedans(x, y, 10 + (li === K.L_VOL ? P.h[i] : 0))) continue;
          const a = P.pa[i] + angleDiff(P.pa[i], P.a[i]) * alpha;
          if (li === K.L_VOL) {
            const s = 1 + P.h[i] * 0.012;
            poserFourmiVol(i, x, y - P.h[i] * 0.5, a, s, neon);
            continue;
          }
          const useM = macro && atlasMacro && atlasMacro.A.morphes[monde.colonies[P.col[i]].espece + ':' + K.CASTES[P.caste[i]]];
          const perch = P.etat[i] === K.E.PERCHEE;
          const lf = useM ? lot('fm') : lot(perch ? 'c:fourmis' : 'f'), lo = useM ? lot('fmo') : lot('fo');
          poserFourmi(lf, perch ? null : lo, i, x, y, a, false, false, 1, neon, useM);
          if (P.charge[i]) poserCharge('c', 'oo', i, x, y, a, false, false);
        }
      }
      // visiteurs
      for (const v of monde.visiteurs) {
        if (!v.vivant || !dedans(v.x, v.y, v.L)) continue;
        const V = FOU.VISITEURS[v.type], p = planche(V.planche);
        const x = lerp(v.px, v.x, alpha), y = lerp(v.py, v.y, alpha), a = v.pa + angleDiff(v.pa, v.a) * alpha;
        const dand = V.deplacement === 'marche' ? Math.sin(v.g) * 0.04 : (V.deplacement === 'rampe' ? Math.sin(v.vie * 2) * 0.05 : 0);
        poserObjet(lot('v:' + V.planche), lot('vo:' + V.planche), p, v.objet, x, y, a + Math.PI / 2 + dand, v.L, 1 + v.h + v.L * 0.08, 1, 1, 0.5);
      }
      // pluie
      if (monde.pluie > 0.02) {
        const n = Math.round(monde.pluie * (S.qualite >= 2 ? 260 : 140));
        const rng = rngPluie; const t = monde.t;
        for (let q = 0; q < n; q++) {
          const s = rng(q * 3.1 + Math.floor(t * 4 + q * 0.37));
          const xx = cam.cx + (s - 0.5) * vp.w / zx * 1.1, yy = cam.cy + (rng(q * 7.7 + Math.floor(t * 4 + q * 0.37)) - 0.5) * vp.h / zx * 1.1;
          const ph = (t * 4 + q * 0.37) % 1;
          const len = 26 / zx * dpr * rs * 2.2;
          poser(lot('pl'), xx - 8 * (1 - ph) / zx * 30, yy - 30 * (1 - ph) / zx * 30, 0.26, 1.2 / zx * dpr * rs, [0, 0, 1, 1], 0.75, 0.8, 0.9, 0.5 * monde.pluie, 6, 0, len / Math.max(0.01, 1.2 / zx * dpr * rs) / 1, 0);
          if (ph > 0.9) poser(lot('lu'), xx, yy, 0, 3 / zx * dpr * rs * 2, [0, 0, 1, 1], 0.6, 0.7, 0.8, 0.3, 3, 0, 1, 0);
        }
      }
      // lucioles la nuit (Europe), poussière dorée dans les rayons le jour
      const nv = lumiere.nuitVisuelle;
      if (nv > 0.6 && !neon && monde.T0.type !== 'pont') {
        for (let q = 0; q < 10; q++) {
          const t = monde.t * 0.05 + q * 13.1;
          const xx = monde.l * (0.5 + 0.45 * Math.sin(t * 0.7 + q)), yy = monde.h * (0.5 + 0.45 * Math.sin(t * 0.53 + q * 2.1));
          const b = Math.max(0, Math.sin(monde.t * (0.7 + q * 0.13) + q * 5)); if (b < 0.2) continue;
          poser(lot('lu'), xx, yy, 0, 14, [0, 0, 1, 1], 0.75, 1.0, 0.35, b * (nv - 0.6) * 2.5, 3, 0, 1, 0);
        }
      }
      for (const [, l] of lots) l.envoyer();
    }
    function rngPluie(x) { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); }
    function poserFourmiVol(i, x, y, a, s, neon) {
      const P = monde.P, co = monde.colonies[P.col[i]];
      const caste = K.CASTES[P.caste[i]];
      const e = atlas.A.morphes[co.espece + ':' + caste + ':ailes'] || atlas.A.morphes[co.espece + ':' + caste];
      if (!e) return;
      const L = co.E.L_mm * P.taille[i] * s, u = L / 20;
      const uv = (e.vol.length ? e.vol : e.dessus)[((Math.floor(monde.t * 40 + i) % 8) + 8) % 8];
      const h = P.h[i];
      poser(lot('volo'), x, y + h * 0.5, a, e.S * u, uv, 0, 0, 0, clamp(0.45 - h * 0.003, 0.05, 0.45), 2, h * 0.5 + 2, 1, Math.min(4, 1 + h * 0.05));
      if (neon) { poser(lot('vol'), x, y, a, e.S * u, uv, 1.0, 0.85, 0.4, 1, 4, 0, 1, 0); }
      else poser(lot('vol'), x, y, a, e.S * u, uv, co.E.couleurs.lustre, 1, 0, 0, 1, 0, 1, 0);
    }

    // feuilles d'Atta : texture propre à chaque feuille, mordue pour de bon (encoches en demi-lune)
    const feuilles = { cv: null, g: null, tex: null, slots: new Map(), libre: [], taille: 256 };
    function remplirFeuille(ob) {
      const p = planche(ob.planche);
      if (!feuilles.cv) {
        feuilles.cv = document.createElement('canvas'); feuilles.cv.width = 1024; feuilles.cv.height = 1024; feuilles.g = feuilles.cv.getContext('2d', { willReadFrequently: true });
        for (let k = 0; k < 16; k++) feuilles.libre.push(k);
        feuilles.tex = GLU.texture(gl, 1024, 1024, {});
        gl.bindTexture(gl.TEXTURE_2D, feuilles.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      let sl = feuilles.slots.get(ob.id);
      if (!sl) {
        if (!feuilles.libre.length) { // recycle la plus ancienne
          const [vid] = feuilles.slots.keys(); const s0 = feuilles.slots.get(vid); feuilles.slots.delete(vid); feuilles.libre.push(s0.k);
        }
        sl = { k: feuilles.libre.shift(), version: -1, img: null };
        feuilles.slots.set(ob.id, sl);
      }
      const r = p.rects[ob.objet % p.rects.length];
      const IM = O.images(), src = IM && IM.planches && IM.planches[ob.planche];
      if (sl.version !== (ob.version || 0) + (p.bouchon ? 1000 : 0)) {
        sl.version = (ob.version || 0) + (p.bouchon ? 1000 : 0);
        const g = feuilles.g, T = feuilles.taille, x0 = (sl.k % 4) * T, y0 = ((sl.k / 4) | 0) * T;
        g.save(); g.clearRect(x0, y0, T, T); g.beginPath(); g.rect(x0, y0, T, T); g.clip();
        const dessinerImage = (img) => {
          const sx = r[0] * img.width, sy = r[1] * img.height, sw = r[2] * img.width, sh = r[3] * img.height;
          const k = Math.min(T / sw, T / sh) * 0.96; const dw = sw * k, dh = sh * k;
          g.drawImage(img, sx, sy, sw, sh, x0 + (T - dw) / 2, y0 + (T - dh) / 2, dw, dh);
        };
        if (!p.bouchon && src && O.srcValide(src.src)) O.chargerImage(src.src, (img) => { if (img) { sl.img = img; } });
        if (sl.img) dessinerImage(sl.img);
        else { g.fillStyle = '#4d7a2e'; g.beginPath(); g.ellipse(x0 + T / 2, y0 + T / 2, T * 0.24, T * 0.46, 0, 0, TAU); g.fill(); }
        // morsures : demi-lunes au bord
        g.globalCompositeOperation = 'destination-out';
        for (const m of ob.morsures) {
          const ca = Math.cos(m.a), sa = Math.sin(m.a);
          const rr = T * 0.44 * (m.d || 0.85);
          g.beginPath(); g.arc(x0 + T / 2 + ca * rr, y0 + T / 2 + sa * rr, T * m.r * 0.5, 0, TAU); g.fill();
        }
        g.restore();
        gl.bindTexture(gl.TEXTURE_2D, feuilles.tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, gl.RGBA, gl.UNSIGNED_BYTE, g.getImageData(x0, y0, T, T));
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        if (!sl.img && !p.bouchon) sl.version = -2; // recommencer quand l'image sera décodée
      }
      const T = feuilles.taille, x0 = (sl.k % 4) * T, y0 = ((sl.k / 4) | 0) * T;
      const uv = [x0 / 1024, y0 / 1024, T / 1024, T / 1024];
      const l = lot('ob:feuilles'), lo = lot('oo:feuilles');
      poser(lo, ob.x, ob.y, ob.a, ob.taille, uv, 0, 0, 0, 0.35, 2, 1.5, 1, 1.5);
      poser(l, ob.x, ob.y, ob.a, ob.taille, uv, 1, 1, 1, 1, 0, 1.5, 1, 1);
    }

    // ---------- Passes ----------
    function texDe(cle) {
      const k = cle.indexOf(':'), nom = k >= 0 ? cle.slice(k + 1) : '';
      if (nom === 'atlas' || nom === 'fourmis' || cle === 'f' || cle === 'fo' || cle === 'vol' || cle === 'volo') return [atlas.tA, atlas.tN];
      if (cle === 'fm' || cle === 'fmo') return [atlasMacro ? atlasMacro.tA : atlas.tA, atlasMacro ? atlasMacro.tN : atlas.tN];
      if (nom === 'feuilles') return [feuilles.tex, texBlanc];
      if (nom === 'x') return null;
      if (nom) { const p = planches[nom]; return p && p.tex ? [p.tex, texBlanc] : null; }
      return [texBlanc, texBlanc];
    }
    function uniformesSprite(camX, camY, camZ, vpw, vph) {
      const u = progSprite.u;
      gl.useProgram(progSprite.p);
      gl.uniform3f(u.uCam, camX, camY, camZ); gl.uniform2f(u.uRes, vpw, vph);
      gl.uniform2f(u.uOmbre, lumiere.ombre[0], lumiere.ombre[1]);
      gl.uniform3fv(u.uL, lumiere.L); gl.uniform3fv(u.uSoleil, lumiere.soleil); gl.uniform3fv(u.uAmb, lumiere.amb);
      gl.uniform1f(u.uNeon, lumiere.neon); gl.uniform1f(u.uNuit, lumiere.nuitVisuelle); gl.uniform1f(u.uTemps, monde.t); gl.uniform1f(u.uPluie, monde.pluie);
      gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uNrm, 1); gl.uniform1f(u.uGros, 1);
    }
    R.uniformesSprite = uniformesSprite;
    function tirer(cle, l, additif) {
      if (!l || !l.n) return;
      let tx = texDe(cle);
      if (!tx) return;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx[0]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tx[1]);
      if (additif) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      l.tirer(4);
    }
    R.tirer = tirer;
    function tirerPrefixe(pref, additif) { for (const [k, l] of lots) if (k === pref || k.startsWith(pref + ':')) tirer(k, l, additif); }
    R.tirerPrefixe = tirerPrefixe;

    // les charges et ombres « x » mélangent les planches : on les répartit par texture au moment de poser
    function redistribuer() {
      for (const pref of ['c', 'oo']) {
        const src = lots.get(pref + ':x'); if (!src || !src.n) continue;
        // retrouver la planche par les uv n'est pas possible : on pose directement dans les bons lots (voir poserObjetX)
      }
    }
    void redistribuer;

    function dessinerSol(vp) {
      const T0 = monde.T0;
      const s1 = sol(T0.sol || 'jardin'), s2 = sol(T0.sol2 || T0.sol || 'jardin');
      gl.useProgram(progSol.p); const u = progSol.u;
      gl.uniform2f(u.uRes, cibles.w, cibles.h); gl.uniform4f(u.uVp, vp.x, vp.y, vp.w, vp.h);
      gl.uniform3f(u.uCam, cam.cx, cam.cy, cam.cz * dpr * rs); gl.uniform2f(u.uTerrain, monde.l, monde.h);
      const ech = T0.sol === 'gravier' ? 150 : T0.sol === 'tropical' ? 190 : 130;
      gl.uniform1f(u.uEchelle, ech); gl.uniform1f(u.uEchelle2, ech * 1.1);
      gl.uniform3fv(u.uL, lumiere.L); gl.uniform3fv(u.uSoleil, lumiere.soleil); gl.uniform3fv(u.uAmb, lumiere.amb);
      gl.uniform1f(u.uNuit, lumiere.nuit); gl.uniform1f(u.uNeon, lumiere.neon); gl.uniform1f(u.uChimie, S.reglages.chimie || monde.pont ? 1 : 0);
      gl.uniform1f(u.uPluie, monde.pluie); gl.uniform1f(u.uTemps, monde.t); gl.uniform1f(u.uPont, monde.pont ? 1 : 0);
      gl.uniform1f(u.uMelange, T0.sol2 && T0.sol2 !== T0.sol ? 1 : 0);
      gl.uniform1f(u.uTaches, T0.type === 'tropical' ? (1 - lumiere.nuitVisuelle) * 0.9 : 0);
      gl.uniform1f(u.uNuages, T0.type !== 'tropical' && T0.type !== 'pont' ? (1 - lumiere.nuitVisuelle) * 0.35 : 0);
      const nc = monde.colonies.length;
      const cols = new Float32Array(18), colsN = new Float32Array(18);
      const pal = lumiere.neon ? COUL_NEON : (lumiere.nuit ? COUL_NUIT : COUL_PISTE);
      for (let k = 0; k < 6; k++) { const c = pal[k % pal.length]; cols.set(c, k * 3); colsN.set(lumiere.neon ? [0.15, 0.25, 0.9] : [0.35, 0.55, 1.0], k * 3); }
      gl.uniform3fv(u.uCol, cols); gl.uniform3fv(u.uColN, colsN); gl.uniform1i(u.uNCol, nc);
      const en = new Float32Array(96); let ne = 0;
      for (const co of monde.colonies) { if (co.bivouac) continue; for (const e of co.entrees) { if (ne >= 24) break; en.set([e.x, e.y, Math.max(1.6, co.E.L_mm * 0.75), e.ouverte ? 1 : 0], ne * 4); ne++; } }
      gl.uniform4fv(u.uEntrees, en); gl.uniform1i(u.uNE, ne);
      const fd = decor(monde.sc.fond);
      gl.uniform1f(u.uFondOk, fd.ok ? 1 : 0); gl.uniform2f(u.uOmbreS, lumiere.ombre[0], lumiere.ombre[1]);
      if (!texRelief) reliefMonde();
      const tr = texRelief.taille; gl.uniform4f(u.uReliefT, tr[0], tr[1], tr[2], tr[3]); gl.uniform1f(u.uReliefCell, reliefCell);
      const tex = [[u.uSol1, s1.tex], [u.uSol2, s2.tex], [u.uUsure, texUsure], [u.uPhA, texPhA], [u.uPhB, texPhB], [u.uMasque, texMasque], [u.uFond, fd.tex], [u.uRelief, texRelief]];
      tex.forEach(([loc, t], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, k); });
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vaoVide); GLU.pleinEcran(gl);
      gl.enable(gl.BLEND);
    }

    function dessinerDessus(vp, alpha) {
      remplirDessus(alpha, vp);
      gl.viewport(vp.x, vp.y, vp.w, vp.h);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(vp.x, vp.y, vp.w, vp.h);
      peindreSol(vp);
      gl.viewport(vp.x, vp.y, vp.w, vp.h);
      uniformesSprite(cam.cx, cam.cy, cam.cz * dpr * rs, vp.w, vp.h);
      gl.enable(gl.BLEND);
      // décor plat, flaques, objets, ombres, fourmis, charges, visiteurs, décor en relief, envol, lueurs
      const gros = 1 + 0.45 * clamp((1.6 - cam.cz) / 1.2, 0, 1);
      gl.uniform1f(progSprite.u.uGros, gros);
      tirerPrefixe('do0'); tirerPrefixe('d0');
      gl.uniform1f(progSprite.u.uGros, 1);
      tirerPrefixe('eau');
      tirerPrefixe('oo'); tirerPrefixe('ob');
      tirerPrefixe('fo'); tirerPrefixe('fmo'); tirerPrefixe('vo');
      tirerPrefixe('f'); tirerPrefixe('fm');
      tirerPrefixe('c');
      tirerPrefixe('v');
      gl.uniform1f(progSprite.u.uGros, gros); tirerPrefixe('do1'); tirerPrefixe('d1'); gl.uniform1f(progSprite.u.uGros, 1);
      tirerPrefixe('fp');
      tirerPrefixe('volo'); tirerPrefixe('vol');
      tirerPrefixe('pl', true); tirerPrefixe('lu', true);
      gl.disable(gl.SCISSOR_TEST);
    }

    /* Le sol est de loin la passe la plus chère, et caméra immobile il change à peine (nuages à quelques points par seconde, pistes
       déjà envoyées à tour de rôle). Il est alors gardé dans sa propre cible et repeint par quarts, un par image : chaque point
       est refait six fois par seconde au moins, sans à-coup, et recopié sous les fourmis, peintes, elles, à chaque image. Dès que
       la vue bouge, il est peint directement, comme avant. */
    const solGarde = { cle: '', prete: false, quart: 0, heure: 0 };
    function peindreSol(vp) {
      if (S.vue === 'duo') { solGarde.cle = ''; dessinerSol(vp); return; }
      const T0 = monde.T0;
      let ouvertes = 0; for (const co of monde.colonies) if (!co.bivouac) for (const e of co.entrees) ouvertes = (ouvertes * 3 + (e.ouverte ? 2 : 1)) % 1000003;
      const cle = [monde.graine, S.scene, cam.cx, cam.cy, cam.cz, vp.w, vp.h, lumiere.neon, lumiere.nuit, S.reglages.chimie, ouvertes,
        sol(T0.sol || 'jardin').bouchon, sol(T0.sol2 || T0.sol || 'jardin').bouchon, decor(monde.sc.fond).ok, attendues, decorVersion].join('|');
      if (cle !== solGarde.cle) { solGarde.cle = cle; solGarde.prete = false; dessinerSol(vp); return; }
      if (!cibles.sol) { cibles.sol = GLU.cible(gl, cibles.w, cibles.h, true); solGarde.prete = false; }
      const entier = !solGarde.prete || Math.abs(monde.heure - solGarde.heure) > 0.3;
      gl.bindFramebuffer(gl.FRAMEBUFFER, cibles.sol.f);
      if (entier) { solGarde.prete = true; solGarde.heure = monde.heure; gl.scissor(vp.x, vp.y, vp.w, vp.h); }
      else {
        solGarde.quart = (solGarde.quart + 1) % 4; if (!solGarde.quart) solGarde.heure = monde.heure;
        const y0 = vp.y + Math.floor(vp.h * solGarde.quart / 4), y1 = vp.y + Math.floor(vp.h * (solGarde.quart + 1) / 4);
        gl.scissor(vp.x, y0, vp.w, y1 - y0);
      }
      dessinerSol(vp);
      gl.scissor(vp.x, vp.y, vp.w, vp.h);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cibles.sol.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cibles.scene.f);
      gl.blitFramebuffer(vp.x, vp.y, vp.x + vp.w, vp.y + vp.h, vp.x, vp.y, vp.x + vp.w, vp.y + vp.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cibles.scene.f);
    }

    // ---------- Post-traitement ----------
    function post(zonesFlou) {
      const q = S.qualite;
      gl.disable(gl.BLEND); gl.bindVertexArray(vaoVide);
      const passe = (prog, src, dst, f) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : canvas.width, dst ? dst.h : canvas.height); gl.useProgram(prog.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform1i(prog.u.uTex, 0); if (f) f(prog.u); GLU.pleinEcran(gl); };
      const neon = lumiere.neon > 0.5, nuit = lumiere.nuit > 0.5;
      if (q >= 1) {
        passe(progReduire, cibles.scene, cibles.a4, (u) => gl.uniform2f(u.uPx, 1 / cibles.scene.w, 1 / cibles.scene.h));
        passe(progFlou, cibles.a4, cibles.b4, (u) => gl.uniform2f(u.uDir, 1 / cibles.a4.w, 0));
        passe(progFlou, cibles.b4, cibles.a4, (u) => gl.uniform2f(u.uDir, 0, 1 / cibles.a4.h));
        passe(progReduire, cibles.a4, cibles.a8, (u) => gl.uniform2f(u.uPx, 1 / cibles.a4.w, 1 / cibles.a4.h));
        passe(progFlou, cibles.a8, cibles.b8, (u) => gl.uniform2f(u.uDir, 1.5 / cibles.a8.w, 0));
        passe(progFlou, cibles.b8, cibles.a8, (u) => gl.uniform2f(u.uDir, 0, 1.5 / cibles.a8.h));
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(progPost.p); const u = progPost.u;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cibles.scene.t); gl.uniform1i(u.uScene, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, q >= 1 ? cibles.a4.t : cibles.scene.t); gl.uniform1i(u.uB1, 1);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, q >= 1 ? cibles.a8.t : cibles.scene.t); gl.uniform1i(u.uB2, 2);
      gl.uniform1f(u.uLueur, q >= 1 ? (neon ? 0.85 : nuit ? 0.7 : 0.3) : 0);
      gl.uniform1f(u.uSeuil, neon ? 0.22 : nuit ? 0.2 : 0.62);
      const z = zonesFlou || [0, 1];
      gl.uniform4f(u.uZoneFlou, z[0], z[1], 0, 0);
      gl.uniform1f(u.uFlou, q >= 1 && S.flou ? S.flou : 0);
      gl.uniform1f(u.uVignette, neon ? 0.9 : 0.62);
      const nv = lumiere.nuitVisuelle;
      let gain = [1.04, 1.0, 0.92], lift = [0.008, 0.005, 0.0];
      if (neon) { gain = [1, 1, 1.05]; lift = [0, 0.002, 0.006]; }
      else if (nuit || nv > 0.5) { gain = [0.9, 0.98, 1.12]; lift = [0.0, 0.004, 0.012]; }
      else { const cr = monde.crepuscule; gain = [1.04 + cr * 0.06, 1.0, 0.92 - cr * 0.08]; }
      gl.uniform3fv(u.uGain, gain); gl.uniform3fv(u.uLift, lift);
      gl.uniform1f(u.uTemps, monde.t); gl.uniform1f(u.uExpo, neon ? 1.0 : (nuit || nv > 0.5 ? 1.45 : 1.0));
      gl.uniform1f(u.uGrain, 0.012);
      GLU.pleinEcran(gl);
    }

    // ---------- Vues ----------
    function vues() {
      // rend la liste des viewports (en px de la cible) selon la vue et l'orientation
      const w = cibles.w, h = cibles.h, v = S.vue;
      if (v !== 'duo') return [{ type: v === 'coupe' ? 'coupe' : 'dessus', x: 0, y: 0, w, h }];
      const portrait = h >= w;
      const p = clamp(S.reglages.partage, 0.2, 0.8);
      if (portrait) { const hh = Math.round(h * p); return [{ type: 'dessus', x: 0, y: h - hh, w, h: hh }, { type: 'coupe', x: 0, y: 0, w, h: h - hh }]; }
      const ww = Math.round(w * p); return [{ type: 'dessus', x: 0, y: 0, w: ww, h }, { type: 'coupe', x: ww, y: 0, w: w - ww, h }];
    }
    R.vues = vues;

    // ---------- Dessin d'une image ----------
    function dessiner() {
      if (!monde) return;
      if (!gl) { dessiner2D(); return; }
      if (!S.pret) {      // première image : demander ce qu'elle montre, et attendre que ce soit là
        sol(monde.T0.sol || 'jardin'); sol(monde.T0.sol2 || monde.T0.sol || 'jardin'); decor(monde.sc.fond); for (const it of monde.decor) planche(it.planche);
        if (attendues > 0) return;
      }
      cibler();
      const alpha = clamp(S.acc / DT, 0, 1);
      calculerLumiere();
      if (decorVersion !== monde.decorVersion) construireDecor();
      envoyerPheromones();
      majCamera();
      gl.bindFramebuffer(gl.FRAMEBUFFER, cibles.scene.f);
      gl.viewport(0, 0, cibles.w, cibles.h);
      gl.clearColor(0.02, 0.015, 0.01, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      const vs = vues();
      let zone = null;
      for (const vp of vs) {
        if (vp.type === 'dessus') { dessinerDessus(vp, alpha); zone = [vp.y / cibles.h, vp.h / cibles.h]; }
        else if (FOU.coupe) FOU.coupe.dessiner(R, monde, camC, vp, alpha, { dpr, rs, neon: lumiere.neon > 0.5, nuit: lumiere.nuitVisuelle, qualite: S.qualite, masquer: S.reglages.masquer });
      }
      // flou de profondeur : seulement en gros plan sur la vue de dessus
      S.flou = (cam.cz > 4.5 && zone) ? clamp((cam.cz - 4.5) / 10, 0, 0.75) : 0;
      post(zone);
      if (S.fondu > 0) { /* fondu de changement de scène : voile CSS géré par la coquille */ }
      dessinerSurcouche(alpha);
      if (!S.pret) { S.pret = true; ev.emettre('pret', {}); }
    }

    // anneau de suivi et séparation du duo sur la surcouche 2D
    function dessinerSurcouche(alpha) {
      if (!overlay) return;
      const g = overlay.getContext('2d');
      const ow = Math.round(W * dpr), oh = Math.round(H * dpr);
      if (overlay.width !== ow || overlay.height !== oh) { overlay.width = ow; overlay.height = oh; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ow, oh);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const vs = vues();
      if (S.vue === 'duo') {
        const portrait = H >= W, p = clamp(S.reglages.partage, 0.2, 0.8);
        g.strokeStyle = 'rgba(255,230,190,0.35)'; g.lineWidth = 1;
        g.beginPath(); if (portrait) { g.moveTo(0, H * p); g.lineTo(W, H * p); } else { g.moveTo(W * p, 0); g.lineTo(W * p, H); } g.stroke();
        g.fillStyle = 'rgba(255,230,190,0.55)'; g.beginPath(); if (portrait) g.roundRect ? g.roundRect(W / 2 - 18, H * p - 2.5, 36, 5, 3) : g.rect(W / 2 - 18, H * p - 2.5, 36, 5); else g.roundRect ? g.roundRect(W * p - 2.5, H / 2 - 18, 5, 36, 3) : g.rect(W * p - 2.5, H / 2 - 18, 5, 36); g.fill();
      }
      const i = cam.suivi; if (i < 0 || !S.reglages.etiquettes) return;
      const P = monde.P; if (P.lieu[i] === K.L_LIBRE) return;
      const surf = P.lieu[i] === K.L_SURF || P.lieu[i] === K.L_VOL;
      for (const vp of vs) {
        if ((vp.type === 'dessus') !== surf) continue;
        let sx, sy, r;
        const L = monde.colonies[P.col[i]].E.L_mm * P.taille[i];
        if (surf) { const x = lerp(P.px[i], P.x[i], alpha), y = lerp(P.py[i], P.y[i], alpha); const s = versEcranDe(vp, x, y, 'dessus'); sx = s.x; sy = s.y; r = Math.max(10, L * cam.cz * 0.85); }
        else { const x = lerp(P.px[i], P.cx[i], alpha), y = lerp(P.py[i], P.cy[i], alpha); const s = versEcranDe(vp, x, y, 'coupe'); sx = s.x; sy = s.y - L * camC.z * 0.25; r = Math.max(10, L * camC.z * 0.8); }
        const t = performance.now() / 1000;
        g.strokeStyle = 'rgba(255,224,178,0.92)'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, r, 0, TAU); g.stroke();
        g.strokeStyle = 'rgba(255,176,80,0.35)'; g.lineWidth = 4; g.beginPath(); g.arc(sx, sy, r + 2.5 + Math.sin(t * 3) * 0.8, 0, TAU); g.stroke();
        g.fillStyle = 'rgba(255,226,188,0.92)'; g.beginPath(); g.moveTo(sx, sy - r - 3); g.lineTo(sx - 4, sy - r - 9); g.lineTo(sx + 4, sy - r - 9); g.closePath(); g.fill();
      }
    }

    // ---------- Caméra ----------
    function vpCss(type) {
      // viewport en px CSS (origine en haut à gauche)
      const portrait = H >= W, p = clamp(S.reglages.partage, 0.2, 0.8);
      if (S.vue !== 'duo') return { x: 0, y: 0, w: W, h: H };
      if (portrait) return type === 'dessus' ? { x: 0, y: 0, w: W, h: H * p } : { x: 0, y: H * p, w: W, h: H * (1 - p) };
      return type === 'dessus' ? { x: 0, y: 0, w: W * p, h: H } : { x: W * p, y: 0, w: W * (1 - p), h: H };
    }
    function versEcranDe(vp, x, y, type) {
      const c = vpCss(type);
      if (type === 'coupe') return { x: c.x + c.w / 2 + (x - camC.x) * camC.z, y: c.y + c.h / 2 + (y - camC.y) * camC.z };
      return { x: c.x + c.w / 2 + (x - cam.cx) * cam.cz, y: c.y + c.h / 2 + (y - cam.cy) * cam.cz };
    }
    // le terrain COUVRE toujours l'écran (jamais de vide autour) ; le double pont, lui, doit se voir en entier
    function zoomTerrain() { const c = vpCss('dessus'); return monde.pont ? Math.min(c.w / monde.l, c.h / monde.h) * 0.98 : Math.max(c.w / monde.l, c.h / monde.h) * 1.002; }
    function zoomCoupe() { const c = vpCss('coupe'); const co = monde.colonies[monde.coupeCol]; const nid = co && co.nid; if (!nid) return 2; return Math.min(6.2, c.w / (Math.min(nid.largeur, 62) * 1.02), c.h / (nid.profondeur * 0.26)); }
    function bornerCamera() {
      const zmin = zoomTerrain() * (monde.pont ? 0.9 : 1); cam.z = clamp(cam.z, zmin, 60);
      if (monde.pont) { cam.x = clamp(cam.x, -20, monde.l + 20); cam.y = clamp(cam.y, -20, monde.h + 20); }
      else { const v = vpCss('dessus'), dw = v.w / 2 / cam.z, dh = v.h / 2 / cam.z; cam.x = 2 * dw >= monde.l ? monde.l / 2 : clamp(cam.x, dw, monde.l - dw); cam.y = 2 * dh >= monde.h ? monde.h / 2 : clamp(cam.y, dh, monde.h - dh); }
      const co = monde.colonies[monde.coupeCol]; const nid = co && co.nid;
      if (nid) { camC.z = clamp(camC.z, zoomCoupe() * 0.8, 40); camC.x = clamp(camC.x, 0, nid.largeur); const hc = vpCss('coupe').h / camC.z; camC.y = clamp(camC.y, hc * 0.32, Math.max(hc * 0.32, nid.profondeur + 10 - hc * 0.5)); }
    }
    let approche = null;
    function majCamera() {
      const now = S.tReel;
      for (const c of [cam, camC]) {
        if (c.anim) {
          const a = c.anim, t = clamp((now - a.t0) / a.d, 0, 1), e = t * t * (3 - 2 * t);
          c.x = lerp(a.x0, a.x1, e); c.y = lerp(a.y0, a.y1, e); c.z = Math.exp(lerp(Math.log(a.z0), Math.log(a.z1), e));
          if (t >= 1) c.anim = null;
        }
      }
      // suivi d'une fourmi : surface → caméra de dessus ; nid → caméra de coupe
      const i = cam.suivi;
      if (i >= 0) {
        const P = monde.P;
        if (P.lieu[i] === K.L_LIBRE) { cam.suivi = -1; ev.emettre('choix', null); }
        else {
          const alpha = clamp(S.acc / DT, 0, 1);
          const surf = P.lieu[i] === K.L_SURF || P.lieu[i] === K.L_VOL;
          if (surf) {
            if (S.vue === 'coupe') changerVue('dessus', true);
            const x = lerp(P.px[i], P.x[i], alpha), y = lerp(P.py[i], P.y[i], alpha);
            cam.anim = null;
            if (approche) {   // on rejoint la fourmi en douceur, en se rapprochant, puis on ne la quitte plus
              const k = clamp((now - approche.t0) / 1.1, 0, 1), e = k * k * (3 - 2 * k);
              cam.x = lerp(approche.x0, x, e); cam.y = lerp(approche.y0, y, e); cam.z = Math.exp(lerp(Math.log(approche.z0), Math.log(approche.z1), e));
              if (k >= 1) { approche = null; cam.fx.raz(); cam.fy.raz(); }
            } else { cam.x = cam.fx.filtre(x, 1 / 60); cam.y = cam.fy.filtre(y, 1 / 60); }
          } else if (P.lieu[i] === K.L_NID) {
            if (S.vue === 'dessus' || S.vue === 'terrain') changerVue('coupe', true);
            const x = lerp(P.px[i], P.cx[i], alpha), y = lerp(P.py[i], P.cy[i], alpha);
            camC.x = camC.fx.filtre(x, 1 / 60); camC.y = camC.fy.filtre(y, 1 / 60); camC.anim = null;
          }
        }
      }
      bornerCamera();
      cam.cx = cam.x; cam.cy = cam.y; cam.cz = cam.z;
    }
    function aller(c, x, y, z, d) { c.anim = { x0: c.x, y0: c.y, z0: c.z, x1: x, y1: y, z1: z, t0: S.tReel, d: Math.max(0.01, d == null ? 0.9 : d) }; }
    function cadrer(v, d) {
      const co = monde.colonies[monde.coupeCol] || monde.colonies[0];
      if (v === 'terrain' || (v === 'duo' && false)) aller(cam, monde.l / 2, monde.h / 2, zoomTerrain(), d);
      if (v === 'dessus' || v === 'duo') { const en = co.entrees[0]; const z = monde.pont ? Math.min(zoomTerrain() * 0.86, 6) : clamp(26 / co.E.L_mm, 2.5, 9); aller(cam, monde.pont ? monde.l / 2 : en.x, monde.pont ? monde.h / 2 : en.y, z, d); }
      if ((v === 'coupe' || v === 'duo') && co.nid) { const zc = zoomCoupe(), hc = vpCss('coupe').h / zc; aller(camC, co.nid.largeur / 2, hc * 0.36, zc, d); }
    }
    function changerVue(v, parSuivi) {
      if (!['terrain', 'dessus', 'coupe', 'duo'].includes(v)) return;
      const co = monde.colonies[monde.coupeCol];
      if ((v === 'coupe' || v === 'duo') && (!co || !co.nid)) v = 'dessus';
      const avant = S.vue; S.vue = v;
      if (!parSuivi) cadrer(v, avant ? 0.9 : 0.01);
      else if (v === 'coupe' && co.nid) aller(camC, camC.x, camC.y, Math.max(camC.z, zoomCoupe() * 1.6), 0.6);
      if (avant !== v) ev.emettre('vue', { vue: v });
    }

    // ---------- Pointeurs ----------
    const ptr = new Map(); let geste = null;
    function vueSous(x, y) {
      if (S.vue !== 'duo') return S.vue === 'coupe' ? 'coupe' : 'dessus';
      const c = vpCss('dessus'); return (x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h) ? 'dessus' : 'coupe';
    }
    function ecranVersMonde(x, y, type) {
      type = type || vueSous(x, y);
      const c = vpCss(type);
      if (type === 'coupe') return { x: camC.x + (x - c.x - c.w / 2) / camC.z, y: camC.y + (y - c.y - c.h / 2) / camC.z, vue: 'coupe' };
      return { x: cam.x + (x - c.x - c.w / 2) / cam.z, y: cam.y + (y - c.y - c.h / 2) / cam.z, vue: 'dessus' };
    }
    function surSeparation(x, y) {
      if (S.vue !== 'duo') return false; const p = clamp(S.reglages.partage, 0.2, 0.8);
      return H >= W ? Math.abs(y - H * p) < 16 : Math.abs(x - W * p) < 16;
    }
    function pointeur(type, x, y, id, delta, ts) {
      if (ts == null) ts = performance.now();
      if (!monde) return;
      if (type === 'roue') {
        const v = vueSous(x, y), c = v === 'coupe' ? camC : cam, m = ecranVersMonde(x, y, v);
        const f = Math.exp(-(delta || 0) * 0.0015); c.anim = null; approche = null;
        c.z *= f; bornerCamera(); const m2 = ecranVersMonde(x, y, v); c.x += m.x - m2.x; c.y += m.y - m2.y; bornerCamera();
        return;
      }
      if (type === 'bas') {
        ptr.set(id, { x, y, x0: x, y0: y, t0: ts });
        if (ptr.size === 1) {
          if (surSeparation(x, y)) geste = { type: 'separation' };
          else {
            const v = vueSous(x, y);
            geste = { type: 'pan', vue: v, x, y, bouge: 0 };
            if (S.outil === 'doigt') { const m = ecranVersMonde(x, y, v); if (v === 'dessus') S.doigt = m; }
            if (S.outil === 'gomme' && v === 'dessus') geste.type = 'gomme';
          }
        } else if (ptr.size === 2) {
          approche = null;
          const [a, b] = [...ptr.values()];
          const v = vueSous((a.x + b.x) / 2, (a.y + b.y) / 2);
          geste = { type: 'pince', vue: v, d0: Math.hypot(a.x - b.x, a.y - b.y), z0: (v === 'coupe' ? camC : cam).z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        }
        return;
      }
      const p = ptr.get(id); if (!p && type !== 'annule') return;
      if (type === 'bouge') {
        const dx = x - p.x, dy = y - p.y; p.x = x; p.y = y;
        if (!geste) return;
        if (geste.type === 'separation') { S.reglages.partage = clamp(H >= W ? y / H : x / W, 0.2, 0.8); return; }
        if (geste.type === 'gomme') { const m = ecranVersMonde(x, y, 'dessus'); monde.G.effacer(m.x, m.y, 9); return; }
        if (S.doigt) { S.doigt = ecranVersMonde(x, y, 'dessus'); return; }
        if (geste.type === 'pan') {
          geste.bouge += Math.abs(dx) + Math.abs(dy);
          if (geste.bouge < 6) return;
          const c = geste.vue === 'coupe' ? camC : cam;
          c.anim = null; c.x -= dx / c.z; c.y -= dy / c.z;
          if (cam.suivi >= 0) { cam.suivi = -1; monde.suivi = -1; approche = null; ev.emettre('choix', null); }
          bornerCamera();
        } else if (geste.type === 'pince' && ptr.size >= 2) {
          const [a, b] = [...ptr.values()];
          const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const c = geste.vue === 'coupe' ? camC : cam; c.anim = null;
          const m = ecranVersMonde(mx, my, geste.vue);
          c.z = geste.z0 * d / Math.max(10, geste.d0); bornerCamera();
          const m2 = ecranVersMonde(mx, my, geste.vue); c.x += m.x - m2.x; c.y += m.y - m2.y;
          c.x -= (mx - geste.mx) / c.z; c.y -= (my - geste.my) / c.z; geste.mx = mx; geste.my = my;
          bornerCamera();
        }
        return;
      }
      if (type === 'haut' || type === 'annule') {
        if (p && type === 'haut' && geste && geste.type === 'pan' && geste.bouge < 8 && ts - p.t0 < 450 && ptr.size === 1) toucher(x, y, geste.vue);
        ptr.delete(id); S.doigt = null;
        if (ptr.size === 0) geste = null;
        else if (ptr.size === 1) { const [q] = [...ptr.values()]; geste = { type: 'pan', vue: vueSous(q.x, q.y), x: q.x, y: q.y, bouge: 99 }; }
      }
    }
    // un toucher : l'outil courant
    function toucher(x, y, v) {
      const m = ecranVersMonde(x, y, v);
      const o = S.outil;
      if (o === 'regarder' || v === 'coupe') { choisirFourmi(m, v); return; }
      const A = api;
      if (o === 'sucre' || o === 'miel' || o === 'graines' || o === 'proie' || o === 'feuille' || o === 'brindille' || o === 'caillou') A.poser(o, m.x, m.y, {});
      else if (o === 'traceur') A.poser('sucre', m.x, m.y, { traceur: true });
      else if (o === 'pluie') { for (let k = 0; k < 40; k++) FOU.terrain.user(monde, m.x + (Math.random() - 0.5) * 50, m.y + (Math.random() - 0.5) * 50, 2, 0.7); monde.G.effacer(m.x, m.y, 30); FOU.terrain.nouvelObjet(monde, 'eau', m.x, m.y, { taille: 26, duree: 90 }); }
      else if (o === 'bouchon') {
        let best = null, bd = 30;
        monde.colonies.forEach((co, ci) => co.entrees.forEach((e, k) => { const d = Math.hypot(e.x - m.x, e.y - m.y); if (d < bd && !co.bivouac) { bd = d; best = [ci, k, e]; } }));
        if (best) A.boucher(best[0], best[1], best[2].ouverte);
      }
      else if (o === 'gomme') monde.G.effacer(m.x, m.y, 12);
      else if (o === 'doigt') { /* traité pendant l'appui */ }
    }
    function choisirFourmi(m, v) {
      const P = monde.P; let best = -1, bd = 1e9;
      const z = v === 'coupe' ? camC.z : cam.z, rayon = Math.max(4, 44 / z);   // un doigt est large, une fourmi minuscule
      for (let i = 0; i < P.n; i++) {
        const li = P.lieu[i];
        if (v === 'coupe') { if (li !== K.L_NID || P.col[i] !== monde.coupeCol) continue; const d = Math.hypot(P.cx[i] - m.x, P.cy[i] - 1.2 - m.y); if (d < bd) { bd = d; best = i; } }
        else { if (li !== K.L_SURF) continue; const d = Math.hypot(P.x[i] - m.x, P.y[i] - m.y); if (d < bd) { bd = d; best = i; } }
      }
      if (best >= 0 && bd < rayon) suivre(best); else if (cam.suivi >= 0) suivre(null);
    }
    function suivre(i) {
      if (i == null || i < 0) { cam.suivi = -1; monde.suivi = -1; ev.emettre('choix', null); return; }
      cam.suivi = i; monde.suivi = i; cam.fx.raz(); cam.fy.raz(); camC.fx.raz(); camC.fy.raz();
      const P = monde.P;
      approche = P.lieu[i] === K.L_SURF ? { t0: S.tReel, x0: cam.x, y0: cam.y, z0: cam.z, z1: Math.max(cam.z, clamp(70 / (monde.colonies[P.col[i]].E.L_mm * P.taille[i]), 8, 18)) } : null;
      const inf = FOU.terrain.infoFourmi(monde, i);
      ev.emettre('choix', inf ? { id: i, espece: inf.espece, nom: inf.nom, role: inf.role, etat: inf.etat, lieu: inf.lieu } : null);
    }
    // le doigt posé : les fourmis proches s'écartent et donnent l'alarme
    function pasDoigt() {
      if (!S.doigt || S.outil !== 'doigt') return;
      const P = monde.P, d = S.doigt;
      for (let i = 0; i < P.n; i++) {
        if (P.lieu[i] !== K.L_SURF) continue;
        const dx = P.x[i] - d.x, dy = P.y[i] - d.y; if (dx * dx + dy * dy > 30 * 30) continue;
        if (P.etat[i] !== K.E.PORTE_PROIE && P.etat[i] !== K.E.PERCHEE) { P.etat[i] = K.E.FUIT; P.t[i] = 1.2; P.fa[i] = Math.atan2(dy, dx); P.alarme[i] = 1; }
      }
      monde.G.deposer(monde.canAlarme, d.x, d.y, 0.25);
    }

    // écoute directe des pointeurs du canevas
    function ecouter() {
      const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', (e) => { try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } const [x, y] = pos(e); pointeur('bas', x, y, e.pointerId, 0, e.timeStamp); });
      canvas.addEventListener('pointermove', (e) => { const [x, y] = pos(e); pointeur('bouge', x, y, e.pointerId); });
      canvas.addEventListener('pointerup', (e) => { const [x, y] = pos(e); pointeur('haut', x, y, e.pointerId, 0, e.timeStamp); });
      canvas.addEventListener('pointercancel', (e) => { const [x, y] = pos(e); pointeur('annule', x, y, e.pointerId); });
      canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = pos(e); pointeur('roue', x, y, 0, e.deltaY); }, { passive: false });
    }

    // ---------- Taille ----------
    function redimensionner() {
      const r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width || canvas.clientWidth || window.innerWidth); H = Math.max(1, r.height || canvas.clientHeight || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      rs = S.qualite >= 2 ? 1 : (S.qualite === 1 ? Math.min(1, 1.5 / dpr) * 0.92 : Math.max(0.72, Math.min(1, 1 / dpr) * 0.85));   // sous 0,7 l'image est floue
      const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      if (monde) bornerCamera();
    }

    // ---------- Scène ----------
    function chargerScene(id, garder) {
      const vieux = monde;
      const rg = S.reglages;
      redimensionner();
      monde = FOU.terrain.creerMonde(id, { graine: S.graine, taille: rg.taille, portrait: H > W * 1.05, aspect: W / H, heure: vieux ? vieux.heure : rg.heure,
        reglages: { population: rg.population, cycle: rg.cycle, dureeJour: rg['duree-jour'], evenements: rg.evenements, heure: rg.heure, odeur: rg.odeur, branches: rg.branches, retard: rg.retard } });
      if (vieux) monde.jour = vieux.jour;
      S.scene = monde.scene;
      api = FOU.terrain.apiMonde(monde);
      inst.monde = api;
      monde.sur('evenement', (e) => ev.emettre('evenement', e));
      monde.sur('fin', (e) => ev.emettre('fin', e));
      monde.sur('choix', (e) => ev.emettre('choix', e));
      cam.suivi = -1; approche = null; solGarde.cle = '';
      if (gl) { cuireAtlas(); texturesMonde(); decorVersion = -1; for (const [, l] of lots) l.vider(); for (const k of Object.keys(planches)) void k; feuilles.slots.clear(); feuilles.libre = []; for (let k = 0; k < 16; k++) feuilles.libre.push(k); }
      if (FOU.coupe && FOU.coupe.preparer) FOU.coupe.preparer(R, monde);
      const v = garder && S.vue ? S.vue : (S.vueDemandee || monde.sc.vue || 'dessus');
      S.vue = null; redimensionner();
      changerVue(v, false);
      cam.x = cam.anim ? cam.anim.x1 : cam.x; cam.y = cam.anim ? cam.anim.y1 : cam.y; cam.z = cam.anim ? cam.anim.z1 : cam.z; cam.anim = null;
      camC.x = camC.anim ? camC.anim.x1 : camC.x; camC.y = camC.anim ? camC.anim.y1 : camC.y; camC.z = camC.anim ? camC.anim.z1 : camC.z; camC.anim = null;
      S.acc = 0;
    }

    // ---------- Boucle ----------
    function pas(dtReel) {
      if (!monde) return;
      dtReel = clamp(dtReel || 0, 0, 0.1);
      S.tReel += dtReel;
      if (!S.reglages.pause) {
        S.acc += dtReel * S.reglages.vitesse;
        let n = 0; const max = S.reglages.vitesse > 3 ? 8 : 5;
        while (S.acc >= DT && n < max) { pasDoigt(); monde.pas(DT, DT / Math.max(0.25, S.reglages.vitesse)); S.acc -= DT; n++; }
        if (n >= max) S.acc = Math.min(S.acc, DT);
      }
      if (S.tReel - S.dernierStats > 1) { S.dernierStats = S.tReel; ev.emettre('stats', etat()); }
    }
    let raf = 0, tPrec = 0, tour = 0;
    function boucle(t) {
      raf = requestAnimationFrame(boucle);
      const dt = tPrec ? (t - tPrec) / 1000 : 1 / 60; tPrec = t;
      if (document.hidden) return;
      const t0 = performance.now();
      // accueil ouvert par-dessus : la scène n’est peinte qu’une image sur deux (la toile garde la dernière), le doigt et le démarrage respirent
      const saute = inst.couvert && S.pret && (tour ^= 1) === 1;
      try { pas(dt); if (!saute) dessiner(); } catch (e) { console.warn('[fourmilière]', e); }
      if (!inst.couvert) qualiteAuto(dt, performance.now() - t0);
    }
    function qualiteAuto(dt, travail) {
      S.ips = S.ips * 0.95 + (1 / Math.max(1e-3, dt)) * 0.05;
      if (S.reglages.qualite !== 'auto') return;
      // fenêtres de 3 s ; on ne descend que sous 24 images par seconde, deux fenêtres de suite
      S.tempsImages.push(Math.min(dt, 0.5) * 1000); S.duree = (S.duree || 0) + Math.min(dt, 0.5); if (S.duree < 3 || S.tempsImages.length < 20) return;
      const tri = S.tempsImages.slice().sort((a, b) => a - b), med = tri[tri.length >> 1]; S.tempsImages.length = 0; S.duree = 0;
      S.lentes = med > 43 ? (S.lentes || 0) + 1 : 0;
      if (S.lentes >= 2 && S.qualite > 0) { S.lentes = 0; S.qualite--; FOU.niveauTenu = S.qualite; redimensionner(); }
      else if (med < 17.5 && S.qualite < 2 && S.tReel > 6 && (S.montee = (S.montee || 0) + 1) > 3) { S.qualite++; S.montee = 0; FOU.niveauTenu = S.qualite; redimensionner(); }
    }

    // ---------- État ----------
    function etat() {
      const especes = {};
      for (const co of monde.colonies) {
        const e = especes[co.espece] || (especes[co.espece] = { ouvrieres: 0, dehors: 0, couvain: { oeufs: 0, larves: 0, nymphes: 0 }, reines: 0, reserve: 0 });
        e.ouvrieres += co.total; e.dehors += co.dehors; e.reserve += Math.round(co.reserve);
        e.couvain.oeufs += Math.round(FOU.nid.totalBins(co.couvain.oeufs)); e.couvain.larves += Math.round(FOU.nid.totalBins(co.couvain.larves)); e.couvain.nymphes += Math.round(FOU.nid.totalBins(co.couvain.nymphes));
        e.reines += co.bivouac ? 1 : 1;
      }
      const res = { sucre: 0, graines: 0, proies: 0, feuilles: 0 };
      for (const o of monde.objets) { if (o.type === 'sucre' || o.type === 'miel') res.sucre++; else if (o.type === 'graines') res.graines++; else if (o.type === 'proie') res.proies++; else if (o.type === 'feuille') res.feuilles++; }
      const i = cam.suivi; let suivi = null;
      if (i >= 0) { const inf = FOU.terrain.infoFourmi(monde, i); if (inf) suivi = { id: i, espece: inf.espece, nom: inf.nom, role: inf.role, etat: inf.etat, lieu: inf.lieu, jabot: inf.jabot, traceur: inf.traceur, age: inf.age, charge: inf.charge, generation: inf.generation }; }
      return { scene: S.scene, vue: S.vue, ambiance: S.ambiance, t: Math.round(monde.t), heure: +monde.heure.toFixed(2), jour: monde.jour, meteo: monde.meteo, ips: Math.round(S.ips), qualite: S.qualite,
        especes, ressources: res, pistes: monde.G.nActives, suivi, pont: api.pont, traceur: api.traceur() };
    }

    // ---------- Repli Canvas 2D ----------
    let ctx2 = null, atlas2 = null, sol2 = null;
    function dessiner2D() {
      if (!ctx2) ctx2 = canvas.getContext('2d');
      const g = ctx2; if (!g) return;
      if (!atlas2) { atlas2 = FOU.sprites.cuire(morphesScene(), 96); }
      if (!sol2) { sol2 = g.createPattern(solBouchon(monde.T0.sol || 'jardin'), 'repeat'); const IM = O.images(); const s = IM && IM.sols && IM.sols[monde.T0.sol]; if (s && O.srcValide(s)) O.chargerImage(s, (img) => { if (img) sol2 = g.createPattern(img, 'repeat'); }); }
      majCamera();
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1a120c'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.setTransform(cam.z * dpr, 0, 0, cam.z * dpr, canvas.width / 2 - cam.x * cam.z * dpr, canvas.height / 2 - cam.y * cam.z * dpr);
      g.save(); g.scale(0.12, 0.12); g.fillStyle = sol2; g.fillRect(0, 0, monde.l / 0.12, monde.h / 0.12); g.restore();
      const P = monde.P, alpha = clamp(S.acc / DT, 0, 1);
      for (const o of monde.objets) { if (!o.actif) continue; g.fillStyle = o.type === 'sucre' ? '#f4efe2' : o.type === 'feuille' ? '#4b7a2a' : '#8a6a40'; g.beginPath(); g.arc(o.x, o.y, Math.max(1, o.taille * 0.4), 0, TAU); g.fill(); }
      for (let i = 0; i < P.n; i++) {
        if (P.lieu[i] !== K.L_SURF) continue;
        const co = monde.colonies[P.col[i]], e = atlas2.morphes[co.espece + ':ouvriere']; if (!e) continue;
        const x = lerp(P.px[i], P.x[i], alpha), y = lerp(P.py[i], P.y[i], alpha), L = co.E.L_mm * P.taille[i], u = L / 20;
        const uv = e.dessus[((Math.floor(P.g[i] / TAU * 8) % 8) + 8) % 8];
        g.save(); g.translate(x, y); g.rotate(P.a[i]); const s = e.S * u;
        g.drawImage(atlas2.albedo, uv[0] * atlas2.w, uv[1] * atlas2.h, uv[2] * atlas2.w, uv[3] * atlas2.h, e.cx * u - s / 2, -s / 2, s, s); g.restore();
      }
      if (!S.pret) { S.pret = true; ev.emettre('pret', {}); }
    }

    // ---------- API publique ----------
    inst.demarrer = () => { if (!raf) { tPrec = 0; raf = requestAnimationFrame(boucle); } };
    inst.arreter = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    inst.pas = (dt) => pas(dt);
    inst.dessiner = () => dessiner();
    inst.redimensionner = () => { redimensionner(); };
    inst.scene = (id) => { if (id === undefined) return S.scene; chargerScene(id, false); return S.scene; };
    inst.vue = (v) => { if (v === undefined) return S.vue; S.vueDemandee = v; changerVue(v, false); return S.vue; };
    inst.camera = {
      aller: (x, y, z, d) => { if (S.vue === 'coupe') aller(camC, x, y, z || camC.z, d); else aller(cam, x, y, z || cam.z, d); },
      suivre: (id) => suivre(id),
      etat: () => ({ x: cam.x, y: cam.y, zoom: cam.z, vue: S.vue, suivi: cam.suivi >= 0 ? cam.suivi : null, coupe: { x: camC.x, y: camC.y, zoom: camC.z } })
    };
    inst.pointeur = (type, x, y, id, delta) => pointeur(type, x, y, id, delta);
    // une fourmi au hasard, de préférence une butineuse visible près du centre de la vue (pour « Ma fourmi »)
    inst.auHasard = () => {
      if (!monde) return null; const P = monde.P; let best = -1, bs = -1e9;
      const coupe = S.vue === 'coupe';
      for (let i = 0; i < P.n; i++) {
        const li = P.lieu[i];
        if (coupe ? (li !== K.L_NID || P.col[i] !== monde.coupeCol) : li !== K.L_SURF) continue;
        const d = coupe ? Math.hypot(P.cx[i] - camC.x, P.cy[i] - camC.y) : Math.hypot(P.x[i] - cam.x, P.y[i] - cam.y);
        const sc = -d + (P.charge[i] || P.jabot[i] > 0.3 ? 40 : 0) + (P.etat[i] === K.E.CHERCHE || P.etat[i] === K.E.RENTRE ? 20 : 0) + Math.random() * 30;
        if (sc > bs) { bs = sc; best = i; }
      }
      return best >= 0 ? best : null;
    };
    inst.outil = (id) => { if (id === undefined) return S.outil; S.outil = id; return id; };
    inst.regler = (cle, val) => {
      const rg = S.reglages;
      if (cle === 'ambiance') { S.ambiance = ['jour', 'nuit', 'neon'].includes(val) ? val : 'jour'; return; }
      if (cle === 'qualite') { rg.qualite = val; if (val !== 'auto') S.qualite = clamp(+val, 0, 2); redimensionner(); cibles = null; return; }
      if (cle === 'duree-jour') { rg[cle] = clamp(+val, 2, 120); if (monde) monde.reglages.dureeJour = rg[cle]; return; }
      if (cle === 'taille') { const v = clamp(+val, 1, 6); if (v !== rg.taille) { rg.taille = v; if (monde && monde.T0.type !== 'pont') chargerScene(S.scene, true); } return; }
      if (cle === 'population') { rg.population = clamp(+val, 0.25, 2); if (monde) { monde.reglages.population = rg.population; for (const co of monde.colonies) { const n0 = monde.sc.terrain.nids[co.index]; if (n0) co.cible = Math.max(20, Math.round(n0.ouvrieres * rg.population * Math.pow(monde.taille, 0.55))); } } return; }
      if (cle === 'heure') { rg.heure = +val; if (monde) { monde.reglages.heure = rg.heure; monde.heure = rg.heure; FOU.terrain.calculerCiel(monde); } return; }
      if (cle === 'cycle') { rg.cycle = !!val; if (monde) monde.reglages.cycle = rg.cycle; return; }
      if (cle === 'evenements') { rg.evenements = !!val; if (monde) monde.reglages.evenements = rg.evenements; return; }
      if (cle === 'odeur') { rg.odeur = clamp(+val, 0.2, 4); if (monde) monde.reglages.odeur = rg.odeur; return; }
      if (cle === 'branches' || cle === 'retard') { rg[cle] = cle === 'retard' ? !!val : (val === 'egal' ? 'egal' : 'inegal'); if (monde) monde.reglages[cle] = rg[cle]; return; }
      if (cle === 'vitesse') { rg.vitesse = clamp(+val || 1, 0.1, 10); return; }
      if (cle === 'partage') { rg.partage = clamp(+val, 0.2, 0.8); return; }
      rg[cle] = val;
    };
    inst.reglage = (cle) => cle === 'ambiance' ? S.ambiance : S.reglages[cle];
    inst.action = (nom, p) => { if (api) api.declencher(nom, p); };
    inst.etat = () => monde ? etat() : null;
    inst.exporter = () => monde ? { version: 1, scene: S.scene, vue: S.vue, ambiance: S.ambiance, reglages: Object.assign({}, S.reglages), heure: monde.heure, jour: monde.jour, graine: monde.graine,
      colonies: monde.colonies.map(c => ({ espece: c.espece, reserve: Math.round(c.reserve), total: c.total, livraisons: c.livraisons })) } : null;
    inst.importer = (o) => {
      if (!o || typeof o !== 'object') return;
      if (o.reglages) for (const k in o.reglages) if (k in S.reglages) S.reglages[k] = o.reglages[k];
      if (o.ambiance) S.ambiance = o.ambiance;
      if (o.graine != null) S.graine = o.graine;
      if (o.scene) chargerScene(o.scene, false);
      if (monde && o.heure != null) { monde.heure = o.heure; monde.jour = o.jour || 1; FOU.terrain.calculerCiel(monde); }
      if (o.vue) changerVue(o.vue, false);
      if (monde && o.colonies) o.colonies.forEach((c, k) => { if (monde.colonies[k] && monde.colonies[k].espece === c.espece) monde.colonies[k].reserve = c.reserve || monde.colonies[k].reserve; });
    };
    inst.ecranVersMonde = (x, y) => ecranVersMonde(x, y);
    inst.mondeVersEcran = (x, y, vue) => versEcranDe(null, x, y, vue === 'coupe' ? 'coupe' : 'dessus');
    inst.photo = () => { dessiner(); try { return canvas.toDataURL('image/png'); } catch (e) { return null; } };
    inst.detruire = () => { detruit = true; if (cuiseur) cuiseur.terminate(); cuiseur = null; inst.arreter(); window.removeEventListener('resize', redimensionner); };
    inst._monde = () => monde; inst._R = R;

    // ---------- Démarrage ----------
    if (gl) { try { initGL(); } catch (e) { console.warn('[fourmilière] WebGL 2 indisponible, repli 2D', e); gl = null; R.gl = null; } }
    if (opts.vue) S.vueDemandee = opts.vue;
    redimensionner();
    chargerScene(S.scene, false);
    if (opts.pointeurs !== false) ecouter();
    window.addEventListener('resize', redimensionner);
    return inst;
  }

  FOU.creer = creer;
})(window.FOU = window.FOU || {});

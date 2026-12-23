/* Voyages — les ondes dans l'eau (global ONDES) : un solveur d'eau peu profonde sur le GPU, à fonds modifiables. Brique générique.
   Équations de Saint-Venant (eau peu profonde) sous la forme « inertielle » de Bates et al. (2010) avec la diffusion
   de de Almeida et al. (2012) : grille décalée (hauteur d'eau au centre des cases, débits sur les faces), frottement de
   Manning semi-implicite, profondeur d'écoulement prise au-dessus du plus haut des deux fonds (la côte se mouille et
   s'assèche d'elle-même : le tsunami monte sur la plage, la marée envahit l'estran), débits bornés pour que la hauteur
   ne devienne jamais négative. Vitesse des vagues √(g·h) : elles ralentissent et se resserrent en arrivant sur le haut-fond,
   se courbent vers la côte (réfraction), contournent une digue (diffraction), interfèrent derrière deux fentes.
   Ce que le modèle ne fait pas : la dispersion des vagues courtes et le déferlement (l'écume le figure).
   Références : P. D. Bates, M. S. Horritt, T. J. Fewtrell, « A simple inertial formulation of the shallow water equations
   for efficient two-dimensional flood inundation modelling », J. Hydrology 387 (2010) ; G. A. M. de Almeida, P. Bates,
   J. E. Freer, M. Souvignet, « Improving the stability of a simple formulation of the shallow water equations for 2-D
   flood modeling », Water Resources Research 48 (2012). Code écrit pour Voyages (GPL-3.0).
   Dépend de : gl/gl.js (VGL).

   const O = ONDES.creer(C, { nx: 256, ny: 320, longueur: 60, niveau: 0, scene: 'plage' })
   O.pas(dtImage)           // avance la simulation (sous-pas automatiques, vitesse × O.vitesse)
   O.toucher({ outil, u, v, rayon, force, du, dv })   // outils : goutte, pousser, relever, creuser, lisser, eau, vague
   O.scene(nom)  O.batteur({ amplitude, periode })  O.pluie(intensité)  O.redimensionner(nx, ny)
   O.etat → { S (hauteur, fond, écume, mouillé), Q (débits), N (pentes, caustique, écume) }  O.prepare()  O.mesure()
   ONDES.SCENES — détails : NOTES.md */
(function () {
  'use strict';

  const G = 9.81;

  // scènes : longueur du bassin (m), niveau de repos, profondeur maximale (pour le pas de temps), vitesse, exagération du relief à l'écran,
  // profondeur de référence pour la couleur de l'eau, frottement de Manning
  const SCENES = {
    bassin: { nom: 'Bassin', vague: .05, longueur: 6, hmax: 0.5, vitesse: 1, exag: 3, dref: 1.0, manning: 0.008, theta: 0.92, ouvert: false, batteur: null },
    plage: { nom: 'Plage', vague: .7, longueur: 60, hmax: 3.6, vitesse: 2.2, exag: 2.6, dref: 2.2, manning: 0.014, theta: 0.9, ouvert: true, batteur: { amplitude: 0.42, periode: 4.6 } },
    lagon: { nom: 'Lagon', vague: 4, longueur: 1600, hmax: 48, vitesse: 9, exag: 4.5, dref: 16, manning: 0.02, theta: 0.9, ouvert: true, batteur: null },
    port: { nom: 'Port', vague: 1.2, longueur: 160, hmax: 7, vitesse: 2.6, exag: 3, dref: 5, manning: 0.015, theta: 0.9, ouvert: true, batteur: { amplitude: 0.45, periode: 7 } },
    fentes: { nom: 'Deux fentes', vague: .12, longueur: 24, hmax: 1.2, vitesse: 1.4, exag: 3, dref: 0.9, manning: 0.006, theta: 0.95, ouvert: true, batteur: { amplitude: 0.08, periode: 1.15 } },
    baie: { nom: 'Baie', vague: 8, longueur: 6000, hmax: 140, vitesse: 26, exag: 3.5, dref: 50, manning: 0.025, theta: 0.88, ouvert: true, batteur: null },
  };
  const IDS = { bassin: 0, plage: 1, lagon: 2, port: 3, fentes: 4, baie: 5 };

  const HEAD = `#version 300 es
precision highp float; precision highp int; in vec2 vUv;
`;
  // lecture bornée d'une case
  const LIRE = `
ivec2 TAILLE;
vec4 S_(sampler2D s, ivec2 p){ return texelFetch(s, clamp(p, ivec2(0), TAILLE - 1), 0); }
`;
  // fond de chaque scène (mètres, fonction de u ∈ [0,1] en travers et v ∈ [0, A] du rivage vers le large)
  const FS_FOND = HEAD + `out vec4 o;
uniform int uScene; uniform vec2 uTaille; uniform float uH0, uL;
` + VGL_HASH() + `
float hn(vec2 p){ return hash12(p); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hn(i),hn(i+vec2(1,0)),u.x), mix(hn(i+vec2(0,1)),hn(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*vn(p); p=p*2.03+vec2(17.1,9.7); a*=.5; } return v; }
float galets(vec2 p, float n){ vec2 g = p * n; vec2 i = floor(g); float m = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 c = i + vec2(x, y); vec2 h = hash22(c); vec2 q = c + .2 + .6 * h;
    float r = .25 + .3 * hash12(c + 7.); float d = length(g - q) / r; m = max(m, (1. - d * d) * step(.55, hash12(c + 3.1))); }
  return max(m, 0.); }
float fond(vec2 uv, float A){
  float u = uv.x, v = uv.y;
  if (uScene == 0){ // bassin : cuvette arrondie, galets au fond
    float bord = min(min(u, 1. - u), min(v, A - v));
    float b = -.42 + .44 * rampe(.09, 0., bord) + .04 * fbm(uv * 3.);
    b += .018 * galets(uv + .13 * fbm(uv * 7.), 14.) + .01 * fbm(uv * 30.);
    return b;
  }
  if (uScene == 1){ // plage : pente du large (v grand) au sable (v petit), rides de sable, deux rochers
    float b = mix(.7, -3.2, smoothstep(.0, A * .95, v + .03 * sin(u * 9.)));
    b += .7 * rampe(.16, .0, v);
    b += .025 * sin(v * 120. + 6. * fbm(uv * 4.)) * smoothstep(.06, .3, v) * rampe(A, A * .4, v);
    b += .25 * fbm(uv * 6.) - .12;
    b += 2.4 * rampe(.07, .0, length((uv - vec2(.27, A * .42)) * vec2(1., 1.4))) * (.7 + .3 * fbm(uv * 40.));
    b += 1.9 * rampe(.05, .0, length(uv - vec2(.74, A * .3))) * (.7 + .3 * fbm(uv * 40.));
    return b;
  }
  if (uScene == 2){ // lagon : île haute au centre, platier, couronne de récif, passe, océan profond
    vec2 c = vec2(.5, A * .5); vec2 d = uv - c; float r = length(d * vec2(1., 1.05)) / min(.5, A * .5);
    float a = atan(d.y, d.x);
    float ile = 9. * exp(-pow(abs(r / .23), 2.)) * (.7 + .6 * fbm(uv * 5.)) + 2.5 * exp(-pow(abs(r / .3), 2.));
    float recif = 5.6 * exp(-pow(abs((r - .62 - .03 * sin(a * 5.) - .02 * fbm(uv * 9.)) / .06), 2.));
    float passe = exp(-pow(abs((a - 2.2) / .12), 2.)) * exp(-pow(abs((r - .62) / .12), 2.));
    float b = mix(-6., -46., smoothstep(.62, .95, r)) + ile + recif * (1. - passe) - 4. * passe;
    b = max(b, -46.) + 1.5 * fbm(uv * 12.) - .8;
    return b;
  }
  if (uScene == 3){ // port : jetée percée d'une passe, plage au fond, quai à droite
    float b = mix(1.2, -6.5, smoothstep(.0, A * .9, v));
    float jetee = rampe(.012, .004, abs(v - A * .55)) * (1. - rampe(.045, .035, abs(u - .5)));
    float quai = smoothstep(.86, .9, u) * rampe(A * .55, A * .5, v);
    b = mix(b, 1.6, max(jetee, quai));
    b += .3 * fbm(uv * 8.) - .15;
    return b;
  }
  if (uScene == 4){ // deux fentes : fond plat, un mur percé de deux fentes
    float b = -1. + .03 * fbm(uv * 10.);
    float mur = rampe(.01, .004, abs(v - A * .62));
    float f1 = rampe(.032, .026, abs(u - .38)), f2 = rampe(.032, .026, abs(u - .62));
    b = mix(b, .4, mur * (1. - max(f1, f2)));
    b = mix(b, .3, rampe(.03, .0, v));
    return b;
  }
  // baie : côte découpée, deux caps, une vallée, plateau puis grand fond
  float cote = .2 + .05 * sin(u * 11.) + .07 * rampe(.12, .0, abs(u - .18)) + .08 * rampe(.1, .0, abs(u - .82)) - .1 * rampe(.07, .0, abs(u - .52));
  float s = v - cote * A;
  float b = s < 0. ? 26. * smoothstep(0., .8, -s / A) * (.6 + .6 * fbm(uv * 4.)) + 1.5 : -mix(2., 140., smoothstep(.0, A * .55, s));
  b += 10. * (fbm(uv * 7.) - .5) * smoothstep(.0, .2, -s / A + .02);
  b -= 9. * (1. - smoothstep(.0, .06, abs(u - .52))) * smoothstep(.0, .25 * A, -s);   // vallée
  return b;
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  float A = uTaille.y / uTaille.x;
  vec2 uv = (vec2(p) + .5) / uTaille.x;
  float b = fond(uv, A);
  float d = max(0., uH0 - b);
  o = vec4(d, b, 0., d > .001 ? 1. : 0.);
}`;

  function VGL_HASH() { return window.VGL ? VGL.GLSL.hash + VGL.GLSL.rampe : ''; }

  // pas 1 : débits sur les faces (droite et haut de chaque case)
  const FS_FLUX = HEAD + LIRE + `out vec4 o;
uniform sampler2D uS, uQ; uniform vec2 uTaille; uniform float uDt, uDx, uG, uN, uTheta, uAmort;
uniform vec4 uPousse[4]; uniform vec4 uPousseV[4]; uniform int uNP;   // centre (cases) et rayon ; vitesse (m/s)
uniform float uEponge;   // largeur de la bande absorbante (cases), 0 : murs
float faceQ(float q, float qa, float qb, float Hc, float Hn, float bc, float bn, float dc, float dn){
  float hf = max(Hc, Hn) - max(bc, bn);
  if (hf <= 1e-4) return 0.;
  float qm = uTheta * q + (1. - uTheta) * .5 * (qa + qb);
  float qn = (qm - uG * hf * uDt * (Hn - Hc) / uDx) / (1. + uG * uDt * uN * uN * abs(q) / pow(hf, 7. / 3.));
  // jamais plus que ce que la case peut donner en un pas (au plus quatre faces sortantes)
  float lim = .249 * uDx / uDt;
  return clamp(qn, -dn * lim, dc * lim);
}
void main(){
  TAILLE = ivec2(uTaille);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 c = S_(uS, p), e = S_(uS, p + ivec2(1, 0)), n = S_(uS, p + ivec2(0, 1));
  vec4 q = S_(uQ, p);
  float Hc = c.x + c.y;
  float qx = 0., qy = 0.;
  if (p.x < TAILLE.x - 1) qx = faceQ(q.x, S_(uQ, p - ivec2(1, 0)).x, S_(uQ, p + ivec2(1, 0)).x, Hc, e.x + e.y, c.y, e.y, c.x, e.x);
  if (p.y < TAILLE.y - 1) qy = faceQ(q.y, S_(uQ, p - ivec2(0, 1)).y, S_(uQ, p + ivec2(0, 1)).y, Hc, n.x + n.y, c.y, n.y, c.x, n.x);
  // le doigt qui pousse l'eau
  for (int i = 0; i < 4; i++){
    if (i >= uNP) break;
    vec2 dd = vec2(p) + .5 - uPousse[i].xy; float r = uPousse[i].z;
    float k = exp(-dot(dd, dd) / (r * r)) * uPousse[i].w;
    qx += k * uPousseV[i].x * max(c.x, 0.) * uDt * 6.;
    qy += k * uPousseV[i].y * max(c.x, 0.) * uDt * 6.;
  }
  // amortissement global et bande absorbante au large (mer ouverte)
  float am = uAmort;
  if (uEponge > 0.){
    float bord = min(min(float(p.x), uTaille.x - 1. - float(p.x)), uTaille.y - 1. - float(p.y));
    am += 2.2 * pow(clamp(1. - bord / uEponge, 0., 1.), 2.);
  }
  float k = 1. / (1. + am * uDt);
  o = vec4(qx * k, qy * k, 0., 0.);
}`;

  // pas 2 : hauteur d'eau (conservation), écume transportée, mémoire du mouillé
  const FS_HAUTEUR = HEAD + LIRE + `out vec4 o;
uniform sampler2D uS, uQ; uniform vec2 uTaille; uniform float uDt, uDx, uG, uH0, uEponge, uEcume;
uniform vec4 uBatteur;   // amplitude (m), pulsation (rad/s), temps (s), largeur (cases) ; amplitude 0 : arrêté
float ecumeEn(vec2 x){ // lecture bilinéaire de l'écume (case flottante)
  x -= .5; ivec2 i = ivec2(floor(x)); vec2 f = fract(x);
  float a = S_(uS, i).z, b = S_(uS, i + ivec2(1, 0)).z, c = S_(uS, i + ivec2(0, 1)).z, d = S_(uS, i + ivec2(1, 1)).z;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
void main(){
  TAILLE = ivec2(uTaille);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = S_(uS, p);
  vec4 q = S_(uQ, p);
  float qw = p.x > 0 ? S_(uQ, p - ivec2(1, 0)).x : 0.;
  float qs = p.y > 0 ? S_(uQ, p - ivec2(0, 1)).y : 0.;
  float d = max(0., s.x + uDt / uDx * (qw - q.x + qs - q.y));
  // batteur : une bande au large où l'eau est ajoutée puis retirée au rythme de la houle (source de masse de moyenne nulle,
  // Wei et Kirby 1999) : elle lève des vagues d'amplitude a des deux côtés ; celles qui partent vers le large meurent dans la bande absorbante
  if (uBatteur.x > 0.){
    float y0 = uTaille.y - 1. - uEponge - 2. * uBatteur.w, y = (float(p.y) - y0) / uBatteur.w;
    float h0 = max(uH0 - s.y, .05), c = sqrt(uG * h0);
    float debit = 2. * uBatteur.x * c * cos(uBatteur.y * uBatteur.z) * smoothstep(0., 3., uBatteur.z);
    d = max(0., d + uDt * debit * exp(-y * y) / (uBatteur.w * uDx * 1.7725));
  }
  // bande absorbante : la surface revient doucement au niveau du large
  if (uEponge > 0.){
    float bord = min(min(float(p.x), uTaille.x - 1. - float(p.x)), uTaille.y - 1. - float(p.y));
    float w = pow(clamp(1. - bord / uEponge, 0., 1.), 2.);
    d = mix(d, max(0., uH0 - s.y), 1. - exp(-uDt * 1.6 * w));
  }
  // vitesse au centre de la case
  vec2 u = d > .002 ? vec2(qw + q.x, qs + q.y) * .5 / d : vec2(0.);
  float c0 = sqrt(uG * max(d, 1e-4));
  float fr = length(u) / c0;
  // écume : vague raide (pente de la surface) ou écoulement rapide en eau mince (nombre de Froude), puis transport et oubli
  vec4 e = S_(uS, p + ivec2(1, 0)), w_ = S_(uS, p - ivec2(1, 0)), n = S_(uS, p + ivec2(0, 1)), so = S_(uS, p - ivec2(0, 1));
  vec2 gH = vec2(e.x + e.y - w_.x - w_.y, n.x + n.y - so.x - so.y) / (2. * uDx);
  float tous = min(min(e.x, w_.x), min(n.x, so.x)) > .003 ? 1. : 0.;
  float raide = smoothstep(.07, .22, length(gH)) * tous;
  float gen = max(smoothstep(.6, 1.2, fr) * smoothstep(.002, .02, d), raide) * .7;
  if (uEponge > 0.){
    float yf = uTaille.y - 1. - uEponge - (uBatteur.x > 0. ? 5. * uBatteur.w : 0.);
    gen *= (1. - smoothstep(yf - 3., yf, float(p.y))) * smoothstep(0., uEponge, min(float(p.x), uTaille.x - 1. - float(p.x)));
  }
  float f = ecumeEn(vec2(p) + .5 - u * uDt / uDx);
  f = min(1., f * exp(-uDt / 3.2) + gen * uDt * 2.5 * uEcume);
  if (d < .0005) f *= .9;
  float mouille = d > .003 ? 1. : s.w * exp(-uDt / 25.);
  o = vec4(d, s.y, f, mouille);
}`;

  // gestes appliqués à l'état (une fois par image) : goutte, relever, creuser, lisser, eau, vague
  const FS_GESTE = HEAD + LIRE + `out vec4 o;
uniform sampler2D uS; uniform vec2 uTaille; uniform float uDx, uG, uH0;
uniform vec4 uGeste[8]; uniform vec4 uGesteB[8]; uniform int uNG;   // (x, y, rayon en cases, force) ; (type, dt, dir x, dir y)
void main(){
  TAILLE = ivec2(uTaille);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = S_(uS, p);
  float d = s.x, b = s.y;
  for (int i = 0; i < 8; i++){
    if (i >= uNG) break;
    vec4 g = uGeste[i], h = uGesteB[i];
    vec2 dd = vec2(p) + .5 - g.xy; float r = max(g.z, .8), r2 = dot(dd, dd) / (r * r);
    float k = exp(-r2);
    int t = int(h.x + .5);
    if (t == 0){ // goutte : un creux entouré d'un bourrelet, volume nul (chapeau mexicain)
      d = max(0., d - g.w * (1. - r2) * exp(-r2));
    } else if (t == 1){ b += g.w * k * h.y; }          // relever le fond (l'eau posée dessus monte avec lui)
    else if (t == 2){ b -= g.w * k * h.y; }          // creuser
    else if (t == 3){ // lisser le fond vers la moyenne voisine
      float m = 0.; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) m += S_(uS, p + ivec2(x, y)).y;
      b = mix(b, m / 25., clamp(k * h.y * 6. * g.w, 0., 1.));
    } else if (t == 4){ d += g.w * k * h.y; }          // verser de l'eau
    else if (t == 5){ // vague : une bande d'eau surélevée sur toute la largeur (le débit est posé à part)
      float x = float(p.y) + .5 - g.y;
      d += g.w * exp(-x * x / (r * r)) * step(.001, d);
    }
  }
  o = vec4(max(d, 0.), b, s.z, s.w);
}`;
  // débit initial d'une vague qui part vers le rivage : q = a·√(g·h)
  const FS_VAGUEQ = HEAD + LIRE + `out vec4 o;
uniform sampler2D uS, uQ; uniform vec2 uTaille; uniform float uG; uniform vec4 uV;   // y (cases), rayon, amplitude
void main(){
  TAILLE = ivec2(uTaille);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 s = S_(uS, p), q = S_(uQ, p);
  float x = float(p.y) + 1. - uV.x;
  float a = uV.z * exp(-x * x / (uV.y * uV.y));
  float h = max(s.x, 0.);
  o = vec4(q.x, q.y - a * sqrt(uG * max(h, 1e-3)) * step(.01, h), 0., 0.);
}`;

  // préparation du rendu (une fois par image) : pente de la surface, caustique au fond, écume
  const FS_PREP = HEAD + LIRE + `out vec4 o;
uniform sampler2D uS; uniform vec2 uTaille; uniform float uDx, uRelief; uniform vec3 uSoleil;
vec2 pente(ivec2 p){
  vec4 e = S_(uS, p + ivec2(1, 0)), w = S_(uS, p - ivec2(1, 0)), n = S_(uS, p + ivec2(0, 1)), s = S_(uS, p - ivec2(0, 1));
  // au bord de l'eau, la surface sèche prend la hauteur de l'eau voisine (pas de faux talus)
  vec4 c = S_(uS, p); float Hc = c.x + c.y;
  float He = e.x > .001 ? e.x + e.y : Hc, Hw = w.x > .001 ? w.x + w.y : Hc, Hn = n.x > .001 ? n.x + n.y : Hc, Hs = s.x > .001 ? s.x + s.y : Hc;
  return vec2(He - Hw, Hn - Hs) / (2. * uDx);
}
// point d'arrivée au fond du rayon de soleil réfracté par la surface, en cases
vec2 arrivee(ivec2 p){
  vec2 g = pente(p) * uRelief;
  vec3 n = normalize(vec3(-g.x, 1., -g.y));
  vec3 r = refract(-uSoleil, n, 1. / 1.333);
  float d = S_(uS, p).x;
  return vec2(p) + r.xz / max(.2, -r.y) * d / uDx;
}
void main(){
  TAILLE = ivec2(uTaille);
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 g = pente(p);
  // la lumière se concentre là où les rayons voisins se rapprochent : 1 / aire du petit quadrilatère d'arrivée
  vec2 ax = (arrivee(p + ivec2(1, 0)) - arrivee(p - ivec2(1, 0))) * .5;
  vec2 ay = (arrivee(p + ivec2(0, 1)) - arrivee(p - ivec2(0, 1))) * .5;
  float aire = abs(ax.x * ay.y - ax.y * ay.x);
  float caus = clamp(1. / max(aire, .08), 0., 7.);
  vec4 s = S_(uS, p);
  if (s.x < .002) caus = 1.;
  o = vec4(g, caus, s.z);
}`;
  // changement de définition : l'état est repris à la nouvelle taille
  const FS_REECH = HEAD + `out vec4 o; uniform sampler2D uS; uniform vec2 uAvant, uApres;
void main(){ vec2 x = (gl_FragCoord.xy) / uApres * uAvant - .5; ivec2 i = ivec2(floor(x)); vec2 f = fract(x); ivec2 M = ivec2(uAvant) - 1;
  vec4 a = texelFetch(uS, clamp(i, ivec2(0), M), 0), b = texelFetch(uS, clamp(i + ivec2(1, 0), ivec2(0), M), 0), c = texelFetch(uS, clamp(i + ivec2(0, 1), ivec2(0), M), 0), d = texelFetch(uS, clamp(i + ivec2(1, 1), ivec2(0), M), 0);
  o = mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }`;
  const FS_ZERO = HEAD + `out vec4 o; void main(){ o = vec4(0.); }`;

  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl;
    let P = {};
    function programmes() {
      P = {
        fond: C.programme(null, FS_FOND, 'ondes fond'), flux: C.programme(null, FS_FLUX, 'ondes flux'), hauteur: C.programme(null, FS_HAUTEUR, 'ondes hauteur'),
        geste: C.programme(null, FS_GESTE, 'ondes geste'), vagueq: C.programme(null, FS_VAGUEQ, 'ondes vague'), prep: C.programme(null, FS_PREP, 'ondes prep'),
        reech: C.programme(null, FS_REECH, 'ondes reech'), zero: C.programme(null, FS_ZERO, 'ondes zero'),
      };
    }
    programmes();
    const format = C.caps.cible32 ? 'rgba32f' : 'rgba16f';
    const O = {
      nx: opts.nx || 256, ny: opts.ny || 256, sceneNom: opts.scene || 'plage', vitesse: 1, temps: 0, pasFaits: 0, ecume: 1,
      niveau: 0, S: null, Q: null, N: null, format, P: null,
    };
    let sc = SCENES[O.sceneNom], batteur = null, pluie = 0, gestes = [], pousses = [], vagues = [], amort = 0.02;
    let longueur = sc.longueur;
    const dx = () => longueur / O.nx;

    function cibles() {
      for (const x of [O.S, O.Q, O.N]) if (x) C.liberer(x);
      O.S = C.double(O.nx, O.ny, { format, filtre: 'proche' });
      O.Q = C.double(O.nx, O.ny, { format, filtre: 'proche' });
      O.N = C.cible(O.nx, O.ny, { format: 'rgba16f', filtre: 'lineaire' });
    }
    function scene(nom, o) {
      o = o || {};
      if (SCENES[nom]) O.sceneNom = nom;
      sc = SCENES[O.sceneNom];
      longueur = sc.longueur; O.vitesse = sc.vitesse; O.niveau = 0; amort = 0.02; O.temps = 0;
      batteur = sc.batteur && o.batteur !== false ? Object.assign({}, sc.batteur) : null;
      if (!O.S) cibles();
      C.passe(P.fond, O.S, { uScene: IDS[O.sceneNom], uTaille: [O.nx, O.ny], uH0: O.niveau, uL: longueur });
      C.passe(P.zero, O.Q, {}); C.passe(P.zero, O.Q, {});
      prepare();
    }
    function redimensionner(nx, ny) {
      nx = Math.max(32, nx | 0); ny = Math.max(32, ny | 0);
      if (nx === O.nx && ny === O.ny && O.S) return;
      if (!O.S) { O.nx = nx; O.ny = ny; cibles(); scene(O.sceneNom); return; }
      const ancien = O.S, av = [O.nx, O.ny];
      O.S = null; const Qa = O.Q, Na = O.N; O.Q = O.N = null;
      O.nx = nx; O.ny = ny;
      const S = C.double(nx, ny, { format, filtre: 'proche' });
      C.passe(P.reech, S, { uS: ancien, uAvant: av, uApres: [nx, ny] });
      C.liberer(ancien); C.liberer(Qa); C.liberer(Na);
      O.S = S; O.Q = C.double(nx, ny, { format, filtre: 'proche' }); O.N = C.cible(nx, ny, { format: 'rgba16f', filtre: 'lineaire' });
      C.passe(P.zero, O.Q, {}); C.passe(P.zero, O.Q, {});
      prepare();
    }

    // un geste du doigt ; u en travers (0..1), v du rivage vers le large (0..A) ; rayon en fraction de la largeur
    function toucher(g) {
      const cx = g.u * O.nx, cy = g.v * O.nx, r = Math.max(1, (g.rayon || 0.03) * O.nx);
      const f = g.force != null ? g.force : 1;
      const h = sc.hmax;
      switch (g.outil) {
        case 'goutte': gestes.push([cx, cy, r * 0.6, 0.06 * h * f, 0, 0]); break;
        case 'relever': gestes.push([cx, cy, r, 0.9 * h * f, 1, g.dt || 1 / 60]); break;
        case 'creuser': gestes.push([cx, cy, r, 0.9 * h * f, 2, g.dt || 1 / 60]); break;
        case 'lisser': gestes.push([cx, cy, r, f, 3, g.dt || 1 / 60]); break;
        case 'eau': gestes.push([cx, cy, r, 0.5 * h * f, 4, g.dt || 1 / 60]); break;
        case 'vague': { // une bande au large, sur toute la largeur
          const y = (g.v != null ? g.v : O.ny / O.nx * 0.85) * O.nx, a = (g.amplitude != null ? g.amplitude : (sc.vague || 0.12 * h)) * f;
          gestes.push([0, y, Math.max(3, 0.035 * O.nx), a, 5, 0]); vagues.push([y, Math.max(3, 0.035 * O.nx), a]); break;
        }
        case 'pousser': pousses.push([cx, cy, r, f, (g.du || 0) * longueur, (g.dv || 0) * longueur]); break;
        default: break;
      }
    }

    function pas(dtImage) {
      if (C.perdu || !O.S) return;
      const d = dx();
      const hm = sc.hmax * 1.25 + Math.abs(O.niveau);
      const dtMax = 0.42 * d / Math.sqrt(G * hm);
      let simDt = Math.min(0.1, dtImage) * O.vitesse;
      let n = Math.min(12, Math.max(1, Math.ceil(simDt / dtMax)));
      const dt = simDt / n;
      // pluie : quelques gouttes par image
      if (pluie > 0) {
        const k = pluie * dtImage * 40 * (O.nx / 256);
        for (let i = 0; i < k || Math.random() < k - i; i++) {
          toucher({ outil: 'goutte', u: Math.random(), v: Math.random() * O.ny / O.nx, rayon: 0.006 + Math.random() * 0.01, force: 0.25 + Math.random() * 0.5 });
          if (i > 6) break;
        }
      }
      // gestes (une fois par image)
      if (gestes.length) {
        const A = new Float32Array(32), B = new Float32Array(32), m = Math.min(8, gestes.length);
        for (let i = 0; i < m; i++) { const g = gestes[i]; A.set([g[0], g[1], g[2], g[3]], i * 4); B.set([g[4], g[5], 0, 0], i * 4); }
        C.passe(P.geste, O.S, { uS: O.S, uTaille: [O.nx, O.ny], uDx: d, uG: G, uH0: O.niveau, uGeste: A, uGesteB: B, uNG: m });
        gestes = gestes.slice(m);
      }
      for (const v of vagues) C.passe(P.vagueq, O.Q, { uS: O.S, uQ: O.Q, uTaille: [O.nx, O.ny], uG: G, uV: [v[0], v[1], v[2], 0] });
      vagues = [];
      const PA = new Float32Array(16), PV = new Float32Array(16), np = Math.min(4, pousses.length);
      for (let i = 0; i < np; i++) { const g = pousses[i]; PA.set([g[0], g[1], g[2], g[3]], i * 4); PV.set([g[4], g[5], 0, 0], i * 4); }
      pousses = [];

      // largeur de la bande source : un quart de longueur d'onde (sinon l'eau retirée ne revient pas assez vite et la bande s'assèche)
      const lambda = batteur ? Math.sqrt(G * sc.hmax * 0.85) * batteur.periode : 0;
      const w = batteur ? [batteur.amplitude, 2 * Math.PI / batteur.periode, 0, Math.min(O.ny * 0.1, Math.max(3, 0.22 * lambda / d))] : [0, 0, 0, 0];
      // bande absorbante : au moins une demi-longueur d'onde du batteur (sinon la houle s'y réfléchit)
      const eponge = sc.ouvert ? Math.round(Math.min(O.ny * 0.2, Math.max(O.nx * 0.05, 4, 0.5 * lambda / d))) : 0;
      const commun = { uTaille: [O.nx, O.ny], uDt: dt, uDx: d, uG: G };
      for (let i = 0; i < n; i++) {
        O.temps += dt; w[2] = O.temps;
        C.passe(P.flux, O.Q, Object.assign({ uS: O.S, uQ: O.Q, uN: sc.manning, uTheta: sc.theta, uAmort: amort, uPousse: PA, uPousseV: PV, uNP: i === 0 ? np : 0, uEponge: eponge }, commun));
        C.passe(P.hauteur, O.S, Object.assign({ uS: O.S, uQ: O.Q, uH0: O.niveau, uEponge: eponge, uEcume: O.ecume, uBatteur: w }, commun));
      }
      O.pasFaits += n; O.dt = dt; O.sousPas = n;
    }
    let soleil = [0.45, 0.8, -0.4];
    function prepare(s, relief) {
      if (s) soleil = s;
      const l = Math.hypot(soleil[0], soleil[1], soleil[2]);
      C.passe(P.prep, O.N, { uS: O.S, uTaille: [O.nx, O.ny], uDx: dx(), uRelief: relief || sc.exag, uSoleil: [soleil[0] / l, soleil[1] / l, -soleil[2] / l] });   // le monde compte z vers le large en négatif, la grille en positif
    }
    // bilan (essais) : volume d'eau, hauteurs extrêmes, part mouillée
    function mesure() {
      const a = C.lire(O.S);
      let vol = 0, hmin = 1e9, hmax = -1e9, mouille = 0, ecume = 0;
      const n = O.nx * O.ny, d2 = dx() * dx();
      for (let i = 0; i < n; i++) {
        const dd = a[i * 4], b = a[i * 4 + 1];
        vol += dd * d2; if (dd > 0.002) { mouille++; const H = dd + b; if (H < hmin) hmin = H; if (H > hmax) hmax = H; }
        ecume += a[i * 4 + 2];
      }
      return { volume: vol, surfaceMin: hmin, surfaceMax: hmax, mouille: mouille / n, ecume: ecume / n, sousPas: O.sousPas, dt: O.dt };
    }
    O.P = P;
    // (getOwnPropertyDescriptors : Object.assign figerait les accesseurs à leur valeur du moment)
    Object.defineProperties(O, Object.getOwnPropertyDescriptors({
      scene, redimensionner, toucher, pas, prepare, mesure,
      batteur(b) { batteur = b && b.amplitude > 0 ? Object.assign({ periode: 5 }, b) : null; return batteur; },
      get batteurActif() { return !!batteur; },
      get amplitudeBatteur() { return batteur ? batteur.amplitude : 0; },
      pluie(x) { pluie = Math.max(0, +x || 0); },
      amortir(x) { amort = Math.max(0, +x || 0); },
      niveauMer(h) { O.niveau = h; },
      get scn() { return sc; }, get longueur() { return longueur; }, get dx() { return dx(); }, get soleil() { return soleil; },
      restaurer() { programmes(); O.S = O.Q = O.N = null; O.P = P; cibles(); scene(O.sceneNom); },
      liberer() { for (const x of [O.S, O.Q, O.N]) C.liberer(x); for (const k in P) C.liberer(P[k]); },
    }));
    cibles();
    scene(O.sceneNom);
    return O;
  }

  window.ONDES = { creer, SCENES, G };
})();

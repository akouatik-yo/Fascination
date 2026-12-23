/* La Note qu'on peut ramasser — les grains : 40 000 à 150 000 billes suivies une par une sur le processeur graphique (global CY.grains).
   Le modèle, par pas de 1/60 s, en millimètres et en secondes :
   - un grain posé là où la plaque accélère moins que la pesanteur ne bouge pas (ω·v < g) : c'est la ligne nodale ;
   - ailleurs la plaque le lance à une vitesse de l'ordre de la vitesse locale de vibration v(x), dans une direction un peu au hasard
     (grains irréguliers) ; il vole, retombe, repart. Aucune force ne le pousse vers la figure : il fait de grands sauts là où ça
     vibre et de petits là où ça vibre peu, donc il finit par rester dans les zones calmes (marche au hasard à pas variable) ;
     s'y ajoute, là où ça vibre fort seulement, une faible dérive moyenne vers le calme (6 % de la vitesse des sauts) : convention ;
   - les grains s'entassent : la hauteur locale du tas h(x) (volume réel des grains, compacité 0,6) porte les grains, amortit les chocs
     dans l'épaisseur (une couche épaisse retombe en bloc : elle dissipe presque tout) et s'éboule au-delà de l'angle de repos ;
   - le long d'une ligne, un grain est calé entre ses voisins : il circule très peu ; et la vibration abaisse l'angle de repos, donc une
     bosse de la ligne s'étale lentement vers les creux ; enfin, au fond du sillon, entre deux versants qui vibrent, les grains serrés par ceux
     qui arrivent des deux côtés encaissent les chocs (vitesse de saut divisée par trois au plus). Choix de modèle, non mesurés : sans eux les
     lignes se trouaient là où la plaque garde un reste de mouvement (deux modes voisins qui se mêlent) ;
   - poudre très fine : l'air entraîné par la plaque l'emporte vers les ventres (Faraday 1831) : dérive inversée (uAir).
   Simplifications : un choc au plus par pas (les rebonds plus brefs sont regroupés), pas de choc grain contre grain en vol.
   Repères : Faraday, Phil. Trans. 121 (1831) ; I. Grabec, « Vibration driven random walk in a Chladni experiment », Phys. Lett. A 381 (2017)
   59-64 ; Abramian, Protière, Lazarus et Devauchelle, « Chladni patterns explained by the space-dependent diffusion of bouncing grains »,
   Phys. Rev. Research 7, L032001 (2025).
   Coût : sous 6 mm/s un saut ferait 2 micromètres de haut : le grain est tenu pour posé ; figure posée depuis 4 s, les frémissements de moins de 24 mm/s se font à tour de rôle ; tout est sur le processeur graphique ; un grain qui dort (posé, au calme, loin du doigt) sort du calcul après quatre lectures ;
   le champ, ses pentes et le tas sont préparés dans deux petites textures (« guide » et « tas »). */
(function () {
  'use strict';
  const CY = (window.CY = window.CY || {});
  const { TETE, LUMIERE } = CY.metal;
  const G = 9810;                                              // mm/s²
  const HASARD = `
uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
uint graine; float al(){ graine = pcg(graine); return float(graine >> 8u) / 16777216.; }
vec2 gauss2(){ float a = max(al(), 1e-5), b = al() * 6.2831853; return sqrt(-2. * log(a)) * vec2(cos(b), sin(b)); }
float hid(int id, uint k){ return float(pcg(uint(id) * 7u + k * 65537u) >> 8u) / 16777216.; }
`;
  // diamètre du grain : loi log-normale, bornée (un grain garde le sien toute sa vie)
  const TAILLE = `uniform float uDm, uEtal; uniform vec2 uFonte;                                  // fonte : quand la qualité baisse, les derniers grains rapetissent pendant que les autres grossissent
float diam(int id){ float a = hid(id, 1u), b = hid(id, 2u); float g = sqrt(-2. * log(max(a, 1e-4))) * cos(6.2831853 * b); return uDm * clamp(exp(uEtal * g), .45, 2.3) * clamp((uFonte.x - float(id)) / uFonte.y, 0., 1.); }
`;

  // le guide : vitesse de vibration, direction du calme, distance au bord ; refait seulement quand le champ ou la plaque changent
  const FS_GUIDE = TETE + `in vec2 vUv; out vec4 o; uniform sampler2D uF, uS; uniform float uE;
float v(vec2 u){ return length(texture(uF, u).xyz); }
void main(){ float c = v(vUv); vec2 e = vec2(uE, 0.), g = vec2(v(vUv + e.xy) - v(vUv - e.xy), v(vUv + e.yx) - v(vUv - e.yx)); float l = length(g); o = vec4(c, g / max(l, 1e-3) * smoothstep(0., .12 * c + .5, l), texture(uS, vUv).x); }`;

  const FS_PAS = TETE + HASARD + TAILLE + `
layout(location=0) out vec4 oP; layout(location=1) out vec4 oV;
uniform sampler2D uP, uV, uGu, uH, uS; uniform int uW, uG;
uniform float uVeille, uSeuil, uDt, uD, uOmega, uDerive, uAir, uTable, uVis, uBord, uVide, uChoc, uDissipe;
uniform vec4 uDoigt[2]; uniform vec4 uDoigtV[2];               // x0, y0, x1, y1 ; vx, vy, rayon, présent
uniform vec4 uVerse; uniform vec4 uVerseN;                     // x, y, rayon, hauteur ; premier, nombre, total, clonés depuis
vec2 uvP(vec2 p){ return p / (2. * uD) + .5; }
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy); int id = ij.y * uW + ij.x, n5 = int(uVerseN.z) / 5;
  vec4 P = texelFetch(uP, ij, 0), V = texelFetch(uV, ij, 0); graine = pcg(uint(id) ^ (uint(uG) * 1664525u));
  if (uVerseN.w > 0. && id >= int(uVerseN.w)){ int j = id % int(uVerseN.w); ivec2 q = ivec2(j % uW, j / uW); oP = texelFetch(uP, q, 0); oV = texelFetch(uV, q, 0); oP.xy += gauss2() * .15; return; }   // la qualité remonte : un grain se dédouble
  float etat = floor(V.w); int k = (4 - id % 5) * n5 + ((id / 5) * 7919) % n5 - int(uVerseN.x); if (k < 0) k += int(uVerseN.z);      // ordre du flacon : la réserve est un grain sur cinq
  bool verse = k < int(uVerseN.y) && etat != 1.;
  if (!verse && (etat == 0. || etat == 3.)){ oP = P; oV = V; return; }
  vec3 p = P.xyz, v = V.xyz; float rang = P.w, lueur = fract(V.w) * exp(-uDt / .55), d = diam(id), r = d * .5;
  if (verse){                                                  // versé : il sort du bec, un peu étalé dans la chute
    float a = al() * 6.2831853, q = sqrt(al()) * uVerse.z; vec2 b = uVerse.xy + q * vec2(cos(a), sin(a));
    if (uVerse.z > 30.) for (int i = 0; i < 12 && texture(uGu, uvP(b)).w > 2. - 14. * al(); i++) b = (vec2(al(), al()) * 2. - 1.) * uD;   // pluie : au-dessus de la plaque, presque sans déborder
    p = vec3(b, uVerse.w * (.35 + .65 * al())); v = vec3(gauss2() * 16., -260. * al() - 120.); etat = 1.; rang = al(); lueur = .3;
  } else if (uVide > .5 && etat == 1.) { etat = 4.; v.z = -60. * al(); }        // on change de plaque : son sable retourne au flacon
  if (etat == 1.){
    vec2 uv = uvP(p.xy); vec4 gu = texture(uGu, uv), ta = texture(uH, uv); float vit = gu.x, h = ta.x; vec2 gh = ta.yz, gv = gu.yz;
    if (v.z < 0. && p.z <= r + max(h - r, 0.) + .02 && v.z >= -2.01) v.z = 0.;      // il dormait
    float couche = h / d, sol = r + rang * max(h - r, 0.), pente = length(gh);
    float vc = vit * max(exp(-uDissipe * max(couche - .25, 0.)), .10) * (1. - ta.w * mix(.45, .72, smoothstep(.10, .50, couche))), gam = vc * uOmega / ${G}.; bool elu = float(pcg(uint(id * 31 + uG / 60)) >> 8u) / 16777216. < uVeille, agite = gam > 1. && vc > uSeuil && (elu || vc > 24.), vol = p.z > sol + .02 || v.z > 0.;
    float prox = 1e9; for (int i = 0; i < 2; i++) if (uDoigtV[i].w > .5){ vec2 a = uDoigt[i].xy, ab = uDoigt[i].zw - a; prox = min(prox, length(p.xy - a - ab * clamp(dot(p.xy - a, ab) / max(dot(ab, ab), 1e-4), 0., 1.)) - uDoigtV[i].z * 1.3); }
    bool frais = vit * uOmega > ${G}. * .12 && h > d * .3;       // le tas frémit
    if (!vol && !agite && pente < .5 && prox > 0. && gu.w < -r && dot(v.xy, v.xy) < .01 && !(frais && rang > .45 && elu)){ oP = vec4(p.xy, mix(p.z, sol, .5), rang); oV = vec4(0., 0., max(min(V.z, 0.) - .01, -2.), 1. + min(lueur, .98)); return; }   // il dort ; v.z < 0 compte ses pas de sommeil
    if (vol){ v.z -= ${G}. * uDt; v *= 1. - min(uAir * 9. * uDt, .5); p += v * uDt; }
    if (p.z <= sol + .02 && v.z <= 0.){                         // contact
      float choc = -v.z; p.z = vol ? sol : mix(p.z, sol, .5); v.xy *= .2; v.z = 0.;
      vec2 nl = length(gv) > .1 ? normalize(gv) : vec2(0.); float cale = nl == vec2(0.) ? 0. : smoothstep(.30, 1.0, couche);   // calé dans la ligne
      if (agite){
        float pousse = vc * (.30 + 1.15 * al());               // phase du choc au hasard
        v.z = pousse + min(choc, 900.) * .20;
        vec2 s = gauss2(); s -= (s - nl * dot(s, nl)) * cale * .90;
        v.xy += s * pousse * uChoc - gv * pousse * (uDerive * smoothstep(30., 110., vit) * (1. - ta.w) * (1. - cale) - uAir * 1.6);
        float tv = 2. * v.z / ${G}.; if (tv < uDt) { p.xy += v.xy * sqrt(tv * uDt); v.xy = vec2(0.); v.z = min(v.z, ${G}. * uDt * .5); }   // rebonds plus brefs que le pas, regroupés
        lueur = min(.98, lueur + pousse * .0024); rang = al() * .5 + rang * .5;
      } else if (choc > 60.) { v.z = choc * .20 * al(); v.xy += gauss2() * choc * .10; if (v.z < 25.) v.z = 0.; }
      // talus : au-delà de l'angle de repos le grain de surface roule ; la vibration fluidifie le tas
      float seuil = agite ? .22 : .55; vec2 b = vec2(0.);
      if (pente > seuil) b -= gh / pente * (min((pente - seuil) * 60., 45.) * (.3 + .7 * rang) * (.3 + al()) * uDt + d * .38 * gauss2().x);
      else if (frais) b += nl * d * .15 * gauss2().x;                                                      // ses grains se brassent en travers
      if (frais){ vec2 le = gh - nl * dot(gh, nl); b -= le * min(1., .12 / max(length(le), 1e-3)) * 30. * uDt * rang * smoothstep(.2, .6, couche); }   // la bosse s'étale le long de la ligne
      p.xy += b + (v.z > 0. ? vec2(0.) : v.xy * uDt);
    }
    // le doigt : il repousse les grains devant lui et sur les côtés
    bool pousse = false;
    if (prox < 6. && p.z < 16.) for (int i = 0; i < 2; i++) if (uDoigtV[i].w > .5){
      vec2 a = uDoigt[i].xy, b = uDoigt[i].zw, ab = b - a; float t = clamp(dot(p.xy - a, ab) / max(dot(ab, ab), 1e-4), 0., 1.); vec2 c = a + ab * t, q = p.xy - c; float R = uDoigtV[i].z * (.90 + .22 * hid(id, 5u)), l = length(q);
      if (l < R){ pousse = true; vec2 vd = uDoigtV[i].xy; float s = length(vd); vec2 n = l > .01 ? q / l : vec2(1., 0.); n = normalize(n + vd / (s + 40.) * 1.1 + .001);
        vec2 but = b + n * R * (1. + .10 * al()); p.xy = mix(p.xy, but, .8); v.xy = vd * (.25 + .5 * al()) + n * (20. + .12 * s) + gauss2() * s * .07; v.z = max(v.z, (.05 + .16 * al() * al()) * s); lueur = min(.98, lueur + .25 + s * .0006); }
    }
    // la vis est un obstacle ; le bord arrête les sauts, sauf quand on pousse au-delà
    if (uVis > 0.){ float l = length(p.xy); if (l < uVis + r && p.z < 3.){ vec2 n = p.xy / max(l, 1e-3); p.xy = n * (uVis + r); v.xy -= n * min(dot(v.xy, n), 0.) * 1.4; } }
    if (gu.w > -14. || abs(v.x) + abs(v.y) > 700.){ vec3 S = texture(uS, uvP(p.xy)).xyz;
      if (S.x > -r){ vec2 n = normalize(S.yz + 1e-5); if (pousse || uBord > .5 || S.x > 9.) { if (S.x > .3) etat = 2.; } else { p.xy -= n * (S.x + r) * 1.02; v.xy -= n * max(dot(v.xy, n), 0.) * 1.5; } } }
  } else {
    v.z -= ${G}. * uDt; v *= 1. - .4 * uDt; p += v * uDt;
    if (p.z < -uTable + r){ if (etat == 4.) { etat = 0.; p.z = -999.; v = vec3(0.); } else if (v.z < -260.){ v.z *= -.24 * al(); v.xy = v.xy * .5 + gauss2() * 26.; p.z = -uTable + r; } else { p.z = -uTable + r; v = vec3(0.); etat = 3.; } }
  }
  oP = vec4(p, rang); oV = vec4(v, etat + clamp(lueur, 0., .98));
}`;

  const LIRE = `uniform sampler2D uP, uV; uniform int uW; uniform float uD;
`;
  // volume des grains posés → épaisseur du tas. Un pixel par grain, à une demi-case près au hasard : la moyenne est la répartition bilinéaire, quatre fois moins chère
  const VS_TAS = TETE + HASARD + TAILLE + LIRE + `uniform float uN; uniform int uG; flat out float vM;
void main(){ ivec2 q = ivec2(gl_VertexID % uW, gl_VertexID / uW); vec4 P = texelFetch(uP, q, 0); float e = floor(texelFetch(uV, q, 0).w); gl_Position = vec4(9., 9., 0., 1.); gl_PointSize = 1.; vM = 0.; if (e != 1.) return;
  float d = diam(gl_VertexID), pose = 1. - smoothstep(1.2, 4., P.z - d); vM = .5236 * d * d * d / .6 / pow(abs(2. * uD / uN), 2.) * pose; if (vM <= 0.) return;
  uint g = pcg(uint(gl_VertexID) ^ (uint(uG) * 7919u)); vec2 al = vec2(float(g & 65535u), float(g >> 16u)) / 65536. - .5;
  gl_Position = vec4((floor((P.xy / (2. * uD) + .5) * uN + al) + .5) / uN * 2. - 1., 0., 1.); }`;
  const FS_TAS = TETE + `flat in float vM; out vec4 o; void main(){ o = vec4(vM, 0., 0., 1.); }`;
  const FS_LISSE = TETE + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uPas;
void main(){ o = texture(uT, vUv) * .4026 + (texture(uT, vUv + uPas) + texture(uT, vUv - uPas)) * .2442 + (texture(uT, vUv + uPas * 2.) + texture(uT, vUv - uPas * 2.)) * .0545; }`;
  const FS_PENTE = TETE + `in vec2 vUv; out vec4 o; uniform sampler2D uT, uGu; uniform vec2 uPas; uniform float uMm;      // uPas : un pas de grille ; uMm : deux pas en mm
void main(){ vec2 e = vec2(uPas.x, 0.); o = vec4(texture(uT, vUv).x, vec2(texture(uT, vUv + e.xy).x - texture(uT, vUv - e.xy).x, texture(uT, vUv + e.yx).x - texture(uT, vUv - e.yx).x) / uMm, 0.);
  vec2 k = vec2(.016, 0.), q = vec2(.0113, .0113), r = vec2(.0113, -.0113); float c = max(texture(uGu, vUv).x, .5);
  float a = max(max(texture(uGu, vUv + k.xy).x + texture(uGu, vUv - k.xy).x, texture(uGu, vUv + k.yx).x + texture(uGu, vUv - k.yx).x), max(texture(uGu, vUv + q).x + texture(uGu, vUv - q).x, texture(uGu, vUv + r).x + texture(uGu, vUv - r).x)); o.w = smoothstep(1.1, 1.5, a * .5 / c); }   // w : fond de sillon, dans la direction où il est le plus net`;
  // l'ombre portée des tas les uns sur les autres et sur la plaque, une fois par état du tas
  const FS_VOILE = TETE + LUMIERE + `in vec2 vUv; out vec4 o; uniform sampler2D uH; uniform float uD;
void main(){ vec2 q = (vUv * 2. - 1.) * uD; vec3 l = normalize(LAMPE - vec3(q, 0.)); float s = 1.; for (int i = 1; i <= 5; i++){ float t = float(i) * float(i) * .34; s = min(s, 1. - smoothstep(0., .5, texture(uH, vUv + l.xy * t / (2. * uD)).x - t * l.z / length(l.xy) - .06)); } o = vec4(s, 0., 0., 1.); }`;
  // ombres de contact, dans le plan de la plaque ; une fenêtre pour la vue, une autre, fine, pour la loupe
  const VS_OMBRE = TETE + HASARD + TAILLE + LUMIERE + LIRE + `uniform vec4 uFen; uniform float uRes; flat out float vK; flat out vec2 vL;
void main(){ ivec2 q = ivec2(gl_VertexID % uW, gl_VertexID / uW); vec4 P = texelFetch(uP, q, 0); float e = floor(texelFetch(uV, q, 0).w), d = diam(gl_VertexID);
  vec3 l = normalize(LAMPE - P.xyz); vec2 lo = l.xy / l.z; float haut = max(P.z - d * .5, 0.);
  vec2 c = P.xy - lo * (haut + d * .42); vL = normalize(l.xy); float etale = 1. + haut * .09, t = d * 1.75 * etale, px = 2. * uFen.z / uRes, tp = max(t / px, 2.2);
  vK = 1.9 / (etale * etale) * min(1., pow(abs(t / px / tp), 2.)); vec2 s = (c - uFen.xy) / uFen.z;
  gl_Position = e == 1. && all(lessThan(abs(s), vec2(1.1))) ? vec4(s, 0., 1.) : vec4(9., 9., 0., 1.); gl_PointSize = tp; }`;
  const FS_OMBRE = TETE + `flat in float vK; flat in vec2 vL; out vec4 o;
void main(){ vec2 q = (gl_PointCoord * 2. - 1.) * vec2(1., -1.); vec2 s = vec2(dot(q, vL), dot(q, vec2(-vL.y, vL.x))); s.y *= 1.55; float r = dot(s, s); if (r > 1.) discard; o = vec4(vK * (1. - r) * (1. - r * .4), 0., 0., 1.); }`;

  /* les grains à l'image. Sous 3 px un grain n'est qu'un point : sa couleur vient d'UNE facette tirée au hasard (d'où les étincelles
     qui changent quand il bouge). Au-delà (la loupe), chaque pixel a sa facette. */
  const OPTIQUE = LUMIERE + `
uniform int uPoudre;                                           // 0 or, 1 sable blanc, 2 poudre sombre, 3 luminescent, 4 lycopode
uniform float uLueurG;
vec3 robe(int id){
  float a = hid(id, 11u), b = hid(id, 12u);
  if (uPoudre == 0) return mix(vec3(1., .66, .25), vec3(1., .80, .44), a) * (.86 + .22 * b);
  if (uPoudre == 1) return b < .05 ? vec3(.20, .16, .13) : b < .16 ? vec3(.74, .52, .34) : mix(vec3(.80, .76, .69), vec3(.95, .93, .89), a);
  if (uPoudre == 2) return mix(vec3(.022, .024, .030), vec3(.060, .058, .062), a);
  if (uPoudre == 3) return mix(vec3(.20, .30, .30), vec3(.34, .46, .42), a);
  return mix(vec3(.80, .62, .22), vec3(.92, .76, .34), a);
}
vec3 eclat(int id){ float a = hid(id, 13u); return a < .86 ? mix(vec3(.01, .62, .30), vec3(.03, .26, 1.), hid(id, 14u)) : vec3(1., .30, .04); }
vec3 facette(float a, float b, float k){ float t = a * 6.2831853, q = sqrt(b) * k; return vec3(q * cos(t), q * sin(t), 1.); }
vec3 matiere(vec3 p, vec3 v, vec3 n, vec3 ng, vec3 base, float ombre, float amb){
  vec3 r = reflect(-v, n);
  if (uPoudre == 0){                                           // or : pur reflet coloré
    float fr = pow(1. - max(dot(n, v), 0.), 5.); vec3 F = base + (1. - base) * fr;
    return F * (CABINET(p, r, .07) * 1.25 * mix(ombre, amb, .3) + (DIFFUS(p, ng) * ombre * .27 + vec3(.020, .014, .010)) * amb);
  }
  float fr = .04 + .7 * pow(1. - max(dot(n, v), 0.), 5.); float w = uPoudre == 1 ? .30 : 0.;    // quartz : un peu de lumière traverse le grain
  vec3 l = normalize(LAMPE - p); vec3 di = DIFFUS(p, ng) * ombre + TEINTE_LAMPE * uLampe * w * (.35 + .5 * max(-dot(n, l), 0.)) * ombre + vec3(.030, .028, .032);
  if (uPoudre == 1){ vec3 t = refract(-v, n, .65); t = reflect(t, normalize(vec3(-n.yx * .8, .9))); return base * (di * .50 * amb + CABINET(p, normalize(vec3(t.xy, abs(t.z) + .1)), .12) * .30 * ombre) * amb + CABINET(p, r, .05) * fr * ombre * 1.8; }   // quartz : la lumière y entre, tourne et ressort
  return base * di * (.55 + .45 * amb) * amb * (uPoudre == 1 ? .82 : 1.) + CABINET(p, r, uPoudre == 2 ? .16 : .08) * fr * ombre * (uPoudre == 2 ? 2.6 : 1.4);
}
`;
  const VS_GRAIN = TETE + HASARD + TAILLE + OPTIQUE + LIRE + `
uniform sampler2D uH, uO, uF, uS; uniform vec4 uOFen; uniform mat4 uVP; uniform vec3 uOeil, uDroite, uHaut; uniform vec4 uEcran;   // focale px, taille min, mise au point, ouverture
uniform int uTri; uniform float uDepuis;                       // 0 : tous ; 1 : ceux qui dorment (couche gardée) ; 2 : les autres (réveillés, ou endormis après la couche)
uniform float uOnde, uVmax; uniform vec2 uPhase; uniform int uPasse;             // 0 : nets ; 1 : flous (loupe)
flat out int vId; flat out vec3 vCol, vEm; flat out vec4 vGeo; flat out vec3 vPos, vTas; flat out vec2 vLum; flat out vec3 vFac;
void main(){
  int id = gl_VertexID; ivec2 q = ivec2(id % uW, id / uW); vec4 P = texelFetch(uP, q, 0), V = texelFetch(uV, q, 0); float e = floor(V.w), lu = fract(V.w); float d = diam(id);
  gl_Position = vec4(9., 9., 9., 1.); gl_PointSize = 1.; vId = id; vCol = vEm = vPos = vTas = vFac = vec3(0.); vGeo = vec4(0.); vLum = vec2(1.);
  if (e < 1.) return; if (uTri > 0){ bool dort = e == 3. || (e == 1. && V.z < -.01 * uDepuis - .005 && V.x == 0. && V.y == 0. && V.z > -2.02); if (dort != (uTri == 1)) return; }
  vec3 p = P.xyz; vec2 uv = p.xy / (2. * uD) + .5;
  if (e == 1. && uOnde > 0.){ vec2 f = texture(uF, uv).xy; p.z += uOnde * (f.x * uPhase.x - f.y * uPhase.y) / uVmax; }
  vec4 c = uVP * vec4(p, 1.); if (c.w < 1. || any(greaterThan(abs(c.xy), vec2(c.w * 1.08)))) return;
  if (e > 1. && p.z < 0.){ vec2 k = mix(uOeil.xy, p.xy, uOeil.z / (uOeil.z - p.z)); if (all(lessThan(abs(k), vec2(uD))) && texture(uS, k / (2. * uD) + .5).x < 0.) return; }   // caché sous la plaque
  float t = d * uEcran.x / c.w, coc = uEcran.w * abs(c.w - uEcran.z) / c.w; bool flou = coc > .9 + t * .12;
  if (uEcran.w > 0. && (flou != (uPasse == 1))) return;
  if (e == 4.) t *= clamp(1. + p.z / 46., 0., 1.); if (d < .03) return;
  float s = max(t, uEcran.y), tot = s + (flou ? coc : 0.); float a = min(1., t * t / (s * s)) * (flou ? pow(s / tot, 1.7) : 1.); if (a < .006) return;
  // le tas : normale, enfouissement, ombre portée
  float h = 0., amb = 1., om = 1.; vec3 ng = vec3(0., 0., 1.);
  if (e == 1.){
    vec4 ta = texture(uH, uv); h = ta.x; vec2 g = ta.yz;
    ng = normalize(vec3(-g * 1.5, 1.)); float enf = max(h - (P.z + d * .3), 0.) / d; amb = exp(-enf * .85) ;
    vec3 l = normalize(LAMPE - p); float lh = length(l.xy);
    for (int i = 1; i <= 4; i++){ float x = float(i) * float(i) * .42; float hh = texture(uH, uv + l.xy * x / (2. * uD)).x; om = min(om, 1. - smoothstep(0., .55, hh - (P.z + .15) - x * l.z / lh)); }
    vec2 fo = (p.xy + l.xy * d * .8 - uOFen.xy) / (2. * uOFen.z) + .5; om *= mix(.30, 1., exp(-max(texture(uO, fo).x - .5, 0.) * .40)); om = mix(om, 1., .12);
  } else if (e == 3.) om = .55;
  vec3 v = normalize(uOeil - p);
  vec3 fa = facette(hid(id, 21u) + P.w * 3.7, fract(hid(id, 22u) + P.w * 5.3), uPoudre == 0 ? 1.05 : .9); vec3 n = normalize(ng + vec3(fa.xy, 0.));
  vec3 base = robe(id);
  // petit grain : moyenne de quelques facettes et une facette vive
  vCol = matiere(p, v, n, normalize(ng + n * .6), base, om, amb);
  vEm = uPoudre == 3 ? eclat(id) * (.045 + 1.1 * pow(lu, 5.) + .11 * lu) * uLueurG * amb : vec3(0.);
  vPos = p; vTas = ng; vLum = vec2(om, amb); vFac = vec3(fa.xy, P.w); vGeo = vec4(t, a, tot, d);
  gl_Position = c; gl_PointSize = tot + 1.;
}`;
  const FS_GRAIN = TETE + HASARD + OPTIQUE + `
flat in int vId; flat in vec3 vCol, vEm; flat in vec4 vGeo; flat in vec3 vPos, vTas; flat in vec2 vLum; flat in vec3 vFac; out vec4 o;
uniform vec3 uOeil, uDroite, uHaut; uniform int uPasse;
void main(){
  vec2 q = (gl_PointCoord * 2. - 1.) * vec2(1., -1.) * (vGeo.z + 1.) / vGeo.z; float r = length(q);
  if (uPasse == 1){ float a = vGeo.y * smoothstep(1., .72, r); if (a < .004) discard; o = vec4((vCol + vEm) * a, a); return; }
  if (vGeo.x < 4.){ float a = vGeo.y * smoothstep(1. + 1. / vGeo.z, 1. - 1. / vGeo.z, r); if (a < .02) discard; vec3 c = vCol * (1. - .35 * r * r * smoothstep(1.5, 4., vGeo.x)); o = vec4((c + vEm) * a, a); return; }
  // gros grain : silhouette et facettes propres à chacun
  float w0 = hid(vId, 31u) * 6.28 + vFac.z * 9., an = atan(q.y, q.x) + w0; bool paillette = uPoudre == 0;
  float ir = 1. - (paillette ? .16 : .11) * (.5 + .5 * sin(an * 3. + w0 * 2.)) - .07 * (.5 + .5 * sin(an * 5. + w0 * 5.)) - .03 * sin(an * 9. + w0); float rr = r / ir;
  float a = smoothstep(1. + 1.6 / vGeo.z, 1. - 1.6 / vGeo.z, rr); if (a < .3) discard;
  vec3 av = cross(uDroite, uHaut); float z = sqrt(max(1. - rr * rr, 0.)); vec3 n = normalize(uDroite * q.x / ir + uHaut * q.y / ir + av * (z + .02));
  // facettes : on accroche la normale à la plus proche de dix directions fixes du grain
  vec3 mf = n; float best = -1.; float se = 0.;
  for (int i = 0; i < 10; i++){ float zz = 1. - (2. * float(i) + 1.) / 10., t = float(i) * 2.39996 + w0; vec3 f = vec3(sqrt(1. - zz * zz) * vec2(cos(t), sin(t)), zz); f = normalize(f + (vec3(hid(vId, 40u + uint(i)), hid(vId, 60u + uint(i)), hid(vId, 80u + uint(i))) - .5) * .7); float k = dot(n, f); if (k > best){ se = best; best = k; mf = f; } else se = max(se, k); }
  float arete = smoothstep(.0, .05, best - se); vec3 nf = normalize(mix(n, mf, (paillette ? .88 : .86) * (.55 + .45 * arete)));
  float mic = h21(floor(gl_FragCoord.xy * .5) + float(vId % 97)) - .5; nf = normalize(nf + vec3(mic, -mic, 0.) * .05);
  vec3 p = vPos + n * vGeo.w * .5, v = normalize(uOeil - p); float am = vLum.y * mix(.32, 1., smoothstep(-.9, .5, n.z)), om = vLum.x;
  vec3 c = matiere(p, v, nf, normalize(nf + vTas * .25), robe(vId), om, am) * mix(.85, 1., arete);
  if (uPoudre == 1){ float cr = pow(max(dot(reflect(-v, nf), normalize(LAMPE - p)), 0.), 60.); c += vec3(1., .85, .65) * cr * om * uLampe * 2.2; }
  o = vec4(c + vEm * (.10 + 1.15 * z * z) * (.55 + .9 * hid(vId, 91u)), 1.) * a;
}`;

  function programmes(C) {   // partagés entre les plaques d'un même contexte
    return C._cyGrains || (C._cyGrains = { guide: C.programme(null, FS_GUIDE, 'grains guide'), pas: C.programme(null, FS_PAS, 'grains pas'), tas: C.programme(VS_TAS, FS_TAS, 'grains tas'), lisse: C.programme(null, FS_LISSE, 'grains lissage'), pente: C.programme(null, FS_PENTE, 'grains pente'),
      voile: C.programme(null, FS_VOILE, 'grains voile'), ombre: C.programme(VS_OMBRE, FS_OMBRE, 'grains ombre'), grain: C.programme(VS_GRAIN, FS_GRAIN, 'grains image'), vao: C.gl.createVertexArray() });
  }
  const POUDRES = { or: { i: 0, dm: 1, etal: .30, derive: .06, air: 0 }, blanc: { i: 1, dm: 1, etal: .34, derive: .06, air: 0 }, sombre: { i: 2, dm: .92, etal: .30, derive: .06, air: 0 }, lueur: { i: 3, dm: 1.1, etal: .30, derive: .06, air: 0 }, lycopode: { i: 4, dm: .62, etal: .08, derive: .10, air: .5 } };

  // o : { tas : côté de la grille du tas } ; S : { D demi-domaine, dm diamètre médian, table }
  function creer(C, o) {
    const gl = C.gl, W = 400, S = { fonte: [1e9, 1] }; let P = programmes(C), A = null, B = null, brut = null, tmp = null, tas = null, voile = null, guide = null, N = 0, cap = 0, graine = 1, clones = 0;
    function mrt(donP, donV, h) {
      const f = gl.createFramebuffer(), t = [donP, donV].map((d) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); const f32 = C.caps.cible32; gl.texImage2D(gl.TEXTURE_2D, 0, f32 ? gl.RGBA32F : gl.RGBA16F, W, h, 0, gl.RGBA, gl.FLOAT, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return x; });
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { f, P: { t: t[0], _type: 'texture' }, V: { t: t[1], _type: 'texture' }, h };
    }
    function jeter(x) { if (x) { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.P.t); gl.deleteTexture(x.V.t); } }
    function cibles() { const n = o.tas || 320; brut = C.cible(n, n, { format: 'r16f' }); tmp = C.cible(n, n, { format: 'r16f' }); tas = C.cible(n, n, { format: 'rgba16f' }); voile = C.cible(n, n, { format: 'r16f' }); guide = C.cible(192, 192, { format: 'rgba16f' }); }
    cibles();
    function charger(dp, dv) { N = cap = dp.length / 4; jeter(A); jeter(B); A = mrt(dp, dv, N / W); B = mrt(null, null, N / W); S.fonte = [1e9, 1]; clones = 0; }
    const unif = (m) => ({ uP: A.P, uV: A.V, uW: W, uD: S.D, uDm: S.dm * m.dm, uEtal: m.etal, uFonte: S.fonte });
    const points = () => { gl.bindVertexArray(P.vao); gl.drawArrays(gl.POINTS, 0, N); };
    const G_ = {
      W, S, get N() { return N; }, get tas() { return tas; }, get voile() { return voile; }, get guide() { return guide; }, charger, semence(n) { graine = n; },
      arrondi: (n) => Math.max(1, Math.round(n / W / 5)) * W * 5,           // des lignes entières, et un multiple de cinq (l'ordre du flacon)
      // qualité : n' premiers grains gardés. Baisse : à appeler quand la fonte est finie. Hausse : les nouveaux naissent d'un voisin, puis grossissent.
      garder(n) { N = Math.min(cap, G_.arrondi(n)); S.fonte = [1e9, 1]; },
      hausser(n) { n = G_.arrondi(n); const avant = N; if (n > cap) { const e = G_.lire(), p = new Float32Array(n * 4), v = new Float32Array(n * 4); p.set(e.p); v.set(e.v); charger(p, v); } N = n; clones = avant; },
      guider(champ, sdf) { C.passe(P.guide, guide, { uF: champ, uS: sdf, uE: 1 / 150 }); },
      pas(m, u) {
        C.passe(P.pas, { f: B.f, w: W, h: B.h }, Object.assign(unif(m), { uG: graine++, uTable: S.table, uDerive: m.derive, uAir: m.air, uChoc: .20, uSeuil: 6, uDissipe: 1.15, uDt: 1 / 60, uH: tas, uGu: guide }, u, { uVerseN: [u.uVerseN[0], u.uVerseN[1], N, clones] }), { vue: [0, 0, W, N / W] });
        clones = 0; const x = A; A = B; B = x;
      },
      entasser(m) {
        const n = tas.w; gl.bindFramebuffer(gl.FRAMEBUFFER, brut.f); gl.viewport(0, 0, n, n); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); C.melange('add');
        C.utiliser(P.tas, Object.assign(unif(m), { uN: n, uG: graine })); points(); gl.disable(gl.BLEND);
        C.passe(P.lisse, tmp, { uT: brut, uPas: [1 / n, 0] }); C.passe(P.lisse, brut, { uT: tmp, uPas: [0, 1 / n] }); C.passe(P.pente, tas, { uT: brut, uPas: [1 / n, 1 / n], uMm: 4 * S.D / n, uGu: guide }); C.passe(P.voile, voile, { uH: tas, uD: S.D });
      },
      ombrer(m, cible, fen, lum) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, cible.f); gl.viewport(0, 0, cible.w, cible.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); C.melange('add');
        C.utiliser(P.ombre, Object.assign(unif(m), { uFen: fen, uRes: cible.w }, lum)); points(); gl.disable(gl.BLEND);
      },
      // dessine dans la cible courante (avec profondeur) ; flous : seconde passe sans écriture de profondeur
      dessiner(m, cam, u, flous) {
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); C.melange('premult');
        const U = Object.assign(unif(m), { uH: tas, uPoudre: m.i, uVP: cam.vp, uOeil: cam.oeil, uDroite: cam.droite, uHaut: cam.haut, uEcran: cam.ecran, uPasse: 0, uTri: 0, uDepuis: 0 }, u);
        C.utiliser(P.grain, U); points();
        if (flous) { gl.depthMask(false); U.uPasse = 1; C.utiliser(P.grain, U); gl.drawArrays(gl.POINTS, 0, N); gl.depthMask(true); }
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      },
      lire() {
        const p = new Float32Array(N * 4), v = new Float32Array(N * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, A.f);
        gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, W, N / W, gl.RGBA, gl.FLOAT, p); gl.readBuffer(gl.COLOR_ATTACHMENT1); gl.readPixels(0, 0, W, N / W, gl.RGBA, gl.FLOAT, v); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { p, v };
      },
      restaurer() { A = B = null; P = programmes(C); cibles(); },
      liberer() { jeter(A); jeter(B); A = B = null; for (const c of [brut, tmp, tas, voile, guide]) C.liberer(c); },
    };
    return G_;
  }
  CY.grains = { creer, POUDRES, G, programmes };
})();

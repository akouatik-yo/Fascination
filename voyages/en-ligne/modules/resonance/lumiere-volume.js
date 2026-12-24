/* Lumière — volume : la lumière de la scène en grande dynamique (WebGL2), le ciel réel, la foule, la pyrotechnie.
 *
 * Le rendu de la scène (lumiere-rendu.js) décrit chaque image comme des listes de primitives en coordonnées « logiques »
 * (la scène de 1600 × 900 d'origine) : halos, faisceaux, projections, traits d'étincelles, boîtiers. Ce groupe les dessine :
 *  1. chaque calque (air, fond, lumière de salle, surfaces, émission, matière) est une cible en demi-flottants, remplie par
 *     des instances additives : plus aucune saturation 8 bits, les faisceaux colorés gardent leur couleur ;
 *  2. le cadrage du lieu (paysage ou portrait) transforme les coordonnées logiques en pixels : les formes rondes (halos,
 *     éclats, projections) restent rondes, les positions suivent le décor (la scène occupe toute la hauteur en portrait) ;
 *  3. composition : la photo du lieu ré-éclairée par la lumière de salle (multipliée, donc colorée), les faisceaux pris dans
 *     la brume (bruit dérivant), le masque de transmission (silhouettes, piliers), le ciel réel, l'eau qui reflète, la foule
 *     de premier plan qui saute sur les temps forts ;
 *  4. persistance rétinienne (deux constantes de temps, brique `artifice`) des tracés laser et des étincelles ;
 *  5. halo en pyramide (13 lectures, moyenne de Karis, remontée en tente : brique `feu`, reprise de nimbus-lumiere.js) ;
 *  6. tirage AgX (le `develop` de Nimbus) : couleurs pures, cœurs blancs, grain contre les paliers.
 * Sans WebGL2 ni demi-flottants en cible, `creer()` rend null et le rendu passe par le repli Canvas 2D de lumiere-rendu.js.
 * AgX : approximation adaptée de three.js (MIT), comme dans Nimbus. Lune et planètes : Astronomy Engine (MIT, lumiere-bibliotheques.js).
 */
Lumiere.definir('volume', function (interne) {
'use strict';
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Couleurs : chaîne « #rrggbb » (sRGB) → linéaire, mémorisée
// ---------------------------------------------------------------------------
const memoCouleurs = new Map();
function lineaire(c) {
  let v = memoCouleurs.get(c);
  if (v) return v;
  let s = c;
  if (s.length === 4) s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
  const n = parseInt(s.slice(1, 7), 16);
  const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  v = [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
  if (memoCouleurs.size > 4000) memoCouleurs.clear();
  memoCouleurs.set(c, v);
  return v;
}

// ---------------------------------------------------------------------------
// Listes de primitives (16 flottants par instance)
//   a0 : positions logiques   a1 : tailles, douceur, rotation   a2 : couleur linéaire × puissance   a3 : sorte, iso, gobo, extra
// ---------------------------------------------------------------------------
const SORTE = { HALO: 0, CHAUD: 1, FAISCEAU: 2, PROJECTION: 3, TRAIT: 4, BOITE: 5, NOYAU: 6, DISQUE: 7 };
class Liste {
  constructor(iso = 1) { this.d = new Float32Array(16 * 256); this.n = 0; this.iso = iso; }
  vider() { this.n = 0; }
  pousser(a, b, c, d, e, f, g, hh, r, gg, bb, p, k, i, j, l) {
    if ((this.n + 1) * 16 > this.d.length) { const x = new Float32Array(this.d.length * 2); x.set(this.d); this.d = x; }
    const o = this.n++ * 16, t = this.d;
    t[o] = a; t[o + 1] = b; t[o + 2] = c; t[o + 3] = d; t[o + 4] = e; t[o + 5] = f; t[o + 6] = g; t[o + 7] = hh;
    t[o + 8] = r; t[o + 9] = gg; t[o + 10] = bb; t[o + 11] = p; t[o + 12] = k; t[o + 13] = i; t[o + 14] = j; t[o + 15] = l;
  }
  // halo doux (ou « chaud » : cœur blanc) ; (dx, dy) : décalage en unités rondes depuis le point logique (x, y)
  halo(x, y, rx, ry, couleur, alpha, chaud = false, dx = 0, dy = 0, iso = this.iso) {
    if (alpha < 0.002 || rx < 0.1 || ry < 0.1) return;
    const c = lineaire(couleur), k = lin(alpha);
    this.pousser(x, y, dx, dy, rx, ry, 0, 0, c[0] * k, c[1] * k, c[2] * k, alpha, chaud ? SORTE.CHAUD : SORTE.HALO, iso, 0, 0);
  }
  // faisceau en tronc de cône : de la source (rayon d'ouverture `lentille`) à la cible (rayon `rayon`)
  faisceau(sx, sy, x, y, rayon, doux, couleur, puissance, lentille = 6, gobo = 0, rot = 0) {
    if (puissance < 0.003) return;
    const c = lineaire(couleur), k = lin(puissance);
    this.pousser(sx, sy, x, y, Math.max(0.5, Math.min(lentille, rayon)), rayon, doux, rot, c[0] * k, c[1] * k, c[2] * k, puissance, SORTE.FAISCEAU, 1, gobo, doux);
  }
  // tache projetée (aspect : écrasement vertical au sol), avec gobo éventuel
  projection(x, y, r, aspect, couleur, puissance, doux, gobo = 0, rot = 0) {
    if (puissance < 0.004) return;
    const a = Math.min(puissance, 1.6);
    this.halo(x, y, r * 1.83, r * aspect * 1.98, couleur, a * (gobo ? 0.23 : 0.45));
    if (!gobo && doux > 0.78) { this.halo(x, y, r * 1.25, r * aspect * 1.25, couleur, a); return; }
    const c = lineaire(couleur), k = lin(a);
    this.pousser(x, y, 0, 0, r, r * aspect, doux, rot, c[0] * k, c[1] * k, c[2] * k, a, SORTE.PROJECTION, this.iso, gobo, 0);
  }
  // trait doux (étincelle) entre deux points logiques, largeur en unités rondes
  trait(x0, y0, x1, y1, largeur, r, g, b) {
    this.pousser(x0, y0, x1, y1, largeur, 0, 0, 0, r, g, b, 1, SORTE.TRAIT, 1, 0, 0);
  }
  // boîtier (matière) : rectangle arrondi tourné, couleur sRGB, opacité
  boite(x, y, l, hh, rot, couleur, opacite = 1, dx = 0, dy = 0, arrondi = 0.18) {
    const c = lineaire(couleur);
    this.pousser(x, y, dx, dy, l * 0.5, hh * 0.5, Math.min(l, hh) * arrondi, rot, c[0], c[1], c[2], opacite, SORTE.BOITE, 1, 0, 0);
  }
  // éclat d'une source : halos superposés et cœur (repris de lens() du rendu d'origine)
  eclat(x, y, taille, couleur, intensite) {
    const f = Math.min(1.4, intensite);
    if (f < 0.004) return;
    this.halo(x, y, taille * 14, taille * 10, couleur, f * 0.34);
    this.halo(x, y, taille * 6.9, taille * 6.4, couleur, f * 0.85, true);
    this.halo(x, y, taille * 18, taille * 0.4, couleur, f * 0.7, true);
    this.halo(x, y, taille * 1.3, taille * 1.2, '#ffffff', f, true);
    const c = lineaire('#ffffff');
    this.pousser(x, y, 0, 0, taille * 0.69, taille * 0.51, 0, 0, c[0] * f * 2.2, c[1] * f * 2.2, c[2] * f * 2.2, f, SORTE.NOYAU, 1, 0, 0);
  }
  // reflet au sol (repris de floorEcho)
  echo(x, y, largeur, hauteur, couleur, alpha) {
    this.halo(x, y, largeur, hauteur, couleur, alpha * 0.55);
    for (let j = 1; j < 6; j++) {
      const u = frac(j * 37.487), v = frac(j * 13.741);
      this.halo(x + (v - 0.5) * largeur * 0.36, y + hauteur * (u - 0.54), largeur * 0.46 * v + 0.9, 1 + v * 3.8, couleur, alpha * 0.4);
    }
  }
}
const frac = (x) => x - Math.floor(x);
// Les intensités du rendu d'origine étaient des opacités ajoutées en sRGB 8 bits : leur équivalent en lumière linéaire
// est à peu près leur puissance 1,8 (les faibles s'effacent, les fortes restent : noirs profonds, cœurs vifs).
const lin = (a) => Math.pow(Math.max(0, a), 1.8);

// ---------------------------------------------------------------------------
// Nuanceurs
// ---------------------------------------------------------------------------
const VS_PLEIN = `#version 300 es
layout(location=0) in vec2 aQ; out vec2 vUv; void main(){ vUv = aQ * .5 + .5; gl_Position = vec4(aQ, 0., 1.); }`;

// Instances : le sommet construit le quadrilatère en pixels de sortie, le fragment calcule le profil.
const VS_INST = `#version 300 es
layout(location=0) in vec2 aQ;
layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2; layout(location=4) in vec4 a3;
uniform vec4 uCadre;   // ax, bx, ay, by : logique → pixels de sortie
uniform float uIso;    // pixels de sortie par unité « ronde »
uniform vec2 uRes;     // taille de la sortie en pixels
out vec2 vP; flat out vec4 vA; flat out vec4 vB; flat out vec4 vC; flat out vec4 vK;
vec2 carte(vec2 p){ return vec2(p.x * uCadre.x + uCadre.y, p.y * uCadre.z + uCadre.w); }
void main(){
  int k = int(a3.x + .5);
  vec2 px;
  vC = a2; vK = a3;
  if (k == 2) {                       // faisceau : tronc de cône de S à T
    vec2 S = carte(a0.xy), T = carte(a0.zw);
    vec2 d = T - S; float len = max(length(d), 1e-3); vec2 dir = d / len, n = vec2(-dir.y, dir.x);
    float w0 = a1.x * uIso, w1 = a1.y * uIso;
    float t = aQ.y * .5 + .5;
    float w = mix(w0, w1, t) * 1.5 + 1.5;
    px = S - dir * 2. + dir * (len + 4.) * t + n * aQ.x * w;
    vA = vec4(S, dir); vB = vec4(len, w0, w1, a1.w);
  } else if (k == 4) {                // trait doux (capsule)
    vec2 P0 = carte(a0.xy), P1 = carte(a0.zw);
    float w = max(a1.x * uIso, .9);
    vec2 d = P1 - P0; float len = length(d); vec2 dir = len > 1e-4 ? d / len : vec2(1., 0.), n = vec2(-dir.y, dir.x);
    float t = aQ.y * .5 + .5;
    px = P0 + dir * (len * t + (t * 2. - 1.) * w * 2.5) + n * aQ.x * w * 2.5;
    vA = vec4(P0, P1); vB = vec4(w, len, 0., 0.);
  } else {                            // formes centrées : halo, projection, boîte, noyau
    vec2 c = carte(a0.xy) + a0.zw * uIso;
    vec2 r = a3.y > .5 ? a1.xy * uIso : vec2(a1.x * uCadre.x, a1.y * uCadre.z);
    r = max(r, vec2(.6));
    float rot = a1.w;
    vec2 q = aQ * (r + 1.);
    if (k == 5) { float cs = cos(rot), sn = sin(rot); q = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs); }
    px = c + q;
    vA = vec4(c, r); vB = vec4(a1.z, rot, 0., 0.);
  }
  vP = px;
  gl_Position = vec4(px / uRes * 2. - 1., 0., 1.); gl_Position.y = -gl_Position.y;
}`;

const FS_INST = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vA; flat in vec4 vB; flat in vec4 vC; flat in vec4 vK;
uniform sampler2D uGobo;    // planche des gobos (4 × 4)
uniform float uIsoB;        // échelle ronde (pour le rayon d'angle des boîtes)
uniform sampler2D uRadon;   // profil latéral de chaque gobo selon l'angle (stries dans la brume)
out vec4 o;
float gob(int g, vec2 q, float lod){   // q dans [-1, 1]
  int i = g - 1; vec2 cell = vec2(float(i % 4), float(i / 4));
  vec2 uv = (cell + .5 + q * .43) / 4.;
  return textureLod(uGobo, uv, lod).r;
}
void main(){
  int k = int(vK.x + .5);
  vec3 col = vC.rgb;
  if (k == 0 || k == 1 || k == 6) {
    vec2 d = (vP - vA.xy) / vA.zw; float r2 = dot(d, d);
    if (r2 >= 1.) discard;
    float a;
    if (k == 0) a = exp(-3.92 * r2) * (1. - r2 * r2);
    else if (k == 1) {
      a = (.7 * exp(-16. * r2) + .3 * exp(-3.4 * r2)) * (1. - r2);
      float coeur = exp(-r2 / .004), pk = max(col.r, max(col.g, col.b));
      o = vec4((col + vec3(pk * 1.6) * coeur) * a + vec3(pk) * coeur * .6, 0.); return;
    } else a = smoothstep(1., .55, sqrt(r2));
    o = vec4(col * a, 0.); return;
  }
  if (k == 2) {
    vec2 rel = vP - vA.xy;
    float t = dot(rel, vA.zw) / vB.x;
    if (t < -.002 || t > 1.) discard;
    t = clamp(t, 0., 1.);
    float w = mix(vB.y, vB.z, t);
    float l = abs(dot(rel, vec2(-vA.w, vA.z))) / max(w, .5);
    if (l > 1.5) discard;
    float douceur = clamp(vK.w, 0., 1.);
    float s = clamp(1. - l * l, 0., 1.);
    float net = sqrt(s) * .79 + clamp((1. - l) * 12., 0., 1.) * .21;
    float diffus = exp(-4. * l * l);
    float prof = mix(net, diffus, douceur) + .085 * exp(-1.65 * l * l);
    prof *= smoothstep(1.5, 1.2, l);
    // intensité le long du faisceau (forte à la source, adoucie au bout) ; la source ne se réduit jamais à un point
    float pw = (1. - .57 * pow(t, .59)) * (1. - .21 * t) * min(1., (1. - t) * 32.);
    int g = int(vK.z + .5);
    if (g > 0) {
      // stries du gobo dans la brume : profil latéral (transformée de Radon) à l'angle de rotation du gobo
      float ang = fract(vB.w / 3.14159265);
      float st = texture(uRadon, vec2(clamp(l * .5 + .5, 0., 1.), (float(g - 1) + ang) / 16.)).r;
      prof *= mix(1., st * 1.5, .85 * (1. - douceur));
    }
    o = vec4(col * prof * pw, 0.); return;
  }
  if (k == 3) {
    vec2 d = (vP - vA.xy) / vA.zw; float r = length(d);
    if (r >= 1.) discard;
    float doux = vB.x;
    float a = 1. - smoothstep(.97 - doux * .89, 1., r);
    int g = int(vK.z + .5);
    if (g > 0) {
      float cs = cos(vB.y), sn = sin(vB.y);
      vec2 q = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
      a *= gob(g, q, doux * 4.);
    }
    o = vec4(col * a, 0.); return;
  }
  if (k == 4) {
    vec2 p0 = vA.xy, p1 = vA.zw; vec2 pa = vP - p0, ba = p1 - p0;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0., 1.);
    float dd = length(pa - ba * h) / vB.x;
    if (dd > 2.5) discard;
    float a = exp(-dd * dd * 1.8) * smoothstep(2.5, 1.8, dd);
    // énergie étalée sur la longueur : une étincelle rapide ne s'allume pas plus qu'une lente
    a *= 1. / (1. + vB.y / (vB.x * 6.));
    o = vec4(col * a, 0.); return;
  }
  if (k == 5) {
    // boîte arrondie : sortie prémultipliée (mélange « par-dessus »)
    vec2 d = vP - vA.xy;
    float cs = cos(vB.y), sn = sin(vB.y);
    vec2 q = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs);
    vec2 e = abs(q) - (vA.zw - vec2(vB.x * uIsoB));
    float sd = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - vB.x * uIsoB;
    float a = clamp(.5 - sd, 0., 1.) * vC.a;
    o = vec4(col * a, a); return;
  }
  vec2 d = (vP - vA.xy) / vA.zw; float r = length(d);
  float a = smoothstep(1., .82, r);
  o = vec4(col * a, a);
}`;

const TETE = `#version 300 es
precision highp float; in vec2 vUv;
`;
const AGX = `
vec3 agx(vec3 lightValue){
  const mat3 to2020=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956);
  const mat3 toSRGB=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
  const mat3 inset=mat3(0.856627,0.137319,0.111898,0.095121,0.761242,0.076799,0.048252,0.101439,0.811302);
  const mat3 outset=mat3(1.127101,-0.141330,-0.141330,-0.110607,1.157824,-0.110607,-0.016494,-0.016494,1.251936);
  vec3 x = inset*to2020*lightValue;
  x = clamp((log2(max(x,vec3(0.00001)))+12.47393)/16.5, 0., 1.);
  vec3 q=x*x, r=q*q;
  vec3 s = 15.5*r*q-40.14*r*x+31.96*r-6.868*q*x+0.4298*q+0.1191*x-0.00232;
  vec3 y = toSRGB*pow(max(vec3(0.0),outset*s),vec3(2.2));
  float lum=dot(y,vec3(0.2126,0.7152,0.0722));
  return max(vec3(0.0),mix(vec3(lum),y,1.32));
}
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

const FS = {
  // copie d'une texture 8 bits (tracés laser) dans une cible flottante, avec un gain
  copie: TETE + `uniform sampler2D uT; uniform float uGain; out vec4 o;
void main(){ o = vec4(texture(uT, vUv).rgb * uGain, 0.); }`,
  // persistance : effacement par le mélange (ZERO, CONSTANT_COLOR) puis dépôt pondéré (1 − e^(−dt/τ))
  fondu: TETE + `out vec4 o; void main(){ o = vec4(1.); }`,
  depot: TETE + `uniform sampler2D uE; uniform float uK; out vec4 o;
void main(){ o = vec4(max(texture(uE, vUv).rgb, 0.) * uK, 0.); }`,
  // pyramide du halo (brique feu, via nimbus-lumiere.js)
  bas: TETE + `uniform sampler2D uT; uniform vec2 uTx; uniform float uPremier; out vec4 o;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 kw(vec3 a, vec3 b, vec3 c, vec3 d){ float wa = 1. / (1. + lum(a)), wb = 1. / (1. + lum(b)), wc = 1. / (1. + lum(c)), wd = 1. / (1. + lum(d)); return (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd); }
vec3 rd(vec2 uv){ vec3 c = texture(uT, uv).rgb; return clamp(c, 0., 6e4); }
void main(){ vec2 t = uTx;
  vec3 A = rd(vUv + t * vec2(-2., 2.)), B = rd(vUv + t * vec2(0., 2.)), C = rd(vUv + t * vec2(2., 2.));
  vec3 D = rd(vUv + t * vec2(-1., 1.)), E = rd(vUv + t * vec2(1., 1.));
  vec3 F = rd(vUv + t * vec2(-2., 0.)), G = rd(vUv), H = rd(vUv + t * vec2(2., 0.));
  vec3 I = rd(vUv + t * vec2(-1., -1.)), J = rd(vUv + t * vec2(1., -1.));
  vec3 K = rd(vUv + t * vec2(-2., -2.)), L = rd(vUv + t * vec2(0., -2.)), M = rd(vUv + t * vec2(2., -2.));
  vec3 c = uPremier > .5
    ? kw(D, E, I, J) * .5 + kw(A, B, F, G) * .125 + kw(B, C, G, H) * .125 + kw(F, G, K, L) * .125 + kw(G, H, L, M) * .125
    : (D + E + I + J) * .125 + (A + C + K + M) * .03125 + (B + F + H + L) * .0625 + G * .125;
  o = vec4(c, 1.); }`,
  haut: TETE + `uniform sampler2D uPetit, uCur; uniform vec2 uTx; out vec4 o;
void main(){ vec2 t = uTx;
  vec3 s = texture(uPetit, vUv).rgb * 4.;
  s += (texture(uPetit, vUv + vec2(t.x, 0.)).rgb + texture(uPetit, vUv - vec2(t.x, 0.)).rgb + texture(uPetit, vUv + vec2(0., t.y)).rgb + texture(uPetit, vUv - vec2(0., t.y)).rgb) * 2.;
  s += texture(uPetit, vUv + t).rgb + texture(uPetit, vUv - t).rgb + texture(uPetit, vUv + vec2(t.x, -t.y)).rgb + texture(uPetit, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(texture(uCur, vUv).rgb + s / 16., 1.); }`,
  // la brume du rendu d'origine, calculée au quart de la définition (champ lisse) : R près, G loin
  brume: TETE + `uniform sampler2D uNuage; uniform vec2 uRes; uniform vec4 uCadre; uniform float uT, uBrume, uHoule, uPanache, uTrouee, uClub; out vec4 o;
// une image hors de [0, 1] ne compte pas (comme un dessin hors du canevas)
float nuage(vec2 uv){ if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.; return texture(uNuage, uv).a; }
float halo2(vec2 p, vec2 c, vec2 r){ vec2 d = (p - c) / r; float q = dot(d, d); return q < 1. ? exp(-3.92 * q) * (1. - q * q) : 0.; }
// la brume du rendu d'origine (atmosphere), au pixel : un fond, deux couches du même bruit qui dérivent, un panache, une trouée
float brume(vec2 L, float prof){
  float z = prof * 7.1, h = uBrume, sw = uHoule;
  float f = pow(clamp(h * 1.62, 0., 1.), .75);
  float a = clamp((.64 - .55 * sw) * f, 0., 1.);
  vec2 o1 = vec2(-320. + 316. * cos(z + uT * .1), -130. + 124. * sin(uT * .11 + z));
  a += clamp((.18 + .56 * sw) * f, 0., 1.) * nuage((L - o1) / vec2(2240., uClub > .5 ? 1160. : 1220.));
  vec2 o2 = vec2(-530. + 480. * sin(uT * .061 - z + .3), -360. + 316. * sin(uT * .073 - z));
  a += clamp(.39 * f, 0., 1.) * nuage((L - o2) / vec2(2670., 1620.));
  float x = mod(uT * 85. + prof * 256. + 600., 2850.) - 600.;
  a += halo2(L, vec2(x, 455. + sin(uT * .5) * 130.), vec2(580., 170.)) * uPanache * h * .86;
  a = clamp(a, 0., 1.);
  if (uTrouee > 0.) { float g = halo2(L, vec2(800. + sin(uT * .38) * 145., 410.), vec2(245., 1080.)) * uTrouee; a *= pow(1. - g, 3.); }
  return a;
}
void main(){
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;
  vec2 L = vec2((px.x - uCadre.y) / uCadre.x, (px.y - uCadre.w) / uCadre.z);
  o = vec4(brume(L, 0.), brume(L, 1.), 0., 1.);
}`,
  // composition de la scène en lumière linéaire
  scene: TETE + AGX + `
uniform sampler2D uEcran; uniform vec4 uEcranR; uniform float uEcranG;
uniform sampler2D uPhoto, uMasque, uAir, uFond, uLum, uSurf, uSortie, uMat, uLaser, uPers, uPers2, uBrumeT, uFoule, uLuneT;
uniform float uTraine;
uniform vec2 uRes;
uniform vec4 uPhotoR;       // rectangle de la photo en pixels de sortie (x, y, l, h)
uniform vec4 uCadre;        // logique → pixels
uniform float uT;
uniform float uAmb, uEclaire, uSurfG, uLumG, uFaisG, uLaserG, uNiveau, uNoir, uRideau;
uniform float uEau, uLigneEau;           // reflets : y logique de la ligne d'eau
uniform vec4 uFouleR;       // foule : rectangle (x, y, l, h) en pixels ; l = 0 : pas de foule
uniform vec4 uFouleA;       // saut (amplitude, phase du temps), bras levés, densité, éclairage de face
uniform vec4 uFouleB;       // tuile (largeur relative), décalage, ligne des épaules, assise
uniform float uCiel;        // 1 : ciel réel dans la couche « ciel » du masque ; 2 : coupole de planétarium
uniform vec3 uLune; uniform vec4 uLuneA; uniform vec3 uLuneX, uLuneY, uLuneZ, uLuneC;
uniform vec4 uPl[5]; uniform vec3 uPlC[5];
uniform float uHorizon;     // y (pixels) de l'horizon du ciel, pour l'étagement des étoiles
out vec4 o;
vec3 lin(vec3 s){ return pow(max(s, vec3(0.)), vec3(2.2)); }
float brumeT(vec2 uv, int k){ vec2 b = texture(uBrumeT, uv).rg; return k == 0 ? b.r : b.g; }
float alea(vec2 p){ return hash(p); }
vec3 etoiles(vec2 p, float u){
  vec2 g = p / (uRes.y * .0105); vec2 ci = floor(g), f = fract(g) - .5;
  float h = alea(ci);
  if (h < .86) return vec3(0.);
  vec2 off = (vec2(alea(ci + 3.1), alea(ci + 7.7)) - .5) * .6;
  float m = pow(abs((h - .86) / .14), 4.) * 1.6;
  float tw = .6 + .4 * sin(uT * (1. + h * 3.) + h * 60.);
  return mix(vec3(.75, .85, 1.), vec3(1., .9, .76), alea(ci + 1.3)) * exp(-dot(f - off, f - off) * 110.) * m * tw * .35 * smoothstep(0., .05, u);
}
vec3 luneCiel(vec2 p){
  if (uLune.z <= 0. || uLuneA.w <= 0.) return vec3(0.);
  vec2 s = vec2(p.x - uLune.x, uLune.y - p.y) / uLune.z;
  float lr = length(s), px1 = 1.2 / uLune.z;
  vec3 c = vec3(.32, .4, .6) * (exp(-lr * .35) * .012 + exp(-lr * 1.4) * .03) * (.25 + .75 * uLuneA.w);
  if (lr < 1. + px1 * 2.){
    float bord = smoothstep(1. + px1, 1. - px1, lr);
    vec3 n = vec3(s, sqrt(max(1. - dot(s, s), 0.)));
    vec3 b = vec3(dot(uLuneX, n), dot(uLuneY, n), dot(uLuneZ, n));
    float tx = texture(uLuneT, vec2(atan(b.y, b.x) * .15915494 + .5, asin(clamp(b.z, -1., 1.)) * .31830989 + .5)).r;
    float lit = smoothstep(-.03, .12, dot(n, uLuneA.xyz));
    float alb = .1 + 1.05 * pow(tx, 1.25);
    float cendre = .04 * (1. - uLuneA.z) * .5;
    c += bord * uLuneC * alb * (lit * .62 + (1. - lit) * cendre * vec3(.8, .95, 1.4));
  }
  return c;
}
vec3 planetes(vec2 p){
  vec3 c = vec3(0.);
  for (int i = 0; i < 5; i++){
    if (uPl[i].w <= 0.) continue;
    vec2 d = p - uPl[i].xy; float r2 = dot(d, d), s = uPl[i].z;
    if (r2 > 900. * s * s) continue;
    c += uPlC[i] * uPl[i].w * (exp(-r2 / (s * s)) + .1 * exp(-sqrt(r2) / (s * 3.5)));
  }
  return c;
}
// bruit lisse sur une ligne (pour la foule)
float bruit1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(hash(vec2(i, 1.7)), hash(vec2(i + 1., 1.7)), f); }
// la lumière émise vue en un point de l'écran (pour les reflets)
vec3 emis(vec2 uv, vec2 L){
  vec2 hz = texture(uBrumeT, uv).rg;
  return (texture(uAir, uv).rgb * hz.r + texture(uFond, uv).rgb * hz.g) * uFaisG + texture(uSortie, uv).rgb + max(texture(uPers, uv).rgb, 0.) + texture(uSurf, uv).rgb * uSurfG * .5;
}
void main(){
  vec2 px = vec2(vUv.x, 1. - vUv.y) * uRes;           // pixels, y vers le bas
  vec2 uv = vUv;
  vec2 L = vec2((px.x - uCadre.y) / uCadre.x, (px.y - uCadre.w) / uCadre.z);   // coordonnées logiques
  vec2 q = (px - uPhotoR.xy) / uPhotoR.zw;
  vec2 qc = clamp(q, vec2(0.), vec2(1.));
  vec3 ph = lin(texture(uPhoto, qc).rgb);
  vec4 m = texture(uMasque, qc);
  float trans = m.r, ciel = m.g * min(uCiel, 1.), eau = m.b;
  vec2 hz = texture(uBrumeT, uv).rg; float hzN = hz.r, hzF = hz.g;
  vec3 lum = texture(uLum, uv).rgb;
  vec3 surf = texture(uSurf, uv).rgb;
  vec3 air = texture(uAir, uv).rgb, fond = texture(uFond, uv).rgb;
  vec3 laser = texture(uLaser, uv).rgb * uLaserG;
  // la photo ré-éclairée : ambiance + lumière de salle et surfaces (multipliées, donc colorées)
  // l'écran LED du fond de scène : la vision diffusée, et sa lumière (couleur moyenne) sur la salle
  vec3 ecranLum = vec3(0.), ecranVu = vec3(0.);
  if (uEcranG > 0.) {
    vec3 moy = textureLod(uEcran, vec2(.5), 12.).rgb;
    moy = pow(moy, vec3(2.2));
    vec2 ce = (uEcranR.xy + uEcranR.zw) * .5, de = (uEcranR.zw - uEcranR.xy) * .5;
    vec2 qe = (L - uEcranR.xy) / (uEcranR.zw - uEcranR.xy);
    if (qe.x > 0. && qe.y > 0. && qe.x < 1. && qe.y < 1.) {
      ecranVu = pow(texture(uEcran, vec2(qe.x, 1. - qe.y)).rgb, vec3(2.2)) * uEcranG;
      vec2 bord = min(qe, 1. - qe) * (uEcranR.zw - uEcranR.xy);
      ecranVu *= smoothstep(0., 6., min(bord.x, bord.y));        // un liseré net
    }
    float dist = length((L - ce) / (de * vec2(2.2, 3.)));
    ecranLum = moy * uEcranG * .55 / (1. + dist * dist * 2.);
  }
  vec3 lr = lum * (.35 + .65 * hzN) + surf * .6 + ecranLum;
  vec3 base = ph * (uAmb + uEclaire * lr / (1. + .6 * lr));
  // le ciel réel remplace le ciel noir de la photo
  if (ciel > .001) {
    float hy = clamp((uHorizon - px.y) / uRes.y, 0., 1.);
    vec3 nuitC = mix(vec3(.004, .007, .018), vec3(.0008, .0012, .004), smoothstep(0., .6, hy));
    vec3 cs = nuitC + etoiles(px, hy) * smoothstep(uLune.z * 3., uLune.z * 9., length(px - uLune.xy)) + luneCiel(px) + planetes(px);
    if (uCiel > 1.5) cs = vec3(.002, .003, .008) + etoiles(px * 1.3 + vec2(uT * 2., 0.), .4) * 2.2;   // étoiles qui tournent lentement sur la coupole
    base = mix(base, cs + ph * .15, ciel);
  }
  vec3 c = base;
  c += (ecranVu + ecranLum * hzN * .25) * trans;
  // lumière dans l'air : faisceaux pris dans la brume, cachés par les silhouettes (transmission)
  vec3 faisceaux = (air * hzN + fond * hzF + laser * (.4 + .6 * hzN)) * uFaisG;
  c += (surf * uSurfG + lum * hzN * uLumG + faisceaux) * trans;
  c += air * hzN * uFaisG * .05;   // une part des faisceaux passe devant tout (près de l'œil)
  // boîtiers et matière posée (confettis, corps des appareils)
  vec4 mt = texture(uMat, uv);
  c = c * (1. - mt.a) + mt.rgb * (uAmb * .5 + (lum + surf) / (1. + lum + surf) * 3.);
  // émission directe : éclats des sources, pixels, tracés laser et étincelles (avec leur persistance)
  c += texture(uSortie, uv).rgb + max(texture(uPers, uv).rgb, 0.) + max(texture(uPers2, uv).rgb, 0.) * uTraine;
  // l'eau reflète la lumière autour de la ligne d'eau (rides, Fresnel)
  if (eau > .01 && uEau > .5) {
    float yl = uLigneEau * uCadre.z + uCadre.w;
    float sous = px.y - yl;
    if (sous > 0.) {
      float k = sous / max(20., uRes.y - yl);
      float rid = sin(px.y * .7 + uT * 1.6 + sin(px.x * .03 + uT * .7) * 1.7) * (.6 + k * 4.);
      vec2 pm = vec2(px.x + rid, yl - sous * (1. + .35 * k));
      vec3 r = vec3(0.);
      for (int i = 0; i < 4; i++) {
        vec2 pp = pm + vec2(0., float(i) * (2. + 6. * k));
        vec2 uvm = vec2(pp.x / uRes.x, 1. - pp.y / uRes.y);
        vec2 Lm = vec2((pp.x - uCadre.y) / uCadre.x, (pp.y - uCadre.w) / uCadre.z);
        r += emis(uvm, Lm);
      }
      float fres = .02 + .98 * pow(1. - clamp(k * 1.25 + .05, 0., 1.), 5.);
      c += r * .25 * (.25 + .75 * fres) * eau;
    }
  }
  // la foule de premier plan : silhouettes qui sautent sur les temps forts, bras levés, contre-jour sur les bords
  if (uFouleR.z > 0.) {
    vec2 f = (px - uFouleR.xy) / uFouleR.zw;
    if (f.y > -.6 && f.y < 1.) {
      float tx = f.x * uFouleB.x + uFouleB.y;
      float x = abs(mod(tx + 1., 2.) - 1.);        // tuiles en miroir
      float sauteur = smoothstep(.35, .75, bruit1(tx * 9.));
      float ph2 = bruit1(tx * 5. + 3.1) * .5;
      float saut = uFouleA.x * sauteur * max(0., sin((uFouleA.y + ph2) * TAU));
      float dy = saut * .16 + .02 * sin(uT * 1.3 + tx * 17.) * uFouleA.z;
      vec2 s = vec2(x, f.y + dy + uFouleB.w);
      // bras : au-dessus de la ligne des épaules, ils montent avec l'énergie (étirés vers le haut) ou s'effacent
      float bras = clamp(uFouleA.z * (.35 + .9 * bruit1(tx * 7. + 11.)), 0., 1.);
      if (s.y < uFouleB.z) s.y = uFouleB.z - (uFouleB.z - s.y) * mix(2.6, 1., bras);
      vec4 fo = (s.y >= 0. && s.y <= 1.) ? texture(uFoule, s) : vec4(0.);
      float a = fo.a;
      if (s.y < uFouleB.z) a *= smoothstep(.0, .5, bras);
      if (a > .002) {
        vec4 fo2 = texture(uFoule, s - vec2(0., .012));
        float bord = clamp(a - fo2.a, 0., 1.);
        vec3 contre = texture(uLum, vec2(uv.x, min(1., uv.y + .08))).rgb + texture(uAir, vec2(uv.x, min(1., uv.y + .12))).rgb * .5;
        vec3 fc = vec3(.002, .0018, .0025) * uAmb + lum * .02 * uFouleA.w + contre * bord * .5;
        fc += vec3(.55, .72, 1.) * fo.g * .9;      // écrans de téléphones
        c = mix(c, fc, a);
      }
    }
  }
  c *= uNiveau;
  c *= 1. - uNoir;
  o = vec4(c, 1.);
}`,
  // tirage : halo, AgX, grain
  tirage: TETE + AGX + `uniform sampler2D uS, uH; uniform float uExpo, uHalo, uT; out vec4 o;
void main(){
  vec3 c = max(texture(uS, vUv).rgb, 0.) + texture(uH, vUv).rgb * uHalo;
  c *= uExpo;
  float peak = max(1e-6, max(c.r, max(c.g, c.b)));
  float excess = max(0., peak - 1.75);
  vec3 bounded = c * ((peak - excess + excess / (1. + excess / 2.8)) / peak);
  vec3 j = agx(bounded);
  j *= min(1., .97 / max(1e-5, max(j.r, max(j.g, j.b))));
  vec3 d = pow(max(j, vec3(0.)), vec3(1. / 2.2));
  d += (hash(gl_FragCoord.xy + fract(uT) * 91.) - .5) / 255.;
  o = vec4(clamp(d, 0., 1.), 1.);
}`,
};

// ---------------------------------------------------------------------------
// Création du pipeline
// ---------------------------------------------------------------------------
// Le pipeline est d'abord essayé sur un canevas de test : si WebGL2 ou les cibles flottantes manquent, le canevas
// de la scène reste libre pour le repli Canvas 2D.
let support = null;
function creer(canvas) {
  if (support === null) { const essai = document.createElement('canvas'); essai.width = essai.height = 4; support = !!creerSurBrut(essai); }
  return support ? creerSur(canvas) : null;
}
// Android peut reprendre le contexte WebGL (écran éteint, application en arrière-plan) : à son retour, la chaîne est refaite
// sur le même canevas et celle que le reste de l'application tient en main la suit (SOCLE.gardeGL, socle/garde-gl.js).
function creerSur(canvas) {
  let cur = creerSurBrut(canvas);
  if (!cur || !window.SOCLE || !window.SOCLE.gardeGL) return cur;
  window.SOCLE.gardeGL(canvas, { restaure() { try { const n = creerSurBrut(canvas); if (n) cur = n; } catch (e) { console.warn(e); } } });
  return new Proxy({}, { get: (_, k) => cur[k], set: (_, k, v) => { cur[k] = v; return true; }, has: (_, k) => k in cur });
}
function creerSurBrut(canvas) {
  let gl = null;
  try { gl = canvas.getContext('webgl2', { alpha: false, premultipliedAlpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }); }
  catch (e) { gl = null; }
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  gl.getExtension('OES_texture_float_linear');
  gl.getExtension('EXT_color_buffer_half_float');
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  function prog(vs, fs, nom) {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error('Lumière (' + nom + ') : ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('Lumière (' + nom + ') : ' + gl.getProgramInfoLog(p));
    const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  let P;
  try {
    P = { inst: prog(VS_INST, FS_INST, 'instances') };
    for (const k in FS) P[k] = prog(VS_PLEIN, FS[k].replace('uniform sampler2D uPhoto', 'const float TAU = 6.2831853;\nuniform sampler2D uPhoto'), k);
  } catch (e) {
    console.warn(String(e.message || e).slice(0, 400));
    return null;
  }
  // tampon des instances et tableau de sommets
  const vao = gl.createVertexArray(), tampon = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
  for (let i = 0; i < 4; i++) {
    gl.enableVertexAttribArray(1 + i);
    gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 64, i * 16);
    gl.vertexAttribDivisor(1 + i, 1);
  }
  gl.bindVertexArray(null);
  const vaoPlein = gl.createVertexArray();
  gl.bindVertexArray(vaoPlein);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  function texture(w, h, flottant, filtre = gl.LINEAR) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    if (flottant) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function cible(w, h, flottant = true) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    const t = texture(w, h, flottant), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, fb, w, h };
  }
  function liberer(c) { if (c) { gl.deleteFramebuffer(c.fb); gl.deleteTexture(c.t); } }
  function image(img, mip = true, repete = false) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const w = repete ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  const noir = (() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0])); return t; })();
  const blanc = (() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 255])); return t; })();

  let W = 0, H = 0;
  const C = {};             // cibles
  let pyr = [], pyrH = [];
  const NIV = 6;
  function taille(w, h, echelleLumiere = 0.5) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (w === W && h === H && C.echelle === echelleLumiere) return;
    W = w; H = h; C.echelle = echelleLumiere;
    canvas.width = w; canvas.height = h;
    for (const k of ['air', 'fond', 'lum', 'surf', 'sortie', 'mat', 'e', 'p1', 'p2', 'scene', 'brume']) liberer(C[k]);
    const lw = w * echelleLumiere, lh = h * echelleLumiere;
    C.air = cible(lw, lh); C.fond = cible(lw, lh); C.lum = cible(w * 0.25, h * 0.25);
    C.surf = cible(w * 0.75, h * 0.75); C.sortie = cible(w, h); C.mat = cible(w * 0.75, h * 0.75, false);
    const ew = w * 0.75, eh = h * 0.75;
    C.e = cible(ew, eh); C.p1 = cible(ew, eh); C.p2 = cible(ew, eh);
    C.scene = cible(w, h); C.brume = cible(w * 0.25, h * 0.25);
    for (const c of pyr) liberer(c); for (const c of pyrH) liberer(c);
    pyr = []; pyrH = [];
    let a = w >> 1, b = h >> 1;
    for (let i = 0; i < NIV; i++) { pyr.push(cible(a, b)); pyrH.push(cible(a, b)); a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); }
    effacer();
  }
  function effacer() {
    for (const c of [C.p1, C.p2]) if (c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  function passe(pr, c, set) {
    gl.useProgram(pr.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, c ? c.fb : null);
    gl.viewport(0, 0, c ? c.w : W, c ? c.h : H);
    gl.bindVertexArray(vaoPlein);
    let unite = 0;
    set((n, v) => {
      const l = pr.u[n]; if (l == null) return;
      if (v && v.t !== undefined) v = v.t;
      if (v instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unite++); }
      else if (typeof v === 'number') gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v);
    });
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // dessine une liste d'instances dans une cible (additif, ou « par-dessus » pour la matière)
  let texGobo = noir, texRadon = blanc;
  function dessinerListe(liste, c, cadre, par) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, c.fb);
    gl.viewport(0, 0, c.w, c.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!liste || !liste.n) return;
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    if (par) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.inst.p);
    gl.uniform4f(P.inst.u.uCadre, cadre.ax, cadre.bx, cadre.ay, cadre.by);
    gl.uniform1f(P.inst.u.uIso, cadre.iso);
    if (P.inst.u.uIsoB) gl.uniform1f(P.inst.u.uIsoB, cadre.iso);
    gl.uniform2f(P.inst.u.uRes, W, H);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texGobo); gl.uniform1i(P.inst.u.uGobo, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texRadon); gl.uniform1i(P.inst.u.uRadon, 1);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon);
    gl.bufferData(gl.ARRAY_BUFFER, liste.d.subarray(0, liste.n * 16), gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, liste.n);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
  // textures 8 bits mises à jour à chaque image (tracés laser)
  const texLaser = gl.createTexture();
  function envoyer(tex, cnv) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cnv);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  // décor courant
  const decor = { photo: null, masque: null, foule: null, nuage: null, lune: null, cle: '' };
  const cache = new Map();   // image → texture
  function tex(img, mip = true, repete = false) {
    if (!img) return null;
    let t = cache.get(img);
    if (!t) { t = image(img, mip, repete); cache.set(img, t); }
    return t;
  }
  function textures(o) {
    if (o.gobo && texGobo === noir) texGobo = tex(o.gobo, true);
    if (o.radon && texRadon === blanc) { texRadon = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texRadon);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, o.radon.w, o.radon.h, 0, gl.RED, gl.UNSIGNED_BYTE, o.radon.data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); }
    if (o.nuage && !decor.nuage) decor.nuage = tex(o.nuage, false);
    if (o.luneCarte && !decor.lune) {
      decor.lune = tex(o.luneCarte, true);
      gl.bindTexture(gl.TEXTURE_2D, decor.lune); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    }
  }

  // r : { cadre, listes : { air, fond, lum, surf, sortie, mat, pyro }, laser (canvas ou null), photo, masque, foule, ...réglages }
  function rendre(r) {
    const cad = r.cadre;
    // mesure facultative (bancs d'essai) : window.__profil = {} ; chaque étape attend la fin du GPU
    const prof = typeof window !== 'undefined' && window.__profil;
    let t0 = performance.now();
    const etape = (n) => { if (!prof) return; gl.finish(); const t = performance.now(); prof[n] = (prof[n] || 0) + t - t0; t0 = t; };
    textures(r);
    gl.disable(gl.DEPTH_TEST);
    etape('textures');
    dessinerListe(r.listes.air, C.air, cad);
    dessinerListe(r.listes.fond, C.fond, cad);
    etape('faisceaux');
    dessinerListe(r.listes.lum, C.lum, cad);
    dessinerListe(r.listes.surf, C.surf, cad);
    dessinerListe(r.listes.sortie, C.sortie, cad);
    dessinerListe(r.listes.mat, C.mat, cad, true);
    etape('calques');
    // émission persistante : tracés laser (canevas 8 bits) + étincelles (instances)
    dessinerListe(r.listes.pyro, C.e, cad);
    if (r.laser) {
      envoyer(texLaser, r.laser.sortie);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      passe(P.copie, C.e, (u) => { u('uT', texLaser); u('uGain', r.gainLaser ?? 3); });
      gl.disable(gl.BLEND);
      envoyer(texLaserAir, r.laser.air);
    }
    etape('laser');
    const dt = Math.max(0, Math.min(0.1, r.dt || 0));
    for (const [p, tau] of [[C.p1, 0.045], [C.p2, 0.22 * (r.persistance ?? 1)]]) {
      const k = Math.exp(-dt / Math.max(0.01, tau));
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendColor(k, k, k, 1); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR);
      passe(P.fondu, p, () => {});
      gl.blendFunc(gl.ONE, gl.ONE);
      // dépôt : le premier tampon garde l'image nette (k → 0 pour la tête), le second la traînée
      passe(P.depot, p, (u) => { u('uE', C.e); u('uK', 1 - k); });
      gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT);
      gl.blendColor(0.0015, 0.0015, 0.0015, 0); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE);
      passe(P.fondu, p, () => {});
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
    }
    etape('persistance');
    passe(P.brume, C.brume, (u) => {
      u('uNuage', decor.nuage || noir); u('uRes', [W, H]); u('uCadre', [cad.ax, cad.bx, cad.ay, cad.by]);
      u('uT', r.t); u('uBrume', r.brume); u('uHoule', r.houle); u('uPanache', r.panache); u('uTrouee', r.trouee); u('uClub', r.club ? 1 : 0);
    });
    // l'écran LED : la vision de l'hôte (canevas) envoyée à chaque image, avec ses niveaux de détail (lumière moyenne)
    let ecranG = 0;
    if (r.ecran && r.ecranRect) {
      try {
        gl.bindTexture(gl.TEXTURE_2D, texEcran);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, r.ecran);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        ecranG = r.ecranGain ?? 1.4;
      } catch (e) { ecranG = 0; }
    }
    // composition
    const pr = r.photoRect, fr = r.fouleRect || [0, 0, 0, 0], L = r.lune || {};
    passe(P.scene, C.scene, (u) => {
      u('uPhoto', tex(r.photo) || noir); u('uMasque', tex(r.masque, true) || blanc);
      u('uAir', C.air); u('uFond', C.fond); u('uLum', C.lum); u('uSurf', C.surf); u('uSortie', C.sortie); u('uMat', C.mat);
      u('uLaser', r.laser ? texLaserAir : noir); u('uPers', C.p1); u('uPers2', C.p2); u('uTraine', r.traine ?? 0.3); u('uBrumeT', C.brume);
      u('uFoule', tex(r.foule, true, true) || noir); u('uLuneT', decor.lune || noir);
      u('uEcran', ecranG ? texEcran : noir); u('uEcranR', r.ecranRect || [0, 0, 1, 1]); u('uEcranG', ecranG);
      u('uRes', [W, H]); u('uPhotoR', pr); u('uCadre', [cad.ax, cad.bx, cad.ay, cad.by]);
      u('uT', r.t);
      u('uAmb', r.amb); u('uEclaire', r.eclaire); u('uSurfG', r.surfG); u('uLumG', r.lumG); u('uFaisG', r.faisG); u('uLaserG', r.laserG ?? 1);
      u('uNiveau', r.niveau ?? 1); u('uNoir', r.noir ?? 0);
      u('uEau', r.eau ? 1 : 0); u('uLigneEau', r.ligneEau ?? 9999);
      u('uFouleR', fr); u('uFouleA', r.fouleA || [0, 0, 0, 0]); u('uFouleB', r.fouleB || [1, 0, 0.4, 0]);
      u('uCiel', r.ciel || 0); u('uHorizon', r.horizon ?? H * 0.5);
      u('uLune', L.xyr || [-1e4, -1e4, 0]); u('uLuneA', L.S || [0, 0, 1, 0]);
      const M = L.M || [1, 0, 0, 0, 1, 0, 0, 0, 1];
      u('uLuneX', [M[0], M[1], M[2]]); u('uLuneY', [M[3], M[4], M[5]]); u('uLuneZ', [M[6], M[7], M[8]]); u('uLuneC', L.C || [0, 0, 0]);
      const pl = L.pl || new Float32Array(20), pc = L.plC || new Float32Array(15);
      gl.useProgram(P.scene.p);
      if (P.scene.u.uPl) gl.uniform4fv(P.scene.u.uPl, pl);
      if (P.scene.u.uPlC) gl.uniform3fv(P.scene.u.uPlC, pc);
    });
    etape('composition');
    // halo en pyramide
    let src = C.scene;
    for (let i = 0; i < NIV; i++) {
      const d = pyr[i];
      passe(P.bas, d, (u) => { u('uT', src); u('uTx', [1 / src.w, 1 / src.h]); u('uPremier', i === 0 ? 1 : 0); });
      src = d;
    }
    let petit = pyr[NIV - 1];
    for (let i = NIV - 2; i >= 0; i--) {
      const d = pyrH[i];
      passe(P.haut, d, (u) => { u('uPetit', petit); u('uCur', pyr[i]); u('uTx', [1 / petit.w, 1 / petit.h]); });
      petit = d;
    }
    etape('halo');
    passe(P.tirage, null, (u) => { u('uS', C.scene); u('uH', pyrH[0]); u('uExpo', r.expo ?? 1); u('uHalo', r.halo ?? 0.06); u('uT', r.t); });
    etape('tirage');
  }
  const texLaserAir = gl.createTexture(), texEcran = gl.createTexture();
  return { gl, taille, rendre, effacer, get W() { return W; }, get H() { return H; } };
}

// ---------------------------------------------------------------------------
// Profil des gobos vus de côté (transformée de Radon de la planche) : les stries dans la brume
// ---------------------------------------------------------------------------
function radonGobos(img) {
  const N = 128, A = 32, S = 64;   // 128 px par gobo, 32 angles sur un demi-tour, 64 échantillons en travers
  const c = document.createElement('canvas'); c.width = N * 4; c.height = N * 4;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, N * 4, N * 4);
  const px = x.getImageData(0, 0, N * 4, N * 4).data;
  const data = new Uint8Array(S * A * 16);
  const lit = (g, u, v) => {        // u, v dans [-1, 1] sur le disque du gobo (rayon 0,86 de la case pour éviter l'anneau)
    const cx = (g % 4) * N + N / 2, cy = Math.floor(g / 4) * N + N / 2;
    const X = Math.round(cx + u * N * 0.43), Y = Math.round(cy + v * N * 0.43);
    return px[(Y * N * 4 + X) * 4] / 255;
  };
  for (let g = 0; g < 16; g++)
    for (let a = 0; a < A; a++) {
      const th = (a / A) * Math.PI, cs = Math.cos(th), sn = Math.sin(th);
      let max = 1e-6; const ligne = new Float32Array(S);
      for (let s = 0; s < S; s++) {
        const l = (s / (S - 1)) * 2 - 1; let somme = 0, n = 0;
        for (let k = -24; k <= 24; k++) {
          const m = k / 24;
          if (l * l + m * m > 1) continue;
          somme += lit(g, l * cs - m * sn, l * sn + m * cs); n++;
        }
        ligne[s] = n ? somme / Math.max(n, 30) : 0;
        max = Math.max(max, ligne[s]);
      }
      for (let s = 0; s < S; s++) data[(g * A + a) * S + s] = Math.round(255 * Math.min(1, ligne[s] / max));
    }
  return { w: S, h: A * 16, data };
}

// ---------------------------------------------------------------------------
// La brume : champ de bruit simplex calculé une fois (repris de l'ancien rendu)
// ---------------------------------------------------------------------------
function nuageBrume(seed = 325453) {
  const { createNoise3D } = interne.bibliotheques;
  const noise = createNoise3D(() => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296);
  const width = 480, height = 256;
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const n = c.getContext('2d'), img = n.createImageData(width, height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const px = x * 0.014, py = y * 0.025;
      const a = noise(px * 0.71, py * 0.6, 4.2), b = noise(px * 0.93, py * 0.81, 6);
      const u = px + 0.5 * a, v = py + 0.46 * b + 0.21 * a;
      const d = noise(u, v, 0.5) + noise(2 * u, 2 * v, 2) * 0.53 + noise(4 * u, 4 * v, 4) * 0.31 + noise(8 * u, 8 * v, 8) * 0.15 + noise(16 * u, 16 * v, 6) * 0.07;
      const q = (y * width + x) * 4;
      img.data[q] = img.data[q + 1] = img.data[q + 2] = 255;
      img.data[q + 3] = Math.max(0, Math.min(1, 0.39 + d * 0.82)) * 255;
    }
  n.putImageData(img, 0, 0);
  return c;
}

// ---------------------------------------------------------------------------
// Pyrotechnie de scène (d'après les feux d'artifice : jets, fontaines, cascades, bengales ; corps noir ; segment parcouru)
// Les étincelles vivent en unités logiques (1 m ≈ 70 unités entre le plafond et le sol), sont dessinées en traits doux
// du segment parcouru depuis l'image précédente (la persistance du volume en fait des traînées), et chaque source
// éclaire la salle et la foule par la lumière de salle (couleur du corps noir ou des sels).
// ---------------------------------------------------------------------------
// corps noir → RGB linéaire normalisé (approximation de Planck × CIE, assez juste de 1000 à 4000 K)
function corpsNoir(T) {
  const t = T / 100;
  let r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
  let g = t <= 66 ? 99.47 * Math.log(t) - 161.1 : 288.1 * Math.pow(t - 60, -0.0755);
  let b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5 * Math.log(t - 10) - 305.0;
  const f = (x) => { x = Math.max(0, Math.min(255, x)) / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return [f(r), f(g), f(b)];
}
const ROUGE_SR = [1, 0.06, 0.03];          // bengale : rouge du strontium
const hasard = (() => { let s = 1234567; return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296); })();
class Pyro {
  constructor(max = 5200) {
    this.max = max; this.n = 0;
    const F = () => new Float32Array(max);
    this.x = F(); this.y = F(); this.px = F(); this.py = F(); this.vx = F(); this.vy = F();
    this.age = F(); this.vie = F(); this.T = F(); this.k = new Uint8Array(max); this.e = F();
    this.reste = {};      // fractions d'étincelles non encore émises, par source
    this.flamme = 0;      // dernier jet de flammes (temps)
    this.fx = 'none';
  }
  naitre(x, y, vx, vy, vie, T, k, e = 1) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.x[i] = this.px[i] = x; this.y[i] = this.py[i] = y; this.vx[i] = vx; this.vy[i] = vy;
    this.age[i] = 0; this.vie[i] = vie; this.T[i] = T; this.k[i] = k; this.e[i] = e;
  }
  emettre(cle, debit, dt, f) {
    const v = (this.reste[cle] || 0) + debit * dt;
    const n = Math.floor(v); this.reste[cle] = v - n;
    for (let i = 0; i < n; i++) f(i / Math.max(1, n));
  }
  etape(dt, t, frame, L, base) {
    const fx = frame.fall && frame.fall !== 'none' ? frame.fall : 'none';
    if (fx !== this.fx) { this.fx = fx; this.reste = {}; }
    const c0 = base === 'club' ? 264 : 171, f0 = base === 'club' ? 780 : 671, m = (f0 - c0) / 7;
    const g = 9.8 * m;
    const dens = clampV((frame.level ?? 1) * (frame.density ?? 0.85), 0, 1.2);
    const bpm = frame.bpm || 120;
    if (dt > 0 && dens > 0.01) {
      if (fx === 'gold') {               // gerbes d'or au nez de scène, battues par vagues
        const xs = [430, 610, 990, 1170];
        xs.forEach((x0, j) => {
          const vague = 0.55 + 0.45 * Math.sin(t * 1.7 + j * 1.3);
          this.emettre('g' + j, 300 * dens * vague, dt, () => {
            const a = (hasard() - 0.5) * 0.2, v = (9 + hasard() * 3.5) * m;
            this.naitre(x0 + (hasard() - 0.5) * 8, f0 - 4, Math.sin(a) * v, -Math.cos(a) * v, 0.6 + hasard() * 0.6, 1900 + hasard() * 500, 0, 1.2);
          });
          L.lum.halo(x0, f0 - 160, 380, 420, '#ffb050', 0.42 * dens * vague);
          L.sortie.halo(x0, f0 - 6, 18, 12, '#ffd9a0', 1.2 * dens * vague, true);
        });
      } else if (fx === 'rideau') {      // rideau de fontaines : dix petites gerbes serrées en fond de scène
        for (let j = 0; j < 10; j++) {
          const x0 = 380 + j * 93.3, ond = 0.6 + 0.4 * Math.sin(t * 3 - j * 0.7);
          this.emettre('r' + j, 120 * dens * ond, dt, () => {
            const a = (hasard() - 0.5) * 0.12, v = (5.2 + hasard() * 1.8) * m;
            this.naitre(x0, f0 - 60, Math.sin(a) * v, -Math.cos(a) * v, 0.55 + hasard() * 0.4, 2300 + hasard() * 600, 0, 0.9);
          });
          if (j % 3 === 0) L.lum.halo(x0, f0 - 200, 260, 320, '#ffd8a8', 0.22 * dens * ond);
        }
      } else if (fx === 'cascade') {     // cascade : une pluie d'étincelles d'argent qui tombe des perches
        // des perches (douze points d'accroche) : chaque filet a sa densité qui respire
        for (let j = 0; j < 12; j++) {
          const x0 = 330 + j * 85, fil = 0.5 + 0.5 * Math.sin(t * 0.9 + j * 2.1);
          this.emettre('c' + j, 75 * dens * fil, dt, () => {
            this.naitre(x0 + (hasard() - 0.5) * 60, c0 + 30 + hasard() * 10, (hasard() - 0.5) * 0.5 * m, hasard() * 0.4 * m, 1.1 + hasard() * 0.8, 2500 + hasard() * 700, 1, 0.8);
          });
        }
        for (let j = 0; j < 4; j++) L.lum.halo(420 + j * 253, c0 + 220, 360, 520, '#fff0dc', 0.26 * dens);
        L.sortie.halo(800, c0 + 30, 560, 10, '#ffffff', 0.5 * dens, true);
      } else if (fx === 'flies') {       // braises qui montent lentement, en suspension
        this.emettre('f', 55 * dens, dt, () => {
          this.naitre(120 + hasard() * 1360, f0 + 20 - hasard() * 60, (hasard() - 0.5) * 0.4 * m, -(0.4 + hasard() * 0.7) * m, 3 + hasard() * 3, 1300 + hasard() * 400, 2, 0.6);
        });
      } else if (fx === 'bengales') {    // bengales rouges tenues dans la foule : flamme, fumée éclairée, étincelles
        const xs = [260, 560, 1030, 1340];
        xs.forEach((x0, j) => {
          const y0 = f0 + 55 + (j % 2) * 25;      // tenues à bout de bras, au-dessus des têtes
          const fl = 0.8 + 0.2 * Math.sin(t * 23 + j * 5) * Math.sin(t * 7.3 + j);
          L.sortie.halo(x0, y0, 22, 30, '#ff3020', 2.2 * dens * fl, true);
          L.lum.halo(x0, y0 - 60, 520, 460, '#ff2a14', 1.1 * dens * fl);
          L.fond.halo(x0 + Math.sin(t * 0.4 + j) * 40, y0 - 240, 260, 300, '#ff3a20', 0.18 * dens);
          L.air.halo(x0 + Math.sin(t * 0.3 + j) * 60, y0 - 420, 340, 300, '#ff3a20', 0.08 * dens);
          this.emettre('b' + j, 70 * dens, dt, () => {
            const a = hasard() * TAU, v = (0.6 + hasard() * 1.6) * m;
            this.naitre(x0, y0 - 10, Math.cos(a) * v, -Math.abs(Math.sin(a)) * v - 0.6 * m, 0.4 + hasard() * 0.4, 1800, 3, 0.8);
          });
        });
      } else if (fx === 'flammes') {     // jets de flammes au nez de scène, sur les temps
        const per = 4 * 60 / bpm, ph = (t % per) / per;
        if (ph < 0.22) {
          [380, 640, 960, 1220].forEach((x0, j) => {
            this.emettre('j' + j, 900 * dens, dt, () => {
              const v = (12 + hasard() * 6) * m;
              this.naitre(x0 + (hasard() - 0.5) * 10, f0 - 6, (hasard() - 0.5) * 1.6 * m, -v, 0.3 + hasard() * 0.35, 1900 + hasard() * 400, 4, 1);
            });
            L.sortie.halo(x0, f0 - 20, 30, 40, '#ffe2a0', 2 * dens * (1 - ph / 0.22), true);
            L.lum.halo(x0, f0 - 260, 520, 620, '#ff8a2a', 1.3 * dens * (1 - ph / 0.22));
          });
        }
      } else if (fx === 'snow') {
        this.emettre('s', 90 * dens, dt, () => this.naitre(hasard() * 1600, -20, (hasard() - 0.5) * 0.3 * m, (0.5 + hasard() * 0.4) * m, 11, 0, 5, 1));
      } else if (fx === 'paper') {
        this.emettre('p', 70 * dens, dt, () => this.naitre(hasard() * 1600, -20, (hasard() - 0.5) * 0.6 * m, (0.8 + hasard() * 0.6) * m, 9, hasard() * 6, 6, 1));
      }
    }
    // intégration et dessin
    const PAL = ['#ff3883', '#53eef6', '#ffc536', '#a692ff', '#e1ffa3', '#ffd6ab'];
    let i = 0;
    while (i < this.n) {
      const k = this.k[i];
      this.age[i] += dt;
      if (this.age[i] >= this.vie[i] || this.y[i] > f0 + 400) {
        const j = --this.n;
        for (const A of [this.x, this.y, this.px, this.py, this.vx, this.vy, this.age, this.vie, this.T, this.e]) A[i] = A[j];
        this.k[i] = this.k[j];
        continue;
      }
      this.px[i] = this.x[i]; this.py[i] = this.y[i];
      if (dt > 0) {
        if (k === 2) {        // braise : flotte et ondule
          this.vx[i] += Math.sin(t * 1.3 + i) * 0.4 * m * dt; this.vy[i] -= 0.05 * m * dt;
        } else if (k === 4) { // flamme : monte et ralentit
          this.vx[i] *= Math.exp(-dt * 2); this.vy[i] *= Math.exp(-dt * 2.6);
        } else if (k >= 5) {  // neige, confettis : flottent
          this.vx[i] = Math.sin(t * 0.9 + i * 1.7) * 0.5 * m; 
        } else {
          const tr = k === 1 ? 1.6 : 0.9;   // traînée de l'air
          this.vx[i] *= Math.exp(-dt * tr); this.vy[i] = this.vy[i] * Math.exp(-dt * tr) + g * dt;
          if (this.y[i] > f0 && this.vy[i] > 0 && k !== 3) { this.vy[i] *= -0.25; this.vx[i] *= 0.6; this.y[i] = f0; }
        }
        this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt;
      }
      const u = this.age[i] / this.vie[i];
      if (k === 5) {
        L.sortie.halo(this.x[i], this.y[i], 2.6, 2.6, '#d8f6ff', 0.55 * (1 - u * u), true);
      } else if (k === 6) {
        L.mat.boite(this.x[i], this.y[i], 7, 4 + 3 * Math.abs(Math.cos(t * 5 + i)), t * 3 + i, PAL[Math.floor(this.T[i]) % 6], Math.min(1, (1 - u) * 4));
      } else if (k === 4) {
        const T = this.T[i] * (1 - 0.5 * u), cb = corpsNoir(T), e = 3.2 * (1 - u) * (1 - u) * this.e[i];
        const rr = 9 + 46 * u;
        L.pyro.pousser(this.x[i], this.y[i], 0, 0, rr, rr * 1.25, 0, 0, cb[0] * e, cb[1] * e, cb[2] * e, e, 0, 1, 0, 0);
      } else {
        const T = this.T[i] * (1 - 0.35 * u), cb = k === 3 ? ROUGE_SR : corpsNoir(T);
        const sc = k === 1 && ((i * 7 + Math.floor(t * 20)) % 5 === 0) ? 2.2 : 1;    // scintillement de l'argent
        const e = 7 * this.e[i] * (1 - u) * sc;
        L.pyro.trait(this.px[i], this.py[i], this.x[i], this.y[i], k === 2 ? 1.4 : 1.15, cb[0] * e, cb[1] * e, cb[2] * e);
      }
      i++;
    }
  }
}
const clampV = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------------
// Ciel réel (d'après ciel-reel.js de nos briques) : Lune (vraie phase, vraies mers, libration) et planètes à l'heure de
// l'appareil, pour un lieu par défaut au centre de la France (jamais la position de la personne). Le beau prime :
// l'azimut est replié sur l'écran (le Sud au centre) et la hauteur compressée dans le ciel visible.
// ---------------------------------------------------------------------------
const PLANETES = [
  { id: 'Mercury', couleur: [1, 0.94, 0.86] }, { id: 'Venus', couleur: [1, 0.97, 0.9] }, { id: 'Mars', couleur: [1, 0.62, 0.42] },
  { id: 'Jupiter', couleur: [1, 0.93, 0.8] }, { id: 'Saturn', couleur: [1, 0.87, 0.62] },
];
const D = Math.PI / 180;
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cro = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function instant() {
  try { const q = new URLSearchParams(location.search).get('date'); if (q) { const d = new Date(q); if (!isNaN(d)) return d; } } catch (e) { /* adresse illisible */ }
  return new Date();
}
function etatCiel() {
  const A = interne.bibliotheques.Astronomy; if (!A) return null;
  try {
    const obs = new A.Observer(46.6, 2.0, 0), t = A.MakeTime(instant());
    const hor = (corps) => { const eq = A.Equator(corps, t, obs, true, true), h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; };
    const lu = hor('Moon'), il = A.Illumination('Moon', t), phase = A.MoonPhase(t) / 360;
    const rot = A.Rotation_EQJ_HOR(t, obs);
    const hv = (v) => { const r = A.RotateVector(rot, new A.Vector(v[0], v[1], v[2], t)); return [r.x, r.y, r.z]; };
    const gm = A.GeoVector('Moon', t, true), gs = A.GeoVector('Sun', t, true), ov = A.ObserverVector(t, obs, false);
    const l = nrm(hv([gm.x - ov.x, gm.y - ov.y, gm.z - ov.z]));
    const sol = nrm(hv([gs.x - gm.x, gs.y - gm.y, gs.z - gm.z]));
    let u = [-l[0] * l[2], -l[1] * l[2], 1 - l[2] * l[2]];
    u = Math.hypot(u[0], u[1], u[2]) < 1e-6 ? [1, 0, 0] : nrm(u);
    const r = cro(l, u), v = [-l[0], -l[1], -l[2]];
    const ax = A.RotationAxis('Moon', t), pole = [ax.north.x, ax.north.y, ax.north.z], Wr = ax.spin * D;
    const N = nrm(cro([0, 0, 1], pole)), Pp = cro(pole, N);
    const xb = N.map((c, i) => Math.cos(Wr) * c + Math.sin(Wr) * Pp[i]), yb = cro(pole, xb);
    const ligne = (a) => { const h = hv(a); return [dot3(h, r), dot3(h, u), dot3(h, v)]; };
    const lumiere = il.phase_fraction * Math.min(1, Math.max(0, lu.alt / 25));
    return {
      lune: { alt: lu.alt, az: lu.az, fraction: il.phase_fraction, phase, lumiere, M: [].concat(ligne(xb), ligne(yb), ligne(pole)), S: [dot3(sol, r), dot3(sol, u), dot3(sol, v)] },
      planetes: PLANETES.map((p) => { const h = hor(p.id); return { alt: h.alt, az: h.az, mag: A.Illumination(p.id, t).mag, couleur: p.couleur }; }),
    };
  } catch (e) { return null; }
}
let cielEtat = null, cielT = -1e9;
const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function ciel(cad, lieu, orient) {
  const now = performance.now();
  if (!cielEtat || now - cielT > 5000) { cielT = now; cielEtat = etatCiel(); }
  const def = lieu[orient] || lieu.paysage;
  const l = cad.l, h = cad.h;
  const horizon = cad.photo[1] + cad.photo[3] * (def.horizon ?? 0.45);
  const res = { horizon, lune: null, coupole: lieu.ciel === 'coupole' };
  if (!cielEtat || res.coupole) return res;   // planétarium : des étoiles projetées sur la coupole, sans Lune
  const E = cielEtat, Lu = E.lune;
  const R = Math.max(7, Math.min(l, h) * 0.034);
  const place = (alt, az) => {
    const du = (((az - 180) % 360) + 540) % 360 - 180, u = Math.max(-1.3, Math.min(1.3, du / 95));
    const e = 0.38 + 0.52 * (1 - Math.exp(-Math.max(0, alt) / 28));
    return [l * (0.5 + 0.42 * Math.tanh(1.1 * u)), horizon * (1 - e)];
  };
  const vis = lisse(-0.8, 3, Lu.alt);
  const [lx, ly] = place(Lu.alt, Lu.az);
  const pl = new Float32Array(20), co = new Float32Array(15), k = Math.max(0.7, h / 900);
  E.planetes.forEach((q, i) => {
    const pv = lisse(-0.8, 3, q.alt); if (pv <= 0) return;
    let [x, y] = place(q.alt, q.az);
    if (vis > 0) { let dx = x - lx, dy = y - ly, dm = Math.hypot(dx, dy); const mini = 3.4 * R; if (dm < mini) { if (dm < 1e-3) { dx = 0.6; dy = -0.8; dm = 1; } x = lx + dx / dm * mini; y = ly + dy / dm * mini; } }
    const bas = lisse(0, 12, q.alt), ext = 0.4 + 0.6 * bas;
    pl.set([x, y, k * Math.min(1.7, Math.max(0.85, 0.95 + 0.11 * (1.5 - q.mag))), Math.min(1.5, Math.max(0.4, 0.45 + 0.22 * (1.5 - q.mag))) * ext * pv * 0.6], i * 4);
    co.set([q.couleur[0], q.couleur[1] * (0.8 + 0.2 * bas), q.couleur[2] * (0.55 + 0.45 * bas)], i * 3);
  });
  const chaud = lisse(0, 14, Lu.alt), t0 = [1, 0.72, 0.45], t1 = [1, 0.95, 0.84];
  res.lune = {
    xyr: vis > 0 ? [lx, ly, R] : [-1e4, -1e4, R], S: [Lu.S[0], Lu.S[1], Lu.S[2], vis], M: Lu.M,
    C: t0.map((a, i) => (a + (t1[i] - a) * chaud) * 0.9 * vis), pl, plC: co,
  };
  return res;
}

// preparerVolume : gardé pour lumiere-monter.js (plus rien à décompresser), à retirer quand l'interface ne l'appelle plus
return { creer, Liste, SORTE, lineaire, radonGobos, nuageBrume, Pyro, ciel, corpsNoir, preparerVolume: () => Promise.resolve() };
});

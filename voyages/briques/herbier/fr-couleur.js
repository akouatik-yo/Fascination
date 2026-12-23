/* L'Herbier de l'infini — fr-couleur.js : les matières de l'infini.
   Deux temps, pour que la couleur ne coûte rien à l'affichage et ne fasse jamais de couture entre images-clés :
   1. à la clé (FS_COLORER) : le brut (itération lissée, distance estimée, normale, rayures) devient une « matière neutre »
      RGBA8 filtrable et à mipmaps : R,G = vecteur de phase (cos, sin de 2π·t), B = modelé (relief × filigrane),
      A = proximité de la frontière (1 = intérieur). t = densité · (√(n + 9) − 3) : une échelle qui garde du contraste du
      plan entier jusqu'aux grandes profondeurs, et qui ne dépend d'aucune statistique de l'image (rien ne glisse d'une clé
      à l'autre). Là où les bandes deviennent plus fines qu'un pixel, le vecteur de phase s'amenuise (anticrénelage).
   2. à l'affichage (GLSL_MATIERE) : palette cyclique en OKLab (Björn Ottosson, 2020), nuit, papier, encre, lueur des
      filaments, saturation et teinte (montée psychédélique) : tout est réglable à chaque image sans recalcul.
   FR.MATIERES, FR.couleur.{ FS_COLORER, GLSL_MATIERE, poser, etat, melanger, versLab } */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // sRGB → OKLab
  function versLab(c) {
    const lin = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const l = Math.cbrt(0.4122214708 * lin[0] + 0.5363325363 * lin[1] + 0.0514459929 * lin[2]);
    const m = Math.cbrt(0.2119034982 * lin[0] + 0.6806995451 * lin[1] + 0.1073969566 * lin[2]);
    const s = Math.cbrt(0.0883024619 * lin[0] + 0.2817188376 * lin[1] + 0.6299787005 * lin[2]);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }

  // Chaque matière : palette cyclique (4 à 6 couleurs), puis ce qui l'habille.
  //   nuit : assombrit loin de la frontière (0 = non) ; papier : le lointain devient papier ; encre : liserés sombres sur les
  //   filaments ; filament : couleur des détails plus fins qu'un pixel ; fond : intérieur ; sat : saturation ; relief, filigrane.
  const M = [
    { id: 'herbier', nom: 'Herbier', sous: 'planche ancienne : mousses, ocres, rouilles, encre sépia',
      pal: ['#355c2f', '#8aa452', '#dcb954', '#b45a38', '#6b3d5c', '#2f6b5e'], nuit: 0.1, papier: 0.8, papierC: '#f0e6cc',
      encre: 0.5, filament: '#2a1d14', fond: '#1b2a1d', sat: 1, relief: 0.55, filigrane: 0.7, lueur: 0 },
    { id: 'joyaux', nom: 'Joyaux', sous: 'saphir, émeraude, or et rubis sur la nuit',
      pal: ['#1d3fb8', '#e9b949', '#0c8a63', '#a3123a', '#2bb3c0', '#6b2fae'], nuit: 0.9, papier: 0, papierC: '#000000',
      encre: 0, filament: '#0b0d22', fond: '#04050b', sat: 1.08, relief: 0.6, filigrane: 0.45, lueur: 0.7 },
    { id: 'emaux', nom: 'Émaux profonds', sous: 'indigo, turquoise, or',
      pal: ['#1b1035', '#1e6f6b', '#d9a441', '#2b4fa0', '#7a2e5a'], nuit: 0.55, papier: 0, papierC: '#000000',
      encre: 0.2, filament: '#120a22', fond: '#0b0818', sat: 1, relief: 0.7, filigrane: 0.4, lueur: 0.4 },
    { id: 'verre', nom: 'Verre lumineux', sous: 'nuit bleue, cyan, givre',
      pal: ['#0b2a3a', '#2e8fa8', '#bfe9f2', '#4fb7c9', '#163f66'], nuit: 0.35, papier: 0, papierC: '#000000',
      encre: 0, filament: '#071d29', fond: '#04121a', sat: 1, relief: 0.75, filigrane: 0.3, lueur: 0.8 },
    { id: 'taille-douce', nom: 'Taille-douce', sous: 'gravure, papier chaud, or',
      pal: ['#ede5d2', '#b18b3e', '#3a322a', '#8a7556'], nuit: 0, papier: 0.9, papierC: '#ede5d2',
      encre: 0.9, filament: '#1b1815', fond: '#1b1815', sat: 0.9, relief: 0.5, filigrane: 0.8, lueur: 0 },
    { id: 'encre', nom: 'Encre sur papier', sous: 'noir de Chine, craie',
      pal: ['#f4f1e8', '#5c6b60', '#23262b', '#a8aea4'], nuit: 0, papier: 0.95, papierC: '#f4f1e8',
      encre: 1, filament: '#16181c', fond: '#16181c', sat: 0.7, relief: 0.35, filigrane: 0.6, lueur: 0 },
    { id: 'phospho', nom: 'Phosphorescence', sous: 'nuit, mousse lumineuse',
      pal: ['#04140f', '#2fbf8f', '#a8f0c8', '#0f5c48', '#57e0b0'], nuit: 0.7, papier: 0, papierC: '#000000',
      encre: 0, filament: '#03130d', fond: '#020806', sat: 1, relief: 0.45, filigrane: 0.35, lueur: 0.9 },
    { id: 'psyche', nom: 'Psychédélique', sous: 'toutes les couleurs, qui tournent',
      pal: ['#ff2a6d', '#ffb400', '#3cff8f', '#1fb6ff', '#9b4dff', '#ff4dd2'], nuit: 0.25, papier: 0, papierC: '#000000',
      encre: 0, filament: '#14021c', fond: '#07020c', sat: 1.25, relief: 0.5, filigrane: 0.5, lueur: 0.6 }
  ];
  for (const m of M) {
    m.couleurs = m.pal.slice(0, 3).map(hex);
    m.apercu = 'linear-gradient(135deg,' + m.pal.slice(0, 4).join(',') + ')';
    m.phase = 0;
  }
  FR.MATIERES = M;

  // État de couleur affiché : palette OKLab (6 places, cyclique), et habillage. Interpolable (voyage).
  function etat(id, couleursPerso) {
    const m = M.find((x) => x.id === id) || M[0];
    const pal = (couleursPerso && couleursPerso.length ? couleursPerso : m.pal.map(hex)).map(versLab);
    while (pal.length < 6) pal.push(...pal.slice(0, 6 - pal.length));
    return { pal: pal.slice(0, 6), nb: Math.min(6, (couleursPerso || m.pal).length), nuit: m.nuit, papier: m.papier,
      papierC: versLab(hex(m.papierC)), encre: m.encre, filament: versLab(hex(m.filament)), fond: versLab(hex(m.fond)),
      sat: m.sat, lueur: m.lueur, relief: m.relief, filigrane: m.filigrane, teinte: 0, phase: 0 };
  }
  // mélange de deux états (t de 0 à 1) ; la palette se mélange place par place en OKLab (étendue à 6 places)
  function melanger(a, b, t) {
    const L = (x, y) => x + (y - x) * t, V = (x, y) => x.map((v, i) => L(v, y[i]));
    const etendre = (e) => { const p = []; for (let i = 0; i < 6; i++) p.push(e.pal[Math.floor(i * e.nb / 6)]); return p; };
    const pa = a.nb === 6 ? a.pal : etendre(a), pb = b.nb === 6 ? b.pal : etendre(b);
    return { pal: pa.map((c, i) => V(c, pb[i])), nb: 6, nuit: L(a.nuit, b.nuit), papier: L(a.papier, b.papier),
      papierC: V(a.papierC, b.papierC), encre: L(a.encre, b.encre), filament: V(a.filament, b.filament), fond: V(a.fond, b.fond),
      sat: L(a.sat, b.sat), lueur: L(a.lueur, b.lueur), relief: L(a.relief, b.relief), filigrane: L(a.filigrane, b.filigrane),
      teinte: L(a.teinte, b.teinte), phase: L(a.phase, b.phase) };
  }

  // ---------- 1. à la clé : brut → matière neutre ----------
  const FS_COLORER = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uB0, uB1;
uniform float uNBase, uDens, uDensite, uRelief, uFiligrane, uAngle;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 a = floor(texelFetch(uB0, c, 0) * 255. + .5);
  if (a.a > 254.5) { o = vec4(.5, .5, .6, 1.); return; }
  vec4 b = floor(texelFetch(uB1, c, 0) * 255. + .5);
  float n = (a.r * 65536. + a.g * 256. + a.b) / 256. + uNBase;
  float deS = exp2(a.a / 11. - 8.) / uDens;                 // distance estimée en pixels d'écran
  float t = uDensite * (sqrt(n + 9.) - 3.);
  // anticrénelage : fréquence des bandes par pixel ≈ dt/dn · dn/dpx, avec dn/dpx ≈ 1,44 / distance
  float f = uDensite / (2. * sqrt(n + 9.)) * 1.44 / max(deS, 1e-3);
  float mag = 1. / (1. + 6. * f * f);
  vec2 v = vec2(cos(6.2831853 * t), sin(6.2831853 * t)) * mag;
  // modelé : normale z/z' éclairée du haut à gauche, rayures en filigrane ; effacés sous le pixel (bruit) ; loin de la frontière,
  // c'est l'affichage qui les efface, à l'échelle vraie (sinon deux clés superposées n'auraient pas la même lumière : bord visible)
  float an = 6.2831853 * (b.b * 256. + b.a) / 65535. - uAngle;   // normale dans le repère de l'écran
  float sh = (dot(vec2(cos(an), sin(an)), vec2(-.6, .8)) + 1.5) / 2.5;
  float net = smoothstep(.25, 1.5, deS);
  sh = mix(.6, sh, net * uRelief);                   // 0,6 : la moyenne de l'éclairage, effacer le relief ne change pas la luminosité
  float st = mix(1., .72 + .56 * (b.g / 255.), uFiligrane * net);
  float prox = clamp((14. - log2(deS)) / 21., 0., .94);
  o = vec4(v * .5 + .5, clamp(sh * st, 0., 1.), prox);
}`;

  // ---------- 2. à l'affichage : matière neutre → couleur ----------
  const GLSL_MATIERE = `
uniform vec3 uPal[6];
uniform int uNb;
uniform float uPhase, uNuit, uPapier, uEncre, uSat, uTeinte, uLueur, uEclat;
uniform vec3 uPapierC, uFilament, uFond;
vec3 labVersRgb(vec3 c) {
  float l_ = c.x + .3963377774 * c.y + .2158037573 * c.z, m_ = c.x - .1055613458 * c.y - .0638541728 * c.z, s_ = c.x - .0894841775 * c.y - 1.291485548 * c.z;
  float l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  vec3 r = vec3(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s);
  r = clamp(r, 0., 1.);
  return mix(12.92 * r, 1.055 * pow(r, vec3(1. / 2.4)) - .055, step(.0031308, r));
}
vec3 palette(float t) {
  float x = fract(t) * float(uNb); int i = int(floor(x)); float f = x - float(i);
  f = f * f * (3. - 2. * f);
  vec3 a = uPal[0], b = uPal[0];
  for (int k = 0; k < 6; k++) { if (k == i) a = uPal[k]; if (k == (i + 1 == uNb ? 0 : i + 1)) b = uPal[k]; }
  return mix(a, b, f);
}
// s : matière neutre (filtrée) ; renvoie la couleur sRGB
vec3 matiere(vec4 s) {
  vec2 v = s.rg * 2. - 1.;
  float mag = length(v);
  if (mag < 1e-4) v = vec2(1., 0.);                          // angle indéfini (certaines cartes graphiques rendent alors du noir)
  float lde = 14. - min(s.a, .94) * 21.;                      // log2 distance à la frontière (px d'écran)
  s.b = mix(s.b, .6, smoothstep(3., 8., lde));                // loin de toute frontière : ni relief ni rayures
  vec3 lab = palette(atan(v.y, v.x) * .15915494 + uPhase);
  lab.x *= clamp(s.b / .6, .3, 1.6);                          // modelé : relief et filigrane (neutre à 0,6)
  float E = mix(1., .2 + .8 * exp2(-max(lde - 1.5, 0.) * .5), uNuit);     // la nuit, loin des filaments : sombre, jamais noire
  lab.x *= E; lab.yz *= pow(E, .6);
  float rim = exp(-(lde - .6) * (lde - .6) / 1.8);           // liseré lumineux le long de la frontière
  lab = mix(lab, vec3(min(.97, lab.x + .3), lab.yz * .9), uLueur * rim * .85);
  float wf = max(1. - smoothstep(-2.6, -.1, lde), 1. - smoothstep(.05, .5, mag));   // détails plus fins qu'un pixel
  lab = mix(lab, uFilament, wf * mix(.85, 1., uEncre));
  lab = mix(lab, uPapierC, uPapier * smoothstep(1.5, 7., lde));
  float ct = cos(uTeinte), stn = sin(uTeinte);
  lab.yz = mat2(ct, stn, -stn, ct) * lab.yz * uSat;
  lab.x *= uEclat;
  vec3 c = labVersRgb(lab);
  vec3 fond = labVersRgb(vec3(uFond.x * (.88 + .2 * s.b) * uEclat, uFond.yz));
  c = mix(c, fond, smoothstep(.955, .99, s.a));
  return c.r + c.g + c.b >= 0. ? c : fond;                    // un calcul hors limites ne donne pas un trou
}`;

  // uniformes de la passe à la clé
  function poser(gl, u, U, k) {
    gl.uniform1i(u.uB0, 0); gl.uniform1i(u.uB1, 1);
    gl.uniform1f(u.uNBase, k.nBase || 0);
    gl.uniform1f(u.uDens, k.dens || 1);
    gl.uniform1f(u.uAngle, k.angle || 0);
    gl.uniform1f(u.uDensite, (U && U.densite) || 1);
    gl.uniform1f(u.uRelief, U && U.relief != null ? U.relief : 0.6);
    gl.uniform1f(u.uFiligrane, U && U.filigrane != null ? U.filigrane : 0.5);
  }
  // uniformes de l'affichage
  function poserAffichage(gl, u, e, eclat) {
    const flat = new Float32Array(18); e.pal.forEach((c, i) => flat.set(c, i * 3));
    gl.uniform3fv(u.uPal, flat); gl.uniform1i(u.uNb, e.nb);
    gl.uniform1f(u.uPhase, e.phase || 0); gl.uniform1f(u.uNuit, e.nuit); gl.uniform1f(u.uPapier, e.papier);
    gl.uniform1f(u.uEncre, e.encre); gl.uniform1f(u.uSat, e.sat); gl.uniform1f(u.uTeinte, e.teinte || 0);
    gl.uniform1f(u.uLueur, e.lueur); gl.uniform1f(u.uEclat, eclat == null ? 1 : eclat);
    gl.uniform3fv(u.uPapierC, e.papierC); gl.uniform3fv(u.uFilament, e.filament); gl.uniform3fv(u.uFond, e.fond);
  }

  FR.couleur = { FS_COLORER, GLSL_MATIERE, poser, poserAffichage, etat, melanger, versLab, hex };
})(typeof window !== 'undefined' ? window : globalThis);

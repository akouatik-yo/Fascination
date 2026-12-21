/* Voyages — L'Eau : l'écume (global EAU_ECUME). Brique du rendu (B).
   L'écume n'apparaît que là où une vague a déferlé (jamais « parce qu'il y a peu d'eau » : c'était le défaut du reçu).
   - Motifs : trois écumes photographiées (générées, `FILE-eau.md`) rangées dans les canaux d'une texture : R dentelle fine,
     G écume épaisse (le ressaut), B traînées (la face et le dos de la vague). Deux échelles, déformées par un bruit pour
     qu'aucune répétition ne se voie ; la nappe s'ouvre en vieillissant (épaisse → dentelle → filaments) en 10 à 30 s.
   - Prototype P0 (sans noyau de houle) : la nappe laissée par chaque ressaut se déduit du passage du front
     (`ecumePassage`) ; elle sera remplacée par la carte d'écume transportée du noyau (`HOULE.champs().ecume`).
   - Éclairage : diffuse, un peu translucide (le soleil la traverse quand elle est mince), à l'ombre dans le tube.
   Dépend de : uBruit (eau-rendu.js), uEcumes (texture des motifs), EAU_CIEL.GLSL. Écrit pour Voyages (GPL-3.0). */
(function () {
  'use strict';

  const GLSL = `
uniform sampler2D uEcumes;
// couverture d'écume (0..1) au point w (m) pour une quantité q (0..1) et un âge (0 neuve … 1 vieille) ; trainee : part des traînées
float ecumeMotif(vec2 w, float q, float age, float trainee, vec2 flux){
  if (q < .015) return 0.;
  vec2 dw = (vec2(texture(uBruit, w * .031).r, texture(uBruit, w * .031 + .41).g) - .5) * 1.6;
  vec3 a = texture(uEcumes, (w + dw) / 4.2).rgb;
  vec3 b = texture(uEcumes, (w * 1.0 - dw) / 1.13 + .37).rgb;
  float epaisse = max(a.g, b.g * .8), fine = max(a.r, b.r * .85);
  // traînées : étirées dans le sens du flux
  vec2 fl = normalize(flux + 1e-5); vec2 wt = vec2(dot(w, vec2(fl.y, -fl.x)), dot(w, fl));
  float tr = texture(uEcumes, wt / vec2(2.2, 7.5) + dw * .2).b;
  float m = mix(mix(epaisse, fine, smoothstep(.05, .55, age)), tr, trainee);
  float nappe = .7 + .6 * texture(uBruit, w * .045).b;
  m *= nappe;
  float plein = smoothstep(.85, 1., q) * (1. - age) * (1. - age) * (1. - trainee * .6) * .8;
  return clamp(max(plein, smoothstep(1. - q, 1.25 - q * .55, m)), 0., 1.);
}
// relief de l'écume épaisse : normale perturbée et occlusion (les creux sont à l'ombre, les bosses prennent la lumière)
vec4 ecumeRelief(vec2 w, vec3 n, vec3 tl, vec3 ts){
  float e = .12;
  float h0 = texture(uEcumes, w / 4.2, 1.5).g, hx = texture(uEcumes, (w + vec2(e, 0.)) / 4.2, 1.5).g, hy = texture(uEcumes, (w + vec2(0., e)) / 4.2, 1.5).g;
  vec3 nf = normalize(n - (tl * (hx - h0) + ts * (hy - h0)) * 2.2);
  return vec4(nf, mix(.72, 1.06, h0));
}
// lumière renvoyée par l'écume (radiance, sans exposition) : diffuse, translucide quand elle est mince, à l'ombre dans le tube
vec3 ecumeLumiere(vec3 n, float ouv, float mince){
  float nl = dot(n, uSoleil);
  // l'écume est une couche mince de bulles : à contre-jour, le soleil la traverse et elle s'allume (diffusion vers l'avant)
  // l'écume est blanche au soleil comme à contre-jour : la lumière la traverse en se diffusant (beaucoup de bulles, peu d'absorption)
  vec3 s = uSoleilE * (max(nl, 0.) * .85 + (.4 + .6 * mince) * .78 * max(-nl, 0.) + .12) * mix(.3, 1., ouv);
  // la diffusion multiple dans les bulles mêle tout le ciel : l'ombre de l'écume est grise, à peine bleutée
  vec3 amb = ambiance(n), ambH = ambiance(vec3(0., 1., 0.));
  amb = mix(vec3(dot(amb, vec3(.3, .5, .2))), amb, .35) * .6 + mix(vec3(dot(ambH, vec3(.3, .5, .2))), ambH, .35) * .5;
  return (s + amb * mix(.45, 1.1, ouv) + uLuneE * max(dot(n, uLune), 0.)) * .94 / 3.14159;
}
`;

  // P0 : nappe laissée par le passage du front de chaque vague (uOnde[k] = Ppk.x, Ppk.z, tRef, c ; uOndeD = direction de propagation)
  const GLSL_P0 = `
uniform vec4 uOnde[3]; uniform vec2 uOndeD;
// quantité d'écume (0..1) et âge (0..1) au point q (X, Z) ; bord : Z du bord du récif sous q (le déferlement commence là)
vec2 ecumePassage(vec2 q, float bord){
  float qte = 0., age = 1.;
  for (int k = 0; k < 3; k++){
    float tp = uOnde[k].z + dot(q - uOnde[k].xy, uOndeD) / uOnde[k].w;
    float dt = uT - tp;
    if (dt < 0.) continue;
    // le ressaut naît au bord du récif et s'affaiblit en traversant le platier et le lagon
    float force = smoothstep(bord + 3., bord - 1., q.y) * (.3 + .7 * smoothstep(bord - 28., bord - 5., q.y));
    float a = clamp(dt / 24., 0., 1.);
    float v = .7 * force * exp(-dt / 7.) * (1. - a * a) * smoothstep(0., 1.5, dt);
    if (v > qte){ qte = v; age = a; }
  }
  return vec2(qte, age);
}
`;

  // P0 : la nappe de jet de rive (swash) que chaque ressaut, arrivé au rivage (Z = 0), pousse sur le sable, puis le resac ;
  // le sable mouillé garde la mémoire de la plus haute laisse (il sèche en 20 à 30 s). Sera remplacé par l'estran du noyau.
  const GLSL_RIVE = `
// q = (X, Z) sur la plage (Z < 0 : vers la terre) ; sortie : épaisseur d'eau (m), frange d'écume (0..1), mouillé (0..1), resac (0..1)
vec4 jetDeRive(vec2 q){
  float h = 0., ec = 0., mouil = 0., resac = 0.;
  for (int k = 0; k < 3; k++){
    float ta = uOnde[k].z + dot(vec2(q.x, 2.) - uOnde[k].xy, uOndeD) / uOnde[k].w;
    float tau = uT - ta;
    if (tau < 0. || tau > 60.) continue;
    float Ts = 8.;
    float u = clamp(tau / Ts, 0., 1.);
    float run = 4.2 * (.75 + .5 * texture(uBruit, vec2(q.x / 31., float(k) * .37 + .1)).r);
    float mont = sin(3.1416 * pow(u, .5));                 // la nappe monte vite et redescend lentement
    float zTip = -run * mont;
    float pic = u < .25 ? mont : 1.;                       // plus haute laisse atteinte
    if (q.y > -run * pic) mouil = max(mouil, exp(-max(0., tau - Ts * .5) / 24.));
    if (tau < Ts && q.y > zTip){
      float d = q.y - zTip;
      h = max(h, min(.1, d * .045 + .004) * (1. - u * .5));
      ec = max(ec, exp(-d / .3) * (1. - u * .8) + .35 * exp(-d / 1.2) * (1. - u));
      resac = max(resac, smoothstep(.45, .7, u) * (1. - u));
    }
  }
  return vec4(h, min(ec, 1.), mouil, resac);
}
`;

  window.EAU_ECUME = { GLSL, GLSL_P0, GLSL_RIVE };
})();

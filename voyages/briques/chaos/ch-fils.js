/* Le Tisserand du chaos · le rendu des fils (voir CONTRAT.md, section 7).
   Chaque fil est un vrai ruban continu : ses points (états calculés) vivent dans une texture flottante en anneau ; le nuanceur de
   sommets les relie par une courbe de Catmull-Rom, tend le ruban face à l'œil, lui donne sa grosseur réelle en pixels, et répartit
   la lumière quand il est plus fin qu'un pixel ou flou. Tout s'additionne en lumière HDR, puis une courbe logarithmique de densité
   garde lisibles à la fois un fil seul et dix mille fils superposés.
   Ici : les données, le découpage en tronçons (détail selon la taille à l'écran, hors-champ écarté), la soie, la mémoire de pose.
   Les autres matières sont dans ch-fils-matieres.js.
   · Reflet de la soie : éclairage d'un fil par sa tangente (J. T. Kajiya, T. L. Kay, « Rendering fur with three dimensional
     textures », SIGGRAPH 1989).
   · Voile : la normale locale de la nappe vient du mouvement lui-même (vitesse × accélération) ; vue par la tranche, elle luit.
   · Densité en logarithme : principe des « flammes fractales » (S. Draves, E. Reckase, 2003).
   · Halo : brique `tirage`.
   Aucun effet n'écrit dans les états. */
(function (CH) {
  'use strict';
  const FI = (CH.fils = CH.fils || {});
  const BLOC = 32;                                   // un tronçon : 32 intervalles entre points
  FI.matieres = [{ id: 'soie', nom: 'Soie lumineuse' }, { id: 'meduse', nom: 'Verre et méduse' }, { id: 'ecume', nom: 'Écume' }, { id: 'gravure', nom: 'Encre sur papier' }, { id: 'or', nom: 'Or sur noir' }];

  const COMMUN = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  /* lecture de la courbe, commune à toutes les matières : un tronçon (fil, premier point), un pas entre sommets */
  const TRONC = `
layout(location = 0) in vec2 aT;
uniform sampler2D uPts, uMeta;
uniform int uPoints, uBrins, uAvance;
uniform float uFrac, uPas, uFocale, uRayon, uLong, uPart, uFoyer, uOuv, uFlouMax;
uniform vec2 uEcran; uniform mat4 uVP; uniform vec3 uOeil;
uniform vec3 uPal[4];
vec3 palette(float t){ t = clamp(t, 0., 1.) * 3.; return t < 1. ? mix(uPal[0], uPal[1], t) : t < 2. ? mix(uPal[1], uPal[2], t - 1.) : mix(uPal[2], uPal[3], t - 2.); }
vec4 lire(int j, int i){ return texelFetch(uPts, ivec2(j % uPoints, i), 0); }
float h11(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
struct Point { vec3 p, vit, acc; float v, age, s, vie; };
// point du fil n° i, à la distance k (en points) du début du tronçon
Point courbe(int i, float debut, float k, vec4 meta){
  int dernier = int(meta.x) - 1, premier = max(0, dernier + 2 - uPoints), tete = dernier - uAvance;
  int j = int(debut) + int(floor(k)); float f = fract(k); Point o; o.vie = 1.;
  if (j > tete || (j == tete && f > uFrac)) { j = tete; f = uFrac; }
  if (j < premier) { j = premier; f = 0.; }
  if (f >= 1.) { j++; f = 0.; }
  o.age = float(tete - j) + uFrac - f; o.s = float(j % 4096) + f;
  vec4 b = lire(j, i), a = lire(max(j - 1, premier), i), c = lire(min(j + 1, dernier), i), d = lire(min(j + 2, dernier), i);
  if (c.w < 0. && j < dernier) { o.vie = 0.; c = b; d = b; }
  if (b.w < 0.) { a.xyz = 2. * b.xyz - c.xyz; o.vie *= step(1e-4, f); b.w = -1. - b.w; }
  if (d.w < 0.) d.xyz = 2. * c.xyz - b.xyz;
  vec3 q1 = .5 * (c.xyz - a.xyz), q2 = a.xyz - 2.5 * b.xyz + 2. * c.xyz - .5 * d.xyz, q3 = .5 * (d.xyz - a.xyz) + 1.5 * (b.xyz - c.xyz);
  o.p = b.xyz + f * (q1 + f * (q2 + f * q3)); o.vit = q1 + f * (2. * q2 + 3. * f * q3); o.acc = 2. * q2 + 6. * f * q3;
  o.v = mix(b.w, abs(c.w), f);
  float s0 = float(j) + f - floor(meta.y), r0 = fract(meta.y) * 64.;                       // naissance d'un voile : il apparaît en douceur
  if (meta.y >= 0.) o.vie *= s0 < 0. ? smoothstep(1., 26., -s0) : smoothstep(r0, r0 + 26., s0);
  return o;
}
// de loin, une partie des fils suffit : ceux qui s'effacent le font en fondu
float part(int i){ return uPart >= 1. ? 1. : clamp((uPart - fract(float(i) * .61803399 + .13)) * 12. + .5, 0., 1.); }
`;
  const VS = COMMUN + TRONC + `
uniform float uTorsion, uGrosBrin, uEclatTete, uTauTete, uPlancher, uGain, uPortee, uDeclin, uFront, uEtale;
uniform vec3 uL1, uL2;
uniform vec4 uLampe[2]; uniform vec3 uLampeC[2];
uniform vec4 uPlan; uniform vec3 uTranche;          // une feuille (normale, hauteur) ; on ne montre que les fils entre deux hauteurs ; éclat au passage
out vec3 vCol; out vec3 vSpec; out vec4 vD;      // d (px), rayon (px), flou (px)
out vec4 vF;                                      // phase, reflet du cylindre, brin
void main(){
  int fil = int(aT.x), brin = gl_InstanceID % uBrins;
  vec4 meta = texelFetch(uMeta, ivec2(0, fil), 0), teint = texelFetch(uMeta, ivec2(1, fil), 0);
  float cote = (gl_VertexID & 1) == 0 ? -1. : 1.;
  Point c = courbe(fil, aT.y, float(gl_VertexID >> 1) * uPas, meta);
  vec3 p = c.p, vit = c.vit; float age = c.age, sm = c.s, vie = c.vie, v = c.v;
  float lv = length(vit); vec3 T = lv > 1e-9 ? vit / lv : vec3(0., 1., 0.);
  vec3 V = normalize(uOeil - p);
  vec3 S = cross(T, V); float ls = length(S); S = ls > 1e-4 ? S / ls : vec3(1., 0., 0.);
  vec3 F = cross(S, T);
  float devant = 1.;
  // torsade : les brins s'enroulent autour de la trajectoire calculée
  float h = h11(float(brin) * 7.13 + float(fil) * 3.1);
  if (uBrins > 1){
    float ph = 6.28318 * (float(brin) / float(uBrins) + .1 * h) + sm * uTorsion + 1.4 * sin(sm * .0131 + h * 6.28);
    float lache = .55 + .75 * h + .5 * sin(sm * (.021 + .017 * h) + h * 40.);
    vec3 off = (cos(ph) * S + sin(ph) * F) * uGrosBrin * lache;
    p += off; devant = .5 + .5 * sin(ph);
  }
  vec4 clip = uVP * vec4(p, 1.);
  float w = max(clip.w, 1e-4), px = uFocale / w;
  float r = uRayon * meta.w * px;
  float flou = min(uOuv * uFocale * abs(1. / w - 1. / uFoyer), uFlouMax);
  float e = sqrt(flou * flou + .36);
  float gain = 1.;
  if (e > r){ float u = (r + e) / (2. * e); gain = r / (2. * e * u * u * u * (1. - .5 * u)); }
  float ext = r + e;
  vec4 clip2 = uVP * vec4(p + S * (ext / px), 1.);
  vec2 dir = clip2.xy / clip2.w - clip.xy / clip.w; dir *= uEcran; float ld = length(dir); dir = ld > 1e-5 ? dir / ld : vec2(1., 0.);
  clip.xy += dir * cote * ext / uEcran * clip.w * 2.;
  if (clip.w < .012) vie = 0.;
  gl_Position = clip;

  /* ── lumière ── */
  float age2 = age - uEtale * h11(float(fil) * 5.31 + 2.);       // les fils d'un même rang ne s'arrêtent pas au même endroit
  float q = age / uLong;
  float queue = pow(clamp(1. - q, 0., 1.), uDeclin) * smoothstep(0., uFront, age2 + .5 * min(uFront, 1.6));
  vec3 base = mix(palette(v), teint.rgb, teint.a);
  base *= .8 + .5 * meta.z;
  vec3 N = cross(vit, c.acc); float ln = length(N); N = ln > 1e-12 ? N / ln : V;
  float nv = abs(dot(N, V)), tranche = pow(1. - nv, 2.2);
  float tl = dot(T, uL1), tv = dot(T, V), tl2 = dot(T, uL2);
  float sl = sqrt(max(0., 1. - tl * tl)), sv = sqrt(max(0., 1. - tv * tv)), sl2 = sqrt(max(0., 1. - tl2 * tl2));
  float ref1 = max(0., sl * sv - tl * tv), ref2 = max(0., sl2 * sv - tl2 * tv);
  float s1 = pow(ref1, 90.), s1b = pow(ref1, 14.), s2 = pow(ref2, 40.);
  float nappe = .35 + .65 * abs(dot(N, uL1));
  vCol = base * (uPlancher + .42 * sl * nappe + .55 * tranche + .22 * s1b);
  vSpec = mix(base, vec3(1., .96, .9), .38) * s1 * 1.6 * nappe + mix(base, vec3(.5, .74, 1.), .45) * s2 * .5;
  vCol += mix(base, vec3(1.), .25) * uEclatTete * exp(-max(age2, 0.) / uTauTete);
  vCol *= uGain; vSpec *= uGain;
  // les deux têtes éclairent la soie qu'elles frôlent
  for (int i = 0; i < 2; i++){ if (uLampe[i].w <= 0.) continue; vec3 u = uLampe[i].xyz - p; float d2 = dot(u, u); vec3 lu = u * inversesqrt(d2 + 1e-6);
    float tt = dot(T, lu); vCol += (base * .6 + uLampeC[i] * .5) * uLampe[i].w * sqrt(max(0., 1. - tt * tt)) / (1. + d2 * uPortee); }
  // profondeur : le lointain s'éteint et bleuit
  float prof = exp(-max(0., (w - uFoyer) / uFoyer) * 1.5);
  vCol = mix(vCol * vec3(.45, .55, .85), vCol, prof) * mix(.35, 1., prof); vSpec *= prof;
  float att = vie * queue * smoothstep(.03, .3, w) * gain * part(fil);
  if (uTranche.y > uTranche.x) {
    float d = dot(uPlan.xyz, p) - uPlan.w; att *= smoothstep(uTranche.x - .003, uTranche.x + .003, d) * (1. - smoothstep(uTranche.y - .003, uTranche.y + .003, d));
    float pres = min(abs(d - uTranche.x), abs(d - uTranche.y)); vCol *= 1. + uTranche.z * exp(-pres * 26.);      // le fil s'éclaire au contact de l'étoffe
  }
  if (uBrins > 1) att *= .4 + .75 * devant;
  vCol *= att; vSpec *= att * (.4 + 1.2 * h11(float(fil) * 1.7 + floor(sm * .11)));
  vD = vec4(cote * ext, r, e, 0.);
  vF = vec4(sm * .16 + h * 20., dot(S, uL1), sl, h);
}`;
  const FS = COMMUN + `
in vec3 vCol; in vec3 vSpec; in vec4 vD; in vec4 vF; out vec4 o;
void main(){
  float d = abs(vD.x), r = vD.y, e = vD.z;
  float u = clamp((r + e - d) / (2. * e), 0., 1.); float cov = u * u * (3. - 2. * u);
  vec3 c = vCol, s = vSpec;
  // de tout près, le fil devient une torsade de filaments
  float net = smoothstep(1.6, 5., r) * smoothstep(.9, .35, e / max(r, 1e-3));
  if (net > 0.){
    float v = clamp(vD.x / r, -1., 1.), nz = sqrt(max(0., 1. - v * v));
    float a = asin(v) * 2.2, f1 = .5 + .5 * sin(a * 3. + vF.x * 9.), f2 = .5 + .5 * sin(a * 7. + vF.x * 9. + 2. + vF.w * 6.);
    float fib = (.35 + .65 * f1) * (.55 + .45 * f2);
    float lum = .22 + .95 * nz * fib, l1 = pow(clamp(vF.y * v + .8 * nz, 0., 1.), 5.);
    c = mix(c, c * lum + c * l1 * .7 * fib, net); s = mix(s, s * (.2 + 2.2 * l1 * f2), net);
  }
  o = vec4((c + s) * cov, cov);
}`;
  /* têtes : deux petites lanternes */
  const VS_TETE = COMMUN + `
uniform sampler2D uPts, uMeta; uniform int uPoints, uAvance; uniform float uFrac, uFocale, uTaille; uniform vec2 uEcran; uniform mat4 uVP;
out vec2 vP; out vec3 vC;
vec4 lire(int j, int i){ return texelFetch(uPts, ivec2(j % uPoints, i), 0); }
void main(){ int i = gl_InstanceID; vec4 m = texelFetch(uMeta, ivec2(0, i), 0), t = texelFetch(uMeta, ivec2(1, i), 0); int n = int(m.x) - 1, j = n - uAvance;
  vec3 a = lire(max(j - 1, 0), i).xyz, b = lire(max(j, 0), i).xyz, c = lire(min(j + 1, n), i).xyz, d = lire(min(j + 2, n), i).xyz; float f = uFrac;
  vec3 p = b + f * (.5 * (c - a) + f * (a - 2.5 * b + 2. * c - .5 * d + f * (.5 * (d - a) + 1.5 * (b - c))));
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vP = q; vC = t.rgb;
  vec4 k = uVP * vec4(p, 1.); float px = clamp(uTaille * uFocale / max(k.w, .02), 8., 60.); k.xy += q * px * 2. / uEcran * k.w; gl_Position = n < 1 ? vec4(2., 2., 2., 1.) : k; }`;
  const FS_TETE = COMMUN + `in vec2 vP; in vec3 vC; uniform float uForce; out vec4 o;
void main(){ float r2 = dot(vP, vP); if (r2 > 1.) discard; float b = 1. - r2, g = exp(-r2 * 70.), h = exp(-r2 * 7.) * b * b;
  o = vec4((mix(vC, vec3(1.), .7) * g * 16. + vC * h * .55) * uForce, 0.); }`;
  /* chaque point d'un fil éclaire la feuille en dessous de lui : tache d'autant plus large et pâle qu'il est haut */
  const VS_LUMIERE = COMMUN + `
uniform sampler2D uPts, uMeta; uniform int uPoints, uAvance, uSaut, uLong; uniform vec3 uPal[4], uC, uE1, uE2, uN; uniform float uEt, uTaille, uForce; out vec3 vL;
vec3 palette(float t){ t = clamp(t, 0., 1.) * 3.; return t < 1. ? mix(uPal[0], uPal[1], t) : t < 2. ? mix(uPal[1], uPal[2], t - 1.) : mix(uPal[2], uPal[3], t - 2.); }
void main(){ int i = gl_InstanceID; vec4 m = texelFetch(uMeta, ivec2(0, i), 0); int n = int(m.x) - 1 - uAvance; n -= n % uSaut; int j = n - gl_VertexID * uSaut;
  gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; vL = vec3(0.); if (j < 1 || j < int(m.x) + 1 - uPoints) return;
  vec4 q = texelFetch(uPts, ivec2(j % uPoints, i), 0); vec3 u = q.xyz - uC; float d = abs(dot(u, uN)); if (d > .42) return;
  float s = .035 + .85 * d, age = float(gl_VertexID * uSaut) / float(uLong), v = q.w < 0. ? -1. - q.w : q.w;
  gl_Position = vec4(dot(u, uE1) / uEt, dot(u, uE2) / uEt, 0., 1.); gl_PointSize = clamp(2.4 * s / uEt * uTaille, 2., 64.);
  vL = palette(v) * (.4 + m.z) * pow(max(0., 1. - age), .8) * uForce * .0011 / (s * s) * exp(-d * 4.); }`;
  const FS_LUMIERE = COMMUN + `in vec3 vL; out vec4 o; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float a = max(0., 1. - dot(q, q)); o = vec4(vL * a * a, 1.); }`;
  const FS_COPIE = COMMUN + `in vec2 vUv; out vec4 o; uniform sampler2D uA; void main(){ o = texelFetch(uA, ivec2(gl_FragCoord.xy), 0); }`;

  /* la nuit derrière les fils : une brume à peine sensible, accrochée au lointain (elle glisse quand on tourne) */
  const NUIT = `
uniform vec3 uDroite, uHaut, uAvant; uniform vec2 uCentre, uTan;
float bh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bruit3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(bh(i), bh(i + vec3(1, 0, 0)), f.x), mix(bh(i + vec3(0, 1, 0)), bh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(bh(i + vec3(0, 0, 1)), bh(i + vec3(1, 0, 1)), f.x), mix(bh(i + vec3(0, 1, 1)), bh(i + vec3(1)), f.x), f.y), f.z); }
vec3 nuit(vec2 uv, float asp){
  vec2 q = (uv - .5 - uCentre * .5) * vec2(asp, 1.); float r2 = dot(q, q);
  vec2 n = (uv * 2. - 1. - uCentre) * uTan; vec3 dir = normalize(uAvant + n.x * uDroite + n.y * uHaut);
  float b = bruit3(dir * 3.1) * .62 + bruit3(dir * 6.7 + 5.) * .38; b = smoothstep(.28, .82, b);
  vec3 c = mix(vec3(.0005, .0008, .0026), vec3(.0012, .0024, .0088), exp(-r2 * 4.2));
  return c + b * mix(vec3(.0009, .0016, .0052), vec3(.0018, .0012, .0050), smoothstep(-.5, .6, dir.x)) * (.45 + .55 * exp(-r2 * 1.6));
}
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
  /* la nuit du fond est très lisse : calculée au sixième de la définition puis agrandie, elle coûte trente fois moins à la carte */
  const FS_NUIT = COMMUN + `in vec2 vUv; out vec4 o; uniform float uAsp;` + NUIT + `void main(){ o = vec4(nuit(vUv, uAsp), 1.); }`;
  const FS_FIN = COMMUN + `
in vec2 vUv; out vec4 o; uniform sampler2D uA, uH, uNuit; uniform float uExpo, uHalo, uFond, uT, uCont, uSat;
` + NUIT + `
void main(){
  vec3 c = texture(uA, vUv).rgb * uExpo, h = texture(uH, vUv).rgb * uExpo * uHalo;
  c += h;
  float m = max(c.r, max(c.g, c.b)) + 1e-6;
  float t = log(1. + m * uCont) / log(1. + 14. * uCont);           // densité en logarithme
  t = t < .7 ? t : .7 + .3 * (1. - exp(-(t - .7) / .3));
  vec3 u = pow(c / m, vec3(uSat * (1. + 1.1 * (1. - min(t, 1.))))); float gris = dot(u, vec3(.3, .55, .15));
  u = mix(u, mix(vec3(gris), vec3(1., .96, .9), .8), .5 * smoothstep(.72, 1.02, t));
  vec3 d = u * t * t * (.25 + .85 * t);
  if (uFond > 0.) d += texture(uNuit, vUv).rgb * uFond * (1. - t);
  d = pow(max(d, 0.), vec3(1. / 2.2));
  d += (hash(gl_FragCoord.xy + fract(uT) * 71.) - .5) / 200.;
  o = vec4(d, 1.);
}`;

  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const hexLin = (h) => [1, 3, 5].map((i) => lin(parseInt(h.substr(i, 2), 16) / 255));
  const SOIE = ['#2b3f9e', '#2fb6c9', '#f4e7c4', '#ff8a4c'];
  const PAS = [4, 2, 1, 0.5, 0.25];                   // espacement des sommets, en points : du plus grossier au plus fin

  function creer(gl, o) {
    o = o || {};
    const N = o.fils || 64, W = Math.ceil((o.points || 1024) / BLOC) * BLOC, NB = W / BLOC, C = CH.noyau.vgl(gl);
    const pts = new Float32Array(W * N * 4), meta = new Float32Array(N * 8), nb = new Float64Array(N);
    const boule = new Float32Array(NB * N * 5);       // par tronçon : centre, rayon, écart à la corde (pour choisir le détail)
    const aCouper = new Uint8Array(N).fill(1);
    for (let i = 0; i < N; i++) { meta[i * 8 + 1] = -1; meta[i * 8 + 2] = 0.4; meta[i * 8 + 3] = 1; }
    let P, PT, PF, PC, PN, PL = null, ciel = null, cleCiel = '', tPts, tMeta, tirage, scene, vao, w = 0, h = 0, metaSale = true, c0 = Infinity, c1 = -1, tout = true;
    let pal = SOIE.map(hexLin).flat(), M = null, versionDonnees = 0;
    const lots = PAS.map(() => ({ d: new Float32Array(512), n: 0, vao: null, buf: null, cap: 0 }));
    const stats = { sommets: 0, troncons: 0, ecartes: 0, repris: false };
    /* mémoire de pose : quand l'œil ne bouge pas, les tronçons déjà posés ne sont pas redessinés */
    const pose = { devant: null, derriere: null, vp: new Float32Array(16), fixe: 0, etape: 0, limDevant: new Float64Array(N), limDerriere: new Float64Array(N), pret: false, cle: '', version: 0 };
    const ETAPES = 8;

    function gpu() {
      P = C.programme(VS, FS, 'fils'); PT = C.programme(VS_TETE, FS_TETE, 'lanternes'); PF = C.programme(null, FS_FIN, 'tirage des fils'); PC = C.programme(null, FS_COPIE, 'reprise'); PN = C.programme(null, FS_NUIT, 'nuit des fils'); PL = null; ciel = null; cleCiel = '';
      tPts = C.texture(W, N, { format: 'rgba32f', filtre: 'proche', donnees: pts }); tMeta = C.texture(2, N, { format: 'rgba32f', filtre: 'proche', donnees: meta });
      tirage = window.TIRAGE.creer(C, { niveaux: 6 }); vao = gl.createVertexArray(); scene = null; tout = true; metaSale = true; M = null;
      pose.devant = pose.derriere = null; pose.pret = false; pose.fixe = 0;
      for (const l of lots) { l.vao = gl.createVertexArray(); l.buf = gl.createBuffer(); l.cap = 0; }
      if (w) { const a = w, b = h; w = h = 0; taille(a, b); }
    }
    function taille(a, b) {
      a = Math.max(2, a | 0); b = Math.max(2, b | 0); if (a === w && b === h && scene) return;
      w = a; h = b; if (scene) C.liberer(scene); tirage.taille(w, h); scene = tirage.scene();
      for (const k of ['devant', 'derriere']) if (pose[k]) { C.liberer(pose[k]); pose[k] = null; } pose.pret = false; pose.fixe = 0;
      if (M) M.taille(w, h);
    }
    gpu();

    /* colonnes salies depuis le dernier envoi (numéros absolus de point) */
    function salir(n) { if (n < c0) c0 = n; if (n > c1) c1 = n; }
    function envoyer() {
      if (tout || c1 - c0 + 1 >= W) { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); C.envoyer(tPts, pts); } else if (c1 >= c0) {
        gl.bindTexture(gl.TEXTURE_2D, tPts.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, W);
        let a = c0 % W, reste = c1 - c0 + 1;
        while (reste > 0) { const l = Math.min(reste, W - a); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, a); gl.texSubImage2D(gl.TEXTURE_2D, 0, a, 0, l, N, gl.RGBA, gl.FLOAT, pts); reste -= l; a = 0; }
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
      }
      c0 = Infinity; c1 = -1; tout = false;
      if (metaSale) { C.envoyer(tMeta, meta); metaSale = false; }
    }
    /* boule englobante et courbure d'un tronçon terminé */
    function cerner(i, b) {
      const q = (i * NB + b % NB) * 5, L = i * W, d = b * BLOC;
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, cx = 0, nc = 1, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
      for (let k = 0; k <= BLOC; k++) {
        const j = (L + (d + k) % W) * 4, x = pts[j], y = pts[j + 1], z = pts[j + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
        if (k > 1 && pts[j + 3] >= 0) { const u = ax - 2 * bx + x, v = ay - 2 * by + y, s = az - 2 * bz + z, c = u * u + v * v + s * s; cx += c; nc++; }
        ax = bx; ay = by; az = bz; bx = x; by = y; bz = z;
      }
      boule[q] = (x0 + x1) / 2; boule[q + 1] = (y0 + y1) / 2; boule[q + 2] = (z0 + z1) / 2;
      boule[q + 3] = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2; boule[q + 4] = Math.min(1.4 * Math.sqrt(cx / nc), 0.05) / 8;
    }
    function ajouter(i, x, y, z, v) {
      const n = nb[i], k = (i * W + n % W) * 4;
      v = v > 0 ? (v < 1 ? v : 1) : 0;
      pts[k] = x; pts[k + 1] = y; pts[k + 2] = z; pts[k + 3] = aCouper[i] ? -1 - v : v; aCouper[i] = 0;
      nb[i] = n + 1; meta[i * 8] = n + 1; metaSale = true; salir(n);
      if (n > 0 && n % BLOC === 0) cerner(i, n / BLOC - 1);
      if (n + 1 > 4e6 && (n + 1) % W === 0) {                         // le compteur reste exact en 32 bits
        const recul = n + 1 - W * 2; nb[i] = W * 2; meta[i * 8] = W * 2; if (meta[i * 8 + 1] >= 0) meta[i * 8 + 1] = Math.max(-1, meta[i * 8 + 1] - recul); tout = true; pose.pret = false; pose.fixe = 0;
      }
    }

    /* choisit les tronçons à dessiner et leur détail ; o : { long, avance, frac, tolerance, nb, part, choix(i) → fil ou -1, depuis, jusqua, marge, rayon } */
    function trier(cam, o, larg, haut) {
      for (const l of lots) l.n = 0;
      const v = cam.vp, focale = haut / 2 / Math.tan(cam.fov / 2), marge = o.marge || 0;
      const kx = Math.hypot(v[0], v[4], v[8]) + 1, ky = Math.hypot(v[1], v[5], v[9]) + 1, tol = (o.tolerance || 0.4) / focale, foyer = o.foyer || cam.distance, ouv = o.ouverture === undefined ? 0.012 : o.ouverture;
      const T = o.tranche, pl = o.plan;
      const nf = Math.min(N, o.nb || N), part = o.part === undefined ? 1 : o.part; let ecartes = 0, n = 0, sommets = 0;
      for (let i = 0; i < nf; i++) {
        if (part < 1 && (part - ((i * 0.61803399 + 0.13) % 1)) * 12 + 0.5 <= 0) continue;
        if (o.choix && !o.choix(i)) continue;
        const dernier = nb[i] - 1, tete = dernier - (o.avance || 0); if (tete < 1) continue;
        const bas = Math.max(0, tete - o.long, dernier + 2 - W); let b0 = Math.floor(bas / BLOC), b1 = Math.floor(tete / BLOC); const finis = Math.floor(dernier / BLOC);
        if (o.depuis) b0 = Math.max(b0, o.depuis[i]); if (o.jusqua) b1 = Math.min(b1, o.jusqua[i] - 1);
        for (let b = b0; b <= b1; b++) {
          let niveau = 2; const fini = b < finis;
          if (fini || b > 0) {               // un tronçon en cours prend le détail du précédent, et n'est jamais écarté
            const q = (i * NB + (fini ? b : finis - 1) % NB) * 5, x = boule[q], y = boule[q + 1], z = boule[q + 2], r = boule[q + 3] + marge;
            if (T && fini) { const d = pl[0] * x + pl[1] * y + pl[2] * z - pl[3]; if (d + r < T[0] || d - r > T[1]) { ecartes++; continue; } }
            const cw = v[3] * x + v[7] * y + v[11] * z + v[15];
            if (fini && (cw + r < 0.03 || Math.abs(v[0] * x + v[4] * y + v[8] * z + v[12]) - cw > r * kx || Math.abs(v[1] * x + v[5] * y + v[9] * z + v[13]) - cw > r * ky)) { ecartes++; continue; }
            const pres = Math.max(cw - r, 0.03), flou = ouv * Math.abs(1 / Math.max(cw, 0.05) - 1 / foyer);
            // l'écart à la corde croît comme le carré du pas ; un fil flou en supporte davantage
            const t = Math.max(tol, 0.12 * flou) * pres / Math.max(boule[q + 4], 1e-9);
            niveau = t > 16 ? 0 : t > 4 ? 1 : t > 1 ? 2 : t > 0.25 ? 3 : 4;
          }
          const l = lots[niveau]; if (l.n * 2 + 2 > l.d.length) { const g = new Float32Array(l.d.length * 2); g.set(l.d); l.d = g; }
          l.d[l.n * 2] = i; l.d[l.n * 2 + 1] = b * BLOC; l.n++; n++; sommets += 2 * (BLOC / PAS[niveau] + 1);
        }
      }
      stats.sommets += sommets * (o.brins || 1); stats.troncons += n; stats.ecartes += ecartes;
    }
    /* tire les tronçons triés avec le programme en place ; parSommet : nombre de sommets par position (2 pour un ruban) */
    function tirer(prog, brins, mode, compte) {
      lots.forEach((l, k) => {
        if (!l.n) return;
        gl.bindVertexArray(l.vao); gl.bindBuffer(gl.ARRAY_BUFFER, l.buf);
        if (l.cap < l.d.length) { l.cap = l.d.length; gl.bufferData(gl.ARRAY_BUFFER, l.cap * 4, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.d, 0, l.n * 2); gl.vertexAttribDivisor(0, brins);
        gl.uniform1f(prog.u.uPas, PAS[k]);
        gl.drawArraysInstanced(mode === undefined ? gl.TRIANGLE_STRIP : mode, 0, compte ? compte(PAS[k]) : 2 * (BLOC / PAS[k] + 1), l.n * brins);
      });
      gl.bindVertexArray(null);
    }
    function uniformes(cam, o, sc) {
      return {
        uPts: tPts, uMeta: tMeta, uPoints: W, uAvance: o.avance || 0, uFrac: o.frac || 0, uFocale: sc.h / 2 / Math.tan(cam.fov / 2), uEcran: [sc.w, sc.h], uVP: cam.vp, uOeil: cam.oeil,
        uBrins: o.brins || 1, uRayon: o.rayon || 0.0012, uLong: o.long, uPart: o.part === undefined ? 1 : o.part, uFoyer: o.foyer || cam.distance, uOuv: o.ouverture !== undefined ? o.ouverture : 0.012, uFlouMax: sc.h * 0.03, uPal: o.palette ? o.palette.map(hexLin).flat() : pal
      };
    }
    const lumieres = (cam) => {        // attachées à la caméra : le reflet glisse sur la soie quand on tourne
      const L = (a, b, c) => CH.noyau.vec.unit([0, 1, 2].map((i) => a * cam.droite[i] + b * cam.haut[i] - c * cam.avant[i]));
      return { uL1: L(-0.55, 0.75, 0.5), uL2: L(0.85, -0.15, -0.35) };
    };
    const normer = (o) => { o.long = Math.min(o.long || W - 3, W - 3); return o; };

    /* le fond de nuit, refait seulement quand le regard bouge */
    function nuitDe(cam) {
      const d = F.decor(cam, {}), l = Math.max(2, Math.ceil(w / 6)), ht = Math.max(2, Math.ceil(h / 6));
      if (!ciel || ciel.w !== l || ciel.h !== ht) { if (ciel) C.liberer(ciel); ciel = C.cible(l, ht, { format: 'rgba16f' }); cleCiel = ''; }
      const cle = [d.uAsp, d.uDroite, d.uHaut, d.uAvant, d.uCentre, d.uTan].join();
      if (cle !== cleCiel) { cleCiel = cle; C.melange(null); C.passe(PN, ciel, d); }
      return ciel;
    }

    /* la soie : un paquet de tronçons ajouté à une image HDR */
    function soie(cam, o, sc) {
      trier(cam, Object.assign({ marge: (o.rayon || 0.0012) * 2 + (o.grosBrin || 0) * 1.6 }, o), sc.w, sc.h);
      const l = o.lampes || [], lampe = [], lampeC = [];
      for (let i = 0; i < 2; i++) { const q = l[i]; lampe.push(...(q ? [...q.p, q.force] : [0, 0, 0, 0])); lampeC.push(...(q ? (typeof q.couleur === 'string' ? hexLin(q.couleur) : q.couleur) : [0, 0, 0])); }
      C.utiliser(P, Object.assign({
        uTorsion: o.torsion || 0.09, uGrosBrin: o.grosBrin || 0, uEclatTete: o.eclatTete || 0, uTauTete: o.tauTete || 20, uPlancher: o.plancher !== undefined ? o.plancher : 0.12,
        uGain: o.gain === undefined ? 1 : o.gain, uLampe: lampe, uLampeC: lampeC, uPortee: o.portee || 240, uDeclin: o.declin || 0.8, uFront: o.front || 1.5, uEtale: o.etale || 0, uPlan: o.plan || [0, 1, 0, 0], uTranche: o.tranche || [0, 0, 0]
      }, lumieres(cam), uniformes(cam, o, sc)));
      C.melange('add'); tirer(P, o.brins || 1);
    }

    /* mémoire de pose : deux images, l'une montrée, l'autre refaite par huitièmes ; seuls les derniers tronçons sont redessinés */
    function reprise(cam, o) {
      let bouge = 0; for (let i = 0; i < 16; i++) bouge = Math.max(bouge, Math.abs(cam.vp[i] - pose.vp[i])); pose.vp.set(cam.vp);
      const cle = [o.nb, o.long, o.rayon, o.part, o.foyer && o.foyer.toFixed(4), o.plancher, w, h, versionDonnees].join();
      if (bouge > 2e-6 || cle !== pose.cle || !o.memoire || (o.lampes && o.lampes.length)) { pose.fixe = 0; pose.pret = false; pose.etape = 0; pose.cle = cle; return false; }
      if (++pose.fixe < 5) return false;
      if (!pose.devant) { pose.devant = tirage.scene(); pose.derriere = tirage.scene(); }
      if (pose.etape === 0) {
        C.versCible(pose.derriere); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        for (let i = 0; i < N; i++) pose.limDerriere[i] = Math.max(0, Math.floor((nb[i] - 1 - (o.avance || 0) - (o.etale || 0) - 8) / BLOC));
      }
      const e = pose.etape; C.versCible(pose.derriere);
      soie(cam, Object.assign({}, o, { choix: (i) => i % ETAPES === e, jusqua: pose.limDerriere }), pose.derriere);
      if (++pose.etape === ETAPES) { const d = pose.devant; pose.devant = pose.derriere; pose.derriere = d; const l = pose.limDevant; pose.limDevant = pose.limDerriere; pose.limDerriere = l; pose.etape = 0; pose.pret = true; }
      if (!pose.pret) return false;
      C.melange(null); C.versCible(scene); C.utiliser(PC, { uA: pose.devant }); C.plein(); gl.bindVertexArray(null);
      soie(cam, Object.assign({}, o, { depuis: pose.limDevant }), scene);
      return true;
    }

    const F = {
      nuitDe: (cam) => nuitDe(cam),
      fils: N, points: W, donnees: pts, compte: nb, stats,
      taille, ajouter,
      couper(i) { aCouper[i] = 1; },
      /* habillage : naissance (n° du point où le fil renaît, plus un retard d'apparition en soixante-quatrièmes), éclat 0..1, grosseur, couleur propre [r, g, b] linéaire et sa part */
      habiller(i, x) {
        const k = i * 8; if (x.naissance !== undefined) meta[k + 1] = x.naissance; if (x.eclat !== undefined) meta[k + 2] = x.eclat; if (x.gros !== undefined) meta[k + 3] = x.gros;
        if (x.couleur) { const c = typeof x.couleur === 'string' ? hexLin(x.couleur) : x.couleur; meta[k + 4] = c[0]; meta[k + 5] = c[1]; meta[k + 6] = c[2]; meta[k + 7] = x.part === undefined ? 1 : x.part; }
        metaSale = true;
      },
      palette(liste) { pal = (liste || SOIE).map(hexLin).flat(); versionDonnees++; },
      vider() { nb.fill(0); aCouper.fill(1); versionDonnees++; for (let i = 0; i < N; i++) { meta[i * 8] = 0; meta[i * 8 + 1] = -1; } metaSale = true; },
      /* où est la tête d'un fil (position affichée) */
      tete(i, avance, frac, out) {
        out = out || [0, 0, 0]; const n = nb[i] - 1 - (avance || 0); if (n < 0) return null;
        const a = (i * W + n % W) * 4, b = (i * W + Math.min(n + 1, nb[i] - 1) % W) * 4, f = frac || 0;
        for (let k = 0; k < 3; k++) out[k] = pts[a + k] + (pts[b + k] - pts[a + k]) * f; return out;
      },
      /* mise au point automatique : profondeur de la soie qui se trouve au centre de l'image */
      viser(cam, long, nf) {
        const v = cam.vp, z = [], n = nf || N, dx = cam.decalage[0], dy = cam.decalage[1]; let g = 7;
        for (let i = 0; i < 2600; i++) {
          g = Math.imul(g, 48271) & 0x7fffffff; const f = g % n; g = Math.imul(g, 48271) & 0x7fffffff; const c = nb[f]; if (c < 8) continue;
          const k = (f * W + (c - 4 - (g >> 8) % Math.min(long || W - 8, c - 4)) % W) * 4, x = pts[k], y = pts[k + 1], q = pts[k + 2];
          const w = v[3] * x + v[7] * y + v[11] * q + v[15]; if (!(w > 0.05)) continue;
          const u = (v[0] * x + v[4] * y + v[8] * q + v[12]) / w - dx, t = (v[1] * x + v[5] * y + v[9] * q + v[13]) / w - dy; if (u * u + t * t < 0.16) z.push(w);
        }
        if (z.length < 6) return cam.distance; z.sort((a, b) => a - b); return z[(z.length * 0.3) | 0];
      },
      /* ajoute ces fils, en soie, à une image HDR en cours (cible d'un autre rendu) */
      accumuler(cam, o, sc) {
        if (!P) return; envoyer(); o = normer(o); C.versCible(sc);
        soie(cam, o, sc);
        if (o.lanternes) {
          C.utiliser(PT, Object.assign({ uTaille: o.lanternes, uForce: o.forceLanterne === undefined ? 1 : o.forceLanterne }, uniformes(cam, o, sc))); C.melange('add'); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(N, o.nb || N));
        }
        gl.bindVertexArray(null); C.melange(null);
      },
      /* o : { cible, matiere, fond, exposition, t, vue, nb, part, long, brins, rayon, torsion, grosBrin, avance, frac, foyer, ouverture, tolerance, memoire, rangs,
               eclatTete, tauTete, plancher, halo, lampes: [{p, force, couleur}], lanternes (taille), forceLanterne, declin, front, etale } */
      dessiner(cam, o) {
        o = normer(Object.assign({}, o)); if (C.perdu || !scene || !P) return;
        stats.sommets = stats.troncons = stats.ecartes = 0; stats.repris = false; envoyer();
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
        const vue = o.vue || [0, 0, o.cible ? w : gl.drawingBufferWidth, o.cible ? h : gl.drawingBufferHeight];
        if (o.matiere && o.matiere !== 'soie' && FI.autresMatieres) {
          if (!M) { M = FI.autresMatieres(F, { gl, C, COMMUN, TRONC, NUIT, BLOC, trier, tirer, uniformes, lumieres, hexLin, tirage: () => tirage, palette: () => pal, nb, meta }); M.taille(w, h); }
          if (M.dessiner(cam, o, scene, vue)) return;
        }
        if (reprise(cam, o)) stats.repris = true;
        else {
          C.versCible(scene); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          for (const [G, og] of o.autres || []) G.accumuler(cam, og, scene);      // d'autres fils dans la même lumière
          F.accumuler(cam, o, scene);
        }
        for (const [G] of o.autres || []) { stats.sommets += G.stats.sommets; G.stats.sommets = G.stats.troncons = G.stats.ecartes = 0; }
        F.finir(cam, o, scene, vue);
      },
      /* halo, densité en logarithme et nuit : de l'image HDR à l'écran */
      finir(cam, o, src, vue) {
        const halo = tirage.halo(src, { poids: [0.6, 0.8, 1, 1, 0.9, 0.8] }), nuit = nuitDe(cam);
        gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null); gl.viewport(vue[0], vue[1], vue[2], vue[3]); C.melange(o.melange || null);
        C.utiliser(PF, Object.assign({ uA: src, uH: halo, uNuit: nuit, uExpo: o.exposition || 1, uHalo: o.halo !== undefined ? o.halo : 0.05, uT: o.t || 0, uCont: o.contraste || 6, uSat: o.saturation || 1.25 }, F.decor(cam, o)));
        C.plein(); gl.bindVertexArray(null); C.melange(null);
      },
      decor: (cam, o) => ({ uFond: o.fond === false ? 0 : 1, uAsp: w / h, uCentre: cam.decalage || [0, 0], uDroite: cam.droite, uHaut: cam.haut, uAvant: cam.avant, uTan: [Math.tan(cam.fov / 2) * w / h, Math.tan(cam.fov / 2)] }),
      /* une tranche du volume, seule : accumulée puis posée sur `cible` (mélange `ecran` pour la poser par-dessus ce qui est déjà peint) */
      tranche(cam, o) {
        o = normer(Object.assign({}, o)); if (C.perdu || !scene || !P) return; stats.sommets = stats.troncons = stats.ecartes = 0;
        C.versCible(scene); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
        F.accumuler(cam, o, scene); F.finir(cam, o, scene, o.vue || [0, 0, w, h]);
      },
      /* la lumière que les fils jettent sur une feuille, dans le repère de la feuille : f = { c, e1, e2, n, etendue } ; ajoutée à `cible` */
      eclairer(f, o, cible) {
        if (!PL) PL = C.programme(VS_LUMIERE, FS_LUMIERE, 'lumière des fils'); envoyer(); const long = Math.min(o.long || W - 3, W - 3), pas = o.pas || 3;
        C.versCible(cible); C.melange('add'); gl.bindVertexArray(vao);
        C.utiliser(PL, { uPts: tPts, uMeta: tMeta, uPoints: W, uAvance: o.avance || 0, uSaut: pas, uLong: long, uPal: pal, uC: f.c, uE1: f.e1, uE2: f.e2, uN: f.n, uEt: f.etendue, uTaille: cible.w, uForce: (o.force || 1) * pas / 3 });
        gl.drawArraysInstanced(gl.POINTS, 0, Math.floor(long / pas), Math.min(N, o.nb || N)); gl.bindVertexArray(null); C.melange(null);
      },
      restaurer() { gpu(); },
      detruire() {
        for (const x of [P, PT, PF, PC, PN, PL, ciel, tPts, tMeta, scene, pose.devant, pose.derriere]) if (x) C.liberer(x);
        for (const l of lots) { gl.deleteVertexArray(l.vao); gl.deleteBuffer(l.buf); } if (M) M.detruire(); tirage.liberer(); gl.deleteVertexArray(vao); P = null;
      }
    };
    return F;
  }
  /* photo : le même dessin, à la largeur voulue, sans interface */
  /* ce que les fils compilent (mêmes textes), pour le préparer sans attendre */
  FI.programmes = () => [[VS, FS, 'fils'], [VS_TETE, FS_TETE, 'lanternes'], [null, FS_FIN, 'tirage des fils'], [null, FS_COPIE, 'reprise'], [null, FS_NUIT, 'nuit des fils'], [VS_LUMIERE, FS_LUMIERE, 'lumière des fils'], ...CH.noyau.tirages()];
  FI.photo = function (canvas, F, large, L, H, dessiner, camera, remettre) {
    const k = Math.min((large || 2048) / L, 3200 / Math.max(L, H)), w = Math.round(L * k), h = Math.round(H * k);      // largeur voulue, grand côté borné à 3200
    canvas.width = w; canvas.height = h; F.taille(w, h); dessiner(camera());
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(canvas, 0, 0); remettre();
    return Promise.resolve(c);
  };
  Object.assign(FI, { creer, hexLin, SOIE });
})(window.CH);

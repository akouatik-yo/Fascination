/* Voyages — le rendu de l'eau des ondes (ONDES.rendu) : un bassin vu en perspective, éclairé par le soleil.
   Fond : sable, sable mouillé, roche, herbe selon la hauteur et la pente, éclairé ; sous l'eau, la lumière du soleil
   arrive affaiblie (loi de Beer-Lambert) et concentrée en caustiques (calculées par la solveur : 1 / aire du faisceau
   réfracté). Eau : maillage qui suit la surface, réfraction du fond (décalage à l'écran selon la pente et l'épaisseur),
   absorption par l'épaisseur traversée (l'eau peu profonde est claire, la profonde bleu-vert puis bleu nuit), reflet du
   ciel selon Fresnel (Schlick), éclats du soleil (lobe GGX étroit : la lumière passe ensuite dans le halo du tirage),
   écume, bord de l'eau adouci. Au-delà du bassin, la mer (ou la terre) continue jusqu'à l'horizon.
   Le rendu écrit une image en lumière linéaire (HDR) : la fin d'image se fait avec la brique `tirage`.
   Dépend de : gl/gl.js (VGL), ondes.js. Écrit pour Voyages (GPL-3.0).

   const R = ONDES.rendu(C, O)
   R.vue({ tangage (degrés au-dessus de l'horizon), zoom, lumiere: 'jour' | 'soir' | 'nuit' })
   R.dessiner(cibleHDR, t)  → la cible doit avoir un tampon de profondeur (R.cible(w, h))
   R.rayon(x, y, w, h) → { u, v } ou null : le point du bassin sous le doigt (pixels du canevas)   R.liberer() */
(function () {
  'use strict';

  const LUMIERES = {
    jour: { soleil: [-0.42, 0.66, -0.62], couleur: [1, 0.96, 0.9], i: 2.0, zenith: [0.08, 0.22, 0.58], horizon: [0.55, 0.68, 0.86], amb: 0.42, expo: 0.82 },
    soir: { soleil: [-0.42, 0.26, -0.87], couleur: [1, 0.7, 0.42], i: 3.0, zenith: [0.05, 0.12, 0.36], horizon: [0.8, 0.52, 0.36], amb: 0.32, expo: 1 },
    nuit: { soleil: [0.3, 0.42, -0.86], couleur: [0.55, 0.68, 1], i: 0.38, zenith: [0.003, 0.006, 0.02], horizon: [0.015, 0.028, 0.06], amb: 0.05, expo: 1.7 },
  };

  const COMMUN = `
uniform sampler2D uS, uN; uniform vec2 uTaille; uniform float uL, uExag, uH0, uT, uDref;
uniform mat4 uVP; uniform vec3 uCam, uSol, uSolC, uZen, uHor; uniform float uAmb;
` + VGL.GLSL.hash + VGL.GLSL.bruit + `
vec3 ciel(vec3 d){
  float y = max(d.y, 0.);
  vec3 c = mix(uHor, uZen, pow(y, .55));
  float s = max(dot(d, uSol), 0.);
  c += uSolC * (pow(abs(s), 6.) * .18 + pow(s, 60.) * .5);
  c *= mix(.35, 1., smoothstep(-.25, .02, d.y));
  return c;
}
// position du monde d'une case (x en travers, z vers le large en négatif, y relevé de uExag)
vec3 monde(vec2 cell, float h){ return vec3((cell.x + .5) / uTaille.x * uL, h * uExag, -(cell.y + .5) / uTaille.x * uL); }
`;

  /* ── maillage : sommets numérotés (aucun tampon), une case par sommet ── */
  const VS_MAILLAGE = `#version 300 es
precision highp float; precision highp int;
` + COMMUN + `
uniform int uEau; uniform int uK; uniform float uR;   // anneau de uK sommets autour du bassin, espacés en progression de raison uR
out vec3 vP; out vec2 vUv; out float vD; out vec3 vNb; out float vB; out float vMouille; out float vEta;
ivec2 T_;
vec4 S_(ivec2 p){ return texelFetch(uS, clamp(p, ivec2(0), T_ - 1), 0); }
void main(){
  T_ = ivec2(uTaille);
  // le maillage déborde du bassin d'un anneau de uK sommets de plus en plus espacés : le fond et l'eau des bords se prolongent
  // jusqu'au loin (les cases lues sont celles du bord)
  int q = gl_VertexID / 6, k = gl_VertexID - q * 6;
  int lx = T_.x + 2 * uK - 1;
  ivec2 c = ivec2(q % lx, q / lx) - uK;
  ivec2 o = k == 0 ? ivec2(0) : (k == 1 || k == 4) ? ivec2(1, 0) : (k == 2 || k == 3) ? ivec2(0, 1) : ivec2(1);
  ivec2 g = c + o;
  ivec2 p = clamp(g, ivec2(0), T_ - 1);
  vec4 s = S_(p);
  float b = s.y, d = s.x;
  // normale du fond
  float be = S_(p + ivec2(1, 0)).y, bw = S_(p - ivec2(1, 0)).y, bn = S_(p + ivec2(0, 1)).y, bs = S_(p - ivec2(0, 1)).y;
  float dx = uL / uTaille.x;
  vNb = g == p ? normalize(vec3(-(be - bw) * uExag / (2. * dx), 1., (bn - bs) * uExag / (2. * dx))) : vec3(0., 1., 0.);
  float h = b;
  if (uEau == 1){
    // eau : la surface ; une case sèche passe juste sous le fond (le bord de l'eau naît de l'interpolation)
    // une case sèche voisine de l'eau prend la hauteur de l'eau voisine, enfoncée : le rivage reste net
    if (d > .0015) h = b + d;
    else {
      float hv = -1e9; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec4 n = S_(p + ivec2(x, y)); if (n.x > .0015) hv = max(hv, n.x + n.y); }
      h = hv > -1e8 ? min(hv, b) - .004 * uDref : b - .01 * uDref;
    }
  }
  // dans l'anneau, l'eau revient peu à peu au niveau du large (pas de pli au bord du bassin)
  ivec2 hors = abs(g - p);
  if (uEau == 1 && d > .0015) h = mix(h, uH0, 1. - pow(.72, float(max(hors.x, hors.y))));
  vec2 cel = vec2(g);
  for (int a = 0; a < 2; a++){
    float n = a == 0 ? uTaille.x : uTaille.y, v = a == 0 ? cel.x : cel.y;
    if (v < 0.) v = -(pow(uR, -v) - 1.) / (uR - 1.);
    else if (v > n - 1.) v = n - 1. + (pow(uR, v - n + 1.) - 1.) / (uR - 1.);
    if (a == 0) cel.x = v; else cel.y = v;
  }
  vP = monde(cel, h);
  vUv = (vec2(p) + .5) / uTaille;
  vD = d; vB = b; vMouille = s.w; vEta = d > .0015 ? b + d - uH0 : 0.;
  gl_Position = uVP * vec4(vP, 1.);
}`;

  /* ── fond ── */
  const FS_FOND = `#version 300 es
precision highp float;
` + COMMUN + `
in vec3 vP; in vec2 vUv; in float vD; in vec3 vNb; in float vB; in float vMouille; out vec4 o;
uniform vec3 uSigma; uniform int uScene;
void main(){
  vec2 w = vP.xz / uL * 64.;
  vec2 dn = vec2(vbruit(w * 9. + 3.1) - vbruit(w * 9. - 2.7), vbruit(w * 9. + 7.3) - vbruit(w * 9. - 5.1));
  vec3 n = normalize(normalize(vNb) + vec3(dn.x, 0., dn.y) * .18);
  float g = fbm(w * .7), f = vbruit(w * 6.);
  float rel = vB - uH0;
  float pente = 1. - n.y;
  vec3 sable = mix(vec3(.62, .5, .33), vec3(.75, .64, .45), g) * (.9 + .2 * f);
  vec3 roche = mix(vec3(.24, .22, .2), vec3(.4, .37, .33), fbm(w * 2.3)) * (.8 + .4 * f);
  vec3 herbe = mix(vec3(.08, .17, .05), vec3(.2, .28, .09), g);
  vec3 col = sable;
  col = mix(col, roche, smoothstep(.18, .4, pente + .2 * (g - .5)));
  float hautH = uScene == 5 ? .02 * uDref : uScene == 2 ? .06 * uDref : .45 * uDref;
  col = mix(col, herbe, smoothstep(hautH, hautH * 2.2, rel + .3 * hautH * (g - .5)) * (1. - smoothstep(.3, .55, pente)));
  // galets et fonds de bassin plus gris
  if (uScene == 0) col = mix(col, mix(vec3(.3, .29, .27), vec3(.52, .47, .4), g) * (.75 + .5 * f), .75);
  // autour du bassin fermé : un dallage de pierre claire
  float Az = uTaille.y / uTaille.x * uL;
  if (uScene == 0 && (vP.x < 0. || vP.x > uL || vP.z > 0. || vP.z < -Az)){
    vec2 dal = vP.xz / (uL * .08); vec2 jd = abs(fract(dal) - .5);
    float joint = smoothstep(.47, .5, max(jd.x, jd.y));
    col = mix(vec3(.62, .58, .5), vec3(.74, .7, .62), hash12(floor(dal))) * (.85 + .3 * f) * (1. - .45 * joint);
  }
  // le fond mouillé (et ce qui vient de sécher) est plus sombre et plus saturé
  float mouille = max(vMouille, smoothstep(.0, .01, vD));
  col = mix(col, col * vec3(.58, .5, .4), mouille * .7);
  // lumière : soleil (affaibli et concentré en caustiques sous l'eau) et ciel
  float nl = max(dot(n, uSol), 0.);
  float sousEau = smoothstep(.0005, .004, vD);
  float caus = texture(uN, vUv).b;
  vec3 att = exp(-uSigma * vD / max(.2, uSol.y));
  vec3 sol = uSolC * nl * mix(vec3(1.), att * mix(1., caus, .85), sousEau);
  vec3 amb = mix(uHor, uZen, .5 + .5 * n.y) * uAmb * mix(vec3(1.), exp(-uSigma * vD * 1.4), sousEau);
  o = vec4(col * (sol + amb), 1.);
}`;

  /* ── eau ── */
  const FS_EAU = `#version 300 es
precision highp float;
` + COMMUN + `
in vec3 vP; in vec2 vUv; in float vD; in vec3 vNb; in float vB; in float vMouille; in float vEta; out vec4 o;
uniform sampler2D uF; uniform vec2 uRes; uniform vec3 uSigma; uniform float uRelief, uAmp;
void main(){
  vec4 N = texture(uN, vUv);
  vec2 g = N.xy * uRelief;
  g /= max(1., length(g) / .55);   // pente bornée : le relief exagéré ne fait pas de faces de miroir
  // petites rides du vent par-dessus la surface simulée
  vec2 w = vP.xz / uL * 90.;
  vec2 r1 = vec2(vbruit(w + uT * vec2(.7, .4)), vbruit(w * 1.7 - uT * vec2(.3, .9))) - .5;
  vec2 r2 = vec2(vbruit(w * 3.7 + uT * vec2(1.3, .2)), vbruit(w * 4.1 - uT * vec2(.6, 1.1))) - .5;
  g += r1 * .06 + r2 * .07;
  vec3 n = normalize(vec3(-g.x, 1., g.y));
  vec3 V = normalize(uCam - vP);
  float nv = max(dot(n, V), 1e-3);
  float d = max(vD, 0.);
  // épaisseur traversée par le regard (mètres réels) et réfraction du fond
  float ep = d / max(.25, V.y);
  vec2 su = gl_FragCoord.xy / uRes;
  vec2 dec = n.xz * vec2(1., -1.) * min(ep / uDref, 1.5) * .045;
  vec3 fond = texture(uF, clamp(su + dec, .001, .999)).rgb;
  vec3 T = exp(-uSigma * ep);
  vec3 diff = vec3(.03, .17, .2) * (uSolC * max(uSol.y, 0.) * .32 + mix(uHor, uZen, .6) * uAmb);
  vec3 c = fond * T + diff * (1. - T);
  // la crête, plus épaisse, laisse passer plus de lumière (elle verdit et s'éclaire) ; le creux s'assombrit un peu
  float cr = clamp(vEta / max(uAmp * .7, 1e-4), -1., 2.);
  c *= 1. + .3 * max(cr, 0.) - .08 * max(-cr, 0.);
  c += vec3(.03, .16, .13) * (uSolC * max(uSol.y, 0.) * .5 + uAmb * .4) * max(cr, 0.) * .35;
  // reflet du ciel, éclats du soleil
  float F = .02 + .98 * pow(1. - nv, 5.);
  vec3 R = reflect(-V, n);
  vec3 refl = ciel(R);
  vec3 H = normalize(V + uSol);
  float nh = max(dot(n, H), 0.), a2 = .0012, dd = nh * nh * (a2 - 1.) + 1.;
  float D = a2 / (3.14159 * dd * dd);
  float Fh = .02 + .98 * pow(1. - max(dot(H, V), 0.), 5.);
  vec3 spec = uSolC * D * Fh / (4. * nv) * step(0., uSol.y) * max(dot(n, uSol), 0.);
  float a3 = .03, d3 = nh * nh * (a3 - 1.) + 1.;
  spec += uSolC * (a3 / (3.14159 * d3 * d3)) * Fh / (4. * nv) * step(0., uSol.y) * max(dot(n, uSol), 0.) * .25;
  c = mix(c, refl, F) + min(spec, vec3(60.));
  // écume
  // écume en dentelle : la quantité transportée par la solveur, découpée par deux bruits
  // l'écume est un réseau de filaments autour de trous (bord des cellules de Voronoï : F2 − F1 petit), déformé par un bruit
  vec2 cb = w * 1.4 + (vec2(vbruit(w * .5), vbruit(w * .5 + 9.)) - .5) * 1.6 + vec2(uT * .05, 0.);
  vec2 ci = floor(cb), cf = fract(cb); float f1 = 9., f2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 q = vec2(x, y) + hash22(ci + vec2(x, y)) - cf; float dq = dot(q, q); if (dq < f1){ f2 = f1; f1 = dq; } else if (dq < f2) f2 = dq; }
  float fil = 1. - smoothstep(.0, .35, sqrt(f2) - sqrt(f1));
  float fo = N.a * (.2 + 1.1 * fbm3(w * .22 + uT * .03)) * (.35 + .9 * fil);
  fo = smoothstep(.35, .9, fo) * .9;
  vec3 blanc = vec3(.92, .95, .97) * (uSolC * max(dot(n, uSol), 0.) * .8 + mix(uHor, uZen, .5) * uAmb * 1.3);
  c = mix(c, blanc, fo);
  // bord de l'eau : la lame qui s'étale sur le sable reste transparente
  float a = smoothstep(.0, .012 * uDref, d);
  o = vec4(c * a, a);
}`;

  /* ── au-delà du bassin : la mer (ou la terre) jusqu'à l'horizon ── */
  const VS_LOIN = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform float uY, uL, uA;
out vec3 vP;
void main(){
  vec2 c[6]; c[0] = vec2(-1., -1.); c[1] = vec2(1., -1.); c[2] = vec2(-1., 1.); c[3] = vec2(-1., 1.); c[4] = vec2(1., -1.); c[5] = vec2(1., 1.);
  vec2 q = c[gl_VertexID] * 60. * uL;
  vP = vec3(q.x + .5 * uL, uY, q.y - .5 * uA * uL);
  gl_Position = uVP * vec4(vP, 1.);
}`;
  const FS_LOIN = `#version 300 es
precision highp float;
` + COMMUN + `
in vec3 vP; out vec4 o;
uniform float uA, uBrume, uExt; uniform int uMer; uniform vec3 uSigma; uniform vec3 uTerre;
void main(){
  // le bassin lui-même est dessiné par les maillages (léger recouvrement d'une case pour éviter un liseré)
  if (vP.x > -uExt && vP.x < uL + uExt && vP.z < uExt && vP.z > -uA * uL - uExt) discard;
  vec3 V = normalize(uCam - vP);
  float dist = length(uCam - vP);
  vec3 c;
  if (uMer == 1){
    vec2 w = vP.xz / uL * 18.;
    vec2 g = (vec2(vbruit(w + uT * vec2(.3, .5)), vbruit(w * 1.6 - uT * vec2(.4, .2))) - .5) * .09;
    g += (vec2(vbruit(w * 6. + uT), vbruit(w * 7. - uT * .8)) - .5) * .05;
    vec3 n = normalize(vec3(g.x, 1., g.y));
    float nv = max(dot(n, V), 1e-3);
    float F = .02 + .98 * pow(1. - nv, 5.);
    vec3 profond = vec3(.03, .17, .2) * (uSolC * max(uSol.y, 0.) * .32 + mix(uHor, uZen, .6) * uAmb);
    vec3 H = normalize(V + uSol);
    float nh = max(dot(n, H), 0.), a2 = .004, dd = nh * nh * (a2 - 1.) + 1.;
    float D = a2 / (3.14159 * dd * dd);
    vec3 spec = uSolC * D * F / (4. * nv) * max(dot(n, uSol), 0.);
    c = mix(profond, ciel(reflect(-V, n)), F) + min(spec, vec3(40.));
  } else {
    vec2 w = vP.xz / uL * 64.;
    vec3 t = uTerre * (.8 + .4 * fbm(w * .7));
    c = t * (uSolC * max(uSol.y, 0.) + mix(uHor, uZen, .7) * uAmb);
  }
  // brume vers l'horizon
  // brume vers l'horizon : selon l'angle du regard (rasant : brume), pas selon la distance
  float br = exp(-max(-(-V.y), 0.) * 14.) * smoothstep(uBrume * .6, uBrume * 2.5, dist);
  c = mix(c, ciel(normalize(vec3(-V.x, .02, -V.z))), br);
  o = vec4(c, 1.);
}`;
  const FS_CIEL = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
` + COMMUN + `
uniform mat4 uInvVP;
void main(){
  vec4 a = uInvVP * vec4(vUv * 2. - 1., 1., 1.); vec3 d = normalize(a.xyz / a.w - uCam);
  vec3 c = ciel(d);
  float s = dot(d, uSol);
  c += uSolC * 90. * smoothstep(.99985, .99992, s) * step(0., uSol.y);
  o = vec4(c, 1.);
}`;
  const FS_COPIE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uT; void main(){ o = texture(uT, vUv); }`;

  /* ── petites matrices (colonnes) ── */
  function perspective(f, asp, n, l) { const t = 1 / Math.tan(f / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0]; }
  function regarder(e, c, up) {
    const f = norm([c[0] - e[0], c[1] - e[1], c[2] - e[2]]), s = norm(cross(f, up)), u = cross(s, f);
    return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1];
  }
  function mul(a, b) { const r = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; }
  function inverse(m) {
    const a = m, inv = new Array(16);
    inv[0] = a[5] * a[10] * a[15] - a[5] * a[11] * a[14] - a[9] * a[6] * a[15] + a[9] * a[7] * a[14] + a[13] * a[6] * a[11] - a[13] * a[7] * a[10];
    inv[4] = -a[4] * a[10] * a[15] + a[4] * a[11] * a[14] + a[8] * a[6] * a[15] - a[8] * a[7] * a[14] - a[12] * a[6] * a[11] + a[12] * a[7] * a[10];
    inv[8] = a[4] * a[9] * a[15] - a[4] * a[11] * a[13] - a[8] * a[5] * a[15] + a[8] * a[7] * a[13] + a[12] * a[5] * a[11] - a[12] * a[7] * a[9];
    inv[12] = -a[4] * a[9] * a[14] + a[4] * a[10] * a[13] + a[8] * a[5] * a[14] - a[8] * a[6] * a[13] - a[12] * a[5] * a[10] + a[12] * a[6] * a[9];
    inv[1] = -a[1] * a[10] * a[15] + a[1] * a[11] * a[14] + a[9] * a[2] * a[15] - a[9] * a[3] * a[14] - a[13] * a[2] * a[11] + a[13] * a[3] * a[10];
    inv[5] = a[0] * a[10] * a[15] - a[0] * a[11] * a[14] - a[8] * a[2] * a[15] + a[8] * a[3] * a[14] + a[12] * a[2] * a[11] - a[12] * a[3] * a[10];
    inv[9] = -a[0] * a[9] * a[15] + a[0] * a[11] * a[13] + a[8] * a[1] * a[15] - a[8] * a[3] * a[13] - a[12] * a[1] * a[11] + a[12] * a[3] * a[9];
    inv[13] = a[0] * a[9] * a[14] - a[0] * a[10] * a[13] - a[8] * a[1] * a[14] + a[8] * a[2] * a[13] + a[12] * a[1] * a[10] - a[12] * a[2] * a[9];
    inv[2] = a[1] * a[6] * a[15] - a[1] * a[7] * a[14] - a[5] * a[2] * a[15] + a[5] * a[3] * a[14] + a[13] * a[2] * a[7] - a[13] * a[3] * a[6];
    inv[6] = -a[0] * a[6] * a[15] + a[0] * a[7] * a[14] + a[4] * a[2] * a[15] - a[4] * a[3] * a[14] - a[12] * a[2] * a[7] + a[12] * a[3] * a[6];
    inv[10] = a[0] * a[5] * a[15] - a[0] * a[7] * a[13] - a[4] * a[1] * a[15] + a[4] * a[3] * a[13] + a[12] * a[1] * a[7] - a[12] * a[3] * a[5];
    inv[14] = -a[0] * a[5] * a[14] + a[0] * a[6] * a[13] + a[4] * a[1] * a[14] - a[4] * a[2] * a[13] - a[12] * a[1] * a[6] + a[12] * a[2] * a[5];
    inv[3] = -a[1] * a[6] * a[11] + a[1] * a[7] * a[10] + a[5] * a[2] * a[11] - a[5] * a[3] * a[10] - a[9] * a[2] * a[7] + a[9] * a[3] * a[6];
    inv[7] = a[0] * a[6] * a[11] - a[0] * a[7] * a[10] - a[4] * a[2] * a[11] + a[4] * a[3] * a[10] + a[8] * a[2] * a[7] - a[8] * a[3] * a[6];
    inv[11] = -a[0] * a[5] * a[11] + a[0] * a[7] * a[9] + a[4] * a[1] * a[11] - a[4] * a[3] * a[9] - a[8] * a[1] * a[7] + a[8] * a[3] * a[5];
    inv[15] = a[0] * a[5] * a[10] - a[0] * a[6] * a[9] - a[4] * a[1] * a[10] + a[4] * a[2] * a[9] + a[8] * a[1] * a[6] - a[8] * a[2] * a[5];
    let det = a[0] * inv[0] + a[1] * inv[4] + a[2] * inv[8] + a[3] * inv[12]; det = 1 / (det || 1e-12);
    return inv.map((x) => x * det);
  }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function proj(m, p) { const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [x / w, y / w, w]; }

  const ANNEAU = 16, RAISON = 1.33;
  function rendu(C, O, opts) {
    // largeur de l'anneau (monde) : somme des espacements en progression
    const ext = () => (Math.pow(RAISON, ANNEAU) - 1) / (RAISON - 1) * O.longueur / O.nx;
    opts = opts || {};
    const gl = C.gl;
    let P = {};
    function programmes() {
      P = {
        fond: C.programme(VS_MAILLAGE, FS_FOND, 'ondes rendu fond'), eau: C.programme(VS_MAILLAGE, FS_EAU, 'ondes rendu eau'),
        loin: C.programme(VS_LOIN, FS_LOIN, 'ondes rendu loin'), ciel: C.programme(null, FS_CIEL, 'ondes rendu ciel'), copie: C.programme(null, FS_COPIE, 'ondes copie'),
      };
    }
    programmes();
    const vue = { tangage: 52, zoom: 1, lumiere: 'soir' };
    let VP = null, eye = [0, 0, 0], F = null, E = null, VPinv = null, cam = null;
    let vaoVide = gl.createVertexArray();

    function cible(w, h) {
      if (F && F.w === w && F.h === h) return E;
      if (F) { C.liberer(F); C.liberer(E); }
      F = C.cible(w, h, { format: 'rgba16f', profondeur: true });
      E = C.cible(w, h, { format: 'rgba16f' });
      gl.bindFramebuffer(gl.FRAMEBUFFER, E.f);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, F.rb);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return E;
    }

    // caméra : regarde le bassin vers le large, le rivage en bas de l'écran ; distance réglée pour que le bassin remplisse l'image
    function camera(w, h) {
      const L = O.longueur, A = O.ny / O.nx, sc = O.scn;
      const th = vue.tangage * Math.PI / 180, fov = 40 * Math.PI / 180, asp = w / h;
      const c = [0.5 * L, O.niveau * sc.exag, -0.5 * A * L];
      const f = [0, -Math.sin(th), -Math.cos(th)], up = [0, Math.cos(th), -Math.sin(th)];
      const coins = [[0, 0, 0], [L, 0, 0], [0, 0, -A * L], [L, 0, -A * L]].map((p) => [p[0], O.niveau * sc.exag, p[2]]);
      let lo = 0.05 * L, hi = 8 * L;
      for (let i = 0; i < 28; i++) {
        const D = 0.5 * (lo + hi), e = [c[0] - f[0] * D, c[1] - f[1] * D, c[2] - f[2] * D];
        const m = mul(perspective(fov, asp, D * 0.02, D * 200), regarder(e, c, up));
        let ok = true;
        // le bord du large tient dans la largeur, tout le bassin dans la hauteur (les coins proches peuvent sortir sur les côtés)
        for (let j = 0; j < 4; j++) { const q = proj(m, coins[j]); if (q[2] <= 0 || Math.abs(q[1]) > 1 || (j >= 2 && Math.abs(q[0]) > 1)) { ok = false; break; } }
        if (ok) hi = D; else lo = D;
      }
      const D = hi * 0.93 / vue.zoom;
      eye = [c[0] - f[0] * D, c[1] - f[1] * D, c[2] - f[2] * D];
      VP = mul(perspective(fov, asp, D * 0.02, D * 400), regarder(eye, c, up));
      VPinv = inverse(VP);
      cam = { th, fov, asp, f, up, D };
    }

    function uniformesCommuns(t) {
      const sc = O.scn, Lm = LUMIERES[vue.lumiere] || LUMIERES.soir;
      const s = norm(Lm.soleil);
      const sig = [1.5 / sc.dref, 0.38 / sc.dref, 0.26 / sc.dref];   // eau claire : à la profondeur de référence, le rouge est presque éteint, le bleu passe aux trois quarts
      return {
        uK: ANNEAU, uR: RAISON, uS: O.S, uN: O.N, uTaille: [O.nx, O.ny], uL: O.longueur, uExag: sc.exag, uH0: O.niveau, uT: t, uDref: sc.dref,
        uVP: VP, uCam: eye, uSol: s, uSolC: Lm.couleur.map((x) => x * Lm.i), uZen: Lm.zenith, uHor: Lm.horizon, uAmb: Lm.amb, uSigma: sig,
      };
    }

    function dessiner(sortie, t) {
      if (C.perdu) return;
      const w = sortie.w, h = sortie.h;
      cible(w, h);
      camera(w, h);
      const Lm = LUMIERES[vue.lumiere] || LUMIERES.soir;
      O.prepare(norm(Lm.soleil), O.scn.exag);
      const U = uniformesCommuns(t);
      // 1. ciel
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      C.utiliser(P.ciel, Object.assign({ uInvVP: VPinv }, U)); C.plein();
      // 2. au loin
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
      const sc = O.scn, mer = sc.ouvert ? 1 : 0;
      C.utiliser(P.loin, Object.assign({ uExt: ext() * 0.98, uBrume: cam.D, uY: (mer ? O.niveau : 0.02) * sc.exag, uA: O.ny / O.nx, uMer: mer, uTerre: [0.64, 0.6, 0.52] }, U));
      gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, 6);
      // 3. fond du bassin
      const nSommets = (O.nx + 2 * ANNEAU - 1) * (O.ny + 2 * ANNEAU - 1) * 6;
      C.utiliser(P.fond, Object.assign({ uEau: 0, uScene: ['bassin', 'plage', 'lagon', 'port', 'fentes', 'baie'].indexOf(O.sceneNom) }, U));
      gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, nSommets);
      // 4. eau, sur une copie du fond (même tampon de profondeur), avec réfraction du fond
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, E.f); gl.viewport(0, 0, w, h);
      C.utiliser(P.copie, { uT: F }); C.plein();
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      C.utiliser(P.eau, Object.assign({ uEau: 1, uF: F, uRes: [w, h], uRelief: sc.exag * 2.2, uAmp: O.batteurActif ? O.amplitudeBatteur : sc.vague * 0.4 }, U));
      gl.bindVertexArray(vaoVide); gl.drawArrays(gl.TRIANGLES, 0, nSommets);
      gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
      // 5. vers la sortie demandée
      if (sortie !== E) C.passe(P.copie, sortie, { uT: E });
      return E;
    }

    // le point du bassin sous le doigt : rayon depuis l'œil, croisé avec le plan de l'eau au repos
    function rayon(x, y, w, h) {
      if (!VPinv) return null;
      const nx = (x / w) * 2 - 1, ny = 1 - (y / h) * 2;
      const a = VPinv, p = (v) => { const X = a[0] * v[0] + a[4] * v[1] + a[8] * v[2] + a[12], Y = a[1] * v[0] + a[5] * v[1] + a[9] * v[2] + a[13], Z = a[2] * v[0] + a[6] * v[1] + a[10] * v[2] + a[14], W = a[3] * v[0] + a[7] * v[1] + a[11] * v[2] + a[15]; return [X / W, Y / W, Z / W]; };
      const p0 = p([nx, ny, -1]), p1 = p([nx, ny, 1]);
      const yP = O.niveau * O.scn.exag, dy = p1[1] - p0[1];
      if (Math.abs(dy) < 1e-9) return null;
      const t = (yP - p0[1]) / dy; if (t < 0) return null;
      const X = p0[0] + (p1[0] - p0[0]) * t, Z = p0[2] + (p1[2] - p0[2]) * t;
      const u = X / O.longueur, v = -Z / O.longueur;
      return { u, v, dedans: u >= 0 && u <= 1 && v >= 0 && v <= O.ny / O.nx };
    }

    return {
      vue(o) { Object.assign(vue, o || {}); return vue; }, get reglages() { return vue; }, dessiner, rayon, cible,
      get exposition() { return (LUMIERES[vue.lumiere] || LUMIERES.soir).expo; },
      get nuit() { return vue.lumiere === 'nuit' ? 1 : 0; },
      restaurer() { programmes(); F = E = null; vaoVide = gl.createVertexArray(); },
      liberer() { if (F) { C.liberer(F); C.liberer(E); } for (const k in P) C.liberer(P[k]); },
    };
  }

  window.ONDES = window.ONDES || {};
  window.ONDES.rendu = rendu;
  window.ONDES.LUMIERES = LUMIERES;
})();

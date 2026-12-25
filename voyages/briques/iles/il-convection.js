/* Les Îles de la casserole · convection 3D dans un bassin rond (IL.convection).
   Fluide incompressible + température, approximation de Boussinesq, sur une vraie grille à trois dimensions
   rangée en tranches dans une texture (« atlas »). Aucun panache n'est dessiné : tout sort de ces passes.

     ∂v/∂t + (v·∇)v = −∇p + ν∇²v + b (T − Tm) ẑ        ∇·v = 0
     ∂T/∂t + (v·∇)T = κ∇²T + chauffage au fond − refroidissement en surface

   Transport : MacCormack borné (Selle et al. 2008) sur un pas semi-lagrangien (Stam 1999). Pression : Jacobi
   repris de l'image précédente, accéléré par Tchebychev (Wang 2015). Vitesses aux faces (grille décalée de Harlow
   et Welch 1965), centrées seulement pour le transport. Limites : fond et parois sans glissement et sans fuite de chaleur ; surface libre
   plate, qui glisse sans frottement ; échange de Newton avec l'air ; la source apporte sa chaleur aux quatre dernières lames d'eau.
   Pas fixe, aucun hasard hors de la graine de départ.
   Unités : longueur 1 = rayon intérieur du bassin (10 cm), temps en secondes de laboratoire, T = écart à l'air (1 = plaque au maximum).
   Repère de la grille : g = (i, j, k), k vers le haut ; texel = (vx, vz, vy, T). */
/* Le champ de départ (température et vitesses rangées sur 8 bits) étendu à la grille du calcul : un long calcul (0,25 s sur un téléphone),
   fait d'avance dans le travailleur (métier « champ »), sinon ici. */
window.IL.module('champ', function (IL) {
  'use strict';
  const dedans = (m) => { const hm = 2 / (m - 4), t = new Uint8Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * hm, y = (j - (m - 1) / 2) * hm; t[j * m + i] = x * x + y * y > (1 + 1.2 * hm) ** 2 ? 0 : 1; } return t; };
  function deranger(g) { const m = g.n, D = dedans(m), b = atob(g.v), v = new Float32Array(m * m * g.nz); let p = 0; for (let k = 0, o4 = 0; k < g.nz; k++) for (let j = 0; j < m; j++) for (let i = 0; i < m; i++, o4++) v[o4] = D[j * m + i] ? g.a + (g.b - g.a) * b.charCodeAt(p++) / 255 : NaN; return { m, mz: g.nz, hm: 2 / (m - 4), v }; }
  const lire3 = (g, x, y, k, nz) => { let a = x / g.hm + (g.m - 1) / 2, b = y / g.hm + (g.m - 1) / 2, c = Math.min(g.mz - 1.001, Math.max(0, (k + 0.5) * g.mz / nz - 0.5)); const i = a | 0, j = b | 0, l = c | 0; a -= i; b -= j; c -= l; let s = 0, w = 0; for (let q = 0; q < 8; q++) { const z = g.v[((l + (q >> 2)) * g.m + j + (q >> 1 & 1)) * g.m + i + (q & 1)], e = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c); if (z === z) { s += z * e; w += e; } } return w > 0 ? s / w : 0; };
  IL.champ = function (n, nz, h, tx, ty, d) {
    const W = n * tx, l = W, t = n * ty, adr = (i, j, k) => ((Math.floor(k / tx) * n + j) * W + (k % tx) * n + i) * 4, S = { h };
      const g = [d.vx, d.vz, d.vy, d.T].map(deranger), q = new Float32Array(l * t * 4), exact = d.faces && g[0].m === n && g[0].mz === nz && g[3].m === n;
      for (let k = 0; k < nz; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * S.h, Y = (j - (n - 1) / 2) * S.h, r = Math.hypot(X, Y), dans = r <= (n / 2 - 2) * S.h, z = r > 0.99 ? 0.99 / r : 1, o4 = adr(i, j, k), o3 = (k * n + j) * n + i; for (let c = 0; c < 4; c++) q[o4 + c] = dans && exact ? g[c].v[o3] : dans || c === 3 ? lire3(g[c], X * z, Y * z, k, nz) : 0; }
    return { n, nz, q, exact: !!exact };
  };
  IL.metiers.champ = (d) => IL.champ(d.n, d.nz, d.h, d.tx, d.ty, d.etat);
});
(function (IL) {
  'use strict';

  const TAILLES = { eco: [64, 21, 12], normal: [80, 26, 14], beau: [96, 32, 18] };

  /* fonctions GLSL communes, avec les constantes de la grille */
  function commun(n, nz) {
    const tx = 8, ty = Math.ceil(nz / tx), h = 2 / (n - 4);
    return { tx, ty, h, glsl: `
#define N ${n}
#define NZ ${nz}
#define TX ${tx}
const float H = ${h.toFixed(8)};
const float RC = ${(n / 2 - 2).toFixed(1)};
const float MI = ${((n - 1) / 2).toFixed(1)};
const vec2 INV = vec2(${(1 / (n * tx)).toFixed(10)}, ${(1 / (n * ty)).toFixed(10)});
ivec2 A(ivec3 c){ return ivec2(c.x + (c.z % TX) * N, c.y + (c.z / TX) * N); }
ivec3 cellule(vec2 f){ ivec2 q = ivec2(f), t = q / N; return ivec3(q - t * N, t.x + t.y * TX); }
bool dehors(ivec3 c){ if (c.z < 0 || c.z >= NZ) return true; vec2 d = vec2(c.xy) - MI; return dot(d, d) > RC * RC; }
vec4 tri(sampler2D s, vec3 g){
  g.xy = clamp(g.xy, 0., float(N - 1)); g.z = clamp(g.z, 0., float(NZ - 1));
  float k = floor(g.z), f = g.z - k, k1 = min(k + 1., float(NZ - 1));
  vec2 p = g.xy + .5, a = vec2(mod(k, float(TX)), floor(k / float(TX))) * float(N), b = vec2(mod(k1, float(TX)), floor(k1 / float(TX))) * float(N);
  return mix(texture(s, (p + a) * INV), texture(s, (p + b) * INV), f);
}
vec3 borner(vec3 g){ vec2 d = g.xy - MI; float r = length(d); if (r > RC) d *= RC / r; return vec3(d + MI, clamp(g.z, 0., float(NZ - 1))); }
` };
  }
  const T0 = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const FS = {
    /* premier pas : simple transport en remontant le courant */
    aller: `uniform sampler2D uQ, uV; uniform float uDt; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ){ o = vec4(0.); return; }
  vec3 v = texelFetch(uV, A(c), 0).xyz; vec3 g = vec3(c), m = borner(g - .5 * uDt / H * v);
  v = tri(uV, m).xyz; o = tri(uQ, borner(g - uDt / H * v)); }`,
    /* retour, correction bornée par les huit voisins du départ, puis forces, frottement, chaleur */
    pas: `uniform sampler2D uQ, uA; uniform float uDt, uNu, uKa, uB, uTm, uAir, uKs, uT; uniform vec4 uS[4]; uniform vec4 uF; uniform float uPi; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ){ o = vec4(0.); return; }
  vec3 g = vec3(c);
  if (dehors(c)){ vec2 d = normalize(g.xy - MI); o = vec4(0., 0., 0., tri(uQ, vec3(MI + d * (RC - .8), g.z)).w); return; }
  vec4 q = texelFetch(uQ, A(c), 0);
  vec3 v = tri(uQ, borner(g - .5 * uDt / H * q.xyz)).xyz, d = borner(g - uDt / H * v);
  vec4 a = texelFetch(uA, A(c), 0), r = tri(uA, borner(g + uDt / H * v));
  vec4 n = a + .5 * (q - r);
  ivec3 b = ivec3(floor(d)); vec4 mi = vec4(1e9), ma = vec4(-1e9);
  for (int i = 0; i < 8; i++){ ivec3 e = b + ivec3(i & 1, (i >> 1) & 1, i >> 2); e.z = clamp(e.z, 0, NZ - 1); vec4 w = texelFetch(uQ, A(e), 0); mi = min(mi, w); ma = max(ma, w); }
  n = clamp(n, mi, ma);
  // frottement et diffusion : six voisins ; la chaleur ne traverse pas les parois, la vitesse s'y annule
  vec4 L = vec4(0.);
  for (int i = 0; i < 4; i++){ ivec3 e = c + ivec3(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0, 0);
    L += dehors(e) ? vec4(-q.xyz, q.w) : texelFetch(uQ, A(e), 0); }
  L += c.z == 0 ? vec4(-q.xyz, q.w) : texelFetch(uQ, A(c - ivec3(0, 0, 1)), 0);
  L += c.z == NZ - 1 ? vec4(q.xy, -q.z, q.w) : texelFetch(uQ, A(c + ivec3(0, 0, 1)), 0);
  L = (L - 6. * q) / (H * H);
  n.xyz += uDt * uNu * L.xyz; n.w += uDt * uKa * L.w;
  n.z += uDt * uB * (.5 * (a.w + n.w) - uTm);
  vec2 x = (g.xy - MI) * H;
  if (c.z < 4){ float s = 0.; for (int i = 0; i < 4; i++){ vec2 e = x - uS[i].xy; s += uS[i].w * exp(-dot(e, e) / (uS[i].z * uS[i].z)); }
    n.w += uDt * uPi * s * (c.z == 0 ? 1. : c.z == 1 ? .75 : c.z == 2 ? .45 : .2) * max(0., 1.15 - n.w); } // la plaque chauffe surtout la dernière lame d'eau
  if (c.z == NZ - 1){ vec2 e = x - uF.xy; float f = uF.w * exp(-dot(e, e) / (uF.z * uF.z));
    n.w -= uDt * uKs * (n.w - uAir) + uDt * f * uKs * 6. * (n.w + .35); }
  o = n; }`,
    /* vitesses aux faces des cellules (grille décalée) : on y ajoute ce que le pas vient de changer au centre ; uIni : simple moyenne */
    faces: `uniform sampler2D uQ, uN, uF; uniform float uIni; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ || dehors(c)){ o = vec4(0.); return; }
  vec3 f = texelFetch(uF, A(c), 0).xyz, n = texelFetch(uN, A(c), 0).xyz, d = n - texelFetch(uQ, A(c), 0).xyz, r = vec3(0.);
  for (int a = 0; a < 3; a++){ ivec3 e = c + ivec3(a == 0 ? 1 : 0, a == 1 ? 1 : 0, a == 2 ? 1 : 0); if (dehors(e)) continue; float m = texelFetch(uN, A(e), 0)[a], q = texelFetch(uQ, A(e), 0)[a], v = .5 * (n[a] + m); r[a] = uIni > .5 ? v : mix(f[a] + .5 * (d[a] + m - q), v, .06); }
  o = vec4(r, 0.); }`,
    /* divergence exacte aux faces ; la pression passée sert de départ */
    div: `uniform sampler2D uF, uP; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ || dehors(c)){ o = vec4(0.); return; }
  vec3 v = texelFetch(uF, A(c), 0).xyz; float d = v.x + v.y + v.z; ivec3 e;
  e = c - ivec3(1,0,0); if (!dehors(e)) d -= texelFetch(uF, A(e), 0).x; e = c - ivec3(0,1,0); if (!dehors(e)) d -= texelFetch(uF, A(e), 0).y; e = c - ivec3(0,0,1); if (!dehors(e)) d -= texelFetch(uF, A(e), 0).z;
  float p = texelFetch(uP, A(c), 0).x; o = vec4(p, d * H, p, 1.); }`,
    jacobi: `uniform sampler2D uP; uniform float uW; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ || dehors(c)){ o = vec4(0.); return; }
  vec3 m = texelFetch(uP, A(c), 0).xyz; float s = 0., n = 0.;
  ivec3 e;
  e = c + ivec3(1,0,0); if (!dehors(e)){ s += texelFetch(uP, A(e), 0).x; n++; }
  e = c - ivec3(1,0,0); if (!dehors(e)){ s += texelFetch(uP, A(e), 0).x; n++; }
  e = c + ivec3(0,1,0); if (!dehors(e)){ s += texelFetch(uP, A(e), 0).x; n++; }
  e = c - ivec3(0,1,0); if (!dehors(e)){ s += texelFetch(uP, A(e), 0).x; n++; }
  e = c + ivec3(0,0,1); if (!dehors(e)){ s += texelFetch(uP, A(e), 0).x; n++; }
  e = c - ivec3(0,0,1); if (!dehors(e)){ s += texelFetch(uP, A(e), 0).x; n++; }
  float j = (s - m.y) / max(n, 1.); o = vec4(uW > 0. ? uW * (j - m.z) + m.z : mix(m.x, j, -uW), m.y, m.x, 1.); }`,
    grad: `uniform sampler2D uF, uP; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ || dehors(c)){ o = vec4(0.); return; }
  vec3 v = texelFetch(uF, A(c), 0).xyz; float m = texelFetch(uP, A(c), 0).x; ivec3 e;
  e = c + ivec3(1,0,0); v.x = dehors(e) ? 0. : v.x - (texelFetch(uP, A(e), 0).x - m) / H; e = c + ivec3(0,1,0); v.y = dehors(e) ? 0. : v.y - (texelFetch(uP, A(e), 0).x - m) / H; e = c + ivec3(0,0,1); v.z = dehors(e) ? 0. : v.z - (texelFetch(uP, A(e), 0).x - m) / H;
  o = vec4(v, 0.); }`,
    /* retour au centre des cellules */
    centre: `uniform sampler2D uF, uN; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ){ o = vec4(0.); return; } float T = texelFetch(uN, A(c), 0).w; if (dehors(c)){ o = vec4(0., 0., 0., T); return; }
  vec3 v = texelFetch(uF, A(c), 0).xyz; ivec3 e = c - ivec3(1,0,0); if (!dehors(e)) v.x += texelFetch(uF, A(e), 0).x; e = c - ivec3(0,1,0); if (!dehors(e)) v.y += texelFetch(uF, A(e), 0).y; e = c - ivec3(0,0,1); if (!dehors(e)) v.z += texelFetch(uF, A(e), 0).z; o = vec4(.5 * v, T); }`,
    /* traceurs dissous : même transport (MacCormack), aucune action sur le fluide ; uEm : voile de nacre libéré au fond, là où ça chauffe ; uG : goutte ajoutée (g, rayon), uC : sa couleur */
    encre: `uniform sampler2D uQ, uA, uV; uniform float uDt, uPerte, uEm; uniform vec4 uG, uC, uS[4]; out vec4 o;
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ){ o = vec4(0.); return; } vec3 g = vec3(c);
  if (dehors(c)){ vec2 d = normalize(g.xy - MI); o = tri(uQ, vec3(MI + d * (RC - .8), g.z)); return; }
  vec4 q = texelFetch(uQ, A(c), 0); vec3 v = texelFetch(uV, A(c), 0).xyz; v = tri(uV, borner(g - .5 * uDt / H * v)).xyz;
  vec3 d = borner(g - uDt / H * v); vec4 a = texelFetch(uA, A(c), 0), n = a + .5 * (q - tri(uA, borner(g + uDt / H * v)));
  ivec3 b = ivec3(floor(d)); vec4 mi = vec4(1e9), ma = vec4(-1e9);
  for (int i = 0; i < 8; i++){ ivec3 e = b + ivec3(i & 1, (i >> 1) & 1, i >> 2); e.z = clamp(e.z, 0, NZ - 1); vec4 w = texelFetch(uQ, A(e), 0); mi = min(mi, w); ma = max(ma, w); }
  n = clamp(n, mi, ma) * uPerte; if (c.z < 4){ vec2 x = (g.xy - MI) * H; float s = 0.; for (int i = 0; i < 4; i++){ vec2 e = x - uS[i].xy; s += min(uS[i].w, 1.) * exp(-dot(e, e) / (uS[i].z * uS[i].z * .55)); } n.a += uDt * uEm * 2.6 * s * max(0., 1.2 - n.a); } vec3 e = g - uG.xyz; if (uG.w > 0.) n += uC * exp(-dot(e, e) / (uG.w * uG.w)); o = n; }`,
    copie: `uniform sampler2D uQ; out vec4 o; void main(){ o = texelFetch(uQ, ivec2(gl_FragCoord.xy), 0); }`,
    /* paillettes neutres : position dans le bassin (x, z, y en rayons), w = âge ; milieu du pas (Runge-Kutta 2) */
    grains: `uniform sampler2D uX, uV; uniform float uDt, uVie, uT; out vec4 o;
vec3 h3(vec2 p, float s){ vec3 a = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + s * .017); a += dot(a, a.yxz + 33.33); return fract((a.xxy + a.yzz) * a.zyx); }
vec3 grille(vec3 x){ return vec3(x.xy / H + MI, x.z / H - .5); }
void main(){ vec4 p = texelFetch(uX, ivec2(gl_FragCoord.xy), 0); p.w += uDt / uVie;
  if (p.w >= 1.){ vec3 r = h3(gl_FragCoord.xy, floor(uT * 7.)); float a = r.x * 6.2831853, q = sqrt(r.y) * .985; o = vec4(cos(a) * q, sin(a) * q, r.z * float(NZ) * H, fract(p.w)); return; }
  vec3 v = tri(uV, grille(p.xyz)).xyz; v = tri(uV, grille(p.xyz + .5 * uDt * v)).xyz; p.xyz += uDt * v;
  float r = length(p.xy); if (r > .985) p.xy *= .985 / r; p.z = clamp(p.z, .004, float(NZ) * H - .004); o = p; }`,
    /* filets : lignes d'émission. Chaque ligne j part d'un point fixe au-dessus de la source ; un point part tous les deux pas, tous dérivent */
    filets: `uniform sampler2D uX, uV; uniform vec4 uS[4]; uniform float uDt; uniform int uTete, uM, uNs; out vec4 o; const float PHI = 2.3999632;
vec3 grille(vec3 x){ return vec3(x.xy / H + MI, x.z / H - .5); }
void main(){ ivec2 c = ivec2(gl_FragCoord.xy); vec4 p = texelFetch(uX, c, 0);
  if (c.x == uTete){ vec4 s = uS[c.y % uNs]; float j = float(c.y), q = s.z * (.22 + .62 * sqrt(fract(j * .618034))), a = j * PHI; vec2 x = s.xy + q * vec2(cos(a), sin(a)); float r = length(x); if (r > .97) x *= .97 / r; o = vec4(x, .014 + .010 * fract(j * .37), s.w > .02 ? 0. : 90.); return; }
  vec3 v = tri(uV, grille(p.xyz)).xyz; v = tri(uV, grille(p.xyz + .5 * uDt * v)).xyz; p.xyz += uDt * v; float r = length(p.xy); if (r > .985) p.xy *= .985 / r; p.z = clamp(p.z, .006, float(NZ) * H - .006); p.w += uDt; o = p; }`,
    /* flotteurs (étoiles de papier) : vitesse horizontale de la surface, moyenne sur l'étoile ; elle tourne avec le tourbillon local */
    flotte: `uniform sampler2D uX, uV; uniform float uDt, uR; out vec4 o;
vec2 vs(vec2 x){ return tri(uV, vec3(x / H + MI, float(NZ - 1))).xy; }
void main(){ vec4 p = texelFetch(uX, ivec2(gl_FragCoord.xy), 0); if (p.w < .5){ o = p; return; }
  vec2 c = vs(p.xy), a = vs(p.xy + vec2(uR, 0.)), b = vs(p.xy - vec2(uR, 0.)), d = vs(p.xy + vec2(0., uR)), e = vs(p.xy - vec2(0., uR));
  vec2 v = (c * 2. + a + b + d + e) / 6.; float w = ((a.y - b.y) - (d.x - e.x)) / (4. * uR);
  for (int i = 0; i < 8; i++){ vec4 q = texelFetch(uX, ivec2(i, 0), 0); if (q.w < .5 || i == int(gl_FragCoord.x)) continue; vec2 s = p.xy - q.xy; float l = length(s); if (l < uR * 2.05) v += s / max(l, 1e-3) * (uR * 2.05 - l) * 3.; }
  p.xy += uDt * v; p.z += uDt * w; float r = length(p.xy), m = .97 - uR; if (r > m) p.xy *= m / r; o = p; }`,
  };

  /* préréglages physiques : contraste de flottabilité b, viscosité ν, diffusivité κ, chauffage, refroidissement */
  const DEFAUT = { b: 1.0, nu: 0.0010, ka: 0.00042, puissance: 5.5, froid: 0.55, air: 0 };

  function creer(C, o) {
    o = o || {};
    const [n, nz, it0] = TAILLES[o.qualite] || TAILLES.normal;
    const G = commun(n, nz), gl = C.gl, P = {};
    for (const l of programmes(G)) P[l[3]] = C.programme(l[0], l[1], l[2]);
    const W = n * G.tx, Ht = n * G.ty, f4 = { format: 'rgba16f', filtre: 'lineaire' };
    const Q = C.double(W, Ht, f4), T1 = C.cible(W, Ht, f4), T2 = C.cible(W, Ht, f4), Fa = C.double(W, Ht, { format: 'rgba16f', filtre: 'proche' });
    const Pr = C.double(W, Ht, { format: 'rgba16f', filtre: 'proche' }), RHO2 = 0.975 ** 2;
    let E = null;                                   // encres, créées au premier usage
    const cote = o.grains || 160;
    const X = C.double(cote, cote, { format: 'rgba32f', filtre: 'proche' });
    const F = C.double(8, 1, { format: 'rgba32f', filtre: 'proche' });
    const NB = o.brins || 42, NL = 100, Fi = C.double(NL, NB, { format: 'rgba32f', filtre: 'proche' });
    const S = { n, nz, h: G.h, haut: nz * G.h, tx: G.tx, ty: G.ty, glsl: G.glsl, pas: 1 / 30, temps: 0, tour: 0, it: it0,
      loi: Object.assign({}, DEFAUT), sources: [[-0.28, 0.12, 0.26, 1]], glace: null, etoiles: [], vie: 60, cote, rayonEtoile: 0.21, brins: o.brins || 42, longueur: 100, tete: 0,
      moyenne: 0.3, encreActive: false, voile: 0, sain: true };
    const passe = (p, c, u) => C.passe(P[p], c, u);
    const nettoyer = (c) => { for (const x of c._type === 'double' ? [c.lire, c.ecrire] : [c]) { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } };

    /* départ : eau immobile, presque uniforme, avec de minuscules écarts tirés de la graine */
    S.neuf = function (graine, T, suite) {   // suite : un état va être installé juste après, il retendra les filets
      S.dernier = null;
      const r = IL.noyau.alea(graine || 7), d = new Float32Array(W * Ht * 4);
      for (let i = 3; i < d.length; i += 4) d[i] = (T != null ? T : 0.22) + (r() - 0.5) * 0.02;
      C.envoyer(Q.lire, d); C.envoyer(Q.ecrire, d); nettoyer(Pr); nettoyer(Fa); if (E) nettoyer(E); S.encreActive = false; S.temps = 0; S.tour = 0; S.elan = 4; S.moyenne = T != null ? T : 0.22;
      semer(graine || 7); if (!suite) S.retendre();
    };
    function semer(graine) {
      const r = IL.noyau.alea(graine), d = new Float32Array(cote * cote * 4);
      for (let i = 0; i < cote * cote; i++) { const a = r() * 6.2831853, q = Math.sqrt(r()) * 0.985; d[i * 4] = Math.cos(a) * q; d[i * 4 + 1] = Math.sin(a) * q; d[i * 4 + 2] = r() * S.haut; d[i * 4 + 3] = r(); }
      C.envoyer(X.lire, d);
    }
    S.semer = semer;
    const sources4 = () => { const src = new Float32Array(16); S.sources.slice(0, 4).forEach((s, j) => src.set(s, j * 4)); for (let j = S.sources.length; j < 4; j++) src[j * 4 + 2] = 1; return src; };
    function filer(src) { gl.useProgram(P.filets.p); gl.uniform4fv(P.filets.u.uS, src); passe('filets', Fi, { uX: Fi.lire, uV: Q.lire, uDt: S.pas, uTete: S.tete, uM: NL, uNs: Math.max(1, Math.min(4, S.sources.length)) }); }
    /* les filets n'agissent pas sur l'eau : après une reprise, on les retend dans le courant présent */
    S.retendre = function () { const d = new Float32Array(NL * NB * 4); for (let i = 3; i < d.length; i += 4) d[i] = 90; C.envoyer(Fi.lire, d); const src = sources4(); for (let i = 0; i < NL * 2; i++) { if (i % 2 === 0) S.tete = (S.tete + 1) % NL; filer(src); } };

    function projeter() { passe('div', Pr, { uF: Fa.lire, uP: Pr.lire }); for (let j = 0, w = 1, it = S.elan > 0 ? 44 : S.it; j < it; j++) { passe('jacobi', Pr, { uP: Pr.lire, uW: w }); w = j ? 4 / (4 - RHO2 * w) : 2 / (2 - RHO2); }
      // deux passes amorties : elles éteignent le damier que Tchebychev laisse passer (sans elles, la reprise d'un pas à l'autre peut l'amplifier)
      passe('jacobi', Pr, { uP: Pr.lire, uW: -0.7 }); passe('jacobi', Pr, { uP: Pr.lire, uW: -0.7 });
      passe('grad', Fa, { uF: Fa.lire, uP: Pr.lire }); if (S.elan > 0) S.elan--; }
    S.avancer = function (k) {
      S.dernier = null;
      const L = S.loi;
      for (let i = 0; i < (k || 1); i++) {
        const src = sources4();
        C.passe(P.aller, T1, { uQ: Q.lire, uV: Q.lire, uDt: S.pas });
        gl.useProgram(P.pas.p); gl.uniform4fv(P.pas.u.uS, src);
        C.passe(P.pas, T2, { uQ: Q.lire, uA: T1, uDt: S.pas, uNu: L.nu, uKa: L.ka, uB: L.b * 1, uTm: S.moyenne, uAir: L.air, uKs: L.froid * 0.03 / S.h, uPi: L.puissance, uF: S.glace || [0, 0, 1, 0], uT: S.temps });
        passe('faces', Fa, { uQ: Q.lire, uN: T2, uF: Fa.lire, uIni: 0 });
        projeter();
        passe('centre', Q, { uF: Fa.lire, uN: T2 });
        if (S.voile > 0 && !S.encreActive) { if (!E) { E = C.double(W, Ht, f4); nettoyer(E); } S.encreActive = true; }
        if (S.encreActive) {
          gl.useProgram(P.encre.p); gl.uniform4fv(P.encre.u.uS, src);
          const g = S.goutte; S.goutte = null;
          C.passe(P.aller, T1, { uQ: E.lire, uV: Q.lire, uDt: S.pas });
          C.passe(P.encre, E, { uQ: E.lire, uA: T1, uV: Q.lire, uDt: S.pas, uPerte: 1 - S.pas / 10, uEm: S.voile, uG: g ? g.g : [0, 0, 0, 0], uC: g ? g.c : [0, 0, 0, 0] });
        }
        passe('grains', X, { uX: X.lire, uV: Q.lire, uDt: S.pas, uVie: S.vie, uT: S.temps });
        if (S.tour % 2 === 0) S.tete = (S.tete + 1) % NL; filer(src);
        passe('flotte', F, { uX: F.lire, uV: Q.lire, uDt: S.pas, uR: S.rayonEtoile });
        S.temps += S.pas; S.tour++;
      }
      if (S.tour - (lect.tour != null && lect.tour <= S.tour ? lect.tour : -99) >= 4) { lect.tour = S.tour; sonder(); }   // relire la carte la fait attendre : quatre fois moins souvent suffit
    };

    /* encre : x, z, y dans le bassin (rayons) ; couleur = absorbance rouge, vert, bleu ; a = nacre */
    S.encrer = function (x, z, y, rayon, couleur) {
      if (!E) { E = C.double(W, Ht, f4); nettoyer(E); }
      S.encreActive = true; S.goutte = { g: [x / S.h + (n - 1) / 2, z / S.h + (n - 1) / 2, y / S.h - 0.5, rayon / S.h], c: couleur };
    };
    S.effacerEncre = function () { if (E) nettoyer(E); S.encreActive = false; };

    /* étoiles : la vérité est sur la carte graphique, une copie revient sans attendre (tampon de lecture) */
    function poserEtoiles(l) { const d = new Float32Array(32); l.slice(0, 8).forEach((e, i) => d.set([e.x, e.z, e.a || 0, 1], i * 4)); C.envoyer(F.lire, d); S.etoiles = l.slice(0, 8).map((e) => ({ x: e.x, z: e.z, a: e.a || 0 })); lect.perimer = true; }
    S.poserEtoiles = poserEtoiles;
    /* relevés paresseux : étoiles, puis température et vitesse à la sonde, puis moyenne ; jamais d'attente du processeur */
    const lect = { pbo: gl.createBuffer(), sync: null, perimer: false, quoi: false };
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, lect.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, 8 * 16 + W * 16, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    let ligne = 0;
    const cumul = new Float32Array(Ht), poids = new Float32Array(Ht);
    function sonder() {
      if (lect.sync) {
        const s = gl.clientWaitSync(lect.sync, 0, 0);
        if (s === gl.TIMEOUT_EXPIRED) { if (performance.now() - lect.quand > 3000) { gl.deleteSync(lect.sync); lect.sync = null; lect.perimer = false; } return; }   // clôture jamais signalée : on abandonne ce relevé
        gl.deleteSync(lect.sync); lect.sync = null;
        const d = new Float32Array(32 + W * 4), etoiles = lect.quoi; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, lect.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        if (etoiles && !lect.perimer) S.etoiles = S.etoiles.map((e, i) => (d[i * 4 + 3] > 0.5 ? { x: d[i * 4], z: d[i * 4 + 1], a: d[i * 4 + 2] } : e));
        if (etoiles) lect.perimer = false; else {
        // température moyenne : une ligne de l'atlas par relevé, moyenne glissante
        let t = 0, m = 0; const j = lect.ligne % n;
        for (let i = 0; i < W; i++) { const x = (i % n) - (n - 1) / 2, y = j - (n - 1) / 2; if (x * x + y * y <= (n / 2 - 2) ** 2) { const v = d[32 + i * 4 + 3]; if (isFinite(v)) { t += v; m++; } else S.sain = false; } }
        cumul[lect.ligne] = t; poids[lect.ligne] = m;
        let a = 0, b = 0; for (let i = 0; i < Ht; i++) { a += cumul[i]; b += poids[i]; }
        if (b > 200) S.moyenne = a / b; }
      }
      ligne = (ligne + 37) % (n * Math.floor(nz / G.tx));
      lect.ligne = ligne;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, lect.pbo);
      lect.quoi = !lect.quoi; // une fois les étoiles, une fois une ligne de températures
      if (lect.quoi) { gl.bindFramebuffer(gl.FRAMEBUFFER, F.lire.f); gl.readPixels(0, 0, 8, 1, gl.RGBA, gl.FLOAT, 0); }
      else { gl.bindFramebuffer(gl.FRAMEBUFFER, Q.lire.f); gl.readPixels(0, ligne, W, 1, gl.RGBA, gl.FLOAT, 128); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      lect.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); lect.quand = performance.now(); gl.flush();
    }

    /* lecture complète (essais, sauvegarde) : Float32Array W×Ht×4 */
    S.lire = () => C.lire(Q); S.lirePression = () => C.lire(Pr);
    S.lireSonde = function (x, z, y) {
      const i = Math.round(x / S.h + (n - 1) / 2), j = Math.round(z / S.h + (n - 1) / 2), k = Math.max(0, Math.min(nz - 1, Math.round(y / S.h - 0.5)));
      const v = C.lire(Q, i + (k % G.tx) * n, j + Math.floor(k / G.tx) * n, 1, 1); return { vx: v[0], vz: v[1], vy: v[2], T: v[3] };
    };
    /* nombres sans dimension, conventions : hauteur d'eau, contraste entre le fond chaud et la surface */
    S.nombres = () => ({ Ra: S.loi.b * 1 * Math.pow(S.haut, 3) / (S.loi.nu * S.loi.ka), Pr: S.loi.nu / S.loi.ka });
    /* état compact (moins de 1 Mo) : température et vitesses aux faces sur 8 bits, cellules du bassin seulement.
       Pour que la reprise soit EXACTE, le calcul en cours adopte lui-même ces valeurs arrondies au moment de la sauvegarde. */
    const dedans = (m) => { const hm = 2 / (m - 4), t = new Uint8Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = (i - (m - 1) / 2) * hm, y = (j - (m - 1) / 2) * hm; t[j * m + i] = x * x + y * y > (1 + 1.2 * hm) ** 2 ? 0 : 1; } return t; };
    const adr = (i, j, k) => ((Math.floor(k / G.tx) * n + j) * W + (k % G.tx) * n + i) * 4;
    function ranger(q, c, a, b) { const D = dedans(n), o8 = []; for (let k = 0; k < nz; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (D[j * n + i]) o8.push(Math.max(0, Math.min(255, Math.round((q[adr(i, j, k) + c] - a) / (b - a) * 255)))); return { n, nz, a, b, v: IL.noyau.coder(Uint8Array.from(o8)).b64 }; }
    /* installe un champ rangé : même grille et vitesses aux faces → exact ; sinon interpolé */
    function installer(d) {
      const pret = d.champ && d.champ.n === n && d.champ.nz === nz ? d.champ : IL.champ(n, nz, G.h, G.tx, G.ty, d), q = pret.q, exact = pret.exact;
      C.envoyer(T1, q); nettoyer(Pr);
      if (exact) { passe('copie', Fa, { uQ: T1 }); passe('centre', Q, { uF: Fa.lire, uN: T1 }); }
      else { passe('copie', Q, { uQ: T1 }); passe('faces', Fa, { uQ: Q.lire, uN: Q.lire, uF: Fa.lire, uIni: 1 }); }
      S.elan = 4;   // la pression repart de zéro : les quatre premiers pas l'établissent avec plus d'itérations, toujours les mêmes
      cumul.fill(0); poids.fill(0); if (lect.sync) { gl.deleteSync(lect.sync); lect.sync = null; }
    }
    S.etat = function () {
      if (S.dernier && S.dernier.tour === S.tour) return Object.assign({}, S.dernier, { etoiles: lireEtoiles(), sources: S.sources.map((s) => s.slice()), loi: Object.assign({}, S.loi), voile: S.voile, moyenne: S.moyenne });
      const q = S.lire(), fa = C.lire(Fa), v = [0, 0, 0]; for (let i = 0; i < fa.length; i += 4) for (let c = 0; c < 3; c++) v[c] = Math.max(v[c], Math.abs(fa[i + c]));
      const m = v.map((x) => Math.ceil(Math.max(1e-3, x) * 32) / 32), haut = (x) => x * 128 / 127, e = { n, nz, faces: true, T: ranger(q, 3, 0, 1.2), vx: ranger(fa, 0, -m[0], haut(m[0])), vz: ranger(fa, 1, -m[1], haut(m[1])), vy: ranger(fa, 2, -m[2], haut(m[2])), temps: S.temps, tour: S.tour, moyenne: S.moyenne, loi: Object.assign({}, S.loi), sources: S.sources.map((s) => s.slice()), etoiles: lireEtoiles(), voile: S.voile };
      installer(e); S.dernier = e; return e;
    };
    /* la même sauvegarde sans faire attendre la carte (relevé dans un tampon, lu quand la clôture est passée) : la mer ne s'arrête pas pour elle */
    let releve = null;
    S.etatBientot = function () {
      if (releve) return releve; const t = [Q.lire, Fa.lire], o = W * Ht * 16, b = gl.createBuffer(), copie = { temps: S.temps, tour: S.tour, moyenne: S.moyenne, loi: Object.assign({}, S.loi), sources: S.sources.map((s) => s.slice()), etoiles: S.etoiles.map((x) => Object.assign({}, x)), voile: S.voile };
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, o * 2, gl.STREAM_READ);
      t.forEach((x, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.readPixels(0, 0, W, Ht, gl.RGBA, gl.FLOAT, i * o); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const cloture = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(), pause = (ms) => new Promise((ok) => setTimeout(ok, ms)); gl.flush();
      releve = (async () => {
        for (;;) { await pause(20); if (gl.isContextLost() || performance.now() - t0 > 6000) return null; if (gl.getSyncParameter(cloture, gl.SYNC_STATUS) === gl.SIGNALED) break; }
        const lireUn = (i) => { const d = new Float32Array(W * Ht * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, i * o, d); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return d; };
        const q = lireUn(0); await pause(8); const fa = lireUn(1); await pause(8); const v = [0, 0, 0]; for (let i = 0; i < fa.length; i += 4) for (let c = 0; c < 3; c++) { const x = Math.abs(fa[i + c]); if (!(x < 1e6)) return null; if (x > v[c]) v[c] = x; }
        const m = v.map((x) => Math.ceil(Math.max(1e-3, x) * 32) / 32), haut = (x) => x * 128 / 127, r = {}; for (const [nom, d, c, a, z] of [['T', q, 3, 0, 1.2], ['vx', fa, 0, -m[0], haut(m[0])], ['vz', fa, 1, -m[1], haut(m[1])], ['vy', fa, 2, -m[2], haut(m[2])]]) { await pause(8); r[nom] = ranger(d, c, a, z); }
        return Object.assign({ n, nz, faces: true }, r, copie);
      })().catch((x) => { console.warn(x); return null; }).then((e) => { releve = null; if (!gl.isContextLost()) { gl.deleteSync(cloture); gl.deleteBuffer(b); } return e; });
      return releve;
    };
    function lireEtoiles() { const d = C.lire(F); return S.etoiles.map((e, i) => ({ x: d[i * 4], z: d[i * 4 + 1], a: d[i * 4 + 2] })); }
    S.restaurer = function (e) {
      if (e.loi) Object.assign(S.loi, e.loi); if (e.sources) S.sources = e.sources.map((s) => s.slice()); if (e.voile != null) S.voile = e.voile; if (e.moyenne != null) S.moyenne = e.moyenne;
      if (e.temps != null) { S.temps = e.temps; S.tour = e.tour != null ? e.tour : Math.round(e.temps / S.pas); }
      if (e.T) { installer(e); S.dernier = e.faces && e.n === n && e.nz === nz ? e : null; if (E) nettoyer(E); S.encreActive = false; S.retendre(); }
      if (e.etoiles) poserEtoiles(e.etoiles);
    };
    Object.defineProperties(S, { champ: { get: () => Q.lire }, grains: { get: () => X.lire }, flotteurs: { get: () => F.lire }, filets: { get: () => Fi.lire }, encre: { get: () => (S.encreActive && E ? E.lire : null) } });
    S.detruire = function () { for (const k in P) C.liberer(P[k]); [Q, T1, T2, Fa, Pr, E, X, F, Fi].forEach((x) => x && C.liberer(x)); gl.deleteBuffer(lect.pbo); if (lect.sync) gl.deleteSync(lect.sync); };
    if (!o.sansDepart) S.neuf(o.graine || 7);   // sansDepart : celui qui crée pose aussitôt son propre départ
    return S;
  }
  function programmes(G) { return Object.keys(FS).map((k) => [null, T0 + G.glsl + FS[k], 'convection ' + k, k]); }
  IL.convection = { creer, commun, programmes, TAILLES, DEFAUT };
})(window.IL);

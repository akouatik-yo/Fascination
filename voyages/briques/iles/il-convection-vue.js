/* Les Îles de la casserole · l'image de la casserole (nuanceurs) : un bassin de verre sur une dalle de lave tiède, au bord de la mer, en fin d'après-midi.
   Le mouvement de l'eau est celui de il-convection.js (trois dimensions). Ici, on le regarde :
   - tracé de rayons exact dans deux cylindres de verre et l'eau (Snell, Fresnel, réflexion totale) ;
   - strioscopie : l'eau chaude dévie la lumière ; la déviation est le gradient de ∫T ds le long du rayon, amplifiée ;
   - lumière portée : une nappe de rayons du Soleil traverse le bassin et se resserre sur la table (caustiques par
     rapport d'aires, d'après l'idée d'Evan Wallace, « Rendering realtime caustics », 2016), donc les mêmes panaches ;
   - nacre : des lamelles s'alignent sur le cisaillement calculé (fluides rhéoscopiques, Savaş 1985). */
(function (IL) {
  'use strict';

  /* géométrie, en rayons du bassin */
  const Y0 = 0.17, YB = 0.21, YT = 1.17, RO = 1.05, RP = 1.46;   // RP : rayon de la plaque électrique
  const SOLEIL = (() => { const e = 0.42, a = -0.20; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; })();
  const LARG = [-2.6, -1.7, 6.4, 6.4];            // carré de table où tombe la lumière : x0, z0, largeur, longueur

  /* indices du REGARD : adoucis (vrais : 1,47 et 1,333), pour une eau qui se lit d'un coup d'œil ; la lumière du Soleil garde les vrais */
  const NV = 1.16, NE = 1.10;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const f = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : s + '.'; };
  const v3 = (v) => 'vec3(' + v.map(f).join(',') + ')';

  /* le ciel, la mer et le Soleil bas : cuits une fois, avec leurs versions floues */
  const CIEL = () => HEAD + VGL_BRUIT() + `in vec2 vUv; out vec4 o; const vec3 SOL = ${v3(SOLEIL)};
vec3 ciel(vec3 d){ float e = max(d.y, 0.), c = max(dot(d, SOL), 0.); float az = max(dot(normalize(d.xz + 1e-5), normalize(SOL.xz)), 0.);
  vec3 bas = mix(vec3(.40, .20, .17), vec3(1.20, .42, .085), pow(az, 5.)), haut = mix(vec3(.030, .072, .19), vec3(.070, .125, .27), az * az);
  vec3 s = mix(bas, haut, 1. - exp(-e * 7.5)); s += vec3(1.3, .52, .13) * pow(c, 12.) * .40 + vec3(2.6, 1.25, .42) * pow(c, 110.) + vec3(70., 46., 24.) * smoothstep(.99930, .99965, c) + vec3(9., 5.6, 2.8) * pow(c, 900.);
  // nuages étirés, éclairés par-dessous
  if (d.y > .015){ vec2 p = d.xz / (d.y + .09); float n = fbm(p * vec2(.55, 1.25) + 3.7), m = fbm(p * vec2(1.4, 3.1) + 11.); float w = smoothstep(.50, .78, n * .72 + m * .36) * smoothstep(.015, .12, d.y);
    s = mix(s, mix(vec3(.33, .19, .20), vec3(2.6, 1.25, .50), pow(c, 5.) * .8 + .12) * (1.12 - .5 * m), w * .62); }
  return s; }
float ile(float a, float c, float l, float h){ float x = (a - c) / l; float y = max(0., 1. - abs(x)); y = pow(y, 1.35) * h; return y * (1. + .20 * (fbm3(vec2(a * 46., c)) - .5)); }
void main(){ float a = (vUv.x - .5) * 6.2831853, e = (vUv.y - .5) * 3.14159265; vec3 d = vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e)); vec3 c;
  if (e > 0.) { c = ciel(d);
    float r1 = ile(a, .035, .17, .060), r2 = ile(a, .30, .20, .040), r3 = ile(a, -.62, .30, .06), r4 = ile(a, .115, .07, .020);
    vec3 br = ciel(normalize(vec3(d.x, .02, d.z))) * vec3(.34, .33, .42);
    c = mix(c, br * 1.5, (1. - smoothstep(-.0075, .0075, e - r3))); c = mix(c, br * 1.3, (1. - smoothstep(-.0075, .0075, e - r4))); c = mix(c, br * 1.05, (1. - smoothstep(-.0075, .0075, e - r2))); c = mix(c, br * .72, (1. - smoothstep(-.0075, .0075, e - r1)));
    // la fumée de l'île, au loin
    float ft = (e - .054) / .17, fx = a - .035 - .04 * ft - .05 * ft * ft; float w = exp(-pow(abs(fx / (.007 + .042 * max(ft, 0.))), 2.)) * smoothstep(0., .06, ft) * (1. - smoothstep(.15, 1., ft)); w *= .55 + .9 * fbm(vec2(fx * 22., ft * 7. - fx * 9.));
    c = mix(c, mix(vec3(1.7, .72, .30), vec3(.55, .32, .28), ft), clamp(w * .62, 0., .8));
  } else {
    float p = -e; vec3 r = normalize(vec3(d.x, p * 1.0 + .05, d.z)); c = ciel(r) * mix(.50, .05, smoothstep(0., .35, p)) + vec3(.004, .022, .030);
    float cs = max(dot(normalize(d.xz), normalize(SOL.xz)), 0.); float n = vbruit(vec2(a * 110., e * 620.)) * vbruit(vec2(a * 45., e * 260.));
    c += vec3(5.0, 2.1, .60) * (.6 * pow(cs, 300.) + .10 * pow(cs, 40.)) * (.2 + 2.6 * smoothstep(.20, .62, n)) * exp(-p * 5.);
    c = mix(c, ciel(normalize(vec3(d.x, .015, d.z))) * .9, exp(-p * 75.)); }
  o = vec4(c, 1.); }`;
  function VGL_BRUIT() { return window.VGL ? window.VGL.GLSL.bruit : ''; }

  /* la dalle de basalte : r relief, g fissures, b grain */
  const DALLE = () => HEAD + VGL_BRUIT() + `in vec2 vUv; out vec4 o;
vec2 hh(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float fissure(vec2 x){ vec2 n = floor(x), q = fract(x), mg, mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = vec2(i, j), r = g + hh(n + g) - q; float d = dot(r, r); if (d < md){ md = d; mr = r; mg = g; } }
  md = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){ vec2 g = mg + vec2(i, j), r = g + hh(n + g) - q; if (dot(mr - r, mr - r) > .0001) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return md; }
void main(){ vec2 p = (vUv - .5) * 3.; vec2 w = p + .09 * (vec2(fbm(p * 5.), fbm(p * 5. + 9.)) - .5);
  float a = fissure(w * 3.6), b = fissure(w * 9.5 + 4.);
  float g = max((1. - smoothstep(0., .055, a)), .55 * (1. - smoothstep(0., .05, b))); float h = fbm(p * 6.) * .45 + fbm(p * 19. + 3.) * .35 + fbm(p * 70.) * .20;
  vec2 cb = p * 46., ib = floor(cb), fb = fract(cb) - .5; vec2 hb = hh(ib); float bulles = (1. - smoothstep(.06 + .22 * hb.x * hb.x, .12 + .26 * hb.x * hb.x, length(fb - (hb - .5) * .4))) * step(.55, hb.y) * .30; o = vec4(h - bulles, g, vbruit(p * 210.), (1. - smoothstep(0., .22, a))); }`;

  /* optique commune : cylindres coaxiaux, plan d'eau, fond */
  const OPT = (ys, nv, ne) => `
const float Y0 = ${f(Y0)}, YB = ${f(YB)}, YT = ${f(YT)}, YS = ${f(ys)}, RO = ${f(RO)}, RI = 1.; const vec3 SOL = ${v3(SOLEIL)};
int milieu(vec3 p){ float r = dot(p.xz, p.xz); if (r > RO * RO || p.y < Y0 || p.y > YT) return 0; if (r < RI * RI && p.y > YB) return p.y < YS ? 2 : 0; return 1; }
float indice(int m){ return m == 0 ? 1. : m == 1 ? ${f(nv || 1.47)} : ${f(ne || 1.333)}; }
void cyl(vec3 p, vec3 d, float R, float y0, float y1, int q, inout float t, inout vec3 n, inout int quoi){
  float a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), c = dot(p.xz, p.xz) - R * R, s = b * b - a * c; if (s <= 0. || a < 1e-9) return; s = sqrt(s);
  for (int i = 0; i < 2; i++){ float u = (i == 0 ? -b - s : -b + s) / a; if (u > 2e-4 && u < t){ float y = p.y + d.y * u; if (y > y0 && y < y1){ t = u; n = vec3((p.xz + d.xz * u) / R, 0.).xzy; quoi = q; return; } } } }
void plan(vec3 p, vec3 d, float y, float r0, float r1, int q, inout float t, inout vec3 n, inout int quoi){
  if (abs(d.y) < 1e-6) return; float u = (y - p.y) / d.y; if (u > 2e-4 && u < t){ vec2 x = p.xz + d.xz * u; float r = dot(x, x); if (r >= r0 * r0 && r <= r1 * r1){ t = u; n = vec3(0., 1., 0.); quoi = q; } } }
// 1 verre dehors, 2 verre dedans, 3 bord, 4 surface de l'eau, 5 fond de l'eau, 6 dalle
int suivante(vec3 p, vec3 d, out float t, out vec3 n){ t = 1e9; int q = 0; n = vec3(0.);
  cyl(p, d, RO, Y0, YT + .0005, 1, t, n, q); cyl(p, d, RI, YB, YT, 2, t, n, q); plan(p, d, YT, RI - .004, RO + .001, 3, t, n, q); plan(p, d, YS, 0., RI, 4, t, n, q); plan(p, d, YB, 0., RI, 5, t, n, q); plan(p, d, Y0, 0., RO, 6, t, n, q); return q; }
float fresnel(float c, float n1, float n2){ float s = n1 / n2 * sqrt(max(0., 1. - c * c)); if (s >= 1.) return 1.; float k = sqrt(1. - s * s); float a = (n1 * c - n2 * k) / (n1 * c + n2 * k), b = (n1 * k - n2 * c) / (n1 * k + n2 * c); return .5 * (a * a + b * b); }
vec3 grille(vec3 p){ return vec3(p.xz / H + MI, (p.y - YB) / H - .5); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

  /* ce que l'eau renvoie, en chaque cellule : lamelles alignées sur le cisaillement. r : éclat du Soleil, g : éclat du ciel, b : teinte, a : T */
  const OPTIQUE = (G, ys) => HEAD + G + OPT(ys) + `uniform sampler2D uQ; uniform vec3 uOeil; out vec4 o;
vec3 V(ivec3 c){ return dehors(c) ? vec3(0.) : texelFetch(uQ, A(c), 0).xzy; }
void main(){ ivec3 c = cellule(gl_FragCoord.xy); if (c.z >= NZ){ o = vec4(0.); return; } vec4 q = texelFetch(uQ, A(c), 0);
  if (dehors(c)){ vec2 d = normalize(vec2(c.xy) - MI); vec3 g = vec3(MI + d * (RC - .8), float(c.z)); o = vec4(0., 0., 0., tri(uQ, g).w); return; }
  ivec3 h = ivec3(c.xy, min(c.z + 1, NZ - 1)), b = c - ivec3(0, 0, 1);
  vec3 dx = V(c + ivec3(1,0,0)) - V(c - ivec3(1,0,0)), dz = V(c + ivec3(0,1,0)) - V(c - ivec3(0,1,0)), dy = V(h) - V(b);
  mat3 M = mat3(dot(dx,dx), dot(dx,dy), dot(dx,dz), dot(dy,dx), dot(dy,dy), dot(dy,dz), dot(dz,dx), dot(dz,dy), dot(dz,dz));
  float tr = M[0][0] + M[1][1] + M[2][2], g = sqrt(tr) / (2. * H); vec3 n = vec3(.57, .6, .55); M /= max(tr, 1e-9);
  for (int i = 0; i < 6; i++) n = normalize(M * n + 1e-5);
  vec3 p = vec3((float(c.x) - MI) * H, YB + (float(c.z) + .5) * H, (float(c.y) - MI) * H), v = normalize(uOeil - p);
  float al = smoothstep(.10, 1.6, g);
  float s = abs(dot(n, normalize(SOL + v))), k = abs(dot(n, normalize(vec3(-.25, .85, .45) + v)));
  o = vec4(al * pow(s, 10.), al * pow(k, 7.), abs(dot(n, v)), q.w); }`;

  /* la boucle des milieux ; MARCHE(p, d, t) est appelée dans l'eau */
  const VOLUME = (G, ys) => HEAD + G + OPT(ys, NV, NE) + `in vec2 vUv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform sampler2D uO, uE, uQ; uniform vec3 uOeil, uD, uX, uY; uniform vec2 uTan; uniform float uDec, uNacre, uTm, uEncre; uniform int uPas;
vec3 nacre(float h){ return .5 + .5 * cos(6.2831853 * (h * .9 + vec3(.0, .22, .40))); }
void main(){ vec2 q = vUv * 2. - 1.; vec3 d = normalize(uD + uX * q.x * uTan.x + uY * (q.y - uDec) * uTan.y), p = uOeil;
  o0 = vec4(0.); o1 = vec4(1.); int m = 0, eaux = 0; float tau = 0.; vec3 T = vec3(1.), L = vec3(0.); const float bruit = .5; float grain = ign(gl_FragCoord.xy); bool vu = false;
  for (int i = 0; i < 9; i++){ float t; vec3 n; int w = suivante(p, d, t, n); if (w == 0) break; vu = true;
    if (m == 2){ int N1 = eaux == 0 ? uPas : uPas / 2; float ds = t / float(N1); vec3 g0 = grille(p), dg = grille(p + d * t) - g0;
      for (int j = 0; j < N1; j++){ vec3 g = g0 + dg * (float(j) + bruit) / float(N1); tau += (tri(uQ, g).w - uTm) * ds; if (uNacre + uEncre < .001) continue; vec4 s = uNacre > .001 ? tri(uO, g) : vec4(0.);
        vec3 c = nacre(s.b); float dens = uNacre * ds;
        if (uEncre > .5){ vec4 e = max(tri(uE, g0 + dg * (float(j) + grain) / float(N1)), 0.); T *= exp(-e.rgb * ds * 5.); float w = e.a * smoothstep(.0, .42, e.a) * ds * 7.; vec3 pe = nacre(e.a * .55 + s.b * .55 + .08); L += T * w * .62 * (vec3(4.6, 2.6, 1.25) * (.30 + 1.5 * s.r) * mix(vec3(1.), pe * 1.7, .38) + vec3(.55, .62, .85) * (.35 + 1.3 * s.g) * pe * 1.5); T *= exp(-w * vec3(1.0, 1.2, 1.4)); }
        L += T * dens * (s.r * vec3(5.4, 3.5, 1.9) * mix(vec3(1.), c * 1.7, .45) + s.g * vec3(.55, .62, .78) * mix(vec3(1.), c * 1.6, .6)); T *= exp(-dens * .22); }
      eaux++; if (eaux > 1) { break; } }
    p += d * t; if (w == 6) break; int m2 = milieu(p + d * 2e-3); if (m2 == m){ p += d * 1e-3; continue; }
    vec3 nn = dot(n, d) > 0. ? -n : n; vec3 r = refract(d, nn, indice(m) / indice(m2)); if (dot(r, r) < .5) d = reflect(d, nn); else { d = r; m = m2; } }
  o0 = vec4(L, tau); o1 = vec4(T, 1.); }`;

  /* nappe de rayons du Soleil : où elle tombe (dalle ou table), et ce qu'il en reste */
  const RAYONS = (G, ys) => HEAD + G + OPT(ys) + `in vec2 vUv; out vec4 o; uniform sampler2D uO; uniform float uDev, uTm; uniform vec4 uEt[8]; uniform float uRe; uniform vec4 uCadre;
bool etoile(vec2 x){ for (int i = 0; i < 8; i++){ if (uEt[i].w < .5) continue; vec2 d = x - uEt[i].xy; float l = length(d); if (l > uRe) continue; float a = atan(d.y, d.x) + uEt[i].z; a = abs(mod(a + .6283185, 1.2566371) - .6283185); vec2 q = l * vec2(cos(a), sin(a)); if (q.x + q.y * 1.80 < uRe) return true; } return false; }
void main(){ vec3 d = -SOL, u = normalize(cross(vec3(0., 1., 0.), SOL)), v = cross(SOL, u); vec3 p = vec3(0., YB, 0.) + u * mix(uCadre.x, uCadre.y, vUv.x) + v * mix(uCadre.z, uCadre.w, vUv.y) + SOL * 4.;
  int m = 0, eau = 0; float I = 1.; bool ok = false; vec3 dev = vec3(0.);
  for (int i = 0; i < 9; i++){ float t; vec3 n; int w = suivante(p, d, t, n); if (w == 0) break;
    if (m == 2){ eau++; ok = true; vec3 g0 = grille(p), dg = grille(p + d * t) - g0; vec3 a = normalize(cross(d, vec3(0., 1., 0.))), b = cross(a, d); float ds = t / 10., e = .045;
      for (int j = 0; j < 10; j++){ vec3 x = p + d * t * (float(j) + .5) / 10.; float s0 = tri(uO, grille(x)).a; dev += (a * (tri(uO, grille(x + a * e)).w - s0) + b * (tri(uO, grille(x + b * e)).a - s0)) / e * ds; } I *= exp(-t * .08); }
    p += d * t; if (w == 4 && etoile(p.xz)){ I = 0.; } if (w == 6) break; int m2 = milieu(p + d * 2e-3); if (m2 == m){ p += d * 1e-3; continue; }
    vec3 nn = dot(n, d) > 0. ? -n : n; float F = fresnel(abs(dot(d, nn)), indice(m), indice(m2)); vec3 r = refract(d, nn, indice(m) / indice(m2)); if (dot(r, r) < .5) d = reflect(d, nn); else { if (m == 2) r = normalize(r - dev * uDev); d = r; m = m2; I *= 1. - F; } }
  if (p.y > Y0 + .01 || length(p.xz) > RO + .02){ float s = (Y0 - p.y) / d.y; vec3 x = p + d * s; if (length(x.xz) > ${f(RP - 0.02)} || s < 0.) x = p + d * (-p.y / d.y); p = x; }
  else { p.xz -= dev.xz * uDev * .35; }
  if (!ok || d.y > -.02) I = 0.; o = vec4(p.xz, I, 1.); }`;
  const NAPPE_V = HEAD + `uniform sampler2D uR; uniform ivec2 uG; uniform vec4 uL, uCadre; out vec2 vA; out float vI;
void main(){ int q = gl_VertexID / 6, k = gl_VertexID % 6; ivec2 c = ivec2(q % (uG.x - 1), q / (uG.x - 1)) + ivec2(k == 1 || k == 3 || k == 4 ? 1 : 0, k == 2 || k == 4 || k == 5 ? 1 : 0);
  vec4 r = texelFetch(uR, c, 0); vec2 t = (vec2(c) + .5) / vec2(uG); vA = vec2(mix(uCadre.x, uCadre.y, t.x), mix(uCadre.z, uCadre.w, t.y)); vI = r.z; gl_Position = vec4((r.xy - uL.xy) / uL.zw * 2. - 1., 0., 1.); }`;
  const NAPPE_F = HEAD + `in vec2 vA; in float vI; out vec4 o; uniform float uAire; void main(){ vec2 a = dFdx(vA), b = dFdy(vA); o = vec4(min(abs(a.x * b.y - a.y * b.x) / uAire, 14.) * vI, 0., 0., 1.); }`;

  const FLOU = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uTx; void main(){ float s = 0.; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) s += texture(uT, vUv + vec2(i, j) * uTx * .8).r * exp(-float(i * i + j * j) * .42); o = vec4(s * .137, 0., 0., 1.); }`;
  /* image finale : décor, verre, eau */
  const DECOR = `
uniform sampler2D uCiel, uBois, uDalle, uLum, uNoyer; uniform vec4 uS[4], uEt[8]; uniform float uRe, uSen, uTemps, uDpx, uFroid;
vec3 ciel(vec3 d, float l){ return textureLod(uCiel, vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5), l).rgb; }
const float RP = ${f(RP)}; const vec3 LS = vec3(5.6, 3.25, 1.62), LC = vec3(.32, .37, .50);   // la fin du jour : le Soleil s'adoucit, la plaque devient la source chaude de l'image
const vec2 OMB = ${'vec2(' + f(-SOLEIL[0] / SOLEIL[1]) + ',' + f(-SOLEIL[2] / SOLEIL[1]) + ')'};
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, s = b - a; return length(q - s * clamp(dot(q, s) / dot(s, s), 0., 1.)); }
const vec3 MD = vec3(.9213, .1100, -.3730);   // direction du manche
float soleil(vec2 x, float y){   // part du Soleil direct, puis lumière concentrée par l'eau
  vec2 a = OMB * (Y0 - y), b = OMB * (YS - y), c = OMB * (YT - y); float l = max(0., dot(x, normalize(OMB)) - .6), mou = .02 + .05 * l;
  float eau = smoothstep(-mou, mou, seg(x, a, b) - RO), verre = smoothstep(-mou, mou, seg(x, b, c) - RO), bord = smoothstep(-mou, mou, abs(length(x - OMB * (YT - .035 - y)) - RO + .02) - .035);
  float s = min(eau, mix(.70, 1., verre)) * mix(1., mix(.45, 1., bord), eau);
  if (y < .1){ float d = seg(x, vec2(0.), OMB * Y0) - RP; s *= smoothstep(-.02 , .03, d); }
  vec3 h0 = MD * 1.05 + vec3(0., .97, 0.), h1 = MD * 1.5 + vec3(0., .99, 0.), h2 = MD * 2.8 + vec3(0., 1.02, 0.); 
  float dm = min(seg(x, h0.xz + OMB * (h0.y - y), h1.xz + OMB * (h1.y - y)) - .03, seg(x, h1.xz + OMB * (h1.y - y), h2.xz + OMB * (h2.y - y)) - .11); s *= smoothstep(-.05, .06, dm);
  vec2 u = (x - ${'vec2(' + f(LARG[0]) + ',' + f(LARG[1]) + ')'}) / ${'vec2(' + f(LARG[2]) + ',' + f(LARG[3]) + ')'}; float k = 0.; if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) k = textureLod(uLum, u, 0.).r;
  return s + k * .55; }   // l'eau concentre un peu la lumière, sans tache brûlante : ce n'est pas elle qui chauffe
vec3 braise(vec2 x){ float s = 0.; for (int i = 0; i < 4; i++){ vec2 e = x - uS[i].xy; s += uS[i].w * exp(-dot(e, e) / (uS[i].z * uS[i].z * 1.35)); } s = min(s, 1.25); return vec3(1., .20 + .16 * s, .035 + .06 * s * s) * s * s; }
// la plaque électrique : une résistance en spirale rougie, dans sa cuvette d'acier ; plus vive là où la source se tient
const float PAS = .150, TUBE = .054;
vec3 rouge(float t){ t = clamp(t, 0., 1.); return vec3(3.3, .30, .022) * t * t + vec3(3.0, 1.55, .26) * t * t * t * t * t; }
float force(){ return clamp(max(max(uS[0].w, uS[1].w), max(uS[2].w, uS[3].w)), 0., 1.3); }
float chaude(vec2 x){ float s = 0.; for (int i = 0; i < 4; i++){ vec2 e = x - uS[i].xy; s += uS[i].w * exp(-dot(e, e) / (uS[i].z * uS[i].z * 2.2 + .035)); } return clamp(.50 * force() + .46 * min(s, 1.2), 0., 1.); }
vec3 dalle(vec3 p, bool cote){ float r = length(p.xz); vec4 t = texture(uDalle, (cote ? vec2(atan(p.x, p.z) * RP, p.y * 3.) : p.xz * 1.7) / 3. + .5); float F = force();
  if (cote){ vec3 n = normalize(vec3(p.x, 0., p.z)); float bord = smoothstep(Y0 - .045, Y0 - .035, p.y), pied = smoothstep(0., .035, p.y);
    vec3 e = vec3(.030, .031, .034) * (.8 + .5 * t.r) * (LS * max(dot(n, SOL), 0.) + LC * (1.1 + .5 * n.z)) * pied + ciel(reflect(normalize(p - uOeil), n), 4.) * .05 * pied;
    vec3 ac = ciel(reflect(normalize(p - uOeil), normalize(n + vec3(0., .5, 0.))), 2.5) * vec3(.62, .64, .68) * .75 + rouge(.55 * F) * .05; vec3 c = mix(e, ac, bord);
    // le bouton et son voyant allumé
    vec2 q = vec2((atan(p.x, p.z) - .34) * RP, p.y - .068); float d = length(q); c = mix(c, vec3(.34, .35, .37) * (LC * 2.2 + LS * .10) * (.55 + 9. * max(q.y, 0.)), smoothstep(.050, .044, d)); c = mix(c, vec3(.02), smoothstep(.007, .003, abs(q.x - q.y * .25)) * step(d, .042) * step(0., q.y)); q.x -= .115; d = length(q); c += vec3(3.4, .20, .04) * (smoothstep(.014, .010, d) + .10 * exp(-d * 34.)) * step(.01, F); return c; }
  float oc = r < RO ? .35 : .45 + .55 * smoothstep(RO, RO + .22, r), so = max(SOL.y, 0.) * soleil(p.xz, Y0) * (r < RO ? .5 : 1.); vec2 er = p.xz / max(r, 1e-4); vec3 v = normalize(p - uOeil);
  if (r > RP - .055){ float x = (r - RP + .0275) / .0275; vec3 n = normalize(vec3(er.x * x * .9, 1., er.y * x * .9)); return ciel(reflect(v, n), 2.) * vec3(.62, .64, .68) * .8 * (.55 + .45 * oc) + vec3(.35) * LS * so * .12 + rouge(.8 * F) * .06; }
  float an = atan(p.z, p.x) / 6.2831853, u = (r - .03) / PAS - an, k = floor(u + .5), x = (u - k) * PAS / TUBE, tour = k + an; float dedans = smoothstep(.55, .62, tour) * smoothstep(8.95, 8.9, tour);
  float ch = chaude(p.xz); vec3 bas = vec3(.050, .047, .046) * (.55 + .9 * t.r) * (LS * so + LC * oc); bas += rouge(ch) * .055 * (.35 + 1.1 * exp(-pow(max(abs(x) - 1., 0.) * 2.2, 2.)));   // la cuvette renvoie la lueur
  if (abs(x) > 1. || dedans < .01) return bas;
  float hz = sqrt(max(0., 1. - x * x)); vec3 n = normalize(vec3(er.x * x, hz + .05, er.y * x)); float cr = .74 + .5 * t.r - .10 * step(.94, fract(tour * 41.)); vec3 c = vec3(.040, .037, .036) * (LS * max(dot(n, SOL), 0.) * (so > 0. ? soleil(p.xz, Y0) : 0.) + LC * oc) + ciel(reflect(v, n), 4.) * .04 * oc;
  c += rouge(ch * (.80 + .26 * hz) * mix(1., cr, .35)); return mix(bas, c, dedans * smoothstep(1., .90, abs(x))); }
vec3 table(vec3 p, vec3 d){ float rp = length(p.xz), loin = max(0., rp - 1.75); vec2 q = p.zx * vec2(.36, .36) + vec2(.1, .37); vec3 b = textureLod(uBois, q.yx, log2(max(1., 2.5 * uDpx * length(p - uOeil) / max(.12, -d.y) * .36 * 1024. * .6)) + min(loin * .8, 3.2)).rgb; b = pow(b, vec3(2.2)); b = mix(vec3(dot(b, vec3(.35, .5, .15))), b, .62) * vec3(.44, .36, .31);
  float s = soleil(p.xz, 0.), ao = 1. - .72 * exp(-max(0., rp - RP) * 5.5); ao *= 1. - .30 * exp(-max(0., seg(p.xz, vec2(0.), OMB * .8) - 1.0) * 1.8);
  vec3 c = b * (LS * SOL.y * s + LC * 1.15 * ao); { float dp = max(0., rp - RP); c += b * vec3(2.1, .40, .07) * force() * (.55 * exp(-dp * 2.6) * smoothstep(0., .10, dp) + .10 * exp(-dp * .8)); }   // la lueur de la plaque sur le bois
  vec3 r = reflect(d, normalize(vec3((b.r - .1) * .10, 1., 0.))); float F = .035 + .55 * pow(1. - max(0., -d.y), 5.); return c + min(ciel(r, 4.6), vec3(1.6, .9, .45)) * F * mix(.35, 1., min(s, 1.)) * ao * .8; }
float hb(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
vec3 perles(vec3 d){ if (d.y > -.004 || d.y < -.30) return vec3(0.); float a = atan(d.x, -d.z), cs = dot(normalize(d.xz), normalize(SOL.xz)); float I = pow(max(cs, 0.), 120.) + .10 * pow(max(cs, 0.), 14.); vec3 c = vec3(0.);
  for (int k = 0; k < 3; k++){ float R = k == 0 ? .0085 : k == 1 ? .012 : .0155; vec2 q = vec2(a, d.y) / (R * 2.2) + float(k) * vec2(3.7, 1.9), i = floor(q), h = q - i - .5; float s = hb(i + float(k) * 17.); vec2 j = (vec2(hb(i + 3.1), hb(i + 8.7)) - .5) * .08; float l = length(h - j) * 2.2; float disque = (1. - smoothstep(.90, 1., l)) * (.65 + .5 * smoothstep(.55, .95, l)); float sc = pow(.5 + .5 * sin(uTemps * (.5 + 1.7 * s) + s * 60.), 3.); c += vec3(3.0, 1.30, .40) * disque * sc * step(.62, s) * I; } return c * smoothstep(.004, .02, -d.y); }
float sdM(vec3 p, out float mat){ p.y -= .97; float x = dot(p, MD); vec3 q = p - MD * x; vec3 lat = normalize(cross(MD, vec3(0., 1., 0.))), up = cross(lat, MD); vec2 y = vec2(dot(q, lat), dot(q, up) - .055 * smoothstep(1.2, 2.6, x));
  float met = length(vec3(max(abs(x - 1.09) - .035, 0.), max(abs(y.x) - .095, 0.), max(abs(y.y) - .058, 0.))) - .016; if (uCoupe > .5) met = 9.; met = min(met, length(vec2(max(abs(x - 1.30) - .20, 0.), max(0., length(y / vec2(1.3, .8)) - .045))) - .018); met = min(met, length(vec2(max(abs(x - 1.50) - .03, 0.), max(0., length(y / vec2(1.25, .85)) - .088))) - .014);
  float r = mix(.076, .098, smoothstep(1.55, 2.5, x)) * (1. - .22 * smoothstep(2.62, 2.86, x)); vec2 co = vec2(abs(x - 2.18) - .62, (length(y / vec2(1.30, .80)) - r) * .8); float bois = length(max(co, 0.)) + min(max(co.x, co.y), 0.) - .018; bois = max(bois, .036 - length(vec2(x - 2.66, y.x))); mat = bois < met ? 1. : 0.; return min(met, bois); }
bool manche(vec3 o, vec3 d, float tmax, out vec3 c){ vec3 a = vec3(0., 1.00, 0.) + MD * 1.95; float b = dot(a - o, d); vec3 e = o + d * b - a; if (dot(e, e) > 1.35 || abs(dot(e, normalize(cross(MD, d)))) > .30) return false; float t = max(0., b - 1.3), m; for (int i = 0; i < 40; i++){ float s = sdM(o + d * t, m); if (s < .0012){ if (t > tmax) return false; vec3 p = o + d * t; float z; vec2 h = vec2(.0015, 0.); vec3 n = normalize(vec3(sdM(p + h.xyy, z) - s, sdM(p + h.yxy, z) - s, sdM(p + h.yyx, z) - s)); vec3 r = reflect(d, n); float F = .04 + .96 * pow(1. - max(0., -dot(n, d)), 5.);
      if (m > .5){ float x = dot(p - vec3(0., 1.03, 0.), MD); vec3 w = vec3(.020, .019, .020) + .10 * pow(texture(uNoyer, vec2(x * .55, atan(n.y, n.z) * .11)).rgb, vec3(2.2)); c = w * (LS * max(dot(n, SOL), 0.) + LC * 1.6 + vec3(.9, .22, .05) * max(0., -n.y) * smoothstep(2.4, 1.5, x)) + ciel(r, 2.2) * (F + .02) * .9; }
      else c = ciel(r, 1.5) * vec3(.66, .67, .70) * .85 + vec3(.03); return true; } t += s * .9; if (t > b + 1.5) break; } return false; }
vec3 decor(vec3 o, vec3 d, bool m){ vec3 c; float t = 1e9;
  if (d.y < -1e-4){ float ts = (Y0 - o.y) / d.y; vec2 x = o.xz + d.xz * ts; float tc = 1e9; bool haut = ts > 1e-3 && dot(x, x) < RP * RP;
    if (haut) { t = ts; c = dalle(o + d * ts, false); }
    else { float a = dot(d.xz, d.xz), b = dot(o.xz, d.xz), k = dot(o.xz, o.xz) - RP * RP, s = b * b - a * k; if (s > 0.){ float u = (-b - sqrt(s)) / a, y = o.y + d.y * u; if (u > 1e-3 && y < Y0 && y > 0.) { t = u; c = dalle(o + d * u, true); } }
      if (t > 1e8){ float u = -o.y / d.y; vec3 p = o + d * u; if (p.z > -4.2 && u > 0.){ t = u; c = table(p, d); float bd = smoothstep(-4.2, -4.12, p.z); c = mix(ciel(d, .9) + perles(d), c, bd); } else c = ciel(d, .9) + perles(d); } } }
  else c = ciel(d, .9);
  if (m){ vec3 h; if (manche(o, d, t, h)) c = h; } return c; }
vec3 laiton(vec3 p, vec3 d, vec3 n){ vec3 r = reflect(d, n); float k = 1.; vec3 c = (ciel(r, 1.6) + ciel(r + vec3(0., .25, 0.), 4.) * .5) * vec3(.66, .67, .70) * k * .8 + vec3(.03, .03, .032); return p.y < .4 ? c * .8 + rouge(.75 * force()) * .10 * max(0., .7 - n.y) : c; }
`;
  const THERMO = `
// palette de chaleur, conventionnelle : eau froide bleu nuit, eau tiède prune, eau chaude orange puis or
vec3 thermo(float t){ t = clamp(t, 0., 1.); vec3 a = vec3(.004, .012, .040), b = vec3(.010, .020, .062), c = vec3(.15, .022, .085), d = vec3(.90, .12, .022), e = vec3(1.9, .72, .10), g = vec3(2.6, 1.9, .95);
  return t < .2 ? mix(a, b, t / .2) : t < .4 ? mix(b, c, (t - .2) / .2) : t < .62 ? mix(c, d, (t - .4) / .22) : t < .82 ? mix(d, e, (t - .62) / .2) : mix(e, g, (t - .82) / .18); }
`;
  const FINALE = (G, ys) => HEAD + G + OPT(ys, NV, NE) + `in vec2 vUv; out vec4 o; uniform vec3 uOeil, uD, uX, uY; uniform vec2 uTan; uniform float uStrio, uDec, uDev, uCoupe, uPlan, uT0, uT1; uniform vec3 uNc; uniform sampler2D uV0, uV1, uQ; uniform vec2 uTxV;
` + DECOR + THERMO + `
void main(){ vec2 q = vUv * 2. - 1.; vec3 d = normalize(uD + uX * q.x * uTan.x + uY * (q.y - uDec) * uTan.y), p = uOeil; vec3 att = vec3(1.), add = vec3(0.); float t; vec3 n; int w = suivante(p, d, t, n);
  if (w == 0){ o = vec4(decor(p, d, true), 1.); return; }
  { vec3 h; if (manche(p, d, t, h)){ o = vec4(h, 1.); return; } }
  vec2 h4 = uTxV * .8; vec4 V = texture(uV0, vUv), W = texture(uV1, vUv);
  if (uCoupe > .5){ // coupe : la moitié avant du bassin est retirée ; le plan montre la température calculée
    float dn = dot(d, uNc), u = (uPlan - dot(p, uNc)) / dn; vec3 x = p + d * u; vec3 lat = normalize(vec3(uNc.z, 0., -uNc.x)); float l = dot(x, lat), lim = sqrt(max(0., 1. - uPlan * uPlan));
    vec3 c = decor(p, d, true);
    // le verre arrière, puis la tranche
    float a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), k = dot(p.xz, p.xz) - 1.02 * 1.02, s = b * b - a * k; vec3 verre = vec3(0.);
    if (s > 0.){ s = sqrt(s); for (int i = 0; i < 2; i++){ float v = (i == 0 ? -b - s : -b + s) / a; vec3 y = p + d * v; if (y.y > Y0 && y.y < YT && dot(y, uNc) < uPlan){ vec3 m = vec3(y.x, 0., y.z) / 1.02; float F = .03 + .8 * pow(abs(1. - abs(dot(m, d))), 4.); verre += ciel(reflect(d, m * (i == 0 ? 1. : -1.)), 1.) * F * .7; c *= 1. - F * .5; if (y.y > YT - .062 || y.y < YB + .055) { c = laiton(y, d, i == 0 ? m : -m); verre = vec3(0.); } } } }
    c += verre;
    { float ts = (YS - p.y) / d.y; vec3 y = p + d * ts; if (dot(y.xz, y.xz) < 1. && dot(y, uNc) < uPlan && ts > 0.){ float F = fresnel(abs(d.y), 1., 1.333); c = c * .25 + ciel(reflect(d, vec3(0., 1., 0.)), .5) * F + thermo((tri(uQ, vec3(y.xz / H + MI, float(NZ - 1))).w - uT0) / (uT1 - uT0)) * .30; } }
    if (abs(l) < lim + .05 && x.y > Y0 && x.y < YT && dn < 0.){
      if (abs(l) < lim && x.y > YB && x.y < YS){ vec3 g = grille(x); float T = tri(uQ, g).w; float e = .9; vec2 gr = vec2(tri(uQ, g + vec3(lat.xz, 0.) * e).w - tri(uQ, g - vec3(lat.xz, 0.) * e).w, tri(uQ, g + vec3(0., 0., e)).w - tri(uQ, g - vec3(0., 0., e)).w) / (uT1 - uT0);
        vec3 nn = normalize(vec3(-gr * 2.4, 1.)); float li = .62 + .55 * max(0., dot(nn, normalize(vec3(-.5, .75, .6)))) ; float sp = pow(max(0., dot(nn, normalize(vec3(-.35, .55, 1.)))), 60.);
        c = thermo((T - uT0) / (uT1 - uT0)) * li + vec3(1., .85, .65) * sp * .05 ; float bd = min(min(lim - abs(l), x.y - YB), YS - x.y); c *= .75 + .25 * smoothstep(0., .035, bd); }
      else if (abs(l) < lim + .05 && (x.y < YB || x.y > Y0) && (abs(l) > lim || x.y < YB)){ float k2 = abs(l) > lim ? (abs(l) - lim) / .05 : (x.y - Y0) / (YB - Y0); c = vec3(.10, .17, .16) + vec3(.55, .62, .58) * pow(abs(abs(k2 - .5) * 2.), 6.) + ciel(reflect(d, uNc), 3.) * .12; if (x.y > YT - .045) c = vec3(.75, .48, .19); }
      if (abs(x.y - YS) < .006 && abs(l) < lim) c = mix(c, vec3(1.4, 1.2, .95), .7); }
    o = vec4(c, 1.); return; }
  // déviation par l'eau chaude : gradient à l'écran de la température cumulée le long du rayon
  // et filets d'ombre et de lumière : la courbure de cette même somme (ombroscopie), fine et transparente
  vec2 e = uTxV * max(vec2(1.3), .024 / (2. * uTxV * uTan * length(uOeil - vec3(0., .5, 0.)))); float tE = texture(uV0, vUv + vec2(e.x, 0.)).a, tO = texture(uV0, vUv - vec2(e.x, 0.)).a, tN = texture(uV0, vUv + vec2(0., e.y)).a, tS = texture(uV0, vUv - vec2(0., e.y)).a;
  float D = length(uOeil - vec3(0., .5, 0.)); vec2 mo = 2. * e * uTan * D; vec2 G = vec2(tE - tO, tN - tS) / (2. * mo); G /= 1. + length(G) * .9; vec3 dev = (uX * G.x + uY * G.y) * uDev;
  float lap = (tE + tO - 2. * V.a) / (mo.x * mo.x) + (tN + tS - 2. * V.a) / (mo.y * mo.y); lap = lap / (1. + abs(lap) * .030); float voile = clamp(1. - lap * .011 * uStrio + G.x * .14 * uStrio, .55, 1.75);
  int m = 0; bool eau = false, fini = false; bool dedans = false;
  for (int i = 0; i < 10; i++){ if (i > 0) w = suivante(p, d, t, n); if (w == 0) break;
    if (m == 2){ vec3 ab = exp(-t * vec3(.62, .085, .075)); add += att * (1. - ab) * vec3(.05, .30, .34) + att * vec3(.006, .020, .022) * t; att *= ab; } else if (m == 1) att *= exp(-t * vec3(.55, .14, .20));
    if (m != 2 && w == 4 && m == 0) {}
    p += d * t; float dv = dot(n, d);
    if (w == 6){ add += att * dalle(p, false); fini = true; break; }
    if ((w == 1 || (w == 2 && m == 0)) && (p.y > YT - .062 || p.y < YB + .055)){ add += att * laiton(p, d, dv > 0. ? -n : n); fini = true; break; }
    if (w == 3){ float s = (length(p.xz) - .5 * (RI + RO)) / (.5 * (RO - RI)); n = normalize(vec3(normalize(p.xz) * s * .9, 1.)).xzy; add += att * laiton(p, d, n); fini = true; break; }
    int m2 = milieu(p + d * 2e-3); if (m2 == m){ p += d * 1e-3; continue; }
    if (w == 4){ float r = length(p.xz), mn = smoothstep(.955, 1., r); vec3 g = grille(p); g.z = float(NZ - 1); float e2 = 1.2; vec2 z = vec2(tri(uQ, g + vec3(e2, 0., 0.)).w - tri(uQ, g - vec3(e2, 0., 0.)).w, tri(uQ, g + vec3(0., e2, 0.)).w - tri(uQ, g - vec3(0., e2, 0.)).w);
      n = normalize(vec3(-p.x / r * mn * mn * 1.1 + z.x * .16, 1., -p.z / r * mn * mn * 1.1 + z.y * .16)); }
    vec3 nn = dot(n, d) > 0. ? -n : n; float n1 = indice(m), n2 = indice(m2), F = fresnel(abs(dot(d, nn)), n1, n2); if (w == 4 && m == 0) F = fresnel(abs(dot(d, nn)), 1., 1.333); else if (m == 0) F = fresnel(abs(dot(d, nn)), 1., 1.47); vec3 r = refract(d, nn, n1 / n2);
    if (dot(r, r) < .5) d = reflect(d, nn);
    else { if (m == 0) add += att * F * ciel(reflect(d, nn), w == 4 ? 1.2 : 0.); else if (w == 2 && m == 1 && m2 == 0) add += att * F * ciel(reflect(d, nn), 1.);
      att *= 1. - F; if (m == 2 && !dedans){ att *= voile; dedans = true; r = normalize(r + dev); } d = r; m = m2;
      if (m == 2 && !eau){ eau = true; add += att * V.rgb; att *= W.rgb; } } }
  if (!fini) add += att * decor(p, d, false);
  o = vec4(add, 1.); }`;

  /* où l'on voit un point immergé : on vise, on réfracte, on corrige */
  const VISEE = `
vec3 apparente(vec3 P, vec3 C, out float ok){ vec3 Q = P; ok = 0.; vec3 E = P;
  for (int k = 0; k < 6; k++){ vec3 d = normalize(Q - C); float t = 1e9; vec3 n; bool haut = false;
    float a = dot(d.xz, d.xz), b = dot(C.xz, d.xz), c = dot(C.xz, C.xz) - RO * RO, s = b * b - a * c;
    float th = (YS - C.y) / d.y; vec2 x = C.xz + d.xz * th; if (d.y < 0. && dot(x, x) < RI * RI){ t = th; n = vec3(0., 1., 0.); }
    else { if (s <= 0.){ Q = mix(Q, vec3(0., P.y, 0.), .3); continue; } t = (-b - sqrt(s)) / a; n = vec3((C.xz + d.xz * t) / RO, 0.).xzy; float y = C.y + d.y * t; if (y > YT) { ok = 0.; } }
    E = C + d * t; vec3 r = refract(d, n, 1. / indice(2)); vec3 X = E + r * dot(P - E, r); Q += (P - X) * .85; ok = (length(P - X) < .03 && E.y < YT && (n.y > .5 || E.y < YS)) ? 1. : 0.; }
  return E; }
`;
  const GRAIN_V = (G, ys) => HEAD + G + OPT(ys, NV, NE) + VISEE + `uniform sampler2D uP, uO, uV; uniform mat4 uVP; uniform vec3 uOeil, uNc; uniform vec2 uPix; uniform float uOr, uPx, uTemps, uCoupe, uPlan, uEclat, uTrait; uniform int uCote; out vec4 vC; out vec2 vB;
float h(float x){ return fract(sin(x * 91.345) * 47453.5453); }
void main(){ int i = gl_InstanceID, k = gl_VertexID; vec4 q = texelFetch(uP, ivec2(i % uCote, i / uCote), 0); vec3 P = vec3(q.x, YB + q.z, q.y); float s = h(float(i) + .5), s2 = h(float(i) + 7.7);
  vec3 g = grille(P); vec4 op = uOr > .5 ? tri(uO, g) : vec4(.42, .5, 0., 0.); vec3 v = tri(uV, g).xzy; float vie = smoothstep(0., .06, q.w) * (1. - smoothstep(.9, 1., q.w)); float ok; vec3 A0, B0; float br;
  vec2 c = vec2(k & 1, k >> 1) * 2. - 1.;
  if (uCoupe > .5){ float e = dot(P, uNc) - uPlan; ok = step(abs(e), .055); vec3 L = P - uNc * e; vec3 lv = v - uNc * dot(v, uNc); B0 = L; A0 = L - lv * uTrait; A0.y = clamp(A0.y, YB + .006, YS - .006); br = .30 + .5 * s; vC = vec4(vec3(1., .93, .82) * br * vie * .55, 1.); }
  else { B0 = apparente(P, uOeil, ok); A0 = B0; float ph = s * 6.283 + uTemps * (.4 + 1.6 * s2) ; float gl = pow(max(0., sin(ph) * .5 + .5), 40.); br = (.03 + 5. * gl) * (.30 * op.g + 1.5 * op.r + .012); vec3 co = .62 + .38 * cos(6.283 * (s2 + vec3(.0, .33, .62))); vC = vec4(mix(vec3(1.9, 1.25, .72), vec3(1.2), op.g) * co * br * uEclat * vie, 0.); }
  if (ok < .5){ gl_Position = vec4(2., 2., 2., 1.); return; }
  vec4 a = uVP * vec4(A0, 1.), b = uVP * vec4(B0, 1.); vec2 pa = a.xy / a.w / uPix, pb = b.xy / b.w / uPix, u = pb - pa; float l = length(u); u = l > .01 ? u / l : vec2(0., 1.);
  float r = uPx * (uCoupe > .5 ? .75 : .75 + 1.35 * s * s); vB = c; gl_Position = vec4((c.y > 0. ? pb + u * r : pa - u * r) * uPix + vec2(-u.y, u.x) * c.x * r * uPix, 0., 1.);
  if (uCoupe > .5) vC.rgb *= smoothstep(0., .02, length(v)) ; }`;
  const GRAIN_F = HEAD + `in vec4 vC; in vec2 vB; out vec4 o; void main(){ float r = vC.a > .5 ? (1. - vB.x * vB.x) * (.5 + .5 * vB.y) : max(0., 1. - dot(vB, vB)); o = vec4(vC.rgb * r, 0.); }`;

  /* filets : rubans fins le long des lignes d'émission, vus à travers l'eau ; ils pâlissent en s'étirant et avec l'âge */
  const FILET_V = (G, ys) => HEAD + G + OPT(ys, NV, NE) + VISEE + `uniform sampler2D uP; uniform mat4 uVP; uniform vec3 uOeil, uNc; uniform vec2 uPix; uniform float uPx, uCoupe, uPlan, uVie; uniform int uTete, uM; out vec4 vC; out float vB;
vec3 mo(vec4 q){ return vec3(q.x, YB + q.z, q.y); }
void main(){ int k = gl_InstanceID % (uM - 1), j = gl_InstanceID / (uM - 1); ivec2 a = ivec2((uTete - k + uM) % uM, j), b = ivec2((uTete - k - 1 + 2 * uM) % uM, j); vec4 A = texelFetch(uP, a, 0), B = texelFetch(uP, b, 0), Z = texelFetch(uP, ivec2((uTete - k - 2 + 3 * uM) % uM, j), 0); gl_Position = vec4(2., 2., 2., 1.); vC = vec4(0.); vB = 0.;
  float l = length(A.xyz - B.xyz); if (B.w > 80. || B.w < A.w || l > .22) return; vec3 PA = mo(A), PB = mo(B); float oa, ob; vec3 a3, b3; if (uCoupe > .5) return; a3 = apparente(PA, uOeil, oa); b3 = apparente(PB, uOeil, ob); if (oa * ob < .5) return;
  vec4 ca = uVP * vec4(a3, 1.), cb = uVP * vec4(b3, 1.); vec2 pa = ca.xy / ca.w / uPix, pb = cb.xy / cb.w / uPix, u = pb - pa; float L = length(u); u = L > .01 ? u / L : vec2(0., 1.); vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; float larg = uPx * (.85 + .35 * fract(float(j) * .754));
  float h = clamp((A.z + B.z) * .5 / (float(NZ) * H), 0., 1.), al = smoothstep(0., .25, B.w) * exp(-B.w / uVie) * clamp(.045 / max(l, .012), .22, 1.); vec3 n = vec3(-u.y, u.x, 0.);
  vec3 co = mix(vec3(1.9, 1.25, .62), vec3(1.05, 1.5, 1.55), smoothstep(.15, .95, h)); vB = c.x; vC = vec4(co, al * .46); gl_Position = vec4((c.y > 0. ? pb + u * .4 : pa - u * .4) * uPix + vec2(-u.y, u.x) * c.x * larg * uPix, 0., 1.); }`;
  const FILET_F = HEAD + `in vec4 vC; in float vB; out vec4 o; void main(){ float a = vC.a * (1. - vB * vB); float bord = smoothstep(-1., .9, vB); o = vec4(vC.rgb * a * mix(.72, 1.15, bord), a * .55); }`;

  /* étoile de papier plié : dix facettes, éclairée des deux côtés */
  const ETOILE_V = (ys) => HEAD + `uniform sampler2D uF; uniform mat4 uVP; uniform float uR, uSens, uTemps; out vec3 vP; out vec3 vL; flat out float vI; const float YS = ${f(ys)};
void main(){ vec4 e = texelFetch(uF, ivec2(gl_InstanceID, 0), 0); int t = gl_VertexID / 3, k = gl_VertexID % 3; vec3 L = vec3(0., .056, 0.); float c = 0.;
  if (k > 0){ int i = t + (k == 2 ? 1 : 0); float a = float(i) * .62831853, r = (i % 2 == 0) ? 1. : .43; L = vec3(cos(a) * r, i % 2 == 0 ? .036 : .002, sin(a) * r); L.xz *= uR; } 
  float a = -e.z, s = sin(a), co = cos(a); vec3 P = vec3(L.x * co + L.z * s, L.y, -L.x * s + L.z * co); P.y *= uSens; vP = vec3(e.x, YS + .008 * uSens, e.y) + P; vL = L; vI = float(t % 2); gl_Position = e.w > .5 ? uVP * vec4(vP, 1.) : vec4(2., 2., 2., 1.); }`;
  const ETOILE_F = (ys) => HEAD + OPT(ys).replace(/vec3 grille[^\n]*\n/, '') + `in vec3 vP; in vec3 vL; flat in float vI; uniform vec3 uOeil; uniform float uSens, uR; out vec4 o;
void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (n.y * uSens < 0.) n = -n; vec3 v = normalize(uOeil - vP); float s = dot(n, SOL); float g = fract(sin(dot(floor(vL.xz * 900.), vec2(12.9, 78.2))) * 43758.5);
  vec3 c = vec3(.62, .57, .49) * (.96 + .05 * g) * (vec3(6.6, 4.0, 2.1) * (max(s, 0.) * .85 + .12) + vec3(.36, .42, .55) * (.6 + .5 * n.y)); c *= .80 + .20 * smoothstep(0., .35, length(vL.xz) / uR); c *= vI > .5 ? .93 : 1.; float F = uSens < 0. ? fresnel(max(.02, v.y), 1., 1.333) * 1.2 : 1.; if (uSens < 0.) F *= .55; o = vec4(c * F, F); }`;

  /* la buée : l'eau chaude fume. Un seul panneau tourné vers l'œil, trois lectures de bruit par point */
  const BUEE_V = (ys) => HEAD + `uniform mat4 uVP; uniform vec3 uX; out vec2 vC; void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vC = c; vec3 l = normalize(vec3(uX.x, 0., uX.z)); vec3 P = vec3(0., ${f(ys)} + .02 + c.y * 1.25, 0.) + l * (c.x * 2. - 1.) * 1.12; gl_Position = uVP * vec4(P, 1.); }`;
  const BUEE_F = HEAD + `in vec2 vC; out vec4 o; uniform sampler2D uDalle; uniform float uTemps, uForce; uniform vec2 uOu;
void main(){ vec2 p = vec2((vC.x * 2. - 1.) * 1.12, vC.y * 1.25); float t = uTemps, y = p.y; vec2 d = vec2(textureLod(uDalle, vec2(p.x * .16 + .3, y * .14 - t * .035), 4.).r, textureLod(uDalle, vec2(p.x * .16 + .7, y * .14 - t * .041), 4.).r) - .5; p.x += d.x * (.25 + 1.1 * y);
  float n = textureLod(uDalle, vec2(p.x * .22 + d.y * .20, y * .10 - t * .055), 4.2).r; float n2 = textureLod(uDalle, vec2(p.x * .5 + d.x * .3 + .4, y * .24 - t * .10), 3.4).r; float v = smoothstep(.40, .74, n * .72 + n2 * .34);
  float x = p.x - uOu.x * (1. - .4 * y), l = .34 + .30 * y; float a = v * (.35 * smoothstep(1.02, .45, abs(p.x)) + .9 * exp(-x * x / (l * l))) * smoothstep(0., .16, y) * pow(max(0., 1. - vC.y), 1.35) * smoothstep(1.1, .8, abs(p.x) + .1) * uForce; o = vec4(vec3(1.55, 1.05, .72) * a, a * .55); }`;

  const FXAA = HEAD + `in vec2 vUv; out vec4 o; uniform sampler2D uT; uniform vec2 uTx; float L(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
// lissage des bords : d'après FXAA (T. Lottes, NVIDIA, 2009), réécrit en version courte
void main(){ vec3 m = texture(uT, vUv).rgb; float a = L(texture(uT, vUv + vec2(-.5, -.5) * uTx).rgb), b = L(texture(uT, vUv + vec2(.5, -.5) * uTx).rgb), c = L(texture(uT, vUv + vec2(-.5, .5) * uTx).rgb), d = L(texture(uT, vUv + vec2(.5, .5) * uTx).rgb), e = L(m);
  float mi = min(e, min(min(a, b), min(c, d))), ma = max(e, max(max(a, b), max(c, d))); if (ma - mi < max(.04, ma * .11)){ o = vec4(m, 1.); return; }
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float r = max((a + b + c + d) * .03, .008), k = 1. / (min(abs(g.x), abs(g.y)) + r); g = clamp(g * k, -8., 8.) * uTx;
  vec3 A = .5 * (texture(uT, vUv - g / 6.).rgb + texture(uT, vUv + g / 6.).rgb), B = A * .5 + .25 * (texture(uT, vUv - g * .5).rgb + texture(uT, vUv + g * .5).rgb); float l = L(B); o = vec4(l < mi || l > ma ? A : B, 1.); }`;

  IL.vueB = { HEAD, THERMO, OPTIQUE, VOLUME, RAYONS, NAPPE_V, NAPPE_F, FINALE, GRAIN_V, GRAIN_F, ETOILE_V, ETOILE_F, BUEE_V, BUEE_F, FILET_V, FILET_F, FLOU, FXAA, CIEL, DALLE, Y0, YB, YT, RO, RP, SOLEIL, LARG };
})(window.IL);

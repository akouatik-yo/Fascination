/* Le Cristal · le bismuth, le dessin.
   Les barres (cr-bismuth.js) sont de vrais volumes ; une carte de hauteurs par face, refaite quand le cristal pousse, permet à
   chaque pixel de suivre deux rebonds dans l'escalier : les marches se reflètent les unes dans les autres, comme sur le métal
   réel. Le reste des reflets vient de la pièce (fenêtre à l'aube, poêle, bougie), peinte une fois en lumière linéaire.
   Images accumulées avec un œil qui bouge un peu dans la pupille : bords lissés et vraie profondeur de champ. */
(function (CR) {
  'use strict';
  const ENTETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const HASARD = `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return mix(mix(h12(i), h12(i+vec2(1,0)), f.x), mix(h12(i+vec2(0,1)), h12(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * bruit(p); p = mat2(1.6,1.2,-1.2,1.6) * p + 3.1; a *= .5; } return s; }
`;
  /* la pièce : −z la fenêtre, +x le poêle, +y le plafond (une lucarne couverte de neige) ; deux ambiances */
  const PIECE = ENTETE + HASARD + `
in vec2 vUv; out vec4 o; uniform float uSoir, uAForet; uniform sampler2D uForet;
float doux(float x, float a, float b, float e){ return smoothstep(a - e, a + e, x) * (1. - smoothstep(b - e, b + e, x)); }
void main(){
  float az = (vUv.x - .5) * 6.2831853, el = (vUv.y - .5) * 3.14159265;
  vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  float jour = 1. - uSoir;
  // murs de planches, sol et plafond
  float pl = d.y * 9.; float joint = smoothstep(.0, .08, abs(fract(pl) - .5) - .40);
  vec3 bois = mix(vec3(.105,.062,.036), vec3(.19,.115,.066), fbm(vec2(az * 3. + floor(pl) * 7., pl * 5.)));
  vec3 c = bois * (.75 + 2.35 * jour) * (1. - .7 * joint);
  c = mix(c, vec3(dot(c, vec3(.35,.45,.2))) * vec3(1.04,1.,1.), .62) * (1. + .5 * jour); c += jour * vec3(.62,.66,.78) * smoothstep(-.15, 1., d.y) * (.35 + .65 * smoothstep(-.6, .8, d.z));   // la neige du dehors remplit la pièce de clarté
  float versPoele = max(0., dot(normalize(vec3(d.x, 0., d.z) + 1e-4), normalize(vec3(1., 0., .35))));
  c += bois * vec3(2.6, .95, .3) * pow(versPoele, 3.) * (.55 + 1.3 * uSoir);
  c += bois * vec3(.5,.75,1.2) * jour * 1.6 * pow(max(0., -d.z), 2.);
  if (d.y > .55) c = mix(c, c * .55, smoothstep(.55, .75, d.y));
  if (d.y < -.25) c = mix(c, vec3(.05,.035,.026), smoothstep(-.25, -.5, d.y));
  // la fenêtre : quatre carreaux, ciel bleu froid, or et rose au ras de la forêt
  { vec2 q = vec2(d.x, d.y) / max(.05, -d.z); if (d.z < -.08){
      float cadre = doux(q.x, -1.35, 1.05, .012) * doux(q.y, .02, 1.45, .012);
      float crois = 1. - (1. - smoothstep(.028, .042, abs(q.x + .15))) ; crois *= smoothstep(.022, .036, abs(q.y - .74));
      float hy = clamp(q.y / 1.45, 0., 1.);
      vec3 ciel = mix(vec3(5.2, 2.5, 1.5), vec3(2.9, 2.1, 2.3), smoothstep(.10, .30, hy)); ciel = mix(ciel, vec3(1.05, 1.75, 3.1), smoothstep(.25, .72, hy));
      float cime = .17 + .10 * fbm(vec2(q.x * 5., 2.)) + .05 * bruit(vec2(q.x * 40., 9.));
      float arbres = 1. - smoothstep(cime, cime + .03, hy); float tronc = smoothstep(.62, .75, bruit(vec2(q.x * 16., 4. + hy)));
      ciel = mix(ciel, vec3(.10,.13,.20) + ciel * .10, max(arbres, tronc * step(hy, .62) * .8));
      ciel = mix(ciel, vec3(.75,.95,1.35), 1. - smoothstep(.02, .07, hy));                      // la neige au sol
      if (uAForet > .5){ vec3 f = pow(textureLod(uForet, vec2((q.x + 1.35) / 2.4, 1. - hy), 1.).rgb, vec3(2.2)); float ch = exp(-pow(length(vec2((q.x + .15) * 1.1, (hy - .36) * 3.)), 2.) * 4.); ciel = f * vec3(3.2, 3.4, 3.9) + vec3(4.6,1.9,.95) * ch * dot(f, vec3(.6,.5,.2)); }
      vec3 nuit = mix(vec3(.10,.14,.28), vec3(.03,.05,.12), hy);
      c = mix(c, mix(ciel, nuit, uSoir), cadre * crois); } }
  // la lucarne enneigée : un grand carré de lumière douce au plafond, derrière nous
  { vec2 q = vec2(d.x, d.z) / max(.05, d.y); if (d.y > .1){
      float m = doux(q.x, -1.1, .75, .10) * doux(q.y, .15, 1.75, .12); m *= smoothstep(.03, .06, abs(q.x + .2));
      c = mix(c, mix(mix(vec3(1.5,1.9,2.6), vec3(2.6,2.75,3.1), smoothstep(-1., .7, q.x)) * (.30 + .75 * smoothstep(1.7, .3, q.y)) * mix(.35, 1., smoothstep(.40, .56, fbm(q * vec2(3.1, 1.3) + 4.))), vec3(.05,.08,.17), uSoir), m * smoothstep(.03, .06, abs(q.y - .95))); } }
  // une seconde fenêtre, étroite, derrière nous à droite : la neige du dehors
  { vec2 q = vec2(d.x, d.y) / max(.05, d.z); if (d.z > .08){ float m = doux(q.x, .22, .95, .02) * doux(q.y, .05, 1.25, .02); m *= smoothstep(.018, .032, abs(q.x - .58)) * smoothstep(.018, .032, abs(q.y - .62));
      vec3 ciel = mix(vec3(2.6,2.1,2.2), vec3(1.1,1.7,2.8), smoothstep(.1, .8, q.y)); ciel = mix(ciel, ciel * .25, step(q.y, .16 + .12 * bruit(vec2(q.x * 14., 3.))));
      c = mix(c, mix(ciel, vec3(.05,.08,.17), uSoir), m); } }
  // le poêle : porte vitrée, braises
  { vec2 q = vec2(d.z, d.y) / max(.05, d.x); if (d.x > .1){
      float m = doux(q.x, .02, .72, .02) * doux(q.y, -.30, .30, .02); m *= smoothstep(.015, .03, abs(q.x - .37));
      float f = fbm(vec2(q.x * 7., q.y * 4.)); vec3 feu = mix(vec3(2.2,.42,.05), vec3(11.,4.6,1.1), smoothstep(.3, .75, f + .35 - q.y * .8));
      c = mix(c, feu * (.75 + .75 * uSoir), m); } }
  // la bougie, à gauche derrière nous ; sa lueur sur le mur
  { vec3 b = normalize(vec3(-.80, .22, .62)); float k = dot(d, b);
      c += vec3(1.,.55,.20) * (.10 + .55 * uSoir) * pow(max(0., k), 14.);
      vec3 e = d - b * k; float fl = exp(-pow(length(vec2(length(e.xz) * 2.4, e.y - .015)) / .040, 2.)) * step(0., k);
      c += vec3(1.,.62,.24) * fl * (14. + 34. * uSoir); }
  // une lampe à abat-jour de lait, droite et haute, seulement le soir
  { vec3 b = normalize(vec3(.35, .75, .62)); float k = dot(d, b); c += uSoir * vec3(6.2,4.5,2.7) * smoothstep(.945, .965, k) * (.6 + .4 * smoothstep(.96,1.,k)); c += uSoir * vec3(.35,.22,.11) * pow(max(0.,k), 5.); }
  o = vec4(c, 1.);
}`;
  /* la fenêtre et la forêt, vues directement : un plan derrière le rebord (en unités du verre) ; lod = flou */
  const DECOR = `
uniform sampler2D uForet, uBois; uniform float uSoir, uAForet;
vec3 fenetre(vec2 p, float lod){
  vec2 q = vec2(p.x / 6.4 + .5, (p.y + .1) / 3.6), t = vec2(q.x, 1. - clamp(q.y, 0., 1.)); vec3 c;
  if (uAForet > .5){ c = textureLod(uForet, t, lod).rgb; if (lod > 3.5){ float e = exp2(lod) / 2600.; c = .28 * c + .18 * (textureLod(uForet, t + vec2(e, e * .6), lod).rgb + textureLod(uForet, t + vec2(-e * .6, e * 1.6), lod).rgb + textureLod(uForet, t - vec2(e, e * .6), lod).rgb + textureLod(uForet, t + vec2(e * .6, -e * 1.6), lod).rgb); } c = pow(c, vec3(2.2)); }
  else c = mix(vec3(.9,.45,.3), vec3(.12,.25,.6), smoothstep(.2, .8, q.y));
  float chaud = exp(-pow(length((q - vec2(.5, .36)) * vec2(1.2, 3.2)), 2.) * 5.); c = c * vec3(1.55, 1.7, 2.0) * 1.5 + vec3(1.5,.62,.30) * chaud * dot(c, vec3(.6,.5,.2)) * 1.6;
  c = mix(c, c * vec3(.05,.07,.16) + vec3(.004,.007,.018), uSoir);
  float e = .02 + lod * lod * .011; vec2 a = abs(p - vec2(0., 1.72)); float cadre = max(smoothstep(3.0 - e, 3.0 + e, a.x), smoothstep(1.62 - e, 1.62 + e, a.y));
  float g = .055 / max(.055, e * .8); cadre = max(cadre, g * (1. - smoothstep(.055, .055 + e * 1.4, abs(p.x + 1.15)))); cadre = max(cadre, g * (1. - smoothstep(.045, .045 + e * 1.4, abs(p.y - 2.45))));
  float poele = smoothstep(-2., 4., p.x);
  vec3 bois = vec3(.045,.030,.021) * (.6 + .8 * fbm(p * vec2(1.4, 9.) / (1. + max(0., lod - 2.)))) * mix(vec3(.8,1.,1.35), vec3(3.4,1.5,.65), poele * poele);
  return mix(c, bois, cadre);
}
`;
  /* communs aux surfaces : lire la pièce, la pellicule, l'oxyde */
  const COMMUN = HASARD + `
uniform sampler2D uPiece, uFilm, uJ; uniform vec4 uLampe; uniform vec3 uLampeC; uniform vec4 uBain; uniform vec4 uTemps; uniform float uKox, uJmax, uOxyde;
// uBain : hauteur du bain, rayon du creuset, figé 0..1, bord ; uTemps : horloge, début de la vidange, sa durée, hauteur au début
vec3 piece(vec3 d, float lod){
  vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
  vec3 c = textureLod(uPiece, uv, lod).rgb;
  float k = dot(d, uLampe.xyz); return c + uLampeC * smoothstep(uLampe.w, mix(uLampe.w, 1., .35), k);
}
vec3 film(float d, float c){ return texture(uFilm, vec2(d / 320. + .002, c)).rgb; }
float oxyde(float tau, float y){
  float te = uTemps.y + uTemps.z * clamp((uTemps.w - y) / max(.05, uTemps.w - uBain.x), 0., 1.);
  float x = max(0., uTemps.x - te) / tau;
  return 3. + sqrt(uKox * tau * texture(uJ, vec2(x / uJmax * .996 + .002, .5)).r) * uOxyde;
}
float tauBain(vec2 p){ float r = length(p); return 4. + 60. * pow(fbm(p * .8 + 2.), 1.6) + 14. * smoothstep(3., .5, r) + 5. * fbm(p * 4.); }
// ce qu'on voit depuis p dans la direction r, une fois sorti du cristal : pièce, bain, paroi du creuset
vec3 dehors(vec3 p, vec3 r, float lod){
  if (r.y > -.02) { vec3 c = piece(r, lod);
    // la paroi du creuset monte un peu devant la pièce
    vec2 q = p.xz; float b = dot(q, r.xz), a = max(1e-4, dot(r.xz, r.xz)); float t = (-b + sqrt(max(0., b*b - a*(dot(q,q) - uBain.y*uBain.y)))) / a; float y = p.y + r.y * t;
    return mix(c, c * .25 + vec3(.020,.022,.026), 1. - smoothstep(uBain.w - .05, uBain.w + .05, y)); }
  float t = (p.y - uBain.x) / max(.02, -r.y); vec2 q = p.xz + r.xz * t; vec3 m = vec3(r.x, -r.y, r.z);
  if (dot(q, q) > uBain.y * uBain.y) return vec3(.030,.032,.036) + .12 * piece(m, 5.);
  return film(oxyde(tauBain(q), uBain.x), m.y) * piece(normalize(m + vec3(0., .02, 0.)), lod + 2.) * .8;
}
`;
  const VS_BARRE = ENTETE + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2;
uniform sampler2D uDon; uniform mat4 uVP; uniform float uMiroir; uniform vec4 uBainV;
invariant gl_Position;
out vec3 vL, vW; flat out vec3 vNL; flat out vec4 vA, vB, vC; flat out ivec2 vF; flat out vec3 mX, mY, mZ; flat out float vExt; out vec2 vQ;
const vec2 CO[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
void main(){
  int q = gl_VertexID / 6; vec2 c = CO[gl_VertexID % 6]; float s = a0.z;
  // repère de la barre : a (vers l'extérieur du côté), b (le long), z (sortant)
  vec3 P, N; float z0 = a2.y, z1 = a2.x, e = .004;
  if (q == 0){ P = vec3(mix(a1.x, a1.y, c.x), mix(a1.z, a1.w, c.y), z1); N = vec3(0,0,1); }
  else if (q == 1){ P = vec3(a1.x, mix(a1.z, a1.w, c.x), mix(z0, z1, c.y)); N = vec3(-1,0,0); }
  else if (q == 4){ P = vec3(a1.y - e, mix(a1.z, a1.w - e, c.x), mix(z0, z1 - e, c.y)); N = vec3(1,0,0); }
  else if (q == 2){ P = vec3(mix(a1.x, a1.y - e, c.x), a1.z, mix(z0, z1, c.y)); N = vec3(0,-1,0); }
  else { P = vec3(mix(a1.x, a1.y - e, c.x), a1.w - e, mix(z0, z1 - e, c.y)); N = vec3(0,1,0); }
  // repère de la face : u, v
  vec2 A = s < .5 ? vec2(1,0) : s < 1.5 ? vec2(0,1) : s < 2.5 ? vec2(-1,0) : vec2(0,-1), B = vec2(-A.y, A.x);
  vL = vec3(A * P.x + B * P.y, P.z); vNL = vec3(A * N.x + B * N.y, N.z);
  vA = vec4(a1.xy, z1, z0); vB = vec4(a1.zw, a2.z, a0.w); vC = vec4(A, B); vF = ivec2(int(a0.x), int(a0.y)); vQ = P.xy;
  float mir = a0.y > 5.5 ? -1. : 1.; int f = int(a0.y) % 6, ax = f / 2; float sg = (f & 1) == 1 ? -1. : 1.;
  vec3 l; l[ax] = vL.z * sg; l[(ax + 1) % 3] = vL.x * mir; l[(ax + 2) % 3] = vL.y;
  int i = vF.x; vec4 X = texelFetch(uDon, ivec2(0, i), 0), Y = texelFetch(uDon, ivec2(1, i), 0), Z = texelFetch(uDon, ivec2(2, i), 0); vec3 w = X.xyz * l.x + Y.xyz * l.y + Z.xyz * l.z + vec3(X.w, Y.w, Z.w);
  mX = X.xyz; mY = Y.xyz; mZ = Z.xyz; vec4 Bd = texelFetch(uDon, ivec2(4, i), 0); vExt = Bd.w;
  vW = w; if (uMiroir > .5) w.y = 2. * uBainV.x - w.y;
  gl_Position = uVP * vec4(w, 1.);
}`;
  const FS_BARRE = (leger, eco) => ENTETE + (leger ? '#define LEGER\n' : '') + (eco ? '#define ECO\n' : '') + `
in vec3 vL, vW; flat in vec3 vNL; flat in vec4 vA, vB, vC; flat in ivec2 vF; flat in vec3 mX, mY, mZ; flat in float vExt; in vec2 vQ; out vec4 o;
uniform sampler2D uDon; uniform vec3 uOeil; uniform sampler2D uH; uniform vec3 uTuile; uniform float uProf, uNb;
` + COMMUN + `
vec3 versMonde(vec3 v){ float mir = vF.y > 5 ? -1. : 1.; int f = vF.y % 6, ax = f / 2; float sg = (f & 1) == 1 ? -1. : 1.;
  vec3 l; l[ax] = v.z * sg; l[(ax + 1) % 3] = v.x * mir; l[(ax + 2) % 3] = v.y; return mX * l.x + mY * l.y + mZ * l.z; }
vec3 versFace(vec3 w){ float mir = vF.y > 5 ? -1. : 1.; int f = vF.y % 6, ax = f / 2; float sg = (f & 1) == 1 ? -1. : 1.; 
  vec3 l = vec3(dot(w, mX), dot(w, mY), dot(w, mZ)); return vec3(l[(ax + 1) % 3] * mir, l[(ax + 2) % 3], l[ax] * sg); }
vec4 haut(vec2 p){ int t = vF.x * 6 + vF.y % 6, col = int(uTuile.x), N = int(uTuile.y); ivec2 b = ivec2(t % col, t / col) * N;
  ivec2 q = ivec2(floor((p / vExt * .5 + .5) * float(N))); return texelFetch(uH, b + clamp(q, ivec2(0), ivec2(N - 1)), 0); }
// marche dans l'escalier : le profil monte toujours vers le bord, quelques pas puis une dichotomie suffisent
bool suivre(vec3 p, vec3 r, float zm, int n, out vec3 q, out vec3 nr, out vec4 m){
  float ext = vExt; float tx = (sign(r.x) * ext - p.x) / (abs(r.x) < 1e-4 ? 1e-4 : r.x), ty = (sign(r.y) * ext - p.y) / (abs(r.y) < 1e-4 ? 1e-4 : r.y), tz = r.z > 1e-3 ? (zm - p.z) / r.z : 9.;
  float tm = min(min(abs(tx), abs(ty)), max(0., tz)); float a = 0., b = 0.; bool vu = false;
  for (int i = 1; i <= n; i++){ float t = tm * pow(float(i) / float(n), 1.35); vec3 s = p + r * t; if (haut(s.xy).x > s.z + .0015){ b = t; vu = true; break; } a = t; }
  if (!vu) return false;
  for (int i = 0; i < 6; i++){ float t = .5 * (a + b); vec3 s = p + r * t; if (haut(s.xy).x > s.z + .0015) b = t; else a = t; }
  q = p + r * a; vec3 q2 = p + r * b; m = haut(q2.xy);
  float av = haut(q.xy).x; float pas = 2. * ext / uTuile.y;
  if (m.x - q.z < .012 && r.z < 0.) nr = vec3(0,0,1);
  else { float hx = haut(vec2(q.x + sign(r.x) * pas * 1.2, q.y)).x, hy = haut(vec2(q.x, q.y + sign(r.y) * pas * 1.2)).x; nr = hx > hy ? vec3(-sign(r.x), 0, 0) : vec3(0, -sign(r.y), 0); if (abs(hx - hy) < 1e-4) nr = abs(r.x) > abs(r.y) ? vec3(-sign(r.x),0,0) : vec3(0,-sign(r.y),0); }
  return true;
}
// les cristaux voisins, vus de loin comme des boîtes de métal
bool voisin(vec3 p, vec3 r, out vec3 n, out float tau, out vec3 pw){
  float mt = 1e3; n = vec3(0,1,0); tau = 12.; pw = p;
#ifdef ECO
  return false;
#endif
  for (int i = 0; i < 32; i++){ if (float(i) >= uNb) break; if (i == vF.x) continue; vec4 S = texelFetch(uDon, ivec2(5, i), 0); vec3 sc = S.xyz - p; float sb = dot(sc, r); if (sb < -S.w || dot(sc, sc) - sb * sb > S.w * S.w) continue;
    vec4 X = texelFetch(uDon, ivec2(0, i), 0), Y = texelFetch(uDon, ivec2(1, i), 0), Z = texelFetch(uDon, ivec2(2, i), 0), Bd = texelFetch(uDon, ivec2(4, i), 0); vec3 c = p - vec3(X.w, Y.w, Z.w);
    vec3 ro = vec3(dot(c, X.xyz), dot(c, Y.xyz), dot(c, Z.xyz)) - texelFetch(uDon, ivec2(3, i), 0).xyz, rd = vec3(dot(r, X.xyz), dot(r, Y.xyz), dot(r, Z.xyz));
    rd = mix(rd, vec3(1e-4), lessThan(abs(rd), vec3(1e-4))); vec3 iv = 1. / rd, k = abs(iv) * Bd.xyz, t1 = -iv * ro - k, t2 = -iv * ro + k; float tn = max(max(t1.x, t1.y), t1.z), tf = min(min(t2.x, t2.y), t2.z);
    if (tn < tf && tn > .02 && tn < mt){ mt = tn; vec3 nl = -sign(rd) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz); n = X.xyz * nl.x + Y.xyz * nl.y + Z.xyz * nl.z;
      vec3 l = abs(ro + rd * tn) / Bd.xyz; float e = max(min(max(l.x, l.y), max(l.y, l.z)), min(l.x, l.z)); tau = mix(20., 6., smoothstep(.2, 1., e)); pw = p + r * tn; } }
  return mt < 1e2; }
float oxyF(float tau, vec3 p, float y){ return oxyde(tau, y) * (1. + .75 * (bruit(vW.xz * 1.15 + vW.y * .9 + 7.) * .7 + bruit(vW.zy * 2.9 + 3.) * .3 - .5)); }
void main(){
  if (vW.y < uBain.x - .004) discard;
  vec3 V = normalize(uOeil - vW), n = vNL; float h = max(.012, vA.z - vA.w) * .5, px = length(fwidth(vW)) * .7;
  float da = vQ.x - vA.x, db = vQ.y - vB.x, dz = vA.z - vL.z; vec3 A = vec3(vC.xy, 0), B = vec3(vC.zw, 0);
  float tauL = vB.z;
#ifndef LEGER
  // arêtes vives mais pas infiniment : un congé d'environ un vingtième de marche
  // plus fin qu'un pixel : on garde la LUMIÈRE du congé (largeur × éclat), pas son contraste, sinon l'arête devient pointillée
  float rb = max(.0045, px * 1.6), am = .75 * clamp(.0065 / px, .10, 1.), k1; da = max(da, 0.); db = max(db, 0.); dz = max(dz, 0.);
  if (n.z > .5){ k1 = 1. - smoothstep(0., rb, da); n = normalize(n - A * k1 * am); k1 = 1. - smoothstep(0., rb, db); n = normalize(n - B * k1 * am);
    // microgradins parallèles à l'arête
    float per = .0088, u = da / per + 1.5 * bruit(vec2(vQ.y * 2.6, vB.w * 40.)), id = floor(u), fu = u - id; float vis = 1. - smoothstep(.12, .45, px / per);
    float r1 = h12(vec2(id, vB.w * 91.)); n = normalize(n - A * vis * .20 * smoothstep(.80, .96, fu) * step(.38, r1)); tauL *= 1. + .10 * (r1 - .5) * (.4 + .6 * vis);
    tauL *= 1. + .45 * smoothstep(.0, 1., (vQ.x - vA.x) / max(.02, vA.y - vA.x)) * .5;
  } else { k1 = 1. - smoothstep(0., rb, dz); n = normalize(n + vec3(0,0,1) * k1 * am); tauL *= .82; }
  // le métal n'est pas un miroir d'opticien : de très longues ondulations
  vec2 g = vec2(bruit(vL.xy * 4.1 + vL.z * 3. + vB.w * 7.), bruit(vL.yx * 3.7 + vL.z * 5. + 19. + vB.w * 5.)) - .5; n = normalize(n + (abs(n.z) > .5 ? vec3(g, 0) : vec3(g.x * n.y, g.x * n.x, g.y)) * .030);
#endif
  vec3 vf = versFace(V); if (dot(vf, vNL) < 0.) n = -n;
  float c = clamp(dot(n, vf), .03, 1.); vec3 r = reflect(-vf, n); if (dot(r, vNL) * sign(dot(vf, vNL)) < .01) r = normalize(r + vNL * sign(dot(vf, vNL)) * (.02 - dot(r, vNL) * sign(dot(vf, vNL))));
  vec3 F = film(oxyF(tauL, vL, vW.y), c), L; float lod = 1.1 + min(3.5, px * 60.);
#ifdef LEGER
  L = piece(versMonde(r), 3.) * .7;
#else
  vec3 q, nr, q3, n3; vec4 m, m3; vec3 dep = vL + vNL * .003 + r * .004; float zm = 0.;
  if (vNL.z > .5 || dot(vNL.xy, vC.xy) < .5 ){
    zm = max(vExt, vA.z);
    #ifdef ECO
    if (suivre(dep, r, zm, 8, q, nr, m)){ vec3 r2 = reflect(r, nr); L = film(oxyde(m.y, vW.y), clamp(-dot(r, nr), .03, 1.)) * dehors(vW, versMonde(r2), lod + 1.5) * .85;
#else
    if (suivre(dep, r, zm, 14, q, nr, m)){
      vec3 r2 = reflect(r, nr); vec3 F2 = film(oxyde(m.y, vW.y), clamp(-dot(r, nr), .03, 1.)); vec3 w2 = versMonde(r2);
      vec3 l2;
      if (suivre(q + nr * .004 + r2 * .004, r2, zm, 7, q3, n3, m3)) l2 = film(oxyde(m3.y, vW.y), .6) * dehors(vW, normalize(versMonde(reflect(r2, n3)) + vec3(0,.15,0)), 4.) * .75;
      else { vec3 nv, pw; float tv; l2 = voisin(vW, w2, nv, tv, pw) ? film(oxyde(tv, pw.y), .7) * dehors(pw, reflect(w2, nv), 4.) * .6 : dehors(vW, w2, lod + .8); }
      L = F2 * l2;
#endif
    } else { vec3 w = versMonde(r), nv, pw; float tv; L = voisin(vW, w, nv, tv, pw) ? film(oxyde(tv, pw.y), clamp(-dot(w, nv), .05, 1.)) * dehors(pw, reflect(w, nv), 3.5) * .7 : dehors(vW, w, lod); }
  } else { vec3 w = versMonde(r), nv, pw; float tv; L = voisin(vW, w, nv, tv, pw) ? film(oxyde(tv, pw.y), clamp(-dot(w, nv), .05, 1.)) * dehors(pw, reflect(w, nv), 3.5) * .7 : dehors(vW, w, lod); }
#endif
#ifdef LEGER
  o = vec4(min(F * L, vec3(12.)), 1.);
#else
  o = vec4(min(F * L, vec3(30.)), length(uOeil - vW));
#endif
}`;
  /* profondeur d'abord : le grand nuanceur ne travaille ensuite que sur ce qui se voit */
  const FS_PROF = ENTETE + `in vec3 vW; out vec4 o; uniform vec4 uBain; uniform vec3 uOeil;
void main(){ if (vW.y < uBain.x - .004) discard;
  // caché par la paroi du creuset ?
  { vec3 e = uOeil, dd = vW - uOeil; float Re = uBain.y + .16, aa = dot(dd.xz, dd.xz), bb = dot(e.xz, dd.xz), kk = dot(e.xz, e.xz) - Re * Re, D = bb*bb - aa*kk;
    if (D > 0.){ float t = (-bb - sqrt(D)) / aa; if (t > 0. && t < 1. && e.y + dd.y * t < uBain.w) discard; t = (uBain.w - e.y) / min(-1e-4, dd.y); vec2 q = e.xz + dd.xz * t; float r = length(q); if (t > 0. && t < 1. && r > uBain.y && r < Re) discard; } }
  o = vec4(0.); }`;
  /* carte de hauteurs : chaque face vue de dessus ; le tampon de profondeur garde la plus haute barre */
  const VS_CARTE = ENTETE + `
layout(location=0) in vec4 a0; layout(location=1) in vec4 a1; layout(location=2) in vec4 a2;
uniform sampler2D uDon; uniform vec4 uGrille; flat out vec4 vV;
const vec2 CO[6] = vec2[6](vec2(0,0), vec2(1,0), vec2(0,1), vec2(0,1), vec2(1,0), vec2(1,1));
void main(){ vec2 c = CO[gl_VertexID % 6]; float s = a0.z; vec2 A = s < .5 ? vec2(1,0) : s < 1.5 ? vec2(0,1) : s < 2.5 ? vec2(-1,0) : vec2(0,-1), B = vec2(-A.y, A.x);
  vec2 p = A * mix(a1.x, a1.y, c.x) + B * mix(a1.z, a1.w, c.y); int t = int(a0.x) * 6 + int(a0.y) % 6, col = int(uGrille.x);
  vec2 q = (clamp(p / texelFetch(uDon, ivec2(4, int(a0.x)), 0).w, -1., 1.) * .5 + .5 + vec2(t % col, t / col)) / uGrille.xy; vV = vec4(a2.x, a2.z, 0., 1.);
  gl_Position = vec4(q * 2. - 1., 1. - a2.x / 4. * 2. , 1.); }`;
  const FS_CARTE = ENTETE + `flat in vec4 vV; out vec4 o; void main(){ o = vV; }`;
  /* le fond : pièce floue, paroi du creuset, bain de métal (reflet des cristaux compris) */
  const FS_FOND = ENTETE + COMMUN + DECOR + `
in vec2 vUv; out vec4 o; uniform vec3 uOeil, uDr, uHa, uAv; uniform vec4 uCh; uniform sampler2D uReflet; uniform mat4 uVPn; uniform float uT, uLiquide, uFlou;
vec3 acier(vec3 p, vec3 n, vec3 d, float h){ vec3 r = reflect(d, n); float a = atan(p.x, p.z); float br = fbm(vec2(a * 5., p.y * 70.)) ; r = normalize(r + vec3(0, (br - .5) * .5, 0));
  float bleu = .5 + .5 * sin(h * 6. + 3. * fbm(vec2(a * 3., p.y * 2.))); vec3 t = film(8. + 34. * smoothstep(.9, -.2, h) * (.6 + .6 * bleu), .7); return t * (piece(r, 4.6) * .85 + piece(r, 6.5) * .3) * (.55 + .45 * br) + t * vec3(.10,.045,.018) * max(0., n.x) ; }
void main(){
  vec2 q = vUv * 2. - 1. - uCh.zw; vec3 d = normalize(uAv + uDr * q.x * uCh.x + uHa * q.y * uCh.y);
  float R = uBain.y, L = uBain.x, a = dot(d.xz, d.xz), b = dot(uOeil.xz, d.xz), k = dot(uOeil.xz, uOeil.xz), D = b*b - a*(k - R*R), De = b*b - a*(k - (R+.16)*(R+.16));
  float tb = d.y < -.001 ? (L - uOeil.y) / d.y : 1e3; vec2 pb = uOeil.xz + d.xz * tb;
  // la cabane, floue : la table, puis la fenêtre
  const float YT = -1.12, ZM = -8.6, ECH = 2.3, DX = -.9; float tt = d.y < -1e-3 ? (YT - uOeil.y) / d.y : 1e4, tm = d.z < -1e-3 ? (ZM - uOeil.z) / d.z : 1e4; vec3 c; float prof;
  vec3 qm = uOeil + d * min(tm, 60.); vec3 mur = fenetre(vec2(qm.x + DX, qm.y - YT) / ECH, uFlou) * .62; float bord = smoothstep(-.5, .5, tm - tt);
  { vec3 q = uOeil + d * min(tt, 60.); vec3 w = pow(textureLod(uBois, q.xz * vec2(.075, .13), 1.2 + .22 * length(q - uOeil)).rgb, vec3(2.2)); float g = dot(w, vec3(.3,.5,.2)); w = mix(w, vec3(g) * vec3(1.05,.98,.92), .4);
    float om = smoothstep(R * .92, R * 1.9, length(q.xz - vec2(0., .35))); vec3 lu = vec3(.62,.82,1.2) * (1. - uSoir) / (1. + .035 * pow(q.z - ZM, 2.)) * 3.2 + vec3(1.5,.62,.22) * (.07 + .30 * uSoir) * smoothstep(-6., 7., q.x) + .02;
    vec3 rf = vec3(d.x, -d.y, d.z); vec3 tab = w * lu * mix(.10, 1., om); if (rf.z < -.05){ vec3 e = q + rf * ((ZM - q.z) / rf.z); tab += fenetre(vec2(e.x + DX, e.y - YT) / ECH, 6.) * (.02 + .4 * pow(1. - max(0., -d.y), 5.)) * om; }
    c = mix(mur, tab, bord); prof = mix(min(tm, 60.), min(tt, 60.), step(.5, bord)); }
  if (De > 0.){ float t0 = (-b - sqrt(De)) / a; vec3 p = uOeil + d * t0; if (t0 > 0. && p.y < uBain.w && p.y > YT){ c = acier(p, normalize(vec3(p.x, 0, p.z)), d, (p.y + 1.35) * .55) * smoothstep(YT - .05, YT + .35, p.y); prof = t0; }
    float th = (uBain.w - uOeil.y) / d.y; if (th > 0.){ vec2 ph = uOeil.xz + d.xz * th; float r = length(ph); if (r > R && r < R + .16){ float w = (r - R) / .16 * 2. - 1.; vec3 n = normalize(vec3(ph.x / r * w * .9, 1., ph.y / r * w * .9)); c = acier(vec3(ph.x, uBain.w, ph.y), n, d, .8); prof = th; } } }
  if (D > 0.){ float t1 = (-b + sqrt(D)) / a; vec3 p = uOeil + d * t1; float th = (uBain.w - uOeil.y) / d.y; vec2 ph = uOeil.xz + d.xz * th;
    if (d.y < 0. && length(ph) < R){
      if (length(pb) > R || tb > t1){ c = acier(p, -normalize(vec3(p.x, 0, p.z)), d, (p.y - L) * .8) * .8; prof = t1; }
      else {
        prof = tb; vec3 n = vec3(0,1,0); float vis = 1. / (1. + tb * tb * .02);
        // liquide : de lentes rides ; figé : de grandes plaques à gradins, à peine en relief
        vec2 a1 = pb * 1.1 + vec2(uT * .05, uT * .03), a2 = pb.yx * 1.7 - uT * .04; vec2 w = vec2(bruit(a1 + vec2(.08, 0.)) - bruit(a1) + .6 * (bruit(a2 + vec2(0., .08)) - bruit(a2)), bruit(a1 + vec2(0., .08)) - bruit(a1) + .6 * (bruit(a2 + vec2(.08, 0.)) - bruit(a2))) * .30;
        float fig = uBain.z; vec2 cel = pb * 1.35 + .35 * vec2(fbm(pb * .8), fbm(pb * .8 + 9.)); vec2 ic = floor(cel); float md = 9.; vec2 mo = vec2(0); float mid = 0.;
        for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = ic + vec2(i, j); float hh = h12(g + .7); vec2 e = cel - g - vec2(hh, h12(g + 3.3)); float an = hh * 1.57; e = mat2(cos(an), -sin(an), sin(an), cos(an)) * e; float dd = max(abs(e.x), abs(e.y)); if (dd < md){ md = dd; mo = abs(e.x) > abs(e.y) ? vec2(sign(e.x) * cos(an), sign(e.x) * -sin(an)) : vec2(sign(e.y) * sin(an), sign(e.y) * cos(an)); mid = hh; } }
        float gr = fract(md * 5.), pxl = clamp(tb * .010, .02, .5); float ar = smoothstep(1. - pxl * 2. - .10, 1. - pxl, gr) * fig * smoothstep(.45, .7, fbm(pb * .9 + 5.) + .15);
        n = normalize(vec3(w.x * (1. - .55 * fig), 1., w.y * (1. - .55 * fig)) + vec3(mo.x, 0, mo.y) * (ar * .07 + (mid - .5) * .035 * fig));
        vec3 r = reflect(d, n); float dox = oxyde(tauBain(pb) * (1. + fig * (.5 * (mid - .5) + .16 * (floor(md * 5.) / 3. - .5))), L);
        vec4 s = uVPn * vec4(pb.x, L, pb.y, 1.); vec2 uv = s.xy / s.w * .5 + .5; uv += n.xz * .06; vec2 px = 1. / vec2(textureSize(uReflet, 0)); vec4 rf = vec4(0.); for (int j = 0; j < 4; j++) rf += .25 * textureLod(uReflet, clamp(uv + px * (vec2(j & 1, j >> 1) * 1.6 - .8), .001, .999), 0.); rf.rgb /= max(rf.a, .01);
        vec3 fond = piece(normalize(vec3(r.x, max(.02, r.y), r.z)), 2.2);
        vec2 pr = pb; float bb = dot(pr, r.xz), aa = max(1e-4, dot(r.xz, r.xz)); float tw = (-bb + sqrt(max(0., bb*bb - aa*(dot(pr,pr) - R*R)))) / aa; float yw = L + r.y * tw;
        fond = mix(fond, vec3(.02,.021,.024) + fond * .10, 1. - smoothstep(uBain.w - .1, uBain.w + .1, yw));
        c = film(dox, clamp(-dot(d, n), .05, 1.)) * mix(fond, rf.rgb, rf.a);
        c *= mix(.35, 1., smoothstep(0., .12, R - length(pb)));
      } } }
  o = vec4(min(c, vec3(30.)), prof);
}`;
  const FS_HIST = ENTETE + `
in vec2 vUv; out vec4 o; uniform sampler2D uS, uP; uniform vec3 uOeil, uDr, uHa, uAv; uniform vec4 uCh; uniform mat4 uVPa; uniform float uA;
void main(){ vec4 s = texture(uS, vUv); vec3 c = s.rgb / (1. + max(s.r, max(s.g, s.b))); vec2 q = vUv * 2. - 1. - uCh.zw; vec3 d = normalize(uAv + uDr * q.x * uCh.x + uHa * q.y * uCh.y);
  vec4 h = uVPa * vec4(uOeil + d * s.a, 1.); vec2 uv = h.xy / h.w * .5 + .5; float a = uA; if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1. || h.w <= 0.) a = 1.;
  vec3 p = texture(uP, clamp(uv, 0., 1.)).rgb; c = mix(p, c, a); if (!(c.r >= 0. && c.g >= 0. && c.b >= 0.)) c = vec3(0.); o = vec4(c, 1.); }`;
  const FS_SERRE = ENTETE + `in vec2 vUv; out vec4 o; uniform sampler2D uS; void main(){ vec3 c = max(texture(uS, vUv).rgb, 0.); c /= 1. + max(c.r, max(c.g, c.b)); if (!(c.r >= 0. && c.g >= 0. && c.b >= 0.)) c = vec3(0.); o = vec4(c, 1.); }`;
  const FS_SORTIE = ENTETE + `in vec2 vUv; out vec4 o; uniform sampler2D uS, uS2; uniform float uM; void main(){ vec3 c = mix(texture(uS, vUv).rgb, texture(uS2, vUv).rgb, uM); o = vec4(c / max(.03, 1. - max(c.r, max(c.g, c.b))), 1.); }`;
  /* courbe de film douce qui garde la teinte des métaux colorés */
  const FS_TIRAGE = ENTETE + HASARD + `in vec2 vUv; out vec4 o; uniform sampler2D uS, uB; uniform float uExpo, uGrain;
float ep(float x){ return x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14); }
void main(){ vec3 c = max(texture(uS, vUv).rgb, 0.) + texture(uB, vUv).rgb * .030; c *= uExpo * 1.0; float m = max(1e-5, max(c.r, max(c.g, c.b)));
  vec3 t = c * (ep(m) / m), k = vec3(ep(c.r), ep(c.g), ep(c.b)); c = mix(t, k, .35 + .5 * smoothstep(.8, 6., m)); vec2 v = vUv - .5; c *= 1. - .55 * dot(v, v);
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); o = vec4(c + (h12(gl_FragCoord.xy + uGrain) - .5) / 255., 1.); }`;

  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  /* caméra : œil, cible, champ vertical, aspect, décalage de l'image, œil décalé dans la pupille et sous-pixel */
  function camera(o) {
    const oeil = o.oeil, z = unit([oeil[0] - o.cible[0], oeil[1] - o.cible[1], oeil[2] - o.cible[2]]), x = unit(croix([0, 1, 0], z)), y = croix(z, x);
    const ty = Math.tan(o.fov / 2), tx = ty * o.aspect, foyer = o.foyer || Math.hypot(oeil[0] - o.cible[0], oeil[1] - o.cible[1], oeil[2] - o.cible[2]);
    const lx = o.lentille ? o.lentille[0] : 0, ly = o.lentille ? o.lentille[1] : 0;
    const e = [0, 1, 2].map((i) => oeil[i] + x[i] * lx + y[i] * ly);
    const dx = (o.decalage ? o.decalage[0] : 0) + (o.sous ? o.sous[0] : 0) + lx / (foyer * tx), dy = (o.decalage ? o.decalage[1] : 0) + (o.sous ? o.sous[1] : 0) + ly / (foyer * ty);
    const p = 0.1, l = 60, P = [1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, -dx, -dy, (l + p) / (p - l), -1, 0, 0, 2 * l * p / (p - l), 0];
    const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -scal(x, e), -scal(y, e), -scal(z, e), 1], vp = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * V[c * 4 + k]; vp[c * 4 + r] = s; }
    return { vp, oeil: e, droite: x, haut: y, avant: z.map((v) => -v), ch: [tx, ty, dx, dy], foyer };
  }
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

  /* La suite d'images, commune aux deux dessins.
     En mouvement : chaque image s'ajoute à la mémoire, recalée selon la profondeur. Au repos : l'image finie est GARDÉE et
     l'on n'en calcule qu'une autre, par petites touches (24 en 7 s), sous la lampe un peu déplacée ; on passe doucement de
     l'une à l'autre. L'image vit, pour un calcul lourd toutes les 0,3 s au lieu de 30 par seconde. */
  const TOUCHES = 24, PERIODE = 7;
  class Suite {
    constructor(C) { this.C = C; this.noir = null; this.niveau = 'normal'; this.lourds = 0; }
    naitreSuite() {
      const C = this.C; this.PS = { hist: C.programme(null, FS_HIST, 'jardin mémoire'), serre: C.programme(null, FS_SERRE, 'jardin serre'), sortie: C.programme(null, FS_SORTIE, 'jardin sortie'), tirage: C.programme(null, FS_TIRAGE, 'jardin tirage') };
      this.noir = C.texture(1, 1, { donnees: new Uint8Array([0, 0, 0, 255]) }); this.w = this.h = 0; this.cibles = []; this.compte = 0; this.rep = null; this.neuf = true; this.vues = 0; this.vpA = null;
      this.T = window.TIRAGE ? window.TIRAGE.creer(C, { niveaux: 5 }) : null;
    }
    tailleSuite(w, h, prof) {
      const C = this.C; for (const c of this.cibles) C.liberer(c); this.w = w; this.h = h; this.scene = C.cible(w, h, { format: 'rgba16f', profondeur: !!prof });
      this.hist = [0, 1, 2].map(() => C.cible(w, h, { format: 'rgba16f' })); this.net = C.cible(w, h, { format: 'rgba16f' }); this.cibles = [this.scene, ...this.hist, this.net]; if (this.T) this.T.taille(w, h); this.neuf = true; this.rep = null;
    }
    camera(o, i, n) {
      const w = this.w, h = this.h, r = Math.sqrt(halton(i, 2)) * (o.pupille || 0), a = halton(i, 3) * 6.2832, base = Object.assign({ aspect: w / h }, o.vue);
      return { net: camera(base), cam: camera(Object.assign({}, base, { lentille: [r * Math.cos(a), r * Math.sin(a)], sous: [(halton(i, 5) - 0.5) * 2.4 / w, (halton(i, 7) - 0.5) * 2.4 / h] })) };
    }
    /* o.repos : la vue et la matière sont posées */
    dessiner(o, sortie) {
      const C = this.C, gl = C.gl; if (C.perdu || !this.w) return; let a, b, m = 0; if (this.neuf) this.rep = null; this.preparer(o);
      if (o.repos && !this.neuf && (this.rep || this.vues >= 26)) {
        let R = this.rep; const pose = R && R.n < TOUCHES && (o.t - R.dernier) >= PERIODE / TOUCHES * 0.86;
        if (R && !pose && o.t - this.tMontre < 0.09 && !sortie) { this.tDer = o.t; return; }      // le fondu est si lent que dix images par seconde suffisent ; entre deux, l'écran garde la sienne
        if (!R) R = this.rep = { A: this.hist[0], B: this.hist[0], C: this.hist[1], libre: this.hist[2], t0: o.t - PERIODE, n: 0, o, dernier: -9 };
        if (R.n < TOUCHES && (o.t - R.dernier) >= PERIODE / TOUCHES * 0.86) {
          if (!R.n) R.o = o; R.dernier = o.t; const v = this.camera(R.o, R.n + 1); this.peindre(R.o, v.cam, v.net); this.lourds++;
          gl.enable(gl.BLEND); const p = 1 / (R.n + 1); gl.blendColor(p, p, p, p); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); C.versCible(R.C); gl.disable(gl.DEPTH_TEST); C.utiliser(this.PS.serre, { uS: this.scene }); C.plein(); gl.disable(gl.BLEND); R.n++;
        }
        if (R.n >= TOUCHES && o.t - R.t0 >= PERIODE) { const vieux = R.A; R.A = R.B; R.B = R.C; R.C = vieux === R.A ? R.libre : vieux; R.n = 0; R.t0 = o.t; }
        const x = Math.max(0, Math.min(1, (o.t - R.t0) / PERIODE)); a = R.A; b = R.B; m = x * x * (3 - 2 * x);
      } else {
        if (this.rep) { // réveil : l'image montrée devient la mémoire
          const R = this.rep, x = Math.max(0, Math.min(1, (this.tDer - R.t0) / PERIODE)), pris = x > 0.5 ? R.B : R.A; this.hist.sort((u, v) => (u === pris ? -1 : v === pris ? 1 : 0)); this.rep = null; }
        const v = this.camera(o, this.compte++ % 32 + 1), n = v.net; this.peindre(o, v.cam, n); this.lourds++; const p = this.hist[0], e = this.hist[1]; this.vues = this.neuf || (o.alpha > 0.2 && !o.repos) ? 1 : this.vues + 1; const al = o.exact ? o.alpha : o.repos ? Math.max(1 / this.vues, 0.03) : o.alpha || 0.1;
        C.passe(this.PS.hist, e, { uS: this.scene, uP: p, uOeil: n.oeil, uDr: n.droite, uHa: n.haut, uAv: n.avant, uCh: n.ch, uVPa: this.vpA || n.vp, uA: this.neuf ? 1 : al }); this.hist[0] = e; this.hist[1] = p; this.vpA = n.vp; this.neuf = false; a = b = e;
      }
      this.tDer = this.tMontre = o.t; C.passe(this.PS.sortie, this.net, { uS: a, uS2: b, uM: m }); const halo = this.T ? this.T.halo(this.net, { seuil: [0.6, 2.5] }) : this.noir;
      C.passe(this.PS.tirage, sortie || null, { uS: this.net, uB: halo, uExpo: o.expo || 1, uGrain: 0 });
    }
    preparer() { /* selon le dessin */ }
  }

  const NMAX = 32, TUILE = 112, COL = 16;
  class Rendu extends Suite {
    constructor(C, niveau) { super(C); this.niveau = niveau || 'normal'; this.foret = this.bois = null; this.naitre(); }
    naitre() {
      const C = this.C, gl = C.gl, B = CR.bismuth, eco = this.niveau === 'eco'; this.naitreSuite();
      this.P = {
        piece: C.programme(null, PIECE, 'bismuth pièce'), barre: C.programme(VS_BARRE, FS_BARRE(false, eco), 'bismuth barre'), leger: C.programme(VS_BARRE, FS_BARRE(true), 'bismuth reflet'),
        prof: C.programme(VS_BARRE, FS_PROF, 'bismuth profondeur'), carte: C.programme(VS_CARTE, FS_CARTE, 'bismuth carte'), fond: C.programme(null, FS_FOND, 'bismuth fond')
      };
      this.film = C.texture(B.FILM.l, B.FILM.h, { format: 'rgba16f', donnees: B.film() });
      this.J = C.texture(B.JN, 1, { format: 'rgba16f', donnees: B.J });
      this.carte = C.cible(COL * TUILE, Math.ceil(NMAX * 6 / COL) * TUILE, { format: 'rg16f', filtre: 'proche', profondeur: true });
      this.dv = new Float32Array(8 * NMAX * 4); this.donnees = C.texture(8, NMAX, { format: 'rgba32f', filtre: 'proche', donnees: this.dv });
      this.pieces = {}; this.dans = C.instances(12, [4, 4, 4], 4096, 30); this.dehors = C.instances(12, [4, 4, 4], 2048, 30); this.version = -1; this.amas = null; this.refait = -9;
      this.ms = null; this.maxMS = eco ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0); this.table = C.texture(1, 1, { donnees: new Uint8Array([110, 80, 55, 255]) }); if (this.iF || this.iB) this.images(this.iF, this.iB);
    }
    images(foret, bois) { const C = this.C; this.iF = foret; this.iB = bois; if (foret) this.foret = C.texture(0, 0, { source: foret, mip: true }); if (bois) this.table = C.texture(0, 0, { source: bois, mip: true, repete: true, aniso: true }); for (const k in this.pieces) C.liberer(this.pieces[k]); this.pieces = {}; this.rep = null; }
    piece(soir) {
      const k = soir ? 'soir' : 'aube';
      if (!this.pieces[k]) {
        const C = this.C, gl = C.gl, t = C.cible(1024, 512, { format: 'rgba16f', repete: true }); C.passe(this.P.piece, t, { uSoir: soir ? 1 : 0, uForet: this.foret || this.noir, uAForet: this.foret ? 1 : 0 });
        gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.pieces[k] = t;
      }
      return this.pieces[k];
    }
    taille(w, h) {
      if (w === this.w && h === this.h) return;
      const C = this.C, gl = C.gl; if (this.ms) { gl.deleteFramebuffer(this.ms.f); gl.deleteRenderbuffer(this.ms.c); gl.deleteRenderbuffer(this.ms.d); this.ms = null; }
      this.tailleSuite(w, h, true); const q = this.niveau === 'eco' ? 3 : 2; this.reflet = C.cible(Math.ceil(w / q), Math.ceil(h / q), { format: 'rgba16f', profondeur: true }); this.cibles.push(this.reflet);
      if (this.maxMS >= 2) {
        const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.maxMS, gl.RGBA16F, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.maxMS, gl.DEPTH_COMPONENT24, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) this.ms = { f, c, d }; else { gl.deleteFramebuffer(f); gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); while (gl.getError()) { /* vidé */ } }
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
    }
    tirer(I, n) { if (!I.n) return; const g = I.gl; g.bindVertexArray(I.vao); g.drawArraysInstanced(g.TRIANGLES, 0, n, I.n); g.bindVertexArray(null); }
    charger(amas) {
      const C = this.C, gl = C.gl, bas = amas.enfonce || 0, change = this.amas !== amas || this.version !== amas.version;
      if (!change && bas === this.bas) return; if (change && this.amas === amas && this.compte - this.refait < 3 && !amas.fini) return;      // un escalier qui pousse : une image sur trois suffit
      amas.cristaux.forEach((c, i) => {
        const k = Math.floor(c.n) + 1, j = i * 32, b = (f) => amas.bord(c, f, k), D = this.dv; D.set([...c.M[0], c.pos[0], ...c.M[1], c.pos[1] - bas, ...c.M[2], c.pos[2]], j);
        const m = [(b(0) - b(1)) / 2, (b(2) - b(3)) / 2, (b(4) - b(5)) / 2], e = c.n < 1 ? [0, 0, 0] : [(b(0) + b(1)) / 2, (b(2) + b(3)) / 2, (b(4) + b(5)) / 2]; D.set([...m, 0, ...e, c.n < 1 ? 1 : Math.max(...[0, 1, 2, 3, 4, 5].map(b)) * 1.01 + 0.001], j + 12);
        D.set([0, 1, 2].map((x) => c.pos[x] - (x === 1 ? bas : 0) + m[0] * c.M[0][x] + m[1] * c.M[1][x] + m[2] * c.M[2][x]).concat(Math.hypot(...e) + 0.001), j + 20);
      });
      C.envoyer(this.donnees, this.dv); this.bas = bas; if (!change) return;
      this.refait = this.compte; this.amas = amas; this.version = amas.version; const I = this.dans, X = this.dehors; I.vider(); X.vider();
      amas.barres((b, x) => { const T = x ? X : I, k = T.place(); T.data.set(b, k); }); I.envoyer(); X.envoyer();
      C.versCible(this.carte); gl.clearColor(0, 8, 0, 1); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
      C.utiliser(this.P.carte, { uDon: this.donnees, uGrille: [COL, Math.ceil(NMAX * 6 / COL), 0, 0] }); this.tirer(I, 6); this.tirer(X, 6); gl.disable(gl.DEPTH_TEST);
    }
    /* o : { amas, vue:{oeil,cible,fov,decalage,foyer}, bain:{y,r,fige,bord}, temps:[horloge, début, durée, haut], soir, lampe:[x,y,z,cos], lampeC, pupille, expo, alpha, t, oxyde, repos } */
    preparer(o) { this.charger(o.amas); this.laPiece = this.piece(o.soir); }
    peindre(o, cam) {
      const C = this.C, gl = C.gl, w = this.w, h = this.h;
      const com = { uPiece: this.laPiece, uFilm: this.film, uJ: this.J, uLampe: o.lampe || [0, 1, 0, 2], uLampeC: o.lampeC || [0, 0, 0], uBain: [o.bain.y, o.bain.r, o.bain.fige, o.bain.bord], uTemps: o.temps, uKox: CR.bismuth.KOX, uJmax: CR.bismuth.JMAX, uOxyde: o.oxyde == null ? 1 : o.oxyde };
      const cri = { uDon: this.donnees, uVP: cam.vp, uBainV: [o.bain.y, 0, 0, 0], uOeil: cam.oeil }, tout = () => { this.tirer(this.dans, 24); this.tirer(this.dehors, 30); };
      gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clearDepth(1);
      // 1. le reflet des cristaux dans le bain
      C.versCible(this.reflet); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
      C.utiliser(this.P.leger, Object.assign({}, com, cri, { uMiroir: 1 })); tout();
      // 2. la scène
      const f = this.ms ? this.ms.f : this.scene.f; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
      C.utiliser(this.P.fond, Object.assign({}, com, { uOeil: cam.oeil, uDr: cam.droite, uHa: cam.haut, uAv: cam.avant, uCh: cam.ch, uReflet: this.reflet, uVPn: cam.vp, uT: o.t || 0, uFlou: 4.3, uForet: this.foret || this.noir, uAForet: this.foret ? 1 : 0, uBois: this.table, uSoir: o.soir ? 1 : 0 })); C.plein();
      gl.enable(gl.DEPTH_TEST); gl.colorMask(false, false, false, false);
      C.utiliser(this.P.prof, Object.assign({}, cri, { uMiroir: 0, uBain: com.uBain })); tout(); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.depthFunc(gl.EQUAL);
      C.utiliser(this.P.barre, Object.assign({}, com, cri, { uMiroir: 0, uH: this.carte, uTuile: [COL, TUILE, 0], uNb: o.amas.cristaux.length })); tout();
      gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.DEPTH_TEST);
      if (this.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.scene.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    }
    get programmesSains() { return Object.values(this.P).every(Boolean) && Object.values(this.PS).every(Boolean); }
    get barresTirees() { return this.dans.n + this.dehors.n; }
  }
  CR.bismuthRendu = { Rendu, Suite, camera, ENTETE, HASARD, DECOR, halton };
})(window.CR);

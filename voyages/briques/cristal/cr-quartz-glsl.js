/* Le Cristal · le quartz, nuanceurs (voir CONTRAT.md), employés par cr-quartz-rendu.js.
   La carte graphique trouve la première face (maillage exact de chaque polyèdre), puis chaque pixel continue le rayon DANS le cristal :
   réfraction, réflexions internes, couleur prise le long du trajet selon l'âge de la matière traversée, voiles et racine laiteuse,
   sortie vers la cabane ou vers les cristaux voisins.
   FIN : 0 la cavité vue de son centre (pour les reflets) · 1 vue en mouvement · 2 vue posée (vrais voisins, accumulation).
   CUBE : 0 le quartz (et la glace), 1 les cristaux cubiques (fluorite, pyrite). */
(function (CR) {
  'use strict';
  const X = CR.quartzGLSL = {};
  X.TETE = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp samplerCube;\n';
  X.PLEIN = '#version 300 es\nout vec2 vUv;\nvoid main(){ vec2 p = gl_VertexID == 0 ? vec2(-1.) : (gl_VertexID == 1 ? vec2(3., -1.) : vec2(-1., 3.)); vUv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';

  /* ── la cabane : la fenêtre du rebord et son mur (une seule image floue, réduite), le rebord de vieux chêne, le poêle, la lampe ── */
  X.MONDE = `
uniform mat4 uM; uniform vec3 uLampe, uLampeC; uniform float uLampeR, uLampeI, uAube, uAmb, uUV; uniform vec2 uLueur; uniform sampler2D uBruit, uBois, uDecor;
const float ZF = -3.6;      // le mur de la fenêtre
vec4 bruit(vec2 p){ return texture(uBruit, p); }
vec3 lampe(vec3 o, vec3 d){ vec3 L = uLampe - o; float b = dot(L, d); if (b < 0.) return vec3(0.); float e = length(L - b * d);
  return uLampeC * uLampeI * (1. - smoothstep(uLampeR * .75, uLampeR * 1.25, e) + uLueur.x * exp(-min(e * e / uLueur.y, 30.))); }
vec3 mur(vec2 q, float flou){ vec2 u = vec2((q.x + .9) / 18. + .5, .668 - q.y / 10.125); vec3 c = textureLod(uDecor, clamp(u, .002, .998), flou).rgb; c *= c; vec2 w = abs(u - vec2(.5005, .322)), z = vec2(.004 + .004 * flou, .006 + .006 * flou);
  vec2 h = smoothstep(vec2(.0156, .0161) - z * .5, vec2(.0156, .0161) + z, w) * (1. - smoothstep(vec2(.338, .277) - z, vec2(.338, .277) + z * .5, w)); float v = h.x * h.y;   // les quatre carreaux
  vec2 b = abs(u - .5); return c * mix(.50, 1.75, v) * uAube * (1. - smoothstep(.49, .62, max(b.x, b.y))); }
vec3 boisDe(vec2 q, float flou){ vec3 b = textureLod(uBois, q * .235 + vec2(.31, .12), flou).rgb; return b * b * vec3(.62, .60, .60); }
vec3 surBois(vec3 p){  // ce que le rebord reçoit : l'aube par la fenêtre, le poêle à droite, la lampe
  vec3 L = uLampe - p; float r2 = max(dot(L, L), .05), z = p.z - ZF; return uLampeC * min(uLampeI * uLampeR * uLampeR * 2.2 * max(L.y, 0.) / (r2 * sqrt(r2)), 2.) + uAube * vec3(.30, .50, .95) * (.42 + 1.5 * exp(-z * .42)) + vec3(1., .36, .10) * .55 * smoothstep(1., 7., p.x + .25 * p.z) + vec3(.012); }
vec3 piece(vec3 o, vec3 d){
  vec3 c = mix(vec3(.007, .006, .008), vec3(.022, .016, .013), d.y * .5 + .5); float po = max(0., dot(d, normalize(vec3(.92, .14, .36))));
  c += vec3(1., .40, .11) * (.05 * po * po * po + 3. * smoothstep(.988, .996, po));
  if (d.z < -.02){ float t = (ZF - o.z) / d.z; vec3 q = o + t * d; if (q.y > -.2) c += mur(q.xy, 2.5); }
  if (d.x < -.05){ float t = (-6.2 - o.x) / d.x; vec3 q = o + t * d; vec2 w = abs((q.zy - vec2(1.2, 2.9)) / vec2(1.5, 1.7)); c += uAube * vec3(.36, .56, 1.) * 1.2 * smoothstep(1.02, .96, 0.) * (1. - smoothstep(.96, 1.04, max(w.x, w.y))) * smoothstep(.02, .06, w.x); }
  if (d.y > .05){ float t = (6.4 - o.y) / d.y; vec2 w = abs(((o + t * d).xz - vec2(1.1, 1.6)) / vec2(2.3, 1.5)); c += uAube * vec3(.58, .76, 1.) * 3.2 * (1. - smoothstep(.97, 1.03, max(w.x, w.y))) * smoothstep(.02, .06, w.x) * smoothstep(.03, .08, w.y); }   // lucarne : la clarté de la neige
  if (d.y < 0.){ float t = -o.y / d.y; vec3 q = o + t * d; if (q.z > ZF) c = mix(c, boisDe(q.xz, 1.5) * surBois(vec3(q.x, 0., q.z)) * (1. - .9 * smoothstep(4., 11., length(q.xz))), smoothstep(0., .05, -d.y)); }
  return c;
}
vec3 monde(vec3 oG, vec3 dG){ vec3 o = (uM * vec4(oG, 1.)).xyz, d = mat3(uM) * dG; return piece(o, d) + lampe(o, d); }
`.replace('* smoothstep(1.02, .96, 0.) ', '');

  X.PIERRE = `
uniform samplerCube uForme; uniform vec4 uCoupe, uFente; uniform float uOuvert, uDedans, uT, uDuree, uSeul; uniform vec3 uLG, uFG;
const float PI = 3.14159265;
vec4 forme(vec3 d){ return textureLod(uForme, d, 0.); }   // rayon de la cavité, de la pierre, épaisseur de la croûte
// ce qui passe par l'ouverture de la moitié : 1 si le rayon p→d sort par la coupe, à l'intérieur du bord de la cavité
float jour(vec3 p, vec3 d, float flou){
  if (uSeul > .5) return 1.;
  if (uOuvert < .5) return 0.;
  float c = dot(uCoupe.xyz, d); if (c < 1e-3) return 0.;
  float ep = uCoupe.w - dot(uCoupe.xyz, p), t = max(0., ep / c); vec3 q = p + t * d; float r = max(length(q), 1e-4), w = .015 + flou * t;
  return max(1. - smoothstep(-w, w, r - forme(q / r).r), exp(-max(ep, 0.) * 11.) * .85) * smoothstep(0., .12, c);   // la tranche polie laisse aussi entrer la lumière
}
// dans la pierre refermée : la fente laisse passer une lame d'aube, que les racines des cristaux boivent
vec3 fente(vec3 p){ if (uDedans < .5) return vec3(0.); float s = abs(dot(uFente.xyz, p) - uFente.w), r = length(p); return vec3(.20, .42, 1.) * uAube * (1.5 * exp(-s * 34.) * smoothstep(.40, .74, r) + .10 * exp(-s * 7.)); }
`;

  X.CRISTAL = `
uniform sampler2D uCri, uVoile; uniform samplerCube uSonde; uniform vec3 uSigma, uSigma2, uLaitC, uMetalC; uniform float uTeinte, uLait, uIris, uIndice, uMetal, uSym; uniform vec4 uSecret;
const float S = .785736, C = .618555, INF = 1e9, R3 = .57735027;
const vec2 H = vec2(.5, .8660254);
vec4 tx(int i){ return texelFetch(uCri, ivec2(i & 511, i >> 9), 0); }
vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 tor(vec4 q, vec3 v){ return v + 2. * cross(-q.xyz, cross(-q.xyz, v) + q.w * v); }
float fresnel(float c, float n){ c = clamp(c, 0., 1.); float g = n * n - 1. + c * c; if (g <= 0.) return 1.; g = sqrt(g); float a = (g - c) / (g + c), b = (c * (g + c) - 1.) / (c * (g - c) + 1.); return min(1., .5 * a * a * (1. + b * b)); }
#if CUBE
#define VB vec4
vec3 axes(vec3 p){ return p; }
vec4 diag(vec3 p){ return R3 * vec4(p.x + p.y + p.z, p.x + p.y - p.z, p.x - p.y + p.z, p.y + p.z - p.x); }
vec3 dg(int k){ return R3 * (k == 0 ? vec3(1.) : k == 1 ? vec3(1., 1., -1.) : k == 2 ? vec3(1., -1., 1.) : vec3(-1., 1., 1.)); }
vec3 normale(int k){ if (k < 6){ vec3 n = vec3(0.); n[k % 3] = k < 3 ? 1. : -1.; return n; } if (k > 11) return k == 12 ? dg(3) : -dg(3); return k < 9 ? dg(k - 6) : -dg(k - 9); }
#else
#define VB vec3
vec3 axes(vec3 v){ return vec3(v.x, dot(v.xy, H), dot(v.xy, vec2(-H.x, H.y))); }
vec3 normale(int k){ if (k > 11) return vec3(0., 0., k == 12 ? -1. : 1.); int j = k % 6; float s = j < 3 ? 1. : -1.; j %= 3; vec2 u = s * (j == 0 ? vec2(1., 0.) : j == 1 ? H : vec2(-H.x, H.y)); return k < 6 ? vec3(u, 0.) : vec3(S * u, C); }
#endif
struct Cri { vec3 p; vec4 q; vec3 a0, a1; VB b0, b1; float t0, tip, hb, tau, graine, lait, teinte, fiss, bas, genre, dessus, indice; };
Cri lire(int i){ i *= 8; Cri c; vec4 a = tx(i), b = tx(i + 2), d = tx(i + 3), e = tx(i + 4), f = tx(i + 5), g = tx(i + 6), h = tx(i + 7);
  c.p = a.xyz; c.t0 = a.w; c.q = tx(i + 1); float s = clamp((uT - a.w) / e.w, .001, 1.); c.tau = e.w * s; c.genre = h.y; c.indice = uIndice; c.dessus = INF;
  c.a0 = b.xyz * s; c.tip = b.w * s; c.a1 = d.xyz * s; c.hb = max(d.w * s, .003); c.graine = f.w; c.lait = g.x; c.teinte = g.y; c.fiss = g.z; c.bas = g.w * s;
#if CUBE
  c.b0 = vec4(e.xyz, h.z) * s; c.b1 = vec4(f.xyz, h.w) * s;
#else
  c.b0 = e.xyz * s; c.b1 = f.xyz * s; c.dessus = h.z * s; if (h.w > 1.) c.indice = h.w;
#endif
  return c; }
// âge relatif de la matière au point local (1 = la peau), et secteur : 1 sous une face r (ou d'octaèdre), 0 ailleurs
float age(Cri c, vec3 l, out float sect){
#if CUBE
  vec3 m = max(l / c.a0, -l / c.a1); vec4 w = diag(l), o = max(w / c.b0, -w / c.b1); float a = max(m.x, max(m.y, m.z)), b = max(max(o.x, o.y), max(o.z, o.w)); sect = smoothstep(-.03, .03, b - a); return max(a, b);
#else
  vec3 u = axes(l), m = max(u / c.a0, -u / c.a1), p = (S * u + C * l.z) / c.b0, n = (C * l.z - S * u) / c.b1;
  float r = max(max(p.x, p.z), n.y), z = max(max(n.x, n.z), p.y), mm = max(m.x, max(m.y, m.z)); sect = smoothstep(-.03, .03, r - max(z, mm)); return max(max(r, z), mm);
#endif
}
// sortie du polyèdre depuis l'intérieur : distance et normale (locales)
float fuite(Cri c, vec3 o, vec3 d, float fond, out vec3 n, out int face){
  vec3 u = axes(o), v = axes(d), sg = step(0., v) * 2. - 1., t = (mix(c.a1, c.a0, step(0., v)) - sg * u) / max(abs(v), 1e-5); float m = INF; face = 12;
  if (t.x < m){ m = t.x; face = v.x > 0. ? 0 : 3; } if (t.y < m){ m = t.y; face = v.y > 0. ? 1 : 4; } if (t.z < m){ m = t.z; face = v.z > 0. ? 2 : 5; }
#if CUBE
  vec4 w = diag(o), k = diag(d), s4 = step(0., k) * 2. - 1., q = (mix(c.b1, c.b0, step(0., k)) - s4 * w) / max(abs(k), 1e-5);
  if (q.x < m){ m = q.x; face = k.x > 0. ? 6 : 9; } if (q.y < m){ m = q.y; face = k.y > 0. ? 7 : 10; } if (q.z < m){ m = q.z; face = k.z > 0. ? 8 : 11; } if (q.w < m){ m = q.w; face = k.w > 0. ? 12 : 13; }
#else
  vec3 w = S * u + C * o.z, wv = S * v + C * d.z, x = -S * u + C * o.z, xv = -S * v + C * d.z;
  vec3 p = mix(vec3(INF), (c.b0 - w) / max(wv, 1e-5), step(1e-5, wv)), q = mix(vec3(INF), (c.b1 - x) / max(xv, 1e-5), step(1e-5, xv));
  if (p.x < m){ m = p.x; face = 6; } if (p.y < m){ m = p.y; face = 7; } if (p.z < m){ m = p.z; face = 8; }
  if (q.x < m){ m = q.x; face = 9; } if (q.y < m){ m = q.y; face = 10; } if (q.z < m){ m = q.z; face = 11; }
  if (d.z < -1e-5){ float b = (fond - o.z) / d.z; if (b < m){ m = b; face = 12; } } else if (d.z > 1e-5){ float b = (c.dessus - o.z) / d.z; if (b < m){ m = b; face = 13; } }
#endif
  n = normale(face); return max(m, 0.);
}
// distance (positive) du point aux faces ; face f exclue
int proche(Cri c, vec3 l, int f, out float m){ m = INF; int k = f < 0 ? 0 : f; vec3 u = axes(l), a = abs(c.a0 - u), b = abs(c.a1 + u);
#if CUBE
  vec4 w = diag(l), r = abs(c.b0 - w), z = abs(c.b1 + w); if (f != 12 && r.w < m){ m = r.w; k = 12; } if (f != 13 && z.w < m){ m = z.w; k = 13; }
#else
  vec3 r = abs(c.b0 - S * u - C * l.z), z = abs(c.b1 + S * u - C * l.z); if (f != 13 && c.dessus - l.z < m){ m = c.dessus - l.z; k = 13; }
#endif
  for (int i = 0; i < 3; i++){ if (i != f && a[i] < m){ m = a[i]; k = i; } if (i + 3 != f && b[i] < m){ m = b[i]; k = i + 3; } if (i + 6 != f && r[i] < m){ m = r[i]; k = i + 6; } if (i + 9 != f && z[i] < m){ m = z[i]; k = i + 9; } }
  return k; }
vec3 teinteDe(Cri c, vec3 l, vec3 d){   // absorption par unité de longueur, au point l
  float sect, a = age(c, l, sect), t = clamp((c.t0 + a * c.tau) / uDuree, 0., 1.);
#if CUBE
  float b = smoothstep(-.25, .25, sin(t * 44. + 2. * sin(t * 17. + c.graine)) + .9 - 1.6 * smoothstep(.55, .8, t));   // rubans parallèles aux faces : violet, vert, presque clair
  return mix(uSigma, uSigma2, b) * uTeinte * (.25 + .75 * smoothstep(.15, .9, t)) * (.6 + .7 * c.teinte) + vec3(.25);
#else
  // couleur venue à la fin, en bandes biseautées parallèles aux faces ; un ou deux fantômes plus sombres
  float g = (bruit(l.xy * 1.3 + l.z * .9 + c.graine).r - .5) * .12, u = t + g * .35, v = smoothstep(.42, .95, t + g);
  v *= .80 + .20 * sin(t * 47. + 2.3 * sin(t * 19.)); v += .30 * (1. - smoothstep(0., .022, abs(u - .60 - .08 * c.teinte))) + .55 * (1. - smoothstep(0., .030, abs(u - .80))) - .35 * (1. - smoothstep(0., .02, abs(u - .885))) * v;
  v = max(v, 0.) * mix(.30, 1., sect) * (.55 + .9 * c.teinte) * uTeinte;
  return mix(uSigma, uSigma2, d.z * d.z) * v + vec3(.25, .22, .2);       // dichroïsme : la teinte tourne un peu avec l'axe
#endif
}
float voiles(Cri c, vec3 l){ return smoothstep(.10, .55, texture(uVoile, vec2(l.x + l.y * .7, l.z) * 1.1 + c.graine * 7.).r); }
float nuage(Cri c, vec3 l){ float b = bruit(vec2(l.x + l.y, l.z * .8) * 1.7 + c.graine).g, v = texture(uVoile, vec2(l.y - l.x * .6, l.z * .7) * 1.5 + c.graine * 3.).r; return .12 + 1.5 * b * b + .9 * smoothstep(.08, .5, v); }
vec3 eclaire(vec3 p){   // lumière qui arrive en un point de la cavité (matière laiteuse : pas d'orientation)
  vec3 L = uLG - p; float r2 = dot(L, L) + (uDedans > .5 ? .055 : .012), v = uDedans > .5 ? 1. : jour(p, L / sqrt(r2), .22);
  vec3 F = normalize(uFG - p); float w = jour(p, F, .7) * (1. + .9 * uDedans);
  return uLampeC * uLampeI * uLampeR * uLampeR * .85 / r2 * v + uAube * vec3(.34, .50, .86) * .42 * w + vec3(uAmb) * vec3(1., .72, 1.15) + fente(p);
}
vec3 couche(float c, float e){ vec3 f = 4. * PI * e * c / vec3(620., 540., 455.); return .5 - .5 * cos(f); }   // lame mince : e en nm, c = cosinus
// un flocon à six branches, dessiné par repliement (la surprise : un cristal en creux dans une inclusion)
float flocon(vec2 p){ float a = atan(p.y, p.x); a = abs(mod(a + PI / 6., PI / 3.) - PI / 6.); float r = length(p); vec2 q = r * vec2(cos(a), sin(a)); if (r > 1.) return 0.;
  float m = q.y - .035 * (1.1 - q.x); for (int i = 0; i < 4; i++){ float x = .28 + .18 * float(i), l = .30 - .055 * float(i); vec2 w = q - vec2(x, 0.); float s = dot(w, vec2(.5, .8660254)); m = min(m, max(abs(dot(w, vec2(-.8660254, .5))) - .020, max(-s, s - l))); }
  m = min(m, r * cos(a) - .15); return 1. - smoothstep(0., .016, m); }
#if FIN == 2
// ── la grille : le prochain cristal sur le chemin ──
uniform highp usampler2D uTete, uListe; uniform int uCote; uniform float uB;
uint graineA; float hasard(){ graineA = graineA * 747796405u + 2891336453u; uint w = ((graineA >> ((graineA >> 28u) + 4u)) ^ graineA) * 277803737u; w = (w >> 22u) ^ w; return float(w) * 2.3283064365386963e-10; }
void semer(float s){ graineA = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(s) * 26699u + 1u; }
bool croise(int i, vec3 O, vec3 D, float tmax, out float t){
  int k = i * 8; vec4 a = tx(k), e = tx(k + 4), g = tx(k + 7); if (uT <= a.w) return false; float s = clamp((uT - a.w) / e.w, .001, 1.); vec3 L = a.xyz - O; float b = dot(L, D); if (dot(L, L) - b * b > g.x * g.x * s * s) return false;
  vec4 q = tx(k + 1), f = tx(k + 5); vec3 o = tor(q, -L), d = tor(q, D), a0 = tx(k + 2).xyz * s, a1 = tx(k + 3).xyz * s;
  vec3 u = axes(o), v = axes(d); v = mix(v, vec3(1e-6), lessThan(abs(v), vec3(1e-6)));
  vec3 t1 = (-a1 - u) / v, t2 = (a0 - u) / v, mn = min(t1, t2), mx = max(t1, t2); float en = max(mn.x, max(mn.y, mn.z)), ex = min(mx.x, min(mx.y, mx.z)); if (en > ex) return false;
#if CUBE
  vec4 w = diag(o), z = diag(d); z = mix(z, vec4(1e-6), lessThan(abs(z), vec4(1e-6))); vec4 p1 = (-vec4(f.xyz, g.w) * s - w) / z, p2 = (vec4(e.xyz, g.z) * s - w) / z, pn = min(p1, p2), px = max(p1, p2);
  en = max(en, max(max(pn.x, pn.y), max(pn.z, pn.w))); ex = min(ex, min(min(px.x, px.y), min(px.z, px.w))); if (en >= ex || en < 1e-4 || en >= tmax) return false;
#else
  vec3 b0 = e.xyz * s, b1 = f.xyz * s, w = S * u + C * o.z, wv = S * v + C * d.z, x = C * o.z - S * u, xv = C * d.z - S * v; wv = mix(wv, vec3(1e-6), lessThan(abs(wv), vec3(1e-6))); xv = mix(xv, vec3(1e-6), lessThan(abs(xv), vec3(1e-6)));
  vec3 p = (b0 - w) / wv, r = (b1 - x) / xv, pe = mix(p, vec3(-INF), greaterThan(wv, vec3(0.))), px = mix(vec3(INF), p, greaterThan(wv, vec3(0.))), re = mix(r, vec3(-INF), greaterThan(xv, vec3(0.))), rx = mix(vec3(INF), r, greaterThan(xv, vec3(0.)));
  en = max(en, max(max(pe.x, max(pe.y, pe.z)), max(re.x, max(re.y, re.z)))); ex = min(ex, min(min(px.x, min(px.y, px.z)), min(rx.x, min(rx.y, rx.z))));
  if (en >= ex || en < 1e-4 || en >= tmax) return false; if (o.z + en * d.z < 0.) return false;
#endif
  t = en; return true;
}
int cherche(vec3 o, vec3 d, float tmax, int moi, out float t){
  t = tmax; int qui = -1; float pas = 2. * uB / float(uCote); vec3 p = (o + uB) / pas; ivec3 c = ivec3(floor(p)); vec3 di = mix(d, vec3(1e-6), lessThan(abs(d), vec3(1e-6)));
  ivec3 st = ivec3(sign(di)); vec3 dt = abs(pas / di), tn = (vec3(c) + step(0., di) - p) * pas / di; float ici = 0.;
  for (int k = 0; k < 48; k++){
    if (any(lessThan(c, ivec3(0))) || any(greaterThanEqual(c, ivec3(uCote))) || ici > t) break;
    int n = (c.z * uCote + c.y) * uCote + c.x; uvec2 h = texelFetch(uTete, ivec2(n % (uCote * uCote), n / (uCote * uCote)), 0).rg;
    for (uint j = 0u; j < h.y && j < 28u; j++){ int m = int(h.x + j), i = int(texelFetch(uListe, ivec2(m & 1023, m >> 10), 0).r); if (i == moi) continue; float e; if (croise(i, o, d, t, e)){ t = e; qui = i; } }
    if (tn.x < tn.y && tn.x < tn.z){ ici = tn.x; tn.x += dt.x; c.x += st.x; } else if (tn.y < tn.z){ ici = tn.y; tn.y += dt.y; c.y += st.y; } else { ici = tn.z; tn.z += dt.z; c.z += st.z; }
  }
  return qui;
}
#endif
vec3 paroi(vec3 p, vec3 d){ // vers la sonde, corrigée de la parallaxe
  float b = dot(p, d), r = .66, k = b * b - dot(p, p) + r * r; return texture(uSonde, k > 0. ? p + (sqrt(k) - b) * d : p + d).rgb; }
int gMoi; float gMarque = 0.;
vec3 lampeG(vec3 p, vec3 d){ return lampe((uM * vec4(p, 1.)).xyz, mat3(uM) * d); }
vec3 metal(float c){ return uMetalC + (1. - uMetalC) * pow(clamp(1. - c, 0., 1.), 5.); }
vec3 sortie(vec3 p, vec3 d, bool fin){    // ce que voit un rayon qui a quitté un cristal
  if (uSeul > .5) return monde(p, d);
  float tc = INF, ouvre = 0.;
  if (uOuvert > .5){ float c = dot(uCoupe.xyz, d); if (c > 1e-3){ tc = max(0., (uCoupe.w - dot(uCoupe.xyz, p)) / c); vec3 q = p + tc * d; float r = max(length(q), 1e-4); ouvre = step(r, forme(q / r).r - .01); } }
#if FIN == 0
  return ouvre > .5 ? monde(p, d) : vec3(uAmb) * vec3(1., .5, 1.3) + (uDedans > .5 ? lampeG(p, d) : vec3(0.));
#else
#if FIN == 2
  if (fin){ float t; int i = cherche(p, d, min(tc, 2.2), gMoi, t);
    if (i >= 0){
      float bl0 = dot(uLG - p, d); if (uDedans > .5 && bl0 > 0. && bl0 < t){ vec3 l = lampeG(p, d); if (l.r > .5) return l; }
      Cri c = lire(i); vec3 x = p + t * d, l = tor(c.q, x - c.p), e = tor(c.q, d), g; float m; int f = proche(c, l, -1, m), f2;
      vec3 n = normale(f); if (uMetal > .5) return metal(max(0., -dot(e, n))) * (paroi(x, rot(c.q, reflect(e, n))) + .12 * eclaire(x));
      float F = fresnel(-dot(e, n), c.indice); vec3 rf = refract(e, n, 1. / c.indice); float s = fuite(c, l - n * 1e-4, rf, c.hb * .3, g, f2); vec3 mi = l + rf * s * hasard(), T = exp(-min(teinteDe(c, mi, rf) * s, 30.));
      float bl = (1. - smoothstep(c.hb * .5, c.hb * 1.15, l.z + rf.z * s)) * min(uLait * 2., 1.); vec3 fond = eclaire(x) * uLaitC * .8;
      return F * paroi(x, rot(c.q, reflect(e, n))) + (1. - F) * T * mix(paroi(x, rot(c.q, rf)), fond, bl);
    } }
#endif
  if (ouvre > .5) return monde(p, d);
  vec3 r = paroi(p, d); if (uDedans > .5) r += lampeG(p, d); return r;
#endif
}
// un éclat pris dans une fracture : couleurs de lame mince, visibles seulement quand la lampe est au bon angle
vec3 eclat(vec3 pG, vec3 rG, float serre){ vec3 L = normalize(uLG - pG); float v = uDedans > .5 ? 1. : jour(pG, L, .1); return uLampeC * v * exp(-min((1. - dot(rG, L)) * serre, 30.)); }
// ── la lumière qui revient du corps du cristal ──
vec3 corps(Cri c, vec3 o, vec3 d){
  vec3 L = vec3(0.), T = vec3(1.), lu0 = vec3(0.); float fond = uSeul > .5 ? c.bas : c.hb * .16, IN = 1. / c.indice;
  vec3 diffus = uSeul > .5 ? vec3(0.) : (uDedans > .5 ? .13 : .30) * exp(-uSigma * .045);
  vec4 h = bruit(vec2(c.graine * 13.7, c.graine * 5.1)); vec3 nF = normalize(vec3(h.xy * 2. - 1., (h.z - .5) * 1.4) + 1e-3); float pF = dot(nF, vec3(0., 0., mix(c.hb, c.tip, .45)));   // un plan de fracture cicatrisée
  bool secret = uSecret.w > .5 && float(gMoi) == uSecret.x;
  if (secret){ nF = normalize(vec3(uSecret.yz, .62)); pF = dot(nF, vec3(0., 0., c.tip * .60)); }
  for (int b = 0; b < REBONDS; b++){
    vec3 n; int f; float s = fuite(c, o, d, fond, n, f);
    if (uOuvert > .5 && uDedans < .5){ vec3 N = tor(c.q, uCoupe.xyz); float w = uCoupe.w - dot(uCoupe.xyz, c.p), k = dot(N, d); if (k > 1e-4){ float tc = (w - dot(N, o)) / k; if (tc > 1e-4 && tc < s){ s = tc; n = N; f = 14; } } }
    vec3 x = o + s * d;
    // voile, fracture irisée ou flocon en creux traversés en route
    float k = dot(nF, d), tf = (pF - dot(nF, o)) / (abs(k) < 1e-4 ? 1e-4 : k);
    if ((c.fiss > SEUIL || secret) && tf > 1e-4 && tf < s){ vec3 y = o + tf * d, pG = c.p + rot(c.q, y);
      if (secret){ vec3 t1 = normalize(cross(nF, vec3(.2, 1., .1))), w = y - vec3(0., 0., c.tip * .60); float m = flocon(vec2(dot(w, t1), dot(w, cross(nF, t1))) / (c.tip * .17)); if (m > 0.){ vec3 e = eclat(pG, rot(c.q, reflect(d, nF)), 26.); L += T * m * (e * mix(vec3(.9, .95, 1.), couche(abs(k), 420.) * 1.6, .45) * 2.6 + .05 * eclaire(pG)); T *= 1. - .25 * m; } }
      else if (c.fiss > .84){ vec4 g = bruit(y.xy * 3.3 + y.z * 2.7 + c.graine * 3.); float mas = smoothstep(.60, .72, g.r) * (.35 + .65 * smoothstep(.3, .7, g.a)); if (mas > 0.) L += T * couche(abs(k), 240. + 700. * g.g + 260. * g.b) * mas * uIris * 2.4 * eclat(pG, rot(c.q, reflect(d, nF)), 420.); }
      else { vec4 g = bruit(y.xy * 2.1 + y.z * 1.7 + c.graine * 3.); float a = .6 * smoothstep(.46, .62, g.r + .25 * g.g) * voiles(c, y.zxy) * min(uLait, 1.); L += T * a * eclaire(pG) * uLaitC; T *= 1. - a; } }
#if FIN == 2
    float j = hasard() * .5; vec3 m1 = o + d * s * j, m2 = o + d * s * (j + .5); vec3 a1 = teinteDe(c, m1, d), a2 = teinteDe(c, m2, d);
    float haut = max(c.hb, .02), de = .25 * haut * (h.x - .5), l1 = 1. - smoothstep(haut * .15, haut * .80, m1.z + de), l2 = 1. - smoothstep(haut * .15, haut * .80, m2.z + de);
#if CUBE
    l1 = l2 = 0.;
#endif
    if (l1 > 0.) l1 *= nuage(c, m1); if (l2 > 0.) l2 *= nuage(c, m2);
    if (uSeul > .5){ l1 *= .4 + .6 * voiles(c, m1); l2 *= .4 + .6 * voiles(c, m2); } else { l1 = max(l1, .12 * voiles(c, m1)); l2 = max(l2, .12 * voiles(c, m2)); }
    float mu = (4. + 17. * c.lait) * uLait, q1 = exp(-l1 * mu * s * .5), q2 = exp(-l2 * mu * s * .5); vec3 e1 = exp(-min(a1 * s * .5, 30.)), e2 = exp(-min(a2 * s * .5, 30.));
    vec3 pm = c.p + rot(c.q, m1); float pr = mix(.32, 1., smoothstep(0., 1., m1.z / max(c.tip, .01))); if (uOuvert > .5) pr = max(pr, exp(-max(uCoupe.w - dot(uCoupe.xyz, pm), 0.) * 9.));
#if CUBE
    pr = 1.;
#endif
    vec3 lu = eclaire(pm) * uLaitC * pr;
    if (b == 0 && uSeul < .5){ vec3 O = c.p + rot(c.q, m2), D = uLG + (vec3(hasard(), hasard(), hasard()) - .5) * uLampeR * 3.5 - O; float r = length(D), t; D /= r; if (cherche(O, D, min(r, .5), gMoi, t) >= 0) lu *= .45; }
    L += T * (1. - e1.g * e2.g) * diffus * lu; L += T * sqrt(e1) * lu * (1. - q1); T *= e1 * q1; L += T * sqrt(e2) * lu * (1. - q2); T *= e2 * q2;
#else
    vec3 m1 = o + d * s * .5; float haut = max(c.hb, .02), l1 = 1. - smoothstep(haut * .15, haut * .80, m1.z + .25 * haut * (h.x - .5)), mu = (4. + 17. * c.lait) * uLait;
#if CUBE
    l1 = 0.;
#endif
    if (b == 0 && l1 > 0.) l1 *= nuage(c, m1); if (uSeul > .5) l1 *= .7; float q1 = exp(-l1 * mu * s);
    vec3 e1 = exp(-min(teinteDe(c, m1, d) * s, 30.));
    if (b == 0){ vec3 pm = c.p + rot(c.q, m1); lu0 = eclaire(pm) * uLaitC; float pr = mix(.32, 1., smoothstep(0., 1., m1.z / max(c.tip, .01))); if (uOuvert > .5) pr = max(pr, exp(-max(uCoupe.w - dot(uCoupe.xyz, pm), 0.) * 9.));
#if CUBE
      pr = 1.;
#endif
      lu0 *= pr * (uSeul > .5 ? .92 : .72); }   // les ombres entre cristaux, en moyenne
    vec3 lu = lu0; L += T * (1. - e1.g) * diffus * lu; L += T * sqrt(e1) * lu * (1. - q1) * .70; T *= e1 * q1;
#endif
    // sous la lampe à rayons invisibles, la matière elle-même devient lumière
    if (uUV > .0){ float w = 1. - exp(-s * 7.); L += T * w * uUV * (uMetal > .5 ? vec3(0.) : CUBE == 1 ? vec3(.10, .26, 1.) * (.55 + .45 * sin(age(c, m1, k) * 40.)) : vec3(.05, .05, .10)); }
#if CUBE == 0
    if (f == 12){ if (uSeul < .5) return L + T * lu * (uDedans > .5 ? .26 : .8); vec4 g = bruit(x.xy * 1.7 + c.graine); n = normalize(n + vec3(g.r - .5, g.g - .5, 0.) * .9); if (dot(d, n) < .05) n = vec3(0., 0., -1.); }
#endif
    if (max(T.r, max(T.g, T.b)) < .01) return L;
    vec3 pG = c.p + rot(c.q, x);
#if CUBE
    if (uSeul < .5 && f != 14){ float r = length(pG); if (r > forme(pG / r).r) return L + T * lu * .35; }      // la face touche la roche
#else
    float enfoui = uSeul > .5 || f == 14 ? 0. : 1. - smoothstep(c.hb * .55, c.hb * .95, x.z); if (enfoui > 0.){ L += T * enfoui * lu * (uDedans > .5 ? .22 : .5); T *= 1. - enfoui * (uDedans > .5 ? .6 : 1.); }
#endif
    float F = fresnel(dot(d, n), IN);
#if FIN == 2
    if (b > 0){ if (F > .999 || hasard() < F){ d = reflect(d, n); o = x + d * 1e-5; continue; } return L + T * sortie(pG, rot(c.q, refract(d, -n, c.indice)), true); }
    if (F < .999) L += T * (1. - F) * sortie(pG, rot(c.q, refract(d, -n, c.indice)), true);
#else
    if (F < .999) L += T * (1. - F) * sortie(pG, rot(c.q, refract(d, -n, c.indice)), false);
#endif
    T *= F; if (T.g + T.b + T.r < .02) return L;
    d = reflect(d, n); o = x + d * 1e-5;
  }
  return L + T * (uSeul > .5 ? piece(c.p, vec3(0., .3, .9)) : paroi(c.p, rot(c.q, d)) * .8);
}
// croissance en marches : un sommet bas par cellule, des terrasses à trois pans qui s'étagent autour
vec2 marches(vec2 p, vec2 e1, vec2 e2, vec2 e3, float gr, float fin){ vec2 c = floor(p), h = bruit((c + .5) * .173 + gr).rb, w = p - c - .25 - .5 * h; float a = dot(w, e1), b = dot(w, e2), g = dot(w, e3); vec2 u = a > b && a > g ? e1 : b > g ? e2 : e3; float m = max(a, max(b, g)) * (5. + 9. * h.y), k = fract(m);
  float y = smoothstep(.80, .92, k) * (1. - smoothstep(.95, 1., k)); gMarque = max(gMarque, y * fin); return u * (.022 + .20 * fin * y); }
// relief des faces : stries en travers du prisme, terrasses et ondulations sur les pointes  ; loin : taille d'un pixel
vec3 relief(Cri c, vec3 l, vec3 n, int f, float loin){
  float at = 1. / (1. + loin * 1.2), R = max(c.tip, .02);
#if CUBE
  if (f < 6){ int k = (f % 3 + 1) % 3; float z = l[k] / R; vec3 t = vec3(0.); t[k] = 1.; vec3 u = cross(n, t); float a = bruit(vec2(z * 1.4 + c.graine, float(f) * .137)).a - .5, b = bruit(vec2(z * .37 + c.graine * 3., float(f) * .21)).r - .5; n += t * ((a * .30 * at + b * .10) * uMetal + b * .03); vec2 m = marches(vec2(l[k], dot(l, u)) / R * 1.3 + c.graine * 5., vec2(1., 0.), vec2(-.5, .87), vec2(-.5, -.87), c.graine, at); n += (t * m.x + u * m.y) * .7; }
  else { vec4 a = bruit(l.xy / R * .4 + l.z + c.graine); n += (a.rgb - .5) * .10; }
#else
  if (f < 6){ float z = l.z / R, g = float(f) * .137 + c.graine; vec3 t = vec3(-n.y, n.x, 0.); float s = dot(l, t) / R, a = bruit(vec2(z * 1.9 + c.graine, g + s * .05)).a - .5, b = bruit(vec2(z * .43 + c.graine * 3., g)).r - .5, k = bruit(vec2(z * .8 + s * .12, g * 2.3)).g; gMarque = at * smoothstep(.35, .6, k) * smoothstep(.12, .34, abs(a)); n.z += (a * .34 * at * smoothstep(.35, .6, k) + b * .17); n += t * (bruit(vec2(s * .3, g)).r - .5) * .03; }
  else if (f < 12){ vec3 t = normalize(cross(vec3(0., 0., 1.), n)), u = cross(n, t); vec2 p = vec2(dot(l, t), dot(l, u)) / R; vec4 a = bruit(p * .33 + c.graine * 3.); vec2 m = marches(p * 2.1 + c.graine * 9., vec2(0., -1.), vec2(.87, .5), vec2(-.87, .5), c.graine, at); n += t * ((a.r - .5) * .045 + m.x) + u * ((a.g - .5) * .045 + m.y); }
#endif
  return normalize(n);
}
`;

  /* l'air de la nef : le lointain s'éteint, et la lumière de la rosace s'y dessine (trois points le long du regard) */
  X.PIERRE += `
vec3 grain(vec3 o, vec3 d){ vec3 L = uLG - o; float b = max(dot(L, d), 0.), e = length(L - b * d); return uLampeC * (9. * (1. - smoothstep(.0045, .0075, e)) + .50 * exp(-e * 42.)) + vec3(1., .56, .26) * .10 * exp(-e * 10.); }   // la lampe : un grain de lumière qui flotte dans l'air
vec3 brume(vec3 L, vec3 o, vec3 d, float s){ float w = 0.; for (int i = 0; i < 3; i++){ vec3 p = o + d * s * (float(i) + .5) * .333; w += jour(p, normalize(uFG - p), .12); } w *= .333;
  return L * exp(-max(s - .20, 0.) * vec3(1.15, 1.05, .75)) + (uAube * vec3(.24, .38, .86) * .07 * w + vec3(.004, .002, .010)) * (1. - exp(-s * 1.1)); }
`;
  X.VS_CRI = X.TETE + `
layout(location=0) in vec4 aP; uniform sampler2D uCri; uniform mat4 uVP; uniform vec4 uCoupe; uniform float uT, uOuvert, uDedans; out vec3 vP; flat out int vI; flat out int vF; invariant gl_Position;
vec4 tx(int i){ return texelFetch(uCri, ivec2(i & 511, i >> 9), 0); }
void main(){ int k = int(aP.w + .5); vI = k / 16; vF = k % 16; vec4 a = tx(vI * 8), q = tx(vI * 8 + 1); float s = uT > a.w ? clamp((uT - a.w) / tx(vI * 8 + 4).w, .001, 1.) : 0.; if (uDedans * uOuvert > .5 && dot(uCoupe.xyz, a.xyz) > uCoupe.w - (tx(vI * 8 + 7).y > 1.5 ? .24 : 0.)) s = 0.;   // vu du dedans, un cristal est là tout entier ou pas du tout
  vec3 v = aP.xyz * s;
  vP = a.xyz + v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); gl_Position = uVP * vec4(vP, 1.); }`;
  X.FS_NUIT = X.TETE + 'in vec3 vP; uniform vec4 uCoupe; uniform float uOuvert, uDedans; void main(){ if (uDedans < .5 && uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard; }';
  X.FIN_CRI = `
in vec3 vP; flat in int vI; flat in int vF; out vec4 o; uniform vec3 uOeil; uniform float uPix, uImage;
void main(){
#if FIN == 2
  semer(uImage);
#elif FIN == 0
  if (uDedans < .5 && uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard;
#endif
  gMoi = vI; Cri c = lire(vI); vec3 V = vP - uOeil; float loin = length(V); V /= loin; vec3 l = tor(c.q, vP - c.p), d = tor(c.q, V), n = normale(vF);
  float px = uPix * loin; vec3 m = relief(c, l, n, vF, px * 900.); float cs = -dot(m, d); if (cs < .02){ m = normalize(m - d * (.02 - cs)); cs = max(.02, -dot(m, d)); }
  vec3 R = rot(c.q, reflect(d, m)), G = rot(c.q, n), L; float ded = dot(R, G); if (ded < .01) R = normalize(R + G * (.01 - ded));
  if (uMetal > .5){ vec3 e = sortie(vP, R, true); L = metal(cs) * (e + .10 * eclaire(vP) * (.4 + .6 * cs)); }
  else { float F = fresnel(cs, c.indice), enf = uSeul > .5 || CUBE == 1 ? 1. : mix(.25, 1., smoothstep(c.hb * .5, c.hb * 1.1, l.z)); L = F * enf * sortie(vP, R, true) + (1. - F) * corps(c, l - n * 1e-5, refract(d, m, 1. / c.indice)); }
  L = L * (1. - .34 * gMarque) + gMarque * eclaire(vP) * uLaitC * (uMetal > .5 ? 0. : .045);
#if FIN > 0
  // le fil de l'arête : un biseau minuscule, d'une seule orientation, qui prend la lumière d'un bloc
  float g, w = max(.0016, px * 1.5); int k = proche(c, l, vF, g); vec3 v = normale(k); if (g < w && dot(n, v) > -.8){ v = normalize(n + v); float fil = 1. - smoothstep(.35 * w, w, g), cb = max(.05, -dot(v, d)), F = uMetal > .5 ? .7 : fresnel(cb, c.indice); L = mix(L, min(F * 1.1 * sortie(vP + G * 1e-4, rot(c.q, reflect(d, v)), false), vec3(1.3)) + L * .7, fil * .7); }
  // points d'éclat : de minuscules facettes au pied des grands, chacune à son angle
  if (uSeul < .5 && c.genre < 1.5 && px < .0035){ vec3 t = normalize(cross(n, vec3(.31, .2, .9))); vec2 p = vec2(dot(l, t), dot(l, cross(n, t))) * 190.; vec2 q = floor(p); vec4 h = bruit((q + .5) * .0713 + c.graine); float bas = 1. - smoothstep(.1, .62, l.z / max(c.tip, .01) + (h.b - .5) * .5); if (h.a > .64 && bas > 0.){ vec3 y = normalize(G + (vec3(h.r, h.g, h.b) - .5) * 1.5); vec2 z = abs(p - q - .5); L += bas * eclat(vP, reflect(V, y), 150.) * 3. * (1. - smoothstep(.2, .5, max(z.x, z.y))); } }
  if (uSym > 0.){ vec3 k6 = vF < 6 || vF > 11 ? vec3(0.) : c.indice < 1.4 || vF % 2 == 1 ? vec3(.10, .42, 1.) : vec3(1., .55, .12); if (c.indice < 1.4 && vF < 6) k6 = vec3(.10, .42, 1.); L = mix(L, L * .35 + k6 * (.16 + .30 * cs), uSym * step(.01, k6.b)); }
  if (uDedans > .5){       // la nef : facettes tournées vers la lampe ou le jour, creux sombres, éclats francs, puis l'air entre elles et nous
    vec3 A = normalize(uLG - vP), J = normalize(uFG - vP); float a = max(0., dot(G, A)), j = max(0., dot(G, J)) * jour(vP, J, .7), creux = CUBE == 1 ? .85 : smoothstep(-.05, .75, l.z / max(c.tip, .01));
    L *= mix(.12, 1., creux) * (.07 + .62 * a + .75 * j); float rl = length(uLG - vP), F = fresnel(cs, c.indice);
    if (uMetal < .5){       // à contre-jour, les pointes s'allument de l'intérieur : on suit le regard dans le cristal, chaque face du fond prend le jour ou la lampe selon son orientation
      vec3 q = l - n * 1e-5, e = refract(d, m, 1. / c.indice), T = vec3(1. - F), W = vec3(0.); float jr = jour(vP, J, .3), li = .24 / (rl * rl + .02);
      for (int i = 0; i < (FIN == 2 ? 3 : 2); i++){ vec3 g; int f; float t = fuite(c, q, e, c.hb * .16, g, f); T *= exp(-min(teinteDe(c, q + e * t * .5, e) * t * (CUBE == 1 ? 1. : 3.2), 30.)); q += e * t;
        vec3 B = rot(c.q, normalize(g + e * .8)); vec4 k = bruit(vec2(q.x + q.y * .6, q.z) * 2.6 + c.graine * 5.); float av = (CUBE == 1 ? .9 : f > 11 ? .12 : smoothstep(0., .8, q.z / max(c.tip, .01))) * (.22 + 1.5 * k.r * k.g + .5 * k.a * k.a);
        W += T * av * (uAube * vec3(.62, .78, 1.) * 4.6 * pow(max(0., dot(B, J)), 4.) * jr + uLampeC * li * pow(max(0., dot(B, A)), 4.)); T *= .75; e = reflect(e, g); q += e * 1e-5; }
      L += W * vec3(.92, .72, 1.) / (1. + .70 * max(W.r, W.b)); }
    L += eclat(vP, R, 14.) * (.10 + F) * 1.6 / (1. + 6. * rl * rl) + eclat(vP, R, 260.) * (.5 + 3. * F) * 2.;
    L = brume(L, uOeil, V, loin); if (dot(uLG - uOeil, V) < loin) L += grain(uOeil, V); }
#endif
  if (isnan(L.r + L.g + L.b)) L = vec3(0.);
  o = vec4(min(max(L, 0.), vec3(14.)), 1.);
}`;
  /* la tranche : à qui appartient chaque point du plan de coupe (le cristal arrivé le premier : le tampon de profondeur trie les instants) */
  X.VS_TRANCHE = X.TETE + `
layout(location=0) in float aI; uniform sampler2D uCri; uniform vec4 uCoupe; uniform vec3 uA, uB2; uniform float uE; flat out int vI; out vec3 vP;
void main(){ vI = int(aI + .5); int t = vI * 8; vec4 a = texelFetch(uCri, ivec2(t & 511, t >> 9), 0), g = texelFetch(uCri, ivec2((t + 7) & 511, (t + 7) >> 9), 0); float h = dot(uCoupe.xyz, a.xyz) - uCoupe.w, r = sqrt(max(0., g.x * g.x - h * h));
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., q = vec2(dot(uA, a.xyz), dot(uB2, a.xyz)) + k * r; vP = uCoupe.xyz * uCoupe.w + uA * q.x + uB2 * q.y; gl_Position = vec4(q / uE, 0., 1.); }`;
  X.FS_TRANCHE = 'flat in int vI; in vec3 vP; out vec4 o; void main(){ Cri c = lire(vI); vec3 l = tor(c.q, vP - c.p); if (l.z < c.bas || c.t0 > uT) discard; float s, a = age(c, l, s); if (a > 1.) discard; gl_FragDepth = clamp((c.t0 + a * c.tau) / (uDuree * 1.2), 0., 1.); o = vec4(float(vI + 1), 0., 0., 1.); }';

  X.ROCHE = `
uniform sampler2D uRoche, uAgate; uniform vec3 uOeil, uRocheC, uRocheT; uniform float uPix;
vec3 lin(vec3 c){ return c * c * (.3 + .7 * c); }
vec3 tri(sampler2D t, vec3 p, vec3 w){ return texture(t, p.zy).rgb * w.x + texture(t, p.xz).rgb * w.y + texture(t, p.xy).rgb * w.z; }
vec3 pierreDe(vec3 p, vec3 w){ vec3 a = lin(tri(uRoche, p, w)); return mix(a, vec3(dot(a, vec3(.36, .44, .2))), uRocheC.z) * uRocheC.x * uRocheT; }
float triL(vec3 p, vec3 w){ return dot(tri(uRoche, p, w), vec3(.33)); }
vec3 lumieres(vec3 pW, vec3 n, vec3 v, float rug, float spe){   // roche et tranche polie : lampe, aube, poêle, rebond du bois
  vec3 L = uLampe - pW; float r2 = dot(L, L); L /= sqrt(r2); float E = uLampeI * uLampeR * uLampeR * 2.2 / r2; vec3 c = uLampeC * E * max(0., dot(n, L));
  vec3 h = normalize(L - v); c += uLampeC * E * spe * pow(max(1e-4, dot(n, h)), rug) * max(0., dot(n, L)) * (rug + 2.) * .125;
  vec3 F = normalize(vec3(-.9, 3.4, ZF) - pW); c += uAube * vec3(.34, .54, 1.) * .80 * max(0., dot(n, F) * .75 + .25); c += uAube * vec3(.36, .56, 1.) * .26 * max(0., dot(n, normalize(vec3(-6.2, 2.9, 1.2) - pW))) + uAube * vec3(.5, .7, 1.) * .12 * max(0., n.y);
  c += vec3(1., .38, .11) * .34 * max(0., dot(n, normalize(vec3(.92, .1, .36)))); c += vec3(.026, .022, .022) * (1. + .6 * n.y); return c * smoothstep(-.35, .55, pW.y); }
`;
  X.VS_SURF = X.TETE + 'layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; out vec3 vP, vN; void main(){ vP = aP; vN = aN; gl_Position = uVP * vec4(aP, 1.); }';
  X.FS_ROCHE = `
in vec3 vP, vN; out vec4 o; uniform vec4 uTrait; uniform float uCraie;
void main(){ if (uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard; vec3 n = normalize(vN), w = n * n * n * n; w /= w.x + w.y + w.z; vec3 p = vP * .62 + .13; const float e = .004;
  float h = triL(p, w); vec3 g = vec3(triL(p + vec3(e, 0., 0.), w), triL(p + vec3(0., e, 0.), w), triL(p + vec3(0., 0., e), w)) - h; g -= n * dot(g, n); vec3 m = normalize(n - g * 5.5);
  vec3 a = pierreDe(p, w) * .85; float tr = abs(dot(uTrait.xyz, vP) - uTrait.w) + (bruit(vP.xz * 2.3).r - .5) * .012; a = mix(a, vec3(.80, .78, .72), uCraie * (1. - smoothstep(.006, .014, tr)) * smoothstep(.16, .34, h) * (.45 + .55 * bruit(vP.xy * 5.).a));
  float cr = smoothstep(.10, .34, h); vec3 pW = (uM * vec4(vP, 1.)).xyz, v = normalize(vP - uOeil);
  o = vec4(min(a * mix(.45, 1., cr) * lumieres(pW, mat3(uM) * m, mat3(uM) * v, 14., .10 * cr), 40.), 1.); }`;
  X.FS_PAROI = `
in vec3 vP, vN; out vec4 o; uniform vec3 uLaitC, uOeil;
vec3 eclaireP(vec3 p, vec3 n){ vec3 L = uLG - p; float r2 = max(dot(L, L), .02); L /= sqrt(r2); float v = uDedans > .5 ? 1. : jour(p, L, .22); vec3 F = normalize(uFG - p);
  return uLampeC * uLampeI * uLampeR * uLampeR * 1.6 / r2 * v * (.25 + .75 * max(0., dot(n, L))) + uAube * vec3(.34, .5, .86) * .4 * (1. + .9 * uDedans) * jour(p, F, .7) + vec3(uAmb) + fente(p); }
void main(){ if (uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard; vec3 n = normalize(vN); vec4 b = bruit(vP.xy * .7 + vP.z * .5), k = bruit(vP.zy * 3.1 + vP.x); n = normalize(n + (vec3(b.r, b.g, k.r) - .5) * .7);
  float jeune = 1. - smoothstep(0., .25, uT / uDuree); vec3 a = mix(uLaitC * .35, vec3(.42, .45, .50), jeune) * (.6 + .5 * k.g); vec3 L = a * eclaireP(vP, n); if (uDedans > .5){ vec3 V = vP - uOeil; float s = length(V); L = brume(L * .45, uOeil, V / s, s); if (dot(uLG - uOeil, V / s) < s) L += grain(uOeil, V / s); } o = vec4(L, 1.); }`;
  /* la coupe polie : roche, rubans d'agate, poches, cristaux tranchés (on voit dedans), vide */
  X.VS_COUPE = X.TETE + 'uniform vec4 uCoupe; uniform vec3 uA, uB2; uniform float uE; uniform mat4 uVP; out vec3 vP; out vec2 vQ; void main(){ vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vQ = k * uE; vP = uCoupe.xyz * uCoupe.w + uA * vQ.x + uB2 * vQ.y; gl_Position = uVP * vec4(vP, 1.); }';
  X.FS_COUPE = `
in vec3 vP; in vec2 vQ; out vec4 o; uniform sampler2D uTranche; uniform vec3 uA, uB2, uCanal; uniform float uE, uImage, uMiroir, uAgateK;
void main(){
#if FIN == 2
  semer(uImage + 7.);
#endif
  float r = length(vP); vec3 di = vP / max(r, 1e-4); vec4 f = forme(di); if (r > f.g) discard;
  vec3 V = normalize(vP - uOeil), N = uCoupe.xyz, pW = (uM * vec4(vP, 1.)).xyz; if (dot(V, N) > 0.) discard; vec2 vM = vQ * vec2(uMiroir, 1.);
  vec4 g = bruit(vQ * .8); vec3 m = normalize(N + (vec3(g.r, g.g, g.b) - .5) * .012); float F = fresnel(max(.02, -dot(m, V)), 1.546);
  vec3 refl = monde(vP + N * 1e-3, reflect(V, m)), lum = lumieres(pW, mat3(uM) * N, mat3(uM) * V, 60., 0.); g = bruit(vM * .8);
  float e = r - f.r;                                              // profondeur dans la croûte
  if (e < 0.){                                                    // cristal tranché, ou le vide
    vec2 t = (vM / uE * .5 + .5) * vec2(textureSize(uTranche, 0)) - .5; ivec2 b = ivec2(floor(t)); int qui = -1; float mn = INF;
    for (int k = 0; k < 4; k++){ int i = int(texelFetch(uTranche, b + ivec2(k & 1, k >> 1), 0).r + .5) - 1; if (i < 0 || i == qui) continue; Cri c = lire(i); vec3 l = tor(c.q, vP - c.p); float s, a = age(c, l, s), T = c.t0 + a * c.tau; if (a <= 1. && T < mn){ mn = T; qui = i; } }
    if (qui < 0) discard;
    gMoi = qui; Cri c = lire(qui); vec3 l = tor(c.q, vP - c.p), d = tor(c.q, V), n = tor(c.q, m), L;
    if (uMetal > .5) L = metal(max(.02, -dot(n, d))) * (refl + .25 * lum) * (.55 + .8 * c.graine) * (.85 + .3 * bruit(vec2(dot(l, vec3(1., .3, .1)) * 3., c.graine)).a);
    else { L = corps(c, l + d * 1e-5, refract(d, n, 1. / c.indice));
      // la tranche polie renvoie elle-même un peu de couleur : une pointe coupée n'est jamais un trou noir
      vec3 a = teinteDe(c, l, d); L += exp(-a * .055) * lum * .17;
#if CUBE == 0
      float bl = (1. - smoothstep(c.hb * .04, c.hb * (.40 + .55 * g.b), l.z + (g.g - .5) * c.hb * 1.0)) * min(uLait, 1.), fi = bruit(vec2(atan(l.y, l.x) * .9 + c.graine, l.z * .5)).a, vo = texture(uVoile, vM * 1.6 + c.graine).r;
      L = mix(L, uLaitC * (.24 + .40 * c.graine + .22 * fi) * (.70 + .7 * vo) * (.66 + .34 * smoothstep(0., .10, -e)) * lum, bl * .74);
#endif
      L = F * refl + (1. - F) * L; }
    if (isnan(L.r + L.g + L.b)) L = vec3(0.); o = vec4(min(max(L, 0.), vec3(60.)), 1.); return;
  }
  vec2 u = vec2(dot(di, uA) * uMiroir, dot(di, uB2)); float ang = atan(u.y, u.x) / PI, ep = f.b, x = e / ep;
  // un canal qui fait le tour de la pierre dans la croûte : toute coupe le croise deux fois, en poches plus ou moins ouvertes
  float s = dot(di, uCanal), gros = smoothstep(-.35, .8, sin(dot(di, vec3(2.3, 3.1, -1.9)) * 2.2 + uCanal.x * 9.)), dp = uAgateK > .5 ? length(vec2(s * r / (.020 + .085 * gros), (x - .52) / (.16 + .32 * gros))) + (g.g - .5) * .35 : 9.;
  float ond = (g.r - .5) * .34 * x + (bruit(vM * 2.1 + .3).r - .5) * .16 + (bruit(vM * 5.3).g - .5) * .05; x += ond; float xb = .52 + (x - .52) * (1. + .9 * exp(-max(dp - 1., 0.) * 2.)); if (dp < 6.) xb = mix(xb, .52 + .20 * dp, exp(-max(dp - 1., 0.) * 2.6) * .7);
  vec3 a = lin(texture(uAgate, vec2(ang * 3., .06 + clamp(xb, 0., 1.4) * .62)).rgb) * mix(vec3(.90, .93, 1.02), vec3(1.05, .92, .84), smoothstep(.35, .75, bruit(vM * .33 + .6).r)) * mix(1., .55, smoothstep(.5, .9, bruit(vec2(xb * .6, .3)).a));
  if (dp < 1.){ float cr = bruit(vM * 7.).a, cr2 = bruit(vM * 13. + .2).b; vec3 blanc = uLaitC * (.38 + .5 * cr), creux = mix(uLaitC * exp(-uSigma * .05) * .5, vec3(.012, .008, .02), smoothstep(.55, .1, dp)) * (.35 + 1.3 * step(.55, cr) * cr2); a = mix(creux, blanc, smoothstep(.50, .74, dp + (cr - .5) * .25)); F *= smoothstep(.45, .8, dp); }
  vec3 pn = N * N * N * N, ro = pierreDe(vP * .8 + .3, pn / (pn.x + pn.y + pn.z)) * .62; float li = smoothstep(.97, 1.04, x);
  vec3 al = mix(a * .95, ro, li) * (1. - .45 * (1. - smoothstep(0., .10, abs(x - 1.02)))) * (.72 + .28 * smoothstep(0., .05, e));
  o = vec4(al * lum + F * mix(1., .35, li) * refl, 1.); }`;
  X.FS_FOND = `
in vec2 vUv; out vec4 o; uniform mat3 uRegard; uniform vec3 uOeil; uniform vec2 uChamp, uDecal; uniform vec4 uOmbre[2]; uniform float uSimple;
void main(){ vec3 d = normalize(uRegard * vec3((vUv * 2. - 1. - uDecal) * uChamp, -1.)); if (uSimple > .5){ o = vec4(uSimple > 1.5 ? vec3(60.) : vec3(.004, .003, .006), 1.); return; }
  float t = -uOeil.y / min(d.y, -1e-4); vec3 p = uOeil + t * d, c;
  if (d.y > -.001 || p.z < ZF){ float k = (ZF - uOeil.z) / min(d.z, -1e-3); vec3 q = uOeil + k * d; c = mur(q.xy, 1.) * .8 + vec3(.003, .003, .004); }
  else { vec2 q0 = p.xz * .235 + vec2(.31, .12); vec3 b = texture(uBois, q0).rgb, b2 = texture(uBois, q0 + vec2(0., .004)).rgb; float g = dot(b2 - b, vec3(.33)); b = b * b * vec3(.62, .60, .60); vec3 n = normalize(vec3(0., 1., -g * 2.2));
    vec3 L = uLampe - p; float r2 = dot(L, L); L /= sqrt(r2); float ol = 1., oa = 1., of = 1.; vec3 F = normalize(vec3(-.9, 3.4, ZF) - p);
    for (int i = 0; i < 2; i++){ float R = uOmbre[i].w; if (R < .01) continue; vec3 q = uOmbre[i].xyz - p; float u = dot(q, L), e = length(q - u * L); if (u > 0.) ol *= smoothstep(R * .72, R * 1.12 + .10 * u, e); u = dot(q, F); e = length(q - u * F); if (u > 0.) of *= .06 + .94 * smoothstep(R * .35, R * 1.5, e); oa *= .05 + .95 * smoothstep(.1, 1.7, length(q.xz) / R); }
    float z = p.z - ZF; vec3 e = uLampeC * uLampeI * uLampeR * uLampeR * 2.2 / r2 * max(0., dot(n, L)) * ol + uAube * vec3(.30, .50, .95) * (.42 + 1.5 * exp(-z * .42)) * of * (.55 + .45 * smoothstep(-.06, .06, dot(n, F) - F.y)) + vec3(1., .36, .10) * .55 * smoothstep(1., 7., p.x + .25 * p.z) + vec3(.012);
    vec3 rf = reflect(d, normalize(vec3(0., 1., n.z * .35))); float k = .05 + .6 * pow(max(1e-4, 1. - max(0., -d.y)), 4.), tt = (ZF - p.z) / min(rf.z, -.05); vec3 s = mur((p + tt * rf).xy, 5.) * k * .55 * of;
    c = (b * e + s) * oa; }
  o = vec4(max(c, 0.), 1.); }`;
  /* ── fin d'image : accumulation, halo, courbe ── */
  X.FS_CUMUL = X.TETE + 'in vec2 vUv; out vec4 o; uniform sampler2D uNeuf, uVieux; uniform float uPart; uniform vec4 uEch; void main(){ vec3 a = texture(uNeuf, min(vUv * uEch.xy, uEch.zw)).rgb; if (uPart < .999) a = mix(texelFetch(uVieux, ivec2(gl_FragCoord.xy), 0).rgb, a, uPart); o = vec4(a, 1.); }';
  X.FS_BAS = X.TETE + `in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform vec2 uTx; uniform vec4 uEch; uniform float uPremier;
void main(){ vec3 c = vec3(0.); float p = 0.; for (int i = 0; i < 4; i++){ vec3 a = texture(uS, min((vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uTx) * uEch.xy, uEch.zw)).rgb; float w = uPremier > .5 ? 1. / (1. + max(a.r, max(a.g, a.b))) : 1.; c += a * w; p += w; } c /= p; if (uPremier > .5){ float m = max(c.r, max(c.g, c.b)); c *= smoothstep(.8, 2.2, m); } o = vec4(c, 1.); }`;
  X.FS_HAUT = X.TETE + 'in vec2 vUv; out vec4 o; uniform sampler2D uS, uC; uniform vec2 uTx; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) c += texture(uS, vUv + (vec2(i & 1, i >> 1) * 2. - 1.) * uTx).rgb; o = vec4(texture(uC, vUv).rgb + c * .25, 1.); }';
  X.FS_TIRAGE = X.TETE + `in vec2 vUv; out vec4 o; uniform sampler2D uS, uHalo; uniform float uExpo, uK, uVignette, uGrain; uniform vec2 uTrait; uniform vec4 uEch;
void main(){ vec3 c = (texture(uS, min(vUv * uEch.xy, uEch.zw)).rgb + texture(uHalo, vUv).rgb * uK) * uExpo; c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.);   // courbe de Narkowicz (2015)
  vec2 v = vUv - .5; c *= 1. - uVignette * dot(v, v); c = pow(c, vec3(1. / 2.2)); vec3 p = fract(vec3(gl_FragCoord.xyx) * .1031); p += dot(p, p.yzx + 33.33); c += (fract((p.x + p.y) * p.z) - .5) * uGrain;
  if (uTrait.x > 0.) c = mix(c, vec3(.95, .82, .62), .75 * (1. - smoothstep(uTrait.y, uTrait.y * 1.8, abs(vUv.x - uTrait.x)))); o = vec4(clamp(c, 0., 1.), 1.); }`;
})(window.CR);

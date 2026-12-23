/* Le Cristal · le quartz, rendu (voir CONTRAT.md). Demande ../gl/gl.js et ../tirage/tirage.js.
   La carte graphique trouve la première face (maillage exact de chaque polyèdre), puis chaque pixel continue le rayon DANS le cristal :
   réfraction, deux à six réflexions internes sur les douze faces, couleur prise le long du trajet selon l'âge de la matière traversée,
   voiles et racine laiteuse, sortie vers la pièce ou vers les cristaux voisins.
   Trois finesses du même nuanceur : 0 SONDE (la cavité vue de son centre, pour les reflets), 1 VIF (vue en mouvement), 2 POSE (vue
   posée : les rayons sortants cherchent leurs vrais voisins dans une grille, et les images s'accumulent). */
(function (CR) {
  'use strict';
  const Q = CR.quartzRendu = {};
  const P = () => CR.pierreCroissance;

  /* ─────────── nuanceurs ─────────── */
  const TETE = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp usampler2D; precision highp samplerCube;\n';
  const MONDE = `
uniform mat4 uM; uniform vec3 uLampe, uLampeC; uniform float uLampeR, uLampeI, uAube, uAmb; uniform vec2 uLueur; uniform sampler2D uBruit, uBois;
vec4 bruit(vec2 p){ return texture(uBruit, p); }
// la pièce, en lumière linéaire : fenêtre d'aube derrière, poêle à droite, bois sombre, et la lampe tenue au doigt
float carreau(vec2 q){ vec2 a = abs(q); return smoothstep(1.02, .98, max(a.x, a.y)) * smoothstep(.02, .05, a.x) * smoothstep(.03, .07, a.y); }
vec3 lampe(vec3 o, vec3 d){ vec3 L = uLampe - o; float b = dot(L, d); if (b < 0.) return vec3(0.); float e = length(L - b * d);
  return uLampeC * uLampeI * (1. - smoothstep(uLampeR * .75, uLampeR * 1.25, e) + uLueur.x * exp(-min(e * e / uLueur.y, 30.))); }
vec3 ciel(float y){ return mix(vec3(1.5, .82, .62), vec3(.34, .60, 1.12), smoothstep(-.9, .5, y)); }
vec3 vieux(vec3 b){ b *= b; return mix(b, vec3(dot(b, vec3(.4, .4, .2))), .55) * vec3(.36, .34, .34); }
vec3 piece(vec3 o, vec3 d){
  vec3 c = mix(vec3(.010, .008, .009), vec3(.030, .021, .016), d.y * .5 + .5); float po = max(0., dot(d, normalize(vec3(.92, .14, .36))));
  c += vec3(1., .42, .12) * (.05 * po * po * po + 3.2 * smoothstep(.988, .996, po));
  if (d.z < -.02){ float t = (-4.6 - o.z) / d.z; vec3 q = o + t * d; vec2 w = (q.xy - vec2(-.7, 3.7)) / vec2(3.3, 2.1);
    c += uAube * ciel(w.y) * carreau(w) * (1.7 + .5 * bruit(w * .07 + .3).r); c += uAube * vec3(.05, .08, .13) * exp(-min(dot(w, w) * .5, 30.)); }
  if (d.x < -.05){ float t = (-5.2 - o.x) / d.x; vec3 q = o + t * d; vec2 w = (q.zy - vec2(1.2, 2.9)) / vec2(1.5, 1.7); c += uAube * vec3(.42, .60, 1.) * carreau(w) * 1.5; }
  if (d.y > .05){ float t = (6.4 - o.y) / d.y; vec2 w = ((o + t * d).xz - vec2(1.1, 1.6)) / vec2(2.3, 1.5); c += uAube * vec3(.62, .78, 1.) * carreau(w) * 3.4; }   // lucarne : la clarté de la neige
  if (d.y < 0.){ float t = -o.y / d.y; vec2 q = (o + t * d).xz; vec3 b = textureLod(uBois, q * .30 + .2, 1.5).rgb; float r = length(q); vec3 L = uLampe - vec3(q.x, 0., q.y); float r2 = dot(L, L); vec3 e = uLampeC * min(uLampeI * uLampeR * uLampeR * 2.2 * L.y / (r2 * sqrt(r2)), 2.) + uAube * vec3(.42, .60, 1.) * .5 + vec3(.03);
    c = mix(c, vieux(b) * e * (1. - .85 * smoothstep(2.5, 9., r)), smoothstep(0., .06, -d.y)); }
  return c;
}
vec3 monde(vec3 oG, vec3 dG){ vec3 o = (uM * vec4(oG, 1.)).xyz, d = mat3(uM) * dG; return piece(o, d) + lampe(o, d); }
`;
  const PIERRE = `
uniform samplerCube uForme; uniform vec4 uCoupe; uniform float uOuvert, uDedans, uT, uDuree, uSeul; uniform vec3 uLG, uFG;
const float PI = 3.14159265;
vec4 forme(vec3 d){ return textureLod(uForme, d, 0.); }   // rayon de la cavité, de la pierre, croûte
// ce qui passe par l'ouverture de la moitié : 1 si le rayon p→d sort par la coupe, à l'intérieur du bord de la cavité
float jour(vec3 p, vec3 d, float flou){
  if (uSeul > .5) return 1.;
  if (uOuvert < .5) return 0.;
  float c = dot(uCoupe.xyz, d); if (c < 1e-3) return 0.;
  float ep = uCoupe.w - dot(uCoupe.xyz, p), t = max(0., ep / c); vec3 q = p + t * d; float r = max(length(q), 1e-4), w = .015 + flou * t;
  return max(1. - smoothstep(-w, w, r - forme(q / r).r), exp(-max(ep, 0.) * 11.) * .85) * smoothstep(0., .12, c);   // la tranche polie laisse aussi entrer la lumière
}
`;
  const QUARTZ = `
uniform sampler2D uCri, uVoile; uniform samplerCube uSonde; uniform vec3 uSigma, uSigma2, uLaitC; uniform float uTeinte, uLait, uIris, uIndice;
const float S = .785736, C = .618555, INF = 1e9;
const vec2 H = vec2(.5, .8660254);
struct Cri { vec3 p; vec4 q; vec3 a0, a1, b0, b1; float t0, tip, hb, tau, graine, lait, teinte, fiss, bas; };
vec4 tx(int i){ return texelFetch(uCri, ivec2(i & 511, i >> 9), 0); }
vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 tor(vec4 q, vec3 v){ return v + 2. * cross(-q.xyz, cross(-q.xyz, v) + q.w * v); }
vec3 axes(vec2 v){ return vec3(v.x, dot(v, H), dot(v, vec2(-H.x, H.y))); }
Cri lire(int i){ i *= 8; Cri c; vec4 a = tx(i), b = tx(i + 2), d = tx(i + 3), e = tx(i + 4), f = tx(i + 5), g = tx(i + 6);
  c.p = a.xyz; c.t0 = a.w; c.q = tx(i + 1); float s = clamp((uT - a.w) / e.w, .001, 1.); c.tau = e.w * s;
  c.a0 = b.xyz * s; c.tip = b.w * s; c.a1 = d.xyz * s; c.hb = d.w * s; c.b0 = e.xyz * s; c.b1 = f.xyz * s; c.graine = f.w; c.lait = g.x; c.teinte = g.y; c.fiss = g.z; c.bas = g.w * s; return c; }
vec3 normale(int k){ if (k == 12) return vec3(0., 0., -1.); int j = k % 6; float s = j < 3 ? 1. : -1.; j %= 3; vec2 u = s * (j == 0 ? vec2(1., 0.) : j == 1 ? H : vec2(-H.x, H.y)); return k < 6 ? vec3(u, 0.) : vec3(S * u, C); }
// âge relatif de la matière au point local (1 = la peau), et secteur : 1 sous une face r, 0 sous une face z ou m
float age(Cri c, vec3 l, out float sect){ vec3 u = axes(l.xy); vec3 m = max(u / c.a0, -u / c.a1); vec3 p = (S * u + C * l.z) / c.b0, n = (C * l.z - S * u) / c.b1;
  float r = max(max(p.x, p.z), n.y), z = max(max(n.x, n.z), p.y), mm = max(m.x, max(m.y, m.z)); sect = smoothstep(-.03, .03, r - max(z, mm)); return max(max(r, z), mm); }
// sortie du polyèdre depuis l'intérieur : distance et normale (locales)
float fuite(Cri c, vec3 o, vec3 d, float fond, out vec3 n, out int face){
  vec3 u = axes(o.xy), v = axes(d.xy); vec3 sg = step(0., v) * 2. - 1.;
  vec3 av = max(abs(v), 1e-5), t = (mix(c.a1, c.a0, step(0., v)) - sg * u) / av;
  vec3 w = S * u + C * o.z, wv = S * v + C * d.z, x = -S * u + C * o.z, xv = -S * v + C * d.z;
  vec3 p = mix(vec3(INF), (c.b0 - w) / max(wv, 1e-5), step(1e-5, wv)), q = mix(vec3(INF), (c.b1 - x) / max(xv, 1e-5), step(1e-5, xv));
  float m = INF; face = 12;
  if (t.x < m){ m = t.x; face = v.x > 0. ? 0 : 3; } if (t.y < m){ m = t.y; face = v.y > 0. ? 1 : 4; } if (t.z < m){ m = t.z; face = v.z > 0. ? 2 : 5; }
  if (p.x < m){ m = p.x; face = 6; } if (p.y < m){ m = p.y; face = 7; } if (p.z < m){ m = p.z; face = 8; }
  if (q.x < m){ m = q.x; face = 9; } if (q.y < m){ m = q.y; face = 10; } if (q.z < m){ m = q.z; face = 11; }
  if (d.z < -1e-5){ float b = (fond - o.z) / d.z; if (b < m){ m = b; face = 12; } }
  n = normale(face); return max(m, 0.);
}
float fresnel(float c, float n){ c = clamp(c, 0., 1.); float g = n * n - 1. + c * c; if (g <= 0.) return 1.; g = sqrt(g); float a = (g - c) / (g + c), b = (c * (g + c) - 1.) / (c * (g - c) + 1.); return min(1., .5 * a * a * (1. + b * b)); }
vec3 teinteDe(Cri c, vec3 l, vec3 d){   // absorption par unité de longueur
  float sect, a = age(c, l, sect), t = clamp((c.t0 + a * c.tau) / uDuree, 0., 1.);
  float v = smoothstep(.42, .95, t + (bruit(l.xy * 1.3 + l.z * .9 + c.graine).r - .5) * .16) * (.90 + .10 * sin(t * 47. + 2.3 * sin(t * 19.)) + .22 * (1. - smoothstep(0., .035, abs(t - .86))));
  v *= mix(.34, 1., sect) * (.55 + .9 * c.teinte) * uTeinte;
  return mix(uSigma, uSigma2, d.z * d.z) * v + vec3(.25, .22, .2);       // dichroïsme : la teinte tourne un peu avec l'axe
}
float voiles(Cri c, vec3 l){ return smoothstep(.10, .55, texture(uVoile, vec2(l.x + l.y * .7, l.z) * 1.1 + c.graine * 7.).r); }
float nuage(Cri c, vec3 l){ float b = bruit(vec2(l.x + l.y, l.z * .8) * 1.7 + c.graine).g, v = texture(uVoile, vec2(l.y - l.x * .6, l.z * .7) * 1.5 + c.graine * 3.).r; return .12 + 1.5 * b * b + .9 * smoothstep(.08, .5, v); }
vec3 eclaire(vec3 p){   // lumière qui arrive en un point de la cavité (matière laiteuse : pas d'orientation)
  vec3 L = uLG - p; float r2 = dot(L, L) + (uDedans > .5 ? .03 : .012), v = uDedans > .5 ? 1. : jour(p, L / sqrt(r2), .22);
  vec3 F = normalize(uFG - p); float w = jour(p, F, .7);
  return uLampeC * uLampeI * uLampeR * uLampeR * .85 / r2 * v + uAube * vec3(.34, .50, .86) * .42 * w + vec3(uAmb) * vec3(1., .72, 1.15);
}
#if FIN == 2
// ── la grille : le prochain cristal sur le chemin ──
uniform highp usampler2D uTete, uListe; uniform int uCote; uniform float uB;
uint graineA; float hasard(){ graineA = graineA * 747796405u + 2891336453u; uint w = ((graineA >> ((graineA >> 28u) + 4u)) ^ graineA) * 277803737u; w = (w >> 22u) ^ w; return float(w) * 2.3283064365386963e-10; }
bool croise(int i, vec3 O, vec3 D, float tmax, out float t){
  int k = i * 8; vec4 a = tx(k), e = tx(k + 4), g = tx(k + 7); if (uT <= a.w) return false; float s = clamp((uT - a.w) / e.w, .001, 1.); vec3 L = a.xyz - O; float b = dot(L, D); if (dot(L, L) - b * b > g.x * g.x * s * s) return false;
  vec4 q = tx(k + 1); vec3 o = tor(q, -L), d = tor(q, D); vec3 a0 = tx(k + 2).xyz * s, a1 = tx(k + 3).xyz * s, b0 = e.xyz * s, b1 = tx(k + 5).xyz * s;
  vec3 u = axes(o.xy), v = axes(d.xy); v = mix(v, vec3(1e-6), lessThan(abs(v), vec3(1e-6)));
  vec3 t1 = (-a1 - u) / v, t2 = (a0 - u) / v, mn = min(t1, t2), mx = max(t1, t2); float en = max(mn.x, max(mn.y, mn.z)), ex = min(mx.x, min(mx.y, mx.z)); if (en > ex) return false;
  vec3 w = S * u + C * o.z, wv = S * v + C * d.z, x = C * o.z - S * u, xv = C * d.z - S * v; wv = mix(wv, vec3(1e-6), lessThan(abs(wv), vec3(1e-6))); xv = mix(xv, vec3(1e-6), lessThan(abs(xv), vec3(1e-6)));
  vec3 p = (b0 - w) / wv, r = (b1 - x) / xv, pe = mix(p, vec3(-INF), greaterThan(wv, vec3(0.))), px = mix(vec3(INF), p, greaterThan(wv, vec3(0.))), re = mix(r, vec3(-INF), greaterThan(xv, vec3(0.))), rx = mix(vec3(INF), r, greaterThan(xv, vec3(0.)));
  en = max(en, max(max(pe.x, max(pe.y, pe.z)), max(re.x, max(re.y, re.z)))); ex = min(ex, min(min(px.x, min(px.y, px.z)), min(rx.x, min(rx.y, rx.z))));
  if (en >= ex || en < 1e-4 || en >= tmax) return false; if (o.z + en * d.z < 0.) return false; t = en; return true;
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
int gMoi;
vec3 lampeG(vec3 p, vec3 d){ return lampe((uM * vec4(p, 1.)).xyz, mat3(uM) * d); }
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
      Cri c = lire(i); vec3 x = p + t * d, l = tor(c.q, x - c.p), e = tor(c.q, d), g; int f = 0, f2; float m = INF;
      { vec3 u = axes(l.xy); vec3 a = abs(c.a0 - u), b = abs(c.a1 + u), r = abs(c.b0 - S * u - C * l.z), z = abs(c.b1 + S * u - C * l.z);
        for (int k = 0; k < 3; k++){ if (a[k] < m){ m = a[k]; f = k; } if (b[k] < m){ m = b[k]; f = k + 3; } if (r[k] < m){ m = r[k]; f = k + 6; } if (z[k] < m){ m = z[k]; f = k + 9; } } }
      vec3 n = normale(f); float F = fresnel(-dot(e, n), uIndice); vec3 rf = refract(e, n, 1. / uIndice); float s = fuite(c, l - n * 1e-4, rf, c.hb * .3, g, f2); vec3 mi = l + rf * s * .5, T = exp(-min(teinteDe(c, mi, rf) * s, 30.));
      float bl = 1. - smoothstep(c.hb * .5, c.hb * 1.15, l.z + rf.z * s); vec3 fond = eclaire(x) * uLaitC * .8;
      return F * paroi(x, rot(c.q, reflect(e, n))) + (1. - F) * T * mix(paroi(x, rot(c.q, rf)), fond, bl);
    } }
#endif
  if (ouvre > .5) return monde(p, d);
  vec3 r = paroi(p, d); if (uDedans > .5) r += lampeG(p, d); return r;
#endif
}
vec3 couche(float c, float e){ vec3 f = 4. * PI * e * c / vec3(620., 540., 455.); return .5 - .5 * cos(f); }   // lame mince : e en nm, c = cosinus
// ── la lumière qui revient du corps du cristal ──
vec3 corps(Cri c, vec3 o, vec3 d){
  vec3 L = vec3(0.), T = vec3(1.), lu0 = vec3(0.), diffus = uSeul > .5 ? vec3(0.) : .30 * exp(-uSigma * .045); float fond = uSeul > .5 ? c.bas : c.hb * .16;
  vec4 h = bruit(vec2(c.graine * 13.7, c.graine * 5.1));
  vec3 nF = normalize(vec3(h.xy * 2. - 1., (h.z - .5) * 1.4) + 1e-3); float pF = dot(nF, vec3(0., 0., mix(c.hb, c.tip, .45)));   // un plan de fracture cicatrisée
  for (int b = 0; b < REBONDS; b++){
    vec3 n; int f; float s = fuite(c, o, d, fond, n, f);
    if (uOuvert > .5){ vec3 N = tor(c.q, uCoupe.xyz); float w = uCoupe.w - dot(uCoupe.xyz, c.p), k = dot(N, d); if (k > 1e-4){ float tc = (w - dot(N, o)) / k; if (tc > 1e-4 && tc < s){ s = tc; n = N; f = 13; } } }
    vec3 x = o + s * d;
    // voile ou fracture irisée traversés en route
    float k = dot(nF, d), tf = (pF - dot(nF, o)) / (abs(k) < 1e-4 ? 1e-4 : k);
    if (c.fiss > SEUIL && tf > 1e-4 && tf < s){ vec3 y = o + tf * d; vec4 g = bruit(y.xy * 2.1 + y.z * 1.7 + c.graine * 3.); float mas = c.fiss > .86 ? smoothstep(.60, .74, g.r + .25 * g.g) : smoothstep(.46, .62, g.r + .25 * g.g); vec3 pG = c.p + rot(c.q, y);
      if (c.fiss > .86){ vec3 R = couche(abs(k), 260. + 900. * g.g) * mas * uIris, e = sortie(pG, rot(c.q, reflect(d, nF)), false); R = mix(vec3(dot(R, vec3(.33))), R, .7); L += T * R * .45 * min(e, vec3(.8)) * smoothstep(.03, .25, e.g); T *= 1. - .25 * R; }
      else { float a = .6 * mas * voiles(c, y.zxy) * min(uLait, 1.); L += T * a * eclaire(pG) * uLaitC; T *= 1. - a; } }
#if FIN == 2
    vec3 m1 = o + d * s * .28, m2 = o + d * s * .72; vec3 a1 = teinteDe(c, m1, d), a2 = teinteDe(c, m2, d);
    float haut = max(c.hb, .02), de = .25 * haut * (h.x - .5), l1 = 1. - smoothstep(haut * .15, haut * .80, m1.z + de), l2 = 1. - smoothstep(haut * .15, haut * .80, m2.z + de); l1 *= nuage(c, m1); l2 *= nuage(c, m2);
    if (uSeul > .5){ l1 *= .4 + .6 * voiles(c, m1); l2 *= .4 + .6 * voiles(c, m2); } else { l1 = max(l1, .12 * voiles(c, m1)); l2 = max(l2, .12 * voiles(c, m2)); }
    float mu = (4. + 17. * c.lait) * uLait, q1 = exp(-l1 * mu * s * .5), q2 = exp(-l2 * mu * s * .5); vec3 e1 = exp(-min(a1 * s * .5, 30.)), e2 = exp(-min(a2 * s * .5, 30.));
    float pr = mix(.32, 1., smoothstep(0., 1., m1.z / max(c.tip, .01))); if (uOuvert > .5) pr = max(pr, exp(-max(uCoupe.w - dot(uCoupe.xyz, c.p + rot(c.q, m1)), 0.) * 9.));
    vec3 lu = eclaire(c.p + rot(c.q, m1)) * uLaitC * pr;
#if FIN == 2
    if (b == 0 && uSeul < .5 && l1 + l2 > .03){ vec3 O = c.p + rot(c.q, m2), D = uLG + (vec3(hasard(), hasard(), hasard()) - .5) * uLampeR * 3.5 - O; float r = length(D), t; D /= r; if (cherche(O, D, min(r, .5), gMoi, t) >= 0) lu *= mix(1., .45, smoothstep(.03, .6, l1 + l2)); }
#endif
    L += T * (1. - e1.g * e2.g) * diffus * lu; L += T * sqrt(e1) * lu * (1. - q1); T *= e1 * q1; L += T * sqrt(e2) * lu * (1. - q2); T *= e2 * q2;
#else
    vec3 m1 = o + d * s * .5; float haut = max(c.hb, .02), l1 = 1. - smoothstep(haut * .15, haut * .80, m1.z + .25 * haut * (h.x - .5)), mu = (4. + 17. * c.lait) * uLait;
    if (b == 0 && l1 > 0.) l1 *= nuage(c, m1); if (uSeul > .5) l1 *= .7; float q1 = exp(-l1 * mu * s);
    vec3 e1 = exp(-min(teinteDe(c, m1, d) * s, 30.));
    if (b == 0){ lu0 = eclaire(c.p + rot(c.q, m1)) * uLaitC; float pr = mix(.32, 1., smoothstep(0., 1., m1.z / max(c.tip, .01))); if (uOuvert > .5) pr = max(pr, exp(-max(uCoupe.w - dot(uCoupe.xyz, c.p + rot(c.q, m1)), 0.) * 9.)); lu0 *= pr * (uDedans > .5 ? .72 : .92); }   // les ombres entre cristaux, en moyenne
    vec3 lu = lu0; L += T * (1. - e1.g) * diffus * lu; L += T * sqrt(e1) * lu * (1. - q1) * .70; T *= e1 * q1;
#endif
    if (f == 12){ if (uSeul < .5) return L + T * lu * .8; vec4 g = bruit(x.xy * 1.7 + c.graine); n = normalize(n + vec3(g.r - .5, g.g - .5, 0.) * .9); if (dot(d, n) < .05) n = vec3(0., 0., -1.); }
    if (max(T.r, max(T.g, T.b)) < .01) return L;
    float enfoui = uSeul > .5 || f == 13 ? 0. : 1. - smoothstep(c.hb * .55, c.hb * .95, x.z), F = fresnel(dot(d, n), 1. / uIndice);
    if (enfoui > 0.){ L += T * enfoui * lu * .5; T *= 1. - enfoui; }
    vec3 pG = c.p + rot(c.q, x);
#if FIN == 2
    if (b > 0){ if (F > .999 || hasard() < F){ d = reflect(d, n); o = x + d * 1e-5; continue; } return L + T * sortie(pG, rot(c.q, refract(d, -n, uIndice)), true); }
    if (F < .999) L += T * (1. - F) * sortie(pG, rot(c.q, refract(d, -n, uIndice)), true);
#else
    if (F < .999) L += T * (1. - F) * sortie(pG, rot(c.q, refract(d, -n, uIndice)), false);
#endif
    T *= F; if (T.g + T.b + T.r < .02) return L;
    d = reflect(d, n); o = x + d * 1e-5;
  }
  return L + T * (uSeul > .5 ? piece(c.p, vec3(0., .3, .9)) : paroi(c.p, rot(c.q, d)) * .8);
}
// relief des faces : stries horizontales sur le prisme, ondulations de croissance sur les pointes
vec3 relief(Cri c, vec3 l, vec3 n, int f, float loin){
  float at = 1. / (1. + loin * 1.2);
  if (f < 6){ float z = l.z / max(c.tip, .02), a = bruit(vec2(z * 1.9 + c.graine, float(f) * .137 + c.graine)).a - .5, b = bruit(vec2(z * .43 + c.graine * 3., float(f) * .21)).r - .5; n.z += a * .13 * at + b * .16; }
  else { vec3 t = normalize(cross(n, vec3(.31, .87, .2))), u = cross(n, t); vec2 p = vec2(dot(l, t), dot(l, u)) / max(c.tip, .02) * .33 + c.graine * 3.; vec4 a = bruit(p), b = bruit(p * 4.1 + .4); n += t * ((a.r - .5) * .055 + (b.b - .5) * .03 * at) + u * ((a.g - .5) * .055 + (b.a - .5) * .012 * at); }
  return normalize(n);
}
// arête minuscule arrondie : la face voisine prend le relais sur le fil
vec3 arete(Cri c, vec3 l, vec3 n, int f, float w, out float fil){
  vec3 u = axes(l.xy), a = c.a0 - u, b = c.a1 + u, r = c.b0 - S * u - C * l.z, z = c.b1 + S * u - C * l.z; float m = INF; int k = f;
  for (int i = 0; i < 3; i++){ if (i != f && a[i] < m){ m = a[i]; k = i; } if (i + 3 != f && b[i] < m){ m = b[i]; k = i + 3; } if (i + 6 != f && r[i] < m){ m = r[i]; k = i + 6; } if (i + 9 != f && z[i] < m){ m = z[i]; k = i + 9; } }
  fil = 1. - smoothstep(.35 * w, w, m); vec3 v = normale(k); if (dot(n, v) < -.8){ fil = 0.; return n; } return normalize(n + v);   // jamais deux faces opposées : leur somme est nulle
}
`;
  const VS_CRI = TETE + `
layout(location=0) in vec4 aP; uniform sampler2D uCri; uniform mat4 uVP; uniform float uT; out vec3 vP; flat out int vI; flat out int vF; invariant gl_Position;
vec4 tx(int i){ return texelFetch(uCri, ivec2(i & 511, i >> 9), 0); }
void main(){ int k = int(aP.w + .5); vI = k / 16; vF = k % 16; vec4 a = tx(vI * 8), q = tx(vI * 8 + 1); float s = uT > a.w ? clamp((uT - a.w) / tx(vI * 8 + 4).w, .001, 1.) : 0.; vec3 v = aP.xyz * s;
  vP = a.xyz + v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); gl_Position = uVP * vec4(vP, 1.); }`;
  const FS_NUIT = TETE + 'in vec3 vP; uniform vec4 uCoupe; uniform float uOuvert; void main(){ if (uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard; }';
  const FIN_CRI = `
in vec3 vP; flat in int vI; flat in int vF; out vec4 o; uniform vec3 uOeil; uniform float uPix, uImage;
void main(){
#if FIN == 2
  graineA = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(uImage) * 26699u + 1u;
#elif FIN == 0
  if (uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard;
#endif
  gMoi = vI; Cri c = lire(vI); vec3 V = vP - uOeil; float loin = length(V); V /= loin; vec3 l = tor(c.q, vP - c.p), d = tor(c.q, V), n = normale(vF);
  float px = uPix * loin, fil; vec3 m = relief(c, l, n, vF, px * 900.); float cs = -dot(m, d); if (cs < .02){ m = normalize(m - d * (.02 - cs)); cs = max(.02, -dot(m, d)); }
  float F = fresnel(cs, uIndice); vec3 R = rot(c.q, reflect(d, m)), G = rot(c.q, n); float ded = dot(R, G); if (ded < .01) R = normalize(R + G * (.01 - ded));
  float enf = uSeul > .5 ? 1. : mix(.25, 1., smoothstep(c.hb * .5, c.hb * 1.1, l.z));
  vec3 L = F * enf * sortie(vP, R, true) + (1. - F) * corps(c, l - n * 1e-5, refract(d, m, 1. / uIndice));
  // le fil de l'arête : un biseau minuscule, d'une seule orientation, qui prend la lumière d'un bloc
  vec3 bi = arete(c, l, n, vF, max(.0018, px * 1.5), fil); if (fil > 0.){ float cb = max(.05, -dot(bi, d)); L = mix(L, min(fresnel(cb, uIndice) * 1.1 * sortie(vP + G * 1e-4, rot(c.q, reflect(d, bi)), false), vec3(1.3)) + L * .7, fil * .7 * enf); }
  if (isnan(L.r + L.g + L.b)) L = vec3(0.);
  o = vec4(min(max(L, 0.), vec3(14.)), 1.);
}`;
  /* la tranche : à qui appartient chaque point du plan de coupe (le cristal arrivé le premier : le tampon de profondeur trie les instants) */
  const VS_TRANCHE = TETE + `
layout(location=0) in float aI; uniform sampler2D uCri; uniform vec4 uCoupe; uniform vec3 uA, uB2; uniform float uE; flat out int vI; out vec3 vP;
void main(){ vI = int(aI + .5); int t = vI * 8; vec4 a = texelFetch(uCri, ivec2(t & 511, t >> 9), 0), g = texelFetch(uCri, ivec2((t + 7) & 511, (t + 7) >> 9), 0); float h = dot(uCoupe.xyz, a.xyz) - uCoupe.w, r = sqrt(max(0., g.x * g.x - h * h));
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., q = vec2(dot(uA, a.xyz), dot(uB2, a.xyz)) + k * r; vP = uCoupe.xyz * uCoupe.w + uA * q.x + uB2 * q.y; gl_Position = vec4(q / uE, 0., 1.); }`;
  const FS_TRANCHE = 'flat in int vI; in vec3 vP; out vec4 o; void main(){ Cri c = lire(vI); vec3 l = tor(c.q, vP - c.p); if (l.z < c.bas || c.t0 > uT) discard; float s, a = age(c, l, s); if (a > 1.) discard; gl_FragDepth = clamp((c.t0 + a * c.tau) / (uDuree * 1.2), 0., 1.); o = vec4(float(vI + 1), 0., 0., 1.); }';

  const ROCHE = `
uniform sampler2D uRoche, uAgate; uniform vec3 uOeil; uniform float uPix;
vec3 lin(vec3 c){ return c * c * (.3 + .7 * c); }
vec3 tri(sampler2D t, vec3 p, vec3 w){ return texture(t, p.zy).rgb * w.x + texture(t, p.xz).rgb * w.y + texture(t, p.xy).rgb * w.z; }
float triL(vec3 p, vec3 w){ return dot(tri(uRoche, p, w), vec3(.33)); }
vec3 lumieres(vec3 pW, vec3 n, vec3 v, float rug, float spe){   // roche et tranche polie : lampe, aube, poêle, rebond du bois
  vec3 L = uLampe - pW; float r2 = dot(L, L); L /= sqrt(r2); float E = uLampeI * uLampeR * uLampeR * 2.2 / r2; vec3 c = uLampeC * E * max(0., dot(n, L));
  vec3 h = normalize(L - v); c += uLampeC * E * spe * pow(max(1e-4, dot(n, h)), rug) * max(0., dot(n, L)) * (rug + 2.) * .125;
  vec3 F = normalize(vec3(-.7, 3.7, -4.6) - pW); c += uAube * vec3(.42, .60, 1.) * .55 * max(0., dot(n, F) * .75 + .25); c += uAube * vec3(.42, .60, 1.) * .22 * max(0., dot(n, normalize(vec3(-5.2, 2.9, 1.2) - pW)));
  c += vec3(1., .42, .14) * .20 * max(0., dot(n, normalize(vec3(.92, .1, .36)))); c += vec3(.030, .022, .020) * (1. + .6 * n.y); return c * smoothstep(-.35, .55, pW.y); }
`;
  const VS_SURF = TETE + 'layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uVP; out vec3 vP, vN; void main(){ vP = aP; vN = aN; gl_Position = uVP * vec4(aP, 1.); }';
  const FS_ROCHE = `
in vec3 vP, vN; out vec4 o; uniform vec4 uTrait; uniform float uCraie;
void main(){ if (uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard; vec3 n = normalize(vN), w = n * n * n * n; w /= w.x + w.y + w.z; vec3 p = vP * .62 + .13; const float e = .004;
  float h = triL(p, w); vec3 g = vec3(triL(p + vec3(e, 0., 0.), w), triL(p + vec3(0., e, 0.), w), triL(p + vec3(0., 0., e), w)) - h; g -= n * dot(g, n); vec3 m = normalize(n - g * 5.5);
  vec3 a = lin(tri(uRoche, p, w)) * .85; float tr = abs(dot(uTrait.xyz, vP) - uTrait.w) + (bruit(vP.xz * 2.3).r - .5) * .012; a = mix(a, vec3(.80, .78, .72), uCraie * (1. - smoothstep(.006, .014, tr)) * smoothstep(.16, .34, h) * (.45 + .55 * bruit(vP.xy * 5.).a)); float cr = smoothstep(.10, .34, h); vec3 pW = (uM * vec4(vP, 1.)).xyz, v = normalize(vP - uOeil);
  o = vec4(min(a * mix(.45, 1., cr) * lumieres(pW, mat3(uM) * m, mat3(uM) * v, 14., .10 * cr), 40.), 1.); }`;
  const FS_PAROI = `
in vec3 vP, vN; out vec4 o; uniform vec3 uLaitC;
vec3 eclaireP(vec3 p, vec3 n){ vec3 L = uLG - p; float r2 = max(dot(L, L), .02); L /= sqrt(r2); float v = uDedans > .5 ? 1. : jour(p, L, .22); vec3 F = normalize(uFG - p);
  return uLampeC * uLampeI * uLampeR * uLampeR * 1.6 / r2 * v * (.25 + .75 * max(0., dot(n, L))) + uAube * vec3(.34, .5, .86) * .4 * jour(p, F, .7) + vec3(uAmb); }
void main(){ if (uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard; vec3 n = normalize(vN); vec4 b = bruit(vP.xy * .7 + vP.z * .5), k = bruit(vP.zy * 3.1 + vP.x); n = normalize(n + (vec3(b.r, b.g, k.r) - .5) * .7);
  float jeune = 1. - smoothstep(0., .25, uT / uDuree); vec3 a = mix(uLaitC * .35, vec3(.42, .45, .50), jeune) * (.6 + .5 * k.g); o = vec4(a * eclaireP(vP, n), 1.); }`;
  /* la coupe polie : roche, rubans d'agate, cristaux tranchés (on voit dedans), vide */
  const VS_COUPE = TETE + 'uniform vec4 uCoupe; uniform vec3 uA, uB2; uniform float uE; uniform mat4 uVP; out vec3 vP; out vec2 vQ; void main(){ vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; vQ = k * uE; vP = uCoupe.xyz * uCoupe.w + uA * vQ.x + uB2 * vQ.y; gl_Position = uVP * vec4(vP, 1.); }';
  const FS_COUPE = `
in vec3 vP; in vec2 vQ; out vec4 o; uniform sampler2D uTranche; uniform vec3 uA, uB2; uniform float uE, uImage, uMiroir;
void main(){
#if FIN == 2
  graineA = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(uImage) * 26699u + 7u;
#endif
  float r = length(vP); vec3 di = vP / max(r, 1e-4); vec4 f = forme(di); if (r > f.g) discard;
  vec3 V = normalize(vP - uOeil), N = uCoupe.xyz, pW = (uM * vec4(vP, 1.)).xyz; if (dot(V, N) > 0.) discard;
  vec4 g = bruit(vQ * .8); vec3 m = normalize(N + (vec3(g.r, g.g, g.b) - .5) * .012); float F = fresnel(max(.02, -dot(m, V)), uIndice);
  vec3 refl = monde(vP + N * 1e-3, reflect(V, m));
  float e = r - f.r;                                              // profondeur dans la croûte
  if (e < 0.){                                                    // cristal tranché, ou le vide
    vec2 t = (vQ * vec2(uMiroir, 1.) / uE * .5 + .5) * vec2(textureSize(uTranche, 0)) - .5; ivec2 b = ivec2(floor(t)); int qui = -1; float mn = INF;
    for (int k = 0; k < 4; k++){ int i = int(texelFetch(uTranche, b + ivec2(k & 1, k >> 1), 0).r + .5) - 1; if (i < 0 || i == qui) continue; Cri c = lire(i); vec3 l = tor(c.q, vP - c.p); float s, a = age(c, l, s), T = c.t0 + a * c.tau; if (a <= 1. && T < mn){ mn = T; qui = i; } }
    if (qui < 0) discard;
    gMoi = qui; Cri c = lire(qui); vec3 l = tor(c.q, vP - c.p), d = tor(c.q, V), n = tor(c.q, m); vec3 L = corps(c, l + d * 1e-5, refract(d, n, 1. / uIndice));
    float bl = (1. - smoothstep(c.hb * .04, c.hb * .66, l.z + (g.g - .5) * c.hb * .5)) * min(uLait, 1.), fi = bruit(vec2(atan(l.y, l.x) * .9 + c.graine, l.z * .5)).a, vo = texture(uVoile, vQ * vec2(uMiroir, 1.) * 1.6 + c.graine).r;
    L = mix(L, uLaitC * (.34 + .30 * c.graine + .22 * fi) * (.75 + .6 * vo) * (.72 + .28 * smoothstep(0., .10, -e)) * lumieres(pW, mat3(uM) * N, mat3(uM) * V, 60., 0.), bl * .72); L = F * refl + (1. - F) * L;
    if (isnan(L.r + L.g + L.b)) L = vec3(0.); o = vec4(min(max(L, 0.), vec3(60.)), 1.); return;
  }
  vec3 lum = lumieres(pW, mat3(uM) * N, mat3(uM) * V, 60., 0.); vec2 u = vec2(dot(di, uA) * uMiroir, dot(di, uB2)); float ang = atan(u.y, u.x) / PI, x = e / f.b; g = bruit(vQ * vec2(uMiroir, 1.) * .8);
  x += (g.r - .5) * .22 * x + (bruit(vQ * vec2(uMiroir, 1.) * 2.7).g - .5) * .06;
  vec3 a = lin(texture(uAgate, vec2(ang * 3., .06 + clamp(x, 0., 1.4) * .62)).rgb) * vec3(.90, .93, 1.02);
  vec3 pn = N * N * N * N; vec3 ro = lin(tri(uRoche, vP * .8 + .3, pn / (pn.x + pn.y + pn.z))) * .62; float li = smoothstep(.97, 1.04, x);
  vec3 al = mix(a * .95, ro, li) * (1. - .45 * (1. - smoothstep(0., .10, abs(x - 1.02))));
  o = vec4(al * lum + F * mix(1., .35, li) * refl, 1.); }`;
  const FS_FOND = `
in vec2 vUv; out vec4 o; uniform mat3 uRegard; uniform vec3 uOeil; uniform vec2 uChamp, uDecal; uniform vec4 uOmbre[2]; uniform float uSimple;
void main(){ vec3 d = normalize(uRegard * vec3((vUv * 2. - 1. - uDecal) * uChamp, -1.)); vec3 c; if (uSimple > .5 || d.y > -.08) c = piece(uOeil, d) * .55; else c = vec3(.012); if (uSimple > .5){ o = vec4(c, 1.); return; }
  if (d.y < -.001){ float t = -uOeil.y / d.y; vec3 p = uOeil + t * d; vec2 q0 = p.xz * .30 + .2; vec3 b = texture(uBois, q0).rgb; float g = dot(texture(uBois, q0 + vec2(.003, 0.)).rgb - b, vec3(.33)); b = vieux(b); vec3 n = normalize(vec3(-g * 1.2, 1., g * .5));
    vec3 L = uLampe - p; float r2 = dot(L, L); L /= sqrt(r2); float ol = 1., oa = 1., of = 1.; vec3 F = normalize(vec3(-.7, 3.7, -4.6) - p);
    for (int i = 0; i < 2; i++){ float R = uOmbre[i].w; if (R < .01) continue; vec3 q = uOmbre[i].xyz - p; float u = dot(q, L), e = length(q - u * L); if (u > 0.) ol *= smoothstep(R * .72, R * 1.12 + .10 * u, e); u = dot(q, F); e = length(q - u * F); if (u > 0.) of *= .05 + .95 * smoothstep(R * .35, R * 1.5, e); oa *= .05 + .95 * smoothstep(.1, 1.7, length(q.xz) / R); }
    vec3 e = uLampeC * uLampeI * uLampeR * uLampeR * 2.2 / r2 * max(0., dot(n, L)) * ol + uAube * vec3(.42, .60, 1.) * .62 * of + vec3(1., .42, .14) * .16 * smoothstep(-2., 4., p.x) + vec3(.02);
    float k = .05 + .5 * pow(max(1e-4, 1. - max(0., -d.y)), 4.); vec3 rr = reflect(d, normalize(vec3(n.x * .5, 1., n.z * .5))); float tt = (-4.6 - p.z) / min(rr.z, -.05); vec2 ww = ((p + tt * rr).xy - vec2(-.7, 3.7)) / vec2(3.8, 2.8); vec3 s = uAube * ciel(ww.y) * exp(-min(dot(ww, ww) * 1.1, 30.)) * k * 1.3 * of; float pres = 1. - smoothstep(2.5, 9., length(p.xz - vec2(0., .4)));
    c = mix(c * .4, b * e * oa + s, pres); }
  o = vec4(max(c, 0.), 1.); }`;
  const FS_CUMUL = TETE + 'in vec2 vUv; out vec4 o; uniform sampler2D uNeuf, uVieux; uniform float uPart; void main(){ vec3 a = texelFetch(uNeuf, ivec2(gl_FragCoord.xy), 0).rgb, b = texelFetch(uVieux, ivec2(gl_FragCoord.xy), 0).rgb; o = vec4(uPart > .999 ? texture(uNeuf, vUv).rgb : mix(b, a, uPart), 1.); }';

  /* ─────────── la palette des quartz (absorption par unité de longueur, rayon de pierre = 1) ─────────── */
  Q.MATIERES = {
    amethyste: { nom: 'Améthyste', sigma: [20, 41, 4.4], sigma2: [13.5, 42, 6.6], teinte: 1, lait: 1, laitC: [0.82, 0.76, 0.91] },
    roche: { nom: 'Cristal de roche', sigma: [0.2, 0.2, 0.2], sigma2: [0.2, 0.2, 0.2], teinte: 0.2, lait: 0.9, laitC: [0.88, 0.90, 0.93] },
    fume: { nom: 'Quartz fumé', sigma: [13, 18, 25], sigma2: [11, 17, 25], teinte: 1, lait: 0.8, laitC: [0.84, 0.80, 0.76] },
    citrine: { nom: 'Citrine', sigma: [1.6, 9, 34], sigma2: [2.4, 11, 34], teinte: 0.9, lait: 0.9, laitC: [0.92, 0.86, 0.76] }
  };

  /* ─────────── le moteur ─────────── */
  Q.creer = function (canvas, o) {
    o = o || {};
    const M = { perdu: false, geode: null, w: 0, h: 0, stats: {} };
    const Pc = P(), C = window.VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'quartz', perdu() { M.perdu = true; }, restaure() { tout(true); M.perdu = false; if (o.restaure) o.restaure(); } });
    if (!C) return null;
    const gl = C.gl, T = window.TIRAGE.creer(C, { niveaux: 6 });
    M.C = C; M.gl = gl;
    let R = null, geo = null, cadre = null, nCumul = 0; const images = {};

    function compiler() {
      const def = (fin, reb) => '#define FIN ' + fin + '\n#define REBONDS ' + reb + '\n#define SEUIL ' + (fin === 2 ? '.52' : '.86') + '\n', J = {};
      const cri = (fin, reb) => C.programme(VS_CRI, TETE + def(fin, reb) + MONDE + PIERRE + QUARTZ + FIN_CRI, 'quartz ' + fin);
      const coupe = (fin, reb) => C.programme(VS_COUPE, TETE + def(fin, reb) + MONDE + PIERRE + QUARTZ + ROCHE + FS_COUPE, 'coupe ' + fin);
      J.cri = [cri(0, 2), cri(1, 3), cri(2, 6)]; J.coupe = [null, coupe(1, 3), coupe(2, 6)];
      J.nuit = C.programme(VS_CRI, FS_NUIT, 'profondeur'); J.tranche = C.programme(VS_TRANCHE, TETE + def(1, 1) + MONDE + PIERRE + QUARTZ + FS_TRANCHE, 'tranche');
      J.roche = C.programme(VS_SURF, TETE + MONDE + PIERRE + ROCHE + FS_ROCHE, 'roche'); J.paroi = C.programme(VS_SURF, TETE + MONDE + PIERRE + FS_PAROI, 'paroi');
      J.fond = C.programme(null, TETE + MONDE + FS_FOND, 'fond'); J.cumul = C.programme(null, FS_CUMUL, 'cumul');
      return J;
    }
    /* uniformes typés, cubes et entiers compris */
    function poser(p, u) {
      gl.useProgram(p.p); let un = 0;
      for (const k in u) {
        const l = p.u[k], v = u[k]; if (l == null || v == null) continue; const t = p.types[k];
        if (t === gl.SAMPLER_2D || t === gl.UNSIGNED_INT_SAMPLER_2D || t === gl.SAMPLER_CUBE) { gl.activeTexture(gl.TEXTURE0 + un); gl.bindTexture(t === gl.SAMPLER_CUBE ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, v.t || v); gl.uniform1i(l, un++); }
        else if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT) gl.uniform1i(l, v); else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v);
        else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v); else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v);
      }
    }
    /* bruit raccordable, quatre voies : nuages, nuages serrés, filaments, grain */
    function texBruit() {
      const n = 256, D = new Uint8Array(n * n * 4), r = Pc.alea(77);
      const champ = (oct, pers, base) => {
        const F = new Float32Array(n * n); let a = 1;
        for (let e = 0; e < oct; e++) {
          const c = base << e; if (c > n) break; const G = Float32Array.from({ length: c * c }, r);
          for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const u = x * c / n, v = y * c / n, i = Math.floor(u), j = Math.floor(v), i1 = (i + 1) % c, j1 = (j + 1) % c; let fx = u - i, fy = v - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            F[y * n + x] += a * ((G[j * c + i] * (1 - fx) + G[j * c + i1] * fx) * (1 - fy) + (G[j1 * c + i] * (1 - fx) + G[j1 * c + i1] * fx) * fy);
          }
          a *= pers;
        }
        let mn = 9, mx = -9; for (const v of F) { mn = Math.min(mn, v); mx = Math.max(mx, v); } return F.map((v) => (v - mn) / (mx - mn));
      };
      const A = champ(5, 0.55, 4), B = champ(5, 0.6, 8), E = champ(4, 0.6, 6), G = champ(3, 0.8, 32);
      for (let i = 0; i < n * n; i++) { D[i * 4] = A[i] * 255; D[i * 4 + 1] = B[i] * 255; D[i * 4 + 2] = (1 - Math.abs(2 * E[i] - 1)) * 255; D[i * 4 + 3] = G[i] * 255; }
      return C.texture(n, n, { donnees: D, repete: true, mip: true, aniso: true });
    }
    const uni = (r, v, b) => C.texture(1, 1, { donnees: new Uint8Array([r, v, b, 255]), repete: true });
    function cube(n, fi, fo, ty, data) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, fi, n, n, 0, fo, ty, Array.isArray(data) ? data[f] : data || null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
      return t;
    }
    function tout(retour) {
      geo = null; cadre = null; vif = null; if (retour) T.restaurer();
      R = compiler(); R.bruit = texBruit(); R.tRoche = uni(120, 105, 95); R.tAgate = uni(170, 178, 192); R.tBois = uni(120, 80, 45); R.tVoile = uni(30, 30, 30);
      for (const k in images) M.image(k, images[k]);
      R.cubeN = 128; R.cube = C.caps.cible16 ? cube(R.cubeN, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT) : cube(R.cubeN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); R.noir = cube(1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 5, 10, 255]));
      R.cubeF = gl.createFramebuffer(); R.cubeZ = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, R.cubeZ); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, R.cubeN, R.cubeN);
      R.vide = gl.createVertexArray(); if (M.geode) M.charger(M.geode); if (M.w) M.taille(M.w, M.h);
    }
    M.image = (k, i) => { if (!i) return; images[k] = i; k = 't' + k[0].toUpperCase() + k.slice(1); if (R) { C.liberer(R[k]); R[k] = C.texture(0, 0, { source: i, repete: true, mip: true, aniso: true }); } M.neuf = true; };

    const vao = (data, tailles, indices) => {
      const v = gl.createVertexArray(), b = gl.createBuffer(), n = tailles.reduce((a, x) => a + x, 0); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      let d = 0, e = null; tailles.forEach((t, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, n * 4, d * 4); d += t; });
      if (indices) { e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW); } gl.bindVertexArray(null);
      return { v, b, e, n: indices ? indices.length : data.length / n };
    };
    const jeter = (g) => { if (g) { gl.deleteVertexArray(g.v); gl.deleteBuffer(g.b); if (g.e) gl.deleteBuffer(g.e); } };
    /* sphère déformée : rayon selon la direction */
    function coquille(rayon, nu, nv, sens) {
      const D = new Float32Array((nu + 1) * (nv + 1) * 6), I = new Uint32Array(nu * nv * 6), e = 0.012, pos = (a, b) => { const s = Math.sin(b), d = [s * Math.cos(a), Math.cos(b), s * Math.sin(a)], r = rayon(d); return [d[0] * r, d[1] * r, d[2] * r]; };
      let k = 0;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const a = i / nu * 2 * Math.PI, b = Math.min(Math.PI - 1e-3, Math.max(1e-3, j / nv * Math.PI)), ea = e / Math.max(0.05, Math.sin(b)), p = pos(a, b), pa = pos(a + ea, b), ma = pos(a - ea, b), pb = pos(a, b + e), mb = pos(a, b - e);
        let n = Pc.unit(Pc.croix([pa[0] - ma[0], pa[1] - ma[1], pa[2] - ma[2]], [pb[0] - mb[0], pb[1] - mb[1], pb[2] - mb[2]])); if ((n[0] * p[0] + n[1] * p[1] + n[2] * p[2]) * sens < 0) n = n.map((v) => -v);
        D.set(p, k); D.set(n, k + 3); k += 6;
      }
      k = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
      return vao(D, [3, 3], I);
    }

    /* charger une géode (ou une pointe seule) */
    M.charger = function (G) {
      M.geode = G; if (geo) { ['cri', 'ext', 'int', 'qui'].forEach((k) => jeter(geo[k])); ['tex', 'tranche'].forEach((k) => C.liberer(geo[k])); gl.deleteTexture(geo.forme); gl.deleteTexture(geo.tete); gl.deleteTexture(geo.liste); }
      const L = G.cristaux, d = Pc.donnees(L), g = Pc.grille(L); geo = { n: L.length, g };
      geo.tex = C.texture(d.l, d.h, { format: 'rgba32f', filtre: 'proche', donnees: d.D }); geo.cri = vao(Pc.sommets(L), [4]); geo.qui = null;
      const ent = (l, h, fi, fo, ty, data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, fi, l, h, 0, fo, ty, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); return t; };
      geo.tete = ent(g.cote * g.cote, g.cote, gl.RG32UI, gl.RG_INTEGER, gl.UNSIGNED_INT, g.tete); geo.liste = ent(g.lS, g.hS, gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, g.corps);
      const n = 64, F = Array.from({ length: 6 }, () => new Float32Array(n * n * 4).fill(1));
      if (G.forme) {
        const D = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
        for (let f = 0; f < 6; f++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = Pc.unit(D[f]((i + 0.5) / n * 2 - 1, (j + 0.5) / n * 2 - 1)); F[f].set([G.forme.interieur(q), G.forme.exterieur(q), G.forme.croute(q), 0], (j * n + i) * 4); }
        geo.ext = coquille(G.forme.exterieur, 144, 88, 1); geo.int = coquille((q) => G.forme.interieur(q) + 0.004, 96, 60, -1);
      }
      geo.forme = cube(n, gl.RGBA16F, gl.RGBA, gl.FLOAT, F);
      geo.tranche = C.cible(1024, 1024, { format: 'rgba16f', filtre: 'proche', profondeur: true }); geo.cle = ''; M.neuf = true;
    };

    /* la vue en mouvement se dessine plus petite (M.part) et s'agrandit à la composition ; la vue posée, à pleine définition */
    let vif = null;
    function jeterVif() { if (!vif) return; C.liberer(vif.hdr); if (vif.ms) { gl.deleteFramebuffer(vif.ms); gl.deleteRenderbuffer(vif.mc); gl.deleteRenderbuffer(vif.mz); } vif = null; }
    function faireVif() {
      const w = Math.max(2, Math.round(M.w * M.part)), h = Math.max(2, Math.round(M.h * M.part)); if (vif && vif.w === w && vif.h === h) return; jeterVif();
      vif = { w, h, hdr: C.cible(w, h, { format: 'rgba16f', profondeur: true }) };
      const n = C.caps.cible16 ? Math.min(4, (gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0])[0] || 0) : 0; if (n < 2) return;
      vif.ms = gl.createFramebuffer(); vif.mc = gl.createRenderbuffer(); vif.mz = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, vif.ms);
      gl.bindRenderbuffer(gl.RENDERBUFFER, vif.mc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, vif.mc);
      gl.bindRenderbuffer(gl.RENDERBUFFER, vif.mz); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, vif.mz);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(vif.ms); gl.deleteRenderbuffer(vif.mc); gl.deleteRenderbuffer(vif.mz); vif.ms = null; }
    }
    M.part = 0.7;
    M.taille = function (w, h) {
      if (cadre && cadre.w === w && cadre.h === h) return;
      M.w = w; M.h = h; if (cadre) { C.liberer(cadre.hdr); C.liberer(cadre.cumul); }
      cadre = { w, h, hdr: C.cible(w, h, { format: 'rgba16f', profondeur: true }), cumul: C.double(w, h, { format: 'rgba32f', filtre: 'proche' }) };
      T.taille(w, h); nCumul = 0; M.neuf = true;
    };

    const inv = (m, p) => { const x = p[0] - m[12], y = p[1] - m[13], z = p[2] - m[14]; return [m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z]; };   // rotation + translation
    const mul = (a, b) => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + l] * b[c * 4 + k]; r[c * 4 + l] = s; } return r; };
    M.inv = inv; M.mul = mul;

    /* uniformes d'une moitié : V = la vue (voir dessiner), m = { M, coupe: [n, d] | null, miroir } */
    function commun(V, m) {
      const mat = Q.MATIERES[V.matiere] || Q.MATIERES.amethyste, N = m.coupe || [0, 0, 1, 9], A = Pc.unit(Math.abs(N[1]) < 0.9 ? Pc.croix([0, 1, 0], N) : Pc.croix([1, 0, 0], N)), B = Pc.croix(N, A), r = V.lampe.p;
      return { uM: m.M, uLampe: r, uLampeC: V.lampe.c || [1, 0.92, 0.80], uLampeR: V.lampe.r, uLampeI: V.lampe.i, uLueur: V.lampe.lueur || [0.03, 1.5], uAube: V.aube, uAmb: V.ambiance == null ? 0.02 : V.ambiance, uBruit: R.bruit, uBois: R.tBois,
        uForme: geo.forme, uCoupe: N, uOuvert: m.coupe ? 1 : 0, uDedans: V.dedans ? 1 : 0, uT: V.temps == null ? M.geode.duree : V.temps, uDuree: M.geode.duree, uSeul: M.geode.forme ? 0 : 1, uLG: inv(m.M, r), uFG: inv(m.M, [-0.7, 3.7, -4.6]),
        uCri: geo.tex, uVoile: R.tVoile, uSonde: R.cube, uSigma: mat.sigma, uSigma2: mat.sigma2, uLaitC: mat.laitC, uTeinte: mat.teinte * (V.teinte == null ? 1 : V.teinte), uLait: mat.lait * (V.lait == null ? 1 : V.lait), uIris: V.iris == null ? 1 : V.iris, uIndice: 1.546 + (V.disp || 0),
        uTete: geo.tete, uListe: geo.liste, uCote: geo.g.cote, uB: geo.g.B, uA: A, uB2: B, uE: 1.12, uMiroir: m.miroir || 1, uTranche: geo.tranche, uRoche: R.tRoche, uAgate: R.tAgate, uOeil: m.oeil, uPix: V.pix, uImage: V.n || 0, uVP: m.vp, uTrait: V.trait || [0, 0, 1, 9], uCraie: V.craie || 0 };
    }
    function tirer(g, prog, u) { poser(prog, u); gl.bindVertexArray(g.v); if (g.e) gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLES, 0, g.n); }
    /* à qui appartient chaque point du plan : refait quand la coupe ou le temps change. La seconde moitié (normale et A retournés) la lit en miroir. */
    function trancher(u) {
      const cle = [...u.uCoupe, u.uT].map((v) => v.toFixed(5)).join(); if (geo.cle === cle) return; geo.cle = cle; const N = u.uCoupe, ids = [];
      M.geode.cristaux.forEach((c, i) => { if (Math.abs(c.p[0] * N[0] + c.p[1] * N[1] + c.p[2] * N[2] - N[3]) < c.rayon) ids.push(i); });
      jeter(geo.qui); geo.qui = vao(new Float32Array(ids.length ? ids : [0]), [1]); C.versCible(geo.tranche); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!ids.length) return; poser(R.tranche, u); gl.bindVertexArray(geo.qui.v); gl.vertexAttribDivisor(0, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ids.length); gl.bindVertexArray(null);
    }
    /* la cavité vue de son centre : une face du cube */
    const CUBE = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
    const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
    function sonder(V, m, f) {
      const [a, h] = CUBE[f], z = a.map((v) => -v), x = Pc.croix(h, z), o2 = m.coupe ? [-0.16 * m.coupe[0], -0.16 * m.coupe[1], -0.16 * m.coupe[2]] : [0, 0, 0], n = 0.02, l = 4;
      const W = new Float32Array([x[0], h[0], z[0], 0, x[1], h[1], z[1], 0, x[2], h[2], z[2], 0, -dot(x, o2), -dot(h, o2), -dot(z, o2), 1]), Pr = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, (l + n) / (n - l), -1, 0, 0, 2 * l * n / (n - l), 0]);
      const u = commun(V, Object.assign({}, m, { vp: mul(Pr, W), oeil: o2 })); u.uSonde = R.noir; u.uPix = 2 / R.cubeN;
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.cubeF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, R.cube, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, R.cubeZ);
      gl.viewport(0, 0, R.cubeN, R.cubeN); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clearColor(0.05, 0.045, 0.055, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);   // le bord de la coupe n'est pas dessiné ici : gris pâle, pas noir
      if (geo.int) tirer(geo.int, R.paroi, u); tirer(geo.cri, R.cri[0], u);
    }

    /* V = { camera: { vp, oeil, regard(9), champ, decal }, moities: [{ M, coupe, miroir }], lampe: { p, r, i, c }, aube, dedans, temps, matiere, pix, ombres, fermee, sansTable }
       fin : 1 = en mouvement, 2 = posée */
    const ID = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    function scene(V, fin) {
      if (fin === 1) faireVif(); const cible = fin === 1 ? vif.hdr : cadre.hdr, ms = fin === 1 && vif.ms, w = cible.w, h = cible.h; V.pix = V.pixH / h;
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms ? vif.ms : cible.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
      const f = commun(V, { M: ID, coupe: null, oeil: V.camera.oeil, vp: V.camera.vp }); Object.assign(f, { uRegard: V.camera.regard, uChamp: V.camera.champ, uDecal: V.camera.decal, uSimple: V.sansTable ? 1 : 0 });
      poser(R.fond, f); const om = new Float32Array(8); (V.ombres || []).slice(0, 2).forEach((q, i) => om.set(q, i * 4)); if (R.fond.u.uOmbre) gl.uniform4fv(R.fond.u.uOmbre, om); gl.bindVertexArray(R.vide); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      for (const m of V.moities) {
        m.vp = mul(V.camera.vp, m.M); m.oeil = inv(m.M, V.camera.oeil); const u = commun(V, m); gl.depthFunc(gl.LEQUAL);
        if (geo.ext && !V.dedans) tirer(geo.ext, R.roche, u);
        if (V.fermee) continue;
        if (geo.int) tirer(geo.int, R.paroi, u);
        if (m.coupe && geo.ext) { poser(R.coupe[fin], u); gl.bindVertexArray(R.vide); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        gl.colorMask(false, false, false, false); tirer(geo.cri, R.nuit, u); gl.colorMask(true, true, true, true); gl.depthFunc(gl.EQUAL); gl.depthMask(false); tirer(geo.cri, R.cri[fin], u); gl.depthMask(true);
      }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
      if (ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, vif.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, cible.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    }
    let faceS = 0, cleS = '';
    const COMP = { courbe: 'aces', expo: 1, halo: 0.75, seuil: [1.0, 2.2], vignette: 0.36, grain: 1 / 255 };
    /* une image. pose : la vue ne bouge plus, on accumule ; rend le nombre d'images accumulées */
    M.dessiner = function (V, pose, comp) {
      if (M.perdu || !geo) return 0; comp = Object.assign({}, COMP, comp || {});
      if (geo.ext && !V.fermee) {
        if (V.moities[0].coupe) trancher(commun(V, V.moities[0]));
        /* sonde : tout d'un coup si la scène vient de changer, sinon une face par image en mouvement */
        const k = (V.moities[0].coupe ? 1 : 0) + '|' + V.matiere; if (M.neuf || cleS !== k) { for (let f = 0; f < 6; f++) sonder(V, V.moities[0], f); cleS = k; } else if (!pose) { sonder(V, V.moities[0], faceS); faceS = (faceS + 1) % 6; }
        M.neuf = false;
      }
      if (!pose) { nCumul = 0; scene(V, 1); T.composer(vif.hdr, null, comp); return 0; }
      /* l'image vive sert d'amorce (elle compte pour trois) : pas de grain visible au moment où la vue se pose */
      const amorce = V.brut ? 0 : 3; if (!nCumul && amorce) { scene(V, 1); C.passe(R.cumul, cadre.cumul, { uNeuf: vif.hdr, uVieux: cadre.cumul.lire, uPart: 1 }); }
      V.n = nCumul; scene(V, 2); C.passe(R.cumul, cadre.cumul, { uNeuf: cadre.hdr, uVieux: cadre.cumul.lire, uPart: 1 / (nCumul + 1 + amorce) }); nCumul++; T.composer(cadre.cumul.lire, null, comp); return nCumul;
    };
    M.recommencer = () => { nCumul = 0; };
    M.sonderTout = () => { M.neuf = true; };
    M.remontrer = (comp) => T.composer(nCumul ? cadre.cumul.lire : vif.hdr, null, Object.assign({}, COMP, comp || {}));
    M.lire = () => C.lire(nCumul ? cadre.cumul.lire : vif.hdr);
    M.detruire = function () { if (geo) ['cri', 'ext', 'int', 'qui'].forEach((k) => jeter(geo[k])); if (C.garde && C.garde.detruire) C.garde.detruire(); T.liberer(); C.toutLiberer(); };
    tout(false);
    return M;
  };
})(window.CR);

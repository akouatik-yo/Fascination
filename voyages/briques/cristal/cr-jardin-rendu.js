/* Le Cristal · le jardin, le dessin : un à trois verres d'eau devant la fenêtre à l'aube, suivis rayon par rayon.
   Air → verre → eau → cristal → eau → verre → air, avec les vraies lois (réfraction, Fresnel, réflexion totale, absorption
   selon le trajet). Les cristaux sont les polyèdres du calcul (intersection de demi-espaces) ; le sel est un cube creusé de
   trémies. La lumière jetée sur le bois est une vraie caustique : des dizaines de milliers de rayons partis de la fenêtre
   traversent le verre et marquent le bois là où ils tombent ; l'ombre est la place des rayons déviés. */
(function (CR) {
  'use strict';
  const VMAX = 3, CX = 176, CZ = 216;         // verres au plus ; carte de caustique par verre : x ∈ [−2,2 ; 2,2], z ∈ [−1 ; 4,4]
  const OPTIQUE = `
uniform sampler2D uPl; uniform vec4 uV[15]; uniform int uNv; uniform float uT;
const float Re = 1.0, Ri = .925, Hv = 2.55, Fd = .13, ZF = -2.7; const int LP = 30;
int gI; vec3 gO; float gNiv, gNiv0, gLis, gInd, gN, gCreux, gGr, gFil; vec3 gAbs, gEau; int gNb, gNf; bool gTrem;
void choisir(int g){ gI = g; vec4 a = uV[g*5], b = uV[g*5+1], c = uV[g*5+2], e = uV[g*5+3], f = uV[g*5+4]; gO = vec3(a.x, 0., f.y); gNiv = a.y; gNiv0 = a.z; gLis = a.w; gAbs = b.rgb; gInd = b.w; gEau = c.rgb; gN = c.w; gNb = int(e.x); gNf = int(e.y); gGr = e.z; gFil = e.w; gCreux = f.x; gTrem = f.z > .5; }
vec4 plan(int i, int f){ return texelFetch(uPl, ivec2(f, gI * 14 + i), 0); }
float fres(float c, float n1, float n2){ float s = n1 / n2, k = 1. - s * s * (1. - c * c); if (k <= 0.) return 1.; float t = sqrt(k); float a = (n1 * c - n2 * t) / (n1 * c + n2 * t), b = (n1 * t - n2 * c) / (n1 * t + n2 * c); return .5 * (a * a + b * b); }
// le cube creusé : dans quel état est le point q (coordonnées réduites au demi-côté) ?
float marche(float m){ return m > .84 ? 1. : floor(m * 5.5 + .30) / 5.5; }
bool plein3(vec3 q, float cr){ vec3 a = abs(q); float M = max(a.x, max(a.y, a.z)); float m = a.x >= M ? max(a.y, a.z) : a.y >= M ? max(a.x, a.z) : max(a.x, a.y); return M <= 1. - cr * (1. - marche(m)); }
bool tremie(int i, vec3 p, vec3 d, bool dedans, out float t, out vec3 n){
  vec4 b = plan(i, 26), X = plan(i, 27), Y = plan(i, 28), Z = plan(i, 29); vec3 c = p - b.xyz, D = vec3(X.w, Y.w, Z.w), o = vec3(dot(c, X.xyz), dot(c, Y.xyz), dot(c, Z.xyz)) / D, r = vec3(dot(d, X.xyz), dot(d, Y.xyz), dot(d, Z.xyz)) / D;
  r = mix(r, vec3(1e-5), lessThan(abs(r), vec3(1e-5))); vec3 iv = 1. / r, k = abs(iv), t1 = -iv * o - k, t2 = -iv * o + k; float a = max(t1.x, max(t1.y, t1.z)), z = min(t2.x, min(t2.y, t2.z)); if (a > z || z < 1e-4) return false; vec3 nl; float cr = gCreux * .62;
  float s0 = dedans ? 0. : max(a, 0.); if (!dedans && a > 1e-4 && plein3((o + r * (a + 1e-4)) * .9999, cr)){ nl = -sign(r) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz); t = a; n = normalize(X.xyz * nl.x + Y.xyz * nl.y + Z.xyz * nl.z); return true; }
  float u = s0 + 1e-3, v = 0.; bool vu = false; for (int j = 1; j <= 22; j++){ v = mix(s0, z, float(j) / 22.5) + 1e-3; if (plein3(o + r * v, cr) != dedans){ vu = true; break; } u = v; }
  if (!vu){ if (!dedans) return false; nl = sign(r) * step(t2.xyz, t2.yzx) * step(t2.xyz, t2.zxy); t = z; n = normalize(X.xyz * nl.x + Y.xyz * nl.y + Z.xyz * nl.z); return true; }
  for (int j = 0; j < 7; j++){ float m = .5 * (u + v); if (plein3(o + r * m, cr) != dedans) v = m; else u = m; }
  vec3 q = o + r * (dedans ? u : v), w = o + r * (dedans ? v : u), qa = abs(q); vec3 ax = qa.x >= max(qa.y, qa.z) ? vec3(1,0,0) : qa.y >= qa.z ? vec3(0,1,0) : vec3(0,0,1); vec3 wa = abs(w), ao = qa * (1. - ax), wo = wa * (1. - ax);
  float mq = max(ao.x, max(ao.y, ao.z)), mw = max(wo.x, max(wo.y, wo.z)); if (abs(marche(mq) - marche(mw)) < 1e-3) nl = ax * sign(q); else { vec3 bx = wo.x >= max(wo.y, wo.z) ? vec3(1,0,0) : wo.y >= wo.z ? vec3(0,1,0) : vec3(0,0,1); nl = -bx * sign(w); }
  n = normalize(X.xyz * nl.x + Y.xyz * nl.y + Z.xyz * nl.z); t = v; return true; }
// un polyèdre : entrée ou sortie
bool poly(int i, vec3 p, vec3 d, bool dedans, out float t, out vec3 n){
  vec4 bo = plan(i, 26); vec3 oc = p - bo.xyz; float b = dot(oc, d), cc = dot(oc, oc) - bo.w * bo.w; if (!dedans && (b*b - cc < 0. || (b > 0. && cc > 0.))) return false;
  if (gTrem) return tremie(i, p, d, dedans, t, n);
  float a = -1e4, z = 1e4; vec3 na = vec3(0), nz = vec3(0);
  for (int f = 0; f < 26; f++){ if (f >= gNf) break; vec4 q = plan(i, f); float v = dot(q.xyz, d), h = q.w - dot(q.xyz, p);
    if (abs(v) < 1e-6){ if (h < 0. && !dedans) return false; continue; } float s = h / v; if (v < 0.){ if (s > a){ a = s; na = q.xyz; } } else if (s < z){ z = s; nz = q.xyz; } }
  if (dedans){ t = max(z, 0.); n = nz; return z < 1e3; }
  if (a > z || a < 1e-4) return false; t = a; n = na; return true;
}
`;
  const FS = (B, eco) => B.ENTETE + (eco ? '#define ECO\n' : '') + B.HASARD + B.DECOR + OPTIQUE + `
in vec2 vUv; out vec4 o;
uniform vec3 uOeil, uDr, uHa, uAv; uniform vec4 uCh; uniform vec4 uLampe; uniform vec3 uLampeC; uniform sampler2D uCau; uniform float uCauN, uPx, uFlou;
/* part de la lumière de la fenêtre qui arrive en ce point du bois */
vec3 ombre(vec2 p){
  vec3 s = vec3(1); for (int g = 0; g < 3; g++){ if (g >= uNv) break; vec2 q = p - vec2(uV[g*5].x, uV[g*5+4].y), u = vec2((q.x + 2.2) / 4.4, (q.y + 1.) / 5.4); if (u.x < .01 || u.y < .01 || u.x > .99 || u.y > .99) continue;
    vec2 b = smoothstep(vec2(.01), vec2(.07), u) * smoothstep(vec2(.99), vec2(.93), u); vec2 e = 1.1 / vec2(${CX * VMAX}., ${CZ}.), v = vec2((u.x + float(g)) / 3., u.y);
    vec3 c = .4 * texture(uCau, v).rgb + .15 * (texture(uCau, v + vec2(e.x, 0)).rgb + texture(uCau, v - vec2(e.x, 0)).rgb + texture(uCau, v + vec2(0, e.y)).rgb + texture(uCau, v - vec2(0, e.y)).rgb);
    float pied = smoothstep(1.0, 1.12, length(q)); s *= max(vec3(.10), 1. + c / uCauN * b.x * b.y) * mix(.35, 1., pied); }
  return min(s, vec3(7.)); }
vec3 rebord(vec3 p, vec3 d, float lod){
  vec3 b = pow(textureLod(uBois, p.xz * vec2(.17, .30) + .23, lod).rgb, vec3(2.2)); float g = dot(b, vec3(.3,.5,.2)); b = mix(b, vec3(g) * vec3(1.05,.98,.92), .45) * .85;
  float joint = smoothstep(.0, .03, abs(p.z - 1.32 - .01 * bruit(vec2(p.x * 3., 1.)))) * smoothstep(.0, .03, abs(p.z + 1.45)); b *= mix(.12, 1., joint);
  float jour = 1. - uSoir, f = 1. / (1. + .10 * pow(p.z - ZF, 2.)); vec3 om = ombre(p.xz);
  vec3 L = vec3(1.25,1.6,2.3) * f * 2.1 * jour * om + vec3(.05,.07,.12) * jour;
  L += vec3(2.6,1.05,.34) * (.05 + .40 * uSoir) * exp(-pow(length(p.xz - vec2(4.4, 1.4)) / 3.6, 2.)) * 3. * mix(.5, 1., clamp(om.b, 0., 1.));
  L += uLampeC * .035 / (.3 + dot(p - uLampe.xyz, p - uLampe.xyz));
  vec3 r = vec3(d.x, -d.y, d.z), c = b * L;
  if (r.z < -.05){ float t = (ZF - p.z) / r.z; vec3 q = p + r * t; c += fenetre(q.xy * .8, 5.5) * (.03 + .5 * pow(1. - max(0., -d.y), 5.)) * clamp(om, 0., 1.); }
  return c;
}
// p en repère du monde
vec3 loin(vec3 p, vec3 d, float lod){
  float ts = d.y < -1e-4 ? -p.y / d.y : 1e4, tf = d.z < -1e-4 ? (ZF - p.z) / d.z : 1e4; vec3 c;
  if (ts < tf){ vec3 q = p + d * ts; if (q.z < 15.) c = rebord(q, d, lod * .6); else c = vec3(.012,.011,.012); }
  else if (tf < 1e3) c = fenetre((p + d * tf).xy * .8, lod);
  else { // la pièce derrière nous : planches, poêle, petite fenêtre de neige
    vec3 b = vec3(.050,.032,.021) * (1.2 - uSoir * .5); float pw = max(0., dot(normalize(d + 1e-4), normalize(vec3(.9, .05, .5)))); b += vec3(2.8,1.0,.26) * smoothstep(.93, .97, pw) * (1. + uSoir * 1.4) + vec3(.22,.08,.03) * pow(pw, 4.);
    vec2 q = d.xy / max(.05, d.z) - vec2(-.55, .55); b += (1. - uSoir) * vec3(1.0,1.35,2.0) * 1.3 * smoothstep(.36,.31,abs(q.x)) * smoothstep(.46,.40,abs(q.y)) * smoothstep(.02,.04,abs(q.x)) * smoothstep(.02,.04,abs(q.y)); c = b; }
  vec3 v = uLampe.xyz - p; float k = dot(normalize(v), d); return c + uLampeC * smoothstep(.9965, .9985, k) * 1.4 * step(.05, d.z);   // la lampe est de notre côté : on n'en voit que les reflets
}
vec3 monde(vec3 p, vec3 d, float lod){ return loin(p + gO, d, lod); }
bool fil(vec3 p, vec3 d, float y0, out float t, out vec3 n){ float r = .009, a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), c = dot(p.xz, p.xz) - r * r, D = b*b - a*c; if (D < 0. || a < 1e-6) return false; t = (-b - sqrt(D)) / a; float y = p.y + d.y * t; if (t < 1e-3 || y < y0 || y > Hv + .06) return false; n = normalize(vec3((p + d * t).xz, 0.).xzy); return true; }
vec3 filC(vec3 n, vec3 p){ float to = .6 + .4 * sin(p.y * 260. + atan(n.x, n.z) * 2.); return vec3(.62,.58,.52) * to * (.22 + .5 * max(0., -n.z) * vec3(.8,1.,1.4) + .18 * max(0., n.x) * vec3(1.6,.8,.4)); }
/* sortir par la paroi ou le culot : p, d deviennent le rayon du dehors ; faux si la lumière est restée (c = sa couleur) */
bool dehorsR(inout vec3 p, inout vec3 d, float n, float lod, inout vec3 T, out vec3 c, out float tr){
  c = vec3(0); float a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), cc = dot(p.xz, p.xz) - Ri * Ri; float t = a > 1e-6 ? (-b + sqrt(max(0., b*b - a*cc))) / a : 1e4; tr = t; float y = p.y + d.y * t;
  if (y < Fd && d.y < 0.){ t = (Fd - p.y) / d.y; tr = t; vec3 q = p + d * t, e = refract(d, vec3(0,1,0), n / 1.5), s = refract(e, vec3(0,1,0), 1.5); q += e * (Fd / max(.05, -e.y)); c = dot(s, s) < .1 ? monde(q, vec3(e.x, -e.y, e.z), lod) * .8 : monde(vec3(q.x, .0005, q.z), s, lod) * .9; return false; }
  if (y > Hv && d.y > 0.){ t = (Hv - p.y) / d.y; tr = t; p += d * (t + 1e-3); return true; }
  vec3 q = p + d * t, m = -vec3(q.x, 0, q.z) / Ri; float F1 = fres(clamp(-dot(d, m), 0., 1.), n, 1.5); vec3 e = refract(d, m, n / 1.5); if (dot(e, e) < .1){ c = vec3(.02,.03,.05); return false; }
  float ae = dot(e.xz, e.xz), be = dot(q.xz, e.xz), ce = dot(q.xz, q.xz) - Re * Re; q += e * ((-be + sqrt(max(0., be*be - ae*ce))) / max(1e-5, ae)); m = -vec3(q.x, 0, q.z) / Re; vec3 s = refract(e, m, 1.5);
  if (dot(s, s) < .1){ vec3 r = reflect(e, m); c = monde(q, normalize(vec3(r.x, r.y - .3, r.z)), lod + 2.) * .35; return false; }
  T *= (1. - F1) * .97; p = q; d = s; return true;
}
vec3 sortir(vec3 p, vec3 d, float n, float lod, out float tr){ vec3 T = vec3(1), c; return dehorsR(p, d, n, lod, T, c, tr) ? T * monde(p, d, lod) : T * c; }
// liseré de sel laissé sur le verre par l'eau qui baisse
float lisere(vec3 p, out float cote){ float a = atan(p.x, p.z), y = p.y; vec2 q = vec2(a * 44., y * 52. + 3. * bruit(vec2(a * 7., 3.))); float d = 9.; cote = 0.; vec2 i = floor(q); for (int k = 0; k < 9; k++){ vec2 g = i + vec2(k % 3 - 1, k / 3 - 1); vec2 h = g + vec2(h12(g + gGr), h12(g + 7.7 + gGr)); vec2 e = q - h; e = vec2(e.x * .8 + e.y * .5, -e.x * .5 + e.y * .8); float s = max(abs(e.x), abs(e.y)); if (s < d){ d = s; cote = h12(g + 3.1); } }
  float bande = smoothstep(gNiv - .015, gNiv + .02, y) * (1. - smoothstep(gNiv0 + .01, gNiv0 + .05 + .06 * bruit(vec2(a * 6., 1.)), y)); float fort = .22 + .78 * exp(-pow((y - gNiv0) / .06, 2.)); return bande * smoothstep(.03, -.03, d - .56 * sqrt(gLis) * (.25 + .9 * cote)) * fort; }
/* arête la plus proche d'un point d'une face */
float arete(int i, vec3 p, vec3 n, out vec3 nb){ float e = 9.; nb = n; for (int f = 0; f < 26; f++){ if (f >= gNf) break; vec4 q = plan(i, f); float c = dot(q.xyz, n); if (c > .9995) continue; float s = (q.w - dot(q.xyz, p)) / sqrt(max(1e-4, 1. - c * c)); if (s < e){ e = s; nb = q.xyz; } } return max(e, 0.); }
/* un verre traversé : L et T se remplissent ; vrai si le rayon ressort (p, d à jour, repère du monde) */
bool traverser(inout vec3 p, inout vec3 d, bool cote, inout vec3 L, inout vec3 T){
  float n = 1.; p -= gO;
  if (cote){ vec3 m = vec3(p.x, 0, p.z) / Re; float F = fres(clamp(-dot(d, m), 0., 1.), 1., 1.5); L += T * F * monde(p + m * .002, reflect(d, m), 3.4); T *= 1. - F; d = refract(d, m, 1. / 1.5);
    float ai = dot(d.xz, d.xz), bi = dot(p.xz, d.xz), Di = bi*bi - ai*(dot(p.xz, p.xz) - Ri*Ri); float ti = Di > 0. ? (-bi - sqrt(Di)) / ai : -1.; float yi = p.y + d.y * ti;
    if (ti < 0. || yi < Fd || yi > Hv){ // culot ou tranche de verre : épais, un peu vert, il attrape la lumière
      float te = (-bi + sqrt(max(0., bi*bi - ai*(dot(p.xz, p.xz) - Re*Re)))) / max(1e-5, ai); float tf = d.y < 0. ? -p.y / d.y : 1e4; float s = min(te, tf); vec3 e = p + d * s; T *= exp(-vec3(.22,.08,.12) * s);
      if (tf < te){ vec3 g = refract(d, vec3(0,1,0), 1.5); L += T * (dot(g, g) > .1 ? monde(vec3(e.x, .001, e.z), g, 1.) * .8 : monde(e, vec3(d.x, -d.y, d.z), 3.)); return false; }
      vec3 g = refract(d, -vec3(e.x, 0, e.z) / Re, 1.5); if (dot(g, g) > .1){ p = e + gO; d = g; return true; } L += T * monde(e, normalize(reflect(d, -vec3(e.x, 0, e.z) / Re)), 4.) * .6; return false; }
    p += d * ti; m = vec3(p.x, 0, p.z) / Ri; float co, li = lisere(p, co); if (li > .02){ vec3 cl = mix(vec3(.55,.75,1.), exp(-gAbs * .10), .75) * (.25 + .9 * co) * (1. - uSoir * .85) + vec3(.5,.2,.07) * uSoir * co; L += T * li * .7 * cl; T *= 1. - li * .85; }
    n = p.y < gNiv ? gN : 1.; float F2 = fres(clamp(-dot(d, m), 0., 1.), 1.5, n); vec3 g = refract(d, m, 1.5 / n); if (dot(g, g) < .1){ g = reflect(d, m); float bb2 = dot(p.xz, g.xz), aa2 = dot(g.xz, g.xz); vec3 e = p + g * ((-bb2 + sqrt(max(0., bb2*bb2 - aa2*(dot(p.xz, p.xz) - Re*Re)))) / max(1e-5, aa2)); vec3 s = refract(g, -vec3(e.x, 0, e.z) / Re, 1.5); if (dot(s, s) > .1){ p = e + gO; d = s; return true; } L += T * .02; return false; }
    L += T * F2 * monde(p, reflect(d, m), 5.) * .6; T *= 1. - F2; d = g;
  }
  int dans = -1, tint = 0; bool eau = n > 1.2; float mul = 1.;
#ifdef ECO
  const int EV = 5;
#else
  const int EV = 8;
#endif
  for (int k = 0; k < EV; k++){
    if (dans < 0){
      float tm = 1e4; vec3 nm; int quoi = 0, qui = -1; float s; vec3 m;
      if (fil(p, d, gFil, s, m)){ tm = s; nm = m; quoi = 3; }
      if (eau) for (int i = 0; i < 14; i++){ if (i >= gNb) break; if (poly(i, p, d, false, s, m) && s < tm){ tm = s; nm = m; quoi = 1; qui = i; } }
      s = (gNiv - p.y) / d.y; if (abs(d.y) > 1e-5 && s > 1e-3 && s < tm){ vec3 e = p + d * s; if (length(e.xz) < Ri){ tm = s; quoi = 2; float r = length(e.xz); vec2 w = vec2(bruit(e.xz * 5. + uT * .25) - .5, bruit(e.zx * 5. - uT * .2) - .5) * .006; float me = exp(-(Ri - r) / .045); nm = normalize(vec3(-e.x / max(r, .01) * me * 1.3 + w.x, 1., -e.z / max(r, .01) * me * 1.3 + w.y)); } }
      if (quoi == 0){ float tr; vec3 c, a = T; bool v = dehorsR(p, d, eau ? gN : 1., 1.6, T, c, tr); vec3 ab = eau ? exp(-gEau * tr) : vec3(1); T *= ab; if (!v){ L += T * c; return false; } p += gO; return true; }
      if (eau) T *= exp(-gEau * tm); p += d * tm;
      if (quoi == 3){ L += T * filC(nm, p); return false; }
      if (quoi == 2){ vec3 m2 = d.y < 0. ? nm : -nm; float n1 = eau ? gN : 1., n2 = eau ? 1. : gN, F = fres(clamp(-dot(d, m2), 0., 1.), n1, n2); vec3 r = reflect(d, m2), g = refract(d, m2, n1 / n2);
        if (dot(g, g) < .1 || F > .5){ T *= F > .5 ? 1. : F; d = r; p += d * 2e-3; } else { float tr; L += T * F * sortir(p + r * 2e-3, r, n1, 2.5, tr); T *= 1. - F; d = g; p += d * 2e-3; eau = !eau; } continue; }
      // entrer dans un cristal : faces striées dans le sens du prisme, arêtes un peu émoussées qui prennent le jour
      vec4 bo = plan(qui, 26); mul = gAbs.r > 2. && bo.y < .5 ? 2.1 : 1.; vec3 nf = nm;
      vec3 ax = cross(nm, plan(qui, gTrem ? 27 : 0).xyz + vec3(.003,.002,.001)); ax = normalize(ax); vec3 ay = cross(nm, ax); vec2 u = vec2(dot(p, ax), dot(p, ay)); float px = uPx * 60.;
      float st = (bruit(vec2(u.x * 2.2, u.y * 38.) + float(qui) * 3.) - .5) + .6 * (bruit(vec2(u.x * 5., u.y * 95.) + 7.) - .5) * (1. - smoothstep(.3, 1., px)); nm = normalize(nm + ax * (bruit(u * 6. + 3.) - .5) * .06 + ay * st * (gTrem ? .035 : .10));
#ifndef ECO
      if (!gTrem){ vec3 nb; float e = arete(qui, p, nf, nb), la = max(.0075, uPx * 1.3), b = 1. - smoothstep(0., la, e); b *= min(1., .0075 / la + .15) * (.25 + 1.1 * bruit(u * 9. + float(qui))); nm = normalize(mix(nm, nb, b * .45)); vec3 jo = mix(vec3(.50,.72,1.0), vec3(1.0,.62,.40), .25 + .35 * nm.x) * (1. - .75 * uSoir) + vec3(.35,.14,.05) * uSoir; L += T * b * jo * .24; T *= 1. - b * .30;
        L += T * jo * .05 * max(0., nf.y * .6 + .4);
        float re = bruit(u * 13. + float(qui)) * bruit(u * vec2(3., 21.) + 5.); L += T * jo * .10 * smoothstep(.30, .62, re); }
#endif
      if (dot(d, nm) > -.02) nm = nf; float F = fres(clamp(-dot(d, nm), 0., 1.), gN, gInd); vec3 r = reflect(d, nm); float tr; L += T * F * sortir(p + nf * 2e-3, r, gN, 2.5, tr) * exp(-gEau * tr);
      if (gTrem){ float gi = .5 + .5 * bruit(u * 24.); L += T * gi * (vec3(.26,.34,.46) * max(0., .35 + .65 * nf.y) + vec3(.34,.19,.10) * max(0., nf.x)) * (1. - .7 * uSoir) * .55; T *= 1. - .20 * gi; }
      T *= 1. - F; d = refract(d, nm, gN / gInd); dans = qui; p -= nf * 1e-3;
    } else {
      float s; vec3 m; if (!poly(dans, p, d, true, s, m)) return false;
      /* l'intérieur : bandes de croissance plus ou moins chargées, voiles, une fracture qui renvoie la lumière */
      vec4 bo = plan(dans, 26); vec3 mi = p + d * s * .5 - bo.xyz; float q = length(mi * vec3(1., .8, 1.1)) / max(.02, bo.w), ban = .55 + .95 * bruit(vec2(q * 21. + mi.x * 3., float(dans) * 3.7)); vec3 ab = gAbs * mul * ban;
      float vo = smoothstep(.58, .85, fbm(mi.xy * 8. + mi.z * 6. + float(dans))) * .20;
#ifndef ECO
      vec3 fn = normalize(vec3(h12(vec2(float(dans), gGr)) - .5, .35, h12(vec2(gGr, float(dans))) - .5)); float fh = dot(fn, p - bo.xyz), fv = dot(fn, d), ft = -(fh - .12 * bo.w) / (abs(fv) < 1e-4 ? 1e-4 : fv);
      if (ft > 0. && ft < s){ vec3 e = p + d * ft - bo.xyz; float ma = smoothstep(.50, .60, fbm(e.xz * 7. + e.y * 5. + 11.)) * .8; vec3 r = reflect(d, fv < 0. ? fn : -fn); float g = .10 + .75 * pow(1. - abs(fv), 3.); L += T * ma * g * exp(-ab * ft * 1.6) * monde(p + d * ft, r, 5.) ; T *= 1. - ma * g; }
#endif
      L += T * vo * exp(-ab * s * .5) * vec3(.5,.7,1.) * (1. - uSoir * .8); T *= exp(-ab * s) * (1. - vo); p += d * s; tint++;
      float F = fres(clamp(dot(d, m), 0., 1.), gInd, gN); vec3 g = refract(d, -m, gInd / gN);
      if (dot(g, g) < .1){ if (tint > 3){ L += T * monde(p, d, 4.) * .5; return false; } d = reflect(d, -m); p -= m * 1e-3; }
      else { float tr; if (F > .02) L += T * F * exp(-gAbs * bo.w * .4) * sortir(p, reflect(d, -m), gN, 4., tr) * .7; T *= 1. - F; d = g; p += m * 1e-3; dans = -1; }
    }
    if (max(T.x, max(T.y, T.z)) < .01) return false;
  }
  L += T * monde(p, d, 4.) * .6; return false;
}
void main(){
  vec2 q = vUv * 2. - 1. - uCh.zw; vec3 d = normalize(uAv + uDr * q.x * uCh.x + uHa * q.y * uCh.y), p = uOeil, T = vec3(1), L = vec3(0); float prof = 30.; gO = vec3(0); int der = -1;
  for (int tour = 0; tour < 3; tour++){
    int g = -1; bool cote = false; float tm = d.y < -1e-4 ? -p.y / d.y : 1e4;
    for (int i = 0; i < 3; i++){ if (i >= uNv) break; if (i == der) continue; vec3 c = p - vec3(uV[i*5].x, 0., uV[i*5+4].y);
      // la baguette posée sur le verre
      { float r = .045; vec3 b = c - vec3(0., Hv + .045, 0.); float aa = dot(d.yz, d.yz), bb = dot(b.yz, d.yz), D2 = bb*bb - aa*(dot(b.yz, b.yz) - r*r); if (D2 > 0.){ float s = (-bb - sqrt(D2)) / aa; if (s > 0. && s < tm && abs(b.x + d.x * s) < 1.22){ tm = s; g = i + 10; } } }
      float a = dot(d.xz, d.xz), b = dot(c.xz, d.xz), D = b*b - a*(dot(c.xz, c.xz) - Re*Re); if (D <= 0.) continue; float t = (-b - sqrt(D)) / a, y = c.y + d.y * t; if (t > 1e-3 && t < tm && y > 0. && y < Hv){ tm = t; g = i; cote = true; }
      float th = (Hv - c.y) / d.y; vec2 h = c.xz + d.xz * th; if (d.y < 0. && th > 0. && th < tm && dot(h, h) < Re * Re){ tm = th; g = i; cote = false; } }
    if (g < 0) break; if (tour == 0) prof = tm; p += d * tm;
    if (g >= 10){ g -= 10; vec3 e = p - vec3(uV[g*5].x, Hv + .045, uV[g*5+4].y), m = vec3(0., e.yz / .045), bo = pow(texture(uBois, vec2(e.x * .3, atan(e.y, e.z) * .06)).rgb, vec3(2.2));
      L += T * bo * (vec3(.9,1.25,1.9) * (1. - uSoir) * (max(0., -m.z) * 1.6 + max(0., m.y) * .5) + vec3(1.4,.75,.4) * (.06 + .4 * uSoir) * max(0., m.z * .4 + m.y * .3 + .3) + .03); T = vec3(0); break; }
    choisir(g); vec2 h = p.xz - gO.xz; float rh = length(h);
    if (!cote && rh > Ri){ vec3 m = normalize(vec3(h / rh * (rh - .5 * (Re + Ri)) * 24., 1.).xzy); L += T * loin(p, reflect(d, m), 2.5) * (.10 + .9 * pow(1. - max(0., dot(m, -d)), 4.)); L += T * loin(p, normalize(refract(d, m, .67)), 4.) * .5; T = vec3(0); break; }
    if (!traverser(p, d, cote, L, T)){ T = vec3(0); break; } der = g;
  }
  if (max(T.x, max(T.y, T.z)) > 0.){ if (prof > 29.) prof = d.y < 0. ? min(-p.y / d.y, 30.) : 30.; L += T * loin(p, d, der < 0 ? uFlou : 1.6); }
  o = vec4(clamp(L, 0., 30.), prof);
}`;
  /* les rayons de la fenêtre : pairs, là où ils arrivent ; impairs, là où ils seraient arrivés sans le verre (compté en moins) */
  const VS_CAU = (B) => B.ENTETE + OPTIQUE + `
uniform float uPasse, uTot, uTours; uniform int uG; flat out vec3 vC;
void main(){
  choisir(uG); int id = gl_VertexID / 2; bool droit = (gl_VertexID & 1) == 1; float i = float(id) + uPasse * uTot + .5; vec4 h = fract(.5 + i * vec4(.8566748838545029, .7338918566271260, .6287067210378087, .5385972572236101));
  gl_PointSize = 2.; gl_Position = vec4(3., 3., 0., 1.); vC = vec3(0);
  vec3 G = vec3(mix(-1.02, 1.02, h.x), mix(.0, 2.45, h.y), 0.); bool lueur = fract(i * .618034) < .82; vec3 W = lueur ? vec3(.35 + (h.z - .5) * .55, 1.36 + (h.w - .5) * .30, ZF) : vec3(mix(-2.8, 2.8, h.z), mix(.3, 3.2, h.w), ZF);
  vec3 d = normalize(G - W); if (d.y > -.03) return; float poids = 2.04 * 2.45 / (uTot * uTours) * d.z / -d.y; vec3 p = W, T = vec3(1);
  if (!droit){
    float a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), D = b*b - a*(dot(p.xz, p.xz) - Re*Re); if (D > 0.){ float t = (-b - sqrt(D)) / a; vec3 q = p + d * t;
      if (q.y > 0. && q.y < Hv){ p = q; vec3 m = vec3(p.x, 0, p.z); T *= .95; d = refract(d, m, 1. / 1.5); float ai = dot(d.xz, d.xz), bi = dot(p.xz, d.xz), Di = bi*bi - ai*(dot(p.xz, p.xz) - Ri*Ri); if (Di <= 0.) return; float ti = (-bi - sqrt(Di)) / ai; p += d * ti; if (p.y < Fd){ T *= .35; } else {
        m = vec3(p.x, 0, p.z) / Ri; bool eau = p.y < gNiv; vec3 g = refract(d, m, 1.5 / (eau ? gN : 1.)); if (dot(g, g) < .1) return; d = g; int dans = -1; bool fini = false;
        for (int k = 0; k < 8; k++){
          if (dans < 0){ float tm = 1e4, s; vec3 nm, mm; int qui = -1; if (eau) for (int j = 0; j < 14; j++){ if (j >= gNb) break; if (poly(j, p, d, false, s, mm) && s < tm){ tm = s; nm = mm; qui = j; } }
            s = (gNiv - p.y) / d.y; vec3 e = p + d * s; if (abs(d.y) > 1e-5 && s > 1e-3 && s < tm && dot(e.xz, e.xz) < Ri * Ri){ p = e; if (eau){ d.y = -d.y; p.y -= 1e-3; T *= exp(-gEau * s); } else { g = refract(d, vec3(0,1,0), 1. / gN); d = g; eau = true; p += d * 1e-3; } continue; }
            if (qui < 0){ float aa = dot(d.xz, d.xz), bb = dot(p.xz, d.xz); s = (-bb + sqrt(max(0., bb*bb - aa*(dot(p.xz, p.xz) - Ri*Ri)))) / max(1e-5, aa); if (p.y + d.y * s < Fd && d.y < 0.){ s = (Fd - p.y) / d.y; T *= .75; } if (eau) T *= exp(-gEau * s); p += d * s; fini = true; break; }
            T *= exp(-gEau * tm) * .985; p += d * tm - nm * 1e-3; d = refract(d, nm, gN / gInd); dans = qui; }
          else { float s; vec3 m; if (!poly(dans, p, d, true, s, m)) return; T *= exp(-gAbs * s); p += d * s; g = refract(d, -m, gInd / gN); if (dot(g, g) < .1){ d = reflect(d, -m); p -= m * 1e-3; } else { d = g; p += m * 1e-3; dans = -1; } } }
        if (!fini) return; if (p.y > Fd + .001){ m = -vec3(p.x, 0, p.z) / Ri; g = refract(d, m, (eau ? gN : 1.) / 1.5); if (dot(g, g) < .1) return; d = g; float ae = dot(d.xz, d.xz), be = dot(p.xz, d.xz); p += d * ((-be + sqrt(max(0., be*be - ae*(dot(p.xz, p.xz) - Re*Re)))) / max(1e-5, ae)); g = refract(d, -vec3(p.x, 0, p.z), 1.5); if (dot(g, g) < .1) return; d = g; T *= .95; } } } } }
  if (d.y > -.02) return; p += d * (-p.y / d.y); vec2 u = vec2((p.x + 2.2) / 4.4, (p.z + 1.) / 5.4); if (u.x < .008 || u.x > .992 || u.y < 0. || u.y > 1.) return;
  gl_Position = vec4((u.x + float(uG)) / 3. * 2. - 1., u.y * 2. - 1., 0., 1.); vC = T * (droit ? -1. : 1.) * min(poids, 20. / (uTot * uTours) * 5.) / (4.4 * 5.4 / ${CX * CZ}.) / 4.;
}`;
  const FS_CAU = (B) => B.ENTETE + `flat in vec3 vC; out vec4 o; void main(){ o = vec4(vC, 1.); }`;

  const BASE = CR.bismuthRendu ? CR.bismuthRendu.Suite : class { };
  class Rendu extends BASE {
    constructor(C, niveau) { super(C); this.niveau = niveau || 'normal'; this.foret = null; this.bois = null; this.naitre(); }
    naitre() {
      const C = this.C, B = CR.bismuthRendu; this.naitreSuite(); this.P = { verre: C.programme(null, FS(B, this.niveau === 'eco'), 'jardin verre'), cau: C.programme(VS_CAU(B), FS_CAU(B), 'jardin caustique') };
      this.vide = C.texture(1, 1, { donnees: new Uint8Array([120, 78, 45, 255]) }); const J = CR.jardinCroissance; this.LP = J.FMAX + 4; this.dv = new Float32Array(this.LP * J.CMAX * VMAX * 4); this.un = new Float32Array(this.LP * J.CMAX * 4); this.plans = C.texture(this.LP, J.CMAX * VMAX, { format: 'rgba32f', filtre: 'proche', donnees: this.dv });
      this.cau = [0, 1].map(() => C.cible(CX * VMAX, CZ, { format: 'rgba16f' })); this.cauN = 0; this.cauPrete = false; this.cauCle = ''; this.cauT = -99; this.V = new Float32Array(60); this.textures();
    }
    images(foret, bois) { this.iF = foret; this.iB = bois; this.textures(); this.neuf = true; }
    textures() { const C = this.C; this.foret = this.iF ? C.texture(0, 0, { source: this.iF, mip: true }) : null; this.bois = this.iB ? C.texture(0, 0, { source: this.iB, mip: true, repete: true, aniso: true }) : this.vide; }
    taille(w, h) { if (w !== this.w || h !== this.h) this.tailleSuite(w, h, false); }
    /* o : { verres:[{verre, x, z}], vue, soir, lampe, lampeC, pupille, expo, alpha, t, repos, flou } */
    preparer(o) {
      const C = this.C, gl = C.gl, J = CR.jardinCroissance, V = this.V; let cle = o.verres.length + '|', bouge = false;
      if (o.repos && this.rep && this.rep.n > 0 && this.rep.n < 24) return;                    // une image en cours de pose garde sa matière
      o.verres.forEach((q, g) => {
        const v = q.verre, S = v.S, nb = v.plans(this.un), conc = v.dissous / v.volume() / 0.34, m = v.cristaux[0]; this.dv.set(this.un, this.LP * J.CMAX * 4 * g);
        V.set([q.x, v.niveau, v.niveau0, v.lisere, ...S.absorb, S.indice, ...S.eau.map((x) => x * Math.min(1.6, conc)), 1.34 + 0.02 * Math.min(1.5, conc), nb, v.hab.length, v.graine % 97, m.pos[1] + m.t * 0.3, S.tremie ? v.creux : 0, q.z || 0, S.tremie ? 1 : 0, 0], g * 20);
        cle += v.sel + v.graine + nb + ';'; if (v.cristaux.some((c) => c.y > 0)) bouge = true;
      });
      C.envoyer(this.plans, this.dv); this.nv = o.verres.length;
      /* la caustique : quelques milliers de rayons par image, puis on échange ; refaite quand la matière change */
      const eco = this.niveau === 'eco', TOURS = eco ? 6 : 18, N = eco ? 7000 : 12000, neuve = cle !== this.cauCle;
      if (neuve) { this.cauCle = cle; this.cauN = 0; this.cauT = o.t; } else if (this.cauN >= TOURS && !bouge && o.t - this.cauT > 12) { this.cauN = 0; this.cauT = o.t; }
      if (this.cauN < TOURS && this.P.cau) {
        const E = this.cau[1], tours = this.cauPrete ? 1 : TOURS; C.versCible(E); if (!this.cauN) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
        gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
        for (let k = 0; k < tours && this.cauN < TOURS; k++, this.cauN++) for (let g = 0; g < this.nv; g++) { C.utiliser(this.P.cau, { uPl: this.plans, uV: V, uNv: this.nv, uG: g, uPasse: this.cauN, uTot: N, uTours: TOURS }); gl.bindVertexArray(this.vao || (this.vao = gl.createVertexArray())); gl.drawArrays(gl.POINTS, 0, N * 2); }
        gl.disable(gl.BLEND); if (this.cauN >= TOURS) { this.cau.reverse(); this.cauPrete = true; }
      }
    }
    peindre(o, cam) {
      const C = this.C; C.passe(this.P.verre, this.scene, { uOeil: cam.oeil, uDr: cam.droite, uHa: cam.haut, uAv: cam.avant, uCh: cam.ch, uForet: this.foret || this.vide, uAForet: this.foret ? 1 : 0, uBois: this.bois, uT: o.t || 0, uSoir: o.soir ? 1 : 0, uPl: this.plans, uV: this.V, uNv: this.nv, uCau: this.cau[0], uCauN: 1, uPx: cam.ch[1] * 2 * cam.foyer / this.h, uFlou: o.flou || 3.3,
        uLampe: o.lampe || [0, 9, 9, 0], uLampeC: o.lampeC || [0, 0, 0] });
    }
    get programmesSains() { return Object.values(this.P).every(Boolean) && Object.values(this.PS).every(Boolean); }
  }
  CR.jardinRendu = { Rendu, VMAX };
})(window.CR);

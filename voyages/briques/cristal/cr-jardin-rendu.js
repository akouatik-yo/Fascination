/* Le Cristal · le jardin, le dessin : un verre d'eau posé devant la fenêtre à l'aube, suivi rayon par rayon.
   Air → verre → eau → cristal → eau → verre → air, avec les vraies lois (réfraction, Fresnel, réflexion totale, absorption
   selon le trajet). Les cristaux sont les polyèdres du calcul (intersection de demi-espaces), rien n'est dessiné à la main. */
(function (CR) {
  'use strict';
  const FS = (B) => B.ENTETE + B.HASARD + `
in vec2 vUv; out vec4 o;
uniform vec3 uOeil, uDr, uHa, uAv; uniform vec4 uCh; uniform sampler2D uForet, uBois; uniform float uT, uSoir, uAForet, uNiveau, uNiveau0, uLisere, uN, uEcho;
uniform vec4 uPl[12 * 26], uBo[12]; uniform vec3 uAbs, uEau; uniform int uNb, uNf; uniform vec4 uGraine; uniform vec4 uLampe; uniform vec3 uLampeC;
const float Re = 1.0, Ri = .925, Hv = 2.55, Fd = .13, ZF = -2.7;
/* la fenêtre et la forêt : un plan derrière le rebord */
vec3 fenetre(vec2 p, float lod){
  vec2 q = vec2(p.x / 6.4 + .5, (p.y + .1) / 3.6);
  vec3 c = uAForet > .5 ? pow(textureLod(uForet, vec2(q.x, 1. - clamp(q.y, 0., 1.)), lod).rgb, vec3(2.2)) : mix(vec3(.9,.45,.3), vec3(.12,.25,.6), smoothstep(.2, .8, q.y));
  float chaud = exp(-pow(length((q - vec2(.5, .36)) * vec2(1.2, 3.2)), 2.) * 5.); c = c * vec3(1.55, 1.7, 2.0) * 1.5 + vec3(1.5,.62,.30) * chaud * dot(c, vec3(.6,.5,.2)) * 1.6;
  c = mix(c, c * vec3(.05,.07,.16) + vec3(.004,.007,.018), uSoir);
  float e = .02 + lod * .025; vec2 a = abs(p - vec2(0., 1.72)); float cadre = max(smoothstep(3.0 - e, 3.0 + e, a.x), smoothstep(1.62 - e, 1.62 + e, a.y));
  cadre = max(cadre, 1. - smoothstep(.055, .055 + e * 1.4, abs(p.x + 1.15))); cadre = max(cadre, 1. - smoothstep(.045, .045 + e * 1.4, abs(p.y - 2.45)));
  float poele = smoothstep(-2., 4., p.x);
  vec3 bois = vec3(.045,.030,.021) * (.6 + .8 * fbm(p * vec2(1.4, 9.))) * mix(vec3(.8,1.,1.35), vec3(3.4,1.5,.65), poele * poele) ;
  return mix(c, bois, cadre);
}
/* la lumière bleue que le verre et les cristaux jettent sur le bois, vers nous */
vec3 ombre(vec2 p){
  vec2 q = vec2(p.x + .16 * p.y, p.y); float d = length(q); vec3 s = vec3(mix(.16, 1., smoothstep(.98, 1.16, d)));
  float larg = .98 - .13 * max(0., q.y - .3), dans = (1. - smoothstep(larg * .82, larg, abs(q.x))) * smoothstep(0., .5, q.y) * (1. - smoothstep(2.0, 3.3, q.y));
  vec3 t = exp(-uEau * 1.9); float foyer = exp(-pow(q.x / (.10 + .20 * abs(q.y - 1.65)), 2.)) * smoothstep(.95, 1.5, q.y) * (1. - smoothstep(1.9, 3.1, q.y));
  float on = .6 + .8 * bruit(vec2(q.x * 7. + q.y * 2., q.y * 2.5)); vec3 c = t * (.40 + foyer * 3.4 * on);
  float cr = 0.; for (int i = 0; i < 12; i++){ if (i >= uNb) break; vec4 b = uBo[i]; if (b.y < .4) continue; vec2 e = (q - vec2(b.x, b.z + b.y * 1.45)) / vec2(b.w * .62, b.w * 1.0); cr = max(cr, 1. - smoothstep(.55, 1.1, length(e))); }
  c = mix(c, exp(-uAbs * .32) * .75 * on, cr * .85); return mix(s, c, dans);
}
vec3 rebord(vec3 p, vec3 d, float lod){
  vec3 b = pow(textureLod(uBois, p.xz * vec2(.17, .30) + .23, lod).rgb, vec3(2.2)); float g = dot(b, vec3(.3,.5,.2)); b = mix(b, vec3(g) * vec3(1.05,.98,.92), .45) * .85;
  float joint = smoothstep(.0, .03, abs(p.z - .62 - .01 * bruit(vec2(p.x * 3., 1.)))) * smoothstep(.0, .03, abs(p.z + 1.45)); b *= mix(.12, 1., joint);
  float jour = 1. - uSoir; float f = 1. / (1. + .10 * pow(p.z - ZF, 2.));
  vec3 L = vec3(1.25,1.6,2.3) * f * 2.1 * jour * ombre(p.xz) + vec3(.05,.07,.12) * jour;
  L += vec3(2.6,1.05,.34) * (.05 + .40 * uSoir) * exp(-pow(length(p.xz - vec2(4.4, 1.4)) / 3.6, 2.)) * mix(.45, 1., smoothstep(.9, 1.5, length(p.xz * vec2(.6, 1.) + vec2(.7, 0.)))) * 3.;
  L += uLampeC * .035 / (.3 + dot(p - uLampe.xyz, p - uLampe.xyz)) ;
  vec3 r = vec3(d.x, -d.y, d.z); vec3 c = b * L; // vernis usé
  if (r.z < -.05){ float t = (ZF - p.z) / r.z; vec3 q = p + r * t; c += fenetre(q.xy, 5.5) * (.03 + .5 * pow(1. - max(0., -d.y), 5.)) * ombre(p.xz); }
  return c;
}
vec3 monde(vec3 p, vec3 d, float lod){
  float ts = d.y < -1e-4 ? -p.y / d.y : 1e4, tf = d.z < -1e-4 ? (ZF - p.z) / d.z : 1e4; vec3 c;
  if (ts < tf){ vec3 q = p + d * ts; if (q.z < 6.5) c = rebord(q, d, lod * .6); else c = vec3(.012,.011,.012); }
  else if (tf < 1e3) c = fenetre((p + d * tf).xy, lod);
  else { // la pièce derrière nous : planches, poêle, petite fenêtre de neige
    float el = d.y; vec3 b = vec3(.050,.032,.021) * (1.2 - uSoir * .5); float pw = max(0., dot(normalize(d + 1e-4), normalize(vec3(.9, .05, .5)))); b += vec3(2.8,1.0,.26) * smoothstep(.93, .97, pw) * (1. + uSoir * 1.4) + vec3(.22,.08,.03) * pow(pw, 4.);
    vec2 q = d.xy / max(.05, d.z) - vec2(-.55, .55); b += (1. - uSoir) * vec3(1.0,1.35,2.0) * 1.3 * smoothstep(.36,.31,abs(q.x)) * smoothstep(.46,.40,abs(q.y)) * smoothstep(.02,.04,abs(q.x)) * smoothstep(.02,.04,abs(q.y)); c = b; }
  vec3 v = uLampe.xyz - p; float k = dot(normalize(v), d); return c + uLampeC * smoothstep(.9965, .9985, k) * 1.4 * step(.05, d.z);   // la lampe est de notre côté : on n'en voit que les reflets
}
float fres(float c, float n1, float n2){ float s = n1 / n2, k = 1. - s * s * (1. - c * c); if (k <= 0.) return 1.; float t = sqrt(k); float a = (n1 * c - n2 * t) / (n1 * c + n2 * t), b = (n1 * t - n2 * c) / (n1 * t + n2 * c); return .5 * (a * a + b * b); }
// un polyèdre : entrée ou sortie
bool poly(int i, vec3 p, vec3 d, bool dedans, out float t, out vec3 n){
  vec3 oc = p - uBo[i].xyz; float b = dot(oc, d), cc = dot(oc, oc) - uBo[i].w * uBo[i].w; if (!dedans && (b*b - cc < 0. || (b > 0. && cc > 0.))) return false;
  float a = -1e4, z = 1e4; vec3 na = vec3(0), nz = vec3(0);
  for (int f = 0; f < 26; f++){ if (f >= uNf) break; vec4 q = uPl[i * 26 + f]; float v = dot(q.xyz, d), h = q.w - dot(q.xyz, p);
    if (abs(v) < 1e-6){ if (h < 0. && !dedans) return false; continue; } float s = h / v; if (v < 0.){ if (s > a){ a = s; na = q.xyz; } } else if (s < z){ z = s; nz = q.xyz; } }
  if (dedans){ t = max(z, 0.); n = nz; return z < 1e3; }
  if (a > z || a < 1e-4) return false; t = a; n = na; return true;
}
bool fil(vec3 p, vec3 d, float y0, out float t, out vec3 n){ float r = .009, a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), c = dot(p.xz, p.xz) - r * r, D = b*b - a*c; if (D < 0. || a < 1e-6) return false; t = (-b - sqrt(D)) / a; float y = p.y + d.y * t; if (t < 1e-3 || y < y0 || y > Hv + .06) return false; n = normalize(vec3((p + d * t).xz, 0.).xzy); return true; }
vec3 filC(vec3 n, vec3 p){ float to = .6 + .4 * sin(p.y * 260. + atan(n.x, n.z) * 2.); return vec3(.62,.58,.52) * to * (.22 + .5 * max(0., -n.z) * vec3(.8,1.,1.4) + .18 * max(0., n.x) * vec3(1.6,.8,.4)); }
// sortir par la paroi : intérieur → verre → air
vec3 sortir(vec3 p, vec3 d, float n, float lod, out float tr){
  float a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), c = dot(p.xz, p.xz) - Ri * Ri; float t = a > 1e-6 ? (-b + sqrt(max(0., b*b - a*c))) / a : 1e4; tr = t;
  float yb = p.y + d.y * t; if (yb < Fd && d.y < 0.){ t = (Fd - p.y) / d.y; tr = t; vec3 q = p + d * t; vec3 e = refract(d, vec3(0,1,0), n / 1.5); vec3 s = refract(e, vec3(0,1,0), 1.5); q += e * (Fd / max(.05, -e.y)); if (dot(s, s) < .1) return monde(q, vec3(e.x, -e.y, e.z), lod) * .8; return monde(vec3(q.x, .0005, q.z), s, lod) * .9; }
  vec3 q = p + d * t, m = -vec3(q.x, 0, q.z) / Ri; float F1 = fres(clamp(-dot(d, m), 0., 1.), n, 1.5); vec3 e = refract(d, m, n / 1.5); if (dot(e, e) < .1) return vec3(.02,.03,.05);
  float ae = dot(e.xz, e.xz), be = dot(q.xz, e.xz), ce = dot(q.xz, q.xz) - Re * Re; q += e * ((-be + sqrt(max(0., be*be - ae*ce))) / max(1e-5, ae)); m = -vec3(q.x, 0, q.z) / Re; vec3 s = refract(e, m, 1.5);
  if (dot(s, s) < .1){ vec3 r = reflect(e, m); return monde(q, normalize(vec3(r.x, r.y - .3, r.z)), lod + 2.) * .35; }
  return monde(q, s, lod) * (1. - F1) * .97;
}
// liseré de sel laissé sur le verre par l'eau qui baisse
float lisere(vec3 p, out float cote){ float a = atan(p.x, p.z), y = p.y; vec2 q = vec2(a * 44., y * 52. + 3. * bruit(vec2(a * 7., 3.))); float d = 9.; cote = 0.; vec2 i = floor(q); for (int k = 0; k < 9; k++){ vec2 g = i + vec2(k % 3 - 1, k / 3 - 1); vec2 h = g + vec2(h12(g + uGraine.x), h12(g + 7.7 + uGraine.x)); vec2 e = q - h; e = vec2(e.x * .8 + e.y * .5, -e.x * .5 + e.y * .8); float s = max(abs(e.x), abs(e.y)); if (s < d){ d = s; cote = h12(g + 3.1); } }
  float bande = smoothstep(uNiveau - .015, uNiveau + .02, y) * (1. - smoothstep(uNiveau0 + .01, uNiveau0 + .05 + .06 * bruit(vec2(a * 6., 1.)), y)); float fort = .22 + .78 * exp(-pow((y - uNiveau0) / .06, 2.)); return bande * smoothstep(.03, -.03, d - .56 * sqrt(uLisere) * (.25 + .9 * cote)) * fort * (1. - smoothstep(.2, .6, 0.)) ; }
void main(){
  vec2 q = vUv * 2. - 1. - uCh.zw; vec3 d = normalize(uAv + uDr * q.x * uCh.x + uHa * q.y * uCh.y), p = uOeil, T = vec3(1), L = vec3(0); float prof = 30.;
  // l'entrée : paroi extérieure, ouverture du haut, ou rien
  float a = dot(d.xz, d.xz), b = dot(p.xz, d.xz), D = b*b - a*(dot(p.xz, p.xz) - Re*Re), t = D > 0. ? (-b - sqrt(D)) / a : -1.; float y = p.y + d.y * t; bool ok = D > 0. && t > 0. && y > 0. && y < Hv; float n = 1.; bool dansVerre = false;
  float tb = t; vec3 tn; float tt = (Hv - p.y) / d.y; vec2 h = p.xz + d.xz * tt; float rh = length(h);
  // la baguette posée sur le verre
  { float r = .045; vec3 c = p - vec3(0., Hv + .045, 0.); float aa = dot(d.yz, d.yz), bb = dot(c.yz, d.yz), D2 = bb*bb - aa*(dot(c.yz, c.yz) - r*r); if (D2 > 0.){ float s = (-bb - sqrt(D2)) / aa; vec3 e = c + d * s; if (s > 0. && abs(e.x) < 1.35){ vec3 m = vec3(0., e.yz / r); vec3 bo = pow(texture(uBois, vec2(e.x * .3, atan(e.y, e.z) * .06)).rgb, vec3(2.2)); 
      o = vec4(bo * (vec3(.9,1.25,1.9) * (1. - uSoir) * (max(0., -m.z) * 1.6 + max(0., m.y) * .5) + vec3(1.4,.75,.4) * (.06 + .4 * uSoir) * max(0., m.z * .4 + m.y * .3 + .3) + .03), s); return; } } }
  if (!ok && !(d.y < 0. && rh < Re && tt > 0.)){ vec3 c = monde(p, d, 3.3 + uEcho); prof = d.y < 0. ? min(-p.y / d.y, 30.) : 30.; float ts; vec3 nf; o = vec4(c, prof); return; }
  if (ok){ prof = t; p += d * t; vec3 m = vec3(p.x, 0, p.z) / Re; float bas = smoothstep(0., .06, p.y); float F = fres(clamp(-dot(d, m), 0., 1.), 1., 1.5); vec3 r = reflect(d, m); L += F * monde(p + m * .002, r, 3.4) * 1.0; T *= 1. - F; d = refract(d, m, 1. / 1.5);
    // dans l'épaisseur : vers l'intérieur, ou le long de la paroi et du fond
    float ai = dot(d.xz, d.xz), bi = dot(p.xz, d.xz), Di = bi*bi - ai*(dot(p.xz, p.xz) - Ri*Ri); float ti = Di > 0. ? (-bi - sqrt(Di)) / ai : -1.; float yi = p.y + d.y * ti;
    if (ti < 0. || yi < Fd){ // culot ou tranche de verre : épais, un peu vert, il attrape la lumière
      float te = (-bi + sqrt(max(0., bi*bi - ai*(dot(p.xz, p.xz) - Re*Re)))) / max(1e-5, ai); float tf = d.y < 0. ? -p.y / d.y : 1e4; float s = min(te, tf); vec3 e = p + d * s; T *= exp(-vec3(.22,.08,.12) * s);
      vec3 c; if (tf < te){ vec3 g = refract(d, vec3(0,1,0), 1.5); c = dot(g, g) > .1 ? monde(vec3(e.x, .001, e.z), g, 1.) * .8 : monde(e, vec3(d.x, -d.y, d.z), 3.); } else { vec3 g = refract(d, -vec3(e.x, 0, e.z) / Re, 1.5); c = dot(g, g) > .1 ? monde(e, g, 2.6) : monde(e, normalize(reflect(d, -vec3(e.x, 0, e.z) / Re)), 4.) * .6; }
      o = vec4(min(L + T * c, vec3(30.)), prof); return; }
    p += d * ti; m = vec3(p.x, 0, p.z) / Ri; float co; float li = lisere(p, co); if (li > .02){ vec3 cl = mix(vec3(.55,.75,1.), exp(-uAbs * .10), .75) * (.25 + .9 * co) * (1. - uSoir * .85) + vec3(.5,.2,.07) * uSoir * co; T *= 1. - li * .85; L += T * 0. + li * .85 * cl * .8; }
    n = p.y < uNiveau ? uN : 1.; float F2 = fres(clamp(-dot(d, m), 0., 1.), 1.5, n); vec3 g = refract(d, m, 1.5 / n); if (dot(g, g) < .1){ g = reflect(d, m); float bb2 = dot(p.xz, g.xz), aa2 = dot(g.xz, g.xz); vec3 e = p + g * ((-bb2 + sqrt(max(0., bb2*bb2 - aa2*(dot(p.xz, p.xz) - Re*Re)))) / max(1e-5, aa2)); vec3 s = refract(g, -vec3(e.x, 0, e.z) / Re, 1.5); o = vec4(L + T * (dot(s, s) > .1 ? monde(e, s, 3.) : vec3(.02)), prof); return; }
    L += T * F2 * monde(p, reflect(d, m), 5.) * .6; T *= 1. - F2; d = g;
  } else { p += d * tt; prof = tt; if (rh > Ri){ vec3 m = normalize(vec3(h / rh * (rh - .5 * (Re + Ri)) * 24., 1.).xzy); L = monde(p, reflect(d, m), 2.5) * (.10 + .9 * pow(1. - max(0., dot(m, -d)), 4.)); L += monde(p, normalize(refract(d, m, .67)), 4.) * .5; o = vec4(L, prof); return; } }
  // dedans : au plus six événements
  int dans = -1; bool eau = n > 1.2;
  for (int k = 0; k < 7; k++){
    if (dans < 0){
      float tm = 1e4; vec3 nm; int quoi = 0, qui = -1; float s; vec3 m;
      if (fil(p, d, uGraine.y, s, m)){ tm = s; nm = m; quoi = 3; }
      if (eau) for (int i = 0; i < 12; i++){ if (i >= uNb) break; if (poly(i, p, d, false, s, m) && s < tm){ tm = s; nm = m; quoi = 1; qui = i; } }
      s = (uNiveau - p.y) / d.y; if (abs(d.y) > 1e-5 && s > 1e-3 && s < tm){ vec3 e = p + d * s; if (length(e.xz) < Ri){ tm = s; quoi = 2; float r = length(e.xz); vec2 w = vec2(bruit(e.xz * 5. + uT * .25) - .5, bruit(e.zx * 5. - uT * .2) - .5) * .006; float me = exp(-(Ri - r) / .045); nm = normalize(vec3(-e.x / r * me * 1.3 + w.x, 1., -e.z / r * me * 1.3 + w.y)); } }
      if (quoi == 0){ float tr; vec3 c = sortir(p, d, eau ? uN : 1., 1.6 + uEcho, tr); if (eau) T *= exp(-uEau * tr); L += T * c; break; }
      if (eau) T *= exp(-uEau * tm); p += d * tm;
      if (quoi == 3){ L += T * filC(nm, p); break; }
      if (quoi == 2){ vec3 m2 = d.y < 0. ? nm : -nm; float n1 = eau ? uN : 1., n2 = eau ? 1. : uN, F = fres(clamp(-dot(d, m2), 0., 1.), n1, n2); vec3 r = reflect(d, m2), g = refract(d, m2, n1 / n2);
        if (dot(g, g) < .1 || F > .5){ T *= F > .5 ? 1. : F; d = r; p += d * 2e-3; } else { float tr; L += T * F * sortir(p + r * 2e-3, r, n1, 2.5, tr); T *= 1. - F; d = g; p += d * 2e-3; eau = !eau; } continue; }
      // entrer dans un cristal : des faces presque planes, à peine ondées
      vec3 ax = normalize(cross(nm, vec3(.31, .77, .55))); vec3 ay = cross(nm, ax); vec2 u = vec2(dot(p, ax), dot(p, ay)); float st = bruit(vec2(u.x * 5., u.y * 46.) + float(qui)) - .5; nm = normalize(nm + ax * (bruit(u * 9. + 3.) - .5) * .035 + ay * st * .045);
      float F = fres(clamp(-dot(d, nm), 0., 1.), uN, uGraine.z); vec3 r = reflect(d, nm); float tr; vec3 rr = sortir(p + nm * 2e-3, r, uN, 2.5, tr); L += T * (F * 1.0) * rr * exp(-uEau * tr);
      T *= 1. - F; d = refract(d, nm, uN / uGraine.z); dans = qui; p -= nm * 1e-3;
    } else {
      float s; vec3 m; if (!poly(dans, p, d, true, s, m)) break; 
      // voiles et bulles minuscules prises dans le cristal
      vec3 mi = p + d * s * .5; float vo = smoothstep(.62, .85, fbm(mi.xy * 9. + mi.z * 7.)) * .20; L += T * vo * exp(-uAbs * s * .5) * vec3(.5,.7,1.) * (1. - uSoir * .8); T *= exp(-uAbs * s) * (1. - vo); p += d * s;
      float F = fres(clamp(dot(d, m), 0., 1.), uGraine.z, uN); vec3 g = refract(d, -m, uGraine.z / uN);
      if (dot(g, g) < .1 || k == 5){ if (k >= 5){ L += T * monde(p, d, 4.) * .5; break; } d = reflect(d, -m); p -= m * 1e-3; }
      else { float tr; if (F > .02) L += T * F * exp(-uAbs * uBo[dans].w * .5) * sortir(p, reflect(d, -m), uN, 4., tr) * .7; T *= 1. - F; d = g; p += m * 1e-3; dans = -1; }
    }
    if (max(T.x, max(T.y, T.z)) < .01) break;
  }
  o = vec4(clamp(L, 0., 30.), prof);
}`;
  class Rendu {
    constructor(C) { this.C = C; this.foret = null; this.bois = null; this.naitre(); }
    naitre() {
      const C = this.C, B = CR.bismuthRendu; this.P = { verre: C.programme(null, FS(B), 'jardin verre'), hist: C.programme(null, B.FS_HIST, 'jardin mémoire'), sortie: C.programme(null, B.FS_SORTIE, 'jardin sortie'), tirage: C.programme(null, B.FS_TIRAGE, 'jardin tirage') };
      this.vide = C.texture(1, 1, { donnees: new Uint8Array([120, 78, 45, 255]) }); this.w = this.h = 0; this.cibles = []; this.compte = 0; this.T = window.TIRAGE ? window.TIRAGE.creer(C, { niveaux: 5 }) : null;
      this.plans = new Float32Array(12 * 26 * 4); this.boules = new Float32Array(48); this.textures();
    }
    images(foret, bois) { this.iF = foret; this.iB = bois; this.textures(); this.neuf = true; }
    textures() { const C = this.C; this.foret = this.iF ? C.texture(0, 0, { source: this.iF, mip: true }) : null; this.bois = this.iB ? C.texture(0, 0, { source: this.iB, mip: true, repete: true, aniso: true }) : this.vide; }
    taille(w, h) {
      if (w === this.w && h === this.h) return; const C = this.C; for (const c of this.cibles) C.liberer(c); this.w = w; this.h = h;
      this.scene = C.cible(w, h, { format: 'rgba16f' }); this.hist = [C.cible(w, h, { format: 'rgba16f' }), C.cible(w, h, { format: 'rgba16f' })]; this.net = C.cible(w, h, { format: 'rgba16f' }); this.cibles = [this.scene, ...this.hist, this.net]; if (this.T) this.T.taille(w, h); this.neuf = true;
    }
    /* o : { verre, vue, soir, lampe, lampeC, pupille, expo, alpha, t } */
    dessiner(o, sortie) {
      const C = this.C, B = CR.bismuthRendu, v = o.verre, S = v.S; if (C.perdu || !this.w) return; const nb = v.plans(this.plans, this.boules), w = this.w, h = this.h, i = this.compte++ % 32 + 1;
      const r = Math.sqrt(B.halton(i, 2)) * (o.pupille || 0), a = B.halton(i, 3) * 6.2832, base = Object.assign({ aspect: w / h }, o.vue), net = B.camera(base), cam = B.camera(Object.assign({}, base, { lentille: [r * Math.cos(a), r * Math.sin(a)], sous: [(B.halton(i, 5) - 0.5) * 2 / w, (B.halton(i, 7) - 0.5) * 2 / h] }));
      const conc = v.dissous / v.volume() / 0.34, m = v.cristaux[0];
      C.passe(this.P.verre, this.scene, { uOeil: cam.oeil, uDr: cam.droite, uHa: cam.haut, uAv: cam.avant, uCh: cam.ch, uForet: this.foret || this.vide, uAForet: this.foret ? 1 : 0, uBois: this.bois, uT: o.t || 0, uSoir: o.soir ? 1 : 0, uNiveau: v.niveau, uNiveau0: v.niveau0, uLisere: v.lisere, uN: 1.34 + 0.02 * Math.min(1.5, conc), uEcho: 0,
        uPl: this.plans, uBo: this.boules, uNb: nb, uNf: v.hab.length, uAbs: S.absorb, uEau: S.eau.map((x) => x * Math.min(1.6, conc)), uGraine: [v.graine % 97, m.pos[1] + m.t * 0.3, S.indice, 0], uLampe: o.lampe || [0, 9, 9, 0], uLampeC: o.lampeC || [0, 0, 0] });
      const [p, e] = this.hist; C.passe(this.P.hist, e, { uS: this.scene, uP: p, uOeil: net.oeil, uDr: net.droite, uHa: net.haut, uAv: net.avant, uCh: net.ch, uVPa: this.vpA || net.vp, uA: this.neuf ? 1 : (o.alpha || 0.12) }); this.hist = [e, p]; this.vpA = net.vp; this.neuf = false;
      C.passe(this.P.sortie, this.net, { uS: e }); const halo = this.T ? this.T.halo(this.net, { seuil: [0.7, 2.5] }) : this.vide;
      C.passe(this.P.tirage, sortie || null, { uS: this.net, uB: halo, uExpo: o.expo || 1, uGrain: (this.compte % 61) * 1.7 });
    }
    get programmesSains() { return Object.values(this.P).every(Boolean); }
  }
  CR.jardinRendu = { Rendu };
})(window.CR);

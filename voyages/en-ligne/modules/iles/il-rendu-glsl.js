/* Les Îles de la casserole · nuanceurs communs du paysage (IL.rendu.G) : couleurs, bruits, ciel lu dans le panorama,
   lumières, matières de la roche, de la lave et de la forêt. Voir il-rendu.js.
   Corps noir : loi de Planck intégrée sur des lobes ajustés aux fonctions CIE 1931 (Wyman, Sloan et Shirley, JCGT 2013). */
(function (IL) {
  'use strict';
  const R = (IL.rendu = IL.rendu || {}), G = (R.G = R.G || {});

  /* table du corps noir : de 600 à 1700 K ; teinte × éclat (l'éclat suit la luminance, resserrée pour rester lisible) */
  R.corpsNoir = function (n) {
    const lobe = (l, a, m, s1, s2) => { const t = (l - m) * (l < m ? s1 : s2); return a * Math.exp(-0.5 * t * t); };
    const cie = (l) => [lobe(l, 0.362, 442, 0.0624, 0.0374) + lobe(l, 1.056, 599.8, 0.0264, 0.0323) + lobe(l, -0.065, 501.1, 0.049, 0.0382),
      lobe(l, 0.821, 568.8, 0.0213, 0.0247) + lobe(l, 0.286, 530.9, 0.0613, 0.0322), lobe(l, 1.217, 437, 0.0845, 0.0278) + lobe(l, 0.681, 459, 0.0385, 0.0725)];
    const xyz = (T) => { const o = [0, 0, 0]; for (let l = 380; l <= 780; l += 5) { const m = l * 1e-9, B = 1 / (Math.pow(m, 5) * (Math.exp(0.0143878 / (m * T)) - 1)), c = cie(l); o[0] += B * c[0]; o[1] += B * c[1]; o[2] += B * c[2]; } return o; };
    const ref = xyz(1420)[1], out = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const T = 600 + (i / (n - 1)) * 1100, [X, Y, Z] = xyz(T);
      let r = Math.max(0, 3.2406 * X - 1.5372 * Y - 0.4986 * Z), v = Math.max(0, -0.9689 * X + 1.8758 * Y + 0.0415 * Z), b = Math.max(0, 0.0557 * X - 0.204 * Y + 1.057 * Z);
      const mx = Math.max(r, v, b) || 1, I = Math.pow(Y / ref, 0.52);
      out[i * 4] = (r / mx) * I; out[i * 4 + 1] = (v / mx) * I; out[i * 4 + 2] = (b / mx) * I; out[i * 4 + 3] = 1;
    }
    return out;
  };

  G.tete = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
`;
  G.base = `
#define PI 3.14159265
#define sat(x) clamp(x, 0., 1.)
float rampe(float a, float b, float x){ float t = sat((x - a) / (b - a)); return t * t * (3. - 2. * t); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 h22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
`;
  /* le ciel : panorama (azimut, √hauteur) ; a = part du ciel nu (1 : sans nuage) */
  G.ciel = `
uniform sampler2D uPano; uniform vec4 uSol; uniform vec3 uSolC; uniform float uNuit, uTemps; uniform vec2 uPanoT;
vec2 panoUV(vec3 d){ return vec2(atan(d.x, -d.z) / 6.2831853 + .5, sqrt(sat(asin(clamp(d.y, -1., 1.)) / 1.5707963)) * (1. - uPanoT.y) + .5 * uPanoT.y); }
vec4 pano(vec3 d, float lod){ return textureLod(uPano, panoUV(d), lod); }
vec3 ambiant(vec3 n){   // éclairement du ciel, lu dans les paliers grossiers
  vec3 z = textureLod(uPano, vec2(.5, .75), 7.).rgb, h = textureLod(uPano, vec2(atan(n.x, -n.z) / 6.2831853 + .5, .30), 5.).rgb;
  return mix(h, z, sat(.45 + .55 * n.y)) * (.35 + .65 * sat(.5 + .5 * n.y)); }
`;
  /* brume : épaisse près de l'eau, elle prend la couleur du ciel derrière elle */
  G.brume = `
uniform vec4 uBrume;   // densité (1/m), hauteur (m), part de vallée, hauteur de vallée
uniform sampler2D uLueur; uniform vec4 uDom; uniform vec4 uFeu; // uFeu : position moyenne du feu, force
uniform sampler2D uBruit;
vec2 domUV(vec2 p){ return (p - uDom.xy) * uDom.zw; }
vec3 brumer(vec3 c, vec3 o, vec3 d, float t){
  float k = uBrume.x, H = uBrume.y, y0 = max(o.y, 0.);
  float f = k * exp(-y0 / H) * (abs(d.y) > 1e-4 ? (1. - exp(-t * d.y / H)) * H / d.y : t);
  vec3 dh = normalize(vec3(d.x, max(d.y, .012), d.z));
  vec3 cb = pano(dh, 4.4).rgb;
  float mu = max(dot(d, uSol.xyz), 0.);
  cb += uSolC * .02 * (pow(abs(mu), 6.) + .6 * pow(mu, 40.)) * (1. - uNuit * .7) * rampe(600., 6000., t);
  if (uBrume.z > 0.){   // la brume qui dort dans les vallées
    vec3 p = o + d * t; float yv = uBrume.w, n = texture(uBruit, p.xz / 2600. + uTemps * vec2(.0011, .0006)).r * .62 + texture(uBruit, p.xz / 640. + p.y * .0016 + uTemps * vec2(.0024, .0011)).a * .38;
    float g = uBrume.z * exp(-max(p.y - 12., 0.) / yv) * rampe(1., 40., p.y) * rampe(.25, .85, n) * min(t * .00012, .5); f += g; }
  float a = 1. - exp(-max(f, 0.));
  // la lueur de la lave dans l'air humide
  vec3 q = o + d * min(t, dot(uFeu.xyz - o, d)); float r2 = dot(uFeu.xyz - q, uFeu.xyz - q);
  vec3 lf = vec3(1., .30, .055) * uFeu.w * 900. / (r2 + 24000.);
  return mix(c, cb, a) + lf * (1. - exp(-t * k * 2.5)); }
`;
  /* le relief : hauteur nette (r32f) lue aux cases, ou lissée (B-spline cubique) */
  G.relief = `
uniform sampler2D uH; uniform sampler2D uKN; uniform vec3 uGrille;  // l, h, cote
uniform float uExag, uMer;
float hCase(ivec2 q){ return texelFetch(uH, clamp(q, ivec2(0), ivec2(uGrille.xy) - 1), 0).r; }
float hLisse(vec2 p){ vec2 u = (p - uDom.xy) / uGrille.z - .5; vec2 i = floor(u), f = u - i, f2 = f * f, f3 = f2 * f; ivec2 q = ivec2(i);
  vec4 wx = vec4(1. - 3. * f.x + 3. * f2.x - f3.x, 4. - 6. * f2.x + 3. * f3.x, 1. + 3. * f.x + 3. * f2.x - 3. * f3.x, f3.x) / 6.;
  vec4 wy = vec4(1. - 3. * f.y + 3. * f2.y - f3.y, 4. - 6. * f2.y + 3. * f3.y, 1. + 3. * f.y + 3. * f2.y - 3. * f3.y, f3.y) / 6.;
  float s = 0.; for (int b = 0; b < 4; b++){ vec4 v = vec4(hCase(q + ivec2(-1, b - 1)), hCase(q + ivec2(0, b - 1)), hCase(q + ivec2(1, b - 1)), hCase(q + ivec2(2, b - 1))); s += wy[b] * dot(wx, v); }
  return s; }
`;

  /* ── lumière reçue par un point du sol ── */
  G.lumiere = `
uniform sampler2D uKO;      // r : ombre du soleil ou de la lune, g : ciel visible, b : côte (distance à l'eau, m/255)
vec3 lueurLave(vec2 p, vec3 n, float y){   // la lave voisine éclaire ce qui l'entoure
  vec2 u = domUV(p); vec3 e = texture(uLueur, u).rgb; float d = 1.5 / 256.; vec2 g = vec2(texture(uLueur, u + vec2(d, 0.)).r - texture(uLueur, u - vec2(d, 0.)).r, texture(uLueur, u + vec2(0., d)).r - texture(uLueur, u - vec2(0., d)).r) / max(e.r, 1e-4);
  float k = length(g); vec3 L = normalize(vec3(g * 2.2, .55)).xzy; return e * mix(.45 + .45 * n.y, 1.9 * sat(dot(n, L) * 1.15 - .05), sat(k * 3.) * .9); }
`;

  /* ── la lave : croûte en plaques emportée par le courant, fentes à la température du cœur ── */
  G.lave = `
uniform sampler2D uCN, uKL, uKV, uTexA; uniform float uCour;   // corps noir ; épaisseur, T cœur/1000, ouvert, log peau ; vitesse, reste ; basalte et lave cordée
vec3 feu(float TK){ return texture(uCN, vec2((TK - 600.) / 1100., .5)).rgb; }
struct Lave { vec2 g; vec3 em; float croute, rug, ton; };
// une plaque de croûte : distance au bord (canal g de la table) ; un pli de lave cordée : creux sombre, arête claire
vec2 croute(vec2 q, vec2 g, float pf){ float e = texture(uBruit, (q + g * 17.) / 150.).g; float c = pf > .98 ? .46 : texture(uTexA, (q + g * 5.) / vec2(21., 17.)).g; return vec2(e, c); }
Lave lave(vec2 P, vec4 L, vec4 V, float pied, float reste){
  Lave o; vec2 v = V.xy; float sp = length(v), T = 7.; float a0 = fract(uCour / T), a1 = fract(uCour / T + .5), w = abs(1. - 2. * a0);
  vec2 g = texture(uBruit, P / 97.).ra - .5; float pf = rampe(1.2, 9., pied), pg = rampe(3., 30., pied); vec2 dv = v * 2.6;
  vec2 q0 = P - dv * (a0 - .5) * T, q1 = P - dv * (a1 - .5) * T + 71.3;
  vec2 c = sp > .05 ? mix(croute(q0, g, pf), croute(q1, g, pf), w) : croute(P, g, pf);
  float n1 = texture(uBruit, P / 233. + .3).r, ouv = max(L.z, reste * .22), Tc = max(L.y * 1000., 620. + 430. * reste) + 273.;
  float l1 = .012 + ouv * ouv * .75 * (.5 + n1), l2 = .10 + .34 * ouv; float bord = 1. - rampe(l1 * .15, l1, c.x), creux = (1. - rampe(l2, l2 + .13, c.y)) * rampe(.05, .55, ouv + .22 * exp(-L.w * 1.5)) * .72;
  float f = max(bord, creux), moy = sat(l1 * 1.25 + .16 * ouv); f = mix(f, moy, pg * .9);
  float Tp = 430. + 230. * ouv * ouv + 260. * exp(-L.w * 1.7) + 150. * (n1 - .5) - 90. * c.y * (1. - pf);   // la peau : sombre dès qu'elle a quelques secondes
  float TK = mix(Tp, Tc, f * (.60 + .36 * n1) + .14 * ouv * ouv); o.em = feu(TK) * mix(1., .72, pg); o.croute = 1. - f;
  // relief : bombement des plaques, plis cordés en travers du courant
  vec2 gc = vec2(0.); if (pf < .98){ vec2 t = ((sp > .05 ? q0 : P) + g * 5.) / vec2(21., 17.); float k = texture(uTexA, t).g; gc = vec2(texture(uTexA, t + vec2(.007, 0.)).g - k, texture(uTexA, t + vec2(0., .007)).g - k) * 6.5 * (1. - pf); }
  o.g = gc + normalize(g + 1e-3) * bord * .5 * (1. - pg); o.ton = mix(.55 + .95 * c.y, 1., pf); o.rug = mix(.34, .62, c.y); return o; }
`;
})(typeof window !== 'undefined' ? window.IL : globalThis.IL);

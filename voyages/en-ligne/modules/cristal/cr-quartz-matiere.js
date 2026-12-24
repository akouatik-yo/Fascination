/* Le Cristal · une pointe de quartz isolée, prête à poser dans n'importe quelle scène WebGL 2 (la lanterne, par exemple).
   Vraies faces du quartz (rhomboèdres r et z inégaux), vrai trajet du rayon à l'intérieur, quelques rebonds, dispersion en option.

   const Q = CR.quartzMatiere({ graine: 3, longueur: 0.077, largeur: 0.021, base: 0.036 })    // unités de ta scène, axe +z, germe en 0
   Q.sommets   Float32Array : position (3), normale (3), numéro de face (1), triangles francs ; Q.n sommets
   Q.uniformes { uQzA0 … } à poser tels quels (vec3) ; matiere : 'amethyste' | 'roche' | 'fume' | 'citrine'
   Q.GLSL      à coller dans ton nuanceur de pixels, APRÈS avoir défini, dans le repère du cristal :
                   vec3 quartzDehors(vec3 p, vec3 d)   // ce que voit un rayon sorti en p vers d (ta pièce, ton faisceau, ta couche de fond)
               puis :  vec3 c = quartzPointe(p, d, n, face);   // p : point de la face ; d : regard, unitaire ; n : normale ; tous locaux
                   (comprend le reflet de la face, ses stries et le corps ; le fond de la pointe est une cassure dépolie)
                   quartzPointe(p, d, n, face, 1.541 | 1.546 | 1.556) pour décomposer la lumière en trois appels (r, v, b) */
(function (CR) {
  'use strict';
  const GLSL = `
uniform vec3 uQzA0, uQzA1, uQzB0, uQzB1, uQzSigma, uQzSigma2, uQzLait, uQzZ;   // uQzZ : bas, pointe, laitance
float qzBruit(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(fract(sin(i * 91.35) * 4375.5), fract(sin((i + 1.) * 91.35) * 4375.5), f); }
float qzFresnel(float c, float n){ c = clamp(c, 0., 1.); float g = n * n - 1. + c * c; if (g <= 0.) return 1.; g = sqrt(g); float a = (g - c) / (g + c), b = (c * (g + c) - 1.) / (c * (g - c) + 1.); return min(1., .5 * a * a * (1. + b * b)); }
vec3 qzAxes(vec3 v){ return vec3(v.x, dot(v.xy, vec2(.5, .8660254)), dot(v.xy, vec2(-.5, .8660254))); }
vec3 qzNormale(int k){ if (k > 11) return vec3(0., 0., -1.); int j = k % 6; float s = j < 3 ? 1. : -1.; j %= 3; vec2 u = s * (j == 0 ? vec2(1., 0.) : j == 1 ? vec2(.5, .8660254) : vec2(-.5, .8660254)); return k < 6 ? vec3(u, 0.) : vec3(.785736 * u, .618555); }
float qzFuite(vec3 o, vec3 d, out int f){
  const float S = .785736, C = .618555; vec3 u = qzAxes(o), v = qzAxes(d), g = step(0., v) * 2. - 1., t = (mix(uQzA1, uQzA0, step(0., v)) - g * u) / max(abs(v), 1e-5), w = S * u + C * o.z, wv = S * v + C * d.z, x = C * o.z - S * u, xv = C * d.z - S * v;
  vec3 p = mix(vec3(1e9), (uQzB0 - w) / max(wv, 1e-5), step(1e-5, wv)), q = mix(vec3(1e9), (uQzB1 - x) / max(xv, 1e-5), step(1e-5, xv)); float m = 1e9; f = 12;
  for (int i = 0; i < 3; i++){ if (t[i] < m){ m = t[i]; f = v[i] > 0. ? i : i + 3; } if (p[i] < m){ m = p[i]; f = i + 6; } if (q[i] < m){ m = q[i]; f = i + 9; } }
  if (d.z < -1e-5){ float b = (uQzZ.x - o.z) / d.z; if (b < m){ m = b; f = 12; } } return max(m, 0.); }
vec3 quartzPointe(vec3 p, vec3 d, vec3 n, int face, float ind){
  float R = uQzZ.y - uQzZ.x, z = (p.z - uQzZ.x) / R; vec3 m = n;
  if (face < 6) m.z += (qzBruit(z * 190. + float(face) * 7.) - .5) * .16 * smoothstep(.35, .6, qzBruit(z * 11. + float(face) * 3.)) + (qzBruit(z * 23. + float(face)) - .5) * .10; else m += (vec3(qzBruit(p.x / R * 30.), qzBruit(p.y / R * 30. + 5.), .5) - .5) * .035;
  m = normalize(m); float c = -dot(m, d); if (c < .02){ m = normalize(m - d * (.02 - c)); c = .02; }
  float F = qzFresnel(c, ind); vec3 r = reflect(d, m); if (dot(r, n) < .01) r = normalize(r + n * .02); vec3 L = F * quartzDehors(p, r), T = vec3(1. - F), o = p - n * R * 1e-4; d = refract(d, m, 1. / ind);
  for (int b = 0; b < 4; b++){
    int f; float s = qzFuite(o, d, f); vec3 x = o + d * s; float h = clamp((o.z + x.z) * .5 / uQzZ.y, 0., 1.), l = uQzZ.z * (1. - smoothstep(.0, .55, h)) * (.4 + .6 * qzBruit(h * 40. + x.x / R * 9.)); vec3 a = exp(-min(mix(uQzSigma, uQzSigma2, d.z * d.z) * smoothstep(.1, .9, h) * s / R * .16 + l * s / R * 1.6, 30.));
    vec3 k = qzNormale(f); L += T * (1. - exp(-l * s / R * 1.6)) * uQzLait * .30 * quartzDehors(x, k); T *= a;
    if (f == 12) k = normalize(k + (vec3(qzBruit(x.x / R * 60.), qzBruit(x.y / R * 60. + 9.), .5) - .5) * .9); if (dot(d, k) < .04) k = qzNormale(f);
    float G = qzFresnel(dot(d, k), 1. / ind); if (G < .999) L += T * (1. - G) * quartzDehors(x, refract(d, -k, ind)); T *= G; if (T.g + T.r + T.b < .02) break; d = reflect(d, k); o = x + d * R * 1e-4; }
  return L; }
vec3 quartzPointe(vec3 p, vec3 d, vec3 n, int face){ return quartzPointe(p, d, n, face, 1.546); }
`;
  CR.quartzMatiere = function (o) {
    o = Object.assign({ graine: 3, longueur: 1, largeur: 0.24, base: 0.3, matiere: 'roche', lait: 0.5 }, o || {});
    const P = CR.pierreCroissance, L = o.longueur, g = P.pointeSeule(o.graine, { longueur: L, largeur: o.largeur / L, bas: -o.base, hb: 0 }).cristaux[0], v = [], d = g.d, m = CR.quartzRendu.MATIERES[o.matiere] || CR.quartzRendu.MATIERES.roche, k = m.teinte;
    for (const f of g.faces) { const n = P.NORMALES[f.k]; for (let i = 1; i + 1 < f.pts.length; i++) for (const p of [f.pts[0], f.pts[i], f.pts[i + 1]]) v.push(p[0], p[1], p[2], n[0], n[1], n[2], f.k); }
    return { GLSL, sommets: new Float32Array(v), n: v.length / 7, pointe: g.pointe.slice(), uniformes: { uQzA0: d.slice(0, 3), uQzA1: d.slice(3, 6), uQzB0: d.slice(6, 9), uQzB1: d.slice(9, 12), uQzZ: [g.bas, g.tip, o.lait], uQzSigma: m.sigma.map((x) => x * k), uQzSigma2: m.sigma2.map((x) => x * k), uQzLait: m.laitC } };
  };
})(window.CR);

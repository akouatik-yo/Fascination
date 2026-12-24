/* Le Cristal · deux pierres massives, sans cavité (voir CONTRAT.md) : la roche noire (serpentinite) et la roche blanche (quartz massif).
   Les veines sont CALCULÉES : un réseau de fissures à plusieurs générations, chacune remplie avant que la suivante ne s'ouvre. Pour savoir
   ce qu'il y a en un point, on remonte le temps : si la fissure la plus jeune passe là, c'est son remplissage ; sinon on la referme (la
   matière revient à sa place) et on regarde la précédente. Toute coupe de la même pierre retrouve donc les mêmes veines. */
(function (CR) {
  'use strict';
  const N = 40, B = CR.pierreBloc = { N };
  /* fissures, de la plus jeune à la plus vieille : a = [normale, décalage], b = [demi-largeur, cisaillement, remplissage, graine]
     remplissages : 1 serpentine fibreuse, 2 calcite, 3 magnétite */
  B.fissures = function (graine) {
    const P = CR.pierreCroissance, r = P.alea(graine), a = new Float32Array(N * 4), b = new Float32Array(N * 4), dir = () => P.unit([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]), z = dir(), z2 = dir(), pres = (v, k) => P.unit(v.map((x) => x + (r() - 0.5) * k));
    for (let i = 0; i < N; i++) {
      let n, w, c, m; const u = r();
      if (i < 5) { n = dir(); w = 0.004 + 0.009 * u; c = 0.03 * (r() - 0.5); m = 2; } else if (i < 14) { n = pres(z2, 0.7); w = 0.003 + 0.007 * u * u; c = 0.05 * (r() - 0.5); m = 3; } else { n = pres(z, 0.42); w = 0.006 + 0.034 * u * u * u; c = 0.02 * (r() - 0.5); m = 1; }
      a.set([...n, (r() * 2 - 1) * 0.92], i * 4); b.set([w, c, m, r()], i * 4);
    }
    return { a, b };
  };
  const FISS = `uniform vec4 uFa[${N}], uFb[${N}];\n`;
  /* la carte des veines sur le plan de coupe : [remplissage, place en travers, angle des fibres, ton de la roche] */
  B.FS_VEINES = FISS + `in vec2 vUv; out vec4 o; uniform vec4 uCoupe; uniform vec3 uA, uB2; uniform float uE; uniform sampler2D uBruit;
float br(vec3 p){ return texture(uBruit, p.xy * .31 + p.z * vec2(.17, .23)).r * .5 + texture(uBruit, p.yz * .29 + p.x * vec2(.21, -.13) + .4).r * .5; }
vec3 h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
vec2 mailles(vec3 p){ vec3 i = floor(p), f = p - i; float a = 9., b = 9., t = 0.; for (int k = 0; k < 27; k++){ vec3 g = vec3(k % 3, (k / 3) % 3, k / 9) - 1., h = h3(i + g), d = g + h - f; float e = dot(d, d); if (e < a){ b = a; a = e; t = h.x; } else if (e < b) b = e; } return vec2(sqrt(b) - sqrt(a), t); }
void main(){ vec2 q = (vUv * 2. - 1.) * uE; vec3 p = uCoupe.xyz * uCoupe.w + uA * q.x + uB2 * q.y; p += (vec3(br(p * 1.1), br(p * 1.1 + 3.), br(p * 1.1 + 7.)) - .5) * .34;
  for (int i = 0; i < ${N}; i++){ vec3 n = uFa[i].xyz, t = normalize(cross(n, vec3(.31, .77, .55))); vec4 b = uFb[i]; vec2 l = vec2(dot(p, t), dot(p, cross(n, t)));
    float s = dot(n, p) - uFa[i].w + (texture(uBruit, l * .55 + b.w).g - .5) * .05 + (texture(uBruit, l * 2.6 + b.w).r - .5) * .012, w = b.x * smoothstep(.30, .62, texture(uBruit, l * .21 + b.w * 3.).r + .12);
    if (abs(s) < w){ vec2 d = vec2(dot(n, uA), dot(n, uB2)); o = vec4(b.z, s / w, atan(d.y, d.x) / 3.14159, w * 20.); return; }
    p -= sign(s) * w * n; if (s > 0.) p += t * b.y; }
  vec2 m = mailles(p * 13.), g = mailles(p * 3.1 + 5.); float bande = sin(dot(p, uFa[20].xyz) * 34. + 5. * br(p * 2.3)) * .5 + .5;
  float a = .34 * m.y + .30 * bande + .38 * g.y - .16 + .22 * smoothstep(.10, .0, m.x); a *= .55 + .9 * smoothstep(.25, .75, br(p * .9 + 2.)); o = vec4(0., smoothstep(.0, .12, m.x), g.y, clamp(a, 0., 1.)); }`;
  B.FS_SERP = `
in vec3 vP; in vec2 vQ; out vec4 o; uniform sampler2D uVeines, uVoile; uniform vec3 uA, uB2; uniform float uE, uMiroir; uniform vec4 uLentille;
float fre(float c){ return .045 + .955 * pow(clamp(1. - c, 0., 1.), 5.); }
void main(){ float r = length(vP); vec3 di = vP / max(r, 1e-4), V = normalize(vP - uOeil), N = uCoupe.xyz, pW = (uM * vec4(vP, 1.)).xyz; vec4 f = forme(di); if (r > f.g || dot(V, N) > 0.) discard;
  vec2 q = vQ * vec2(uMiroir, 1.), u = q / uE * .5 + .5; vec4 v = texelFetch(uVeines, ivec2(u * vec2(textureSize(uVeines, 0))), 0); vec3 a, T = vec3(0.); float fib = 0., spe = .42, rug = 20.; vec4 g = bruit(q * 1.3), k = bruit(q * 9.);
  vec3 L = normalize(uLG - vP), H = normalize(L - V), Fn = normalize(uFG - vP), H2 = normalize(Fn - V);
  if (v.x < .5){ a = mix(vec3(.007, .015, .011), vec3(.058, .118, .062), smoothstep(.12, .62, v.w)); a = mix(a, vec3(.19, .27, .13), smoothstep(.58, 1., v.w)); a *= .75 + .5 * k.a; a = mix(a, a * vec3(.7, 1., 1.25), g.g); }
  else if (v.x < 1.5){ float s = v.y; fib = 1.; T = normalize(uA * cos(v.z * PI) * uMiroir + uB2 * sin(v.z * PI) + (k.b - .5) * .25 * uA); float fil = bruit(vec2(dot(q, vec2(-sin(v.z * PI), cos(v.z * PI))) * 11., s * .12)).a; a = mix(vec3(.10, .23, .10), vec3(.40, .52, .27), fil * .8 + .2 * v.w) * (1. - .45 * smoothstep(.75, 1., abs(s))) * (1. - .5 * (1. - smoothstep(.0, .10, abs(s)))); }
  else if (v.x < 2.5){ float c = smoothstep(.42, .5, bruit(q * 3.7 + v.y * .1).b); a = mix(vec3(.62, .62, .55), vec3(.80, .78, .70), c) * (.8 + .3 * k.a); spe = .7; rug = 60.; }
  else { a = vec3(.010, .011, .013) + .05 * step(.62, k.a) * vec3(.5, .55, .62); spe = 1.1; rug = 40.; }
  vec3 G = normalize(N + (vec3(g.r, g.g, k.r) - .5) * .05), n = mat3(uM) * G, w = mat3(uM) * V; vec3 c = a * lumieres(pW, n, w, rug, 0.); vec3 brut = lumieres(pW, n, w, rug, 1.) - lumieres(pW, n, w, rug, 0.); c += brut * spe * .30 * (.7 + .5 * k.r);   // reflet gras, large
  if (fib > 0.){ float e = dot(T, H), e2 = dot(T, H2), dl = length(uLG - vP); float s = pow(max(1. - e * e, 1e-4), 46.) , s2 = pow(max(1. - e2 * e2, 1e-4), 30.); c += a * (uLampeC * uLampeI * uLampeR * uLampeR * 2.2 / (dl * dl) * s * 1.5 * max(dot(N, L), 0.) + uAube * vec3(.34, .54, 1.) * s2 * .7); }   // les fibres chatoient : une bande de lumière qui court quand la lampe tourne
  float bord = 1. - smoothstep(.0, .17, f.g - r); c += vec3(.10, .20, .07) * bord * bord * (uAube * vec3(.5, .8, 1.) * .16 + uLampeC * .07) * (v.x < 2.5 ? 1. : .1);      // bords minces : la pierre laisse passer un peu de vert
  c *= .55 + .45 * smoothstep(0., .035, f.g - r); c = mix(c, monde(vP + N * 1e-3, reflect(V, G)), fre(-dot(V, G)) * .75);
  if (uLentille.z > 0.){ vec2 d = q - uLentille.xy; float e = length(d) / uLentille.z; if (e < 1.){        // la lame mince sous filtres croisés
      float th, ret; vec3 col; if (v.x < .5){ vec2 z = q * 46., i = floor(z); float m0 = 9.; vec2 b0 = i; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++){ vec2 j = i + vec2(x, y), h = bruit((j + .5) * .0731).ra - .5, dd = j + .5 + h * 1.3 - z; float t = dot(dd, dd); if (t < m0){ m0 = t; b0 = dd; } } th = atan(b0.y, b0.x); ret = 60. + 170. * smoothstep(.0, .5, sqrt(m0)) * (.6 + .6 * k.g); }
      else { th = v.z * PI; ret = v.x < 1.5 ? 230. + 90. * k.a : v.x < 2.5 ? 1700. + 900. * k.g : 0.; }
      float s = sin(2. * (th + uLentille.w)); vec3 de = PI * ret / vec3(610., 545., 460.); col = s * s * sin(de) * sin(de) * vec3(1.12, 1.05, .90) * (v.x > 1.5 ? .55 : .62); if (v.x > 2.5) col = vec3(0.); c = mix(col + .004, c, smoothstep(.985, 1., e)); }
    float an = abs(e - 1.035); if (an < .045){ float ph = atan(d.y, d.x); c = vec3(.62, .42, .17) * (.25 + 1.1 * pow(.5 + .5 * cos(ph - 2.2), 3.)) * (1. - smoothstep(.02, .045, an)) + c * smoothstep(.03, .045, an) * .5; } }
  if (isnan(c.r + c.g + c.b)) c = vec3(0.); o = vec4(min(max(c, 0.), vec3(14.)), 1.); }`;
  /* le quartz massif : cassure franche, laiteux, la lumière entre et se perd dans les voiles */
  const MASSE = FISS + `
uniform sampler2D uVoile;
float vo(vec3 q){ return texture(uVoile, q.xy * .75 + q.z * vec2(.31, .47)).r * .6 + texture(uVoile, q.yz * .9 + q.x * vec2(.23, -.37) + .3).r * .6; }
float chemin(vec3 p, vec3 L){ float b = dot(p, L), R = .93, k = b * b - dot(p, p) + R * R; return k > 0. ? max(0., sqrt(k) - b) : 0.; }
vec3 masse(vec3 p, vec3 n, vec3 m, vec3 V, float R){      // n : surface, m : relief fin
  vec3 pW = (uM * vec4(p, 1.)).xyz, nW = mat3(uM) * m, vW = mat3(uM) * V, L = uLG - p; float dl = max(length(L), .1); L /= dl; vec3 F = normalize(uFG - p), d = refract(V, m, 1. / 1.546); float co = max(.12, -dot(d, n));
  float dens = 0., tr = 1.; for (int i = 0; i < 3; i++){ float z = i == 0 ? .018 : i == 1 ? .065 : .15; vec3 q = p + d * (z / co); float t = smoothstep(.04, .85, vo(q) * .8 + (bruit(q.xy * .5 + q.z).g - .5) * .5); dens += tr * t; tr *= 1. - .62 * t; }   // trois profondeurs de voiles
  vec3 E = uLampeC * uLampeI * uLampeR * uLampeR * 2.2 / (dl * dl), A = uAube * vec3(.34, .54, 1.); float t1 = chemin(p, L), t2 = chemin(p, F);
  vec3 dif = lumieres(pW, nW, vW, 24., 0.), c = dif * mix(vec3(.42, .45, .49), vec3(.92, .92, .90), clamp(dens, 0., 1.)) * .76;
  c += (E * exp(-t1 * 2.1) * vec3(1., .90, .74) * .95 + A * exp(-t2 * 2.4) * 1.5) * (.35 + .75 * clamp(dens, 0., 1.2));      // traversée : le bloc s'allume de l'intérieur
  for (int i = 0; i < 7; i++){ vec4 a = uFa[i]; float k = dot(a.xyz, d), t = (a.w * .8 - dot(a.xyz, p)) / (abs(k) < 1e-3 ? 1e-3 : k); if (t < .004 || t > .42) continue; vec3 q = p + d * t; if (length(q) > R) continue;     // fissures cicatrisées : des nappes de microbulles
    float b = .8 * smoothstep(.08, .95, texture(uVoile, vec2(dot(q, normalize(cross(a.xyz, vec3(.3, .8, .5)))), q.z + q.x) * 1.7 + uFb[i].w).r), x = exp(-t * 6.), s = dot(reflect(d, a.xyz), L); c += b * x * (E * (.10 + 1.1 * exp(-(1. - s) * 14.)) + A * .14); }
  vec3 h = normalize(L - V); float s = max(1e-4, dot(m, h)); c += E * (pow(s, 26.) * .40 + pow(s, 180.) * 1.6) * max(0., dot(m, L)) * .5;       // éclat gras
  float Fr = .046 + .954 * pow(clamp(1. + dot(V, m), 0., 1.), 5.); vec3 rr = reflect(V, m); if (dot(rr, n) < 0.) rr = normalize(rr + n * .3); return mix(c, monde(p + n * 1e-3, rr), Fr * .8); }
`;
  B.FS_MASSE = MASSE + `
in vec3 vP; in vec2 vQ; out vec4 o; uniform vec3 uA, uB2; uniform float uMiroir;
vec2 coquille(vec2 q){     // cassure en coquilles : des écailles courbes, ondées autour du point d'impact
  vec2 g = vec2(0.), z = q * 1.7 + 3.1, i = floor(z); float a = 9.; vec2 b = i, v = vec2(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++){ vec2 j = i + vec2(x, y); vec4 h = bruit((j + .5) * .0917 + .2); vec2 d = z - (j + h.ra); float t = dot(d, d) * (.7 + .9 * h.g); if (t < a){ a = t; b = d; v = h.bg - .5; } }
  float r = length(b); g = v * .42 + b / max(r, .05) * (.22 * r + .10 * sin(r * 34. + 3. * bruit(q * .7).r) * exp(-r * 1.6)); vec4 n = bruit(q * 1.9), k = bruit(q * 7.3); return g + (n.rg - .5) * .34 + (k.ra - .5) * .16; }
void main(){ float r = length(vP); vec3 di = vP / max(r, 1e-4), V = normalize(vP - uOeil), N = uCoupe.xyz; vec4 f = forme(di); vec2 q = vQ * vec2(uMiroir, 1.); if (r > f.g - .012 * bruit(q * 5.).a || dot(V, N) > 0.) discard;
  vec2 g = coquille(q) * uMiroir; vec3 m = normalize(N + (uA * uMiroir * g.x + uB2 * g.y) * .95); if (-dot(m, V) < .05) m = normalize(m - V * .2); vec3 c = masse(vP, N, m, V, f.g);
  vec4 h = bruit(floor(q * 130.) * .0313 + .5); if (h.a > .70){ vec3 y = normalize(N + (h.rgb - .5) * 1.6); c += uLampeC * 2.2 * exp(-min((1. - dot(reflect(V, y), normalize(uLG - vP))) * 260., 30.)); }      // grains de lumière dans la cassure
  if (isnan(c.r + c.g + c.b)) c = vec3(0.); o = vec4(min(max(c, 0.), vec3(14.)), 1.); }`;
  B.FS_PEAU = MASSE + `
in vec3 vP, vN; out vec4 o; uniform vec4 uTrait; uniform float uCraie;
void main(){ if (uOuvert > .5 && dot(uCoupe.xyz, vP) > uCoupe.w) discard; vec3 n = normalize(vN), w = n * n * n * n; w /= w.x + w.y + w.z; vec3 p = vP * .62 + .13; const float e = .005; float h = triL(p, w); vec3 g = vec3(triL(p + vec3(e, 0., 0.), w), triL(p + vec3(0., e, 0.), w), triL(p + vec3(0., 0., e), w)) - h; g -= n * dot(g, n);
  vec3 V = normalize(vP - uOeil), m = normalize(n - g * 3.2 + (vec3(bruit(vP.xy * .9).r, bruit(vP.yz * .9).g, bruit(vP.zx * .9).r) - .5) * .45); if (-dot(m, V) < .05) m = normalize(m - V * .2); vec3 c = masse(vP * .985, n, m, V, length(vP));
  float cr = smoothstep(.34, .12, h); c *= mix(vec3(1.), vec3(.62, .46, .30), cr * .75) * (.90 + .1 * bruit(vP.xy * 1.7).g); float tr = abs(dot(uTrait.xyz, vP) - uTrait.w) + (bruit(vP.xz * 2.3).r - .5) * .012; c = mix(c, vec3(.05, .05, .06), uCraie * .8 * (1. - smoothstep(.005, .012, tr)) * (.4 + .6 * bruit(vP.xy * 5.).a));
  if (isnan(c.r + c.g + c.b)) c = vec3(0.); o = vec4(min(max(c, 0.), vec3(14.)), 1.); }`.replace('smoothstep(.34, .12, h)', '1. - smoothstep(.12, .34, h)').replace('cr * .75', '(cr) * .75');
})(window.CR);

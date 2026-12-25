/* Les Îles de la casserole · banc « terre » : la planète ouverte, aux proportions justes.
   Les deux faces de la coupe portent la MÊME couronne calculée (il-convection-manteau.js), pliée le long de l'axe :
   à 180° d'ouverture, on voit le calcul tel qu'il est, à plat. Rayons : graine 1221,5 km, noyau 3480 km, surface 6371 km.
   Couleurs conventionnelles : sombre = froid, orange et or = chaud. Le marbre est un traceur transporté par la vitesse
   calculée (il montre les plis de la roche). Le noyau liquide est une représentation, pas un calcul. */
(function (IL) {
  'use strict';
  const N = IL.noyau, borne = N.borne;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
  const RC = 3480 / 6371, RG = 1221.5 / 6371;

  const POL = `
const float RC = ${RC.toFixed(6)}, RG = ${RG.toFixed(6)}, EP = 1. - RC; uniform sampler2D uA, uB, uInd; uniform float uF, uNr;
float haut(float r){ float x = clamp((r - RC) / EP, 0., 1.); return ((x + texture(uInd, vec2(x * 511. / 512. + .5 / 512., .5)).r) * (uNr - 1.) + .5) / uNr; }
vec4 champ(float th, float r){ vec2 u = vec2(th / 6.2831853, haut(r)); return mix(texture(uA, u), texture(uB, u), uF); }
`;
  const BRUIT3 = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float f3(vec3 p){ return n3(p) * .5 + n3(p * 2.03 + 3.1) * .27 + n3(p * 4.1 + 7.7) * .15 + n3(p * 8.3 + 1.3) * .08; }
`;
  /* roche-témoin : transportée par la vitesse, doucement renouvelée par un grain neuf ; bicubique pour rester nette */
  const MARBRE = HEAD + BRUIT3 + POL + `in vec2 vUv; out vec4 o; uniform sampler2D uM; uniform float uDt, uNeuf, uGraine;
float cub(vec2 u){ vec2 s = vec2(textureSize(uM, 0)), p = u * s - .5, i = floor(p), f = p - i; vec2 a = f * (-.5 + f * (1. - .5 * f)), b = 1. + f * f * (-2.5 + 1.5 * f), c = f * (.5 + f * (2. - 1.5 * f)), d = f * f * (-.5 + .5 * f), g = b + c, h = c / g; vec2 t0 = (i - .5) / s, t1 = (i + .5 + h) / s, t2 = (i + 2.5) / s;
  return (texture(uM, vec2(t1.x, t0.y)).r * a.y * g.x + texture(uM, vec2(t0.x, t1.y)).r * g.y * a.x + texture(uM, t1).r * g.x * g.y + texture(uM, vec2(t2.x, t1.y)).r * g.y * d.x + texture(uM, vec2(t1.x, t2.y)).r * d.y * g.x) / (a.y * g.x + g.y * a.x + g.x * g.y + g.y * d.x + d.y * g.x); }
void main(){ float th = vUv.x * 6.2831853, r = RC + vUv.y * EP; vec2 q = vec2(cos(th), sin(th)) * r;
  vec3 z = vec3(q * 30., uGraine); float g = f3(z + 2.2 * f3(z * .4)) ; float b = f3(vec3(q * 95., uGraine + 9.)); float neuf = clamp(.5 + (g - .5) * 1.5 + (b - .5) * .9, 0., 1.);
  if (uNeuf > .99){ o = vec4(neuf); return; }
  vec2 v = texture(uB, vec2(vUv.x, haut(r))).yz; float r1 = r - .5 * uDt * v.x * EP, t1 = th - .5 * uDt * v.y * EP / r; v = texture(uB, vec2(t1 / 6.2831853, haut(r1))).yz;
  r1 = clamp(r - uDt * v.x * EP, RC, 1.); t1 = th - uDt * v.y * EP / r; o = vec4(mix(clamp(cub(vec2(t1 / 6.2831853, (r1 - RC) / EP)), 0., 1.), neuf, uNeuf)); }`;

  const TERRE = HEAD + BRUIT3 + POL + `in vec2 vUv; out vec4 o;
uniform vec3 uOeil, uD, uX, uY, uSol; uniform vec2 uTan; uniform float uTm, uDec, uPhi, uT, uPx, uLon, uDtM; uniform sampler2D uM, uJour, uRelief, uNu0, uNu1, uVoie, uFer; uniform float uNuK; uniform mat3 uR;
vec3 roche(float t){ t = clamp(t, 0., 1.05); vec3 a = vec3(.004, .008, .018), b = vec3(.012, .008, .014), c = vec3(.050, .008, .006), d = vec3(.175, .024, .005), e = vec3(1.05, .20, .018), g = vec3(3.2, 1.55, .34);
  return t < .18 ? mix(a, b, t / .18) : t < .36 ? mix(b, c, (t - .18) / .18) : t < .56 ? mix(c, d, (t - .36) / .20) : t < .76 ? mix(d, e, (t - .56) / .2) : mix(e, g, (t - .76) / .27); }
vec3 ciel(vec3 d){ vec3 c = vec3(0.); vec3 w = d; for (int k = 0; k < 2; k++){ float S = k == 0 ? 90. : 190.; vec3 p = w * S, i = floor(p), f = fract(p) - .5; float h = h31(i + float(k) * 13.); if (h <= .970) continue; vec3 j = (vec3(h31(i + 1.7), h31(i + 5.1), h31(i + 9.3)) - .5) * .6; float l = length(f - j); float m = smoothstep(.970, 1., h); c += m * exp(-l * l * (k == 0 ? 260. : 90.)) * mix(vec3(1., .72, .5), vec3(.65, .8, 1.), h31(i + 3.3)) * (k == 0 ? 2.2 : .8); }
  c += textureLod(uVoie, vec2(atan(d.x, d.z) / 6.2831853 + .5, .5 - asin(clamp(d.y, -1., 1.)) / 3.14159265), 0.).rgb; return c; }
vec3 lonlat(vec3 p){ float la = asin(clamp(p.y, -1., 1.)), lo = atan(p.x, p.z) + uLon; return vec3(fract(lo / 6.2831853 + .5), .5 - la / 3.14159265, 0.); }
vec3 surface(vec3 p, vec3 d, vec3 S){ vec2 u = lonlat(p).xy; vec2 gx = dFdx(u), gy = dFdy(u); gx.x -= round(gx.x); gy.x -= round(gy.x); vec3 a = textureGrad(uJour, u, gx, gy).rgb; a = pow(a, vec3(2.2)); float mer = smoothstep(.0, .02, a.b - a.r) * (1. - smoothstep(.16, .30, a.r));
  vec2 t = vec2(1. / 1024., 1. / 512.); float h = textureGrad(uRelief, u, gx, gy).r, hx = texture(uRelief, u + vec2(t.x, 0.)).r - h, hy = texture(uRelief, u + vec2(0., t.y)).r - h; vec3 est = normalize(vec3(p.z, 0., -p.x) + 1e-5), sud = cross(p, est); vec3 n = normalize(p - (est * hx - sud * hy * -1.) * 3.2 * (1. - mer));
  float l = dot(n, S), ls = dot(p, S); float nu = 0.; if (ls > -.10){ vec2 un = vec2(atan(p.x, p.z) / 6.2831853 + .5, .5 - asin(clamp(p.y, -1., 1.)) / 3.14159265); nu = mix(textureLod(uNu0, un, 0.).r, textureLod(uNu1, un, 0.).r, uNuK); } 
  vec3 c = a * mix(1.5, 1.25, mer); float jour = smoothstep(-.10, .22, ls); vec3 so = mix(vec3(2.6, .95, .35), vec3(3.1, 2.75, 2.35), smoothstep(-.05, .35, ls)); vec3 e = c * so * max(l, 0.) * jour; vec3 H = normalize(S - d); e += mer * so * pow(max(dot(p, H), 0.), 70.) * .35 * jour * (1. - nu);
  e = mix(e, so * (.10 + .75 * max(ls, 0.)) * .72 * jour, nu * .88); float F = pow(1. - max(0., -dot(p, d)), 3.2); e += vec3(.16, .42, 1.05) * F * 1.35 * smoothstep(-.18, .35, ls); return e + c * vec3(.010, .014, .024); }
vec3 noyau(vec2 q, float r, float th){ float x = (r - RG) / (RC - RG); return textureLod(uFer, q / RC * .5 + .5, 0.).rgb * mix(1.25, .60, smoothstep(0., 1., x)); }   // fer liquide : représentation animée, non calculée (peinte à part, voir FER)
bool dansCoin(vec3 p){ return p.z > 0. ? abs(atan(p.x, p.z)) < uPhi : abs(atan(p.x, p.z)) < uPhi; }
float ombre(vec3 p, vec3 S){ // le Soleil passe-t-il par l'ouverture ?
  float b = dot(p, S), t = -b + sqrt(max(0., b * b - dot(p, p) + 1.)); float l = 1.; for (int k = -1; k <= 1; k += 2){ float f = float(k) * uPhi; vec3 u = vec3(sin(f), 0., cos(f)), n = vec3(cos(f), 0., -sin(f)); float dn = dot(S, n); if (abs(dn) < 1e-4) continue; float s = -dot(p, n) / dn; if (s > .004 && s < t){ vec3 q = p + S * s; l = min(l, 1. - .62 * smoothstep(.04, .60, s) * smoothstep(-.10, .22, dot(q, u))); } } return l; }
vec3 face(vec3 p, vec3 u, vec3 n, float cote, vec3 d, vec3 S, float px){ float ro = dot(p, u), r = length(p), al = atan(ro, p.y), th = cote > 0. ? al : 6.2831853 - al; vec2 q = vec2(sin(th), cos(th)) * r; vec3 er = p / max(r, 1e-4), et = (u * p.y - vec3(0., 1., 0.) * ro) / max(r, 1e-4) * cote;
  float so = max(dot(n, S), 0.) * ombre(p + n * .003, S); vec3 c;
  if (r < RC){ c = noyau(q, r, th); c += vec3(3.4, 1.5, .30) * exp(-(RC - r) / .010) * .5; c *= .88 + .12 * smoothstep(0., .22, ro); return c; }
  vec4 f = champ(th, r); float T = f.x; float e = .0035; float dr = champ(th, min(r + e, 1.)).x - champ(th, max(r - e, RC)).x, dt = champ(th + e / r, r).x - champ(th - e / r, r).x;
  // le marbre glisse avec la roche entre deux pas calculés
  float ri = clamp(r - uF * uDtM * f.y * EP, RC, 1.), ti = th - uF * uDtM * f.z * EP / r; vec2 mu = vec2(ti / 6.2831853, (ri - RC) / EP); vec2 mt = vec2(1. / 2048., 1. / 320.); float m = texture(uM, mu).r, mx = texture(uM, mu + vec2(mt.x, 0.)).r - texture(uM, mu - vec2(mt.x, 0.)).r, my = texture(uM, mu + vec2(0., mt.y)).r - texture(uM, mu - vec2(0., mt.y)).r;
  vec3 nn = normalize(n - er * (dr * 1.5 + my * .55) - et * (dt * 1.5 + mx * .55));
  float prof = (1. - r) * 6371.; float Tr = T < uTm ? .5 * T / uTm : .5 + .5 * (T - uTm) / (1. - uTm); float base = Tr + (m - .5) * .18 * smoothstep(0., .05, 1. - r);
  vec3 col = roche(base); float chaud = smoothstep(.55, .9, Tr);
  vec3 alb = mix(vec3(.15, .070, .048), vec3(.075, .095, .135), 1. - smoothstep(.16, .46, Tr)) * (.25 + 1.5 * m * m + .3 * m);
  vec3 lum = vec3(.62, .51, .40) * max(dot(nn, S), 0.) * step(.0001, so) * min(1., so * 3.) + vec3(.07, .09, .14) * (.5 + .5 * nn.y) ;
  float ec = RC / r; vec3 vn = -er; lum += vec3(2.3, .72, .13) * ec * ec * ec * (.35 + .65 * max(0., dot(nn, normalize(vn + n * .7)))) * .85;
  c = alb * lum + col * mix(.62, 1.25, chaud) * (.80 + .4 * dot(nn, n));
  // limites réelles : 660 km (la roche change de structure), base du manteau ; fines
  c *= 1. - .22 * exp(-pow(abs((prof - 660.) / max(9., px * 6371. * .7)), 2.)); c += vec3(2.4, 1.0, .22) * exp(-(r - RC) / .0045) * .8;
  c *= .86 + .14 * smoothstep(0., .22, ro);
  // croûte à l'échelle : 35 km sous les terres, 7 km sous la mer (au moins un point d'écran)
  vec2 ll = lonlat(normalize(vec3(u * 1. * ro + vec3(0., p.y, 0.)) + n * -.004)).xy; vec3 j = textureLod(uJour, ll, 2.).rgb; float terre = smoothstep(-.02, .05, j.r - j.b * .8); float ec2 = max(mix(7., 35., terre) / 6371., px * 1.7); float cr = smoothstep(ec2 + px * .7, ec2 - px * .3, 1. - r + 0.); cr = 1. - clamp((1. - r - ec2) / px + .5, 0., 1.);
  c = mix(c, mix(vec3(.10, .23, .42), vec3(.62, .50, .36), terre) * (.35 + 1.5 * so) + vec3(.02, .04, .08), cr);
  return c; }
void main(){ vec2 q = vUv * 2. - 1.; vec3 dm = normalize(uD + uX * q.x * uTan.x + uY * (q.y - uDec) * uTan.y); vec3 d = uR * dm, p = uR * uOeil, S = uR * uSol; float b = dot(p, d), k = dot(p, p) - 1., s = b * b - k; vec3 c = vec3(0.); float px = uPx * length(p); bool couvert = false; // le ciel ne se calcule que là où on le voit
  if (s > 0.){ s = sqrt(s); float t0 = -b - s, t1 = -b + s; vec3 h = p + d * t0;
    if (!dansCoin(h)){ c = surface(h, d, S); couvert = true; }
    else { float t = t1 + 1.; int quoi = 0; vec3 n = vec3(0.), u = n; float cote = 1.;
      for (int i = -1; i <= 1; i += 2){ float f = float(i) * uPhi; vec3 uu = vec3(sin(f), 0., cos(f)), nn = vec3(cos(f), 0., -sin(f)) * -float(i); float dn = dot(d, nn); if (dn >= 0.) continue; float w = -dot(p, nn) / dn; vec3 x = p + d * w; if (w > t0 && w < t1 && dot(x, uu) >= 0. && w < t){ t = w; quoi = 1; n = nn; u = uu; cote = float(i); } }
      float kb = dot(p, p) - RG * RG, sb = b * b - kb; if (sb > 0.){ float w = -b - sqrt(sb); if (w < t && dansCoin(p + d * w)){ t = w; quoi = 2; } }
      vec3 x = p + d * t; couvert = quoi > 0; if (quoi == 1) c = face(x, u, n, cote, d, S, px);
      else if (quoi == 2){ vec3 g = x / RG; float F = 1. - max(0., -dot(g, d)); float fi = f3(g * 5. + 2.2 * f3(g * 4. + 3.)); vec3 e = mix(vec3(1.35, .66, .17), vec3(.62, .095, .006), pow(F, .62)); c = e * (.62 + .78 * fi) + vec3(1.6, 1.3, .9) * pow(max(0., dot(reflect(d, g), S)), 22.) * .6; }
      }
    }
  if (!couvert){ c = ciel(dm); // atmosphère au bord
    float dm2 = sqrt(max(0., dot(p, p) - b * b)); vec3 pr = p - d * b; float jo = smoothstep(-.35, .45, dot(normalize(pr), S)); float bouche = dansCoin(normalize(pr)) && uPhi > 1.45 ? 0. : 1.; float e = abs(dm2 - 1.), z = dm2 > 1. ? 1. : exp(-e / .010); c += (vec3(.20, .50, 1.15) * exp(-e / .0085) * 1.0 + vec3(.05, .12, .30) * exp(-e / .040) * .32) * jo * bouche * z; }
  o = vec4(c, 1.); }`;

  /* les nuages et la Voie lactée : du bruit très lent, peint d'avance sur deux cartes du globe au lieu d'être recalculé en chaque point de chaque image */
  const DIR = `in vec2 vUv; out vec4 o; vec3 dirDe(vec2 u){ float lo = (u.x - .5) * 6.2831853, la = (.5 - u.y) * 3.14159265; return vec3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo)); }
`;
  /* le noyau liquide, repris par bandes : il tourne si lentement que l'écart d'une bande à l'autre ne se voit pas */
  const FER = HEAD + BRUIT3 + `in vec2 vUv; out vec4 o; uniform float uT; const float RC = ${RC.toFixed(6)}; void main(){ vec2 q = (vUv * 2. - 1.) * RC; float s = uT * .030; vec3 p = vec3(q * 5., s); vec2 w = vec2(f3(p), f3(p + 7.3)) - .5; p.xy += w * 3.4; vec2 w2 = vec2(f3(p * 1.5 + 2.), f3(p * 1.5 + 11.)) - .5; float a = f3(vec3(q * 6.5 + w2 * 4.2, s * 1.6)); float v = smoothstep(.30, .72, a);
  vec3 c = mix(vec3(.42, .062, .006), vec3(1.30, .40, .045), v); c += vec3(1.5, .80, .22) * smoothstep(.62, .95, a + .25 * w.x); o = vec4(c, 1.); }`;
  const NUAGES = HEAD + BRUIT3 + DIR + `uniform float uT; void main(){ vec3 p = dirDe(vUv), pn = p * vec3(1., 1.7, 1.) + vec3(uT * .002, 0., 0.); float nu = f3(pn * 2.6 + 1.9 * (vec3(f3(p * 2.7 + 5.), f3(p * 2.7 + 9.), f3(p * 2.7 + 13.)) - .5)); nu = smoothstep(.50, .80, nu + .55 * (f3(p * 15. + 2.5 * f3(p * 6.)) - .5) + .16 * (f3(p * 60.) - .5)); o = vec4(nu, nu, nu, 1.); }`;
  const VOIE = HEAD + BRUIT3 + DIR + `void main(){ vec3 d = dirDe(vUv), c = vec3(0.); float b = f3(d * 2.2 + 4.); float v = exp(-pow(abs(dot(d, normalize(vec3(.35, .8, .45))) * 2.6), 2.)); float pb = f3(d * 9. + 2.); c += v * b * (.35 + pb) * smoothstep(.25, .7, b + .5 * pb) * vec3(.085, .062, .088) + vec3(.0016, .0024, .0055); o = vec4(c, 1.); }`;

  const DEPARTS = [
    { id: 'ouverture', nom: 'La Terre ouverte', phrase: 'Des panaches montent du noyau, des nappes froides s’enfoncent.', loi: { Ra: 6e6, Q: 9, litho: 6, astheno: 0.12, bas: 4 }, vue: { ouverture: 58, azimut: 0.40, elev: 0.20, zoom: 1 } },
    { id: 'plat', nom: 'La coupe à plat', phrase: 'Le calcul tel qu’il est : un anneau entier, vu de face.', loi: { Ra: 6e6, Q: 9, litho: 6, astheno: 0.12, bas: 4 }, vue: { ouverture: 90, azimut: 0, elev: 0, zoom: 1 } },
    { id: 'panaches', nom: 'Le règne des panaches', phrase: 'Toute la chaleur vient du noyau : de grandes colonnes se dressent.', loi: { Ra: 5e6, Q: 0, litho: 3, astheno: 0.2, bas: 2 }, neuf: 0.42, vue: { ouverture: 58, azimut: 0.40, elev: 0.20, zoom: 1 } },
    { id: 'plongees', nom: 'Le règne des nappes froides', phrase: 'La roche chauffe d’elle-même : le froid de la surface plonge.', loi: { Ra: 6e6, Q: 24, litho: 8, astheno: 0.1, bas: 5 }, neuf: 0.62, vue: { ouverture: 58, azimut: 0.40, elev: 0.20, zoom: 1 } },
    { id: 'jeune', nom: 'La Terre jeune', phrase: 'Plus chaude, plus vive : tout s’agite, à sa lente façon.', loi: { Ra: 1.6e7, Q: 16, litho: 3, astheno: 0.1, bas: 3 }, neuf: 0.6, vue: { ouverture: 58, azimut: 0.40, elev: 0.20, zoom: 1 } },
  ];

  const sources = () => [['fer', [null, FER, 'terre noyau']], ['nuages', [null, NUAGES, 'terre nuages']], ['voie', [null, VOIE, 'terre voie lactée']], ['marbre', [null, MARBRE, 'terre marbre']], ['terre', [null, TERRE, 'terre']], ['fxaa', [null, IL.vueB.FXAA, 'fxaa']]];
  function creer(hote, ctx) {
    const toile = N.toile(hote, { budget: 2.2e6 }), canvas = toile.canvas;
    const M = IL.manteau.creer(ctx.qualite.niveau === 'eco' ? { nt: 512, nr: 65 } : { nt: 1024, nr: 81 });
    const R = { depart: 'ouverture', ouverture: 74, vitesse: 5, derive: true };
    const cam = { cible: [0, 0, 0], dist: 5, azimut: 0.1, elev: 0.16, fov: 0.5, decale: 0 };
    let zoom = 1, but = null, C, gl, P, T, tx, etages = null, taille = { w: 2, h: 2, k: 1 }, css = [390, 844], dort = false, enPause = false, frac = 1, gen = null, pret = false, dtM = 0, temps = 0, demande = null, touche = 0, sale = true;
    const SOL = N.mat.vec.unit([0.74, 0.40, 0.44]);
    const paquet = new Float32Array(M.nt * M.nr * 4);

    let tMoy = 0.55, aPlier = 0; // plis d'avance : à l'ouverture, la roche-témoin suit d'abord la vitesse présente, quelques passes par image
    function envoyer(neuf) {
      { let t = 0, m = 0; for (let i = Math.round(M.nr * 0.2); i < M.nr * 0.8; i++) for (let j = 0; j < M.nt; j += 7) { t += M.T[i * M.nt + j]; m++; } t = borne(t / m, 0.25, 0.8); tMoy = neuf ? t : tMoy + (t - tMoy) * 0.05; }
      for (let i = 0, k = 0; i < paquet.length; i += 4, k++) { paquet[i] = M.T[k]; paquet[i + 1] = M.ur[k]; paquet[i + 2] = M.ut[k]; }
      if (neuf) C.envoyer(tx.A, paquet); else { const a = tx.A; tx.A = tx.B; tx.B = a; }
      C.envoyer(tx.B, paquet);
    }
    function monter() {
      C = window.VGL.creer(canvas, { alpha: false, antialias: false, depth: false, nom: 'terre', restaure() { etages = null; construire(); } }); if (!C) throw new Error('WebGL 2 absent'); construire();
    }
    function construire() {
      gl = C.gl; P = {}; for (const [k, l] of sources()) P[k] = C.programme(...l);
      T = window.TIRAGE.creer(C, { niveaux: 7 });
      const o = { format: 'rgba16f', donnees: paquet }; const rep = (t) => { gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); return t; };
      const ind = new Float32Array(512 * 4); for (let i = 0; i < 512; i++) { const x = i / 511; ind[i * 4] = M.indice[Math.round(x * 2048)] / (M.nr - 1) - x; }
      tx = { A: rep(C.texture(M.nt, M.nr, o)), B: rep(C.texture(M.nt, M.nr, o)), ind: C.texture(512, 1, { format: 'rgba16f', donnees: ind }), M: C.double(2048, 320, { format: 'r16f' }), jour: C.texture(1, 1, { donnees: new Uint8Array([20, 40, 80, 255]) }), relief: C.texture(1, 1, { donnees: new Uint8Array([0, 0, 0, 255]) }) };
      rep(tx.M.lire); rep(tx.M.ecrire);
      const gn = ctx.qualite.niveau === 'eco' ? [1024, 512] : [2048, 1024]; tx.nu = [0, 1].map(() => rep(C.cible(gn[0], gn[1], { format: 'rgba8' }))); tx.voie = rep(C.cible(768, 384, { format: 'rgba16f' })); C.passe(P.voie, tx.voie, {}); tx.fer = C.cible(640, 640, { format: 'rgba16f' }); C.passe(P.fer, tx.fer, { uT: temps }); bandeF = 0; C.passe(P.nuages, tx.nu[0], { uT: temps }); bandeN = 0; fonduN = -1;
      for (const [k, n] of [['jour', 'terre'], ['relief', 'relief']]) IL.chargerB(n).then((im) => { if (C && !C.perdu) { C.liberer(tx[k]); tx[k] = rep(C.texture(0, 0, { source: im, mip: true, aniso: true })); sale = true; } }).catch(() => {});
      envoyer(true); marbrer(true); aPlier = 70; frac = 1;
    }
    /* le ciel de la Terre se repeint par bandes, sans hâte, puis l'ancien se fond dans le nouveau */
    let bandeN = 0, fonduN = -1, nuT = 0, bandeF = 0;
    function nuager(dt) {
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, bandeF * 80, 640, 80); C.passe(P.fer, tx.fer, { uT: temps }); gl.disable(gl.SCISSOR_TEST); bandeF = (bandeF + 1) % 8;
      if (fonduN >= 0) { fonduN += dt / 12; if (fonduN >= 1) { fonduN = -1; bandeN = 0; tx.nu.reverse(); } return; }
      if (bandeN === 0) nuT = temps + 18; const c = tx.nu[1], n = 48, y = Math.floor(c.h * bandeN / n); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y, c.w, Math.floor(c.h * (bandeN + 1) / n) - y); C.passe(P.nuages, c, { uT: nuT }); gl.disable(gl.SCISSOR_TEST); if (++bandeN === n) fonduN = 0;
    }
    function marbrer(neuf) { if (!M.dt) M.dt = Math.min(2.2e-5, 1.6 * 2 * Math.PI / M.nt * 1.7 / Math.max(M.vmax, 1)); C.passe(P.marbre, tx.M, { uA: tx.B, uB: tx.B, uInd: tx.ind, uF: 1, uNr: M.nr, uM: tx.M.lire, uDt: M.dt, uNeuf: neuf ? 1 : borne(M.dt * M.vmax * 0.35, 0.002, 0.05), uGraine: 3.7 }); }
    function tampons(w, h) { if (etages && etages.w === w && etages.h === h) return; if (etages) { C.liberer(etages.scene); C.liberer(etages.ldr); } T.taille(w, h); etages = { w, h, scene: T.scene(), ldr: C.cible(w, h, { format: 'rgba8' }) }; }

    /* le calcul avance par petits morceaux ; l'image glisse de l'état d'avant à l'état d'après */
    function calculer(dt) {
      /* l'image glisse sans s'arrêter : si l'état suivant demande plus de temps à calculer, elle glisse moins vite au lieu d'attendre immobile */
      depuis += dt; if (!enPause && frac < 1) frac = Math.min(1, frac + dt * Math.min(R.vitesse, 1 / Math.max(0.02, cadence)));
      if (enPause && !touche) return;
      if (!pret) { if (!gen) gen = M.avance(1.5); const t0 = performance.now(), b = (ctx.qualite.niveau === 'eco' ? 3 : 4.5) * Math.min(3, Math.max(1, (dt || 0) * 60)); /* au plus 13 ms par image : une image lente ne doit pas en préparer une plus lente encore */ do { if (gen.next().done) { gen = null; pret = true; cadence += (depuis * 1.12 - cadence) * 0.35; break; } } while (performance.now() - t0 < b); }
      if (pret && frac >= 1) { basculer(); }
    }
    let depuis = 0, cadence = 0.3;
    function basculer() { depuis = 0; marbrer(false); envoyer(false); pret = false; frac = 0; dtM = M.dt; if (demande) { M.tache(demande[0], demande[1], 0.075, demande[2]); } }

    function cadrer(w, h) { const a = w / h, m = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 }, ty = Math.tan(cam.fov / 2); const plat = R.ouverture > 88; const dl = (a < 1 ? (plat ? 1.06 : 0.84) : 1.12) / (ty * a), dh = 1.10 / (ty * Math.max(0.6, 1 - (m.bas + m.haut) / css[1])); cam.dist = Math.sqrt(1 + Math.max(dl, dh) ** 2) / zoom; cam.decale = (m.bas - m.haut) / css[1] * 0.8 + (noms && a < 1 ? 0.17 : 0); return N.camera(cam, a); }
    const PENCHE = 0.26, R3 = (() => { const c = Math.cos(PENCHE), s = Math.sin(PENCHE); return new Float32Array([c, -s, 0, s, c, 0, 0, 0, 1]); })();
    const versObjet = (v) => [R3[0] * v[0] + R3[3] * v[1] + R3[6] * v[2], R3[1] * v[0] + R3[4] * v[1] + R3[7] * v[2], v[2]];
    function dessiner(w, h, sortie) {
      const c = cadrer(w, h);
      C.passe(P.terre, etages.scene, { uA: tx.A, uB: tx.B, uInd: tx.ind, uF: frac, uNr: M.nr, uM: tx.M, uJour: tx.jour, uRelief: tx.relief, uNu0: tx.nu[0], uNu1: tx.nu[1], uNuK: fonduN < 0 ? 0 : fonduN * fonduN * (3 - 2 * fonduN), uVoie: tx.voie, uFer: tx.fer, uOeil: c.oeil, uD: c.avant, uX: c.droite, uY: c.haut, uTan: c.tan, uDec: c.decale, uSol: SOL, uPhi: R.ouverture * Math.PI / 180 * 0.99999, uT: temps, uPx: 2 * c.tan[1] / h, uTm: tMoy, uLon: -155 * Math.PI / 180, uDtM: dtM, uR: R3 });
      T.composer(etages.scene, etages.ldr, { courbe: 'aces', expo: 0.80, halo: 0.75, seuil: [0.9, 2.6], vignette: 0.35, t: temps });
      C.passe(P.fxaa, sortie, { uT: etages.ldr, uTx: [1 / w, 1 / h] });
    }

    /* noms des couches, à la demande : posés sur la face la mieux vue, rayons exacts */
    const COUCHES = [['La croûte', '7 km sous la mer, 35 km sous les terres', 0.997, 58], ['Le manteau supérieur', 'roche solide qui flue, jusqu’à 660 km', 0.945, 76], ['Le manteau inférieur', 'plus raide, jusqu’à 2 891 km', 0.76, 98], ['Le noyau liquide', 'fer fondu ; représenté, pas calculé', 0.40, 122], ['La graine', 'fer solide, 1 221 km de rayon', 0.12, 90]];
    let noms = null; const PASTILLE = 'width:22px;height:22px;border-radius:50%;background:rgba(18,10,6,.78);border:1.5px solid #ffe9c9;color:#fff6e6;font:700 13px/22px var(--v-sans,system-ui,sans-serif);text-align:center;box-sizing:content-box;';
    function etiqueter(oui) { // un numéro sur la planète, la liste à côté : rien ne se chevauche
      if (!oui) { if (noms) noms.remove(); noms = null; return; } if (noms) return;
      noms = document.createElement('div'); noms.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2';
      COUCHES.forEach((c, i) => { const e = document.createElement('i'); e.style.cssText = 'position:absolute;left:-12px;top:-12px;font-style:normal;will-change:transform;' + PASTILLE; e.textContent = i + 1; noms.appendChild(e); });
      const l = document.createElement('div'); l.style.cssText = 'position:absolute;display:grid;gap:7px;color:#fff6e6;font:400 14px/1.25 var(--v-sans,system-ui,sans-serif);text-shadow:0 1px 6px #000'; l.innerHTML = COUCHES.map(([n, t], i) => '<div style="display:flex;gap:10px;align-items:center"><span style="flex:none;' + PASTILLE + '">' + (i + 1) + '</span><span><b style="font:700 15px/1.2 var(--v-serif,Georgia,serif)">' + n + '</b><br>' + t + '</span></div>').join(''); noms.appendChild(l); hote.appendChild(noms);
    }
    function placerNoms(c) {
      if (!noms) return; const W = css[0], H = css[1], mg = ctx.marges ? ctx.marges() : { haut: 0, bas: 64 }, phi = R.ouverture * Math.PI / 180, oc = versObjet(c.oeil), cote = [-1, 1].map((i) => N.mat.vec.scal(oc, [-i * Math.cos(phi), 0, i * Math.sin(phi)])), i = cote[1] > cote[0] ? 1 : -1, m = c.vp;
      COUCHES.forEach((L, k) => { const al = L[3] * Math.PI / 180, r = L[2], ro = Math.sin(al) * r, q = [Math.sin(i * phi) * ro, Math.cos(al) * r, Math.cos(phi) * ro], v = [R3[0] * q[0] + R3[1] * q[1] + R3[2] * q[2], R3[3] * q[0] + R3[4] * q[1] + R3[5] * q[2], q[2]], w = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15], x = ((m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12]) / w * .5 + .5) * W, y = (.5 - (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]) / w * .5) * H, e = noms.children[k]; e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; e.style.visibility = R.ouverture < 12 ? 'hidden' : 'visible'; });
      const l = noms.lastChild; l.style.left = Math.max(16, W * 0.03) + 'px'; l.style.bottom = (W < H ? mg.bas + 14 : Math.max(mg.bas + 14, H * 0.5 - 110)) + 'px'; { const rp = 0.5 * H / (Math.tan(cam.fov / 2) * Math.sqrt(Math.max(0.01, cam.dist * cam.dist - 1))), g = Math.max(16, W * 0.03); l.style.maxWidth = (W < H ? W - 32 : Math.max(170, W * 0.5 - rp - g - 18)) + 'px'; }   // en paysage, la liste s'arrête avant le bord du globe
    }

    /* gestes : un doigt tourne la planète ; sur la roche ouverte, l'outil chaud ou froid agit sous le doigt */
    let outil = 'regard'; const doigts = new Map(); let ecart = 0;
    function viser(px, py) { // point de la coupe sous le doigt → [angle, rayon en épaisseurs de manteau]
      const r = hote.getBoundingClientRect(), x = (px - r.left) / r.width * 2 - 1, y = 1 - (py - r.top) / r.height * 2, c = cadrer(taille.w, taille.h), V = N.mat.vec; const d = versObjet(V.unit([0, 1, 2].map((i) => c.avant[i] + c.droite[i] * x * c.tan[0] + c.haut[i] * (y - c.decale) * c.tan[1]))), p = versObjet(c.oeil), phi = R.ouverture * Math.PI / 180; let best = null, tm = 1e9;
      for (const i of [-1, 1]) { const f = i * phi, u = [Math.sin(f), 0, Math.cos(f)], n = [-i * Math.cos(f), 0, i * Math.sin(f)], dn = V.scal(d, n); if (dn >= 0) continue; const t = -V.scal(p, n) / dn, q = p.map((v, k) => v + d[k] * t), ro = V.scal(q, u), l = Math.hypot(q[0], q[1], q[2]); if (ro >= 0 && l < 1 && l > RC && t < tm) { tm = t; const al = Math.atan2(ro, q[1]); best = [i > 0 ? al : 2 * Math.PI - al, l * 6371 / 2891]; } }
      return best;
    }
    const bas = (e) => { doigts.set(e.pointerId, [e.clientX, e.clientY]); try { hote.setPointerCapture(e.pointerId); } catch (_) {} if (doigts.size === 2) { demande = null; const q = [...doigts.values()]; ecart = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); return; } if (outil !== 'regard') { const v = viser(e.clientX, e.clientY); if (v) { ctx.emettre('geste'); demande = [v[0], v[1], outil === 'chaud' ? 0.10 : -0.10]; } } };
    const bouge = (e) => { const p = doigts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (doigts.size === 2) { const q = [...doigts.values()], n = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (ecart > 10 && n > 10) zoom = borne(zoom * n / ecart, 0.5, 4); ecart = n; return; } if (demande) { const v = viser(e.clientX, e.clientY); if (v) { demande[0] = v[0]; demande[1] = v[1]; } return; } but = null; R.derive = false; cam.azimut -= dx * 0.005; cam.elev = borne(cam.elev + dy * 0.004, -1.2, 1.2); };
    const fin = (e) => { if (doigts.delete(e.pointerId) && demande) { demande = null; ctx.emettre('action'); } };
    const roue = (e) => { e.preventDefault(); zoom = borne(zoom * Math.exp(-e.deltaY * 0.001), 0.5, 4); };
    hote.style.touchAction = 'none'; hote.addEventListener('pointerdown', bas); hote.addEventListener('pointermove', bouge); hote.addEventListener('pointerup', fin); hote.addEventListener('pointercancel', fin); hote.addEventListener('wheel', roue, { passive: false });

    function depart(id, sansVue) {
      const d = DEPARTS.find((x) => x.id === id); if (!d) return; const memes = JSON.stringify(M.loi) === JSON.stringify(d.loi); Object.assign(M.loi, d.loi); M.preparer(); gen = null; pret = false; demande = null; R.depart = id; R.derive = id !== 'plat';
      if (d.neuf != null) { M.neuf(5, d.neuf); } else if (IL.departsB && IL.departsB.manteau && !(memes && M.pas > 0)) poserT(IL.departsB.manteau);
      M.vitesses(); if (!sansVue) but = Object.assign({}, d.vue); else { R.ouverture = d.vue.ouverture; cam.azimut = d.vue.azimut; cam.elev = d.vue.elev; zoom = d.vue.zoom; }
      if (C && !C.perdu && tx) { envoyer(true); marbrer(true); aPlier = 70; frac = 1; } ctx.emettre('neuf'); ctx.emettre('reglages');
    }
    function poserT(e) { const u = N.decoder(e.T), m = e.nt, l = e.nr; for (let i = 0; i < M.nr; i++) for (let j = 0; j < M.nt; j++) { const x = (M.r[i] - M.RI) * (l - 1), y = j * m / M.nt, a = Math.min(l - 2, x | 0), f = x - a, b = y | 0, g = y - b, b1 = (b + 1) % m; M.T[i * M.nt + j] = ((u[a * m + b] * (1 - g) + u[a * m + b1] * g) * (1 - f) + (u[(a + 1) * m + b] * (1 - g) + u[(a + 1) * m + b1] * g) * f) / 255 * 1.05; } for (let j = 0; j < M.nt; j++) { M.T[j] = 1; M.T[(M.nr - 1) * M.nt + j] = 0; } M.temps = e.temps || 0; M.pas = 1; }

    depart('ouverture', true); monter();

    const inst = {
      taille(l, h, dpr) { css = [l, h]; taille = toile.tailler(l, h, dpr, ctx.qualite.echelle); if (!C.perdu) tampons(taille.w, taille.h); },
      image(t, dt) {
        if (dort || !C || C.perdu) return; temps += enPause ? 0 : dt; tampons(taille.w, taille.h);
        if (but) { const a = 1 - Math.exp(-dt * 2.4); cam.azimut += (but.azimut - cam.azimut) * a; cam.elev += (but.elev - cam.elev) * a; zoom += (but.zoom - zoom) * a; R.ouverture += (but.ouverture - R.ouverture) * a; if (Math.abs(but.ouverture - R.ouverture) + Math.abs(but.azimut - cam.azimut) * 50 + Math.abs(but.elev - cam.elev) * 50 < 0.05) { R.ouverture = but.ouverture; but = null; } }
        else if (R.derive && !enPause && !ctx.reduit) cam.azimut = cam.azimut + (0.34 + 0.16 * Math.sin(temps * 0.05) - cam.azimut) * (1 - Math.exp(-dt * 0.4));
        for (let i = 0; i < 10 && aPlier > 0; i++, aPlier--) marbrer(false);
        if (!enPause) nuager(dt); calculer(dt); dessiner(taille.w, taille.h, null); placerNoms(cadrer(taille.w, taille.h));
        if (ctx.son.ambiance) ctx.son.ambiance('profond', enPause ? 0.12 : 0.38);
      },
      pause(o) { enPause = !!o; }, enPause: () => enPause,
      regler(cle, v) { if (cle === 'ouverture') { R.ouverture = v; but = null; } else if (cle === 'vigueur') { M.loi.Ra = Math.pow(10, v); gen = null; pret = false; } else if (cle in M.loi) { M.loi[cle] = v; if (cle !== 'Q') { M.preparer(); gen = null; pret = false; } } else if (cle in R) R[cle] = v; },
      reglages() { const c = (cle, nom, min, max, pas, valeur, groupe, unite) => ({ cle, nom, type: 'curseur', min, max, pas, valeur, groupe, unite }); return [c('ouverture', 'Ouverture', 0, 90, 1, R.ouverture, 'principal', '°'), c('vigueur', 'Vigueur de la convection', 4.5, 7.3, 0.1, Math.log10(M.loi.Ra), 'principal'), c('vitesse', 'Vitesse des âges', 0, 12, 1, R.vitesse, 'principal'), c('Q', 'Chaleur propre de la roche', 0, 30, 1, M.loi.Q, 'avance'), c('bas', 'Raideur du manteau profond', 1, 30, 1, M.loi.bas, 'avance'), c('litho', 'Raideur de la surface', 1, 60, 1, M.loi.litho, 'avance'), { cle: 'derive', nom: 'La planète tourne doucement', type: 'bascule', valeur: R.derive, groupe: 'vue' }]; },
      prereglages: () => DEPARTS.map((d) => ({ id: d.id, nom: d.nom, phrase: d.phrase })), appliquer: (id) => depart(id),
      outils: () => [['regard', 'Tourner', '<circle cx="12" cy="12" r="7.500"/><path d="M4.500 12c3 2.600 12 2.600 15 0M12 4.500c-3 3-3 12 0 15"/>'], ['chaud', 'Réchauffer', '<path d="M12 20V5M7 10l5-5 5 5"/>'], ['froid', 'Refroidir', '<path d="M12 4v15M7 14l5 5 5-5"/>'], ['noms', 'Couches', '<path d="M5 7h14M5 12h14M5 17h9"/>']].map(([id, nom, d]) => ({ id, nom, actif: id === 'noms' ? !!noms : outil === id, icone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">' + d + '</svg>' })),
      outil(id) { if (id === 'noms') { etiqueter(!noms); ctx.emettre('reglages'); } else outil = id; },
      legende: () => { const v = M.dt * IL.manteau.AN / 1e6 * R.vitesse; return (enPause || !R.vitesse ? 'Roche solide qui flue lentement' : 'Une seconde : environ ' + Math.round(v) + ' millions d’années') + '. Manteau calculé, noyau représenté'; },
      etat: () => ({ v: 1, banc: 'terre', R: Object.assign({}, R), cam: { azimut: cam.azimut, elev: cam.elev, zoom }, nt: M.nt, nr: M.nr, loi: Object.assign({}, M.loi), temps: M.temps, pas: M.pas, T: N.coder(M.T) }),
      restaurer(e) { if (!e) return; if (e.R) Object.assign(R, e.R); if (e.cam) { cam.azimut = e.cam.azimut; cam.elev = e.cam.elev; zoom = e.cam.zoom; } but = null; if (e.loi) { Object.assign(M.loi, e.loi); M.preparer(); } if (e.T && e.nt === M.nt && e.nr === M.nr) M.T.set(N.decoder(e.T)); M.temps = e.temps || 0; M.pas = e.pas || 1; gen = null; pret = false; M.vitesses(); envoyer(true); marbrer(true); aPlier = 70; frac = 1; ctx.emettre('neuf'); },
      actif(o) { dort = !o; },
      async photo(l) { const w0 = taille.w, h0 = taille.h, w = Math.min(l || 2048, C.caps.maxTexture), h = Math.round(w * h0 / w0), c0 = document.createElement('canvas'); c0.width = w; c0.height = h; tampons(w, h); const s = C.cible(w, h, { format: 'rgba8' }); dessiner(w, h, s); const d = C.lire(s), im = new ImageData(w, h); for (let y = 0; y < h; y++) im.data.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; c0.getContext('2d').putImageData(im, 0, 0); C.liberer(s); tampons(w0, h0); return c0; },
      detruire() { hote.removeEventListener('pointerdown', bas); hote.removeEventListener('pointermove', bouge); hote.removeEventListener('pointerup', fin); hote.removeEventListener('pointercancel', fin); hote.removeEventListener('wheel', roue); if (C) { C.toutLiberer(); const x = gl.getExtension('WEBGL_lose_context'); C.perdu = true; if (C.garde && C.garde.detruire) C.garde.detruire(); x && x.loseContext(); } etiqueter(false); canvas.remove(); C = null; },
      /* essais : n pas complets d'un coup */
      avancer(n) { gen = null; for (let i = 0; i < n; i++) { M.pasEntier(1, 1.5); envoyer(false); marbrer(false); dtM = M.dt; } frac = 0; pret = false; }, get manteau() { return M; }, get zoom() { return zoom; }, get camera() { return cam; }, regard(v) { but = null; R.derive = false; if (v.ouverture != null) R.ouverture = v.ouverture; if (v.azimut != null) cam.azimut = v.azimut; if (v.elev != null) cam.elev = v.elev; if (v.zoom) zoom = v.zoom; }, get gl() { return C; },
    };
    return inst;
  }
  IL.bancs.terre = { id: 'terre', nom: 'La Terre ouverte', phrase: 'Sous nos pieds, la roche solide flue, des millions d’années durant.', creer, contexte: { depth: false }, programmes: () => [...sources().map((x) => x[1]), ...N.tirages()] };
})(window.IL);

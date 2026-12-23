/* Le Cristal · le décor commun (lumières de la cabane) et la cuve de verre (CR.cuveDecor, CR.cuveRendu).
   La cuve est vue d'en haut, un peu de biais : bord de verre épais, eau immobile, fond d'ardoise, rebord de chêne.
   La glace est à la surface : son relief vient de la croissance (épaisseur étalée, arêtes là où la matière est la plus
   ancienne), elle réfracte le fond, renvoie la fenêtre et la lampe rasante, porte son ombre et ses caustiques au fond. */
(function (CR) {
  'use strict';

  const H = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

  /* ── lumières de la cabane, partagées par la cuve et la chaufferette ── */
  const ENV = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vbruit(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), u.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), u.x), u.y); }
float rampe(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
// la pièce vue depuis un point du rebord : fenêtre d'aube à croisillons, poêle, poutres sombres
vec3 envCabane(vec3 d, float flou){
  vec3 c = mix(vec3(.050, .030, .018), vec3(.016, .017, .026), rampe(-.1, .8, d.z));
  c *= .8 + .4 * vbruit(d.xy * 5. + d.z * 3.);
  const vec3 W = vec3(-.2070, .4550, .8660);
  vec3 U = normalize(cross(W, vec3(0., 0., 1.))), V = cross(U, W);
  float dw = dot(d, W);
  if (dw > .25){
    vec2 q = vec2(dot(d, U), dot(d, V)) / dw;
    float f = .006 + flou;
    float dedans = rampe(.46 + f, .46 - f, abs(q.x)) * rampe(.34 + f, .34 - f, abs(q.y));
    if (dedans > 0.){
      float yy = clamp(q.y / .34 * .5 + .5, 0., 1.);
      vec3 ciel = mix(vec3(1.5, .86, .72), vec3(.52, .72, 1.15), rampe(.08, .62, yy));
      float arbres = .16 + .2 * vbruit(vec2(q.x * 17., 1.)) + .08 * vbruit(vec2(q.x * 61., 7.));
      ciel = mix(ciel, vec3(.05, .075, .12), rampe(f + .01, -f, yy - arbres));
      float crois = rampe(.012 + f, .012, abs(q.x)) + rampe(.012 + f, .012, abs(q.y - .04));
      ciel *= 1. - clamp(crois, 0., 1.) * .93;
      c = mix(c, ciel * 2.1, dedans);
    }
    c += vec3(.05, .07, .11) * rampe(.8, 0., length(q));
  }
  float s = max(dot(d, normalize(vec3(.86, -.28, .42))), 0.);
  c += vec3(1.9, .72, .22) * pow(s, 22.) + vec3(.16, .06, .018) * pow(s, 3.);
  return c;
}
vec3 tonCabane(vec3 c){ c = max(c, 0.); c = c * (2.3 * c + .06) / (c * (2.2 * c + .6) + .16); return pow(clamp(c, 0., 1.), vec3(1. / 2.15)); }
float grain01(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;

  /* ── du champ au relief ── */
  const FS_CHAMP = H + `
uniform sampler2D uS; out vec4 o;
void main(){
  vec4 s = texelFetch(uS, ivec2(gl_FragCoord.xy), 0);
  float k = smoothstep(.15, .85, s.r);
  float n = s.a < 0. ? 0. : s.a;
  o = vec4(k, n * k, k, s.g);
}`;
  const FS_FLOU = H + `
uniform sampler2D uS; uniform ivec2 uDir; uniform int uPas; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy) * uPas + (uPas > 1 ? ivec2(1) : ivec2(0)), m = textureSize(uS, 0) - 1;
  const float W[5] = float[5](.204, .180, .124, .066, .028);
  vec4 a = texelFetch(uS, clamp(p, ivec2(0), m), 0) * W[0];
  for (int i = 1; i < 5; i++)
    a += (texelFetch(uS, clamp(p + uDir * i, ivec2(0), m), 0) + texelFetch(uS, clamp(p - uDir * i, ivec2(0), m), 0)) * W[i];
  o = a;
}`;
  const FS_RELIEF = H + `
uniform sampler2D uS, uF1, uF2; out vec4 o;
vec4 bil(sampler2D s, vec2 uv){
  vec2 sz = vec2(textureSize(s, 0)), f = uv * sz - .5, i = floor(f), t = f - i; ivec2 b = ivec2(i), m = ivec2(sz) - 1;
  return mix(mix(texelFetch(s, clamp(b, ivec2(0), m), 0), texelFetch(s, clamp(b + ivec2(1,0), ivec2(0), m), 0), t.x),
             mix(texelFetch(s, clamp(b + ivec2(0,1), ivec2(0), m), 0), texelFetch(s, clamp(b + ivec2(1,1), ivec2(0), m), 0), t.x), t.y);
}
float rampeR(float x){ return smoothstep(.35, .9, x); }
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 uv = gl_FragCoord.xy / vec2(textureSize(uS, 0));
  vec4 s = texelFetch(uS, p, 0), f1 = texelFetch(uF1, p, 0), f2 = bil(uF2, uv);
  float k = smoothstep(.15, .85, s.r);
  float b1 = f1.g / max(f1.b, 1e-4), b2 = f2.g / max(f2.b, 1e-4);
  // arête : ici la matière est plus ancienne que tout autour, le bras est passé d'abord par là
  float arete = clamp((b2 - b1) / 130., 0., 1.) * rampeR(f1.r);
  float stries = sin(b1 * .085) * .5 + .5;
  float h = k * (.10 + .30 * f1.r + .38 * f2.r + .72 * arete * f1.r + .05 * stries * (1. - arete));
  o = vec4(h, s.r, arete, f2.r);
}`;

  /* ── la cuve ── */
  const FS_CUVE = H + `
uniform sampler2D uR, uS, uBois, uArdoise;
uniform vec2 uRes, uCentre; uniform float uFoc, uT, uTherm, uAvecBois, uAvecArdoise, uMat;
uniform vec3 uOeil, uDroite, uHaut, uAvant, uLampe;
uniform vec2 uDemi;          // demi-côtés intérieurs (monde)
uniform mat2 uM;             // monde → coordonnées de grille (− ½)
uniform vec4 uGerme, uSonde; // x, y (monde), angle, présence
uniform float uBain;
out vec4 o;
` + ENV + `
const float PAROI = .085, COIN = .15, ZBORD = .15, ZFOND = -.46, ZSOL = -.54;
float sdB(vec2 p, vec2 d, float r){ vec2 q = abs(p) - d + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec2 gradB(vec2 p, vec2 d, float r){ vec2 e = vec2(.002, 0.); return normalize(vec2(sdB(p + e.xy, d, r) - sdB(p - e.xy, d, r), sdB(p + e.yx, d, r) - sdB(p - e.yx, d, r)) + 1e-6); }
// lecture bicubique en quatre appuis (bords lisses à toute échelle)
vec4 bic(sampler2D t, vec2 uv){
  vec2 sz = vec2(textureSize(t, 0)), x = uv * sz - .5, i = floor(x), f = x - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - 3. * f + 3. * f2 - f3) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / sz, h1 = (i + 1.5 + w3 / g1) / sz;
  return g0.y * (g0.x * texture(t, vec2(h0.x, h0.y)) + g1.x * texture(t, vec2(h1.x, h0.y)))
       + g1.y * (g0.x * texture(t, vec2(h0.x, h1.y)) + g1.x * texture(t, vec2(h1.x, h1.y)));
}
vec4 bilS(vec2 uv){
  vec2 sz = vec2(textureSize(uS, 0)), f = uv * sz - .5, i = floor(f), t = f - i; ivec2 b = ivec2(i), m = ivec2(sz) - 1;
  return mix(mix(texelFetch(uS, clamp(b, ivec2(0), m), 0), texelFetch(uS, clamp(b + ivec2(1,0), ivec2(0), m), 0), t.x),
             mix(texelFetch(uS, clamp(b + ivec2(0,1), ivec2(0), m), 0), texelFetch(uS, clamp(b + ivec2(1,1), ivec2(0), m), 0), t.x), t.y);
}
vec2 guv(vec2 p){ return uM * p + .5; }
float dansGrille(vec2 p){ return step(sdB(p, uDemi, COIN), 0.); }

vec3 bois(vec2 p){
  if (uAvecBois > .5){ vec3 c = texture(uBois, p * vec2(.30, .30) + vec2(.13, .41)).rgb; return pow(c, vec3(2.2)) * .85; }
  float v = vbruit(vec2(p.x * 1.6, p.y * 22.)) * .6 + vbruit(vec2(p.x * 7., p.y * 90.)) * .4;
  return mix(vec3(.11, .052, .018), vec3(.30, .155, .06), v);
}
vec3 ardoise(vec2 p){
  if (uAvecArdoise > .5){ vec3 c = texture(uArdoise, p * .42 + .2).rgb; return pow(c, vec3(2.2)) * .9; }
  return vec3(.022, .026, .031) * (.7 + .6 * vbruit(p * 26.) * vbruit(p * 5.));
}
// lumière reçue par ce qui est posé à plat : aube froide par le haut, poêle chaud par la droite
vec3 eclairage(vec2 p){
  float f = rampe(2.8, -1.4, length(p - vec2(-.9, 1.5)));
  float w = rampe(2.9, 0., length(p - vec2(1.7, -.9)));
  return vec3(.62, .76, 1.0) * (.42 + .85 * f) + vec3(1.0, .50, .18) * (1.05 * w * w);
}

// le dehors : rebord de chêne, ombre de la cuve et filet de lumière que le verre concentre
vec3 rebord(vec2 p){
  vec2 ext = uDemi + PAROI; float r = COIN + PAROI;
  vec3 c = bois(p) * eclairage(p);
  float ombre = rampe(.34, -.05, sdB(p - vec2(.11, -.15), ext, r));
  c *= 1. - .66 * ombre;
  c *= .45 + .55 * rampe(.0, .16, sdB(p, ext, r));
  float cc = sdB(p - vec2(.085, -.115), ext, r);
  c += bois(p) * vec3(1.3, 1.5, 1.7) * exp(-pow((cc + .035) / .024, 2.)) * step(0., sdB(p, ext, r)) * (.8 + .4 * vbruit(p * 9.));
  return c;
}

// le fond de la cuve, avec l'ombre et les caustiques de la glace qui flotte au-dessus
vec3 fond(vec2 p, float prof){
  vec3 c = ardoise(p) * eclairage(p) * 1.25;
  vec2 q = p + vec2(-.13, .21) * (prof / .46);   // vers la fenêtre
  if (dansGrille(q) > .5){
    vec2 uv = guv(q);
    vec2 e = 2.6 / vec2(textureSize(uR, 0));
    vec4 m = texture(uR, uv);
    float l = texture(uR, uv - vec2(e.x, 0.)).r, r_ = texture(uR, uv + vec2(e.x, 0.)).r, b = texture(uR, uv - vec2(0., e.y)).r, t = texture(uR, uv + vec2(0., e.y)).r;
    float lap = l + r_ + b + t - 4. * m.r;
    float couvert = mix(smoothstep(.1, .9, m.g), smoothstep(.0, .9, m.a), .55);
    c *= 1. - .6 * couvert;
    float caus = clamp(-lap * 1.3, 0., 1.);
    float foyer = clamp(lap * 1.7, 0., 1.) * (1. - couvert);
    c += (ardoise(p) * 1.3 + vec3(.004, .009, .016)) * (caus * .34 + foyer * .9) * eclairage(p);
  }
  float bord = sdB(p, uDemi, COIN);
  c *= .5 + .5 * rampe(.0, -.14, bord);
  c += vec3(.03, .075, .075) * exp(-pow((bord + .012) / .012, 2.));
  return c;
}

// sous la surface : le fond, ou la paroi qui renvoie tout comme un miroir
vec3 sousEau(vec3 p, vec3 d){
  float t = (ZFOND - p.z) / min(d.z, -.05);
  vec3 f = p + d * t;
  float miroir = 0.;
  vec2 a = uDemi;
  if (abs(f.x) > a.x){ f.x = sign(f.x) * (2. * a.x - abs(f.x)); miroir = 1.; }
  if (abs(f.y) > a.y){ f.y = sign(f.y) * (2. * a.y - abs(f.y)); miroir = 1.; }
  vec3 c = fond(f.xy, p.z - ZFOND);
  c *= mix(vec3(1.), vec3(.66, .9, .88), miroir);
  c += vec3(.012, .03, .036) * miroir;
  return c * vec3(.86, .97, 1.03) + vec3(.0015, .0045, .009);
}

vec3 chaleur(float x){
  x = clamp(x, 0., 1.);
  const vec3 k[6] = vec3[6](vec3(.008,.012,.07), vec3(.05,.07,.36), vec3(.33,.06,.45), vec3(.78,.14,.22), vec3(1.,.50,.04), vec3(1.,.93,.55));
  float t = x * 5.; int i = int(min(t, 4.)); return mix(k[i], k[i + 1], t - float(i));
}

// la surface de l'eau et la glace
vec3 surface(vec3 P, vec3 rd){
  vec2 p = P.xy;
  vec2 uv = guv(p);
  vec3 V = -rd;
  // eau immobile : une respiration à peine visible
  vec2 rid = vec2(cos(p.x * 3.1 + p.y * 1.7 + uT * .55) + .6 * cos(p.y * 5.3 - uT * .41), cos(p.y * 2.4 - p.x * 1.3 + uT * .47)) * .0035;
  // ménisque : l'eau remonte contre le verre
  float db = sdB(p, uDemi, COIN);
  rid -= gradB(p, uDemi, COIN) * .55 * exp(db / .018);
  vec2 cel = 1. / vec2(textureSize(uR, 0));
  vec4 m = bic(uR, uv);
  float w = clamp(fwidth(m.g) * .8, .03, .3);
  float couv = smoothstep(.5 - w - .06, .5 + w + .06, m.g);
  float l = bic(uR, uv - vec2(cel.x, 0.)).r, r_ = bic(uR, uv + vec2(cel.x, 0.)).r, b = bic(uR, uv - vec2(0., cel.y)).r, t = bic(uR, uv + vec2(0., cel.y)).r;
  vec2 guvh = vec2(r_ - l, t - b) * .5 / cel;       // dh / duv
  vec2 gm = transpose(uM) * guvh;                   // dh / dmonde
  // grain fin de la glace, attaché à la matière
  vec2 gc = uv * vec2(textureSize(uR, 0));
  vec2 mg = vec2(vbruit(gc * .55) - vbruit(gc * .55 + vec2(7.3, 1.1)), vbruit(gc * .55 + vec2(3.1, 9.2)) - vbruit(gc * .55 + vec2(11.5, 4.7)));
  vec3 Ne = normalize(vec3(-rid * .6 - gm * .038 + mg * .022, 1.));
  vec3 Nw = normalize(vec3(-rid, 1.));

  // eau libre
  vec3 eau = sousEau(P, refract(rd, Nw, .752));
  float Fw = .02 + .98 * pow(1. - max(dot(Nw, V), 0.), 5.);
  eau = eau * (1. - Fw) + envCabane(reflect(rd, Nw), .045) * Fw * 2.0;
  // liseré d'eau qui enfle contre un cristal (la glace mouillée accroche la lumière)
  float pres = m.a * (1. - couv);
  eau += vec3(.05, .09, .13) * pres * pres * 1.4;

  if (couv <= 0.001) return eau;

  float h = m.r;
  vec3 pr = vec3(p - gm * .012 * clamp(h, 0., 1.5), 0.);
  vec3 trans = sousEau(pr, refract(rd, Ne, .76)) * vec3(.84, .95, 1.);
  float aret = m.b;
  // glace : transparente, un peu laiteuse dans sa masse et le long des arêtes
  vec3 lum = eclairage(p);
  float lait = .09 + .16 * clamp(h - .3, 0., 1.) + .24 * aret;
  vec3 teinte = mix(vec3(.11, .22, .37), vec3(.50, .70, .93), clamp(h * .65 + aret * .3, 0., 1.));
  if (uMat > .5) teinte = mix(vec3(.16, .17, .19), vec3(.62, .63, .62), clamp(h * .65 + aret * .3, 0., 1.));
  vec3 gl = mix(trans, teinte * lum * .55, clamp(lait, 0., .75));
  // veines et poussières d'air prises dans la glace
  float voile = vbruit(gc * .16) * vbruit(gc * .37 + 4.);
  gl += vec3(.10, .15, .21) * voile * voile * (.4 + h) * .9;
  vec2 cb = floor(gc / 3.2); float hb = h21(cb);
  if (hb > .978 && h > .5){ float db2 = length(fract(gc / 3.2) - .5 - (vec2(h21(cb + 3.), h21(cb + 5.)) - .5) * .5); gl += vec3(.35, .48, .6) * rampe(.09, .03, abs(db2 - .16)) * .55; }
  // lampe rasante : les pentes tournées vers elle s'allument, les autres s'assombrissent
  vec3 L = uLampe;
  float pente = 1. - Ne.z;
  float vers = dot(normalize(Ne.xy + 1e-5), normalize(L.xy));
  float arc = rampe(.05, .55, pente);
  gl *= 1. - .55 * arc * clamp(-vers, 0., 1.);
  gl += vec3(.42, .66, .98) * arc * (.14 + .86 * pow(clamp(vers, 0., 1.), 2.)) * .62;
  gl += vec3(1.0, .52, .2) * arc * clamp(dot(normalize(Ne.xy + 1e-5), vec2(.92, -.39)), 0., 1.) * .22 * rampe(2.6, .2, length(p - vec2(1.5, -1.)));
  float NdV = max(dot(Ne, V), 0.);
  float F = .02 + .98 * pow(1. - NdV, 5.);
  gl += envCabane(reflect(rd, Ne), .16) * (F * 2.4 + .018);
  vec3 Hh = normalize(L + V);
  float nh = max(dot(Ne, Hh), 0.);
  gl += vec3(.75, .86, 1.) * (pow(nh, 46.) * .55 + pow(nh, 300.) * 2.4) * (.25 + .75 * rampe(.02, .2, pente));
  // la tranche : un fil clair d'un côté, une ombre de l'autre, au bord exact de la glace
  float fil = rampe(.34, .5, m.g) * rampe(.86, .55, m.g);
  gl += vec3(.30, .46, .66) * fil * (.35 + .65 * clamp(vers, 0., 1.));
  return mix(eau, gl, couv);
}

vec3 thermique(vec2 p){
  vec2 uv = guv(p);
  vec4 s = bilS(uv);
  float x = (s.g - uBain) / (1.06 - uBain);
  vec3 c = chaleur(x);
  float d = abs(fract(x * 7.) - .5) / max(fwidth(x * 7.), 1e-4);
  c = mix(c, c * 1.6 + .03, rampe(1.2, 0., d) * .5 * step(.04, x) * step(.01, fwidth(x * 7.) + .009));
  vec4 m = bic(uR, uv);
  float w = max(fwidth(m.g), .02);
  float trait = rampe(w * 1.8, w * .4, abs(m.g - .5));
  c = mix(c, vec3(.92, .96, 1.), trait * .9);
  c *= 1. + .12 * smoothstep(.4, .6, m.g);
  return c * c * .82;
}

vec3 verre(vec2 p, vec3 rd){
  float d = sdB(p, uDemi, COIN);
  float s = clamp(d / PAROI, 0., 1.);
  vec2 g = gradB(p, uDemi, COIN);
  float courbe = (s - .5) * 2.;
  vec3 N = normalize(vec3(g * sign(courbe) * pow(abs(courbe), 3.) * 2.2, 1.));
  vec3 V = -rd;
  // à travers le bord : le chêne et le fond, déplacés et verdis
  vec2 q = p - g * courbe * .09;
  vec3 dessous = mix(sousEau(vec3(clamp(q, -uDemi + .02, uDemi - .02), 0.), rd), rebord(q + g * .16) * .9, rampe(.3, .75, s));
  vec3 c = dessous * vec3(.56, .80, .74) * .9;
  float F = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
  c += envCabane(reflect(rd, N), .01) * (F * 2.6 + .05);
  // réflexions totales dans l'épaisseur : deux fils sombres et un fil vert d'eau
  c *= 1. - .6 * exp(-pow((s - .2) / .06, 2.)) - .45 * exp(-pow((s - .86) / .05, 2.));
  float vivant = .55 + .45 * clamp(dot(g, normalize(vec2(-.5, .87))) * .5 + .5, 0., 1.);
  c += vec3(.16, .38, .33) * exp(-pow((s - .34) / .05, 2.)) * vivant * .7;
  c += vec3(.55, .72, .85) * exp(-pow((s - .05) / .028, 2.)) * pow(clamp(dot(-g, normalize(vec2(.35, -.94))) * .5 + .5, 0., 1.), 3.) * 1.3;
  c += vec3(.8, .9, 1.) * exp(-pow((s - .95) / .03, 2.)) * pow(clamp(dot(g, normalize(vec2(-.5, .87))) * .5 + .5, 0., 1.), 4.) * 1.2;
  c += vec3(1.0, .55, .22) * exp(-pow((s - .9) / .05, 2.)) * pow(clamp(dot(g, normalize(vec2(.9, -.3))) * .5 + .5, 0., 1.), 6.) * .7;
  return c;
}

float etoile(vec2 q, float a, float n){
  float r = length(q), th = atan(q.y, q.x) - a;
  float pas = 6.28318 / n;
  th = mod(th + pas * .5, pas) - pas * .5;
  return rampe(.006, .002, abs(r * sin(th))) * step(r, .075) * step(0., cos(th));
}

vec3 pixel(vec2 frag){
  vec2 e = (frag - uCentre) / uFoc;
  vec3 rd = normalize(uAvant + uDroite * e.x + uHaut * e.y);
  vec3 ro = uOeil;
  vec3 pb = ro + rd * ((ZBORD - ro.z) / rd.z);
  float di = sdB(pb.xy, uDemi, COIN), de = sdB(pb.xy, uDemi + PAROI, COIN + PAROI);
  float px = fwidth(di) + 1e-4;
  vec3 ps = ro + rd * ((ZSOL - ro.z) / rd.z);
  vec3 dehors = vec3(0.);
  if (de > -px){
    if (sdB(ps.xy, uDemi + PAROI, COIN + PAROI) < 0.){
      // flanc extérieur de la cuve, vu de biais
      float z = clamp(de / max(de - sdB(ps.xy, uDemi + PAROI, COIN + PAROI), 1e-4), 0., 1.);
      vec3 base = rebord(ps.xy);
      vec3 g = vec3(gradB(pb.xy, uDemi + PAROI, COIN + PAROI), .12);
      dehors = bois(ps.xy) * eclairage(ps.xy) * vec3(.34, .52, .47) + envCabane(reflect(rd, normalize(g)), .03) * .35;
      dehors += vec3(.10, .26, .22) * exp(-pow((z - .82) / .09, 2.)) + vec3(.5, .66, .78) * exp(-pow((z - .06) / .035, 2.)) * .6;
    } else dehors = rebord(ps.xy);
  }
  if (de > px) return dehors;
  vec3 c;
  if (di > -px){
    c = verre(pb.xy, rd);
    c = mix(c, dehors, rampe(-px, px, de));
  }
  if (di < px){
    vec3 pe = ro + rd * (-ro.z / rd.z);
    float dw = sdB(pe.xy, uDemi, COIN);
    vec3 dedans;
    if (dw > 0.){
      // la paroi intérieure au-dessus de l'eau
      float z = clamp(di / min(di - dw, -1e-4), 0., 1.);
      vec2 g = gradB(pe.xy, uDemi, COIN);
      dedans = rebord(pe.xy + g * .1) * vec3(.34, .50, .46) + envCabane(reflect(rd, normalize(vec3(-g, .1))), .02) * .12;
      dedans += vec3(.55, .74, .88) * exp(-pow((z - .93) / .08, 2.)) * (.25 + .6 * clamp(dot(-g, vec2(.4, -.9)), 0., 1.));
      dedans += vec3(.05, .14, .13) * (1. - z);
    } else {
      dedans = uTherm < .999 ? surface(pe, rd) : vec3(0.);
      if (uTherm > .001) dedans = mix(dedans, thermique(pe.xy), uTherm);
      dedans += vec3(.45, .62, .74) * exp(-pow((dw + .006) / .005, 2.)) * .35;
      // poussières en suspension, prises dans la lumière
      vec2 mp = pe.xy * 7. + vec2(uT * .035, -uT * .021);
      vec2 cm = floor(mp); float hm = h21(cm);
      if (hm > .9){ vec2 cd = vec2(h21(cm + 2.), h21(cm + 9.)) * .6 + .2 + .1 * vec2(sin(uT * .23 + hm * 40.), cos(uT * .19 + hm * 23.)); float r = length(fract(mp) - cd); dedans += vec3(.35, .48, .62) * exp(-r * r * 900.) * (.5 + .5 * sin(uT * .7 + hm * 60.)) * (1. - uTherm) * .4; }
      if (uGerme.w > 0.){
        vec2 q = pe.xy - uGerme.xy;
        float s = etoile(q, uGerme.z, uMat > .5 ? 4. : 6.) + rampe(.006, .002, abs(length(q) - .085));
        dedans += vec3(.75, .88, 1.) * s * uGerme.w * .8;
      }
      if (uSonde.w > 0.){
        vec2 q = pe.xy - uSonde.xy; float r = length(q);
        float s = rampe(.008, .003, abs(r - .05)) + etoile(q * .72, uSonde.z, uMat > .5 ? 4. : 6.) * step(.02, r);
        dedans = mix(dedans, vec3(1., .77, .52), clamp(s, 0., 1.) * uSonde.w);
      }
    }
    c = di > -px ? mix(dedans, c, rampe(-px, px, di)) : dedans;
  }
  return c;
}
void main(){
  vec3 c = pixel(gl_FragCoord.xy);
  vec2 v = gl_FragCoord.xy / uRes - .5;
  c *= 1. - .38 * dot(v, v);
  o = vec4(tonCabane(c) + (grain01(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

  CR.cuveDecor = { ENV, H };

  /* la cuve : relief recalculé seulement quand la glace a changé */
  function creer(C, sim, textures) {
    const gl = C.gl, l = sim.l, h = sim.h;
    const pC = C.programme(null, FS_CHAMP, 'cuve-champ'), pF = C.programme(null, FS_FLOU, 'cuve-flou'), pR = C.programme(null, FS_RELIEF, 'cuve-relief'), pV = C.programme(null, FS_CUVE, 'cuve-vue');
    const o32 = { format: 'rgba32f', filtre: 'proche' };
    const champ = C.cible(l, h, o32), f1a = C.cible(l, h, o32), f1 = C.cible(l, h, o32);
    const demiL = Math.ceil(l / 2), demiH = Math.ceil(h / 2);
    const f2a = C.cible(demiL, h, o32), f2 = C.cible(demiL, demiH, o32);
    const f2b = C.cible(demiL, demiH, o32);
    const relief = C.cible(l, h, { format: 'rgba16f', filtre: 'lineaire' });
    const pDemi = C.programme(null, H + `
uniform sampler2D uS; uniform ivec2 uDir; uniform ivec2 uMul; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy) * uMul, m = textureSize(uS, 0) - 1;
  const float W[5] = float[5](.204, .180, .124, .066, .028);
  vec4 a = texelFetch(uS, clamp(p, ivec2(0), m), 0) * W[0];
  for (int i = 1; i < 5; i++) a += (texelFetch(uS, clamp(p + uDir * i, ivec2(0), m), 0) + texelFetch(uS, clamp(p - uDir * i, ivec2(0), m), 0)) * W[i];
  o = a;
}`, 'cuve-demi');

    return {
      relief, programme: pV,
      majRelief() {
        C.passe(pC, champ, { uS: sim.etat });
        C.passe(pF, f1a, { uS: champ, uDir: [1, 0], uPas: 1 });
        C.passe(pF, f1, { uS: f1a, uDir: [0, 1], uPas: 1 });
        C.passe(pDemi, f2a, { uS: f1, uDir: [2, 0], uMul: [2, 1] });
        C.passe(pDemi, f2b, { uS: f2a, uDir: [0, 2], uMul: [1, 2] });
        C.passe(pDemi, f2, { uS: f2b, uDir: [1, 1], uMul: [1, 1] });
        C.passe(pR, relief, { uS: sim.etat, uF1: f1, uF2: f2 });
      },
      dessiner(cible, u) {
        C.passe(pV, cible, Object.assign({ uR: relief, uS: sim.etat, uBois: textures.bois, uArdoise: textures.ardoise, uAvecBois: textures.bois ? 1 : 0, uAvecArdoise: textures.ardoise ? 1 : 0 }, u));
      },
      liberer() { [champ, f1a, f1, f2a, f2, f2b, relief, pC, pF, pR, pV, pDemi].forEach((x) => C.liberer(x)); },
    };
  }

  /* la caméra : au-dessus du rebord, un peu penchée ; la pièce tient entre les marges.
     points : sommets monde à faire tenir ; → uniformes et projection inverse pour les gestes */
  function camera(W, Hp, marges, k, points, inclinaison) {
    const t = inclinaison, D = 8;
    const oeil = [0, -Math.sin(t) * D, Math.cos(t) * D];
    const avant = [0, Math.sin(t), -Math.cos(t)], droite = [1, 0, 0], haut = [0, Math.cos(t), Math.sin(t)];
    const proj = (p) => {
      const d = [p[0] - oeil[0], p[1] - oeil[1], p[2] - oeil[2]];
      const z = d[1] * avant[1] + d[2] * avant[2];
      return [d[0] / z, (d[1] * haut[1] + d[2] * haut[2]) / z];
    };
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of points) { const q = proj(p); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const hautPx = marges.haut * k, basPx = marges.bas * k, m = 6 * k;
    const dispoW = Math.max(32, W - 2 * m), dispoH = Math.max(32, Hp - hautPx - basPx - 2 * m);
    const foc = Math.min(dispoW / (x1 - x0), dispoH / (y1 - y0));
    const centre = [W / 2 - (foc * (x0 + x1)) / 2, basPx + (Hp - hautPx - basPx) / 2 - (foc * (y0 + y1)) / 2];
    return {
      foc, centre, oeil, droite, haut, avant,
      /* px du canvas, origine en HAUT à gauche → point monde sur le plan z */
      viser(px, py, z) {
        const ex = (px - centre[0]) / foc, ey = (Hp - py - centre[1]) / foc;
        const d = [avant[0] + droite[0] * ex + haut[0] * ey, avant[1] + droite[1] * ex + haut[1] * ey, avant[2] + droite[2] * ex + haut[2] * ey];
        const s = (z - oeil[2]) / d[2];
        return [oeil[0] + d[0] * s, oeil[1] + d[1] * s];
      },
      /* monde → px du canvas, origine en haut */
      voir(p) { const q = proj(p); return [centre[0] + q[0] * foc, Hp - (centre[1] + q[1] * foc)]; },
    };
  }

  /* pixels lus (bas en haut) → canevas */
  function enCanevas(px, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255;
    g.putImageData(im, 0, 0);
    return c;
  }

  CR.cuveRendu = { creer, camera, enCanevas };
})(window.CR);

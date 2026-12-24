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
uniform sampler2D uForet; uniform float uAvecForet;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vbruit(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), u.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), u.x), u.y); }
float rampe(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
// la pièce vue depuis un point du rebord : la fenêtre ouvre sur la forêt à l'aube, le poêle à droite, des poutres sombres
vec3 envCabane(vec3 d, float flou){
  vec3 c = mix(vec3(.070, .046, .032), vec3(.030, .034, .050), rampe(-.1, .8, d.z));
  c *= .75 + .5 * vbruit(d.xy * 5. + d.z * 3.);
  const vec3 W = vec3(-.2000, .5200, .8300);
  vec3 U = normalize(cross(W, vec3(0., 0., 1.))), V = cross(U, W);
  float dw = dot(d, W);
  if (dw > .25){
    vec2 q = vec2(dot(d, U), dot(d, V)) / dw;
    float f = .008 + flou;
    float dedans = rampe(.56 + f, .56 - f, abs(q.x)) * rampe(.40 + f, .40 - f, abs(q.y));
    if (dedans > 0.){
      vec2 uv = vec2(q.x / 1.12 + .5, clamp(.86 - q.y * 1.25, .02, .98));
      float yy = clamp(q.y / .40 * .5 + .5, 0., 1.);
      vec3 ciel;
      if (uAvecForet > .5) ciel = pow(textureLod(uForet, uv, log2(1. + flou * 260.)).rgb, vec3(2.2)) * 1.25;
      else ciel = mix(vec3(.95, .55, .46), vec3(.33, .48, .80), rampe(.08, .62, yy));
      float crois = rampe(.014 + f, .014, abs(q.x)) + rampe(.014 + f, .014, abs(q.y - .05));
      ciel *= 1. - clamp(crois, 0., 1.) * .9;
      c = mix(c, ciel * 2.3, dedans);
    }
    c += vec3(.05, .08, .13) * rampe(1.0, 0., length(q));
  }
  float s = max(dot(d, normalize(vec3(.86, -.28, .42))), 0.);
  c += vec3(1.9, .72, .22) * pow(s, 22.) + vec3(.18, .07, .02) * pow(s, 3.);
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
  float h = k * (.08 + .46 * f1.r + .30 * f2.r + .62 * arete * f1.r + .07 * stries * (1. - arete) * f1.r);
  o = vec4(h, s.r, arete, f2.r);
}`;

  /* ── la cuve ── */
  const FS_CUVE = H + `
uniform sampler2D uR, uS, uBois;
uniform vec2 uRes, uCentre; uniform float uFoc, uT, uTherm, uAvecBois, uMat;
uniform vec3 uOeil, uDroite, uHaut, uAvant;
uniform vec2 uDemi;          // demi-côtés intérieurs (monde)
uniform mat2 uM;             // monde → coordonnées de grille (− ½)
uniform vec4 uGerme, uSonde; // x, y (monde), angle, présence
uniform float uBain;
out vec4 o;
` + ENV + `
const float PAROI = .075, COIN = .12, ZBORD = .15, ZFOND = -.40, ZSOL = -.47;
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

// le vieux chêne gris du rebord
vec3 bois(vec2 p){
  if (uAvecBois > .5) return pow(texture(uBois, p * vec2(.40, .40) + vec2(.13, .29)).rgb, vec3(2.2)) * .92 + .003;
  float v = vbruit(vec2(p.x * 1.6, p.y * 22.)) * .6 + vbruit(vec2(p.x * 7., p.y * 90.)) * .4;
  return mix(vec3(.10, .085, .07), vec3(.30, .26, .22), v);
}
// l'aube froide entre par la fenêtre (en haut), le poêle chauffe par la droite
vec3 eclairage(vec2 p){
  float f = rampe(3.6, -.6, length(p - vec2(-.7, 1.7)));
  float w = rampe(2.7, 0., length(p - vec2(1.9, -1.0)));
  // la nappe de jour qui tombe de la fenêtre, rosée par l'horizon
  vec2 a = (p - vec2(.15, .95)) * vec2(.85, .6);
  float aube = exp(-dot(a, a));
  return vec3(.74, .90, 1.16) * (.66 + 1.25 * f) + vec3(1.05, .66, .56) * (.62 * aube) + vec3(1.0, .46, .14) * (1.5 * w * w);
}

// le dehors : le rebord, l'ombre de la cuve et le filet de lumière que le verre concentre
vec3 rebord(vec2 p){
  vec2 ext = uDemi + PAROI; float r = COIN + PAROI;
  vec3 c = bois(p) * eclairage(p);
  float ombre = rampe(.30, -.05, sdB(p - vec2(.10, -.14), ext, r));
  c *= 1. - .55 * ombre;
  c *= .55 + .45 * rampe(.0, .12, sdB(p, ext, r));
  float cc = sdB(p - vec2(.075, -.10), ext, r);
  c += bois(p) * vec3(.6, .75, 1.0) * exp(-pow((cc + .030) / .022, 2.)) * step(0., sdB(p, ext, r)) * (.6 + .8 * vbruit(p * 9.));
  return c;
}

// ce qu'on voit à travers le fond de verre : le chêne, sous la lumière que la glace a triée
vec3 fond(vec2 p, float nette){
  vec3 c = bois(p) * eclairage(p) * .74;
  vec2 q = p + vec2(-.07, .11);                       // vers la fenêtre
  if (dansGrille(q) > .5){
    vec2 uv = guv(q);
    vec2 e = 2.2 / vec2(textureSize(uR, 0));
    vec4 m = texture(uR, uv);
    float lap = texture(uR, uv - vec2(e.x, 0.)).r + texture(uR, uv + vec2(e.x, 0.)).r + texture(uR, uv - vec2(0., e.y)).r + texture(uR, uv + vec2(0., e.y)).r - 4. * m.r;
    float couvert = smoothstep(.1, .9, m.g);
    c *= 1. - .30 * couvert - .48 * clamp(lap * 1.9, 0., 1.) * nette;
    c *= 1. + 1.4 * clamp(-lap * 2.4, 0., 1.) * nette;
  }
  float bord = sdB(p, uDemi, COIN);
  c *= .72 + .28 * rampe(.0, -.09, bord);
  c += vec3(.06, .13, .13) * exp(-pow((bord + .012) / .011, 2.));
  return c;
}

// sous la surface : le fond, ou la paroi qui renvoie tout comme un miroir
vec3 sousEau(vec3 p, vec3 d, float nette){
  float t = (ZFOND - p.z) / min(d.z, -.05);
  vec3 f = p + d * t;
  float miroir = 0.;
  vec2 a = uDemi;
  if (abs(f.x) > a.x){ f.x = sign(f.x) * (2. * a.x - abs(f.x)); miroir = 1.; }
  if (abs(f.y) > a.y){ f.y = sign(f.y) * (2. * a.y - abs(f.y)); miroir = 1.; }
  vec3 c = fond(f.xy, nette);
  c *= mix(vec3(1.), vec3(.62, .88, .86), miroir);
  return c * vec3(.94, 1.04, 1.08) + vec3(.008, .020, .030);
}

vec3 chaleur(float x){
  x = clamp(x, 0., 1.);
  const vec3 k[7] = vec3[7](vec3(.016,.040,.20), vec3(.05,.13,.46), vec3(.27,.12,.55), vec3(.62,.13,.42), vec3(.90,.28,.14), vec3(1.,.62,.06), vec3(1.,.95,.66));
  float t = x * 6.; int i = int(min(t, 5.)); return mix(k[i], k[i + 1], t - float(i));
}

// la surface de l'eau et la glace
vec3 surface(vec3 P, vec3 rd){
  vec2 p = P.xy;
  vec2 uv = guv(p);
  vec3 V = -rd;
  vec2 rid = vec2(cos(p.x * 3.1 + p.y * 1.7 + uT * .55) + .6 * cos(p.y * 5.3 - uT * .41), cos(p.y * 2.4 - p.x * 1.3 + uT * .47)) * .0030;
  float db = sdB(p, uDemi, COIN);
  rid -= gradB(p, uDemi, COIN) * .50 * exp(db / .016);
  vec2 cel = 1. / vec2(textureSize(uR, 0));
  vec4 m = bic(uR, uv);
  float w = clamp(fwidth(m.g) * .7, .02, .3);
  float couv = smoothstep(.5 - w - .02, .5 + w + .02, m.g);
  float l = bic(uR, uv - vec2(cel.x, 0.)).r, r_ = bic(uR, uv + vec2(cel.x, 0.)).r, b = bic(uR, uv - vec2(0., cel.y)).r, t = bic(uR, uv + vec2(0., cel.y)).r;
  vec2 guvh = vec2(r_ - l, t - b) * .5 / cel;       // dh / duv
  vec2 gm = transpose(uM) * guvh;                   // dh / dmonde
  vec3 Nw = normalize(vec3(-rid, 1.));

  // eau libre : limpide, le chêne au fond, la fenêtre qui s'y reflète
  vec3 eau = sousEau(P, refract(rd, Nw, .752), 1.);
  float Fw = .02 + .98 * pow(1. - max(dot(Nw, V), 0.), 5.);
  vec3 ciel = envCabane(reflect(rd, Nw), .006);
  eau = eau * (1. - Fw) + ciel * Fw * 3.6;
  if (couv <= 0.001) return eau;

  float h = m.r;
  vec2 gc = uv * vec2(textureSize(uR, 0));
  vec2 mg = vec2(vbruit(gc * .33) - vbruit(gc * .33 + vec2(7.3, 1.1)), vbruit(gc * .33 + vec2(3.1, 9.2)) - vbruit(gc * .33 + vec2(11.5, 4.7)));
  // pente vraie : bords arrondis, nervures, marches de croissance
  vec2 pente = gm * .046;
  pente *= min(1., 1.25 / max(length(pente), 1e-4));
  vec3 Ne = normalize(vec3(-pente - rid * .6 + mg * .028, 1.));
  float incline = 1. - Ne.z;

  // à travers la glace : le rayon se brise en entrant, puis en sortant par une face inférieure un peu irrégulière
  vec3 dr = refract(rd, Ne, .764);
  vec3 bas = normalize(vec3(-pente * .35 + mg * .09, -1.));
  vec3 ds = refract(dr, -bas, 1.0);
  vec3 dw = normalize(dr + vec3(Ne.xy * .24 + mg * .03, 0.));
  float nette = 1. - rampe(.02, .3, incline);
  vec3 q = vec3(p - Ne.xy * .085 * clamp(h, 0., 1.4), 0.);
  vec3 trans = sousEau(q, dw, .25);
  // la glace absorbe à peine ; sur les pentes raides une part du fond ne passe plus (réflexion interne)
  trans *= mix(vec3(1.), vec3(.90, .97, 1.02), clamp(h, 0., 1.));
  trans *= 1. - .42 * rampe(.10, .42, incline);
  // le cœur des bras est limpide et conduit la lumière de l'aube
  trans = trans * vec3(1.02, 1.12, 1.24) * (1. + .20 * (1. - rampe(.04, .2, incline))) + vec3(.022, .042, .070) * clamp(h, 0., 1.);
  vec3 gl = trans;

  // bulles d'air prises au cœur des bras, et le voile laiteux qui les entoure
  float aret = m.b;
  float nid = clamp(aret * 1.5, 0., 1.) * rampe(.35, .75, vbruit(gc * .075 + 3.)) + .5 * rampe(.62, .9, vbruit(gc * .05 + 19.)) * rampe(.5, .9, h);
  vec3 lum = eclairage(p);
  vec3 blanc = vec3(.62, .72, .86) * lum * .42;
  gl = mix(gl, blanc, clamp(.012 + .30 * nid * vbruit(gc * .5) + .09 * vbruit(gc * .10) * vbruit(gc * .045 + 7.) * h, 0., .5) * (uMat > .5 ? 1.4 : 1.));
  if (nid > .04){
    for (int k = 0; k < 2; k++){
      float maille = k == 0 ? 8.0 : 3.6;
      vec2 cb = floor(gc / maille + float(k) * .5);
      float hb = h21(cb + float(k) * 41.);
      if (hb < nid * (k == 0 ? .7 : .45)){
        vec2 cc = (cb - float(k) * .5 + .5 + (vec2(h21(cb + 3.), h21(cb + 5.)) - .5) * .5) * maille;
        float rb = maille * (.15 + .2 * h21(cb + 8.));
        vec2 dv = (gc - cc) / rb; float r = length(dv);
        if (r < 1.3){
          float aa = clamp(fwidth(r), .05, .6);
          float dans = rampe(1. + aa, 1. - aa, r);
          vec3 b_ = trans * (1. - .72 * rampe(.40, .92, r)) + blanc * .28;
          b_ += vec3(1.1, 1.3, 1.6) * exp(-dot(dv - vec2(-.3, .42), dv - vec2(-.3, .42)) * 9.) + vec3(1., .7, .4) * exp(-dot(dv - vec2(.35, -.35), dv - vec2(.35, -.35)) * 12.) * .35;
          gl = mix(gl, b_, dans);
        }
      }
    }
  }

  // la surface renvoie la pièce : la fenêtre sur les pentes tournées vers elle, l'ombre des poutres ailleurs
  float NdV = max(dot(Ne, V), 0.);
  float F = .02 + .98 * pow(1. - NdV, 5.);
  vec3 R = reflect(rd, Ne);
  gl = gl * (1. - F) + envCabane(R, .03) * clamp(F * 2.4 + .006 + .13 * rampe(.05, .34, incline), 0., .8);
  // les pentes tournées vers l'aube prennent sa lumière, les autres s'éteignent un peu
  float vers = dot(Ne.xy, normalize(vec2(-.45, .89)));
  gl += vec3(.30, .48, .78) * clamp(vers, 0., 1.) * .20;
  gl *= 1. - .40 * clamp(-vers, 0., 1.);
  float nh = max(dot(Ne, normalize(normalize(vec3(-.45, .66, .60)) + V)), 0.);
  gl += vec3(.80, .90, 1.05) * pow(nh, 340.) * 2.0 * rampe(.008, .06, incline);
  float np = max(dot(Ne, normalize(normalize(vec3(.90, -.30, .30)) + V)), 0.);
  gl += vec3(1.3, .60, .22) * pow(np, 90.) * .45 * rampe(2.8, .2, length(p - vec2(1.6, -1.)));
  return mix(eau, gl, couv);
}

vec3 thermique(vec2 p){
  vec2 uv = guv(p);
  vec4 s = bilS(uv);
  float th = clamp((s.g - uBain) / (1.0 - uBain), 0., 1.05);
  // échelle resserrée près de l'eau froide : la chaleur qui s'éloigne du front reste visible
  float x = .5 * th + .5 * clamp(1. + log(max(th, 1e-4)) / log(300.), 0., 1.);
  float couv0 = smoothstep(.4, .6, bic(uR, uv).g);
  vec3 c = chaleur(x);
  float iso = x * 9.;
  float d = abs(fract(iso) - .5) / max(fwidth(iso), 1e-4);
  c *= 1. + .28 * rampe(1.1, 0., d) * step(.02, x) * step(x, .93) * (1. - couv0);
  // le dessin de la glace reste lisible : son relief éclairé, son contour, ses nervures
  vec2 cel = 1. / vec2(textureSize(uR, 0));
  vec4 m = bic(uR, uv);
  float w = clamp(fwidth(m.g), .02, .4);
  float couv = smoothstep(.5 - w, .5 + w, m.g);
  vec2 g = transpose(uM) * (vec2(bic(uR, uv + vec2(cel.x, 0.)).r - bic(uR, uv - vec2(cel.x, 0.)).r, bic(uR, uv + vec2(0., cel.y)).r - bic(uR, uv - vec2(0., cel.y)).r) * .5 / cel);
  vec3 N = normalize(vec3(-g * .05, 1.));
  float ombre = dot(N, normalize(vec3(-.5, .65, .57))) - .57;
  c *= 1. + couv * ombre * .95;
  c = mix(c, c * .86 + vec3(.02, .02, .05), couv * .3);
  c += couv * m.b * vec3(.14, .13, .12);
  float trait = rampe(w * 2.2, w * .5, abs(m.g - .5));
  c = mix(c, vec3(.90, .95, 1.), trait * .78);
  return max(c, 0.) * max(c, 0.) * .85;
}

vec3 verre(vec2 p, vec3 rd){
  float d = sdB(p, uDemi, COIN);
  float s = clamp(d / PAROI, 0., 1.);
  vec2 g = gradB(p, uDemi, COIN);
  float courbe = (s - .5) * 2.;
  vec3 N = normalize(vec3(g * sign(courbe) * pow(abs(courbe), 3.) * 2.2, 1.));
  vec3 V = -rd;
  vec2 q = p - g * courbe * .085;
  vec3 dessous = mix(sousEau(vec3(clamp(q, -uDemi + .02, uDemi - .02), 0.), rd, .3), rebord(q + g * .14), rampe(.3, .75, s));
  vec3 c = dessous * vec3(.82, .97, .93);
  float F = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
  c += envCabane(reflect(rd, N), .012) * (F * 2.0 + .025);
  c *= 1. - .34 * exp(-pow((s - .18) / .055, 2.)) - .30 * exp(-pow((s - .87) / .05, 2.));
  c += vec3(.10, .27, .23) * exp(-pow((s - .32) / .05, 2.)) * .45;
  c += vec3(.55, .74, .92) * exp(-pow((s - .05) / .026, 2.)) * pow(clamp(dot(-g, normalize(vec2(.35, -.94))) * .5 + .5, 0., 1.), 3.) * 1.2;
  c += vec3(.8, .92, 1.1) * exp(-pow((s - .95) / .028, 2.)) * pow(clamp(dot(g, normalize(vec2(-.5, .87))) * .5 + .5, 0., 1.), 4.) * 1.2;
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
      // flanc extérieur de la cuve, vu de biais : du verre, on voit le chêne au travers
      float z = clamp(de / max(de - sdB(ps.xy, uDemi + PAROI, COIN + PAROI), 1e-4), 0., 1.);
      vec3 g = vec3(gradB(pb.xy, uDemi + PAROI, COIN + PAROI), .12);
      dehors = bois(ps.xy + g.xy * .05) * eclairage(ps.xy) * vec3(.62, .84, .80) + envCabane(reflect(rd, normalize(g)), .03) * .3;
      dehors += vec3(.06, .17, .15) * exp(-pow((z - .82) / .09, 2.)) + vec3(.4, .55, .72) * exp(-pow((z - .06) / .035, 2.)) * .45;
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
      dedans = rebord(pe.xy + g * .08) * vec3(.62, .84, .80) + envCabane(reflect(rd, normalize(vec3(-g, .1))), .02) * .16;
      dedans += vec3(.6, .8, .98) * exp(-pow((z - .93) / .08, 2.)) * (.25 + .6 * clamp(dot(-g, vec2(.4, -.9)), 0., 1.));
      dedans += vec3(.05, .14, .13) * (1. - z);
    } else {
      dedans = uTherm < .999 ? surface(pe, rd) : vec3(0.);
      if (uTherm > .001) dedans = mix(dedans, thermique(pe.xy), uTherm);
      dedans += vec3(.45, .62, .78) * exp(-pow((dw + .006) / .005, 2.)) * .45;
      // poussières en suspension, prises dans la lumière
      vec2 mp = pe.xy * 7. + vec2(uT * .035, -uT * .021);
      vec2 cm = floor(mp); float hm = h21(cm);
      if (hm > .9){ vec2 cd = vec2(h21(cm + 2.), h21(cm + 9.)) * .6 + .2 + .1 * vec2(sin(uT * .23 + hm * 40.), cos(uT * .19 + hm * 23.)); float r = length(fract(mp) - cd); dedans += vec3(.45, .6, .8) * exp(-r * r * 900.) * (.5 + .5 * sin(uT * .7 + hm * 60.)) * (1. - uTherm) * .5; }
      if (uGerme.w > 0.){
        vec2 q = pe.xy - uGerme.xy;
        float s = etoile(q, uGerme.z, uMat > .5 ? 4. : 6.) + rampe(.006, .002, abs(length(q) - .085));
        dedans += vec3(.75, .88, 1.) * s * uGerme.w * .9;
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
  c *= 1. - .34 * dot(v, v);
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
      /* vue : [x, y, l, h] du canevas à peindre (deux cuves côte à côte), sinon tout */
      dessiner(cible, u, vue) {
        C.passe(pV, cible, Object.assign({ uR: relief, uS: sim.etat, uBois: textures.bois, uForet: textures.foret, uAvecBois: textures.bois ? 1 : 0, uAvecForet: textures.foret ? 1 : 0 }, u), vue ? { vue } : undefined);
      },
      liberer() { [champ, f1a, f1, f2a, f2, f2b, relief, pC, pF, pR, pV, pDemi].forEach((x) => C.liberer(x)); },
    };
  }

  /* la caméra : au-dessus du rebord, un peu penchée ; la pièce tient entre les marges.
     points : sommets monde à faire tenir ; → uniformes et projection inverse pour les gestes */
  function camera(W, Hp, marges, k, points, inclinaison, zone) {
    // zone : { x, y (depuis le bas), l, h } en px du canevas, quand la toile est partagée
    const z0 = zone || { x: 0, y: 0, l: W, h: Hp };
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
    const dispoW = Math.max(32, z0.l - 2 * m), dispoH = Math.max(32, z0.h - hautPx - basPx - 2 * m);
    const foc = Math.min(dispoW / (x1 - x0), dispoH / (y1 - y0));
    const centre = [z0.x + z0.l / 2 - (foc * (x0 + x1)) / 2, z0.y + basPx + (z0.h - hautPx - basPx) / 2 - (foc * (y0 + y1)) / 2];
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

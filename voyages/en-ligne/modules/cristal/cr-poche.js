/* Le Cristal · la chaufferette (CR.poche) : une poche souple d'acétate de sodium trihydraté, liquide bien sous ses
   58 °C, et sa pastille de métal. Le front d'aiguilles, sa chaleur et le thermomètre viennent du même champ de phase
   (cr-cuve-sim.js) ; le film, ses soudures, ses plis et ses reflets sont calculés ici. */
(function (CR) {
  'use strict';

  const S = 192, Lg = 264;                       // cases du liquide : côté court, côté long
  const AI = 1.0, BI = Lg / S, SOUD = 0.15;      // demi-côtés du liquide, largeur de la soudure
  const AE = AI + SOUD, BE = BI + SOUD, RI = 0.52, RE = 0.36;
  const FX = 1.45, FY = 1.85;                    // emprise de la carte de forme
  const DISQUE = [0, 0.72], RD = 0.21;
  const CADENCE = 140;
  const virgule = (x) => Math.round(x).toString();

  const H = () => CR.cuveDecor.H;
  const GEO = `
const float AI = ${AI.toFixed(4)}, BI = ${BI.toFixed(4)}, AE = ${AE.toFixed(4)}, BE = ${BE.toFixed(4)}, RI = ${RI}, RE = ${RE};
const vec2 EMP = vec2(${FX}, ${FY}), DISQUE = vec2(${DISQUE[0].toFixed(3)}, ${DISQUE[1].toFixed(3)}); const float RD = ${RD};
float sdB(vec2 p, vec2 d, float r){ vec2 q = abs(p) - d + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
// une poche molle : les côtés rentrent, les coins pointent, le bord ondule
vec2 mou(vec2 p){
  float kx = clamp(p.y / BE, -1., 1.), ky = clamp(p.x / AE, -1., 1.);
  return vec2(p.x * (1. + .095 * (1. - kx * kx) - .012 * kx) + .020 * sin(p.y * 4.1 + 1.7) + .009 * sin(p.y * 9.3 + p.x),
              p.y * (1. + .055 * (1. - ky * ky)) + .022 * sin(p.x * 4.7 + .6) + .008 * sin(p.x * 11.1));
}
float sdI(vec2 p){ return sdB(mou(p), vec2(AI, BI), RI); }
float sdE(vec2 p){ return sdB(mou(p), vec2(AE, BE), RE); }
`;

  /* la forme du film : coussin, plis, soudure gaufrée (cuite une fois) */
  const FS_FORME = () => H() + GEO + `
uniform vec4 uPli[44]; uniform vec4 uPli2[44]; out vec4 o;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vbruit(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), u.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), u.x), u.y); }
void main(){
  vec2 uv = gl_FragCoord.xy / vec2(512., 652.);
  vec2 p = (uv * 2. - 1.) * EMP;
  float si = sdI(p), se = sdE(p);
  float d = max(-si, 0.);
  float t = clamp(d / .66, 0., 1.);
  float coussin = .43 * pow(t * (2. - t), .56);
  // le liquide pèse : plus plein en bas, avec des creux et des bosses larges
  coussin *= 1. + .13 * (-p.y / BI) + .22 * (vbruit(p * 1.5 + 3.) - .5) + .09 * (vbruit(p * 3.3) - .5);
  float h = coussin;
  for (int i = 0; i < 44; i++){
    vec2 a = uPli[i].xy, b = uPli[i].zw, ab = b - a, ap = p - a;
    float k = clamp(dot(ap, ab) / dot(ab, ab), 0., 1.);
    float fus = sin(k * 3.14159);
    vec2 n = vec2(-ab.y, ab.x) / length(ab);
    vec2 ec = ap - ab * k - n * uPli2[i].z * fus;
    float cote = dot(ec, n);
    float dd = length(ec);
    float coin = step(uPli2[i].w, .5);                 // 0 : fronce de coin, 1 : creux du film
    float w = uPli2[i].x * mix(.55 + .6 * fus, .35 + 1.3 * k, coin);
    float eff = mix(fus * fus, pow(1. - k, 1.25), coin);
    float x = dd / w;
    // une fronce : crête vive, deux vallées molles de part et d'autre
    float prof = coin > .5 ? exp(-x * sqrt(x + .12) * 1.25) - .42 * exp(-(x - 1.9) * (x - 1.9) * 1.3) : exp(-x * x);
    h += uPli2[i].y * eff * prof * smoothstep(.012, -.05, se) * (1. + .25 * sign(cote) * coin);
  }
  // soudure : le film pressé à plat
  if (si > 0.) h = .010 + (h - coussin) * .55 * smoothstep(.0, .05, si) + .006 * vbruit(p * 23.);
  h += .010 * exp(-pow(si / .022, 2.));
  h *= smoothstep(.006, -.016, se);
  o = vec4(h, si, se, smoothstep(.015, .06, si) * smoothstep(.012, -.035, se));
}`;

  /* les aiguilles : des fibres tirées le long de l'orientation de chaque grain simulé, à deux fois la finesse du champ */
  const FS_AIG = () => H() + GEO + `
uniform sampler2D uS; uniform float uPas; uniform vec2 uCentreC; out vec4 o;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vbruit(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), u.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), u.x), u.y); }
vec4 cas(vec2 x){ return texelFetch(uS, clamp(ivec2(x), ivec2(0), textureSize(uS, 0) - 1), 0); }
float phiBil(vec2 x){
  vec2 f = x - .5, i = floor(f), t = f - i;
  return mix(mix(cas(i + .5).r, cas(i + vec2(1.5, .5)).r, t.x), mix(cas(i + vec2(.5, 1.5)).r, cas(i + 1.5).r, t.x), t.y);
}
void main(){
  vec2 x = gl_FragCoord.xy * .5;                       // en cases
  vec4 s = cas(x);
  vec2 rad = normalize(x - uCentreC + 1e-3);
  float ori = s.b;
  if (s.r < .5){ vec4 v = cas(x - rad * 5.); ori = v.r > .5 ? v.b : atan(rad.y, rad.x); }
  vec2 d = vec2(cos(ori), sin(ori));
  d = normalize(mix(rad, d, dot(d, rad) < 0. ? 0. : .7));
  float a = 0., b = 0., pa = 0., pb = 0.;
  for (int k = -11; k <= 11; k++){
    float w = 1. - abs(float(k)) / 12.;
    a += w * vbruit((x + d * float(k) * 1.5) * .85); pa += w;
    b += w * vbruit((x + d * float(k) * 2.9) * .31 + 17.); pb += w;
  }
  a /= pa; b /= pb;
  float fibre = clamp((a - .5) * 4.2 + .5, 0., 1.), gerbe = clamp((b - .5) * 3.4 + .5, 0., 1.);
  float phi = phiBil(x);
  float cou = smoothstep(.25, .75, phi);
  // pointes en avant du front : des aiguilles isolées qui filent dans le liquide encore clair
  float pointe = 0.;
  if (cou < .99){
    for (int k = 1; k <= 7; k++){
      float loin = float(k) * 2.6;
      if (phiBil(x - d * loin) > .5){ pointe = step(.56 + float(k) * .045, fibre) * (1. - float(k) * .07); break; }
    }
  }
  float age = s.a < 0. ? 0. : clamp((uPas - s.a) / 900., 0., 1.);
  // germes : la place d'où chaque gerbe est partie reste dense
  o = vec4(fibre, max(cou * (.78 + .22 * fibre), pointe), age, gerbe);
}`;

  const FS_VUE = () => H() + `
uniform sampler2D uForme, uAig, uS, uBois, uGrad;
uniform vec2 uRes, uCentre; uniform float uFoc, uT, uTherm, uAvecBois;
uniform vec3 uOeil, uDroite, uHaut, uAvant;
uniform mat2 uM, uMi;                // monde → poche, poche → monde
uniform vec4 uDoigt;                 // x, y (poche), creux, vitesse de l'onde
uniform float uOnde, uDeclic, uEau, uTemp;
uniform vec4 uThermo;                // centre.xy (monde), demi-longueur, angle
uniform vec2 uBulle;
out vec4 o;
` + CR.cuveDecor.ENV + GEO + `
vec4 forme(vec2 q){ return texture(uForme, q / EMP * .5 + .5); }
float hauteur(vec2 q){
  float h = forme(q).r;
  float si = sdI(q);
  float dedans = smoothstep(.0, -.20, si);
  vec2 v = q - uDoigt.xy; float r = length(v);
  // le doigt s'enfonce, le liquide chassé gonfle tout autour, des rides courent jusqu'aux soudures
  h += uDoigt.z * dedans * (-.32 * exp(-r * r / .075) + .105 * exp(-pow((r - .42) / .18, 2.)) - .028 * exp(-pow((r - .66) / .09, 2.)));
  h += uOnde * dedans * .030 * sin(r * 13. - uT * 9.) * exp(-r * 1.15);
  // elle respire à peine : le liquide ne tient jamais tout à fait en place
  h *= 1. + dedans * .016 * sin(uT * .8 + q.y * 3.1 + q.x * 1.7);
  return max(h, 0.);
}
vec3 bois(vec2 w){
  if (uAvecBois > .5) return pow(texture(uBois, w * .40 + vec2(.57, .18)).rgb, vec3(2.2)) * .92 + .003;
  float v = vbruit(vec2(w.x * 1.6, w.y * 22.)) * .6 + vbruit(vec2(w.x * 7., w.y * 90.)) * .4;
  return mix(vec3(.10, .085, .07), vec3(.30, .26, .22), v);
}
vec3 eclairage(vec2 w){
  float f = rampe(3.6, -.6, length(w - vec2(-.9, 1.9)));
  float c = rampe(3.0, 0., length(w - vec2(2.1, -1.2)));
  vec2 a = (w - vec2(.0, 1.1)) * vec2(.8, .55);
  return vec3(.74, .90, 1.16) * (.56 + 1.05 * f) + vec3(1.05, .66, .56) * (.45 * exp(-dot(a, a))) + vec3(1.0, .46, .14) * (1.5 * c * c);
}
vec3 chaleur(float x){
  x = clamp(x, 0., 1.);
  const vec3 k[6] = vec3[6](vec3(.008,.012,.07), vec3(.05,.07,.36), vec3(.33,.06,.45), vec3(.78,.14,.22), vec3(1.,.50,.04), vec3(1.,.93,.55));
  float t = x * 5.; int i = int(min(t, 4.)); return mix(k[i], k[i + 1], t - float(i));
}
vec2 gr(vec2 q){ return vec2(q.x / (2. * AI), q.y / (2. * BI)) + .5; }
vec4 bilS(vec2 uv){
  vec2 sz = vec2(textureSize(uS, 0)), f = uv * sz - .5, i = floor(f), t = f - i; ivec2 b = ivec2(i), m = ivec2(sz) - 1;
  return mix(mix(texelFetch(uS, clamp(b, ivec2(0), m), 0), texelFetch(uS, clamp(b + ivec2(1,0), ivec2(0), m), 0), t.x),
             mix(texelFetch(uS, clamp(b + ivec2(0,1), ivec2(0), m), 0), texelFetch(uS, clamp(b + ivec2(1,1), ivec2(0), m), 0), t.x), t.y);
}

// le rebord autour de la poche : son ombre, et la lumière que le ventre de liquide concentre
vec3 sol(vec2 w, vec2 q){
  vec3 c = bois(w) * eclairage(w);
  vec2 dl = uM * vec2(.12, -.17);
  float ombre = rampe(.24, -.16, sdE(q - dl));
  c *= 1. - .56 * ombre;
  c *= .55 + .45 * rampe(.0, .10, sdE(q));
  float foyer = exp(-pow((sdI(q - dl * .9) - .05) / .07, 2.)) * ombre * step(0., sdE(q));
  c += bois(w) * vec3(1.3, 1.4, 1.5) * foyer;
  return c;
}

// le thermomètre posé sur le rebord
vec3 thermometre(vec2 w, vec3 c, vec3 rd){
  float ca = cos(uThermo.w), sa = sin(uThermo.w);
  vec2 v = w - uThermo.xy;
  vec2 q = vec2(ca * v.x + sa * v.y, -sa * v.x + ca * v.y);
  float L = uThermo.z;
  // ombre
  vec2 vo = w - uThermo.xy - vec2(.055, -.065);
  vec2 qo = vec2(ca * vo.x + sa * vo.y, -sa * vo.x + ca * vo.y);
  c *= 1. - .5 * rampe(.07, -.04, sdB(qo, vec2(L + .09, .17), .05));
  float planche = sdB(q, vec2(L + .09, .17), .05);
  if (planche > .006) return c;
  vec2 uv = vec2(q.x / (2. * (L + .09)) + .5, q.y / .34 + .5);
  vec4 g = texture(uGrad, uv);
  // plaque de laiton brossé, gravée
  vec3 laiton = mix(vec3(.30, .19, .065), vec3(.62, .44, .17), vbruit(vec2(q.x * 3., q.y * 160.)) * .5 + vbruit(vec2(q.x * 1.3, 2.)) * .5);
  vec3 p = laiton * eclairage(w) * .82;
  p += envCabane(reflect(rd, normalize(vec3(0., q.y * .9, 1.))), .1) * laiton * .5;
  p *= 1. - .86 * g.a * g.r;
  p += vec3(.9, .7, .35) * exp(-pow((planche + .012) / .007, 2.)) * .35;
  float frac = clamp((uTemp - 10.) / 60., 0., 1.);
  float x0 = -L + .06, x1 = L - .06, xm = mix(-L + .27, x1, frac);
  // tube de verre
  float r = .042;
  float dt_ = sdB(q - vec2((x0 + x1) * .5, 0.), vec2((x1 - x0) * .5 + r, r), r);
  float boule = length(q - vec2(x0, 0.)) - .078;
  float verre = min(dt_, boule);
  if (verre < .004){
    float ry = clamp(q.y / (boule < dt_ ? .078 : r), -1., 1.);
    vec3 Nl = vec3(0., ry, sqrt(max(0., 1. - ry * ry)));
    vec3 N = vec3(-sa * Nl.y, ca * Nl.y, Nl.z);
    vec3 t = p * vec3(.86, .93, .95) * (.8 + .2 * Nl.z);
    float col = max(sdB(q - vec2((x0 + xm) * .5, 0.), vec2((xm - x0) * .5, .013), .012), -1.);
    float liq = min(col, length(q - vec2(x0, 0.)) - .06);
    vec3 rouge = vec3(.52, .018, .012) * (eclairage(w) * .7 + .35) * (.55 + .7 * sqrt(max(0., 1. - ry * ry)));
    t = mix(t, rouge, rampe(.004, -.004, liq));
    t += envCabane(reflect(rd, N), .05) * (.05 + .9 * pow(1. - max(dot(N, -rd), 0.), 3.));
    t += vec3(1.) * exp(-pow((ry - .45) / .10, 2.)) * .45;
    t *= 1. - .45 * pow(abs(ry), 6.);
    p = mix(t, p, rampe(-.004, .004, verre));
  }
  return mix(p, c, rampe(-.005, .005, planche));
}

void main(){
  vec2 e = (gl_FragCoord.xy - uCentre) / uFoc;
  vec3 rd = normalize(uAvant + uDroite * e.x + uHaut * e.y);
  vec3 ro = uOeil;
  vec2 w0 = (ro + rd * (-ro.z / rd.z)).xy;
  // la surface haute du film : deux itérations de parallaxe
  vec2 w = w0, q = uM * w;
  for (int i = 0; i < 3; i++){ float z = hauteur(q); w = (ro + rd * ((z - ro.z) / rd.z)).xy; q = uM * w; }
  vec4 f = forme(q);
  float h = hauteur(q);
  float si = sdI(q), se = sdE(q);
  float px = fwidth(se) + 1e-4;
  vec3 dehors = sol(w0, uM * w0);
  dehors = thermometre(w0, dehors, rd);
  vec3 c = dehors;
  if (se < px){
    const float E = .0085;
    float hx = hauteur(q + vec2(E, 0.)) - hauteur(q - vec2(E, 0.));
    float hy = hauteur(q + vec2(0., E)) - hauteur(q - vec2(0., E));
    vec2 g = uMi * (vec2(hx, hy) / (2. * E));
    vec3 N = normalize(vec3(-g, 1.));
    vec3 V = -rd;
    // le liquide fait loupe : le bois vu au travers est grossi ; les plis fins ne le tordent qu'à peine
    const float EL = .05;
    vec2 gd = uMi * (vec2(hauteur(q + vec2(EL, 0.)) - hauteur(q - vec2(EL, 0.)), hauteur(q + vec2(0., EL)) - hauteur(q - vec2(0., EL))) / (2. * EL));
    vec3 Nr = normalize(vec3(-mix(gd, g, .22), 1.));
    vec2 wr = w - Nr.xy * (h * .72 + .006);
    vec3 fondu = bois(wr) * eclairage(wr) * 1.08;
    float dedans = rampe(.01, -.03, si);
    fondu *= mix(vec3(1.), vec3(.86, .95, .97), dedans * clamp(h * 3.2, 0., 1.));
    fondu += vec3(.010, .020, .027) * dedans * (.5 + h * 3.);
    // le bord du ventre rassemble la lumière d'un côté, la refoule de l'autre
    float tourne = dot(N.xy, normalize(vec2(-.5, .86)));
    fondu *= 1. - .55 * dedans * rampe(.15, .75, 1. - N.z) * clamp(tourne + .3, 0., 1.);
    fondu += bois(wr) * vec3(1.3, 1.25, 1.1) * dedans * rampe(.08, .5, 1. - N.z) * clamp(-tourne, 0., 1.) * 1.5;
    c = fondu;

    // ── les cristaux ──
    vec2 qc = q - (uM * N.xy) * h * .25;
    vec2 ua = gr(qc);
    vec4 a = texture(uAig, ua);
    float dans = rampe(.006, -.035, sdI(qc));
    float cov = a.g * dans;
    if (cov > .002){
      vec2 px2 = 1.6 / vec2(textureSize(uAig, 0));
      float gx = texture(uAig, ua + vec2(px2.x, 0.)).r - texture(uAig, ua - vec2(px2.x, 0.)).r + 1.3 * (texture(uAig, ua + vec2(px2.x * 4., 0.)).a - texture(uAig, ua - vec2(px2.x * 4., 0.)).a);
      float gy = texture(uAig, ua + vec2(0., px2.y)).r - texture(uAig, ua - vec2(0., px2.y)).r + 1.3 * (texture(uAig, ua + vec2(0., px2.y * 4.)).a - texture(uAig, ua - vec2(0., px2.y * 4.)).a);
      vec3 Nc = normalize(vec3(uMi * (-vec2(gx, gy) * .62) - g * .55, 1.));
      float lum = max(dot(Nc, normalize(vec3(-.45, .65, .6))), 0.);
      float chaud = max(dot(Nc, normalize(vec3(.85, -.3, .42))), 0.);
      float ton = .34 + .46 * a.r + .28 * a.a;
      vec3 ivoire = vec3(.93, .91, .85) * ton;
      vec3 cr = ivoire * (vec3(.20, .26, .38) + vec3(.52, .62, .82) * lum * lum * 1.25 + vec3(.95, .50, .18) * chaud * chaud * .5 * rampe(3.2, .3, length(w - vec2(1.8, -1.))));
      cr *= .72 + .28 * rampe(.0, .26, h);
      // lueur dans l'épaisseur, soie des aiguilles
      cr += vec3(.55, .5, .42) * pow(max(dot(reflect(rd, Nc), normalize(vec3(-.3, .5, .81))), 0.), 12.) * .32 * a.r;
      cr += vec3(.10, .08, .05) * (1. - a.a) * a.r;
      c = mix(c, cr, clamp(cov * (.55 + .55 * a.r + .2 * a.a), 0., .97));
    }

    // ── la pastille de métal, qui baigne dans le liquide ──
    vec2 qd = q - (uM * N.xy) * h * .45 - DISQUE;
    float rdq = length(qd), sd = rdq - RD;
    c *= 1. - .34 * rampe(.05, -.03, length(qd - uM * vec2(.035, -.05)) - RD);
    if (sd < .006){
      float u = rdq / RD;
      float bombe = mix(.75, -.55, uDeclic);
      float rides = cos(u * 30.) * .16 * rampe(.22, .36, u) * rampe(1., .9, u);
      vec2 dir = uMi * (qd / max(rdq, 1e-4));
      float fente = rampe(.020, .010, abs(qd.y)) * rampe(.60 * RD, .50 * RD, abs(qd.x));
      vec3 Nd = normalize(vec3(dir * (u * bombe + rides + rampe(.86, 1., u) * .9) - g * .25, 1.));
      vec3 r = reflect(rd, Nd);
      float brosse = vbruit(vec2(u * 90., atan(qd.y, qd.x) * 2.));
      float an = dot(dir, vec2(-.5, .86));
      vec3 m = envCabane(r, .12) * vec3(.62, .65, .70);
      m += eclairage(w) * vec3(.20, .22, .26) * (.25 + .9 * pow(abs(an), 3.)) * (.7 + .6 * brosse);
      m += vec3(1.) * pow(max(dot(r, normalize(vec3(-.5, .55, .67))), 0.), 30.) * 1.4;
      m += vec3(.55, .6, .68) * exp(-pow((u - .93) / .04, 2.)) * (.2 + .8 * clamp(an, 0., 1.));
      m *= 1. - .7 * exp(-pow((u - .80) / .035, 2.));
      m *= 1. - .75 * fente;
      m += vec3(.5) * fente * rampe(.0, .012, qd.y) * .5;
      m *= .6 + .4 * rampe(1.0, .9, u);
      // une fois prise, la pastille est voilée par les aiguilles
      m = mix(m, vec3(.55, .54, .5), a.g * .16);
      m *= 1. - .25 * a.g * rampe(.75, 1., u);
      c = mix(c, m * .86, rampe(.005, -.004, sd));
    }

    // ── une bulle d'air prisonnière : le signe qu'il y a du liquide ──
    {
      vec2 qb = q - uBulle; float rb = .078, r = length(qb) / rb;
      if (r < 1.25 && cov < .5){
        float voile = 1. - rampe(.1, .5, cov);
        vec3 b = bois(w + (uMi * qb) * 1.6) * eclairage(w) * 1.25 + vec3(.02, .03, .045);
        b *= 1. - .82 * rampe(.62, .96, r);
        vec2 lq = uMi * qb;
        b += vec3(1.3, 1.45, 1.7) * exp(-pow(length(lq - vec2(-.026, .030)) / .013, 2.));
        b += vec3(1.0, .72, .40) * exp(-pow(length(lq - vec2(.024, -.034)) / .019, 2.)) * .55;
        c = mix(c, b, rampe(1.02, .94, r) * voile);
        c *= 1. - .35 * exp(-pow((r - 1.06) / .09, 2.)) * voile;
      }
    }

    // ── le film : reflets de la fenêtre et du poêle, par-dessus tout ──
    float NdV = max(dot(N, V), 0.);
    float F = .035 + .965 * pow(1. - NdV, 5.);
    vec3 R = reflect(rd, N);
    // la fenêtre ne se prend que sur les épaules qui la regardent
    c = c * (1. - F) + envCabane(normalize(R + vec3(.27, -.30, 0.)), .045) * (F * 1.15 + .032);
    // le second film, derrière : un reflet plus pâle et décalé
    vec3 N2 = normalize(vec3(-g * .45 + uMi * vec2(vbruit(q * 6.) - .5, vbruit(q * 6. + 9.) - .5) * .25, 1.));
    c += envCabane(reflect(rd, N2), .14) * .010 * dedans;
    // grands reflets qui suivent le galbe et cassent sur les plis : la signature du plastique mou
    vec3 Lf = normalize(vec3(-.52, .60, .60)), Lp = normalize(vec3(.80, -.34, .50));
    float s1 = max(dot(R, Lf), 0.), s2 = max(dot(R, Lp), 0.);
    float grain = .82 + .36 * vbruit(q * 140.);
    float lisse = 1. - .8 * rampe(-.01, .03, si);
    c += vec3(.80, .90, 1.10) * (pow(s1, 90.) * 2.1 + pow(s1, 16.) * .15) * grain * lisse;
    c += vec3(1.2, .55, .20) * (pow(s2, 60.) * 1.0 + pow(s2, 9.) * .07) * grain * lisse;

    // ── la soudure : une bande plate, laiteuse, sans éclat ──
    if (si > -.004){
      float bande = rampe(-.004, .016, si) * rampe(.006, -.012, se);
      vec3 lum = eclairage(w);
      vec3 mat = c * .80 + vec3(.052, .062, .074) * lum * (.85 + .3 * vbruit(q * 190.));
      // fin quadrillage laissé par les mâchoires chaudes, à peine visible
      float tr = vbruit(vec2((q.x + q.y) * 70., 3.)) * vbruit(vec2((q.x - q.y) * 70., 9.));
      mat += vec3(.025) * lum * tr;
      mat += vec3(.05, .065, .09) * pow(max(dot(N, normalize(vec3(-.3, .45, .84))), 0.), 30.);
      c = mix(c, mat, bande);
    }
    c *= 1. - .22 * exp(-pow((si - .004) / .010, 2.));
    c += vec3(.22, .28, .36) * exp(-pow((si + .012) / .012, 2.)) * (.3 + .7 * clamp(dot(uMi * normalize(q * vec2(1. / AI, 1. / BI) + 1e-4), vec2(.45, -.89)), 0., 1.));
    float tranche = exp(-pow((se + .008) / .007, 2.));
    c += vec3(.30, .38, .50) * tranche * (.15 + .7 * clamp(dot(uMi * normalize(q * vec2(1. / AE, 1. / BE) + 1e-4), vec2(-.45, .89)), 0., 1.));
    c = mix(c, dehors, rampe(-px, px, se));

    // ── vue de chaleur ──
    if (uTherm > .001){
      vec4 s = texelFetch(uS, clamp(ivec2(gr(q) * vec2(textureSize(uS, 0))), ivec2(0), textureSize(uS, 0) - 1), 0);
      // même échelle que la cuve : resserrée près du liquide froid, la chaleur qui court devant le front se voit
      vec4 sf = bilS(gr(q));
      float th = clamp((sf.g + .12) / 1.10, 0., 1.05);
      float x = .55 * th + .45 * clamp(1. + log(max(th, 1e-4)) / log(300.), 0., 1.);
      vec3 t = chaleur(x); t = t * t * .85;
      // le dessin des aiguilles reste lisible
      vec4 ag = texture(uAig, gr(q));
      t *= 1. + ag.g * (ag.r - .55) * .75 + ag.g * (ag.a - .5) * .35;
      c = mix(c, t + c * .12, uTherm * rampe(.004, -.01, si));
    }
  }

  // ── le bain d'eau chaude qui recharge la poche ──
  if (uEau > .001){
    vec2 p = w0 * 2.3;
    float v = 0.;
    vec2 d = vec2(vbruit(p * 1.3 + uT * .35), vbruit(p * 1.3 - uT * .29 + 5.));
    float c1 = abs(vbruit(p * 1.9 + d * 1.7 + uT * .22) - .5), c2 = abs(vbruit(p * 3.1 - d * 1.4 - uT * .31) - .5);
    v = pow(clamp(1. - 2.6 * min(c1, c2) - .4 * (c1 + c2), 0., 1.), 5.);
    c = mix(c, c * vec3(1.05, .97, .87) + vec3(.55, .40, .24) * v * .26, uEau);
    // bulles qui montent le long de la poche
    for (int k = 0; k < 2; k++){
      vec2 pb = w0 * (5. + float(k) * 4.) + vec2(sin(uT * 1.3 + w0.y * 3.) * .12, -uT * (1.6 + float(k)));
      vec2 cb = floor(pb); float hb = h21(cb + float(k) * 31.);
      if (hb > .80){
        float r = length(fract(pb) - .5 - (vec2(h21(cb + 2.), h21(cb + 7.)) - .5) * .5) / (.07 + .10 * h21(cb + 4.));
        c += vec3(.9, .85, .75) * (exp(-pow((r - .85) / .16, 2.)) * .22 + exp(-r * r * 9.) * .25) * uEau;
      }
    }
    // vapeur
    float vap = vbruit(w0 * 1.6 + vec2(uT * .11, -uT * .42)) * vbruit(w0 * 3.4 + vec2(-uT * .07, -uT * .6));
    c = mix(c, vec3(.34, .32, .33), rampe(.22, .75, vap) * .40 * uEau);
  }

  vec2 v = gl_FragCoord.xy / uRes - .5;
  c *= 1. - .40 * dot(v, v);
  o = vec4(tonCabane(c) + (grain01(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

  /* les plis : des éventails qui partent des quatre coins tirés par la soudure, et quelques creux mous du film */
  function plis() {
    const r = CR.noyau.alea(20261), a = new Float32Array(44 * 4), b = new Float32Array(44 * 4);
    for (let i = 0; i < 44; i++) {
      let x0, y0, x1, y1, larg, ampl, courbe, genre;
      if (i < 28) {                             // sept fronces par coin
        const c = i % 4, k = Math.floor(i / 4), cx = c % 2 ? 1 : -1, cy = c < 2 ? 1 : -1;
        x0 = cx * (AI - 0.045); y0 = cy * (BI - 0.055);
        const an = Math.atan2(-cy * 1.15, -cx) + (k - 3) * 0.27 + (r() - 0.5) * 0.18;
        const lo = (k % 2 ? 0.34 : 0.62) + 0.28 * r();
        x1 = x0 + Math.cos(an) * lo; y1 = y0 + Math.sin(an) * lo;
        larg = 0.019 + 0.012 * r(); ampl = (k % 2 ? -0.6 : 1) * (0.028 + 0.020 * r()); courbe = (r() - 0.5) * 0.10; genre = 0;
      } else if (i < 36) {                      // fronces courtes le long des côtés, là où la soudure tire
        const cote = i % 2 ? 1 : -1, y = -0.75 + 1.5 * ((i - 28) / 7) + (r() - 0.5) * 0.15;
        x0 = cote * (AI - 0.09); y0 = y * BI; const an = (cote > 0 ? Math.PI : 0) + (r() - 0.5) * 1.1, lo = 0.13 + 0.17 * r();
        x1 = x0 + Math.cos(an) * lo; y1 = y0 + Math.sin(an) * lo;
        larg = 0.016 + 0.012 * r(); ampl = (r() < 0.5 ? -1 : 1) * (0.012 + 0.010 * r()); courbe = (r() - 0.5) * 0.05; genre = 0;
      } else {                                  // grands creux mous
        x0 = (r() - 0.5) * 1.4 * AI; y0 = (r() - 0.65) * 1.5 * BI;
        const an = 0.6 + r() * 2.0, lo = 0.35 + 0.55 * r();
        x1 = x0 + Math.cos(an) * lo; y1 = y0 + Math.sin(an) * lo;
        larg = 0.07 + 0.06 * r(); ampl = (i % 2 ? 1 : -1) * (0.010 + 0.012 * r()); courbe = (r() - 0.5) * 0.28; genre = 1;
      }
      a.set([x0, y0, x1, y1], i * 4); b.set([larg, ampl, courbe, genre], i * 4);
    }
    return { a, b };
  }

  /* les graduations du thermomètre, peintes une fois par orientation */
  function graduations(vertical, demi) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * 0.34 / (2 * (demi + 0.09)));
    const g = c.getContext('2d'), W = c.width, Ht = c.height;
    const u = (x) => (x / (2 * (demi + 0.09)) + 0.5) * W, x0 = -demi + 0.27, x1 = demi - 0.06;
    g.strokeStyle = g.fillStyle = '#fff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 ' + Math.round(Ht * 0.25) + 'px "Voyages Sans", system-ui, sans-serif';
    for (let t = 10; t <= 70; t += 2) {
      const x = u(x0 + (x1 - x0) * (t - 10) / 60), fort = t % 10 === 0;
      g.lineWidth = fort ? 4 : 2;
      g.beginPath(); g.moveTo(x, Ht * 0.34); g.lineTo(x, Ht * (fort ? 0.17 : 0.25)); g.stroke();
      if (fort && t < 70) {
        g.save(); g.translate(x, Ht * 0.77); if (vertical) g.rotate(Math.PI / 2); g.fillText(String(t), 0, 0); g.restore();
      }
    }
    g.save(); g.translate(u(x1 - 0.01), Ht * 0.77); if (vertical) g.rotate(Math.PI / 2); g.fillText('°C', 0, 0); g.restore();
    return c;
  }

  function creer(o) {
    let C = o.C;
    const { hote, ctx, textures, toile } = o;
    const N = CR.noyau, canvas = toile.canvas;
    let sim, pF, pA, pV, forme, aig, grad = null, gradCle = '';
    let phase = 'liquide', temps = 0, acc = 0, sale = true, dim = null, mg = { haut: 0, bas: 0 }, cam = null;
    let temp = 20, cible = 20, solide = 0, solideAvant = 0, tMes = 0, calme = 0, declic = 0, onde = 0, thermique = false, uTherm = 0, eau = 0, tPhase = 0, actif = true;
    let auto = true, vitesse = 1, repos = 0, depuisPrise = 0, rattrapage = 0;
    let sonde = null;
    const doigt = { id: null, x: 0, y: 0, cx: 0, cy: 0, v: 0, force: 0, veut: 0 };
    const bulle = { x: 0.34, y: BI - 0.27, vx: 0, vy: 0 };

    const etiquette = N.el('div', 'cr-etiquette cr-cuve-etiquette cr-poche-etiquette'); etiquette.hidden = true; hote.appendChild(etiquette);
    const ici = N.el('div', 'cr-etiquette cr-cuve-etiquette cr-poche-sonde'); ici.hidden = true; hote.appendChild(ici);

    const centreDisque = () => [(DISQUE[0] / (2 * AI) + 0.5) * S, (DISQUE[1] / (2 * BI) + 0.5) * Lg];

    function regleSim() {
      const p = sim.p;
      p.symetrie = 2; p.delta = 0.09; p.K = 1.02; p.eps = 0.0095; p.dt = 0.00024; p.bruit = 0.045;
      p.bain = -0.12; p.rappel = 0.03; p.rappelSol = 0; p.fonte = 0; p.radial = centreDisque(); p.isole = 1;
    }
    function monter() {
      sim = CR.cuveSim.creer(C, { l: S, h: Lg, boite: { cx: S / 2, cy: Lg / 2, hx: S / 2 - 1, hy: Lg / 2 - 1, coin: RI * S / 2 } });
      pF = C.programme(null, FS_FORME(), 'poche-forme');
      pA = C.programme(null, FS_AIG(), 'poche-aiguilles');
      pV = C.programme(null, FS_VUE(), 'poche-vue');
      forme = C.cible(512, 652, { format: 'rgba16f', filtre: 'lineaire' });
      aig = C.cible(S * 2, Lg * 2, { format: 'rgba16f', filtre: 'lineaire' });
      const P = plis();
      C.passe(pF, forme, { uPli: P.a, uPli2: P.b });
      regleSim();
      sim.vider(0);
      sale = true; grad = null; gradCle = '';
    }

    function liquide() {
      sim.vider(0); regleSim(); rattrapage = 0;
      phase = 'liquide'; solide = 0; solideAvant = 0; calme = 0; temp = 20; cible = 20; eau = 0; acc = 0; sale = true; tPhase = 0; declic = 0;
      ctx.son.continu('crepite', 0);
      ctx.emettre('reglages');
    }

    function clic() {
      if (phase !== 'liquide') return;
      phase = 'prise'; tPhase = 0; calme = 0; regleSim();
      const [cx, cy] = centreDisque();
      const rc = RD * S / 2 + 3;
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2 + 0.23;
        sim.evenement({ germe: true, x: cx + Math.cos(a) * rc, y: cy + Math.sin(a) * rc, r: 2.4, ori: a });
      }
      onde = 1;
      ctx.son.jouer('clic', { force: 1, pan: 0, hauteur: 0.7 });
      ctx.vibrer(22);
      ctx.emettre('action'); ctx.emettre('reglages');
    }

    function recharger() {
      if (phase === 'liquide' || phase === 'recharge' || phase === 'refroidit') { if (phase === 'liquide') ctx.toast('La poche est déjà liquide : presse la pastille.'); return; }
      phase = 'recharge'; tPhase = 0;
      ctx.son.jouer('eau', { force: 0.8 });
      ctx.emettre('reglages');
    }

    /* ── taille et caméra ── */
    const paysage = () => dim && dim.w > dim.h * 1.05;
    const matM = () => (paysage() ? [0, 1, -1, 0] : [1, 0, 0, 1]);      // monde → poche (colonnes)
    const matMi = () => (paysage() ? [0, -1, 1, 0] : [1, 0, 0, 1]);
    const versPoche = (w) => { const m = matM(); return [m[0] * w[0] + m[2] * w[1], m[1] * w[0] + m[3] * w[1]]; };
    const versMonde = (q) => { const m = matMi(); return [m[0] * q[0] + m[2] * q[1], m[1] * q[0] + m[3] * q[1]]; };
    function thermoLieu() {
      return paysage() ? [BE + 0.42, 0, AE - 0.14, Math.PI / 2] : [0, -BE - 0.40, AE - 0.14, 0];
    }
    function points() {
      const [tx, ty, tl, ta] = thermoLieu();
      const a = paysage() ? BE : AE, b = paysage() ? AE : BE, pts = [];
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) pts.push([sx * (a + 0.02), sy * (b + 0.02), 0.05]);
      for (const s of [-1, 1]) for (const t of [-1, 1]) pts.push([tx + Math.cos(ta) * s * (tl + 0.1) - Math.sin(ta) * t * 0.19, ty + Math.sin(ta) * s * (tl + 0.1) + Math.cos(ta) * t * 0.19, 0]);
      return pts;
    }
    function taille(d, marges) {
      dim = d; mg = marges || mg; cam = null;
    }
    function graduer() {
      const cle = paysage() ? 'v' : 'h';
      if (cle === gradCle && grad) return;
      if (grad) C.liberer(grad);
      grad = C.texture(0, 0, { source: graduations(paysage(), thermoLieu()[2]), flipY: true });
      gradCle = cle;
    }

    function uniformes(c, w, h) {
      return {
        uForme: forme, uAig: aig, uS: sim.etat, uBois: textures.bois, uGrad: grad, uAvecBois: textures.bois ? 1 : 0,
        uRes: [w, h], uCentre: c.centre, uFoc: c.foc, uT: temps, uTherm, uOeil: c.oeil, uDroite: c.droite, uHaut: c.haut, uAvant: c.avant,
        uM: matM(), uMi: matMi(), uDoigt: [doigt.cx, doigt.cy, doigt.force, 0], uOnde: onde, uDeclic: declic, uEau: eau, uTemp: temp,
        uThermo: thermoLieu(), uBulle: [bulle.x, bulle.y],
      };
    }

    function avancer(dt) {
      let cad = 0;
      const p = sim.p;
      if (phase === 'prise') cad = CADENCE;
      else if (phase === 'solide') { cad = 70; p.rappel = 0.55; p.rappelSol = 0; p.bain = -0.12; p.isole = 0; }
      else if (phase === 'recharge') { cad = 420; p.bain = 2.6; p.rappel = 0.9; p.fonte = 0.006; p.isole = 0; p.rappelSol = 0; }
      else if (phase === 'refroidit') { cad = 420; p.bain = -0.12; p.rappel = 9; p.fonte = 0; p.isole = 0; p.rappelSol = 0; }
      acc += Math.min(dt, 0.34) * cad * vitesse;
      const plafond = Math.max(4, Math.ceil(cad * vitesse * 0.34));
      let n = Math.min(plafond, Math.floor(acc));
      acc = Math.min(acc - n, plafond);
      if (phase === 'prise' && rattrapage > sim.pas) n = Math.max(n, Math.min(48, rattrapage - sim.pas));
      if (n > 0) { sim.avancer(n); sale = true; }
    }

    function suivre(dt) {
      tPhase += dt; repos += dt;
      depuisPrise = phase === 'solide' ? depuisPrise + dt : 0;
      if (auto && phase === 'solide' && depuisPrise > 14 && repos > 40) recharger();
      if ((tMes += dt) > 0.3 && phase !== 'liquide') {
        const m = sim.mesurerBientot();
        if (m) {
        solide = m.solide;
        const v = Math.max(0, solide - solideAvant) / tMes; solideAvant = solide;
        cible = 20 + 34 * Math.max(0, Math.min(1.04, m.T / 0.95));
        if (phase === 'recharge') cible = 20 + 34 * Math.max(0, m.T / 1);
        calme = v < 0.004 ? calme + tMes : 0;
        ctx.son.continu('crepite', phase === 'prise' ? Math.min(1, v * 6) : 0);
        if (phase === 'prise' && (solide > 0.985 || (calme > 2.5 && solide > 0.5))) { phase = 'solide'; tPhase = 0; ctx.emettre('reglages'); }
        else if (phase === 'recharge' && solide < 0.004 && m.T > 1.3) { phase = 'refroidit'; tPhase = 0; }
        else if (phase === 'refroidit' && m.T < 0.05) liquide();
        tMes = 0;
        }
      }
      temp += (cible - temp) * Math.min(1, dt / 0.9);
      declic += ((phase === 'prise' || phase === 'solide' ? 1 : 0) - declic) * Math.min(1, dt * 26);
      onde = Math.max(0, onde - dt * 1.1);
      eau += ((phase === 'recharge' ? 1 : 0) - eau) * Math.min(1, dt * 2);
      uTherm += ((thermique ? 1 : 0) - uTherm) * Math.min(1, dt * 7);
      // le creux du doigt et sa détente molle
      const veut = doigt.id !== null && phase !== 'solide' ? 1 : 0;
      doigt.v += ((veut - doigt.force) * 190 - doigt.v * 13) * Math.min(dt, 0.033);
      doigt.force += doigt.v * Math.min(dt, 0.033);
      if (Math.abs(doigt.force) < 0.002 && !veut) { doigt.force = 0; doigt.v = 0; }
      doigt.cx += (doigt.x - doigt.cx) * Math.min(1, dt * 30); doigt.cy += (doigt.y - doigt.cy) * Math.min(1, dt * 30);
      // la bulle fuit le doigt et remonte, tant que le liquide est là
      if (phase === 'liquide' || phase === 'refroidit') {
        const h = Math.min(dt, 0.033);
        let fx = (0.34 + 0.02 * Math.sin(temps * 0.6) - bulle.x) * 5, fy = (BI - 0.27 + 0.012 * Math.sin(temps * 0.83) - bulle.y) * 5;
        const dx = bulle.x - doigt.cx, dy = bulle.y - doigt.cy, d = Math.hypot(dx, dy);
        if (doigt.id !== null && d < 0.6) { fx += dx / (d + 0.05) * (0.6 - d) * 16; fy += dy / (d + 0.05) * (0.6 - d) * 16; }
        bulle.vx += (fx - bulle.vx * 2.6) * h; bulle.vy += (fy - bulle.vy * 2.6) * h;
        bulle.x = Math.max(-AI + 0.2, Math.min(AI - 0.2, bulle.x + bulle.vx * h));
        bulle.y = Math.max(-BI + 0.2, Math.min(BI - 0.2, bulle.y + bulle.vy * h));
      }
    }

    /* la sonde : là où le doigt touche, ce qu'il y a et à quelle température */
    function sonder() {
      const s = sonde;
      const m = sim.sonder((s.q[0] / (2 * AI) + 0.5) * S, (s.q[1] / (2 * BI) + 0.5) * Lg);
      const solide = m.phi > 0.5;
      const T = phase === 'liquide' ? 20 : 20 + 34 * Math.max(0, Math.min(phase === 'recharge' ? 2.2 : 1.04, m.T / 0.93));
      ici.innerHTML = '<b>' + (solide ? 'Aiguilles' : 'Liquide') + ' · ' + virgule(T) + ' °C</b><small>' + (solide ? 'acétate de sodium cristallisé' : (phase === 'liquide' ? 'en attente, prêt à prendre' : 'pas encore atteint par le front')) + '</small>';
    }
    function majSonde(dt) {
      if (!sonde) { ici.hidden = true; return; }
      sonde.age += dt; sonde.relu -= dt;
      if (sonde.age > 3.5 && doigt.id === null) { sonde = null; ici.hidden = true; return; }
      if (sonde.relu <= 0) { sonde.relu = 0.3; sonder(); }
      ici.hidden = false;
      if (!cam) return;
      const e = cam.voir([...versMonde(sonde.q), 0.3]);
      ici.style.left = Math.max(100, Math.min(dim.w / dim.k - 100, e[0] / dim.k)) + 'px';
      ici.style.top = Math.max(mg.haut + 4, e[1] / dim.k - 74) + 'px';
    }

    function dire() {
      const nom = { liquide: 'liquide, bien sous 58 °C', prise: 'ça cristallise', solide: 'prise : elle rend sa chaleur', recharge: 'dans l’eau chaude', refroidit: 'elle refroidit, liquide' }[phase];
      const txt = '<b>' + virgule(temp) + ' °C</b><small>' + nom + '</small>';
      if (etiquette._txt !== txt) { etiquette.innerHTML = etiquette._txt = txt; }
      etiquette.hidden = false;
      if (!cam) return;
      const [tx, ty, tl] = thermoLieu();
      const p = paysage() ? cam.voir([tx, ty - tl - 0.12, 0]) : cam.voir([tx, ty - 0.2, 0]);
      etiquette.style.left = Math.max(90, Math.min(dim.w / dim.k - 90, p[0] / dim.k)) + 'px';
      etiquette.style.top = Math.min(dim.h / dim.k - mg.bas - 44, p[1] / dim.k + 6) + 'px';
    }

    function image(dt, t, muet) {
      if (!actif || !dim) return;
      temps = t;
      if (dt > 0) { avancer(dt); suivre(dt); }
      if (sale) { C.passe(pA, aig, { uS: sim.etat, uPas: sim.pas, uCentreC: centreDisque() }); sale = false; }
      graduer();
      if (!cam) cam = CR.cuveRendu.camera(dim.w, dim.h, { haut: mg.haut, bas: mg.bas + 40 }, dim.k, points(), 0.2);
      majSonde(dt);
      if (!muet) C.passe(pV, null, uniformes(cam, dim.w, dim.h));
      dire();
    }

    /* ── gestes ── */
    const viser = (p) => versPoche(cam.viser(p[0] * dim.k, p[1] * dim.k, 0.25));
    function bas(id, p) {
      if (!cam) return;
      repos = 0;
      const q = viser(p);
      if (Math.hypot(q[0] - DISQUE[0], q[1] - DISQUE[1]) < RD * 1.7 && phase === 'liquide') {
        clic();
        doigt.id = id; doigt.x = doigt.cx = q[0]; doigt.y = doigt.cy = q[1];
        return;
      }
      if (Math.abs(q[0]) > AI || Math.abs(q[1]) > BI) return;
      doigt.id = id; doigt.x = doigt.cx = q[0]; doigt.y = doigt.cy = q[1];
      sonde = { q: [q[0], q[1]], age: 0, relu: 0 };
      if (phase === 'solide') { ctx.son.jouer('touche', { force: 0.3, hauteur: 0.3 }); }
      else { onde = Math.max(onde, 0.5); ctx.son.jouer('eau', { force: 0.25, hauteur: 0.3 }); }
    }
    function bouge(id, p) {
      if (doigt.id !== id || !cam) return;
      const q = viser(p);
      const d = Math.hypot(q[0] - doigt.x, q[1] - doigt.y);
      doigt.x = Math.max(-AI, Math.min(AI, q[0])); doigt.y = Math.max(-BI, Math.min(BI, q[1]));
      repos = 0; if (sonde) { sonde.q = [doigt.x, doigt.y]; sonde.age = 0; if (sonde.relu > 0.1) sonde.relu = 0.1; }
      if (phase !== 'solide') onde = Math.min(1, onde + d * 0.6);
    }
    function haut(id) { if (doigt.id === id) { doigt.id = null; if (phase !== 'solide') onde = Math.max(onde, 0.6); } }

    monter();

    return {
      taille, image, bas, bouge, haut,
      declencher: clic,
      actif(oui) { actif = !!oui; if (!oui) { ctx.son.continu('crepite', 0); doigt.id = null; etiquette.hidden = true; ici.hidden = true; sonde = null; } },
      attendre(s) { repos += s; depuisPrise += s; },
      recommencer: liquide,
      /* une seule commande à l'écran : la chaleur tant qu'elle prend, l'eau chaude une fois prise */
      actions: () => (phase === 'liquide' || phase === 'prise' ? [{ id: 'thermique', nom: 'Chaleur', actif: thermique }] : [{ id: 'recharger', nom: 'Eau chaude', actif: phase !== 'solide' }]),
      action(id) { if (id === 'recharger') recharger(); else if (id === 'thermique') thermique = !thermique; },
      reglages: () => [
        { cle: 'chaleur', nom: 'Voir la chaleur', type: 'bascule', valeur: thermique, groupe: 'matiere' },
        { cle: 'vitesse', nom: 'Le temps', type: 'curseur', min: 0.25, max: 2, pas: 0.25, valeur: vitesse, unite: '×', groupe: 'temps' },
        { cle: 'auto', nom: 'Recharger seule quand on la laisse', type: 'bascule', valeur: auto, groupe: 'temps' },
      ],
      regler(cle, v) { if (cle === 'vitesse') vitesse = +v; else if (cle === 'auto') auto = !!v; else if (cle === 'chaleur') thermique = !!v; },
      legende() {
        if (phase === 'liquide' || phase === 'refroidit') return { titre: 'Liquide, et pourtant trop froid', texte: 'De l’acétate de sodium dans son eau, resté liquide sous son point de fusion. Presse la pastille de métal.' };
        if (phase === 'recharge') return { titre: 'Recharge', texte: 'L’eau chaude refait fondre les cristaux ; en refroidissant, la solution reste liquide.' };
        return { titre: 'La chaleur vient du front', texte: 'Des aiguilles partent de la pastille ; en se figeant, la solution rend la chaleur gardée en réserve.' };
      },
      etat: () => ({ phase, vitesse, auto, pas: sim.pas }),
      restaurer(e) {
        if (!e) return;
        if (e.vitesse) vitesse = e.vitesse;
        if (e.auto !== undefined) auto = !!e.auto;
        liquide();
        if (e.phase === 'prise' || e.phase === 'solide') {
          clic();
          rattrapage = Math.min(e.pas || 0, 9000); declic = 1; sale = true;
        }
      },
      forcer(n) {
        const p = sim.p;
        while (n > 0) { const k = Math.min(n, 100); sim.avancer(k); n -= k; }
        sale = true; declic = phase === 'liquide' ? 0 : 1; tMes = 1; p.radial = centreDisque();
        const m = sim.mesurer(); solide = m.solide; solideAvant = solide;
        cible = temp = 20 + 34 * Math.max(0, Math.min(1.04, m.T / 0.95));
      },
      plaque() {
        const d = sim.lireTout(), n = S, y0 = Lg - n;
        const ep = new Float32Array(n * n), or = new Float32Array(n * n), ag = new Float32Array(n * n);
        let vide = true;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const s = ((y0 + n - 1 - y) * S + x) * 4, i = y * n + x;
          if (d[s] <= 0.5) continue;
          vide = false;
          const age = d[s + 3] < 0 ? 0 : d[s + 3] / Math.max(1, sim.pas);
          ep[i] = d[s] * (0.9 - 0.4 * age); or[i] = (((d[s + 2] % Math.PI) + Math.PI) % Math.PI) / Math.PI; ag[i] = age;
        }
        if (vide) return null;
        return N.plaqueCreer({ type: 'cuve', nom: 'Aiguilles de la chaufferette', graine: sim.pas, l: n, h: n, epaisseur: ep, orientation: or, age: ag, etat: { v: 1, banc: 'cuve', reg: { scene: 'poche' }, poche: { phase, pas: sim.pas } } });
      },
      photo(largeur) {
        const w = Math.max(64, Math.round(largeur || 1600)), h = Math.max(64, Math.round(w * dim.h / dim.w));
        const cib = C.cible(w, h, { format: 'rgba8' });
        const c = CR.cuveRendu.camera(w, h, { haut: 0, bas: 0 }, w / dim.w * dim.k, points(), 0.2);
        C.passe(pV, cib, uniformes(c, w, h));
        const px = C.lire(cib); C.liberer(cib);
        return Promise.resolve(CR.cuveRendu.enCanevas(px, w, h));
      },
      perdu() { sim = null; },
      restaure() { const ph = phase; monter(); if (ph === 'prise' || ph === 'solide') { phase = 'liquide'; clic(); } else phase = 'liquide'; },
      detruire() { etiquette.remove(); ici.remove(); },
      mesures: () => ({ phase, pas: sim.pas, solide: sim.mesurer().solide, temp: Math.round(temp * 10) / 10 }),
    };
  }

  /* pour les compiler d'avance (ceux du calcul sont déjà là : la cuve a le même) */
  const programmes = () => [[null, FS_FORME(), 'poche-forme'], [null, FS_AIG(), 'poche-aiguilles'], [null, FS_VUE(), 'poche-vue']];
  CR.poche = { creer, programmes };
})(window.CR);

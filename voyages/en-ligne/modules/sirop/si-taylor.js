/* La Lettre dans le sirop · la matière entre deux cylindres (expérience de G. I. Taylor), sans dessin de scène ni DOM.

   Cinématique exacte. Le cylindre du centre (rayon R1) a tourné de l'angle phi, celui du dehors (R2) est fixe. À très faible
   nombre de Reynolds, vθ = A r + B/r : un élément de liquide parti de l'angle ψ se trouve à θ = ψ + phi · w(r), avec
       w(r) = R1² / (R2² - R1²) · (R2²/r² - 1)        (w = 1 au centre, 0 au bord)
   On garde l'encre dans les coordonnées de la MATIÈRE (r, ψ) : tourner ne touche donc à rien, le retour est exact par
   construction. L'image se fait par lecture inverse, en intégrant chaque pixel le long du cisaillement (moyennes
   préparées dans le seul sens ψ) : les filaments restent nets, à la loupe comme de loin.

   Couches. Une encre posée après quelques tours serait hachée si on la rangeait dans le repère du départ : chaque couche
   garde l'angle phi0 auquel elle a été posée. Trois couches au plus ; au-delà, les deux plus proches sont réunies.

   Diffusion vraie, irréversible : dans le repère de la matière, la marche au hasard s'accumule en trois nombres
   (∫D dt, ∫Dφ dt, ∫Dφ² dt) qui donnent la covariance exacte du flou, cisaillement compris (approximation : coefficients
   constants à l'échelle du flou). Le flou est « cuit » dans la matière dès qu'il dépasse une fraction de case.

   Dérangement au doigt : la matière est déplacée d'un champ borné et lisse, à l'angle présent. C'est une approximation
   (pas un écoulement de Stokes complet), mais la matière elle-même bouge : tourner à l'envers ne répare pas. */
(function (SI) {
  'use strict';
  const N = SI.noyau, TAU = Math.PI * 2;
  const R1 = 0.40, R2 = 1.0, K = R1 * R1 / (R2 * R2 - R1 * R1);
  const w = (r) => K * (R2 * R2 / (r * r) - 1), dw = (r) => -2 * K * R2 * R2 / (r * r * r);
  const COUCHES = 3;

  const COMMUN = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define TAU 6.283185307179586
const float R1 = ${R1.toFixed(4)}, R2 = ${R2.toFixed(4)}, K = ${K.toFixed(9)};
float tw(float r){ return K * (R2 * R2 / (r * r) - 1.); }
float tdw(float r){ return -2. * K * R2 * R2 / (r * r * r); }
in vec2 vUv; out vec4 o;
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
/* ce que laisse une plume : jamais la même quantité, des veines, un grain de pigment (c'est de la matière : le sirop l'étirera avec le reste) */
float charge(vec2 p){
  vec2 w = vec2(br(p * 8. + 3.), br(p * 8. + 17.)) - .5; float a = br(p * 5.3 + w * 1.6 + 7.), b = br(p * 24. + w * 9.), c = br(p * 88. + w * 26.), g = br(p * 260.);
  return max(.20, .34 + .88 * smoothstep(.18, .86, a) + 1.45 * (b - .47) + .42 * (c - .5)) + .40 * g * g * g * g;
}
vec2 bavure(vec2 p){ return (vec2(br(p * 62.), br(p * 62. + 31.)) - .5) * .0019 + (vec2(br(p * 170. + 5.), br(p * 170. + 67.)) - .5) * .0010; }
`;
  /* niveaux : 0 dans sa texture, 1 3 5 7 dans l'impaire, 2 4 6 dans la paire (largeur divisée par 2^k, hauteur entière) */
  const abscisse = (W, k) => { let x = 1; for (let i = k & 1 ? 1 : 2; i < k; i += 2) x += (W >> i) + 2; return x; };

  const FS = {
    /* une image du plan (canevas : rouge, vert, bleu = trois encres au choix) devient de la matière */
    imprimer: COMMUN + `
uniform sampler2D uImg; uniform float uDphi, uDemi; uniform mat3x4 uMel; uniform vec2 uH;
void main(){
  vec3 s = vec3(0.), l = vec3(0.), h = vec3(0.); vec2 p;
  for (int k = 0; k < 4; k++){
    vec2 u = vUv + (vec2(float(k & 1), float(k >> 1)) - .5) * .5 * uH;
    float r = mix(R1, R2, u.y), th = u.x * TAU + uDphi * tw(r);
    p = r * vec2(cos(th), sin(th)); vec2 q = (p + bavure(p)) / (2. * uDemi) + .5; q.y = 1. - q.y;
    s += textureLod(uImg, q, 0.).rgb; l += textureLod(uImg, q, 2.5).rgb; h += textureLod(uImg, q, 3.7).rgb;
  }
  s *= .25; l *= .25; h *= .25;
  /* bord plus chargé que le milieu, et un peu d'encre qui a filé dans le sirop autour du trait */
  vec3 m = max(max(s, h), 1e-3), c = s * (.72 + 1.05 * (1. - smoothstep(.45, .93, l / m))) * charge(p) + h * h * .26 * smoothstep(.42, .75, br(p * 34. + 11.));
  o = uMel * c;
}`,
    /* un bout de trait : un disque d'encre promené de A à B laisse la longueur de sa corde (les bouts s'additionnent sans raccord,
       et là où la plume repasse, l'encre s'ajoute vraiment) ; ou une goutte. Tous les bouts d'un geste partent en un seul appel. */
    trait: COMMUN.replace('in vec2 vUv;', 'in vec2 vUv; flat in vec4 vSeg, vEncre, vRay;') + `
uniform float uDphi, uCharge;
float corde(float x, float y, float L, float R){ float d2 = R * R - y * y; if (d2 <= 0.) return 0.; float h = sqrt(d2); return max(0., min(L, x + h) - max(0., x - h)) / (2. * R); }
void main(){
  float r = mix(R1, R2, vUv.y), th = vUv.x * TAU + uDphi * tw(r); vec2 p = r * vec2(cos(th), sin(th));
  float c;
  if (vRay.z > .5){
    vec2 q = p - vSeg.xy; float a = atan(q.y, q.x), d = length(q) / (vRay.x * (1. + .030 * sin(a * 3. + vSeg.x * 40.) + .018 * sin(a * 5. + vSeg.y * 60.)));
    c = (1. - smoothstep(.90, 1.02, d)) * (.52 + .62 * sqrt(max(0., 1. - d * d)) + .34 * pow(abs(min(d, 1.)), 6.));           // une goutte : une petite bille, plus épaisse au cœur
  } else {
    vec2 ab = vSeg.zw - vSeg.xy; float L = length(ab); vec2 t = ab / max(L, 1e-6), q = p + bavure(p) * uCharge - vSeg.xy;
    float x = dot(q, t), y = q.x * t.y - q.y * t.x, R = mix(vRay.x, vRay.y, clamp(x / max(L, 1e-6), 0., 1.)), q2 = y * y / (R * R);
    c = corde(x, y, L, R) * (.72 + .95 * q2 * q2 * q2) / sqrt(max(1. - q2, 0.) + .06) * smoothstep(0., min(.0030, R * .7), R - abs(y))          // trait plein, plus chargé au bord
      + corde(x, y, L, R * 1.45) * .11 * smoothstep(.42, .75, br(p * 34. + 11.));
  }
  if (c <= 0.) discard;
  o = vEncre * c * mix(1., charge(p), uCharge);
}`,
    /* dérangement : la matière présente en p venait de p - d·g ; lecture à plusieurs sous-rangs contre le hachage */
    deranger: COMMUN + `
uniform sampler2D uT; uniform float uDphi, uRayon; uniform vec2 uC, uD, uH;
void main(){
  vec4 s = vec4(0.); float loin = 1.;
  for (int k = 0; k < 4; k++){
    float r = mix(R1, R2, clamp(vUv.y + (float(k) - 1.5) * .25 * uH.y, 0., 1.)), th = vUv.x * TAU + uDphi * tw(r);
    vec2 p = r * vec2(cos(th), sin(th)); float q = length(p - uC) / uRayon;
    if (q < 1.){ float g = 1. - q * q; loin = 0.; p -= uD * g * g; }
    float r0 = clamp(length(p), R1, R2), t0 = atan(p.y, p.x);
    if (q >= 1.) t0 = th;
    s += texture(uT, vec2((t0 - uDphi * tw(r0)) / TAU, (r0 - R1) / (R2 - R1)));
  }
  if (loin > .5) o = texelFetch(uT, ivec2(gl_FragCoord.xy), 0); else o = s * .25;
}`,
    /* diffusion, 1 : dans le sens ψ (étalement par le cisaillement qui a varié, plus la diffusion azimutale) */
    flouPsi: COMMUN + `
uniform sampler2D uT; uniform vec3 uTau; uniform vec2 uH;
void main(){
  float r = mix(R1, R2, vUv.y), d = tdw(r), v = 2. * (d * d * max(uTau.z - uTau.y * uTau.y / max(uTau.x, 1e-20), 0.) + uTau.x / (r * r));
  float sg = sqrt(v) / (TAU * uH.x), pas = max(1., sg * 3.2 / 8.); vec4 s = vec4(0.); float q = 0.;
  for (int i = -8; i <= 8; i++){ float x = float(i) * pas, k = exp(-.5 * x * x / max(sg * sg, 1e-4)); s += k * texture(uT, vUv + vec2(x * uH.x, 0.)); q += k; }
  o = s / q;
}`,
    /* diffusion, 2 : dans la direction radiale d'alors, qui est oblique dans le repère de la matière ; interpolation cubique en ψ */
    flouR: COMMUN + `
uniform sampler2D uT; uniform vec3 uTau; uniform vec2 uH;
vec4 cub(float x, int y, int W){
  float f = floor(x - .5), t = x - .5 - f; int i = int(f); vec4 a[4];
  for (int k = 0; k < 4; k++) a[k] = texelFetch(uT, ivec2(((i + k - 1) % W + W) % W, y), 0);
  float t2 = t * t, t3 = t2 * t;
  return max(vec4(0.), a[0] * (-.5 * t3 + t2 - .5 * t) + a[1] * (1.5 * t3 - 2.5 * t2 + 1.) + a[2] * (-1.5 * t3 + 2. * t2 + .5 * t) + a[3] * (.5 * t3 - .5 * t2));
}
void main(){
  ivec2 T = textureSize(uT, 0); int y = int(gl_FragCoord.y);
  float r = mix(R1, R2, vUv.y), m = uTau.y / max(uTau.x, 1e-20), h = (R2 - R1) * uH.y, sg = sqrt(2. * uTau.x) / h;
  vec4 s = vec4(0.); float q = 0.;
  for (int j = -5; j <= 5; j++){
    int yy = y + j; if (yy < 0) yy = -1 - yy; if (yy >= T.y) yy = 2 * T.y - 1 - yy;              // les parois réfléchissent
    float rr = mix(R1, R2, (float(yy) + .5) * uH.y), k = sg > .45 ? exp(-.5 * float(j * j) / (sg * sg)) : (j == 0 ? 1. - sg * sg : abs(j) == 1 ? .5 * sg * sg : 0.);
    if (k < 1e-4) continue; k *= rr;
    float dps = -m * (tw(rr) - tw(r)); s += k * cub(gl_FragCoord.x + dps / (TAU * uH.x), yy, T.x); q += k;
  }
  o = s / q;
}`,
    /* moyennes dans le sens ψ seulement */
    niveau: COMMUN + `
uniform sampler2D uT; uniform ivec2 uSrc, uDst;      // (abscisse, largeur)
vec4 l(int i, int y){ return texelFetch(uT, ivec2(uSrc.x + ((i % uSrc.y) + uSrc.y) % uSrc.y, y), 0); }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); int i = 2 * (p.x - uDst.x);
  o = .125 * (l(i - 1, p.y) + l(i + 2, p.y)) + .375 * (l(i, p.y) + l(i + 1, p.y)); }`,
    /* vers l'écran, ou vers toute grille plane : uLab envoie (x, y, 1) du pixel (-1..1) sur le plan de l'encre */
    voir: COMMUN + `
uniform sampler2D uT, uI, uP; uniform mat3 uLab; uniform float uDphi, uW, uFin; uniform vec4 uXi, uXp; uniform vec2 uTi, uTp; uniform vec2 uGrain;
vec4 lireN(float u, float v, float k){                     // niveau entier k ≥ 1
  bool imp = mod(k, 2.) > .5; float n = uW * exp2(-k), x = fract(u) * n;
  if (imp){ float a = k < 2. ? uXi.x : k < 4. ? uXi.y : k < 6. ? uXi.z : uXi.w; return texture(uI, vec2((a + x) * uTi.x, v)); }
  float a = k < 3. ? uXp.x : k < 5. ? uXp.y : uXp.z; return texture(uP, vec2((a + x) * uTp.x, v));
}
vec4 lire(float u, float v, float larg){                   // larg : largeur à moyenner, en cases
  float L = clamp(log2(max(larg, 1.)), 0., 6.999), k = floor(L), f = L - k;
  vec4 a = k < .5 ? texture(uT, vec2(u, v)) : lireN(u, v, k);
  return f < .02 ? a : mix(a, lireN(u, v, k + 1.), f);
}
vec4 cubique(vec2 uv){                                     // agrandissement doux (Catmull-Rom en 9 lectures)
  vec2 T = vec2(textureSize(uT, 0)), p = uv * T, c = floor(p - .5) + .5, f = p - c;
  vec2 w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w12 = w1 + w2, d = w2 / w12;
  vec2 a = (c - 1.) / T, b = (c + d) / T, e = (c + 2.) / T;
  return max(vec4(0.), texture(uT, a) * w0.x * w0.y + texture(uT, vec2(b.x, a.y)) * w12.x * w0.y + texture(uT, vec2(e.x, a.y)) * w3.x * w0.y
    + texture(uT, vec2(a.x, b.y)) * w0.x * w12.y + texture(uT, b) * w12.x * w12.y + texture(uT, vec2(e.x, b.y)) * w3.x * w12.y
    + texture(uT, vec2(a.x, e.y)) * w0.x * w3.y + texture(uT, vec2(b.x, e.y)) * w12.x * w3.y + texture(uT, e) * w3.x * w3.y);
}
void main(){
  vec3 h = uLab * vec3(vUv * 2. - 1., 1.); vec2 p = h.xy / h.z; float r = length(p), px = length(vec2(dFdx(r), dFdy(r)));
  px = max(px, 1e-6);
  float dedans = smoothstep(R1 - .5 * px, R1 + .5 * px, r) * (1. - smoothstep(R2 - .5 * px, R2 + .5 * px, r));
  if (dedans <= 0.){ o = vec4(0.); return; }
  float th = atan(p.y, p.x), cas = uW / TAU, s = abs(uDphi * tdw(clamp(r, R1, R2))) * px * cas;      // cases de ψ balayées par la hauteur d'un pixel
  float n = clamp(ceil(max(s, px * uGrain.y) / 1.6), 1., 7.), az = px / r * cas, larg = max(s / n * 1.15, az);
  vec4 c = vec4(0.);
  if (uFin > .5 && larg < 1.01 && n < 1.5){ float q = clamp(r, R1, R2); c = cubique(vec2((th - uDphi * tw(q)) / TAU, (q - R1) / (R2 - R1))); }
  else { for (float k = 0.; k < n; k++){
    float q = clamp(r + ((k + .5) / n - .5) * px, R1, R2);
    c += lire((th - uDphi * tw(q)) / TAU, (q - R1) / (R2 - R1), larg);
  } c /= n; }
  o = c * dedans;
}`,
  };

  const VS_TRAIT = `#version 300 es
in vec4 aBoite, aSeg, aRay, aEncre; out vec2 vUv; flat out vec4 vSeg, vEncre, vRay;
void main(){ vUv = mix(aBoite.xy, aBoite.zw, vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1))); vSeg = aSeg; vRay = aRay; vEncre = aEncre; gl_Position = vec4(vUv * 2. - 1., 0., 1.); }`;
  function creer(C, o) {
    o = o || {};
    const gl = C.gl, W = o.W || 4096, H = o.H || 640;
    let P = {}, couches = [], reste = [null, null], pile = [];
    const xi = [1, 3, 5, 7].map((k) => abscisse(W, k)), xp = [2, 4, 6].map((k) => abscisse(W, k));
    const Wi = xi[3] + (W >> 7) + 1, Wp = xp[2] + (W >> 6) + 1;
    const m = { W, H, R1, R2, w, dw, phi: 0, D: 0, version: 0, charge: 1 };
    const fmt = { repete: true };

    let lot = null;
    function programmes() { P = {}; for (const k in FS) P[k] = k === 'trait' ? C.programme(VS_TRAIT, FS[k], 'taylor : trait', ['aBoite', 'aSeg', 'aRay', 'aEncre']) : C.programme(null, FS[k], 'taylor : ' + k); lot = C.instances(16, [4, 4, 4, 4], 256, 4); }
    function plan() {   // un plan = quatre encres
      return { t: C.cible(W, H, fmt), i: C.cible(Wi, H, {}), p: C.cible(Wp, H, {}), sale: null, vide: true };
    }
    const nettoyer = (c) => { C.versCible(c); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
    function viderPlan(p) { [p.t, p.i, p.p].forEach(nettoyer); p.vide = true; p.sale = null; }
    function couche(phi0) {
      const c = pile.pop() || { plans: [plan(), null] };
      c.phi0 = phi0; c.tau = [0, 0, 0]; c.total = 0; c.plans.forEach((p) => p && viderPlan(p));
      couches.push(c); return c;
    }
    const planDe = (c, k) => { if (!c.plans[k]) { c.plans[k] = plan(); viderPlan(c.plans[k]); } return c.plans[k]; };
    const libre = (k) => reste[k] || (reste[k] = C.cible(W, H, fmt));

    /* ── zones salies (en cases) : seules leurs moyennes sont refaites ── */
    function salir(p, x0, x1, y0, y1) {
      y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(H, Math.ceil(y1)); x0 = Math.floor(x0); x1 = Math.ceil(x1);
      if (x1 - x0 >= W || x0 < 0 || x1 > W) { x0 = 0; x1 = W; }
      if (y1 <= y0) return;
      const s = p.sale; p.vide = false;
      p.sale = s ? [Math.min(s[0], x0), Math.max(s[1], x1), Math.min(s[2], y0), Math.max(s[3], y1)] : [x0, x1, y0, y1];
      m.version++;
    }
    function moyennes(p) {
      if (!p.sale) return;
      const [x0, x1, y0, y1] = p.sale; p.sale = null;
      gl.enable(gl.SCISSOR_TEST);
      for (let k = 1; k <= 7; k++) {
        const dst = k & 1 ? p.i : p.p, src = k === 1 ? p.t : k & 1 ? p.p : p.i, xd = abscisse(W, k), n = W >> k;
        let a = (x0 >> k) - 3, b = (x1 >> k) + 3; if (a < 1 || b > n - 1) { a = -1; b = n + 1; }
        gl.scissor(xd + a, y0, b - a, y1 - y0);
        C.passe(P.niveau, dst, { uT: src, uSrc: [k === 1 ? 0 : abscisse(W, k - 1), W >> (k - 1)], uDst: [xd, n] });
      }
      gl.disable(gl.SCISSOR_TEST);
    }

    /* ── couches ── */
    function coucheIci() {
      const c = couches.find((x) => Math.abs(m.phi - x.phi0) < 0.12); if (c) return c;
      const v = couches.find((x) => x.plans.every((p) => !p || p.vide)); if (v) { v.phi0 = m.phi; v.tau = [0, 0, 0]; v.total = 0; return v; }
      if (couches.length >= COUCHES) reunir();
      return couche(m.phi);
    }
    /* deux couches voisines n'en font plus qu'une (rangs relus un à un : la perte ne concerne que ces deux-là) */
    function reunir() {
      let a = 0, b = 1, e = Infinity;
      for (let i = 0; i < couches.length; i++) for (let j = i + 1; j < couches.length; j++) { const d = Math.abs(couches[i].phi0 - couches[j].phi0); if (d < e) { e = d; a = i; b = j; } }
      const A = couches[a], B = couches[b]; cuire(A); cuire(B);
      for (let k = 0; k < 2; k++) {
        const q = B.plans[k]; if (!q || q.vide) continue;
        const p = planDe(A, k); C.passe(P.reunir || (P.reunir = C.programme(null, COMMUN + `
uniform sampler2D uT; uniform float uD; uniform vec2 uH;
void main(){ vec4 s = vec4(0.); for (int j = -1; j <= 1; j++){ float r = mix(R1, R2, vUv.y + float(j) * .33 * uH.y); s += texture(uT, vec2(vUv.x + uD * tw(r) / TAU, vUv.y)); } o = s / 3.; }`, 'taylor : réunir')), p.t, { uT: q.t, uD: A.phi0 - B.phi0, uH: [1 / W, 1 / H] }, { melange: 'add' });
        salir(p, 0, W, 0, H);
      }
      couches.splice(b, 1); pile.push(B);
    }

    /* ── actions sur la matière, toujours à l'angle présent ── */
    const encre4 = (enc, q, k) => { const v = [0, 0, 0, 0]; if (k === 0 && enc < 4) v[enc] = q; if (k === 1 && enc === 4) v[0] = q; return v; };
    function zone(x0, y0, x1, y1, R, dphi) {     // boîte en cases d'un disque ou d'un segment
      const rs = [Math.hypot(x0, y0), Math.hypot(x1, y1)];
      const L = Math.hypot(x1 - x0, y1 - y0), ra = Math.max(R1, Math.min(...rs) - R - L * L), rb = Math.min(R2, Math.max(...rs) + R);
      if (rb <= ra) return null;
      const y = [(ra - R1) / (R2 - R1) * H - 2, (rb - R1) / (R2 - R1) * H + 2];
      const t0 = Math.atan2(y0, x0); let dt = Math.atan2(y1, x1) - t0; if (dt > Math.PI) dt -= TAU; if (dt < -Math.PI) dt += TAU;
      const e = Math.asin(Math.min(1, R / Math.max(0.05, Math.min(...rs)))) + 0.01;
      let a = Math.min(t0, t0 + dt) - e - Math.max(dphi * w(ra), dphi * w(rb)), b = Math.max(t0, t0 + dt) + e - Math.min(dphi * w(ra), dphi * w(rb));
      if (Math.min(...rs) < R1 * 0.7 || b - a > TAU * 0.9) return [0, W, y[0], y[1]];
      const d = Math.floor(a / TAU) * TAU; a = (a - d) / TAU * W; b = (b - d) / TAU * W;
      return [a, b, y[0], y[1]];      // b peut dépasser W : la zone passe la couture
    }
    function ciseaux(z) {
      const x0 = Math.max(0, Math.floor(z[0])), x1 = Math.min(W, Math.ceil(z[1])), y0 = Math.max(0, Math.floor(z[2])), y1 = Math.min(H, Math.ceil(z[3]));
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
    }
    /* S : [[x0, y0, x1, y1, Ra, Rb, encre, q, goutte?]…] */
    m.segments = (S) => {
      if (!S.length || !P.trait) return; const c = coucheIci(), dphi = m.phi - c.phi0;
      for (let k = 0; k < 2; k++) {
        lot.vider(); let zs = null, p = null;
        for (const s of S) {
          if ((s[6] === 4) !== (k === 1)) continue;
          const z = zone(s[0], s[1], s[2], s[3], Math.max(s[4], s[5]) * (s[8] ? 1.1 : 1.46) + 0.004, dphi); if (!z) continue; p = p || planDe(c, k);
          const y0 = Math.max(0, z[2]), y1 = Math.min(H, z[3]), e = encre4(s[6], s[7], k);
          for (const b of z[1] > W ? [[z[0], W], [0, z[1] - W]] : [[z[0], z[1]]]) { const i = lot.place(); lot.data.set([b[0] / W, y0 / H, b[1] / W, y1 / H, s[0], s[1], s[2], s[3], s[4], s[5], s[8] ? 1 : 0, 0, e[0], e[1], e[2], e[3]], i); }
          if (z[1] > W) { z[0] = 0; z[1] = W; }
          zs = zs ? [Math.min(zs[0], z[0]), Math.max(zs[1], z[1]), Math.min(zs[2], y0), Math.max(zs[3], y1)] : [z[0], z[1], y0, y1];
        }
        if (!zs) continue;
        lot.envoyer(); C.versCible(p.t); C.melange('add'); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); C.utiliser(P.trait, { uDphi: dphi, uCharge: m.charge }); lot.tirer(); gl.disable(gl.BLEND);
        salir(p, zs[0], zs[1], zs[2], zs[3]);
      }
    };
    m.goutte = (x, y, R, encre, q) => m.segments([[x, y, x, y, R, R, encre, q == null ? 1 : q, 1]]);
    /* img : canevas carré, le plan de -demi à +demi ; encres : [encre du rouge, du vert, du bleu], forces : [..] */
    m.imprimer = (img, encres, forces, demi) => {
      const c = coucheIci(), t = C.texture(0, 0, { source: img, mip: true });
      for (let k = 0; k < 2; k++) {
        if (!encres.some((e) => (e === 4) === (k === 1))) continue;
        const M = new Float32Array(12); encres.forEach((e, i) => { if (e >= 0) M.set(encre4(e, forces ? forces[i] : 1, k), i * 4); });
        const p = planDe(c, k); gl.useProgram(P.imprimer.p); gl.uniformMatrix3x4fv(P.imprimer.u.uMel, false, M);
        C.passe(P.imprimer, p.t, { uImg: t, uDphi: m.phi - c.phi0, uDemi: demi || 1, uH: [1 / W, 1 / H] }, { melange: 'add' });
        salir(p, 0, W, 0, H);
      }
      C.liberer(t);
    };
    /* pousse la matière de (dx, dy) autour de (x, y) ; le déplacement est borné au tiers du rayon, le champ reste inversible */
    m.deranger = (x, y, dx, dy, R) => {
      const l = Math.hypot(dx, dy), b = R * 0.33; if (l < 1e-5) return; if (l > b) { dx *= b / l; dy *= b / l; }
      for (const c of couches) for (let k = 0; k < 2; k++) {
        const p = c.plans[k]; if (!p || p.vide) continue;
        const dphi = m.phi - c.phi0, z = zone(x, y, x, y, R, dphi); if (!z) continue; if (z[1] > W) { z[0] = 0; z[1] = W; }
        const v = libre(0); ciseaux(z);
        C.passe(P.deranger, v, { uT: p.t, uDphi: dphi, uC: [x, y], uD: [dx, dy], uRayon: R, uH: [1 / W, 1 / H] });
        gl.disable(gl.SCISSOR_TEST);
        /* on recopie seulement la zone */
        const x0 = Math.max(0, Math.floor(z[0])), x1 = Math.min(W, Math.ceil(z[1])), y0 = Math.max(0, Math.floor(z[2])), y1 = Math.min(H, Math.ceil(z[3]));
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, v.f); gl.bindTexture(gl.TEXTURE_2D, p.t.t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x0, y0, x1 - x0, y1 - y0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
        salir(p, z[0], z[1], z[2], z[3]);
      }
    };

    /* ── diffusion ── D en (rayon de la cuve)² par seconde ; les trois sommes sont exactes pour phi variant linéairement sur le pas */
    m.diffuser = (dt, phiAvant) => {
      if (!(m.D > 0) || !(dt > 0)) return;
      for (const c of couches) {
        const a = (phiAvant == null ? m.phi : phiAvant) - c.phi0, b = m.phi - c.phi0, d = m.D * dt;
        c.tau[0] += d; c.tau[1] += d * (a + b) / 2; c.tau[2] += d * (a * a + a * b + b * b) / 3;
        const hr = (R2 - R1) / H, hp = TAU / W, r = 0.6, vr = 2 * c.tau[0] / (hr * hr);
        const vp = 2 * (dw(r) ** 2 * Math.max(0, c.tau[2] - c.tau[1] ** 2 / c.tau[0]) + c.tau[0] / (r * r)) / (hp * hp), v = Math.max(vr, vp * 0.35);
        if (v > Math.max(0.5, Math.min(3.4, 0.10 * c.total))) { c.total += v; cuire(c); }
      }
    };
    function cuire(c) {
      if (!(c.tau[0] > 0)) return;
      if (m.surCuisson) m.surCuisson(c.phi0, c.tau);
      for (let k = 0; k < 2; k++) {
        const p = c.plans[k]; if (!p || p.vide) continue;
        const v = libre(0), u = { uT: p.t, uTau: c.tau, uH: [1 / W, 1 / H] };
        C.passe(P.flouPsi, v, u); C.passe(P.flouR, p.t, Object.assign(u, { uT: v }));
        salir(p, 0, W, 0, H);
      }
      c.tau = [0, 0, 0];
    }
    m.cuire = () => couches.forEach(cuire);
    /* refait subir une diffusion notée au journal : en tranches, car un flou ne s'étend qu'à quelques rangs à la fois (les covariances s'ajoutent) */
    m.subir = (phi0, tau) => {
      const c = couches.find((x) => Math.abs(x.phi0 - phi0) < 1e-3); if (!c || !(tau[0] > 0)) return;
      const hr = (R2 - R1) / H, hp = TAU / W, vr = 2 * tau[0] / (hr * hr), vp = 2 * (dw(R1 + 0.1) ** 2 * Math.max(0, tau[2] - tau[1] ** 2 / tau[0]) + tau[0] / 0.25) / (hp * hp), n = Math.min(400, Math.max(1, Math.ceil(Math.max(vr / 2.6, vp / 60))));
      for (let i = 0; i < n; i++) { c.tau = tau.map((x) => x / n); cuire(c); }
    };

    /* ── image : concentrations sur une grille plane. lab : mat3 (colonnes) de (-1..1, -1..1, 1) vers le plan de l'encre ── */
    m.voir = (cibles, lab, fin, ajouter) => {
      for (let k = 0; k < 2; k++) {
        const c = cibles[k]; if (!c) continue;
        if (!ajouter) nettoyer(c);
        for (const q of couches) {
          const p = q.plans[k]; if (!p || p.vide) continue;
          moyennes(p);
          C.passe(P.voir, c, { uT: p.t, uI: p.i, uP: p.p, uLab: lab, uDphi: m.phi - q.phi0, uW: W, uFin: fin ? 1 : 0, uXi: xi, uXp: xp.concat(0), uTi: [1 / Wi, 1 / H], uTp: [1 / Wp, 1 / H], uGrain: [0, H / (R2 - R1)] }, { melange: 'add' });
        }
      }
    };
    m.aPermanganate = () => couches.some((c) => c.plans[1] && !c.plans[1].vide);

    m.vider = () => { while (couches.length) pile.push(couches.pop()); m.version++; };
    m.compte = () => ({ couches: couches.length, phi0: couches.map((c) => c.phi0), encre: couches.some((c) => c.plans.some((p) => p && !p.vide)), octets: (couches.length + pile.length) * (W + Wi + Wp) * H * 8 });
    m.couches = () => couches;
    m.lireMatiere = (i, k) => (couches[i] && couches[i].plans[k || 0] ? C.lire(couches[i].plans[k || 0].t) : null);
    m.ecrireMatiere = (donnees, k) => { const c = coucheIci(), p = planDe(c, k || 0); C.envoyer(p.t, donnees); salir(p, 0, W, 0, H); };   // essais
    m.restaurerContexte = () => { couches = []; pile = []; reste = [null, null]; programmes(); };
    m.detruire = () => {
      for (const c of couches.concat(pile)) for (const p of c.plans) if (p) [p.t, p.i, p.p].forEach((x) => C.liberer(x));
      reste.forEach((x) => C.liberer(x)); C.liberer(lot); for (const k in P) C.liberer(P[k]); couches = []; pile = [];
    };
    programmes();
    return m;
  }

  const programmes = () => Object.keys(FS).map((k) => (k === 'trait' ? [VS_TRAIT, FS[k], 'taylor : trait', ['aBoite', 'aSeg', 'aRay', 'aEncre']] : [null, FS[k], 'taylor : ' + k]));
  SI.taylor = { programmes, creer, R1, R2, w, dw };
})(window.SI);

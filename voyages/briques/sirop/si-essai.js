/* La Lettre dans le sirop · champ d'encre d'essai : une allée de Kármán calculée (rangées de tourbillons autour d'un
   galet), où chaque point remonte son trajet jusqu'au râteau d'injecteurs. Sert à la presse quand aucune cuve ne lui
   en donne un. Potentiel d'une rangée infinie de tourbillons (H. Lamb, Hydrodynamics ; Th. von Kármán, 1911).
   SI.essai.creer(C) → { champ({ largeur, quoi }) , vivre(dt), titre(), etat(), restaurer(e) } : une « source » de presse. */
(function (SI) {
  'use strict';
  const FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform float uT; uniform int uSortie, uPas; uniform vec2 uGalet; uniform float uR;
const float U = .235, A = .30, H = .056, G = .074, X0 = .36, TAU = 6.2831853;
/* coordonnées : x vers la droite (0..1.3333), y vers le bas (0..1) */
float monte(float x){ return smoothstep(uGalet.x + uR * .3, uGalet.x + uR * 4., x); }
vec2 rangee(vec2 p, float y0, float x0, float g){       // vitesse (u, v) d'une rangée de tourbillons de circulation g
  float X = TAU * (p.x - x0) / A, Y = clamp(TAU * (p.y - y0) / A, -30., 30.);
  float d = cosh(Y) - cos(X) + .16, k = g / (2. * A);
  return vec2(-k * sinh(Y), k * sin(X)) / d;
}
float psiR(vec2 p, float y0, float x0, float g){
  float X = TAU * (p.x - x0) / A, Y = clamp(TAU * (p.y - y0) / A, -30., 30.);
  return -g / (2. * TAU) * log(cosh(Y) - cos(X) + .16);
}
vec2 vitesse(vec2 p, float t){
  vec2 q = p - uGalet; float r2 = max(dot(q, q), uR * uR), k = uR * uR / (r2 * r2);
  vec2 v = U * vec2(1. - k * (q.x * q.x - q.y * q.y), -k * 2. * q.x * q.y);     // contournement du galet
  float m = monte(p.x);
  if (m > 0.) {
    float x1 = uGalet.x + .12 + .72 * U * t;
    float y1 = uGalet.y - H, y2 = uGalet.y + H;
    v += m * (rangee(p, y1, x1, G) + rangee(p, y2, x1 + .5 * A, -G));
    float dm = (monte(p.x + .002) - monte(p.x - .002)) / .004;
    v.y -= dm * (psiR(p, y1, x1, G) + psiR(p, y2, x1 + .5 * A, -G) - (psiR(vec2(p.x, uGalet.y), y1, x1, G) + psiR(vec2(p.x, uGalet.y), y2, x1 + .5 * A, -G)));
  }
  return v;
}
void main(){
  vec2 p = vec2(vUv.x * 1.3333333, vUv.y);
  float solide = step(length(p - uGalet), uR);
  if (uSortie == 2) { vec2 v = vitesse(p, uT) * (1. - solide); o = vec4(v, 0., solide); return; }
  if (uSortie == 1) {                                  // vorticité signée, positive en sens inverse des aiguilles (à l'écran)
    float h = .0025, x1 = uGalet.x + .12 + .72 * U * uT, m = monte(p.x);
    vec2 y1 = vec2(uGalet.y - H, uGalet.y + H);
    #define V(q) (rangee(q, y1.x, x1, G) + rangee(q, y1.y, x1 + .5 * A, -G))
    float w = -(V(p + vec2(h, 0.)).y - V(p - vec2(h, 0.)).y) / (2. * h) + (V(p + vec2(0., h)).x - V(p - vec2(0., h)).x) / (2. * h);
    w *= m * exp(-max(p.x - uGalet.x, 0.) * .45);
    /* les deux nappes de cisaillement qui se détachent du galet et vont nourrir les tourbillons */
    vec2 q = p - uGalet; float d = length(q) - uR;
    w += 9. * exp(-d * d / .00018) * (q.y / max(length(q), 1e-4)) * smoothstep(.6, -.4, q.x / uR);
    for (int k = 0; k < 2; k++) {
      float s = k == 0 ? -1. : 1., x = q.x / .2;
      float yc = s * uR * (.96 - .55 * x * x) + .022 * x * x * sin(TAU * (p.x - x1) / A + (k == 0 ? 0. : 3.14));
      w += s * 8.5 * exp(-pow(abs((q.y - yc) / (.0085 + .006 * max(x, 0.))), 2.)) * smoothstep(-.02, .01, q.x) * (1. - smoothstep(.45, 1.15, x));
    }
    o = vec4(w * (1. - solide), 0., 0., solide); return;
  }
  float t = uT, dt = .0135, proche = 1., cote = 0., age = 0.;
  for (int i = 0; i < 260; i++) {
    if (p.x <= 0. || i >= uPas) break;
    vec2 v1 = vitesse(p, t), m = p - v1 * dt * .5, v2 = vitesse(m, t - dt * .5);
    p -= v2 * dt; t -= dt; age += dt;
    vec2 q = p - uGalet; float l = length(q);
    if (l < uR) p = uGalet + q * (uR * 1.002 / max(l, 1e-4));
    float d = l - uR; if (d < proche) { proche = d; cote = q.y; }
  }
  /* le râteau : des filets fins, dorés et cobalt, deux roses au milieu */
  float y = p.y + max(0., -p.x) * 0., pas = .043, k = floor((y - uGalet.y) / pas + .5), e = y - uGalet.y - k * pas;
  float large = .0047 + .0010 * age, f = exp(-pow(abs(e) / large, 2.6)) * step(abs(k), 9.5) * (.0062 / large);
  vec4 c0 = vec4(0.); float c1 = 0.;
  float m = mod(k + 40., 4.);
  if (m < .5) c0 = vec4(2.0, .62, 0., 0.);             // or
  else if (m < 1.5) c0 = vec4(0., .05, 0., 1.55);      // cobalt
  else if (m < 2.5) c0 = vec4(1.5, .28, .12, 0.);
  else c0 = vec4(0., .2, 0., 1.25);
  c0 *= f * 1.25;
  /* l'encre lâchée par le galet : elle dessine le cœur des tourbillons */
  float g = exp(-pow(abs(max(proche, 0.) / .0085), 2.));
  float g2 = exp(-pow(abs((max(proche, 0.) - .019) / .0035), 2.));
  if (cote < 0.) { c0 += vec4(0., 1.25, 0., 0.) * g + vec4(0., 0., .9, 0.) * g2; c1 += .35 * g; }
  else { c0 += vec4(0., 0., .35, .35) * g + vec4(.2, .9, 0., 0.) * g2; c1 += 1.15 * g; }
  c0 *= 1. - solide; c1 *= 1. - solide;
  o = uSortie == 0 ? c0 : vec4(c1, 0., 0., solide);
}`;

  function creer(C) {
    const prog = C.programme(null, FS, 'essai');
    const cibles = {};
    let t = 9.0;
    const galet = [0.27, 0.5], R = 0.062;
    function passe(l, h, sortie, format) {
      const cle = l + 'x' + h + format;
      const K = cibles[cle] || (cibles[cle] = C.cible(l, h, { format, filtre: 'proche' }));
      C.passe(prog, K, { uT: t, uSortie: sortie, uPas: 260, uGalet: galet, uR: R });
      return C.lire(K);
    }
    return {
      banc: null,
      titre: () => 'Allée de tourbillons derrière un galet (champ d’essai)',
      champ(o) {
        o = o || {};
        const l = Math.max(32, Math.min(1440, o.largeur || 512)), h = Math.round(l * 0.75), n = l * h, q = o.quoi || ['encre', 'vitesse', 'vorticite'];
        const ch = { l, h, forme: 'rect', temps: t, c: null, vit: null, vort: null, solide: new Uint8Array(n) };
        const lireSolide = (d) => { for (let i = 0; i < n; i++) ch.solide[i] = d[i * 4 + 3] > 0.5 ? 1 : 0; };
        if (q.includes('encre')) {
          const a = passe(l, h, 0, 'rgba32f'), b = passe(l, h, 3, 'rgba32f');
          ch.c = new Float32Array(n * 5);
          for (let i = 0; i < n; i++) { ch.c[i * 5] = a[i * 4]; ch.c[i * 5 + 1] = a[i * 4 + 1]; ch.c[i * 5 + 2] = a[i * 4 + 2]; ch.c[i * 5 + 3] = a[i * 4 + 3]; ch.c[i * 5 + 4] = b[i * 4]; }
          lireSolide(b);
        }
        if (q.includes('vorticite')) { const w = passe(l, h, 1, 'rgba32f'); ch.vort = new Float32Array(n); for (let i = 0; i < n; i++) ch.vort[i] = w[i * 4]; lireSolide(w); }
        if (q.includes('vitesse')) {
          const v = passe(l, h, 2, 'rgba32f'), k = h;            // cases de ce champ par seconde (le domaine a h cases de haut)
          ch.vit = new Float32Array(n * 2); for (let i = 0; i < n; i++) { ch.vit[i * 2] = v[i * 4] * k; ch.vit[i * 2 + 1] = v[i * 4 + 1] * k; }
          lireSolide(v);
        }
        return ch;
      },
      vivre(dt) { t += dt; },
      etat: () => ({ v: 1, banc: null, t }),
      restaurer(e) { if (e && e.t != null) t = e.t; },
      liberer() { for (const k in cibles) C.liberer(cibles[k]); C.liberer(prog); }
    };
  }
  SI.essai = { creer };
})(window.SI);

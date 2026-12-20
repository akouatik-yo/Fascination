/* Voyages — le tirage commun (global TIRAGE) : halo en pyramide, persistance de l'œil, fin d'image. Brique générique.
   Réunit ce qui était recopié dans dix fichiers :
   - halo en pyramide : réduction 2:1 à 13 lectures (Jimenez 2014, « Next generation post processing in Call of Duty »),
     moyenne de Karis au premier palier (les points très vifs ne scintillent pas), remontée en tente 3 × 3 (brique `feu` 1,
     `nimbus-lumiere.js`, `abysses-gl.js` qui y ajoute un poids par palier et un seuil doux) ;
   - persistance : deux tampons, τ ≈ 0,085 s et 0,5 s, avec un −ε qui éteint ce qui traîne (brique `artifice` 1) ;
   - fin d'image : AgX (approximation adaptée de three.js, MIT), « develop » de Nimbus (AgX de jour, épaule neutre de nuit
     qui garde les émissions étroites), épaule d'Abysses (le bas de l'image intact), ACES « fit » (Narkowicz 2015) pour
     les essais A/B des modules qui l'emploient, vignette, grain.
   Dépend de : gl/gl.js (VGL). Écrit pour Voyages (GPL-3.0).

   const T = TIRAGE.creer(C, { niveaux: 6, format: 'rgba16f' })
   T.taille(w, h)                    // définition de l'image source (la pyramide suit)
   T.scene(o)                        // une cible HDR de cette taille (o : { profondeur })
   T.halo(src, { seuil: [a, b], poids: [..] })        → cible du halo (même taille que le premier palier)
   T.persister(emission, dt)         // nourrit les deux persistances (émission seule : ce qui doit laisser une traînée)
   T.composer(src, sortie | null, { expo, halo, courbe, nuit, genou, blanc, agx, vignette, grain, persistance, encoder, scissor })
   T.effacer()  T.liberer()
   TIRAGE.GLSL.{ agx, develop, epaule, aces, tente }  — à inclure dans les nuanceurs d'un module qui compose lui-même */
(function () {
  'use strict';

  const AGX = `
// AgX : approximation adaptée de three.js (tonemapping_pars_fragment, MIT) ; entrée linéaire, sortie linéaire d'affichage
vec3 agx(vec3 lightValue){
  const mat3 to2020=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956);
  const mat3 toSRGB=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
  const mat3 inset=mat3(0.856627,0.137319,0.111898,0.095121,0.761242,0.076799,0.048252,0.101439,0.811302);
  const mat3 outset=mat3(1.127101,-0.141330,-0.141330,-0.110607,1.157824,-0.110607,-0.016494,-0.016494,1.251936);
  vec3 x = inset*to2020*lightValue;
  x = clamp((log2(max(x,vec3(0.00001)))+12.47393)/16.5, 0., 1.);
  vec3 q=x*x, r=q*q;
  vec3 s = 15.5*r*q-40.14*r*x+31.96*r-6.868*q*x+0.4298*q+0.1191*x-0.00232;
  vec3 y = toSRGB*pow(max(vec3(0.0),outset*s),vec3(2.2));
  float lum=dot(y,vec3(0.2126,0.7152,0.0722));
  return max(vec3(0.0),mix(vec3(lum),y,1.16));
}
`;
  const DEVELOP = `
// le tirage du ciel de Nimbus : AgX de jour, épaule neutre de nuit (qui garde les émissions étroites), mêlés par « nuit » ;
// noyau (0..1) : là où il vaut 1 (disque du Soleil), seul endroit qui monte au blanc pur. Sortie linéaire d'affichage.
vec3 developLin(vec3 c, float nuit, float noyau){
  c = max(c, vec3(0.));
  float peak = max(1e-6, max(c.r, max(c.g, c.b)));
  float excess = max(0., peak - 1.75);
  vec3 bounded = c * ((peak - excess + excess / (1. + excess / 2.8)) / peak);
  vec3 jour = agx(mix(bounded, c, noyau));
  jour *= min(1., mix(.923, 1., noyau) / max(1e-5, max(jour.r, max(jour.g, jour.b))));
  float over = max(0., peak - .53);
  float mapped = peak - over + over / (1. + over / .47);
  vec3 n = mix(c * (mapped / peak), vec3(mapped), over / (over + 6.4));
  return max(mix(jour, n, nuit), vec3(0.));
}
vec3 develop(vec3 c, float nuit){ return pow(developLin(c, nuit, 0.), vec3(1. / 2.2)); }
`;
  const EPAULE = `
// épaule d'Abysses : valeurs d'affichage ; au-dessus du genou, chaque canal se courbe (le bas de l'image est inchangé) ;
// blanc : part d'une épaule qui garde la teinte (les lumières très vives blanchissent comme un film)
vec3 epauleK(vec3 x, float k){ vec3 o = max(x - k, 0.); return x - o + o / (1. + o / (1. - k)); }
vec3 epaule(vec3 c, float genou, float blanc){
  c = max(c, vec3(0.));
  vec3 n = epauleK(c, genou);
  if (blanc > .001){ float peak = max(1e-6, max(c.r, max(c.g, c.b))); n = mix(n, c * (epauleK(vec3(peak), genou).x / peak), blanc); }
  return n;
}
`;
  const ACES = `
// ACES « fit » (Narkowicz 2015), celui de la Fourmilière, de la lave, du feu, du sable, d'Artifice : entrée linéaire, sortie linéaire d'affichage
vec3 aces(vec3 c){ c = max(c, 0.0); vec3 a = c*(2.51*c+0.03), b = c*(2.43*c+0.59)+0.14; return clamp(a/b, 0.0, 1.0); }
`;
  // lectures du halo (pour un module qui compose lui-même)
  const TENTE = `
vec3 tente(sampler2D s, vec2 uv, vec2 t){
  vec3 c = texture(s, uv).rgb * 4.;
  c += (texture(s, uv + vec2(t.x, 0.)).rgb + texture(s, uv - vec2(t.x, 0.)).rgb + texture(s, uv + vec2(0., t.y)).rgb + texture(s, uv - vec2(0., t.y)).rgb) * 2.;
  c += texture(s, uv + t).rgb + texture(s, uv - t).rgb + texture(s, uv + vec2(t.x, -t.y)).rgb + texture(s, uv + vec2(-t.x, t.y)).rgb;
  return c / 16.;
}
`;
  const HEAD = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
`;
  const FS = {
    down: HEAD + `uniform sampler2D uT; uniform vec2 uTx; uniform float uFirst; uniform vec2 uSeuil;
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 kw(vec3 a, vec3 b, vec3 c, vec3 d){ float wa = 1. / (1. + lum(a)), wb = 1. / (1. + lum(b)), wc = 1. / (1. + lum(c)), wd = 1. / (1. + lum(d)); return (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd); }
vec3 rd(vec2 uv){ vec3 c = clamp(texture(uT, uv).rgb, 0., 6e4);
  return (uFirst > .5 && uSeuil.y > 0.) ? c * smoothstep(uSeuil.x, uSeuil.y, max(c.r, max(c.g, c.b))) : c; }
void main(){ vec2 t = uTx;
  vec3 A = rd(vUv + t * vec2(-2., 2.)), B = rd(vUv + t * vec2(0., 2.)), C = rd(vUv + t * vec2(2., 2.));
  vec3 D = rd(vUv + t * vec2(-1., 1.)), E = rd(vUv + t * vec2(1., 1.));
  vec3 F = rd(vUv + t * vec2(-2., 0.)), G = rd(vUv), H = rd(vUv + t * vec2(2., 0.));
  vec3 I = rd(vUv + t * vec2(-1., -1.)), J = rd(vUv + t * vec2(1., -1.));
  vec3 K = rd(vUv + t * vec2(-2., -2.)), L = rd(vUv + t * vec2(0., -2.)), M = rd(vUv + t * vec2(2., -2.));
  vec3 c = uFirst > .5
    ? kw(D, E, I, J) * .5 + kw(A, B, F, G) * .125 + kw(B, C, G, H) * .125 + kw(F, G, K, L) * .125 + kw(G, H, L, M) * .125
    : (D + E + I + J) * .125 + (A + C + K + M) * .03125 + (B + F + H + L) * .0625 + G * .125;
  o = vec4(c, 1.); }`,
    up: HEAD + TENTE + `uniform sampler2D uSmall, uCur; uniform vec2 uTx; uniform float uK, uW;
void main(){ o = vec4(texture(uCur, vUv).rgb * uW + uK * tente(uSmall, vUv, uTx), 1.); }`,
    // p ← p·e^(−dt/τ) + e·(1 − e^(−dt/τ)) ; le −ε éteint ce qui traîne
    pers: HEAD + `uniform sampler2D uE, uP; uniform float uA;
void main(){ vec3 p = texture(uP, vUv).rgb * uA + texture(uE, vUv).rgb * (1. - uA); o = vec4(max(p - .0015, 0.), 1.); }`,
    comp: HEAD + AGX + DEVELOP + EPAULE + ACES + `
uniform sampler2D uS, uB, uP1, uP2, uE;
uniform float uExpo, uHalo, uNuit, uGenou, uBlanc, uAgx, uVignette, uGrain, uPers, uT, uEncoder, uAPers;
uniform int uCourbe;   // 0 brut, 1 AgX, 2 develop (Nimbus), 3 épaule (Abysses), 4 ACES
float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main(){
  vec3 c = texture(uS, vUv).rgb;
  if (uAPers > .5){
    // la traînée seule (ce qui dépasse l'image présente) : une lueur immobile garde son éclat
    vec3 e = texture(uE, vUv).rgb;
    c += (max(texture(uP1, vUv).rgb - e, 0.) * .55 + max(texture(uP2, vUv).rgb - e, 0.) * .22) * uPers;
  }
  c += texture(uB, vUv).rgb * uHalo;
  c *= uExpo;
  vec3 d;
  if (uCourbe == 1) d = agx(c);
  else if (uCourbe == 2) d = developLin(c, uNuit, 0.);
  else if (uCourbe == 3) { d = epaule(c, uGenou, uBlanc); if (uAgx > .001) d = mix(d, agx(c * 1.6), uAgx); }
  else if (uCourbe == 4) d = aces(c);
  else d = clamp(c, 0., 1.);
  vec2 v = vUv - .5;
  d *= 1. - uVignette * dot(v, v);
  if (uEncoder > .5) d = pow(max(d, vec3(0.)), vec3(1. / 2.2));
  d += (hash(gl_FragCoord.xy + fract(uT) * 91.7) - .5) * uGrain;
  o = vec4(clamp(d, 0., 1.), 1.);
}`,
  };
  const COURBES = { brut: 0, agx: 1, develop: 2, epaule: 3, aces: 4 };

  function creer(C, opts) {
    opts = opts || {};
    const gl = C.gl;
    const N = opts.niveaux || 6, format = opts.format || 'rgba16f';
    let P = {};
    function programmes() { P = {}; for (const k in FS) P[k] = C.programme(null, FS[k], 'tirage ' + k); }
    programmes();
    let W = 0, H = 0, Q = [], U = [], P1 = null, P2 = null, S = null, noir = null;
    function liberer() { for (const c of [...Q, ...U, P1, P2, S]) if (c) C.liberer(c); Q = []; U = []; P1 = P2 = S = null; }
    function taille(w, h) {
      w = Math.max(2, w | 0); h = Math.max(2, h | 0);
      if (w === W && h === H && Q.length) return;
      liberer(); W = w; H = h;
      let w2 = w, h2 = h;
      for (let i = 0; i < N; i++) { w2 = Math.max(1, w2 >> 1); h2 = Math.max(1, h2 >> 1); Q.push(C.cible(w2, h2, { format })); U.push(C.cible(w2, h2, { format })); }
      // persistances à la définition du premier palier (une traînée n'a pas besoin de plus)
      P1 = C.cible(Q[0].w, Q[0].h, { format }); P2 = C.cible(Q[0].w, Q[0].h, { format }); S = C.cible(Q[0].w, Q[0].h, { format });
      effacer();
    }
    function effacer() {
      for (const c of [P1, P2]) if (c) { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function scene(o) { return C.cible(W, H, Object.assign({ format }, o || {})); }
    if (!noir) noir = C.texture(1, 1, { donnees: new Uint8Array([0, 0, 0, 255]) });

    // halo : réduction en pyramide, puis remontée ; poids[i] pondère le palier i (1/2 … 1/2^N) à la remontée
    function halo(src, o) {
      o = o || {};
      if (!Q.length) taille(src.w, src.h);
      const seuil = o.seuil || [0, 0], poids = o.poids;
      let s = src;
      for (let i = 0; i < N; i++) {
        C.passe(P.down, Q[i], { uT: s, uTx: [1 / s.w, 1 / s.h], uFirst: i === 0 ? 1 : 0, uSeuil: seuil });
        s = Q[i];
      }
      let small = Q[N - 1];
      for (let i = N - 2; i >= 0; i--) {
        const k = poids ? (poids[i + 1] != null ? poids[i + 1] : 1) : 1, w = poids ? (poids[i] != null ? poids[i] : 1) : 1;
        C.passe(P.up, U[i], { uSmall: small, uCur: Q[i], uTx: [1 / small.w, 1 / small.h], uK: i === N - 2 ? k : 1, uW: w });
        small = U[i];
      }
      return U[0];
    }
    // une cible donnée par le module (lumière émise seule) nourrit les persistances
    let emission = null;
    function persister(e, dt) {
      if (!Q.length) taille(e.w, e.h);
      emission = e;
      dt = Math.max(0, Math.min(0.1, dt || 0));
      if (dt <= 0) return;
      for (const pr of [[0, opts.tau1 || 0.085], [1, opts.tau2 || 0.5]]) {
        const p = pr[0] ? P2 : P1;
        C.passe(P.pers, S, { uE: e, uP: p, uA: Math.exp(-dt / pr[1]) });
        const t = p.t, f = p.f; p.t = S.t; p.f = S.f; S.t = t; S.f = f;
      }
    }
    // composition finale ; r : { expo 1, halo (gain, 0 : sans halo), haloCible (déjà calculé), courbe ('agx'), nuit 0, genou .85, blanc 0, agx 0,
    //   vignette .46, grain 1/255, persistance 0, encoder true, scissor [x, y, w, h], t }
    function composer(src, sortie, r) {
      r = r || {};
      const hb = r.haloCible || (r.halo > 0 ? halo(src, r) : null);
      if (r.scissor) { gl.enable(gl.SCISSOR_TEST); gl.scissor(r.scissor[0], r.scissor[1], r.scissor[2], r.scissor[3]); }
      C.passe(P.comp, sortie, {
        uS: src, uB: hb || noir, uP1: P1 || noir, uP2: P2 || noir, uE: emission || noir,
        uExpo: r.expo != null ? r.expo : 1, uHalo: hb ? (r.halo != null ? r.halo : 1) / N : 0,
        uCourbe: COURBES[r.courbe || 'agx'] != null ? COURBES[r.courbe || 'agx'] : 1, uNuit: r.nuit || 0,
        uGenou: r.genou != null ? r.genou : 0.85, uBlanc: r.blanc || 0, uAgx: r.agx || 0,
        uVignette: r.vignette != null ? r.vignette : 0.46, uGrain: r.grain != null ? r.grain : 1 / 255,
        uPers: r.persistance || 0, uAPers: (r.persistance > 0 && emission) ? 1 : 0,
        uT: r.t != null ? r.t : performance.now() / 1000, uEncoder: r.encoder === false ? 0 : 1,
      });
      if (r.scissor) gl.disable(gl.SCISSOR_TEST);
    }
    return {
      taille, scene, halo, persister, composer, effacer, programmes,
      liberer() { liberer(); for (const k in P) C.liberer(P[k]); C.liberer(noir); noir = null; },
      // après un retour de contexte : tout recréer
      restaurer() { Q = []; U = []; P1 = P2 = S = null; const w = W, h = H; W = H = 0; programmes(); noir = C.texture(1, 1, { donnees: new Uint8Array([0, 0, 0, 255]) }); if (w) taille(w, h); },
      get niveaux() { return N; }, get w() { return W; }, get h() { return H; },
    };
  }

  window.TIRAGE = { creer, COURBES, GLSL: { agx: AGX, develop: AGX + DEVELOP, epaule: EPAULE, aces: ACES, tente: TENTE } };
})();

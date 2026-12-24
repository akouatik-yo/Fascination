/* Le Graveur à deux mains — gv-trait.js : le moteur de trait. Pose GV.trait. Dépend de ../gl/gl.js ; les papiers viennent de gv-papier.js.

   Principe. La pointe est un pinceau qui dépose de la matière le long de chaque petit segment. Le dépôt d'un segment est
   l'INTÉGRALE exacte du passage du pinceau : profil(v) × [S(u) − S(u − L)], où S est une rampe douce. Deux segments qui se
   suivent se télescopent (la rampe de fin de l'un annule la rampe de début de l'autre) : en mélange additif, le trait est continu,
   sans perle ni couture aux raccords, quelle que soit la cadence ; et là où la pointe repasse, la matière s'ajoute vraiment.
   Un second dépôt, large et de faible définition, donne ce qui déborde du trait (lavis de l'aquarelle, lueur du trait lumineux,
   ombre du filigrane) sans aucune passe de flou.
   La feuille finie (papier + matière) n'est recomposée que dans le rectangle touché, niveaux de réduction compris.

   Repères : les points reçus sont ceux du contrat (y vers le HAUT). Ici, tout est retourné dès l'entrée : « mm de texture »,
   y vers le BAS, pour que v = 0 soit le haut de la feuille.

   const tr = GV.trait.creer(gl | C, { taille: 2048, support, outil })     — API : CONTRAT.md §5
   En plus : tr.cadre([x0, y0, x1, y1] (contrat, y haut), largeurPx) → { t, liberer() } : loupe en vraie définition ; tr.points(). */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});

  /* ───────── le pinceau : segments en instances ───────── */
  const VS = `#version 300 es
layout(location=0) in vec4 aP;      // x0 y0 x1 y1 (mm)
layout(location=1) in vec4 aW;      // largeurs, charges
layout(location=2) in vec3 aC;      // absorbance ou lumière
uniform vec4 uCadre;                // x0 y0 x1 y1 (mm)
uniform vec2 uPx;                   // millimètres par pixel
out vec2 vP; flat out float vL; out vec2 vWQ; flat out vec3 vC; flat out float vK;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 d = aP.zw - aP.xy; float L = length(d); vec2 t = L > 1e-6 ? d / L : vec2(1., 0.), n = vec2(-t.y, t.x);
  float px = max(uPx.x, uPx.y);
  vec2 w = max(aW.xy, vec2(0.));
  float wm = max(w.x, w.y);
  float k = max(px, .36 * wm);                       // demi-longueur de la rampe
  float bu = k + px * .5, bv = .5 * wm + px * 1.5;
  float u = mix(-bu, L + bu, q.x), v = mix(-bv, bv, q.y);
  vec2 p = aP.xy + t * u + n * v;
  vP = vec2(u, v); vL = L; vK = k; vC = aC;
  float s = L > 1e-6 ? u / L : 0.; vWQ = vec2(mix(w.x, w.y, s), mix(aW.z, aW.w, s));
  gl_Position = vec4((p - uCadre.xy) / (uCadre.zw - uCadre.xy) * 2. - 1., 0., 1.);
}`;
  const FS_DEPOT = `#version 300 es
precision highp float; in vec2 vP; flat in float vL; in vec2 vWQ; flat in vec3 vC; flat in float vK; out vec4 o;
uniform vec2 uPx; uniform int uProfil;
float S(float x){ x = clamp(x * .5 + .5, 0., 1.); return x * x * (3. - 2. * x); }
void main(){
  float px = max(uPx.x, uPx.y), w = max(vWQ.x, 0.), v = vP.y;
  float along = S(vP.x / vK) - S((vP.x - vL) / vK), prof;
  if (uProfil == 0) prof = S((v + .5 * w) / px) - S((v - .5 * w) / px);          // bord net, énergie conservée sous le pixel
  else if (uProfil == 1) { float r = 2. * v / w; prof = exp(-3.2 * r * r) * max(0., 1. - r * r); }     // lavis
  else { float r = abs(2. * v / w); prof = max(0., exp(-4.2 * r) - .015); }       // lueur
  float q = along * prof * max(vWQ.y, 0.);
  o = vec4(vC * q, q);
}`;
  // le sillon : V creusé, réuni par le maximum (deux tailles qui se croisent gardent leur profondeur) ; g : barbes relevées au bord
  const FS_SILLON = `#version 300 es
precision highp float; in vec2 vP; flat in float vL; in vec2 vWQ; flat in vec3 vC; flat in float vK; out vec4 o;
uniform vec2 uPx;
float car(float x){ return x * x; }        // pow(abs(x), 2.) n'est pas défini pour x < 0 sur certains GPU
void main(){
  float px = max(uPx.x, uPx.y);
  float d = length(vec2(vP.x - clamp(vP.x, 0., vL), vP.y)), hw = max(.5 * vWQ.x, px * .8);
  float x = d / hw, creux = clamp((1.12 - sqrt(x * x + .0144)), 0., 1.) * min(1., .5 * vWQ.x / hw);
  float b = exp(-car((x - 1.12) / .20));
  o = vec4(creux * vWQ.y, b * vWQ.y, 0., 1.);
}`;

  function pinceau(C, capacite) {
    const gl = C.gl;
    const pd = C._gvDepot || (C._gvDepot = C.programme(VS, FS_DEPOT, 'dépôt'));
    const ps = C._gvSillon || (C._gvSillon = C.programme(VS, FS_SILLON, 'sillon'));
    const I = C.instances(11, [4, 4, 3], capacite || 4096);
    return {
      segment(x0, y0, x1, y1, w0, w1, q0, q1, c) {
        const k = I.place(), d = I.data;
        d[k] = x0; d[k + 1] = y0; d[k + 2] = x1; d[k + 3] = y1; d[k + 4] = w0; d[k + 5] = w1; d[k + 6] = q0; d[k + 7] = q1; d[k + 8] = c[0]; d[k + 9] = c[1]; d[k + 10] = c[2];
      },
      get n() { return I.n; }, vider() { I.vider(); },
      // o : { profil 0 net | 1 lavis | 2 lueur, sillon }
      peindre(K, cadre, o) {
        if (!I.n) return; o = o || {};
        I.envoyer(); C.versCible(K);
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.SCISSOR_TEST);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(o.sillon ? gl.MAX : gl.FUNC_ADD);
        C.utiliser(o.sillon ? ps : pd, { uCadre: cadre, uPx: [(cadre[2] - cadre[0]) / K.w, (cadre[3] - cadre[1]) / K.h], uProfil: o.profil || 0 });
        I.tirer(4);
        gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      },
      liberer() { C.liberer(I); },
    };
  }

  /* ───────── couleurs ───────── */
  const lin = (v) => (v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
  function hexa(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); const n = parseInt(h, 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  const absorbance = (h) => hexa(h).map((v) => -Math.log(Math.max(.012, lin(v))));
  const melanger = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  function gamme(cs, k) { const x = Math.max(0, Math.min(.9999, k)) * (cs.length - 1), i = Math.floor(x); return melanger(cs[i], cs[i + 1], x - i); }
  function teinteDe(h) { const c = hexa(h), M = Math.max(...c), m = Math.min(...c), d = M - m; if (d < .04) return null; const x = M === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; return x / 6; }
  function tsl(t, s, l) { const f = (n) => { const k = (n + t * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; }

  /* ───────── les rendus : cinq façons d'écrire ─────────
     papier ; plume : effet de la vitesse sur la largeur (l) et la charge (q) ; couleur(outil, avance 0..1) ;
     large : second dépôt ; glsl : corps de « vec3 rendu(vec2 mm) » en lumière linéaire. */
  const RENDUS = {
    ivoire: {
      nom: 'Encre sur ivoire', papier: 'ivoire', plume: { l: .55, q: .62 }, couleur: (o) => o.abs, defaut: '#1d2a5a',
      glsl: `
vec3 rendu(vec2 mm){
  vec4 P = papier(mm);
  // l'encre file le long des fibres : le bord tremble d'un cheveu
  vec2 fil = (vec2(P.a, papier(mm + vec2(.9, .4)).a) - .5) * .16;
  vec4 D = depot(mm + fil);
  float voisin = .25 * (depot(mm + vec2(uE, 0.)).a + depot(mm - vec2(uE, 0.)).a + depot(mm + vec2(0., uE)).a + depot(mm - vec2(0., uE)).a);
  float bord = clamp((D.a - voisin) * 1.1 + .18, 0., .5);                        // l'encre se retire vers le bord en séchant
  vec3 T = exp(-D.rgb * (.62 + .62 * P.a) * (.78 + bord) * 1.75);                  // encrage franc : un trait fin reste lisible vu de loin, le croisement est plus sombre
  vec3 c = lin3(P.rgb) * eclairage(mm, .55);
  return c * T + vec3(.004, .006, .011) * (1. - exp(-D.a * .9));
}`,
    },
    noir: {
      nom: 'Lumière sur noir', papier: 'noir', plume: { l: .35, q: .75 }, defaut: '#ffd9a0',
      // couleur donnée par le réglage : elle reste ; sinon la teinte suit le temps du dessin (or, ambre, rose, violet, bleu)
      couleur: (o, k) => { if (o.fixe) return o.lum; const t = o.teinte == null ? .1 : o.teinte; return tsl((t + 1 - .52 * k) % 1, .92, .60).map((v) => lin(v) * 1.05 + .035); },
      large: { profil: 2, larg: 7.5, taille: 512, gain: .05 },
      glsl: `
vec3 rendu(vec2 mm){
  vec4 P = papier(mm), D = depot(mm), H = large(mm);
  vec3 e = D.rgb * .62;
  float f = max(e.r, max(e.g, e.b));
  e = e * (1. + .25 * f) + vec3(.10) * max(0., D.a - 1.6);                         // aux croisements, le trait chauffe à blanc
  vec3 h = H.rgb * uGainL; h = h / (1. + .8 * h);
  vec3 c = lin3(P.rgb) * (.8 + 5. * h) + h * .13;                                  // la lueur révèle le velours du papier
  return c + 1. - exp(-e * 1.15);
}`,
    },
    filigrane: {
      nom: 'Filigrane de cuivre', papier: 'email', plume: { l: .18, q: .1 }, epais: 1.25, couleur: () => [1, 1, 1], defaut: '#d8955a',
      large: { profil: 1, larg: 2.6, taille: 1024, gain: 1 },
      glsl: `
float fil(vec2 mm){ return 1. - exp(-1.25 * depot(mm).a); }
vec3 metal(vec2 n, float t){                                                       // un ciel de fenêtre plié sur un fil rond
  float x = dot(n, normalize(vec2(-.62, -.78))), y = dot(n, normalize(vec2(.78, -.62)));
  vec3 cu = mix(vec3(.16, .036, .013), vec3(.86, .35, .155), smoothstep(-.9, .7, x));
  cu += vec3(1., .70, .44) * (1.35 * exp(-car((x - .55) / .19)) + .30 * exp(-car((x + .62) / .16)));
  cu += vec3(.10, .13, .22) * smoothstep(.1, .9, -y);
  return cu * t;
}
vec3 rendu(vec2 mm){
  vec4 P = papier(mm); float e = uE * 1.4, a = fil(mm);
  float D = depot(mm).a, moy = large(mm).a * .30;
  vec2 g = vec2(depot(mm + vec2(e, 0.)).a - depot(mm - vec2(e, 0.)).a, depot(mm + vec2(0., e)).a - depot(mm - vec2(0., e)).a) / (.8 + .45 * D);
  // l'émail : bleu profond, givré d'un voile, ombre portée des fils
  float omb = fil(mm + vec2(-.34, -.42)) * .75 + .45 * (1. - exp(-.5 * large(mm + vec2(-.5, -.7)).a));
  float nu = bruit(mm * .035) * .5 + bruit(mm * .11 + 7.) * .3;
  vec3 fond = lin3(P.rgb) * (.75 + 1.1 * nu);
  fond += vec3(.010, .017, .034) * smoothstep(150., 0., length(mm - vec2(-60., -75.)));
  fond *= 1. - .72 * clamp(omb, 0., 1.);
  fond += vec3(.030, .011, .005) * (1. - exp(-.9 * large(mm).a)) * (1. - a);        // le cuivre se mire dans l'émail
  vec2 n = clamp(-g * 1.15, -1., 1.);
  vec3 m = metal(n, .86 + .28 * bruit(mm * 1.7)) * clamp(.50 + .40 * D / (.7 + moy), .25, 1.25);        // dans la trame, le fil du dessus brille, celui du dessous s'éteint
  return mix(fond, m, smoothstep(.12, .62, a));
}`,
    },
    aquarelle: {
      nom: 'Aquarelle délicate', papier: 'torchon', plume: { l: .7, q: .85 }, couleur: (o) => o.abs, defaut: '#2f6f8f',
      // des pigments qui se succèdent au fil du dessin et se fondent dans l'eau
      lavis: ['#5f93b8', '#7fb3a4', '#d9a86a', '#cf7f86', '#8a7fb5'],
      large: { profil: 1, larg: 8.5, taille: 512, gain: 1 },
      glsl: `
vec3 rendu(vec2 mm){
  vec4 P = papier(mm);
  // l'eau a couru : le bord du lavis ondule
  vec2 w = 2.4 * vec2(bruit(mm * .11) - .5, bruit(mm * .11 + 40.) - .5) + 1.1 * vec2(bruit(mm * .42 + 9.) - .5, bruit(mm * .42 + 70.) - .5);
  vec4 L = large(mm + w), D = depot(mm + (P.a - .5) * .18);
  float d = L.a * .16, corps = 1. - exp(-d * .85);
  vec3 pig = L.rgb / max(L.a, 1e-3);
  float x = clamp(d * 1.9, 0., 6.);
  float bord = exp(-car((x - .55) / .30)) * .85;                               // auréole : le pigment s'arrête au bord de l'eau
  float grain = smoothstep(.72, .22, P.a);                                         // il tombe dans les creux du torchon
  float nuage = .60 + .85 * bruit(mm * .055 + 3.) * (.6 + .8 * bruit(mm * .21));
  float dens = (corps * .52 * nuage + bord * .26) * (.74 + .75 * grain);
  vec3 T = exp(-pig * dens);
  float dil = .55 + .45 * bruit(mm * .13 + 20.);                                   // le trait de plume, dilué là où le papier est mouillé
  T *= exp(-D.rgb * .30 * dil * (.55 + .7 * P.a));
  return lin3(P.rgb) * eclairage(mm, .62) * T;
}`,
    },
    gravure: {
      nom: 'Gravure', papier: 'chiffon', plume: { l: .95, q: .25 }, couleur: (o) => o.abs, defaut: '#181410',
      glsl: `
vec3 rendu(vec2 mm){
  vec4 P = papier(mm);
  // la cuvette : la plaque a marqué le papier, son bord biseauté accroche la lumière
  vec2 b = abs(mm) - uDemi * .945; float s = max(b.x, b.y), dedans = smoothstep(.35, -.35, s);
  vec2 nb = b.x > b.y ? vec2(sign(mm.x), 0.) : vec2(0., sign(mm.y));
  float biseau = exp(-car(s / .75));
  vec2 fil = (vec2(P.a, papier(mm + vec2(.7, .3)).a) - .5) * .07;
  vec4 D = depot(mm + fil);
  float a = 1. - exp(-D.a * 1.7), e = max(uE, .10);
  vec2 g = vec2(depot(mm + vec2(e, 0.)).a - depot(mm - vec2(e, 0.)).a, depot(mm + vec2(0., e)).a - depot(mm - vec2(0., e)).a);
  float rel = dot(clamp(g, -1., 1.), vec2(.62, .78));                               // l'encre est en relief sur la feuille
  float manque = smoothstep(.10, .34, P.a + .20 * a);                               // elle saute les creux les plus profonds
  vec3 T = exp(-D.rgb * 1.2 * manque);
  vec3 c = lin3(P.rgb) * eclairage(mm, mix(.8, .38, dedans));
  c *= 1. - .30 * biseau * dot(nb, vec2(.62, .78)) - .05 * biseau;
  // voile de plaque : la main n'essuie jamais tout
  float voile = dedans * (.030 + .050 * bruit(vec2(dot(mm, vec2(.8, .6)) * .045, dot(mm, vec2(-.6, .8)) * .32)) + .05 * smoothstep(.55, 1., length(mm / uDemi) * .74));
  c *= exp(-vec3(1., 1.08, 1.25) * voile * 1.5) * T;
  return c + a * max(0., rel) * vec3(.050, .044, .038) * (1. - .5 * T);
}`,
    },
  };

  const FS_RENDU = (corps) => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uD, uL, uP; uniform vec4 uCadre, uCadreL; uniform vec2 uDemi; uniform float uE, uPapMm, uGainL;
float car(float x){ return x * x; }        // pow(abs(x), 2.) n'est pas défini pour x < 0 sur certains GPU
vec3 lin3(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), u.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), u.x), u.y); }
vec4 depot(vec2 mm){ return texture(uD, (mm - uCadre.xy) / (uCadre.zw - uCadre.xy)); }
vec4 large(vec2 mm){ return texture(uL, (mm - uCadreL.xy) / (uCadreL.zw - uCadreL.xy)); }
vec4 papier(vec2 mm){ return texture(uP, mm / uPapMm + .37); }
// lumière rasante, venue du haut à gauche : le relief du papier se lit à peine
float eclairage(vec2 mm, float k){ k *= clamp(1.4 - uE * 1.5, .5, 1.25); float a = papier(mm + vec2(-.12, -.15)).a - papier(mm + vec2(.12, .15)).a; return (1. - .55 * k * a) * (1.015 - .055 * dot(mm / uDemi, vec2(.45, .55))); }
${corps}
void main(){
  vec2 mm = mix(uCadre.xy, uCadre.zw, vUv);
  o = vec4(srgb(rendu(mm)) + (h2(gl_FragCoord.xy) - .5) / 255., 1.);
}`;
  const FS_REDUIRE = `#version 300 es
precision mediump float; in vec2 vUv; out vec4 o; uniform sampler2D uT;
void main(){ o = texture(uT, vUv); }`;

  /* ───────── texture immuable à niveaux de réduction, refaits seulement dans le rectangle touché ───────── */
  function feuilleMip(C, w, h, niveaux, format) {
    const gl = C.gl, s = { w, h, niveaux, t: gl.createTexture(), F: [] };
    gl.bindTexture(gl.TEXTURE_2D, s.t);
    gl.texStorage2D(gl.TEXTURE_2D, niveaux + 1, format || gl.RGBA8, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, niveaux ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (C._an && niveaux) gl.texParameterf(gl.TEXTURE_2D, C._an.TEXTURE_MAX_ANISOTROPY_EXT, C.caps.aniso);
    for (let i = 0; i <= niveaux; i++) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, i); s.F.push(f); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const red = C._gvReduire || (C._gvReduire = C.programme(null, FS_REDUIRE, 'réduction'));
    // dessine P dans le rectangle [x0, y0, x1, y1] (pixels) puis met à jour les réductions ; laisse SCISSOR coupé et le FBO nul
    s.refaire = (P, unif, x0, y0, x1, y1) => {
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.F[0]); gl.viewport(0, 0, w, h); gl.scissor(x0, y0, x1 - x0, y1 - y0);
      C.utiliser(P, unif); C.plein();
      if (niveaux) {
        gl.useProgram(red.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform1i(red.u.uT, 0);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        let W = w, H = h;
        for (let i = 1; i <= niveaux; i++) {
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, i - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, i - 1);
          W = Math.max(1, W >> 1); H = Math.max(1, H >> 1);
          x0 = Math.max(0, (x0 >> 1) - 1); y0 = Math.max(0, (y0 >> 1) - 1); x1 = Math.min(W, ((x1 + 1) >> 1) + 1); y1 = Math.min(H, ((y1 + 1) >> 1) + 1);
          gl.bindFramebuffer(gl.FRAMEBUFFER, s.F[i]); gl.viewport(0, 0, W, H); gl.scissor(x0, y0, x1 - x0, y1 - y0); C.plein();
        }
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, niveaux);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    s.liberer = () => { s.F.forEach((f) => gl.deleteFramebuffer(f)); gl.deleteTexture(s.t); };
    return s;
  }
  // après une perte de contexte : programmes et papiers gardés sur le contexte sont morts, on les oublie (l'appelant recrée ensuite)
  function oublier(ctx) { const C = ctx.gl && ctx.programme ? ctx : ctx.__vgl; if (C) for (const k of Object.keys(C)) if (k.startsWith('_gv')) delete C[k]; }
  function vider(C, K) { const gl = C.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, K.f); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  // rectangle en mm → pixels d'une surface (borné)
  function enPixels(s, r) {
    const c = s.cadre, kx = s.w / (c[2] - c[0]), ky = s.h / (c[3] - c[1]);
    return [Math.max(0, Math.floor((r[0] - c[0]) * kx)), Math.max(0, Math.floor((r[1] - c[1]) * ky)), Math.min(s.w, Math.ceil((r[2] - c[0]) * kx)), Math.min(s.h, Math.ceil((r[3] - c[1]) * ky))];
  }

  /* ───────── une surface : dépôt + dépôt large + feuille finie, pour un cadre donné ───────── */
  function surface(C, w, h, cadre, R, o) {
    const s = { w, h, cadre, D: C.cible(w, h, { format: 'rgba16f' }), L: null, cadreL: cadre };
    if (R.large) {
      const m = R.large.larg * .5 + 3;
      if (!o.entier) s.cadreL = [cadre[0] - m, cadre[1] - m, cadre[2] + m, cadre[3] + m];
      const pmm = R.large.taille / 240, tw = Math.max(32, Math.round((s.cadreL[2] - s.cadreL[0]) * pmm)), th = Math.max(32, Math.round((s.cadreL[3] - s.cadreL[1]) * pmm));
      s.L = C.cible(tw, th, { format: 'rgba16f' });
    }
    s.M = feuilleMip(C, w, h, o.mips ? Math.min(6, Math.floor(Math.log2(Math.max(w, h)))) : 0);
    s.t = s.M.t;
    s.vider = () => { vider(C, s.D); if (s.L) vider(C, s.L); };
    s.liberer = () => { C.liberer(s.D); if (s.L) C.liberer(s.L); s.M.liberer(); };
    s.vider();
    return s;
  }

  /* un outil prêt à servir. outil.glissement : true, la teinte glisse au fil du dessin ; false, elle est fixe ; absent : fixe dès que la
     couleur a été choisie, glissement quand c'est celle du rendu par défaut (lumière sur noir, lavis de l'aquarelle). */
  const DEFAUTS = () => Object.keys(RENDUS).map((k) => RENDUS[k].defaut.toLowerCase());
  function preparer(x) { const fixe = x.glissement != null ? !x.glissement : !DEFAUTS().includes(String(x.couleur).toLowerCase()), abs = absorbance(x.couleur); return Object.assign({}, x, { abs, teinte: teinteDe(x.couleur), fixe, lum: hexa(x.couleur).map((v) => lin(v) * 1.05 + .02), pigment: abs.map((v) => v * .42) }); }
  // la couleur du trait à l'instant t, en hexadécimal : pour qu'une vignette montre les mêmes couleurs que la feuille
  function couleurA(outil, rendu, t) { const R = RENDUS[rendu] || RENDUS.ivoire, o = preparer(Object.assign({ couleur: R.defaut }, outil)); if (o.fixe || !(rendu === 'noir')) return o.couleur; const c = R.couleur(o, avance(t)).map((v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055)); }); return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join(''); }

  const VREF = 300;                                  // mm/s : vitesse où la plume est à mi-course
  const avance = (t) => 1 - Math.exp(-Math.max(0, t) / 55);

  // un gl nu devient un contexte VGL (une seule fois par contexte)
  function contexte(ctx) { return ctx.gl && ctx.programme ? ctx : (ctx.__vgl || (ctx.__vgl = VGL.creer(ctx.canvas, { nom: 'trait' }))); }

  /* un paquet de points → segments du trait. e : { av, vit, w, q }, repris d'un paquet à l'autre */
  function segmenter(pts, i0, i1, ou, R, e, sortie, boite) {
    const pl = R.plume, ep = R.epais || 1;
    for (let i = i0; i < i1; i++) {
      const j = i * 4, x = pts[j], y = -pts[j + 1], p = pts[j + 2], t = pts[j + 3], a = e.av;
      if (a && p > 0 && a.p > 0) {
        const dx = x - a.x, dy = y - a.y, L = Math.sqrt(dx * dx + dy * dy);
        if (L < .012) continue;                                       // (la pointe n'a pas bougé : on garde l'ancien point et son instant)
        const v = L / Math.max(1e-4, t - a.t);
        e.vit += (v - e.vit) * (e.vit ? Math.min(1, L / 2) : 1);
        // une plume lente s'ouvre et se charge ; rapide, elle s'affine
        const f = e.vit / (e.vit + VREF), w = ou.largeur * ep * (1 + pl.l * (.42 - f)) * (.55 + .45 * p), q = (1 + pl.q * (.45 - f)) * (.6 + .4 * p);
        sortie.segment(a.x, a.y, x, y, e.w == null ? w * .7 : e.w, w, e.q == null ? q : e.q, q, R.couleur(ou, avance(t)));
        e.w = w; e.q = q;
        if (boite) { boite[0] = Math.min(boite[0], a.x, x); boite[1] = Math.min(boite[1], a.y, y); boite[2] = Math.max(boite[2], a.x, x); boite[3] = Math.max(boite[3], a.y, y); }
      } else if (p <= 0) { e.w = null; e.q = null; e.vit = 0; }
      e.av = { x, y, p, t };
    }
  }

  /* ───────── l'objet « trait » ───────── */
  function creer(ctx, o) {
    o = o || {};
    const C = contexte(ctx), gl = C.gl, T = Math.min(o.taille || 2048, C.caps.maxTexture);
    let support = Object.assign({ rendu: 'ivoire', largeur: 240, hauteur: 240 }, o.support);
    if (!RENDUS[support.rendu]) support.rendu = 'ivoire';
    let R = RENDUS[support.rendu], auto = !(o.outil && o.outil.couleur);
    let outil = preparer(Object.assign({ largeur: .35, couleur: R.defaut }, o.outil));
    let S = null, pap = null, P = null, sale = null, detruit = false;
    const pin = pinceau(C, 8192); let pinL = null;
    let blocs = [], total = 0;                       // mémoire des points, par blocs
    let e = { av: null, vit: 0 }, avL = null;

    function installer() {
      R = RENDUS[support.rendu] || RENDUS.ivoire;
      if (S) S.liberer();
      const k = support.largeur / support.hauteur, w = k >= 1 ? T : Math.round(T * k), h = k >= 1 ? Math.round(T / k) : T;
      S = surface(C, w, h, [-support.largeur / 2, -support.hauteur / 2, support.largeur / 2, support.hauteur / 2], R, { mips: true, entier: true });
      const cle = '_gvPap_' + R.papier; pap = C[cle] || (C[cle] = GV.papier.creer(C, R.papier));
      const cr = '_gvRendu_' + support.rendu; P = C[cr] || (C[cr] = C.programme(null, FS_RENDU(R.glsl), 'rendu ' + support.rendu));
      sale = [-1e9, -1e9, 1e9, 1e9];
    }

    // le second dépôt : segments plus longs, couleur propre (pigments de l'aquarelle)
    function segmenterLarge(pts, i0, i1, ou, a, sortie) {
      const cs = R.lavis ? (R._lavis || (R._lavis = R.lavis.map(absorbance))) : null, pas = R.large.larg * .1, W = R.large.larg;
      for (let i = i0; i < i1; i++) {
        const j = i * 4, x = pts[j], y = -pts[j + 1], p = pts[j + 2], t = pts[j + 3];
        if (a && p > 0 && a.p > 0) {
          const L = Math.hypot(x - a.x, y - a.y);
          if (L < pas && !(i + 1 < i1 && pts[j + 6] <= 0)) continue;
          const k = avance(t); sortie.segment(a.x, a.y, x, y, W, W, p, p, cs ? (ou.fixe ? ou.pigment : gamme(cs, k)) : R.couleur(ou, k));
        }
        a = { x, y, p, t };
      }
      return a;
    }
    function peindreEn(Sx, pts, ou, et, etL, boite) {
      const n = pts.length >> 2;
      pin.vider(); segmenter(pts, 0, n, ou, R, et, pin, boite); pin.peindre(Sx.D, Sx.cadre);
      if (!R.large) return etL;
      if (!pinL) pinL = pinceau(C, 4096);
      pinL.vider(); const r = segmenterLarge(pts, 0, n, ou, etL, pinL); pinL.peindre(Sx.L, Sx.cadreL, { profil: R.large.profil });
      return r;
    }
    function toutPeindre(Sx) { const et = { av: null, vit: 0 }; let l = null; for (const b of blocs) l = peindreEn(Sx, b.pts, b.outil, et, l, null); return [et, l]; }

    function ajouter(pts, ou) {
      if (!pts || pts.length < 4 || detruit) return;
      const mien = ou && ou.couleur, q = ou ? preparer(Object.assign({}, outil, ou)) : outil;
      blocs.push({ pts: Float32Array.from(pts), outil: q, mien: !!mien }); total += pts.length >> 2;
      const b = [1e9, 1e9, -1e9, -1e9];
      avL = peindreEn(S, pts, q, e, avL, b);
      if (b[0] > b[2]) return;
      const m = (R.large ? R.large.larg * .5 : 0) + 3.6, r = [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
      sale = sale ? [Math.min(sale[0], r[0]), Math.min(sale[1], r[1]), Math.max(sale[2], r[2]), Math.max(sale[3], r[3])] : r;
    }
    function redessiner() { S.vider(); [e, avL] = toutPeindre(S); sale = [-1e9, -1e9, 1e9, 1e9]; }

    function composer(Sx, rect) {
      const r = enPixels(Sx, rect); if (r[2] <= r[0] || r[3] <= r[1]) return;
      const c = Sx.cadre;
      Sx.M.refaire(P, { uD: Sx.D, uL: Sx.L || Sx.D, uP: pap, uCadre: c, uCadreL: Sx.cadreL, uDemi: [support.largeur / 2, support.hauteur / 2], uE: Math.max(.10, (c[2] - c[0]) / Sx.w), uPapMm: pap.mm, uGainL: R.large ? R.large.gain : 0 }, r[0], r[1], r[2], r[3]);
    }
    function texture() { if (sale) { composer(S, sale); sale = null; } return S.t; }

    // une région quelconque à la définition voulue (loupe, photo) : mêmes formules, mêmes millimètres
    function region(cadre, w, h) { const Sx = surface(C, w, h, cadre, R, { mips: false, entier: false }); toutPeindre(Sx); composer(Sx, cadre); return Sx; }

    async function photo(largeur) {
      largeur = Math.min(8192, Math.round(largeur || 3000));
      const H = Math.round(largeur * support.hauteur / support.largeur), cv = document.createElement('canvas'); cv.width = largeur; cv.height = H;
      const g = cv.getContext('2d'), TU = 1024, mm = support.largeur / largeur, mg = 6;
      for (let y = 0; y < H; y += TU) for (let x = 0; x < largeur; x += TU) {
        if (detruit) return cv;
        const w = Math.min(TU, largeur - x), h = Math.min(TU, H - y), x0 = -support.largeur / 2 + (x - mg) * mm, y0 = -support.hauteur / 2 + (y - mg) * mm;
        const Sx = region([x0, y0, x0 + (w + 2 * mg) * mm, y0 + (h + 2 * mg) * mm], w + 2 * mg, h + 2 * mg), px = new Uint8Array(w * h * 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, Sx.M.F[0]); gl.readPixels(mg, mg, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        Sx.liberer(); g.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), x, y);
        await new Promise((r) => setTimeout(r, 0));
      }
      return cv;
    }

    /* le trait en SVG : tracés simplifiés (écart ≤ tol mm), un <path> par levée de plume et par outil */
    function svg(tol) {
      tol = tol || .03; const L = support.largeur, H = support.hauteur, chemins = []; let c = [], ou = null;
      const fin = () => { if (c.length > 3) { const s = simplifier(c, tol); let d = 'M' + s[0].toFixed(2) + ' ' + s[1].toFixed(2) + 'L'; for (let i = 2; i < s.length; i += 2) d += s[i].toFixed(2) + ' ' + s[i + 1].toFixed(2) + ' '; chemins.push(`<path d="${d.trim()}" stroke="${ou.couleur}" stroke-width="${ou.largeur}"/>`); } c = []; };
      for (const b of blocs) {
        if (ou && (b.outil.couleur !== ou.couleur || b.outil.largeur !== ou.largeur)) { const q = c.slice(-2); fin(); c = q; }
        ou = b.outil;
        for (let i = 0; i < b.pts.length; i += 4) { if (b.pts[i + 2] <= 0) { fin(); continue; } c.push(b.pts[i], -b.pts[i + 1]); if (c.length > 8000) { const q = c.slice(-2); fin(); c = q; } }
      }
      fin();
      return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${L}mm" height="${H}mm" viewBox="${-L / 2} ${-H / 2} ${L} ${H}"><g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".85">\n${chemins.join('\n')}\n</g></svg>`;
    }

    installer();
    return {
      ajouter, texture, photo, svg,
      cadre: (c, w) => region([c[0], -c[3], c[2], -c[1]], w, Math.round(w * (c[3] - c[1]) / (c[2] - c[0]))),
      effacer() { blocs = []; total = 0; redessiner(); },
      regler(x) {
        x = x || {};
        if (x.outil) { if (x.outil.couleur) auto = false; outil = preparer(Object.assign({}, outil, x.outil)); }
        if (!x.support) return;
        const avant = support.rendu; support = Object.assign({}, support, x.support); if (!RENDUS[support.rendu]) support.rendu = 'ivoire';
        // changer de matière : l'encre par défaut suit, une couleur choisie passe par passe reste
        if (support.rendu !== avant) { if (!(x.outil && x.outil.couleur)) outil = preparer(Object.assign({}, outil, { couleur: RENDUS[support.rendu].defaut })); for (const b of blocs) if (!b.mien) b.outil = preparer(Object.assign({}, b.outil, { couleur: outil.couleur })); }
        installer(); redessiner();
      },
      points() { const a = new Float32Array(total * 4); let k = 0; for (const b of blocs) { a.set(b.pts, k); k += b.pts.length; } return a; },
      depot: () => S.D, support: () => support, outil: () => outil, stats: () => ({ points: total, w: S.w, h: S.h, auto }),
      detruire() { if (detruit) return; detruit = true; blocs = []; S.liberer(); pin.liberer(); if (pinL) pinL.liberer(); },
    };
  }

  // Douglas-Peucker sans récursion ; points à plat [x, y, x, y…]
  function simplifier(p, tol) {
    const n = p.length / 2, g = new Uint8Array(n); g[0] = g[n - 1] = 1; const pile = [[0, n - 1]];
    while (pile.length) {
      const [a, b] = pile.pop(); let M = 0, m = -1; const ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay, L = dx * dx + dy * dy;
      for (let i = a + 1; i < b; i++) { const X = p[i * 2] - ax, Y = p[i * 2 + 1] - ay, k = L ? Math.max(0, Math.min(1, (X * dx + Y * dy) / L)) : 0, d = Math.hypot(X - k * dx, Y - k * dy); if (d > M) { M = d; m = i; } }
      if (M > tol) { g[m] = 1; pile.push([a, m], [m, b]); }
    }
    const s = []; for (let i = 0; i < n; i++) if (g[i]) s.push(p[i * 2], p[i * 2 + 1]); return s;
  }

  /* dessins d'essai (bancs, contrôles) : pendules amortis et feuille qui oscille ; 'F' : une lettre, le dessin le plus asymétrique qui soit */
  function essai(k) {
    if (k === 'F') {
      const P = []; let t = 0;
      const l = (x0, y0, x1, y1) => { P.push(x0, y0, 0, t); for (let i = 0; i <= 260; i++) { t += .004; P.push(x0 + (x1 - x0) * i / 260, y0 + (y1 - y0) * i / 260, 1, t); } P.push(x1, y1, 0, t); };
      for (let d = -8; d <= 8; d += 2) { l(-40 + d, -70, -40 + d, 70); l(-40, 70 + d, 45, 70 + d); l(-40, 5 + d, 20, 5 + d); }
      return new Float32Array(P);
    }
    const E = [
      { x: [1.0, 52, 0, .0125], y: [1.503, 52, 1.57, .012], r: [.5006, .62, .4, .010], duree: 110 },
      { x: [1.0, 100, 0, .021], y: [1.0028, 88, 1.15, .019], r: null, duree: 120 },
      { x: [1.2, 72, .3, .017], y: [.8018, 74, 1.2, .016], r: [.4, .8, 1.1, .012], duree: 110 },
    ][k || 0];
    const P = [], u = (q, t) => (q ? q[1] * Math.exp(-q[3] * t) * Math.sin(6.283185307 * q[0] * t + q[2]) : 0), N = Math.round(E.duree * 480);
    for (let i = 0; i < N; i++) { const t = i / 480, x = u(E.x, t), y = u(E.y, t), a = u(E.r, t), c = Math.cos(a), s = Math.sin(a); P.push(x * c + y * s, -x * s + y * c, 1, t); }
    return new Float32Array(P);
  }

  const programmes = (C) => { C.programme(VS, FS_DEPOT, 'dépôt'); C.programme(VS, FS_SILLON, 'sillon'); C.programme(null, FS_REDUIRE, 'réduction'); for (const k in RENDUS) C.programme(null, FS_RENDU(RENDUS[k].glsl), 'rendu ' + k); };
  GV.trait = { programmes, creer, pinceau, RENDUS, essai, hexa, absorbance, simplifier, contexte, oublier, couleurA, lumiere: (h) => hexa(h).map(lin), outils: { feuilleMip, enPixels, vider, segmenter },
    rendus: () => Object.keys(RENDUS).map((id) => ({ id, nom: RENDUS[id].nom, couleur: RENDUS[id].defaut })) };
})();

/* Le Graveur à deux mains — gv-cuivre.js : la plaque. Pose GV.cuivre. Dépend de ../gl/gl.js, gv-trait.js, gv-papier.js.

   La plaque est un ensemble de cartes calculées, sans caméra ni décor :
   - S : le sillon. Profondeur (0..1) en V et barbes, réunies par le MAXIMUM : deux tailles qui se croisent se rejoignent, elles ne
     s'additionnent pas. Les courbes sont celles de l'œuvre, segment par segment.
   - relief : pente du métal (x, y), profondeur, barbe ; niveaux de réduction refaits dans le seul rectangle touché.
   - moments : carrés et produit des pentes. Vue de loin, une hachure n'est plus un creux mais une façon de renvoyer la lumière : on
     garde la statistique des pentes (Olano et Baker 2010, « LEAN mapping ») et le reflet file dans les tailles comme sur un guillochis.
   - encre : pellicule en surface, et remplissage des creux. Tamponner dépose ; essuyer emporte la surface, pousse dans les creux.
   - tirage : ce que le papier humide emporte, calculé à la presse depuis ces cartes (dans le repère de la plaque ; c'est la feuille,
     en se retournant, qui inverse l'image).

   const pl = GV.cuivre.creer(C, { taille: 2048, cote: 228 })
   pl.graver(points)  pl.effacer()  pl.tamponner(x, y, r, force)  pl.essuyer(x0, y0, x1, y1, r, force)  pl.encrerTout(q)  pl.nettoyer()
   pl.imprimer({ pression, grain })   pl.photo(largeur, 'tirage' | 'plaque', opts) → Promise<canvas>      (x, y : mm, y vers le haut) */
(function () {
  'use strict';
  const GV = (globalThis.GV = globalThis.GV || {});
  const O = GV.trait.outils;
  // le burin : une plume dont la largeur et la profondeur suivent la vitesse et la pression
  const BURIN = { plume: { l: .85, q: .7 }, couleur: () => [0, 0, 0] };
  const VERSO = 296;                                     // côté de la feuille de tirage (mm) : la plaque et ses marges

  const TETE = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o;
float car(float x){ return x * x; }        // pow(abs(x), 2.) n'est pas défini pour x < 0 sur certains GPU
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), u.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), u.x), u.y); }
`;
  // pente du métal : taille creusée à 0,16 mm au plus profond, barbe relevée de 0,03 mm
  const PENTE = `
uniform sampler2D uS; uniform vec2 uTx; uniform float uPmm;
float ht(vec2 uv){ vec2 s = texture(uS, uv).rg; return -.16 * s.r + .030 * s.g * (1. - s.r); }
vec2 pente(vec2 uv){ return vec2(ht(uv + vec2(uTx.x, 0.)) - ht(uv - vec2(uTx.x, 0.)), ht(uv + vec2(0., uTx.y)) - ht(uv - vec2(0., uTx.y))) / (2. * uPmm); }
`;
  const FS_RELIEF = TETE + PENTE + `
void main(){ vec2 p = clamp(pente(vUv) * .45, -.5, .5) + .5; vec2 s = texture(uS, vUv).rg; o = vec4(p, s.r, s.g * (1. - s.r)); }`;
  const FS_MOMENTS = TETE + PENTE + `
void main(){ vec3 m = vec3(0.); for (int i = 0; i < 4; i++) { vec2 d = vec2(float(i & 1), float(i >> 1)) - .5; vec2 p = pente(vUv + d * uTx); m += vec3(p * p, p.x * p.y); } o = vec4(m * .25, 1.); }`;

  // r : pellicule, g : creux remplis (0..1)
  const FS_TAMPON = TETE + `
uniform sampler2D uE; uniform vec3 uP; uniform float uF, uGr, uCote;
void main(){ vec2 e = texture(uE, vUv).rg, mm = (vUv - .5) * uCote; float d = length(mm - uP.xy) / uP.z;
  float c = smoothstep(1., .62, d + .16 * (bruit(mm * .35 + uGr) - .5));
  c *= .62 + .55 * bruit(mm * .9 + uGr * 3.) + .16 * (bruit(mm * 1.7 + uGr) - .5);           // le cuir ne touche pas partout
  float f = e.r + (1.12 - e.r) * c * uF; o = vec4(f, min(1., e.g + c * uF * .8), 0., 1.); }`;
  const FS_ESSUIE = TETE + `
uniform sampler2D uE; uniform vec4 uP; uniform vec2 uRF; uniform float uCote, uGr;
void main(){ vec2 mm = (vUv - .5) * uCote; vec2 e = texture(uE, vUv).rg;
  vec2 ab = uP.zw - uP.xy; float L = max(length(ab), 1e-3); vec2 t = ab / L, n = vec2(-t.y, t.x);
  float k = clamp(dot(mm - uP.xy, t), 0., L), d = length(mm - uP.xy - t * k) / uRF.x;
  float v = dot(mm, n);
  float c = smoothstep(1., .45, d) * uRF.y;
  c *= .55 + .75 * bruit(vec2(v * 1.15, dot(mm, t) * .035 + uGr)) * (.5 + .9 * bruit(vec2(v * .42 + 9., dot(mm, t) * .02 + uGr)));   // les plis de la mousseline
  float am = texture(uE, vUv - t * 3.2 / uCote).r;                                             // l'encre traîne derrière le geste
  float f = mix(e.r, am, .42 * smoothstep(1., .5, d) * step(.001, uRF.y));
  f *= 1. - min(.93, c);
  float g = min(1., e.g + c * e.r * .5); g *= 1. - .012 * c * (1. - min(1., e.r * 3.));          // à force, on vide un peu les tailles
  o = vec4(max(0., f - .0006 * c), g, 0., 1.); }`;

  // la presse : r = densité d'encre emportée (tailles), g = voile de surface, b = gaufrage
  const FS_TIRAGE = TETE + `
uniform sampler2D uS, uE, uP; uniform vec4 uCadre; uniform float uCote, uPapMm, uPression, uGrain;
void main(){ vec2 mm = mix(uCadre.xy, uCadre.zw, vUv); vec2 s = texture(uS, vUv).rg, e = texture(uE, mm / uCote + .5).rg;
  float pap = texture(uP, vec2(-mm.x, mm.y) / uPapMm + .37).a;                                  // le grain du papier, vu par la plaque
  float contact = smoothstep(.62 - .62 * uPression, .92 - .55 * uPression, pap + .22);
  float creux = s.r * e.g;
  float prise = smoothstep(.05, .55, creux * (.55 + .65 * uPression)) * (.50 + .55 * creux);
  prise *= mix(1., contact, uGrain * (1. - .55 * creux));
  float barbe = s.g * (1. - s.r) * .10 * e.g;                                                  // un souffle d'encre retenu par les barbes
  float voile = (1. - exp(-e.r * 2.6)) * mix(1., .35 + .8 * contact, .7) + barbe;
  o = vec4(clamp(prise, 0., 1.), clamp(voile, 0., 1.), s.r, 1.); }`;

  // la feuille imprimée, à plat, telle qu'on la voit : l'image est retournée de gauche à droite
  const ENCRES = {
    noir: { nom: 'Noir de vigne', c: '#14100d', l: '#ffc46a' }, bistre: { nom: 'Bistre', c: '#4a2a14', l: '#ff9d4d' }, sanguine: { nom: 'Sanguine', c: '#8e2f1c', l: '#ff7f6e' },
    prusse: { nom: 'Bleu de Prusse', c: '#10284a', l: '#7fc4ff' }, sapin: { nom: 'Vert de sapin', c: '#17382b', l: '#7df0c0' },
  };
  // trois façons de tirer la même plaque : papier, âge, encre qui éclaire au lieu d'assombrir (l : sa teinte)
  const MATIERES = {
    fin: { nom: 'Tirage fin', papier: 'velin', vieux: 0, lumi: 0 }, ancien: { nom: 'Impression ancienne', papier: 'chiffon', vieux: 1, lumi: 0 }, lumineux: { nom: 'Encre de lumière', papier: 'nuit', vieux: 0, lumi: 1 },
  };
  const GLSL_FEUILLE = `
vec3 lin3(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
// t : (tailles, voile) ; a : absorbance de l'encre
vec3 encrage(vec2 t, vec3 a){ return exp(-a * (t.x * 1.55 + t.y * .62)); }
float bfe(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*(3.-2.*f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.55); return mix(mix(h.x, h.y, u.x), mix(h.z, h.w, u.x), u.y); }
// un siècle dans un carton : bords brunis, piqûres, une auréole
vec3 vieillir(vec2 mm, float v){ if (v < .01) return vec3(1.); float b = smoothstep(96., 150., max(abs(mm.x), abs(mm.y)) + 16. * bfe(mm * .035)), p = smoothstep(.80, .90, bfe(mm * .21) * .6 + bfe(mm * .043 + 7.) * .5), q = smoothstep(.70, .86, bfe(mm * .75 + 3.)) * smoothstep(.55, .75, bfe(mm * .03 + 11.));
  float r = length(mm - vec2(92., -104.)) - 46. - 5. * bfe(mm * .06), a = exp(-r * r / 7.) * .55 + .16 * smoothstep(2., -2., r); return exp(-vec3(.10, .24, .52) * v * (b * 1.0 + p * .8 + q * 1.1 + a * .7 + .12 + .22 * bfe(mm * .016))); }
// l'encre de lumière : sa teinte glisse du centre vers les bords
vec3 lueur(vec2 t, vec2 mm, vec3 c){ float k = smoothstep(10., 118., length(mm)); vec3 c2 = mix(c, c.rbg, .6); return mix(c, c2, k) * (t.x * 1.35 + t.x * t.x * .9 + t.y * .05); }
`;
  const FS_PHOTO = TETE + GLSL_FEUILLE + `
uniform sampler2D uT, uP; uniform vec4 uVue, uCadre; uniform vec3 uAbs; uniform float uCote, uPapMm, uE, uVieux, uLumi, uLod; uniform vec3 uTeinte;
vec3 tir(vec2 mm){ vec2 u = (mm - uCadre.xy) / (uCadre.zw - uCadre.xy); return texture(uT, u).rgb * step(max(abs(mm.x), abs(mm.y)), uCote * .5); }
void main(){ vec2 mm = mix(uVue.xy, uVue.zw, vUv);
  vec4 P = texture(uP, mm / uPapMm + .37); vec2 q = vec2(-mm.x, mm.y);                          // le retournement
  float ga = texture(uP, (mm + vec2(-.12, -.15)) / uPapMm + .37).a - texture(uP, (mm + vec2(.12, .15)) / uPapMm + .37).a;
  vec2 b = abs(mm) - uCote * .5; float s = max(b.x, b.y), dedans = smoothstep(.3, -.3, s); vec2 nb = b.x > b.y ? vec2(sign(mm.x), 0.) : vec2(0., sign(mm.y));
  float bis = exp(-car(s / .8));
  vec3 c = lin3(P.rgb) * (1. - .40 * ga * mix(1., .55, dedans)) * (1.015 - .05 * dot(mm, vec2(.45, .55)) / 150.);
  c *= 1. - .26 * bis * dot(nb, vec2(.62, .78)) - .05 * bis;
  vec2 fil = (vec2(P.a, texture(uP, (mm + vec2(.7, .3)) / uPapMm + .37).a) - .5) * .05;
  c *= vieillir(mm, uVieux);
  vec3 t = tir(q + fil);
  float re = dot(vec2(tir(q - vec2(uE, 0.)).r - tir(q + vec2(uE, 0.)).r, tir(q + vec2(0., uE)).r - tir(q - vec2(0., uE)).r), vec2(.62, .78));
  if (uLumi > .5) { vec2 u = (q - uCadre.xy) / (uCadre.zw - uCadre.xy); float h = textureLod(uT, u, uLod).r * .6 + textureLod(uT, u, uLod + 1.4).r * .5; c += lueur(t.xy, mm, uTeinte) + lueur(vec2(h * .16, 0.), mm, uTeinte); c = c / (1. + .22 * c); }
  else { c *= encrage(t.xy, uAbs); c += max(0., re) * t.r * vec3(.045, .040, .034); }
  o = vec4(srgb(c) + (h2(gl_FragCoord.xy) - .5) / 255., 1.); }`;

  const programmes = (C) => { for (const fs of [FS_RELIEF, FS_MOMENTS, FS_TAMPON, FS_ESSUIE, FS_TIRAGE, FS_PHOTO]) C.programme(null, fs, 'cuivre'); };
  function creer(C, o) {
    o = o || {};
    const gl = C.gl, T = o.taille || 2048, cote = o.cote || 228, dc = cote / 2, cadre = [-dc, -dc, dc, dc];
    const P = {}; const prog = (n, fs) => P[n] || (P[n] = C.programme(null, fs, 'cuivre ' + n));
    const S = C.cible(T, T, { format: 'rg16f' }), Tm = Math.min(1024, T >> 1);
    const relief = O.feuilleMip(C, T, T, 6), moments = mip16(C, Tm, 5);
    const E = C.double(1024, 1024, { format: 'rg16f' });
    const tir = O.feuilleMip(C, T, T, 6);
    const papier = (n) => C['_gvPap_' + n] || (C['_gvPap_' + n] = GV.papier.creer(C, n));
    let mat = MATIERES.fin, pap = papier(mat.papier);
    const pin = GV.trait.pinceau(C, 8192); let touche = null;          // rectangle changé depuis la dernière image (mm de carte)
    const marquer = (r) => { touche = touche ? [Math.min(touche[0], r[0]), Math.min(touche[1], r[1]), Math.max(touche[2], r[2]), Math.max(touche[3], r[3])] : r.slice(); }, TOUT = [-dc, -dc, dc, dc];
    let outil = { largeur: o.largeur || .32 }, blocs = [], e = { av: null, vit: 0 }, sale = null, tirages = 0, graine = 1;
    const cs = { w: T, h: T, cadre };
    O.vider(C, S); vider2(); tout();

    function vider2() { graine = 1; marquer(TOUT); O.vider(C, E.lire); O.vider(C, E.ecrire); }
    function tout() { sale = [-1e9, -1e9, 1e9, 1e9]; }
    function graver(pts) {
      if (!pts || pts.length < 4) return;
      blocs.push({ pts: Float32Array.from(pts), outil });
      const b = [1e9, 1e9, -1e9, -1e9]; pin.vider(); O.segmenter(pts, 0, pts.length >> 2, outil, BURIN, e, pin, b); pin.peindre(S, cadre, { sillon: true });
      if (b[0] <= b[2]) sale = sale ? [Math.min(sale[0], b[0] - 1), Math.min(sale[1], b[1] - 1), Math.max(sale[2], b[2] + 1), Math.max(sale[3], b[3] + 1)] : [b[0] - 1, b[1] - 1, b[2] + 1, b[3] + 1];
    }
    // à appeler avant de dessiner : met les cartes dérivées à jour
    function ajour() {
      if (!sale) return; marquer(sale); const r = O.enPixels(cs, sale), pmm = cote / T; sale = null;
      if (r[2] <= r[0] || r[3] <= r[1]) return;
      const u = { uS: S, uTx: [1 / T, 1 / T], uPmm: pmm };
      relief.refaire(prog('relief', FS_RELIEF), u, r[0], r[1], r[2], r[3]);
      const k = T / Tm; moments.refaire(prog('moments', FS_MOMENTS), u, Math.floor(r[0] / k), Math.floor(r[1] / k), Math.min(Tm, Math.ceil(r[2] / k)), Math.min(Tm, Math.ceil(r[3] / k)));
    }
    const passeE = (n, fs, u) => { marquer(TOUT); gl.disable(gl.SCISSOR_TEST); C.passe(prog(n, fs), E, Object.assign({ uE: E.lire, uCote: cote, uGr: graine }, u)); };
    // un geste ne touche qu'un rectangle : on le calcule dans l'une des deux cartes, puis on le recopie dans l'autre
    function passeRect(n, fs, u, r) {
      const k = 1024 / cote, x0 = Math.max(0, Math.floor((r[0] + dc) * k)), y0 = Math.max(0, Math.floor((r[1] + dc) * k)), x1 = Math.min(1024, Math.ceil((r[2] + dc) * k)), y1 = Math.min(1024, Math.ceil((r[3] + dc) * k)); if (x1 <= x0 || y1 <= y0) return; marquer(r);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0); C.passe(prog(n, fs), E.ecrire, Object.assign({ uE: E.lire, uCote: cote, uGr: graine }, u)); gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, E.ecrire.f); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, E.lire.t); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x0, y0, x1 - x0, y1 - y0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function tamponner(x, y, r, f) { graine = (graine + 1.37) % 97; r = r || 26; passeRect('tampon', FS_TAMPON, { uP: [x, -y, r], uF: f == null ? .5 : f }, [x - r * 1.12, -y - r * 1.12, x + r * 1.12, -y + r * 1.12]); }
    function essuyer(x0, y0, x1, y1, r, f) { graine = (graine + .013) % 97; r = r || 24; passeRect('essuie', FS_ESSUIE, { uP: [x0, -y0, x1, -y1], uRF: [r, f == null ? .4 : f] }, [Math.min(x0, x1) - r, Math.min(-y0, -y1) - r, Math.max(x0, x1) + r, Math.max(-y0, -y1) + r]); }

    function region(c, n) {     // sillons d'une région, à une autre définition
      const K = C.cible(n, n, { format: 'rg16f' }); O.vider(C, K); const et = { av: null, vit: 0 };
      for (const b of blocs) { pin.vider(); O.segmenter(b.pts, 0, b.pts.length >> 2, b.outil, BURIN, et, pin, null); pin.peindre(K, c, { sillon: true }); }
      return K;
    }
    let der = { pression: .8, grain: .8 };
    const uTir = (s, c, q) => ({ uS: s, uE: E.lire, uP: pap, uCadre: c, uCote: cote, uPapMm: pap.mm, uPression: q.pression, uGrain: q.grain });
    function imprimer(q) {
      der = Object.assign({}, der, q); tirages++; mat = MATIERES[der.matiere] || MATIERES.fin; pap = papier(mat.papier);
      tir.refaire(prog('tirage', FS_TIRAGE), uTir(S, cadre, der), 0, 0, T, T);
      // le papier a pris l'encre : il en reste un peu au fond des tailles (voir FS_RESTE)
      figer(); passeE('reste', TETE + 'uniform sampler2D uE; void main(){ vec2 e = texture(uE, vUv).rg; o = vec4(e.r * .30, e.g * .38, 0., 1.); }', {});
    }
    let Eg = null;               // l'encrage au moment du tirage : pour refaire la photo en haute définition
    function figer() { if (!Eg) Eg = C.cible(1024, 1024, { format: 'rg16f' }); gl.disable(gl.SCISSOR_TEST); C.passe(prog('copie', TETE + 'uniform sampler2D uE; void main(){ o = texture(uE, vUv); }'), Eg, { uE: E.lire }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }

    /* la feuille imprimée (296 mm, marges comprises), recalculée à la définition demandée, tuile par tuile */
    const uFeu = (q) => ({ uAbs: GV.trait.absorbance((ENCRES[q.encre] || ENCRES.noir).c), uTeinte: GV.trait.lumiere((ENCRES[q.encre] || ENCRES.noir).l), uVieux: mat.vieux, uLumi: mat.lumi });
    // la dernière feuille tirée, en petit (pour la pile des épreuves)
    let ep = null;
    function epreuve(q, n) { n = n || 1024; if (!ep) { ep = C.cible(n, n, { format: 'rgba8', mip: true, aniso: true }); } gl.disable(gl.SCISSOR_TEST); const d = VERSO / 2;
      C.passe(prog('photo', FS_PHOTO), ep, Object.assign({ uT: { t: tir.t }, uP: pap, uVue: [-d, -d, d, d], uCadre: cadre, uCote: cote, uPapMm: pap.mm, uE: .3, uLod: Math.log2(2.2 * T / cote) }, uFeu(q || {}))); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, ep.t); gl.generateMipmap(gl.TEXTURE_2D); return ep; }
    async function photo(largeur, q) {
      q = q || {}; largeur = Math.min(6000, Math.round(largeur || 3000)); const TU = 1000, mg = 8, n = TU + 2 * mg, mm = VERSO / largeur;
      const cv = document.createElement('canvas'); cv.width = cv.height = largeur; const g = cv.getContext('2d');
      const K = C.cible(n, n, { format: 'rgba8' }), ss = largeur <= 4200 ? 2 : 1, Kt = C.cible(n * ss, n * ss, { format: 'rgba8', mip: true }), px = new Uint8Array(n * n * 4);
      for (let y = 0; y < largeur; y += TU) for (let x = 0; x < largeur; x += TU) {
        const x0 = -VERSO / 2 + (x - mg) * mm, y0 = -VERSO / 2 + (y - mg) * mm, v = [x0, y0, x0 + n * mm, y0 + n * mm], c = [-v[2], v[1], -v[0], v[3]];
        const Ks = region(c, n * ss);            // taille calculée deux fois plus fin que l'image : bords sans escalier
         gl.disable(gl.SCISSOR_TEST);
        C.passe(prog('tirage', FS_TIRAGE), Kt, Object.assign(uTir(Ks, c, der), { uE: Eg || E.lire }));
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, Kt.t); gl.generateMipmap(gl.TEXTURE_2D);
        C.passe(prog('photo', FS_PHOTO), K, Object.assign({ uT: Kt, uP: pap, uVue: v, uCadre: c, uCote: cote, uPapMm: pap.mm, uE: Math.max(.09, mm), uLod: Math.max(0, Math.log2(2.2 * ss / mm)) }, uFeu(q)));
        gl.bindFramebuffer(gl.FRAMEBUFFER, K.f); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); C.liberer(Ks);
        const im = new ImageData(new Uint8ClampedArray(px.buffer.slice(0)), n, n); g.putImageData(im, x - mg, y - mg, mg, mg, TU, TU);
        await new Promise((r) => setTimeout(r, 0));
      }
      C.liberer(K); C.liberer(Kt); return cv;
    }

    return {
      cote, S, relief, moments, tirage: tir, get papier() { return pap; }, get matiere() { return mat; }, epreuve,
      changements() { const r = touche; touche = null; return r && [r[0], -r[3], r[2], -r[1]]; },
      habiller(m) { mat = MATIERES[m] || MATIERES.fin; pap = papier(mat.papier); der.matiere = m; },
      encrerCreux() { passeE('creux', TETE + 'uniform sampler2D uE; void main(){ o = vec4(0., 1., 0., 1.); }', {}); }, get encre() { return E.lire; }, get tirages() { return tirages; },
      graver, ajour, tamponner, essuyer, imprimer, photo,
      outil(x) { outil = Object.assign({}, outil, x); },
      encrerTout(q) { gl.disable(gl.SCISSOR_TEST); passeE('plein', TETE + 'uniform sampler2D uE; uniform vec2 uQ; void main(){ vec2 m = vUv * 40.; o = vec4(uQ.x * (.8 + .4 * bruit(m)), uQ.y, 0., 1.); }', { uQ: [q == null ? 1 : q, 1] }); },
      nettoyer() { vider2(); },
      effacer() { blocs = []; e = { av: null, vit: 0 }; O.vider(C, S); vider2(); tout(); },
      points() { let n = 0; for (const b of blocs) n += b.pts.length; const a = new Float32Array(n); n = 0; for (const b of blocs) { a.set(b.pts, n); n += b.pts.length; } return a; },
      // couverture moyenne de l'encre (contrôles) : [pellicule, creux]
      mesurer() { const d = C.lire(E, 0, 0, 1024, 1024); let a = 0, b = 0; for (let i = 0; i < d.length; i += 4) { a += d[i]; b += d[i + 1]; } return [a / d.length * 4, b / d.length * 4]; },
      detruire() { for (const x of [S, E, Eg, ep]) if (x) C.liberer(x); relief.liberer(); moments.liberer(); tir.liberer(); pin.liberer(); for (const k in P) C.liberer(P[k]); blocs = []; },
    };
  }
  /* un dessin que rien ne superpose à son miroir : une spirale de pendule (deux axes à l'unisson, déphasés d'un quart de tour), ses loges,
     et deux mots gravés à l'endroit sur le cuivre, qui se liront à l'envers sur le papier. Points du contrat. */
  function nautile() {
    const P = []; let t = 0; const trait = (n, f, v) => { let a = f(0); P.push(a[0], a[1], 0, t); for (let i = 0; i <= n; i++) { a = f(i / n); t += v; P.push(a[0], a[1], 1, t); } P.push(a[0], a[1], 0, t); };
    const cx = 22, cy = 20, r = (a) => 116 * Math.exp(-.178 * a), pt = (a, k) => [cx + r(a) * k * Math.cos(a + 3.5), cy + r(a) * k * Math.sin(a + 3.5)];
    for (let j = 0; j < 9; j++) trait(2600, (u) => pt(u * 19, 1 - .011 * j * (1 + .5 * Math.sin(u * 60))), .0022);
    // les loges : chacune un arc de la spirale à la précédente, hachuré
    for (let k = 0; k < 34; k++) { const a = .32 + k * .335; for (let j = 0; j < 8; j++) trait(130, (u) => { const b = a + j * .62 / r(a + .4) + .42 * Math.sin(u * Math.PI) * (1 - .3 * u), q = pt(b, 1), z = pt(b + 6.2832, 1); return [q[0] + (z[0] - q[0]) * u, q[1] + (z[1] - q[1]) * u]; }, .0052); }
    const F = { G: [[[1, .82], [.8, .97], [.5, 1], [.2, .93], [.03, .7], [0, .5], [.03, .3], [.2, .07], [.5, 0], [.8, .04], [1, .18], [1, .46], [.6, .46]]], A: [[[0, 0], [.5, 1], [1, 0]], [[.19, .36], [.81, .36]]], U: [[[0, 1], [0, .32], [.08, .12], [.28, .01], [.5, 0], [.72, .01], [.92, .12], [1, .32], [1, 1]]], C: [[[1, .82], [.8, .97], [.5, 1], [.2, .93], [.03, .7], [0, .5], [.03, .3], [.2, .07], [.5, 0], [.8, .03], [1, .18]]],
      H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .52], [1, .52]]], E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, .53], [.78, .53]]], D: [[[0, 0], [0, 1], [.5, 1], [.82, .9], [1, .66], [1, .34], [.82, .1], [.5, 0], [0, 0]]], R: [[[0, 0], [0, 1], [.62, 1], [.9, .93], [1, .76], [.9, .58], [.62, .5], [0, .5]], [[.55, .5], [1, 0]]], O: [[[.5, 0], [.2, .07], [.03, .3], [0, .5], [.03, .7], [.2, .93], [.5, 1], [.8, .93], [.97, .7], [1, .5], [.97, .3], [.8, .07], [.5, 0]]], I: [[[.5, 0], [.5, 1]]], T: [[[0, 1], [1, 1]], [[.5, 1], [.5, 0]]] };
    const mot = (m, x, y, h) => { for (const c of m) { const l = c === 'I' ? h * .3 : h * .68; for (const L of F[c]) { const Q = L.map(([a, b]) => [x + a * l, y + b * h]); let D = 0; const s = Q.map((q, i) => (D += i ? Math.hypot(q[0] - Q[i - 1][0], q[1] - Q[i - 1][1]) : 0)); for (const e of [0, .28]) trait(Math.max(8, Math.round(D / .4)), (u) => { const d = u * D; let i = 1; while (i < Q.length - 1 && s[i] < d) i++; const k = (d - s[i - 1]) / Math.max(1e-6, s[i] - s[i - 1]); return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * k + e, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * k + e]; }, .006); } x += l + h * .26; } };
    mot('GAUCHE', -103, -101, 12.5); mot('DROITE', 41, -101, 12.5);
    return new Float32Array(P);
  }

  // moments en 16 bits flottants : même mécanique que la feuille, autre format
  function mip16(C, n, niveaux) { return O.feuilleMip(C, n, n, niveaux, C.gl.RGBA16F); }

  GV.cuivre = { programmes, creer, ENCRES, MATIERES, nautile, GLSL_FEUILLE, FEUILLE: VERSO, BURIN };
})();

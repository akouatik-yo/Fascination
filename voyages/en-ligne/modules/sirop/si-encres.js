/* La Lettre dans le sirop · la matière des encres (voir CONTRAT.md, section 3). Employé par tous les bancs.
   On reçoit des CONCENTRATIONS ; l'absorbance s'additionne (loi de Beer-Lambert), la fluorescence aussi, moins ce que les
   encres se volent entre elles. Trois lumières : table lumineuse, lumière noire, fenêtre d'atelier.
   Autour de la couleur : bords plus denses, relief de liquide, ombre teintée sur la table, halo sous lumière noire.

   const r = SI.encres.rendu(gl);   r.dessiner({ c0, c1, vue, lumiere, regard, … });   r.detruire();
   Options en plus du contrat (toutes facultatives) :
     fond      texture, couleur linéaire du fond vu à travers le liquide (à la place du fond intégré), en pixels de `vue`
     reflets   texture, lumière ajoutée par-dessus (verre), en pixels de `vue` ; true : prise dans l'alpha de `fond`
     epaisseur 1 : profondeur optique de la cuve      bord 0..1.5 : densité des bords      relief 0..1.5
     ombre     0..1.5 : ombre teintée                         halo 0..2
     volume    0 (défaut) à 1.5 : le trait prend du corps, un filet clair côté lampe et un éclat (deux cylindres)
     neuf      false : la matière n'a pas changé depuis le dernier appel, l'ombre et le halo gardés resservent */
(function (SI) {
  'use strict';
  const N = SI.noyau;
  const v3 = (a) => 'vec3(' + a.map((x) => x.toFixed(4)).join(',') + ')';
  const PROF = 2.0;    // profondeur optique : à la concentration 1, la couleur est celle du flacon

  /* lumière noire : teinte et force d'émission de chaque encre ; les encres muettes gardent une lueur de braise pour qu'on les suive */
  const LUEUR = [[0.20, 1.70, 0.12], [2.10, 0.10, 0.62], [0.30, 0.125, 0.045], [0.010, 0.135, 1.10], [0.36, 0.02, 0.90]];

  const GLSL = `
#define SI_PROF ${PROF.toFixed(3)}
/* profondeur optique (rouge, vert, bleu) d'un mélange : les absorbances s'ajoutent */
vec3 siOD(vec4 c0, vec4 c1){
  vec4 c = max(c0, 0.); float k = max(c1.r, 0.);
  return SI_PROF * (c.r * ${v3(N.ENCRES[0].A)} + c.g * ${v3(N.ENCRES[1].A)} + c.b * ${v3(N.ENCRES[2].A)} + c.a * ${v3(N.ENCRES[3].A)} + k * ${v3(N.ENCRES[4].A)});
}
/* lumière qui reste après la traversée */
vec3 siTransmis(vec4 c0, vec4 c1){ return exp(-siOD(c0, c1)); }
/* lumière émise sous lumière noire : elle sature avec la concentration, et les encres sombres en mangent une part */
vec3 siEmis(vec4 c0, vec4 c1){
  vec4 c = max(c0, 0.); float k = max(c1.r, 0.);
  vec4 s = 1. - exp(-1.5 * c); float sk = 1. - exp(-1.5 * k);
  vec3 e = s.r * ${v3(LUEUR[0])} + s.g * ${v3(LUEUR[1])} + s.b * ${v3(LUEUR[2])} + s.a * ${v3(LUEUR[3])} + sk * ${v3(LUEUR[4])};
  float mange = c.b * 1.1 + c.a * .55 + k * .5;
  return e * exp(-mange * .55 * step(.001, c.r + c.g));
}
/* nacre : reflet irisé d'une paillette ; o = orientation (0..1 pour un demi-tour), e = éclat */
vec3 siNacre(float o, float e){
  vec3 ir = .5 + .5 * cos(6.2832 * (vec3(.02, .36, .68) + o * 1.15 + e * .22));
  return e * mix(vec3(.93, .95, 1.), ir * 1.25 + .1, .42);
}
/* tourbillons : bleu = sens horaire (négatif), orange = sens inverse ; s dans -1..1 */
vec3 siVort(float s, float nuit){
  float a = clamp(abs(s), 0., 1.), b = pow(a, .75);
  vec3 vif = s < 0. ? vec3(.03, .22, .80) : vec3(.95, .30, .03);
  vec3 fonce = s < 0. ? vec3(.006, .03, .20) : vec3(.36, .045, .012);
  vec3 jour = mix(vec3(.93, .92, .89), mix(vif, fonce, smoothstep(.55, 1., a)), smoothstep(0., .62, b));
  vec3 noir = (s < 0. ? vec3(.10, .42, 1.25) : vec3(1.35, .46, .08)) * b * b * 1.3 + vec3(.9, .85, .8) * smoothstep(.75, 1., a) * .35;
  return mix(jour, noir, nuit);
}
vec3 siSRGB(vec3 c){ c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 siCourbe(vec3 c){ vec3 g = c - .78; return mix(c, .78 + .22 * (1. - exp(-g / .22)), step(.78, c)); }      // épaule douce : rien ne brûle
vec3 siCourbeNuit(vec3 c){ float m = max(c.r, max(c.g, c.b)); vec3 a = c * (1. - exp(-m)) / max(m, 1e-4); return a + max(m - 1.5, 0.) * .05; }
float siHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float siTrame(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float siBruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(siHash(i), siHash(i + vec2(1, 0)), f.x), mix(siHash(i + vec2(0, 1)), siHash(i + vec2(1, 1)), f.x), f.y); }
`;

  const TETE = '#version 300 es\nprecision highp float; precision highp sampler2D;\nin vec2 vUv; out vec4 o;\n';

  /* 1. réduction : lumière transmise et lumière émise, en petit */
  const FS_PETIT = TETE + GLSL + `
uniform sampler2D uC0, uC1, uMasque; uniform vec4 uCadre; uniform vec2 uPas; uniform float uEch, uNuit, uAMasque;
void main(){
  vec3 s = vec3(0.);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++){
    vec2 u = mix(uCadre.xy, uCadre.zw, vUv + (vec2(float(i), float(j)) - 1.5) * .25 * uPas);
    vec4 a = texture(uC0, u) * uEch, b = texture(uC1, u) * uEch;
    s += uNuit > .5 ? siEmis(a, b) : siTransmis(a, b);
  }
  o = vec4(s / 16., 1.);
}`;
  const FS_FLOU = TETE + `
uniform sampler2D uT; uniform vec2 uD;
void main(){
  vec3 s = texture(uT, vUv).rgb * .1964825; vec2 a = uD * 1.4117647, b = uD * 3.2941176, c = uD * 5.1764706;
  s += (texture(uT, vUv + a).rgb + texture(uT, vUv - a).rgb) * .2969069;
  s += (texture(uT, vUv + b).rgb + texture(uT, vUv - b).rgb) * .0944703;
  s += (texture(uT, vUv + c).rgb + texture(uT, vUv - c).rgb) * .0103814;
  o = vec4(s, 1.);
}`;

  /* 2. l'image */
  const FS_IMAGE = TETE + GLSL + `
uniform sampler2D uC0, uC1, uOmbre, uHalo, uFond, uReflets, uMasque, uVit, uVort;
uniform vec4 uCadre; uniform vec2 uPx, uTaille, uDecal;
uniform float uEch, uEpais, uBord, uRelief, uOmbreF , uHaloF, uAFond, uAReflets, uAMasque, uAVit, uVortEch, uT, uEchelleVue, uVolume;
uniform int uLum, uRegard;
vec3 table(vec2 p){            // la table lumineuse seule : opaline, un rien plus vive au centre
  vec2 d = (p - .5) * vec2(uTaille.x / uTaille.y, 1.); float r = dot(d, d);
  return vec3(.955, .957, .950) * (1.02 - .16 * r) + (siBruit(p * uTaille / 210.) - .5) * .006;
}
vec3 papier(vec2 p){           // fenêtre d'atelier : fond de porcelaine, jour qui tombe de gauche
  vec2 q = p * vec2(uTaille.x / uTaille.y, 1.);
  float jour = smoothstep(1.5, -.25, dot(q - vec2(.1, .95), vec2(.62, -.55)));
  vec3 f = mix(vec3(.50, .47, .44), vec3(.93, .885, .80), jour);
  return f * (.985 + .03 * siBruit(p * uTaille / 3.1) - .015);
}
void main(){
  vec2 uv = mix(uCadre.xy, uCadre.zw, vUv);
  vec4 c0 = texture(uC0, uv) * uEch, c1 = texture(uC1, uv) * uEch;
  /* voisinage : pente et creux de la matière, au pas de l'écran */
  vec2 e = uPx * uEchelleVue;
  vec4 g0 = texture(uC0, uv + vec2(e.x, 0.)) * uEch, d0 = texture(uC0, uv - vec2(e.x, 0.)) * uEch, h0 = texture(uC0, uv + vec2(0., e.y)) * uEch, b0 = texture(uC0, uv - vec2(0., e.y)) * uEch;
  vec4 g1 = texture(uC1, uv + vec2(e.x, 0.)) * uEch, d1 = texture(uC1, uv - vec2(e.x, 0.)) * uEch, h1 = texture(uC1, uv + vec2(0., e.y)) * uEch, b1 = texture(uC1, uv - vec2(0., e.y)) * uEch;
  vec4 m0 = .25 * (g0 + d0 + h0 + b0), m1 = .25 * (g1 + d1 + h1 + b1);
  vec4 a0 = c0 + (c0 - m0) * uBord, a1 = c1; a1.r += (c1.r - m1.r) * uBord;      // le bord garde plus d'encre
  a0 = max(a0, 0.) * uEpais; a1.r = max(a1.r, 0.) * uEpais;
  const vec4 un = vec4(.8, .9, 1.1, 1.);
  vec2 pente = vec2(dot(g0 - d0, un) + g1.r - d1.r, dot(h0 - b0, un) + h1.r - b1.r) * .5;
  float qte = dot(max(c0, 0.), un) + max(c1.r, 0.);
  vec3 T = siTransmis(a0, a1), col; float nuit = uLum == 1 ? 1. : 0.;
  vec3 fond = uAFond > .5 ? texture(uFond, vUv).rgb : (uLum == 0 ? table(vUv) : uLum == 2 ? papier(vUv) : vec3(.0045, .0035, .0125) * (1.3 - 1.4 * length(vUv - .5)));
  if (uRegard == 2){
    float w = texture(uVort, uv).r / max(uVortEch, 1e-6);
    col = siVort(clamp(w, -1., 1.), nuit) * (nuit > .5 ? vec3(1.) : fond / max(max(fond.r, fond.g), .3));
    col *= mix(vec3(1.), exp(-.22 * siOD(c0, c1)), 1. - nuit);
  } else if (uRegard == 1){
    vec2 v = uAVit > .5 ? texture(uVit, uv).rg : vec2(-pente.y, pente.x);
    float vit = length(v); vec2 d = vit > 1e-6 ? v / vit : vec2(1., 0.), p = vUv * uTaille;
    float s = 0., pd = 0.;
    for (int i = -6; i <= 6; i++){ float k = 1. - abs(float(i)) / 7.; vec2 q = p + d * float(i) * 3.1; s += k * (siBruit(q * .55) * .6 + siHash(floor(q * .5)) * .4); pd += k; }
    s = smoothstep(.40, .66, s / pd);
    float o1 = fract(atan(d.y, d.x) / 3.14159265 + 1.);
    float ecl = .5 + .5 * cos(6.2832 * (o1 - .18));                 // une paillette ne brille que tournée vers la lampe
    vec3 na = siNacre(o1, .10 + ecl * (.30 + .75 * s));
    vec3 lit = nuit > .5 ? vec3(.012, .014, .030) : vec3(.055, .075, .105);
    col = lit + na * (nuit > .5 ? .55 : .80) * mix(vec3(1.), exp(-.35 * siOD(c0, c1)), .9);
    if (nuit > .5) col += siEmis(a0, a1) * .35;
  } else if (uLum == 1){
    vec3 em = siEmis(a0, a1), ha = texture(uHalo, vUv).rgb, om = texture(uOmbre, vUv).rgb;
    float coeur = 1. - exp(-1.1 * qte);
    em *= .40 + .85 * coeur;                                         // le cœur d'un filament brûle plus fort
    em *= 1. + uRelief * .22 * clamp(dot(pente, vec2(-.5, .8)) * 2., -.7, 1.2);
    col = fond * exp(-.4 * siOD(a0, a1)) + em * 1.05 + (om * om * .22 + ha * .55 * ha / (.25 + ha)) * uHaloF;
  } else {
    /* l'encre prive la table d'un peu de sa propre lumière : une ombre teintée, floue, à peine décalée */
    vec3 om = texture(uOmbre, vUv + uDecal).rgb, la = texture(uHalo, vUv + uDecal * 1.8).rgb;
    float f = uLum == 2 ? .66 : .46;
    vec3 ombre = mix(vec3(1.), om * (.55 + .45 * la), clamp(f * uOmbreF, 0., 1.));
    if (uLum == 2) T *= mix(vec3(1.), sqrt(T), .55);                 // le jour traverse deux fois
    col = fond * ombre * T;
    float li = clamp(dot(pente, vec2(-.45, .85)), -1., 1.);
    float liq = smoothstep(.02, .5, qte);
    if (uLum == 0){ col *= 1. + uRelief * .16 * li; }                // légère lentille : un flanc plus clair, l'autre plus sombre
    else {
      col *= 1. + uRelief * .30 * li;
      vec3 n = normalize(vec3(-pente * 1.5, 1.)); float sp = pow(max(dot(n, normalize(vec3(-.42, .62, .95))), 0.), 46.);
      col += uRelief * sp * liq * vec3(1., .95, .86) * .16 * smoothstep(.04, .35, length(pente));
    }
  }
  if (uVolume > 0. && uRegard == 0){                                  // un boudin d'encre dans l'épaisseur du sirop : hauteur lue dans la matière un peu floue
    vec2 h = 1. / vec2(textureSize(uOmbre, 0)); const vec3 k = vec3(.4, .4, .2); float s = nuit > .5 ? 1. : -1.;
    vec2 gr = s * vec2(dot(texture(uOmbre, vUv + vec2(h.x, 0.)).rgb - texture(uOmbre, vUv - vec2(h.x, 0.)).rgb, k), dot(texture(uOmbre, vUv + vec2(0., h.y)).rgb - texture(uOmbre, vUv - vec2(0., h.y)).rgb, k));
    float corps = smoothstep(.10, .60, qte), l = dot(gr, vec2(-.55, .83)); vec3 n = normalize(vec3(-gr * 3.2, 1.));
    float sp = pow(max(dot(n, normalize(vec3(-.36, .54, 1.))), 0.), 70.) * smoothstep(.02, .10, length(gr));
    col *= 1. + uVolume * corps * clamp(l * 1.3, -.42, .55);
    col += uVolume * corps * sp * (nuit > .5 ? vec3(.30, .34, .55) : vec3(.42, .41, .38));
  }
  if (uAMasque > .5){ float m = smoothstep(.35, .65, texture(uMasque, uv).r); col = mix(col, uAFond > .5 ? fond : fond * .86, m); }
  if (uAReflets > 1.5) col += texture(uFond, vUv).a * (nuit > .5 ? vec3(.62, .50, 1.) : vec3(1., .97, .92)); else if (uAReflets > .5) col += texture(uReflets, vUv).rgb;
  col = nuit > .5 ? siCourbeNuit(col) : siCourbe(col);
  o = vec4(siSRGB(col) + (siTrame(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

  const LUMS = { blanc: 0, noir: 1, atelier: 2 }, REGARDS = { encre: 0, nacre: 1, vorticite: 2 };

  function rendu(gl) {
    const C = N.vgl(gl);
    const P = { petit: C.programme(null, FS_PETIT, 'encres : réduction'), flou: C.programme(null, FS_FLOU, 'encres : flou'), image: C.programme(null, FS_IMAGE, 'encres : image') };
    const zero = C.texture(1, 1, { donnees: new Uint8Array(4) });
    let A = null, B = null, H = null, cle = '';
    const tex = (x) => (x && x._type === 'double' ? x.lire : x) || null;
    function tampons(l, h) {
      const k = 200 / Math.max(l, h), w = Math.max(8, Math.round(l * k)), ht = Math.max(8, Math.round(h * k));
      if (A && A.w === w && A.h === ht) return false;
      [A, B, H].forEach((x) => C.liberer(x));
      A = C.cible(w, ht); B = C.cible(w, ht); H = C.cible(w, ht);
      return true;
    }
    function dessiner(p) {
      if (C.perdu || !P.image) return;
      const c0 = tex(p.c0) || zero, c1 = tex(p.c1) || zero, lum = LUMS[p.lumiere] || 0, regard = p.regard === 'vorticite' && !p.vort ? 0 : REGARDS[p.regard] || 0;
      const vue = p.vue || [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight], uv = p.uv || [0, 0, 1, 1];
      const ech = p.echelle == null ? 1 : p.echelle, or = (v, d) => (v == null ? d : v);
      const change = tampons(vue[2], vue[3]), k2 = lum === 1 ? 'n' : 'j';
      if (regard === 0 && (change || p.neuf !== false || cle !== k2)) {
        cle = k2;
        C.passe(P.petit, A, { uC0: c0, uC1: c1, uCadre: uv, uPas: [1 / A.w, 1 / A.h], uEch: ech, uNuit: lum === 1 ? 1 : 0 });
        C.passe(P.flou, B, { uT: A, uD: [0.55 / A.w, 0] }); C.passe(P.flou, A, { uT: B, uD: [0, 0.55 / A.h] });
        C.passe(P.flou, B, { uT: A, uD: [2.3 / A.w, 0] }); C.passe(P.flou, H, { uT: B, uD: [0, 2.3 / A.h] });
        C.passe(P.flou, B, { uT: H, uD: [3.4 / A.w, 0] }); C.passe(P.flou, H, { uT: B, uD: [0, 3.4 / A.h] });
      }
      const cible = p.cible ? (p.cible._type ? p.cible : { f: p.cible, w: vue[2], h: vue[3] }) : null;
      const gx = p.px || [(uv[2] - uv[0]) / vue[2], (uv[3] - uv[1]) / vue[3]];
      C.passe(P.image, cible, {
        uC0: c0, uC1: c1, uOmbre: A, uHalo: H, uFond: tex(p.fond) || zero, uReflets: (p.reflets !== true && tex(p.reflets)) || zero, uMasque: tex(p.masque) || zero, uVit: tex(p.vit) || zero, uVort: tex(p.vort) || zero,
        uCadre: uv, uPx: gx, uEchelleVue: or(p.pas, Math.max(1, Math.min(vue[2], vue[3]) / 700)), uTaille: [vue[2], vue[3]], uDecal: p.decal || (lum === 2 ? [-0.011, 0.014 * vue[2] / vue[3]] : [-0.006, 0.010 * vue[2] / vue[3]]),
        uEch: ech, uEpais: or(p.epaisseur, 1), uBord: or(p.bord, 0.55), uRelief: or(p.relief, 1), uOmbreF: or(p.ombre, 1), uHaloF: or(p.halo, 1), uVolume: p.volume || 0,
        uAFond: p.fond ? 1 : 0, uAReflets: p.reflets === true ? 2 : p.reflets ? 1 : 0, uAMasque: p.masque ? 1 : 0, uAVit: p.vit ? 1 : 0, uVortEch: p.vortEchelle || 1, uT: p.t || 0, uLum: lum, uRegard: regard,
      }, { vue });
    }
    return { dessiner, detruire() { [A, B, H, zero, P.petit, P.flou, P.image].forEach((x) => C.liberer(x)); A = B = H = null; } };
  }

  /* couleur d'une encre pour l'interface (pastille), à une concentration donnée, sous une lumière donnée */
  function css(i, c, lumiere) {
    const enc = N.ENCRES[i], k = c == null ? 1 : c, s = (x) => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055)));
    const v = lumiere === 'noir' ? LUEUR[i].map((x) => { const y = x * (1 - Math.exp(-1.5 * k)); return 1 - Math.exp(-y * 1.4); }) : enc.A.map((a) => 0.955 * Math.exp(-PROF * a * k));
    return 'rgb(' + v.map(s).join(',') + ')';
  }

  const programmes = () => [[null, FS_PETIT, 'encres : réduction'], [null, FS_FLOU, 'encres : flou'], [null, FS_IMAGE, 'encres : image']];
  SI.encres = { programmes, GLSL, PROF, LUEUR, rendu, css };
})(window.SI);

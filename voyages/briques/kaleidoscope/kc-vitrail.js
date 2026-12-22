/* La Cathédrale de poche · le maître verrier : de l'image du tube au vitrail.
   Au moment du gel, trois textures sont faites depuis l'ÉTAT du tube (pas depuis des pixels) :
   - couleur : l'image exacte de l'oculaire (KC.miroirs.dessiner, même nuanceur), à la définition de la rose ;
   - plombs : la distance (en rayons de rose) au contour de pièce le plus proche. Les contours viennent de la géométrie
     des pièces (KC.pieces.contour), tracés dans la cellule puis repliés par le pli des miroirs (KC.miroirs.glsl) :
     un champ de distance, donc des plombs nets à tout grossissement, sans escaliers ;
   - lumière : le verre tel que le soleil le traverse (transmission linéaire × ouverture, plombs et pierre ôtés), avec
     ses niveaux réduits (pénombre qui s'élargit avec la distance) et sa couleur moyenne (lumière rebondie).
   Le remplage de pierre est une fonction de distance analytique qui suit le montage : autant de meneaux que de miroirs
   images (les joints des miroirs deviennent la pierre), une tête de lancette et un oculus par secteur.
   Pose KC.vitrail. Outils GL communs à vitrail, nef et lumière : KC.vitrail.gl. Contrat : CONTRAT.md §5. */
(function () {
  'use strict';
  const KC = window.KC;

  /* ───────────── outils GL (partagés par kc-nef.js et kc-lumiere.js) ───────────── */
  const OG = {
    caps: null,
    capacites(gl) {
      if (OG.caps && OG.caps.gl === gl) return OG.caps;
      const flt = !!gl.getExtension('EXT_color_buffer_float');
      gl.getExtension('OES_texture_float_linear');
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      OG.caps = { gl, flt, aniso, maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE), maxEch: flt ? gl.getParameter(gl.MAX_SAMPLES) : 0 };
      return OG.caps;
    },
    programme(gl, vs, fs, nom) {
      const p = gl.createProgram();
      const faire = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          const num = src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
          throw new Error('[' + nom + '] ' + gl.getShaderInfoLog(s) + '\n' + num);
        }
        gl.attachShader(p, s); return s;
      };
      faire(gl.VERTEX_SHADER, vs); faire(gl.FRAGMENT_SHADER, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('[' + nom + '] ' + gl.getProgramInfoLog(p));
      const lieux = new Map();
      p.u = (n) => { if (!lieux.has(n)) lieux.set(n, gl.getUniformLocation(p, n)); return lieux.get(n); };
      return p;
    },
    /* o : { format:'rgba8'|'rgba16f'|'r8', mip, profondeur, repete, lineaire(true) } */
    cible(gl, w, h, o) {
      o = o || {};
      const c = OG.capacites(gl);
      let fmt = o.format || 'rgba8';
      if (fmt === 'rgba16f' && !c.flt) fmt = 'rgba8';
      const F = { rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE] }[fmt];
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      const niv = o.mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
      gl.texStorage2D(gl.TEXTURE_2D, niv, F[0], w, h);
      const lin = o.lineaire !== false;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST);
      const wr = o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      let rb = null;
      if (o.profondeur) {
        rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fbo, tex, w, h, rb, format: fmt, mip: !!o.mip };
    },
    liberer(gl, c) {
      if (!c) return;
      if (c.fbo) gl.deleteFramebuffer(c.fbo);
      if (c.tex) gl.deleteTexture(c.tex);
      if (c.rb) gl.deleteRenderbuffer(c.rb);
      if (c.rbc) gl.deleteRenderbuffer(c.rbc);
      if (c.fboMs) gl.deleteFramebuffer(c.fboMs);
    },
    /* rend l'état GL comme le contrat le demande */
    rendre(gl) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
      gl.blendEquation(gl.FUNC_ADD); gl.depthMask(true); gl.colorMask(true, true, true, true);
      gl.bindVertexArray(null); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.activeTexture(gl.TEXTURE0);
    },
    texImage(gl, img, o) {
      o = o || {};
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      const c = OG.capacites(gl);
      if (c.aniso) gl.texParameterf(gl.TEXTURE_2D, c.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    },
    VS_PLEIN: '#version 300 es\nout vec2 vUv;\nvoid main(){vec2 p=vec2(float((gl_VertexID&1)<<2),float((gl_VertexID&2)<<1))-1.;vUv=p*.5+.5;gl_Position=vec4(p,0,1);}',
    GLSL_COULEUR: `
vec3 kcLin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 kcSrgb(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float kcHash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float kcBruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(kcHash(i), kcHash(i + vec2(1, 0)), f.x), mix(kcHash(i + vec2(0, 1)), kcHash(i + vec2(1, 1)), f.x), f.y); }
`
  };

  /* ───────────── réglages du verrier ───────────── */
  const DEFAUT = { plomb: 0.0042, martele: 0.55, transparence: 0.35, bulles: 0.5, armature: 1, finesse: 0.5, vide: 0.85, poire: 2.2 };
  const reglages = Object.assign({}, DEFAUT);

  /* ───────────── remplage (GLSL) ───────────── */
  // Rose en coordonnées « uv » : disque unité, y vers le haut (celui de l'écran au moment du gel).
  // uKrN = nombre de secteurs (2n), uKrPhi = angle d'une ligne de miroir, uKrCroit = croissance 0..1 (s'inscrit),
  // uKrLarg = largeur relative de la pierre (armature). Renvoie la distance signée à la pierre (négative dedans),
  // en rayons de rose ; .y = profondeur de moulure 0..1 (pour l'ombrage).
  const GLSL_REMPLAGE = `
uniform float uKrN, uKrPhi, uKrCroit, uKrLarg, uKrRa, uKrRho;
float kcArc(vec2 q, vec2 c, float r, float t){ return abs(length(q - c) - r) - t; }
float kcLigne(vec2 q, vec2 dir, float t){ return abs(q.x * dir.y - q.y * dir.x) - t; }
void kcPrendre(inout vec2 b, float d, float t){ if (d < b.x) b = vec2(d, t); }
/* rose rayonnante : meneaux sur les lignes de miroir, tête de lancette et oculus par secteur */
vec2 kcRosace(vec2 uv, float r, float L){
  vec2 b = vec2(1.0, 0.01);
  float w = 6.2831853 / uKrN;
  float a = atan(uv.y, uv.x) - uKrPhi;
  a = mod(a, w); a = abs(a - 0.5 * w);         // angle depuis la bissectrice du secteur, meneau à w/2
  vec2 q = r * vec2(cos(a), sin(a));
  vec2 m = vec2(cos(0.5 * w), sin(0.5 * w));
  float tM = (0.0135 + 0.012 * r) * L, tA = 0.0165 * L, tO = 0.0125 * L, tF = 0.0072 * L;
  float r0 = 0.165;
  kcPrendre(b, abs(r - r0) - 0.024 * L, 0.024 * L);                       // oculus central
  if (r >= r0) kcPrendre(b, kcLigne(q, m, r < uKrRa ? tM : tM * 0.7), r < uKrRa ? tM : tM * 0.7);   // meneaux
  float ra = uKrRa, c = ra * sin(0.5 * w), xc = ra * cos(0.5 * w), rho = uKrRho * c;
  float h = sqrt(max(rho * rho - (rho - c) * (rho - c), 0.0));
  if (q.x > xc - 0.004 && q.y <= c + 0.01) kcPrendre(b, kcArc(q, vec2(xc, c - rho), rho, tA), tA);   // têtes de lancette
  float apex = xc + h, xs = 0.5 * (apex + 0.955), rs = min(0.5 * (0.955 - apex) - 0.012, xs * sin(0.5 * w) - 0.028);
  if (rs > 0.02) {
    kcPrendre(b, kcArc(q, vec2(xs, 0.0), rs, tO), tO);                     // oculus et quadrilobe
    vec2 qs = abs(q - vec2(xs, 0.0)); float k = rs * 0.42;
    float dQ = min(kcArc(qs, vec2(k, 0.0), rs * 0.5, tF), kcArc(qs, vec2(0.0, k), rs * 0.5, tF));
    kcPrendre(b, max(dQ, length(q - vec2(xs, 0.0)) - rs), tF);
  }
  if (w > 0.7) {                                // secteurs larges : deux sous-lancettes
    if (r > r0 + 0.04 && q.x < xc + 0.002) kcPrendre(b, abs(q.y) - tM * 0.8, tM * 0.8);
    float c2 = 0.5 * c, rho2 = uKrRho * c2, h2 = sqrt(max(rho2 * rho2 - (rho2 - c2) * (rho2 - c2), 0.0));
    if (q.x > xc - 0.004 && q.x < xc + h2 + 0.02) {
      kcPrendre(b, kcArc(vec2(q.x, q.y - 0.5 * c), vec2(xc, -(rho2 - c2)), rho2, tA * 0.75), tA * 0.75);
      kcPrendre(b, kcArc(vec2(q.x, 0.5 * c - q.y), vec2(xc, -(rho2 - c2)), rho2, tA * 0.75), tA * 0.75);
    }
  }
  return b;
}
/* pavages (trois miroirs, carré) : cinq lancettes voisines ; le pavage continue d'une lancette à l'autre */
vec2 kcLancettes(vec2 uv, float L){
  vec2 b = vec2(1.0, 0.01);
  float ys = 0.16, hw = 0.2, rho = 1.25 * hw, h = sqrt(rho * rho - (rho - hw) * (rho - hw));
  float tM = 0.017 * L, tA = 0.0165 * L, tO = 0.0125 * L, tF = 0.007 * L, tB = 0.0065 * L;
  // meneaux
  if (uv.y < ys) { kcPrendre(b, abs(abs(uv.x) - 0.2) - tM, tM); kcPrendre(b, abs(abs(uv.x) - 0.6) - tM, tM); }
  // têtes brisées
  float uc = (floor((uv.x + 1.0) / 0.4) + 0.5) * 0.4 - 1.0;
  vec2 ql = vec2(abs(uv.x - uc), uv.y - ys);
  if (ql.y > -0.004 && ql.y < h + 0.03) kcPrendre(b, kcArc(ql, vec2(hw - rho, 0.0), rho, tA), tA);
  // barlotières (fers horizontaux)
  if (uv.y < ys) { float yb = mod(uv.y + 0.95, 0.27) - 0.135; kcPrendre(b, abs(yb) - tB, tB); }
  // traverse et trois oculus au-dessus
  float yt = ys + h + 0.035;
  kcPrendre(b, abs(uv.y - yt) - tA * 0.8, tA * 0.8);
  vec2 c1 = vec2(0.0, yt + 0.235); float r1 = 0.2;
  kcPrendre(b, kcArc(uv, c1, r1, tO), tO);
  vec2 p1 = uv - c1; float a6 = mod(atan(p1.y, p1.x) + 0.2618, 1.0472) - 0.5236;
  vec2 q6 = length(p1) * vec2(cos(a6), sin(a6));
  kcPrendre(b, max(kcArc(q6, vec2(r1 * 0.55, 0.0), r1 * 0.38, tF), length(p1) - r1), tF);       // hexalobe
  vec2 p2 = vec2(abs(uv.x), uv.y) - vec2(0.52, yt + 0.13); float r2 = 0.12;
  kcPrendre(b, kcArc(p2, vec2(0.0), r2, tO), tO);
  float a3 = mod(atan(p2.y, p2.x) + 1.5708, 2.0944) - 1.0472;
  vec2 q3 = length(p2) * vec2(cos(a3), sin(a3));
  kcPrendre(b, max(kcArc(q3, vec2(r2 * 0.5, 0.0), r2 * 0.42, tF), length(p2) - r2), tF);       // trilobes
  return b;
}
vec2 kcPierre(vec2 uv){
  float r = length(uv);
  float g = uKrCroit, L = uKrLarg * smoothstep(0.0, 0.55, g);
  if (L <= 0.0001) return vec2(1.0, 0.0);
  float front = g * 1.6 - 0.25;                 // la pierre s'inscrit du centre vers le bord
  vec2 b = uKrN > 1.5 ? kcRosace(uv, r, L) : kcLancettes(uv, L);
  float app = clamp((front - r) / 0.12, 0.0, 1.0);
  b.x = mix(1.0, b.x, app) + (1.0 - app) * 0.02;
  float dc = 0.955 - r + 0.04 * (1.0 - smoothstep(0.3, 0.8, g));
  kcPrendre(b, dc, 0.03);
  return vec2(b.x, clamp(-b.x / max(b.y, 0.001), 0.0, 1.0));
}
/* la poire du verrier : la bulle du cobalt, agrandie, à chacune de ses images dans la rose (distance, rayons de rose) */
uniform vec2 uPoire[24]; uniform int uPoireN; uniform float uPoireT;
float kcPoireForme(vec2 q){
  float a = length(q - vec2(0.0, -0.016)) - 0.034, c = length(q - vec2(0.0, 0.03)) - 0.018;
  float k = 0.022, hh = clamp(0.5 + 0.5 * (c - a) / k, 0.0, 1.0);
  return mix(c, a, hh) - k * hh * (1.0 - hh);
}
float kcPoire(vec2 uv){
  float d = 1.0;
  for (int i = 0; i < 24; i++) { if (i >= uPoireN) break; d = min(d, kcPoireForme((uv - uPoire[i]) / uPoireT) * uPoireT); }
  return d;
}
`;

  /* ───────────── état ───────────── */
  let gl = null;
  let P = {};                 // programmes
  let texCouleur = null, texPlomb = null, texLum = null, celPlomb = null;
  let S = 0;                  // définition de la rose (couleur)
  let fige = null;            // { version, montage, rot, R, ... } du dernier gel
  let moyenne = [0.3, 0.3, 0.3];
  let lumCle = '', moyCle = '';
  let vaoVide = null;
  const anim = { plombs: 1, rose: 1 };   // croissance (pilotée par la nef pendant le recul)

  const FS_CEL_PLOMB = `#version 300 es
precision highp float;
uniform vec2 uP[96]; uniform int uN; uniform vec3 uDisque; uniform float uE, uEch;
in vec2 vC; out vec4 o;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-12), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  float d = 1e3;
  if (uN == 0) d = abs(length(vC - uDisque.xy) - uDisque.z);
  else { for (int i = 0; i < 96; i++) { if (i >= uN) break; d = min(d, seg(vC, uP[i], uP[(i + 1) == uN ? 0 : i + 1])); } }
  o = vec4(clamp(d / uEch, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;
  const VS_CEL_PLOMB = `#version 300 es
uniform vec4 uBoite; uniform float uE;
out vec2 vC;
void main(){ vec2 c = vec2((gl_VertexID & 1) == 1 ? uBoite.z : uBoite.x, (gl_VertexID & 2) == 2 ? uBoite.w : uBoite.y);
  vC = c; gl_Position = vec4(c / uE, 0.0, 1.0); }`;

  // distance aux plombs dans la rose : uv → image (rotation inverse) → cellule (pli d'A) → distance tracée dans la cellule
  function fsRosePlomb() {
    return `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uCel; uniform float uE, uEchCel, uEchRose, uRot, uS, uImgCel;
uniform vec2 uDom[24]; uniform int uDomN, uDomOuvert;
in vec2 vUv; out vec4 o;
${KC.miroirs.glsl}
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-12), 0.0, 1.0); return length(pa - ba * h); }
void main(){
  vec2 uv = vUv * 2.0 - 1.0;
  float c = cos(uRot), s = sin(uRot);
  vec2 p = mat2(c, -s, s, c) * uv;           // écran → image (même convention que miroirs.dessiner)
  vec3 q = kcPlier(p);
  vec2 t = q.xy / uE * 0.5 + 0.5;
  float d = 1.0;
  if (all(greaterThanEqual(t, vec2(0.0))) && all(lessThanEqual(t, vec2(1.0)))) d = texture(uCel, t).r * uEchCel / uImgCel;
  else d = 1.0;
  // pavages : les lignes de miroir deviennent des plombs (distance au bord du domaine replié = distance au miroir)
  for (int i = 0; i < 24; i++) { if (i >= uDomN) break; d = min(d, seg(q.xy, uDom[i], uDom[i + 1 == uDomN ? 0 : i + 1]) / uImgCel); }
  o = vec4(clamp(d / uEchRose, 0.0, 1.0), 0.0, 0.0, 1.0);
}`;
  }

  const FS_LUM = `#version 300 es
precision highp float;
uniform sampler2D uCouleur, uPlomb; uniform float uEchRose, uPlombL, uMartele, uTransp, uBulles, uVide;
in vec2 vUv; out vec4 o;
${OG.GLSL_COULEUR}
${GLSL_REMPLAGE}
void main(){
  vec2 uv = vUv * 2.0 - 1.0; float r = length(uv);
  if (r > 1.0) { o = vec4(0.0); return; }
  vec4 cs = texture(uCouleur, vUv);
  vec3 T = kcLin(cs.rgb);
  T = mix(T, sqrt(T) * 0.92, uTransp * 0.6);
  float vide = (1.0 - smoothstep(0.012, 0.05, max(T.r, max(T.g, T.b)))) * uVide;
  T = mix(T, vec3(0.62, 0.6, 0.52), vide);
  float m = kcBruit(uv * 46.0) * 0.6 + kcBruit(uv * 113.0) * 0.4;
  T *= 1.0 - uMartele * 0.25 * m;
  float dP = texture(uPlomb, vUv).r * uEchRose;
  float ouvert = uPlombL > 1e-5 ? smoothstep(uPlombL * 0.8, uPlombL * 1.25, dP) : 1.0;
  vec2 pr = kcPierre(uv);
  ouvert *= smoothstep(-0.002, 0.002, pr.x);
  float dp = kcPoire(uv);
  T = mix(T, vec3(0.78, 0.86, 1.0), 1.0 - smoothstep(-0.002, 0.002, dp));
  if (uPlombL > 1e-5) ouvert *= smoothstep(uPlombL * 0.8, uPlombL * 1.25, abs(dp));
  o = vec4(T * ouvert, ouvert);
}`;

  /* ───────────── fonctions ───────────── */
  function init(g) {
    gl = g; P = {}; texCouleur = texPlomb = texLum = celPlomb = null; fige = null; lumCle = ''; moyCle = '';
    vaoVide = gl.createVertexArray();
    OG.caps = null; OG.capacites(gl);
  }

  /* angle d'une ligne de miroir dans l'image (rosaces) : là où la parité du nombre de reflets change */
  function angleMiroir(n) {
    const par = (t) => { const v = KC.miroirs.replier(0.5 * Math.cos(t), 0.5 * Math.sin(t)); return Math.round(v[2]) & 1; };
    const N = 720;
    let prev = par(0);
    for (let i = 1; i <= N; i++) {
      const t = (i / N) * 2 * Math.PI, cur = par(t);
      if (cur !== prev) {
        let a = ((i - 1) / N) * 2 * Math.PI, b = t;
        for (let k = 0; k < 30; k++) { const m = 0.5 * (a + b); if (par(m) === prev) a = m; else b = m; }
        return 0.5 * (a + b);
      }
      prev = cur;
    }
    return -Math.PI / 2 + Math.PI / (2 * n);
  }

  /* échelle image → cellule du pli (isométrie à un facteur près) */
  function echelleImageCellule() {
    const pts = [[0.31, 0.07], [0.12, 0.33], [-0.2, 0.25], [0.05, -0.3]];
    for (const [x, y] of pts) {
      const a = KC.miroirs.replier(x, y), b = KC.miroirs.replier(x + 1e-3, y), c = KC.miroirs.replier(x, y + 1e-3);
      if (a[2] === b[2] && a[2] === c[2]) {
        const s1 = Math.hypot(b[0] - a[0], b[1] - a[1]) / 1e-3, s2 = Math.hypot(c[0] - a[0], c[1] - a[1]) / 1e-3;
        if (s1 > 0 && Math.abs(s1 - s2) / s1 < 0.05) return 0.5 * (s1 + s2);
      }
    }
    return 1;
  }

  function definition() {
    const caps = OG.capacites(gl), v = KC.vueTube();
    const cap = KC.niveau === 'beau' ? 4096 : 2048;
    let s = 1024; while (s < 2 * v.R && s < cap) s *= 2;
    return Math.min(s, caps.maxTex);
  }

  /* fige l'état courant du tube en vitrail ; renvoie true si quelque chose a été refait */
  function figer(force) {
    if (!gl || !KC.miroirs || !KC.pieces) return false;
    const m = KC.montage(), rot = KC.etat.angle, v = KC.vueTube();
    const cle = [KC.pieces.version, m.id, rot.toFixed(5), KC.etat.fond, KC.etat.perte, KC.etat.zoom].join('|');
    const s = definition();
    if (!force && fige && fige.cle === cle && S === s) return false;
    if (S !== s) { OG.liberer(gl, texCouleur); OG.liberer(gl, texPlomb); texCouleur = texPlomb = null; S = s; }
    if (!texCouleur) texCouleur = OG.cible(gl, S, S, { format: 'rgba8' });
    if (!texPlomb) texPlomb = OG.cible(gl, S / 2, S / 2, { format: 'r8' });
    if (!celPlomb) celPlomb = OG.cible(gl, 1024, 1024, { format: 'r8' });

    // 1. couleur : l'image exacte de l'oculaire, rose = cercle image
    gl.bindFramebuffer(gl.FRAMEBUFFER, texCouleur.fbo); gl.viewport(0, 0, S, S);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    KC.miroirs.dessiner({ fbo: texCouleur.fbo, w: S, h: S }, { cx: S / 2, cy: S / 2, R: S / 2, rot, rd: S / 2 });
    OG.rendre(gl);

    // 2. plombs dans la cellule : distance au contour le plus proche (mélange MIN)
    const E = (KC.cellule && KC.cellule.etendue) || 1, ECH = 0.06;
    if (!P.cel) P.cel = OG.programme(gl, VS_CEL_PLOMB, FS_CEL_PLOMB, 'vitrail-cellule');
    gl.bindFramebuffer(gl.FRAMEBUFFER, celPlomb.fbo); gl.viewport(0, 0, 1024, 1024);
    gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(P.cel); gl.bindVertexArray(vaoVide);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MIN); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(P.cel.u('uE'), E); gl.uniform1f(P.cel.u('uEch'), ECH);
    const pts = new Float32Array(192);
    const liste = KC.pieces.liste;
    for (let i = 0; i < liste.length; i++) {
      const p = liste[i];
      let c = p.local ? KC.pieces.contour(i) : null;
      let x0, y0, x1, y1;
      if (c && c.length >= 6) {
        let n = c.length / 2;
        const pas = Math.ceil(n / 96);
        if (pas > 1) { const r = []; for (let k = 0; k < n; k += pas) r.push(c[2 * k], c[2 * k + 1]); c = new Float32Array(r); n = c.length / 2; }
        pts.fill(0); pts.set(c);
        x0 = y0 = 1e9; x1 = y1 = -1e9;
        for (let k = 0; k < n; k++) { x0 = Math.min(x0, c[2 * k]); x1 = Math.max(x1, c[2 * k]); y0 = Math.min(y0, c[2 * k + 1]); y1 = Math.max(y1, c[2 * k + 1]); }
        gl.uniform2fv(P.cel.u('uP[0]'), pts); gl.uniform1i(P.cel.u('uN'), n);
      } else {
        x0 = p.x - p.r; x1 = p.x + p.r; y0 = p.y - p.r; y1 = p.y + p.r;
        gl.uniform1i(P.cel.u('uN'), 0); gl.uniform3f(P.cel.u('uDisque'), p.x, p.y, p.r);
      }
      gl.uniform4f(P.cel.u('uBoite'), x0 - ECH, y0 - ECH, x1 + ECH, y1 + ECH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);

    // 3. plombs dans la rose (repliés par le pli des miroirs)
    if (!P.rose || P.roseGlsl !== KC.miroirs.glsl) { P.rose = OG.programme(gl, OG.VS_PLEIN, fsRosePlomb(), 'vitrail-rose'); P.roseGlsl = KC.miroirs.glsl; }
    const ech = echelleImageCellule(), ECHR = 0.04;
    gl.bindFramebuffer(gl.FRAMEBUFFER, texPlomb.fbo); gl.viewport(0, 0, S / 2, S / 2);
    gl.useProgram(P.rose); gl.bindVertexArray(vaoVide);
    KC.miroirs.uniformes(P.rose);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, celPlomb.tex); gl.uniform1i(P.rose.u('uCel'), 0);
    gl.uniform1f(P.rose.u('uE'), E); gl.uniform1f(P.rose.u('uEchCel'), ECH); gl.uniform1f(P.rose.u('uEchRose'), ECHR);
    gl.uniform1f(P.rose.u('uRot'), rot); gl.uniform1f(P.rose.u('uImgCel'), ech);
    const dom = (m.type === 'triangle' || m.type === 'carre') && KC.miroirs.domaine ? KC.miroirs.domaine().slice(0, 24) : [];
    const fd = new Float32Array(48); dom.forEach((q, i) => { fd[2 * i] = q[0]; fd[2 * i + 1] = q[1]; });
    gl.uniform2fv(P.rose.u('uDom[0]'), fd); gl.uniform1i(P.rose.u('uDomN'), dom.length);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    OG.rendre(gl);

    const n = m.type === 'rosace' || m.type === 'cone' ? (m.secteurs || 2 * m.n) : 0;
    const w = n ? (2 * Math.PI) / n : 1;
    const phi = n ? angleMiroir(m.n) + rot : 0;
    // springing des têtes de lancette : sommet de l'arc vers 0,80
    const rho = 1.25, h = Math.sqrt(rho * rho - (rho - 1) * (rho - 1));
    const ra = n ? 0.8 / (Math.cos(w / 2) + h * Math.sin(w / 2)) : 0.62;
    fige = { cle, version: KC.pieces.version, montage: m.id, rot, n, phi, ra, rho, ech, echRose: ECHR, quand: performance.now(), poires: imagesBulle(rot) };
    lumCle = '';
    KC.bus.emettre('vitrail-fige', fige);
    return true;
  }

  /* la texture de lumière (pour la projection) : refaite quand plombs, pierre ou réglages changent */
  function lumiere() {
    if (!fige) return null;
    // pendant la croissance, refaite par pas de 1/20 seulement ; la moyenne (lecture GPU) seulement si le verre a changé
    const q = (x) => (Math.round(x * 20) / 20).toFixed(2);
    const base = [fige.cle, reglages.martele, reglages.transparence, reglages.vide, reglages.poire].join('|');
    const cle = [base, q(anim.plombs), q(anim.rose), reglages.plomb, reglages.armature].join('|');
    if (cle === lumCle && texLum) return texLum;
    lumCle = cle;
    const lireMoyenne = base !== moyCle;
    moyCle = base;
    const N = KC.niveau === 'eco' ? 512 : 1024;
    if (!texLum || texLum.w !== N) { OG.liberer(gl, texLum); texLum = OG.cible(gl, N, N, { format: 'rgba16f', mip: true }); }
    if (!P.lum) P.lum = OG.programme(gl, OG.VS_PLEIN, FS_LUM, 'vitrail-lumiere');
    gl.bindFramebuffer(gl.FRAMEBUFFER, texLum.fbo); gl.viewport(0, 0, N, N);
    gl.useProgram(P.lum); gl.bindVertexArray(vaoVide);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texCouleur.tex); gl.uniform1i(P.lum.u('uCouleur'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texPlomb.tex); gl.uniform1i(P.lum.u('uPlomb'), 1);
    poserRemplage(P.lum);
    gl.uniform1f(P.lum.u('uEchRose'), fige.echRose);
    gl.uniform1f(P.lum.u('uPlombL'), reglages.plomb * Math.round(anim.plombs * 20) / 20);
    gl.uniform1f(P.lum.u('uMartele'), reglages.martele); gl.uniform1f(P.lum.u('uTransp'), reglages.transparence);
    gl.uniform1f(P.lum.u('uBulles'), reglages.bulles); gl.uniform1f(P.lum.u('uVide'), reglages.vide);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, texLum.tex); gl.generateMipmap(gl.TEXTURE_2D);
    // couleur moyenne (lumière rebondie) : lue au niveau 4×4
    if (lireMoyenne) try {
      const niv = Math.max(0, Math.log2(N) - 2), px = new Float32Array(16 * 4);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texLum.tex, niv);
      if (texLum.format === 'rgba16f') gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.FLOAT, px);
      else { const b = new Uint8Array(64); gl.readPixels(0, 0, 4, 4, gl.RGBA, gl.UNSIGNED_BYTE, b); b.forEach((v, i) => (px[i] = v / 255)); }
      gl.deleteFramebuffer(f);
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < 16; i++) { r += px[4 * i]; g += px[4 * i + 1]; b += px[4 * i + 2]; }
      const k = 16 * (Math.PI / 4); // les coins hors du disque comptent zéro
      moyenne = [r / k, g / k, b / k];
    } catch (e) { /* moyenne précédente */ }
    OG.rendre(gl);
    return texLum;
  }

  /* la bulle en poire du cobalt : sa place dans la cellule, puis toutes ses images dans la rose (uv), affinées */
  function bulleCellule() {
    const p = KC.pieces.liste.find((q) => q.cobalt && q.decor && q.decor[0]);
    if (!p) return null;
    const d = p.decor[0], c = Math.cos(p.a), s = Math.sin(p.a);
    return { piece: p, x: p.x + c * d[0] - s * d[1], y: p.y + s * d[0] + c * d[1] };
  }
  function uvVersCellule(u, v, rot) {
    const c = Math.cos(rot), s = Math.sin(rot);
    return KC.miroirs.replier(c * u + s * v, -s * u + c * v);
  }
  function imagesBulle(rot) {
    const b = bulleCellule();
    if (!b || !KC.miroirs.replier) return [];
    const N = 150, pas = 2 / N, trouves = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = -1 + (i + 0.5) * pas, v = -1 + (j + 0.5) * pas;
      if (u * u + v * v > 0.94) continue;
      const q = uvVersCellule(u, v, rot);
      if (Math.hypot(q[0] - b.x, q[1] - b.y) < 0.02) trouves.push([u, v]);
    }
    // grappes, puis Gauss-Newton sur le pli (isométrie locale)
    const grappes = [];
    for (const t of trouves) { const g = grappes.find((g) => Math.hypot(g[0] - t[0], g[1] - t[1]) < 0.06); if (g) { g[0] = (g[0] * g[2] + t[0]) / (g[2] + 1); g[1] = (g[1] * g[2] + t[1]) / (g[2] + 1); g[2]++; } else grappes.push([t[0], t[1], 1]); }
    const sortie = [];
    for (const g of grappes) {
      let u = g[0], v = g[1], ok = false;
      for (let k = 0; k < 6; k++) {
        const a = uvVersCellule(u, v, rot), e = 1e-4, bu = uvVersCellule(u + e, v, rot), bv = uvVersCellule(u, v + e, rot);
        if (bu[2] !== a[2] || bv[2] !== a[2]) break;
        const J = [(bu[0] - a[0]) / e, (bv[0] - a[0]) / e, (bu[1] - a[1]) / e, (bv[1] - a[1]) / e];
        const fx = a[0] - b.x, fy = a[1] - b.y, det = J[0] * J[3] - J[1] * J[2];
        if (Math.abs(det) < 1e-9) break;
        u -= (J[3] * fx - J[1] * fy) / det; v -= (-J[2] * fx + J[0] * fy) / det;
        if (Math.hypot(fx, fy) < 1e-7) { ok = true; break; }
        ok = true;
      }
      if (ok && u * u + v * v < 0.92 && !sortie.some((s) => Math.hypot(s[0] - u, s[1] - v) < 0.03)) sortie.push([u, v]);
    }
    return sortie.slice(0, 24);
  }
  function poserRemplage(p) {
    const f = fige || { n: 12, phi: 0, ra: 0.62, rho: 1.25 };
    const po = (f.poires || []), fp = new Float32Array(48);
    po.forEach((q, i) => { fp[2 * i] = q[0]; fp[2 * i + 1] = q[1]; });
    gl.uniform2fv(p.u('uPoire[0]'), fp); gl.uniform1i(p.u('uPoireN'), reglages.poire > 0 ? po.length : 0);
    gl.uniform1f(p.u('uPoireT'), Math.max(0.3, reglages.poire));
    gl.uniform1f(p.u('uKrN'), f.n); gl.uniform1f(p.u('uKrPhi'), f.phi);
    gl.uniform1f(p.u('uKrCroit'), anim.rose); gl.uniform1f(p.u('uKrLarg'), reglages.armature);
    gl.uniform1f(p.u('uKrRa'), f.ra); gl.uniform1f(p.u('uKrRho'), f.rho);
  }

  /* point de la rose (uv) → pièce d'origine : uv → image → cellule → pièce du dessus */
  function pieceEn(u, v) {
    if (!fige || u * u + v * v > 1) return null;
    const c = Math.cos(fige.rot), s = Math.sin(fige.rot);
    // même convention que le nuanceur : p = mat2(c,-s,s,c) * uv (colonnes) → p = (c*u + s*v, -s*u + c*v)
    const x = c * u + s * v, y = -s * u + c * v;
    const q = KC.miroirs.replier(x, y);
    const piece = KC.pieces.sous(q[0], q[1]);
    return { image: [x, y], cellule: [q[0], q[1]], reflets: q[2], piece };
  }

  KC.vitrail = {
    gl: OG,
    GLSL_REMPLAGE,
    init,
    figer,
    lumiere,
    poserRemplage,
    pieceEn,
    bulleCellule,
    uvVersCellule,
    anim,
    reglages,
    get fige() { return fige; },
    get moyenne() { return moyenne; },
    textures() { return { couleur: texCouleur && texCouleur.tex, plomb: texPlomb && texPlomb.tex, lumiere: texLum && texLum.tex }; },
    regler(o) { Object.assign(reglages, o); lumCle = ''; },
    exporter() { return Object.assign({}, reglages); },
    importer(o) { if (o && typeof o === 'object') for (const k in DEFAUT) if (typeof o[k] === 'number') reglages[k] = o[k]; lumCle = ''; }
  };
})();

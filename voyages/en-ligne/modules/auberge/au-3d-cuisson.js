/* L'Auberge · la lumière calculée une fois pour toutes (AU.m3.cuisson).
   Chaque source (flamme, fenêtre, porte entrouverte) est découpée en petits points tirés au hasard ; pour chacun on dessine
   l'ombre de toute la scène vue de ce point (projection « œil de poisson »), puis on ajoute sa lumière à tous les points
   de la scène. Ensuite les surfaces éclairées éclairent à leur tour : deux rebonds par « lumières ponctuelles virtuelles »
   (instant radiosity, A. Keller 1997). Tout se passe sur la carte graphique, en quelques secondes réparties sur les images.
   Résultat, par point : trois lumières rouge-vert-bleu (une par groupe de flammes, pour qu'elles vacillent séparément)
   et la direction dominante, qui sert au relief et aux reflets. */
(function (AU) {
  'use strict';
  const m3 = (AU.m3 = AU.m3 || {}), V = m3.V;
  const TETE = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler2DArray;\n';

  /* position réelle d'un point : déformation de la chambre d'Ames (objets 0 à uAmesN - 1), puis matrice de son objet.
     uAmes = (centre xyz, a) et uAmesK = échelle : P' = O + d·k, k = K / (1 + a·d.x) : chaque point glisse sur le rayon qui part de l'œilleton. */
  m3.GLSL_MONDE = `
uniform mat4 uObj[16]; uniform vec4 uAmes; uniform float uAmesK; uniform int uAmesN;
bool plie(int o){ return o < uAmesN && uAmes.w != 0.; }
vec3 monde(vec3 p, int o){ if (plie(o)){ vec3 d = p - uAmes.xyz; p = uAmes.xyz + d * (uAmesK / (1. + uAmes.w * d.x)); } return (uObj[o] * vec4(p, 1.)).xyz; }
vec3 tourner(vec3 m, vec3 p, int o){ if (plie(o)){ vec3 d = p - uAmes.xyz; float al = uAmes.w / (1. + uAmes.w * d.x); m += vec3(1., 0., 0.) * al * dot(d, m) / max(1e-3, 1. - al * d.x); } return normalize(mat3(uObj[o]) * m); }
`;
  /* œil de poisson : le rayon sur l'image est proportionnel à l'angle avec l'axe */
  const POISSON = `
uniform vec3 uL, uAx, uAy, uAz; uniform float uTh, uLoin;
vec3 poisson(vec3 d){ vec3 q = vec3(dot(d, uAx), dot(d, uAy), dot(d, uAz)); float r = length(q), h = length(q.xy); return vec3(q.xy / max(h, 1e-6) * acos(clamp(q.z / max(r, 1e-6), -1., 1.)) / uTh, r / uLoin); }
`;
  const VS_OMBRE = TETE + `layout(location=0) in vec3 aPos; layout(location=4) in uvec4 aIds; out vec3 vD;` + m3.GLSL_MONDE + POISSON + `
void main(){ int o = int(aIds.y); vD = monde(aPos, o) - uL; vec3 s = poisson(vD); gl_Position = vec4(s.xy, s.z * 2. - 1., 1.); }`;
  /* les triangles qui passent derrière la source se replient : on jette les pixels dont le vrai rayon n'est pas là */
  const FS_OMBRE = TETE + `in vec3 vD; uniform float uCote;` + POISSON + `
void main(){ vec2 c = gl_FragCoord.xy / uCote * 2. - 1.; vec3 s = poisson(vD); if (distance(c, s.xy) > .07) discard; gl_FragDepth = min(1., s.z); }`;
  const VS_PLEIN = TETE + `void main(){ gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
  /* huit points de lumière par passe (une couche d'ombres chacun) : huit fois moins d'écritures en mémoire */
  const LOT = 8;
  const FS_CUIRE = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArrayShadow;\n' + `
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
uniform sampler2D uP, uN; uniform sampler2DArrayShadow uOmbre; uniform int uNb; uniform float uLoin, uBiais;
uniform vec4 uL[${LOT}], uAx[${LOT}], uAy[${LOT}], uAz[${LOT}]; uniform vec3 uC[${LOT * 3}];   // w : angle max, cosinus, aire` + m3.GLSL_MONDE + `
void main(){
  ivec2 t = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(uP, t, 0); if (P.w < 0.) discard;
  int o = int(P.w); vec3 x = monde(P.xyz, o), n = tourner(texelFetch(uN, t, 0).xyz, P.xyz, o); o0 = o1 = o2 = o3 = vec4(0.);
  for (int i = 0; i < uNb; i++){
    vec3 d = uL[i].xyz - x; float r2 = dot(d, d), r = sqrt(r2); vec3 l = d / r; float nl = dot(n, l); if (nl <= 0.) continue;
    float em = uAx[i].w > .5 ? max(dot(-l, uAz[i].xyz), 0.) : 1.; if (em <= 0.) continue;
    vec3 e = x + n * uBiais * (1. + r * .25) - uL[i].xyz, q = vec3(dot(e, uAx[i].xyz), dot(e, uAy[i].xyz), dot(e, uAz[i].xyz)); float R = length(q), h = length(q.xy);
    vec2 s = q.xy / max(h, 1e-6) * acos(clamp(q.z / max(R, 1e-6), -1., 1.)) / uL[i].w; if (max(abs(s.x), abs(s.y)) > 1.) continue;
    float v = texture(uOmbre, vec4(s * .5 + .5, float(i), (R - uBiais * .35) / uLoin)); float k = min(nl * em * v / (r2 + uAy[i].w), 3e3); if (k <= 0.) continue;
    vec3 a = min(uC[i * 3] * k, 200.), b = min(uC[i * 3 + 1] * k, 200.), c = min(uC[i * 3 + 2] * k, 200.); float lu = min(dot(a + b + c, vec3(.3, .55, .15)), 200.);
    o0.rgb += a; o1.rgb += b; o2.rgb += c; o3 += vec4(l * lu, lu);
  }
}`;
  /* mise en boîte : la lumière d'une scène tient dans une image 8 bits de neuf bandes. Trois forces en gris (logarithme), les
     trois composantes de la direction en gris, puis trois teintes en couleur. Le WebP moyenne la couleur sur 2 × 2 points : seule
     la teinte, qui varie peu, a le droit d'y passer.
     La boîte (L × 9H) dépasse 4096 de haut, limite des appareils : elle n'est donc jamais une texture d'un seul tenant. Sur la
     carte, les neuf bandes sont rangées en trois colonnes de trois (3L × 3H) ; elle se code trois bandes à la fois (L × 3H).
     Les octets sont les mêmes, rien n'est réduit ni réencodé. */
  const LOGK = 20., LOGM = 40.;
  const FS_CODER = TETE + `uniform sampler2D uL0, uL1, uL2, uL3; uniform float uH, uDec; out vec4 o; float g(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); int h = int(uH), y = p.y / h, b = int(uDec) + y, k = b % 3; ivec2 t = ivec2(p.x, p.y - y * h); vec3 c = k == 0 ? texelFetch(uL0, t, 0).rgb : k == 1 ? texelFetch(uL1, t, 0).rgb : texelFetch(uL2, t, 0).rgb; float m = max(c.r, max(c.g, c.b));
  if (b < 3) o = vec4(vec3(log2(1. + min(m, ${LOGM.toFixed(1)}) * ${LOGK.toFixed(1)}) / log2(1. + ${(LOGM * LOGK).toFixed(1)}) + (g(gl_FragCoord.xy + vec2(0., uDec * uH)) - .5) / 255.), 1.);
  else if (b < 6){ vec4 d = texelFetch(uL3, t, 0); vec3 q = d.xyz / max(d.w, 1e-6) * .5 + .5; o = vec4(vec3(k == 0 ? q.x : k == 1 ? q.y : q.z), 1.); }
  else o = vec4(m > 1e-4 ? sqrt(c / m) : vec3(1., .85, .65), 1.); }`;
  const FS_DECODER = TETE + `uniform sampler2D uT; uniform float uH; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; layout(location=3) out vec4 o3;
ivec2 bande(int b, int l, int h){ return ivec2((b % 3) * l, (b / 3) * h); }
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); int h = int(uH), L = textureSize(uT, 0).x / 3; vec3 e[3]; for (int k = 0; k < 3; k++){ float m = (exp2(texelFetch(uT, p + bande(k, L, h), 0).g * log2(1. + ${(LOGM * LOGK).toFixed(1)})) - 1.) / ${LOGK.toFixed(1)}; vec3 c = texelFetch(uT, p + bande(6 + k, L, h), 0).rgb; e[k] = c * c * m; }
  vec3 d = vec3(texelFetch(uT, p + bande(3, L, h), 0).g, texelFetch(uT, p + bande(4, L, h), 0).g, texelFetch(uT, p + bande(5, L, h), 0).g) * 2. - 1.; d /= max(1., length(d));
  float l = dot(e[0] + e[1] + e[2], vec3(.3, .55, .15)); o0 = vec4(e[0], 1.); o1 = vec4(e[1], 1.); o2 = vec4(e[2], 1.); o3 = vec4(d * l, l); }`;
  const FS_LIRE = TETE + `layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
uniform sampler2D uQui, uL0, uL1, uL2; void main(){ vec2 q = texelFetch(uQui, ivec2(gl_FragCoord.xy), 0).xy; ivec2 t = ivec2(q); o0 = texelFetch(uL0, t, 0); o1 = texelFetch(uL1, t, 0); o2 = texelFetch(uL2, t, 0); }`;

  const programmes = (C) => ({ pOmbre: C.programme(VS_OMBRE, FS_OMBRE, 'ombre'), pCuire: C.programme(VS_PLEIN, FS_CUIRE, 'cuisson'), pLire: C.programme(VS_PLEIN, FS_LIRE, 'candidats'), pCoder: C.programme(VS_PLEIN, FS_CODER, 'mise en boîte'), pDecoder: C.programme(VS_PLEIN, FS_DECODER, 'ouverture') });
  function communs(C) {
    const gl = C.gl;
    const carte = (c) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT24, c, c, LOT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE);
      const f = []; for (let i = 0; i < LOT; i++) { f[i] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f[i]); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, t, 0, i); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { t, f, c };
    };
    return { omD: carte(768), omR: carte(384), ...programmes(C) };
  }
  const NC = 64;   // 64 × 64 candidats pour les rebonds
  const lum = (r, g, b) => 0.3 * r + 0.55 * g + 0.15 * b;

  /* C : enveloppe VGL ; S : scène montée (tampons) ; o : { echelle (m : taille typique, pour les biais), loin, albedos, ombre, ombreRebond } */
  m3.programmesCuisson = programmes;
  m3.cuisson = function (C, S, o) {
    const gl = C.gl, L = S.L, H = S.H, al = AU.noyau.alea(o.graine || 7), ech = o.echelle || 1;
    const p32 = (d) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, L, H); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, L, H, gl.RGBA, gl.FLOAT, d); near(); return t; };
    const near = () => { for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); clamp(); };
    const clamp = () => { for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); };
    const tP = p32(S.P), tN = p32(S.N);
    function jeu(w, h, n, format) {
      const t = [], f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (let i = 0; i < n; i++) {
        t[i] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t[i]); gl.texStorage2D(gl.TEXTURE_2D, 1, format || gl.RGBA16F, w, h);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); clamp();
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t[i], 0);
      }
      gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { t, f, w, h };
    }
    const A = jeu(L, H, 4);            // lumière montrée
    const F = o.mobile ? jeu(L, H, 4) : null;   // rebonds seuls, gardés quand quelque chose bouge (chambre d'Ames)
    /* cartes d'ombres et nuanceurs : communs à toutes les scènes d'un même contexte */
    const G = C._cuisson || (C._cuisson = communs(C));
    const { pOmbre, pCuire, pLire, pCoder, pDecoder, omD, omR } = G;

    /* candidats aux rebonds : points tirés au prorata de leur surface */
    const cum = new Float64Array(L * H); let tot = 0; for (let i = 0; i < L * H; i++) { tot += S.aire[i]; cum[i] = tot; }
    const qui = new Float32Array(NC * NC * 4), quiI = new Int32Array(NC * NC);
    for (let k = 0; k < NC * NC; k++) { const x = (k + al()) / (NC * NC) * tot; let a = 0, b = L * H - 1; while (a < b) { const m = (a + b) >> 1; if (cum[m] < x) a = m + 1; else b = m; } quiI[k] = a; qui[k * 4] = a % L; qui[k * 4 + 1] = Math.floor(a / L); }
    const tQui = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tQui); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NC, NC, 0, gl.RGBA, gl.FLOAT, qui); near();
    const jLire = jeu(NC, NC, 3, gl.RGBA32F);
    let jeton = null, sources = [], file = [], etape = 0, prets = null, tour = 0, affichage = 16.7, tours = 0;

    /* découpe d'une source en n points ; groupe 0, 1 ou 2 */
    function points(s, n, al2) {
      const r = []; const c = s.couleur, G = (k) => [0, 1, 2].map((g) => (g === (s.groupe || 0) ? c.map((x) => x * k) : [0, 0, 0]));
      if (s.genre === 'rect') {
        const N = V.norm(V.cx(s.eu, s.ev)), aire = V.len(V.cx(s.eu, s.ev)), m = Math.ceil(Math.sqrt(n));
        for (let i = 0; i < n; i++) { const u = ((i % m) + al2()) / m, v = (Math.floor(i / m) + al2()) / Math.ceil(n / m); r.push({ p: V.add(V.add(s.o, V.mul(s.eu, u)), V.mul(s.ev, v)), axe: N, cos: 1, th: 1.72, C: G(aire / n), aire: aire / n / Math.PI }); }
      } else for (let i = 0; i < n; i++) {
        const q = s.pts[i % s.pts.length], a = al2() * 6.283, z = al2() * 2 - 1, h = Math.sqrt(1 - z * z), R = s.rayon || [0.012 * ech, 0.03 * ech];
        r.push({ p: [q[0] + h * Math.cos(a) * R[0], q[1] + h * Math.sin(a) * R[0], q[2] + z * R[1]], axe: s.axe || [0, 0, 1], cos: 0, th: s.th || 2.75, C: G(1 / n), aire: s.douceur || 0 });
      }
      return r;
    }
    function repere(z) { const x = V.norm(V.cx(Math.abs(z[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], z)); return [x, V.cx(z, x), z]; }
    function uMonde() { return { uObj: S.matrices, uAmes: S.ames || [0, 0, 0, 0], uAmesK: S.amesK || 1, uAmesN: S.amesN == null ? 1 : S.amesN }; }
    /* un lot de points (LOT au plus) : leurs ombres, puis leur lumière ajoutée d'un coup */
    function lot(pts, om, dans, aussi) {
      const n = pts.length, M = uMonde(), loin = o.loin || 16, L4 = new Float32Array(LOT * 4), X4 = new Float32Array(LOT * 4), Y4 = new Float32Array(LOT * 4), Z4 = new Float32Array(LOT * 4), C3 = new Float32Array(LOT * 9);
      gl.viewport(0, 0, om.c, om.c); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearDepth(1);
      pts.forEach((pt, i) => {
        const [x, y, z] = repere(V.norm(pt.axe)); L4.set([...pt.p, pt.th], i * 4); X4.set([...x, pt.cos], i * 4); Y4.set([...y, pt.aire], i * 4); Z4.set([...z, 0], i * 4); C3.set([...pt.C[0], ...pt.C[1], ...pt.C[2]], i * 9);
        gl.bindFramebuffer(gl.FRAMEBUFFER, om.f[i]); gl.clear(gl.DEPTH_BUFFER_BIT); C.utiliser(pOmbre, Object.assign({ uCote: om.c, uL: pt.p, uAx: x, uAy: y, uAz: z, uTh: pt.th, uLoin: loin }, M)); S.tirerOmbres(!!pt.reb);
      });
      gl.viewport(0, 0, L, H); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      C.utiliser(pCuire, Object.assign({ uP: tP, uN: tN, uNb: n, uLoin: loin, uBiais: 0.012 * ech, uL: L4, uAx: X4, uAy: Y4, uAz: Z4, uC: C3 }, M));
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D_ARRAY, om.t); gl.uniform1i(pCuire.u.uOmbre, 7);
      for (const j of [dans, aussi]) if (j) { gl.bindFramebuffer(gl.FRAMEBUFFER, j.f); C.plein(); }
      gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    function lire() {
      C.passe(pLire, { _type: 'cible', f: jLire.f, w: NC, h: NC }, { uQui: tQui, uL0: A.t[0], uL1: A.t[1], uL2: A.t[2] });
      gl.bindFramebuffer(gl.FRAMEBUFFER, jLire.f); const r = [];
      for (let g = 0; g < 3; g++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + g); r[g] = new Float32Array(NC * NC * 4); gl.readPixels(0, 0, NC, NC, gl.RGBA, gl.FLOAT, r[g]); }
      gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return r;
    }
    let retrait = null;
    /* points de la lumière directe, toujours les mêmes pour un même n (rien ne grésille quand une pièce bouge) */
    function directs(n) { const g = AU.noyau.alea(11), q = []; for (const s of sources) q.push(...points(s, Math.min(Math.max(s.n || 12, s.fin || 0), Math.max(s.pts ? s.pts.length : 1, n || 4)), g)); return q; }
    let avant = null;
    function rebond(n) {
      const r = lire(), K = NC * NC, w = new Float64Array(K), c = []; let W = 0;
      for (let k = 0; k < K; k++) {
        const a = o.albedos[S.albedo[quiI[k]]], e = [0, 1, 2].map((g) => [0, 1, 2].map((j) => Math.max(0, r[g][k * 4 + j] - (avant ? avant[g][k * 4 + j] : 0)) * a[j]));
        c[k] = e; W += lum(e[0][0] + e[1][0] + e[2][0], e[0][1] + e[1][1] + e[2][1], e[0][2] + e[1][2] + e[2][2]); w[k] = W;
      }
      avant = r; if (!(W > 0)) return [];
      const pts = [], dA = tot / K; let k = 0;
      for (let i = 0; i < n; i++) {
        const x = (i + al()) / n * W; while (k < K - 1 && w[k] < x) k++;
        const e = c[k], l = w[k] - (k ? w[k - 1] : 0), f = W * dA / (n * l * Math.PI), j = quiI[k] * 4;
        const o1 = S.P[j + 3], p = S.monde([S.P[j], S.P[j + 1], S.P[j + 2]], o1), nn = S.normale([S.N[j], S.N[j + 1], S.N[j + 2]], [S.P[j], S.P[j + 1], S.P[j + 2]], o1);
        pts.push({ p: V.add(p, V.mul(nn, 0.02 * ech)), axe: nn, cos: 1, th: 1.72, C: e.map((g) => g.map((v) => v * f)), aire: Math.min(4 * ech * ech, W * dA / (n * l) / Math.PI) + 0.02 * ech * ech, reb: 1 });
      }
      /* dans un ordre mêlé, pour que la lumière monte partout à la fois */
      for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(al() * (i + 1)), t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
      return pts;
    }
    const vider = (j) => { gl.bindFramebuffer(gl.FRAMEBUFFER, j.f); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
    const M = {
      A, tP, tN,
      /* lumieres : liste de sources ; r : { rebonds: [n1, n2] } */
      demarrer(lumieres, r) {
        sources = lumieres; etape = 0; retrait = null; avant = null; vider(A); if (F) vider(F); r = r || {}; prets = r.rebonds || [96, 48];
        const parS = lumieres.map((s) => points(s, s.n || 12, al)); file = [];
        for (let i = 0, reste = true; reste; i++) { reste = false; for (const p of parS) if (i < p.length) { file.push(p[i]); reste = true; } }
        M.total = file.length + prets[0] + prets[1]; M.faits = 0; tour++;
        return M;
      },
      total: 1, faits: 0, get finie() { return etape > 2; }, get part() { return etape > 2 ? 1 : M.faits / M.total; },
      /* n points de lumière de plus ; true quand tout est fini */
      avancer(n) {
        while (n > 0 && etape <= 2) {
          if (!file.length) { if (etape < 2) file = rebond(prets[etape]); etape++; if (etape > 2 || !file.length) { etape = 3; break; } continue; }
          const reb = !!file[0].reb, q = []; while (q.length < LOT && q.length < n && file.length && !!file[0].reb === reb) q.push(file.shift());
          lot(q, reb ? omR : omD, A, reb && F); M.faits += q.length; n -= q.length;
        }
        return etape > 2;
      },
      /* au rythme de la carte graphique : pas de nouveau lot tant que le précédent n'est pas fini ; le lot grandit ou rétrécit pour
         tenir dans `ms` (12 par défaut) */
      auRythme(ms) {
        ms = ms || 12; if (!relever(ms, 4, LOT * 2)) return false;
        if (etape > 2) return true; if (aVide()) return false;
        const n = Math.round(M.dose); M.avancer(n); poser(false); return etape > 2;
      },
      dose: 4,
      /* relumière rapide : rebonds gardés, sources recalculées avec peu de points (pièces en mouvement) */
      relumiere(n) {
        if (!F || etape < 3) return false; M.separerTout();
        copier(F, A); const q = directs(n); for (let i = 0; i < q.length; i += LOT) lot(q.slice(i, i + LOT), omD, A);
        return true;
      },
      /* la boîte contient toute la lumière. Pour qu'une pièce puisse bouger, il faut les rebonds seuls : on les retrouve en
         retirant la lumière directe, avec exactement les points que relumiere(48) remettra : rien ne change à l'écran */
      separer() { copier(A, F); retrait = directs(48).map((p) => (p.C = p.C.map((c) => c.map((x) => -x)), p)); },
      get aSeparer() { return !!(retrait && retrait.length); },
      separerTout() { while (retrait && retrait.length) lot(retrait.splice(0, LOT), omD, F); },
      separerUnPeu(ms) { if (!relever(ms, 2, LOT) || aVide()) return; lot(retrait.splice(0, Math.round(M.dose)), omD, F); poser(false); },
      mobile: !!F, sources(l) { M.separerTout(); sources = l; },
      /* boîte : image 8 bits L × 9H de la lumière (jeu A, ou F : rebonds seuls) */
      coder(rebonds) {
        const j = rebonds ? F : A, b = C.cible(L, H * 3, { format: 'rgba8', filtre: 'proche' }), d = new Uint8Array(L * H * 9 * 4);
        for (let n = 0; n < 3; n++) { C.passe(pCoder, b, { uL0: j.t[0], uL1: j.t[1], uL2: j.t[2], uL3: j.t[3], uH: H, uDec: n * 3 }); d.set(C.lire(b), n * L * H * 3 * 4); }
        C.liberer(b); return d;
      },
      /* source : Uint8Array (L × 9H × 4), image, ou ses neuf tuiles déjà décodées (ImageBitmap) */
      decoder(source, rebonds) {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, L * 3, H * 3);
        for (let n = 0; n < 9; n++) {
          const x = (n % 3) * L, y = Math.floor(n / 3) * H;
          if (source.BYTES_PER_ELEMENT) gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, L, H, gl.RGBA, gl.UNSIGNED_BYTE, source, n * L * H * 4);
          else if (Array.isArray(source)) { gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, L, H, gl.RGBA, gl.UNSIGNED_BYTE, source[n]); source[n].close(); }
          else { gl.pixelStorei(gl.UNPACK_SKIP_ROWS, n * H); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, L, H, gl.RGBA, gl.UNSIGNED_BYTE, source); }
        }
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL); near();
        const j = rebonds ? F : A; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); C.passe(pDecoder, { _type: 'cible', f: j.f, w: L, h: H }, { uT: t, uH: H }); gl.deleteTexture(t);
      },
      /* la lumière est déjà là (boîte) : il n'y a rien à calculer */
      toutPret(lumieres) { sources = lumieres; etape = 3; M.faits = M.total = 1; },
      detruire() { if (jeton) gl.deleteSync(jeton.s); for (const j of [A, F, jLire]) if (j) { j.t.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(j.f); } [tP, tN, tQui].forEach((t) => gl.deleteTexture(t)); }
    };
    /* le temps entre deux appels contient l'affichage lui-même (33 ms à 30 images par seconde) : on le mesure de temps en temps avec une
       clôture sans calcul, et la dose ne baisse que si le calcul ajoute nettement à ce temps-là. Une clôture muette 2 s est abandonnée. */
    function poser(vide) { jeton = { s: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t: performance.now(), vide }; gl.flush(); }
    function relever(ms, mini, maxi) {
      if (!jeton) return true;
      const e = gl.clientWaitSync(jeton.s, gl.SYNC_FLUSH_COMMANDS_BIT, 0), d = performance.now() - jeton.t;
      if (e === gl.TIMEOUT_EXPIRED && d < 2000) return false;
      gl.deleteSync(jeton.s);
      if (jeton.vide) affichage = d; else { const plus = d - affichage; M.dose = Math.max(mini, Math.min(maxi, M.dose * (plus > Math.max(ms, affichage * 0.5) ? 0.6 : plus < Math.max(ms, affichage * 0.25) ? 1.5 : 1))); }
      jeton = null; return true;
    }
    function aVide() { if (tours++ % 16) return false; poser(true); return true; }
    function copier(a, b) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.f);
      for (let i = 0; i < 4; i++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.drawBuffers([0, 1, 2, 3].map((k) => (k === i ? gl.COLOR_ATTACHMENT0 + k : gl.NONE))); gl.blitFramebuffer(0, 0, L, H, 0, 0, L, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
      gl.drawBuffers([0, 1, 2, 3].map((k) => gl.COLOR_ATTACHMENT0 + k)); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    return M;
  };
})(window.AU);

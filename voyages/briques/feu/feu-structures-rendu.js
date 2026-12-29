/* Voyages — briques/feu · le dessin des structures : pièces texturées (matieres.webp) usées par le feu, arbres, lit de braises, et les émetteurs qui nourrissent les flammes.
   FEU_STRUCT_RENDU(S, moteur, dimensions) : appelé par feu-structures.js. L'état de chaque morceau passe dans une petite texture (une ligne double par pièce). */
(function () {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), doux = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ARBRES = { pin: [74, 10, 364, 491], sapin_arbre: [615, 4, 305, 504], chene: [1053, 15, 453, 482], bouleau: [1627, 4, 329, 504], mort: [87, 527, 338, 481], genevrier: [516, 632, 504, 272], herbes: [1099, 543, 361, 449], buisson: [1591, 561, 401, 414] };
  const TEINTES = ['#b9813f', '#4a3222', '#d8bd93', '#c4a04c', '#a77a4c', '#9a7a50', '#a88a5c', '#93473a', '#8e9092', '#dedede', '#7a7f84', '#a39a52'];
  const FLOTS = 20;

  const VS = `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in vec4 aA; layout(location = 1) in vec4 aB; layout(location = 2) in vec4 aC; layout(location = 3) in vec4 aD; layout(location = 4) in vec4 aE;
uniform vec2 uRes; out vec2 vL; flat out vec4 vA, vB, vC, vD, vE;
void main(){
  int k = gl_VertexID; vec2 c = vec2(k == 1 || k == 3 ? 1. : -1., k >= 2 ? 1. : -1.);
  vec2 h = vec2(aA.w * .5 + 3. + aB.x * .12, aB.x * .56 + 3. + abs(aC.x)); vec2 l = c * h;
  float ca = cos(aA.z), sa = sin(aA.z); vec2 p = aA.xy + vec2(l.x * ca - l.y * sa, l.x * sa + l.y * ca);   // repère du monde, y vers le haut : l'écran est retourné par l'appelant
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., 0., 1.); vL = l; vA = aA; vB = aB; vC = aC; vD = aD; vE = aE;
}`;
  const tete = () => window.FEU_GLSL.HEAD.replace('in vec2 vUv;', 'in vec2 vL; flat in vec4 vA, vB, vC, vD, vE; precision highp sampler2DArray;');
  const FS = () => tete() + `
uniform sampler2D uCell, uArbre; uniform sampler2DArray uMat; uniform float uTime, uTherm, uEch, uLig, uDevant, uCJ;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
vec2 morceau(vec2 p){ vec2 n = floor(p), f = fract(p), id = n; float d1 = 8., d2 = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = vec2(float(i), float(j)); vec2 r = g + vec2(alea(n + g), alea(n + g + 31.7)) - f; float d = dot(r, r); if (d < d1){ d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d; } return vec2(sqrt(d2) - sqrt(d1), alea(id * 1.37 + .5)); }
void main(){
  float L = vA.w, e = vB.x, forme = vC.z, gr = vC.w * 37.; vec2 l = vL; float x = l.x + L * .5, t = clamp(x / L, 0., 1.);
  float y = -l.y;                                                     // vers le haut de la pièce
  y += vC.x * 4. * t * (1. - t);
  float u = (vB.z + clamp(t * vB.w, .5, vB.w - .5)) / 32.; vec4 c = texture(uCell, vec2(u, (vB.y * 2. + .5) / uLig)), d = texture(uCell, vec2(u, (vB.y * 2. + 1.5) / uLig));
  float ep = c.r, noir = c.g, br = c.b, sx = (x + vD.y), k = uEch;     // sx : abscisse d'origine, la texture ne saute pas quand la pièce casse
  float n1 = fbm(vec2(sx * .055 * k, (y > 0. ? 3. : 11.) + gr)), n2 = vnoise(vec2(sx, y) * .13 * k + gr) * .55 + vnoise(vec2(sx, y) * mat2(.8, .6, -.6, .8) * .31 * k + gr) * .45, use = 1. - ep;
  bool face = forme > 2.5 && forme < 3.5, arbre = forme > 5.5 && forme < 6.5;
  float dem = e * .5, cov, qn; vec3 alb; vec2 N = vec2(0.); float a = 1., bord = 1e3;
  if (arbre){
    vec2 q = vec2(.5 - y / e, 1. - t); if (q.x < 0. || q.x > 1. || x < 0. || x > L) discard;
    vec4 tx = texture(uArbre, mix(vE.xy, vE.zw, q)); if (tx.a < .02) discard;
    alb = tx.rgb / max(tx.a, .02); a = tx.a;
    // le feuillage part en fumée, le tronc et les grosses branches restent, noirs
    float lum = dot(alb, vec3(.33)), tronc = smoothstep(.055, .02, abs(q.x - .5)) * step(t, .8), n = fbm(vec2(q.x * e, q.y * L) * .07 * k + gr) * .7 + vnoise(vec2(q.x * e, q.y * L) * .3 * k) * .3;
    float m = n + tronc * .8 - use * 1.05 + .1; a *= smoothstep(0., .08, m); br = max(br * .4, smoothstep(.14, .02, m) * smoothstep(.02, .3, use) * step(use, .97)) * smoothstep(.1, .4, c.b + use * .3);
    noir = max(noir * .8, use); N = vec2(q.x - .5, .35 - q.y * .3) * 1.2; cov = 1.; qn = 0.;
  } else {
    if (face){
      // vue de face (toile, panneau montré) : le feu y fait des trous qui s'élargissent
      float n = fbm(vec2(sx, y) * .035 * k + gr) * .8 + n2 * .2, m = n - use * 1.08 + .12; if (vC.y < 5.5 && vC.y > 4.5) y += sin(sx * .05 * k + uTime * 2.2 + gr) * 1.6 * (1. - t);
      bord = (dem - abs(y) - n2 * 1.5) ; cov = clamp(bord + .5, 0., 1.) * smoothstep(0., .035, m); br = max(br * .3, smoothstep(.07, .01, m) * smoothstep(.02, .15, use)); qn = y / dem * .3;
    } else {
      dem *= ep * (1. - use * .5 * (n1 - .42)) ;
      dem -= (.35 + n2) * e * .10 * smoothstep(.05, .5, use);
      if (forme > 1.5 && forme < 2.5) dem += (vnoise(vec2(sx * .5 * k, gr + step(0., y) * 5.)) - .55) * e * .09;
      dem = max(dem, min(1.1, e * .3) * step(.04, ep)); bord = dem - abs(y); cov = clamp(bord + .5, 0., 1.); qn = clamp(y / max(dem, .5), -1., 1.);
    }
    // les bouts : sciés, ou déchirés là où la pièce a cassé
    float dt = vnoise(vec2(y / e * 7. + gr, 3.)) * .8 + vnoise(vec2(y / e * 21. + gr, 7.)) * .4, rond = forme > .5 && forme < 1.5 ? .16 * e * (1. - sqrt(max(0., 1. - qn * qn))) : 0.;
    float b0 = mod(vD.z, 2.) > .5 ? dt * e * .55 - e * .1 : rond, b1 = vD.z > 1.5 ? dt * e * .55 - e * .1 : rond;
    float bx = min(x - b0, L - x - b1); cov *= clamp(bx + .5, 0., 1.); bord = min(bord, bx);
    if (cov < .004) discard;
    vec3 uv = vec3(sx / vD.x, (y + e * .5) / vD.x + floor(gr) * .37, vC.y);
    alb = texture(uMat, uv).rgb * vE.rgb;
    float l0 = dot(alb, vec3(.33)); N = clamp(vec2(dFdx(l0), -dFdy(l0)) * -2.4, -.7, .7);
    if (forme > .5 && forme < 1.5){ alb *= .72 + .28 * sqrt(1. - qn * qn); }
    if (forme > 3.5 && forme < 4.5){ alb = mix(alb, vec3(.42, .07, .045) * (.7 + .5 * l0), .78 * (1. - noir)); float r = abs(fract(t * 3. + .5) - .5); alb *= .75 + .5 * smoothstep(.0, .06, r); }
    if (forme > 4.5 && forme < 5.5) alb = mix(alb, vec3(.33, .23, .05), smoothstep(-.1, .1, y / e) * .75);
  }
  // roussi, charbon craquelé, cendre
  bool brule = vD.w > 0.; vec2 pc = vec2(sx, y) * k; vec2 M = morceau(pc / vec2(9., 6.5) + gr); float cr = 1. - smoothstep(.02, .16, M.x);
  if (brule){
    alb = mix(alb, alb * vec3(.58, .36, .22), smoothstep(.04, .4, noir));
    float ch = smoothstep(n2 * .45 + .12, n2 * .45 + .42, noir * .75 + use * .7);
    vec3 co = vec3(.105, .095, .09) * (.45 + .9 * M.y) * (1. - .6 * cr); co = mix(co, vec3(.58, .56, .54), smoothstep(.52, .8, n2 * .6 + d.g * .75) * d.g * .85);
    alb = mix(alb, co, ch); br *= mix(.0, 1., ch);
    float coeur = smoothstep(3.2, .4, bord / max(1., 1. / k)) * .8;     // les arêtes amincies sont les plus rouges
    br *= clamp(cr * .95 + (M.y - .35) * .6 + coeur + .12, 0., 1.4) * (.72 + .28 * vnoise(vec2(sx * .03, uTime * .8 + gr)));
  } else {
    alb = mix(alb, vec3(.075, .07, .066) * (.6 + .8 * n2), smoothstep(n2 * .5, n2 * .5 + .5, noir) * .82);   // la suie sur ce qui ne brûle pas
    if (vC.y > 8.5 && vC.y < 9.5) alb *= 1. - .7 * smoothstep(.9, .5, ep) * cr;       // plâtre qui se fend
  }
  alb *= 1. - .42 * d.a;                                              // mouillé
  if (d.b > .02){ float m = smoothstep(1. - d.b * .95, 1.06 - d.b * .95, fbm(pc * .09 + 7.) * .9 + .25); vec3 mo = mix(vec3(.93, .95, .97), vec3(.62, .5, .34), step(.5, vD.w * step(1.5, vD.w))); alb = mix(alb, mo * (.8 + .3 * n2), m); br *= 1. - m; }
  if (!arbre && !face) N += vec2(0., forme > .5 && forme < 2.5 ? qn * .85 : sign(qn) * smoothstep(.62, 1., abs(qn)) * .6);
  float ca = cos(vA.z), sa = sin(vA.z); vec2 Ns = arbre ? N : vec2(N.x * ca + N.y * sa, -N.x * sa + N.y * ca);
  a *= cov;
  alb *= 1. - .6 * uCJ; br *= 1. - .78 * uCJ;                      // à contre-jour : la charpente reste une silhouette sombre dans les flammes
  if (uTherm > .5){ o0 = vec4(vec3(d.r) * a, a); o1 = vec4(0.); return; }
  o0 = vec4(alb * a, a); o1 = vec4((clamp(Ns, -1., 1.) * .5 + .5) * a, clamp(br, 0., 1.) * a, (arbre ? .55 : mix(uDevant, .985, uCJ)) * a);
}`;
  // le lit de cendres et de braises : une bande au ras du sol, sa hauteur et sa chaleur viennent d'une ligne de 256 valeurs
  const VSL = `#version 300 es
precision highp float; uniform vec2 uRes; uniform vec4 uBande; out vec2 vP; void main(){ int k = gl_VertexID; vec2 c = vec2(k == 1 || k == 3 ? 1. : 0., k >= 2 ? 1. : 0.); vP = uBande.xy + c * uBande.zw; gl_Position = vec4(vP.x / uRes.x * 2. - 1., 1. - vP.y / uRes.y * 2., 0., 1.); }`;
  const FSL = () => window.FEU_GLSL.HEAD.replace('in vec2 vUv;', 'in vec2 vP;') + `
uniform sampler2D uLit; uniform vec4 uGeo; uniform float uTime, uEch, uTherm, uHaut; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
vec2 morceau(vec2 p){ vec2 n = floor(p), f = fract(p), id = n; float d1 = 8., d2 = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++){ vec2 g = vec2(float(i), float(j)); vec2 r = g + vec2(alea(n + g), alea(n + g + 31.7)) - f; float d = dot(r, r); if (d < d1){ d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d; } return vec2(sqrt(d2) - sqrt(d1), alea(id * 1.37 + .5)); }
void main(){
  float u = (vP.x - uGeo.x) / uGeo.y; if (u < 0. || u > 1.) discard; vec2 c = texture(uLit, vec2(u, .5)).rg * vec2(2.5, 2.2); c.y = 1.35 * sqrt(c.y);
  vec2 q = vP * uEch; float y = uGeo.z - vP.y, h = (1. - exp(-c.x * .9 - c.y * .5)) * uHaut * (.55 + .9 * fbm(vec2(q.x * .06, 3.))) , bas = uHaut * .42 * min(1., c.x * 1.5 + c.y);
  if (h < .6 && bas < .6) discard;
  float a = clamp(h - y + .5, 0., 1.) * smoothstep(-bas - 1.5, -bas * .5, y + (vnoise(q * .2) - .5) * 5.); if (a < .01) discard;
  vec2 M = morceau(q / vec2(6.4, 4.2)); float joint = 1. - smoothstep(.03, .24, M.x), chaud = c.y * (.4 + .9 * M.y) * (.7 + .3 * vnoise(vec2(q.x * .04, uTime * .6)));
  vec3 alb = mix(vec3(.12, .11, .105), vec3(.4, .385, .37), M.y * M.y * smoothstep(1.2, .1, c.y)) * (.55 + .45 * smoothstep(.1, .6, M.x)) * (1. - .5 * joint);
  float b = clamp((joint * .75 + .24 + .6 * M.y * smoothstep(.5, 1.6, c.y)) * chaud, 0., .95);
  if (uTherm > .5){ o0 = vec4(vec3(.05 + .5 * min(1., c.y)) * a, a); o1 = vec4(0.); return; }
  o0 = vec4(alb * a, a); o1 = vec4((vec2((M.y - .5) * .6, .35) * .5 + .5) * a, b * a, .35 * a);
}`;

  window.FEU_STRUCT_RENDU = function (S, m, dim) {
    const { MAXC, MAXP } = dim, LIG = MAXP * 2, MAXI = 1100, _ = S._, cel = new Uint8Array(MAXC * LIG * 4), inst = new Float32Array(MAXI * FLOTS), litD = new Uint8Array(_.NB * 4);
    let Rv = null, g = null, pg = null, pgL = null, vao = null, vaoN = null, buf = null, tCell = null, tMat = null, tArb = null, tLit = null, therm = false, murN = 0, murT = 0;
    const ims = {};
    const src = (n) => (window.FEU_IMAGES2 && window.FEU_IMAGES2[n]) || 'images/' + n + '.webp';
    const charger = (n) => { const im = new Image(); im.onload = () => { ims[n] = im; Rv = null; }; im.src = src(n); };
    charger('matieres'); charger('arbres');
    function preparer(c) {
      const gl = g = c.gl; Rv = c.R; pg = c.K.program(FS(), VS); pgL = c.K.program(FSL(), VSL);
      vao = gl.createVertexArray(); buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, inst.byteLength, gl.DYNAMIC_DRAW);
      for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOTS * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null); vaoN = c.K.vao;
      const tex = (w, h, f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, f], [gl.TEXTURE_MAG_FILTER, f], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
      tCell = tex(MAXC, LIG, gl.LINEAR); tLit = tex(_.NB, 1, gl.LINEAR);
      // les douze matières, une couche chacune : elles se répètent et se réduisent proprement
      tMat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tMat); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, 256, 256, 12);
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
      for (let i = 0; i < 12; i++) { x.fillStyle = TEINTES[i]; x.fillRect(0, 0, 256, 256); if (ims.matieres) try { x.drawImage(ims.matieres, (i % 4) * 256 + 2, ((i / 4) | 0) * 256 + 2, 252, 252, 0, 0, 256, 256); } catch (e) { /* teinte unie */ } try { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, 256, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, cv); } catch (e) { x.clearRect(0, 0, 256, 256); ims.matieres = null; } }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
      tArb = tex(1, 1, gl.LINEAR); if (ims.arbres) try { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ims.arbres); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } catch (e) { /* image refusée */ } gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    const o8 = (v) => clamp(v * 255, 0, 255) | 0;
    function remplir() {
      const M = _.ech(); let n = 0, lig = 0; const P = S.pieces.slice().sort((a, b) => a.plan - b.plan || a.id - b.id);
      const poser = (x, y, a, L, e, row, i0, nn, pli, mat, forme, gr, tuile, s0, bouts, bru, c) => { if (n >= MAXI) return; const o = n++ * FLOTS; inst[o] = x; inst[o + 1] = y; inst[o + 2] = a; inst[o + 3] = L; inst[o + 4] = e; inst[o + 5] = row; inst[o + 6] = i0; inst[o + 7] = nn; inst[o + 8] = pli; inst[o + 9] = mat; inst[o + 10] = forme; inst[o + 11] = gr; inst[o + 12] = tuile; inst[o + 13] = s0; inst[o + 14] = bouts; inst[o + 15] = bru; inst[o + 16] = c[0]; inst[o + 17] = c[1]; inst[o + 18] = c[2]; inst[o + 19] = c[3]; };
      const cellule = (row, i, ep, noir, br, hum, T, ce, cv, fi) => { const o = (row * 2 * MAXC + i) * 4, q = o + MAXC * 4; cel[o] = o8(ep); cel[o + 1] = o8(noir); cel[o + 2] = o8(br); cel[o + 3] = o8(hum); cel[q] = o8(T / 1250); cel[q + 1] = o8(ce); cel[q + 2] = o8(cv); cel[q + 3] = o8(fi); };
      for (const p of P) {
        if (lig >= MAXP) break; const row = lig++, f = p.M.all, q = p.corps.getWorldPoint({ x: p.s0 + p.n * p.dl / 2, y: 0 });
        for (let i = 0; i < p.n; i++) { const T = Math.max(p.Ta[i], p.Tb[i]), r = f ? Math.min(1, p.bois[i] + 2.1 * p.char[i]) : 1; cellule(row, i, f ? r : p.bois[i], f ? Math.max(p.noir[i], p.char[i] * 2.2) : p.noir[i], f ? doux(300, 760, T) * Math.min(1, p.char[i] * 5 + 0.15) : doux(520, 1050, T), p.eau[i], T, p.cendre[i], p.couv[i], Math.min(1, p.film[i] * 2.4 + p.eau[i] * (p.M.eau && !p.M.cede ? 0.6 : 0.3))); }
        const tu = Math.max(p.M.tuile * _.GR ** 0.5 * M, 46), ar = p.type === 'arbre' || p.type === 'touffe'; let c = p.teinte ? [p.teinte[0], p.teinte[1], p.teinte[2], 1] : [1, 1, 1, 1];
        if (ar) { const u = ARBRES[(p.donnees && p.donnees.arbre) || (p.type === 'touffe' ? 'herbes' : p.mat === 'feuillu' ? 'chene' : 'sapin_arbre')] || ARBRES.pin; c = [u[0] / 2048, u[1] / 1024, (u[0] + u[2]) / 2048, (u[1] + u[3]) / 1024]; }
        poser(_.px(q.x), _.py(q.y), -p.corps.getAngle(), p.n * p.dl * M, p.e * M, row, 0, p.n, p.pli * M, p.M.tex, ar ? 6 : p.mince ? 3 : p.T.forme, p.graine, tu, (p.s0 + p.L / 2) * M, p.bouts, f ? (p.sable ? 2 : 1) : p.sable ? -2 : -1, c);
        if (n > MAXI - 60) break;
      }
      for (const j of S.cordes) {
        if (lig >= MAXP || j.n > MAXC + 8) continue; const row = lig++, Q = _.points(j), pas = Math.max(1, Math.ceil(j.n / MAXC));
        for (let i = 0; i < j.n && i < MAXC; i++) { cellule(row, i, j.reste[i] > 0 ? 0.45 + 0.55 * j.reste[i] : 0, 1 - j.reste[i] + 0.3 * j.feu[i], j.feu[i], 0, j.T[i], 1 - j.reste[i], 0, j.eau[i]); if (j.reste[i] <= 0) continue; const a = Q[i], b = Q[i + 1], l = Math.hypot(a[0] - b[0], a[1] - b[1]) * M; poser(_.px((a[0] + b[0]) / 2), _.py((a[1] + b[1]) / 2), -Math.atan2(b[1] - a[1], b[0] - a[0]), l + 1.5, Math.max(2.6, 0.028 * _.GR * M), row, i, 1, 0, 6, 1, 0.3, Math.max(24, 0.14 * M * _.GR), i * l, 0, 1, [1, 1, 1, 1]); }
      }
      return [n, lig];
    }
    const offC = m.sur('calque', (c) => {
      if (Rv !== c.R) preparer(c); const gl = c.gl, [n, lig] = remplir(), M = _.ech(), k = Math.min(1.6, 800 / c.H);
      for (let i = 0; i < _.NB; i++) { litD[i * 4] = o8(_.cendre[i] / 2.5); litD[i * 4 + 1] = o8(_.braise[i] / 2.2); litD[i * 4 + 3] = 255; }
      gl.bindTexture(gl.TEXTURE_2D, tLit); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, _.NB, 1, gl.RGBA, gl.UNSIGNED_BYTE, litD);
      const hl = Math.max(9, 0.19 * _.GR * M), sol = _.py(0); gl.bindVertexArray(vaoN);
      pgL.use().t('uLit', tLit).f('uRes', c.W, c.H).f('uBande', 0, sol - hl * 1.8, c.W, hl * 2.8).f('uGeo', _.px(_.X0), _.NB * _.db * M, sol, 0).f('uTime', c.temps).f('uEch', k).f('uTherm', therm ? 1 : 0).f('uHaut', hl); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!n) return;
      gl.bindTexture(gl.TEXTURE_2D, tCell); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXC, lig * 2, gl.RGBA, gl.UNSIGNED_BYTE, cel, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, inst, 0, n * FLOTS);
      pg.use().t('uCell', tCell).t('uArbre', tArb).f('uRes', c.W, c.H).f('uTime', c.temps).f('uTherm', therm ? 1 : 0).f('uEch', k).f('uLig', LIG).f('uCJ', _.opt.contrejour || 0).f('uDevant', _.GR > 3 ? 0.86 : 0.7).i('uMat', 5); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tMat);
      gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.bindVertexArray(vaoN); gl.activeTexture(gl.TEXTURE0);
    });

    /* ───────── les flammes : un émetteur par morceau en feu (ou par groupe de deux ou trois quand il y en a trop) ───────── */
    const pool = []; let nE = 0; const liste = [];
    const em = () => { const e = pool[nE] || (pool[nE] = {}); nE++; e.gaz = e.chaleur = e.suie = e.vapeur = e.fumee = e.vx = e.vy = e.froid = e.gonfle = e.etincelles = 0; e.prise = 1; e.langue = 0.75; e.teinte = null; e.sel = null; e.etire = 1; return e; };
    let quota = 1;
    function pas(dt) {
      const M = _.ech(), GR = _.GR, vent = _.opt.vent; nE = 0; let vifs = 0;
      const max = 760; for (const p of S.pieces) if (p.vif) vifs += p.n; const st = vifs > max * 2 ? 3 : vifs > max ? 2 : 1;
      for (const p of S.pieces) {
        const Mt = p.M, ca = Math.cos(p.corps.getAngle()), sa = Math.sin(p.corps.getAngle()), o = p.corps.getPosition(), ar = p.type === 'arbre' || p.type === 'touffe';
        if (Mt.all && (p.vif || p.chauffe)) for (let i = 0; i < p.n && nE < 900; i += st) {
          let f = 0, I = 0; for (let k = i; k < Math.min(p.n, i + st); k++) { f = Math.max(f, p.feu[k]); I = Math.max(I, p.debit ? p.debit[k] : 0); }
          const T = Math.max(p.Ta[i], p.Tb[i]), s = p.s0 + (Math.min(i + st / 2, p.n)) * p.dl, X = _.px(o.x + ca * s), Y = _.py(o.y + sa * s), ep = p.e * p.ep;
          if (f > 0.04) {
            const e = em(), g = Math.pow(I / 10, 0.6), fin = p.bois[i] < 0.08 ? 0.35 : 1; e.x = X; e.y = Y - ep * 0.35 * M; e.r = Math.max(ar ? p.e * 0.3 : ep * 0.75, p.dl * st * 0.62, 0.05 * GR) * M; e.graine = (p.graine + i * 0.37) % 1;
            e.gaz = (0.22 + 0.95 * g) * f * fin * (ar ? 0.7 : 1) * (GR > 3 ? 0.5 : 1) * _.opt.flamme * (p.flamme == null ? 1 : p.flamme); e.chaleur = 0.5 + 0.35 * f; e.suie = Mt.suie * f; e.fumee = Mt.fumee * f * (0.6 + 0.5 * g); e.teinte = Mt.teinte; e.etincelles = Mt.etinc * f * 0.8 * _.opt.etincelles; if (p.flamme != null) { e.suie *= p.flamme; e.fumee *= p.flamme; e.chaleur *= 0.7 + 0.3 * p.flamme; } e.vy = -(GR > 3 ? 1.1 : 1.1) * (0.4 + 0.6 * _.opt.flamme) * Math.sqrt(GR) * M * (0.5 + g * 0.5); e.vx = vent * M * 1.4 * Math.sqrt(GR); e.prise = 0.22; e.langue = 0.8;
          } else if (T > 130 && (p.bois[i] > 0.1) ) { const e = em(), k = doux(130, 300, T) * (0.3 + Math.min(1, (p.eau[i] + p.film[i]) * 3)); e.x = X; e.y = Y; e.r = Math.max(ep, p.dl * st * 0.6, 0.06 * GR) * M; e.fumee = 2 * k; e.teinte = p.eau[i] + p.film[i] > 0.05 ? [0.8, 0.81, 0.83] : [0.5, 0.47, 0.42]; e.vy = -0.4 * M * Math.sqrt(GR); e.prise = 0.1; e.chaleur = 0.12; }
        }
        if (!Mt.all && p.chauffe && Mt.cede) { let w = 0; for (let i = 0; i < p.n; i++) if (p.eau[i] > 0.03 && Math.max(p.Ta[i], p.Tb[i]) > 90) w++; if (w && nE < 900) { const s = p.s0 + p.n * p.dl / 2, e = em(); e.x = _.px(o.x + ca * s); e.y = _.py(o.y + sa * s); e.r = p.n * p.dl * 0.3 * M; e.vapeur = 0.12 * w / p.n; } }
        if (p.type === 'bac' && p.feuL > 0.05) for (let i = 0; i < 4 && nE < 900; i++) { const s = p.s0 + (i + 0.5) / 4 * p.n * p.dl, e = em(); e.x = _.px(o.x + ca * s); e.y = _.py(o.y + sa * s) - p.e * 0.6 * M; e.r = p.e * 0.6 * M; e.gaz = 1.3 * p.feuL; e.chaleur = 0.72; e.suie = 1.2; e.fumee = 1.2; e.teinte = [0.1, 0.09, 0.08]; e.vy = -1.4 * M; e.prise = 0.2; }
        if (p.type === 'bidon' && p.pression > 0.35 && nE < 900) { const s = p.s0 + p.n * p.dl, e = em(); e.x = _.px(o.x + ca * s); e.y = _.py(o.y + sa * s); e.r = 0.06 * GR * M; e.vapeur = 2 * p.pression; e.vx = ca * 5 * M * p.pression; e.vy = -sa * 5 * M * p.pression; e.prise = 2; }
      }
      for (const j of S.cordes) if (j.vif) { const Q = _.points(j); for (let i = 0; i < j.n && nE < 900; i++) if (j.feu[i] > 0.2 && j.reste[i] > 0) { const e = em(); e.x = _.px((Q[i][0] + Q[i + 1][0]) / 2); e.y = _.py((Q[i][1] + Q[i + 1][1]) / 2) - 2; e.r = 0.06 * GR * M; e.gaz = 0.45 * j.feu[i]; e.chaleur = 0.65; e.etincelles = 4; e.fumee = 0.3; e.teinte = [0.5, 0.48, 0.45]; } }
      for (const s of S.sources()) { const e = em(); e.x = _.px(s.x); e.y = _.py(s.y); e.r = Math.max(s.r * 0.7, 0.06 * GR) * M; e.gaz = 0.9 * s.p; e.chaleur = 0.7; }
      for (const g of _.gouttes) { const e = em(); e.x = _.px(g.x); e.y = _.py(g.y); e.r = 0.035 * GR * M; e.gaz = 0.8; e.chaleur = 0.7; e.suie = 2; }
      const pb = 6; for (let b = 0; b < _.NB && nE < 990; b += pb) { let q = 0; for (let k = 0; k < pb && b + k < _.NB; k++) q += _.braise[b + k] / pb; if (q > 0.1) { const e = em(); e.x = _.px(_.X0 + (b + pb / 2) * _.db); e.y = _.py(0.05 * GR); e.r = pb * _.db * 0.62 * M; e.gaz = 0.42 * doux(0.15, 1.3, q); e.chaleur = 0.3 + 0.25 * Math.min(1, q); e.fumee = 0.12; e.teinte = [0.4, 0.38, 0.35]; e.etincelles = 0.7 * q * _.opt.etincelles; } }
      liste.length = 0; for (let i = 0; i < nE; i++) liste.push(pool[i]); m.emetteurs('struct', liste);
      // les écrans, dans le fluide : murs, plaques, panneaux, bidons
      if ((murT -= dt) <= 0) { murT = 0.1; const l = []; for (const p of S.pieces) { const k = p.T.ecran == null ? (p.M.plein ? 1 : 0) : p.T.ecran; if (k < 1 && !p.M.plein) continue; if (p.mince && p.T.ecran !== 1) continue; if (p.M.all && p.ep < 0.35) continue; const q = p.corps.getWorldPoint({ x: p.s0 + p.n * p.dl / 2, y: 0 }); l.push({ x: _.px(q.x), y: _.py(q.y), l: p.n * p.dl * M, h: Math.max(p.e * p.ep * M, 9), angle: -p.corps.getAngle() }); } if (l.length || murN) m.murs('struct', l); murN = l.length; }
    }
    return { pas, thermique(v) { therm = !!v; if (m.thermique) m.thermique(therm); }, detruire() { offC(); if (therm && m.thermique) m.thermique(false); }, get emis() { return nE; } };
  };
})();

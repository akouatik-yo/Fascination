/* L'Herbier de l'infini — fr-reprojection.js : l'image affichée, à chaque image, depuis les images-clés.
   L'affichage ne calcule jamais la fractale : il agrandit, tourne et fond jusqu'à 6 images-clés (de la plus grossière à la
   plus fine, bords adoucis, apparition en fondu), lit leur « matière neutre » filtrée (mipmaps) et applique la matière
   (fr-couleur.js) une seule fois par pixel. Plis en miroir facultatifs (coupés par défaut).
   Une clé d'une autre famille que la vue (raccord Mandelbrot ⇄ Julia) est placée par la similitude de Tan Lei autour du
   point de Misiurewicz : z = c0 + λ (c − c0).
   FR.reproj.creer(gl) → R ; R.dessiner(vue, couches, etatCouleur, options) ; R.placement(cle, vue, W, H) */
(function (g) {
  'use strict';
  const FR = (g.FR = g.FR || {});
  const NC = 6;

  function fs() {
    let s = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes;
uniform int uN, uMiroir;
uniform float uMiroirA;
`;
    for (let i = 0; i < NC; i++) s += `uniform sampler2D uK${i}; uniform mat2 uA${i}; uniform vec2 uB${i}; uniform vec3 uF${i}; uniform float uD${i};\n`;
    s += FR.couleur.GLSL_MATIERE + `
out vec4 o;
vec4 couche(sampler2D t, mat2 A, vec2 B, vec3 F, float D, vec2 f, vec4 acc) {
  vec2 uv = A * f + B;
  vec2 bord = min(uv, 1. - uv) * F.yz;                 // distance au bord, en largeurs de bord adouci
  float a = smoothstep(0., 1., min(bord.x, bord.y)) * F.x;
  if (a <= 0.) return acc;
  vec4 c = texture(t, uv);
  // la proximité est cuite pour l'échelle de la clé à sa création : on la ramène à l'échelle affichée (pas de couture)
  if (c.a < .95) c.a = clamp(c.a + D, 0., .94);
  return mix(acc, c, a);
}
// la couche du fond remplit tout l'écran : au-delà de son bord elle se prolonge, de plus en plus floue (jamais de noir)
vec4 fond(sampler2D t, mat2 A, vec2 B, float D, vec2 f) {
  vec2 uv = A * f + B, u2 = clamp(uv, .004, .996), h = abs(uv - u2);
  float e = max(h.x, h.y);
  vec4 c = e > 0. ? textureLod(t, u2, 2. + min(6., log2(1. + e * 60.))) : texture(t, uv);
  if (c.a < .95) c.a = clamp(c.a + D, 0., .94);
  return c;
}
void main() {
  vec2 f = gl_FragCoord.xy - .5 * uRes;
  if (uMiroir > 1) {                                   // plis en miroir autour du centre (facultatif)
    float r = length(f), a = atan(f.y, f.x) - uMiroirA, w = 6.2831853 / float(uMiroir);
    a = mod(a, w); a = min(a, w - a);
    f = r * vec2(cos(a + uMiroirA), sin(a + uMiroirA));
  }
  vec4 acc = fond(uK0, uA0, uB0, uD0, f);
`;
    for (let i = 1; i < NC; i++) s += `  if (uN > ${i}) acc = couche(uK${i}, uA${i}, uB${i}, uF${i}, uD${i}, f, acc);\n`;
    s += `  o = vec4(matiere(acc), 1.);
}`;
    return s;
  }

  // Placement d'une clé dans la vue : uv = A · f + B (f : pixel d'écran depuis le centre, y vers le haut)
  //   vue : { fam, x, y (BigInt), b, h, angle, W, H (px du canevas), raccord? : { c0x, c0y (Number), lr, li (λ) } }
  //   cle : { fam, x, y (BigInt), b, px, angle, W, H }
  function placement(k, vue) {
    const pv = vue.h / Math.min(vue.W, vue.H);           // taille d'un pixel d'écran dans le plan
    let dx = FR.hp.nombre(vue.x - FR.hp.changer(k.x, k.b, vue.b), vue.b);
    let dy = FR.hp.nombre(vue.y - FR.hp.changer(k.y, k.b, vue.b), vue.b);
    let px = k.px, ang = k.angle || 0;
    if (k.fam !== vue.fam && vue.raccord) {
      // exprimer la clé dans le plan de la vue par la similitude z = c0 + λ (c − c0)
      const R = vue.raccord, l2 = R.lr * R.lr + R.li * R.li;
      // position de la vue relative à c0, et de la clé relative à c0, chacune dans son plan
      const vx = FR.hp.nombre(vue.x, vue.b) - R.c0x, vy = FR.hp.nombre(vue.y, vue.b) - R.c0y;
      const kx = FR.hp.nombre(k.x, k.b) - R.c0x, ky = FR.hp.nombre(k.y, k.b) - R.c0y;
      let kvx, kvy;
      if (vue.fam === 'M') { kvx = (kx * R.lr + ky * R.li) / l2; kvy = (ky * R.lr - kx * R.li) / l2; px /= Math.sqrt(l2); ang -= Math.atan2(R.li, R.lr); }
      else { kvx = kx * R.lr - ky * R.li; kvy = kx * R.li + ky * R.lr; px *= Math.sqrt(l2); ang += Math.atan2(R.li, R.lr); }
      dx = vx - kvx; dy = vy - kvy;
    }
    const r = (vue.angle || 0) - ang, c = Math.cos(r), s = Math.sin(r), q = pv / px;
    const ca = Math.cos(-ang), sa = Math.sin(-ang);
    const ox = (ca * dx - sa * dy) / px, oy = (sa * dx + ca * dy) / px;   // centre de la vue dans les pixels de la clé
    // mat2 GLSL en colonnes : uv.x = (c·fx − s·fy)·q / W + …
    return { A: [c * q / k.W, s * q / k.H, -s * q / k.W, c * q / k.H], B: [(ox + k.W / 2) / k.W, (oy + k.H / 2) / k.H],
      echelle: q, ox, oy };
  }

  // La clé couvre-t-elle tout l'écran (avec une marge en pixels d'écran) ?
  function couvre(k, vue, marge) {
    const P = placement(k, vue), W = vue.W / 2 + (marge || 0), H = vue.H / 2 + (marge || 0);
    for (const [fx, fy] of [[-W, -H], [W, -H], [-W, H], [W, H]]) {
      const u = P.A[0] * fx + P.A[2] * fy + P.B[0], v = P.A[1] * fx + P.A[3] * fy + P.B[1];
      if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    }
    return true;
  }
  // de combien la clé déborde de l'écran, en fraction de sa plus petite dimension (négatif : son bord est entré dans l'écran)
  function marge(k, vue) {
    const P = placement(k, vue), W = vue.W / 2, H = vue.H / 2, m = Math.min(k.W, k.H); let r = 1e9;
    for (const [fx, fy] of [[-W, -H], [W, -H], [-W, H], [W, H]]) {
      const u = P.A[0] * fx + P.A[2] * fy + P.B[0], v = P.A[1] * fx + P.A[3] * fy + P.B[1];
      r = Math.min(r, Math.min(u, 1 - u) * k.W / m, Math.min(v, 1 - v) * k.H / m);
    }
    return r;
  }
  function touche(k, vue) {               // recouvre au moins une partie de l'écran (test grossier par boîtes)
    const P = placement(k, vue), W = vue.W / 2, H = vue.H / 2;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [fx, fy] of [[-W, -H], [W, -H], [-W, H], [W, H]]) {
      const u = P.A[0] * fx + P.A[2] * fy + P.B[0], v = P.A[1] * fx + P.A[3] * fy + P.B[1];
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    return u1 > 0 && u0 < 1 && v1 > 0 && v0 < 1;
  }

  function creer(gl) {
    const P = FR.gl.compiler(gl, FR.gl.VS, fs(), 'reprojection');
    const vao = gl.createVertexArray();
    // couches : [{ cle, fondu 0..1 }] de la plus grossière à la plus fine
    function dessiner(vue, couches, etatC, o) {
      o = o || {};
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.cible || null);
      gl.viewport(0, 0, vue.W, vue.H);
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(P.p); gl.bindVertexArray(vao);
      const u = P.u, n = Math.min(NC, couches.length), base = couches.length - n;
      gl.uniform2f(u.uRes, vue.W, vue.H);
      gl.uniform1i(u.uN, n);
      gl.uniform1i(u.uMiroir, o.miroir | 0); gl.uniform1f(u.uMiroirA, o.miroirA || Math.PI / 2);
      for (let i = 0; i < NC; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        const c = couches[base + i];
        gl.bindTexture(gl.TEXTURE_2D, c ? c.cle.tc : null);
        gl.uniform1i(u['uK' + i], i);
        if (!c) continue;
        const p = placement(c.cle, vue), m = Math.min(c.cle.W, c.cle.H), fl = c.bord || o.feather || 0.06;
        gl.uniformMatrix2fv(u['uA' + i], false, p.A);
        gl.uniform2f(u['uB' + i], p.B[0], p.B[1]);
        gl.uniform3f(u['uF' + i], c.fondu == null ? 1 : c.fondu, c.cle.W / m / fl, c.cle.H / m / fl);
        gl.uniform1f(u['uD' + i], (Math.log2(p.echelle) - Math.log2(c.cle.dens || 1)) / 21);
      }
      FR.couleur.poserAffichage(gl, u, etatC, o.eclat);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { dessiner, programme: P };
  }

  FR.reproj = { creer, placement, couvre, marge, touche, NC };
})(typeof window !== 'undefined' ? window : globalThis);

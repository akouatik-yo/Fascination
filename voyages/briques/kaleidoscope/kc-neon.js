/* La Cathédrale de poche · le néon : la composition du tube redessinée en tubes de verre lumineux sur la nuit.
   Les tubes suivent les contours des pièces, repliés par les miroirs : c'est le même champ de distance que les plombs
   du vitrail (KC.vitrail.figer), donc des traits nets à toute définition. La couleur d'un tube vient du verre qu'il
   borde (couleur moyenne du voisinage, saturée), le cœur est presque blanc, le halo s'étale sans jamais brûler
   (somme des lumières puis courbe 1 − e^(−x), pas d'écrêtage). À l'entrée, les tubes s'allument secteur par secteur
   en grésillant ; ensuite une respiration lente et une onde qui passe de temps en temps.
   Gestes : glisser = faire tourner les teintes ; toucher = rallumer. Pose KC.neon. */
(function () {
  'use strict';
  const KC = window.KC;

  let gl = null, OG = null, prog = null, flou = null, progFlou = null, vao = null;
  let t = 0, allume = 0, teinte = 0, cleFlou = '', entre = false;

  const FS_FLOU = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uC;
void main(){ vec4 c = texture(uC, vUv); o = vec4(c.rgb * c.a, c.a); }`;

  function fs() {
    return `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D uPlomb, uFlou;
uniform vec3 uVue;          // cx, cy, R (px)
uniform float uRd, uEch, uT, uAllume, uTeinte, uN, uPhi, uDpr;
${KC.vitrail.gl.GLSL_COULEUR}
vec3 teinte(vec3 c, float a){
  // rotation de teinte autour de l'axe gris (garde la luminance)
  const vec3 k = vec3(0.57735);
  float ca = cos(a), sa = sin(a);
  return c * ca + cross(k, c) * sa + k * dot(k, c) * (1.0 - ca);
}
vec3 vive(vec3 c){
  float m = max(c.r, max(c.g, c.b));
  if (m < 0.03) return vec3(0.95, 0.75, 0.45);               // pas de verre : un tube d'or pâle
  c /= m;
  float mn = min(c.r, min(c.g, c.b));
  c = clamp((c - mn) / max(1.0 - mn, 0.25), 0.0, 1.0);     // saturé
  return mix(vec3(1.0), c, 0.92);
}
void main(){
  vec2 d = gl_FragCoord.xy - uVue.xy;
  float r = length(d) / uVue.z;
  float bord = uRd > 0.0 ? clamp(uRd - length(d) + 0.5, 0.0, 1.0) : 1.0;
  vec2 uv = d / uVue.z;
  vec3 fond = vec3(0.008, 0.006, 0.016) + vec3(0.02, 0.012, 0.035) * (1.0 - smoothstep(0.0, 1.2, r));
  if (r > 1.0) { o = vec4(kcSrgb(fond) * bord, 1.0); return; }
  vec2 t = uv * 0.5 + 0.5;
  float dr = texture(uPlomb, t).r * uEch;                  // distance au contour (rayons de rose)
  // les lignes de miroir des rosaces : un tube d'or plus fin
  float dm = 1.0;
  if (uN > 1.5) {
    float w = 6.2831853 / uN, a = mod(atan(uv.y, uv.x) - uPhi + 0.5 * w, w) - 0.5 * w;
    dm = abs(sin(a)) * length(uv);
    if (length(uv) < 0.02) dm = 1.0;
  }
  float px = uVue.z;                                        // px par rayon
  float dp = dr * px, dmp = dm * px;
  float largeur = 1.6 * uDpr;
  float coeur = 1.0 - smoothstep(largeur * 0.5 - 0.7, largeur * 0.5 + 0.7, dp);
  float coeurM = 1.0 - smoothstep(0.6 * uDpr - 0.6, 0.6 * uDpr + 0.6, dmp);
  float halo = exp(-dp / (4.0 * uDpr)) * 0.5 + exp(-dp / (16.0 * uDpr)) * 0.09;
  float haloM = exp(-dmp / (4.0 * uDpr)) * 0.25;
  // couleur du verre voisin (moyenne floutée, prémultipliée), saturée, qui tourne lentement
  vec4 f = textureLod(uFlou, t, 2.0);
  vec3 c = vive(f.a > 0.001 ? f.rgb / f.a : vec3(0.0));
  c = clamp(teinte(c, uTeinte + 0.25 * sin(uT * 0.05 + r * 2.0)), 0.0, 1.0);
  // allumage secteur par secteur, en grésillant ; puis respiration et onde
  float sect = floor((atan(uv.y, uv.x) + 3.1416) / 6.2832 * max(uN, 6.0));
  float seuil = kcHash(vec2(sect, 7.0)) * 0.8;
  float g = smoothstep(seuil, seuil + 0.06, uAllume);
  float gres = step(0.35, kcHash(vec2(sect, floor(uT * 18.0)))) ;
  g *= mix(gres, 1.0, smoothstep(seuil + 0.06, seuil + 0.22, uAllume));
  float souffle = 0.88 + 0.12 * sin(uT * 0.6 + r * 3.0 + sect);
  float onde = 0.35 * exp(-pow(abs(r - fract(uT * 0.055) * 1.5), 2.0) / 0.004);
  float I = g * souffle * (1.0 + onde);
  vec3 L = fond * 0.5;
  L += c * halo * I * 1.1 + vec3(1.0, 0.82, 0.5) * haloM * I;
  L += mix(c, vec3(1.0), 0.55) * coeur * I * 1.6 + vec3(1.0, 0.9, 0.7) * coeurM * I * 0.9;
  // un anneau de néon blanc doré borde l'oculaire
  float da = abs(r - 0.985) * px;
  L += vec3(1.0, 0.85, 0.6) * ((1.0 - smoothstep(0.8 * uDpr - 0.6, 0.8 * uDpr + 0.6, da)) * 0.9 + exp(-da / (6.0 * uDpr)) * 0.3) * smoothstep(0.0, 0.5, uAllume);
  vec3 col = 1.0 - exp(-L * 1.25);                          // jamais brûlé
  o = vec4(kcSrgb(col) * bord, 1.0);
}`;
  }

  function init(g) { gl = g; OG = KC.vitrail.gl; prog = null; progFlou = null; flou = null; cleFlou = ''; vao = gl.createVertexArray(); }

  function dessiner(dt, vue) {
    if (!entre) { entre = true; allume = 0; }
    t += dt; allume = Math.min(1.2, allume + dt / 3.2);
    KC.vitrail.anim.plombs = 1; KC.vitrail.anim.rose = 1;
    KC.vitrail.figer(false);
    const tx = KC.vitrail.textures(), fige = KC.vitrail.fige;
    if (!prog) { prog = OG.programme(gl, OG.VS_PLEIN, fs(), 'neon'); progFlou = OG.programme(gl, OG.VS_PLEIN, FS_FLOU, 'neon-flou'); }
    if (!flou) flou = OG.cible(gl, 256, 256, { format: 'rgba8', mip: true });
    if (cleFlou !== fige.cle) {
      cleFlou = fige.cle;
      gl.bindFramebuffer(gl.FRAMEBUFFER, flou.fbo); gl.viewport(0, 0, 256, 256);
      gl.useProgram(progFlou); gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.couleur); gl.uniform1i(progFlou.u('uC'), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, flou.tex); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, KC.vue.w, KC.vue.h);
    gl.useProgram(prog); gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.plomb); gl.uniform1i(prog.u('uPlomb'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, flou.tex); gl.uniform1i(prog.u('uFlou'), 1);
    // la texture a été faite à l'angle du gel ; la vue tourne avec le tube (gelé dans le néon) : même repère
    gl.uniform3f(prog.u('uVue'), vue.cx, vue.cy, vue.R);
    gl.uniform1f(prog.u('uRd'), vue.rd || 0);
    gl.uniform1f(prog.u('uEch'), fige.echRose);
    gl.uniform1f(prog.u('uT'), t); gl.uniform1f(prog.u('uAllume'), allume); gl.uniform1f(prog.u('uTeinte'), teinte);
    gl.uniform1f(prog.u('uN'), fige.n || 0); gl.uniform1f(prog.u('uPhi'), fige.phi || 0);
    gl.uniform1f(prog.u('uDpr'), Math.max(1, KC.vue.dpr));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    OG.rendre(gl);
  }

  let glisse = null;
  function geste(g) {
    if (g.type === 'debut') { glisse = { x: g.x }; return true; }
    if (g.type === 'bouge' && glisse) { teinte += (g.dx || 0) / Math.max(1, KC.vue.w) * 3.2; return true; }
    if (g.type === 'fin') { glisse = null; return true; }
    if (g.type === 'tap') { allume = 0; return true; }
    return false;
  }

  KC.bus && KC.bus.on && KC.bus.on('etat', (e) => { if (e.cles.includes('espace') && KC.etat.espace !== 'neon') entre = false; });

  KC.neon = { sources: () => [[KC.vitrail.gl.VS_PLEIN, fs(), 'neon'], [KC.vitrail.gl.VS_PLEIN, FS_FLOU, 'neon-flou']], init, dessiner, geste, exporter: () => ({ teinte }), importer(o) { if (o && typeof o.teinte === 'number') teinte = o.teinte; } };
})();

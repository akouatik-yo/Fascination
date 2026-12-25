/* Paillasse & Compagnie · pc-fou-grains.js : tout ce qui gicle, mousse, fume, étincelle, en UN appel de dessin.
 *   g = k.grain({ genre: 'mousse'|'volute'|'etincelle'|'charbon'|'goutte'|'bulle'|'lueur', x, y, z, r, couleur, raie, vie, vx, vy, vz, gy, tour, fin, maj })
 *   volute : bord qui se tord · charbon : poreux · lueur : halo additif
 * La MASSE (genre 'mousse', ou masse: 'nuage' | 'cendre') : une seule matière continue. Les grains sont des dômes dessinés dans une petite
 * image (couleur, plis, petites bulles, rayures), puis une passe unique cerne l'ENSEMBLE à l'encre et l'ombre en trois tons.
 * Les quadrilatères vivent : leur bord et leur intérieur bougent dans le nuanceur. */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, F = PC.fou = PC.fou || {};
if (!F.partie) return;
const GENRES = { mousse: 0, volute: 1, etincelle: 2, charbon: 3, goutte: 4, bulle: 5, lueur: 6 };
F.partie('grains', (k) => {
  const { T } = k, MAX = 1100;
  const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const at = (n, w) => { const a = new T.InstancedBufferAttribute(new Float32Array(MAX * w), w); a.setUsage(T.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
  const aP = at('aP', 4), aC = at('aC', 4), aR = at('aR', 4), aG = at('aG', 4);
  const mat = new T.ShaderMaterial({ uniforms: { t: k.FC.U.uT, lum: k.teinteCommune }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aP, aC, aR, aG; varying vec2 u; varying vec4 c, r, g;
void main(){ u = position.xy * 1.28; c = aC; r = aR; g = aG; float s = sin(aG.y), co = cos(aG.y); vec2 p = mat2(co, s, -s, co) * (position.xy * vec2(aP.w, aP.w * aG.z) * 1.28); gl_Position = projectionMatrix * modelViewMatrix * vec4(aP.xyz + vec3(p, 0.), 1.); }`,
    fragmentShader: `uniform float t; uniform vec3 lum; varying vec2 u; varying vec4 c, r, g;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
vec2 cel(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 8., id = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), q = o + vec2(h(i + o), h(i + o + 7.3)) - f; float l = dot(q, q); if (l < d) { d = l; id = h(i + o + 3.1); } } return vec2(sqrt(d), id); }
void main(){
  int k = int(g.x + .5); float gr = g.w, a = atan(u.y, u.x), d = length(u), w = fwidth(d) + .002; vec3 col = c.rgb; float al = c.a;
  if (k == 6) { float q = max(0., 1. - d / 1.25); gl_FragColor = vec4(col * q * q * al, 0.); return; }
  if (k == 2) { float q = 1. - smoothstep(.55, 1.1, d); gl_FragColor = vec4(mix(col, vec3(1.), smoothstep(.6, .1, d)) * q * al, q * al * .55); return; }
  float bord = 1.;
  if (k == 0) bord = 1. + (n(vec2(a * 3. + gr * 9., t * .9 + gr * 4.)) - .5) * .28;
  if (k == 1) bord = .92 + (n(vec2(a * 2.2 + gr * 7., t * 1.6 + gr)) - .5) * .62 + (n(vec2(a * 5. - gr, t * 2.3)) - .5) * .22;
  if (k == 3) bord = 1. + (n(vec2(a * 6. + gr * 9., gr * 4.)) - .5) * .5;
  if (k == 4) bord = 1. - .35 * max(0., u.y);
  float m = 1. - smoothstep(bord - w, bord + w, d); if (m <= 0.) discard;
  float ep = k == 1 ? .10 : .13; float encre = smoothstep(bord - ep - w, bord - ep + w, d);
  vec3 N = vec3(u / bord, sqrt(max(0., 1. - d * d / (bord * bord)))); float nl = dot(N, normalize(vec3(-.45, .65, .6)));
  float ombre = 1. - smoothstep(.12, .20, nl + (n(u * 5. + gr * 30.) - .5) * .18), clair = smoothstep(.80, .86, nl);
  if (k == 0 || k == 3) {
    float band = smoothstep(.32, .42, sin((u.x * .9 + u.y * .5) * 3.1 + gr * 2.) * .5 + .5) ; if (r.a > .5) col = mix(col, r.rgb, step(.62, gr));
    vec2 b = cel(u * (k == 3 ? 3.2 : 2.6) + gr * 40. + vec2(0., -t * .35));
    col *= mix(1., .66, ombre); col = mix(col, col * 1.22 + .10, clair);
    float rond = smoothstep(.06, .0, abs(b.x - (.20 + .22 * b.y))) * step(.35, b.y);
    if (k == 0) { col = mix(col, col * .55, rond * .75); col = mix(col, vec3(1.), smoothstep(.10, .06, length(vec2(b.x - .12, 0.))) * .55); }
    else { col = mix(col, vec3(.02), smoothstep(.34, .26, b.x)); col = mix(col, vec3(.34, .30, .27), rond * .8); }
  } else if (k == 1) {
    float s = n(u * 2.3 + vec2(gr * 20., -t * 1.1)); col *= mix(1.08, .74, smoothstep(.45, .55, s + ombre * .2 - clair * .2));
    float vr = smoothstep(.07, .0, abs(fract(d * 1.6 + s * 1.4 - t * .3) - .5) - .02) * step(.3, d) * step(d, bord - .2); col = mix(col, col * .55, vr * .7);
  } else if (k == 4) { col *= mix(1., .7, ombre); col = mix(col, vec3(1.), smoothstep(.16, .10, length(u - vec2(-.3, .25)))); }
  else { al *= .35 + .65 * smoothstep(.55, .9, d); col = mix(col, vec3(1.), smoothstep(.2, .12, length(u - vec2(-.35, .35)))); encre *= .8; }
  col = mix(col * lum, vec3(.10, .06, .11), encre * (k == 1 ? .75 : .92)); al *= m;
  gl_FragColor = vec4(col * al, al);
}` });
  const mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; k.effets.add(mesh);
  const liste = [], coul = {}, rgb = (c) => coul[c] || (coul[c] = new T.Color().setStyle(c, T.LinearSRGBColorSpace));
  /* ═══ la masse : mousse, nuage d'orage, cendre ═══ */
  const MM = 900, geoM = new T.InstancedBufferGeometry(); geoM.setAttribute('position', geo.getAttribute('position')); geoM.setIndex(geo.getIndex());
  const am = (n) => { const a = new T.InstancedBufferAttribute(new Float32Array(MM * 4), 4); a.setUsage(T.DynamicDrawUsage); geoM.setAttribute(n, a); return a; };
  const bP = am('aP'), bC = am('aC'), bR = am('aR'), bG = am('aG');
  const matM = new T.ShaderMaterial({ uniforms: { t: k.FC.U.uT }, side: T.DoubleSide, vertexShader: mat.vertexShader,
    fragmentShader: `uniform float t; varying vec2 u; varying vec4 c, r, g;
float h(float x){ return fract(sin(x * 91.7) * 43758.5453); }
void main(){
  float gr = g.w, a = atan(u.y, u.x), d = length(u); int k = int(g.x + .5);
  float bord = 1.02 + (abs(sin(a * 3. + gr * 40. + sin(t * 1.3 + gr * 30.) * .5)) - .6) * .17 + sin(a * 2. + t * 2.1 + gr * 17.) * .035;
  if (k == 2) bord = 1. + (abs(sin(a * 4.5 + gr * 40.)) - .6) * .28 + (abs(sin(a * 11. + gr * 9.)) - .5) * .13;
  if (d > bord) discard;
  float q = d / bord, z = sqrt(max(0., 1. - q * q)); gl_FragDepthEXT_ = .9 - z * .28 - gr * .5;
  vec3 N = vec3(u / bord, z); float co = cos(g.y), si = sin(g.y); N.xy = mat2(co, si, -si, co) * N.xy; float nl = dot(N, normalize(vec3(-.45, .7, .55)));
  vec3 col = c.rgb;
  if (r.a > .5) { float x = u.x + .13 * sin(u.y * 3.2 + gr * 9.); if (abs(abs(x) - .40) < .115 || (gr > .72 && abs(x) < .07)) col = r.rgb; }
  vec3 froid = k == 0 ? vec3(.74, .75, .90) : vec3(.66, .64, .74);
  float ombre = 1. - smoothstep(.10, .17, nl), clair = smoothstep(.82, .87, nl);
  col = mix(col, col * froid, ombre); col = mix(col, col + (1. - col) * (k == 0 ? .7 : .22), clair);
  float pli = smoothstep(.80, .86, q) * (1. - smoothstep(-.05, .30, nl)); col = mix(col, col * vec3(.58, .56, .72), pli * (k == 0 ? .6 : .85));
  if (k == 0) { for (int i = 0; i < 3; i++) { float j = float(i); if (h(gr + j * 3.1) < .5) continue; vec2 p = vec2(h(gr * 7. + j), h(gr * 13. + j * 2.7)) * 1.1 - .55; float rr = .07 + .10 * h(gr * 3. + j * 5.3);
      vec2 v = u - p; float l = length(v); col = mix(col, col * vec3(.58, .58, .76), 1. - smoothstep(.025, .05, abs(l - rr)) ); col = mix(col, vec3(1.), 1. - smoothstep(rr * .22, rr * .34, length(v - vec2(-.35, .35) * rr))); } }
  else if (k == 1) { float s = abs(length(u - vec2(.12, -.08)) - .48); float an = atan(u.y + .08, u.x - .12); if (s < .045 && sin(an + gr * 6.) > .1) col *= .66; }
  else { float f = fract(u.y * 1.7 + .35 * sin(u.x * 4. + gr * 12.) + gr * 3.); if (f < .17) col *= .48; else if (f < .34) col = col + (1. - col) * .2;
    if (c.b > c.g && c.r < .4 && f > .17 && f < .215 && h(gr * 17.) > .55 && abs(u.x) < .55) col = vec3(1., .48, .12);
    for (int i = 0; i < 3; i++) { float j = float(i); vec2 p = vec2(h(gr * 5. + j), h(gr * 11. + j * 1.9)) * 1.5 - .75; float l = length(u - p); col = mix(col, i < 3 ? col * .45 : col + (1. - col) * .25, 1. - smoothstep(.07, .11, l)); } }
  gl_FragColor = vec4(col, 1.);
}`.replace('gl_FragDepthEXT_', 'gl_FragDepth') });
  const maille = new T.Mesh(geoM, matM); maille.frustumCulled = false; const sceneM = new T.Scene(); sceneM.add(maille);
  const quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const matC = new T.ShaderMaterial({ uniforms: { m: { value: null }, boite: { value: new T.Vector4(-1, -1, 1, 1) }, e: { value: new T.Vector2() }, gros: { value: new T.Vector2() }, lum: k.teinteCommune }, transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: 'uniform vec4 boite; varying vec2 u; void main(){ vec2 p = mix(boite.xy, boite.zw, position.xy); u = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }',
    fragmentShader: `uniform sampler2D m; uniform vec2 e, gros; uniform vec3 lum; varying vec2 u;
void main(){
  vec4 c = texture2D(m, u), s = vec4(0.); float mn = c.a, mx = c.a;
  #define V(x, y) { vec4 v = texture2D(m, u + vec2(x, y) * e); mn = min(mn, v.a); mx = max(mx, v.a); s += v; }
  V(1., 0.) V(-1., 0.) V(0., 1.) V(0., -1.) V(.71, .71) V(-.71, .71) V(.71, -.71) V(-.71, -.71)
  if (mx < .04) discard;
  vec3 col = c.a > .5 ? c.rgb / c.a : s.rgb / max(s.a, .001);
  float bas = texture2D(m, u + vec2(.3, -1.) * gros).a, haut = texture2D(m, u + vec2(-.3, .8) * gros).a;
  col = mix(col, col * vec3(.77, .77, .92), (1. - bas) * c.a); col = mix(col, col + (1. - col) * .45, (1. - haut) * bas * c.a);
  float bordure = smoothstep(.25, .8, mx - mn);
  col = mix(col * lum, vec3(.10, .06, .11), bordure);
  float al = smoothstep(.04, .6, mx);
  gl_FragColor = vec4(col * al, al);
}` });
  const masse = new T.Mesh(quad, matC); masse.frustumCulled = false; masse.renderOrder = 6; masse.visible = false; k.effets.add(masse);
  mesh.renderOrder = 6.5;
  let champ = null, nM = 0; const tb = new T.Vector2(), pv = new T.Vector3(), noir = new T.Color();
  k.avantDessin.push((gl, camera) => {
    masse.visible = nM > 0; if (!nM) return;
    let x0 = 1, y0 = 1, x1 = -1, y1 = -1; const e1 = camera.projectionMatrix.elements[5];
    for (let i = 0; i < nM; i++) { pv.set(bP.array[i * 4], bP.array[i * 4 + 1], bP.array[i * 4 + 2]); const prof = Math.max(.2, camera.position.z - pv.z), rr = bP.array[i * 4 + 3] * 1.8 * e1 / prof; pv.project(camera); const rx = rr / (camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0]); if (pv.x - rx < x0) x0 = pv.x - rx; if (pv.x + rx > x1) x1 = pv.x + rx; if (pv.y - rr < y0) y0 = pv.y - rr; if (pv.y + rr > y1) y1 = pv.y + rr; }
    gl.getDrawingBufferSize(tb); const f = Math.min(1, 860 / tb.x, .7), l = Math.max(2, Math.round(tb.x * f)), h = Math.max(2, Math.round(tb.y * f));
    if (!champ || champ.width !== l || champ.height !== h) { if (champ) champ.dispose(); champ = new T.WebGLRenderTarget(l, h, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); matC.uniforms.m.value = champ.texture; }
    const px = tb.y / 800 * 2.5; matC.uniforms.e.value.set(px / tb.x, px / tb.y); matC.uniforms.gros.value.set(tb.y / 800 * 17 / tb.x, tb.y / 800 * 17 / tb.y);
    matC.uniforms.boite.value.set(Math.max(-1, x0 - .02), Math.max(-1, y0 - .02), Math.min(1, x1 + .02), Math.min(1, y1 + .02));
    const avant = gl.getRenderTarget(); gl.getClearColor(noir); const a0 = gl.getClearAlpha(); gl.setRenderTarget(champ); gl.setClearColor(0x000000, 0); gl.clear(); gl.render(sceneM, camera); gl.setRenderTarget(avant); gl.setClearColor(noir, a0);
  });
  const SORTES = { nuage: 1, cendre: 2 };
  k.masseNombre = () => nM;
  /* la mousse reste une friandise : jamais brune ni kaki (un mélange terne ressort framboise ou bouton-d'or) */
  const gaies = {}, teinteHSL = {}, gaie = (hex) => { if (gaies[hex]) return gaies[hex]; const c = new T.Color().setStyle(hex, T.LinearSRGBColorSpace); c.getHSL(teinteHSL, T.LinearSRGBColorSpace);
    const terne = teinteHSL.h > .01 && teinteHSL.h < .22 && (teinteHSL.l < .46 || (teinteHSL.s < .62 && teinteHSL.l < .72)) && teinteHSL.s > .12;
    if (terne) c.setHSL(teinteHSL.h < .1 ? .94 : .13, .82, .72, T.LinearSRGBColorSpace);
    return (gaies[hex] = terne ? '#' + c.getHexString(T.LinearSRGBColorSpace) : hex); };
  k.grain = (o) => { if (liste.length >= MAX) return null; const g = Object.assign({ genre: 'volute', x: 0, y: 0, z: 0, r: .03, vx: 0, vy: 0, vz: 0, gy: 0, t: 0, vie: 1.2, a: 1, rot: 0, tour: 0, ech: 1, gonfle: 0, graine: k.hasard(), couleur: '#ffffff' }, o); if (g.genre === 'mousse') { g.couleur = gaie(g.couleur); if (g.raie) g.raie = gaie(g.raie); } liste.push(g); return g; };
  k.grains = liste;
  k.avance((dt) => {
    let n = 0, m = 0, d = 0;
    for (let i = 0; i < liste.length; i++) { const g = liste[i]; g.t += dt;
      if (g.t >= g.vie || g.mort) { if (g.fin) g.fin(g); continue; }
      if (g.maj) g.maj(g, dt); else { g.vy += g.gy * dt; if (g.frein) { const f = Math.exp(-g.frein * dt); g.vx *= f; g.vy *= f; } g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.sol != null && g.y < g.sol && g.vy < 0) { if (g.pose) g.pose(g); g.y = g.sol; g.vy = 0; g.vx *= .2; g.gy = 0; } }
      g.rot += g.tour * dt; if (g.file) { const v = Math.hypot(g.vx, g.vy); g.rot = Math.atan2(g.vy, g.vx) - Math.PI / 2; g.ech = 1 + Math.min(3.2, v * 2.6); } liste[n++] = g; }
    liste.length = n;
    for (let i = 0; i < n; i++) { const g = liste[i], f = g.t / g.vie, s = Math.max(0, g.r * Math.min(1, .3 + g.t * 7) * (1 + f * g.gonfle) * (f > .8 ? (1 - f) / .2 : 1)), c = rgb(g.couleur);
      const enMasse = g.genre === 'mousse' || g.masse;
      let P, C, R_, Q, j;
      if (enMasse) { if (m >= MM) continue; j = m++ * 4; P = bP.array; C = bC.array; R_ = bR.array; Q = bG.array; } else { j = d++ * 4; P = aP.array; C = aC.array; R_ = aR.array; Q = aG.array; }
      P[j] = g.x; P[j + 1] = g.y; P[j + 2] = g.z; P[j + 3] = s;
      C[j] = c.r; C[j + 1] = c.g; C[j + 2] = c.b; C[j + 3] = g.a * (g.genre === 'volute' && f > .55 ? 1 - (f - .55) / .45 * .8 : 1);
      if (g.raie) { const q = rgb(g.raie); R_[j] = q.r; R_[j + 1] = q.g; R_[j + 2] = q.b; R_[j + 3] = 1; } else R_[j + 3] = 0;
      Q[j] = enMasse ? (SORTES[g.masse] || 0) : GENRES[g.genre]; Q[j + 1] = g.rot; Q[j + 2] = g.ech; Q[j + 3] = g.graine; }
    nM = m; geoM.instanceCount = m; geo.instanceCount = d; for (const a of [aP, aC, aR, aG, bP, bC, bR, bG]) { a.needsUpdate = true; }
  });
  /* les anciennes bouffées passent par là : plus de boules nues */
  k.bouffee = (o) => k.grain(Object.assign({}, o, { genre: o.etire ? 'goutte' : 'volute', ech: o.etire || 1, gy: o.g || 0, gonfle: o.gonfle == null ? 1 : o.gonfle, tour: (k.hasard() - .5) * 1.4, vie: o.vie || 1.2 }));
  k.bulle = (o) => k.grain(Object.assign({}, o, { genre: 'bulle', vx: 0 }));
  return { liste };
});
})(typeof window !== 'undefined' ? window : globalThis);

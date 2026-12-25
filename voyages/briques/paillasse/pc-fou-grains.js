/* Paillasse & Compagnie · pc-fou-grains.js : tout ce qui gicle, mousse, fume, étincelle, en UN appel de dessin.
 *   g = k.grain({ genre: 'mousse'|'volute'|'etincelle'|'charbon'|'goutte'|'bulle'|'lueur', x, y, z, r, couleur, raie, vie, vx, vy, vz, gy, tour, fin, maj })
 *   mousse : boule peinte à petites bulles, rayée, cernée d'encre · volute : bord qui se tord · charbon : poreux · lueur : halo additif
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
  k.grain = (o) => { if (liste.length >= MAX) return null; const g = Object.assign({ genre: 'volute', x: 0, y: 0, z: 0, r: .03, vx: 0, vy: 0, vz: 0, gy: 0, t: 0, vie: 1.2, a: 1, rot: 0, tour: 0, ech: 1, gonfle: 0, graine: k.hasard(), couleur: '#ffffff' }, o); liste.push(g); return g; };
  k.grains = liste;
  k.avance((dt) => {
    let n = 0;
    for (let i = 0; i < liste.length; i++) { const g = liste[i]; g.t += dt;
      if (g.t >= g.vie || g.mort) { if (g.fin) g.fin(g); continue; }
      if (g.maj) g.maj(g, dt); else { g.vy += g.gy * dt; if (g.frein) { const f = Math.exp(-g.frein * dt); g.vx *= f; g.vy *= f; } g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.sol != null && g.y < g.sol && g.vy < 0) { if (g.pose) g.pose(g); g.y = g.sol; g.vy = 0; g.vx *= .2; g.gy = 0; } }
      g.rot += g.tour * dt; liste[n++] = g; }
    liste.length = n;
    for (let i = 0; i < n; i++) { const g = liste[i], f = g.t / g.vie, s = g.r * Math.min(1, .3 + g.t * 7) * (1 + f * g.gonfle) * (f > .8 ? (1 - f) / .2 : 1), c = rgb(g.couleur);
      aP.array[i * 4] = g.x; aP.array[i * 4 + 1] = g.y; aP.array[i * 4 + 2] = g.z; aP.array[i * 4 + 3] = Math.max(0, s);
      aC.array[i * 4] = c.r; aC.array[i * 4 + 1] = c.g; aC.array[i * 4 + 2] = c.b; aC.array[i * 4 + 3] = g.a * (g.genre === 'volute' && f > .55 ? 1 - (f - .55) / .45 * .8 : 1);
      if (g.raie) { const q = rgb(g.raie); aR.array[i * 4] = q.r; aR.array[i * 4 + 1] = q.g; aR.array[i * 4 + 2] = q.b; aR.array[i * 4 + 3] = 1; } else aR.array[i * 4 + 3] = 0;
      aG.array[i * 4] = GENRES[g.genre]; aG.array[i * 4 + 1] = g.rot; aG.array[i * 4 + 2] = g.ech; aG.array[i * 4 + 3] = g.graine; }
    geo.instanceCount = n; for (const a of [aP, aC, aR, aG]) { a.needsUpdate = true; }
  });
  /* les anciennes bouffées passent par là : plus de boules nues */
  k.bouffee = (o) => k.grain(Object.assign({}, o, { genre: o.etire ? 'goutte' : 'volute', ech: o.etire || 1, gy: o.g || 0, gonfle: o.gonfle == null ? 1 : o.gonfle, tour: (k.hasard() - .5) * 1.4, vie: o.vie || 1.2 }));
  k.bulle = (o) => k.grain(Object.assign({}, o, { genre: 'bulle', vx: 0 }));
  return { liste };
});
})(typeof window !== 'undefined' ? window : globalThis);

/* Fracas · la scène : ombre portée → image opaque encrée (4 échantillons) → champ de matières (eau, feu, fumée, vapeur) → tirage à l'écran
   (traits intérieurs, feu, chaleur qui tremble) → flaques, verres, arcs, onomatopées → eau et fumée par-dessus → papier → agrandissement net (l’image est calculée à la définition que la tablette tient).
   FC.scene(canvas, { qualite: 0..2, garder }) → s. Aucune réaction n'est décidée ici : on montre l'état du monde. */
(function (R) {
'use strict';
const FC = R.FC = R.FC || {}, T = R.THREE; if (!T) return;
const U = FC.U, GL = FC.GLSL, clamp = (x, a, b) => x < a ? a : x > b ? b : x, vers = (a, b, v, dt) => a + (b - a) * (1 - Math.exp(-v * dt));

/* ce que voient les transparents : l'image opaque, sa profondeur et le champ */
const UE = FC.UE = { uImg: { value: null }, uProf: { value: null }, uCh: { value: null }, uCh2: { value: null }, uZ: { value: new T.Vector2(0.1, 60) }, uVP: { value: new T.Matrix4() }, uFl: { value: null }, uFl2: { value: null }, uFlZ: { value: new T.Vector4(-7, -4, 14, 9) }, uVoile: { value: 0 }, uNuit: { value: 0 }, uAvant: { value: 0 }, uTraits: { value: 1 }, uFeuN: { value: new T.Vector3(0.5, 0.5, 0) }, uDeux: { value: 0 } };
GL.ecran = `
uniform sampler2D uImg, uProf, uCh, uCh2; uniform vec2 uZ; uniform float uAvant, uTraits; uniform mat4 uVP;
float zLin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uZ.x * uZ.y / (uZ.y + uZ.x - z * (uZ.y - uZ.x)); }
float prof(vec2 u){ return zLin(texture2D(uProf, u).r); }
vec3 encree(vec2 u){
  vec2 w = (texture2D(uBruit, u * 3.1).rg - 0.5) * 0.3; vec2 t = (0.58 * uPx) / uRes; u += w / uRes; vec4 c = texture2D(uImg, u);
  float e = max(abs(texture2D(uImg, u + vec2(t.x, 0.0)).a - texture2D(uImg, u - vec2(t.x, 0.0)).a), abs(texture2D(uImg, u + vec2(0.0, t.y)).a - texture2D(uImg, u - vec2(0.0, t.y)).a));
  float k = smoothstep(0.018, 0.06, e) * (0.34 + 0.62 * texture2D(uBruit, u * 5.3 + 0.4).b) * uTraits; return mix(c.rgb, uEncre + c.rgb * 0.12, min(1.0, k));
}
vec4 feuBD(float g, vec2 u){
  if (g < 0.10) return vec4(0.0); g = 1.42 * (1.0 - exp(-g * 0.80)); g += (texture2D(uBruit, u * vec2(6.0, 3.0) - vec2(0.0, uT * 0.5)).r - 0.5) * 0.10; float f = max(fwidth(g), 0.004) * 0.9;
  vec3 c = vec3(0.42, 0.05, 0.03); c = mix(c, vec3(0.93, 0.22, 0.03), smoothstep(0.31 - f, 0.31 + f, g)); c = mix(c, vec3(1.0, 0.50, 0.04), smoothstep(0.50 - f, 0.50 + f, g));
  c = mix(c, vec3(1.0, 0.76, 0.10), smoothstep(0.74 - f, 0.74 + f, g)); c = mix(c, vec3(1.0, 0.95, 0.56), smoothstep(1.02 - f, 1.02 + f, g)); return vec4(c, smoothstep(0.24 - f, 0.24 + f, g));
}
vec3 fond(vec2 u){ vec3 c = encree(u); vec4 f = feuBD(texture2D(uCh, u).g, u); return mix(c, f.rgb, f.a); }
`;
const VQ = 'varying vec2 vU; void main(){ vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const F_TIRAGE = `varying vec2 vU; ${GL.commun} ${GL.ecran} uniform float uNuit; uniform vec3 uFeuN;
void main(){
  vec2 u = vU; float bas = texture2D(uCh, u - vec2(0.0, 0.07)).g; u.x += sin(u.y * 260.0 - uT * 11.0 + u.x * 40.0) * 0.0016 * smoothstep(0.1, 0.8, bas);
  bool pup = uAvant > 0.0 && prof(vU) < uAvant; vec3 c = pup ? encree(vU) : fond(u); gl_FragDepth = texture2D(uProf, vU).r;
  if (uNuit > 0.01 && !pup) { float gr = texture2D(uTrame, gl_FragCoord.xy / (512.0 * uPx) * 1.5).g - 0.5, d = length((vU - uFeuN.xy) * vec2(uRes.x / uRes.y, 1.0)), k = uFeuN.z * (0.55 * smoothstep(0.62, 0.50, d + gr * 0.12) + 0.45 * smoothstep(0.34, 0.24, d + gr * 0.10)), fe = feuBD(texture2D(uCh, u).g, u).a; vec3 ch = c * vec3(1.05, 0.82, 0.62); c = mix(c, mix(c * vec3(0.13, 0.16, 0.36) + vec3(0.012, 0.014, 0.05), ch, k), uNuit * (1.0 - fe)); }
  vec2 q = (vU - 0.5) * vec2(1.0, 0.9); float v = dot(q, q); float g = texture2D(uTrame, gl_FragCoord.xy / (512.0 * uPx) * 1.5).g; c = mix(c, uEncre, smoothstep(0.30, 0.62, v + (0.5 - g) * 0.10) * 0.55);
  gl_FragColor = vec4(c, 1.0);
}`;
/* eau en l'air et fumées, par-dessus */
const F_DESSUS = `varying vec2 vU; ${GL.commun} ${GL.ecran}
uniform float uDeux;
vec4 nappeBD(float v, vec2 gr, vec3 fonce, vec3 clair, vec3 eclat){ float f = max(fwidth(v), 0.01), l = dot(normalize(vec3(-gr * 1.4, 0.35)), normalize(vec3(-0.45, 0.70, 0.55))), n = texture2D(uBruit, vU * 9.0).r - 0.5; vec3 c = mix(fonce, clair, smoothstep(0.05, 0.12, l + n * 0.2)); c = mix(c, eclat, smoothstep(0.80, 0.86, l + n * 0.25)); c = mix(uEncre, c, smoothstep(0.34, 0.37 + f + 0.04, v)); return vec4(c, smoothstep(0.34 - f, 0.34 + f, v)); }
void main(){
  if (uAvant > 0.0 && prof(vU) < uAvant) discard; /* rien ne passe devant le pupitre */
  vec4 h = texture2D(uCh, vU), h2 = uDeux > 0.5 ? texture2D(uCh2, vU) : vec4(0.0); float eau = h.r, fu = h.b; if (eau < 0.05 && fu < 0.05 && max(max(h2.r, h2.g), h2.b) < 0.05) discard;
  vec2 t = 1.6 / vec2(textureSize(uCh, 0)); vec4 hx = texture2D(uCh, vU + vec2(t.x, 0.0)) - texture2D(uCh, vU - vec2(t.x, 0.0)), hy = texture2D(uCh, vU + vec2(0.0, t.y)) - texture2D(uCh, vU - vec2(0.0, t.y));
  vec4 r = vec4(0.0);
  if (fu > 0.05) { float g = fu, f = max(fwidth(g), 0.01); float a = smoothstep(0.30 - f, 0.30 + f, g); vec2 gr = vec2(hx.b, hy.b) * 1.6; float lu = dot(normalize(vec3(-gr, 0.35)), normalize(vec3(-0.5, 0.75, 0.45)));
    float cl = clamp(h.a / max(fu, 0.01), 0.0, 1.0); vec3 sombre = mix(vec3(0.60, 0.55, 0.62), vec3(0.76, 0.86, 0.96), cl), claire = mix(vec3(0.74, 0.69, 0.74), vec3(1.0, 1.0, 0.99), cl); float pt = texture2D(uTrame, gl_FragCoord.xy / (512.0 * uPx) * 3.2).b;
    vec3 c = mix(sombre, claire, smoothstep(0.05, 0.12, lu + 0.02)); c = mix(c, mix(claire, vec3(1.0), 0.4), smoothstep(0.72, 0.78, lu)); c = mix(c, sombre * 0.55, (1.0 - smoothstep(0.30, 0.40, pt + max(lu + 0.55, 0.0) * 1.2)) * 0.12);
    float feu = texture2D(uCh, vU - vec2(0.0, 0.05)).g; c = mix(c, vec3(1.0, 0.52, 0.16), smoothstep(0.2, 1.0, feu) * 0.6 * smoothstep(0.4, -0.3, lu)); c = mix(sombre * 0.40, c, smoothstep(0.30, 0.30 + f + 0.045, g)); float op = mix(0.55, 0.80, cl) * smoothstep(0.24, 0.60, g + 0.10); r = vec4(c, a * op); }
  if (eau > 0.05) { float f = max(fwidth(eau), 0.01); float a = smoothstep(0.34 - f, 0.34 + f, eau); vec2 gr = vec2(hx.r, hy.r); float ep = clamp((eau - 0.34) * 0.9, 0.0, 1.0); vec3 N = normalize(vec3(-gr * 1.4, 0.30 + ep * 0.5));
    vec3 c = fond(vU - N.xy * 0.030 * (0.4 + ep)); c = mix(c * vec3(0.78, 1.02, 1.08), vec3(0.24, 0.82, 0.90), 0.42 + 0.18 * ep); float n = texture2D(uBruit, vU * vec2(9.0, 7.0) + vec2(0.0, uT * 0.9)).r; float l = dot(N, normalize(vec3(-0.45, 0.70, 0.55)));
    c = mix(c, vec3(0.05, 0.42, 0.56), smoothstep(-0.12, -0.26, l + (n - 0.5) * 0.3) * 0.7); c = mix(c, vec3(0.80, 0.97, 1.0), smoothstep(0.55, 0.61, l + (n - 0.5) * 0.5) * 0.8); c = mix(c, vec3(1.0), smoothstep(0.80, 0.84, l + (n - 0.5) * 0.35)); c = mix(vec3(0.02, 0.10, 0.18), c, smoothstep(0.34, 0.36 + f + 0.05, eau)); r = mix(r, vec4(c, 1.0), a); }
  if (uDeux > 0.5) { vec4 gx = texture2D(uCh2, vU + vec2(t.x, 0.0)) - texture2D(uCh2, vU - vec2(t.x, 0.0)), gy = texture2D(uCh2, vU + vec2(0.0, t.y)) - texture2D(uCh2, vU - vec2(0.0, t.y)); vec4 n;
    n = nappeBD(h2.r, vec2(gx.r, gy.r), vec3(0.10, 0.07, 0.10), vec3(0.30, 0.22, 0.20), vec3(1.0, 0.86, 0.60)); r = mix(r, vec4(n.rgb, 1.0), n.a); n = nappeBD(h2.g, vec2(gx.g, gy.g), vec3(0.36, 0.66, 0.08), vec3(0.62, 0.90, 0.16), vec3(0.97, 1.0, 0.80)); r = mix(r, vec4(n.rgb, 1.0), n.a); n = nappeBD(h2.b, vec2(gx.b, gy.b), vec3(0.66, 0.78, 0.92), vec3(0.97, 0.99, 1.0), vec3(1.0)); r = mix(r, vec4(n.rgb, 1.0), n.a * 0.96); }
  if (r.a < 0.01) discard; gl_FragColor = r;
}`;
/* flaques : un plan au ras du sol qui lit la carte des flaques (R eau, G huile, B suie, A colle/mousse) et marche dans l'image pour se refléter */
const F_FLAQUE = `varying vec3 vP; ${GL.commun} ${GL.ecran} uniform sampler2D uFl, uFl2; uniform vec4 uFlZ;
void main(){
  vec2 m = (vP.xz - uFlZ.xy) / uFlZ.zw; vec4 q = texture2D(uFl, m); float nn = texture2D(uBruit, vP.xz * 0.42).r, n2 = texture2D(uBruit, vP.xz * 1.7 + 0.3).g; q += vec4((nn - 0.5) * 0.34 + (n2 - 0.5) * 0.05 + 0.05) * smoothstep(0.02, 0.10, q);
  vec4 q2 = texture2D(uFl2, m); float uGelF = smoothstep(0.25, 0.6, q2.r); float eau = max(q.r, q2.g + (q2.g > 0.02 ? (nn - 0.5) * 0.5 : 0.0)), hui = q.g, sui = q.b, col = q.a; if (max(max(eau, hui), max(sui, col)) < 0.12) discard;
  vec2 u = gl_FragCoord.xy / uRes; vec3 V = normalize(vP - uCam); vec3 c = encree(u); float a = 0.0; float h = hachures(vP.xz * vec2(1.0, 0.5)).x;
  float fs = smoothstep(0.30, 0.55, sui); if (fs > 0.0) { c = mix(c, uEncre, fs * (0.55 + 0.35 * step(h, sui * 0.7))); a = max(a, fs); }
  if (max(eau, hui) > 0.20) { bool gras = hui > eau; float e = max(eau, hui), f = max(fwidth(e), 0.008); vec2 g = vec2(texture2D(uFl, m + vec2(0.006, 0.0)).r - texture2D(uFl, m - vec2(0.006, 0.0)).r, texture2D(uFl, m + vec2(0.0, 0.009)).r - texture2D(uFl, m - vec2(0.0, 0.009)).r);
    float o1 = texture2D(uBruit, vP.xz * 0.9 + vec2(uT * 0.05, uT * 0.03)).r, o2 = texture2D(uBruit, vP.xz * 1.1 - vec2(uT * 0.04, 0.0)).g; vec3 N = normalize(vec3((o1 - 0.5) * 0.12 * (1.0 - uGelF) - g.x * 0.3, 1.0, (o2 - 0.5) * 0.16 * (1.0 - uGelF) - g.y * 0.3)); vec3 r = reflect(V, N);
    /* reflet : marche dans la profondeur */
    vec3 refl = vec3(0.45, 0.62, 0.72); float pas = 0.10, t = 0.06; for (int i = 0; i < 18; i++) { vec3 p = vP + r * t; vec4 s = uVP * vec4(p, 1.0); vec2 w = s.xy / s.w * 0.5 + 0.5; if (w.x < 0.0 || w.x > 1.0 || w.y > 1.0) break; float z = prof(w); refl = fond(w); if (s.w > z + 0.02 && s.w < z + 1.2) break; pas *= 1.22; t += pas; }
    float fr = 0.32 + 0.45 * pow(1.0 - max(dot(-V, N), 0.0), 3.0); vec3 dess = encree(u + N.xz * 0.02) * (gras ? vec3(0.20, 0.17, 0.20) : vec3(0.55, 0.92, 0.98)); vec3 w = mix(dess, refl, fr);
    if (!gras) { w = mix(w, vec3(0.16, 0.76, 0.84), 0.52); float cs = abs(o1 - o2); w = mix(w, vec3(0.70, 0.96, 1.0), smoothstep(0.035, 0.012, cs) * 0.42 * (1.0 - uGelF)); } else { float ph = nn * 0.55 + o1 * 0.10 + vP.x * 0.16 + vP.z * 0.05; vec3 ir = 0.5 + 0.5 * cos(6.28 * (ph + vec3(0.0, 0.33, 0.67))); w = vec3(0.075, 0.055, 0.105); w = mix(w, ir * vec3(0.72, 0.60, 0.90), 0.30 * smoothstep(0.10, 0.0, abs(fract(ph * 2.0) - 0.5) - 0.02)); float bd = abs(fract(vP.x * 0.55 + vP.z * 0.22 + o1 * 0.10) - 0.5); w = mix(w, vec3(0.62, 0.60, 0.80), smoothstep(0.030, 0.018, bd) * 0.55); w = mix(w, vec3(0.62, 0.60, 0.80), smoothstep(0.012, 0.006, abs(bd - 0.055)) * 0.45); }
    if (uGelF > 0.01) { float cr = texture2D(uBruit, vP.xz * 0.8).b; vec3 glc = mix(vec3(0.66, 0.88, 0.98), vec3(0.95, 1.0, 1.0), smoothstep(0.4, 0.62, cr)); glc = mix(glc, vec3(0.25, 0.50, 0.72), smoothstep(0.022, 0.0, abs(fract(cr * 5.0) - 0.5) * 0.4) * 0.8); w = mix(w, mix(glc, refl, 0.28), uGelF * 0.85); }
    if (q2.b > 0.02) { float z = floor(uT * 5.0); float ar = abs(texture2D(uBruit, vP.xz * 0.55 + vec2(z * 0.37, z * 0.61)).b - 0.5); w = mix(w, vec3(0.20, 0.50, 1.0), 0.35 * q2.b); w = mix(w, vec3(0.92, 0.99, 1.0), smoothstep(0.035, 0.010, ar) * q2.b); }
    float l1 = smoothstep(0.33 - f, 0.33 + f, e); w = mix(w, vec3(0.93, 1.0, 1.0), smoothstep(0.40 + f, 0.40, e) * step(0.5, n2 + 0.12) * (gras ? 0.35 : 0.9)); w = mix(uEncre, w, smoothstep(0.33, 0.345 + f, e)); c = mix(c, w, l1); a = max(a, l1); }
  if (col > 0.2) { float f = max(fwidth(col), 0.008), k = smoothstep(0.32 - f, 0.32 + f, col); vec3 w = mix(vec3(0.42, 0.74, 0.10), vec3(0.78, 0.97, 0.30), smoothstep(0.55, 0.7, col + (h - 0.5) * 0.3)); w = mix(uEncre, w, smoothstep(0.34, 0.36 + f, col)); c = mix(c, w, k); a = max(a, k); }
  if (a < 0.01) discard; gl_FragColor = vec4(c, a);
}`;

/* */
FC.scene = function (canvas, o) {
  o = o || {}; const rendu = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.garder });
  rendu.outputColorSpace = T.LinearSRGBColorSpace; rendu.autoClear = false; rendu.info.autoReset = false; if (!o.debug) rendu.debug.checkShaderErrors = !!o.garder; FC.preparerEncre();
  const gl = rendu.getContext(); const flottant = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
  const s = { rendu, scene3D: new T.Scene(), voiles: new T.Scene(), camera3D: new T.PerspectiveCamera(27, 1.6, 0.4, 60), qualite: o.qualite == null ? 1 : o.qualite, temps: 0 };
  const AL = FC.allege || {}; /* allègements propres à Fracas (fc-allege.js) */
  const camQ0 = new T.Camera(), sc = s.scene3D, vo = s.voiles, cam = s.camera3D; for (const c of [sc, vo]) c.matrixWorldAutoUpdate = true;
  const lissage = FC.lissage(rendu, camQ0), remontee = FC.remontee(rendu, camQ0); s.lissage = true; s.essai = {}; /* réglages forcés par la page de mesure */ let L = 1280, H = 800, dpr = 1, W = 0, h2 = 0, M = null, champ = null, champ2 = null; const marge = { haut: 0, bas: 0, gauche: 0, droite: 0 };
  /* ombre */
  const oc = new T.OrthographicCamera(-7.5, 7.5, 6.5, -5.5, 1, 34); let RO = null; const no = s.qualite > 0 ? 1536 : 1024;
  RO = new T.WebGLRenderTarget(no, no, { depthBuffer: true, magFilter: T.NearestFilter, minFilter: T.NearestFilter }); RO.depthTexture = new T.DepthTexture(no, no, T.UnsignedIntType); RO.depthTexture.format = T.DepthFormat; U.uOmb.value = RO.depthTexture; U.uOmbOn.value = 1;
  /* carte des flaques : deux textures remplies par fc-rendu-monde.js ; vides au départ */
  if (!UE.uFl.value) { const vide = () => { const t = new T.DataTexture(new Uint16Array(16), 2, 2, T.RGBAFormat, T.HalfFloatType); t.needsUpdate = true; return t; }; UE.uFl.value = vide(); UE.uFl2.value = vide(); }
  const quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const camQ = new T.Camera();
  const unif = (p) => FC.uniformes(Object.assign({}, UE, p));
  const plein = (f, op) => { const m = new T.ShaderMaterial(Object.assign({ uniforms: unif(), vertexShader: VQ, fragmentShader: f, depthTest: false, depthWrite: false }, op)); m.toneMapped = false; const x = new T.Mesh(quad, m), z = new T.Scene(); x.frustumCulled = false; z.add(x); return z; };
  const tirage = plein(F_TIRAGE, { depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth }), dessus = plein(F_DESSUS, { transparent: true });
  FC.unifEcran = s.unif = unif;
  const flaque = new T.Mesh(new T.PlaneGeometry(14, 9).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: unif({}), vertexShader: 'varying vec3 vP; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: F_FLAQUE, transparent: true, depthWrite: false })); flaque.position.set(0, 0.012, 0.5); flaque.renderOrder = -5; vo.add(flaque); s.flaque = flaque;

  let palier = 0; const vPup = new T.Vector3();
  s.taille = function (l, h, d) { L = l || canvas.clientWidth || 1280; H = h || canvas.clientHeight || 800; dpr = d || Math.min(R.devicePixelRatio || 1, [1.25, 2, 2][s.qualite]); const pmax = [1.0e6, o.points || 2.1e6, 3.2e6][s.qualite], a = L * H * dpr * dpr; if (a > pmax) dpr *= Math.sqrt(pmax / a); W = Math.round(L * dpr); h2 = Math.round(H * dpr); s._neuf = true; };
  /* Selon ce que la tablette tient (palier 0 à 4), le calcul se fait plus petit que la toile (et Fracas, au palier 0, monte la toile à l'écran), puis
     l'image est agrandie aux bords nets (FC.remontee). Aucune remontée en pleine définition « au repos » : c'est elle qui coûtait la cadence. */
  const KP = AL.kp || [1, 0.87, 0.76, 0.68, 0.60]; let W0 = 0, H0 = 0, change = false;
  function tailler() {
    const pa = Math.min(palier || 0, AL.plancher != null && !(s.niveau && s.niveau.mode === 'armageddon') ? AL.plancher : 4), es = s.essai; s._neuf = change = false; U.uLeger.value = pa > 2 ? 1 : 0;
    /* Fracas : au palier du haut, la toile est celle de l'écran (l'agrandissement par le navigateur brouillait les traits) */
    const d = AL.pointsPlein && pa === 0 ? Math.min(Math.min(R.devicePixelRatio || 1, 2), Math.sqrt(AL.pointsPlein / (L * H))) : dpr; W0 = Math.round(L * d); H0 = Math.round(H * d); const kp = es.k || KP[pa];
    W = Math.round(W0 * kp); h2 = Math.round(H0 * kp); if (canvas.width !== W0 || canvas.height !== H0) { rendu.setPixelRatio(1); rendu.setSize(W0, H0, false); } if (M) { M.dispose(); champ.dispose(); champ2.dispose(); }
    M = new T.WebGLRenderTarget(W, h2, { samples: FC.diag.points ? 0 : es.ech != null ? es.ech : AL.bords != null && pa > AL.bords ? 0 : s.qualite > 0 && pa < 3 ? 4 : 2, depthBuffer: true, type: T.UnsignedByteType, generateMipmaps: false, minFilter: T.LinearFilter }); M.depthTexture = new T.DepthTexture(W, h2, T.UnsignedIntType); M.depthTexture.format = T.DepthFormat; UE.uImg.value = M.texture; UE.uProf.value = M.depthTexture;
    const f = () => new T.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(h2 / 2), { depthBuffer: false, type: flottant ? T.HalfFloatType : T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); champ = f(); champ2 = f(); UE.uCh.value = champ.texture; UE.uCh2.value = champ2.texture;
    if (W === W0) remontee.jeter();
    U.uRes.value.set(W, h2); U.uPx.value = Math.max(0.5, W / L * Math.min(1.25, Math.max(0.5, Math.min(L / 1280, H / 700)))); U.uFin.value = M.samples || AL.bords == null ? 0 : s.essai.fin != null ? s.essai.fin : Math.min(0.8, U.uPx.value * 0.9); s.pixels = [W, h2]; s.toile = [W0, H0];
  }
  s.marge = function (m) { Object.assign(marge, m || {}); };

  /* ── caméra : le niveau tient dans la zone libre ; plans doux, secousses ── */
  const vue = { x: 0, y: 1.75, z: 0, l: 9.4, h: 5.0, lacet: 0, tangage: 0.085, zoom: 1 }, but = Object.assign({}, vue), regard = new T.Vector3(); let secousse = 0, coupe = true, derive = 0;
  s.vue = vue; s.camera = function (p) { if (p) { Object.assign(but, p); if (p.coupe) coupe = true; } return vue; };
  s.secouer = (f) => { secousse = Math.min(1, Math.max(secousse, f)); };
  function placer(dt) {
    for (const k in but) if (typeof but[k] === 'number') vue[k] = coupe ? but[k] : vers(vue[k], but[k], 3.2, dt); coupe = false; derive += dt; secousse *= Math.exp(-5.5 * dt); if (secousse < 0.002) secousse = 0;
    const lu = Math.max(80, L - marge.gauche - marge.droite), hu = Math.max(80, H - marge.haut - marge.bas); cam.aspect = L / H; const tv = Math.tan(cam.fov * Math.PI / 360);
    // hauteur monde visible sur tout l'écran pour que l × h tienne dans la zone libre
    const hm = Math.max(vue.h * H / hu, vue.l * (L / lu) / cam.aspect) / vue.zoom, d = hm / 2 / tv, dv = AL.derive != null ? AL.derive : 1 /* Fracas : caméra posée, les traits fins scintillaient à chaque dérive d'un tiers de point */, la = vue.lacet + Math.sin(derive * 0.21) * 0.006 * dv, ta = vue.tangage + Math.sin(derive * 0.17 + 1) * 0.003 * dv;
    regard.set(vue.x, vue.y, vue.z); cam.position.set(vue.x + Math.sin(la) * Math.cos(ta) * d, vue.y + Math.sin(ta) * d, vue.z + Math.cos(la) * Math.cos(ta) * d);
    if (secousse) { const k = secousse * 0.10, t = derive * 60; cam.position.x += Math.sin(t * 1.9) * k; cam.position.y += Math.sin(t * 2.3 + 1) * k; regard.y += Math.sin(t * 2.1) * k * 0.6; }
    cam.up.set(0, 1, 0); cam.lookAt(regard); { const ab = Math.atan((1 + (marge.bas - marge.haut) / H) * tv), an = Math.max(0.06, ta + ab); cam.near = Math.max(0.3, Math.min(d - 11, (cam.position.y + 0.2) / Math.sin(an) * Math.cos(ab) * 0.93)); } /* le sol reste entier jusqu'au bord bas de l'image */ cam.far = d + 16; cam.updateProjectionMatrix();
    // décalage de l'axe : le centre du niveau va au centre de la zone libre
    const dx = (marge.gauche - marge.droite) / L, dy = (marge.bas - marge.haut) / H; cam.projectionMatrix.elements[8] = -dx; cam.projectionMatrix.elements[9] = -dy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
    U.uCam.value.copy(cam.position); UE.uZ.value.set(cam.near, cam.far); UE.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); s.distance = d;
  }
  /* vue de référence (cadrage du niveau, sans zoom ni secousse) : le décor peint est projeté depuis elle */
  const ref = new T.PerspectiveCamera(), base = Object.assign({}, vue), rg = new T.Vector3(); s.vueRef = { value: new T.Matrix4() }; s.vueBase = base; s.refInv = new T.Matrix4();
  function placerRef() { const lu = Math.max(80, L - marge.gauche - marge.droite), hu = Math.max(80, H - marge.haut - marge.bas), tv = Math.tan(cam.fov * Math.PI / 360), as = L / H, hm = Math.max(base.h * H / hu, base.l * (L / lu) / as), d = hm / 2 / tv; ref.fov = cam.fov; ref.aspect = as; ref.near = 0.5; ref.far = 80; rg.set(base.x, base.y, base.z); ref.position.set(base.x + Math.sin(base.lacet) * Math.cos(base.tangage) * d, base.y + Math.sin(base.tangage) * d, base.z + Math.cos(base.lacet) * Math.cos(base.tangage) * d); ref.lookAt(rg); ref.updateProjectionMatrix(); ref.projectionMatrix.elements[8] = -(marge.gauche - marge.droite) / L; ref.projectionMatrix.elements[9] = -(marge.bas - marge.haut) / H; ref.updateMatrixWorld(true); s.vueRef.value.multiplyMatrices(ref.projectionMatrix, ref.matrixWorldInverse); s.aspect = as; s.refInv.copy(s.vueRef.value).invert(); }
  /* abscisses des bords gauche et droit de la vue de référence, à la profondeur z */
  const bo = [0, 0], w0 = new T.Vector3(); s.bords = (z, libre) => { for (const i of [0, 1]) { w0.set(i ? (libre ? 1 - 2 * marge.droite / L : 1) : (libre ? -1 + 2 * marge.gauche / L : -1), 0, 0.5).applyMatrix4(s.refInv).sub(ref.position); bo[i] = ref.position.x + w0.x * (z - ref.position.z) / w0.z; } return bo; };
  s.ecran = function (x, y, z) { const v = new T.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * L, y: (1 - v.y) / 2 * H, devant: v.z < 1 }; };
  s.rayon = function (px, py) { const v = new T.Vector3(px / L * 2 - 1, 1 - py / H * 2, 0.5).unproject(cam); return { o: cam.position.clone(), d: v.sub(cam.position).normalize() }; };

  /* ── lueurs : les quatre plus fortes éclairent ── */
  const lueurs = new Map(); s.lueurDe = (id) => lueurs.get(id); s.lueur = function (id, l) { if (!l) lueurs.delete(id); else lueurs.set(id, l); }; const cc = new T.Color();
  /* quatre places. Une lueur garde la sienne tant qu'aucune autre n'est nettement plus forte (sinon deux flammes voisines se la disputent à chaque image), le relais se fait en fondu ; et aucune ne retombe plus vite que de moitié en un tiers de seconde : ce qu'elle éclaire ne peut pas clignoter */
  const places = [0, 1, 2, 3].map(() => ({ id: null, k: 0, f: 0, e: null })); let eveil = 3;
  function eclairer(dt) { eveil--; const n = U.uLeger.value > 0.5 ? 3 : 4, l = [...lueurs].filter(([, e]) => e.force > 0.02 && !FC.diag.lueurs).sort((a, b) => b[1].force - a[1].force), pris = new Set(); for (const p of places) if (p.id != null) { const e = lueurs.get(p.id); if (e && e.force > 0.02 && !FC.diag.lueurs) { p.e = e; pris.add(p.id); } else p.id = null; }
    for (const [id, e] of l) { if (pris.has(id)) continue; let q = null; for (let i = 0; i < n; i++) { const p = places[i]; if (p.id == null && p.f < 0.03) { q = p; break; } } if (q) { q.id = id; q.e = e; q.k = eveil > 0 ? 1 : 0; q.f = 0; pris.add(id); continue; } let m = null; for (let i = 0; i < n; i++) { const p = places[i]; if (p.id != null && !p.part && (!m || p.e.force < m.e.force)) m = p; } if (m && e.force > m.e.force * 1.35 + 0.05) m.part = true; break; }
    places.forEach((p, i) => { const vif = p.id != null && !p.part && i < n, c = vif ? p.e.force : 0; p.k = vif ? Math.min(1, p.k + dt * 16) : p.k; const v = c * p.k, bas = p.f * Math.exp(-(vif ? 2.1 : p.part ? 14 : 7) * dt); p.f = v > p.f ? v : Math.max(v, bas); if (p.f < 0.02 && !vif) { p.f = 0; p.id = null; p.part = false; p.k = 0; }
      const e = p.e; if (e && p.f > 0) { U.uLp.value[i].set(e.x, e.y, e.z, p.f); if (e.couleur.isColor) U.uLc.value[i].copy(e.couleur); else { cc.set(e.couleur).convertLinearToSRGB(); U.uLc.value[i].copy(cc); } } else U.uLp.value[i].set(0, -50, 0, 0); }); }

  /* ── le monde ── */
  s.objets = new Map(); s.effets = FC.effets ? FC.effets(s) : null;
  s.decor = function (nom) { if (s.fondDecor) { sc.remove(s.fondDecor.solide); vo.remove(s.fondDecor.voile); if (s.fondDecor.liberer) s.fondDecor.liberer(); } s.fondDecor = FC.decor ? FC.decor(nom, s) : null; if (s.fondDecor) { sc.add(s.fondDecor.solide); vo.add(s.fondDecor.voile); } };
  s.monde = function (m, niveau) {
    for (const v of s.objets.values()) FC.retirerObjet(v, s); s.objets.clear(); if (FC.libererModeles) FC.libererModeles(); lueurs.clear(); for (const p of places) { p.id = p.e = null; p.k = p.f = 0; p.part = false; } eveil = 3; ombreNeuve = true; if (s.nappe) s.nappe.laver(); for (const r of (s.liens || new Map()).values()) { sc.remove(r); FC.jeter(r); } if (s.liens) s.liens.clear(); if (s.effets) s.effets.vider(); s.m = m; niveau = niveau || (m && m.niveau) || {}; s.niveau = niveau;
    if (FC.foule) { if (!s.foule) s.foule = FC.foule(s); s.foule.vider(); s.foule.activer(niveau.mode === 'armageddon'); }
    s.decor(niveau.decor || 'theatre'); Object.assign(base, { lacet: 0, tangage: 0.105, z: 0 }, cadrer(m, niveau), VUES[niveau.id], niveau.vue); s.camera(Object.assign({ coupe: true, zoom: 1 }, base)); placerRef(); s.faux = []; if (FC.asseoir) FC.asseoir(s, m, niveau);
    if (change || AL.plancher != null) s._neuf = true; /* un changement de définition en attente (ou le plancher d'Armageddon) s'applique avec le niveau */
  };
  /* cadrages choisis pour qu'on comprenne au premier regard (le niveau peut les remplacer : niveau.vue) */
  const VUES = { canard: { tangage: 0.27, h: 4.9, y: 1.35 }, chevalier: { tangage: 0.20 } };
  /* cadrage par défaut : tout le niveau, le sol au quart bas, de l'air au-dessus */
  function cadrer(m, n) { let x0 = -3.9, x1 = 3.9, y1 = 3.1; for (const o of (m && m.objets) || []) { if (o.debris) continue; const t = o.taille || [1, 1, 1], r = Math.max(t[0], t[2]) / 2; x0 = Math.min(x0, o.x - (o.fixe ? t[0] / 2 : r) - 0.25); x1 = Math.max(x1, o.x + (o.fixe ? t[0] / 2 : r) + 0.25); y1 = Math.max(y1, o.y + t[1] / 2); } x0 = Math.max(x0, -6.6); x1 = Math.min(x1, 6.6); const h = y1 + 1.45; return { x: (x0 + x1) / 2, l: x1 - x0 + 1.1, h, y: h / 2 - 0.9 }; }
  s.evenement = function (e) { if (s.effets) s.effets.evenement(e); if (FC.emouvoir) FC.emouvoir(s, e); if (e.type === 'ouvre' || e.type === 'tresor') { const v = s.objets.get(e.id); if (v && v.o && v.o.role === 'coffre') { s.camera({ x: base.x + (v.racine.position.x - base.x) * 0.55, y: base.y + (v.racine.position.y + 0.4 - base.y) * 0.45, zoom: 1.32 }); s.finPlan = s.temps + 5; } } else if (e.type === 'tir') s.revenir(); };
  /* retour au cadrage du niveau */
  s.revenir = () => { s.camera(Object.assign({}, base, { zoom: 1 })); s.finPlan = 0; };

  let ombreNeuve = true, champVide = null;  s.mesures = { appels: 0, triangles: 0, cpu: 0 };
  s.dessiner = function (alpha, dt) {
    const t0 = performance.now(); dt = Math.min(0.1, dt == null ? 0.016 : dt); UE.uTraits.value = FC.diag.traits ? 0 : 1; if (FC.diag.neuf) { FC.diag.neuf = 0; s._neuf = true; } if (change && s.vif !== true && !s.aveugle) s._neuf = true; /* jamais de changement de définition visible en plein tir */ if (!M || s._neuf && !s.aveugle /* changer la taille efface la toile : jamais sans dessiner derrière */) { if (!W) s.taille(); tailler(); }
    if (s.finPlan && s.temps > s.finPlan) s.revenir(); s.temps += dt; U.uT.value = s.temps % 1000; placer(dt); placerRef(); if (s.avantRendu) s.avantRendu(dt);
    if (s.m && FC.suivreMonde) FC.suivreMonde(s, s.m, alpha == null ? 1 : alpha, dt); if (s.foule) s.foule.fin(); if (s.effets) s.effets.maj(dt, alpha); if (s.fondDecor && s.fondDecor.maj) s.fondDecor.maj(s.temps, dt); eclairer(dt);
    { if (!s.pupitre || !s.pupitre.parent) s.pupitre = sc.getObjectByName('machine-pupitre'); const p = s.pupitre; UE.uAvant.value = p && p.visible ? -vPup.setFromMatrixPosition(p.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z * 1.10 : 0; }
    if (s.aveugle) return; if (s.juge && !s.sansJuge && !change) s.juge.image(); rendu.info.reset(); const mes = mesurerDebut();
    /* ombre */
    const so = U.uSol.value; oc.position.set(so.x * 16, so.y * 16 + 1, so.z * 16 - 0.5); oc.lookAt(0, 1, -0.5); oc.updateMatrixWorld(true); oc.layers.set(0); cam.layers.enable(2);
    /* la matrice de lecture ne change QU'AVEC la carte : une page qui recadre l'ombre (La Maison Patatras) lisait sinon, une image sur deux en allégé, la carte d'hier avec un autre cadrage, et un tiers de l'image clignotait à 30 Hz */
    /* l'ombre n'est refaite à chaque image que si quelque chose bouge pour de bon ; sinon une sur trois (les témoins qui respirent) */
    const cad = s.vif === false ? 3 : palier > (AL.ombre != null ? AL.ombre : AL.bords != null ? AL.bords : 2) ? 2 : 1;
    if (AL.unir) { sc.matrixWorldAutoUpdate = true; sc.updateMatrixWorld(); sc.matrixWorldAutoUpdate = false; } /* une fois par image, et non à chaque passe */
    if ((ombreNeuve || s.ombreChaque || s.tour % cad === 0) && !s.essai.sansOmbre && !(FC.diag.fige && s.tour > 90)) { ombreNeuve = false; U.uOmbM.value.multiplyMatrices(oc.projectionMatrix, oc.matrixWorldInverse); sc.overrideMaterial = FC.materiauOmbre(); rendu.setRenderTarget(RO); rendu.clear(); rendu.render(sc, oc); if (AL.unir && s.foule) { sc.overrideMaterial = FC.jumeau(FC.materiauOmbre()); oc.layers.set(4); rendu.render(sc, oc); oc.layers.set(0); } sc.overrideMaterial = null; gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]); /* seule la profondeur sert */ }
    /* image opaque */
    rendu.setRenderTarget(M); rendu.setClearColor(0x1a1420, 1); rendu.clear(); rendu.render(sc, cam);
    /* champs */
    const zone = AL.unir && s.effets ? s.effets.zone() : null, rien = !!(AL.unir && s.effets && !zone);
    if (!rien || champ !== champVide) { rendu.setClearColor(0, 0); rendu.setRenderTarget(champ); rendu.clear(); champVide = rien ? champ : null; if (s.effets && !rien) s.effets.rendreChamp(rendu, cam, champ, champ2); else UE.uDeux.value = 0; }
    /* écran */
    const petit = W !== W0, fin = petit ? remontee.cible(W, h2) : null, li = s.lissage && !FC.diag.lisse && !s.essai.sansLissage ? lissage.cible(W, h2) : null; rendu.setRenderTarget(li || fin); rendu.setClearColor(0x1a1420, 1); rendu.clear(); rendu.render(tirage, camQ); rendu.render(vo, cam); if (!rien) { const ct = zone && (li || fin); if (ct) { const x = Math.floor(zone[0] * ct.width), y = Math.floor(zone[1] * ct.height); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, Math.ceil(zone[2] * ct.width) - x, Math.ceil(zone[3] * ct.height) - y); } rendu.render(dessus, camQ); if (ct) { gl.disable(gl.SCISSOR_TEST); gl.scissor(0, 0, ct.width, ct.height); } } if (s.effets) rendu.render(s.effets.devant, cam);
    /* lissage des bords, puis l'écran */
    if (li) { gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); rendu.setRenderTarget(fin); if (AL.unir) gl.invalidateFramebuffer(gl.FRAMEBUFFER, fin ? [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT] : [gl.COLOR, gl.DEPTH]); /* tout sera repeint : rien à relire */ lissage.fort.value = M.samples || AL.bords == null ? 0 : s.essai.fort != null ? s.essai.fort : 1; lissage.rendre(); }
    if (petit) { rendu.setRenderTarget(null); if (AL.unir) gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR, gl.DEPTH]); remontee.net.value = s.essai.brut ? 0 : s.essai.net != null ? s.essai.net : AL.net != null ? AL.net : 0.6; remontee.rendre(); }
    mesurerFin(mes); const i = rendu.info.render; s.mesures.gpu = gpuMs; s.mesures.palier = palier; s.mesures.appels = i.calls; s.mesures.triangles = i.triangles; s.mesures.cpu = performance.now() - t0;
  };
  /* compile tout sans figer (KHR_parallel_shader_compile) : promesse. Une petite scène porte un exemplaire de chaque matériau, y compris ceux qui n'apparaissent qu'en cours de partie. */
  let enChauffe = 0, aveugleAvant = false;
  s.preparer = async function (suivi) {
    if (!enChauffe++) aveugleAvant = s.aveugle; s.aveugle = true; /* la boucle ne trace rien : la scène d'avant reste à l'écran, le monde est seulement mis en place */
    try {
      if (s.m) s.dessiner(1, 0); if (!M) { if (!W) s.taille(); tailler(); }
      const z = new T.Scene(), geo = new T.PlaneGeometry(0.01, 0.01), mats = [...FC.materiaux(), FC.encre('#ffffff'), ...(FC.materiauxMonde ? FC.materiauxMonde() : []), flaque.material, ...(AL.unir && FC.machine && FC.machine.aChauffer ? FC.machine.aChauffer() : [])]; for (const m of mats) { const x = new T.Mesh(geo, m); x.frustumCulled = false; z.add(x); }
      if (AL.unir) for (const m of [FC.materiaux()[0], FC.materiaux()[2]]) { const x = new T.InstancedMesh(geo, FC.jumeau(m), 1); x.frustumCulled = false; z.add(x); } /* les éclats, dessinés en foule dès la première casse */
      const li = s.lissage ? lissage.cible(W, h2) : null, l = [[sc, cam, M], [sc, cam, RO, AL.unir ? (x) => (x.isInstancedMesh ? FC.jumeau(FC.materiauOmbre()) : FC.materiauOmbre()) : FC.materiauOmbre()], [z, cam, RO, (x) => (x.isInstancedMesh ? FC.jumeau(FC.materiauOmbre()) : FC.materiauOmbre())], [vo, cam, li], [z, cam, M], [tirage, camQ, li], [dessus, camQ, li], [lissage.scene, camQ, null], [remontee.scene, camQ, null]]; if (s.effets) l.push([s.effets.scChamp, cam, champ], [s.effets.devant, cam, li]);
      await FC.chauffer(rendu, l, suivi); if (AL.unir && s.effets && s.niveau) await s.effets.preparerMots(s.niveau);
      if (AL.unir && li) { rendu.setRenderTarget(li); rendu.render(z, cam); rendu.setRenderTarget(null); } /* tracé une fois à vide (pas dans M : les verres la lisent) */
      geo.dispose();
    } finally { if (!--enChauffe) s.aveugle = aveugleAvant; }
    s.prepare = rendu.info.programs ? rendu.info.programs.length : 0;
  };
  /* une vraie image, et l'on attend que la carte l'ait finie (tampons envoyés, programmes achevés) avant de lever le voile : promesse */
  s.amorcer = async function () { s.dessiner(1, 0); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush(); for (let i = 0; i < 150; i++) { const e = gl.clientWaitSync(f, 0, 0); if (e !== gl.TIMEOUT_EXPIRED) break; await new Promise((r) => setTimeout(r, 12)); } gl.deleteSync(f); };
  /* ── qualité tenue par la charge réelle de la carte graphique (jamais par dt) : requête de durée si elle existe, sinon clôture GL ── */
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), attentes = []; let gpuMs = 0, nGpu = 0, calme = 0; s.gpu = () => gpuMs;
  function noter(ms) { gpuMs = nGpu++ ? gpuMs + (ms - gpuMs) * 0.12 : ms; }
  function mesurerDebut() { if (Q || s.tour % 5 || attentes.length > 1) return null; /* avec le juge commun, rien à sonder */ if (ext) { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); return { q }; } return { t: performance.now() }; }
  /* sans requête de durée : une clôture sondée toutes les 2 ms, à part des images (l'attendre d'une image à l'autre mesurerait l'écran, pas la carte) */
  function sonder(a) { const e = gl.clientWaitSync(a.f, 0, 0), ms = performance.now() - a.t; if (e === gl.TIMEOUT_EXPIRED && ms < 300) { setTimeout(() => sonder(a), 2); return; } gl.deleteSync(a.f); attentes.splice(attentes.indexOf(a), 1); if (e !== gl.WAIT_FAILED) noter(ms); }
  function mesurerFin(a) { if (a) { attentes.push(a); if (a.q) gl.endQuery(ext.TIME_ELAPSED_EXT); else { a.f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (a.f) { gl.flush(); setTimeout(() => sonder(a), 2); } else attentes.pop(); } }
    while (attentes.length && attentes[0].q) { const b = attentes[0]; if (!gl.getQueryParameter(b.q, gl.QUERY_RESULT_AVAILABLE)) break; if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) noter(gl.getQueryParameter(b.q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(b.q); attentes.shift(); }
    if (Q || s.auto === false || nGpu < 14) return; const seuil = 26; calme = gpuMs > seuil ? Math.min(calme, 0) - 1 : gpuMs < seuil * 0.42 ? Math.max(calme, 0) + 1 : 0; if (calme < -45 && palier < 4) { palier++; calme = 0; nGpu = 0; s._neuf = true; } else if (calme > 900 && palier > 0) { palier--; calme = -400; nGpu = 0; s._neuf = true; } }
  s.palier = () => palier;
  /* le juge commun (brique `qualite`) quand la page le charge : baisse et remonte, mémoire par appareil. Sinon la mesure ci-dessus. s.qualiteMode('auto' | 'eco' | 'leger' | 'normal' | 'beau') */
  /* Fracas (AL.kp) : quatre niveaux, départ en haut, plancher net ; le changement attend une accalmie (`change`). La Maison Patatras : comme avant. */
  const NIV = AL.kp ? ['eco', 'leger', 'normal', 'beau'] : ['mini', 'eco', 'leger', 'normal', 'beau'], PAL = NIV.length - 1; let mode = 'auto';
  const poserPalier = (p) => { p = Math.max(0, Math.min(PAL, p)); if (p !== palier) { palier = p; if (AL.kp) change = true; else s._neuf = true; } };
  const Q = R.QUALITE && o.juge !== false ? R.QUALITE.creer(Object.assign({ niveaux: NIV, cle: o.cle || (AL.kp ? 'voyages-fracas-4' : 'voyages-fracas-2'), seuils: { med: 0.019, lent: 0.030, medHaut: 0.0115 }, depart: (R.navigator && R.navigator.maxTouchPoints) > 0 ? 'auto' : 'beau', intervalle: 2, attenteMontee: 8, echelleMin: 1, mode: 'auto', cible: 30, prudence: true, surChange: (n, d) => { if (mode === 'auto') poserPalier(PAL - d.index); } },
    /* 45 ms de médiane avant de descendre (budget de la tablette : 42), moins de 29 pour remonter */
    AL.kp ? { depart: 'beau', strict: true, cible: 60, seuils: { med: 0.045, lent: 0.072, medHaut: 0.029, lentHaut: 0.0345 }, intervalle: 3, attenteMontee: 10 } : null)) : null; if (Q) poserPalier(PAL - Q.index); s.juge = Q;
  s.qualiteMode = function (m) { mode = m || 'auto'; if (Q) Q.mode(mode); s.auto = mode === 'auto'; poserPalier(mode === 'auto' ? (Q ? PAL - Q.index : palier) : PAL - NIV.indexOf(mode)); return mode; };
  /* fabrique les modèles d'un niveau un par un, en rendant la main entre deux (à appeler avant s.monde) : promesse ; suivi(fait, total) */
  s.prechauffer = async function (n, suivi) { const l = [], vus = new Set(); const mettre = (type, o) => { const k = type + (o && o.taille ? o.taille.join() : '') + ((o && o.couleur) || '') + (AL.unir && o && o.matiere || ''); if (!vus.has(k)) { vus.add(k); l.push([type, o]); } }; for (const o of n.objets || []) { const f = Object.assign({}, FC.types[o.type], o); mettre(o.type, { taille: f.taille, matiere: f.matiere, forme: f.forme, couleur: o.couleur }); if (f.dedans && f.dedans.type) mettre(f.dedans.type, {}); } for (const t of n.temoins || []) { const id = t.id || t; if (FC.types[id]) mettre(id, { taille: { nain: [0.72, 1.5, 0.72], canard: [0.62, 0.62, 0.68], vautour: [0.85, 1.3, 0.85] }[id] }); } for (const k in n.munitions || {}) { mettre(k, {}); const mu = AL.unir && FC.munition && FC.munition(k); if (mu) mettre(k, { matiere: mu.matiere }); /* c'est ainsi que le tir la demandera */ } let t0 = performance.now(), i = 0; for (const [type, o] of l) { try { FC.modele(type, o); if (AL.unir && n.mode === 'armageddon' && o && o.taille) { if (performance.now() - t0 > 12) { await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } FC.modele(type, Object.assign({ simple: true }, o)); } } catch (e) { /* le repli servira */ } i++; if (performance.now() - t0 > 12) { if (suivi) suivi(i, l.length); await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); } } if (suivi) suivi(l.length, l.length); };
  s.plein = plein; s.unif = unif; s.vo = vo; s.detruire = () => { lissage.jeter(); remontee.jeter(); rendu.dispose(); };
  return s;
};
})(typeof window !== 'undefined' ? window : globalThis);

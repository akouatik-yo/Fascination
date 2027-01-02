/* La vitrine : les matières des merveilles en volume.
   VT.habiller(gltf.scene, env) : donne à chaque objet la lumière et les matières de son portrait, puis rend la scène.
   Rien d'autre à installer : ni lampe, ni environnement, ni réglage du moteur. Le studio (cinq grands panneaux, quatre
   lampes, fond noir, chaud en haut à gauche, contre-jour froid à droite) est calculé ici, et les lampes de la page ne
   touchent pas ces objets. Les couleurs sortent déjà mises au ton (la courbe des portraits) : laisser `toneMapping`
   à zéro. `env` est accepté pour garder le contrat, mais ne sert pas.
   La lumière reste immobile quand l'objet tourne : c'est lui qu'il faut tourner, pas la caméra.

   Matières reconnues par leur NOM dans le GLB (réglages dans `extras`, lus en `userData`) :
   opaque  atlas cuit : couleur, (ombre de contact, rugosité, métal), relief, lumière propre ; coat, coatRug (vernis),
           chair (lumière qui passe sous la peau, 0 à 1), film (nacre), velours
   verre   teinte, rugosite, ior, mince (1 : feuille de verre, 0 : verre plein)
   liquide comme le verre, plus dense ; lueur
   halo    teinte, force, puissance : lumière sans surface, rien au bord
   voile   teinte, alpha
   plume   une carte par plume, dessin et découpe dans la couleur ; couleurs de sommet : ombre de contact, bronze, vert
   poil    la peau en double : long (mètres), pas (écart des poils dans l'atlas) ; couleur et densité aux sommets, sens dans _PEIGNE */
(function (racine) {
  'use strict';
  const VT = racine.VT = racine.VT || {}, T = () => racine.THREE;

  /* ---------- le studio, tel que le dessine studio.py (repère de Blender : x, y nord, z haut) ---------- */
  const unitaire = (v) => { const n = Math.hypot(v[0], v[1], v[2]); return [v[0] / n, v[1] / n, v[2] / n]; };
  const PANNEAUX = [[[-1, -.35, .55], 18, 42, [1, .72, .42], 2.2], [[1, .25, .20], 8, 30, [.38, .58, 1], 1.6], [[0, -.15, 1], 20, 50, [1, .88, .72], .9],
    [[.25, -1, .15], 15, 55, [1, .80, .60], .35], [[0, 0, 1], 60, 150, [.20, .17, .22], .25]]
    .map(([v, a, b, c, f]) => ({ v: unitaire(v), a: Math.cos(a * Math.PI / 180), b: Math.cos(b * Math.PI / 180), c: c.map((x) => x * f) }));
  /* lampe : vers, distance, largeur, hauteur (0 : disque), puissance, couleur */
  const LAMPES = [[[-.75, -.55, .75], 3.2, 1.3, 0, 150, [1, .76, .50]], [[.85, .75, .30], 3, .5, 2.2, 130, [.40, .60, 1]],
    [[-.65, .9, .55], 3, .8, 0, 45, [1, .62, .32]], [[.5, -1, .05], 3.5, 2.5, 0, 14, [.75, .78, 1]]].map(([v, d, l, h, p, c]) => {
    v = unitaire(v); const x = unitaire([-v[1], v[0], 0]), y = [v[1] * x[2] - v[2] * x[1], v[2] * x[0] - v[0] * x[2], v[0] * x[1] - v[1] * x[0]];
    const aire = h ? l * h : Math.PI * l * l / 4;
    return { v, d, l, h, x, y, eclat: c.map((k) => k * p / (Math.PI * aire)), sol: c.map((k) => k * p / Math.PI / (d * d)) };
  });
  const point = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const marche = (a, b, x) => { x = (x - a) / (b - a); return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); };
  function ciel(d, lampes, flou) {
    let r = 0, g = 0, b = 0;
    for (const p of PANNEAUX) { const k = marche(p.b, p.a, point(d, p.v)); r += p.c[0] * k; g += p.c[1] * k; b += p.c[2] * k; }
    if (lampes) for (const p of LAMPES) {
      const c = point(d, p.v); if (c < .5) continue;
      const t = p.d / c, x = point(d, p.x) * t, y = point(d, p.y) * t, e = flou * p.d;
      const k = p.h ? marche(p.l / 2 + e, p.l / 2 - e, Math.abs(x)) * marche(p.h / 2 + e, p.h / 2 - e, Math.abs(y)) : marche(p.l / 2 + e, p.l / 2 - e, Math.hypot(x, y));
      r += p.eclat[0] * k; g += p.eclat[1] * k; b += p.eclat[2] * k;
    }
    return [r, g, b];
  }
  let reflets = null, diffus = null;
  /* panorama du studio, en demi-flottants : three en tire lui-même les reflets flous */
  function panorama() {
    if (reflets) return reflets;
    const t3 = T(), L = 1024, H = 512, d = new Uint16Array(L * H * 4), demi = t3.DataUtils.toHalfFloat, un = demi(1);
    for (let j = 0; j < H; j++) {
      const v = ((j + .5) / H - .5) * Math.PI, y = Math.sin(v), c = Math.cos(v);
      for (let i = 0; i < L; i++) { const u = ((i + .5) / L - .5) * 2 * Math.PI, e = ciel([c * Math.cos(u), -c * Math.sin(u), y], true, .006), k = (j * L + i) * 4; d[k] = demi(e[0]); d[k + 1] = demi(e[1]); d[k + 2] = demi(e[2]); d[k + 3] = un; }
    }
    reflets = new t3.DataTexture(d, L, H, t3.RGBAFormat, t3.HalfFloatType, t3.EquirectangularReflectionMapping);
    reflets.minFilter = reflets.magFilter = t3.LinearFilter; reflets.needsUpdate = true; return reflets;
  }
  /* la lumière douce des panneaux, en neuf harmoniques (repère de three) */
  function douceur() {
    if (diffus) return diffus;
    const s = Array.from({ length: 9 }, () => [0, 0, 0]), M = 48, N = 96;
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const y = 1 - (j + .5) * 2 / M, c = Math.sqrt(1 - y * y), u = (i + .5) / N * 2 * Math.PI, x = c * Math.cos(u), z = c * Math.sin(u), e = ciel([x, -z, y]), w = 4 * Math.PI / (M * N);
      [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)].forEach((b, k) => { for (let q = 0; q < 3; q++) s[k][q] += e[q] * b * w; });
    }
    return diffus = s.map((v) => new (T().Vector3)(...v));
  }

  /* ---------- la lumière dans le nuanceur ---------- */
  const COMMUN = `
  uniform vec3 vtVers[4]; uniform vec3 vtLampe[4]; uniform vec3 vtSH[9]; uniform vec4 vtMat; uniform vec4 vtMat2; uniform vec3 vtTeinte; uniform vec3 vtLueur;
  vec3 vtDoux(vec3 n) {
    return max(vec3(0.), vtSH[0] * .886227 + 2. * .511664 * (vtSH[1] * n.y + vtSH[2] * n.z + vtSH[3] * n.x) + 2. * .429043 * (vtSH[4] * n.x * n.y + vtSH[5] * n.y * n.z + vtSH[7] * n.x * n.z)
      + vtSH[6] * (.743125 * n.z * n.z - .247708) + vtSH[8] * .429043 * (n.x * n.x - n.y * n.y));
  }
  vec3 vtReflet(vec3 vers, float rug) { return textureLod(envMap, envMapRotation * transformDirectionByInverseViewMatrix(vers, viewMatrix), roughnessToMip(rug)).rgb; }
  vec2 vtDFG(float nv, float r) { vec4 a = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float b = min(a.x * a.x, exp2(-9.28 * nv)) * a.x + a.y; return vec2(-1.04, 1.04) * b + a.zw; }
  vec3 vtTon(vec3 c) {
    c = max(mat3(.609718, .064803, .046446, .172830, .665864, .103365, .039446, .098890, .675466) * max(c, vec3(0.)), vec3(1e-7));
    vec3 x = clamp((log2(c) + 10.) / 16., 0., 1.);
    vec3 y = ((((((-76.873302 * x + 247.402524) * x - 305.812005) * x + 179.456307) * x - 50.847292) * x + 7.221488) * x - .351558) * x - .000985;
    y = mat3(3.895985, -.273810, -.264241, -.721907, 3.340732, -.477280, -.226048, -.123999, 3.687592) * y;
    return clamp((y - .0125) / .9875, 0., 1.);
  }
  `;
  const OPAQUE = `
  vec3 N = normalize(normal), V = normalize(vViewPosition), Nm = transformNormalByInverseViewMatrix(N, viewMatrix);
  float nv = clamp(abs(dot(N, V)), .02, 1.), ao = 1.;
  #ifdef USE_AOMAP
    ao = texture2D(aoMap, vAoMapUv).r;
  #endif
  vec3 bord = max(abs(dFdx(nonPerturbedNormal)), abs(dFdy(nonPerturbedNormal)));
  float metal = metalnessFactor, chair = vtMat.z, rug = clamp(max(roughnessFactor * (1. - .22 * metal), .05) + max(max(bord.x, bord.y), bord.z) * .5, 0., 1.);
  ao = mix(ao, 1., .25 * chair);
  vec3 teinte = diffuseColor.rgb, mate = teinte * (1. - metal), F0 = mix(vec3(.04), teinte, metal);
  float irise = vtMat.w;
  if (irise > 0.) { vec3 ar = .5 + .5 * cos(6.2832 * (1.15 * nv + vec3(.0, .36, .70)) + 1.2); F0 = mix(F0, max(F0, vec3(.12)) * (.55 + 1.1 * ar), .6); mate *= mix(vec3(1.), .75 + .5 * ar.zxy, .5); }
  vec3 perce = vec3(.55, .32, .24) * chair, E = vec3(0.);
  for (int i = 0; i < 4; i++) { float l = dot(Nm, vtVers[i]); vec3 w = clamp((l + perce) / (1. + perce), 0., 1.); E += vtLampe[i] * w * mix(vec3(1.), .35 + .55 * w, chair) * (i == 0 ? vtOmbre(Nm) : 1.); }
  /* l'ombre de contact se teinte de la couleur qu'elle creuse */
  vec3 aoc = mix(vec3(ao), pow(vec3(ao), 1. / (1. + 1.6 * teinte)), .8);
  vec3 lum = mate * RECIPROCAL_PI * (E * mix(vec3(1.), aoc, .65) + vtDoux(Nm) * aoc);
  vec3 R = reflect(-V, N); R = normalize(mix(R, N, rug * rug * rug * rug));
  vec2 ab = vtDFG(nv, rug);
  float so = clamp(pow(nv + ao, exp2(-16. * rug - 1.)) - 1. + ao, 0., 1.);
  vec3 brille = vtReflet(R, rug) * (F0 * ab.x + ab.y);
  /* le métal se reflète en lui-même : dans les creux, sa couleur se multiplie au lieu de s'éteindre */
  vec3 dore = teinte / max(max(teinte.r, teinte.g), max(teinte.b, .01)), creux = mix(vec3(1.), dore, (1. - so) * .8 + .08);
  brille *= mix(vec3(so), (.35 + .65 * so) * creux * 1.52, metal);
  float vernis = vtMat.x;
  if (vernis > 0.) { vec3 Nc = normalize(nonPerturbedNormal); float nc = clamp(dot(Nc, V), 0., 1.), f = vernis * (.04 + .96 * pow(1. - nc, 5.)); lum *= 1. - f; brille = brille * (1. - f) + vtReflet(reflect(-V, Nc), max(vtMat.y, .03)) * f * mix(1., so, .7); }
  if (vtMat2.x > 0.) lum += teinte * vtMat2.x * pow(1. - nv, 3.) * (E * .25 + vtDoux(Nm)) * ao;
  gl_FragColor = vec4(vtTon(lum + brille + totalEmissiveRadiance), 1.);
  `;
  /* le verre : reflets au rasant, lumière courbée au bord, jamais de transmission calculée ; la couleur sort déjà multipliée par l'opacité */
  const VERRE = `
  vec3 N = normalize(normal), V = normalize(vViewPosition);
  float nv = clamp(abs(dot(N, V)), 0., 1.), rug = max(roughnessFactor, .03), ior = vtMat.x, f0 = pow((ior - 1.) / (ior + 1.), 2.), F = f0 + (1. - f0) * pow(1. - nv, 5.);
  F *= vtMat.y * mix(1., smoothstep(.12, .85, 1. - nv), vtMat2.x);
  vec3 dos = refract(-V, N, 1. / ior); if (dot(dos, dos) < .1) dos = reflect(-V, N);
  float bord = pow(1. - nv, 2.5);
  vec3 miroir = vtReflet(reflect(-V, N), rug) * F; miroir = mix(miroir, miroir / (1. + max(miroir.r, max(miroir.g, miroir.b)) * 3.2 * (1. - smoothstep(.35, .8, 1. - nv))), vtMat2.x);   /* une vitre ne doit pas cacher ce qu'elle protège */
  vec3 c = miroir + vtReflet(normalize(dos), rug + .04) * vtTeinte * vtMat.z * (.03 + 1.1 * bord) + vtLueur * (.12 + 1.1 * bord);
  float a = clamp(F + vtMat.w * (1. - dot(vtTeinte, vec3(.333))) + vtMat2.y + bord * vtMat2.z, 0., 1.);
  gl_FragColor = vec4(vtTon(c + vtTeinte * vtDoux(transformNormalByInverseViewMatrix(N, viewMatrix)) * .32 * vtMat2.y), a);
  `;
  const HALO = `
  float nv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0., 1.);
  gl_FragColor = vec4(vtTon(diffuseColor.rgb * vtMat.x * (vtMat.y > 0. ? pow(nv, vtMat.y) : 1.)), 0.);
  `;
  const VOILE = `
  vec3 Nm = transformNormalByInverseViewMatrix(normalize(normal), viewMatrix), E = vtDoux(Nm);
  for (int i = 0; i < 4; i++) E += vtLampe[i] * (.35 + .65 * clamp(dot(Nm, vtVers[i]), 0., 1.));
  gl_FragColor = vec4(vtTon(diffuseColor.rgb * E * RECIPROCAL_PI) * vtMat.x, vtMat.x);
  `;
  const PLUME = `
  vec3 N = normalize(normal), V = normalize(vViewPosition), Nm = transformNormalByInverseViewMatrix(N, viewMatrix);
  float nv = clamp(abs(dot(N, V)), .02, 1.), ao = vColor.r, bronze = vColor.g, metal = vColor.a;
  vec3 teinte = mix(pow(diffuseColor.rgb, vec3(1.7, 2., 2.)) * vec3(.95, .85, .85), mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), .5 * metal), clamp(bronze * 1.5, 0., 1.)), E = vec3(0.);
  teinte = mix(teinte, teinte * vec3(.62, 1.22, .80), bronze * vColor.b * smoothstep(.45, 1., nv) * .8);
  for (int i = 0; i < 4; i++) { float l = dot(Nm, vtVers[i]); E += vtLampe[i] * (clamp(l * .88 + .12, 0., 1.) * (.35 + .65 * ao) + .22 * clamp(-l, 0., 1.) * ao); }
  vec3 lum = teinte * (1. - metal) * RECIPROCAL_PI * (E + vtDoux(Nm) * ao);
  vec3 F0 = mix(vec3(.02), teinte, metal); vec2 ab = vtDFG(nv, .46);
  lum += vtReflet(normalize(reflect(-V, N)), .46) * (F0 * ab.x + .25 * ab.y) * ao;
  gl_FragColor = vec4(vtTon(lum), diffuseColor.a);
  `;
  const COUCHES = 14;
  const POIL = `
  vec3 N = normalize(normal), V = normalize(vViewPosition), Nm = transformNormalByInverseViewMatrix(N, viewMatrix);
  float nv = clamp(dot(N, V), 0., 1.), h = vtH, ao = texture2D(aoMap, vAoMapUv).r;
  vec2 g = vAoMapUv / vtMat.y, c = floor(g), a1 = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
  vec2 gm = g / 3.7, cm = floor(gm), fm = fract(gm); fm = fm * fm * (3. - 2. * fm);
  #define VTB(q) fract(sin(dot(cm + q, vec2(91.7, 217.3))) * 24634.63)
  float meche = mix(mix(VTB(vec2(0., 0.)), VTB(vec2(1., 0.)), fm.x), mix(VTB(vec2(0., 1.)), VTB(vec2(1., 1.)), fm.x), fm.y);
  float lo = (.50 + .50 * a1.x) * (.62 + .46 * meche), d = length(fract(g) - .5 - (a1 - .5) * .55), ray = .40 * pow(clamp(1. - h / lo, 0., 1.), .6), px = max(length(dFdx(g)), length(dFdy(g)));
  float fil = clamp((ray - d) / max(px, .08) + .5, 0., 1.) * step(h, lo), moyen = .55 * pow(clamp(1. - h / (.55 + .45 * meche), 0., 1.), 1.4);
  float al = mix(fil, moyen, smoothstep(.45, 1.3, px)) * vColor.a * mix(1., .55, h);
  if (h < .001) al = 0.;
  if (al < .01) discard;
  vec3 teinte = mix(pow(vColor.rgb, vec3(1.3, 1.7, 1.6)) * 1.1, diffuseColor.rgb * vec3(1.62, 1.42, 1.50), .74 - .40 * h) * (.70 + .52 * mix(a1.y, meche, .65)), E = vec3(0.);
  for (int i = 0; i < 4; i++) { float l = dot(Nm, vtVers[i]); E += vtLampe[i] * (clamp((l + .30) / 1.30, 0., 1.) + (i == 1 || i == 2 ? 3. : .3) * pow(1. - nv, 2.) * clamp(l + .55, 0., 1.) * h); }
  vec3 lum = teinte * RECIPROCAL_PI * (E + vtDoux(Nm)) * mix(ao, 1., .35 * h) * mix(.62, 1.18, h);
  gl_FragColor = vec4(vtTon(lum) * al, al);
  `;
  const CORPS = { plume: PLUME, poil: POIL, opaque: OPAQUE, verre: VERRE, liquide: VERRE, halo: HALO, voile: VOILE };

  let partages = null;
  function communs() {
    if (partages) return partages;
    const V3 = T().Vector3;
    return partages = { vtVers: { value: LAMPES.map((l) => new V3(l.v[0], l.v[2], -l.v[1])) }, vtLampe: { value: LAMPES.map((l) => new V3(...l.sol)) }, vtSH: { value: douceur() } };
  }
  function brancher(m, genre, propres) {
    const debut = '#include <lights_physical_fragment>', fin = '#include <dithering_fragment>';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, communs(), propres);
      if (genre === 'poil') s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 _peigne; attribute float couche; uniform vec4 vtMat; varying float vtH;\nvoid main() {')
        .replace('#include <begin_vertex>', 'float lt = length(_peigne); vec3 transformed = position + vtMat.x * (_peigne * couche * (.72 + .5 * couche) + normal * lt * .30 * couche * (1. - couche)); vtH = couche;');
      let f = s.fragmentShader; if (genre === 'plume' || genre === 'poil') f = f.replace('#include <color_fragment>', ''); const a = f.indexOf(debut), b = f.indexOf(fin);
      f = f.slice(0, a) + CORPS[genre] + f.slice(b);
      s.fragmentShader = f.replace('void main() {', COMMUN + (genre === 'poil' ? 'varying float vtH;\n' : '') + 'float vtOmbre(vec3 n) { return 1.; }\nvoid main() {');
    };
    m.customProgramCacheKey = () => 'vt-' + genre; m.toneMapped = false; m.envMap = panorama(); m.fog = false; return m;
  }
  function habit(m0) {
    const t3 = T(), d = m0.userData || {}, genre = CORPS[m0.name] ? m0.name : 'opaque', V4 = t3.Vector4, V3 = t3.Vector3;
    if (genre === 'opaque') {
      const m = m0; if (m.normalMap) m.normalScale.setScalar(1 - .6 * (d.chair || 0)); [m.map, m.emissiveMap, m.normalMap, m.roughnessMap].forEach((x) => { if (x) x.anisotropy = 4; });
      return brancher(m, 'opaque', { vtMat: { value: new V4(d.coat || 0, d.coatRug || 0, d.chair || 0, d.film || 0) }, vtMat2: { value: new V4(d.velours || 0, 0, 0, 0) }, vtTeinte: { value: new V3(1, 1, 1) }, vtLueur: { value: new V3() } });
    }
    if (genre === 'plume') { const m = m0; m.side = t3.DoubleSide; m.alphaToCoverage = true; m.alphaTest = .35; m.vertexColors = true; if (m.map) m.map.anisotropy = 8; return brancher(m, 'plume', { vtMat: { value: new V4() }, vtMat2: { value: new V4() }, vtTeinte: { value: new V3() }, vtLueur: { value: new V3() } }); }
    if (genre === 'poil') {
      const m = m0; m.vertexColors = true; m.transparent = true; m.depthWrite = false; m.side = t3.FrontSide; m.blending = t3.CustomBlending; m.blendEquation = t3.AddEquation; m.blendSrc = t3.OneFactor; m.blendDst = t3.OneMinusSrcAlphaFactor;
      return brancher(m, 'poil', { vtMat: { value: new V4(d.long || .02, d.pas || .002, 0, 0) }, vtMat2: { value: new V4() }, vtTeinte: { value: new V3() }, vtLueur: { value: new V3() } });
    }
    const t = d.teinte || [1, 1, 1], m = new t3.MeshStandardMaterial({ color: new t3.Color().setRGB(...t), roughness: d.rugosite === undefined ? .05 : d.rugosite, metalness: 0, transparent: true, depthWrite: false, side: t3.DoubleSide, vertexColors: !!d.sommets });
    m.name = genre; m.userData = d; m.blending = t3.CustomBlending; m.blendEquation = t3.AddEquation; m.blendSrc = t3.OneFactor; m.blendDst = t3.OneMinusSrcAlphaFactor;
    const u = { vtMat: { value: new V4() }, vtMat2: { value: new V4() }, vtTeinte: { value: new V3(...t) }, vtLueur: { value: new V3(...(d.lueur || [0, 0, 0])) } };
    if (genre === 'verre') { const mince = d.mince ? 1 : 0; u.vtMat.value.set(d.ior || 1.45, mince ? .55 : 1, mince ? 0 : 1, mince ? .25 : .5); u.vtMat2.value.set(mince, 0, mince ? .05 : .3, 0); }
    else if (genre === 'liquide') { u.vtMat.value.set(d.ior || 1.33, 1, 1, .8); u.vtMat2.value.set(0, .35, .4, 0); }
    else if (genre === 'halo') { u.vtMat.value.set(d.force || .3, d.puissance || 0, 0, 0); m.forceSinglePass = true; }
    else u.vtMat.value.set(d.alpha || .4, 0, 0, 0);
    return brancher(m, genre, u);
  }
  /* ---------- le rayonnement : ce qui brille déborde un peu, comme sur les portraits ----------
     À appeler juste après `rendu.render(scene, cam)` : VT.rayonner(rendu). Une copie, trois passes au quart, une somme. */
  let lueurs = null;
  VT.rayonner = (rendu, force = 1) => {
    const t3 = T(), g = rendu.getDrawingBufferSize(new t3.Vector2()), l = g.x, h = g.y, pl = Math.max(2, l >> 2), ph = Math.max(2, h >> 2);
    if (!lueurs || lueurs.rendu !== rendu) {
      const nu = (fs, u) => new t3.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D a; uniform vec2 p; uniform float f;\n' + fs });
      const u = () => ({ a: { value: null }, p: { value: new t3.Vector2() }, f: { value: 1 } }), G9 = (d) => 'vec4 s = texture2D(a, v) * .1964;' + [[1.41, .2969], [3.29, .0945], [5.18, .0104]].map(([x, w]) => `s += (texture2D(a, v + p * ${x}) + texture2D(a, v - p * ${x})) * ${w};`).join('') + d;
      const vif = nu('void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec3 x = texture2D(a, v + p * vec2(i < 2 ? -1. : 1., (i == 0 || i == 2) ? -1. : 1.)).rgb; c += x * clamp((max(x.r, max(x.g, x.b)) - .70) / .30, 0., 1.); } gl_FragColor = vec4(c * .25, 1.); }', u()), flou = nu('void main(){ ' + G9('gl_FragColor = s; }'), u()), fin = nu('uniform sampler2D b; void main(){ gl_FragColor = vec4((texture2D(a, v).rgb * .32 + texture2D(b, v).rgb * .48) * f, 0.); }', Object.assign(u(), { b: { value: null } }));
      Object.assign(fin, { transparent: true, blending: t3.CustomBlending, blendSrc: t3.OneFactor, blendDst: t3.OneMinusSrcColorFactor, blendSrcAlpha: t3.ZeroFactor, blendDstAlpha: t3.OneFactor });
      const maille = new t3.Mesh(new t3.PlaneGeometry(2, 2), vif); maille.frustumCulled = false; const sc = new t3.Scene(); sc.add(maille);
      const cible = () => new t3.WebGLRenderTarget(2, 2, { depthBuffer: false, minFilter: t3.LinearFilter, magFilter: t3.LinearFilter });
      lueurs = { rendu, sc, maille, vif, flou, fin, cam: new t3.Camera(), c: [cible(), cible(), cible(), cible()], copie: null };
    }
    const L = lueurs; if (!L.copie || L.copie.image.width !== l || L.copie.image.height !== h) { if (L.copie) L.copie.dispose(); L.copie = new t3.FramebufferTexture(l, h); L.copie.minFilter = L.copie.magFilter = t3.LinearFilter; L.c[0].setSize(pl, ph); L.c[1].setSize(pl, ph); L.c[2].setSize(pl >> 2, ph >> 2); L.c[3].setSize(pl >> 2, ph >> 2); }
    const avant = rendu.autoClear, passe = (m, a, x, y, vers) => { L.maille.material = m; m.uniforms.a.value = a; m.uniforms.p.value.set(x, y); rendu.setRenderTarget(vers); rendu.render(L.sc, L.cam); };
    rendu.autoClear = false; rendu.copyFramebufferToTexture(L.copie);
    const [a, b, c, d] = L.c; passe(L.vif, L.copie, 1 / l, 1 / h, a); passe(L.flou, a.texture, 1 / pl, 0, b); passe(L.flou, b.texture, 0, 1 / ph, a);
    passe(L.flou, a.texture, 4 / pl, 0, c); passe(L.flou, c.texture, 0, 4 / ph, d); passe(L.flou, d.texture, 8 / pl, 0, c); passe(L.flou, c.texture, 0, 8 / ph, d);
    L.fin.uniforms.b.value = d.texture; L.fin.uniforms.f.value = force; passe(L.fin, a.texture, 0, 0, null); rendu.autoClear = avant;
  };
  VT.eteindre = () => { if (lueurs) { lueurs.c.forEach((x) => x.dispose()); if (lueurs.copie) lueurs.copie.dispose(); [lueurs.vif, lueurs.flou, lueurs.fin].forEach((m) => m.dispose()); lueurs.maille.geometry.dispose(); lueurs = null; } if (reflets) reflets.dispose(); };

  const RANG = { opaque: 0, plume: 0, poil: .5, voile: 1, liquide: 2, verre: 3, halo: 4 };
  VT.habiller = (scene) => {
    const faits = new Map();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const un = (m) => { if (!faits.has(m)) faits.set(m, habit(m)); return faits.get(m); };
      o.material = Array.isArray(o.material) ? o.material.map(un) : un(o.material);
      if (o.material.name === 'poil') {           // les couches : une seule géométrie, dessinée en série du cuir vers la pointe
        const t3 = T(), g = new t3.InstancedBufferGeometry(), c = new Float32Array(COUCHES); for (let i = 0; i < COUCHES; i++) c[i] = (i + 1) / COUCHES;
        g.index = o.geometry.index; for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); g.setAttribute('couche', new t3.InstancedBufferAttribute(c, 1)); g.instanceCount = COUCHES; o.geometry = g; o.name = 'vt-poil';
      }
      o.renderOrder = RANG[(Array.isArray(o.material) ? o.material[0] : o.material).name] || 0; o.frustumCulled = false;
    });
    return scene;
  };
})(typeof window !== 'undefined' ? window : globalThis);

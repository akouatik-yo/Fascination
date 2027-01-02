/* cabine · ce que le petit monde doit à la salle de jeu, dessiné par le moteur du grenier (GR) :
   la salle autour (panorama flou, bougies comme des soleils, l'ombre de quelqu'un), la lumière chaude, la cabine, la petite porte, la flèche, le grand tunnel. */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {}, GR = R.GR, T = R.THREE, PI = Math.PI;
  const M3 = CB.monde = { petit: 0, porte: null, tunnel: null, fleche: null, voisins: new Map() };
  const HEURE = 20.8;

  /* ── la salle autour : un panorama (provisoire, tiré de l'image cible) ; az 0 = -z, derrière la table vue de la salle ── */
  function panorama(im, flou) {
    const c = document.createElement('canvas'), w = c.width = 1536, h = c.height = 768, x = c.getContext('2d');
    x.filter = 'blur(' + flou + 'px) saturate(1.08)'; for (const d of [-1, 0, 1]) x.drawImage(im, d * w, 0, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; return t;
  }
  const versDir = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
  /* les soleils : les points les plus vifs du panorama, les flammes et les lampes */
  function soleils(im, n) {
    const c = document.createElement('canvas'), w = c.width = 192, h = c.height = 96, x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, L = [];
    for (let j = 28; j < 52; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; L.push([d[k] * 2 + d[k + 1] - d[k + 2], i, j]); }
    L.sort((a, b) => b[0] - a[0]);
    const pris = []; for (const [, i, j] of L) { if (pris.length >= n) break; if (pris.every((p) => Math.hypot(Math.min(Math.abs(p[0] - i), w - Math.abs(p[0] - i)), p[1] - j) > 13)) pris.push([i, j]); }
    while (pris.length < n) pris.push([pris.length * 19, 30]);
    return pris.map(([i, j], k) => new T.Vector4(...versDir(((i + .5) / w - .5) * 2 * PI, (.5 - (j + .5) / h) * PI), k * 1.7));
  }
  const FRAG = `precision highp float; uniform sampler2D uA, uB; uniform float uPetit, uTemps; uniform vec4 uS[9]; in vec3 vD; out vec4 s;
const float PI = 3.14159265;
void main(){ vec3 d = normalize(vD); vec2 u = vec2(fract(atan(d.x, -d.z) / (2. * PI) + .5), asin(clamp(d.y, -1., 1.)) / PI + .5);
  vec3 c = mix(texture(uA, u).rgb, texture(uB, u).rgb, uPetit);
  for (int i = 0; i < 9; i++) { float t = max(0., dot(d, uS[i].xyz)); float f = .9 + .1 * sin(uTemps * 3.1 + uS[i].w) * sin(uTemps * 7.3 + uS[i].w * 2.);
    float grand = mix(1., 2., uPetit); c += vec3(1., .66, .3) * f * (pow(t, 5200. / grand) * .45 + pow(t, 500. / grand) * .13 + pow(t, 60.) * .025); }
  /* quelqu'un passe : une tête et des épaules, très floues, qui traversent la salle */
  float cyc = mod(uTemps + 13., 37.);
  if (cyc < 12.) { float q = cyc / 12.; float az = mix(-2.6, 2.6, q); float da = atan(sin(atan(d.x, -d.z) - az), cos(atan(d.x, -d.z) - az)); float el = asin(clamp(d.y, -1., 1.)) - .015 * sin(q * 40.);
    float tete = length(vec2(da * 1.1, el - .34)) - .15; float corps = length(vec2(da * .66, (el + .04) * .9)) - .22; float m = 1. - smoothstep(-.07, .08, min(tete, corps));
    m *= smoothstep(0., .12, q) * (1. - smoothstep(.88, 1., q)); c *= 1. - m * mix(.38, .55, uPetit); }
  s = vec4(c * mix(1.06, 1., uPetit), 1.); }`;
  function ciel(V, im) {
    const u = { uA: { value: panorama(im, .6) }, uB: { value: panorama(im, 2.2) }, uPetit: { value: 0 }, uTemps: V.U.uTemps, uS: { value: soleils(im, 9) }, uInv: { value: new T.Matrix4() }, uCam: { value: new T.Matrix4() } };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: u, depthWrite: false, depthFunc: T.LessEqualDepth,
      vertexShader: 'precision highp float; in vec3 position; uniform mat4 uInv, uCam; out vec3 vD; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); vD = mat3(uCam) * (p.xyz / p.w); gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: FRAG }));
    m.frustumCulled = false; m.renderOrder = 15; m.onBeforeRender = (r, s, c) => { u.uInv.value.copy(c.projectionMatrixInverse); u.uCam.value.copy(c.matrixWorld); u.uPetit.value = M3.petit; };
    V.scene.add(m); M3.ciel = m;
  }

  /* ── le parquet tout en bas, le grand jeu de l'oie, les jouets : ce qu'on voit quand on se penche au bord ── */
  function parquet(V) {
    const c = document.createElement('canvas'), N = c.width = c.height = 1024, x = c.getContext('2d'), h = GR.hasard(23), K = N / 1400;
    x.fillStyle = '#3a1e14'; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 26; i++) for (let j = -1; j < 9; j++) { const y = j * 128 + (i % 3) * 43; x.fillStyle = ['#4a2616', '#55301a', '#3f1f12', '#5e361d'][Math.floor(h() * 4)]; x.fillRect(i * 40, y, 39, 126); x.strokeStyle = 'rgba(255,200,140,.07)'; for (let k = 0; k < 5; k++) { x.beginPath(); const u = i * 40 + h() * 39; x.moveTo(u, y); x.bezierCurveTo(u + 6, y + 40, u - 6, y + 80, u, y + 126); x.stroke(); } }
    const spirale = (cx, cy) => { let a = 0, r = 190 * K; for (let i = 0; i < 70; i++) { const da = 34 * K / r, r2 = r - 34 * K * da / (2 * PI) * 1.9; x.fillStyle = i % 2 ? '#caa266' : '#7a3024'; x.beginPath(); x.arc(cx, cy, r, a, a + da); x.arc(cx, cy, r2 - 36 * K, a + da, a, true); x.fill(); x.strokeStyle = '#e0b354'; x.lineWidth = 2; x.stroke(); a += da; r = r2; if (r < 55 * K) break; } };
    spirale(N / 2 - 30, N / 2 + 190);
    x.fillStyle = '#6d1f2c'; x.fillRect(N * .12, N * .14, N * .26, N * .2); x.strokeStyle = '#d9a94a'; x.lineWidth = 6; x.strokeRect(N * .135, N * .155, N * .23, N * .17);
    const g = x.createRadialGradient(N / 2, N / 2, N * .1, N / 2, N / 2, N * .5); g.addColorStop(0, 'rgba(255,170,80,.14)'); g.addColorStop(.6, 'rgba(0,0,0,.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, N, N);
    x.globalCompositeOperation = 'destination-in'; const m = x.createRadialGradient(N / 2, N / 2, N * .25, N / 2, N / 2, N * .5); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = m; x.fillRect(0, 0, N, N);
    const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4;
    const sol = new T.Mesh(new T.PlaneGeometry(1400, 1400), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); sol.rotation.x = -PI / 2; sol.position.set(0, -.5, 0); sol.renderOrder = 16;
    /* les ombres de la table et de la cabine, et quelques jouets géants */
    const o = document.createElement('canvas'); o.width = o.height = 128; const xo = o.getContext('2d'); xo.filter = 'blur(12px)'; xo.fillStyle = 'rgba(0,0,0,.65)'; xo.fillRect(22, 22, 84, 84);
    const to = new T.CanvasTexture(o), ombre = (w, d, px, pz) => { const q = new T.Mesh(new T.PlaneGeometry(w * 1.5, d * 1.5), new T.MeshBasicMaterial({ map: to, transparent: true, depthWrite: false })); q.rotation.x = -PI / 2; q.position.set(px, .4, pz); q.renderOrder = 17; V.scene.add(q); M3.salle.push(q); };
    M3.salle = [sol]; V.scene.add(sol); ombre(CB.table.l, CB.table.p, 0, 0); ombre(64, 64, CB.table.l / 2 + 31, 0);
    V.lot('cb:jouets', { ombre: false }).mettre('j', { solide: solide((f) => {
      /* un ballon de cirque, des cubes, une pile de livres, une toupie */
      const ballon = (px, pz, r) => { f.sphere(r, { x: px, y: r, z: pz, cotes: 20, etages: 14, couleur: '#f0e2c4', brille: .7 }); for (let i = 0; i < 5; i++) f.sphere(r * 1.005, { x: px, y: r, z: pz, ex: .34, ry: i * PI / 5, cotes: 18, etages: 12, couleur: i % 2 ? '#b8303c' : '#2a4a86', brille: .7 }); };
      ballon(-40, 128, 19); ballon(196, -96, 11);
      [[-238, 0, 60, 34, '#2f7f70'], [-246, 34, 66, 28, '#c98a2e'], [-240, 62, 58, 22, '#b23a48'], [-205, 0, 118, 26, '#3d5a9a']].forEach(([px, y, pz, c, k], i) => { f.boite(c, c, c, { x: px, y, z: pz, ry: i * .4, couleur: k, biseau: 3 }); f.boite(c * .62, c * .62, c + .6, { x: px, y: y + c * .19, z: pz, ry: i * .4, couleur: '#f0e2c4' }); });
      let y = 0; for (let i = 0; i < 5; i++) { const ht = 9 + (i * 5 % 7); f.boite(54 - i * 4, ht, 38 - i * 2, { x: 30, y, z: -150, ry: (i % 2 ? .18 : -.12) * (i + 1) * .5, couleur: ['#7a2f3a', '#2f5a6a', '#8a6a2e', '#3f5a3a', '#5a3a6a'][i], biseau: 1.5 }); f.boite(52 - i * 4, ht - 3, 36 - i * 2 + .8, { x: 30.8, y: y + 1.5, z: -150, ry: (i % 2 ? .18 : -.12) * (i + 1) * .5, couleur: '#f0e2c4' }); y += ht; }
      f.tour([[0, 0], [9, 11], [13, 15], [9, 18], [2, 20], [2, 28], [0, 28]], { x: 70, z: 132, cotes: 18, couleur: '#d04a3a', brille: .8 }); f.tore(12.8, 1, { x: 70, y: 15, z: 132, couleur: '#e8c46a', cotes: 20 });
    }) });
  }

  /* ── les bougies géantes, la guirlande, les halos, la poussière dans la lumière ── */
  const BOUGIES = [[-215, -120, 142], [-262, 95, 112], [250, -130, 128], [-40, -215, 158], [175, 175, 100]];
  const guirlande = (() => { const L = [], cables = [[[-215, 158, -120], [-40, 174, -215], 26], [[-40, 174, -215], [250, 144, -130], 30], [[-262, 128, 95], [-215, 158, -120], 24]]; for (const [a, b, fl] of cables) for (let i = 1; i < 14; i++) { const u = i / 14; L.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * PI) * fl, a[2] + (b[2] - a[2]) * u, i]); } return { L, cables }; })();
  function lueurs(V) {
    V.lot('cb:bougies', { ombre: false }).mettre('b', { solide: solide((f) => {
      for (const [x, z, h] of BOUGIES) { f.tour([[17, 0], [14, 4], [5, 8], [3.4, h - 52], [9, h - 46], [11, h - 42], [0, h - 42]], { x, z, cotes: 14, couleur: '#c99a44', brille: .9 }); f.cylindre(7, 7.4, 36, { x, y: h - 42, z, cotes: 16, couleur: '#f3e2bc', lueur: .32 }); for (let i = 0; i < 5; i++) f.sphere(1.7, { cotes: 6, etages: 4, x: x + Math.cos(i * 1.9) * 7, y: h - 9 - (i * 7 % 11), z: z + Math.sin(i * 1.9) * 7, ey: 2.4, couleur: '#f8ead0', lueur: .35 }); f.barre([x, h - 6, z], [x, h - 2, z], .5, { couleur: '#2a1a14' }); f.sphere(3, { cotes: 9, etages: 6, x, y: h + 2.4, z, ey: 2, couleur: '#ffd27a', lueur: 1 }); }
      for (const [a, b, fl] of guirlande.cables) { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(u * PI) * fl, a[2] + (b[2] - a[2]) * u]); } f.tube(pts, .5, { cotes: 3, couleur: '#3a2a22' }); }
      for (const [x, y, z, i] of guirlande.L) { f.cylindre(.9, .9, 1.4, { cotes: 6, x, y: y - 2, z, couleur: '#6a5a3a' }); f.sphere(2.1, { cotes: 7, etages: 4, x, y: y - 3.6, z, couleur: ['#ffd27a', '#ffb060', '#ffe6a8'][i % 3], lueur: 1 }); }
    }) });
    const pts = [], tailles = [], cols = [];
    const p = (x, y, z, t, c) => { pts.push(x, y, z); tailles.push(t); cols.push(...c); };
    for (const [x, z, h] of BOUGIES) { p(x, h + 3, z, 52, [1, .58, .22, .55]); p(x, h + 3, z, 15, [1, .85, .5, .8]); }
    for (const [x, y, z, i] of guirlande.L) p(x, y - 3.6, z, 14, i % 3 === 1 ? [1, .55, .25, .5] : [1, .74, .38, .5]);
    const h = GR.hasard(61); for (let i = 0; i < 420; i++) p(-125 + h() * 250, 77.5 + h() * h() * 34, -68 + h() * 136, .16 + h() * .3, [1, .84, .55, -.75]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setAttribute('taille', new T.Float32BufferAttribute(tailles, 1)); g.setAttribute('teinte', new T.Float32BufferAttribute(cols, 4));
    const u = { uTemps: V.U.uTemps, uPx: { value: 800 }, uPetit: { value: 0 } };
    const m = new T.Points(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
      vertexShader: 'precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform float uTemps, uPx, uPetit; in vec3 position; in float taille; in vec4 teinte; out vec4 vC; out float vM; void main(){ vec3 p = position; float a = teinte.a; if (a < 0.) { float f = position.x * 1.7 + position.z * 2.3; p += vec3(sin(uTemps * .21 + f) * 2.2, sin(uTemps * .13 + f * 1.7) * 1.6, cos(uTemps * .17 + f) * 2.2); a = -a * uPetit * (.55 + .45 * sin(uTemps * .8 + f)); } vec4 c = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * c; float s = taille * uPx / max(1., -c.z); vM = teinte.a < 0. ? 1. : 0.; gl_PointSize = clamp(s, 1., 190.); vC = vec4(teinte.rgb, a * (teinte.a < 0. ? smoothstep(1.5, 6., -c.z) : 1.)); }',
      fragmentShader: 'precision highp float; in vec4 vC; in float vM; out vec4 s; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float a = vM > .5 ? 1. - smoothstep(.3, 1., r) : (1. - r) * (1. - r) * .75 + (1. - smoothstep(.34, .4, r)) * .2; s = vec4(vC.rgb, vC.a * a); }' }));
    m.frustumCulled = false; m.renderOrder = 25; m.onBeforeRender = (r, sc, c) => { u.uPx.value = V.U.uEcran.value.y * c.projectionMatrix.elements[5] / 2; u.uPetit.value = M3.petit; };
    V.scene.add(m);
  }

  /* ── la lumière de la salle de jeu, le soir ── */
  function lumiere(V) {
    const U = V.U, regler = V.regler.bind(V), ton = (u, a) => u.value.set(a[0], a[1], a[2]);
    const L = [[-70, 132, 55, 150, [1, .62, .28], .6], [80, 124, -35, 140, [1, .52, .22], .6], [10, 196, 25, 270, [.86, .8, .92], .22], [138, 112, 30, 90, [1, .6, .3], .7], [-108, 94, -10, 70, [1, .66, .34], .6]];
    const appliquer = () => {
      const p = M3.petit;
      ton(U.uTonJour, p ? [.52, .45, .5] : [.7, .53, .4]); ton(U.uTonOmbre, p ? [.29, .26, .41] : [.31, .24, .36]); ton(U.uTonSoleil, [.5, .33, .2]); ton(U.uFond, [.1, .07, .1]); U.uNuit.value = .8;
      if (U.uMain) U.uMain.value = p ? 1 : .35;
    };
    V.regler = (o) => { regler({ heure: HEURE, saison: o && o.saison }); appliquer(); };
    /* entre les rails : deux lampes rasantes de part et d'autre de la voie, entre les roues */
    M3.lampes = (v) => { const rail = v && v.id === 'rails'; L.forEach(([x, y, z, r, c, f], i) => Object.assign(V.lampes[i], { x, y, z, r, c, f }));
      if (rail) { const o = v.oeil, dx = v.regard[0] - o[0], dz = v.regard[2] - o[2], l = Math.hypot(dx, dz) || 1; [[-1, 9, [1, .62, .26]], [1, 16, [.55, .7, 1]]].forEach(([s, d, c], k) => Object.assign(V.lampes[k], { x: o[0] + dx / l * d - dz / l * s * 7, y: o[1] + .3, z: o[2] + dz / l * d + dx / l * s * 7, r: 17, c, f: 1.5 })); }
      V.regler({}); };
    M3.eclairer = () => { appliquer(); V.perdreTout(); };
    V.lampes.forEach((l, i) => { const [x, y, z, r, c, f] = L[i]; Object.assign(l, { x, y, z, r, c, f, toujours: 1 }); });
    V.regler({});
  }

  /* ── ce qui n'est pas la table s'efface ── */
  const nettoyes = new WeakSet();
  /* la cascade qui tombait du bord du grenier n'a plus de bord : la table élargie la cache, avec son seau */
  const garde = (n) => !(CB.table.l > 240 && n === 'seaux:table') && (n === 'piece:table' || /:table/.test(n) || /^cb/.test(n));
  function trier(V) {
    for (const [n, l] of V.lots) { if (nettoyes.has(l) || garde(n)) continue; nettoyes.add(l); l.o = Object.assign({}, l.o, { visible: () => false }); V.sceneOmbre.remove(l.ombre, l.soupleOmbre); V.ombresSales = true; }
  }
  function effacer(V) { /* la poussière dorée, le rai de la lucarne, le tapis, les affiches des murs du grenier */
    for (const m of V.scene.children) { const q = m.geometry && m.geometry.attributes; if (!q || !q.lieu || !q.reste) continue; const a = q.lieu.array; for (let i = 0; i < m.geometry.instanceCount; i++) if (Math.abs(a[i * 4]) > 122 || Math.abs(a[i * 4 + 2]) > 67) a[i * 4 + 1] = -900; q.lieu.needsUpdate = true; }
    for (const m of V.scene.children) {
      const f = m.material && m.material.fragmentShader || '';
      if (m.isPoints || f.includes('mix(.075, .035')) { m.layers.set(5); continue; }
      const g = m.geometry; if (!g || !g.attributes.position || !m.isMesh || g.attributes.os) continue;
      g.computeBoundingBox(); const b = g.boundingBox; if (b.min.z > 90 && b.max.y < 40 || CB.table.l > 240 && b.max.z > 80 && b.max.z < 110 && b.min.y < 5 && b.max.y > 60 && b.max.x - b.min.x < 60) m.layers.set(5);
    }
  }

  /* ── les modèles ── */
  const LAITON = '#d9a94a', BOIS = '#7a4327', SOMBRE = '#3c2018', VELOURS = '#93203a', VELOURS2 = '#6d1330';
  const solide = (fn) => CB.solide(fn);
  /* la cabine : 60 × 60 × 205, le rideau vers +z ; la petite porte sur la face -x, à la hauteur de la table */
  const cabine = (yp) => solide((f) => {
    f.boite(64, 4, 64, { couleur: SOMBRE });
    for (const x of [-29, 29]) for (const z of [-29, 29]) f.cylindre(2.6, 2.6, 196, { x, z, y: 3, cotes: 8, couleur: BOIS, motif: 'boisy' });
    f.boite(57, 192, 2, { z: -29, y: 4, couleur: BOIS, motif: 'lambris' }); f.boite(2, 192, 57, { x: 29, y: 4, couleur: BOIS, motif: 'lambris' }); f.boite(2, 192, 57, { x: -29, y: 4, couleur: BOIS, motif: 'lambris' });
    f.boite(68, 7, 68, { y: 196, couleur: '#233a63' }); f.boite(70, 2, 70, { y: 203, couleur: LAITON, brille: .6 });
    f.cylindre(22, 30, 9, { y: 205, cotes: 16, couleur: '#233a63' }); f.sphere(7, { y: 220, couleur: '#ffd27a', lueur: 1 }); f.cylindre(3, 3, 4, { y: 212, couleur: LAITON, brille: .6 });
    for (let i = -3; i <= 3; i++) f.sphere(1.5, { x: i * 9.4, y: 199.5, z: 34.5, couleur: '#ffd27a', lueur: 1 });
    f.cylindre(1.1, 1.1, 62, { axe: 'x', y: 186, z: 30, couleur: LAITON, brille: .7 });
    for (let i = 0; i < 15; i++) { const x = -26 + i * 3.75, k = i % 2; if (i > 10) continue; f.cylindre(2.6, 3, 162, { x, y: 22, z: 29 + k * 2.2, cotes: 8, couleur: k ? VELOURS : VELOURS2, trait: false }); for (let j = 0; j < 2; j++) f.cylindre(.5, .3, 5, { x: x + j * 2 - 1, y: 17, z: 30 + k * 2, cotes: 4, couleur: LAITON, trait: false }); }
    for (let i = 11; i < 15; i++) f.cylindre(2, 4.4, 150, { x: -20 + i * 3.4, y: 34, z: 30 + (i % 2) * 2, cotes: 8, couleur: i % 2 ? VELOURS : VELOURS2, trait: false });
    /* la petite porte, vue d'en bas : perron, cadre de laiton, voûte, lanterne, et le bas du rideau qui pend au-dessus */
    const x = -30.4, y = yp;
    f.boite(4.4, .5, 8.4, { x: x - 1.8, y, couleur: '#b9a48a', biseau: .2 }); f.boite(2.6, .5, 6.6, { x: x - 1, y: y + .5, couleur: '#c9b79a', biseau: .2 });
    f.boite(2.6, .14, 4.4, { x: x - 5.6, y: y + .02, couleur: '#a8603a' }); f.boite(1.8, .16, 3.6, { x: x - 5.6, y: y + .02, couleur: '#c98a4e' });
    for (const s of [-1, 1]) { const pz = s * 5.6; f.tour([[.75, 0], [1.05, 1.5], [1.2, 1.5], [1.2, 1.8], [0, 1.8]], { x: x - 2.2, y, z: pz, cotes: 12, couleur: '#b8643c' }); f.sphere(1.3, { x: x - 2.2, y: y + 2.9, z: pz, bosses: .9, couleur: '#4c8a46' }); for (let i = 0; i < 6; i++) f.sphere(.3, { x: x - 2.2 + Math.cos(i * 2.2) * 1.1, y: y + 2.7 + (i % 3) * .55, z: pz + Math.sin(i * 2.2) * 1.1, couleur: i % 2 ? '#f4c04a' : '#e8606a', lueur: .25 }); }
    f.boite(.8, 6.4, 6, { x, y: y + 1, couleur: LAITON, brille: .6 }); f.cylindre(3, 3, .8, { axe: 'x', x, y: y + 7.4, couleur: LAITON, brille: .6, cotes: 18 });
    f.boite(.6, 5.8, 4.6, { x: x - .45, y: y + 1, couleur: '#2f6b5c', motif: 'boisy' }); f.cylindre(2.3, 2.3, .6, { axe: 'x', x: x - .45, y: y + 6.8, couleur: '#2f6b5c', cotes: 18 });
    f.sphere(.34, { x: x - .95, y: y + 3.8, z: 1.4, couleur: '#ffd27a', brille: 1 }); f.cylindre(1, 1, .3, { axe: 'x', x: x - .85, y: y + 6.3, couleur: '#ffd9a0', lueur: 1, cotes: 14 });
    f.barre([x, y + 10, 4.6], [x - 2.4, y + 9.4, 4.6], .2, { couleur: SOMBRE }); f.sphere(.75, { x: x - 2.4, y: y + 8.4, z: 4.6, couleur: '#ffcf70', lueur: 1 });
    for (let i = 0; i < 17; i++) { const z = -16 + i * 2; f.cylindre(.5, .25, 4.5 + (i * 7 % 5), { x: x - .3, y: y + 14 - (i * 7 % 5), z, cotes: 5, couleur: i % 3 ? VELOURS : LAITON, souple: .2, trait: false }); }
    f.boite(1.4, 20, 36, { x: x + .4, y: y + 18, couleur: VELOURS2, trait: false });
  });
  /* la flèche peinte : elle pointe vers +x ; un dessin dessus, une petite porte et un bonhomme qui grandit */
  const fleche = () => solide((f) => {
    f.cylindre(.34, .42, 6, { couleur: BOIS, cotes: 8, motif: 'boisy' }); f.sphere(.55, { y: 6.2, couleur: LAITON, brille: .8 });
    f.prisme([[-3.6, 0], [2.4, 0], [4.6, 1.5], [2.4, 3], [-3.6, 3]], .5, { y: 3.4, couleur: '#f6e3b4', lueur: .25 });
    for (const s of [1, -1]) {
      const z = s * .32;
      f.boite(.9, 1.5, .1, { x: 1.4, y: 3.9, z, couleur: '#2f6b5c' }); f.cylindre(.45, .45, .1, { axe: 'z', x: 1.4, y: 5.4, z, couleur: '#2f6b5c', cotes: 12 });
      [[-2.6, .6], [-1.5, 1], [-.1, 1.5]].forEach(([x, k]) => { f.sphere(.24 * k, { x, y: 4 + 1.15 * k, z, couleur: '#93203a', trait: false }); f.cylindre(.12 * k, .34 * k, .8 * k, { x, y: 4, z, couleur: '#93203a', trait: false }); });
    }
  });
  /* le grand tunnel : une malle entrouverte au bord de la table, une voûte de pierre ; c'est par là que le train partira un jour */
  const tunnel = () => solide((f) => {
    f.boite(3, 15, 20, { x: -4.5, couleur: '#3f7f78', motif: 'boisz', biseau: .6 });
    for (const z of [-8, 8]) { f.boite(3.4, 15.4, 1.2, { x: -4.5, z, couleur: LAITON, brille: .6 }); f.boite(5, 8, 3, { x: -1, z, couleur: '#a9a0a8', motif: 'pierre' }); }
    for (let i = 0; i <= 10; i++) { const a = -PI / 2 + i * PI / 10; f.boite(5, 2.6, 2.9, { x: -1, y: 7 + Math.cos(a) * 6.6 - 1.3, z: Math.sin(a) * 6.6, rx: a, couleur: i % 2 ? '#a9a0a8' : '#c2b8ac', biseau: .3 }); }
    f.boite(.4, 12, 11, { x: -2.6, couleur: '#0d0a18', trait: false }); f.sphere(.8, { x: 1.9, y: 15, couleur: '#ffcf70', lueur: 1 }); f.cylindre(1, 1, .4, { x: 1.9, y: 15.6, couleur: SOMBRE });
  });

  /* la table de la pièce (cm) ; le réseau du grenier (240 × 130) reste tel quel au milieu, une bordure décorée fait le reste.
     echelle : centimètres de la pièce pour un du grenier (1 : la même maquette). */
  CB.table = Object.assign({ l: 350, p: 206, echelle: 1 }, CB.table);
  const bordure = (L, P) => solide((f) => {
    const h = GR.hasard(131), X = L / 2, Z = P / 2, x0 = 120, z0 = 65, BOIS = '#7a4327', MOUSSE = ['#7f9a55', '#8ea862', '#6f8a4c'];
    /* quatre plateaux, un peu plus bas que le réseau */
    for (const s of [-1, 1]) { f.boite(L, 5, Z - z0, { x: 0, y: 70.6, z: s * (z0 + Z) / 2, couleur: '#ddd2c2' }); f.boite(X - x0, 5, z0 * 2, { x: s * (x0 + X) / 2, y: 70.6, z: 0, couleur: '#ddd2c2' }); }
    /* la margelle de bois, son jonc de laiton, les coins et quatre pieds */
    for (const s of [-1, 1]) { f.boite(L + 7, 8, 5, { x: 0, y: 69, z: s * (Z + 1), couleur: BOIS, motif: 'boisx', biseau: 1 }); f.boite(5, 8, P + 7, { x: s * (X + 1), y: 69, z: 0, couleur: BOIS, motif: 'boisz', biseau: 1 }); f.barre([-X, 77, s * (Z + 1)], [X, 77, s * (Z + 1)], .6, { cotes: 8, couleur: '#d9a94a', brille: .9 }); f.barre([s * (X + 1), 77, -Z], [s * (X + 1), 77, Z], .6, { cotes: 8, couleur: '#d9a94a', brille: .9 }); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { f.sphere(3.2, { x: sx * (X + 1), y: 77.6, z: sz * (Z + 1), couleur: '#d9a94a', brille: 1, cotes: 14 }); f.cylindre(3.2, 5, 69, { x: sx * (X - 7), z: sz * (Z - 7), cotes: 12, couleur: BOIS, motif: 'boisy' }); }
    /* un chemin de gravier qui fait le tour, des bancs de mousse, des fleurs, une barrière blanche */
    const gx = (x0 + X) / 2, gz = (z0 + Z) / 2;
    for (let i = 0; i < 220; i++) { const u = h() * 4 | 0, v = h() * 2 - 1, x = u < 2 ? v * gx : (u === 2 ? -gx : gx) + (h() - .5) * 7, z = u < 2 ? (u ? gz : -gz) + (h() - .5) * 7 : v * gz; f.sphere(.7 + h() * .8, { x, y: 75.5, z, ey: .45, cotes: 5, etages: 3, couleur: ['#c9b79a', '#b5a58e', '#e2d4bc'][i % 3], trait: false }); }
    for (let i = 0; i < 80; i++) { const u = h() * 4 | 0, v = h() * 2 - 1, r = h() < .5 ? .15 : .85, x = u < 2 ? v * (X - 6) : (u === 2 ? -1 : 1) * (x0 + 5 + r * (X - x0 - 11)), z = u < 2 ? (u ? 1 : -1) * (z0 + 5 + r * (Z - z0 - 11)) : v * (Z - 6); if (x > X - 26 && Math.abs(z) < 60) continue;
      f.sphere(2 + h() * 3, { x, y: 75.4, z, ey: .38, bosses: .8, cotes: 8, etages: 4, couleur: MOUSSE[i % 3], trait: false });
      if (i % 3 === 0) for (let k = 0; k < 3; k++) { const fx = x + (h() - .5) * 5, fz = z + (h() - .5) * 5; f.barre([fx, 75.6, fz], [fx, 78.4, fz], .18, { cotes: 3, couleur: '#4f8f4a', trait: false, brille: .02 }); f.sphere(.75, { x: fx, y: 78.6, z: fz, cotes: 6, etages: 4, couleur: ['#f4c04a', '#fff0da', '#d8506a'][k], trait: false }); } }
    for (const s of [-1, 1]) for (let x = -X + 9; x < X - 10; x += 7) { if (Math.abs(x % 70) < 12) continue; f.boite(1, 4.5, 1, { x, y: 75.5, z: s * (Z - 4), couleur: '#f0e2c4' }); f.boite(7, .8, .5, { x: x + 3.5, y: 78, z: s * (Z - 4), couleur: '#f0e2c4' }); }
  });
  /* où poser : une place libre près d'un bord (ni voie, ni objet) */
  M3.donnees = (M, V) => {
    const S = M.supports.table, sx = Math.max(S.l, CB.table.l) / 2, sz = Math.max(S.p, CB.table.p) / 2, x0 = S.x - sx, x1 = S.x + sx, z0 = S.z - sz, z1 = S.z + sz, Y = S.y, rel = M._relief;
    const dessus = (x, z) => Math.abs(x - S.x) <= S.l / 2 && Math.abs(z - S.z) <= S.p / 2;
    const sol = (x, z) => (!dessus(x, z) ? Y - .4 : rel ? rel.hauteur('table', x, z) : Y), eau = (x, z) => (rel && dessus(x, z) ? rel.eau('table', x, z) : null);
    const objets = Object.values(M.objets).filter((o) => o.support === 'table').map((o) => {
      const s = GR.solide(o.modele, null, o.options); if (!s) return null; const m = GR.matrice({ x: o.x, y: o.y, z: o.z, rx: o.rx, ry: o.ry, rz: o.rz, ech: o.ech || 1 }), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
      for (let i = 0; i < 8; i++) { const p = [i & 1 ? s.boite.max[0] : s.boite.min[0], i & 2 ? s.boite.max[1] : s.boite.min[1], i & 4 ? s.boite.max[2] : s.boite.min[2]]; for (let k = 0; k < 3; k++) { const v = m[k * 4] * p[0] + m[k * 4 + 1] * p[1] + m[k * 4 + 2] * p[2] + m[k * 4 + 3]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; } }
      return { id: o.id, modele: o.modele, x: o.x, y: o.y, z: o.z, ry: o.ry || 0, boite: { min, max } };
    }).filter(Boolean);
    const voies = Object.values(M.voies).map((v) => ({ pts: v.pts.filter((p) => p[0] >= x0 && p[0] <= x1 && p[2] >= z0 && p[2] <= z1 && p[1] >= Y - 8 && p[1] < Y + 60) })).filter((v) => v.pts.length > 2);
    const semis = []; for (const [n, l] of V.lots) if (n.startsWith('semis:table')) for (const e of l.contenu.values()) { const b = e.solide.boite, m = e.m; if (b.max[1] * Math.hypot(m[4], m[5], m[6]) < 2.6) continue; const x = m[3], y = m[7], z = m[11], r = .8; semis.push({ min: [x - r, y, z - r], max: [x + r, y + b.max[1] * m[5], z + r] }); }
    return { semis, objets, voies, sol, eau, table: { x0, x1, z0, z1, y: Y } };
  };
  M3.libre = libre;
  function libre(D, x, z, rx, rz) {
    return !D.voies.some((v) => v.pts.some((p) => Math.abs(p[0] - x) < rx + 3 && Math.abs(p[2] - z) < rz + 3)) && !D.objets.some((o) => o.boite.max[0] > x - rx && o.boite.min[0] < x + rx && o.boite.max[2] > z - rz && o.boite.min[2] < z + rz && o.boite.max[1] - o.boite.min[1] > .8) && D.eau(x, z) == null;
  }
  const chercher = (D, x, zs, rx, rz) => { for (const z of zs) if (libre(D, x, z, rx, rz)) return { x, y: D.sol(x, z), z }; return { x, y: D.sol(x, zs[0]), z: zs[0] }; };
  /* (re)pose la porte, le tunnel et la flèche d'après le réseau du moment */
  M3.placer = (V, D) => {
    const t = D.table; V.lot('cb:bordure').mettre('b', { solide: bordure(t.x1 - t.x0, t.z1 - t.z0) });
    const ZS = [12, 2, 22, -8, 32, -18, 40, -28, 46, -38];
    const porte = chercher(D, t.x1 - 3.5, ZS, 4, 6), zt = [-10, 5, -24, 20, -38, 35, -48, 48, -2, 12, -17, 28];
    /* la malle veut du plat devant elle : la bretelle ne traverse pas la montagne */
    const bosse = (z) => { let m = 0; for (let x = t.x0 + 2; x < t.x0 + 48; x += 4) for (const dz of [-9, -4, 0, 4, 9]) m = Math.max(m, D.sol(x, z + dz) - t.y); return m; };
    const tun = chercher(D, t.x0 + 6, zt.map((z, i) => [z, bosse(z) + i * .25]).sort((a, b) => a[1] - b[1]).map((a) => a[0]), 6, 11);
    M3.porte = { x: t.x1 - .4, y: porte.y, z: porte.z }; M3.tunnel = { x: tun.x, y: tun.y, z: tun.z };
    V.lot('cb:cabine', { ombre: false }).mettre('cabine', { solide: cabine(porte.y), m: GR.matrice({ x: t.x1 + 31, y: 0, z: porte.z }) });
    V.lot('cb:tunnel').mettre('tunnel', { solide: tunnel(), m: GR.matrice({ x: tun.x, y: tun.y, z: tun.z }) });
    CB.convoi.raccorder(D, M3.tunnel); V.lot('cb:bretelle', { ombre: false }).mettre('r', { solide: CB.convoi.rails() });
    const gare = D.objets.find((o) => /gare/.test(o.modele)), c = gare ? [gare.x, gare.z] : [t.x1 - 40, porte.z];
    let f = null;
    for (const r of [15, 19, 24, 11, 30, 38]) { for (const a of [.6, -.6, 1.2, -1.2, 0, 2, -2, 2.8]) { const x = c[0] + Math.sin(a) * r, z = c[1] + Math.cos(a) * r; if (x > t.x0 + 6 && x < t.x1 - 12 && z > t.z0 + 5 && z < t.z1 - 5 && libre(D, x, z, 4, 3)) { f = { x, z, y: D.sol(x, z) }; break; } } if (f) break; }
    f = f || { x: t.x1 - 14, z: porte.z, y: D.sol(t.x1 - 14, porte.z) };
    M3.fleche = f; const ry = Math.atan2(-(M3.porte.z - f.z), M3.porte.x - f.x);
    V.lot('cb:fleche').mettre('fleche', { solide: fleche(), m: GR.matrice({ x: f.x, y: f.y, z: f.z, ry }) });
    V.ombresSales = true;
  };

  /* les habitants de carton : on note où ils sont, pour qu'ils puissent saluer */
  function espionner(V) {
    const C = V.cartons; if (!C) return; const mettre = C.mettre.bind(C), bouger = C.bouger.bind(C), oter = C.oter.bind(C);
    C.mettre = (k, q) => { if (Math.abs(q.x) > 122 || Math.abs(q.z) > 67 || q.y < 66) return; /* le reste du grenier n'est pas là */ if (q.type !== 'affiche') M3.voisins.set(k, { x: q.x, y: q.y, z: q.z, s: 0, nom: q.nom, h: q.h || 4 }); mettre(k, q); };
    C.bouger = (k, q) => { const o = M3.voisins.get(k); if (o && q.x != null) { o.x = q.x; o.y = q.y; o.z = q.z; } bouger(k, q); };
    C.oter = (k) => { M3.voisins.delete(k); oter(k); };
  }
  /* saluer : ceux qui sont à moins de r de p sautillent d'autant plus qu'ils sont près */
  M3.saluer = (V, p, r) => { for (const [k, o] of M3.voisins) { const d = p ? Math.hypot(o.x - p.x, o.z - p.z) : 1e9, s = d < r ? Math.round(10 * Math.min(1, 1.4 - d / r)) / 10 : 0; if (s !== o.s) { o.s = s; V.cartons.bouger(k, { saute: s }); } } };

  /* vu de biais, le coq du clocher faisait un croissant : ici il a un corps, une tête, une crête et sa flèche */
  const clocher = GR.modeles && GR.modeles.clocher;
  if (clocher && clocher.parties && clocher.parties.coq) clocher.parties.coq.fabrique = (f) => {
    const OR = '#d9a23a', NUIT = '#2a1c2e';
    f.boite(.12, .8, .12, { y: -.8, couleur: NUIT }); f.barre([-1.9, -.2, 0], [1.9, -.2, 0], .09, { couleur: NUIT }); f.prisme([[1.9, -.55], [2.5, -.2], [1.9, .15]], .15, { couleur: OR });
    f.sphere(.72, { y: .55, ex: 1.25, cotes: 10, etages: 6, couleur: OR }); f.sphere(.42, { x: .85, y: 1.35, cotes: 8, etages: 5, couleur: OR }); f.barre([.5, .8, 0], [.85, 1.3, 0], .28, { couleur: OR });
    f.sphere(.2, { x: .8, y: 1.82, ex: 1.6, couleur: '#c23a34' }); f.prisme([[1.22, 1.22], [1.65, 1.36], [1.22, 1.5]], .16, { couleur: '#e8742c' });
    for (const [a, c] of [[.15, '#c23a34'], [.55, OR], [.95, '#2f7f70']]) f.barre([-.7, .7, 0], [-.7 - Math.cos(a) * 1.1, .7 + Math.sin(a) * 1.2, 0], .2, { r2: .04, couleur: c });
    for (const z of [-.25, .25]) f.barre([0, .1, z], [0, -.15, z], .07, { couleur: '#e8742c' });
  };

  (GR.etapesRendu = GR.etapesRendu || []).push({ nom: 'La salle de jeu', rang: 6, fn: async (V) => {
    espionner(V);
    const im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = CB.ENV || 'ciel-salle.webp'; });
    if (GR.optRendu && GR.optRendu.alpha) { /* posé sur l'image du manoir : pas de salle à dessiner */ } else { if (im) ciel(V, im); parquet(V); }
    V.passes.trait = false; lumiere(V); lueurs(V);
    V.chaqueImage.push(() => trier(V));
    M3.effacer = () => effacer(V);
  } });
})(typeof window !== 'undefined' ? window : globalThis);

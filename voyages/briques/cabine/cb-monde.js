/* cabine · ce que le petit monde doit à la salle de jeu, dessiné par le moteur du grenier (GR) :
   la salle autour (panorama flou, bougies comme des soleils, l'ombre de quelqu'un), la lumière chaude, la cabine, la petite porte, la flèche, le grand tunnel. */
(function (R) {
  'use strict';
  const CB = R.CB = R.CB || {}, GR = R.GR, T = R.THREE, PI = Math.PI;
  const M3 = CB.monde = { petit: 0, porte: null, tunnel: null, fleche: null, voisins: new Map() };
  const HEURE = 20.8;

  /* ── la salle autour ── */
  function panorama(im, flou) {
    const c = document.createElement('canvas'), w = c.width = 768, h = c.height = 384, x = c.getContext('2d');
    x.filter = 'blur(' + flou + 'px) saturate(1.15) brightness(1.06)'; for (const d of [-1, 0, 1]) x.drawImage(im, d * w, 0, w, h);
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; return t;
  }
  /* les soleils : les points les plus vifs du panorama, les flammes */
  function soleils(im, n) {
    const c = document.createElement('canvas'), w = c.width = 64, h = c.height = 32, x = c.getContext('2d'); x.drawImage(im, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, L = [];
    for (let j = 7; j < 20; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; L.push([d[k] * 2 + d[k + 1] - d[k + 2] * 1.5, i, j]); }
    L.sort((a, b) => b[0] - a[0]);
    const pris = []; for (const [, i, j] of L) { if (pris.length >= n) break; if (pris.every((p) => Math.min(Math.abs(p[0] - i), w - Math.abs(p[0] - i)) > 6)) pris.push([i, j]); }
    while (pris.length < n) pris.push([pris.length * 11, 9]);
    return pris.map(([i, j], k) => { const a = ((i + .5) / w - .5) * 2 * PI, e = (.5 - (j + .5) / h) * PI; return new T.Vector4(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e), k * 1.7); });
  }
  const FRAG = `precision highp float; uniform sampler2D uA, uB; uniform float uPetit, uTemps; uniform vec4 uS[7]; uniform float uTour; in vec3 vD; out vec4 s;
const float PI = 3.14159265;
void main(){ vec3 d = normalize(vD); vec2 u = vec2(fract(atan(d.x, d.z) / (2. * PI) + .5 + uTour), asin(clamp(d.y, -1., 1.)) / PI + .5);
  vec3 c = mix(texture(uA, u).rgb, texture(uB, u).rgb, uPetit);
  float a = uTour * 2. * PI; vec3 r = vec3(d.x * cos(a) + d.z * sin(a), d.y, -d.x * sin(a) + d.z * cos(a));
  for (int i = 0; i < 7; i++) { float t = max(0., dot(r, uS[i].xyz)); float f = .93 + .07 * sin(uTemps * 3.1 + uS[i].w) * sin(uTemps * 7.3 + uS[i].w * 2.);
    float grand = mix(1., 2.2, uPetit);
    c += vec3(1., .62, .26) * f * (pow(t, 2600. / grand) * .75 + pow(t, 220. / grand) * .22 + pow(t, 30.) * .035); }
  /* quelqu'un passe : une tête et des épaules, très floues, qui traversent la salle */
  float cyc = mod(uTemps + 13., 31.);
  if (cyc < 11.) { float q = cyc / 11.; float az = mix(-2.4, 2.4, q) + 2.4; float da = atan(sin(atan(d.x, -d.z) - az + 2.4), cos(atan(d.x, -d.z) - az + 2.4)); float el = asin(clamp(d.y, -1., 1.)) - .015 * sin(q * 40.);
    float tete = length(vec2(da * 1.1, el - .36)) - .17; float corps = length(vec2(da * .62, (el + .06) * .9)) - .24; float m = 1. - smoothstep(-.09, .11, min(tete, corps));
    m *= smoothstep(0., .12, q) * (1. - smoothstep(.88, 1., q)); c *= 1. - m * mix(.42, .6, uPetit); }
  c *= 1. - .25 * smoothstep(.1, -.9, d.y);
  s = vec4(c, 1.); }`;
  function ciel(V, im) {
    const u = { uA: { value: panorama(im, 2.2) }, uB: { value: panorama(im, 5) }, uPetit: { value: 0 }, uTemps: V.U.uTemps, uS: { value: soleils(im, 7) }, uTour: { value: -.24 }, uInv: { value: new T.Matrix4() }, uCam: { value: new T.Matrix4() } };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.RawShaderMaterial({ glslVersion: T.GLSL3, uniforms: u, depthWrite: false, depthFunc: T.LessEqualDepth,
      vertexShader: 'precision highp float; in vec3 position; uniform mat4 uInv, uCam; out vec3 vD; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); vD = mat3(uCam) * (p.xyz / p.w); gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: FRAG }));
    m.frustumCulled = false; m.renderOrder = 15; m.onBeforeRender = (r, s, c) => { u.uInv.value.copy(c.projectionMatrixInverse); u.uCam.value.copy(c.matrixWorld); u.uPetit.value = M3.petit; };
    V.scene.add(m); M3.ciel = m;
  }

  /* ── la lumière de la salle de jeu, le soir ── */
  function lumiere(V) {
    const U = V.U, regler = V.regler.bind(V), ton = (u, a) => u.value.set(a[0], a[1], a[2]);
    const L = [[-70, 132, 55, 140, [1, .62, .28], .55], [80, 124, -35, 130, [1, .52, .22], .55], [10, 196, 25, 270, [.86, .82, .9], .22], [138, 112, 30, 90, [1, .6, .3], .7], [-108, 94, -10, 70, [1, .66, .34], .6]];
    const appliquer = () => { ton(U.uTonJour, [.47, .44, .52]); ton(U.uTonOmbre, [.22, .23, .45]); ton(U.uTonSoleil, [.46, .32, .21]); ton(U.uFond, [.1, .07, .1]); U.uNuit.value = .8; };
    V.regler = (o) => { regler({ heure: HEURE, saison: o && o.saison }); appliquer(); };
    V.lampes.forEach((l, i) => { const [x, y, z, r, c, f] = L[i]; Object.assign(l, { x, y, z, r, c, f, toujours: 1 }); });
    V.regler({});
  }

  /* ── ce qui n'est pas la table s'efface ── */
  const nettoyes = new WeakSet();
  const garde = (n) => n === 'piece:table' || /:table/.test(n) || /^cb/.test(n);
  function trier(V) {
    for (const [n, l] of V.lots) { if (nettoyes.has(l) || garde(n)) continue; nettoyes.add(l); l.o = Object.assign({}, l.o, { visible: () => false }); V.sceneOmbre.remove(l.ombre, l.soupleOmbre); V.ombresSales = true; }
  }
  function effacer(V) { /* la poussière dorée, le rai de la lucarne, le tapis, les affiches des murs du grenier */
    for (const m of V.scene.children) { const q = m.geometry && m.geometry.attributes; if (!q || !q.lieu || !q.reste) continue; const a = q.lieu.array; for (let i = 0; i < m.geometry.instanceCount; i++) if (Math.abs(a[i * 4]) > 122 || Math.abs(a[i * 4 + 2]) > 67) a[i * 4 + 1] = -900; q.lieu.needsUpdate = true; }
    for (const m of V.scene.children) {
      const f = m.material && m.material.fragmentShader || '';
      if (m.isPoints || f.includes('mix(.075, .035')) { m.layers.set(5); continue; }
      const g = m.geometry; if (!g || !g.attributes.position || !m.isMesh || g.attributes.os) continue;
      g.computeBoundingBox(); const b = g.boundingBox; if (b.min.z > 90 && b.max.y < 40) m.layers.set(5);
    }
  }

  /* ── les modèles ── */
  const LAITON = '#d9a94a', BOIS = '#7a4327', SOMBRE = '#3c2018', VELOURS = '#93203a', VELOURS2 = '#6d1330';
  const solide = (fn) => { const f = GR.forme(); fn(f); return f.fin(); };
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
    for (const z of [-1.2, 1.2]) f.boite(9, .35, .3, { x: 1.6, z, y: .35, couleur: '#c9a35a', brille: .8 }); for (let i = 0; i < 5; i++) f.boite(1, .35, 4, { x: -2 + i * 2, couleur: BOIS });
  });

  /* où poser : une place libre près d'un bord (ni voie, ni objet) */
  M3.donnees = (M, V) => {
    const S = M.supports.table, x0 = S.x - S.l / 2, x1 = S.x + S.l / 2, z0 = S.z - S.p / 2, z1 = S.z + S.p / 2, Y = S.y, rel = M._relief;
    const sol = (x, z) => rel ? rel.hauteur('table', x, z) : Y, eau = (x, z) => rel && rel.eau('table', x, z);
    const objets = Object.values(M.objets).filter((o) => o.support === 'table').map((o) => {
      const s = GR.solide(o.modele, null, o.options); if (!s) return null; const m = GR.matrice({ x: o.x, y: o.y, z: o.z, rx: o.rx, ry: o.ry, rz: o.rz, ech: o.ech || 1 }), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
      for (let i = 0; i < 8; i++) { const p = [i & 1 ? s.boite.max[0] : s.boite.min[0], i & 2 ? s.boite.max[1] : s.boite.min[1], i & 4 ? s.boite.max[2] : s.boite.min[2]]; for (let k = 0; k < 3; k++) { const v = m[k * 4] * p[0] + m[k * 4 + 1] * p[1] + m[k * 4 + 2] * p[2] + m[k * 4 + 3]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; } }
      return { id: o.id, modele: o.modele, x: o.x, y: o.y, z: o.z, ry: o.ry || 0, boite: { min, max } };
    }).filter(Boolean);
    const voies = Object.values(M.voies).map((v) => ({ pts: v.pts.filter((p) => p[0] >= x0 && p[0] <= x1 && p[2] >= z0 && p[2] <= z1 && p[1] >= Y - 8 && p[1] < Y + 60) })).filter((v) => v.pts.length > 2);
    const semis = []; for (const [n, l] of V.lots) if (n.startsWith('semis:table')) for (const e of l.contenu.values()) { const b = e.solide.boite, m = e.m; if (b.max[1] * Math.hypot(m[4], m[5], m[6]) < 2.6) continue; const x = m[3], y = m[7], z = m[11], r = .8; semis.push({ min: [x - r, y, z - r], max: [x + r, y + b.max[1] * m[5], z + r] }); }
    return { semis, objets, voies, sol, eau, table: { x0, x1, z0, z1, y: Y } };
  };
  function libre(D, x, z, rx, rz) {
    return !D.voies.some((v) => v.pts.some((p) => Math.abs(p[0] - x) < rx + 3 && Math.abs(p[2] - z) < rz + 3)) && !D.objets.some((o) => o.boite.max[0] > x - rx && o.boite.min[0] < x + rx && o.boite.max[2] > z - rz && o.boite.min[2] < z + rz && o.boite.max[1] - o.boite.min[1] > .8) && D.eau(x, z) == null;
  }
  const chercher = (D, x, zs, rx, rz) => { for (const z of zs) if (libre(D, x, z, rx, rz)) return { x, y: D.sol(x, z), z }; return { x, y: D.sol(x, zs[0]), z: zs[0] }; };
  /* (re)pose la porte, le tunnel et la flèche d'après le réseau du moment */
  M3.placer = (V, D) => {
    const t = D.table, ZS = [12, 2, 22, -8, 32, -18, 40, -28, 46, -38];
    const porte = chercher(D, t.x1 - 3.5, ZS, 4, 6), tun = chercher(D, t.x0 + 6, [-10, 5, -24, 20, -38, 35, -48, 48], 6, 11);
    M3.porte = { x: t.x1 - .4, y: porte.y, z: porte.z }; M3.tunnel = { x: tun.x, y: tun.y, z: tun.z };
    V.lot('cb:cabine', { ombre: false }).mettre('cabine', { solide: cabine(porte.y), m: GR.matrice({ x: t.x1 + 31, y: 0, z: porte.z }) });
    V.lot('cb:tunnel').mettre('tunnel', { solide: tunnel(), m: GR.matrice({ x: tun.x, y: tun.y, z: tun.z }) });
    const gare = D.objets.find((o) => /gare/.test(o.modele)), c = gare ? [gare.x, gare.z] : [t.x1 - 40, porte.z];
    let f = null;
    for (const r of [15, 19, 24, 11, 30, 38]) { for (const a of [.6, -.6, 1.2, -1.2, 0, 2, -2, 2.8]) { const x = c[0] + Math.sin(a) * r, z = c[1] + Math.cos(a) * r; if (x > t.x0 + 6 && x < t.x1 - 12 && z > t.z0 + 5 && z < t.z1 - 5 && libre(D, x, z, 4, 3)) { f = { x, z, y: D.sol(x, z) }; break; } } if (f) break; }
    f = f || { x: t.x1 - 14, z: porte.z, y: D.sol(t.x1 - 14, porte.z) };
    M3.fleche = f; const ry = Math.atan2(-(M3.porte.z - f.z), M3.porte.x - f.x);
    V.lot('cb:fleche').mettre('fleche', { solide: fleche(), m: GR.matrice({ x: f.x, y: f.y, z: f.z, ry }) });
    V.ombresSales = true;
  };

  /* l'herbe haute, les pâquerettes et les champignons qui n'ont de taille que pour nous : de quoi encadrer les vues au ras du sol */
  const touffes = (D, vues) => solide((f) => {
    const h = GR.hasard(41), VERT = ['#4f8f4a', '#6aa84f', '#3f7a48', '#7fb45a'], t = D.table;
    const brin = (x, z, k) => { const y = D.sol(x, z); for (let i = 0; i < 7; i++) { const dx = (h() - .5) * 1.4 * k, dz = (h() - .5) * 1.4 * k, ht = (1.4 + h() * 2.6) * k; f.barre([x + dx, y - .2, z + dz], [x + dx * 2 + (h() - .5) * k, y + ht, z + dz * 2 + (h() - .5) * k], .13 * k, { r2: .02, cotes: 4, couleur: VERT[i % 4], souple: .35, trait: false }); } };
    const paquerette = (x, z, k) => { const y = D.sol(x, z), top = y + 3.4 * k; f.barre([x, y, z], [x + .3, top, z], .12 * k, { cotes: 5, couleur: '#4f8f4a', souple: .2 }); for (let i = 0; i < 10; i++) { const a = i * PI / 5; f.sphere(.34 * k, { x: x + .3 + Math.cos(a) * .6 * k, y: top, z: z + Math.sin(a) * .6 * k, ex: 1.6, ey: .3, ry: -a, cotes: 6, etages: 4, couleur: '#fff1dc', souple: .2 }); } f.sphere(.38 * k, { x: x + .3, y: top + .1, z, couleur: '#f0b632', lueur: .25, souple: .2 }); };
    const champignon = (x, z, k) => { const y = D.sol(x, z); f.cylindre(.42 * k, .3 * k, 1.5 * k, { x, y, z, cotes: 8, couleur: '#f3e4c8' }); f.sphere(1.15 * k, { x, y: y + 1.45 * k, z, demi: true, ey: .75, cotes: 12, couleur: '#b8303c' }); for (let i = 0; i < 5; i++) { const a = i * 1.3; f.sphere(.16 * k, { x: x + Math.cos(a) * .7 * k, y: y + 2.05 * k, z: z + Math.sin(a) * .7 * k, cotes: 5, etages: 3, couleur: '#fff4dc', lueur: .3 }); } };
    const ok = (x, z) => x > t.x0 + 1.5 && x < t.x1 - 1.5 && z > t.z0 + 1.5 && z < t.z1 - 1.5 && libre(D, x, z, .9, .9);
    for (const v of vues) {
      if (!/^(herbe|coin|ciel|plaine|eau|tunnel|viaduc|sommet|gare)/.test(v.id)) continue;
      const a = Math.atan2(v.regard[0] - v.oeil[0], v.regard[2] - v.oeil[2]), pose = (da, r, fn, k) => { const x = v.oeil[0] + Math.sin(a + da) * r, z = v.oeil[2] + Math.cos(a + da) * r; if (ok(x, z)) fn(x, z, k); };
      const ras = v.id === 'herbe' || v.id === 'ciel';
      for (const s of [-1, 1]) { pose(s * .74, 8.5, brin, ras ? 1.1 : .75); pose(s * .95, 7, brin, ras ? 1.3 : .8); pose(s * .55, 13, brin, .8); }
      if (v.id === 'herbe') for (const s of [-1, 1]) { pose(s * .8, 5.5, brin, 2); pose(s * .6, 8, brin, 2.4); pose(s * .42, 11, paquerette, 2); }
      if (ras) { pose(-.62, 9.5, paquerette, 1); pose(.68, 11, paquerette, .85); pose(.48, 7.5, champignon, 1); pose(-.8, 12, champignon, .7); }
      else pose(h() < .5 ? .66 : -.66, 10, h() < .5 ? champignon : paquerette, .65);
    }
    if (!vues.length) brin(0, 0, 1);
  });
  M3.herbes = (V, D, vues) => { const l = V.lot('cb:herbes'); l.mettre('herbes', { solide: touffes(D, vues) }); V.ombresSales = true; };

  /* les habitants de carton : on note où ils sont, pour qu'ils puissent saluer */
  function espionner(V) {
    const C = V.cartons; if (!C) return; const mettre = C.mettre.bind(C), bouger = C.bouger.bind(C), oter = C.oter.bind(C);
    C.mettre = (k, q) => { if (Math.abs(q.x) > 122 || Math.abs(q.z) > 67 || q.y < 66) return; /* le reste du grenier n'est pas là */ if (q.type !== 'affiche') M3.voisins.set(k, { x: q.x, y: q.y, z: q.z, s: 0 }); mettre(k, q); };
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
    const im = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = CB.ENV || '../manoir/scenes/salon/env.webp'; });
    if (GR.optRendu && GR.optRendu.alpha) { /* posé sur l'image du manoir : pas de salle à dessiner */ } else if (im) ciel(V, im);
    V.passes.trait = false; lumiere(V);
    V.chaqueImage.push(() => trier(V));
    M3.effacer = () => effacer(V);
  } });
})(typeof window !== 'undefined' ? window : globalThis);

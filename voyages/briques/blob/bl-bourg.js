/* Le Blob · Saint-Flocon-sur-Lait : la maquette. BL.bourg({qualite}) → b (voir CONTRAT.md, Ajouts). */
(function (R) {
'use strict';
const BL = R.BL, T = R.THREE, K = BL.bourgKit, P = BL.bourgPeindre, PI = Math.PI, ton = K.ton;

function* faire(opt) {
  opt = opt || {}; const bas = opt.qualite === 'basse', t0 = performance.now();
  const al = K.hasard(opt.graine || 1962), A = K.atlas(2048), C = A.cases;
  P.matieres(A, al); yield 1;
  const B = K.batisseur(), E = K.batisseur(), E2 = K.batisseur(), D = K.batisseur();
  const A2 = K.atlas(2048); /* second atlas : enseignes, habitants, autorail */ A2.prendre('blanc', 24, 24, (x, w, h) => P.rect(x, '#fff', -2, -2, w + 4, h + 4)); A2.prendre('bois', 128, 96, (x, w, h) => K.peinture(x, -2, -2, w + 4, h + 4, '#e8e0d4', al, { angle: 0 }));
  const groupe = new T.Group();
  const S = { A, A2, B, E, E2, D, al, solides: [], vitrines: [], volets: [], pieds: [], fumees: [], ampoules: [], eaux: [], cadrans: [] };
  S.boule = (x, y, z, r, c) => B.tour(x, y, z, [[0, -r], [r * .75, -r * .65], [r, 0], [r * .75, r * .65], [0, r]], 6, C.blanc, c);

  /* matières : l'atlas unique, et la découpe des façades qui cachent le blob */
  const tex = new T.CanvasTexture(A.c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const trous = { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)) };
  const ajoure = (m) => { m.onBeforeCompile = (s) => { s.uniforms.uTrou = trous;
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vMonde;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n#ifdef USE_INSTANCING\nvMonde = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvMonde = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform vec4 uTrou[8]; varying vec3 vMonde;\nvoid main() {
      float bord = 0.0; if (vMonde.y > 0.3) { vec3 d = vMonde - cameraPosition; float lf = length(d); d /= lf; float m = 9.0; for (int i = 0; i < 8; i++) { vec4 t = uTrou[i]; if (t.w <= 0.0) continue; vec3 q = t.xyz - cameraPosition; float lt = dot(q, d); if (lt < lf + t.w * 0.6) continue; m = min(m, length(q - d * lt) / t.w); }
        if (m < 1.0 && mod(gl_FragCoord.x + gl_FragCoord.y * 2.0, 5.0) > 0.9) discard; if (m >= 1.0 && m < 1.12) bord = 1.0; }`).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (bord > 0.5) gl_FragColor.rgb = vec3(0.8, 0.62, 0.35);'); };
    m.customProgramCacheKey = () => 'bl-ajoure'; return m; };
  const mMur = ajoure(new T.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: .5 }));
  const mLum = ajoure(new T.MeshBasicMaterial({ map: tex, vertexColors: true }));
  const mFeu = new T.MeshBasicMaterial({ map: tex, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const tex2 = new T.CanvasTexture(A2.c); tex2.colorSpace = T.SRGBColorSpace; tex2.anisotropy = 8;
  const mLum2 = ajoure(new T.MeshBasicMaterial({ map: tex2, vertexColors: true })), mUni2 = new T.MeshLambertMaterial({ map: tex2, vertexColors: true, alphaTest: .5, side: T.DoubleSide, emissive: 0x241a18 });
  const mOmbre = new T.MeshBasicMaterial({ map: tex, color: 0x140818, transparent: true, opacity: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const mUni = new T.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: .5, side: T.DoubleSide });
  const mesh = (g, m, ombre, recoit) => { const o = new T.Mesh(g, m); o.castShadow = !!ombre; o.receiveShadow = recoit !== false; groupe.add(o); return o; };
  const piece = (fn, m) => { const b = K.batisseur(); fn(b); const o = new T.Mesh(b.geo(), m || mMur); o.receiveShadow = true; return o; };

  const O = BL.bourgBati(S); Object.assign(S, { auvent: O.auvent, flaque: O.flaque });
  const { boite, barre, solide, enseigne, panneau } = O;
  const cadran = (nom) => { A.prendre(nom, 96, 96, (x) => { x.clearRect(-2, -2, 100, 100); P.rond(x, '#c89840', 48, 48, 47); P.rond(x, '#fbf2d4', 48, 48, 40); for (let i = 0; i < 12; i++) { const a = i * PI / 6; P.trait(x, '#2c2024', i % 3 ? 2.5 : 5, [[48 + Math.sin(a) * 31, 48 - Math.cos(a) * 31], [48 + Math.sin(a) * 37, 48 - Math.cos(a) * 37]]); } K.lettres(x, 'GRUAU', 48, 66, 9, '#8c2c20', { ombre: null, reflet: null }); }); return C[nom]; };
  const cad = cadran('cadran'), aiguilles = [];
  const disque = (b, x, y, z, r, cell) => { const uv = (a) => [(cell.u0 + cell.u1) / 2 + Math.cos(a) * (cell.u1 - cell.u0) / 2, (cell.v0 + cell.v1) / 2 + Math.sin(a) * (cell.v1 - cell.v0) / 2]; for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, c = (i + 1) / 20 * 2 * PI; b.tri([[x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(c) * r, y + Math.sin(c) * r, z]], [uv(0).map((_, k) => k ? (cell.v0 + cell.v1) / 2 : (cell.u0 + cell.u1) / 2), uv(a), uv(c)], '#ffffff'); } };
  const aiguille = (r, l, e) => { const m = piece((b) => b.boite(0, -e, 0, e, r * l + e, .08, C.blanc, '#2c1c20', { entier: true }), mLum); aiguilles.push({ m, lent: l < .6 }); return m; };
  S.cadran = (x, y, z, r) => { disque(E, x, y, z, r, cad); for (const [l, e] of [[.75, .12], [.5, .18]]) { const m = aiguille(r, l, e); m.position.set(x, y, z + .08 + l * .05); groupe.add(m); } };

  yield 2;
  BL.bourgPlan(S, O); yield 3;

  /* ═══ mobilier ═══ */
  /* fontaine de lait */
  B.tour(13, 0, 5, [[4, 0], [4.15, 1.3], [3.55, 1.35], [3.45, .5]], 18, B.part(C.crepi, 20, 2, 16), '#d8ccb8'); B.tour(13, 0, 5, [[1, 0], [.6, 1.2], [.5, 2.8], [2.1, 3.3], [2.2, 3.7], [1.8, 3.65], [.3, 3.3], [.25, 4.5], [.8, 4.8], [0, 5.1]], 14, B.part(C.crepi, 10, 5, 16), '#e4d8c4');
  disque_(E, 13, 1.02, 5, 3.6, '#c8d8f4'); disque_(E, 13, 3.55, 5, 1.95, '#dce8ff');
  function disque_(b, x, y, z, r, c) { const u = [C.blanc.u0 + .002, C.blanc.v0 + .002]; for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * PI, a2 = (i + 1) / 18 * 2 * PI; b.tri([[x, y, z], [x + Math.sin(a) * r, y, z + Math.cos(a) * r], [x + Math.sin(a2) * r, y, z + Math.cos(a2) * r]], [u, u, u], i % 2 ? c : ton(c, -.06)); } }
  S.solides.push({ genre: 'cylindre', x: 13, y: .7, z: 5, r: 4.1, h: 1.4, qui: 'fontaine' }, { genre: 'cylindre', x: 13, y: 2.5, z: 5, r: 1, h: 5, qui: 'fontaine' });
  /* pied de l'horloge */
  B.tour(2, 0, -3, [[1, 0], [.8, .5], [.3, .9], [.24, 5.2], [.55, 5.6], [0, 5.8]], 9, C.blanc, '#2c4a44'); S.solides.push({ genre: 'cylindre', x: 2, y: 2.9, z: -3, r: .4, h: 5.8, qui: 'horloge' });
  /* le grand panneau derrière la voie */
  { const g = A.prendre('e_pub', 350, 280, (x) => { x.scale(.7, .7); const w = 500, H = 400; P.rect(x, '#f2ddA0'.toLowerCase(), -2, -2, w + 4, H + 4); K.peinture(x, 0, 0, w, H, '#f2dda0', al, { angle: .2 }); P.rect(x, '#c0342a', 0, 0, w, 108); K.lettres(x, 'GRUAU', w / 2, 56, 76, '#fff4d0', {}); P.ell(x, '#3c5c9c', w * .34, 270, 108, 40); P.poly(x, '#3c5c9c', [[w * .34 - 108, 268], [w * .34 + 108, 268], [w * .34 + 70, 330], [w * .34 - 70, 330]]); P.ell(x, '#f8ecc8', w * .34, 266, 94, 30); for (let i = 0; i < 40; i++) P.ell(x, '#d8b468', w * .34 + (al() - .5) * 150, 262 + (al() - .5) * 34, 9, 5, al() * 3); P.trait(x, '#c8ccd4', 18, [[w * .42, 260], [w * .62, 150]]); P.ell(x, '#c8ccd4', w * .4, 262, 30, 18, -.5); K.lettres(x, "L'AVOINE", w * .76, 180, 40, '#2c3c6c', { max: w * .4 }); K.lettres(x, 'QUI VOUS', w * .76, 240, 34, '#2c3c6c', { max: w * .4 }); K.lettres(x, 'VEUT DU', w * .76, 292, 34, '#2c3c6c', { max: w * .4 }); K.lettres(x, 'BIEN', w * .76, 354, 52, '#c0342a', { max: w * .4 }); x.strokeStyle = '#2c3c6c'; x.lineWidth = 9; x.strokeRect(5, 5, w - 10, H - 10); });
    for (const x of [-41.5, -34.5]) barre([x, 0, -36.8], [x, 3, -36.8], .5, '#6c4830'); panneau(g, -38, 2.4, -36.5, 10, 8, '#e8d8b0', 0, E); }
  /* réverbères */
  const lampes = [[-45.3, -4.6], [-36, 12.8], [-17.6, -4.6], [-.5, 12.6], [27.2, -4.8], [36, 12.8], [-10, 23 - .9], [51.5, -5]];
  for (const [x, z] of lampes) { B.tour(x, 0, z, [[.55, 0], [.4, .6], [.18, .9], [.13, 6.4]], 7, C.blanc, '#263c40'); barre([x - .7, 6, z], [x + .7, 6, z], .14, '#263c40'); B.tour(x, 7.45, z, [[.75, 0], [.2, .55], [0, .8]], 6, C.blanc, '#263c40'); E.tour(x, 6.4, z, [[.3, 0], [.55, 1.05]], 6, C.blanc, '#ffe4a0');
    D.quad([x - 5.5, .05, z + 5.5], [x + 5.5, .05, z + 5.5], [x + 5.5, .05, z - 5.5], [x - 5.5, .05, z - 5.5], C.halo, '#6a3c18'); D.pousser(x, 6.9, z, 0, -1.012); D.quad([-2.6, -2.6, .7], [2.6, -2.6, .7], [2.6, 2.6, .7], [-2.6, 2.6, .7], C.halo, '#7c4a1c'); D.tirer(); S.solides.push({ genre: 'cylindre', x, y: 3.2, z, r: .25, h: 6.4, qui: 'reverbere' }); }
  /* voie ferrée : traverses, rails, pont métallique */
  for (let x = -59.2; x < 60; x += 1.7) boite(x, x > -29 && x < -19 ? -.1 : 0, -34, .8, .25, 4.6, '#6c4c38', C.bois, { faces: 'fgdh' });
  for (const z of [-35.3, -32.7]) barre([-60, .42, z], [60, .42, z], .34, '#c4ccd8');
  for (const z of [-36.6, -31.4]) { boite(-24, -.7, z, 10.6, .7, .45, '#8c3c34'); barre([-29, 0, z], [-27, 2.4, z], .35, '#a8483c'); barre([-27, 2.4, z], [-21, 2.4, z], .35, '#a8483c'); barre([-21, 2.4, z], [-19, 0, z], .35, '#a8483c'); for (const x of [-27, -24, -21]) { barre([x, 0, z], [x, 2.4, z], .25, '#a8483c'); if (x < -21) barre([x, 0, z], [x + 3, 2.4, z], .2, '#a8483c'); } }
  /* quai, caisse, banc */
  boite(-44.7, 0, -29.5, 30.6, .5, 3, '#c8a47c', C.bois, { faces: 'fgdh' }); boite(-40, .5, -29.5, 2.6, 2.2, 2.2, '#c89058', C.bois); for (const s of [-1.2, 1.2]) boite(-40 + s, .5, -29.5, .35, 2.3, 2.35, '#8c5c34'); boite(-55, 1.4, -28.8, 3.6, .25, 1.1, '#8c3c30'); boite(-55, 2.2, -29.3, 3.6, 1, .2, '#8c3c30'); for (const x of [-56.6, -53.4]) boite(x, .5, -28.8, .25, .9, 1, '#2c2c34');
  /* montants du pont levant */
  for (const x of [-29.6, -18.4]) for (const z of [-14.4, -5.6]) { boite(x, -.5, z, 1.1, 12, 1.1, '#5c7c70'); boite(x, 11.5, z, 1.5, .5, 1.5, '#e8d8a8'); } for (const z of [-14.4, -5.6]) barre([-29.6, 11.2, z], [-18.4, 11.2, z], .5, '#5c7c70');

  /* arbres d'éponge, haies, bancs, linge : les recoins */
  const arbre = (x, z, h, c) => { barre([x, 0, z], [x + al() * .3 - .15, h * .5, z], h * .09, '#6c4430'); c = c || ['#4c7c3c', '#6c8c34', '#8c8c2c', '#c87c2c', '#3c6c44'][al() * 5 | 0]; for (let i = 0; i < (bas ? 7 : 12); i++) { const a = i * 2.4, r = Math.sqrt(i / 12) * h * .3; S.boule(x + Math.cos(a) * r, h * (.52 + .36 * (1 - i / 14)) + (al() - .5) * h * .1, z + Math.sin(a) * r, h * (.12 + al() * .06), ton(c, al() * .3 - .12)); } for (let i = 0; i < (bas ? 30 : 44); i++) { const a = al() * 7, e = Math.acos(al() * 1.6 - .6), r = h * (.33 + al() * .06), X = x + Math.sin(e) * Math.cos(a) * r, Y = h * .72 + Math.cos(e) * r * .8, Z = z + Math.sin(e) * Math.sin(a) * r, d = h * (.035 + al() * .03), u = [C.blanc.u0 + .002, C.blanc.v0 + .002], co = ton(c, al() * .7 - .25); B.tri([[X - d, Y, Z + d], [X + d, Y, Z + d], [X, Y + d * 1.3, Z - d * .4]], [u, u, u], co); B.tri([[X + d, Y - d * .5, Z], [X - d * .3, Y + d, Z + d], [X - d, Y - d * .4, Z - d]], [u, u, u], co); }  S.pieds.push([x - .6, x + .6, z - .6, z + .6]); };
  for (const [x, z, h] of [[-58.6, -30, 4], [27.6, -20, 5.5], [27.4, -25, 5], [-4.9, -35.8, 3.5], [58.3, -11, 6], [58, 16, 5], [-58, 18, 5.5], [-58.5, 36, 4.5], [-32, 36, 4], [-40.5, 36, 0], [-17, 19, 0], [56.5, -35.8, 4], [20, -36, 3.5], [2, -36.2, 4], [-14, -36, 3.5], [34, -36, 4], [44, -36.2, 3.2], [-55.5, -15.3, 0], [-33, -12, 0], [26.3, 0, 5], [26.3, 9, 4.5], [0.3, -12.5, 0]]) if (h && z > -40) arbre(x, z, h);
  for (const [x, z, l] of [[-13.5, -5, 6], [-13.5, 13, 6], [-53, 36.3, 8], [6, 36.3, 10], [45, 36.3, 8], [-13, 36.3, 6]]) if (l) for (let i = 0; i < l; i++) { const X = x - l / 2 + i + .5, u = [C.blanc.u0 + .002, C.blanc.v0 + .002]; S.boule(X, .45, z, .5 + al() * .15, ton('#3c6430', al() * .2 - .1)); for (let k = 0; k < 22; k++) { const a = al() * 7, r = .35 + al() * .4, px = X + Math.cos(a) * r, py = .3 + al() * .9, pz = z + Math.sin(a) * r * .8, d = .16 + al() * .14; B.tri([[px - d, py, pz + d], [px + d, py, pz + d * .6], [px, py + d * 1.4, pz - d]], [u, u, u], ton(['#5c8c38', '#48742c', '#7c9c40'][k % 3], al() * .3 - .1)); } }
  for (const [x, z] of [[4, 11.5], [22, -3], [-52, 20.6]]) { boite(x, .9, z, 3.6, .25, 1.1, '#3c6c5c', C.bois); boite(x, 1.5, z - .6, 3.6, .9, .2, '#3c6c5c', C.bois); for (const s of [-1.6, 1.6]) boite(x + s, 0, z, .25, .9, 1, '#2c2c34'); }
  /* boîte aux lettres, charrette de fleurs, colonne d'affiches, fanions de la première */
  B.tour(1, 0, 13.6, [[.7, 0], [.55, .3], [.55, 2.2], [.72, 2.3], [.6, 2.75], [0, 3]], 12, C.blanc, '#c8382c'); boite(1, 1.7, 14.18, .6, .14, .1, '#2c1418');
  { const x = 24.4, z = 11.6; boite(x, .8, z, 3.6, .9, 2, '#8c5434', C.bois); for (const s of [-1.3, 1.3]) { B.pousser(x + s, .7, z + 1.1, 0, PI / 2); B.tour(0, -.1, 0, [[0, 0], [.7, 0], [.7, .25], [0, .25]], 10, C.blanc, '#2c2430'); B.tirer(); } barre([x - 1.8, 1.4, z], [x - 3.2, 1, z], .2, '#5c3420'); for (let i = 0; i < 26; i++) S.boule(x - 1.5 + al() * 3, 1.85 + al() * .35, z - .8 + al() * 1.6, .28 + al() * .12, ['#e8507c', '#f4c440', '#f4f0e8', '#8c5cc8', '#5c9c44'][i % 5]); S.pieds.push([x - 1.8, x + 1.8, z - 1, z + 1]); S.solides.push({ genre: 'boite', x, y: 1.2, z, l: 3.6, h: 2.4, p: 2, qui: 'charrette' }); }
  { const g = A.prendre('colonne', 160, 128, (x, w, H) => { K.peinture(x, -2, -2, w + 4, H + 4, '#e8d8b0', al); for (let i = 0; i < 2; i++) { const X = i * 80 + 6; P.rect(x, i ? '#2c3c6c' : '#8c2438', X, 8, 68, H - 16); P.ell(x, '#ff6c94', X + 34, 70, 24, 20); P.rond(x, '#fff', X + 28, 66, 4); P.rond(x, '#fff', X + 42, 66, 4); K.lettres(x, i ? 'PANIQUE !' : 'LA CHOSE', X + 34, 28, 15, '#ffe890', { max: 60 }); K.lettres(x, i ? 'AU PALACE' : 'ROSE', X + 34, 108, 13, '#fff2d0', { max: 60 }); } });
    B.tour(-.4 + 27, 0, -3.4, [[1.15, 0], [1.15, 4.4]], 16, g, '#ffffff'); B.tour(26.6, 4.4, -3.4, [[1.45, 0], [1.45, .25], [1, .9], [.2, 1.3], [0, 1.8]], 12, C.blanc, '#2c5c4c'); S.solides.push({ genre: 'cylindre', x: 26.6, y: 2.2, z: -3.4, r: 1.2, h: 4.4, qui: 'colonne' }); }
  { const fanions = (a, b_, creux) => { const n = Math.round(Math.hypot(b_[0] - a[0], b_[2] - a[2]) / 1.5); let p0 = a; for (let i = 1; i <= n; i++) { const u = i / n, p1 = [a[0] + (b_[0] - a[0]) * u, a[1] + (b_[1] - a[1]) * u - Math.sin(PI * u) * creux, a[2] + (b_[2] - a[2]) * u]; barre(p0, p1, .07, '#e8dcc8'); const c = ['#e84858', '#f4c440', '#4ca0a8', '#f4ecd8'][i % 4], uv = [C.blanc.u0 + .002, C.blanc.v0 + .002], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 1.1, (p0[2] + p1[2]) / 2 + .15]; B.tri([p0, m, p1], [uv, uv, uv], c); B.tri([p1, m, p0], [uv, uv, uv], c); p0 = p1; } };
    fanions([1.6, 12, -15.6], [-.5, 7.2, 12.6], 1.6); fanions([24.4, 12, -15.6], [27.2, 7.2, -4.8], 1); fanions([27.2, 7.2, -4.8], [36, 7.2, 12.8], 1.2); fanions([-17.6, 7.2, -4.6], [-.5, 7.2, 12.6], 1.8); fanions([-45.3, 7.2, -4.6], [-36, 7.2, 12.8], 1.5); }

  yield 4;
  /* ═══ le plateau et l'atelier ═══ */
  for (const [x, z, l, p] of [[0, 38.4, 123.6, 1.8], [0, -38.4, 123.6, 1.8], [-60.9, 0, 1.8, 75], [60.9, 0, 1.8, 75]]) { boite(x, -6, z, l, 6.35, p, '#a87048', C.bois, { ppc: 9 }); boite(x, .35, z, l + .3, .3, p + .3, '#c8905c', C.bois, { ppc: 9 }); }
  for (const x of [-60, -30, 0, 30, 60]) for (const y of [-4.6, -1.4]) S.boule(x, y, 39.4, .35, '#d8b060');
  { const g = A.prendre('plaque', 640, 68, (x, w, H) => { K.peinture(x, -2, -2, w + 4, H + 4, '#c8a454', al, { angle: 0 }); x.strokeStyle = '#5c4018'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, H - 12); K.lettres(x, 'SAINT-FLOCON-SUR-LAIT - MAQUETTE Nº 3 - 1962', w / 2, H / 2, 28, '#3c2408', { max: w - 40, ombre: null }); }); B.quad([-24, -4.9, 39.4], [6, -4.9, 39.4], [6, -1.7, 39.4], [-24, -1.7, 39.4], g, '#e8d8c0'); }
  B.quad([-140, -16, 110], [140, -16, 110], [140, -16, -90], [-140, -16, -90], B.part(C.bois, 250, 180, 1), '#4c342c');
  for (const x of [-52, 52]) for (const z of [30, -30]) boite(x, -16, z, 4, 10, 4, '#5c3c28', C.bois);
  /* accessoires oubliés : projecteurs sur pied, pots de peinture, pinceaux, clap, bobine, tasse */
  for (const [x, z, s] of [[-72, -24, 1], [72, -20, -1], [-76, 24, 1]]) { for (const [a, c] of [[-6, -4], [6, -4], [0, 7]]) barre([x + a, -16, z + c], [x, 2, z], .9, '#22222a'); barre([x, 2, z], [x, 16, z], .8, '#2c2c36'); B.pousser(x, 17, z, s * PI / 2, .45); B.tour(0, -3.4, 0, [[0, 0], [3.4, 0], [3.4, 6.8], [0, 6.8]], 10, C.blanc, '#3c3a46'); B.tirer(); S.boule(x + s * 2.6, 16, z, 2.1, '#3c3a46'); E.pousser(x + s * 3.6, 16.6, z, s * PI / 2, .45); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, c = a + PI / 8, u = [C.blanc.u0 + .002, C.blanc.v0 + .002]; E.tri([[0, 0, 0], [Math.cos(a) * 2.2, Math.sin(a) * 2.2, 0], [Math.cos(c) * 2.2, Math.sin(c) * 2.2, 0]], [u, u, u], '#c8a474'); } E.tirer(); D.pousser(x + s * 4, 16.6, z, 0, -1.012); D.quad([-9, -9, 0], [9, -9, 0], [9, 9, 0], [-9, 9, 0], C.halo, '#7a5a34'); D.tirer(); }
  for (const [x, z, c] of [[-50, 47, '#c8342c'], [-43, 49, '#f0c040'], [-55, 52, '#3c6cb0'], [70, 6, '#e07098']]) { B.tour(x, -16, z, [[2.6, 0], [2.6, 6]], 12, C.blanc, '#b8bcc4'); disque_(B, x, -10.2, z, 2.6, c); B.tour(x, -13.8, z, [[2.66, 0], [2.66, 2.4]], 12, C.blanc, '#e8ddc0'); barre([x + 1, -10, z + 1], [x + 6, -8, z + 3], .5, '#c89058'); barre([x + .2, -10, z + .6], [x + 1.2, -9.6, z + 1.1], .9, c); }
  { const g = A.prendre('clap', 256, 180, (x, w, H) => { P.rect(x, '#1c1a20', -2, -2, w + 4, H + 4); for (let i = 0; i < 8; i++) P.poly(x, '#f4f0e4', [[i * 40, 0], [i * 40 + 20, 0], [i * 40 - 2, 34], [i * 40 - 22, 34]]); K.lettres(x, 'SAINT-FLOCON', w / 2, 68, 25, '#f4f0e4', { ombre: null, max: w - 20 }); K.lettres(x, 'SCÈNE 4 - PRISE 7', w / 2, 112, 20, '#f4f0e4', { ombre: null, max: w - 20 }); K.lettres(x, 'FILMS DU CYTOPLASME', w / 2, 154, 15, '#f4f0e4', { ombre: null, max: w - 20 }); }); B.pousser(34, -6, 43.8, -.2, -1); B.quad([-6, -4.2, 0], [6, -4.2, 0], [6, 4.2, 0], [-6, 4.2, 0], g); B.tirer(); }
  B.tour(56, -16, 48, [[2.6, 0], [3, 7], [2.6, 7], [2.4, 1]], 12, C.blanc, '#e8e0d0'); disque_(B, 56, -10, 48, 2.7, '#4c2c1c'); B.tour(12, -16, 50, [[7, 0], [7, 1.6], [0, 1.7]], 20, C.blanc, '#8c909c'); for (let i = 0; i < 5; i++) disque_(B, 12 + Math.cos(i * 1.256) * 4, -14.2, 50 + Math.sin(i * 1.256) * 4, 1.6, '#24202a'); barre([17, -14.6, 50], [30, -15.6, 53], 1, '#3c2c28');
  /* les murs de l'atelier, loin dans l'ombre : briques, étagères, pots, une verrière bleue */
  for (const [x, z, ry] of [[-150, 0, PI / 2], [150, 0, -PI / 2], [0, -110, 0]]) { B.pousser(x, -16, z, ry); B.quad([-190, 0, 0], [190, 0, 0], [190, 110, 0], [-190, 110, 0], C.brique, '#3c2c38'); for (const y of [20, 38]) { boite(0, y, 2, 180, 1.4, 4, '#5c4030', C.bois); for (let u = -80; u < 82; u += 9 + al() * 9) boite(u, y + 1.4, 2, 3 + al() * 5, 3 + al() * 7, 3, ['#6c4c5c', '#4c5c6c', '#7c6448', '#5c6450'][al() * 4 | 0]); } for (const u of [-55, 55]) { E.pousser(x, -16, z, ry); E.quad([u - 16, 52, .4], [u + 16, 52, .4], [u + 16, 82, .4], [u - 16, 82, .4], C.fenN, '#8090c8'); E.tirer(); } B.tirer(); }
  /* derrière le bout de la voie : étagères garnies, pots, échelle, lampe d'accessoiriste */
  { B.pousser(-92, -16, -30, PI / 2); for (const s of [-19, 0, 19]) boite(s, 0, 0, 1.2, 44, 4, '#7c5034', C.bois); for (const y of [11, 21, 31, 41]) { boite(0, y, 0, 40, .9, 5, '#a87448', C.bois); if (y < 40) for (let u = -17; u < 17; u += 3.4 + al() * 2) { const h = 2 + al() * 4.5, c = ['#c8483c', '#3c74a8', '#e0b044', '#5c9464', '#d8d0c0', '#8c5c9c'][al() * 6 | 0]; if (Math.abs(u) > 1.5) { B.cyl(u, y + .9, al() - .5, 1 + al() * .7, h, C.blanc, c, 9); B.cyl(u, y + .9 + h * .25, al() - .5, 1.1, h * .35, C.blanc, '#f0e4c8', 9); } } } B.tirer();
    for (const z of [-41, -37]) barre([-72, -16, z - 2], [-84, 30, z], .9, '#c89058'); for (let i = 1; i < 11; i++) { const k = i / 11.5; barre([-72 - 12 * k, -16 + 46 * k, -43 + 2 * k], [-72 - 12 * k, -16 + 46 * k, -39 + 2 * k], .6, '#c89058'); }
    barre([-74, -16, -25], [-74, 9, -25], .7, '#2c2830'); B.tour(-74, 8, -25, [[3.4, 0], [1.2, 3], [0, 3.2]], 12, C.blanc, '#3c6c5c'); S.boule(-74, 8.2, -25, 1.1, '#fff4c0'); E.tour(-74, 7.2, -25, [[0, 0], [1.3, .8], [0, 1.6]], 8, C.blanc, '#fff4c0'); D.pousser(-72, 7.5, -25, PI / 2); D.quad([-11, -11, 0], [11, -11, 0], [11, 11, 0], [-11, 11, 0], C.halo, '#8c5c24'); D.tirer();
    for (const [x, z, c] of [[-70, -30, '#c8342c'], [-72, -44, '#3c6cb0']]) { B.tour(x, -16, z, [[2.6, 0], [2.6, 6]], 12, C.blanc, '#b8bcc4'); disque_(B, x, -10.2, z, 2.6, c); boite(x, -16, z, 6, .2, 6, '#5c3828', C.bois); } }
  /* la tringle du nuage, sur son pied */
  barre([-64, -16, -40], [-64, 44, -40], 1.2, '#4c3424'); barre([-64, 43.5, -40], [-24, 43.5, -20], .8, '#6c4830');

  /* ═══ le sol ═══ */
  const rues = [[-60, -29, -14, -6], [-19, 60, -14, -6], [-60, -29, 14, 22], [-19, 60, 14, 22], [-44, -37, -28, 34], [-9, -1, -28, 34], [28, 35, -28, 34]];
  yield 5;
  const csol = yield* P.sol(al, { rues, pieds: S.pieds, egouts: [[-40.5, -10], [13, 18], [31.5, -10]], herbes: [[-57, -29, 3], [26, 2, 4], [-57, 36, 4], [-57, 17, 3], [27, -22, 2], [58, 17, 3], [57, -35, 4], [-13, -35.5, 5], [20, -36, 5]] });
  const tsol = new T.CanvasTexture(csol); tsol.colorSpace = T.SRGBColorSpace; tsol.anisotropy = 8;
  { const g = K.batisseur(); for (const [x0, x1] of [[-60, -29], [-19, 60]]) { const uv = { u0: (x0 + 60) / 120, u1: (x1 + 60) / 120, v0: 0, v1: 1 }; g.quad([x0, 0, 37.5], [x1, 0, 37.5], [x1, 0, -37.5], [x0, 0, -37.5], uv); }
    mesh(g.geo(), ajoureNon(new T.MeshLambertMaterial({ map: tsol })), false); }
  function ajoureNon(m) { return m; }
  for (const x of [-29, -19]) B.quad([x, -1.4, x < -24 ? -37.5 : 37.5], [x, -1.4, x < -24 ? 37.5 : -37.5], [x, 0, x < -24 ? 37.5 : -37.5], [x, 0, x < -24 ? -37.5 : 37.5], B.part(C.crepi, 30, 1.4, 16), '#8c7c68');

  yield 6;
  /* la Lait : du lait qui coule */
  const tlait = (() => { const [c, x] = K.toile(128, 512); P.rect(x, '#e8e2dc', 0, 0, 128, 512); for (let i = 0; i < 260; i++) { const X = al() * 128, Y = al() * 512, l = 10 + al() * 46; x.strokeStyle = al() < .5 ? 'rgba(255,255,255,.85)' : al() < .7 ? 'rgba(150,160,205,.35)' : 'rgba(255,200,160,.4)'; x.lineWidth = 1.5 + al() * 5; for (const d of [-512, 0, 512]) { x.beginPath(); x.moveTo(X, Y + d); x.bezierCurveTo(X + 8, Y + l * .3 + d, X - 8, Y + l * .7 + d, X, Y + l + d); x.stroke(); } } const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(60,50,90,.45)'); g.addColorStop(.2, 'rgba(60,50,90,0)'); g.addColorStop(.85, 'rgba(60,50,90,0)'); g.addColorStop(1, 'rgba(60,50,90,.3)'); x.fillStyle = g; x.fillRect(0, 0, 128, 512); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapT = T.RepeatWrapping; t.repeat.set(1, 1.6); return t; })();
  { const o = mesh(new T.PlaneGeometry(10, 75).rotateX(-PI / 2), new T.MeshLambertMaterial({ map: tlait, emissive: 0x1a1824 }), false); o.position.set(-24, -1, 0); }
  B.quad([-29, -6, 39.35], [-19, -6, 39.35], [-19, -1, 39.35], [-29, -1, 39.35], C.blanc, '#4c3020');

  yield 7;
  /* la toile de fond peinte */
  { const tc = new T.CanvasTexture(P.ciel(al)); tc.colorSpace = T.SRGBColorSpace; const o = mesh(new T.PlaneGeometry(172, 42), new T.MeshBasicMaterial({ map: tc }), false, false); o.position.set(0, 9, -46); for (const x of [-86.5, 86.5]) boite(x, -16, -46.2, 1.6, 47, 1.2, '#8c5c38', C.bois); boite(0, 30, -46.2, 174, 1.4, 1.2, '#8c5c38', C.bois); }

  /* ═══ les lumières du plateau ═══ */
  const ciel = new T.HemisphereLight(0x9ab0ff, 0x8a6050, 2.2); groupe.add(ciel);
  const soleil = new T.DirectionalLight(0xffa85c, 3.3); soleil.position.set(-78, 56, 42); soleil.castShadow = true; groupe.add(soleil, soleil.target);
  { const s = soleil.shadow, c = s.camera; s.mapSize.set(bas ? 1024 : 2048, bas ? 1024 : 2048); c.left = -72; c.right = 72; c.top = 52; c.bottom = -52; c.near = 20; c.far = 220; c.updateProjectionMatrix(); s.bias = -.0006; s.normalBias = .25; s.radius = 3.5; s.autoUpdate = false; s.needsUpdate = true; }
  const appoint = new T.DirectionalLight(0x6a80e8, .7); appoint.position.set(60, 30, 50); groupe.add(appoint);

  /* ═══ ce qui bouge ═══ */
  const couvercle = new T.Group(); couvercle.position.set(13, 17, -16); groupe.add(couvercle);
  const anim = [];
  const inst = (geo, mat, n, ombre) => { const o = new T.InstancedMesh(geo, mat, n); o.castShadow = !!ombre; o.receiveShadow = true; o.frustumCulled = false; groupe.add(o); return o; };
  const m4 = new T.Matrix4(), q = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), coul = new T.Color();
  const poser = (o, i, x, y, z, sx, sy, sz, ry) => o.setMatrixAt(i, m4.compose(v1.set(x, y, z), q.setFromEuler(new T.Euler(0, ry || 0, 0)), v2.set(sx, sy == null ? sx : sy, sz == null ? sx : sz)));
  const boulette = (c) => { const b = K.batisseur(); const t = new T.IcosahedronGeometry(1, 1), p = t.attributes.position, u = [C.blanc.u0 + .002, C.blanc.v0 + .002]; for (let i = 0; i < p.count; i += 3) b.tri([0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), [u, u, u], c); const g = b.geo(), n = g.attributes.normal, P_ = g.attributes.position; for (let i = 0; i < n.count; i++) { v1.fromBufferAttribute(P_, i).normalize(); n.setXYZ(i, v1.x, v1.y, v1.z); } return g; };
  /* jets de la fontaine */
  { const o = inst(boulette('#f4f6ff'), mLum, 48); anim.push((t) => { for (let i = 0; i < 48; i++) { const a = (i % 6) * PI / 3 + .3, u = (t * .9 + (i / 6 | 0) / 8 + (i % 6) * .05) % 1; const r = .5 + u * 2.4; poser(o, i, 13 + Math.cos(a) * r, 4.9 + u * 2.2 - u * u * 6.1, 5 + Math.sin(a) * r, .2 - u * .07); } o.instanceMatrix.needsUpdate = true; }); }
  /* fumées en coton */
  { const n = S.fumees.length * 5, mc = new T.MeshLambertMaterial({ map: tex, vertexColors: true, transparent: true, opacity: .72, depthWrite: false, emissive: 0x2c2030 }), g0 = boulette('#efe4e6'); { const p = g0.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .35 * Math.sin(x * 7 + y * 5) * Math.sin(z * 6 - y * 4); p.setXYZ(i, x * k, y * k, z * k); } } const o = inst(g0, mc, n); anim.push((t) => { S.fumees.forEach(([x, y, z], k) => { for (let j = 0; j < 5; j++) { const u = (t * .09 + j / 5 + k * .37) % 1, s = (.35 + u * .95) * Math.min(1, u * 6) * Math.min(1, (1 - u) * 4); poser(o, k * 5 + j, x + u * 4.5 + Math.sin(u * 7 + k) * .5, y + u * 7, z - u * 1.2, s, s * .85, s); } }); o.instanceMatrix.needsUpdate = true; }); }
  /* ampoules du Palace */
  { const o = inst(boulette('#ffffff'), new T.MeshBasicMaterial({ vertexColors: true }), S.ampoules.length); couvercle.add(o); o.position.set(-13, -17, 16); S.ampoules.forEach(([x, y, z], i) => { poser(o, i, x, y, z, .23); o.setColorAt(i, coul.set('#fff0b0')); }); let dernier = -1; anim.push((t) => { const k = Math.floor(t * 4); if (k === dernier) return; dernier = k; for (let i = 0; i < S.ampoules.length; i++) o.setColorAt(i, coul.set((i + k) % 3 ? '#fff4c0' : '#c87830')); o.instanceColor.needsUpdate = true; });
    const h = K.batisseur(); for (const [x, y, z] of S.ampoules) { h.pousser(x, y, z + .15, 0, -1.012); h.quad([-.85, -.85, 0], [.85, -.85, 0], [.85, .85, 0], [-.85, .85, 0], C.halo, '#2a1a06'); h.tirer(); } const hg = h.geo(); hg.translate(-13, -17, 16); couvercle.add(new T.Mesh(hg, mFeu)); }
  /* croix de pharmacie */
  { const o = piece((b) => { b.boite(0, -1.3, 0, .95, 2.6, .5, C.blanc, '#40f088', { entier: true }); b.boite(0, -.48, 0, 2.6, .95, .48, C.blanc, '#40f088', { entier: true }); }, mLum.clone()); ajoure(o.material); o.position.set(...S.croix); groupe.add(o); anim.push((t) => o.material.color.setScalar((t % 1.6) < 1.1 ? 1 : .35)); }
  /* roue du garage et girouette */
  { const o = piece((b) => { const pts = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; pts.push([Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0]); } pts.forEach((p, i) => b.barre(p, pts[(i + 1) % 14], .55, C.blanc, '#24222a')); for (let i = 0; i < 7; i++) b.barre([0, 0, 0], pts[i * 2], .2, C.blanc, '#d8dce4'); }); o.position.set(...S.roue); groupe.add(o); anim.push((t) => { o.rotation.z = -t * .5; }); }
  { const o = piece((b) => { b.boite(0, 0, 0, 2.4, .12, .12, C.blanc, '#e8c860', { entier: true }); b.boite(.9, .05, 0, .8, .8, .08, C.blanc, '#c84838', { entier: true }); }); o.position.set(...S.girouette); groupe.add(o); anim.push((t) => { o.rotation.y = .4 + Math.sin(t * .4) * .7 + Math.sin(t * 1.3) * .15; }); }
  /* le rideau de Mme Pichon */
  { const g = new T.PlaneGeometry(1.5, 2.5, 8, 4), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, C.blanc.u0 + .002, C.blanc.v0 + .002); const col = new Float32Array(u.count * 3), p = g.attributes.position; for (let i = 0; i < u.count; i++) { coul.set(Math.round(p.getX(i) / .1875) % 2 ? '#f2e0d0' : '#d88c98'); col.set([coul.r, coul.g, coul.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); const o = new T.Mesh(g, mLum); o.position.set(S.rideau[0] - .3, S.rideau[1] + 1.25, S.rideau[2] - .2); groupe.add(o); const base = p.array.slice(); anim.push((t) => { const ouv = Math.max(0, Math.sin(t * .8)) ** 4; for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; p.setX(i, -.75 + (x + .75) * (1 - ouv * .5 * (1 - (y + 1.25) / 3.5))); p.setZ(i, Math.sin(x * 9 + t * 1.5) * .1); } p.needsUpdate = true; }); }
  /* volets : un panneau à lames, instancié sur chaque ouverture */
  const volets = inst(piece((b) => { b.boite(0, -.5, 0, 1, 1, .1, C.blanc, '#3c7c6c', { entier: true }); for (let i = 0; i < 7; i++) b.boite(0, -.46 + i * .14, .08, .9, .06, .08, C.blanc, '#2c5c50', { entier: true }); b.boite(0, -.5, .1, .04, 1, .08, C.blanc, '#183c34', { entier: true }); }).geometry, mMur, S.volets.length);
  const fermes = new Set(); const poserVolets = () => { S.volets.forEach((w, i) => volets.setMatrixAt(i, fermes.has(w.id) ? w.m : m4.makeScale(0, 0, 0))); volets.instanceMatrix.needsUpdate = true; }; poserVolets();
  /* le pont levant */
  const pont = piece((b) => { b.boite(0, -.6, 0, 10.2, .65, 8, C.bois, '#b88c64', { ppc: 12 }); for (const z of [-3.8, 3.8]) { b.boite(0, 0, z, 10.2, .35, .35, C.blanc, '#e8d8a8', { entier: true }); for (let x = -4.8; x < 5; x += 1.6) b.boite(x, 0, z, .25, 1.6, .25, C.blanc, '#e8d8a8', { entier: true }); b.boite(0, 1.5, z, 10.2, .25, .25, C.blanc, '#c84838', { entier: true }); } }); pont.position.set(-24, 0, -10); groupe.add(pont);
  const cables = [-14.4, -5.6].flatMap((z) => [-29, -19].map((x) => { const o = piece((b) => b.boite(0, 0, 0, .12, 1, .12, C.blanc, '#2c2830', { entier: true })); o.position.set(x, 0, z); groupe.add(o); return o; }));
  const solidePont = { genre: 'boite', x: -24, y: -.3, z: -10, l: 10.2, h: .6, p: 8, qui: 'pont' }; S.solides.push(solidePont);
  /* projecteur et son faisceau */
  const tete = piece((b) => { b.tour(0, -1.3, 0, [[0, 0], [1.1, 0], [1.35, 2.6], [1.5, 2.65]], 10, C.blanc, '#4c4a58'); }); tete.position.set(13, 19.6, -22); groupe.add(tete);
  const verre = new T.Mesh(new T.CircleGeometry(1.3, 14).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xfff4d0 })); verre.position.y = 1.34; tete.add(verre);
  const mFais = new T.MeshBasicMaterial({ color: 0x6a5838, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, vertexColors: true });
  const cone = new T.CylinderGeometry(7, 1.2, 1, 24, 1, true).translate(0, .5, 0); { const p = cone.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = p.getY(i) > .5 ? .18 : .75; c.set([k, k, k], i * 3); } cone.setAttribute('color', new T.BufferAttribute(c, 3)); }
  const faisceau = new T.Mesh(cone, mFais); faisceau.position.set(13, 19.6, -22); faisceau.visible = false; groupe.add(faisceau);
  const tache = piece((b) => b.quad([-9, 0, 9], [9, 0, 9], [9, 0, -9], [-9, 0, -9], C.halo, '#d8c080'), mFeu); tache.visible = false; groupe.add(tache);
  /* le nuage de coton et son fil */
  const nuage = piece((b) => { for (let i = 0; i < 38; i++) { const u = al() * 2 - 1, w = al() * 2 - 1, r = 1 + (1 - Math.abs(u)) * 1.5 + al() * .5, c = w + al() < 0 ? '#c8b4dc' : al() < .5 ? '#ffe0d4' : '#f4ecf8'; const t = new T.IcosahedronGeometry(r, 1), p = t.attributes.position, uu = [C.blanc.u0 + .002, C.blanc.v0 + .002]; const cx = u * 4.6, cy = (1 - u * u) * al() * 1.8, cz = w * 1.6; for (let k = 0; k < p.count; k += 3) b.tri([0, 1, 2].map((j) => [cx + p.getX(k + j), cy + p.getY(k + j) * .85, cz + p.getZ(k + j)]), [uu, uu, uu], c); } }); nuage.material = new T.MeshLambertMaterial({ map: tex, vertexColors: true, emissive: 0x2c2438, flatShading: false }); groupe.add(nuage);
  const fil = piece((b) => b.boite(0, 0, 0, .1, 1, .1, C.blanc, '#e8ecff', { entier: true }), mLum); groupe.add(fil);
  anim.push((t) => { const x = -24 + Math.sin(t * .23) * 1.6, y = 25 + Math.sin(t * .61) * .5, z = -20; nuage.position.set(x, y, z); nuage.rotation.z = Math.sin(t * .37) * .04; fil.position.set(x, y + 2, z); fil.scale.y = 43.5 - y - 2; });

  yield 8;
  /* ═══ le Palace : sa façade est un couvercle ; derrière, la salle ═══ */
  S.couvercle(true); for (const [bt, m, o] of [[B, mMur, true], [E, mLum, false], [E2, mLum2, false]]) { const g = bt.geo(); g.translate(-13, -17, 16); const x = new T.Mesh(g, m); x.castShadow = o; x.receiveShadow = m === mMur; couvercle.add(x); } S.couvercle(false);
  const salle = new T.Group(); salle.visible = false; groupe.add(salle);
  const ecran = (() => { const [c, x] = K.toile(640, 400); const g = x.createRadialGradient(320, 200, 20, 320, 200, 380); g.addColorStop(0, '#f8f4e0'); g.addColorStop(1, '#8c8ca8'); x.fillStyle = g; x.fillRect(0, 0, 640, 400); K.lettres(x, 'FIN ?', 320, 200, 90, '#2c2430', { ombre: null, reflet: null }); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const o = new T.Mesh(new T.PlaneGeometry(15, 9.4), new T.MeshBasicMaterial({ map: t })); o.position.set(13, 8.4, -27.4); salle.add(o); return o; })();
  { const s = K.batisseur(), l = K.batisseur(), W_ = C.blanc, bo = (b, x, y, z, lx, h, p, c, r) => b.boite(x, y, z, lx, h, p, r || W_, c, { entier: true });
    s.quad([1.4, .12, -16.2], [24.6, .12, -16.2], [24.6, .12, -27.8], [1.4, .12, -27.8], W_, '#5c1c2c');
    s.quad([1.4, 0, -27.8], [24.6, 0, -27.8], [24.6, 16.8, -27.8], [1.4, 16.8, -27.8], W_, '#2c1024'); s.quad([1.4, 0, -16.2], [1.4, 0, -27.8], [1.4, 16.8, -27.8], [1.4, 16.8, -16.2], W_, '#7c2434'); s.quad([24.6, 0, -27.8], [24.6, 0, -16.2], [24.6, 16.8, -16.2], [24.6, 16.8, -27.8], W_, '#7c2434');
    bo(l, 13, 3.3, -27.65, 16, .4, .2, '#f0c860'); bo(l, 13, 13.1, -27.65, 16, .4, .2, '#f0c860'); for (const x of [5.2, 20.8]) bo(l, x, 3.3, -27.65, .4, 10.2, .2, '#f0c860'); bo(s, 13, .1, -26.8, 19, 1.6, 2, '#6c3c24', C.bois);
    for (const [x0, sg] of [[1.6, 1], [24.4, -1]]) for (let i = 0; i < 7; i++) { const x = x0 + sg * i * .5, z = -26.9 + (i % 2) * .7, x2 = x + sg * .5, z2 = -26.9 + ((i + 1) % 2) * .7, q = sg > 0 ? [[x, z], [x2, z2]] : [[x2, z2], [x, z]]; s.quad([q[0][0], .2, q[0][1]], [q[1][0], .2, q[1][1]], [q[1][0], 15, q[1][1]], [q[0][0], 15, q[0][1]], W_, i % 2 ? '#c81c30' : '#8c1020'); }
    for (let i = 0; i < 23; i++) { const x = 1.6 + i * 1.0, u = [W_.u0 + .002, W_.v0 + .002]; s.tri([[x, 15, -26.2], [x + .5, 13.6, -26.1], [x + 1, 15, -26.2]], [u, u, u], '#d82c3c'); } bo(s, 13, 14.9, -26.4, 23.2, 1.7, .6, '#a81428'); bo(l, 13, 14.9, -26.05, 23.2, .25, .1, '#f0c860');
    for (const z of [-19, -23]) for (const [x, sg] of [[1.6, 1], [24.4, -1]]) { bo(s, x, 0, z - 1.6, .6, 16.8, .7, '#c89848'); bo(l, x + sg * .2, 7.4, z, .3, 1.1, .7, '#ffe0a0'); l.pousser(x + sg * .5, 8, z, sg * PI / 2); l.quad([-2.4, -2.4, 0], [2.4, -2.4, 0], [2.4, 2.4, 0], [-2.4, 2.4, 0], C.halo, '#6c4420'); l.tirer(); }
    for (let r = 0; r < 6; r++) { const z = -24.2 + r * 1.42, y = r * .28; bo(s, 13, 0, z + .2, 22.8, y + .12, 1.42, '#4c1824'); for (let k = 0; k < 14; k++) { if (k === 7) continue; const x = 2.9 + k * 1.55 + (k > 7 ? .1 : 0); bo(s, x, y + .6, z, 1.2, .35, .9, '#a8202c'); bo(s, x, y + .7, z + .5, 1.2, 1.35, .3, k % 3 ? '#c82434' : '#b81e30'); bo(s, x, y + 2.05, z + .5, .9, .2, .32, '#e04450'); bo(s, x - .72, y + .1, z + .2, .14, 1.05, .9, '#8c5c30'); } }
    const sm = new T.Mesh(s.geo(), new T.MeshLambertMaterial({ map: tex, vertexColors: true, emissive: 0x200810 })); salle.add(sm, new T.Mesh(l.geo(), mFeu)); }

  /* ═══ objets et habitants ═══ */
  const O_ = BL.bourgObjets({ A, A2, mLum2, mUni2, mFeu, C, al, K, T, groupe, inst, piece, mMur, mLum, mUni, mOmbre, mesh, cad, disque, aiguille, S, pont });
  anim.push(O_.pas);
  groupe.add(O_.ombres);

  /* les grandes pièces fixes */
  mesh(B.geo(), mMur, true); mesh(E.geo(), mLum, false, false); mesh(E2.geo(), mLum2, false, false); mesh(D.geo(), mFeu, false, false).renderOrder = 2;

  let temps = 0;
  const b = { groupe, solides: S.solides, objets: O_.objets, habitants: O_.habitants, vitrines: S.vitrines, lampes: lampes.map(([x, z]) => ({ x, y: 7, z })), train: O_.train,
    egouts: [{ id: 'E1', x: -40.5, z: -10 }, { id: 'E2', x: 13, z: 18 }, { id: 'E3', x: 31.5, z: -10 }], riviere: { x0: -29, x1: -19, y: -1 }, plateau: { l: 120, p: 75 }, version: 0, atlas: A.c, sol_: csol,
    sol(x, z) { if (x > -29 && x < -19) { if (z < -31) return 0; if (z > -14 && z < -6 && etat.pont < .05) return 0; return -1; } return 0; },
    pas(dt) { dt = Math.min(dt, .1); temps += dt; for (const f of anim) f(temps, dt);
      const h = etat.heure; for (const a of aiguilles) a.m.rotation.z = -(h + temps / 720) * 2 * PI * (a.lent ? 1 : 12);
      tlait.offset.y = temps * .05; if (O_.bouge() || this._ombre) { soleil.shadow.needsUpdate = true; this._ombre = false; }
      if (etat.proj) { const d = v1.set(etat.proj.x - 13, -19.6, etat.proj.z + 22), L = d.length(); d.normalize(); tete.quaternion.setFromUnitVectors(v2.set(0, 1, 0), d); faisceau.quaternion.copy(tete.quaternion); faisceau.scale.y = L; } },
    regler(o) {
      if ('volets' in o) { fermes.clear(); const tous = [...new Set(S.volets.map((w) => w.id))]; for (const id of o.volets === true ? tous : [].concat(o.volets || [])) fermes.add(id); poserVolets();
        for (let i = S.solides.length - 1; i >= 0; i--) if (S.solides[i].volet) S.solides.splice(i, 1);
        for (const w of S.volets) if (w.jour && fermes.has(w.id)) { w.m.decompose(v1, q, v2); const tourne = Math.abs(q.y) > .5; S.solides.push({ genre: 'boite', x: v1.x, y: .5, z: v1.z, l: tourne ? .5 : v2.x, h: 1, p: tourne ? v2.x : .5, qui: w.id, volet: true }); }
        this._ombre = true; this.version++; }
      if ('pont' in o) { etat.pont = Math.max(0, Math.min(1, +o.pont)); pont.position.y = etat.pont * 9; for (const c of cables) { c.position.y = pont.position.y; c.scale.y = 11.2 - pont.position.y; } solidePont.y = -.3 + pont.position.y; this._ombre = true; this.version++; }
      if ('projecteur' in o) { etat.proj = o.projecteur ? { x: o.projecteur.x, z: o.projecteur.z } : null; faisceau.visible = tache.visible = !!etat.proj; if (etat.proj) tache.position.set(etat.proj.x, .12, etat.proj.z); else tete.rotation.set(.55, 0, .5); }
      if ('heure' in o) etat.heure = o.heure;
      if ('facade' in o) { const k = Math.max(0, Math.min(1, +o.facade)); couvercle.rotation.x = -1.8 * k; salle.visible = k > .001; this._ombre = true; }
    },
    /* l'écran du Palace : la texture de la bande-annonce (16:10) */
    ecran(texture) { ecran.material.map = texture; ecran.material.needsUpdate = true; },
    /* plans nommés de la bande-annonce : { position, visee, champ } ; cible {x,y,z} remplace la visée et emporte la caméra avec elle */
    plan(nom, cible) { const V = { rails: [[-32, 3.6, -32.7], [-52, 3.2, -34], 36], palace: [[13, 40, 30], [13, 10, -18], 32], 'place-dessus': [[13, 74, 16], [13, 0, 4], 30], gare: [[-38, 30, 14], [-49, 6, -22], 30], biscuiterie: [[34, 36, 20], [46, 7, -20], 30], riviere: [[-24, 7, 34], [-24, 3, -10], 36], facade: [[13, 6, 22], [13, 10, -16], 38], salle: [[13, 14, 1], [13, 5.6, -27], 32] }[nom]; if (!V) return null; const v = new T.Vector3(...V[1]), p = new T.Vector3(...V[0]); if (cible) { const d = new T.Vector3(cible.x, cible.y, cible.z).sub(v); v.add(d); p.add(d); } return { position: p, visee: v, champ: V[2] }; },
    ajourer(points) { const u = trous.value; for (let i = 0; i < 8; i++) { const p = points && points[i]; if (p) u[i].set(p.x, p.y, p.z, p.r || 3); else u[i].w = 0; } },
    camera(l, h, cible, zoom) { const c = new T.PerspectiveCamera(30, l / h, 20, 600), d = (l / h > 1.9 ? 160 : 178) / (zoom || 1), a = 58 * PI / 180, v = cible || { x: 0, y: 3, z: 1.5 }; c.position.set(v.x, v.y + Math.sin(a) * d, v.z + Math.cos(a) * d); c.lookAt(v.x, v.y, v.z); c.updateMatrixWorld(); return c; },
    preparer(renderer) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; soleil.shadow.needsUpdate = true; },
    lumieres: { soleil, ciel, appoint }
  };
  const etat = { pont: 0, proj: null, heure: .787 };
  b.regler({ pont: 0, projecteur: null, volets: false }); b.version = 0; b.pas(0);
  b.construction = Math.round(performance.now() - t0); b.atlasLibre = A.reste(); b.atlasLibre2 = A2.reste();
  return b;
}
/* d'un seul coup (bancs), ou par tranches sans figer l'image : BL.bourgParTranches(opt) → Promise<b> */
BL.bourg = (opt) => { const g = faire(opt); let e; while (!(e = g.next()).done); return e.value; };
BL.bourgParTranches = (opt) => new Promise((oui, non) => { const g = faire(opt); let pire = 0; const tranche = () => { try { const t0 = performance.now(), e = g.next(); const d = performance.now() - t0; pire = Math.max(pire, d); (R.BL.tranches = R.BL.tranches || []).push(Math.round(d)); if (e.done) { R.VOYAGES_PREPARE = null; e.value.pireTranche = Math.round(pire); oui(e.value); } else { R.VOYAGES_PREPARE = { scene: 'saint-flocon', fait: e.value, total: 9 }; setTimeout(tranche, 0); } } catch (x) { non(x); } }; tranche(); });
})(typeof window !== 'undefined' ? window : globalThis);

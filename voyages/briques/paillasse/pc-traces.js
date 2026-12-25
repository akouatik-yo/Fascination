/* Paillasse & Compagnie · pc-traces.js : les traces d'une présence (PAPIER § 5). Personne à l'écran, des traces.
 *  Après pc-plan.js et pc-decor-objets.js. Ajoute au catalogue et aux poses (sans toucher aux existants) : le gâteau brûlé de la cuisine.
 *  PC.decor : 'tasse-the', 'patere-blouse' (réserve : le plan la remplace par la carte « blouse »), 'trace-gateau'.
 *  PC.traces.monter pose les cartes peintes de PC.PLAN.cartes (planches `traces` et `affiches`), cuisine comprise ; PC.traces.retirer(idCarte).
 *  await PC.traces.monter(V, { base }) → { cartes, vapeur } (navigateur : THREE) : les cartes prennent la lumière de la pièce ; la vapeur des tasses monte avec PC.pas.
 *  Identifiants posés pour les gags à venir : PC.traces.ids.
 */
(function (R) {
'use strict';
const PC = R.PC, D = PC.decor, PL = PC.PLAN, PI = Math.PI, sin = Math.sin, cos = Math.cos, { K, T, cyl, bx, bo, laiton, boule, deux } = PC.outils, ton = (c, k) => R.GR.ton(c, k);

D['tasse-the'] = (f, v) => { const c = [K.creme, '#9db6bb', K.creme, '#c9a08e'][v % 4];
  T(f, [[3, 0], [3.6, .3], [5.9, 1.2], [6, 1.6], [3.6, 1], [0, .9]], c, { cotes: 30, brille: .55 });
  T(f, [[2.4, 1], [2.7, 1.5], [3.9, 3.6], [4.2, 7.4], [4.45, 8.6], [4, 8.6], [3.7, 7.6], [3.4, 3.8], [0, 2.4]], c, { cotes: 30, brille: .55 });
  cyl(f, 3.75, 3.75, .2, '#7a4a2a', { y: 7.3, cotes: 30, trait: false }); cyl(f, 1.6, 1.6, .06, '#a8713f', { x: -1, y: 7.52, z: .6, cotes: 14, trait: false }); f.tore(4.3, .14, { y: 7.9, couleur: K.bleu, cotes: 30, tube: 3, trait: false });
  f.tube([[4, 7.3, 0], [6.4, 7, 0], [6.6, 4.8, 0], [4, 3.2, 0]], .62, { couleur: c, cotes: 9, brille: .55 }); f.barre([-4.6, 1.5, 3], [-1.6, 1.3, 4.8], .25, { couleur: '#c6cbc8', brille: .9, cotes: 6 }); f.sphere(.8, { x: -1.2, y: 1.4, z: 5, ey: .35, couleur: '#c6cbc8', brille: .9, cotes: 8, etages: 4 }); };

/* la blouse à la patère : épaules, revers, manches, poches ; une manche roussie */
D['patere-blouse'] = (f) => { const c = K.linge;
  bo(f, 62, 7, 3, K.brun, { y: 110, z: -6, motif: 'boisx' }); for (const x of [-22, 0, 22]) { f.tube([[x, 113, -4], [x, 112.6, 1.4], [x, 115.6, 2.4]], .8, { couleur: K.laiton, brille: .9, cotes: 7 }); boule(f, 1.2, x, 116.2, 2.5, K.laiton, { brille: .9 }); }
  f.tore(3, .35, { y: 112, z: -.4, axe: 'z', couleur: K.laitonS, cotes: 14, tube: 4 });
  /* le corps, un peu évasé, en trois plis */
  f.prisme([[-19, 22], [-2, 20], [17, 23], [16, 60], [17.5, 96], [13, 103], [4, 108], [-4, 108], [-13, 103], [-17.5, 96], [-15, 60]], 8, { couleur: c, z: -1, doux: true });
  for (const [x, w] of [[-12, 1.2], [10, 1]]) f.barre([x, 24, 3.2], [x * .7, 76, 3], w, { r2: .2, couleur: ton(c, -.05), cotes: 4, trait: false });
  bx(f, .5, 70, .3, '#a8a698', { x: 1, y: 21, z: 3.2, trait: false }); for (const y of [38, 52, 66, 78]) f.cylindre(1, 1, .7, { x: -1.4, y, z: 3.4, axe: 'z', couleur: K.brun, cotes: 10 });
  /* les revers et le col */ for (const s of [-1, 1]) f.prisme([[s * .5, 80], [s * 10, 100], [s * 6.5, 101], [s * 9, 105], [s * 2.6, 108]], 1, { couleur: ton(c, -.09), z: 3.6 }); f.tore(5, 1.4, { y: 106.5, z: -.6, couleur: ton(c, -.06), cotes: 16, tube: 6, ech: [1, .7, .8] });
  /* les manches qui pendent */ for (const s of [-1, 1]) { f.tube([[s * 14, 99, 0], [s * 20.5, 88, 2], [s * 23, 66, 3], [s * 22, 46, 4]], 5, { r2: 3.7, couleur: ton(c, -.03), cotes: 12 }); cyl(f, 4.1, 4.3, 3, s > 0 ? '#4a3b34' : ton(c, -.08), { x: s * 22, y: 43.4, z: 4, cotes: 14 }); }
  f.tube([[22.3, 52, 4.1], [22, 46.4, 4.05]], 4.15, { couleur: '#8a6a4c', cotes: 12, ouvert: true, trait: false }); for (const [x, y] of [[21, 56], [24.4, 60]]) f.sphere(1.2, { x, y, z: 7, ez: .25, couleur: '#8a6a4c', cotes: 8, etages: 4, trait: false });
  /* les poches, un crayon et un bouchon qui dépassent */ for (const s of [-1, 1]) { bo(f, 11, 11, 1, ton(c, -.05), { x: s * 8.6, y: 36, z: 3.2 }); bx(f, 11.4, 1.4, 1.4, ton(c, -.12), { x: s * 8.6, y: 46.4, z: 3.2 }); }
  bo(f, 8, 8, .8, ton(c, -.05), { x: -8, y: 76, z: 3.4 }); laiton(f, [-9.4, 82, 3.8], [-10.6, 91, 4], .5); f.barre([-7, 82, 3.8], [-6.6, 89, 4], .55, { couleur: K.rouge, cotes: 6 }); cyl(f, 1.6, 1.9, 3.4, '#c4a06c', { x: 10, y: 46.6, z: 3.6, rz: .4 }); };

/* — ce qui manque au catalogue : le gâteau brûlé de la cuisine (les chaussons roussis sont la carte « pantoufles ») — */
const M = PL.modeles, P = PL.poses, ajout = (id, l, h, p, c, tri) => { M[id] = M[id] || { id, auteur: 'D2', forme: 'rien-d2', l, h, p, couleurs: c, tri, reprise: null, mur: false, anime: false }; };
const poser = (id, modele, x, y, z, o) => { if (!P.some((q) => q.id === id)) P.push(Object.assign({ id, modele, x, y, z, ry: 0, ech: 1, v: 0, lot: 'sol' }, o)); };
ajout('trace-gateau', 30, 14, 30, ['#4a3228'], 700);
D['trace-gateau'] = (f) => { T(f, [[8, 0], [3, 1.6], [2.4, 5], [13.4, 6.4], [13.6, 7.2], [0, 7]], K.faience, { cotes: 32, brille: .5 });
  /* le gâteau : un arc entamé, croûte noire, mie brune */ f.cylindre(10, 9.4, 5.6, { y: 7.2, arc: [.5, PI * 2 - .2], couleur: '#8a5a36', cotes: 28 }); f.cylindre(9.6, 8.4, 1, { y: 12.8, arc: [.5, PI * 2 - .2], couleur: '#43302a', cotes: 28 });
  for (const a of [.5, PI * 2 - .2]) { const x = sin(a), z = cos(a), q = [[0, 7.3, 0], [x * 9.8, 7.3, z * 9.8], [x * 9.4, 13, z * 9.4], [0, 13, 0]]; deux(f, q, '#b9854f'); deux(f, q.map(([px, py, pz]) => [px * .98, 9.6 + (py - 7.3) * .18, pz * .98]), '#8f4a40'); }
  for (let i = 0; i < 9; i++) boule(f, .8, sin(i * 1.9 + 1) * (3 + i % 5), 13.8, cos(i * 1.9 + 1) * (3 + i % 5), i % 2 ? '#2f2522' : '#55392c', { cotes: 6, etages: 4, bosses: .6, trait: false });
  f.barre([3, 13.4, -2], [7, 22, -3], .4, { couleur: '#b9bfbd', brille: .9, cotes: 6 }); for (let i = -1; i <= 1; i++) f.barre([3, 13.4, -2], [2.4 + i * .1, 11.6, -1.6 + i * 1], .22, { couleur: '#b9bfbd', brille: .9, cotes: 4 }); bo(f, 2, 5, 1, K.brun, { x: 7.8, y: 21, z: -3.2, rz: -.4 });
  for (let i = 0; i < 5; i++) boule(f, .5, 9 + i * .9, 7.4, 8 - i * 2.3, '#8a5a36', { cotes: 5, etages: 3, trait: false, menu: true }); };
poser('gag:cuisine', 'trace-gateau', 612, 78, 8, { lot: 'cuisine' });

PC.alleger([['tasse-the', .45, .8], ['trace-gateau patere-blouse', .45, 1.5]]);
const TASSES = () => P.filter((p) => p.modele === 'tasse-the');
/* un quadrilatère par carte (PC.PLAN.cartes, contrat § 6.5), un maillage et un appel par planche, alpha prémultiplié, la lumière des murs */
const VS = 'precision highp float;uniform mat4 viewMatrix,projectionMatrix;in vec3 position,normal;in vec2 uv;out vec3 vM,vN;out vec2 u;void main(){vM=position;vN=normal;u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}';
PC.traces = { ids: ['gag:blouse', 'gag:tasse', 'gag:couloir', 'gag:cuisine'], maillages: {},
  /* un gag qui prend un objet retire sa carte (puis V.perdreTout) */
  retirer(id) { for (const k in PC.traces.maillages) { const m = PC.traces.maillages[k], i = m.userData.ids.indexOf(id); if (i < 0) continue; const P = m.geometry.attributes.position; for (let j = 0; j < 4; j++) P.setXYZ(i * 4 + j, 0, -999, 0); P.needsUpdate = true; return true; } return false; },
  async monter(V, o) { o = o || {}; const T3 = R.THREE, GR = R.GR, base = o.base != null ? o.base : (PC.piece && PC.piece.base) || '';
    const plan = o.planches || await (await fetch(base + 'images/planches.json')).json(), maillages = PC.traces.maillages;
    for (const nom of ['affiches', 'traces']) { if (!plan[nom]) continue; const im = await new T3.ImageLoader().loadAsync((PC.IMAGES && PC.IMAGES[nom]) || base + 'images/' + plan[nom].image), t = new T3.Texture(im); t.flipY = false; t.premultiplyAlpha = true; t.colorSpace = T3.NoColorSpace; t.generateMipmaps = true; t.minFilter = T3.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
      const pos = [], nor = [], uv = [], I = [], ids = [], [W, H] = plan[nom].taille;
      for (const c of PL.cartes || []) { const r = c.planche === nom && plan[nom].objets[c.objet]; if (!r) continue; const la = c.h * r[2] / r[3], n = pos.length / 3, co = cos(c.ry), si = sin(c.ry), plat = c.pose === 'plat'; ids.push(c.id);
        for (const [a, b] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const x = a * la, z = plat ? (.5 - b) * c.h : 0; pos.push(c.x + x * co + z * si, c.y + (plat ? 0 : b * c.h), c.z - x * si + z * co); nor.push(plat ? 0 : si, plat ? 1 : 0, plat ? 0 : co); uv.push((r[0] + (a + .5) * r[2]) / W, (r[1] + (1 - b) * r[3]) / H); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
      if (!I.length) continue; const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(I);
      const m = new T3.Mesh(g, new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, uniforms: Object.assign({}, V.U, { uCarte: { value: t } }), vertexShader: VS,
        fragmentShader: GR.GLSL.COMMUN + 'in vec3 vM,vN;in vec2 u;out vec4 s;uniform sampler2D uCarte;' + GR.GLSL.LUMIERE + 'void main(){vec4 t=texture(uCarte,u);if(t.a<.04)discard;float o=ombre(vM+vN*.6,vN);vec3 c=t.rgb/max(t.a,.02);c*=mix(vec3(.90,.88,.90),vec3(1.02),o);c=mix(c,c*uTonSoleil,vitre(vM)*o);vec3 l=vec3(0.);for(int i=0;i<uNL;i++){float d=length((uLampes[i].xyz-vM)*uLampes[i].w);l+=uTeintes[i]*max(0.,1.-d)*.5;}s=vec4(lointain(c+c*l,vM)*t.a,t.a);}' }));
      m.frustumCulled = false; m.renderOrder = 20; m.userData.ids = ids; V.scene.add(m); maillages[nom] = m; }
    /* la vapeur : trois filets translucides par tasse, ondulés dans le nuanceur ; uT avance avec PC.pas */
    const uT = { value: 0 }, pos = [], uv = [], idx = [];
    for (const p of TASSES()) for (let k = 0; k < 3; k++) { const b = pos.length / 3; for (let i = 0; i <= 14; i++) for (const s of [-1, 1]) { pos.push(p.x + (k - 1) * 1.5, p.y + 8.4 * p.ech + i * 1.15, p.z + (k % 2) * .8); uv.push(s, i / 14 + k); } for (let i = 0; i < 14; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    const gv = new T3.BufferGeometry(); gv.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); gv.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); gv.setIndex(idx);
    const vapeur = new T3.Mesh(gv, new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, uniforms: { uT }, vertexShader: 'uniform float uT;varying vec2 u;void main(){u=uv;float k=floor(uv.y),h=fract(uv.y-.0001);vec4 p=viewMatrix*vec4(position,1.);p.x+=sin(h*7.-uT*1.6+k*2.1)*h*1.7+uv.x*(.25+h*.75);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float uT;varying vec2 u;void main(){float k=floor(u.y),h=fract(u.y-.0001);float a=(1.-abs(u.x))*smoothstep(0.,.18,h)*(1.-smoothstep(.45,1.,h))*(.65+.35*sin(h*11.-uT*2.3+k));gl_FragColor=vec4(.98,.97,.94,a*.55);}' }));
    vapeur.frustumCulled = false; vapeur.renderOrder = 8; V.scene.add(vapeur); if (PC.pas) PC.pas.ajouter((dt) => { uT.value = (uT.value + dt) % 600; });
    return { cartes: maillages, vapeur, uT }; } };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);

/* Paillasse & Compagnie · pc-decor-cuisine.js : la cuisine au bout du couloir (x 500…840, z −130…240, plafond 250).
 *  Après pc-plan.js, pc-decor-objets.js et pc-traces.js. Ajoute au catalogue le modèle « cu-piece » (la pièce et ses meubles) et pose dessus les objets de la réserve.
 *  Lot « cuisine » : PC.cuisine.voir(V) ne le dessine que quand l'œil est de ce côté du mur. Le mur peint du fond (z −130) reste à pc-murs ; le nôtre est 1,5 cm derrière.
 *  Que des denrées, des récipients ouverts, ni flamme ni four.
 */
(function (R) {
'use strict';
const PC = R.PC, D = PC.decor, PL = PC.PLAN, PI = Math.PI, sin = Math.sin, cos = Math.cos, { K, T, cyl, bx, bo, laiton, boule, coquille, godet, panier } = PC.outils, ton = (c, k) => R.GR.ton(c, k);
const X0 = 500, X1 = 840, Z0 = -130, Z1 = 240;

D['cu-piece'] = (f) => {
  const plat = (x0, x1, z0, z1, y, c, o) => f.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], Object.assign({ couleur: c, trait: false }, o));
  /* le carrelage en damier, les murs */
  plat(X0, X1, Z0, Z1, 0, '#c9a98a'); for (let i = 0; i < 9; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) plat(X0 + i * 38, Math.min(X1, X0 + (i + 1) * 38), Z0 + j * 37, Z0 + (j + 1) * 37, .15, '#a9705a');
  const mur = (pts, c) => f.face(pts, { couleur: c, trait: false });
  mur([[X0, 0, Z0 - 1.5], [X1, 0, Z0 - 1.5], [X1, 250, Z0 - 1.5], [X0, 250, Z0 - 1.5]], '#ddd0b2');
  mur([[X0 - .5, 0, Z1], [X0 - .5, 0, 102], [X0 - .5, 250, 102], [X0 - .5, 250, Z1]], '#d8c9a8'); mur([[X0 - .5, 0, 12], [X0 - .5, 0, Z0], [X0 - .5, 250, Z0], [X0 - .5, 250, 12]], '#d8c9a8'); mur([[X0 - .5, 205, 102], [X0 - .5, 205, 12], [X0 - .5, 250, 12], [X0 - .5, 250, 102]], '#d8c9a8');
  mur([[X1, 0, Z0], [X1, 0, Z1], [X1, 250, Z1], [X1, 250, Z0]], '#cfc0a0');
  /* lambris vert sourd au bas des murs latéraux, poutres au plafond */
  for (const [x, s] of [[X0, 1], [X1, -1]]) for (let z = Z0 + 10; z < Z1; z += 20) if (!(s > 0 && z > 2 && z < 112)) bo(f, 2, 92, 18.6, z % 40 ? '#6f8a72' : '#66816a', { x: x + s, z, motif: 'boisy' });
  for (const z of [-60, 60, 180]) bo(f, X1 - X0, 14, 14, K.brun, { x: (X0 + X1) / 2, y: 236, z, motif: 'boisx' });
  /* le long du fond : les bas de meubles et le plan de travail à 90 */
  const L = X1 - X0 - 8, cx = (X0 + X1) / 2;
  bx(f, L - 6, 8, 52, K.sombre, { x: cx, z: Z0 + 30 }); bo(f, L, 76, 58, K.chene, { x: cx, y: 8, z: Z0 + 30, motif: 'boisy' });
  for (let i = 0; i < 6; i++) { const x = X0 + 4 + (i + .5) * L / 6, w = L / 6 - 4; bo(f, w, 16, 2, K.miel, { x, y: 65, z: Z0 + 59.6, motif: 'boisx' }); coquille(f, x, 74, Z0 + 61, 4); bo(f, w, 50, 2, i % 3 === 1 ? '#6f8a72' : K.miel, { x, y: 11, z: Z0 + 59.6, motif: 'boisy' }); bx(f, w - 12, 38, .6, i % 3 === 1 ? '#7d987f' : K.clair, { x, y: 17, z: Z0 + 60.8 }); boule(f, 1.7, x + (i % 2 ? -1 : 1) * (w / 2 - 6), 42, Z0 + 62, K.laiton, { brille: .9 }); }
  bo(f, L + 4, 6, 64, K.miel, { x: cx, y: 84, z: Z0 + 32, motif: 'boisx', biseau: 1 });
  /* les étagères, les casseroles et la fenêtre sont PEINTES (mur-cuisine) : ici, la suspension qui réchauffe la table */
  f.barre([668, 250, -8], [668, 184, -8], .5, { couleur: K.fonte, cotes: 5 }); T(f, [[20, 164], [19, 168], [12, 178], [5, 183], [3, 186]], '#6f8a72', { x: 668, z: -8, cotes: 20, brille: .45, ouvert: true }); f.tore(20, .7, { x: 668, y: 164, z: -8, couleur: K.laiton, brille: .9, cotes: 20, tube: 4 }); f.sphere(5, { x: 668, y: 167, z: -8, couleur: '#ffd98a', lueur: 1, cotes: 10, etages: 6, trait: false });
  /* la grande table de la cuisine et ses deux tabourets */
  bo(f, 170, 6, 84, K.miel, { x: 660, y: 72, z: 14, motif: 'boisx', biseau: 1.2 }); bo(f, 156, 10, 70, K.chene, { x: 660, y: 62, z: 14 }); for (const x of [-76, 76]) for (const z of [-32, 32]) T(f, [[3, 0], [4.4, 8], [3, 14], [4.6, 40], [3.4, 56], [5, 62]], K.chene, { x: 660 + x, z: 14 + z, cotes: 14, motif: 'boisy' });
  /* le garde-manger à droite, la huche, le tapis */
  bo(f, 46, 196, 90, '#6f8a72', { x: X1 - 24, z: 190, motif: 'boisy', biseau: 1.4 }); for (const z of [168, 212]) { bo(f, 2, 82, 38, '#7d987f', { x: X1 - 47.6, y: 100, z }); bo(f, 2, 76, 38, '#7d987f', { x: X1 - 47.6, y: 12, z }); boule(f, 2, X1 - 50, 122, z + (z < 190 ? 14 : -14), K.laiton, { brille: .9 }); }
  bo(f, 50, 6, 96, K.miel, { x: X1 - 25, y: 196, z: 190 });
  plat(560, 760, 70, 190, .4, '#a2604c'); plat(568, 752, 78, 182, .55, '#cdb98e'); plat(576, 744, 86, 174, .7, '#8a6258');
};
const M = PL.modeles, P = PL.poses;
M['cu-piece'] = M['cu-piece'] || { id: 'cu-piece', auteur: 'D2', forme: 'rien-d2', l: 340, h: 250, p: 370, couleurs: ['#ddd0b2'], tri: 6000, reprise: null, mur: false, anime: false };
if (!P.some((q) => q.lot === 'cuisine' && q.modele === 'cu-piece')) { let n = 0; const pose = (modele, x, y, z, o) => P.push(Object.assign({ id: 'cu' + (n++), modele, x, y, z, ry: 0, ech: 1, v: n % 5, lot: 'cuisine' }, o));
  pose('cu-piece', 0, 0, 0);
  pose('evier', 618, 76.2, -92, { ech: 1.1 }); pose('robinet', 618, 90, -112); pose('bouilloire', 560, 90, -96, { ry: .4 }); pose('theiere', 596, 90, -94, { ry: -.3 }); pose('passoire', 738, 90, -94); pose('torchon', 784, 55, -66.4, { ech: .8 }); pose('pot-outils', 528, 90, -104); pose('entonnoir-email', 760, 90, -108); pose('plateau-email', 668, 90, -94, { ry: .1 }); pose('tasse-the', 666, 93, -92); pose('mortier', 798, 90, -96); pose('balance-trebuchet', 828, 90, -100, { ry: -.4, ech: .8 });
  pose('soucoupe-biscuits', 690, 78, 30); pose('coupelles', 660, 78, 38, { ry: .1 }); pose('eponge', 724, 78, 0, { ry: .5 }); pose('livre-ouvert', 582, 78, 34, { ry: .25 }); pose('corbeille', 560, 0, -40, { ech: .9 }); pose('panier', 650, 78, -2); pose('theiere', 712, 78, 4, { v: 1, ry: .6, ech: .8 });
  pose('tabouret', 612, 0, 82); pose('tabouret', 716, 0, 86, { ry: .8, v: 1 }); pose('seau', 524, 0, -48); pose('balai', 826, 0, -48); pose('fougere-pendue', 812, 160, -92, { ech: .7 }); pose('caisse-fermee', 526, 0, 200, { ry: PI / 2 }); pose('fougere-pot', 526, 34, 200, { ech: .8 }); pose('cartons', 530, 0, 150, { ry: PI / 2, ech: .7 }); }
/* le mur peint, la lampe chaude et le cadrage. await PC.cuisine.voir(V, { base }) : à appeler une fois, après PC.piece.monter */
const LUMIERE = { x: 668, y: 168, z: -4, r: 230, c: [1, .72, .42], f: .45, toujours: 1 };
if (PL.vues) PL.vues.cuisine = { x: 668, y: 118, z: -100, dist: 232, az: .12, el: .14, champ: 50 };
PC.cuisine = { bornes: { x0: X0, x1: X1, z0: Z0, z1: Z1 }, LUMIERE, mur: null,
  async voir(V, o) { const l = V.lot('d:cuisine'); l.o.visible = (oeil) => oeil.x > 320; if (V.lampes.length < 5 && !V.lampes.includes(LUMIERE)) { LUMIERE.p = LUMIERE.f; V.lampes.push(LUMIERE); }
    const T3 = R.THREE, GR = R.GR, M_ = PL.murs && PL.murs.cuisine; if (!M_ || PC.cuisine.mur) return PC.cuisine.mur;
    const base = (o && o.base) != null ? o.base : (PC.piece && PC.piece.base) || '', im = await new T3.ImageLoader().loadAsync((PC.IMAGES && PC.IMAGES[M_.image]) || base + 'images/' + M_.image + '.webp'), t = new T3.Texture(im); t.flipY = false; t.colorSpace = T3.NoColorSpace; t.minFilter = T3.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    const [W, H] = PL.taillePeinture, pos = [], nor = [], uv = [], I = [];
    for (const P_ of M_.morceaux) { const n = pos.length / 3; for (const [x, y] of P_) { pos.push(x, y, M_.a); nor.push(0, 0, 1); const q = M_.px(x, y); uv.push(q[0] / W, q[1] / H); } for (let i = 1; i < P_.length - 1; i++) I.push(n, n + i, n + i + 1); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(I);
    const m = new T3.Mesh(g, new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, side: T3.DoubleSide, uniforms: Object.assign({}, V.U, { uCui: { value: t } }), vertexShader: 'precision highp float;uniform mat4 viewMatrix,projectionMatrix;in vec3 position,normal;in vec2 uv;out vec3 vM,vN;out vec2 u;void main(){vM=position;vN=normal;u=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: GR.GLSL.COMMUN + 'in vec3 vM,vN;in vec2 u;out vec4 s;uniform sampler2D uCui;' + GR.GLSL.LUMIERE + 'void main(){vec3 c=texture(uCui,u).rgb;float o=ombre(vM,vN);c*=mix(vec3(.93,.90,.90),vec3(1.),o);vec3 l=vec3(0.);for(int i=0;i<uNL;i++){float d=length((uLampes[i].xyz-vM)*uLampes[i].w);l+=uTeintes[i]*max(0.,1.-d)*.22;}s=vec4(lointain(c+c*l,vM),1.);}' }));
    m.frustumCulled = false; m.renderOrder = 2; V.scene.add(m); V.perdreTout(); return (PC.cuisine.mur = m); } };
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);

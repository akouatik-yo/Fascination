/* Paillasse & Compagnie · pc-cuisine.js : la cuisine au bout du couloir et ses neuf expériences.
 *  Après pc-verres.js, pc-rendu.js et pc-decor-cuisine.js. Que des denrées, des récipients ouverts, ni flamme ni four ; aucun texte, aucun chiffre.
 *
 *  K = await PC.cuisine.monter(V, { base })   APRÈS PC.piece.monter(V, { sauf: PC.cuisine.SAUF }) ; pose tout, prépare les nuanceurs
 *     K.dessiner(dt, V)                        à mettre dans PC.rendu.apres
 *     K.bas(px, py) · K.bouge(px, py) · K.haut(annule)     le doigt : toucher = lancer, prendre et glisser = verser, vide = tourner la vue
 *     K.aller(id) · K.large() · K.lancer(id) · K.ranger(id) (le torchon) · K.avancer(secondes) (essais) · K.xp[id] · K.vit
 *  Identifiants : exp:tour_densite, exp:chou_rouge, exp:lait_magique, exp:volcan_maison, exp:raisins_danse, exp:lampe_lave, exp:ballon_levure, exp:oeuf_vinaigre, exp:fluide_maizena
 *  Bus : vu, reaction { exp, cible, phase }, son { nom, force }, goutte, verse
 *  Une expérience ne calcule rien tant qu'elle n'a rien à faire ; simulations à pas FIXE (1/60 s).
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, T = R.THREE, GR = R.GR, PI = Math.PI, sin = Math.sin, cos = Math.cos, TAU = PI * 2;
const C = PC.cuisine = PC.cuisine || {};
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), doux = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t;
const YT = 78, YP = 90, ZT = 24, ZP = -94;           /* dessus de la table, du plan de travail */

/* ce que la cuisine retire de la table et du plan de travail pour faire de la place */
const OTE = ['bouilloire', 'theiere', 'trace-gateau', 'soucoupe-biscuits', 'coupelles', 'eponge', 'livre-ouvert', 'panier', 'passoire', 'plateau-email', 'tasse-the', 'entonnoir-email', 'mortier', 'balance-trebuchet'];
C.SAUF = PC.PLAN.poses.filter((p) => p.lot === 'cuisine' && OTE.includes(p.modele)).map((p) => p.id);

/* ═════════ les verres propres à la cuisine ═════════ */
const arr = (p, r) => PC.verre.arrondi(p, r);
const verreNeuf = (id, profil, forme, lisere) => { const m = { id, profil, forme: forme || 'becher', lisere: lisere || .2, bec: 0 }; m.h = profil[profil.length - 1][1]; m.r = Math.max(...profil.map((q) => q[0])); m.capacite_mL = 200; PC.verres[id] = m; return m; };
verreNeuf('c-colonne', arr([[0, 0], [4.3, 0], [4.3, 19.6], [4.5, 20]], [0, 1.1, 0, 0]), 'becher', .24);
verreNeuf('c-gobelet', arr([[0, 0], [2.9, 0], [3.5, 10.2], [3.62, 10.5]], [0, .8, 0, 0]), 'becher', .2);
verreNeuf('c-bouteille', arr([[0, 0], [4.9, 0], [4.9, 11], [1.55, 16], [1.55, 19.2], [1.75, 19.6]], [0, 1.2, 2.4, 1.6, 0, 0]), 'flacon', .28);
verreNeuf('c-soda', arr([[0, 0], [3.4, 0], [4.3, 16.4], [4.45, 16.8]], [0, .8, 0, 0]), 'becher', .22);
verreNeuf('c-bocal', arr([[0, 0], [5.4, 0], [5.6, 8.6], [4.9, 10.2], [4.9, 11.4], [5.15, 11.8]], [0, 2, 2.2, .8, 0, 0]), 'flacon', .3);
verreNeuf('c-cruche', arr([[0, 0], [3.2, 0], [3.6, 6.4], [2.6, 8.6], [3.1, 10.4]], [0, 1.2, 1.8, 1, 0]), 'flacon', .22);

/* ═════════ nuanceurs ═════════ */
const BRUIT = `
float h1(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float br(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + 1.), f.x), f.y); }
float fbm(vec2 p){ return br(p) * .55 + br(p * 2.13 + 7.1) * .3 + br(p * 4.37 + 3.3) * .15; }
float sat(float x){ return clamp(x, 0., 1.); }
`;
const PREM = () => ({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
const matiere = (vs, fs, uniforms, o) => new T.ShaderMaterial(Object.assign(PREM(), { vertexShader: vs, fragmentShader: 'precision highp float;' + BRUIT + fs, uniforms }, o || {}));
const VS = 'varying vec3 vN, vV, vL; varying vec2 vU; void main(){ vU = uv; vL = position; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -p.xyz; gl_Position = projectionMatrix * p; }';
const maille = (geo, mat, o) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; if (o != null) m.renderOrder = o; return m; };
const tour = (prof, cotes) => new T.LatheGeometry(prof.map((q) => new T.Vector2(Math.max(0, q[0]), q[1])), cotes || 48);
/* la paroi d'un contenu : le profil intérieur du verre, de son fond à la hauteur `haut` */
const paroi = (modele, ech, haut, n) => { const p = [[0, PC.verre.EP + .03]]; n = n || 44; const r = (y) => PC.verre.rayon(modele, Math.max(PC.verre.EP * 1.05, y)) * ech; p[0] = [0, (PC.verre.EP + .03) * ech]; for (let i = 0; i <= n; i++) { const y = (PC.verre.EP + .04) + (haut / ech - PC.verre.EP - .04) * Math.pow(i / n, 1.15); p.push([r(y) * .992, y * ech]); } return tour(p); };
const disque = (cotes, anneaux) => { const g = new T.RingGeometry(0, 1, cotes || 56, anneaux || 1); g.rotateX(-PI / 2); return g; };

/* ── un liquide teinté, avec le panache d'un versement ── uY : niveau (cm), uA : couleur de départ, uB : couleur qui arrive, uM : part arrivée */
const F_LIQ = `varying vec3 vN, vV, vL; uniform float uY, uM, uT, uFond, uTrouble, uMousse; uniform vec3 uA, uB; uniform float uOa, uOb;
void main(){ if (vL.y > uY) discard; vec3 N = normalize(vN), V = normalize(vV); float f = max(dot(N, V), 0.);
  float a = atan(vL.z, vL.x), prof = (uY - vL.y) / max(uY, .1);
  float n = fbm(vec2(a * 3.2 + sin(vL.y * .7 + uT) * .5, vL.y * .55 - uT * .35)); float n2 = fbm(vec2(a * 7. - uT * .5, vL.y * 1.3 + uT * .2));
  float front = uM * 2.3 - .55; float k = smoothstep(front + .12, front - .12, prof + (n - .5) * 1.1 + (n2 - .5) * .35); k = max(k, smoothstep(.85, 1., uM));
  float fil = (1. - smoothstep(0., .14, abs(prof + (n - .5) * 1.1 - front))) * sat(uM * (1. - uM) * 5.);
  vec3 c = mix(uA, uB, k); float op = mix(uOa, uOb, k); op = sat(op + fil * .35 + uTrouble * .3 * smoothstep(.55, 1., prof)); c = mix(c, uB * .7, fil);
  float bord = smoothstep(0., .75, f); c *= mix(.62, 1.08, bord); op = sat(op + (1. - bord) * .22);
  c += vec3(1.) * pow(sat(dot(N, normalize(vec3(.35, -.55, .75)))), 6.) * .28;     /* la lumière ressort en bas, à l'opposé du jour */
  float m = (uY - vL.y) / max(fwidth(vL.y), 1e-4); float li = 1. - smoothstep(.6, 2.2, m);
  c = mix(c, vec3(1.), li * .6); op = max(op, li * .75);
  gl_FragColor = vec4(c * op, op); }`;
const F_SURF = `varying vec3 vL; uniform float uM, uOa, uOb, uT, uMousse; uniform vec3 uA, uB; void main(){ float r = length(vL.xz); float k = smoothstep(.0, .5, uM + (fbm(vL.xz * 3. + uT * .4) - .5) * .5 * step(.001, uM)); vec3 c = mix(uA, uB, k); float op = mix(uOa, uOb, k) * .8;
  c = mix(c, vec3(1.), .28 + .3 * smoothstep(.3, -1., vL.z)); float rim = smoothstep(.86, .97, r); c = mix(c, vec3(1.), rim * .7); op = max(op, rim * .8); gl_FragColor = vec4(c * op, op); }`;
/* un contenu : paroi et surface. y0 : pied du verre ; reglages : uY (cm au-dessus du pied), couleurs, part */
const liquide = (verre, o) => { const M = PC.verres[verre.pose.modele], e = verre.pose.ech || 1, H = M.h * e * .93; const U = { uY: { value: o.y || 0 }, uM: { value: 0 }, uT: { value: 0 }, uFond: { value: 0 }, uTrouble: { value: o.trouble || 0 }, uMousse: { value: 0 }, uA: { value: new T.Color(o.a) }, uB: { value: new T.Color(o.b || o.a) }, uOa: { value: o.oa == null ? .35 : o.oa }, uOb: { value: o.ob == null ? .75 : o.ob } };
  const p = maille(paroi(verre.pose.modele, e, H), matiere(VS, F_LIQ, U), 1), s = maille(disque(), matiere(VS, F_SURF, U), 2), g = new T.Group(); g.add(p, s); g.position.set(verre.pose.x, verre.pose.y, verre.pose.z); verre.contenu.add(g);
  const L = { U, g, niveau(y) { U.uY.value = y; s.position.y = y; const r = PC.verre.rayon(verre.pose.modele, Math.max(.2, y / e)) * e * .99; s.scale.set(r, 1, r); s.visible = p.visible = y > .25; }, couleurs(a, b, oa, ob) { U.uA.value.set(a); U.uB.value.set(b); U.uOa.value = oa; U.uOb.value = ob; U.uM.value = 0; }, rayon: (y) => PC.verre.rayon(verre.pose.modele, Math.max(.2, y / e)) * e, H, U_: U }; L.niveau(o.y || 0); return L; };

/* ── les grains : bulles de gaz, mousse, gouttes. Une plaque face à l'œil par grain ── */
const V_GR = 'attribute vec4 aP; attribute vec4 aC; varying vec2 vU; varying vec4 vC; void main(){ vU = position.xy * 2.; vC = aC; vec4 p = viewMatrix * vec4(aP.xyz, 1.); p.xy += position.xy * aP.w * 2.; p.z += aP.w * .6; gl_Position = projectionMatrix * p; }';
const F_GR = `varying vec2 vU; varying vec4 vC; uniform int uGenre; void main(){ float r = length(vU); if (r > 1.) discard; float w = max(fwidth(r), 1e-3); float a = 1. - smoothstep(1. - w * 1.5, 1., r); vec2 l = vU - vec2(-.34, .38);
  if (uGenre == 0) { float an = smoothstep(.52, .9, r); float e = 1. - smoothstep(.10, .24, length(l)); float e2 = (1. - smoothstep(.06, .16, length(vU - vec2(.3, -.42)))) * .6; vec3 bord = mix(vC.rgb * .55, vec3(1.), smoothstep(-.2, -.9, vU.y) * .8 + smoothstep(.93, .8, r) * .35); float al = an * .92 + .08; vec4 s = vec4(bord * al, al); s = vec4(vec3(1.) * sat(e + e2), sat(e + e2)) + s * (1. - sat(e + e2)); gl_FragColor = s * a * vC.a; }
  else if (uGenre == 1) { if (a < .5) discard; float z = sqrt(max(0., 1. - r * r)); vec3 n = vec3(vU, z); float d = dot(n, normalize(vec3(-.5, .65, .55))); vec3 c = vC.rgb * (.91 + .12 * d); c = mix(c, vec3(1.), .42 * smoothstep(.45, .92, r)); c = mix(c, vC.rgb * .80, smoothstep(.92, 1., r) * .7); c = mix(c, vec3(1.), (1. - smoothstep(.05, .17, length(l))) * .85); gl_FragColor = vec4(c, 1.); }
  else { float z = sqrt(max(0., 1. - r * r)); vec3 n = vec3(vU, z); float d = dot(n, normalize(vec3(-.5, .65, .55))); vec3 c = vC.rgb * (.66 + .38 * d); c += vC.rgb * pow(sat(dot(n, normalize(vec3(.45, -.6, .65)))), 5.) * .55; c = mix(c, vC.rgb * .5, smoothstep(.75, 1., r) * .6); c = mix(c, vec3(1.), (1. - smoothstep(.10, .26, length(l))) * .95); float al = vC.a * a; gl_FragColor = vec4(c * al, al); } }`;
const grains = (n, genre) => { const base = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.setIndex(base.index); g.setAttribute('position', base.attributes.position); const P = new Float32Array(n * 4), K = new Float32Array(n * 4), aP = new T.InstancedBufferAttribute(P, 4), aC = new T.InstancedBufferAttribute(K, 4); aP.setUsage(T.DynamicDrawUsage); aC.setUsage(T.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aC', aC); g.instanceCount = 0;
  const m = maille(g, matiere(V_GR, F_GR, { uGenre: { value: genre } }, genre === 1 ? { transparent: false, depthWrite: true, blending: T.NoBlending, side: T.DoubleSide } : { side: T.DoubleSide }), genre === 1 ? 0 : 4); let q = 0;
  return { m, debut() { q = 0; }, mettre(x, y, z, r, c, a) { if (q >= n || r <= 0) return; P[q * 4] = x; P[q * 4 + 1] = y; P[q * 4 + 2] = z; P[q * 4 + 3] = r; K[q * 4] = c[0]; K[q * 4 + 1] = c[1]; K[q * 4 + 2] = c[2]; K[q * 4 + 3] = a == null ? 1 : a; q++; }, fin() { g.instanceCount = q; aP.needsUpdate = aC.needsUpdate = true; m.visible = q > 0; }, vider() { q = 0; this.fin(); } }; };

/* ── un filet qui coule : un tube refait le long d'une courbe ── */
const F_FIL = `varying vec3 vN, vV; varying vec2 vU; uniform vec3 uC; uniform float uOp, uT; void main(){ vec3 N = normalize(vN), V = normalize(vV); float f = abs(dot(N, V)); vec3 c = uC * mix(.82, 1.18, f); float e = pow(sat(dot(N, normalize(vec3(-.45, .5, .75)))), 12.); float on = br(vec2(vU.x * 26. - uT * 9., vU.y * 4.)); c += vec3(.9) * e + on * .08; float a = sat(uOp + e); gl_FragColor = vec4(c * a, a); }`;
const filet = () => { const N = 22, S = 8, g = new T.BufferGeometry(), P = new Float32Array((N + 1) * (S + 1) * 3), Q = new Float32Array((N + 1) * (S + 1) * 3), U = new Float32Array((N + 1) * (S + 1) * 2), I = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { U[(i * (S + 1) + j) * 2] = i / N; U[(i * (S + 1) + j) * 2 + 1] = j / S; if (i < N && j < S) { const a = i * (S + 1) + j, b = a + S + 1; I.push(a, b, b + 1, a, b + 1, a + 1); } }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Q, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I);
  const u = { uC: { value: new T.Color('#ffffff') }, uOp: { value: .8 }, uT: { value: 0 } }, m = maille(g, matiere(VS, F_FIL, u, { side: T.DoubleSide }), 3); m.visible = false;
  return { m, u, /* a → b en tombant (arc : d'abord vers le côté) ; r rayon ; tete, queue : 0..1 */
    tirer(a, b, r, couleur, op, t, tete, queue) { if (couleur) u.uC.value.set(couleur); if (op != null) u.uOp.value = op; u.uT.value = t || 0; const k0 = queue || 0, k1 = tete == null ? 1 : tete; const pt = (s) => [mel(a[0], b[0], s), mel(a[1], b[1], s * s * .75 + s * .25), mel(a[2], b[2], s)];
      for (let i = 0; i <= N; i++) { const s = mel(k0, k1, i / N), p = pt(s), q = pt(s + .01); let tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let ux = -ty, uy = tx, uz = 0; let lu = Math.hypot(ux, uy, uz); if (lu < 1e-3) { ux = 1; uy = 0; lu = 1; } ux /= lu; uy /= lu; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux; const rr = r * (1.25 - .45 * s) * (1 + .12 * sin(s * 31 - (t || 0) * 22)) * (i === 0 || i === N ? .6 : 1);
          for (let j = 0; j <= S; j++) { const w = j / S * TAU, c = cos(w), sn = sin(w), o = (i * (S + 1) + j) * 3, nx = ux * c + vx * sn, ny = uy * c + vy * sn, nz = uz * c + vz * sn; P[o] = p[0] + nx * rr; P[o + 1] = p[1] + ny * rr; P[o + 2] = p[2] + nz * rr; Q[o] = nx; Q[o + 1] = ny; Q[o + 2] = nz; } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; m.visible = true; },
    couper() { m.visible = false; } }; };

/* ── l'ombre posée ── */
const F_OMBRE = 'varying vec2 vU; uniform float uF; uniform vec3 uC; void main(){ vec2 p = vU * 2. - 1.; float r = length(p); float a = (1. - smoothstep(.35, 1., r)) * uF; float l = exp(-pow((r - .42) * 6., 2.)) * step(.0, p.x) * uF * .5; gl_FragColor = vec4(vec3(.33, .28, .34) * a + (uC * .5 + .5) * l, sat(a + l * .6)); }';
const ombre = (x, y, z, r, f, c) => { const g = new T.PlaneGeometry(r * 2.7, r * 2.1); g.rotateX(-PI / 2); const m = maille(g, matiere(VS, F_OMBRE, { uF: { value: f == null ? .32 : f }, uC: { value: new T.Color(c || '#ffffff') } }, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), -5); m.position.set(x + r * .22, y + .06, z - r * .1); return m; };

/* ═════════ les solides (au trait, comme le décor) ═════════ */
const forme = (fn) => { const f = GR.forme(); f.lisse(true); fn(f); return PC.rendu.solideLisse(f.fin()); };
const piece3 = (fn) => PC.rendu.maillage(forme(fn));
const cuillere = (f) => { const c = '#c9c6bd'; f.sphere(1.5, { ex: 1.25, ey: .38, ez: .82, couleur: c, brille: .9, cotes: 24 }); f.barre([1.5, .1, 0], [4, 1.5, 0], .28, { couleur: c, brille: .9, cotes: 10 }); f.barre([4, 1.5, 0], [9.5, 3.4, 0], .3, { r2: .55, couleur: c, brille: .9, cotes: 10 }); };
const coupelle = (f, r, c) => f.tour([[r * .55, 0], [r * .62, .25], [r, 1.15], [r * 1.05, 1.3], [r * .9, 1.22], [r * .55, .55], [0, .5]], { couleur: c || '#dcd6c6', cotes: 36, brille: .45, ouvert: true });
const raisin = (f, g) => { f.sphere(.66, { ex: 1.4, ey: .82, couleur: '#96501f', bosses: .34, graine: g || 5, cotes: 18, etages: 11, brille: .35 }); };
const bouchonLiege = (f) => { f.tour([[.95, -.9], [1.15, .85], [1.05, .95]], { couleur: '#c39862', cotes: 24 }); f.cylindre(1.0, 1.0, .06, { y: .96, couleur: '#d8b27c', cotes: 24, trait: false }); f.sphere(.14, { x: .3, y: .25, z: 1.05, couleur: '#8f6a40', trait: false }); f.sphere(.1, { x: -.45, y: -.3, z: 1.0, couleur: '#8f6a40', trait: false }); };
const piecette = (f) => { f.cylindre(1.25, 1.25, .34, { centre: true, couleur: '#c9973f', cotes: 32, brille: .9 }); f.tore(.85, .1, { y: .2, couleur: '#e2bb6a', brille: .9, cotes: 28, tube: 6 }); };
/* « avec un adulte » : une rondelle de bois debout, une grande main et une petite */
const mains = (f) => { f.cylindre(2.3, 2.3, .7, { axe: 'z', y: 2.3, couleur: '#b98552', cotes: 36, brille: .15 }); f.cylindre(2.0, 2.0, .1, { axe: 'z', y: 2.3, z: .4, couleur: '#f0e3c6', cotes: 36, trait: false }); const main = (x, y, e, c) => f.groupe({ x, y, z: .52, ech: e }, () => { f.sphere(.55, { ez: .15, couleur: c, trait: false, cotes: 16 }); [[-.42, .62, .36], [-.14, .82, 0], [.16, .84, -.04], [.45, .66, -.2]].forEach(([a, b, r]) => f.barre([a * .7, .15, 0], [a, b, 0], .13, { couleur: c, trait: false, cotes: 8 })); f.barre([-.3, -.1, 0], [-.82, .28, 0], .14, { couleur: c, trait: false, cotes: 8 }); f.boite(.7, .5, .1, { y: -.85, couleur: c, trait: false }); }); main(-.55, 2.35, 1.25, '#9a5a44'); main(.85, 1.85, .78, '#c4785a'); };
const reveil = (f) => { f.cylindre(3.1, 3.1, 1.6, { axe: 'z', y: 3.6, couleur: '#6f8a72', cotes: 40, brille: .45 }); f.tore(3.0, .28, { axe: 'z', y: 3.6, z: .85, couleur: '#c9973f', brille: .9, cotes: 40 }); f.cylindre(2.7, 2.7, .1, { axe: 'z', y: 3.6, z: .84, couleur: '#f0e8d4', cotes: 40, trait: false }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; f.boite(.14, .45, .05, { x: sin(a) * 2.25, y: 3.6 + cos(a) * 2.25, z: .93, rz: -a, centre: true, couleur: '#5b4638', trait: false }); } for (const s of [-1, 1]) f.barre([s * 1.6, 1.2, 0], [s * 2.4, 0, .3], .3, { couleur: '#c9973f', brille: .8 }); f.sphere(.55, { y: 7, couleur: '#c9973f', brille: .9 }); };
const aiguilles = () => { const g = new T.Group(), a = piece3((f) => { f.boite(.22, 2.1, .12, { y: -.25, couleur: '#3c2a20' }); }), b = piece3((f) => { f.boite(.34, 1.45, .12, { y: -.2, couleur: '#3c2a20' }); f.cylindre(.3, .3, .2, { axe: 'z', couleur: '#c9973f', brille: .9 }); }); b.position.z = .08; g.add(a, b); g.tourner = (t) => { a.rotation.z = -t * TAU; b.rotation.z = -t * TAU / 12; }; return g; };

/* le premier plan de la table : des denrées et des ustensiles, bas, au bord, entre les expériences */
const premierPlan = (f) => { const h = PC.hasard(19), bois = '#c99a62', laiton = '#c9973f';
  const g = (x, z, ry, fn) => f.groupe(z > 0 ? { x, y: YT, z: 52.5, ry: ry || 0, ech: .72 } : { x, y: YT, z, ry: ry || 0 }, fn);
  g(579, -20, .2, () => { /* le sac de farine et sa pelle */ f.tour([[4.6, 0], [5.6, 2], [5.3, 6], [3.4, 9], [4.4, 10.6], [3.9, 10.9]], { couleur: '#d9c69a', cotes: 20 }); f.tour([[3.6, 9.6], [2.4, 10.8], [0, 11.3]], { couleur: '#f6f2e6', cotes: 20, trait: false }); f.tore(3.5, .3, { y: 9, couleur: '#8f5f3a', cotes: 20, tube: 5 }); f.barre([5, .6, 3], [11, .8, 5], .45, { couleur: bois, cotes: 8 }); f.sphere(1.5, { x: 12, y: .8, z: 5.4, ex: 1.3, ey: .45, couleur: bois, cotes: 14 }); });
  g(614, 48, -.15, () => { /* la planche, les demi-citrons */ f.boite(19, 1.1, 11, { couleur: bois, biseau: .5 }); for (const [x, z] of [[-4, 1], [2.4, -1.6]]) { f.tour([[2.7, 1.1], [2.5, 2.4], [1.6, 3.4], [0, 3.9]], { x, z, couleur: '#f0c93a', cotes: 24, brille: .3 }); } f.cylindre(2.4, 2.4, .5, { x: 5.6, y: 1.1, z: 2.4, couleur: '#f7dd70', cotes: 28 }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; f.barre([5.6, 1.65, 2.4], [5.6 + cos(a) * 1.9, 1.65, 2.4 + sin(a) * 1.9], .12, { couleur: '#fff3c4', cotes: 5, trait: false }); } });
  g(641, 49, .1, () => { /* le bol d'œufs */ f.tour([[2.6, 0], [3, .4], [6, 3.6], [6.4, 4], [5.6, 3.7], [2.8, 1.2], [0, 1.1]], { couleur: '#6f8a72', cotes: 36, brille: .45, ouvert: true }); for (const [x, y, z, c] of [[-2.2, 3, .6, '#e8c296'], [1.9, 3, 1.4, '#f4ead8'], [.3, 3, -2.2, '#d9a873'], [0, 4.7, 0, '#efdcbb']]) f.sphere(1.9, { x, y, z, ey: 1.25, couleur: c, cotes: 18, brille: .3 }); });
  g(668, 50, -.5, () => { /* le rouleau */ f.barre([-7, 2, 0], [7, 2, 0], 2, { couleur: '#d8ac72', cotes: 20 }); for (const s of [-1, 1]) f.barre([s * 7, 2, 0], [s * 11, 2, 0], .7, { couleur: '#8f5f3a', cotes: 10 }); });
  g(691, 49, .3, () => { /* le fouet */ f.barre([-9, .8, 0], [-2, .9, 0], .8, { couleur: '#b4533e', cotes: 10 }); for (let k = -2; k <= 2; k++) { let p = [-2, .9, 0]; for (let i = 1; i <= 8; i++) { const a = i / 8 * PI, q = [-2 + 9 * (1 - cos(a)) / 2, .9 + Math.abs(k) * .25 * sin(a), k * 1.15 * sin(a)]; f.barre(p, q, .16, { couleur: '#c9c6bd', brille: .9, cotes: 5, trait: false }); p = q; } } });
  g(712, 49, 0, () => { /* le pot de miel et sa cuillère */ f.tour([[3, 0], [4, 1], [4.1, 5], [2.9, 6.6], [3.1, 7.2]], { couleur: '#d89a2e', cotes: 24, brille: .6 }); f.cylindre(3.4, 3.4, .9, { y: 7.2, couleur: '#8f5f3a', cotes: 24 }); f.barre([3.5, .5, 3], [11, .6, 4], .35, { couleur: bois, cotes: 8 }); f.sphere(1, { x: 11.6, y: .8, z: 4.1, ex: 1.2, couleur: '#c48b3f', cotes: 12 }); });
  g(733, 48, 0, () => { /* les pommes */ for (const [x, z, c] of [[-3.4, 0, '#b8443a'], [3, -1.5, '#93a83f'], [.6, 4, '#c9623a']]) { f.sphere(3, { x, y: 2.8, z, ey: .9, couleur: c, cotes: 22, brille: .35 }); f.barre([x, 5.2, z], [x + .6, 6.8, z], .18, { couleur: '#66432c', cotes: 5 }); } });
  g(596, -18, 0, () => { /* le chou rouge entier */ f.sphere(5.2, { y: 4.6, ey: .9, couleur: '#6d3f6e', bosses: .12, graine: 4, cotes: 26, brille: .2 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .4; f.sphere(3.4, { x: cos(a) * 3.6, y: 2.4, z: sin(a) * 3.6, ey: .75, ex: .9, couleur: '#8a5688', bosses: .2, graine: i + 2, cotes: 16 }); } });
  g(622, -17, 0, () => { /* la botte de carottes */ for (let i = 0; i < 4; i++) { const z = i * 2.2 - 3, x = h() * 2; f.barre([-6 + x, 1.3, z], [6 + x, .6, z + h() - .5], 1.25, { r2: .2, couleur: '#dd7a2a', cotes: 12 }); for (const d of [-1, 0, 1]) f.barre([-6 + x, 1.3, z], [-11 + x + h(), 1 + h() * 1.5, z + d * 1.4], .28, { couleur: '#5f8a48', cotes: 5 }); } });
  g(672, -18, .2, () => { /* le sucre et le sel */ for (const [x, ht, c] of [[-4, 8, '#e8e1cd'], [3.5, 6.4, '#c9d6cf']]) { f.cylindre(3, 3, ht, { x, couleur: c, cotes: 24, brille: .45 }); f.cylindre(3.2, 3.2, 1.2, { x, y: ht, couleur: bois, cotes: 24 }); f.sphere(.7, { x, y: ht + 1.6, couleur: laiton, brille: .9 }); f.boite(3.4, 2.2, .1, { x, y: ht * .4, z: 3, couleur: '#fff7e2' }); } });
  g(718, -15, -.2, () => { /* la bouteille de vinaigre et l'huile */ for (const [x, c] of [[-3, '#d8c46a'], [3.4, '#c9a53c']]) { f.tour([[2.4, 0], [2.6, .6], [2.6, 8], [1, 10.6], [.9, 13]], { x, couleur: c, cotes: 20, brille: .6 }); f.cylindre(1.05, 1.05, 1.1, { x, y: 13, couleur: '#8f5f3a', cotes: 14 }); } }); };

/* ═════════ l'expérience : la base ═════════ */
/* S = scènes dessinées dans l'ordre : sol (ombres), puis les verres du fond vers l'œil (dos, contenu, face), puis devant (filets, grains, choses tenues) */
const base = (id, x, y, z, o) => ({ id, x, y, z, h: o.h || 14, rayon: o.rayon || 12, adulte: !!o.adulte, vue: Object.assign({ x, y: y + (o.vy == null ? 8 : o.vy), z, dist: o.dist || 56, az: 0, el: o.el == null ? .24 : o.el, champ: 40 }), etat: 'prete', t: 0, sol: new T.Scene(), devant: new T.Scene(), verres: [], saisies: [], decor: null, sale: false });
const verre = (X, modele, dx, dz, o) => { o = o || {}; const e = o.ech || 1, pose = { modele, x: X.x + dx, y: (o.y == null ? X.y : o.y) + .02, z: X.z + dz, ech: e, rz: 0, ry: o.ry || 0, liquide: o.liquide || null }, lot = PC.verre.lot([pose], 48), G = { pose, lot, contenu: new T.Scene(), maison: Object.assign({}, pose), visible: true,
    dos(V) { lot.dessiner(V, 'rien'); lot.maille.geometry.setDrawRange(0, lot.dos); V.gl.render(lot.scene, V.persp); }, face(V) { lot.maille.geometry.setDrawRange(lot.dos, 1e9); V.gl.render(lot.scene, V.persp); },
    bouger(d) { Object.assign(pose, d); lot.reposer(0, pose); } }; X.verres.push(G); if (o.ombre !== false) { G.ombre = ombre(pose.x, o.y == null ? X.y : o.y, pose.z, PC.verres[modele].r * e, .3, o.teinte); X.sol.add(G.ombre); } return G; };
/* une chose qu'on peut toucher ou prendre : centre (fonction), rayon en cm, toucher(), prendre(), mener(point du plan), lacher() */
const saisie = (X, o) => { X.saisies.push(o); return o; };

/* un récipient qu'on prend ou qu'on touche, et qui va verser dans un autre : cible(x, y, z du bec au-dessus) */
const verseur = (X, G, o) => { const maison = [G.pose.x, G.pose.y, G.pose.z], M = PC.verres[G.pose.modele], e = G.pose.ech, H = M.h * e, W = { G, maison, pos: maison.slice(), rz: 0, reste: 1, auto: null, tenu: false, verse: false, t: 0, o, centre: maison.slice() };
  const n0 = G.pose.liquide ? G.pose.liquide.n : 0, liq = G.pose.liquide;
  const poser = () => { const s = W.rz, p = G.pose; /* la pose tourne autour du pied : on la recale pour que le milieu du récipient reste en pos */ const cx = -sin(s) * H * .5, cy = cos(s) * H * .5; const n = o.niveau ? (Math.abs(s) < .02 ? -.5 : o.niveau()) : W.reste < .05 ? -.5 : n0 * W.reste; if (liq) { liq.n = n; /* le plan d'eau reste horizontal, à hauteur du milieu du verre penché */ liq.y = Math.abs(s) < .02 || n <= 0 ? undefined : W.pos[1] + H * .5 + (n - .5) * H * Math.max(.34, Math.abs(cos(s))); if (n <= 0 && Math.abs(s) >= .02) liq.y = -999; } G.bouger({ x: W.pos[0] - cx, y: W.pos[1] + H * .5 - cy, z: W.pos[2], rz: s, liquide: liq }); if (G.ombre) G.ombre.visible = Math.abs(W.pos[0] - maison[0]) + Math.abs(W.pos[1] - maison[1]) < 1; };
  const bec = () => { const s = W.rz, c = cos(s), sn = sin(s), r = M.profil[M.profil.length - 1][0] * e * (s > 0 ? -1 : 1), lx = r, ly = H; return [G.pose.x + c * lx - sn * ly, G.pose.y + sn * lx + c * ly, G.pose.z]; };
  const sens = () => (maison[0] < o.cible()[0] ? -1 : 1);       /* à gauche de la cible : penche vers la droite (rz négatif) */
  const au = () => { const c = o.cible(), s = sens(); return [c[0] + s * H * .62, c[1] + 1.2 - H * .5 + H * .25, c[2]]; };
  W.lancer = (fin) => { if (W.auto || W.reste <= .01) return false; W.auto = { t: 0, fin }; return true; };
  W.raz = () => { W.pos = maison.slice(); W.rz = 0; W.reste = 1; W.auto = null; W.tenu = false; W.verse = false; poser(); };
  W.vit = () => !!W.auto || W.tenu || Math.abs(W.pos[0] - maison[0]) + Math.abs(W.pos[1] - maison[1]) + Math.abs(W.rz) > .02;
  W.pas = (dt) => { W.t += dt; let verse = false; const d = o.duree || 1.6; if (W.auto) { const a = W.auto; a.t += dt; const p = au(), s = sens(), aller = .55, tient = d;
        const k = a.t < aller ? doux(a.t / aller) : a.t < aller + tient ? 1 : 1 - doux((a.t - aller - tient) / .55); W.pos = [mel(maison[0], p[0], k), mel(maison[1], p[1], k) + sin(k * PI) * 5, mel(maison[2], p[2], k)]; W.rz = s * 1.95 * (a.t < aller ? doux((a.t - aller * .5) / (aller * .9)) : a.t < aller + tient ? 1 : k); verse = a.t > aller * 1.1 && a.t < aller + tient;
        if (a.t > aller + tient + .55) { W.auto = null; W.pos = maison.slice(); W.rz = 0; if (a.fin) a.fin(); } poser(); }
      else if (W.tenu) { const c = o.cible(), dx = W.pos[0] - c[0], pres = doux(1 - (Math.abs(dx) - H * .7) / 6) * doux((W.pos[1] - (c[1] - H * .6)) / 4), vise = (dx < 0 ? -1 : 1) * 1.95 * pres; W.rz += (vise - W.rz) * Math.min(1, dt * 7); verse = pres > .8 && Math.abs(W.rz) > 1.6 && W.reste > .01; poser(); }
      else if (W.vit()) { const k = 1 - Math.exp(-dt * 7); for (let i = 0; i < 3; i++) W.pos[i] += (maison[i] - W.pos[i]) * k; W.rz += (0 - W.rz) * k; if (!(Math.abs(W.pos[0] - maison[0]) + Math.abs(W.pos[1] - maison[1]) + Math.abs(W.rz) > .03)) { W.pos = maison.slice(); W.rz = 0; } poser(); }
      if (verse && W.reste > 0) { const q = Math.min(W.reste, dt / d * (o.part || 1.15)); W.reste -= q; const b = bec(), c = o.cible(); o.couler(q, dt); X.filet.tirer(b, [c[0] + (W.rz < 0 ? .5 : -.5) * (o.decale || 0), o.surface ? o.surface() : c[1], c[2]], o.filet || .32, o.couleur, o.op == null ? .8 : o.op, W.t); if (!W.verse) { W.verse = true; PC.bus.dire('son', { nom: 'versement', force: .5 }); PC.bus.dire('verse', { de: G.pose.modele, vers: X.id, reactif: o.nom }); } }
      else if (W.verse) { W.verse = false; X.filet.couper(); } };
  saisie(X, { centre: () => [W.pos[0], W.pos[1] + H * .5, W.pos[2]], rayon: o.prise || Math.max(2.6, H * .5), toucher: () => o.toucher ? o.toucher() : W.lancer(), prendre: () => { if (W.auto) return false; X.demarrer(); W.tenu = true; return true; }, mener: (p) => { W.pos = [p[0], Math.max(maison[1], p[1] - H * .5 + 2.5), maison[2] + (o.cible()[2] - maison[2]) * doux(1 - Math.abs(p[0] - o.cible()[0]) / 14)]; }, lacher: () => { W.tenu = false; }, plan: () => maison[2] });
  return W; };

const XP = [];
const exp = (id, fab) => XP.push({ id, fab });

/* ═════════ 1. la tour des densités ═════════ */
/* de bas en haut : miel, liquide vaisselle, eau colorée, huile. Le plus lourd traverse ce qui est plus léger et se range à sa place. */
const COUCHES = [['#d98a0c', .82, 'miel'], ['#18a864', .84, 'savon'], ['#2f74e0', .7, 'eau'], ['#f4cf3a', .6, 'huile']];
const F_TOUR = `varying vec3 vN, vV, vL; uniform vec4 uH, uO; uniform vec3 uC[4]; uniform float uT, uOnde, uTroubl, uMiel;
void main(){ vec3 N = normalize(vN), V = normalize(vV); float f = max(dot(N, V), 0.); float a = atan(vL.z, vL.x);
  float w = uOnde * (.42 * sin(a * 2. + uT * 6.3 + vL.y) + .25 * sin(a * 5. - uT * 9.1)); float wf = .07 * sin(a * 3. + uT * .7);
  float y = vL.y + w + wf * step(.5, vL.y);
  int k = -1; float b0 = 0., b1 = uH.x; if (y < uH.x) k = 0; else if (y < uH.y) { k = 1; b0 = uH.x; b1 = uH.y; } else if (y < uH.z) { k = 2; b0 = uH.y; b1 = uH.z; } else if (y < uH.w) { k = 3; b0 = uH.z; b1 = uH.w; } else discard;
  vec3 c = k == 0 ? uC[0] : k == 1 ? uC[1] : k == 2 ? uC[2] : uC[3]; float op = k == 0 ? uO.x : k == 1 ? uO.y : k == 2 ? uO.z : uO.w;
  float bord = smoothstep(0., .8, f); float dedans = fbm(vec2(a * 2.4 + float(k) * 3., vL.y * .5 - uT * (k == 0 ? .015 : .05)));
  if (k == 0 && uMiel < .5) { /* l'eau teintée de la bouteille : elle garde sa couleur (elle prenait celle du miel) */ c *= mix(.62, 1.1, bord); c += vec3(1., .55, .8) * pow(sat(dot(N, normalize(vec3(.35, -.3, .85)))), 6.) * .3; }
  else if (k == 0) { c = mix(vec3(.50, .22, .01), vec3(1., .66, .10), sat(bord * .85 + (dedans - .5) * .7)); c += vec3(1., .75, .25) * pow(sat(dot(N, normalize(vec3(.4, -.3, .85)))), 5.) * .35; }
  else if (k == 3) { c *= mix(.72, 1.1, bord); c += (dedans - .5) * .10; }
  else if (k == 2) { c *= mix(.55, 1.12, bord); c += vec3(.35, .75, 1.) * pow(sat(dot(N, normalize(vec3(.35, -.4, .85)))), 6.) * .4; c += (dedans - .5) * .12; }
  else { c *= mix(.6, 1.1, bord); c = mix(c, vec3(.55, 1., .72), pow(sat(dot(N, normalize(vec3(.3, -.2, .9)))), 4.) * .45); }
  op = sat(op + (1. - bord) * .28);
  /* bulles prises dans le miel et le savon, gouttelettes dans l'huile */
  vec2 g = vec2(a * 4.3, vL.y * 1.55 - (k == 3 ? uT * .09 : k == 1 ? uT * .03 : 0.)); vec2 i = floor(g), q = fract(g) - .5 - (vec2(h1(i), h1(i + 9.1)) - .5) * .6; float rb = .05 + .11 * h1(i + 3.7); float d = length(q * vec2(.9, 1.4)); if (h1(i + 1.3) > (k == 1 ? .68 : .87) && k != 2) { float an = smoothstep(rb, rb - .04, d) * smoothstep(rb - .09, rb - .04, d); c = mix(c, vec3(1., .97, .85), an * .8); op = max(op, an * .9); }
  /* le ménisque de chaque étage : une ligne claire au sommet, une ombre juste au-dessus */
  float px = max(fwidth(vL.y), 1e-4); float haut = (b1 - y) / px, bas = (y - b0) / px;
  if (b1 - b0 > .2) { float li = 1. - smoothstep(1., 3., haut); c = mix(c, vec3(1., .98, .92), li * .7); op = max(op, li * .85); if (k > 0) { float om = (1. - smoothstep(2., 9., bas)) * .35; c *= 1. - om; op = max(op, om); } }
  /* un trait de lumière debout */
  float t1 = 1. - smoothstep(.02, .06, abs(N.x + .50)); float t2 = 1. - smoothstep(.01, .03, abs(N.x - .68)); c = mix(c, vec3(1.), t1 * .38 + t2 * .22); op = sat(op + t1 * .2);
  gl_FragColor = vec4(clamp(c, 0., 1.) * op, op); }`;
const F_ETAGE = `varying vec3 vL; uniform vec3 uCo; uniform float uOp; void main(){ float r = length(vL.xz); vec3 c = mix(uCo, vec3(1.), .14 + .30 * smoothstep(.5, -1., vL.z)); float rim = smoothstep(.84, .97, r); c = mix(c, vec3(1., .98, .9), rim * .65); float a = sat(uOp * .62 + rim * .35); gl_FragColor = vec4(c * a, a); }`;
/* les couches d'un verre, de bas en haut : liste [couleur, opacité] de 4 (les vides ont hauteur nulle) */
const colonne = (G, liste, eau) => { const e = G.pose.ech || 1, M = PC.verres[G.pose.modele], U = { uH: { value: new T.Vector4() }, uO: { value: new T.Vector4(...liste.map((c) => c[1])) }, uC: { value: liste.map((c) => new T.Color(c[0])) }, uT: { value: 0 }, uOnde: { value: 0 }, uTroubl: { value: 0 }, uMiel: { value: eau ? 0 : 1 } };
  const g = new T.Group(); g.position.set(G.pose.x, G.pose.y, G.pose.z); g.add(maille(paroi(G.pose.modele, e, M.h * e * .95, 60), matiere(VS, F_TOUR, U), 1));
  const E = liste.map((c, i) => { const u = { uCo: { value: new T.Color(c[0]) }, uOp: { value: c[1] } }, m = maille(disque(), matiere(VS, F_ETAGE, u), 2 + i * .1); m.visible = false; g.add(m); return m; }); G.contenu.add(g);
  return { U, niveaux(H) { U.uH.value.set(H[0], H[1], H[2], H[3]); let b = 0; for (let i = 0; i < 4; i++) { const h = H[i], vide = h - b < .15; b = h; const r = PC.verre.rayon(G.pose.modele, Math.max(.2, h / e)) * e * .99; E[i].visible = !vide; E[i].position.y = h; E[i].scale.set(r, 1, r); } } }; };

exp('exp:tour_densite', () => { const X = base('exp:tour_densite', 693, YT, ZT + 2, { h: 22, rayon: 13, dist: 50, vy: 12.5, el: .2 });
  X.pres = false; X.torchonPres = [15, 4]; const vueLarge = Object.assign({}, X.vue), vuePres = Object.assign({}, X.vue, { dist: 36, y: X.y + 10, el: .2 }); X.cadrage = () => (X.pres ? vuePres : vueLarge);
  const G = verre(X, 'c-colonne', 0, 0, { teinte: '#f4a818' }), col = colonne(G, COUCHES), vol = [0, 0, 0, 0], vu = [0, 0, 0, 0], HC = 4.5; X.filet = filet(); X.filet2 = filet(); X.devant.add(X.filet.m, X.filet2.m);
  const haut = (k) => { let h = .2; for (let i = 0; i <= k; i++) h += vu[i] * HC; return h; };
  const chute = []; let onde = 0, objets = [], lances = 0;
  const cu = piece3(cuillere); cu.visible = false; X.devant.add(cu);
  const W = COUCHES.map((c, i) => { const dx = [-11.8, -7.6, 7.6, 11.8][i], F = verre(X, 'flacon-petit', dx, [3.2, 1.4, 1.4, 3.2][i] - 1, { ech: 1.15, liquide: { t: new T.Color(c[0]).toArray().map((v) => Math.min(.98, v * .95 + .03)), n: .62 }, teinte: c[0] });
    const w = verseur(X, F, { nom: c[2], part: 1.02, duree: c[2] === 'miel' ? 2.0 : 1.5, couleur: c[0], op: Math.min(.95, c[1] + .1), filet: c[2] === 'miel' ? .3 : .24, cible: () => [X.x + (dx < 0 ? -.6 : .6), X.y + 21.5, X.z], surface: () => X.y + 21.2,
      couler: (q) => { vol[i] = Math.min(1, vol[i] + q); if (!chute.some((o) => o.i === i && o.verse)) chute.push({ i, t: 0, verse: true }); const o = chute.find((z) => z.i === i && z.verse); o.encore = .08; }, toucher: () => { X.demarrer(); w.lancer(); } }); return w; });
  /* les trois objets attendent dans une coupelle */
  const OBJ = [{ nom: 'piece', f: piecette, stop: () => .55, x: -1.7, poids: 1 }, { nom: 'raisin', f: raisin, stop: () => haut(0) + .65, x: .1, poids: .55 }, { nom: 'bouchon', f: bouchonLiege, stop: () => haut(3) + .35, x: 1.8, poids: .1 }];
  X.decor = (f) => { f.groupe({ x: X.x + 1, y: X.y, z: X.z + 9 }, () => coupelle(f, 4, '#cfd8d0')); };
  const repos = [[-.8, 1.0, 9.6], [1.1, 1.5, 8.6], [2.4, 1.5, 9.9]];
  objets = OBJ.map((o, i) => { const m = piece3(o.f); X.devant.add(m); const ob = Object.assign({ m, etat: 'coupelle', y: 0, v: 0, t: 0 }, o); saisie(X, { centre: () => m.position.toArray(), rayon: 1.6, toucher: () => jeter(ob), actif: () => ob.etat === 'coupelle' && X.plein() }); return ob; });
  const placer = () => objets.forEach((o, i) => { o.etat = 'coupelle'; o.m.position.set(X.x + repos[i][0], X.y + repos[i][1], X.z + repos[i][2]); o.m.rotation.set(i === 0 ? .15 : 0, i, i === 2 ? .3 : 0); if (o.m.parent !== X.devant) X.devant.add(o.m); });
  const jeter = (o) => { if (o.etat !== 'coupelle') return; o.etat = 'vol'; o.t = 0; o.de = o.m.position.toArray(); PC.bus.dire('son', { nom: 'clic', force: .3 }); };
  X.plein = () => vol.every((v) => v > .9);
  X.raz = () => { vol.fill(0); vu.fill(0); chute.length = 0; onde = 0; lances = 0; W.forEach((w) => w.raz()); X.filet.couper(); X.filet2.couper(); cu.visible = false; placer(); X.file = []; col.niveaux([.2, .2, .2, .2]); col.U.uOnde.value = 0; };
  X.file = [];
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'verre', phase: 'active' }); } };
  X.lancer = () => { X.demarrer(); if (!X.plein()) { X.file = [0, 1, 2, 3].filter((i) => vol[i] < .5); X.att = 0; return true; } const o = objets.filter((q) => q.etat === 'coupelle'); if (o.length) { o.forEach((q, i) => { q.attend = i * .9; q.etat = 'file'; }); return true; } return false; };
  X.pas = (dt) => { X.t += dt; let vit = false;
    if (X.file.length) { vit = true; if (!W.some((w) => w.auto)) { X.att -= dt; if (X.att <= 0) { W[X.file.shift()].lancer(); X.att = .1; } } }
    for (const w of W) { w.pas(dt); vit = vit || w.vit(); }
    const sert = W.some((w) => w.verse); cu.visible = sert; if (sert) { cu.position.set(X.x + .2, X.y + 20.9, X.z); const i = W.findIndex((w) => w.verse); cu.rotation.y = i < 2 ? PI : 0; }
    /* ce qui arrive tombe de la cuillère jusqu'à son étage */
    let coule = false; for (let n = chute.length - 1; n >= 0; n--) { const o = chute[n]; o.t += dt; o.encore -= dt; if (o.encore <= 0) o.verse = false; const k = o.i, surf = haut(k), tete = Math.min(1, o.t * (k === 0 ? 1.1 : 1.7)), queue = o.verse ? 0 : (o.q = (o.q || 0) + dt * (k === 0 ? 1.2 : 2)); vit = true;
      if (tete >= 1 || !o.verse) { vu[k] += (vol[k] - vu[k]) * Math.min(1, dt * (k === 0 ? 2.2 : 3.5)); onde = Math.min(1, onde + dt * (k === 0 ? .8 : 2)); }
      if (queue < 1 && !coule) { coule = true; X.filet2.tirer([X.x + .1, X.y + 21, X.z], [X.x - .3 + sin(o.t * 4) * .35, X.y + Math.max(.6, surf - .2), X.z], k === 0 ? .42 : .24, ['#ffab1c', '#2fd184', '#4a90f0', '#ffd94a'][k], .93, o.t, tete, queue); }
      if (queue >= 1 && Math.abs(vol[k] - vu[k]) < .01) { vu[k] = vol[k]; chute.splice(n, 1); } }
    if (!coule) X.filet2.couper();
    const monte = vu.every((v) => v > .9); if (monte !== X.pres) { X.pres = monte; if (C.K && C.K.ou === X) C.K.cadrerSur(X); }
    onde *= Math.exp(-dt * 1.3); if (onde > .008) vit = true; else onde = 0; col.U.uOnde.value = onde * .55; col.U.uT.value += dt; col.niveaux([haut(0), haut(1), haut(2), haut(3)]);
    for (const o of objets) { if (o.etat === 'file') { vit = true; o.attend -= dt; if (o.attend <= 0) { o.etat = 'coupelle'; jeter(o); } } else if (o.etat === 'vol') { vit = true; o.t += dt; const k = doux(o.t / .7); o.m.position.set(mel(o.de[0], X.x + o.x, k), mel(o.de[1], X.y + 22.5, k) + sin(k * PI) * 3, mel(o.de[2], X.z, k)); if (o.t >= .7) { o.etat = 'coule'; o.v = 40; o.y = 22.5; } }
        else if (o.etat === 'coule') { vit = true; const dessus = haut(3), stop = o.stop(); let vmax = 40, y = o.y; if (y < dessus) { vmax = y > haut(2) ? 9 : y > haut(1) ? 6 : y > haut(0) ? 2.6 : .9; vmax *= .4 + o.poids; } o.v += (vmax - o.v) * Math.min(1, dt * 9); if (y > stop) { y -= o.v * dt; if (y <= stop) { y = stop; o.etat = 'pose'; o.t = 0; if (o.nom !== 'piece') onde = Math.min(1, onde + .25); PC.bus.dire('goutte', {}); } } o.y = y; o.m.position.y = X.y + y; o.m.rotation.x += dt * o.v * .12 * (o.etat === 'coule' ? 1 : 0); }
        else if (o.etat === 'pose') { o.t += dt; if (o.t < 2.5) { vit = true; o.m.position.y = X.y + o.y + sin(o.t * 7) * Math.exp(-o.t * 2) * (o.nom === 'piece' ? 0 : .35); o.m.rotation.x *= .92; } } }
    if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'verre', phase: 'finie' }); }
    return vit; };
  X.lancable = () => !X.plein() || objets.some((o) => o.etat === 'coupelle');
  X.raz(); return X; });

/* ═════════ 2. le chou rouge ═════════ */
exp('exp:chou_rouge', () => { const X = base('exp:chou_rouge', 599, YT, ZT + 3, { h: 15, rayon: 15, dist: 52, vy: 6.5, el: .26, adulte: true });
  const VIOLET = '#6a2fa8', ROSE = '#f02a70', BLEU = '#12a392', T0 = [['#e6d98c', .32], ['#bfe0ea', .28], ['#e8ecde', .42]], FIN = [ROSE, VIOLET, BLEU];
  const Gs = [-8.6, 0, 8.6].map((dx, i) => verre(X, 'c-gobelet', dx, 0, i === 1 ? {} : { liquide: { t: i ? [.10, .68, .57] : [.95, .18, .50], n: -.5 } }));
  const L = Gs.map((G, i) => liquide(G, { y: 4, a: T0[i][0], b: FIN[i], oa: T0[i][1], ob: .8 }));
  const bulles = grains(140, 0), mousse = grains(260, 1); X.filet = filet(); X.filet2 = filet(); X.devant.add(X.filet.m, X.filet2.m, mousse.m, bulles.m);
  const et = [0, 1, 2].map(() => ({ y: 4, part: 0, jus: 0, mele: 0 })); let fizz = -1, but = 1, meleur = null;
  const J = verre(X, 'c-cruche', 13.6, 6, { liquide: { t: [.45, .16, .68], n: .7 }, teinte: VIOLET });
  const W = verseur(X, J, { nom: 'chou_rouge', part: .34, duree: 1.25, couleur: VIOLET, op: .9, filet: .3, prise: 4.5, cible: () => [Gs[but].pose.x, X.y + 12.5, X.z], surface: () => X.y + L[but].U.uY.value,
    couler: (q) => { const e = et[but]; if (e.jus < 1) { e.jus = Math.min(1, e.jus + q * 3.6); e.y = 4 + e.jus * 3.4; } }, toucher: () => X.lancer() });
  const suivre = () => { if (!W.tenu) return; let m = 1e9; Gs.forEach((G, i) => { const d = Math.abs(W.pos[0] - G.pose.x); if (d < m && et[i].jus < 1) { m = d; but = i; } }); };
  X.file = [];
  /* le verre rose pris et vidé dans le bleu-vert : ça mousse, et le violet revient */
  const W2 = [0, 2].map((i) => { const autre = 2 - i; const w = verseur(X, Gs[i], { niveau: () => et[i].y / PC.verres['c-gobelet'].h, nom: 'melange', part: .8, duree: 1.6, couleur: FIN[i], op: .85, filet: .35, decale: 1, cible: () => [Gs[autre].pose.x, X.y + 12.5, X.z], surface: () => X.y + L[autre].U.uY.value,
      couler: (q) => { if (fizz < 0) { fizz = 0; meleur = autre; L[autre].couleurs(FIN[autre], VIOLET, .8, .82); } et[autre].y = Math.min(9, et[autre].y + q * 3.5); et[i].y = Math.max(.3, et[i].y - q * 7.4); }, toucher: () => { if (et[0].jus >= 1 && et[2].jus >= 1 && fizz < 0) w.lancer(() => {}); else X.lancer(); } });
    const s = X.saisies[X.saisies.length - 1], pr = s.prendre; s.prendre = () => (et[i].jus >= 1 && et[autre].jus >= 1 && fizz < 0 ? pr() : false); return w; });
  saisie(X, { centre: () => [Gs[1].pose.x, X.y + 5, X.z], rayon: 4.5, toucher: () => X.lancer() });
  const synchro = () => et.forEach((e, i) => { L[i].niveau(e.y); if (meleur !== i) L[i].U.uM.value = e.jus; });
  X.raz = () => { W.raz(); W2.forEach((w) => w.raz()); et.forEach((e, i) => { e.y = 4; e.jus = 0; L[i].couleurs(T0[i][0], FIN[i], T0[i][1], .8); }); fizz = -1; meleur = null; X.file = []; X.filet.couper(); bulles.vider(); mousse.vider(); synchro(); Gs.forEach((g, i) => { L[i].g.position.set(g.pose.x, g.pose.y, g.pose.z); L[i].g.rotation.z = 0; }); };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'verres', phase: 'active' }); } };
  X.lancer = () => { X.demarrer(); const R_ = [0, 1, 2].filter((i) => et[i].jus < 1); if (R_.length) { if (!X.file.length && !W.auto) X.file = R_; return true; } if (fizz < 0) { W2[0].lancer(); return true; } return false; };
  X.lancable = () => fizz < 0;
  const h = PC.hasard(31), GRAINS = Array.from({ length: 260 }, () => [h(), h(), h(), h()]);
  X.pas = (dt) => { X.t += dt; let vit = false; suivre();
    if (X.file.length) { vit = true; if (!W.auto) { but = X.file.shift(); W.reste = Math.max(W.reste, .35); W.lancer(); } }
    W.pas(dt); vit = vit || W.vit();
    for (const w of W2) { w.pas(dt); vit = vit || w.vit(); }
    /* le contenu suit le verre pris */
    [0, 2].forEach((i) => { const p = Gs[i].pose, g = L[i].g; g.position.set(p.x, p.y, p.z); g.rotation.z = p.rz; g.visible = Math.abs(p.rz) < .02 && et[i].y > .35; L[i].U.uY.value = et[i].y; });
    L.forEach((l) => { l.U.uT.value += dt * (vit || fizz >= 0 && fizz < 6 ? 1 : 0); });
    synchro();
    mousse.debut(); bulles.debut();
    if (fizz >= 0) { fizz += dt; if (fizz < 9) vit = true; const G = Gs[meleur], y = X.y + et[meleur].y, r = L[meleur].rayon(et[meleur].y) * .95; L[meleur].U.uM.value = doux((fizz - .2) / 2.2); L[1].U.uT.value += dt;
      const monte = doux(fizz / 1.2) * (1 - doux((fizz - 4) / 5));
      for (let i = 0; i < 260; i++) { const g = GRAINS[i], k = g[0]; if (k > monte * 1.15) continue; const a = g[1] * TAU, rr = Math.sqrt(g[2]) * (r - .25), dome = (1 - (rr / r) * (rr / r)) * 1.6 + .6; mousse.mettre(G.pose.x + cos(a) * rr, y + g[3] * dome * monte, G.pose.z + sin(a) * rr, (.22 + .34 * g[3] * g[1]) * (1 - .4 * doux((fizz - 5) / 4)), [.82, .70, .93]); }
      for (let i = 0; i < 90; i++) { const g = GRAINS[i * 2], k = (g[3] + fizz * (.5 + g[2])) % 1; if (fizz > 6 + g[0] * 2) continue; const a = g[1] * TAU + k, rr = Math.sqrt(g[0]) * (r - .5); bulles.mettre(G.pose.x + cos(a) * rr, X.y + .6 + k * (et[meleur].y - .8), G.pose.z + sin(a) * rr, .12 + .16 * g[2], [.85, .8, .95]); } }
    mousse.fin(); bulles.fin();
    if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'verres', phase: 'finie' }); }
    return vit; };
  X.raz(); return X; });

/* ═════════ 3. le lait magique ═════════ */
/* Le lait ne porte pas la couleur : il porte la carte « d'où vient chaque point » (déplacement), advectée à pas fixe. La couleur se lit ensuite dans le dessin de départ : les marbrures restent nettes. */
const V_PLEIN = 'varying vec2 vU; void main(){ vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const F_FLOT = `varying vec2 vU; uniform vec4 uS[5]; uniform vec4 uDoigt; uniform vec2 uDv;
float paroi(vec2 x){ return smoothstep(.497, .40, length(x - .5)); }
/* la fonction de courant : des rouleaux autour de chaque goutte de savon */
float psi(vec2 x){ float s = 0.; for (int i = 0; i < 5; i++) { vec4 q = uS[i]; if (q.w <= 0.) continue; float t = q.z, F = q.w * smoothstep(0., .25, t) * exp(-t / 9.); if (F < .004) continue; vec2 d = x - q.xy; float r = length(d), a = atan(d.y, d.x), Rf = .06 + .40 * (1. - exp(-t * .55));
    float env = exp(-pow((r - Rf * .72) / (.10 + .10 * min(t, 3.) / 3.), 2.));
    s += F * env * (.0125 * sin(a * 6. + float(i) * 2.1 + 1.3 * sin(t * .5) + r * 9.) + .007 * sin(a * 11. - float(i) * 4. - t * .9 - r * 17.));
    s += F * (fbm(x * 6.5 + vec2(float(i) * 7.3, t * .22)) - .5) * .040 * smoothstep(.5, .06, abs(r - Rf * .6)) * smoothstep(.2, 1.4, t); }
  return s * paroi(x); }
void main(){ vec2 x = vU; float e = .006; vec2 v = vec2(psi(x + vec2(0., e)) - psi(x - vec2(0., e)), psi(x - vec2(e, 0.)) - psi(x + vec2(e, 0.))) / (2. * e);
  float savon = 0.;
  for (int i = 0; i < 5; i++) { vec4 q = uS[i]; if (q.w <= 0.) continue; float t = q.z; vec2 d = x - q.xy; float r = length(d) + 1e-5; vec2 n = d / r; float a = atan(d.y, d.x);
    float Rf = .03 + .36 * (1. - exp(-t * 1.5)); float lobes = 1. + .38 * sin(a * 7. + float(i) * 3.) + .22 * sin(a * 13. - float(i) * 1.7 + t * .6);
    /* la peau du lait se déchire : tout part du savon, par doigts */
    v += n * q.w * exp(-t * 1.25) * smoothstep(0., .08, t) * .42 * lobes * exp(-pow((r - Rf * .7) / .17, 2.)) * smoothstep(0., .03, r);
    savon = max(savon, q.w * (1. - smoothstep(.025, .075, r)) * (1. - smoothstep(.0, 1.6, t))); }
  v *= paroi(x); vec2 dd = x - uDoigt.xy; float r2 = uDoigt.z * uDoigt.z, ga = exp(-dot(dd, dd) / r2), cr = uDv.x * dd.y - uDv.y * dd.x; v += (uDv * ga + vec2(-dd.y, dd.x) * cr * 2. * ga / r2) * paroi(x);
  gl_FragColor = vec4(v, savon, 1.); }`;
/* la carte : chaque point va chercher d'où il vient (pas du milieu) */
const F_CARTE = `varying vec2 vU; uniform sampler2D uD, uV; uniform float uDt; void main(){ vec2 x = vU; vec2 v = texture2D(uV, x).xy; v = texture2D(uV, x - v * uDt * .5).xy; vec4 c = texture2D(uD, x - v * uDt); gl_FragColor = vec4(c.xy - v * uDt, max(c.z, texture2D(uV, x).z * .9), 1.); }`;
const F_LAIT = `varying vec3 vL, vN, vV; uniform sampler2D uD; uniform float uT, uR, uVif; uniform vec4 uG[14]; uniform vec3 uK[14]; uniform vec4 uS[5];
void main(){ vec2 p = vec2(vL.x, -vL.z) / uR; float r = length(p); vec2 uv = p * .5 + .5; vec4 d = texture2D(uD, uv); vec2 o = uv + d.xy;
  vec2 q = (o - .5) * 2.; vec2 ond = vec2(fbm(q * 7.) - .5, fbm(q * 7. + 4.7) - .5); q += ond * .075;
  vec3 lait = vec3(.972, .958, .915); vec3 c = lait;
  float grain = fbm(q * 15.) - .5, veine = fbm(q * 27. + 11.) - .5;
  for (int i = 0; i < 14; i++) { vec4 g = uG[i]; float l = length(q - g.xy) + grain * .055; float k = smoothstep(g.z, g.z * .55, l); if (k <= 0.) continue; float dens = sat(k * g.w * (1.08 + veine * 1.15)); vec3 teinte = mix(uK[i], uK[i] * uK[i], smoothstep(.55, 1., k) * .35); c = mix(c, teinte, dens); }
  c = mix(c, lait, sat(d.z * .85));
  /* la surface : un peu de relief suit les marbrures, le bord remonte, la lampe s'y reflète */
  float lum = dot(c, vec3(.3, .55, .15)); float gx = dFdx(lum), gy = dFdy(lum); c *= 1. + clamp((gx - gy) * 1.4, -.09, .09);
  c *= 1. - .16 * smoothstep(.62, 1., r) * smoothstep(-.3, .9, dot(p / max(r, .001), vec2(-.5, .86)));
  float men = smoothstep(.955, .99, r); c = mix(c, vec3(1.), men * .55 * smoothstep(-.2, -.8, p.y)); c = mix(c, c * .86, men * .5);
  float ref = smoothstep(.20, .0, length((p - vec2(-.34, .50)) * vec2(1., 2.3))); c += vec3(1., .96, .86) * ref * .34; c += vec3(1.) * smoothstep(.05, .0, length((p - vec2(-.52, .36)) * vec2(1., 1.8))) * .5;
  for (int i = 0; i < 5; i++) { vec4 s = uS[i]; if (s.w <= 0. || s.z > 1.2) continue; float l = length(uv - s.xy); c += vec3(1.) * exp(-pow((l - s.z * .12) / .007, 2.)) * (1. - s.z / 1.2) * .30; }
  float a = 1. - smoothstep(1. - fwidth(r), 1., r); gl_FragColor = vec4(c * a, a); }`;
const PEINTURES = [['#e0243c', [[-.30, .14, .25], [.16, -.36, .17], [.60, .30, .13]]], ['#1668d8', [[.26, .18, .26], [-.24, -.34, .18], [-.66, .02, .12]]], ['#f4b512', [[.0, -.02, .19], [-.12, .50, .18], [.55, -.22, .15], [-.55, -.42, .12]]], ['#12a058', [[.04, .36, .14], [-.46, .44, .13], [.34, -.62, .12], [.66, -.02, .10]]]];
exp('exp:lait_magique', () => { const RL = 10.4, X = base('exp:lait_magique', 648, YT, ZT + 4, { h: 6, rayon: 12, dist: 35, vy: 1, el: .94 }); const V = C.V, gl = V.gl;
  X.decor = (f) => { f.groupe({ x: X.x, y: X.y, z: X.z }, () => { f.tour([[7.6, 0], [8.2, .45], [10.6, 1.0], [12.6, 2.05], [12.75, 2.3], [12.35, 2.4], [11.2, 1.85], [10.5, 1.15], [0, 1.05]], { couleur: '#d9d5c6', cotes: 72, brille: .45, ouvert: true }); f.tore(12.55, .17, { y: 2.33, couleur: '#3a6a9a', cotes: 72, tube: 8, brille: .5 }); f.tore(11.55, .07, { y: 2.06, couleur: '#3a6a9a', cotes: 72, tube: 6, trait: false }); }); f.groupe({ x: X.x + 14.6, y: X.y, z: X.z + 2 }, () => { coupelle(f, 2.9, '#c9d6cf'); f.cylindre(2.0, 2.0, .2, { y: .75, couleur: '#9fe0b0', cotes: 28, trait: false, brille: .6 }); }); };
  const rt = (n) => new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, depthBuffer: false, stencilBuffer: false }); let A = rt(320), B = rt(320); const VIT = rt(128);
  const uS = Array.from({ length: 5 }, () => new T.Vector4()), uDoigt = new T.Vector4(.5, .5, .06, 0), uDv = new T.Vector2();
  const passe = (fs, uniforms) => new T.ShaderMaterial({ uniforms, vertexShader: V_PLEIN, fragmentShader: 'precision highp float;' + BRUIT + fs, depthTest: false, depthWrite: false, blending: T.NoBlending });
  const flot = passe(F_FLOT, { uS: { value: uS }, uDoigt: { value: uDoigt }, uDv: { value: uDv } }), carte = passe(F_CARTE, { uD: { value: null }, uV: { value: VIT.texture }, uDt: { value: 1 / 30 } });
  const sc = new T.Scene(), cam = new T.Camera(), tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const quad = maille(tri, flot); sc.add(quad);
  const G = [], K = []; PEINTURES.forEach(([c, L]) => L.forEach(([x, y, r]) => { G.push(new T.Vector4(x, y, r, .94)); K.push(new T.Color(c)); })); while (G.length < 14) { G.push(new T.Vector4(9, 9, .01, 0)); K.push(new T.Color('#fff')); }
  const u = { uD: { value: null }, uT: { value: 0 }, uR: { value: RL }, uVif: { value: 0 }, uG: { value: G }, uK: { value: K }, uS: { value: uS } };
  const gm = disque(96, 6); gm.scale(RL, 1, RL); const lait = maille(gm, matiere(VS, F_LAIT, u), 1); lait.position.set(X.x, X.y + 1.62, X.z); X.sol.add(ombre(X.x, X.y, X.z, 12.4, .26)); X.sol.add(lait); X.lait = lait;
  /* le coton-tige */
  const tige = piece3((f) => { f.barre([0, .5, 0], [0, 12, 0], .24, { couleur: '#efe9da', cotes: 12, brille: .3 }); f.sphere(.55, { y: .7, ey: 1.6, couleur: '#fbf8ef', cotes: 16 }); f.sphere(.5, { y: 12, ey: 1.5, couleur: '#fbf8ef', cotes: 12 }); });
  const repos = () => { tige.position.set(X.x + 14.4, X.y + 1.4, X.z + 2); tige.rotation.set(-.1, 0, -.75); }; X.devant.add(tige);
  const efface = () => { const a = gl.getRenderTarget(), c = gl.getClearColor(new T.Color()), al = gl.getClearAlpha(); gl.setClearColor(0, 0); for (const t of [A, B]) { gl.setRenderTarget(t); gl.clear(true, false, false); } gl.setRenderTarget(a); gl.setClearColor(c, al); u.uD.value = A.texture; };
  let n = 0, age = 99, plonge = null, tenu = false, dernier = null, pair = false;
  X.compiler = async () => { for (const m of [flot, carte]) { quad.material = m; await V.gl.compileAsync(sc, cam); } };
  const versUV = (p) => { const x = (p[0] - X.x) / RL, y = -(p[2] - X.z) / RL, l = Math.hypot(x, y), k = l > .92 ? .92 / l : 1; return [x * k * .5 + .5, y * k * .5 + .5]; };
  const savon = (uv, force) => { const q = uS[n % 5]; n++; q.set(uv[0], uv[1], 0, force == null ? 1 : force); age = 0; X.demarrer(); PC.bus.dire('goutte', {}); };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'assiette', phase: 'active' }); } };
  X.lancer = (p) => { if (plonge) return false; const q = p || [X.x - .6, X.y + 1.6, X.z + .8]; plonge = { t: 0, p: q, fait: false, de: tige.position.toArray() }; X.demarrer(); return true; };
  X.lancable = () => true;
  const surPlan = (rayon) => { const y = X.y + 1.62, k = (y - rayon.o.y) / rayon.d.y; return [rayon.o.x + rayon.d.x * k, y, rayon.o.z + rayon.d.z * k]; };
  saisie(X, { centre: () => [X.x, X.y + 1.6, X.z], rayon: 11, sol: surPlan, toucher: (p) => X.lancer(p), prendre: (p) => { tenu = true; plonge = null; dernier = null; savon(versUV(p), .5); X.doigt = p; return true; }, mener: (p) => { X.doigt = p; }, lacher: () => { tenu = false; X.doigt = null; repos(); } });
  X.raz = () => { efface(); uS.forEach((q) => q.set(0, 0, 0, 0)); n = 0; age = 99; plonge = null; tenu = false; uDoigt.w = 0; uDv.set(0, 0); repos(); };
  X.pas = (dt) => { X.t += dt; let vit = false; uDv.set(0, 0);
    if (plonge) { vit = true; const a = plonge; a.t += dt; const k = doux(a.t / .45), r = doux((a.t - 1.7) / .5); const x = mel(a.de[0], a.p[0], k), y = mel(a.de[1], X.y + 1.0, k) + sin(k * PI) * 5, z = mel(a.de[2], a.p[2], k); tige.position.set(mel(x, a.de[0], r), mel(y, a.de[1], r) + sin(r * PI) * 4, mel(z, a.de[2], r)); tige.rotation.z = mel(mel(-.75, -.35, k), -.75, r); if (!a.fait && a.t >= .45) { a.fait = true; savon(versUV(a.p), 1); } if (a.t > 2.2) { plonge = null; repos(); } }
    if (tenu && X.doigt) { vit = true; const uv = versUV(X.doigt); tige.position.set(X.x + (uv[0] - .5) * 2 * RL, X.y + 1.1, X.z - (uv[1] - .5) * 2 * RL); tige.rotation.z = -.4; if (dernier) { const vx = (uv[0] - dernier[0]) / dt, vy = (uv[1] - dernier[1]) / dt, l = Math.hypot(vx, vy), k = l > .6 ? .6 / l : 1; uDv.set(vx * k * .75, vy * k * .75); uDoigt.set(uv[0], uv[1], .075, 1);
          /* en se promenant, le savon repart de temps en temps */ const q = uS[(n - 1) % 5]; if (Math.hypot(uv[0] - q.x, uv[1] - q.y) > .34 && q.z > 3.5) savon(uv, .22); } dernier = uv; age = 0; }
    age += dt; if (age < 22) { vit = true; for (const q of uS) if (q.w > 0) q.z += dt; u.uT.value += dt; pair = !pair; if (pair) { const a = gl.getRenderTarget(); quad.material = flot; gl.setRenderTarget(VIT); gl.render(sc, cam); quad.material = carte; carte.uniforms.uD.value = A.texture; gl.setRenderTarget(B); gl.render(sc, cam); gl.setRenderTarget(a); const t = A; A = B; B = t; u.uD.value = A.texture; } }
    else if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'assiette', phase: 'finie' }); }
    return vit; };
  X.raz(); return X; });

/* ═════════ la mousse onctueuse : elle remplit la carafe, passe le bord en nappe large, coule en filets et s'étale dans le plat ═════════ */
/* Jamais de colonne : le niveau dans la carafe, une coiffe large et basse, des coulées sur la paroi, de grands lobes dans le plat et au-delà. */
verreNeuf('c-carafe', arr([[0, 0], [6.8, 0], [7.7, 3.4], [7.0, 6.2], [5.35, 8.3], [5.3, 9.1], [5.75, 9.8]], [0, 1.2, 1.6, 1.8, 1, 0, 0]), 'flacon', .3);
/* la matière : verte, onctueuse, des bulles très fines qui ne se détachent jamais de la nappe */
const F_MOUSSE = `uniform vec3 uC; varying vec3 vN, vV, vP; varying float vS, vAng;
void main(){ float bord = 0.; %COUPE% vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.) N = -N;
  /* crémeuse : de grosses rondeurs douces, éclairées, et quelques petites bulles */
  vec2 g = vP.xy + vec2(0., vP.z * .9); float e = .12; float h0 = fbm(g * .95); float hx = fbm(g * .95 + vec2(e, 0.)), hy = fbm(g * .95 + vec2(0., e)); vec2 pente = vec2(hx - h0, hy - h0) / e;
  float d = dot(normalize(N + vec3(-pente.x, -pente.y, 0.) * .30), normalize(vec3(-.45, .70, .55)));
  vec3 c = mix(uC * vec3(.84, .92, .70), uC * 1.08, smoothstep(-.25, .75, d)); c = mix(c, vec3(.86, 1., .62), smoothstep(.55, 1., d) * .75); c += (h0 - .5) * .09;
  vec2 b = g * 2.6; vec2 i = floor(b), q = fract(b) - .5 - (vec2(h1(i), h1(i + 5.3)) - .5) * .5; float rb = .10 + .16 * h1(i + 2.1); float l = length(q); if (h1(i + 9.) > .68) { float an = smoothstep(rb, rb - .06, l) * smoothstep(rb - .16, rb - .05, l); c = mix(c, vec3(.92, 1., .74), an * .55); c = mix(c, vec3(1.), (1. - smoothstep(.025, .065, length(q - vec2(-.35, .4) * rb))) * .85); }
  c = mix(c, vec3(.90, 1., .66), pow(1. - sat(dot(N, V)), 2.) * .35); c += vec3(1.) * pow(sat(dot(N, normalize(vec3(-.3, .62, .72)))), 26.) * .22;
  c = mix(c, vec3(.82, 1., .55), bord * .6);
  gl_FragColor = vec4(c, 1.); }`;
/* la mousse : une masse de bulles claires, cernée d'un seul trait (le même tas redessiné un peu plus large, poussé derrière) */
const V_BULLE = `attribute vec4 aP; attribute vec4 aN; uniform float uTrait; varying vec2 vU; varying vec4 vN;
void main(){ vU = position.xy * 2.; vN = aN; vec4 p = viewMatrix * vec4(aP.xyz, 1.); p.xy += position.xy * 2. * (aP.w + uTrait * .17); if (uTrait > .5) p.xyz *= 1. + 1.5 / length(p.xyz); else p.z += aP.w * .55; gl_Position = projectionMatrix * p; }`;
const F_BULLE = `uniform float uTrait; varying vec2 vU; varying vec4 vN;
void main(){ float r = length(vU); if (r > 1.) discard; if (uTrait > .5) { gl_FragColor = vec4(.40, .60, .33, 1.); return; }
  vec3 L = normalize(vec3(-.45, .70, .55)); float d = dot(normalize(vN.xyz), L);
  vec3 c = mix(vec3(.64, .82, .53), vec3(.80, .93, .68), smoothstep(-.15, .30, d)); c = mix(c, vec3(.93, .985, .85), smoothstep(.55, .80, d)); c += (vN.w - .5) * .055;
  float z = sqrt(max(0., 1. - r * r)); float b = dot(vec3(vU, z), L); c *= .955 + .07 * b;
  c = mix(c, c * vec3(.80, .89, .76), smoothstep(.74, .98, r) * smoothstep(.15, -.55, vU.y - vU.x * .6));
  c = mix(c, vec3(1.), (1. - smoothstep(.09, .19, length(vU - vec2(-.36, .40)))) * (.45 + .5 * step(.45, vN.w)));
  gl_FragColor = vec4(c, 1.); }`;
/* toutes les bulles sont tirées une fois : [naissance, x, y, z (au pied de la carafe), rayon, normale de la masse, graine, montée] */
const tasDeBulles = () => { const h = PC.hasard(311), B = [], mettre = (t0, x, y, z, r, nx, ny, nz, monte) => { const l = Math.hypot(nx, ny, nz) || 1; B.push([t0, x, y, z, r, nx / l, ny / l, nz / l, h(), monte || 0]); };
  /* la coiffe : large et basse, jamais une colonne */
  for (let i = 0; i < 300; i++) { const a = h() * TAU, k = Math.sqrt(h()), rr = k * 6.1, haut = (1 - k * k * .8) * (2.3 + .5 * sin(a * 3 + 1)), y = 9.3 + haut * (.35 + .65 * h()); mettre(1.7 + 1.5 * (y - 9.3) / 3 + .5 * h() + k * .5, sin(a) * rr, y, cos(a) * rr, .45 + .55 * h() * h() + (i % 23 === 0 ? .5 : 0), sin(a) * k * 1.4, 1, cos(a) * k * 1.4, 2.0); }
  /* le long de la paroi : [angle, demi-largeur, longueur (cm), départ, durée, nombre] ; entre les coulées, on voit le verre */
  const C_ = [[5.4, 10.0, 0, 1], [6.05, 9.7, .8, .6], [5.9, 9.0, 1, .1], [5.8, 8.4, .95, .3], [6.7, 7.4, .82, .57], [7.5, 6.2, .9, .43], [8.05, 4.6, .98, .18], [8.15, 3.3, 1, 0], [8.0, 1.8, .97, -.2], [7.6, .7, .95, .15], [7.9, .25, .8, .6]];
  const Ls = [0]; for (let i = 1; i < C_.length; i++) Ls.push(Ls[i - 1] + Math.hypot(C_[i][0] - C_[i - 1][0], C_[i][1] - C_[i - 1][1]));
  const tot = Ls[Ls.length - 1], paroiA = (s) => { s = borne(s, 0, tot); let k = 1; while (k < C_.length - 1 && Ls[k] < s) k++; const f = (s - Ls[k - 1]) / (Ls[k] - Ls[k - 1] || 1); return [0, 1, 2, 3].map((c) => mel(C_[k - 1][c], C_[k][c], f)); };
  const sur = (a, s, t0, r, ep) => { const q = paroiA(s), R_ = q[0] + q[2] * ep; mettre(t0, sin(a) * R_, q[1] + q[3] * ep, cos(a) * R_, r, sin(a) * q[2], q[3] + .15, cos(a) * q[2], .8); };
  for (let i = 0; i < 230; i++) { const a = h() * TAU; sur(a, h() * h() * (2.0 + 1.4 * sin(a * 4 + 2)), 2.9 + h() * .7, .42 + .45 * h(), .2 + .35 * h()); }
  for (const [c, w, lg, t0, dur, n] of [[-1.30, .40, 17, 3.3, 1.8, 210], [-.22, .23, 9.4, 3.9, 2.4, 90], [1.02, .38, 17, 3.6, 1.7, 200], [2.35, .36, 17, 3.2, 2.0, 120], [-2.55, .40, 17, 3.7, 1.9, 120]]) { const l = Math.min(lg, tot);
    for (let i = 0; i < n; i++) { const s = l * h(), e = h() * 2 - 1, large = w * (1.15 - .45 * sin(PI * s / l) + .12 * sin(s * 1.3 + c)); sur(c + e * large, s, t0 + dur * s / l + .3 * e * e, .34 + .6 * (1 - e * e) * h() + .15 * h(), .15 + .6 * (1 - e * e) * h()); }
    for (let i = 0; i < 14; i++) sur(c + (h() - .5) * w * .9, l - .3 - h() * .7, t0 + dur + h() * .2, .6 + .45 * h(), .3 + .4 * h()); }
  /* dans le plat : de larges lobes, et une langue qui passe le bord et s'étale sur le plan de travail */
  const lobe = (a, c, w) => { const d = Math.atan2(sin(a - c), cos(a - c)) / w; return Math.exp(-d * d); };
  for (let i = 0; i < 1150; i++) { const a = h() * TAU, R_ = 9.4 + 2.6 * Math.max(lobe(a, -1.30, .7), lobe(a, 1.02, .7), lobe(a, 2.35, .6), lobe(a, -2.55, .6)) + .8 * sin(a * 7) * .5 + 7.2 * lobe(a, -.62, .27) + 4.6 * lobe(a, 1.55, .25);
    const k = h(), rr = 7.5 + (R_ - 7.5) * k, plat = rr < 11.6 ? .15 : rr < 14.7 ? .15 + (rr - 11.6) / 3.1 * 1.85 : Math.max(-.55, 2.0 - (rr - 14.7) * 1.9), ep = 1.35 * (1 - k * k * k) * (rr > 14.7 ? .5 : 1) + .2;
    mettre(4.7 + Math.pow((rr - 7.5) / 11, 1.3) * 9 + h() * .5, sin(a) * rr, plat + ep * (.25 + .75 * h()), cos(a) * rr, .38 + .55 * h() * h() + .2 * (1 - k), sin(a) * k * .9, 1, cos(a) * k * .9, .3); }
  return B; };
const moussePleine = (n) => { const base = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.setIndex(base.index); g.setAttribute('position', base.attributes.position); const P = new Float32Array(n * 4), N = new Float32Array(n * 4), aP = new T.InstancedBufferAttribute(P, 4), aN = new T.InstancedBufferAttribute(N, 4); aP.setUsage(T.DynamicDrawUsage); aN.setUsage(T.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aN', aN); g.instanceCount = 0;
  const mat = (trait) => new T.ShaderMaterial({ uniforms: { uTrait: { value: trait } }, vertexShader: V_BULLE, fragmentShader: 'precision highp float;' + F_BULLE, side: T.DoubleSide }), tas = maille(g, mat(0), 0), trait = maille(g, mat(1), 0); let q = 0;
  return { m: [trait, tas], debut() { q = 0; }, mettre(x, y, z, r, b) { if (q >= n) return; P[q * 4] = x; P[q * 4 + 1] = y; P[q * 4 + 2] = z; P[q * 4 + 3] = r; N[q * 4] = b[5]; N[q * 4 + 1] = b[6]; N[q * 4 + 2] = b[7]; N[q * 4 + 3] = b[8]; q++; }, fin() { g.instanceCount = q; aP.needsUpdate = aN.needsUpdate = true; tas.visible = trait.visible = q > 0; } }; };
exp('exp:volcan_maison', () => { const X = base('exp:volcan_maison', 568, YP, ZP + 2, { h: 22, rayon: 14, dist: 48, vy: 8, el: .36 });
  X.decor = (f) => { f.groupe({ x: X.x, y: X.y, z: X.z }, () => { f.tour([[11.6, 0], [12.2, .3], [14.4, 2.3], [14.7, 2.5], [14.2, 2.65], [11.7, .9], [0, .8]], { couleur: '#e8e1cd', cotes: 64, brille: .45, ouvert: true }); f.tore(14.5, .2, { y: 2.55, couleur: '#2f5c86', cotes: 64, tube: 8, brille: .5 }); }); };
  const G = verre(X, 'c-carafe', 0, 0, { y: YP + .8, ombre: false }); X.sol.add(ombre(X.x, X.y + .85, X.z, 8.4, .3));
  const poudre = piece3((f) => { f.tour([[4.6, 0], [4.3, .5], [3.2, 1.3], [1.7, 1.9], [.4, 2.2], [0, 2.25]], { couleur: '#f1efe8', cotes: 32 }); }); G.contenu.add(poudre); poudre.position.set(X.x, X.y + 1.1, X.z);
  const VERT = '#9fdc6c', L = liquide(G, { y: 0, a: VERT, b: VERT, oa: .55, ob: .55 });
  const F = verre(X, 'becher', 15.5, 4, { ech: .9, liquide: { t: [.6, .88, .42], n: .66 }, teinte: VERT }); X.filet = filet(); X.devant.add(X.filet.m);
  const bul = grains(120, 0), BULLES = tasDeBulles(), tas = moussePleine(BULLES.length), peau = grains(360, 0); G.contenu.add(bul.m, ...tas.m, peau.m);
  const u = { uT: { value: 0 }, uC: { value: new T.Color('#b4e58c') } };
  /* dans la carafe : la mousse monte, large, puis bombe à peine */
  const uN = { uY: { value: 0 }, uT: u.uT, uC: u.uC };
  const V_CORPS = 'uniform float uY; varying vec3 vN, vV, vP; varying float vS, vAng; void main(){ vS = position.y - uY; vAng = atan(position.x, position.z); vP = vec3(vAng * length(position.xz), position.y, 0.); vec4 q = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -q.xyz; gl_Position = projectionMatrix * q; }';
  const corps = maille(paroi('c-carafe', 1, 9.75, 60), matiere(V_CORPS, F_MOUSSE.replace('%COUPE%', 'if (vS > 0.) discard;').replace('gl_FragColor = vec4(c, 1.);', 'c *= vec3(.80, .90, .76); float a = .46 + .3 * smoothstep(-1.6, 0., vS); gl_FragColor = vec4(c * a, a);'), uN), 0);
  corps.position.set(X.x, G.pose.y, X.z); G.contenu.add(corps);
  let acide = 0, t = -1;
  const W = verseur(X, F, { nom: 'vinaigre', part: 1.1, duree: 1.4, couleur: VERT, op: .85, filet: .3, cible: () => [X.x + .2, X.y + 14, X.z], surface: () => X.y + 2.5, couler: (q) => { acide = Math.min(1, acide + q); if (t < 0 && acide > .08) { t = 0; PC.bus.dire('son', { nom: 'mousse', force: .8 }); } }, toucher: () => X.lancer() });
  saisie(X, { centre: () => [X.x, X.y + 5, X.z], rayon: 8, toucher: () => X.lancer() });
  const h = PC.hasard(77), B = Array.from({ length: 80 }, () => [h() * TAU, h(), h(), h()]);
  const dessine = () => { bul.debut(); const monte = t < 0 ? 0 : doux(t / 3.2), y = mel(.6, 9.75, monte);
    corps.visible = t > .15; uN.uY.value = y; u.uT.value = Math.max(0, t);
    tas.debut(); peau.debut(); if (t > 1.5) { const tasse = doux((t - 15) / 5);
      for (let i = 0; i < BULLES.length; i++) { const b = BULLES[i]; if (t < b[0]) continue; const ne = doux((t - b[0]) / .45), vit = 1 - tasse, r = b[4] * (.35 + .65 * ne) * (1 + .07 * sin(t * 4 + b[8] * 40) * vit) * (1 - .14 * tasse * b[8]);
        const x = X.x + b[1], yy = G.pose.y + b[2] - b[9] * (1 - ne) + .1 * sin(t * 2.3 + b[8] * 30) * vit - (b[2] > 9.3 ? (b[2] - 9.3) * .28 * tasse : 0), z = X.z + b[3]; tas.mettre(x, yy, z, r, b);
        /* les grosses bulles fines qu'on voit sur la peau de la mousse */
        if (i % 9 === 0) peau.mettre(x + b[5] * r * .9, yy + b[6] * r * .9, z + b[7] * r * .9, r * (.55 + .9 * b[8] * b[8]) * ((t * .35 + b[8] * 7) % 1 > .92 && vit > .5 ? 1.35 : 1), [.80, .95, .70], .85); } }
    tas.fin(); peau.fin();
    if (t >= 0 && t < 4) for (let i = 0; i < 80; i++) { const g = B[i], k = (g[2] + t * (1 + g[3])) % 1, yy = .5 + k * Math.max(.2, y - .6), r = Math.sqrt(g[1]) * Math.max(0, PC.verre.rayon('c-carafe', borne(yy, .3, 9.7)) - .5); bul.mettre(X.x + cos(g[0]) * r, G.pose.y + yy, X.z + sin(g[0]) * r, .14 + .24 * g[3], [.8, 1, .7]); }
    bul.fin(); };
  X.image = dessine;
  X.raz = () => { W.raz(); acide = 0; t = -1; X.filet.couper(); poudre.scale.set(1, 1, 1); poudre.visible = true; L.niveau(0); dessine(); };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'carafe', phase: 'active' }); } };
  X.lancer = () => { if (t >= 0 || W.auto) return false; X.demarrer(); return W.lancer(); };
  X.lancable = () => t < 0;
  X.pas = (dt) => { X.t += dt; W.pas(dt); let vit = W.vit();
    if (t >= 0) { t += dt; if (t < 20) { vit = true; poudre.scale.set(1 - .8 * doux(t / 3), 1 - .95 * doux(t / 2.5), 1 - .8 * doux(t / 3)); poudre.visible = t < 2.6; L.niveau(t > .6 ? 0 : acide * 2.2); X.sale = true; } }
    else if (acide > 0) { L.niveau(acide * 2.2); vit = true; }
    if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'carafe', phase: 'finie' }); }
    return vit; };
  X.raz(); return X; });

/* ═════════ 5. les raisins qui dansent ═════════ */
const F_RAISIN = `varying vec3 vN, vV, vL; varying float vC; void main(){ vec3 N = normalize(vN), V = normalize(vV); vec3 L = normalize(vec3(-.45, .65, .6)); float d = dot(N, L); float f = sat(dot(N, V));
  vec3 c = mix(vec3(.34, .09, .03), vec3(.66, .24, .06), smoothstep(-.5, .9, d));
  /* translucide : la lumière traverse la chair mince et ressort dorée, à l'opposé du jour */
  c = mix(c, vec3(.98, .50, .08), smoothstep(.15, .95, dot(N, normalize(vec3(.5, -.55, .45)))) * .75 * (1. - sat(vC)));
  c = mix(c, vec3(.28, .06, .02), smoothstep(.20, .90, vC) * .7); c = mix(c, vec3(.86, .40, .12), smoothstep(.0, -.6, vC) * .3);
  c += vec3(1., .92, .72) * smoothstep(.90, .98, dot(N, normalize(vec3(-.4, .55, .73)))) * .45 * (1. - sat(vC * 1.6));
  c = mix(c, vec3(.30, .07, .02), 1. - smoothstep(.10, .36, f));
  float a = .80 + .20 * sat(vC * 1.5) + .2 * (1. - f); a = min(a, 1.); gl_FragColor = vec4(c * a, a); }`;
const raisinGeo = (graine) => { const g = new T.SphereGeometry(1, 48, 32), P = g.attributes.position, C_ = new Float32Array(P.count), h = PC.hasard(graine), a = h() * 6, b = h() * 6; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), lon = Math.atan2(z, y); /* des sillons qui courent d'un bout à l'autre */ const s1 = sin(lon * 6 + sin(x * 3.1 + a) * 1.6 + a), s2 = sin(lon * 11 - x * 4 + b); const creux = Math.pow(Math.max(0, s1), 3) * .8 + Math.pow(Math.max(0, s2), 6) * .5 - Math.pow(Math.max(0, -s1), 2) * .35, bout = 1 - x * x * .5, k = 1 - .25 * creux * bout + .07 * sin(x * 7 + y * 5 + b) + .04 * sin(x * 13 - z * 11 + a); P.setXYZ(i, x * 1.16 * (1 + .06 * sin(z * 6 + a) + .05 * sin(y * 9)), y * .82 * k, z * .82 * k); C_[i] = creux * bout; } g.setAttribute('aC', new T.BufferAttribute(C_, 1)); g.computeVertexNormals(); return g; };
const RAISINS = {}; /* taillés d'avance, un par tranche (C.monter) : onze d'un bloc arrêtaient la page */
const raisinMaille = (graine) => maille(RAISINS[graine] || raisinGeo(graine), new T.ShaderMaterial({ vertexShader: 'attribute float aC; varying vec3 vN, vV, vL; varying float vC; void main(){ vC = aC; vL = position; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'precision highp float;' + BRUIT + F_RAISIN, transparent: true, depthWrite: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), 0);
exp('exp:raisins_danse', () => { const X = base('exp:raisins_danse', 714, YP, ZP + 3, { h: 18, rayon: 11, dist: 52, vy: 8.5, el: .2, adulte: true });
  const G = verre(X, 'c-soda', 0, 0, {}); const Y = 13.8, L = liquide(G, { y: Y, a: '#a8d8ea', b: '#a8d8ea', oa: .27, ob: .27 });
  X.decor = (f) => f.groupe({ x: X.x + 9.5, y: X.y, z: X.z + 4 }, () => coupelle(f, 3.8, '#d8b9a0'));
  const bul = grains(700, 0); G.contenu.add(bul.m);
  const h = PC.hasard(53), N = 11, fond = () => Array.from({ length: 150 }, () => [h(), h(), h(), h()]), F = fond();
  const raisins = Array.from({ length: N }, (_, i) => { const m = raisinMaille(3 + i * 5); const a = i / N * TAU; return { m, i, a: h() * TAU, r: .9 + h() * 1.9, etat: 'coupelle', t: 0, y: 0, v: 0, gaz: 0, seuil: .8 + h() * .5, rot: h() * 6, b: Array.from({ length: 22 }, () => [h() * TAU, Math.asin(h() * 2 - 1), .12 + h() * .2]), repos: [X.x + 9.5 + cos(a) * 1.9 * (i ? 1 : 0), X.y + 1.0 + (i % 3 === 2 ? .55 : 0), X.z + 4 + sin(a) * 1.9 * (i ? 1 : 0)] }; });
  let lance = false, t = 0;
  const rin = (y) => PC.verre.rayon('c-soda', y);
  const placer = () => raisins.forEach((r) => { r.etat = 'coupelle'; r.gaz = 0; r.v = 0; r.m.position.set(...r.repos); r.m.rotation.set(r.rot, r.rot * 2, 0); X.devant.add(r.m); });
  const dessine = () => { bul.debut(); /* le gaz monte du fond, en chapelets */ const eau = G.pose.y; for (let i = 0; i < 150; i++) { const g = F[i], k = (g[3] + X.t * (.16 + .22 * g[2])) % 1, y = .4 + k * (Y - .6), a = g[1] * TAU + (i < 60 ? 0 : k * 1.5), r = (i < 60 ? .5 + g[0] * .5 : Math.sqrt(g[0])) * (rin(y) - .35); bul.mettre(X.x + cos(a) * r + sin(k * 22 + i) * .12, eau + y, X.z + sin(a) * r, .15 + .24 * g[2] * k + (i % 13 === 0 ? .18 : 0), [.7, .86, .92], .95); }
    for (let i = 0; i < 60; i++) { const g = F[i + 60], a = g[1] * TAU, r = (i % 2 ? .93 : Math.sqrt(g[0]) * .9) * rin(Y); bul.mettre(X.x + cos(a) * r, eau + Y + .05, X.z + sin(a) * r, .1 + .14 * g[2] * (.6 + .4 * sin(X.t * 2 + i)), [.75, .88, .92], .9); }
    for (const r of raisins) { if (r.etat === 'coupelle' || r.etat === 'file' || r.etat === 'vol') continue; const n = Math.round(borne(r.gaz, 0, 1.3) * 12); const p = r.m.position; for (let j = 0; j < n; j++) { const [a, b, s] = r.b[j]; bul.mettre(p.x + cos(b) * cos(a) * 1.0, p.y + sin(b) * .66 + .12, p.z + cos(b) * sin(a) * .7, s * (.6 + .4 * Math.min(1, r.gaz)), [.86, .93, .96], .8); } }
    bul.fin(); };
  X.image = dessine;
  X.raz = () => { lance = false; t = 0; placer(); X.demarre = false; dessine(); };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'verre', phase: 'active' }); } };
  X.lancer = () => { if (lance) return false; lance = true; t = 0; X.demarrer(); raisins.forEach((r, i) => { r.etat = 'file'; r.t = -i * .28; }); return true; };
  X.lancable = () => !lance;
  saisie(X, { centre: () => [X.x, X.y + 9, X.z], rayon: 6, toucher: () => X.lancer() }); saisie(X, { centre: () => [X.x + 9.5, X.y + 1.5, X.z + 4], rayon: 4, toucher: () => X.lancer() });
  X.toujours = true;   /* l'eau pétille, même au repos */
  X.pas = (dt) => { X.t += dt; let vit = false;
    for (const r of raisins) { const p = r.m.position;
      if (r.etat === 'file') { vit = true; r.t += dt * 1.4; if (r.t >= 0) { r.etat = 'vol'; r.t = 0; } }
      else if (r.etat === 'vol') { vit = true; r.t += dt; const k = doux(r.t / .65); p.set(mel(r.repos[0], X.x + cos(r.a) * r.r, k), mel(r.repos[1], G.pose.y + 18.5, k) + sin(k * PI) * 4, mel(r.repos[2], X.z + sin(r.a) * r.r, k)); if (r.t >= .65) { r.etat = 'coule'; r.y = 18.5; r.v = -20; r.gaz = 0; G.contenu.add(r.m); } }
      else if (r.etat !== 'coupelle') { vit = true; let y = r.y;
        if (r.etat === 'coule') { if (y > Y) r.v -= 120 * dt; else r.v += (-4.2 + r.gaz * 3 - r.v) * Math.min(1, dt * 5); y += r.v * dt; if (y <= .8) { y = .8; r.v = 0; r.etat = 'fond'; } }
        else if (r.etat === 'fond') { r.gaz += dt * (.20 + .06 * sin(r.i * 7)); if (r.gaz >= r.seuil) { r.etat = 'monte'; r.v = .5; } }
        else if (r.etat === 'monte') { r.gaz += dt * .08; r.v += (2.2 + r.gaz * 3.4 - r.v) * Math.min(1, dt * 1.8); y += r.v * dt; if (y >= Y - .6) { y = Y - .6; r.etat = 'surface'; r.t = 0; } }
        else if (r.etat === 'surface') { r.t += dt; y = Y - .6 + sin(r.t * 8) * .12; r.gaz -= dt * (1.1 + .3 * sin(r.i)); r.m.rotation.z += dt * 2.2 * (r.i % 2 ? 1 : -1); if (r.gaz <= .15) { r.etat = 'coule'; r.v = -.5; } }
        r.y = y; const a = r.a + sin(X.t * .5 + r.i * 2) * .5, rr = Math.min(r.r, rin(Math.max(1, Math.min(Y, y))) - 1.3); p.set(X.x + cos(a) * rr, G.pose.y + y, X.z + sin(a) * rr); if (r.etat === 'monte' || r.etat === 'coule') { r.m.rotation.x += dt * .9; r.m.rotation.y += dt * .5; } } }
    if (vit || (C.K && C.K.ou === X)) X.sale = true; return vit; };
  X.raz(); return X; });

/* ═════════ 6. la lampe de bulles colorées ═════════ */
exp('exp:lampe_lave', () => { const X = base('exp:lampe_lave', 668, YP, ZP + 1, { h: 22, rayon: 10, dist: 56, vy: 9.5, el: .17, adulte: true });
  const G = verre(X, 'c-bouteille', 0, 0, { teinte: '#f08a2a' }), col = colonne(G, [['#d81a86', .9], ['#d81a86', .9], ['#d81a86', .9], ['#f2bd2c', .46]], true), EAU = 4.2, HUILE = 14.6; col.niveaux([EAU, EAU, EAU, HUILE]);
  const gouttes = grains(120, 2), bul = grains(260, 0); G.contenu.add(gouttes.m, bul.m);
  X.decor = (f) => f.groupe({ x: X.x + 9, y: X.y, z: X.z + 5 }, () => coupelle(f, 3.2, '#cfd8d0'));
  const cachet = piece3((f) => { f.cylindre(1.5, 1.5, .7, { centre: true, couleur: '#f6f4ec', cotes: 32, brille: .2 }); f.boite(2.6, .08, .18, { y: .36, couleur: '#d8d4c4', trait: false }); });
  const h = PC.hasard(91), B = Array.from({ length: 26 }, (_, i) => ({ a: h() * TAU, r: h(), taille: .45 + h() * h() * 1.0, ph: h(), v: .8 + h() * .6, d: h() * 2.6 }));
  const bulles = Array.from({ length: 90 }, () => [h(), h() * TAU, h(), h()]);
  let t = -1, tombe = -1, force = 0;
  const poser = () => { cachet.position.set(X.x + 9, X.y + 1.0, X.z + 5); cachet.rotation.set(.2, .4, 0); cachet.scale.set(1, 1, 1); X.devant.add(cachet); };
  const rin = (y) => PC.verre.rayon('c-bouteille', y);
  const dessine = () => { gouttes.debut(); bul.debut(); const y0 = G.pose.y; if (t >= 0) { const vie = doux(t / 1.2) * (1 - doux((t - 20) / 6));
      for (let i = 0; i < B.length; i++) { const b = B[i]; if (t < b.d) continue; const T_ = 4.2 / b.v, u = ((t - b.d) / T_ + 0) % 1, tour_ = Math.floor((t - b.d) / T_); if (tour_ > 0 && b.ph > vie) continue; let y, taille = b.taille * (.7 + .3 * vie), porte = false; const haut = HUILE - .9 - b.r * .5;
        if (u < .52) { const k = u / .52; y = EAU + (haut - EAU) * (k * .55 + .45 * k * k); porte = true; } else if (u < .6) { y = haut; taille *= 1.08; } else { const k = (u - .6) / .4; y = haut + (EAU - haut) * k * k; taille *= .85; }
        const a = b.a + tour_ * 2.4, r = Math.sqrt(b.r) * (rin(y) - 1.5), w = sin(t * 3 + i) * .18; const x = X.x + cos(a) * r + w, z = X.z + sin(a) * r;
        gouttes.mettre(x, y0 + y, z, taille, [.93, .12, .55], .93); if (porte && u < .12) gouttes.mettre(x, y0 + y - taille * 1.1, z, taille * .45, [.93, .12, .55], .9);
        if (porte) { bul.mettre(x + taille * .35, y0 + y + taille * .85, z, taille * .48, [1, .93, .8]); bul.mettre(x - taille * .55, y0 + y + taille * .55, z, taille * .26, [1, .93, .8]); } if (u >= .52 && u < .66) for (let j = 0; j < 4; j++) bul.mettre(x + cos(j * 1.7 + i) * taille * (1 + (u - .52) * 6), y0 + HUILE + .1, z + sin(j * 1.7 + i) * taille * (1 + (u - .52) * 5), .16, [1, .93, .8]); }
      for (let i = 0; i < 90; i++) { const g = bulles[i]; if (g[2] > vie) continue; const k = (g[0] + t * (.35 + g[3] * .4)) % 1, y = .5 + k * (HUILE - .5), a = g[1] + k * 2, r = Math.sqrt(g[2]) * (rin(y) - .5) * .9; bul.mettre(X.x + cos(a) * r, y0 + y, X.z + sin(a) * r, .08 + .17 * g[3], [1, .92, .82]); } }
    gouttes.fin(); bul.fin(); };
  X.image = dessine;
  X.raz = () => { t = -1; tombe = -1; poser(); col.U.uOnde.value = 0; dessine(); };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'bouteille', phase: 'active' }); } };
  X.lancer = () => { if (tombe >= 0) return false; tombe = 0; X.demarrer(); return true; };
  X.lancable = () => tombe < 0;
  saisie(X, { centre: () => [X.x, X.y + 9, X.z], rayon: 7, toucher: () => X.lancer() }); saisie(X, { centre: () => [X.x + 9, X.y + 1, X.z + 5], rayon: 3.4, toucher: () => X.lancer() });
  X.pas = (dt) => { X.t += dt; let vit = false;
    if (tombe >= 0 && t < 0) { vit = true; tombe += dt; const k = doux(tombe / .7); if (tombe < .7) cachet.position.set(mel(X.x + 9, X.x, k), mel(X.y + 1, G.pose.y + 22.5, k) + sin(k * PI) * 3, mel(X.z + 5, X.z, k)); else { if (cachet.parent !== G.contenu) G.contenu.add(cachet); const q = tombe - .7, y = Math.max(.8, 22.5 - (q < .14 ? q * 60 : 8.4 + (q - .14) * 16)); cachet.position.set(X.x, G.pose.y + y, X.z); cachet.rotation.x += dt * 2.5; if (y <= .8) { t = 0; PC.bus.dire('son', { nom: 'mousse', force: .5 }); } } }
    else if (t >= 0 && t < 27) { vit = true; t += dt; const s = 1 - doux(t / 16); cachet.scale.set(s, s, s); col.U.uT.value += dt; col.U.uOnde.value = .25 * doux(t) * (1 - doux((t - 18) / 8)); X.sale = true; }
    if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'bouteille', phase: 'finie' }); }
    return vit; };
  X.raz(); return X; });

/* ═════════ 7. le ballon qui gonfle ═════════ */
/* la baudruche : un profil de révolution déformé. uS : 0 molle et couchée → 1 bien ronde */
const V_BAL = `uniform float uS, uT, uMis; varying vec3 vN, vV; varying float vK, vW;
vec3 point(float k, float w){ float s = uS; float g = smoothstep(0., 1., s);
  /* molle : un doigt de gant qui retombe sur le côté ; ronde : une poire */
  float rm = mix(1.62, mix(1.25, .12, smoothstep(.75, 1., k)), smoothstep(.0, .16, k)) * (1. - .12 * sin(k * 17.));
  float a = 3.14159265 * k; float rr = 7.6 * sin(a) * mix(.74, 1.12, k) * smoothstep(.0, .22, k) + 1.6 * (1. - smoothstep(0., .22, k)); if (k > .985) rr *= (1. - k) / .015;
  float r = mix(rm, max(rr, .06), g);
  float L = mix(9.5, 16.5, g); float yr = L * (1. - cos(a)) * .5 * .55 + L * k * .45;
  float pli = (1. - g) * 2.75 + (1. - g) * sin(uT * 1.3) * .03;
  /* la ligne du milieu se courbe quand elle est molle */
  float th = pli * smoothstep(.08, .7, k); float y = yr, x = 0.;
  const int N = 14; float cx = 0., cy = 0.; float ds = k / float(N); for (int i = 0; i < N; i++) { float q = (float(i) + .5) * ds; float t = pli * smoothstep(.08, .7, q); cx += sin(t) * ds * 9.5; cy += cos(t) * ds * 9.5; }
  float droit = smoothstep(.05, .75, s); x = mix(cx, 0., droit); y = mix(cy, yr, droit); th = mix(th, 0., droit);
  float ride = 1. + (1. - g) * .10 * sin(w * 3. + k * 25.) + .012 * sin(uT * 2. + k * 9.) * g;
  vec3 dirx = vec3(cos(th), -sin(th), 0.);
  return vec3(x, y, 0.) + dirx * cos(w) * r * ride + vec3(0., 0., 1.) * sin(w) * r * ride * mix(.6, 1., g); }
void main(){ float k = uv.x, w = uv.y * 6.2831853; vec3 p = point(k, w); vec3 a = point(min(.999, k + .01), w) - point(max(.001, k - .01), w), b = point(k, w + .05) - point(k, w - .05); vec3 n = normalize(cross(b, a)); vK = k; vW = w; vec4 q = modelViewMatrix * vec4(p, 1.); vN = normalize(normalMatrix * n); vV = -q.xyz; gl_Position = projectionMatrix * q; }`;
const F_BAL = `varying vec3 vN, vV; varying float vK, vW; uniform float uS;
void main(){ vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.) N = -N; float f = sat(dot(N, V)); float d = dot(N, normalize(vec3(-.45, .6, .65)));
  vec3 c = mix(vec3(.86, .10, .16), vec3(.96, .24, .24), smoothstep(.2, 1., uS)); c *= .58 + .50 * smoothstep(-.45, .85, d);
  c += vec3(1., .42, .30) * pow(sat(dot(N, normalize(vec3(.5, -.45, .7)))), 3.) * .30 * uS;   /* la lumière traverse la gomme tendue */
  float e = smoothstep(.945, .975, dot(N, normalize(vec3(-.42, .52, .74)))); c = mix(c, vec3(1., .93, .9), e * (.45 + .45 * uS)); c = mix(c, vec3(1.), smoothstep(.988, .995, dot(N, normalize(vec3(.55, .28, .78)))) * .5 * uS);
  c = mix(c, vec3(.34, .03, .07), 1. - smoothstep(.10, .34, f));
  float bour = 1. - smoothstep(.012, .03, abs(vK - .03)); c = mix(c, vec3(.62, .05, .10), bour * .8); gl_FragColor = vec4(c, 1.); }`;
exp('exp:ballon_levure', () => { const X = base('exp:ballon_levure', 760, YP, ZP + 1, { h: 34, rayon: 11, dist: 58, vy: 15, el: .13, adulte: true });
  const G = verre(X, 'c-bouteille', 0, 0, { teinte: '#d8b878' }), L = liquide(G, { y: 6, a: '#d2a862', b: '#d2a862', oa: .9, ob: .9, trouble: 1 });
  const mousse = grains(520, 1), bul = grains(110, 0); G.contenu.add(mousse.m, bul.m);
  const uB = { uS: { value: 0 }, uT: { value: 0 }, uMis: { value: 0 } }; const pg = new T.PlaneGeometry(1, 1, 60, 48); { const u = pg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, Math.max(.001, u.getX(i) * .999), u.getY(i)); }
  const bal = maille(pg, new T.ShaderMaterial({ uniforms: uB, vertexShader: V_BAL, fragmentShader: 'precision highp float;' + BRUIT + F_BAL, side: T.DoubleSide }), 0); X.devant.add(bal);
  X.decor = (f) => { f.groupe({ x: X.x - 10, y: X.y, z: X.z - 3, ry: .3 }, () => reveil(f)); };
  const aig = aiguilles(); aig.position.set(X.x - 10 + .3, X.y + 3.6, X.z - 3 + .95); aig.rotation.y = .3; X.devant.add(aig);
  let t = -1; const haut = () => G.pose.y + 18.6;
  const couche = () => { bal.position.set(X.x + 6.5, X.y + 1.4, X.z + 9); bal.rotation.set(0, 0, -PI / 2 + .02); };
  const h = PC.hasard(12), B = Array.from({ length: 520 }, () => [h(), h(), h(), h()]);
  const rin = (y) => PC.verre.rayon('c-bouteille', y);
  const dessine = () => { mousse.debut(); bul.debut(); const y0 = G.pose.y; if (t > 1) { const m = doux((t - 1.2) / 8) * 8.6; for (let i = 0; i < 520; i++) { const g = B[i], u = i / 520; if (u * 8.6 > m) continue; const y = 6 + u * 8.6, r = (i % 3 ? 1 : Math.sqrt(g[0])) * Math.max(0, rin(y) - .35), a = g[1] * TAU; mousse.mettre(X.x + cos(a) * r, y0 + y + (g[2] - .5) * .5, X.z + sin(a) * r, .2 + .36 * g[3] * g[3] * (.4 + u), [.93 - .05 * g[0], .82 - .07 * g[0], .58 - .08 * g[0]]); }
        for (let i = 0; i < 90; i++) { const g = B[i * 5], k = (g[2] + t * (.3 + g[3] * .5)) % 1; if (t > 13 + g[0] * 2) continue; const y = .5 + k * 5.5, a = g[1] * TAU, r = Math.sqrt(g[0]) * (rin(y) - .5); bul.mettre(X.x + cos(a) * r, y0 + y, X.z + sin(a) * r, .1 + .2 * g[3], [1, .94, .8]); } }
    mousse.fin(); bul.fin(); };
  X.image = dessine;
  X.raz = () => { t = -1; uB.uS.value = 0; aig.tourner(.0); couche(); dessine(); };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'bouteille', phase: 'active' }); } };
  X.lancer = () => { if (t >= 0) return false; t = 0; X.demarrer(); return true; };
  X.lancable = () => t < 0;
  saisie(X, { centre: () => [X.x, X.y + 10, X.z], rayon: 7, toucher: () => X.lancer() }); saisie(X, { centre: () => [X.x + 11, X.y + 2, X.z + 9], rayon: 5, toucher: () => X.lancer(), actif: () => t < 0 });
  X.pas = (dt) => { X.t += dt; let vit = false; if (t >= 0 && t < 16) { vit = true; t += dt; uB.uT.value += dt;
      const k = doux(t / .9), de = [X.x + 6.5, X.y + 1.4, X.z + 9]; bal.position.set(mel(de[0], X.x, k), mel(de[1], haut(), k) + sin(k * PI) * 6, mel(de[2], X.z, k)); bal.rotation.z = mel(-PI / 2 + .02, 0, k);
      const s = doux((t - 2.5) / 9.5); uB.uS.value = s + (t > 12 ? sin((t - 12) * 9) * Math.exp(-(t - 12) * 2) * .02 : 0); aig.tourner(doux((t - 1) / 11) * 3); X.sale = true; }
    if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'bouteille', phase: 'finie' }); }
    return vit; };
  X.raz(); return X; });

/* ═════════ 8. l'œuf sans coquille ═════════ */
const V_OEUF = 'uniform vec3 uOeil; varying vec3 vL, vN, vV, vO, vD; void main(){ vL = position; vN = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); vV = -q.xyz; vO = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; vD = position - vO; gl_Position = projectionMatrix * q; }';
const F_OEUF = `uniform mat3 normalMatrix; varying vec3 vL, vN, vV, vO, vD; uniform float uD, uT; uniform vec3 uJaune;
void main(){ vec3 N = normalize(vN), V = normalize(vV); float f = sat(dot(N, V)); vec3 Lm = normalize(vec3(-.45, .65, .6)); float d = dot(N, Lm);
  vec3 q = vL * .9; float n = fbm(vec2(q.x + q.z * .7, q.y - q.z * .4)) * .7 + fbm(q.zy * 2.2 + 3.) * .3;
  float seuil = uD * 1.25 - .12; float reste = smoothstep(seuil - .012, seuil + .012, n);
  vec3 coq = vec3(.87, .62, .42) * (.68 + .40 * smoothstep(-.6, .9, d)); coq *= 1. - .16 * smoothstep(.66, .8, br(vL.xy * 7. + vL.z * 3.));
  /* la peau nue, et dedans le jaune : une vraie boule, éclairée */
  vec3 peau = mix(vec3(.86, .78, .60), vec3(.99, .95, .80), smoothstep(-.3, .9, d));
  vec3 rd = normalize(vD), oc = vO - uJaune; float b = dot(oc, rd), h2 = dot(oc, oc) - b * b; float Rj = 1.62;
  if (h2 < Rj * Rj) { float tt = -b - sqrt(Rj * Rj - h2); vec3 nj = normalize(normalMatrix * ((oc + rd * tt) / Rj)); float dj = dot(nj, Lm);
    vec3 j = mix(vec3(.72, .30, .02), vec3(1., .66, .05), smoothstep(-.55, .65, dj)); j = mix(j, vec3(1., .84, .28), smoothstep(.45, .95, dj)); j += vec3(1., .97, .85) * pow(sat(dot(nj, normalize(vec3(-.35, .55, .76)))), 30.) * .75; j *= .82 + .18 * smoothstep(.0, .5, dot(nj, V));
    float bord = smoothstep(Rj * Rj, Rj * Rj * .86, h2); peau = mix(peau, j, bord * .93); }
  else peau = mix(peau, vec3(1., .80, .40), smoothstep(8.0, Rj * Rj, h2) * .16);
  peau = mix(peau, vec3(1., .98, .90), (1. - smoothstep(.10, .55, f)) * .62); peau += (fbm(vL.xz * 2.5 + uT * .1) - .5) * .06;
  float spec = smoothstep(.945, .982, dot(N, normalize(vec3(-.4, .55, .73)))); peau = mix(peau, vec3(1.), spec * .85); peau = mix(peau, vec3(1.), smoothstep(.985, .995, dot(N, normalize(vec3(.5, -.3, .8)))) * .5);
  vec3 c = mix(peau, coq, reste); c = mix(c, c * .72, (1. - smoothstep(.0, .35, f)) * reste);
  /* le front de la coquille : une dentelle de bulles qui avance et la mange */
  if (uD > .002 && uD < .999) { float bande = smoothstep(seuil - .06, seuil, n) * (1. - smoothstep(seuil + .06, seuil + .17, n)); vec2 g = vec2(atan(vL.x, vL.z) * 9. + uT * .2, vL.y * 4.4 - uT * 1.1); vec2 i = floor(g), p = fract(g) - .5 - (vec2(h1(i), h1(i + 3.1)) - .5) * .5; float rb = .2 + .28 * h1(i + 7. + floor(uT * 2. + h1(i))); float l = length(p); float an = smoothstep(rb, rb - .08, l) * smoothstep(rb - .22, rb - .08, l); float pt = 1. - smoothstep(.04, .12, length(p - vec2(-.1, .1))); c = mix(c, vec3(1., .97, .90), bande * sat(an * .95 + pt * .9)); }
  gl_FragColor = vec4(c, 1.); }`;
const oeufGeo = () => { const P = []; for (let i = 0; i <= 40; i++) { const a = -PI / 2 + PI * i / 40, y = sin(a); P.push(new T.Vector2(Math.max(0, cos(a)) * 2.55 * (1 - .12 * y - .02 * y * y), y * 3.25)); } const g = new T.LatheGeometry(P, 48); g.computeVertexNormals(); return g; };
const F_BLANC = `varying vec3 vL, vN, vV; uniform float uR; void main(){ vec2 p = vL.xz; float a = atan(p.y, p.x), r = length(p) / (uR * (1. + .22 * sin(a * 3. + 1.) + .14 * sin(a * 5. - 2.) + .08 * sin(a * 9.))); if (r > 1.) discard; float bord = smoothstep(.72, 1., r); float n = fbm(p * .8); vec3 c = mix(vec3(.97, .97, .93), vec3(.99, .95, .76), sat(1. - r * 1.6)); float al = .42 + bord * .3 + n * .12; float li = smoothstep(.84, .92, r) * (1. - smoothstep(.93, .99, r)); c = mix(c, vec3(1.), li); al = max(al, li * .9); float sp = smoothstep(.62, .8, fbm(p * 1.7 + 5.)) * (1. - bord); c = mix(c, vec3(1.), sp * .7); al = max(al, sp * .6); gl_FragColor = vec4(c * al, al); }`;
exp('exp:oeuf_vinaigre', () => { const X = base('exp:oeuf_vinaigre', 806, YP, ZP + 3, { h: 14, rayon: 10, dist: 50, vy: 7, el: .24, adulte: true });
  const G = verre(X, 'c-bocal', 0, 0, {}), L = liquide(G, { y: 9.2, a: '#efe0a4', b: '#efe0a4', oa: .3, ob: .3 });
  X.decor = (f) => { f.groupe({ x: X.x - 10, y: X.y, z: X.z + 5 }, () => coupelle(f, 3.6, '#c9d6cf')); f.groupe({ x: X.x + 10.5, y: X.y, z: X.z - 3, ry: -.3 }, () => reveil(f)); };
  const aig = aiguilles(); aig.position.set(X.x + 10.5 - .3, X.y + 3.6, X.z - 3 + .97); aig.rotation.y = -.3; X.devant.add(aig);
  const uO = { uD: { value: 0 }, uT: { value: 0 }, uBrille: { value: 0 }, uOeil: { value: new T.Vector3() }, uJaune: { value: new T.Vector3(.2, -.45, 0) } };
  const oeuf = maille(oeufGeo(), new T.ShaderMaterial({ uniforms: uO, vertexShader: V_OEUF, fragmentShader: 'precision highp float;' + BRUIT + F_OEUF }), 0);
  const bul = grains(420, 0); G.contenu.add(bul.m);
  const jaune = piece3((f) => { f.sphere(1.9, { ey: .72, couleur: '#f7a20c', cotes: 32, brille: .5 }); f.sphere(.5, { x: -.7, y: .95, z: .9, ey: .5, couleur: '#ffe2a0', trait: false }); }); jaune.visible = false;
  const uBl = { uR: { value: 0 } }, gb = disque(72, 1); gb.scale(12, 1, 12); const blanc = maille(gb, matiere(VS, F_BLANC, uBl, { side: T.DoubleSide }), 2); blanc.visible = false; X.sol.add(blanc); X.devant.add(jaune, oeuf);
  let t = -1, etat = 'coupelle', y = 0, v = 0, a = 0, px = 0, haute = 0, jour = 0;
  const h = PC.hasard(5), B = Array.from({ length: 420 }, () => [h() * TAU, Math.asin(h() * 2 - 1), h(), h()]);
  const SUR = () => [X.x - 10, X.y + 3.1, X.z + 5], FOND = () => [X.x, G.pose.y + 3.0, X.z];
  const couche = () => { oeuf.position.set(...SUR()); oeuf.rotation.set(.15, .3, PI / 2 - .12); oeuf.scale.set(1, 1, 1); oeuf.visible = true; X.devant.add(oeuf); };
  const dessine = () => { bul.debut(); if (etat === 'bain' && t > .3) { const force = doux((t - .3) / 1.5) * (1 - doux((t - 9) / 2.5)); const p = oeuf.position; for (let i = 0; i < 260; i++) { const g = B[i]; if (g[2] > force) continue; const cb = cos(g[1]), x = cb * cos(g[0]) * 3.35, yy = sin(g[1]) * 2.65, z = cb * sin(g[0]) * 2.65; bul.mettre(p.x + x, p.y + yy, p.z + z, (.13 + .27 * g[3]) * (.6 + .4 * sin(t * 5 + i)), [.95, .92, .76]); }
        for (let i = 260; i < 420; i++) { const g = B[i]; if (g[2] > force) continue; const k = (g[3] + t * (.5 + g[2])) % 1, r = 1 + Math.abs(sin(g[1])) * 3; bul.mettre(p.x + cos(g[0]) * r, p.y + 1.5 + k * (G.pose.y + 9.1 - p.y - 1.5), p.z + sin(g[0]) * r * .8, .08 + .14 * g[3], [.92, .9, .75]); } }
    bul.fin(); };
  X.image = dessine;
  X.raz = () => { t = -1; etat = 'coupelle'; uO.uD.value = 0; couche(); jaune.visible = blanc.visible = false; uBl.uR.value = 0; aig.tourner(0); L.U.uOa.value = L.U.uOb.value = .3; dessine(); };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'bocal', phase: 'active' }); } };
  X.lancer = () => { if (etat === 'coupelle') { X.demarrer(); etat = 'aller'; t = 0; return true; } if (etat === 'bain' && t > 11) { etat = 'sortir'; a = 0; X.demarrer(); return true; } if (etat === 'sorti') { etat = 'chute'; y = oeuf.position.y - X.y; v = 0; haute = y; X.demarrer(); return true; } return false; };
  X.lancable = () => etat === 'coupelle' || (etat === 'bain' && t > 11) || etat === 'sorti';
  saisie(X, { centre: () => oeuf.position.toArray(), rayon: 4, toucher: () => X.lancer(), actif: () => etat !== 'eclate', prendre: () => { if (etat !== 'sorti') return false; etat = 'tenu'; X.demarrer(); return true; }, mener: (p) => { oeuf.position.set(borne(p[0], X.x - 17, X.x + 17), borne(p[1], X.y + 3, X.y + 21), X.z + 9); }, lacher: () => { if (etat !== 'tenu') return; etat = 'chute'; y = oeuf.position.y - X.y; haute = y; v = 0; }, plan: () => X.z + 9 });
  saisie(X, { centre: () => [X.x, X.y + 6, X.z], rayon: 6, toucher: () => X.lancer() });
  X.pas = (dt) => { X.t += dt; let vit = false;
    if (etat === 'aller') { vit = true; t += dt; const s = SUR(), k = doux(t / .8), r = doux((t - .8) / .7); if (t < .8) { oeuf.position.set(mel(s[0], X.x, k), mel(s[1], G.pose.y + 16, k) + sin(k * PI) * 3, mel(s[2], X.z, k)); oeuf.rotation.z = mel(PI / 2 - .12, .2, k); } else { if (oeuf.parent !== G.contenu) G.contenu.add(oeuf); oeuf.position.set(X.x, mel(G.pose.y + 16, FOND()[1], r * r), X.z); oeuf.rotation.z = mel(.2, 1.25, r); } if (t > 1.5) { etat = 'bain'; t = 0; PC.bus.dire('goutte', {}); } }
    else if (etat === 'bain' && t < 12) { vit = true; t += dt; uO.uT.value += dt; const d = doux((t - 2) / 8); uO.uD.value = d; const g = 1 + .14 * doux((t - 4) / 7); oeuf.scale.set(g, g, g); oeuf.position.y = FOND()[1] + sin(t * 2.3) * .25 * (1 - doux((t - 8) / 3)) + (g - 1) * 3 + doux(t / 3) * (1 - doux((t - 6) / 4)) * 1.3; oeuf.rotation.y += dt * .12; aig.tourner(doux((t - .5) / 10) * 12); L.U.uOa.value = L.U.uOb.value = .3 + .2 * d; X.sale = true; }
    else if (etat === 'sortir') { vit = true; a += dt; const k = doux(a / 1.0), f = FOND(); oeuf.position.set(mel(X.x, X.x - 10.5, doux((a - .45) / .75)), mel(f[1] + .5, X.y + 17, k), mel(X.z, X.z + 9, doux((a - .45) / .75))); if (a > .55 && oeuf.parent !== X.devant) X.devant.add(oeuf); oeuf.rotation.z = mel(1.25, 1.55, k); X.sale = true; if (a > 1.3) etat = 'sorti'; }
    else if (etat === 'tenu') { vit = true; }
    else if (etat === 'chute') { vit = true; v -= 330 * dt; y += v * dt; const sol = 2.75; if (y <= sol) { y = sol; if (haute > 11) { etat = 'eclate'; a = 0; oeuf.visible = false; jaune.visible = blanc.visible = true; blanc.position.set(oeuf.position.x, X.y + .12, oeuf.position.z); jaune.position.set(oeuf.position.x + .4, X.y + 1.3, oeuf.position.z); PC.bus.dire('son', { nom: 'choc', force: .9 }); } else if (v < -18) { v = -v * .42; haute = 0; PC.bus.dire('son', { nom: 'choc', force: .3 }); } else { v = 0; etat = 'sorti'; } } oeuf.position.y = X.y + y; }
    else if (etat === 'eclate' && a < 2.5) { vit = true; a += dt; uBl.uR.value = (1 - Math.exp(-a * 3.2)) * 7.2; const w = Math.exp(-a * 3) * sin(a * 24) * .35; jaune.scale.set(1 + w, 1 - w, 1 + w); jaune.position.x = blanc.position.x + .4 + (1 - Math.exp(-a * 2)) * 1.6; }
    if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'bocal', phase: 'finie' }); }
    return vit; };
  X.raz(); return X; });

/* ═════════ 9. la pâte qui durcit quand on la frappe ═════════ */
const V_PATE = `uniform vec4 uTrou; uniform vec4 uCoup; varying vec3 vL, vN, vV; varying float vD;
float haut(vec2 p){ vec2 d = p - uTrou.xy; float r = length(d), w = 1.15 + uTrou.z * .42; float creux = -uTrou.z * exp(-pow(r / w, 2.6)); float levre = uTrou.z * .34 * exp(-pow((r - w * 1.45) / .75, 2.));
  float plis = uTrou.w * sin(r * 3.4 - 1.) * exp(-r * .42) * .14; float onde = .10 * fbm(p * .42) - .05; return creux + levre + plis + onde; }
void main(){ vec2 p = position.xz; float e = .12; float h = haut(p); vec3 n = normalize(vec3(haut(p - vec2(e, 0.)) - haut(p + vec2(e, 0.)), 2. * e, haut(p - vec2(0., e)) - haut(p + vec2(0., e)))); float bord = smoothstep(8.6, 7.4, length(p)); h *= bord; vD = h; vec3 q = vec3(p.x, h + (1. - bord) * .12, p.y); vL = q; vN = normalize(normalMatrix * n); vec4 m = modelViewMatrix * vec4(q, 1.); vV = -m.xyz; gl_Position = projectionMatrix * m; }`;
const F_PATE = `varying vec3 vL, vN, vV; varying float vD; uniform vec4 uTrou, uCoup; uniform float uT;
float fente(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h1(i + g), h1(i + g + 17.3)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
void main(){ vec3 N = normalize(vN), V = normalize(vV); float d = dot(N, normalize(vec3(-.45, .72, .5))); float r = length(vL.xz);
  vec3 c = vec3(.945, .915, .825) * (.74 + .33 * smoothstep(.0, 1., d)); c *= 1. + vD * .10; c += (fbm(vL.xz * .7) - .5) * .05;
  /* au repos et sous le doigt : luisante comme une crème */
  float dur = uCoup.z; vec3 H = normalize(V + normalize(vec3(-.5, .7, .45))); float s = pow(sat(dot(N, H)), 40.); float s2 = smoothstep(.62, .80, fbm(vL.xz * .35 + vec2(uT * .02, 0.))); c += vec3(1., .97, .9) * (s * .55 + s2 * .07) * (1. - dur);
  /* frappée : mate, et elle se fend comme un solide */
  if (dur > .001) { vec2 q = vL.xz - uCoup.xy; float l = length(q), a = atan(q.y, q.x); float front = uCoup.w * 26.; float zone = smoothstep(front, front - 1.5, l) * smoothstep(8.2, 2.5, l);
    vec2 g = vec2(a * 3.0, log(l + .6) * 3.2); g += (vec2(fbm(q * 1.3), fbm(q * 1.3 + 5.)) - .5) * .8; float f1 = fente(vL.xz * .85 + (fbm(vL.xz * 2.) - .5) * .7); float f2 = 1. - smoothstep(.0, .09, abs(fract(a * 1.75 + (fbm(vec2(l * 1.6, a * 3.)) - .5) * .9) - .5) * min(l, 4.) * .35);
    float crq = max(1. - smoothstep(.0, .11, f1), f2 * smoothstep(.5, 1.6, l)) * zone * dur;
    c = mix(c, c * .98 + .015, dur * .5); c = mix(c, vec3(.42, .34, .24), crq * .92); float levre = (smoothstep(.11, .20, f1) - smoothstep(.20, .34, f1)) * zone * dur; c += levre * .14; }
  c *= 1. - .20 * smoothstep(6.6, 8.6, r) * smoothstep(-.2, .9, dot(vL.xz / max(r, .001), vec2(-.3, -.95)));
  gl_FragColor = vec4(c, 1.); }`;
exp('exp:fluide_maizena', () => { const X = base('exp:fluide_maizena', 736, YT, ZT + 4, { h: 12, rayon: 11, dist: 44, vy: 3.5, el: .62 }); const YS = 3.9, RS = 8.5;
  X.decor = (f) => { f.groupe({ x: X.x, y: X.y, z: X.z }, () => { f.tour([[5.2, 0], [5.6, .5], [8.4, 2.2], [9.6, 4.6], [9.9, 4.95], [9.45, 5.05], [8.9, 4.5], [8.55, 3.7]], { couleur: '#5f7f96', cotes: 64, brille: .45, ouvert: true }); f.tore(9.7, .24, { y: 4.98, couleur: '#e8e1cd', cotes: 64, tube: 8, brille: .5 }); f.tore(7.6, .12, { y: 1.75, couleur: '#e8e1cd', cotes: 64, tube: 6, trait: false }); }); };
  const uP = { uTrou: { value: new T.Vector4() }, uCoup: { value: new T.Vector4() }, uT: { value: 0 } };
  const gp = disque(96, 44); gp.scale(RS, 1, RS); const pate = maille(gp, new T.ShaderMaterial({ uniforms: uP, vertexShader: BRUIT + V_PATE, fragmentShader: 'precision highp float;' + BRUIT + F_PATE, side: T.DoubleSide }), 0); pate.position.set(X.x, X.y + YS, X.z); X.sol.add(ombre(X.x, X.y, X.z, 10, .3)); X.devant.add(pate);
  /* une cuillère en bois : posée à côté, elle vient frapper de son dos, ou s'enfonce tant qu'on appuie */
  const cuil = piece3((f) => { const c = '#c98d4e', s = '#a86f38'; f.sphere(1.35, { y: .75, ex: 1.35, ey: .52, ez: 1.0, couleur: c, cotes: 32, brille: .15 }); f.sphere(.95, { y: 1.3, ex: 1.3, ey: .16, ez: 1.0, couleur: s, cotes: 24, trait: false }); f.tube([[1.5, .95, 0], [3.4, 1.9, 0], [6.5, 4.3, 0], [10.6, 7.5, 0]], .42, { r2: .58, couleur: c, cotes: 14, brille: .15 }); f.sphere(.6, { x: 10.6, y: 7.5, couleur: c, cotes: 14 }); });
  const fil = filet(); X.devant.add(cuil, fil.m);
  const REPOS = [-13.5, .1, -1], poser = (x, y, z, k) => { /* k : 0 posée à plat sur la table, 1 en main */ cuil.position.set(mel(X.x + REPOS[0], x, k), mel(X.y + REPOS[1], y, k) + sin(k * PI) * 2.5, mel(X.z + REPOS[2], z, k)); cuil.rotation.set(0, mel(-PI / 2 - .25, -.25, k), mel(-.63, 0, k)); };
  let mode = null, a = 0, p = [0, 0], creux = 0, coup = 0, plis = 0, fond = 0, nc = 0;
  const local = (q) => { if (!q) return [-.6, .4]; let x = q[0] - X.x, z = q[2] - X.z, l = Math.hypot(x, z); if (l > 5.5) { x *= 5.5 / l; z *= 5.5 / l; } return [x, z]; };
  const surPlan = (ray) => { const y = X.y + YS, k = (y - ray.o.y) / ray.d.y; return [ray.o.x + ray.d.x * k, y, ray.o.z + ray.d.z * k]; };
  X.demarrer = () => { if (X.etat === 'prete') { X.etat = 'vit'; PC.bus.dire('reaction', { exp: X.id, cible: 'bol', phase: 'active' }); } };
  X.frapper = (q) => { p = local(q); mode = 'frappe'; a = 0; nc++; X.demarrer(); };
  X.enfoncer = (q) => { p = local(q); mode = 'doigt'; a = 0; X.demarrer(); };
  X.lancer = (q) => { if (mode === 'doigt' || mode === 'retire') return false; if (nc < 2) X.frapper(q); else { X.enfoncer(q); X.auto = 2.6; nc = 0; } return true; };
  X.lancable = () => true;
  saisie(X, { centre: () => [X.x, X.y + 4, X.z], rayon: 9, sol: surPlan, toucher: (q) => { X.auto = null; X.frapper(q); }, appui: (q) => { X.auto = null; X.enfoncer(q); return true; }, prendre: (q) => { X.auto = null; X.enfoncer(q); return true; }, mener: (q) => { if (mode === 'doigt') p = local(q); }, lacher: () => { if (mode === 'doigt') { mode = 'retire'; a = 0; } } });
  X.raz = () => { mode = null; creux = coup = plis = 0; fond = 0; nc = 0; X.auto = null; poser(0, 0, 0, 0); fil.couper(); uP.uTrou.value.set(0, 0, 0, 0); uP.uCoup.value.set(0, 0, 0, 0); };
  X.pas = (dt) => { X.t += dt; let vit = false; const x = X.x + p[0], z = X.z + p[1], y = X.y + YS;
    if (mode === 'frappe') { vit = true; a += dt; const t0 = .16; const h = a < t0 ? 7 * (1 - (a / t0) * (a / t0)) - .75 : a < t0 + .12 ? -.75 : -.75 + Math.min(6, (a - t0 - .12) * 17); poser(x, y + h, z, a < .5 ? doux(a / .11) : 1 - doux((a - .5) / .35)); if (a >= t0 && a - dt < t0) { coup = 1; uP.uCoup.value.set(p[0], p[1], 1, 0); PC.bus.dire('son', { nom: 'choc', force: .8 }); PC.bus.dire('secousse', { force: .25, duree: .15 }); } if (a > .86) { mode = null; poser(0, 0, 0, 0); } creux = a >= t0 && a < t0 + .14 ? .12 : creux * .8; }
    else if (mode === 'doigt') { vit = true; a += dt; creux += (2.7 - creux) * Math.min(1, dt * 1.15); plis = doux(a / 1.5); poser(x, y - creux * .8 - .4, z, doux(a / .3)); coup = Math.max(0, coup - dt * 3); if (X.auto != null) { X.auto -= dt; if (X.auto <= 0) { X.auto = null; mode = 'retire'; a = 0; } } }
    else if (mode === 'retire') { vit = true; a += dt; const h = -creux * .8 - .4 + Math.min(6, a * a * 9 + a * 2); poser(x, y + h, z, 1 - doux((a - .8) / .5)); creux *= Math.exp(-dt * 1.5); plis *= Math.exp(-dt * 1.8);
      if (h > .6 && a < 1.0) { const r = Math.max(.04, .55 * (1 - (a - .3) / .7)); fil.tirer([x, y + h + .5, z], [x, y - creux, z], r, '#e9e2cc', .98, a); } else fil.couper(); if (a > 1.3) { mode = null; poser(0, 0, 0, 0); fil.couper(); } }
    else { if (creux > .01) { vit = true; creux *= Math.exp(-dt * 1.3); plis *= Math.exp(-dt * 1.3); } else creux = plis = 0; }
    if (coup > 0) { vit = true; uP.uCoup.value.w += dt; if (uP.uCoup.value.w > .9 && mode !== 'doigt') coup = Math.max(0, coup - dt * .85); uP.uCoup.value.z = coup; }
    uP.uTrou.value.set(p[0], p[1], creux, plis); if (vit) uP.uT.value += dt;
    if (X.etat === 'vit' && !vit) { X.etat = 'finie'; PC.bus.dire('reaction', { exp: X.id, cible: 'bol', phase: 'finie' }); }
    return vit; };
  X.raz(); return X; });

/* ═════════ la cuisine ═════════ */
const LARGE = { x: 678, y: 92, z: -28, dist: 180, az: 0, el: .48, champ: 48 };
C.VUE = LARGE;
const torchon = () => { const g = new T.PlaneGeometry(10, 8, 30, 24); const P = g.attributes.position, h = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), pli = sin(x * 1.25 + y * .4) * .28 + sin(y * 1.9 - x * .5) * .2 + .5 + (x > 2 && y < -1 ? (x - 2) * .16 : 0); P.setXYZ(i, x, Math.max(.12, pli), -y); } g.computeVertexNormals();
  const F = 'varying vec3 vN, vV, vL; varying vec2 vU; void main(){ vec3 N = normalize(vN); if (dot(N, normalize(vV)) < 0.) N = -N; vec2 u = vU; float l = max(step(.10, u.x) * step(u.x, .17), step(.80, u.x) * step(u.x, .84)); float t = max(step(.12, u.y) * step(u.y, .21), step(.76, u.y) * step(u.y, .80)); vec3 c = vec3(.94, .90, .79); c = mix(c, vec3(.72, .24, .20), max(l, t) * .85); c = mix(c, vec3(.55, .14, .14), l * t); c *= .97 + .03 * sin(u.x * 330.) * sin(u.y * 270.); float d = dot(N, normalize(vec3(-.45, .75, .45))); c *= .72 + .34 * smoothstep(.1, .95, d); vec2 e = min(u, 1. - u) / fwidth(u); c = mix(c, vec3(.36, .26, .22), (1. - smoothstep(1., 2.2, min(e.x, e.y))) * .8); gl_FragColor = vec4(c, 1.); }';
  return maille(g, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float;' + F, side: T.DoubleSide }), 0); };

C.monter = async (V, o) => { o = o || {}; C.V = V; const B = GR.PIECE.bornes; /* les bornes de la caméra passent à la cuisine */ C.bornesAvant = Object.assign({}, B); B.x0 = 500; B.x1 = 840; B.z0 = -130; B.z1 = 240;
  await C.voir(V, o);
  const lot = V.lot('cu-xp'); lot.o.visible = (oeil) => oeil.x > 320;
  for (let i = 0; i < 11; i++) { await PC.souffle(); RAISINS[3 + i * 5] = raisinGeo(3 + i * 5); }
  const xps = []; for (const d of XP) { await PC.souffle(); const X = d.fab(); xps.push(X); await PC.souffle(); lot.mettre(X.id, { solide: forme((f) => { if (X.decor) X.decor(f); else f.boite(.01, .01, .01, { x: X.x, y: X.y - 1, z: X.z, couleur: '#b07b45', trait: false }); if (X.adulte) f.groupe({ x: X.x - (X.y === YT ? 13.5 : 8.5), y: X.y, z: X.z - (X.y === YT ? 5 : 9), ry: .15, ech: .72 }, () => mains(f)); }), m: null }); }
  await PC.souffle(); lot.mettre('cu-devant', { solide: forme(premierPlan), m: null });
  const tor = torchon(), sT = new T.Scene(); sT.add(tor);
  const par = {}; for (const X of xps) par[X.id] = X;
  const scenes = (X) => { const L = [X.sol, X.devant]; for (const g of X.verres) L.push(g.lot.scene, g.contenu); return L; };
  const couche = PC.verre.couche();
  const K = { V, couche, version: 0, xp: par, liste: xps, ou: null, vit: false, torchon: tor, acc: 0, g: null, essuie: null, mesure: { dessins: 0, pas: 0 },
    aller(id, s) { const X = par[id]; if (!X) return; K.ou = X; K.cadrerSur(X, s == null ? 1.1 : s); PC.bus.dire('vu', { id }); },
    cadrerSur(X, s) { if (X.cadrage) X.vue = X.cadrage(); const v = Object.assign({}, X.vue); v.dist *= C.cadre; V.camera.viser(v, s == null ? 1.6 : s); placer(); },
    large(s) { K.ou = null; const v = Object.assign({}, LARGE); v.dist *= C.cadre; V.camera.viser(v, s == null ? 1.1 : s); placer(); },
    lancer(id, p) { const X = par[id || (K.ou && K.ou.id)]; return X ? X.lancer(p) : false; },
    ranger(id) { const X = par[id || (K.ou && K.ou.id)]; if (!X) return; if (K.essuie) return; K.essuie = { X, t: 0, fait: false, de: tor.position.clone() }; PC.bus.dire('son', { nom: 'torchon', force: .4 }); },
    raz(id) { const X = par[id]; X.filet && X.filet.couper(); X.raz(); X.etat = 'prete'; X.t = 0; X.sale = false; X.attente = null; K.version++; if (X.cadrage && K.ou === X) K.cadrerSur(X); },
    /* avance les simulations de `s` secondes, sans dessiner (essais) */
    avancer(s) { const n = Math.round(s * 60); for (let i = 0; i < n; i++) K.pas(1 / 60); return K.vit; },
    pas(dt) { let vit = false; K.toujours = !!(K.ou && K.ou.toujours); for (const X of xps) { if (X.etat === 'prete' && !(X.toujours) && !X.saisi) continue; if (X.toujours && X.etat === 'prete' && K.ou !== X) continue; vit = X.pas(dt) || vit; }
      if (K.essuie) { const E = K.essuie; E.t += dt; vit = true; const X = E.X, k = E.t / 1.15, c = X.vue; const w = X.rayon; const x0 = X.x + w, z = X.z + 7; tor.position.set(x0 - doux(k) * w * 2 + (k > .75 ? doux((k - .75) * 4) * (E.de.x - (x0 - w * 2)) : 0), X.y + .3 + sin(Math.min(1, k) * PI) * 5, z - sin(Math.min(1, k) * PI * 2) * 3); tor.rotation.y = sin(k * PI * 3) * .35; if (!E.fait && k > .42) { E.fait = true; K.raz(X.id); } if (k >= 1) { K.essuie = null; placer(); } }
      K.vit = vit; K.mesure.pas++; },
    /* ── le doigt ── */
    ecran(p) { const v = new T.Vector3(p[0], p[1], p[2]).project(V.persp); return [(v.x * .5 + .5) * PC.rendu.l, (.5 - v.y * .5) * PC.rendu.h, v.z]; },
    viser(px, py) { let best = null, score = 1e9; const E = V.persp.matrixWorld.elements; for (const X of (K.ou ? [K.ou] : xps)) for (const s of X.saisies) { if (s.actif && !s.actif()) continue; const c = s.centre(), a = K.ecran(c), b = K.ecran([c[0] + E[0] * s.rayon, c[1] + E[1] * s.rayon, c[2] + E[2] * s.rayon]), r = Math.max(28, Math.hypot(b[0] - a[0], b[1] - a[1])), d = Math.hypot(a[0] - px, a[1] - py) / r; if (d < 1.05 && d < score) { score = d; best = { X, s }; } }
      if (K.ou && !best) { const a = K.ecran(tor.position.toArray()), b = K.ecran([tor.position.x + E[0] * 6, tor.position.y, tor.position.z + E[2] * 6]); if (Math.hypot(a[0] - px, a[1] - py) < Math.max(34, Math.hypot(b[0] - a[0], b[1] - a[1]))) return { torchon: true }; }
      const at = K.ou ? K.ecran(tor.position.toArray()) : null; if (at && Math.hypot(at[0] - px, at[1] - py) < 40) return { torchon: true }; if (best) return best;
      /* rien de précis sous le doigt, mais l'expérience elle-même : le grand verre de la tour, le bord du plat… (on y touchait pour rien) */ let m = null, n = 1; for (const X of (K.ou ? [K.ou] : xps)) { const y = X.y + X.h * .45, a = K.ecran([X.x, y, X.z]), b = K.ecran([X.x + E[0] * X.rayon * .75, y + E[1] * X.rayon * .75, X.z + E[2] * X.rayon * .75]), c = K.ecran([X.x, X.y + X.h, X.z]), rx = Math.max(26, Math.hypot(b[0] - a[0], b[1] - a[1])), ry = Math.max(26, Math.abs(c[1] - a[1]) * 1.05), d = Math.max(Math.abs(px - a[0]) / rx, Math.abs(py - a[1]) / ry); if (a[2] < 1 && d < n) { n = d; m = X; } } return m ? { X: m, corps: true } : null; },
    point(px, py, s) { const r = V.rayon(px, py); if (s.sol) return s.sol(r); const z = s.plan ? s.plan() : s.centre()[2], k = (z - r.o.z) / r.d.z; return [r.o.x + r.d.x * k, r.o.y + r.d.y * k, z]; },
    bas(px, py) { const q = K.viser(px, py), g = K.g = { x: px, y: py, x0: px, y0: py, t: performance.now(), l: 0, q, role: null };
      if (q && q.s && K.ou && (q.s.prendre)) { /* on part de la chose elle-même, ou d'à côté pour tourner la vue ? */ const c = q.s.centre(), E = V.persp.matrixWorld.elements, a = K.ecran(c), b = K.ecran([c[0] + E[0] * q.s.rayon, c[1] + E[1] * q.s.rayon, c[2] + E[2] * q.s.rayon]), r = Math.hypot(b[0] - a[0], b[1] - a[1]); g.veut = PC.intention && PC.intention(px, py, [a[0] - r, a[1] - r, a[0] + r, a[1] + r]); g.minut = setTimeout(() => { if (!g.veut || g.veut.tenir()) K.saisir(); }, q.s.appui ? 320 : 260); } },
    saisir() { const g = K.g; if (!g || g.role || !g.q || !g.q.s || !g.q.s.prendre) return false; clearTimeout(g.minut); const p = K.point(g.x, g.y, g.q.s); g.q.X.saisi = true; if (g.q.s.prendre(p)) { g.role = 'tient'; g.q.s.mener && g.q.s.mener(K.point(g.x, g.y, g.q.s)); return true; } return false; },
    bouge(px, py) { const g = K.g; if (!g) return; const dx = px - g.x, dy = py - g.y; g.x = px; g.y = py; g.l += Math.hypot(dx, dy); if (g.role === 'tient') { g.q.s.mener && g.q.s.mener(K.point(px, py, g.q.s)); return; }
      if (g.l > 10 && !g.role) { if (g.q && g.q.s && g.q.s.prendre && K.ou && (!g.veut || g.veut.sur) && K.saisir()) return; clearTimeout(g.minut); g.role = 'vue'; }
      if (g.role === 'vue') { V.camera.tourner(dx * .4, dy * .4); const b = V.camera.but, r = K.ou ? K.ou.vue : LARGE; b.az = borne(b.az, r.az - .3, r.az + .3); b.el = borne(b.el, r.el - .08, r.el + .22); } },
    haut(annule) { const g = K.g; K.g = null; if (!g) return; clearTimeout(g.minut); if (g.role === 'tient') { g.q.s.lacher && g.q.s.lacher(); return; } if (g.role || annule || g.l > 12) return; const q = g.q;
      if (q && q.torchon) { K.ranger(); return; }
      if (q) { if (!K.ou) { /* de loin : un seul geste approche et lance */ K.aller(q.X.id); if (q.X.etat === 'prete') q.X.attente = 1.0; return; } if (q.corps) { if (q.X.lancable ? q.X.lancable() : q.X.etat === 'prete') { q.X.saisi = true; q.X.lancer(); } return; } q.X.saisi = true; q.s.toucher(q.s.sol ? K.point(g.x, g.y, q.s) : null); return; }
      if (K.ou) K.large(); },
    dessiner(dt) { K.acc = Math.min(.14, K.acc + dt); while (K.acc >= 1 / 60) { K.acc -= 1 / 60; for (const X of xps) if (X.attente != null) { X.attente -= 1 / 60; if (X.attente <= 0) { X.attente = null; X.lancer(); } } K.pas(1 / 60); }
      for (const X of xps) if (X.sale) { X.sale = false; X.image(); }
      const c = V.camera.oeil; if (c.x < 320) return; couche.dessiner(V, K.vit || K.essuie || K.toujours ? null : 'v' + K.version + (K.ou ? K.ou.id : ''), () => K.peindre()); },
    peindre() { const o_ = V.camera.oeil; const gl = V.gl; PC.verre.U.uTrait.value = Math.max(1, V.U.uEcran.value.y / 800 * 1.15);
      const L = xps.slice().sort((a, b) => Math.hypot(b.x - o_.x, b.z - o_.z) - Math.hypot(a.x - o_.x, a.z - o_.z));
      for (const X of L) { const s = K.ecran([X.x, X.y + X.h * .5, X.z]); if (s[2] > 1 || s[0] < -PC.rendu.l * .5 || s[0] > PC.rendu.l * 1.5) continue; gl.render(X.sol, V.persp);
        const G = X.verres.slice().sort((a, b) => Math.hypot(b.pose.x - o_.x, b.pose.z - o_.z) - Math.hypot(a.pose.x - o_.x, a.pose.z - o_.z));
        for (const g of G) { g.dos(V); gl.render(g.contenu, V.persp); g.face(V); }
        gl.render(X.devant, V.persp); K.mesure.dessins++; }
      if (K.ou || K.essuie) gl.render(sT, V.persp); } };
  /* le torchon : posé sur le plateau, en bas à droite de la vue de près, quelle que soit la taille de l'écran */
  const placer = () => { K.version++; const X = K.ou; tor.visible = !!X || !!K.essuie; if (!X || K.essuie) return; const v = X.vue, d = v.dist * C.cadre, t = Math.tan(v.champ * PI / 360), asp = (PC.rendu.l || 1280) / (PC.rendu.h || 800);
    const o = [v.x + sin(v.az) * cos(v.el) * d, v.y + sin(v.el) * d, v.z + cos(v.az) * cos(v.el) * d], nx = .66, ny = -.74, dir = [nx * t * asp, -sin(v.el) + ny * t * cos(v.el), -cos(v.el) - ny * t * sin(v.el)];
    const k = Math.min(d * 1.5, (X.y + .2 - o[1]) / Math.min(-.05, dir[1])); if (X.pres && X.torchonPres) tor.position.set(X.x + X.torchonPres[0], X.y, X.z + X.torchonPres[1]); else tor.position.set(o[0] + dir[0] * k, X.y, o[2] + dir[2] * k); tor.rotation.y = -.25; const e = borne(k * t / 23, .5, 1); tor.scale.set(e, e, e); };
  C.replacer = placer;
  /* un premier dessin de tout compile les nuanceurs sans figer au premier geste */
  if (gl_(V)) for (const X of xps) { for (const s of scenes(X)) await V.gl.compileAsync(s, V.persp); if (X.compiler) await X.compiler(); }
  if (gl_(V)) await V.gl.compileAsync(sT, V.persp);
  for (const X of xps) if (X.toujours) X.pas(0);
  C.K = K; placer(); return K; };
/* en quittant la cuisine : la caméra retrouve les bornes de la pièce */
C.quitter = () => { if (C.bornesAvant) Object.assign(GR.PIECE.bornes, C.bornesAvant); };
C.cadre = 1;
/* écran très large (téléphone couché) : on recule un peu moins, la hauteur manque */
C.cadrer = (l, h) => { C.cadre = l / h > 1.9 ? 1.02 : 1; if (C.replacer) setTimeout(C.replacer, 0); };
const gl_ = (V) => typeof V.gl.compileAsync === 'function';
C.EXPERIENCES = XP.map((d) => d.id);
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);

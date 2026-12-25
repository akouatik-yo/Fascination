/* Paillasse & Compagnie · pc-lieux.js : les coins du labo, les trajets de caméra, les deux passages (la bibliothèque qui pivote, le couloir), et ce qui vit tout seul.
 *
 *  PC.lieux.avantPiece()                AVANT PC.piece.monter : perce le mur derrière la bibliothèque, met à part ce qui bouge (bibliothèque, porte, planétaire, baleine, chaîne, panier, siège, globe)
 *  PC.lieux.brancher(V, { O, A, S, rep })   après les montages (chacun peut manquer)
 *  PC.lieux.aller(id, { vite })          'piece' | 'paillasse' | 'microscopes' | 'console' | 'etuve' | 'hotte' | 'bibliotheque' | 'cuisine' | 'galerie' | 'repaire'  → Promise
 *  PC.lieux.retour() → true si quelque chose s'est refermé, false s'il n'y a plus rien derrière (la page s'en va)
 *  PC.lieux.courant · PC.lieux.enRoute · PC.lieux.pas(dt) (avant PC.rendu.image) · PC.lieux.montre(quoi) : ce coin est-il à l'écran
 *  PC.lieux.regarder(dx, dy) : tourner la tête (glisser), bornes douces · PC.lieux.pincer(f, px, py) · PC.lieux.coin(px, py) → le coin sous le doigt
 *  PC.lieux.gag(id) : un petit geste du décor · bus : lieu { de, vers }, passage { nom, phase }, gag { id }
 *  La caméra du Grenier garde la main (V.camera.viser marche toujours) : ici on n'écrit dans `etat` et `but` que pendant un trajet ou un glissé.
 */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, GR = R.GR, T = R.THREE, PI = Math.PI, sin = Math.sin, cos = Math.cos, borne = PC.borne, doux = PC.doux, mel = PC.mel;
const ANGLE = (a) => a - Math.round(a / (2 * PI)) * 2 * PI;
let V = null, O = null, A = null, S = null, K = null, rep = null, trajet = null, temps = 0;

/* ═════════ la caméra : une vue ↔ un œil et un regard ═════════ */
const oeil = (v) => [v.x + sin(v.az) * cos(v.el) * v.dist, v.y + sin(v.el) * v.dist, v.z + cos(v.az) * cos(v.el) * v.dist];
const vueDe = (e, az, el, dist, champ) => ({ x: e[0] - sin(az) * cos(el) * dist, y: e[1] - sin(el) * dist, z: e[2] - cos(az) * cos(el) * dist, az, el, dist, champ });
const ecrire = (v) => { const c = V.camera; c.suivi = null; Object.assign(c.etat, v); Object.assign(c.but, v); c.repos = 0; };
/* le rendu du Grenier refuse de lever les yeux de plus de 7° : on replace l'œil nous-mêmes au-delà */
const leverLesYeux = () => { const m = V.persp.matrix, reg = new T.Vector3(); m.lookAt = function (o, r, h) { const e = V.camera.etat; if (!V.camera.suivi && e.el < -.12) { const p = oeil(e); o.set(p[0], Math.max(2, p[1]), p[2]); V.camera.oeil.copy(o); V.camera.regard.copy(reg.set(e.x, e.y, e.z)); } return T.Matrix4.prototype.lookAt.call(this, o, r, h); }; };
const long3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/* une courbe lisse par tous les points, à vitesse égale */
const courbe = (P) => { const Q = [P[0], ...P, P[P.length - 1]], L = [], n = 24; for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; L.push([0, 1, 2].map((j) => .5 * (2 * Q[i][j] + (Q[i + 1][j] - Q[i - 1][j]) * t + (2 * Q[i - 1][j] - 5 * Q[i][j] + 4 * Q[i + 1][j] - Q[i + 2][j]) * t2 + (3 * Q[i][j] - Q[i - 1][j] - 3 * Q[i + 1][j] + Q[i + 2][j]) * t3))); } L.push(P[P.length - 1]);
  const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + long3(L[i], L[i - 1])); const tot = D[D.length - 1]; return { tot, a: (k) => { const d = k * tot; let i = 1; while (i < D.length - 1 && D[i] < d) i++; const q = D[i] - D[i - 1] > 1e-6 ? (d - D[i - 1]) / (D[i] - D[i - 1]) : 0; return [0, 1, 2].map((j) => mel(L[i - 1][j], L[i][j], borne(q, 0, 1))); } }; };
/* aller à une vue, en passant par des points ; rend une promesse */
const voler = (but, o) => { o = o || {}; const e = Object.assign({}, V.camera.etat), a = oeil(e), b = oeil(but), via = (o.par || []).slice(); if (!o.par && long3(a, b) > 90) via.push([(a[0] + b[0]) / 2, Math.max(a[1], b[1], (a[1] + b[1]) / 2 + 22), (a[2] + b[2]) / 2]);
  const C = courbe([a, ...via, b]), tourne = Math.abs(ANGLE(but.az - e.az)) + Math.abs(but.el - e.el), duree = o.duree || borne(C.tot / 260 + .55 + tourne * .38, .8, 3.2); if (trajet && trajet.fini) trajet.fini(false);
  return new Promise((ok) => { trajet = { t: 0, duree, C, e, but, az: e.az, daz: ANGLE(but.az - e.az), fini: ok, tot: o.vers || 1 }; }); };
const avancerTrajet = (dt) => { const q = trajet; if (!q) return; q.t = Math.min(1, q.t + dt / q.duree); const k = q.t * q.t * q.t * (q.t * (q.t * 6 - 15) + 10), r = doux(borne(q.t * 1.12, 0, 1)); /* la tête tourne un peu avant les pieds */ if (q.t >= 1) { ecrire(q.but); trajet = null; q.fini(true); return; }
  ecrire(vueDe(q.C.a(k), q.az + q.daz * r, mel(q.e.el, q.but.el, r), Math.exp(mel(Math.log(q.e.dist), Math.log(q.but.dist), k)), mel(q.e.champ, q.but.champ, k))); };

/* ═════════ avant la pièce : percer, mettre à part ═════════ */
const X = 300, TROU = { z0: -117, z1: -9, h: 203 }, BIB = { x: 300, z: -8 }, GOND = { x: 300, z: 100 };
const VIFS = { 'planetaire': 'vif-planetaire', 'squelette-baleine': 'vif-baleine', 'chaine-poulie': 'vif-chaine', 'corde-panier': 'vif-panier', 'siege-roulettes': 'vif-siege', 'globe-terrestre': 'vif-globe', 'porte-battant': 'vif-porte', 'bibliotheque-pivot': 'vif-biblio' };
const pivots = {}; let bout = null, prepare = false;
const dansLeTrou = (z0, z1) => z0 < TROU.z0 && z1 > TROU.z1;
const decoupe = (z0, z1, h) => [[z0, TROU.z0, 0, h], [TROU.z1, z1, 0, h], [TROU.z0, TROU.z1, TROU.h, h]];
const avantPiece = () => { if (prepare || !PC.PLAN) return; prepare = true; const PL = PC.PLAN, P = PL.poses, cl = P.find((p) => p.modele === 'bibliotheque-pivot');
  for (const p of P) { if (VIFS[p.modele]) { p.lot = VIFS[p.modele]; pivots[p.lot] = { x: p.x, y: p.y, z: p.z, ry: p.ry, ech: p.ech || 1 }; }
    /* les rayons de la bibliothèque tournent avec elle ; ce qui y était en verre devient grès ou bois : il ne resterait pas suspendu en l'air */
    else if (cl && p.x > 255 && p.x < 300 && p.z > -122 && p.z < -4 && p.y > 60 && p.y < 230) { p.lot = 'vif-biblio'; if (/^v-/.test(p.modele)) p.modele = { 'v-bocal': 'pot-pharmacie', 'v-cloche': 'globe-petit' }[p.modele] || 'boite-fer'; if (p.modele === 'globe-petit') p.ech = .9; } }
  if (!cl) return;
  if (PL.cartes) for (let i = PL.cartes.length - 1; i >= 0; i--) { const c = PL.cartes[i]; if (c.x > 255 && c.x < 300 && c.z > -122 && c.z < -4 || c.objet === 'cercles' && PC.etuve) PL.cartes.splice(i, 1); }
  /* le mur peint, et l'enduit derrière */
  const D = PL.murs.droit; D.morceaux = D.morceaux.flatMap((M) => { const z = M.map((q) => q[0]), y = M.map((q) => q[1]), z0 = Math.min(...z), z1 = Math.max(...z), h = Math.max(...y); return Math.min(...y) === 0 && dansLeTrou(z0, z1) ? decoupe(z0, z1, h).map(([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]]) : [M]; });
  const env = PL.enveloppe; PL.enveloppe = (f) => { const face = f.face, boite = f.boite; f.face = function (p, o) { if (p.every((q) => q[0] === X)) { const z = p.map((q) => q[2]), y = p.map((q) => q[1]), z0 = Math.min(...z), z1 = Math.max(...z); if (Math.min(...y) === 0 && dansLeTrou(z0, z1)) { let r; for (const [a, b, c, d] of decoupe(z0, z1, Math.max(...y))) r = face.call(f, [[X, c, a], [X, c, b], [X, d, b], [X, d, a]], o); return r; } } if (p.every((q) => q[0] === 500)) { bout = [p, o]; return f; } return face.call(f, p, o); };
    f.boite = function (l, h, p, o) { if (o && p > 200 && h < 16 && Math.abs((o.x || 0) - X) < 4 && dansLeTrou(o.z - p / 2, o.z + p / 2)) { const a = o.z - p / 2, b = o.z + p / 2; boite.call(f, l, h, TROU.z0 - a, Object.assign({}, o, { z: (a + TROU.z0) / 2 })); return boite.call(f, l, h, b - TROU.z1, Object.assign({}, o, { z: (b + TROU.z1) / 2 })); } return boite.call(f, l, h, p, o); };
    try { env(f); } finally { f.face = face; f.boite = boite; } }; };

/* ═════════ les lots qui bougent : la maille entière tourne, le reste du labo reste gardé ═════════ */
const mat = new Map(), M4 = () => new T.Matrix4();
const lotVif = (n) => V.lots.get('d:' + n);
/* tourner autour d'un point du monde, sans jamais refaire la forme */
const mouvoir = (n, px, py, pz, r) => { const l = lotVif(n); if (!l) return; let m = mat.get(n); if (!m) { mat.set(n, m = { m: M4(), a: M4(), b: M4(), e: new T.Euler() }); /* la bibliothèque et la porte restent dans le décor gardé : elles ne bougent que rarement */ if (n !== 'vif-biblio' && n !== 'vif-porte') for (const q of [l.mesh, l.trait, l.souple, l.soupleTrait]) q.layers.set(0); }
  m.a.makeTranslation(px + (r.x || 0), py + (r.y || 0), pz + (r.z || 0)); m.b.makeRotationFromEuler(m.e.set(r.rx || 0, r.ry || 0, r.rz || 0, 'YXZ')); m.m.multiplyMatrices(m.a, m.b); if (r.ech) m.m.scale(new T.Vector3(r.ech, r.ech, r.ech)); m.b.makeTranslation(-px, -py, -pz); m.m.multiply(m.b);
  for (const q of [l.mesh, l.trait, l.souple, l.soupleTrait]) { q.matrix.copy(m.m); q.matrixWorld.copy(m.m); q.matrixWorldNeedsUpdate = true; } };

/* ═════════ derrière la bibliothèque : une fente noire, des éclairs ═════════ */
let niche = null;
const batirNiche = () => { const l = V.lot('niche', { ombre: false, piece: true, visible: () => porteBib.a > .004 }), f = GR.forme(), h = PC.hasard(77), x1 = 430, { z0, z1 } = TROU, H = TROU.h, C = ['#3b3247', '#352c41', '#41384d', '#2f2739'];
  f.face([[X, 0, z1], [x1, 0, z1], [x1, 0, z0], [X, 0, z0]], { couleur: '#241c2c', trait: false }); f.face([[X, H, z0], [x1, H, z0], [x1, H, z1], [X, H, z1]], { couleur: '#1c1622', trait: false }); f.face([[X, 0, z0], [x1, 0, z0], [x1, H, z0], [X, H, z0]], { couleur: '#2b2335', trait: false }); f.face([[x1, 0, z1], [X, 0, z1], [X, H, z1], [x1, H, z1]], { couleur: '#2b2335', trait: false });
  for (const [z, s] of [[z0, 1], [z1, -1]]) for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) if (h() < .62) f.boite(22 + h() * 4, 19, 2.4, { x: X + 14 + i * 27 + (j % 2) * 12, y: 3 + j * 22, z: z + s * 1, couleur: C[h() * 4 | 0], biseau: 1.2 });
  l.mettre('a', { solide: f.fin(), m: null });
  const m = new T.Mesh(new T.PlaneGeometry(z1 - z0, H), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
    fragmentShader: `precision highp float; varying vec2 u; uniform float t, k; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = h(i.x + i.y * 57.), b = h(i.x + 1. + i.y * 57.), c = h(i.x + (i.y + 1.) * 57.), d = h(i.x + 1. + (i.y + 1.) * 57.); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
      void main(){ vec2 p = u * 2. - 1.; float f = n(u * vec2(3., 4.) + vec2(t * .16, -t * .3)) * .6 + n(u * vec2(7., 9.) - vec2(t * .2, t * .5)) * .4; vec3 c = mix(vec3(.05, .035, .075), vec3(.16, .48, .22), f * smoothstep(1.2, .1, length(p * vec2(.9, .7) + vec2(0., .55))));
        float s = floor(t * .9), q = fract(t * .9), v = step(.45, h(s + 3.)) * smoothstep(0., .10, q) * (1. - smoothstep(.12, .75, q)); float x = (h(s) - .5) * .9 + (n(vec2(u.y * 9., s * 7.)) - .5) * .55 + (n(vec2(u.y * 31., s * 3.)) - .5) * .14; float d = abs(p.x - x); c += v * (vec3(.62, .72, 1.) * smoothstep(.035, .012, d) + vec3(.30, .32, .75) * .055 / (d + .06)); gl_FragColor = vec4(c * k, 1.); }` })); m.rotation.y = -PI / 2; m.position.set(x1 - 1, H / 2, (z0 + z1) / 2); m.frustumCulled = false; m.visible = false; V.scene.add(m); niche = m;
  if (bout) { const g = GR.forme(); g.face(bout[0], bout[1]); V.lot('bout-couloir', { ombre: false, piece: true, visible: () => !cuisineVue }).mettre('a', { solide: g.fin(), m: null }); } };
let cuisineVue = false, ombresF = 0; const porteBib = { a: 0, v: 0, but: 0 }, battant = { a: 0, but: 0 };
const OUVERTE = 1.80, HB = 206;
const passages = (dt) => { /* un déclic, un temps mort, puis la masse part et s'arrête en douceur */
  if (Math.abs(porteBib.but - porteBib.a) > 1e-4) { const pas = dt / 1.6; porteBib.a = porteBib.but > porteBib.a ? Math.min(porteBib.but, porteBib.a + pas) : Math.max(porteBib.but, porteBib.a - pas); mouvoir('vif-biblio', BIB.x, 0, BIB.z, { ry: OUVERTE * doux(porteBib.a) }); V.perdreTout(); }
  if (niche) { niche.visible = porteBib.a > .004; niche.material.uniforms.t.value = temps; niche.material.uniforms.k.value = doux(porteBib.a * 1.6); }
  if (Math.abs(battant.but - battant.a) > 1e-4) { battant.a += borne(battant.but - battant.a, -dt / .9, dt / .9); mouvoir('vif-porte', GOND.x, 0, GOND.z, { ry: -(pivots['vif-porte'] ? pivots['vif-porte'].ry : 1.05) * doux(battant.a) }); V.perdreTout(); } };
const attendre = (s) => new Promise((ok) => { const f = temps + s; const q = PC.pas.ajouter(() => { if (temps >= f) { q(); ok(); } }, 1); });

/* ═════════ ce qui vit tout seul ═════════ */
const vie = { planetaire: { a: 0, v: .10 }, baleine: { t: 9 }, chaine: { a: .05, v: 0 }, panier: { a: .04, v: 0 }, siege: { a: 0, v: 1.6 }, globe: { a: 0, v: .12 } };
const vivre = (dt) => { const p = pivots, q = vie, vu = (n) => p[n] && lotVif(n);
  /* tout part lentement et ralentit lentement : rien ne saute */
  if (vu('vif-planetaire')) { q.planetaire.v += (.10 - q.planetaire.v) * (1 - Math.exp(-dt / 2.6)); q.planetaire.a += q.planetaire.v * dt; mouvoir('vif-planetaire', p['vif-planetaire'].x, 0, p['vif-planetaire'].z, { ry: q.planetaire.a }); }
  if (vu('vif-baleine')) { q.baleine.t += dt; const f = Math.exp(-q.baleine.t * 1.1) * 7 + 1; mouvoir('vif-baleine', p['vif-baleine'].x, p['vif-baleine'].y + 95, p['vif-baleine'].z, { rx: sin(temps * .7) * .012 * f, rz: sin(temps * .53 + 1) * .010 * f, ry: sin(temps * .31) * .03 }); }
  for (const [n, k, h, w] of [['vif-chaine', 'chaine', 150, 2.5], ['vif-panier', 'panier', 120, 2.8]]) if (vu(n)) { const o = q[k]; o.v += (-w * w * o.a - .10 * o.v + sin(temps * 1.7 + h) * .012) * dt; o.a += o.v * dt; mouvoir(n, p[n].x, p[n].y + h * p[n].ech, p[n].z, { rz: o.a, rx: o.a * .45 }); }
  /* le siège s'écarte tout seul quand on vient au balayage : il cacherait le pupitre */
  if (vu('vif-siege')) { const la = (L.enRoute ? L.vers : L.courant) === 'console' ? 1 : 0, s = q.siege; q.siege.v *= Math.exp(-dt / 2.4); if (la !== s.but) { s.but = la; if (s.p != null) { s.v += 3; PC.bus.dire('son', { nom: 'roulettes', force: .5 }); } } s.p = s.p == null ? la : s.p + (la - s.p) * (1 - Math.exp(-dt * 2.6)); if (Math.abs(q.siege.v) > .004 || Math.abs(la - s.p) > .002) { q.siege.a += q.siege.v * dt; mouvoir('vif-siege', p['vif-siege'].x, 0, p['vif-siege'].z, { ry: q.siege.a, x: q.siege.p * 128, z: q.siege.p * 14 }); } }
  if (vu('vif-globe')) { q.globe.v += (.12 - q.globe.v) * (1 - Math.exp(-dt / 2)); q.globe.a += q.globe.v * dt; mouvoir('vif-globe', p['vif-globe'].x, 0, p['vif-globe'].z, { ry: q.globe.a }); } };
/* la poussière dans le soleil : des grains qui flottent là où la verrière éclaire */
let poussiere = null;
const batirPoussiere = () => { const n = 150, h = PC.hasard(41), g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(1, 1), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const y = 70 + h() * 300, z = -150 + h() * 330; a[i * 4] = -270 + h() * 330 + (y - 70) * -.25; a[i * 4 + 1] = y; a[i * 4 + 2] = z; a[i * 4 + 3] = h(); } g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('aF', new T.InstancedBufferAttribute(a, 4));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 } }, vertexShader: 'attribute vec4 aF; uniform float t; varying vec2 u; varying float a; void main(){ u = position.xy * 2.; vec3 p = aF.xyz + vec3(sin(t * .11 + aF.w * 40.) * 14., sin(t * .07 + aF.w * 71.) * 12., cos(t * .09 + aF.w * 93.) * 14.); a = .25 + .75 * pow(max(sin(t * (.4 + aF.w * .8) + aF.w * 61.), 0.), 2.); vec4 q = viewMatrix * vec4(p, 1.); float d = -q.z; a *= smoothstep(25., 60., d) * (1. - smoothstep(430., 620., d)); q.xy += position.xy * (.55 + .5 * aF.w) * clamp(d / 170., .5, 2.4); gl_Position = projectionMatrix * q; }', fragmentShader: 'precision highp float; varying vec2 u; varying float a; void main(){ float k = (1. - smoothstep(.15, 1., length(u))) * a * .62; gl_FragColor = vec4(vec3(1., .96, .84) * k, k); }' })); m.frustumCulled = false; m.renderOrder = 9; V.scene.add(m); poussiere = m; };

/* ═════════ les coins : des boîtes à toucher ═════════ */
const COINS = [ ['microscopes', -240, 76, 40, -140, 128, 230], ['console', -240, 0, -254, -74, 205, -181], ['etuve', 40, 0, -260, 158, 196, -186], ['hotte', 213, 0, -228, 300, 226, -132], ['bibliotheque', 258, 0, -119, 300, 215, -6], ['cuisine', 286, 0, 8, 360, 210, 106], ['paillasse', -108, 60, -58, 108, 132, 62], ['galerie', -230, 236, -262, 300, 330, -226], ['galerie', 222, 236, -200, 300, 330, 290] ];
const GAGS = [ ['planetaire', () => pivots['vif-planetaire'], 40, 40], ['baleine', () => pivots['vif-baleine'], 20, 55], ['chaine', () => pivots['vif-chaine'], 40, 34], ['panier', () => pivots['vif-panier'], 30, 30], ['siege', () => pivots['vif-siege'], 46, 34], ['globe', () => pivots['vif-globe'], 18, 18], ['radio', () => (PC.optiques ? { x: -199, y: 144.6, z: -236 } : { x: -88, y: 77, z: -204 }), 8, 13], ['tasse', () => ({ x: -156, y: 82, z: 186 }), 5, 8], ['echelle', () => ({ x: 194, y: 60, z: -130 }), 40, 34] ];
const boite = (o, d, b) => { let t0 = 0, t1 = 1e9; const p = [o.x, o.y, o.z], q = [d.x, d.y, d.z]; for (let i = 0; i < 3; i++) { if (Math.abs(q[i]) < 1e-7) { if (p[i] < b[i] || p[i] > b[i + 3]) return -1; continue; } let a = (b[i] - p[i]) / q[i], c = (b[i + 3] - p[i]) / q[i]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return -1; } return t0; };
const coin = (px, py) => { const r = V.rayon(px, py), ici = L.courant; let m = null, d = 1e9; for (const [id, ...b] of COINS) { if (id === ici) continue; const t = boite(r.o, r.d, b); if (t > 1 && t < d) { d = t; m = id; } }
  /* un objet du décor qui répond passe devant s'il est plus près, ou tout seul en l'air */
  let g = null, dg = 1e9; for (const [id, ou, h, ray] of GAGS) { const p = ou(); if (!p) continue; const s = V.projeter(p.x, p.y + h, p.z), b = s && V.projeter(p.x, p.y + h + ray, p.z); if (!s || !b) continue; const rr = Math.max(24, Math.hypot(s.x - b.x, s.y - b.y)), e = Math.hypot(px - s.x, py - s.y) / rr, dist = Math.hypot(p.x - r.o.x, p.y + h - r.o.y, p.z - r.o.z); if (e < 1 && dist < d + 40 && e < dg) { dg = e; g = id; } }
  return g ? { gag: g } : m ? { lieu: m, d } : null; };

/* ═════════ les vues ═════════ */
const optique = (L) => { const X = PC.optiques; return A && X && X.vue && X.postes[L[0]] ? X.vue(X.actif && L.includes(X.actif.app) ? X.actif.app : L[0]) : null; };
const vues = () => { const P = PC.PLAN.vues, large = PC.rendu.l / PC.rendu.h > 1.9, n = (v, o) => Object.assign({}, v, o); return {
  piece: n(P.piece, large ? { champ: 48 } : null), paillasse: O ? O.VUE : P.ouverture, microscopes: optique(['droit', 'stereo', 'inverse']) || L.VUE_MICRO, console: optique(['meb', 'met']) || (large ? { x: -156, y: 112, z: -215, dist: 178, az: .10, el: .07, champ: 48 } : { x: -156, y: 108, z: -215, dist: 178, az: .10, el: .08, champ: 56 }), etuve: S ? (S.porteVise ? S.VUE_OUVERTE : S.VUE_FERMEE) : P.etuve,
  hotte: { x: 260, y: 116, z: -182, dist: 132, az: -.41, el: .15, champ: 56 }, bibliotheque: large ? n(P.etagere, { champ: 46 }) : P.etagere, cuisine: K && PC.cuisine.VUE ? n(PC.cuisine.VUE, { dist: PC.cuisine.VUE.dist * (PC.cuisine.cadre || 1) }) : P.cuisine, galerie: P.galerie }; };
/* les bornes du regard autour de chaque vue : azimut, hausse vers le bas, hausse vers le haut */
const JEU = { piece: [.62, .16, .34], paillasse: [1.25, .22, .42], microscopes: [.55, .5, .10], console: [.35, .22, .12], etuve: [.4, .2, .16], hotte: [.4, .3, .2], bibliotheque: [.5, .2, .25], cuisine: [.7, .2, .2], galerie: [.8, .12, .25] };
const TETE = { piece: 1, paillasse: 1, cuisine: 1, galerie: 1, bibliotheque: 1 };        /* là, on tourne la tête ; ailleurs, on tourne autour de l'objet */
/* la pièce n'a pas de mur derrière nous : la tête s'arrête avant que le bord de l'image n'en montre le bout (jeu à gauche, jeu à droite) */
const bouts = (e, champ, az) => { const h = Math.atan(Math.tan(champ * PI / 360) * PC.rendu.l / PC.rendu.h) + .03, d = Math.atan2(X - e[0], e[2] - 300) - h + az, g = Math.atan2(X + e[0], e[2] - 300) - h - az; return [Math.max(.05, g), Math.max(.05, d)]; };
const chemin = (de, vers) => { const P = []; const cuis = [[250, 142, 74], [330, 138, 57], [440, 136, 57], [560, 142, 62]]; if (vers === 'cuisine') P.push(...cuis); else if (de === 'cuisine') P.push(...cuis.slice().reverse()); if (vers === 'galerie') P.push([190, 170, -20], [150, 250, -40]); else if (de === 'galerie') P.push([150, 230, -10]); return P.length ? P : null; };

/* une lampe vue par le rendu : la vraie, plus ou moins allumée (w) */
let vise = []; const feu = (l) => l._feu || (l._feu = { _de: l, w: 1, get x() { return l.x; }, get y() { return l.y; }, get z() { return l.z; }, get r() { return l.r; }, get c() { return l.c; }, get f() { return l.f; }, get toujours() { return l.toujours; }, get p() { return l.p * this.w; }, set p(v) { l.p = v; } });
const luire = (dt) => { if (!vise.length || !V) return; const A = V.lampes, k = dt / .35; let change = false; for (let i = A.length - 1; i >= 0; i--) { const q = A[i]; if (!q._de) continue; if (vise.includes(q._de)) { if (q.w < 1) { q.w = Math.min(1, q.w + k); change = true; } } else { q.w -= k; change = true; if (q.w <= 0) A.splice(i, 1); } } for (const l of vise) if (A.length < 5 && !A.includes(feu(l))) { feu(l).w = 0; A.push(feu(l)); change = true; } if (change) V.perdreTout(); };
const L = PC.lieux = { courant: null, enRoute: false, voler, oeil, COINS, GAGS, pivots, VUE_MICRO: { x: -172, y: 105.5, z: 84, dist: 78, az: -.10, el: .095, champ: 50 }, avantPiece, passage: porteBib, get vues() { return vues(); }, get route() { return !!trajet; },
  brancher(v, o) { V = v; O = o.O || null; A = o.A || null; S = o.S || null; K = o.K || null; rep = o.rep || null; leverLesYeux(); batirNiche(); batirPoussiere(); L.lampes = V.lampes.slice(); /* une lampe posée plus tard par un coin entre dans la liste complète, pas dans les cinq du moment */ V.lampes.push = function (...N) { for (const l of N) if (!l._de && !L.lampes.includes(l)) L.lampes.push(l); else Array.prototype.push.call(this, l); return this.length; }; const C = V.lots.get('d:cuisine'); if (C) C.o.visible = (e) => e.x > 320 || cuisineVue; for (const n in pivots) mouvoir(n, 0, 0, 0, {}); L.eclairer(); },
  /* le rendu n'accepte que cinq lampes : on garde les plus proches de ce qu'on regarde */
  /* `fondu` : au départ d'un trajet, elles s'éteignent et s'allument en un tiers de seconde ; d'un coup, tout un mur changeait de ton */
  eclairer(v, fondu) { if (!L.lampes) return; v = v || V.camera.etat; const N = L.lampes.map((l) => [Math.hypot(l.x - v.x, l.y - v.y, l.z - v.z) / l.r, l]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((q) => q[1]); for (const l of N) if (l.p == null) l.p = l.f == null ? 1 : l.f; vise = L.lampes.filter((l) => N.includes(l)); if (fondu) return; V.lampes.length = 0; for (const l of vise) { const q = feu(l); q.w = 1; V.lampes.push(q); } V.perdreTout(); },
  caches: () => (niche ? [niche] : []),
  coin, montre(x, y, z, r) { bs.center.set(x, y, z); bs.radius = r; m4.multiplyMatrices(V.persp.projectionMatrix, V.persp.matrixWorldInverse); fr.setFromProjectionMatrix(m4); return fr.intersectsSphere(bs); },
  /* ── aller quelque part ── */
  async aller(id, o) { o = o || {}; if (!L.connait(id) || L.enRoute || (L.courant === id && !o.force)) return false; const de = L.courant; L.enRoute = true; L.venu = o.venu || (de === 'paillasse' || de === 'piece' ? de : L.venu) || 'piece'; if (id === 'piece' || id === 'paillasse') L.venu = 'piece';
    try { if (L.quitter) await L.quitter(de, id); if (de === 'repaire') await sortirRepaire(); PC.bus.dire('lieu', { de, vers: id, phase: 'depart' });
      /* le coin n'est pas encore là : on y va quand même, il finit de se monter pendant le trajet ; à l'arrivée, trois bulles si ce n'est pas assez */
      const q = L.attendre && L.attendre(id); if (q) { const loin = o.vite || de === 'repaire' || id === 'cuisine' || id === 'repaire' || !vues()[id], b = setTimeout(() => bulles(true), loin ? 250 : 1400); try { await (loin ? q : Promise.all([q, voler(vues()[id], { par: chemin(de, id) })])); } finally { clearTimeout(b); bulles(false); } if (id === 'repaire' ? !rep : id === 'cuisine' ? !K : false) { L.promis[id] = false; if (de) { L.courant = de; if (L.entrer) await L.entrer(de, id); } return false; } }
      if (id === 'cuisine') { cuisineVue = true; GR.PIECE.bornes.x1 = 840; ombresF = V.mesures().ombresFixes; battant.but = 1; PC.bus.dire('passage', { nom: 'porte', phase: 'ouvre' }); }
      if (id === 'repaire') { L.eclairer(vues().bibliotheque); if (de && de !== 'bibliotheque') { L.courant = 'bibliotheque'; await voler(vues().bibliotheque, { par: chemin(de, 'bibliotheque') }); } await entrerRepaire(o.vite); }
      else { const v = vues()[id]; L.versVue = v; L.eclairer(v, !o.vite); if (o.vite) { ecrire(v); V.camera.viser(v, 0); ecrire(v); } else await voler(v, { par: chemin(de, id) }); }
      if (de === 'cuisine') { cuisineVue = false; GR.PIECE.bornes.x1 = 300; if (V.mesures().ombresFixes !== ombresF) V.ombresSales = true; battant.but = 0; PC.bus.dire('passage', { nom: 'porte', phase: 'ferme' }); }
      if (de === 'repaire' || de === 'bibliotheque') porteBib.but = 0;
      L.courant = PC.lieu = id; L.zoom = 1; L.ref = V && id !== 'repaire' ? Object.assign({}, vues()[id]) : null; L.eclairer(L.ref); if (L.entrer) await L.entrer(id, de); PC.bus.dire('lieu', { de, vers: id, phase: 'arrivee' }); PC.vu('lieu:' + id); adresse(id); return true; } finally { L.enRoute = false; } },
  /* un coin annoncé (L.promis) compte comme connu : L.attendre(id) le fait finir */
  connait: (id) => { const p = L.promis && L.promis[id]; return id === 'repaire' ? !!(rep || p) : id === 'microscopes' ? !!(A || p) : !!(p || V && vues()[id] || !V && /^(piece|paillasse|etuve|console|hotte|bibliotheque|cuisine|galerie)$/.test(id)); },
  /* un coin vient d'être monté */
  arriver(o) { if (o.A) A = o.A; if (o.S) S = o.S; if (o.K) K = o.K; if (o.rep) rep = o.rep; if (!L.lampes) return; for (const l of V.lampes) if (!l._de && !L.lampes.includes(l)) L.lampes.push(l); if (L.enRoute && vise.length) L.eclairer(L.versVue, true); else L.eclairer(); },
  retour() { if (L.enRoute) return true; if (L.refermer && L.refermer()) return true; const c = L.courant; if (!c || c === 'piece') return false; if (c === 'repaire') { L.aller('bibliotheque'); return true; } L.aller(c === 'paillasse' ? 'piece' : L.venu && L.venu !== c ? L.venu : 'piece'); return true; },
  /* ── regarder autour de soi ── */
  regarder(dx, dy) { if (trajet || !L.ref) return; const c = V.camera, b = c.but, J = JEU[L.courant] || [.4, .2, .2], r = L.refVue ? L.refVue() : L.ref, k = b.champ / 50 / (PC.rendu.h / 800) * (TETE[L.courant] ? .72 : 1);
    const e = oeil(b); let az = b.az + (TETE[L.courant] ? 1 : -1) * dx * .0021 * k * (TETE[L.courant] ? 1 : 2.2), el = b.el + (TETE[L.courant] ? -1 : 1) * dy * -.0021 * k * (TETE[L.courant] ? -1 : -2);
    /* près du bord, le regard se fait plus lourd ; il ne cogne jamais */
    const serre = (v, avant, ref, bas, haut) => { const l = v > ref ? haut : bas, d = Math.abs(v - ref) / l, d0 = Math.abs(avant - ref) / l; return d > d0 && d > .55 ? avant + (v - avant) * Math.max(0, 1 - (d - .55) / .45) : v; };
    { const [g, d] = TETE[L.courant] && L.courant !== 'cuisine' ? bouts(e, b.champ, r.az) : [9, 9]; az = serre(az, b.az, r.az, Math.min(J[0], d), Math.min(J[0], g)); } el = serre(el, b.el, r.el, J[2], J[1]); const v = TETE[L.courant] ? vueDe(e, az, el, b.dist, b.champ) : { az, el }; c.tourner(0, 0); Object.assign(b, v); if (TETE[L.courant]) { Object.assign(c.etat, vueDe(oeil(c.etat), c.etat.az + (az - c.etat.az) * .6, c.etat.el + (el - c.etat.el) * .6, c.etat.dist, c.etat.champ)); } },
  pincer(f, px, py) { if (trajet || !L.ref || L.enRoute) return; const c = V.camera, r = L.refVue ? L.refVue() : L.ref, b = c.but; L.zoom *= f; b.dist = borne(b.dist / f, r.dist * .55, r.dist * 1.12); c.tourner(0, 0); if (L.zoom > 1.7 && px != null) { const q = coin(px, py); if (q && q.lieu) { L.zoom = 1; L.aller(q.lieu); return; } } if (L.zoom < .72) { L.zoom = 1; if (L.courant !== 'piece') L.retour(); } },
  finPince() { L.zoom = 1; },
  gag(id) { PC.bus.dire('gag', { id: 'gag:' + id }); PC.vu('gag:' + id); const q = vie; if (id === 'planetaire') q.planetaire.v = 2.6; else if (id === 'baleine') q.baleine.t = 0; else if (id === 'chaine') q.chaine.v += .55; else if (id === 'panier') q.panier.v += .5; else if (id === 'siege') q.siege.v = 5.2; else if (id === 'globe') q.globe.v = 5; else if (id === 'echelle') { L.aller('galerie'); } },
  pas(dt) { temps += dt; avancerTrajet(dt); luire(dt); passages(dt); if (L.courant !== 'repaire' || L.enRoute) vivre(dt); if (poussiere) poussiere.material.uniforms.t.value = temps; },
  ecrire, vie };
const bulles = (oui) => { let d = document.getElementById('pc-attend'); if (!oui) { if (d) d.remove(); return; } if (d) return; d = document.createElement('div'); d.id = 'pc-attend'; d.innerHTML = '<i></i><i></i><i></i>'; document.body.appendChild(d); };
const bs = new T.Sphere(), fr = new T.Frustum(), m4 = new T.Matrix4();

/* ═════════ le repaire ═════════ */
const voile = () => { let v = document.getElementById('pc-noir'); if (!v) { v = document.createElement('div'); v.id = 'pc-noir'; v.style.cssText = 'position:fixed;inset:0;background:#0b0810;opacity:0;pointer-events:none;transition:opacity .32s linear;z-index:3'; document.body.appendChild(v); } return v; };
const noir = async (oui) => { voile().style.opacity = oui ? 1 : 0; await attendre(.36); };
const DEDANS = { x: 420, y: 126, z: -62, dist: 100, az: -PI / 2, el: 0, champ: 58 }; let encre = null;
const entrerRepaire = async (vite) => { if (!vite) { PC.bus.dire('passage', { nom: 'bibliotheque', phase: 'declic' }); await attendre(.35); PC.bus.dire('passage', { nom: 'bibliotheque', phase: 'ouvre' }); porteBib.but = 1; await attendre(1.15); const q = voler(DEDANS, { duree: 1.5 }); await attendre(.95); noir(true); await q; } else { /* arrivée directe : aucune image ne tourne encore derrière l'écran d'attente, on n'attend donc rien */ porteBib.but = porteBib.a = 1; mouvoir('vif-biblio', BIB.x, 0, BIB.z, { ry: OUVERTE }); ecrire(DEDANS); }
  if (PC.verre && PC.verre.U && PC.verre.U.uEncre) encre = [PC.verre.U.uTrait.value, PC.verre.U.uEncre.value.clone()]; const c = V.gl.domElement; rep.taille(PC.rendu.l, PC.rendu.h, c.width / PC.rendu.l); PC.rendu.plein = L.dessinerRepaire; document.body.classList.add('repaire'); L.couleursRepaire(() => rep.pas(.016)); if (vite) return; await attendre(.1); voile().style.transition = 'opacity .32s linear'; await noir(false); };
/* le repaire est réglé avec les couleurs gérées par three ; le Grenier les veut brutes : on bascule le temps de chaque appel */
L.couleursRepaire = (fn) => { const g = PC.V.gl, C = T.ColorManagement, a = C.enabled, b = g.outputColorSpace; C.enabled = true; g.outputColorSpace = T.SRGBColorSpace; const fin = () => { C.enabled = a; g.outputColorSpace = b; }; let r; try { r = fn(); } catch (e) { fin(); throw e; } if (r && r.then) return r.finally(fin); fin(); return r; };
L.dessinerRepaire = (dt) => L.couleursRepaire(() => { const g = V.gl, c = g.domElement; if (c.style.transform !== 'none') c.style.transform = 'none'; g.setRenderTarget(null); g.setScissorTest(false); g.setViewport(0, 0, c.width, c.height); g.info.reset(); rep.pas(dt); rep.dessiner(); });
const sortirRepaire = async () => { await noir(true); PC.rendu.plein = null; document.body.classList.remove('repaire'); if (encre) { PC.verre.U.uTrait.value = encre[0]; PC.verre.U.uEncre.value.copy(encre[1]); } V.taille(); ecrire(DEDANS); porteBib.but = porteBib.a = 1; V.perdreTout(); PC.bus.dire('passage', { nom: 'bibliotheque', phase: 'ferme' }); noir(false); };
let muet = false; const adresse = (id) => { const h = { microscopes: 1, etuve: 1, cuisine: 1, repaire: 1, paillasse: 1 }[id] ? '#' + id : '#paillasse'; try { if (location.hash.split('=')[0] !== h) { muet = true; history.replaceState(null, '', h); muet = false; } } catch (e) { /* page sans adresse */ } };
PC.aller = (id) => L.aller(id);
})(typeof window !== 'undefined' ? window : globalThis);

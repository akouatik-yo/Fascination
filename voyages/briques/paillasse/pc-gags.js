/* Paillasse & Compagnie · pc-gags.js : trois gags du PAPIER § 5. Aucun texte, personne à l'écran.
 *  la tasse baladeuse (on la touche : sa vapeur dessine un point d'interrogation ; au retour sur l'îlot, plus tard, elle a changé de place et elle est à moitié bue)
 *  les lunettes pendues à la hotte (on les emporte : elles se retrouvent sur le crâne ; on touche le crâne : elles rentrent au clou)
 *  toquer au bas de la bibliothèque (le savant fou répond, une fois de plus que nous, et une lueur verte passe dessous)
 *  Se branche tout seul, au premier pas, sur PC.gestes, PC.ouverture et PC.traces : rien à appeler. Un même gag ne se répète pas avant deux minutes (sauf toquer et reposer). */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {}, T = R.THREE; if (!PC.pas || !T) return;
let V = null, temps = 0, question = null, lueur = null, parti = -1, place = 0, portees = false, lunettes3d = null, coups = 0, attente = 0, reponse = null, toque = 0; const dernier = {};
const PLACES = [[43.5, 19, false], [57, 27, true]], CRANE = [-296.6, 98.4, -128], CLOU = [213.6, 108, -146], BIB = { x: 281, z0: -117, z1: -9, h: 66 };
const son = (nom, force) => PC.bus.dire('son', { nom, force });
const repos = (id) => { if (temps - (dernier[id] == null ? -999 : dernier[id]) < 120) return false; dernier[id] = temps; return true; };
const sur = (p, r, px, py) => { const a = V.projeter(p[0], p[1], p[2]), b = V.projeter(p[0], p[1] + r, p[2]); return !!a && !!b && Math.hypot(a.x - px, a.y - py) < Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)); };

/* ── le point d'interrogation de vapeur : des bouffées rondes le long de son dessin, toujours face à l'œil ── */
const POINTS = [[-2.6, 5.6], [-2.5, 7], [-1.6, 8.2], [-.2, 8.7], [1.3, 8.4], [2.4, 7.4], [2.6, 6], [1.9, 4.8], [.8, 3.9], [.1, 2.9], [0, 1.6], [0, -1.4]];
const batirQuestion = () => { const L = []; for (let i = 0; i + 1 < POINTS.length - 1; i++) for (let k = 0; k < 3; k++) L.push([POINTS[i][0] + (POINTS[i + 1][0] - POINTS[i][0]) * k / 3, POINTS[i][1] + (POINTS[i + 1][1] - POINTS[i][1]) * k / 3, L.length]); L.push([0, -1.4, L.length], [0, -1.4, L.length + 1]);
  const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(1, 1); g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('aQ', new T.InstancedBufferAttribute(new Float32Array(L.flat()), 3));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uP: { value: new T.Vector3() }, uT: { value: 9 } },
    vertexShader: 'attribute vec3 aQ; uniform vec3 uP; uniform float uT; varying vec2 u; varying float a; void main(){ u = position.xy * 2.; float n = aQ.z / 34.; a = smoothstep(n * 1.1, n * 1.1 + .35, uT) * (1. - smoothstep(2.6, 4., uT)); vec4 q = viewMatrix * vec4(uP, 1.); q.xy += aQ.xy * 1.5 + vec2(sin(uT * 2.3 + aQ.z) * .18, uT * .5) + position.xy * (2.3 + .3 * sin(aQ.z * 7.) + uT * .12); gl_Position = projectionMatrix * q; }',
    fragmentShader: 'precision highp float; varying vec2 u; varying float a; void main(){ float r = length(u); float k = (1. - smoothstep(.45, 1., r)) * a * .8; if (k < .004) discard; gl_FragColor = vec4(mix(vec3(.55, .56, .62), vec3(1., .99, .96), 1. - smoothstep(.2, .7, r)), k); }' }));
  m.frustumCulled = false; m.renderOrder = 9; m.visible = false; V.scene.add(m); return m; };
/* ── la lueur verte sous la bibliothèque ── */
const batirLueur = () => { const m = new T.Group(), mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uK: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec2 u; uniform float uK; void main(){ float a = exp(-u.y * 3.5) * smoothstep(0., .1, u.x) * (1. - smoothstep(.9, 1., u.x)) * uK; if (a < .004) discard; gl_FragColor = vec4(mix(vec3(.25, .9, .35), vec3(.85, 1., .7), a), a * .9); }' });
  /* un jour sous le meuble, et deux filets sur ses côtés : il y a quelqu'un derrière */
  const pan = (l, h, y, z, rz) => { const q = new T.Mesh(new T.PlaneGeometry(l, h), mat); q.rotation.set(0, -Math.PI / 2, 0); q.rotateZ(rz); q.position.set(BIB.x - 38.5, y, z); q.frustumCulled = false; m.add(q); };
  pan(BIB.z1 - BIB.z0, 26, 13, (BIB.z0 + BIB.z1) / 2, 0); pan(200, 9, 100, BIB.z1 + 3, Math.PI / 2); pan(200, 9, 100, BIB.z0 - 3, -Math.PI / 2); m.material = mat; m.visible = false; V.scene.add(m); return m; };

/* ── les lunettes ── */
const emporter = () => { const Tr = PC.traces, c = PC.PLAN.cartes && PC.PLAN.cartes.find((q) => q.gag === 'gag:lunettes'); if (!Tr || !c) return;
  if (!portees) { for (const k in Tr.maillages) { const m = Tr.maillages[k], i = m.userData.ids.indexOf(c.id); if (i >= 0) lunettes3d = { m, i, avant: Float32Array.from(m.geometry.attributes.position.array) }; } if (!lunettes3d) return; Tr.retirer(c.id); const f = R.GR.forme(); f.lisse(true); f.groupe({ x: CRANE[0], y: CRANE[1], z: CRANE[2], ry: Math.PI / 2, ech: .78 }, () => PC.decor['lunettes-labo'](f, 0)); V.lot('gags', { ombre: false }).mettre('lunettes', { solide: PC.rendu.solideLisse(f.fin()), m: null }); }
  else { const P = lunettes3d.m.geometry.attributes.position; P.array.set(lunettes3d.avant); P.needsUpdate = true; V.lot('gags').oter('lunettes'); }
  portees = !portees; V.perdreDecor(); son('clic', .7); son('tissu', .5); PC.bus.dire('gag', { id: 'gag:lunettes' }); };

/* ── le doigt : un toucher bref sur un gag passe avant ce que le coin ferait ── */
const toucher = (g) => { const O = PC.ouverture, ici = PC.lieux.courant;
  if (ici === 'bibliotheque') { const r = V.rayon(g.x, g.y), t = (BIB.x - r.o.x) / r.d.x, z = r.o.z + r.d.z * t, y = r.o.y + r.d.y * t; if (t > 0 && z > BIB.z0 && z < BIB.z1 && y > 0 && y < BIB.h) { coups = Math.min(6, coups + 1); attente = 1.1; reponse = null; son('toc', .9); return true; } }
  if (ici === 'paillasse' && O && O.tasseEn && !g.or && !g.v && !g.goutte && sur([O.tasseEn[0], 97, O.tasseEn[1]], 6, g.x, g.y)) { if (question.material.uniforms.uT.value > 4) { question.material.uniforms.uP.value.set(O.tasseEn[0], 105, O.tasseEn[1]); question.material.uniforms.uT.value = 0; son('vapeur', .5); PC.bus.dire('gag', { id: 'gag:tasse' }); } return true; }
  if (!portees && ici !== 'cuisine' && !g.or && !g.v && sur(CLOU, 8, g.x, g.y)) { if (repos('lunettes')) emporter(); return true; }
  if (portees && ici !== 'cuisine' && !g.or && !g.v && sur(CRANE, 9, g.x, g.y)) { emporter(); return true; }
  return false; };
const vus = new WeakSet(), brancher = () => { const C = PC.gestes.coins; for (const k of ['paillasse', 'hotte', 'bibliotheque']) { const q = C[k]; if (!q || vus.has(q)) continue; vus.add(q); const haut = q.haut; q.haut = function (g, bref, annule) { if (bref && !annule && toucher(g)) { if (g.minut) clearTimeout(g.minut); return undefined; } return haut ? haut.apply(this, arguments) : undefined; }; } };

PC.bus.ecouter('lieu', (d) => { if (!d) return; const O = PC.ouverture; if (d.de === 'paillasse') parti = temps; else if (d.vers === 'paillasse' && O && O.tasse && parti >= 0 && temps - parti > 25 && repos('balade')) { place = 1 - place; const [x, z] = PLACES[place]; O.tasse(x, z, true); } });
PC.pas.ajouter((dt) => { if (!V) { if (!R.V || !PC.gestes || !PC.lieux) return; V = R.V; question = batirQuestion(); lueur = batirLueur(); }
  temps += dt; brancher();
  const q = question.material.uniforms.uT; if (q.value < 4.2) { q.value += dt; question.visible = q.value < 4.2; }
  if (attente > 0) { attente -= dt; if (attente <= 0 && coups) { reponse = { n: coups + 1, t: .25 }; coups = 0; } }
  if (reponse) { reponse.t -= dt; if (reponse.t <= 0) { if (reponse.n > 0) { son('toc-sourd', 1); toque = 1; reponse.n--; reponse.t = .34; } else { son('fou-rire', .8); PC.bus.dire('gag', { id: 'gag:biblio' }); reponse = null; } } }
  if (toque > 0 || lueur.visible) { toque = Math.max(0, toque - dt * .7); lueur.material.uniforms.uK.value = toque; lueur.visible = toque > .01; } });
})(typeof window !== 'undefined' ? window : globalThis);

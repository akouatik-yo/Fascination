/* Paillasse & Compagnie · pc-fou-decor.js : le repaire du savant fou, socle et décor (encre de Fracas, en MÈTRES).
 * Charger : three, pc-base, pc-plan, fracas/fc-rendu-encre, pc-verres, puis pc-fou-decor, -machines, -creatures, -melangeur.
 * La composition suit labo-3-repaire.jpg au pixel : toute place se donne en (u, v) de l'image de 1248 × 832 et en profondeur z.
 *   rep = PC.fou.creer({ gl, base: 'chemin/paillasse/', images: {creatures: 'data:…'} })
 *   await rep.pret · rep.taille(l, h, dpr) · rep.pas(dt) · rep.dessiner() · rep.pointeur('bas'|'bouge'|'haut', x, y) · rep.detruire()
 * Chaque partie s'inscrit par PC.fou.partie(nom, (k) => …) ; k = la trousse commune (voir plus bas). Aucun texte à l'écran. */
(function (R) {
'use strict';
const PC = R.PC = R.PC || {};
const F = PC.fou = PC.fou || {};
F.parties = F.parties || [];
F.partie = (nom, fn) => F.parties.push({ nom, fn });

/* ── la projection de l'image de conception : caméra droite, décentrée (horizon au pixel 246) ── */
const PF = 1100, CU = 624, CV = 246, CY = 2.12, CZ = 2.82, IL = 1248, IH = 832;
const W = (u, v, z) => [(u - CU) * (CZ - z) / PF, CY - (v - CV) * (CZ - z) / PF, z];
const L = (px, z) => px * (CZ - z) / PF;
const UV = (x, y, z) => [CU + x * PF / (CZ - z), CV + (CY - y) * PF / (CZ - z)];
const TABLE = { y: .9, x0: -1.265, x1: 1.33, z0: -.75, z1: 0 };
const surTable = (u, v) => { const d = PF * (CY - TABLE.y) / (v - CV), z = CZ - d; return W(u, v, z); }; /* pied posé sur l'établi, au pixel (u, v) */
F.geometrie = { W, L, UV, surTable, TABLE, PF, CU, CV, CY, CZ };

F.creer = function (opts) {
  const T = R.THREE, FC = R.FC, G = FC.geo, gl = opts.gl;
  /* décor immobile (sceneFixe, poses : voiles immobiles) gardé dans une image tant que la vue et la lumière ne changent pas */
  const sceneFixe = new T.Scene(), poses = new T.Scene(), scene = new T.Scene(), effets = new T.Scene(), camera = new T.PerspectiveCamera(40, 1.6, .1, 40), dess = new T.Camera();
  const hasard = PC.hasard(1234), al = (a, b) => a + (b - a) * hasard();
  const E = (c, m, o) => FC.encre(Object.assign({ couleur: c, matiere: m || 'lisse' }, o));
  const M = (g, c, m, p, r, e) => FC.maille(g, typeof c === 'string' ? E(c, m) : c, p, r, e);
  const bloc = (enfants, o) => { const g = new T.Group(); for (const e of enfants) if (e) g.add(e); o = o || {}; const et = FC.etatNeutre(); et.gras = o.gras || 2.1; et.graine = hasard(); FC.encrer(g, { etat: et }); if (k.peinture) k.peinture.peindre(g); if (o.ou) o.ou.add(g); else (o.mobile ? scene : sceneFixe).add(g); return g; };
  const nu = (m) => { m.userData.sansTrait = true; return m; };

  /* ── état commun ── */
  const etat = { t: 0, demesure: .35, noir: 0, secousse: 0, doigt: null, vue: null };
  const zones = [], avance = [], ecoutes = {}, avantDessin = [];
  const k = { T, FC, G, scene, effets, sceneFixe, poses, garde: { sale: true }, camera, E, M, bloc, nu, al, hasard, etat, W, L, UV, surTable, TABLE, PF, CU, CV, base: opts.base || '', images: opts.images || {},
    avance: (fn) => avance.push(fn), avantDessin,
    ecouter: (n, fn) => (ecoutes[n] = ecoutes[n] || []).push(fn),
    dire: (n, d) => { for (const fn of ecoutes[n] || []) fn(d); if (PC.bus) PC.bus.dire(n, d); },
    son: (nom, u, force) => k.dire('son', { nom, x: u / IL, force: force == null ? .6 : force }),
    /* zone touchable : { id, u, v, r } ou { id, u0, v0, u1, v1 }, prio ; bas(p) → true pour garder le doigt ; bouge(p) ; haut(p) */
    zone: (z) => { z.prio = z.prio || 0; zones.push(z); zones.sort((a, b) => b.prio - a.prio); return z; },
    zones, attentes: [],
    image: (nom) => { const p = new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = k.images[nom] || k.base + 'images/' + nom + '.webp'; }); k.attentes.push(p); return p; },
    toile: (l, h, peindre) => { const c = document.createElement('canvas'); c.width = l; c.height = h; if (peindre) peindre(c.getContext('2d'), l, h); const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; return t; },
  };

  /* plaque peinte (toile ou image) : lumière commune `teinte`, découpe franche ou mélange */
  const teinte = { value: new T.Color(1, 1, 1) };
  k.teinteCommune = teinte;
  k.matPeinte = (tex, o) => { o = o || {}; const m = new T.ShaderMaterial({ uniforms: { t: { value: tex }, uL: o.lumineux ? { value: new T.Color(1, 1, 1) } : teinte, uA: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D t;uniform vec3 uL;uniform float uA;varying vec2 u;void main(){vec4 c=texture2D(t,u);${o.melange ? 'if(c.a<.01)discard;gl_FragColor=vec4(c.rgb*uL,c.a*uA);' : 'if(c.a<.5)discard;gl_FragColor=vec4(c.rgb*uL,1.);'}}`, side: T.DoubleSide });
    if (o.melange) { m.transparent = true; m.depthWrite = false; if (o.ajoute) m.blending = T.AdditiveBlending; } return m; };
  k.plan = (tex, l, h, p, o) => { o = o || {}; const q = new T.Mesh(new T.PlaneGeometry(l, h), k.matPeinte(tex, o)); if (p) q.position.set(...p); (o.ou || (o.melange ? effets : scene)).add(q); return q; };
  const rond = k.toile(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  k.halo = (p, taille, couleur, a, ajoute) => { const m = k.matPeinte(rond, { melange: true, ajoute: ajoute !== false, lumineux: true }); m.uniforms.uL.value.set(couleur); m.uniforms.uA.value = a; const q = new T.Mesh(new T.PlaneGeometry(taille, taille), m); q.position.set(...p); q.renderOrder = 5; effets.add(q); return q; };
  const ombreTex = k.toile(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(12,6,14,.75)'); g.addColorStop(.6, 'rgba(12,6,14,.45)'); g.addColorStop(1, 'rgba(12,6,14,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  k.ombre = (x, y, z, rx, rz, mobile) => { const q = k.plan(ombreTex, rx * 2.6, rz * 2.6, [x, y + .003, z], { melange: true, ou: mobile ? effets : poses }); q.rotation.x = -Math.PI / 2; q.renderOrder = -5; return q; };

  /* ── le verre : le nuanceur de pc-verres, qui compte en centimètres ; on lui prête une caméra cent fois plus grande ── */
  const camCm = new T.PerspectiveCamera(), ecran = new T.Vector2(1280, 800), lots = [];
  const Vv = { gl, persp: camCm, camera: { oeil: camCm.position }, U: { uEcran: { value: ecran } } };
  k.camCm = camCm; k.gl = gl;
  const majCm = (cam) => { camCm.position.copy(cam.position).multiplyScalar(100); camCm.quaternion.copy(cam.quaternion); camCm.updateMatrixWorld(true); camCm.projectionMatrix.copy(cam.projectionMatrix); camCm.projectionMatrix.elements[14] *= 100; camCm.fov = 2 * Math.atan(1 / cam.projectionMatrix.elements[5]) * 180 / Math.PI;
    ecran.set(vueI.l * (etat.dpr || 1), vueI.h * (etat.dpr || 1)); PC.verre.regler({ trait: 2.3 * Math.max(.75, FC.U.uPx.value), encre: [.09, .06, .11] }); };
  const verresImmobiles = () => { majCm(camera); for (const l of lots) if (!l.vivant && !l.cache) l.lot.dessiner(Vv, 'tout', 0); };
  const verresVivants = () => { majCm(camera); const loin = etat.vue && etat.vue.f > .9; for (const l of lots) if (l.vivant && !l.cache && !(loin && !l.pres)) l.lot.dessiner(Vv, 'tout', 0); };
  /* pose : { modele, x, y, z (m, pied), h (hauteur en m), liquide } ; vivant : quelque chose bouge derrière, on le repeint à chaque image */
  k.verres = (poses, cotes, vivant) => { const o = { vivant: !!vivant, lot: PC.verre.lot(poses.map((q, i) => Object.assign({}, q, { x: q.x * 100, y: q.y * 100, z: q.z * 100, ech: q.h * 100 / PC.verres[q.modele].h })), cotes || 22) }; lots.push(o); k.garde.sale = true; return o; };
  /* la construction se fait par tranches : on rend la main entre deux, et on annonce où l'on en est */
  const parties = {}; k.parties = parties;
  const batir = async () => {
    const n = F.parties.length + 2, souffle = async (i) => { if (PC.prepare) PC.prepare('repaire', i, n); await new Promise((ok) => setTimeout(ok, 0)); };
    rep.temps = []; let t0 = performance.now(); const note = (nom) => { rep.temps.push([nom, Math.round(performance.now() - t0)]); };
    await souffle(0); t0 = performance.now(); FC.preparerEncre(); note('encre'); await souffle(1); const mur = await k.image('mur-repaire').catch(() => null); t0 = performance.now(); k.peinture = await F.matieres(k, mur, () => souffle(1)); note('matieres'); await souffle(1); t0 = performance.now(); await decor(k, async () => { note('decor'); await souffle(1); t0 = performance.now(); }); note('decor');
    let i = 2; for (const p of F.parties) { await souffle(i++); t0 = performance.now(); parties[p.nom] = p.fn(k); note(p.nom); }
    lumiere(k);
    await Promise.all(k.attentes); await souffle(n); k.garde.sale = true; if (PC.prepare) PC.prepare(null); return rep;
  };

  /* ── écran ── */
  const vueI = { u0: 0, v0: 0, s: 1, l: IL, h: IH }, base = { u0: 0, v0: 0, s: 1 };
  /* la vue de près (au téléphone) : la même image, une fenêtre plus petite */
  const PROCHES = { bocauxG: [96, 165, 330, 320], bocauxD: [958, 215, 1190, 525], tubes: [760, 500, 945, 672], plante: [1040, 430, 1245, 668], etagere: [180, 540, 1100, 815] };
  const PROCHE_DE = { 'obj:oeil-poisson': 'bocauxG', 'obj:poulpe': 'bocauxG', 'obj:meduse': 'bocauxD', 'obj:patate': 'bocauxD', 'obj:cornichon': 'bocauxD', 'obj:cerveau': 'bocauxD', 'obj:tubes': 'tubes', 'obj:plante': 'plante', 'obj:ingredients': 'etagere' };
  const fen = { f: 0, nom: null, r: null };
  const fenetre = () => { const f = PC.doux(fen.f); let { u0, v0, s } = base; if (fen.r && f > 0) { const [a, b, c, d] = fen.r, s2 = Math.min(vueI.l / (c - a), vueI.h / (d - b)), u2 = (a + c) / 2 - vueI.l / s2 / 2, v2 = (b + d) / 2 - vueI.h / s2 / 2; s = base.s * Math.pow(s2 / base.s, f); u0 += (u2 - u0) * f; v0 += (v2 - v0) * f; } vueI.u0 = u0; vueI.v0 = v0; vueI.s = s; };
  avance.push((dt) => { fen.f = Math.max(0, Math.min(1, fen.f + (fen.nom ? dt : -dt) / .35)); });
  function taille(l, h, dpr) {
    dpr = dpr || 1; let s = h / 795; if (l / s < 1180) s = l / 1180;
    base.s = s; vueI.l = l; vueI.h = h; base.u0 = CU - l / s / 2; base.v0 = Math.max(8, 20 - (h / s - 795) * .3); if (h / s > 830) base.v0 = 416 - h / s / 2; fenetre();
    FC.U.uRes.value.set(l * dpr, h * dpr); FC.U.uPx.value = h * dpr / 800; etat.dpr = dpr;
  }
  const vis = () => new T.Vector3();
  function poserCamera() {
    fenetre(); const v = etat.vue, s = vueI.s, n = .1, g = n / PF;
    camera.position.set(0, CY, CZ); camera.quaternion.identity();
    camera.projectionMatrix.makePerspective((vueI.u0 - CU) * g, (vueI.u0 + vueI.l / s - CU) * g, -(vueI.v0 - CV) * g, -(vueI.v0 + vueI.h / s - CV) * g, n, 40);
    if (v && v.f > 0) { /* gros plan : la caméra glisse vers la vue demandée (échiquier) */
      const f = PC.doux(v.f), a = camera.projectionMatrix.clone(), b = new T.PerspectiveCamera(v.champ, vueI.l / vueI.h, n, 40); b.updateProjectionMatrix();
      for (let i = 0; i < 16; i++) camera.projectionMatrix.elements[i] = a.elements[i] * (1 - f) + b.projectionMatrix.elements[i] * f;
      const d = new T.PerspectiveCamera(); d.position.set(...v.pos); d.lookAt(...v.cible); camera.position.lerp(d.position, f); camera.quaternion.slerp(d.quaternion, f);
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld(true);
  }
  let reste = 0;
  function pas(dt) {
    reste += Math.min(dt, .25); const h = 1 / 60; let n = 0;
    while (reste >= h - 1e-9 && n++ < 15) { reste -= h; etat.t += h; for (const fn of avance) fn(h, etat); }
    poserCamera();
    FC.U.uT.value = etat.t; FC.U.uCam.value.copy(camera.position);
  }
  /* ── le décor gardé : couleur et profondeur, recopiées à chaque image ; la secousse et la pénombre se font à la recopie.
   * Deux images : la vue d'ensemble et la vue de près. En s'approchant on agrandit la première (rien n'est repeint),
   * puis la vue de près se peint par quarts, un par image : jamais tout le décor d'un coup. */
  let tAvant = 0;
  const gardees = [{ t: null, cle: '', noir: 0, pas: 0 }, { t: null, cle: '', noir: 0, pas: 0 }]; /* la carte graphique a tout oublié : le décor gardé se repeint (il restait noir) */ if (PC.bus) PC.bus.ecouter('contexte:rendu', () => { k.garde.sale = true; });
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const copie = new T.Mesh(tri, new T.ShaderMaterial({ uniforms: { c: { value: null }, z: { value: null }, d: { value: new T.Vector2() }, e: { value: 1 }, f: { value: 1 } }, depthTest: true, depthFunc: T.AlwaysDepth, depthWrite: true,
    vertexShader: 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D c,z;uniform vec2 d;uniform float e,f;varying vec2 u;void main(){vec2 p=u*e+d;gl_FragColor=vec4(texture2D(c,p).rgb*f,1.);gl_FragDepth=texture2D(z,p).r;}' })), sceneCopie = new T.Scene();
  copie.frustumCulled = false; sceneCopie.add(copie);
  const taillePx = new T.Vector2();
  const peindreFixe = () => { gl.clear(); gl.render(sceneFixe, camera); gl.render(poses, camera); verresImmobiles(); };
  const QUARTS = 4; let parts = null, nParts = 0;
  const decouper = () => { const poids = sceneFixe.children.map((o) => { let n = 0; o.traverse((q) => { const g = q.geometry; if (g && q.visible) n += (g.index ? g.index.count : g.attributes.position.count) / 3; }); return n; }), total = poids.reduce((a, b) => a + b, 0) || 1; let acc = 0; parts = sceneFixe.children.map((o, i) => { const p = Math.min(QUARTS - 1, (acc / total * QUARTS) | 0); acc += poids[i]; return p; }); nParts = sceneFixe.children.length; };
  const peindreQuart = (g) => { if (!parts || nParts !== sceneFixe.children.length) decouper(); const vus = sceneFixe.children.map((o) => o.visible); sceneFixe.children.forEach((o, i) => { o.visible = vus[i] && parts[i] === g.pas; }); if (!g.pas) gl.clear(); gl.render(sceneFixe, camera); sceneFixe.children.forEach((o, i) => { o.visible = vus[i]; }); if (++g.pas >= QUARTS) { gl.render(poses, camera); verresImmobiles(); } };
  const preparerCible = (g) => { if (g.t && g.t.width === taillePx.x && g.t.height === taillePx.y) return; if (g.t) { g.t.depthTexture.dispose(); g.t.dispose(); } g.t = new T.WebGLRenderTarget(taillePx.x, taillePx.y, { samples: 4, depthTexture: new T.DepthTexture(taillePx.x, taillePx.y), minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); g.cle = ''; g.pas = 0; };
  function dessiner() {
    if (!FC.U.uTrame.value) return;
    const ac = gl.autoClear; gl.autoClear = false; gl.setClearColor(0x0d0a12, 1);
    const N = PC.nappe, dtN = Math.min(.1, etat.t - tAvant); tAvant = etat.t; if (N && N.pret && dtN > 0) { majCm(camera); N.avancer(dtN); }
    const vf = etat.vue ? etat.vue.f : 0, transit = vf > 0 && vf < 1;
    const sx = etat.secousse > .001 ? Math.sin(etat.t * 47) * .004 * etat.secousse : 0, sy = etat.secousse > .001 ? Math.sin(etat.t * 61) * .006 * etat.secousse : 0;
    const [A, B] = gardees;
    if (k.garde.sale) { A.cle = B.cle = ''; A.pas = B.pas = 0; k.garde.sale = false; }
    let montre = null, ech = 1, ox = 0, oy = 0;
    if (!transit && !k.sansGarde) {
      gl.getDrawingBufferSize(taillePx);
      const cleBase = [base.u0, base.v0, base.s, 0].join(), cle = [vueI.u0, vueI.v0, vueI.s, vf].join();
      const g = cle === cleBase ? A : B; preparerCible(g);
      const agrandie = () => { montre = A; ech = base.s / vueI.s; ox = (vueI.u0 - base.u0) * base.s / vueI.l; oy = 1 - ech - (vueI.v0 - base.v0) * base.s / vueI.h; };
      if (g.cle === cle) montre = g;
      else if (g === B && !vf && A.cle === cleBase) { /* de près : on agrandit l'ensemble, puis on peint par quarts une fois arrivé */
        if (fen.f >= 1) { if (B.peint !== cle) { B.peint = cle; B.pas = 0; } B.cle = ''; gl.setRenderTarget(B.t); peindreQuart(B); if (B.pas >= QUARTS) { B.cle = cle; B.noir = etat.noir; B.pas = 0; B.peint = ''; rep.repeints++; montre = B; } else agrandie(); } else agrandie();
      } else { gl.setRenderTarget(g.t); peindreFixe(); g.cle = cle; g.noir = etat.noir; rep.repeints++; montre = g; }
    }
    if (!montre) { gl.setRenderTarget(null); peindreFixe(); }
    else { const U = copie.material.uniforms; U.c.value = montre.t.texture; U.z.value = montre.t.depthTexture; U.e.value = ech; U.d.value.set(ox + sx, oy + sy); U.f.value = (1 - etat.noir * .6) / (1 - montre.noir * .6); gl.setRenderTarget(null); gl.clear(); gl.render(sceneCopie, camera); }
    camera.projectionMatrix.elements[8] += sx * 2; camera.projectionMatrix.elements[9] += sy * 2;
    for (const fn of avantDessin) fn(gl, camera);
    gl.render(scene, camera); verresVivants();
    if (N && N.pret) { majCm(camera); N.dessiner(); }
    gl.render(effets, camera); gl.autoClear = ac;
    camera.projectionMatrix.elements[8] -= sx * 2; camera.projectionMatrix.elements[9] -= sy * 2;
  }
  /* ── le doigt, en pixels de l'image de conception ── */
  let tenue = null, dernier = null;
  function point(x, y) {
    const p = { x, y, u: vueI.u0 + x / vueI.s, v: vueI.v0 + y / vueI.s };
    p.rayon = () => { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(x / vueI.l * 2 - 1, 1 - y / vueI.h * 2), camera); return r.ray; };
    p.monde = (z) => { const r = p.rayon(), t = (z - r.origin.z) / r.direction.z; return r.at(t, vis()); };
    p.sol = (yy) => { const r = p.rayon(), t = (yy - r.origin.y) / r.direction.y; return r.at(t, vis()); };
    return p;
  }
  function touche(p) {
    const mini = 22 / vueI.s;
    for (const z of zones) {
      if (z.actif === false || (etat.vue && etat.vue.actif && !z.gros)) continue;
      if (z.gros && !(etat.vue && etat.vue.actif)) continue;
      if (z.test) { if (z.test(p)) return z; continue; }
      if (z.r != null) { if (Math.hypot(p.u - z.u, p.v - z.v) <= Math.max(z.r, mini)) return z; }
      else { const ex = Math.max(0, mini * 2 - (z.u1 - z.u0)) / 2, ey = Math.max(0, mini * 2 - (z.v1 - z.v0)) / 2; if (p.u >= z.u0 - ex && p.u <= z.u1 + ex && p.v >= z.v0 - ey && p.v <= z.v1 + ey) return z; }
    }
    return null;
  }
  function pointeur(type, x, y) {
    const p = point(x, y);
    if (type === 'bas') { etat.doigt = p; const z = touche(p); p.t0 = etat.t; dernier = p;
      /* sur un petit écran, le premier toucher rapproche ; un toucher à côté fait reculer */
      const ou = z && PROCHE_DE[z.id];
      if (!(etat.vue && etat.vue.actif)) { if (ou && base.s < .62 && fen.nom !== ou) { fen.nom = ou; fen.r = PROCHES[ou]; tenue = null; etat.doigt = null; return 'proche:' + ou; } if (fen.nom && (!z || (ou !== fen.nom && !(fen.nom === 'etagere' && /melang|ingred/.test(z.id))))) { fen.nom = null; if (!z || ou) { tenue = null; etat.doigt = null; return 'recule'; } } }
      if (z) { tenue = z; z.d0 = p; if (z.bas) z.bas(p); k.dire('vu', { id: z.id }); } return z ? z.id : null; }
    if (type === 'bouge') { etat.doigt = p; if (tenue && tenue.bouge) tenue.bouge(p, tenue.d0, dernier); else if (!tenue && etat.glisse) etat.glisse(p); dernier = p; return tenue ? tenue.id : null; }
    const z = tenue; tenue = null; etat.doigt = null; if (z && z.haut) z.haut(p, z.d0, Math.hypot(p.x - z.d0.x, p.y - z.d0.y) < 12); return z ? z.id : null;
  }
  const rep = { scene, sceneFixe, poses, effets, camera, etat, k, parties, taille, pas, dessiner, pointeur, vueI, repeints: 0,
    versEcran: (u, v) => [(u - vueI.u0) * vueI.s, (v - vueI.v0) * vueI.s], fen, base, lots,
    pret: null,
    detruire: () => { for (const g of gardees) if (g.t) g.t.dispose(); for (const s of [sceneFixe, poses, scene, effets]) s.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); } };
  taille(1280, 800, 1); poserCamera();
  rep.pret = batir();
  return rep;
};

/* les formes de verre du repaire (profil [rayon, hauteur], de bas en haut) */
const profils = () => { if (PC.verres['fou-ronde']) return; const A = PC.verre.arrondi, ronde = (col, h) => { const p = [[0, 0], [2.6, 0]]; for (let i = 0; i <= 18; i++) { const a = -1.05 + 2.3 * i / 18; p.push([Math.cos(a) * 5, 4.35 + Math.sin(a) * 5]); } p.push([col, 9.6], [col, h - .5], [col + .35, h]); return p; };
  const d = (nom, profil, forme, lisere) => { PC.verres[nom] = { id: nom, profil, forme: forme || 'ballon', lisere: lisere || .35, bec: 0, h: profil[profil.length - 1][1], r: Math.max(...profil.map((q) => q[0])), capacite_mL: 100 }; };
  d('fou-ronde', ronde(1.5, 14.5), 'ballon', .45);
  d('fou-col', ronde(1.3, 17), 'ballon', .4);
  d('fou-pot', A([[0, 0], [4, 0], [4, 9], [3.2, 10.2], [3.3, 11.4]], [0, .9, 1.2, .5, 0]), 'bocal', .4);
  d('fou-erlen', A([[0, 0], [4.6, 0], [1.4, 8.4], [1.4, 11.6], [1.7, 12]], [0, 1, 1.6, 0, 0]), 'erlenmeyer', .34);
  d('fou-bocal', A([[0, 0], [4.6, 0], [4.6, 10], [3.9, 11.4], [4, 12]], [0, 1.1, 1.3, .5, 0]), 'bocal', .42);
  d('fou-tube', [[0, 0], [.55, .08], [.9, .45], [1, 1.1], [1, 9.4], [1.15, 9.8]], 'tube', .2);
};

/* les fioles : verre clair, liquides qui luisent, bulles et mousse */
F.partie('fioles', (k) => {
  profils();
  const { G, M, E, W, L, al, TABLE } = k, poses = [], bouchons = [], fioles = [];
  const fiole = (o) => { const { modele, u, v, h, c, n, z, pied, mousse, bouchon } = o; let p; if (z == null) p = k.surTable(u, v); else p = [W(u, v, z)[0], pied, z]; const hm = L(h, p[2]), P = PC.verres[modele], r = P.r * hm / P.h, rc = P.profil[P.profil.length - 1][0] * hm / P.h;
    poses.push({ modele, x: p[0], y: p[1], z: p[2], h: hm, liquide: { t: c, n } }); k.ombre(p[0], p[1], p[2], r * 1.1, r * .8);
    const clair = [Math.min(1, c[0] * .7 + .25), Math.min(1, c[1] * .7 + .25), Math.min(1, c[2] * .7 + .25)], hex = '#' + new k.T.Color().setRGB(...clair, k.T.SRGBColorSpace).getHexString();
    if (bouchon) bouchons.push(M(G.cylindre(rc * .85, rc * 1.3, 14, .006, rc * 1.05), '#b9854e', 'bois', [p[0], p[1] + hm + rc * .4, p[2]]));
    const lueur = k.halo([p[0], p[1] + hm * .28, p[2] + r * .2], r * 4.4, hex, .3);
    const f = { u, p, h: hm, r, rc, n, hex, mousse, secoue: 0, lueur, bulle: al(0, 1), pouf: al(0, 1), phase: al(0, 6) }; fioles.push(f);
    const uv = k.UV(p[0], p[1] + hm * .45, p[2]);
    k.zone({ id: 'gag:fiole' + fioles.length, u: uv[0], v: uv[1], r: Math.max(26, h * .34), prio: -1, bas: () => { f.secoue = 1.6; k.son('glouglou', u, .5); } });
    return f; };
  const vert = [.45, .98, .12], vert2 = [.2, .92, .25], violet = [.72, .25, .93], rose = [.95, .28, .68], ambre = [.96, .62, .2], rouge = [.92, .42, .34];
  /* sur l'établi */
  fiole({ modele: 'fou-ronde', u: 226, v: 690, h: 146, c: vert, n: .5, mousse: true });
  fiole({ modele: 'fou-pot', u: 309, v: 672, h: 108, c: violet, n: .7, mousse: true });
  fiole({ modele: 'fou-erlen', u: 372, v: 664, h: 80, c: rouge, n: .36 });
  fiole({ modele: 'fou-pot', u: 942, v: 656, h: 98, c: [.93, .84, .62], n: .42, bouchon: true });
  fiole({ modele: 'fou-col', u: 984, v: 674, h: 138, c: vert2, n: .36, bouchon: true });
  fiole({ modele: 'fou-ronde', u: 1043, v: 697, h: 122, c: violet, n: .46, bouchon: true });
  bouchons.push(M(G.tube([[...k.surTable(1043, 697)].map((x, i) => x + [ .1, .2, 0][i]), [...k.surTable(1043, 697)].map((x, i) => x + [.16, .26, 0][i]), [...k.surTable(1043, 697)].map((x, i) => x + [.19, .265, 0][i])], .011, 8, 8), '#cfe6ee', 'lisse', null));
  /* sur les étagères */
  const et = k.etageres, pose = (e, modele, u, h, c, n, b) => { const z = e.z + .0, x = W(u, 0, z)[0]; return fiole({ modele, u, v: 0, h, c, n, z, pied: e.yA(x), bouchon: b }); };
  pose(et.gb, 'fou-erlen', 122, 94, violet, .4); pose(et.gb, 'fou-col', 178, 108, vert, .42); pose(et.gb, 'fou-erlen', 226, 82, violet, .36);
  pose(et.gb, 'fou-pot', 265, 42, ambre, .7, true);
  pose(et.db, 'fou-erlen', 988, 62, vert2, .5, true); pose(et.gh, 'fou-pot', 284, 40, ambre, .6, true);
  k.verres(poses.slice(0, 3), 22, true).pres = true; k.verres(poses.slice(3), 20);
  k.bloc(bouchons, { gras: 1.6 });
  k.avance((dt, e) => {
    for (const f of fioles) {
      f.secoue = Math.max(0, f.secoue - dt); f.bulle -= dt * (1 + f.secoue * 8) * (1 + e.demesure * 2);
      f.lueur.material.uniforms.uA.value = (.22 + .08 * Math.sin(e.t * 1.6 + f.phase) + f.secoue * .12) * (1 + e.noir * .8);
      if (f.bulle < 0) { f.bulle = f.mousse ? al(.14, .4) : al(.5, 1.6); const a = al(-.6, .6); k.bulle({ x: f.p[0] + a * f.r, y: f.p[1] + f.h * .06, z: f.p[2] + f.r * .75, vy: al(.05, .1), r: al(.004, .009), vie: f.h * f.n * .8 / .09, couleur: f.hex }); }
      if (f.mousse || f.secoue > 0) { f.pouf -= dt * (1 + f.secoue * 4); if (f.pouf < 0) { f.pouf = al(.16, .34); k.grain({ genre: 'mousse', x: f.p[0] + al(-.9, .9) * f.rc, y: f.p[1] + f.h + .005, z: f.p[2] + .01, vx: al(-.04, .04), vy: al(.02, .1 + e.demesure * .2), gy: .02, r: al(.01, .024) * (1 + e.demesure * .5), gonfle: .5, vie: al(.8, 1.7), couleur: f.hex });
        if (k.hasard() < .25) k.grain({ genre: 'volute', x: f.p[0], y: f.p[1] + f.h + .03, z: f.p[2], vx: al(-.05, .05), vy: al(.08, .16), r: al(.018, .03), gonfle: 1.4, vie: al(1.2, 2), couleur: f.hex, a: .7 }); } }
    }
  });
  return { fioles };
});

/* ═════════════════════════════ la lumière ═════════════════════════════ */
function lumiere(k) {
  const U = k.FC.U, etat = k.etat, T = k.T;
  U.uSol.value.set(-.35, .72, .6).normalize();
  const sol = [.84, .73, .52], ciel = [.46, .46, .42], bas = [.26, .23, .19];
  const lampes = k.lampes = [
    { p: new T.Vector3(...k.W(626, 215, -.35)), c: [.46, .30, .08], f: 2.0 },  /* l'ampoule */
    { p: new T.Vector3(...k.W(505, 315, -.8)), c: [.08, .20, .36], f: 1.0 },   /* la bobine */
    { p: new T.Vector3(...k.W(250, 620, .05)), c: [.08, .30, .03], f: .7 },    /* les fioles vertes */
    { p: new T.Vector3(...k.W(1045, 630, .1)), c: [.24, .06, .36], f: .7 },    /* les violettes */
  ];
  k.avance(() => {
    const n = 1 - etat.noir * .72;
    U.uSolC.value.setRGB(sol[0] * n, sol[1] * n, sol[2] * n); U.uCiel.value.setRGB(ciel[0] * n, ciel[1] * n, ciel[2] * n); U.uSolA.value.setRGB(bas[0] * n, bas[1] * n, bas[2] * n);
    lampes.forEach((l, i) => { const m = i === 0 ? 1 - etat.noir * .8 : 1; U.uLp.value[i].set(l.p.x, l.p.y, l.p.z, l.f); U.uLc.value[i].setRGB(l.c[0] * m, l.c[1] * m, l.c[2] * m); });
    k.teinteCommune.value.setRGB(n, n * .98, n * .98);
  });
}

/* ═════════════════════════════ le décor ═════════════════════════════ */
async function decor(k, respirer) {
  const { T, G, M, E, W, L, al, bloc, nu, TABLE, FC } = k;
  const PIERRES = ['#86806a', '#948b72', '#76725f', '#9a9078', '#807862', '#6e6b5c'];
  const pierre = () => PIERRES[(k.hasard() * PIERRES.length) | 0];
  const pave = (l, h, p, c, x, y, z, rz, ry) => M(G.boite(l, h, p, Math.min(.025, h * .2)), c, 'pierre', [x, y, z], [al(-.015, .015), (ry || 0) + al(-.02, .02), (rz || 0) + al(-.012, .012)]);
  /* ── mur du fond : assises inégales, joints d'encre ── */
  const Z = -1.45, fond = [nu(M(G.boite(7.6, 3.6, .05, .001), '#262218', 'lisse', [0, 1.6, Z - .09]))];
  for (let y = 0, r = 0; y < 3.15; r++) { const h = al(.15, .2); for (let x = -3.6 + (r % 2) * .15; x < 3.6;) { const l = al(.24, .46); fond.push(pave(l - .014, h - .014, .1, pierre(), x + l / 2, y + h / 2, Z - .05 + al(-.012, .012))); x += l; } y += h; }
  bloc(fond, { gras: 1.7 }); await respirer();
  /* ── la voûte : claveaux à l'avant, intrados qui file vers le fond ── */
  const ZV = -.72, CYV = 1.755, AV = 1.74, BV = 1.09, AF = 2.17, BF = 1.17;
  const ell = (a, A, B) => [Math.cos(a) * A, CYV + Math.sin(a) * B];
  const pierreCourbe = (a0, a1, A0, B0, A1, B1, z, prof, c) => { const pts = []; for (let i = 0; i <= 3; i++) pts.push(ell(a0 + (a1 - a0) * i / 3, A0, B0)); for (let i = 3; i >= 0; i--) pts.push(ell(a0 + (a1 - a0) * i / 3, A1, B1)); return M(G.plaque(pts, prof, .022, 4), c, 'pierre', [0, 0, z]); };
  const voute = [];
  for (const [e0, ep, n, z] of [[0, .27, 17, 0], [.28, .30, 21, -.02], [.59, .36, 23, -.04], [.96, .5, 25, -.06]]) for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI + .007, a1 = (i + 1) / n * Math.PI - .007; voute.push(pierreCourbe(a0, a1, AV + e0, BV + e0, AV + e0 + ep - .014, BV + e0 + ep - .014, ZV + z + al(-.012, .012), .16, pierre())); }
  /* piédroits : de part et d'autre, sous la naissance de l'arc */
  for (const s of [-1, 1]) for (let y = 0, r = 0; y < CYV; r++) { const h = Math.min(al(.17, .22), CYV - y); for (let x = AV, i = 0; x < 3.6; i++) { const l = i === 0 ? (r % 2 ? .27 : .4) : al(.3, .46); voute.push(pave(l - .014, h - .014, .16, pierre(), s * (x + l / 2), y + h / 2, ZV + al(-.012, .012))); x += l; } y += h; }
  bloc(voute, { gras: 2.3 }); await respirer();
  /* intrados : trois rangs de dalles inclinées entre l'arc avant et le mur */
  const dalle = (p, c) => { const g = new T.BufferGeometry(), I = [0, 1, 2, 0, 2, 3], pos = [], nor = [], h = [], uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], a = new T.Vector3(...p[0]), n = new T.Vector3(...p[1]).sub(a).cross(new T.Vector3(...p[3]).sub(a)).normalize();
    const mid = new T.Vector3(); p.forEach((q) => mid.add(new T.Vector3(...q))); mid.multiplyScalar(.25); const retourne = n.dot(new T.Vector3(-mid.x, CYV - mid.y, 0)) < 0; if (retourne) n.negate();
    for (const i of (retourne ? [0, 2, 1, 0, 3, 2] : I)) { pos.push(...p[i]); nor.push(n.x, n.y, n.z); h.push(uvs[i][0] * .3, uvs[i][1] * .25); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aH', new T.Float32BufferAttribute(h, 2)); return nu(M(g, E(c, 'pierre', { deuxFaces: true }))); };
  const intrados = [], joints = [];
  const nb = 19, nz = 3;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nb; i++) {
    const dec = j % 2 ? .5 : 0, a0 = Math.max(-.22, (i - dec) / nb * Math.PI) , a1 = Math.min(Math.PI + .22, (i + 1 - dec) / nb * Math.PI + (i === nb - 1 ? .2 : 0));
    const f0 = j / nz, f1 = (j + 1) / nz, P = (a, f, g) => { const A = AV + (AF - AV) * f + g, B = BV + (BF - BV) * f + g, q = ell(a, A, B); return [q[0], q[1], ZV - .06 + (Z - ZV + .06) * f]; };
    intrados.push(dalle([P(a0 + .008, f0 + .015, 0), P(a1 - .008, f0 + .015, 0), P(a1 - .008, f1 - .015, 0), P(a0 + .008, f1 - .015, 0)], pierre()));
    joints.push(dalle([P(a0, f0, .02), P(a1, f0, .02), P(a1, f1, .02), P(a0, f1, .02)], '#242018'));
  }
  bloc(joints.concat(intrados)); await respirer();
  /* parois de l'intrados sous la naissance */
  const parois = [];
  for (const s of [-1, 1]) for (let y = 0; y < CYV - .02; y += .2) for (let j = 0; j < 3; j++) { const f0 = j / 3 + .012, f1 = (j + 1) / 3 - .012, x = (f) => s * (AV + (AF - AV) * f), z = (f) => ZV - .06 + (Z - ZV + .06) * f, h = Math.min(.19, CYV - y); parois.push(dalle([[x(f0), y, z(f0)], [x(f1), y, z(f1)], [x(f1), y + h - .012, z(f1)], [x(f0), y + h - .012, z(f0)]], pierre())); }
  bloc(parois);
  /* ── sol ── */
  const sol = [];
  for (let z = -1.4; z < 1.4; z += .36) for (let x = -3.4 + al(0, .2); x < 3.4;) { const l = al(.34, .6); sol.push(M(G.boite(l - .016, .08, .344, .018), k.hasard() > .5 ? '#5a5444' : '#645c4a', 'pierre', [x + l / 2, -.045, z])); x += l; }
  bloc(sol, { gras: 1.6 }); await respirer();

  /* la pénombre des bords : la lumière vient de l'ampoule */
  const vig = k.toile(512, 342, (c, l, h) => { c.translate(l / 2, h * .38); c.scale(1, .78); const g = c.createRadialGradient(0, 0, 80, 0, 0, 330); g.addColorStop(0, 'rgba(10,6,16,0)'); g.addColorStop(.45, 'rgba(10,6,16,.10)'); g.addColorStop(.75, 'rgba(10,6,16,.42)'); g.addColorStop(1, 'rgba(10,6,16,.72)'); c.fillStyle = g; c.fillRect(-l, -h, l * 2, h * 2); });
  const voile = k.plan(vig, L(1900, .45), L(1270, .45), W(624, 416, .45), { melange: true, ou: k.poses }); voile.renderOrder = -3; voile.material.depthTest = false;

  /* ── l'établi ── */
  const bois = '#80603a', boisF = '#5e4428', larg = TABLE.x1 - TABLE.x0, mx = (TABLE.x0 + TABLE.x1) / 2;
  const etabli = [];
  for (let i = 0; i < 4; i++) { const p = .75 / 4; etabli.push(M(G.boite(larg + al(-.03, .03), .075, p - .006, .012), i % 2 ? '#8a6a40' : bois, 'bois', [mx + al(-.015, .015), TABLE.y - .038, -.75 + p * (i + .5)])); }
  etabli.push(M(G.boite(larg - .22, .12, .05, .012), boisF, 'bois', [mx, TABLE.y - .14, -.07]));
  for (const x of [TABLE.x0 + .17, TABLE.x1 - .17]) for (const z of [-.1, -.64]) etabli.push(M(G.boite(.12, TABLE.y - .06, .11, .016), boisF, 'bois', [x, (TABLE.y - .06) / 2, z]));
  etabli.push(M(G.boite(larg - .34, .08, .07, .01), boisF, 'bois', [mx, .22, -.1]));
  for (const [u, v] of [[175, 741], [1105, 741], [210, 741], [1070, 741]]) etabli.push(M(G.rivet(.016), '#3d3440', 'metal', W(u, v, .003), [Math.PI / 2, 0, 0]));
  bloc(etabli, { gras: 2.5 });
  k.ombre(mx, 0, -.35, .62, .3).scale.x = 2.2;

  /* ── tuyaux de cuivre (peints sur la cible, ici en volume) ── */
  const CU_ = '#8a4a30', CUm = E(CU_, 'metal', { metal: .6, brillance: .6 }), tuyaux = [];
  k.tuyau = (pts, r, z, ou) => { const q = pts.map(([u, v]) => W(u, v, z == null ? -1.3 : z)), liste = ou || tuyaux, rr = L(r, q[0][2]);
    for (let i = 0; i + 1 < q.length; i++) { const a = new T.Vector3(...q[i]), b = new T.Vector3(...q[i + 1]), d = b.clone().sub(a), ln = d.length(); const m = FC.maille(G.cylindre(rr, ln, 14, .002), CUm, a.clone().add(b).multiplyScalar(.5).toArray()); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); liste.push(m);
      for (const f of [.06, .94]) { if (ln < rr * 5) continue; const c = M(G.cylindre(rr * 1.32, rr * .9, 14, .005), '#8f4f33', 'metal', a.clone().addScaledVector(d, f).toArray()); c.quaternion.copy(m.quaternion); liste.push(c); } }
    for (let i = 1; i + 1 < q.length; i++) liste.push(M(G.boule(rr * 1.35, rr * 1.35, rr * 1.35, 12), '#9c5636', 'metal', q[i])); };
  k.tuyau([[352, -20], [470, 205]], 17, -1.0);
  k.tuyau([[296, 278], [412, 278], [412, 505]], 9);
  k.tuyau([[412, 215], [412, 278]], 9);
  k.tuyau([[196, 392], [258, 392], [258, 330], [300, 278]], 7, -1.36);
  k.tuyau([[330, 305], [376, 305], [376, 470]], 7);
  k.tuyau([[766, -20], [766, 120], [820, 215]], 13, -1.15);
  k.tuyau([[700, 340], [700, 217], [940, 217], [940, 420], [896, 420]], 11);
  k.tuyau([[825, 217], [825, 262]], 12); k.tuyau([[825, 425], [825, 640]], 12);
  k.tuyau([[560, 312], [664, 312], [664, 372]], 9, -1.2);
  k.tuyau([[940, 330], [975, 330], [975, 225]], 6);
  k.tuyau([[738, 390], [738, 470], [790, 500]], 6, -1.25);
  k.tuyau([[40, 575], [134, 575], [134, 650], [92, 672]], 13, -.58);
  k.tuyau([[1210, 622], [1122, 622], [1122, 720]], 13, -.58);
  k.tuyau([[362, 150], [362, 232], [296, 278]], 6, -1.3);
  for (const [u, v] of [[412, 388], [825, 560], [940, 296], [412, 462]]) tuyaux.push(M(G.cylindre(L(19, -1.3), L(16, -1.3), 16, .006), '#6f6a70', 'metal', W(u, v, -1.3)));
  bloc(tuyaux, { gras: 1.9 }); await respirer();
  /* boîte à fusibles et petit manomètre */
  const boitier = [M(G.boite(L(74, -1.3), L(92, -1.3), .09, .015), '#77503c', 'metal', W(925, 494, -1.32)), M(G.cylindre(L(20, -1.3), .03, 20, .004), '#efe2bd', 'lisse', W(925, 480, -1.26), [Math.PI / 2, 0, 0]), M(G.boite(.008, L(20, -1.3), .008, .001), '#221a22', 'lisse', W(929, 476, -1.235), [0, 0, -.6])];
  for (const [u, v] of [[897, 525], [953, 525], [897, 458], [953, 458]]) boitier.push(M(G.rivet(.012), '#d9a441', 'metal', W(u, v, -1.27), [Math.PI / 2, 0, 0]));
  bloc(boitier);

  /* ── étagères de travers ── */
  const etageres = [];
  k.etagere = (u0, u1, v, z, penche) => { const [x0, y] = W(u0, v, z), [x1] = W(u1, v, z); etageres.push(M(G.boite(x1 - x0, .05, .24, .01), '#6e502e', 'bois', [(x0 + x1) / 2, y - .025, z - .06], [0, 0, penche]));
    for (const f of [.13, .87]) { const x = x0 + (x1 - x0) * f, yy = y - .05 + Math.sin(penche) * (x - (x0 + x1) / 2); etageres.push(M(G.plaque([[0, 0], [0, -.17], [.035, -.17], [.035, -.035]], .05, .008), '#4a3620', 'bois', [x, yy, z - .14], [0, -Math.PI / 2, 0])); } return { y, x0, x1, z, penche, yA: (x) => y + Math.sin(penche) * (x - (x0 + x1) / 2) }; };
  k.etageres = { gh: k.etagere(128, 298, 300, -1.08, .015), gb: k.etagere(84, 286, 457, -1.0, -.022), dh: k.etagere(974, 1158, 364, -1.0, .03), db: k.etagere(984, 1166, 510, -.98, -.018) };
  bloc(etageres); await respirer();

  /* ── papiers punaisés : gribouillis et croquis, sans un mot ── */
  const feuille = (graine, dessin) => k.toile(128, 160, (c, l, h) => { const a = PC.hasard(graine);
    c.beginPath(); c.moveTo(6 + a() * 6, 5); c.lineTo(l - 5, 8 + a() * 5); c.lineTo(l - 8 - a() * 6, h - 14); for (let x = l - 14; x > 8; x -= 14) c.lineTo(x, h - 6 - a() * 12); c.lineTo(5, h - 9); c.closePath(); c.fillStyle = ['#d9c999', '#cfbd8d', '#e1d3a6'][graine % 3]; c.fill(); c.strokeStyle = '#1b1420'; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke();
    c.lineWidth = 3; c.lineCap = 'round'; const trait = (y, x0, x1) => { c.beginPath(); c.moveTo(x0, y); for (let x = x0; x < x1; x += 6) c.lineTo(x, y + (a() - .5) * 5); c.stroke(); };
    if (dessin === 1) { c.beginPath(); c.arc(50, 60, 26, 0, 7); c.moveTo(50, 34); c.lineTo(50, 12); c.moveTo(72, 76); c.lineTo(108, 104); c.stroke(); c.strokeRect(72, 24, 36, 28); for (let y = 112; y < 140; y += 12) trait(y, 18, 100); }
    else if (dessin === 2) { c.beginPath(); c.moveTo(42, 22); c.lineTo(42, 56); c.lineTo(20, 104); c.quadraticCurveTo(64, 128, 100, 102); c.lineTo(78, 56); c.lineTo(78, 22); c.stroke(); c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(56 + i * 9 + 5, 84 - (i % 2) * 16); c.arc(56 + i * 9, 84 - (i % 2) * 16, 5, 0, 7); } c.stroke(); trait(136, 16, 90); }
    else for (let y = 24; y < h - 26; y += 13) trait(y, 14 + a() * 8, l - 16 - a() * 34);
    c.fillStyle = '#9c2b2b'; c.beginPath(); c.arc(l / 2, 13, 6, 0, 7); c.fill(); c.stroke(); });
  const papiers = [];
  const papier = (u, v, l, h, incline, z, dessin) => { const q = k.plan(feuille(papiers.length + 3, dessin || 0), L(l, z), L(h, z), W(u, v, z), { ou: k.scene }); if (Math.abs(u - 624) > 300) q.material.uniforms.uL = { value: new T.Color(.74, .72, .78) }; q.rotation.z = incline; const p = { q, a: 0, v: 0, i: incline, u, w: v }; papiers.push(p); return p; };
  const zf = -.625;
  papier(136, 282, 40, 58, -.09, zf, 2); papier(140, 420, 44, 56, -.14, zf); papier(128, 510, 40, 58, .05, zf, 2);
  papier(1110, 190, 40, 58, -.12, zf); papier(1092, 566, 40, 56, .11, -1.36, 2); papier(350, 535, 40, 52, -.07, -1.36, 1); papier(178, 540, 52, 70, .09, -1.36);
  k.avance((dt) => { for (const p of papiers) { if (!p.v && !p.a) continue; p.v += (-p.a * 90 - p.v * 5) * dt; p.a += p.v * dt; if (Math.abs(p.a) < .002 && Math.abs(p.v) < .02) p.a = p.v = 0; p.q.rotation.z = p.i + p.a; p.q.rotation.x = Math.abs(p.a) * .8; } });
  for (const p of papiers) k.zone({ id: 'gag:papier', u: p.u, v: p.w, r: 30, prio: -2, bas: () => { p.v += 6; k.son('papier', p.u, .4); } });
  /* papiers et taches sur l'établi */
  for (const [u, v, a] of [[335, 692, .3], [885, 682, -.25], [902, 670, .12]]) { const q = k.plan(feuille(u, 0), .15, .2, k.surTable(u, v), { ou: k.sceneFixe }); q.position.y += .004 + a * .002; q.rotation.set(-Math.PI / 2, 0, a * 2); }
  const tache = (couleur, graine) => k.toile(128, 128, (c) => { const a = PC.hasard(graine); c.fillStyle = couleur; c.beginPath(); for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.283, r = 26 + a() * 24; c[i ? 'lineTo' : 'moveTo'](64 + Math.cos(t) * r, 64 + Math.sin(t) * r); } c.fill(); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(10 + a() * 108, 10 + a() * 108, 2 + a() * 6, 0, 7); c.fill(); } });
  for (const [u, v, c, r] of [[282, 699, 'rgba(120,220,40,.9)', .09], [560, 690, 'rgba(80,35,20,.45)', .14], [720, 668, 'rgba(60,25,15,.4)', .1], [982, 700, 'rgba(150,60,190,.6)', .07]]) { const q = k.plan(tache(c, u), r * 2, r * 1.4, k.surTable(u, v), { melange: true, ou: k.poses }); q.position.y += .002; q.rotation.x = -Math.PI / 2; q.renderOrder = -4; }

  /* ── toiles d'araignée ── */
  const toileAr = (g) => k.toile(256, 256, (c) => { const a = PC.hasard(g); c.strokeStyle = 'rgba(232,230,240,.62)'; c.lineWidth = 2; const rayons = []; for (let i = 0; i < 7; i++) { const t = i / 6 * Math.PI / 2; rayons.push([Math.cos(t), Math.sin(t), 190 + a() * 66]); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(t) * 250, Math.sin(t) * 250); c.stroke(); }
    for (let r = 34; r < 215; r += 24 + a() * 10) { c.beginPath(); rayons.forEach(([x, y], i) => { const p = [x * r, y * r]; if (!i) c.moveTo(...p); else { const q = rayons[i - 1]; c.quadraticCurveTo((q[0] + x) * r * .41, (q[1] + y) * r * .41, ...p); } }); c.stroke(); } });
  for (const [u, v, s, rot, z] of [[236, 105, 150, 0, -.6], [1045, 75, 170, -Math.PI / 2, -.6], [1196, 215, 110, -Math.PI / 2, -.6], [455, 150, 90, 0, -1.3], [70, 130, 90, 0, -.6]]) { const q = k.plan(toileAr(u), L(s, z), L(s, z), W(u, v, z), { melange: true, ou: k.poses }); q.rotation.z = rot; q.material.depthTest = true; q.renderOrder = -2; }
  /* l'araignée, au bout de son fil : elle descend quand on la touche */
  const ar = new T.Group(), pattes = [M(G.boule(.028, .034, .028, 12), '#241c26', 'poil')]; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) pattes.push(M(G.tube([[0, 0, 0], [s * .045, .02 - i * .012, 0], [s * .062, -.02 - i * .02, 0]], .0045, 6, 6), '#241c26', 'lisse'));
  for (const s of [-1, 1]) pattes.push(nu(M(G.boule(.0085, .0085, .006, 8), E('#ffffff', 'lumineux'), null, [s * .011, -.008, .03]))); bloc(pattes, { ou: ar, gras: 1.3 }); k.scene.add(ar);
  const fil = nu(M(G.cylindre(.0022, 1, 5, 0), '#cfccd8', 'lisse')); k.scene.add(fil);
  const arA = { y: 132, c: 132, v: 0 }, AU = 905, AZ = -.58;
  k.avance((dt, e) => { arA.v += ((arA.c - arA.y) * 14 - arA.v * 3.2) * dt; arA.y += arA.v * dt; const y = arA.y + Math.sin(e.t * 1.3) * 3, u = AU + Math.sin(e.t * .9) * 2.5; ar.position.set(...W(u, y, AZ)); const [, y0] = W(AU, 20, AZ); fil.position.set(ar.position.x, (y0 + ar.position.y) / 2, AZ); fil.scale.y = Math.max(.01, y0 - ar.position.y); if (arA.c > 140 && e.t > arA.retour) arA.c = 132; });
  k.zone({ id: 'gag:araignee', u: AU, v: 140, r: 40, bas: () => { arA.c = arA.c > 140 ? 132 : 232; arA.retour = k.etat.t + 6; k.son('soie', AU, .3); } });

  /* ── l'ampoule qui se balance ── */
  const pend3 = new T.Group(), piv = W(626, -40, -.45); pend3.position.set(...piv); k.scene.add(pend3);
  const bas = W(626, 190, -.45), lg = piv[1] - bas[1];
  bloc([M(G.tube([[0, 0, 0], [.012, -lg * .5, 0], [0, -lg + .11, 0]], .008, 14, 8), '#2a2530', 'caoutchouc'), M(G.cylindre(.033, .07, 16, .006), '#b9923e', 'metal', [0, -lg + .09, 0]), M(G.tore(.033, .006, 8, 18), '#8b6a2c', 'metal', [0, -lg + .07, 0], [Math.PI / 2, 0, 0])], { ou: pend3 });
  const verreAmp = bloc([M(G.tour([[0, -.085], [.04, -.075], [.056, -.04, 'rond'], [.05, -.008, 'rond'], [.028, .03], [.026, .045], [0, .046]], 24, .02), E('#ffe9a0', 'lumineux', { lumineux: .93 }), null, [0, -lg, 0])], { ou: pend3, gras: 2 });
  pend3.add(nu(M(G.tube([[-.014, -lg + .045, .06], [-.006, -lg - .01, .06], [0, -lg + .008, .06], [.006, -lg - .01, .06], [.014, -lg + .045, .06]], .0035, 16, 5), E('#d9781f', 'lumineux'))));
  const h1 = k.halo([bas[0], bas[1], -.4], .62, '#ffcf6a', .5), h2 = k.halo([bas[0], bas[1] - .15, -.5], 1.9, '#ff9f3a', .13);
  const amp = { a: .03, v: 0, allume: 1, cible: 1 };
  k.avance((dt, e) => { amp.v += (-amp.a * 11 - amp.v * .25) * dt + Math.sin(e.t * 1.9) * .012 * dt; amp.a += amp.v * dt; pend3.rotation.z = amp.a + Math.sin(e.t * 1.7) * .012; amp.allume += (amp.cible - amp.allume) * Math.min(1, dt * 8);
    const x = piv[0] + Math.sin(pend3.rotation.z) * lg, y = piv[1] - Math.cos(pend3.rotation.z) * lg, f = amp.allume * (1 - e.noir * .9); h1.position.set(x, y, -.4); h2.position.set(x, y - .15, -.5); h1.material.uniforms.uA.value = .5 * f; h2.material.uniforms.uA.value = .13 * f; verreAmp.visible = true; k.lampes[0].p.set(x, y, -.3); k.lampes[0].c[0] = .46 * amp.allume; k.lampes[0].c[1] = .30 * amp.allume; k.lampes[0].c[2] = .08 * amp.allume; });
  k.zone({ id: 'gag:ampoule', u: 626, v: 190, r: 36, bas: (p) => { amp.v += p.u < 626 ? .5 : -.5; k.son('tintement', 626, .4); }, bouge: (p) => { amp.a = Math.max(-.45, Math.min(.45, (p.u - 626) / 260)); amp.v = 0; } });

  /* ── gouttes qui tombent de la voûte ── */
  const gouttes = [[388, 118, '#7fd44a'], [884, 96, '#86c6ee'], [1010, 120, '#86c6ee']];
  gouttes.forEach(([u, v, c], i) => { let t = 1.5 + i * 2.1; const z = -.62;
    k.avance((dt, e) => { t -= dt; if (t < 0) { t = al(3.5, 8); const p = W(u, v, z), fin = i < 2 ? TABLE.y - .1 : 0; k.bouffee({ x: p[0], y: p[1], z: p[2], r: .016, etire: 1.7, gonfle: 0, g: -3.2, vie: 2, sol: fin, couleur: c, fin: (b) => { for (let j = -1; j <= 1; j += 2) k.bouffee({ x: b.x, y: fin + .01, z: b.z, vx: j * .14, vy: .35, g: -2, r: .007, gonfle: 0, vie: .35, couleur: c }); k.son('ploc', u, .2); } }); } });
    k.zone({ id: 'gag:goutte' + i, u, v, r: 26, prio: -1, bas: () => { t = 0; } }); });

  await respirer();
  /* ── vingt détails : souris et son trou, yeux dans la fissure, crâne à la bougie, livres, clé, fer à cheval, sablier, tonneau, balai, chaussette, canard… ── */
  const det = [];
  /* trou de souris et yeux qui clignent au fond */
  const trou = (u, v, rx, ry, z) => { const c = k.toile(128, 96, (g) => { g.fillStyle = '#0c0810'; g.strokeStyle = '#1b1420'; g.lineWidth = 7; g.beginPath(); g.moveTo(8, 90); g.bezierCurveTo(0, -20, 128, -20, 120, 90); g.closePath(); g.fill(); g.stroke(); }); return k.plan(c, L(rx, z), L(ry, z), W(u, v, z), { ou: k.sceneFixe }); };
  trou(140, 792, 80, 56, -1.38); trou(985, 180, 66, 44, -1.38);
  const yeux = k.plan(k.toile(128, 64, (c) => { for (const x of [36, 92]) { c.fillStyle = '#e9ff6a'; c.beginPath(); c.ellipse(x, 32, 18, 14, 0, 0, 7); c.fill(); c.fillStyle = '#140d18'; c.beginPath(); c.ellipse(x, 32, 5, 12, 0, 0, 7); c.fill(); } }), L(44, -1.37), L(22, -1.37), W(985, 182, -1.37), { lumineux: true });
  let cli = 2, fui = 0; k.avance((dt, e) => { cli -= dt; if (cli < -.14) cli = al(2, 6); fui -= dt; yeux.scale.y = fui > 0 ? .001 : cli < 0 ? .1 : 1; const d = e.doigt; yeux.position.x = W(985, 182, -1.37)[0] + (d ? Math.max(-.02, Math.min(.02, (d.u - 985) / 9000)) : Math.sin(e.t * .5) * .008); });
  k.zone({ id: 'gag:yeux', u: 985, v: 180, r: 30, bas: () => { fui = 5; k.son('couic', 985, .3); } });
  const sou = new T.Group(); bloc([M(G.boule(.075, .055, .05, 16), '#8d8894', 'poil'), M(G.boule(.042, .038, .035, 14), '#8d8894', 'poil', [.07, .022, .01]), M(G.boule(.02, .024, .008, 10), '#e7a0a8', 'peau', [.058, .066, .02]), M(G.boule(.02, .024, .008, 10), '#e7a0a8', 'peau', [.098, .058, .005]), nu(M(G.boule(.007), '#140d18', 'lisse', [.09, .032, .042])), M(G.boule(.008), '#e7a0a8', 'peau', [.114, .016, .02]), M(G.tube([[-.07, -.01, 0], [-.13, -.035, .01], [-.19, -.01, 0]], (t) => .008 * (1 - t) + .002, 14, 6), '#e7a0a8', 'peau')], { ou: sou, gras: 1.6 }); k.scene.add(sou);
  let sm = 0, smC = 0, smT = 4; const s0 = W(130, 800, -1.3); k.avance((dt, e) => { smT -= dt; if (smT < 0) { smC = smC ? 0 : 1; smT = al(2.5, 5); } sm += (smC - sm) * Math.min(1, dt * 3); sou.position.set(s0[0] - .06 + sm * .2, s0[1] + .02 + Math.abs(Math.sin(e.t * 14)) * .008 * Math.abs(smC - sm), -1.28); sou.scale.x = smC ? 1 : sm > .05 ? -1 : 1; });
  k.zone({ id: 'gag:souris', u: 140, v: 778, r: 36, bas: () => { smC = smC ? 0 : 1; smT = 4; k.son('couic', 140, .4); } });
  /* crâne rieur et sa bougie, sur le tonneau de gauche */
  const tonneau = (u, z, haut) => { const [x] = W(u, 0, z); det.push(M(G.tour([[0, 0], [.16, 0], [.2, haut * .5, 'rond'], [.16, haut], [0, haut]], 22, .015), '#6c4e2e', 'bois', [x, 0, z])); for (const f of [.14, .34, .66, .86]) det.push(M(G.tore(.163 + .04 * Math.sin(f * Math.PI), .011, 8, 26), '#4f4a55', 'metal', [x, haut * f, z], [Math.PI / 2, 0, 0])); k.ombre(x, 0, z, .24, .2); return x; };
  const xg = tonneau(66, -.45, .82), cr = [xg, .82, -.45];
  const crane = new T.Group(); crane.position.set(...cr); k.scene.add(crane); bloc([M(G.boule(.085, .08, .075, 18), '#e6ddc2', 'lisse', [0, .12, 0]), M(G.boite(.085, .05, .07, .018), '#e6ddc2', 'lisse', [0, .045, .012]), nu(M(G.boule(.022, .025, .012), '#1b121c', 'lisse', [-.03, .12, .068])), nu(M(G.boule(.022, .025, .012), '#1b121c', 'lisse', [.03, .12, .068])), nu(M(G.boule(.008, .012, .008), '#1b121c', 'lisse', [0, .088, .076])), nu(M(G.boite(.06, .006, .006, .001), '#1b121c', 'lisse', [0, .045, .05]))], { ou: crane, gras: 1.8 });
  det.push(M(G.cylindre(.018, .08, 12, .004), '#e8dcc0', 'lisse', [cr[0], 1.05, -.45]));
  const flamme = nu(M(G.tour([[0, 0], [.016, .016], [.01, .04], [0, .062]], 12, .01), E('#ffb52e', 'lumineux'), null, [cr[0], 1.09, -.45])); k.scene.add(flamme); const hf = k.halo([cr[0], 1.11, -.4], .3, '#ffa030', .5);
  let ri = 0, souffle = 0; k.avance((dt, e) => { ri = Math.max(0, ri - dt); souffle = Math.max(0, souffle - dt); crane.rotation.z = Math.sin(e.t * 22) * .09 * Math.min(1, ri); const f = souffle > 0 ? .001 : 1 + Math.sin(e.t * 11) * .08 + Math.sin(e.t * 17) * .05; flamme.scale.set(f > .5 ? 1 : .001, f, f > .5 ? 1 : .001); hf.visible = souffle <= 0; });
  k.zone({ id: 'gag:crane', u: 66, v: 565, r: 40, bas: () => { ri = 1.2; souffle = 2.5; k.son('claque', 66, .4); } });
  /* livres en pile sous le crâne côté droit, clé au clou, fer à cheval, sablier */
  const livres = (p, n) => { let y = p[1]; for (let i = 0; i < n; i++) { const h = al(.03, .05), c = ['#7a2f35', '#2f5a4a', '#3d3d70', '#8a6a2c'][i % 4], a = al(-.25, .25); det.push(M(G.boite(.22, h, .15, .008), c, 'carton', [p[0], y + h / 2, p[2]], [0, a, 0]), M(G.boite(.2, h * .6, .152, .003), '#e5d7ae', 'carton', [p[0] + .012, y + h / 2, p[2] + .004], [0, a, 0])); y += h; } return y; };
  livres([-.55, .0, .35], 4);
  const cle = W(330, 180, -.63); det.push(M(G.tore(.032, .008, 8, 20), '#c79a3a', 'metal', cle), M(G.boite(.014, .12, .012, .003), '#c79a3a', 'metal', [cle[0], cle[1] - .09, cle[2]]), M(G.boite(.035, .014, .012, .002), '#c79a3a', 'metal', [cle[0] + .02, cle[1] - .14, cle[2]]));
  const fer = W(1100, 176, -.63); det.push(M(G.tube([[-.05, -.06, 0], [-.062, .01, 0], [0, .058, 0], [.062, .01, 0], [.05, -.06, 0]], .015, 22, 8), '#73707c', 'metal', fer, [0, 0, .2]));
  /* balai contre le mur, et sa paille */
  det.push(M(G.tube([W(1250, 440, -.55), W(1232, 790, -.35)], .016, 6, 8), '#8a5c34', 'bois'), M(G.tour([[0, 0], [.09, 0], [.045, .17], [0, .19]], 12, .01), '#c9a44c', 'poil', [W(1232, 790, -.35)[0], 0, -.35]));
  /* la chaussette gauche, oubliée sur le tuyau */
  const ch = W(380, 305, -1.22); const chau = new T.Group(); chau.position.set(...ch); k.scene.add(chau); bloc([M(G.tube([[0, .0, 0], [.004, -.11, 0], [.02, -.15, 0], [.085, -.16, 0]], (t) => .036 - t * .008, 20, 12), '#c8405a', 'tissu'), M(G.cylindre(.04, .03, 14, .006), '#f0e3c8', 'tissu', [0, -.004, 0])], { ou: chau, gras: 1.6 });
  let cha = 0, chv = 0; k.avance((dt) => { chv += (-cha * 40 - chv * 2) * dt; cha += chv * dt; chau.rotation.z = cha; });
  k.zone({ id: 'gag:chaussette', u: 388, v: 335, r: 28, bas: () => { chv += 4; k.son('tissu', 380, .3); } });
  livres([W(1196, 0, -.5)[0], .0, -.3], 3);
  bloc(det, { gras: 1.9 });
}
if (typeof module !== 'undefined') module.exports = PC;
})(typeof window !== 'undefined' ? window : globalThis);

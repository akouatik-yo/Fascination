/* jouer · le calque des jeux : caméra de la vue, lumière de la pièce, décor qui cache, doigt → rayon, traces, sommeil. Voir CONTRAT.md. */
(function (r) {
  'use strict';
  const JX = r.JX = r.JX || {}, RAD = Math.PI / 180, jeux = JX.jeux = {};
  let J = null;
  JX.jeu = (d) => (jeux[d.nom] = d);
  const image = (s) => !s ? Promise.resolve(null) : typeof s !== 'string' ? Promise.resolve(s) : new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => non(new Error('image absente')); i.src = s; });
  const dir = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  /* la vue d'usage, calculée depuis la pose de l'objet */
  JX.vueUsage = (pose, o) => {
    const T = r.THREE, cap = pose.cap * RAD, el = o.el * RAD, c = new T.Vector3(...(o.cible || [0, 0, 0])).applyAxisAngle(new T.Vector3(0, 1, 0), -cap).add(new T.Vector3(...pose.pos)), f = dir(cap, el);
    return { pos: [c.x - f[0] * o.dist, c.y - f[1] * o.dist, c.z - f[2] * o.dist], az: pose.cap, el: o.el, champ: o.champ };
  };
  /* ce que le décor cache : chaque matière compare sa distance à celle de la carte « loin » de la vue */
  const occ = { uLoin: { value: null }, uOccO: { value: null }, uOccB: { value: null }, uOcc: { value: 0 } };
  const faites = new WeakSet();   // sans effet la seconde fois, même si l'on a remplacé userData
  JX.cachable = (m) => {
    if (faites.has(m)) return m; faites.add(m); m.userData.jx = 1;
    const avant = m.onBeforeCompile, cleAvant = m.customProgramCacheKey;
    /* la clé d'origine : celle que le jeu a écrite, sinon le texte de SON nuanceur (ce que three aurait pris) */
    const base = () => (cleAvant && cleAvant !== r.THREE.Material.prototype.customProgramCacheKey ? cleAvant.call(m) : String(avant));
    m.customProgramCacheKey = () => 'jx|' + base();
    m.onBeforeCompile = (s, rd) => {
      if (avant) avant.call(m, s, rd); Object.assign(s.uniforms, occ);
      s.vertexShader = 'varying vec3 vOcc;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
vec4 jxp=vec4(transformed,1.);
#ifdef USE_INSTANCING
jxp=instanceMatrix*jxp;
#endif
vOcc=(modelMatrix*jxp).xyz;`);
      s.fragmentShader = 'varying vec3 vOcc;uniform sampler2D uLoin;uniform vec3 uOccO;uniform mat3 uOccB;uniform float uOcc;\n' + s.fragmentShader.replace('void main() {', `void main() {
if(uOcc>.5){vec3 e=vOcc-uOccO;vec3 q=normalize(e)*uOccB;vec2 u=vec2(.5+atan(q.x,q.z)/2.617994,.5-asin(clamp(q.y,-1.,1.))/1.466077);
if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec2 t=floor(texture2D(uLoin,u).rg*255.+.5);float k=(t.r*16.+floor(t.g/16.))/4095.;if(length(e)>1.04/(2.*max(k*k,1e-6)))discard;}}`);
    };
    return m;
  };
  /* ombres de contact : un seul appel */
  const tache = () => { const T = r.THREE, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.35, 'rgba(0,0,0,.6)'); g.addColorStop(.7, 'rgba(0,0,0,.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
  function ombres(n, parent) {
    const T = r.THREE, g = new T.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
    const m = new T.InstancedMesh(g, JX.cachable(new T.MeshBasicMaterial({ map: tache(), transparent: true, depthWrite: false })), n), M = new T.Matrix4();
    m.frustumCulled = false; m.renderOrder = 1; (parent || J.objet).add(m);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, M.makeScale(0, 0, 0));
    return { maille: m, poser(i, x, y, z, ray, force = 1) { M.makeScale(ray * force, 1, ray * force).setPosition(x, y, z); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; } , oter(i) { m.setMatrixAt(i, M.makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; } };
  }
  /* la lumière : la pièce autour (env), et ses lampes les plus proches */
  function eclairer(T, envIm, flammes, o) {
    const s = J.scene, pm = new T.PMREMGenerator(J.rendu);
    if (envIm) {
      const c = document.createElement('canvas'), w = c.width = 1024, h = c.height = 512, x = c.getContext('2d');   // le repère du manoir est tourné d'un quart de tour
      x.filter = 'brightness(1.5)'; x.drawImage(envIm, -w / 4, 0, w, h); x.drawImage(envIm, w * .75, 0, w, h);
      const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; s.environment = pm.fromEquirectangular(t).texture; t.dispose();
    } else {
      const p = new T.Scene(); p.background = new T.Color(0x141a33);
      for (const [x, y, z, c, k] of [[3, 2, 1, 0xffb060, 9], [-3, 1.5, 2, 0xff8840, 5], [-1, 4, -1, 0xfff0d8, 4], [0, 1, -4, 0x4466cc, 3]]) { const m = new T.Mesh(new T.SphereGeometry(.7, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); p.add(m); }
      s.environment = pm.fromScene(p, .04).texture;
    }
    pm.dispose();
    s.environmentIntensity = 1.15;
    s.add(new T.HemisphereLight(0xffe6c4, 0x1a1c38, .55));
    const cle = new T.DirectionalLight(0xffe2b8, 1.5); const p = J.objet.position; cle.position.set(p.x - .9, p.y + 2.6, p.z + .8); cle.target = J.objet; s.add(cle);
    const liste = (flammes || []).map((f) => ({ f, q: f.t / (1 + new T.Vector3(...f.p).distanceToSquared(p)) })).sort((a, b) => b.q - a.q).slice(0, 2).map((a) => a.f.p);
    if (!liste.length) liste.push([p.x + 1.8, p.y + 1.1, p.z - .9], [p.x - 2, p.y + .9, p.z - .4]);
    liste.forEach((q, i) => { const l = new T.PointLight(i ? 0xff9a48 : 0xffbb6a, 4, 7, 2); l.position.set(...q); s.add(l); });
    if (o.ombre) {
      J.rendu.shadowMap.enabled = true; J.rendu.shadowMap.type = T.PCFShadowMap; cle.castShadow = true; cle.shadow.mapSize.set(1024, 1024); cle.shadow.radius = 4;
      Object.assign(cle.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: .5, far: 6 });
      const k = o.ombreRayon || J.def.ombreRayon || 1.4; Object.assign(cle.shadow.camera, { left: -k, right: k, top: k, bottom: -k }); cle.shadow.camera.updateProjectionMatrix(); cle.shadow.bias = -.0004; cle.shadow.normalBias = .006;
      const pl = new T.Mesh(new T.PlaneGeometry(k * 2.4, k * 2.4), JX.cachable(new T.ShadowMaterial({ opacity: .45, depthWrite: false }))); pl.rotation.x = -Math.PI / 2; pl.position.y = .0006; pl.receiveShadow = true; pl.userData.jxPlan = 1; J.objet.add(pl);
    }
  }
  /* le panorama derrière, pour la page seule */
  function fond(T, im, v) {
    const t = new T.Texture(im); t.needsUpdate = true; t.generateMipmaps = false; t.minFilter = T.LinearFilter;
    const u = { uP: { value: t }, uF: { value: new T.Vector3() }, uD: { value: new T.Vector3() }, uH: { value: new T.Vector3() }, uB: occ.uOccB };
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: 'varying vec2 v;uniform sampler2D uP;uniform vec3 uF,uD,uH;uniform mat3 uB;void main(){vec3 d=normalize(uF+uD*v.x+uH*v.y)*uB;vec2 q=vec2(.5+atan(d.x,d.z)/2.617994,.5+asin(clamp(d.y,-1.,1.))/1.466077);vec3 c=texture2D(uP,q).rgb;vec2 e=v*.5;gl_FragColor=vec4(c*(.9-.34*dot(e,e)),1.);}' }));
    m.frustumCulled = false; m.renderOrder = -10; J.scene.add(m); J.fond = u;
  }
  function base(T, az, el) { const f = new T.Vector3(...dir(az, el)), d = new T.Vector3(Math.cos(az), 0, Math.sin(az)), h = new T.Vector3().crossVectors(d, f); return { f, d, h }; }
  function regler(o, f, d, h, tx, ty) {
    const c = J.cam, n = .05, loin = 60;
    c.position.set(o[0], o[1], o[2]); c.matrixAutoUpdate = false;
    c.matrix.makeBasis(d, h, f.clone().negate()).setPosition(c.position); c.matrixWorld.copy(c.matrix); c.matrixWorldInverse.copy(c.matrix).invert();
    c.projectionMatrix.set(1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(loin + n) / (loin - n), -2 * loin * n / (loin - n), 0, 0, -1, 0); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    if (J.fond) { J.fond.uF.value.copy(f); J.fond.uD.value.copy(d).multiplyScalar(tx); J.fond.uH.value.copy(h).multiplyScalar(ty); }
  }
  function tailler() {
    const L = J.hote.clientWidth || 1, H = J.hote.clientHeight || 1, dpr = Math.min(r.devicePixelRatio || 1, 2, Math.sqrt(1.5e6 / (L * H)));
    J.L = L; J.H = H; J.rendu.setPixelRatio(dpr); J.rendu.setSize(L, H, false);
    const v = J.vue, T = r.THREE, a = L / H, ty = Math.min(Math.tan(v.champ * RAD) / a, .6), B = base(T, v.az * RAD, v.el * RAD);
    regler(v.pos, B.f, B.d, B.h, ty * a, ty); J.demander();
  }
  function pointe(ev) {
    const T = r.THREE, b = J.toile.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top;
    const p = new T.Vector3(x / b.width * 2 - 1, 1 - y / b.height * 2, .5).applyMatrix4(J.cam.projectionMatrixInverse).applyMatrix4(J.cam.matrixWorld);
    J.objet.updateMatrixWorld();
    const rayon = new T.Ray(J.cam.position.clone(), p.sub(J.cam.position).normalize()).applyMatrix4(J.objet.matrixWorld.clone().invert());
    return { x, y, id: ev.pointerId, rayon, plan: (h = 0) => { const t = (h - rayon.origin.y) / rayon.direction.y; return t > 0 ? rayon.at(t, new T.Vector3()) : null; } };
  }
  function tour(t) {
    const j = J; if (!j || !j.eveil) return; j.raf = 0;
    const ecart = j.avant ? t - j.avant : 33; if (ecart < 30) { j.raf = r.requestAnimationFrame(tour); return; }
    j.avant = t; const vif = j.def.pas ? j.def.pas(Math.min(ecart, 80) / 1000, j) : false;
    if (vif || j.sale) { j.sale = false; if (j.def.dessiner) j.def.dessiner(j); if (j.rendu.shadowMap.enabled) j.porteur(j.objet); j.rendu.render(j.scene, j.cam); j.images++; }
    if (vif || j.sale) j.raf = r.requestAnimationFrame(tour); else j.avant = 0;
  }

  JX.ouvrir = async (nom, hote, o = {}) => {
    if (J) JX.fermer();
    const T = r.THREE, def = jeux[nom]; if (!def) throw new Error('jeu inconnu : ' + nom);
    const toile = document.createElement('canvas'); toile.className = 'jx-toile'; toile.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none'; hote.appendChild(toile);
    const rendu = new T.WebGLRenderer({ canvas: toile, alpha: true, antialias: true, powerPreference: 'high-performance' });
    rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05;
    const pose = o.pose || { pos: [0, .84, 0], cap: 0 }, d = o.decor || {};
    const j = J = { def, hote, toile, rendu, scene: new T.Scene(), cam: new T.PerspectiveCamera(), objet: new T.Group(), pose, vue: o.vue || JX.vueUsage(pose, def.objet), eveil: false, sale: true, images: 0, raf: 0, options: o, ecoutes: [] };
    j.objet.position.set(...pose.pos); j.objet.rotation.y = -pose.cap * RAD; j.scene.add(j.objet);
    j.demander = () => { j.sale = true; if (j.eveil && !j.raf) j.raf = r.requestAnimationFrame(tour); };
    j.camera = (C) => { const cle = [...C.o, ...C.f, C.tx, C.ty].map((x) => x.toFixed(5)).join(); if (cle === j.cleCam) return; j.cleCam = cle; const f = new T.Vector3(...C.f), h = new T.Vector3(...C.h3); regler(C.o, f, new T.Vector3().crossVectors(f, h), h, C.tx, C.ty); j.demander(); };
    j.ombres = ombres;
    /* ce qui porte une ombre sur la table peinte (avec decor.ombre) : tout ce qui est opaque ; à rappeler pour ce qu'on ajoute après preparer */
    j.porteur = (o3d) => { if (d.ombre) o3d.traverse((o) => { if (o.isMesh && !o.userData.jxPlan && o.material && !o.material.transparent && !o.userData.sansOmbre) o.castShadow = true; }); };
    /* une petite image d'un objet, pour un bouton : { taille (px), rayon (cadre), cible:[x,y,z], vers:[x,y,z] } */
    j.vignette = (o3d, v = {}) => {
      const n = v.taille || 96, sc = new T.Scene(), ray = v.rayon || 1.4, cam = new T.OrthographicCamera(-ray, ray, ray, -ray, .01, 100), c = new T.Vector3(...(v.cible || [0, 0, 0]));
      sc.environment = j.scene.environment; sc.environmentIntensity = 2.2; const l = new T.DirectionalLight(0xffe6c0, 3.6); l.position.set(-2, 3, 3); sc.add(l, new T.HemisphereLight(0xfff0dc, 0x302850, .8), o3d);
      cam.position.copy(c).addScaledVector(new T.Vector3(...(v.vers || [0, .35, 1])).normalize(), 20); cam.lookAt(c);
      const dpr = rendu.getPixelRatio(), taille = rendu.getSize(new T.Vector2());
      rendu.setPixelRatio(1); rendu.setSize(Math.max(n, 1), Math.max(n, 1), false); rendu.setClearColor(0x000000, 0); rendu.clear(); rendu.render(sc, cam);
      const im = document.createElement('canvas'); im.width = im.height = n; im.getContext('2d').drawImage(toile, 0, 0, n, n, 0, 0, n, n); const u = im.toDataURL('image/png');
      rendu.setPixelRatio(dpr); rendu.setSize(taille.x, taille.y, false); sc.remove(o3d); o3d.traverse((o) => { if (o.material && o.material.map) o.material.map.dispose(); if (o.material) o.material.dispose(); }); j.demander();
      return u;
    };
    j.projeter = (x, y, z, parent) => { const p = new T.Vector3(x, y, z); (parent || j.objet).updateWorldMatrix(true, false); p.applyMatrix4((parent || j.objet).matrixWorld).project(j.cam); return { x: (p.x + 1) / 2 * j.L, y: (1 - p.y) / 2 * j.H }; };
    j.lire = () => { try { return JSON.parse(r.localStorage.getItem('jx.' + nom)); } catch (e) { return null; } };
    j.garder = () => { if (!def.etat) return; try { r.localStorage.setItem('jx.' + nom, JSON.stringify(def.etat(j))); } catch (e) { /* pas de réserve : tant pis */ } };
    const [env, loin, pano] = await Promise.all([image(d.env), image(d.loin), image(d.pano)]);
    const vp = d.panoVue || j.vue, B = base(T, vp.az * RAD, vp.el * RAD);
    occ.uOccB.value = new T.Matrix3().set(B.d.x, B.h.x, B.f.x, B.d.y, B.h.y, B.f.y, B.d.z, B.h.z, B.f.z);
    occ.uOccO.value = new T.Vector3(...vp.pos); occ.uOcc.value = loin ? 1 : 0;
    if (loin) { const t = new T.Texture(loin); t.flipY = false; t.needsUpdate = true; t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; occ.uLoin.value = t; }
    eclairer(T, env, d.flammes, d);
    if (pano) fond(T, pano, vp);
    const ecouter = (cible, type, f) => { cible.addEventListener(type, f); j.ecoutes.push([cible, type, f]); };
    ecouter(toile, 'pointerdown', (ev) => { JX.son.eveiller(); try { toile.setPointerCapture(ev.pointerId); } catch (e) { /* doigt simulé */ } if (def.bas) def.bas(pointe(ev), j); j.demander(); });
    ecouter(toile, 'pointermove', (ev) => { if (def.bouge) def.bouge(pointe(ev), j); });
    for (const t of ['pointerup', 'pointercancel']) ecouter(toile, t, (ev) => { if (def.haut) def.haut(pointe(ev), j, t === 'pointercancel'); j.demander(); });
    ecouter(document, 'visibilitychange', () => (document.hidden ? JX.endormir() : JX.reveiller()));
    ecouter(r, 'pagehide', () => j.garder());
    const ro = new ResizeObserver(tailler); ro.observe(hote); j.ro = ro;
    tailler();
    def.preparer(j);
    if (d.ombre) j.porteur(j.objet);
    j.scene.traverse((m) => { if (m.material && !m.material.isShaderMaterial && !m.material.userData.jx) { m.material.userData.jx = 1; if (!m.isInstancedMesh) JX.cachable(m.material); } });
    JX.reveiller();
    return j;
  };
  JX.reveiller = () => { const j = J; if (!j || j.eveil) return; j.eveil = true; if (j.def.reveiller) j.def.reveiller(j); j.demander(); };
  JX.endormir = () => { const j = J; if (!j || !j.eveil) return; if (j.def.endormir) j.def.endormir(j); j.garder(); j.eveil = false; r.cancelAnimationFrame(j.raf); j.raf = 0; j.avant = 0; JX.son.dormir(); };
  JX.fermer = () => {
    const j = J; if (!j) return; JX.endormir(); j.ro.disconnect(); j.ecoutes.forEach(([c, t, f]) => c.removeEventListener(t, f));
    j.scene.traverse((m) => { if (m.geometry) m.geometry.dispose(); const a = m.material; if (a) { for (const k of ['map', 'emissiveMap', 'normalMap', 'alphaMap']) if (a[k]) a[k].dispose(); a.dispose(); } });
    if (j.scene.environment) j.scene.environment.dispose(); j.rendu.dispose(); j.rendu.forceContextLoss(); j.toile.remove(); occ.uOcc.value = 0; if (j.def.fermer) j.def.fermer(j); J = null;
  };
  JX.courant = () => J;
})(typeof window !== 'undefined' ? window : globalThis);

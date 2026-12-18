/* Le refuge vivant — rf-rendu.js (agent R : le moteur de rendu)
   three.js 0.187 (global THREE), WebGL 2, MSAA, tirage AgX, une seule lumière pour les créatures et le décor
   (soleil avec carte d'ombre, ciel en hémisphère, lueurs chaudes la nuit, brume), caméra en perspective à focale
   longue et six plans (village, coupe, famille, suivre, bauge, refuge), coupe des terriers et des niches pilotée
   selon la vue, silhouettes des créatures à travers la roche, sélection au doigt, fourrure à trois niveaux de détail
   (rf-fourrure.js), corps à formes, contacts, fusion et mitose (rf-corps.js), qualité automatique.

   API (appelée par rf-interface.js ; voir aussi le contrat de la créature en tête de rf-corps.js)
     m = RF.rendu.creer({ canvas, THREE, qualite })       qualite ∈ auto | fine | equilibree | legere | reduite
     m.chargerDecor(decor, monde)    décor du contrat (racine, nav, cellules, bauge, agres, sources, coupe(k),
                                     hauteur(x,z), ciel, lumiere, bornes?) ; null = scène vide
     m.image(dt, monde)              dessine monde.creatures ; l'heure vient de monde.temps.heure (0 minuit, 0,5 midi)
     m.vue(nom, { cible, cellule, position })   nom ∈ village | coupe | famille | suivre | bauge | refuge
     m.deplacer(dx, dy)  m.zoomer(rapport > 1 = s'éloigner)  m.tourner?(dx)
     m.choisir(x, y) → { creature, point, local } | { agres } | { source } | { sol } | null   (pixels CSS du canevas)
     m.versEcran({x,y,z}) → { x, y, visible }     m.taillePx(creature) → rayon apparent en pixels
     m.redimensionner()  m.qualite(q)  m.mesures() → { ips, qualite, niveau, appels, triangles }
     m.photo() → dataURL (image sans l'interface)   m.detruire()   m.nom
     m.lumiere : { soleil, ciel } (objets three.js : le décor peut les lire)   m.renderer, m.scene, m.camera
     m.silhouettes(bool)  m.coupe(k | null : automatique)
   Lumière du décor (facultatif, decor.lumiere) : { soleil: '#hex', intensite, ciel: '#hex', sol: '#hex',
     brume: { couleur, densite }, exposition, lueurs: [{ x, y, z, portee, couleur }] } ; sinon tiré de decor.ciel / sol.
   Évènement émis : 'rendu:qualite' { niveau }.
   Reprend de l'ancien module : budget de pixels, qualité automatique (médiane et 86ᵉ centile des durées d'image),
   amortissement des caméras, sélection par ellipsoïdes, inertie du poil à la réception, caresse (appui amorti). */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, taux, dt) => mix(a, b, 1 - Math.exp(-taux * dt));
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  const MAXL = 192;            // lignes de la texture de données (créatures dessinées au plus)
  const TEX = 32;              // texels par ligne
  const NIVEAUX = {
    fine:       { p: 4, meches: 17800, cm: 22, cl: 6, ombre: 2048, budget: 2.3e6, dpr: 2,    pxP: 150, pxM: 26, freq: 26 },
    equilibree: { p: 2, meches: 12500, cm: 14, cl: 4, ombre: 1024, budget: 1.45e6, dpr: 1.5, pxP: 170, pxM: 30, freq: 24 },
    legere:     { p: 1, meches: 8500,  cm: 10, cl: 3, ombre: 1024, budget: 0.95e6, dpr: 1.25, pxP: 200, pxM: 36, freq: 22 },
    reduite:    { p: 1, meches: 4800,  cm: 7,  cl: 2, ombre: 0,    budget: 0.52e6, dpr: 1,   pxP: 280, pxM: 44, freq: 20 },
  };
  const ORDRE = ['reduite', 'legere', 'equilibree', 'fine'];

  function couleurDe(THREE, v, defaut) {
    const c = new THREE.Color();
    if (Array.isArray(v)) c.setRGB(v[0], v[1], v[2]);
    else if (typeof v === 'string' || typeof v === 'number') { try { c.set(v); } catch (e) { c.set(defaut || '#ffffff'); } }
    else if (v && v.isColor) c.copy(v);
    else c.set(defaut || '#ffffff');
    return c;
  }

  function creer(opts) {
    opts = opts || {};
    const THREE = opts.THREE || window.THREE;
    const canvas = opts.canvas || document.createElement('canvas');
    const C = RF.corps;

    /* ── Moteur ── */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x1d2a1f, 1);
    // Perte du contexte WebGL (mémoire de la tablette, onglet en veille) : on attend, puis three.js recharge tout ;
    // on refait la carte d'ombre et les reflets, on reprend la taille.
    let contextePerdu = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); contextePerdu = true; console.warn('[rendu] contexte WebGL perdu'); }, false);
    canvas.addEventListener('webglcontextrestored', () => {
      contextePerdu = false;
      try { if (soleil.shadow.map) { soleil.shadow.map.dispose(); soleil.shadow.map = null; } } catch (e) {}
      try { pmrem = null; envRT = null; envNuit = -1; scene.environment = null; } catch (e) {}
      texDonnees.needsUpdate = true; largeur = -1; stats.length = 0;
      console.warn('[rendu] contexte WebGL rétabli');
    }, false);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 600);
    camera.layers.enable(0); camera.layers.disable(1);

    /* ── Lumière commune ── */
    const soleil = new THREE.DirectionalLight(0xffffff, 3);
    soleil.castShadow = true;
    soleil.shadow.bias = -0.0004; soleil.shadow.normalBias = 0.02;
    soleil.shadow.camera.layers.enable(1);
    scene.add(soleil, soleil.target);
    const ciel = new THREE.HemisphereLight(0x8fb0d8, 0x6a5a40, 1);
    scene.add(ciel);
    const lueurs = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffb070, 0, 3, 2); l.visible = false; scene.add(l); return l; });

    const ombreVide = new THREE.DepthTexture(1, 1); ombreVide.compareFunction = THREE.LessEqualCompare;
    const donnees = new Float32Array(TEX * 4 * MAXL);
    const texDonnees = new THREE.DataTexture(donnees, TEX, MAXL, THREE.RGBAFormat, THREE.FloatType);
    texDonnees.minFilter = texDonnees.magFilter = THREE.NearestFilter; texDonnees.needsUpdate = true;
    const U = {
      uDonnees: { value: texDonnees }, uTemps: { value: 0 },
      uMorphC: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -100, 0, 0.01)) },
      uMorphK: { value: new THREE.Vector2(0.05, 0.05) }, uMorphN: { value: new THREE.Vector2(0, 0) },
      uSoleilDir: { value: new THREE.Vector3(0.3, 0.8, 0.5).normalize() }, uSoleilCoul: { value: new THREE.Color(3, 2.8, 2.6) },
      uCielHaut: { value: new THREE.Color(0.5, 0.6, 0.8) }, uCielBas: { value: new THREE.Color(0.3, 0.25, 0.2) },
      uNuit: { value: 0 }, uOmbreOn: { value: 0 }, uExpoFourrure: { value: 0.88 },
      uOmbreCarte: { value: null }, uOmbreMat: { value: new THREE.Matrix4() }, uOmbreTexel: { value: new THREE.Vector2(1 / 1024, 1 / 1024) },
      uLueurs: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
      uLueursCoul: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) },
      uBrume: { value: new THREE.Vector4(0.8, 0.8, 0.8, 0) },
      uA2C: { value: (renderer.getContext().getParameter(renderer.getContext().SAMPLES) || 0) > 1 ? 1 : 0 },
    };
    const FAB = RF.fourrure.creer(THREE, U);
    const pochoir = (m) => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp; return m; };

    /* ── Géométries ── */
    function geoIco(niveau, inst) {
      const ico = C.icosphere(niveau);
      const g = inst ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(ico.position, 3));
      g.setIndex(new THREE.BufferAttribute(ico.index, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      if (inst) g.instanceCount = 0;
      return g;
    }
    const geoP = geoIco(5, false);
    const geoM = geoIco(3, true), geoMc = geoIco(3, true);
    const geoL = geoIco(2, true), geoLc = geoIco(2, true);
    const geoOmbre = geoIco(2, true), geoSil = geoIco(2, true);
    let geoMeches = FAB.geometrieMeches(NIVEAUX.fine.meches, 73495);

    /* ── Maillages des créatures ── */
    const groupe = new THREE.Group(); groupe.name = 'creatures'; scene.add(groupe);
    const proches = [];       // niveau P : peau + mèches, une créature chacun
    for (let i = 0; i < 4; i++) {
      const peau = new THREE.Mesh(geoP, pochoir(FAB.peau(false)));
      const meches = new THREE.Mesh(geoMeches, pochoir(FAB.meches()));
      peau.frustumCulled = meches.frustumCulled = false;
      peau.visible = meches.visible = false;
      meches.onBeforeRender = function () { geoMeches.instanceCount = this.userData.compte || 0; };
      groupe.add(peau, meches);
      proches.push({ peau, meches });
    }
    const matPeauM = pochoir(FAB.peau(true)), matPeauL = pochoir(FAB.peau(true, true));
    const peauM = new THREE.Mesh(geoM, matPeauM), peauL = new THREE.Mesh(geoL, matPeauL);
    const matCoqM = pochoir(FAB.coquilles(16, 24, 0)), matCoqL = pochoir(FAB.coquilles(5, 14, 0.55, true));
    const coqM = new THREE.Mesh(geoMc, matCoqM), coqL = new THREE.Mesh(geoLc, matCoqL);
    const matOmbre = FAB.ombre();
    const ombres = new THREE.Mesh(geoOmbre, matOmbre);
    ombres.customDepthMaterial = matOmbre; ombres.castShadow = true; ombres.layers.set(1);
    const matSil = FAB.silhouette();
    const silh = new THREE.Mesh(geoSil, matSil); silh.renderOrder = 900;
    peauM.name = 'peauM'; peauL.name = 'peauL'; coqM.name = 'coqM'; coqL.name = 'coqL'; ombres.name = 'ombres'; silh.name = 'silhouettes';
    for (const m of [peauM, peauL, coqM, coqL, ombres, silh]) { m.frustumCulled = false; groupe.add(m); }
    peauM.renderOrder = peauL.renderOrder = 2; coqM.renderOrder = coqL.renderOrder = 1; // la toison d'abord : la peau cachée est rejetée tôt

    // Ombre de contact (occlusion douce sous chaque créature, sur le sol ou la marche où elle se pose) : un appel.
    const geoTache = new THREE.InstancedBufferGeometry();
    geoTache.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3));
    geoTache.setIndex([0, 2, 1, 0, 3, 2]);
    const attTache = new THREE.InstancedBufferAttribute(new Float32Array(MAXL * 4), 4); attTache.setUsage(THREE.DynamicDrawUsage);
    const attTache2 = new THREE.InstancedBufferAttribute(new Float32Array(MAXL * 2), 2); attTache2.setUsage(THREE.DynamicDrawUsage);
    geoTache.setAttribute('aTache', attTache); geoTache.setAttribute('aTache2', attTache2); geoTache.instanceCount = 0;
    geoTache.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const taches = new THREE.Mesh(geoTache, new THREE.ShaderMaterial({
      uniforms: { uNuit: U.uNuit },
      vertexShader: `attribute vec4 aTache; attribute vec2 aTache2; varying vec2 vP; varying float vA;
        void main(){ vP=position.xz; vA=aTache2.x; vec3 p=aTache.xyz+vec3(position.x*aTache.w*aTache2.y,.012,position.z*aTache.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 vP; varying float vA; uniform float uNuit;
        void main(){ float r=dot(vP,vP); float a=exp(-r*3.6)*(1.-smoothstep(.55,1.,r))*vA; gl_FragColor=vec4(vec3(.05,.035,.02),a); }`,
      transparent: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    taches.frustumCulled = false; taches.renderOrder = 0.5; taches.name = 'taches'; groupe.add(taches);

    /* ── Ciel de repli et sol de repli (décor sans racine : bouchon, banc d'essai) ── */
    const cielDome = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
      uniforms: { uHaut: { value: new THREE.Color() }, uBas: { value: new THREE.Color() }, uSol: U.uSoleilDir, uSolC: U.uSoleilCoul, uNuit: U.uNuit },
      vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `varying vec3 vD; uniform vec3 uHaut,uBas,uSol,uSolC; uniform float uNuit;
        void main(){ vec3 d=normalize(vD); float h=clamp(d.y,-.1,1.);
          vec3 c=mix(uBas,uHaut,pow(clamp(h*1.4+.05,0.,1.),.7));
          float s=max(dot(d,uSol),0.); c+=uSolC*(pow(s,600.)*4.+pow(s,12.)*.08)*(1.-uNuit*.7);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    }));
    cielDome.renderOrder = -10; cielDome.frustumCulled = false; scene.add(cielDome);
    const repli = new THREE.Group(); repli.name = 'decor-de-repli'; scene.add(repli);

    /* ── État ── */
    let decor = null, monde = null;
    let niveau = 'equilibree', mode = 'auto';
    let largeur = 1, hauteur = 1;
    let temps = 0, nbImages = 0;
    // départ prudent sur tablette et téléphone (écran tactile, petit écran ou peu de mémoire) : la qualité monte ensuite seule
    let niveauDepart = (() => { try {
      const tactile = (navigator.maxTouchPoints || 0) > 0, petit = Math.min(screen.width, screen.height) < 820, mem = navigator.deviceMemory || 8;
      return mem <= 3 ? 'reduite' : tactile && petit ? 'legere' : tactile ? 'equilibree' : 'equilibree';
    } catch (e) { return 'equilibree'; } })();
    let mouvementReduit = false, forceLOD = opts.niveauDetail || null; // banc d'essai : 'P' | 'M' | 'L'
    try { mouvementReduit = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    let silhouettesOn = true, coupeForcee = null, coupeK = 0, coupeAppliquee = -1;
    const etatCreature = new Map(); // id → { slots, vyPrec, yPrec, inertie, vitPoil }
    const stats = []; let prochaineMesure = 3, dernierIps = 0;
    const bornes = { x0: -16, x1: 16, z0: -6, z1: 8, y0: 0, y1: 6 };
    let cellulesBoite = null;

    /* ── Caméra : cible, distance, angles, avec amortissement ── */
    const cam = {
      vue: 'village', cible: null, cellule: null, position: null,
      t: new THREE.Vector3(0, 1, 2), d: 26, tangage: 0.42, lacet: 0,   // valeurs affichées
      ct: new THREE.Vector3(0, 1, 2), cd: 26, ctangage: 0.42, clacet: 0, // cibles
      zoom: 1, fov: 30, cfov: 30, premier: true,
    };
    const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ');
    function distancePour(largeurMonde, hauteurMonde, fov) {
      const vf = THREE.MathUtils.degToRad(fov);
      const dH = hauteurMonde / 2 / Math.tan(vf / 2);
      const dW = largeurMonde / 2 / (Math.tan(vf / 2) * camera.aspect);
      return Math.max(dH, dW);
    }
    function trouverCreature(id) {
      if (!monde || id == null) return null;
      for (const c of monde.creatures) if (c.id === id) return c;
      return null;
    }
    function trouverCellule(id) {
      if (!decor || !decor.cellules || id == null) return null;
      if (typeof id === 'number') return decor.cellules[id] || null;
      return decor.cellules.find((c) => c.id === id) || null;
    }
    function centreCellule(cel) {
      if (cel.centre) return cel.centre;
      const p = cel.places && cel.places.length ? cel.places : [cel.entree];
      const s = { x: 0, y: 0, z: 0 }; for (const q of p) { s.x += q.x; s.y += q.y || 0; s.z += q.z; }
      return { x: s.x / p.length, y: s.y / p.length + 0.25, z: s.z / p.length };
    }
    function viser() {
      const portrait = camera.aspect < 0.9;
      const v = cam.vue;
      const bx = (bornes.x0 + bornes.x1) / 2, bz = (bornes.z0 + bornes.z1) / 2;
      if (v === 'village') { viserVillage(portrait); return; }
      const sug = decor && decor.cameras && decor.cameras[v];
      if (sug && sug.position && sug.cible && (v === 'village' || v === 'bauge')) {
        const P0 = sug.position, T0 = sug.cible;
        const dx = P0.x - T0.x, dy = P0.y - T0.y, dz = P0.z - T0.z, dh = Math.hypot(dx, dz), d0 = Math.hypot(dx, dy, dz);
        cam.cfov = sug.fov || 30; cam.ctangage = Math.atan2(dy, dh); cam.clacet = Math.atan2(dx, dz);
        cam.cd = d0 * (portrait ? (v === 'bauge' ? 1.15 : 0.88) : 1); // en portrait, plus près : les créatures restent lisibles, on glisse pour voir le reste
        if (v === 'village') {
          // une créature adulte doit rester lisible (gestes, formes) : au moins 15 px de rayon en portrait, 10 en paysage
          const focale = hauteur / 2 / Math.tan(THREE.MathUtils.degToRad(cam.cfov) / 2);
          cam.cd = Math.min(cam.cd, C.ECHELLE * focale / (portrait ? 15 : 10));
        }
        cam.cd *= cam.zoom;
        if (cam.position) cam.ct.set(cam.position.x, cam.position.y != null ? cam.position.y : T0.y, cam.position.z);
        else cam.ct.set(T0.x, T0.y, T0.z);
        return;
      }
      if (v === 'village') {
        cam.ctangage = 0.46; cam.clacet = 0; cam.cfov = 30;
        const w = (bornes.x1 - bornes.x0) * (portrait ? 0.32 : 0.86), h = (bornes.z1 - bornes.z0) * 0.5 + (bornes.y1 - bornes.y0) * 0.5;
        cam.cd = distancePour(w, h, 30) * cam.zoom;
        if (cam.position) cam.ct.set(cam.position.x, cam.position.y || 0.5, cam.position.z);
        else cam.ct.set(bx, (bornes.y0 + bornes.y1) * 0.28, mix(bornes.z0, bornes.z1, portrait ? 0.3 : 0.4));
      } else if (v === 'coupe') {
        // la coupe en grand : on cadre les rangées de terriers / de niches en HAUTEUR (elles remplissent l'écran, en
        // portrait comme en paysage) ; on glisse de côté pour parcourir le village. Le plan proche écarte ce qui est devant.
        cam.ctangage = 0.08; cam.clacet = 0; cam.cfov = 22;
        const pl = decor && decor.plan;
        const cb = cellulesBoite;
        const b = cb ? { x0: cb.x0, x1: cb.x1, y0: cb.y0, y1: cb.y1, z: pl && Number.isFinite(pl.z) ? pl.z : cb.z }
          : pl ? { x0: pl.x0, x1: pl.x1, y0: pl.y0, y1: pl.y1, z: pl.z } : { x0: bornes.x0, x1: bornes.x1, y0: 0, y1: 5, z: bornes.z0 };
        const hv = (b.y1 - b.y0 + 1.1) / 0.84;                       // hauteur vue : les rangées + une marge (et la barre du bas)
        const vf = THREE.MathUtils.degToRad(22);
        let d = hv / 2 / Math.tan(vf / 2);
        const largeurVue = hv * camera.aspect;
        if (largeurVue > b.x1 - b.x0 + 3) d = distancePour(b.x1 - b.x0 + 3, hv, 22);   // très large écran : tout tient
        cam.cd = d * cam.zoom;
        if (cam.position) cam.ct.set(cam.position.x, cam.position.y || (b.y0 + b.y1) / 2, b.z);
        else {
          let x = (b.x0 + b.x1) / 2;
          if (decor && decor.cellules && decor.cellules.length && largeurVue < b.x1 - b.x0) {
            // on ouvre sur la cellule la plus proche du milieu (pas sur un pan de roche vide)
            let best = 1e9; for (const c of decor.cellules) { const p = centreCellule(c); if (Math.abs(p.x - x) < Math.abs(best - x)) best = p.x; }
            x = clamp(best, b.x0 + largeurVue / 2 - 0.5, b.x1 - largeurVue / 2 + 0.5);
          }
          cam.ct.set(x, (b.y0 + b.y1) / 2 - hv * 0.07, b.z);   // un peu plus haut à l'écran : les boutons du bas ne cachent pas les planchers
        }
      } else if (v === 'famille' || v === 'refuge') {
        cam.cfov = 24;
        let cel = trouverCellule(cam.cellule);
        const cre = trouverCreature(cam.cible);
        if (!cel && cre && cre.famille && decor && decor.cellules) {
          const fam = monde && monde.familles ? monde.familles.find((f) => f.id === cre.famille) : null;
          if (fam && fam.cellule != null) cel = trouverCellule(fam.cellule);
        }
        if (!cel && decor && decor.cellules && (decor.cellules.length === 1 || (v === 'famille' && !cre))) cel = decor.cellules[0];
        if (v === 'refuge' && !cel) {
          cam.ct.set(0, 0.25, 0); cam.ctangage = 0.36; cam.clacet = 0;
          cam.cd = distancePour(portrait ? 2.2 : 3.6, 1.8, 24) * cam.zoom;
        } else if (cel) {
          const c = centreCellule(cel), r = cel.rayon || 1.2;
          cam.ct.set(c.x, c.y + (portrait && v === 'famille' ? 0.2 : 0), c.z); cam.ctangage = v === 'refuge' ? 0.3 : 0.25; cam.clacet = 0;
          cam.cd = distancePour(r * (portrait ? 1.3 : 2.6), r * 1.5, 24) * cam.zoom;
        } else if (cre) {
          cam.ct.set(cre.x, cre.y + 0.25, cre.z); cam.ctangage = 0.2; cam.cd = 3.2 * cam.zoom;
        }
      } else if (v === 'suivre') {
        cam.cfov = 26; cam.ctangage = 0.44;
        // assez loin pour voir la créature dans son coin du village (et ceux qui l'entourent), plus près avec « pres »
        cam.cd = (1.6 + 2.2 * C.rayon(trouverCreature(cam.cible) || { taille: 1 }) / 0.25) * (portrait ? 1.3 : 1) * cam.zoom;
      } else if (v === 'bauge') {
        cam.cfov = 26; cam.ctangage = 0.62; cam.clacet = 0;
        const b = decor && decor.bauge ? decor.bauge : { centre: { x: 0, y: 0, z: 2 }, rayon: 1.5 };
        cam.ct.set(b.centre.x, (b.centre.y || 0) + 0.2, b.centre.z);
        cam.cd = distancePour((b.rayon || 1.5) * (portrait ? 3.2 : 4.6), (b.rayon || 1.5) * 2.6, 26) * cam.zoom;
      }
    }
    // Vue Village : la société d'abord. Cadre sur le barycentre des créatures dehors (ou sur la place de la bauge si
    // elles sont rentrées), mêlé à la place ; vue plongeante pour lire la place et les entrées ; distance telle qu'un
    // adulte fasse environ 12 px de rayon en portrait, 9 en paysage (et que le groupe tienne dans l'image) ; le cadre
    // suit doucement la vie du village tant que l'enfant n'a pas glissé la vue lui-même.
    const auto = { x: 0, y: 0.4, z: 0, ok: false, t: -99 };
    function barycentreDehors() {
      const b = decor && decor.bauge && decor.bauge.centre ? decor.bauge.centre : { x: (bornes.x0 + bornes.x1) / 2, y: 0, z: (bornes.z0 + bornes.z1) / 2 };
      const zPlan = decor && decor.plan && Number.isFinite(decor.plan.z) ? decor.plan.z : -1e9;
      const xs = [], zs = [];
      if (monde && monde.creatures) for (const c of monde.creatures) {
        if (!c || c._absent || c.visible === false) continue;
        if (c.z < zPlan + 0.3) continue;                                  // dans son logis : on ne le compte pas
        if (decor && typeof decor.hauteur === 'function') { try { const h = decor.hauteur(c.x, c.z); if (Number.isFinite(h) && c.y - h > 1.2) continue; } catch (e) {} }
        xs.push(c.x); zs.push(c.z);
      }
      if (xs.length < 3) return { x: b.x, y: (b.y || 0) + 0.3, z: mix(b.z, decor && decor.plan ? decor.plan.z : b.z, 0.35), etendue: 10 }; // place et entrées des logis
      xs.sort((a, c) => a - c); zs.sort((a, c) => a - c);
      // médiane et étendue interquartile (un groupe éloigné ne tire pas tout le cadre)
      const q = (l, f) => l[Math.min(l.length - 1, Math.max(0, Math.round(f * (l.length - 1))))];
      const mx = q(xs, 0.5), mz = q(zs, 0.5);
      const etendue = Math.max(q(xs, 0.9) - q(xs, 0.1), (q(zs, 0.9) - q(zs, 0.1)) * 1.4, 5);
      return { x: mix(mx, b.x, 0.35), y: (b.y || 0) + 0.3, z: mix(mz, b.z, 0.35), etendue };
    }
    function viserVillage(portrait) {
      const sug = decor && decor.cameras && decor.cameras.village;
      cam.cfov = portrait ? 32 : 30;
      cam.ctangage = 0.62;
      cam.clacet = sug && sug.position && sug.cible ? Math.atan2(sug.position.x - sug.cible.x, sug.position.z - sug.cible.z) * 0.5 : 0;
      if (temps - auto.t > 2 || !auto.ok) {
        const b = barycentreDehors();
        if (!auto.ok) Object.assign(auto, b); else { auto.x = mix(auto.x, b.x, 0.35); auto.z = mix(auto.z, b.z, 0.35); auto.etendue = mix(auto.etendue, b.etendue, 0.35); auto.y = b.y; }
        auto.ok = true; auto.t = temps;
      }
      const focale = hauteur / 2 / Math.tan(THREE.MathUtils.degToRad(cam.cfov) / 2);
      const dMax = C.ECHELLE * focale / (portrait ? 8 : 7);          // plus loin, on ne lirait plus les créatures
      const dMin = C.ECHELLE * focale / (portrait ? 14 : 12);        // plus près, on ne verrait plus la société
      const dGroupe = distancePour(auto.etendue + 3, (auto.etendue + 3) * 0.75, cam.cfov);
      cam.cd = clamp(dGroupe, dMin, dMax) * cam.zoom;
      if (cam.position) cam.ct.set(cam.position.x, cam.position.y != null ? cam.position.y : auto.y, cam.position.z);
      else cam.ct.set(clamp(auto.x, bornes.x0, bornes.x1), auto.y, clamp(auto.z, bornes.z0, bornes.z1));
    }
    function majCamera(dt) {
      if (cam.vue === 'suivre') {
        const c = trouverCreature(cam.cible);
        if (c) {
          // pendant une fusion ou une mitose, on regarde le barycentre de l'évènement
          if (c.morph && monde) {
            let sx = 0, sy = 0, sz = 0, n = 0;
            for (const o of monde.creatures) if (o.morph && o.morph.evt === c.morph.evt) { sx += o.x; sy += o.y + C.demiHauteur(o); sz += o.z; n++; }
            cam.ct.set(sx / n, sy / n, sz / n);
          } else cam.ct.set(c.x, c.y + C.demiHauteur(c), c.z);
        } else if (cam.position) cam.ct.set(cam.position.x, cam.position.y || 0.3, cam.position.z);
      }
      viser();
      const k = cam.premier ? 1 : 1 - Math.exp(-dt * (cam.vue === 'suivre' ? 3.2 : 3.8) * (mouvementReduit ? 0.55 : 1));
      cam.t.lerp(cam.ct, k);
      cam.d = mix(cam.d, cam.cd, k); cam.tangage = mix(cam.tangage, cam.ctangage, k);
      cam.lacet = mix(cam.lacet, cam.clacet, k); cam.fov = mix(cam.fov, cam.cfov, k);
      cam.premier = false;
      const ct = Math.cos(cam.tangage), st = Math.sin(cam.tangage);
      camera.position.set(cam.t.x + Math.sin(cam.lacet) * ct * cam.d, cam.t.y + st * cam.d, cam.t.z + Math.cos(cam.lacet) * ct * cam.d);
      camera.lookAt(cam.t);
      if (Math.abs(camera.fov - cam.fov) > 1e-3) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
      // plan proche : en vues rapprochées, il coupe ce qui se met entre l'œil et la scène (herbes hautes, troncs devant la coupe)
      let pres = Math.max(0.03, cam.d * 0.02);
      if (cam.vue === 'suivre' || cam.vue === 'refuge') pres = cam.d * 0.5;
      else if (cam.vue === 'village' || cam.vue === 'bauge') pres = cam.d * 0.42;  // troncs et houppiers du premier plan écartés
      else if ((cam.vue === 'coupe' || cam.vue === 'famille') && decor) {
        const zc = decor.plan && Number.isFinite(decor.plan.z) ? decor.plan.z : (cellulesBoite ? cellulesBoite.z + 0.6 : null);
        if (zc != null && camera.position.z > zc) pres = Math.max(pres, (camera.position.z - zc) / Math.max(0.3, Math.cos(cam.tangage)) - (cam.vue === 'famille' ? 0.8 : 0.9));
      }
      camera.near = pres; camera.far = Math.max(200, cam.d * 20); camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }

    /* ── Lumière : heure du jour, palettes des villages, valeurs du décor ── */
    const PALETTES = {
      desert: { soleil: [1, 0.84, 0.64], i: 2.9, ciel: [0.52, 0.66, 0.92], sol: [0.78, 0.5, 0.3], brume: [0.93, 0.78, 0.6], dens: 0.0022 },
      foret: { soleil: [1, 0.93, 0.8], i: 2.7, ciel: [0.48, 0.64, 0.88], sol: [0.32, 0.4, 0.2], brume: [0.72, 0.8, 0.82], dens: 0.003 },
      refuge: { soleil: [1, 0.9, 0.78], i: 2.6, ciel: [0.5, 0.55, 0.65], sol: [0.4, 0.33, 0.26], brume: [0.15, 0.15, 0.17], dens: 0 },
    };
    const ECLAIREMENT_CIBLE = 1.0; let eclairement = 0, expoAuto = 1;
    const cSoleil = new THREE.Color(), cCiel = new THREE.Color(), cSol = new THREE.Color(), cBrume = new THREE.Color();
    function majLumiere(heure, dt) {
      const vil = (decor && decor.village) || (monde && monde.village) || 'foret';
      const pal = PALETTES[vil] || PALETTES.foret;
      const L = (decor && decor.lumiere) || {};
      const h = Number.isFinite(heure) ? heure : 0.42;
      if (decor && typeof decor.ambiance === 'function') {
        let amb = null; try { amb = decor.ambiance(h); } catch (e) { amb = null; }
        if (amb && amb.soleilDir) {
          const nuit = clamp(+amb.nuit || 0);
          U.uSoleilDir.value.copy(amb.soleilDir).normalize();
          if (U.uSoleilDir.value.y < 0.08) { U.uSoleilDir.value.y = 0.08; U.uSoleilDir.value.normalize(); }
          const iS = Number.isFinite(amb.soleilIntensite) ? amb.soleilIntensite : 2.8, iH = Number.isFinite(amb.hemiIntensite) ? amb.hemiIntensite : 1;
          U.uSoleilCoul.value.copy(couleurDe(THREE, amb.soleilCouleur, '#fff2dd')).multiplyScalar(iS);
          // lumière du ciel sur la fourrure : la couleur du zénith est trop saturée pour un éclairage (une boule orange
          // y devient grise) ; on la mêle à l'horizon et on la désature à moitié, à luminance égale
          { const zc = couleurDe(THREE, amb.cielHaut || amb.cielHorizon, '#8fb0d8'), hz = couleurDe(THREE, amb.cielHorizon || amb.cielHaut, '#c8d4dc');
            zc.lerp(hz, 0.35); const l = 0.2126 * zc.r + 0.7152 * zc.g + 0.0722 * zc.b; zc.lerp(new THREE.Color(l, l, l), 0.5);
            U.uCielHaut.value.copy(zc).multiplyScalar(iH * 1.15); }
          U.uCielBas.value.copy(couleurDe(THREE, amb.cielBas, '#6a5a40')).multiplyScalar(iH);
          U.uNuit.value = nuit;
          soleil.color.copy(couleurDe(THREE, amb.soleilCouleur, '#fff2dd')); soleil.intensity = iS;
          if ((decor.village || (monde && monde.village)) === 'refuge') {
            // le grès du refuge sous une lumière chaude virait au rouge après le tirage : balance des blancs vers le neutre
            const bal = new THREE.Color(0.82, 0.96, 1.22);
            soleil.color.multiply(bal); U.uSoleilCoul.value.multiply(bal);
          }
          ciel.color.copy(couleurDe(THREE, amb.cielHaut || amb.cielHorizon, '#8fb0d8')); ciel.groundColor.copy(couleurDe(THREE, amb.cielBas, '#6a5a40')); ciel.intensity = iH;
          const dens = Number.isFinite(amb.brumeDensite) ? amb.brumeDensite : 0;
          const bc = couleurDe(THREE, amb.brumeCouleur, '#c8c0b0');
          U.uBrume.value.set(bc.r, bc.g, bc.b, dens);
          if (dens > 0) { if (!scene.fog) scene.fog = new THREE.FogExp2(0xffffff, dens); scene.fog.color.copy(bc); scene.fog.density = dens; } else scene.fog = null;
          // exposition douce : on compense en partie un village plus sombre que l'autre (forêt sous les arbres), de jour
          const lum = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
          eclairement = lum(couleurDe(THREE, amb.soleilCouleur, '#fff2dd')) * iS * Math.max(0.15, U.uSoleilDir.value.y) + lum(couleurDe(THREE, amb.cielHaut || amb.cielHorizon, '#8fb0d8')) * iH * 0.9;
          const comp = Math.pow(clamp(ECLAIREMENT_CIBLE / Math.max(0.05, eclairement), 0.75, 1.7), 0.5);
          expoAuto = damp(expoAuto, mix(comp, 1, nuit), 1.5, dt || 0.016);
          renderer.toneMappingExposure = (Number.isFinite(amb.expo) ? amb.expo : 1) * expoAuto;
          // nuit lisible pour un enfant : un clair de lune minimal, bleuté
          if (nuit > 0) {
            const lune = new THREE.Color(0.42, 0.52, 0.85).multiplyScalar(0.9 * nuit);
            if (U.uSoleilCoul.value.r + U.uSoleilCoul.value.g + U.uSoleilCoul.value.b < lune.r + lune.g + lune.b) { U.uSoleilCoul.value.copy(lune); soleil.color.copy(lune).multiplyScalar(1 / 0.9); soleil.intensity = 0.9 * nuit; }
            const plancher = new THREE.Color(0.07, 0.09, 0.16).multiplyScalar(nuit);
            for (const [u, o] of [[U.uCielHaut.value, 'color'], [U.uCielBas.value, 'groundColor']]) {
              u.r = Math.max(u.r, plancher.r); u.g = Math.max(u.g, plancher.g); u.b = Math.max(u.b, plancher.b);
              ciel[o].copy(u).multiplyScalar(1 / Math.max(1e-3, ciel.intensity));
            }
          }
          majLueurs(nuit, L);
          return;
        }
      }
      const a = (h - 0.25) * Math.PI * 2;           // 0 à l'aube, π/2 à midi
      const el = Math.sin(a);                         // hauteur du soleil (−1..1)
      const jour = lisse(-0.12, 0.18, el);
      const nuit = 1 - jour;
      const elev = Math.max(0.12, el) * 1.05;
      const az = -Math.cos(a);                        // −1 matin (est, à gauche) → +1 soir
      const dirJour = tmpV.set(az * 0.85, elev, 0.62).normalize();
      const dirLune = tmpV2.set(-0.35, 0.85, 0.5).normalize();
      U.uSoleilDir.value.copy(dirJour).lerp(dirLune, nuit).normalize();
      const bas = 1 - lisse(0.05, 0.6, el);           // lumière rasante : plus chaude
      cSoleil.setRGB(...pal.soleil);
      if (L.soleil) cSoleil.copy(couleurDe(THREE, L.soleil));
      const chaud = new THREE.Color(1, 0.55, 0.28);
      cSoleil.lerp(chaud, bas * 0.75 * jour);
      const iSol = (L.intensite || pal.i) * (0.35 + 0.65 * lisse(-0.05, 0.4, el));
      const lune = new THREE.Color(0.45, 0.55, 0.85).multiplyScalar(0.55);
      U.uSoleilCoul.value.copy(cSoleil).multiplyScalar(iSol * jour).add(lune.multiplyScalar(nuit));
      cCiel.setRGB(...pal.ciel); if (L.ciel) cCiel.copy(couleurDe(THREE, L.ciel));
      else if (decor && Array.isArray(decor.ciel)) cCiel.lerp(couleurDe(THREE, decor.ciel[0]), 0.5);
      cSol.setRGB(...pal.sol); if (L.sol) cSol.copy(couleurDe(THREE, L.sol));
      else if (decor && decor.sol) cSol.lerp(couleurDe(THREE, decor.sol), 0.5);
      const cielNuit = new THREE.Color(0.05, 0.07, 0.14);
      const iCiel = 0.85 + 0.25 * bas;
      U.uCielHaut.value.copy(cCiel).multiplyScalar(iCiel).lerp(cielNuit, nuit).lerp(new THREE.Color(1, 0.62, 0.45), bas * 0.25 * jour);
      U.uCielBas.value.copy(cSol).multiplyScalar(0.45 * (0.25 + 0.75 * jour)).lerp(cielNuit.clone().multiplyScalar(0.6), nuit);
      U.uNuit.value = nuit;
      // objets three.js pour le décor (mêmes valeurs)
      soleil.color.copy(U.uSoleilCoul.value); soleil.intensity = 1;
      ciel.color.copy(U.uCielHaut.value); ciel.groundColor.copy(U.uCielBas.value); ciel.intensity = 1;
      // brume
      const br = L.brume || {};
      cBrume.setRGB(...pal.brume); if (br.couleur) cBrume.copy(couleurDe(THREE, br.couleur));
      cBrume.lerp(new THREE.Color(0.04, 0.05, 0.1), nuit).lerp(new THREE.Color(1, 0.6, 0.4), bas * 0.3 * jour);
      const dens = Number.isFinite(br.densite) ? br.densite : pal.dens;
      U.uBrume.value.set(cBrume.r, cBrume.g, cBrume.b, dens);
      if (dens > 0) { if (!scene.fog) scene.fog = new THREE.FogExp2(0xffffff, dens); scene.fog.color.copy(cBrume); scene.fog.density = dens; }
      else scene.fog = null;
      // ciel de repli
      const cm = cielDome.material.uniforms;
      if (decor && Array.isArray(decor.ciel)) { cm.uHaut.value.copy(couleurDe(THREE, decor.ciel[0])); cm.uBas.value.copy(couleurDe(THREE, decor.ciel[1] || decor.ciel[0])); }
      else { cm.uHaut.value.copy(cCiel); cm.uBas.value.copy(cBrume); }
      cm.uHaut.value.lerp(new THREE.Color(0.01, 0.015, 0.04), nuit); cm.uBas.value.lerp(new THREE.Color(0.03, 0.035, 0.07), nuit);
      renderer.toneMappingExposure = (L.exposition || 1) * (1 + nuit * 0.6);
      majLueurs(nuit, L);
    }
    function majLueurs(nuit, L) {
      // lueurs chaudes la nuit : celles du décor ou les cellules, les 4 plus proches de ce qu'on regarde
      const vil = (decor && decor.village) || (monde && monde.village);
      if (vil === 'refuge' && !L.lueurs) L = { lueurs: [{ x: 0, y: 2.4, z: 0.5, portee: 6, couleur: [1, 0.86, 0.66] }] }; // la flaque « studio » du refuge
      let liste = L.lueurs ? L.lueurs.map((l) => Object.assign({ d: (l.x - cam.t.x) ** 2 + ((l.y || 0) - cam.t.y) ** 2 + (l.z - cam.t.z) ** 2 }, l)).sort((a, b) => a.d - b.d) : null;
      if (!liste && decor && decor.cellules && nuit > 0.02) {
        liste = decor.cellules.map((c) => { const p = centreCellule(c); return { x: p.x, y: p.y + 0.35, z: p.z + 0.2, d: (p.x - camera.position.x) ** 2 + (p.z - camera.position.z) ** 2 + (p.y - camera.position.y) ** 2 }; })
          .sort((a, b) => a.d - b.d).slice(0, 4).map((p) => ({ x: p.x, y: p.y, z: p.z, portee: 2.2, couleur: [1, 0.62, 0.32] }));
      }
      for (let i = 0; i < 4; i++) {
        const l = liste && liste[i];
        const on = l && nuit > 0.02;
        const pl = lueurs[i];
        pl.visible = !!on;
        if (on) {
          const col = couleurDe(THREE, l.couleur || [1, 0.62, 0.32]);
          pl.position.set(l.x, l.y, l.z); pl.distance = l.portee || 2.2; pl.color.copy(col); pl.intensity = 2.2 * nuit * (L.lueurs ? 1 : lisse(0.3, 1, Math.max(coupeK, cam.vue === 'famille' ? 1 : 0)) * 0.8 + 0.2);
          U.uLueurs.value[i].set(l.x, l.y, l.z, pl.distance); U.uLueursCoul.value[i].copy(col).multiplyScalar(pl.intensity * 0.6);
        } else { U.uLueurs.value[i].w = 0; }
      }
    }
    function cadrerOmbre() {
      const q = NIVEAUX[niveau];
      const on = q.ombre > 0;
      soleil.castShadow = on;
      U.uOmbreOn.value = on && soleil.shadow.map ? 1 : 0;
      if (!on) return;
      if (soleil.shadow.mapSize.x !== q.ombre) {
        soleil.shadow.mapSize.set(q.ombre, q.ombre);
        if (soleil.shadow.map) { soleil.shadow.map.dispose(); soleil.shadow.map = null; }
      }
      // cadre : le village, ou la zone autour de la cible en vue rapprochée (ombres plus fines)
      const proche = cam.vue === 'famille' || cam.vue === 'suivre' || cam.vue === 'refuge' || cam.d < 9;
      const cx = proche ? cam.t.x : (bornes.x0 + bornes.x1) / 2, cz = proche ? cam.t.z : (bornes.z0 + bornes.z1) / 2;
      const cy = proche ? cam.t.y : (bornes.y0 + bornes.y1) / 2;
      const rx = proche ? Math.max(3, cam.d * 0.7) : (bornes.x1 - bornes.x0) / 2 + 1, rz = proche ? Math.max(3, cam.d * 0.7) : (bornes.z1 - bornes.z0) / 2 + 1;
      const ry = proche ? 3 : (bornes.y1 - bornes.y0) / 2 + 2;
      let rayonB = Math.hypot(rx, ry, rz);
      let ox = cx, oy = cy, oz = cz;
      if (!proche && decor && decor.ombre && decor.ombre.centre && decor.ombre.rayon) { ox = decor.ombre.centre.x; oy = decor.ombre.centre.y; oz = decor.ombre.centre.z; rayonB = decor.ombre.rayon; }
      const dir = U.uSoleilDir.value;
      soleil.target.position.set(ox, oy, oz);
      soleil.position.set(ox + dir.x * rayonB * 2, oy + dir.y * rayonB * 2, oz + dir.z * rayonB * 2);
      soleil.target.updateMatrixWorld(); soleil.updateMatrixWorld();
      const sc = soleil.shadow.camera;
      sc.left = -rayonB; sc.right = rayonB; sc.top = rayonB; sc.bottom = -rayonB; sc.near = 0.1; sc.far = rayonB * 4;
      sc.updateProjectionMatrix();
      U.uOmbreTexel.value.set(1 / q.ombre, 1 / q.ombre);
    }

    /* ── Décor ── */
    function chargerDecor(d, m) {
      if (decor && decor.racine && decor.racine.parent === scene) scene.remove(decor.racine);
      while (repli.children.length) { const o = repli.children.pop(); o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }
      decor = d || null; if (m) monde = m;
      coupeAppliquee = -1; envNuit = -1;
      cellulesBoite = null;
      scene.environment = null;
      if (!decor) return;
      if (decor.racine) {
        scene.add(decor.racine);
        // les décors règlent eux-mêmes castShadow / receiveShadow ; on ne complète que s'ils n'ont rien posé du tout
        let regle = false;
        decor.racine.traverse((o) => { if (o.isMesh && (o.castShadow || o.receiveShadow)) regle = true; });
        if (!regle) decor.racine.traverse((o) => { if (o.isMesh && !o.userData.sansOmbre) { o.receiveShadow = true; o.castShadow = o.userData.porteOmbre !== false; } });
      }
      // bornes
      if (decor.bornes) Object.assign(bornes, { x0: decor.bornes.x0, x1: decor.bornes.x1, z0: decor.bornes.z0, z1: decor.bornes.z1 });
      else if (decor.racine) {
        const b = new THREE.Box3().setFromObject(decor.racine);
        if (isFinite(b.min.x)) Object.assign(bornes, { x0: Math.max(b.min.x, -30), x1: Math.min(b.max.x, 30), z0: Math.max(b.min.z, -20), z1: Math.min(b.max.z, 20) });
      }
      bornes.y0 = 0; bornes.y1 = 6;
      if (decor.cellules && decor.cellules.length) {
        const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z: 0 };
        for (const c of decor.cellules) {
          const p = centreCellule(c), r = c.rayon || 1, cb = c.bornes;
          if (cb && Number.isFinite(cb.y0)) { b.x0 = Math.min(b.x0, cb.x0); b.x1 = Math.max(b.x1, cb.x1); b.y0 = Math.min(b.y0, cb.y0 - 0.15); b.y1 = Math.max(b.y1, cb.y1 + 0.35); }
          else { b.x0 = Math.min(b.x0, p.x - r); b.x1 = Math.max(b.x1, p.x + r); b.y0 = Math.min(b.y0, p.y - 0.6); b.y1 = Math.max(b.y1, p.y + 0.8); }
          b.z += p.z;
        }
        b.z /= decor.cellules.length; cellulesBoite = b;
        bornes.y1 = Math.max(bornes.y1, b.y1 + 1);
      }
      cielDome.visible = !(decor.ciel && (decor.ciel.isObject3D || decor.ciel.isTexture || decor.ciel.mesh));
      if (decor.ciel && decor.ciel.isTexture) scene.background = decor.ciel; else scene.background = null;
      if (decor.ciel && decor.ciel.isObject3D && !decor.ciel.parent) scene.add(decor.ciel);
      if (!decor.racine) construireRepli(decor);
      cam.premier = true;
    }
    function construireRepli(d) {
      const sol = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.MeshStandardMaterial({ color: couleurDe(THREE, d.sol || '#8a7a5a'), roughness: 0.95 }));
      sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; repli.add(sol);
      if (d.cellules && d.cellules.length > 1) {
        const zMur = Math.min(...d.cellules.map((c) => centreCellule(c).z)) - 0.6;
        const mur = new THREE.Mesh(new THREE.BoxGeometry(bornes.x1 - bornes.x0 + 6, 6.4, 1), new THREE.MeshStandardMaterial({ color: couleurDe(THREE, d.paroi || '#a0603a'), roughness: 0.9 }));
        mur.position.set((bornes.x0 + bornes.x1) / 2, 3.2, zMur - 0.5); mur.receiveShadow = mur.castShadow = true; repli.add(mur);
        for (const c of d.cellules) {
          const p = centreCellule(c);
          const niche = new THREE.Mesh(new THREE.BoxGeometry((c.rayon || 1.2) * 2, 1.2, 1.4), new THREE.MeshStandardMaterial({ color: couleurDe(THREE, d.paroi || '#a0603a').multiplyScalar(0.6), roughness: 1 }));
          niche.position.set(p.x, (c.entree ? c.entree.y : p.y) - 0.05 - 0.02, p.z); niche.scale.y = 0.08; niche.receiveShadow = true; repli.add(niche);
        }
      }
      if (d.bauge) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(d.bauge.rayon, d.bauge.rayon * 0.8, 0.12, 40), new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.8 }));
        b.position.set(d.bauge.centre.x, 0.0, d.bauge.centre.z); b.receiveShadow = true; repli.add(b);
      }
    }
    // Reflets : un environnement tiré du ciel du décor (eau, purée), refait quand la lumière du jour a changé
    let pmrem = null, envRT = null, envNuit = -1, envT = -99;
    function majEnvironnement() {
      const mesh = decor && decor.ciel && decor.ciel.mesh;
      if (!mesh || !mesh.parent) return;
      if (Math.abs(U.uNuit.value - envNuit) < 0.12 && temps - envT < 60) return;
      envNuit = U.uNuit.value; envT = temps;
      try {
        if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
        const parent = mesh.parent, pos = mesh.position.clone(), sc = new THREE.Scene();
        sc.add(mesh); mesh.position.set(0, 0, 0); mesh.updateMatrixWorld(true);
        const rt = pmrem.fromScene(sc, 0.04, 0.1, 5000);
        parent.add(mesh); mesh.position.copy(pos); mesh.updateMatrixWorld(true);
        if (envRT) envRT.dispose(); envRT = rt;
        scene.environment = rt.texture; scene.environmentIntensity = 0.35;
      } catch (e) { console.warn('[rendu] environnement', e); }
    }
    function majCoupe(dt) {
      const auto = cam.vue === 'coupe' || cam.vue === 'famille' ? 1 : 0;
      const cible = coupeForcee != null ? coupeForcee : auto;
      coupeK = damp(coupeK, cible, 3.2, dt);
      if (Math.abs(coupeK - cible) < 0.002) coupeK = cible;
      if (decor && typeof decor.coupe === 'function' && Math.abs(coupeK - coupeAppliquee) > 0.001) {
        try { decor.coupe(coupeK); } catch (e) { console.warn('[rendu] decor.coupe', e); }
        coupeAppliquee = coupeK;
      }
    }

    /* ── Préparation des créatures : niveaux de détail, morph, texture de données ── */
    const qCre = new THREE.Quaternion(), eCre = new THREE.Euler(0, 0, 0, 'YXZ');
    const frustum = new THREE.Frustum(), matPV = new THREE.Matrix4(), sphere = new THREE.Sphere();
    const col = new THREE.Color();
    const listeTri = [];
    const focalePx = () => hauteur / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    function ecrireCouleur(o, v, defaut, alpha) {
      col.copy(couleurDe(THREE, v, defaut));
      donnees[o] = col.r; donnees[o + 1] = col.g; donnees[o + 2] = col.b; donnees[o + 3] = alpha;
    }
    function contact(c) {
      if (!c) return null;
      if (Array.isArray(c) && c.length >= 4) return c;
      if (c.n) return [c.n[0], c.n[1], c.n[2], c.d || 0];
      if (Number.isFinite(c.nx)) return [c.nx, c.ny, c.nz, c.d || 0];
      return null;
    }
    // Les doigts de l'interface (point et vitesse du monde) → brosses locales amorties de l'ancien module.
    function brosses(c, st, q, ax, cx, cy, cz, dt) {
      const slots = st.slots;
      const touches = new Set();
      const liste = Array.isArray(c.brosses) ? c.brosses : [];
      for (const b of liste) {
        if (!b) continue;
        let n, d, press;
        if (b.n) { n = b.n; d = b.d || [1, 0, 0]; press = b.press || 0; }
        else {
          tmpV.set(b.x - cx, b.y - cy, b.z - cz).applyQuaternion(tmpQ.copy(q).invert());
          tmpV.set(tmpV.x / ax[0], tmpV.y / ax[1], tmpV.z / ax[2]).normalize();
          n = [tmpV.x, tmpV.y, tmpV.z];
          tmpV2.set(b.vx || 0, b.vy || 0, b.vz || 0).applyQuaternion(tmpQ);
          const vit = tmpV2.length();
          tmpV2.addScaledVector(tmpV, -tmpV2.dot(tmpV));
          if (tmpV2.lengthSq() > 1e-8) tmpV2.normalize(); else tmpV2.set(1, 0, 0);
          d = [tmpV2.x, tmpV2.y, tmpV2.z];
          const pression = b.force != null ? clamp(b.force) : 0.5;
          press = (0.51 + pression * 0.3) * (0.57 + Math.min(0.43, vit * 1.7));
        }
        let s = slots.find((x) => x.id === (b.id != null ? b.id : 'x')) || slots.find((x) => x.id === null && !touches.has(x));
        if (!s || touches.has(s)) continue;
        touches.add(s); s.id = b.id != null ? b.id : 'x';
        s.n = n;
        if (!b.n) { s.d[0] = mix(s.d[0], d[0], 0.58); s.d[1] = mix(s.d[1], d[1], 0.58); s.d[2] = mix(s.d[2], d[2], 0.58); }
        else s.d = d.slice();
        s.press = b.n ? press : damp(s.press, press, 22, dt);
      }
      for (const s of slots) if (!touches.has(s)) { s.press *= Math.exp(-2.6 * dt); s.id = null; }
    }
    const ax = [0, 0, 0];
    // Fusion et mitose au format de l'esprit (fusionEnCours, mitose) ramenés au protocole morph ; petits « fantômes »
    // pendant une mitose dont les petits ne sont pas encore créés, puis glissement des vrais petits depuis ces places.
    const fantomes = new Map(); // id du parent → { petits: [créatures dessinées], fin: temps | null }
    function morphDe(c) {
      if (c.morph && c.morph.evt != null) return c.morph;
      const f = c.fusionEnCours;
      if (!f) c._cleFusion = null;
      if (f && Number.isFinite(f.progres)) {
        if (!c._cleFusion) c._cleFusion = 'f:' + [c.id].concat(f.avec || []).sort().join('+');
        return { evt: c._cleFusion, type: 'fusion', phase: f.progres };
      }
      if (c._morphFantome) return c._morphFantome;
      return null;
    }
    function listeAvecFantomes(liste) {
      let ajout = null;
      for (const c of liste) {
        if (!c || c._absent || !c.mitose || c.morph) continue;
        const k = Math.max(1, Math.min(5, c.mitose.k || 1));
        let F = fantomes.get(c.id);
        if (!F || F.petits.length !== k) {
          const pel = (c.fusion && c.fusion.pelages) || [];
          const rP = C.rayon(c), tb = 0.5, rB = C.ECHELLE * tb;
          const petits = [];
          for (let j = 0; j < k; j++) {
            const th = Math.PI / 2 + (j - (k - 1) / 2) * 0.95, d = rP + rB + 0.07;
            const prof = (c.mitose.profils && c.mitose.profils[j]) || pel[j + 1] || pel[j] || c.profil;
            petits.push({ id: c.id + '~' + j, x: c.x + Math.cos(th) * d, y: c.y, z: c.z + Math.sin(th) * d, lacet: c.lacet || 0, tangage: 0, roulis: 0,
              taille: tb, formes: [1], contacts: [], ressort: [0, 0, 0], brosses: [], enduit: 0, herisse: 0, profil: prof, _fantome: true });
          }
          F = { petits, fin: null }; fantomes.set(c.id, F);
        }
        F.fin = null; F.vu = temps;
        const ph = clamp(+c.mitose.progres || 0), ev = { evt: 'm:' + c.id, type: 'mitose', phase: ph };
        c._morphFantome = ev;
        for (const p of F.petits) { p._morphFantome = ev; p.y = c.y; }
        (ajout || (ajout = liste.slice())).push(...F.petits);
      }
      // fin de mitose : le parent n'a plus de mitose → on garde les places des petits 3 s pour y faire glisser les vrais
      for (const [pid, F] of fantomes) {
        const par = liste.find((o) => o && o.id === pid);
        if (par && par.mitose) continue;
        if (par) par._morphFantome = null;
        if (F.fin == null) F.fin = temps;
        if (temps - F.fin > 3) fantomes.delete(pid);
      }
      return ajout || liste;
    }
    const profilsVus = new Map();   // id → profil (pour le pelage mêlé d'un fusionné dont les membres ont disparu)
    const finsFusion = [];          // { cle, x, y, z, r, t, membres }
    function pelagesDe(c) {
      if (!c.fusion) return [];
      if (Array.isArray(c.fusion.pelages)) return c.fusion.pelages.filter(Boolean);
      if (c._pelages && c._pelages.n === (c.fusion.membres || []).length) return c._pelages.l;
      const l = [];
      for (const id of c.fusion.membres || []) {
        let p = profilsVus.get(id);
        if (!p && monde && Array.isArray(monde.anciens)) { const a = monde.anciens.find((o) => o.id === id); if (a) p = a.profil; }
        if (p) l.push(p);
      }
      c._pelages = { n: (c.fusion.membres || []).length, l };
      return l;
    }
    function arriveeFusion(c, st) {
      if (st.vuFusion) return; st.vuFusion = true;
      if (!c.fusion) return;
      // l'individu fusionné apparaît : il part du rayon de la masse affichée et rejoint sa taille en 1,6 s
      for (let i = finsFusion.length - 1; i >= 0; i--) {
        const f = finsFusion[i];
        if (temps - f.t > 2.5) continue;
        if ((f.x - c.x) ** 2 + (f.z - c.z) ** 2 > 1.2) continue;
        const r = C.rayon(c);
        if (Math.abs(f.r - r) > 0.004) st.grandir = { r0: f.r, t0: temps };
        finsFusion.splice(i, 1); return;
      }
    }
    function glissementNaissance(c, st) {
      if (st.glisse || st.dejaVu || !c.parent) { st.dejaVu = true; return; }
      st.dejaVu = true;
      const F = fantomes.get(c.parent);
      if (!F || F.fin == null) return;
      let best = null, bd = 1e9;
      for (const p of F.petits) { if (p._pris) continue; const d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2; if (d < bd) { bd = d; best = p; } }
      if (best && bd < 4) { best._pris = true; st.glisse = { dx: best.x - c.x, dz: best.z - c.z, t0: temps }; }
    }
    function preparer(dt) {
      const liste = listeAvecFantomes(monde && monde.creatures ? monde.creatures : []);
      const q = NIVEAUX[niveau];
      matPV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(matPV);
      const fpx = focalePx();
      listeTri.length = 0;
      // évènements de morph (au plus 2)
      const evts = new Map();
      for (const c of liste) {
        if (!c || c._absent || c.visible === false) continue;
        const m = morphDe(c);
        if (m && m.evt != null) {
          let e = evts.get(m.evt);
          if (!e) { if (evts.size >= 2) continue; e = { id: m.evt, type: m.type === 'mitose' ? 1 : 0, phase: clamp(+m.phase || 0), membres: [] }; evts.set(m.evt, e); }
          if (e.membres.length < 6) e.membres.push(c);
        }
      }
      const affiche = new Map(); // créature → { cx, cy, cz, r, e, j }
      let ie = 0;
      U.uMorphN.value.set(0, 0);
      for (const e of evts.values()) {
        // ordre : celui des membres d'un fusionné s'il existe, sinon l'ordre d'arrivée ; en mitose le parent d'abord
        if (e.type === 1) e.membres.sort((a, b) => (b.fusion ? 1 : 0) - (a.fusion ? 1 : 0) || (b.taille || 1) - (a.taille || 1));
        const pos = e.membres.map((c) => ({ x: c.x, y: c.y + C.demiHauteur(c), z: c.z, r: C.rayon(c) }));
        let k;
        const p = e.phase;
        if (e.type === 0) {
          let sx = 0, sy = 0, sz = 0, sw = 0, s3 = 0, rm = 0;
          for (const o of pos) { const w = o.r ** 3; sx += o.x * w; sy += o.y * w; sz += o.z * w; sw += w; s3 += w; rm += o.r; }
          rm /= pos.length;
          let Rf = Math.cbrt(s3);
          const tf = e.membres[0].fusionEnCours && Number.isFinite(e.membres[0].fusionEnCours.taille) ? e.membres[0].fusionEnCours.taille : null;
          if (tf) Rf = C.ECHELLE * tf;
          const cxF = sx / sw, czF = sz / sw, cyF = Math.min(...pos.map((o) => o.y - o.r)) + Rf * 0.94;
          const ea = lisse(0, 1, p), eb = ea * ea;
          k = rm * (0.06 + 0.5 * lisse(0, 0.45, p) * (1 - 0.82 * lisse(0.8, 1, p)));
          const corr = k * Math.log(pos.length) * lisse(0.7, 1, p);
          pos.forEach((o, j) => { o.x = mix(o.x, cxF, ea); o.y = mix(o.y, cyF, ea); o.z = mix(o.z, czF, ea); o.r = mix(o.r, Rf - corr, eb) * (1 + 0.025 * Math.sin(temps * 2.2 + j) * lisse(0.3, 0.8, p)); });
        } else {
          const P = pos[0]; let rm = 0; for (const o of pos) rm += o.r; rm /= pos.length;
          const e1 = Math.pow(lisse(0, 0.86, p), 0.8), e2 = lisse(0, 0.4, p);
          k = rm * (0.04 + 0.5 * (1 - lisse(0.3, 0.97, p)));
          pos.forEach((o, j) => { if (!j) return; o.x = mix(P.x, o.x, e1); o.y = mix(P.y, o.y, e1); o.z = mix(P.z, o.z, e1); o.r = mix(o.r * 0.5, o.r, e2); });
        }
        if (ie === 0) U.uMorphK.value.x = k; else U.uMorphK.value.y = k;
        if (ie === 0) U.uMorphN.value.x = pos.length; else U.uMorphN.value.y = pos.length;
        pos.forEach((o, j) => { U.uMorphC.value[ie * 6 + j].set(o.x, o.y, o.z, o.r); affiche.set(e.membres[j], { cx: o.x, cy: o.y, cz: o.z, r: o.r, e: ie, j, phase: p, type: e.type }); });
        ie++;
      }
      for (const e of evts.values()) if (e.type === 0 && e.phase > 0.85) {
        const a0 = affiche.get(e.membres[0]);
        if (a0) {
          let f = finsFusion.find((o) => o.cle === e.id);
          if (!f) { f = { cle: e.id }; finsFusion.push(f); if (finsFusion.length > 8) finsFusion.shift(); }
          Object.assign(f, { x: a0.cx, y: a0.cy, z: a0.cz, r: a0.r, t: temps });
        }
      }
      // visibilité et taille apparente
      for (const c of liste) {
        if (c && c.id != null && c.profil && !c._fantome) profilsVus.set(c.id, c.profil);
        if (!c || c._absent || c.visible === false) continue;
        const a = affiche.get(c);
        const r = a ? a.r : C.rayon(c);
        const cy = a ? a.cy : c.y + C.demiHauteur(c);
        sphere.center.set(a ? a.cx : c.x, cy, a ? a.cz : c.z); sphere.radius = r * 1.5;
        const vis = frustum.intersectsSphere(sphere);
        const dist = Math.max(0.05, sphere.center.distanceTo(camera.position));
        const px = r * fpx / dist;
        listeTri.push({ c, a, px: vis ? px : -1, cy, r, dist });
      }
      // priorité : la créature suivie / caressée, puis la taille apparente
      const prio = (o) => (o.c.id === cam.cible ? 1e5 : 0) + ((o.c.brosses && o.c.brosses.length) ? 5e4 : 0) + o.px;
      listeTri.sort((a, b) => prio(b) - prio(a));
      const P = [], M = [], Lv = [], H = [];
      for (const o of listeTri) {
        if (o.px < 0) { H.push(o); continue; }
        if (forceLOD) { (forceLOD === 'P' && P.length < 4 ? P : forceLOD === 'L' ? Lv : M).push(o); continue; }
        const seuil = o.c.id === cam.cible || (o.c.brosses && o.c.brosses.length) ? Math.min(60, q.pxP) : q.pxP;
        // vues intimes (refuge, famille, suivre) : les mèches aimées pour les plus proches, même un peu plus petites
        const intime = cam.vue === 'refuge' || cam.vue === 'famille' || cam.vue === 'suivre';
        const maxP = intime ? Math.min(4, q.p + 1) : q.p;
        if ((P.length < maxP || (P.length < 4 && o.c.id === cam.cible)) && o.px >= (intime ? Math.min(seuil, 70) : seuil)) P.push(o);
        else if (o.px >= q.pxM) M.push(o);
        else Lv.push(o);
      }
      const ordre = P.concat(M, Lv, H).slice(0, MAXL);
      // écriture de la texture de données
      donnees.fill(0);
      let nTache = 0;
      const tA = attTache.array, tB = attTache2.array;
      for (let row = 0; row < ordre.length; row++) {
        const o = ordre[row], c = o.c, a = o.a, base = row * TEX * 4;
        let st = etatCreature.get(c.id);
        if (!st) { st = { slots: [{ id: null, n: [0, 0, 1], d: [1, 0, 0], press: 0 }, { id: null, n: [0, 0, 1], d: [1, 0, 0], press: 0 }], yPrec: c.y, vyPrec: 0, inertie: 0, vitPoil: 0, decal: Math.random() * 40 }; etatCreature.set(c.id, st); }
        st.vu = nbImages;
        // inertie du poil à la réception (comme l'ancien module)
        const vy = dt > 0 ? (c.y - st.yPrec) / dt : 0;
        if (st.vyPrec < -0.95 && vy > st.vyPrec * 0.3) st.vitPoil += clamp(-st.vyPrec / 7.8) * 5.4;
        st.vyPrec = vy; st.yPrec = c.y;
        st.vitPoil += (-21 * st.inertie - 4.9 * st.vitPoil) * dt; st.inertie += st.vitPoil * dt;
        const inertie = Number.isFinite(c.inertie) ? c.inertie : st.inertie;
        eCre.set(c.tangage || 0, c.lacet || 0, c.roulis || 0, 'YXZ'); qCre.setFromEuler(eCre);
        C.demiAxes(c, ax);
        let cx = a ? a.cx : c.x, cz = a ? a.cz : c.z; const cy = o.cy, r = o.r;
        if (!c._fantome) { glissementNaissance(c, st); arriveeFusion(c, st); }
        if (st.glisse) { const w = 1 - lisse(0, 0.8, temps - st.glisse.t0); if (w <= 0) st.glisse = null; else { cx += st.glisse.dx * w; cz += st.glisse.dz * w; } }
        brosses(c, st, qCre, ax, cx, cy, cz, dt);
        const D = donnees;
        let rr = r, cyy = cy;
        if (st.grandir) { const w = 1 - lisse(0, 1.6, temps - st.grandir.t0); if (w <= 0) st.grandir = null; else { rr = mix(r, st.grandir.r0, w); cyy = cy + (rr - r) * 0.9; } }
        D[base] = cx; D[base + 1] = cyy; D[base + 2] = cz; D[base + 3] = rr;
        D[base + 4] = qCre.x; D[base + 5] = qCre.y; D[base + 6] = qCre.z; D[base + 7] = qCre.w;
        const f = c.formes || [];
        const attenue = a ? 1 - lisse(0, 0.25, a.type === 0 ? a.phase : 1 - a.phase) : 1;
        for (let i = 1; i < 12; i++) D[base + 8 + (i - 1)] = clamp(+f[i] || 0) * attenue;
        D[base + 19] = clamp(+c.herisse || 0, -1, 1);
        // contacts : ceux de l'esprit, plus le sol sous la créature (léger tassement d'une boule molle)
        const cts = Array.isArray(c.contacts) ? c.contacts : [];
        let nc = 0;
        for (let i = 0; i < cts.length && nc < 4; i++) {
          const pl = contact(cts[i]); if (!pl) continue;
          // deux conventions circulent : n·p + d = 0 (contrat du rendu) et n·p = d (esprit) ; on garde celle qui pose le plan
          // contre le corps (centre à environ un rayon devant le plan). Sinon un sol sous y = 0 écrasait la créature en galette.
          const nl = Math.hypot(pl[0], pl[1], pl[2]) || 1, nx = pl[0] / nl, ny = pl[1] / nl, nz = pl[2] / nl;
          const sc = nx * cx + ny * cy + nz * cz, sA = sc + pl[3], sB = sc - pl[3];
          const dd = Math.abs(sA - 0.9 * r) <= Math.abs(sB - 0.9 * r) ? pl[3] : -pl[3];
          if (sc + dd < 0.25 * r) continue; // plan aberrant (le centre derrière) : ignoré plutôt que tout aplatir
          const o4 = base + 20 + nc * 4; D[o4] = nx; D[o4 + 1] = ny; D[o4 + 2] = nz; D[o4 + 3] = dd; nc++;
        }
        if (nc < 4 && !c.sansSol && !a && !c.enVol) { const o4 = base + 20 + nc * 4; D[o4 + 1] = 1; D[o4 + 3] = -(c.y + 0.0); nc++; }
        const res = c.ressort || [0, 0, 0];
        D[base + 36] = +res[0] || 0; D[base + 37] = +res[1] || 0; D[base + 38] = +res[2] || 0; D[base + 39] = inertie;
        const p = c.profil || {};
        D[base + 40] = +p.shape || 0.4; D[base + 41] = Number.isFinite(p.length) ? p.length : 1; D[base + 42] = Number.isFinite(p.density) ? p.density : 0.9; D[base + 43] = Number.isFinite(p.softness) ? p.softness : 0.7;
        D[base + 44] = Number.isFinite(p.wave) ? p.wave : 0.3; D[base + 45] = Number.isFinite(p.tuft) ? p.tuft : 0.4; D[base + 46] = Number.isFinite(p.gradient) ? p.gradient : 0.5; D[base + 47] = Number.isFinite(p.pattern) ? p.pattern : 0;
        D[base + 48] = Number.isFinite(p.furType) ? p.furType : 1; D[base + 49] = Number.isFinite(p.furOther) ? p.furOther : 1; D[base + 50] = Number.isFinite(p.marking) ? p.marking : 0;
        D[base + 51] = (p.twoTone ? 1 : 0) + (p.twoTexture ? 2 : 0);
        const pel = pelagesDe(c);
        ecrireCouleur(base + 52, p.root, '#5a3a24', clamp(+c.enduit || 0));
        ecrireCouleur(base + 56, p.mid, '#b07a4a', st.decal);
        ecrireCouleur(base + 60, p.tip, '#f2d2a0', pel.length >= 2 ? Math.min(3, pel.length) : 0);
        ecrireCouleur(base + 64, p.otherColor, '#e9d8bd', c.id === selection ? 1 : 0);
        let teinte = c.teinte, tf = Number.isFinite(c.teinteForce) ? c.teinteForce : (c.teinte ? 0.6 : 0);
        if (!teinte && Array.isArray(c.lueur)) { const l = c.lueur; const n = Math.hypot(l[0], l[1], l[2]); if (n > 1e-4) { teinte = [Math.max(0, l[0]) * 8 + 0.02, Math.max(0, l[1]) * 8 + 0.02, Math.max(0, l[2]) * 8 + 0.02]; tf = clamp(n * 12); } }
        ecrireCouleur(base + 68, c.enduitCouleur || c.enduitTeinte || '#b8324a', '#b8324a', clamp(tf));
        ecrireCouleur(base + 72, teinte || '#000000', '#000000', 0);
        const sA = st.slots[0], sB = st.slots[1];
        D[base + 76] = sA.n[0]; D[base + 77] = sA.n[1]; D[base + 78] = sA.n[2]; D[base + 79] = sA.press;
        D[base + 80] = sA.d[0]; D[base + 81] = sA.d[1]; D[base + 82] = sA.d[2]; D[base + 83] = sB.press;
        D[base + 84] = sB.n[0]; D[base + 85] = sB.n[1]; D[base + 86] = sB.n[2];
        D[base + 88] = sB.d[0]; D[base + 89] = sB.d[1]; D[base + 90] = sB.d[2];
        D[base + 120] = Math.max(0, o.px);
        // silhouette à travers la roche : seulement pour qui est derrière le plan de coupe (dans sa niche, son terrier)
        const zPlan = decor && decor.plan && Number.isFinite(decor.plan.z) ? decor.plan.z : (cellulesBoite ? cellulesBoite.z + 0.5 : -1e9);
        D[base + 121] = c.z < zPlan + 0.2 ? 1 : 0;
        if (a) { D[base + 92] = a.e; D[base + 93] = a.j; D[base + 94] = a.phase; D[base + 95] = a.type; }
        else D[base + 92] = -1;
        if (pel.length >= 2) {
          // pelage 1 = premier membre (couleurs du profil remplacées), 2 et 3 = membres suivants
          ecrireCouleur(base + 52, pel[0].root, p.root, clamp(+c.enduit || 0));
          ecrireCouleur(base + 56, pel[0].mid, p.mid, st.decal);
          ecrireCouleur(base + 60, pel[0].tip, p.tip, Math.min(3, pel.length));
          for (let k = 1; k < Math.min(3, pel.length); k++) {
            ecrireCouleur(base + 96 + (k - 1) * 12, pel[k].root, p.root, 0);
            ecrireCouleur(base + 100 + (k - 1) * 12, pel[k].mid, p.mid, 0);
            ecrireCouleur(base + 104 + (k - 1) * 12, pel[k].tip, p.tip, 0);
          }
        }
        // ombre de contact
        if (o.px >= 0 && !a && nTache < MAXL) {
          const haut = Math.max(0, c.y - solSous(c));
          tA[nTache * 4] = c.x; tA[nTache * 4 + 1] = c.y - haut; tA[nTache * 4 + 2] = c.z; tA[nTache * 4 + 3] = r * (1.25 + haut * 0.6);
          tB[nTache * 2] = 0.55 / (1 + haut * 5) * (1 - U.uNuit.value * 0.4); tB[nTache * 2 + 1] = Math.max(ax[0], ax[2]) / Math.max(1e-3, Math.min(ax[0], ax[2]) || 1) > 1.25 ? 1.2 : 1;
          nTache++;
        }
      }
      texDonnees.needsUpdate = true;
      geoTache.instanceCount = nTache; attTache.needsUpdate = true; attTache2.needsUpdate = true;
      // maillages
      for (let i = 0; i < 4; i++) {
        const pr = proches[i], o = P[i];
        pr.peau.visible = pr.meches.visible = !!o;
        if (!o) continue;
        pr.peau.material.uniforms.uRow.value = i; pr.meches.material.uniforms.uRow.value = i;
        let fr = o.c.id === cam.cible || (o.c.brosses && o.c.brosses.length) ? 1 : clamp(o.px / 320, 0.45, 1);
        if (o.a) fr *= 0.6; // pendant une fusion, chaque racine cherche la surface commune : moins de mèches
        pr.meches.userData.compte = Math.floor(q.meches * fr);
        pr.meches.renderOrder = 10 + (4 - i) - o.dist * 0.001; // de l'arrière vers l'avant
        pr.meches.renderOrder = 10 + 1 / (1 + o.dist);
      }
      peauM.material.uniforms.uBase.value = P.length; geoM.instanceCount = M.length;
      coqM.material.uniforms.uBase.value = P.length; coqM.material.uniforms.uCouches.value = q.cm; coqM.material.uniforms.uFrequence.value = q.freq;
      geoMc.instanceCount = M.length * q.cm;
      peauL.material.uniforms.uBase.value = P.length + M.length; geoL.instanceCount = Lv.length;
      coqL.material.uniforms.uBase.value = P.length + M.length; coqL.material.uniforms.uCouches.value = q.cl;
      geoLc.instanceCount = Lv.length * q.cl;
      geoOmbre.instanceCount = ordre.length; matOmbre.uniforms.uBase.value = 0;
      const loin = cam.vue === 'village' || cam.vue === 'coupe' || cam.vue === 'bauge';
      geoSil.instanceCount = silhouettesOn && loin ? P.length + M.length + Lv.length : 0;
      matSil.uniforms.uForce.value = (1 - coupeK) * 0.5;
      return ordre.length;
    }
    function solSous(c) {
      if (decor && typeof decor.hauteur === 'function') { try { const h = decor.hauteur(c.x, c.z); if (Number.isFinite(h) && h <= c.y + 0.02 && c.y - h < 1.5) return h; } catch (e) {} }
      return c.y;
    }

    /* ── Qualité ── */
    function appliquerNiveau(n) {
      if (!NIVEAUX[n]) return;
      niveau = n;
      const q = NIVEAUX[n];
      if (geoMeches.attributes.aRoot.count < q.meches) {
        geoMeches.dispose(); geoMeches = FAB.geometrieMeches(NIVEAUX.fine.meches, 73495);
        for (const p of proches) p.meches.geometry = geoMeches;
      }
      redimensionner();
      if (decor && typeof decor.qualite === 'function') { try { decor.qualite(n); } catch (e) {} }
      RF.emit && RF.emit('rendu:qualite', { niveau: n });
    }
    function qualite(qn) {
      mode = qn === 'auto' || !NIVEAUX[qn] ? 'auto' : qn;
      appliquerNiveau(mode === 'auto' ? (niveauDepart || niveau || 'equilibree') : mode);
      niveauDepart = null;
      stats.length = 0; prochaineMesure = temps + 3;
    }
    // Qualité automatique : durées réelles des images (horloge du navigateur, pas le pas de jeu), médiane et 86ᵉ centile.
    // On descend vite, on remonte prudemment (jamais dans les 20 s qui suivent une descente) ; tout en bas, la résolution
    // baisse encore par paliers (échelle 1 → 0,6) pour garantir une image fluide sur une petite tablette.
    let horloge = 0, bloqueMontee = 0, echelleRes = 1;
    function mesurer() {
      const maintenant = performance.now() / 1000;
      const d = horloge ? maintenant - horloge : 0; horloge = maintenant;
      if (d > 0 && d < 2) stats.push(Math.min(d, 0.5)); // une image très lente compte (onglet caché exclu plus bas)
      if (stats.length > 150) stats.shift();
      if (stats.length >= 12) { const s = stats.slice(-60).sort((a, b) => a - b); dernierIps = 1 / s[Math.floor(s.length / 2)]; }
      if (mode !== 'auto' || temps < prochaineMesure || stats.length < 20 || document.hidden) return;
      const s = stats.slice(-64).sort((a, b) => a - b);
      const med = s[Math.floor(s.length * 0.5)], lent = s[Math.floor(s.length * 0.86)];
      const i = ORDRE.indexOf(niveau);
      if (med > 0.038 || lent > 0.066) {
        if (i > 0) appliquerNiveau(ORDRE[i - 1]);
        else if (echelleRes > 0.62) { echelleRes = Math.max(0.6, echelleRes * 0.85); redimensionner(); }
        bloqueMontee = temps + 20;
      } else if (med < 0.0178 && lent < 0.0215 && temps > 8 && temps > bloqueMontee) {
        if (echelleRes < 1) { echelleRes = Math.min(1, echelleRes / 0.85); redimensionner(); }
        else if (i < ORDRE.length - 1) appliquerNiveau(ORDRE[i + 1]);
      }
      prochaineMesure = temps + 4; stats.length = 0;
    }
    function redimensionner() {
      largeur = Math.max(1, canvas.clientWidth || canvas.width || 1);
      hauteur = Math.max(1, canvas.clientHeight || canvas.height || 1);
      const q = NIVEAUX[niveau];
      const budget = Math.sqrt(q.budget / (largeur * hauteur));
      renderer.setPixelRatio(Math.max(0.4, Math.min(window.devicePixelRatio || 1, q.dpr, budget) * (typeof echelleRes === 'number' ? echelleRes : 1)));
      renderer.setSize(largeur, hauteur, false);
      camera.aspect = largeur / hauteur; camera.updateProjectionMatrix();
    }

    /* ── Image ── */
    let selection = null, avertiAnimer = false, heureForcee = null;
    // L'heure de la lumière : celle du monde, sauf si on la force (essais, aperçus) par m.forcerHeure(h) ou monde.temps.heureForcee
    function heureDuRendu() {
      if (Number.isFinite(heureForcee)) return heureForcee;
      const T = monde && monde.temps;
      if (T && Number.isFinite(T.heureForcee)) return T.heureForcee;
      return T && Number.isFinite(T.heure) ? T.heure : 0.42;
    }
    const chrono = { prep: 0, decor: 0, rendu: 0 };
    function image(dt, m) {
      dt = clamp(+dt || 0, 0, 0.1);
      if (m) monde = m;
      if (contextePerdu) return;
      temps += dt; nbImages++;
      U.uTemps.value = temps;
      if (canvas.clientWidth !== largeur || canvas.clientHeight !== hauteur) redimensionner();
      majCamera(dt);
      majCoupe(dt);
      const heureVue = heureDuRendu();
      majLumiere(heureVue, dt);
      cadrerOmbre();
      if (nbImages % 30 === 2) majEnvironnement();
      if (nbImages % 600 === 0 && profilsVus.size > 800) profilsVus.clear();
      if (monde && monde.selection !== undefined) selection = monde.selection;
      const tp0 = performance.now();
      preparer(dt);
      const tp1 = performance.now();
      if (decor && decor.agres) for (const a of decor.agres) if (typeof a.animer === 'function') { try { a.animer(temps, a.etat || null); } catch (e) {} }
      if (decor && typeof decor.animer === 'function') { try { decor.animer(dt, temps, heureVue); } catch (e) { if (!avertiAnimer) { avertiAnimer = true; console.warn('[rendu] decor.animer', e); } } }
      const tr0 = performance.now();
      renderer.render(scene, camera);
      const tr1 = performance.now();
      chrono.prep = mix(chrono.prep, tp1 - tp0, 0.1); chrono.decor = mix(chrono.decor, tr0 - tp1, 0.1); chrono.rendu = mix(chrono.rendu, tr1 - tr0, 0.1);
      U.uOmbreOn.value = soleil.castShadow && soleil.shadow.map ? 1 : 0;
      if (soleil.shadow.map && soleil.shadow.map.depthTexture) { U.uOmbreCarte.value = soleil.shadow.map.depthTexture; U.uOmbreMat.value.copy(soleil.shadow.matrix); }
      else U.uOmbreCarte.value = null;
      // nettoyage des états de créatures disparues
      if (nbImages % 300 === 0) for (const [id, st] of etatCreature) if (nbImages - st.vu > 300) etatCreature.delete(id);
      mesurer();
    }

    /* ── Sélection au doigt et projections ── */
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    function rayonDepuis(x, y) {
      ndc.set((x / largeur) * 2 - 1, 1 - (y / hauteur) * 2);
      ray.setFromCamera(ndc, camera);
      return ray.ray;
    }
    function versEcran(p) {
      tmpV.set(p.x, p.y, p.z).project(camera);
      const vis = tmpV.z < 1 && tmpV.z > -1 && Math.abs(tmpV.x) < 1.15 && Math.abs(tmpV.y) < 1.15;
      return { x: (tmpV.x + 1) / 2 * largeur, y: (1 - tmpV.y) / 2 * hauteur, visible: vis };
    }
    function taillePx(c) {
      const d = Math.max(0.05, tmpV.set(c.x, c.y + C.demiHauteur(c), c.z).distanceTo(camera.position));
      return C.rayon(c) * focalePx() / d;
    }
    function choisir(x, y) {
      const r = rayonDepuis(x, y);
      let best = null, bt = Infinity;
      const q4 = [0, 0, 0, 1];
      if (monde && monde.creatures) for (const c of monde.creatures) {
        if (!c || c._absent || c.visible === false) continue;
        eCre.set(c.tangage || 0, c.lacet || 0, c.roulis || 0, 'YXZ'); qCre.setFromEuler(eCre);
        q4[0] = qCre.x; q4[1] = qCre.y; q4[2] = qCre.z; q4[3] = qCre.w;
        C.demiAxes(c, ax);
        // marge : le poil, et un doigt d'enfant pour les petites créatures lointaines
        const cy = c.y + C.demiHauteur(c);
        const px = taillePx(c);
        const marge = 1.18 + Math.max(0, (22 - px) / 22) * 1.2;
        const h = C.toucheEllipsoide(r.origin, r.direction, c.x, cy, c.z, q4, ax, marge);
        if (h && h.t < bt) { bt = h.t; best = { c, h, cy }; }
      }
      if (best) {
        const p = r.at(best.h.t, new THREE.Vector3());
        return { creature: best.c.id, point: { x: p.x, y: p.y, z: p.z }, local: best.h.local };
      }
      // agrès et sources : proximité à l'écran des ancres
      let proche = null, dmin = 38;
      const tester = (pos, res) => { if (!pos) return; const e = versEcran(pos); if (!e.visible) return; const d = Math.hypot(e.x - x, e.y - y); if (d < dmin) { dmin = d; proche = res; } };
      if (decor) {
        for (const a of decor.agres || []) for (const an of a.ancres || []) tester(an, { agres: a.id });
        for (const s of decor.sources || []) tester(s.pos, { source: s.id });
      }
      if (proche) return proche;
      // sol : le décor (rayon contre ses maillages), sinon la hauteur, sinon y = 0
      if (decor && decor.racine) {
        ray.layers.set(0);
        const hits = ray.intersectObject(decor.racine, true);
        for (const h of hits) {
          const o = h.object;
          if (!o.visible || (o.material && o.material.transparent && o.material.opacity < 0.2) || (decor.ciel && o === decor.ciel.mesh)) continue;
          const sol = { x: h.point.x, y: h.point.y, z: h.point.z };
          // les décors marquent leurs objets : userData.sources[instanceId], userData.agres, userData.bauge
          for (let q = o; q && q !== decor.racine.parent; q = q.parent) {
            const u = q.userData || {};
            if (u.sources && h.instanceId != null && u.sources[h.instanceId] != null) return { source: u.sources[h.instanceId], sol };
            if (u.source != null) return { source: u.source, sol };
            if (u.agres != null) return { agres: u.agres, sol };
            if (u.bauge) return { sol, bauge: true };
          }
          return { sol };
        }
      }
      if (decor && typeof decor.hauteur === 'function') {
        let t = 0, pas = 0.25, prec = null;
        for (let i = 0; i < 400; i++) {
          const p = r.at(t, tmpV); let hgt = 0; try { hgt = decor.hauteur(p.x, p.z) || 0; } catch (e) {}
          if (p.y <= hgt) { if (prec != null) { const tt = mix(t - pas, t, 0.5); const pp = r.at(tt, tmpV2); return { sol: { x: pp.x, y: hgt, z: pp.z } }; } return { sol: { x: p.x, y: hgt, z: p.z } }; }
          prec = t; t += pas; pas *= 1.02;
        }
      }
      const p = r.intersectPlane(plan, tmpV);
      return p ? { sol: { x: p.x, y: 0, z: p.z } } : null;
    }

    /* ── Commandes de vue ── */
    function versLesCreatures() {
      if (!monde || !monde.creatures || !monde.creatures.length) return null;
      const xs = [], zs = [];
      for (const c of monde.creatures) { if (!c || c._absent) continue; if (decor && decor.plan && c.z < decor.plan.z) continue; xs.push(c.x); zs.push(c.z); }
      if (!xs.length) return null;
      xs.sort((a, b) => a - b); zs.sort((a, b) => a - b);
      const sug = decor && decor.cameras && decor.cameras.village && decor.cameras.village.cible;
      const x = clamp(xs[xs.length >> 1], bornes.x0, bornes.x1), z = zs[zs.length >> 1];
      return { x, y: sug ? sug.y : 0.5, z: sug ? mix(sug.z, z, 0.5) : z };
    }
    function vue(nom, o) {
      o = o || {};
      if (nom === 'village' && !o.position) auto.ok = false;
      if (!['village', 'coupe', 'famille', 'suivre', 'bauge', 'refuge'].includes(nom)) nom = 'village';
      if (nom !== cam.vue || o.pres) cam.zoom = o.pres ? 0.5 : 1; // pres : tout près (caresser, écouter)
      cam.vue = nom; cam.cible = o.cible != null ? o.cible : (nom === 'suivre' || nom === 'famille' ? cam.cible : null);
      cam.cellule = o.cellule != null ? o.cellule : null; cam.position = o.position || null;
      if (nom === 'village' && !o.position) cam.position = null;
    }
    function deplacer(dx, dy) {
      const echelle = (cam.d * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * 2) / hauteur;
      if (cam.vue === 'suivre' || cam.vue === 'famille' || cam.vue === 'refuge') {
        // en vue rapprochée, on tourne doucement autour (l'enfant regarde de côté)
        cam.clacet = clamp(cam.clacet - dx * 0.006, -1.1, 1.1); cam.ctangage = clamp(cam.ctangage + dy * 0.004, 0.02, 1.1);
        return;
      }
      const base = cam.position ? { x: cam.position.x, y: cam.position.y, z: cam.position.z } : { x: cam.ct.x, y: cam.ct.y, z: cam.ct.z };
      base.x = clamp(base.x - dx * echelle, bornes.x0, bornes.x1);
      if (cam.vue === 'coupe') base.y = clamp(base.y + dy * echelle, -1, bornes.y1);
      else base.z = clamp(base.z - dy * echelle / Math.max(0.35, Math.sin(cam.tangage + 0.4)), bornes.z0, bornes.z1);
      cam.position = base;
    }
    function zoomer(rapport) {
      const lim = cam.vue === 'village' ? [0.22, 1.5] : [0.4, 2.2];
      cam.zoom = clamp(cam.zoom * (rapport || 1), lim[0], lim[1]);
    }
    function photo() {
      renderer.render(scene, camera);
      try { return canvas.toDataURL('image/png'); } catch (e) { return null; }
    }
    function detruire() {
      renderer.dispose();
      for (const g of [geoP, geoM, geoMc, geoL, geoLc, geoOmbre, geoSil, geoMeches, geoTache]) g.dispose();
    }

    if (opts.qualite) qualite(opts.qualite); else qualite('auto');
    redimensionner();

    return {
      nom: 'three.js ' + THREE.REVISION + ' · fourrure à trois niveaux',
      renderer, scene, camera, lumiere: { soleil, ciel, lueurs }, uniformes: U,
      chargerDecor, image, vue, deplacer, zoomer, choisir, versEcran, taillePx, redimensionner, qualite, photo, detruire,
      tourner(dx) { cam.clacet = clamp(cam.clacet - dx * 0.006, -1.1, 1.1); },
      // pour le son : le point du sol au centre de l'image et la demi-largeur vue
      ecoute() { return { x: cam.t.x, z: cam.t.z, y: cam.t.y, rayon: cam.d * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * Math.max(1, camera.aspect) }; },
      reglages(o) { if (o && 'mouvementReduit' in o) mouvementReduit = !!o.mouvementReduit; },
      silhouettes(b) { silhouettesOn = !!b; },
      niveauDetail(x) { forceLOD = x || null; },
      forcerHeure(h) { heureForcee = Number.isFinite(h) ? ((h % 1) + 1) % 1 : null; expoAuto = 1; envNuit = -1; }, // essai : 'P' | 'M' | 'L' | null
      coupe(k) { coupeForcee = k == null ? null : clamp(k); },
      selectionner(id) { selection = id; },
      mesures() {
        const i = renderer.info.render;
        return { ips: Math.round(dernierIps * 10) / 10, qualite: mode, niveau, appels: i.calls, triangles: i.triangles, creatures: listeTri.length, coupe: coupeK, vue: cam.vue, eclairement: +eclairement.toFixed(2), expo: +renderer.toneMappingExposure.toFixed(2),
          ms: { creatures: +chrono.prep.toFixed(2), decor: +chrono.decor.toFixed(2), rendu: +chrono.rendu.toFixed(2) }, echelle: echelleRes };
      },
      get vueActuelle() { return cam.vue; },
    };
  }

  RF.rendu = { creer, NIVEAUX };
})();

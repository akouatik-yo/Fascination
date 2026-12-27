/* Astéria — Hélios, le Soleil vivant : la scène (plongée dans le Soleil) et la surface vivante du Soleil du système solaire.
   Moteur d'Hélios (atelier, licence MIT, voir LICENCE-helios-MIT.txt), repris et adapté au contrat de rendu d'Astéria :
   le moteur d'Astéria fournit le rendu (WebGLRenderer unique) et la cible de sortie, les gestes, la qualité adaptative,
   l'exposition et les éclats ; Hélios garde sa photosphère, sa couronne, ses protubérances, sa coupe et son halo.
   Three.js (THREE) et Astronomy Engine (Astronomy) sont ceux d'Astéria : rien n'est embarqué en double.
   Un seul nom de premier niveau : SOLEIL = { SceneSoleil, materiauSoleil, orientation }. */
const SOLEIL = (() => {
  const GLSL = SOLEIL_GLSL;
  const {
    PHOTO_V: PHOTOSPHERE_VERT, PHOTO_F: PHOTOSPHERE_FRAG, PAROI_V: INTERIOR_WALL_VERT, PAROI_F: INTERIOR_WALL_FRAG,
    COEUR_V: CORE_VERT, COEUR_F: CORE_FRAG, AURA_V: CORE_AURA_VERT, AURA_F: CORE_AURA_FRAG,
    FUSION_V: FUSION_SPARKS_VERT, FUSION_F: FUSION_SPARKS_FRAG, PHOTON_V: PHOTON_WALK_VERT, PHOTON_F: PHOTON_WALK_FRAG,
    NOEUD_V: PHOTON_NODE_VERT, NOEUD_F: PHOTON_NODE_FRAG, CONV_V: CONVECTION_STREAM_VERT, CONV_F: CONVECTION_STREAM_FRAG,
    GRAINE_V: CONVECTION_SEED_VERT, GRAINE_F: CONVECTION_SEED_FRAG, SPICULE_V: SPICULES_VERT, SPICULE_F: SPICULES_FRAG,
    PROTUB_V: PROMINENCE_VERT, PROTUB_F: PROMINENCE_FRAG, COURONNE_V: CORONA_VERT, COURONNE_F: CORONA_FRAG,
    PARTICULES_V: PARTICLES_VERT, PARTICULES_F: PARTICLES_FRAG, QUAD_V: QUAD_VERT, SEUIL_F: BRIGHT_PASS_FRAG,
    FLOU_F: BLUR_FRAG, COMPOSE_F: COMPOSITE_FRAG,
  } = GLSL;
  const {
    DEG2RAD, latLonToVec3, ACTIVE_REGIONS, CUT_HALF_ANGLE_RAD, R_TACHOCLINE, INTERIOR_LAYERS, SPECTRAL_MODES,
    buildProminenceGeometry, buildSolarPlasmaParticles, buildCutWallsGeometry, buildDetachedWedgeSurfaceGeometry,
    buildCoreCapGeometry, buildCoreFusionParticles, buildRadiativePhotonWalks, buildConvectiveFlowStreams, R_CORE,
  } = SOLEIL_DONNEES;

  // toutes les matières du Soleil lisent le même volume de bruit
  const matiere = (o) => { (o.uniforms ||= {}).uBruit3 = GLSL.bruit(); return new THREE.ShaderMaterial(o); };

  /* Plage du zoom : 0 = couronne large, 1 = globe plein cadre, jusqu'à ZMAX = gros plan rasant jusqu'aux granules. */
  const ZMAX = 1.5;
  const DIST_RASANT = 1.17;

  /* Les trois cartes (granulation, couronne, fibres de plasma), partagées par la surface du système solaire et la plongée. */
  const cartes = { granulation: null, couronne: null, plasma: null };
  function chargerCarte(url, repeat) {
    const tex = new THREE.TextureLoader().load(url);
    tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  function textures() {
    if (!cartes.granulation) {
      cartes.granulation = chargerCarte(IMG_SOLEIL_GRANULATION, true);
      cartes.couronne = chargerCarte(IMG_SOLEIL_COURONNE, false);
      cartes.plasma = chargerCarte(IMG_SOLEIL_PLASMA, true);
    }
    return cartes;
  }

  /* Orientation du Soleil vu de la Terre à une date (Meeus, « Calculs astronomiques », ch. 29) : angle de position
     de l'axe P, latitude B0 et longitude L0 (Carrington) du centre du disque, en radians ; distance en UA. */
  function orientation(date) {
    const rad = Math.PI / 180;
    const o = { P: 0, B0: 0, L0: 0, ua: 1 };
    try {
      const t = Astronomy.MakeTime(date);
      const jd = t.ut + 2451545.0;
      const lam = Astronomy.SunPosition(t).elon * rad; // longitude écliptique apparente du Soleil
      const T = t.ut / 36525;
      const eps = (23.4392911 - 0.0130042 * T) * rad;
      const I = 7.25 * rad;
      const K = (73.6667 + (1.3958333 * (jd - 2396758)) / 36525) * rad;
      const theta = ((jd - 2398220) * 360) / 25.38;
      const x = Math.atan(-Math.cos(lam) * Math.tan(eps));
      const y = Math.atan(-Math.cos(lam - K) * Math.tan(I));
      o.P = x + y;
      o.B0 = Math.asin(Math.sin(lam - K) * Math.sin(I));
      const eta = Math.atan2(-Math.sin(lam - K) * Math.cos(I), -Math.cos(lam - K));
      o.L0 = ((((eta / rad - theta) % 360) + 360) % 360) * rad;
      o.ua = Astronomy.GeoVector(Astronomy.Body.Sun, t, false).Length();
    } catch (e) {}
    return o;
  }

  /* Sortie 8 bits du Soleil du système solaire (le moteur d'Astéria n'a pas de halo ni d'ACES pour cette scène) :
     exposition, ACES (Narkowicz), gamma. Les nuanceurs d'Hélios déposent de la lumière HDR. */
  const SORTIE_8BITS = `
uniform float uEblouir;
vec3 solSortie(vec3 c) {
  c *= 0.74;
  c = mix(c, c * vec3(1.05, 0.56, 0.4) + vec3(0.10, 0.03, 0.0), uEblouir);
  vec3 m = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  return pow(max(m, vec3(1e-5)), vec3(1.0 / 2.2)) * step(0.0005, max(m.r, max(m.g, m.b)));
}
`;
  /* Matériau de la surface vivante du Soleil dans le système solaire : la photosphère d'Hélios (granulation, taches,
     limbe, frange chromosphérique), fermée (pas de coupe), lumière visible. Le repère local suit la rotation du maillage. */
  function materiauSoleil(date) {
    const tex = textures();
    const spotPosRad = [], spotMeta = [];
    for (let i = 0; i < 8; i++) {
      const ar = ACTIVE_REGIONS[i];
      const v = latLonToVec3(ar.lat, ar.lon, 1.0).normalize();
      spotPosRad.push(new THREE.Vector4(v.x, v.y, v.z, ar.radius));
      spotMeta.push(new THREE.Vector4(ar.strength, ar.tiltDeg * DEG2RAD, ar.pairSpanDeg * DEG2RAD, -1));
    }
    const frag = SORTIE_8BITS + PHOTOSPHERE_FRAG.replace(
      'gl_FragColor = vec4(max(col, vec3(0.0)), alpha);',
      'gl_FragColor = vec4(solSortie(max(col, vec3(0.0))), alpha);',
    );
    const mat = matiere({
      vertexShader: PHOTOSPHERE_VERT,
      fragmentShader: frag,
      uniforms: {
        uGranulationMap: { value: tex.granulation },
        uTime: { value: 0 },
        uMode: { value: 0 },
        uZoom: { value: 0.55 },
        uEblouir: { value: 0 },
        uActivity: { value: 1.0 },
        uEruptions: { value: new THREE.Vector3() },
        uFlareWaves: { value: new THREE.Vector3() },
        uInvSunRot: { value: new THREE.Matrix3() },
        uCutProgress: { value: 0 },
        uCutAzimuth: { value: 0 },
        uIsWedge: { value: 0 },
        uWedgeDissolve: { value: 0 },
        uHighlightLayer: { value: 0 },
        uSpotPosRad: { value: spotPosRad },
        uSpotMeta: { value: spotMeta },
      },
    });
    const inv = new THREE.Matrix4();
    mat.userData.reperer = (mesh) => {
      mesh.onBeforeRender = () => {
        mesh.updateWorldMatrix(true, false);
        inv.copy(mesh.matrixWorld).invert();
        mat.uniforms.uInvSunRot.value.setFromMatrix4(inv);
      };
    };
    return mat;
  }

  const ANCHOR_DEFS = [
    { id: 'photosphere', nom: 'Surface', local: new THREE.Vector3(0.992 * Math.cos(1.14) * Math.sin(-CUT_HALF_ANGLE_RAD), 0.992 * Math.sin(1.14), 0.992 * Math.cos(1.14) * Math.cos(-CUT_HALF_ANGLE_RAD)) },
    { id: 'radiative', nom: 'Radiative', local: new THREE.Vector3(0.51 * Math.cos(0.92) * Math.sin(CUT_HALF_ANGLE_RAD), 0.51 * Math.sin(0.92), 0.51 * Math.cos(0.92) * Math.cos(CUT_HALF_ANGLE_RAD)) },
    { id: 'tachocline', nom: 'Tachocline', local: new THREE.Vector3(R_TACHOCLINE * Math.cos(0.48) * Math.sin(CUT_HALF_ANGLE_RAD), R_TACHOCLINE * Math.sin(0.48), R_TACHOCLINE * Math.cos(0.48) * Math.cos(CUT_HALF_ANGLE_RAD)) },
    { id: 'core', nom: 'Cœur', local: new THREE.Vector3(0.03, 0.115, 0.22) },
    { id: 'convective', nom: 'Convective', local: new THREE.Vector3(0.86 * Math.sin(0.36), 0.008, 0.86 * Math.cos(0.36)) },
  ];
  const CUT_BISECTOR = new THREE.Vector3(0.0, 0.52, 0.85).normalize();
  const WEDGE_EXTRACT_DIR = new THREE.Vector3(0.56, 0.56, 0.61).normalize();

  class SceneSoleil {
    dprMultiplier = 1;
    sonEclat = 0;
    enTransition = false;
    factory = { setQuality: (q) => this.reglerQualite(q), dispose() {} };
    settings = {
      mode: 'natural', playing: true, zoom: 0.34, exposure: 1.0, speed: 1.0, activity: 1.08, showReticle: false,
      quality: 'balanced', cutTarget: 0, showInteriorGuide: false, showInteriorFlows: true, selectedLayer: 'overview',
    };
    constructor() {
      this.currentQuality = 'balanced';
      this.currentModeVal = 0;
      this.useHDR = true;
      this.date = new Date();
      this.ori = orientation(this.date);
      this.oriT = 0;
      this.width = 1;
      this.height = 1;
      this.orbitTheta = 0.0;
      this.orbitPhi = this.ori.B0;
      this.velTheta = 0;
      this.velPhi = 0;
      this.guidedTheta = null;
      this.guidedPhi = null;
      this.holding = false;
      this.currentZoom = 0.34;
      this.targetZoom = 0.34;
      this.idleSeconds = 0;
      this.simTime = 0;
      this.realTime = 0;
      this.cutLinear = 0;
      this.cutProgress = 0;
      this.cutTarget = 0;
      this.cutFastTrack = false;
      this.cutAzimuth = 0.14;
      this.flowOpacity = 1.0;
      this.smoothAutoExposure = 0.74;
      this.eruptDirsLocal = [latLonToVec3(-11, 87, 1).normalize(), latLonToVec3(20, -84, 1).normalize(), latLonToVec3(14, -26, 1).normalize()];
      this.eruptionSlots = [
        { phase: 0, active: false, duration: 15.5, peak: 0.92, cooldown: 5.5, value: 0.14, waveProgress: 0 },
        { phase: 0, active: false, duration: 17.0, peak: 0.85, cooldown: 21.0, value: 0.08, waveProgress: 0 },
        { phase: 0, active: false, duration: 13.5, peak: 0.88, cooldown: 34.0, value: 0.04, waveProgress: 0 },
      ];
      this.lastTapTime = 0;
      this.lastTapX = 0;
      this.lastTapY = 0;
      this.tmpMat3 = new THREE.Matrix3();
      this.tmpMat4 = new THREE.Matrix4();
      this.tmpRight = new THREE.Vector3();
      this.tmpUp = new THREE.Vector3();
      this.tmpFwd = new THREE.Vector3();
      this.tmpVec = new THREE.Vector3();
      this.tmpVec2 = new THREE.Vector3();
      this.tmpVec3 = new THREE.Vector3();
      this.tmpSunQuat = new THREE.Quaternion();
      this.tmpCutQuat = new THREE.Quaternion();
      this.tmpCamLocal = new THREE.Vector3();
      this.tmpAnchorWp = new THREE.Vector3();
      this.tmpEruptVec = new THREE.Vector3();
      this.tmpWaveVec = new THREE.Vector3();
      this.frame = 0;
      this.jours = 0;
      this.autoRotationAngle = 0;
      this.lastTele = 0;
      this.tele = null;
      this.minuteurArrivee = 0;
    }
    reglerQualite(q) {
      const prochaine = q === 'tablet' ? 'eco' : q === 'high' ? 'ultra' : 'balanced';
      if (prochaine === this.currentQuality) return;
      this.currentQuality = prochaine;
      this.settings.quality = prochaine;
      if (this.photosphereMesh) {
        const segs = prochaine === 'ultra' ? 120 : prochaine === 'balanced' ? 88 : 64;
        this.photosphereMesh.geometry.dispose();
        this.photosphereMesh.geometry = new THREE.SphereGeometry(1.0, segs, segs);
        this.buildDynamicMeshes(prochaine);
        this.sceneRT && this.allocateRenderTargets(this.sceneRT.width, this.sceneRT.height);
      }
    }
    init(renderer, w, h) {
      this.renderer = renderer;
      this.width = Math.max(1, w);
      this.height = Math.max(1, h);
      const gl = renderer.getContext();
      this.useHDR = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
      const tex = textures();
      this.texGranulation = tex.granulation;
      this.texCorona = tex.couronne;
      this.texPlasma = tex.plasma;
      this.initScene();
      this.initPostProcessing();
      this.construireRepères();
      this.resize(w, h);
      this.resetView(true);
    }
    resize(w, h) {
      this.width = Math.max(1, w);
      this.height = Math.max(1, h);
      if (this.camera) {
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
      }
    }
    /* ── les repères en SVG (axe N/S, Terre à l'échelle, étiquettes des couches) posés sur la scène ── */
    construireRepères() {
      const el = document.createElement('div');
      el.className = 'labels';
      el.style.position = 'absolute';
      el.innerHTML =
        '<svg width="100%" height="100%" style="position:absolute;inset:0;overflow:visible;font:600 11px/1 var(--police-texte,system-ui)">' +
        '<g id="sol-ret" opacity="0">' +
        '<line id="sol-axe" stroke="#f3d9a4" stroke-opacity=".55" stroke-width="1" stroke-dasharray="2 5"/>' +
        '<text id="sol-n" fill="#f3d9a4" text-anchor="middle">N</text><text id="sol-s" fill="#f3d9a4" fill-opacity=".7" text-anchor="middle">S</text>' +
        '<circle id="sol-terre" r="1.6" fill="#7fc8ff"/><line id="sol-terre-l" stroke="#7fc8ff" stroke-opacity=".6"/>' +
        '<text id="sol-terre-t" fill="#cfe9ff" text-anchor="start"></text></g>' +
        '<g id="sol-pins"></g></svg>';
      this.el = el;
      this.svgPoles = el.querySelector('#sol-ret');
      this.svgAxe = el.querySelector('#sol-axe');
      this.svgN = el.querySelector('#sol-n');
      this.svgS = el.querySelector('#sol-s');
      this.svgTerre = el.querySelector('#sol-terre');
      this.svgTerreL = el.querySelector('#sol-terre-l');
      this.svgTerreT = el.querySelector('#sol-terre-t');
      const pins = el.querySelector('#sol-pins');
      this.pins = ANCHOR_DEFS.map((d, i) => {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('opacity', '0');
        g.innerHTML =
          '<circle r="10" fill="#10161f" fill-opacity=".72" stroke="#f3d9a4" stroke-width="1.2"/>' +
          '<text y="4" text-anchor="middle" fill="#fbe8c0">' + (ANCHOR_DEFS.length === 5 ? ['5', '2', '3', '1', '4'][i] : i + 1) + '</text>' +
          '<text class="nom" y="4" fill="#fbe8c0" style="paint-order:stroke;stroke:#000;stroke-width:3px">' + d.nom + '</text>';
        pins.appendChild(g);
        return g;
      });
      document.getElementById('stage')?.append(el);
    }
    modeToIndex(mode) {
        return SPECTRAL_MODES.find((m) => m.id === mode)?.shaderIndex ?? 0;
    }
    layerToShaderHighlight(layer, guideOpen) {
        if (!guideOpen)
            return 0;
        const found = INTERIOR_LAYERS.find((l) => l.id === layer);
        return found ? found.shaderHighlightIndex : 0;
    }
    createPhotosphereMaterial(spotPosRad, spotMeta, isWedge) {
        return matiere({
            vertexShader: PHOTOSPHERE_VERT,
            fragmentShader: PHOTOSPHERE_FRAG,
            uniforms: {
                uGranulationMap: { value: this.texGranulation },
                uTime: { value: 0 },
                uMode: { value: this.currentModeVal },
                uZoom: { value: this.currentZoom },
                uActivity: { value: this.settings.activity },
                uEruptions: { value: new THREE.Vector3() },
                uFlareWaves: { value: new THREE.Vector3() },
                uInvSunRot: { value: new THREE.Matrix3() },
                uCutProgress: { value: 0 },
                uCutAzimuth: { value: this.cutAzimuth },
                uIsWedge: { value: isWedge ? 1.0 : 0.0 },
                uWedgeDissolve: { value: 0 },
                uHighlightLayer: { value: 0 },
                uSpotPosRad: { value: spotPosRad },
                uSpotMeta: { value: spotMeta },
            },
            transparent: isWedge,
            depthWrite: true,
            depthTest: true,
            side: THREE.FrontSide,
        });
    }
    createInteriorWallMaterial(isCap) {
        return matiere({
            vertexShader: INTERIOR_WALL_VERT,
            fragmentShader: INTERIOR_WALL_FRAG,
            uniforms: {
                uGranulationMap: { value: this.texGranulation },
                uTime: { value: 0 },
                uMode: { value: this.currentModeVal },
                uZoom: { value: this.currentZoom },
                uActivity: { value: this.settings.activity },
                uCutProgress: { value: 0 },
                uCutAzimuth: { value: this.cutAzimuth },
                uHighlightLayer: { value: 0 },
                uIsCap: { value: isCap ? 1.0 : 0.0 },
                uWedgeDissolve: { value: 0 },
            },
            transparent: isCap,
            depthWrite: true,
            depthTest: true,
            side: THREE.FrontSide,
        });
    }
    initScene() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(36, 1, 0.02, 80);
        // 2. Couronne d'éclipse & jets dipolaires
        const coronaGeo = new THREE.PlaneGeometry(7.6, 7.6);
        this.coronaMat = matiere({
            vertexShader: CORONA_VERT,
            fragmentShader: CORONA_FRAG,
            uniforms: {
                uCoronaMap: { value: this.texCorona },
                uTime: { value: 0 },
                uMode: { value: this.currentModeVal },
                uActivity: { value: this.settings.activity },
                uPoleAngle: { value: 0 },
                uPoleTilt: { value: 0 },
                uEruptions: { value: new THREE.Vector3() },
                uEruptScreenDir0: { value: new THREE.Vector2(1, -0.2) },
                uEruptScreenDir1: { value: new THREE.Vector2(-1, 0.35) },
                uCutGlow: { value: 0 },
                uCutScreenDir: { value: new THREE.Vector2(0.4, 0.5) },
            },
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
        });
        this.coronaMesh = new THREE.Mesh(coronaGeo, this.coronaMat);
        this.coronaMesh.renderOrder = 0;
        this.scene.add(this.coronaMesh);
        // 3. Pivot héliographique incliné (7.25°) + groupe de rotation solaire
        this.sunPivot = new THREE.Group();
        this.sunPivot.rotation.z = -7.25 * DEG2RAD;
        this.scene.add(this.sunPivot);
        this.sunGroup = new THREE.Group();
        this.sunPivot.add(this.sunGroup);
        // Sous-groupe de la coupe (pivoté à cutAzimuth pour s'ouvrir face à l'utilisateur !)
        this.cutGroup = new THREE.Group();
        this.cutGroup.rotation.y = this.cutAzimuth;
        this.cutGroup.visible = false;
        this.sunGroup.add(this.cutGroup);
        this.wedgeGroup = new THREE.Group();
        this.wedgeGroup.visible = false;
        this.cutGroup.add(this.wedgeGroup);
        // Régions actives partagées (globe + quartier détaché)
        const spotPosRad = [];
        const spotMeta = [];
        for (let i = 0; i < 8; i++) {
            const ar = ACTIVE_REGIONS[i];
            const v = latLonToVec3(ar.lat, ar.lon, 1.0).normalize();
            spotPosRad.push(new THREE.Vector4(v.x, v.y, v.z, ar.radius));
            spotMeta.push(new THREE.Vector4(ar.strength, ar.tiltDeg * DEG2RAD, ar.pairSpanDeg * DEG2RAD, ar.eruptiveIndex ?? -1));
        }
        // 4. Photosphère principale
        const segs = this.currentQuality === 'ultra' ? 120 : this.currentQuality === 'balanced' ? 88 : 64;
        this.photosphereMat = this.createPhotosphereMaterial(spotPosRad, spotMeta, false);
        this.photosphereMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, segs, segs), this.photosphereMat);
        this.photosphereMesh.renderOrder = 1;
        this.sunGroup.add(this.photosphereMesh);
        // Matériaux internes de la coupe
        this.cutWallsMat = this.createInteriorWallMaterial(false);
        this.wedgeSurfaceMat = this.createPhotosphereMaterial(spotPosRad, spotMeta, true);
        this.wedgeCapsMat = this.createInteriorWallMaterial(true);
        this.coreMat = matiere({
            vertexShader: CORE_VERT,
            fragmentShader: CORE_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uActivity: { value: this.settings.activity },
                uCutProgress: { value: 0 },
                uHighlightLayer: { value: 0 },
            },
            depthWrite: true,
            depthTest: true,
            side: THREE.FrontSide,
        });
        this.coreAuraMat = matiere({
            vertexShader: CORE_AURA_VERT,
            fragmentShader: CORE_AURA_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uCutProgress: { value: 0 },
                uHighlightLayer: { value: 0 },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
        });
        this.fusionSparksMat = matiere({
            vertexShader: FUSION_SPARKS_VERT,
            fragmentShader: FUSION_SPARKS_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: 1 },
                uCutProgress: { value: 0 },
                uFlowOpacity: { value: this.flowOpacity },
                uHighlightLayer: { value: 0 },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
        });
        this.photonLinesMat = matiere({
            vertexShader: PHOTON_WALK_VERT,
            fragmentShader: PHOTON_WALK_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uCutProgress: { value: 0 },
                uFlowOpacity: { value: this.flowOpacity },
                uHighlightLayer: { value: 0 },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
        });
        this.photonNodesMat = matiere({
            vertexShader: PHOTON_NODE_VERT,
            fragmentShader: PHOTON_NODE_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: 1 },
                uCutProgress: { value: 0 },
                uFlowOpacity: { value: this.flowOpacity },
                uHighlightLayer: { value: 0 },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
        });
        this.convLinesMat = matiere({
            vertexShader: CONVECTION_STREAM_VERT,
            fragmentShader: CONVECTION_STREAM_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uCutProgress: { value: 0 },
                uFlowOpacity: { value: this.flowOpacity },
                uHighlightLayer: { value: 0 },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
        });
        this.convSeedsMat = matiere({
            vertexShader: CONVECTION_SEED_VERT,
            fragmentShader: CONVECTION_SEED_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uPixelRatio: { value: 1 },
                uCutProgress: { value: 0 },
                uFlowOpacity: { value: this.flowOpacity },
                uHighlightLayer: { value: 0 },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
        });
        // 5. Anneau rasant de spicules (masqué sur l'angle de la cavité)
        this.spiculeMat = matiere({
            vertexShader: SPICULES_VERT,
            fragmentShader: SPICULES_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uMode: { value: this.currentModeVal },
                uActivity: { value: this.settings.activity },
                uCamRight: { value: new THREE.Vector3(1, 0, 0) },
                uCamUp: { value: new THREE.Vector3(0, 1, 0) },
                uInvSunRot: { value: new THREE.Matrix3() },
                uEruptions: { value: new THREE.Vector3() },
                uEruptDirs: { value: this.eruptDirsLocal },
                uCutProgress: { value: 0 },
                uCutAzimuth: { value: this.cutAzimuth },
            },
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
        });
        this.spiculeMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), this.spiculeMat);
        this.spiculeMesh.renderOrder = 2;
        this.scene.add(this.spiculeMesh);
        // 6. Protubérances 3D & particules de pluie coronale / vent solaire
        this.prominenceMat = matiere({
            vertexShader: PROMINENCE_VERT,
            fragmentShader: PROMINENCE_FRAG,
            uniforms: {
                uPlasmaStrandsMap: { value: this.texPlasma },
                uTime: { value: 0 },
                uMode: { value: this.currentModeVal },
                uActivity: { value: this.settings.activity },
                uEruptions: { value: new THREE.Vector3() },
                uCutProgress: { value: 0 },
                uCutAzimuth: { value: this.cutAzimuth },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
        });
        this.particlesMat = matiere({
            vertexShader: PARTICLES_VERT,
            fragmentShader: PARTICLES_FRAG,
            uniforms: {
                uTime: { value: 0 },
                uMode: { value: this.currentModeVal },
                uPixelRatio: { value: 1 },
                uActivity: { value: this.settings.activity },
                uEruptions: { value: new THREE.Vector3() },
                uCutProgress: { value: 0 },
                uCutAzimuth: { value: this.cutAzimuth },
            },
            transparent: true,
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
        });
        this.buildDynamicMeshes(this.currentQuality);
    }
    buildDynamicMeshes(quality) {
        // Nettoyage si reconstruction lors d'un changement de qualité GPU
        const drop = (parent, obj) => {
            if (!obj)
                return;
            parent.remove(obj);
            obj.geometry?.dispose();
        };
        drop(this.sunGroup, this.prominenceMesh);
        drop(this.sunGroup, this.particlesMesh);
        drop(this.cutGroup, this.cutWallsMesh);
        drop(this.cutGroup, this.coreMesh);
        drop(this.cutGroup, this.coreAuraMesh);
        drop(this.cutGroup, this.fusionSparksMesh);
        drop(this.cutGroup, this.photonLinesMesh);
        drop(this.cutGroup, this.photonNodesMesh);
        drop(this.cutGroup, this.convLinesMesh);
        drop(this.cutGroup, this.convSeedsMesh);
        drop(this.wedgeGroup, this.wedgeSurfaceMesh);
        drop(this.wedgeGroup, this.wedgeCapsMesh);
        // Extérieur
        const { geometry: promGeo, curves } = buildProminenceGeometry(quality);
        this.prominenceMesh = new THREE.Mesh(promGeo, this.prominenceMat);
        this.prominenceMesh.renderOrder = 4;
        this.prominenceMesh.frustumCulled = false;
        this.sunGroup.add(this.prominenceMesh);
        this.particlesMesh = new THREE.Points(buildSolarPlasmaParticles(curves, quality), this.particlesMat);
        this.particlesMesh.renderOrder = 4;
        this.particlesMesh.frustumCulled = false;
        this.sunGroup.add(this.particlesMesh);
        // Intérieur — Parois de coupe & cœur 3D en relief
        this.cutWallsMesh = new THREE.Mesh(buildCutWallsGeometry(quality, false), this.cutWallsMat);
        this.cutWallsMesh.renderOrder = 1;
        this.cutGroup.add(this.cutWallsMesh);
        this.coreMesh = new THREE.Mesh(buildCoreCapGeometry(R_CORE, quality, 0.05), this.coreMat);
        this.coreMesh.renderOrder = 1;
        this.cutGroup.add(this.coreMesh);
        this.coreAuraMesh = new THREE.Mesh(buildCoreCapGeometry(R_CORE + 0.088, quality, 0.01), this.coreAuraMat);
        this.coreAuraMesh.renderOrder = 2;
        this.cutGroup.add(this.coreAuraMesh);
        // Flux physiques internes : fusion, diffusion radiative, convection
        this.fusionSparksMesh = new THREE.Points(buildCoreFusionParticles(quality), this.fusionSparksMat);
        this.fusionSparksMesh.renderOrder = 3;
        this.fusionSparksMesh.frustumCulled = false;
        this.cutGroup.add(this.fusionSparksMesh);
        const walks = buildRadiativePhotonWalks(quality);
        this.photonLinesMesh = new THREE.Mesh(walks.linesGeometry, this.photonLinesMat);
        this.photonLinesMesh.renderOrder = 3;
        this.cutGroup.add(this.photonLinesMesh);
        this.photonNodesMesh = new THREE.Points(walks.nodesGeometry, this.photonNodesMat);
        this.photonNodesMesh.renderOrder = 3;
        this.cutGroup.add(this.photonNodesMesh);
        const conv = buildConvectiveFlowStreams(quality);
        this.convLinesMesh = new THREE.Mesh(conv.linesGeometry, this.convLinesMat);
        this.convLinesMesh.renderOrder = 3;
        this.cutGroup.add(this.convLinesMesh);
        this.convSeedsMesh = new THREE.Points(conv.seedsGeometry, this.convSeedsMat);
        this.convSeedsMesh.renderOrder = 3;
        this.cutGroup.add(this.convSeedsMesh);
        // Quartier détaché (surface + 3 capots internes)
        this.wedgeSurfaceMesh = new THREE.Mesh(buildDetachedWedgeSurfaceGeometry(quality), this.wedgeSurfaceMat);
        this.wedgeSurfaceMesh.renderOrder = 5;
        this.wedgeGroup.add(this.wedgeSurfaceMesh);
        this.wedgeCapsMesh = new THREE.Mesh(buildCutWallsGeometry(quality, true), this.wedgeCapsMat);
        this.wedgeCapsMesh.renderOrder = 5;
        this.wedgeGroup.add(this.wedgeCapsMesh);
    }
    makeRT(w, h, withDepth, hdr) {
        return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
            type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
            format: THREE.RGBAFormat,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            depthBuffer: withDepth,
            stencilBuffer: false,
        });
    }
    initPostProcessing() {
        this.postScene = new THREE.Scene();
        this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.brightMat = matiere({
            vertexShader: QUAD_VERT,
            fragmentShader: BRIGHT_PASS_FRAG,
            uniforms: {
                uSceneTex: { value: null },
                uThreshold: { value: this.useHDR ? 1.42 : 0.74 },
                uKnee: { value: this.useHDR ? 0.65 : 0.24 },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.blurMat = matiere({
            vertexShader: QUAD_VERT,
            fragmentShader: BLUR_FRAG,
            uniforms: {
                uTex: { value: null },
                uStep: { value: new THREE.Vector2(0.002, 0) },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.compositeMat = matiere({
            vertexShader: QUAD_VERT,
            fragmentShader: COMPOSITE_FRAG,
            uniforms: {
                uSceneTex: { value: null },
                uBloomTight: { value: null },
                uBloomWide: { value: null },
                uTexelSize: { value: new THREE.Vector2(0.001, 0.001) },
                uExposure: { value: 0.74 },
                uBloomStrength: { value: 1.0 },
                uClarity: { value: 0.34 },
                uFondu: { value: 1 },
                uPilote: { value: 0 },
                uCentre: { value: new THREE.Vector3(0, 0, -3) },
                uTan: { value: new THREE.Vector2(1, 1) },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
        this.postScene.add(this.postQuad);
        this.allocateRenderTargets(512, 512);
        if (this.useHDR) {
            const gl = this.renderer.getContext();
            this.renderer.setRenderTarget(this.sceneRT);
            const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
            const prev = this.renderer.getRenderTarget();
            this.renderer.setRenderTarget(prev);
            if (status !== gl.FRAMEBUFFER_COMPLETE) {
                this.useHDR = false;
                this.brightMat.uniforms.uThreshold.value = 0.74;
                this.brightMat.uniforms.uKnee.value = 0.24;
                this.allocateRenderTargets(512, 512);
            }
        }
    }
    allocateRenderTargets(pw, ph) {
        this.sceneRT?.dispose();
        this.tightA?.dispose();
        this.tightB?.dispose();
        this.wideA?.dispose();
        this.wideB?.dispose();
        const tightDiv = this.currentQuality === 'eco' ? 3 : 2;
        const wideDiv = this.currentQuality === 'eco' ? 8 : 6;
        this.sceneRT = this.makeRT(pw, ph, true, this.useHDR);
        this.tightA = this.makeRT(Math.ceil(pw / tightDiv), Math.ceil(ph / tightDiv), false, this.useHDR);
        this.tightB = this.makeRT(Math.ceil(pw / tightDiv), Math.ceil(ph / tightDiv), false, this.useHDR);
        this.wideA = this.makeRT(Math.ceil(pw / wideDiv), Math.ceil(ph / wideDiv), false, this.useHDR);
        this.wideB = this.makeRT(Math.ceil(pw / wideDiv), Math.ceil(ph / wideDiv), false, this.useHDR);
    }
    /**
     * Calcule la distance min/max exacte pour garantir que LE GLOBE ENTIER
     * reste toujours visible en portrait comme en paysage, même au zoom max (1.0).
     */
    anchorCutToCurrentView() {
        this.sunGroup.updateMatrixWorld();
        this.tmpMat4.copy(this.sunGroup.matrixWorld).invert();
        this.tmpMat3.setFromMatrix4(this.tmpMat4);
        const camLocal = this.camera.position.clone().normalize().applyMatrix3(this.tmpMat3);
        const horizLen = Math.hypot(camLocal.x, camLocal.z);
        if (horizLen > 0.12) {
            // Décalage 3/4 (+19°) : montre les 3 parois internes ET une large moitié de surface vivante !
            this.cutAzimuth = Math.atan2(camLocal.x, camLocal.z) + 0.34;
        }
        else {
            this.cutAzimuth = this.orbitTheta - this.autoRotationAngle + 0.34;
        }
        this.cutGroup.rotation.y = this.cutAzimuth;
        // Douce inclinaison vers +24° Nord pour découvrir le plancher équatorial, les 2 murs & le cœur 3D
        if (this.orbitPhi < 0.28 || this.orbitPhi > 0.88) {
            this.guidedPhi = 0.42;
        }
        this.guidedTheta = null;
        // Si le Soleil était très loin, on s'approche légèrement pour savourer l'intérieur (globe entier préservé)
        if (this.targetZoom < 0.70) {
            this.targetZoom = 0.76;
        }
        else if (this.targetZoom > 0.86) {
            // Laisse la place au quartier détaché de glisser harmonieusement dans le cadre
            this.targetZoom = 0.82;
        }
    }
    /** Ramène doucement la caméra face à la coupe ouverte (angle 3/4 sculptural) */
    focusCut() {
        const worldBisector = CUT_BISECTOR.clone();
        this.cutGroup.updateMatrixWorld();
        const q = new THREE.Quaternion();
        this.cutGroup.getWorldQuaternion(q);
        worldBisector.applyQuaternion(q).normalize();
        const targetTheta = Math.atan2(worldBisector.x, worldBisector.z) - 0.32;
        let diff = ((targetTheta - this.orbitTheta + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI)
            diff += Math.PI * 2;
        this.guidedTheta = this.orbitTheta + diff;
        this.guidedPhi = 0.42;
        this.velTheta = 0;
        this.velPhi = 0;
    }
    resetView() {
        this.velTheta = 0;
        this.velPhi = 0;
        this.guidedTheta = null;
        this.guidedPhi = null;
        if (this.cutTarget > 0.25) {
            this.focusCut();
            this.targetZoom = 0.76;
        }
        else {
            this.orbitTheta = 0.0;
            this.orbitPhi = this.ori.B0;
            this.targetZoom = 0.34;
        }
    }
    triggerEruption() {
        this.sunGroup.getWorldQuaternion(this.tmpSunQuat);
        const camDir = this.camera.position.clone().normalize();
        let bestSlot = 0;
        let bestScore = -999;
        for (let i = 0; i < 3; i++) {
            const worldDir = this.eruptDirsLocal[i].clone().applyQuaternion(this.tmpSunQuat);
            const d = worldDir.dot(camDir);
            const limbScore = 1.0 - Math.abs(d - 0.08) * 1.4 - (d < -0.25 ? 1.5 : 0);
            const busyPenalty = this.eruptionSlots[i].active ? 0.55 : 0;
            const score = limbScore - busyPenalty;
            if (score > bestScore) {
                bestScore = score;
                bestSlot = i;
            }
        }
        const slot = this.eruptionSlots[bestSlot];
        slot.active = true;
        slot.phase = 0.0;
        slot.duration = 14.5;
        slot.peak = 1.0;
        slot.cooldown = 26.0;
        slot.waveProgress = 0.01;
    }
    updateEruptions(dt) {
        const actRate = 0.72 + 0.42 * this.settings.activity;
        for (let i = 0; i < 3; i++) {
            const s = this.eruptionSlots[i];
            if (s.active) {
                s.phase += dt / s.duration;
                if (s.phase >= 1.0) {
                    s.active = false;
                    s.phase = 0;
                    s.waveProgress = 0;
                    s.cooldown = (24 + i * 9 + Math.sin(this.simTime * 0.37 + i * 2.1) * 6) / actRate;
                }
            }
            else {
                s.cooldown -= dt * actRate;
                if (s.cooldown <= 0) {
                    s.active = true;
                    s.phase = 0;
                    s.duration = 14.5 + i * 2.2;
                    s.peak = 0.78 + 0.2 * Math.abs(Math.sin(this.simTime + i * 1.7));
                }
            }
            let eruptEnv = 0;
            if (s.active) {
                const p = s.phase;
                if (p < 0.24) {
                    const t = p / 0.24;
                    eruptEnv = t * t * (3 - 2 * t);
                }
                else {
                    const t = (p - 0.24) / 0.76;
                    eruptEnv = Math.pow(1 - t, 1.85);
                }
                s.waveProgress = Math.min(1, p * 1.65);
            }
            else {
                s.waveProgress = 0;
            }
            const baseline = 0.08 + 0.07 * Math.sin(this.simTime * (0.22 + i * 0.07) + i * 2.1);
            const target = baseline + eruptEnv * s.peak;
            s.value += (target - s.value) * Math.min(1, dt * 3.8);
        }
        this.tmpEruptVec.set(this.eruptionSlots[0].value, this.eruptionSlots[1].value, this.eruptionSlots[2].value);
        this.tmpWaveVec.set(this.eruptionSlots[0].waveProgress, this.eruptionSlots[1].waveProgress, this.eruptionSlots[2].waveProgress);
    }
    renderBlurPair(srcTex, rtA, rtB, iterations, spread) {
        this.postQuad.material = this.blurMat;
        let input = srcTex;
        for (let i = 0; i < iterations; i++) {
            const s = spread * (1 + i * 0.45);
            this.blurMat.uniforms.uTex.value = input;
            this.blurMat.uniforms.uStep.value.set(s / rtA.width, 0);
            this.renderer.setRenderTarget(rtA);
            this.renderer.render(this.postScene, this.postCam);
            this.blurMat.uniforms.uTex.value = rtA.texture;
            this.blurMat.uniforms.uStep.value.set(0, s / rtB.height);
            this.renderer.setRenderTarget(rtB);
            this.renderer.render(this.postScene, this.postCam);
            input = rtB.texture;
        }
    }
    poserSurLeSysteme() {
        if (!this.compositeMat.transparent) Object.assign(this.compositeMat, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    }
    /* le Soleil et ses trois passes de fin, compilés sans bloquer, chacun vers la sorte de cible où il sera dessiné */
    compiler() {
        const r = this.renderer;
        if (!r.compileAsync) return Promise.resolve();
        const av = r.getRenderTarget(), P = [];
        if (this.pilote) this.poserSurLeSysteme();
        P.push(r.compileAsync(this.postScene, this.postCam)); // la passe finale, vers la cible de l'appelant
        r.setRenderTarget(this.sceneRT);
        P.push(r.compileAsync(this.scene, this.camera));
        for (const m of [this.brightMat, this.blurMat]) { this.postQuad.material = m; P.push(r.compileAsync(this.postScene, this.postCam)); }
        this.postQuad.material = this.compositeMat;
        r.setRenderTarget(av);
        return Promise.all(P);
    }
    renderPostPipeline(out) {
        const r = this.renderer;
        const prevAuto = r.autoClear;
        const prevColor = r.getClearColor(this.tmpColor || (this.tmpColor = new THREE.Color()));
        const prevAlpha = r.getClearAlpha();
        r.autoClear = false;
        r.setClearColor(0x000000, 1);
        r.setRenderTarget(this.sceneRT);
        r.clear(true, true, false);
        r.render(this.scene, this.camera);
        this.postQuad.material = this.brightMat;
        this.brightMat.uniforms.uSceneTex.value = this.sceneRT.texture;
        r.setRenderTarget(this.tightB);
        r.render(this.postScene, this.postCam);
        const vite = this.enTransition || this.currentQuality === 'eco';
        const tightIter = vite ? 1 : 2;
        this.renderBlurPair(this.tightB.texture, this.tightA, this.tightB, tightIter, tightIter === 1 ? 1.45 : 1.15);
        const wideIter = this.enTransition ? 1 : this.currentQuality === 'ultra' ? 3 : 2;
        this.renderBlurPair(this.tightB.texture, this.wideA, this.wideB, wideIter, 1.55);
        this.postQuad.material = this.compositeMat;
        this.compositeMat.uniforms.uSceneTex.value = this.sceneRT.texture;
        this.compositeMat.uniforms.uBloomTight.value = this.tightB.texture;
        this.compositeMat.uniforms.uBloomWide.value = this.wideB.texture;
        if (this.pilote) {
            // posé sur l'image du système (ciel et planètes déjà dessinés), en fondu avec la version lointaine
            this.compositeMat.uniforms.uPilote.value = 1;
            this.compositeMat.uniforms.uFondu.value = this.pilote.fondu;
            this.compositeMat.uniforms.uCentre.value.set(0, 0, 0).applyMatrix4(this.camera.matrixWorldInverse);
            const th = Math.tan((this.camera.fov * Math.PI) / 360);
            this.compositeMat.uniforms.uTan.value.set(th * this.camera.aspect, th);
            this.poserSurLeSysteme();
        }
        r.setRenderTarget(out);
        r.render(this.postScene, this.postCam);
        r.autoClear = prevAuto;
        r.setClearColor(prevColor, prevAlpha);
    }
    computeCameraDistanceBounds() {
        const aspect = Math.max(this.width / Math.max(this.height, 1), 0.3);
        const vHalfFov = (this.camera.fov * Math.PI) / 360;
        const hHalfFov = Math.atan(Math.tan(vHalfFov) * aspect);
        const minHalfFov = Math.min(vHalfFov, hHalfFov);
        const closeFill = 0.81;
        const closeAngle = Math.atan(Math.tan(minHalfFov) * closeFill);
        const minDist = 1.0 / Math.max(Math.sin(closeAngle), 0.08);
        const farFill = 0.43;
        const farAngle = Math.atan(Math.tan(minHalfFov) * farFill);
        const maxDist = 1.0 / Math.max(Math.sin(farAngle), 0.05);
        return { minDist, maxDist };
    }

    /* ── gestes (contrat d'Astéria) ── */
    onDrag(dx, dy) {
      this.idleSeconds = 0;
      this.guidedTheta = null;
      this.guidedPhi = null;
      const close = Math.max(0, (this.currentZoom - 1) / (ZMAX - 1));
      const scale = 3.1 / Math.max(Math.min(this.width, this.height), 320);
      const zoomDamp = THREE.MathUtils.lerp(1.0, 0.72, Math.min(1, this.currentZoom)) * THREE.MathUtils.lerp(1, 0.2, close);
      const dTheta = -dx * scale * zoomDamp;
      const dPhi = dy * scale * zoomDamp;
      this.orbitTheta += dTheta;
      this.orbitPhi = THREE.MathUtils.clamp(this.orbitPhi + dPhi, -1.42, 1.42);
      this.velTheta = dTheta * 0.72;
      this.velPhi = dPhi * 0.72;
    }
    onPinch(delta) {
      this.idleSeconds = 0;
      this.guidedTheta = null;
      this.guidedPhi = null;
      this.targetZoom = THREE.MathUtils.clamp(this.targetZoom + delta * 1.2, 0, ZMAX);
    }
    onHoldChange(v) {
      this.holding = !!v;
      if (v) {
        this.idleSeconds = 0;
        this.guidedTheta = null;
        this.guidedPhi = null;
        this.velTheta *= 0.25;
        this.velPhi *= 0.25;
      }
    }
    onTap(x, y) {
      this.idleSeconds = 0;
      const now = performance.now();
      if (now - this.lastTapTime < 420 && Math.hypot(x - this.lastTapX, y - this.lastTapY) < 32) {
        this.targetZoom = this.targetZoom > 0.56 ? 0.26 : 0.88;
        this.lastTapTime = 0;
      } else {
        this.lastTapTime = now;
        this.lastTapX = x;
        this.lastTapY = y;
      }
    }
    /* ── commandes (panneau Instruments) ── */
    setOption(cle, v) {
      const s = this.settings;
      switch (cle) {
        case 'mode': {
          const m = typeof v === 'number' ? SPECTRAL_MODES[v] : SPECTRAL_MODES.find((x) => x.id === v);
          if (m) s.mode = m.id;
          break;
        }
        case 'cut': this.definirCoupe(THREE.MathUtils.clamp(+v, 0, 1)); break;
        case 'coupe': this.definirCoupe(this.cutTarget > 0.5 ? 0 : 1); break;
        case 'zoom': this.targetZoom = THREE.MathUtils.clamp(+v * ZMAX, 0, ZMAX); break;
        case 'activity': s.activity = THREE.MathUtils.clamp(+v, 0.55, 1.45); break;
        case 'speed': s.speed = THREE.MathUtils.clamp(+v, 0.2, 2.4); break;
        case 'flows': s.showInteriorFlows = !!v; break;
        case 'guide': s.showInteriorGuide = !!v; if (v && this.cutTarget < 0.5) this.definirCoupe(1); break;
        case 'layer': s.selectedLayer = v; s.showInteriorGuide = true; break;
        case 'reticle': s.showReticle = !!v; break;
        case 'eruption': this.triggerEruption(); break;
        case 'reset': this.resetView(); break;
        case 'date': { const d = new Date(v); if (!Number.isNaN(d.getTime())) { this.date = d; this.ori = orientation(d); } break; }
        case 'quality': this.reglerQualite(v); break;
      }
    }
    /* Rotation différentielle : à la latitude φ, ω = 14,713 − 2,396 sin²φ − 1,787 sin⁴φ °/jour (Snodgrass et Ulrich), contre
       14,184 °/jour pour le repère de Carrington dans lequel tourne le globe. Seules les régions actives (durables) dérivent ;
       la dérive est bornée à ±12° pour qu'elles ne se détachent pas de leurs protubérances et de leurs foyers d'éruption. */
    deriverTaches() {
      const arr = this.photosphereMat.uniforms.uSpotPosRad.value;
      for (let i = 0; i < arr.length; i++) {
        const ar = ACTIVE_REGIONS[i];
        const s2 = Math.pow(Math.sin(ar.lat * DEG2RAD), 2);
        const dw = 14.713 - 2.396 * s2 - 1.787 * s2 * s2 - 14.1844;
        const dec = 12 * Math.tanh((dw * this.jours) / 12);
        const la = ar.lat * DEG2RAD, lo = (ar.lon + dec) * DEG2RAD, cl = Math.cos(la);
        arr[i].set(cl * Math.sin(lo), Math.sin(la), cl * Math.cos(lo), ar.radius);
      }
    }
    definirCoupe(cible) {
      const prev = this.cutTarget;
      if (Math.abs(cible - prev) < 0.001) return;
      const openingFromClosed = this.cutLinear <= 0.03 && cible > 0.03;
      const isJumpToggle = (cible === 1 && prev < 0.25) || (cible === 0 && prev > 0.75);
      this.cutFastTrack = !isJumpToggle;
      this.cutTarget = cible;
      this.settings.cutTarget = cible;
      if (openingFromClosed) this.anchorCutToCurrentView();
      else if (cible === 1 && prev < 0.8) this.focusCut();
    }
    /* ── cycle d'image ── */
    update(dt, t, renderer) {
      const out = renderer.getRenderTarget();
      const ow = out ? out.width : renderer.domElement.width;
      const oh = out ? out.height : renderer.domElement.height;
      if (!this.sceneRT || this.sceneRT.width !== ow || this.sceneRT.height !== oh) this.allocateRenderTargets(ow, oh);
      const eff = ow / this.width;
      for (const m of [this.particlesMat, this.fusionSparksMat, this.photonNodesMat, this.convSeedsMat]) m.uniforms.uPixelRatio.value = eff;
      this.compositeMat.uniforms.uTexelSize.value.set(1 / ow, 1 / oh);

      const eclats = typeof ECLATS !== 'undefined' ? ECLATS : 0;
      const reduit = typeof MOUVEMENT_REDUIT !== 'undefined' ? MOUVEMENT_REDUIT : false;
      this.frame++;

      const rawDt = Math.min(Math.max(dt, 0), 0.05);
      this.realTime = (this.realTime + rawDt) % 86400;
      this.idleSeconds = Math.min(this.idleSeconds + rawDt, 3600);
      const s = this.settings;
      const simDt = rawDt * s.speed;
      this.simTime = (this.simTime + simDt) % 43200;
      this.currentModeVal = this.modeToIndex(s.mode);

      // le temps d'Astéria : jours par seconde, ralenti pendant la coupe pour la contempler
      const jps = 0.1 * s.speed * THREE.MathUtils.lerp(1, 0.25, this.cutProgress);
      // piloté par le Système solaire : la date et la caméra sont les siennes
      const pil = this.pilote;
      if (!pil) this.date = new Date(this.date.getTime() + rawDt * jps * 86400000);
      this.jours += rawDt * jps;
      this.deriverTaches();
      if (this.realTime - this.oriT > 0.5 || this.realTime < this.oriT) { this.ori = orientation(this.date); this.oriT = this.realTime; }

      // coupe réversible
      const cutDiff = this.cutTarget - this.cutLinear;
      if (Math.abs(cutDiff) > 0.0004) {
        if (this.cutFastTrack) this.cutLinear += cutDiff * Math.min(1, rawDt * 12.0);
        else this.cutLinear += Math.sign(cutDiff) * Math.min(Math.abs(cutDiff), rawDt * (reduit ? 1.2 : 0.57));
        this.cutLinear = THREE.MathUtils.clamp(this.cutLinear, 0, 1);
      } else this.cutLinear = this.cutTarget;
      const x = this.cutLinear;
      this.cutProgress = this.cutFastTrack ? x : x * x * x * (x * (x * 6 - 15) + 10);
      this.flowOpacity += ((s.showInteriorFlows ? 1.0 : 0.0) - this.flowOpacity) * Math.min(1, rawDt * 5.0);

      // pôle et rotation du Soleil d'après la date : axe incliné de P, rotation fixée par la longitude L0 de Carrington
      this.sunPivot.rotation.z = -this.ori.P;
      this.sunGroup.rotation.y = -this.ori.L0;
      if (pil) {
        this.sunPivot.quaternion.copy(pil.axe);
        this.sunGroup.quaternion.copy(pil.axe).invert().multiply(pil.corps);
      }

      // inertie tactile + guidage doux
      if (!this.holding) {
        if (this.guidedTheta !== null) {
          const d = this.guidedTheta - this.orbitTheta;
          this.orbitTheta += d * Math.min(1, rawDt * 3.4);
          if (Math.abs(d) < 0.003) this.guidedTheta = null;
        } else this.orbitTheta += this.velTheta;
        if (this.guidedPhi !== null) {
          const d = this.guidedPhi - this.orbitPhi;
          this.orbitPhi += d * Math.min(1, rawDt * 3.2);
          if (Math.abs(d) < 0.003) this.guidedPhi = null;
        } else this.orbitPhi = THREE.MathUtils.clamp(this.orbitPhi + this.velPhi, -1.42, 1.42);
        const friction = Math.pow(0.055, rawDt);
        this.velTheta *= friction;
        this.velPhi *= friction;
      }
      const swayBlend = reduit ? 0 : THREE.MathUtils.smoothstep(this.idleSeconds, 2.5, 8.0);
      const swayAmp = THREE.MathUtils.lerp(1.0, 0.72, this.cutProgress);
      const swayTheta = Math.sin(this.realTime * 0.11) * 0.045 * swayBlend * swayAmp;
      const swayPhi = Math.sin(this.realTime * 0.083 + 1.2) * 0.028 * swayBlend * swayAmp;

      // zoom soyeux, puis approche rasante au-delà du plein cadre
      if (pil && this.camera.fov !== pil.camera.fov) { this.camera.fov = pil.camera.fov; this.camera.near = 0.01; this.camera.updateProjectionMatrix(); }
      const { minDist, maxDist } = this.computeCameraDistanceBounds();
      if (pil) {
        // la distance vient du zoom du système : on en déduit le zoom d'Hélios
        const d = pil.position.length();
        if (d >= minDist) this.currentZoom = THREE.MathUtils.clamp((1 / d - 1 / maxDist) / (1 / minDist - 1 / maxDist), 0, 1);
        else {
          const y = THREE.MathUtils.clamp(Math.log(minDist / d) / Math.log(minDist / DIST_RASANT), 0, 1);
          // inverse de x²(3 − 2x)
          this.currentZoom = 1 + (ZMAX - 1) * (0.5 - Math.sin(Math.asin(1 - 2 * y) / 3));
        }
        this.targetZoom = this.currentZoom;
      } else this.currentZoom += (this.targetZoom - this.currentZoom) * Math.min(1, rawDt * 7.5);
      s.zoom = this.currentZoom;
      const zc = Math.min(1, this.currentZoom);
      let camDist = 1 / THREE.MathUtils.lerp(1 / maxDist, 1 / minDist, zc);
      const close = THREE.MathUtils.clamp((this.currentZoom - 1) / (ZMAX - 1), 0, 1);
      if (close > 0) {
        const k = close * close * (3 - 2 * close);
        camDist = Math.exp(THREE.MathUtils.lerp(Math.log(minDist), Math.log(DIST_RASANT), k));
      }
      this.close = close;
      const effTheta = this.orbitTheta + swayTheta;
      const effPhi = THREE.MathUtils.clamp(this.orbitPhi + swayPhi, -1.44, 1.44);
      const cp = Math.cos(effPhi);
      this.camera.position.set(camDist * cp * Math.sin(effTheta), camDist * Math.sin(effPhi), camDist * cp * Math.cos(effTheta));
      this.camera.lookAt(0, 0, 0);
      if (pil) { camDist = pil.position.length(); this.camera.position.copy(pil.position); this.camera.quaternion.copy(pil.camera.quaternion); }
      this.camera.updateMatrixWorld();

      // éruptions : « éclats limités » les adoucit
      this.updateEruptions(simDt);
      if (eclats > 0.5) this.tmpEruptVec.multiplyScalar(0.62);
      this.tmpEruptVec.x = Math.min(this.tmpEruptVec.x, 1.0);

      const apparentSilScale = camDist / Math.sqrt(Math.max(camDist * camDist - 1.0, 0.08));
      this.coronaMesh.quaternion.copy(this.camera.quaternion);
      this.coronaMesh.scale.setScalar(apparentSilScale);
      this.spiculeMesh.quaternion.copy(this.camera.quaternion);
      this.spiculeMesh.scale.setScalar(apparentSilScale);
      const horsDeLaCouronne = close > 0.35 ? 0 : 1;
      this.coronaMesh.visible = this.spiculeMesh.visible = horsDeLaCouronne === 1 || close < 0.6;

      const isCutActive = this.cutProgress > 0.002;
      const showInterior = this.cutProgress > 0.10;
      this.cutGroup.visible = showInterior;
      this.cutGroup.rotation.y = this.cutAzimuth;
      let wedgeDissolve = 0;
      if (this.cutProgress > 0.11 && this.cutProgress < 0.88) {
        this.wedgeGroup.visible = true;
        const pullT = THREE.MathUtils.smoothstep(this.cutProgress, 0.12, 0.78);
        const liftDist = Math.pow(pullT, 1.08) * 0.44;
        this.wedgeGroup.position.copy(WEDGE_EXTRACT_DIR).multiplyScalar(liftDist);
        this.wedgeGroup.rotation.set(-pullT * 0.08, pullT * 0.14, -pullT * 0.06);
        wedgeDissolve = THREE.MathUtils.smoothstep(this.cutProgress, 0.32, 0.86);
        const keepDepth = wedgeDissolve < 0.35;
        this.wedgeSurfaceMat.depthWrite = keepDepth;
        this.wedgeCapsMat.depthWrite = keepDepth;
      } else {
        this.wedgeGroup.visible = false;
        this.wedgeGroup.position.set(0, 0, 0);
        this.wedgeGroup.rotation.set(0, 0, 0);
        wedgeDissolve = this.cutProgress >= 0.88 ? 1 : 0;
      }
      const showFlows = showInterior && this.flowOpacity > 0.01 && this.cutProgress > 0.24;
      this.fusionSparksMesh.visible = this.photonLinesMesh.visible = this.photonNodesMesh.visible = showFlows;
      this.convLinesMesh.visible = this.convSeedsMesh.visible = showFlows;

      this.sunGroup.updateMatrixWorld();
      this.tmpMat4.copy(this.sunGroup.matrixWorld).invert();
      this.tmpMat3.setFromMatrix4(this.tmpMat4);
      this.tmpRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
      this.tmpUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
      this.tmpFwd.copy(this.camera.position).negate().normalize();
      this.tmpVec.set(0, 1, 0).applyQuaternion(this.sunPivot.quaternion).normalize();
      const poleX = this.tmpVec.dot(this.tmpRight);
      const poleY = this.tmpVec.dot(this.tmpUp);
      const poleZ = Math.abs(this.tmpVec.dot(this.tmpFwd));
      const poleAngle = Math.atan2(poleX, poleY);

      this.sunGroup.getWorldQuaternion(this.tmpSunQuat);
      this.tmpVec2.copy(this.eruptDirsLocal[0]).applyQuaternion(this.tmpSunQuat);
      this.coronaMat.uniforms.uEruptScreenDir0.value.set(this.tmpVec2.dot(this.tmpRight), this.tmpVec2.dot(this.tmpUp));
      this.tmpVec3.copy(this.eruptDirsLocal[1]).applyQuaternion(this.tmpSunQuat);
      this.coronaMat.uniforms.uEruptScreenDir1.value.set(this.tmpVec3.dot(this.tmpRight), this.tmpVec3.dot(this.tmpUp));

      this.cutGroup.getWorldQuaternion(this.tmpCutQuat);
      const bisectorWorld = this.tmpVec.copy(CUT_BISECTOR).applyQuaternion(this.tmpCutQuat).normalize();
      const camDirWorld = this.tmpVec2.copy(this.camera.position).normalize();
      const cutFacing = THREE.MathUtils.clamp((bisectorWorld.dot(camDirWorld) + 0.15) / 0.95, 0, 1);
      this.coronaMat.uniforms.uCutGlow.value = this.cutProgress * cutFacing;
      this.coronaMat.uniforms.uCutScreenDir.value.set(bisectorWorld.dot(this.tmpRight), bisectorWorld.dot(this.tmpUp));

      const hlIndex = this.layerToShaderHighlight(s.selectedLayer, s.showInteriorGuide && this.cutProgress > 0.35);
      const zoomShader = Math.min(this.currentZoom, 1.6);
      for (const mat of [this.photosphereMat, this.wedgeSurfaceMat]) {
        const u = mat.uniforms;
        u.uTime.value = this.simTime;
        u.uMode.value = this.currentModeVal;
        u.uZoom.value = zoomShader;
        u.uActivity.value = s.activity;
        u.uEruptions.value.copy(this.tmpEruptVec);
        u.uFlareWaves.value.copy(this.tmpWaveVec);
        u.uInvSunRot.value.copy(this.tmpMat3);
        u.uCutProgress.value = isCutActive ? this.cutProgress : 0;
        u.uCutAzimuth.value = this.cutAzimuth;
        u.uWedgeDissolve.value = wedgeDissolve;
        u.uHighlightLayer.value = hlIndex;
      }
      if (showInterior) {
        for (const mat of [this.cutWallsMat, this.wedgeCapsMat]) {
          const u = mat.uniforms;
          u.uTime.value = this.simTime;
          u.uMode.value = this.currentModeVal;
          u.uZoom.value = zoomShader;
          u.uActivity.value = s.activity;
          u.uCutProgress.value = this.cutProgress;
          u.uCutAzimuth.value = this.cutAzimuth;
          u.uHighlightLayer.value = hlIndex;
          u.uWedgeDissolve.value = wedgeDissolve;
        }
        this.coreMat.uniforms.uTime.value = this.simTime;
        this.coreMat.uniforms.uActivity.value = s.activity;
        this.coreMat.uniforms.uCutProgress.value = this.cutProgress;
        this.coreMat.uniforms.uHighlightLayer.value = hlIndex;
        this.coreAuraMat.uniforms.uTime.value = this.simTime;
        this.coreAuraMat.uniforms.uCutProgress.value = this.cutProgress;
        this.coreAuraMat.uniforms.uHighlightLayer.value = hlIndex;
        if (showFlows) {
          for (const m of [this.fusionSparksMat, this.photonLinesMat, this.photonNodesMat, this.convLinesMat, this.convSeedsMat]) {
            const u = m.uniforms;
            u.uTime.value = this.simTime;
            u.uCutProgress.value = this.cutProgress;
            u.uFlowOpacity.value = this.flowOpacity;
            u.uHighlightLayer.value = hlIndex;
          }
        }
      }
      this.spiculeMat.uniforms.uTime.value = this.simTime;
      this.spiculeMat.uniforms.uMode.value = this.currentModeVal;
      this.spiculeMat.uniforms.uActivity.value = s.activity;
      this.spiculeMat.uniforms.uCamRight.value.copy(this.tmpRight);
      this.spiculeMat.uniforms.uCamUp.value.copy(this.tmpUp);
      this.spiculeMat.uniforms.uInvSunRot.value.copy(this.tmpMat3);
      this.spiculeMat.uniforms.uEruptions.value.copy(this.tmpEruptVec);
      this.spiculeMat.uniforms.uCutProgress.value = isCutActive ? this.cutProgress : 0;
      this.spiculeMat.uniforms.uCutAzimuth.value = this.cutAzimuth;
      this.prominenceMat.uniforms.uTime.value = this.simTime;
      this.prominenceMat.uniforms.uMode.value = this.currentModeVal;
      this.prominenceMat.uniforms.uActivity.value = s.activity;
      this.prominenceMat.uniforms.uEruptions.value.copy(this.tmpEruptVec);
      this.prominenceMat.uniforms.uCutProgress.value = isCutActive ? this.cutProgress : 0;
      this.prominenceMat.uniforms.uCutAzimuth.value = this.cutAzimuth;
      this.coronaMat.uniforms.uTime.value = this.simTime;
      this.coronaMat.uniforms.uMode.value = this.currentModeVal;
      this.coronaMat.uniforms.uActivity.value = s.activity;
      this.coronaMat.uniforms.uPoleAngle.value = poleAngle;
      this.coronaMat.uniforms.uPoleTilt.value = poleZ;
      this.coronaMat.uniforms.uEruptions.value.copy(this.tmpEruptVec);
      this.particlesMat.uniforms.uTime.value = this.simTime;
      this.particlesMat.uniforms.uMode.value = this.currentModeVal;
      this.particlesMat.uniforms.uActivity.value = s.activity;
      this.particlesMat.uniforms.uEruptions.value.copy(this.tmpEruptVec);
      this.particlesMat.uniforms.uCutProgress.value = isCutActive ? this.cutProgress : 0;
      this.particlesMat.uniforms.uCutAzimuth.value = this.cutAzimuth;

      const maxErupt = Math.max(this.eruptionSlots[0].value, this.eruptionSlots[1].value, this.eruptionSlots[2].value);
      const modeExpBias = this.currentModeVal < 0.5 ? 0.72 : this.currentModeVal < 1.5 ? 0.82 : this.currentModeVal < 2.5 ? 0.76 : 0.78;
      const coreComp = 1.0 - this.cutProgress * cutFacing * 0.16;
      const targetAutoExp = modeExpBias * (this.useHDR ? 1.0 : 1.38) * coreComp * (1.0 - maxErupt * 0.085) * (1.0 - Math.min(1, this.currentZoom) * 0.055);
      this.smoothAutoExposure += (targetAutoExp - this.smoothAutoExposure) * Math.min(1, rawDt * 2.6);
      const effExposure = this.smoothAutoExposure * s.exposure * (1 - 0.14 * close);
      this.compositeMat.uniforms.uExposure.value = effExposure;
      const bloom = this.useHDR
        ? THREE.MathUtils.lerp(0.92, 0.76, Math.min(1, this.currentZoom)) * (0.92 + maxErupt * 0.24 + this.cutProgress * cutFacing * 0.06)
        : 0.62;
      this.compositeMat.uniforms.uBloomStrength.value = (eclats > 0.5 ? bloom * 0.82 : bloom) * (1 - 0.6 * close);
      this.compositeMat.uniforms.uClarity.value = this.currentQuality === 'eco' ? 0.18 : THREE.MathUtils.lerp(0.30, 0.48, Math.min(1, this.currentZoom));

      this.renderPostPipeline(out);

      // le son : gonflement à l'éruption
      this.sonEclat += ((maxErupt > 0.3 ? THREE.MathUtils.clamp((maxErupt - 0.3) / 0.7, 0, 1) : 0) - this.sonEclat) * Math.min(1, rawDt * 2.0);

      // télémétrie et repères (~25 Hz)
      const nowMs = performance.now();
      if (nowMs - this.lastTele > 40) {
        this.lastTele = nowMs;
        const vHalfFov = (this.camera.fov * Math.PI) / 360;
        const halfAngle = Math.asin(Math.min(1 / camDist, 0.999));
        const screenRadiusPx = (Math.tan(halfAngle) / Math.tan(vHalfFov)) * (this.height * 0.5);
        this.tmpCamLocal.copy(this.camera.position).normalize().applyMatrix3(this.tmpMat3).normalize();
        const subLat = Math.asin(THREE.MathUtils.clamp(this.tmpCamLocal.y, -1, 1)) / DEG2RAD;
        const subLon = (Math.atan2(this.tmpCamLocal.x, this.tmpCamLocal.z) / DEG2RAD + 360) % 360;
        const anchors = [];
        if (this.cutProgress > 0.25) {
          const cx = this.width * 0.5;
          for (const def of ANCHOR_DEFS) {
            this.tmpAnchorWp.copy(def.local).applyMatrix4(this.cutGroup.matrixWorld);
            const frontDot = this.tmpAnchorWp.dot(camDirWorld);
            this.tmpAnchorWp.project(this.camera);
            const sx = (this.tmpAnchorWp.x * 0.5 + 0.5) * this.width;
            const sy = (-this.tmpAnchorWp.y * 0.5 + 0.5) * this.height;
            const inFront = this.tmpAnchorWp.z < 1.0 && frontDot > -0.15;
            const vis = inFront ? THREE.MathUtils.smoothstep(this.cutProgress, 0.32, 0.72) * THREE.MathUtils.smoothstep(cutFacing, 0.12, 0.52) : 0;
            anchors.push({ id: def.id, x: sx, y: sy, visibility: vis, side: sx < cx ? -1 : 1 });
          }
        }
        this.tele = {
          screenRadiusPx, poleAngleRad: poleAngle, subLat, subLon, distanceMkm: camDist * 0.69634, angularDeg: (halfAngle * 2) / DEG2RAD,
          eruptionLevel: THREE.MathUtils.clamp((maxErupt - 0.16) / 0.84, 0, 1), anchors, cutFacing,
        };
        this.majRepères();
      }
    }
    majRepères() {
      const t = this.tele;
      if (!t || !this.el) return;
      const s = this.settings;
      const cx = this.width * 0.5, cy = this.height * 0.5, r = t.screenRadiusPx;
      this.svgPoles.setAttribute('opacity', s.showReticle ? '1' : '0');
      if (s.showReticle) {
        const a = t.poleAngleRad, sx = Math.sin(a), sy = -Math.cos(a);
        const r1 = r * 1.08, r2 = r * 1.2;
        this.svgAxe.setAttribute('x1', cx - sx * r2); this.svgAxe.setAttribute('y1', cy - sy * r2);
        this.svgAxe.setAttribute('x2', cx + sx * r2); this.svgAxe.setAttribute('y2', cy + sy * r2);
        this.svgN.setAttribute('x', cx + sx * (r2 + 12)); this.svgN.setAttribute('y', cy + sy * (r2 + 12) + 4); this.svgN.textContent = 'N';
        this.svgS.setAttribute('x', cx - sx * (r2 + 12)); this.svgS.setAttribute('y', cy - sy * (r2 + 12) + 4); this.svgS.textContent = 'S';
        // la Terre à l'échelle (diamètre 1 / 109,2 de celui du Soleil), posée sous le disque
        const rt = Math.max(1.4, r / 109.2);
        const tx = Math.max(16, cx - r * 1.15), ty = cy + r + 26;
        this.svgTerre.setAttribute('cx', tx); this.svgTerre.setAttribute('cy', ty); this.svgTerre.setAttribute('r', rt);
        this.svgTerreL.setAttribute('x1', tx + rt + 3); this.svgTerreL.setAttribute('y1', ty); this.svgTerreL.setAttribute('x2', tx + 26); this.svgTerreL.setAttribute('y2', ty);
        this.svgTerreT.setAttribute('x', tx + 30); this.svgTerreT.setAttribute('y', ty + 4);
        this.svgTerreT.textContent = 'la Terre (1 : 109)';
      }
      this.pins.forEach((g, i) => {
        const a = t.anchors[i];
        const vis = a ? a.visibility : 0;
        g.setAttribute('opacity', vis > 0.02 && s.showInteriorGuide ? String(Math.min(1, vis)) : '0');
        if (a) {
          g.setAttribute('transform', `translate(${a.x.toFixed(1)},${a.y.toFixed(1)})`);
          const nom = g.querySelector('.nom');
          nom.setAttribute('x', a.side < 0 ? -16 : 16);
          nom.setAttribute('text-anchor', a.side < 0 ? 'end' : 'start');
        }
      });
    }
    getTelemetry() {
      const t = this.tele || {};
      const s = this.settings;
      return {
        soleil: {
          mode: s.mode,
          modes: SPECTRAL_MODES.map((m) => ({ id: m.id, label: m.label, court: m.shortLabel, longueur: m.wavelength, temperature: m.temperature, description: m.description, couleur: m.swatch })),
          coupe: this.cutTarget,
          ouverture: this.cutProgress,
          approche: this.currentZoom / ZMAX,
          rasant: this.close || 0,
          activite: s.activity,
          vitesse: s.speed,
          flux: s.showInteriorFlows,
          guide: s.showInteriorGuide,
          couche: s.selectedLayer,
          couches: INTERIOR_LAYERS.map((l) => ({ id: l.id, index: l.index, titre: l.title, court: l.shortTitle, rayon: l.radiusRange, profondeur: l.depthKm, temperature: l.temperature, densite: l.density, duree: l.timescale, mecanisme: l.mechanism, resume: l.summary, regarde: l.whatToWatch, couleur: l.accent })),
          reperage: s.showReticle,
          eruption: t.eruptionLevel || 0,
          dateISO: this.date.toISOString(),
          b0: this.ori.B0 / DEG2RAD,
          p: this.ori.P / DEG2RAD,
          l0: this.ori.L0 / DEG2RAD,
          ua: this.ori.ua,
          latVue: t.subLat || 0,
          lonVue: t.subLon || 0,
          diametreAngulaire: t.angularDeg || 0,
        },
      };
    }
    dispose() {
      this.el?.remove();
      const geoms = [this.photosphereMesh, this.spiculeMesh, this.coronaMesh, this.prominenceMesh, this.particlesMesh, this.cutWallsMesh, this.coreMesh, this.coreAuraMesh, this.wedgeSurfaceMesh, this.wedgeCapsMesh, this.fusionSparksMesh, this.photonLinesMesh, this.photonNodesMesh, this.convLinesMesh, this.convSeedsMesh, this.postQuad];
      for (const m of geoms) m?.geometry?.dispose();
      for (const m of [this.photosphereMat, this.wedgeSurfaceMat, this.cutWallsMat, this.wedgeCapsMat, this.coreMat, this.coreAuraMat, this.fusionSparksMat, this.photonLinesMat, this.photonNodesMat, this.convLinesMat, this.convSeedsMat, this.spiculeMat, this.prominenceMat, this.particlesMat, this.coronaMat, this.brightMat, this.blurMat, this.compositeMat]) m?.dispose();
      for (const rt of [this.sceneRT, this.tightA, this.tightB, this.wideA, this.wideB]) rt?.dispose();
    }
  }
  return { SceneSoleil, materiauSoleil, orientation, textures };
})();

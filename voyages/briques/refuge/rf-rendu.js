/* Le refuge vivant — rf-rendu.js (agent R : le moteur de rendu, v2)
   Le moteur du fichier reçu, branché sur notre monde : caméra orthographique de trois quarts qui fait de la créature le
   héros de l'image, pelage et corps reçus (rf-fourrure.js, rf-corps.js), aucune ombre portée ni tirage tonal (couleurs
   franches) mais un décalque d'ombre douce sous chaque créature, résolution bornée par un budget de pixels, nombre total
   de mèches borné quelle que soit la population, photo en 4 tuiles. Le décor (low poly, toile peinte) apporte sa propre
   lumière dans ses couleurs de sommets ; le rendu ne lui donne que l'heure (RF.rendu.partages).
   Contrat complet : CONTRAT-RENDU2.md (scratchpad) ; le contrat de la créature est en tête de rf-corps.js.

   API (appelée par rf-interface.js)
     m = RF.rendu.creer({ canvas, THREE, qualite })       qualite ∈ auto | fine | equilibree | legere | reduite
     m.chargerDecor(decor, monde)    décor du contrat ; null = sol de secours (le sol du « refuge » reçu)
     m.image(dt, monde)              dessine monde.creatures ; heure : monde.heureFixe, sinon monde.temps.heure
     m.vue(nom, { cible, cellule, position, pres })   nom ∈ refuge | suivre | famille | village | bauge | coupe
     m.deplacer(dx, dy)  m.zoomer(rapport > 1 = s'éloigner)  m.tourner(dx)
     m.choisir(x, y) → { creature, point, local } | { agres } | { source } | { sol, bauge? } | null   (pixels CSS)
     m.versEcran({x,y,z}) → { x, y, visible }     m.taillePx(creature) → rayon apparent en pixels CSS
     m.redimensionner()  m.qualite(q)  m.mesures()  m.photo({ hd })  m.detruire()  m.nom
     m.reflexe(id, nom, o)   réflexes visuels immédiats : appui, relache, tapote, chatouille, retourne, ondule, mange
     m.onde({x,y,z}, amp)    m.repere({x,z} | null)    m.capacite()    m.selectionner(id)   m.forcerHeure(h)
   Évènement émis : 'rendu:qualite' { niveau, echelle }. */
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const damp = (a, b, taux, dt) => mix(a, b, 1 - Math.exp(-taux * dt));
  const lisse = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Niveaux de la reçue : mèches de base, plafond de densité de pixels, budget de pixels, finesse des mèches.
  const NIVEAUX = {
    fine:       { meches: 23500, dpr: 2.5,  budget: 3.8e6,  detail: 0.62, peauFine: true },
    equilibree: { meches: 12500, dpr: 1.62, budget: 2.1e6,  detail: 0.25, peauFine: true },
    legere:     { meches: 6100,  dpr: 1.1,  budget: 1.05e6, detail: 0,    peauFine: false },
    reduite:    { meches: 3300,  dpr: 0.83, budget: 0.545e6, detail: 0,   peauFine: false },
  };
  const ORDRE = ['reduite', 'legere', 'equilibree', 'fine'];
  const MAXV = 24;     // créatures dessinées au plus
  const PROCHES = 12;  // au-delà : niveau « velours »
  const MAXO = 64;     // ombres au plus
  const RACINES = 36000;

  // Uniformes partagés avec les décors (le kit low poly les lie dans ses matériaux).
  const partages = { uNuit: { value: 0 }, uTemps: { value: 0 }, uHeure: { value: 0.4 } };

  function creer(opts) {
    opts = opts || {};
    const THREE = opts.THREE || window.THREE;
    const canvas = opts.canvas || document.createElement('canvas');
    const C = RF.corps;

    /* ── Moteur (pas de tirage tonal, pas d'ombre portée : comme la reçue) ── */
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.setClearColor(0x24272e, 1);
    renderer.debug.checkShaderErrors = false;   // chaque question fait attendre la carte : compiler() vérifie lui-même, après coup
    let contextePerdu = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); contextePerdu = true; console.warn('[rendu] contexte WebGL perdu'); }, false);
    canvas.addEventListener('webglcontextrestored', () => { contextePerdu = false; largeur = -1; durees.length = 0; console.warn('[rendu] contexte WebGL rétabli'); }, false);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 160);

    const U = {
      uMorphC: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, -100, 0, 0.01)) },
      uMorphK: { value: new THREE.Vector2(0.05, 0.05) }, uMorphN: { value: new THREE.Vector2(0, 0) },
      uNuit: partages.uNuit, uTemps: partages.uTemps, uHeure: partages.uHeure,
    };
    const FAB = RF.fourrure.creer(THREE, U, opts.pretes);
    const geoPeau = new THREE.SphereGeometry(1, 48, 32), geoPeauBas = new THREE.SphereGeometry(1, 32, 22);
    const geoMeches = FAB.geometrieMeches(RACINES, 73495);

    /* ── Programmes compilés d'avance : un à la fois, sans interroger la carte avant qu'elle ait fini (clôture) ── */
    const gl = renderer.getContext(), verifies = new Set(); let chaine = Promise.resolve();
    function carteFinie() {
      return new Promise((ok) => {
        const s = gl.isContextLost() ? null : gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); if (s) gl.flush();
        const f = () => { if (!s || gl.isContextLost() || performance.now() - t0 > 8000 || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) { if (s) gl.deleteSync(s); ok(); } else setTimeout(f, 8); };
        setTimeout(f, 8);
      });
    }
    function compiler(objets, calme, presse) {
      const faire = async () => {
        for (const o of objets) {
          if (contextePerdu) return;
          while (calme && !calme()) await new Promise((ok) => setTimeout(ok, 120));
          const n = renderer.info.programs.length; renderer.compile(o, camera, scene);
          if (renderer.info.programs.length === n) continue;
          await carteFinie(); if (contextePerdu) return;
          for (const p of renderer.info.programs) if (!verifies.has(p)) {
            verifies.add(p);
            if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error('[rendu] programme refusé (' + (o.name || o.material.name || '?') + ') : ' + gl.getProgramInfoLog(p.program));
            p.getUniforms(); p.getAttributes();
          }
        }
      };
      const erreur = (e) => console.error('[rendu] compilation', e);
      return presse ? faire().catch(erreur) : (chaine = chaine.then(faire).catch(erreur));
    }
    // la fourrure : [courante, volutes, fusion] ; tant qu'une variante n'est pas prête, on garde la courante
    const vide = new THREE.BufferGeometry(), videN = new THREE.BufferGeometry(), poilPret = [false, false, false], poilDemande = [null, null, null];
    for (const g of [vide, videN]) g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); videN.setAttribute('normal', vide.attributes.position);   // le programme dépend de la présence de ces attributs
    let modelePoil = null, apparition = false, prechauffe = 0, racinesPretes = null, chutPremier = null;
    const decorVu = new Promise((ok) => (chutPremier = ok));
    // les 36 000 racines de poils : par tranches, une fois le décor à l'écran
    const racines = () => racinesPretes || (racinesPretes = decorVu.then(() => RF.parTranches(geoMeches.userData.remplir)).then(() => { geoMeches.userData.remplir = null; for (const n of ['aRoot', 'aGroom', 'aField', 'aSeed']) geoMeches.attributes[n].needsUpdate = true; }));
    function compilerPoil(k, calme) {
      if (!poilDemande[k]) {
        const v = modelePoil || (modelePoil = FAB.visuel(vide, vide));
        const m = v.matiere(k), a = new THREE.Mesh(videN, m.peau), b = new THREE.Mesh(vide, m.meches); a.name = 'peau ' + k; b.name = 'mèches ' + k;
        poilDemande[k] = compiler(k ? [a, b] : [a, b, OMB.mesh], calme).then(() => (k ? null : racines())).then(() => { poilPret[k] = true; if (k === 0) prechauffe = 1; });
      }
      return poilDemande[k];
    }
    // « chauffer » un maillage : dessiné dans un pixel, juste avant l'image, pour que sa géométrie et sa peinture partent avant qu'on le voie
    const sas = new THREE.Scene(); sas.matrixWorldAutoUpdate = false; let aChauffer = []; const chauffes = [];
    function chauffer(m) {
      const vis = m.visible, fc = m.frustumCulled, enf = m.children;
      sas.children = [m]; m.visible = true; m.frustumCulled = false; m.children = [];
      try { renderer.setViewport(0, 0, 1, 1); renderer.render(sas, camera); } finally { m.visible = vis; m.frustumCulled = fc; m.children = enf; sas.children = []; renderer.setViewport(0, 0, largeur, hauteur); }
    }
    // les maillages d'un décor qui se prépare : un par image au repos, plusieurs (9 ms de calcul au plus) quand on l'attend
    function chaufferDecors(t0) {
      const w = chauffes.find((x) => x.presse()) || chauffes[0]; let n = 0;
      if (!w.presse() && !w.calme()) return;
      do { const o = w.L.shift(); if (o) chauffer(o); } while (w.L.length && w.presse() && ++n < 12 && performance.now() - t0 < 9);
      if (w.reste) w.reste(w.L.length / w.n);
      if (!w.L.length) { chauffes.splice(chauffes.indexOf(w), 1); w.ok(); }
    }
    // vrai quand la carte a fini l'image d'avant (100 ms au plus) ; sert pendant l'attente d'un autre lieu
    let borne = null, borneT = 0;
    function libre() { const t = performance.now(); if (borne) { if (t - borneT < 100 && gl.getSyncParameter(borne, gl.SYNC_STATUS) !== gl.SIGNALED) return false; gl.deleteSync(borne); borne = null; } return true; }
    let poilVu = false;
    const visuels = [];            // pool, créé à la demande
    const attribution = new Map(); // id de créature → visuel
    const groupe = new THREE.Group(); groupe.name = 'creatures'; scene.add(groupe);
    const OMB = FAB.ombres(MAXO, partages.uNuit); groupe.add(OMB.mesh);
    const geoPlan = new THREE.PlaneGeometry(2, 2);
    const ondes = Array.from({ length: 10 }, () => { const m = FAB.onde(geoPlan); scene.add(m); return { mesh: m, t: 1, amp: 1 }; });
    let iOnde = 0;
    const repereMesh = FAB.onde(geoPlan); repereMesh.material.uniforms.uAge.value = 0.1; scene.add(repereMesh);
    let repere = null;
    const sol = FAB.sol(partages.uNuit); scene.add(sol);

    /* ── État ── */
    let decor = null, monde = null;
    let niveau = 'equilibree', mode = 'auto', echelle = 1, photoEnCours = false;
    let largeur = 1, hauteur = 1, aspect = 1;
    let temps = 0, nbImages = 0, nuit = 0;
    let mouvementReduit = false, forceLOD = null, heureForcee = null, selection = null, avertiAnimer = false;
    try { mouvementReduit = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    const etat = new Map();       // id → état visuel (brosses amorties, inertie, réflexes)
    const bornes = { x0: -16, x1: 16, z0: -8, z1: 8, y1: 6 };
    const chrono = { prep: 0, rendu: 0 };
    let dernier = { visibles: 0, dessinees: 0 };

    /* ── Caméra orthographique (pose amortie) ── */
    const cam = {
      vue: 'refuge', cible: null, cellule: null, position: null, zoom: 1,
      aim: new THREE.Vector3(0, 0.3, 0), h: 3, angle: 0.47, premier: true,
      pan: null, // décalage de panorama (village)
    };
    const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), eCre = new THREE.Euler(0, 0, 0, 'YXZ');
    const oeil = new THREE.Vector3(), inv = new THREE.Quaternion();
    const regl = {}; const ax = [0, 0, 0];

    function trouverCreature(id) {
      if (!monde || id == null || !monde.creatures) return null;
      for (const c of monde.creatures) if (c && c.id === id) return c;
      return null;
    }
    function visibles() { return monde && monde.creatures ? monde.creatures.filter((c) => c && !c._absent && c.visible !== false) : []; }
    function camDecor(nom) { return decor && decor.cameras && decor.cameras[nom] ? decor.cameras[nom] : null; }
    const portrait = () => aspect < 0.94;

    // Hauteur de vue d'un plan du décor : portrait → hauteur, paysage → hauteurPaysage ; sans hauteurPaysage, une
    // hauteur qui garde une créature adulte (≈ 0,65 de diamètre avec sa toison) à ~7 % de la largeur de l'écran.
    function hauteurDecor(cd, defaut) {
      const hP = cd && Number.isFinite(cd.hauteur) ? cd.hauteur : defaut;
      if (portrait()) return hP;
      if (cd && Number.isFinite(cd.hauteurPaysage)) return cd.hauteurPaysage;
      return Math.min(hP, 0.65 / 0.07 / aspect);
    }
    // Le cadre voulu (point visé, hauteur vue, élévation) selon la vue.
    function cadre() {
      const liste = visibles();
      const out = { x: 0, y: 0.3, z: 0, h: 3, angle: 0.47, rate: 5.7 };
      const U1 = (c) => C.rayon(c);
      const ajuster = (grp, base, hDecor) => {
        // englobe les créatures du groupe (cadre de la reçue : la plus grande garde 38 % de la largeur en portrait)
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z = 0, rm = 0, air = 0;
        for (const c of grp) {
          const r = U1(c), cy = c.y + C.demiHauteur(c), st = etat.get(c.id);
          const hop = st ? st.hop : 0;
          x0 = Math.min(x0, c.x - r * 1.35); x1 = Math.max(x1, c.x + r * 1.35);
          // hauteur à l'écran : y monté, z qui descend (vue de trois quarts)
          const v = (cy + hop) * Math.cos(out.angle) - c.z * Math.sin(out.angle);
          y0 = Math.min(y0, v - r * 1.4); y1 = Math.max(y1, v + r * 1.4);
          z += c.z; rm = Math.max(rm, r); air = Math.max(air, c.y + hop - solSous(c));
        }
        z /= grp.length;
        const R = 0.26; // rayon de référence (adulte) : un fusionné paraît plus gros, un petit plus petit
        // hauteur de vue : celle que le décor a composée (cameras.<vue>.hauteur / hauteurPaysage), sinon le calcul de la reçue
        let h = hDecor || (portrait() ? Math.max(base[0] * R, base[1] * R / aspect) : Math.max(base[2] * R, base[3] * R / aspect));
        h = Math.max(h, (x1 - x0 + 0.1) / aspect, (y1 - y0) * 1.25);
        const xm = (x0 + x1) / 2, vm = (y0 + y1) / 2;
        // point visé : on retrouve (y, z) à partir de la hauteur d'écran visée, au plan z moyen
        out.x = xm; out.z = z; out.y = (vm + z * Math.sin(out.angle)) / Math.cos(out.angle) + h * 0.05;
        out.h = h + Math.max(0, air - 0.1) * 0.6; out.rate = air > 0.03 ? 8.8 : 5.7;
      };
      const v = cam.vue;
      // celle qu'on suivait n'est plus là (fondue dans une autre, partie en voyage) : dans un village, on reste sur ce qu'on regardait
      if ((v === 'suivre' || v === 'famille') && !trouverCreature(cam.cible) && monde && monde.village !== 'refuge') {
        if (cam.dernier) return Object.assign(out, cam.dernier);
        const p = cam.position || cam.aim; out.x = p.x; out.y = p.y; out.z = p.z; out.h = Math.min(cam.h, 3.2); return out;
      }
      if (v === 'refuge' || ((v === 'suivre' || v === 'famille') && !trouverCreature(cam.cible))) {
        const cd = camDecor('refuge');
        out.angle = cd && Number.isFinite(cd.angle) ? cd.angle : 0.47;
        const hD = cd && Number.isFinite(cd.hauteur) ? (portrait() ? cd.hauteur : (Number.isFinite(cd.hauteurPaysage) ? cd.hauteurPaysage : cd.hauteur)) : 0;
        if (liste.length) ajuster(liste, [6.6, 6.6, 7.0, 6.6], hD);
        else if (cd && cd.cible) { out.x = cd.cible.x; out.y = cd.cible.y || 0.3; out.z = cd.cible.z; out.h = cd.hauteur || 3; }
        out.h *= cam.zoom;
      } else if (v === 'suivre') {
        const c = trouverCreature(cam.cible);
        out.angle = 0.47; ajuster([c], [5.6, 5.4, 6.0, 5.4]); out.h *= cam.zoom;
      } else if (v === 'famille') {
        const c = trouverCreature(cam.cible);
        const grp = liste.filter((o) => o === c || ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 2.2 && (o.famille == null || o.famille === c.famille)));
        out.angle = 0.47; ajuster(grp.length ? grp : [c], [6.6, 6.6, 7.0, 6.6]); out.h *= cam.zoom;
      } else if (v === 'bauge') {
        const cd = camDecor('bauge'), b = decor && decor.bauge;
        const p = (cd && cd.cible) || (b && (b.pos || b)) || { x: 0, y: 0, z: 0 };
        out.x = p.x || 0; out.y = (p.y || 0) + 0.2; out.z = p.z || 0; out.h = hauteurDecor(cd, 2.4) * cam.zoom; out.angle = (cd && cd.angle) || 0.5;
      } else { // village (et coupe)
        const cd = camDecor('village');
        out.angle = cd && Number.isFinite(cd.angle) ? cd.angle : 0.52;
        const p = cam.position || (cd && cd.cible) || { x: 0, y: 0.5, z: 0 };
        out.x = p.x; out.y = p.y != null ? p.y : 0.5; out.z = p.z;
        out.h = hauteurDecor(cd, 6) * cam.zoom;
        out.rate = 6;
      }
      // bornes du décor (panorama)
      const demiL = out.h * aspect * 0.5;
      if (bornes.x1 - bornes.x0 > demiL * 2) out.x = clamp(out.x, bornes.x0 + demiL * 0.6, bornes.x1 - demiL * 0.6);
      cam.dernier = v === 'suivre' || v === 'famille' ? { x: out.x, y: out.y, z: out.z, h: out.h, angle: out.angle, rate: out.rate } : null;
      return out;
    }
    function majCamera(dt) {
      const f = cadre();
      const r = cam.premier ? 1e3 : f.rate;
      cam.aim.x = damp(cam.aim.x, f.x, r, dt); cam.aim.y = damp(cam.aim.y, f.y, r, dt); cam.aim.z = damp(cam.aim.z, f.z, r, dt);
      cam.h = damp(cam.h, f.h, r, dt); cam.angle = damp(cam.angle, f.angle, r * 0.6, dt);
      if (cam.premier && dt > 0) cam.premier = false;
      const D = 40, ca = Math.cos(cam.angle), sa = Math.sin(cam.angle);
      camera.position.set(cam.aim.x, cam.aim.y + sa * D, cam.aim.z + ca * D);
      camera.up.set(0, 1, 0); camera.lookAt(cam.aim);
      camera.left = -cam.h * aspect / 2; camera.right = -camera.left; camera.top = cam.h / 2; camera.bottom = -cam.h / 2;
      camera.near = 0.1; camera.far = D + 80;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      camera.getWorldDirection(oeil).negate();
    }

    /* ── Lumière : l'heure du monde (ou fixée), nuit 0 → 1, lanterne la plus proche ── */
    function heureDuRendu() {
      if (Number.isFinite(heureForcee)) return heureForcee;
      if (monde && Number.isFinite(monde.heureFixe)) return monde.heureFixe;
      const T = monde && monde.temps;
      if (T && Number.isFinite(T.heureForcee)) return T.heureForcee;
      if (T && Number.isFinite(T.heure)) return T.heure;
      return 0.4;
    }
    const nuitDe = (h) => 1 - lisse(0.2, 0.28, h) * (1 - lisse(0.8, 0.88, h));
    const teinteJour = new THREE.Color(1, 1, 1), JOUR = new THREE.Color(1.07, 1.0, 0.9), BLANC = new THREE.Color(1, 1, 1);
    let jourDore = 1; // réglable (essais) : 0 = lumière exacte de la reçue
    let brinsK = 1;   // réglable (essais, qualité) : multiplicateur du nombre de mèches
    function lanterne(c, cy, out) {
      out.set(0, 1, 0, 0);
      const L = decor && decor.lumiere && decor.lumiere.lueurs;
      if (!L) return;
      let best = 17;
      for (const l of L) {
        // unités de la reçue (× 4) pour reprendre sa loi de portée
        const dx = (l.x - c.x) * 4, dy = ((l.y || 0) - cy) * 4, dz = (l.z - c.z) * 4, d = dx * dx + dy * dy + dz * dz;
        if (d >= best) continue;
        best = d; const k = 1 / Math.sqrt(d + 0.01);
        out.set(dx * k, dy * k, dz * k, (0.32 + nuit * 1.72) * (1 - d / 17) ** 2 / (1 + d * 0.14));
      }
    }

    /* ── Fusion et mitose : évènements morph (au plus 2) et petits « fantômes » ── */
    const fantomes = new Map();
    const profilsVus = new Map();
    const finsFusion = [];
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
        let Fm = fantomes.get(c.id);
        if (!Fm || Fm.petits.length !== k) {
          const pel = (c.fusion && c.fusion.pelages) || [];
          const rP = C.rayon(c), tb = 0.5, rB = C.ECHELLE * tb;
          const petits = [];
          for (let j = 0; j < k; j++) {
            const th = Math.PI / 2 + (j - (k - 1) / 2) * 0.95, d = rP + rB + 0.07;
            const prof = (c.mitose.profils && c.mitose.profils[j]) || pel[j + 1] || pel[j] || c.profil;
            petits.push({ id: c.id + '~' + j, x: c.x + Math.cos(th) * d, y: c.y, z: c.z + Math.sin(th) * d, lacet: c.lacet || 0, tangage: 0, roulis: 0,
              taille: tb, formes: [1], ressort: [0, 0, 0], brosses: [], enduit: 0, herisse: 0, profil: prof, _fantome: true });
          }
          Fm = { petits, fin: null }; fantomes.set(c.id, Fm);
        }
        Fm.fin = null;
        const ph = clamp(+c.mitose.progres || 0), ev = { evt: 'm:' + c.id, type: 'mitose', phase: ph };
        c._morphFantome = ev;
        for (const p of Fm.petits) { p._morphFantome = ev; p.y = c.y; }
        (ajout || (ajout = liste.slice())).push(...Fm.petits);
      }
      for (const [pid, Fm] of fantomes) {
        const par = liste.find((o) => o && o.id === pid);
        if (par && par.mitose) continue;
        if (par) par._morphFantome = null;
        if (Fm.fin == null) Fm.fin = temps;
        if (temps - Fm.fin > 3) fantomes.delete(pid);
      }
      return ajout || liste;
    }
    function evenements(liste) {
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
      const affiche = new Map();
      let ie = 0;
      U.uMorphN.value.set(0, 0);
      for (const e of evts.values()) {
        if (e.membres.length < 2 && e.type === 0) continue;
        if (e.type === 1) e.membres.sort((a, b) => (b.fusion ? 1 : 0) - (a.fusion ? 1 : 0) || (b.taille || 1) - (a.taille || 1));
        const pos = e.membres.map((c) => ({ x: c.x, y: c.y + C.demiHauteur(c), z: c.z, r: C.rayon(c) }));
        let k; const p = e.phase;
        if (e.type === 0) {
          let sx = 0, sy = 0, sz = 0, sw = 0, rm = 0;
          for (const o of pos) { const w = o.r ** 3; sx += o.x * w; sy += o.y * w; sz += o.z * w; sw += w; rm += o.r; }
          rm /= pos.length;
          let Rf = Math.cbrt(sw);
          const tf = e.membres[0].fusionEnCours && Number.isFinite(e.membres[0].fusionEnCours.taille) ? e.membres[0].fusionEnCours.taille : null;
          if (tf) Rf = C.ECHELLE * tf;
          const cxF = sx / sw, czF = sz / sw, cyF = Math.min(...pos.map((o) => o.y - o.r)) + Rf * 0.94;
          const ea = lisse(0, 1, p), eb = ea * ea;
          k = rm * (0.06 + 0.4 * lisse(0.12, 0.8, p) * (1 - 0.82 * lisse(0.7, 0.98, p))); // le col se forme peu à peu
          const corr = k * Math.log(pos.length) * lisse(0.45, 0.95, p);
          pos.forEach((o, j) => { o.x = mix(o.x, cxF, ea); o.y = mix(o.y, cyF, ea); o.z = mix(o.z, czF, ea); o.r = mix(o.r, Rf - corr, eb) * (1 + 0.025 * Math.sin(temps * 2.2 + j) * lisse(0.3, 0.8, p)); });
        } else {
          const P = pos[0]; let rm = 0; for (const o of pos) rm += o.r; rm /= pos.length;
          const e1 = Math.pow(lisse(0, 0.86, p), 0.8), e2 = lisse(0, 0.4, p);
          k = rm * (0.04 + 0.5 * (1 - lisse(0.3, 0.97, p)));
          // le parent donne le volume des petits : son rayon passe à ∛(R³ − Σ r³)
          let v3 = 0; pos.forEach((o, j) => { if (j) v3 += o.r ** 3; });
          const rApres = Math.cbrt(Math.max(P.r ** 3 - v3, 0.45 * P.r ** 3));
          pos.forEach((o, j) => { if (!j) return; o.x = mix(P.x, o.x, e1); o.y = mix(P.y, o.y, e1); o.z = mix(P.z, o.z, e1); o.r = mix(o.r * 0.5, o.r, e2); });
          const sP = lisse(0.15, 0.9, p); P.y -= (P.r - mix(P.r, rApres, sP)) * 0.94; P.r = mix(P.r, rApres, sP);
        }
        if (ie === 0) { U.uMorphK.value.x = k; U.uMorphN.value.x = pos.length; } else { U.uMorphK.value.y = k; U.uMorphN.value.y = pos.length; }
        pos.forEach((o, j) => { U.uMorphC.value[ie * 6 + j].set(o.x, o.y, o.z, o.r); affiche.set(e.membres[j], { cx: o.x, cy: o.y, cz: o.z, r: o.r, e: ie, j, phase: p, type: e.type }); });
        if (e.type === 0 && p > 0.85) {
          const a0 = affiche.get(e.membres[0]);
          let f = finsFusion.find((o) => o.cle === e.id);
          if (!f) { f = { cle: e.id }; finsFusion.push(f); if (finsFusion.length > 8) finsFusion.shift(); }
          Object.assign(f, { x: a0.cx, y: a0.cy, z: a0.cz, r: a0.r, t: temps });
        }
        ie++;
      }
      return affiche;
    }
    function arriveeFusion(c, st) {
      if (st.vuFusion) return; st.vuFusion = true;
      if (!c.fusion) return;
      st.lacet0 = c.lacet || 0; // orientation de naissance : les volutes du pelage reprennent la frontière de la fusion
      st.arrivee = temps;       // la masse ronde prend en 1,6 s la forme propre du fusionné
      for (let i = finsFusion.length - 1; i >= 0; i--) {
        const f = finsFusion[i];
        if (temps - f.t > 2.5 || (f.x - c.x) ** 2 + (f.z - c.z) ** 2 > 1.2) continue;
        const r = C.rayon(c);
        if (Math.abs(f.r - r) > 0.004) st.grandir = { r0: f.r, t0: temps };
        finsFusion.splice(i, 1); return;
      }
    }
    function glissementNaissance(c, st) {
      if (st.glisse || st.dejaVu || !c.parent) { st.dejaVu = true; return; }
      st.dejaVu = true;
      const Fm = fantomes.get(c.parent);
      if (!Fm || Fm.fin == null) return;
      let best = null, bd = 1e9;
      for (const p of Fm.petits) { if (p._pris) continue; const d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2; if (d < bd) { bd = d; best = p; } }
      if (best && bd < 4) { best._pris = true; st.glisse = { dx: best.x - c.x, dz: best.z - c.z, t0: temps }; }
    }
    function pelagesDe(c) {
      if (!c.fusion) return null;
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

    /* ── État visuel d'une créature : brosses, inertie du poil, réflexes ── */
    function etatDe(c) {
      let st = etat.get(c.id);
      if (!st) {
        st = { slots: [{ id: null, n: [0, 0, 1], d: [1, 0, 0], press: 0 }, { id: null, n: [0, 0, 1], d: [1, 0, 0], press: 0 }],
          yPrec: c.y, vyPrec: 0, inertie: 0, vitPoil: 0, decal: (etat.size * 3.97) % 40,
          sq: 0, sqv: 0, hop: 0, hopv: 0, enVol: false, tw: 0, twA: 0, twT: 0, flip: 0, flipT: -1, lx: 0, lz: 0, lxT: 0, lzT: 0, appui: false, sel: 0, vu: 0 };
        etat.set(c.id, st);
      }
      return st;
    }
    function majEtat(c, st, dt) {
      // inertie du poil à la réception d'un saut (comme la reçue)
      const vy = dt > 0 ? (c.y - st.yPrec) / dt : 0;
      if (st.vyPrec < -0.95 && vy > st.vyPrec * 0.3) st.vitPoil += clamp(-st.vyPrec / 7.8) * 5.4;
      st.vyPrec = vy; st.yPrec = c.y;
      // ressorts en sous-pas (stables même à quelques images par seconde)
      const n = Math.min(8, Math.ceil(dt / 0.017));
      for (let i = 0; i < n; i++) ressorts(c, st, dt / n);
      st.lx = damp(st.lx, st.appui ? st.lxT : 0, 10, dt); st.lz = damp(st.lz, st.appui ? st.lzT : 0, 10, dt);
      st.sel = damp(st.sel, c.id === selection ? 1 : 0, 6, dt);
    }
    function ressorts(c, st, dt) {
      // saut visuel (tapote) : balistique, puis écrasement à l'atterrissage
      if (st.enVol) {
        st.hopv -= 9.8 * dt; st.hop += st.hopv * dt;
        if (st.hop <= 0) { st.hop = 0; st.enVol = false; st.sqv += Math.min(3.2, -st.hopv * 2.4); st.vitPoil += 2.2; }
      }
      // écrasement (ressort mou) : cible > 0 tant que le doigt appuie
      const sqT = st.appui ? 0.09 : 0;
      st.sqv += (-170 * (st.sq - sqT) - 11 * st.sqv) * dt; st.sq = clamp(st.sq + st.sqv * dt, -0.35, 0.45);
      st.vitPoil += (-21 * st.inertie - 4.9 * st.vitPoil) * dt; st.inertie += st.vitPoil * dt;
      // tortillement
      if (st.twA > 0.002) { st.twT += dt; st.tw = st.twA * Math.sin(st.twT * 44) * Math.exp(-st.twT * 2.6); if (st.twT > 1.6) { st.twA = 0; st.tw = 0; } }
      // se retourner et revenir
      if (st.flipT >= 0) { st.flipT += dt; const u = st.flipT / 1.3; st.flip = u >= 1 ? 0 : Math.PI * 0.62 * Math.sin(Math.PI * u) * (1 + 0.15 * Math.sin(u * 18) * (1 - u)); if (u >= 1) st.flipT = -1; }
    }
    // Les doigts de l'interface (point et vitesse du monde) → deux brosses locales amorties (sphère unité du corps).
    function brosses(c, st, q, cx, cy, cz, dt) {
      const slots = st.slots, pris = new Set();
      const liste = Array.isArray(c.brosses) ? c.brosses : [];
      tmpQ.copy(q).invert();
      for (const b of liste) {
        if (!b) continue;
        let n, d, press;
        if (b.n) { n = b.n; d = b.d || [1, 0, 0]; press = b.press || 0; }
        else {
          tmpV.set(b.x - cx, b.y - cy, b.z - cz).applyQuaternion(tmpQ);
          tmpV.set(tmpV.x / ax[0], tmpV.y / ax[1], tmpV.z / ax[2]).normalize();
          n = [tmpV.x, tmpV.y, tmpV.z];
          tmpV2.set(b.vx || 0, b.vy || 0, b.vz || 0).applyQuaternion(tmpQ);
          const vit = tmpV2.length() * 4; // unités de la reçue
          tmpV2.addScaledVector(tmpV, -tmpV2.dot(tmpV));
          if (tmpV2.lengthSq() > 1e-8) tmpV2.normalize(); else tmpV2.set(0, -1, 0).addScaledVector(tmpV, -tmpV.y).normalize();
          d = [tmpV2.x, tmpV2.y, tmpV2.z];
          const pression = b.force != null ? clamp(b.force) : 0.5;
          press = (0.51 + pression * 0.3) * (0.57 + Math.min(0.43, vit * 1.7));
        }
        const id = b.id != null ? b.id : 'x';
        let s = slots.find((x) => x.id === id) || slots.find((x) => x.id === null && !pris.has(x));
        if (!s || pris.has(s)) continue;
        pris.add(s); s.id = id; s.n = n;
        if (!b.n) { s.d[0] = mix(s.d[0], d[0], 0.58); s.d[1] = mix(s.d[1], d[1], 0.58); s.d[2] = mix(s.d[2], d[2], 0.58); }
        else s.d = d.slice();
        s.press = b.n ? press : damp(s.press, press, 22, dt);
      }
      for (const s of slots) if (!pris.has(s)) { s.press *= Math.exp(-2.6 * dt); s.id = null; }
    }
    // Le sol sous la créature (pour son ombre) : le terrain du décor quand elle saute au-dessus, sinon ses propres pieds
    // (posée dans une niche, sur un agrès, une marche : decor.hauteur ne donne que le terrain, bien plus bas).
    function solSous(c) {
      const st = etat.get(c.id), enVol = st && (Math.abs(st.vyPrec) > 0.3 || st.enVol);
      if (enVol && decor && typeof decor.hauteur === 'function') { try { const h = decor.hauteur(c.x, c.z); if (Number.isFinite(h) && h <= c.y + 0.02 && c.y - h < 1.5) return h; } catch (e) {} }
      return c.y;
    }

    /* ── Pool de créatures dessinées ── */
    function visuelPour(id) {
      let v = attribution.get(id);
      if (v) return v;
      v = visuels.find((o) => o.libre);
      if (!v) {
        if (visuels.length >= MAXV) return null;
        v = FAB.visuel(geoMeches, NIVEAUX[niveau].peauFine ? geoPeau : geoPeauBas);
        v.meches.onBeforeRender = () => {
          v.u.uDetail.value = photoEnCours ? 1 : v.velours ? -0.9 : NIVEAUX[niveau].detail; // velours : mèches plus larges
          geoMeches.instanceCount = photoEnCours ? (v.velours ? v.brins * 3 : Math.min(RACINES, Math.max(17400, v.brins, v.immobile))) : v.brins;
        };
        groupe.add(v.groupe); visuels.push(v);
      }
      v.libre = false; v.id = id; v.profilVu = null; v.cle = ''; attribution.set(id, v);
      return v;
    }
    function liberer(v) { v.libre = true; v.groupe.visible = false; attribution.delete(v.id); v.id = null; }

    /* ── Contact entre corps : deux créatures qui se touchent se pressent l'une contre l'autre au lieu de
       s'interpénétrer (plan de partage pondéré par la taille ; la peau s'aplatit, le poil s'y tasse). Pendant une
       fusion ou une mitose, pas de contact entre participants (la masse commune s'en charge). ── */
    const FOUR = 0.28;   // épaisseur relative de la toison (rayon visible ≈ rayon × (1 + 0,28 × longueur))
    function contacts(liste) {
      for (const o of liste) { o.plans = null; const L = o.c.profil && Number.isFinite(o.c.profil.length) ? o.c.profil.length : 1; o.R = o.r * (1 + FOUR * L); }
      for (let i = 0; i < liste.length; i++) {
        const A = liste[i];
        for (let j = i + 1; j < liste.length; j++) {
          const B = liste[j];
          if (A.a && B.a) continue;
          const dx = B.cx - A.cx, dy = B.cy - A.cy, dz = B.cz - A.cz, d = Math.hypot(dx, dy, dz);
          if (d >= A.R + B.R || d < 1e-4) continue;
          const ux = dx / d, uy = dy / d, uz = dz / d, tA = d * A.R / (A.R + B.R), tB = d - tA;
          const pA = tA - 0.5 * (A.R - A.r), pB = tB - 0.5 * (B.R - B.r);
          (A.plans || (A.plans = [])).push([ux, uy, uz, pA, d]);
          (B.plans || (B.plans = [])).push([-ux, -uy, -uz, pB, d]);
        }
      }
      for (const o of liste) if (o.plans && o.plans.length > 2) o.plans.sort((p, q) => p[4] - q[4]);
    }
    const _n = new THREE.Vector3();

    /* ── Préparation d'une image ── */
    const _q = new THREE.Quaternion();
    function preparer(dt) {
      const liste = listeAvecFantomes(monde && monde.creatures ? monde.creatures : []);
      const affiche = evenements(liste);
      const demiL = cam.h * aspect * 0.5, demiH = cam.h * 0.5;
      const ca = Math.cos(cam.angle), sa = Math.sin(cam.angle);
      // candidats et visibilité dans le cadre
      const cand = [];
      for (const c of liste) {
        if (c && c.id != null && c.profil && !c._fantome) profilsVus.set(c.id, c.profil);
        if (!c || c._absent || c.visible === false) continue;
        const a = affiche.get(c);
        const r = a ? a.r : C.rayon(c), cy = a ? a.cy : c.y + C.demiHauteur(c);
        const cx = a ? a.cx : c.x, cz = a ? a.cz : c.z;
        const sx = cx - cam.aim.x, sv = (cy - cam.aim.y) * ca - (cz - cam.aim.z) * sa;
        const dedans = Math.abs(sx) < demiL + r * 1.6 && Math.abs(sv) < demiH + r * 1.6;
        if (!dedans) continue;
        const px = r * hauteur / cam.h;
        const prio = (c.id === cam.cible ? 1e6 : 0) + (c.brosses && c.brosses.length ? 5e5 : 0) + px;
        cand.push({ c, a, r, cx, cy, cz, px, prio });
      }
      cand.sort((p, q) => q.prio - p.prio);
      const dessin = cand.slice(0, MAXV);
      // libère les visuels des créatures qui ne sont plus dessinées
      const ids = new Set(dessin.map((o) => o.c.id));
      for (const v of visuels) if (!v.libre && !ids.has(v.id)) liberer(v);
      const nVis = dessin.length, q = NIVEAUX[niveau];
      // niveau « velours » : au-delà des 12 premières (par priorité) ou très petites à l'écran, peau gonflée et
      // effrangée, quelques mèches de silhouette ; la créature suivie ou touchée n'y passe jamais
      let rang = 0, nVel = 0;
      for (const o of dessin) {
        const c = o.c, st = etat.get(c.id);
        const garde = c.id === cam.cible || (c.brosses && c.brosses.length) || (st && st.appui) || o.a || forceLOD === 'P';
        o.velours = forceLOD === 'L' || (!garde && (rang >= PROCHES || o.px < 15));
        if (o.velours) nVel++; else rang++;
      }
      const nPres = nVis - nVel;
      contacts(dessin);
      const plancher = nVis > PROCHES ? 0.2 : 0.262;
      const A = OMB.a.array, B = OMB.b.array; let no = 0;
      for (const o of dessin) {
        const c = o.c, a = o.a, v = visuelPour(c.id);
        if (!v) continue;
        const st = etatDe(c); st.vu = nbImages;
        majEtat(c, st, dt);
        if (!c._fantome) { glissementNaissance(c, st); arriveeFusion(c, st); }
        const u = v.u;
        { const k = a ? 2 : u.uMarking.value > 4.5 ? 1 : 0; if (poilPret[k]) v.varier(k); else { compilerPoil(k); v.varier(poilPret[2] && k ? 2 : 0); } }
        // profil (atelier de pelage : relu quand l'objet change, ou toutes les 20 images)
        const pel = pelagesDe(c);
        if (v.profilVu !== c.profil || nbImages % 20 === 0) {
          const cle = JSON.stringify(c.profil || {}) + (pel ? pel.length : 0);
          if (cle !== v.cle) { FAB.appliquerProfil(v, c.profil, pel); v.cle = cle; }
          v.profilVu = c.profil;
        }
        // corps
        C.reglages(c, regl);
        const sq = st.sq;
        u.uShape.value = st.arrivee != null && temps - st.arrivee < 1.6 ? regl.shape * lisse(0, 1.6, temps - st.arrivee) : regl.shape;
        u.uHeight.value = regl.height * (1 - sq);
        u.uLarge.value = regl.large / Math.sqrt(Math.max(0.4, 1 - sq));
        u.uStretch.value = regl.stretch; u.uReach.value = regl.reach; u.uBend.value = regl.bend;
        u.uTwist.value = regl.twist + st.tw; u.uBud.value = regl.bud;
        u.uPenche.value.set(regl.pencheX + st.lx, regl.pencheZ + st.lz);
        u.uForme2.value.set(regl.goutte, regl.coeur, regl.vague, 0);
        u.uHerisse.value = regl.herisse;
        u.uEnduit.value = clamp(+c.enduit || 0);
        if (c.enduit > 0.01) { try { const e = c.enduitCouleur || c.enduitTeinte; if (Array.isArray(e)) u.uEnduitC.value.setRGB(e[0], e[1], e[2]); else if (e) u.uEnduitC.value.set(e); } catch (er) {} }
        // lueur de parole
        let tR = 0, tG = 0, tB = 0, tF = 0;
        if (c.teinte) { try { tmpC.set(Array.isArray(c.teinte) ? tmpC.setRGB(c.teinte[0], c.teinte[1], c.teinte[2]) : c.teinte); tR = tmpC.r; tG = tmpC.g; tB = tmpC.b; tF = Number.isFinite(c.teinteForce) ? c.teinteForce : 0.6; } catch (er) {} }
        else if (Array.isArray(c.lueur)) { const l = c.lueur, n = Math.hypot(l[0], l[1], l[2]); if (n > 1e-4) { tR = Math.max(0, l[0]) * 8 + 0.02; tG = Math.max(0, l[1]) * 8 + 0.02; tB = Math.max(0, l[2]) * 8 + 0.02; tF = clamp(n * 12); } }
        u.uTeinte.value.set(tR, tG, tB, clamp(tF));
        u.uSel.value = st.sel;
        u.uVolute.value = st.lacet0 || 0;
        // pose
        eCre.set(c.tangage || 0, c.lacet || 0, (c.roulis || 0) + st.flip, 'YXZ'); _q.setFromEuler(eCre);
        let r = o.r, cx = o.cx, cz = o.cz;
        let cy = a ? o.cy : c.y + C.demiHauteur(c, st.flip) + st.hop;
        if (st.glisse) { const w = 1 - lisse(0, 0.8, temps - st.glisse.t0); if (w <= 0) st.glisse = null; else { cx += st.glisse.dx * w; cz += st.glisse.dz * w; } }
        if (st.grandir) { const w = 1 - lisse(0, 1.6, temps - st.grandir.t0); if (w <= 0) st.grandir = null; else { const r2 = mix(r, st.grandir.r0, w); cy += (r2 - r) * 0.9; r = r2; } }
        // toute autre variation de taille (après une mitose, croissance) se fait en douceur
        if (a || st.grandir || st.rL == null) st.rL = r;
        else { st.rL = damp(st.rL, r, 1.8, dt); if (Math.abs(st.rL - r) > 1e-4) { cy += (st.rL - r) * 0.9; r = st.rL; } else st.rL = r; }
        // le corps du moteur reçu a un rayon 1 : l'échelle du groupe est le rayon du monde (la reçue : p.size)
        const k = r / C.rayon(c);
        v.groupe.position.set(cx, cy, cz);
        v.groupe.quaternion.copy(_q);
        v.groupe.scale.setScalar(r);
        v.groupe.visible = true;
        v.groupe.updateMatrixWorld(true);
        C.demiAxes(c, ax, regl); ax[0] *= k; ax[1] *= k; ax[2] *= k;
        brosses(c, st, _q, cx, cy, cz, dt);
        for (let j = 0; j < 2; j++) {
          const s = st.slots[j], suf = j ? 'B' : 'A';
          u['uBrush' + suf].value.set(s.n[0], s.n[1], s.n[2]); u['uDir' + suf].value.set(s.d[0], s.d[1], s.d[2]);
          u.uPress.value.setComponent(j, s.press);
        }
        // plans de contact en repère local (sphère unité du corps reçu)
        for (let k = 0; k < 2; k++) {
          const pl = o.plans && o.plans[k], U4 = u.uContact.value[k];
          if (!pl || o.a) { U4.set(0, 0, 0, 9); continue; }
          _n.set(pl[0], pl[1], pl[2]).applyQuaternion(inv.copy(_q).invert());
          U4.set(_n.x, _n.y, _n.z, pl[3] / Math.max(1e-4, r));
        }
        u.uWorldView.value.copy(oeil);
        u.uLocalView.value.copy(oeil).applyQuaternion(inv.copy(_q).invert());
        u.uTime.value = temps + st.decal;
        u.uNight.value = nuit;
        const dx = (cx - cam.aim.x) * 4, dz = (cz - cam.aim.z) * 4 + 0.25;
        const spot = Math.exp(-((dx * 0.34) ** 2 + (dz * 0.435) ** 2));
        u.uSpot.value = spot;
        lanterne(c, cy, u.uLamp.value);
        u.uInertia.value = Number.isFinite(c.inertie) ? c.inertie : st.inertie;
        u.uEchelle.value = C.ECHELLE;
        u.uTeinteJour.value.copy(teinteJour); u.uDore.value = (1 - nuit) * jourDore;
        if (a) u.uMorph.value.set(a.e, a.j, a.phase, a.type); else u.uMorph.value.set(-1, 0, 0, 0);
        // nombre de mèches (budget constant de la reçue) ; la créature suivie, caressée ou touchée les a toutes
        // (la reçue : toutes ses mèches seulement à la créature qu'on édite ; ici à celle qu'on touche)
        const proche = forceLOD === 'P' || (c.brosses && c.brosses.length) || st.appui;
        const importance = clamp(o.px / 70, 0.67, 1);
        let fac = proche ? 1 : importance * clamp(2.91 / Math.max(1, nPres + nVel * 0.5), plancher, 0.96);
        // grande à l'écran (gros plan, cadrage du refuge) : chaque mèche couvre plus de pixels ; on en dessine un peu
        // moins pour que le coût de remplissage reste celui de la reçue (même nombre de couches de poil par pixel ou presque)
        fac *= clamp(62 / Math.max(1, o.px), 0.72, 1);
        if (o.velours) fac = 0.09;
        u.uVelours.value = o.velours ? 1 : 0;
        if (v.velours !== o.velours) { v.velours = o.velours; v.peau.geometry = o.velours || !NIVEAUX[niveau].peauFine ? geoPeauBas : geoPeau; }
        v.brins = Math.floor(q.meches * fac * brinsK);
        v.immobile = Math.floor(RACINES / Math.max(1, nVis * 0.35));
        // ombre douce sous la créature (décalque)
        if (no < MAXO && !(a && a.type === 0 && a.phase > 0.02 && a.j > 0)) {
          const s0 = solSous(c), haut = Math.max(0, c.y + st.hop - s0) * 4; // unités de la reçue
          const rr = a ? a.r : r;
          A[no * 4] = cx + 0.0125; A[no * 4 + 1] = s0 + 0.009; A[no * 4 + 2] = cz + 0.011; A[no * 4 + 3] = rr * (1.45 + 0.3 * haut);
          B[no * 3] = (1.3 + regl.stretch) / 0.91 * Math.max(1, regl.large * 0.95); B[no * 3 + 1] = -(c.lacet || 0);
          B[no * 3 + 2] = (0.86 / (1 + haut * 0.85)) * mix(1, 0.5 + spot * 0.28, nuit) * 0.91;
          A[no * 4 + 3] *= 0.91;
          no++;
        }
      }
      OMB.g.instanceCount = no; OMB.a.needsUpdate = true; OMB.b.needsUpdate = true;
      dernier = { visibles: nVis, dessinees: dessin.length };
      // ménage des états oubliés
      if (nbImages % 300 === 0) for (const [id, st] of etat) if (nbImages - st.vu > 600) etat.delete(id);
    }
    const tmpC = new THREE.Color();

    function majOndes(dt) {
      for (const r of ondes) {
        if (!r.mesh.visible) continue;
        r.t += dt; r.mesh.visible = r.t < 0.85;
        const u = r.mesh.material.uniforms;
        u.uAge.value = r.t / 0.85; u.uGlow.value = r.amp * (1 - r.t / 0.85) ** 2; u.uNight.value = nuit;
      }
      repereMesh.visible = !!repere;
      if (repere) {
        const y = Number.isFinite(repere.y) ? repere.y : (decor && decor.hauteur ? (decor.hauteur(repere.x, repere.z) || 0) : 0);
        repereMesh.position.set(repere.x, y + 0.012, repere.z); repereMesh.scale.setScalar(0.145);
        repereMesh.material.uniforms.uGlow.value = 0.48 + 0.18 * Math.sin(temps * 5); repereMesh.material.uniforms.uNight.value = nuit;
      }
    }

    /* ── Qualité : la brique commune QUALITE si elle est chargée, sinon le même juge en interne ── */
    let Q = null;
    const durees = []; let horloge = 0, prochaine = 4, bloque = 0, ips = 0;
    function appliquerNiveau(n) {
      if (!NIVEAUX[n]) return;
      const avant = niveau; niveau = n;
      const g = NIVEAUX[n].peauFine ? geoPeau : geoPeauBas;
      for (const v of visuels) v.peau.geometry = v.velours ? geoPeauBas : g;
      redimensionner();
      if (decor && typeof decor.qualite === 'function') { try { decor.qualite(n); } catch (e) {} }
      if (avant !== n || true) RF.emit && RF.emit('rendu:qualite', { niveau: n, echelle });
    }
    if (window.QUALITE && typeof QUALITE.creer === 'function') {
      try {
        Q = QUALITE.creer({ niveaux: ORDRE, cle: 'voyages-refuge-v2', mode: opts.qualite && opts.qualite !== 'auto' ? opts.qualite : 'auto',
          surChange(n, info) { echelle = info && Number.isFinite(info.echelle) ? info.echelle : 1; appliquerNiveau(n); } });
        niveau = Q.niveau || niveau; echelle = Q.echelle || 1;
      } catch (e) { console.warn('[rendu] QUALITE', e); Q = null; }
    }
    if (!Q) {
      try {
        const tactile = (navigator.maxTouchPoints || 0) > 0, petit = Math.min(screen.width, screen.height) < 820, mem = navigator.deviceMemory || 8;
        niveau = mem <= 3 ? 'reduite' : tactile && petit ? 'legere' : 'equilibree';
      } catch (e) { niveau = 'equilibree'; }
    }
    function mesurer() {
      if (RF.enEntree) { horloge = 0; return; }   // un lieu se prépare : la cadence bridée n'est pas jugée
      const t = performance.now() / 1000, d = horloge ? t - horloge : 0; horloge = t;
      if (d > 0 && d < 2) durees.push(Math.min(d, 0.5));
      if (durees.length > 150) durees.shift();
      if (durees.length >= 12) { const s = durees.slice(-60).sort((a, b) => a - b); ips = 1 / s[s.length >> 1]; }
      if (Q) { try { Q.image(); } catch (e) {} return; }
      if (mode !== 'auto' || temps < prochaine || durees.length < 20 || document.hidden) return;
      const s = durees.slice(-64).sort((a, b) => a - b), med = s[s.length >> 1], lent = s[Math.floor(s.length * 0.86)];
      const i = ORDRE.indexOf(niveau);
      if (med > 0.038 || lent > 0.066) {
        if (i > 0 && echelle >= 1) appliquerNiveau(ORDRE[i - 1]);
        else if (echelle > 0.61) { echelle = Math.max(0.6, echelle * 0.85); redimensionner(); }
        bloque = temps + 20;
      } else if (med < 0.0178 && lent < 0.0215 && temps > 8 && temps > bloque) {
        if (echelle < 1) { echelle = Math.min(1, echelle / 0.85); redimensionner(); }
        else if (i < ORDRE.length - 1) appliquerNiveau(ORDRE[i + 1]);
      }
      prochaine = temps + 4; durees.length = 0;
    }
    function qualite(qn) {
      mode = qn === 'auto' || !NIVEAUX[qn] ? 'auto' : qn;
      if (Q) { try { Q.mode(mode); if (mode !== 'auto') { echelle = 1; appliquerNiveau(mode); } } catch (e) {} return; }
      echelle = 1;
      appliquerNiveau(mode === 'auto' ? niveau : mode);
      durees.length = 0; prochaine = temps + 3;
    }
    function redimensionner() {
      largeur = Math.max(1, canvas.clientWidth || canvas.width || 1);
      hauteur = Math.max(1, canvas.clientHeight || canvas.height || 1);
      aspect = largeur / hauteur;
      const q = NIVEAUX[niveau], budget = Math.sqrt(q.budget / (largeur * hauteur));
      const toile = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(Math.max(toile * 0.7 /* plancher : flou en dessous */, Math.min(toile, q.dpr, budget) * echelle));
      renderer.setSize(largeur, hauteur, false);
    }

    /* ── Image ── */
    function image(dt, m) {
      dt = clamp(+dt || 0, 0, 0.25);
      if (m) monde = m;
      if (contextePerdu) return;
      temps += dt; nbImages++;
      partages.uTemps.value = temps;
      if (canvas.clientWidth !== largeur || canvas.clientHeight !== hauteur) redimensionner();
      const h = heureDuRendu();
      partages.uHeure.value = h;
      nuit = damp(nuit, nuitDe(h), 7, cam.premier ? 1e3 : dt); if (Math.abs(nuit - nuitDe(h)) < 0.004) nuit = nuitDe(h);
      partages.uNuit.value = nuit;
      teinteJour.copy(JOUR).lerp(BLANC, Math.max(nuit, 1 - jourDore));
      if (monde && monde.selection !== undefined) selection = monde.selection;
      majCamera(dt);
      const t0 = performance.now();
      if (apparition) { apparition = false; for (const c of visibles()) etatDe(c).grandir = { r0: 0.02, t0: temps - 0.25 }; }
      preparer(dt);
      // premier emploi de la fourrure : la peau, puis les mèches, chauffées chacune dans son image ; ensuite les créatures éclosent
      if (prechauffe && !aChauffer.length && visuels.length) { const v = visuels[0]; if (prechauffe === 1) aChauffer = [v.peau]; else if (prechauffe === 2) aChauffer = [v.meches]; else apparition = true; prechauffe = prechauffe < 3 ? prechauffe + 1 : 0; if (!prechauffe) poilVu = true; }
      groupe.visible = poilVu;
      majOndes(dt);
      if (decor && decor.agres) for (const a of decor.agres) if (typeof a.animer === 'function') { try { a.animer(temps, a.etat || null); } catch (e) {} }
      if (decor && typeof decor.animer === 'function') { try { decor.animer(dt, temps, h); } catch (e) { if (!avertiAnimer) { avertiAnimer = true; console.warn('[rendu] decor.animer', e); } } }
      const t1 = performance.now();
      if (aChauffer.length) chauffer(aChauffer.shift()); else if (chauffes.length) chaufferDecors(t1);
      renderer.render(scene, camera); if (chutPremier) { chutPremier(); chutPremier = null; }
      if (RF.enEntree && !borne) { borne = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); borneT = performance.now(); gl.flush(); }
      const t2 = performance.now();
      chrono.prep = mix(chrono.prep, t1 - t0, 0.1); chrono.rendu = mix(chrono.rendu, t2 - t1, 0.1);
      mesurer();
    }

    /* ── Décor ── */
    // Avant de montrer un décor : ses programmes, puis (si une scène vit déjà) ses géométries et ses peintures, un maillage par image.
    // o = { presse(), calme() } : au repos, tout attend le calme, sauf si l'on se met à l'attendre.
    async function preparerDecor(d, m, premier, o) {
      const L = [], presse = o ? o.presse : () => true, repos = o ? () => o.presse() || o.calme() : null; d.racine.updateMatrixWorld(true); d.racine.traverse((x) => { if (x.material) L.push(x); });
      if (!premier && m && m.creatures.some((c) => c && c.fusion)) await compilerPoil(1);
      if (!premier && !o) return;
      await compiler(L.filter((x) => x.visible), repos, true);
      compiler(L.filter((x) => !x.visible), o ? o.calme : m && m._calme);
      if (contextePerdu) return;
      if (premier) { redimensionner(); let n = 0; for (const x of L) if (x.visible && x.geometry) { if (n++ % 3 === 0) await new Promise((ok) => { let vu = 0; const f = () => { if (!vu++) ok(); }; requestAnimationFrame(f); setTimeout(f, 60); }); chauffer(x); } return; }
      await new Promise((ok) => {
        const w = { L: L.filter((x) => x.geometry), ok, presse, calme: o.calme, reste: o.reste }; w.n = w.L.length; if (!w.L.length) { ok(); return; } chauffes.push(w);
        let t = 0; const garde = setInterval(() => { if (!chauffes.includes(w)) clearInterval(garde); else if (presse() && ++t > 12) { clearInterval(garde); chauffes.splice(chauffes.indexOf(w), 1); ok(); } }, 500);   // (page cachée : on n'attend pas)
      });
    }
    function chargerDecor(d, m) {
      if (m) monde = m;
      if (decor && decor.racine && decor.racine.parent) decor.racine.parent.remove(decor.racine);
      decor = d || null;
      if (decor && decor.racine) scene.add(decor.racine);
      sol.visible = !(decor && decor.racine);
      const b = decor && decor.bornes;
      Object.assign(bornes, { x0: -16, x1: 16, z0: -8, z1: 8, y1: 6 }, b || {});
      const fond = decor && decor.lumiere && decor.lumiere.fond;
      try { renderer.setClearColor(fond ? new THREE.Color(fond) : new THREE.Color(0x24272e), 1); } catch (e) {}
      cam.premier = true; cam.position = null;
      if (decor && typeof decor.qualite === 'function') { try { decor.qualite(niveau); } catch (e) {} }
    }

    /* ── Sélection au doigt et projections ── */
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plan = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    function rayonDepuis(x, y) { ndc.set((x / largeur) * 2 - 1, 1 - (y / hauteur) * 2); ray.setFromCamera(ndc, camera); return ray.ray; }
    function versEcran(p) {
      tmpV.set(p.x, p.y, p.z).project(camera);
      const vis = tmpV.z < 1 && tmpV.z > -1 && Math.abs(tmpV.x) < 1.15 && Math.abs(tmpV.y) < 1.15;
      return { x: (tmpV.x + 1) / 2 * largeur, y: (1 - tmpV.y) / 2 * hauteur, visible: vis };
    }
    function taillePx(c) { return C.rayon(c) * hauteur / Math.max(1e-3, cam.h); }
    function choisir(x, y) {
      const r = rayonDepuis(x, y);
      let best = null, bt = Infinity;
      const q4 = [0, 0, 0, 1];
      for (const c of visibles()) {
        const st = etat.get(c.id);
        eCre.set(c.tangage || 0, c.lacet || 0, (c.roulis || 0) + (st ? st.flip : 0), 'YXZ'); _q.setFromEuler(eCre);
        q4[0] = _q.x; q4[1] = _q.y; q4[2] = _q.z; q4[3] = _q.w;
        C.demiAxes(c, ax);
        const cy = c.y + C.demiHauteur(c, st ? st.flip : 0) + (st ? st.hop : 0);
        const px = taillePx(c);
        const marge = 1.22 + Math.max(0, (22 - px) / 22) * 1.2; // le poil, et un doigt pour les petites lointaines
        const h = C.toucheEllipsoide(r.origin, r.direction, c.x, cy, c.z, q4, ax, marge);
        if (h && h.t < bt) { bt = h.t; best = { c, h }; }
      }
      if (best) {
        const p = r.at(best.h.t, new THREE.Vector3());
        return { creature: best.c.id, point: { x: p.x, y: p.y, z: p.z }, local: best.h.local };
      }
      let proche = null, dmin = 38;
      const tester = (pos, res) => { if (!pos) return; const e = versEcran(pos); if (!e.visible) return; const d = Math.hypot(e.x - x, e.y - y); if (d < dmin) { dmin = d; proche = res; } };
      if (decor) {
        for (const a of decor.agres || []) for (const an of a.ancres || []) tester(an, { agres: a.id });
        for (const s of decor.sources || []) tester(s.pos, { source: s.id });
      }
      if (proche) return proche;
      if (decor && decor.racine) {
        ray.layers.set(0);
        const hits = ray.intersectObject(decor.racine, true);
        for (const h of hits) {
          const o = h.object;
          if (!o.visible || o.userData.fond || (o.material && o.material.transparent && o.material.opacity < 0.2)) continue;
          const sol = { x: h.point.x, y: h.point.y, z: h.point.z };
          for (let q = o; q && q !== decor.racine.parent; q = q.parent) {
            const u = q.userData || {};
            if (u.sources && h.instanceId != null && u.sources[h.instanceId] != null) return { source: u.sources[h.instanceId], sol };
            if (u.source != null) return { source: u.source, sol };
            if (u.agres != null) return { agres: u.agres, sol };
            if (u.bauge) return { sol, bauge: true };
          }
          const ag = RF.agres && RF.agres.touche && RF.agres.touche(decor, sol); if (ag) return { agres: ag, sol };
          return { sol };
        }
      }
      if (decor && typeof decor.hauteur === 'function') {
        let t = 0, pas = 0.1, prec = null;
        for (let i = 0; i < 600; i++) {
          const p = r.at(t, tmpV); let hg = 0; try { hg = decor.hauteur(p.x, p.z) || 0; } catch (e) {}
          if (p.y <= hg) { if (prec != null) { const pp = r.at(t - pas * 0.5, tmpV2); return { sol: { x: pp.x, y: hg, z: pp.z } }; } return { sol: { x: p.x, y: hg, z: p.z } }; }
          prec = t; t += pas;
        }
      }
      const p = r.intersectPlane(plan, tmpV);
      return p ? { sol: { x: p.x, y: 0, z: p.z } } : null;
    }

    /* ── Commandes de vue ── */
    function vue(nom, o) {
      o = o || {};
      if (nom === 'coupe') nom = 'village';
      if (!['village', 'famille', 'suivre', 'bauge', 'refuge'].includes(nom)) nom = 'refuge';
      if (nom !== cam.vue || o.pres) cam.zoom = o.pres ? 0.8 : 1;
      cam.vue = nom;
      cam.cible = o.cible != null ? o.cible : (nom === 'suivre' || nom === 'famille' ? cam.cible : null);
      cam.cellule = o.cellule != null ? o.cellule : null;
      cam.position = o.position ? { x: o.position.x, y: o.position.y, z: o.position.z } : null;
      if (nom === 'village' && !cam.position) {
        const cd = camDecor('village');
        cam.position = cd && cd.cible ? Object.assign({}, cd.cible) : { x: cam.aim.x, y: cam.aim.y, z: cam.aim.z };
      }
    }
    function deplacer(dx, dy) {
      if (cam.vue !== 'village') return; // vues intimes : la caméra suit, elle ne se déplace pas au doigt
      const k = cam.h / hauteur, ca = Math.cos(cam.angle), sa = Math.sin(cam.angle);
      const p = cam.position || { x: cam.aim.x, y: cam.aim.y, z: cam.aim.z };
      p.x = clamp(p.x - dx * k, bornes.x0, bornes.x1);
      // glisser vers le haut de l'écran = regarder plus loin (le long du « haut » de l'écran)
      p.y = clamp(p.y + dy * k * ca, -1, bornes.y1); p.z = clamp(p.z - dy * k * sa, bornes.z0, bornes.z1);
      cam.position = p;
    }
    function zoomer(rapport) {
      const lim = cam.vue === 'village' ? [0.4, 1.7] : [0.55, 2.2];
      cam.zoom = clamp(cam.zoom * (rapport || 1), lim[0], lim[1]);
    }

    /* ── Photo : l'écran tel quel, ou HD en 4 tuiles depuis la même pose (pas de grand tampon multi-échantillonné) ── */
    function photo(o) {
      if (!(o && o.hd)) { renderer.render(scene, camera); try { return canvas.toDataURL('image/png'); } catch (e) { return null; } }
      const cv = document.createElement('canvas');
      const sc = Math.min(2560 / Math.max(largeur, hauteur), Math.sqrt(4250000 / largeur / hauteur));
      const w = Math.round(largeur * sc * 0.5), h = Math.round(hauteur * sc * 0.5);
      cv.width = 2 * w; cv.height = 2 * h;
      const ctx = cv.getContext('2d', { alpha: false }), ratio = renderer.getPixelRatio();
      const sprites = [repereMesh, ...ondes.map((r) => r.mesh)], vus = sprites.map((s) => s.visible);
      try {
        photoEnCours = true;
        for (const v of visuels) v.peau.geometry = geoPeau;
        sprites.forEach((s) => (s.visible = false));
        renderer.setDrawingBufferSize(w, h, 1);
        for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
          camera.setViewOffset(w * 2, h * 2, i * w, j * h, w, h);
          renderer.render(scene, camera);
          ctx.drawImage(renderer.domElement, w * i, h * j);
        }
        if (renderer.getContext().isContextLost()) throw new Error('contexte perdu');
        return cv.toDataURL('image/jpeg', 0.965);
      } catch (e) { console.warn('[rendu] photo HD', e); return null; }
      finally {
        photoEnCours = false;
        const g = NIVEAUX[niveau].peauFine ? geoPeau : geoPeauBas;
        for (const v of visuels) v.peau.geometry = v.velours ? geoPeauBas : g;
        camera.clearViewOffset(); sprites.forEach((s, i) => (s.visible = vus[i]));
        renderer.setDrawingBufferSize(largeur, hauteur, ratio);
        renderer.render(scene, camera);
        cv.width = cv.height = 1;
      }
    }
    function detruire() {
      try { if (Q) Q.detruire(); } catch (e) {}
      renderer.dispose();
      for (const g of [geoPeau, geoPeauBas, geoMeches, geoPlan, OMB.g]) g.dispose();
    }

    /* ── Réflexes visuels immédiats (l'interface les déclenche au toucher, sans attendre la simulation) ── */
    function reflexe(id, nom, o) {
      o = o || {};
      const c = trouverCreature(id); if (!c) return false;
      const st = etatDe(c), f = clamp(o.force == null ? 1 : +o.force, 0, 1.5), doux = mouvementReduit ? 0.5 : 1;
      const loc = Array.isArray(o.local) ? o.local : null;
      switch (nom) {
        case 'appui':
          st.appui = true; st.sqv += 0.8 * doux;
          // elle s'appuie vers le doigt : le haut du corps penche du côté touché (repère local x avant, z côté)
          if (loc) { st.lxT = clamp(-loc[0] * 0.22, -0.2, 0.2); st.lzT = clamp(-loc[2] * 0.22, -0.2, 0.2); }
          break;
        case 'relache': st.appui = false; st.sqv -= 0.6 * doux; break;
        case 'tapote':
          if (!st.enVol) { st.enVol = true; st.hopv = (1.15 + 0.55 * f) * doux * Math.sqrt(C.rayon(c) / 0.26); st.hop = 0.0001; }
          st.sqv += 4.2 * f * doux; st.vitPoil += 2.6 * f; break;
        case 'chatouille': st.twA = Math.min(0.9, st.twA + 0.5 * f * doux); st.twT = 0; st.vitPoil += 1.4 * f; break;
        case 'retourne': if (st.flipT < 0) st.flipT = 0; st.vitPoil += 1.2; break;
        case 'ondule': st.vitPoil += 1.6 * doux; st.sqv += 1.2 * doux; break;
        case 'mange': st.sqv += 2.6 * doux; setTimeout(() => { st.sqv += 2.2 * doux; }, 260); break;
        default: return false;
      }
      return true;
    }

    redimensionner();
    if (opts.qualite && opts.qualite !== 'auto') qualite(opts.qualite); else appliquerNiveau(niveau);

    return {
      nom: 'three.js ' + THREE.REVISION + ' · pelage du moteur reçu, caméra orthographique',
      renderer, scene, camera, uniformes: U, partages,
      libre, chargerDecor, preparerDecor, compiler, compilerPoil, ondesACompiler: () => [ondes[0].mesh], image, vue, deplacer, zoomer, choisir, versEcran, taillePx, redimensionner, qualite, photo, detruire, reflexe,
      tourner() {},
      ecoute() { return { x: cam.aim.x, y: cam.aim.y, z: cam.aim.z, rayon: cam.h * Math.max(1, aspect) * 0.5 }; },
      onde(p, amp) {
        if (!p) return;
        const r = ondes[iOnde++ % ondes.length];
        const y = Number.isFinite(p.y) ? p.y : (decor && decor.hauteur ? (decor.hauteur(p.x, p.z) || 0) : 0);
        r.t = 0; r.amp = amp == null ? 1 : amp; r.mesh.visible = true; r.mesh.position.set(p.x, y + 0.011, p.z); r.mesh.scale.setScalar(0.25);
      },
      repere(p) { repere = p ? { x: p.x, y: p.y, z: p.z } : null; },
      capacite() { return { creatures: MAXV, proches: PROCHES }; },
      // essais : l'état visuel d'une créature (réflexes en cours)
      etatVisuel(id) { const st = etat.get(id); return st ? { ecrase: +st.sq.toFixed(3), saut: +st.hop.toFixed(3), tortille: +st.tw.toFixed(3), retourne: +st.flip.toFixed(3), appui: st.appui, poil: +st.inertie.toFixed(3), pression: [+st.slots[0].press.toFixed(3), +st.slots[1].press.toFixed(3)] } : null; },
      reglages(o) { if (o && 'mouvementReduit' in o) mouvementReduit = !!o.mouvementReduit; if (o && Number.isFinite(o.jourDore)) jourDore = clamp(o.jourDore); if (o && Number.isFinite(o.brins)) brinsK = clamp(o.brins, 0.2, 1.5); },
      silhouettes() {},
      niveauDetail(x) { forceLOD = x || null; },
      forcerHeure(h) { heureForcee = Number.isFinite(h) ? ((h % 1) + 1) % 1 : null; },
      coupe(k) { if (decor && typeof decor.coupe === 'function') { try { decor.coupe(k == null ? 1 : clamp(k)); } catch (e) {} } },
      selectionner(id) { selection = id; },
      mesures() {
        const i = renderer.info.render;
        return { ips: Math.round(ips * 10) / 10, qualite: mode, niveau, echelle: +echelle.toFixed(2), appels: i.calls, triangles: i.triangles,
          creatures: dernier.dessinees, vue: cam.vue, hauteurVue: +cam.h.toFixed(3), nuit: +nuit.toFixed(2),
          pixels: Math.round(renderer.domElement.width * renderer.domElement.height),
          ms: { creatures: +chrono.prep.toFixed(2), rendu: +chrono.rendu.toFixed(2) } };
      },
      get vueActuelle() { return cam.vue; },
    };
  }

  RF.rendu = { creer, NIVEAUX, partages };
})();

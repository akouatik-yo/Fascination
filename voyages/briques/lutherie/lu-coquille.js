/* L'Orchestre impossible (module lutherie) · la coquille : l'atelier (accueil), le passage vers un instrument, les chaises, les capteurs,
   les réglages. Un seul canevas, un seul moteur de rendu ; chaque instrument a sa scène et sa caméra. */
'use strict';
(function () {
  const LU = window.LU = window.LU || {}; LU.instruments = LU.instruments || [];

  /* les dix, dans l'ordre de l'atelier (fond puis établi). Une déclaration lu-i-*.js du même id prend la place. */
  const DIX = [
    { id: 'arche', nom: 'L’Arche invisible', geste: !window.VoyagesAndroid && matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Clique dans le vide, puis ailleurs : une corde se tend. Pince-la en glissant.' : 'Deux doigts tendent une corde. Pince, penche, souffle.', modele: 'corde' },
    { id: 'galets', nom: 'La Chorale de cailloux', geste: 'Fredonne. Ils vont reprendre. À leur façon.', modele: 'formants' },
    { id: 'ombres', nom: 'Le Chœur des ombres', geste: 'Passe ta main devant la lumière : une voix s’ouvre.', modele: 'formants' },
    { id: 'verres', nom: 'Les Verres mouillés', geste: 'Frotte le bord. Penche : l’eau voyage et la note avec.', modele: 'verre' },
    { id: 'carillon', nom: 'Le Carillon des vents', geste: 'Tourne sur toi-même : chaque mur a ses cloches.', modele: 'porcelaine' },
    { id: 'grognon', nom: 'Le Grognon', geste: 'Il boude. Gonfle-le quand même.', modele: 'cuivre' },
    { id: 'manege', nom: 'Le Manège des illusions', geste: 'Tourne la manivelle : ça monte, ça monte, sans jamais arriver.', modele: 'shepard' },
    { id: 'rouleuse', nom: 'La Rouleuse de billes', geste: 'Pose des lames, penche, laisse rouler.', modele: 'bille' },
    { id: 'orage', nom: 'La Dompteuse d’orage', geste: 'Ta main au-dessus : les méduses viennent chanter.', modele: 'meduse' },
    { id: 'boite', nom: 'La Boîte à musique à percer', geste: 'Perce le rouleau du doigt, tourne à ton allure.', modele: 'peigne' }
  ];
  const NOTES = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'];
  const GAMMES = ['majeure', 'mineure', 'pentatonique', 'dorienne', 'hirajoshi', 'tons'];
  const NOM_GAMME = { majeure: 'majeure', mineure: 'mineure', pentatonique: 'pentatonique', dorienne: 'dorienne', hirajoshi: 'hirajōshi', tons: 'par tons' };
  /* pourquoi on demande, instrument par instrument (un instrument peut déclarer les siennes : raisons: { micro: {…} }) */
  const SANS_M = 'Sans micro : la poire « Souffler » et tes doigts font la même chose.';
  const RAISONS = {
    arche: { micro: { titre: 'Ton souffle sur les cordes', raison: 'Pour que ton souffle fasse chanter les cordes, comme un vent entre des fils, il faut que je l’entende.', sans: SANS_M } },
    verres: { micro: { titre: 'Ton souffle sur l’eau', raison: 'Pour que ton souffle fasse murmurer les verres, il faut que je l’entende.', sans: SANS_M } },
    galets: { micro: { titre: 'Ta chanson pour les galets', raison: 'Pour que les galets répètent ta chanson, il faut que j’entende ta voix.', sans: 'Sans micro, tu tapotes la phrase sur les galets.' } },
    grognon: { micro: { titre: 'Du souffle pour le Grognon', raison: 'Pour que le Grognon reçoive ton souffle en pleine figure, il faut que je l’entende.', sans: SANS_M } },
    ombres: { camera: { titre: 'Tes ombres', raison: 'Pour que ta main devant la lumière ouvre des voix, il faut que je regarde la feuille éclairée.', sans: 'Sans caméra, un rideau s’ouvre sous ton doigt.' } },
    orage: { camera: { titre: 'Ta main au-dessus des méduses', raison: 'Pour que les méduses suivent ta main sans que tu les touches, il faut que je la voie.', sans: 'Sans caméra, ton doigt les attire.' } }
  };
  const NOM_COURT = { boite: 'La Boîte à musique' }; /* sous l'objet, une seule ligne */
  const lire = (c, d) => { try { const v = JSON.parse(localStorage.getItem('voyages.lutherie.' + c)); return v == null ? d : v; } catch (e) { return d; } };
  const ecrire = (c, v) => { try { localStorage.setItem('voyages.lutherie.' + c, JSON.stringify(v)); } catch (e) { /* mémoire pleine ou privée */ } };
  const el = (tag, cls, parent, texte) => { const e = document.createElement(tag); if (cls) e.className = cls; if (texte != null) e.textContent = texte; if (parent) parent.appendChild(e); return e; };
  const bouton = (cls, parent, texte, f) => { const b = el('button', cls, parent, texte); b.type = 'button'; if (f) b.addEventListener('click', f); return b; };
  const image = () => new Promise((r) => { let fait = false; const f = () => { if (!fait) { fait = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 100); });
  const delai = (p, ms) => Promise.race([Promise.resolve(p).catch((e) => console.warn(e)), new Promise((r) => setTimeout(r, ms))]);
  const doux = (x) => x * x * (3 - 2 * x);

  LU.demarrer = function () {
    if (LU.ui) return;
    window.VOYAGES_PREPARE = { scene: 'atelier', fait: 0, total: 1 };
    /* ── replis si le son n'est pas là (la page reste jouable et les essais tournent) ── */
    if (!LU.son) LU.son = { muet: true, reveiller() {}, silence() {}, maintenant: () => performance.now() / 1000, niveau: () => 0, voix: () => ({ attaque() {}, regler() {}, lacher() {} }) };
    if (!LU.gamme) {
      const PAS = { majeure: [0, 2, 4, 5, 7, 9, 11], mineure: [0, 2, 3, 5, 7, 8, 10], pentatonique: [0, 2, 4, 7, 9], dorienne: [0, 2, 3, 5, 7, 9, 10], hirajoshi: [0, 2, 3, 7, 8], tons: [0, 2, 4, 6, 8, 10] };
      LU.gamme = {
        tonique: 2, nom: 'pentatonique', libre: false,
        degre(n) { const p = PAS[this.nom] || PAS.pentatonique, L = p.length, o = Math.floor(n / L); return 261.625565 * Math.pow(2, (this.tonique + p[n - o * L] + 12 * o) / 12); },
        juste(f) { if (this.libre || !(f > 0)) return f; let mieux = f, e = 9; for (let n = -30; n <= 30; n++) { const g = this.degre(n), d = Math.abs(Math.log2(g / f)); if (d < e) { e = d; mieux = g; } } return mieux; }
      };
    }
    const reglage = lire('gamme', null);
    if (reglage) { try { Object.assign(LU.gamme, reglage); } catch (e) { /* lecture seule */ } }

    /* un instrument construit dit lui-même comment on le joue */
    const defs = DIX.map((d) => { const x = LU.instruments.find((q) => q.id === d.id) || null; return Object.assign({}, d, x ? { nom: x.nom || d.nom, geste: x.geste || d.geste } : null, { def: x }); });
    for (const x of LU.instruments) if (!defs.find((d) => d.id === x.id)) defs.push({ id: x.id, nom: x.nom, geste: x.geste, def: x });
    const fiche = (id) => defs.find((d) => d.id === id);

    /* ── la page ── */
    const racine = el('div', 'lu', document.body);
    const toile = el('canvas', 'lu-toile', racine);
    const etiquettes = el('div', 'lu-etiquettes', racine);
    const calques = el('div', 'lu-calques', racine);
    const haut = el('header', 'lu-haut', racine);
    const retourB = bouton('lu-b lu-retour', haut, '‹ Atelier', () => revenir());
    const titre = el('div', 'lu-titre', haut);
    const titreN = el('b', null, titre), titreG = el('span', null, titre);
    const demoB = bouton('lu-b', haut, 'Écoute-le', () => demo());
    const concertB = bouton('lu-b', haut, 'Petit concert', () => concert());
    bouton('lu-b', haut, 'Réglages', () => { panneau.hidden = !panneau.hidden; majReglages(); });
    const chaisesB = bouton('lu-b lu-chaises-b', haut, 'Chaises', () => toucherBouton());
    bouton('lu-b lu-silence', haut, 'Silence', () => silence());
    const chaisesD = el('aside', 'lu-chaises', racine);
    const petit = () => window.innerHeight < 520;
    let ouvertes = false;
    const montrees = () => !petit() || ouvertes;
    function deplier(oui) { ouvertes = oui; racine.classList.toggle('lu-ouvertes', oui); chaisesB.setAttribute('aria-expanded', String(oui)); }
    const bas = el('div', 'lu-bas', racine);
    const annonceD = el('div', 'lu-annonce', racine);
    const annulerB = bouton('lu-b lu-annuler', racine, 'Annuler', () => { orch.annulerVider(); annulerB.hidden = true; });
    annulerB.hidden = true;
    const carte = el('div', 'lu-carte', racine); carte.hidden = true;
    const panneau = el('div', 'lu-reglages', racine); panneau.hidden = true;
    const voile = el('div', 'lu-voile', racine);
    el('div', 'lu-tourne', racine, 'Couche ta tablette : l’Orchestre impossible se joue en largeur.');

    let annonceT = 0;
    /* dans l'atelier, la phrase prend la place du sous-titre : elle ne cache aucun instrument */
    const ACCUEIL = 'Touche un instrument. Quatre chaises rejouent ce que tu leur montres.';
    function annoncer(t, ms) {
      clearTimeout(annonceT);
      const atelier = racine.dataset.vue === 'atelier';
      annonceD.textContent = t || ''; annonceD.classList.toggle('lu-la', !!t && !atelier);
      if (atelier) { titreG.textContent = t || ACCUEIL; titre.classList.toggle('lu-dit', !!t); }
      if (t) annonceT = setTimeout(() => annoncer(''), ms || 3800);
    }

    /* ── le rendu ── */
    let rendu;
    try { rendu = new THREE.WebGLRenderer({ canvas: toile, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { el('div', 'lu-panne', racine, 'Cet appareil n’arrive pas à dessiner en 3D. Ferme d’autres applications puis rouvre l’Orchestre.'); window.VOYAGES_PREPARE = null; return; }
    rendu.debug.checkShaderErrors = /[?&]debogue/.test(location.search); /* relire le journal de chaque nuanceur coûte des dizaines de millisecondes par ouverture */
    rendu.outputColorSpace = THREE.SRGBColorSpace;
    /* écran éteint, application en arrière-plan : three recharge ses ressources ; on retaille et le visiteur est prévenu le temps que l'image revienne */
    if (window.SOCLE) SOCLE.gardeGL(toile, { restaure: () => { aTailler = true; } });
    rendu.toneMapping = THREE.ACESFilmicToneMapping;
    rendu.shadowMap.enabled = true; rendu.shadowMap.type = THREE.PCFShadowMap;
    let L = 0, H = 0, dpr = 1, aTailler = true;
    /* un seul juge pour les onze (brique qualite) : il baisse ET remonte. Trois niveaux de définition ; en « éco » les ombres se refont une image sur deux */
    const PIXELS = { eco: 1.2e6, normal: 1.55e6, beau: 1.9e6 };
    const Q = window.QUALITE ? QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-orchestre', mode: lire('qualite', 'auto'), prudence: true, surChange() { changerQualite(); } }) : { niveau: 'beau', echelle: 1, image() {}, mode() {}, stats: () => ({}) };
    function changerQualite() { aTailler = true; LU.qualite = Q.niveau; for (const k in instances) { const x = instances[k]; if (x.I.qualite) essai(x, () => x.I.qualite(Q.niveau)); } majReglages(); }
    LU.qualite = Q.niveau;
    addEventListener('resize', () => { aTailler = true; setTimeout(() => { if (!petit()) deplier(false); majHaut(); }, 50); });
    function tailler() {
      aTailler = false;
      L = Math.max(2, window.innerWidth); H = Math.max(2, window.innerHeight);
      const toile = Math.min(window.devicePixelRatio || 1, 2); dpr = Math.max(Math.min(toile, Math.sqrt(PIXELS[Q.niveau] / (L * H))) * Q.echelle, toile * 0.7); /* plancher : 0,7 de la toile */
      rendu.setPixelRatio(dpr); rendu.setSize(L, H, false);
      cadrerAtelier();
      for (const k in instances) { const x = instances[k]; x.camera.aspect = L / H; x.camera.updateProjectionMatrix(); if (x.I.taille) x.I.taille(L, H); }
    }

    /* ── l'atelier ── */
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1c0f0a);
    const camA = new THREE.PerspectiveCamera(30, 2, 0.1, 80);
    const camBase = new THREE.Vector3(), viseBase = new THREE.Vector3(0, 1.18, 0);
    /* lumière d'atelier : une carte d'environnement faite de quelques panneaux chauds et d'une fenêtre mauve */
    function environnement() {
      const s = new THREE.Scene(); s.background = new THREE.Color(0x2a1710);
      const panneauL = (c, i, x, y, z, l, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
      panneauL(0xffd9a0, 5, -4, 4, 3, 3, 3); panneauL(0xb9a6ff, 2.6, 6, 2, -1, 4, 5); panneauL(0xffb060, 3, 1, 5, -3, 2, 1);
      panneauL(0xfff0d8, 1.4, 0, 0, 8, 9, 3); panneauL(0x6a3a22, 0.8, 0, -5, 0, 14, 14);
      const p = new THREE.PMREMGenerator(rendu), c = p.fromScene(s, 0.04).texture; p.dispose(); return c;
    }
    scene.environment = environnement();
    scene.add(new THREE.HemisphereLight(0xffe2c0, 0x2b160c, 0.55));
    const lampe = new THREE.DirectionalLight(0xffd29a, 2.1); lampe.position.set(-3.5, 6, 4.5); lampe.castShadow = true;
    lampe.shadow.mapSize.set(1024, 1024); Object.assign(lampe.shadow.camera, { left: -5, right: 5, top: 4, bottom: -2, near: 1, far: 18 }); lampe.shadow.bias = -0.0008; lampe.shadow.normalBias = 0.02;
    scene.add(lampe);
    const contre = new THREE.DirectionalLight(0xa993ff, 1.1); contre.position.set(5, 3, -2); scene.add(contre);
    /* l'atelier de nuit, net : seulement un voile léger pour que les objets et leurs noms passent devant */
    if (LU.images && LU.images['decor-atelier']) {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
        g.drawImage(img, 0, 0); g.fillStyle = 'rgba(16, 8, 6, 0.42)'; g.fillRect(0, 0, c.width, c.height);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t; cadrerFond();
      };
      img.src = LU.images['decor-atelier'];
    }
    function cadrerFond() {
      const t = scene.background; if (!t || !t.isTexture) return;
      const a = L / Math.max(1, H), ai = t.image.width / t.image.height;
      if (a > ai) { t.repeat.set(1, ai / a); t.offset.set(0, (1 - ai / a) * 0.45); } else { t.repeat.set(a / ai, 1); t.offset.set((1 - a / ai) / 2, 0); }
    }
    LU.maquettes.matieres(THREE);
    const bois = LU.maquettes.matieres(THREE).noyer, boisS = LU.maquettes.matieres(THREE).noyerS, laiton = LU.maquettes.matieres(THREE).laiton;
    /* deux planches : l'étagère du fond et l'établi */
    function planche(y, z, l, ep, p) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(l, ep, p), bois); m.position.set(0, y - ep / 2, z); m.receiveShadow = true; m.castShadow = true; scene.add(m);
      const f = new THREE.Mesh(new THREE.BoxGeometry(l, 0.035, 0.03), laiton); f.position.set(0, y - ep / 2, z + p / 2 + 0.012); scene.add(f);
      const pieds = [-l / 2 + 0.2, l / 2 - 0.2].map((x) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1, 12), boisS); c.position.x = x; c.position.z = z - p / 2 + 0.12; scene.add(c); return c; });
      return (haut) => { m.position.y = haut - ep / 2; f.position.y = haut - ep / 2; for (const c of pieds) { c.scale.y = haut + 1.4; c.position.y = (haut - ep - 1.4 - ep) / 2; } };
    }
    const etagere = planche(1.62, -0.85, 9.1, 0.11, 0.8);
    planche(0, 0.45, 9.3, 0.17, 1.1)(0);
    let yEtage = 1.62;
    /* deux rangées ; au-delà de dix, l'établi en prend un de plus. La Grimace (priorité des fêtes) va au milieu devant. */
    const rangees = defs.slice(), nHaut = Math.floor(rangees.length / 2), nBas = rangees.length - nHaut;
    const iG = rangees.findIndex((d) => d.id === 'grimace');
    if (iG >= 0) rangees.splice(nHaut + 2, 0, ...rangees.splice(iG, 1));
    const objets = rangees.map((d, i) => {
      let g = null;
      if (d.def && d.def.maquette) { try { g = d.def.maquette(THREE, LU.atelier); } catch (e) { console.warn('maquette', d.id, e); } }
      if (!g) g = LU.maquettes.creer(d.id, THREE);
      const rang = i < nHaut ? 0 : 1, col = rang ? i - nHaut : i, combien = rang ? nBas : nHaut;
      const pas = combien > 5 ? 1.5 : 1.74, taille = combien > 5 ? 1.07 : 1.14;
      const pied = new THREE.Vector3((col - (combien - 1) / 2) * pas, rang ? 0 : 1.62, rang ? 0.55 : -0.85);
      g.position.copy(pied); g.scale.setScalar(taille); scene.add(g);
      const b = bouton('lu-objet', etiquettes, null, () => ouvrir(d.id));
      el('span', 'lu-nom', b, NOM_COURT[d.id] || d.nom);
      if (!d.def) b.classList.add('lu-chantier');
      b.setAttribute('aria-label', d.nom);
      return { d, g, pied, b, pas, taille, phase: i * 0.7, haut: !rang };
    });
    /* la vue laisse la place du bandeau et des chaises */
    function cadrerAtelier() {
      const dr = petit() ? 8 : 92, hb = 56, l = L - dr, h = H - hb;
      camA.aspect = L / H;
      const t = Math.tan(camA.fov * Math.PI / 360);
      /* écran moins allongé : l'étagère monte et les objets respirent */
      yEtage = 1.66 + Math.max(0, Math.min(0.75, (2.2 - l / h) * 0.9));
      etagere(yEtage);
      for (const o of objets) if (o.haut) { o.pied.y = yEtage; o.g.position.y = yEtage; }
      /* distance telle que la largeur et la hauteur tiennent dans la zone libre */
      const tout = yEtage + 1.85, milieu = (yEtage + 1.32 - 0.34) / 2;
      const large = Math.max(9.05, ...objets.map((o) => Math.abs(o.pied.x) * 2 + 1.75)) + (petit() ? 0.45 : 0);
      const d = Math.max((large / 2) / (t * (l / H)), (tout / 2) / (t * (h / H)));
      camBase.set(0, milieu + d * 0.12, d + 0.4); viseBase.set(0, milieu, 0);
      camA.setViewOffset(L, H, dr / 2, -hb / 2, L, H);
      camA.position.copy(camBase); camA.lookAt(viseBase); camA.updateProjectionMatrix(); camA.updateMatrixWorld();
      cadrerFond(); placerEtiquettes();
    }
    function placerEtiquettes() {
      const v = new THREE.Vector3(), px = (x, y, z) => { v.set(x, y, z).project(camA); return [(v.x + 1) / 2 * L, (1 - v.y) / 2 * H]; };
      for (const o of objets) {
        const [x, y0] = px(o.pied.x, o.pied.y - 0.02, o.pied.z + 0.4), [, y1] = px(o.pied.x, o.pied.y + 1.36, o.pied.z);
        const [x2] = px(o.pied.x + o.pas - 0.04, o.pied.y - 0.02, o.pied.z + 0.4);
        const l = Math.max(64, Math.min(200, x2 - x));
        Object.assign(o.b.style, { left: (x - l / 2) + 'px', top: y1 + 'px', width: l + 'px', height: Math.max(56, y0 - y1 + 24) + 'px' });
      }
    }

    /* ── les instruments ── */
    const instances = {}, enChantier = new Set();
    let vue = 'atelier', occupe = false, plongee = null, dernierDoigt = -1e9;
    const LIBRE = 14000; /* pendant le concert, la vue te suit ; quatorze secondes sans rien toucher, et elle repart d'un musicien à l'autre */
    const suivre = () => performance.now() - dernierDoigt > LIBRE && !doigts.size;
    const calibre = () => ({ l: L, h: H });
    function instance(id) {
      if (instances[id]) return instances[id];
      const d = fiche(id); if (!d || !d.def) return null;
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, L / H, 0.1, 100);
      cam.position.set(0, 2.2, 9); cam.lookAt(0, 1, 0);
      sc.environment = scene.environment; sc.background = new THREE.Color(0x140b08);
      const calque = el('div', 'lu-calque', calques); calque.hidden = true;
      const rc = new THREE.Raycaster(), v2 = new THREE.Vector2();
      const ctx = {
        scene: sc, camera: cam, rendu, son: LU.son, capteurs: LU.capteurs, gamme: LU.gamme, racine: calque,
        noter(evt) { if (!evt || evt.chaise) return; evt.t = LU.son.maintenant(); orch.noter(id, evt); },
        enMain: () => vue === id,
        maintenant: () => LU.son.maintenant(),
        taille: calibre,
        rayon(x, y) { v2.set(x / L * 2 - 1, 1 - y / H * 2); cam.updateMatrixWorld(); rc.setFromCamera(v2, cam); return rc; },
        annoncer: (t) => { if (vue === id) annoncer(t); }
      };
      let I;
      try { I = d.def.creer(ctx); } catch (e) { console.error('instrument ' + id, e); calque.remove(); d.def = null; return null; }
      const x = instances[id] = { id, I, scene: sc, camera: cam, calque, erreurs: 0 };
      const memo = lire('etat.' + id, null);
      if (memo != null && I.poser) essai(x, () => I.poser(memo));
      if (I.taille) essai(x, () => I.taille(L, H));
      return x;
    }
    /* ── mise en chauffe par tranches ── la tablette compile sans parallèle : demandés tous ensemble, les nuanceurs d'un instrument
       figeaient l'image jusqu'à deux secondes. Ici chaque pièce est dessinée SEULE (son nuanceur, ses textures, son ombre), au plus une
       douzaine de millisecondes par image, depuis la boucle et avant la vraie image, qui la recouvre : rien n'apparaît à l'écran. */
    const chauffes = [];
    function chauffer(x, suivi) {
      return new Promise((ok) => {
        const pieces = [];
        x.scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) pieces.push(o); });
        chauffes.push({ x, pieces, i: 0, ok, suivi });
      });
    }
    function pasChauffe() {
      const c = chauffes[0]; if (!c) return;
      const t = performance.now(), masques = c.pieces.map((o) => o.layers.mask);
      try {
        for (const o of c.pieces) o.layers.mask = 0;
        do {
          const o = c.pieces[c.i]; if (!o) break;
          o.layers.mask = masques[c.i];
          if (c.x.I && c.x.I.rendre) c.x.I.rendre(rendu, c.x.scene, c.x.camera); else rendu.render(c.x.scene, c.x.camera);
          o.layers.mask = 0; c.i++;
        } while (performance.now() - t < 12);
      } catch (e) { console.warn('chauffe', e); c.i = c.pieces.length; }
      c.pieces.forEach((o, j) => { o.layers.mask = masques[j]; });
      if (c.suivi) c.suivi(c.i, c.pieces.length);
      if (c.i >= c.pieces.length) { chauffes.shift(); c.ok(); }
    }
    function chaufferInstrument(x, suivi) { if (x.chaud) { const i = chauffes.findIndex((c) => c.x === x); if (i > 0) chauffes.unshift(chauffes.splice(i, 1)[0]); return x.chaud; } /* celui qu'on ouvre passe devant */ if (x.I.dessiner) essai(x, () => x.I.dessiner(0.016)); return (x.chaud = chauffer(x, suivi)); }
    /* les réserves d'un instrument (preparer) : une étape à la fois, jamais deux fois */
    const faites = {};
    function etapeSuivante(id) {
      const d = fiche(id), l = (d && d.def && d.def.preparer) || [], i = faites[id] || 0;
      if (i >= l.length) return false;
      faites[id] = i + 1;
      try { l[i](rendu); } catch (e) { console.warn('préparation ' + id, e); }
      return true;
    }
    async function preparerPuisCreer(id) {
      while (!instances[id] && etapeSuivante(id)) await image();
      return instance(id);
    }
    /* au repos dans l'atelier, on prépare d'avance l'instrument le plus probable (le dernier joué) */
    let dernierToucher = performance.now(), reposFait = false;
    function preparerAuRepos(n) {
      if (reposFait || chauffes.length || occupe || plongee || vue !== 'atelier' || performance.now() - dernierToucher < 1200 || n % 4) return;
      const prets = defs.filter((x) => x.def), memo = lire('dernier', null), i = Math.max(0, prets.findIndex((x) => x.id === memo));
      /* le dernier joué, puis son voisin : les deux qu'on a le plus de chances d'ouvrir */
      const d = [prets[i], prets[(i + 1) % prets.length]].find((q) => q && !(instances[q.id] && instances[q.id].chaud));
      if (!d) { reposFait = true; return; }
      if (etapeSuivante(d.id)) return;
      const x = instance(d.id);
      if (x) chaufferInstrument(x); else reposFait = true;
    }
    function essai(x, f) { try { return f(); } catch (e) { if (x.erreurs++ < 5) console.error('instrument ' + x.id, e); return undefined; } }
    function garder(id) { const x = instances[id]; if (x && x.I.etat) essai(x, () => { const e = x.I.etat(); if (e != null) ecrire('etat.' + id, e); }); }

    const orch = LU.orchestre = LU.creerOrchestre({
      jouer(id, evt) {
        const x = instances[id];
        if (!x) {
          const d = fiche(id); if (!d || !d.def) return true;
          if (!enChantier.has(id)) { enChantier.add(id); preparerPuisCreer(id).finally(() => enChantier.delete(id)); }
          return false;
        }
        essai(x, () => x.I.jouer(evt));
        /* dans l'atelier, la miniature sursaute quand sa chaise joue : on voit qui chante */
        if (evt.type !== 'relacher') { const o = objets.find((q) => q.d.id === id); if (o) o.elan = 1; }
        return true;
      },
      joueur: () => doigts.size > 0 || performance.now() - dernierDoigt < 700 || ['micro', 'camera', 'mouvement'].some((k) => LU.capteurs.etat[k] === 'actif'),
      place(id, prise) { const d = fiche(id); annoncer(prise ? 'À toi ! Son musicien te laisse la place.' : d.nom + ' reprend sa partie.', 4000); },
      finConcert,
      etat: (id) => instances[id] && instances[id].I.etat ? essai(instances[id], () => instances[id].I.etat()) : null,
      /* devant le joueur, on ne change pas ses réglages sous ses doigts */
      poser: (id, e) => { const x = instances[id]; if (x && x.I.poser && vue !== id) essai(x, () => x.I.poser(e)); },
      instruments: () => defs.filter((d) => d.def).map((d) => d.id)
    });
    setInterval(() => orch.pas(), 10);

    function voiler(oui) { voile.classList.toggle('lu-la', oui); }
    function majHaut() {
      const d = vue === 'atelier' ? null : fiche(vue);
      retourB.hidden = !d; demoB.hidden = !d || !(instances[vue] && instances[vue].I.demo);
      titreN.textContent = d ? d.nom : 'L’Orchestre impossible';
      titreG.textContent = d ? d.geste : ACCUEIL; titre.classList.remove('lu-dit');
      racine.dataset.vue = vue; clearTimeout(annonceT); annonceD.classList.remove('lu-la');
      etiquettes.hidden = !!d;
      /* sur un petit écran, le concert se lance depuis l'atelier : le bandeau reste court devant un instrument */
      concertB.hidden = petit() && !!d && !orch.concert;
      for (const k in instances) instances[k].calque.hidden = k !== vue;
      racine.dataset.vue = vue;
      majCapteurs();
    }
    function contexteCapteurs() {
      const d = fiche(vue);
      LU.capteurs.contexte = d ? { id: vue, raisons: Object.assign({}, RAISONS[vue], d.def && d.def.raisons) } : null;
    }
    function quitterVue() {
      if (vue === 'atelier') return;
      if (window.AUTORISATIONS) AUTORISATIONS.fermer();
      const x = instances[vue];
      lacherDoigts(); orch.quitte(vue);
      if (x) { essai(x, () => x.I.quitter && x.I.quitter()); essai(x, () => x.I.jouer({ type: 'relacher', chaise: 0 })); garder(x.id); }
      LU.capteurs.relacher();
    }
    async function ouvrir(id, parConcert) {
      const d = fiche(id);
      if (occupe || vue === id || !d) return false;
      if (!parConcert) dernierDoigt = performance.now();
      panneau.hidden = true;
      if (!d.def) { montrerCarte(d); return false; }
      occupe = true; carte.hidden = true;
      window.VOYAGES_PREPARE = { scene: id, fait: 0, total: 2 };
      const o = objets.find((q) => q.d.id === id);
      if (vue === 'atelier' && o) plongee = { o, t: 0, sens: 1 };
      else voiler(true);
      await new Promise((r) => setTimeout(r, 260));
      voiler(true);
      await new Promise((r) => setTimeout(r, 240));
      quitterVue();
      await image();
      /* les réserves de l'instrument, une étape par image : creer ne fige presque plus */
      if (!instances[id]) orch.prevoir(0.7);
      const x = await preparerPuisCreer(id);
      ecrire('dernier', id);
      window.VOYAGES_PREPARE = { scene: id, fait: 1, total: 2 };
      /* les textures de l'atelier, puis les nuanceurs, pièce par pièce sous le voile : l'attente avance, rien ne fige */
      if (x && LU.atelier && LU.atelier.pret) await delai(LU.atelier.pret(), 6000);
      if (x) await delai(chaufferInstrument(x, (f, n) => { window.VOYAGES_PREPARE = { scene: id, fait: 1 + f, total: 2 + n }; }), 9000);
      plongee = null; cadrerAtelier();
      vue = x ? id : 'atelier';
      contexteCapteurs();
      majHaut(); occupe = false;
      window.VOYAGES_PREPARE = null;
      await image(); await image(); orch.prevoir(0); voiler(false);
      if (!x) annoncer('Celui-là a cassé quelque chose en entrant. On le répare.');
      return !!x;
    }
    /* pendant le concert, tous les musiciens sont prêts : un fondu court, sans rien reconstruire */
    async function passer(id) {
      if (occupe || vue === id) return;
      occupe = true; voile.classList.add('lu-bref'); voiler(true);
      await new Promise((r) => setTimeout(r, 130));
      quitterVue(); plongee = null; if (vue === 'atelier') cadrerAtelier();
      vue = instances[id] ? id : 'atelier'; contexteCapteurs(); majHaut(); occupe = false;
      if (orch.concert) titreG.textContent = '« ' + orch.concert.titre + ' »';
      await image(); voiler(false); setTimeout(() => voile.classList.remove('lu-bref'), 300);
    }
    async function revenir(parConcert) {
      if (occupe || vue === 'atelier') return;
      if (!parConcert) dernierDoigt = performance.now();
      occupe = true; voiler(true);
      await new Promise((r) => setTimeout(r, 240));
      const o = objets.find((q) => q.d.id === vue);
      quitterVue(); vue = 'atelier'; contexteCapteurs();
      if (o) plongee = { o, t: 1, sens: -1 };
      majHaut(); occupe = false; voiler(false);
    }

    /* un instrument pas encore sorti de l'atelier : on le fait quand même tinter */
    function montrerCarte(d) {
      carte.textContent = ''; carte.hidden = false;
      el('h2', null, carte, d.nom);
      el('p', null, carte, d.geste);
      el('p', 'lu-note', carte, 'Encore sur l’établi : la colle sèche. Il arrive bientôt.');
      const r = el('div', 'lu-rangee', carte);
      bouton('lu-b', r, 'Le faire tinter', () => tinter(d));
      bouton('lu-b', r, 'Le reposer', () => { carte.hidden = true; });
      tinter(d);
    }
    function tinter(d) {
      try {
        LU.son.reveiller();
        const t0 = LU.son.maintenant();
        [0, 2, 4].forEach((n, i) => {
          const v = LU.son.voix(d.modele || 'cloche');
          v.attaque({ f: LU.gamme.degre(n + 5), force: 0.45, position: 0.3, quand: t0 + 0.05 + i * 0.22 });
          setTimeout(() => { try { v.lacher(0.8); } catch (e) { /* déjà partie */ } }, 900 + i * 260);
          setTimeout(() => { try { if (v.oublier) v.oublier(); } catch (e) { /* rien */ } }, 6000);
        });
      } catch (e) { console.warn(e); }
    }

    function demo() {
      const x = instances[vue]; if (!x || !x.I.demo) return;
      LU.son.reveiller(); essai(x, () => x.I.demo());
    }
    /* ── le petit concert : choisir, s'accorder (on prépare les musiciens un par un, chacun donne son la), jouer ── */
    let accord = false, gammeAvant = null;
    function concert(cle) {
      LU.son.reveiller();
      if (orch.concert || accord) { accord = false; orch.arreterConcert(); majConcert(); return; }
      if (typeof cle === 'string') { donner(cle); return; }
      panneau.hidden = true; carte.textContent = ''; carte.hidden = !carte.hidden; if (carte.hidden) return;
      el('h2', null, carte, 'Petit concert');
      el('p', 'lu-note', carte, 'Touche l’instrument d’un musicien pendant qu’il joue : il te laisse la place.');
      for (const q of LU.partitions) { const b = bouton('lu-b lu-morceau', carte, null, () => { carte.hidden = true; donner(q.cle); }); el('b', null, b, q.titre); el('small', null, b, q.dit); }
      const r = el('div', 'lu-rangee', carte); bouton('lu-b', r, 'Plus tard', () => { carte.hidden = true; });
    }
    function majConcert() { concertB.textContent = orch.concert || accord ? 'Arrêter' : 'Petit concert'; concertB.classList.toggle('lu-choisi', !!orch.concert); majHaut(); }
    async function donner(cle) {
      const p = LU.partition(cle, defs.filter((x) => x.def).map((x) => x.id)); if (!p) return;
      if (vue !== 'atelier') await revenir(true);
      accord = true; majConcert(); orch.toutTaire();
      gammeAvant = { tonique: LU.gamme.tonique, nom: LU.gamme.nom, libre: LU.gamme.libre }; LU.gamme.regler(Object.assign({ libre: false }, p.gamme));
      let k = 0;
      for (const q of p.musiciens) {
        if (!accord) break;
        annoncer('Les musiciens s’accordent… ' + (++k) + ' sur ' + p.musiciens.length, 20000);
        window.VOYAGES_PREPARE = { scene: 'concert', fait: k, total: p.musiciens.length };
        const neuf = !instances[q.id]; await preparerPuisCreer(q.id); const x = instances[q.id]; if (!x) continue;
        await delai(chaufferInstrument(x), 6000);
        const o = objets.find((w) => w.d.id === q.id); if (o) o.elan = 1;
        essai(x, () => x.I.jouer({ type: 'note', degre: 4, force: 0.3, duree: 0.5, chaise: 5, quand: LU.son.maintenant() + 0.05 }));
        await new Promise((r) => setTimeout(r, neuf ? 60 : 120));
      }
      window.VOYAGES_PREPARE = null;
      if (!accord) { rendreGamme(); annoncer(''); majConcert(); return; }
      accord = false; annoncer('« ' + p.titre + ' »', 3000);
      await new Promise((r) => setTimeout(r, 900));
      dernierDoigt = -1e9; orch.jouerConcert(p); majConcert();
    }
    function rendreGamme() { if (gammeAvant) { LU.gamme.regler(gammeAvant); gammeAvant = null; } }
    function finConcert(fini, c) {
      rendreGamme(); majConcert();
      if (!fini) return;
      const suit = suivre();
      setTimeout(() => { if (orch.concert || occupe) return; if (suit && vue !== 'atelier') passer('atelier').then(() => saluts(c)); else if (vue === 'atelier') saluts(c); }, 500);
    }
    function saluts(c) { c.musiciens.forEach((m, i) => setTimeout(() => { const o = objets.find((q) => q.d.id === m.id); if (o) o.elan = 1.6; }, i * 90)); annoncer('Fin. Le Grognon salue : il croit que c’est pour lui.', 6000); }
    function silence() {
      orch.toutTaire();
      for (const k in instances) { const x = instances[k]; for (let n = 0; n <= 5; n++) essai(x, () => x.I.jouer({ type: 'relacher', chaise: n })); }
      const x = instances[vue]; if (x && x.I.quitter) essai(x, () => x.I.quitter());
      lacherDoigts(); LU.capteurs.relacher(); LU.son.silence();
      annoncer('Silence. Tes chaises t’attendent.');
    }

    /* ── les quatre chaises ── */
    const LIB = { vide: 'libre', arme: 'à toi…', enregistre: 'retient', joue: 'joue', tue: 'se tait' };
    const sieges = [1, 2, 3, 4].map((n) => {
      const b = bouton('lu-chaise', chaisesD);
      const c = el('canvas', 'lu-vignette', b); c.width = 144; c.height = 90;
      const t = el('span', 'lu-etat', b), a = el('i', 'lu-avance', b);
      let long = 0, mange = false;
      const fin = () => clearTimeout(long);
      b.addEventListener('pointerdown', () => {
        mange = false;
        long = setTimeout(() => {
          if (orch.chaises[n - 1].etat === 'vide' || orch.concert) return;
          mange = true; orch.vider(n); annoncer('Chaise ' + n + ' vidée.'); annulerB.hidden = false; setTimeout(() => { annulerB.hidden = true; }, 6000);
        }, 650);
      });
      b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin); b.addEventListener('pointerleave', fin);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.addEventListener('click', () => {
        if (mange) { mange = false; return; }
        LU.son.reveiller();
        dernierDoigt = performance.now(); /* tu t'installes : le concert ne change plus de vue sous tes doigts */
        const r = orch.toucher(n, vue === 'atelier' ? null : vue);
        if (r === 'sans-instrument') annoncer('Ouvre un instrument, puis touche une chaise : elle retiendra tes gestes.');
        else if (r === 'arme') annoncer('Joue : la chaise ' + n + ' retient. Retouche-la pour la faire rejouer.', 5000);
        else if (r === 'joue') annoncer('Chaise ' + n + ' : elle rejoue. Touche pour la faire taire, appuie longtemps pour la vider.', 4500);
        if (petit() && (r === 'arme' || r === 'joue')) deplier(false); /* place à l'instrument */
        majChaises();
      });
      return { b, c, t, a, g: c.getContext('2d'), vu: null };
    });
    function majChaises() {
      sieges.forEach((s, i) => {
        const c = orch.chaises[i], d = c.id && fiche(c.id);
        if (s.b.dataset.etat !== c.etat) s.b.dataset.etat = c.etat;
        const txt = c.etat === 'vide' ? 'Chaise ' + (i + 1) : (c.etat === 'enregistre' ? '● ' + orch.dureeEnCours(i + 1).toFixed(0) + ' s' : LIB[c.etat]);
        if (s.t.textContent !== txt) s.t.textContent = txt;
        s.b.setAttribute('aria-label', 'Chaise ' + (i + 1) + ', ' + (d ? d.nom + ', ' : '') + LIB[c.etat]);
        s.a.style.transform = 'scaleX(' + orch.phase(i + 1).toFixed(3) + ')';
        if (!c.id && s.vu) { s.g.clearRect(0, 0, 144, 90); s.vu = null; }
      });
      /* le bouton replié dit ce qui se passe */
      const r = orch.chaises.findIndex((c) => c.etat === 'enregistre'), a = orch.chaises.findIndex((c) => c.etat === 'arme'), j = orch.chaises.filter((c) => c.etat === 'joue').length;
      const t = r >= 0 ? '● Finir (' + orch.dureeEnCours(r + 1).toFixed(0) + ' s)' : a >= 0 ? 'À toi…' : j ? 'Chaises ♪' + j : 'Chaises';
      if (chaisesB.textContent !== t) chaisesB.textContent = t;
      chaisesB.dataset.etat = r >= 0 ? 'enregistre' : a >= 0 ? 'arme' : j ? 'joue' : 'vide';
    }
    function toucherBouton() {
      LU.son.reveiller();
      const i = orch.chaises.findIndex((c) => c.etat === 'enregistre' || c.etat === 'arme');
      if (i >= 0 && !ouvertes) {
        const r = orch.toucher(i + 1, vue === 'atelier' ? null : vue);
        annoncer(r === 'joue' ? 'Chaise ' + (i + 1) + ' : elle rejoue.' : 'Chaise ' + (i + 1) + ' libérée.');
        majChaises(); return;
      }
      deplier(!ouvertes);
    }
    orch.vues(majChaises);
    let tourVignette = 0;
    function vignettes(avant) {
      /* avant le rendu principal : une chaise dont l'instrument n'est pas devant, dessinée dans un coin puis recopiée */
      if (avant) {
        tourVignette = (tourVignette + 1) % 4;
        const c = orch.chaises[tourVignette], x = c.id && instances[c.id];
        if (!x || c.id === vue || (c.etat !== 'joue' && sieges[tourVignette].vu === c.id)) return;
        const l = 144, h = 90, a = x.camera.aspect;
        x.camera.aspect = l / h; x.camera.updateProjectionMatrix();
        rendu.setScissorTest(true); rendu.setViewport(0, 0, l / dpr, h / dpr); rendu.setScissor(0, 0, l / dpr, h / dpr);
        rendu.shadowMap.autoUpdate = false; /* les ombres de la dernière grande image suffisent à cette taille */
        essai(x, () => rendu.render(x.scene, x.camera));
        rendu.shadowMap.autoUpdate = Q.niveau !== 'eco' || n % 2 === 0;
        rendu.setScissorTest(false); rendu.setViewport(0, 0, L, H);
        x.camera.aspect = a; x.camera.updateProjectionMatrix();
        orch.chaises.forEach((q, i) => { if (q.id === c.id) { sieges[i].g.drawImage(toile, 0, toile.height - h, l, h, 0, 0, l, h); sieges[i].vu = c.id; } });
      } else {
        const c = orch.chaises[tourVignette];
        if (!c.id || c.id !== vue) return;
        const w = toile.width, h = toile.height, sh = h * 0.8, sw = Math.min(w, sh * 1.6);
        sieges[tourVignette].g.drawImage(toile, (w - sw) / 2, h * 0.12, sw, sh, 0, 0, 144, 90); sieges[tourVignette].vu = c.id;
      }
    }

    /* ── les capteurs, demandés au moment utile, et leurs équivalents au doigt ── */
    const NOM_C = { mouvement: 'Pencher', micro: 'Micro', camera: 'Caméra' };
    const ETAT_C = { actif: 'actif', muet: 'muet', 'refusé': 'refusé', repli: 'au doigt' };
    /* sur un petit écran la colonne se replie en un seul bouton : l'instrument d'abord */
    let replie = lire('replie', null);
    const tiroir = bouton('lu-b lu-tiroir', bas, '', () => { replie = !plie(); ecrire('replie', replie); if (plie()) { redresse(); air.cible = 0; } majCapteurs(); });
    /* replié d'office seulement s'il y a le disque : un bouton « Micro » seul ne gêne personne et doit se voir */
    const aDisque = () => { const d = fiche(vue); return !!(d && d.def && d.def.disque !== false && (d.def.capteurs || []).includes('mouvement')); }; /* disque: false = l'instrument se penche déjà au doigt */
    const plie = () => aDisque() && (replie == null ? window.innerHeight < 520 : replie);
    const barre = el('div', 'lu-capteurs', bas);
    const boutonsC = {};
    for (const nom of ['mouvement', 'micro', 'camera']) {
      const b = boutonsC[nom] = bouton('lu-b lu-capteur', barre, '', async () => {
        const d = fiche(vue);
        if (LU.capteurs.etat[nom] === 'actif') { LU.capteurs.relacher(nom); return; }
        LU.son.reveiller();
        if (LU.capteurs.etat[nom] === 'muet' || LU.capteurs.etat[nom] === 'refusé') LU.capteurs.relacher(nom);
        /* un toucher sur le bouton est une demande claire : la carte peut revenir après un refus */
        const r = await LU.capteurs.demander(nom, { face: d && d.def && d.def.face, encore: true });
        if (r === 'refusé') annoncer('Accès refusé : rien de grave, tout se joue aussi au doigt. Le bouton permet de redemander.', 5000);
        else if (r === 'repli') annoncer('D’accord : tout se joue au doigt.');
        else if (r === 'muet') annoncer('Le capteur ne répond pas : tout se joue au doigt.');
        else if (nom === 'camera' || nom === 'micro') annoncer('Analysé sur l’appareil. Rien n’est gardé ni envoyé.');
        majCapteurs();
      });
      el('b', null, b, NOM_C[nom]); el('small', null, b);
    }
    /* le disque à bille : pencher au doigt ; un va-et-vient vif secoue */
    const disque = el('div', 'lu-disque', bas), bille = el('div', 'lu-bille', disque);
    let dId = null, dPrec = null, dVite = 0, dernierAppui = 0, tenue = false;
    function penche(e) {
      const r = disque.getBoundingClientRect(), m = r.width * 0.4;
      let x = (e.clientX - r.left - r.width / 2) / m, y = -(e.clientY - r.top - r.height / 2) / m;
      const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; }
      if (dPrec) {
        const dx = x - dPrec.x, dy = y - dPrec.y, dt = Math.max(8, e.timeStamp - dPrec.t), v = Math.hypot(dx, dy) / dt * 1000;
        if (v > 7 && dPrec.v > 7 && dx * dPrec.dx + dy * dPrec.dy < 0 && e.timeStamp - dVite > 250) { dVite = e.timeStamp; LU.capteurs.simuler('secousse', Math.min(1, v / 18)); }
        dPrec = { x, y, t: e.timeStamp, v, dx, dy };
      } else dPrec = { x, y, t: e.timeStamp, v: 0, dx: 0, dy: 0 };
      LU.capteurs.simuler('pente', { x, y });
      bille.style.transform = 'translate(' + (x * m).toFixed(1) + 'px,' + (-y * m).toFixed(1) + 'px)';
    }
    function redresse() { tenue = false; disque.classList.remove('lu-tenu'); LU.capteurs.simuler('pente', null); bille.style.transform = ''; }
    disque.addEventListener('pointerdown', (e) => {
      e.preventDefault(); dId = e.pointerId; dPrec = null; try { disque.setPointerCapture(dId); } catch (x) { /* rien */ }
      tenue = e.timeStamp - dernierAppui < 320; dernierAppui = e.timeStamp; disque.classList.toggle('lu-tenu', tenue); penche(e);
    });
    disque.addEventListener('pointermove', (e) => { if (e.pointerId === dId) penche(e); });
    const lacheDisque = (e) => { if (e.pointerId !== dId) return; dId = null; if (!tenue) redresse(); };
    disque.addEventListener('pointerup', lacheDisque); disque.addEventListener('pointercancel', lacheDisque);
    /* la poire à souffler : tenir, glisser vers le haut pour souffler plus fort */
    const poire = bouton('lu-b lu-poire', bas, 'Souffler');
    const air = { id: null, y0: 0, cible: 0, v: 0 };
    poire.addEventListener('pointerdown', (e) => { e.preventDefault(); air.id = e.pointerId; air.y0 = e.clientY; air.cible = 0.45; try { poire.setPointerCapture(air.id); } catch (x) { /* rien */ } });
    poire.addEventListener('pointermove', (e) => { if (e.pointerId === air.id) air.cible = Math.max(0.1, Math.min(1, 0.45 + (air.y0 - e.clientY) / 90)); });
    const expire = (e) => { if (e.pointerId === air.id) { air.id = null; air.cible = 0; } };
    poire.addEventListener('pointerup', expire); poire.addEventListener('pointercancel', expire);
    function souffler(dt) {
      if (!air.cible && !air.v) return;
      air.v += (air.cible - air.v) * (1 - Math.exp(-dt * (air.cible > air.v ? 9 : 4)));
      if (!air.cible && air.v < 0.02) { air.v = 0; LU.capteurs.simuler('souffle', null); } else LU.capteurs.simuler('souffle', air.v);
    }
    function majCapteurs() {
      const d = fiche(vue), liste = (d && d.def && d.def.capteurs) || [];
      for (const nom in boutonsC) {
        const b = boutonsC[nom], e = LU.capteurs.etat[nom];
        b.hidden = !liste.includes(nom); b.dataset.etat = e; b.lastChild.textContent = ETAT_C[e] || e;
      }
      /* la poire n'a de sens que pour les instruments qui écoutent le souffle */
      const aSouffle = liste.includes('micro') && (['arche', 'verres', 'grognon'].includes(vue) || !!(d && d.def && d.def.souffle));
      tiroir.hidden = !aDisque();
      bas.classList.toggle('lu-en-haut', !liste.includes('mouvement')); /* sans disque : sous le titre, loin du plateau */
      tiroir.textContent = plie() ? liste.map((k) => NOM_C[k] || k).join(' · ') : 'Ranger';
      tiroir.setAttribute('aria-expanded', String(!plie()));
      barre.hidden = plie();
      const sansDisque = !aDisque() || plie() || LU.capteurs.etat.mouvement === 'actif';
      if (sansDisque && !disque.hidden) redresse();
      disque.hidden = sansDisque;
      poire.hidden = plie() || !aSouffle || LU.capteurs.etat.micro === 'actif';
    }
    LU.capteurs.sur('etat', majCapteurs);

    /* ── les doigts sur l'instrument ── */
    const doigts = new Map();
    function envoyer(type, e, x, y) { const i = instances[vue]; if (i && i.I.doigt) essai(i, () => i.I.doigt(type, e.pointerId, x, y, e.timeStamp)); }
    toile.addEventListener('pointerdown', (e) => {
      e.preventDefault(); panneau.hidden = true; if (ouvertes) deplier(false);
      if (vue === 'atelier' || occupe) return;
      dernierDoigt = performance.now();
      try { toile.setPointerCapture(e.pointerId); } catch (x) { /* rien */ }
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY, timeStamp: e.timeStamp, pointerId: e.pointerId });
      envoyer('bas', e, e.clientX, e.clientY);
    });
    toile.addEventListener('pointermove', (e) => {
      if (!doigts.has(e.pointerId)) return;
      const l = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      for (const q of (l && l.length ? l : [e])) envoyer('bouge', q, q.clientX, q.clientY);
      doigts.set(e.pointerId, { x: e.clientX, y: e.clientY, timeStamp: e.timeStamp, pointerId: e.pointerId });
    });
    const fini = (type) => (e) => { if (!doigts.has(e.pointerId)) return; doigts.delete(e.pointerId); dernierDoigt = performance.now(); envoyer(type, e, e.clientX, e.clientY); };
    toile.addEventListener('pointerup', fini('haut')); toile.addEventListener('pointercancel', fini('annule'));
    toile.addEventListener('lostpointercapture', (e) => { if (doigts.has(e.pointerId)) fini('annule')(e); });
    function lacherDoigts() { for (const q of doigts.values()) envoyer('annule', q, q.x, q.y); doigts.clear(); }
    racine.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointerdown', () => { LU.son.reveiller(); dernierToucher = performance.now(); }, true);
    addEventListener('pointerup', () => LU.son.reveiller(), true);

    /* ── réglages : la tonalité commune à tous les instruments ── */
    const appliquer = (o) => {
      if (LU.gamme.regler) LU.gamme.regler(o); else Object.assign(LU.gamme, o);
      ecrire('gamme', { tonique: LU.gamme.tonique, nom: LU.gamme.nom, libre: LU.gamme.libre }); majReglages();
    };
    function majReglages() {
      if (panneau.hidden) return;
      panneau.textContent = '';
      el('h2', null, panneau, 'Tous accordés ensemble');
      const t = el('div', 'lu-rangee', panneau); el('span', 'lu-l', t, 'Tonique');
      const ton = typeof LU.gamme.tonique === 'number' ? LU.gamme.tonique : Math.max(0, NOTES.indexOf(LU.gamme.tonique));
      const choisirTon = (v) => appliquer({ tonique: typeof LU.gamme.tonique === 'number' ? v : NOTES[v] });
      bouton('lu-b', t, '−', () => choisirTon((ton + 11) % 12)); el('strong', null, t, NOTES[((ton % 12) + 12) % 12]); bouton('lu-b', t, '+', () => choisirTon((ton + 1) % 12));
      const g = el('div', 'lu-rangee lu-gammes', panneau);
      const toutes = LU.gamme.NOMS ? GAMMES.filter((n) => LU.gamme.NOMS[n]) : GAMMES;
      for (const n of toutes) { const b = bouton('lu-b', g, NOM_GAMME[n], () => appliquer({ nom: n })); if (LU.gamme.nom === n) b.classList.add('lu-choisi'); }
      const r = el('div', 'lu-rangee', panneau);
      const lib = bouton('lu-b', r, LU.gamme.libre ? 'Libre : tu chasses la note' : 'Toujours juste', () => appliquer({ libre: !LU.gamme.libre }));
      lib.classList.toggle('lu-choisi', !!LU.gamme.libre);
      const ql = el('div', 'lu-rangee', panneau); el('span', 'lu-l', ql, 'Image');
      const choix = lire('qualite', 'auto');
      for (const [v, t] of [['auto', 'Auto'], ['eco', 'Légère'], ['normal', 'Normale'], ['beau', 'Belle']]) { const b = bouton('lu-b', ql, t, () => { ecrire('qualite', v); Q.mode(v); changerQualite(); }); if (choix === v) b.classList.add('lu-choisi'); }
      bouton('lu-b', r, 'Cette position = à plat', () => { LU.capteurs.calibrer(); annoncer('Noté : c’est ton repos.'); });
    }

    /* ── retour d'Android ── */
    window.voyagesRetour = () => {
      if (window.AUTORISATIONS && AUTORISATIONS.fermer()) return true;
      if (!panneau.hidden) { panneau.hidden = true; return true; }
      if (!carte.hidden) { carte.hidden = true; return true; }
      if (vue !== 'atelier') { revenir(); return true; }
      return false;
    };
    window.voyagesBack = window.voyagesRetour; /* le nom qu'emploie la boutique pour ses modules */
    addEventListener('keydown', (e) => { if (e.key === 'Escape') window.voyagesRetour(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { lacherDoigts(); for (const k in instances) { const x = instances[k]; for (let n = 0; n <= 5; n++) essai(x, () => x.I.jouer({ type: 'relacher', chaise: n })); garder(k); } orch.sauver(); }
    });
    addEventListener('pagehide', () => { for (const k in instances) garder(k); orch.sauver(); });

    /* ── la boucle ── */
    const proche = (m, q) => { const a = m.evts[Math.min(m.k, m.evts.length - 1)].t, b = m.evts[Math.max(0, m.k - 1)]; return a - q < 0.6 || q - b.t < 2.5 + (b.e.duree || 0); };
    let avant = 0, n = 0, temps = 0, lenteur = 0.033;
    function boucle(t) {
      requestAnimationFrame(boucle);
      const dt = Math.min(0.25, Math.max(0, (t - (avant || t)) / 1000)); avant = t; temps += dt; n++;
      if (aTailler) tailler();
      souffler(dt);
      const joue = new Set(orch.chaises.filter((c) => c.etat === 'joue').map((c) => c.id));
      /* un musicien n'est calculé que pendant qu'il joue, et un peu après */
      if (orch.concert) { const q = LU.son.maintenant() - orch.concert.debut; for (const m of orch.concert.musiciens) if (q > m.de - 1 && q < m.a + 3 && (m.id === vue || proche(m, q))) joue.add(m.id); }
      for (const k in instances) if (k === vue || joue.has(k)) { const x = instances[k]; if (x.I.dessiner) essai(x, () => x.I.dessiner(dt)); }
      const cc = orch.concert;
      { const spectacle = !!cc && suivre(); if (racine.classList.contains('lu-spectacle') !== spectacle) racine.classList.toggle('lu-spectacle', spectacle); }
      if (cc && suivre() && !occupe && carte.hidden && panneau.hidden && !(window.AUTORISATIONS && AUTORISATIONS.ouverte)) {
        const q = LU.son.maintenant() - cc.debut; let v = null; for (const s of cc.vues) if (q >= s.t - 0.15) v = s.id;
        if (v && v !== vue) passer(v);
      }
      lenteur += (dt - lenteur) * 0.05; if (!occupe && !accord && !chauffes.length) Q.image(); /* une préparation n'est pas une charge : elle ne fait pas baisser la définition */
      rendu.shadowMap.autoUpdate = Q.niveau !== 'eco' || n % 2 === 0;
      const cadence = lenteur > 0.042 ? 12 : 4;
      if (n % cadence === 0 && !occupe && atelierPret && montrees()) vignettes(true);
      pasChauffe();
      preparerAuRepos(n);
      const x = instances[vue];
      if (vue !== 'atelier' && x) {
        if (x.I.rendre) essai(x, () => x.I.rendre(rendu, x.scene, x.camera)); else rendu.render(x.scene, x.camera);
      } else if (atelierPret) {
        for (const o of objets) {
          o.elan = (o.elan || 0) * Math.exp(-dt * 7);
          o.g.rotation.y = Math.sin(temps * 0.45 + o.phase) * 0.13;
          o.g.position.y = o.pied.y + o.elan * 0.09; o.g.scale.set(o.taille * (1 + o.elan * 0.07), o.taille * (1 - o.elan * 0.03), o.taille * (1 + o.elan * 0.07));
        }
        if (plongee) {
          plongee.t = Math.max(0, Math.min(1, plongee.t + plongee.sens * dt / 0.55));
          const k = doux(plongee.t), but = plongee.o.pied;
          camA.position.set(camBase.x + (but.x - camBase.x) * k, camBase.y + (but.y + 0.9 - camBase.y) * k, camBase.z + (but.z + 2.6 - camBase.z) * k);
          camA.lookAt(viseBase.x + (but.x - viseBase.x) * k, viseBase.y + (but.y + 0.55 - viseBase.y) * k, but.z * k);
          if (plongee.sens < 0 && plongee.t <= 0) { plongee = null; cadrerAtelier(); }
        }
        rendu.render(scene, camA);
      }
      if (n % cadence === 0 && atelierPret && montrees()) vignettes(false);
      if (n % 4 === 0) majChaises();
    }
    tailler(); majHaut(); majChaises();
    /* l'atelier lui-même se chauffe de la même façon, sous le voile, avant sa première image */
    let atelierPret = false; voiler(true);
    delai(chauffer({ scene, camera: camA }, (f, t) => { window.VOYAGES_PREPARE = { scene: 'atelier', fait: f, total: t + 1 }; }), 12000)
      .then(() => { atelierPret = true; voiler(false); window.VOYAGES_PREPARE = null; });
    requestAnimationFrame(boucle);
    LU.ui = { ouvrir, revenir, silence, concert, qualite: Q, passer, annoncer, instances, rendu, get vue() { return vue; }, mesures: () => ({ appels: rendu.info.render.calls, triangles: rendu.info.render.triangles, pixels: toile.width * toile.height }) };
  };
})();

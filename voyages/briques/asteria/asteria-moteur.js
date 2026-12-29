/* ═══════════════ CONTRAT DE RENDU (commun à toutes les scènes) ═══════════════
   Une scène est un objet { init(renderer, largeur, hauteur), resize(l, h), update(dt, t, renderer), dispose(),
   onDrag, onPinch, onHoldChange, onTap?, setOption(clé, valeur), getTelemetry(), dprMultiplier?, el? }.
   Le moteur lui donne une cible de rendu (renderer.setRenderTarget(cible) avant update) : la scène y dessine
   et ne touche jamais à l'écran. Le compositeur (creerTransition, asteria-coeur.js) assemble les deux cibles
   (scène courante, scène suivante), le fond de voyage et la transition en hublot, puis écrit à l'écran.
   Deux sorties possibles :
   - sortieLineaire absent ou false (toutes les scènes reçues aujourd'hui) : la scène fait elle-même sa fin d'image,
     sa cible est en 8 bits, le compositeur la reprend telle quelle (rendu inchangé) ;
   - sortieLineaire = true : la scène dépose de la LUMIÈRE LINÉAIRE sans courbe ni écrêtage ; sa cible est en
     demi-flottants (HalfFloatType) et le compositeur applique le TIRAGE COMMUN (fonction tirage du nuanceur,
     réglée par l'uniforme « exposition ») : une seule fin d'image pour tout le module.
   Passer une scène au contrat : retirer sa propre courbe (1 − exp, écrêtage…), poser sortieLineaire = true,
   montrer un avant / après (les nébuleuses jugées les plus belles ne doivent pas changer d'aspect). */
/* Astéria — le moteur : catalogue des destinations et de l'itinéraire (40 min), adaptateur des optiques
   indépendantes, création des scènes, boucle de rendu, voyage, transition et API pour l'interface. */
/* API DU TIRAGE COMMUN (B1) — version finale
   • Nuanceur : `tirage(c, expo, nuit)` dans le compositeur (asteria-coeur.js, creerTransition) : la même fin d'image
     que le ciel de Nimbus (`develop`, nimbus-lumiere.js) : exposition → épaule douce des pics → AgX de jour
     (approximation adaptée de three.js, MIT) ⊕ épaule neutre de nuit, mêlés par `nuit` → gamma 1/2,2.
     Le grain et le vignetage du compositeur viennent ensuite, comme pour les scènes en 8 bits.
   • Une scène qui pose `sortieLineaire = true` dépose de la lumière linéaire (cible en demi-flottants), sans courbe
     ni écrêtage, et peut régler SON tirage par deux propriétés facultatives :
       exposition (nombre, défaut 1 : multiplie la lumière avant la courbe),
       nuit (0..1, défaut 0,75 : 0 = AgX pur de jour, 1 = épaule de nuit pure, qui garde les émissions étroites).
   • Réglage global : `exposer(v)` de l'API du moteur (défaut 1, borné 0,4 à 2,5) : multiplie l'exposition des scènes
     en lumière linéaire (avant la courbe) et la luminosité des scènes en 8 bits (gain 1/2,2 en fin d'image) ; c'est le
     réglage « Luminosité » des Réglages. `eclats(v)` limite les éclats (plafond de luminance doux), `mouvementReduit(v)`
     adoucit la transition (suit prefers-reduced-motion par défaut).
   • Les scènes qui ne déclarent pas `sortieLineaire` (les 37 d'origine) ne passent PAS par ce tirage : leur aspect
     est strictement inchangé (cible en 8 bits reprise telle quelle).
   • Une scène ne passe en lumière linéaire que si l'avant / après est meilleur ou équivalent (nébuleuses à préserver). */
let EXPOSITION_GLOBALE = 1;
/* Éclats lumineux (B2) : 0 = normaux, 1 = limités (plafond de luminance doux, transition sans plongée). Le réglage
   « mouvement réduit » du système les limite d'office. */
let ECLATS = 0;
let MOUVEMENT_REDUIT = false;
try {
  MOUVEMENT_REDUIT = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
} catch {}
if (MOUVEMENT_REDUIT) ECLATS = 1;
const DESTINATIONS_PRINCIPALES = [
  {
    id: "universe",
    title: "L'Univers observable",
    shortTitle: "Univers",
    subtitle: "De la Voie lactée au fond diffus, puis la toile cosmique vue de l’extérieur",
    gestureHint: "Pince pour changer d’échelle • Glisse pour orbiter",
    gestureShort: "Pince : échelle",
    accent: "#7dd3fc",
    group: "cosmos",
  },
  {
    id: "galaxies",
    title: "Les galaxies",
    shortTitle: "Galaxies",
    subtitle: "Quatre morphologies, leur épaisseur, leur vitesse et leur courbe de rotation",
    gestureHint: "Glisse pour passer de la vue de face à la vue de profil • Règle l’épaisseur et la vitesse dans les instruments",
    gestureShort: "Glisse : face / profil",
    accent: "#c4b5fd",
    group: "cosmos",
  },
  {
    id: "collision",
    title: "La collision",
    shortTitle: "Collision",
    subtitle: "Rencontre gravitationnelle, ponts et queues de marée, puis fusion des noyaux",
    gestureHint: "Glisse pour orbiter • Utilise la frise pour ralentir ou remonter",
    gestureShort: "Frise : remonter le temps",
    accent: "#f9a8d4",
    group: "cosmos",
  },
  {
    id: "nebula",
    title: "La nébuleuse",
    shortTitle: "Nébuleuse H II",
    subtitle: "Région H II — Piliers sombres, voiles ionisés, parallaxe et palettes de filtres",
    gestureHint: "Glisse pour révéler les profondeurs • Pince pour plonger • Maintiens pour faire couler la matière",
    gestureShort: "Glisse : parallaxe",
    accent: "#5eead4",
    group: "nebula",
  },
  {
    id: "blackhole",
    title: "Le trou noir",
    shortTitle: "Trou noir",
    subtitle: "Géodésiques de Schwarzschild, disque à 3 RS, vue rasante",
    gestureHint: "Glisse autour de l’ombre pour observer la lumière courbée",
    gestureShort: "Glisse : orbite",
    accent: "#fdba74",
    group: "cosmos",
  },
  {
    id: "lightspeed",
    title: "Vitesse lumière",
    shortTitle: "Vitesse c",
    subtitle: "La Voie lactée resserrée et bleuie par l’aberration et l’effet Doppler, puis le saut",
    gestureHint: "Maintiens le doigt appuyé pour accélérer jusqu’à la bascule",
    gestureShort: "Maintiens : accélérer",
    accent: "#93c5fd",
    group: "cosmos",
  },
  {
    id: "pleiades",
    title: "Voiles des Pléiades",
    shortTitle: "Pléiades",
    subtitle: "Nébuleuse par réflexion — Poussière bleutée éclairée par Mérope",
    gestureHint: "Glisse autour de Mérope pour révéler les filaments",
    gestureShort: "Glisse : réflexion",
    accent: "#93c5fd",
    group: "nebula",
  },
  {
    id: "barnard68",
    title: "Barnard 68",
    shortTitle: "Barnard 68",
    subtitle: "Globule sombre — La poussière éteint et rougit les étoiles du fond ; en infrarouge, elles reparaissent",
    gestureHint: "Maintiens pour voir en infrarouge • Glisse pour changer de point de vue • Pince pour approcher",
    gestureShort: "Maintiens : infrarouge",
    accent: "#d6b48a",
    group: "nebula",
  },
  {
    id: "helix",
    title: "Hélice — NGC 7293",
    shortTitle: "Hélix",
    subtitle: "Nébuleuse planétaire — Coquilles, filaments radiaux et naine blanche",
    gestureHint: "Glisse autour des enveloppes pour révéler leur épaisseur",
    gestureShort: "Glisse : enveloppes",
    accent: "#5eead4",
    group: "nebula",
  },
  {
    id: "crab",
    title: "Le Crabe — M1",
    shortTitle: "Crabe",
    subtitle: "Vestige de supernova — Plasma diffus, filaments et pulsar",
    gestureHint: "Glisse dans le rémanent • Pince pour traverser les filaments",
    gestureShort: "Glisse : rémanent",
    accent: "#fca5a5",
    group: "nebula",
  },
  {
    id: "solar",
    title: "Le Système solaire",
    shortTitle: "Système solaire",
    subtitle: "Du Soleil aux planètes et à leurs lunes, à la date du jour",
    gestureHint:
      "Touche un astre pour y aller • Glisse pour tourner • Pince pour plonger jusqu’au sol ou reculer jusqu’aux confins",
    gestureShort: "Touche : visiter • Pince : zoomer",
    accent: "#fcd34d",
    group: "system",
  },
  {
    id: "fiction",
    title: "Système fictif — Nyx",
    shortTitle: "Nyx (fictif)",
    subtitle: "Naine rouge, deux planètes et une lune",
    gestureHint: "Touche Cinder ou Pelagos pour visiter le système fictif",
    gestureShort: "Touche : visiter",
    accent: "#fb7185",
    group: "system",
  },
  {
    id: "fabrique",
    title: "La Fabrique",
    shortTitle: "La Fabrique",
    subtitle: "Des étoiles et des planètes à assembler en systèmes",
    gestureHint: "Choisis étoiles et planètes dans les Instruments • Touche un astre pour y aller • Pince pour zoomer",
    gestureShort: "Instruments : composer",
    accent: "#a5b4fc",
    group: "system",
  },
  {
    id: "protoplanet",
    title: "Le Berceau — Disque protoplanétaire",
    shortTitle: "Berceau",
    subtitle: "Naissance d’un système — Poussières, sillons et jets bipolaires",
    gestureHint: "Glisse pour orbiter le disque • Pince pour plonger vers l’étoile",
    gestureShort: "Pince : plonger",
    accent: "#fbbf24",
    group: "system",
  },
  {
    id: "pulsar",
    title: "Le Phare — Pulsar du Crabe",
    shortTitle: "Pulsar",
    subtitle: "Étoile à neutrons en rotation — Faisceaux et vent de pulsar",
    gestureHint: "Glisse pour orbiter • Reste dans le faisceau à son passage",
    gestureShort: "Glisse : orbiter",
    accent: "#67e8f9",
    group: "cosmos",
  },
];
function creerScenePrincipale(c) {
  switch (c) {
    case "universe":
      return new SceneUnivers();
    case "galaxies":
      return new SceneGalaxies();
    case "collision":
      return new SceneCollision();
    case "nebula":
      return new SceneNebuleuse();
    case "blackhole":
      return new SceneTrouNoir();
    case "lightspeed":
      return new SceneVitesseLumiere();
    case "pleiades":
      return new SceneNebuleuseVolume("pleiades");
    case "barnard68":
      return new SceneNebuleuseVolume("barnard68");
    case "helix":
      return new SceneNebuleuseVolume("helix");
    case "crab":
      return new SceneNebuleuseVolume("crab");
    case "solar":
      return new SceneSysteme("solar", "auto");
    case "fiction":
      return new SceneSysteme("fiction", "auto");
    case "fabrique":
      return new SceneFabrique();
    case "protoplanet":
      return new SceneBerceau();
    case "pulsar":
      return new ScenePulsar();
  }
}
const DESTINATIONS_PHOTOS = [
  [
    "pillars",
    "Les Piliers de la Création",
    "Piliers",
    "M16   ·   Colonnes de gaz de la nébuleuse de l’Aigle",
  ],
  ["lagoon", "La Lagune", "Lagune", "M8   ·   Les nuages autour de Herschel 36"],
  ["bubble", "La Bulle", "Bulle", "NGC 7635   ·   Le vent d’une étoile massive"],
  ["butterfly", "Le Papillon", "Papillon", "NGC 6302   ·   Deux lobes de gaz en expansion"],
  ["tarantula", "La Tarentule", "Tarentule", "30 Doradus   ·   Dans le Grand Nuage de Magellan"],
  ["cluster", "La fournaise stellaire", "NGC 3603", "NGC 3603   ·   Jeunes étoiles de la Carène"],
  ["orion2", "Orion au télescope", "Orion · Hubble", "M42   ·   Le Trapèze et ses parois de gaz, vus par Hubble"],
  ["m31", "Andromède", "Andromède", "M31   ·   Spirale et galaxies satellites"],
  ["m51", "Le Tourbillon", "Tourbillon", "M51   ·   Une spirale et sa compagne"],
  ["m104", "Le Sombrero", "Sombrero", "M104   ·   Bulbe doré et disque de poussière"],
  ["m13", "Le grand amas d’Hercule", "Hercule", "M13   ·   Amas globulaire"],
  ["halley", "La comète de Halley", "Halley", "1P   ·   Traînées de gaz ionisé et de poussière"],
  ["stars", "Les familles stellaires", "Étoiles", "Neuf portraits à diamètre apparent égal"],
  ["eclipse", "Éclipse de Soleil", "Éclipse", "Le disque lunaire dévoile la couronne"],
  ["aurora", "Les aurores polaires", "Aurores", "La Terre sous les rideaux de lumière"],
].map(([c, t, A, n]) => ({
  id: c,
  title: t,
  shortTitle: A,
  subtitle: n,
  gestureHint: "Glisse pour tourner · Pince pour approcher",
}));
const FAMILLES = [
  "Grandes structures",
  "Îles d’étoiles",
  "Nuages et poussières",
  "Lumière et gravité",
  "Mondes et orbites",
];
// famille sonore de chaque famille de destinations (profils de asteria-son.js)
const FAMILLES_SON = ["cosmos", "cosmos", "nebula", "cosmos", "solar"];
const FAMILLES_ORDRE = [
  "universe collision",
  "m31 m51 m104 m13 cluster galaxies",
  "nebula orion2 pillars lagoon butterfly bubble tarantula pleiades barnard68 helix crab",
  "blackhole pulsar stars lightspeed",
  "protoplanet fiction" + (typeof SceneFabrique === "undefined" ? "" : " fabrique") + " halley solar eclipse aurora",
];
const DESTINATIONS = FAMILLES_ORDRE.flatMap((c, t) =>
  c
    .split(" ")
    .map((A) => ({
      ...DESTINATIONS_PRINCIPALES.concat(DESTINATIONS_PHOTOS).find((n) => n.id === A),
      group: t,
    })),
);
/* UN SEUL NOM PAR DESTINATION : la table ci-dessous donne le nom affiché partout (titre, atlas, cap suivant,
   instruments, plan de vol) ; `shortTitle` est gardé égal à `title` pour les lecteurs de l'ancien catalogue. */
const NOMS_DESTINATIONS = {
  universe: "L’Univers observable",
  nebula: "La nébuleuse H II",
  lightspeed: "La vitesse de la lumière",
  pleiades: "Les voiles des Pléiades",
  helix: "L’Hélice — NGC 7293",
  cluster: "NGC 3603 — la fournaise stellaire",
  orion2: "Orion au télescope",
  fiction: "Nyx — système fictif",
  protoplanet: "Le Berceau — disque protoplanétaire",
  pulsar: "Le Phare — pulsar du Crabe",
  stars: "Les familles stellaires",
};
for (const d of DESTINATIONS) {
  if (NOMS_DESTINATIONS[d.id]) d.title = NOMS_DESTINATIONS[d.id];
  d.shortTitle = d.title;
}
const ITINERAIRE =
  "universe m104 m51 collision m31 galaxies m13 cluster blackhole tarantula nebula pillars orion2 lagoon butterfly bubble barnard68 helix crab pulsar pleiades protoplanet fiction lightspeed halley eclipse aurora solar".split(
    " ",
  );
/* Poids des escales (65 par défaut) ; la durée réelle est proportionnelle, le voyage total fait DUREE_VOYAGE.
   Les escales fusionnées reprennent la durée de leurs deux anciennes escales (l'Univers : toile + carte ; la
   vitesse de la lumière : traversée + vitesse ; la nébuleuse : draperies + nébuleuse) ; la durée d'Orion — M42,
   retirée, va aux scènes qui ont gagné du contenu (Orion au télescope, les galaxies, Barnard 68). */
const DUREES_ESCALES = {
  universe: 172,
  collision: 87,
  blackhole: 90,
  solar: 305,
  fiction: 90,
  lightspeed: 74,
  nebula: 108,
  orion2: 90,
  galaxies: 85,
  barnard68: 85,
  aurora: 67,
  halley: 58,
  eclipse: 69,
};
/* Cap de chaque destination (angle du fond de voyage et de la boussole) : calculé sur le rang qu'avait la
   destination dans l'ancien catalogue de 37 vues, pour que le fond derrière chaque scène reste celui de toujours
   malgré la fusion des doublons et le nouvel ordre des familles. */
const ORDRE_DES_CAPS =
  "web universe survey collision tides m31 m51 m104 m13 cluster galaxies discs nebula orion orion2 pillars lagoon butterfly bubble tarantula pleiades barnard68 helix crab cloud blackhole lens pulsar stars lightspeed warp protoplanet fiction halley solar eclipse aurora".split(
    " ",
  );
const capDe = (id) => Math.sin(Math.max(0, ORDRE_DES_CAPS.indexOf(id)) * 2.399) * 0.84;
const POIDS_ESCALES = ITINERAIRE.map((c) => DUREES_ESCALES[c] ?? 65);
const DUREE_VOYAGE = 2400;
const ECHELLE_ESCALES = DUREE_VOYAGE / POIDS_ESCALES.reduce((c, t) => c + t, 0);
const DEBUTS_ESCALES = ITINERAIRE.map((c, t) =>
  Math.round(POIDS_ESCALES.slice(0, t).reduce((A, n) => A + n, 0) * ECHELLE_ESCALES),
).concat(DUREE_VOYAGE);
const escaleA = (c) => Math.min(ITINERAIRE.length - 1, DEBUTS_ESCALES.filter((t) => t <= c).length - 1);
function creerScene(c) {
  return ScenePhotoVolume.has(c)
    ? new ScenePhotoVolume(c)
    : c === "aurora"
      ? new SceneAurores()
      : c === "eclipse"
        ? new SceneEclipse()
        : (creerScenePrincipale(c) ?? new SceneDiverse(c));
}
function creerMoteur(c, t, A) {
  const n = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" });
  n.debug.checkShaderErrors = false;   // pas d’aller-retour avec la carte à chaque programme (journaux et état de liaison)
  (c.append(n.domElement), n.setClearColor(132105));
  let p = 0,
    l = "auto",
    u = new QualiteAdaptative(),
    o,
    i,
    g,
    d,
    O = false,
    I = true,
    b = 1,
    H = 0,
    B = 0,
    j = performance.now(),
    dernierGeste = j,
    T = 0,
    W = 0,
    m = 0,
    U = false,
    V;
  const J = new SonNappe(),
    C = new THREE.Scene(),
    y = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2),
    K = creerTransition(C);
  let P = 0;
  const M = (f) =>
    ({
      solar: 0.41,
      fiction: 0.73,
      fabrique: 0.41,
      lightspeed: 0.76,
      aurora: 0.45,
      stars: 0.36,
      nebula: 0.21,
      halley: 0.56,
      universe: 0.31,
      m31: 0.3,
      pulsar: 0.51,
      protoplanet: 0.38,
      barnard68: 0.18,
      crab: 0.27,
      helix: 0.24,
      pleiades: 0.28,
    })[f] ?? 0.36;
  function E() {
    ((o = c.clientWidth), (i = c.clientHeight));
    let f = Math.min(
      u.getEffectiveDpr(),
      Math.sqrt((l === "high" ? 6e6 : l === "tablet" ? 83e4 : 24e5) / (o * i)),
    );
    (n.setPixelRatio(f),
      n.setSize(o, i, false),
      K.pixel.value.set(1 / n.domElement.width, 1 / n.domElement.height),
      (K.aspect.value = o / i));
    for (let ct of [g, d])
      ct && (ct.rt.setSize(n.domElement.width, n.domElement.height), ct.ctrl.resize(o, i), (ct.dirty = true));
  }
  function z(f) {
    let ct = creerScene(f);
    (ct.factory && ct.factory.setQuality(l), ct.init(n, o, i));
    const st =
      l === "high" || (l === "auto" && n.domElement.width * n.domElement.height < 21e5 && u.getFps() >= 26);
    let Ct = new THREE.WebGLRenderTarget(n.domElement.width, n.domElement.height, {
      type: ct.sortieLineaire ? THREE.HalfFloatType : THREE.UnsignedByteType,
      generateMipmaps: st,
      minFilter: st ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
      samples: ct.echantillons || 0, // anticrénelage matériel demandé par la scène (limbes et crêtes du système)
    });
    return {
      ctrl: ct,
      id: f,
      rt: Ct,
      t: 0,
      dispose() {
        (ct.dispose(), Ct.dispose());
      },
    };
  }
  /* Une scène ouverte par la personne (jamais pendant le Voyage) se prépare avant sa première image : images décodées hors du fil,
     programmes compilés ensemble sans bloquer, puis une texture envoyée par image. L'ancienne scène reste à l'écran en attendant.
     À l'ouverture, l'écran d'attente suit cette préparation (VOYAGES_PREPARE). */
  const trame = () => new Promise(requestAnimationFrame), delai = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function chauffer(s, ouverture) {
    const ct = s.ctrl;
    if (!ct.scene || !ct.camera || !n.compileAsync || !n.initTexture) return;
    s.chaud = false;
    const P = ouverture && !window.VOYAGES_PREPARE ? (window.VOYAGES_PREPARE = { scene: s.id, total: 20, fait: 1 }) : null;
    try {
      n.setRenderTarget(s.rt);
      const pret = n.compileAsync(ct.scene, ct.camera);
      n.setRenderTarget(null);
      if (ouverture) n.compileAsync(C, y); // l'assemblage à l'écran
      await Promise.race([pret, delai(6000)]);
      P && (P.fait = 6);
      const textures = () => {
        const L = new Set();
        ct.scene.traverse((o) => {
          for (const m of [].concat(o.material || [])) {
            for (const v of [m.map, ...Object.values(m.uniforms || {}).map((u) => u && u.value)]) v && v.isTexture && !v.isRenderTargetTexture && L.add(v);
          }
        });
        return [...L];
      };
      for (const t0 = performance.now(); textures().some((t) => !t.image) && performance.now() - t0 < 2500; ) await delai(60);
      const L = textures().filter((t) => t.image && t.version > 0);
      await Promise.race([Promise.all(L.map((t) => (t.image.decode ? t.image.decode().catch(() => {}) : 0))), delai(5000)]);
      // une grande texture par image ; les petites groupées (un million et demi de points par image au plus)
      for (let k = 0; k < L.length && (g === s || d === s); ) {
        await trame();
        let points = 0;
        do { n.initTexture(L[k]); points += (L[k].image.width || 0) * (L[k].image.height || 0); k++; } while (k < L.length && points + (L[k].image.width || 0) * (L[k].image.height || 0) < 1.5e6);
        P && (P.fait = 8 + (11 * k) / L.length);
      }
    } catch (e) {
      console.warn("Astéria : préparation de", s.id, e);
    } finally {
      P && (P.fait = P.total);
      s.chaud = true;
      s.dirty = true;
    }
  }
  function R(f) {
    if (f.chaud === false) return;
    f.ctrl.enTransition = !!(d && f === d);
    f.ctrl.enVoyage = O;
    (n.setRenderTarget(f.rt),
      n.setClearColor(0, 0),
      f.ctrl.update(f.dt ?? 0.001, f.t, n),
      n.setRenderTarget(null));
  }
  function Z(f) {
    d?.id !== f && (d?.dispose(), (d = z(f)), d.ctrl.el && (d.ctrl.el.hidden = true), O || chauffer(d, !g), R(d));
  }
  function D() {
    (g?.dispose(),
      (g = d),
      (d = null),
      (m = 0),
      (U = false),
      g.ctrl.el && (g.ctrl.el.hidden = false),
      (g.ctrl.enTransition = false),
      (g.dirty = true),
      u.setSceneMultiplier(g.ctrl.dprMultiplier || 1),
      E(),
      (T = 0));
  }
  // une photo pas encore décodée laisserait l’écran noir : l’ancienne scène reste affichée en attendant
  const scenePrete = (s) => s?.chaud !== false && (!s?.ctrl.prete || s.ctrl.prete());
  function Q(f, ct = false) {
    if (((O = false), (I = true), (b = 1), (W = 0), g?.id === f)) {
      ((T = 0), g.ctrl.onHoldChange(false), d?.dispose(), (d = null), (U = false), (m = 0));
      return;
    }
    (Z(f), (m = 0), (U = true), (!g || (ct && scenePrete(d))) && D());
  }
  function nt(f) {
    ((H = borne(f, 0, DUREE_VOYAGE)), (O = true), (W = 0), (U = false), (m = 0));
    let ct = ITINERAIRE[escaleA(H)];
    (g?.id !== ct ? (Z(ct), D()) : (d?.dispose(), (d = null)), (T = 0));
  }
  function et(f, ct) {
    let st = f.ctrl,
      Ct = f.id,
      Bt = (Zt, Dt) => st.setOption(Zt, Dt),
      v = Math.sin(ct * Math.PI);
    if (
      (Ct === "universe" && (Bt("scaleLog", 1 - 0.98 * ct), Bt("showSurveys", ct > 0.25 && ct < 0.7)),
      Ct === "collision" && (Bt("playing", false), Bt("progress", ct * 0.997)),
      st instanceof ScenePhotoVolume)
    ) {
      const Zt = ["m31", "m51", "m104", "m13"].includes(Ct);
      (Bt("zoom", 1.12 - (Zt ? 0.42 : 0.6) * lisseEntre(0, 0.84, ct) + 0.098 * v),
        (st.yaw = (Zt ? 0.34 : 0.24) * Math.sin(ct * 5.2)),
        (st.tilt = 0.115 * Math.sin(ct * 7)));
    }
    if (
      (Ct === "halley" && (Bt("zoom", 1.14 - 0.32 * v), (st.yaw = 0.43 * Math.sin(ct * 4))),
      "targetPanX" in st &&
        (Bt("depthZoom", 0.09 + 0.59 * v),
        (st.targetPanX = Math.sin(ct * 6.28) * 2.65),
        (st.targetPanY = Math.cos(ct * 6.28) * 1.34)),
      Ct === "pulsar" && (Bt("approach", v * 0.9), (st.targetAzimuth = 5 * ct)),
      Ct === "blackhole" &&
        ((st.userInteracted = true),
        (st.targetElevation = 0.09 + 1.06 * v * v),
        (st.targetAzimuth = ct * 4),
        (st.targetDist = 27 - 9 * v)),
      Ct === "protoplanet" && ((st.targetAzimuth = 4 * ct), (st.targetElevation = 0.22 + 0.85 * v)),
      Ct === "aurora" && (st.targetAzimuth = -0.6 - 4.1 * ct),
      Ct === "protoplanet" && Bt("dive", v * 0.79),
      Ct === "eclipse" && Bt("progress", 0.5 + 3.55 * Math.pow(ct - 0.5, 3)),
      Ct === "aurora" && Bt("intensity", 0.38 + 0.79 * v),
      Ct === "lightspeed" &&
        st.onHoldChange((ct > 0.25 && ct < 0.53) || (ct > 0.73 && ct < 0.9)),
      Ct === "solar" || Ct === "fiction")
    ) {
      let Zt =
          Ct === "solar"
            ? [
                "",
                "pluto",
                "charon",
                "neptune",
                "triton",
                "uranus",
                "saturn",
                "titan",
                "enceladus",
                "jupiter",
                "io",
                "europa",
                "mars",
                "venus",
                "mercury",
                "star-g",
                "moon",
                "earth",
                "",
              ]
            : ["", "cinder", "pelagos", "mira", ""],
        Dt = Zt[Math.min(Zt.length - 1, Math.floor(ct * Zt.length))];
      if (
        (f.body !== Dt &&
          (Bt("speed", 0.012),
          Bt(Dt ? "selectBody" : "systemView", Dt),
          (f.body = Dt),
          (f.bearing = st.targetAzimuth)),
        Dt)
      ) {
        const Mt = (ct * Zt.length) % 1;
        ((st.zoomFactor = 1.4 - 0.54 * Math.sin(Mt * Math.PI)),
          (st.targetAzimuth = f.bearing - 0.59 + 0.97 * lisseEntre(0, 1, Mt)),
          (st.targetElevation = 0.32 + 0.23 * Math.sin(Mt * 6.28)));
      }
    }
  }
  function at(f) {
    V = requestAnimationFrame(at);
    let ct = j ? Math.min(1, (f - j) / 1e3) : 0;
    if (((j = f), document.hidden)) {
      j = 0;
      return;
    }
    if (g.chaud === false) return; // l'ouverture se prépare : rien à montrer, pas même l'assemblage (il compilerait d'un bloc)
    if (!I && T && !g.dirty && !d?.dirty && f > p) return;
    I && u.sample(ct) && !d && E();
    let st = I ? Math.min(0.075, ct) * Math.min(b, 3) : 0;
    if (((B += st), O)) {
      (I && (H = Math.min(DUREE_VOYAGE, H + ct * b)), H >= DUREE_VOYAGE && ((I = false), (T = 0)));
      const v = escaleA(H),
        Zt = DEBUTS_ESCALES[v + 1] - DEBUTS_ESCALES[v],
        Dt = (H - DEBUTS_ESCALES[v]) / Zt;
      (g.id !== ITINERAIRE[v] && (Z(ITINERAIRE[v]), D()),
        B >= W && et(g, Dt),
        ITINERAIRE[v + 1] === "collision" && Dt > 0.21 && Dt < 0.67 && lancerCalculCollision(),
        v < ITINERAIRE.length - 1 && Dt > 0.7 && Z(ITINERAIRE[v + 1]),
        (m = v === ITINERAIRE.length - 1 ? 0 : lisseEntre(1 - Math.min(0.27, 12 / Zt), 1, Dt)));
    } else U && I && scenePrete(d) && ((m += Math.min(0.14, ct) * 1.12), m >= 1 && D());
    ((g.t += st),
      (g.dt = I ? st : 0.04),
      (I || f < p || !g.shown || T === 0 || g.dirty) && (R(g), (g.shown = true), (g.dirty = false)),
      d &&
        m > 0 &&
        (I || d.dirty || !T) &&
        ((d.dirty = false), (d.t += st), (d.dt = st), O && et(d, 0), R(d)),
      (K.a.value = g.rt.texture),
      (K.linA.value = g.ctrl.sortieLineaire ? 1 : 0),
      (K.linB.value = (d || g).ctrl.sortieLineaire ? 1 : 0),
      (K.expoA.value = EXPOSITION_GLOBALE * (g.ctrl.exposition ?? 1)),
      (K.expoB.value = EXPOSITION_GLOBALE * ((d || g).ctrl.exposition ?? 1)),
      (K.eclats.value += (ECLATS - K.eclats.value) * 0.15),
      (K.doux.value += ((MOUVEMENT_REDUIT ? 1 : 0) - K.doux.value) * 0.15),
      (K.gainA.value = Math.pow(EXPOSITION_GLOBALE, 1 / 2.2)),
      (K.gainB.value = Math.pow(EXPOSITION_GLOBALE, 1 / 2.2)),
      (K.nuitA.value = g.ctrl.nuit ?? 0.75),
      (K.nuitB.value = (d || g).ctrl.nuit ?? 0.75),
      (K.b.value = d?.rt.texture || K.a.value),
      (K.m.value = U ? lisseEntre(0, 1, m) : m));
    const Ct = Math.sin(m * Math.PI);
    ((P += st * ((O ? 0.115 : 0) + Ct * Ct * (O ? 3.7 : 8))),
      (K.timer.value = B),
      (K.travel.value = P),
      (K.thrust.value = O ? 0.23 + 0.77 * Ct : Ct * 0.74),
      (K.hd.value = g.rt.texture.generateMipmaps ? 1 : 0),
      (K.course.value = capDe(g.id)));
    const Bt = (v) =>
      ["solar", "fiction", "eclipse", "aurora", "stars", "blackhole", "fabrique"].includes(v)
        ? 1
        : 0;
    if (
      ((K.mask.value = Bt(g.id) * (1 - m) + Bt(d?.id ?? g.id) * m),
      (K.density.value = 0.72 * (M(g.id) * (1 - m) + M(d?.id ?? g.id) * m)),
      d)
    ) {
      let v = capDe(d.id);
      K.course.value += (v - K.course.value) * lisseEntre(0, 1, m);
    }
    (n.render(C, y),
      (f - T > 125 || !T) &&
        ((T = f),
        J.setMuted(!I),
        J.lieuCourant(g.id, FAMILLES_SON[DESTINATIONS.find((v) => v.id === g.id)?.group] || "cosmos"),
        J.tint(H / DUREE_VOYAGE, m),
        J.gonfler(g.ctrl.sonEclat || 0),
        majMedia(),
        t({
          blend: m,
          id: g.id,
          time: H,
          playing: I,
          speed: b,
          travel: O,
          mode: l,
          sound: J.active,
          cap: K.course.value,
          avance: O ? H / DUREE_VOYAGE : ITINERAIRE.indexOf(g.id) >= 0 ? ITINERAIRE.indexOf(g.id) / (ITINERAIRE.length - 1) : -1,
          eclats: ECLATS,
          reduit: MOUVEMENT_REDUIT,
          repos: (f - dernierGeste) / 1e3, // secondes sans toucher
          exposition: EXPOSITION_GLOBALE,
          telemetry: { ...g.ctrl.getTelemetry(), fps: u.getFps(), dpr: n.getPixelRatio() },
        })));
  }
  // Wake Lock : l'écran reste allumé pendant le voyage (demandé au premier geste et au retour sur la page)
  let verrouEveil = null;
  const veiller = async () => {
    try {
      if (navigator.wakeLock && !verrouEveil && !document.hidden) {
        verrouEveil = await navigator.wakeLock.request("screen");
        verrouEveil.addEventListener("release", () => {
          verrouEveil = null;
        });
      }
    } catch {
      verrouEveil = null;
    }
  };
  // Écran de verrouillage : titre de l'escale du voyage, pause / lecture / suivant (brique voyage/media.js)
  let titreMedia = "";
  const media = window.VOYAGE_MEDIA
    ? VOYAGE_MEDIA.creer({
        artiste: "Astéria",
        album: "Voyage dans le cosmos",
        pause(v) {
          ((I = !v), (T = 0));
        },
        suivant() {
          const v = escaleA(H);
          O && v < ITINERAIRE.length - 1 && nt(DEBUTS_ESCALES[v + 1] + 0.01);
        },
        arreter() {
          ((I = false), (T = 0));
        },
      })
    : null;
  const majMedia = () => {
    if (!media) return;
    if (!O) {
      if (titreMedia) ((titreMedia = ""), media.fin());
      return;
    }
    if (titreMedia !== g.id) {
      titreMedia = g.id;
      const dest = DESTINATIONS.find((v) => v.id === g.id);
      media.titre(dest ? dest.title : g.id, "Astéria");
    }
    media.etat(I ? "playing" : "paused");
  };
  const h = () => {
    dernierGeste = performance.now();
    (I || (p = performance.now() + 850), (W = B + 9), (T = 0), veiller());
  };
  document.addEventListener("visibilitychange", () => {
    ((j = 0), J.setMuted(document.hidden || !I), (T = 0), document.hidden || veiller());
  });
  const tt = gestesSurCanevas(n.domElement, {
      onDrag: (...f) => {
        (h(), g.ctrl.onDrag(...f));
      },
      onPinch: (f, p) => ((dernierGeste = performance.now()), g.ctrl.onPinch(f, p)),
      onHoldChange: (f) => g.ctrl.onHoldChange(f),
      onTap: (f, ct, heures) => {
        if (c.closest(".quiet")) {
          A();
          return;
        }
        (h(), g.ctrl.onTap?.(f, ct, heures));
      },
      onInteract: h,
    }),
    kt = new ResizeObserver(() => E());
  return (
    kt.observe(c),
    E(),
    Q("solar", true), // Astéria s'ouvre toujours chez nous
    (V = requestAnimationFrame(at)),
    {
      go: Q,
      exposer(v) {
        ((EXPOSITION_GLOBALE = Math.min(2.5, Math.max(0.4, +v || 1))), (T = 0));
      },
      // éclats lumineux limités (0 normaux, 1 limités) et mouvement réduit (transition sans plongée)
      eclats(v) {
        ((ECLATS = v ? 1 : 0), (T = 0));
      },
      mouvementReduit(v) {
        ((MOUVEMENT_REDUIT = !!v), (T = 0));
      },
      seek: nt,
      // la scène courante (page d'essai : bouton Mesurer)
      scene: () => g?.ctrl,
      // les boutons de zoom et la manette : les mêmes gestes que les doigts
      pince(d, p) {
        g.ctrl.onPinch(d, p);
        h();
      },
      glisse(dx, dy) {
        g.ctrl.onDrag(dx, dy);
        h();
      },
      // le retour d'Android, un cran à la fois : la scène dit si elle a reculé
      reculer: () => (!O && !!g.ctrl.reculer?.() && ((T = 0), true)),
      play() {
        (H >= DUREE_VOYAGE && O ? (nt(0), (I = true)) : (I = !I), (T = 0));
      },
      start() {
        (veiller(), (I = true), (b = 1), nt(0));
      },
      rate() {
        ((b = { 1: 2, 2: 4, 4: 8, 8: 1 }[b]), (T = 0));
      },
      free() {
        ((O = false),
          (b = 1),
          (I = true),
          (m = 0),
          d?.dispose(),
          (d = null),
          (U = false),
          g.ctrl.onHoldChange(false),
          (T = 0));
      },
      cmd(f, ct) {
        g.ctrl.setOption(f, ct);
        h();
      },
      quality(f) {
        l = f;
        for (let ct of [g, d])
          if (ct) {
            ct.ctrl.factory && ct.ctrl.setOption("quality", f);
            let st = ct.rt.texture;
            ((st.generateMipmaps = f !== "tablet"),
              (st.minFilter = f === "tablet" ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter),
              ct.rt.dispose());
          }
        (u.setMode(f), E(), (T = 0));
      },
      sound() {
        (J.active ? J.stop() : J.start(), (T = 0));
      },
      // photo de la scène seule : on redessine l'image finale et on la copie dans la même tâche (le tampon WebGL n'est pas conservé)
      photo() {
        try {
          n.render(C, y);
          const cv = n.domElement,
            o = document.createElement("canvas");
          ((o.width = cv.width), (o.height = cv.height), o.getContext("2d").drawImage(cv, 0, 0));
          return o;
        } catch (e) {
          return null;
        }
      },
      dispose() {
        (cancelAnimationFrame(V),
          media && media.fin(),
          tt(),
          kt.disconnect(),
          J.stop(),
          g.dispose(),
          d?.dispose(),
          n.dispose(),
          n.domElement.remove());
      },
    }
  );
}

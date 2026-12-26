/* Astéria — l'interface : en-tête, cadre et cadrans animés, console, atlas, itinéraire, instruments, carnet.
   Réécrite sans React ni Tailwind : un petit moteur d'interface (h, rendre) compare l'arbre décrit à chaque mise à jour
   avec le précédent et ne touche qu'aux nœuds qui changent, comme le faisait la bibliothèque du module reçu.
   Une seule interface : une seule commande par destination (la boussole = l'atlas, l'astrolabe = l'itinéraire, le
   bouton Instruments = les réglages de la scène, le livre = le carnet : Réglages, Aide, Sources), des classes de sens
   (puce, ligne, réglage, curseur, cadran…) à la place des classes utilitaires.
   État (objet `etat`, en bas) : sortie (état du moteur, au plus 8 fois par seconde), panneau ("atlas", "instruments",
   "carnet"), contemplation, atlas (onglet), carnet (onglet), pleinEcran, sansWebgl, reprise (instant du voyage à
   reprendre), reglages (mémorisés en local), largeur et hauteur de la fenêtre.
   Le cadre : choisirCadre() prend l'image du catalogue CADRES (asteria-images-cadre.js) dont le format est le plus
   proche de l'écran (12 % près), sinon le cadre léger dessiné en CSS : jamais d'étirement notable. */
// ── petit moteur d'interface (écrit pour Voyages, remplace React)
// h(type, props) décrit un nœud ; props.children porte les enfants (comme dans le module reçu) ;
// un type fonction est un composant appelé tout de suite ; Fragment rend ses enfants à plat.
// rendre(arbre, conteneur) compare avec l'arbre précédent et ne modifie que ce qui change
// (enfants appariés par clé, sinon par rang et par type).
const Fragment = (props) => props.children;
const SVG_NS = "http://www.w3.org/2000/svg";
const BALISES_SVG = new Set(["svg", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "g"]);
function h(type, props) {
  props = props || {};
  if (typeof type === "function") return type(props);
  return { type, props, key: props.key };
}
function aplatir(enfants, sortie = []) {
  if (Array.isArray(enfants)) for (const e of enfants) aplatir(e, sortie);
  else if (
    enfants === null ||
    enfants === undefined ||
    enfants === false ||
    enfants === true ||
    enfants === ""
  );
  else if (typeof enfants === "object") sortie.push(enfants);
  else sortie.push({ type: "#texte", texte: String(enfants) });
  return sortie;
}
function nomEvenement(prop, el) {
  const nom = prop.slice(2).toLowerCase();
  if (nom === "change") return el.tagName === "SELECT" ? "change" : "input";
  return nom;
}
function poserPropriete(el, cle, ancien, valeur, svg) {
  if (cle === "children" || cle === "key" || cle === "value") return;
  if (cle.startsWith("on") && cle.length > 2 && cle[2] === cle[2].toUpperCase()) {
    const ev = nomEvenement(cle, el);
    el._ecouteurs = el._ecouteurs || {};
    if (!el._ecouteurs[ev]) el.addEventListener(ev, (e) => el._ecouteurs[ev] && el._ecouteurs[ev](e));
    el._ecouteurs[ev] = valeur;
    return;
  }
  if (cle === "style") {
    const a = ancien || {},
      n = valeur || {};
    // (les variables CSS « --x » passent par setProperty ; un nombre sans unité reste tel quel pour elles)
    for (const k in a)
      if (!(k in n)) k.startsWith("--") ? el.style.removeProperty(k) : (el.style[k] = "");
    for (const k in n)
      if (a[k] !== n[k]) {
        if (k.startsWith("--")) el.style.setProperty(k, n[k]);
        else el.style[k] = typeof n[k] === "number" && k !== "opacity" ? n[k] + "px" : n[k];
      }
    return;
  }
  if (ancien === valeur) return;
  let attr = cle === "className" ? "class" : cle;
  if (svg && attr !== "viewBox" && /[A-Z]/.test(attr))
    attr = attr.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
  if (cle === "disabled" || cle === "checked") {
    el[cle] = !!valeur;
    return;
  }
  if (valeur === undefined || valeur === null || valeur === false) el.removeAttribute(attr);
  else el.setAttribute(attr, valeur === true ? "" : valeur);
}
function creerNoeud(v, svg) {
  if (v.type === "#texte") return (v.el = document.createTextNode(v.texte));
  svg = svg || BALISES_SVG.has(v.type);
  const el = (v.el = svg ? document.createElementNS(SVG_NS, v.type) : document.createElement(v.type));
  for (const k in v.props) poserPropriete(el, k, undefined, v.props[k], svg);
  v.enfants = aplatir(v.props.children);
  for (const e of v.enfants) el.appendChild(creerNoeud(e, svg && v.type !== "foreignObject"));
  poserValeur(el, undefined, v.props);
  return el;
}
function poserValeur(el, ancien, props) {
  if (!("value" in props)) return;
  const val = props.value === undefined || props.value === null ? "" : String(props.value);
  if (el.value !== val) el.value = val;
}
function maj(ancien, v, svg) {
  if (v.type === "#texte") {
    v.el = ancien.el;
    if (ancien.texte !== v.texte) v.el.nodeValue = v.texte;
    return v.el;
  }
  svg = svg || BALISES_SVG.has(v.type);
  const el = (v.el = ancien.el);
  const a = ancien.props,
    n = v.props;
  for (const k in a)
    if (!(k in n) && k !== "children" && k !== "key") poserPropriete(el, k, a[k], undefined, svg);
  for (const k in n) poserPropriete(el, k, a[k], n[k], svg);
  majEnfants(el, ancien.enfants || [], (v.enfants = aplatir(n.children)), svg);
  poserValeur(el, a, n);
  return el;
}
function majEnfants(parent, anciens, nouveaux, svg) {
  const parCle = new Map(),
    libres = [];
  anciens.forEach((a) =>
    a.key !== undefined && a.key !== null ? parCle.set(a.type + "|" + a.key, a) : libres.push(a),
  );
  const pris = new Set();
  const noeuds = nouveaux.map((v, i) => {
    let a = null;
    if (v.key !== undefined && v.key !== null) a = parCle.get(v.type + "|" + v.key) || null;
    else {
      const rang = nouveaux.slice(0, i).filter((x) => x.key === undefined || x.key === null).length;
      const cand = libres[rang];
      if (cand && cand.type === v.type) a = cand;
    }
    if (a && !pris.has(a)) {
      pris.add(a);
      return maj(a, v, svg);
    }
    return creerNoeud(v, svg);
  });
  for (const a of anciens) if (!pris.has(a) && a.el && a.el.parentNode === parent) parent.removeChild(a.el);
  noeuds.forEach((n, i) => {
    if (parent.childNodes[i] !== n) parent.insertBefore(n, parent.childNodes[i] || null);
  });
}
function rendre(arbre, conteneur) {
  const nouveaux = aplatir(arbre);
  majEnfants(conteneur, conteneur._arbre || [], nouveaux, false);
  conteneur._arbre = nouveaux;
}

// Icônes : tracés de Lucide (licence ISC, voir LICENCE-lucide-ISC.txt), dessinés en SVG sans bibliothèque.
const TRACES_ICONES = {
  "audio-lines": [
    ["path", { d: "M2 10v3" }],
    ["path", { d: "M6 6v11" }],
    ["path", { d: "M10 3v18" }],
    ["path", { d: "M14 8v7" }],
    ["path", { d: "M18 5v13" }],
    ["path", { d: "M22 10v3" }],
  ],
  "book-open": [
    ["path", { d: "M12 5v16" }],
    [
      "path",
      {
        d: "M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z",
      },
    ],
  ],
  camera: [
    [
      "path",
      {
        d: "M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z",
      },
    ],
    ["circle", { cx: "12", cy: "13", r: "3" }],
  ],
  "calendar-days": [
    ["path", { d: "M8 2v3" }],
    ["path", { d: "M16 2v3" }],
    ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "2" }],
    ["path", { d: "M3 9h18" }],
    ["path", { d: "M8 13h.01" }],
    ["path", { d: "M12 13h.01" }],
    ["path", { d: "M16 13h.01" }],
    ["path", { d: "M8 17h.01" }],
    ["path", { d: "M12 17h.01" }],
    ["path", { d: "M16 17h.01" }],
  ],
  "chevron-left": [["path", { d: "m15 18-6-6 6-6" }]],
  "chevron-right": [["path", { d: "m9 18 6-6-6-6" }]],
  crosshair: [
    ["circle", { cx: "12", cy: "12", r: "10" }],
    ["line", { x1: "22", x2: "18", y1: "12", y2: "12" }],
    ["line", { x1: "6", x2: "2", y1: "12", y2: "12" }],
    ["line", { x1: "12", x2: "12", y1: "6", y2: "2" }],
    ["line", { x1: "12", x2: "12", y1: "22", y2: "18" }],
  ],
  "eye-off": [
    [
      "path",
      { d: "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" },
    ],
    ["path", { d: "M14.084 14.158a3 3 0 0 1-4.242-4.242" }],
    [
      "path",
      { d: "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" },
    ],
    ["path", { d: "m2 2 20 20" }],
  ],
  eye: [
    [
      "path",
      {
        d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",
      },
    ],
    ["circle", { cx: "12", cy: "12", r: "3" }],
  ],
  maximize: [
    ["path", { d: "M8 3H5a2 2 0 0 0-2 2v3" }],
    ["path", { d: "M21 8V5a2 2 0 0 0-2-2h-3" }],
    ["path", { d: "M3 16v3a2 2 0 0 0 2 2h3" }],
    ["path", { d: "M16 21h3a2 2 0 0 0 2-2v-3" }],
  ],
  minimize: [
    ["path", { d: "M8 3v3a2 2 0 0 1-2 2H3" }],
    ["path", { d: "M21 8h-3a2 2 0 0 1-2-2V3" }],
    ["path", { d: "M3 16h3a2 2 0 0 1 2 2v3" }],
    ["path", { d: "M16 21v-3a2 2 0 0 1 2-2h3" }],
  ],
  navigation: [
    [
      "path",
      {
        d: "M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z",
      },
    ],
  ],
  orbit: [
    ["path", { d: "M20.341 6.484A10 10 0 0 1 10.266 21.85" }],
    ["path", { d: "M3.659 17.516A10 10 0 0 1 13.74 2.152" }],
    ["circle", { cx: "12", cy: "12", r: "3" }],
    ["circle", { cx: "19", cy: "5", r: "2" }],
    ["circle", { cx: "5", cy: "19", r: "2" }],
  ],
  pause: [
    ["rect", { x: "14", y: "3", width: "5", height: "18", rx: "1" }],
    ["rect", { x: "5", y: "3", width: "5", height: "18", rx: "1" }],
  ],
  play: [
    ["path", { d: "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" }],
  ],
  "rotate-ccw": [
    ["path", { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" }],
    ["path", { d: "M3 3v5h5" }],
  ],
  "sliders-horizontal": [
    ["path", { d: "M10 5H3" }],
    ["path", { d: "M12 19H3" }],
    ["path", { d: "M14 3v4" }],
    ["path", { d: "M16 17v4" }],
    ["path", { d: "M21 12h-9" }],
    ["path", { d: "M21 19h-5" }],
    ["path", { d: "M21 5h-7" }],
    ["path", { d: "M8 10v4" }],
    ["path", { d: "M8 12H3" }],
  ],
  "volume-x": [
    [
      "path",
      {
        d: "M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z",
      },
    ],
    ["path", { d: "m16.5 14.5 5-5" }],
    ["path", { d: "m16.5 9.5 5 5" }],
  ],
  x: [
    ["path", { d: "M18 6 6 18" }],
    ["path", { d: "m6 6 12 12" }],
  ],
  zap: [
    [
      "path",
      {
        d: "M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z",
      },
    ],
  ],
};
const ICONES_UI = {};
for (const nom of Object.keys(TRACES_ICONES))
  ICONES_UI[nom] = (props) =>
    h("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      width: 24,
      height: 24,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      className: ["lucide", "lucide-" + nom, ...String(props.className || "").split(" ")]
        .filter(Boolean)
        .join(" "),
      "aria-hidden": "true",
      children: TRACES_ICONES[nom].map(([tag, attrs]) => h(tag, attrs)),
    });

// ── données de l'interface
// Onglet « Sources » du carnet : une liste par catégorie. Les crédits des photographies sont recopiés tels que
// publiés par leurs auteurs (mot pour mot) ; les adresses sont affichées sans le préfixe du protocole.
const SOURCES_PHOTOS = [
  ["Andromède (M31)", "NASA/JPL-Caltech • GALEX", "www.jpl.nasa.gov/images/pia15416-andromeda/"],
  ["Le Tourbillon (M51)", "NASA , ESA , S. Beckwith ( STScI ), and The Hubble Heritage Team ( STScI / AURA )", "esahubble.org/images/heic0506a/"],
  ["Le Sombrero (M104)", "NASA / ESA and The Hubble Heritage Team ( STScI / AURA )", "esahubble.org/images/opo0328a/"],
  ["Le grand amas d’Hercule (M13)", "NASA, ESA, and the Hubble Heritage Team (STScI/AURA)", "esahubble.org/images/opo0840a/"],
  ["Les Piliers de la Création", "NASA , ESA/Hubble and the Hubble Heritage Team", "esahubble.org/images/heic1501a/"],
  ["Le Papillon (NGC 6302)", "NASA, ESA and the Hubble SM4 ERO Team", "esahubble.org/images/heic0910h/"],
  ["La Bulle (NGC 7635)", "NASA, ESA, Hubble Heritage Team", "esahubble.org/images/heic1608a/"],
  ["La Lagune (M8)", "NASA, ESA, STScI", "esahubble.org/images/heic1808a/"],
  ["La Tarentule (30 Doradus)", "NASA, ESA", "esahubble.org/images/heic1105a/"],
  ["Orion au télescope (M42)", "NASA , ESA , M. Robberto ( Space Telescope Science Institute / ESA ) and the Hubble Space Telescope Orion Treasury Project Team", "esahubble.org/images/heic0601a/"],
  ["NGC 3603, la fournaise stellaire", "NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration", "esahubble.org/images/heic0715a/"],
];
const SOURCES_GENERALES = [
  {
    titre: "Photographies",
    note: "Les originaux ont été rééchantillonnés et recomposés dans des volumes artistiques. La profondeur, les mouvements, les palettes et la lumière sont interprétés.",
    lignes: SOURCES_PHOTOS.map(([nom, credit, lien]) => ({ nom, credit, lien })),
    pied: "Images ESA/Hubble : CC BY 4.0 (creativecommons.org/licenses/by/4.0/).",
  },
  {
    titre: "Cartes du Système solaire",
    lignes: [
      {
        nom: "Planètes, Lune et Soleil",
        credit: "Solar System Scope, CC BY 4.0",
        lien: "www.solarsystemscope.com/textures/",
      },
      {
        nom: "Relief et fonds marins de la Terre",
        credit: "Terrain Tiles « Terrarium » (Mapzen, AWS Open Data), d’après SRTM et GMTED2010 (USGS, NASA) et ETOPO1 (NOAA)",
        lien: "registry.opendata.aws/terrain-tiles/",
      },
    ],
    pied: "Cartes réduites ou réencodées en WebP.",
  },
  {
    titre: "Mondes vus de près",
    note: "Reliefs exagérés, détail le plus fin inventé. Ce que les sondes ont mal vu (lunes glacées sans altimétrie, faces cachées de Pluton, Charon, Triton et des lunes d’Uranus, Déimos) est complété par l’atelier.",
    lignes: [
      { nom: "Terre : relief et fonds marins", credit: "ETOPO 2022, NOAA National Centers for Environmental Information", lien: "doi.org/10.25921/fd45-gt74" },
      { nom: "Terre : couleurs, villes la nuit, nuages", credit: "NASA Blue Marble Next Generation, Black Marble, VIIRS. We acknowledge the use of imagery provided by services from NASA’s Global Imagery Browse Services (GIBS), part of NASA’s Earth Science Data and Information System (ESDIS).", lien: "earthdata.nasa.gov/gibs" },
      { nom: "Terre : massifs en détail", credit: "Terrain Tiles (Mapzen, Tilezen) et leurs sources : Copernicus EU-DEM, Kartverket, INEGI, USGS, SRTM…", lien: "github.com/tilezen/joerd/blob/master/docs/attribution.md" },
      { nom: "Terre : rivages, fleuves et noms", credit: "Natural Earth, domaine public", lien: "www.naturalearthdata.com" },
      { nom: "Lune", credit: "NASA, LRO : LOLA et LROC (Arizona State University), NASA GSFC Scientific Visualization Studio", lien: "svs.gsfc.nasa.gov/4720" },
      { nom: "Mars", credit: "Viking et MOLA : NASA, USGS Astrogeology, Goddard" },
      { nom: "Mercure", credit: "MESSENGER : NASA, Johns Hopkins APL, Arizona State University, Carnegie, USGS" },
      { nom: "Vénus", credit: "Magellan : NASA/JPL, PDS Geosciences ; topographie de P. Ford, G. Pettengill et collègues" },
      { nom: "Io, Europe, Ganymède, Callisto", credit: "Voyager et Galileo : Courtesy NASA/JPL-Caltech ; mosaïques USGS Astrogeology (B. Archinal et collègues), auteurs à citer" },
      { nom: "Lunes de Saturne", credit: "Cassini : NASA/JPL-Caltech, Space Science Institute, Lunar and Planetary Institute ; relief d’Encelade : M. Bland et collègues, USGS" },
      { nom: "Lunes d’Uranus et Triton", credit: "Voyager 2 : NASA/JPL-Caltech ; P. Schenk (Triton)" },
      { nom: "Pluton et Charon", credit: "New Horizons : NASA, Johns Hopkins APL, SwRI, LPI" },
      { nom: "Cérès", credit: "Dawn : NASA/JPL-Caltech, UCLA, MPS, DLR, IDA ; mosaïque et relief du DLR diffusés par l’USGS (« citer les auteurs »), conditions propres au DLR à confirmer" },
      { nom: "Phobos", credit: "Mars Express : ESA, DLR, FU Berlin, réseau Europlanet ; mosaïque et relief diffusés par l’USGS comme domaine public, auteurs à citer" },
      { nom: "Jupiter et bandes de Saturne", credit: "télescope Hubble, programme OPAL (NASA, ESA, A. Simon, M. Wong, STScI), CC BY 4.0, cartes modifiées", lien: "doi.org/10.17909/T9G593" },
      { nom: "Anneaux de Saturne", credit: "Cassini, UVIS et ISS (NASA/JPL, SSI, LASP), PDS Ring-Moon Systems Node" },
      { nom: "Positions des sondes, planètes naines et comètes", credit: "NASA/JPL Solar System Dynamics (Horizons, SBDB), données relevées le 26 décembre 2026 ; au-delà de quelques mois, position prolongée et indicative", lien: "ssd.jpl.nasa.gov" },
      { nom: "Voie lactée", credit: "Deep Star Maps 2020, NASA GSFC Scientific Visualization Studio ; Gaia DR2 : ESA/Gaia/DPAC", lien: "svs.gsfc.nasa.gov/4851" },
      { nom: "Étoiles", credit: "Bright Star Catalogue, 5e édition (D. Hoffleit, W. Warren)" },
    ],
    pied: "Hubble OPAL : CC BY 4.0 (creativecommons.org/licenses/by/4.0/).",
  },
  {
    titre: "Hélios, le Soleil vivant",
    lignes: [
      {
        nom: "Surface, couronne, protubérances, coupe, halo : code d’Hélios (nuanceurs, géométries, cartes générées par script), MIT",
        credit: "issu des duels, arena.ai ; repris et adapté par l’atelier (voir LICENCE-helios-MIT.txt)",
      },
      { nom: "Bruit simplex 3D (webgl-noise)", credit: "MIT • Ashima Arts, Stefan Gustavson", lien: "github.com/ashima/webgl-noise" },
      { nom: "ACES (approximation analytique)", credit: "K. Narkowicz, 2015" },
    ],
    pied: "Aucune image de la NASA ni de l’ESA n’est reprise : SDO et DKIST ne sont cités que comme inspiration des couleurs et des formes. Les taches et les protubérances sont d’illustration.",
  },
  {
    titre: "Images générées",
    lignes: [
      {
        nom: "Cadre en laiton et cadrans, textures du ciel, des nébuleuses et de la transition, fond diffus, plasma du disque d’accrétion, disque du Berceau",
        credit: "images d’origine des duels, arena.ai",
      },
      {
        nom: "Cadres, instruments et cartes de Nyx",
        credit: "images générées avec l’outil de génération d’images d’OpenAI (décembre 2026), retouchées par l’atelier",
      },
    ],
  },
  {
    titre: "Bibliothèques",
    lignes: [
      { nom: "three.js 0.187.0", credit: "MIT • rendu WebGL", lien: "github.com/mrdoob/three.js" },
      { nom: "Astronomy Engine 2.1.19", credit: "MIT • positions du Soleil, des planètes et des lunes", lien: "github.com/cosinekitty/astronomy" },
      { nom: "simplex-noise 4.0.3 (extrait)", credit: "MIT • bruit de Simplex déterministe", lien: "github.com/jwagner/simplex-noise.js" },
      { nom: "Lucide 1.91.0 (tracés d’icônes)", credit: "ISC • icônes vectorielles de l’interface", lien: "github.com/lucide-icons/lucide" },
    ],
  },
];
const TEXTE_METHODES =
  "La toile cosmique et Halley sont des compositions procédurales. Les distances, tailles, couleurs et durées sont recomposées pour le voyage ; les relevés et leurs limites sont schématiques. Les systèmes utilisent Astronomy Engine et des orbites simplifiées. Nyx et les sauts hyperspatiaux relèvent de la fiction. Références : Toomre & Toomre (1972), Chandrasekhar (1943), James et al. (2015), Novikov & Thorne (1973), Cardelli, Clayton & Mathis (1989), Wyman, Sloan & Shirley (2013), Planck, Cosmicflows-4, 2MRS, SDSS, BOSS et 2dFGRS. Synthèse sonore Web Audio locale. Hélios : l’orientation du Soleil (angle de l’axe, latitude et longitude de Carrington du centre du disque) vient de la date, d’après Meeus ; la rotation différentielle des régions actives suit la loi de Snodgrass et Ulrich ; le cœur, la zone radiative, la tachocline et la zone convective gardent leurs proportions réelles (0,25 ; 0,71 et 1 rayon solaire), mais les granules, les sauts des photons et les durées sont agrandis et accélérés pour se lire : c’est une simulation perceptuelle, pas un modèle physique. Les taches, les protubérances et les éruptions sont d’illustration.";
const TEXTE_LICENCES = `three
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.


simplex-noise
MIT License

Copyright (c) 2018 Jonas Wagner

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


lucide
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


/**
    @preserve

    Astronomy library for JavaScript (browser and Node.js).
    https://github.com/cosinekitty/astronomy

    MIT License

    Copyright (c) 2019-2023 Don Cross <cosinekitty@gmail.com>

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.


    Hélios (surface, couronne, protubérances, coupe du Soleil)
    MIT License

    Copyright (c) 2026 Hélios, atelier Voyages

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.


    webgl-noise (bruit simplex 3D des nuanceurs d'Hélios)
    MIT License

    Copyright (C) 2011 Ashima Arts. All rights reserved. Authors: Ian McEwan, Ashima Arts. Simplex implementation
    by Stefan Gustavson.

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
`;
const CREDITS_PHOTOS = {
  m31: "GALEX · NASA / JPL-Caltech",
  m51: "Hubble · NASA / ESA · S. Beckwith et Hubble Heritage",
  m104: "Hubble · NASA / ESA · Hubble Heritage",
  m13: "Hubble · NASA / ESA · Hubble Heritage",
  pillars: "Hubble · NASA / ESA · Hubble Heritage",
  lagoon: "Hubble · NASA / ESA / STScI",
  butterfly: "Hubble · NASA / ESA · SM4 ERO",
  bubble: "Hubble · NASA / ESA · Hubble Heritage",
  cluster: "Hubble · NASA / ESA · Hubble Heritage",
  tarantula: "Hubble · NASA / ESA",
  orion2: "Hubble · NASA / ESA · M. Robberto et Orion Treasury",
};
const NOTES_PHOTOS = {
  pillars:
    "Les crêtes lumineuses bordent des colonnes de matière plus froide. Cherche les petites excroissances qui résistent encore à l’érosion par le rayonnement des jeunes étoiles.",
  lagoon:
    "Le rayonnement des étoiles creuse des cavités dans la poussière. Observe les parois sombres qui découpent les zones ionisées.",
  butterfly:
    "Une étoile en fin de vie a expulsé deux lobes de gaz de part et d’autre d’une bande sombre de poussière.",
  bubble:
    "Le vent d’une étoile massive comprime le gaz qui l’entoure. La bulle se développe plus facilement du côté où la matière est moins dense.",
  orion2:
    "Autour des étoiles du Trapèze, la lumière sculptée par les poussières révèle le relief de la nébuleuse. Glisse pour séparer les parois de gaz et de poussière.",
  cluster: "Les jeunes étoiles massives du cœur de NGC 3603 ont dégagé une cavité dans leur nuage natal.",
  tarantula:
    "Dans le Grand Nuage de Magellan, les filaments de la Tarentule s’étendent autour de plusieurs générations d’étoiles.",
  m31: "Deux petits compagnons entourent la grande spirale. Fais pivoter le disque pour les détacher de ses bras.",
  m51: "Suis le bras qui se déploie vers la petite galaxie. Leur rencontre déforme la spirale.",
  m104: "Incline la galaxie jusqu’à voir le disque presque de profil, devant le renflement central.",
  m13: "Des étoiles anciennes gravitent ensemble dans cet amas presque sphérique. Approche-toi pour séparer les étoiles du cœur.",
  halley: "La queue bleue suit le vent solaire. Les grains de poussière dessinent une traînée plus courbe.",
  eclipse: "La Lune passe devant le Soleil. Au moment où elle masque le disque, la couronne devient visible.",
  aurora:
    "Les particules chargées guidées vers les pôles excitent les gaz de la haute atmosphère. Glisse pour passer du côté nuit.",
  stars:
    "Change de famille pour comparer les couleurs. Les étoiles ont été ramenées à la même taille apparente.",
};
const VIGNETTES = {
  universe: VIGNETTE_UNIVERSE,
  collision: VIGNETTE_COLLISION,
  m31: VIGNETTE_M31,
  m51: VIGNETTE_M51,
  m104: VIGNETTE_M104,
  m13: VIGNETTE_M13,
  cluster: VIGNETTE_CLUSTER,
  galaxies: VIGNETTE_GALAXIES,
  nebula: VIGNETTE_NEBULA,
  orion2: VIGNETTE_ORION2,
  pillars: VIGNETTE_PILLARS,
  lagoon: VIGNETTE_LAGOON,
  butterfly: VIGNETTE_BUTTERFLY,
  bubble: VIGNETTE_BUBBLE,
  tarantula: VIGNETTE_TARANTULA,
  pleiades: VIGNETTE_PLEIADES,
  barnard68: VIGNETTE_BARNARD68,
  helix: VIGNETTE_HELIX,
  crab: VIGNETTE_CRAB,
  blackhole: VIGNETTE_BLACKHOLE,
  pulsar: VIGNETTE_PULSAR,
  stars: VIGNETTE_STARS,
  lightspeed: VIGNETTE_LIGHTSPEED,
  protoplanet: VIGNETTE_PROTOPLANET,
  fiction: VIGNETTE_FICTION,
  halley: VIGNETTE_HALLEY,
  solar: VIGNETTE_SOLAR,
  fabrique: typeof VIGNETTE_FABRIQUE === "undefined" ? VIGNETTE_FICTION : VIGNETTE_FABRIQUE,
  eclipse: VIGNETTE_ECLIPSE,
  aurora: VIGNETTE_AURORA,
};
const deuxChiffres = (c) => String(Math.floor(c)).padStart(2, "0");
const minutesSecondes = (c) => deuxChiffres(c / 60) + ":" + deuxChiffres(c % 60);
const destination = (c) => DESTINATIONS.find((t) => t.id === c);

// ── réglages mémorisés (le stockage peut manquer ou refuser : tout passe par try)
const CLE_REGLAGES = "asteria.reglages";
function lireReglages() {
  try {
    const r = JSON.parse(localStorage.getItem(CLE_REGLAGES));
    return r && typeof r === "object" ? r : {};
  } catch {
    return {};
  }
}
function ecrireReglages(r) {
  try {
    localStorage.setItem(CLE_REGLAGES, JSON.stringify(r));
  } catch {}
}

// ── petits composants de l'interface (classes de sens : panneau, ligne, puce, curseur, note)
// Puce : bouton de réglage ; actif = choix en cours ; ton = teinte d'accent (ciel, ambre, rose, violet) ; icone = bouton carré.
function Puce({ actif = false, ton = "ciel", icone = false, onClick, children, label, titre, large = false, ...reste }) {
  return h("button", {
    className: "puce" + (actif ? " actif" : "") + (icone ? " icone" : "") + (large ? " large" : ""),
    "data-ton": ton,
    onClick,
    "aria-label": label,
    "aria-pressed": actif ? "true" : undefined,
    title: titre || label,
    children,
    ...reste,
  });
}
const Panneau = (enfants, modele = "") => h("div", { className: "reglage " + modele, children: enfants });
const Ligne = (enfants, modele = "") => h("div", { className: "ligne " + modele, children: enfants });
const Mot = (texte, ton = "") => h("span", { className: "mot " + ton, children: texte });
function Curseur({ label, min = 0, max = 1, pas = 0.002, valeur, onChange, desactive = false }) {
  return h("input", {
    type: "range",
    className: "curseur",
    "aria-label": label,
    min,
    max,
    step: pas,
    value: valeur,
    disabled: desactive,
    onChange: (e) => onChange(parseFloat(e.target.value)),
  });
}

// Hélios : les réglages de la plongée dans le Soleil (modes de lumière, coupe, approche, éruption, guide des couches)
const PanneauSoleil = ({ s, A }) => {
  const champ = (cle, libelle, valeur, min = 0, max = 1, pas = 0.002) =>
    h("label", { className: "champ", key: cle, children: [h("span", { children: libelle }), h(Curseur, { label: libelle, min, max, pas, valeur, onChange: (v) => A(cle, v) })] });
  const mode = s.modes.find((m) => m.id === s.mode) || s.modes[0];
  const couche = s.couches.find((l) => l.id === s.couche);
  const date = new Date(s.dateISO).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return Panneau([
    Ligne(
      s.modes.map((m) => h(Puce, { actif: s.mode === m.id, ton: "ambre", onClick: () => A("mode", m.id), children: m.court, titre: m.label, key: m.id })),
      "groupe",
    ),
    h("p", { className: "note", children: [h("b", { children: mode.label }), " · ", mode.longueur, " · ", mode.temperature, h("br", {}), mode.description] }),
    Ligne([
      h(Puce, { actif: s.coupe > 0.5, ton: "ambre", onClick: () => A("coupe", true), children: [h(ICONES_UI["sliders-horizontal"], {}), s.coupe > 0.5 ? "Refermer" : "Ouvrir le Soleil"] }),
      h(Puce, { actif: s.eruption > 0.25, onClick: () => A("eruption", true), children: [h(ICONES_UI["zap"], {}), "Éruption"] }),
      h(Puce, { actif: s.reperage, onClick: () => A("reticle", !s.reperage), children: [h(ICONES_UI["crosshair"], {}), "Échelle"] }),
      h(Puce, { icone: true, label: "Recentrer", onClick: () => A("reset", true), children: h(ICONES_UI["rotate-ccw"], {}) }),
    ]),
    champ("cut", "Coupe", s.coupe),
    champ("zoom", "Approche", s.approche),
    champ("activity", "Activité", s.activite, 0.55, 1.45, 0.01),
    champ("speed", "Temps", s.vitesse, 0.2, 2.4, 0.01),
    h("p", { className: "note origine", children: ["Vu de la Terre le ", date, " : axe incliné de ", Math.round(s.p), "°, latitude du centre du disque ", s.b0.toFixed(1).replace(".", ","), "°. Les taches sont d’illustration."] }),
    Ligne([
      h(Puce, { actif: s.guide, onClick: () => A("guide", !s.guide), children: [h(ICONES_UI["book-open"], {}), "Guide des couches"] }),
      h(Puce, { actif: s.flux, onClick: () => A("flows", !s.flux), children: "Flux internes" }),
    ]),
    s.guide &&
      h(Fragment, {
        children: [
          Ligne(s.couches.map((l) => h(Puce, { actif: s.couche === l.id, onClick: () => A("layer", l.id), children: l.index + " · " + l.court, key: l.id })), "groupe"),
          s.couche === "overview"
            ? h("p", { className: "note", children: "Touche une couche pour l’isoler dans la coupe. Les numéros se lisent sur le Soleil ouvert." })
            : couche
            ? h("div", { className: "fiche-couche", style: { "--teinte": couche.couleur }, children: [
                h("b", { children: couche.titre }),
                h("small", { className: "chiffres", children: [couche.rayon, " · ", couche.profondeur, " · ", couche.temperature, " · ", couche.mecanisme] }),
                h("p", { children: couche.resume }),
                h("p", { className: "regarde", children: couche.regarde }),
              ] })
            : SOLEIL_DONNEES.READING_CONVENTIONS.map((c) => h("div", { className: "fiche-couche", key: c.title, children: [h("b", { children: c.title }), h("p", { children: c.text })] })),
          h(Puce, { actif: !couche, onClick: () => A("layer", "conventions"), children: "Conventions de lecture" }),
        ],
      }),
  ], "soleil");
};
// Les réglages propres à chaque destination (légèrement regroupés : une ligne = un geste)
const PanneauScene = ({ activeScene: c, telemetry: t, onCommand: A }) => {
  const nebuleuses = ["pleiades", "barnard68", "helix", "crab"].includes(c);
  const choix = (liste, courant, cle, ton) =>
    liste.map((l) =>
      h(Puce, { actif: courant === l.id, ton, onClick: () => A(cle, l.id), children: l.label, key: l.id }),
    );
  const recentrer = (cle = "reset") =>
    h(Puce, {
      icone: true,
      label: "Recentrer la dérive",
      onClick: () => A(cle, true),
      children: h(ICONES_UI["rotate-ccw"], {}),
    });
  return h("div", {
    className: "reglages-scene",
    children: [
      c === "universe" &&
        t.universe &&
        Panneau([
          Ligne([
            Mot("2 Mpc"),
            h(Curseur, {
              label: "Échelle de l’Univers observable",
              valeur: t.universe.scaleLog,
              onChange: (v) => A("scaleLog", v),
            }),
            Mot("Toile", "ciel"),
          ]),
          Ligne(
            [
              Ligne(
                [
                  { label: "Voie lactée", val: 0.03 },
                  { label: "Vierge", val: 0.25 },
                  { label: "Laniakea", val: 0.44 },
                  { label: "Filaments et vides", val: 0.64 },
                  { label: "Fond diffus", val: 0.88 },
                  { label: "Toile cosmique", val: 1 },
                ].map((l) => h(Puce, { onClick: () => A("scaleLog", l.val), children: l.label, key: l.label })),
                "groupe",
              ),
              h(Puce, {
                actif: !!t.universe.showSurveys,
                onClick: () => A("showSurveys", !t.universe?.showSurveys),
                children: [
                  t.universe.showSurveys ? h(ICONES_UI["eye"], {}) : h(ICONES_UI["eye-off"], {}),
                  "Relevés et zone d’évitement",
                ],
              }),
              h(Puce, {
                actif: !!t.universe.hubble,
                onClick: () => A("hubble", !t.universe?.hubble),
                children: [t.universe.hubble ? h(ICONES_UI["eye"], {}) : h(ICONES_UI["eye-off"], {}), "Loi de Hubble"],
              }),
            ],
            "entre",
          ),
        ]),
      c === "galaxies" &&
        t.galaxies &&
        Panneau([
          Ligne(
            [
              Ligne(
                choix(
                  [
                    { id: "spiral", label: "Spirale" },
                    { id: "barred", label: "Spirale barrée" },
                    { id: "elliptical", label: "Elliptique" },
                    { id: "irregular", label: "Irrégulière" },
                  ],
                  t.galaxies.morphology,
                  "morphology",
                  "violet",
                ),
                "groupe",
              ),
              Ligne(
                choix(
                  [
                    { id: "face", label: "Vue de face" },
                    { id: "edge", label: "Vue de profil" },
                  ],
                  t.galaxies.viewPreset,
                  "viewPreset",
                  "ambre",
                ),
                "groupe",
              ),
            ],
            "entre",
          ),
          Ligne([
            Mot("Épaisseur"),
            h(Curseur, {
              label: "Épaisseur du disque",
              min: 0.4,
              max: 2.5,
              pas: 0.05,
              valeur: t.galaxies.thick,
              onChange: (v) => A("thick", v),
            }),
          ]),
          Ligne([
            Mot("Vitesse"),
            h(Curseur, {
              label: "Vitesse de rotation",
              min: 0,
              max: 3,
              pas: 0.05,
              valeur: t.galaxies.speed,
              onChange: (v) => A("speed", v),
            }),
          ]),
        ]),
      c === "collision" &&
        t.collision &&
        Panneau([
          Ligne([
            h(Puce, {
              icone: true,
              ton: "rose",
              actif: true,
              disabled: !t.collision.ready,
              label: t.collision.playing ? "Pause" : "Lecture",
              onClick: () => A("playing", !t.collision?.playing),
              children: t.collision.playing ? h(ICONES_UI["pause"], {}) : h(ICONES_UI["play"], {}),
            }),
            h(Curseur, {
              label: "Frise chronologique de la collision",
              desactive: !t.collision.ready,
              valeur: t.collision.progress,
              onChange: (v) => {
                A("playing", false);
                A("progress", v);
              },
            }),
            h(Puce, {
              icone: true,
              label: "Rejouer depuis l’approche",
              onClick: () => {
                A("progress", 0.02);
                A("playing", true);
              },
              children: h(ICONES_UI["rotate-ccw"], {}),
            }),
          ]),
          Ligne(
            [
              h("span", { className: "note", children: "Glisse la frise pour ralentir ou remonter" }),
              Ligne(
                [0.25, 0.5, 1, 2].map((l) =>
                  h(Puce, {
                    actif: Math.abs((t.collision?.speed ?? 1) - l) < 0.01,
                    ton: "rose",
                    onClick: () => A("speed", l),
                    children: [l, "×"],
                    key: l,
                  }),
                ),
                "groupe",
              ),
            ],
            "entre",
          ),
        ]),
      c === "nebula" &&
        t.nebula &&
        Panneau(
          Ligne([
            Mot("Panorama"),
            h(Curseur, {
              label: "Profondeur dans la nébuleuse",
              pas: 0.005,
              valeur: t.nebula.depthZoom,
              onChange: (v) => A("depthZoom", v),
            }),
            Mot("Cœur des piliers", "turquoise"),
            recentrer(),
          ]),
        ),
      c === "blackhole" &&
        t.blackhole &&
        Panneau(
          Ligne(
            [
              h("span", { className: "note", children: "Glisse autour du trou noir pour observer la lentille" }),
              Ligne(
                choix(
                  [
                    { id: "profile", label: "Profil rasant" },
                    { id: "oblique", label: "Oblique" },
                    { id: "polar", label: "Vue polaire" },
                  ],
                  t.blackhole.viewMode,
                  "viewMode",
                  "ambre",
                ),
                "groupe",
              ),
            ],
            "entre",
          ),
        ),
      c === "lightspeed" &&
        t.lightspeed &&
        Panneau(
          Ligne(
            [
              h("button", {
                className: "puce large accelerer" + (t.lightspeed.isAccelerating ? " actif" : ""),
                "data-ton": "ciel",
                onPointerDown: (l) => {
                  l.stopPropagation();
                  A("holdAccelerate", true);
                },
                onPointerUp: (l) => {
                  l.stopPropagation();
                  A("holdAccelerate", false);
                },
                onPointerLeave: () => A("holdAccelerate", false),
                onPointerCancel: () => A("holdAccelerate", false),
                children: [
                  h(ICONES_UI["zap"], {}),
                  t.lightspeed.sfPhase > 0.01 ? "Pliure hyperspatiale en cours…" : "Maintiens pour accélérer",
                ],
              }),
              h(Puce, { ton: "violet", onClick: () => A("triggerJump", true), children: "Saut SF" }),
            ],
            "entre",
          ),
        ),
      c === "protoplanet" &&
        t.protoplanet &&
        Panneau(
          Ligne([
            Mot("Disque"),
            h(Curseur, {
              label: "Plongée vers la jeune étoile",
              pas: 0.005,
              valeur: t.protoplanet.dive,
              onChange: (v) => A("dive", v),
            }),
            Mot("Étoile", "ambre"),
          ]),
        ),
      c === "pulsar" &&
        t.pulsar &&
        Panneau(
          Ligne([
            Mot("Vestige"),
            h(Curseur, {
              label: "Approche du pulsar",
              pas: 0.005,
              valeur: t.pulsar.approach,
              onChange: (v) => A("approach", v),
            }),
            Mot("Phare", "turquoise"),
          ]),
        ),
      nebuleuses &&
        t.nebulaGallery &&
        Panneau([
          Ligne([
            Mot("Panorama"),
            h(Curseur, {
              label: "Profondeur dans la nébuleuse",
              pas: 0.005,
              valeur: t.nebulaGallery.depthZoom,
              onChange: (v) => A("depthZoom", v),
            }),
            Mot("Au cœur", "ciel"),
            recentrer(),
          ]),
          Ligne(
            [h("span", { children: t.nebulaGallery.layerFocus }), h("span", { className: "chiffres", children: t.nebulaGallery.catalog })],
            "entre petit",
          ),
        ]),
      c === "fabrique" && typeof PanneauFabrique === "function" && h(PanneauFabrique, { s: t, A }),
      // le Soleil choisi : ses propres réglages (lumières, coupe, éruptions)
      t.soleil && h(PanneauSoleil, { s: t.soleil, A: (cle, v) => A("soleil:" + cle, v) }),
      t.solar &&
        Panneau([
          Ligne([
            h("label", {
              className: "champ-date",
              children: [
                h(ICONES_UI["calendar-days"], {}),
                h("input", {
                  type: "date",
                  "aria-label": "Date de simulation",
                  value: t.solar.dateISO.slice(0, 10),
                  onChange: (l) => {
                    const u = l.target.value;
                    u && A("date", `${u}T00:00:00Z`);
                  },
                }),
              ],
            }),
            h(Puce, {
              icone: true,
              ton: "ambre",
              actif: true,
              label: t.solar.playing ? "Arrêter le temps" : "Lancer le temps",
              onClick: () => A("playing", !t.solar?.playing),
              children: t.solar.playing ? h(ICONES_UI["pause"], {}) : h(ICONES_UI["play"], {}),
            }),
            h(Puce, {
              icone: true,
              label: "Revenir à l’instant initial",
              onClick: () => A("resetTime", true),
              children: h(ICONES_UI["rotate-ccw"], {}),
            }),
            Ligne(
              [1, 10, 100, 365].map((l) =>
                h(Puce, {
                  actif: Math.abs((t.solar?.speedDaysPerSecond ?? 0) - l) < 0.01,
                  ton: "ambre",
                  onClick: () => A("speed", l),
                  children: [l, " j/s"],
                  key: l,
                }),
              ),
              "groupe pousse",
            ),
          ]),
          Ligne([
            h("select", {
              className: "liste",
              "aria-label": "Choisir un astre à visiter",
              value: t.solar.view === "system" ? "" : t.solar.selectedBodyId,
              onChange: (l) => A("selectBody", l.target.value),
              children: [
                h("option", { value: "", disabled: true, children: "Visiter un astre…" }),
                t.solar.bodyOptions.map((l) =>
                  h("option", { value: l.id, children: l.parent ? `↳ ${l.name}` : l.name, key: l.id }),
                ),
              ],
            }),
            t.solar.moonOptions.length > 0 &&
              Ligne(
                t.solar.moonOptions.map((l) =>
                  h(Puce, {
                    actif: t.solar?.selectedBodyId === l.id,
                    onClick: () => A("focusMoon", l.id),
                    children: l.name,
                    key: l.id,
                  }),
                ),
                "groupe",
              ),
            h(Puce, {
              onClick: () => A("systemView", true),
              children: [h(ICONES_UI["orbit"], {}), "Vue système"],
            }),
            t.solar.missions !== undefined &&
              h(Puce, {
                actif: t.solar.missions,
                onClick: () => A("missions", !t.solar?.missions),
                children: [t.solar.missions ? h(ICONES_UI["eye"], {}) : h(ICONES_UI["eye-off"], {}), "Missions"],
              }),
            h(Puce, {
              actif: t.solar.noms,
              onClick: () => A("noms", !t.solar?.noms),
              children: [t.solar.noms ? h(ICONES_UI["eye"], {}) : h(ICONES_UI["eye-off"], {}), "Noms"],
            }),
            h(Puce, {
              titre: "Changer le mode d’échelle",
              onClick: () => A("scaleMode", t.solar?.scaleMode === "compressed" ? "linear" : "compressed"),
              children: [
                h(ICONES_UI["crosshair"], {}),
                t.solar.scaleMode === "compressed" ? "Échelle pédagogique" : "Distances en UA",
              ],
            }),
          ]),
        ]),
    ],
  });
};
// Courbe de rotation d'une spirale (km/s selon le rayon en kpc) : la vitesse observée (plate) et ce que donnerait
// la seule matière visible (chute képlérienne). Deux tracés, légende en texte.
function CourbeRotation({ courbe }) {
  const L = 240,
    H = 84,
    rMax = courbe[courbe.length - 1].rKpc,
    vMax = 240;
  const pts = (cle) =>
    courbe.map((p) => `${((p.rKpc / rMax) * (L - 4) + 2).toFixed(1)},${(H - 2 - (p[cle] / vMax) * (H - 4)).toFixed(1)}`).join(" ");
  return h("div", {
    className: "courbe",
    children: [
      h("svg", {
        viewBox: `0 0 ${L} ${H}`,
        role: "img",
        "aria-label": "Courbe de rotation : vitesse observée et vitesse attendue de la seule matière visible, selon le rayon",
        children: [
          h("line", { x1: 2, y1: H - 2, x2: L - 2, y2: H - 2, className: "axe" }),
          h("polyline", { points: pts("keplerienne"), className: "trace kepler" }),
          h("polyline", { points: pts("plate"), className: "trace plate" }),
        ],
      }),
      h("small", { children: [h("b", { className: "plate", children: "Observée" }), " · ", h("b", { className: "kepler", children: "Matière visible seule" }), " · 2 à 20 kpc, jusqu’à 240 km/s"] }),
    ],
  });
}
function BoutonIcone({ label: c, click: t, children: A, active: n = false }) {
  return h("button", {
    className: "icone " + (n ? "on" : ""),
    "aria-label": c,
    title: c,
    onClick: t,
    children: A,
  });
}
function PanneauInstruments({ s: c, api: t }) {
  const A = c.telemetry,
    n = A.alt,
    p = A.solar && { name: A.solar.selectedBodyName, radiusKm: A.solar.bodyRadiusKm, description: A.solar.description, engin: A.solar.selectedBodyKind === "probe" },
    champ = (cle, libelle, valeur, min = 0, max = 1, pas = 0.002) =>
      h("label", {
        className: "champ",
        children: [
          h("span", { children: libelle }),
          h(Curseur, { label: libelle, min, max, pas, valeur, onChange: (v) => t.cmd(cle, v) }),
        ],
        key: cle,
      });
  const note = (enfants, classe = "note") => h("p", { className: classe, children: enfants });
  return h(Fragment, {
    children: [
      note(NOTES_PHOTOS[c.id] || destination(c.id).subtitle),
      CREDITS_PHOTOS[c.id] && note([CREDITS_PHOTOS[c.id], " · Relief interprété"], "note origine"),
      c.id === "stars" && note(FAMILLES_STELLAIRES[A.atlas.profile].description),
      p &&
        note([
          h("b", { children: p.name }),
          p.engin ? "" : " · " + p.radiusKm.toLocaleString("fr-FR") + " km de rayon",
          h("br", {}),
          p.description,
        ]),
      A.nebulaGallery && note([A.nebulaGallery.distanceLabel, " · ", A.nebulaGallery.layerFocus]),
      A.universe &&
        note([
          A.universe.scaleLabel,
          A.universe.redshiftLabel ? " · " + A.universe.redshiftLabel : "",
          " · ",
          A.universe.regimeName,
          h("br", {}),
          A.universe.activeSurveys.join(" · "),
        ]),
      A.collision && note([A.collision.phaseLabel, A.collision.ready ? [" · ", A.collision.timeMyr, " Ma"] : ""]),
      A.galaxies && note([A.galaxies.hubbleClass, " · ", A.galaxies.dynamicsNote]),
      A.galaxies && A.galaxies.rotationNote && note(A.galaxies.rotationNote),
      A.galaxies && A.galaxies.rotationCurve && h(CourbeRotation, { courbe: A.galaxies.rotationCurve }),
      A.lightspeed && note(["Vitesse relative · ", A.lightspeed.beta.toFixed(5), " c"]),
      A.blackhole && note(["Inclinaison · ", Math.round(A.blackhole.inclinationDeg), "°"]),
      A.atlas &&
        champ(
          "zoom",
          "Distance",
          A.atlas.zoom,
          CREDITS_PHOTOS[c.id] ? 0.25 : 0.22,
          CREDITS_PHOTOS[c.id] ? 1.72 : 2.6,
        ),
      c.id === "stars" &&
        h("select", {
          className: "liste",
          "aria-label": "Famille stellaire",
          value: A.atlas.profile,
          onChange: (u) => t.cmd("profile", +u.target.value),
          children: FAMILLES_STELLAIRES.map((u, o) =>
            h("option", { value: o, children: [u.name, " · ", u.temperatureK, " K"], key: o }),
          ),
        }),
      A.aurora && champ("intensity", "Intensité", A.aurora.intensity, 0, 1.2),
      A.eclipse &&
        h(Fragment, {
          children: [
            champ("progress", A.eclipse.phase, A.eclipse.progress),
            A.eclipse.prochaineTotale && note(A.eclipse.prochaineTotale),
            Ligne([
              h(Puce, {
                onClick: () => t.cmd("autoPlay", !A.eclipse.autoPlay),
                children: A.eclipse.autoPlay ? "Immobiliser la Lune" : "Reprendre la course",
              }),
              h(Puce, { onClick: () => t.cmd("progress", 0.5), children: "Totalité" }),
            ]),
          ],
        }),
      h(PanneauScene, { activeScene: c.id, telemetry: A, onCommand: t.cmd }),
      n &&
        h(Fragment, {
          children: [
            note(n.status.map((u) => u.label + " " + u.value).join(" · ")),
            n.options.map((u) =>
              u.type === "range"
                ? champ(u.key, u.label, u.value, u.min, u.max, u.step)
                : u.type === "toggle"
                  ? h(Puce, {
                      actif: !!u.value,
                      onClick: () => t.cmd(u.key, !u.value),
                      children: u.label,
                      key: u.key,
                    })
                  : h("label", {
                      className: "champ",
                      children: [
                        h("span", { children: u.label }),
                        h("select", {
                          className: "liste",
                          value: u.value,
                          onChange: (o) => t.cmd(u.key, o.target.value),
                          children: u.choices.map((o) =>
                            h("option", { value: o.value, children: o.label, key: o.value }),
                          ),
                        }),
                      ],
                      key: u.key,
                    }),
            ),
            Ligne(
              n.actions.map((u) => h(Puce, { onClick: () => t.cmd("!", u.id), children: u.label, key: u.id })),
              "groupe",
            ),
          ],
        }),
      h("small", {
        className: "geste",
        children:
          c.id === "eclipse" ? "Glisse horizontalement pour déplacer la Lune" : destination(c.id).gestureHint,
      }),
      CREDITS_PHOTOS[c.id] && h(Puce, { onClick: () => t.cmd("reset", true), children: "Recentrer" }),
    ],
  });
}
function LogoAsteria() {
  return h("svg", {
    viewBox: "0 0 64 64",
    width: "52",
    height: "52",
    fill: "none",
    stroke: "currentColor",
    "aria-hidden": "true",
    children: [
      h("circle", { cx: "32", cy: "32", r: "20", strokeDasharray: "84 6 30 6" }),
      h("ellipse", { cx: "32", cy: "32", rx: "31", ry: "9", transform: "rotate(-36 32 32)" }),
      h("path", {
        fill: "currentColor",
        stroke: "none",
        d: "M32 6L35 28 49 32 35 35 32 55 29 35 16 32 29 29Z",
      }),
      h("circle", { cx: "50", cy: "12", r: "2", fill: "currentColor" }),
    ],
  });
}

// ── le cadre : l'image dont le format est le plus proche de l'écran (à 12 % près), sinon le cadre léger dessiné en CSS.
// Jamais d'étirement notable : un cadre qui ne convient pas est remplacé, pas déformé.
function choisirCadre(l, hh) {
  const r = l / Math.max(1, hh);
  let meilleur = null,
    ecart = 9;
  for (const c of CADRES) {
    const e = Math.abs(Math.log(r / c.ratio));
    if (e < ecart) {
      ecart = e;
      meilleur = c;
    }
  }
  return ecart < Math.log(1.12) ? meilleur : null;
}
// repères du cadre (pixels) : bande basse, bord de la scène, haut et côtés de l'en-tête
function reperesCadre(cadre, l, hh) {
  if (cadre) {
    const paysage = l > hh;
    return {
      bas: Math.round(cadre.bas * hh),
      scene: Math.round((cadre.sceneBas ?? (paysage ? 0.08 : cadre.bas)) * hh),
      haut: Math.round((cadre.haut ?? (paysage ? 0.06 : 0.04)) * hh),
      cote: Math.round((cadre.cote ?? (paysage ? 0.1 : 0.06)) * l),
    };
  }
  return { bas: 78, scene: 78, haut: 28, cote: 22 };
}

// Photo de la scène seule (sans l'interface), enregistrée par le socle (SOCLE.exporter)
function photographier(moteur, id) {
  const c = moteur && moteur.photo && moteur.photo();
  if (!c) return;
  const d = new Date(),
    z = (n) => String(n).padStart(2, "0"),
    nom = `voyages-asteria-${id}-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}h${z(d.getMinutes())}.png`;
  c.toBlob((b) => {
    if (b && window.SOCLE && SOCLE.exporter) SOCLE.exporter(b, nom, "image/png");
  }, "image/png");
}

// ── la console
function Console() {
  const sortie = etat.sortie,
    panneau = etat.panneau,
    contemplation = etat.contemplation,
    atlas = etat.atlas,
    pleinEcran = etat.pleinEcran,
    reprise = etat.reprise,
    moteur = etat.moteur,
    reglages = etat.reglages,
    id = sortie?.id || "solar",
    dest = destination(id),
    rang = DESTINATIONS.indexOf(dest) >= 0 ? DESTINATIONS.indexOf(dest) : DESTINATIONS.findIndex((x) => x.id === dest.parent),
    voyage = sortie?.travel,
    tele = sortie?.telemetry,
    escale = escaleA(sortie?.time || 0),
    L = etat.largeur,
    HH = etat.hauteur,
    cadre = choisirCadre(L, HH),
    rep = reperesCadre(cadre, L, HH);
  const ouvrir = (nom) => {
    if (nom === "atlas") changer("atlas")(voyage ? 5 : dest.group);
    changer("panneau")(panneau === nom ? "" : nom);
  };
  const fermer = () => changer("panneau")("");
  const borneEscale = (v) => Math.max(0, Math.min(ITINERAIRE.length - 1, v));
  function pas(d) {
    fermer();
    voyage
      ? (moteur.seek(DEBUTS_ESCALES[borneEscale(escale + d)]), sortie.playing || moteur.play())
      : moteur.go(DESTINATIONS[(rang + d + DESTINATIONS.length) % DESTINATIONS.length].id);
  }
  function aller(cible) {
    fermer();
    atlas === 5
      ? (sortie.playing || moteur.play(), moteur.seek(DEBUTS_ESCALES[ITINERAIRE.indexOf(cible)]))
      : (voyage && changer("reprise")(sortie.time), moteur.go(cible));
  }
  function contempler() {
    changer("contemplation")(!contemplation);
    fermer();
  }
  function regler(cle, valeur) {
    etat.reglages = { ...etat.reglages, [cle]: valeur };
    ecrireReglages(etat.reglages);
    if (cle === "mode") moteur.quality(valeur);
    if (cle === "eclats") moteur.eclats(valeur);
    if (cle === "reduit") moteur.mouvementReduit(valeur);
    if (cle === "luminosite") moteur.exposer(valeur);
    redessiner();
  }
  // raccourcis clavier (Échap, Z, flèches, Espace), actifs une fois le moteur créé
  etat.clavier = null;
  if (moteur) {
    etat.clavier = (Z) => {
      ["INPUT", "SELECT"].includes(Z.target.tagName) ||
        (Z.key === "Escape" && (fermer(), changer("contemplation")(false)),
        Z.key.toLowerCase() === "z" && contempler(),
        Z.key === "ArrowRight" && pas(1),
        Z.key === "ArrowLeft" && pas(-1),
        Z.code === "Space" && Z.target.tagName !== "BUTTON" && (Z.preventDefault(), moteur.play()));
    };
  }
  // les étiquettes cliquables de la scène (sans se chevaucher)
  const candidates = tele?.solar ? tele.solar.labels.filter((l) => tele.solar.view === "system" || !l.selected) : tele?.universe?.showSurveys ? tele.universe.labels : [],
    pins = [];
  for (const R of candidates || [])
    R.y > 0.16 &&
      R.y < 0.79 &&
      R.x > 0.06 &&
      R.x < 0.94 &&
      !pins.some((Z) => !tele.solar && Math.abs(R.x - Z.x) * L < 130 && Math.abs(R.y - Z.y) * HH < 48) &&
      pins.push(R);

  const suivante = DESTINATIONS[(rang + 1) % DESTINATIONS.length];
  const cap = sortie?.cap ?? 0,
    avance = sortie?.avance ?? -1;
  const titre =
    tele?.solar?.view === "body"
      ? tele.solar.selectedBodyName
      : id === "stars"
        ? FAMILLES_STELLAIRES[tele.atlas.profile].name
        : dest.title;
  const sousTitre =
    tele?.solar?.view === "body"
      ? tele.solar.selectedBodyKind === "probe"
        ? tele.solar.description
        : tele.solar.bodyRadiusKm.toLocaleString("fr-FR") + " km de rayon  ·  " + (tele.solar.parentName || tele.solar.systemName)
      : dest.subtitle;
  const imgBoussole = typeof IMG_INSTRUMENT_BOUSSOLE !== "undefined" ? IMG_INSTRUMENT_BOUSSOLE : IMG_CADRAN_BOUSSOLE;
  const imgAstrolabe = typeof IMG_INSTRUMENT_ASTROLABE !== "undefined" ? IMG_INSTRUMENT_ASTROLABE : IMG_CADRAN_ASTROLABE;
  const lunette = typeof IMG_INSTRUMENT_LUNETTE !== "undefined" ? IMG_INSTRUMENT_LUNETTE : null;
  const posCadran = (c) =>
    cadre
      ? { "--cx": c.x * 100 + "%", "--cy": c.y * 100 + "%", "--cd": c.d * 100 + "vw" }
      : null;
  const cadran = (nom, etiquette, pos, image, rotation, onClick, arc) =>
    h("button", {
      className: "cadran " + nom + (arc >= 0 ? " avec-arc" : ""),
      style: { ...(posCadran(pos) || {}), "--avance": arc >= 0 ? arc : 0 },
      "aria-label": etiquette.long,
      title: etiquette.long,
      onClick,
      children: [
        h("span", { className: "cadran-arc" }),
        h("span", {
          className: "cadran-disque",
          style: { backgroundImage: `url(${image})`, transform: `rotate(${rotation}deg)` },
        }),
        h("span", { className: "cadran-lunette", style: lunette ? { backgroundImage: `url(${lunette})` } : null }),
        h("span", { className: "cadran-legende", children: etiquette.court }),
      ],
    });
  const classes = [
    contemplation ? "quiet" : "",
    cadre ? "cadre-image" : "cadre-leger",
    voyage ? "en-voyage" : "",
    tele?.solar && !voyage && !panneau && sortie.repos > 6 ? "au-repos" : "",
    panneau ? "avec-" + panneau : "",
    L > HH ? "paysage" : "portrait",
    L < 700 ? "etroit" : "large",
  ]
    .filter(Boolean)
    .join(" ");

  return h("main", {
    className: classes,
    style: {
      "--bas": rep.bas + "px",
      "--scene": rep.scene + "px",
      "--haut": rep.haut + "px",
      "--cote": rep.cote + "px",
    },
    children: [
      h("div", { id: "stage" }),
      etat.sansWebgl &&
        h("article", {
          className: "message",
          children:
            "Le poste de pilotage a besoin de WebGL 2. Ouvre le fichier avec un navigateur compatible et l’accélération graphique activée.",
        }),
      sortie &&
        (contemplation
          ? h("button", {
              className: "reveil",
              "aria-label": "Rétablir les commandes",
              onClick: contempler,
              children: h(ICONES_UI["eye"], {}),
            })
          : h(Fragment, {
              children: [
                !voyage &&
                  !panneau &&
                  pins.map((R) =>
                    h("button", {
                      className: "repere" + (tele.solar ? " astre" : ""),
                      "data-astre": R.id,
                      style: { left: R.x * 100 + "%", top: tele.solar ? R.y * (HH - rep.scene) + "px" : R.y * 92 + "%", opacity: R.opacity },
                      onClick: () => (tele.solar ? moteur.cmd("selectBody", R.id) : ouvrir("instruments")),
                      children: R.name,
                      key: R.id,
                    }),
                  ),
                h("div", { className: "verre" }),
                cadre
                  ? h("img", { className: "cadre", src: cadre.src, alt: "", draggable: "false" })
                  : h("div", {
                      className: "cadre cadre-simple",
                      children: [
                        h("div", { className: "cadre-fenetre" }),
                        h("img", { className: "cadre-crete", src: IMG_CRETE, alt: "", draggable: "false" }),
                        h("div", { className: "cadre-plaque" }),
                      ],
                    }),
                cadran(
                  "boussole",
                  { court: "Atlas", long: "Atlas : choisir une destination" },
                  cadre ? cadre.boussole : null,
                  imgBoussole,
                  (-cap * 180) / Math.PI,
                  () => {
                    changer("atlas")(voyage ? 5 : dest.group);
                    changer("panneau")(panneau === "atlas" ? "" : "atlas");
                  },
                  -1,
                ),
                cadran(
                  "astrolabe",
                  { court: "Itinéraire", long: "Itinéraire : les 40 minutes du voyage" },
                  cadre ? cadre.astrolabe : null,
                  imgAstrolabe,
                  Math.max(0, avance) * 360,
                  () => {
                    changer("atlas")(5);
                    changer("panneau")(panneau === "atlas" && atlas === 5 ? "" : "atlas");
                  },
                  avance,
                ),
                h("header", {
                  children: [
                    h("div", {
                      className: "marque",
                      children: [
                        h(LogoAsteria, {}),
                        h("div", { children: ["ASTÉRIA", h("small", { children: "VOYAGE DANS LE COSMOS" })] }),
                      ],
                    }),
                    h("div", {
                      className: "outils",
                      children: [
                        h(BoutonIcone, {
                          label: sortie.sound ? "Couper le son" : "Activer le son",
                          click: moteur.sound,
                          active: sortie.sound,
                          children: sortie.sound ? h(ICONES_UI["audio-lines"], {}) : h(ICONES_UI["volume-x"], {}),
                        }),
                        h(BoutonIcone, {
                          label: "Mode contemplation",
                          click: contempler,
                          children: h(ICONES_UI["eye-off"], {}),
                        }),
                        h(BoutonIcone, {
                          label: "Photo de la scène",
                          click: () => photographier(moteur, id),
                          children: h(ICONES_UI.camera, {}),
                        }),
                        document.fullscreenEnabled &&
                          h(BoutonIcone, {
                            label: "Plein écran",
                            click: () =>
                              pleinEcran ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
                            children: pleinEcran ? h(ICONES_UI["minimize"], {}) : h(ICONES_UI["maximize"], {}),
                          }),
                        h(BoutonIcone, {
                          label: "Carnet de bord : réglages, aide et sources",
                          click: () => ouvrir("carnet"),
                          active: panneau === "carnet",
                          children: h(ICONES_UI["book-open"], {}),
                        }),
                      ],
                    }),
                  ],
                }),
                [0, 1].map((R) =>
                  h("div", {
                    className: "repere-bord cote" + R,
                    children: [h("span", {}), h("i", {}), h("span", {})],
                    key: R,
                  }),
                ),
                h("section", {
                  className: "console",
                  children: [
                    !voyage &&
                      !panneau &&
                      !dest.parent &&
                      h("button", {
                        className: "cap-suivant",
                        onClick: () => pas(1),
                        children: [
                          h("div", { children: [h("small", { children: "Cap suivant" }), suivante.title] }),
                          h("img", { src: VIGNETTES[suivante.id], alt: "" }),
                          h(ICONES_UI["chevron-right"], {}),
                        ],
                      }),
                    h("div", {
                      className: "lecture",
                      style: { opacity: 1 - Math.min(1, sortie.blend * 2) },
                      children: [
                        h("small", {
                          children: voyage
                            ? "ITINÉRAIRE   /   " + deuxChiffres(escale + 1) + "   —   " + ITINERAIRE.length
                            : dest.parent
                              ? FAMILLES[dest.group] + "   /   Plongée"
                              : FAMILLES[dest.group] + "   /   " + deuxChiffres(rang + 1) + "   —   " + DESTINATIONS.length,
                        }),
                        h("h1", { children: titre }),
                        h("p", { children: sousTitre }),
                      ],
                      key: id,
                    }),
                    voyage &&
                      h("div", {
                        className: "frise",
                        children: [
                          h("span", { className: "chiffres", children: minutesSecondes(sortie.time) }),
                          h("input", {
                            className: "curseur",
                            "aria-label": "Position dans le voyage",
                            type: "range",
                            min: "0",
                            max: DUREE_VOYAGE,
                            step: ".2",
                            value: sortie.time,
                            onChange: (R) => moteur.seek(+R.target.value),
                          }),
                          h("span", { className: "chiffres", children: "40:00" }),
                          h("button", {
                            className: "puce",
                            "aria-label": "Vitesse du voyage",
                            onClick: moteur.rate,
                            children: ["×", sortie.speed],
                          }),
                        ],
                      }),
                    h("nav", {
                      "aria-label": "Commandes de navigation",
                      children: [
                        h("div", {
                          className: "pilote",
                          children: [
                            h(BoutonIcone, {
                              label: "Destination précédente",
                              click: () => pas(-1),
                              children: h(ICONES_UI["chevron-left"], {}),
                            }),
                            h(BoutonIcone, {
                              label: sortie.playing ? "Pause" : "Lecture",
                              click: moteur.play,
                              children: sortie.playing ? h(ICONES_UI["pause"], {}) : h(ICONES_UI["play"], {}),
                            }),
                            h(BoutonIcone, {
                              label: "Destination suivante",
                              click: () => pas(1),
                              children: h(ICONES_UI["chevron-right"], {}),
                            }),
                          ],
                        }),
                        h("div", {
                          className: "actions",
                          children: [
                            h("button", {
                              className: "action principale",
                              onClick: () => {
                                fermer();
                                voyage
                                  ? (changer("reprise")(sortie.time), moteur.free())
                                  : reprise && reprise < DUREE_VOYAGE
                                    ? (moteur.seek(reprise), sortie.playing || moteur.play())
                                    : moteur.start();
                              },
                              children: [
                                h(ICONES_UI["navigation"], {}),
                                voyage ? "Explorer" : reprise && reprise < DUREE_VOYAGE ? "Reprendre" : "Voyage",
                                !voyage && !reprise && h("span", { children: "40 min" }),
                              ],
                            }),
                            h("button", {
                              className: "action" + (panneau === "instruments" ? " on" : ""),
                              onClick: () => ouvrir("instruments"),
                              "aria-pressed": panneau === "instruments" ? "true" : "false",
                              children: [h(ICONES_UI["sliders-horizontal"], {}), h("em", { children: "Instruments" })],
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
                panneau &&
                  h(Fragment, {
                    children: [
                      h("div", { className: "ombre " + panneau, onClick: fermer }),
                      h("article", {
                        className: panneau + (panneau === "instruments" && tele.soleil ? " soleil-feuille" : ""),
                        role: "dialog",
                        "aria-label":
                          panneau === "atlas" ? "Atlas de navigation" : panneau === "carnet" ? "Carnet de bord" : dest.title,
                        children: [
                          h("div", {
                            className: "barre",
                            children: [
                              h("h2", {
                                children:
                                  panneau === "atlas"
                                    ? "Atlas de navigation"
                                    : panneau === "carnet"
                                      ? "Carnet de bord"
                                      : dest.title,
                              }),
                              h(BoutonIcone, { label: "Fermer", click: fermer, children: h(ICONES_UI["x"], {}) }),
                            ],
                          }),
                          panneau === "atlas"
                            ? h(Fragment, {
                                children: [
                                  h("div", {
                                    className: "onglets",
                                    role: "tablist",
                                    children: [...FAMILLES, "Itinéraire"].map((R, Z) =>
                                      h("button", {
                                        className: "onglet" + (atlas === Z ? " on" : ""),
                                        role: "tab",
                                        "aria-selected": atlas === Z ? "true" : "false",
                                        onClick: (D) => {
                                          changer("atlas")(Z);
                                          D.currentTarget.closest("article").scrollTop = 0;
                                        },
                                        children: R,
                                        key: R,
                                      }),
                                    ),
                                  }),
                                  atlas === 5 &&
                                    h("div", {
                                      className: "legende-itineraire",
                                      children: [
                                        h("b", { children: "Du cosmos à la Terre" }),
                                        " ",
                                        ITINERAIRE.length,
                                        " escales · 40 min · Touche une vue pour y commencer le voyage.",
                                      ],
                                    }),
                                  h("div", {
                                    className: "vignettes",
                                    children: (atlas === 5
                                      ? ITINERAIRE.map(destination)
                                      : DESTINATIONS.filter((R) => R.group === atlas)
                                    ).map((R, Z) =>
                                      h("button", {
                                        className: R.id === id ? "ici" : "",
                                        onClick: () => aller(R.id),
                                        children: [
                                          h("img", { alt: "", src: VIGNETTES[R.id] }),
                                          h("div", {
                                            children: [
                                              h("small", {
                                                children:
                                                  atlas === 5
                                                    ? minutesSecondes(DEBUTS_ESCALES[Z])
                                                    : deuxChiffres(DESTINATIONS.indexOf(R) + 1),
                                              }),
                                              R.title,
                                            ],
                                          }),
                                        ],
                                        key: R.id,
                                      }),
                                    ),
                                    key: atlas,
                                  }),
                                ],
                              })
                            : panneau === "instruments"
                              ? h(PanneauInstruments, {
                                s: sortie,
                                api: moteur,
                              })
                              : h(Carnet, { sortie, reglages, regler, onglet: etat.carnet, repartir: () => {
                                  changer("reprise")(0);
                                  fermer();
                                  moteur.start();
                                } }),
                        ],
                      }),
                    ],
                  }),
              ],
            })),
    ],
  });
}

// ── le carnet de bord : Réglages, Aide, Sources
function Carnet({ sortie, reglages, regler, onglet, repartir }) {
  const tele = sortie.telemetry;
  const choisir = (v) => changer("carnet")(v);
  const R = (cle, defaut) => (reglages[cle] === undefined ? defaut : reglages[cle]);
  return h(Fragment, {
    children: [
      h("div", {
        className: "onglets",
        role: "tablist",
        children: [
          ["reglages", "Réglages"],
          ["aide", "Aide"],
          ["sources", "Sources"],
        ].map(([cle, nom]) =>
          h("button", {
            className: "onglet" + (onglet === cle ? " on" : ""),
            role: "tab",
            "aria-selected": onglet === cle ? "true" : "false",
            onClick: () => choisir(cle),
            children: nom,
            key: cle,
          }),
        ),
      }),
      onglet === "reglages" &&
        h("div", {
          className: "reglages-liste",
          children: [
            h("section", {
              children: [
                h("h3", { children: "Qualité d’image" }),
                Ligne(
                  [
                    ["auto", "Automatique"],
                    ["tablet", "Économie"],
                    ["high", "Haute définition"],
                  ].map(([cle, nom]) =>
                    h(Puce, { actif: sortie.mode === cle, onClick: () => regler("mode", cle), children: nom, key: cle }),
                  ),
                  "groupe",
                ),
                h("p", {
                  className: "note chiffres",
                  children: ["Rendu : ", tele.fps, " i/s · définition ×", tele.dpr.toFixed(2)],
                }),
              ],
            }),
            h("section", {
              children: [
                h("h3", { children: "Luminosité" }),
                Ligne([
                  Mot("Sombre"),
                  h(Curseur, {
                    label: "Luminosité de l’image",
                    min: 0.5,
                    max: 1.8,
                    pas: 0.02,
                    valeur: R("luminosite", 1),
                    onChange: (v) => regler("luminosite", v),
                  }),
                  Mot("Claire", "ambre"),
                ]),
              ],
            }),
            h("section", {
              children: [
                h("h3", { children: "Éclats lumineux" }),
                Ligne(
                  [
                    [0, "Normaux"],
                    [1, "Limités"],
                  ].map(([v, nom]) =>
                    h(Puce, {
                      actif: (sortie.eclats ? 1 : 0) === v,
                      onClick: () => regler("eclats", v),
                      children: nom,
                      key: nom,
                    }),
                  ),
                  "groupe",
                ),
                h("p", { className: "note", children: "Limités : les blancs francs et les sauts de lumière sont adoucis." }),
              ],
            }),
            h("section", {
              children: [
                h("h3", { children: "Mouvement" }),
                Ligne(
                  [
                    [false, "Normal"],
                    [true, "Réduit"],
                  ].map(([v, nom]) =>
                    h(Puce, {
                      actif: !!sortie.reduit === v,
                      onClick: () => regler("reduit", v),
                      children: nom,
                      key: nom,
                    }),
                  ),
                  "groupe",
                ),
                h("p", {
                  className: "note",
                  children: "Réduit : la transition entre deux destinations ne plonge plus dans l’image. Suit le réglage de ton appareil.",
                }),
              ],
            }),
            h("section", {
              children: [
                h("h3", { children: "Son" }),
                Ligne(
                  [
                    [true, "Activé"],
                    [false, "Coupé"],
                  ].map(([v, nom]) =>
                    h(Puce, {
                      actif: !!sortie.sound === v,
                      onClick: () => !!sortie.sound !== v && etat.moteur.sound(),
                      children: nom,
                      key: nom,
                    }),
                  ),
                  "groupe",
                ),
              ],
            }),
            h("section", {
              children: [
                h("h3", { children: "Voyage" }),
                h(Puce, { large: true, onClick: repartir, children: "Repartir du début" }),
              ],
            }),
          ],
        }),
      onglet === "aide" &&
        h("div", {
          className: "aide",
          children: [
            h("h3", { children: "Se déplacer" }),
            h("p", { children: "Glisse pour orienter le regard. Pince pour changer de distance. Les instruments s’adaptent à chaque destination. Dans le Système solaire, touche un astre ou choisis son nom dans les instruments." }),
            h("h3", { children: "Naviguer" }),
            h("p", { children: "La boussole en laiton ouvre l’atlas : toutes les destinations, par famille. L’astrolabe ouvre l’itinéraire : les escales du voyage et l’heure à laquelle elles arrivent. La boussole suit le cap, l’astrolabe tourne avec l’avancée du voyage." }),
            h("h3", { children: "Le voyage" }),
            h("p", { children: "Il dure 40 minutes. Explore librement une escale, puis reprends le vol au même instant. Dans l’itinéraire, touche une escale pour y commencer le voyage. L’écran reste allumé pendant que tu voyages." }),
            h("h3", { children: "Contemplation" }),
            h("p", { children: "L’œil masque toutes les commandes. Touche une fois la vue pour les retrouver." }),
            h("h3", { children: "Clavier" }),
            h("p", { className: "chiffres", children: "← → destination · Espace pause · Z contemplation · Échap fermer" }),
          ],
        }),
      onglet === "sources" &&
        h("div", {
          className: "sources",
          children: [
            h("p", {
              className: "note",
              children:
                "Les observations de Hubble et de GALEX fournissent la lumière et les couleurs de onze vues ; les profondeurs et les trajectoires sont des interprétations. Les surfaces principales du Système solaire utilisent les cartes de Solar System Scope.",
            }),
            SOURCES_GENERALES.map((cat) =>
              h("section", {
                key: cat.titre,
                children: [
                  h("h3", { children: cat.titre }),
                  cat.note && h("p", { className: "note", children: cat.note }),
                  h("ul", {
                    children: cat.lignes.map((l) =>
                      h("li", {
                        key: l.nom,
                        children: [
                          h("b", { children: l.nom }),
                          " — ",
                          l.credit,
                          l.lien &&
                            h("a", {
                              href: "https://" + l.lien,
                              target: "_blank",
                              rel: "noopener noreferrer",
                              children: l.lien,
                            }),
                        ],
                      }),
                    ),
                  }),
                  cat.pied && h("p", { className: "note origine", children: cat.pied }),
                ],
              }),
            ),
            h("section", {
              children: [
                h("h3", { children: "Données et méthodes" }),
                h("p", { className: "note", children: TEXTE_METHODES }),
              ],
            }),
            h("details", {
              className: "licences",
              children: [h("summary", { children: "Textes des licences" }), h("pre", { children: TEXTE_LICENCES })],
            }),
          ],
        }),
    ],
  });
}

// ── état de la console et démarrage
const etat = {
  moteur: null,
  sortie: null, // état du moteur, envoyé au plus 8 fois par seconde
  panneau: "", // "atlas", "instruments" ou "carnet"
  contemplation: false,
  atlas: 0, // onglet de l'atlas (5 = itinéraire)
  carnet: "reglages", // onglet du carnet : reglages, aide, sources
  pleinEcran: false,
  sansWebgl: false,
  reprise: 0, // instant du voyage à reprendre
  clavier: null,
  reglages: lireReglages(),
  largeur: window.innerWidth,
  hauteur: window.innerHeight,
};
let redessinPrevu = false;
function redessiner() {
  if (redessinPrevu) return;
  redessinPrevu = true;
  queueMicrotask(() => {
    redessinPrevu = false;
    rendre(h(Console, {}), document.getElementById("root"));
  });
}
function changer(cle) {
  return (v) => {
    etat[cle] = v;
    redessiner();
  };
}
function demarrer() {
  rendre(h(Console, {}), document.getElementById("root"));
  // le retour (Android, languette de la boutique) ferme d'abord le panneau ouvert, puis sort de la contemplation
  if (window.SOCLE && window.SOCLE.retour) {
    window.SOCLE.retour.ajouter(() => {
      if (etat.panneau) { changer("panneau")(""); return true; }
      if (etat.contemplation) { changer("contemplation")(false); return true; }
      // puis la scène recule d'un cran : du sol au globe, de la lune à sa planète, de l'astre au système
      if (etat.moteur && etat.moteur.reculer()) return true;
      return false;
    });
  }
  try {
    etat.moteur = creerMoteur(document.querySelector("#stage"), changer("sortie"), () => changer("contemplation")(false));
    // réglages mémorisés
    const r = etat.reglages;
    if (r.mode && r.mode !== "auto") etat.moteur.quality(r.mode);
    if (r.eclats !== undefined) etat.moteur.eclats(r.eclats);
    if (r.reduit !== undefined) etat.moteur.mouvementReduit(r.reduit);
    if (r.luminosite !== undefined) etat.moteur.exposer(r.luminosite);
  } catch (Z) {
    console.error(Z);
    changer("sansWebgl")(true);
  }
  document.addEventListener("fullscreenchange", () => changer("pleinEcran")(!!document.fullscreenElement));
  window.addEventListener("keydown", (Z) => etat.clavier && etat.clavier(Z));
  window.addEventListener("resize", () => {
    etat.largeur = window.innerWidth;
    etat.hauteur = window.innerHeight;
    redessiner();
  });
  redessiner();
}
demarrer();

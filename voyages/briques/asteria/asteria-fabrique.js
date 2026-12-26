/* Astéria — la Fabrique : toutes les familles d'étoiles et de planètes, et des systèmes entiers à partir d'une recette courte.
   MODE D'EMPLOI (une ligne suffit)
     FABRIQUE.etoile({ type: "naine-rouge", graine: 7 })            fiche d'une étoile (données pures, marche aussi dans Node)
     FABRIQUE.planete({ type: "ocean", graine: 3, lunes: 1 })       fiche d'une planète ; `lunes`, `anneaux` facultatifs
     FABRIQUE.systeme({ etoiles: ["naine-jaune", "naine-rouge"], planetes: { tellurique: 2, geante: 1 }, graine: 12 })
     FABRIQUE.auHasard(graine)                                      un système entier, tiré au sort
     FABRIQUE.astre(fiche)                                          l'astre à dessiner (voir plus bas)
     FABRIQUE.positions(systeme, date)                              Map id → [x, y, z] en ua, étoiles multiples et lunes comprises
   La même graine donne toujours le même astre. Listes : FABRIQUE.TYPES_ETOILES, FABRIQUE.TYPES_PLANETES.
   Une fiche a les champs du format des systèmes d'Astéria (id, name, kind, radiusKm, temperatureK, orbit…), plus `masseSol` ou
   `masseTerre`, et `fabrique: { famille, type, graine }`. Tout est inventé.
   Un système : { id, name, etoiles, star, planets, noeuds, zones, avertissements, recette }.
     `noeuds` : centres de gravité des couples serrés d'un système triple ({ id, orbit }) ; un corps dont `parentId` est un nœud
     tourne autour de lui. Sans `parentId`, on tourne autour du centre du système.
     `zones` : par hôte, zone tempérée, ligne des glaces, orbites permises (ua).
   Recette : `disposition: "serree" | "large"` (deux étoiles), `ecartUA`, `lunes: false`, `nom`, facultatifs.

   DESSINER : const a = FABRIQUE.astre(fiche) → { objet, loin, preparer, pret, dessiner, cacher, oublier, hauteur, vivre, dispose }
   - Étoile : tout est dans `a.loin` (rayon 1), à toutes les distances ; appeler a.vivre(dt, t, camera, lumieres) à chaque image.
     Surface 4 lectures par pixel (5 au ras, 2 de plus dans une tache), halo 2 ; 2 à 7 appels ; 33 600 triangles.
   - Planète : `a.loin.userData.maj(etat)` à chaque image, et GLOBE.offrir(fiche.id, a) pour la vue de près.
     Roche, eau, glace, lave : GLOBE.terrain (P1) et une couche de nuages (3 lectures) ; gaz : GEANTES (P4).
     De loin : 2 lectures pour la surface, 3 pour les nuages, 12 000 triangles par couche, 1 à 3 appels.
   - Pour ajouter une famille : une ligne dans TYPES_ETOILES et ALLURES, ou dans TYPES_PLANETES et ESPECES.
   Dépend, pour dessiner seulement, de three.js, asteria-accroche.js, asteria-globe.js et asteria-geantes.js.

   LOIS EMPLOYÉES
   - Séquence principale : masse → température (Pecaut et Mamajek 2013, abrégé), masse → luminosité (loi par morceaux),
     rayon par Stefan-Boltzmann. Astres évolués : plages observées.
   - Couleur : spectre de Planck × fonctions CIE 1931 (Wyman, Sloan et Shirley 2013), saturation relevée (de près, l'œil verrait
     des blancs à peine teintés : seul écart voulu). Taches et granules : contraste de Planck à 550 nm.
   - Zone tempérée : Kopparapu et al. 2014. Ligne des glaces : 2,7 ua × √L. Température d'équilibre : albédo par type.
   - Stabilité : au moins 12 rayons de Hill mutuels entre voisines ; étoiles doubles : limites de Holman et Wiegert 1999 ;
     lunes entre la limite de Roche et 0,3 rayon de Hill. */
const FABRIQUE = (() => {
  "use strict";
  /* ───────────── hasard, couleurs ───────────── */
  function hasard(graine) {
    let t = graine >>> 0;
    return () => {
      t = (t + 1831565813) | 0;
      let a = Math.imul(t ^ (t >>> 15), 1 | t);
      a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
      return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
    };
  }
  const melanger = (a, b) => { let x = (a ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x85ebca6b); return (x ^ (x >>> 13)) >>> 0; };
  const code = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const entre = (r, a, b) => a + (b - a) * r();
  const entreLog = (r, a, b) => a * Math.pow(b / a, r());
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lobe = (l, m, a, b) => { const t = (l - m) / (l < m ? a : b); return Math.exp(-0.5 * t * t); };
  const vuT = new Map();
  /* corps noir → RVB linéaire, canal le plus fort à 1 */
  function planck(T) {
    T = Math.round(clamp(T, 500, 60000) / 20) * 20;
    if (vuT.has(T)) return vuT.get(T);
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) {
      const B = Math.pow(l / 500, -5) / (Math.exp(Math.min(700, 1.4388e7 / (l * T))) - 1);
      X += B * (1.056 * lobe(l, 599.8, 37.9, 31) + 0.362 * lobe(l, 442, 16, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2));
      Y += B * (0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1));
      Z += B * (1.217 * lobe(l, 437, 11.8, 36) + 0.681 * lobe(l, 459, 26, 13.8));
    }
    const c = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z];
    const bas = Math.min(0, ...c), m = Math.max(...c) - bas;
    const s = c.map((v) => (v - bas) / m);
    vuT.set(T, s);
    return s;
  }
  function saturer(c, k) {
    const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const d = c.map((v) => Math.max(0, y + (v - y) * k)), m = Math.max(...d);
    return d.map((v) => v / m);
  }
  const couleurEtoile = (T, k = 1.55) => planck(T).map((v) => v ** k);
  const srgb = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
  const hex = (c) => "#" + c.map((v) => Math.round(clamp(srgb(v), 0, 1) * 255).toString(16).padStart(2, "0")).join("");

  /* ───────────── étoiles ───────────── */
  const RSOL = 695700, RTERRE = 6371, RJUP = 69911, UA = 149597870.7, MTERRE = 3.003e-6; // km ×4, puis masses solaires
  const interpoler = (table, x) => {
    if (x <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++)
      if (x <= table[i][0]) {
        const a = table[i - 1], b = table[i], t = Math.log(x / a[0]) / Math.log(b[0] / a[0]);
        return a[1] + (b[1] - a[1]) * t;
      }
    return table[table.length - 1][1];
  };
  const T_MASSE = [[0.08, 2400], [0.1, 2800], [0.16, 3050], [0.23, 3200], [0.37, 3400], [0.5, 3650], [0.6, 3930], [0.7, 4450],
    [0.78, 4900], [0.88, 5280], [1, 5772], [1.18, 6150], [1.33, 6500], [1.6, 7400], [1.9, 8200], [2.2, 9600], [3.4, 12500],
    [5.4, 17000], [7.3, 20600], [11.8, 26000], [17.7, 31400], [27, 38000], [45, 43000]];
  const lumMasse = (m) => (m < 0.43 ? 0.23 * m ** 2.3 : m < 2 ? m ** 4 : m < 20 ? 1.4 * m ** 3.5 : 2504 * m);
  /* `masse` : plage de la séquence principale ; sinon T, R (solaires), M. `rot` : heures. `part` : fréquence au tirage, `max` :
     planètes au plus, `cortege` : celles que le hasard lui donne. */
  const PETIT = { oeil: 3, tellurique: 1, desert: 1, lave: 1.5, fer: 1, ocean: 1, glace: 2, "mini-neptune": 2, geante: 0.4 };
  const MOYEN = { tellurique: 2, ocean: 1.5, desert: 1.5, supervenus: 1.5, lave: 1, fer: 1, glace: 1.5, carbone: 0.5, geante: 2.5, "geante-glace": 2, "mini-neptune": 2, "jupiter-chaud": 0.6 };
  const CHAUD = { lave: 2, fer: 1, desert: 1, geante: 2, "geante-glace": 1, glace: 1, "jupiter-chaud": 1.5 };
  const VIEUX = { fer: 1, desert: 1, geante: 2, glace: 2, "geante-glace": 1.5, lave: 1 };
  const MORT = { fer: 2, carbone: 2, glace: 2, geante: 1, lave: 0.6 };
  const TYPES_ETOILES = {
    "naine-rouge": { nom: "Naine rouge", spectre: "M", masse: [0.1, 0.45], rot: [30, 1800], part: 5, max: 7, cortege: PETIT, note: "Petite, froide et capricieuse : elle brillera des centaines de milliards d’années." },
    "naine-orange": { nom: "Naine orange", spectre: "K", masse: [0.6, 0.82], rot: [300, 1000], part: 4, max: 8, cortege: { ...MOYEN, oeil: 1 }, note: "Plus calme et plus durable que le Soleil." },
    "naine-jaune": { nom: "Naine jaune", spectre: "G", masse: [0.9, 1.08], rot: [250, 700], part: 4, max: 9, cortege: MOYEN, note: "Une étoile comme le Soleil." },
    "naine-jaune-blanche": { nom: "Étoile blanc-jaune", spectre: "F", masse: [1.15, 1.5], rot: [60, 260], part: 2, max: 7, cortege: MOYEN, note: "Un peu plus chaude et plus pressée que le Soleil." },
    "etoile-blanche": { nom: "Étoile blanche", spectre: "A", masse: [1.7, 2.8], rot: [9, 30], part: 2, max: 5, cortege: CHAUD, note: "Elle tourne si vite qu’elle s’aplatit un peu." },
    "etoile-bleue": { nom: "Étoile bleue", spectre: "B", masse: [4, 20], rot: [18, 80], part: 1.4, max: 3, cortege: { geante: 2, lave: 1, "geante-glace": 1 }, note: "Brûlante et brève : quelques dizaines de millions d’années." },
    "geante-rouge": { nom: "Géante rouge", spectre: "K-M III", T: [3500, 4300], R: [18, 90], M: [0.9, 2.5], rot: [4000, 12000], part: 1.6, max: 4, cortege: VIEUX, note: "Une étoile comme le Soleil, gonflée à la fin de sa vie." },
    "supergeante-rouge": { nom: "Supergéante rouge", spectre: "M I", T: [3300, 3800], R: [500, 1100], M: [10, 22], rot: [60000, 200000], part: 0.8, max: 2, cortege: { glace: 1, geante: 1 }, note: "Quelques cellules bouillonnantes couvrent toute sa surface." },
    "supergeante-bleue": { nom: "Supergéante bleue", spectre: "B-A I", T: [11000, 21000], R: [25, 80], M: [15, 40], rot: [300, 1200], part: 0.8, max: 2, cortege: { geante: 1, glace: 1 }, note: "Des dizaines de milliers de Soleils, et un vent violent." },
    "wolf-rayet": { nom: "Étoile de Wolf-Rayet", spectre: "WN-WC", T: [50000, 110000], R: [1, 6], M: [10, 25], rot: [20, 90], part: 0.6, max: 1, cortege: { geante: 1 }, note: "Son vent est si dense qu’il cache sa surface." },
    "etoile-carbonee": { nom: "Étoile carbonée", spectre: "C", T: [2500, 3100], R: [200, 420], M: [1.2, 3], rot: [20000, 80000], part: 0.6, max: 2, cortege: { glace: 1, geante: 1, carbone: 1 }, note: "Rouge rubis, entourée de coquilles de suie." },
    be: { nom: "Étoile Be", spectre: "Be", masse: [5, 14], rot: [9, 20], part: 0.8, max: 1, cortege: { geante: 1 }, note: "Elle tourne presque assez vite pour se rompre, et perd un anneau de gaz." },
    "binaire-contact": { nom: "Étoile double en contact", spectre: "W UMa", masse: [1.1, 1.6], rot: [6, 11], part: 0.7, max: 4, cortege: MOYEN, note: "Deux étoiles qui se touchent et partagent leur enveloppe." },
    protoetoile: { nom: "Protoétoile", spectre: "classe I", T: [3600, 4400], R: [2.2, 4], M: [0.5, 1.5], rot: [60, 200], part: 0.7, max: 1, cortege: { geante: 1 }, note: "Elle se nourrit encore de son disque et crache deux jets." },
    "naine-brune": { nom: "Naine brune", spectre: "L-T", T: [900, 2000], R: [0.09, 0.115], M: [0.02, 0.075], rot: [2, 12], part: 1, max: 4, cortege: { glace: 2, oeil: 0.5, fer: 1 }, note: "Trop légère pour s’allumer : elle rougeoie sous ses nuages." },
    "naine-blanche": { nom: "Naine blanche", spectre: "DA", T: [8000, 32000], R: [0.0105, 0.0135], M: [0.52, 0.8], rot: [3, 60], part: 1, max: 3, cortege: MORT, note: "La braise d’une étoile morte, grosse comme la Terre." },
    "etoile-neutrons": { nom: "Étoile à neutrons", spectre: "", T: [450000, 900000], R: [1.62e-5, 1.8e-5], M: [1.25, 1.6], rot: [0.0008, 0.003], part: 0.5, max: 2, cortege: MORT, note: "Plus que la masse du Soleil dans une boule de 24 km." },
    pulsar: { nom: "Pulsar", spectre: "", T: [800000, 1600000], R: [1.62e-5, 1.8e-5], M: [1.3, 1.5], rot: [0.000008, 0.0004], part: 0.7, max: 3, cortege: MORT, note: "Un phare : ses faisceaux balaient l’espace à chaque tour." },
    magnetar: { nom: "Magnétar", spectre: "", T: [3e6, 5e6], R: [1.62e-5, 1.8e-5], M: [1.3, 1.6], rot: [0.0005, 0.0032], part: 0.4, max: 0, cortege: {}, note: "Le champ magnétique le plus fort connu : sa croûte se fend." },
  };
  const SYL = [["Ar", "Bel", "Cal", "Do", "El", "Fé", "Gal", "Hé", "Il", "Ka", "Lé", "Ma", "Né", "O", "Per", "Quil", "Ré", "Sé", "Ta", "U", "Vé", "Xa", "Yl", "Zé", "Thal", "Mir", "Cy", "Al"],
    ["ra", "li", "do", "né", "mi", "lu", "sa", "thé", "vi", "ro", "ka", "di", "na", "bé", "mo", "ri", "", ""],
    ["is", "on", "a", "ée", "us", "ane", "or", "ix", "ys", "ia", "aël", "ène", "os", "ar", "une", "ion"]];
  function nommer(r) {
    const t = (l) => l[Math.floor(r() * l.length)], V = /[aeiouyéèê]$/i;
    const a = t(SYL[0]), b = t(SYL[1]);
    let c = t(SYL[2]);
    if (V.test(b || a) && /^[aeiouyéèê]/i.test(c)) c = t(["n", "ris", "lys", "dor", "ne", "sia", "x", "ther", "r", "phée", "mé", "tis"]);
    return a + b + c;
  }
  function etoile(rec) {
    const o = typeof rec === "string" ? { type: rec } : rec, d = TYPES_ETOILES[o.type];
    if (!d) throw new Error("Fabrique : étoile inconnue « " + o.type + " »");
    const graine = o.graine ?? 1, r = hasard(melanger(graine, code(o.type))), u = o.taille ?? r();
    let M, T, R, L;
    if (d.masse) {
      M = o.masseSol ?? d.masse[0] * (d.masse[1] / d.masse[0]) ** u;
      T = interpoler(T_MASSE, M);
      L = lumMasse(M);
      R = Math.sqrt(L) * (5772 / T) ** 2;
    } else {
      M = d.M[0] + (d.M[1] - d.M[0]) * r();
      R = d.R[0] * (d.R[1] / d.R[0]) ** u;
      T = d.T[1] + (d.T[0] - d.T[1]) * (/^s|carb|^geante/.test(o.type) ? u : r()); // les plus grosses géantes sont les plus froides
      L = R * R * (T / 5772) ** 4;
    }
    let teinte = couleurEtoile(Math.min(T, 40000));
    if (o.type === "etoile-carbonee") teinte = [1, 0.17, 0.045];                          // bandes du carbone : bleu et vert manquent
    if (o.type === "naine-brune") teinte = T > 1500 ? [1, 0.2, 0.1] : [1, 0.13, 0.16];    // sodium et potassium : magenta sourd
    return {
      id: o.id ?? o.type + "-" + graine, name: o.nom ?? d.nom, kind: "star", profile: "fabrique",
      radiusKm: R * RSOL > 1000 ? Math.round(R * RSOL) : Math.round(R * RSOL * 10) / 10, masseSol: +M.toPrecision(4), temperatureK: Math.round(T), luminosity: +L.toPrecision(4),
      color: hex(teinte), accent: hex(saturer(teinte, 0.6)), axialTiltDeg: Math.round(entre(r, 2, 28)), rotationHours: +entreLog(r, ...d.rot).toPrecision(4),
      rayonAffiche: ALLURES[o.type].rayon, description: d.note, features: [d.nom], moons: [], fabrique: { famille: "etoile", type: o.type, graine },
    };
  }

  /* ───────────── planètes ───────────── */
  /* S : éclairement reçu (Terre = 1). R : rayons terrestres (RJ, MJ : de Jupiter). m(R) : masse en Terres. A : albédo. serre : K ajoutés. */
  const roche = (k) => (R) => k * R ** 3.7;
  const TYPES_PLANETES = {
    tellurique: { nom: "Planète tempérée", S: [0.4, 1.02], R: [0.75, 1.45], m: roche(1), A: 0.3, serre: 33, air: true, lunes: 0.6, teinte: ["#4f86c6", "#a9d8ff"], note: "Des mers, des continents, des nuages." },
    ocean: { nom: "Planète océan", S: [0.36, 1.05], R: [1, 1.9], m: roche(0.75), A: 0.3, serre: 38, air: true, lunes: 0.5, teinte: ["#2467a8", "#8fd6ff"], note: "Une mer sans rivage, quelques îles." },
    desert: { nom: "Planète désert", S: [0.45, 2.2], R: [0.5, 1.35], m: roche(0.95), A: 0.32, serre: 14, air: true, lunes: 0.5, teinte: ["#c98a4f", "#ffd9a3"], note: "Des dunes et des canyons à perte de vue." },
    glace: { nom: "Monde de glace", S: [0.0012, 0.24], R: [0.25, 1.5], m: roche(0.6), A: 0.6, serre: 3, air: false, lunes: 0.4, teinte: ["#cfe2ee", "#eaf7ff"], note: "Une croûte de glace fendue de longues crevasses." },
    lave: { nom: "Monde de lave", S: [250, 4000], R: [0.6, 1.7], m: roche(1.05), A: 0.1, serre: 0, air: false, lunes: 0, serree: true, teinte: ["#4a2a22", "#ff7a2e"], note: "Un océan de lave du côté du jour." },
    carbone: { nom: "Planète de carbone", S: [0.02, 60], R: [0.6, 1.8], m: roche(0.9), A: 0.06, serre: 20, air: true, lunes: 0.2, teinte: ["#3a3632", "#c9a26a"], note: "Du graphite, du goudron, et du diamant sous la croûte." },
    fer: { nom: "Planète de fer", S: [2, 900], R: [0.35, 1.15], m: roche(2), A: 0.12, serre: 0, air: false, lunes: 0, teinte: ["#8b7f78", "#e0c9b4"], note: "Un cœur de métal dont le manteau a disparu." },
    supervenus: { nom: "Super-Vénus", S: [1.6, 25], R: [0.9, 1.75], m: roche(0.95), A: 0.72, serre: 480, air: true, lunes: 0.1, teinte: ["#e3c27f", "#fff0c4"], note: "Une fournaise sous des nuages d’acide." },
    oeil: { nom: "Planète « œil »", S: [0.55, 1.3], R: [0.8, 1.6], m: roche(0.95), A: 0.3, serre: 25, air: true, lunes: 0, verrouillee: true, teinte: ["#d6e6f2", "#7cc4e8"], note: "Une face toujours au jour : un œil d’eau libre dans la glace." },
    geante: { nom: "Géante gazeuse", S: [0.0006, 0.16], RJ: [0.75, 1.15], MJ: [0.25, 6], A: 0.34, serre: 20, gaz: true, air: true, lunes: 3, anneaux: 0.4, teinte: ["#c9a276", "#f2dcb8"], note: "Des bandes de nuages et des tempêtes plus larges que la Terre." },
    "jupiter-chaud": { nom: "Jupiter chaud", S: [300, 6000], RJ: [1.1, 1.85], MJ: [0.35, 2.2], A: 0.08, serre: 100, gaz: true, air: true, lunes: 0, serree: true, verrouillee: true, teinte: ["#3a2d45", "#ff9a5c"], note: "Trop près de son étoile : son air s’échappe en traîne." },
    "geante-glace": { nom: "Géante de glace", S: [0.0004, 0.025], R: [3.3, 4.6], m: (R) => 1.1 * R ** 2, A: 0.3, serre: 5, gaz: true, air: true, lunes: 2, anneaux: 0.45, teinte: ["#5f9fd0", "#bfe8f5"], note: "Bleue et brumeuse, avec quelques nuages de méthane." },
    "mini-neptune": { nom: "Mini-Neptune", S: [0.5, 120], R: [1.9, 3.1], m: (R) => 2.7 * R ** 1.3, A: 0.35, serre: 60, gaz: true, air: true, lunes: 0.4, anneaux: 0.1, teinte: ["#8fb7c9", "#dff3f6"], note: "La sorte la plus commune, et il n’y en a pas chez nous." },
    errante: { nom: "Planète errante", S: null, R: [0.8, 1.9], m: roche(0.9), A: 0.3, serre: 0, air: true, lunes: 0.4, teinte: ["#3b4a66", "#8fb0ff"], note: "Elle n’a plus d’étoile : la nuit, le givre, et des aurores." },
  };
  const ROMAINS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
  const hillKm = (aUA, e, mTerre, MSol) => aUA * UA * (1 - e) * Math.cbrt((mTerre * MTERRE) / (3 * MSol));
  /* lunes : entre la limite de Roche et 0,3 rayon de Hill, chacune à au moins 1,45 fois la précédente */
  function lunes(p, n, r, MSol) {
    const hill = p.orbit && MSol ? hillKm(p.orbit.a, p.orbit.e, p.masseTerre, MSol) : p.radiusKm * 200;
    const a1 = Math.min(0.3 * hill, p.radiusKm * 60), res = [];
    let a = p.radiusKm * (p.hasRings ? 3.4 : 3.1) * entre(r, 1, 1.5);
    for (let i = 0; i < n && a < a1; i++) {
      const petit = p.kind === "gas-giant" ? entreLog(r, 250, 2600) : Math.min(entreLog(r, 250, 1900), p.radiusKm * 0.32);
      const vie = r(), type = i === 0 && p.kind === "gas-giant" && vie < 0.45 ? "lave" : p.temperatureK > 200 ? (vie < 0.5 ? "fer" : "desert") : vie < 0.75 ? "glace" : "carbone";
      const annees = Math.sqrt((a / UA) ** 3 / (p.masseTerre * MTERRE)), t = TYPES_PLANETES[type];
      res.push({
        id: p.id + "-l" + (i + 1), name: p.name + " " + ROMAINS[i], parentId: p.id, kind: "moon", profile: "fabrique", radiusKm: Math.round(petit),
        masseTerre: +(0.6 * (petit / RTERRE) ** 3).toPrecision(3), temperatureK: type === "lave" ? 400 : Math.round(p.temperatureK),
        color: t.teinte[0], accent: t.teinte[1], axialTiltDeg: 0, rotationHours: +(annees * 8766).toPrecision(5),
        orbit: { a: Math.round(a), e: +entre(r, 0.001, 0.02).toFixed(4), i: +entre(r, 0, 5).toFixed(2), node: Math.round(r() * 360), argPeri: Math.round(r() * 360), meanAnomaly: Math.round(r() * 360), periodDays: +(annees * 365.25).toPrecision(6), unit: "km", frame: "fictional" },
        description: type === "lave" ? "Pétrie par la marée de sa planète, elle fond de l’intérieur." : "Une lune inventée.", features: [], moons: [],
        fabrique: { famille: "planete", type, graine: melanger(p.fabrique.graine, 101 + i), lune: true },
      });
      a *= entre(r, 1.45, 2.1);
    }
    return res;
  }
  /* `S`, `orbit`, `MSol`, `parentId` : donnés par systeme() ; seule, la planète reçoit l'éclairement du milieu de sa plage. */
  function planete(rec) {
    const o = typeof rec === "string" ? { type: rec } : rec, d = TYPES_PLANETES[o.type];
    if (!d) throw new Error("Fabrique : planète inconnue « " + o.type + " »");
    const graine = o.graine ?? 1, r = hasard(melanger(graine, code(o.type))), u = o.taille ?? r();
    let R, m;
    if (d.RJ) { m = entreLog(r, ...d.MJ) * 317.8; R = (d.RJ[0] + (d.RJ[1] - d.RJ[0]) * u) * (RJUP / RTERRE); }
    else { R = d.R[0] + (d.R[1] - d.R[0]) * u; m = d.m(R) * entre(r, 0.9, 1.1); }
    const S = o.S ?? (d.S ? Math.sqrt(d.S[0] * d.S[1]) : 0);
    const T = S ? 278.5 * Math.pow(S * (1 - d.A), 0.25) + d.serre : 35;
    const cale = d.verrouillee || d.serree, tilt = cale ? 0 : Math.round(r() < 0.12 ? entre(r, 60, 98) : entre(r, 1, 32));
    const anneaux = o.anneaux ?? (d.anneaux ? r() < d.anneaux : false), nl = o.lunes ?? Math.floor(d.lunes * 2 * r() + 0.35);
    const propre = d.gaz ? entre(r, 9, 19) : o.type === "supervenus" ? -entre(r, 900, 5000) : entre(r, 14, 62);
    const p = {
      id: o.id ?? o.type + "-" + graine, name: o.nom ?? d.nom, kind: d.gaz ? "gas-giant" : "rocky", profile: "fabrique",
      radiusKm: Math.round(R * RTERRE), masseTerre: +m.toPrecision(4), temperatureK: Math.round(T), eclairement: +S.toPrecision(4),
      color: d.teinte[0], accent: d.teinte[1], axialTiltDeg: tilt, rotationHours: +(cale && o.orbit ? o.orbit.periodDays * 24 : propre).toPrecision(6),
      ...(o.parentId ? { parentId: o.parentId } : {}), ...(o.orbit ? { orbit: o.orbit } : {}),
      description: d.note, features: [d.nom], hasAtmosphere: d.air, moons: [],
      fabrique: { famille: "planete", type: o.type, graine, ...(cale ? { verrouillee: true } : {}) },
    };
    if (d.gaz) p.aplatissement = cale ? 0.005 : +clamp(0.07 * (10 / propre) ** 2 * (d.RJ ? 1 : 0.4), 0.01, 0.1).toFixed(3);
    if (anneaux) {
      p.hasRings = true;
      p.ringInnerKm = Math.round(p.radiusKm * entre(r, 1.25, 1.5));
      p.ringOuterKm = Math.round(p.radiusKm * entre(r, 1.9, 2.4));
    }
    p.moons = lunes(p, nl, r, o.MSol);
    return p;
  }

  /* ───────────── systèmes ───────────── */
  /* zone tempérée (Kopparapu et al. 2014, planète d'une masse terrestre) : éclairements limites pour une étoile de température T */
  function limitesTemperees(T) {
    const t = clamp(T, 2600, 7200) - 5780;
    return [1.107 + 1.332e-4 * t + 1.58e-8 * t * t - 8.308e-12 * t ** 3 - 1.931e-15 * t ** 4,
      0.356 + 6.171e-5 * t + 1.698e-9 * t * t - 3.198e-12 * t ** 3 - 5.575e-16 * t ** 4];
  }
  /* Holman et Wiegert 1999 : plus grande orbite stable autour d'une étoile, plus petite autour des deux, en unités de leur écart */
  const autourUne = (mu, e) => 0.464 - 0.38 * mu - 0.631 * e + 0.586 * mu * e + 0.15 * e * e - 0.198 * mu * e * e;
  const autourDeux = (mu, e) => 1.6 + 5.1 * e - 2.22 * e * e + 4.12 * mu - 4.27 * e * mu - 5.09 * mu * mu + 4.61 * e * e * mu * mu;
  const periode = (a, M) => 365.25 * Math.sqrt(a ** 3 / M);
  const angle = (r) => +(r() * 360).toFixed(1);
  /* un couple d'étoiles (ou d'hôtes) ; `id` : son nœud, null s'il est le centre du système */
  function couple(A, B, a, e, inc, r, id) {
    const M = A.m + B.m, w = angle(r);
    const base = { e: +e.toFixed(3), i: +inc.toFixed(2), node: angle(r), meanAnomaly: angle(r), periodDays: +periode(a, M).toPrecision(8), unit: "AU", frame: "fictional" };
    A.corps.orbit = { a: +((a * B.m) / M).toPrecision(6), argPeri: w, ...base };
    B.corps.orbit = { a: +((a * A.m) / M).toPrecision(6), argPeri: +((w + 180) % 360).toFixed(1), ...base };
    if (id) A.corps.parentId = B.corps.parentId = id;
    A.max = Math.min(A.max, autourUne(B.m / M, e) * a);
    B.max = Math.min(B.max, autourUne(A.m / M, e) * a);
    return { corps: { id, kind: "noeud" }, m: M, lum: A.lum.concat(B.lum), max: Infinity, rayon: a * (1 + e), membres: [A, B],
      min: Math.max(autourDeux(Math.min(A.m, B.m) / M, e) * a, 1.25 * A.rayon + 1.25 * B.rayon) };
  }
  const lettres = (h) => (h.membres ? h.membres.map(lettres).join("") : h.corps.name.slice(-1));
  function systeme(rec = {}) {
    const graine = rec.graine ?? 1, r = hasard(melanger(graine, 0x5157)), avertissements = [];
    let types = (rec.etoiles ?? ["naine-jaune"]).slice();
    if (types.length > 3) { avertissements.push("Trois étoiles au plus : les autres sont laissées de côté."); types = types.slice(0, 3); }
    const nom = rec.nom ?? nommer(r), id = rec.id ?? "fabrique-" + graine;
    const compte = Object.entries(Array.isArray(rec.planetes) ? rec.planetes.reduce((o, t) => ((o[t] = (o[t] || 0) + 1), o), {}) : rec.planetes ?? {});
    for (const [t] of compte) if (!TYPES_PLANETES[t]) throw new Error("Fabrique : planète inconnue « " + t + " »");
    const etoiles = types.map((t, i) => etoile({ graine: melanger(graine, 11 + i), ...(typeof t === "string" ? { type: t } : t), id: id + "-e" + (i + 1), nom }));
    etoiles.sort((a, b) => b.masseSol - a.masseSol);
    if (etoiles.length > 1) etoiles.forEach((e, i) => (e.name = nom + " " + "ABC"[i]));
    /* hôtes : une étoile seule, ou un couple vu comme un seul centre */
    const H = etoiles.map((e) => ({ corps: e, m: e.masseSol, lum: [{ L: e.luminosity, T: e.temperatureK }], min: 0, max: Infinity, rayon: e.radiusKm / UA })), noeuds = [];
    const Lt = etoiles.reduce((s, e) => s + e.luminosity, 0);
    // un couple serré : au moins 4,5 fois la somme des rayons, sinon l'une avalerait l'autre
    const serre = (A, B, nid) => couple(A, B, rec.ecartUA && H.length === 2 ? Math.max(rec.ecartUA, 3 * (A.rayon + B.rayon)) : Math.max(4.5 * (A.rayon + B.rayon), entreLog(r, 0.05, 0.22) * Math.cbrt(A.m + B.m)), entre(r, 0, 0.14), entre(r, 0, 3), r, nid);
    const loin = (A, B) => couple(A, B, Math.max(rec.ecartUA ?? 14 * Math.max(Math.sqrt(Lt), 0.25) * entre(r, 1, 1.8), 3.6 * A.min, 3.6 * B.min, 14 * (A.rayon + B.rayon), 4), entre(r, 0.05, 0.3), entre(r, 0, 9), r, null);
    let disposition = rec.disposition ?? null, hotes = H;
    if (H.length === 2) {
      disposition ??= r() < 0.45 ? "serree" : "large";
      hotes = disposition === "serree" ? [serre(H[0], H[1], null)] : [H[0], H[1], loin(H[0], H[1])];
    } else if (H.length === 3) {
      disposition = "triple";
      const p = serre(H[1], H[2], id + "-n1");
      hotes = [H[0], p, loin(H[0], p)];
      noeuds.push(p.corps);
    }
    const seul = hotes.length === 1;
    for (const h of hotes) {
      h.id = h.corps.id;
      h.min = Math.max(h.min, h.membres ? 0 : h.rayon * 2.6, 0.004);
      h.L = h.lum.reduce((s, x) => s + x.L, 0);
      const T = h.lum.reduce((s, x) => s + x.T * x.L, 0) / h.L, [sc, sf] = limitesTemperees(T);
      h.zone = [Math.sqrt(h.L / sc), Math.sqrt(h.L / sf)];
    }
    /* planètes : chacune choisit un hôte capable et une distance dans sa plage d'éclairement, puis on écarte les voisines.
       Soixante tirages au plus ; on garde le premier où tout le monde est bien, sinon le moins mauvais. */
    const aFaire = [];
    for (const [type, n] of compte) for (let i = 0; i < n; i++) {
      const g = melanger(graine, 1000 + (code(type) >>> 8) + i);
      aFaire.push({ type, graine: g, m: planete({ type, graine: g, lunes: 0 }).masseTerre });
    }
    const ecartMin = (p, q, M) => {
      const h = Math.cbrt(((p.m + q.m) * MTERRE) / (3 * M)) / 2, D = 12;
      return Math.max((p.a * (1 + p.e + D * h)) / Math.max(0.05, 1 - q.e - D * h), p.a * 1.18);
    };
    let mieux = null;
    for (let essai = 0; essai < (hotes.length ? 60 : 0); essai++) {
      const re = hasard(melanger(melanger(graine, 77), essai)), plan = hotes.map((h) => ({ h, l: [] }));
      let peine = 0;
      for (const f of aFaire) {
        const d = TYPES_PLANETES[f.type];
        if (!d.S) continue;
        const places = plan.map((p) => {
          const h = p.h;
          let a0 = Math.sqrt(h.L / d.S[1]), a1 = Math.sqrt(h.L / d.S[0]);
          if (/tellurique|ocean|oeil/.test(f.type)) { a0 = Math.max(a0, h.zone[0] * 1.02); a1 = Math.min(a1, h.zone[1] * 0.94); }
          a1 = Math.min(a1, Math.max(60, a0 * 1.5)); // pas d'orbites d'un million d'années
          return { p, bas: Math.max(a0, h.min * (h.membres ? 1.3 : 1.08)), haut: Math.min(a1, h.max * 0.78), voulu: Math.sqrt(a0 * a1) };
        });
        const bons = places.filter((s) => s.haut > s.bas * 1.02), s = bons[Math.floor(re() * bons.length)];
        const e = entre(re, 0.003, d.serree || d.verrouillee ? 0.012 : aFaire.length > 4 ? 0.05 : 0.12);
        if (s) s.p.l.push({ f, m: f.m, a: entreLog(re, s.bas, Math.min(s.haut, s.bas * 40)), haut: s.haut, e: e * (s.p.h.membres ? 0.4 : 1) });
        else { // aucun hôte ne convient : la place stable la plus proche de sa plage, et on le dit
          peine += 5;
          const z = places.filter((q) => q.p.h.max * 0.78 > q.p.h.min * 1.3).sort((x, y) => { const d = (q) => Math.abs(Math.log(clamp(q.voulu, q.p.h.min * 1.3, q.p.h.max * 0.78) / q.voulu)); return d(x) - d(y); })[0];
          if (z) z.p.l.push({ f, m: f.m, a: clamp(z.voulu, z.p.h.min * 1.3, z.p.h.max * 0.78), haut: Infinity, e: e * 0.4, hors: true });
        }
      }
      for (const { h, l } of plan) {
        l.sort((x, y) => x.a - y.a);
        let avant = null;
        for (const q of l) {
          if (q.a * (1 - q.e) < h.min * (h.membres ? 1.25 : 1)) q.a = (h.min * (h.membres ? 1.27 : 1.02)) / (1 - q.e);
          if (avant) { const mini = ecartMin(avant, q, h.m); if (q.a < mini) q.a = mini * entre(re, 1, 1.12); }
          if (q.a > q.haut * 1.001) { q.hors = true; peine += Math.log(q.a / q.haut) + 0.3; }
          if (q.a * (1 + q.e) > h.max * 0.86) { q.perdue = true; peine += 6; } else avant = q;
        }
      }
      if (!mieux || peine < mieux.peine) mieux = { plan, peine };
      if (peine === 0) break;
    }
    const planets = [];
    for (const { h, l } of mieux?.plan ?? []) {
      const base = etoiles.length === 1 ? nom : nom + " " + lettres(h);
      l.filter((q) => !q.perdue).forEach((q, i) => {
        const t = TYPES_PLANETES[q.f.type], a = +q.a.toPrecision(6);
        const p = planete({
          type: q.f.type, graine: q.f.graine, S: h.L / (a * a), MSol: h.m, id: id + "-p" + (planets.length + 1), nom: base + " " + "bcdefghijklmnopqrst"[i],
          ...(rec.lunes === false ? { lunes: 0 } : {}), ...(!seul && h.id ? { parentId: h.id } : {}),
          orbit: { a, e: +q.e.toFixed(4), i: +entre(r, 0, t.serree ? 1 : 3.2).toFixed(2), node: angle(r), argPeri: angle(r), meanAnomaly: angle(r), periodDays: +periode(a, h.m).toPrecision(8), unit: "AU", frame: "fictional" },
        });
        if (q.hors) { p.horsZone = true; avertissements.push(p.name + " (" + t.nom.toLowerCase() + ") n’est pas à la distance habituelle de son espèce : la place était prise ou interdite."); }
        planets.push(p);
      });
      l.filter((q) => q.perdue).forEach((q) => avertissements.push(TYPES_PLANETES[q.f.type].nom + " : aucune orbite stable, laissée de côté."));
    }
    /* planètes errantes : au large, si lentes qu'on les voit immobiles */
    aFaire.filter((f) => !TYPES_PLANETES[f.type].S).forEach((f, i) => {
      const a = Math.max(etoiles.length ? 20 : 1, 3.5 * Math.max(0, ...planets.map((p) => p.orbit.a), ...hotes.map((h) => h.rayon))) * (1 + 0.4 * i);
      const p = planete({ type: f.type, graine: f.graine, id: id + "-p" + (planets.length + 1), nom: nom + (i ? " errante " + (i + 1) : " errante"),
        orbit: { a: +a.toPrecision(5), e: 0, i: +entre(r, 4, 14).toFixed(1), node: angle(r), argPeri: 0, meanAnomaly: angle(r), periodDays: 1e8, unit: "AU", frame: "fictional" } });
      p.libre = true;
      planets.push(p);
    });
    /* étoiles à disque : dans la scène, les planètes d'une protoétoile se tiennent dans les sillons, celles d'une étoile Be au-delà de son anneau */
    const D = etoiles.length === 1 && ({ protoetoile: [4.6, 7.4, 13.5, 16], be: [6.6, 8.6, 10.6] })[types[0].type ?? types[0]];
    if (D) planets.forEach((p, i) => (p.orbit.affiche = +((D[i] ?? D[D.length - 1] + 2.4 * (i - D.length + 1)) * ALLURES[types[0].type ?? types[0]].rayon).toFixed(2)));
    const net = (x) => (Number.isFinite(x) ? +x.toPrecision(4) : null);
    return {
      id, name: nom, epochISO: "2026-01-01T00:00:00Z", graine, disposition, etoiles, star: etoiles[0] ?? null, planets, noeuds, echelle: "auto",
      zones: hotes.map((h) => ({ hote: seul ? h.id ?? null : h.id, interieur: net(h.zone[0]), exterieur: net(h.zone[1]), glaces: net(2.7 * Math.sqrt(h.L)), min: net(h.min), max: net(h.max), masseSol: net(h.m) })),
      avertissements, recette: { etoiles: types, planetes: Object.fromEntries(compte), graine, ...(disposition && disposition !== "triple" ? { disposition } : {}) },
    };
  }
  const pioche = (r, poids) => {
    const l = Object.entries(poids);
    let x = r() * l.reduce((s, [, p]) => s + p, 0);
    for (const [k, p] of l) if ((x -= p) <= 0) return k;
    return l[0][0];
  };
  function auHasard(graine = Math.floor(Math.random() * 1e9), options = {}) {
    const r = hasard(melanger(graine, 0xa5a5)), n = r();
    const etoiles = [pioche(r, Object.fromEntries(Object.entries(TYPES_ETOILES).map(([k, d]) => [k, d.part])))];
    const seule = /protoetoile|magnetar|supergeante-rouge|wolf|carbonee/.test(etoiles[0]);
    const compagnes = { "naine-rouge": 4, "naine-orange": 3, "naine-jaune": 2, "naine-blanche": 2, "etoile-blanche": 1, "naine-brune": 1, "geante-rouge": 0.6, "etoile-bleue": 0.4 };
    if (!seule && n > 0.6) etoiles.push(pioche(r, compagnes));
    if (!seule && n > 0.88) etoiles.push(pioche(r, compagnes));
    const d = TYPES_ETOILES[etoiles[0]], cortege = { ...d.cortege };
    for (const t of etoiles.slice(1)) for (const [k, p] of Object.entries(TYPES_ETOILES[t].cortege)) cortege[k] = (cortege[k] || 0) + p * 0.4;
    const planetes = {}, combien = d.max ? Math.round(entre(r, Math.min(2, d.max), d.max)) : 0;
    for (let i = 0; i < combien; i++) {
      const t = pioche(r, cortege);
      planetes[t] = (planetes[t] || 0) + 1;
      cortege[t] *= t === "jupiter-chaud" || t === "oeil" ? 0 : 0.55;
      if (t === "jupiter-chaud") for (const x of ["lave", "fer"]) delete cortege[x]; // un Jupiter chaud vit seul près de son étoile
    }
    return systeme({ etoiles, planetes, graine, ...options });
  }

  /* ───────────── positions ───────────── */
  const J2000 = Date.UTC(2000, 0, 1, 12), RAD = Math.PI / 180;
  /* même calcul et même repère que positionOrbiteFictive (asteria-scenes-mondes.js) : y vers le haut, ua */
  function surOrbite(o, ms) {
    const M = (o.meanAnomaly * RAD + ((ms - J2000) / 864e5 / o.periodDays) * 2 * Math.PI) % (2 * Math.PI);
    let E = M + o.e * Math.sin(M);
    for (let i = 0; i < 7; i++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
    const x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
    const cw = Math.cos(o.argPeri * RAD), sw = Math.sin(o.argPeri * RAD), ci = Math.cos(o.i * RAD), si = Math.sin(o.i * RAD), cn = Math.cos(o.node * RAD), sn = Math.sin(o.node * RAD);
    const X = x * cw - y * sw, Y = x * sw + y * cw, u = o.unit === "km" ? 1 / UA : 1;
    return [(X * cn - Y * ci * sn) * u, Y * si * u, -(X * sn + Y * ci * cn) * u];
  }
  function positions(sys, date) {
    const ms = +date, corps = new Map(), res = new Map();
    for (const n of sys.noeuds ?? []) corps.set(n.id, n);
    for (const e of sys.etoiles ?? [sys.star]) corps.set(e.id, e);
    for (const p of sys.planets) { corps.set(p.id, p); for (const l of p.moons) corps.set(l.id, l); }
    const de = (id) => {
      if (res.has(id)) return res.get(id);
      const c = corps.get(id), q = c.orbit ? surOrbite(c.orbit, ms) : [0, 0, 0];
      if (c.parentId && corps.has(c.parentId)) { const p = de(c.parentId); q[0] += p[0]; q[1] += p[1]; q[2] += p[2]; }
      res.set(id, q);
      return q;
    };
    for (const id of corps.keys()) de(id);
    return res;
  }

  /* ═════════════ LES MATIÈRES ═════════════
     Un seul volume de bruit (96³, RVBA, 3,5 Mo, raccord parfait dans les trois sens), calculé une fois en travailleur, sert à
     toutes les étoiles : pas de projection, donc ni couture ni pôle. Une lecture donne quatre choses :
       R : distance au bord de la cellule (granules : on la seuille dans le nuanceur, le bord reste net à tout grossissement) ;
       V : bruit fin ; B : bruit large ; A : hasard propre à la cellule. */
  const COTE = 96, CELLULES = 8;
  function calculerVolume(N, P, z0, z1, dest) {
    let g = 20261226;
    const h = () => { g = (g + 1831565813) | 0; let a = Math.imul(g ^ (g >>> 15), 1 | g); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
    const pts = new Float32Array(P * P * P * 4);
    for (let i = 0; i < pts.length; i++) pts[i] = h();
    const perm = new Uint8Array(512), p0 = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(h() * (i + 1)); const t = p0[i]; p0[i] = p0[j]; p0[j] = t; }
    for (let i = 0; i < 512; i++) perm[i] = p0[i & 255];
    const GX = [1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0], GY = [1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1], GZ = [0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1];
    const s = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const perlin = (x, y, z, m, d) => {
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = s(a), v = s(b), w = s(c);
      let r = 0;
      for (let k = 0; k < 8; k++) {
        const i = k & 1, j = (k >> 1) & 1, l = k >> 2;
        const q = perm[perm[perm[((X + i) % m) + d] + ((Y + j) % m)] + ((Z + l) % m)] % 12;
        r += (i ? u : 1 - u) * (j ? v : 1 - v) * (l ? w : 1 - w) * (GX[q] * (a - i) + GY[q] * (b - j) + GZ[q] * (c - l));
      }
      return r;
    };
    for (let z = z0; z < z1; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = ((x + 0.5) / N) * P, Y = ((y + 0.5) / N) * P, Z = ((z + 0.5) / N) * P, cx = Math.floor(X), cy = Math.floor(Y), cz = Math.floor(Z);
      let f1 = 9, f2 = 9, id = 0;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const q = ((((cz + k + P) % P) * P + ((cy + j + P) % P)) * P + ((cx + i + P) % P)) * 4;
        const dx = cx + i + pts[q] - X, dy = cy + j + pts[q + 1] - Y, dz = cz + k + pts[q + 2] - Z, d = dx * dx + dy * dy + dz * dz;
        if (d < f1) { f2 = f1; f1 = d; id = pts[q + 3]; } else if (d < f2) f2 = d;
      }
      const u = x / N, v = y / N, w = z / N, o = (((z - z0) * N + y) * N + x) * 4;
      const fin = perlin(u * 8, v * 8, w * 8, 8, 0) + 0.5 * perlin(u * 16, v * 16, w * 16, 16, 31) + 0.27 * perlin(u * 32, v * 32, w * 32, 32, 77);
      const gros = perlin(u * 4, v * 4, w * 4, 4, 111) + 0.5 * perlin(u * 8, v * 8, w * 8, 8, 53) + 0.25 * perlin(u * 16, v * 16, w * 16, 16, 7);
      dest[o] = Math.min(255, ((Math.sqrt(f2) - Math.sqrt(f1)) / 0.7) * 255);
      dest[o + 1] = Math.max(0, Math.min(255, 128 + fin * 150));
      dest[o + 2] = Math.max(0, Math.min(255, 128 + gros * 165));
      dest[o + 3] = id * 255;
    }
  }
  const matieres = { volume: null, plein: 0, demande: false, images: 0 };
  /* le volume neutre (1 texel) en attendant : l'étoile est déjà là, lisse, puis sa matière apparaît par fondu */
  function volume() {
    if (matieres.volume) return matieres.volume;
    const t = new THREE.Data3DTexture(new Uint8Array([90, 128, 128, 128]), 1, 1, 1);
    t.format = THREE.RGBAFormat;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    matieres.volume = { value: t };
    matieres.pleinU = { value: 0 };
    const poser = (d) => {
      const n = new THREE.Data3DTexture(d, COTE, COTE, COTE);
      n.format = THREE.RGBAFormat;
      n.wrapS = n.wrapT = n.wrapR = THREE.RepeatWrapping;
      n.minFilter = THREE.LinearMipmapLinearFilter;
      n.magFilter = THREE.LinearFilter;
      n.generateMipmaps = true;
      n.needsUpdate = true;
      matieres.volume.value.dispose();
      matieres.volume.value = n;
      matieres.plein = 1;
    };
    const tranches = () => { // sans travailleur : une couche à la fois
      const d = new Uint8Array(COTE ** 3 * 4);
      let z = 0;
      const pas = () => { calculerVolume(COTE, CELLULES, z, z + 1, d.subarray(z * COTE * COTE * 4)); ++z < COTE ? setTimeout(pas, 0) : poser(d); };
      pas();
    };
    try {
      const url = URL.createObjectURL(new Blob([calculerVolume.toString() + ";onmessage=()=>{const d=new Uint8Array(" + COTE ** 3 * 4 + ");calculerVolume(" + COTE + "," + CELLULES + ",0," + COTE + ",d);postMessage(d,[d.buffer]);}"], { type: "text/javascript" }));
      const w = new Worker(url), fini = () => { w.terminate(); URL.revokeObjectURL(url); };
      w.onmessage = (e) => { poser(e.data); fini(); };
      w.onerror = () => { fini(); tranches(); };
      w.postMessage(0);
    } catch { tranches(); }
    return matieres.volume;
  }

  const GLSL_COMMUN = `
  precision highp float; precision highp sampler3D;
  uniform sampler3D uBruit; uniform float uPlein, uT;
  vec4 V(vec3 q){ return texture(uBruit, q * ${(1 / CELLULES).toFixed(4)}); }
  vec3 ecran(vec3 c){ return pow(clamp(1.0 - exp(-max(c, vec3(0.0))), 0.0, 1.0), vec3(0.4545)); }
  `;

  /* ═════════════ LES ÉTOILES ═════════════ */
  /* L'allure de chaque famille. Fréquences : cellules par rayon. Amplitudes : fraction de la température.
     f, a : trois échelles de cellules (grande maille, moyenne, granules vraies) et leur contraste ; u : assombrissement du bord ;
     expo ; taches [nombre, rayon min, max, température relative] ; halo [force, épaisseur, lueur, étendue] ;
     vent [filets, étirement, vitesse, force] ; flou : bord fondu dans le halo ; rayon : taille affichée dans un système. */
  const ALLURES = {
    "naine-rouge": { f: [10, 38, 900], a: [0.045, 0.03, 0.03], u: 0.86, expo: 2.1, taches: [5, 0.08, 0.25, 0.8], halo: [0.9, 0.06, 0.3, 4.5], vent: [3, 1.2, 0.05, 0.55], arcs: [5, 0.12, 0.42], eclats: 0.09, sat: 1.75, rayon: 0.8 },
    "naine-orange": { f: [30, 110, 600], a: [0.02, 0.016, 0.03], u: 0.92, expo: 2.6, taches: [4, 0.05, 0.15, 0.76], halo: [1.1, 0.085, 0.42, 5.5], vent: [4, 0.8, 0.04, 0.5], arcs: [3, 0.06, 0.16], sat: 1.9, rayon: 1.05 },
    "naine-jaune": { f: [30, 90, 260], a: [0.04, 0.035, 0.05], u: 0.66, expo: 1.55, doux: 1, taches: [6, 0.025, 0.07, 0.7], halo: [1.1, 0.085, 0.5, 6.5], vent: [4, 0.7, 0.04, 0.6], arcs: [4, 0.05, 0.14], sat: 1.6, rayon: 1.25 },
    "naine-jaune-blanche": { f: [24, 80, 230], a: [0.04, 0.032, 0.048], u: 0.66, expo: 1.6, doux: 1, taches: [3, 0.02, 0.05, 0.76], halo: [1.1, 0.09, 0.55, 7], vent: [4, 0.6, 0.04, 0.45], arcs: [1, 0.04, 0.09], sat: 1.6, rayon: 1.35 },
    "etoile-blanche": { f: [5, 26, 110], a: [0.045, 0.04, 0.035], u: 0.66, expo: 1.3, doux: 1, halo: [0.95, 0.08, 0.55, 7], vent: [3, 0.4, 0.05, 0.25], plat: 0.86, gravite: 0.2, sat: 1.7, rayon: 1.45 },
    "etoile-bleue": { f: [4, 18, 70], a: [0.075, 0.06, 0.045], u: 0.62, expo: 2.3, doux: 1, halo: [0.9, 0.11, 0.62, 8], vent: [1.1, 0.5, 0.16, 0.16], plat: 0.95, gravite: 0.1, sat: 1.9, rayon: 1.7 },
    "geante-rouge": { f: [5.5, 17, 60], a: [0.055, 0.04, 0.02], u: 0.9, expo: 2.5, halo: [0.85, 0.12, 0.28, 4.5], vent: [3, 1.2, 0.05, 0.4], flou: 0.3, bouillon: 0.012, rayon: 2.4 },
    "supergeante-rouge": { f: [1.7, 5.5, 18], a: [0.13, 0.06, 0.03], u: 0.88, expo: 2.5, halo: [0.95, 0.22, 0.26, 5], vent: [2.2, 1.6, 0.06, 0.8], flou: 0.62, bouillon: 0.075, rayon: 3.4 },
    "supergeante-bleue": { f: [2.6, 9, 30], a: [0.12, 0.08, 0.03], u: 0.5, expo: 5.0, halo: [1.1, 0.16, 0.7, 9], vent: [1.8, 0.35, 0.3, 0.62], flou: 0.25, bouillon: 0.01, sat: 1.8, rayon: 2.7 },
    "wolf-rayet": { f: [2.2, 7, 24], a: [0.14, 0.1, 0.04], u: 0.4, expo: 6.0, halo: [2.6, 0.3, 0.8, 9], vent: [2.0, 1.2, 0.9, 1.05], flou: 1, bouillon: 0.05, teinteVent: [0.16, 0.5, 0.85], braises: true, sat: 1.6, rayon: 1.15 },
    "etoile-carbonee": { f: [2.4, 7, 22], a: [0.1, 0.055, 0.03], u: 0.9, expo: 2.1, halo: [0.7, 0.2, 0.2, 9], vent: [2.4, 1.6, 0.05, 0.8], flou: 0.55, bouillon: 0.03, coquilles: [2.3, 3.7, 5.9], suie: 0.7, rayon: 2.8 },
    be: { f: [4, 16, 80], a: [0.04, 0.04, 0.02], u: 0.5, expo: 7.0, halo: [0.4, 0.07, 0.4, 7], vent: [6, 0.5, 0.3, 0.5], plat: 0.7, gravite: 0.5, disque: "be", sat: 1.8, rayon: 1.5 },
    "binaire-contact": { f: [26, 100, 400], a: [0.018, 0.015, 0.025], u: 0.9, expo: 2.9, taches: [3, 0.09, 0.2, 0.7], halo: [0.9, 0.16, 0.4, 6], vent: [3, 0.8, 0.05, 0.4], gravite: 0.4, forme: "contact", sat: 1.7, rayon: 1.05 },
    protoetoile: { f: [7, 26, 120], a: [0.035, 0.02, 0.02], u: 0.8, expo: 2.2, taches: [4, 0.12, 0.28, 0.82], chauds: true, halo: [1.0, 0.16, 0.7, 9], vent: [3, 1.5, 0.1, 0.7], disque: "proto", rayon: 0.8 },
    "naine-brune": { f: [3, 9, 40], a: [0.05, 0.03, 0.02], u: 0.85, expo: 1.0, halo: [0.22, 0.04, 0.04, 3], vent: [2, 0.5, 0, 0.2], bandes: 1, plat: 0.95, rayon: 0.55 },
    "naine-blanche": { f: [3, 12, 60], a: [0.006, 0.003, 0.001], u: 0.9, expo: 3.6, halo: [0.9, 0.06, 1.0, 13], vent: [3, 0.2, 0.02, 0.08], lentille: 0.0005, sat: 1.9, rayon: 0.24 },
    "etoile-neutrons": { f: [5, 22, 90], a: [0.03, 0.02, 0.01], u: 0.08, expo: 3.6, halo: [0.55, 0.05, 0.75, 14], vent: [2, 0.2, 0, 0.05], lentille: 0.34, calottes: 0.6, tour: 0.35, rayon: 0.16 },
    pulsar: { f: [5, 22, 90], a: [0.03, 0.02, 0.01], u: 0.08, expo: 3.4, halo: [0.6, 0.07, 0.8, 14], vent: [2, 0.2, 0, 0.05], lentille: 0.34, calottes: 1.3, champ: "dipole", faisceaux: true, tour: 1.9, rayon: 0.16 },
    magnetar: { f: [3, 11, 44], a: [0.07, 0.03, 0.01], u: 0.08, expo: 2.4, halo: [0.7, 0.1, 0.8, 13], vent: [4, 1.2, 0.3, 0.6], lentille: 0.34, calottes: 0.8, fissures: 1, champ: "tordu", tour: 0.42, eclats: 0.16, teinteVent: [0.55, 0.4, 1], rayon: 0.16 },
  };

  const PHOTO_V = `
  uniform float uPlat, uBouillon, uT, uPlein; uniform mediump sampler3D uBruit;
  attribute float force; varying vec3 vP, vN, vW; varying float vForce;
  void main(){
    vec3 p = position; vP = p; vForce = force;
    if (uBouillon > 0.0) { // la surface des géantes n'est pas ronde
      vec3 q = normalize(p);
      float b = textureLod(uBruit, (q * 1.3 + vec3(0.0, uT * 0.02, 3.1)) * 0.125, 0.0).b + 0.5 * textureLod(uBruit, (q * 3.4 - vec3(uT * 0.03, 0.0, 0.0)) * 0.125, 0.0).b - 0.75;
      p *= 1.0 + b * uBouillon * 2.4 * uPlein;
    }
    p.y *= uPlat;
    vN = normalize(mat3(modelMatrix) * vec3(normal.x, normal.y / uPlat, normal.z));
    vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
  /* lectures par pixel : 4 (déformation, plis, deux mailles), 5 de près (les vraies granules) ; 2 de plus dans une tache */
  const PHOTO_F = GLSL_COMMUN + `
  uniform vec3 uC0, uC1, uC2, uAssomb, uLueur; uniform vec3 uF, uA; uniform float uDoux; uniform vec3 uBordHalo; uniform float uKT, uExpo, uFlou, uGravite, uBandes, uLentille, uCalottes, uFissures, uSuie, uTacheT, uChauds;
  uniform vec4 uTaches[6]; uniform vec4 uEclat; uniform mat3 uVersLocal; uniform vec3 uAxe;
  varying vec3 vP, vN, vW; varying float vForce;
  vec3 teinte(float t){ return t < 1.0 ? mix(uC0, uC1, clamp((t - 0.7) / 0.3, 0.0, 1.0)) : mix(uC1, uC2, clamp((t - 1.0) / 0.25, 0.0, 1.0)); }
  // une maille de convection : cœur clair, sillon sombre ; s'efface avant de scintiller
  float maille(vec4 c, float pas){ float s = smoothstep(-0.02, 0.5 + pas * 0.4, c.r); return (mix(-1.25, 0.35 + (c.a - 0.5) * 0.7 + (c.g - 0.5) * 1.1, s)) * (1.0 - smoothstep(0.35, 1.0, pas)); }
  void main(){
    vec3 N = normalize(vN), Vu = normalize(cameraPosition - vW);
    float mu = clamp(dot(N, Vu), 0.0, 1.0);
    vec3 p = vP;
    if (uLentille > 0.01) { // la gravité courbe la lumière : on voit une partie de la face cachée (Beloborodov 2002)
      float c = 1.0 - (1.0 - mu) / (1.0 - uLentille);
      vec3 lat = normalize(N - Vu * mu + 1e-5);
      p = uVersLocal * (Vu * c + lat * sqrt(max(0.0, 1.0 - c * c)));
    }
    vec3 q = normalize(p);
    float pas = length(fwidth(p)) * 0.7;
    float T = 1.0;
    vec4 w0 = V(p * 1.55 + vec3(uT * 0.012, 3.7, -uT * 0.009));
    vec3 tord = vec3(w0.g, w0.b, w0.g + w0.b) - vec3(0.5, 0.5, 1.0);
    T += (w0.b - 0.5) * uA.x * 1.1;
    float reseau = 0.0;
    if (uBandes > 0.5) {
      // naine brune : bandes de nuages ; la chaleur du dessous luit dans les trouées
      float lat = q.y, defile = uT * (0.02 + 0.05 * sin(lat * 7.0));
      float cs = cos(defile), sn = sin(defile);
      vec3 r = vec3(q.x * cs - q.z * sn, lat, q.x * sn + q.z * cs);
      vec4 n1 = V(vec3(r.x * 2.2, lat * 5.0, r.z * 2.2) + tord * 1.6), n2 = V(vec3(r.x * 4.5, lat * 9.0, r.z * 4.5) + tord * 3.0 + n1.g);
      float bande = 0.5 + 0.5 * sin(lat * 15.0 + (n1.b - 0.5) * 5.0);
      float trou = smoothstep(0.2, 1.15, bande * 0.42 + n1.g * 0.26 + n1.b * 0.26 + (n2.b - 0.5) * 0.36 + (n2.g - 0.5) * 0.12);
      T = mix(0.8, 1.16, trou) + (n2.g - 0.5) * 0.05;
    } else {
      vec4 n1 = V(p * uF.x * 1.3 + 2.7 - uAxe * uT * 0.04);
      vec3 ride = (n1.gbg - 0.5) * vec3(1.0, 1.0, -1.0);
      vec4 c1 = V(p * uF.x + ride * 1.25 + tord * 1.5 + q * sin(uT * 0.017) * 0.7 + uAxe * uT * 0.028);
      vec4 c2 = V(p * (uF.y + sin(uT * 0.02) * 1.3) + ride.yxz * 1.8 + tord * 2.2 + uAxe * uT * 0.05);
      float m1 = maille(c1, pas * uF.x);
      reseau = 1.0 - smoothstep(0.02, 0.4, c1.r);
      T += m1 * uA.x + (n1.g - 0.5) * uA.x * 0.9 + maille(c2, pas * uF.y) * uA.y * (0.7 + 0.6 * c1.g);
      float pres = pas * uF.z;
      if (pres < 1.0) { vec4 c3 = V(p * (uF.z + sin(uT * 0.05) * 5.0) + tord * 5.0 + c1.g * 1.5); T += maille(c3, pres) * uA.z; }
    }
    if (uGravite > 0.0) T *= 1.0 + uGravite * (vForce - 1.0);
    // taches : ombre, pénombre à filaments, facules autour
    float fac = 0.0;
    for (int i = 0; i < 6; i++) {
      vec4 s = uTaches[i];
      if (s.w <= 0.0) continue;
      float d = length(p - s.xyz) / s.w;
      if (d > 2.6) continue;
      d += (w0.g - 0.5) * 0.3;
      vec3 e = normalize(cross(s.xyz, vec3(0.13, 1.0, 0.2))), k = p - s.xyz;
      vec2 a = normalize(vec2(dot(k, e), dot(k, cross(normalize(s.xyz), e))) + 1e-5);
      vec4 f = V(vec3(a * (3.0 + 2.0 * i_f(i)), d * 0.7 - uT * 0.03));
      d += (f.g - 0.5) * 0.13;
      float omb = 1.0 - smoothstep(0.36, 0.55, d + (f.r - 0.35) * 0.1), pen = 1.0 - smoothstep(0.86, 1.04, d);
      float filet = smoothstep(0.05, 0.55, V(vec3(a * 11.0, d * 0.9 - uT * 0.05)).r);
      float tt = mix(1.0, mix(1.0 - (1.0 - uTacheT) * 0.42 + (filet - 0.6) * 0.1, uTacheT, omb), pen);
      T = uChauds > 0.5 && i > 1 ? T + pen * 0.3 : T * tt;
      fac += (1.0 - pen) * smoothstep(2.5, 1.1, d);
    }
    T += fac * reseau * 0.035 * (1.4 - mu);
    if (uCalottes > 0.0) { float c = abs(dot(q, uAxe)); T += uCalottes * (smoothstep(0.90, 0.985, c) + 0.25 * smoothstep(0.6, 0.95, c)) * (0.85 + 0.3 * w0.g); }
    if (uSuie > 0.0) T -= uSuie * 0.2 * smoothstep(0.52, 0.72, w0.b + tord.x * 0.5);
    T = clamp(T, 0.35, 3.0);
    vec3 col = teinte(T) * exp(clamp(-uKT * (1.0 / T - 1.0), -5.0, 2.2));
    float k = 1.0 - mu;
    col *= max(vec3(0.0), 1.0 - uAssomb * (k * 0.9 + k * k * k * 0.1));
    if (uFissures > 0.0) { // croûte d'une étoile à neutrons qui se fend sous son champ
      vec4 c = V(p * 1.9 + tord * 0.8), d = V(p * 5.2 + tord * 1.4);
      float l = exp(-c.r * 26.0) + 0.5 * exp(-d.r * 30.0) * smoothstep(0.45, 0.7, w0.b);
      col += vec3(1.5, 0.75, 2.2) * l * (0.55 + 0.45 * sin(uT * 0.9 + c.a * 40.0)) * uFissures;
    }
    if (uEclat.w > 0.0) { float d = length(p - uEclat.xyz); col += vec3(1.7, 1.15, 0.85) * uEclat.w * (exp(-d * d * 60.0) * (0.4 + 2.0 * smoothstep(0.35, 0.0, abs(w0.g - 0.5) * 6.0)) + 0.25 * exp(-d * d * 9.0)); }
    // bord : la chromosphère, ou l'enveloppe diffuse des géantes, se fond dans le halo
    float bord = smoothstep(uFlou * 0.62 + 0.04, 0.0, mu);
    col = mix(col, uLueur, bord * (uFlou > 0.0 ? 0.94 : uDoux > 0.0 ? 0.0 : 0.12));
    vec3 I = col * uExpo;
    // étoiles claires : le bord se fond dans le halo (même couleur au raccord), sans trait
    if (uDoux > 0.0) { I *= 0.92 + 0.42 * mu * mu * mu; float f = smoothstep(0.55, 0.0, mu); I = mix(I, uBordHalo, f * f); }
    gl_FragColor = vec4(ecran(I), 1.0);
  }`.replace("i_f(i)", "float(i)");

  /* halo : un seul carré face à la caméra, au centre de l'étoile ; l'écart au centre est calculé rayon par rayon (juste même au
     ras de la surface). 2 lectures par pixel. */
  const HALO_V = `
  uniform float uE; uniform vec3 uForme; varying vec3 vW; varying float vR; varying vec3 vC;
  void main(){
    vec3 c = modelMatrix[3].xyz; float R = length(modelMatrix[0].xyz), d = length(cameraPosition - c) / R;
    vec3 z = normalize(cameraPosition - c), x = normalize(cross(abs(z.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), z)), y = cross(z, x);
    vC = c; vR = R;
    float t = uE * d / sqrt(max(d * d - uE * uE, 0.001)) * (d + 1.2) / d;
    if (d > uE * 1.06) vW = c - z * 1.2 * R + (x * position.x + y * position.y) * t * R; // derrière l'étoile : il ne la voile pas
    else { // de près, il couvre tout l'écran
      vec3 dv = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0);
      vW = cameraPosition + (dv * mat3(viewMatrix)) * (d + 1.2) * R;
    }
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
  }`;
  const HALO_F = GLSL_COMMUN + `
  uniform vec3 uCoul, uCoulVent; uniform vec4 uH, uVent, uCoq; uniform float uE, uExpo, uGerbe, uTrou; uniform vec3 uForme; uniform vec4 uLobes; uniform mat3 uVersLocal;
  varying vec3 vW, vC; varying float vR;
  void main(){
    vec3 rd = normalize(vW - cameraPosition), oc = vC - cameraPosition;
    vec3 P = (cameraPosition + rd * max(0.0, dot(oc, rd)) - vC) / vR;
    vec3 L = uVersLocal * P * uForme;
    float b = max(length(L), 0.2);
    if (uLobes.y > 0.0) {
      vec3 o = uVersLocal * (cameraPosition - vC) / vR, d = normalize(uVersLocal * rd), p1 = o - vec3(uLobes.x, 0.0, 0.0), p2 = o - vec3(uLobes.z, 0.0, 0.0);
      float b1 = length(p1 - d * dot(p1, d)) / uLobes.y, b2 = length(p2 - d * dot(p2, d)) / uLobes.w, h = clamp(0.5 + (b2 - b1) / 0.5, 0.0, 1.0);
      b = max(0.2, mix(b2, b1, h) - 0.25 * h * (1.0 - h));
    }
    float x = max(b - 1.0, 0.0), lb = log(max(b, 1.0));
    vec3 q = L / b;
    float fin = pow(clamp(1.0 - b / uE, 0.0, 1.0), 1.5);
    vec4 a = V(q * uVent.x + q * (lb * uVent.y * 2.4 - uT * uVent.z) + 5.0);
    vec4 c = V(q * uVent.x * 2.3 + q * (lb * uVent.y * 4.0 - uT * uVent.z * 1.7) + a.b * 0.8);
    float filets = clamp(1.0 + uVent.w * ((a.b - 0.5) * 3.4 + (a.g - 0.5) * 1.5 + (c.b - 0.5) * 2.0), 0.0, 3.0);
    vec3 I = uCoul * uH.x * exp(-x / uH.y) * mix(1.0, filets, clamp(x / uH.y, 0.0, 1.0) * 0.8 + 0.2);
    I += uCoul * uH.z * 0.32 / (0.35 + b * b * b * 0.65) * mix(1.0, filets, clamp(uVent.w * 0.6, 0.0, 0.85));
    I += uCoulVent * uGerbe * exp(-x * 1.15) * pow(filets * 0.66, 1.9);
    for (int i = 0; i < 3; i++) { // coquilles soufflées une à une : épaisses au bord, minces au centre
      float s = uCoq[i]; if (s <= 0.0) continue;
      float r = b / (s * (1.0 + (a.b - 0.5) * 0.10)), dedans = 1.0 - smoothstep(0.985, 1.04, r);
      I += uCoul * dedans * min(1.6, 0.16 / sqrt(max(0.012, abs(1.0 - r * r)))) * (0.35 + 1.5 * smoothstep(0.35, 0.75, c.g * 0.5 + a.g * 0.5)) * 0.42 / (1.0 + 0.55 * float(i));
    }
    if (uTrou > 0.5) I *= 0.35 + 0.65 * smoothstep(0.9, 1.0, b);
    gl_FragColor = vec4(ecran(I * uExpo * 0.62 * fin * fin), 1.0);
  }`;

  /* rubans : beaucoup de courbes en un seul appel (arcs, lignes de champ). Chaque sommet connaît le point suivant et son côté. */
  function rubans(courbes, opt) {
    const pos = [], aut = [], inf = [], teint = [], idx = [];
    courbes.forEach((c, ic) => {
      const n = c.pts.length, h = (ic * 0.618) % 1;
      for (let i = 0; i < n; i++) {
        const a = c.pts[i], b = c.pts[Math.min(n - 1, i + 1)], z = c.pts[Math.max(0, i - 1)], k = pos.length / 3;
        for (const s of [-1, 1]) { pos.push(...a); aut.push(b[0] - z[0], b[1] - z[1], b[2] - z[2]); inf.push(s, i / (n - 1), h, c.large ?? 1); teint.push(...(c.teinte ?? [1, 1, 1])); }
        if (i < n - 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("sens", new THREE.Float32BufferAttribute(aut, 3));
    g.setAttribute("info", new THREE.Float32BufferAttribute(inf, 4));
    g.setAttribute("teinte", new THREE.Float32BufferAttribute(teint, 3));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uBruit: volume(), uPlein: matieres.pleinU, uT: { value: 0 }, uLarge: { value: opt.large }, uForce: { value: opt.force }, uRap: { value: opt.vitesse ?? 0.3 }, uMin: { value: opt.min ?? 0.0012 }, uFil: { value: opt.fil ?? 0 } },
      vertexShader: `attribute vec3 sens, teinte; attribute vec4 info; uniform float uLarge, uMin; varying vec4 vI; varying vec3 vT; varying float vK;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vec3 s = mat3(modelMatrix) * sens, v = cameraPosition - w.xyz; float d = length(v), R = length(modelMatrix[0].xyz);
        float l = uLarge * info.w * R, m = max(l, d * uMin); vK = l / m;
        vec3 k = cross(normalize(s + 1e-9), v / d); w.xyz += normalize(k + 1e-9) * info.x * m; vK *= smoothstep(0.03, 0.3, length(k)); /* vu de bout, il s'efface */
        vI = info; vT = teinte;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GLSL_COMMUN + `uniform float uForce, uRap, uFil; varying vec4 vI; varying vec3 vT; varying float vK;
      void main(){ float x = abs(vI.x), u = vI.y;
        vec4 n = V(vec3(vI.x * 0.9 + vI.z * 7.0, u * 5.0 - uT * uRap, vI.z * 31.0));
        float bouts = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
        float corps = mix(exp(-x * x * 3.2) * (0.12 + 2.4 * smoothstep(0.35, 0.8, n.b) * n.g) * (0.35 + 2.6 * exp(-min(u, 1.0 - u) * 11.0)), exp(-x * x * 4.0) * (0.55 + 0.9 * pow(n.g, 3.0) * 3.0), uFil) * (1.0 - smoothstep(0.8, 1.0, x));
        gl_FragColor = vec4((1.0 - exp(-vT * corps * uForce * vK)) * bouts, 1.0); }`,
    });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    return o;
  }

  /* ── formes ── */
  const formes = new Map();
  function sphere(n) {
    if (!formes.has(n)) {
      const g = new THREE.IcosahedronGeometry(1, n);
      g.setAttribute("force", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
      formes.set(n, g);
    }
    return formes.get(n);
  }
  /* pesanteur relative aux latitudes d'une étoile aplatie : les pôles, plus proches du centre, sont plus chauds (von Zeipel) */
  function spherePlate(plat) {
    const g = new THREE.IcosahedronGeometry(1, 40), p = g.attributes.position, f = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const s2 = 1 - p.getY(i) ** 2; f[i] = Math.pow(Math.max(0.05, 1 - s2 * (1 - plat) * 2.1), 0.5); }
    g.setAttribute("force", new THREE.BufferAttribute(f, 1));
    return g;
  }
  /* deux étoiles en contact : une équipotentielle de Roche commune (rapport des masses q, remplissage 0,25) */
  function formeContact(q) {
    const om = (x, r2) => 1 / Math.sqrt(x * x + r2) + q / Math.sqrt((x - 1) ** 2 + r2);
    const O = (x, y, z) => om(x, y * y + z * z) - q * x + 0.5 * (1 + q) * (x * x + z * z); // y : axe de rotation
    let L1 = 0.5, L2 = 1.5;
    const dO = (x) => (O(x + 1e-4, 0, 0) - O(x - 1e-4, 0, 0)) / 2e-4;
    const racine = (a, b) => { for (let i = 0; i < 60; i++) { const m = (a + b) / 2; dO(a) * dO(m) <= 0 ? (b = m) : (a = m); } return (a + b) / 2; };
    L1 = racine(0.2, 0.9); L2 = racine(1.05, 2.4);
    const C = O(L1, 0, 0) * 0.72 + O(L2, 0, 0) * 0.28;
    // bouts sur l'axe, puis à chaque tranche le rayon dans chaque direction
    const bout = (a, b) => { for (let i = 0; i < 50; i++) { const m = (a + b) / 2; O(m, 0, 0) > C ? (a = m) : (b = m); } return (a + b) / 2; };
    const x0 = bout(0, -1), x1 = bout(1, L2), NX = 120, NA = 72, cx = (x0 + x1) / 2, ech = 1.35 / (x1 - x0) * 1.15;
    const pos = [], nor = [], forc = [], idx = [];
    let gmax = 0;
    for (let i = 0; i <= NX; i++) {
      const x = cx - ((x1 - x0) / 2) * Math.cos((i / NX) * Math.PI);
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a);
        let lo = 0, hi = 0.75;
        if (O(x, 0, 0) > C) for (let k = 0; k < 34; k++) { const m = (lo + hi) / 2; O(x, m * c, m * s) > C ? (lo = m) : (hi = m); }
        const y = lo * c, z = lo * s, e = 1e-4;
        const gx = O(x + e, y, z) - O(x - e, y, z), gy = O(x, y + e, z) - O(x, y - e, z), gz = O(x, y, z + e) - O(x, y, z - e), gg = Math.hypot(gx, gy, gz) || 1;
        gmax = Math.max(gmax, gg);
        pos.push((x - cx) * ech, y * ech, z * ech); nor.push(-gx / gg, -gy / gg, -gz / gg); forc.push(gg);
        if (i < NX && j < NA) { const k = i * (NA + 1) + j; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); }
      }
    }
    const g = new THREE.BufferGeometry(), eg = (k) => (0.49 * k ** (2 / 3)) / (0.6 * k ** (2 / 3) + Math.log(1 + Math.cbrt(k))); // rayon d'un lobe (Eggleton 1983)
    g.userData.lobes = [-cx * ech, eg(1 / q) * 1.05 * ech, (1 - cx) * ech, eg(q) * 1.05 * ech];
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("force", new THREE.Float32BufferAttribute(forc.map((v) => Math.pow(v / gmax, 0.32)), 1));
    g.setIndex(idx);
    return g;
  }

  /* disque de gaz d'une étoile Be : couches minces empilées, qui tournent plus vite au centre.
     Deux phases fondues l'une dans l'autre : la spirale ne s'enroule jamais. 2 lectures par pixel et par couche. */
  function disqueBe(r, rouge) {
    const R0 = 1.04, R1 = 5.2, couches = 4, NA = 96, NR = 18;
    const pos = [], inf = [], idx = [];
    for (let c = 0; c < couches; c++) {
      const h = couches > 1 ? (c / (couches - 1)) * 2 - 1 : 0, base = pos.length / 3;
      for (let j = 0; j <= NR; j++) {
        const rr = R0 * (R1 / R0) ** (j / NR), ep = 0.02 * rr ** 1.35;
        for (let i = 0; i <= NA; i++) { const a = (i / NA) * 2 * Math.PI; pos.push(rr * Math.cos(a), h * ep, rr * Math.sin(a)); inf.push(rr, h); if (i < NA && j < NR) { const k = base + j * (NA + 1) + i; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("info", new THREE.Float32BufferAttribute(inf, 2));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uBruit: volume(), uPlein: matieres.pleinU, uT: { value: 0 }, uC: { value: new THREE.Vector3(...rouge) }, uB: { value: new THREE.Vector4(R0, R1, couches, r() * 40) } },
      vertexShader: `attribute vec2 info; varying vec3 vL, vW; varying vec2 vI; void main(){ vL = position; vI = info; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GLSL_COMMUN + `uniform vec3 uC; uniform vec4 uB; varying vec3 vL, vW; varying vec2 vI;
      vec4 tourne(float ph, float r, vec3 f){ float a = -ph * 1.5 / pow(r, 1.5) , c = cos(a), s = sin(a); vec2 q = vec2(vL.x * c - vL.z * s, vL.x * s + vL.z * c) / r;
        float l = log(r); return V(vec3(q * f.x, l * f.y) + vec3(0.0, 0.0, uB.w)); }
      void main(){
        float r = vI.x, t = uT * 0.12, p0 = fract(t), p1 = fract(t + 0.5), m = abs(p0 * 2.0 - 1.0);
        vec3 f = vec3(2.2, 7.0, 0.0);
        vec4 n = mix(tourne(p0 * 8.0, r, f), tourne(p1 * 8.0, r, f), m);
        float x = (r - uB.x) / (uB.y - uB.x), anneaux = 0.55 + 0.9 * smoothstep(0.3, 0.75, n.g), bords = smoothstep(0.0, 0.12, x) * (1.0 - smoothstep(0.55, 1.0, x + (n.b - 0.5) * 0.35));
        float obl = abs(normalize(cameraPosition - vW).y);
        
        float d = (0.12 + 1.5 * n.g * n.g + 0.6 * (n.b - 0.35)) * anneaux * bords * (1.0 - vI.y * vI.y * 0.6) / pow(r, 1.05);
        vec3 c = mix(uC, vec3(1.0, 0.45, 0.5), exp(-(r - 1.0) * 1.6) * 0.35) * d * 1.75 / uB.z * 2.0 / (0.35 + obl);
        gl_FragColor = vec4(ecran(c * 0.13), 1.0);
      }`,
    });
    const o = new THREE.Mesh(g, m);
    o.renderOrder = 3;
    return o;
  }
  /* disque d'une protoétoile : une vraie surface de poussière évasée (dessus, tranche, dessous), éclairée par l'étoile qui la rase ;
     vue par la tranche, elle cache l'étoile et seuls ses deux versants luisent. 4 lectures par pixel. */
  function disquePoussiere(r) {
    const R0 = 1.55, R1 = 13, NA = 160, NR = 60, pos = [], inf = [], idx = [], profil = [];
    for (let j = 0; j <= NR; j++) { const x = R0 * (R1 / R0) ** (j / NR); profil.push([x, 0.085 * x ** 1.24 * Math.min(1, (x - R0) * 3 + 0.12), 1]); }
    for (const [x, y] of [...profil].reverse()) profil.push([x, -y, -1]);
    profil.push(profil[0]);
    profil.forEach(([x, y, c], j) => { for (let i = 0; i <= NA; i++) { const a = (i / NA) * 2 * Math.PI; pos.push(x * Math.cos(a), y, x * Math.sin(a)); inf.push(x, c); if (i < NA && j < profil.length - 1) { const k = j * (NA + 1) + i; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } } });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("info", new THREE.Float32BufferAttribute(inf, 2));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uBruit: volume(), uPlein: matieres.pleinU, uT: { value: 0 }, uB: { value: new THREE.Vector4(R0, R1, r() * 40, 0) } },
      vertexShader: `attribute vec2 info; varying vec3 vL; varying vec2 vI; void main(){ vI = info; vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: GLSL_COMMUN + `uniform vec4 uB; varying vec3 vL; varying vec2 vI;
      vec4 lit(float ph, float r, float ech){ float a = ph * 2.4 / pow(r, 1.5), c = cos(a), s = sin(a); vec2 q = vec2(vL.x * c + vL.z * s, vL.z * c - vL.x * s) / r;
        return V(vec3(q * 2.6 * ech, log(r) * 8.0 * ech + uB.z + vI.y * 2.0)); }
      void main(){
        float r = vI.x, t = uT * 0.05, p0 = fract(t), p1 = fract(t + 0.5), m = abs(p0 * 2.0 - 1.0);
        vec4 n = mix(lit(p0 * 9.0, r, 1.0), lit(p1 * 9.0 + 5.0, r, 1.0), m), f = mix(lit(p0 * 9.0, r, 3.4), lit(p1 * 9.0 + 5.0, r, 3.4), m);
        float x = (r - uB.x) / (uB.y - uB.x);
        float sillon = 1.0 - 0.8 * exp(-pow((r - 4.6) / 0.28, 2.0)) - 0.65 * exp(-pow((r - 7.4) / 0.38, 2.0));
        float grain = 0.35 + 0.95 * n.g + 0.55 * (f.g - 0.35) + 0.4 * (n.b - 0.5);
        float rase = clamp(0.5 + (n.g - 0.5) * 1.6 + (f.g - 0.5) * 0.9, 0.05, 1.6); // les crêtes prennent la lumière, les creux restent dans l'ombre
        float chaud = exp(-(r - uB.x) * 1.5), tranche = smoothstep(0.93, 1.0, x);
        float lum = (3.2 * chaud + 1.25 / (0.75 + r * 0.33)) * grain * (0.45 + 0.75 * rase) * sillon * (1.0 - 0.8 * tranche);
        vec3 c = mix(vec3(0.62, 0.30, 0.16), vec3(1.0, 0.47, 0.16), exp(-(r - uB.x) * 0.25)); c = mix(c, vec3(1.0, 0.82, 0.55), chaud);
        float al = 1.0 - smoothstep(0.42, 0.98, x + (n.b - 0.5) * 0.55 + (n.g - 0.5) * 0.3);
        gl_FragColor = vec4(ecran(c * lum) * al, al);
      }`,
    });
    const o = new THREE.Mesh(g, m);
    o.renderOrder = 1;
    return o;
  }
  /* cône de lumière : jets d'une protoétoile, faisceaux d'un pulsar */
  function cone(long, r0, r1, genre, coul) {
    const g = new THREE.CylinderGeometry(r1, r0, long, 40, 24, true);
    g.translate(0, long / 2 + (genre === "jet" ? 0.7 : 0.92), 0);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uBruit: volume(), uPlein: matieres.pleinU, uT: { value: 0 }, uC: { value: new THREE.Vector3(...coul) }, uLong: { value: long }, uSens: { value: 1 } },
      vertexShader: `varying vec3 vL, vW, vN; uniform float uT; void main(){ vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GLSL_COMMUN + `uniform vec3 uC; uniform float uLong; varying vec3 vL, vW, vN;
      void main(){ float u = clamp(vL.y / uLong, 0.0, 1.0), f = abs(dot(normalize(vN), normalize(cameraPosition - vW))); f = pow(f, 2.6);
        ${genre === "jet" ? `vec4 n = V(vec3(vL.xz * 1.2, vL.y * 0.55 - uT * 0.5)), k = V(vec3(vL.xz * 0.25 + 1.0, vL.y * 0.42 - uT * 0.5));
        float noeud = 0.12 + 3.4 * smoothstep(0.5, 0.74, k.b) * (0.5 + n.g) + 0.5 * n.g;
        vec3 c = mix(uC, vec3(1.0, 0.34, 0.26), smoothstep(0.08, 0.6, u)) * f * noeud * (exp(-u * 3.4) * 1.2 + 0.1 * (1.0 - u)) * smoothstep(0.75, 2.4, vL.y) * smoothstep(1.0, 0.7, u);
        gl_FragColor = vec4(1.0 - exp(-c * 0.75), 1.0);` : `vec4 n = V(vec3(vL.xz * 0.7, vL.y * 0.35 - uT * 2.4));
        vec3 c = uC * f * (0.75 + 0.6 * n.g) * (exp(-u * 5.0) * 1.3 + 0.16 * exp(-u * 1.8)) * smoothstep(1.0, 0.6, u);
        gl_FragColor = vec4(1.0 - exp(-c * 1.1), 1.0);`} }`,
    });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.renderOrder = 4;
    return o;
  }
  /* poussières d'un vent de Wolf-Rayet, en un appel : grumeaux qui s'éloignent */
  function braises(r, n, coul) {
    const d = new Float32Array(n * 3), i = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) { const z = r() * 2 - 1, a = r() * 6.2832, s = Math.sqrt(1 - z * z); d.set([s * Math.cos(a), z, s * Math.sin(a)], k * 3); i.set([r(), r()], k * 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(d, 3));
    g.setAttribute("info", new THREE.BufferAttribute(i, 2));
    const o = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Vector3(...coul) }, uHaut: { value: 800 } },
      vertexShader: `attribute vec2 info; uniform float uT, uHaut; varying float vA; void main(){ float u = fract(info.x + uT * (0.05 + 0.05 * info.y)), r = 1.0 + 7.5 * u; vec4 m = modelViewMatrix * vec4(position * r, 1.0);
        gl_Position = projectionMatrix * m; float R = length(modelMatrix[0].xyz); gl_PointSize = clamp((0.05 + 0.24 * info.y * u) * R * projectionMatrix[1][1] * uHaut * 0.5 / max(0.05, -m.z), 1.5, 60.0); vA = smoothstep(0.0, 0.12, u) * pow(1.0 - u, 1.5) * (0.3 + 0.7 * info.y); }`,
      fragmentShader: `precision highp float; uniform vec3 uC; varying float vA; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); gl_FragColor = vec4(uC * vA * exp(-d * 4.0) * (1.0 - smoothstep(0.7, 1.0, d)) * 0.5, 1.0); }`,
    }));
    o.frustumCulled = false;
    return o;
  }

  const surSphere = (r, latMax = 1) => { const z = (r() * 2 - 1) * latMax, a = r() * 2 * Math.PI, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unite = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  function arcs(r, taches, n, h0, h1, coul) {
    const l = [];
    for (let k = 0; k < n; k++) {
      const s = taches.length ? unite(taches[k % taches.length].slice(0, 3)) : surSphere(r, 0.8), t = unite(croix(s, surSphere(r))), h = entre(r, h0, h1), ec = h * entre(r, 0.5, 0.95), nb = 15, b = croix(s, t);
      for (let j = 0; j < nb; j++) {
        const f = (j / (nb - 1) - 0.5) * 2, hh = h * (0.45 + 0.6 * r()), dev = f * h * 0.35, pts = [];
        for (let i = 0; i <= 28; i++) {
          const u = i / 28, a = Math.PI * u, x = -Math.cos(a) * ec, z = Math.sin(a) * hh, d = dev * (0.4 + Math.sin(a));
          const p = [0, 1, 2].map((c) => s[c] + t[c] * x + b[c] * d), lp = Math.hypot(...p);
          pts.push(p.map((v) => (v / lp) * (0.995 + z)));
        }
        l.push({ pts, large: entre(r, 0.4, 1.3) * Math.min(1, h / 0.16), teinte: coul.map((v) => v * (0.25 + 1.1 * r() ** 2)) });
      }
    }
    return l;
  }
  /* lignes d'un dipôle : r = L sin²θ ; `tord` les enroule (magnétar) */
  function lignesDeChamp(tord, coul) {
    const l = [];
    for (const [L, n] of tord ? [[1.7, 9], [2.6, 10], [4.2, 9]] : [[2.4, 8], [4.2, 9], [7.5, 9]])
      for (let k = 0; k < n; k++) {
        const a0 = (k / n) * 2 * Math.PI + L, th0 = Math.asin(Math.sqrt(1 / L)), pts = [];
        for (let i = 0; i <= 48; i++) { const u = i / 48, th = th0 + (Math.PI - 2 * th0) * u, R = L * Math.sin(th) ** 2, a = a0 + (tord ? 1.9 * (u - 0.5) + 0.25 * Math.sin(u * 9 + k) : 0); pts.push([R * Math.sin(th) * Math.cos(a), R * Math.cos(th), R * Math.sin(th) * Math.sin(a)]); }
        l.push({ pts, teinte: coul.map((v) => v * (1.5 / L + 0.25)), large: 1 });
      }
    return l;
  }

  /* rend { objet, loin, vivre, dispose… } ; tout est dans `loin`, à toutes les distances */
  function modeleEtoile(def) {
    const { type, graine } = def.fabrique, A = ALLURES[type], r = hasard(melanger(graine, 0xe701)), T0 = def.temperatureK, vol = volume();
    const loin = new THREE.Group(), corps = new THREE.Group(), animes = [];
    loin.add(corps);
    const Tc = Math.min(T0, 45000);
    let c = [0.7, 1, 1.25].map((k) => couleurEtoile(Tc * k, A.sat ?? 1.7));
    if (type === "etoile-carbonee") c = [[0.5, 0.03, 0.01], [1, 0.115, 0.035], [1, 0.3, 0.09]];
    if (type === "naine-brune") c = T0 > 1500 ? [[0.2, 0.018, 0.03], [0.62, 0.07, 0.06], [1, 0.33, 0.14]] : [[0.09, 0.01, 0.035], [0.3, 0.03, 0.075], [0.85, 0.17, 0.15]];
    if (type === "supergeante-rouge" || type === "geante-rouge") c = c.map((x) => [x[0], x[1] * 0.72, x[2] * 0.6]); // bandes de l'oxyde de titane
    if (type === "naine-rouge") c = c.map((x) => [x[0], x[1] * 0.66, x[2] * 0.6]);
    if (/neutrons|pulsar|magnetar/.test(type)) c = type === "magnetar" ? [[0.2, 0.17, 0.6], [0.5, 0.45, 1], [0.95, 0.85, 1]] : [[0.12, 0.24, 0.62], [0.36, 0.56, 1], [0.85, 0.93, 1]];
    const dore = { "naine-orange": 0.8, "naine-jaune": 0.62, "binaire-contact": 0.65, "naine-jaune-blanche": 0.8 }[type]; // le jaune d'usage
    if (dore) c = c.map((x) => [x[0], x[1] * (0.8 + 0.2 * dore), x[2] * dore]);
    const vec = (a) => new THREE.Vector3(...a);
    const taches = [];
    if (A.taches) for (let i = 0, n = A.taches[0]; i < n; i++) taches.push([...surSphere(r, type === "naine-rouge" || type === "binaire-contact" ? 0.93 : 0.6), entreLog(r, A.taches[1], A.taches[2])]);
    const q = type === "binaire-contact" ? entre(r, 0.32, 0.75) : 0, geo = A.forme ? formeContact(q) : A.plat && A.plat < 0.99 ? spherePlate(A.plat) : sphere(40);
    if (A.forme) { // taches posées sur la vraie surface
      const p = geo.attributes.position;
      for (const t of taches) { const i = Math.floor(r() * p.count); t[0] = p.getX(i); t[1] = p.getY(i); t[2] = p.getZ(i); }
    }
    const lueur = c[1].map((v, i) => v * A.halo[0] * 0.62 * (type === "wolf-rayet" ? 1 : 1) + c[0][i] * 0.05), cat = (a) => a.map((v) => v);
    const axe = A.champ || A.calottes ? unite([Math.sin(0.62), Math.cos(0.62), 0]) : unite([0.3, 0.8, 0.5]);
    const versLocal = { value: new THREE.Matrix3() }, temps = { value: 0 }, eclat = { value: new THREE.Vector4(1, 0, 0, 0) };
    const uk = Math.min(9, 26160 / T0), u = A.u;
    const mat = new THREE.ShaderMaterial({
      vertexShader: PHOTO_V, fragmentShader: PHOTO_F,
      uniforms: {
        uBruit: vol, uPlein: matieres.pleinU, uT: temps, uPlat: { value: A.plat ?? 1 }, uBouillon: { value: A.bouillon ?? 0 },
        uC0: { value: vec(c[0]) }, uC1: { value: vec(c[1]) }, uC2: { value: vec(c[2]) }, uAssomb: { value: vec(c[1][2] > 0.95 ? [Math.min(1, u * 1.12), u, u * 0.62] : [u * 0.76, u, Math.min(1, u * 1.13)]) }, uLueur: { value: vec(lueur) },
        uF: { value: vec(A.f) }, uA: { value: vec(cat(A.a)) }, uKT: { value: Math.max(uk, 2.2) }, uExpo: { value: A.expo }, uDoux: { value: A.doux ?? 0 }, uBordHalo: { value: vec(c[1].map((v) => v * (A.halo[0] + A.halo[2] * 0.32) * A.expo * (A.doux ? 1.3 : 1) * 0.62 * (1 - 1 / A.halo[3]) ** 3)) }, uFlou: { value: A.flou ?? 0 }, uGravite: { value: A.gravite ?? 0 },
        uBandes: { value: A.bandes ?? 0 }, uLentille: { value: A.lentille ?? 0 }, uCalottes: { value: A.calottes ?? 0 }, uFissures: { value: A.fissures ?? 0 }, uSuie: { value: A.suie ?? 0 },
        uTacheT: { value: A.taches?.[3] ?? 1 }, uChauds: { value: A.chauds ? 1 : 0 }, uTaches: { value: Array.from({ length: 6 }, (_, i) => new THREE.Vector4(...(taches[i] ?? [1, 0, 0, 0]))) },
        uEclat: eclat, uVersLocal: versLocal, uAxe: { value: vec(axe) },
      },
    });
    const surface = new THREE.Mesh(geo, mat);
    surface.userData.surface = true;
    corps.add(surface);
    const cv = A.teinteVent ?? c[1];
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: HALO_V, fragmentShader: HALO_F, transparent: true, depthTest: A.disque !== "proto", // la lueur passe devant sa poussière
      depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uBruit: vol, uPlein: matieres.pleinU, uT: temps, uCoul: { value: vec(c[1].map((v) => Math.max(v, 0.02))) }, uCoulVent: { value: vec(cv) }, uH: { value: new THREE.Vector4(...A.halo) }, uVent: { value: new THREE.Vector4(...A.vent) },
        uCoq: { value: new THREE.Vector4(...(A.coquilles ?? [0, 0, 0]), 0) }, uE: { value: A.halo[3] }, uExpo: { value: A.expo * (A.doux ? 1.3 : 1) }, uTrou: { value: A.disque === "proto" ? 1 : 0 }, uLobes: { value: new THREE.Vector4(...(geo.userData.lobes ?? [0, 0, 0, 0])) }, uForme: { value: new THREE.Vector3(1, 1 / (0.2 + 0.8 * (A.plat ?? 1)), 1) }, uGerbe: { value: type === "wolf-rayet" ? 0.36 : type === "supergeante-bleue" ? 0.2 : type === "magnetar" ? 0.25 : 0 }, uVersLocal: versLocal,
      },
    }));
    halo.frustumCulled = false;
    halo.renderOrder = 2;
    halo.userData.halo = true;
    loin.add(halo);
    if (A.arcs) {
      const o = rubans(arcs(r, taches, A.arcs[0], A.arcs[1], A.arcs[2], type === "naine-rouge" ? [1, 0.4, 0.2] : [1, 0.2, 0.09]), { large: 0.0055, force: type === "naine-rouge" ? 0.5 : 0.3, vitesse: 0.35, min: 0.0009 });
      corps.add(o); animes.push(o); o.renderOrder = 3;
    }
    if (A.disque) {
      const o = A.disque === "be" ? disqueBe(r, [1, 0.12, 0.13]) : disquePoussiere(r);
      loin.add(o); animes.push(o);
    }
    if (type === "protoetoile") for (const s of [1, -1]) { const o = cone(17, 0.16, 1.7, "jet", [0.35, 0.8, 0.95]); o.rotation.x = s > 0 ? 0 : Math.PI; loin.add(o); animes.push(o); }
    const incline = new THREE.Group();
    if (A.champ) {
      incline.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec(axe));
      const o = rubans(lignesDeChamp(A.champ === "tordu", A.champ === "tordu" ? [0.62, 0.35, 1] : [0.3, 0.6, 1]), { large: 0.012, force: 1.3, vitesse: 0.8, fil: 1 });
      incline.add(o); animes.push(o); o.renderOrder = 3; corps.add(incline);
      if (A.faisceaux) for (const s of [1, -1]) for (const [l, a, b, k] of [[30, 0.12, 4.6, 0.75], [30, 0.06, 1.9, 1.3]]) { const f = cone(l, a, b, "faisceau", [0.3 * k, 0.6 * k, 1 * k]); f.rotation.x = s > 0 ? 0 : Math.PI; incline.add(f); animes.push(f); }
    }
    if (A.braises) { const o = braises(r, 900, [0.5, 0.75, 0.95]); loin.add(o); animes.push(o); }
    let t = r() * 200, dernier = -9;
    const inv = new THREE.Matrix4();
    halo.onBeforeRender = surface.onBeforeRender = () => { versLocal.value.setFromMatrix4(inv.copy(corps.matrixWorld).invert()); const e = versLocal.value.elements, l = Math.hypot(e[0], e[1], e[2]) || 1; for (let i = 0; i < 9; i++) e[i] /= l; };
    return {
      objet: new THREE.Group(), loin, pret: true, def, preparer() {}, dessiner() {}, cacher() {}, oublier() {},
      vivre(dt, _t, camera, lumieres, hauteur) {
        t += dt; temps.value = t;
        if (matieres.pleinU.value < matieres.plein) matieres.pleinU.value = Math.min(1, matieres.pleinU.value + dt * 1.5);
        for (const o of animes) { o.material.uniforms.uT.value = t; if (o.material.uniforms.uHaut && hauteur) o.material.uniforms.uHaut.value = hauteur; }
        if (A.tour) corps.rotation.y += dt * A.tour;
        if (A.eclats) { // de temps en temps, une éruption
          if (eclat.value.w <= 0.001 && t - dernier > 4 && hasard(melanger(graine, Math.floor(t)))() < A.eclats) { const s = taches.length ? taches[Math.floor(t) % taches.length] : surSphere(hasard(Math.floor(t))); eclat.value.set(s[0], s[1], s[2], 0.02); dernier = t; }
          const a = t - dernier;
          eclat.value.w = dernier > 0 && a < 7 ? Math.min(1, a / 0.35) * Math.exp(-Math.max(0, a - 0.35) * 0.75) * 1.4 : 0;
        }
      },
      dispose() { loin.traverse((o) => { if (o.geometry && ![...formes.values()].includes(o.geometry)) o.geometry.dispose(); o.material?.dispose(); }); },
    };
  }

  /* ═════════════ LES PLANÈTES DE ROCHE, D'EAU ET DE GLACE ═════════════
     Deux petites fonctions par espèce : `hauteur` et `couleur`. Elles partent en texte dans le travailleur de GLOBE (asteria-globe.js) et ne
     voient que leurs arguments : d (direction), p (paramètres tirés de la graine), B (bruits de P1). hauteur rend p.A × (−1 à 1) mètres.
     `matiere` : le même bout de nuanceur sert de près (GLOBE.terrain) et de loin (ci-dessous), donc le fondu ne change rien.
     +X (longitude 0) est la face tournée vers l'étoile des planètes verrouillées. */
  const teinteVegetation = [[[40, 66, 30], [104, 116, 56]], [[36, 62, 40], [92, 112, 72]], [[74, 44, 26], [140, 92, 46]], [[52, 36, 60], [112, 82, 108]], [[24, 54, 52], [78, 112, 98]]];
  /* le rivage suit le grain : il reste découpé et net à toute altitude */
  const RIVAGE = `float large=smoothstep(.003,.0004,fp);float eau=smoothstep(.5-.32*(1.-large)-.03,.5+.32*(1.-large)+.03,masque+rug*.34*large);n=normalize(mix(n,N+(g1.gba+g2.gba-1.)*.022*large,eau));`;
  const ESPECES = {
    tellurique: {
      a: 0.03, mer: true, air: { couleur: [0.3, 0.55, 1], soir: [1, 0.45, 0.18], epaisseur: 0.012, force: 1, brume: 0.42 }, grain: { genre: "mixte", force: 0.24 }, expo: 0.6,
      params: (r, d) => { const v = teinteVegetation[r() < 0.5 ? 0 : Math.floor(r() * 5)]; return { m: entre(r, -0.13, 0.1), froid: clamp((286 - d.temperatureK) / 90, -0.2, 0.25), foret: v[0], herbe: v[1], sec: entre(r, -0.12, 0.12) }; },
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.7 + 9, y * 1.7, z * 1.7, 3), v = B.fbm(x * 1.7, y * 1.7 + 5, z * 1.7 - 4, 3);
        const c = B.fbm(x * 1.15 + w * 0.8, y * 1.15 + v * 0.8, z * 1.15 + w * 0.5, 7) * 1.7 + p.m;
        if (c < 0) return Math.max(-1, c * 1.5) * p.A;
        const q = B.bruit(x * 1.5 + 20 + w, y * 1.5 + v, z * 1.5), chaine = Math.exp(-q * q * 26);
        const h = c * 0.3 + chaine * B.crete(x * 4.6 + w * 2, y * 4.6, z * 4.6 + v * 2, 8) * B.lisse(0, 0.16, c) * 1.05 + (B.crete(x * 8 + 3, y * 8, z * 8, 5) - 0.3) * 0.12 * B.lisse(0.02, 0.2, c);
        return Math.min(1, h) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const u = h / p.A, lat = Math.abs(d[1]), n = B.fbm(d[0] * 5, d[1] * 5, d[2] * 5, 5), g = B.fbm(d[0] * 21 + 4, d[1] * 21, d[2] * 21, 4);
        const t = 1.02 - lat * lat * 1.12 - Math.max(0, u) * 0.75 + n * 0.16 + g * 0.05 - p.froid;
        const mix = (a, b, k) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
        let c;
        if (u <= 0) {
          const f = Math.min(1, -u * 2.2);
          c = mix([40, 104, 112], [16, 54, 80], B.lisse(0, 0.12, f)); c = mix(c, [5, 18, 40], B.lisse(0.1, 0.9, f));
          c = mix(c, [226, 236, 242], B.lisse(0.1, 0.03, t + g * 0.05)); o[3] = 255 * (1 - B.lisse(0.1, 0.03, t));
        } else {
          const cel = Math.cos(lat * 1.5708 * 6) * 0.16, hum = 0.57 + n * 0.75 + B.fbm(d[0] * 1.6 + 7, d[1] * 1.6, d[2] * 1.6, 4) * 0.8 + cel + p.sec - u * 0.2;
          c = mix([176, 146, 106], [138, 112, 80], 0.5 + g); c = mix(c, p.herbe, B.lisse(0.34, 0.52, hum)); c = mix(c, p.foret, B.lisse(0.5, 0.7, hum) * B.lisse(0.25, 0.4, t));
          c = mix(c, [118, 112, 92], B.lisse(0.36, 0.22, t)); c = mix(c, [112, 98, 86], B.lisse(0.12, 0.34, pente + g * 0.08) * 0.85);
          c = mix(c, [240, 244, 250], B.lisse(0.2, 0.09, t - pente * 0.2)); c = mix([158, 142, 108], c, B.lisse(0.006, 0.024, u)); o[3] = 255 * (1 - B.lisse(0, 0.016, u));
        }
        const k = 1 + g * 0.24 * (u > 0 ? 1 : 0.2); o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
      },
      matiere: RIVAGE + `eclat=eau*.36;mat=mix(.6,.21,eau);alb*=mix((1.+rug*.55)*mix(vec3(.84,.95,1.1),vec3(1.14,1.04,.8),clamp(.5+(g2.r+g3.r-1.)*1.6,0.,1.)),vec3(1.),eau);`,
      nuages: { couvert: [0.36, 0.6], couleur: [1, 1, 1], cyclones: 6 },
    },
    ocean: {
      a: 0.022, mer: true, air: { couleur: [0.28, 0.6, 1], soir: [1, 0.5, 0.25], epaisseur: 0.015, force: 1.1, brume: 0.5 }, grain: { genre: "mixte", force: 0.2 }, expo: 0.62,
      params: (r) => ({ m: entre(r, -0.62, -0.42), ton: r() }),
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 2, y * 2 + 3, z * 2, 3), f = B.fbm(x * 1.3 + w, y * 1.3, z * 1.3 - w, 6);
        const arc = B.bruit(x * 1.9 + w * 1.6, y * 1.9 + 8, z * 1.9), a = Math.exp(-arc * arc * 60), ile = a * B.crete(x * 9, y * 9, z * 9, 7) * 1.5 * B.lisse(-0.2, 0.25, B.bruit(x * 3.1, y * 3.1, z * 3.1 + 5));
        return Math.min(1, Math.max(-1, f * 0.9 + p.m + ile)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const u = h / p.A, lat = Math.abs(d[1]), g = B.fbm(d[0] * 17, d[1] * 17, d[2] * 17, 4), e = B.fbm(d[0] * 3 + g * 0.2, d[1] * 6, d[2] * 3, 5);
        const mix = (a, b, k) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
        let c; const glace = B.lisse(0.86, 0.95, lat + g * 0.08 + e * 0.1);
        if (u <= 0) { const f = -u; c = mix([84, 176, 168], [26, 104, 128], B.lisse(0, 0.12, f)); c = mix(c, mix([8, 42, 78], [10, 56, 76], p.ton), B.lisse(0.06, 0.4, f)); c = mix(c, [4, 20, 46], B.lisse(0.35, 0.95, f + e * 0.35)); o[3] = 255 * (1 - glace); }
        else { c = mix([206, 192, 152], [52, 78, 40], B.lisse(0.02, 0.07, u + g * 0.03)); c = mix(c, [84, 74, 66], B.lisse(0.14, 0.4, pente)); o[3] = 255 * (1 - B.lisse(0, 0.02, u)); }
        c = mix(c, [224, 238, 246], glace); o[0] = c[0]; o[1] = c[1]; o[2] = c[2];
      },
      matiere: RIVAGE + `eclat=eau*.4;mat=mix(.6,.2,eau);alb*=1.+rug*.36*(1.-eau);`,
      nuages: { couvert: [0.45, 0.7], couleur: [1, 1, 1], cyclones: 9 },
    },
    desert: {
      a: 0.03, air: { couleur: [0.82, 0.62, 0.42], soir: [0.45, 0.6, 0.95], epaisseur: 0.011, force: 0.8, brume: 0.55 }, grain: { genre: "dunes", force: 0.2 }, expo: 0.55,
      params: (r) => { const t = [[[196, 152, 108], [138, 86, 56], [84, 54, 42]], [[206, 180, 140], [160, 120, 84], [104, 78, 60]], [[184, 124, 90], [130, 70, 52], [74, 42, 38]], [[206, 188, 150], [142, 122, 92], [88, 76, 62]]][Math.floor(r() * 4)]; return { t, crat: entre(r, 0.05, 0.35), can: entre(r, 0.6, 1.2) }; },
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.4 + 2, y * 1.4, z * 1.4, 4), v = B.fbm(x * 2.2, y * 2.2 + 9, z * 2.2, 4);
        let h = w * 1.1 + B.crete(x * 3 + w, y * 3, z * 3 + v, 7) * 0.5 * B.lisse(0, 0.35, w);
        const pl = Math.floor(h * 7) / 7, f = h * 7 - Math.floor(h * 7); h = h * 0.45 + (pl + B.lisse(0.62, 1, f) / 7) * 0.55;            // plateaux en marches
        const c = Math.abs(B.bruit(x * 2.1 + v * 1.4, y * 2.1 + w, z * 2.1 + 4)), k = Math.abs(B.bruit(x * 6 + v * 2, y * 6 + w * 2, z * 6));
        h -= (B.lisse(0.075, 0.0, c) * 0.55 + B.lisse(0.06, 0, k) * 0.2) * p.can * B.lisse(-0.15, 0.2, w);                                  // canyons et leurs affluents
        return Math.max(-1, Math.min(1, h + B.cratere(x * 5, y * 5, z * 5, p.crat) * 0.35)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const u = h / p.A, g = B.fbm(d[0] * 14, d[1] * 14, d[2] * 14, 5), n = B.fbm(d[0] * 2.4 + 3, d[1] * 2.4, d[2] * 2.4, 5), s = Math.sin(u * 46 + g * 2) * 0.5 + 0.5;
        let k = B.lisse(-0.3, 0.45, u + n * 0.9); const q = B.lisse(0.05, 0.3, pente);
        for (let i = 0; i < 3; i++) { const a = p.t[0][i] + (p.t[1][i] - p.t[0][i]) * k, b = p.t[2][i] + (p.t[1][i] - p.t[2][i]) * s; o[i] = (a + (b - a) * q) * (1 + g * 0.22); }
        const sel = B.lisse(-0.42, -0.6, u + g * 0.1) * 0.7, gel = B.lisse(0.93, 0.98, Math.abs(d[1]) + g * 0.05);
        for (let i = 0; i < 3; i++) { o[i] += ([232, 224, 206][i] - o[i]) * sel; o[i] += ([236, 236, 236][i] - o[i]) * gel; }
        o[3] = 255 * (1 - q);
      },
      matiere: `alb*=(1.+rug*.34)*mix(vec3(.86,.94,1.06),vec3(1.12,1.04,.9),clamp(.5+(g2.r+g3.r-1.)*1.5,0.,1.));`,
      nuages: { couvert: [0.62, 0.9], couleur: [1, 0.88, 0.7], cyclones: 2, force: 0.55 },
    },
    glace: {
      a: 0.02, poudre: true, grain: { genre: "craquelures", force: 0.14 }, expo: 0.46,
      params: (r) => { const t = [[[232, 240, 246], [168, 196, 214], [132, 78, 48]], [[226, 240, 248], [128, 178, 206], [48, 126, 160]], [[238, 226, 218], [196, 170, 164], [150, 92, 84]], [[222, 224, 218], [168, 172, 170], [92, 96, 92]]][Math.floor(r() * 4)]; return { t, f: entre(r, 0.7, 1.3), crat: entre(r, 0.02, 0.22) }; },
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.2, y * 1.2 + 4, z * 1.2, 4), v = B.fbm(x * 3, y * 3, z * 3 + 7, 4);
        let h = w * 0.55 + v * 0.18;
        for (let i = 0; i < 4; i++) { const s = 1.1 + i * 0.85, c = Math.abs(B.bruit(x * s + v * 0.4 + i * 9, y * s + w * 0.5, z * s - i * 5)); const l = 0.056 - i * 0.004; h += (B.lisse(l * 2.6, l, c) * 0.3 - B.lisse(l, 0, c) * 0.62) * p.f * (1 - i * 0.18); } // failles à deux lèvres
        const e = B.cellules(x * 6 + w, y * 6, z * 6 + v); h += (B.lisse(0, 0.12, e[1] - e[0]) - 1) * 0.12 * B.lisse(0, 0.3, v);
        return Math.max(-1, Math.min(1, h + B.cratere(x * 4, y * 4, z * 4, p.crat) * 0.5)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.2, y * 1.2 + 4, z * 1.2, 4), v = B.fbm(x * 3, y * 3, z * 3 + 7, 4), g = B.fbm(x * 15, y * 15, z * 15, 5), n = B.fbm(x * 2, y * 2 + 11, z * 2, 5);
        let f = 0; for (let i = 0; i < 4; i++) { const s = 1.1 + i * 0.85, c = Math.abs(B.bruit(x * s + v * 0.4 + i * 9, y * s + w * 0.5, z * s - i * 5)); f = Math.max(f, B.lisse(0.085, 0.01, c + g * 0.03) * (0.95 - i * 0.17)); }
        const k = B.lisse(-0.12, 0.3, n + g * 0.45);
        for (let i = 0; i < 3; i++) { let c = p.t[1][i] + (p.t[0][i] - p.t[1][i]) * k; c += (p.t[2][i] - c) * f * 0.78; o[i] = c * (1 + g * 0.14); }
        o[3] = 255 * (1 - f);
      },
      matiere: `alb*=(1.+rug*.2)*mix(vec3(.82,.93,1.05),vec3(1.05,1.02,.97),clamp(.6+(g2.r+g3.r-1.)*1.8,0.,1.));eclat=.3*masque;mat=.38;`,
    },
    lave: {
      a: 0.02, poudre: true, grain: { genre: "craquelures", force: 0.2 }, expo: 0.8, nuit: [0.006, 0.003, 0.003],
      params: (r, d) => ({ io: d.fabrique.lune ? 1 : 0, s: entre(r, 0.05, 0.35), g: entre(r, 2.4, 4.2) }),
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 2, y * 2 + 4, z * 2, 4), jour = p.io ? B.fbm(x * 1.6 + 5, y * 1.6, z * 1.6, 3) * 1.4 - 0.25 : x - p.s + w * 0.5;
        const e = B.cellules(x * p.g + w * 0.8, y * p.g + w * 0.6, z * p.g), b = B.lisse(0, 0.16, e[1] - e[0]), mer = B.lisse(-0.02, 0.14, jour);
        const terre = w * 0.6 + B.crete(x * 4 + w, y * 4, z * 4, 7) * 0.7 + (b - 1) * 0.25;
        return Math.max(-1, Math.min(1, terre * (1 - mer) + (-0.45 + b * 0.05 * e[2]) * mer)) * p.A;
      },
      /* masque : lave à nu. Les plaques de croûte dérivent sur l'océan, leurs joints rougeoient ; la nuit, quelques fissures seulement. */
      couleur(d, h, pente, p, B, o) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 2, y * 2 + 4, z * 2, 4), g = B.fbm(x * 16, y * 16, z * 16, 5), jour = p.io ? B.fbm(x * 1.6 + 5, y * 1.6, z * 1.6, 3) * 1.4 - 0.25 : x - p.s + w * 0.5;
        const e = B.cellules(x * p.g + w * 0.8, y * p.g + w * 0.6, z * p.g), a = e[1] - e[0], f = B.cellules(x * p.g * 3.1 + g * 0.5, y * p.g * 3.1, z * p.g * 3.1 + w), b = f[1] - f[0];
        const mer = B.lisse(-0.02, 0.14, jour), chaud = p.io ? 0 : B.lisse(0.45, 1, x + w * 0.4);
        let l = Math.max(B.lisse(0.1, 0.0, a + g * 0.05), B.lisse(0.08, 0, b + g * 0.05) * 0.6) * (0.35 + 0.65 * mer);
        l = Math.max(l, mer * (0.05 + 0.5 * chaud) * B.lisse(-0.1, 0.5, g + w)); l *= mer + (1 - mer) * B.lisse(0.02, 0.3, w + 0.12) * 0.75;
        const c = p.io ? [[206, 178, 92], [150, 92, 44], [236, 226, 178]] : [[52, 42, 40], [30, 24, 24], [84, 62, 52]], k = B.lisse(-0.3, 0.4, w + g * 0.5);
        for (let i = 0; i < 3; i++) { let q = c[1][i] + (c[0][i] - c[1][i]) * k; q += (c[2][i] - q) * B.lisse(0.12, 0.45, g) * 0.5; o[i] = q * (1 - mer * 0.55) * (1 + g * 0.3); }
        o[3] = 255 * Math.min(1, l);
      },
      matiere: `alb*=1.+rug*.4;float feu=clamp(masque*1.15+(g1.r+g2.r*1.3+g3.r-1.65)*.75*smoothstep(.04,.3,masque)*smoothstep(1.,.7,masque)-.04,0.,1.);feu*=.88+.12*sin(uT*.4+rug*5.);emi=vec3(1.5,.11,.012)*smoothstep(.12,.5,feu)+vec3(3.2,.95,.08)*pow(smoothstep(.35,.85,feu),2.)+vec3(3.4,2.5,1.)*pow(smoothstep(.68,1.,feu),2.);`,
    },
    carbone: {
      a: 0.024, mer: true, air: { couleur: [0.62, 0.4, 0.2], soir: [0.85, 0.3, 0.1], epaisseur: 0.012, force: 0.7, brume: 0.4 }, grain: { genre: "mixte", force: 0.3 }, expo: 0.85,
      params: (r) => ({ m: entre(r, -0.05, 0.25), crat: entre(r, 0.1, 0.4), or: r() }),
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.5 + 6, y * 1.5, z * 1.5, 4), e = B.cellules(x * 3.4 + w, y * 3.4 + w, z * 3.4);
        const h = w * 0.9 + p.m + B.crete(x * 3.4, y * 3.4 + w, z * 3.4, 8) * 0.55 * B.lisse(-0.1, 0.25, w) + B.lisse(0.2, 0, e[1] - e[0]) * 0.22 + B.cratere(x * 4, y * 4, z * 4, p.crat) * 0.5 - 0.1;
        return Math.max(-1, Math.min(1, h)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const u = h / p.A, g = B.fbm(d[0] * 15, d[1] * 15, d[2] * 15, 5), n = B.fbm(d[0] * 3, d[1] * 3 + 5, d[2] * 3, 5), a = B.lisse(0.05, 0.3, n + g * 0.4), s = B.lisse(0.12, 0.36, pente + g * 0.1), l = u <= 0 ? 1 : 0;
        const base = [44, 42, 42], roux = p.or > 0.5 ? [116, 78, 44] : [92, 60, 48], clair = [148, 142, 134];
        for (let i = 0; i < 3; i++) { let c = base[i] + (roux[i] - base[i]) * a * 0.75; c += (clair[i] - c) * s * 0.55; o[i] = l ? [16, 12, 10][i] : c * (1 + g * 0.3); }
        o[3] = l ? 255 : 0;
      },
      /* goudron luisant ; sur la roche, des éclats de diamant qui ne s'allument que sous le bon angle */
      matiere: `float gou=smoothstep(.35,.65,masque);n=normalize(mix(n,N,gou*.92));eclat=mix(.25,.75,gou);mat=mix(.42,.16,gou);alb*=1.+rug*.4*(1.-gou);float fac=smoothstep(.72,.8,g1.r)*(1.-gou);emi+=vec3(1.,.95,.85)*fac*pow(max(dot(normalize(n+(g1.gba-.5)*1.6),normalize(S+V)),0.),60.)*2.2*smoothstep(0.,.1,mu);`,
      nuages: { couvert: [0.5, 0.95], couleur: [0.62, 0.42, 0.24], cyclones: 0, force: 0.6 },
    },
    fer: {
      a: 0.024, poudre: true, grain: { genre: "crateres", force: 0.18 }, expo: 0.36,
      params: (r) => { const t = [[[128, 120, 114], [84, 77, 73], [104, 68, 52]], [[136, 124, 106], [88, 78, 66], [98, 62, 46]], [[112, 116, 124], [70, 73, 80], [88, 64, 56]]][Math.floor(r() * 3)]; return { t, crat: entre(r, 0.45, 0.8) }; },
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.6, y * 1.6, z * 1.6 + 3, 5);
        const q = B.bruit(x * 1.7 + w, y * 1.7, z * 1.7 + 9), lobe = B.lisse(-0.02, 0.05, q) * 0.3 + B.lisse(-0.02, 0.04, B.bruit(x * 3.1 + 5, y * 3.1 + w, z * 3.1)) * 0.14;   // escarpements : la planète a rétréci en refroidissant
        const h = w * 0.5 + lobe - 0.2 + B.cratere(x * 2.2, y * 2.2, z * 2.2, p.crat * 0.7) * 1.7 + B.cratere(x * 5.5 + 3, y * 5.5, z * 5.5, p.crat) * 1.1 + B.cratere(x * 13, y * 13 + 7, z * 13, p.crat) * 0.5;
        return Math.max(-1, Math.min(1, h)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const g = B.fbm(d[0] * 13, d[1] * 13, d[2] * 13, 5), n = B.fbm(d[0] * 2.6 + 8, d[1] * 2.6, d[2] * 2.6, 5), k = B.lisse(-0.3, 0.4, n + g * 0.4 + h / p.A * 0.3), ro = B.lisse(0.08, 0.35, B.fbm(d[0] * 4, d[1] * 4 - 6, d[2] * 4, 5) + g * 0.2);
        const cr = B.cratere(d[0] * 5.5 + 3, d[1] * 5.5, d[2] * 5.5, p.crat) * 0.9 + B.cratere(d[0] * 13, d[1] * 13 + 7, d[2] * 13, p.crat) * 0.6, frais = Math.max(0, cr) * 2.2;
        for (let i = 0; i < 3; i++) { let c = p.t[1][i] + (p.t[0][i] - p.t[1][i]) * k; c += (p.t[2][i] - c) * ro * 0.55; o[i] = c * (1 + g * 0.18 + frais + Math.min(0, cr) * 0.5); }
        o[3] = 255 * (1 - ro);
      },
      matiere: `alb*=1.+rug*.24;eclat=2.4*masque;mat=.42+.12*rug;`,
    },
    supervenus: {
      a: 0.02, air: { couleur: [0.95, 0.72, 0.36], soir: [0.9, 0.4, 0.14], epaisseur: 0.014, force: 1.1, brume: 0.75 }, grain: { genre: "bruit", force: 0.24 }, expo: 0.62, ambiance: [0.3, 0.2, 0.1],
      params: (r) => ({ v: entre(r, 0.4, 1) }),
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.5, y * 1.5 + 8, z * 1.5, 4), e = B.cellules(x * 2.6 + w, y * 2.6, z * 2.6 + w), cone = Math.max(0, 1 - e[0] * 2.4);
        return Math.max(-1, Math.min(1, w * 0.8 + B.crete(x * 5 + w * 3, y * 5, z * 5, 7) * 0.45 * B.lisse(0, 0.3, w) + (cone * cone * 0.75 - B.lisse(0.07, 0.03, e[0]) * 0.25) * p.v * (e[2] > 0.45 ? 1 : 0.15) - 0.1)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const g = B.fbm(d[0] * 12, d[1] * 12, d[2] * 12, 5), n = B.fbm(d[0] * 4, d[1] * 4, d[2] * 4 + 2, 6), k = B.lisse(-0.3, 0.4, n), c = [[196, 118, 56], [108, 58, 32], [224, 164, 92]];
        for (let i = 0; i < 3; i++) { let q = c[1][i] + (c[0][i] - c[1][i]) * k; q += (c[2][i] - q) * B.lisse(0.1, 0.4, pente + g * 0.2) * 0.7; o[i] = q * (1 + g * 0.25); }
        o[3] = 0;
      },
      matiere: `alb*=1.+rug*.24;`,
      nuages: { couvert: [-0.3, 0.1], couleur: [1, 0.86, 0.58], sombre: [0.72, 0.5, 0.26], cyclones: 3, force: 1, bandes: 1, efface: 0.55 },
    },
    oeil: {
      a: 0.024, mer: true, air: { couleur: [0.42, 0.62, 0.92], soir: [1, 0.42, 0.2], epaisseur: 0.012, force: 0.9, brume: 0.45 }, grain: { genre: "craquelures", force: 0.14 }, expo: 0.5,
      params: (r) => ({ rayon: entre(r, 0.72, 0.84), m: entre(r, -0.05, 0.12), algue: r() }),
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.8 + 3, y * 1.8, z * 1.8, 6), v = B.fbm(x * 4, y * 4 + 7, z * 4, 4), oeil = B.lisse(p.rayon - 0.14, p.rayon + 0.1, x + w * 0.35);
        const e = B.cellules(x * 4 + w, y * 4 + v * 0.6, z * 4), gl = 0.1 + w * 0.35 + B.crete(x * 4, y * 4, z * 4 + 5, 7) * 0.5 * B.lisse(0.05, 0.4, w) + (B.lisse(0, 0.1, e[1] - e[0]) - 1) * 0.14;
        const mer = -0.35 + Math.max(0, w - 0.12 + p.m) * 2.2; return Math.max(-1, Math.min(1, Math.max(0.03, gl) * (1 - oeil) + mer * oeil)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const x = d[0], w = B.fbm(x * 1.8 + 3, d[1] * 1.8, d[2] * 1.8, 6), g = B.fbm(x * 15, d[1] * 15, d[2] * 15, 5), u = h / p.A, chaud = x + w * 0.35 + g * 0.05;
        const mix = (a, b, k) => { k = k < 0 ? 0 : k > 1 ? 1 : k; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
        let e = mix([50, 116, 130], [16, 66, 94], B.lisse(p.rayon - 0.1, p.rayon + 0.08, chaud)); e = mix(e, [6, 30, 58], B.lisse(p.rayon + 0.02, 1, chaud));
        let c = mix([224, 236, 244], [156, 190, 214], B.lisse(-0.1, 0.35, g + w)); c = mix(c, [196, 176, 160], B.lisse(-0.3, -0.9, x) * 0.35);              // la face de nuit, vieille glace sale
        const terre = B.lisse(p.rayon - 0.12, p.rayon + 0.02, chaud); c = mix(c, p.algue > 0.5 ? [92, 58, 66] : [104, 92, 62], terre); c = mix(c, [110, 100, 92], B.lisse(0.14, 0.4, pente) * terre);
        const sec = B.lisse(0, 0.022, u + g * 0.012); c = mix(e, c, sec); o[3] = 255 * (1 - sec);
        for (let i = 0; i < 3; i++) o[i] = c[i] * (1 + g * 0.14);
      },
      matiere: RIVAGE + `eclat=mix(.16,.5,eau);mat=mix(.45,.23,eau);alb*=1.+rug*.2*(1.-eau);`,
      nuages: { couvert: [0.52, 0.86], couleur: [1, 1, 1], cyclones: 0, oeil: 1 },
    },
    errante: {
      a: 0.022, air: { couleur: [0.02, 0.035, 0.075], soir: [0.012, 0.02, 0.05], epaisseur: 0.012, force: 0.7, brume: 0.2 }, grain: { genre: "craquelures", force: 0.16 }, expo: 1.0, nuit: [0.024, 0.034, 0.062], sombre: 0.05,
      params: (r) => ({ f: entre(r, 0.5, 1.2) }),
      hauteur(d, p, B) {
        const x = d[0], y = d[1], z = d[2], w = B.fbm(x * 1.4 + 1, y * 1.4, z * 1.4, 5), e = B.cellules(x * 3 + w, y * 3, z * 3 + w);
        return Math.max(-1, Math.min(1, w * 0.7 + B.crete(x * 4, y * 4 + w, z * 4, 7) * 0.5 * B.lisse(0, 0.3, w) - B.lisse(0.06, 0, e[1] - e[0]) * 0.35)) * p.A;
      },
      couleur(d, h, pente, p, B, o) {
        const w = B.fbm(d[0] * 1.4 + 1, d[1] * 1.4, d[2] * 1.4, 5), g = B.fbm(d[0] * 13, d[1] * 13, d[2] * 13, 5), e = B.cellules(d[0] * 3 + w, d[1] * 3, d[2] * 3 + w), k = B.lisse(-0.2, 0.35, w + g * 0.4);
        const a = [84, 88, 104], b = [214, 224, 240]; for (let i = 0; i < 3; i++) o[i] = (a[i] + (b[i] - a[i]) * k) * (1 + g * 0.16);
        o[3] = 255 * B.lisse(0.05, 0, e[1] - e[0] + g * 0.03) * B.lisse(0.05, 0.4, B.fbm(d[0] * 2 + 9, d[1] * 2, d[2] * 2, 3) + 0.1);
      },
      matiere: `alb*=1.+rug*.16;emi=vec3(1.3,.2,.05)*masque*masque*(.6+.3*sin(uT*.3+rug*4.));eclat=.2;mat=.4;`,
      nuages: { couvert: [2, 3], couleur: [0.5, 0.6, 0.8], cyclones: 0, aurore: 1 },
    },
  };

  /* la planète vue de loin : une sphère, la carte réduite (GLOBE.carte, mêmes fonctions que le relief) et la même matière. 2 lectures. */
  const LOIN_V = `out vec2 vU;out vec3 vN;out vec3 vP;void main(){vU=uv;vP=position;vN=vec3(-position.z,position.y,position.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const loinF = (E) => `precision highp float;in vec2 vU;in vec3 vN;in vec3 vP;out vec4 sortie;
uniform sampler2D uCarte,uNorm;uniform vec3 uSoleil,uSol2,uTeinte1,uTeinte2,uAmbiance,uNuit,uAir,uAirSoir,uCam;uniform float uExpo,uBrume,uT,uPret;
vec3 enAffichage(vec3 c){c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 airTeinte(float s){return mix(uAirSoir,uAir,smoothstep(-.02,.32,s))*smoothstep(-.24,.10,s);}
void main(){
  vec3 N=normalize(vN),V=normalize(uCam-N),S=uSoleil;float fp=max(length(fwidth(vN)),1e-7),mu=dot(N,S),lat=asin(clamp(N.y,-1.,1.)),haut=0.,rug=0.;
  vec2 q=vec2(vU.x,1.-vU.y);vec4 T=texture(uCarte,q),Q=texture(uNorm,q);
  vec3 b=Q.xyz*2.-1.;vec3 n=normalize(mix(N,vec3(-b.z,b.y,b.x),uPret));float creux=(Q.a*2.-1.)*uPret,masque=T.a*uPret,pente=1.-clamp(dot(n,N),0.,1.),eclat=0.,mat=.6;
  vec3 alb=pow(T.rgb,vec3(2.2)),emi=vec3(0.);vec4 g1=vec4(.5),g2=g1,g3=g1;
  ${E.matiere}
  float d=dot(n,S),jour=smoothstep(-.09,.09,mu+pente*.04),nl=max(d,0.);
  ${E.poudre ? `float nv=max(dot(n,V),.05),ph=dot(S,V);float dif=mix(nl,1.15*nl/max(nl+nv*.75,.08),.5)*(1.+.3*exp(-(1.-ph)*12.))*smoothstep(-.02,.03,mu);` : `float dif=nl*jour+max(d*.6+.4,0.)*.07*jour;`}
  vec3 col=alb*(uTeinte1*dif*2.6+uAmbiance*jour*(.62+.38*dot(n,N))*(1.+.28*creux)+uNuit);
  col+=alb*uTeinte2*max(dot(n,uSol2),0.)*smoothstep(-.05,.1,dot(N,uSol2))*2.6;
  if(eclat>0.){vec3 H=normalize(S+V);float nh=max(dot(n,H),0.),a2=mat*mat,k=nh*nh*(a2-1.)+1.,fr=.02+.98*pow(1.-max(dot(n,V),0.),5.);col+=uTeinte1*eclat*min(a2/(3.1416*k*k),60.)*(.05+fr)*jour*nl*2.;}
  col+=emi;
  ${E.air ? `float vx=max(dot(N,V),0.),ch=1./(vx+.12*exp(-vx*7.)+.03);col=mix(col,airTeinte(mu)*.85,clamp(1.-exp(-uBrume*.085*ch),0.,.93));` : ""}
  sortie=vec4(enAffichage(col*uExpo),1.);
}`;
  const AIR_LOIN_F = `precision highp float;in vec3 vP;in vec2 vU;in vec3 vN;out vec4 sortie;uniform vec3 uCam,uSoleil,uAir,uAirSoir;uniform float uH,uForceAir,uExpo;
vec3 enAffichage(vec3 c){c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 airTeinte(float s){return mix(uAirSoir,uAir,smoothstep(-.02,.32,s))*smoothstep(-.24,.10,s);}
void main(){vec3 r=normalize(vN*(1.+7.5*uH)-uCam);float t=max(0.,-dot(uCam,r));vec3 p=uCam+r*t;float b=length(p),x=max(b-1.,0.),d=1.-exp(-uForceAir*2.2*exp(-x/uH)*smoothstep(1.+7.*uH,1.+4.*uH,b));
  float s=dot(p/b,uSoleil),c=max(dot(r,uSoleil),0.);vec3 col=enAffichage((airTeinte(s)*(.9+.5*c*c)+uAirSoir*pow(c,24.)*.9*smoothstep(-.3,0.,s))*d*uExpo);sortie=vec4(col,max(col.r,max(col.g,col.b)));}`;
  /* nuages : une coquille, 3 lectures du volume commun. Cyclones enroulés, bandes, ou couvercle au-dessus de l'« œil » ; ils s'effacent en approchant.
     Aurores des mondes sans étoile dans la même coquille. */
  const nuageF = `precision highp float;precision highp sampler3D;in vec3 vP;in vec2 vU;in vec3 vN;out vec4 sortie;
uniform sampler3D uBruit;uniform vec3 uCam,uSoleil,uSol2,uTeinte1,uTeinte2,uClair,uSombre;uniform vec4 uCyc[9];uniform vec2 uCouvert;uniform float uT,uOpac,uForce,uBandes,uOeil,uAurore,uExpo,uGraine,uPlein;
vec4 B(vec3 q){return texture(uBruit,q*.125);}
vec3 enAffichage(vec3 c){c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
void main(){
  vec3 N=normalize(vN),V=normalize(uCam-N),p=N;
  float defile=uT*.006*(1.+.6*cos(N.y*9.)),oeil=0.;
  {float c=cos(defile),s=sin(defile);if(uOeil<.5)p.xz=mat2(c,s,-s,c)*p.xz;}
  for(int i=0;i<9;i++){vec4 k=uCyc[i];if(k.w==0.)continue;float w=abs(k.w),dd=1.-dot(p,k.xyz);if(dd>w*w*2.)continue;float e=dd/(w*w),a=sign(k.w)*3.6*exp(-e*3.2)*smoothstep(2.,.6,e);
    float c=cos(a),s=sin(a);p=k.xyz*dot(k.xyz,p)*(1.-c)+p*c+cross(k.xyz,p)*s;oeil=max(oeil,exp(-e*2.6)-1.7*exp(-e*220.));}
  if(uAurore>.5){ // rideaux autour des pôles magnétiques
    vec3 ax=normalize(vec3(.22,1.,.13));float l=abs(dot(N,ax));vec3 tg=normalize(N-ax*dot(N,ax));vec4 a=B(tg*3.+vec3(uGraine,uT*.05,0.)),b=B(tg*13.+vec3(0.,uGraine,uT*.12));
    float bord=.90+(a.b-.5)*.1,x=(l-bord)/.045,r=exp(-x*x)*(.35+1.5*b.g*b.g)+.4*exp(-pow((l-bord+.05)/.03,2.))*b.g;
    vec3 c=(vec3(.1,1.,.5)*exp(-x*x*1.5)+vec3(.6,.15,.9)*smoothstep(.2,1.4,x)*exp(-x*x*.5))*r*smoothstep(.3,.8,a.g+.25)*uPlein/(.3+abs(dot(N,V)));
    sortie=vec4((1.-exp(-c*.8))*uOpac,0.);return;}
  vec4 a=B(p*vec3(2.1,2.1+uBandes*3.4,2.1)+uGraine),b=B(p*vec3(6.,6.+uBandes*5.,6.)+(a.rgb-.5)*2.+uGraine+uT*.004),c=B(p*19.+(b.gbg-.5)*2.4);
  float zone=.16*cos(N.y*8.5)-.08,v=a.b*.62+b.b*.30+(b.g-.5)*.42+(c.g-.5)*.26+zone*(1.-uBandes)+oeil*.45;
  if(uOeil>.5){float x=N.z;v=v*.82+.34*smoothstep(.86,.995,x)*(.5+a.g)-.2*smoothstep(.3,.0,abs(x-.76));}
  float k=smoothstep(uCouvert.x,uCouvert.y,v),al=k*uForce*mix(smoothstep(.02,.3,abs(dot(N,V))),1.,uBandes); // la coquille s'amincit au bord : pas d'arc net sur l'horizon
  float mu=dot(N,uSoleil),jour=smoothstep(-.08,.24,mu),nl=max(mu,0.);
  float ep=.66+.34*smoothstep(0.,.5,k)+(b.g-.5)*.5+(c.g-.5)*.35; // bosses éclairées
  if(uBandes>.5){vec4 y=B(vec3(p.x*1.1,p.y*3.2-abs(p.y)*1.5+a.r*.4,p.z*1.1)+uGraine+(a.rgb-.5)*1.2);ep=smoothstep(.28,.72,y.b*.6+a.b*.25+b.b*.25+(c.g-.5)*.12);}
  vec3 t=mix(uSombre,uClair,clamp(ep,0.,1.)),chaud=mix(vec3(1.,.52,.26),vec3(1.),smoothstep(0.,.34,mu));
  vec3 col=t*(uTeinte1*chaud*(nl*.62+.1*jour)*1.5+uTeinte2*max(dot(N,uSol2),0.)*.9+vec3(.004,.005,.008));
  sortie=vec4(enAffichage(col*uExpo),al*uOpac*uPlein);
}`;
  const formeLoin = () => { if (!formes.has("loin")) formes.set("loin", new THREE.SphereGeometry(1, 96, 64)); return formes.get("loin"); };
  const en3D = typeof THREE !== "undefined", _qi = en3D && new THREE.Quaternion(), _v = en3D && new THREE.Vector3(); // (les recettes marchent aussi sans three.js)
  const versSol = (v, d) => { _v.copy(d).applyQuaternion(_qi).normalize(); return v.set(-_v.z, _v.y, _v.x); }; // repère du terrain
  const neutre = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1); t.needsUpdate = true; return t; };

  function modeleRoche(def) {
    const { type, graine, lune } = def.fabrique, E = ESPECES[type], r = hasard(melanger(graine, 0xb0c)), Rm = def.radiusKm * 1000, exag = lune ? 6 : 18;
    const petit = clamp(1 + (3000 - def.radiusKm) / 4000, 1, 1.7), A = ((E.a * petit) * Rm) / exag;   // les petits mondes sont plus bosselés
    const p = { graine: (graine % 1e6) + 1, A, ...E.params(r, def) }, air = E.air && !lune && def.hasAtmosphere !== false ? E.air : null;
    const fabrique = { n: lune ? 256 : 512, params: p, hauteur: E.hauteur, couleur: E.couleur };
    const uT = { value: 0 }, nu = E.nuages && !lune ? E.nuages : null, vec = (a) => new THREE.Vector3(...a);
    const U = {
      uCarte: { value: neutre() }, uNorm: { value: neutre() }, uSoleil: { value: vec([1, 0, 0]) }, uSol2: { value: vec([1, 0, 0]) }, uTeinte1: { value: vec([1, 1, 1]) }, uTeinte2: { value: vec([0, 0, 0]) }, uCam: { value: vec([0, 0, 9]) },
      uAmbiance: { value: vec(E.ambiance || (air ? [0.16, 0.2, 0.28] : [0.004, 0.004, 0.005])) }, uNuit: { value: vec(E.nuit || [0.004, 0.005, 0.008]) }, uAir: { value: vec((air || { couleur: [0, 0, 0] }).couleur) }, uAirSoir: { value: vec((air || { soir: [0, 0, 0] }).soir) },
      uExpo: { value: E.expo }, uBrume: { value: air?.brume ?? 0 }, uH: { value: air?.epaisseur ?? 0.01 }, uForceAir: { value: air?.force ?? 1 }, uT, uPret: { value: 0 },
    };
    const teinte = new THREE.Color(def.color);
    U.uCarte.value.image.data.set([teinte.r * 255, teinte.g * 255, teinte.b * 255].map((v) => Math.round(150 * srgb(v / 255))));
    const matieres = [], mat = (o) => { const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, ...o }); matieres.push(m); return m; };
    const loin = new THREE.Group(), g = formeLoin();
    const boule = new THREE.Mesh(g, mat({ vertexShader: LOIN_V, fragmentShader: loinF({ ...E, air }) }));
    loin.add(boule);
    if (air) { const a = new THREE.Mesh(g, mat({ vertexShader: LOIN_V, fragmentShader: AIR_LOIN_F, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); a.scale.setScalar(1 + 7.5 * air.epaisseur); a.renderOrder = 3; loin.add(a); a.onBeforeRender = () => {}; }
    /* les nuages ont leur propre jeu : le même pour la version lointaine et la proche, seule l'opacité change */
    const coquilles = [];
    const nuage = (haut) => {
      const rc = hasard(melanger(graine, 0xc10)), cyc = Array.from({ length: 9 }, (_, i) => { if (i >= nu.cyclones) return new THREE.Vector4(0, 1, 0, 0); const s = rc() < 0.5 ? 1 : -1, la = s * entre(rc, 0.25, 0.85), lo = rc() * 6.28; return new THREE.Vector4(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo), s * entre(rc, 0.1, 0.24)); });
      const u = { ...U, uBruit: volume(), uPlein: matieres_plein(), uClair: { value: vec(nu.couleur) }, uSombre: { value: vec(nu.sombre || nu.couleur.map((v) => v * 0.62)) }, uCyc: { value: cyc }, uCouvert: { value: new THREE.Vector2(...nu.couvert) }, uOpac: { value: 1 },
        uForce: { value: nu.force ?? 0.96 }, uBandes: { value: nu.bandes ?? 0 }, uOeil: { value: nu.oeil ?? 0 }, uAurore: { value: nu.aurore ?? 0 }, uGraine: { value: (graine % 97) * 0.13 } };
      const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, vertexShader: LOIN_V.replace("vP=position;", "vP=position;"), fragmentShader: nuageF, transparent: true, depthWrite: false, ...(nu.aurore ? { blending: THREE.AdditiveBlending, side: THREE.DoubleSide, premultipliedAlpha: true } : {}) });
      matieres.push(m);
      const o = new THREE.Mesh(g, m);
      o.scale.setScalar(haut); o.renderOrder = 2;
      return o;
    };
    if (nu) { const o = nuage(nu.aurore ? 1.035 : 1.012); loin.add(o); coquilles.push(o); }
    let carte = 0, M = null, proche = null;
    const pret = () => {
      if (carte) return;
      carte = 1;
      GLOBE.carte?.({ fabrique, rayonM: Rm, exageration: exag, souplesse: 0.6, ...(E.mer ? { plancher: 0 } : {}), l: lune ? 256 : 512 }).then((c) => {
        if (carte === 3) return;
        const tex = (d) => { const t = new THREE.DataTexture(new Uint8Array(d.buffer || d), c.l, c.h); t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
        U.uCarte.value.dispose(); U.uNorm.value.dispose(); U.uCarte.value = tex(c.couleur); U.uNorm.value = tex(c.normale); carte = 2;
      }).catch((e) => console.warn("Fabrique : carte de " + def.id, e));
    };
    function lumieres(e) {
      _qi.copy(e.rotation).invert();
      U.uCam.value.copy(e.cam).sub(e.centre).applyQuaternion(_qi).divideScalar(e.rayon); { const c = U.uCam.value, x = c.x; c.x = -c.z; c.z = x; }
      const l = e.lumieres, l1 = l?.[0], l2 = l?.[1], s = E.sombre ?? 1;
      versSol(U.uSoleil.value, l1?.direction ?? e.soleil);
      const k1 = (l1?.force ?? 1) * s, c1 = l1?.couleur; U.uTeinte1.value.set((c1?.r ?? 1) * k1, (c1?.g ?? 1) * k1, (c1?.b ?? 1) * k1);
      if (l2) { versSol(U.uSol2.value, l2.direction); const k = (l2.force ?? 0) * s; U.uTeinte2.value.set(l2.couleur.r * k, l2.couleur.g * k, l2.couleur.b * k); } else U.uTeinte2.value.set(0, 0, 0);
      uT.value = e.t ?? 0;
      if (matieres_plein().value < matiereVolume()) matieres_plein().value = 1;
    }
    loin.userData.maj = (e) => {
      if (e.pxRayon > 2) pret();
      if (carte === 2 && U.uPret.value < 1) U.uPret.value = Math.min(1, U.uPret.value + (e.dt || 0.016) * 2);
      lumieres(e);
      const f = e.fondu || 0; loin.visible = f < 0.999; boule.scale.setScalar(1 - (E.mer ? 0.005 * f : 0.03 * f * f)); // rentrée juste assez pour laisser passer le relief, sans liseré
      if (coquilles[0]) coquilles[0].material.uniforms.uOpac.value = 1 - f;
    };
    loin.userData.dispose = () => dispose();
    const creer = () => {
      if (M) return M;
      M = GLOBE.terrain({ id: def.id, rayonM: Rm, exageration: exag, souplesse: 0.6, hautMax: A * 1.1, ...(E.mer ? { plancher: 0 } : {}), fabrique, grain: E.grain, photometrie: E.poudre ? "poudre" : "lambert", exposition: E.expo,
        ...(air ? { air } : {}), ...(E.ambiance ? { ambiance: E.ambiance } : {}), ...(E.nuit ? { nuit: E.nuit } : {}), glsl: { matiere: E.matiere } });
      if (nu) { proche = nuage(nu.aurore ? 1.036 : 1 + E.a * petit + 0.006); proche.renderOrder = 2; M.objet.add(proche); }
      return M;
    };
    creer();
    function dispose() { carte = 3; M?.oublier(); U.uCarte.value.dispose(); U.uNorm.value.dispose(); matieres.forEach((m) => m.dispose()); }
    return {
      objet: M.objet, loin, def, get pret() { return M.pret; }, preparer() { pret(); M.preparer(); }, cacher() { M.cacher(); }, oublier() { M.oublier(); }, hauteur: (d) => M.hauteur(d), reperes: (l) => M.reperes(l), dispose,
      dessiner(e) {
        M.dessiner(e); lumieres(e);
        if (E.sombre) M.uniformes.uTeinte1.value.multiplyScalar(E.sombre);
        if (proche) { // au-dessus des nuages on les voit ; en plongeant dessous, ils s'effacent et le sol apparaît
          const alt = U.uCam.value.length() - 1, bas = nu.efface ?? 0.3;
          proche.material.uniforms.uOpac.value = (e.fondu ?? 1) * (nu.aurore ? clamp((alt - 0.03) / 0.1, 0, 1) : clamp((alt - bas * 0.32) / (bas * 0.7), 0, 1) ** 1.2);
          proche.visible = proche.material.uniforms.uOpac.value > 0.004;
        }
      },
      vivre() {},
    };
  }
  const matieres_plein = () => (volume(), matieres.pleinU), matiereVolume = () => matieres.plein;

  /* ═════════════ LES PLANÈTES DE GAZ : le moteur de P4, réglé par espèce ═════════════ */
  const teinter = (r, base, dh, ds, dl) => { // palette d'un modèle, décalée d'un même pas de teinte
    const c = new THREE.Color(), h = {};
    return base.map(([lat, a, b]) => [lat, ...[a, b].map((x) => { c.set(x).getHSL(h); return "#" + c.setHSL((h.h + dh + 1) % 1, clamp(h.s * ds, 0, 0.9), clamp(h.l * dl, 0.03, 0.95)).getHexString(); })]);
  };
  function recetteGaz(def) {
    const { type, graine } = def.fabrique, r = hasard(melanger(graine, 0x6a2)), M = GEANTES.MODELES, T = def.temperatureK;
    const nom = { geante: "gazeuse", "geante-glace": "glace", "jupiter-chaud": "jupiter-chaud", "mini-neptune": "mini-neptune" }[type], m = M[nom], o = { ...m, graine: (graine % 100000) + 1 };
    /* couleur selon la température (Sudarsky 2000) : ammoniac crème et brun, eau blanche, ciel clair bleu, alcalins sombres, silicates */
    if (type === "geante") {
      const k = r();
      o.palette = T > 180 ? teinter(r, m.palette, entre(r, -0.02, 0.02), 0.28, 1.12) : k < 0.55 ? teinter(r, m.palette, entre(r, -0.01, 0.045), entre(r, 0.6, 1.25), entre(r, 0.88, 1.06)) : k < 0.8 ? teinter(r, m.palette, 0.5 + entre(r, -0.05, 0.05), entre(r, 0.7, 1.1), 0.88) : teinter(r, m.palette, -0.025, 1.15, 0.8);
      o.turbulence = entre(r, 0.75, 1.5); o.taches = Math.floor(entre(r, 5, 18)); o.contraste = entre(r, 0.75, 1.15);
      if (r() < 0.25) o.hexagone = { lat: 77, cotes: Math.floor(entre(r, 4, 7.99)) };
    } else if (type === "geante-glace") { o.palette = teinter(r, m.palette, entre(r, -0.06, 0.07), entre(r, 0.75, 1.5), entre(r, 0.75, 1.05)); o.taches = Math.floor(entre(r, 2, 8)); o.turbulence = entre(r, 0.3, 0.7); }
    else if (type === "mini-neptune") { o.palette = teinter(r, m.palette, r() < 0.75 ? entre(r, -0.09, 0.07) : entre(r, -0.5, -0.4), entre(r, 0.7, 1.6), entre(r, 0.8, 1)); o.turbulence = entre(r, 0.35, 0.9); }
    else { o.palette = teinter(r, m.palette, entre(r, -0.06, 0.1), entre(r, 0.8, 1.6), entre(r, 0.8, 1.15)); o.temperature = Math.max(T, 1150); }
    if (T < 900 && type !== "jupiter-chaud") delete o.temperature;
    if (o.brume) o.brume = { ...o.brume, couleur: teinter(r, [[0, o.brume.couleur, o.brume.couleur]], 0, 1, 1)[0][1] };
    if (type === "mini-neptune" || type === "geante-glace") o.brume = { ...(m.brume || {}), couleur: o.palette[3][1] };
    o.aplatissement = def.aplatissement ?? m.aplatissement;
    o.anneaux = def.hasRings ? { rmin: def.ringInnerKm / def.radiusKm, rmax: def.ringOuterKm / def.radiusKm, graine: (graine % 9973) + 1 } : null;
    return o;
  }
  /* la traîne d'un Jupiter chaud : l'hydrogène soufflé par l'étoile, courbé par l'orbite. 1 appel, 2 lectures. */
  function traine() {
    const NS = 48, NA = 32, pos = [], nor = [], inf = [], idx = [];
    for (let i = 0; i <= NS; i++) {
      const u = i / NS, x = -0.35 - 13 * u, zc = 3.6 * u * u, ra = 1.02 * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, u * 9)) ** 2)) + 1.9 * u ** 1.2 + 0.02;
      for (let j = 0; j <= NA; j++) { const a = (j / NA) * 6.28318; pos.push(x, ra * Math.cos(a), zc + ra * Math.sin(a)); nor.push(0, Math.cos(a), Math.sin(a)); inf.push(u, j / NA); if (i < NS && j < NA) { const k = i * (NA + 1) + j; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("info", new THREE.Float32BufferAttribute(inf, 2)); g.setIndex(idx);
    const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uBruit: volume(), uPlein: matieres.pleinU, uT: { value: 0 }, uF: { value: 1 } },
      vertexShader: `attribute vec2 info; varying vec2 vI; varying vec3 vN, vW, vL; void main(){ vI = info; vL = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: GLSL_COMMUN + `uniform float uF; varying vec2 vI; varying vec3 vN, vW, vL; void main(){ float u = vI.x, f = pow(abs(dot(normalize(vN), normalize(cameraPosition - vW))), 1.7);
        vec4 a = V(vec3(vL.x * 0.35 + uT * 0.45, vL.yz * 0.7)), b = V(vec3(vL.x * 0.9 + uT * 0.9, vL.yz * 2.2) + a.g);
        float d = f * smoothstep(0.0, 0.13, u) * exp(-u * 3.4) * (0.25 + 1.5 * a.b * a.g + 0.9 * max(b.g - 0.45, 0.0)) * smoothstep(1.0, 0.7, u);
        gl_FragColor = vec4((1.0 - exp(-mix(vec3(0.95, 0.42, 0.3), vec3(0.32, 0.36, 0.95), smoothstep(0.0, 0.35, u)) * d * 0.95)) * uF, 1.0); }`,
    }));
    o.frustumCulled = false; o.renderOrder = 4;
    return o;
  }
  function modeleGaz(def) {
    const M = GEANTES.creer(recetteGaz(def)), l = M.loin(), loin = new THREE.Group(), objet = new THREE.Group();
    loin.add(l); objet.add(M.objet);
    const T = def.fabrique.type === "jupiter-chaud" ? [traine(), traine()] : null;
    if (T) { loin.add(T[0]); objet.add(T[1]); T[1].visible = false; }
    const animer = (o, e, f) => { o.material.uniforms.uT.value = e.t ?? 0; o.material.uniforms.uF.value = f; o.visible = f > 0.003; if (matieres.pleinU.value < matieres.plein) matieres.pleinU.value = 1; };
    loin.userData.maj = (e) => { l.userData.maj(e); if (T) animer(T[0], e, 1 - (e.fondu || 0)); };
    const dispose = () => { l.userData.dispose?.(); M.oublier(); T?.forEach((o) => { o.geometry.dispose(); o.material.dispose(); }); };
    loin.userData.dispose = dispose;
    return {
      objet, loin, def, get pret() { return M.pret; }, preparer() { M.preparer(); }, dessiner(e) { M.dessiner(e); T && animer(T[1], e, e.fondu ?? 1); }, cacher() { M.cacher(); T && (T[1].visible = false); }, oublier() { M.oublier(); }, hauteur: M.hauteur && ((d) => M.hauteur(d)), dispose, vivre() {},
    };
  }
  const modelePlanete = (def) => (TYPES_PLANETES[def.fabrique.type].gaz ? modeleGaz(def) : modeleRoche(def));

  /* l'astre à dessiner pour une fiche ; une étoile a tout dans `loin`, une planète suit GLOBE.offrir / GLOBE.suivre de près */
  const astre = (def) => (def.fabrique.famille === "etoile" ? modeleEtoile(def) : modelePlanete(def));
  return { TYPES_ETOILES, TYPES_PLANETES, ALLURES, etoile, planete, systeme, auHasard, positions, surOrbite, astre, planck, couleurEtoile, limitesTemperees, autourUne, autourDeux, nommer, hasard, melanger, matieres };
})();
if (typeof module !== "undefined") module.exports = FABRIQUE;

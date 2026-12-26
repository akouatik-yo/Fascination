/* Astéria — les missions spatiales : petits engins en trois dimensions (un seul atlas de matières, une matière
   commune, un appel de dessin par engin), sites au sol, engins en orbite et sondes en route.
   Global : MISSIONS (script classique, three 0.187 ; échelle : asteria-echelle.js). Contrat : S/systeme/FORMAT.md §6.

   const m = MISSIONS.creer({ echelle: ECHELLE.scene, versScene: ECHELLE.placer, orbite: ECHELLE.orbite, date });
   racine.add(m.objet);          // trajectoires et repères lointains (repère héliocentrique) ; nécessaire aussi à la lumière
   m.astres                      // sondes en route : { id, nom, kind: "probe", rayonKm, rayonAffiche, position, objet, description }
   planete.add(m.autour[id]);    // engins en orbite (axes de l'écliptique, unités = rayons affichés), non tournés avec l'astre
   GLOBE.de(id).reperes(m.poses[id]);   // sites au sol : { id, lat, lon, objet, taille, cap, vuPx, nom } (m.poser() le fait)
   m.majour(e);                  // { camera, date, t, dt, hauteur, reduit, choisi, regarde: { id, pxRayon, altitude } }
   m.montrer(false);             // réglage « missions »
   m.dispose();

   Modèles : silhouettes simplifiées mais reconnaissables, en mètres, dessinées ici (aucun fichier).
   Positions des sondes : JPL Horizons (ssd.jpl.nasa.gov/horizons), vecteurs héliocentriques écliptiques J2000,
   état au 26/12/2026. Sites lunaires : NASA NSSDCA et LROC (repris de briques/terre) ; Mars, Vénus, Titan : NSSDCA et
   équipes des missions. Les orbites montrées autour des planètes sont resserrées et ralenties (lisibilité). */
const MISSIONS = (() => {
  const RAD = Math.PI / 180;
  const jdDe = (d) => d.getTime() / 86400000 + 2440587.5;
  const JD_ETAT = 2461400.5; /* 26/12/2026 0 h */
  const TRAJ = {"voyager1":[[2443392.5,0.968,-0.282,0.0],[2443422.5,1.043,0.386,0.012],[2443452.5,0.921,0.99,0.022],[2443482.5,0.694,1.491,0.029],[2443512.5,0.424,1.903,0.035],[2443542.5,0.137,2.246,0.04],[2443602.5,-0.441,2.786,0.046],[2443692.5,-1.27,3.357,0.051],[2443782.5,-2.035,3.75,0.054],[2443932.5,-3.177,4.174,0.055],[2444082.5,-4.921,3.233,0.139],[2444262.5,-6.801,1.905,0.236],[2444562.5,-9.526,-0.424,0.427],[2445335.5,-11.642,-7.691,5.687],[2446796.5,-14.13,-20.493,14.943],[2461400.5,-32.266,-137.501,99.484]],"voyager2":[[2443376.5,0.86,-0.532,0.001],[2443421.5,1.043,0.43,0.078],[2443466.5,0.806,1.26,0.126],[2443511.5,0.411,1.875,0.153],[2443556.5,-0.025,2.33,0.165],[2443646.5,-0.884,2.938,0.17],[2443736.5,-1.675,3.296,0.16],[2443871.5,-2.715,3.551,0.131],[2444051.5,-3.852,3.585,0.078],[2444141.5,-4.684,3.112,0.114],[2444411.5,-6.829,1.219,0.239],[2444816.5,-9.252,-1.758,0.398],[2444861.5,-9.353,-2.178,0.403],[2445131.5,-8.666,-5.253,0.341],[2445581.5,-7.153,-10.127,0.223],[2446436.5,-3.746,-18.589,-0.017],[2447741.5,5.837,-29.43,0.463],[2449718.5,11.128,-41.394,-12.862],[2461400.5,40.099,-105.928,-90.265]],"pioneer10":[[2441380.5,-0.954,0.27,-0.001],[2441410.5,-1.03,-0.384,-0.024],[2441440.5,-0.902,-0.971,-0.043],[2441470.5,-0.667,-1.452,-0.058],[2441500.5,-0.386,-1.839,-0.068],[2441560.5,0.212,-2.406,-0.081],[2441620.5,0.799,-2.787,-0.088],[2441710.5,1.614,-3.139,-0.092],[2441830.5,2.566,-3.347,-0.089],[2442010.5,3.728,-3.335,-0.074],[2442130.5,4.679,-2.232,0.011],[2442370.5,6.151,0.299,0.172],[2442778.5,7.714,4.531,0.418],[2443874.5,9.863,14.612,0.963],[2446066.5,12.336,32.225,1.881],[2461400.5,24.132,140.262,7.422]],"pioneer11":[[2441779.5,-0.954,-0.304,-0.001],[2441824.5,-0.438,-1.116,-0.05],[2441869.5,0.257,-1.568,-0.084],[2441914.5,0.927,-1.781,-0.105],[2441959.5,1.53,-1.859,-0.119],[2442049.5,2.55,-1.8,-0.131],[2442139.5,3.368,-1.591,-0.133],[2442319.5,4.572,-0.984,-0.119],[2442364.5,4.805,-0.817,-0.113],[2442409.5,4.807,-0.523,-0.032],[2442544.5,4.191,0.738,0.303],[2442634.5,3.628,1.553,0.512],[2442724.5,2.93,2.308,0.701],[2442814.5,2.106,2.962,0.859],[2442904.5,1.187,3.482,0.978],[2442994.5,0.213,3.849,1.053],[2443084.5,-0.768,4.075,1.09],[2443219.5,-2.191,4.19,1.085],[2443399.5,-3.93,4.044,1.001],[2443669.5,-6.173,3.458,0.785],[2444119.5,-9.149,2.056,0.333],[2444605.5,-9.417,-2.594,1.673],[2444970.5,-9.167,-5.979,2.6],[2445335.5,-8.658,-9.202,3.456],[2446431.5,-6.423,-18.007,5.708],[2448622.5,-1.197,-33.462,9.53],[2461400.5,29.288,-111.27,28.35]],"newhorizons":[[2453755.5,-0.489,0.854,0.0],[2453785.5,-1.044,0.392,0.011],[2453815.5,-1.41,-0.154,0.02],[2453845.5,-1.642,-0.691,0.027],[2453875.5,-1.795,-1.197,0.033],[2453965.5,-2.022,-2.543,0.046],[2454145.5,-2.097,-4.755,0.064],[2454325.5,-1.592,-6.881,0.133],[2454832.5,0.122,-12.047,0.324],[2461400.5,21.111,-62.896,2.315]]};
  /* [x, y, z (ua), vx, vy, vz (ua/jour)] au 26/12/2026 */
  const ETAT = {"apex":[0.275776,0.7835087,5.97e-05,-0.0200323,0.0057604,3e-07],"mmx":[-0.1304986,1.0684306,0.0097452,-0.017781,0.0007138,7.94e-05],"hayabusa2":[0.5946751,0.8271098,-0.0293212,-0.0139565,0.0078296,0.0011586],"escapade":[-0.9606133,1.3317859,0.0514591,-0.0109151,-0.0069081,0.0001711],"parker":[0.4260421,-0.4579628,-0.0308892,0.0132885,-0.0024473,-0.0007995],"solarorbiter":[-0.4686092,0.5340605,0.0285608,-0.0065349,-0.0149702,-0.0054243],"juice":[-0.5834374,0.8421734,-6.26e-05,-0.0191589,-0.0053955,5e-07],"clipper":[-0.1268448,1.1182935,0.0246175,-0.0200756,0.0054859,0.0010706],"lucy":[-3.6189099,-3.8846637,-0.2307054,0.0013735,-0.0046086,0.0001592],"psyche":[-1.2470461,1.6010569,-0.0477274,-0.0117664,-0.0039789,0.0003935],"hera":[0.9625469,0.3369962,-0.0490219,-0.0077638,0.0184023,0.0007641]};

  /* ---------- sites au sol : [id, nom, année, lat, lon, modèle, cap, description] ---------- */
  const SITES = {
    moon: [
      ["luna-2", "Luna 2", 1959, 29.1, 0.0, "impact", 0, "Premier objet humain à toucher un autre astre (impact)."],
      ["ranger-7", "Ranger 7", 1964, -10.63, -20.68, "impact", 0, "Photos prises jusqu’à l’impact."],
      ["luna-9", "Luna 9", 1966, 7.08, -64.37, "luna9", 0, "Premier alunissage en douceur."],
      ["surveyor-1", "Surveyor 1", 1966, -2.47, -43.34, "surveyor", 0, "Premier alunissage en douceur américain."],
      ["surveyor-3", "Surveyor 3", 1967, -3.015, -23.418, "surveyor", 40, "Visitée par Apollo 12 en 1969."],
      ["surveyor-7", "Surveyor 7", 1968, -40.86, -11.47, "surveyor", 80, "Posée près du cratère Tycho."],
      ["apollo-11", "Apollo 11", 1969, 0.674, 23.473, "apollo", 0, "Premiers pas sur la Lune, 20 juillet 1969."],
      ["apollo-12", "Apollo 12", 1969, -3.012, -23.422, "apollo", 30, "Alunissage de précision près de Surveyor 3."],
      ["luna-16", "Luna 16", 1970, -0.68, 56.3, "retour", 0, "Premier retour d’échantillons automatique."],
      ["luna-17", "Lunokhod 1", 1970, 38.28, -35.0, "lunokhod", 60, "Premier véhicule télécommandé sur un autre astre."],
      ["apollo-14", "Apollo 14", 1971, -3.645, -17.471, "apollo", 20, "Région de Fra Mauro."],
      ["apollo-15", "Apollo 15", 1971, 26.132, 3.634, "apollo_jeep", 0, "Première jeep lunaire, au pied des Apennins."],
      ["apollo-16", "Apollo 16", 1972, -8.973, 15.5, "apollo_jeep", 45, "Hauts plateaux de Descartes."],
      ["apollo-17", "Apollo 17", 1972, 20.191, 30.772, "apollo_jeep", -30, "Dernier équipage sur la Lune."],
      ["luna-21", "Lunokhod 2", 1973, 25.85, 30.45, "lunokhod", -50, "A parcouru environ 39 km."],
      ["luna-24", "Luna 24", 1976, 12.71, 62.21, "retour", 30, "Dernier retour d’échantillons soviétique."],
      ["smart-1", "SMART-1", 2006, -34.26, -46.19, "impact", 0, "Sonde européenne, fin par impact."],
      ["lcross", "LCROSS", 2009, -84.68, -48.72, "impact", 0, "Impact qui a révélé de l’eau au pôle Sud."],
      ["change-3", "Chang’e 3 · Yutu", 2013, 44.12, -19.51, "yutu", 30, "Premier rover lunaire chinois."],
      ["change-4", "Chang’e 4 · Yutu-2", 2019, -45.44, 177.6, "yutu", -40, "Premier alunissage sur la face cachée."],
      ["change-5", "Chang’e 5", 2020, 43.06, -51.92, "retour", 10, "Échantillons rapportés en 2020."],
      ["chandrayaan-3", "Chandrayaan-3 · Pragyan", 2023, -69.37, 32.32, "pragyan", 20, "L’Inde se pose près du pôle Sud."],
      ["slim", "SLIM", 2024, -13.32, 25.25, "slim", 0, "Sonde japonaise de précision, posée sur le flanc."],
      ["odysseus", "Odysseus (IM-1)", 2024, -80.13, 1.44, "nova", 0, "Premier alunisseur privé, penché."],
      ["change-6", "Chang’e 6", 2024, -41.64, -153.99, "retour", 60, "Premiers échantillons de la face cachée."],
      ["blue-ghost", "Blue Ghost", 2025, 18.56, 61.81, "ghost", 0, "Alunissage privé réussi en mars 2025."],
      ["athena-im2", "Athena (IM-2)", 2025, -84.79, 29.2, "nova", 90, "Couchée dans un cratère près du pôle Sud."],
    ],
    mars: [
      ["mars-3", "Mars 3", 1971, -45.0, -158.0, "mars3", 0, "Premier posé en douceur ; muet après quelques secondes."],
      ["viking-1", "Viking 1", 1976, 22.27, -47.95, "viking", 0, "Premières images durables du sol martien."],
      ["viking-2", "Viking 2", 1976, 47.64, 134.29, "viking", 50, "Utopia Planitia."],
      ["pathfinder", "Pathfinder · Sojourner", 1997, 19.1, -33.22, "pathfinder", 0, "Le premier petit rover martien."],
      ["spirit", "Spirit", 2004, -14.57, 175.47, "mer", 30, "Cratère Goussev ; muet depuis 2010."],
      ["opportunity", "Opportunity", 2004, -1.95, -5.53, "mer", -60, "A roulé 45 km, jusqu’en 2018."],
      ["phoenix", "Phoenix", 2008, 68.22, -125.75, "phoenix", 0, "A touché la glace près du pôle Nord."],
      ["curiosity", "Curiosity", 2012, -4.59, 137.44, "curiosity", 40, "Au travail sur le mont Sharp."],
      ["insight", "InSight", 2018, 4.5, 135.62, "insight", 0, "A écouté les séismes de Mars jusqu’en 2022."],
      ["perseverance", "Perseverance", 2021, 18.44, 77.45, "perseverance", -20, "Au travail au cratère Jezero."],
      ["ingenuity", "Ingenuity", 2021, 18.48, 77.4, "ingenuity", 0, "Premier vol sur une autre planète ; posé depuis 2024."],
      ["zhurong", "Zhurong", 2021, 25.07, 109.93, "zhurong", 0, "Rover chinois, silencieux depuis 2022."],
    ],
    venus: [
      ["venera-7", "Venera 7", 1970, -5.0, -9.0, "venera", 0, "Premier signal reçu depuis le sol d’une autre planète."],
      ["venera-9", "Venera 9", 1975, 31.01, -68.36, "venera", 0, "Première image du sol de Vénus."],
      ["venera-10", "Venera 10", 1975, 15.42, -68.49, "venera", 30, "Jumelle de Venera 9."],
      ["venera-13", "Venera 13", 1982, -7.5, -57.0, "venera", 60, "Images en couleurs ; 127 minutes de survie."],
      ["venera-14", "Venera 14", 1982, -13.25, -50.0, "venera", 90, "A analysé le sol."],
      ["vega-2", "Vega 2", 1985, -7.14, 177.67, "venera", 0, "Atterrisseur et ballon soviétiques."],
    ],
    titan: [["huygens", "Huygens", 2005, -10.57, 167.66, "huygens", 0, "Le posé le plus lointain à ce jour."]],
  };
  /* engins en orbite : [astre, id, nom, modèle, a (km), inclinaison (deg), période affichée (s), description, terminée] */
  const ORBITE = [
    ["earth", "iss", "ISS", "iss", 6790, 51.6, 70, "La station habitée en continu depuis 2000."],
    ["earth", "hubble", "Hubble", "hubble", 6910, 28.5, 80, "Le télescope spatial, en orbite depuis 1990."],
    ["earth", "jwst", "Webb", "jwst", 1.5e6, 0, 0, "À 1,5 million de km, à l’opposé du Soleil (distance resserrée)."],
    ["moon", "lro", "LRO", "lro", 1830, 88, 60, "Cartographie la Lune depuis 2009."],
    ["mercury", "mpo", "BepiColombo (MPO)", "bepi", 3400, 90, 55, "En orbite depuis novembre 2026 ; descend vers son orbite d’étude."],
    ["mercury", "mio", "BepiColombo (Mio)", "mio", 5200, 90, 95, "L’orbiteur japonais, séparé en décembre 2026."],
    ["jupiter", "juno", "Juno", "juno", 140000, 90, 90, "En orbite polaire depuis 2016."],
    ["jupiter", "galileo", "Galileo", "galileo", 420000, 5, 150, "1995–2003 : plongée finale dans Jupiter.", true],
    ["saturn", "cassini", "Cassini", "cassini", 190000, 25, 110, "2004–2017 : plongée finale dans Saturne.", true],
    ["ceres", "dawn", "Dawn", "dawn", 940, 80, 80, "Éteinte en 2018, elle tourne toujours autour de Cérès.", true],
  ];
  /* sondes en route : [id, nom, modèle, description] */
  const ROUTE = [
    ["voyager1", "Voyager 1", "voyager", "Lancée en 1977 ; hors de l’héliosphère depuis 2012, à un jour-lumière depuis novembre 2026."],
    ["voyager2", "Voyager 2", "voyager", "La seule à avoir visité Uranus et Neptune ; hors de l’héliosphère depuis 2018."],
    ["pioneer10", "Pioneer 10", "pioneer", "Première à traverser la ceinture d’astéroïdes ; muette depuis 2003."],
    ["pioneer11", "Pioneer 11", "pioneer", "Première visiteuse de Saturne ; muette depuis 1995."],
    ["newhorizons", "New Horizons", "newhorizons", "Pluton en 2015, Arrokoth en 2019."],
    ["parker", "Parker Solar Probe", "parker", "Frôle le Soleil à travers sa couronne."],
    ["solarorbiter", "Solar Orbiter", "solarorbiter", "Observe les pôles du Soleil."],
    ["juice", "JUICE", "juice", "En route vers les lunes de Jupiter ; arrivée en 2031."],
    ["clipper", "Europa Clipper", "clipper", "En route vers Europe ; arrivée en 2030."],
    ["lucy", "Lucy", "lucy", "Va visiter les astéroïdes troyens de Jupiter."],
    ["psyche", "Psyche", "psyche", "En route vers un astéroïde métallique ; arrivée en 2029."],
    ["hera", "Hera", "hera", "Au rendez-vous de Didymos, l’astéroïde dévié en 2022."],
    ["mmx", "MMX", "hera", "Sonde japonaise : ira chercher un échantillon de Phobos, lune de Mars."],
    ["escapade", "ESCAPADE", "mio", "Deux petites sondes jumelles en route vers Mars."],
    ["hayabusa2", "Hayabusa2", "hera", "A rapporté un échantillon de Ryugu ; poursuit sa route."],
    ["apex", "OSIRIS-APEX", "retour_sonde", "Après Bennu, en route vers l’astéroïde Apophis."],
    ["rosetta", "Rosetta et Philae", "rosetta", "2014–2016 : posées toutes deux sur la comète 67P."],
  ];
  const TERMINEES = new Set(["rosetta", "pioneer10", "pioneer11"]);

  /* ---------- atlas des matières : 4 × 4 cases ---------- */
  const BLANC = 0, OR = 1, SOLAIRE = 2, NOIR = 3, ALU = 4, PARABOLE = 5, AILETTES = 6, ROUE = 7, CUIVRE = 8, ARGENT = 9, ROUGE = 10, MIROIR = 11, BOUCLIER = 12, GRIS = 13, THERMIQUE = 14, VERRE = 15;
  function atlas() {
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const x = c.getContext("2d");
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const caseA = (n, fond, dessin) => {
      x.save(); x.translate((n % 4) * 128, Math.floor(n / 4) * 128); x.beginPath(); x.rect(0, 0, 128, 128); x.clip();
      x.fillStyle = fond; x.fillRect(0, 0, 128, 128); dessin && dessin(); x.restore();
    };
    const froisse = (cols, n, t) => () => {
      for (let k = 0; k < n; k++) {
        const X = r() * 128, Y = r() * 128;
        x.fillStyle = cols[(r() * cols.length) | 0]; x.globalAlpha = 0.35 + 0.4 * r();
        x.beginPath(); x.moveTo(X, Y); x.lineTo(X + (r() - 0.5) * t, Y + (r() - 0.5) * t); x.lineTo(X + (r() - 0.5) * t, Y + (r() - 0.5) * t); x.fill();
      }
      x.globalAlpha = 1;
    };
    const grille = (pas, col, l) => { x.strokeStyle = col; x.lineWidth = l; for (let k = 0; k <= 128; k += pas) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, 128); x.moveTo(0, k); x.lineTo(128, k); x.stroke(); } };
    const vis = () => { x.fillStyle = "#777c85"; for (let i = 8; i < 128; i += 20) for (let j = 6; j < 128; j += 40) x.fillRect(i, j, 2, 2); };
    caseA(BLANC, "#d9dade", () => { grille(42, "#a7a9b0", 1.5); vis(); });
    caseA(OR, "#c5922f", froisse(["#ffe08a", "#8a5a14", "#f2b63c", "#fff0bd"], 260, 40));
    caseA(SOLAIRE, "#101c4a", () => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = r() < 0.5 ? "#182a68" : "#1d3174"; x.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); } grille(16, "#8d9ac0", 1); grille(64, "#cfd4e2", 2); });
    caseA(NOIR, "#17181c", froisse(["#34363d", "#08090b"], 180, 36));
    caseA(ALU, "#9aa0a8", () => { for (let k = 0; k < 90; k++) { x.fillStyle = r() < 0.5 ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.12)"; x.fillRect(0, r() * 128, 128, 1 + r() * 2); } });
    caseA(PARABOLE, "#e8e6df", () => { x.strokeStyle = "#a29f97"; x.lineWidth = 1.5; for (let k = 0; k < 128; k += 10.6) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, 128); x.stroke(); } x.fillStyle = "#c9c6bd"; x.fillRect(0, 40, 128, 3); x.fillRect(0, 88, 128, 3); });
    caseA(AILETTES, "#3a3d44", () => { x.fillStyle = "#17181c"; for (let k = 0; k < 128; k += 12) x.fillRect(k, 0, 5, 128); });
    caseA(ROUE, "#4a4c52", () => { x.fillStyle = "#1c1d21"; for (let k = 0; k < 128; k += 11) x.fillRect(k, 0, 4, 128); x.fillStyle = "#83868d"; x.fillRect(0, 0, 128, 8); x.fillRect(0, 120, 128, 8); });
    caseA(CUIVRE, "#9a5a2c", froisse(["#d9914f", "#5c3214", "#f0b06a"], 200, 36));
    caseA(ARGENT, "#b9c0ca", froisse(["#ffffff", "#666d78", "#dfe6f0"], 230, 38));
    caseA(ROUGE, "#b2342a", () => { x.fillStyle = "#e6e2da"; for (let k = 0; k < 128; k += 32) x.fillRect(0, k, 128, 10); });
    caseA(MIROIR, "#e0ad3e", () => { x.strokeStyle = "#5a3f10"; x.lineWidth = 2.5; const R = 17; for (let j = -1; j < 7; j++) for (let i = -1; i < 6; i++) { const X = i * R * 1.5, Y = j * R * 1.732 + (i & 1) * R * 0.866; const g = x.createLinearGradient(X - R, Y - R, X + R, Y + R); g.addColorStop(0, "#ffe39a"); g.addColorStop(1, "#b9831f"); x.fillStyle = g; x.beginPath(); for (let k = 0; k < 6; k++) x.lineTo(X + R * Math.cos((k * Math.PI) / 3), Y + R * Math.sin((k * Math.PI) / 3)); x.closePath(); x.fill(); x.stroke(); } });
    caseA(BOUCLIER, "#d3b9c6", () => { const g = x.createLinearGradient(0, 0, 128, 128); ["#f0dbe2", "#b7a0bd", "#eee3ec", "#c3a2b2", "#e6d2dc"].forEach((c2, i) => g.addColorStop(i / 4, c2)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); x.strokeStyle = "rgba(255,255,255,.28)"; x.lineWidth = 1; for (let k = 0; k < 7; k++) { x.beginPath(); x.moveTo(64, 64); x.lineTo(r() * 128, r() * 128); x.stroke(); } });
    caseA(GRIS, "#77756f", froisse(["#9b988f", "#55534e"], 400, 10));
    caseA(THERMIQUE, "#6e4a30", froisse(["#8d6440", "#3b271a"], 260, 18));
    caseA(VERRE, "#0a1018", () => { const g = x.createRadialGradient(45, 45, 4, 64, 64, 80); g.addColorStop(0, "#9fd0ff"); g.addColorStop(0.25, "#1b3a60"); g.addColorStop(1, "#05080d"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.anisotropy = 4;
    return t;
  }
  /* éclat spéculaire par case */
  const BRILL = [0.25, 0.9, 0.55, 0.15, 0.6, 0.3, 0.3, 0.15, 0.7, 0.8, 0.2, 1.0, 0.6, 0.05, 0.1, 1.0];

  /* ---------- pièces ---------- */
  let P = null; /* liste en cours */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  function piece(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    P.push([g, mat]);
  }
  const boite = (mat, w, h, d, x, y, z, rx, ry, rz) => piece(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const cyl = (mat, r1, r2, h, x, y, z, rx, ry, rz, n = 14, ouvert = false) => piece(new THREE.CylinderGeometry(r1, r2, h, n, 1, ouvert), mat, x, y, z, rx, ry, rz);
  const sphere = (mat, r, x, y, z, part = 1) => piece(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI * part), mat, x, y, z);
  /* barre entre deux points */
  function barre(mat, a, b, r = 0.04) {
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length();
    const g = new THREE.CylinderGeometry(r, r, L, 5, 1, true).toNonIndexed();
    g.applyQuaternion(Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    P.push([g, mat]);
  }
  /* parabole tournée vers l'axe donné ('y' par défaut), avec son cornet sur trois jambes */
  function parabole(R, x, y, z, rx = 0, ry = 0, rz = 0) {
    const garde = P; P = [];
    const pts = []; for (let k = 0; k <= 8; k++) { const r = (R * k) / 8; pts.push(new THREE.Vector2(Math.max(0.001, r), (0.22 * r * r) / R)); }
    piece(new THREE.LatheGeometry(pts, 28), PARABOLE);
    cyl(ALU, R * 0.02, R * 0.02, R * 0.05, 0, R * 0.22, 0);
    for (let k = 0; k < 3; k++) { const a = k * 2.094; barre(ALU, [R * 0.85 * Math.cos(a), R * 0.17, R * 0.85 * Math.sin(a)], [0, R * 0.6, 0], R * 0.014); }
    cyl(BLANC, R * 0.14, R * 0.08, R * 0.1, 0, R * 0.62, 0);
    const locales = P; P = garde;
    for (const [g, m] of locales) { g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); P.push([g, m]); }
  }
  function panneau(w, d, x, y, z, rx = 0, ry = 0, rz = 0) { boite(SOLAIRE, w, 0.06, d, x, y, z, rx, ry, rz); }
  const roue = (x, y, z, r, l) => { cyl(ROUE, r, r, l, x, y, z, 0, 0, Math.PI / 2, 14); cyl(ALU, r * 0.35, r * 0.35, l * 1.06, x, y, z, 0, 0, Math.PI / 2, 8); };
  const pieds = (R, h, r = 0.07, patin = 0.3, n = 4, mat = ALU, y0 = h) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
      barre(mat, [c * R * 0.5, y0, s * R * 0.5], [c * R, 0.08, s * R], r);
      barre(mat, [c * R * 0.35, y0 * 0.5, s * R * 0.35], [c * R * 0.85, y0 * 0.25, s * R * 0.85], r * 0.6);
      cyl(mat, patin, patin * 0.8, 0.1, c * R, 0.05, s * R);
    }
  };

  const MODELES = {
    voyager() {
      parabole(1.83, 0, 0.5, 0);
      cyl(NOIR, 0.95, 0.95, 0.46, 0, 0.2, 0, 0, 0, 0, 10); cyl(OR, 0.55, 0.55, 0.2, 0, -0.12, 0, 0, 0, 0, 10);
      /* le mât des instruments et sa plateforme */
      barre(ALU, [0.8, 0.1, 0], [3.4, -0.1, 0], 0.06); boite(GRIS, 0.55, 0.45, 0.5, 3.5, -0.1, 0); cyl(VERRE, 0.14, 0.14, 0.5, 3.6, -0.1, 0.35, Math.PI / 2); boite(OR, 0.3, 0.6, 0.3, 3.3, 0.25, 0.1);
      /* les trois générateurs nucléaires */
      barre(ALU, [-0.8, 0.1, 0], [-2.2, -0.25, 0], 0.07);
      for (let k = 0; k < 3; k++) cyl(AILETTES, 0.22, 0.22, 0.55, -2.35 - k * 0.6, -0.3 - k * 0.14, 0, 0, 0, Math.PI / 2 + 0.22, 10);
      /* magnétomètre : la longue perche treillis */
      for (let k = 0; k < 22; k++) { const z0 = 0.8 + k * 0.45, z1 = z0 + 0.45; for (const [dx, dy] of [[0.07, 0], [-0.07, 0], [0, 0.1]]) barre(ALU, [dx, dy, z0], [dx, dy, z1], 0.012); barre(ALU, [0.07, 0, z0], [0, 0.1, z1], 0.008); barre(ALU, [-0.07, 0, z0], [0.07, 0, z1], 0.008); }
      boite(BLANC, 0.2, 0.2, 0.2, 0, 0.02, 10.8);
      /* antennes radio en V et le disque d'or */
      barre(ARGENT, [0, -0.1, -0.7], [3.4, -2.6, -4.2], 0.02); barre(ARGENT, [0, -0.1, -0.7], [-3.4, -2.6, -4.2], 0.02);
      cyl(MIROIR, 0.16, 0.16, 0.04, 0.2, 0.2, 0.99, Math.PI / 2, 0, 0, 24);
    },
    pioneer() {
      parabole(1.37, 0, 0.45, 0); cyl(OR, 0.55, 0.55, 0.4, 0, 0.2, 0, 0, 0, 0, 6);
      for (const s of [-1, 1]) { barre(ALU, [0.4 * s, 0.1, 0.3], [2.8 * s, -0.2, 1.4], 0.04); cyl(AILETTES, 0.18, 0.18, 0.5, 3 * s, -0.22, 1.5, 0, s * -0.45, Math.PI / 2); }
      barre(ALU, [0, 0.1, -0.5], [0, 0, -5.5], 0.025); boite(BLANC, 0.18, 0.18, 0.18, 0, 0, -5.55);
      boite(MIROIR, 0.34, 0.2, 0.02, 0, 0.15, 0.62);
    },
    newhorizons() {
      /* un triangle doré, une parabole, un seul générateur */
      cyl(OR, 1.35, 1.35, 0.6, 0, 0, 0, 0, Math.PI / 6, 0, 3); parabole(1.05, 0, 0.42, 0.1);
      cyl(AILETTES, 0.24, 0.24, 1.3, 0, 0, -1.55, Math.PI / 2, 0, 0, 10); boite(NOIR, 0.3, 0.3, 0.4, 0, 0, -0.85);
      cyl(VERRE, 0.16, 0.16, 0.3, 0.75, 0.1, 0.35, 0, 0, Math.PI / 2); boite(GRIS, 0.4, 0.25, 0.4, -0.7, 0.05, 0.3);
    },
    apollo() {
      /* l'étage de descente du module lunaire, resté sur place, son échelle et le drapeau */
      cyl(OR, 2.05, 2.05, 1.65, 0, 2.05, 0, 0, Math.PI / 8, 0, 8); cyl(NOIR, 1.7, 1.7, 0.3, 0, 3.0, 0, 0, Math.PI / 8, 0, 8); cyl(GRIS, 0.65, 0.65, 0.12, 0, 3.2, 0);
      cyl(THERMIQUE, 0.45, 0.8, 0.6, 0, 0.95, 0, 0, 0, 0, 16, true);
      pieds(4.2, 2.4, 0.11, 0.46, 4, OR);
      for (const s of [-0.3, 0.3]) barre(ALU, [s, 2.6, -2.1], [s, 0.3, -3.3], 0.05);
      for (let k = 0; k < 7; k++) { const t = k / 7; barre(ALU, [-0.3, 2.4 - t * 2.1, -2.2 - t * 1.05], [0.3, 2.4 - t * 2.1, -2.2 - t * 1.05], 0.035); }
      boite(GRIS, 1.0, 0.1, 0.8, 0, 2.75, -2.15);
      barre(ALU, [5, 0, -2.5], [5, 2.6, -2.5], 0.05); boite(ROUGE, 1.5, 0.95, 0.04, 5.78, 2.1, -2.5);
      boite(BLANC, 0.9, 0.5, 0.6, -5.2, 0.3, 1.5); barre(ALU, [-5.2, 0.5, 1.5], [-5.2, 1.3, 1.5], 0.04); cyl(OR, 0.3, 0.3, 0.3, -5.2, 1.4, 1.5);
    },
    apollo_jeep() {
      MODELES.apollo();
      const X = 7, Z = 3.5;
      boite(ALU, 1.8, 0.16, 3.1, X, 0.75, Z);
      for (const dx of [-1, 1]) for (const dz of [-1.2, 1.2]) { roue(X + dx, 0.41, Z + dz, 0.41, 0.23); boite(CUIVRE, 0.34, 0.05, 0.85, X + dx, 0.92, Z + dz); }
      for (const dx of [-0.42, 0.42]) { boite(NOIR, 0.55, 0.08, 0.5, X + dx, 1.05, Z + 0.35); boite(NOIR, 0.55, 0.65, 0.08, X + dx, 1.35, Z + 0.62); }
      parabole(0.45, X + 0.5, 2.1, Z - 1.35, 0.5, 0, 0.3); barre(ALU, [X + 0.5, 0.8, Z - 1.35], [X + 0.5, 2.1, Z - 1.35], 0.04); boite(GRIS, 0.5, 0.4, 0.35, X - 0.45, 1.05, Z - 1.3);
    },
    lunokhod() {
      /* la baignoire sur huit roues, couvercle solaire ouvert */
      cyl(ARGENT, 1.08, 0.78, 0.75, 0, 1.0, 0, 0, 0, 0, 20); cyl(ALU, 1.14, 1.14, 0.08, 0, 1.4, 0, 0, 0, 0, 20);
      cyl(SOLAIRE, 1.1, 1.1, 0.06, 0, 2.2, 1.45, -0.95, 0, 0, 24); cyl(ARGENT, 1.12, 1.12, 0.04, 0, 2.21, 1.49, -0.95, 0, 0, 24);
      for (let k = 0; k < 4; k++) for (const s of [-0.95, 0.95]) roue(s, 0.26, -0.82 + k * 0.55, 0.255, 0.2);
      boite(GRIS, 1.5, 0.22, 1.9, 0, 0.55, 0);
      for (const s of [-0.3, 0.3]) cyl(VERRE, 0.11, 0.11, 0.2, s, 1.1, -1.05, Math.PI / 2);
      barre(ARGENT, [0.6, 1.4, -0.5], [1.3, 2.4, -0.8], 0.02); cyl(OR, 0.16, 0.06, 0.5, -0.6, 1.75, -0.5, -0.5, 0, 0.3);
    },
    yutu() {
      boite(OR, 1.1, 0.55, 1.5, 0, 0.75, 0);
      for (const dx of [-0.72, 0.72]) for (const dz of [-0.62, 0, 0.62]) roue(dx, 0.19, dz, 0.19, 0.16);
      for (const s of [-1, 1]) panneau(1.0, 1.2, s * 1.05, 1.15, 0.1, 0, 0, s * 0.22);
      barre(ALU, [0, 1.0, -0.4], [0, 1.75, -0.4], 0.04); boite(BLANC, 0.5, 0.18, 0.2, 0, 1.8, -0.4); for (const s of [-0.15, 0.15]) cyl(VERRE, 0.06, 0.06, 0.04, s, 1.8, -0.51, Math.PI / 2);
      parabole(0.34, 0.35, 1.45, 0.45, 0.5, 0, -0.2); barre(ALU, [0.35, 1.0, 0.45], [0.35, 1.45, 0.45], 0.03);
      /* l'atterrisseur, à côté */
      boite(OR, 2.0, 0.9, 2.0, 4.2, 1.2, 2); panneau(1.6, 1.0, 5.9, 1.7, 2, 0, 0, 0.3); for (const dx of [-1, 1]) for (const dz of [-1, 1]) { barre(ALU, [4.2 + dx * 0.8, 1.0, 2 + dz * 0.8], [4.2 + dx * 1.7, 0.08, 2 + dz * 1.7], 0.07); cyl(ALU, 0.25, 0.2, 0.08, 4.2 + dx * 1.7, 0.04, 2 + dz * 1.7); }
    },
    pragyan() {
      boite(OR, 0.6, 0.35, 0.85, 3.5, 0.45, 1);
      for (const dx of [-0.42, 0.42]) for (const dz of [-0.34, 0, 0.34]) roue(3.5 + dx, 0.13, 1 + dz, 0.13, 0.1);
      panneau(0.05, 0.8, 3.5, 0.95, 1.1); boite(SOLAIRE, 0.6, 0.75, 0.04, 3.5, 1.0, 1.35, -0.15);
      cyl(OR, 1.0, 1.0, 1.2, 0, 1.5, 0, 0, Math.PI / 4, 0, 4); boite(SOLAIRE, 1.3, 1.1, 0.06, 0, 1.55, 0.78); boite(SOLAIRE, 0.06, 1.1, 1.3, -0.78, 1.55, 0); pieds(1.6, 1.1, 0.07, 0.28);
      cyl(BLANC, 0.3, 0.3, 0.2, 0, 2.2, 0); barre(ALU, [0.4, 2.1, 0.4], [0.7, 2.9, 0.6], 0.03);
    },
    surveyor() {
      /* un trépied ouvert, un mât et deux panneaux plats */
      pieds(2.1, 1.1, 0.06, 0.28, 3, ALU);
      for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.79, b = a + 2.094; barre(ALU, [Math.cos(a), 1.1, Math.sin(a)], [Math.cos(b), 1.1, Math.sin(b)], 0.05); barre(ALU, [Math.cos(a), 1.1, Math.sin(a)], [0, 2.1, 0], 0.04); }
      boite(BLANC, 0.6, 0.7, 0.4, 0.5, 1.3, 0); boite(GRIS, 0.5, 0.6, 0.4, -0.5, 1.25, 0.2); sphere(OR, 0.32, 0, 0.85, 0);
      barre(ALU, [0, 1.1, 0], [0, 3.2, 0], 0.07); panneau(1.1, 0.95, -0.4, 3.25, 0, 0, 0, 0.5); boite(BLANC, 0.9, 0.05, 0.9, 0.7, 3.0, 0, 0, 0, -0.35);
    },
    luna9() {
      sphere(ARGENT, 0.33, 0, 0.36, 0);
      for (let k = 0; k < 4; k++) { const a = k * 1.571; boite(ALU, 0.5, 0.04, 0.36, Math.cos(a) * 0.55, 0.12, Math.sin(a) * 0.55, 0, -a, -0.12); }
      for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.79; barre(ALU, [0, 0.6, 0], [Math.cos(a) * 0.7, 1.15, Math.sin(a) * 0.7], 0.012); }
      cyl(VERRE, 0.07, 0.07, 0.2, 0, 0.75, 0);
    },
    retour() {
      boite(OR, 2.3, 0.9, 2.3, 0, 1.25, 0); pieds(2.7, 1.0, 0.09, 0.34);
      cyl(ARGENT, 0.75, 0.75, 1.2, 0, 2.3, 0); sphere(BLANC, 0.55, 0, 3.1, 0); cyl(THERMIQUE, 0.3, 0.55, 0.4, 0, 3.7, 0);
      barre(ALU, [1.15, 1.6, 0], [2.6, 0.9, 1.1], 0.07); cyl(GRIS, 0.12, 0.12, 0.6, 2.65, 0.55, 1.12);
      for (const s of [-1, 1]) panneau(1.3, 0.9, s * 1.9, 1.75, -0.3, 0, 0, s * 0.15);
    },
    slim() {
      /* posé sur le nez, panneau tourné vers l'ouest */
      boite(OR, 1.5, 2.3, 1.7, 0, 1.0, 0, 0, 0, 1.45); boite(SOLAIRE, 0.06, 1.5, 1.6, -0.1, 1.8, 0, 0, 0, 1.45);
      for (const s of [-0.5, 0.5]) { sphere(ALU, 0.22, 1.3, 0.3, s); cyl(THERMIQUE, 0.1, 0.25, 0.4, 1.4, 1.4, s, 0, 0, -0.5); }
    },
    nova() {
      cyl(ALU, 0.8, 0.8, 2.6, 0, 2.4, 0, 0, 0, 0, 6); boite(SOLAIRE, 1.3, 2.3, 0.05, 0, 2.5, 0.76); boite(OR, 1.0, 0.7, 1.0, 0, 3.3, 0);
      cyl(NOIR, 0.55, 0.55, 0.5, 0, 0.95, 0); pieds(1.9, 1.6, 0.06, 0.22, 6);
      parabole(0.3, 0.2, 4.0, 0, 0.4, 0, -0.4);
    },
    ghost() {
      boite(ARGENT, 2.4, 0.9, 2.4, 0, 1.35, 0); panneau(2.3, 2.3, 0, 1.85, 0); boite(SOLAIRE, 2.2, 0.9, 0.05, 0, 1.4, 1.24);
      pieds(2.4, 1.2, 0.07, 0.3); boite(OR, 0.6, 0.5, 0.6, 0.6, 2.15, 0.4); parabole(0.4, -0.7, 2.3, -0.5, -0.5, 0, 0.3);
    },
    impact() {
      piece(new THREE.TorusGeometry(2.2, 0.55, 6, 24), GRIS, 0, 0.1, 0, Math.PI / 2);
      for (let k = 0; k < 9; k++) boite(k % 2 ? ARGENT : ALU, 0.3, 0.1, 0.5, Math.cos(k * 2.4) * (0.4 + k * 0.14), 0.1, Math.sin(k * 2.4) * (0.4 + k * 0.14), k, k * 2, k * 3);
      barre(ALU, [0, 0, 0], [0, 3, 0], 0.07); sphere(ARGENT, 0.35, 0, 3.1, 0);
    },
    viking() {
      cyl(ALU, 0.95, 0.95, 0.45, 0, 1.0, 0, 0, 0, 0, 6); pieds(1.7, 0.95, 0.07, 0.3, 3);
      cyl(AILETTES, 0.32, 0.36, 0.3, -0.5, 1.4, 0); cyl(AILETTES, 0.32, 0.36, 0.3, 0.5, 1.4, 0); boite(BLANC, 0.6, 0.35, 0.6, 0, 1.4, 0.4);
      parabole(0.38, 0.5, 2.1, 0.55, 0.3, 0, -0.4); barre(ALU, [0.5, 1.2, 0.55], [0.5, 2.1, 0.55], 0.04);
      for (const s of [-0.35, 0.35]) { cyl(BLANC, 0.09, 0.09, 0.5, s, 1.6, -0.55); cyl(VERRE, 0.095, 0.095, 0.08, s, 1.78, -0.55); }
      barre(ARGENT, [0, 1.1, -0.9], [0.3, 0.4, -2.3], 0.05); boite(GRIS, 0.25, 0.15, 0.25, 0.3, 0.35, -2.4);
    },
    pathfinder() {
      /* les trois pétales solaires et, à côté, Sojourner */
      cyl(ALU, 0.65, 0.65, 0.3, 0, 0.3, 0, 0, 0, 0, 3);
      for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.52; boite(SOLAIRE, 1.2, 0.05, 0.9, Math.sin(a) * 1.05, 0.2, Math.cos(a) * 1.05, 0, a, 0); }
      boite(OR, 0.5, 0.35, 0.5, 0, 0.62, 0); barre(ALU, [0.1, 0.7, 0], [0.1, 1.6, 0], 0.05); cyl(BLANC, 0.14, 0.14, 0.18, 0.1, 1.65, 0);
      boite(OR, 0.48, 0.18, 0.65, 2.6, 0.26, 0.6); panneau(0.5, 0.65, 2.6, 0.38, 0.6);
      for (const dx of [-0.26, 0.26]) for (const dz of [-0.24, 0, 0.24]) roue(2.6 + dx, 0.07, 0.6 + dz, 0.07, 0.07);
    },
    mer() {
      boite(OR, 1.0, 0.4, 1.0, 0, 0.85, 0);
      boite(SOLAIRE, 1.55, 0.05, 1.1, 0, 1.12, 0.1); for (const s of [-1, 1]) boite(SOLAIRE, 0.75, 0.05, 0.9, s * 1.05, 1.12, 0.35, 0, s * 0.35, 0); boite(SOLAIRE, 0.9, 0.05, 0.6, 0, 1.12, 0.9);
      for (const dx of [-0.72, 0.72]) { for (const dz of [-0.75, 0.05, 0.75]) roue(dx, 0.13, dz, 0.13, 0.16); barre(ALU, [dx * 0.8, 0.65, 0], [dx, 0.2, -0.75], 0.035); barre(ALU, [dx * 0.8, 0.65, 0], [dx, 0.2, 0.75], 0.035); }
      barre(BLANC, [-0.3, 1.1, -0.45], [-0.3, 2.05, -0.45], 0.06); boite(BLANC, 0.5, 0.16, 0.2, -0.3, 2.1, -0.45); for (const s of [-0.15, 0.15]) cyl(VERRE, 0.055, 0.055, 0.04, -0.3 + s, 2.1, -0.56, Math.PI / 2);
      parabole(0.2, 0.45, 1.45, 0.1, 0.6, 0, 0); barre(ARGENT, [0.3, 0.85, -0.55], [0.3, 0.55, -1.3], 0.04); boite(GRIS, 0.2, 0.18, 0.18, 0.3, 0.5, -1.38);
    },
    curiosity(tube) {
      boite(BLANC, 1.6, 0.55, 2.0, 0, 1.25, 0.1);
      for (const dx of [-1.28, 1.28]) {
        for (const dz of [-1.35, 0.15, 1.3]) { roue(dx, 0.26, dz, 0.26, 0.4); barre(NOIR, [dx * 0.86, 0.3, dz], [dx * 0.86, 0.75, dz], 0.05); }
        barre(NOIR, [dx * 0.86, 0.75, -1.35], [dx * 0.66, 1.1, -0.2], 0.06); barre(NOIR, [dx * 0.66, 1.1, -0.2], [dx * 0.86, 0.75, 0.75], 0.06); barre(NOIR, [dx * 0.86, 0.75, 0.15], [dx * 0.86, 0.75, 1.3], 0.05);
      }
      /* le mât à caméras, le générateur incliné à l'arrière, le bras */
      barre(BLANC, [0.45, 1.5, -0.7], [0.45, 2.35, -0.7], 0.07); boite(BLANC, 0.48, 0.28, 0.3, 0.45, 2.45, -0.7); cyl(VERRE, 0.08, 0.08, 0.05, 0.35, 2.47, -0.87, Math.PI / 2); for (const s of [0.52, 0.62]) cyl(VERRE, 0.035, 0.035, 0.05, s, 2.42, -0.87, Math.PI / 2);
      cyl(AILETTES, 0.3, 0.3, 0.75, 0, 1.55, 1.45, 0.75, 0, 0, 10); parabole(0.22, -0.5, 1.95, 0.45, 0.6, 0.4, 0); cyl(ALU, 0.09, 0.09, 0.4, -0.1, 1.75, 0.6);
      barre(ALU, [-0.55, 1.2, -0.95], [-0.95, 1.05, -1.95], 0.042); barre(ALU, [-0.95, 1.05, -1.95], [-0.35, 0.8, -2.3], 0.036);
      sphere(NOIR, 0.07, -0.95, 1.05, -1.95); cyl(GRIS, 0.13, 0.13, 0.2, -0.32, 0.76, -2.32, 0, 0, Math.PI / 2); cyl(ALU, 0.05, 0.05, 0.3, -0.3, 0.55, -2.36); cyl(ARGENT, 0.015, 0.003, 0.3, -0.3, 0.27, -2.36);
      boite(OR, 1.2, 0.04, 0.5, 0, 1.55, -0.4);
    },
    perseverance() { MODELES.curiosity(); boite(BLANC, 0.62, 0.34, 0.34, 0.45, 2.45, -0.7); cyl(OR, 0.12, 0.12, 0.3, 0.45, 2.75, -0.7); cyl(ALU, 0.2, 0.2, 0.16, -0.32, 0.78, -2.48, Math.PI / 2); },
    ingenuity() {
      boite(OR, 0.16, 0.14, 0.16, 0, 0.28, 0); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) barre(NOIR, [a * 0.07, 0.25, b * 0.07], [a * 0.3, 0.01, b * 0.3], 0.012);
      barre(ALU, [0, 0.3, 0], [0, 0.62, 0], 0.016); boite(NOIR, 1.2, 0.012, 0.09, 0, 0.47, 0, 0, 0.5); boite(NOIR, 1.2, 0.012, 0.09, 0, 0.55, 0, 0, -0.8); panneau(0.4, 0.2, 0, 0.63, 0);
    },
    phoenix() { cyl(OR, 0.75, 0.75, 0.3, 0, 0.9, 0); pieds(1.4, 0.8, 0.06, 0.25, 3); for (const s of [-1, 1]) cyl(SOLAIRE, 1.05, 1.05, 0.03, s * 1.75, 1.05, 0, 0, 0, 0, 10); barre(ALU, [0, 1, -0.6], [0.6, 0.3, -2], 0.05); barre(ALU, [0.3, 1, 0.2], [0.3, 2.1, 0.2], 0.03); boite(BLANC, 0.3, 0.2, 0.15, 0.3, 2.15, 0.2); },
    insight() { cyl(OR, 0.75, 0.75, 0.3, 0, 0.9, 0); pieds(1.4, 0.8, 0.06, 0.25, 3); for (const s of [-1, 1]) cyl(SOLAIRE, 1.08, 1.08, 0.03, s * 1.75, 1.05, 0, 0, 0, 0, 10); sphere(ARGENT, 0.34, 0.4, 0, -1.9, 0.5); barre(ALU, [0, 1, -0.5], [0.4, 0.35, -1.9], 0.05); boite(BLANC, 0.5, 0.2, 0.4, -0.3, 1.15, 0.2); },
    zhurong() {
      boite(OR, 0.95, 0.45, 1.4, 0, 0.8, 0); for (const dx of [-0.75, 0.75]) for (const dz of [-0.7, 0, 0.7]) roue(dx, 0.17, dz, 0.17, 0.18);
      for (const s of [-1, 1]) { boite(SOLAIRE, 1.0, 0.04, 0.7, s * 0.95, 1.15, -0.2, 0, s * 0.55, s * 0.12); boite(SOLAIRE, 0.95, 0.04, 0.65, s * 0.9, 1.12, 0.65, 0, s * -0.45, s * 0.12); }
      barre(BLANC, [0, 1, -0.55], [0, 1.85, -0.55], 0.05); boite(BLANC, 0.4, 0.2, 0.2, 0, 1.9, -0.55); parabole(0.25, 0.2, 1.5, 0.4, 0.5, 0, -0.3);
    },
    mars3() { cyl(ALU, 0.6, 0.9, 0.5, 0, 0.3, 0); sphere(ARGENT, 0.55, 0, 0.55, 0, 0.5); for (let k = 0; k < 4; k++) { const a = k * 1.571; boite(ALU, 0.8, 0.04, 0.5, Math.cos(a) * 1.0, 0.1, Math.sin(a) * 1.0, 0, -a, -0.1); } barre(ALU, [0, 1, 0], [0.4, 2.0, 0], 0.02); },
    venera() {
      /* sphère pressurisée, grand disque de freinage, anneau d'atterrissage écrasable */
      piece(new THREE.TorusGeometry(1.05, 0.22, 8, 28), THERMIQUE, 0, 0.22, 0, Math.PI / 2);
      sphere(ARGENT, 0.78, 0, 1.25, 0); for (let k = 0; k < 8; k++) { const a = k * 0.785; barre(ALU, [Math.cos(a) * 1.0, 0.3, Math.sin(a) * 1.0], [Math.cos(a) * 0.6, 0.85, Math.sin(a) * 0.6], 0.045); }
      cyl(ALU, 1.25, 1.25, 0.06, 0, 2.05, 0, 0, 0, 0, 32); cyl(CUIVRE, 0.42, 0.42, 0.6, 0, 2.35, 0); piece(new THREE.TorusGeometry(0.42, 0.06, 6, 20), ARGENT, 0, 2.75, 0, Math.PI / 2);
      for (const s of [-1, 1]) cyl(VERRE, 0.11, 0.11, 0.15, s * 0.72, 1.45, -0.3, 0, 0, Math.PI / 2); barre(ARGENT, [0.6, 0.7, -0.6], [1.6, 0.15, -1.4], 0.05);
    },
    huygens() { cyl(OR, 0.65, 0.55, 0.35, 0, 0.25, 0, 0, 0, 0, 24); cyl(ALU, 0.68, 0.68, 0.05, 0, 0.45, 0, 0, 0, 0, 24); sphere(ALU, 0.3, 0.2, 0.46, 0, 0.5); boite(BLANC, 0.2, 0.18, 0.2, -0.3, 0.55, 0.1); barre(ALU, [0, 0.45, 0.3], [0, 0.95, 0.45], 0.02); },
    iss() {
      /* la grande poutre, huit ailes solaires, les modules en croix */
      boite(ALU, 94, 1.6, 1.6, 0, 0, 0);
      for (const x of [-44, -33, 33, 44]) for (const s of [-1, 1]) { boite(SOLAIRE, 9, 0.2, 32, x, 0, s * 19.5); barre(ALU, [x, 0, 0], [x, 0, s * 36], 0.4); }
      for (const s of [-1, 1]) boite(BLANC, 7, 0.2, 14, s * 14, -2, 9, 0.25);
      for (const [z, l] of [[-14, 12], [-3, 9], [8, 12], [19, 9]]) cyl(BLANC, 2.2, 2.2, l, 0, -3, z, Math.PI / 2, 0, 0, 18);
      cyl(BLANC, 2.2, 2.2, 10, 7, -3, 8, 0, 0, Math.PI / 2, 18); cyl(OR, 2.1, 2.1, 9, -6.5, -3, 8, 0, 0, Math.PI / 2, 18);
      for (const s of [-1, 1]) boite(SOLAIRE, 13, 0.2, 3, s * 9, -3, 22);
    },
    hubble() {
      cyl(ARGENT, 2.1, 2.1, 8, 0, 1.6, 0, 0, 0, 0, 24, true); cyl(NOIR, 2.0, 2.0, 7.9, 0, 1.6, 0, 0, 0, 0, 24, true); cyl(ARGENT, 2.4, 2.4, 4.6, 0, -4.6, 0, 0, 0, 0, 24); cyl(MIROIR, 1.9, 1.9, 0.1, 0, -2.2, 0, 0, 0, 0, 24);
      boite(ARGENT, 3.0, 0.15, 3.0, 2.6, 6.4, 0, 0, 0, 0.9);
      for (const s of [-1, 1]) { barre(ALU, [0, -1, 0], [s * 3.2, -1, 0], 0.15); boite(SOLAIRE, 2.6, 7.2, 0.12, s * 4.4, -1, 0); }
    },
    jwst() {
      /* cinq voiles minces en losange, bien séparées ; le grand miroir de dix-huit hexagones dorés */
      for (let k = 0; k < 5; k++) {
        const L = 10.6 - k * 0.35, l = 7.0 - k * 0.24, f = new THREE.Shape();
        f.moveTo(0, -L); f.lineTo(l * 0.55, -L * 0.45); f.lineTo(l, 0); f.lineTo(l * 0.55, L * 0.45); f.lineTo(0, L); f.lineTo(-l * 0.55, L * 0.45); f.lineTo(-l, 0); f.lineTo(-l * 0.55, -L * 0.45); f.closePath();
        const g = new THREE.ShapeGeometry(f), uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + uv.getX(i) / 16, 0.5 + uv.getY(i) / 23);
        piece(g, BOUCLIER, 0, -2.6 + k * 0.55, 0, -Math.PI / 2);
        for (const [a, b] of [[[0, -L], [l, 0]], [[l, 0], [0, L]], [[0, L], [-l, 0]], [[-l, 0], [0, -L]]]) barre(ARGENT, [a[0], -2.6 + k * 0.55, -a[1]], [b[0], -2.6 + k * 0.55, -b[1]], 0.035);
      }
      const R = 1.08;
      for (let q = -2; q <= 2; q++) for (let s = -2; s <= 2; s++) { const anneau = Math.max(Math.abs(q), Math.abs(s), Math.abs(q + s)); if (anneau === 0 || anneau > 2) continue; cyl(MIROIR, R * 0.96, R * 0.96, 0.14, q * R * 1.5, 4.3 + (s + q / 2) * R * 1.732, 0.6, Math.PI / 2, Math.PI / 6, 0, 6); }
      cyl(NOIR, 0.55, 0.55, 0.3, 0, 4.3, 0.75, Math.PI / 2); boite(NOIR, 2.0, 4.6, 0.6, 0, 2.2, 1.15); boite(GRIS, 2.2, 1.4, 1.8, 0, -3.5, 0.3);
      for (const [x, y] of [[0, 9.6], [-3.6, 1.6], [3.6, 1.6]]) barre(NOIR, [x, y, 0.5], [0, 4.6, -6.6], 0.08);
      cyl(MIROIR, 0.5, 0.5, 0.2, 0, 4.6, -6.6, Math.PI / 2); panneau(2.0, 3.4, 0, -3.8, 2.6, -0.3);
    },
    lro() { boite(OR, 1.6, 2.0, 1.6, 0, 0, 0); for (let k = 0; k < 3; k++) panneau(1.3, 2.4, 1.9 + k * 1.35, 0.4, 0); barre(ALU, [-0.8, 0, 0], [-2.2, -0.6, 0], 0.06); parabole(0.55, -2.3, -0.65, 0, 0, 0, 1.9); cyl(VERRE, 0.25, 0.25, 0.4, 0.3, -1.15, 0.3); },
    bepi() { boite(BLANC, 2.2, 1.7, 2.0, 0, 0, 0); boite(ARGENT, 2.3, 0.5, 2.1, 0, -1.0, 0); for (let k = 0; k < 3; k++) boite(SOLAIRE, 2.3, 0.07, 2.0, 2.6 + k * 2.35, 0.5, 0, 0.45); parabole(0.55, -1.7, 0.6, 0, 0, 0, 0.6); barre(ALU, [-1.1, 0, 0], [-1.7, 0.6, 0], 0.05); cyl(VERRE, 0.25, 0.25, 0.2, 0.4, -1.3, 0); },
    mio() { cyl(SOLAIRE, 0.95, 0.95, 1.05, 0, 0, 0, 0, 0, 0, 8); cyl(ARGENT, 0.98, 0.98, 0.12, 0, 0.6, 0, 0, 0, 0, 8); parabole(0.4, 0, 0.75, 0); for (let k = 0; k < 4; k++) { const a = k * 1.571; barre(ALU, [0, 0, 0], [Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5], 0.03); } },
    juno() {
      /* trois immenses ailes à 120 degrés */
      cyl(OR, 1.75, 1.75, 1.6, 0, 0, 0, 0, 0, 0, 6); parabole(1.25, 0, 0.9, 0);
      for (let k = 0; k < 3; k++) { const a = k * 2.094; for (let i = 0; i < 3; i++) { const d = 3.0 + i * 2.75; boite(SOLAIRE, 2.65, 0.08, 2.5, Math.cos(a) * d, 0.2, Math.sin(a) * d, 0, -a, 0); } barre(ALU, [Math.cos(a) * 1.5, 0.2, Math.sin(a) * 1.5], [Math.cos(a) * 9.8, 0.2, Math.sin(a) * 9.8], 0.07); }
      barre(ALU, [9.8, 0.2, 0], [11.5, 0.2, 0], 0.05); boite(GRIS, 0.4, 0.4, 0.4, 11.6, 0.2, 0);
    },
    galileo() { parabole(2.4, 0, 2.2, 0); cyl(OR, 1.0, 1.0, 1.6, 0, 1.1, 0, 0, 0, 0, 8); cyl(BLANC, 0.8, 0.8, 1.2, 0, -0.4, 0); cyl(THERMIQUE, 0.65, 0.2, 0.6, 0, -1.4, 0); for (const s of [-1, 1]) { barre(ALU, [0, 0.6, 0], [s * 4.4, -0.4, 0], 0.09); cyl(AILETTES, 0.28, 0.28, 1.2, s * 4.8, -0.45, 0, 0, 0, Math.PI / 2); } barre(ALU, [0, 1, 0], [0, 0.8, 10.5], 0.06); },
    cassini() {
      parabole(2.0, 0, 3.4, 0); cyl(OR, 1.0, 1.25, 3.6, 0, 1.0, 0, 0, 0, 0, 12); cyl(ALU, 1.15, 1.15, 0.6, 0, 3.1, 0, 0, 0, 0, 12);
      cyl(OR, 1.35, 1.35, 0.5, 1.6, 1.4, 0, 0, 0, Math.PI / 2, 24); cyl(NOIR, 0.55, 0.7, 0.8, -0.55, -1.2, 0); cyl(NOIR, 0.55, 0.7, 0.8, 0.55, -1.2, 0);
      for (let k = 0; k < 3; k++) { const a = 2.6 + k * 0.55; cyl(AILETTES, 0.25, 0.25, 1.1, Math.cos(a) * 1.7, -0.5, Math.sin(a) * 1.7, 0, -a, Math.PI / 2); }
      barre(ALU, [-1, 1.8, 0], [-9, 1.8, 0], 0.06); boite(GRIS, 1.0, 1.2, 0.9, 0, 1.6, -1.45); cyl(VERRE, 0.2, 0.2, 0.5, 0.2, 1.8, -2.0, Math.PI / 2);
      for (const d of [[5, -2, 3], [-5, -2, 3], [0, -3, -6]]) barre(ARGENT, [0, 2.2, 0], d, 0.03);
    },
    retour_sonde() { boite(OR, 2.4, 2.1, 2.4, 0, 0, 0); parabole(1.05, 0, 1.1, 0); for (const s of [-1, 1]) panneau(2.2, 2.4, s * 2.6, 0, 0, 0.3); cyl(THERMIQUE, 0.4, 0.8, 0.5, 0, -1.3, 0); barre(ALU, [1.2, -0.6, 0], [2.6, -2.6, 0.4], 0.07); },
    dawn() { boite(OR, 1.6, 1.8, 1.3, 0, 0, 0); parabole(0.75, 0, 0, 0.75, Math.PI / 2); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) panneau(2.6, 2.3, s * (2.3 + k * 2.7), 0, 0); cyl(NOIR, 0.2, 0.3, 0.3, 0, -1.05, 0); },
    rosetta() { boite(OR, 2.1, 2.8, 2.0, 0, 0, 0); parabole(1.1, 0, 0.3, -1.35, -Math.PI / 2); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) panneau(2.6, 2.3, s * (2.5 + k * 2.72), 0, 0, 1.35); boite(SOLAIRE, 0.8, 0.7, 0.8, 0, 0.4, 1.45); for (const s of [-1, 1]) barre(ALU, [s * 0.3, 0.1, 1.45], [s * 0.9, -0.6, 2.1], 0.05); },
    parker() {
      /* le bouclier blanc devant, le corps caché dans son ombre */
      cyl(BLANC, 1.2, 1.2, 0.14, 0, 1.75, 0, 0, 0, 0, 6); cyl(THERMIQUE, 1.18, 1.18, 0.14, 0, 1.6, 0, 0, 0, 0, 6);
      cyl(OR, 0.5, 0.55, 1.5, 0, 0.1, 0, 0, 0, 0, 6); for (const s of [-1, 1]) { barre(ALU, [0, 1.0, 0], [s * 0.6, 1.55, 0], 0.04); panneau(0.95, 0.65, s * 1.0, -0.1, 0, 0, 0, s * 0.7); barre(ARGENT, [0, 1.4, 0], [s * 2.6, 1.55, 0.4], 0.015); }
      parabole(0.28, 0, -1.0, 0, Math.PI);
    },
    solarorbiter() { boite(NOIR, 1.6, 2.4, 1.6, 0, 0, 0); boite(THERMIQUE, 2.4, 3.0, 0.16, 0, 0, -1.0); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) panneau(2.3, 1.2, s * (2.2 + k * 2.4), 0, 0.2, 1.2); parabole(0.55, 0, -1.8, 0.2, Math.PI); barre(ALU, [0, 0, 0.8], [0, 0, 5], 0.05); },
    juice() { boite(OR, 2.6, 2.8, 2.4, 0, 0, 0); parabole(1.27, 0, 0, -1.55, -Math.PI / 2);
      for (const s of [-1, 1]) { barre(ALU, [s * 1.3, 0, 0], [s * 3, 0, 0], 0.08); for (let k = 0; k < 3; k++) panneau(2.3, 2.5, s * (4.2 + k * 2.4), 0, 0); panneau(2.3, 2.5, s * 6.6, 0, 2.6); panneau(2.3, 2.5, s * 6.6, 0, -2.6); }
      barre(ALU, [0, -1.4, 0], [0, -8, 2], 0.06); },
    clipper() { cyl(ALU, 1.2, 1.2, 4.4, 0, 0, 0, 0, 0, 0, 14); boite(OR, 2.2, 1.6, 2.2, 0, 0.6, 0); parabole(1.5, 0, 0.4, -2.0, -Math.PI / 2);
      for (const s of [-1, 1]) { barre(ALU, [s * 1.2, -0.6, 0], [s * 15, -0.6, 0], 0.1); for (let k = 0; k < 5; k++) boite(SOLAIRE, 2.55, 0.08, 4.1, s * (3.4 + k * 2.7), -0.6, 0); }
      for (const d of [-1, 1]) barre(ARGENT, [-9, -0.6, 0], [-9, -0.6 + d * 4, 2], 0.03); },
    lucy() { boite(GRIS, 1.6, 2.2, 1.6, 0, 0, 0); parabole(0.95, 0, 0, -1.1, -Math.PI / 2); for (const s of [-1, 1]) { cyl(SOLAIRE, 3.6, 3.6, 0.08, s * 4.6, 0, 0, Math.PI / 2, 0, 0, 10); barre(ALU, [0, 0, 0], [s * 4.6, 0, 0], 0.12); } boite(BLANC, 1.2, 0.4, 0.8, 0, 1.4, 0); },
    psyche() { boite(OR, 2.0, 3.0, 1.8, 0, 0, 0); parabole(1.0, 0, 0, -1.2, -Math.PI / 2); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) panneau(2.6, 3.0, s * (2.5 + k * 2.7), 0, 0, 1.2); panneau(2.6, 2.4, s * 5.2, -2.7, 1.0, 1.2); } cyl(NOIR, 0.3, 0.45, 0.4, 0, -1.7, 0); },
    hera() { boite(OR, 1.6, 1.7, 1.6, 0, 0, 0); parabole(0.6, 0, 1.0, 0); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) panneau(1.3, 1.5, s * (1.5 + k * 1.35), 0, 0); cyl(VERRE, 0.2, 0.2, 0.3, 0.4, 0.2, -0.95, Math.PI / 2); for (const s of [-1, 1]) boite(ALU, 0.25, 0.35, 0.3, s * 0.4, -1.1, 0.3); },
  };
  /* l'axe « antenne » (+Y ou −Z selon le modèle) tourné vers la Terre, vue d'ici : vers le Soleil */
  const AXE = { newhorizons: [0, 1, 0], voyager: [0, 1, 0], pioneer: [0, 1, 0], parker: [0, 1, 0], galileo: [0, 1, 0], cassini: [0, 1, 0], hera: [0, 1, 0], mio: [0, 1, 0], retour_sonde: [0, 1, 0], rosetta: [0, 0.35, -1], juice: [0, 0.6, -1], clipper: [0, 1, -0.4], lucy: [0, 0.3, -1], psyche: [0, 0.8, -1], solarorbiter: [0, 0.2, -1], juno: [0, 1, 0] };

  /* fusionne les pièces : positions, normales, uv dans la bonne case, éclat */
  function fusion(liste) {
    let n = 0; for (const [g] of liste) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), br = new Float32Array(n);
    let k = 0;
    for (const [g, mat] of liste) {
      const c = g.attributes.position.count, U = g.attributes.uv;
      pos.set(g.attributes.position.array, k * 3); nor.set(g.attributes.normal.array, k * 3);
      for (let i = 0; i < c; i++) {
        uv[(k + i) * 2] = ((mat % 4) + 0.03 + 0.94 * U.getX(i)) / 4;
        uv[(k + i) * 2 + 1] = (Math.floor(mat / 4) + 0.03 + 0.94 * U.getY(i)) / 4;
        br[k + i] = BRILL[mat];
      }
      k += c; g.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("brill", new THREE.BufferAttribute(br, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }

  let commun = null;
  const geometries = new Map();
  function matiere() {
    if (commun) return commun;
    commun = new THREE.ShaderMaterial({
      uniforms: { uT: { value: atlas() }, uSoleil: { value: new THREE.Vector3(0.4, 0.8, 0.45).normalize() }, uA: { value: 1 } },
      vertexShader: "attribute float brill; varying vec2 vUv; varying vec3 vN, vV; varying float vB; void main(){ vUv = uv; vB = brill; vec4 m = modelMatrix*vec4(position,1.0); vN = mat3(modelMatrix)*normal; vV = cameraPosition - m.xyz; gl_Position = projectionMatrix*viewMatrix*m; }",
      fragmentShader: `
        uniform sampler2D uT; uniform vec3 uSoleil; uniform float uA; varying vec2 vUv; varying vec3 vN, vV; varying float vB;
        void main(){
          vec3 n = normalize(vN), v = normalize(vV);
          if (dot(n, v) < 0.0) n = -n;
          vec3 c = texture2D(uT, vUv).rgb;
          float d = max(dot(n, uSoleil), 0.0);
          vec3 h = normalize(uSoleil + v);
          float s = pow(max(dot(n, h), 0.0), 8.0 + 60.0*vB) * vB;
          float bord = 1.0 - max(dot(n, v), 0.0); bord *= bord * bord;
          /* reflets : un ciel sombre et un sol éclairé renvoyés par les surfaces brillantes */
          vec3 r = reflect(-v, n);
          float env = 0.5 + 0.5 * dot(r, uSoleil);
          vec3 col = c * (0.17 + 0.95*d + vB*0.35*env*env + step(0.95, vB)*0.3*(0.4 + 0.6*env)) + mix(vec3(1.0), c, 0.6) * s * 0.9 + vec3(0.28,0.36,0.55) * bord * 0.35;
          col = col / (1.0 + 0.28*col);
          gl_FragColor = vec4(col*1.08, uA);
        }`,
      side: THREE.DoubleSide,
    });
    return commun;
  }
  // les missions terminées : la même matière, en transparence
  let pale = null;
  function fantome() {
    const c = matiere();
    if (!pale || pale.userData.de !== c) {
      pale = new THREE.ShaderMaterial({ uniforms: { uT: c.uniforms.uT, uSoleil: c.uniforms.uSoleil, uA: { value: 0.38 } }, vertexShader: c.vertexShader, fragmentShader: c.fragmentShader, side: THREE.DoubleSide, transparent: true, depthWrite: false });
      pale.userData.de = c;
    }
    return pale;
  }
  function geometrie(type) {
    let g = geometries.get(type);
    if (!g) { P = []; MODELES[type](); g = fusion(P); P = null; geometries.set(type, g); }
    return g;
  }
  const vS = new THREE.Vector3(), vM = new THREE.Vector3(), qM = new THREE.Quaternion(), origine = { objet: null };
  /* le maillage d'un engin (mètres) ; la lumière vient de objet.userData.soleilLocal (posé par le terrain) ou du Soleil */
  function modele(type) {
    const m = new THREE.Mesh(geometrie(type), matiere());
    m.onBeforeRender = function () {
      const local = this.parent && this.parent.userData.soleilLocal;
      if (local) vS.copy(local).applyQuaternion(this.parent.getWorldQuaternion(qM));
      else {
        if (origine.objet) vS.setFromMatrixPosition(origine.objet.matrixWorld); else vS.set(0, 0, 0);
        vS.sub(vM.setFromMatrixPosition(this.matrixWorld));
      }
      this.material.uniforms.uSoleil.value.copy(vS).normalize();
      this.material.uniformsNeedUpdate = true;
    };
    return m;
  }
  /* engin recentré, de rayon 1 */
  function maquette(type) {
    const m = modele(type), s = m.geometry.boundingSphere, k = 1 / s.radius;
    m.scale.setScalar(k);
    m.position.copy(s.center).multiplyScalar(-k);
    const interne = new THREE.Group(); interne.add(m);
    const g = new THREE.Group(); g.add(interne);
    return g;
  }

  /* ---------- trajectoires ---------- */
  function pointTraj(T, jd) {
    const n = T.length;
    if (jd <= T[0][0]) return null;
    let i = 0; while (i < n - 2 && T[i + 1][0] < jd) i++;
    const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(n - 1, i + 2)];
    const t = (jd - b[0]) / (c[0] - b[0]);
    if (t > 1) return [1, 2, 3].map((k) => c[k] + ((c[k] - b[k]) * (jd - c[0])) / (c[0] - b[0]));
    /* Hermite non uniforme : les pas sont inégaux */
    return [1, 2, 3].map((k) => {
      const m1 = ((c[k] - a[k]) / (c[0] - a[0] || 1)) * (c[0] - b[0]), m2 = ((d[k] - b[k]) / (d[0] - b[0] || 1)) * (c[0] - b[0]);
      const t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m2;
    });
  }
  /* deux corps autour du Soleil, depuis l'état au 26/12/2026 (survols des planètes ignorés) */
  function propager(e, jd) {
    let reste = Math.max(-7300, Math.min(7300, jd - JD_ETAT)); // position prolongée : indicative au-delà de quelques mois
    const GM = 0.0002959122, p = e.slice(0, 3), v = e.slice(3, 6), sens = Math.sign(reste);
    const acc = (h) => { const r = Math.hypot(p[0], p[1], p[2]), k = -GM / (r * r * r); for (let i = 0; i < 3; i++) v[i] += k * p[i] * h * 0.5; };
    // pas adapté à la distance au Soleil : fin au périhélie, large au loin
    for (let n = 0; reste * sens > 1e-6 && n < 60000; n++) {
      const r = Math.hypot(p[0], p[1], p[2]), h = sens * Math.min(reste * sens, 8, Math.max(0.02, 0.04 * Math.sqrt((r * r * r) / GM)));
      acc(h); for (let i = 0; i < 3; i++) p[i] += v[i] * h; acc(h);
      reste -= h;
    }
    return p;
  }
  const C67 = { a: 3.46, e: 0.641, i: 7.04, om: 50.1, w: 12.8, tp: 2457247.59 };
  function comete67(jd) {
    const { a, e, i, om, w, tp } = C67;
    let M = ((2 * Math.PI * (jd - tp)) / (365.25 * a ** 1.5)) % (2 * Math.PI), E = e > 0.8 ? Math.PI : M;
    for (let k = 0; k < 20; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const u = a * (Math.cos(E) - e), v = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const ci = Math.cos(i * RAD), si = Math.sin(i * RAD), co = Math.cos(om * RAD), so = Math.sin(om * RAD), cw = Math.cos(w * RAD), sw = Math.sin(w * RAD);
    return [(co * cw - so * sw * ci) * u + (-co * sw - so * cw * ci) * v, (so * cw + co * sw * ci) * u + (-so * sw + co * cw * ci) * v, sw * si * u + cw * si * v];
  }

  function creer(opt = {}) {
    const placer = opt.versScene || ECHELLE.placer, orbiteR = opt.orbite || ECHELLE.orbite;
    const date0 = opt.date || new Date(Date.UTC(2026, 11, 26, 12));
    const objet = new THREE.Group(); objet.name = "missions";
    origine.objet = objet;
    const aJeter = [], garde = (o) => (aJeter.push(o), o);
    let visible = true;
    const place = (p, c = new THREE.Vector3()) => placer(p[0], p[1], p[2], c);

    /* ----- sondes en route ----- */
    const astres = ROUTE.map(([id, nom, type, description]) => {
      const o = maquette(type);
      return { id, nom, kind: "probe", type, rayonKm: 0.01, rayonAffiche: 0.07, position: new THREE.Vector3(), objet: o, description, terminee: TERMINEES.has(id), cache: false };
    });
    /* trajectoires des grandes voyageuses */
    const COUL = { voyager1: [1.0, 0.78, 0.36], voyager2: [0.42, 0.85, 0.95], pioneer10: [0.75, 0.62, 0.9], pioneer11: [0.6, 0.55, 0.85], newhorizons: [0.95, 0.5, 0.45] };
    const mT = garde(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const traces = {};
    for (const id in TRAJ) {
      const T = TRAJ[id], c = COUL[id], lp = [], lc = [];
      let avant = null, fa = 0;
      for (let i = 0; i < T.length - 1; i++) {
        const sous = 14;
        for (let k = i ? 1 : 0; k <= sous; k++) {
          const jd = k === 0 ? T[i][0] + 0.01 : T[i][0] + ((T[i + 1][0] - T[i][0]) * k) / sous;
          const p = place(pointTraj(T, jd)), f = 0.05 + 0.75 * Math.pow((jd - T[0][0]) / (JD_ETAT - T[0][0]), 2.2);
          if (avant) { lp.push(avant.x, avant.y, avant.z, p.x, p.y, p.z); lc.push(c[0] * fa, c[1] * fa, c[2] * fa, c[0] * f, c[1] * f, c[2] * f); }
          avant = p; fa = f;
        }
      }
      const g = garde(new THREE.BufferGeometry());
      g.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(lc, 3));
      const l = traces[id] = new THREE.LineSegments(g, mT);
      l.frustumCulled = false; l.visible = !id.startsWith("pioneer");
      objet.add(l);
    }
    /* repères lointains : un petit losange par sonde, de taille fixe à l'écran */
    const gR = garde(new THREE.BufferGeometry());
    gR.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ROUTE.length * 3), 3));
    gR.setAttribute("rang", new THREE.BufferAttribute(Float32Array.from(ROUTE, (_, k) => k), 1));
    const mR = garde(new THREE.ShaderMaterial({
      uniforms: { uTaille: { value: 4 }, uChoisi: { value: -1 }, uLoin: { value: 0 } },
      vertexShader: "uniform float uTaille, uChoisi, uLoin; attribute float rang; varying float vA; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; float c = step(abs(rang-uChoisi), 0.5); vA = mix(0.35, 1.0, c); gl_PointSize = uTaille*(1.0+c); if (c < 0.5 && uLoin > 0.5 && length(position) < 6.0) gl_Position = vec4(2.0,2.0,2.0,1.0); if (-mv.z < 4.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }",
      fragmentShader: "varying float vA; void main(){ vec2 p = abs(gl_PointCoord*2.0-1.0); float d = p.x+p.y; float a = smoothstep(1.0,0.75,d) * (0.25 + 0.75*smoothstep(0.35,0.6,d)) * vA; gl_FragColor = vec4(vec3(0.95,0.8,0.52)*a, a); }",
      transparent: true, depthWrite: false,
    }));
    const reperes = new THREE.Points(gR, mR); reperes.frustumCulled = false;
    objet.add(reperes);

    /* ----- engins en orbite ----- */
    const autour = {}, orbiteurs = [];
    const gCercle = garde(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 129 }, (_, k) => new THREE.Vector3(Math.cos((k / 128) * 6.283185), 0, Math.sin((k / 128) * 6.283185)))));
    const RKM = { earth: 6371, moon: 1737, mercury: 2440, jupiter: 69911, saturn: 58232, ceres: 470 };
    ORBITE.forEach(([astre, id, nom, type, aKm, inc, per, description, finie], k) => {
      if (!autour[astre]) { autour[astre] = new THREE.Group(); autour[astre].name = "missions-" + astre; autour[astre].visible = false; }
      const rayon = id === "jwst" ? 4.6 : Math.max(1.12 + (k % 3) * 0.04, orbiteR(aKm, RKM[astre]));
      const plan = new THREE.Group();
      if (per) {
        plan.rotation.set(inc * RAD, k * 2.1, 0, "YXZ");
        const l = new THREE.Line(gCercle, garde(new THREE.LineBasicMaterial({ color: 0xcaa45e, transparent: true, opacity: finie ? 0.1 : 0.22, depthWrite: false })));
        l.scale.setScalar(rayon);
        plan.add(l);
      }
      const o = maquette(type);
      if (finie) o.traverse((x) => x.isMesh && (x.material = fantome()));
      plan.add(o); autour[astre].add(plan);
      orbiteurs.push({ astre, id, nom: finie ? nom + " · mission terminée" : nom, o, rayon, per, phase: k * 1.7, description, finie: !!finie, type });
    });

    /* ----- sites au sol ----- */
    const poses = {};
    for (const astre in SITES)
      poses[astre] = SITES[astre].map(([id, nom, annee, lat, lon, type, cap, description]) => {
        const m = modele(type), o = new THREE.Group();
        o.add(m); o.name = id;
        const b = m.geometry.boundingBox;
        /* taille de référence : au moins la demi-envergure, pour que les engins plats ne soient pas géants */
        const taille = Math.max(b.max.y - Math.min(0, b.min.y), 0.5 * Math.min(14, Math.max(b.max.x - b.min.x, b.max.z - b.min.z)));
        return { id, nom, annee, lat, lon, objet: o, taille, cap, vuPx: 58, description, type };
      });
    /* repères lointains : un petit anneau doré posé sur le sol, qui s'efface quand l'engin apparaît */
    const gA = garde(new THREE.RingGeometry(0.34, 0.5, 20)); gA.rotateX(-Math.PI / 2);
    const marques = {};
    for (const a in poses)
      marques[a] = poses[a].map((p) => {
        const mat = garde(new THREE.MeshBasicMaterial({ color: 0xffd36e, transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
        const m = new THREE.Mesh(gA, mat), o = new THREE.Group();
        o.add(m);
        /* distance de la caméra en rayons de l'astre (l'échelle du repère monde de l'astre est son rayon affiché) */
        m.onBeforeRender = (r, sc, cam) => {
          const corps = o.parent && o.parent.parent;
          const R = corps ? vA.setFromMatrixScale(corps.matrixWorld).x : 1;
          const d = vB.setFromMatrixPosition(m.matrixWorld).distanceTo(vS.setFromMatrixPosition(cam.matrixWorld)) / R;
          mat.opacity = 0.85 * Math.max(0, Math.min(1, (d - 0.3) / 0.2)) * Math.max(0, Math.min(1, (3 - d) / 1.2));
        };
        return { id: p.id + "-repere", nom: p.nom, lat: p.lat, lon: p.lon, objet: o, taille: 1, vuPx: 10, pres: 4 };
      });
    const poser = () => { if (typeof GLOBE === "undefined" || !GLOBE.reperes) return; for (const a in poses) GLOBE.reperes(a, visible ? [...poses[a], ...marques[a]] : null); };

    let jdVu = null, temps = 0;
    const vB = new THREE.Vector3(), vA = new THREE.Vector3(), versSoleil = new THREE.Vector3(), antiSoleil = new THREE.Vector3(1, 0, 0);
    function dater(jd, date) {
      jdVu = jd;
      const R = gR.attributes.position;
      astres.forEach((a, k) => {
        let p = null;
        if (TRAJ[a.id]) p = pointTraj(TRAJ[a.id], jd);
        else if (a.id === "rosetta") p = comete67(jd);
        else if (ETAT[a.id]) p = propager(ETAT[a.id], jd);
        a.cache = !p;
        if (p) {
          place(p, a.position);
          if (a.id === "rosetta") a.position.y += 0.09;
          versSoleil.copy(a.position).negate().normalize();
          const axe = AXE[a.type] || [0, 1, 0];
          a.objet.children[0].quaternion.setFromUnitVectors(vA.fromArray(axe).normalize(), versSoleil);
          R.setXYZ(k, a.position.x, a.position.y, a.position.z);
        } else R.setXYZ(k, 1e9, 0, 0);
        a.objet.visible = !a.cache && visible;
      });
      R.needsUpdate = true;
      if (typeof Astronomy !== "undefined" && date) {
        const v = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECL(), Astronomy.HelioVector(Astronomy.Body.Earth, date));
        antiSoleil.set(v.x, v.z, -v.y).normalize();
      }
    }
    dater(jdDe(date0), date0);

    function majour(e) {
      const dt = e.dt || 0.016;
      if (!e.reduit) temps += dt;
      const date = e.date || date0, jd = jdDe(date);
      if (Math.abs(jd - jdVu) > 0.25) dater(jd, date);
      if (!visible) return;
      const cam = e.camera;
      if (cam) {
        const d = vA.setFromMatrixPosition(cam.matrixWorld).distanceTo(vB.setFromMatrixPosition(objet.matrixWorld));
        const t = Math.max(0, Math.min(1, (d - 16) / 20));
        for (const id in traces) traces[id].visible = !id.startsWith("pioneer") || e.choisi === id;
        mT.opacity = t;
        mR.uniforms.uTaille.value = (3.6 + 2 * t) * (e.hauteur ? Math.max(1, e.hauteur / 700) : 1);
        mR.uniforms.uChoisi.value = ROUTE.findIndex((r) => r[0] === e.choisi);
        mR.uniforms.uLoin.value = d > 20 ? 1 : 0;
      }
      const g = e.regarde;
      for (const id in autour) autour[id].visible = !!g && g.id === id && g.pxRayon > 90;
      for (const o of orbiteurs) {
        if (!autour[o.astre].visible) continue;
        /* environ 30 pixels à l'écran, sans jamais dépasser un dixième du rayon */
        const k = Math.min(0.09, 24 / g.pxRayon);
        o.o.scale.setScalar(k * (o.id === "iss" ? 1.3 : 1));
        if (o.per) {
          const a = o.phase + (temps * 6.283185) / o.per;
          o.o.position.set(Math.cos(a) * o.rayon, 0, Math.sin(a) * o.rayon);
          o.o.rotation.y = -a;
        } else {
          o.o.position.copy(antiSoleil).multiplyScalar(o.rayon);
          /* Webb : le bouclier (−Y) vers le Soleil */
          o.o.quaternion.setFromUnitVectors(vA.set(0, 1, 0.35).normalize(), antiSoleil);
        }
      }
    }
    function montrer(oui) {
      visible = !!oui;
      objet.visible = visible;
      for (const a of astres) a.objet.visible = visible && !a.cache;
      for (const o of orbiteurs) o.o.parent.visible = visible;
      for (const a in poses) for (const p of poses[a]) p.objet.children[0].visible = visible;
    }
    return {
      objet, astres, autour, poses, marques, orbiteurs, majour, montrer, poser,
      dispose() {
        for (const o of aJeter) o.dispose();
        for (const g of geometries.values()) g.dispose();
        geometries.clear();
        if (commun) { commun.uniforms.uT.value.dispose(); commun.dispose(); commun = null; }
        objet.removeFromParent();
        for (const id in autour) autour[id].removeFromParent();
      },
    };
  }
  return { creer, modele, maquette, MODELES: Object.keys(MODELES), SITES, ORBITE, ROUTE };
})();

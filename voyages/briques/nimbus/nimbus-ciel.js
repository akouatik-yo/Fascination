'use strict';

// La source hors ligne est figée au début de nimbus-scene.js, quand tous les scripts sont lus et avant que l'interface ne s'écrive.
let offlineSource = '';

/* ============================================================================
   1. EPH — adaptateur vers Astronomy Engine 2.1.19 (astronomy.min.js, MIT, © Don Cross)
   Le moteur du ciel attend des radians, un azimut compté depuis le sud et des hauteurs
   géométriques ; l'adaptateur garde cette interface : hauteur et azimut APPARENTS (réfraction standard,
   parallaxe topocentrique de la Lune comprise), si bien que getAstro n'ajoute ni réfraction ni parallaxe.
   En plus : les cinq planètes à l'œil nu (position, magnitude), les axes de la Lune (libration comprise),
   la géométrie des éclipses. Les instants (levers, crépuscules) viennent de SearchRiseSet et SearchAltitude.
   ============================================================================ */
// teintes d'après l'indice de couleur : Mercure blanc crème, Vénus blanche, Mars orangée, Jupiter crème, Saturne jaune pâle
const PLANETES_EPH = [
  { id: 'Mercury', nom: 'Mercure', col: [1, 0.94, 0.86] }, { id: 'Venus', nom: 'Vénus', col: [1, 0.97, 0.9] },
  { id: 'Mars', nom: 'Mars', col: [1, 0.62, 0.42] }, { id: 'Jupiter', nom: 'Jupiter', col: [1, 0.93, 0.8] }, { id: 'Saturn', nom: 'Saturne', col: [1, 0.87, 0.62] }
];
const EPH = (function () {
  const A = Astronomy, r = Math.PI / 180;
  const obsDe = (lat, lng) => new A.Observer(lat, lng, 0);
  const toDays = d => d.valueOf() / 86400000 - 0.5 + 2440588 - 2451545;
  const dt = (t) => t ? t.date : new Date(NaN);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cro = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  // hauteur et azimut apparents, à l'interface historique : radians, azimut depuis le sud vers l'ouest
  function pos(corps, d, lat, lng) {
    const obs = obsDe(lat, lng), t = A.MakeTime(d), eq = A.Equator(corps, t, obs, true, true), h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal');
    return { azimuth: (h.azimuth - 180) * r, altitude: h.altitude * r, distance: eq.dist };
  }
  let magJour = { cle: '', m: null };
  return {
    getPosition: (d, lat, lng) => pos('Sun', d, lat, lng),
    getMoonPosition: (d, lat, lng) => pos('Moon', d, lat, lng),
    getMoonIllumination(d) { const t = A.MakeTime(d); return { fraction: A.Illumination('Moon', t).phase_fraction, phase: A.MoonPhase(t) / 360 }; },
    // les cinq planètes : position apparente (même convention), magnitude (recalculée une fois par jour)
    getPlanets(d, lat, lng) {
      const cle = Math.floor(d.valueOf() / 864e5) + '';
      if (magJour.cle !== cle) magJour = { cle, m: PLANETES_EPH.map(p => A.Illumination(p.id, A.MakeTime(d)).mag) };
      return PLANETES_EPH.map((p, i) => Object.assign({ mag: magJour.m[i], col: p.col, nom: p.nom }, pos(p.id, d, lat, lng)));
    },
    // les axes de la Lune dans le repère du ciel de Nimbus (X est, Y haut, Z sud), pôle nord lunaire et méridien d'origine (axes IAU : libration et orientation exactes)
    getMoonAxes(d, lat, lng) {
      const obs = obsDe(lat, lng), t = A.MakeTime(d), rot = A.Rotation_EQJ_HOR(t, obs);
      const monde = (v) => { const h = A.RotateVector(rot, new A.Vector(v[0], v[1], v[2], t)); return [-h.y, h.z, -h.x]; };      // HOR (nord, ouest, haut) → (est, haut, sud)
      const ax = A.RotationAxis('Moon', t), pole = [ax.north.x, ax.north.y, ax.north.z], W = ax.spin * r;
      const N = nrm(cro([0, 0, 1], pole)), P = cro(pole, N), xb = N.map((c, i) => Math.cos(W) * c + Math.sin(W) * P[i]), yb = cro(pole, xb);
      return [monde(xb), monde(yb), monde(pole)];
    },
    // la géométrie de l'ombre de la Terre sur la Lune (éclipse de Lune) : décalage du centre de la Lune par rapport à l'axe de l'ombre,
    // en rayons lunaires, dans le repère du ciel ; axe de l'ombre ; rayons de l'ombre et de la pénombre à la distance de la Lune (rayons lunaires)
    getShadow(d, lat, lng) {
      const obs = obsDe(lat, lng), t = A.MakeTime(d), rot = A.Rotation_EQJ_HOR(t, obs);
      const monde = (v) => { const h = A.RotateVector(rot, new A.Vector(v[0], v[1], v[2], t)); return [-h.y, h.z, -h.x]; };
      const gm = A.GeoVector('Moon', t, true), gs = A.GeoVector('Sun', t, true);
      const KMAU = 149597870.7, m = [gm.x * KMAU, gm.y * KMAU, gm.z * KMAU], D = Math.hypot(gs.x, gs.y, gs.z) * KMAU, sdir = nrm([gs.x, gs.y, gs.z]);
      const a = [-sdir[0], -sdir[1], -sdir[2]], L = dot(m, a), RT = 6378.137 * 1.02, RS = 696000, RL = 1737.4;
      const perp = [m[0] - a[0] * L, m[1] - a[1] * L, m[2] - a[2] * L];
      return { off: monde(perp.map(x => x / RL)), axe: monde(a), ru: (RT - L * (RS - 6378.137) / D) / RL, rp: (RT + L * (RS + 6378.137) / D) / RL };
    },
    // le Soleil, la Lune : centres et rayons apparents vus de l'observateur, pour l'éclipse de Soleil (écart de position sur le ciel, en radians)
    getSunMoonSeparation(d, lat, lng) {
      const obs = obsDe(lat, lng), t = A.MakeTime(d);
      const es = A.Equator('Sun', t, obs, true, true), em = A.Equator('Moon', t, obs, true, true);
      const a1 = es.ra * 15 * r, d1 = es.dec * r, a2 = em.ra * 15 * r, d2 = em.dec * r;
      const sep = Math.acos(Math.max(-1, Math.min(1, Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(a1 - a2))));
      return { sep, rs: Math.asin(696000 / (es.dist * 149597870.7)), rm: Math.asin(1737.4 / (em.dist * 149597870.7)) };
    },
    // les instants du jour solaire autour de `noon` : lever et coucher, crépuscules civil et nautique (−6°, −12°), « heure dorée » (+6°) ;
    // dates invalides quand l'astre n'atteint pas la hauteur (nuit ou jour polaires)
    getTimes(noon, lat, lng) {
      const obs = obsDe(lat, lng), h12 = 43200000, res = {};
      const m = A.SearchHourAngle('Sun', obs, 0, A.MakeTime(new Date(noon.valueOf() - h12)));
      const tm = m ? m.time : A.MakeTime(noon), avant = A.MakeTime(new Date(tm.date.valueOf() - h12));
      const monte = (alt) => dt(A.SearchAltitude('Sun', obs, +1, avant, 0.5, alt)), descend = (alt) => dt(A.SearchAltitude('Sun', obs, -1, tm, 0.5, alt));
      res.solarNoon = tm.date;
      res.sunrise = dt(A.SearchRiseSet('Sun', obs, +1, avant, 0.5)); res.sunset = dt(A.SearchRiseSet('Sun', obs, -1, tm, 0.5));
      res.dawn = monte(-6); res.dusk = descend(-6); res.nauticalDawn = monte(-12); res.nauticalDusk = descend(-12);
      res.goldenHourEnd = monte(6); res.goldenHour = descend(6);
      return res;
    },
    // temps sidéral local (formule moyenne : elle ne sert qu'à tourner les étoiles)
    getSiderealTime(d, lng) { return r * (280.16 + 360.9856235 * toDays(d)) + r * lng; },
    // levers et couchers de Lune du jour civil du lieu (minuit local → minuit local)
    getMoonTimesWindow(t0Ms, lat, lng) {
      const obs = obsDe(lat, lng), t0 = A.MakeTime(new Date(t0Ms)), fin = t0Ms + 864e5, res = {};
      const lev = A.SearchRiseSet('Moon', obs, +1, t0, 1), cou = A.SearchRiseSet('Moon', obs, -1, t0, 1);
      if (lev && lev.date.valueOf() < fin) res.rise = lev.date;
      if (cou && cou.date.valueOf() < fin) res.set = cou.date;
      if (!res.rise && !res.set) res[pos('Moon', new Date(t0Ms + 12 * 3600000), lat, lng).altitude > 0 ? 'alwaysUp' : 'alwaysDown'] = true;
      return res;
    }
  };
})();

/* ============================================================================
   2. SITES, WMO CLOUD CATALOG, HYDROMETEORS, PRESETS & 24H STORYLINE
   ============================================================================ */
const SITES = {
  aubrac:   { name: 'Aubrac', lat: 44.62, lng: 3.00, tzSummer: 2, tzWinter: 1, label: "Plateau de l'Aubrac · 44,62° N, 3,00° E" },
  bretagne: { name: 'Cap Sizun', lat: 48.04, lng: -4.65, tzSummer: 2, tzWinter: 1, label: 'Cap Sizun, Bretagne · 48,04° N, 4,65° O' },
  alpes:    { name: 'Queyras', lat: 44.74, lng: 6.82, tzSummer: 2, tzWinter: 1, label: 'Haut-Queyras, Alpes · 44,74° N, 6,82° E' },
  laponie:  { name: 'Abisko', lat: 68.35, lng: 18.83, tzSummer: 2, tzWinter: 1, label: 'Abisko, Laponie · 68,35° N, 18,83° E' },
  reunion:  { name: 'Maïdo', lat: -21.07, lng: 55.38, tzSummer: 4, tzWinter: 4, label: 'Piton Maïdo, La Réunion · 21,07° S, 55,38° E' },
  perigord:{name:'Périgord',lat:45,lng:0.8,tzSummer:2,tzWinter:1,label:'Périgord · 45° N, 0,8° E'}
};

function siteUtcOffsetHours(siteKey, y, m, d) {
  const s = SITES[siteKey] || SITES.aubrac;
  if (s.tzSummer === s.tzWinter) return s.tzSummer;
  const lastSunday = month => 31-new Date(Date.UTC(y,month,0)).getUTCDay();
  const inSummer = (m>3 && m<10) || (m===3 && d>=lastSunday(3)) || (m===10 && d<lastSunday(10));
  return inSummer ? s.tzSummer : s.tzWinter;
}

// Numeric IDs passed to shader:
// High (1=Ci, 2=Cc, 3=Cs), Mid (1=Ac, 2=As), Low (1=Ns, 2=Sc, 3=St, 4=Cu, 5=Cb)
const CLOUD_GENERA = [
  {
    id: 'Ci', name: 'Cirrus', tier: 'high', code: 1, alt: '8–11 km',
    short: 'Filaments soyeux de glace',
    desc: 'Nuages détachés en filaments blancs et délicats de cristaux de glace. Sans ombre propre ; ils s’embrasent les premiers à l’aube et restent roses longtemps après le coucher.',
    species: [
      { id: 'fibratus', idx: 0, label: 'fibratus' },
      { id: 'uncinus', idx: 1, label: 'uncinus (virgules)' },
      { id: 'spissatus', idx: 2, label: 'spissatus (dense)' }
    ],
    varieties: [
      { id: 'none', idx: 0, label: 'standard' },
      { id: 'radiatus', idx: 1, label: 'radiatus' },
      { id: 'intortus', idx: 2, label: 'intortus' }
    ],
    features: [],
    defaultCov: 0.48
  },
  {
    id: 'Cc', name: 'Cirrocumulus', tier: 'high', code: 2, alt: '7–9,5 km',
    short: 'Fins granules & rides blanches',
    desc: 'Banc ou nappe mince composée de très petits éléments blancs (grains, rides) presque dépourvus d’ombre propre. Plus fin et plus haut que l’altocumulus.',
    species: [
      { id: 'stratiformis', idx: 0, label: 'stratiformis' },
      { id: 'lenticularis', idx: 1, label: 'lenticularis' }
    ],
    varieties: [
      { id: 'none', idx: 0, label: 'standard' },
      { id: 'undulatus', idx: 1, label: 'undulatus' },
      { id: 'lacunosus', idx: 2, label: 'lacunosus' }
    ],
    features: [
      { id: 'virga', bit: 1, label: 'virga' }
    ],
    defaultCov: 0.52
  },
  {
    id: 'Cs', name: 'Cirrostratus', tier: 'high', code: 3, alt: '7–10 km',
    short: 'Voile laiteux, halo de 22°',
    desc: 'Voile nuageux transparent et blanchâtre, fibreux ou lisse, couvrant largement le ciel et engendrant un halo optique de 22° autour du Soleil ou de la Lune.',
    species: [
      { id: 'fibratus', idx: 0, label: 'fibratus' },
      { id: 'nebulosus', idx: 1, label: 'nebulosus' }
    ],
    varieties: [],
    features: [],
    defaultCov: 0.72
  },
  {
    id: 'Ac', name: 'Altocumulus', tier: 'mid', code: 1, alt: '3–5,5 km',
    short: 'Galets, rouleaux & lenticulaires',
    desc: 'Banc ou nappe de masses arrondies ou de rouleaux gris-blanc présentant une ombre propre nette. Couronne irisée possible en variété translucidus ; formes lisses en lenticularis.',
    species: [
      { id: 'stratiformis', idx: 0, label: 'stratiformis' },
      { id: 'lenticularis', idx: 1, label: 'lenticularis' },
      { id: 'castellanus', idx: 2, label: 'castellanus' },
      { id: 'floccus', idx: 3, label: 'floccus' }
    ],
    varieties: [
      { id: 'translucidus', idx: 0, label: 'translucidus' },
      { id: 'perlucidus', idx: 1, label: 'perlucidus' },
      { id: 'opacus', idx: 2, label: 'opacus' },
      { id: 'undulatus', idx: 3, label: 'undulatus' },
      { id: 'radiatus', idx: 4, label: 'radiatus' }
    ],
    features: [
      { id: 'virga', bit: 1, label: 'virga' },
      { id: 'mamma', bit: 2, label: 'mamma' },
      { id: 'cavum', bit: 4, label: 'cavum (trou)' }
    ],
    defaultCov: 0.58
  },
  {
    id: 'As', name: 'Altostratus', tier: 'mid', code: 2, alt: '2,8–5,5 km',
    short: 'Nappe gris-bleu, verre dépoli',
    desc: 'Nappe grisâtre ou bleuâtre striée ou uniforme. En translucidus, le Soleil ou la Lune transparaît vaguement comme à travers un verre dépoli, sans halo.',
    species: [],
    varieties: [
      { id: 'translucidus', idx: 0, label: 'translucidus' },
      { id: 'opacus', idx: 1, label: 'opacus' },
      { id: 'undulatus', idx: 2, label: 'undulatus' }
    ],
    features: [
      { id: 'virga', bit: 1, label: 'virga' },
      { id: 'praecipitatio', bit: 8, label: 'praecipitatio' },
      { id: 'mamma', bit: 2, label: 'mamma' },
      { id: 'pannus', bit: 16, label: 'pannus' }
    ],
    defaultCov: 0.82
  },
  {
    id: 'Ns', name: 'Nimbostratus', tier: 'low', code: 1, alt: '0,6–4,5 km',
    short: 'Masse sombre de pluie continue',
    desc: 'Couche nuageuse grise, souvent sombre et épaisse, rendue diffuse par des précipitations continues. Masque complètement le Soleil et abaisse fortement la visibilité.',
    species: [],
    varieties: [],
    features: [
      { id: 'praecipitatio', bit: 8, label: 'praecipitatio' },
      { id: 'virga', bit: 1, label: 'virga' },
      { id: 'pannus', bit: 16, label: 'pannus (lambeaux)' }
    ],
    defaultCov: 0.94
  },
  {
    id: 'Sc', name: 'Stratocumulus', tier: 'low', code: 2, alt: '0,8–2,2 km',
    short: 'Bancs bas bosselés & rouleaux',
    desc: 'Couche basse grise ou blanchâtre aux parties sombres bien marquées, composée de dalles ou de rouleaux larges. Les trouées laissent filtrer des rayons crépusculaires.',
    species: [
      { id: 'stratiformis', idx: 0, label: 'stratiformis' },
      { id: 'lenticularis', idx: 1, label: 'lenticularis' },
      { id: 'castellanus', idx: 2, label: 'castellanus' }
    ],
    varieties: [
      { id: 'perlucidus', idx: 0, label: 'perlucidus' },
      { id: 'translucidus', idx: 1, label: 'translucidus' },
      { id: 'opacus', idx: 2, label: 'opacus' },
      { id: 'undulatus', idx: 3, label: 'undulatus' }
    ],
    features: [
      { id: 'mamma', bit: 2, label: 'mamma' },
      { id: 'asperitas', bit: 32, label: 'asperitas' },
      { id: 'virga', bit: 1, label: 'virga' },
      { id: 'praecipitatio', bit: 8, label: 'praecipitatio' }
    ],
    defaultCov: 0.68
  },
  {
    id: 'St', name: 'Stratus', tier: 'low', code: 3, alt: '0,15–0,8 km',
    short: 'Plafond très bas, bouche l’horizon',
    desc: 'Couche basse généralement grise à base uniforme, noyant les crêtes lointaines dans la brume. Peut donner de la bruine ou de la neige en grains.',
    species: [
      { id: 'nebulosus', idx: 0, label: 'nebulosus' },
      { id: 'fractus', idx: 1, label: 'fractus (lambeaux)' }
    ],
    varieties: [
      { id: 'opacus', idx: 0, label: 'opacus' },
      { id: 'translucidus', idx: 1, label: 'translucidus' },
      { id: 'undulatus', idx: 2, label: 'undulatus' }
    ],
    features: [
      { id: 'praecipitatio', bit: 8, label: 'praecipitatio' }
    ],
    defaultCov: 0.85
  },
  {
    id: 'Cu', name: 'Cumulus', tier: 'low', code: 4, alt: '0,9–5,5 km',
    short: 'Base plate, dômes bourgeonnants',
    desc: 'Nuages détachés à contours nets, base horizontale sombre et sommets éclatants en chou-fleur. Se développent et se défont sous l’effet de la convection.',
    species: [
      { id: 'humilis', idx: 0, label: 'humilis (plat)' },
      { id: 'mediocris', idx: 1, label: 'mediocris' },
      { id: 'congestus', idx: 2, label: 'congestus (tour)' },
      { id: 'fractus', idx: 3, label: 'fractus' }
    ],
    varieties: [
      { id: 'none', idx: 0, label: 'standard' },
      { id: 'radiatus', idx: 1, label: 'radiatus (rues)' }
    ],
    features: [
      { id: 'virga', bit: 1, label: 'virga' },
      { id: 'praecipitatio', bit: 8, label: 'praecipitatio' },
      { id: 'pileus', bit: 64, label: 'pileus (bonnet)' }
    ],
    defaultCov: 0.50
  },
  {
    id: 'Cb', name: 'Cumulonimbus', tier: 'low', code: 5, alt: '0,8–11,5 km',
    short: 'Tour convective et enclume · foudre en option',
    desc: 'Nuage dense et puissant à extension verticale considérable, en montagne ou tour énorme, souvent étalé en enclume fibreuse (incus). Active la foudre (l’éclair en haut) pour ses orages.',
    species: [
      { id: 'calvus', idx: 0, label: 'calvus' },
      { id: 'capillatus', idx: 1, label: 'capillatus' }
    ],
    varieties: [],
    features: [
      { id: 'incus', bit: 128, label: 'incus (enclume)' },
      { id: 'mamma', bit: 2, label: 'mamma' },
      { id: 'arcus', bit: 256, label: 'arcus (rouleau)' },
      { id: 'praecipitatio', bit: 8, label: 'praecipitatio' },
      { id: 'virga', bit: 1, label: 'virga' },
      { id: 'pannus', bit: 16, label: 'pannus' }
    ],
    defaultCov: 0.62
  }
];
const GENUS_MAP = Object.fromEntries(CLOUD_GENERA.map(g => [g.id, g]));

const PRECIP_TYPES = [
  { id: 'none', name: 'Aucune', cat: 'Sec', meta: 'Air sec', clouds: [], defaultRegime: 'continuous',
    note: 'Aucune précipitation. L’atmosphère révèle toute la profondeur des couches nuageuses.', auto: null },
  { id: 'rain', name: 'Pluie', cat: 'Liquide', meta: '≥ 0,5 mm · rapide', clouds: ['Ns','As','Sc','Cu','Cb'], defaultRegime: 'continuous',
    note: 'Gouttes liquides (0,5–5 mm), chute rapide (4–9 m/s), rideaux lointains nets, sol assombri et rides concentriques sur le muret. Averses : gouttes plus grosses et variations brusques.',
    auto: { low: 'Ns', lowFeat: 8|16, cov: 0.90, turb: 1.9, regime: 'continuous' } },
  { id: 'drizzle', name: 'Bruine', cat: 'Liquide', meta: '< 0,5 mm · très fine', clouds: ['St'], defaultRegime: 'continuous',
    note: 'Très fines gouttelettes serrées (< 0,5 mm) flottant presque dans l’air. Réduit fortement la visibilité ; humidifie le premier plan sans éclaboussures marquées.',
    auto: { low: 'St', lowSp: 0, lowVar: 0, lowFeat: 8, cov: 0.92, turb: 2.6, regime: 'continuous' } },
  { id: 'snow', name: 'Neige', cat: 'Solide', meta: 'Flocons · chute lente', clouds: ['Ns','As','Sc','St','Cu','Cb'], defaultRegime: 'continuous',
    note: 'Cristaux ramifiés ou flocons légers, chute lente et oscillante (~1 m/s). Voile blanc diffus, assourdit l’ambiance sonore et blanchit progressivement crêtes et muret.',
    auto: { low: 'Ns', lowFeat: 8, cov: 0.88, turb: 1.8, regime: 'continuous', cold: true } },
  { id: 'snow_grains', name: 'Neige en grains', cat: 'Solide', meta: '< 1 mm · opaque, plat', clouds: ['St'], defaultRegime: 'continuous',
    note: 'Équivalent gelé de la bruine : minuscules grains blancs opaques et aplatis (< 1 mm) tombant d’un stratus, sans rebond au sol, très léger poudrage.',
    auto: { low: 'St', lowSp: 0, lowVar: 0, lowFeat: 8, cov: 0.90, turb: 2.2, regime: 'continuous', cold: true } },
  { id: 'snow_pellets', name: 'Neige roulée', cat: 'Solide', meta: '2–5 mm · rebond mat', clouds: ['Sc','Cu','Cb'], defaultRegime: 'shower',
    note: 'Grains blancs opaques, arrondis ou coniques (2–5 mm, graupel), plus rapides que la neige ; rebondissent et roulent légèrement sur la pierre sèche.',
    auto: { low: 'Cu', lowSp: 2, lowFeat: 8, cov: 0.62, turb: 1.5, regime: 'shower', cold: true } },
  { id: 'small_hail', name: 'Grésil (petite grêle)', cat: 'Grêle', meta: '< 5 mm · vitreux', clouds: ['Cb'], defaultRegime: 'shower',
    note: 'Variante de petite grêle (< 5 mm) : neige roulée enrobée d’une fine pellicule de glace translucide. Chute vive, rebond sec, en averses sous cumulonimbus.',
    auto: { low: 'Cb', lowSp: 1, lowFeat: 128|8, cov: 0.68, turb: 1.7, regime: 'shower' } },
  { id: 'hail', name: 'Grêle (grêlons)', cat: 'Grêle', meta: '5–15 mm · fort rebond', clouds: ['Cb'], defaultRegime: 'shower',
    note: 'Grêlons durs de 5 à 15 mm, partiellement translucides et stratifiés. Chute très rapide, rideau dense légèrement verdâtre, rebonds énergiques et amas sur le muret.',
    auto: { low: 'Cb', lowSp: 1, lowFeat: 128|8|256, cov: 0.72, turb: 1.8, regime: 'shower' } },
  { id: 'heavy_hail', name: 'Forte grêle', cat: 'Grêle', meta: '15–35 mm · gros grêlons', clouds: ['Cb'], defaultRegime: 'shower',
    note: 'Gros grêlons irréguliers (15–35 mm) en averse intense sous cumulonimbus puissant. Impacts lourds et sonores, rebonds hauts, forte accumulation visible.',
    auto: { low: 'Cb', lowSp: 1, lowFeat: 128|8|256|16, cov: 0.78, turb: 2.0, regime: 'shower' } },
  { id: 'ice_pellets', name: 'Granules de glace', cat: 'Solide', meta: '< 5 mm · transparents', clouds: ['Ns','As'], defaultRegime: 'continuous',
    note: 'Gouttes de pluie regelées transparentes ou translucides (< 5 mm). Chute rapide et rectiligne, rebond vif et brillant sur le sol dur, distinct du blanc mat de la neige roulée.',
    auto: { low: 'Ns', lowFeat: 8, cov: 0.90, turb: 1.7, regime: 'continuous', cold: true } },
  { id: 'diamond_dust', name: 'Poudrin de glace', cat: 'Air clair', meta: 'Cristaux scintillants', clouds: ['CLEAR','Ci','Cs'], defaultRegime: 'continuous',
    note: 'Minuscules aiguilles et plaquettes de glace tombant par ciel clair et grand froid. Scintillent comme des diamants, créant colonne lumineuse, halo de 22° et parhélies.',
    auto: { clear: true, cov: 0.06, turb: 0.65, regime: 'continuous', cold: true } },
  { id: 'rain_snow_mix', name: 'Pluie et neige mêlées', cat: 'Mixte', meta: 'Gouttes + flocons lourds', clouds: ['Ns','As','Cu','Cb'], defaultRegime: 'continuous',
    note: 'Coexistence de gouttes rapides et de gros flocons humides partiellement fondus près de 0 °C. Sol détrempé et taches de neige fondante.',
    auto: { low: 'Ns', lowFeat: 8|16, cov: 0.90, turb: 2.0, regime: 'continuous', cold: true } },
  { id: 'freezing_rain', name: 'Pluie verglaçante', cat: 'Verglaçant', meta: 'Gouttes surfondues', clouds: ['Ns','As'], defaultRegime: 'continuous',
    note: 'Pluie liquide surfondue qui gèle instantanément au contact. Forme un vernis de glace limpide (verglas) brillant et de fines stalactites sur le fil et le muret.',
    auto: { low: 'Ns', lowFeat: 8, cov: 0.90, turb: 1.85, regime: 'continuous', cold: true } },
  { id: 'freezing_drizzle', name: 'Bruine verglaçante', cat: 'Verglaçant', meta: 'Bruine surfondue', clouds: ['St'], defaultRegime: 'continuous',
    note: 'Fines gouttelettes surfondues (< 0,5 mm) issues d’un stratus bas, réduisant la visibilité et déposant un fin glaçage brillant et givré sur les reliefs proches.',
    auto: { low: 'St', lowSp: 0, lowVar: 0, lowFeat: 8, cov: 0.92, turb: 2.5, regime: 'continuous', cold: true } }
];
const PRECIP_MAP = Object.fromEntries(PRECIP_TYPES.map(p => [p.id, p]));

const PRESETS = [
  {
    id:'nuages', name:'Au fil des nuages',
    desc:'Cap Sizun · Des cumulus défilent sur le ciel bleu. Quelles formes y vois-tu ?',
    date:'2026-07-15', site:'bretagne', hour:13+42/60, yaw:270, pitch:13.6, speed:12, story:false,
    sky:{low:'Cu', lSp:1, lCov:0.50, turb:0.78, wind:1, precip:'none'}
  },
  {
    id:'aurora', name:'Aurores boréales',
    desc:'Abisko · Tempête géomagnétique au-dessus du lac Torneträsk : draperies vertes de l’oxygène (557,7 nm), bordure violette de l’azote (427,8 nm), couronne cramoisie (630 nm) et reflets sur l’eau.',
    date:'2026-01-21', site:'laponie', hour:22.40, yaw:6, pitch:16, speed:12, story:false,
    sky:{ high:'Ci', hSp:0, hVar:0, hCov:0.14, mid:null, mCov:0, low:null, lCov:0, turb:0.56, wind:0.65, precip:'none', aurora:0.92, snowInit:0.90 }
  },
  {
    id: 'story_aubrac',
    name: 'Journée sur l’Aubrac',
    desc: '24 h · Aube rose, cumulus et averse dorée. Le croissant se dévoile à 20 h 32.',
    date: '2026-09-16', site: 'aubrac', hour: 19.42, yaw: 274, pitch: 15, speed: 12, story: true
  },
  {
    id:'sea',name:'Couchant sur la mer',
    desc:'Cap Sizun · Derniers rayons sous les filaments de glace.',
    date:'2026-09-16',site:'bretagne',hour:20.17,yaw:270,pitch:12.5,speed:12,story:false,
    sky:{high:'Ci',hSp:0,hVar:0,hCov:0.37,turb:1.08,wind:0.66,precip:'none'}
  },
  {
    id: 'full_moon_eq',
    name: 'Pleine Lune d’équinoxe',
    desc: 'Aubrac · Lune presque pleine à l’est entre les altocumulus.',
    date: '2026-09-27', site: 'aubrac', hour: 20.12, yaw: 92, pitch: 10, speed: 12, story: false,
    sky: { high: 'Ci', hSp: 0, hVar: 0, hCov: 0.25, mid: 'Ac', mSp: 0, mVar: 0, mFeat: 0, mCov: 0.44, low: null, lCov: 0, turb: 1.05, wind: 0.85, precip: 'none' }
  },
  {
    id: 'clear_dawn',
    name: 'Aube claire',
    desc: 'Aubrac · Les premiers rayons atteignent les cirrus avant le sol.',
    date: '2026-09-16', site: 'aubrac', hour: 7.05, yaw: 88, pitch: 11, speed: 12, story: false,
    sky: { high: 'Ci', hSp: 1, hVar: 0, hCov: 0.38, mid: null, mCov: 0, low: null, lCov: 0, turb: 0.72, wind: 0.9, precip: 'none' }
  },
  {
    id: 'lenticular_dusk',
    name: 'Crépuscule lenticulaire',
    desc: 'Queyras · Lentilles superposées dans une onde de relief.',
    date: '2026-09-16', site: 'alpes', hour: 19.68, yaw: 268, pitch: 12, speed: 12, story: false,
    sky: { high: 'Ci', hSp: 0, hVar: 1, hCov: 0.26, mid: 'Ac', mSp: 1, mVar: 0, mFeat: 0, mCov: 0.62, low: null, lCov: 0, turb: 0.85, wind: 1.15, precip: 'none' }
  },
  {
    id: 'cb_anvil',
    name: 'Enclume et mammatus',
    desc: 'Aubrac · Une averse lointaine sous un cumulonimbus capillatus.',
    date: '2026-09-16', site: 'aubrac', hour: 19.18, yaw: 292, pitch: 13, speed: 12, story: false,
    sky: { high: 'Ci', hSp: 2, hVar: 0, hCov: 0.22, mid: null, mCov: 0, low: 'Cb', lSp: 1, lVar: 0, lFeat: 128|2|8|256, lCov: 0.68, turb: 1.35, wind: 1.1, precip: 'rain', regime: 'shower', pDist: 'far', pInt: 0.75, heroAz: 298 }
  },
  {
    id: 'autumn_rain',
    name: 'Pluie d’automne',
    desc: 'Cap Sizun · Nimbostratus et pluie continue, au ras des nuages bas.',
    date: '2026-09-16', site: 'bretagne', hour: 16.6, yaw: 240, pitch: 9, speed: 12, story: false,
    sky: { high: null, hCov: 0, mid: 'As', mSp: 0, mVar: 1, mFeat: 0, mCov: 0.85, low: 'Ns', lSp: 0, lVar: 0, lFeat: 8|16, lCov: 0.94, turb: 2.1, wind: 1.35, precip: 'rain', regime: 'continuous', pDist: 'here', pInt: 0.72 }
  },
  {
    id: 'winter_snow',
    name: 'Averse de neige',
    desc: 'Aubrac · Des flocons tourbillonnent sous les tours d’un cumulus congestus.',
    date: '2026-01-20', site: 'aubrac', hour: 17.28, yaw: 242, pitch: 10, speed: 12, story: false,
    sky: { high: 'Cs', hSp: 0, hVar: 0, hCov: 0.25, mid: 'Ac', mSp: 0, mVar: 1, mFeat: 0, mCov: 0.35, low: 'Cu', lSp: 2, lVar: 0, lFeat: 8, lCov: 0.72, turb: 1.45, wind: 0.95, precip: 'snow', regime: 'shower', pDist: 'here', pInt: 0.70, snowInit: 0.72 }
  },
  {
    id: 'diamond_dust',
    name: 'Poudrin de glace',
    desc: 'Queyras · Cristaux en suspension, halo de 22° et parhélies.',
    date: '2026-01-20', site: 'alpes', hour: 9.25, yaw: 132, pitch: 11, speed: 12, story: false,
    sky: { high: 'Ci', hSp: 0, hVar: 0, hCov: 0.08, mid: null, mCov: 0, low: null, lCov: 0, turb: 0.58, wind: 0.35, precip: 'diamond_dust', regime: 'continuous', pDist: 'here', pInt: 0.75, snowInit: 0.85 }
  }
];

PRESETS.push(
 {id:'dream',name:'Le bestiaire du vent',desc:'Six formes à deviner en faisant le tour de l’horizon. Fais naître un autre ciel à volonté.',date:'2026-07-15',site:'bretagne',hour:14.5,yaw:270,pitch:18,speed:12,sky:{low:'Cu',lSp:1,lCov:.48,turb:.72,wind:.62}},
 {id:'meteors',name:'La nuit des Perséides',desc:'Queyras · Les étoiles filantes traversent le ciel du mois d’août.',date:'2026-08-13',site:'alpes',hour:1.2,yaw:0,pitch:27,speed:12,sky:{turb:.51}},
 {id:'nebula',name:'La rivière des étoiles',desc:'Maïdo · Un fleuve imaginaire de poussière rose et bleue traverse la nuit.',date:'2026-08-13',site:'reunion',hour:1.4,yaw:0,pitch:22,speed:12,sky:{turb:.54}},
 {id:'bow',name:'Après la pluie',desc:'Aubrac · Un double arc apparaît à l’opposé du Soleil.',date:'2026-09-16',site:'aubrac',hour:18.43,yaw:79,pitch:16,speed:12,sky:{low:'Cu',lCov:.24,lSp:0,precip:'rain',regime:'shower',pDist:'far',pInt:.82,turb:.86}},
 {id:'rose',name:'La dernière voile',desc:'Cap Sizun · Les têtes des cumulus accrochent la lumière du soir.',date:'2026-07-15',site:'bretagne',hour:21.45,yaw:299,pitch:13,speed:12,sky:{low:'Cu',lSp:1,lCov:.53,turb:1.25,wind:.85}}
);
PRESETS.push({id:'sylve',name:'Les lucioles du Périgord',desc:'Périgord · Une lisière imaginaire à la tombée du jour.',site:'perigord',date:'2026-06-18',hour:22.29,yaw:306,pitch:9,speed:12,sky:{high:'Ci',hCov:.29,turb:1.04,wind:.56}});
/* [Lot 6] La prochaine éclipse : Astronomy Engine cherche, à partir de la date de l'appareil, la prochaine éclipse de Soleil et la prochaine
   éclipse de Lune visibles de l'Aubrac (centre de la France). Soleil : couverte à 20 % au moins, Soleil à plus de 5° au maximum.
   Lune : totale, ou partielle couverte à 20 % au moins, Lune à plus de 2° au maximum (les éclipses pénombrales et les très petites
   éclipses partielles sont écartées : on ne les voit pas). Les scènes montrent l'éclipse à sa date et à son heure, de 15 à 55 minutes avant son maximum. */
function chercherEclipses(depuis) {
  const A = Astronomy, st = SITES.aubrac, obs = new A.Observer(st.lat, st.lng, 0), res = {};
  const local = (d) => { const off = siteUtcOffsetHours('aubrac', d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()), l = new Date(d.getTime() + off * 3600000);
    return { date: l.toISOString().slice(0, 10), heure: l.getUTCHours() + l.getUTCMinutes() / 60 + l.getUTCSeconds() / 3600 }; };
  const horiz = (corps, t) => { const eq = A.Equator(corps, t, obs, true, true), h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal'); return { alt: h.altitude, az: h.azimuth }; };
  try {
    let t = A.MakeTime(depuis);
    for (let i = 0; i < 24; i++) {
      const e = A.NextLocalSolarEclipse(t, obs);
      if (e.peak.altitude > 5 && e.obscuration >= 0.2) {
        const debut = e.partial_begin.time.AddDays(-15 / 1440), pk = local(e.peak.time.date), d0 = local(debut.date), h = horiz('Sun', e.peak.time);
        res.soleil = { kind: e.kind, obsc: e.obscuration, pic: pk, date: d0.date, hour: d0.heure, az: h.az, alt: h.alt, fin: local(e.partial_end.time.date), debut: local(e.partial_begin.time.date) };
        break;
      }
      t = e.peak.time.AddDays(10);
    }
    let le = A.SearchLunarEclipse(depuis);
    for (let i = 0; i < 24; i++) {
      const h = horiz('Moon', le.peak);
      if ((le.kind === 'total' || (le.kind === 'partial' && le.obscuration >= 0.2)) && h.alt > 2) {
        // le départ : 25 minutes avant la fin de la totalité (la sortie de l'ombre est le plus beau moment), sinon 55 minutes avant le maximum ;
        // jamais avant que la Lune soit levée (plus de 3°)
        let m = le.sd_total > 0 ? le.sd_total - 25 : -55; while (m < 120 && horiz('Moon', le.peak.AddDays(m / 1440)).alt < 3) m += 5;
        const d0 = local(le.peak.AddDays(m / 1440).date), pk = local(le.peak.date);
        const dm = (x) => local(le.peak.AddDays(x / 1440).date);
        res.lune = { kind: le.kind, obsc: le.obscuration, pic: pk, date: d0.date, hour: d0.heure, az: h.az, alt: h.alt,
          totDebut: le.sd_total > 0 ? dm(-le.sd_total) : null, totFin: le.sd_total > 0 ? dm(le.sd_total) : null, partDebut: dm(-le.sd_partial), partFin: dm(le.sd_partial) };
        break;
      }
      le = A.NextLunarEclipse(le.peak);
    }
  } catch (e) { /* recherche impossible : pas de scène d'éclipse */ }
  return res;
}
const MOIS_ECL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const hm = (h) => { let H = Math.floor(h + 1e-9), M = Math.round((h - H) * 60); if (M === 60) { H++; M = 0; } return H + ' h ' + String(M).padStart(2, '0'); };
const jourLong = (iso) => { const [y, m, d] = iso.split('-').map(Number); return (d === 1 ? '1er' : d) + ' ' + MOIS_ECL[m - 1] + ' ' + y; };
const ECLIPSES = chercherEclipses(new Date());
if (ECLIPSES.soleil) {
  const e = ECLIPSES.soleil, pct = Math.round(e.obsc * 100);
  PRESETS.push({ id: 'eclipse_soleil', name: 'La prochaine éclipse de Soleil', track: 'sun', fov: 22, lift: 3,
    desc: 'Aubrac · ' + (e.kind === 'total' ? 'Éclipse totale' : e.kind === 'annular' ? 'Éclipse annulaire' : 'Éclipse partielle') + ', ' + pct + ' % du disque caché, le ' + jourLong(e.pic.date) + ' à ' + hm(e.pic.heure) +
      ' (début ' + hm(e.debut.heure) + ', fin ' + hm(e.fin.heure) + ').',
    date: e.date, site: 'aubrac', hour: e.hour, yaw: e.az, pitch: Math.max(4, e.alt - 3), speed: 60, story: false, sky: { high: 'Ci', hSp: 0, hVar: 0, hCov: 0.3, mid: 'Ac', mSp: 0, mVar: 1, mFeat: 0, mCov: 0.2, low: null, lCov: 0, turb: 0.7, wind: 0.6, precip: 'none' } });
}
if (ECLIPSES.lune) {
  const e = ECLIPSES.lune, tot = e.kind === 'total';
  PRESETS.push({ id: 'eclipse_lune', name: 'La prochaine éclipse de Lune', track: 'moon', fov: 18, lift: 2.5,
    desc: 'Aubrac · ' + (tot ? 'Éclipse totale' : 'Éclipse partielle') + ', le ' + jourLong(e.pic.date) + ' à ' + hm(e.pic.heure) + ' : l’ombre de la Terre entre à ' + hm(e.partDebut.heure) +
      (tot ? ', totalité de ' + hm(e.totDebut.heure) + ' à ' + hm(e.totFin.heure) : '') + '. La Lune est à ' + Math.round(e.alt) + '° au maximum.',
    date: e.date, site: 'aubrac', hour: e.hour, yaw: e.az, pitch: Math.max(2, e.alt - 3), speed: 60, story: false, sky: { turb: 0.62, wind: 0.5 } });
}
let dream=false,seed=12,shape=0,trip=false,journey=0,leg=0,cinema=false,annex=null;
function openingScene() {
  const choices=[location.hash.slice(1),document.documentElement.dataset.start];
  return choices.find(id=>PRESETS.some(pr=>pr.id===id)) || 'nuages';
}

// Orchestrated 24h day (16 Sept 2026, Aubrac)
const STORY_KEYFRAMES = [
  { h: 0.0,  high:'Ci', hSp:0, hVar:0, hCov:0.18, mid:null, mSp:0, mVar:0, mFeat:0, mCov:0.0,  low:null, lSp:0, lVar:0, lFeat:0, lCov:0.0,  turb:0.75, wind:0.65, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:302, gap:0.0, label:'Nuit claire & cirrus épars' },
  { h: 5.0,  high:'Ci', hSp:1, hVar:0, hCov:0.32, mid:'Ac', mSp:0, mVar:1, mFeat:0, mCov:0.18, low:null, lSp:0, lVar:0, lFeat:0, lCov:0.0,  turb:0.85, wind:0.70, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:302, gap:0.0, label:'Fin de nuit · heure bleue' },
  { h: 6.8,  high:'Ci', hSp:1, hVar:0, hCov:0.46, mid:'Ac', mSp:0, mVar:1, mFeat:0, mCov:0.36, low:'St', lSp:1, lVar:1, lFeat:0, lCov:0.26, turb:1.25, wind:0.55, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:302, gap:0.0, label:'Aube rose & brumes de vallée' },
  { h: 8.6,  high:'Ci', hSp:0, hVar:0, hCov:0.24, mid:'Ac', mSp:0, mVar:1, mFeat:0, mCov:0.12, low:'Cu', lSp:3, lVar:0, lFeat:0, lCov:0.18, turb:0.95, wind:0.75, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:302, gap:0.0, label:'Matinée limpide' },
  { h: 11.5, high:'Ci', hSp:0, hVar:1, hCov:0.22, mid:null, mSp:0, mVar:0, mFeat:0, mCov:0.0,  low:'Cu', lSp:0, lVar:0, lFeat:0, lCov:0.38, turb:0.92, wind:0.90, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:302, gap:0.0, label:'Cumulus de beau temps · lever de Lune' },
  { h: 14.5, high:'Ci', hSp:0, hVar:1, hCov:0.28, mid:null, mSp:0, mVar:0, mFeat:0, mCov:0.0,  low:'Cu', lSp:1, lVar:0, lFeat:0, lCov:0.50, turb:1.05, wind:1.05, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:298, gap:0.0, label:'Convection d’après-midi (Cu med.)' },
  { h: 17.0, high:'Ci', hSp:2, hVar:0, hCov:0.30, mid:'Ac', mSp:2, mVar:1, mFeat:1, mCov:0.22, low:'Cu', lSp:2, lVar:0, lFeat:64, lCov:0.56, turb:1.18, wind:1.15, precip:'none', regime:'shower', pDist:'far', pInt:0.0, hero:0.35, heroAz:294, gap:0.0, label:'Tours convectives (Cu con. pileus)' },
  { h: 18.7, high:'Ci', hSp:2, hVar:0, hCov:0.26, mid:'Ac', mSp:0, mVar:1, mFeat:1, mCov:0.24, low:'Cb', lSp:1, lVar:0, lFeat:128|8|2, lCov:0.60, turb:1.30, wind:1.10, precip:'rain', regime:'shower', pDist:'far', pInt:0.62, hero:0.95, heroAz:290, gap:0.0, label:'Cb lointain & rideau d’averse' },
  { h: 19.55,high:'Ci', hSp:1, hVar:0, hCov:0.34, mid:'Ac', mSp:0, mVar:0, mFeat:2, mCov:0.34, low:'Cb', lSp:1, lVar:0, lFeat:128|8|2, lCov:0.54, turb:1.28, wind:0.95, precip:'rain', regime:'shower', pDist:'far', pInt:0.74, hero:0.92, heroAz:284, gap:0.0, label:'L’averse dorée · derniers rayons' },
  { h: 20.15,high:'Ci', hSp:0, hVar:0, hCov:0.28, mid:'Ac', mSp:0, mVar:1, mFeat:0, mCov:0.30, low:'Sc', lSp:0, lVar:0, lFeat:0, lCov:0.66, turb:1.05, wind:0.80, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:280, gap:0.35, label:'Crépuscule · stratocumulus en bancs' },
  { h: 20.55,high:'Ci', hSp:0, hVar:0, hCov:0.20, mid:'Ac', mSp:0, mVar:1, mFeat:0, mCov:0.18, low:'Sc', lSp:0, lVar:0, lFeat:0, lCov:0.62, turb:0.92, wind:0.72, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:280, gap:1.0, label:'Le croissant dans la trouée' },
  { h: 21.6, high:'Ci', hSp:0, hVar:0, hCov:0.18, mid:null, mSp:0, mVar:0, mFeat:0, mCov:0.0,  low:'Sc', lSp:0, lVar:0, lFeat:0, lCov:0.30, turb:0.82, wind:0.65, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:280, gap:0.65, label:'Coucher du croissant de Lune' },
  { h: 24.0, high:'Ci', hSp:0, hVar:0, hCov:0.18, mid:null, mSp:0, mVar:0, mFeat:0, mCov:0.0,  low:null, lSp:0, lVar:0, lFeat:0, lCov:0.0,  turb:0.75, wind:0.65, precip:'none', regime:'continuous', pDist:'far', pInt:0.0, hero:0.0, heroAz:302, gap:0.0, label:'Nuit claire & Voie lactée' }
];

const STORY_EVENTS = [
  { id:'golden_shower',hour:19.45,title:'L’averse dorée',text:'Les derniers rayons traversent la pluie à l’ouest.',aim:'hero' },
  { id:'crescent_gap',hour:20+32/60,title:'Le croissant dans la trouée',text:'Les stratocumulus laissent passer la lumière cendrée.',aim:'moon' }
];

/* ============================================================================
   3. PROCEDURAL OFFLINE TEXTURES (Noise, Special Cloud, Transmittance LUT)
   ============================================================================ */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function hash2i(x, y, p, seed) {
  x = ((x % p) + p) % p;
  y = ((y % p) + p) % p;
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13),1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function hash2xy(x, y, px, py, seed) {
  x = ((x % px) + px) % px;
  y = ((y % py) + py) % py;
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = Math.imul(n ^ (n >>> 13),1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function tileValueNoise(u, v, period, seed) {
  const x = u * period, y = v * period;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2i(x0, y0, period, seed);
  const b = hash2i(x0 + 1, y0, period, seed);
  const c = hash2i(x0, y0 + 1, period, seed);
  const d = hash2i(x0 + 1, y0 + 1, period, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function tileFbm(u, v, baseP, oct, seed) {
  let sum = 0, amp = 0.5, norm = 0, p = baseP;
  for (let i = 0; i < oct; i++) {
    sum += amp * tileValueNoise(u, v, p, seed + i * 31);
    norm += amp; amp *= 0.5; p *= 2;
  }
  return sum / norm;
}

function tileWorley(u, v, period, seed) {
  const x = u * period, y = v * period;
  const ix = Math.floor(x), iy = Math.floor(y);
  let minD = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx, cy = iy + dy;
      const px = cx + hash2i(cx, cy, period, seed);
      const py = cy + hash2i(cx, cy, period, seed + 17);
      const ddx = px - x, ddy = py - y;
      const d = ddx * ddx + ddy * ddy;
      if (d < minD) minD = d;
    }
  }
  return Math.min(1, Math.sqrt(minD));
}

function buildNoiseTexture(size) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const fbm = tileFbm(u, v, 6, 4, 11);
      const w1 = 1 - tileWorley(u, v, 6, 23);
      const w2 = 1 - tileWorley(u, v, 12, 47);
      const w3 = 1 - tileWorley(u, v, 24, 71);
      const wFbm = Math.min(1, Math.max(0, w1 * 0.625 + w2 * 0.25 + w3 * 0.125));
      const detail = Math.min(1, Math.max(0, w2 * 0.55 + w3 * 0.45));
      const macro = tileFbm(u, v, 3, 3, 97);
      const i = (y * size + x) * 4;
      data[i]     = (fbm * 255) | 0;
      data[i + 1] = (wFbm * 255) | 0;
      data[i + 2] = (detail * 255) | 0;
      data[i + 3] = (macro * 255) | 0;
    }
  }
  return data;
}

function buildSpecialTexture(size) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // R: anisotropic fibrous streaks (cirrus, anvil, rain/virga)
      const warp = (tileFbm(u, v, 4, 3, 131) - 0.5) * 0.14;
      const s1 = tileValueNoise(u, v + warp, 4, 151);
      const s2 = tileValueNoise(u * 1.0, (v + warp) * 1.0, 16, 163);
      // Stretch along u by sampling denser period in v
      const fx = u * 4, fy = (v + warp) * 28;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      const sx = fx - ix, sy = fy - iy;
      const ux = sx * sx * (3 - 2 * sx), uy = sy * sy * (3 - 2 * sy);
      const a = hash2xy(ix, iy, 4, 28, 181), b = hash2xy(ix + 1, iy, 4, 28, 181);
      const c = hash2xy(ix, iy + 1, 4, 28, 181), d = hash2xy(ix + 1, iy + 1, 4, 28, 181);
      const fiber = a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
      const streak = Math.min(1, Math.max(0, fiber * 0.58 + s2 * 0.22 + s1 * 0.20));

      // G: hooked cirrus uncinus comma field
      const wu = (u * 5) % 1;
      const hookShift = Math.pow(wu, 2.6) * 0.22;
      const fhx = u * 5, fhy = (v + hookShift + warp * 0.5) * 20;
      const hix = Math.floor(fhx), hiy = Math.floor(fhy);
      const hsx = fhx - hix, hsy = fhy - hiy;
      const hux = hsx * hsx * (3 - 2 * hsx), huy = hsy * hsy * (3 - 2 * hsy);
      const ha = hash2xy(hix, hiy, 5, 20, 211), hb = hash2xy(hix + 1, hiy, 5, 20, 211);
      const hc = hash2xy(hix, hiy + 1, 5, 20, 211), hd = hash2xy(hix + 1, hiy + 1, 5, 20, 211);
      const hFib = ha + (hb - ha) * hux + (hc - ha) * huy + (ha - hb - hc + hd) * hux * huy;
      const tuft = Math.exp(-Math.pow((wu - 0.86) * 8.0, 2.0)) * 0.45;
      const uncinus = Math.min(1, Math.max(0, hFib * (0.55 + 0.55 * wu) + tuft * hFib));

      // B: smooth wave / asperitas modulation
      const wp = tileFbm(u, v, 4, 3, 251);
      const wave = 0.5 + 0.5 * Math.sin((u * 6 + wp * 2.1) * Math.PI * 2);
      const wave2 = 0.5 + 0.5 * Math.sin((u * 10 - v * 4 + wp * 3.0) * Math.PI * 2);
      const wMix = wave * 0.65 + wave2 * 0.35;

      // A: mammatus rounded pouches (inverted spherical Voronoi)
      const mw1 = tileWorley(u, v, 9, 277);
      const mw2 = tileWorley(u, v, 18, 307);
      const pouch = Math.max(0, 1 - mw1 * mw1 * 1.35) * 0.72 + Math.max(0, 1 - mw2 * mw2 * 1.5) * 0.28;

      const i = (y * size + x) * 4;
      data[i]     = (streak * 255) | 0;
      data[i + 1] = (uncinus * 255) | 0;
      data[i + 2] = (wMix * 255) | 0;
      data[i + 3] = (Math.min(1, pouch) * 255) | 0;
    }
  }
  return data;
}

// Precomputed atmospheric transmittance LUT (Bruneton 2008/2017 & Hillaire 2020)
// Stores sqrt(T) in RGB (8-bit) for crisp sunset precision, and Earth-shadow factor in A.
function buildTransmittanceLUT(w, h) {
  const RE = 6360000, RA = 6420000;
  const HR = 8000, HM = 1200;
  // Physical coefficients (m^-1) from Hillaire 2020 / Bruneton 2017
  const bR = [5.802e-6, 13.558e-6, 33.100e-6];
  const bM = 4.40e-6; // extinction = scatter + absorb
  const bO = [0.650e-6, 1.881e-6, 0.085e-6];
  const data = new Uint8Array(w * h * 4);
  const STEPS = 32;
  for (let y = 0; y < h; y++) {
    const v = (y + 0.5) / h;
    const alt = v * v * (RA - RE);
    const r = RE + alt;
    const muHoriz = -Math.sqrt(Math.max(0, 1 - (RE * RE) / (r * r)));
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const mu = u * 1.28 - 0.28; // [-0.28, 1.0]
      let tr = 0, tg = 0, tb = 0, vis = 0;
      if (mu > muHoriz - 0.012) {
        const disc = r * r * (mu * mu - 1) + RA * RA;
        const dMax = Math.max(0, -r * mu + Math.sqrt(Math.max(0, disc)));
        const dt = dMax / STEPS;
        let odR = 0, odM = 0, odO = 0;
        for (let s = 0; s < STEPS; s++) {
          const t = (s + 0.5) * dt;
          const rs = Math.sqrt(r * r + t * t + 2 * r * t * mu);
          const hs = Math.max(0, rs - RE);
          odR += Math.exp(-hs / HR) * dt;
          odM += Math.exp(-hs / HM) * dt;
          odO += Math.max(0, 1 - Math.abs(hs - 25000) / 15000) * dt;
        }
        tr = Math.exp(-(bR[0] * odR + bM * odM + bO[0] * odO));
        tg = Math.exp(-(bR[1] * odR + bM * odM + bO[1] * odO));
        tb = Math.exp(-(bR[2] * odR + bM * odM + bO[2] * odO));
        const e = Math.min(1, Math.max(0, (mu - (muHoriz - 0.010)) / 0.018));
        vis = e * e * (3 - 2 * e);
        tr *= vis; tg *= vis; tb *= vis;
      }
      const i = (y * w + x) * 4;
      data[i]     = Math.min(255, (Math.sqrt(tr) * 255) | 0);
      data[i + 1] = Math.min(255, (Math.sqrt(tg) * 255) | 0);
      data[i + 2] = Math.min(255, (Math.sqrt(tb) * 255) | 0);
      data[i + 3] = Math.min(255, (vis * 255) | 0);
    }
  }
  return data;
}

// Scalar port of noise2D.glsl by Ian McEwan, Ashima Arts (MIT).
function perm289(n) {
  n -= Math.floor(n/289)*289;
  return ((34*n+10)*n)%289;
}
function simplexCorner(x,y,i,j) {
  let m = 0.5-x*x-y*y;
  if (m <= 0) return 0;
  const g = (perm289(perm289(j)+i)%41)*(2/41)-1;
  const h = Math.abs(g)-0.5, a = g-Math.floor(g+0.5);
  m *= m;
  return m*m*(1.792842914-0.853734721*(a*a+h*h))*(a*x+h*y);
}
function simplex(x,y) {
  const skew = (x+y)*0.366025403784439;
  const i = Math.floor(x+skew), j = Math.floor(y+skew);
  const u = (i+j)*0.211324865405187;
  x += u-i; y += u-j;
  const a = x>y ? 1:0, b = 1-a;
  return 130*(simplexCorner(x,y,i,j)+simplexCorner(x-a+0.2113248654,y-b+0.2113248654,i+a,j+b)
    +simplexCorner(x-0.5773502692,y-0.5773502692,i+1,j+1));
}
function ease(a,b,x) { const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); }

// Periodic 3D macro, cellular and erosion densities. Padding replaces a 3D sampler on ES 2.
function buildVolume() {
  const rand = makeRng(50127), out = new Uint8Array(528*528*4);
  function lattice(n) {
    const a = new Float32Array(n*n*n*4);
    for(let k=0;k<a.length;k++) a[k]=rand();
    const mask=n-1;
    const id=(x,y,z)=>(((z&mask)*n+(y&mask))*n+(x&mask))*4;
    function value(x,y,z) {
      x*=n; y*=n; z*=n;
      const i=x|0, j=y|0, k=z|0;
      const dx=ease(0,1,x-i), dy=ease(0,1,y-j), dz=ease(0,1,z-k);
      return lerp(lerp(lerp(a[id(i,j,k)],a[id(i+1,j,k)],dx),lerp(a[id(i,j+1,k)],a[id(i+1,j+1,k)],dx),dy),
                  lerp(lerp(a[id(i,j,k+1)],a[id(i+1,j,k+1)],dx),lerp(a[id(i,j+1,k+1)],a[id(i+1,j+1,k+1)],dx),dy),dz);
    }
    function cell(x,y,z) {
      x*=n; y*=n; z*=n;
      const i=x|0,j=y|0,k=z|0;
      let nearest=1.1;
      for(let h=k-1;h<=k+1;h++) for(let v=j-1;v<=j+1;v++) for(let u=i-1;u<=i+1;u++) {
        const p=id(u,v,h);
        const dx=x-u-a[p+1], dy=y-v-a[p+2], dz=z-h-a[p+3];
        nearest=Math.min(nearest,dx*dx+dy*dy+dz*dz);
      }
      return clamp(1.045-Math.sqrt(nearest),0,1);
    }
    return {value,cell};
  }
  const l4=lattice(4),l8=lattice(8),l16=lattice(16),l32=lattice(32);
  for(let z=0;z<64;z++) for(let y=-1;y<=64;y++) for(let x=-1;x<=64;x++) {
    const k = ((Math.floor(z/8)*66+y+1)*528+(z%8)*66+x+1)*4;
    const a=(x&63)/64,b=(y&63)/64,c=z/64;
    const c1=l8.cell(a,b,c), c2=l16.cell(a,b,c), c3=l32.cell(a,b,c);
    out[k]=255*(0.52*l4.value(a,b,c)+0.28*l8.value(a,b,c)+0.14*l16.value(a,b,c)+0.06*l32.value(a,b,c));
    out[k+1]=255*(0.65*c1+0.24*c2+0.11*c3);
    out[k+2]=255*(0.63*c2+0.37*c3);
    out[k+3]=255*c3;
  }
  return out;
}

// R: distance, G: local slope, B: snow retention, A: coverage. Rows start at the lake.
function buildRange(w) {
  const h=256, rand=makeRng(7093), map=new Uint8Array(w*h*4);
  const idx=x => (x+w)%w;
  const az=x => (x/w-0.5)*360;
  const perDegree = w/360;
  const anchors = [[-180,5.2],[-153,7.3],[-135,3.8],[-121,5.3],[-103,2.7],[-80,8.1],[-60,4.6],[-49,8.6],[-42,6.2],[-38,8.1],[-36,7.6],[-32.4,9.2],[-30,7.1],[-27.2,6.8],[-24.1,4.2],[-20.5,5.4],[-18.2,4.0],[-13,3.2],[-10.4,3.8],[-6.5,1.8],[-2,1.3],[2.7,2.1],[6.8,1.7],[11.8,3.0],[14.6,2.9],[17.1,4.5],[20,5.2],[23.8,7.6],[25.3,6.6],[27.4,7.1],[30,8.5],[32.6,6.1],[37.6,5.4],[42.8,8.4],[46,8.1],[51,6.5],[64,3.6],[82,5.6],[87,7.3],[94,3.2],[102,6.2],[118,3.9],[132,4.3],[142,6.3],[156,7],[172,3.2],[180,5.2]];
  const heights = new Float32Array(w), flow=new Float32Array(w);
  let j=0;
  for(let x=0;x<w;x++) {
    const a=az(x);
    while(a>anchors[j+1][0]) j++;
    const [l,v]=anchors[j], [r,b]=anchors[j+1];
    heights[x]=lerp(v,b,(a-l)/(r-l));
    flow[x]=simplex(a*0.05,5)*0.72+simplex(a*0.22,61)*0.28;
  }
  const put=(x,y,r,g,b) => {
    const i=(y*w+x)*4;
    map[i]=r; map[i+1]=g; map[i+2]=b; map[i+3]=255;
  };
  // Project successively nearer slices. Varying the fall line produces spurs and couloirs.
  for(let layer=0;layer<2;layer++) {
    const front=layer===1, steps=front?116:72;
    let last=new Float32Array(w), row=new Float32Array(w);
    for(let z=0;z<=steps;z++) {
      const t=z/steps;
      for(let x=0;x<w;x++) {
        const a=az(x), k=a+flow[x]*t*4.2;
        const u=x+perDegree*flow[x]*t*3.9;
        const i=Math.floor(u);
        let base = front ? lerp(heights[idx(i)],heights[idx(i+1)],u-i) : 3.1 + 1.35*simplex(k*0.11,41.2)+1.1*simplex(k*0.21,55.3);
        const aa = k+0.24*simplex(k*0.88,t*6.3);
        const f=layer*51.71+t*1.7;
        const ridge = 0.83-1.4*Math.abs(simplex(aa*0.32,f)) + 0.38*simplex(aa*0.87,f*2.98)
                     +0.18*simplex(aa*2.53,f*7.1)+0.102*simplex(aa*5.94,f*19.3);
        const top = 19.5*(base*(1.0-t*0.47)-t*(front ? 6.8 : 4.6));
        row[x]=(top+(front?14.2:8.4)*ridge*(0.78+t*0.8)+rand()*1.8)*ease(180,174,Math.abs(a)) + (1-ease(180,174,Math.abs(a)))*(92-152*t);
      }
      if (z>0) for(let x=0;x<w;x++) {
        const a=Math.floor(last[x]), b=Math.max(0,Math.floor(row[x]));
        if(b>=a) continue;
        const side=(row[idx(x+1)]-row[idx(x-1)])*perDegree/38;
        const down=last[x]-row[x];
        const shade=clamp(0.45+(side*0.38-0.08*down)/Math.sqrt(1+0.35*side*side+0.05*down*down)+rand()*0.19,0,1);
        const shelf = 0.45*down+0.7*Math.abs(side);
        const line=front ? 47+simplex(az(x)*0.52,z*0.035)*21 : 21;
        const snow=ease(line-24,line+51,a)*clamp(1.36-0.21*shelf+0.47*shade,0.04,1);
        const depth=(front ? 119:210)-t*65;
        for(let y=b;y<a && y<h;y++) put(x,y,depth,shade*255,snow*(183+72*rand()));
      }
      const tmp=last; last=row; row=tmp;
    }
  }
  // Close, irregular timberline; the valley is open in the north.
  for(let layer=0;layer<3;layer++) for(let x=0;x<w;x++) {
    const a=az(x), d=Math.abs(a-2);
    const breadth=ease(2+layer*11,42+layer*5,d);
    const rolling=0.68+0.24*simplex(a*0.07,27+layer)+0.10*simplex(a*0.31,71+layer);
    const y0= Math.max(1, Math.round((15-layer*9)+breadth*(98-layer*13)*rolling+simplex(a*1.02,layer)*2.1));
    if(layer && y0<3) continue;
    const depth=layer===0 ? 52 : (layer===1 ? 25:5);
    for(let y=0;y<y0;y++) put(x,y,depth,50+rand()*49,0);
    if (rand()<0.43+layer*0.12) {
      const size=(1+Math.pow(rand(),2.5)*12)*(0.15+breadth)*(0.25+layer*0.56);
      for(let v=0;v<size;v++) {
        const radius=Math.floor((size-v)*perDegree/110*(0.45+rand()*0.66));
        for(let q=-radius;q<=radius;q++) put(idx(x+q),y0+v,depth,54,0);
      }
    }
  }
  return {data:map,w,h};
}

function cubic(p0,p1,p2,p3,t) {
  return p1+0.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0)));
}

// Lawlor & Genetti: separate the footprint of a curtain from its vertical emission.
// Store the column integrals of two independently drifting groups in RG and BA.
function buildPolar(w) {
  const h=640, span=186, sky=new Float32Array(w*h*4);
  const azScale=w/span;
  const slopes=Float32Array.from({length:h},(_,i)=>Math.tan((i+0.5)/h*70*DEG));
  function deposit(x,el,weight,s,seed,offset) {
    if(x<0 || x>=w || weight<=0.001) return;
    const stream = simplex(s*0.18,seed+13), fine=simplex(s*2.1,seed+7);
    const flux = weight*clamp(0.83+0.43*stream+0.28*simplex(s*0.66,seed)+0.18*fine+0.11*simplex(s*8.9,seed+9),0.14,1.65);
    const hard = 1+0.24*simplex(s*0.22,seed+3)+0.14*fine;
    const limb = 6371*Math.tan(el*DEG);
    const distance = Math.sqrt(limb*limb+105*(12742+105))-limb;
    const shift=distance*distance/12742;
    const red=flux*(0.079+0.051*simplex(s*0.126,seed+5));
    for (let y=0;y<h;y++) {
      const km = slopes[y]*distance+shift;
      if(km<80) continue;
      if(km>311) break;
      const dy=km-108;
      const green = dy<0 ? Math.exp(-dy*dy/62) : Math.exp(-dy/(24*hard));
      const upper=(km-187)/(49*hard), tip=(km-96)/5.7;
      const i=(y*w+x)*4+offset;
      sky[i]+=flux*green;
      sky[i+1]+=red*(Math.exp(-upper*upper)+0.65*Math.exp(-tip*tip));
    }
  }
  function curtain(points,channel,seed) {
    let previous=null, length=0;
    for(let i=0;i<points.length-1;i++) {
      const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
      const len=Math.hypot(c[0]-b[0],c[1]-b[1]);
      const steps=Math.ceil(len*9);
      for(let k=0;k<steps;k++) {
        const t=k/steps, s=length+len*t;
        const az=cubic(a[0],b[0],c[0],d[0],t)+0.42*simplex(s*0.28,seed)+0.09*simplex(s*1.12,seed+9);
        const x=(az+span/2)*azScale;
        const wave=0.61*simplex(s*0.204,seed+6)+0.19*simplex(s*0.65,seed)+0.075*simplex(s*1.8,seed+1);
        const e=cubic(a[1],b[1],c[1],d[1],t)+wave;
        const power=cubic(a[2],b[2],c[2],d[2],t);
        if(previous) {
          const lo=Math.ceil(Math.min(previous.x,x)), hi=Math.max(previous.x,x);
          const gain=1+Math.min(0.49,Math.abs(e-previous.e)*azScale*0.13/(0.08+Math.abs(x-previous.x)));
          for(let u=lo;u<hi;u++) {
            const m=(u-previous.x)/(x-previous.x);
            deposit(u,lerp(previous.e,e,m),power*gain,lerp(previous.s,s,m),seed,channel);
          }
        }
        previous={x,e,s};
      }
      length+=len;
    }
  }
  // Knots: compass bearing, elevation of the 105 km shell, electron flux.
  curtain([[-91,7,0],[-66,8,0.34],[-48,10.3,0.55],[-36,12.8,0.9],[-32,14.3,0.65],[-20,15.4,0.47],[-11,14.6,0.6],[-4,13.5,0.86],[4,14.1,1.04],[7.9,15.5,0.7],[5,17.4,0.65],[-4,19,0.35],[-11.5,22.4,0.45],[-10,24.5,0.62],[-3.5,25,1.02],[5,24.4,0.78],[13.6,25.1,1.08],[21,27.7,0.74],[27.6,33,0.98],[36,36,0.62],[52,47,0.3],[88,64,0]],0,0.31);
  curtain([[-76,16,0],[-51,17,0.24],[-40,18,0.38],[-29,18.8,0.34],[-25,21.5,0.15],[-26,26.5,0.09],[-20,31,0.04],[-5,39,0]],2,4.3);
  curtain([[-88,4,0],[-69,6,0.2],[-49,6,0.12],[-33,9,0.33],[-26,7.1,0.16],[-18,7.5,0.2],[-6,7.1,0.25],[9,8.6,0.21],[16.3,10.7,0.47],[19,13.2,0.43],[25,14.1,0.67],[35,13.8,0.75],[41,15.8,0.53],[47,20,0.52],[65,11,0.33],[92,6,0]],2,9.23);
  curtain([[-60,49,0],[-24,36,0.05],[4,31,0.036],[16,30,0.11],[16,29,0.105],[25.5,23.8,0.36],[32,22,0.38],[45,23,0.26],[59,26,0.06],[83,30,0]],2,12.31);
  // Integrate the finite width of the sheet and a broader veil of scattered light.
  const result=new Uint8Array(sky.length);
  const scan=new Float32Array(Math.max(w,h)*4);
  function spread(src,dst,horizontal,r) {
    const len=horizontal?w:h, stride=horizontal?4:w*4;
    for(let i=0;i<(horizontal?h:w);i++) {
      const start=horizontal?i*w*4:i*4;
      for(let k=0;k<4;k++) {
        let sum=0;
        for(let j=0;j<r;j++) sum+=src[start+j*stride+k];
        for(let j=0;j<len;j++) {
          if(j+r<len) sum+=src[start+(j+r)*stride+k];
          if(j>r) sum-=src[start+(j-r-1)*stride+k];
          scan[4*j+k]=sum/(2*r+1);
        }
      }
      for(let j=0;j<len;j++) for(let k=0;k<4;k++) dst[start+stride*j+k]=scan[4*j+k];
    }
  }
  const glow=new Float32Array(sky.length);
  spread(sky,glow,true,Math.ceil(w/440));
  spread(glow,glow,false,4);
  for(let i=0;i<sky.length;i++) sky[i]=0.68*sky[i]+0.32*glow[i];
  for(let pass=0;pass<2;pass++) {
    spread(glow,glow,true,Math.ceil(w/63));
    spread(glow,glow,false,24);
  }
  for(let i=0;i<sky.length;i++) {
    const f=0.79*sky[i]+0.21*glow[i];
    result[i]=Math.min(255,Math.round(Math.sqrt(Math.max(0,f)*(i%2 ? 2.2:0.34))*255));
  }
  return {data:result,w,h};
}
const maps={};
const modestDevice=/Android/i.test(navigator.userAgent) || (navigator.deviceMemory || 8)<=3 || (navigator.hardwareConcurrency || 8)<=4;

function rangeMap(limit=4096){
  if(!maps.range) maps.range=buildRange(Math.min(limit,modestDevice?2048:4096));
  return maps.range;
}

function polarMap(limit=4096){
  if(!maps.polar) maps.polar=buildPolar(Math.min(limit,modestDevice?1536:2560));
  return maps.polar;
}

// Three 360 degree belts. Bake the envelope and two light paths through each
// bank once, then advect, erode and relight the fields separately each frame.
function cumulusMap(limit=4096,photo=false){
  const w=limit>=4096 && (photo || !modestDevice) ? 4096 : (limit>=2048 ? 2048 : 1024);
  if(maps.cumulus && maps.cumulus.w>=w && maps.cumulus.w<=limit)return maps.cumulus;
  const h=w/4, ppd=w/360, mask=w-1;
  const data=new Uint8Array(w*h*4);
  const front=new Float32Array(w*h*5/8);
  const rng=makeRng(dream?seed:716347);
  const rnd=(lo,hi)=>lo+(hi-lo)*rng();
  let start, rows, scale, base, cap;

  function volume(x,y,z,rx,ry,rz,level){
    const r=Math.min(rx,ry);
    const edge=Math.min(scale*1.05,r*0.54);
    const px=(x+180)*ppd, py=y*ppd, a=rx*ppd, b=ry*ppd;
    const expand=1+edge/r, gain=127.5*r/edge;
    const y0=Math.max(1,Math.floor(py-b*expand)), y1=Math.min(rows-2,Math.ceil(py+b*expand));
    const x0=Math.floor(px-a*expand), x1=Math.ceil(px+a*expand);
    for(let iy=y0;iy<=y1;iy++){
      const v=(iy+0.5-py)/b;
      const cut=127.5+127.5*((iy+0.5)/ppd-base)/edge;
      if(cut<=0)continue;
      const growth=clamp(((iy+0.5)/ppd-base)/(cap-base),0,1);
      const row=iy*w;
      for(let ix=x0;ix<=x1;ix++){
        const u=(ix+0.5-px)/a, rr=u*u+v*v;
        if(rr>=expand*expand) continue;
        const i=row+(ix&mask), k=(start+i)*4;
        const fill=Math.min(cut,127.5+gain*(1-Math.sqrt(rr)));
        if(fill<=0)continue;
        data[k]=Math.max(data[k],Math.min(255,fill));
        const face=z+rz*(rr<1? Math.sqrt(1-rr) : -1.4*Math.sqrt(rr-1));
        if(face>front[i]){
          front[i]=face;
          data[k+3]=Math.round(growth*255);
        }
      }
    }
    if(level<=0 || r<0.33*scale)return;
    const count=level===3?15:(level===2?9:5);
    const phase=rng()*Math.PI*2;
    for(let j=0;j<count;j++){
      const angle=phase+(j+rng()*0.65)*Math.PI*2/count;
      const f=rnd(-0.15,0.99), side=Math.sqrt(1-f*f)*rnd(0.79,1.04);
      const size=r*rnd(0.16,0.425);
      const ax=rx*side*Math.cos(angle), ay=ry*side*Math.sin(angle);
      volume(x+ax,y+ay,z+rz*f,size*rnd(0.86,1.32),size*rnd(0.8,1.21),size*rnd(0.86,1.29),level-1);
    }
  }

  function group(floor,ceiling,centers,level=3){
    base=floor;cap=ceiling;
    for(const [x,y,z,a,b] of centers) volume(x,y,z,a,b,0.91*Math.sqrt(a*b),level);
  }

  function bank(x,b,width,height){
    base=b;cap=b+height;
    const top=rnd(-0.24,0.23), n=5+Math.floor(rng()*5);
    for(let i=0;i<n;i++){
      const f=(i+rnd(-0.25,0.25))/(n-1)-0.5;
      const growth=0.2+0.8*Math.exp(-((f-top)*(f-top))*rnd(6,21));
      const a=width*rnd(0.087,0.18), v=height*growth*rnd(0.27,0.51);
      volume(x+f*width,b+v*rnd(0.53,1.18),rnd(-1.3,1.3)*scale,a,v,Math.sqrt(a*v),scale===1?3:2);
    }
  }

  // Estimate light visibility from the local surface to the opposite flank.
  // The two directions can be mixed as the solar azimuth changes.
  function bake(y0,y1,size,makeBanks){
    start=w*y0; rows=y1-y0;scale=size;
    front.fill(-1000,0,w*rows);
    makeBanks();
    const taps=[0.22,0.63,1.62,3.64,7.2].map(t=>{
      const d=t*size;
      return [Math.max(1,Math.round(d*ppd*0.65)),Math.max(1,Math.round(d*ppd*0.77)),Math.max(1/ppd,d)];
    });
    function incoming(x,y,z,dir){
      let lit=0,occlusion=1;
      for(let n=0;n<5;n++){
        const probe=taps[n], yy=y+probe[1];
        const other=yy<rows ? front[yy*w+((x+dir*probe[0])&mask)] : -1000;
        const dz=z-other;
        const part=0.5+0.5*dz/(Math.abs(dz)+0.42*probe[2]);
        lit+=part*(n===0?0.13:n===1?0.21:n===2?0.28:n===3?0.25:0.13);
        if(n>1)occlusion=Math.min(occlusion,part*2.25);
      }
      return Math.round(lit*(0.68+0.32*occlusion)*255);
    }
    for(let y=1;y<rows-1;y++)for(let x=0;x<w;x++){
      const i=y*w+x,k=(start+i)*4;
      if(!data[k])continue;
      data[k+1]=incoming(x,y,front[i],-1);
      data[k+2]=incoming(x,y,front[i],1);
    }
    // Small penumbra around each lobe, without blurring its outline.
    const line=new Uint8Array(w*2);
    for(let y=1;y<rows-1;y++){
      const row=(start+y*w)*4;
      for(let x=0;x<w;x++){
        const p=row+x*4;
        if(!data[p])continue;
        for(let c=1;c<=2;c++){
          const a=data[p+c]*4+data[row+((x-1)&mask)*4+c]+data[row+((x+1)&mask)*4+c];
          line[2*x+c-1]=(a+data[p-w*4+c]+data[p+w*4+c]+4)>>3;
        }
      }
      for(let x=0;x<w;x++){
        const p=row+x*4;
        if(data[p]){data[p+1]=line[2*x];data[p+2]=line[2*x+1];}
      }
    }
  }

  bake(0,h*5/8,1,()=>{
    if(dream){
      // Six massifs, répartis sur tout l'horizon. Chaque lobe est éclairé comme les bancs libres.
      const forms=[
      [[3,21,10,5.6],[10,22,6,5],[-6,21,6,3.8],[-11,23,3,2.4],[-14,26,2,3],[-17,28,3,1.3],[-11,28,2,2],[4,16,2,2],[2,14,2,1],[9,30,1,2],[8,33,1.5,1.2],[11,34,2,1]],
      [[-4,19,7,6],[-5,24,5.3,5.5],[3,25,4.7,4.5],[6,24,3,2.1],[1,30,1.8,4],[0,35,1.4,3],[5,30,1.6,4],[7,34,1.3,3],[-11,18,2,2],[1,15,4,1.3],[6,16,1.5,3]],
      [[0,16,11,1.7],[-7,18,6,1.8],[8,18,6,1.8],[0,26,0.8,10],[-3,26,2.5,6],[-5,23,3.5,3],[4,24,2.4,4],[7,22,2.5,1.8],[3,35,2.5,1]],
      [[-5,21,8.5,5],[1,24,4,6],[1,29,5.8,4.5],[-3,33,1.7,3],[5,33,1.6,3],[-12,19,4,4],[-16,22,1.5,3],[-16,26,1.4,2],[-14,28,2,1.4],[4,18,1.6,3],[8,16,3,1]],
      [[0,24,1.9,7],[-5,27,4,5],[5,27,4,5],[-10,31,4,5],[10,31,4,5],[-10,26,3,3],[10,26,3,3],[-6,20,4,4],[6,20,4,4],[-8,17,2,3],[8,17,2,3]],
      [[0,18,9,3],[-9,19,4,2],[9,19,4,2],[-5,23,3,6],[0,22,4,4],[5,23,3,6],[-6,29,2.8,2],[6,29,2.8,2],[0,29,1,6],[3,34,3,1.2]]
      ];
      forms.forEach((arr,i)=>{
        const x=i*60,flip=rng()>.5?1:-1;
        group(10,38,arr.map(([a,b,c,d])=>[x+a*flip+rnd(-.36,.36),b+rnd(-.4,.4),rnd(-1.4,1.4),c*rnd(.91,1.07),d*rnd(.91,1.07)]),2);
        bank(x+30,rnd(12,21),rnd(6,12),rnd(3,8));
      });
      return;
    }
    // Independent thermal columns, not a cutout. Small gaps open and close as they rise.
    group(13.0,35.4,[
      [-14,14.35,-1,3.7,1.48],[-10.6,15.6,0,4.2,2.65],[-7.8,18,-0.6,5.1,4.45],
      [-3.4,20.7,0.5,5.3,6.35],[-3,15.5,3,5.85,3.7],[1.2,20.3,1.5,7.1,6.8],
      [2.4,24.5,-2.5,6.3,4.65],[6.3,24.65,0.35,5.45,6.05],[4.8,29.9,-1.4,2.96,4.3],
      [3.65,32.65,-1.1,2.38,2.72],[12.1,30.15,-2.8,2.46,4.06],[11.1,26.5,-1,3.9,3.49],
      [11.85,23.25,1.76,5.72,4.8],[16.68,21.16,1.47,4.57,2.62],[20.28,21.53,1,1.77,1.48],
      [10.2,18.25,-1.7,5.63,4.91],[5.5,17.75,3.2,5.5,4.42],[13.6,15.6,1.2,4.55,2.21],
      [17.55,15.16,1,2.88,1.25],[1.2,14.64,6.45,4.23,2.25],[-6.6,15.12,4.6,3.05,2.12]
    ]);
    group(11.5,14.9,[[-16.8,13.32,0,2.6,0.97],[-20.65,12.53,-0.4,1.31,0.62],[-8.6,12.34,0,3.22,0.89]],2);
    group(25.4,29.2,[[-22,26.6,0,2.25,0.85],[-19.5,27,0.1,2.05,1.42],[-16.2,26.3,0,1.62,0.69]],2);
    group(11.1,24.3,[[-46,17,0,7.2,5.4],[-41.9,19.8,-2.3,5.2,4.57],[-37.5,16.8,1.3,6.1,5.6],[-32.5,17.8,-2.1,4.25,4.1],[-29.6,14.8,2.1,5.5,3.25],[-24.8,13,0.0,3.2,1.2]]);
    group(10.3,23.2,[[31,11.7,0,3.4,1.44],[36,13,-1,5.86,3.25],[37.3,16.69,1.24,3.2,2.3],[42.7,17.7,1.41,5.6,6.45],[48,15,3,6.28,5.12],[53,14,1,4.6,2.1]]);
    group(14,32,[[-112,22.8,0,2.7,4.6],[-109,21,0,4.4,2.2],[-108,25.2,0,3.62,1.8],[-103,18.04,0,6.45,2.97],[-94,20,0,9.5,5.6],[-86,23.3,-2.3,8.1,7.55],[-80.4,20.2,2.6,5.12,4.27],[-85.7,18.3,2.5,7.21,3.2]]);
    for(const cell of [[-69,18,14,8],[-131,12,19,9],[-149,28,11,7],[-173,11,29,18],[147,15,14,13],[124,12,20,6],[106,30,24,11],[89,11,21,17],[69,14,10,5]])bank(...cell);
  });
  bake(h*5/8,h*7/8,0.46,()=>{
    for(const cell of [[-43,5,14,5],[-29,7.4,8,3.1],[-17,5.6,14,5.4],[-2,7.4,6,2.91],[9,5.8,9.8,4.4],[23.6,6.2,12.8,7.12],[41,7.2,8,3]])bank(...cell);
    for(let x=52;x<307;x+=rnd(10.3,22.7))bank(x,rnd(5.1,9.9),rnd(5.2,13.3),rnd(3.2,8.18));
  });
  bake(h*7/8,h,0.215,()=>{
    for(let x=-180;x<180;x+=rnd(3.7,9.4))bank(x,rnd(1.3,3.9),rnd(2.6,7.3),rnd(0.9,3.6));
    for(let x=-180;x<180;x+=rnd(2,7))bank(x,rnd(0.8,1.66),rnd(1.5,5.6),rnd(0.74,1.64));
  });
  maps.cumulus={w,h,data};
  return maps.cumulus;
}

/* Les cartes calculées (bruits, relief, aurore, bancs de nuages…) se font dans des travailleurs, dès l'ouverture : mêmes fonctions, recopiées
   par leur texte, donc mêmes octets. carte(nom) rend la carte, ou null tant qu'elle n'est pas là. Sans travailleur, elle est calculée sur place. */
const Cartes=(()=>{
  const FONCTIONS=[clamp,lerp,makeRng,hash2i,hash2xy,tileValueNoise,tileFbm,tileWorley,buildNoiseTexture,buildSpecialTexture,buildTransmittanceLUT,perm289,simplexCorner,simplex,ease,buildVolume,buildRange,cubic,buildPolar,rangeMap,polarMap,cumulusMap];
  const FAIRE={bruit:()=>({data:buildNoiseTexture(256)}),air:()=>({data:buildTransmittanceLUT(256,64)}),special:()=>({data:buildSpecialTexture(256)}),volume:()=>({data:buildVolume()}),range:(o)=>rangeMap(o.limite),polar:(o)=>polarMap(o.limite),cumulus:(o)=>cumulusMap(o.limite,o.photo)};
  const pretes={},demandees={};let ouvriers=null,tour=0,limite=4096;
  function ouvrir(){
    if(ouvriers)return;ouvriers=[];
    const texte='const DEG=Math.PI/180;const maps={};let dream=false,seed=12;const modestDevice='+modestDevice+';\n'+FONCTIONS.map(String).join('\n')+'\nconst FAIRE={'+Object.keys(FAIRE).map(k=>k+':'+FAIRE[k]).join(',')+'};\nonmessage=(e)=>{const o=e.data;dream=o.dream;seed=o.seed;if(o.nom==="cumulus")maps.cumulus=null;const c=FAIRE[o.nom](o),d=new Uint8Array(c.data);postMessage({nom:o.nom,cle:o.cle,w:c.w,h:c.h,data:d},[d.buffer])};';
    try{
      const url=URL.createObjectURL(new Blob([texte],{type:'text/javascript'}));
      for(let i=0;i<2;i++){const w=new Worker(url);w.onmessage=(e)=>recevoir(e.data);w.onerror=(e)=>{if(e.preventDefault)e.preventDefault();console.warn('cartes : calcul dans la page',e.message);abandonner();};ouvriers.push(w);}
    }catch(e){abandonner();}
  }
  function abandonner(){if(ouvriers)ouvriers.forEach(w=>w.terminate());ouvriers=[];}
  function recevoir(m){if(demandees[m.nom]!==m.cle)return;pretes[m.nom]={cle:m.cle,carte:{w:m.w,h:m.h,data:m.data}};if(m.nom==='range'||m.nom==='polar')maps[m.nom]=pretes[m.nom].carte;}
  const cle=(nom,photo)=>nom==='cumulus'?[nom,!!photo,dream,dream?seed:0].join():nom;
  function carte(nom,photo){
    const k=cle(nom,photo);if(pretes[nom]&&pretes[nom].cle===k)return pretes[nom].carte;
    if(demandees[nom]!==k){
      demandees[nom]=k;ouvrir();const o={nom,cle:k,limite,photo:!!photo,dream,seed};
      if(ouvriers.length)ouvriers[tour++%ouvriers.length].postMessage(o);
    }
    if(ouvriers.length)return null;
    if(nom==='cumulus')maps.cumulus=null;const c=FAIRE[nom](o2(photo));pretes[nom]={cle:k,carte:c};return c;
  }
  const o2=(photo)=>({limite,photo:!!photo});
  return {carte,limiter(n){limite=n;},oublier(nom){delete demandees[nom];delete pretes[nom];}};
})();

function onlySea(s,aspect){
  if(s.siteIdx!==1 || Math.sin(s.yawRad)>=0)return false;
  const y=Math.tan(s.fovRad/2), x=y*aspect;
  const z=Math.cos(s.pitchRad)-y*Math.abs(Math.sin(s.pitchRad));
  return Math.sin(s.yawRad)*z+Math.abs(Math.cos(s.yawRad))*x < -0.40*Math.sqrt(1+x*x+y*y);
}

/* ============================================================================
   4. GLSL ES 1.00: linear atmospheric lookup, cloud accumulation and final camera
   ============================================================================ */
const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const COMMON_GLSL = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform vec2 uRes;
uniform float uTime;
uniform float uEvo;
uniform vec2 uCam;       // yaw (rad, 0=N, +PI/2=E), pitch (rad)
uniform float uFov;      // vertical fov rad
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform float uMoonFrac;
uniform float uMoonR;    // rayon angulaire du disque de la Lune (rad)
uniform vec3 uMoonBX; uniform vec3 uMoonBY; uniform vec3 uMoonBZ;  // axes de la Lune : méridien d'origine, est, pôle nord (repère du ciel) : libration et orientation exactes
uniform vec4 uShadow;    // éclipse de Lune : x rayon de l'ombre, y rayon de la pénombre (rayons lunaires), z = 1 si actif
uniform vec3 uShOff;     // décalage du centre de la Lune par rapport à l'axe de l'ombre (rayons lunaires)
uniform vec3 uShAxis;    // axe de l'ombre de la Terre (opposé au Soleil)
uniform vec4 uPl0; uniform vec4 uPl1; uniform vec4 uPl2; uniform vec4 uPl3; uniform vec4 uPl4;   // planètes : direction, éclat (0 : sous l'horizon)
uniform float uSunVis;   // éclipse de Soleil : part de la surface du disque solaire restée visible (1 : entier)
uniform float uEclDim;   // éclipse de Soleil : atténuation de la lumière du jour
uniform float uLst;      // local sidereal time rad
uniform float uLat;      // latitude rad
uniform float uTurb;     // aerosol turbidity 0.4..3.5
uniform float uWind;     // wind speed scale
uniform float uExposure;
uniform float uSiteId;   // 0 aubrac, 1 bretagne, 2 alpes, 3 laponie, 4 reunion
uniform float uLook; uniform float uPoem; uniform float uAurora;
uniform float uMotion;
uniform float uGrowth; uniform vec3 uBurst; uniform float uNight;
uniform float uClouds;
uniform float uFair;
uniform float uDetail;
uniform float uHistory;
uniform float uJitter;
uniform vec2 uPixel;

// Cloud tiers: x=type, y=species, z=variety, w=coverage
uniform vec4 uHigh;
uniform vec4 uMid;
uniform vec4 uLow;
uniform float uHighFeat;
uniform float uMidFeat;
uniform float uLowFeat;

// Hero convective cell (Cb / Cu con) & moon clearing gap
uniform vec3 uHero;      // x=strength 0..1, y=azimuth rad (compass), z=distance km
uniform float uMoonGap;  // 0..1 clearing around moon

// Precipitation: x=typeIdx, y=intensity, z=isShower(0/1), w=distMode(0=far,1=mid,2=here)
uniform vec4 uPrecip;
uniform float uShowerPulse; // 0..1 dynamic convective pulse
uniform vec4 uGround;       // x=wet, y=snow, z=ice, w=hail

uniform sampler2D uNoise;
uniform sampler2D uSpecial;
uniform sampler2D uTrans;
uniform sampler2D uMoonTex;
uniform sampler2D uSkyView;
uniform sampler2D uCloudLayer;
uniform vec2 uCloudTexel;
uniform sampler2D uVolume;
uniform sampler2D uPolar;
uniform sampler2D uRange;

const float PI = 3.14159265;
const float RE = 6360.0; // km
const float RA = 6420.0; // km
const vec3 BETA_R = vec3(5.802e-3, 13.558e-3, 33.100e-3); // km^-1
const float BETA_M_BASE = 3.996e-3; // km^-1
const vec3 BETA_O = vec3(0.650e-3, 1.881e-3, 0.085e-3);   // km^-1

// Feature bit test without bitwise ops (WebGL1 safe)
float hasBit(float mask, float bitVal) {
  return step(0.5, mod(floor(mask / bitVal + 0.01), 2.0));
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float ign(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3 sat3(vec3 x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }

// A descending ramp is also defined, unlike smoothstep with reversed limits.
float ramp(float a, float b, float x) {
  float f = sat((x-a)/(b-a));
  return f*f*(3.0-2.0*f);
}

float maximum(vec3 a) { return max(a.r,max(a.g,a.b)); }

vec3 worldRay(vec2 uv) {
  vec2 point = (uv*2.0 - 1.0) * vec2(uRes.x/uRes.y, 1.0) * tan(uFov*0.5);
  vec2 rot = vec2(cos(uCam.x), sin(uCam.x));
  float cp = cos(uCam.y), sp = sin(uCam.y);
  vec2 xz = vec2(rot.y, -rot.x)*(cp-point.y*sp) + rot*point.x;
  return normalize(vec3(xz.x, sp+point.y*cp, xz.y));
}

bool hasWater(vec3 rd) {
  return (uSiteId > 2.5 && uSiteId < 3.5) || (uSiteId > 0.5 && uSiteId < 1.5);
}

// Nonlinear radiance storage for filterable RGBA8, including on WebGL 1.
vec3 packLight(vec3 col) {
  col = max(vec3(0.0), col);
  return sqrt(col / (0.65 + col));
}
vec3 unpackLight(vec3 tex) {
  vec3 c = tex*tex;
  return 0.65*c / max(vec3(0.004), 1.0-c);
}

// Spherical shell intersection from (0, RE + camH, 0) to radius RE + h
float raySphere(float r, float mu, float R) {
  float disc = r * r * (mu * mu - 1.0) + R * R;
  if (disc < 0.0) return -1.0;
  return -r * mu + sqrt(disc);
}

// Sample precomputed transmittance LUT (alt in km, mu = cos zenith)
vec3 getTrans(float altKm, float mu) {
  float u = clamp((mu + 0.28) / 1.28, 0.002, 0.998);
  float v = clamp(sqrt(max(0.0, altKm) / 60.0), 0.002, 0.998);
  vec3 t = texture2D(uTrans, vec2(u, v)).rgb;
  return t * t;
}

float phaseRayleigh(float c) {
  return (3.0 / (16.0 * PI)) * (1.0 + c * c);
}

float phaseHG(float c, float g) {
  float g2 = g * g;
  float denom = max(0.001, 1.0 + g2 - 2.0 * g * c);
  return (1.0 - g2) / (4.0 * PI * denom * sqrt(denom));
}

// Dual-lobe phase and horizon-biased sky lookup adapted from lightest/clouds (MIT).
float lobe(float c, float factor) {
  return 0.5 * (phaseHG(c, 0.76*factor) + phaseHG(c, -0.26*factor));
}
float phaseCloud(float c) {
  float p = lobe(c,1.0) + 0.36*lobe(c,0.52);
  return p/(p+0.25);
}

float phaseIce(float c) {
  float p = phaseHG(c,0.78);
  return p/(p+0.29);
}

vec3 clearSky(vec3 rd) {
  vec2 d = rd.xz / max(0.00001,length(rd.xz));
  vec2 s = uSunDir.xz / max(0.00001,length(uSunDir.xz));
  vec2 uv = sqrt(clamp(vec2(0.5-0.5*dot(d,s),rd.y),0.0,1.0));
  vec3 sky = unpackLight(texture2D(uSkyView,uv).rgb);
  if (uMoonDir.y > -0.025 && uNight > 0.0) {
    float m = pow(uMoonFrac,1.6)*ramp(-0.025,0.24,uMoonDir.y)*uNight;
    float a = max(0.0,1.0-dot(rd,uMoonDir));
    sky += m*vec3(0.032,0.055,0.099)*(0.34+0.03/(0.008+a));
  }
  return sky;
}
`;

const SKY_LUT_GLSL = COMMON_GLSL + `

// Physical Rayleigh + Mie + Ozone single scattering + multi-scatter approx
vec3 computeAtmosphere(vec3 rd, float turb) {
  float r0 = RE + 0.05;
  float muClamp = max(rd.y, 0.0);
  float dMax = raySphere(r0, muClamp, RA);
  if (dMax < 0.0) return vec3(0.0);

  float cosSun = clamp(dot(rd, uSunDir),-1.0,1.0);
  float pRS = phaseRayleigh(cosSun);
  float pMS = phaseHG(cosSun, 0.77);
  pMS = pMS/(1.0 + 0.78*pMS);

  float bM = BETA_M_BASE * turb;
  vec3 sumRS = vec3(0.0), sumMS = vec3(0.0);
  vec3 od = vec3(0.0);

  const int STEPS = 28;
  float prevT = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float fi = (float(i) + 1.0) / float(STEPS);
    // Quadratic spacing: dense near observer/horizon
    float t = dMax * fi * fi;
    float dt = t - prevT;
    float tm = 0.5 * (prevT + t);
    prevT = t;

    vec3 pos = vec3(0.0, r0, 0.0) + vec3(rd.x, muClamp, rd.z) * tm;
    float r = length(pos);
    float h = max(0.0, r - RE);
    vec3 up = pos / r;

    float dR = exp(-h / 8.0) * dt;
    float dM = exp(-h / 1.2) * dt;
    float dO = max(0.0, 1.0 - abs(h - 25.0) / 15.0) * dt;

    vec3 stepExt = BETA_R * dR + vec3(bM * 1.1) * dM + BETA_O * dO;
    vec3 viewT = exp(-(od + stepExt * 0.5));
    od += stepExt;

    float muS = dot(up, uSunDir);
    vec3 sunT = getTrans(h, muS);
    // Extra turbidity attenuation for low sun
    float extraM = max(0.0, turb - 1.0) * 0.016;
    sunT *= exp(-extraM * exp(-h / 1.5) * (1.0 / max(0.08, muS + 0.12)));

    sumRS += viewT * sunT * dR;
    sumMS += viewT * sunT * dM;

  }

  vec3 sunI = vec3(15.0, 15.4, 16.4);
  vec3 sky = sunI * (sumRS * BETA_R * pRS + sumMS * bM * pMS);

  float sunElev = uSunDir.y;
  float horiz = exp(-muClamp*4.7);
  float az = sat(0.5+0.5*cosSun);
  float msDay = ramp(-0.18,0.35,sunElev);
  vec3 msTint = vec3(0.018,0.047,0.104)+vec3(0.27,0.31,0.35)*horiz;
  sky += msTint*msDay*(0.75+0.25*turb);

  float fire = exp(-sq((sunElev+0.016)*10.8));
  float rose = exp(-sq((sunElev+0.068)*14.5));
  sky += vec3(0.92,0.269,0.035)*fire*pow(az,3.2)*exp(-muClamp*9.0);
  sky += vec3(0.32,0.065,0.064)*rose*az*exp(-muClamp*7.0);
  sky += vec3(0.016,0.047,0.126)*exp(-sq((sunElev+0.067)*10.0))*(0.46+0.84*horiz);

  // Belt of Venus (subtle pinkish anti-solar glow above Earth's shadow at dawn/dusk)
  float anti = sat(-cosSun);
  float twi = exp(-sq((sunElev + 0.025) * 14.0));
  float beltBand = exp(-sq((muClamp - (0.045 - sunElev * 0.65)) * 16.0));
  float shadowBand = ramp(0.045 - sunElev * 0.65, -0.01 - sunElev * 0.5, muClamp);
  sky += vec3(0.27,0.112,0.106) * anti * twi * beltBand;
  sky *= 1.0 - 0.38 * anti * twi * shadowBand;

  vec3 deep = vec3(0.0010,0.0031,0.0125) + vec3(0.007,0.025,0.052)*exp(-muClamp*4.3);
  deep += vec3(0.053,0.066,0.083)*exp(-muClamp*16.0);
  sky += deep*uNight;

  return max(sky, vec3(0.0));
}

void main() {
  float up = sq(vUv.y);
  float ca = 1.0-2.0*sq(vUv.x);
  vec2 unit = normalize(uSunDir.xz + vec2(0.000001));
  vec2 rot = unit*ca + vec2(-unit.y,unit.x)*sqrt(max(0.0,1.0-ca*ca));
  vec2 ray = rot * sqrt(max(0.0,1.0-up*up));
  vec3 col = computeAtmosphere(vec3(ray.x,up,ray.y), uTurb);
  gl_FragColor = vec4(packLight(col),1.0);
}
`;

const ORBS_GLSL = `
// Starfield + subtle Milky Way in equatorial coordinates rotated by LST & latitude
vec3 renderStars(vec3 rd) {
  if (rd.y < 0.0) return vec3(0.0);
  // Horizontal -> Equatorial (X=E, Y=Up, Z=S)
  float cp = cos(uLat), sp = sin(uLat);
  // Rotate around X (East) so Y points to north celestial pole
  vec3 eq;
  eq.x = rd.x;
  eq.y = rd.y * sp - rd.z * cp; // sin(dec)
  eq.z = rd.y * cp + rd.z * sp; // cos(dec)*cos(H)
  // Rotate around celestial pole (eq.y) by LST
  float cl = cos(uLst), sl = sin(uLst);
  vec3 cel = vec3(eq.x * cl + eq.z * sl, eq.y, -eq.x * sl + eq.z * cl);

  // A broken band of light with lanes of absorbing dust, fixed to the sky.
  vec3 galN = normalize(vec3(-0.867, 0.456, -0.198));
  float gLat = abs(dot(cel, galN));
  float mwBand = exp(-gLat * gLat * 23.0);
  vec2 gUv = vec2(atan(cel.z,cel.x)/PI,cel.y*0.65);
  vec2 shift = (texture2D(uNoise,gUv*2.0).ra-0.5)*0.12;
  float n = texture2D(uNoise,gUv*1.4+shift).r*0.58
          + texture2D(uNoise,gUv*5.0+shift).r*0.27 + texture2D(uNoise,gUv*23.0).r*0.15;
  float dust = texture2D(uNoise,gUv*4.0-shift*0.6).r;
  float mw = mwBand*ramp(0.14,0.74,n)*(1.0-0.9*ramp(0.27,0.75,dust)*exp(-gLat*14.0));
  vec3 col = mix(vec3(0.018,0.030,0.054),vec3(0.092,0.052,0.048),sq(n))*mw;

  vec3 ac = abs(cel);
  vec2 suv = (ac.y > ac.x && ac.y > ac.z) ? cel.xz / ac.y : (ac.x > ac.z ? cel.yz / ac.x : cel.xy / ac.z);
  float face = ac.y > max(ac.x,ac.z) ? sign(cel.y)*11.0 : (ac.x > ac.z ? sign(cel.x)*37.0 : sign(cel.z)*67.0);
  float px = 2.0*tan(uFov*0.5)*uPixel.y*(0.83+0.46*dot(suv,suv));
  for (int l = 0; l < 3; l++) {
    float sc = l == 0 ? 26.0 : (l == 1 ? 77.0 : 162.0);
    vec2 g = suv * sc;
    vec2 id = floor(g)+face;
    vec2 f = fract(g) - 0.5;
    float rnd = hash21(id + float(l) * 37.1);
    float thresh = l == 0 ? 0.972 : (l == 1 ? 0.898 : 0.938-0.13*mw);
    if (rnd > thresh) {
      vec2 off = vec2(hash21(id + 1.7), hash21(id + 9.3)) - 0.5;
      vec2 d = (f-off*0.63)/max(0.001,px*sc);
      float mag = hash21(id+32.77);
      float br = (0.115+mag*mag*mag) * (l == 0 ? 1.55 : (l == 1 ? 0.53 : 0.115));
      float tw = 0.94+0.06*sin(uMotion*(1.6+mag*2.0)+rnd*123.0);
      float radius = (l == 0 ? 0.81 : (l == 1 ? 0.60 : 0.48))*(0.78+0.58*mag);
      float spot = exp(-dot(d,d)/sq(radius));
      if(l == 0) {
        spot += 0.065*exp(-length(d)*0.54) + 0.035*exp(-dot(d,d)*0.087);
        spot += 0.045*sq(mag)*exp(-abs(d.x*d.y)*2.7-length(d)*0.25);
      }
      float temp = hash21(id + 19.4);
      vec3 scCol = mix(vec3(1.0,0.77,0.55),vec3(0.60,0.79,1.0),temp);
      col += scCol * spot * br * tw;
    }
  }
  return col * smoothstep(0.0, 0.14, rd.y);
}

// Les planètes à l'œil nu : un point fixe et net (ni scintillement ni aigrettes, contrairement aux étoiles), très léger halo ;
// plus vif que les étoiles sans jamais crier ; la teinte vient de l'indice de couleur de chaque planète.
vec3 planetPoint(vec3 rd, vec4 P, vec3 tint) {
  if (P.w <= 0.0) return vec3(0.0);
  float c = dot(rd, P.xyz);
  if (c < 0.995) return vec3(0.0);
  float ang = length(cross(rd, P.xyz));
  float px = max(1e-5, 2.0 * tan(uFov * 0.5) * uPixel.y);
  float d = ang / px;
  float r = 0.95 + 0.12 * clamp(P.w, 0.0, 2.3);
  return tint * P.w * (exp(-d * d / (r * r)) + 0.06 * exp(-d / (r * 3.5)));
}
vec3 renderPlanets(vec3 rd) {
  if (rd.y < 0.0) return vec3(0.0);
  vec3 c = planetPoint(rd, uPl0, vec3(1.0, 0.94, 0.86)) + planetPoint(rd, uPl1, vec3(1.0, 0.97, 0.90)) + planetPoint(rd, uPl2, vec3(1.0, 0.62, 0.42))
         + planetPoint(rd, uPl3, vec3(1.0, 0.93, 0.80)) + planetPoint(rd, uPl4, vec3(1.0, 0.87, 0.62));
  return c * smoothstep(0.0, 0.06, rd.y);
}

// Render realistic 3D-lit Moon disc with maria, craters, phase & earthshine
vec3 renderMoon(vec3 rd, out float moonMask) {
  moonMask = 0.0;
  if (uMoonDir.y < -0.05) return vec3(0.0);
  float cosA = dot(rd, uMoonDir);
  float angR = uMoonR;
  if (cosA < cos(angR * 3.2)) return vec3(0.0);

  // Basis aligned to Moon direction
  vec3 upRef = abs(uMoonDir.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
  vec3 mRight = normalize(cross(upRef, uMoonDir));
  vec3 mUp = cross(uMoonDir, mRight);

  vec3 diff = rd - uMoonDir * cosA;
  vec2 p = vec2(dot(diff, mRight), dot(diff, mUp)) / angR;
  // Subtle atmospheric flattening very close to horizon
  float flatK = 1.0 + 0.12 * exp(-max(0.0, uMoonDir.y) * 28.0);
  p.y *= flatK;
  float r2 = dot(p, p);

  vec3 mTrans = getTrans(0.05, uMoonDir.y);
  // Extra warm tint near horizon from aerosols
  mTrans *= exp(-max(0.0, uTurb - 0.8) * 0.25 * (1.0 / max(0.08, uMoonDir.y + 0.10)) * vec3(0.6, 0.9, 1.35));

  vec3 glow = vec3(0.95, 0.92, 0.86) * mTrans * (0.04 + 0.28 * uMoonFrac) * exp(-max(0.0, r2 - 0.9) * 1.4) * 0.35;
  if (r2 > 1.04) return glow;

  float edge = 1.0 - smoothstep(0.92, 1.03, sqrt(r2));
  moonMask = edge;
  float pz = sqrt(max(0.0, 1.0 - min(1.0, r2)));
  vec3 nLocal = normalize(vec3(p.x, p.y, pz));
  // Transform normal to world space (facing observer = -uMoonDir)
  vec3 nWorld = normalize(mRight * nLocal.x + mUp * nLocal.y - uMoonDir * nLocal.z);

  // la vraie carte de la Lune : la normale du ciel est portée dans le repère de la Lune (libration, axe), puis lue en longitude / latitude sélénographiques
  vec3 bn = vec3(dot(nWorld, uMoonBX), dot(nWorld, uMoonBY), dot(nWorld, uMoonBZ));
  float tx = texture2D(uMoonTex, vec2(atan(bn.y, bn.x) * 0.15915494 + 0.5, asin(clamp(bn.z, -1.0, 1.0)) * 0.31830989 + 0.5)).r;
  vec3 albedo = vec3(1.0, 0.985, 0.95) * (0.1 + 1.05 * pow(tx, 1.25));

  // Lunar Hapke-like diffuse (flatter across full disc than pure Lambert)
  float ndl = max(0.0, dot(nWorld, uSunDir));
  float ndlSoft = pow(max(0.0001, ndl), 0.68) * step(0.0001, ndl);
  float limb = 0.78 + 0.22 * pow(max(0.0001, pz), 0.45);
  // Eclipse de Lune : l'ombre et la pénombre de la Terre, lues en kilomètres (géométrie exacte, parallaxe comprise) ; l'ombre est cuivrée (lumière réfractée par l'atmosphère terrestre)
  vec3 eclK = vec3(1.0);
  if (uShadow.z > 0.5) {
    vec3 v = uShOff + nWorld;
    v -= uShAxis * dot(v, uShAxis);
    float rho = length(v);
    float depth = clamp(rho / uShadow.x, 0.0, 1.0);
    float umb = ramp(uShadow.x * 1.035, uShadow.x * 0.965, rho);
    float penLight = 1.0 - 0.6 * sq(ramp(uShadow.y, uShadow.x, rho));
    float inside = mix(0.006, 0.075, sq(depth) * (3.0 - 2.0 * depth));
    eclK = mix(vec3(penLight), vec3(1.0, 0.36, 0.14) * inside * (1.0 + 2.2 * ramp(0.75, 1.0, depth)), umb);
  }
  // Earthshine (lumière cendrée) strongest on thin crescent
  float earthshine = (0.009 + 0.034*(1.0-uMoonFrac))*ramp(0.08,-0.06,uSunDir.y)*ramp(0.0,0.07,uMoonFrac);
  float nightScale = mix(1.0,0.41,ramp(0.05,-0.15,uSunDir.y));

  vec3 litCol = albedo * (ndlSoft * 3.6 * nightScale * limb * eclK + earthshine * vec3(0.72, 0.84, 1.05));
  return litCol * mTrans * edge + glow * (1.0 - edge * 0.5);
}
`;

const CLOUD_GLSL = COMMON_GLSL + `
// Two bilinear samples across padded slices of a periodic 64^3 noise field.
vec4 billows(vec3 p) {
  p = fract(p)*64.0;
  vec2 z = mod(floor(p.z)+vec2(0.0,1.0),64.0);
  vec4 coord = p.xyxy+1.5+66.0*vec4(mod(z.x,8.0),floor(z.x/8.0),mod(z.y,8.0),floor(z.y/8.0));
  return mix(texture2D(uVolume,coord.xy/528.0),texture2D(uVolume,coord.zw/528.0),fract(p.z));
}

// Compute directional clearing gap around the Moon for the story event
float moonGapFactor(vec3 rd) {
  if (uMoonGap < 0.01) return 1.0;
  float d = acos(clamp(dot(rd, uMoonDir), -1.0, 1.0));
  vec2 nUv = rd.xz * 2.2 + vec2(uTime * 0.0008);
  float rag = (texture2D(uNoise, nUv).r - 0.5) * 0.10;
  float hole = smoothstep(0.09 + rag, 0.26 + rag, d);
  return mix(1.0, hole, uMoonGap);
}

// ---------------------------------------------------------------------------
// HIGH CLOUD LAYER (Ci, Cc, Cs): 7.5 to 10.5 km, ice crystals
// ---------------------------------------------------------------------------
vec4 evalHighClouds(vec3 rd, vec3 skyCol, out float csHaloAmt) {
  csHaloAmt = 0.0;
  if (uHigh.x < 0.5 || uHigh.w < 0.01 || rd.y < 0.01) return vec4(0.0);

  float hKm = (uHigh.x < 1.5) ? 9.6 : ((uHigh.x < 2.5) ? 8.0 : 8.8);
  float t = raySphere(RE + 0.05, rd.y, RE + hKm);
  if (t < 0.0) return vec4(0.0);
  vec3 p = rd * t;
  // Wind drift (fastest tier, slight WSW->ENE shear)
  vec2 wind = vec2(0.00055, 0.00014) * uTime;
  vec2 uv = p.xz * 0.022 + wind;
  vec2 evo = vec2(uEvo * 0.00022, -uEvo * 0.00017);

  float cov = uHigh.w;
  float sp = uHigh.y;
  float va = uHigh.z;
  float dens = 0.0;
  float opt = 0.0;

  if (uHigh.x < 1.5) {
    // CIRRUS (Ci)
    vec2 ruv = mat2(0.87,0.49,-0.49,0.87)*uv;
    ruv.y += (texture2D(uNoise,uv*0.6+evo).r-0.5)*0.095;
    if (va > 0.5 && va < 1.5) {
      // radiatus: parallel bands converging toward horizon
      ruv.y *= 1.8;
    } else if (va > 1.5) {
      // intortus: tangled curls
      vec2 w = texture2D(uNoise, uv * 0.7 + evo).rg - 0.5;
      ruv += w * 0.55;
    }
    vec4 spTex = texture2D(uSpecial, ruv * vec2(0.65, 1.15) + evo * 0.4);
    float macro = texture2D(uNoise, uv * 0.35 - evo * 0.3).a;
    float fine = mix(texture2D(uSpecial,ruv*vec2(1.9,3.4)-evo*0.6).r,
                     texture2D(uNoise,ruv*vec2(2.3,22.0)+evo).r,0.39);
    float band = (va > 0.5 && va < 1.5) ? (0.55 + 0.45 * sin(uv.y * 5.5 + macro * 2.0)) : 1.0;

    if (sp < 0.5) {
      // fibratus: silky straight/gently curved streaks
      float f = spTex.r * 0.65 + fine * 0.35;
      dens = smoothstep(0.76 - cov * 0.48, 0.96 - cov * 0.16, f * (0.55 + 0.75 * macro) * band);
      opt = dens * 0.65;
    } else if (sp < 1.5) {
      // uncinus: hooked commas (mare's tails)
      float h = spTex.g * 0.72 + fine * 0.28;
      dens = smoothstep(0.74 - cov * 0.46, 0.96 - cov * 0.14, h * (0.55 + 0.72 * macro) * band);
      opt = dens * 0.72;
    } else {
      // spissatus: denser fibrous patches
      float n = texture2D(uNoise, ruv * 0.9 + evo).r;
      float f = mix(spTex.r, n, 0.52);
      dens = smoothstep(0.68 - cov * 0.46, 0.92 - cov * 0.12, f * (0.6 + 0.65 * macro) * band);
      opt = dens * 0.88;
    }
  } else if (uHigh.x < 2.5) {
    // CIRROCUMULUS (Cc): very fine white grains/ripples, minimal shadow
    float macro = texture2D(uNoise, uv * 0.42 + evo * 0.3).a;
    if (sp > 0.5) {
      // lenticularis: small high almond patches
      vec2 luv = uv * 0.85;
      vec2 cell = fract(luv) - 0.5;
      vec2 cid = floor(luv);
      float rnd = hash21(cid);
      float lens = 0.0;
      if (rnd < cov * 0.85) {
        vec2 q = cell * vec2(1.0, 2.8);
        lens = smoothstep(0.46, 0.10, length(q));
      }
      float grain = texture2D(uNoise, uv * 5.5 + evo).g;
      dens = lens * (0.55 + 0.55 * grain);
      opt = dens * 0.55;
    } else {
      // stratiformis: tiny cellular ripples
      vec2 guv = uv * 4.8 + evo;
      if (va > 0.5 && va < 1.5) guv.x *= 0.42; // undulatus ripples
      float g1 = texture2D(uNoise, guv).g;
      float g2 = texture2D(uNoise, guv * 2.1 - evo).b;
      float wave = (va > 0.5 && va < 1.5) ? (0.55 + 0.45 * sin(uv.y * 28.0 + macro * 5.0)) : 1.0;
      float patchM = smoothstep(0.62 - cov * 0.48, 0.88 - cov * 0.18, macro);
      dens = patchM * smoothstep(0.36, 0.78, (g1 * 0.65 + g2 * 0.35) * wave);
      if (va > 1.5) {
        // lacunosus: neat circular holes
        float holes = texture2D(uNoise, uv * 3.2).g;
        dens *= smoothstep(0.28, 0.52, holes);
      }
      opt = dens * 0.52;
    }
    // Cc virga: delicate wispy wisps
    if (hasBit(uHighFeat, 1.0) > 0.5) {
      float v = texture2D(uSpecial, uv * vec2(1.6, 4.0) + vec2(0.0, 0.15)).r;
      dens = max(dens, dens * 0.7 + v * 0.22 * smoothstep(0.4, 0.75, macro));
      opt = dens*0.53;
    }
  } else {
    // CIRROSTRATUS (Cs): milky veil + 22 degree halo
    float macro = texture2D(uNoise, uv * 0.22 + evo * 0.2).a;
    float fib = texture2D(uSpecial, uv * vec2(0.5, 1.1) + evo * 0.25).r;
    float veil = (sp < 0.5) ? mix(macro, fib, 0.42) : (0.55 + 0.45 * macro);
    dens = smoothstep(0.45 - cov * 0.42, 0.95 - cov * 0.15, veil) * cov;
    opt = dens * 0.42;
    csHaloAmt = dens * smoothstep(0.02, 0.20, rd.y);
  }

  opt *= moonGapFactor(rd);
  if (opt < 0.002) return vec4(0.0);

  // Horizon perspective fade (high clouds stay visible far, gently merge into haze)
  float distFade = exp(-t * 0.0042) * smoothstep(0.012, 0.09, rd.y);
  float alpha = (1.0 - exp(-opt * 1.45)) * distFade;

  // Lighting at true high altitude (stays sunlit long after sunset on ground!)
  vec3 posW = normalize(vec3(0.0, RE, 0.0) + p);
  float muS = dot(posW, uSunDir);
  vec3 sunT = getTrans(hKm, muS);
  float cosS = dot(rd, uSunDir);
  float ph = phaseIce(cosS);
  // Subtle self-shadow only for spissatus / thicker Cc
  float selfSh = (uHigh.x < 1.5 && sp > 1.5) ? exp(-opt * 0.95) : exp(-opt * 0.22);
  vec3 sunLit = vec3(1.73,1.61,1.54)*sunT*(0.94+ph*0.7)*selfSh;

  // Moonlight
  float muM = dot(posW, uMoonDir);
  vec3 moonT = getTrans(hKm, muM);
  vec3 moonLit = vec3(0.085,0.117,0.155)*moonT*pow(uMoonFrac,1.3)*(0.36+0.7*phaseIce(dot(rd,uMoonDir)));

  // Ambient sky bounce
  vec3 amb = skyCol*0.3 + vec3(0.17,0.22,0.32)*ramp(-0.18,0.19,uSunDir.y);
  vec3 col = sunLit + moonLit + amb;
  // Blend distant high clouds into horizon sky color
  col = mix(skyCol, col, 0.35 + 0.65 * distFade);
  return vec4(col, alpha*ramp(0.0,0.14,cov));
}

// ---------------------------------------------------------------------------
// MID CLOUD LAYER (Ac, As): 3.2 to 5.2 km
// ---------------------------------------------------------------------------
float sampleMidDensity(vec2 xz, float hf, out float mammaOut, out float virgaMask) {
  mammaOut = 0.0;
  virgaMask = 0.0;
  float type = uMid.x, sp = uMid.y, va = uMid.z, cov = uMid.w;
  vec2 wind = vec2(0.00092, -0.00033) * uTime;
  // Lenticularis stays nearly stationary in the mountain wave!
  if (type < 1.5 && sp > 0.5 && sp < 1.5) wind *= 0.08;
  vec2 uv = xz * 0.055 + wind;
  vec2 evo = vec2(uEvo * 0.00039, uEvo * 0.00025);

  float d = 0.0;
  if (type < 1.5) {
    // ALTOCUMULUS (Ac)
    if (sp > 0.5 && sp < 1.5) {
      // LENTICULARIS: sculpted stacked almond/saucer lenses
      vec2 luv = xz * 0.036 + vec2(0.15, -0.1) + wind;
      float lensSum = 0.0;
      for (int k = 0; k < 2; k++) {
        vec2 sc = (k == 0) ? vec2(0.65, 1.45) : vec2(0.95, 2.05);
        vec2 g = luv * sc + float(k) * vec2(0.37, 0.61);
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float rnd = hash21(id + float(k) * 19.0);
        if (rnd < 0.25 + cov * 0.55) {
          vec2 off = (vec2(hash21(id + 3.1), hash21(id + 7.7)) - 0.5) * 0.35;
          vec2 q = (f - off) * vec2(1.0, 1.35);
          float r = length(q) / (0.28 + 0.16 * rnd);
          // Smooth stacked plates profile in height
          float stack = 0.65 + 0.35 * cos(hf * PI * 3.0 - r * 1.4);
          float hProf = smoothstep(0.0, 0.35, hf) * smoothstep(1.0, 0.55, hf);
          float plate = smoothstep(1.0, 0.22, r + abs(hf - 0.48) * 0.75) * hProf * stack;
          lensSum = max(lensSum, plate);
        }
      }
      // Very silky subtle edge texture
      float silk = texture2D(uSpecial, uv * 0.5 + evo * 0.2).r;
      d = lensSum * (0.86 + 0.18 * silk);
    } else {
      // stratiformis / castellanus / floccus
      float macro = texture2D(uNoise, uv * 0.38 + evo * 0.4).a;
      vec2 puv = uv * 1.85;
      if (va > 2.5 && va < 3.5) puv.x *= 0.45; // undulatus
      if (va > 3.5) puv.y *= 0.48;             // radiatus
      float w1 = texture2D(uNoise, puv + evo).g;
      float w2 = texture2D(uNoise, puv * 2.3 - evo * 1.2).b;
      vec4 vol = billows(vec3(puv*1.75,hf*0.17)+vec3(evo,0.0));
      float cell = w1*0.63+w2*0.22+vol.g*0.15+(vol.r-0.5)*0.145;
      float wave = (va > 2.5 && va < 3.5) ? (0.55 + 0.45 * sin(uv.y * 10.0 + macro * 3.0)) : 1.0;
      float radB = (va > 3.5) ? (0.55 + 0.45 * sin(uv.x * 6.0 + macro * 2.0)) : 1.0;

      float hProf = smoothstep(0.0, 0.28, hf) * smoothstep(1.0, 0.58, hf);
      if (sp > 1.5 && sp < 2.5) {
        // castellanus: turrets rising from common base
        float tur = smoothstep(0.48, 0.85, w1);
        hProf = mix(smoothstep(0.0, 0.18, hf) * smoothstep(0.45, 0.2, hf),
                    smoothstep(0.0, 0.2, hf) * smoothstep(1.0, 0.45, hf), tur);
      } else if (sp > 2.5) {
        // floccus: ragged isolated tufts
        cell = smoothstep(0.42, 0.86, cell);
        macro *= 0.82;
      }

      float thresh = 0.68 - cov * 0.52;
      if (va > 0.5 && va < 1.5) thresh += 0.08; // perlucidus (crisp gaps)
      if (va > 1.5 && va < 2.5) thresh -= 0.14; // opacus
      d = smoothstep(thresh, thresh + 0.28, cell * (0.52 + 0.68 * macro) * wave * radB) * hProf;
      if (va > 1.5 && va < 2.5) d *= 1.55;
      else if (va < 0.5) d *= 0.72; // translucidus

      // Cavum (fallstreak hole)
      if (hasBit(uMidFeat, 4.0) > 0.5) {
        vec2 cCenter = vec2(6.0, -9.0) + wind * 6.0;
        float cd = length(xz - cCenter);
        float hole = smoothstep(2.6, 4.2, cd);
        float wisp = (1.0 - smoothstep(0.0, 2.2, cd)) * texture2D(uSpecial, xz * 0.35).r * 0.32;
        d = d * hole + wisp * (1.0 - hf);
      }
      virgaMask = ramp(0.24,0.55,cell*macro);
    }
  } else {
    // ALTOSTRATUS (As): striated/uniform grey-blue sheet
    float n1 = texture2D(uNoise, uv * 0.35 + evo * 0.25).r;
    float n2 = texture2D(uSpecial, uv * vec2(0.45, 0.9) - evo * 0.2).r;
    float wave = (va > 1.5) ? (0.72 + 0.28 * sin(uv.y * 5.0 + n1 * 3.0)) : 1.0;
    float sheet = mix(n1, n2, 0.35) * wave;
    float hProf = smoothstep(0.0, 0.22, hf) * smoothstep(1.0, 0.65, hf);
    float base = smoothstep(0.38 - cov * 0.36, 0.82 - cov * 0.22, sheet);
    d = (base+0.48*ramp(0.6,1.0,cov))*hProf*((va > 0.5 && va < 1.5) ? 2.8 : 0.96);
    virgaMask = smoothstep(0.45, 0.85, sheet);
  }

  // Mamma pouches on underside
  if (hasBit(uMidFeat, 2.0) > 0.5 && hf < 0.42) {
    float mp = texture2D(uSpecial, uv * 2.4).a;
    mammaOut = mp * (1.0 - hf / 0.42) * smoothstep(0.05, 0.35, d + 0.15);
    d += mammaOut * 0.65;
  }
  return max(0.0, d);
}

vec4 evalMidClouds(vec3 rd, vec3 skyCol, out float midTrans, out float asFrost, out float acCorona) {
  midTrans = 1.0; asFrost = 0.0; acCorona = 0.0;
  if (uMid.x < 0.5 || uMid.w < 0.01 || rd.y < 0.008) return vec4(0.0);

  float hBot = (uMid.x < 1.5) ? 3.5 : 3.2;
  float hTop = (uMid.x < 1.5) ? ((uMid.y > 1.5 && uMid.y < 2.5) ? 5.1 : 4.4) : 5.0;
  float t0 = raySphere(RE + 0.05, rd.y, RE + hBot);
  float t1 = raySphere(RE + 0.05, rd.y, RE + hTop);
  if (t0 < 0.0 || t1 < 0.0) return vec4(0.0);

  float gap = moonGapFactor(rd);
  float cosS = dot(rd, uSunDir);
  float phS = phaseCloud(cosS);
  float phM = phaseCloud(dot(rd, uMoonDir));
  vec3 sunT = getTrans(0.5 * (hBot + hTop), uSunDir.y);
  vec3 moonT = getTrans(0.5 * (hBot + hTop), uMoonDir.y);
  float dayF = smoothstep(-0.14, 0.25, uSunDir.y);
  vec3 ambTop = mix(vec3(0.004,0.009,0.018),vec3(0.40,0.54,0.76),dayF) + skyCol*0.12;
  vec3 ambBot = mix(vec3(0.003,0.006,0.012),vec3(0.17,0.205,0.30),dayF);
  // Warm sunset under-lighting
  float dusk = exp(-sq((uSunDir.y - 0.02) * 11.0));
  ambBot += vec3(0.21,0.067,0.035)*dusk*(0.4+0.6*sat(cosS*0.5+0.5));

  vec3 accum = vec3(0.0);
  float T = 1.0;
  float slices=uDetail<0.45 ? 5.0 : 7.0;
  float dt=min(t1-t0,14.0)/slices;
  float jit = fract(ign(gl_FragCoord.xy)+uJitter);
  float avgD = 0.0;

  for (int i = 0; i < 7; i++) {
    if(float(i)>=slices)break;
    float f=(float(i)+0.1+0.8*jit)/slices;
    float t = t0 + (t1 - t0) * f;
    vec3 p = rd * t;
    float mam, vm;
    float d = sampleMidDensity(p.xz, f, mam, vm) * gap;
    if (d > 0.005) {
      avgD += d;
      // 2-tap sun occlusion for distinct Ac shaded undersides & mamma relief
      float dummy1, dummy2;
      float dL1 = sampleMidDensity(p.xz + uSunDir.xz * 0.45, sat(f + max(0.08, uSunDir.y) * 0.45), dummy1, dummy2);
      float dL2 = sampleMidDensity(p.xz + uSunDir.xz * 1.15, sat(f + max(0.08, uSunDir.y) * 0.95), dummy1, dummy2);
      float odL = (dL1 * 0.6 + dL2 * 0.9) * 1.9 + mam * 0.85;
      float beer = exp(-odL);
      float powder = 1.0 - exp(-d * 3.2);
      float lightE = beer * mix(1.0, 0.55 + 0.9 * powder, 0.45);

      vec3 sunCol = vec3(1.55,1.50,1.41)*sunT*(0.94+1.19*phS)*lightE;
      sunCol += vec3(0.39,0.37,0.33)*sunT*exp(-odL*0.36);
      vec3 moonCol = vec3(0.07,0.09,0.12)*moonT*pow(uMoonFrac,1.3)*(0.33+phM)*exp(-odL*0.6);
      vec3 amb = mix(ambBot, ambTop, sat(f * 1.1 - mam * 0.5));
      // Altostratus cooler blue-grey tint
      if (uMid.x > 1.5) amb *= vec3(0.88, 0.93, 1.02);

      float sig = d*dt*(uMid.x > 1.5 ? 1.2 : 2.8);
      float a = 1.0 - exp(-sig);
      accum += T * a * (sunCol + moonCol + amb);
      T *= (1.0 - a);
      if (T < 0.03) break;
    }
  }

  // Mid-level virga hanging beneath base (evaporates before ground)
  if (hasBit(uMidFeat, 1.0) > 0.5 && rd.y > 0.015 && rd.y < 0.55) {
    float tv = raySphere(RE + 0.05, rd.y, RE + 2.4);
    if (tv > 0.0 && tv < 65.0) {
      vec3 pv = rd * tv;
      float m1, vm;
      sampleMidDensity(pv.xz - vec2(0.8, 0.2), 0.15, m1, vm);
      float str = texture2D(uSpecial, pv.xz * vec2(0.08, 0.26) + vec2(uTime * 0.0008, 0.0)).r;
      float vFade = smoothstep(0.03, 0.14, rd.y) * smoothstep(0.42, 0.16, rd.y);
      float va = vm * smoothstep(0.42, 0.85, str) * vFade * 0.26 * exp(-tv * 0.025);
      vec3 vCol = mix(ambBot, vec3(1.0, 0.86, 0.72) * sunT * 2.2, 0.45);
      accum += T * va * vCol;
      T *= (1.0 - va);
    }
  }

  if (hasBit(uMidFeat,16.0)>0.5) {
    vec2 scudUV=rd.xz*(0.052/max(0.016,rd.y))+vec2(0.0021,-0.0006)*uTime;
    vec4 lower=texture2D(uNoise,scudUV);
    float rag=ramp(0.505,0.70,0.46*lower.g+0.54*lower.r)*0.86*gap;
    accum=mix(accum,ambBot*0.65,rag);
    T*=1.0-rag;
  }
  float distFade = exp(-t0 * 0.0085) * smoothstep(0.008, 0.065, rd.y);
  float alpha = (1.0 - T) * mix(distFade,smoothstep(0.008,0.055,rd.y),uMid.x>1.5 ? 0.95 : 0.40)*ramp(0.0,0.2,uMid.w);
  midTrans = 1.0 - alpha;
  if (uMid.x > 1.5 && uMid.z < 0.5) asFrost = sat(alpha * 1.15);
  if (uMid.x < 1.5 && uMid.z < 0.5) acCorona = sat(avgD * 0.5) * (1.0 - alpha * 0.65);
  vec3 outCol = (1.0 - T > 0.001) ? accum / (1.0 - T) : vec3(0.0);
  outCol = mix(skyCol, outCol, 0.25 + 0.75 * distFade);
  return vec4(outCol, alpha);
}

// ---------------------------------------------------------------------------
// LOW & CONVECTIVE VOLUMETRIC CLOUDS (Ns, Sc, St, Cu, Cb) + HERO CB CELL
// ---------------------------------------------------------------------------
float sampleHeroCb(vec3 p, out float isAnvil, out float mam) {
  isAnvil = 0.0; mam = 0.0;
  if (uHero.x < 0.02) return 0.0;
  vec2 cPos = vec2(sin(uHero.y), -cos(uHero.y)) * uHero.z;
  vec2 d = p.xz - cPos;
  float h = .78+(p.y-.78)/(.21+.79*uGrowth);
  float shear=sin(uEvo*.0057);
  d+=vec2(.65*sin(h*.72+uEvo*.011),.4*cos(h*.81+uEvo*.008))*uGrowth*(1.-uGrowth)*3.;
  if (h < 0.55 || h > 11.8) return 0.0;

  // Anvil shear direction (drifts roughly ENE relative to cell)
  vec2 shearDir=normalize(vec2(.85+.36*shear,.35+.72*cos(uEvo*.004)));
  float hf = sat((h - 0.85) / 10.2);

  // Core convective tower (flat base at 0.85 km, boiling turret up to 10.5 km)
  float towerR = mix(4.35,3.2,hf)*(.66+.34*uGrowth) + 0.77*sin(hf*8.0+0.5+uEvo*0.012);
  // Multi-turret offset
  vec2 d1 = d - shearDir * hf * (2.2+1.45*shear);
  float r1 = length(d1) / towerR;
  vec2 d2 = d - vec2(-2.2, 1.4) - shearDir * hf * 1.4;
  float r2 = length(d2) / (towerR * 0.72);
  float rTower = min(r1, r2);
  float baseCut = smoothstep(0.78, 1.25, h);
  float topCut = ramp(10.9,9.4,h);
  float tower = smoothstep(1.12, 0.38, rTower) * baseCut * topCut;

  // Anvil (incus): huge spreading cap between 7.8 and 11.2 km
  float hasIncus = uLow.x>4.5 ? hasBit(uLowFeat,128.0) : 0.0;
  float anvil = 0.0;
  if (hasIncus > 0.05 && h > 6.8) {
    vec2 da = d - shearDir * 5.2;
    // Elongated along shear
    float along = dot(da, shearDir);
    float across = dot(da, vec2(-shearDir.y, shearDir.x));
    float aRad = length(vec2(along / (4.0+8.5*uGrowth+1.5*shear), across / (4.2+3.0*uGrowth)));
    float aH = smoothstep(6.9, 8.8, h) * smoothstep(11.3, 9.8, h);
    anvil = smoothstep(1.08, 0.25, aRad) * aH * hasIncus*ramp(.54,.98,uGrowth);
    isAnvil = anvil;
  }

  // Arcus (low dramatic shelf cloud roll on leading edge)
  float arcus = 0.0;
  if (hasBit(uLowFeat, 256.0) > 0.5 && h < 1.9) {
    vec2 toObs = normalize(-cPos);
    float front = dot(d, toObs) - 3.6;
    float side = dot(d, vec2(-toObs.y, toObs.x));
    float arcR = length(vec2(front / 1.4, (h - 0.95) / 0.42));
    arcus = smoothstep(1.0, 0.2, arcR) * smoothstep(8.5, 2.5, abs(side)) * 0.9;
  }

  float raw = max(max(tower, anvil), arcus);
  if (raw < 0.02) return 0.0;

  // Cauliflower billow erosion (smoother/fibrous on anvil for capillatus)
  vec3 field = vec3(d*0.058,h*0.06) + vec3(0.00033,0.00006,-0.00068)*uEvo;
  vec4 n = billows(field);
  float fib = texture2D(uSpecial,p.xz*vec2(0.06,0.16)+vec2(uTime*0.00055)).r;
  float billow = mix(n.g*0.56+n.r*0.44,fib*0.6+n.r*0.4,sat(isAnvil*1.1+h*0.04*uLow.y));
  float dens = ramp(0.18,0.66,raw + (billow-.54)*0.95 + (n.b-.5)*0.21);

  // Mammatus under anvil
  if (hasBit(uLowFeat, 2.0) > 0.5 && h > 6.6 && h < 8.4 && isAnvil > 0.15) {
    float mp = texture2D(uSpecial,p.xz*0.137+uTime*0.00046).a;
    mam = mp*ramp(8.45,7.2,h)*ramp(0.1,0.42,isAnvil);
    dens += mam*1.32;
  }
  return dens * uHero.x * 1.45;
}

float sampleLowField(vec3 p, out float mam) {
  mam = 0.0;
  float type = uLow.x, sp = uLow.y, va = uLow.z, cov = uLow.w;
  if (type < 0.5 || cov < 0.01) return 0.0;

  float h = p.y;
  vec2 wind = vec2(0.00082, 0.00036)*uTime;
  vec2 evo = vec2(uEvo*0.00047,-uEvo*0.00036);
  vec2 uv = p.xz * 0.095 + wind;

  if (type < 1.5) {
    // NIMBOSTRATUS (Ns): 0.55..4.2 km, dense diffuse dark deck
    if (h < 0.35 || h > 4.4) return 0.0;
    float hf = sat((h - 0.55) / 3.6);
    float n1 = texture2D(uNoise, uv * 0.42 + evo * 0.3).r;
    float n2 = texture2D(uNoise, uv * 1.1 - evo * 0.5).g;
    float base = smoothstep(0.0, 0.28 + 0.18 * n2, hf) * smoothstep(1.0, 0.7, hf);
    float d = ramp(0.47-cov*0.31,0.8-cov*0.29,n1*0.65+n2*0.35)*base*1.43;
    d += 0.55*base*ramp(0.65,0.96,cov);
    // Pannus: ragged fast-moving low scud below main deck
    if (hasBit(uLowFeat, 16.0) > 0.5 && h < 0.95) {
      vec2 puv = p.xz * 0.22 + wind * 2.4 + evo;
      float sc = texture2D(uNoise, puv).g * texture2D(uNoise, puv * 0.5).a;
      float pf = smoothstep(0.32, 0.52, h) * smoothstep(0.92, 0.62, h);
      d = max(d, smoothstep(0.34, 0.62, sc) * pf * 0.95);
    }
    return d;
  } else if (type < 2.5) {
    // STRATOCUMULUS (Sc): 0.85..2.15 km, broad lumpy rolls/patches
    if (h < 0.65 || h > 2.45) return 0.0;
    float hf = sat((h - 0.85) / 1.3);
    vec2 suv = uv * 0.85;
    if (va > 2.5) suv.x *= 0.45; // undulatus
    float macro = texture2D(uNoise, uv * 0.32 + evo * 0.35).a;
    vec4 vol = billows(vec3(suv+evo*0.7,h*0.14+uEvo*0.0004));
    float w = vol.g*0.72+texture2D(uNoise,suv).g*0.28;
    float det = vol.b*0.46+vol.r*0.54;
    float wave = (va > 2.5) ? (0.58 + 0.42 * sin(uv.y * 5.2 + macro * 2.5)) : 1.0;

    if (sp > 0.5 && sp < 1.5) {
      // Sc lenticularis: smooth broad low wave lenses
      vec2 g = p.xz * vec2(0.04, 0.09) + wind * 0.15;
      vec2 f = fract(g) - 0.5;
      float rnd = hash21(floor(g));
      if (rnd > cov * 0.8) return 0.0;
      float r = length(f) / 0.38;
      return smoothstep(1.0, 0.25, r + abs(hf - 0.5) * 0.8) * smoothstep(0.0, 0.3, hf) * smoothstep(1.0, 0.6, hf) * 1.1;
    }

    // Asperitas: dramatic chaotic undulating wave underside
    float baseShift = 0.0;
    if (hasBit(uLowFeat, 32.0) > 0.5) {
      float asp = texture2D(uSpecial, uv * 0.9 + evo * 0.4).b;
      baseShift = (asp - 0.5) * 0.52;
      mam = (1.0 - asp) * (1.0 - hf) * 0.65;
    }
    baseShift += (vol.r-0.5)*0.40;
    float hProf = ramp(baseShift,0.19+baseShift,(h-0.85)/1.3)*ramp(1.0,0.62,hf);
    if (sp > 1.5) {
      // castellanus
      hProf = mix(hProf, smoothstep(0.0, 0.2, hf) * smoothstep(1.15, 0.45, hf), smoothstep(0.5, 0.85, w));
    }
    float thresh = 0.56 - cov * 0.44;
    if (va < 0.5) thresh += 0.06; // perlucidus (clear breaks)
    if (va > 1.5 && va < 2.5) thresh -= 0.14; // opacus
    float d = ramp(thresh,thresh+0.23,(w*0.66+det*0.34)*(0.52+0.65*macro)*wave)*hProf;
    if (va > 0.5 && va < 1.5) d *= 0.65; // translucidus
    if (va > 1.5 && va < 2.5) d *= 1.35;
    if (hasBit(uLowFeat, 2.0) > 0.5 && hf < 0.38) {
      float mp = texture2D(uSpecial, uv * 1.9).a;
      mam = max(mam, mp * (1.0 - hf / 0.38));
      d += mam * 0.55 * smoothstep(0.05, 0.3, d + 0.1);
    }
    return d;
  } else if (type < 3.5) {
    // STRATUS (St): 0.16..0.78 km, very low blanket/fractus
    if (h < 0.10 || h > 0.90) return 0.0;
    float hf = sat((h - 0.16) / 0.62);
    float n1 = texture2D(uNoise, uv * 0.55 + evo * 0.3).r;
    float n2 = texture2D(uNoise, uv * 1.5 - evo * 0.4).g;
    float wave = (va > 1.5) ? (0.72 + 0.28 * sin(uv.y * 4.5 + n1 * 2.0)) : 1.0;
    float hProf = smoothstep(0.0, 0.32, hf) * smoothstep(1.0, 0.62, hf);
    if (sp > 0.5) {
      // fractus: torn ragged mist shreds
      return smoothstep(0.58 - cov * 0.38, 0.85, n2 * (0.5 + 0.7 * n1)) * hProf * 0.85;
    }
    float d = smoothstep(0.30 - cov * 0.28, 0.72 - cov * 0.18, (n1 * 0.72 + n2 * 0.28) * wave) * hProf;
    return d*((va > 0.5 && va < 1.5) ? 0.40 : 1.48)+0.22*ramp(0.68,0.96,cov)*hProf;
  } else if (type < 4.5) {
    // CUMULUS (Cu): flat base, billowy cauliflower tops
    float hTop = (sp < 0.5) ? 1.55 : ((sp < 1.5) ? 2.65 : ((sp < 2.5) ? 5.2 : 1.65));
    if (h < 0.82 || h > hTop + 0.35) return 0.0;
    float hf = sat((h - 0.88) / (hTop - 0.88));
    vec2 cuv = uv * ((sp > 1.5 && sp < 2.5) ? 0.68 : 0.92);
    float street = va>0.5 ? 0.13*sin(cuv.y*18.0)-0.025 : 0.0;
    float macro = texture2D(uNoise,cuv*0.55+evo*0.25).a;
    float life = 0.053*sin(uEvo*0.021+macro*11.0);
    vec4 vol = billows(vec3(cuv-hf*vec2(0.018,0.007),h*0.106-uEvo*0.00047));
    float w = texture2D(uNoise,cuv*0.84+evo*0.35).g;
    float det = vol.b;
    float base = ramp(0.0,0.08,hf);
    float dome = ramp(1.0,0.82,hf);
    float shape = 0.19*macro+0.27*w+0.22*vol.r+0.32*vol.g+0.14*(det-0.5)+street+life;
    float thresh = 0.65-cov*0.48+hf*hf*(sp<0.5 ? 0.28 : 0.17);
    if (sp > 2.5) {
      // fractus: ragged shredded edges
      base = smoothstep(0.0, 0.35, hf);
      thresh += (det - 0.5) * 0.28;
    }
    float d = ramp(thresh,thresh+0.138,shape)*base*dome;
    // Pileus: smooth silky cap right over congestus tops
    if (hasBit(uLowFeat, 64.0) > 0.5 && sp > 1.5 && sp < 2.5 && hf > 0.78) {
      float cap = smoothstep(0.58, 0.78, w * macro * 1.35) * exp(-sq((hf - 0.94) * 14.0));
      d = max(d, cap * 0.42);
    }
    return d * 1.35;
  } else {
    // CUMULONIMBUS background scattered towers (paired with hero Cb cell)
    if (h < 0.80 || h > 5.8) return 0.0;
    float hf = sat((h - 0.85) / 4.8);
    float macro = texture2D(uNoise, uv * 0.30 + evo * 0.3).a;
    vec4 vol = billows(vec3(uv*0.71+evo*0.35, h*0.08-uEvo*0.00027));
    float w = mix(texture2D(uNoise,uv*0.82+evo*0.5).g,vol.g,0.51);
    float det = vol.b;
    float base = smoothstep(0.0, 0.12, hf);
    float dome = smoothstep(1.0, 0.3, hf);
    float thresh = 0.78-cov*0.37+hf*0.14;
    float d = ramp(thresh,thresh+0.16,w*0.59+macro*0.48+(det-0.5)*0.15)*base*dome;
    if (hasBit(uLowFeat, 16.0) > 0.5 && h < 1.05) {
      vec2 puv = p.xz * 0.22 + wind * 2.2;
      float sc = texture2D(uNoise, puv).g;
      d = max(d, smoothstep(0.58, 0.82, sc) * smoothstep(0.45, 0.7, h) * smoothstep(1.05, 0.78, h) * 0.65);
    }
    return d * 1.15;
  }
}

float sampleLowTotal(vec3 p, out float mam) {
  float m1 = 0.0, m2 = 0.0, anv = 0.0;
  float d = sampleLowField(p, m1);
  if (uHero.x > 0.02) {
    float dh = sampleHeroCb(p, anv, m2);
    if (dh > d) { d = dh; m1 = m2; } else { m1 = max(m1, m2); }
  }
  mam = m1;
  return d;
}

vec4 evalLowClouds(vec3 rd, vec3 skyCol, out float lowTrans) {
  lowTrans = 1.0;
  bool hasField = (uLow.x > 0.5 && uLow.w > 0.01);
  bool hasHero = (uHero.x > 0.02);
  if ((!hasField && !hasHero) || rd.y < -0.005) return vec4(0.0);

  float hMin = 0.75, hMax = 2.6;
  if (uLow.x > 0.5 && uLow.x < 1.5) { hMin = 0.32; hMax = 4.2; }
  else if (uLow.x > 1.5 && uLow.x < 2.5) { hMin = 0.65; hMax = 2.4; }
  else if (uLow.x > 2.5 && uLow.x < 3.5) { hMin = 0.12; hMax = 0.88; }
  else if (uLow.x > 3.5 && uLow.x < 4.5) { hMin = 0.82; hMax = (uLow.y > 1.5 && uLow.y < 2.5) ? 5.4 : 2.8; }
  else if (uLow.x > 4.5) { hMin = 0.55; hMax = 11.4; }
  if (hasHero) { hMin = min(hMin, 0.55); hMax = max(hMax, 11.4); }

  float rdy = max(rd.y, 0.006);
  float t0 = raySphere(RE + 0.05, rdy, RE + hMin);
  float t1 = raySphere(RE + 0.05, rdy, RE + hMax);
  if (t0 < 0.0) return vec4(0.0);
  t0 = max(0.0, t0);
  float maxDist = (hasHero || uLow.x > 4.5) ? 56.0 : 38.0;
  t1 = min(t1, t0 + maxDist);
  if (t1 <= t0) return vec4(0.0);

  float gap = moonGapFactor(rd);
  float cosS = dot(rd, uSunDir);
  float phS = phaseCloud(cosS);
  float phM = phaseCloud(dot(rd, uMoonDir));
  float dayF = ramp(-0.12,0.24,uSunDir.y);
  float dusk = exp(-sq((uSunDir.y - 0.015) * 11.0));

  vec3 ambTop = mix(vec3(0.004,0.009,0.024),vec3(0.48,0.60,0.81),dayF)+skyCol*0.076;
  vec3 ambBot = mix(vec3(0.001,0.003,0.008),vec3(0.145,0.185,0.26),dayF);
  // Darker moody base for Ns and Cb
  if ((uLow.x > 0.5 && uLow.x < 1.5) || uLow.x > 4.5) {
    ambBot *= 0.62;
    ambTop *= 0.78;
  }
  // Golden-rose sunset under-bounce onto bases & mammatus
  ambBot += vec3(0.14,0.058,0.043)*dusk*(0.42+0.58*sat(cosS*0.5+0.5));
  ambTop += vec3(0.001,0.026,0.021)*uAurora;
  // Ground snow bounces bright cool light onto cloud undersides!
  ambBot += vec3(0.18, 0.22, 0.28) * uGround.y * dayF;

  vec3 accum = vec3(0.0);
  float T = 1.0;
  float jit = fract(ign(gl_FragCoord.xy)+uJitter);
  float samples=uDetail<0.45 ? 16.0 : (uDetail<0.75 ? 22.0 : 28.0);
  float span = t1 - t0;

  for (int i=0;i<28;i++) {
    if(float(i)>=samples)break;
    float fi=(float(i)+0.02+0.96*jit)/samples;
    // Slightly stretched spacing for crisp nearby clouds & long Cb reach
    float t = t0 + span * (0.45 * fi + 0.55 * fi * fi);
    float dt=span*(0.45+1.1*fi)/samples;

    vec3 p = vec3(rd.x, rdy, rd.z) * t;
    // Account for Earth curvature height
    p.y = length(vec3(p.x, RE + 0.05 + p.y, p.z)) - RE;

    float mam;
    float d = sampleLowTotal(p,mam)*gap;
    if (d>0.005) {
      vec4 erosion = billows(p.xzy*0.46+vec3(uTime*0.0038,uTime*0.0016,-uEvo*0.0017));
      float detail = 0.59*erosion.b + 0.41*erosion.a;
      float edge = 1.0-ramp(0.15,0.92,d);
      d = max(0.0,d+((detail-0.57)*0.63*edge+(erosion.r-0.5)*0.17)*ramp(0.0,0.13,d));
    }
    if (d > 0.008) {
      // The short path integrates the same extent in fewer samples.
      float dm;
      float odL = 0.0;
      vec3 sStep = mix(uSunDir,uMoonDir,uNight);
      sStep.y = max(sStep.y,-0.06);
      float spacing = uLow.x>2.5 && uLow.x<3.5 ? 0.45 : 1.0;
      if(uDetail<0.45){
        odL=0.53*sampleLowTotal(p+sStep*(0.19*spacing),dm);
        odL+=2.08*sampleLowTotal(p+sStep*(1.34*spacing),dm);
      }else{
        for(int j=0; j<4; j++) {
          float off = 0.093*exp2(1.56*float(j));
          odL += sampleLowTotal(p+sStep*off*spacing,dm)*(off*0.68+0.11);
        }
      }
      odL += mam*0.57+d*0.09;

      vec3 sunT = getTrans(clamp(p.y,0.1,12.0),uSunDir.y+dot(p.xz,uSunDir.xz)/RE);
      float beer = exp(-odL*2.38);
      float beerMS = exp(-odL*0.59);
      // Schneider Beer-Powder for lush fluffy dark-edge vs bright-rim contrast
      float powder = 1.0 - exp(-d * 2.6);
      float bp = mix(1.0, 0.45 + 1.05 * powder, sat(0.65 - cosS * 0.4));

      float rim = pow(abs(sat(cosS)),8.0)*(1.0-ramp(0.06,0.91,d));
      vec3 sunLit = vec3(1.13,1.066,1.01)*sunT*(beer*bp*(1.15+1.9*phS+rim)+beerMS*0.46);

      // Moonlight lighting (top-lit clouds when Moon is above!)
      vec3 moonT = getTrans(clamp(p.y, 0.1, 12.0), uMoonDir.y);
      vec3 moonLit = vec3(0.065,0.084,0.125)*moonT*pow(uMoonFrac,1.3)*beerMS*(0.35+phM);

      float hf = sat((p.y - hMin) / max(0.4, hMax - hMin));
      vec3 amb = mix(ambBot,ambTop,sat(hf*0.95-mam*0.45))*(1.0-0.38*sat(odL*0.84));
      // Warm rim on mammatus when sun is low
      amb += vec3(0.4,0.15,0.057)*dusk*mam*(0.4+0.6*sat(cosS*0.5+0.5));

      vec3 sampleCol = sunLit + moonLit + amb;
      // Aerial perspective inside the raymarch so distant Cb & clouds feel far away!
      float fog = 1.0-exp(-t*(0.008+0.007*uTurb));
      sampleCol = mix(sampleCol,skyCol,fog*0.73);

      float ext = (uLow.x>2.5 && uLow.x<3.5) ? 8.0 : (uLow.x>4.5 ? 2.35 : 3.5);
      float a = 1.0 - exp(-d * dt * ext);
      accum += T * a * sampleCol;
      T *= (1.0 - a);
      if (T < 0.008) break;
    }
  }

  // Low-level virga (when feature enabled & no full rain curtain)
  if (hasBit(uLowFeat, 1.0) > 0.5 && rd.y > 0.01 && rd.y < 0.35) {
    float tv = 0.72 / max(0.03, rd.y);
    if (tv < 32.0) {
      vec2 vxz = rd.xz * tv;
      float str = texture2D(uSpecial, vxz * vec2(0.12, 0.42) + vec2(uTime * 0.006, 0.0)).r;
      float m = texture2D(uNoise, vxz * 0.08).a;
      float vf = smoothstep(0.02, 0.08, rd.y) * smoothstep(0.28, 0.10, rd.y);
      float va = smoothstep(0.45, 0.85, str * m * 1.4) * vf * 0.30 * exp(-tv * 0.04);
      vec3 vCol = mix(ambBot, vec3(1.0, 0.82, 0.65) * getTrans(1.0, uSunDir.y) * 2.5, 0.45);
      accum += T * va * vCol;
      T *= (1.0 - va);
    }
  }

  float horizMask = smoothstep(-0.005, 0.035, rd.y);
  float alpha = (1.0-T)*horizMask*ramp(0.0,0.18,max(uLow.w,uHero.x));
  lowTrans = 1.0 - alpha;
  vec3 outCol = (1.0 - T > 0.001) ? accum / (1.0 - T) : vec3(0.0);
  return vec4(outCol, alpha);
}

void main() {
  vec3 rd = worldRay(vUv);
  if (rd.y < 0.0 && hasWater(rd)) rd.y = -rd.y;
  if (rd.y < -0.02) { gl_FragColor=vec4(0.0); return; }
  vec3 sky = clearSky(vec3(rd.x,0.026,rd.z));
  float cs, mt, frost, corona, lt;
  vec4 hi = evalHighClouds(rd,sky,cs);
  vec4 mid = evalMidClouds(rd,sky,mt,frost,corona);
  vec4 lo = evalLowClouds(rd,sky,lt);
  vec3 light = (hi.rgb*hi.a*mt + mid.rgb*mid.a)*lt + lo.rgb*lo.a;
  float coverage = sat(1.0-(1.0-hi.a)*mt*lt);
  vec4 current = vec4(packLight(light),coverage);
  vec4 last = texture2D(uCloudLayer,vUv);
  gl_FragColor = mix(current,last,uHistory*(1.0-0.46*ramp(0.38,0.99,abs(current.a-last.a))));
}
`;

const CUMULUS_GLSL = `
// The first component of each bank is a soft boundary, not a fixed alpha mask.
// Rising air, shear and fine erosion can open holes inside that boundary.
vec4 fairBank(vec2 ray, float row, float span, float size, float frequency, vec3 lighting) {
  float time=(uEvo-18.0)*0.006;
  float drift=(uTime-42.0)*0.000246*size;
  vec2 p=ray-vec2(drift,0.0);
  vec2 flow=p*frequency+vec2(0.07+row,0.39-row);
  vec4 air=texture2D(uNoise,flow+time*vec2(0.11,-0.18));
  vec4 curl=texture2D(uNoise,flow*3.0+air.ar*0.29-time*vec2(0.21,0.36));
  vec4 tufts=texture2D(uNoise,flow*9.0+curl.ra*0.24+time*vec2(0.19,-0.41));
  vec4 fringe=tufts;
  if (uDetail>0.45 && size>0.3) fringe=texture2D(uNoise,flow*29.0+tufts.ag*0.23-time*vec2(0.32,0.28));
  float thermal=sin(1.13*time)*sin(20.0*PI*p.x+time*1.8+air.r*1.54);
  vec2 warp=(air.ra-0.5)*vec2(5.2,3.6)+(curl.ar-0.5)*2.13+(tufts.rg-0.5)*0.84+(fringe.ga-0.5)*0.29;
  warp.y-=2.53*thermal*ramp(0.032*size,0.082*size,p.y);
  p+=warp*(size/360.0);
  p.x-=p.y*0.038*sin(3.1*air.a+time*1.4);
  vec2 uv=vec2(p.x,row+clamp(4.0*p.y,0.0008,span-0.0008));
  vec4 bank=texture2D(uCloudLayer,uv);
  if (bank.r<0.005) return vec4(0.0);

  float rise=bank.a;
  float lift=(air.r-0.5)*0.38+(curl.g-0.53)*0.45+thermal*0.14;
  float vapor=(tufts.g-0.52)*0.41+(fringe.b-0.53)*0.24;
  float sd=bank.r-0.5+lift+vapor+(uLow.w-0.50)*0.89;
  float thick=ramp(-0.21+0.10*rise,0.34-0.17*rise,sd);
  float veil=ramp(-0.54,-0.12,sd)*ramp(0.22,0.71,tufts.r+vapor);
  float alpha=max(thick,0.59*veil)*ramp(0.0,0.16,bank.r)*ramp(0.0,0.20,uLow.w);
  float side=mix(bank.g,bank.b,lighting.x);
  float folds=(curl.r-0.5)*0.22+(tufts.g-0.5)*0.12+(fringe.r-0.5)*0.08;
  float edge=1.0-ramp(-0.03,0.44,sd);
  float sunward=ramp(0.65,1.0,lighting.y);
  float sun=sat(0.87*side+0.28*rise+folds+0.085-0.14*lighting.y);
  sun*=0.51+0.49*ramp(-0.14,0.65,rise);
  sun+=edge*(0.14+0.29*sunward);
  float radiant=0.12*sun+0.94*sun*sun;
  float scatter=lighting.z;
  vec3 bounce=mix(vec3(0.20,0.292,0.435),vec3(0.33,0.41,0.54),rise);
  bounce*=0.89+0.2*side+0.39*folds;
  vec3 ambient=mix(vec3(0.0019,0.004,0.009)*(0.74+1.1*rise),bounce,scatter);
  vec3 key=getTrans(1.05+rise*1.92,uSunDir.y)*vec3(1.31,1.278,1.25);
  key*=1.0+1.65*(1.0-uFair);
  ambient+=vec3(0.26,0.068,0.027)*exp(-sq((uSunDir.y+0.014)*17.0))*(0.3+0.7*rise);
  key+=vec3(0.069,0.10,0.145)*getTrans(1.8,uMoonDir.y)*uNight*pow(uMoonFrac,1.42);
  vec3 cloud=ambient+key*radiant;
  return vec4(cloud,alpha*(0.63+0.37*sqrt(size)));
}

vec4 fairClouds(vec3 rd) {
  if(rd.y<0.001) return vec4(0.0);
  float angle=atan(rd.x,-rd.z+0.0000001);
  vec2 ray=vec2(0.75+angle/(2.0*PI),asin(clamp(rd.y,0.0,1.0))/(2.0*PI));
  vec3 source=mix(uSunDir,uMoonDir,uNight);
  float side=dot(vec2(cos(angle),sin(angle)),source.xz);
  vec3 lighting=vec3(sat(0.5+side),dot(rd,source),ramp(-0.12,0.23,uSunDir.y));
  vec4 c=vec4(0.0);
  if(ray.y>0.019 && ray.y<0.15625) c=fairBank(ray,0.0,0.625,1.0,8.0,lighting);
  c.rgb*=c.a;
  if(ray.y<0.0625 && c.a<0.999){
    vec4 m=fairBank(ray,0.625,0.25,0.46,18.0,lighting);
    c+=vec4(m.rgb,1.0)*m.a*(1.0-c.a);
  }
  if(ray.y<0.03125 && c.a<0.999){
    vec4 f=fairBank(ray,0.875,0.125,0.215,36.0,lighting);
    c+=vec4(f.rgb,1.0)*f.a*(1.0-c.a);
  }
  // Look through the top of the layer without a polar seam.
  if(rd.y>0.635){
    vec2 p=rd.xz/rd.y*0.21+uTime*vec2(-0.00019,0.0013);
    vec4 field=texture2D(uNoise,p);
    vec4 detail=texture2D(uNoise,p*4.0+0.19*field.ra-vec2(uEvo*0.001));
    float cotton=ramp(0.804-0.32*uLow.w,0.88,0.43*field.r+0.36*field.g+0.21*detail.g);
    vec3 col=vec3(0.007,0.01,0.018)+lighting.z*vec3(0.47,0.59,0.72)*(0.7+0.52*detail.g);
    c+=vec4(col,1.0)*(1.0-c.a)*cotton*ramp(0.635,0.91,rd.y)*ramp(0.0,0.36,uLow.w);
  }
  return c*ramp(0.001,0.044,rd.y);
}

vec3 maritimeSky(vec3 sky,vec3 rd) {
  float h=max(0.0,rd.y);
  float mist=exp(-4.10*h/(0.79+0.27*uTurb));
  vec3 clear=vec3(0.043,0.346,0.671)+vec3(0.77,0.485,0.198)*mist+vec3(0.019,0.133,0.16)*(1.0-h);
  float angle=0.5+0.5*dot(uSunDir,rd);
  float scattered=pow(sat(angle),5.5);
  clear+=vec3(0.21,0.142,0.046)*scattered;
  clear=mix(clear,vec3(0.78,0.85,0.91),0.54*ramp(0.85,3.5,uTurb));
  return mix(sky,mix(pow(clear,vec3(2.2)),min(sky,vec3(1.1)),0.06+0.35*scattered),uFair);
}
`;

const FRAG_SRC = COMMON_GLSL + ORBS_GLSL + CUMULUS_GLSL + `
// ---------------------------------------------------------------------------
// DISTANT 3D PRECIPITATION CURTAINS (rain shafts, snow veil, hail core)
// ---------------------------------------------------------------------------
vec4 evalPrecipCurtain(vec3 rd, vec3 skyCol, out float curtainDist) {
  curtainDist = 999.0;
  float pType = uPrecip.x;
  float pInt = uPrecip.y * ((uPrecip.z > 0.5) ? uShowerPulse : 1.0);
  // Also show subtle curtain if praecipitatio feature is active on cloud with no precip selected
  float featPraec = max(hasBit(uLowFeat, 8.0), hasBit(uMidFeat, 8.0));
  if (pType < 0.5 && featPraec > 0.5) { pType = 1.0; pInt = 0.42; }
  if (pType < 0.5 || (pType > 9.5 && pType < 10.5) || pInt < 0.02) return vec4(0.0); // skip none & diamond dust
  if (rd.y < -0.06 || rd.y > 0.42) return vec4(0.0);

  float az = atan(rd.x, -rd.z); // compass-like [-PI, PI]
  float isShower = uPrecip.z;
  float distMode = uPrecip.w; // 0 far, 1 mid, 2 here

  float distKm = (distMode < 0.5) ? 19.0 : ((distMode < 1.5) ? 6.5 : 1.8);
  curtainDist = distKm;
  float topY = (distMode < 0.5) ? 0.14 : ((distMode < 1.5) ? 0.24 : 0.38);
  float vMask = smoothstep(topY, topY * 0.35, rd.y) * smoothstep(-0.06, 0.01, rd.y);

  // Slanted falling streaks (integer repeat in az for seamless 360°)
  float slant = (pType > 2.5 && pType < 4.5) ? 0.35 : 0.16; // snow slants more
  float fallSpd = (pType > 2.5 && pType < 4.5) ? 0.009 : 0.032;
  float azU = az / (2.0 * PI);
  vec2 sUv = vec2(azU*8.0+rd.y*slant*2.0+uTime*0.00075,rd.y*1.4+uMotion*fallSpd);
  float streak = texture2D(uSpecial, vec2(sUv.y * 0.45, sUv.x)).r;
  float streak2 = texture2D(uSpecial, vec2(sUv.y * 0.85 + 0.37, sUv.x * 2.0 + 0.19)).r;
  float tex = streak * 0.65 + streak2 * 0.35;

  float azMask = 1.0;
  if (isShower > 0.5) {
    // Localized convective shafts anchored in world azimuth (never glued to camera)
    float heroAz = uHero.y;
    float da1 = atan(sin(az - heroAz), cos(az - heroAz));
    float w1 = (distMode < 0.5) ? 0.22 : ((distMode < 1.5) ? 0.45 : 1.4);
    float s1 = exp(-sq(da1 / w1));
    float da2 = atan(sin(az - (heroAz + 1.15)), cos(az - (heroAz + 1.15)));
    float s2 = 0.55 * exp(-sq(da2 / (w1 * 0.72)));
    azMask = sat(s1 + s2);
    if (distMode > 1.5) azMask = mix(0.65, 1.0, azMask);
  } else {
    // Continuous: broad horizon-filling curtain with gentle variation
    float broad = 0.72 + 0.28 * sin(az * 2.0 + uTime * 0.01);
    azMask = broad;
  }

  // Distinct color/opacity per hydrometeor family
  vec3 sunT = getTrans(0.8, uSunDir.y);
  float dayF = smoothstep(-0.14, 0.25, uSunDir.y);
  float cosS = dot(rd, uSunDir);
  float fwd = pow(sat(cosS * 0.5 + 0.5), 3.0);
  vec3 baseCol = mix(vec3(0.02, 0.03, 0.05), vec3(0.34, 0.38, 0.45), dayF);
  float densityK = 0.65;

  if ((pType > 1.5 && pType < 2.5) || pType > 12.5) {
    // Drizzle / freezing drizzle: very soft uniform mist
    tex = mix(0.65, tex, 0.25);
    baseCol = mix(vec3(0.025, 0.03, 0.045), vec3(0.52, 0.56, 0.61), dayF);
    densityK = 0.78;
  } else if (pType > 2.5 && pType < 5.5) {
    // Snow / snow grains / snow pellets: bright milky diffuse veil
    tex = mix(0.6, tex, 0.35);
    baseCol = mix(vec3(0.03, 0.04, 0.065), vec3(0.72, 0.77, 0.84), dayF);
    densityK = 0.72;
  } else if (pType > 5.5 && pType < 8.5) {
    // Hail variants: dense shaft with subtle cool greenish-slate core
    baseCol = mix(vec3(0.02, 0.035, 0.045), vec3(0.42, 0.50, 0.48), dayF);
    densityK = (pType > 7.5) ? 0.98 : 0.82;
  } else if (pType > 10.5 && pType < 11.5) {
    // Rain/snow mix
    baseCol = mix(vec3(0.025, 0.035, 0.055), vec3(0.52, 0.57, 0.64), dayF);
    densityK = 0.74;
  }

  // Golden sunlit shower shaft ("L'averse dorée") when sun is low & not blocked
  float lowSun = exp(-sq((uSunDir.y - 0.05) * 8.5));
  vec3 sunGlow = sunT * vec3(1.15, 0.82, 0.54) * (0.55 + 2.2 * fwd + 0.85 * lowSun) * (isShower > 0.5 ? 1.35 : 0.35);
  vec3 col = baseCol + sunGlow * mix(0.13,0.29,lowSun);

  // Aerial perspective for distant curtain
  float fog = 1.0 - exp(-distKm * (0.028 + 0.015 * uTurb));
  col = mix(col, skyCol, fog * 0.68);

  float alpha = sat(pInt * densityK * vMask * azMask * (0.48 + 0.65 * tex));
  return vec4(col, alpha);
}

// ---------------------------------------------------------------------------
// OPTICAL PHENOMENA (22° Halo, Parhelia, Sun Pillar, Corona, Rainbow)
// ---------------------------------------------------------------------------
vec3 evalOptics(vec3 rd, float csHalo, float acCorona, float cloudVis) {
  vec3 col = vec3(0.0);
  float isDD = (uPrecip.x > 9.5 && uPrecip.x < 10.5) ? uPrecip.y : 0.0;
  float haloStr = max(csHalo * 0.95, isDD * 1.15);

  if (haloStr > 0.02 && uSunDir.y > -0.02) {
    float ang = acos(clamp(dot(rd, uSunDir), -1.0, 1.0));
    float a22 = 0.384; // 22 deg in rad
    // Slight chromatic dispersion: red inside, blue outside
    float hr = exp(-sq((ang - (a22 - 0.008)) * 42.0));
    float hg = exp(-sq((ang - a22) * 38.0));
    float hb = exp(-sq((ang - (a22 + 0.010)) * 34.0));
    vec3 sT = getTrans(6.0, uSunDir.y);
    col += vec3(hr * 1.15, hg * 1.0, hb * 0.92) * sT * haloStr * 0.38 * smoothstep(-0.02, 0.08, rd.y);

    // Parhelia (sun dogs) + vertical sun pillar in diamond dust
    if (isDD > 0.05) {
      float sameAlt = exp(-sq((rd.y - uSunDir.y) * 26.0));
      float dog = (hr * 1.2 + hg + hb * 0.8) * sameAlt;
      col += vec3(1.18, 0.96, 0.78) * sT * dog * isDD * 0.95;
      // Sun pillar
      vec2 hRd = normalize(rd.xz + vec2(1e-5));
      vec2 hSu = normalize(uSunDir.xz + vec2(1e-5));
      float dAz = abs(acos(clamp(dot(hRd, hSu), -1.0, 1.0)));
      float pillar = exp(-dAz * dAz * 2600.0) * exp(-abs(rd.y - uSunDir.y) * 7.5);
      col += vec3(1.08, 0.92, 0.74) * sT * pillar * isDD * 1.15;
    }
  }

  // Lunar 22° halo in Cs at night
  if (csHalo > 0.05 && uMoonDir.y > 0.04 && uMoonFrac > 0.25 && uSunDir.y < -0.05) {
    float angM = acos(clamp(dot(rd, uMoonDir), -1.0, 1.0));
    float hm = exp(-sq((angM - 0.384) * 32.0));
    col += vec3(0.75, 0.84, 1.0) * hm * csHalo * uMoonFrac * 0.08;
  }

  // Subtle iridescent corona around Sun/Moon through thin Ac translucidus
  if (acCorona > 0.04) {
    float aS = acos(clamp(dot(rd, uSunDir), -1.0, 1.0));
    if (aS < 0.14 && uSunDir.y > 0.0) {
      vec3 ring = 0.5 + 0.5 * cos(aS * 95.0 + vec3(0.0, 1.9, 3.8));
      col += ring * exp(-aS * 24.0) * acCorona * getTrans(3.8, uSunDir.y) * 0.55;
    }
    float aM = acos(clamp(dot(rd, uMoonDir), -1.0, 1.0));
    if (aM < 0.14 && uMoonDir.y > 0.0 && uMoonFrac > 0.15) {
      vec3 ringM = 0.5 + 0.5 * cos(aM * 95.0 + vec3(0.0, 1.9, 3.8));
      col += ringM * exp(-aM * 26.0) * acCorona * uMoonFrac * 0.16;
    }
  }

  // Subtle primary rainbow (42° from anti-solar point) during sunlit rain showers
  if (uPrecip.x > 0.5 && uPrecip.x < 1.5 && uPrecip.z > 0.5 && uSunDir.y > 0.0 && uSunDir.y < 0.55 && rd.y > -0.01) {
    float antiAng = acos(clamp(dot(rd, -uSunDir), -1.0, 1.0));
    float rr = exp(-sq((antiAng - 0.738) * 68.0));
    float rg = exp(-sq((antiAng - 0.720) * 68.0));
    float rb = exp(-sq((antiAng - 0.703) * 68.0));
    vec3 sT = getTrans(0.5, uSunDir.y);
    float vis = uPrecip.y * cloudVis * smoothstep(0.0, 0.08, uSunDir.y) * smoothstep(0.55, 0.32, uSunDir.y);
    col += vec3(rr * 1.1, rg * 1.0, rb * 0.95) * sT * vis * .58;
    vec3 second=vec3(exp(-sq((antiAng-.885)*56.)),exp(-sq((antiAng-.907)*56.)),exp(-sq((antiAng-.929)*56.)));
    col+=sT*vis*(second*.16+.049*ramp(.733,.70,antiAng));
  }
  return col;
}

// ---------------------------------------------------------------------------
// Polar sky. Coordinates are magnetic bearing and elevation, not screen UVs.
// ---------------------------------------------------------------------------
float auroraTri(float x) {
  return abs(fract(x) - 0.5);
}

// Anisotropic folded triangle-wave curtain field (crisp magnetic-field-aligned rays)
float auroraCurtainField(vec2 p, float t, float detail) {
  vec2 q = p;
  float sum = 0.0;
  float amp = 0.55;
  mat2 rot = mat2(0.86, 0.51, -0.51, 0.86);
  for (int i = 0; i < 4; i++) {
    vec2 w = vec2(auroraTri(q.x * 0.65 + t * 0.045 + sin(q.y * 0.8 - t * 0.03) * 0.4),
                  auroraTri(q.y * 0.52 - t * 0.032 + cos(q.x * 0.9 + t * 0.025) * 0.35));
    float ridge = 1.0 - abs(w.x + w.y - 0.5) * 2.0;
    sum += amp * pow(max(0.0001, ridge), 1.55);
    q = rot * q * 1.92 + vec2(0.37, -0.23) + vec2(t * 0.02, -t * 0.015);
    amp *= mix(0.46, 0.58, detail);
  }
  return sum;
}

vec3 evalAurora(vec3 rd, float nightFade) {
  if (uAurora < 0.01 || nightFade < 0.01 || rd.y < -0.01) return vec3(0.0);
  float rdy = max(rd.y, 0.018);

  // Spherical thermosphere slab: 95 km (base) to 335 km (upper crimson crown)
  float t0 = raySphere(RE + 0.05, rdy, RE + 95.0);
  float t1 = raySphere(RE + 0.05, rdy, RE + 335.0);
  if (t0 < 0.0 || t1 <= t0) return vec3(0.0);

  // Subtle geomagnetic surge modulation
  float t = uMotion * 0.55 + uTime * 0.02;
  float surge = 0.78 + 0.30 * sin(t * 0.35) * cos(t * 0.19 + 0.9);
  float act = uAurora * nightFade * surge;

  // Magnetic field lean (~13 deg south-to-north tilt -> forms overhead corona at zenith)
  vec2 magLean = vec2(0.04, 0.22);
  float jit = ign(gl_FragCoord.xy);
  const int ASTEPS = 20;

  vec3 accum = vec3(0.0);
  float prevF = 0.0;
  for (int i = 0; i < ASTEPS; i++) {
    // Polynomial stride: dense near sharp 105 km base, wider in diffuse 260 km crimson top
    float fi = (float(i) + 0.2 + 0.7 * jit) / float(ASTEPS);
    float f = pow(max(0.0001, fi), 1.38);
    float df = max(0.015, f - prevF);
    prevF = f;

    float dist = mix(t0, t1, f);
    vec3 pos = vec3(rd.x, rdy, rd.z) * dist;
    float alt = length(vec3(pos.x, RE + 0.05 + pos.y, pos.z)) - RE;
    float hf = sat((alt - 95.0) / 240.0); // 0 at 95 km -> 1 at 335 km

    // Project along inclined geomagnetic field line so curtains drape vertically!
    vec2 p2 = (pos.xz - magLean * (alt - 95.0)) * 0.0024;

    // 3 sweeping folded east-west auroral arcs
    float meander1 = sin(p2.x * 1.45 + t * 0.14) * 0.42 + sin(p2.x * 3.1 - t * 0.21) * 0.16;
    float meander2 = cos(p2.x * 1.10 - t * 0.11 + 1.2) * 0.48 + sin(p2.x * 2.4 + t * 0.18) * 0.18;
    float meander3 = sin(p2.x * 1.85 + t * 0.09 + 2.7) * 0.35;

    float dArc1 = abs(p2.y + 0.52 - meander1);
    float dArc2 = abs(p2.y + 1.18 - meander2);
    float dArc3 = abs(p2.y - 0.12 - meander3);

    // Sharp folded ribbon core + wide luminous veil
    float core = exp(-sq(dArc1 * 7.2)) + 0.85 * exp(-sq(dArc2 * 5.8)) + 0.65 * exp(-sq(dArc3 * 5.2));
    float halo = 0.22 * (exp(-sq(dArc1 * 2.0)) + exp(-sq(dArc2 * 1.7)) + 0.7 * exp(-sq(dArc3 * 1.6)));

    // Crisp vertical ray striations rippling along each fold
    float rays = auroraCurtainField(p2 * vec2(2.6, 1.35) + vec2(0.0, t * 0.05), t, 0.85);
    float raySpark = smoothstep(0.28, 0.92, rays);
    // Smoother, slower field for diffuse 630 nm red oxygen (110s lifetime)
    float redSoft = auroraCurtainField(p2 * vec2(1.15, 0.80), t * 0.35, 0.25);

    // Three physically ordered spectral emission lines (Baranoski model)
    // 1. 427.8 nm N2+ razor-sharp electric violet-magenta lower fringe (95..125 km)
    float profViolet = exp(-sq((hf - 0.045) / 0.055)) * smoothstep(0.0, 0.025, hf);
    float eViolet = profViolet * core * pow(max(0.0001, raySpark), 1.35) * (0.65 + 0.85 * uAurora);

    // 2. 557.7 nm OI vivid emerald-green dominant body (100..225 km)
    float profGreen = smoothstep(0.01, 0.09, hf) * exp(-max(0.0, hf - 0.11) * 4.4);
    float eGreen = profGreen * (core * (0.28 + 1.15 * raySpark) + halo * 0.45);

    // 3. 630.0 nm OI diffuse crimson-ruby upper crown (180..335 km)
    float profRed = smoothstep(0.22, 0.56, hf) * smoothstep(1.0, 0.68, hf);
    float eRed = profRed * (core * 0.72 + halo * 0.95) * (0.45 + 0.75 * redSoft);

    float filaments=pow(.5+.5*sin(p2.x*247.+13.*rays+t*.41),3.);eGreen*=.6+filaments*1.92;
    vec3 colV = vec3(0.46, 0.12, 0.98) * eViolet * 1.35;
    vec3 colG = vec3(0.07, 0.96, 0.42) * eGreen * 1.45;
    vec3 colR = vec3(0.88, 0.09, 0.22) * eRed * 0.78;

    // Horizon atmospheric extinction & distance softening
    float distAtt = exp(-dist * 0.00075);
    accum += (colV + colG + colR) * df * distAtt;
  }

  float horizFade = smoothstep(-0.005, 0.095, rd.y);
  return accum * act * horizFade * 0.48;
}
vec3 acesFilm(vec3 x) {
  // Slight matrix crosstalk to prevent neon-orange sunset clipping (Hill-inspired)
  vec3 m = vec3(
    dot(x, vec3(0.88, 0.09, 0.03)),
    dot(x, vec3(0.05, 0.90, 0.05)),
    dot(x, vec3(0.03, 0.08, 0.89))
  );
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return sat3((m * (a * m + b)) / (m * (c * m + d) + e));
}
vec3 agxDefaultContrastApprox(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return + 15.5    * x4 * x2
         - 40.14   * x4 * x
         + 31.96   * x4
         - 6.868   * x2 * x
         + 0.4298  * x2
         + 0.1191  * x
         - 0.00232;
}

vec3 applyAgX(vec3 val) {
  // Column-major GLSL mat3 matching HLSL mul(v, agx_mat) (rows sum to 1.0)
  const mat3 agxMat = mat3(
    0.842479062253094,  0.0423282422610123, 0.0423756549057051,
    0.0784335999999992, 0.878468636469772,  0.0784336,
    0.0792237451477643, 0.0791661274605434, 0.879142973793104
  );
  const mat3 agxMatInv = mat3(
     1.19687900512017,   -0.0528968517574562, -0.0529716355144438,
    -0.0980208811401368,  1.15190312990417,   -0.0980434501171241,
    -0.0990297440797205, -0.0989611768448433,  1.15107367264116
  );
  const float minEv = -12.47393;
  const float maxEv =   4.026069; // Full 16.5-stop dynamic range

  val = max(agxMat * max(val, vec3(0.0)), vec3(1e-5));
  val = clamp(log2(val), minEv, maxEv);
  val = (val - minEv) / (maxEv - minEv);
  val = agxDefaultContrastApprox(val);

  // Subtle photographic look (rich contrast without clipping sunsets or auroras)
  float luma = dot(val, vec3(0.2126, 0.7152, 0.0722));
  val = pow(max(val, vec3(0.0001)), vec3(1.16));
  val = luma + 1.15 * (val - luma);

  // Outset transform -> already in display sRGB (~gamma 2.2)
  return sat3(agxMatInv * val);
}
vec3 wandering(vec3 d){
  if(d.y<0.0 || uNight<.001)return vec3(0.);
  vec2 p=vec2(atan(d.x,-d.z),asin(clamp(d.y,0.,1.)));
  vec3 c=vec3(0.);
  if(uPoem==2.0){
    vec2 k=vec2(dot(d,vec3(.39,.84,.22)),dot(d,vec3(.26,-.32,.90)));
    vec4 n=texture2D(uNoise,k*.41+vec2(.0013*uMotion,.2));
    vec4 m=texture2D(uNoise,k*1.6+.26*n.ra);
    vec4 f=texture2D(uNoise,k*5.+.14*m.gr);
    float v=k.x+.27*n.a+.12*m.g+.04*f.r-.40;
    float veil=exp(-abs(v)*5.)*(.25+.75*m.r)*(.42+.88*f.g);
    c+=mix(vec3(.016,.16,.29),vec3(.31,.034,.18),ramp(.25,.68,n.r))*veil*(1.-.84*exp(-abs(v)*36.));
    c+=vec3(.11,.08,.04)*exp(-abs(v-.052)*23.)*m.g;
    vec2 cell=k*330.;
    float h=hash21(floor(cell));
    c+=vec3(.92,.9,1.)*exp(-dot(fract(cell)-.5,fract(cell)-.5)*45.)*step(.91,h)*veil*(.65+.35*sin(5.*uMotion+h*246.));
  }
  for(int j=0;j<3;j++){
    float q=uMotion*(.34+.096*float(j))+float(j)*27.233;
    float r=hash21(vec2(floor(q),float(j)));
    float a=fract(q)*3.2;
    if(a>1.3) continue;
    vec2 b=vec2((r-.5)*1.6,.38+.53*fract(r*52.));
    vec2 dir=normalize(vec2(fract(89.*r)-.5,-.33));
    vec2 dif=p-b-dir*(a*.45);
    float t=-dot(dif,dir);
    float l=length(dif+dir*clamp(t,0.,.32));
    c+=vec3(.73,.9,1.)*(exp(-l*730.)+.049*exp(-l*93.))*exp(-abs(t)*12.)*ramp(0.,.12,a)*ramp(1.3,.51,a);
  }
  return c*uNight*ramp(.01,.19,d.y);
}
vec3 northernLights(vec3 rd) {
  if(uPoem==3.0 && uDetail>.45)return evalAurora(rd,1.0)*.88;
  if(uAurora<0.001 || rd.y<0.0 || rd.z>0.1) return vec3(0.0);
  float a = degrees(atan(rd.x,-rd.z));
  float h = degrees(asin(clamp(rd.y,0.0,1.0)));
  float t = uMotion;
  float edge = ramp(91.0,75.0,abs(a))*ramp(69.0,52.0,h);
  float x = a+(h-16.0)*(a*0.0035-0.076);
  vec2 drift = texture2D(uNoise,vec2(x*0.008+t*0.003,h*0.0025+t*0.0015)).ra-0.5;
  float sweep = 1.53*sin(x*0.082+t*0.089)+0.74*sin(t*0.175-x*0.15);
  float ox = x+drift.y*4.5+1.45*sin(t*0.13+x*0.073);
  float oy = h-sweep+drift.x*2.85;
  vec2 nearUV = vec2(0.5+ox/186.0,oy/70.0);
  vec2 farUV = vec2(0.5+(x-2.6*sin(0.058*t+0.061*x)+drift.x*1.7)/186.0,
                    (h+0.55*sweep-1.26*drift.y)/70.0);
  vec4 field = vec4(texture2D(uPolar,nearUV).rg,texture2D(uPolar,farUV).ba);
  field *= field*vec4(2.94118,0.45455,2.94118,0.45455);
  vec2 fine = texture2D(uNoise,vec2(ox*0.13-t*0.017,0.003*h+t*0.015)).ra;
  float threads = texture2D(uNoise,vec2(ox*0.57+fine.x*0.084-t*0.047,0.011*h-t*0.018)).r;
  float curtains = 0.88+0.17*sin(t*0.41+ox*0.19+3.0*drift.y)+0.13*sin(t*0.19-ox*0.095);
  float excitation = 0.47+0.51*fine.x+0.31*fine.y+0.26*threads;
  float mainSheet = field.r*excitation*curtains;
  float backSheet = field.b*(0.73+fine.y*0.54);
  float tint = ramp(0.05,0.98,mainSheet+0.18*fine.x-0.014*(h-20.0));
  vec3 green = mix(vec3(0.011,0.84,0.64),vec3(0.088,1.27,0.46),tint);
  vec3 light = green*mainSheet + vec3(0.025,0.84,0.59)*backSheet;
  light += vec3(1.42,0.13,2.03)*(field.g*(0.45+0.64*fine.x)+field.a*0.83);
  light += vec3(0.004,0.067,0.055)*exp(-sq((h-9.0)*0.094))*(0.48+0.44*drift.x);
  light += vec3(0.017,0.032,0.018)*exp(-h*0.22);
  return light*edge*uAurora*(0.27+0.73*ramp(0.0,7.0,h));
}

vec2 waterSlope(float az, float depth) {
  float speed = uMotion*(0.38+0.52*uWind);
  vec2 p = vec2(az/PI*3.0, log(0.075+depth)*2.24);
  vec4 n = texture2D(uNoise,p + vec2(speed*0.005,-speed*0.038));
  vec4 f = texture2D(uNoise,p*vec2(3.0,3.85)+vec2(-speed*0.009,speed*0.11)+n.ar*0.096);
  vec4 l = texture2D(uNoise,p*vec2(7.0,7.4)+vec2(speed*0.01,-speed*0.18));
  return (n.ra-0.5)*0.44+(f.rg-0.5)*0.87+(l.ra-0.5)*0.49;
}

vec3 shoreLights(float az,float y) {
  if (y>0.019 || uNight<0.01) return vec3(0.0);
  float cluster = exp(-sq((az+0.221)*20.0))+0.59*exp(-sq((az-0.31)*32.0));
  cluster += 0.44*exp(-sq((az+0.076)*55.0))+0.35*exp(-sq((az-0.385)*65.0));
  float r = az*175.0;
  float k = hash21(vec2(floor(r),48.0));
  float h = y - 0.0016 - k*k*0.005;
  float l = exp(-sq((fract(r)-0.5)*6.4)-sq(h*900.0));
  float g = exp(-sq((fract(r)-0.5)*2.8)-sq(h*265.0));
  return vec3(1.0,0.455,0.16)*((l*2.9+0.106*g)*ramp(0.43,0.9,k)+0.013*exp(-abs(h)*185.0))*cluster*uNight;
}

vec4 evalTerrain(vec3 rd, vec3 horizon, vec4 curtain, float dist, float cover) {
  if (rd.y>0.3 && uSiteId<4.5) return vec4(0.0);
  if(uSiteId>4.5){
    float angle=atan(rd.x,-rd.z);
    vec4 leaf=texture2D(uPolar,vec2(.5+angle/(2.*PI),clamp(.634-rd.y*1.24,.002,.998)));
    float distTree=leaf.r;
    vec3 lastLight=mix(vec3(.020,.030,.049),horizon,.24+.26*sat(dot(rd,uSunDir)));
    vec3 nearTree=mix(vec3(.00065,.0016,.0023),vec3(.014,.036,.023),ramp(-.10,.35,uSunDir.y));
    return vec4(mix(nearTree,lastLight,distTree*distTree),leaf.a);
  }
  bool alpine = uSiteId>1.5 && uSiteId<2.5;
  bool north = uSiteId>2.5 && uSiteId<3.5;
  float az = atan(rd.x,-rd.z);
  float scale = north ? 1.0 : (alpine ? 1.24 : (uSiteId>3.5 ? 0.69 : 0.235));
  if (uSiteId>0.5 && uSiteId<1.5) scale *= ramp(-0.39,-0.05,rd.x);
  if (rd.y > 0.224*scale || scale<0.001) return vec4(0.0);
  vec2 uv = vec2(az/(2.0*PI)+0.5,max(0.0,rd.y)/(0.224*scale));
  vec4 rock = texture2D(uRange,uv);
  if (rock.a<=0.002) return vec4(0.0);
  rock.rgb /= rock.a;
  float depth = rock.r;
  float facing = rock.g;
  float snow = rock.b * (north || alpine ? 1.0 : 0.0);
  float stay = max(0.0,-rd.y);
  vec2 p=rd.xz/max(stay+0.025,0.025);
  vec4 mottling=texture2D(uNoise,uv*vec2(99.0,5.0));
  if (rd.y<0.0) {
    vec4 v=texture2D(uNoise,p*0.125);
    float blade=texture2D(uNoise,p*vec2(2.5,0.75)+v.ab*0.23).r;
    mottling=texture2D(uNoise,p*.49+v.rg*.17);
    facing=.49*v.r+.27*blade+.22*mottling.g;
    depth=0.18*exp(-stay*58.0);
    snow=mix(snow,0.0,ramp(0.0,0.01,stay));
  }
  float snowAmt=sat(snow+uGround.y*(0.55+0.48*facing));
  float side=dot(uSunDir.xz,vec2(cos(az),sin(az)));
  float slope=clamp((facing-0.5)*side*1.8+uSunDir.y*0.77+0.095,0.0,1.0);
  vec3 plant=mix(vec3(0.026,0.041,0.03),vec3(0.19,0.168,0.09),sq(facing));
  vec3 alb=mix(plant,vec3(0.128,0.13,0.146),ramp(0.16,0.46,depth));
  alb *= (1.0-0.42*uGround.x)*(0.58+0.77*mottling.r);
  alb = mix(alb,vec3(0.82,0.92,1.0),snowAmt);
  alb += uGround.z*vec3(0.07,0.104,0.17);
  float sunVis=1.0-0.90*cover;
  vec3 beam=getTrans(0.2+depth*1.6,uSunDir.y);
  vec3 col=alb*(2.3*slope*sunVis*beam+horizon*0.33*(0.42+facing));
  float skyLight=0.69+0.23*uAurora+uMoonFrac*sat(3.0*uMoonDir.y);
  vec3 darkRock=vec3(0.00023,0.00064,0.00185)+vec3(0.012,0.025,0.056)*depth*(0.4+1.32*facing);
  vec3 snowLight=vec3(0.072,0.127,0.179)*snowAmt*sq(0.27+0.95*facing)*(0.65+0.73*mottling.g);
  col=mix(col,(darkRock+snowLight)*skyLight,uNight);
  float km=0.15+42.0*depth*depth;
  float fog=km*(0.012+uTurb*0.013)*(1.0-uNight*0.85);
  if(uLow.x>2.5 && uLow.x<3.5) fog+=km*uLow.w*0.125;
  if(uPrecip.w>1.5 && uPrecip.x>0.5 && abs(uPrecip.x-10.0)>0.5) fog+=km*uPrecip.y*0.088;
  col+=shoreLights(az,rd.y)*(1.0-0.6*cover);
  col=mix(col,horizon,1.0-exp(-fog));
  if (dist<km) col=mix(col,curtain.rgb,curtain.a*0.86);
  return vec4(col,rock.a);
}

// AgX approximation adapted from three.js, tonemapping_pars_fragment (MIT).
vec3 agx(vec3 lightValue) {
  const mat3 to2020=mat3(0.6274,0.0691,0.0164,0.3293,0.9195,0.0880,0.0433,0.0113,0.8956);
  const mat3 toSRGB=mat3(1.6605,-0.1246,-0.0182,-0.5876,1.1329,-0.1006,-0.0728,-0.0083,1.1187);
  const mat3 inset=mat3(0.856627,0.137319,0.111898,0.095121,0.761242,0.076799,0.048252,0.101439,0.811302);
  const mat3 outset=mat3(1.127101,-0.141330,-0.141330,-0.110607,1.157824,-0.110607,-0.016494,-0.016494,1.251936);
  vec3 x = inset*to2020*lightValue;
  x = sat3((log2(max(x,vec3(0.00001)))+12.47393)/16.5);
  vec3 q=x*x, r=q*q;
  vec3 sigmoid = 15.5*r*q-40.14*r*x+31.96*r-6.868*q*x+0.4298*q+0.1191*x-0.00232;
  vec3 y = toSRGB*pow(max(vec3(0.0),outset*sigmoid),vec3(2.2));
  float lum=dot(y,vec3(0.2126,0.7152,0.0722));
  return max(vec3(0.0),mix(vec3(lum),y,1.16));
}

vec3 develop(vec3 lightValue,float solarCore) {
  vec3 c=max(vec3(0.0),lightValue*uExposure);
  float peak=max(0.000001,maximum(c));
  // Preserve ratios as the film shoulder takes over. Only the solar disc gets full white.
  float excess=max(0.0,peak-1.75);
  vec3 bounded=c*((peak-excess+excess/(1.0+excess/2.8))/peak);
  vec3 daylight=vec3(0.0);
  if (uNight<1.0 && uFair<1.0) {
    daylight=agx(mix(bounded,c,solarCore));
    float white=mix(0.923,1.0,solarCore);
    daylight*=min(1.0,white/max(0.00001,maximum(daylight)));
  }
  if(uFair>0.0){
    float above=max(peak-0.82,0.0);
    float ceiling=peak-above+above/(1.0+above/(0.151+0.029*solarCore));
    vec3 exposed=mix(c*(ceiling/peak),vec3(ceiling),above/(above+7.2));
    daylight=mix(daylight,exposed,uFair);
  }
  // A neutral shoulder in the dark preserves faint, spectrally narrow emissions.
  float overflow=max(0.0,peak-0.53);
  float mapped=peak-overflow+overflow/(1.0+overflow/0.47);
  vec3 night=mix(c*(mapped/peak),vec3(mapped),overflow/(overflow+6.4));
  vec3 result=mix(daylight,night,uNight);
  vec2 delta=vUv-0.5;
  result *= 1.0-(0.52-0.22*uFair)*dot(delta,delta);
  return pow(max(vec3(0.0),result),vec3(1.0/2.2));
}

// ───── [vague 2] la mer : houle, mer du vent et reflets brisés du Soleil et de la Lune ─────
// D'après les reflets d'Artifice (étang et baie : ondes en perspective dont l'amplitude baisse avec la distance, crêtes qui
// accrochent la lumière, colonne de reflets sous chaque source). Ici la surface est une vraie mer vue d'une falaise :
// dix trains d'ondes (houle de 70 m venue de l'ouest jusqu'aux vaguelettes d'un mètre, vitesse de la dispersion en eau profonde)
// et deux octaves de bruit pour le clapot ; chaque train s'efface quand il devient plus fin que l'empreinte du pixel sur l'eau
// et sa pente non résolue rejoint la rugosité (s2). Le Soleil et la Lune s'y reflètent par une loi statistique des facettes :
// le chemin de lumière, brisé par la houle et scintillant sur les crêtes, s'élargit vers l'horizon et s'éteint sous les nuages.
// Seuls les pixels de l'eau passent ici : le ciel est inchangé au pixel près.
const float MER_H = 14.0;                       // l'œil au-dessus de l'eau (m) : le haut de la falaise ; la rive d'un lac
vec2 merPente(vec3 rd, out float s2, out vec2 P, out float pied) {
  float below = max(-rd.y, 0.0005);
  bool lac = uSiteId > 2.5;
  float h = lac ? 4.0 : MER_H;
  float t = h / below;
  P = rd.xz * t;
  pied = t * (2.0 * tan(0.5 * uFov) / uRes.y) / below;   // l'empreinte du pixel en profondeur (m)
  float wnd = (0.35 + 0.85 * uWind) * (lac ? 0.38 : 1.0);   // le lac : des rides, pas de houle
  float T = uMotion;
  vec2 g = vec2(0.0);
  s2 = (0.0022 + 0.0075 * uWind) * (lac ? 0.6 : 1.0);
  float lam = lac ? 9.0 : 72.0;
  vec2 gauchi = (texture2D(uNoise, P / 210.0 + vec2(T * 0.002, 0.0)).rg - 0.5) * 3.2;   // les crêtes ne sont jamais tout à fait droites
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float k = 6.2832 / lam, w = sqrt(9.81 * k);
    float a = (lac ? 0.6 : 0.12) + (fract(sin(fi * 12.9898) * 43758.55) - 0.5) * (0.7 + 0.3 * fi);   // vers l'est, éventail qui s'ouvre
    vec2 d = vec2(cos(a), sin(a));
    float ak = (fi < 2.5 && !lac ? 0.032 : 0.05 + 0.014 * sin(fi * 3.1)) * wnd;
    float fade = 1.0 - smoothstep(0.3, 1.1, pied / lam);
    g += d * (ak * cos(dot(d, P + gauchi * (1.0 + 0.2 * fi)) * k - w * T + fi * 1.913)) * fade;
    s2 += 0.5 * ak * ak * (1.0 - fade);
    lam *= 0.66;
  }
  // le clapot : deux octaves du bruit, en coordonnées de l'eau, qui dérivent avec le vent
  float f1 = 1.0 - smoothstep(0.25, 1.0, pied / 3.2), f2 = 1.0 - smoothstep(0.25, 1.0, pied / 0.9);
  vec2 n1 = texture2D(uNoise, P / 23.0 + vec2(T * 0.011, T * 0.004)).ra - 0.5;
  vec2 n2 = texture2D(uNoise, P / 6.5 + vec2(-T * 0.023, T * 0.017) + n1 * 0.3).rg - 0.5;
  g += (n1 * f1 * 0.09 + n2 * f2 * 0.06) * wnd;
  s2 += (0.0072 * (1.0 - f1) + 0.0032 * (1.0 - f2)) * wnd * wnd;
  return g;
}
// éclat d'une source (direction L, rayon angulaire rho, éclat du disque Lc) vue dans l'eau : facettes qui la renvoient
vec3 merEclat(vec3 rdV, vec2 s0, float s2, vec3 L, float rho, vec3 Lc) {
  if (L.y < -0.01) return vec3(0.0);
  vec3 m = normalize(L - rdV);
  if (m.y < 0.02) return vec3(0.0);
  vec2 dd = -m.xz / m.y - s0;
  float S2 = s2 + rho * rho * 0.25;
  float F = 0.02 + 0.98 * pow(1.0 - sat(dot(m, -rdV)), 5.0);
  return Lc * F * exp(-dot(dd, dd) / (2.0 * S2)) * 2.2 * pow(rho * rho * 0.25 / S2, 0.3);
}
// l'écran d'une direction (repère du ciel) : pour relire la couche des nuages
vec2 ecranDe(vec3 d) {
  vec3 right = vec3(cos(uCam.x), 0.0, sin(uCam.x));
  vec3 look = worldRay(vec2(0.5));
  vec3 up = cross(right, look);
  vec2 q = vec2(dot(d, right) * uRes.y / uRes.x, dot(d, up));
  return 0.5 + q / (2.0 * tan(0.5 * uFov) * max(0.05, dot(look, d)));
}

void main() {
  vec3 rd=worldRay(vUv);
  float below=max(0.0,-rd.y);
  bool reflection = rd.y<0.0 && hasWater(rd);
  vec2 layerUV = vUv;
  vec2 wave=vec2(0.0);
  vec3 rdVue=rd; vec2 merS=vec2(0.0); float merS2=0.0, merPied=0.0; vec2 merP=vec2(0.0);
  if (reflection) {
    wave=waterSlope(atan(rd.x,-rd.z),below);
    // [vague 2] la normale de la mer (houle résolue) ; le ciel est lu dans la direction réfléchie, la couche des nuages au pixel dont
    // le miroir est cette direction (le pixel lui-même pour une eau plate)
    merS=merPente(rdVue,merS2,merP,merPied);
    // vers l'horizon, le reflet est moins brisé (comme dans Nimbus d'origine) : la rive et les nuages lointains restent lisibles
    float kR=0.3+0.7*ramp(0.0,0.15,below);
    vec3 nMer=normalize(vec3(-merS.x*kR,1.0,-merS.y*kR));
    rd=reflect(rdVue,nMer);
    rd.y=max(abs(rd.y),0.0015);      // le dos d'une vague (reflet vers le bas) est caché par la crête d'avant, qui renvoie le ciel
    rd=normalize(rd);
    layerUV=clamp(ecranDe(vec3(rd.x,-rd.y,rd.z)),0.0,1.0);
  }
  vec3 sky=clearSky(rd);
  vec3 horizSky=clearSky(vec3(rd.x,0.012,rd.z));
  if(uFair>0.0) sky=maritimeSky(sky,rd);
  vec4 clouds=vec4(0.0);
  if (uClouds>1.5) clouds=fairClouds(rd);
  else if (uClouds>0.5) {
    clouds=texture2D(uCloudLayer,layerUV);
    // définition réduite (processeur graphique lent) : la couche des nuages en volume n'a que 16 pas et peu d'images
    // de lissage ; un filtre en tente sur 3 × 3 texels (4 lectures bilinéaires) efface la trame de la gigue
    if (uDetail<0.45 && uCloudTexel.x>0.0) {
      vec2 o=uCloudTexel*0.75;
      clouds=clouds*0.36+0.16*(texture2D(uCloudLayer,layerUV+o)+texture2D(uCloudLayer,layerUV-o)
        +texture2D(uCloudLayer,layerUV+vec2(o.x,-o.y))+texture2D(uCloudLayer,layerUV+vec2(-o.x,o.y)));
    }
  }
  float vis=sat(1.0-clouds.a);
  float sheet=sat(uMid.w*step(1.5,uMid.x)*0.65+uLow.w*(abs(uLow.x-2.0)==1.0 ? 1.0:0.0));
  float cover=sat(uLow.w*0.55+uMid.w*0.27+sheet*0.46);
  float bank = sq(sheet)*ramp(0.16,0.013,rd.y);
  vec3 fogLight=mix(horizSky*0.54,vec3(0.35,0.42,0.54)*ramp(-0.13,0.36,uSunDir.y),0.58);
  sky=mix(sky,fogLight,bank);
  horizSky=mix(horizSky,fogLight,0.84*sheet);

  float moonMask=0.0;
  vec3 moonCol=renderMoon(rd,moonMask);
  if (rd.y>0.0 && uNight>0.001 && !reflection) {
    float stars=uNight*(1.0-0.65*uMoonFrac*sat(uMoonDir.y*4.0));
    sky+=renderStars(rd)*getTrans(0.05,rd.y)*stars*(1.0-moonMask);
    sky+=renderPlanets(rd)*getTrans(0.05,rd.y)*uNight*(1.0-0.3*uMoonFrac*sat(uMoonDir.y*4.0))*(1.0-moonMask);
  }
  sky+=northernLights(rd);if(uPoem==1.0 || uPoem==2.0)sky+=wandering(rd);
  sky+=moonCol*(1.0-bank)*(reflection?0.0:1.0);
  float cosSun=clamp(dot(rd,uSunDir),-1.0,1.0);
  float sunAng=acos(cosSun);
  vec3 sunT0=getTrans(0.09,max(0.0,uSunDir.y))*ramp(-0.016,0.004,uSunDir.y);
  float flatK=1.0+0.15*exp(-max(0.0,uSunDir.y)*33.0);
  vec3 discVec=(rd-uSunDir)*vec3(1.0,flatK,1.0);
  float sr=length(discVec)/0.0088;
  float disc=1.0-ramp(0.89,1.05,sr);
  float limb=0.64+0.36*sqrt(max(0.0,1.0-sr*sr));
  float sunCut=1.0;
  if (uSunVis<0.9999) sunCut=ramp(uMoonR*0.97,uMoonR*1.03,acos(clamp(dot(rd,uMoonDir),-1.0,1.0)));   // éclipse de Soleil : la Lune passe devant le disque
  float core=disc*vis*vis*(1.0-bank)*sunCut*(reflection?0.0:1.0);   // dans l'eau, le Soleil passe par ses éclats (merEclat)
  vec3 warm=pow(max(vec3(0.0),sunT0),vec3(0.66));
  float glow=(1.83*exp(-sunAng*51.0)+0.4*exp(-sunAng*9.0))*uSunVis;
  sky+=vec3(1.2,0.97,0.73)*warm*glow*(1.0-bank);
  vec3 col=sky*vis+(uClouds>1.5 ? clouds.rgb : unpackLight(clouds.rgb));
  col+=vec3(23.0,19.2,14.0)*warm*core*limb;
  if (uMid.x>1.5 && uMid.z<0.5) {
    col+=sunT0*exp(-sunAng*sunAng*115.0)*vis*(1.0-vis)*1.55;
  }
  float csHalo = uHigh.x>2.5 ? uHigh.w*vis : 0.0;
  float corona = uMid.x==1.0 && uMid.z<0.5 ? 2.0*vis*(1.0-vis) : 0.0;
  col+=evalOptics(rd,csHalo,corona,vis);

  // Estimate shafts from actual gaps between the current ray and the projected sun.
  if(uClouds==1.0 && uSunDir.y>-0.02 && uSunDir.y<0.33 && cosSun>0.59 && rd.y>0.0) {
    vec3 right=vec3(cos(uCam.x),0.0,sin(uCam.x));
    vec3 look=worldRay(vec2(0.5));
    vec3 up=cross(right,look);
    vec2 sunUV=vec2(dot(uSunDir,right)*uRes.y/uRes.x,dot(uSunDir,up));
    sunUV=0.5+sunUV/(2.0*tan(0.5*uFov)*max(0.1,dot(look,uSunDir)));
    float occlusion=0.0;
    for(int s=0;s<9;s++) {
      vec2 pos=mix(layerUV,sunUV,(float(s)+0.5)*0.102);
      occlusion+=texture2D(uCloudLayer,clamp(pos,0.0,1.0)).a;
    }
    col+=sunT0*vec3(0.32,0.203,0.106)*vis*pow(abs(cosSun),6.0)*(1.0-occlusion/9.0);
  }

  float cDist=999.0;
  vec4 curtain=evalPrecipCurtain(rd,horizSky,cDist);
  col=mix(col,curtain.rgb,curtain.a);
  // [vague 2] la rive se reflète presque en miroir (la direction réfléchie n'y entre qu'à 20 %) : sans tirets sombres dans la houle
  vec3 rdTerre=reflection ? normalize(vec3(rd.x,mix(below,rd.y,0.2),rd.z)) : rd;
  vec4 terr=evalTerrain(rdTerre,horizSky,curtain,cDist,cover);
  col = mix(col, terr.rgb, terr.a);
  col *= uEclDim;

  if (reflection) {
    // [vague 2] Fresnel de la facette résolue (la houle se lit : faces tournées vers l'œil plus sombres, dos plus clairs)
    vec3 nMer=normalize(vec3(-merS.x,1.0,-merS.y));
    float f=clamp(0.02+0.98*pow(1.0-sat(dot(nMer,-rdVue)),5.0),0.05,0.92);
    vec3 daylightReflection=col;
    col=col*vec3(0.74,0.90,0.99)*f+vec3(0.0005,0.0015,0.0031)*(1.0-f);
    col+=vec3(0.008,0.014,0.019)*ramp(-0.12,0.2,uSunDir.y)*(0.65+f)*(0.75+0.5*sat(0.5-dot(merS,normalize(rdVue.xz))*3.0));
    // les reflets brisés : le chemin du Soleil et celui de la Lune, scintillants sur les crêtes (Artifice)
    float scint=0.55+0.9*ramp(0.42,0.86,texture2D(uNoise,merP/1.9+vec2(uMotion*0.05,-uMotion*0.032)).g)*(1.0-smoothstep(0.3,1.2,merPied/0.8));
    vec3 sunC=vec3(23.0,19.2,14.0)*warm*uSunVis*vis*vis*(1.0-bank);
    vec3 eclats=merEclat(rdVue,merS,merS2,uSunDir,0.0088,sunC);
    float nightScale=mix(1.0,0.41,ramp(0.05,-0.15,uSunDir.y));
    vec3 moonC=vec3(0.95,0.92,0.86)*getTrans(0.05,max(uMoonDir.y,0.0))*(0.6+5.0*uMoonFrac)*nightScale*ramp(-0.01,0.03,uMoonDir.y)*vis*(1.0-bank);
    eclats+=merEclat(rdVue,merS,merS2,uMoonDir,uMoonR,moonC);
    col+=eclats*scint;
    if(uFair>0.0){
      float az=atan(rd.x,-rd.z)/PI;
      vec2 seaUV=vec2(az*5.0,log(0.04+below)*3.7+0.041*uMotion);
      vec4 ripples=texture2D(uNoise,seaUV+0.15*wave);
      float crest=texture2D(uNoise,seaUV*vec2(3.0,2.73)-vec2(0.0,uMotion*0.20)).r;
      float sunpath=pow(sat(cosSun),42.0);
      float spark=ramp(0.45,0.91,crest+wave.r*0.76);
      vec3 water=vec3(0.008,0.071,0.144)*(0.41+0.68*ripples.r+0.45*wave.g);
      float grazing=0.064+exp(-below*21.0)*0.146;
      water+=daylightReflection*vec3(0.28,0.62,0.96)*grazing*sat(0.74+wave.r);
      water+=vec3(0.70,0.90,1.0)*spark*(0.021+0.43*sunpath);
      water+=vec3(0.170,0.188,0.214)*exp(-below*120.0);
      col=mix(col,water,uFair);
    }
    if(uAurora>0.0) {
      vec3 raised=normalize(vec3(rd.x,rd.y+0.151,rd.z));
      col+=northernLights(raised)*0.092*f*ramp(0.0,0.12,below)*vis;
    }
    col+=shoreLights(atan(rd.x,-rd.z),rd.y*0.19)*0.22*exp(-below*41.0)*sat(wave.x*2.0+0.37);
  }

  // Local precipitation mist veil (when falling right here)
  if (uPrecip.w > 1.5 && uPrecip.x > 0.5 && !(uPrecip.x > 9.5 && uPrecip.x < 10.5)) {
    float pI = uPrecip.y * ((uPrecip.z > 0.5) ? uShowerPulse : 1.0);
    float mistK = ((uPrecip.x > 1.5 && uPrecip.x < 2.5) || uPrecip.x > 12.5) ? 0.36 : 0.18;
    vec3 mistCol = mix(horizSky, vec3(0.55, 0.63, 0.71) * ramp(-0.14, 0.25, uSunDir.y), 0.35);
    col = mix(col, mistCol, sat(pI * mistK * (1.0 - sat(rd.y * 1.4))));
  }

  if(uBurst.z>.001){
    vec2 delta=(vUv-uBurst.xy)*vec2(uRes.x/uRes.y,1.);
    float pulse=uBurst.z*(.034+exp(-dot(delta,delta)*13.)*(.22+clouds.a*1.52));
    col+=pulse*vec3(.49,.65,1.)*(reflection?.38:1.);
  }
  if(uLook==1.)col=pow(acesFilm(max(vec3(0.),col*uExposure*.66)),vec3(.4545));
  else if(uLook==2.)col=applyAgX(col*uExposure);
  else col=develop(col,core*(1.0-terr.a)*(1.0-curtain.a)*(reflection?0.14:1.0));
  float grain=(ign(gl_FragCoord.xy)-0.5)*0.64+(hash21(gl_FragCoord.xy)-0.5)*0.52;
  col+=grain*mix(0.011,0.025,uNight);
  gl_FragColor = vec4(sat3(col), 1.0);
}
`;
/* Le ciel et ses nuages tiennent dans deux très gros nuanceurs (deux secondes de compilation sur un téléphone). Chacun est découpé en
   parts : une part que la scène n'emploie pas est remplacée par le résultat neutre qu'elle rendrait de toute façon (mêmes seuils que ses
   gardes), donc l'image est la même. PARTS[genre][nom] = [bit, { fonction : corps neutre }]. */
const ZERO3='return vec3(0.0);',ZERO4='return vec4(0.0);';
const PARTS={
  ciel:{
    nuit:[1,{renderStars:ZERO3,renderPlanets:ZERO3,shoreLights:ZERO3}],
    lune:[2,{renderMoon:'moonMask=0.0; return vec3(0.0);'}],
    aurore:[4,{evalAurora:ZERO3,northernLights:ZERO3}],
    poeme:[8,{wandering:ZERO3}],
    pluie:[16,{evalPrecipCurtain:'curtainDist=999.0; return vec4(0.0);'}],
    halos:[32,{evalOptics:ZERO3}],
    mer:[64,{hasWater:'return false;',waterSlope:'return vec2(0.0);',merPente:'s2=0.0; P=vec2(0.0); pied=0.0; return vec2(0.0);',merEclat:ZERO3}],
    coton:[128,{fairClouds:ZERO4}],
    large:[256,{maritimeSky:'return sky;'}],
  },
  nuages:{
    haut:[1,{evalHighClouds:'csHaloAmt=0.0; return vec4(0.0);'}],
    moyen:[2,{evalMidClouds:'midTrans=1.0; asFrost=0.0; acCorona=0.0; return vec4(0.0);'}],
    bas:[4,{sampleLowField:'mam=0.0; return 0.0;'}],
    geant:[8,{sampleHeroCb:'isAnvil=0.0; mam=0.0; return 0.0;'}],
    mer:[16,{hasWater:'return false;'}],
  },
};
function sansCorps(src,fonction,corps){
  const m=new RegExp('^(?:float|vec[234]|bool) '+fonction+'\\([^)]*\\) *\\{','m').exec(src);
  if(!m)throw Error('nuanceur : '+fonction+' introuvable');
  let i=m.index+m[0].length,n=1;while(n){const c=src[i++];if(c==='{')n++;else if(c==='}')n--;}
  return src.slice(0,m.index+m[0].length)+' '+corps+' }'+src.slice(i);
}
function variante(genre,source,masque){
  for(const [bit,corps] of Object.values(PARTS[genre]))if(!(masque&bit))for(const k in corps)source=sansCorps(source,k,corps[k]);
  if(genre==='nuages'&&!(masque&12))source=sansCorps(source,'evalLowClouds','lowTrans=1.0; return vec4(0.0);');
  return source;
}
const eauDe=(st)=>(st.siteIdx>2.5&&st.siteIdx<3.5)||(st.siteIdx>.5&&st.siteIdx<1.5);
function partsDuCiel(st){
  let m=0;const g=st.lFeat&8||st.mFeat&8,vive=(st.clouds||st.pIdx);
  if(st.night>0)m|=1;if(st.moonDir[1]>=-.05)m|=2;if(st.aurora>=.001)m|=4;if((st.poem===1||st.poem===2)&&st.night>=.001)m|=8;
  if(st.pIdx>.5||g)m|=16;if(st.pIdx>.5||st.hCode>2.5||(st.mCode===1&&vive))m|=32;
  if(eauDe(st))m|=64;if(st.clouds&&st.cotton)m|=128;if(st.fairDay>0)m|=256;return m;
}
function partsDesNuages(st){
  let m=0;if(st.hCode&&st.hCov>=.01)m|=1;if(st.mCode&&st.mCov>=.01)m|=2;if(st.lCode&&st.lCov>=.01)m|=4;if(st.heroStr>=.02)m|=8;if(eauDe(st))m|=16;return m;
}
/* ============================================================================
   5. WEBGL SKY RENDERER (WebGL1, adaptive DPR, zero external assets)
   ============================================================================ */
class SkyRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const opts = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' };
    // WebGL 2 d'abord (mêmes nuanceurs) : ses clôtures disent sans bloquer quand la carte a fini de compiler
    this.gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!this.gl) throw new Error('WebGL indisponible sur cet appareil.');
    this.dprScale = modestDevice ? 0.80 : 1;
    this.quality = 'auto';
    this.fpsAvg = 0;
    this.sampleTime = 0;
    this.sampleFrames = 0;
    this.frameIndex = 0;
    this.previous = null;
    this.saut = true;        // la scène vient de changer : on attend qu'elle soit complète avant de la montrer
    this.init();
    // Android peut reprendre le contexte WebGL (écran éteint, application en arrière-plan) : tout ce qui vit côté carte graphique est recréé à son retour
    if (window.SOCLE && window.SOCLE.gardeGL) window.SOCLE.gardeGL(canvas, { restaure: () => this.restaurer() });
  }

  restaurer() {
    for (const k of ['fondBruit','fondAir','range','special','cotton','lastBank','volume','buffers','polar','forest']) this[k] = null;
    this.saut = true;
    this.pauseKey = null;
    this.init();
  }

  // All the ramps in these shaders are scalar, including descending ones.
  traduire(src) { return src.replace(/[^\x09\x0a\x0d\x20-\x7e]/g,' ').replace(/\bsmoothstep\(/g,'ramp('); }

  compile(type, src) {
    const gl = this.gl;
    const sh = gl.createShader(type);
    gl.shaderSource(sh,this.traduire(src));
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'Erreur shader inconnue';
      const lines = src.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n');
      throw new Error(`Shader compile error:\n${log}\n---\n${lines.slice(0, 1200)}`);
    }
    return sh;
  }

  uploadTex(unit, w, h, data, repeat, mipmap) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mipmap) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    return tex;
  }

  // la carte de la Lune (lune-carte.js : 512 × 256, niveaux de gris, face visible au centre) : en attendant le décodage, un gris moyen
  moonTexture(unit) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([150, 150, 150, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if (!window.LUNE_CARTE) return tex;
    const im = new Image();
    im.onload = () => {
      try {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        this.pauseKey = null;   // en pause : redessiner avec la vraie carte
      } catch (e) { /* texture refusée : la Lune reste grise */ }
    };
    im.src = window.LUNE_CARTE;
    return tex;
  }

  // Un programme lancé, sans rien demander à la carte ; finir() l'interroge quand elle a fini.
  lancer(source) {
    const gl = this.gl, sh=gl.createShader(gl.FRAGMENT_SHADER), prog = gl.createProgram();
    gl.shaderSource(sh,this.traduire(source));gl.compileShader(sh);
    gl.attachShader(prog, this.vs);
    gl.attachShader(prog, sh);
    gl.bindAttribLocation(prog,0,'aPos');
    gl.linkProgram(prog);gl.flush();
    return {prog,sh,source,cloture:gl.fenceSync?gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0):null,images:0};
  }
  fini(L) {
    const gl=this.gl;L.images++;
    if(!L.cloture)return L.images>10;
    if(gl.getSyncParameter(L.cloture,gl.SYNC_STATUS)!==gl.SIGNALED)return false;
    gl.deleteSync(L.cloture);return true;
  }
  finir({prog,sh,source}) {
    const gl = this.gl;
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(prog)+'\n'+(gl.getShaderInfoLog(sh)||''));
    }
    gl.deleteShader(sh);
    gl.useProgram(prog);
    const u={};
    for (const match of source.matchAll(/uniform\s+\w+\s+(u\w+)\s*;/g)) {
      u[match[1]]=gl.getUniformLocation(prog,match[1]);
    }
    const samplers={uNoise:0,uSpecial:1,uTrans:2,uMoonTex:3,uSkyView:4,uCloudLayer:5,uVolume:6,uPolar:6,uRange:7};
    for (const [name,unit] of Object.entries(samplers)) if(u[name]) gl.uniform1i(u[name],unit);
    return {prog,u};
  }
  /* Le programme du genre ('air' | 'ciel' | 'nuages') qui a au moins les parts du masque ; null s'il se compile encore. Un seul à la fois. */
  programme(genre,masque) {
    const cat=this.catalogue[genre];let mieux=null;
    for(const [m,P] of cat)if(P.u&&(m&masque)===masque&&(!mieux||m<mieux[0]))mieux=[m,P];
    if(mieux)return mieux[1];
    if(!cat.has(masque)){const P={genre,masque};cat.set(masque,P);this.aCompiler.push(P);}
    return null;
  }
  /* à défaut : celui qui a le plus de parts en commun */
  approche(genre,masque) {
    let mieux=null,n=-1;for(const [m,P] of this.catalogue[genre])if(P.u){let k=0;for(let b=m&masque;b;b&=b-1)k++;if(k>n){n=k;mieux=P;}}
    return mieux;
  }
  battre() {
    if(this.enCours){if(!this.fini(this.enCours.L))return;const P=this.enCours;this.enCours=null;Object.assign(P,this.finir(P.L));P.L=null;}
    const P=this.aCompiler.shift();if(!P)return;
    P.L=this.lancer(P.genre==='air'?SKY_LUT_GLSL:variante(P.genre,P.genre==='ciel'?FRAG_SRC:CLOUD_GLSL,P.masque));this.enCours=P;
  }

  bind(unit,tex) {
    const gl=this.gl;
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,tex);
  }

  target(w,h) {
    const gl=this.gl;
    const tex=this.uploadTex(5,w,h,null,false,false);
    const fb=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Cible WebGL indisponible');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return {fb,tex,w,h};
  }

  init() {
    const gl=this.gl;
    if (!gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision) throw Error('Précision GPU insuffisante');
    this.vs=this.compile(gl.VERTEX_SHADER,VERT_SRC);
    this.catalogue={air:new Map(),ciel:new Map(),nuages:new Map()};this.aCompiler=[];this.enCours=null;
    this.programme('air',0);this.battre();
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.disable(gl.DITHER);

    this.textureLimit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    Cartes.limiter(this.textureLimit);Cartes.carte('bruit');Cartes.carte('air');
    this.moonTexture(3);
    this.empty=this.uploadTex(5,1,1,new Uint8Array(4),false,false);
    this.bind(1,this.empty);
    this.bind(6,this.empty);
    this.bind(7,this.empty);
    this.lut=this.target(192,96);
    this.resize();
  }

  setQuality(q) {
    this.quality = q;
    this.dprScale=({low:0.72,med:0.91,high:1,auto:modestDevice?0.8:1})[q];
    this.stableWindows=0;
    this.sampleTime=this.sampleFrames=0;
    this.resize();
  }

  adaptQuality(dt) {
    if (dt<=0 || dt>1) return;
    this.sampleTime+=dt;
    this.sampleFrames++;
    if(this.sampleTime<1.6 || this.sampleFrames<5) return;
    this.fpsAvg=this.sampleFrames/this.sampleTime;
    this.sampleTime=this.sampleFrames=0;
    if(this.quality!=='auto') return;
    const prev=this.dprScale;
    this.stableWindows=this.fpsAvg>49 ? (this.stableWindows||0)+1 : 0;
    if(this.fpsAvg<23) this.dprScale=Math.max(0.54,prev*(this.fpsAvg<13?0.78:0.90));
    else if(this.stableWindows>=2) this.dprScale=Math.min(1,prev+0.065);
    if(Math.abs(prev-this.dprScale)>0.02) this.resize();
  }

  resize() {
    const budget=({low:1220000,med:2000000,high:4800000,auto:modestDevice?1560000:2700000})[this.quality];
    const density=Math.max(this.quality==='high'?1.5:1,window.devicePixelRatio||1);
    const scale=Math.min(2.5,density,Math.sqrt(budget/Math.max(1,innerWidth*innerHeight)),this.textureLimit/Math.max(innerWidth,innerHeight,1))*this.dprScale;
    const w=Math.max(1,Math.round(innerWidth*scale)), h=Math.max(1,Math.round(innerHeight*scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
    this.previous=null;
    this.needsCloudResize=true;
  }

  draw(pass,target,st,history=0) {
    const gl=this.gl, u=pass.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER,target ? target.fb : null);
    gl.viewport(0,0,target ? target.w : this.canvas.width,target ? target.h : this.canvas.height);
    gl.useProgram(pass.prog);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(u.uPixel,1/this.canvas.width,1/this.canvas.height);
    gl.uniform1f(u.uLook,st.look);gl.uniform1f(u.uPoem,st.poem);gl.uniform1f(u.uMotion,st.realTime);
    gl.uniform1f(u.uNight,st.night);
    gl.uniform1f(u.uGrowth,st.growth);gl.uniform3f(u.uBurst,st.flashAt[0],1-st.flashAt[1],st.flash);
    gl.uniform1f(u.uAurora,st.aurora);
    gl.uniform1f(u.uClouds,st.clouds?(st.cotton?2:1):0);
    gl.uniform1f(u.uFair,st.fairDay);
    gl.uniform1f(u.uDetail,this.quality==='low' || this.dprScale<0.68 ? 0.30 : (this.dprScale<0.88?0.60:1));
    gl.uniform1f(u.uHistory,history);
    gl.uniform2f(u.uCloudTexel,this.buffers?1/this.buffers[0].w:0,this.buffers?1/this.buffers[0].h:0);
    gl.uniform1f(u.uJitter,(this.frameIndex*0.61803398875)%1);
    gl.uniform1f(u.uTime, st.cloudTime);
    gl.uniform1f(u.uEvo, st.evoTime);
    gl.uniform2f(u.uCam, st.yawRad, st.pitchRad);
    gl.uniform1f(u.uFov, st.fovRad);
    gl.uniform3fv(u.uSunDir, st.sunDir);
    gl.uniform3fv(u.uMoonDir, st.moonDir);
    gl.uniform1f(u.uMoonFrac, st.moonFrac);
    gl.uniform1f(u.uMoonR, st.moonR);
    gl.uniform3fv(u.uMoonBX, st.moonAxes[0]); gl.uniform3fv(u.uMoonBY, st.moonAxes[1]); gl.uniform3fv(u.uMoonBZ, st.moonAxes[2]);
    const sh = st.shadow;
    gl.uniform4f(u.uShadow, sh ? sh.ru : 1, sh ? sh.rp : 2, sh ? 1 : 0, 0);
    gl.uniform3fv(u.uShOff, sh ? sh.off : [0, 0, 0]); gl.uniform3fv(u.uShAxis, sh ? sh.axe : [0, 1, 0]);
    gl.uniform4fv(u.uPl0, st.planets[0]); gl.uniform4fv(u.uPl1, st.planets[1]); gl.uniform4fv(u.uPl2, st.planets[2]); gl.uniform4fv(u.uPl3, st.planets[3]); gl.uniform4fv(u.uPl4, st.planets[4]);
    gl.uniform1f(u.uSunVis, st.sunVis); gl.uniform1f(u.uEclDim, st.eclDim);
    gl.uniform1f(u.uLst, st.lst);
    gl.uniform1f(u.uLat, st.latRad);
    gl.uniform1f(u.uTurb, st.turb);
    gl.uniform1f(u.uWind, st.wind);
    gl.uniform1f(u.uExposure, st.exposure);
    gl.uniform1f(u.uSiteId, st.siteIdx);

    gl.uniform4f(u.uHigh, st.hCode, st.hSp, st.hVar, st.hCov);
    gl.uniform4f(u.uMid,  st.mCode, st.mSp, st.mVar, st.mCov);
    gl.uniform4f(u.uLow,  st.lCode, st.lSp, st.lVar, st.lCov);
    gl.uniform1f(u.uHighFeat, st.hFeat);
    gl.uniform1f(u.uMidFeat,  st.mFeat);
    gl.uniform1f(u.uLowFeat,  st.lFeat);

    gl.uniform3f(u.uHero, st.heroStr, st.heroAzRad, st.heroDist);
    gl.uniform1f(u.uMoonGap, st.moonGap);
    gl.uniform4f(u.uPrecip, st.pIdx, st.pInt, st.pShower ? 1 : 0, st.pDistIdx);
    gl.uniform1f(u.uShowerPulse, st.showerPulse);
    gl.uniform4f(u.uGround, st.gWet, st.gSnow, st.gIce, st.gHail);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  render(st) {
    const gl=this.gl;
    if(gl.isContextLost()) return;   // la garde du socle refait les ressources au retour du contexte
    const old=this.previous;
    st.clouds=(st.hCode && st.hCov>0.008)||(st.mCode && st.mCov>0.008)||(st.lCode && st.lCov>0.008)||st.heroStr>0.02;
    if(!app.playing && !app.scrubbing && old){
      const key=JSON.stringify(st);
      this.held=this.pauseKey===key ? this.held+1 : 0;
      this.pauseKey=key;
      if(this.held>(st.clouds && !st.cotton?14:0) && !app.capture && !needsMeter())return;
    }else this.pauseKey=null;
    const P=this.reunir(st);if(!P)return false;   // la scène se prépare : l'image d'avant reste
    if(!old || Math.abs(st.sunDir[1]-this.skyElevation)>0.00009 || Math.abs(st.turb-this.skyTurb)>0.005) {
      this.bind(4,this.empty);
      this.bind(5,this.empty);
      this.draw(P.air,this.lut,st);
      this.skyElevation=st.sunDir[1]; this.skyTurb=st.turb;
    }
    this.bind(4,this.lut.tex);
    let cloudImage=this.empty;
    if(st.clouds && st.cotton){
      const map=P.banc;
      if(map && this.lastBank!==map){this.lastBank=map;
        if(this.cotton)gl.deleteTexture(this.cotton);
        this.cotton=this.uploadTex(5,map.w,map.h,map.data,true,false);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        this.cloudWidth=map.w;
      }
      cloudImage=this.cotton||this.empty;
    } else if(st.clouds && P.nuages) {
      if(this.needsCloudResize) {
        if(this.buffers) for(const {tex,fb} of this.buffers) {
          gl.deleteFramebuffer(fb); gl.deleteTexture(tex);
        }
        const pixels=({auto:modestDevice?300000:535000,low:188000,med:390000,high:1380000})[this.quality]*this.dprScale**2;
        const ratio=Math.min(1,Math.sqrt(pixels/(this.canvas.width*this.canvas.height)));
        this.buffers=[0,1].map(()=>this.target(Math.ceil(this.canvas.width*ratio),Math.ceil(this.canvas.height*ratio)));
        this.needsCloudResize=false;
      }
      const still=old && old.clouds && !old.cotton && old.hCode===st.hCode && old.mCode===st.mCode && old.lCode===st.lCode &&
        old.lSp===st.lSp && old.mSp===st.mSp && old.hSp===st.hSp &&
        Math.abs(old.yawRad-st.yawRad)+Math.abs(old.pitchRad-st.pitchRad)+Math.abs(old.fovRad-st.fovRad)<0.0005 &&
        Math.abs(old.sunDir[1]-st.sunDir[1])<0.009 && Math.abs(old.cloudTime-st.cloudTime)<2 && !app.scrubbing;
      this.bind(6,this.volume||this.empty);
      this.bind(5,this.buffers[0].tex);
      // en définition réduite, un lissage plus long (moins de pas par image, plus d'images moyennées)
      const low=this.quality==='low' || this.dprScale<0.68;
      this.draw(P.nuages,this.buffers[1],st,still ? (low?0.86:0.77):0);
      this.buffers.reverse();
      cloudImage=this.buffers[0].tex;
      this.frameIndex++;
    }
    this.bind(5,cloudImage);
    if(st.siteIdx===5){
      if(!this.forest)this.forest=this.uploadTex(6,...forestTexture(this.textureLimit),true,false);
      this.bind(6,this.forest);
    }else this.bind(6,this.polar||this.empty);
    this.draw(P.ciel,null,st);
    this.previous=st;
  }
  /* Tout ce que demande cette image : programmes et cartes. Après un changement de scène, null tant qu'il manque quelque chose ; en cours
     de route (la nuit qui tombe, un nuage ajouté), on dessine avec ce qu'on a et la suite arrive toute seule. */
  reunir(st) {
    let envois=0;const manque=[];
    const carte=(cle,nom,poser,photo)=>{if(this[cle])return;const c=Cartes.carte(nom,photo);if(!c){manque.push(nom);return;}if(envois++){manque.push(nom);return;}this[cle]=poser(c)||true;};
    carte('fondBruit','bruit',c=>this.uploadTex(0,256,256,c.data,true,true));
    carte('fondAir','air',c=>this.uploadTex(2,256,64,c.data,false,false));
    const volumes=st.clouds&&!st.cotton,air=this.programme('air',0),ciel=this.programme('ciel',partsDuCiel(st)),nuages=volumes?this.programme('nuages',partsDesNuages(st)):null;
    if(!onlySea(st,this.canvas.width/this.canvas.height))carte('range','range',c=>this.uploadTex(7,c.w,c.h,c.data,false,false));
    if(volumes || st.pIdx || (st.mFeat&8) || (st.lFeat&8))carte('special','special',c=>this.uploadTex(1,256,256,c.data,true,true));
    if(volumes&&(st.lCode || st.heroStr || st.mCode===1))carte('volume','volume',c=>this.uploadTex(6,528,528,c.data,false,false));
    if(st.aurora>0)carte('polar','polar',c=>this.uploadTex(6,c.w,c.h,c.data,false,false));
    let banc=null;if(st.clouds&&st.cotton){banc=Cartes.carte('cumulus',this.quality==='high');if(!banc&&!this.cotton||!banc&&dream)manque.push('cumulus');}
    this.battre();
    const essentiel=this.fondBruit&&this.fondAir&&air;
    if(!essentiel)return null;
    if(this.saut&&(manque.length||!ciel||volumes&&!nuages))return null;
    const P={air,ciel:ciel||this.approche('ciel',partsDuCiel(st)),nuages:nuages||(volumes?this.approche('nuages',partsDesNuages(st)):null),banc};
    if(!P.ciel)return null;
    if(!this.saut)this.prevoir();
    this.saut=false;return P;
  }
  /* au calme, les cartes des autres scènes : le changement suivant ne les attendra pas */
  prevoir() {
    if(this.prevues||(this.nbPrevoir=(this.nbPrevoir||0)+1)<90)return;
    for(const n of ['special','volume','range','polar'])Cartes.carte(n);this.prevues=true;
  }
}

// Software camera for Android WebViews without GPU acceleration. The two primary
// photographic maps are the same as the GPU's; cloud shadows are height-field approximations.
class SoftwareSky {
  constructor(canvas) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d',{alpha:false});
    this.range=null;
    this.polar=null;
    this.cu=new Float32Array(4);
    this.noise=buildNoiseTexture(256);
    this.gamma=Uint8Array.from({length:16385},(_,i)=>Math.round(255*(i/16384)**(1/2.2)));
    this.grain=new Float32Array(65536);
    const rand=makeRng(77);
    for(let i=0;i<this.grain.length;i++)this.grain[i]=(rand()+rand()-1)*5;
    this.stars=new Float32Array(18000*4);
    for(let i=0;i<this.stars.length;i+=4){
      const a=rand()*Math.PI*2,y=rand()*2-1,r=Math.sqrt(1-y*y);
      this.stars.set([r*Math.sin(a),y,r*Math.cos(a),rand()**3],i);
    }
    this.fpsAvg=0;this.elapsed=0;this.frames=0;
    this.setQuality('auto');
  }

  setQuality(q){
    this.quality=q;
    this.budget=({auto:modestDevice?440000:925000,high:1950000,med:600000,low:310000})[q];
    this.elapsed=this.frames=0;
    this.resize();
  }

  adaptQuality(elapsed){
    if(elapsed<=0)return;
    this.elapsed+=elapsed; this.frames++;
    if(this.elapsed<1.7 || this.frames<5)return;
    this.fpsAvg=this.frames/this.elapsed;
    this.frames=this.elapsed=0;
    if(this.quality!=='auto')return;
    const target=this.fpsAvg<15 ? Math.max(215000,Math.round(this.budget*0.70)) :
      this.fpsAvg>33 ? Math.min(1400000,Math.round(this.budget*1.17)) : this.budget;
    if(target!==this.budget){this.budget=target;this.resize();}
  }

  resize(){
    const density=Math.max(this.quality==='high'?1.35:1,window.devicePixelRatio||1);
    this.dprScale=Math.min(density,Math.sqrt(this.budget/Math.max(1,innerWidth*innerHeight)));
    const w=this.canvas.width=Math.max(1,Math.floor(innerWidth*this.dprScale));
    const h=this.canvas.height=Math.max(1,Math.floor(innerHeight*this.dprScale));
    this.image=this.ctx.createImageData(w,h);
    this.openSky=new Float32Array(w*h);
    this.cached=null;
    this.stableFrame=null;
    this.parity=0;
  }

  sample(x,y,ch){
    const a=this.noise;
    x*=256; y*=256;
    const i=Math.floor(x),j=Math.floor(y),l=(i&255)*4,r=((i+1)&255)*4;
    const p=(j&255)*1024+ch, q=((j+1)&255)*1024+ch;
    return lerp(lerp(a[p+l],a[p+r],x-i),lerp(a[q+l],a[q+r],x-i),y-j)/255;
  }

  // Sample the same material as the shader. Keep a single accumulator rather
  // than creating several objects for every sky pixel in the CPU fallback.
  bank(s,bearing,alt,offset,size,freq,side,cosLight){
    const map=this.bankMap, arr=map.data, result=this.cu;
    const p=bearing-(s.cloudTime-42)*0.000246*size;
    const phase=(s.evoTime-18)*0.006;
    const x=p*freq+0.07+offset, y=alt*freq+0.39-offset;
    const air=this.sample(x+phase*0.11,y-phase*0.18,0)-0.5;
    const sway=this.sample(x+phase*0.11,y-phase*0.18,3)-0.5;
    const u=x*3+(sway+0.5)*0.29-phase*0.21;
    const v=y*3+(air+0.5)*0.29-phase*0.36;
    const curl=this.sample(u,v,0)-0.5,roll=this.sample(u,v,3)-0.5;
    const fine=this.sample(x*9+(curl+0.5)*0.24+phase*0.19,y*9+(roll+0.5)*0.24-phase*0.41,1)-0.5;
    const dx=5.2*air+2.13*roll+fine*0.80;
    const thermal=this.lift*Math.sin(20*Math.PI*p+phase*1.8+(air+0.5)*1.54);
    const dy=3.6*sway+2.13*curl+fine*0.84-2.53*thermal*ease(0.032*size,0.082*size,alt);
    const a=(p+dx*size/360-alt*0.038*Math.sin(3.1*(sway+0.5)+phase*1.4))*map.w-0.5;
    const cap=offset===0?0.625:offset===0.625?0.25:0.125;
    const b=(offset+clamp(4*(alt+dy*size/360),0.001,cap-0.001))*map.h-0.5;
    const ix=Math.floor(a),iy=Math.floor(b),xFract=a-ix,yFract=b-iy;
    const step=map.w*4,i=(iy*map.w+(ix&(map.w-1)))*4,j=(iy*map.w+((ix+1)&(map.w-1)))*4;
    if(!(arr[i]|arr[j]|arr[i+step]|arr[j+step]))return;
    const contact=lerp(lerp(arr[i],arr[j],xFract),lerp(arr[i+step],arr[j+step],xFract),yFract)/255;
    const grain=this.sample(x*26.1+phase*0.2,y*30.1+curl*0.3-phase*0.18,0)-0.5;
    const edge=contact-0.5+air*0.38+0.45*(this.sample(u,v,1)-0.53)+0.41*(fine-0.02)+0.24*grain+(s.lCov-0.5)*0.89+thermal*0.14;
    const left=lerp(lerp(arr[i+1],arr[j+1],xFract),lerp(arr[i+step+1],arr[j+step+1],xFract),yFract);
    const right=lerp(lerp(arr[i+2],arr[j+2],xFract),lerp(arr[i+step+2],arr[j+step+2],xFract),yFract);
    const h=lerp(lerp(arr[i+3],arr[j+3],xFract),lerp(arr[i+step+3],arr[j+step+3],xFract),yFract)/255;
    const alpha=Math.max(ease(-0.21+h*0.10,0.34-h*0.17,edge),0.42*ease(-0.53,-0.02,edge))
      *ease(0,0.16,contact)*ease(0,0.20,s.lCov)*(0.63+0.37*Math.sqrt(size))*ease(0.0001,0.007,alt)*(1-result[3]);
    if(alpha<0.003)return;
    const l=lerp(left,right,side)/255, folds=curl*0.22+fine*0.12+grain*0.08;
    let light=clamp(0.87*l+0.28*h+folds+0.085-0.14*cosLight,0,1)*(0.51+0.49*ease(-0.14,0.65,h));
    light+=(1-ease(-0.03,0.44,edge))*(0.14+ease(0.65,1,cosLight)*0.29);
    const direct=(0.12*light+0.94*light*light)*alpha;
    const fill=(0.89+0.2*l+0.39*folds)*alpha*this.ambient;
    result[0]+=(0.20+0.13*h)*fill+this.keyR*direct+this.bounceR*alpha;
    result[1]+=(0.292+0.118*h)*fill+this.keyG*direct+this.bounceG*alpha;
    result[2]+=(0.435+0.105*h)*fill+this.keyB*direct+this.bounceB*alpha;
    result[3]+=alpha;
  }

  starField(s){
    const {width:w,height:h}=this.canvas,col=this.image.data;
    const sy=Math.sin(s.yawRad),cy=Math.cos(s.yawRad),sp=Math.sin(s.pitchRad),cp=Math.cos(s.pitchRad);
    const sl=Math.sin(s.latRad),cl=Math.cos(s.latRad),cs=Math.cos(s.lst),ss=Math.sin(s.lst);
    const focal=0.5*h/Math.tan(s.fovRad*0.5),stars=this.stars;
    for(let i=0;i<stars.length;i+=4){
      const vx=stars[i]*cs-stars[i+2]*ss, q=stars[i]*ss+stars[i+2]*cs;
      const vy=stars[i+1]*sl+q*cl,vz=-stars[i+1]*cl+q*sl;
      const z=vx*sy-vz*cy,depth=z*cp+sp*vy;
      if(vy<0.02 || depth<0.23)continue;
      const x=w*0.5+focal*(vx*cy+vz*sy)/depth, y=h*0.5-focal*(vy*cp-z*sp)/depth;
      if(x<3 || x>=w-4 || y<3 || y>=h-4)continue;
      const mag=stars[i+3],open=this.openSky[(y|0)*w+(x|0)]*s.night*ease(0,0.22,vy);
      const brightness=open*(21+201*mag)*(1-0.4*s.moonFrac);
      const size=mag>0.91 ? 3:1;
      for(let j=-size;j<=size;j++)for(let u=-size;u<=size;u++){
        const n=4*((Math.floor(y)+j)*w+Math.floor(x)+u);
        const r=(Math.floor(x)+u-x)**2+(Math.floor(y)+j-y)**2;
        const amount=brightness*(Math.exp(-r/(0.34+0.50*mag))+0.11*Math.exp(-r*0.29));
        col[n]+=amount*0.9;col[n+1]+=amount*0.94;col[n+2]+=amount;
      }
    }
    // [lot 6] les planètes : des points fixes, nets, à la teinte de chacune (pas de scintillement)
    for(let k=0;k<s.planets.length;k++){
      const P=s.planets[k]; if(P[3]<=0)continue;
      const vx=P[0],vy=P[1],vz=P[2],z=vx*sy-vz*cy,depth=z*cp+sp*vy;
      if(depth<0.23)continue;
      const x=w*0.5+focal*(vx*cy+vz*sy)/depth, y=h*0.5-focal*(vy*cp-z*sp)/depth;
      if(x<3 || x>=w-4 || y<3 || y>=h-4)continue;
      const brightness=this.openSky[(y|0)*w+(x|0)]*s.night*ease(0,0.22,vy)*60*P[3], tint=PLANETES_EPH[k].col, size=P[3]>1.5?3:2;
      for(let j=-size;j<=size;j++)for(let u=-size;u<=size;u++){
        const n=4*((Math.floor(y)+j)*w+Math.floor(x)+u), r=(Math.floor(x)+u-x)**2+(Math.floor(y)+j-y)**2, amount=brightness*(Math.exp(-r/0.6)+0.1*Math.exp(-r*0.2));
        col[n]+=amount*tint[0];col[n+1]+=amount*tint[1];col[n+2]+=amount*tint[2];
      }
    }
  }

  render(s){
    const {width:w,height:h}=this.canvas, image=this.image.data;
    if(!app.playing){
      const key=JSON.stringify(s);
      if(key===this.cached)return;
      this.cached=key;
    } else this.cached=null;
    const q=2*Math.tan(s.fovRad*0.5)/h,sy=Math.sin(s.yawRad),cy=Math.cos(s.yawRad);
    const sp=Math.sin(s.pitchRad),cp=Math.cos(s.pitchRad);
    if(!this.range && !onlySea(s,w/h))this.range=rangeMap();
    if(s.siteIdx===5&&!this.woods)this.woods=forestTexture(2048);
    if(!this.polar && s.aurora>0){
      this.polar=polarMap();
      this.flow=new Float32Array(this.polar.w*4);
    }
    const P=this.polar, R=this.range, T=s.realTime, sun=s.sunDir, moon=s.moonDir;
    const day=ease(-0.155,0.165,sun[1]),sunVis=ease(-0.017,0.013,sun[1]);
    const warm=Math.exp(-(((sun[1]+0.012)*10)**2));
    const aur=s.aurora, ft=this.flow, shade=1-day;
    const hasCloud=!!(s.lCode||s.mCode||s.hCode);
    const cu=this.cu;
    if(s.cotton){
      this.bankMap=cumulusMap(4096,this.quality==='high');
      this.lift=Math.sin(1.13*(s.evoTime-18)*0.006);
      this.ambient=ease(-0.12,0.23,sun[1]);
      const moonlight=s.night*ease(-0.02,0.32,moon[1])*s.moonFrac;
      this.keyR=1.23*ease(-0.051,0.18,sun[1])+0.066*moonlight;
      this.keyG=1.11*ease(-0.014,0.27,sun[1])+0.092*moonlight;
      this.keyB=0.96*ease(0.0,0.38,sun[1])+0.141*moonlight;
      this.bounceR=warm*0.169+0.002*s.night;
      this.bounceG=warm*0.064+0.004*s.night;
      this.bounceB=warm*0.036+0.009*s.night;
    }
    const north=s.siteIdx===3, mountains=north?1:(s.siteIdx===2?1.24:(s.siteIdx===4?0.69:0.235));
    const source=s.pIdx && s.pIdx!==10 ? s.pInt*(s.pShower?s.showerPulse:1) : 0;
    // On a slow CPU alternate a checkerboard only for subpixel motion. A gesture,
    // a capture, a time jump or a paused frame always refreshes every pixel.
    const prev=this.stableFrame;
    const stable=s.cotton && s.fairDay===1 && app.playing && !app.capture && !app.scrubbing && !app.dragging;
    const reuse=stable && prev && this.quality==='auto' && this.fpsAvg>0 && this.fpsAvg<25 &&
      prev.yawRad===s.yawRad && prev.pitchRad===s.pitchRad && prev.fovRad===s.fovRad &&
      prev.lCov===s.lCov && prev.turb===s.turb && prev.exposure===s.exposure &&
      Math.abs(prev.sunDir[1]-s.sunDir[1])<0.002 && Math.abs(prev.cloudTime-s.cloudTime)<0.39;
    this.stableFrame=stable?s:null;
    this.parity=1-this.parity;
    if(aur>0)for(let i=0;i<P.w;i++){
      const a=(i/P.w-0.5)*186;
      ft[i*4]=1.45*Math.sin(T*0.13+a*0.073)+simplex(a*0.023,T*0.015)*0.91;
      ft[i*4+1]=1.53*Math.sin(a*0.082+T*0.089)+0.74*Math.sin(T*0.175-a*0.15)+0.46*simplex(a*0.075,T*0.032);
      ft[i*4+2]=0.93+0.18*Math.sin(T*0.41+a*0.19)+simplex(a*1.4,T*0.12)*0.16;
      ft[i*4+3]=2.6*Math.sin(0.058*T+0.061*a);
    }
    for(let y=0;y<h;y++){
      const py=(h/2-y-0.5)*q, z=cp-py*sp, base=py*cp+sp;
      const ys=(y/h-0.5)**2;
      for(let x=reuse?((y+this.parity)&1):0;x<w;x+=reuse?2:1){
        const i=y*w+x,k=i*4, px=(x+0.5-w/2)*q;
        const norm=1/Math.sqrt(px*px+py*py+1);
        const rx=(px*cy+z*sy)*norm,rz=(px*sy-z*cy)*norm;
        let ry=base*norm, az=Math.atan2(rx,-rz), wave=0;
        const sea=s.siteIdx===1;
        const water=ry<0 && (north || sea),below=-ry;
        if (water){
          const v=Math.log(0.075+below)*2.0;
          wave=this.sample(az*2.1,v-T*0.04,0)*0.58+this.sample(az*5.2,4*v+T*0.061,0)-0.79;
          ry=Math.abs(below+wave*0.12*ease(0,0.17,below));az+=wave*0.011;
        }
        const mu=Math.max(0,ry), horizon=Math.exp(-mu*5.4);
        const d=Math.max(0,1-rx*sun[0]-ry*sun[1]-rz*sun[2]);
        const dusk=warm*horizon*Math.max(0,1-d*0.54)**3;
        let r=s.night*(0.0011+0.026*horizon)+day*(0.042+0.49*horizon)+dusk*0.96;
        let g=s.night*(0.0038+0.058*horizon)+day*(0.164+0.46*horizon)+dusk*0.243;
        let b=s.night*(0.014+0.091*horizon)+day*(0.455+0.39*horizon)+dusk*0.059+shade*warm*0.083;
        if(s.fairDay>0){
          const mist=Math.exp(-4.1*mu/(0.79+0.27*s.turb)), forward=clamp(1-d*0.5,0,1)**5;
          const tr=0.043+0.77*mist+0.019*(1-mu)+0.21*forward;
          const tg=0.346+0.485*mist+0.133*(1-mu)+0.142*forward;
          const tb=0.671+0.198*mist+0.16*(1-mu)+0.046*forward;
          r=lerp(r,tr*tr*0.85,s.fairDay);
          g=lerp(g,tg*tg*0.89,s.fairDay);
          b=lerp(b,tb*tb*0.96,s.fairDay);
        }
        let core=0;
        if (d<0.16 && sunVis>0) {
          core=ease(0.000057,0.000029,d);
          const halo=sunVis*(0.0041/(d+0.0042)+core*9.0);
          r+=halo;g+=halo*(0.90-0.51*warm);b+=halo*(0.73-0.68*warm);
        }
        if(s.poem===2&&mu>0&&s.night>.01){
          const u=.39*rx+.84*ry+.22*rz,v=.26*rx-.32*ry+.9*rz;
          const n=this.sample(u*.41+T*.0013,v*.41+.2,0),m=this.sample(u*1.6+n*.24,v*1.6,1);
          const f=this.sample(u*5+m*.16,v*5,0);
          const p=u+.27*n+.12*m+.04*f-.40;
          const intensity=Math.exp(-Math.abs(p)*5)*(.25+.75*m)*(.42+.88*f)*s.night*ease(.01,.19,mu)*(1-.84*Math.exp(-Math.abs(p)*36));
          r+=intensity*(.03+.25*n);g+=intensity*(.17-.14*n);b+=intensity*.28;
        }
        if(s.pIdx===1&&s.pShower&&sun[1]>0&&sun[1]<.55&&mu>0&&d>1.5){
          const a=Math.acos(clamp(d-1,-1,1)),v=s.pInt*.34*ease(0,.08,sun[1])*ease(.55,.32,sun[1]);
          r+=v*(Math.exp(-((a-.738)**2)*4600)+.3*Math.exp(-((a-.885)**2)*3000));
          g+=v*(Math.exp(-((a-.72)**2)*4600)+.3*Math.exp(-((a-.907)**2)*3000));
          b+=v*(Math.exp(-((a-.703)**2)*4600)+.3*Math.exp(-((a-.929)**2)*3000));
        }
        const md=rx*moon[0]+ry*moon[1]+rz*moon[2];
        if (md>0.91 && moon[1]>-0.01){
          const h2=(1-md)*2/0.00014;
          const lit=h2<1?Math.max(0,sun[0]*(rx-md*moon[0])/0.01183+sun[1]*(ry-md*moon[1])/0.01183+sun[2]*(rz-md*moon[2])/0.01183-(moon[0]*sun[0]+moon[1]*sun[1]+moon[2]*sun[2])*Math.sqrt(1-h2)):0;
          const light=1.9*lit+0.001*s.moonFrac/(1.003-md);
          r+=light;g+=light*0.95;b+=light*(0.72+0.33*s.night);
        }
        if(aur>0 && Math.abs(az)<1.53 && mu>0.01 && mu<0.90){
          const a=az*RAD,e=Math.asin(mu)*RAD;
          const ax=a+(e-16)*(0.0035*a-0.076);
          const j=clamp(Math.floor((ax/186+0.5)*P.w),0,P.w-1)*4;
          const u=clamp((ax+ft[j])/186+0.5,0,0.999)*(P.w-1);
          const v=clamp((e-ft[j+1])/70,0,0.999)*(P.h-1);
          const m=((v|0)*P.w+(u|0))*4,frac=u%1;
          const p=(Math.floor(clamp((e+ft[j+1]*0.52)/70,0,0.999)*P.h)*P.w+Math.floor(clamp((ax-ft[j+3])/186+0.5,0,0.999)*P.w))*4;
          const f=aur*ease(0,6,e)*ease(65,53,e)*ease(87,75,Math.abs(a))/65025;
          const green=lerp(P.data[m],P.data[m+4],frac)**2*f*2.94*ft[j+2];
          const teal=P.data[p+2]**2*f*2.94;
          const red=(P.data[m+1]**2+P.data[p+3]**2)*f*0.41;
          r+=green*(0.02+Math.min(0.072,green*0.07))+0.023*teal+red*1.42;
          g+=green*1.11+teal*0.82+red*0.13+0.028*aur*horizon;
          b+=green*0.49+teal*0.57+red*1.96;
        }
        let vis=1;
        if(s.cotton && ry>0.004 && ry<0.832){
          const bearing=0.75+az/(Math.PI*2), alt=Math.asin(ry)/(Math.PI*2);
          const ls=s.night>0.5?moon:sun;
          const side=clamp(0.5+(ls[2]*rx-ls[0]*rz)/Math.max(0.001,Math.sqrt(rx*rx+rz*rz)),0,1);
          cu[0]=cu[1]=cu[2]=cu[3]=0;
          if(alt>0.019 && alt<0.15625)this.bank(s,bearing,alt,0,1,8,side,1-d);
          if(alt<0.0625 && cu[3]<0.999)this.bank(s,bearing,alt,0.625,0.46,18,side,1-d);
          if(alt<0.03125 && cu[3]<0.999)this.bank(s,bearing,alt,0.875,0.215,36,side,1-d);
          vis=1-cu[3];
          r=r*vis+cu[0];g=g*vis+cu[1];b=b*vis+cu[2];
        }else if(hasCloud && ry>0.004){
          const inv=1/(ry+0.015),time=s.cloudTime;
          for(let layer=0;layer<3;layer++) {
            const code=layer===0?s.hCode:(layer===1?s.mCode:s.lCode);
            const cov=layer===0?s.hCov:(layer===1?s.mCov:s.lCov);
            if(!code || cov<0.01) continue;
            const scale=layer===0?0.23:(layer===1?0.18:0.09);
            const u=rx*inv*scale+time*(0.00058+layer*0.00019),v=rz*inv*scale+s.evoTime*0.00041;
            const n=this.sample(u,v,0),fine=this.sample(u*3,v*3,1);
            const sharp=this.sample(u*5.2+0.029*n,v*5.2,0);
            let form=n*0.6+fine*0.32+sharp*0.08,amount,opacity=1;
            if(layer===0){
              form=code===1?0.32*n+0.68*this.sample(u*0.85,v*11+0.44*n,0):(code===2?this.sample(u*6,v*6,1):n*0.47+0.4);
              opacity=code===3?0.24:0.48;
            }else if(layer===1){
              form=code===2?n*0.48+0.34:(s.mSp===1?this.sample(u*0.62,v*1.86,0):fine*0.8+n*0.2);
              opacity=0.8;
            }else if(code===1 || code===3) form=form*0.5+0.34;
            else if(code===2)form=0.45*n+0.46*this.sample(u*1.44,v*0.91,1)+0.09*sharp;
            else if(code===5){
              const da=1-Math.cos(az-s.heroAzRad);
              const mass=(.95-.45*(da/(ry>.32?.07:.018)+((ry/(.24+.76*s.growth)-.25)*3.5)**4))*s.heroStr;
              form=Math.max(form*0.76,mass+0.17*(fine-0.5));
            }
            amount=ease(0.70-0.53*cov,0.88-0.53*cov,form)*opacity*ease(0,0.067,ry);
            if(s.moonGap>0)amount*=1-s.moonGap*ease(0.962,0.998,md);
            vis*=1-amount;
            const relief=clamp(0.55+2.4*(form-this.sample(u+sun[0]*0.04,v+sun[2]*0.04,0))+0.24*(sharp-0.5),0.08,1.0);
            const beam=day*relief*(layer===2&&(code===1||code===3)?0.31:1.3);
            const flare=warm*relief*(1.3-layer*0.31);
            r=lerp(r,0.003+day*0.12+beam+flare,amount);
            g=lerp(g,0.009+day*0.167+beam+flare*0.4,amount);
            b=lerp(b,0.019+day*0.26+beam+flare*0.137,amount);
          }
        }
        if(source>0 && ry<0.31){
          const shaft=source*(s.pShower?Math.exp(-16*(1-Math.cos(az-s.heroAzRad))):1)*ease(0.31,0,ry)*(0.32+0.56*this.sample(az*11+ry,ry+s.realTime*0.018,0));
          r=lerp(r,0.008+day*0.24+warm*0.46,shaft);g=lerp(g,0.015+day*0.29+warm*0.19,shaft);b=lerp(b,0.026+day*0.38+warm*0.09,shaft);
        }
        if(s.siteIdx===5){
          const [fw,fh,F]=this.woods;
          const fi=4*(Math.floor(clamp(.634-ry*1.24,0,.9999)*fh)*fw+(Math.floor((.5+az/(2*Math.PI))*fw)%fw));
          if(F[fi+3]){
            const a=F[fi+3]/255,z=(F[fi]/255)**2;
            r=lerp(r,.001+.012*day+z*(.015+.25*day+warm*.14),a);
            g=lerp(g,.002+.03*day+z*(.029+.28*day+warm*.08),a);
            b=lerp(b,.004+.018*day+z*(.05+.31*day+warm*.05),a);
            vis*=1-a;
          }
        }else if(R && !sea && ry<0.224*mountains){
          const at=(Math.floor(mu/(0.224*mountains)*R.h)*R.w+Math.floor((az/(2*Math.PI)+0.5)*R.w+R.w)%R.w)*4;
          if(R.data[at+3]) {
            const dep=R.data[at]/255,side=R.data[at+1]/255;
            const snow=clamp((north||s.siteIdx===2?R.data[at+2]/255:0)+s.gSnow,0,1);
            const rock=dep*(0.37+1.33*side),white=snow*(0.27+0.95*side)**2;
            const haze=dep*dep*0.34*day;
            r=0.00032+0.013*rock+0.063*white+day*(0.072*side+0.47*white)+haze*r;
            g=0.00061+0.028*rock+0.113*white+day*(0.108*side+0.5*white)+haze*g;
            b=0.00167+0.058*rock+0.177*white+day*(0.071*side+0.59*white)+haze*b;
            core=0;vis=0;
          }
        }
        if(water){
          const f=clamp(0.6-below*1.2+wave*0.49,0.07,0.80);
          if(s.fairDay>0){
            const ripples=0.76+wave*0.45+0.61*(this.sample(az*2.4,Math.log(0.04+below)*10.1+T*0.06,0)-0.5);
            const mist=Math.exp(-below*120), reflection=(0.064+0.146*Math.exp(-below*21))*clamp(0.74+wave,0,1);
            r=lerp(r*f*0.69,r*reflection*0.28+0.008*ripples+0.17*mist,s.fairDay);
            g=lerp(g*f*0.93,g*reflection*0.62+0.071*ripples+0.188*mist,s.fairDay);
            b=lerp(b*f,b*reflection*0.96+0.144*ripples+0.214*mist,s.fairDay);
          }else{r*=f*0.69;g*=f*0.93;b*=f;}
          vis=0;
        }
        this.openSky[i]=vis;
        const scale=s.exposure*(1-(0.5-0.2*s.fairDay)*(ys+(x/w-0.5)**2));
        const peak=Math.max(0.0001,r,g,b)*scale,extra=Math.max(0,peak-0.47-0.35*s.fairDay);
        const room=lerp(0.44+0.09*core,0.151+0.029*core,s.fairDay);
        const gain=scale*16384*(peak-extra+extra/(1+extra/room))/peak;
        const noise=this.grain[i&65535];
        image[k]=this.gamma[Math.min(16384,r*gain|0)]+noise;
        image[k+1]=this.gamma[Math.min(16384,g*gain|0)]+noise;
        image[k+2]=this.gamma[Math.min(16384,b*gain|0)]+noise;
        image[k+3]=255;
      }
    }
    if(s.night>0.01)this.starField(s);
    this.ctx.putImageData(this.image,0,0);
    if((s.poem===1||s.poem===2)&&s.night>.01){
      const g=this.ctx;g.save();g.globalCompositeOperation="lighter";
      for(let j=0;j<3;j++){
        const tt=T*(.34+.096*j)+j*27.233,f=(tt%1)*3.2;
        if(f>1.25)continue;
        const rnd=makeRng(1467+Math.floor(tt)),a=(rnd()-.5)*1.5,v=rnd()-.5;
        const x=w/2+Math.sin(a-s.yawRad+v*f*.66)/q;
        const y=h/2-(.43+.4*rnd()-s.pitchRad-.36*f)/q;
        if(Math.cos(a-s.yawRad)<.2)continue;
        g.globalAlpha=s.night*ease(0,.1,f)*ease(1.25,.42,f);
        const grad=g.createLinearGradient(x,y,x-v*.32/q,y-.17/q);grad.addColorStop(0,"#f5fbff");grad.addColorStop(1,"#86bcff00");
        g.strokeStyle=grad;g.lineWidth=1.3;g.beginPath();g.moveTo(x,y);g.lineTo(x-v*.32/q,y-.17/q);g.stroke();
      }
      g.restore();
    }
  }
}

function useSoftware(error){
  console.warn('Ciel Vivant : passage à la caméra 2D.',error);
  const layer=document.createElement('canvas');
  layer.id='softwareSky';layer.setAttribute('aria-hidden','true');
  $('glCanvas').before(layer);
  $('glCanvas').style.opacity='0';
  renderer=new SoftwareSky(layer);
}

// Particle motion and surface response live above either sky renderer.
class PrecipFx {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.impacts = [];
    this.hailStones = [];
    this.icicles = [];
    this.maxP = 520;
    this.flake=document.createElement('canvas');
    this.flake.width=this.flake.height=40;
    const flake=this.flake.getContext('2d');
    const soft=flake.createRadialGradient(20,20,0,20,20,20);
    soft.addColorStop(0,'#fff');soft.addColorStop(0.34,'#f1f7ffdc');
    soft.addColorStop(0.6,'#e8f2ff7a');soft.addColorStop(1,'#dbeaff00');
    flake.fillStyle=soft;flake.fillRect(0,0,40,40);
    this.w = 1; this.h = 1;
    this.rng = makeRng(20260916);
    this.stones = [];
    for (let i = 0; i < 42; i++) {
      this.stones.push({
        w: 28 + this.rng() * 34,
        h: 10 + this.rng() * 8,
        shade: 0.82 + this.rng() * 0.34,
        bump: (this.rng() - 0.5) * 3.5
      });
    }
    for (let i = 0; i < 28; i++) {
      this.icicles.push({ x: this.rng(), len: 0.35 + this.rng() * 0.9, w: 1.2 + this.rng() * 2.0 });
    }
    this.grass = [];
    for (let i = 0; i < 36; i++) {
      const side = i < 18 ? this.rng() * 0.16 : 0.84 + this.rng() * 0.16;
      this.grass.push({ x: side, h: 14 + this.rng() * 28, lean: (this.rng() - 0.5) * 14, ph: this.rng() * 6.28 });
    }
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clearAccum() {
    this.hailStones.length = 0;
    this.impacts.length = 0;
  }

  spawn(type, isShower, wind, w, h, fromTop) {
    const r = Math.random;
    const z = 0.25 + r() * 0.75; // depth: 1 = closest
    const shBoost = isShower ? 1.32 : 1.0;
    let kind = type;
    if (type === 'rain_snow_mix') kind = r() < 0.52 ? 'rain' : 'wet_snow';
    const p = {
      kind,
      x: r() * (w + 160) - 80,
      y: fromTop ? -15 - r() * 40 : r() * h,
      z,
      vx: 0, vy: 0,
      size: 1, len: 10,
      ph: r() * 6.28,
      rot: r() * 6.28,
      bounced: 0,
      life: 1
    };
    const wPush = (wind - 0.2) * 95 * z;
    switch (kind) {
      case 'rain':
      case 'freezing_rain':
        p.vy = (640 + r() * 340) * z * shBoost;
        p.vx = wPush * 1.15 + (isShower ? 55 : 18) * z;
        p.len = (16 + r() * 22) * z * shBoost;
        p.size = (0.9 + r() * 0.8) * z * (isShower ? 1.25 : 1.0);
        break;
      case 'drizzle':
      case 'freezing_drizzle':
        p.vy = (110 + r() * 90) * z;
        p.vx = wPush * 0.9 + (r() - 0.5) * 20;
        p.len = (3 + r() * 4) * z;
        p.size = (0.65 + r() * 0.45) * z;
        break;
      case 'snow':
        p.vy = (48 + r() * 62) * (0.45 + 0.55 * z) * (isShower ? 1.25 : 1.0);
        p.vx = wPush * 0.75;
        p.size = (1.6 + r() * 3.6) * (0.4 + 0.6 * z) * (isShower ? 1.22 : 1.0);
        break;
      case 'wet_snow':
        p.vy = (120 + r() * 95) * (0.5 + 0.5 * z);
        p.vx = wPush * 0.85;
        p.size = (2.8 + r() * 4.2) * (0.45 + 0.55 * z);
        break;
      case 'snow_grains':
        p.vy = (95 + r() * 65) * z;
        p.vx = wPush * 0.65;
        p.size = (0.9 + r() * 0.75) * (0.5 + 0.5 * z);
        break;
      case 'snow_pellets':
        p.vy = (270 + r() * 140) * z;
        p.vx = wPush * 0.7;
        p.size = (1.9 + r() * 1.9) * (0.5 + 0.5 * z);
        break;
      case 'small_hail':
        p.vy = (460 + r() * 180) * z;
        p.vx = wPush * 0.6;
        p.size = (2.0 + r() * 1.6) * (0.55 + 0.45 * z);
        break;
      case 'hail':
        p.vy = (650 + r() * 260) * z;
        p.vx = wPush * 0.55;
        p.size = (3.4 + r() * 3.2) * (0.55 + 0.45 * z);
        break;
      case 'heavy_hail':
        p.vy = (820 + r() * 320) * z;
        p.vx = wPush * 0.5;
        p.size = (6.0 + r() * 5.8) * (0.55 + 0.45 * z);
        break;
      case 'ice_pellets':
        p.vy = (500 + r() * 190) * z;
        p.vx = wPush * 0.5;
        p.size = (1.7 + r() * 1.5) * (0.55 + 0.45 * z);
        break;
      case 'diamond_dust':
        p.vy = (12 + r() * 24) * (0.4 + 0.6 * z);
        p.vx = (wPush * 0.25) + (r() - 0.5) * 10;
        p.size = (1.0 + r() * 1.8) * (0.45 + 0.55 * z);
        break;
    }
    return p;
  }

  updateAndDraw(dt, st, showFg) {
    const ctx = this.ctx, w = this.w, h = this.h;
    if(this.painted)ctx.clearRect(0,0,w,h);
    this.painted=false;
    if(app.compareSaved || (!showFg && (st.precipId==='none' || st.pDist==='far') && !this.particles.length && !this.impacts.length))return;
    this.painted=true;

    // Foreground parapet fades out when looking high up
    const pitchDeg = st.pitchRad * 180 / Math.PI;
    const fgAlpha = showFg ? Math.max(0, Math.min(1, 1 - (pitchDeg - 22) / 18)) : 0;
    const wallTop = h - Math.round(Math.min(54, h * 0.068)) + (1 - fgAlpha) * 65;

    // Ambient lighting estimate for particles & foreground
    const sunY = st.sunDir[1];
    const day = Math.max(0, Math.min(1, (sunY + 0.14) / 0.36));
    const dusk = Math.exp(-Math.pow((sunY - 0.02) * 11, 2));
    const moonL = Math.max(0, st.moonDir[1]) * st.moonFrac * 0.25;
    const cov = Math.min(1, st.lCov * 0.7 + st.mCov * 0.3);
    const lum = Math.max(0.11, day * (0.95 - cov * 0.38) + moonL + 0.08);
    const warmR = Math.round(255 * Math.min(1, 0.86 + dusk * 0.18));
    const warmG = Math.round(255 * Math.min(1, 0.90 - dusk * 0.08));
    const warmB = Math.round(255 * Math.min(1, 0.96 - dusk * 0.22));

    // Effective local particle density
    const pType = st.precipId;
    const distMul = st.pDist === 'here' ? 1.0 : (st.pDist === 'mid' ? 0.22 : 0.0);
    const pulse = st.pShower ? st.showerPulse : 1.0;
    const effInt = (pType === 'none') ? 0 : st.pInt * distMul * pulse;

    let targetCount = 0;
    if (effInt > 0.01) {
      const baseMap = {
        rain: 340, freezing_rain: 320, drizzle: 460, freezing_drizzle: 440,
        snow: 320, snow_grains: 340, snow_pellets: 220,
        small_hail: 200, hail: 130, heavy_hail: 82,
        ice_pellets: 240, diamond_dust: 220, rain_snow_mix: 340
      };
      targetCount = Math.min(this.maxP, Math.round((baseMap[pType] || 200) * effInt));
    }

    // Spawn/trim particles
    if (this.particles.length < targetCount) {
      const add=dt===0 ? targetCount-this.particles.length : Math.min(targetCount-this.particles.length,Math.max(4,Math.ceil(targetCount*dt*2.4)));
      const initial = this.particles.length < targetCount * 0.25;
      for (let i = 0; i < add; i++) {
        this.particles.push(this.spawn(pType, st.pShower, st.wind, w, h, !initial));
      }
    } else if (this.particles.length > targetCount) {
      this.particles.length=pType==='none' || dt===0 ? targetCount : Math.max(targetCount,this.particles.length-Math.ceil(240*dt));
    }

    // Update & draw particles
    const tNow = st.realTime;
    const hitY = fgAlpha > 0.2 ? wallTop + 3 : h + 4;
    const nextP = [];
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.bounced > 0) {
        p.vy += 980 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt * 2.0;
        if (p.y > hitY && p.bounced < 2 && (p.kind === 'hail' || p.kind === 'heavy_hail' || p.kind === 'ice_pellets')) {
          p.y = hitY;
          p.vy = -Math.abs(p.vy) * 0.38;
          p.vx *= 0.7;
          p.bounced++;
        }
        if (p.life <= 0 || p.y > h + 20) continue;
      } else {
        let sway = 0;
        if (p.kind === 'snow' || p.kind === 'wet_snow') sway = Math.sin(tNow * 1.9 + p.ph) * 28 * p.z;
        else if (p.kind === 'diamond_dust') sway = Math.sin(tNow * 0.9 + p.ph) * 14 * p.z;
        p.x += (p.vx + sway) * dt;
        p.y += p.vy * dt;
        p.rot += dt * (p.kind === 'snow' ? 0.8 : 2.5);

        if (p.y >= hitY) {
          // Foreground impact reactions
          if (fgAlpha > 0.25 && p.z > 0.52 && p.x > 0 && p.x < w) {
            if (p.kind === 'rain' || p.kind === 'freezing_rain') {
              if (this.impacts.length < 70 && Math.random() < 0.45) {
                this.impacts.push({ x: p.x, y: wallTop + 2 + Math.random() * 5, r: 1, maxR: 6 + p.size * 5, a: 0.55, type: 'ripple' });
              }
            } else if (p.kind === 'snow_pellets' || p.kind === 'small_hail' || p.kind === 'hail' || p.kind === 'heavy_hail' || p.kind === 'ice_pellets') {
              const rest = p.kind === 'snow_pellets' ? 0.26 : (p.kind === 'ice_pellets' ? 0.42 : (p.kind === 'heavy_hail' ? 0.46 : 0.38));
              p.y = hitY - 1;
              p.vy = -p.vy * rest * (0.65 + Math.random() * 0.5);
              p.vx = (Math.random() - 0.5) * (p.kind === 'heavy_hail' ? 220 : 120);
              p.bounced = 1;
              p.life = 0.7;
              if ((p.kind === 'hail' || p.kind === 'heavy_hail' || p.kind === 'small_hail') && this.hailStones.length < 110 && Math.random() < 0.35) {
                this.hailStones.push({ x: p.x / w, r: p.size * 0.52, off: (Math.random() - 0.5) * 4 });
              }
              if (this.impacts.length < 70) {
                this.impacts.push({ x: p.x, y: wallTop + 2, r: 1, maxR: p.size * 2.2, a: 0.65, type: 'chip' });
              }
              nextP.push(p);
              continue;
            }
          }
          if (nextP.length < targetCount && pType !== 'none') {
            nextP.push(this.spawn(pType, st.pShower, st.wind, w, h, true));
          }
          continue;
        }
        if (p.x < -120) p.x += w + 220;
        if (p.x > w + 120) p.x -= w + 220;
      }

      // Draw particle
      const a = Math.min(1, p.life * (0.28 + 0.58 * p.z) * (0.45 + 0.55 * lum));
      if (p.kind === 'rain' || p.kind === 'freezing_rain') {
        const dx = p.vx * (p.len / Math.max(1, p.vy));
        const wet=p.kind==='freezing_rain'?'211,233,255':`${warmR},${warmG},${warmB}`;
        if(p.z>0.78){
          const tail=ctx.createLinearGradient(p.x,p.y,p.x-dx,p.y-p.len);
          tail.addColorStop(0,`rgba(${wet},${a*0.63})`);
          tail.addColorStop(0.36,`rgba(${wet},${a*0.35})`);
          tail.addColorStop(1,`rgba(${wet},0)`);
          ctx.strokeStyle=tail;
        }else ctx.strokeStyle=`rgba(${wet},${a*0.41})`;
        ctx.lineWidth=p.size*(0.61+0.51*p.z);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx, p.y - p.len);
        ctx.stroke();
      } else if (p.kind === 'drizzle' || p.kind === 'freezing_drizzle') {
        ctx.fillStyle = `rgba(${warmR},${warmG},${warmB},${(a * 0.34).toFixed(3)})`;
        ctx.fillRect(p.x, p.y, p.size, p.len);
      } else if (p.kind === 'snow' || p.kind === 'wet_snow') {
        const sa = p.kind === 'wet_snow' ? a * 0.72 : a * 0.88;
        const blur=1+1.82*ease(0.89,1,p.z);
        const r=p.size*blur,ry=r*(0.85+0.17*Math.sin(p.rot));
        ctx.globalAlpha=sa/Math.sqrt(blur);
        ctx.drawImage(this.flake,p.x-r,p.y-ry,2*r,2*ry);
        if(p.size>3.2 && blur<1.25)ctx.drawImage(this.flake,p.x-r*0.22,p.y-ry*0.1,r,ry);
        ctx.globalAlpha=1;
      } else if (p.kind === 'snow_grains') {
        ctx.fillStyle = `rgba(${warmR},${warmG},${warmB},${(a * 0.75).toFixed(3)})`;
        ctx.fillRect(p.x, p.y, p.size * 1.4, p.size * 0.85);
      } else if (p.kind === 'snow_pellets') {
        // Opaque matte white conical/round pellet
        ctx.fillStyle = `rgba(244,246,250,${(a * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ice_pellets') {
        // Clear glassy sphere with bright specular dot
        ctx.strokeStyle = `rgba(220,238,255,${(a * 0.85).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${(a * 0.95).toFixed(3)})`;
        ctx.fillRect(p.x - p.size * 0.25, p.y - p.size * 0.25, 1.3, 1.3);
      } else if (p.kind === 'small_hail' || p.kind === 'hail' || p.kind === 'heavy_hail') {
        const rad = p.size * 0.58;
        ctx.fillStyle = `rgba(225,236,246,${(a * 0.88).toFixed(3)})`;
        ctx.beginPath();
        if (p.kind === 'heavy_hail') {
          // Slightly irregular chunky stone
          ctx.ellipse(p.x, p.y, rad * 1.12, rad * 0.88, p.rot, 0, Math.PI * 2);
        } else {
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        }
        ctx.fill();
        // Bright highlight + subtle motion tail
        ctx.fillStyle = `rgba(255,255,255,${(a * 0.9).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x - rad * 0.3, p.y - rad * 0.3, Math.max(0.9, rad * 0.32), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'diamond_dust') {
        const tw = Math.pow(0.5 + 0.5 * Math.sin(tNow * 6.5 + p.ph * 7), 4);
        const da = (0.18 + 0.82 * tw) * (0.4 + 0.6 * p.z);
        ctx.fillStyle = `rgba(255,250,240,${da.toFixed(3)})`;
        ctx.fillRect(p.x - 0.6, p.y - 0.6, 1.4, 1.4);
        if (tw > 0.65) {
          const gl = (2 + p.size * 2.6) * tw;
          ctx.strokeStyle = `rgba(255,248,232,${(da * 0.85).toFixed(3)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(p.x - gl, p.y); ctx.lineTo(p.x + gl, p.y);
          ctx.moveTo(p.x, p.y - gl); ctx.lineTo(p.x, p.y + gl);
          ctx.stroke();
        }
      }
      nextP.push(p);
    }
    this.particles = nextP;

    // Draw subtle low foreground dry-stone parapet, fence post, wire & grass
    if (fgAlpha > 0.02) {
      this.drawForeground(ctx, w, h, wallTop, fgAlpha, st, lum, dusk, tNow);
    }

    // Update & draw impacts (ripples & bounce chips)
    const nextImp = [];
    for (let i = 0; i < this.impacts.length; i++) {
      const im = this.impacts[i];
      im.r += (im.type === 'ripple' ? 28 : 22) * dt;
      im.a -= dt * (im.type === 'ripple' ? 1.4 : 2.6);
      if (im.a <= 0 || im.r > im.maxR) continue;
      if (fgAlpha > 0.15) {
        ctx.strokeStyle = `rgba(${warmR},${warmG},${warmB},${(im.a * fgAlpha * lum).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (im.type === 'ripple') {
          ctx.ellipse(im.x, im.y, im.r, im.r * 0.28, 0, 0, Math.PI * 2);
        } else {
          ctx.arc(im.x, im.y - im.r * 0.2, im.r * 0.35, Math.PI, 0);
        }
        ctx.stroke();
      }
      nextImp.push(im);
    }
    this.impacts = nextImp;
  }

  drawForeground(ctx, w, h, wallTop, alpha, st, lum, dusk, tNow) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const shift = ((st.yawRad / (Math.PI * 2)) * 900) % 900;

    // Stone base color responding to daylight, dusk warmth & wetness
    const wetDark=(1-st.gWet*0.42)*(0.33+0.67*lum);
    const sr = Math.round((46 + 52 * lum + 24 * dusk) * wetDark);
    const sg = Math.round((46 + 50 * lum + 10 * dusk) * wetDark);
    const sb = Math.round((48 + 52 * lum - 4 * dusk) * wetDark);

    // Subtle wooden fence post & thin wire on right (for icicles/snow/glaze readability)
    const postX = w * 0.88 - ((((shift * 0.14) % 60) + 60) % 60);
    const postTop = wallTop - 64;
    const wireY = wallTop - 44;
    ctx.strokeStyle = `rgb(${Math.max(10, sr - 12)},${Math.max(10, sg - 12)},${Math.max(12, sb - 10)})`;
    ctx.lineWidth = 1.2 + st.gIce * 2.0;
    ctx.beginPath();
    ctx.moveTo(w * 0.62, wireY + 5);
    ctx.quadraticCurveTo((w * 0.62 + postX) * 0.5, wireY + 11, postX, wireY);
    ctx.quadraticCurveTo((postX + w) * 0.5, wireY + 6, w + 10, wireY + 2);
    ctx.stroke();

    // Glaze ice & icicles along the wire (freezing rain / freezing drizzle)
    if (st.gIce > 0.05) {
      ctx.strokeStyle = `rgba(210,234,255,${(st.gIce * 0.72).toFixed(2)})`;
      ctx.lineWidth = 1.0 + st.gIce * 1.6;
      ctx.beginPath();
      ctx.moveTo(w * 0.62, wireY + 4);
      ctx.quadraticCurveTo((w * 0.62 + postX) * 0.5, wireY + 10, postX, wireY - 1);
      ctx.stroke();
      // Tiny icicles
      ctx.fillStyle = `rgba(215,238,255,${(st.gIce * 0.78).toFixed(2)})`;
      for (const ic of this.icicles) {
        const ix = w * (0.64 + ic.x * 0.34);
        const t = Math.max(0, Math.min(1, (ix - w * 0.62) / Math.max(1, postX - w * 0.62)));
        const iy = ix < postX ? (wireY + 5 + 6 * Math.sin(t * Math.PI)) : wireY + 3;
        const il = ic.len * 13 * st.gIce;
        ctx.beginPath();
        ctx.moveTo(ix - ic.w * 0.5, iy);
        ctx.lineTo(ix + ic.w * 0.5, iy);
        ctx.lineTo(ix, iy + il);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Wooden post
    ctx.fillStyle = `rgb(${Math.max(12, sr - 8)},${Math.max(10, sg - 12)},${Math.max(10, sb - 14)})`;
    ctx.fillRect(postX - 5, postTop, 10, wallTop - postTop + 6);
    if (st.gSnow > 0.05) {
      const sn = Math.round(180 + 70 * lum);
      ctx.fillStyle = `rgb(${sn},${sn + 3},${Math.min(255, sn + 10)})`;
      ctx.beginPath();
      ctx.ellipse(postX, postTop, 6, 1.5 + st.gSnow * 3.5, 0, Math.PI, 0);
      ctx.fill();
    }

    // Swaying grass blades at left/right corners
    ctx.strokeStyle = `rgb(${Math.max(10, sr - 14)},${Math.max(14, sg - 4)},${Math.max(10, sb - 16)})`;
    ctx.lineWidth = 1.4;
    for (const g of this.grass) {
      const gx = g.x * w;
      const sway = Math.sin(tNow * (1.4 + st.wind) + g.ph) * (4 + st.wind * 7);
      ctx.beginPath();
      ctx.moveTo(gx, wallTop + 6);
      ctx.quadraticCurveTo(gx + g.lean * 0.4 + sway * 0.5, wallTop - g.h * 0.5, gx + g.lean + sway, wallTop - g.h);
      ctx.stroke();
    }

    // Low dry-stone coping wall (Aubrac basalt/granite)
    const wallGrad = ctx.createLinearGradient(0, wallTop, 0, h);
    wallGrad.addColorStop(0, `rgb(${sr + 8},${sg + 8},${sb + 8})`);
    wallGrad.addColorStop(0.25, `rgb(${sr - 6},${sg - 6},${sb - 5})`);
    wallGrad.addColorStop(1, `rgb(${Math.max(6, sr - 26)},${Math.max(6, sg - 26)},${Math.max(8, sb - 24)})`);
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, wallTop + 2, w, h - wallTop);

    // Individual coping stone joints
    let x = -(shift % 52) - 52;
    let idx = 0;
    while (x < w + 60) {
      const s = this.stones[idx % this.stones.length];
      const cr = Math.round(sr * s.shade), cg = Math.round(sg * s.shade), cb = Math.round(sb * s.shade);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(x, wallTop + s.bump * 0.4, s.w - 1.5, 9);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x + s.w - 1.5, wallTop, 1.5, 11);
      x += s.w;
      idx++;
    }

    if(!this.grit){
      this.grit=document.createElement('canvas');
      this.grit.width=512;this.grit.height=64;
      const grain=this.grit.getContext('2d'),pixels=grain.createImageData(512,64);
      for(let j=0;j<pixels.data.length;j+=4){
        const sx=(j/4)%512,sy=Math.floor(j/2048);
        const r=this.rng()-0.5+simplex(sx/22,sy/7)*0.46+simplex(sx/5,sy/3)*0.32;
        pixels.data[j]=pixels.data[j+1]=pixels.data[j+2]=r>0?240:6;
        pixels.data[j+3]=Math.abs(r)*(r>0?78:155);
      }
      grain.putImageData(pixels,0,0);
    }
    ctx.globalAlpha=alpha*(0.12+0.88*lum);
    for(let sx=-(shift%512);sx<w;sx+=512)ctx.drawImage(this.grit,sx,wallTop+2,512,64);
    ctx.globalAlpha=alpha;
    // Wet sheen / puddle reflection strip on coping stone
    if (st.gWet > 0.05) {
      const refA = st.gWet * (0.22 + 0.25 * lum);
      const pg = ctx.createLinearGradient(0, wallTop, 0, wallTop + 7);
      pg.addColorStop(0, `rgba(${180 + dusk * 60 | 0},${195 + dusk * 20 | 0},${220 - dusk * 40 | 0},${refA.toFixed(2)})`);
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.fillRect(0, wallTop, w, 7);
    }

    // Clear-ice glaze highlight on coping stone
    if (st.gIce > 0.05) {
      ctx.fillStyle = `rgba(215,238,255,${(st.gIce * 0.52).toFixed(2)})`;
      ctx.fillRect(0, wallTop - 1, w, 2.5 + st.gIce * 2.5);
    }

    // Snow cap accumulation on coping stone
    if (st.gSnow > 0.03) {
      const sn = Math.round(165 + 85 * lum);
      ctx.fillStyle = `rgba(${sn + (dusk * 18 | 0)},${sn + 2},${Math.min(255, sn + 12)},${Math.min(1, st.gSnow * 1.15).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, wallTop + 5);
      const thick = 2 + st.gSnow * 9;
      for (let sx = 0; sx <= w; sx += 24) {
        const und = Math.sin(sx * 0.045 + 1.2) * 2.2 * st.gSnow;
        ctx.lineTo(sx, wallTop - thick + 3 + und);
      }
      ctx.lineTo(w, wallTop + 5);
      ctx.closePath();
      ctx.fill();
    }

    // Accumulated hailstones on coping ledge
    if (this.hailStones.length > 0 && st.gHail > 0.02) {
      ctx.fillStyle = `rgba(232,240,248,${(0.75 * Math.min(1, st.gHail * 1.6)).toFixed(2)})`;
      for (const hs of this.hailStones) {
        ctx.beginPath();
        ctx.arc(hs.x * w, wallTop + 2 + hs.off * 0.5, Math.max(1.2, hs.r), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

/* ============================================================================
   7. PROCEDURAL WEB AUDIO (wind, rain, drizzle, snow, hail)
   ============================================================================ */
class SkyAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.volume = 0.55;
    this.tickTimer = 0;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC({latencyHint:0.12});
    this.ctx = ctx;

    // 3-second pink-ish noise buffer
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.12) * 1.4;
      }
    }

    for(let i=0;i<buf.numberOfChannels;i++){const ch=buf.getChannelData(i);for(let j=0;j<288;j++){ch[j]*=j/288;ch[ch.length-1-j]*=j/288}}
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.guard=ctx.createDynamicsCompressor();this.guard.threshold.value=-9;this.guard.ratio.value=8;
    // [vague 3] la sortie commune (briques/son/sortie.js) après la garde d'origine : réglages neutres, ajustement −0,85 dB (le rattrapage
    // du compresseur au repos) : niveau inchangé, plafond strict à −0,3 dBFS
    this.master.connect(this.guard).connect(window.SORTIE_AUDIO ? SORTIE_AUDIO.creer(ctx, { reglages: { ajustement: -0.85 } }).entree : ctx.destination);

    // Wind bed
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buf; windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 260;
    this.windFilter.Q.value = 1.1;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter).connect(this.windGain).connect(this.master);
    windSrc.start();

    // Rain / drizzle bed
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buf; rainSrc.loop = true;
    this.rainHP = ctx.createBiquadFilter();
    this.rainHP.type = 'highpass';
    this.rainHP.frequency.value = 650;
    this.rainLP = ctx.createBiquadFilter();
    this.rainLP.type = 'lowpass';
    this.rainLP.frequency.value = 4200;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(this.rainHP).connect(this.rainLP).connect(this.rainGain).connect(this.master);
    rainSrc.start();

    // Soft snow / ambient hush bed
    const snowSrc = ctx.createBufferSource();
    snowSrc.buffer = buf; snowSrc.loop = true;
    this.snowLP = ctx.createBiquadFilter();
    this.snowLP.type = 'lowpass';
    this.snowLP.frequency.value = 320;
    this.snowGain = ctx.createGain();
    this.snowGain.gain.value = 0;
    snowSrc.connect(this.snowLP).connect(this.snowGain).connect(this.master);
    snowSrc.start();

    this.noiseBuf = buf;
  }

  toggle() {
    this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.enabled ? this.volume * 0.42 : 0, now, 0.25);
    return this.enabled;
  }

  setVolume(v) {
    this.volume = v;
    if (this.ctx && this.enabled) {
      this.master.gain.setTargetAtTime(this.volume * 0.42, this.ctx.currentTime, 0.12);
    }
  }

  triggerTap(freq, dur, gainVal, q) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = freq;
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(now, Math.random() * 2.2, dur + 0.02);
  }

  update(dt, st) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const t = st.realTime;
    const gust = 0.65 + 0.35 * Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1.1);
    const p = st.precipId;
    const distMul = st.pDist === 'here' ? 1.0 : (st.pDist === 'mid' ? 0.35 : 0.06);
    const pulse = st.pShower ? st.showerPulse : 1.0;
    const pI = (p === 'none') ? 0 : st.pInt * distMul * pulse;

    const isSnow = (p === 'snow' || p === 'snow_grains');
    const isRain = (p === 'rain' || p === 'freezing_rain' || p === 'rain_snow_mix');
    const isDrizzle = (p === 'drizzle' || p === 'freezing_drizzle');
    const isHail = (p === 'small_hail' || p === 'hail' || p === 'heavy_hail');
    const isPellet = (p === 'ice_pellets' || p === 'snow_pellets');

    // Wind (muffled softly during snowfall)
    const wFreq = (190 + st.wind * 210 * gust) * (isSnow ? 0.58 : 1.0);
    const wGain = Math.min(0.45, (0.04 + st.wind * 0.14 * gust) * (isSnow ? 0.62 : 1.0));
    this.windFilter.frequency.setTargetAtTime(wFreq, now, 0.25);
    this.windGain.gain.setTargetAtTime(wGain, now, 0.25);

    // Rain / drizzle
    let rG = 0, rHP = 700, rLP = 4000;
    if (isRain) { rG = pI * (p === 'rain_snow_mix' ? 0.24 : 0.38); rHP = st.pShower ? 480 : 680; rLP = st.pShower ? 5600 : 3800; }
    else if (isDrizzle) { rG = pI * 0.14; rHP = 1800; rLP = 5200; }
    else if (isHail) { rG = pI * 0.22; rHP = 900; rLP = 4800; }
    this.rainHP.frequency.setTargetAtTime(rHP, now, 0.2);
    this.rainLP.frequency.setTargetAtTime(rLP, now, 0.2);
    this.rainGain.gain.setTargetAtTime(rG, now, 0.25);

    // Snow velvety hush
    this.snowGain.gain.setTargetAtTime(isSnow ? pI * 0.12 : 0, now, 0.3);

    // Discrete percussive taps for hail, ice pellets, snow pellets, freezing rain
    if ((isHail || isPellet || p === 'freezing_rain') && pI > 0.08 && st.pDist !== 'far') {
      const rate = p === 'heavy_hail' ? 28 : (p === 'hail' ? 38 : (p === 'small_hail' ? 48 : (p === 'ice_pellets' ? 42 : (p === 'snow_pellets' ? 24 : 18))));
      this.tickTimer += dt * rate * pI;
      while (this.tickTimer >= 1) {
        this.tickTimer -= 1;
        if (p === 'heavy_hail') this.triggerTap(650 + Math.random() * 900, 0.055, 0.28 + Math.random() * 0.18, 2.2);
        else if (p === 'hail') this.triggerTap(1200 + Math.random() * 1400, 0.038, 0.16 + Math.random() * 0.12, 3.0);
        else if (p === 'small_hail') this.triggerTap(2100 + Math.random() * 1800, 0.025, 0.09 + Math.random() * 0.06, 3.5);
        else if (p === 'ice_pellets') this.triggerTap(2800 + Math.random() * 2200, 0.020, 0.08 + Math.random() * 0.05, 4.5);
        else if (p === 'snow_pellets') this.triggerTap(950 + Math.random() * 650, 0.028, 0.05, 1.8);
        else if (p === 'freezing_rain') this.triggerTap(3400 + Math.random() * 1800, 0.016, 0.04, 5.0);
      }
    } else {
      this.tickTimer = 0;
    }
  }
}
/* ============================================================================
   8. SIMULATION STATE, ASTRONOMY, UI, TOUCH & BOOT
   ============================================================================ */
const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
SITES.belle={name:'Belle-Île',lat:47.35,lng:-3.15,tzSummer:2,tzWinter:1,label:'Belle-Île-en-Mer · 47,35° N, 3,15° O'};
SITES.dune={name:'Dune du Pilat',lat:44.58,lng:-1.21,tzSummer:2,tzWinter:1,label:'Dune du Pilat · 44,58° N, 1,21° O'};
SITES.chamonix={name:'Chamonix',lat:45.92,lng:6.87,tzSummer:2,tzWinter:1,label:'Chamonix · 45,92° N, 6,87° E'};
SITES.tromso={name:'Tromsø',lat:69.65,lng:18.96,tzSummer:2,tzWinter:1,label:'Tromsø · 69,65° N, 18,96° E'};
const SITE_KEYS = Object.keys(SITES);
const PRECIP_INDEX = Object.fromEntries(PRECIP_TYPES.map((p, i) => [p.id, i]));
const MONTHS_FR = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function wrapDeg(d) { return ((d % 360) + 360) % 360; }
function shortAngleDiff(from, to) { return ((to - from + 540) % 360) - 180; }
function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function fmtHour(h) {
  h = ((h % 24) + 24) % 24;
  let hh = Math.floor(h), mm = Math.floor((h - hh) * 60+1e-7);
  if (mm === 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${pad2(hh)}:${pad2(mm)}`;
}
function dirLabel(deg) {
  const dirs = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSO','SO','OSO','O','ONO','NO','NNO'];
  return dirs[Math.round(wrapDeg(deg) / 22.5) % 16];
}
function azAltToVec(compassAzDeg, altRad) {
  const az = compassAzDeg * DEG;
  const ca = Math.cos(altRad);
  return [Math.sin(az) * ca, Math.sin(altRad), -Math.cos(az) * ca];
}
function moonPhaseName(p) {
  if (p < 0.03 || p > 0.97) return 'Nouvelle Lune';
  if (p < 0.22) return 'Premier croissant';
  if (p < 0.28) return 'Premier quartier';
  if (p < 0.47) return 'Gibbeuse croissante';
  if (p < 0.53) return 'Pleine Lune';
  if (p < 0.72) return 'Gibbeuse décroissante';
  if (p < 0.78) return 'Dernier quartier';
  return 'Dernier croissant';
}

// Application state
const app = {
  dateStr: '2026-09-16',
  site: 'aubrac',
  hour: 19.38,       // local site solar/civil hour [0, 24)
  playing: true, scrubbing:false, ev:0, aurora:1, capture:false, manualDistance:false,
  speed: 12,         // sim seconds per real second
  story: true,
  activePreset: 'story_aubrac',
  multiLayer: false,
  autoCloud: true,
  showFg: true,
  uiHidden: false,
  drawerOpen: false,
  selectedGenus: 'Cb',
  compareSaved: null,

  // Camera
  yaw: 258,          // compass deg (0=N, 90=E, 180=S, 270=O)
  pitch: 11,         // deg above horizon -> sky occupies ~85%
  fov: 58,           // vertical deg
  yawVel: 0,
  pitchVel: 0,
  targetYaw: null,
  targetPitch: null,

  // Target weather (set by user or story timeline)
  sky: {
    high: 'Ci', hSp: 1, hVar: 0, hFeat: 0, hCov: 0.32,
    mid:  'Ac', mSp: 0, mVar: 0, mFeat: 2, mCov: 0.30,
    low:  'Cb', lSp: 1, lVar: 0, lFeat: 128|8|2, lCov: 0.56,
    turb: 1.28, wind: 0.98, evo: 1.0,
    precip: 'rain', regime: 'shower', pDist: 'far', pInt: 0.70,
    hero: 0.92, heroAz: 286, heroDist: 22, moonGap: 0.0,
    label: 'L’averse dorée · derniers rayons'
  },

  // Smoothed render parameters
  cur: {
    hCov: 0.32, mCov: 0.30, lCov: 0.56, turb: 1.28, wind: 0.98,
    pInt: 0.70, hero: 0.92, heroAz: 286, moonGap: 0.0, exposure: 1.05
  },

  // Ground accumulation [0..1]
  ground: { wet: 0, snow: 0, ice: 0, hail: 0 },

  // Clocks
  realTime: 0,
  cloudTime: 42.0,
  evoTime: 18.0,
  lastInteract: performance.now(),
  ephem: null,
  firedEvents: new Set(),
  toastTimer: null,
  toastAim: null
};

// Parse dateStr + hour -> UTC Date using site's own offset
function siteMidnightUtcMs(dateStr, siteKey) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const off = siteUtcOffsetHours(siteKey, y, m, d);
  return Date.UTC(y, m - 1, d, 0, 0, 0) - off * 3600000;
}
function dateAtHour(hour) {
  return new Date(siteMidnightUtcMs(app.dateStr, app.site) + hour * 3600000);
}
function utcDateToSiteHour(dt) {
  if (!dt || isNaN(dt.getTime())) return null;
  const t0 = siteMidnightUtcMs(app.dateStr, app.site);
  return (dt.getTime() - t0) / 3600000;
}

function computeEphemeris() {
  const s = SITES[app.site];
  const t0 = siteMidnightUtcMs(app.dateStr, app.site);
  const noon = new Date(t0 + 12 * 3600000);
  const st = EPH.getTimes(noon, s.lat, s.lng);
  const mt = EPH.getMoonTimesWindow(t0, s.lat, s.lng);
  const mi = EPH.getMoonIllumination(noon);
  app.ephem = {
    sunrise: utcDateToSiteHour(st.sunrise),
    sunset: utcDateToSiteHour(st.sunset),
    dawn: utcDateToSiteHour(st.dawn),
    dusk: utcDateToSiteHour(st.dusk),
    nauticalDawn: utcDateToSiteHour(st.nauticalDawn),
    nauticalDusk: utcDateToSiteHour(st.nauticalDusk),
    goldenHour: utcDateToSiteHour(st.goldenHour),
    goldenHourEnd: utcDateToSiteHour(st.goldenHourEnd),
    solarNoon: utcDateToSiteHour(st.solarNoon),
    moonrise: utcDateToSiteHour(mt.rise),
    moonset: utcDateToSiteHour(mt.set),
    moonAlwaysUp: !!mt.alwaysUp,
    moonAlwaysDown: !!mt.alwaysDown,
    moonFracNoon: mi.fraction,
    moonPhaseNoon: mi.phase
  };
  const [y,m,d]=app.dateStr.split('-').map(Number);
  $('hudDate').textContent=`${d} ${MONTHS_FR[m-1]} ${y}`;
  $('hudSite').textContent=$('siteSelect').selectedOptions[0].textContent;
  document.querySelector('.brand-sub').textContent=SITES[app.site].label;
  $('polarSettings').hidden=!['laponie','tromso'].includes(app.site);
  $('lights').value=Math.round(app.aurora*100);
  $('lightsValue').textContent=`${$('lights').value} %`;
  renderTimelineChrome();
  renderEphemerisCard();
}

function evalStoryAt(hour) {
  const kf = STORY_KEYFRAMES;
  let a = kf[0], b = kf[kf.length - 1];
  for (let i = 0; i < kf.length - 1; i++) {
    if (hour >= kf[i].h && hour <= kf[i + 1].h) { a = kf[i]; b = kf[i + 1]; break; }
  }
  const span = Math.max(0.001, b.h - a.h);
  const raw = clamp((hour - a.h) / span, 0, 1);
  const t = raw * raw * (3 - 2 * raw);
  const pick = t < 0.5 ? a : b;
  const sk = app.sky;
  sk.high = pick.high; sk.hSp = pick.hSp; sk.hVar = pick.hVar; sk.hFeat = 0;
  sk.mid  = pick.mid;  sk.mSp = pick.mSp; sk.mVar = pick.mVar; sk.mFeat = pick.mFeat;
  sk.low  = pick.low;  sk.lSp = pick.lSp; sk.lVar = pick.lVar; sk.lFeat = pick.lFeat;
  sk.hCov = lerp(a.hCov, b.hCov, t);
  sk.mCov = lerp(a.mCov, b.mCov, t);
  sk.lCov = lerp(a.lCov, b.lCov, t);
  sk.turb = lerp(a.turb, b.turb, t);
  sk.wind = lerp(a.wind, b.wind, t);
  sk.precip = pick.precip;
  sk.regime = pick.regime;
  sk.pDist = pick.pDist;
  sk.pInt = lerp(a.pInt, b.pInt, t);
  sk.hero = lerp(a.hero, b.hero, t);
  sk.heroAz = lerp(a.heroAz, b.heroAz, t);
  sk.moonGap = lerp(a.gap, b.gap, t);
  sk.label = pick.label;
}

function getAstro(hour) {
  const s = SITES[app.site];
  const dt = dateAtHour(hour);
  const sp = EPH.getPosition(dt, s.lat, s.lng);
  const mp = EPH.getMoonPosition(dt, s.lat, s.lng);
  const mi = EPH.getMoonIllumination(dt);
  const sunAz = wrapDeg(sp.azimuth * RAD + 180);
  const moonAz = wrapDeg(mp.azimuth * RAD + 180);
  const h=Math.max(-1,sp.altitude*RAD);
  const sunAlt = sp.altitude;   // hauteur apparente (réfraction comprise)
  const moonAlt = mp.altitude;  // parallaxe et réfraction comprises
  return {
    sunAz, sunAlt, sunDir: azAltToVec(sunAz,sunAlt),
    moonAz, moonAlt, moonDir: azAltToVec(moonAz,moonAlt),
    moonFrac: mi.fraction, moonPhase: mi.phase,
    lst: EPH.getSiderealTime(dt,s.lng)%(Math.PI*2),
    latRad: s.lat * DEG
  };
}

// [Lot 6] ce que le rendu ajoute au ciel : les planètes, les axes de la Lune, les éclipses (Soleil et Lune)
// Éclipse de Soleil : les diamètres de Nimbus sont agrandis pour la tablette (Soleil 1,0°, Lune 1,35°) ; pendant une éclipse, la Lune prend
// le rayon du Soleil multiplié par le rapport vrai Lune / Soleil, et son écart au Soleil est multiplié du même facteur que le Soleil :
// le recouvrement à l'écran est celui du ciel (même part de disque cachée), la surface cachée est calculée sur les vrais rayons.
function aireCachee(R, r, d) {      // part de la surface du disque de rayon R cachée par un disque de rayon r à la distance d
  if (d >= R + r) return 0;
  if (d <= Math.abs(R - r)) return r >= R ? 1 : (r * r) / (R * R);
  const a = r * r * Math.acos((d * d + r * r - R * R) / (2 * d * r)) + R * R * Math.acos((d * d + R * R - r * r) / (2 * d * R))
    - 0.5 * Math.sqrt((-d + r + R) * (d + r - R) * (d - r + R) * (d + r + R));
  return a / (Math.PI * R * R);
}
function getSkyExtras(hour, astro) {
  const s = SITES[app.site], dtm = dateAtHour(hour);
  // planètes et axes de la Lune : reprises toutes les 3 s du ciel (0,01° de mouvement)
  const cle = Math.round(+dtm / 3000) + ':' + s.lat + ':' + s.lng, garde = getSkyExtras.garde && getSkyExtras.garde.cle === cle ? getSkyExtras.garde : (getSkyExtras.garde = { cle, moonAxes: EPH.getMoonAxes(dtm, s.lat, s.lng), planets: EPH.getPlanets(dtm, s.lat, s.lng) });
  const planets = garde.planets.map(p => {
    const v = azAltToVec(wrapDeg(p.azimuth * RAD + 180), p.altitude);
    const ext = 0.35 + 0.65 * ease(0.0, 0.2, v[1]);          // l'air épais près de l'horizon : plus terne
    const w = clamp(0.5 + 0.4 * (1.2 - p.mag), 0.55, 2.3) * ext * ease(-0.012, 0.02, v[1]);
    return [v[0], v[1], v[2], w];
  });
  const out = { planets, moonAxes: garde.moonAxes, moonDir: astro.moonDir, moonFrac: astro.moonFrac, moonR: 0.0118, shadow: null, sunVis: 1, eclDim: 1, obsc: 0, lumiereLune: 1 };
  // éclipse de Lune (pleine Lune près d'un nœud) : géométrie de l'ombre en rayons lunaires ; la lumière du disque entier gouverne la lumière de lune du paysage
  if (astro.moonFrac > 0.9) {
    const sh = EPH.getShadow(dtm, s.lat, s.lng);
    if (Math.hypot(...sh.off) < sh.rp + 1.2) {
      out.shadow = sh;
      const md = astro.moonDir, ref = Math.abs(md[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
      const e1 = norm3(crossV(ref, md)), e2 = crossV(md, e1);
      let somme = 0, n = 0;
      for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const x = i / 6.2, y = j / 6.2, r2 = x * x + y * y; if (r2 > 1) continue;
        const z = Math.sqrt(1 - r2), nw = [e1[0] * x + e2[0] * y - md[0] * z, e1[1] * x + e2[1] * y - md[1] * z, e1[2] * x + e2[2] * y - md[2] * z];
        let v = [sh.off[0] + nw[0], sh.off[1] + nw[1], sh.off[2] + nw[2]];
        const d = v[0] * sh.axe[0] + v[1] * sh.axe[1] + v[2] * sh.axe[2];
        v = [v[0] - sh.axe[0] * d, v[1] - sh.axe[1] * d, v[2] - sh.axe[2] * d];
        const rho = Math.hypot(v[0], v[1], v[2]), depth = clamp(rho / sh.ru, 0, 1);
        const umb = ease(sh.ru * 1.035, sh.ru * 0.965, rho), pen = 1 - 0.6 * ease(sh.rp, sh.ru, rho) ** 2;
        const dedans = (0.02 + 0.13 * depth * depth * (3 - 2 * depth)) * (1 + 2.2 * ease(0.75, 1, depth)) * 0.48;
        somme += pen + (dedans - pen) * umb; n++;
      }
      out.lumiereLune = somme / n; out.moonFrac = astro.moonFrac * out.lumiereLune;
    }
  }
  // éclipse de Soleil (nouvelle Lune près d'un nœud)
  if (astro.moonFrac < 0.06 && astro.sunAlt > -0.05) {
    const m = EPH.getSunMoonSeparation(dtm, s.lat, s.lng);
    if (m.sep < 0.12) {
      const k = 0.0088 / m.rs, w = ease(0.1, 0.05, m.sep), ke = 1 + (k - 1) * w, sd = astro.sunDir, md = astro.moonDir;
      out.moonDir = norm3([sd[0] + (md[0] - sd[0]) * ke, sd[1] + (md[1] - sd[1]) * ke, sd[2] + (md[2] - sd[2]) * ke]);
      out.moonR = 0.0118 + (0.0088 * m.rm / m.rs - 0.0118) * w;
      out.obsc = aireCachee(m.rs, m.rm, m.sep); out.sunVis = 1 - out.obsc;
      out.eclDim = (1 - 0.45 * out.obsc * out.obsc) * (1 - 0.92 * ease(0.9, 1, out.obsc));
    }
  }
  return out;
}
const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

function aimAt(azDeg, altDeg) {
  app.freeView=true;
  app.targetYaw = wrapDeg(azDeg);
  app.targetPitch = clamp(altDeg, 2, 68);
  app.yawVel = 0;
  app.pitchVel = 0;
}

function showToast(text, aimTarget) {
  const el = document.getElementById('eventToast');
  const txt = document.getElementById('eventToastText');
  const btn = document.getElementById('eventToastBtn');
  txt.textContent = text;
  app.toastAim = aimTarget || null;
  btn.style.display = aimTarget ? 'inline-block' : 'none';
  el.classList.add('show');
  clearTimeout(app.toastTimer);
  app.toastTimer = setTimeout(() => el.classList.remove('show'), 7000);
}

// ---------------------------------------------------------------------------
// UI REFERENCES & RENDERING
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);
let renderer, fx, audio;
let compassCtx;

function frameCumulus(){
  const aspect=innerWidth/Math.max(1,innerHeight);
  const vertical=clamp(2*Math.atan(0.417/Math.max(aspect,0.1))*RAD,58,76);
  const portrait=ease(1.08,0.55,aspect);
  app.fov=vertical;
  app.yaw=270+3.7*portrait;
  app.pitch=Math.atan((0.437-0.03*portrait)*Math.tan(vertical*DEG/2))*RAD;
  app.targetYaw=app.targetPitch=null;
}

function applyPreset(id, instant) {
  const pr = PRESETS.find(p => p.id === id);
  if (!pr) return;
  if(app.compareSaved)setPlaying(app.compareSaved.playing);
  $('eventToast').classList.remove('show');
  app.activePreset = id;
  if(renderer)renderer.saut=true;
  performanceMode=theatre.some(s=>s[0]===id)?id:'';
  stormOn=ORAGES.includes(id);
  stageFX.reset();updateStorm();
  app.opening=id;
  app.compareSaved = null;
  $('btnCompare').classList.remove('active');
  $('btnCompare').textContent='Comparer avec un ciel clair';
  app.aurora=id==='aurora'?1:(pr.sky?.aurora||0);
  if(dream!==(id==='dream'))maps.cumulus=null;
  dream=id==='dream';shape=0;
  $('guess').hidden=!dream;
  $('clue').textContent='Un indice';
  $('journey').hidden=!trip;
  
  app.manualDistance=false;
  app.fov=pr.fov||58;
  app.fovMin=pr.fov?12:38;
  app.track=pr.track||null; app.trackLift=pr.lift||0;
  app.sky.evo=1;
  fx.particles.length=0;
  app.yawVel=app.pitchVel=0;
  app.cloudTime=42;
  app.evoTime=18;
  app.dateStr = pr.date;
  app.site = pr.site;
  app.hour = pr.hour;
  app.speed = pr.speed;
  app.story = !!pr.story;
  app.firedEvents.clear();
  $('dateInput').value = pr.date;
  $('siteSelect').value = pr.site;
  $('chkStory').checked = app.story;

  if (pr.story) {
    evalStoryAt(app.hour);
    app.ground = { wet: 0, snow: 0, ice: 0, hail: 0 };
    fx.clearAccum();
  } else if (pr.sky) {
    const s = pr.sky;
    Object.assign(app.sky, {
      high: s.high || null, hSp: s.hSp || 0, hVar: s.hVar || 0, hFeat: s.hFeat || 0, hCov: s.hCov || 0,
      mid:  s.mid  || null, mSp: s.mSp || 0, mVar: s.mVar || 0, mFeat: s.mFeat || 0, mCov: s.mCov || 0,
      low:  s.low  || null, lSp: s.lSp || 0, lVar: s.lVar || 0, lFeat: s.lFeat || 0, lCov: s.lCov || 0,
      turb: s.turb ?? 1.1, wind: s.wind ?? 1.0, evo: 1.0,
      precip: s.precip || 'none', regime: s.regime || 'continuous',
      pDist: s.pDist || 'here', pInt: s.pInt ?? 0.65,
      hero: s.low === 'Cb' ? 1.0 : 0.0,
      heroAz: s.heroAz ?? 295, heroDist: 22, moonGap: id==="ile_croissant"?.91:0,
      label: pr.name
    });
    app.ground = {
      wet: s.precip === 'rain' && s.pDist === 'here' ? 0.65 : 0,
      snow: s.snowInit || 0,
      ice: 0, hail: 0
    };
    fx.clearAccum();
  }

  if (id==='nuages'||dream) {
    frameCumulus();if(dream){app.yaw=270;app.pitch=19;app.fov=innerWidth<innerHeight?75:51;}
  } else if (instant) {
    app.yaw = pr.yaw; app.pitch = pr.pitch;
    app.targetYaw = null; app.targetPitch = null;
  } else {
    aimAt(pr.yaw, pr.pitch);
  }
  app.freeView=false;
  snapWeather();

  // Pick a relevant selected genus for the cloud panel
  app.selectedGenus = app.sky.low || app.sky.mid || app.sky.high || 'Cu';
  computeEphemeris();
  syncSpeedButtons();
  renderPresets();
  renderCloudUI();
  renderPrecipUI();
  refreshClock();
}

function snapWeather() {
  const {hCov,mCov,lCov,turb,wind,pInt,hero,heroAz,moonGap}=app.sky;
  Object.assign(app.cur,{hCov,mCov,lCov,turb,wind,pInt,hero,heroAz,moonGap});
}

function refreshClock(astro) {
  const label=fmtHour(app.hour);
  if($('hudTime').textContent!==label)$('hudTime').textContent=label;
  const pos=app.hour.toFixed(3);
  if($('scrubber').getAttribute('aria-valuenow')!==pos){
    $('scrubberThumb').style.left=`${app.hour*100/24}%`;
    $('scrubber').setAttribute('aria-valuenow',pos);
  }
  if($('scrubber').getAttribute('aria-valuetext')!==label)$('scrubber').setAttribute('aria-valuetext',label);
  let heading=app.sky.label;
  if (app.story) heading=app.hour>=19.15 && app.hour<19.85 ? 'L’averse dorée' : (app.hour>=20.40 && app.hour<20.76 ? 'Le croissant de Lune' : 'Journée sur l’Aubrac');
  const active=app.activePreset==='aurora'||(!app.sky.high && !app.sky.mid && !app.sky.low && app.sky.precip==='none' && app.aurora>0);
  if (['laponie','tromso'].includes(app.site)) {
    const a=astro||getAstro(app.hour);
    const night=a.sunDir[1]<-0.095;
    if(active&&!performanceMode) heading=night && app.aurora>0 ? 'Aurores boréales' : (night ? 'Nuit à Abisko':'Ciel d’Abisko');
    const status=night?(app.aurora===0?'Activité désactivée':'Visible au nord par ciel clair'):'L’aurore se dévoile à la nuit tombée';
    if($('polarStatus').textContent!==status)$('polarStatus').textContent=status;
  }
  if(performanceMode==='genesis')heading=cellLift<.22?'Premier bourgeon':cellLift<.78?'La tour se forme':'Sous l’enclume';
  if(app.compareSaved)heading=app.sky.label;
  if ($('hudSummary').textContent!==heading) {
    $('hudSummary').textContent=heading;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('hudSummary').animate?.([{opacity:0.46,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:360});
  }
}

function presetThumbnail(index) {
  const thumb=photos[PRESETS[index].id];if(thumb)return '<img class="preset-pic" alt="" src="'+thumb+'">';
  if(index>10) index=[0,4,4,10,3,1,5][index-11];
  if(PRESETS[index].id==='nuages'){
    return `<span class="preset-pic" aria-hidden="true"><svg viewBox="0 0 80 57" preserveAspectRatio="none">
      <defs><linearGradient id="blueHour" x2="0" y2="1"><stop stop-color="#1666ae"/><stop offset=".72" stop-color="#b0deff"/><stop offset=".73" stop-color="#5084af"/><stop offset="1" stop-color="#15436a"/></linearGradient>
      <linearGradient id="cloudTop" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".54" stop-color="#f6f9ff"/><stop offset="1" stop-color="#9cb5ce"/></linearGradient></defs>
      <path fill="url(#blueHour)" d="M0 0h80v57H0z"/>
      <path fill="url(#cloudTop)" d="M19 28Q22 25 27 25Q27 20 34 21Q34 14 39 16C40 7 51 7 52 16Q58 15 58 21Q65 21 67 27Q46 31 19 28M0 23Q11 24 12 31Q18 30 19 34H0M63 36Q72 30 74 32Q76 28 80 29V36Z"/>
      <path fill="#f7faff" opacity=".73" d="M12 38q5-3 11-2 5-4 12 1Z M39 38q8-3 12 0Z"/>
    </svg></span>`;
  }
  index--;
  const [a,b,c]=[['#020821','#0e475d','#92d8c6'],['#444c73','#f49a76','#ffde94'],['#40629a','#ff985b','#ffd792'],['#0c1b3d','#414879','#bb8292'],['#354d86','#efaca9','#ffd398'],['#465284','#c38fa9','#fed59c'],['#192335','#615c78','#db9369'],['#2c4158','#698396','#a8afbf'],['#52678f','#b0bada','#f6d6cc'],['#2b669f','#7db3d3','#fdf6ec']][index];
  const id='skyMini'+index,rand=makeRng(87+index);
  let detail='';
  if (index===0) detail='<path d="M-3 30Q25 40 46 14L31 -9Q19 30-4 24Z" fill="#25cf98" opacity=".7"/><path d="M23 30Q41 38 88 15L92 -4Q50 32 23 30Z" fill="#63ffc6" opacity=".75"/>';
  else if(index===5) detail='<g fill="#ffcbad"><ellipse cx="36" cy="15" rx="23" ry="3"/><ellipse cx="36" cy="19" rx="30" ry="2"/></g>';
  else if(index===6 || index===7) detail='<path d="M0 0h90v12Q60 12 62 24T38 38Q25 39 20 20T0 17Z" fill="#162135" opacity=".65"/>';
  else if(index!==8) detail=`<circle fill="#fff5d7" cx="48" cy="${index===9?24:33}" r="${index===3?5:3.7}"/>`;
  if(index===9)detail+='<circle cx="48" cy="24" r="19" stroke="#fffffe" opacity=".5" fill="none"/>';
  if([0,3,8].includes(index)) for(let n=0;n<34;n++)detail+=`<circle cx="${rand()*80}" cy="${rand()*45}" r="${rand()*0.85}" fill="white"/>`;
  if(index===7)for(let n=0;n<28;n++)detail+=`<path stroke="#dbf2fe" opacity=".4" stroke-width=".6" d="M${rand()*80} ${rand()*46}l-2 6"/>`;
  let land='M0 36';
  for(let x=0;x<=80;x+=2)land+=`L${x} ${44-5*Math.cos(x*0.08)-rand()*4}`;
  return `<span class="preset-pic" aria-hidden="true"><svg viewBox="0 0 80 57" preserveAspectRatio="none"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".52" stop-color="${b}"/><stop offset=".85" stop-color="${c}"/></linearGradient></defs><path fill="url(#${id})" d="M0 0h80v57H0z"/>${detail}<path d="${land}V57H0Z" fill="${a}" opacity=".78"/><path d="M0 38Q23 47 43 47T80 42V57H0Z" fill="#081625" opacity=".75"/></svg></span>`;
}

// renderPresets : le catalogue unique est rendu par nimbus-scene.js (CATALOGUE.rendre)

function renderEphemerisCard() {
  const e = app.ephem;
  if (!e) return;
  const fmt = h => (h === null || h < 0 || h > 24) ? 'Aucun' : fmtHour(h);
  const mr = e.moonrise !== null ? fmt(e.moonrise) : (e.moonAlwaysUp ? 'Déjà levée' : 'Aucun');
  const ms = e.moonset !== null ? fmt(e.moonset) : (e.moonAlwaysDown ? 'Sous hor.' : 'Aucun');
  const pct = Math.round(e.moonFracNoon * 100);
  $('ephemGrid').innerHTML = `
    <div class="ephem-box">
      <div class="ephem-head"><span>Soleil</span></div>
      <div class="ephem-row"><span>Lever</span><b>${fmt(e.sunrise)}</b></div>
      <div class="ephem-row"><span>Midi</span><b>${fmt(e.solarNoon)}</b></div>
      <div class="ephem-row"><span>Coucher</span><b>${fmt(e.sunset)}</b></div>
    </div>
    <div class="ephem-box">
      <div class="ephem-head"><span>Lune</span></div>
      <div class="ephem-row"><span>Lever</span><b>${mr}</b></div>
      <div class="ephem-row"><span>Coucher</span><b>${ms}</b></div>
      <div class="ephem-row"><span>Phase</span><b>${pct} %</b></div>
    </div>
    <div style="grid-column:1/-1;font-size:12px;color:var(--muted);text-align:center">${moonPhaseName(e.moonPhaseNoon)} à midi · Heures locales</div>
  `;

  // Key moment chips
  const chips = $('eventChips');
  chips.innerHTML = '';
  const items = [];
  if (e.sunrise !== null) items.push({ lbl: `Lever du Soleil · ${fmt(e.sunrise)}`, h: e.sunrise, aim: 'sun' });
  if (e.moonrise !== null) items.push({ lbl: `Lever de Lune · ${fmt(e.moonrise)}`, h: e.moonrise, aim: 'moon' });
  if (e.goldenHour !== null) items.push({ lbl: `Heure dorée ${fmt(e.goldenHour)}`, h: e.goldenHour, aim: 'sun' });
  if (e.solarNoon!==null) items.push({lbl:`Midi solaire · ${fmt(e.solarNoon)}`,h:e.solarNoon,aim:'sun'});
  if (e.sunset !== null) items.push({ lbl: `Coucher du Soleil · ${fmt(e.sunset)}`, h: e.sunset, aim: 'sun' });
  if (e.moonset !== null) items.push({ lbl: `Coucher de Lune · ${fmt(e.moonset)}`, h: e.moonset, aim: 'moon' });
  if (app.story) {
    for (const ev of STORY_EVENTS) items.push({lbl:`${ev.title} · ${fmt(ev.hour)}`,h:ev.hour,aim:ev.aim});
  }
  if (['laponie','tromso'].includes(app.site) && app.aurora>0) items.push({lbl:'Aurores au nord · 22:38',h:22+38/60,aim:'north'});
  // [lot 6] les temps forts de l'éclipse de la scène (heures locales de l'Aubrac)
  const ec = app.activePreset === 'eclipse_soleil' ? ECLIPSES.soleil : app.activePreset === 'eclipse_lune' ? ECLIPSES.lune : null;
  if (ec && app.dateStr === ec.pic.date) {
    const asr = app.activePreset === 'eclipse_soleil' ? 'sun' : 'moon', ajout = (t, x) => { if (x && x.date === ec.pic.date) items.push({ lbl: `${t} · ${hm(x.heure)}`, h: x.heure, aim: asr }); };
    if (asr === 'sun') { ajout('Début de l’éclipse', ec.debut); ajout(`Maximum (${Math.round(ec.obsc * 100)} %)`, ec.pic); ajout('Fin de l’éclipse', ec.fin); }
    else { ajout('Entrée dans l’ombre', ec.partDebut); ajout('Début de la totalité', ec.totDebut); ajout('Maximum', ec.pic); ajout('Fin de la totalité', ec.totFin); ajout('Sortie de l’ombre', ec.partFin); }
  }
  items.sort((a,b)=>a.h-b.h);
  for (const it of items) {
    const c = document.createElement('button');
    c.className = 'chip';
    c.textContent = it.lbl;
    c.addEventListener('click',()=>{jumpToMoment(it.h,it.aim);toggleDrawer(false);});
    chips.appendChild(c);
  }
}

function jumpToMoment(hour, aim) {
  let jump=hour-app.hour;if(Math.abs(jump)>23.8)jump-=Math.sign(jump)*24;
  advanceWeather(jump*3600*.34);
  app.hour = ((hour % 24) + 24) % 24;
  if (app.story) evalStoryAt(app.hour);
  snapWeather();
  refreshClock();
  const a = getAstro(app.hour);
  if (app.track && (aim === 'sun' || aim === 'moon')) return;   // éclipses : la vue suit déjà l'astre
  if (aim === 'sun') aimAt(a.sunAz,clamp(a.sunAlt*RAD+4,13,68));
  else if (aim === 'moon') aimAt(a.moonAz,clamp(a.moonAlt*RAD+2,13,68));
  else if (aim === 'hero') aimAt(cellAz,15);
  else if (aim === 'north') aimAt(0,12.5);
}

function renderTimelineChrome() {
  const e = app.ephem;
  if (!e) return;
  const pct = h => `${clamp((h / 24) * 100, 0, 100).toFixed(2)}%`;
  const colors = [];
  for (let i=0;i<=96;i++) {
    const altitude=getAstro(i/4).sunAlt*RAD;
    colors.push(altitude < -17 ? '#516599' : altitude < -11 ? '#7582c7' : altitude < -5 ? '#ac98dc' : altitude < -1 ? '#f99a99' : altitude < 2 ? '#ffc585' : altitude < 5 ? '#ffd591' : altitude < 9 ? '#c0d8ee' : '#7dbdff');
  }
  $('scrubberGrad').style.background=`linear-gradient(90deg,${colors.join(',')})`;
  $('timeLabels').innerHTML=Array.from({length:9},(_,i)=>`<span style="left:${pct(i*3)}">${pad2(i*3)}h</span>`).join('');
  const major=[e.sunrise,e.sunset].filter(t=>t!==null);
  const mBox = $('scrubberMarkers');
  mBox.innerHTML = '';
  const occupied=[];
  const addMark = (h, cls, title, aim) => {
    if(h===null || h<0 || h>24 || occupied.some(t=>Math.abs(t-h)<0.66)) return;
    occupied.push(h);
    const d = document.createElement('button');
    d.className = 'tl-mark ' + cls;
    d.style.left = pct(h);
    d.title = title;
    d.setAttribute('aria-label',title);
    const arrows=h===e.sunrise ? 'M12 2v6m-3-3 3-3 3 3' : 'M12 2v6m-3-3 3 3 3-3';
    const path=cls==='sun'?`M2 17h20M6 21h12M6 17a6 6 0 0 1 12 0M3 9l2 2m14 0 2-2${arrows}`:
      cls==='moon'?'M21 15c-9 2-13-5-11-12a9.3 9.3 0 1 0 11 12Z':'M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3Z';
    d.innerHTML=`<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    d.addEventListener('pointerdown',ev=>ev.stopPropagation());
    d.addEventListener('click',()=>jumpToMoment(h,aim));
    mBox.appendChild(d);
  };
  addMark(e.sunrise, 'sun', `Lever du Soleil · ${fmtHour(e.sunrise || 0)}`, 'sun');
  addMark(e.sunset, 'sun', `Coucher du Soleil · ${fmtHour(e.sunset || 0)}`, 'sun');
  addMark(e.moonrise, 'moon', `Lever de Lune · ${fmtHour(e.moonrise || 0)}`, 'moon');
  addMark(e.moonset, 'moon', `Coucher de Lune · ${fmtHour(e.moonset || 0)}`, 'moon');
  if (app.story) {
    for (const ev of STORY_EVENTS) addMark(ev.hour, 'event', `${ev.title} · ${fmtHour(ev.hour)}`, ev.aim);
  }
  $('timeSteps').innerHTML=Array.from({length:97},(_,i)=>{
    const h=i/4;
    return occupied.some(t=>Math.abs(h-t)<(major.includes(t)?0.4:0.24))?'':`<i style="left:${pct(h)}" class="${i%4===0?'major':''}"></i>`;
  }).join('');
}

function exitStoryMode() {
  if(trip)stopTrip();
  if(app.compareSaved)setPlaying(app.compareSaved.playing);
  const needsUpdate=app.activePreset!==null;
  app.activePreset=null;
  if (app.story) {
    app.story = false;
    $('chkStory').checked = false;
    app.sky.moonGap = 0;
    renderTimelineChrome();
    renderEphemerisCard();
  }
  if(needsUpdate) renderPresets();
  app.compareSaved = null;
  $('btnCompare').classList.remove('active');
  $('btnCompare').textContent='Comparer avec un ciel clair';
}

function selectGenus(id) {
  const g = GENUS_MAP[id];
  if (!g) return;
  const sk = app.sky;
  // In multi-layer mode, tapping an already active genus just focuses its details
  if (app.multiLayer && sk[g.tier] === id) {
    app.selectedGenus = id;
    renderCloudUI();
    return;
  }
  exitStoryMode();
  app.selectedGenus = id;
  if (!app.multiLayer) {
    sk.high = null; sk.hCov = 0; sk.hFeat = 0;
    sk.mid  = null; sk.mCov = 0; sk.mFeat = 0;
    sk.low  = null; sk.lCov = 0; sk.lFeat = 0;
    sk.hero = 0;
  }
  if (g.tier === 'high') {
    sk.high = id; sk.hSp = 0; sk.hVar = 0; sk.hFeat = 0; sk.hCov = g.defaultCov;
  } else if (g.tier === 'mid') {
    sk.mid = id; sk.mSp = 0; sk.mVar = 0; sk.mFeat = 0; sk.mCov = g.defaultCov;
  } else {
    sk.low = id; sk.lSp = (id === 'Cb' ? 1 : (id === 'Cu' ? 1 : 0)); sk.lVar = 0;
    sk.lFeat = (id === 'Cb') ? (128 | 8) : (id === 'Ns' ? (8 | 16) : 0);
    sk.lCov = g.defaultCov;
    sk.hero = (id === 'Cb') ? 1.0 : 0.0;
    if (id === 'Cb') sk.heroAz = wrapDeg(app.yaw + 8);
  }
  sk.label=g.name;
  if (app.autoCloud && sk.precip!=='none' && ![sk.high,sk.mid,sk.low].some(v=>PRECIP_MAP[sk.precip].clouds.includes(v))) {
    sk.precip='none';
    renderPrecipUI();
  }
  if (id==='Cb') {app.cur.heroAz=sk.heroAz;aimAt(sk.heroAz,16);}
  renderCloudUI();
  updatePlausibilityNote();
}

function clearTier(tier) {
  exitStoryMode();
  const sk = app.sky;
  if (tier === 'high') { sk.high = null; sk.hCov = 0; sk.hFeat = 0; }
  if (tier === 'mid')  { sk.mid  = null; sk.mCov = 0; sk.mFeat = 0; }
  if (tier === 'low')  { sk.low  = null; sk.lCov = 0; sk.lFeat = 0; sk.hero = 0; }
  app.selectedGenus=sk.low||sk.mid||sk.high||'Cu';
  sk.label=(sk.low||sk.mid||sk.high)?GENUS_MAP[app.selectedGenus].name:'Ciel clair';
  renderCloudUI();
  updatePlausibilityNote();
}

function renderCloudUI() {
  const sk = app.sky;
  // Active layers bar
  const bar = $('activeLayersBar');
  bar.innerHTML = '';
  const tiers = [
    { k: 'high', lbl: 'Haut', val: sk.high },
    { k: 'mid',  lbl: 'Moyen', val: sk.mid },
    { k: 'low',  lbl: 'Bas', val: sk.low }
  ];
  for (const t of tiers) {
    const c = document.createElement('button');
    c.className = 'chip cool' + (t.val ? ' active' : '');
    c.textContent=t.val?`${t.lbl} : ${t.val} ×`:`${t.lbl} : libre`;
    c.disabled=!t.val;
    c.addEventListener('click', () => { if (t.val) clearTier(t.k); });
    bar.appendChild(c);
  }

  // Genus grid grouped by tier
  const box = $('genusContainer');
  box.innerHTML = '';
  const groups = [
    { key: 'high', title: 'Étage supérieur (7–11 km · glace)' },
    { key: 'mid',  title: 'Étage moyen (3–5,5 km)' },
    { key: 'low',  title: 'Étage inférieur & vertical (0,2–11,5 km)' }
  ];
  for (const gr of groups) {
    const sec = document.createElement('div');
    sec.innerHTML = `<div class="sec-title"><span>${gr.title}</span></div>`;
    const grid = document.createElement('div');
    grid.className = 'genus-grid';
    for (const g of CLOUD_GENERA.filter(x => x.tier === gr.key)) {
      const isOn = (sk.high === g.id || sk.mid === g.id || sk.low === g.id);
      const isSel = app.selectedGenus === g.id && isOn;
      const b = document.createElement('button');
      b.className = 'genus-btn' + (isSel ? ' active' : '') + (isOn ? ' layer-on' : '');
      b.innerHTML = `<div class="g-top"><span class="g-code">${g.id}</span><span class="g-alt">${g.alt}</span></div><div class="g-name">${g.name}</div><div class="g-note">${g.short}</div>`;
      b.addEventListener('click', () => selectGenus(g.id));
      grid.appendChild(b);
    }
    sec.appendChild(grid);
    box.appendChild(sec);
  }

  // Detail card for selected genus
  const g = GENUS_MAP[app.selectedGenus] || GENUS_MAP.Cu;
  $('gdTitle').textContent = `${g.name} (${g.id})`;
  $('gdAlt').textContent = g.alt;
  $('gdDesc').textContent = g.desc;

  const curSp = g.tier === 'high' ? sk.hSp : (g.tier === 'mid' ? sk.mSp : sk.lSp);
  const curVa = g.tier === 'high' ? sk.hVar : (g.tier === 'mid' ? sk.mVar : sk.lVar);
  const curFt = g.tier === 'high' ? sk.hFeat : (g.tier === 'mid' ? sk.mFeat : sk.lFeat);
  const curCov = g.tier === 'high' ? sk.hCov : (g.tier === 'mid' ? sk.mCov : sk.lCov);
  const isActive = (sk[g.tier] === g.id);
  $('genusDetailCard').hidden=!isActive;
  $('slCov').disabled=!isActive;

  const fillChips = (wrapId, boxId, arr, activeIdx, onPick) => {
    $(wrapId).style.display = arr.length ? 'block' : 'none';
    const el = $(boxId); el.innerHTML = '';
    for (const it of arr) {
      const c = document.createElement('button');
      c.className = 'chip' + (isActive && activeIdx === it.idx ? ' active' : '');
      c.textContent = it.label;
      c.addEventListener('click', () => {
        if (!isActive) selectGenus(g.id);
        exitStoryMode();
        onPick(it);
        renderCloudUI();
      });
      el.appendChild(c);
    }
  };
  fillChips('gdSpeciesWrap', 'gdSpecies', g.species, curSp, it => {
    if (g.tier === 'high') sk.hSp = it.idx;
    else if (g.tier === 'mid') sk.mSp = it.idx;
    else {
      sk.lSp = it.idx;
      if (g.id==='Cb') {
        sk.hero=1;
        if (it.idx===0) sk.lFeat&=~128;
        else sk.lFeat|=128;
      }
    }
  });
  fillChips('gdVarietyWrap', 'gdVarieties', g.varieties, curVa, it => {
    if (g.tier === 'high') sk.hVar = it.idx;
    else if (g.tier === 'mid') sk.mVar = it.idx;
    else sk.lVar = it.idx;
  });

  $('gdFeatureWrap').style.display = g.features.length ? 'block' : 'none';
  const fEl = $('gdFeatures'); fEl.innerHTML = '';
  for (const ft of g.features) {
    const on = isActive && ((curFt & ft.bit) !== 0);
    const c = document.createElement('button');
    c.className = 'chip cool' + (on ? ' active' : '');
    c.textContent = ft.label;
    c.addEventListener('click', () => {
      if (!isActive) selectGenus(g.id);
      exitStoryMode();
      if (g.tier === 'high') sk.hFeat ^= ft.bit;
      else if (g.tier === 'mid') sk.mFeat ^= ft.bit;
      else sk.lFeat ^= ft.bit;
      renderCloudUI();
    });
    fEl.appendChild(c);
  }

  $('slCov').value = Math.round((isActive ? curCov : g.defaultCov) * 100);
  $('valCov').textContent = `${$('slCov').value} %`;
  $('slWind').value = Math.round(sk.wind * 100);
  $('valWind').textContent = `${sk.wind.toFixed(1).replace('.', ',')}×`;
  $('slTurb').value = Math.round(sk.turb * 100);
  $('valTurb').textContent = sk.turb.toFixed(2).replace('.', ',');
  $('slEvo').value = Math.round(sk.evo * 100);
  $('valEvo').textContent = `${sk.evo.toFixed(1).replace('.', ',')}×`;
}

function selectPrecip(id) {
  exitStoryMode();
  const p = PRECIP_MAP[id];
  if (!p) return;
  const sk = app.sky;
  if(sk.precip!==id) fx.particles.length=0;
  sk.precip = id;
  if (id !== 'none') {
    if(!app.manualDistance) sk.pDist='here';
    sk.regime = p.defaultRegime;
    if (sk.pInt < 0.2) sk.pInt = 0.65;
    if(id==='diamond_dust') sk.pDist='here';
    if (sk.hero < 0.05) sk.heroAz = wrapDeg(app.yaw + 10);
    if (app.autoCloud && p.auto) {
      if (p.auto.clear) {
        sk.high = null; sk.hCov=0; sk.hFeat=sk.mFeat=sk.lFeat=0;
        sk.mid = null; sk.mCov = 0; sk.low = null; sk.lCov = 0; sk.hero = 0;
      } else {
        sk.low = p.auto.low;
        sk.lSp = p.auto.lowSp || 0;
        sk.lVar = p.auto.lowVar || 0;
        sk.lFeat = p.auto.lowFeat || 0;
        sk.lCov = p.auto.cov;
        sk.hero = (p.auto.low === 'Cb') ? 1.0 : 0.0;
        if (p.auto.low === 'Cb') sk.heroAz = wrapDeg(app.yaw + 6);
        app.selectedGenus = p.auto.low;
      }
      sk.turb = p.auto.turb;
      sk.regime = p.auto.regime;
    }
    sk.label = p.name;
    if (sk.pDist==='here' && app.pitch>20) aimAt(app.yaw,13);
  } else {
    sk.lFeat&=~8;
    sk.mFeat&=~8;
    sk.label=GENUS_MAP[sk.low||sk.mid||sk.high]?.name||'Ciel clair';
  }
  snapWeather();
  renderPrecipUI();
  renderCloudUI();
}

function setRegime(value) {
  const sk=app.sky;
  exitStoryMode();
  sk.regime=value;
  if (app.autoCloud && ['rain','snow','rain_snow_mix','snow_pellets'].includes(sk.precip)) {
    const conv=value==='shower';
    sk.low=conv?(sk.precip==='rain'?'Cb':'Cu'):(sk.precip==='snow_pellets'?'Sc':'Ns');
    sk.lSp=conv?(sk.low==='Cb'?1:2):0;
    sk.lVar=0;sk.lFeat=sk.low==='Cb'?136:8;
    sk.lCov=conv?0.67:0.91;
    sk.hero=sk.low==='Cb'?1:0;
    sk.heroAz=wrapDeg(app.yaw+5);
    app.selectedGenus=sk.low;
    snapWeather();
    renderCloudUI();
  }
  renderPrecipUI();
}

function updatePlausibilityNote() {
  const box = $('plausibilityNote');
  const p = PRECIP_MAP[app.sky.precip];
  if (!p || p.id === 'none') { box.style.display = 'none'; return; }
  const active = [app.sky.high, app.sky.mid, app.sky.low].filter(Boolean);
  let ok = false;
  if (p.clouds.includes('CLEAR') && !app.sky.low && !app.sky.mid) ok = true;
  if (active.some(c => p.clouds.includes(c))) ok = true;
  // Also check shower vs stratiform
  const isConv = app.sky.low === 'Cu' || app.sky.low === 'Cb';
  if (ok && app.sky.regime === 'shower' && !isConv && p.id !== 'snow_pellets') {
    box.style.display = 'block';
    box.className = 'note-box warn';
    box.textContent = `Remarque OMM : les averses proviennent normalement de nuages convectifs (Cu ou Cb), tandis que les nuages stratiformes (Ns, As, St) donnent des précipitations continues.`;
    return;
  }
  box.style.display = 'block';
  if (ok) {
    box.className = 'note-box ok';
    box.textContent = `Association plausible selon l’OMM. Conditions compatibles : ${p.clouds.map(c => c === 'CLEAR' ? 'ciel clair' : c).join(', ')}.`;
  } else {
    box.className = 'note-box warn';
    box.textContent = `Association inhabituelle. L’OMM associe plutôt « ${p.name} » à : ${p.clouds.map(c => c === 'CLEAR' ? 'ciel clair' : c).join(', ')}.`;
  }
}

function renderPrecipUI() {
  const sk = app.sky;
  const grid = $('precipGrid');
  grid.innerHTML = '';
  for (const p of PRECIP_TYPES) {
    const b = document.createElement('button');
    b.className = 'precip-btn' + (sk.precip === p.id ? ' active' : '');
    b.innerHTML = `<span class="p-name">${p.name}</span><span class="p-meta">${p.meta}</span>`;
    b.addEventListener('click', () => selectPrecip(p.id));
    grid.appendChild(b);
  }
  document.querySelectorAll('#segRegime button').forEach(b=>{
    b.classList.toggle('active',b.dataset.val===sk.regime);
    const available=['rain','snow','rain_snow_mix','snow_pellets'].includes(sk.precip) || PRECIP_MAP[sk.precip].defaultRegime===b.dataset.val;
    b.disabled=sk.precip==='none'||(app.autoCloud&&!available);
  });
  document.querySelectorAll('#segDist button').forEach(b=>{
    b.classList.toggle('active',b.dataset.val===sk.pDist);
    b.disabled=sk.precip==='diamond_dust';
  });
  $('slPInt').value = Math.round(sk.pInt * 100);
  $('valPInt').textContent = `${$('slPInt').value} %`;
  $('precipNote').textContent = (PRECIP_MAP[sk.precip] || PRECIP_TYPES[0]).note;
  updatePlausibilityNote();
}

const notices=`MIT License

Copyright © 2010-2026 three.js authors
Copyright © 2021-2025 Nikita Agafonov
Copyright (C) 2021 by Stefan Gustavson and Ian McEwan (psrdnoise, salle d’archive)
Copyright (C) 2011 by Ashima Arts (Simplex noise)
Copyright (C) 2011-2016 by Stefan Gustavson (Classic noise and others)
Copyright (c) 2020 Epic Games, Inc.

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

Astronomy Engine 2.1.19, MIT
Copyright (c) 2019-2023 Don Cross <cosinekitty@gmail.com>
https://github.com/cosinekitty/astronomy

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

Precomputed Atmospheric Scattering, BSD-3-Clause
Copyright (c) 2017 Eric Bruneton
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
this list of conditions and the following disclaimer in the documentation
and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors
may be used to endorse or promote products derived from this software without
specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`;

function renderAtlas() {
  const rows = CLOUD_GENERA.map(g => {
    const sp = g.species.map(s => s.id).join(', ') || '-';
    const va = g.varieties.filter(v => v.id !== 'none').map(v => v.id).join(', ') || '-';
    const ft = g.features.map(f => f.id).join(', ') || '-';
    return `<tr><td><b>${g.id}</b> ${g.name}</td><td>${sp}</td><td>${va}</td><td>${ft}</td></tr>`;
  }).join('');

  $('atlasContent').innerHTML = `
<h4>Nimbus · le ciel et la foudre</h4>
<p>Un seul ciel pour tout le module : nuages en volume, astres à leur vraie place pour le lieu et la date, et la foudre posée dessus avec la même lumière. Le bestiaire utilise des massifs de vapeur générés en trois dimensions, projetés puis déformés sous le vent. Les Perséides sont une évocation artistique, la rivière céleste une fiction. Les reliefs sont interprétés. La lisière du Périgord est une composition de branches récursives, calculée à la première visite. Belle-Île reprend six tableaux de Cælum avec le même moteur que les autres lieux ; le phare est une évocation. Le vent déplace les couches à des vitesses différentes et l’évolution règle la croissance des cellules.</p>
<p>Le mode logiciel simplifie la lumière et les nuages. Les profils de film demandent WebGL. Sans accélération, les filantes, la nébuleuse et les arcs utilisent des approximations. Sur les appareils modestes, l’aurore utilise le modèle allégé. Le voyage enchaîne dix-neuf étapes de 36 secondes. Une pause arrête aussi le voyage.</p>
<h4>La foudre</h4>
<p>Quand la foudre est active, un éclair au sol tombe exactement où tu touches ; dans le ciel, c’est un éclair dans le nuage ; le doigt maintenu charge un super-éclair. Chaque éclair a une distance : le carnet d’orage l’affiche, et le tonnerre arrive à la vitesse du son (343 m/s, environ 3 s par kilomètre), d’autant plus sourd et plus long qu’il vient de loin, avec l’écho du lieu (lac, mer, montagne). Au-delà de 25 km, on ne l’entend plus. Un éclair commence par un traceur faible, puis l’arc en retour illumine le canal, d’autres arcs le rallument plusieurs fois en quelques dixièmes de seconde, et le canal qui refroidit se brise en perles. Sa couleur est calculée d’après les raies de l’azote ionisé et de l’hydrogène. Au-dessus d’un orage très lointain (L’orage lointain), des farfadets rouges s’allument parfois entre 50 et 90 km d’altitude : on ne les voit que de loin et de nuit. Le feu de Saint-Elme brille au sommet du phare quand l’orage est sur l’île.</p>
<h4>Références des essais d’origine</h4>
<p>Courbes de rendu inspirées de <a href="https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/">K. Narkowicz</a> et Stephen Hill, <a href="https://github.com/sobotka/AgX">AgX de Troy Sobotka</a> et <a href="https://iolite-engine.com/blog_posts/minimal_agx_implementation">Minimal AgX</a>. Autres pistes étudiées : Tailwind CSS, <a href="https://github.com/sebh/TileableVolumeNoise">TileableVolumeNoise</a>, <a href="https://github.com/caleblin125/aurora">caleblin125/aurora</a>, <a href="https://github.com/superjiangs/cinematic-web">cinematic-web</a>. Comparaisons techniques, sans import de code : <a href="https://github.com/al-ro/volumetrics">al-ro/volumetrics</a>, <a href="https://github.com/Spiri0/volumetric-clouds">Spiri0/volumetric-clouds</a> et l’échantillonnage de <a href="https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph07-poissondisk.pdf">Robert Bridson</a>. Essais d’origine : duels arena.ai, y compris les images des salles de la foudre. Les liens de lecture sont facultatifs.</p>
    <h4>Au fil des nuages</h4>
    <p>Face au large au cap Sizun, trois groupes de cumulus dérivent à des distances différentes. La lumière éclaire les lobes et les bords s’effilochent. La pause fige les formes. Dans « Nuages », le vent règle leur déplacement et l’évolution agit sur leur transformation.</p>
    <h4>Aurores boréales</h4>
    <p>Abisko, le 21 janvier 2026, pendant une tempête géomagnétique. Le scénario s’ouvre vers le nord. Les rubans sont des nappes de lumière transparente, entre environ 85 et 300 km d’altitude. Le vert évoque l’oxygène autour de 110 km. Les tons rouges et violacés traduisent les autres émissions de l’oxygène et de l’azote. Les nuages, plus bas, peuvent les masquer.</p>
    <p>Ce ciel est une interprétation, pas un relevé d’activité géomagnétique. La date détermine la lumière et les astres, pas la présence d’aurores réelles.</p>
    <h4>Inventaire des nuages représentés (OMM)</h4>
    <p>Les 10 genres de l’Atlas international des nuages sont sélectionnables et superposables sur 3 étages (dérives et cisaillements distincts, morphing continu). Les éclairs et le tonnerre des cumulonimbus sont décrits plus haut (La foudre).</p>
    <table class="inv-table">
      <thead><tr><th>Genre</th><th>Espèces</th><th>Variétés</th><th>Particularités</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <h4>Hydrométéores représentés (13 types)</h4>
    <ul>
      <li><b>Liquides :</b> pluie (continue / averse), bruine.</li>
      <li><b>Solides :</b> neige, neige en grains, neige roulée (graupel), granules de glace.</li>
      <li><b>Grêle (3 variantes) :</b> grésil (moins de 5 mm), grêle (5 à 15 mm), forte grêle (15 à 35 mm).</li>
      <li><b>Air clair :</b> poudrin de glace (avec halo de 22°, parhélies et colonne solaire).</li>
      <li><b>Mixtes &amp; verglaçants :</b> pluie et neige mêlées, pluie verglaçante (verglas &amp; stalactites), bruine verglaçante.</li>
      <li><b>Phénomènes optiques :</b> halo de 22° (Cs &amp; poudrin), couronne irisée (Ac tr.), verre dépoli (As tr.), arc-en-ciel primaire (averses ensoleillées), ceinture de Vénus, rayons crépusculaires, lumière cendrée.</li>
    </ul>

    <h4>Briques open source, sources &amp; licences</h4>
    <ul>
      <li><a href="https://github.com/mrdoob/three.js/blob/dev/src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js" target="_blank" rel="noopener">three.js : AgX</a> (MIT). Adaptation des matrices et de la courbe logarithmique pour le jour. Une compression neutre préserve les couleurs de nuit. Le moteur three.js n’est pas requis.</li>
      <li><a href="https://github.com/lightest/clouds/blob/master/renderClouds.frag" target="_blank" rel="noopener">Clouds</a> de Nikita Agafonov (MIT). Adaptation de la phase à deux lobes et de la répartition des échantillons du ciel autour de l’horizon et du Soleil. Ombres volumétriques inspirées également des travaux d’Andrew Schneider sur la diffusion dans les nuages.</li>
      <li><a href="https://github.com/stegu/webgl-noise/blob/master/src/noise2D.glsl" target="_blank" rel="noopener">webgl-noise</a> (MIT). Portage JavaScript du bruit simplex d’Ian McEwan, Ashima Arts, pour les plissements des aurores et les crêtes.</li>
      <li><a href="https://github.com/olawlor/AuroraRendererUnity" target="_blank" rel="noopener">AuroraRendererUnity</a> (shaders dans le domaine public). Principe d’Orion Lawlor et Jon Genetti : séparer la forme du rideau et l’émission selon l’altitude. Ici, tracés, profils et animation originaux, sans leurs images ni Unity.</li>
      <li><a href="https://github.com/cosinekitty/astronomy" target="_blank" rel="noopener">Astronomy Engine 2.1.19</a> de Don Cross (MIT). Positions apparentes du Soleil, de la Lune et des cinq planètes visibles à l’œil nu (réfraction et parallaxe comprises), magnitudes, axe et libration de la Lune, levers et couchers, recherche des éclipses.</li>
      <li>Carte de la Lune : Cartes des planètes, de la Lune et du Soleil • <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, CC BY 4.0 • https://www.solarsystemscope.com/textures/ (réduite à 512 × 256 px et passée en niveaux de gris).</li>
      <li><a href="https://github.com/ebruneton/precomputed_atmospheric_scattering" target="_blank" rel="noopener">Éric Bruneton</a> (BSD-3-Clause) et <a href="https://github.com/sebh/UnrealEngineSkyAtmosphere" target="_blank" rel="noopener">Sébastien Hillaire</a> (MIT). Références pour la transmittance, les coefficients de diffusion et l’absorption par l’ozone.</li>
      <li>Atlas international des nuages de l’OMM : <a href="https://cloudatlas.wmo.int/fr/cloud-classification-summary.html" target="_blank" rel="noopener">classification</a> et <a href="https://cloudatlas.wmo.int/fr/hydrometeors-falling-particles.html" target="_blank" rel="noopener">hydrométéores</a>.</li>
    </ul>
    <details><summary>Notices des licences</summary><pre id="notices"></pre></details>

    <h4>Principales simplifications</h4>
    <ul>
      <li>Diamètres apparents agrandis pour la tablette : environ 1° pour le Soleil et 1,35° pour la Lune. Les heures sont des estimations à l’horizon théorique. Le relief peut cacher un astre plus tôt. Le décalage horaire reste constant pendant la boucle de 24 h. Pendant une éclipse de Soleil, la Lune prend le rayon du Soleil (rapport vrai des diamètres) et son écart au Soleil est agrandi du même facteur : la part cachée du disque est celle du ciel ; la couronne n’est pas dessinée (aucune éclipse totale n’est visible d’un lieu de Nimbus). Éclipse de Lune : ombre et pénombre de la Terre en géométrie exacte, ombre cuivrée ; le mode 2D ne les dessine pas.</li>
      <li>Étoiles, reliefs et météorologie procéduraux, sans carte topographique ni catalogue stellaire. Les cinq planètes visibles à l’œil nu (Mercure, Vénus, Mars, Jupiter, Saturne) sont à leur vraie place, à leur vraie date, avec leur couleur et un éclat qui suit leur magnitude (très compressé) ; la Lune montre ses vraies mers, orientées par la libration. Les nuages sont animés par des champs de densité, sans simulation complète de la convection.</li>
      <li>Les cumulus isolés de beau temps utilisent des cartes de relief et d’éclairage calculées à l’ouverture. Les autres couches basses sont intégrées en volume en 16 à 28 pas avec WebGL. Le mode 2D simplifie le rendu du ciel et des phénomènes optiques.</li>
      <li>Le mode Auto adapte le nombre de pixels et la finesse des calculs à la cadence mesurée sur l’appareil. Le mode Photo privilégie la définition plutôt que la fluidité.</li>
      <li>La vitesse accélère surtout les astres. L’évolution des nuages est plus lente et les particules conservent leur vitesse de chute lisible.</li>
    </ul>

    <h4>Observation et export</h4>
    <p>Choisis « Couchant sur la mer », puis « Comparer avec un ciel clair » pour figer et comparer le même instant. L’histogramme mesure l’image produite sur cet appareil. En plein écran, touche le ciel pour rappeler les commandes.</p>
    <p>Le fichier HTML (depuis le fichier autonome) contient toutes les scènes, les salles de la foudre, les sources, les générateurs de textures et de sons et les notices. Il s’ouvre hors ligne sur la dernière scène choisie dans « Scènes », à son heure initiale. L’appareil photo enregistre une image PNG sans interface. Les liens de référence nécessitent Internet.</p>
  `;
  $('notices').textContent=notices;
}

// Read the rendered frame only when the observer explicitly opens the meter.
let lastReading=-1000, sampler;
function needsMeter(){
  return app.drawerOpen && app.panel==='atlas' && $('lightMeter').open && performance.now()-lastReading>=550;
}
function measureLight(now){
  if(!needsMeter())return;
  lastReading=now;
  if(!sampler) {
    const c=document.createElement('canvas');c.width=288;c.height=180;
    sampler=c.getContext('2d',{willReadFrequently:true});
    sampler.imageSmoothingEnabled=false;
  }
  const w=sampler.canvas.width,h=sampler.canvas.height;
  sampler.drawImage(renderer.canvas,0,0,w,h);
  sampler.drawImage(fx.canvas,0,0,w,h);
  const rgba=sampler.getImageData(0,0,w,h).data,bins=new Uint32Array(96);
  let high=0;
  for(let i=0;i<rgba.length;i+=4){
    const luma=0.2126*rgba[i]+0.7152*rgba[i+1]+0.0722*rgba[i+2];
    bins[Math.floor(luma*96/256)]++;
    if(luma>=248)high++;
  }
  const plot=$('photometry').getContext('2d');
  plot.clearRect(0,0,384,70);
  const max=Math.sqrt(Math.max(...bins));
  for(let i=0;i<96;i++){
    plot.fillStyle=i>=93?'#fecda1':'#80d3c2';
    plot.fillRect(4*i,70,3,-66*Math.sqrt(bins[i])/max);
  }
  $('highlights').textContent=(100*high/(w*h)).toFixed(2).replace('.',',')+' %';
}

function drawCompass(astro) {
  const c = $('compassCanvas');
  if (!c || c.offsetWidth === 0) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = c.offsetWidth, h = c.offsetHeight;
  const stamp=`${app.yaw.toFixed(2)}:${w}:${h}:${dpr}`;
  if(app.compassStamp===stamp)return;
  app.compassStamp=stamp;
  if (c.width !== Math.floor(w * dpr) || c.height !== Math.floor(h * dpr)) {
    c.width = Math.floor(w * dpr);
    c.height = Math.floor(h * dpr);
  }
  const ctx = compassCtx;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const spanDeg = 136;
  const pxPerDeg = w / spanDeg;
  const yaw = wrapDeg(app.yaw);
  const cards = { 0:'N', 45:'NE', 90:'E', 135:'SE', 180:'S', 225:'SO', 270:'O', 315:'NO' };

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const center=window.innerWidth<701?13:16;
  for (let deg = 0; deg < 360; deg += 5) {
    const diff = shortAngleDiff(yaw, deg);
    if (Math.abs(diff) > spanDeg * 0.55) continue;
    const x = w * 0.5 + diff * pxPerDeg;
    const lbl=cards[deg];
    const tick=lbl ? 12 : (deg%15===0 ? 8:4);
    ctx.fillStyle=deg===0?'#90f6d7':(deg%15===0?'#ffffffb5':'#ffffff69');
    ctx.fillRect(Math.round(x*dpr)/dpr,center-tick*0.5,1,tick);
    if (lbl) {
      ctx.font=(deg%90===0?'600 13px ':'500 11px ')+'system-ui,sans-serif';
      ctx.fillStyle=deg===0?'#a7ffe5':'rgba(240,245,252,0.93)';
      ctx.fillText(lbl,x,center+19);
    }
  }

  $('compassDeg').textContent = `${Math.round(yaw)%360}° ${dirLabel(yaw)}`;
}

function syncSpeedButtons() {
  $('rateLabel').textContent=`${app.speed}×`;
  document.querySelectorAll('#speedGroup .spd-btn').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.spd) === app.speed);
  });
}

function wakeHud() {
  app.lastInteract = performance.now();
  $('hud').classList.remove('dimmed');
}

function setUiHidden(hide) {
  app.uiHidden = hide;
  $('hud').classList.toggle('hidden-ui', hide);
  document.body.classList.toggle('contemplation',hide);
  $('hud').inert=hide;
  setRateOpen(false);
  if (hide && app.drawerOpen) toggleDrawer(false);
  if (!hide) wakeHud();
}

function setRateOpen(open) {
  $('speedGroup').hidden=!open;
  $('btnRate').setAttribute('aria-expanded',String(open));
}

function selectPanel(name) {
  if(name==='atlas' && !app.compareSaved) $('btnCompare').textContent=hasCloudCover()?'Comparer avec un ciel clair':'Comparer avec un ciel nuageux';
  if (app.story && (name==='clouds'||name==='precip')) {
    app.selectedGenus=app.sky.low||app.sky.mid||app.sky.high||'Cu';
    renderCloudUI();renderPrecipUI();
  }
  document.querySelectorAll('.tab-btn').forEach(el=>{
    const selected=el.dataset.tab===name;
    el.classList.toggle('active',selected);
    el.setAttribute('aria-selected',String(selected));
  });
  document.querySelectorAll('.tab-panel').forEach(el=>el.classList.toggle('active',el.id==='tab-'+name));
  document.querySelectorAll('[data-open]').forEach(el=>el.classList.toggle('active',el.dataset.open===name));
  document.querySelector('.drawer-body').scrollTop=0;
  app.panel=name;
}

function toggleDrawer(force,name='scenes') {
  app.drawerOpen = (typeof force === 'boolean') ? force : !app.drawerOpen;
  setRateOpen(false);
  if (app.drawerOpen) selectPanel(name);
  else document.querySelectorAll('[data-open]').forEach(b=>b.classList.remove('active'));
  $('drawer').classList.toggle('open', app.drawerOpen);
  $('btnDrawer').classList.toggle('active', app.drawerOpen);
  $('btnDrawer').setAttribute('aria-expanded', app.drawerOpen ? 'true' : 'false');
  document.body.classList.toggle('drawer-open', app.drawerOpen);
  wakeHud();
}

function saveBlob(blob,name) {
  if(blob&&window.NimbusFiles){const reader=new FileReader();reader.onload=()=>NimbusFiles.exportData(reader.result.split(',')[1],blob.type==='image/png');reader.readAsDataURL(blob);return}
  if(!blob){showToast('Impossible de créer le fichier.');return;}
  SOCLE.exporter(blob,name,blob.type||undefined);
}

function exportSky(){
  const id=app.opening || openingScene();
  const source=offlineSource.replace(/data-start="[a-z_]+"/,`data-start="${id}"`);
  const check=new DOMParser().parseFromString(source,'text/html');
  const script=check.getElementById('ciel');
  const intact=['glCanvas','fxCanvas','scrubber','presetGrid','btnDownload','btnPlay','segQuality','lumCanvas'].every(key=>check.getElementById(key));
  if(!script || !intact || !source.endsWith('</'+check.documentElement.localName+'>') ||
     check.querySelector('script[src],link[rel="stylesheet"]') || check.documentElement.dataset.start!==id){
    showToast('La copie n’est possible que depuis le fichier autonome (nimbus-autonome.html).');
    return;
  }
  const name=id==='aurora'?'aurores':id.replace(/_/g,'-');
  saveBlob(new Blob([source],{type:'text/html;charset=utf-8'}),`Nimbus-${name}.html`);
}

function takePicture() {
  const photo=document.createElement('canvas');
  photo.width=renderer.canvas.width; photo.height=renderer.canvas.height;
  const ctx=photo.getContext('2d');
  ctx.drawImage(renderer.canvas,0,0);
  ctx.drawImage(fx.canvas,0,0,photo.width,photo.height);
  if(typeof LUM!=='undefined'&&LUM&&!lumCanvas.hidden){ctx.globalCompositeOperation='screen';ctx.drawImage(lumCanvas,0,0,photo.width,photo.height);ctx.globalCompositeOperation='source-over';}
  const name=`Nimbus-${SITES[app.site].name}-${app.dateStr}-${fmtHour(app.hour).replace(':','h')}.png`;
  photo.toBlob(blob=>saveBlob(blob,name),'image/png');
}

function hasCloudCover(){
  const s=app.sky;
  return !!((s.high && s.hCov>0.01)||(s.mid && s.mCov>0.01)||(s.low && s.lCov>0.01)||s.precip!=='none');
}

function singleCumulus(s){
  return s.low==='Cu' && s.lSp===1 && !s.lVar && !s.lFeat && !s.high && !s.mid && !s.hero && s.precip==='none';
}

function toggleComparison(){
  if(!app.compareSaved){
    const clear=!hasCloudCover();
    app.compareSaved={sky:{...app.sky},story:app.story,playing:app.playing};
    app.story=false;
    setPlaying(false);
    Object.assign(app.sky,{high:null,mid:null,low:null,hCov:0,mCov:0,lCov:0,hFeat:0,mFeat:0,lFeat:0,hero:0,precip:'none',pInt:0,turb:0.72,label:'Ciel clair'});
    if(clear) Object.assign(app.sky,{low:'Sc',lCov:0.56,lSp:0,lVar:0,label:'Stratocumulus'});
    $('btnCompare').textContent='Rétablir les conditions';
  } else {
    Object.assign(app.sky,app.compareSaved.sky);
    app.story=app.compareSaved.story;
    setPlaying(app.compareSaved.playing);
    app.compareSaved=null;
    $('btnCompare').textContent=hasCloudCover()?'Comparer avec un ciel clair':'Comparer avec un ciel nuageux';
  }
  $('chkStory').checked=app.story;
  $('btnCompare').classList.toggle('active',!!app.compareSaved);
  snapWeather();refreshClock();renderCloudUI();renderPrecipUI();renderTimelineChrome();renderEphemerisCard();
}

function setPlaying(playing){
  app.playing=playing;
  $('icoPause').style.display=playing?'':'none';
  $('icoPlay').style.display=playing?'none':'';
  $('btnPlay').setAttribute('aria-label',playing?'Pause':'Lecture');
  if(audio?.ctx && audio.enabled) audio.master.gain.setTargetAtTime(playing?audio.volume*0.42:0,audio.ctx.currentTime,0.12);
}

function bindEvents() {
  // Pointer drag + pinch zoom on sky canvas
  const cv = $('glCanvas');
  const ptrs = new Map();
  let lastX=0,lastY=0,lastPinch=0,lastTap=-1000,downX=0,downY=0,downTime=0;
  let isTap=false;
  // le doigt filtré « One Euro » (Casiez, Roussel, Vogel 2012), nourri des points groupés et prédits des Pointer Events
  const unEuro=(fc=1.4,beta=.02,dc=1)=>{let x=null,dx=0,t0=0;const a=(c,dt)=>1/(1+1/(2*Math.PI*c*dt));
    return {reset(){x=null},f(v,t){if(x===null){x=v;t0=t;return v}const dt=Math.max(1e-3,(t-t0)/1000);t0=t;const d=(v-x)/dt;dx+=a(dc,dt)*(d-dx);x+=a(fc+beta*Math.abs(dx),dt)*(v-x);return x}}};
  const fX=unEuro(),fY=unEuro();

  cv.addEventListener('pointerdown', e => {
    wakeHud();
    const closing=app.drawerOpen;
    if (closing) toggleDrawer(false);
    app.dragging=true;
    app.yawVel=app.pitchVel=0;
    cv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    app.targetYaw = null; app.targetPitch = null;
    if (ptrs.size === 1) {
      downX=lastX=e.clientX; downY=lastY=e.clientY;downTime=e.timeStamp;
      fX.reset();fY.reset();fX.f(e.clientX,e.timeStamp);fY.f(e.clientY,e.timeStamp);
      isTap=!closing;
      if(isTap&&stormOn)stageFX.charger(e.clientX/innerWidth,e.clientY/innerHeight);
      cv.classList.add('dragging');
    } else if (ptrs.size === 2) {
      isTap=false;
      app.freeView=true;
      const [a, b] = [...ptrs.values()];
      lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      // tous les points groupés passent par le filtre ; le point prédit avance un peu l'image sur le doigt
      const pts=e.getCoalescedEvents?e.getCoalescedEvents():[];let fx2=lastX,fy2=lastY;
      for(const c of (pts.length?pts:[e])){fx2=fX.f(c.clientX,c.timeStamp);fy2=fY.f(c.clientY,c.timeStamp);}
      const pr=e.getPredictedEvents?e.getPredictedEvents():[],q=pr.length?pr[pr.length-1]:null;
      if(q){fx2+=(q.clientX-e.clientX)*.5;fy2+=(q.clientY-e.clientY)*.5;}
      const dx = fx2 - lastX, dy = fy2 - lastY;
      if(Math.hypot(e.clientX-downX,e.clientY-downY)>5) {
        if(isTap)stageFX.lacher();
        isTap=false;
        app.freeView=true;
        document.body.classList.add('turning');
      }
      lastX = fx2; lastY = fy2;
      const sens = app.fov / Math.max(400, window.innerHeight) * 1.15;
      app.yaw = wrapDeg(app.yaw - dx * sens);
      app.pitch = clamp(app.pitch + dy * sens * 0.85, -4, 76);
      app.yawVel=clamp(-dx*sens*12,-98,98);
      app.pitchVel=clamp(dy*sens*11,-68,68);
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinch > 10) app.fov = clamp(app.fov * (lastPinch / d), app.fovMin||38, 76);
      lastPinch = d;
    }
  });
  const endPtr = e => {
    ptrs.delete(e.pointerId);
    if(ptrs.size===1) {
      const p=ptrs.values().next().value;
      lastX=p.x;lastY=p.y;
    }
    if (ptrs.size === 0) {
      cv.classList.remove('dragging');
      app.dragging=false;
      document.body.classList.remove('turning');
      const now=e.timeStamp;
      const ch=stageFX.lacher();
      if(isTap && e.type==='pointerup' && now-downTime>=480 && stormOn){
        // maintenu : un super-éclair, d'autant plus fort que la charge a duré
        stageFX.trigger(e.clientX/innerWidth,e.clientY/innerHeight,true,1+(ch?ch.n:0)*.8);
      } else if(isTap && e.type==='pointerup' && now-downTime<480){
        if(app.uiHidden) {setUiHidden(false);lastTap=-1000;}
        else if(now-lastTap<340){setUiHidden(true);lastTap=-1000;}
        else {lastTap=now;if(stormOn||performanceMode)stageFX.trigger(e.clientX/innerWidth,e.clientY/innerHeight,true)}
      }
    }
  };
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    app.freeView=true;
    app.fov = clamp(app.fov + e.deltaY * 0.03, app.fovMin||38, 76);
  }, { passive: false });

  // Compass click to aim toward clicked azimuth
  $('compassCanvas').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - r.left) / r.width - 0.5;
    aimAt(app.yaw+frac*136,app.pitch);
  });

  // Timeline scrubber
  const scr = $('scrubber');
  const scrubAt = clientX => {
    const r = scr.getBoundingClientRect();
    const f = clamp((clientX - r.left) / r.width, 0, 0.9999);
    jumpToMoment(Math.min(1439,Math.round(f*1440))/60);
    wakeHud();
  };
  scr.addEventListener('pointerdown', e => {
    app.scrubbing=true;
    scr.setPointerCapture(e.pointerId);
    scrubAt(e.clientX);
  });
  scr.addEventListener('pointermove',e=>{ if(app.scrubbing) scrubAt(e.clientX); });
  for(const name of ['pointerup','pointercancel','lostpointercapture']) scr.addEventListener(name,()=>{app.scrubbing=false;});
  scr.addEventListener('keydown',e=>{
    if(e.target!==scr) return;
    const n=e.shiftKey?1:1/60;
    const keys={ArrowRight:app.hour+n,ArrowLeft:app.hour-n,Home:0,End:23+59/60};
    if(e.key in keys){e.preventDefault();e.stopPropagation();jumpToMoment(keys[e.key]);}
  });

  // Play / Pause & speed
  $('btnPlay').addEventListener('click',()=>setPlaying(!app.playing));
  $('btnRate').addEventListener('click',()=>setRateOpen($('speedGroup').hidden));
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.rate-switch'))setRateOpen(false);
  });
  document.querySelectorAll('#speedGroup .spd-btn').forEach(b => {
    b.addEventListener('click', () => {
      app.speed = Number(b.dataset.spd);
      setRateOpen(false);
      setPlaying(true);
      syncSpeedButtons();
    });
  });

  // Aim buttons
  $('btnAimSun').addEventListener('click', () => {
    const a = getAstro(app.hour);
    toggleDrawer(false);
    aimAt(a.sunAz,clamp(a.sunAlt*RAD+2,12,72));
    if (a.sunAlt < -0.04) showToast('Le Soleil est actuellement sous l’horizon.');
  });
  $('btnAimMoon').addEventListener('click', () => {
    const a = getAstro(app.hour);
    toggleDrawer(false);
    aimAt(a.moonAz,clamp(a.moonAlt*RAD+2,12,72));
    if (a.moonAlt < -0.02) showToast('La Lune est actuellement sous l’horizon.');
  });

  // Compare clear vs loaded sky at exact same instant
  $('btnCompare').addEventListener('click',toggleComparison);

  // Top buttons
  $('btnDrawer').addEventListener('click',()=>toggleDrawer(true,'atlas'));
  document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>{
    toggleDrawer(!(app.drawerOpen && app.panel===b.dataset.open),b.dataset.open);
  }));
  $('btnCloseDrawer').addEventListener('click', () => toggleDrawer(false));
  $('clockCard').addEventListener('click',()=>toggleDrawer(true,'atlas'));
  $('btnHideUi').addEventListener('click', () => setUiHidden(true));
  $('btnShot').addEventListener('click',()=>{app.capture=true;});
  $('btnFs').addEventListener('click',async()=>{
    try{
      if(document.fullscreenElement) await document.exitFullscreen();
      else if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else setUiHidden(true);
    }catch{ setUiHidden(true); }
  });
  document.addEventListener('fullscreenchange',()=>{
    wakeHud();setUiHidden(false);
    const full=!!document.fullscreenElement;
    $('btnFs').title=full?'Quitter le plein écran':'Plein écran';
    $('btnFs').setAttribute('aria-label',$('btnFs').title);
    $('btnFs').classList.toggle('active',full);
  });
  $('btnAudio').addEventListener('click', () => {
    const on = audio.toggle();
    $('btnAudio').setAttribute('aria-pressed',String(on));
    $('btnAudio').title=on?'Couper le son':'Activer le son';
    $('btnAudio').classList.toggle('active', on);
    $('icoSoundOff').style.display = on ? 'none' : '';
    $('icoSoundOn').style.display = on ? '' : 'none';
  });

  // Toast action
  $('eventToastBtn').addEventListener('click', () => {
    if (app.toastAim) jumpToMoment(app.hour, app.toastAim);
    $('eventToast').classList.remove('show');
  });

  // Tabs
  document.querySelectorAll('.tab-btn').forEach(tb=>tb.addEventListener('click',()=>selectPanel(tb.dataset.tab)));

  // Scenes controls
  $('chkStory').addEventListener('change', e => {
    if(e.target.checked){
      applyPreset('story_aubrac',false);
      setPlaying(true);
      toggleDrawer(false);
    } else {
      exitStoryMode();
      app.sky.label='Ciel personnalisé';
    }
  });
  $('dateInput').addEventListener('change', e => {
    if(e.target.value && e.target.validity.valid){
      if(app.story) {exitStoryMode();app.sky.label='Ciel personnalisé';}
      app.dateStr=e.target.value;
      computeEphemeris();
    }else e.target.value=app.dateStr;
  });
  $('siteSelect').addEventListener('change', e => {
    exitStoryMode();
    performanceMode='';stageFX.reset();app.site = e.target.value;
    app.aurora=['laponie','tromso'].includes(app.site)?1:0;
    app.sky.label=GENUS_MAP[app.sky.low||app.sky.mid||app.sky.high]?.name||'Ciel clair';
    computeEphemeris();
  });
  function updateEV(){
    app.ev=Number($('ev').value)/10;
    $('evValue').textContent=`${app.ev>0?'+':''}${app.ev.toFixed(1).replace('.',',')} EV`;
  }
  $('ev').addEventListener('input',updateEV);
  $('resetEv').addEventListener('click',()=>{$('ev').value=0;updateEV();});
  $('lights').addEventListener('input',e=>{
    app.aurora=Number(e.target.value)/100;
    $('lightsValue').textContent=`${e.target.value} %`;
    if(['laponie','tromso'].includes(app.site) && !app.sky.low && !app.sky.mid && !app.sky.high) app.activePreset='aurora';
  });
  $('lights').addEventListener('change',renderEphemerisCard);
  $('polarAim').addEventListener('click',()=>{toggleDrawer(false);aimAt(0,12.5);});

  // Cloud controls
  $('chkMultiLayer').addEventListener('change', e => { app.multiLayer = e.target.checked; });
  $('slCov').addEventListener('input', e => {
    exitStoryMode();
    const v = Number(e.target.value) / 100;
    const g = GENUS_MAP[app.selectedGenus];
    if (g) {
      if (g.tier === 'high') { app.sky.high = g.id; app.sky.hCov = v; }
      else if (g.tier === 'mid') { app.sky.mid = g.id; app.sky.mCov = v; }
      else { app.sky.low=g.id;app.sky.lCov=v;if(g.id==='Cb')app.sky.hero=ease(0,0.55,v); }
    }
    $('valCov').textContent = `${e.target.value} %`;
  });
  $('slWind').addEventListener('input', e => {
    exitStoryMode();
    app.sky.wind = Number(e.target.value) / 100;
    $('valWind').textContent = `${app.sky.wind.toFixed(1).replace('.', ',')}×`;
  });
  $('slTurb').addEventListener('input', e => {
    exitStoryMode();
    app.sky.turb = Number(e.target.value) / 100;
    $('valTurb').textContent = app.sky.turb.toFixed(2).replace('.', ',');
  });
  $('slEvo').addEventListener('input', e => {
    app.sky.evo = Number(e.target.value) / 100;
    $('valEvo').textContent = `${app.sky.evo.toFixed(1).replace('.', ',')}×`;
  });

  // Precip controls
  $('chkAutoCloud').addEventListener('change',e=>{
    app.autoCloud=e.target.checked;
    if(app.autoCloud && app.sky.precip!=='none')selectPrecip(app.sky.precip);
    else renderPrecipUI();
  });
  document.querySelectorAll('#segRegime button').forEach(b => {
    b.addEventListener('click',()=>setRegime(b.dataset.val));
  });
  document.querySelectorAll('#segDist button').forEach(b => {
    b.addEventListener('click', () => {
      exitStoryMode();
      app.sky.pDist = b.dataset.val;
      app.manualDistance=true;
      if(app.sky.pDist==='far')fx.particles.length=0;
      renderPrecipUI();
    });
  });
  $('slPInt').addEventListener('input', e => {
    exitStoryMode();
    app.sky.pInt = Number(e.target.value) / 100;
    $('valPInt').textContent = `${e.target.value} %`;
  });
  $('chkFg').addEventListener('change', e => { app.showFg = e.target.checked; });
  $('btnResetGround').addEventListener('click', () => {
    app.ground = { wet: 0, snow: 0, ice: 0, hail: 0 };
    fx.clearAccum();
  });

  // Quality, volume & offline download
  document.querySelectorAll('#segQuality button').forEach(b => {
    b.addEventListener('click', () => {
      document.querySelectorAll('#segQuality button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      renderer.setQuality(b.dataset.val);
    });
  });
  $('slVol').addEventListener('input', e => {
    const v = Number(e.target.value) / 100;
    audio.setVolume(v);
    $('valVol').textContent = `${e.target.value} %`;
  });
  $('btnDownload').addEventListener('click',exportSky);

  // Wake HUD on any interaction
  window.addEventListener('pointermove', wakeHud, { passive: true });
  window.addEventListener('pointerdown', wakeHud, { passive: true });
  window.addEventListener('keydown', e => {
    wakeHud();
    if(e.key==='Escape') {setRateOpen(false);setUiHidden(false);toggleDrawer(false);return;}
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if(e.key.startsWith('Arrow'))app.freeView=true;
    if (e.code==='Space' && e.target.tagName!=='BUTTON'){e.preventDefault();$('btnPlay').click();}
    else if (e.code === 'ArrowLeft') app.yaw = wrapDeg(app.yaw - 6);
    else if (e.code === 'ArrowRight') app.yaw = wrapDeg(app.yaw + 6);
    else if (e.code === 'ArrowUp') app.pitch = clamp(app.pitch + 4, -4, 76);
    else if (e.code === 'ArrowDown') app.pitch = clamp(app.pitch - 4, -4, 76);
    else if (e.key === 'h' || e.key === 'H') setUiHidden(!app.uiHidden);
    else if (e.key === 'c' || e.key === 'C') $('btnCompare').click();
  });

  window.addEventListener('resize',()=>{
    if(!app.freeView && app.activePreset==='nuages')frameCumulus();
    if(dream)app.fov=innerWidth<innerHeight?75:51;
    renderer.resize();fx.resize();
  });
  document.addEventListener('visibilitychange',()=>{
    lastFrame=performance.now();
    if(audio.enabled && audio.ctx){
      if(document.hidden || annex) audio.ctx.suspend();
      else audio.ctx.resume();
    }
  });
}

// ---------------------------------------------------------------------------
// MAIN LOOP
// ---------------------------------------------------------------------------
let lastFrame = performance.now();
let uiTick = 0;

function updateGround(dt, pType, effInt) {
  const g = app.ground;
  const rate = dt * 0.045 * effInt;
  const dry = dt * 0.008;
  if (pType === 'rain' || pType === 'drizzle') {
    g.wet = clamp(g.wet + rate * 1.4, 0, 1);
    g.snow = clamp(g.snow - rate * 0.6, 0, 1);
    g.ice = clamp(g.ice - rate * 0.4, 0, 1);
    g.hail = clamp(g.hail - rate * 0.5, 0, 1);
  } else if (pType === 'snow' || pType === 'snow_pellets') {
    g.snow = clamp(g.snow + rate * 1.1, 0, 1);
    g.wet = clamp(g.wet - dry, 0, 1);
  } else if (pType === 'snow_grains') {
    g.snow = clamp(g.snow + rate * 0.35, 0, 0.32);
  } else if (pType === 'rain_snow_mix') {
    g.wet = clamp(g.wet + rate * 1.1, 0, 1);
    g.snow = clamp(g.snow + rate * 0.45, 0, 0.45);
  } else if (pType === 'freezing_rain' || pType === 'freezing_drizzle') {
    g.ice = clamp(g.ice + rate * 1.35, 0, 1);
    g.wet = clamp(g.wet + rate * 0.4, 0, 0.5);
  } else if (pType === 'small_hail' || pType === 'hail' || pType === 'heavy_hail') {
    g.hail = clamp(g.hail + rate * (pType === 'heavy_hail' ? 2.2 : 1.4), 0, 1);
    g.wet = clamp(g.wet + rate * 0.5, 0, 0.6);
  } else if (pType === 'ice_pellets') {
    g.ice = clamp(g.ice + rate * 0.5, 0, 0.6);
    g.hail = clamp(g.hail + rate * 0.4, 0, 0.35);
  } else if (pType === 'none') {
    g.wet = clamp(g.wet - dry, 0, 1);
    g.hail = clamp(g.hail - dry * 0.5, 0, 1);
  }
}

let voile=true;
function voiler(v){if(v===voile)return;voile=v;$('attente').classList.toggle('la',v);}
function frame(now,initial=false) {
  requestAnimationFrame(frame);
  if(document.hidden && !initial){lastFrame=now;return;}
  if(annex){lastFrame=now;return;}
  if(now-lastFrame<(renderer.quality==='low'?28:13) && now>lastFrame && !app.capture && !app.dragging && !app.scrubbing)return;
  const elapsed=clamp((now-lastFrame)/1000,0,1);
  const dt=Math.min(0.10,elapsed);
  lastFrame = now;
  const live=app.playing && !app.scrubbing && !document.hidden;
  if(live){app.realTime+=elapsed;if(trip&&!app.drawerOpen)advanceTrip(elapsed);}

  // Advance simulated time
  const prevHour = app.hour;
  if (live) {
    app.hour = (app.hour + (elapsed * app.speed) / 3600) % 24;
    advanceWeather(elapsed*Math.pow(app.speed,0.42));
  }
  const cell=convection(app.cur)
  if(live)stageFX.step(elapsed)
  // Storyline interpolation & subtle event notifications
  if (app.story) {
    evalStoryAt(app.hour);
    for (const ev of STORY_EVENTS) {
      if (prevHour < ev.hour && app.hour >= ev.hour && !app.firedEvents.has(ev.id)) {
        app.firedEvents.add(ev.id);
        showToast(ev.text,ev.aim);
      }
    }
    if (app.hour < prevHour) app.firedEvents.clear();
  }

  // Smooth camera target or inertia
  if (app.targetYaw !== null) {
    const dy = shortAngleDiff(app.yaw, app.targetYaw);
    const dp = app.targetPitch - app.pitch;
    const k = 1 - Math.exp(-dt * 4.8);
    app.yaw = wrapDeg(app.yaw + dy * k);
    app.pitch = clamp(app.pitch + dp * k, -4, 76);
    if (Math.abs(dy) < 0.15 && Math.abs(dp) < 0.15) { app.targetYaw = null; app.targetPitch = null; }
  } else {
    if (!app.dragging && (Math.abs(app.yawVel) > 0.05 || Math.abs(app.pitchVel) > 0.05)) {
      app.yaw = wrapDeg(app.yaw + app.yawVel * dt);
      app.pitch = clamp(app.pitch + app.pitchVel * dt, -4, 76);
      const damp = Math.exp(-dt * 7.5);
      app.yawVel *= damp; app.pitchVel *= damp;
    }
  }

  // Smooth weather uniforms
  const sk = app.sky, c = app.cur;
  const sm = live ? 1-Math.exp(-elapsed*5.2):1;
  c.hCov = lerp(c.hCov, sk.high ? sk.hCov : 0, sm);
  c.mCov = lerp(c.mCov, sk.mid  ? sk.mCov : 0, sm);
  c.lCov = lerp(c.lCov, sk.low  ? sk.lCov : 0, sm);
  c.turb = lerp(c.turb, sk.turb, sm);
  c.wind = lerp(c.wind, sk.wind, sm);
  c.pInt = lerp(c.pInt, sk.precip === 'none' ? 0 : sk.pInt, sm);
  c.hero = lerp(c.hero, sk.hero, sm);
  c.heroAz = wrapDeg(c.heroAz + shortAngleDiff(c.heroAz, sk.heroAz) * sm);
  c.moonGap = lerp(c.moonGap, sk.moonGap, sm);

  // Astronomy
  const astro = getAstro(app.hour), ext = getSkyExtras(app.hour, astro);
  if (app.track && !app.freeView && !app.dragging) {       // éclipses : la vue suit le Soleil ou la Lune, qui s'élèvent et tournent pendant les deux heures
    const cible = app.track === 'sun' ? [astro.sunAz, astro.sunAlt * RAD] : [astro.moonAz, astro.moonAlt * RAD], kk = live ? 1 - Math.exp(-elapsed * 3) : 1;
    app.yaw = wrapDeg(app.yaw + shortAngleDiff(app.yaw, cible[0]) * kk);
    app.pitch += (clamp(cible[1] - app.trackLift, 1, 68) - app.pitch) * kk;
  }

  // Meter the sky, not the tiny solar core. No previous-frame EV survives a time jump.
  const sy = astro.sunDir[1];
  const night=ease(-0.048,-0.212,sy);
  const polar=['laponie','tromso'].includes(app.site)?app.aurora*ease(-0.078,-0.219,sy):0;
  const facing=Math.cos((app.yaw-astro.sunAz)*DEG)*Math.cos(astro.sunAlt)*Math.cos(app.pitch*DEG)+Math.sin(app.pitch*DEG)*sy;
  const overcast=clamp(c.lCov*(sk.low==='Ns'?1:0.42)+c.mCov*(sk.mid==='As'?0.55:0.21),0,1);
  const meter=ease(-0.024,0.23,sy)*(0.31+0.34*ease(0.36,1,facing)-0.18*overcast);
  const cotton=singleCumulus(sk);
  const fairDay=cotton || (app.compareSaved && singleCumulus(app.compareSaved.sky)) ? ease(0.052,0.34,sy) : 0;
  c.exposure=2**(app.ev-lerp(meter,0.39*ease(0.38,0.97,facing),fairDay)+0.14*night);

  // Convective shower pulse (abrupt bursts & lulls)
  const spRaw=0.54+0.39*Math.sin(app.realTime*0.24)+0.26*Math.sin(app.realTime*0.61+1.4);
  const showerPulse=ease(0.16,0.46,spRaw)*(0.77+0.31*spRaw);

  // Update ground accumulation when precipitating locally
  const distMul = sk.pDist === 'here' ? 1.0 : (sk.pDist === 'mid' ? 0.18 : 0.0);
  if(live) updateGround(dt,sk.precip,c.pInt*distMul*(sk.regime==='shower'?showerPulse:1));

  const renderState = {
    realTime: app.realTime,
    night, aurora:polar, cotton, fairDay,look:+$('look').value,poem:({meteors:1,nebula:2,aurora:3,bow:4})[app.activePreset]||0,seed,
    cloudTime: app.cloudTime,
    evoTime: app.evoTime,
    yawRad: app.yaw * DEG,
    pitchRad: app.pitch * DEG,
    fovRad: app.fov * DEG,
    sunDir: astro.sunDir,
    moonDir: ext.moonDir,
    moonFrac: ext.moonFrac,
    moonR: ext.moonR, moonAxes: ext.moonAxes, shadow: ext.shadow, planets: ext.planets, sunVis: ext.sunVis, eclDim: ext.eclDim,
    lst: astro.lst,
    latRad: astro.latRad,
    turb: c.turb,
    wind: c.wind,
    exposure: c.exposure,
    siteIdx: ({belle:1,dune:1,chamonix:2,tromso:3})[app.site]??Math.max(0,SITE_KEYS.indexOf(app.site)),
    hCode: sk.high ? GENUS_MAP[sk.high].code : 0, hSp: sk.hSp, hVar: sk.hVar, hCov: c.hCov, hFeat: sk.hFeat,
    mCode: sk.mid  ? GENUS_MAP[sk.mid].code  : 0, mSp: sk.mSp, mVar: sk.mVar, mCov: c.mCov, mFeat: sk.mFeat,
    lCode: sk.low  ? GENUS_MAP[sk.low].code  : 0, lSp: sk.lSp, lVar: sk.lVar, lCov: c.lCov, lFeat: sk.lFeat,
    heroStr:c.hero*cell.amp,heroAzRad:cellAz*DEG,heroDist:cell.dist,growth:cellLift,flash:mag,flashAt:flashAt.slice(),
    moonGap: c.moonGap,
    precipId: sk.precip,
    pIdx: PRECIP_INDEX[sk.precip] || 0,
    pInt: c.pInt*(sk.low==="Cb"?.12+.88*cellLift:1),
    pShower: sk.regime === 'shower',
    pDist: sk.pDist,
    pDistIdx: sk.pDist === 'far' ? 0 : (sk.pDist === 'mid' ? 1 : 2),
    showerPulse,
    gWet: app.ground.wet, gSnow: app.ground.snow, gIce: app.ground.ice, gHail: app.ground.hail
  };

  if(live && !initial)renderer.adaptQuality(elapsed);
  let montre=true;
  try {montre=renderer.render(renderState)!==false;} catch(err){
    if(renderer instanceof SkyRenderer){useSoftware(err);$('look').disabled=true;$('look').value='0';renderer.render(renderState);}
    else throw err;
  }
  voiler(!montre);
  if(!montre)return;
  $('guess').hidden=!dream||!cotton||trip;
  const impacts=sk.pDist==='here' && !['none','diamond_dust'].includes(sk.precip);
  const showForeground=app.showFg && !app.compareSaved && (impacts || Math.max(...Object.values(app.ground))>0.03);
  fx.updateAndDraw(live?dt:0,renderState,showForeground);
  if(app.site==="perigord"&&!app.compareSaved)glowworms(renderState);
  if(!app.compareSaved)stageFX.paint(renderState);
  measureLight(now);
  if(live){audio.acc=(audio.acc||0)+dt;if(audio.acc>.058){audio.update(audio.acc,renderState);audio.acc=0}}
  if(app.capture){app.capture=false;takePicture();}

  // Throttled HUD updates (~15 Hz)
  uiTick += dt;
  if (uiTick > 0.065) {
    uiTick = 0;
    refreshClock(astro);
    drawCompass(astro);
    if(app.drawerOpen && app.panel==='atlas') {
      const fps=app.playing?(renderer.fpsAvg?`${Math.round(renderer.fpsAvg)} i/s`:'Mesure'):'Pause';
      const text=`${renderer instanceof SkyRenderer?'WebGL':'Mode 2D'} · ${fps}`;
      if($('fpsReadout').textContent!==text)$('fpsReadout').textContent=text;
    }
    if ((trip||document.fullscreenElement) && !app.drawerOpen && $('speedGroup').hidden && !app.uiHidden && now-app.lastInteract>4500) {
      $('hud').classList.add('dimmed');
    }
  }
}

function boot() {
  try {
    try {renderer = new SkyRenderer($('glCanvas'));} catch(err){useSoftware(err);}
    if(renderer instanceof SoftwareSky){$('look').disabled=true;$('look').options[0].text='Naturel · 2D'}
    fx = new PrecipFx($('fxCanvas'));
    audio = new SkyAudio();
    compassCtx = $('compassCanvas').getContext('2d');
    renderAtlas();
    bindEvents();
    applyPreset(openingScene(),true);
    // pour les essais : « ?date=2028-03-28T22:30:00+02:00 » impose l'instant (converti à l'heure locale du lieu), « &lieu=alpes » le lieu
    try {
      const q=new URLSearchParams(location.search), d=q.get('date'), l=q.get('lieu');
      if(l && SITES[l]){app.site=l;$('siteSelect').value=l;}
      const t=d?new Date(d):null;
      if(t && !isNaN(t)){
        const loc=new Date(t.getTime()+siteUtcOffsetHours(app.site,t.getUTCFullYear(),t.getUTCMonth()+1,t.getUTCDate())*3600000);
        app.dateStr=loc.toISOString().slice(0,10);app.hour=loc.getUTCHours()+loc.getUTCMinutes()/60;$('dateInput').value=app.dateStr;
      }
      if(l||t){computeEphemeris();snapWeather();}
    } catch(e) { /* adresse illisible */ }
    window.addEventListener('hashchange',()=>applyPreset(openingScene(),true));
    drawCompass(getAstro(app.hour));
    // Paint once even if the preview has not started its animation clock yet.
    lastFrame = performance.now();
    frame(lastFrame,true);
    lastFrame = performance.now();
  } catch (err) {
    console.error(err);
    $('fallback').style.display = 'flex';
    $('fallbackLog').textContent = String(err && err.stack ? err.stack : err);
  }
}
const isles=[["reference", "Le ciel de r\u00e9f\u00e9rence", "Stratocumulus \u00b7 lumi\u00e8re de fin de jour"], ["both", "Tout se l\u00e8ve, tout se couche", "Soleil et Lune complets \u00b7 24 h"], ["croissant", "Le croissant dans la trou\u00e9e", "Lune fine \u00b7 altocumulus perlucidus"], ["lastray", "L\u2019averse du dernier rayon", "Cumulonimbus \u00b7 averse \u00b7 derni\u00e8res minutes"], ["clear", "Coucher limpide", "Voile t\u00e9nu \u00b7 r\u00e9f\u00e9rence de comparaison"], ["overcast", "Coucher sous stratus", "Ciel bouch\u00e9 \u00b7 m\u00eame heure que \u00ab limpide \u00bb"], ["neige", "Neige fine du soir", "Nimbostratus \u00b7 neige continue \u00b7 hiver"], ["grele", "L\u2019heure de la gr\u00eale", "Cumulonimbus calvus \u00b7 averse de gr\u00eale"], ["lenticulaire", "Vent de lenticulaire", "Altocumulus lenticularis \u00b7 vent fort"], ["poudrin", "Poudrin de glace", "Stratus hivernal \u00b7 paillettes de glace"]];
const route=['clear_dawn','diamond_dust','nuages','dream','cb_anvil','bow','rose','sea','sylve','full_moon_eq','meteors','nebula','aurora','polar_song','medusa','orchard','genesis','crystal','farfadets'];
function stopTrip(){
 trip=false;$('journey').hidden=true;$('fade').style.opacity=0;
}
function advanceTrip(dt){
 journey+=dt;
 if(journey>=36){
   journey-=36;leg=(leg+1)%route.length;
   applyPreset(route[leg],true);
 }
 $('fade').style.opacity=String(Math.max(0,1-Math.min(journey,36-journey)/1.7));
 if(!app.dragging&&!app.targetYaw&&!app.drawerOpen)app.yaw=wrapDeg(app.yaw+dt*.19);
}
$('travel').onclick=()=>{
 trip=true;leg=0;journey=0;applyPreset(route[0],true);setPlaying(true);toggleDrawer(false);
};
$('journey').onclick=stopTrip;
$('clue').onclick=()=>{
 const i=Math.round((wrapDeg(app.yaw-270-(app.cloudTime-42)*.08856))/60)%6;
 $('clue').textContent=['Une baleine ?','Un lapin ?','Un voilier ?','Un chat ?','Un papillon ?','Un château ?'][i];shape=i;
};
function lookFor(){
 app.yawVel=app.pitchVel=0;
 aimAt(wrapDeg(270+60*shape+(app.cloudTime-42)*.08856),18);
 $('clue').textContent='Un indice';
}
$('nextForm').onclick=()=>{shape=(shape+1)%6;lookFor()};
$('anew').onclick=()=>{seed=Math.floor(Math.random()*2147483647);maps.cumulus=null;if(renderer)renderer.saut=true;lookFor()};
window.exportSky=exportSky;
function forestTexture(limit){
 const w=Math.min(limit,4096),h=w/8,c=document.createElement('canvas');
 c.width=w;c.height=h;const g=c.getContext('2d'),rng=makeRng(19820515);
 g.scale(w/4096,w/4096);
 function tree(x,y,l,a,d){
  const u=x+l*Math.sin(a),v=y-l*Math.cos(a);
  g.lineWidth=l*.1+.45;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  if(d>0){
    tree(u,v,l*(.61+.23*rng()),a-.52+rng()*.46,d-1);
    tree(u,v,l*(.61+.23*rng()),a+.63-rng()*.47,d-1);
    if(rng()<.41)tree(u,v,l*.6,a+.25-rng()*.5,d-1);
  }else for(let j=0;j<13;j++){
    const t=rng()*6.28,r=rng()*l*.86;
    g.beginPath();g.arc(u+Math.cos(t)*r,v+Math.sin(t)*r,.48+l*rng()*.44,0,6.29);g.fill();
  }
 }
 for(let layer=0;layer<4;layer++){
  g.fillStyle=g.strokeStyle=['#989898','#676767','#303030','#090909'][layer];
  for(let i=0;i<4096;i++){
   let a=i*Math.PI/2048, hill=296+layer*31+17*Math.sin(a*5+layer)+9*Math.sin(a*9+layer*2)+4*Math.cos(a*21);
   g.fillRect(i,hill-3*rng(),1.1,310);
   if(layer<3 && rng()<.43)tree(i,hill+2,2+rng()*(2+layer*3),rng()*.52-.26,2);
   if(layer===3){
    for(let j=0;j<3;j++){g.beginPath();g.moveTo(i,hill+2);g.lineTo(i+9*rng()-6,hill-rng()*17);g.stroke()}
    if(i%61===0 && rng()<.65 && Math.abs(i-1434)>198) tree(i,hill+7,17+rng()*30, .32-rng()*.63,5);
    if(i===1220||i===1670)tree(i,hill+12,68,.08,7);
   }
  }
 }
 return [w,h,g.getImageData(0,0,w,h).data];
}
function glowworms(st){
 const g=contexteCiel(),w=fx.w,h=fx.h,t=st.realTime,rand=makeRng(1687);
 const light=ease(.03,-.078,st.sunDir[1]);
 if(!light)return;
 fx.painted=true;g.save();g.globalCompositeOperation='lighter';lumVu=showAge;
 for(let i=0;i<150;i++){
   let a=(rand()-.5)*Math.PI*2-st.yawRad+.029*Math.sin(.53*t+i);
   let y=rand()*.31-.24+.024*Math.cos(.67*t+i*.7),z=Math.cos(a);
   let depth=z*Math.cos(st.pitchRad)+y*Math.sin(st.pitchRad),s=h*.5/Math.tan(st.fovRad*.5)/depth;
   let x=w*.5+Math.sin(a)*s,b=h*.5-(y*Math.cos(st.pitchRad)-z*Math.sin(st.pitchRad))*s;
   const amp=Math.max(0,Math.sin(t*(.7+rand()*.8)+i*21.35))**3,r=(5+rand()**3*16)*h/640;
   if(depth<=0||amp<.02||x<0||x>w||b<0||b>h)continue;
   g.globalAlpha=light*amp;const f=g.createRadialGradient(x,b,0,x,b,r);
   f.addColorStop(0,'#fffdae');f.addColorStop(.11,'#e4ff62');f.addColorStop(.22,'#cdff3b55');f.addColorStop(1,'#bbff1a00');
   g.fillStyle=f;g.fillRect(x-r,b-r,2*r,2*r);
 }
 g.restore();
}

/* Lumière — Modèle : profils d'appareils, scènes de référence, projet (scènes, conduites), transitions et conduite.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('modele', function (interne) {
const { LASER_PATTERNS, MOTIF_ANCIEN } = interne.lasers;
const motif = (ancien) => MOTIF_ANCIEN[ancien];   // numéros d'origine des motifs laser → numérotation sans doublons
const ex = interne.donnees.exemples;
const { easeCubicIn, easeCubicOut, easeSinInOut, easeLinear } = interne.bibliotheques;

// ---------------------------------------------------------------------------
// src/lib/profiles (d'origine) — 26 profils d'appareils (canaux, limites, gobos)
// ---------------------------------------------------------------------------
// Profils réutilisables d'appareils : commandes, limites optiques et signature lumineuse.
// Calibrages d'angles et températures appuyés sur l'Open Fixture Library (https://open-fixture-library.org/),
// notamment Clay Paky Sharpy (0–3.8°), Martin MAC Aura (11–58°) et ETC Source Four LED Series 2 Lustr (2725–6450 K).

const CT = {
    dim: { key: 'dim', label: 'Intensité', min: 0, max: 1, step: 0.01 },
    hue: { key: 'hue', label: 'Teinte (°)', min: 0, max: 360, step: 1 },
    sat: { key: 'sat', label: 'Saturation (0 = blanc)', min: 0, max: 1, step: 0.01 },
    temp: { key: 'temp', label: 'Température (2700 K → 8000 K)', min: 0, max: 1, step: 0.01 },
    pan: { key: 'pan', label: 'Pan (orientation horizontale)', min: -1, max: 1, step: 0.01 },
    tilt: { key: 'tilt', label: 'Tilt (orientation verticale)', min: -1, max: 1, step: 0.01 },
    zoom: { key: 'zoom', label: 'Zoom (serré → large)', min: 0, max: 1, step: 0.01 },
    iris: { key: 'iris', label: 'Iris (ouverture)', min: 0, max: 1, step: 0.01 },
    frost: { key: 'frost', label: 'Frost (diffusion)', min: 0, max: 1, step: 0.01 },
    gobo: { key: 'gobo', label: 'Gobo / motif (0 = aucun)', min: 0, max: 16, step: 1 },
    goboRot: { key: 'goboRot', label: 'Rotation du gobo', min: -1, max: 1, step: 0.01 },
    prism: { key: 'prism', label: 'Prisme (0 = off, 1 = 3×, 2 = 5×)', min: 0, max: 2, step: 1 },
    strobe: { key: 'strobe', label: 'Stroboscope (verrouillé par défaut)', min: 0, max: 1, step: 0.01 },
    speed: { key: 'speed', label: 'Vitesse', min: 0, max: 1, step: 0.01 },
    scan: { key: 'scan', label: 'Ouverture / balayage', min: 0.1, max: 1, step: 0.01 },
    pattern: { key: 'pattern', label: 'Motif / Programme', min: 0, max: 3, step: 1 },
    roll: { key: 'roll', label: 'Nombre de faisceaux', min: 0, max: 1, step: 0.01 },
    amount: { key: 'amount', label: 'Pixels allumés', min: 0, max: 1, step: 0.01 },
    direction: { key: 'direction', label: 'Sens du balayage', min: -1, max: 1, step: 1 },
    evolution: { key: 'evolution', label: 'Transformation du motif', min: 0, max: 1, step: 0.01 },
    persistence: { key: 'persistence', label: 'Persistance du tracé', min: 0.18, max: 1, step: 0.01 },
    colorMode: { key: 'colorMode', label: 'Mode couleur laser', min: 0, max: 3, step: 1 },
};
// Gobos : la planche générée (4 × 4) ; les huit premiers gardent le rôle des gobos d'origine (voir GOBO_PLANCHE du rendu)
const GOBO_NAMES = [
    'Aucun',
    'Étoile',
    'Brisures (vitrail)',
    'Anneaux',
    'Feuillage',
    'Matrice de points',
    'Vortex',
    'Éclats',
    'Fenêtre',
    'Nuages',
    'Rayons',
    'Vagues',
    'Flocons',
    'Branches',
    'Briques',
    'Flammes',
    'Rosace',
];
const LASER_COLOR_MODES = ['Monochrome', 'Bicolore', 'Spectre RGB', 'Blanc pur'];
const LASER_DIRECTIONS = {
    [-1]: 'Anti-horaire',
    0: 'Aller-retour',
    1: 'Horaire',
};
const BASE_PARAMS = {
    dim: 1, hue: 0, sat: 1, temp: 0.5,
    pan: 0, tilt: 0, zoom: 0.5, iris: 1, frost: 0,
    gobo: 0, goboRot: 0, prism: 0, strobe: 0,
    speed: 0.5, scan: 0.65, pattern: 0, roll: 0.5, amount: 1,
    direction: 1, evolution: 0.7, persistence: 1, colorMode: 0,
};
function makeParams(p) {
    return { ...BASE_PARAMS, ...p.defaults };
}
const PIXEL_PROGRAMS = ['Statique', 'Poursuite', 'Arc-en-ciel', 'Scintillement'];
const PROFILES = [
    // ───── Éclairage fixe ─────
    {
        id: 'par_led', name: 'PAR LED RGB 18×10 W', family: 'fixe', kind: 'par', color: 'rgb',
        narrow: 22, wide: 44, soft: 0.72, lumen: 0.55, gobos: 0, prism: false, strobe: false,
        defaults: { zoom: 0.45, hue: 210, sat: 0.9 }, controls: ['dim', 'hue', 'sat'],
        signature: 'Halo rond, doux et saturé ; transition progressive des bords sur le sol et les silhouettes.',
        limits: ['Angle fixe (pas de pan/tilt)', 'Pas de gobo ni de zoom motorisé'],
    },
    {
        id: 'par64', name: 'PAR 64 halogène 1 kW', family: 'fixe', kind: 'par', color: 'warm',
        narrow: 20, wide: 38, soft: 0.85, lumen: 0.58, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.08, zoom: 0.5 }, controls: ['dim', 'temp'],
        signature: 'Blanc ambré 2800 K très chaud, bords fondus : idéal en contre-jour rock ou acoustique.',
        limits: ['Température chaude fixe (halogène)', 'Pas de zoom ni de motif'],
    },
    {
        id: 'pc1k', name: 'PC 1 kW (lentille plan-convexe)', family: 'fixe', kind: 'pc', color: 'white',
        narrow: 12, wide: 56, soft: 0.42, lumen: 0.82, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.3, zoom: 0.35 }, controls: ['dim', 'temp', 'zoom'],
        signature: 'Bord mi-net plus défini qu’un Fresnel, avec zoom large pour découper un îlot de scène.',
        limits: ['Orientation manuelle fixe', 'Pas de gobo'],
    },
    {
        id: 'fresnel', name: 'Fresnel 1 kW', family: 'fixe', kind: 'fresnel', color: 'white',
        narrow: 18, wide: 62, soft: 0.96, lumen: 0.78, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.25, zoom: 0.55 }, controls: ['dim', 'temp', 'zoom'],
        signature: 'Grand halo ultra-doux sans bord marqué : unifie l’espace et adoucit les visages.',
        limits: ['Pas de motif', 'Bord volontairement très diffus'],
    },
    {
        id: 'ellipsoidal', name: 'Découpe ellipsoïdale 750 W', oflRef: 'ETC Source Four LED Lustr (OFL)',
        family: 'fixe', kind: 'ellipsoidal', color: 'white',
        narrow: 14, wide: 34, soft: 0.06, lumen: 0.92, gobos: 16, prism: false, strobe: false,
        defaults: { temp: 0.38, zoom: 0.45, gobo: 1, goboRot: 0.15 },
        controls: ['dim', 'temp', 'zoom', 'iris', 'gobo', 'goboRot', 'frost'],
        signature: 'Bord au rasoir qui découpe une forme nette ; le gobo strie la brume et se grave au sol.',
        limits: ['Orientation fixe en accroche', 'Frost pour adoucir la projection'],
    },
    {
        id: 'followspot', name: 'Poursuite 1200 W', family: 'fixe', kind: 'followspot', color: 'white',
        narrow: 6, wide: 18, soft: 0.12, lumen: 1.05, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.45, zoom: 0.1, iris: 0.65, pan: 0 },
        controls: ['dim', 'temp', 'zoom', 'iris', 'frost', 'pan', 'tilt'],
        signature: 'Faisceau serré, blanc brillant et net ; l’iris isole instantanément une silhouette.',
        limits: ['Suivi d’une cible unique', 'Pas de gobo'],
    },
    {
        id: 'flood', name: 'Projecteur diffus (flood)', family: 'fixe', kind: 'flood', color: 'white',
        narrow: 68, wide: 105, soft: 1, lumen: 0.52, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.35, zoom: 0.5 }, controls: ['dim', 'temp'],
        signature: 'Nappe large sans cône marqué : baigne uniformément le plateau et le fond.',
        limits: ['Aucune forme géométrique', 'Pas de rotation'],
    },
    {
        id: 'cyc', name: 'Cyclorama LED 8 cellules', family: 'fixe', kind: 'cyc', color: 'rgb',
        narrow: 75, wide: 115, soft: 0.92, lumen: 0.62, gobos: 0, prism: false, strobe: false,
        defaults: { hue: 220, sat: 0.85 }, controls: ['dim', 'hue', 'sat'],
        signature: 'Lave le mur de fond d’un dégradé horizontal saturé qui détache les silhouettes.',
        limits: ['Orienté sur le fond de scène', 'Pas de faisceau étroit'],
    },
    {
        id: 'strip', name: 'Rampe LED 6 cellules', family: 'fixe', kind: 'strip', color: 'rgb',
        narrow: 24, wide: 48, soft: 0.62, lumen: 0.64, gobos: 0, prism: false, pixels: [6, 1], strobe: false,
        defaults: { hue: 300, sat: 1, pattern: 1 }, controls: ['dim', 'hue', 'sat', 'pattern', 'speed'],
        programs: PIXEL_PROGRAMS,
        signature: 'Six cellules alignées qui créent chacune leur colonne douce et leur tache au sol.',
        limits: ['Angle fixe', 'Programmes de chenillard intégrés'],
    },
    // ───── Éclairage motorisé ─────
    {
        id: 'lyre_7r', name: 'Lyre Beam 7R (type Sharpy)', oflRef: 'Clay Paky Sharpy 0–3.8° (OFL)',
        family: 'motorise', kind: 'beam', color: 'rgb',
        narrow: 2.0, wide: 4.5, soft: 0.04, lumen: 1.12, gobos: 16, prism: true, strobe: false,
        defaults: { zoom: 0.35, hue: 195, sat: 0, pan: 0, tilt: 0 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom', 'iris', 'gobo', 'goboRot', 'prism'],
        signature: 'Colonne ultra-serrée et dense qui tranche la brume sur toute la salle ; prisme 3× ou 5×.',
        limits: ['Angle serré (2°–4,5°)', 'Couleur par roue (simulée en HSV + blanc pur)'],
    },
    {
        id: 'lyre_compact', name: 'Lyre spot compacte 60 W', family: 'motorise', kind: 'beam', color: 'rgb',
        narrow: 4.5, wide: 11, soft: 0.1, lumen: 0.68, gobos: 0, prism: false, strobe: false,
        defaults: { zoom: 0.35, sat: 1, hue: 200 }, controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom'],
        signature: 'Petit pinceau vif, réactif et coloré pour les rythmes rapides en club.',
        limits: ['Portée moindre qu’un beam 7R', 'Pas de gobo'],
    },
    {
        id: 'moving_spot', name: 'Spot motorisé 350 W', family: 'motorise', kind: 'spot', color: 'white',
        narrow: 9, wide: 26, soft: 0.2, lumen: 0.96, gobos: 16, prism: true, strobe: false,
        defaults: { temp: 0.45, zoom: 0.45, gobo: 3, goboRot: 0.2 },
        controls: ['dim', 'temp', 'pan', 'tilt', 'zoom', 'iris', 'gobo', 'goboRot', 'frost', 'prism'],
        signature: 'Cône moyen articulé qui découpe la brume en faisceaux de gobo et tourne avec son prisme.',
        limits: ['Température de blanc réglable', 'Frost pour passer en halo doux'],
    },
    {
        id: 'moving_wash', name: 'Wash motorisé RGBW (type MAC Aura)', oflRef: 'Martin MAC Aura 11–58° (OFL)',
        family: 'motorise', kind: 'wash', color: 'rgb',
        narrow: 14, wide: 56, soft: 0.88, lumen: 0.76, gobos: 0, prism: false, strobe: false,
        defaults: { zoom: 0.65, sat: 0.88, hue: 275 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom', 'frost'],
        signature: 'Large nappe veloutée sans bord dur ; sculpte l’ambiance et mélange les couleurs au sol.',
        limits: ['Pas de gobo', 'Faisceau doux même au zoom serré'],
    },
    {
        id: 'moving_profile', name: 'Profile motorisé 575 W', family: 'motorise', kind: 'profile', color: 'white',
        narrow: 10, wide: 34, soft: 0.08, lumen: 1.0, gobos: 16, prism: false, strobe: false,
        defaults: { temp: 0.42, zoom: 0.45, gobo: 8, goboRot: 0.1 },
        controls: ['dim', 'temp', 'pan', 'tilt', 'zoom', 'iris', 'gobo', 'goboRot', 'frost'],
        signature: 'Découpe motorisée au contour franc : projections architecturales mobiles et précises.',
        limits: ['Blanc modulable (2700–8000 K)', 'Sans prisme'],
    },
    {
        id: 'hybrid', name: 'Hybride Beam/Spot/Wash 380 W', family: 'motorise', kind: 'hybrid', color: 'rgb',
        narrow: 3, wide: 36, soft: 0.42, lumen: 0.96, gobos: 16, prism: true, strobe: false,
        defaults: { zoom: 0.35, sat: 0.9, hue: 330 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom', 'gobo', 'goboRot', 'prism', 'frost'],
        signature: 'Cœur net de beam serti d’un halo wash : passe du rayon serré au bain de scène par le zoom.',
        limits: ['Transition continue beam → wash par zoom/frost'],
    },
    {
        id: 'mirror_scanner', name: 'Scanner à miroir mobile', family: 'motorise', kind: 'mirror', color: 'rgb',
        narrow: 2.2, wide: 3.8, soft: 0.04, lumen: 0.95, gobos: 0, prism: false, strobe: false,
        defaults: { sat: 1, hue: 140, speed: 0.65, scan: 0.6 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'speed', 'scan'],
        signature: 'Miroir ultra-rapide qui fouette la brume d’un trait vif et précis.',
        limits: ['Angle fixe étroit', 'Pas de gobo'],
    },
    {
        id: 'roller_scanner', name: 'Scanner à rouleau (barillet)', family: 'motorise', kind: 'roller', color: 'rgb',
        narrow: 2.6, wide: 3.5, soft: 0.08, lumen: 0.92, gobos: 0, prism: false, strobe: false,
        defaults: { sat: 1, hue: 36, roll: 0.65, speed: 0.45 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'roll', 'speed'],
        signature: 'Peigne de faisceaux parallèles qui basculent ensemble comme une herse lumineuse.',
        limits: ['Jusqu’à 5 faisceaux synchrones', 'Pas de gobo'],
    },
    // ───── Effets de scène et de piste ─────
    {
        id: 'strobe', name: 'Stroboscope LED 3000 lm', family: 'effet', kind: 'strobe', color: 'white',
        narrow: 50, wide: 95, soft: 0.65, lumen: 0.95, gobos: 0, prism: false, strobe: true,
        defaults: { temp: 0.7, strobe: 0.45 }, controls: ['dim', 'temp', 'strobe'],
        signature: 'Éclair bref et sec qui fige la brume. Verrouillé par défaut (sécurité photosensible).',
        limits: ['Désactivé par défaut (activation manuelle dédiée)', 'Soumis à l’atténuation des éclats'],
    },
    {
        id: 'blinder', name: 'Blinder 6×4 W (Molefay)', family: 'effet', kind: 'blinder', color: 'white',
        narrow: 60, wide: 75, soft: 0.78, lumen: 1.05, gobos: 0, prism: false, strobe: true,
        defaults: { sat: 0.15, hue: 34, strobe: 0 }, controls: ['dim', 'hue', 'sat', 'strobe'],
        signature: 'Vague lumineuse chaude vers le public pour les accents collectifs.',
        limits: ['Soumis à l’atténuation des éclats', 'Mode stroboscope verrouillé par défaut'],
    },
    {
        id: 'bar_led', name: 'Barre LED 12 pixels', family: 'effet', kind: 'bar', color: 'rgb',
        narrow: 34, wide: 68, soft: 0.55, lumen: 0.72, gobos: 0, prism: false, pixels: [12, 1], strobe: false,
        defaults: { hue: 200, sat: 1, pattern: 1, speed: 0.6 }, controls: ['dim', 'hue', 'sat', 'pattern', 'speed'],
        programs: PIXEL_PROGRAMS,
        signature: 'Douze LED adressables qui créent des vagues mobiles dans la fumée et sur la piste.',
        limits: ['Pixels en ligne', '4 programmes de pixel-mapping'],
    },
    {
        id: 'tube_led', name: 'Tube LED vertical 1 m', family: 'effet', kind: 'tube', color: 'rgb',
        narrow: 36, wide: 70, soft: 0.55, lumen: 0.65, gobos: 0, prism: false, pixels: [1, 8], strobe: false,
        defaults: { hue: 320, sat: 1, pattern: 2, speed: 0.5 }, controls: ['dim', 'hue', 'sat', 'pattern', 'speed'],
        programs: PIXEL_PROGRAMS,
        signature: 'Colonne lumineuse segmentée qui pulse verticalement et découpe l’architecture.',
        limits: ['Montage vertical', '8 segments'],
    },
    {
        id: 'pixel_matrix', name: 'Matrice de pixels 8×4', family: 'effet', kind: 'matrix', color: 'rgb',
        narrow: 35, wide: 72, soft: 0.52, lumen: 0.8, gobos: 0, prism: false, pixels: [8, 4], strobe: false,
        defaults: { hue: 280, sat: 1, pattern: 1, speed: 0.55, amount: 0.8 },
        controls: ['dim', 'hue', 'sat', 'pattern', 'speed', 'amount'],
        programs: PIXEL_PROGRAMS,
        signature: 'Mur matriciel de 32 pixels individuels qui projettent leurs reflets colorés sur la piste.',
        limits: ['Grille fixe 8×4'],
    },
    {
        id: 'mirror_ball', name: 'Boule à facettes 40 cm', family: 'effet', kind: 'ball', color: 'white',
        narrow: 1, wide: 1, soft: 0.3, lumen: 0.72, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.55, speed: 0.35 }, controls: ['dim', 'temp', 'speed'],
        signature: 'Constellation de reflets qui orbitent sur les murs, le sol et les silhouettes.',
        limits: ['Reflets ponctuels sans cône continu', 'Vitesse de rotation'],
    },
    {
        id: 'multibeam', name: 'Multi-faisceaux (moonflower)', family: 'effet', kind: 'multibeam', color: 'rgb',
        narrow: 1.8, wide: 2.2, soft: 0.14, lumen: 0.8, gobos: 0, prism: false, strobe: false,
        defaults: { hue: 185, sat: 1, speed: 0.45 }, controls: ['dim', 'hue', 'sat', 'pan', 'speed'],
        signature: 'Gerbe rotative de 12 fins pinceaux colorés qui étoilent la brume.',
        limits: ['Ouverture fixe des pinceaux'],
    },
    {
        id: 'blacklight', name: 'Lumière noire UV 4×20 W', family: 'effet', kind: 'uv', color: 'uv',
        narrow: 90, wide: 120, soft: 1, lumen: 0.85, gobos: 0, prism: false, strobe: false,
        defaults: {}, controls: ['dim'],
        signature: 'Bain ultraviolet profond qui fait fluorescer les blancs et contours du public.',
        limits: ['Teinte UV fixe', 'Pas de faisceau serré'],
    },
    {
        id: 'laser_sim', name: 'Laser vectoriel RGB', family: 'effet', kind: 'laser', color: 'rgb',
        narrow: 0.6, wide: 0.6, soft: 0, lumen: 1.05, gobos: 0, prism: false, strobe: false,
        defaults: {
            hue: 130, sat: 1, speed: 0.45, scan: 0.72, pattern: motif(12),
            direction: 1, evolution: 0.72, persistence: 1.0, colorMode: 0,
        },
        controls: [
            'dim', 'pattern', 'direction', 'speed', 'evolution', 'persistence',
            'scan', 'colorMode', 'hue', 'sat', 'pan', 'tilt',
        ],
        programs: LASER_PATTERNS.map((p) => `${p.id + 1}. ${p.name}`),
        signature: 'Balayage vectoriel de texte, emojis et 91 dessins. La brume révèle le trajet du rayon.',
        limits: ['Simulation visuelle uniquement', '8 familles de dessins et un alphabet de contours'],
    },
];
const PROFILE_MAP = Object.fromEntries(PROFILES.map((p) => [p.id, p]));
const FAMILY_LABEL = {
    fixe: 'Éclairage fixe',
    motorise: 'Éclairage motorisé',
    effet: 'Effets de scène et de piste',
};

// ---------------------------------------------------------------------------
// src/lib/scenes (d'origine) — scènes de référence du banc comparatif
// ---------------------------------------------------------------------------
// Générateur pseudo-aléatoire déterministe (mulberry32) : même foule à chaque lancement.
function rng(seed) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
// Scène commune du catalogue (silhouette centrale + deux repères de distance)
const TEST_SCENE = {
    id: 'test', name: 'Fond commun', kind: 'test',
    spreadX: 520, spreadY: 260, floorY: 610, wallY: 470, trussY: 70, ceilingY: 0, bpm: 100,
    figures: [
        { kind: 'human', x: 800, y: 610, z: 0.48, s: 1.15, pose: 'mic', phase: 0 },
        { kind: 'human', x: 1180, y: 585, z: 0.34, s: 0.96, pose: 'normal', phase: 0.3 },
        { kind: 'human', x: 420, y: 585, z: 0.34, s: 0.96, pose: 'normal', phase: 0.6 },
    ],
};
// Banc de comparaison 3 projecteurs à cadrage constant (Beam serré | Wash large | Découpe à motif)
const COMPARE_SCENE = {
    id: 'compare', name: 'Comparaison 3 projecteurs', kind: 'compare',
    spreadX: 320, spreadY: 240, floorY: 630, wallY: 470, trussY: 72, ceilingY: 0, bpm: 96,
    figures: [
        { kind: 'human', x: 350, y: 630, z: 0.48, s: 1.05, pose: 'mic', phase: 0.1 },
        { kind: 'human', x: 800, y: 630, z: 0.48, s: 1.05, pose: 'guitar', phase: 0.4 },
        { kind: 'human', x: 1250, y: 630, z: 0.48, s: 1.05, pose: 'normal', phase: 0.7 },
    ],
};
function concertFigures() {
    const r = rng(42);
    const band = [
        { kind: 'human', x: 800, y: 585, z: 0.46, s: 1.16, pose: 'mic', phase: 0 },
        { kind: 'human', x: 560, y: 580, z: 0.42, s: 1.02, pose: 'guitar', phase: 0.2 },
        { kind: 'human', x: 1040, y: 582, z: 0.42, s: 1.02, pose: 'guitar', phase: 0.4 },
        { kind: 'human', x: 1220, y: 552, z: 0.30, s: 0.96, pose: 'kit', phase: 0.1 },
        { kind: 'human', x: 390, y: 568, z: 0.34, s: 0.98, pose: 'keys', phase: 0.7 },
        { kind: 'human', x: 680, y: 572, z: 0.36, s: 0.98, pose: 'guitar', phase: 0.9 },
    ];
    const crowd = [];
    for (let row = 0; row < 5; row++) {
        const y = 665 + row * 48;
        const z = 0.62 + row * 0.085;
        const s = 0.66 + row * 0.13;
        for (let x = 40 + r() * 35; x < 1560; x += 130 * s + r() * 35) {
            crowd.push({ kind: 'human', x, y: y + r() * 10, z, s: s * (0.9 + r() * 0.2), pose: r() < 0.36 ? 'up' : 'normal', phase: r() });
        }
    }
    return [...band, ...crowd];
}
function clubFigures() {
    const r = rng(7);
    const figs = [{ kind: 'human', x: 800, y: 422, z: 0.25, s: 0.96, pose: 'dj', phase: 0 }];
    for (let row = 0; row < 5; row++) {
        const y = 510 + row * 82;
        const z = 0.48 + row * 0.11;
        const s = 0.82 + row * 0.2;
        for (let x = 35 + r() * 45; x < 1565; x += 165 * s + r() * 55) {
            figs.push({ kind: 'human', x, y: y + r() * 14, z, s: s * (0.9 + r() * 0.2), pose: r() < 0.52 ? 'dance' : 'up', phase: r() });
        }
    }
    return figs;
}
const CONCERT_SCENE = {
    id: 'concert', name: 'Concert', kind: 'concert',
    spreadX: 700, spreadY: 300, floorY: 605, wallY: 470, trussY: 70, ceilingY: 0, bpm: 96,
    figures: concertFigures(),
};
const CLUB_SCENE = {
    id: 'club', name: 'Club', kind: 'club',
    spreadX: 620, spreadY: 230, floorY: 430, wallY: 315, trussY: 100, ceilingY: 76, bpm: 128,
    figures: clubFigures(),
};
function makeRig(id, profileId, x, y, aimX, aimY, tag, over = {}, z = 0.42, aimZ = 0.5) {
    const prof = PROFILE_MAP[profileId];
    const p = makeParams(prof);
    Object.assign(p, over);
    return { id, profileId, tag, x, y, z, aimX, aimY, aimZ, p };
}
// Plan complet de la salle Concert (partagé par les 3 tableaux de concert)
function concertPlan() {
    const rigs = [];
    const add = (...a) => rigs.push(makeRig(...a));
    add('f1', 'followspot', 320, 72, 800, 580, 'follow', { dim: 0 }, 0.72, 0.46);
    add('f2', 'followspot', 1280, 72, 800, 580, 'follow', { dim: 0 }, 0.72, 0.46);
    [180, 360, 540, 710, 890, 1060, 1240, 1420].forEach((x, i) => add(`par${i}`, 'par_led', x, 72, x, 640, 'par', { dim: 0 }, 0.42, 0.56));
    add('b1', 'par64', 240, 370, 800, 560, 'back', { dim: 0, temp: 0.08 }, 0.16, 0.46);
    add('b2', 'par64', 1360, 370, 800, 560, 'back', { dim: 0, temp: 0.08 }, 0.16, 0.46);
    [300, 620, 980, 1300].forEach((x, i) => add(`fr${i}`, 'fresnel', x, 86, x, 580, 'fres', { dim: 0 }, 0.54, 0.46));
    [440, 800, 1160].forEach((x, i) => add(`el${i}`, 'ellipsoidal', x, 74, x, 595, 'ellip', { dim: 0, gobo: 1 }, 0.52, 0.48));
    [240, 460, 680, 920, 1140, 1360].forEach((x, i) => add(`ly${i}`, 'lyre_7r', x, 64, 800, 550, 'lyre', { dim: 0 }, 0.34, 0.54));
    [400, 680, 920, 1200].forEach((x, i) => add(`wa${i}`, 'moving_wash', x, 78, x, 600, 'wash', { dim: 0 }, 0.46, 0.56));
    add('sc0', 'mirror_scanner', 510, 66, 800, 610, 'scan', { dim: 0 }, 0.38, 0.62);
    add('sc1', 'mirror_scanner', 1090, 66, 800, 610, 'scan', { dim: 0 }, 0.38, 0.62);
    add('ro0', 'roller_scanner', 800, 62, 800, 620, 'roll', { dim: 0 }, 0.36, 0.64);
    add('la0', 'laser_sim', 520, 68, 800, 310, 'laser', { dim: 0 }, 0.62, 0.06);
    add('la1', 'laser_sim', 1080, 68, 800, 310, 'laser', { dim: 0 }, 0.62, 0.06);
    add('ba0', 'mirror_ball', 800, 122, 800, 320, 'ball', { dim: 0 }, 0.45, 0.35);
    add('mu0', 'multibeam', 800, 150, 800, 340, 'multi', { dim: 0 }, 0.42, 0.5);
    add('cy0', 'cyc', 420, 92, 420, 370, 'cyc', { dim: 0 }, 0.14, 0.05);
    add('cy1', 'cyc', 1180, 92, 1180, 370, 'cyc', { dim: 0 }, 0.14, 0.05);
    add('bl0', 'blinder', 130, 68, 800, 620, 'blind', { dim: 0 }, 0.6, 0.72);
    add('bl1', 'blinder', 1470, 68, 800, 620, 'blind', { dim: 0 }, 0.6, 0.72);
    add('st0', 'strobe', 800, 72, 800, 520, 'strobe', { dim: 0 }, 0.55, 0.55);
    return rigs;
}
// Plan complet de la salle Club (plafond bas, faisceaux serrés sur la piste, 2 lasers, UV, matrice, boule)
function clubPlan() {
    const rigs = [];
    const add = (...a) => rigs.push(makeRig(...a));
    [200, 430, 660, 940, 1170, 1400].forEach((x, i) => add(`ly${i}`, 'lyre_7r', x, 102, 800, 660, 'lyre', { dim: 0, zoom: 0.4 }, 0.36, 0.68));
    [350, 800, 1250].forEach((x, i) => add(`wa${i}`, 'moving_wash', x, 106, x, 640, 'wash', { dim: 0 }, 0.44, 0.64));
    [180, 410, 640, 960, 1190, 1420].forEach((x, i) => add(`pa${i}`, 'par_led', x, 108, x, 590, 'par', { dim: 0 }, 0.32, 0.58));
    add('sc0', 'mirror_scanner', 520, 104, 800, 660, 'scan', { dim: 0 }, 0.40, 0.72);
    add('sc1', 'mirror_scanner', 1080, 104, 800, 660, 'scan', { dim: 0 }, 0.40, 0.72);
    add('ba0', 'mirror_ball', 800, 142, 800, 320, 'ball', { dim: 0 }, 0.48, 0.35);
    add('la0', 'laser_sim', 280, 110, 800, 265, 'laser', { dim: 0 }, 0.68, 0.06);
    add('la1', 'laser_sim', 1320, 110, 800, 265, 'laser', { dim: 0 }, 0.68, 0.06);
    add('mu0', 'multibeam', 800, 195, 800, 420, 'multi', { dim: 0 }, 0.38, 0.55);
    add('mx0', 'pixel_matrix', 800, 145, 800, 340, 'matrix', { dim: 0 }, 0.16, 0.48);
    add('br0', 'bar_led', 430, 108, 430, 640, 'bar', { dim: 0 }, 0.34, 0.62);
    add('br1', 'bar_led', 1170, 108, 1170, 640, 'bar', { dim: 0 }, 0.34, 0.62);
    add('uv0', 'blacklight', 800, 98, 800, 600, 'uv', { dim: 0 }, 0.5, 0.6);
    add('bl0', 'blinder', 150, 106, 800, 640, 'blind', { dim: 0 }, 0.6, 0.72);
    add('bl1', 'blinder', 1450, 106, 800, 640, 'blind', { dim: 0 }, 0.6, 0.72);
    add('st0', 'strobe', 800, 104, 800, 560, 'strobe', { dim: 0 }, 0.52, 0.65);
    return rigs;
}
// Banc d'essai commun du catalogue : 1 ou 2 appareils côte à côte
function testRigs(primary, compare) {
    const isLaser = (id) => PROFILE_MAP[id]?.kind === 'laser';
    if (!compare) {
        const aimY = isLaser(primary) ? 310 : 595;
        const z = isLaser(primary) ? 0.68 : 0.46;
        const aimZ = isLaser(primary) ? 0.06 : 0.48;
        return [makeRig('t1', primary, 800, 74, 800, aimY, 'test', {}, z, aimZ)];
    }
    return [
        makeRig('t1', primary, 520, 74, 520, isLaser(primary) ? 310 : 595, 'test', {}, isLaser(primary) ? 0.68 : 0.46, isLaser(primary) ? 0.06 : 0.48),
        makeRig('t2', compare, 1080, 74, 1080, isLaser(compare) ? 310 : 595, 'test', {}, isLaser(compare) ? 0.68 : 0.46, isLaser(compare) ? 0.06 : 0.48),
    ];
}
// Banc de comparaison des 3 projecteurs de référence (Beam serré + Wash large + Découpe à motif)
function referenceCompareRigs() {
    return [
        makeRig('ref_beam', 'lyre_7r', 350, 74, 350, 625, 'beam', {
            dim: 1, sat: 0, hue: 195, zoom: 0.25, iris: 0.85, pan: 0, tilt: 0, gobo: 0, prism: 0,
        }, 0.46, 0.48),
        makeRig('ref_wash', 'moving_wash', 800, 74, 800, 625, 'wash', {
            dim: 0.95, sat: 0.85, hue: 265, zoom: 0.72, frost: 0.25, pan: 0, tilt: 0,
        }, 0.46, 0.48),
        makeRig('ref_ellip', 'ellipsoidal', 1250, 74, 1250, 625, 'ellip', {
            dim: 1, temp: 0.45, zoom: 0.5, iris: 1, gobo: 1, goboRot: 0.2, frost: 0,
        }, 0.46, 0.48),
    ];
}
// Scène dédiée Atelier Laser (laser monté en hauteur vers le fond + silhouettes intermédiaires dans la brume)
function laserStudioRigs(patternId = 12) {
    return [
        makeRig('ls1', 'laser_sim', 800, 78, 800, 290, 'laser', {
            dim: 1, pattern: patternId, hue: 130, sat: 1, speed: 0.45, scan: 0.78,
            direction: 1, evolution: 0.75, persistence: 1, colorMode: 0,
        }, 0.78, 0.06),
    ];
}

// ---------------------------------------------------------------------------
// src/lib/model (d'origine) — modèle de données : appareils, groupes, scènes, conduites, projet, lecture et écriture JSON
// ---------------------------------------------------------------------------
const defaults = {
    cameraAngle: 'face',
    turbulence: 0.8,
    plumePulse: 0.48,
    gapMode: 0,
    flashLimit: 0.65,
    strobeOn: false,
    quality: 'auto',
};
const id = () => Math.random().toString(36).slice(2, 11);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const pad = (i) => String(i).padStart(2, '0');
// Les lieux : chacun a une salle de base (géométrie logique : plafond et sol, concert ou club) et une photo par orientation.
// Cadrage (voir lumiere-rendu.js, cadrer) : u0 axe de la scène, uw largeur des 1600 unités, vc ligne des accroches,
// vf ligne du sol, en fractions de la photo ; fu, fv : centre du recadrage. amb : ambiance de la photo ; eclaire : force
// du ré-éclairage ; ciel : ciel réel dans la couche « ciel » du masque ; eau : y logique de la ligne d'eau (reflets) ;
// ecran : rectangle logique [x0, y0, x1, y1] de l'écran LED du fond de scène (la vision de Sillage y passe, frame.ecran) ;
// foule : hauteur du calque de foule de premier plan (fraction de l'écran), assise (seules les têtes dépassent), saut, bras.
const LIEUX = {
    concert: { nom: 'Concert', ecran: [540, 255, 1060, 470], base: 'concert', amb: 0.4, eclaire: 2.2,
        paysage: { u0: 0.5, uw: 1, vc: 171 / 900, vf: 671 / 900 },
        portrait: { u0: 0.47, uw: 1.55, vc: 0.2, vf: 0.8 },
        foule: { paysage: { h: 0.2, bas: 0.03 }, portrait: { h: 0.15, bas: 0.02 } } },
    club: { nom: 'Club', ecran: [600, 300, 1000, 455], base: 'club', amb: 0.45, eclaire: 2.2,
        paysage: { u0: 0.5, uw: 1, vc: 264 / 900, vf: 780 / 900 },
        portrait: { u0: 0.525, uw: 1.64, vc: 0.28, vf: 0.86 },
        foule: { paysage: { h: 0.2, bas: 0.05 }, portrait: { h: 0.12, bas: 0.03 } } },
    theatre: { nom: 'Théâtre', ecran: [470, 215, 1130, 500], base: 'concert', amb: 0.16, eclaire: 1.5,
        paysage: { u0: 0.505, uw: 0.54, vc: 0.35, vf: 0.71 },
        portrait: { u0: 0.485, uw: 0.97, vc: 0.43, vf: 0.82 },
        foule: { paysage: { h: 0.17, bas: 0.06, assise: 0.38, saut: 0.25, bras: 0.4 }, portrait: { h: 0.12, bas: 0.05, assise: 0.38, saut: 0.25, bras: 0.4 } } },
    pleinair: { nom: 'Plein air', ecran: [470, 230, 1130, 505], base: 'concert', amb: 0.4, eclaire: 2.4, ciel: true,
        paysage: { u0: 0.37, uw: 0.73, vc: 0.27, vf: 0.61, horizon: 0.47, eau: 597 },
        portrait: { u0: 0.35, uw: 0.96, vc: 0.43, vf: 0.645, horizon: 0.52, eau: 450, fu: 0.42 },
        foule: { paysage: { h: 0.15, bas: 0.03 }, portrait: { h: 0.12, bas: 0.02 } } },
    cathedrale: { nom: 'Cathédrale', ecran: [580, 210, 1020, 470], base: 'concert', amb: 0.13, eclaire: 1.5,
        paysage: { u0: 0.5, uw: 0.58, vc: 0.3, vf: 0.78 },
        portrait: { u0: 0.5, uw: 0.65, vc: 0.32, vf: 0.7 },
        foule: { paysage: { h: 0.15, bas: 0.05, assise: 0.4, saut: 0.15, bras: 0.5 }, portrait: { h: 0.11, bas: 0.04, assise: 0.4, saut: 0.15, bras: 0.5 } } },
    etang: { nom: 'Étang', ecran: [580, 300, 1020, 560], base: 'concert', amb: 0.4, eclaire: 2.2, ciel: true,
        paysage: { u0: 0.63, uw: 0.68, vc: 0.31, vf: 0.57, horizon: 0.24, eau: 730, fu: 0.6 },
        portrait: { u0: 0.5, uw: 1, vc: 0.51, vf: 0.665, horizon: 0.42, eau: 784 } },
    dome: { nom: 'Dôme', ecran: [250, -420, 1350, 120], base: 'concert', amb: 0.24, eclaire: 2, ciel: 'coupole',
        paysage: { u0: 0.5, uw: 0.6, vc: 0.5, vf: 0.72, horizon: 0.53 },
        portrait: { u0: 0.5, uw: 1.3, vc: 0.63, vf: 0.87, horizon: 0.66 },
        foule: { paysage: { h: 0.13, bas: 0.06, assise: 0.4, saut: 0.3, bras: 0.6 }, portrait: { h: 0.1, bas: 0.05, assise: 0.4, saut: 0.3, bras: 0.6 } } },
};
// Mouvements d'un appareil (rig.motion), avec leur nom affiché
const MOUVEMENTS = { still: 'Immobile', wave: 'Vague', circle: 'Cercle', breathe: 'Respiration', cross: 'Croisement', sweep: 'Synchrone', temps: 'Au tempo' };
const baseOf = (room) => (LIEUX[room] ? LIEUX[room].base : room === 'club' ? 'club' : 'concert');
const roomName = (room) => (LIEUX[room] ? LIEUX[room].nom : 'Concert');
const ceiling = (room) => (baseOf(room) === 'concert' ? 171 : 264);
const floor = (room) => (baseOf(room) === 'concert' ? 671 : 780);
const short = {
    par_led: 'PAR LED',
    par64: 'PAR 64',
    pc1k: 'PC',
    fresnel: 'Fresnel',
    ellipsoidal: 'Découpe',
    followspot: 'Poursuite',
    flood: 'Diffus',
    cyc: 'Cyclo',
    strip: 'Rampe',
    lyre_7r: 'Beam',
    lyre_compact: 'Mini spot',
    moving_spot: 'Spot',
    moving_wash: 'Wash',
    moving_profile: 'Profile',
    hybrid: 'Hybride',
    mirror_scanner: 'Scanner',
    roller_scanner: 'Rouleau',
    strobe: 'Strobe',
    blinder: 'Blinder',
    bar_led: 'Barre LED',
    tube_led: 'Tube LED',
    pixel_matrix: 'Matrice',
    mirror_ball: 'Boule',
    multibeam: 'Faisceaux',
    blacklight: 'UV',
    laser_sim: 'Laser',
};
const shortName = (pr) => short[pr] || PROFILE_MAP[pr].name;
function nextLabel(pr, rigs) {
    const base = shortName(pr);
    let num = 1;
    while (rigs.some((r) => r.label === `${base} ${pad(num)}`))
        num++;
    return `${base} ${pad(num)}`;
}
function blank(room, name) {
    return { id: id(), room, name, rigs: [], groups: [], haze: 0.57 };
}
const group = (name) => ({ id: id(), name, level: 1, enabled: true });
const cue = (look, hold = 6, fade = 1.5) => ({ id: id(), name: look.name, look, hold, fade });
const createSequence = (name, cues = []) => ({
    id: id(),
    name,
    cues,
    repeat: true,
});
function fixture(look, pr, mount = 'hang', atX, atY) {
    const laser = pr === 'laser_sim', kind = PROFILE_MAP[pr].kind;
    const y = atY ?? (mount === 'hang' ? ceiling(look.room) : floor(look.room));
    const slots = [800, 550, 1050, 315, 1285, 665, 935, 430, 1170, 180, 1420];
    const x = atX ??
        slots.find((v) => !look.rigs.some((r) => Math.abs(v - r.x) < 70 && Math.abs(y - r.y) < 55)) ??
        140 + ((look.rigs.length * 172) % 1300);
    const targetX = laser || kind === 'cyc' ? 800 : clamp(800 + (x - 800) * 0.56, 130, 1470);
    const targetY = laser
        ? look.room === 'club'
            ? 366
            : 382
        : y > 450
            ? 184
            : kind === 'cyc'
                ? 447
                : PROFILE_MAP[pr].gobos > 0 && kind !== 'beam'
                    ? 380
                    : floor(look.room);
    const p = laser ? { hue: 324, sat: 1, speed: 0.42, scan: 0.64, pattern: motif(12) } : {};
    const r = makeRig(id(), pr, x, y, targetX, targetY, 'custom', p, mount === 'ground' ? 0.6 : 0.42, laser ? 0.04 : 0.48);
    return {
        ...r,
        label: nextLabel(pr, look.rigs),
        enabled: true,
        mount,
        rate: 0.35,
        motion: 'still',
        ...(laser ? { message: 'NOVA', laserMode: 'text', font: 0 } : {}),
    };
}
function hsv(h, s) {
    const channel = (n) => {
        const k = (n + h / 60) % 6;
        return Math.round(255 * (1 - s * clamp(Math.min(k, 4 - k))))
            .toString(16)
            .padStart(2, '0');
    };
    return '#' + channel(5) + channel(3) + channel(1);
}
function parseColor(hex) {
    const value = parseInt(hex.slice(1), 16);
    const r = (value >> 16) / 255, g = ((value >> 8) & 255) / 255, b = (value & 255) / 255;
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    return {
        hue: d
            ? Math.round(((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360)
            : 0,
        sat: max ? d / max : 0,
    };
}
function supportsColor(p) {
    return p.controls.includes('hue');
}
function colorOf(r, white = false) {
    if (white || (r.profileId === 'laser_sim' && r.p.colorMode === 3))
        return '#ffffff';
    const prof = PROFILE_MAP[r.profileId];
    if (prof.color === 'uv')
        return '#7024ff';
    if (supportsColor(prof))
        return hsv(r.p.hue, r.p.sat);
    const k = prof.color === 'warm' ? r.p.temp * 0.28 : r.p.temp;
    return k < 0.6 ? hsv(31 + k * 6, 0.73 - 1.2 * k) : hsv(216, (k - 0.6) * 0.76);
}
function target(r, spreadX = 640, spreadY = 320) {
    return { x: clamp(r.aimX + r.p.pan * spreadX, 25, 1575), y: clamp(r.aimY + r.p.tilt * spreadY, 40, 867) };
}
function effective(look) {
    const groups = new Map(look.groups.map((g) => [g.id, g]));
    return look.rigs.map((r) => {
        const g = groups.get(r.groupId || '');
        const f = r.enabled === false || g?.enabled === false ? 0 : (g?.level ?? 1);
        return f === 1 ? r : { ...r, p: { ...r.p, dim: r.p.dim * f } };
    });
}
function design(room, name, word, primary, secondary, accent) {
    const look = blank(room, name);
    const club = room === 'club', base = ceiling(room), foot = floor(room);
    look.groups = ['Laser', 'Lyres', 'Contre-jours', 'Ambiance'].map(group);
    function add(pr, g, x, y, tx, ty, hue, opts, extra = {}) {
        const r = fixture(look, pr, y > 475 ? 'ground' : 'hang', x, y);
        look.rigs.push({
            ...r,
            aimX: tx,
            aimY: ty,
            groupId: look.groups[g].id,
            p: { ...r.p, hue, sat: 1, ...opts },
            ...extra,
        });
    }
    add('laser_sim', 0, 800, club ? 224 : 205, 800, club ? 366 : 382, accent, { speed: 0.38, scan: 0.67, dim: 0.95 }, { message: word });
    for (const flip of [false, true]) {
        const a = (x) => (flip ? 1600 - x : x);
        const hue = flip ? secondary : primary;
        add('lyre_7r', 1, a(344), base, a(696), foot, hue, { dim: 0.95, zoom: 0.83, prism: 1 }, { motion: 'wave', rate: 0.13 });
    }
    for (const flip of [false, true]) {
        const a = (x) => (flip ? 1600 - x : x);
        const hue = flip ? secondary : primary;
        add('moving_wash', 3, a(431), base - 15, a(266), foot, hue, { dim: 0.88, zoom: 0.6 });
        add('lyre_compact', 1, a(531), base, a(220), foot, flip ? accent : 195, { sat: 0.87, dim: 0.97, zoom: 0.28 }, { motion: 'wave', rate: 0.12 });
        add('bar_led', 2, a(554), club ? 608 : 631, a(553), 481, hue, { pattern: 1, speed: 0.13, dim: 0.77 });
        add('lyre_7r', 2, a(257), club ? foot - 42 : 619, a(536), 80, hue, { dim: 1, zoom: 0.49, prism: 2 }, { motion: 'wave', rate: 0.13 });
        add('moving_wash', 3, a(637), base - 18, a(698), foot, flip ? primary : secondary, { dim: 0.72, zoom: 0.38 });
        add('par_led', 2, a(737), club ? 590 : 631, a(765), 546, hue, { dim: 1, zoom: 0.55 });
        add('lyre_7r', 1, a(724), base, a(491), foot, flip ? secondary : primary, { zoom: 1, sat: 0.76, dim: 0.88 }, { motion: 'wave', rate: 0.21 });
    }
    const arrangement = [0, 1, 3, 4, 8, 5, 2, 10, 15, 11, 12, 6, 13, 7, 14, 9, 16];
    look.rigs = arrangement.map((i) => look.rigs[i]);
    return look;
}
function exampleProject() {
    const a = design('concert', 'Nuit électrique', 'NOVA', 225, 283, 324);
    const b = design('club', 'Club azur', 'AZUR', 181, 217, 164);
    const c = design('concert', 'Aurore', 'AURORE', 348, 27, 41);
    b.rigs[0].laserMode = 'pattern';
    b.rigs[0].p.pattern = motif(35);
    b.rigs.push(fixture(b, 'mirror_ball', 'hang', 790, 196));
    b.rigs.at(-1).groupId = b.groups[3].id;
    const intro = { ...a, groups: a.groups.map((g, i) => ({ ...g, level: [1, 0.18, 0.48, 0.35][i] })) };
    const finale = { ...c, rigs: c.rigs.map((r, i) => (i ? r : { ...r, message: 'Merci !', font: 1 })) };
    const show = createSequence('Ondes nocturnes', [
        { ...cue(intro, 4, 1), name: 'Première lueur' },
        cue(a, 7, 2),
        cue(b, 7, 1.5),
        cue(c, 6, 2),
        { ...cue(finale, 5, 1.2), name: 'Rappel' },
    ]);
    const d = design('club', 'Jardin de verre', 'ÉCLOSION', 164, 206, 310);
    const e = design('concert', 'Éclipse', 'ÉCLIPSE', 260, 320, 26);
    d.rigs[0].laserMode = 'pattern';
    d.rigs[0].p.pattern = motif(68);
    e.rigs[0].laserMode = 'pattern';
    e.rigs[0].p.pattern = motif(46);
    const scenes = [a, b, c, d, e, ...ex.scenes];
    const voyage = createSequence('Les marées de lumière', [a, e, d, b, d, c, a, e, b, c, d, e, c, a, d, b, c, e].map((l, i) => ({
        ...cue(l, [6, 9, 12, 8][i % 4], [3, 2, 4][i % 3]), name: ['Veille', 'Umbra', 'Éclosion', 'Reflets', 'Écume', 'Aube', 'Dérive', 'Pénombre', 'Azur', 'Rivage', 'Jade', 'Totalité', 'Feu', 'Sillage', 'Corail', 'Ressac', 'Retour', 'Dernier rayon'][i],
        style: ['smooth', 'night', 'rise', 'land', 'linear'][i % 5], fx: ['tide', 'orbit', 'fan', 'cross', 'pulse', 'rainbow', 'chase'][i % 7], speed: .48 + (i % 6) * .17, gain: .74 + (i % 3) * .12
    })));
    voyage.music = 'club_nebuleuse';
    voyage.cues.forEach((v, i) => { v.fall = ['flies', 'none', 'snow', 'none', 'paper', 'gold'][i % 6]; });
    return { version: 4, scenes, draft: a, shows: [show, voyage, ex.show], showId: show.id };
}
// v4 : motifs laser sans doublons (lot 7) ; l'ancienne clé est relue une fois et convertie
const storeKey = 'lumiere-studio-v4', ancienneCle = 'lumiere-studio-v3';
function readProject(json) {
    if (json.length > 9000000)
        throw Error('Fichier trop volumineux');
    const p = JSON.parse(json);
    const valid = (text) => typeof text === 'string' && text.length <= 200;
    const named = (x) => x && valid(x.id) && valid(x.name);
    const unit = (v) => Number.isFinite(v) && v >= 0 && v <= 1;
    if (p.version === 3) {
        const conv = (look) => { if (look && Array.isArray(look.rigs)) for (const r of look.rigs) if (r && r.profileId === 'laser_sim' && r.p && Number.isInteger(r.p.pattern)) r.p.pattern = MOTIF_ANCIEN[r.p.pattern] ?? 0; };
        conv(p.draft);
        (p.scenes || []).forEach(conv);
        for (const show of p.shows || []) for (const step of show.cues || []) conv(step.look);
        p.version = 4;
    }
    if (p.version !== 4 ||
        !Array.isArray(p.shows) ||
        !p.shows.length ||
        !Array.isArray(p.scenes) ||
        !valid(p.showId))
        throw Error('Format inconnu');
    function check(look) {
        if (!named(look) ||
            !LIEUX[look.room] ||
            !Array.isArray(look.groups) ||
            !Array.isArray(look.rigs) ||
            !unit(look.haze))
            throw Error('Décor inconnu');
        if (new Set(look.rigs.map((r) => r.id)).size !== look.rigs.length ||
            new Set(look.groups.map((g) => g.id)).size !== look.groups.length)
            throw Error('Identifiants en double');
        for (const g of look.groups)
            if (!named(g) || !unit(g.level) || typeof g.enabled !== 'boolean')
                throw Error('Groupe inconnu');
        for (const r of look.rigs) {
            const prof = PROFILE_MAP[r.profileId];
            if (!prof?.controls ||
                !valid(r.label) ||
                !valid(r.id) ||
                ![r.x, r.y, r.aimX, r.aimY].every((v) => Number.isFinite(v) && Math.abs(v) < 3000))
                throw Error('Appareil inconnu');
            if ((r.message !== undefined && typeof r.message !== 'string') ||
                (r.pixels !== undefined && !Array.isArray(r.pixels)) ||
                (r.rate !== undefined && !unit(r.rate)) ||
                (r.font !== undefined && ![0, 1].includes(r.font)))
                throw Error('Données incorrectes');
            for (const key of Object.keys(CT)) {
                const value = r.p[key], { min, max, step } = CT[key];
                const limit = key === 'pattern' && prof.kind === 'laser' ? LASER_PATTERNS.length - 1 : max;
                if (!Number.isFinite(value) || value < min || value > limit || (step === 1 && !Number.isInteger(value)))
                    throw Error('Paramètre invalide');
            }
        }
    }
    check(p.draft);
    p.scenes.forEach(check);
    for (const show of p.shows) {
        if (!named(show) || !Array.isArray(show.cues) || typeof show.repeat !== 'boolean')
            throw Error('Conduite invalide');
        if (show.music != null && typeof show.music !== 'string')
            throw Error('Musique invalide');
        for (const step of show.cues) {
            if (!named(step) ||
                !Number.isFinite(step.hold) ||
                !Number.isFinite(step.fade) ||
                step.hold < 0 || step.hold > 3600 || step.fade > 180 ||
                (step.speed != null && (!Number.isFinite(step.speed) || step.speed < 0 || step.speed > 4)) ||
                (step.fall != null && !EFFETS_PLATEAU[step.fall]) ||
                (step.density != null && !unit(step.density)) ||
                (step.gain != null && !unit(step.gain)) ||
                (step.style != null && !['smooth', 'rise', 'land', 'linear', 'cut', 'night'].includes(step.style)) ||
                (step.fx != null && !fx[step.fx]) ||
                step.fade < 0)
                throw Error('Durée invalide');
            check(step.look);
        }
    }
    return p;
}
function loadProject() {
    try {
        const content = localStorage.getItem(storeKey) || localStorage.getItem(ancienneCle);
        if (content)
            return readProject(content);
    }
    catch {
        /* Saving JSON remains possible for opaque file origins. */
    }
    return exampleProject();
}

// ---------------------------------------------------------------------------
// src/lib/transitions (d'origine) — mélange de deux scènes pendant un fondu
// ---------------------------------------------------------------------------
const lerp = (a, b, t) => a + (b - a) * t;
function opacity(r, gain) {
    return { ...r, p: { ...r.p, dim: r.p.dim * gain } };
}
// Unchanged fixtures interpolate continuously. Changed discrete optics fade through each other.
function mix(from, to, ratio) {
    if (ratio >= 1)
        return to;
    const t = clamp(ratio);
    const outgoing = new Map(from.rigs.map((r) => [r.id, r]));
    const rigs = [];
    for (const b of to.rigs) {
        const a = outgoing.get(b.id);
        if (!a ||
            a.profileId !== b.profileId ||
            a.p.gobo !== b.p.gobo ||
            a.laserMode !== b.laserMode ||
            a.message !== b.message ||
            a.p.pattern !== b.p.pattern) {
            if (t > 0.001)
                rigs.push(opacity(b, t));
            continue;
        }
        outgoing.delete(b.id);
        const p = { ...(t < 0.5 ? a.p : b.p) };
        for (const k of [
            'pan',
            'tilt',
            'zoom',
            'dim',
            'iris',
            'sat',
            'temp',
            'frost',
            'scan',
            'speed',
            'amount',
            'persistence',
            'evolution',
            'goboRot',
        ])
            p[k] = lerp(a.p[k], b.p[k], t);
        const travel = ((b.p.hue - a.p.hue + 540) % 360) - 180;
        p.hue = (a.p.hue + travel * t + 360) % 360;
        rigs.push({
            ...b,
            x: lerp(a.x, b.x, t),
            y: lerp(a.y, b.y, t),
            aimX: lerp(a.aimX, b.aimX, t),
            aimY: lerp(a.aimY, b.aimY, t),
            p,
        });
    }
    if (t < 0.999)
        for (const a of outgoing.values())
            rigs.push(opacity(a, 1 - t));
    return {
        ...to,
        room: t < 0.5 ? from.room : to.room,
        env: { ...to.env, haze: lerp(from.env.haze, to.env.haze, t) },
        rigs,
    };
}

// ---------------------------------------------------------------------------
// src/lib/score (d'origine) — conduite : transitions, chorégraphies, effets de plateau
// ---------------------------------------------------------------------------
const styles = { smooth: 'Velours', linear: 'Linéaire', rise: 'Accéléré', land: 'Décéléré', night: 'Passage au noir', cut: 'Coupe franche' };
const fx = { none: 'Original', pulse: 'Respiration', chase: 'Chenillard', rainbow: 'Prisme', fan: 'Éventail', orbit: 'Orbites', cross: 'Croisement', tide: 'Marée', temps: 'Au tempo' };
// Effets de plateau : la pyrotechnie de scène (d'après les feux d'artifice) et deux effets non pyrotechniques.
// Les clés d'origine sont gardées (flies, gold, snow, paper) pour relire les projets déjà enregistrés.
const EFFETS_PLATEAU = {
    none: 'Aucun',
    gold: 'Gerbes d’or',
    rideau: 'Rideau de fontaines',
    cascade: 'Cascade d’étincelles',
    flies: 'Étincelles en suspension',
    bengales: 'Bengales dans la foule',
    flammes: 'Jets de flammes',
    snow: 'Neige',
    paper: 'Confettis',
};
function span(q) { return (q.style === 'cut' ? 0 : q.fade) + q.hold; }
function transform(frame, q, t) {
    if (!q)
        return frame;
    const phase = t * (q.speed ?? 1) * 1.32;
    return { ...frame, fall: q.fall, density: q.density, rigs: frame.rigs.map((r, i) => {
            let p = { ...r.p }, x = (r.x - 800) / 800, a = phase - x * 3;
            p.dim *= q.gain ?? 1;
            if (q.fx === 'temps')
                p.dim *= .2 + .8 * Math.exp(-((t * (q.bpm || 120) / 60) % 1) * 4.5);
            if (q.fx === 'pulse')
                p.dim *= .55 + .45 * Math.sin(phase * 1.6);
            if (q.fx === 'chase')
                p.dim *= .09 + .91 * Math.pow(.5 + .5 * Math.cos(a * 1.7), 3);
            if (q.fx === 'rainbow')
                p.hue = (p.hue + t * (q.speed ?? 1) * 32 + i * 18) % 360;
            if (q.fx === 'tide') {
                p.hue = (p.hue + 40 * Math.sin(a) + 360) % 360;
                p.dim *= .65 + .35 * Math.cos(a);
            }
            if (r.profileId !== 'laser_sim') {
                if (q.fx === 'fan')
                    p.pan += x * .77 * Math.sin(phase);
                if (q.fx === 'orbit') {
                    p.pan += .49 * Math.sin(a);
                    p.tilt += .32 * Math.cos(a);
                }
                if (q.fx === 'cross')
                    p.pan += .7 * Math.sin(phase) * (i % 2 ? 1 : -1);
            }
            return { ...r, p };
        }) };
}
function blend(a, b, t, style) {
    const k = clamp(t);
    if (style === 'cut' || k >= 1)
        return b;
    if (style === 'night') {
        let source = k < .5 ? a : b;
        return { ...source, shade: Math.abs(1 - 2 * k), rigs: source.rigs.map(r => ({ ...r, p: { ...r.p, dim: r.p.dim * Math.abs(1 - 2 * k) } })) };
    }
    const fn = { smooth: easeSinInOut, linear: easeLinear, rise: easeCubicIn, land: easeCubicOut }[style] || easeSinInOut;
    const f = fn(k), image = mix(a, b, f);
    if (a.fall !== b.fall) {
        image.fall = f < .5 ? a.fall : b.fall;
        image.density = (f < .5 ? a.density ?? .85 : b.density ?? .85) * Math.abs(1 - f * 2);
    }
    return image;
}
function sequenceFrame(show, s, at, opt) {
    let time = at, i = 0;
    while (i < show.cues.length - 1 && time >= span(show.cues[i]))
        time -= span(show.cues[i++]);
    const q = show.cues[i];
    function build(l) { return { room: l.room, rigs: effective(l), quality: opt.quality, env: { ...opt, haze: l.haze } }; }
    if (!q)
        return build(s);
    let b = transform(build(q.look), q, time), a = show.cues[i - 1];
    if (q.fade > time && q.style !== 'cut') {
        let prev = a ? transform(build(a.look), a, span(a) + time) : { ...b, rigs: [] };
        b = blend(prev, b, time / q.fade, q.style);
        if (!a)
            b.shade = time / q.fade;
    }
    return { ...b, clock: at };
}

return {
  LIEUX,
  MOUVEMENTS,
  baseOf,
  EFFETS_PLATEAU,
  clamp,
  hsv,
  colorOf,
  floor,
  target,
  PROFILE_MAP,
  CONCERT_SCENE,
  CLUB_SCENE,
  concertPlan,
  clubPlan,
  makeParams,
  blank,
  defaults,
  effective,
  fixture,
  group,
  id,
  loadProject,
  nextLabel,
  storeKey,
  parseColor,
  CT,
  GOBO_NAMES,
  LASER_COLOR_MODES,
  LASER_DIRECTIONS,
  pad,
  shortName,
  supportsColor,
  ceiling,
  roomName,
  readProject,
  PROFILES,
  sequenceFrame,
  styles,
  fx,
  span,
  createSequence,
  cue,
  exampleProject,
  blend,
  transform,
  COMPARE_SCENE,
  referenceCompareRigs,
};
});

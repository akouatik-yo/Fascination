/* Lumière — Programmes, deuxième collection (1/3) : appareils et scènes des deux salles.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('programmesBase', function (interne) {
// ---------------------------------------------------------------------------
// src/second/profiles (d'origine) — profils d'appareils de la deuxième collection
// ---------------------------------------------------------------------------
// Profils réutilisables d'appareils : commandes, limites et signature visuelle.
// Ce sont des profils génériques construits à partir de paramètres typiques de chaque catégorie
// (pas de copie de fichiers Open Fixture Library dans cette version).
const CT = {
    dim: { key: 'dim', label: 'Intensité', min: 0, max: 1, step: 0.01 },
    hue: { key: 'hue', label: 'Teinte (°)', min: 0, max: 360, step: 1 },
    sat: { key: 'sat', label: 'Saturation (0 = blanc)', min: 0, max: 1, step: 0.01 },
    temp: { key: 'temp', label: 'Température (chaud → froid)', min: 0, max: 1, step: 0.01 },
    pan: { key: 'pan', label: 'Pan (orientation horizontale)', min: -1, max: 1, step: 0.01 },
    tilt: { key: 'tilt', label: 'Tilt (orientation verticale)', min: -1, max: 1, step: 0.01 },
    zoom: { key: 'zoom', label: 'Zoom (serré → large)', min: 0, max: 1, step: 0.01 },
    iris: { key: 'iris', label: 'Iris (ouverture)', min: 0, max: 1, step: 0.01 },
    frost: { key: 'frost', label: 'Frost (diffusion)', min: 0, max: 1, step: 0.01 },
    gobo: { key: 'gobo', label: 'Gobo / motif (0 = aucun)', min: 0, max: 6, step: 1 },
    goboRot: { key: 'goboRot', label: 'Rotation du gobo', min: 0, max: 1, step: 0.01 },
    prism: { key: 'prism', label: 'Prisme (on / off)', min: 0, max: 1, step: 1 },
    strobe: { key: 'strobe', label: 'Stroboscope (commande dédiée)', min: 0, max: 1, step: 0.01 },
    speed: { key: 'speed', label: 'Vitesse', min: 0, max: 1, step: 0.01 },
    scan: { key: 'scan', label: 'Amplitude de balayage', min: 0, max: 1, step: 0.01 },
    pattern: { key: 'pattern', label: 'Programme', min: 0, max: 3, step: 1 },
    roll: { key: 'roll', label: 'Nombre de faisceaux (rouleau)', min: 0, max: 1, step: 0.01 },
    amount: { key: 'amount', label: 'Pixels allumés', min: 0, max: 1, step: 0.01 },
    laser: { key: 'laser', label: 'Dessin laser', min: 0, max: 49, step: 1 },
    dir: { key: 'dir', label: 'Sens du balayage', min: 0, max: 1, step: 1 },
};
const GOBO_NAMES = ['Aucun', 'Étoile', 'Barres', 'Anneaux', 'Feuilles', 'Points', 'Zigzag'];
const BASE_PARAMS = {
    dim: 1, hue: 0, sat: 1, temp: 0.5,
    pan: 0, tilt: 0, zoom: 0.5, iris: 1, frost: 0,
    gobo: 0, goboRot: 0, prism: 0, strobe: 0,
    speed: 0.5, scan: 0.6, pattern: 0, roll: 0.5, amount: 1,
    laser: 0, dir: 0,
};
function makeParams(p) {
    return { ...BASE_PARAMS, ...p.defaults };
}
const PIXEL_PROGRAMS = ['Statique', 'Poursuite', 'Arc-en-ciel', 'Scintillement'];
const PROFILES = [
    // ───── Éclairage fixe ─────
    {
        id: 'par_led', name: 'PAR LED RGB 18×10 W', family: 'fixe', kind: 'par', color: 'rgb',
        narrow: 25, wide: 50, soft: 0.7, lumen: 0.5, gobos: 0, prism: false, strobe: false,
        defaults: { zoom: 0.5 }, controls: ['dim', 'hue', 'sat'],
        signature: 'Halo doux et saturé ; les couleurs se mélangent dans les bords.',
        limits: ['Angle fixe (pas de pan/tilt)', 'Pas de motif ni de zoom motorisé'],
    },
    {
        id: 'par64', name: 'PAR 64 halogène', family: 'fixe', kind: 'par', color: 'warm',
        narrow: 22, wide: 40, soft: 0.85, lumen: 0.45, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.05, zoom: 0.5 }, controls: ['dim', 'temp'],
        signature: 'Lumière chaude, large, très douce : la lumière du théâtre classique.',
        limits: ['Couleur fixe chaude uniquement', 'Pas de zoom ni de motif'],
    },
    {
        id: 'pc1k', name: 'PC 1 kW (lentille)', family: 'fixe', kind: 'pc', color: 'white',
        narrow: 28, wide: 60, soft: 0.5, lumen: 0.8, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.3, zoom: 0.4 }, controls: ['dim', 'temp', 'zoom'],
        signature: 'Faisceau à bord mi-net, zoom pour resserrer le cercle.',
        limits: ['Angle fixe après réglage', 'Pas de couleur'],
    },
    {
        id: 'fresnel', name: 'Fresnel 1 kW', family: 'fixe', kind: 'fresnel', color: 'white',
        narrow: 25, wide: 55, soft: 1, lumen: 0.7, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.25, zoom: 0.5 }, controls: ['dim', 'temp', 'zoom'],
        signature: 'Grand halo très doux qui éclaire largement, bord quasi invisible.',
        limits: ['Pas de couleur', 'Pas de motif'],
    },
    {
        id: 'ellipsoidal', name: 'Découpe ellipsoïdale 750 W', family: 'fixe', kind: 'ellipsoidal', color: 'white',
        narrow: 18, wide: 36, soft: 0.08, lumen: 0.85, gobos: 6, prism: false, strobe: false,
        defaults: { temp: 0.3, zoom: 0.5, gobo: 1 }, controls: ['dim', 'temp', 'zoom', 'iris', 'gobo', 'goboRot', 'frost'],
        signature: 'Contour net qui dessine une forme ; le gobo se projette sur le sol.',
        limits: ['Pas de pan/tilt', 'Un seul gobo à la fois'],
    },
    {
        id: 'followspot', name: 'Poursuite 1200 W', family: 'fixe', kind: 'followspot', color: 'white',
        narrow: 8, wide: 22, soft: 0.15, lumen: 1, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.2, zoom: 0.05, iris: 0.6, pan: 0 }, controls: ['dim', 'temp', 'zoom', 'iris', 'frost', 'pan', 'tilt'],
        signature: 'Faisceau serré et brillant ; l’iris resserre la silhouette isolée.',
        limits: ['Pilotage manuel (ici pan/tilt doux)', 'Pas de couleur'],
    },
    {
        id: 'flood', name: 'Projecteur diffus (flood)', family: 'fixe', kind: 'flood', color: 'white',
        narrow: 70, wide: 110, soft: 1, lumen: 0.5, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.35, zoom: 0.5 }, controls: ['dim', 'temp'],
        signature: 'Nappe uniforme sans faisceau visible : une lumière d’ambiance.',
        limits: ['Aucune forme', 'Pas de rotation'],
    },
    {
        id: 'cyc', name: 'Cyclorama LED 8 cellules', family: 'fixe', kind: 'cyc', color: 'rgb',
        narrow: 80, wide: 120, soft: 0.9, lumen: 0.55, gobos: 0, prism: false, strobe: false,
        defaults: { hue: 220, sat: 0.9 }, controls: ['dim', 'hue', 'sat'],
        signature: 'Lave le fond d’une bande horizontale de couleur.',
        limits: ['Cible fixe sur le fond', 'Pas de forme'],
    },
    {
        id: 'strip', name: 'Rampe LED 6 cellules', family: 'fixe', kind: 'strip', color: 'rgb',
        narrow: 30, wide: 60, soft: 0.6, lumen: 0.6, gobos: 0, prism: false, pixels: [6, 1], strobe: false,
        defaults: { hue: 300, sat: 1 }, controls: ['dim', 'hue', 'sat', 'pattern'],
        programs: PIXEL_PROGRAMS,
        signature: 'Une cellule = un halo ; l’alignement révèle la rampe de scène.',
        limits: ['Cellules non individuelles en photo', 'Angle fixe'],
    },
    // ───── Éclairage motorisé ─────
    {
        id: 'lyre_7r', name: 'Lyre beam 7R', family: 'motorise', kind: 'beam', color: 'rgb',
        narrow: 2.5, wide: 6, soft: 0.05, lumen: 1, gobos: 6, prism: true, strobe: false,
        defaults: { zoom: 0.5, hue: 0, sat: 0, pan: 0, tilt: 0 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom', 'iris', 'gobo', 'goboRot', 'prism'],
        signature: 'Faisceau étroit et tranchant qui traverse l’air ; prisme = éclats multiples.',
        limits: ['Pan/tilt limités (±1 ici)', 'Gobo 6 choix, couleur par filtre'],
    },
    {
        id: 'lyre_compact', name: 'Lyre spot compacte 60 W', family: 'motorise', kind: 'beam', color: 'rgb',
        narrow: 4, wide: 10, soft: 0.1, lumen: 0.6, gobos: 0, prism: false, strobe: false,
        defaults: { zoom: 0.4, sat: 1, hue: 200 }, controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom'],
        signature: 'Petit faisceau vif et coloré, idéal pour les éclats nombreux.',
        limits: ['Puissance faible à grande distance', 'Pas de gobo'],
    },
    {
        id: 'moving_spot', name: 'Spot motorisé 350 W', family: 'motorise', kind: 'spot', color: 'white',
        narrow: 9, wide: 26, soft: 0.25, lumen: 0.95, gobos: 6, prism: true, strobe: false,
        defaults: { temp: 0.3, zoom: 0.5, gobo: 1 },
        controls: ['dim', 'temp', 'pan', 'tilt', 'zoom', 'iris', 'gobo', 'goboRot', 'frost', 'prism'],
        signature: 'Cône moyen et motif projeté : le spot de tête mobile classique.',
        limits: ['Couleur blanche (température)', 'Frost pour adoucir le motif'],
    },
    {
        id: 'moving_wash', name: 'Wash motorisé 7×40 W RGBW', family: 'motorise', kind: 'wash', color: 'rgb',
        narrow: 18, wide: 45, soft: 0.8, lumen: 0.6, gobos: 0, prism: false, strobe: false,
        defaults: { zoom: 0.5, sat: 0.9, hue: 280 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom', 'frost'],
        signature: 'Grande nappe colorée et douce qui mélange les couleurs au sol.',
        limits: ['Pas de gobo', 'Bord doux uniquement'],
    },
    {
        id: 'moving_profile', name: 'Profile motorisé 575 W', family: 'motorise', kind: 'profile', color: 'white',
        narrow: 12, wide: 32, soft: 0.1, lumen: 0.95, gobos: 6, prism: false, strobe: false,
        defaults: { temp: 0.35, zoom: 0.5, gobo: 2 },
        controls: ['dim', 'temp', 'pan', 'tilt', 'zoom', 'iris', 'gobo', 'goboRot', 'frost'],
        signature: 'Contour découpé net et gobo en rotation : la découpe motorisée.',
        limits: ['Couleur blanche', 'Motif limité à 6 gobos'],
    },
    {
        id: 'hybrid', name: 'Hybride Beam/Spot/Wash 380 W', family: 'motorise', kind: 'hybrid', color: 'rgb',
        narrow: 4, wide: 30, soft: 0.5, lumen: 0.9, gobos: 4, prism: true, strobe: false,
        defaults: { zoom: 0.4, sat: 1, hue: 330 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'zoom', 'gobo', 'goboRot', 'prism'],
        signature: 'Un cœur de faisceau net entouré d’une nappe douce : deux lumières en une.',
        limits: ['Gobos limités à 4', 'Moins intense qu’un beam pur'],
    },
    {
        id: 'mirror_scanner', name: 'Scanner à miroir 2×80 W', family: 'motorise', kind: 'mirror', color: 'rgb',
        narrow: 2, wide: 3, soft: 0, lumen: 0.9, gobos: 0, prism: false, strobe: false,
        defaults: { sat: 1, hue: 120, speed: 0.6, scan: 0.5 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'speed', 'scan'],
        signature: 'Un point vif qui balaie l’espace à grande vitesse.',
        limits: ['Pas de zoom ni de motif', 'Vitesse dépend du miroir'],
    },
    {
        id: 'roller_scanner', name: 'Scanner à rouleau 3 faisceaux', family: 'motorise', kind: 'roller', color: 'rgb',
        narrow: 3, wide: 3, soft: 0.1, lumen: 0.9, gobos: 0, prism: false, strobe: false,
        defaults: { sat: 1, hue: 40, roll: 0.5, speed: 0.4 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'roll', 'speed'],
        signature: 'Plusieurs traits parallèles qui balaient la scène comme une grille.',
        limits: ['Nombre de faisceaux fixe par appareil', 'Pas de gobo'],
    },
    // ───── Effets de scène et de piste ─────
    {
        id: 'strobe', name: 'Stroboscope LED 3000 lm', family: 'effet', kind: 'strobe', color: 'white',
        narrow: 40, wide: 80, soft: 0.6, lumen: 0.9, gobos: 0, prism: false, strobe: true,
        defaults: { temp: 0.5, strobe: 0.4 }, controls: ['dim', 'temp', 'strobe'],
        signature: 'Flash net et rythmé. Stroboscope désactivé par défaut (voir la commande dédiée).',
        limits: ['Effet photosensible : désactivé par défaut', 'Pas de couleur'],
    },
    {
        id: 'blinder', name: 'Blinder 6×4 W', family: 'effet', kind: 'blinder', color: 'white',
        narrow: 60, wide: 60, soft: 0.7, lumen: 1, gobos: 0, prism: false, strobe: true,
        defaults: { sat: 0, hue: 0, strobe: 0 }, controls: ['dim', 'hue', 'sat', 'strobe'],
        signature: 'Éblouissement large et brutal : l’accent instantané.',
        limits: ['Très lumineux, à utiliser en accent', 'Stroboscope désactivé par défaut'],
    },
    {
        id: 'bar_led', name: 'Barre LED 12 pixels', family: 'effet', kind: 'bar', color: 'rgb',
        narrow: 40, wide: 80, soft: 0.5, lumen: 0.7, gobos: 0, prism: false, pixels: [12, 1], strobe: false,
        defaults: { hue: 200, sat: 1, pattern: 1, speed: 0.6 }, controls: ['dim', 'hue', 'sat', 'pattern', 'speed'],
        programs: PIXEL_PROGRAMS,
        signature: 'Une rangée de pixels qui courent, chacun projette sa propre tache.',
        limits: ['Pixels alignés sur une barre', 'Programmes prédéfinis'],
    },
    {
        id: 'tube_led', name: 'Tube LED vertical 1 m', family: 'effet', kind: 'tube', color: 'rgb',
        narrow: 40, wide: 80, soft: 0.5, lumen: 0.6, gobos: 0, prism: false, pixels: [1, 8], strobe: false,
        defaults: { hue: 320, sat: 1, pattern: 2, speed: 0.5 }, controls: ['dim', 'hue', 'sat', 'pattern', 'speed'],
        programs: PIXEL_PROGRAMS,
        signature: 'Colonne de pixels qui monte et tourne en arc-en-ciel.',
        limits: ['Fixé verticalement', 'Pixels peu nombreux'],
    },
    {
        id: 'pixel_matrix', name: 'Matrice de pixels 8×4', family: 'effet', kind: 'matrix', color: 'rgb',
        narrow: 40, wide: 80, soft: 0.5, lumen: 0.8, gobos: 0, prism: false, pixels: [8, 4], strobe: false,
        defaults: { hue: 280, sat: 1, pattern: 1, speed: 0.5, amount: 0.8 },
        controls: ['dim', 'hue', 'sat', 'pattern', 'speed', 'amount'],
        programs: PIXEL_PROGRAMS,
        signature: 'Mur de pixels individuels : chaque LED se reflète sur le sol et les silhouettes.',
        limits: ['Résolution fixe 8×4', 'Pas de forme libre'],
    },
    {
        id: 'mirror_ball', name: 'Boule à facettes 40 cm', family: 'effet', kind: 'ball', color: 'white',
        narrow: 1, wide: 1, soft: 0.5, lumen: 0.5, gobos: 0, prism: false, strobe: false,
        defaults: { temp: 0.5, speed: 0.4 }, controls: ['dim', 'temp', 'speed'],
        signature: 'Des centaines de points qui tournent et scintillent dans toute la pièce.',
        limits: ['Points dispersés, pas de faisceau continu', 'Vitesse de rotation'],
    },
    {
        id: 'multibeam', name: 'Multi-faisceaux (moonflower)', family: 'effet', kind: 'multibeam', color: 'rgb',
        narrow: 1, wide: 1, soft: 0.2, lumen: 0.7, gobos: 0, prism: false, strobe: false,
        defaults: { hue: 180, sat: 1, speed: 0.5 }, controls: ['dim', 'hue', 'sat', 'pan', 'speed'],
        signature: 'Une fleur de faisceaux qui tourne depuis le plafond.',
        limits: ['Une seule direction de base', 'Faisceaux fins'],
    },
    {
        id: 'blacklight', name: 'Lumière noire UV 4×20 W', family: 'effet', kind: 'uv', color: 'uv',
        narrow: 90, wide: 120, soft: 1, lumen: 0.8, gobos: 0, prism: false, strobe: false,
        defaults: {}, controls: ['dim'],
        signature: 'Teint tout en violet et fait luire les éléments blancs (points UV).',
        limits: ['Lumière visible très faible', 'Pas de réglage de couleur'],
    },
    {
        id: 'laser_sim', name: 'Laser simulé 3 W (50 dessins)', family: 'effet', kind: 'laser', color: 'rgb',
        narrow: 1, wide: 1, soft: 0, lumen: 0.95, gobos: 0, prism: false, strobe: false,
        defaults: { hue: 120, sat: 1, speed: 0.45, scan: 0.65, laser: 20, dir: 0 },
        controls: ['dim', 'hue', 'sat', 'pan', 'tilt', 'speed', 'scan', 'laser', 'dir'],
        signature: 'Trace 50 dessins vectoriels par balayage : le tracé se révèle dans la brume et se termine sur la surface.',
        limits: ['Simulation seulement (pas un vrai laser)', 'Pas de zoom', 'Pas de gobo mécanique'],
    },
];
const PROFILE_MAP = Object.fromEntries(PROFILES.map((p) => [p.id, p]));
const FAMILY_LABEL = {
    fixe: 'Éclairage fixe',
    motorise: 'Éclairage motorisé',
    effet: 'Effets de scène et de piste',
};

// ---------------------------------------------------------------------------
// src/second/scenes (d'origine) — scènes des deux salles de la deuxième collection
// ---------------------------------------------------------------------------
function rng(seed) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const TEST_SCENE = {
    id: 'test', name: 'Fond commun',
    kind: 'test',
    spreadX: 520, spreadY: 230,
    floorY: 600, wallY: 470, trussY: 80, ceilingY: 0, bpm: 100,
    laserRect: { x: 360, y: 260, w: 880, h: 290 },
    figures: [
        { kind: 'human', x: 800, y: 585, s: 1.15, pose: 'mic', phase: 0 },
        { kind: 'human', x: 1130, y: 595, s: 1.0, pose: 'normal', phase: 0.3 },
        { kind: 'human', x: 470, y: 595, s: 1.0, pose: 'normal', phase: 0.6 },
    ],
};
function concertFigures() {
    const r = rng(42);
    const band = [
        { kind: 'human', x: 800, y: 588, s: 1.16, pose: 'mic', phase: 0 },
        { kind: 'human', x: 560, y: 592, s: 1.0, pose: 'guitar', phase: 0.2 },
        { kind: 'human', x: 1040, y: 592, s: 1.0, pose: 'guitar', phase: 0.4 },
        { kind: 'human', x: 1255, y: 596, s: 1.0, pose: 'kit', phase: 0.1 },
        { kind: 'human', x: 380, y: 594, s: 0.98, pose: 'keys', phase: 0.7 },
        { kind: 'human', x: 680, y: 600, s: 1.0, pose: 'guitar', phase: 0.9 },
    ];
    const crowd = [];
    for (let row = 0; row < 5; row++) {
        const y = 678 + row * 44;
        const s = 0.52 + row * 0.1;
        for (let x = 10 + r() * 26; x < 1590; x += 104 * s + r() * 22) {
            crowd.push({
                kind: 'human', x, y: y + r() * 6, s: s * (0.92 + r() * 0.14),
                pose: r() < 0.28 ? 'up' : 'normal', phase: r(),
            });
        }
    }
    return [...crowd, ...band];
}
function clubFigures() {
    const r = rng(7);
    const figs = [{ kind: 'human', x: 800, y: 418, s: 1.0, pose: 'dj', phase: 0 }];
    for (let row = 0; row < 4; row++) {
        const y = 552 + row * 84;
        const s = 0.62 + row * 0.17;
        for (let x = 30 + r() * 60; x < 1580; x += 150 * s + r() * 50) {
            figs.push({
                kind: 'human', x, y: y + r() * 12, s: s * (0.9 + r() * 0.16),
                pose: r() < 0.55 ? 'dance' : 'up', phase: r(),
            });
        }
    }
    return figs;
}
const CONCERT_SCENE = {
    id: 'concert', name: 'Concert',
    kind: 'concert',
    spreadX: 660, spreadY: 250,
    floorY: 610, wallY: 470, trussY: 80, ceilingY: 0, bpm: 96,
    laserRect: { x: 440, y: 195, w: 720, h: 260 },
    figures: concertFigures(),
};
const CLUB_SCENE = {
    id: 'club', name: 'Club',
    kind: 'club',
    spreadX: 610, spreadY: 185,
    floorY: 430, wallY: 372, trussY: 118, ceilingY: 88, bpm: 126,
    laserRect: { x: 220, y: 150, w: 1160, h: 226 },
    figures: clubFigures(),
};
function makeRig(id, profileId, x, y, aimX, aimY, tag, over = {}) {
    const prof = PROFILE_MAP[profileId];
    const p = makeParams(prof);
    Object.assign(p, over);
    return { id, profileId, tag, x, y, aimX, aimY, p };
}
function add(rigs, ...a) {
    rigs.push(makeRig(...a));
}
// Concert : poursuites, pars, fresnels, découpes, lyres, scans, lasers, effets.
function concertPlan() {
    const rigs = [];
    add(rigs, 'f1', 'followspot', 300, 90, 800, 545, 'follow', { dim: 0 });
    add(rigs, 'f2', 'followspot', 1300, 90, 800, 545, 'follow', { dim: 0 });
    [180, 330, 480, 630, 780, 930, 1080, 1230, 1380].forEach((x, i) => add(rigs, `par${i}`, 'par_led', x, 80, x, 640, 'par', { dim: 0 }));
    add(rigs, 'b1', 'par_led', 260, 420, 800, 500, 'back', { dim: 0, hue: 28, sat: 0.7 });
    add(rigs, 'b2', 'par_led', 1340, 420, 800, 500, 'back', { dim: 0, hue: 28, sat: 0.7 });
    [250, 470, 1130, 1350].forEach((x, i) => add(rigs, `fr${i}`, 'fresnel', x, 95, x, 600, 'fres', { dim: 0 }));
    [360, 520, 700, 900, 1080, 1240].forEach((x, i) => add(rigs, `ly${i}`, 'lyre_7r', x, 74, 800, 540, 'lyre', { dim: 0 }));
    [430, 640, 960, 1170].forEach((x, i) => add(rigs, `wa${i}`, 'moving_wash', x, 86, 800, 600, 'wash', { dim: 0 }));
    [600, 1000].forEach((x, i) => add(rigs, `sp${i}`, 'moving_spot', x, 110, 800, 560, 'spot', { dim: 0 }));
    [420, 1180].forEach((x, i) => add(rigs, `pf${i}`, 'moving_profile', x, 128, 800, 570, 'profile', { dim: 0 }));
    add(rigs, 'sc0', 'mirror_scanner', 540, 84, 800, 600, 'scan', { dim: 0 });
    add(rigs, 'sc1', 'mirror_scanner', 1060, 84, 800, 600, 'scan', { dim: 0 });
    add(rigs, 'ro0', 'roller_scanner', 800, 66, 800, 600, 'roll', { dim: 0 });
    add(rigs, 'la0', 'laser_sim', 470, 70, 800, 600, 'laser', { dim: 0, laser: 18, hue: 190 });
    add(rigs, 'la1', 'laser_sim', 1130, 70, 800, 600, 'laser', { dim: 0, laser: 39, hue: 50 });
    add(rigs, 'ba0', 'mirror_ball', 800, 150, 800, 300, 'ball', { dim: 0 });
    add(rigs, 'mu0', 'multibeam', 800, 245, 800, 300, 'multi', { dim: 0 });
    add(rigs, 'cy0', 'cyc', 380, 455, 380, 460, 'cyc', { dim: 0 });
    add(rigs, 'cy1', 'cyc', 1220, 455, 1220, 460, 'cyc', { dim: 0 });
    add(rigs, 'bl0', 'blinder', 130, 90, 800, 620, 'blind', { dim: 0 });
    add(rigs, 'bl1', 'blinder', 1470, 90, 800, 620, 'blind', { dim: 0 });
    add(rigs, 'st0', 'strobe', 800, 62, 800, 520, 'strobe', { dim: 0 });
    return rigs;
}
// Club : plafond bas, plus près de la piste, davantage de laser et de pixels.
function clubPlan() {
    const rigs = [];
    [170, 350, 530, 720, 880, 1070, 1250, 1430].forEach((x, i) => add(rigs, `ly${i}`, 'lyre_7r', x, 116, 800, 620, 'lyre', { dim: 0, zoom: 0.5 }));
    [130, 300, 470, 1130, 1300, 1470].forEach((x, i) => add(rigs, `pa${i}`, 'par_led', x, 128, x, 560, 'par', { dim: 0 }));
    add(rigs, 'ba0', 'mirror_ball', 800, 152, 800, 300, 'ball', { dim: 0 });
    add(rigs, 'la0', 'laser_sim', 320, 128, 800, 600, 'laser', { dim: 0, laser: 27, hue: 150 });
    add(rigs, 'la1', 'laser_sim', 1280, 128, 800, 600, 'laser', { dim: 0, laser: 44, hue: 315 });
    add(rigs, 'mu0', 'multibeam', 800, 240, 800, 300, 'multi', { dim: 0 });
    add(rigs, 'mx0', 'pixel_matrix', 800, 175, 800, 330, 'matrix', { dim: 0, hue: 280, pattern: 1 });
    add(rigs, 'br0', 'bar_led', 420, 122, 800, 580, 'bar', { dim: 0 });
    add(rigs, 'br1', 'bar_led', 1180, 122, 800, 580, 'bar', { dim: 0 });
    add(rigs, 'sc0', 'mirror_scanner', 220, 124, 800, 600, 'scan', { dim: 0 });
    add(rigs, 'sc1', 'mirror_scanner', 1380, 124, 800, 600, 'scan', { dim: 0 });
    add(rigs, 'uv0', 'blacklight', 800, 130, 800, 600, 'uv', { dim: 0 });
    add(rigs, 'bl0', 'blinder', 120, 128, 800, 620, 'blind', { dim: 0 });
    add(rigs, 'bl1', 'blinder', 1480, 128, 800, 620, 'blind', { dim: 0 });
    add(rigs, 'st0', 'strobe', 800, 112, 800, 560, 'strobe', { dim: 0 });
    add(rigs, 'wa0', 'moving_wash', 800, 108, 800, 600, 'wash', { dim: 0 });
    return rigs;
}
// Banc d'essai : cadrage constant, mêmes positions pour tous les appareils comparés.
function testRigs(primary, compare) {
    if (!compare)
        return [makeRig('t1', primary, 800, 84, 800, 610, 'test')];
    return [
        makeRig('t1', primary, 560, 84, 800, 610, 'test'),
        makeRig('t2', compare, 1040, 84, 800, 610, 'test'),
    ];
}
// Comparaison trois sources : faisceau serré, wash large, découpe à motif.
function comparisonRigs(beamId = 'lyre_7r', washId = 'moving_wash', goboId = 'ellipsoidal') {
    return [
        makeRig('c1', beamId, 320, 84, 480, 600, 'test', { hue: 195, sat: 1, zoom: 0.35 }),
        makeRig('c2', washId, 800, 84, 800, 600, 'test', { hue: 295, sat: 0.95, zoom: 0.6 }),
        makeRig('c3', goboId, 1280, 84, 1120, 600, 'test', { gobo: 3, zoom: 0.45, goboRot: 0.08 }),
    ];
}

return {
  CONCERT_SCENE,
  CLUB_SCENE,
  concertPlan,
  clubPlan,
};
});

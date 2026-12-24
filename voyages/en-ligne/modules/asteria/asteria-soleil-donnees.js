/* Astéria — Hélios, le Soleil vivant : données et géométries de la plongée dans le Soleil.
   Code d'Hélios (atelier, licence MIT, voir LICENCE-helios-MIT.txt), repris et adapté : régions actives, arches de
   protubérances, couches de la coupe (textes tutoyés), modes spectraux, géométrie des protubérances, de la coupe
   et des flux internes. Tout vit dans un seul objet global, SOLEIL_DONNEES (pas de nom de premier niveau de plus). */
const SOLEIL_DONNEES = (() => {

// ── activeRegions ──
const DEG2RAD = Math.PI / 180;
function latLonToVec3(latDeg, lonDeg, radius = 1.0) {
    const lat = latDeg * DEG2RAD;
    const lon = lonDeg * DEG2RAD;
    const cl = Math.cos(lat);
    return new THREE.Vector3(radius * cl * Math.sin(lon), radius * Math.sin(lat), radius * cl * Math.cos(lon));
}
/**
 * 8 régions actives bipolaires réalistes (ceintures royales ±10° à ±32°).
 * Composées pour offrir dès la première seconde un tableau spectaculaire
 * (taches sur le disque + arches monumentales sur les bords Est et Ouest)
 * tout en restant riches sur les 360° lors de l'orbite tactile.
 */
const ACTIVE_REGIONS = [
    {
        id: 'AR-3842',
        lat: 14,
        lon: -26,
        radius: 0.088,
        strength: 1.15,
        tiltDeg: -14,
        pairSpanDeg: 14,
        eruptiveIndex: 2,
    },
    {
        id: 'AR-3844',
        lat: -23,
        lon: 13,
        radius: 0.078,
        strength: 1.06,
        tiltDeg: 22,
        pairSpanDeg: 14,
    },
    {
        id: 'AR-3848',
        lat: 20,
        lon: -84,
        radius: 0.082,
        strength: 1.18,
        tiltDeg: -16,
        pairSpanDeg: 16,
        eruptiveIndex: 1,
    },
    {
        id: 'AR-3850',
        lat: -11,
        lon: 87,
        radius: 0.092,
        strength: 1.28,
        tiltDeg: 15,
        pairSpanDeg: 18,
        eruptiveIndex: 0,
    },
    {
        id: 'AR-3852',
        lat: 31,
        lon: 81,
        radius: 0.056,
        strength: 0.85,
        tiltDeg: -10,
        pairSpanDeg: 12,
    },
    {
        id: 'AR-3855',
        lat: -27,
        lon: -79,
        radius: 0.068,
        strength: 0.96,
        tiltDeg: 22,
        pairSpanDeg: 14,
        eruptiveIndex: 1,
    },
    {
        id: 'AR-3859',
        lat: 16,
        lon: 148,
        radius: 0.084,
        strength: 1.12,
        tiltDeg: -15,
        pairSpanDeg: 15,
        eruptiveIndex: 2,
    },
    {
        id: 'AR-3862',
        lat: -19,
        lon: -144,
        radius: 0.078,
        strength: 1.05,
        tiltDeg: 16,
        pairSpanDeg: 14,
    },
];
/**
 * Arches de protubérances 3D, boucles coronales, rideaux quiescents ("hedgerows")
 * et éruptions magnétiques ancrés directement sur les régions actives et lignes neutres.
 */
const PROMINENCE_ARCHES = [
    // --- BORD DROIT (OUEST) : Grande protubérance éruptive héroïque (drapé + pluie coronale) ---
    {
        id: 'prom-west-hero',
        latA: -26,
        lonA: 88,
        latB: 2,
        lonB: 85,
        height: 0.248,
        width: 0.078,
        lean: 0.14,
        strands: 3,
        kind: 'eruptive',
        flowSpeed: 0.24,
        eruptiveSlot: 0,
        intensity: 1.24,
        seed: 1.17,
    },
    {
        id: 'prom-west-nested',
        latA: -19,
        lonA: 85,
        latB: -5,
        lonB: 90,
        height: 0.148,
        width: 0.056,
        lean: -0.18,
        strands: 2,
        kind: 'hedgerow',
        flowSpeed: 0.14,
        eruptiveSlot: 0,
        intensity: 1.08,
        seed: 2.41,
    },
    {
        id: 'prom-west-surge',
        latA: -13,
        lonA: 91,
        latB: 10,
        lonB: 96,
        height: 0.195,
        width: 0.036,
        lean: 0.28,
        strands: 2,
        kind: 'surge',
        flowSpeed: 0.42,
        eruptiveSlot: 0,
        intensity: 1.12,
        seed: 3.08,
    },
    // --- BORD HAUT-DROIT : Rideau quiescent prolongeant un filament du disque ! ---
    {
        id: 'prom-nw-hedgerow',
        latA: 24,
        lonA: 72,
        latB: 43,
        lonB: 90,
        height: 0.135,
        width: 0.068,
        lean: 0.08,
        strands: 3,
        kind: 'hedgerow',
        flowSpeed: 0.11,
        eruptiveSlot: -1,
        intensity: 1.05,
        seed: 4.53,
    },
    {
        id: 'prom-nw-curtain-tail',
        latA: 37,
        lonA: 84,
        latB: 52,
        lonB: 87,
        height: 0.105,
        width: 0.048,
        lean: -0.1,
        strands: 2,
        kind: 'filament-curtain',
        flowSpeed: 0.09,
        eruptiveSlot: -1,
        intensity: 0.92,
        seed: 5.29,
    },
    // --- BORD GAUCHE (EST) : Grande protubérance en arcade plumeuse ---
    {
        id: 'prom-east-arcade',
        latA: 10,
        lonA: -87,
        latB: 35,
        lonB: -84,
        height: 0.205,
        width: 0.068,
        lean: -0.14,
        strands: 3,
        kind: 'eruptive',
        flowSpeed: 0.26,
        eruptiveSlot: 1,
        intensity: 1.18,
        seed: 6.72,
    },
    {
        id: 'prom-east-core-loops',
        latA: 16,
        lonA: -83,
        latB: 27,
        lonB: -88,
        height: 0.112,
        width: 0.048,
        lean: 0.18,
        strands: 2,
        kind: 'hedgerow',
        flowSpeed: 0.16,
        eruptiveSlot: 1,
        intensity: 1.04,
        seed: 7.44,
    },
    // --- BORD BAS-GAUCHE (SUD-EST) : Petit panache éjecté asymétrique ---
    {
        id: 'prom-se-arch',
        latA: -41,
        lonA: -85,
        latB: -26,
        lonB: -80,
        height: 0.132,
        width: 0.054,
        lean: 0.24,
        strands: 2,
        kind: 'surge',
        flowSpeed: 0.24,
        eruptiveSlot: 1,
        intensity: 0.98,
        seed: 8.91,
    },
    // --- BORD BAS-DROIT (SUD-OUEST) : Protubérance en arche fine ---
    {
        id: 'prom-sw-delicate',
        latA: -51,
        lonA: 78,
        latB: -37,
        lonB: 92,
        height: 0.118,
        width: 0.044,
        lean: -0.12,
        strands: 2,
        kind: 'hedgerow',
        flowSpeed: 0.13,
        eruptiveSlot: -1,
        intensity: 0.92,
        seed: 9.63,
    },
    // --- BORD NORD : Petit panache / arche polaire subtile ---
    {
        id: 'prom-north-crown',
        latA: 63,
        lonA: -52,
        latB: 69,
        lonB: -14,
        height: 0.088,
        width: 0.038,
        lean: 0.06,
        strands: 2,
        kind: 'hedgerow',
        flowSpeed: 0.1,
        eruptiveSlot: -1,
        intensity: 0.84,
        seed: 10.35,
    },
    // --- FACE AVANT : Boucles coronales basses ancrées sur AR-3842 et AR-3844 ---
    {
        id: 'prom-front-ar1',
        latA: 11,
        lonA: -33,
        latB: 17,
        lonB: -19,
        height: 0.082,
        width: 0.028,
        lean: 0.24,
        strands: 3,
        kind: 'loop',
        flowSpeed: 0.36,
        eruptiveSlot: 2,
        intensity: 1.08,
        seed: 11.12,
    },
    {
        id: 'prom-front-ar2',
        latA: -27,
        lonA: 7,
        latB: -19,
        lonB: 20,
        height: 0.074,
        width: 0.026,
        lean: -0.22,
        strands: 3,
        kind: 'loop',
        flowSpeed: 0.32,
        eruptiveSlot: -1,
        intensity: 0.96,
        seed: 12.88,
    },
    // --- FACE ARRIÈRE : Spectacle complet lorsqu'on fait tourner le Soleil à 360° ---
    {
        id: 'prom-far-hero-1',
        latA: 5,
        lonA: 141,
        latB: 26,
        lonB: 156,
        height: 0.235,
        width: 0.064,
        lean: 0.16,
        strands: 4,
        kind: 'eruptive',
        flowSpeed: 0.27,
        eruptiveSlot: 2,
        intensity: 1.38,
        seed: 13.71,
    },
    {
        id: 'prom-far-arch-2',
        latA: -29,
        lonA: -151,
        latB: -11,
        lonB: -136,
        height: 0.185,
        width: 0.056,
        lean: -0.18,
        strands: 3,
        kind: 'loop',
        flowSpeed: 0.25,
        eruptiveSlot: -1,
        intensity: 1.18,
        seed: 14.22,
    },
    {
        id: 'prom-far-hedgerow',
        latA: 28,
        lonA: -152,
        latB: 42,
        lonB: -124,
        height: 0.132,
        width: 0.06,
        lean: 0.09,
        strands: 2,
        kind: 'hedgerow',
        flowSpeed: 0.12,
        eruptiveSlot: -1,
        intensity: 0.98,
        seed: 15.55,
    },
    {
        id: 'prom-far-south',
        latA: -36,
        lonA: 122,
        latB: -22,
        lonB: 142,
        height: 0.145,
        width: 0.048,
        lean: 0.15,
        strands: 2,
        kind: 'surge',
        flowSpeed: 0.35,
        eruptiveSlot: 0,
        intensity: 1.06,
        seed: 16.09,
    },
];

// ── interiorData ──
/** Demi-ouverture longitudinale de l'octant solaire (total = 90°, équilibre idéal intérieur / surface) */
const CUT_HALF_ANGLE_DEG = 45;
const CUT_HALF_ANGLE_RAD = (CUT_HALF_ANGLE_DEG * Math.PI) / 180;
/** Normales 2D (nx, nz) pointant VERS L'INTÉRIEUR de la cavité ouverte */
const CUT_NA_X = Math.cos(CUT_HALF_ANGLE_RAD); // +0.707106781
const CUT_NA_Z = Math.sin(CUT_HALF_ANGLE_RAD); // +0.707106781
const CUT_NB_X = -Math.cos(CUT_HALF_ANGLE_RAD); // -0.707106781
const CUT_NB_Z = Math.sin(CUT_HALF_ANGLE_RAD); // +0.707106781
/** Rayons physiques normalisés (R☉ = 1.0 = 696 340 km) — 25 % / 46 % / 29 % */
const R_CORE = 0.252; // Réel : ~0.25 R☉ (~175 000 km)
const R_TACHOCLINE = 0.71; // Réel : ~0.70–0.72 R☉ (~494 000 km)
const R_SURFACE = 1.0; // Photosphère : 696 340 km
const INTERIOR_LAYERS = [
    {
        id: 'core',
        index: 1,
        title: 'Cœur thermonucléaire',
        shortTitle: 'Cœur',
        radiusRange: '0 – 0,25 R☉',
        depthKm: 'Rayon ≈ 175 000 km',
        temperature: '≈ 15 millions K',
        density: '≈ 150 g/cm³',
        timescale: 'Réactions continues (×10³⁸ /s)',
        mechanism: 'Fusion H → He (chaîne p-p)',
        accent: '#9ee7ff',
        dotColor: '#c9f3ff',
        summary: 'Sous une pression colossale, les noyaux d’hydrogène (protons) surmontent leur répulsion et fusionnent en hélium. Chaque seconde, environ 600 millions de tonnes d’hydrogène sont converties, libérant l’énergie sous forme de photons gamma et de neutrinos.',
        whatToWatch: 'Regarde les fines paires lumineuses qui convergent vers la sphère blanc-bleue, les micro-éclairs de fusion et les ondes d’énergie qui irradient vers l’extérieur.',
        shaderHighlightIndex: 1,
    },
    {
        id: 'radiative',
        index: 2,
        title: 'Zone radiative',
        shortTitle: 'Radiative',
        radiusRange: '0,25 – 0,71 R☉',
        depthKm: 'Épaisseur ≈ 320 000 km',
        temperature: '7 → 2 millions K',
        density: '20 → 0,2 g/cm³',
        timescale: '≈ 100 000 à 170 000 ans',
        mechanism: 'Diffusion radiative (marche aléatoire)',
        accent: '#ffe3a8',
        dotColor: '#fff0c7',
        summary: 'La matière reste calme et stratifiée : l’énergie voyage par rayonnement. Mais le plasma est si dense que chaque photon est absorbé puis réémis dans une direction aléatoire après moins d’un centimètre, perdant peu à peu de son énergie (gamma → X → UV).',
        whatToWatch: 'Regarde les rubans en zigzag qui ricochent, reculent parfois et s’illuminent à chaque collision en passant du bleu-blanc (gamma) au doré (UV) vers la tachocline.',
        shaderHighlightIndex: 2,
    },
    {
        id: 'tachocline',
        index: 3,
        title: 'Tachocline',
        shortTitle: 'Tachocline',
        radiusRange: '≈ 0,71 R☉',
        depthKm: 'Fine couche de transition',
        temperature: '≈ 2 millions K',
        density: '≈ 0,2 g/cm³',
        timescale: 'Cycle magnétique ≈ 11 ans',
        mechanism: 'Cisaillement & dynamo solaire',
        accent: '#ffbe62',
        dotColor: '#ffd285',
        summary: 'Frontière étroite entre la zone radiative (qui tourne presque d’un seul bloc) et la zone convective (plus rapide à l’équateur qu’aux pôles). Ce frottement étire et amplifie les champs magnétiques responsables des taches et des protubérances.',
        whatToWatch: 'Repère le fin liseré ambre-or strié tangentiellement où les photons diffus laissent place aux grands panaches bouillonnants.',
        shaderHighlightIndex: 3,
    },
    {
        id: 'convective',
        index: 4,
        title: 'Zone convective',
        shortTitle: 'Convective',
        radiusRange: '0,71 – 1,00 R☉',
        depthKm: 'Épaisseur ≈ 200 000 km',
        temperature: '2 millions K → 5 778 K',
        density: '0,2 → 10⁻⁷ g/cm³',
        timescale: 'Jours à semaines (profond)',
        mechanism: 'Courants de matière (convection)',
        accent: '#ff8a34',
        dotColor: '#ff9b47',
        summary: 'Le plasma devient plus opaque : le rayonnement ne suffit plus. La matière chauffée à la base se dilate et monte en vastes panaches lumineux, libère sa chaleur près de la surface, se refroidit, se densifie et replonge en étroits courants sombres.',
        whatToWatch: 'Suis les rubans or-ivoire qui montent au cœur des panaches chauds, s’étalent sous la surface, puis replongent en rubans rouge-carmin dans les veines refroidies.',
        shaderHighlightIndex: 4,
    },
    {
        id: 'photosphere',
        index: 5,
        title: 'Raccord surface · Granulation',
        shortTitle: 'Surface',
        radiusRange: '≈ 1,00 R☉',
        depthKm: 'Photosphère ≈ 500 km',
        temperature: '≈ 5 778 K',
        density: '≈ 2×10⁻⁷ g/cm³',
        timescale: 'Vie d’un granule ≈ 8–10 min',
        mechanism: 'Sommet des cellules convectives',
        accent: '#ffd06b',
        dotColor: '#ffe399',
        summary: 'La granulation observée à la surface extérieure est le sommet visible des courants convectifs : chaque dôme doré est du plasma chaud qui affleure ; chaque chenal sombre est le bord refroidi qui replonge vers l’intérieur.',
        whatToWatch: 'Regarde la jonction exacte le long des arêtes courbes de la coupe : chaque panache clair débouche sous un granule brillant, chaque filet sombre plonge depuis un chenal.',
        shaderHighlightIndex: 5,
    },
];
const READING_CONVENTIONS = [
    {
        title: 'Couleurs conventionnelles',
        badge: 'Température',
        text: 'L’intérieur solaire est totalement opaque à la vue. Les teintes traduisent la température et le sens des flux : blanc-bleuté (cœur à 15 MK), perle-champagne et ambre (zone radiative, 7 → 2 MK), or lumineux pour le plasma chaud qui monte et rouge-cuivre sombre pour le plasma refroidi qui redescend. L’extérieur garde le filtre spectral sélectionné.',
    },
    {
        title: 'Échelles & proportions',
        badge: 'Géométrie',
        text: 'Les épaisseurs radiales des trois grandes régions respectent les proportions réelles (cœur 25 %, radiative 46 %, convective 29 % de R☉ = 696 340 km). En revanche, la taille des granules (~1 000 km en réalité), des panaches, des bonds de photons (< 1 cm réel !) et de la fine photosphère (~500 km) est volontairement agrandie pour rester lisible.',
    },
    {
        title: 'Durées accélérées (non linéaires)',
        badge: 'Temps',
        text: 'Dans la réalité, un photon met ~100 000 ans à traverser la zone radiative, une grande cellule convective tourne en plusieurs jours, un granule vit ~8 minutes et le Soleil pivote sur lui-même en ~25 jours. Les vitesses sont compressées de manière distincte afin que les trois phénomènes se lisent simultanément.',
    },
];

// ── types ──
const SPECTRAL_MODES = [
    {
        id: 'natural',
        shaderIndex: 0,
        label: 'Lumière Vivante',
        shortLabel: 'Solaire',
        wavelength: 'Synthèse 580–656 nm',
        temperature: '5 778 K',
        description: 'Fusion réaliste photosphère dorée, filaments sombres, spicules et protubérances.',
        swatch: 'linear-gradient(135deg, #fff5d6 0%, #ffb545 48%, #c93b0a 100%)',
        glow: 'rgba(255, 178, 72, 0.55)',
    },
    {
        id: 'halpha',
        shaderIndex: 1,
        label: 'H-Alpha',
        shortLabel: 'H-α',
        wavelength: '656,3 nm',
        temperature: '10 000 K',
        description: 'Chromosphère rubis profonde, filaments très contrastés et protubérances rosées.',
        swatch: 'linear-gradient(135deg, #ffd4b8 0%, #ef4b2c 52%, #5c0609 100%)',
        glow: 'rgba(239, 75, 44, 0.55)',
    },
    {
        id: 'sdo304',
        shaderIndex: 2,
        label: 'SDO AIA 304 Å',
        shortLabel: '304 Å',
        wavelength: 'He II · 30,4 nm',
        temperature: '50 000 K',
        description: 'Ultraviolet extrême inspiré de NASA/SDO : braises cuivre et arches d’éruption.',
        swatch: 'linear-gradient(135deg, #ffe9a8 0%, #ff7a18 50%, #7d1404 100%)',
        glow: 'rgba(255, 122, 24, 0.55)',
    },
    {
        id: 'sdo171',
        shaderIndex: 3,
        label: 'SDO AIA 171 Å',
        shortLabel: '171 Å',
        wavelength: 'Fe IX · 17,1 nm',
        temperature: '600 000 K',
        description: 'Couronne calme dorée : boucles magnétiques soyeuses et plasma ultra-fin.',
        swatch: 'linear-gradient(135deg, #fffce8 0%, #f5c654 48%, #5e3807 100%)',
        glow: 'rgba(245, 198, 84, 0.52)',
    },
];

// ── geometry ──
function seededRand(seed) {
    let s = Math.floor(seed * 100000) >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/**
 * Construit une géométrie unique fusionnée (1 seul draw call GPU !) regroupant
 * toutes les arches magnétiques 3D, boucles coronales et rideaux de protubérances.
 * Chaque brin est formé de 2 à 3 rubans courbes entrecroisés et torsadés pour un
 * volume organique convaincant quel que soit l'angle de vue lors de l'orbite.
 */
function buildProminenceGeometry(quality) {
    const positions = [];
    const uvs = [];
    const normals = [];
    const archMeta = [];
    const archStyle = [];
    const anchorDirs = [];
    const indices = [];
    const curves = [];
    const segsPerArch = quality === 'ultra' ? 54 : quality === 'balanced' ? 40 : 28;
    const planesPerLoop = quality === 'eco' ? 2 : 3;
    let vertexOffset = 0;
    const pushArchStrand = (def, pA, pB, height, width, lean, strandSeed, intensityScale, eruptiveWeight, isHedgerow, isSurge) => {
        const midDir = pA.clone().add(pB).normalize();
        const chord = pB.clone().sub(pA);
        const chordDir = chord.clone().normalize();
        const sideAxis = new THREE.Vector3().crossVectors(midDir, chordDir).normalize();
        // Orientation inclinée réaliste (champ magnétique torsadé)
        const apexNormal = midDir
            .clone()
            .multiplyScalar(Math.cos(lean))
            .addScaledVector(sideAxis, Math.sin(lean))
            .normalize();
        const rand = seededRand(strandSeed * 13.7 + 1.3);
        const skew = (rand() - 0.5) * (isSurge ? 0.46 : 0.36);
        const asymPow = isSurge ? 0.62 + rand() * 0.2 : 0.74 + rand() * 0.52;
        const kinkFreq = 2.6 + rand() * 3.2;
        const kinkPhase = rand() * Math.PI * 2;
        const dipAmp = 0.08 + rand() * 0.16; // léger creux / bosse organique au sommet (pas un arc de compas !)
        const twistTotal = (rand() - 0.5) * (isHedgerow ? 0.55 : 2.6);
        // Enracinement profond sous la photosphère (R = 0.968) pour un ancrage physique continu
        const rootA = pA.clone().normalize().multiplyScalar(0.968);
        const rootB = pB.clone().normalize().multiplyScalar(0.968);
        const chordLen = chord.length();
        const apexCtrl = midDir
            .clone()
            .addScaledVector(chordDir, skew * chordLen * 0.48)
            .normalize()
            .addScaledVector(apexNormal, height * 1.06);
        curves.push({
            p0: rootA.clone(),
            p1: apexCtrl.clone(),
            p2: rootB.clone(),
            eruptiveSlot: def.eruptiveSlot,
            seed: strandSeed,
            speed: def.flowSpeed * (0.72 + rand() * 0.56),
        });
        // Colonne vertébrale 3D organique asymétrique (jamais un cercle géométrique régulier)
        const spine = [];
        const radialVecs = [];
        const lifts = [];
        for (let i = 0; i <= segsPerArch; i++) {
            const u = i / segsPerArch;
            const baseDir = pA.clone().lerp(pB, u).normalize();
            const uSkew = Math.pow(u, asymPow);
            const sEnv = Math.sin(Math.PI * u);
            const sSkew = Math.sin(Math.PI * uSkew);
            let archShape;
            if (isHedgerow) {
                const plateau = Math.pow(Math.max(sEnv, 0), 0.46);
                const undul = 1.0 +
                    0.18 * Math.sin(u * Math.PI * 4.5 + strandSeed * 6.0) +
                    0.10 * Math.cos(u * Math.PI * 9.0 - kinkPhase);
                archShape = plateau * undul;
            }
            else if (isSurge) {
                archShape = Math.pow(Math.max(sSkew, 0), 0.78) * (1.0 + 0.14 * Math.sin(u * Math.PI * 5.0 + kinkPhase));
            }
            else {
                // Arche magnétique naturelle légèrement dissymétrique + ondulation de plasma au sommet
                const bell = Math.pow(Math.max(sSkew, 0), 0.68);
                const saddle = 1.0 +
                    dipAmp * Math.sin(u * Math.PI * kinkFreq + kinkPhase) +
                    0.08 * Math.sin(u * Math.PI * 7.2 - strandSeed * 4.1);
                archShape = bell * saddle;
            }
            // Torsade hélicoïdale prononcée (flux rope solaire torsadé en 3D)
            const helicity = (Math.sin(Math.PI * u * 2.2 + strandSeed * 3.1) * 0.72 +
                Math.sin(Math.PI * u * 4.7 + kinkPhase) * 0.28) *
                height *
                (isHedgerow ? 0.12 : 0.26);
            const leanOffset = sEnv * Math.sin(lean) * height * 0.92;
            const longitudinalSkew = sEnv * skew * chordLen * 0.56 +
                sEnv * Math.sin(u * Math.PI * 3.0 + kinkPhase) * height * 0.14;
            const altitude = 0.968 + Math.max(archShape, 0) * height * Math.cos(lean * 0.42);
            const pt = baseDir
                .clone()
                .multiplyScalar(altitude)
                .addScaledVector(sideAxis, leanOffset + helicity)
                .addScaledVector(chordDir, longitudinalSkew);
            spine.push(pt);
            radialVecs.push(pt.clone().normalize());
            lifts.push(Math.max(archShape, 0));
        }
        const planeCount = isHedgerow ? 2 : planesPerLoop;
        for (let p = 0; p < planeCount; p++) {
            const basePlaneAngle = isHedgerow
                ? p === 0
                    ? 0.0 // Rideau vertical principal aligné sur le rayon solaire !
                    : 0.52 // Second rideau légèrement croisé pour épaisseur 3D
                : (p * Math.PI) / planeCount;
            for (let i = 0; i <= segsPerArch; i++) {
                const u = i / segsPerArch;
                const pt = spine[i];
                const prev = spine[Math.max(0, i - 1)];
                const next = spine[Math.min(segsPerArch, i + 1)];
                const tangent = next.clone().sub(prev).normalize();
                const radial = radialVecs[i];
                // Repère orthonormé stable le long de l'arche
                let binormal = new THREE.Vector3().crossVectors(tangent, radial);
                if (binormal.lengthSq() < 1e-5) {
                    binormal = new THREE.Vector3().crossVectors(tangent, sideAxis);
                }
                binormal.normalize();
                const normal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();
                const angle = basePlaneAngle + (isHedgerow ? 0 : u * twistTotal);
                const dirAcross = normal
                    .clone()
                    .multiplyScalar(Math.cos(angle))
                    .addScaledVector(binormal, Math.sin(angle))
                    .normalize();
                // Épaisseur organique : pieds ÉVASÉS en corne dans la chromosphère (soudés au limbe !)
                // + panache volumétrique au sommet modulé pour casser toute allure de tuyau uniforme
                const footFlare = 0.52 * Math.exp(-Math.min(u, 1 - u) * 7.5);
                const midSwell = Math.pow(Math.max(Math.sin(Math.PI * u), 0), 0.52);
                const puffMod = 0.84 + 0.28 * Math.sin(u * Math.PI * 5.4 + strandSeed * 2.7);
                const taper = isHedgerow
                    ? (0.62 + 0.76 * midSwell + footFlare * 0.6) * puffMod
                    : (0.48 + 0.86 * midSwell + footFlare) * puffMod;
                const halfW = width * 0.5 * taper * (isHedgerow && p === 1 ? 0.78 : 1.0);
                const faceNormal = new THREE.Vector3().crossVectors(tangent, dirAcross).normalize();
                // Décalage subtil vers le limbe pour des drapés de plasma qui semblent suspendus et ancrés
                const centerOffset = isHedgerow ? -halfW * 0.52 : -halfW * 0.14;
                for (let side = 0; side < 2; side++) {
                    const sv = side === 0 ? -1 : 1;
                    const vCoord = side === 0 ? 0 : 1;
                    const vPos = pt.clone().addScaledVector(dirAcross, sv * halfW + centerOffset);
                    positions.push(vPos.x, vPos.y, vPos.z);
                    uvs.push(u, vCoord);
                    normals.push(faceNormal.x, faceNormal.y, faceNormal.z);
                    archMeta.push(strandSeed + p * 0.37, def.flowSpeed * (p % 2 === 0 ? 1.0 : -0.82), eruptiveWeight, def.intensity * intensityScale * (planeCount === 3 ? 0.78 : 0.92));
                    archStyle.push(def.eruptiveSlot, isHedgerow ? 1.0 : 0.0, lifts[i], isSurge ? 1.0 : 0.0);
                    anchorDirs.push(radial.x, radial.y, radial.z);
                }
            }
            for (let i = 0; i < segsPerArch; i++) {
                const a = vertexOffset + i * 2;
                const b = a + 1;
                const c = a + 2;
                const d = a + 3;
                indices.push(a, b, c, b, d, c);
            }
            vertexOffset += (segsPerArch + 1) * 2;
        }
    };
    for (const def of PROMINENCE_ARCHES) {
        const rand = seededRand(def.seed * 77.7);
        const strandCount = quality === 'eco' ? Math.max(1, def.strands - 1) : def.strands;
        const isHedgerow = def.kind === 'hedgerow' || def.kind === 'filament-curtain';
        const isSurge = def.kind === 'surge';
        for (let s = 0; s < strandCount; s++) {
            const frac = strandCount === 1 ? 0 : s / (strandCount - 1) - 0.5;
            const jitterLatA = (rand() - 0.5) * 3.4 + frac * 4.5;
            const jitterLonA = (rand() - 0.5) * 3.4 - frac * 3.2;
            const jitterLatB = (rand() - 0.5) * 3.4 + frac * 4.5;
            const jitterLonB = (rand() - 0.5) * 3.4 + frac * 3.2;
            const pA = latLonToVec3(def.latA + jitterLatA, def.lonA + jitterLonA, 1.0);
            const pB = latLonToVec3(def.latB + jitterLatB, def.lonB + jitterLonB, 1.0);
            // Mélange organique : un drapé central large et vaporeux + brins asymétriques décalés (zéro effet "câbles parallèles")
            const isVeil = s === 0;
            const isCurtainSub = !isHedgerow && s === strandCount - 1 && strandCount >= 3;
            const heightScale = isVeil
                ? 0.82 + rand() * 0.14
                : 0.58 + (s / Math.max(1, strandCount - 1)) * 0.56 + (rand() - 0.5) * 0.20;
            const widthScale = isVeil ? 1.85 : isCurtainSub ? 1.55 : 0.92 + rand() * 0.58;
            const leanStrand = def.lean + frac * 0.78 + (rand() - 0.5) * 0.28;
            const intensityScale = isVeil ? 0.92 : isCurtainSub ? 0.66 : 0.58 + (1 - Math.abs(frac)) * 0.32;
            const eruptiveWeight = def.eruptiveSlot >= 0
                ? def.kind === 'eruptive'
                    ? 0.72 + (s / Math.max(1, strandCount)) * 0.55
                    : 0.32 + rand() * 0.25
                : 0.08;
            pushArchStrand(def, pA, pB, def.height * heightScale, def.width * widthScale, leanStrand, def.seed + s * 1.91, intensityScale, eruptiveWeight, isHedgerow || isCurtainSub, isSurge);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('aArchMeta', new THREE.Float32BufferAttribute(archMeta, 4));
    geometry.setAttribute('aArchStyle', new THREE.Float32BufferAttribute(archStyle, 4));
    geometry.setAttribute('aAnchorDir', new THREE.Float32BufferAttribute(anchorDirs, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    return { geometry, curves };
}
/**
 * Particules fines de plasma 3D :
 * - Condensations incandescentes (pluie coronale) suivant exactement les boucles magnétiques
 * - Délicates étincelles / grains de vent solaire s'échappant dans la couronne
 */
function buildSolarPlasmaParticles(curves, quality) {
    const rainCount = quality === 'ultra' ? 560 : quality === 'balanced' ? 380 : 200;
    const windCount = quality === 'ultra' ? 280 : quality === 'balanced' ? 180 : 100;
    const total = rainCount + windCount;
    const positions = new Float32Array(total * 3);
    const p0Arr = new Float32Array(total * 3);
    const p1Arr = new Float32Array(total * 3);
    const p2Arr = new Float32Array(total * 3);
    const metaArr = new Float32Array(total * 4); // phase, speed, size, kind (0=rain, 1=wind)
    const slotArr = new Float32Array(total);
    const rand = seededRand(9090);
    for (let i = 0; i < rainCount; i++) {
        const c = curves[i % curves.length];
        const jitter = 0.018;
        const jx = (rand() - 0.5) * jitter;
        const jy = (rand() - 0.5) * jitter;
        const jz = (rand() - 0.5) * jitter;
        p0Arr[i * 3] = c.p0.x;
        p0Arr[i * 3 + 1] = c.p0.y;
        p0Arr[i * 3 + 2] = c.p0.z;
        p1Arr[i * 3] = c.p1.x + jx * 2.4;
        p1Arr[i * 3 + 1] = c.p1.y + jy * 2.4;
        p1Arr[i * 3 + 2] = c.p1.z + jz * 2.4;
        p2Arr[i * 3] = c.p2.x;
        p2Arr[i * 3 + 1] = c.p2.y;
        p2Arr[i * 3 + 2] = c.p2.z;
        positions[i * 3] = c.p1.x;
        positions[i * 3 + 1] = c.p1.y;
        positions[i * 3 + 2] = c.p1.z;
        const dir = rand() > 0.5 ? 1 : -1;
        metaArr[i * 4] = rand(); // phase initiale [0..1]
        metaArr[i * 4 + 1] = dir * (0.06 + rand() * 0.14) * (0.7 + c.speed);
        metaArr[i * 4 + 2] = 0.8 + rand() * 2.1; // taille relative
        metaArr[i * 4 + 3] = 0.0; // pluie coronale
        slotArr[i] = c.eruptiveSlot;
    }
    for (let k = 0; k < windCount; k++) {
        const i = rainCount + k;
        // Biais doux vers les latitudes basses/moyennes (vent solaire équatorial & jets)
        const u = rand() * 2 - 1;
        const lat = Math.asin(u * (0.45 + 0.55 * rand()));
        const lon = rand() * Math.PI * 2;
        const cl = Math.cos(lat);
        const dir = new THREE.Vector3(cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon));
        // Légère courbure spirale de Parker
        const tangent = new THREE.Vector3(-Math.cos(lon), (rand() - 0.5) * 0.2, Math.sin(lon));
        const reach = 1.65 + rand() * 1.45;
        const p0 = dir.clone().multiplyScalar(1.015);
        const p1 = dir
            .clone()
            .multiplyScalar(1.0 + (reach - 1.0) * 0.45)
            .addScaledVector(tangent, 0.12 * (rand() - 0.3));
        const p2 = dir
            .clone()
            .multiplyScalar(reach)
            .addScaledVector(tangent, 0.28 * (rand() - 0.2));
        p0Arr[i * 3] = p0.x;
        p0Arr[i * 3 + 1] = p0.y;
        p0Arr[i * 3 + 2] = p0.z;
        p1Arr[i * 3] = p1.x;
        p1Arr[i * 3 + 1] = p1.y;
        p1Arr[i * 3 + 2] = p1.z;
        p2Arr[i * 3] = p2.x;
        p2Arr[i * 3 + 1] = p2.y;
        p2Arr[i * 3 + 2] = p2.z;
        positions[i * 3] = p1.x;
        positions[i * 3 + 1] = p1.y;
        positions[i * 3 + 2] = p1.z;
        metaArr[i * 4] = rand();
        metaArr[i * 4 + 1] = 0.035 + rand() * 0.085;
        metaArr[i * 4 + 2] = 0.65 + rand() * 1.65;
        metaArr[i * 4 + 3] = 1.0; // vent solaire
        slotArr[i] = k % 3 === 0 ? 0 : -1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aP0', new THREE.BufferAttribute(p0Arr, 3));
    geo.setAttribute('aP1', new THREE.BufferAttribute(p1Arr, 3));
    geo.setAttribute('aP2', new THREE.BufferAttribute(p2Arr, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(metaArr, 4));
    geo.setAttribute('aSlot', new THREE.BufferAttribute(slotArr, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 3.6);
    return geo;
}
/**
 * Dôme d'étoiles lointaines réalistes (classes spectrales B/A/F/G/K/M très subtiles),
 * calibrées pour rester discrètes afin que le Soleil domine entièrement la scène.
 */

// ── interiorGeometry ──
function makeRand(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/**
 * Calcule un point (x,y,z) dans le repère `cutGroup` à partir d'une paroi (0=gauche, 1=droite, 2=plancher),
 * d'un rayon `r` et d'un angle normalisé `s ∈ [0, 1]`.
 */
function wallPoint(wallId, r, s, normalOffset = 0) {
    if (wallId === 0) {
        // Mur méridien gauche : lon = -CUT_HALF_ANGLE, lat : 0 -> +PI/2
        const lat = s * (Math.PI * 0.5);
        const cl = Math.cos(lat);
        const lon = -CUT_HALF_ANGLE_RAD;
        return new THREE.Vector3(r * cl * Math.sin(lon) + CUT_NA_X * normalOffset, r * Math.sin(lat), r * cl * Math.cos(lon) + CUT_NA_Z * normalOffset);
    }
    if (wallId === 1) {
        // Mur méridien droit : lon = +CUT_HALF_ANGLE, lat : 0 -> +PI/2
        const lat = s * (Math.PI * 0.5);
        const cl = Math.cos(lat);
        const lon = CUT_HALF_ANGLE_RAD;
        return new THREE.Vector3(r * cl * Math.sin(lon) + CUT_NB_X * normalOffset, r * Math.sin(lat), r * cl * Math.cos(lon) + CUT_NB_Z * normalOffset);
    }
    // Plancher équatorial : y = 0, lon : -CUT_HALF_ANGLE -> +CUT_HALF_ANGLE
    const lon = (s * 2 - 1) * CUT_HALF_ANGLE_RAD;
    return new THREE.Vector3(r * Math.sin(lon), normalOffset, r * Math.cos(lon));
}
function wallNormal(wallId) {
    if (wallId === 0)
        return new THREE.Vector3(CUT_NA_X, 0, CUT_NA_Z).normalize();
    if (wallId === 1)
        return new THREE.Vector3(CUT_NB_X, 0, CUT_NB_Z).normalize();
    return new THREE.Vector3(0, 1, 0);
}
/**
 * Construit les 3 faces planes internes de la coupe en octant (1 seul draw call).
 * `invertFacing = false` : parois de la cavité du Soleil (normales vers la cavité).
 * `invertFacing = true`  : parois internes du quartier détaché (normales vers l'extérieur du bloc).
 */
function buildCutWallsGeometry(quality, invertFacing = false) {
    const radSegs = quality === 'ultra' ? 40 : quality === 'balanced' ? 30 : 22;
    const angSegs = quality === 'ultra' ? 60 : quality === 'balanced' ? 44 : 32;
    const rMin = R_CORE * 0.92; // S'enfonce légèrement sous le cœur sphérique 3D : zéro fissure !
    const rMax = invertFacing ? R_SURFACE * 1.0006 : R_SURFACE * 0.9997;
    const positions = [];
    const normals = [];
    const wallCoords = []; // r, s, wallId, seamDist
    const indices = [];
    let vBase = 0;
    const walls = [0, 1, 2];
    for (const w of walls) {
        const n = wallNormal(w);
        if (invertFacing)
            n.negate();
        // Détermine l'enroulement exact CCW pour que la normale géométrique coïncide avec `n`
        const p00 = wallPoint(w, 0.5, 0.4);
        const p10 = wallPoint(w, 0.6, 0.4);
        const p01 = wallPoint(w, 0.5, 0.5);
        const triN = new THREE.Vector3()
            .subVectors(p10, p00)
            .cross(new THREE.Vector3().subVectors(p01, p00));
        const flipWinding = triN.dot(n) < 0;
        for (let ir = 0; ir <= radSegs; ir++) {
            const fr = ir / radSegs;
            // Densité radiale légèrement plus fine dans la zone convective & la tachocline
            const r = rMin + (rMax - rMin) * fr;
            for (let ia = 0; ia <= angSegs; ia++) {
                const s = ia / angSegs;
                const p = wallPoint(w, r, s, 0);
                positions.push(p.x, p.y, p.z);
                normals.push(n.x, n.y, n.z);
                // Distance euclidienne approximative à la plus proche arête entre 2 parois
                const span = w === 2 ? CUT_HALF_ANGLE_RAD * 2 : Math.PI * 0.5;
                const dEdge = Math.min(s, 1 - s) * span * r;
                wallCoords.push(r, s, w, dEdge);
            }
        }
        const row = angSegs + 1;
        for (let ir = 0; ir < radSegs; ir++) {
            for (let ia = 0; ia < angSegs; ia++) {
                const a = vBase + ir * row + ia;
                const b = a + row;
                const c = a + 1;
                const d = b + 1;
                if (!flipWinding) {
                    indices.push(a, b, c, b, d, c);
                }
                else {
                    indices.push(a, c, b, b, c, d);
                }
            }
        }
        vBase += (radSegs + 1) * (angSegs + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('aWallCoord', new THREE.Float32BufferAttribute(wallCoords, 4));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
}
/**
 * Calotte sphérique du quartier détaché (lon ∈ [-52°, +52°], lat ∈ [0°, +90°], r = 1.0008).
 * Rendue avec exactement le même shader photosphérique synchronisé pendant l'ouverture/fermeture.
 */
function buildDetachedWedgeSurfaceGeometry(quality) {
    const latSegs = quality === 'ultra' ? 48 : quality === 'balanced' ? 36 : 26;
    const lonSegs = quality === 'ultra' ? 56 : quality === 'balanced' ? 42 : 30;
    const radius = R_SURFACE * 1.0008;
    const positions = [];
    const normals = [];
    const indices = [];
    for (let ilat = 0; ilat <= latSegs; ilat++) {
        const lat = (ilat / latSegs) * (Math.PI * 0.5);
        const cl = Math.cos(lat);
        const sl = Math.sin(lat);
        for (let ilon = 0; ilon <= lonSegs; ilon++) {
            const u = ilon / lonSegs;
            const lon = (u * 2 - 1) * CUT_HALF_ANGLE_RAD;
            const nx = cl * Math.sin(lon);
            const ny = sl;
            const nz = cl * Math.cos(lon);
            positions.push(nx * radius, ny * radius, nz * radius);
            normals.push(nx, ny, nz);
        }
    }
    const row = lonSegs + 1;
    for (let ilat = 0; ilat < latSegs; ilat++) {
        for (let ilon = 0; ilon < lonSegs; ilon++) {
            const a = ilat * row + ilon;
            const b = a + 1;
            const c = a + row;
            const d = c + 1;
            // CCW vu de l'extérieur (+Z/+Y)
            indices.push(a, b, c, b, d, c);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
}
/**
 * Sphère 3D du cœur thermonucléaire en relief au creux de l'octant (et son aura).
 * Restreinte à la calotte de l'octant (+ très légère marge de recouvrement) pour ne
 * jamais traverser l'arrière des parois.
 */
function buildCoreCapGeometry(radius, quality, marginRad = 0.04) {
    const latSegs = quality === 'ultra' ? 36 : 26;
    const lonSegs = quality === 'ultra' ? 42 : 30;
    const halfLon = CUT_HALF_ANGLE_RAD + marginRad;
    const minLat = -marginRad;
    const positions = [];
    const normals = [];
    const indices = [];
    for (let ilat = 0; ilat <= latSegs; ilat++) {
        const lat = minLat + (ilat / latSegs) * (Math.PI * 0.5 - minLat);
        const cl = Math.cos(lat);
        const sl = Math.sin(lat);
        for (let ilon = 0; ilon <= lonSegs; ilon++) {
            const lon = ((ilon / lonSegs) * 2 - 1) * halfLon;
            const nx = cl * Math.sin(lon);
            const ny = sl;
            const nz = cl * Math.cos(lon);
            positions.push(nx * radius, ny * radius, nz * radius);
            normals.push(nx, ny, nz);
        }
    }
    const row = lonSegs + 1;
    for (let ilat = 0; ilat < latSegs; ilat++) {
        for (let ilon = 0; ilon < lonSegs; ilon++) {
            const a = ilat * row + ilon;
            const b = a + 1;
            const c = a + row;
            const d = c + 1;
            indices.push(a, b, c, b, d, c);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
}
/**
 * Particules de fusion thermonucléaire (paires de protons convergents -> flash H→He -> photon gamma)
 * réparties en volume juste autour de la surface du cœur 3D dans l'octant.
 */
function buildCoreFusionParticles(quality) {
    const events = quality === 'ultra' ? 54 : quality === 'balanced' ? 38 : 24;
    // 4 particules par réaction : proton A, proton B, flash central He, photon gamma sortant
    const total = events * 4;
    const positions = new Float32Array(total * 3);
    const centers = new Float32Array(total * 3);
    const offsets = new Float32Array(total * 3);
    const meta = new Float32Array(total * 4); // phase, speed, role (0=pA,1=pB,2=flash,3=gamma), size
    const rand = makeRand(314159);
    for (let e = 0; e < events; e++) {
        // Direction aléatoire bien à l'intérieur de l'octant visible
        const lon = (rand() * 2 - 1) * (CUT_HALF_ANGLE_RAD * 0.86);
        const uLat = 0.08 + rand() * 0.86;
        const lat = Math.asin(uLat);
        const cl = Math.cos(lat);
        const dir = new THREE.Vector3(cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)).normalize();
        const rCenter = R_CORE + 0.010 + rand() * 0.022;
        const center = dir.clone().multiplyScalar(rCenter);
        // Vecteur tangent aléatoire d'approche des deux protons
        const upRef = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const t1 = new THREE.Vector3().crossVectors(dir, upRef).normalize();
        const t2 = new THREE.Vector3().crossVectors(dir, t1).normalize();
        const ang = rand() * Math.PI * 2;
        const approach = t1
            .clone()
            .multiplyScalar(Math.cos(ang))
            .addScaledVector(t2, Math.sin(ang))
            .multiplyScalar(0.036 + rand() * 0.028);
        // Direction d'éjection du photon gamma (biaisée vers l'extérieur)
        const eject = dir
            .clone()
            .multiplyScalar(0.095 + rand() * 0.065)
            .addScaledVector(t1, (rand() - 0.5) * 0.05)
            .addScaledVector(t2, (rand() - 0.5) * 0.05);
        const phase = rand();
        const speed = 0.36 + rand() * 0.34;
        const baseSize = 0.85 + rand() * 0.6;
        const roles = [
            { off: approach.clone().multiplyScalar(1.25), role: 0, sz: baseSize * 2.9 },
            { off: approach.clone().multiplyScalar(-1.25), role: 1, sz: baseSize * 2.9 },
            { off: new THREE.Vector3(0, 0, 0), role: 2, sz: baseSize * 7.2 },
            { off: eject.clone().multiplyScalar(1.18), role: 3, sz: baseSize * 3.1 },
        ];
        for (let k = 0; k < 4; k++) {
            const idx = e * 4 + k;
            positions[idx * 3] = center.x;
            positions[idx * 3 + 1] = center.y;
            positions[idx * 3 + 2] = center.z;
            centers[idx * 3] = center.x;
            centers[idx * 3 + 1] = center.y;
            centers[idx * 3 + 2] = center.z;
            offsets[idx * 3] = roles[k].off.x;
            offsets[idx * 3 + 1] = roles[k].off.y;
            offsets[idx * 3 + 2] = roles[k].off.z;
            meta[idx * 4] = phase;
            meta[idx * 4 + 1] = speed;
            meta[idx * 4 + 2] = roles[k].role;
            meta[idx * 4 + 3] = roles[k].sz;
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aCenter', new THREE.BufferAttribute(centers, 3));
    geo.setAttribute('aOffset', new THREE.BufferAttribute(offsets, 3));
    geo.setAttribute('aMeta', new THREE.BufferAttribute(meta, 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 0.55);
    return geo;
}
/**
 * Simule de vraies marches aléatoires de photons (absorption / réémission en zigzag)
 * rendues en RUBANS 3D TRIANGULÉS anti-aliasés (lisibles sur tous les écrans Android DPR 2×/3×,
 * contrairement à gl.LINES limité à 1 px en WebGL2).
 */
function buildRadiativePhotonWalks(quality) {
    const walksPerWall = quality === 'ultra' ? 10 : quality === 'balanced' ? 7 : 5;
    const maxSteps = quality === 'ultra' ? 48 : quality === 'balanced' ? 40 : 30;
    const halfWidth = 0.0058;
    const ribbonPos = [];
    const ribbonMeta = []; // sAlong [0..1], phase, speed, vAcross [-1..+1]
    const ribbonIdx = [];
    let vOff = 0;
    const nodePos = [];
    const nodeMeta = []; // sAlong [0..1], phase, speed, size
    const rand = makeRand(271828);
    const walls = [0, 1, 2];
    for (const w of walls) {
        const spanRad = w === 2 ? CUT_HALF_ANGLE_RAD * 2 : Math.PI * 0.5;
        const wn = wallNormal(w);
        for (let wi = 0; wi < walksPerWall; wi++) {
            const startAng = (0.14 + ((wi + 0.25 + rand() * 0.5) / walksPerWall) * 0.72) * spanRad;
            let r = R_CORE + 0.022 + rand() * 0.018;
            let ang = startAng;
            const pts = [{ r, s: ang / spanRad }];
            for (let st = 0; st < maxSteps; st++) {
                // Direction de réémission isotrope (360°) + léger biais radial sortant
                const iso = rand() * Math.PI * 2;
                const stepLen = 0.028 + rand() * 0.032;
                const dx = Math.cos(ang) * Math.cos(iso) - Math.sin(ang) * Math.sin(iso);
                const dy = Math.sin(ang) * Math.cos(iso) + Math.cos(ang) * Math.sin(iso);
                let px = r * Math.cos(ang) + dx * stepLen + Math.cos(ang) * (stepLen * 0.32);
                let py = r * Math.sin(ang) + dy * stepLen + Math.sin(ang) * (stepLen * 0.32);
                let nr = Math.hypot(px, py);
                let nang = Math.atan2(py, px);
                const marginAng = 0.048 / Math.max(nr, 0.25);
                if (nr < R_CORE + 0.020)
                    nr = R_CORE + 0.028 + rand() * 0.015;
                if (nang < marginAng)
                    nang = marginAng + rand() * 0.05;
                if (nang > spanRad - marginAng)
                    nang = spanRad - marginAng - rand() * 0.05;
                r = Math.min(nr, R_TACHOCLINE - 0.016);
                ang = nang;
                pts.push({ r, s: ang / spanRad });
                if (r >= R_TACHOCLINE - 0.018 && st > maxSteps * 0.55)
                    break;
            }
            const lastR = pts[pts.length - 1].r;
            const targetEnd = R_TACHOCLINE - 0.018 - rand() * 0.04;
            const pull = lastR < targetEnd ? targetEnd - lastR : 0;
            // Vitesses légèrement incommensurables (~15 s de traversée moyenne -> correspond aux Conventions !)
            const phase = rand();
            const speed = 0.052 + rand() * 0.036;
            const segCount = pts.length - 1;
            const worldPts = [];
            for (let i = 0; i < pts.length; i++) {
                const f = i / Math.max(1, segCount);
                const adjR = Math.min(R_TACHOCLINE - 0.015, pts[i].r + pull * Math.pow(f, 1.3));
                pts[i].r = adjR;
                const wp = wallPoint(w, adjR, pts[i].s, 0.0044);
                worldPts.push(wp);
                const np = wallPoint(w, adjR, pts[i].s, 0.0052);
                nodePos.push(np.x, np.y, np.z);
                nodeMeta.push(f, phase, speed, 2.4 + rand() * 2.2);
            }
            // Quad individuel par segment pour des angles de rebond nets et sans repli
            for (let i = 0; i < segCount; i++) {
                const f0 = i / segCount;
                const f1 = (i + 1) / segCount;
                const p0 = worldPts[i];
                const p1 = worldPts[i + 1];
                const seg = new THREE.Vector3().subVectors(p1, p0);
                if (seg.lengthSq() < 1e-7)
                    continue;
                seg.normalize();
                const side = new THREE.Vector3().crossVectors(wn, seg).normalize();
                const a = p0.clone().addScaledVector(side, -halfWidth);
                const b = p0.clone().addScaledVector(side, halfWidth);
                const c = p1.clone().addScaledVector(side, -halfWidth);
                const d = p1.clone().addScaledVector(side, halfWidth);
                ribbonPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
                ribbonMeta.push(f0, phase, speed, -1, f0, phase, speed, 1, f1, phase, speed, -1, f1, phase, speed, 1);
                ribbonIdx.push(vOff, vOff + 1, vOff + 2, vOff + 1, vOff + 3, vOff + 2);
                vOff += 4;
            }
        }
    }
    const linesGeometry = new THREE.BufferGeometry();
    linesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPos, 3));
    linesGeometry.setAttribute('aWalkMeta', new THREE.Float32BufferAttribute(ribbonMeta, 4));
    linesGeometry.setIndex(ribbonIdx);
    linesGeometry.computeBoundingSphere();
    const nodesGeometry = new THREE.BufferGeometry();
    nodesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(nodePos, 3));
    nodesGeometry.setAttribute('aNodeMeta', new THREE.Float32BufferAttribute(nodeMeta, 4));
    nodesGeometry.computeBoundingSphere();
    return { linesGeometry, nodesGeometry };
}
/**
 * Construit de véritables boucles fermées contra-rotatives de Rayleigh-Bénard
 * en RUBANS 3D TRIANGULÉS anti-aliasés (avec têtes en chevron/flèche dans le shader !)
 * synchronisées avec `archWave = -cos(sNorm * 6 * PI)` du shader des parois :
 *  - radialVel > 0 : plasma chaud qui MONTE (or-ivoire ↑)
 *  - radialVel < 0 : plasma refroidi qui REDESCEND (rouge-carmin ↓)
 */
function buildConvectiveFlowStreams(quality) {
    const ribbonPos = [];
    const ribbonMeta = []; // loopT [0..1], phase, speed, radialVel [-1..+1]
    const ribbonV = []; // vAcross [-1..+1]
    const ribbonIdx = [];
    let vOff = 0;
    const seedPos = [];
    const seedMeta = []; // loopT [0..1], phase, speed, radialVel
    const rand = makeRand(161803);
    const walls = [0, 1, 2];
    const pushLoopRibbon = (w, sCenter, sHalfW, rMin, rMax, cwSign, speed, phase, segs, halfWidth, wobbleSeed) => {
        const rMid = (rMin + rMax) * 0.5;
        const rHalf = (rMax - rMin) * 0.5;
        const wn = wallNormal(w);
        const ringPts = [];
        for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2 * cwSign;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            // Super-ellipse organique aplatie contre la photosphère et la tachocline
            const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.72);
            const sy = Math.sign(sa) * Math.pow(Math.abs(sa), 0.74);
            const wob = Math.sin(a * 3.0 + wobbleSeed) * 0.055;
            const flare = 0.86 + 0.24 * (sy * 0.5 + 0.5);
            const s = THREE.MathUtils.clamp(sCenter + sx * sHalfW * flare + wob * sHalfW * 0.35, 0.025, 0.975);
            const r = THREE.MathUtils.clamp(rMid + sy * rHalf + Math.cos(a * 2.0 - wobbleSeed) * rHalf * 0.04, R_TACHOCLINE + 0.015, R_SURFACE - 0.012);
            ringPts.push({ r, s, wp: wallPoint(w, r, s, 0.0052) });
        }
        const ringStart = vOff;
        for (let i = 0; i <= segs; i++) {
            const idx = i % segs;
            const prev = ringPts[(idx - 1 + segs) % segs];
            const curr = ringPts[idx];
            const next = ringPts[(idx + 1) % segs];
            const tangent = new THREE.Vector3().subVectors(next.wp, prev.wp).normalize();
            const side = new THREE.Vector3().crossVectors(wn, tangent).normalize();
            const dr = next.r - prev.r;
            const ds = (next.s - prev.s) * 0.85;
            const radialVel = THREE.MathUtils.clamp(dr / Math.max(Math.hypot(dr, ds), 1e-4), -1, 1);
            const loopT = i / segs;
            const pL = curr.wp.clone().addScaledVector(side, -halfWidth);
            const pR = curr.wp.clone().addScaledVector(side, halfWidth);
            ribbonPos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
            ribbonMeta.push(loopT, phase, speed, radialVel, loopT, phase, speed, radialVel);
            ribbonV.push(-1, 1);
            if (i < segs && i % 2 === 0) {
                const sp = wallPoint(w, curr.r, curr.s, 0.0062);
                seedPos.push(sp.x, sp.y, sp.z);
                seedMeta.push(loopT, phase, speed, radialVel);
            }
        }
        for (let i = 0; i < segs; i++) {
            const a = ringStart + i * 2;
            const b = a + 1;
            const c = a + 2;
            const d = a + 3;
            ribbonIdx.push(a, b, c, b, d, c);
        }
        vOff += (segs + 1) * 2;
    };
    for (const w of walls) {
        // 6 grands rouleaux contra-rotatifs synchronisés avec archWave = -cos(sNorm * 6 * PI)
        const majorCount = 6;
        const margin = 0.04;
        const cellW = (1 - margin * 2) / majorCount;
        const segsMajor = quality === 'eco' ? 28 : 38;
        for (let c = 0; c < majorCount; c++) {
            const sC = margin + (c + 0.5) * cellW;
            const sign = c % 2 === 0 ? 1 : -1;
            // Durée moyenne de boucle ~6,2 s -> correspond exactement aux Conventions !
            const baseSpeed = 0.145 + rand() * 0.038;
            const ph = rand();
            const wob = rand() * 10;
            pushLoopRibbon(w, sC, cellW * 0.43, R_TACHOCLINE + 0.020, R_SURFACE - 0.020, sign, baseSpeed, ph, segsMajor, 0.0095, wob);
            if (quality !== 'eco') {
                pushLoopRibbon(w, sC, cellW * 0.24, R_TACHOCLINE + 0.062, R_SURFACE - 0.060, sign, baseSpeed * 1.16, (ph + 0.5) % 1, 26, 0.0066, wob + 1.4);
            }
        }
        // Petites boucles rapides juste sous la photosphère (raccord granulation !)
        if (quality === 'ultra') {
            const topCount = 10;
            const topW = (1 - margin * 2) / topCount;
            for (let c = 0; c < topCount; c++) {
                const sC = margin + (c + 0.5) * topW;
                const sign = c % 2 === 0 ? -1 : 1;
                pushLoopRibbon(w, sC, topW * 0.39, 0.892 + (rand() - 0.5) * 0.01, R_SURFACE - 0.010, sign, 0.23 + rand() * 0.07, rand(), 22, 0.0052, rand() * 12);
            }
        }
    }
    const linesGeometry = new THREE.BufferGeometry();
    linesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPos, 3));
    linesGeometry.setAttribute('aFlowMeta', new THREE.Float32BufferAttribute(ribbonMeta, 4));
    linesGeometry.setAttribute('aRibbonV', new THREE.Float32BufferAttribute(ribbonV, 1));
    linesGeometry.setIndex(ribbonIdx);
    linesGeometry.computeBoundingSphere();
    const seedsGeometry = new THREE.BufferGeometry();
    seedsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(seedPos, 3));
    seedsGeometry.setAttribute('aSeedMeta', new THREE.Float32BufferAttribute(seedMeta, 4));
    seedsGeometry.computeBoundingSphere();
    return { linesGeometry, seedsGeometry };
}

  return { DEG2RAD, latLonToVec3, ACTIVE_REGIONS, PROMINENCE_ARCHES, CUT_HALF_ANGLE_RAD, CUT_BISECTOR_DEF: null, R_CORE, R_TACHOCLINE,
    INTERIOR_LAYERS, READING_CONVENTIONS, SPECTRAL_MODES, buildProminenceGeometry, buildSolarPlasmaParticles,
    buildCutWallsGeometry, buildDetachedWedgeSurfaceGeometry, buildCoreCapGeometry, buildCoreFusionParticles,
    buildRadiativePhotonWalks, buildConvectiveFlowStreams };
})();

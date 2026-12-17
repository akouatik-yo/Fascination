/* Lumière — Moteur graphique V1 (théâtres dessinés : Contre-jour, Minuit magnétique) — à retirer à l'étape suivante.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('moteurV1', function (interne) {
// ---------------------------------------------------------------------------
// src/retro/fixtures (d'origine) — appareils du moteur V1
// ---------------------------------------------------------------------------
// Profils de projecteurs — inspirés de l'Open Fixture Library (OFL)
// https://open-fixture-library.org/  — données et profils open source (licence CC0 / MIT selon profils)
// Chaque profil est réutilisé dans le catalogue, le mode solo et les deux tableaux.
const PALETTE = [
    { name: 'Blanc chaud', hex: '#ffd9a0' },
    { name: 'Blanc froid', hex: '#eaf2ff' },
    { name: 'Blanc pur', hex: '#ffffff' },
    { name: 'Rouge', hex: '#ff2a2a' },
    { name: 'Orange', hex: '#ff7a1a' },
    { name: 'Ambre', hex: '#ffb020' },
    { name: 'Jaune', hex: '#ffe600' },
    { name: 'Vert', hex: '#2aff5a' },
    { name: 'Cyan', hex: '#00e5ff' },
    { name: 'Bleu', hex: '#2a6bff' },
    { name: 'Violet', hex: '#9b2aff' },
    { name: 'Magenta', hex: '#ff2ad4' },
    { name: 'Rose', hex: '#ff6b9d' },
    { name: 'UV Violet', hex: '#7a2aff' },
];
const GOBOS = ['Aucun', 'Points', 'Étoile', 'Anneaux', 'Lignes', 'Grille', 'Fleur', 'Rayons'];
const PROFILES = [
    // ---------- FIXE ----------
    { id: 'par-halogen', name: 'PAR Traditionnel', family: 'Fixe', beam: 'par', signature: 'Faisceau moyen, bord assez net, teinte chaude halogène.', description: 'Le PAR 64 halogène : faisceau concentré, lampe 1000W, parfait pour les découpes franches et les couleurs saturées.', ofl: 'OFL Generic · PAR 64 (CP62)', defaultColor: '#ffd9a0', defaultZoom: 0.35, controls: ['Orientation', 'Intensité', 'Couleur', 'Zoom'], spread: 0.38, length: 620 },
    { id: 'par-led', name: 'PAR LED', family: 'Fixe', beam: 'par', signature: 'Même forme que le PAR, mais couleurs LED vives et fondu doux.', description: 'PAR LED RGBW : mélange de couleurs, gradation sans à-coups, idéal pour les washes colorés de scène.', ofl: 'OFL Generic · LED PAR 64 RGBW', defaultColor: '#ff2ad4', defaultZoom: 0.5, controls: ['Orientation', 'Intensité', 'Couleur', 'Zoom', 'Strobe lent'], spread: 0.46, length: 620 },
    { id: 'pc', name: 'PC — Plan Convexe', family: 'Fixe', beam: 'pc', signature: 'Faisceau large et très doux, sans ombre portée nette.', description: 'Le PC diffuse une lumière uniforme, bord flou, utilisé pour éclairer les visages et les décors en douceur.', ofl: 'OFL Generic · PC 1000W', defaultColor: '#fff1d6', defaultZoom: 0.75, controls: ['Orientation', 'Intensité', 'Couleur', 'Zoom'], spread: 0.62, length: 560 },
    { id: 'fresnel', name: 'Fresnel', family: 'Fixe', beam: 'fresnel', signature: 'Très large, bord extrêmement doux, halo chaud.', description: 'Lentille de Fresnel : le faisceau s\'élargit en tournant le zoom, bord progressif, lumière de théâtre classique.', ofl: 'OFL Generic · Fresnel 500W', defaultColor: '#ffdf9e', defaultZoom: 0.85, controls: ['Orientation', 'Intensité', 'Couleur', 'Zoom'], spread: 0.78, length: 540 },
    { id: 'decoupe', name: 'Découpe / Profile', family: 'Fixe', beam: 'profile', signature: 'Forme précise : rectangle, cercle ou trapèze net.', description: 'Projecteur à découpes : on dessine la forme projetée au sol, bords durs, iris et gobo pour les motifs.', ofl: 'OFL Generic · Profile 575W', defaultColor: '#eaf2ff', defaultZoom: 0.4, controls: ['Orientation', 'Intensité', 'Couleur', 'Zoom', 'Iris', 'Gobo', 'Rotation gobo'], spread: 0.34, length: 640 },
    { id: 'poursuite', name: 'Poursuite — Followspot', family: 'Fixe', beam: 'follow', signature: 'Suit la silhouette, faisceau serré et lumineux.', description: 'La poursuite suit l\'artiste : faisceau étroit, bord net, iris pour resserrer sur le visage.', ofl: 'OFL Generic · Followspot 1200W', defaultColor: '#ffffff', defaultZoom: 0.18, controls: ['Suivi', 'Intensité', 'Couleur', 'Zoom', 'Iris'], spread: 0.16, length: 700 },
    { id: 'flood', name: 'Projecteur Diffus / Flood', family: 'Fixe', beam: 'flood', signature: 'Nappe très large, sans faisceau visible, éclaire le mur.', description: 'Flood : il ne crée pas de faisceau, il baigne une surface. Parfait pour les fonds et les ambiances.', ofl: 'OFL Generic · Flood 500W', defaultColor: '#2a6bff', defaultZoom: 1, controls: ['Orientation', 'Intensité', 'Couleur'], spread: 1.1, length: 480 },
    { id: 'cyclorama', name: 'Cyclorama', family: 'Fixe', beam: 'cyclo', signature: 'Dégradé vertical sur le fond de scène.', description: 'Le cyclo éclaire le fond de scène en dégradé, du sol au ciel, pour créer des ciels colorés.', ofl: 'OFL Generic · Cyclorama 1000W', defaultColor: '#7a2aff', defaultZoom: 1, controls: ['Intensité', 'Couleur', 'Fondu'], spread: 1.2, length: 500 },
    { id: 'rampe', name: 'Rampe de lumière / Batten', family: 'Fixe', beam: 'rampe', signature: 'Rangée de petites sources au sol, lumière montante.', description: 'La rampe (footlights) éclaire les visages par le bas, effet théâtre, chaque cellule peut changer de couleur.', ofl: 'OFL Generic · Batten 8-cell', defaultColor: '#ffb020', defaultZoom: 0.9, controls: ['Intensité', 'Couleur', 'Chase', 'Vitesse'], spread: 0.9, length: 420 },
    // ---------- MOTORISÉ ----------
    { id: 'lyre-beam', name: 'Lyre Beam', family: 'Motorisé', beam: 'beam', signature: 'Faisceau ultra-serré, trait de lumière dans l\'air.', description: 'Beam : le faisceau le plus fin et le plus long. Il dessine dans l\'espace, se croise, traverse la brume.', ofl: 'OFL Generic · Moving Beam 230W', defaultColor: '#00e5ff', defaultZoom: 0.06, controls: ['Pan', 'Tilt', 'Intensité', 'Couleur', 'Prisme', 'Strobe'], spread: 0.07, length: 780 },
    { id: 'lyre-spot', name: 'Lyre Spot', family: 'Motorisé', beam: 'spot', signature: 'Spot motorisé avec gobo projeté au sol.', description: 'Spot : zoom, iris, gobo rotatif et prisme. Le motif projeté tourne et se déforme sur la scène.', ofl: 'OFL Generic · Moving Spot 350W', defaultColor: '#ff2ad4', defaultZoom: 0.3, controls: ['Pan', 'Tilt', 'Intensité', 'Couleur', 'Zoom', 'Iris', 'Gobo', 'Rotation gobo', 'Prisme'], spread: 0.28, length: 680 },
    { id: 'lyre-wash', name: 'Lyre Wash', family: 'Motorisé', beam: 'wash', signature: 'Large, doux, colore une zone entière.', description: 'Wash : grand angle, bord flou, il peint la scène et le public. Zoom large, couleurs profondes.', ofl: 'OFL Generic · Moving Wash 700W', defaultColor: '#9b2aff', defaultZoom: 0.9, controls: ['Pan', 'Tilt', 'Intensité', 'Couleur', 'Zoom'], spread: 0.72, length: 560 },
    { id: 'lyre-profile', name: 'Lyre Profile', family: 'Motorisé', beam: 'profile', signature: 'Forme motorisée précise, découpes animées.', description: 'Profile motorisé : on projette un rectangle, un cercle, on anime les découpes comme un cadre vivant.', ofl: 'OFL Generic · Moving Profile 750W', defaultColor: '#eaf2ff', defaultZoom: 0.35, controls: ['Pan', 'Tilt', 'Intensité', 'Couleur', 'Zoom', 'Iris', 'Gobo', 'Rotation', 'Prisme'], spread: 0.32, length: 660 },
    { id: 'lyre-hybride', name: 'Lyre Hybride', family: 'Motorisé', beam: 'beam', signature: 'Beam + Spot + Wash en un seul appareil.', description: 'Hybride : il change de personnalité — faisceau fin, spot avec gobo, ou wash large — selon le moment du show.', ofl: 'OFL Generic · Hybrid 3-in-1', defaultColor: '#ffe600', defaultZoom: 0.25, controls: ['Pan', 'Tilt', 'Intensité', 'Couleur', 'Zoom', 'Iris', 'Gobo', 'Prisme', 'Mode'], spread: 0.24, length: 720 },
    { id: 'scanner-mirror', name: 'Scanner à miroir mobile', family: 'Motorisé', beam: 'scanner', signature: 'Miroir qui balaye vite, faisceau qui fouette.', description: 'Scanner : une tête fixe, un miroir mobile très rapide. Le faisceau balaie la piste en allers-retours.', ofl: 'OFL Generic · Scanner Mirror', defaultColor: '#2aff5a', defaultZoom: 0.2, controls: ['Miroir (Pan rapide)', 'Intensité', 'Couleur', 'Zoom', 'Vitesse'], spread: 0.18, length: 700 },
    { id: 'scanner-barrel', name: 'Scanner à rouleau', family: 'Motorisé', beam: 'barrel', signature: 'Barillet rotatif, éventail qui tourne.', description: 'Barrel scanner : le barillet tourne, le faisceau décrit un éventail continu, effet disco des années 90.', ofl: 'OFL Generic · Barrel Scanner', defaultColor: '#ff7a1a', defaultZoom: 0.35, controls: ['Rotation barillet', 'Intensité', 'Couleur', 'Vitesse'], spread: 0.4, length: 620 },
    // ---------- EFFETS ----------
    { id: 'strobe', name: 'Stroboscope', family: 'Effets', beam: 'strobe', signature: 'Flash blanc bref et violent, sur commande dédiée.', description: 'Strobe : flash instantané. Désactivé par défaut pour protéger les yeux. À activer en connaissance de cause.', ofl: 'OFL Generic · Strobe 1500W', defaultColor: '#ffffff', defaultZoom: 1, controls: ['Intensité', 'Fréquence', 'Durée flash'], spread: 1.0, length: 600 },
    { id: 'blinder', name: 'Blinder — Aveuglant', family: 'Effets', beam: 'blinder', signature: 'Mur de lumière blanche face au public.', description: 'Blinder : 4 lampes qui aveuglent le public, effet de rupture et de finale. Très intense, bords nets.', ofl: 'OFL Generic · Blinder 4-lite', defaultColor: '#ffffff', defaultZoom: 0.55, controls: ['Intensité', 'Couleur', 'Flash'], spread: 0.5, length: 580 },
    { id: 'led-bar', name: 'Barres LED', family: 'Effets', beam: 'ledbar', signature: 'Barre segmentée, chase coloré.', description: 'Barres LED : chaque segment change de couleur, vagues et chases qui courent le long de la barre.', ofl: 'OFL Generic · LED Bar 10-cell', defaultColor: '#00e5ff', defaultZoom: 0.5, controls: ['Intensité', 'Couleur', 'Mode chase', 'Vitesse', 'Pixels individuels'], spread: 0.6, length: 400 },
    { id: 'led-tube', name: 'Tubes LED', family: 'Effets', beam: 'ledtube', signature: 'Tube vertical qui pulse sur le beat.', description: 'Tubes LED : néons verticaux, pulsation sur le rythme, dégradés de couleur.', ofl: 'OFL Generic · LED Tube RGB', defaultColor: '#ff2ad4', defaultZoom: 0.5, controls: ['Intensité', 'Couleur', 'Pulse beat', 'Vitesse'], spread: 0.5, length: 380 },
    { id: 'pixel-matrix', name: 'Matrice de pixels', family: 'Effets', beam: 'pixel', signature: 'Grille de points, chaque pixel est une commande.', description: 'Matrice LED : 16×9 pixels adressables, on dessine des vagues, des textes, des formes animées.', ofl: 'OFL Generic · Pixel Matrix 16×9', defaultColor: '#2a6bff', defaultZoom: 0.5, controls: ['Intensité', 'Palette', 'Mode animation', 'Vitesse', 'Pixels individuels'], spread: 0.5, length: 400 },
    { id: 'mirror-ball', name: 'Boule à facettes', family: 'Effets', beam: 'mirrorball', signature: 'Des centaines de points qui tournent dans la pièce.', description: 'Boule à facettes : un projecteur la frappe, elle distribue des points lumineux qui tournent sur les murs et le sol.', ofl: '— (effet optique, pas DMX)', defaultColor: '#ffffff', defaultZoom: 0.5, controls: ['Intensité', 'Couleur', 'Vitesse rotation', 'Nombre de points'], spread: 0.5, length: 500 },
    { id: 'multi-beam', name: 'Effets à faisceaux multiples', family: 'Effets', beam: 'multibeam', signature: 'Derby / Moonflower : éventail de petits faisceaux.', description: 'Multi-beam : un seul appareil projette 8 à 16 petits faisceaux qui s\'ouvrent comme une fleur.', ofl: 'OFL Generic · Derby Effect', defaultColor: '#ffe600', defaultZoom: 0.4, controls: ['Intensité', 'Couleur', 'Ouverture', 'Vitesse', 'Mode'], spread: 0.7, length: 560 },
    { id: 'uv', name: 'Lumière noire UV', family: 'Effets', beam: 'uv', signature: 'Violet invisible, les blancs fluo rescents.', description: 'UV : la lumière noire ne se voit presque pas, mais les vêtements blancs et fluo s\'illuminent.', ofl: 'OFL Generic · UV Flood', defaultColor: '#7a2aff', defaultZoom: 1, controls: ['Intensité', 'Pulse'], spread: 1.0, length: 520 },
    { id: 'laser', name: 'Laser simulé', family: 'Effets', beam: 'laser', signature: 'Lignes fines qui scannent et dessinent.', description: 'Laser simulé en 2D : lignes fines, balayage, figures géométriques, points dans la brume.', ofl: 'OFL Generic · Laser 500mW RGB', defaultColor: '#2aff5a', defaultZoom: 0.05, controls: ['Intensité', 'Couleur', 'Mode scan', 'Vitesse', 'Nombre de lignes'], spread: 0.05, length: 760 },
];
const profileById = (id) => PROFILES.find(p => p.id === id) || PROFILES[0];

// ---------------------------------------------------------------------------
// src/retro/engine (d'origine) — moteur de dessin V1 (silhouettes et faisceaux dessinés)
// ---------------------------------------------------------------------------
function hexRgb(hex) {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex, a) {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}
function mixHex(a, b, t) {
    const [r1, g1, b1] = hexRgb(a);
    const [r2, g2, b2] = hexRgb(b);
    return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
}
function beamEnd(x, y, angle, length, floorY) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    let dist = length;
    let ex = x + dx * length, ey = y + dy * length;
    if (dy > 0.08 && ey > floorY) {
        dist = (floorY - y) / dy;
        ex = x + dx * dist;
        ey = floorY;
    }
    if (ex < 0) {
        const t = (0 - x) / dx;
        if (t > 0 && t < dist) {
            dist = t;
            ex = 0;
            ey = y + dy * dist;
        }
    }
    if (ex > 1000) {
        const t = (1000 - x) / dx;
        if (t > 0 && t < dist) {
            dist = t;
            ex = 1000;
            ey = y + dy * dist;
        }
    }
    return { ex, ey, dist };
}
function drawGobo(ctx, cx, cy, r, gobo, rot, color, alpha) {
    if (!gobo || gobo === 'Aucun')
        return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = rgba(color, alpha);
    ctx.strokeStyle = rgba(color, alpha);
    const R = r * 0.85;
    if (gobo === 'Points') {
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, R * 0.16, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.18, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (gobo === 'Étoile') {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
            const rad = i % 2 === 0 ? R : R * 0.45;
            const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
    }
    else if (gobo === 'Anneaux') {
        for (let i = 3; i >= 1; i--) {
            ctx.lineWidth = R * 0.14;
            ctx.beginPath();
            ctx.arc(0, 0, R * i / 3.2, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    else if (gobo === 'Lignes') {
        ctx.lineWidth = R * 0.12;
        for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(-R, i * R * 0.35);
            ctx.lineTo(R, i * R * 0.35);
            ctx.stroke();
        }
    }
    else if (gobo === 'Grille') {
        ctx.lineWidth = R * 0.08;
        for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(i * R * 0.4, -R);
            ctx.lineTo(i * R * 0.4, R);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-R, i * R * 0.4);
            ctx.lineTo(R, i * R * 0.4);
            ctx.stroke();
        }
    }
    else if (gobo === 'Fleur') {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.32, R * 0.18, a, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    else if (gobo === 'Rayons') {
        ctx.lineWidth = R * 0.1;
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
            ctx.stroke();
        }
    }
    ctx.restore();
}
function drawCone(ctx, inst, opts, angleOverride, alphaMul = 1) {
    const { profile, x, y, intensity, color } = inst;
    if (intensity <= 0.01)
        return;
    const angle = angleOverride ?? inst.angle;
    const isBeam = profile.beam === 'beam' || profile.beam === 'laser';
    const isWash = profile.beam === 'wash' || profile.beam === 'fresnel' || profile.beam === 'pc' || profile.beam === 'flood';
    const zoom = inst.zoom;
    let spread = profile.spread * (0.45 + zoom * 1.5) * (1 - inst.iris * 0.55);
    if (isBeam)
        spread = profile.spread * (0.6 + zoom * 0.9) * (1 - inst.iris * 0.4);
    if (profile.beam === 'follow')
        spread = profile.spread * (0.7 + zoom * 0.8);
    spread = Math.max(0.02, spread);
    const { ex, ey, dist } = beamEnd(x, y, angle, profile.length, opts.floorY);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const px = -dy, py = dx;
    const haze = opts.haze;
    const alphaScale = (0.22 + haze * 1.05) * intensity * alphaMul;
    const layers = isBeam
        ? [{ m: 1, a: 0.35 }, { m: 0.55, a: 0.55 }, { m: 0.28, a: 0.85 }]
        : isWash
            ? [{ m: 1, a: 0.10 }, { m: 0.7, a: 0.16 }, { m: 0.4, a: 0.22 }]
            : [{ m: 1, a: 0.16 }, { m: 0.68, a: 0.26 }, { m: 0.38, a: 0.38 }];
    for (const L of layers) {
        const half = dist * Math.tan((spread * L.m) / 2);
        const bx1 = ex + px * half, by1 = ey + py * half;
        const bx2 = ex - px * half, by2 = ey - py * half;
        const grad = ctx.createLinearGradient(x, y, ex, ey);
        grad.addColorStop(0, rgba(color, L.a * alphaScale * 1.6));
        grad.addColorStop(0.35, rgba(color, L.a * alphaScale));
        grad.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(bx1, by1);
        ctx.lineTo(bx2, by2);
        ctx.closePath();
        ctx.fill();
    }
    // Core lumineux pour beam / spot
    if (isBeam || profile.beam === 'spot' || profile.beam === 'scanner') {
        ctx.strokeStyle = rgba(color, 0.55 * alphaScale + 0.15 * intensity);
        ctx.lineWidth = isBeam ? 2.2 : 3.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
    }
    // Pool au sol / mur
    const hitFloor = Math.abs(ey - opts.floorY) < 2 && dy > 0.1;
    const poolR = Math.max(8, dist * Math.tan(spread / 2) * 1.25);
    if (hitFloor) {
        const rg = ctx.createRadialGradient(ex, ey, 0, ex, ey, poolR);
        rg.addColorStop(0, rgba(color, 0.55 * intensity * (0.4 + haze * 0.6)));
        rg.addColorStop(0.6, rgba(color, 0.22 * intensity));
        rg.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = rg;
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1, 0.38);
        ctx.beginPath();
        ctx.arc(0, 0, poolR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Gobo / forme projetée
        if (inst.gobo && inst.gobo !== 'Aucun') {
            ctx.save();
            ctx.translate(ex, ey);
            ctx.scale(1, 0.38);
            drawGobo(ctx, 0, 0, poolR * 0.9, inst.gobo, inst.goboRot, color, 0.5 * intensity);
            ctx.restore();
        }
        else if (profile.beam === 'profile') {
            // Découpe : rectangle net
            ctx.save();
            ctx.translate(ex, ey);
            ctx.scale(1, 0.38);
            ctx.rotate(inst.goboRot * 0.3);
            ctx.fillStyle = rgba(color, 0.35 * intensity);
            const w = poolR * 1.1, h = poolR * 0.7;
            ctx.fillRect(-w / 2, -h / 2, w, h);
            ctx.restore();
        }
    }
    else {
        // Impact mur / air : halo à l'extrémité
        const rg = ctx.createRadialGradient(ex, ey, 0, ex, ey, poolR * 0.7);
        rg.addColorStop(0, rgba(color, 0.3 * intensity));
        rg.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(ex, ey, poolR * 0.7, 0, Math.PI * 2);
        ctx.fill();
        if (inst.gobo && inst.gobo !== 'Aucun')
            drawGobo(ctx, ex, ey, poolR * 0.6, inst.gobo, inst.goboRot, color, 0.4 * intensity);
    }
}
function drawFixtureBody(ctx, inst, time) {
    const { profile, x, y, angle, color, intensity } = inst;
    ctx.save();
    const glow = intensity > 0.05;
    if (profile.beam === 'mirrorball') {
        ctx.strokeStyle = 'rgba(200,200,220,0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, y - 18);
        ctx.stroke();
        const r = 20;
        const g = ctx.createRadialGradient(x - 6, y - 6, 2, x, y, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, '#cbd5e1');
        g.addColorStop(1, '#475569');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 0.7;
        for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(x, y, r * (0.3 + i * 0.15), 0, Math.PI * 2);
            ctx.stroke();
        }
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + time * 0.5;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
            ctx.stroke();
        }
        if (glow) {
            ctx.fillStyle = rgba(color, 0.9);
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        return;
    }
    if (profile.beam === 'pixel' || profile.beam === 'ledbar' || profile.beam === 'ledtube') {
        ctx.restore();
        return; // dessinés comme effets
    }
    if (profile.beam === 'cyclo') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x - 30, y - 10, 60, 14);
        ctx.fillStyle = rgba(color, 0.8 * intensity + 0.2);
        ctx.fillRect(x - 26, y - 8, 52, 4);
        ctx.restore();
        return;
    }
    if (profile.beam === 'rampe') {
        for (let i = 0; i < 8; i++) {
            const bx = x - 70 + i * 20;
            ctx.fillStyle = '#111827';
            ctx.beginPath();
            ctx.arc(bx, y, 7, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = rgba(color, 0.4 + intensity * 0.6);
            ctx.beginPath();
            ctx.arc(bx, y - 2, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        return;
    }
    // Corps orienté
    ctx.translate(x, y);
    ctx.rotate(angle);
    const body = '#0f172a';
    const edge = '#334155';
    if (profile.family === 'Motorisé' && profile.beam !== 'scanner' && profile.beam !== 'barrel') {
        // Lyre : base + tête
        ctx.rotate(-angle);
        ctx.fillStyle = body;
        ctx.fillRect(-16, -14, 32, 10);
        ctx.strokeStyle = edge;
        ctx.strokeRect(-16, -14, 32, 10);
        ctx.save();
        ctx.translate(0, 6);
        ctx.rotate(angle - Math.PI / 2);
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = edge;
        ctx.stroke();
        ctx.fillStyle = glow ? color : '#475569';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        if (glow) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 18;
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        ctx.restore();
    }
    else if (profile.beam === 'scanner' || profile.beam === 'barrel') {
        ctx.fillStyle = body;
        ctx.fillRect(-20, -12, 40, 24);
        ctx.strokeStyle = edge;
        ctx.strokeRect(-20, -12, 40, 24);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(14, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = glow ? color : '#64748b';
        ctx.beginPath();
        ctx.arc(14, 0, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (profile.beam === 'strobe' || profile.beam === 'blinder') {
        ctx.fillStyle = body;
        ctx.fillRect(-22, -14, 44, 28);
        ctx.strokeStyle = edge;
        ctx.strokeRect(-22, -14, 44, 28);
        for (let i = 0; i < 4; i++) {
            ctx.fillStyle = glow ? '#ffffff' : '#475569';
            ctx.beginPath();
            ctx.arc(-12 + i * 8, 0, 3.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    else if (profile.beam === 'laser') {
        ctx.fillStyle = body;
        ctx.fillRect(-14, -10, 28, 20);
        ctx.strokeStyle = edge;
        ctx.strokeRect(-14, -10, 28, 20);
        ctx.fillStyle = glow ? color : '#475569';
        ctx.beginPath();
        ctx.arc(10, 0, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    else if (profile.beam === 'uv') {
        ctx.fillStyle = body;
        ctx.fillRect(-18, -10, 36, 20);
        ctx.fillStyle = rgba(color, 0.5 + intensity * 0.5);
        ctx.fillRect(8, -6, 8, 12);
    }
    else {
        // PAR / PC / Fresnel / Découpe / Poursuite / Flood
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.moveTo(-14, -12);
        ctx.lineTo(16, -9);
        ctx.lineTo(16, 9);
        ctx.lineTo(-14, 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = edge;
        ctx.stroke();
        ctx.fillStyle = glow ? color : '#475569';
        ctx.beginPath();
        ctx.ellipse(16, 0, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        if (glow) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 14;
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        // yoke
        ctx.strokeStyle = edge;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-6, -12);
        ctx.lineTo(-6, -18);
        ctx.moveTo(-6, 12);
        ctx.lineTo(-6, 18);
        ctx.stroke();
    }
    ctx.restore();
}
function drawMirrorBallDots(ctx, inst, time, floorY) {
    const { x, y, intensity, color } = inst;
    if (intensity <= 0.02)
        return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = 90;
    for (let i = 0; i < n; i++) {
        const seed = i * 137.5;
        const px = 60 + ((seed * 7 + time * 18 * (1 + (i % 3) * 0.4)) % 880);
        const py = 120 + ((i * 53 + Math.sin(time * 0.7 + i) * 30) % (floorY - 140));
        const tw = (Math.sin(time * 3 + i * 1.7) + 1) / 2;
        const a = tw * 0.75 * intensity;
        const r = 1.2 + tw * 2.2;
        // ligne depuis la boule vers le point (trajectoire)
        ctx.strokeStyle = rgba(color, a * 0.12);
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = rgba(i % 5 === 0 ? '#ffffff' : color, a);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
        if (tw > 0.85) {
            ctx.fillStyle = rgba('#ffffff', a * 0.8);
            ctx.beginPath();
            ctx.arc(px, py, r * 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}
function drawPixelMatrix(ctx, inst, time) {
    const { x, y, intensity, color } = inst;
    if (intensity <= 0.02)
        return;
    const cols = 16, rows = 9, cw = 11, ch = 11;
    const w = cols * cw, h = rows * ch;
    ctx.fillStyle = '#020617';
    ctx.fillRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8);
    ctx.strokeStyle = '#1e293b';
    ctx.strokeRect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8);
    const palette = ['#2a6bff', '#00e5ff', '#ff2ad4', '#ffe600', '#2aff5a', '#ff7a1a'];
    for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
            let v = 0;
            if (inst.mode === 0)
                v = (Math.sin(c * 0.6 + time * 2.2) + Math.cos(r * 0.8 + time * 1.6)) / 2 * 0.5 + 0.5;
            else if (inst.mode === 1)
                v = ((c + r + Math.floor(time * 6)) % 5 === 0) ? 1 : 0.12;
            else if (inst.mode === 2)
                v = Math.max(0, 1 - Math.abs(c - (time * 4 % (cols + 4)) + 2) / 4);
            else
                v = (Math.sin((c + r) * 0.9 - time * 3) + 1) / 2;
            const col = inst.mode === 3 ? palette[(c + r) % palette.length] : color;
            ctx.fillStyle = rgba(col, 0.08 + v * 0.92 * intensity);
            ctx.fillRect(x - w / 2 + c * cw + 1, y - h / 2 + r * ch + 1, cw - 2, ch - 2);
        }
}
function drawLEDBar(ctx, inst, time, vertical = false) {
    const { x, y, intensity, color } = inst;
    if (intensity <= 0.02)
        return;
    const segs = 10;
    const palette = ['#ff2a2a', '#ff7a1a', '#ffe600', '#2aff5a', '#00e5ff', '#2a6bff', '#ff2ad4'];
    for (let i = 0; i < segs; i++) {
        const chase = (Math.sin(i * 0.7 - time * (2 + inst.speed * 4)) + 1) / 2;
        const col = inst.mode === 1 ? palette[i % palette.length] : color;
        const a = 0.15 + chase * 0.85 * intensity;
        ctx.fillStyle = rgba(col, a);
        ctx.shadowColor = col;
        ctx.shadowBlur = 12 * chase * intensity;
        if (vertical)
            ctx.fillRect(x - 6, y - 80 + i * 16, 12, 13);
        else
            ctx.fillRect(x - 100 + i * 20, y - 7, 17, 14);
        ctx.shadowBlur = 0;
    }
    ctx.strokeStyle = '#1e293b';
    ctx.strokeRect(vertical ? x - 6 : x - 100, vertical ? y - 80 : y - 7, vertical ? 12 : 200, vertical ? 160 : 14);
}
function drawLaser(ctx, inst, opts) {
    const { x, y, intensity, color } = inst;
    if (intensity <= 0.02)
        return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lines = 5 + Math.floor(inst.mode);
    for (let i = 0; i < lines; i++) {
        const base = inst.angle + (i - lines / 2) * 0.14;
        const wob = Math.sin(opts.time * (1.5 + inst.speed) + i * 1.3) * 0.18;
        const ang = base + wob;
        const { ex, ey } = beamEnd(x, y, ang, inst.profile.length, opts.floorY);
        ctx.strokeStyle = rgba(i % 2 ? '#ffffff' : color, 0.75 * intensity);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        // points dans la brume
        for (let d = 0.3; d < 1; d += 0.25) {
            ctx.fillStyle = rgba(color, 0.5 * intensity * (1 - d));
            ctx.beginPath();
            ctx.arc(x + (ex - x) * d, y + (ey - y) * d, 1.6, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = rgba(color, 0.9 * intensity);
        ctx.beginPath();
        ctx.arc(ex, ey, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}
function drawMultiBeam(ctx, inst, opts) {
    const { x, y, intensity, color } = inst;
    if (intensity <= 0.02)
        return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = 9;
    const open = 0.35 + inst.zoom * 0.5;
    for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) / ((n - 1) / 2) * open;
        const ang = inst.angle + off + Math.sin(opts.time * inst.speed + i) * 0.03;
        const { ex, ey, dist } = beamEnd(x, y, ang, inst.profile.length * 0.85, opts.floorY);
        const grad = ctx.createLinearGradient(x, y, ex, ey);
        grad.addColorStop(0, rgba(color, 0.5 * intensity));
        grad.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = grad;
        const half = dist * 0.035;
        const px = -Math.sin(ang), py = Math.cos(ang);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(ex + px * half, ey + py * half);
        ctx.lineTo(ex - px * half, ey - py * half);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = rgba(color, 0.6 * intensity);
        ctx.beginPath();
        ctx.arc(ex, ey, 4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}
function drawEffect(ctx, inst, opts) {
    const b = inst.profile.beam;
    if (opts.blackout)
        return;
    if (b === 'mirrorball') {
        drawMirrorBallDots(ctx, inst, opts.time, opts.floorY);
        return;
    }
    if (b === 'pixel') {
        drawPixelMatrix(ctx, inst, opts.time);
        return;
    }
    if (b === 'ledbar') {
        drawLEDBar(ctx, inst, opts.time, false);
        return;
    }
    if (b === 'ledtube') {
        drawLEDBar(ctx, inst, opts.time, true);
        return;
    }
    if (b === 'laser') {
        drawLaser(ctx, inst, opts);
        return;
    }
    if (b === 'multibeam') {
        drawMultiBeam(ctx, inst, opts);
        return;
    }
    if (b === 'cyclo') {
        if (inst.intensity > 0.02) {
            const g = ctx.createLinearGradient(0, 120, 0, opts.floorY);
            g.addColorStop(0, rgba(inst.color, 0.35 * inst.intensity));
            g.addColorStop(1, rgba(inst.color, 0.02));
            ctx.fillStyle = g;
            ctx.fillRect(80, 120, 840, opts.floorY - 120);
        }
        return;
    }
    if (b === 'rampe') {
        if (inst.intensity > 0.02) {
            const g = ctx.createLinearGradient(0, opts.floorY, 0, opts.floorY - 220);
            g.addColorStop(0, rgba(inst.color, 0.4 * inst.intensity));
            g.addColorStop(1, rgba(inst.color, 0));
            ctx.fillStyle = g;
            ctx.fillRect(120, opts.floorY - 220, 760, 220);
        }
        return;
    }
    if (b === 'uv') {
        if (inst.intensity > 0.02) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createRadialGradient(inst.x, inst.y, 0, inst.x, inst.y, 420);
            g.addColorStop(0, rgba(inst.color, 0.18 * inst.intensity));
            g.addColorStop(1, rgba(inst.color, 0));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 1000, 600);
            ctx.restore();
        }
        return;
    }
    if (b === 'strobe') {
        if (!opts.strobeEnabled || inst.intensity <= 0.02)
            return;
        const freq = 2 + inst.speed * 10;
        const phase = (opts.time * freq) % 1;
        if (phase < 0.07) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = `rgba(255,255,255,${0.85 * inst.intensity})`;
            ctx.fillRect(0, 0, 1000, 600);
            ctx.restore();
        }
        return;
    }
    if (b === 'blinder') {
        if (inst.intensity <= 0.02)
            return;
        // flash bref piloté par intensity (pulses dans les shows)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba('#ffffff', 0.25 * inst.intensity);
        ctx.fillRect(0, 0, 1000, 600);
        ctx.restore();
        drawCone(ctx, inst, opts);
        return;
    }
    if (b === 'barrel') {
        // éventail rotatif
        const ang = inst.angle + Math.sin(opts.time * (1 + inst.speed * 3)) * 0.55;
        drawCone(ctx, { ...inst, angle: ang }, opts);
        // deuxième faisceau décalé
        drawCone(ctx, { ...inst, angle: ang + 0.35, intensity: inst.intensity * 0.5 }, opts);
        return;
    }
    // Faisceaux classiques
    if (inst.prism > 0 && (b === 'beam' || b === 'spot' || b === 'profile')) {
        drawCone(ctx, inst, opts);
        drawCone(ctx, { ...inst, angle: inst.angle - 0.14, intensity: inst.intensity * 0.55 }, opts);
        drawCone(ctx, { ...inst, angle: inst.angle + 0.14, intensity: inst.intensity * 0.55 }, opts);
        if (inst.prism > 1) {
            drawCone(ctx, { ...inst, angle: inst.angle - 0.28, intensity: inst.intensity * 0.35 }, opts);
            drawCone(ctx, { ...inst, angle: inst.angle + 0.28, intensity: inst.intensity * 0.35 }, opts);
        }
        return;
    }
    drawCone(ctx, inst, opts);
}
// ---------- Silhouettes ----------
function drawPerson(ctx, x, y, s, pose, rim, rimA, time = 0, uv = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const bob = pose === 'dance' ? Math.sin(time * 4 + x * 0.01) * 3 : Math.sin(time * 1.2 + x * 0.01) * 1.2;
    ctx.translate(0, bob);
    const fill = uv ? '#1a1033' : '#07070f';
    ctx.fillStyle = fill;
    ctx.strokeStyle = rimA > 0.02 ? rgba(rim, rimA) : 'rgba(120,120,160,0.25)';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = rim;
    ctx.shadowBlur = rimA * 18;
    // tête
    ctx.beginPath();
    ctx.arc(0, -52, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // corps
    ctx.beginPath();
    ctx.moveTo(-9, -44);
    ctx.lineTo(9, -44);
    ctx.lineTo(7, -8);
    ctx.lineTo(-7, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // jambes
    ctx.beginPath();
    ctx.moveTo(-5, -8);
    ctx.lineTo(-6, 0);
    ctx.moveTo(5, -8);
    ctx.lineTo(6, 0);
    ctx.stroke();
    // bras selon pose
    ctx.beginPath();
    if (pose === 'sing') {
        ctx.moveTo(-8, -40);
        ctx.lineTo(-16, -22);
        ctx.moveTo(8, -40);
        ctx.lineTo(14, -52);
    }
    else if (pose === 'guitar') {
        ctx.moveTo(-8, -40);
        ctx.lineTo(-14, -24);
        ctx.moveTo(8, -40);
        ctx.lineTo(16, -30);
    }
    else if (pose === 'dance') {
        ctx.moveTo(-8, -40);
        ctx.lineTo(-18, -58);
        ctx.moveTo(8, -40);
        ctx.lineTo(18, -58);
    }
    else if (pose === 'dj') {
        ctx.moveTo(-8, -40);
        ctx.lineTo(-12, -28);
        ctx.moveTo(8, -40);
        ctx.lineTo(12, -28);
    }
    else {
        ctx.moveTo(-8, -40);
        ctx.lineTo(-11, -20);
        ctx.moveTo(8, -40);
        ctx.lineTo(11, -20);
    }
    ctx.stroke();
    if (pose === 'guitar') {
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.ellipse(4, -26, 12, 7, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }
    if (pose === 'sing') {
        ctx.strokeStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(14, -52);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(14, -54, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    if (uv) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(-6, -42, 12, 3);
        ctx.fillRect(-5, -20, 10, 3);
    }
    ctx.restore();
}
function drawAudience(ctx, time, yBase = 545) {
    ctx.fillStyle = '#030308';
    for (let i = 0; i < 26; i++) {
        const x = 20 + i * 38 + Math.sin(i * 3.1) * 8;
        const bob = Math.sin(time * 2 + i * 0.7) * 3;
        const y = yBase + (i % 3) * 10 + bob;
        ctx.beginPath();
        ctx.arc(x, y, 13 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x - 16, y + 8, 32, 40);
        if (i % 4 === 0) {
            ctx.strokeStyle = '#030308';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(x + 10, y + 10);
            ctx.lineTo(x + 18, y - 22 + bob);
            ctx.stroke();
        }
    }
}
function drawHazeParticles(ctx, time, haze) {
    if (haze < 0.05)
        return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 42; i++) {
        const x = (i * 173 + time * (6 + (i % 4) * 3)) % 1000;
        const y = 80 + ((i * 97 + Math.sin(time * 0.5 + i) * 24) % 420);
        ctx.fillStyle = `rgba(200,210,255,${haze * 0.10})`;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}
function drawTruss(ctx, y = 62, x1 = 60, x2 = 940) {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(x1, y, x2 - x1, 16);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let x = x1; x < x2; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 14, y + 16);
        ctx.lineTo(x + 28, y);
        ctx.stroke();
    }
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(x1, y, x2 - x1, 16);
}

// ---------------------------------------------------------------------------
// src/retro/shows (d'origine) — images clés des deux théâtres graphiques
// ---------------------------------------------------------------------------
function inst(id, x, y, angle, intensity, color, zoom = 0.4, extra = {}) {
    const profile = profileById(id);
    return {
        profile, x, y, angle, intensity, color, zoom,
        iris: extra.iris ?? 0, gobo: extra.gobo ?? 'Aucun', goboRot: extra.goboRot ?? 0,
        prism: extra.prism ?? 0, speed: extra.speed ?? 1, mode: extra.mode ?? 0, shape: extra.shape,
    };
}
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
function env(t, start, end, attack = 2, release = 2) {
    if (t < start || t > end)
        return 0;
    const a = clamp((t - start) / attack);
    const r = clamp((end - t) / release);
    return Math.min(smooth(a), smooth(r));
}
function pulse(t, period, width = 0.12) {
    const p = (t % period) / period;
    return p < width ? 1 - p / width : 0;
}
// ---------------- CONCERT — 72s ----------------
function concertFrame(timeRaw) {
    const t = timeRaw % 72;
    const instances = [];
    let phase = '', phaseSub = '';
    let ambientColor = '#1e3a8a', ambientIntensity = 0.06, uv = false;
    // Sections
    const intro = env(t, 0, 12, 1.5, 2);
    const build = env(t, 10, 24, 3, 2);
    const full = env(t, 22, 40, 2, 2);
    const brk = env(t, 38, 50, 1.5, 2);
    const climax = env(t, 48, 64, 1, 2);
    const outro = env(t, 62, 72, 2, 3);
    if (t < 12) {
        phase = 'Intro — Silhouette isolée';
        phaseSub = 'Une poursuite, un chanteur, la salle dans le noir.';
    }
    else if (t < 24) {
        phase = 'Montée — La bande entre';
        phaseSub = 'Les lyres balayent, le fond s\'allume.';
    }
    else if (t < 40) {
        phase = 'Couplet — Pleine scène';
        phaseSub = 'Wash chaud, gobos qui tournent, faisceaux croisés.';
    }
    else if (t < 50) {
        phase = 'Pont — Respiration';
        phaseSub = 'Transition lente, cyclorama bleu, un seul beam.';
    }
    else if (t < 64) {
        phase = 'Final — Ouverture totale';
        phaseSub = 'Tout s\'ouvre, blinders, laser, blanc chaud.';
    }
    else {
        phase = 'Sortie — Noir progressif';
        phaseSub = 'La lumière se retire, il ne reste que la poursuite.';
    }
    // Cyclorama fond
    const cycloCol = climax > 0.3 ? '#ffb020' : brk > 0.3 ? '#2a6bff' : '#7a2aff';
    instances.push(inst('cyclorama', 500, 470, -Math.PI / 2, 0.25 + full * 0.4 + climax * 0.5, cycloCol, 1));
    ambientColor = cycloCol;
    ambientIntensity = 0.04 + full * 0.05 + climax * 0.08;
    // Rampe (footlights) — intro chaude
    instances.push(inst('rampe', 500, 472, -Math.PI / 2, intro * 0.9 + brk * 0.4, '#ffb020', 0.9, { speed: 0.5 }));
    // Poursuite sur le chanteur (500, ~418 pieds)
    const singerX = 500 + Math.sin(t * 0.45) * 26;
    const singerY = 418;
    const followAngle = Math.atan2(singerY - 540, singerX - 500); // depuis FOH bas centre
    instances.push(inst('poursuite', 500, 545, followAngle, 0.55 + intro * 0.45 + outro * 0.3, '#ffffff', 0.16, { iris: 0.25 }));
    // deuxième poursuite latérale en climax
    if (climax > 0.1)
        instances.push(inst('poursuite', 120, 380, Math.atan2(singerY - 380, singerX - 120), climax * 0.7, '#ffd9a0', 0.2));
    // Fresnel latéraux — rim light sur la silhouette
    instances.push(inst('fresnel', 180, 180, Math.atan2(400 - 180, 500 - 180), build * 0.8 + full * 0.5, '#ffdf9e', 0.85));
    instances.push(inst('fresnel', 820, 180, Math.atan2(400 - 180, 500 - 820), build * 0.8 + full * 0.5, '#ffdf9e', 0.85));
    // PAR LED tours latérales
    instances.push(inst('par-led', 70, 260, Math.atan2(470 - 260, 350 - 70), full * 0.85, '#ff2ad4', 0.5));
    instances.push(inst('par-led', 930, 260, Math.atan2(470 - 260, 650 - 930), full * 0.85, '#00e5ff', 0.5));
    instances.push(inst('par-halogen', 70, 340, Math.atan2(470 - 340, 500 - 70), build * 0.6, '#ffd9a0', 0.35));
    instances.push(inst('par-halogen', 930, 340, Math.atan2(470 - 340, 500 - 930), build * 0.6, '#ffd9a0', 0.35));
    // PC front
    instances.push(inst('pc', 300, 90, Math.atan2(470 - 90, 420 - 300), full * 0.5 + intro * 0.3, '#fff1d6', 0.75));
    instances.push(inst('pc', 700, 90, Math.atan2(470 - 90, 580 - 700), full * 0.5 + intro * 0.3, '#fff1d6', 0.75));
    // Découpe — forme précise sur le sol / fond
    instances.push(inst('decoupe', 500, 85, Math.atan2(470 - 85, 500 - 500), full * 0.7 + climax * 0.4, '#eaf2ff', 0.4, { gobo: 'Étoile', goboRot: t * 0.4, iris: 0.15 }));
    // Lyres truss — chorégraphie
    const trussX = [180, 340, 500, 660, 820];
    const trussColsBuild = ['#2a6bff', '#9b2aff', '#ff2ad4', '#00e5ff', '#2a6bff'];
    const trussColsClimax = ['#ffffff', '#ffd9a0', '#ffe600', '#ffffff', '#ffd9a0'];
    trussX.forEach((x, i) => {
        const sweep = Math.sin(t * (0.7 + i * 0.12) + i * 1.4) * 0.85;
        const angle = Math.PI / 2 + sweep * 0.9;
        const col = climax > 0.4 ? trussColsClimax[i] : trussColsBuild[i];
        const inten = build * 0.85 + full * 0.9 + climax * 1.0 + brk * 0.25;
        const isBeam = i % 2 === 0;
        instances.push(inst(isBeam ? 'lyre-beam' : 'lyre-spot', x, 82, angle, clamp(inten), col, isBeam ? 0.06 : 0.3, {
            prism: climax > 0.3 ? 1 : 0,
            gobo: !isBeam ? (i === 1 ? 'Anneaux' : 'Points') : 'Aucun',
            goboRot: t * (0.5 + i * 0.1),
            speed: 1 + i * 0.2,
        }));
    });
    // Wash lyres bas
    instances.push(inst('lyre-wash', 260, 82, Math.PI / 2 + Math.sin(t * 0.5) * 0.4, full * 0.7, '#9b2aff', 0.9));
    instances.push(inst('lyre-wash', 740, 82, Math.PI / 2 - Math.sin(t * 0.5) * 0.4, full * 0.7, '#ff7a1a', 0.9));
    // Hybride centre — le héros du final
    instances.push(inst('lyre-hybride', 500, 82, Math.PI / 2 + Math.sin(t * 1.1) * 1.1, climax * 1.0 + build * 0.4, climax > 0.3 ? '#ffe600' : '#00e5ff', climax > 0.3 ? 0.08 : 0.25, { prism: 1, gobo: 'Rayons', goboRot: -t * 0.7 }));
    // Scanner miroir — fouette pendant la montée
    instances.push(inst('scanner-mirror', 140, 82, Math.PI / 2 + Math.sin(t * 3.2) * 0.9, build * 0.9, '#2aff5a', 0.2, { speed: 2 }));
    instances.push(inst('scanner-mirror', 860, 82, Math.PI / 2 + Math.sin(t * 3.2 + 1.5) * 0.9, build * 0.9, '#ff2a2a', 0.2, { speed: 2 }));
    // Blinder — hits du final sur les temps
    const blinderHit = climax > 0.2 ? pulse(t - 48, 2, 0.18) * climax : 0;
    if (blinderHit > 0.05)
        instances.push(inst('blinder', 500, 460, -Math.PI / 2 - 0.6, blinderHit, '#ffffff', 0.55));
    // Laser — final uniquement
    if (climax > 0.25)
        instances.push(inst('laser', 500, 82, Math.PI / 2, climax * 0.85, '#2aff5a', 0.05, { speed: 1.5, mode: 2 }));
    // Boule à facettes — petit clin d'œil au pont
    if (brk > 0.2)
        instances.push(inst('mirror-ball', 500, 200, Math.PI / 2, brk * 0.7, '#ffffff', 0.5, { speed: 0.6 }));
    // Strobe — seulement si activé globalement, géré dans le moteur via strobeEnabled ; on ajoute l'instance, le moteur filtrera
    instances.push(inst('strobe', 500, 82, Math.PI / 2, climax * 0.9, '#ffffff', 1, { speed: 0.8 }));
    return { instances, ambientColor, ambientIntensity, phase, phaseSub, uv };
}
// ---------------- CLUB — 64s, 128 BPM ----------------
function clubFrame(timeRaw) {
    const t = timeRaw % 64;
    const beat = (t * 128) / 60;
    const beatPhase = beat % 1;
    const beatPulse = Math.max(0, 1 - beatPhase * 1.6);
    const instances = [];
    let phase = '', phaseSub = '';
    let ambientColor = '#2a6bff', ambientIntensity = 0.05, uv = false;
    let dancerX;
    const intro = env(t, 0, 10, 1.5, 1.5);
    const build = env(t, 8, 22, 3, 1.5);
    const drop = env(t, 20, 36, 0.8, 1.5);
    const breakdown = env(t, 34, 48, 1.5, 1.5);
    const peak = env(t, 46, 60, 1, 1.5);
    void env(t, 58, 64, 1.5, 2.5);
    if (t < 10) {
        phase = 'Intro — Le DJ seul';
        phaseSub = 'UV, tubes qui pulsent, la piste s\'éveille.';
        uv = true;
    }
    else if (t < 22) {
        phase = 'Montée — 128 BPM';
        phaseSub = 'La matrice court, la boule tourne, les beams approchent.';
    }
    else if (t < 36) {
        phase = 'Drop — La piste explose';
        phaseSub = 'Faisceaux multiples, lasers, couleurs qui claquent.';
    }
    else if (t < 48) {
        phase = 'Break — La figure traverse';
        phaseSub = 'Trois spots suivent une silhouette qui traverse la piste.';
    }
    else if (t < 60) {
        phase = 'Peak — Tout en même temps';
        phaseSub = 'Le moment dont on se souvient : la piste entière en lumière.';
    }
    else {
        phase = 'Outro — Retour au noir';
        phaseSub = 'Les tubes s\'éteignent un à un.';
        uv = true;
    }
    ambientColor = drop > 0.3 || peak > 0.3 ? '#ff2ad4' : '#2a6bff';
    ambientIntensity = 0.04 + drop * 0.07 + peak * 0.09 + breakdown * 0.03;
    // UV intro/outro
    if (uv || intro > 0.2)
        instances.push(inst('uv', 500, 90, Math.PI / 2, uv ? 0.9 : intro * 0.5, '#7a2aff', 1));
    // Tubes LED latéraux — pulse sur le beat
    const tubeCols = ['#ff2ad4', '#00e5ff', '#ffe600', '#2aff5a'];
    [90, 180, 820, 910].forEach((x, i) => {
        instances.push(inst('led-tube', x, 300, 0, 0.35 + beatPulse * 0.65 * (0.5 + drop + peak), tubeCols[i % 4], 0.5, { speed: 1, mode: i % 2 }));
    });
    // Barres LED au sol — chase
    instances.push(inst('led-bar', 300, 505, 0, 0.4 + build * 0.5 + drop * 0.4, '#00e5ff', 0.5, { speed: 1.5, mode: 1 }));
    instances.push(inst('led-bar', 700, 505, 0, 0.4 + build * 0.5 + drop * 0.4, '#ff2ad4', 0.5, { speed: 1.5, mode: 1 }));
    // Matrice de pixels derrière le DJ
    instances.push(inst('pixel-matrix', 500, 240, 0, 0.5 + build * 0.4 + peak * 0.5, '#2a6bff', 0.5, { mode: Math.floor(t / 8) % 4, speed: 1 }));
    // Boule à facettes — toujours, monte en intensité
    instances.push(inst('mirror-ball', 500, 165, Math.PI / 2, 0.35 + build * 0.3 + drop * 0.5 + peak * 0.6, '#ffffff', 0.5, { speed: 0.8 + peak }));
    // Lyres plafond — balayage piste
    const ceilX = [200, 380, 620, 800];
    ceilX.forEach((x, i) => {
        const sweep = Math.sin(t * (1.1 + i * 0.15) + i * 2) * 0.95;
        const angle = Math.PI / 2 + sweep * 0.85;
        const cols = ['#00e5ff', '#ff2ad4', '#ffe600', '#2aff5a'];
        const inten = build * 0.7 + drop * 1.0 + peak * 1.0 + breakdown * 0.2;
        instances.push(inst(i % 2 ? 'lyre-spot' : 'lyre-beam', x, 105, angle, clamp(inten), cols[i], i % 2 ? 0.3 : 0.06, {
            gobo: i % 2 ? 'Points' : 'Aucun', goboRot: t * 0.8, prism: peak > 0.3 ? 1 : 0, speed: 1.2,
        }));
    });
    // Wash plafond
    instances.push(inst('lyre-wash', 500, 105, Math.PI / 2, drop * 0.6 + peak * 0.7, '#9b2aff', 0.95));
    // Effet multi-beam — drop & peak
    if (drop > 0.15 || peak > 0.15) {
        instances.push(inst('multi-beam', 500, 105, Math.PI / 2, Math.max(drop, peak) * 0.95, '#ffe600', 0.5, { speed: 1.4 }));
    }
    // Scanners — montée
    instances.push(inst('scanner-mirror', 120, 105, Math.PI / 2 + Math.sin(t * 4) * 0.8, build * 0.85, '#ff7a1a', 0.2, { speed: 2.5 }));
    instances.push(inst('scanner-mirror', 880, 105, Math.PI / 2 + Math.sin(t * 4 + 2) * 0.8, build * 0.85, '#00e5ff', 0.2, { speed: 2.5 }));
    instances.push(inst('scanner-barrel', 500, 105, Math.PI / 2, drop * 0.7 + peak * 0.6, '#ff2ad4', 0.4, { speed: 1.5 }));
    // Lasers coins
    if (drop > 0.2 || peak > 0.2) {
        instances.push(inst('laser', 60, 110, Math.PI / 2 + 0.3, Math.max(drop, peak) * 0.8, '#2aff5a', 0.05, { speed: 2, mode: 1 }));
        instances.push(inst('laser', 940, 110, Math.PI / 2 - 0.3, Math.max(drop, peak) * 0.8, '#ff2a2a', 0.05, { speed: 2, mode: 1 }));
    }
    // LA FIGURE QUI TRAVERSE — break : 3 spots suivent la silhouette
    if (breakdown > 0.15) {
        const prog = clamp((t - 34) / 14);
        const dx = lerp(140, 860, prog);
        dancerX = dx;
        const dy = 470;
        [300, 500, 700].forEach((sx, i) => {
            const ang = Math.atan2(dy - 105, dx - sx);
            instances.push(inst('lyre-spot', sx, 105, ang, breakdown * 0.95, i === 1 ? '#ffffff' : '#ffe600', 0.22, { gobo: 'Anneaux', goboRot: t * 0.5, iris: 0.3 }));
        });
        // halo UV sur la figure
        instances.push(inst('uv', dx, 200, Math.PI / 2, breakdown * 0.5, '#7a2aff', 1));
    }
    // Blinder peak — hits sur les temps
    const bHit = peak > 0.2 ? pulse(t - 46, 60 / 128 * 4, 0.15) * peak : 0;
    if (bHit > 0.05)
        instances.push(inst('blinder', 500, 120, Math.PI / 2, bHit, '#ffffff', 0.6));
    // Strobe peak (filtré par le moteur si désactivé)
    instances.push(inst('strobe', 500, 105, Math.PI / 2, peak * 0.85, '#ffffff', 1, { speed: 1.2 }));
    // Flood piste — ambiance
    instances.push(inst('flood', 500, 90, Math.PI / 2, 0.18 + drop * 0.25 + peak * 0.3, '#2a6bff', 1));
    return { instances, ambientColor, ambientIntensity, phase, phaseSub, uv, dancerX };
}

// ---------------------------------------------------------------------------
// src/retro/draw (d'origine) — dessin d'un théâtre graphique
// ---------------------------------------------------------------------------
function drawConcert(ctx, instances, ambCol, ambInt, time, opts) {
    // Fond salle — hauteur et ampleur
    const bg = ctx.createLinearGradient(0, 0, 0, 600);
    bg.addColorStop(0, '#05050f');
    bg.addColorStop(0.55, '#0a0a1c');
    bg.addColorStop(1, '#050508');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1000, 600);
    // Murs latéraux lointains
    ctx.fillStyle = 'rgba(20,20,40,0.6)';
    ctx.fillRect(0, 80, 70, 390);
    ctx.fillRect(930, 80, 70, 390);
    // Fond de scène (cyclo dessiné par l'effet, mais base sombre)
    ctx.fillStyle = '#0d0d1f';
    ctx.fillRect(80, 110, 840, 360);
    // Sol scène
    const fl = ctx.createLinearGradient(0, 470, 0, 600);
    fl.addColorStop(0, '#141428');
    fl.addColorStop(1, '#05050a');
    ctx.fillStyle = fl;
    ctx.fillRect(0, 470, 1000, 130);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.lineTo(1000, 470);
    ctx.stroke();
    // Reflets sol
    ctx.fillStyle = rgba(ambCol, ambInt * 0.5);
    ctx.fillRect(80, 472, 840, 3);
    drawTruss(ctx, 62, 60, 940);
    // Tours latérales
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(52, 90, 18, 380);
    ctx.fillRect(930, 90, 18, 380);
    ctx.strokeStyle = '#1e293b';
    for (let y = 90; y < 470; y += 26) {
        ctx.beginPath();
        ctx.moveTo(52, y);
        ctx.lineTo(70, y + 13);
        ctx.lineTo(52, y + 26);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(930, y);
        ctx.lineTo(948, y + 13);
        ctx.lineTo(930, y + 26);
        ctx.stroke();
    }
    // Ambiance wash
    if (ambInt > 0.01 && !opts.blackout) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba(ambCol, ambInt);
        ctx.fillRect(0, 0, 1000, 600);
        ctx.restore();
    }
    // Faisceaux
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const inst of instances)
        drawEffect(ctx, inst, opts);
    ctx.restore();
    // Corps des projecteurs
    if (!opts.blackout)
        for (const inst of instances)
            drawFixtureBody(ctx, inst, time);
    // Musiciens — silhouettes avec rim light
    const singerX = 500 + Math.sin(time * 0.45) * 26;
    const rim = ambCol;
    // Batterie derrière
    ctx.fillStyle = '#07070f';
    ctx.strokeStyle = rgba(rim, 0.25);
    ctx.beginPath();
    ctx.arc(500, 448, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(478, 458, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(522, 458, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawPerson(ctx, 500, 445, 0.85, 'stand', rim, 0.3, time);
    drawPerson(ctx, 380, 470, 1.05, 'guitar', '#ffd9a0', 0.35, time);
    drawPerson(ctx, 620, 470, 1.0, 'stand', '#00e5ff', 0.25, time);
    // Chanteur au centre — éclairé par la poursuite
    drawPerson(ctx, singerX, 470, 1.15, 'sing', '#ffffff', 0.85, time);
    // Halo poursuite sur le chanteur
    if (!opts.blackout) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const hg = ctx.createRadialGradient(singerX, 430, 0, singerX, 430, 70);
        hg.addColorStop(0, 'rgba(255,255,255,0.22)');
        hg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(singerX, 430, 70, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    drawAudience(ctx, time, 548);
    drawHazeParticles(ctx, time, opts.haze);
    if (opts.blackout) {
        ctx.fillStyle = 'rgba(0,0,0,0.92)';
        ctx.fillRect(0, 0, 1000, 600);
    }
}
function drawClub(ctx, instances, ambCol, ambInt, time, opts, uv, dancerX) {
    const bg = ctx.createLinearGradient(0, 0, 0, 600);
    bg.addColorStop(0, '#04040c');
    bg.addColorStop(0.5, '#08081a');
    bg.addColorStop(1, '#030308');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1000, 600);
    // Plafond bas
    ctx.fillStyle = '#0a0a18';
    ctx.fillRect(0, 0, 1000, 88);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(0, 88);
    ctx.lineTo(1000, 88);
    ctx.stroke();
    drawTruss(ctx, 92, 80, 920);
    // Murs
    ctx.fillStyle = '#0c0c20';
    ctx.fillRect(0, 88, 60, 382);
    ctx.fillRect(940, 88, 60, 382);
    // Cabine DJ
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(370, 360, 260, 110);
    ctx.strokeStyle = '#1e293b';
    ctx.strokeRect(370, 360, 260, 110);
    ctx.fillStyle = rgba(ambCol, 0.5);
    ctx.fillRect(370, 360, 260, 4);
    // Enceintes
    [30, 900].forEach(x => {
        ctx.fillStyle = '#0b1220';
        ctx.fillRect(x, 260, 70, 210);
        ctx.strokeStyle = '#1e293b';
        ctx.strokeRect(x, 260, 70, 210);
        ctx.beginPath();
        ctx.arc(x + 35, 320, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + 35, 400, 26, 0, Math.PI * 2);
        ctx.stroke();
    });
    // Piste de danse — dalles
    const fl = ctx.createLinearGradient(0, 470, 0, 600);
    fl.addColorStop(0, '#10102a');
    fl.addColorStop(1, '#05050f');
    ctx.fillStyle = fl;
    ctx.fillRect(0, 470, 1000, 130);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < 1000; x += 62) {
        ctx.beginPath();
        ctx.moveTo(x, 470);
        ctx.lineTo(x - 30, 600);
        ctx.stroke();
    }
    for (let y = 470; y < 600; y += 26) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(1000, y);
        ctx.stroke();
    }
    if (ambInt > 0.01 && !opts.blackout) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba(ambCol, ambInt);
        ctx.fillRect(0, 0, 1000, 600);
        ctx.restore();
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const inst of instances)
        drawEffect(ctx, inst, opts);
    ctx.restore();
    if (!opts.blackout)
        for (const inst of instances)
            drawFixtureBody(ctx, inst, time);
    // DJ
    drawPerson(ctx, 500, 362, 1.0, 'dj', '#ffffff', 0.5, time);
    // Danseurs
    const dancers = [220, 360, 640, 780];
    dancers.forEach((x, i) => {
        const dx = x + Math.sin(time * 0.9 + i * 1.7) * 22;
        drawPerson(ctx, dx, 520 + (i % 2) * 14, 1.25, 'dance', uv ? '#c4b5fd' : ambCol, uv ? 0.9 : 0.35, time, uv);
    });
    // La figure qui traverse
    if (dancerX !== undefined) {
        drawPerson(ctx, dancerX, 500, 1.35, 'dance', '#ffffff', 1.0, time, uv);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const hg = ctx.createRadialGradient(dancerX, 450, 0, dancerX, 450, 80);
        hg.addColorStop(0, 'rgba(255,255,255,0.28)');
        hg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(dancerX, 450, 80, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    drawHazeParticles(ctx, time, opts.haze);
    if (opts.blackout) {
        ctx.fillStyle = 'rgba(0,0,0,0.92)';
        ctx.fillRect(0, 0, 1000, 600);
    }
}
function theatre(ctx, t, room, env) {
    const club = room === 'club', data = (club ? clubFrame : concertFrame)(t);
    ctx.save();
    ctx.scale(1.6, 1.5);
    const opts = { time: t, haze: env.haze, blackout: false, strobeEnabled: env.strobeOn, ambientColor: data.ambientColor, ambientIntensity: data.ambientIntensity, floorY: club ? 500 : 470 };
    for (let r of data.instances)
        r.intensity *= .57 + .43 * env.flashLimit;
    (club ? drawClub : drawConcert)(ctx, data.instances, data.ambientColor, data.ambientIntensity, t, opts, data.uv, data.dancerX);
    ctx.restore();
}

return {
  theatre,
  concertFrame,
  clubFrame,
};
});

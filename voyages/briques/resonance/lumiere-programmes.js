/* Lumière — Programmes : les 18 spectacles écrits en code (update(t, rigs) par spectacle) et leur catalogue.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('programmes', function (interne) {
const { CONCERT_SCENE, CLUB_SCENE, concertPlan, clubPlan, PROFILE_MAP, makeParams } = interne.modele;
const { SHOWS: one } = interne.programmesUn;
const { SHOWS: two } = interne.programmesDeux;
const { concertFrame, clubFrame } = interne.moteurV1;

// ---------------------------------------------------------------------------
// src/lib/shows (d'origine) — les 18 spectacles
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => {
    const k = clamp((x - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
};
const frac = (x) => x - Math.floor(x);
function blackout(rigs) {
    for (const r of rigs)
        r.p.dim = 0;
}
function tag(rigs, name) {
    return rigs.filter((r) => r.tag === name);
}
function aimAt(r, scene, tx, ty) {
    r.p.pan = clamp((tx - r.aimX) / scene.spreadX, -1, 1);
    r.p.tilt = clamp((ty - r.aimY) / scene.spreadY, -1, 1);
}
// ============================================================================
// CONCERT 1 — « ÉMERGENCE » (Arena Rock / Pop, 96 BPM, 72 s)
// Une silhouette isolée dans une volute, ouverture ample de la salle,
// ballade en convergence dorée, drop polychrome maîtrisé, rupture guitariste.
// ============================================================================
function concertEmergence(t, rigs) {
    const T = t % 72;
    const b = (t * 96) / 60;
    const pulse = Math.exp(-frac(b) * 5.2);
    blackout(rigs);
    const follow = tag(rigs, 'follow');
    const pars = tag(rigs, 'par');
    const back = tag(rigs, 'back');
    const fres = tag(rigs, 'fres');
    const ellip = tag(rigs, 'ellip');
    const lyres = tag(rigs, 'lyre');
    const washes = tag(rigs, 'wash');
    const scans = tag(rigs, 'scan');
    const roll = tag(rigs, 'roll');
    const lasers = tag(rigs, 'laser');
    const ball = tag(rigs, 'ball');
    const cyc = tag(rigs, 'cyc');
    const blind = tag(rigs, 'blind');
    if (T < 8) {
        const k = sm(0, 2.5, T);
        follow[0].p.dim = 1.0 * k;
        follow[0].p.pan = 0;
        follow[0].p.zoom = 0.08;
        follow[0].p.iris = 0.45;
        follow[0].p.temp = 0.55;
        back.forEach((r) => { r.p.dim = 0.32 * sm(2.5, 7, T); r.p.temp = 0.08; });
        return { cue: 'Silhouette isolée sous la poursuite', plume: 0.75 };
    }
    if (T < 18) {
        const k = sm(8, 11.5, T);
        follow[0].p.dim = 0.7;
        follow[0].p.zoom = 0.14;
        follow[0].p.iris = 0.65;
        fres.forEach((r) => { r.p.dim = 0.55 * k; r.p.temp = 0.25; r.p.zoom = 0.6; });
        pars.forEach((r, i) => {
            r.p.dim = 0.52 * k;
            r.p.hue = (210 + i * 16 + T * 8) % 360;
            r.p.sat = 0.85;
        });
        lyres.forEach((r, i) => {
            r.p.dim = 0.85 * k;
            r.p.pan = Math.sin(T * 0.7 + i * 1.1) * 0.65;
            r.p.tilt = -0.18 + 0.22 * Math.sin(T * 0.45 + i);
            r.p.zoom = 0.35;
            r.p.hue = i % 2 === 0 ? 34 : 205;
            r.p.sat = i % 2 === 0 ? 0.5 : 0.9;
            r.p.gobo = 0;
            r.p.prism = 0;
        });
        washes.forEach((r, i) => {
            r.p.dim = 0.55 * k;
            r.p.hue = (220 + i * 28) % 360;
            r.p.sat = 0.85;
            r.p.zoom = 0.75;
        });
        cyc.forEach((r) => { r.p.dim = 0.65 * k; r.p.hue = lerp(215, 275, (T - 8) / 10); r.p.sat = 0.75; });
        return { cue: 'Ouverture de toute la scène', plume: 0.45 };
    }
    if (T < 26) {
        // Montée + découpes étoile + éventail laser vert/doré
        const k = sm(18, 25, T);
        follow[0].p.dim = 0.45;
        ellip.forEach((r, i) => {
            r.p.dim = 0.75;
            r.p.gobo = 1;
            r.p.goboRot = 0.2 * (i % 2 ? -1 : 1);
            r.p.temp = 0.55;
            r.p.zoom = 0.5;
        });
        lyres.forEach((r, i) => {
            r.p.dim = 0.9;
            r.p.pan = Math.sin((b * Math.PI) / 2 + i * 1.15) * 0.85;
            r.p.tilt = 0.16 * Math.cos((b * Math.PI) / 2 + i);
            r.p.zoom = 0.25 + 0.25 * k;
            r.p.hue = (35 + i * 32) % 360;
            r.p.sat = 0.82;
            r.p.prism = k > 0.6 && i % 2 === 0 ? 1 : 0;
        });
        pars.forEach((r) => { r.p.dim = 0.35 + 0.35 * pulse; r.p.hue = 215; r.p.sat = 0.9; });
        lasers[0].p.dim = 0.8 * k;
        lasers[0].p.pattern = 1; // Éventail de rayons
        lasers[0].p.hue = 135;
        lasers[0].p.colorMode = 0;
        lasers[0].p.speed = 0.45;
        lasers[0].p.scan = 0.78;
        lasers[0].p.evolution = 0.8;
        lasers[0].p.persistence = 1;
        scans.forEach((r, i) => { r.p.dim = 0.6 * k; r.p.pan = Math.sin(t * 2 + i) * 0.65; r.p.sat = 0; });
        return { cue: 'Montée · faisceaux & éventail laser', plume: 0.55 };
    }
    if (T < 26.35) {
        // Accent blanc bref
        blind.forEach((r) => { r.p.dim = 0.95; r.p.sat = 0.1; r.p.hue = 38; });
        lyres.forEach((r) => { r.p.dim = 1; r.p.sat = 0; r.p.zoom = 0.5; r.p.pan = 0; });
        return { cue: 'Accent collectif' };
    }
    if (T < 38) {
        // Ballade : convergence ambre chaud & rosace laser lente
        const k = (T - 26.35) / 11.65;
        follow[0].p.dim = 0.9;
        follow[0].p.zoom = 0.14;
        follow[0].p.iris = 0.52;
        follow[0].p.temp = 0.28;
        lyres.forEach((r) => {
            r.p.dim = 0.7;
            aimAt(r, CONCERT_SCENE, 800, 560);
            r.p.zoom = 0.32;
            r.p.hue = lerp(310, 34, k);
            r.p.sat = 0.78;
        });
        washes.forEach((r) => { r.p.dim = 0.5; r.p.hue = lerp(290, 30, k); r.p.sat = 0.75; r.p.zoom = 0.82; });
        fres.forEach((r) => { r.p.dim = 0.42; r.p.temp = 0.14; });
        cyc.forEach((r) => { r.p.dim = 0.62; r.p.hue = lerp(290, 28, k); r.p.sat = 0.7; });
        ball.forEach((r) => { r.p.dim = 0.7; r.p.speed = 0.22; });
        lasers[0].p.dim = 0.55 * sm(28, 32, T);
        lasers[0].p.pattern = 25; // Rosace 6 pétales
        lasers[0].p.hue = 38;
        lasers[0].p.colorMode = 0;
        lasers[0].p.speed = 0.25;
        lasers[0].p.scan = 0.72;
        lasers[0].p.evolution = 0.6;
        lasers[0].p.persistence = 1;
        return { cue: 'Ballade · convergence dorée', plume: 0.35 };
    }
    if (T < 50) {
        // Drop rock / arena : gobos rotatifs, rouleau, deux lasers en tunnel et spirale
        const gob = (Math.floor(b / 8) % 6) + 1;
        lyres.forEach((r, i) => {
            r.p.dim = 0.92;
            r.p.pan = Math.sin(b * Math.PI * 0.5) * 0.85 * (i % 2 ? -1 : 1);
            r.p.tilt = 0.18 * Math.cos(b * Math.PI + i);
            r.p.zoom = 0.42;
            r.p.hue = i % 2 ? 195 : 330;
            r.p.sat = 0.92;
            r.p.gobo = gob;
            r.p.goboRot = 0.45 * (i % 2 ? 1 : -1);
            r.p.prism = i % 3 === 0 ? 1 : 0;
        });
        pars.forEach((r, i) => { r.p.dim = 0.35 + 0.35 * pulse; r.p.hue = (b * 24 + i * 28) % 360; r.p.sat = 0.9; });
        roll.forEach((r) => { r.p.dim = 0.82; r.p.roll = 0.85; r.p.speed = 0.55; r.p.hue = 40; r.p.sat = 0.75; });
        lasers.forEach((r, i) => {
            r.p.dim = 0.88;
            r.p.pattern = T < 44 ? 12 : 38; // Spirale d'Archimède -> Morphing Cercle-Carré-Étoile
            r.p.direction = i === 0 ? 1 : -1;
            r.p.colorMode = 1;
            r.p.hue = 155;
            r.p.speed = 0.55;
            r.p.scan = 0.75;
            r.p.evolution = 0.85;
            r.p.persistence = 1;
        });
        blind.forEach((r) => { r.p.dim = Math.floor(b) % 8 === 0 ? pulse * 0.8 : 0; r.p.sat = 0.15; r.p.hue = 35; });
        return { cue: 'Drop · voûte mobile & spirale laser', plume: 0.7 };
    }
    if (T < 57) {
        // Noir net puis rupture solo guitariste
        if (T < 50.9)
            return { cue: 'Noir net' };
        follow[0].p.dim = 1.0;
        aimAt(follow[0], CONCERT_SCENE, 560, 575);
        follow[0].p.zoom = 0.12;
        follow[0].p.iris = 0.55;
        follow[0].p.temp = 0.75;
        lyres.forEach((r) => { r.p.dim = 0.14; r.p.hue = 215; r.p.sat = 1; r.p.pan = -0.35; });
        return { cue: 'Rupture · solo guitariste', plume: 0.5 };
    }
    if (T < 66) {
        // Final majestueux : éventail symétrique blanc chaud / or
        const k = sm(57, 60, T);
        lyres.forEach((r, i, a) => {
            r.p.dim = 0.88 * k;
            r.p.pan = (i / (a.length - 1) - 0.5) * 1.45;
            r.p.tilt = -0.14;
            r.p.zoom = 0.65;
            r.p.hue = 36;
            r.p.sat = 0.35;
            r.p.gobo = 0;
            r.p.prism = 0;
        });
        fres.forEach((r) => { r.p.dim = 0.62 * k; r.p.temp = 0.3; });
        washes.forEach((r) => { r.p.dim = 0.55 * k; r.p.hue = 32; r.p.sat = 0.55; });
        cyc.forEach((r) => { r.p.dim = 0.65 * k; r.p.hue = 28; r.p.sat = 0.65; });
        ball.forEach((r) => { r.p.dim = 0.85 * k; r.p.speed = 0.25; });
        lasers[0].p.dim = 0.75 * k;
        lasers[0].p.pattern = 39; // Vague liquide
        lasers[0].p.hue = 42;
        lasers[0].p.colorMode = 3;
        lasers[0].p.speed = 0.32;
        lasers[0].p.scan = 0.85;
        if (T > 63.5 && T < 63.9)
            blind.forEach((r) => { r.p.dim = 0.9; r.p.sat = 0.1; });
        return { cue: 'Final symétrique · lever doré', plume: 0.6 };
    }
    const f = 1 - sm(66, 72, T);
    follow[0].p.dim = 0.7 * f;
    follow[0].p.pan = 0;
    follow[0].p.zoom = 0.1;
    cyc.forEach((r) => { r.p.dim = 0.3 * f; r.p.hue = 225; r.p.sat = 0.8; });
    return { cue: 'Fondu au noir', plume: 0.2 };
}
// ============================================================================
// CONCERT 2 — « CLAIR-OBSCUR » (Intime / Acoustique & Cinématique, 74 BPM, 68 s)
// Peu de sources, longues transitions, contraste chaud 2800 K / bleu glacier,
// découpes à gobos feuillage & fenêtre, rayon laser solitaire à travers une trouée.
// ============================================================================
function concertClairObscur(t, rigs) {
    const T = t % 68;
    blackout(rigs);
    const follow = tag(rigs, 'follow');
    const back = tag(rigs, 'back');
    const fres = tag(rigs, 'fres');
    const ellip = tag(rigs, 'ellip');
    const washes = tag(rigs, 'wash');
    const lasers = tag(rigs, 'laser');
    const ball = tag(rigs, 'ball');
    const cyc = tag(rigs, 'cyc');
    if (T < 12) {
        // Respiration très lente : 2 PAR64 chauds en contre-jour + bleu nuit sur le fond
        const k = sm(0, 5, T);
        back.forEach((r) => { r.p.dim = 0.75 * k; r.p.temp = 0.05; });
        cyc.forEach((r) => { r.p.dim = 0.35 * k; r.p.hue = 222; r.p.sat = 0.85; });
        fres[1].p.dim = 0.45 * sm(4, 11, T);
        fres[1].p.temp = 0.12;
        fres[1].p.zoom = 0.45;
        return { cue: 'Clair-obscur · contre-jour halogène', plume: 0.25 };
    }
    if (T < 26) {
        // Rideau lent des 3 découpes ellipsoïdales (gobo Feuillage & Fenêtre) + blanc glacier
        const k = sm(12, 16, T);
        ellip.forEach((r, i) => {
            r.p.dim = 0.92 * k;
            r.p.gobo = T < 19 ? 4 : 8; // Feuillage -> Fenêtre architecturale
            r.p.goboRot = (i - 1) * 0.08 + 0.05;
            r.p.temp = i === 1 ? 0.18 : 0.82; // centre chaud, côtés bleu glacier !
            r.p.zoom = 0.55;
            r.p.frost = 0.12;
        });
        back.forEach((r) => { r.p.dim = 0.42; r.p.temp = 0.06; });
        cyc.forEach((r) => { r.p.dim = 0.28; r.p.hue = 215; r.p.sat = 0.8; });
        return { cue: T < 19 ? 'Découpes · feuillage tournant' : 'Découpes · fenêtres de lumière', plume: 0.35 };
    }
    if (T < 30) {
        // Moment de noir quasi-total qui prépare le rayon solitaire
        const fade = 1 - sm(26, 28.5, T);
        ellip[1].p.dim = 0.5 * fade;
        ellip[1].p.gobo = 3;
        ellip[1].p.temp = 0.3;
        return { cue: 'Silence & pénombre', gap: 0.85 };
    }
    if (T < 44) {
        // MOMENT MÉMORABLE : Rayon laser solitaire blanc-bleu qui traverse une trouée de brume !
        const k = sm(30, 33, T);
        lasers[0].p.dim = 1.0 * k;
        lasers[0].p.pattern = 5; // Rayon solitaire (trouée)
        lasers[0].p.colorMode = 3; // Blanc pur légèrement glacé
        lasers[0].p.speed = 0.22;
        lasers[0].p.scan = 0.85;
        lasers[0].p.evolution = 0.7;
        lasers[0].p.persistence = 1;
        // Très légère lueur de soutien sur le chanteur
        follow[0].p.dim = 0.38 * sm(34, 40, T);
        follow[0].p.temp = 0.16;
        follow[0].p.zoom = 0.14;
        follow[0].p.iris = 0.5;
        cyc.forEach((r) => { r.p.dim = 0.22 * k; r.p.hue = 210; r.p.sat = 0.9; });
        return { cue: 'Rayon solitaire à travers la trouée', gap: 0.9, plume: 0.3 };
    }
    if (T < 58) {
        // Transition lente vers une aurore de wash + onde sinusoïdale & boule à facettes lente
        const k = sm(44, 50, T);
        washes.forEach((r, i) => {
            r.p.dim = 0.55 * k;
            r.p.hue = lerp(210, 34, k) + i * 10;
            r.p.sat = 0.65;
            r.p.zoom = 0.88;
        });
        fres.forEach((r) => { r.p.dim = 0.45 * k; r.p.temp = 0.2; });
        ball.forEach((r) => { r.p.dim = 0.82 * k; r.p.speed = 0.16; });
        lasers[0].p.dim = 0.68 * k;
        lasers[0].p.pattern = 30; // Onde sinusoïdale simple
        lasers[0].p.hue = 195;
        lasers[0].p.colorMode = 0;
        lasers[0].p.speed = 0.25;
        lasers[0].p.scan = 0.88;
        lasers[0].p.evolution = 0.65;
        lasers[0].p.persistence = 0.9;
        return { cue: 'Aurore lente · onde & boule à facettes', plume: 0.5 };
    }
    // Long fondu final vers le noir
    const f = 1 - sm(58, 68, T);
    back.forEach((r) => { r.p.dim = 0.55 * f; r.p.temp = 0.06; });
    ball.forEach((r) => { r.p.dim = 0.6 * f; r.p.speed = 0.1; });
    return { cue: 'Extinction lente', plume: 0.15 };
}
// ============================================================================
// CONCERT 3 — « CATHÉDRALE LASER » (Électro-Symphonique, 118 BPM, 72 s)
// Architecture de faisceaux croisés symétriques, prismes 5×, tunnels et rosaces
// géantes dans une volute dense, blackout net puis apothéose polychrome équilibrée.
// ============================================================================
function concertCathedrale(t, rigs) {
    const T = t % 72;
    const b = (t * 118) / 60;
    const pulse = Math.exp(-frac(b) * 5.0);
    blackout(rigs);
    const lyres = tag(rigs, 'lyre');
    const ellip = tag(rigs, 'ellip');
    const washes = tag(rigs, 'wash');
    const roll = tag(rigs, 'roll');
    const scans = tag(rigs, 'scan');
    const lasers = tag(rigs, 'laser');
    const pars = tag(rigs, 'par');
    const cyc = tag(rigs, 'cyc');
    const blind = tag(rigs, 'blind');
    if (T < 14) {
        // Construction architecturale : les 6 lyres se lèvent paire par paire en ogives croisées
        const pairs = Math.min(3, Math.floor(T / 3.8) + 1);
        lyres.forEach((r, i) => {
            const pairIdx = Math.min(i, 5 - i);
            const on = pairIdx < pairs ? sm(pairIdx * 3.8, pairIdx * 3.8 + 1.5, T) : 0;
            r.p.dim = 0.92 * on;
            r.p.pan = (i < 3 ? 0.42 : -0.42) * (1 - pairIdx * 0.2);
            r.p.tilt = -0.12;
            r.p.zoom = 0.2;
            r.p.sat = 0.15;
            r.p.hue = 200;
        });
        cyc.forEach((r) => { r.p.dim = 0.35; r.p.hue = 235; r.p.sat = 0.9; });
        return { cue: 'Architecture · voûte d’ogives en beams', plume: 0.55 };
    }
    if (T < 28) {
        // Croisements + Tunnel carré fuyant & Prisme 3D laser dans une volute dense
        lyres.forEach((r, i) => {
            r.p.dim = 0.85;
            const dir = i < 3 ? 1 : -1;
            r.p.pan = dir * (0.25 + 0.35 * Math.sin(T * 0.55 + i * 0.4));
            r.p.tilt = -0.08 + 0.16 * Math.cos(T * 0.4 + i);
            r.p.zoom = 0.28;
            r.p.hue = i % 2 ? 195 : 280;
            r.p.sat = 0.88;
            r.p.prism = 1;
        });
        lasers.forEach((r, i) => {
            r.p.dim = 0.95;
            r.p.pattern = T < 21 ? 20 : 23; // Tunnel de carrés fuyants -> Prisme triangulaire 3D
            r.p.direction = i === 0 ? 1 : -1;
            r.p.hue = i === 0 ? 185 : 295;
            r.p.colorMode = 0;
            r.p.speed = 0.55;
            r.p.scan = 0.82;
            r.p.evolution = 0.85;
            r.p.persistence = 1;
        });
        washes.forEach((r) => { r.p.dim = 0.38; r.p.hue = 245; r.p.sat = 0.9; r.p.zoom = 0.8; });
        return { cue: 'Cathédrale · tunnels & prismes laser', plume: 0.85 };
    }
    if (T < 42) {
        // MOMENT MÉMORABLE : Grande Rosace & Spirographe dans une épaisse volute + herse de rouleau
        lyres.forEach((r, i, a) => {
            r.p.dim = 0.72;
            r.p.pan = (i / (a.length - 1) - 0.5) * 1.3;
            r.p.tilt = -0.22;
            r.p.zoom = 0.18;
            r.p.gobo = 6;
            r.p.goboRot = 0.35 * (i % 2 ? 1 : -1);
            r.p.hue = 190;
            r.p.sat = 0.55;
        });
        roll.forEach((r) => { r.p.dim = 0.82; r.p.roll = 1; r.p.speed = 0.4; r.p.hue = 45; r.p.sat = 0.65; });
        lasers.forEach((r, i) => {
            r.p.dim = 1.0;
            r.p.pattern = i === 0 ? 28 : 27; // Mandala double couronne + Spirographe
            r.p.direction = i === 0 ? 1 : -1;
            r.p.colorMode = 2; // Spectre RGB
            r.p.hue = 160;
            r.p.speed = 0.42;
            r.p.scan = 0.88;
            r.p.evolution = 0.9;
            r.p.persistence = 1;
        });
        ellip.forEach((r) => { r.p.dim = 0.55; r.p.gobo = 3; r.p.goboRot = 0.2; r.p.temp = 0.7; });
        return { cue: 'La Rosace dans la volute dense', plume: 1.0 };
    }
    if (T < 44) {
        // Blackout net avant le drop final !
        return { cue: 'Blackout suspendu', plume: 0.8 };
    }
    if (T < 62) {
        // Drop symphonique polychrome : toutes les couches équilibrées en HDR (sans saturer en blanc plat)
        lyres.forEach((r, i) => {
            r.p.dim = 0.88;
            r.p.pan = Math.sin((b * Math.PI) / 4 + i * 0.95) * 0.9;
            r.p.tilt = 0.15 * Math.sin(b * Math.PI * 0.5 + i);
            r.p.zoom = 0.36;
            r.p.hue = (i * 52 + b * 14) % 360;
            r.p.sat = 0.9;
            r.p.prism = i % 2 === 0 ? 2 : 0; // Prisme 5x !
        });
        pars.forEach((r, i) => { r.p.dim = 0.25 + 0.3 * pulse; r.p.hue = (200 + i * 24) % 360; r.p.sat = 0.9; });
        scans.forEach((r, i) => { r.p.dim = 0.7; r.p.pan = Math.sin(t * 3.2 + i * 2) * 0.8; r.p.hue = 38; r.p.sat = 0.4; });
        lasers.forEach((r, i) => {
            r.p.dim = 0.92;
            r.p.pattern = T < 53 ? 16 : 38; // Galaxie 3 bras -> Morphing Cercle-Carré-Étoile
            r.p.direction = i === 0 ? 1 : -1;
            r.p.colorMode = 1;
            r.p.hue = 135;
            r.p.speed = 0.6;
            r.p.scan = 0.85;
            r.p.evolution = 0.9;
            r.p.persistence = 1;
        });
        blind.forEach((r) => { r.p.dim = Math.floor(b) % 8 === 0 ? pulse * 0.65 : 0; r.p.sat = 0.2; r.p.hue = 42; });
        return { cue: 'Apothéose · prismes 5× & galaxie laser', plume: 0.72 };
    }
    const f = 1 - sm(62, 72, T);
    lyres.forEach((r, i, a) => {
        r.p.dim = 0.65 * f;
        r.p.pan = (i / (a.length - 1) - 0.5) * 1.1;
        r.p.zoom = 0.3;
        r.p.sat = 0.2;
        r.p.hue = 200;
    });
    return { cue: 'Sortie cathédrale', plume: 0.35 };
}
// ============================================================================
// CLUB 1 — « LA TRAVERSÉE » (House / Melodic Club, 126 BPM, 72 s)
// Plafond bas, groove cyan/magenta, LA FIGURE (6 lyres) qui traverse la piste
// escortée d'un ruban de Möbius laser, rupture UV puis final solaire.
// ============================================================================
function clubTraversee(t, rigs) {
    const T = t % 72;
    const b = (t * 126) / 60;
    const pulse = Math.exp(-frac(b) * 5.0);
    blackout(rigs);
    const pars = tag(rigs, 'par');
    const lyres = tag(rigs, 'lyre');
    const washes = tag(rigs, 'wash');
    const ball = tag(rigs, 'ball');
    const lasers = tag(rigs, 'laser');
    const multi = tag(rigs, 'multi');
    const matrix = tag(rigs, 'matrix');
    const bars = tag(rigs, 'bar');
    const uv = tag(rigs, 'uv');
    const blind = tag(rigs, 'blind');
    if (T < 10) {
        // Intro bleue proche de la piste + nappe laser horizontale dans la volute
        pars.forEach((r) => { r.p.dim = 0.35; r.p.hue = 225; r.p.sat = 0.9; });
        ball.forEach((r) => { r.p.dim = 0.65; r.p.speed = 0.18; });
        lasers[0].p.dim = 0.78;
        lasers[0].p.pattern = 0; // Nappe horizontale
        lasers[0].p.hue = 195;
        lasers[0].p.colorMode = 0;
        lasers[0].p.speed = 0.3;
        lasers[0].p.scan = 0.9;
        lasers[0].p.evolution = 0.75;
        lasers[0].p.persistence = 1;
        matrix.forEach((r) => { r.p.dim = 0.45; r.p.hue = 265; r.p.pattern = 0; r.p.amount = 0.45; });
        return { cue: 'Intro club · nappe basse dans la brume', plume: 0.65 };
    }
    if (T < 22) {
        // Groove House : alternance cyan / magenta sur les mesures + barres pixels
        const barIdx = Math.floor(b / 4);
        pars.forEach((r) => { r.p.dim = 0.28 + 0.45 * pulse; r.p.hue = barIdx % 2 ? 300 : 190; r.p.sat = 0.95; });
        lyres.forEach((r, i) => {
            r.p.dim = 0.85;
            r.p.pan = Math.sin((b * Math.PI) / 2 + i * 1.4) * 0.85;
            r.p.tilt = 0.2 * Math.cos((b * Math.PI) / 2 + i);
            r.p.zoom = 0.35;
            r.p.hue = barIdx % 2 ? 305 : 185;
            r.p.sat = 0.95;
        });
        bars.forEach((r) => { r.p.dim = 0.9; r.p.pattern = 1; r.p.hue = 195; r.p.speed = 0.7; });
        matrix.forEach((r) => { r.p.dim = 0.72; r.p.pattern = 1; r.p.hue = 300; r.p.amount = 0.75; r.p.speed = 0.55; });
        ball.forEach((r) => { r.p.dim = 0.8; r.p.speed = 0.45; });
        lasers.forEach((r, i) => {
            r.p.dim = 0.72;
            r.p.pattern = 31; // Onde stationnaire
            r.p.direction = i === 0 ? 1 : -1;
            r.p.hue = 165;
            r.p.colorMode = 0;
            r.p.speed = 0.45;
            r.p.scan = 0.8;
        });
        return { cue: 'Groove House · piste colorée', plume: 0.5 };
    }
    if (T < 36) {
        // MOMENT MÉMORABLE : La Figure sculptée par 6 lyres traverse la piste + Ruban de Möbius laser !
        const u = clamp((T - 22) / 14, 0, 1);
        const px = lerp(210, 1390, sm(0, 1, u));
        const py = 650 - 75 * Math.sin(u * Math.PI);
        const pts = [[0, -155], [0, -100], [-28, -45], [28, -45], [-30, 32], [30, 32]];
        lyres.forEach((r, i) => {
            r.p.dim = 0.98;
            r.p.zoom = 0.32;
            r.p.sat = i === 0 ? 0.05 : 0.95;
            r.p.hue = 188;
            aimAt(r, CLUB_SCENE, px + pts[i][0], py + pts[i][1]);
        });
        lasers[0].p.dim = 0.85;
        lasers[0].p.pattern = 35; // Ruban de Möbius (Infini)
        lasers[0].p.hue = 295;
        lasers[0].p.colorMode = 1;
        lasers[0].p.speed = 0.4;
        lasers[0].p.scan = 0.72;
        lasers[0].p.pan = (px - 800) / CLUB_SCENE.spreadX * 0.5;
        lasers[0].p.evolution = 0.85;
        lasers[0].p.persistence = 1;
        washes.forEach((r) => { r.p.dim = 0.22; r.p.hue = 265; r.p.sat = 0.85; });
        return { cue: 'La Figure & le ruban de Möbius traversent la piste', plume: 0.82 };
    }
    if (T < 45) {
        // Noir bref puis rupture UV + boule lente + papillon laser
        if (T < 36.7)
            return { cue: 'Noir club' };
        uv.forEach((r) => { r.p.dim = 1; });
        ball.forEach((r) => { r.p.dim = 0.45; r.p.speed = 0.08; });
        lasers[1].p.dim = 0.72;
        lasers[1].p.pattern = 37; // Papillon / Ailes polaires
        lasers[1].p.hue = 285;
        lasers[1].p.colorMode = 0;
        lasers[1].p.speed = 0.28;
        lasers[1].p.scan = 0.7;
        return { cue: 'Rupture UV · fluorescence & ailes laser', plume: 0.45 };
    }
    if (T < 62) {
        // Drop final club
        lyres.forEach((r, i) => {
            r.p.dim = 0.9;
            r.p.pan = Math.sin((b * Math.PI) / 2 + i * 0.85) * 0.92;
            r.p.tilt = 0.16 * Math.cos(b * Math.PI + i);
            r.p.zoom = 0.45;
            r.p.hue = (b * 32 + i * 42) % 360;
            r.p.sat = 0.92;
            r.p.prism = i % 2 ? 1 : 0;
        });
        pars.forEach((r, i) => { r.p.dim = 0.35 + 0.35 * pulse; r.p.hue = (b * 28 + i * 35) % 360; r.p.sat = 0.92; });
        multi.forEach((r) => { r.p.dim = 0.82; r.p.speed = 0.65; r.p.hue = (b * 25) % 360; r.p.sat = 0.95; });
        matrix.forEach((r) => { r.p.dim = 0.85; r.p.pattern = 2; r.p.speed = 0.75; r.p.amount = 0.9; });
        bars.forEach((r) => { r.p.dim = 0.88; r.p.pattern = 2; r.p.speed = 0.6; });
        lasers.forEach((r, i) => {
            r.p.dim = 0.9;
            r.p.pattern = i === 0 ? 13 : 24; // Double hélice + Rosace 4 pétales
            r.p.direction = i === 0 ? 1 : -1;
            r.p.colorMode = 2;
            r.p.speed = 0.58;
            r.p.scan = 0.82;
            r.p.evolution = 0.85;
            r.p.persistence = 1;
        });
        blind.forEach((r) => { r.p.dim = Math.floor(b) % 8 === 0 ? pulse * 0.72 : 0; r.p.sat = 0.15; r.p.hue = 38; });
        return { cue: 'Drop club · double hélice & pixels', plume: 0.7 };
    }
    const f = 1 - sm(62, 72, T);
    washes.forEach((r) => { r.p.dim = 0.55 * f; r.p.hue = 32; r.p.sat = 0.72; });
    ball.forEach((r) => { r.p.dim = 0.65 * f; r.p.speed = 0.12; });
    return { cue: 'Sortie ambre', plume: 0.25 };
}
// ============================================================================
// CLUB 2 — « PRESSION BASSE » (Techno / Warehouse, 136 BPM, 72 s)
// Montée stricte par couches mécaniques (rouge profond / blanc glacé / cyan),
// plafond liquide de fumée découpé par doubles nappes & grilles, blackout & impact.
// ============================================================================
function clubPressionBasse(t, rigs) {
    const T = t % 72;
    const b = (t * 136) / 60;
    const pulse = Math.exp(-frac(b) * 6.0);
    blackout(rigs);
    const lyres = tag(rigs, 'lyre');
    const scans = tag(rigs, 'scan');
    const bars = tag(rigs, 'bar');
    const matrix = tag(rigs, 'matrix');
    const lasers = tag(rigs, 'laser');
    const uv = tag(rigs, 'uv');
    const blind = tag(rigs, 'blind');
    const strobe = tag(rigs, 'strobe');
    if (T < 12) {
        // Couche 1 : un seul laser rouge profond qui trace une double nappe croisée dans la fumée
        lasers[0].p.dim = 0.95;
        lasers[0].p.pattern = 2; // Double nappe croisée (X)
        lasers[0].p.hue = 2;
        lasers[0].p.sat = 1;
        lasers[0].p.colorMode = 0;
        lasers[0].p.speed = 0.35;
        lasers[0].p.scan = 0.9;
        lasers[0].p.evolution = 0.7;
        lasers[0].p.persistence = 1;
        uv.forEach((r) => { r.p.dim = 0.35; });
        return { cue: 'Couche 1 · nappe laser rouge rasante', plume: 0.85 };
    }
    if (T < 24) {
        // Couche 2 : ajout des scanners miroir blancs + barres LED en poursuite sèche
        lasers.forEach((r, i) => {
            r.p.dim = 0.9;
            r.p.pattern = 4; // Échelle de plans parallèles
            r.p.direction = i === 0 ? 1 : -1;
            r.p.hue = i === 0 ? 0 : 195;
            r.p.colorMode = 0;
            r.p.speed = 0.55;
            r.p.scan = 0.88;
            r.p.evolution = 0.85;
            r.p.persistence = 0.95;
        });
        scans.forEach((r, i) => {
            r.p.dim = 0.95 * (0.4 + 0.6 * pulse);
            r.p.pan = Math.sin(b * Math.PI * 0.5 + i * Math.PI) * 0.85;
            r.p.speed = 0.8;
            r.p.scan = 0.7;
            r.p.sat = 0;
        });
        bars.forEach((r) => { r.p.dim = 0.85; r.p.pattern = 1; r.p.hue = 0; r.p.sat = 1; r.p.speed = 0.85; });
        return { cue: 'Couche 2 · scanners blancs & barres rouges', plume: 0.75 };
    }
    if (T < 38) {
        // MOMENT MÉMORABLE : L'Onde de Fumée — grille fuyante + 6 beams mécaniques en balayage de phase
        const k = sm(24, 37, T);
        lyres.forEach((r, i) => {
            const stepOn = Math.floor(b) % 6 === i || k > 0.55;
            r.p.dim = stepOn ? (0.5 + 0.5 * pulse) : 0.15;
            r.p.pan = Math.sin(b * Math.PI * 0.25 + i * 0.55) * 0.8;
            r.p.tilt = -0.15 + 0.25 * Math.sin(T * 1.2 + i);
            r.p.zoom = 0.16;
            r.p.sat = i % 3 === 0 ? 0 : 0.95;
            r.p.hue = i % 2 === 0 ? 355 : 192;
        });
        lasers.forEach((r, i) => {
            r.p.dim = 0.96;
            r.p.pattern = T < 31 ? 21 : 18; // Perspective fuyante -> Grille cartésienne ondulante
            r.p.direction = i === 0 ? 1 : -1;
            r.p.hue = i === 0 ? 190 : 358;
            r.p.colorMode = 0;
            r.p.speed = 0.62;
            r.p.scan = 0.92;
            r.p.evolution = 0.9;
            r.p.persistence = 1;
        });
        matrix.forEach((r) => { r.p.dim = 0.75 * k; r.p.pattern = 3; r.p.hue = 0; r.p.speed = 0.8; r.p.amount = 0.6; });
        return { cue: 'L’Onde de Fumée · grille laser & montée mécanique', plume: 1.0 };
    }
    if (T < 41) {
        // Tension extrême : un seul trait cardio laser vert/blanc avant le choc !
        if (T < 39.2)
            return { cue: 'Suspension avant impact', gap: 0.75 };
        lasers[0].p.dim = 1.0;
        lasers[0].p.pattern = 34; // Onde cardio / Pulsation
        lasers[0].p.colorMode = 3;
        lasers[0].p.speed = 0.85;
        lasers[0].p.scan = 0.92;
        lasers[0].p.evolution = 1;
        return { cue: 'Impulsion', gap: 0.7 };
    }
    if (T < 60) {
        // Accent collectif Warehouse : beams blancs/cyan/rouge synchronisés, tunnel carré, stroboscope (uniquement si autorisé)
        const barIdx = Math.floor(b / 4);
        lyres.forEach((r, i) => {
            r.p.dim = 0.95 * (0.45 + 0.55 * pulse);
            r.p.pan = (i < 3 ? 1 : -1) * Math.sin(b * Math.PI * 0.5) * 0.92;
            r.p.tilt = 0.12 * Math.cos(b * Math.PI);
            r.p.zoom = 0.22;
            r.p.hue = barIdx % 2 ? 190 : 356;
            r.p.sat = i % 2 ? 0 : 0.95;
            r.p.prism = barIdx % 2 ? 1 : 0;
        });
        scans.forEach((r, i) => { r.p.dim = 0.85; r.p.pan = Math.sin(t * 4.5 + i * 2) * 0.9; r.p.sat = 0; });
        lasers.forEach((r, i) => {
            r.p.dim = 0.95;
            r.p.pattern = T < 51 ? 20 : 14; // Tunnel de carrés -> Vortex logarithmique
            r.p.direction = i === 0 ? 1 : -1;
            r.p.hue = i === 0 ? 190 : 355;
            r.p.colorMode = 1;
            r.p.speed = 0.75;
            r.p.scan = 0.88;
            r.p.evolution = 0.9;
            r.p.persistence = 1;
        });
        bars.forEach((r) => { r.p.dim = 0.9; r.p.pattern = 3; r.p.hue = 190; r.p.speed = 0.9; });
        strobe.forEach((r) => { r.p.dim = Math.floor(b) % 8 === 0 ? 0.85 : 0; r.p.strobe = 0.7; });
        blind.forEach((r) => { r.p.dim = Math.floor(b) % 16 === 0 ? pulse * 0.85 : 0; r.p.sat = 0; });
        return { cue: 'Impact Warehouse · vortex & faisceaux croisés', plume: 0.8 };
    }
    const f = 1 - sm(60, 72, T);
    lasers[0].p.dim = 0.7 * f;
    lasers[0].p.pattern = 0;
    lasers[0].p.hue = 0;
    lasers[0].p.speed = 0.2;
    lasers[0].p.scan = 0.85;
    uv.forEach((r) => { r.p.dim = 0.6 * f; });
    return { cue: 'Décompression', plume: 0.4 };
}
// ============================================================================
// CLUB 3 — « NÉBULEUSE » (Deep / After-Hours Disco-Cosmique, 112 BPM, 68 s)
// Sensuel, organique, UV + boule à facettes, wash veloutés turquoise/magenta/ambre,
// floraison de mandalas, fleurs, Lissajous et rubans tressés dans la brume.
// ============================================================================
function clubNebuleuse(t, rigs) {
    const T = t % 68;
    const b = (t * 112) / 60;
    const pulse = Math.exp(-frac(b) * 4.0);
    blackout(rigs);
    const washes = tag(rigs, 'wash');
    const pars = tag(rigs, 'par');
    const lyres = tag(rigs, 'lyre');
    const ball = tag(rigs, 'ball');
    const multi = tag(rigs, 'multi');
    const lasers = tag(rigs, 'laser');
    const matrix = tag(rigs, 'matrix');
    const uv = tag(rigs, 'uv');
    if (T < 14) {
        // Bain UV + boule à facettes lente + Fleur en éclosion au laser
        const k = sm(0, 4, T);
        uv.forEach((r) => { r.p.dim = 0.9 * k; });
        ball.forEach((r) => { r.p.dim = 0.95 * k; r.p.speed = 0.22; r.p.temp = 0.6; });
        washes.forEach((r, i) => { r.p.dim = 0.42 * k; r.p.hue = 285 + i * 22; r.p.sat = 0.85; r.p.zoom = 0.9; });
        lasers[0].p.dim = 0.85 * k;
        lasers[0].p.pattern = 29; // Fleur en éclosion
        lasers[0].p.hue = 305;
        lasers[0].p.colorMode = 1;
        lasers[0].p.speed = 0.3;
        lasers[0].p.scan = 0.78;
        lasers[0].p.evolution = 0.9;
        lasers[0].p.persistence = 1;
        return { cue: 'Nébuleuse · UV, boule à facettes & fleur laser', plume: 0.6 };
    }
    if (T < 30) {
        // Groove cosmique : Lissajous 3:2 & 5:4 en contre-rotation + nappes turquoise/corail
        washes.forEach((r, i) => {
            r.p.dim = 0.62;
            r.p.hue = (175 + i * 55 + T * 6) % 360;
            r.p.sat = 0.82;
            r.p.zoom = 0.88;
            r.p.pan = Math.sin(T * 0.35 + i * 1.4) * 0.45;
        });
        pars.forEach((r, i) => { r.p.dim = 0.32 + 0.22 * pulse; r.p.hue = (310 + i * 20) % 360; r.p.sat = 0.85; });
        ball.forEach((r) => { r.p.dim = 0.95; r.p.speed = 0.36; });
        lasers.forEach((r, i) => {
            r.p.dim = 0.88;
            r.p.pattern = i === 0 ? 32 : 33; // Lissajous 3:2 + Lissajous 5:4
            r.p.direction = i === 0 ? 1 : -1;
            r.p.hue = i === 0 ? 175 : 320;
            r.p.colorMode = 0;
            r.p.speed = 0.38;
            r.p.scan = 0.8;
            r.p.evolution = 0.85;
            r.p.persistence = 0.92;
        });
        matrix.forEach((r) => { r.p.dim = 0.55; r.p.pattern = 2; r.p.speed = 0.3; r.p.amount = 0.65; });
        return { cue: 'Cosmique · tissage Lissajous & wash veloutés', plume: 0.55 };
    }
    if (T < 46) {
        // MOMENT MÉMORABLE : La Floraison — UV pur, boule brillante, Mandala + Spirographe en sens inverses dans la volute !
        uv.forEach((r) => { r.p.dim = 0.95; });
        ball.forEach((r) => { r.p.dim = 1.0; r.p.speed = 0.42; });
        lasers.forEach((r, i) => {
            r.p.dim = 0.96;
            r.p.pattern = i === 0 ? 28 : 27; // Mandala double couronne + Spirographe
            r.p.direction = i === 0 ? 1 : -1;
            r.p.colorMode = 2; // Spectre RGB
            r.p.hue = 190 + i * 120;
            r.p.speed = 0.36;
            r.p.scan = 0.86;
            r.p.evolution = 0.95;
            r.p.persistence = 1;
        });
        lyres.forEach((r, i) => {
            r.p.dim = 0.45;
            r.p.pan = Math.sin(T * 0.4 + i * 1.1) * 0.7;
            r.p.tilt = -0.1;
            r.p.zoom = 0.55;
            r.p.hue = i % 2 ? 175 : 315;
            r.p.sat = 0.85;
            r.p.gobo = 4;
            r.p.goboRot = 0.15;
        });
        return { cue: 'La Floraison · mandala & spirographe en volute', plume: 0.95 };
    }
    if (T < 59) {
        // Apogée disco-cosmique : multi-faisceaux + ruban tressé double + rayons chauds dorés/magenta
        multi.forEach((r) => { r.p.dim = 0.92; r.p.speed = 0.42; r.p.hue = (T * 22) % 360; r.p.sat = 0.9; });
        ball.forEach((r) => { r.p.dim = 1.0; r.p.speed = 0.55; });
        washes.forEach((r, i) => { r.p.dim = 0.65; r.p.hue = i === 1 ? 36 : 310; r.p.sat = 0.8; r.p.zoom = 0.9; });
        lyres.forEach((r, i) => {
            r.p.dim = 0.78;
            r.p.pan = Math.sin(T * 0.7 + i * 1.05) * 0.82;
            r.p.tilt = 0.15 * Math.cos(T * 0.5 + i);
            r.p.zoom = 0.35;
            r.p.hue = i % 2 ? 40 : 185;
            r.p.sat = 0.85;
            r.p.prism = 1;
        });
        lasers.forEach((r, i) => {
            r.p.dim = 0.88;
            r.p.pattern = i === 0 ? 36 : 39; // Ruban tressé double + Vague liquide
            r.p.direction = i === 0 ? 1 : -1;
            r.p.hue = i === 0 ? 38 : 180;
            r.p.colorMode = 1;
            r.p.speed = 0.42;
            r.p.scan = 0.88;
        });
        return { cue: 'Élan disco · rubans tressés & gerbes', plume: 0.65 };
    }
    const f = 1 - sm(59, 68, T);
    ball.forEach((r) => { r.p.dim = 0.9 * f; r.p.speed = 0.12; });
    uv.forEach((r) => { r.p.dim = 0.7 * f; });
    return { cue: 'Dérive stellaire', plume: 0.3 };
}
// ============================================================================
// CATALOGUE DES 6 TABLEAUX (3 CONCERT + 3 CLUB)
// ============================================================================
const SHOWS = [
    // ─── CONCERT (3) ───
    {
        id: 'concert_emergence',
        room: 'concert',
        name: 'Émergence',
        subtitle: 'Arena Rock · 96 BPM',
        tagline: 'Une silhouette isolée dans la brume, puis toute la scène s’ouvre avec gobos et lasers.',
        memorable: 'Poursuite ciselée sur le chanteur suivie de l’ouverture totale et de la convergence dorée.',
        scene: CONCERT_SCENE,
        bpm: 96,
        loop: 72,
        haze: 0.48,
        turbulence: 0.65,
        style: 'arena',
        plan: concertPlan,
        layers: (s) => ({
            pad: true,
            kick: (s >= 8 && s < 26) || (s >= 38 && s < 50) || (s >= 57 && s < 66),
            snare: (s >= 14 && s < 26) || (s >= 38 && s < 50) || (s >= 57 && s < 66),
            hat: (s >= 12 && s < 26) || (s >= 38 && s < 50) || (s >= 57 && s < 66),
            bass: (s >= 14 && s < 26) || (s >= 38 && s < 50) || (s >= 57 && s < 66),
            arp: (s >= 18 && s < 50),
            stab: false,
            energy: s >= 38 && s < 50 ? 0.95 : 0.55,
        }),
        update: concertEmergence,
    },
    {
        id: 'concert_clairobscur',
        room: 'concert',
        name: 'Clair-Obscur',
        subtitle: 'Intime & Cinématique · 74 BPM',
        tagline: 'Transitions longues, blancs chauds 2800 K contre bleu glacier, découpes feuillage et rayon solitaire.',
        memorable: 'Un seul rayon laser blanc-bleu perce lentement une trouée d’air clair pendant un silence suspendu.',
        scene: { ...CONCERT_SCENE, bpm: 74 },
        bpm: 74,
        loop: 68,
        haze: 0.36,
        turbulence: 0.82,
        style: 'intime',
        plan: concertPlan,
        layers: (s) => ({
            pad: s < 26.5 || s >= 31,
            kick: (s >= 12 && s < 26) || (s >= 44 && s < 58),
            snare: false,
            hat: false,
            bass: (s >= 14 && s < 26) || (s >= 44 && s < 58),
            arp: s < 26 || (s >= 33 && s < 60),
            stab: false,
            energy: s >= 44 && s < 58 ? 0.65 : 0.3,
        }),
        update: concertClairObscur,
    },
    {
        id: 'concert_cathedrale',
        room: 'concert',
        name: 'Cathédrale Laser',
        subtitle: 'Électro-Symphonique · 118 BPM',
        tagline: 'Voûte d’ogives en beams symétriques, tunnels 3D, rosace géante dans la fumée et prismes 5×.',
        memorable: 'Mandala et spirographe laser géants révélés en relief par une épaisse volute avant un blackout net.',
        scene: { ...CONCERT_SCENE, bpm: 118 },
        bpm: 118,
        loop: 72,
        haze: 0.58,
        turbulence: 0.72,
        style: 'cathedral',
        plan: concertPlan,
        layers: (s) => ({
            pad: s < 42 || s >= 44,
            kick: (s >= 14 && s < 42) || (s >= 44 && s < 62),
            snare: (s >= 28 && s < 42) || (s >= 44 && s < 62),
            hat: (s >= 14 && s < 42) || (s >= 44 && s < 62),
            bass: (s >= 14 && s < 42) || (s >= 44 && s < 62),
            arp: s < 42 || (s >= 44 && s < 64),
            stab: s >= 44 && s < 62,
            energy: s >= 44 && s < 62 ? 1.0 : s >= 28 ? 0.8 : 0.45,
        }),
        update: concertCathedrale,
    },
    // ─── CLUB (3) ───
    {
        id: 'club_traversee',
        room: 'club',
        name: 'La Traversée',
        subtitle: 'Melodic House · 126 BPM',
        tagline: 'Plafond bas, piste vibrante : six lyres sculptent une figure mobile escortée d’un ruban de Möbius.',
        memorable: 'La figure lumineuse fend la foule de gauche à droite, puis bascule dans une rupture UV fluorescente.',
        scene: { ...CLUB_SCENE, bpm: 126 },
        bpm: 126,
        loop: 72,
        haze: 0.55,
        turbulence: 0.68,
        style: 'house',
        plan: clubPlan,
        layers: (s) => ({
            pad: true,
            kick: (s >= 10 && s < 36) || (s >= 45 && s < 62),
            snare: (s >= 14 && s < 36) || (s >= 45 && s < 62),
            hat: (s >= 10 && s < 36) || (s >= 45 && s < 62),
            bass: (s >= 10 && s < 36) || (s >= 45 && s < 62),
            arp: false,
            stab: (s >= 22 && s < 36) || (s >= 45 && s < 62),
            energy: s >= 45 && s < 62 ? 0.92 : 0.6,
        }),
        update: clubTraversee,
    },
    {
        id: 'club_pression',
        room: 'club',
        name: 'Pression Basse',
        subtitle: 'Techno Warehouse · 136 BPM',
        tagline: 'Palette tendue rouge/blanc/cyan, montée mécanique par couches, grilles laser dans un plafond de fumée.',
        memorable: 'L’Onde de Fumée sculpte le plafond bas avant un silence tendu et un impact collectif synchronisé.',
        scene: { ...CLUB_SCENE, bpm: 136 },
        bpm: 136,
        loop: 72,
        haze: 0.68,
        turbulence: 0.78,
        style: 'techno',
        plan: clubPlan,
        layers: (s) => ({
            pad: s < 38,
            kick: (s >= 12 && s < 38) || (s >= 41 && s < 60),
            snare: (s >= 24 && s < 38) || (s >= 41 && s < 60),
            hat: (s >= 12 && s < 38) || (s >= 41 && s < 60),
            bass: (s >= 12 && s < 38) || (s >= 41 && s < 60),
            arp: (s >= 24 && s < 38) || (s >= 41 && s < 60),
            stab: s >= 41 && s < 60,
            energy: s >= 41 && s < 60 ? 1.0 : clamp((s - 12) / 26, 0.2, 0.9),
        }),
        update: clubPressionBasse,
    },
    {
        id: 'club_nebuleuse',
        room: 'club',
        name: 'Nébuleuse',
        subtitle: 'Disco-Cosmique · 112 BPM',
        tagline: 'UV profond, boule à facettes, wash veloutés turquoise/magenta et floraison de mandalas laser.',
        memorable: 'Deux lasers tracent un mandala et un spirographe en contre-rotation à travers des volutes lentes.',
        scene: { ...CLUB_SCENE, bpm: 112 },
        bpm: 112,
        loop: 68,
        haze: 0.52,
        turbulence: 0.75,
        style: 'cosmic',
        plan: clubPlan,
        layers: (s) => ({
            pad: true,
            kick: s >= 14 && s < 59,
            snare: s >= 20 && s < 59,
            hat: s >= 14 && s < 59,
            bass: s >= 14 && s < 59,
            arp: s < 62,
            stab: false,
            energy: s >= 46 && s < 59 ? 0.88 : 0.55,
        }),
        update: clubNebuleuse,
    },
];

for (const sh of [...two, ...one]) {
    const room = sh.venue ?? sh.id;
    SHOWS.push({ ...sh, room, id: 'bis' + sh.id, name: sh.venue ? sh.name : 'Première · ' + sh.name, subtitle: sh.moment || 'Création originale', turbulence: .75, loop: sh.duration || 60, second: true,
        plan: () => sh.plan().map(r => ({ ...r, p: { ...makeParams(PROFILE_MAP[r.profileId]), ...r.p } })),
        update(t, rigs) {
            const cue = sh.update(t, rigs);
            for (const r of rigs)
                if (r.profileId === 'laser_sim') {
                    r.p.pattern = 40 + Math.round(r.p.laser || 0);
                    r.p.direction = r.p.dir >= .5 ? -1 : 1;
                }
            return { cue };
        } });
}
for (const room of ['concert', 'club']) {
    const club = room === 'club';
    SHOWS.push({ room, id: 'retro' + room, name: club ? 'Minuit magnétique' : 'Contre-jour', subtitle: 'Théâtre graphique', tagline: 'Les silhouettes de la première version, en animation dessinée.', retro: true, bpm: club ? 128 : 72, loop: club ? 64 : 72, haze: .5, turbulence: .5, style: room, plan: () => [], update: t => ({ cue: (club ? clubFrame : concertFrame)(t).phase }) });
}

return {
  SHOWS,
};
});

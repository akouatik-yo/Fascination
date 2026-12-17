/* Lumière — Programmes, deuxième collection (2/3) : première série de spectacles.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('programmesUn', function (interne) {
const { CONCERT_SCENE, CLUB_SCENE, concertPlan, clubPlan } = interne.programmesBase;

// ---------------------------------------------------------------------------
// src/second/one (d'origine) — programmes de la première partie de la deuxième collection
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => {
    const k = clamp((x - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
};
const frac = (x) => x - Math.floor(x);
// Remet toutes les intensités à zéro : chaque cue allume ensuite ce qu'elle veut.
function blackout(rigs) {
    for (const r of rigs)
        r.p.dim = 0;
}
function tag(rigs, name) {
    return rigs.filter((r) => r.tag === name);
}
// Oriente un appareil motorisé vers un point précis de la scène.
function aimAt(r, scene, tx, ty) {
    r.p.pan = clamp((tx - r.aimX) / scene.spreadX, -1, 1);
    r.p.tilt = clamp((ty - r.aimY) / scene.spreadY, -1, 1);
}
// ─────────────── CONCERT ───────────────
// 60 s : silhouette isolée → ouverture → montée → accent → ballade → drop → rupture → final → fondu
function concertUpdate(t, rigs) {
    const T = t % 60;
    const b = (t * CONCERT_SCENE.bpm) / 60;
    const pulse = Math.exp(-frac(b) * 5);
    blackout(rigs);
    const follow = tag(rigs, 'follow');
    const pars = tag(rigs, 'par');
    const back = tag(rigs, 'back');
    const fres = tag(rigs, 'fres');
    const lyres = tag(rigs, 'lyre');
    const washes = tag(rigs, 'wash');
    const scans = tag(rigs, 'scan');
    const roll = tag(rigs, 'roll');
    const laser = tag(rigs, 'laser');
    const ball = tag(rigs, 'ball');
    const multi = tag(rigs, 'multi');
    const cyc = tag(rigs, 'cyc');
    const blind = tag(rigs, 'blind');
    const strobe = tag(rigs, 'strobe');
    void strobe;
    const sc = CONCERT_SCENE;
    const spot = (k, zoom, iris) => {
        follow[0].p.dim = k;
        follow[0].p.zoom = zoom;
        follow[0].p.iris = iris;
        follow[0].p.temp = 0.2;
    };
    if (T < 6) {
        spot(sm(0, 2, T), 0.05, 0.55);
        back.forEach((r) => (r.p.dim = 0.25 * sm(0, 2, T)));
        return 'Silhouette isolée';
    }
    if (T < 14) {
        const k = sm(6, 8, T);
        spot(0.5, 0.1, 0.7);
        pars.forEach((r, i, a) => {
            r.p.dim = 0.8 * k;
            r.p.hue = ((i / a.length) * 300 + T * 10) % 360;
            r.p.sat = 0.9;
        });
        fres.forEach((r) => {
            r.p.dim = 0.9 * k;
            r.p.temp = 0.25;
        });
        lyres.forEach((r, i) => {
            r.p.dim = k;
            r.p.pan = Math.sin(T * 0.9 + i * 1.1) * 0.6;
            r.p.tilt = -0.2 + 0.25 * Math.sin(T * 0.5 + i);
            r.p.zoom = 0.4;
            r.p.hue = (T * 25 + i * 55) % 360;
            r.p.sat = 1;
            r.p.gobo = 0;
            r.p.prism = 0;
        });
        washes.forEach((r, i) => {
            r.p.dim = 0.9 * k;
            r.p.hue = (T * 18 + i * 90) % 360;
            r.p.sat = 0.85;
            r.p.pan = Math.sin(T * 0.3 + i) * 0.3;
        });
        cyc.forEach((r) => {
            r.p.dim = 0.9 * k;
            r.p.hue = lerp(210, 300, (T - 6) / 8);
            r.p.sat = 0.7;
        });
        return k < 1 ? 'Ouverture' : 'Ouverture de scène';
    }
    if (T < 20) {
        spot(0.4, 0.1, 0.7);
        pars.forEach((r, i) => {
            r.p.dim = 0.6 + 0.4 * pulse;
            r.p.hue = ((Math.floor(b / 4) * 40 + i * 20) % 360);
            r.p.sat = 0.9;
        });
        lyres.forEach((r, i) => {
            r.p.dim = 0.9;
            r.p.pan = Math.sin((b * Math.PI) / 2 + i * 1.3) * 0.85;
            r.p.tilt = 0.2 * Math.cos((b * Math.PI) / 2 + i);
            r.p.zoom = 0.3 + 0.3 * sm(14, 20, T);
            r.p.hue = (T * 30) % 360;
            r.p.sat = 1;
        });
        washes.forEach((r, i) => {
            r.p.dim = 0.7;
            r.p.pan = Math.sin((b * Math.PI) / 2 + i * 2) * 0.6;
            r.p.hue = (T * 22 + i * 70) % 360;
        });
        fres.forEach((r) => (r.p.dim = 0.9));
        scans.forEach((r, i) => {
            r.p.dim = 0.8;
            r.p.pan = Math.sin(t * 1.8 + i) * 0.7;
            r.p.speed = 0.6;
            r.p.scan = 0.5;
            r.p.sat = 0;
        });
        laser.forEach((r) => {
            r.p.dim = 0.7;
            r.p.speed = 0.3;
            r.p.scan = 0.4;
        });
        ball.forEach((r) => (r.p.dim = 0.5));
        return 'Montée';
    }
    if (T < 20.25) {
        // accent bref : tout passe en blanc pendant un quart de seconde
        pars.forEach((r) => {
            r.p.dim = 1;
            r.p.sat = 0;
        });
        lyres.forEach((r) => {
            r.p.dim = 1;
            r.p.sat = 0;
            r.p.zoom = 0.6;
        });
        washes.forEach((r) => {
            r.p.dim = 1;
            r.p.sat = 0;
        });
        fres.forEach((r) => (r.p.dim = 1));
        blind.forEach((r) => (r.p.dim = 1));
        return 'Accent';
    }
    if (T < 30) {
        // ballade : convergence lente sur le chanteur et transition de couleur
        const k = (T - 20.25) / 9.75;
        spot(1, 0.15, 0.5);
        lyres.forEach((r) => {
            r.p.dim = 0.9;
            r.p.pan = 0;
            r.p.tilt = 0;
            r.p.zoom = 0.35;
            r.p.hue = lerp(320, 40, k);
            r.p.sat = 0.9;
        });
        pars.forEach((r) => {
            r.p.dim = 0.45;
            r.p.hue = lerp(320, 40, k);
            r.p.sat = 0.8;
        });
        fres.forEach((r) => {
            r.p.dim = 0.5;
            r.p.temp = 0.1;
        });
        washes.forEach((r) => {
            r.p.dim = 0.6;
            r.p.hue = lerp(320, 40, k);
            r.p.sat = 0.8;
            r.p.pan = 0;
        });
        cyc.forEach((r) => {
            r.p.dim = 0.7;
            r.p.hue = lerp(300, 30, k);
            r.p.sat = 0.7;
        });
        return 'Ballade';
    }
    if (T < 38) {
        // drop : balayages synchronisés sur les temps, motifs qui tournent
        const gob = (Math.floor(b / 8) % 6) + 1;
        lyres.forEach((r, i) => {
            r.p.dim = 1;
            r.p.pan = Math.sin(b * Math.PI) * 0.9 * (i % 2 ? -1 : 1);
            r.p.tilt = 0.15 * Math.cos(b * Math.PI * 2 + i);
            r.p.zoom = 0.55;
            r.p.hue = (b * 40 + i * 50) % 360;
            r.p.sat = 1;
            r.p.gobo = gob;
            r.p.goboRot = frac(b / 16);
            r.p.prism = i % 3 === 0 ? 1 : 0;
        });
        pars.forEach((r, i) => {
            r.p.dim = 0.6 + 0.4 * pulse;
            r.p.hue = (b * 40 + i * 30) % 360;
            r.p.sat = 1;
        });
        washes.forEach((r) => {
            r.p.dim = 0.9 * (0.5 + 0.5 * pulse);
            r.p.hue = (b * 25) % 360;
            r.p.sat = 1;
        });
        scans.forEach((r, i) => {
            r.p.dim = 1;
            r.p.pan = Math.sin(t * 5 + i * 2) * 0.9;
            r.p.speed = 0.9;
            r.p.scan = 0.8;
            r.p.hue = (b * 60 + i * 180) % 360;
            r.p.sat = 1;
        });
        roll.forEach((r) => {
            r.p.dim = 1;
            r.p.roll = 0.8;
            r.p.pan = Math.sin((b * Math.PI) / 2) * 0.5;
            r.p.speed = 0.7;
            r.p.hue = 300;
            r.p.sat = 1;
        });
        ball.forEach((r) => {
            r.p.dim = 1;
            r.p.speed = 0.6;
        });
        multi.forEach((r) => {
            r.p.dim = 0.9;
            r.p.speed = 0.5;
            r.p.hue = (b * 30) % 360;
            r.p.sat = 1;
        });
        laser.forEach((r) => {
            r.p.dim = 1;
            r.p.speed = 0.8;
            r.p.scan = 0.6;
            r.p.pattern = 1;
            r.p.hue = 120;
            r.p.sat = 1;
        });
        cyc.forEach((r) => (r.p.dim = 0.3));
        blind.forEach((r) => (r.p.dim = Math.floor(b) % 8 === 0 ? pulse : 0));
        return 'Drop';
    }
    if (T < 44) {
        if (T < 38.5)
            return 'Rupture';
        // rupture : un seul faisceau sur le guitariste, le reste dans une brume bleutée
        spot(1, 0.2, 0.6);
        follow[0].p.pan = (560 - 800) / sc.spreadX;
        follow[1].p.dim = 0.35;
        follow[1].p.pan = 0.37;
        lyres.forEach((r) => {
            r.p.dim = 0.12;
            r.p.hue = 200;
            r.p.sat = 1;
        });
        return 'Rupture : le guitariste';
    }
    if (T < 52) {
        // final : lever progressif, éventail des lyres, accent blanc à 50 s
        const k = sm(44, 46, T);
        const kf = (T - 44) / 8;
        pars.forEach((r) => {
            r.p.dim = k;
            r.p.hue = lerp(190, 35, kf);
            r.p.sat = lerp(1, 0.3, kf);
        });
        lyres.forEach((r, i, a) => {
            r.p.dim = k;
            r.p.pan = (i / (a.length - 1) - 0.5) * 1.4;
            r.p.tilt = -0.1;
            r.p.zoom = 0.7;
            r.p.hue = 35;
            r.p.sat = 0.4;
            r.p.gobo = 0;
            r.p.prism = 0;
        });
        fres.forEach((r) => {
            r.p.dim = k;
            r.p.temp = 0.3;
        });
        washes.forEach((r) => {
            r.p.dim = k;
            r.p.hue = 30;
            r.p.sat = 0.6;
        });
        cyc.forEach((r) => {
            r.p.dim = k;
            r.p.hue = 30;
            r.p.sat = 0.7;
        });
        scans.forEach((r, i) => {
            r.p.dim = 0.6 * k;
            r.p.pan = Math.sin(t * 0.4 + i) * 0.9;
            r.p.sat = 0.3;
            r.p.hue = 35;
        });
        roll.forEach((r) => {
            r.p.dim = k;
            r.p.roll = 1;
            r.p.speed = 0.3;
            r.p.hue = 35;
            r.p.sat = 0.3;
        });
        ball.forEach((r) => (r.p.dim = 0.8 * k));
        follow[0].p.dim = 0.6 * k;
        follow[0].p.pan = 0;
        follow[0].p.zoom = 0.3;
        if (T >= 50 && T < 50.3)
            blind.forEach((r) => {
                r.p.dim = 1;
                r.p.sat = 0;
            });
        return T < 50 ? 'Final' : 'Final · accent';
    }
    // fondu lent vers le noir
    const f = 1 - sm(52, 60, T);
    for (const r of rigs)
        r.p.dim *= f;
    return 'Fondu au noir';
}
const concertLayers = (sec) => ({
    pad: true,
    kick: sec >= 8 && sec < 56,
    hat: sec >= 14 && sec < 56,
    bass: sec >= 30 && sec < 38,
    arp: sec >= 20 && sec < 38,
    stab: false,
});
// ─────────────── CLUB ───────────────
// 60 s : intro bleue → groove → la figure qui traverse → rupture UV → drop → sortie ambre
function clubUpdate(t, rigs) {
    const T = t % 60;
    const b = (t * CLUB_SCENE.bpm) / 60;
    const pulse = Math.exp(-frac(b) * 5);
    blackout(rigs);
    const pars = tag(rigs, 'par');
    const lyres = tag(rigs, 'lyre');
    const ball = tag(rigs, 'ball');
    const lasers = tag(rigs, 'laser');
    const multi = tag(rigs, 'multi');
    const matrix = tag(rigs, 'matrix');
    const bars = tag(rigs, 'bar');
    const uv = tag(rigs, 'uv');
    const blind = tag(rigs, 'blind');
    if (T < 8) {
        pars.forEach((r) => {
            r.p.dim = 0.35;
            r.p.hue = 230;
            r.p.sat = 0.9;
        });
        lyres.forEach((r, i) => {
            r.p.dim = 0.3;
            r.p.pan = Math.sin(t * 0.3 + i) * 0.8;
            r.p.tilt = 0.1;
            r.p.zoom = 0.3;
            r.p.hue = 220;
            r.p.sat = 1;
        });
        ball.forEach((r) => {
            r.p.dim = 0.6;
            r.p.speed = 0.15;
        });
        lasers.forEach((r) => {
            r.p.dim = 0.6;
            r.p.speed = 0.15;
            r.p.scan = 0.4;
            r.p.pattern = 1;
            r.p.hue = 220;
        });
        matrix.forEach((r) => {
            r.p.dim = 0.4;
            r.p.hue = 260;
            r.p.sat = 0.9;
            r.p.pattern = 0;
            r.p.amount = 0.4;
        });
        return 'Intro · lueur bleue';
    }
    if (T < 20) {
        const bar = Math.floor(b / 4);
        pars.forEach((r) => {
            r.p.dim = 0.3 + 0.7 * pulse;
            r.p.hue = bar % 2 ? 290 : 190;
            r.p.sat = 1;
        });
        lyres.forEach((r, i) => {
            r.p.dim = 0.9;
            r.p.pan = Math.sin((b * Math.PI) / 2 + i * 1.7) * 0.9;
            r.p.tilt = 0.25 * Math.cos((b * Math.PI) / 2 + i);
            r.p.zoom = 0.4;
            r.p.hue = bar % 2 ? 300 : 180;
            r.p.sat = 1;
            r.p.gobo = 0;
        });
        ball.forEach((r) => {
            r.p.dim = 0.9;
            r.p.speed = 0.5;
        });
        lasers.forEach((r) => {
            r.p.dim = 0.8;
            r.p.speed = 0.6;
            r.p.scan = 0.6;
            r.p.pattern = 1;
            r.p.hue = 140;
        });
        bars.forEach((r) => {
            r.p.dim = 1;
            r.p.pattern = 1;
            r.p.hue = 200;
            r.p.speed = 0.8;
        });
        matrix.forEach((r) => {
            r.p.dim = 0.8;
            r.p.pattern = 1;
            r.p.hue = 300;
            r.p.amount = 0.7;
            r.p.speed = 0.6;
        });
        return b % 4 < 0.5 ? 'Groove · temps forts' : 'Groove';
    }
    if (T < 32) {
        // la figure : six lyres dessinent un corps lumineux qui traverse la piste
        const u = clamp((T - 20) / 12, 0, 1);
        const px = lerp(220, 1380, sm(0, 1, u));
        const py = 640 - 70 * Math.sin(u * Math.PI);
        const pts = [[0, -150], [0, -100], [-22, -45], [22, -45], [-26, 30], [26, 30]];
        lyres.forEach((r, i) => {
            r.p.dim = 1;
            r.p.zoom = 0.5;
            r.p.gobo = 0;
            r.p.prism = 0;
            r.p.sat = i === 0 ? 0 : 1;
            r.p.hue = 190;
            aimAt(r, CLUB_SCENE, px + pts[i][0], py + pts[i][1]);
        });
        pars.forEach((r) => {
            r.p.dim = 0.15;
            r.p.hue = 260;
            r.p.sat = 0.8;
        });
        ball.forEach((r) => (r.p.dim = 0.4));
        lasers.forEach((r) => (r.p.dim = 0.3));
        return u < 0.2 ? 'La figure apparaît' : 'La figure traverse la piste';
    }
    if (T < 40) {
        // rupture UV : noir bref puis lumière noire et points qui brillent
        if (T < 32.4)
            return 'Noir';
        uv.forEach((r) => (r.p.dim = 1));
        ball.forEach((r) => {
            r.p.dim = 0.3;
            r.p.speed = 0.05;
        });
        lasers.forEach((r) => {
            r.p.dim = 0.25;
            r.p.speed = 0.1;
        });
        return 'Rupture UV';
    }
    if (T < 52) {
        // drop final : pixels, multi-faisceaux, lasers et flashs sur les temps de mesure
        pars.forEach((r, i) => {
            r.p.dim = 0.5 + 0.5 * pulse;
            r.p.hue = (b * 36 + i * 40) % 360;
            r.p.sat = 1;
        });
        lyres.forEach((r, i) => {
            r.p.dim = 1;
            r.p.pan = Math.sin((b * Math.PI) / 2 + i * 0.9) * 0.95;
            r.p.tilt = 0.15 * Math.cos(b * Math.PI + i);
            r.p.zoom = 0.55;
            r.p.hue = (b * 60 + i * 40) % 360;
            r.p.sat = 1;
            r.p.prism = i % 2 ? 1 : 0;
        });
        ball.forEach((r) => {
            r.p.dim = 1;
            r.p.speed = 0.9;
        });
        multi.forEach((r) => {
            r.p.dim = 1;
            r.p.speed = 0.7;
            r.p.hue = (b * 30) % 360;
            r.p.sat = 1;
        });
        lasers.forEach((r) => {
            r.p.dim = 1;
            r.p.speed = 0.9;
            r.p.scan = 0.8;
            r.p.pattern = 1;
            r.p.hue = 120;
            r.p.sat = 1;
        });
        matrix.forEach((r) => {
            r.p.dim = 1;
            r.p.pattern = 2;
            r.p.speed = 0.8;
            r.p.amount = 0.9;
            r.p.sat = 1;
        });
        bars.forEach((r) => {
            r.p.dim = 1;
            r.p.pattern = 2;
            r.p.speed = 0.6;
            r.p.sat = 1;
        });
        blind.forEach((r) => {
            r.p.dim = Math.floor(b) % 4 === 0 ? pulse : 0;
            r.p.sat = 0;
        });
        return 'Drop final';
    }
    // sortie : fondu vers l'ambre
    const f = 1 - sm(52, 60, T);
    lyres.forEach((r, i) => {
        r.p.dim = f;
        r.p.hue = 35;
        r.p.sat = 0.7;
        r.p.pan = Math.sin(t * 0.4 + i) * 0.5;
        r.p.zoom = 0.6;
    });
    pars.forEach((r) => {
        r.p.dim = 0.5 * f;
        r.p.hue = 30;
        r.p.sat = 0.8;
    });
    ball.forEach((r) => {
        r.p.dim = 0.5 * f;
        r.p.speed = 0.1;
    });
    return 'Sortie';
}
;
const clubLayers = (sec) => ({
    pad: true,
    kick: sec >= 8 && sec < 32,
    hat: sec >= 8 && sec < 52,
    bass: sec >= 8 && sec < 32,
    arp: false,
    stab: sec >= 20 && sec < 52,
});
const SHOWS = [
    {
        id: 'concert',
        name: 'Concert',
        tagline: 'Un chanteur seul sous la poursuite, puis toute la scène s’ouvre.',
        scene: CONCERT_SCENE,
        bpm: 96,
        haze: 0.4,
        style: 'concert',
        plan: concertPlan,
        layers: concertLayers,
        update: concertUpdate,
    },
    {
        id: 'club',
        name: 'Club',
        tagline: 'Plafond bas, piste serrée : une figure lumineuse traverse la foule.',
        scene: CLUB_SCENE,
        bpm: 128,
        haze: 0.55,
        style: 'club',
        plan: clubPlan,
        layers: clubLayers,
        update: clubUpdate,
    },
];

return {
  SHOWS,
};
});

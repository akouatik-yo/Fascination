/* Lumière — Programmes, deuxième collection (3/3) : seconde série de spectacles.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('programmesDeux', function (interne) {
const { CONCERT_SCENE, CLUB_SCENE, concertPlan, clubPlan } = interne.programmesBase;

// ---------------------------------------------------------------------------
// src/second/shows (d'origine) — programmes de la seconde partie de la deuxième collection
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const frac = (x) => x - Math.floor(x);
const sm = (a, b, x) => {
    const k = clamp((x - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
};
const tags = (rigs, name) => rigs.filter((r) => r.tag === name);
function blackout(rigs) {
    for (const r of rigs) {
        r.p.dim = 0;
        r.p.strobe = 0;
    }
}
function aim(r, scene, tx, ty) {
    r.p.pan = clamp((tx - r.aimX) / scene.spreadX, -1, 1);
    r.p.tilt = clamp((ty - r.aimY) / scene.spreadY, -1, 1);
}
function set(r, dim, hue, sat) {
    r.p.dim = clamp(dim, 0, 1);
    if (hue !== undefined)
        r.p.hue = ((hue % 360) + 360) % 360;
    if (sat !== undefined)
        r.p.sat = sat;
}
function beatOf(t, bpm) {
    const b = (t * bpm) / 60;
    return { b, pulse: Math.exp(-frac(b) * 5), bar: Math.floor(b / 4) };
}
// ─────────────────────────── CONCERT : INTIME ───────────────────────────
function intime(t, rigs) {
    const T = t % 56;
    const { pulse, bar } = beatOf(t, 68);
    const sc = SHOW_INTIME.scene;
    blackout(rigs);
    const follow = tags(rigs, 'follow');
    const fres = tags(rigs, 'fres');
    const pars = tags(rigs, 'par');
    const back = tags(rigs, 'back');
    const prof = tags(rigs, 'profile');
    const wash = tags(rigs, 'wash');
    const cyc = tags(rigs, 'cyc');
    const laser = tags(rigs, 'laser');
    const ball = tags(rigs, 'ball');
    const iso = follow[0];
    const k = sm(0, 4, T) * (T > 52 ? 1 - sm(52, 56, T) : 1);
    set(iso, 0.95 * k, undefined, undefined);
    iso.p.temp = 0.18;
    iso.p.iris = T < 12 ? 0.35 : lerp(0.35, 0.8, sm(40, 50, T));
    iso.p.zoom = lerp(0.05, 0.22, sm(30, 44, T));
    iso.p.iris = T < 12 ? 0.5 : lerp(0.5, 0.85, sm(40, 50, T));
    aim(iso, sc, 800 + Math.sin(t * 0.11) * 90, 560);
    follow.slice(1).forEach((r) => (r.p.dim = 0));
    if (T > 3) {
        pars.forEach((r, i) => {
            const w = i % 3 === 0 ? 0.3 : 0.14;
            set(r, w * sm(3, 14, T), 26, 0.45);
            aim(r, sc, r.aimX, 600);
        });
        fres.forEach((r, i) => {
            set(r, 0.3 * sm(8, 18, T) * (0.75 + 0.25 * Math.sin(t * 0.4 + i)));
            r.p.temp = 0.12;
        });
    }
    if (T > 14) {
        back.forEach((r, i) => {
            set(r, 0.3 * sm(14, 24, T), 28, 0.55);
            aim(r, sc, 800, 500 + i * 20);
        });
        cyc.forEach((r, i) => {
            set(r, 0.28 * sm(14, 26, T), i ? 24 : 210, i ? 0.7 : 0.35);
        });
    }
    if (T > 22 && T < 32) {
        // motif lent sur le fond, rotation continue
        prof.forEach((r) => {
            set(r, 0.55 * sm(22, 26, T) * (1 - sm(30, 32, T)), undefined, undefined);
            r.p.temp = 0.25;
            r.p.gobo = 2;
            r.p.zoom = 0.5;
            r.p.goboRot = frac(t / 26);
            aim(r, sc, 800, 300);
        });
    }
    if (T > 30 && T < 32.2)
        return 'Le noir';
    if (T > 32) {
        wash.forEach((r, i) => {
            set(r, 0.3 * sm(32, 38, T), i % 2 ? 18 : 38, 0.65);
            aim(r, sc, 800, 420);
        });
        pars.forEach((r, i) => {
            const w = (Math.sin(t * 0.5 + i * 0.5) + 1) / 2;
            set(r, (0.08 + 0.18 * w) * sm(32, 40, T), 26, 0.6);
        });
        follow.forEach((r) => {
            r.p.temp = 0.1;
            r.p.iris = 0.9;
            r.p.zoom = 0.25;
        });
    }
    if (T > 38 && T < 52) {
        ball.forEach((r) => {
            set(r, 0.4 * sm(38, 44, T), undefined, undefined);
            r.p.speed = 0.12;
        });
        laser.forEach((r) => {
            set(r, 0.32 * sm(40, 46, T), 44, 0.9);
            r.p.laser = 35;
            r.p.speed = 0.18;
            r.p.scan = 0.55;
            r.p.dir = 0;
        });
    }
    if (T > 46) {
        pars.forEach((r, i) => set(r, 0.25 * (1 - sm(46, 54, T)) * (0.6 + 0.4 * pulse), 30 + i * 4, 0.7));
        fres.forEach((r) => set(r, 0.3 * (1 - sm(46, 52, T))));
        cyc.forEach((r) => set(r, 0.35 * (1 - sm(46, 54, T)), 30, 0.6));
    }
    if (T > 52) {
        laser.forEach((r) => {
            set(r, 0.55 * (1 - sm(54, 56, T)), 42, 0.8);
            r.p.laser = 34;
            r.p.speed = 0.12;
            r.p.scan = 0.5;
        });
    }
    if (T < 8)
        return 'Une silhouette dans le noir';
    if (T < 20)
        return 'Intime · poursuite seule';
    if (T < 30)
        return 'Le motif se dévoile';
    if (T < 32)
        return 'Rupture';
    if (T < 46)
        return 'Réchauffement · bar ' + (bar + 1);
    return 'Dernier battement';
}
// ─────────────────────────── CONCERT : OUVERTURE ───────────────────────────
function ouverture(t, rigs) {
    const T = t % 62;
    const { pulse } = beatOf(t, 100);
    const sc = SHOW_OUVERTURE.scene;
    blackout(rigs);
    const follow = tags(rigs, 'follow');
    const pars = tags(rigs, 'par');
    const fres = tags(rigs, 'fres');
    const lyres = tags(rigs, 'lyre');
    const washes = tags(rigs, 'wash');
    const cyc = tags(rigs, 'cyc');
    const scan = tags(rigs, 'scan');
    const laser = tags(rigs, 'laser');
    const ball = tags(rigs, 'ball');
    const multi = tags(rigs, 'multi');
    const blind = tags(rigs, 'blind');
    const spot = tags(rigs, 'spot');
    const profile = tags(rigs, 'profile');
    const f0 = follow[0];
    set(f0, T < 34 ? 0.9 : 0.7);
    f0.p.iris = 0.55;
    f0.p.zoom = T < 12 ? 0.05 : 0.22;
    f0.p.temp = 0.2;
    aim(f0, sc, 800, 528);
    if (T > 5) {
        const k = sm(5, 14, T);
        pars.forEach((r, i, a) => {
            const wave = sm(i / a.length, i / a.length + 0.3, k);
            set(r, 0.75 * wave, 200 + (i / a.length) * 160 + T * 6, 0.9);
            aim(r, sc, r.aimX, 620);
        });
        fres.forEach((r) => {
            set(r, 0.8 * k);
            r.p.temp = 0.3;
        });
        cyc.forEach((r, i) => set(r, 0.7 * k, i ? 300 : 210, 0.75));
    }
    if (T > 12) {
        lyres.forEach((r, i) => {
            set(r, 0.9);
            aim(r, sc, 800 + Math.sin(t * 0.6 + i * 1.1) * 420, 520 + Math.cos(t * 0.45 + i) * 80);
            r.p.zoom = lerp(0.15, 0.55, sm(12, 34, T));
            set(r, 0.9, 190 + i * 22 + T * 8, 1);
            r.p.gobo = 0;
            r.p.prism = 0;
        });
        washes.forEach((r, i) => {
            set(r, 0.8 * sm(12, 18, T), 260 + i * 26, 0.85);
            aim(r, sc, 800 + (i - 1.5) * 180, 560);
        });
    }
    if (T > 20) {
        ball.forEach((r) => set(r, 0.7 * sm(20, 26, T)));
        scan.forEach((r, i) => {
            set(r, 0.7 * sm(20, 24, T), 190 + i * 40, 1);
            r.p.speed = 0.5;
            r.p.scan = 0.55;
        });
        spot.forEach((r, i) => {
            set(r, 0.75, 40 + i * 30, 0.4);
            r.p.zoom = 0.45;
            r.p.gobo = 3;
            r.p.goboRot = frac(t / 20);
            aim(r, sc, 700 + i * 200, 500);
        });
        profile.forEach((r, i) => {
            set(r, 0.8, undefined, undefined);
            r.p.temp = 0.3;
            r.p.gobo = 1;
            r.p.zoom = 0.5;
            aim(r, sc, 520 + i * 560, 300);
        });
        laser.forEach((r, i) => {
            set(r, 0.55 * sm(20, 24, T), i ? 190 : 45, 1);
            r.p.laser = i ? 29 : 23;
            r.p.speed = 0.35;
            r.p.scan = 0.7;
        });
    }
    if (T > 26 && T < 33) {
        const k = T > 30 ? pulse : 1;
        pars.forEach((r, i) => set(r, 0.6 + 0.4 * k, 210 + i * 18, 1));
        lyres.forEach((r) => set(r, 1, 300, 1));
    }
    if (T >= 33 && T < 33.35) {
        for (const r of rigs)
            if (r.profileId !== 'blacklight') {
                r.p.dim = 1;
                r.p.sat = 0;
            }
        blind.forEach((r) => set(r, 0.6, undefined, 0));
        return 'Accent blanc';
    }
    if (T >= 34 && T < 46) {
        // le moment : éventail de lyres qui ouvre toute la salle
        const k = sm(34, 37, T);
        lyres.forEach((r, i, a) => {
            set(r, k, 30 + i * 10, 0.7);
            aim(r, sc, 800 + (i / (a.length - 1) - 0.5) * 1500, 640);
            r.p.zoom = 0.5 + 0.3 * k;
            r.p.prism = i % 2 ? 1 : 0;
        });
        washes.forEach((r, i) => {
            set(r, 0.85, i % 2 ? 280 : 190, 1);
            aim(r, sc, 800 + (i - 1.5) * 260, 600);
        });
        pars.forEach((r, i) => {
            set(r, 0.75 + 0.25 * pulse, i % 2 ? 40 : 200, 0.95);
            r.p.zoom = 0.6;
        });
        cyc.forEach((r, i) => set(r, 0.8, i ? 280 : 200, 0.8));
        blind.forEach((r) => set(r, T > 44 ? 0.7 : 0, undefined, 0));
        ball.forEach((r) => set(r, 0.8));
        laser.forEach((r, i) => {
            set(r, 0.65, i ? 40 : 190, 1);
            r.p.laser = i ? 20 : 22;
            r.p.speed = 0.45;
            r.p.scan = 0.8;
        });
        multi.forEach((r) => {
            set(r, 0.7, 38, 0.7);
            r.p.speed = 0.4;
        });
        return 'L’éventail';
    }
    if (T >= 46) {
        const f = 1 - sm(50, 62, T);
        for (const r of rigs)
            r.p.dim *= f;
        if (T > 52) {
            pars.forEach((r, i) => set(r, 0.35 * f, 28 + i * 3, 0.7));
            follow[0].p.dim = 0;
            laser.forEach((r) => {
                set(r, 0.4 * f, 42, 0.9);
                r.p.laser = 34;
            });
        }
        return f > 0.4 ? 'Ralentissement' : 'Fondu ambré';
    }
    if (T < 12)
        return 'Une voix, une poursuite';
    if (T < 20)
        return 'La scène s’allume';
    if (T < 33)
        return 'Montée';
    return 'Ouverture';
}
// ─────────────────────────── CONCERT : ORAGE ───────────────────────────
function orage(t, rigs) {
    const T = t % 58;
    const { b, pulse } = beatOf(t, 128);
    const sc = SHOW_ORAGE.scene;
    blackout(rigs);
    const lyres = tags(rigs, 'lyre');
    const pars = tags(rigs, 'par');
    const washes = tags(rigs, 'wash');
    const scan = tags(rigs, 'scan');
    const roll = tags(rigs, 'roll');
    const follow = tags(rigs, 'follow');
    const laser = tags(rigs, 'laser');
    const profile = tags(rigs, 'profile');
    const blind = tags(rigs, 'blind');
    const cyc = tags(rigs, 'cyc');
    const multi = tags(rigs, 'multi');
    if (T < 4)
        return 'Noir';
    if (T < 20) {
        const k = sm(4, 8, T);
        profile.forEach((r, i) => {
            set(r, 0.9 * k, undefined, undefined);
            r.p.temp = 0.5;
            r.p.gobo = 4;
            r.p.zoom = 0.35;
            r.p.goboRot = frac(t / 9);
            aim(r, sc, 560 + i * 480, 420);
        });
        pars.forEach((r) => set(r, 0.4 * k + 0.5 * pulse * k, 198, 0.6));
        lyres.forEach((r, i) => {
            set(r, 0.9 * k, 200 + i * 6, 0.55);
            aim(r, sc, 800 + Math.sin(b * Math.PI + i) * 560, 560);
            r.p.zoom = 0.1;
            r.p.gobo = 0;
        });
        cyc.forEach((r) => set(r, 0.5 * k, 210, 0.6));
        if (T > 12) {
            scan.forEach((r, i) => {
                set(r, 0.8, 190, 1);
                r.p.speed = 0.7;
                r.p.scan = 0.7;
                r.p.hue = 190 + i * 30;
            });
            roll.forEach((r) => {
                set(r, 0.8, 45, 1);
                r.p.speed = 0.55;
                r.p.roll = 0.7;
            });
        }
    }
    if (T >= 20 && T < 24) {
        // pause dramatique : silence et deux faisceaux
        lyres.slice(0, 2).forEach((r, i) => {
            set(r, 1, 0, 0);
            aim(r, sc, 650 + i * 300, 520);
            r.p.zoom = 0.05;
            r.p.gobo = 0;
        });
        laser.forEach((r, i) => {
            set(r, 0.35, 0, 0);
            r.p.laser = i ? 4 : 5;
            r.p.speed = 0.3;
        });
        return 'Le calme avant';
    }
    if (T >= 24 && T < 40) {
        const drop = sm(24, 25.5, T);
        lyres.forEach((r, i) => {
            set(r, drop, 0, 0);
            aim(r, sc, 800 + Math.sin((b * Math.PI) / 2 + i * 1.2) * 620, 600);
            r.p.zoom = 0.12;
            r.p.gobo = i % 3 === 0 ? 1 : 0;
            r.p.prism = i % 4 === 0 ? 1 : 0;
            r.p.sat = 1;
            r.p.hue = (b * 25 + i * 12) % 360;
        });
        washes.forEach((r, i) => {
            set(r, 0.55 * drop + 0.3 * pulse, i % 2 ? 195 : 30, 1);
            aim(r, sc, 700 + i * 200, 610);
            r.p.zoom = 0.75;
        });
        pars.forEach((r, i) => set(r, 0.35 + 0.65 * pulse, (i * 40 + b * 20) % 360, 1));
        scan.forEach((r) => {
            set(r, 1, 190, 1);
            r.p.speed = 0.95;
            r.p.scan = 0.9;
        });
        roll.forEach((r) => {
            set(r, 0.9, 200, 1);
            r.p.speed = 0.8;
            r.p.roll = 0.9;
        });
        laser.forEach((r, i) => {
            set(r, 1, i ? 200 : 40, 1);
            r.p.laser = i ? 8 : 26;
            r.p.speed = 0.85;
            r.p.scan = 0.9;
            r.p.dir = Math.floor(b / 8) % 2;
        });
        multi.forEach((r) => {
            set(r, 0.85, 190, 1);
            r.p.speed = 0.8;
        });
        blind.forEach((r) => set(r, Math.floor(b) % 8 === 0 ? 0.55 : 0, undefined, 0));
        cyc.forEach((r) => set(r, 0.4, 190, 0.8));
        follow[0].p.dim = 0;
        return 'Croisements';
    }
    if (T >= 40 && T < 46) {
        // seul le batteur reste éclairé, tout le reste au noir
        follow[0].p.dim = 0.95;
        follow[0].p.temp = 0.3;
        follow[0].p.iris = 0.6;
        follow[0].p.zoom = 0.1;
        aim(follow[0], sc, 1255, 520);
        laser.forEach((r) => {
            set(r, 0.3, 190, 0.7);
            r.p.laser = 36;
            r.p.speed = 0.2;
        });
        return 'Le batteur seul';
    }
    if (T >= 46) {
        const f = 1 - sm(52, 58, T);
        lyres.forEach((r, i) => {
            set(r, f, 195, 0.5);
            aim(r, sc, 800 + (i - 2.5) * 160, 600);
            r.p.zoom = 0.55;
            r.p.gobo = 0;
            r.p.prism = 0;
        });
        pars.forEach((r) => set(r, 0.5 * f, 30, 0.6));
        cyc.forEach((r) => set(r, 0.5 * f, 200, 0.6));
        laser.forEach((r) => {
            set(r, 0.5 * f, 195, 0.7);
            r.p.laser = 1;
            r.p.speed = 0.25;
        });
        return f > 0.5 ? 'Dernier accord' : 'Fondu';
    }
    return 'Orage';
}
// ─────────────────────────── CONCERT : AUBE ───────────────────────────
function aube(t, rigs) {
    const T = t % 60;
    const { pulse, b } = beatOf(t, 84);
    const sc = SHOW_AUBE.scene;
    blackout(rigs);
    const fres = tags(rigs, 'fres');
    const pars = tags(rigs, 'par');
    const wash = tags(rigs, 'wash');
    const ball = tags(rigs, 'ball');
    const multi = tags(rigs, 'multi');
    const laser = tags(rigs, 'laser');
    const cyc = tags(rigs, 'cyc');
    const follow = tags(rigs, 'follow');
    const profile = tags(rigs, 'profile');
    const back = tags(rigs, 'back');
    const rise = sm(0, 10, T);
    fres.forEach((r, i) => {
        set(r, 0.7 * rise * (1 - sm(52, 60, T)), undefined, undefined);
        r.p.temp = 0.06 + i * 0.03;
        aim(r, sc, 350 + i * 300, 590);
    });
    cyc.forEach((r) => set(r, lerp(0.7, 0.2, sm(30, 56, T)), lerp(10, 280, sm(0, 30, T)), 0.6));
    back.forEach((r, i) => {
        set(r, 0.6 * rise, 22, 0.7);
        aim(r, sc, 800, 500 + i * 20);
    });
    if (T > 6) {
        pars.forEach((r, i) => {
            set(r, 0.5 * sm(6, 16, T) * (0.8 + 0.2 * pulse), 20 + i * 3, 0.65);
            r.p.zoom = 0.7;
        });
    }
    if (T > 14) {
        wash.forEach((r, i) => {
            set(r, 0.6 * sm(14, 24, T), i % 2 ? 20 : 320, 0.7);
            aim(r, sc, 620 + i * 120, 600);
            r.p.zoom = 0.8;
        });
        ball.forEach((r) => {
            set(r, 0.6 * sm(14, 20, T));
            r.p.speed = 0.1;
        });
    }
    if (T > 22) {
        profile.forEach((r, i) => {
            set(r, 0.5 * sm(22, 28, T), undefined, undefined);
            r.p.temp = 0.15;
            r.p.gobo = 6;
            r.p.zoom = 0.55;
            r.p.goboRot = frac(t / 40);
            aim(r, sc, 500 + i * 600, 330);
        });
        laser.forEach((r, i) => {
            set(r, 0.35 * sm(22, 28, T), i ? 330 : 22, 0.9);
            r.p.laser = i ? 34 : 37;
            r.p.speed = 0.15;
            r.p.scan = 0.5;
        });
    }
    if (T > 30 && T < 34) {
        const k = sm(30, 32, T);
        multi.forEach((r) => {
            set(r, 0.9 * k, 34, 0.8);
            r.p.speed = 0.2;
            r.p.pan = 0;
        });
        follow[0].p.dim = 0;
        return 'Le soleil se lève';
    }
    if (T >= 34 && T < 50) {
        const k = 1 - sm(34, 44, T) * 0.45;
        pars.forEach((r, i) => {
            set(r, 0.6 * k, 24 + i * 3, 0.65);
        });
        wash.forEach((r, i) => {
            set(r, 0.7 * k, i % 2 ? 24 : 340, 0.65);
            aim(r, sc, 800 + (i - 1.5) * 300, 600);
        });
        multi.forEach((r) => set(r, 0.75, 32, 0.75));
        ball.forEach((r) => set(r, 0.7));
        profile.forEach((r, i) => {
            set(r, 0.6, undefined, undefined);
            r.p.gobo = 3;
            r.p.goboRot = frac(t / 24);
            aim(r, sc, 500 + i * 600, 300);
        });
        laser.forEach((r, i) => {
            set(r, 0.45, i ? 330 : 200, 0.9);
            if (T > 40) {
                r.p.laser = i ? 32 : 33;
                set(r, 0.55, i ? 36 : 315, 0.9);
            }
        });
        follow.forEach((r, i) => {
            set(r, 0.6, undefined, undefined);
            r.p.temp = 0.2;
            r.p.zoom = 0.2;
            aim(r, sc, 600 + i * 400, 520);
        });
        return 'Aube';
    }
    const f = 1 - sm(50, 60, T);
    pars.forEach((r) => set(r, 0.3 * f, 26, 0.6));
    wash.forEach((r) => set(r, 0.3 * f, 18, 0.6));
    fres.forEach((r) => set(r, 0.2 * f));
    if (T > 54) {
        laser.forEach((r) => {
            set(r, 0.5 * f, 36, 0.8);
            r.p.laser = 34;
            r.p.speed = 0.12;
        });
    }
    void b;
    return 'Fin de nuit';
}
// ─────────────────────────── CLUB : OUVERTURE ───────────────────────────
function clubOuverture(t, rigs) {
    const T = t % 58;
    const { b, pulse } = beatOf(t, 124);
    const sc = SHOW_CLUB_OUVERTURE.scene;
    blackout(rigs);
    const lyres = tags(rigs, 'lyre');
    const pars = tags(rigs, 'par');
    const ball = tags(rigs, 'ball');
    const laser = tags(rigs, 'laser');
    const multi = tags(rigs, 'multi');
    const matrix = tags(rigs, 'matrix');
    const bars = tags(rigs, 'bar');
    const uv = tags(rigs, 'uv');
    const blind = tags(rigs, 'blind');
    const scan = tags(rigs, 'scan');
    const wash = tags(rigs, 'wash');
    if (T < 10) {
        const k = sm(0, 6, T);
        pars.forEach((r) => set(r, 0.3 * k, 230, 0.9));
        ball.forEach((r) => set(r, 0.6 * k));
        laser.forEach((r, i) => {
            set(r, 0.5 * k, 200 + i * 110, 1);
            r.p.laser = i ? 26 : 27;
            r.p.speed = 0.15;
            r.p.scan = 0.55;
        });
        cycSafe(rigs, 0);
        return 'Ouverture · bleu profond';
    }
    pars.forEach((r, i) => set(r, 0.25 + 0.65 * pulse, i % 2 ? 205 : 295, 1));
    if (T > 10) {
        lyres.slice(0, 4).forEach((r, i) => {
            set(r, 0.85, 195 + i * 10, 1);
            aim(r, sc, 800 + Math.sin((b * Math.PI) / 2 + i) * 500, 600);
            r.p.zoom = 0.4;
            r.p.gobo = 0;
        });
    }
    if (T > 16) {
        lyres.slice(4).forEach((r, i) => {
            set(r, 0.85, 290 + i * 12, 1);
            aim(r, sc, 800 + Math.cos((b * Math.PI) / 2 + i) * 480, 560);
            r.p.zoom = 0.45;
        });
        bars.forEach((r) => {
            set(r, 0.85, 200, 1);
            r.p.pattern = 1;
            r.p.speed = 0.7;
        });
    }
    if (T > 22) {
        matrix.forEach((r) => {
            set(r, 0.8, 280, 1);
            r.p.pattern = 1;
            r.p.amount = 0.7;
        });
        scan.forEach((r, i) => {
            set(r, 0.8, i ? 140 : 20, 1);
            r.p.speed = 0.7;
            r.p.scan = 0.7;
        });
        laser.forEach((r, i) => {
            set(r, 0.8, i ? 205 : 40, 1);
            r.p.laser = i ? 27 : 25;
            r.p.speed = 0.55;
            r.p.scan = 0.7;
        });
    }
    if (T > 28) {
        wash.forEach((r) => {
            set(r, 0.6 + 0.3 * pulse, 250, 0.9);
            aim(r, sc, 800, 640);
            r.p.zoom = 0.8;
        });
        multi.forEach((r) => {
            set(r, 0.7, 195, 1);
            r.p.speed = 0.5;
        });
        ball.forEach((r) => set(r, 0.8));
    }
    if (T > 34 && T < 36.2) {
        uv.forEach((r) => set(r, 1));
        for (const r of rigs)
            if (r.tag !== 'uv')
                r.p.dim *= 0.12;
        return 'Rupture UV';
    }
    if (T >= 36 && T < 52) {
        const k = sm(36, 37, T);
        lyres.forEach((r, i) => {
            set(r, k, (b * 30 + i * 30) % 360, 1);
            aim(r, sc, 800 + Math.sin((b * Math.PI) / 2 + i * 1.4) * 620, 600);
            r.p.zoom = 0.55;
            r.p.prism = i % 2;
        });
        pars.forEach((r, i) => set(r, 0.4 + 0.6 * pulse, (i * 45 + b * 15) % 360, 1));
        laser.forEach((r, i) => {
            set(r, 1, i ? 300 : 190, 1);
            r.p.laser = i ? 28 : 22;
            r.p.speed = 0.8;
            r.p.scan = 0.9;
        });
        matrix.forEach((r) => {
            set(r, 0.9, 290, 1);
            r.p.pattern = 2;
            r.p.speed = 0.8;
        });
        blind.forEach((r) => set(r, Math.floor(b) % 8 === 0 ? 0.6 : 0, undefined, 0));
        multi.forEach((r) => set(r, 0.8, 300, 1));
        return 'Drop collectif';
    }
    const f = 1 - sm(52, 58, T);
    for (const r of rigs)
        r.p.dim *= f;
    pars.forEach((r) => set(r, 0.5 * f, 30, 0.8));
    return 'Sortie';
}
// ─────────────────────────── CLUB : TRAVERSÉE ───────────────────────────
function traversee(t, rigs) {
    const T = t % 60;
    const { b, pulse } = beatOf(t, 126);
    const sc = SHOW_TRAVERSEE.scene;
    blackout(rigs);
    const lyres = tags(rigs, 'lyre');
    const pars = tags(rigs, 'par');
    const laser = tags(rigs, 'laser');
    const ball = tags(rigs, 'ball');
    const matrix = tags(rigs, 'matrix');
    const multi = tags(rigs, 'multi');
    const bars = tags(rigs, 'bar');
    const uv = tags(rigs, 'uv');
    const scan = tags(rigs, 'scan');
    const wash = tags(rigs, 'wash');
    const blind = tags(rigs, 'blind');
    pars.forEach((r) => set(r, 0.1 + 0.15 * pulse, 240, 0.8));
    ball.forEach((r) => {
        set(r, 0.5);
        r.p.speed = 0.2;
    });
    laser.forEach((r, i) => {
        set(r, i ? 0.4 : 0.4, i ? 310 : 170, 1);
        r.p.laser = i ? 38 : 31;
        r.p.speed = 0.25;
        r.p.scan = 0.6;
    });
    if (T < 10)
        return 'Brume · les lasers cherchent';
    if (T < 34) {
        // la figure : huit lyres dessinent un corps qui traverse la piste
        const u = clamp((T - 10) / 26, 0, 1);
        const px = lerp(220, 1380, sm(0, 1, u));
        const py = 402 - 26 * Math.sin(u * Math.PI);
        // points du corps : tête, épaules, mains, hanches, genoux, pieds
        const pts = [
            [0, -86], [-38, -40], [38, -40], [-72, -92], [72, -92], [-26, 26], [26, 26], [-30, 74],
        ];
        lyres.forEach((r, i) => {
            set(r, 1, i === 0 ? 0 : 184, i === 0 ? 0 : 1);
            r.p.zoom = 0.66;
            r.p.iris = 0.85;
            r.p.frost = 0.15;
            r.p.gobo = 0;
            r.p.prism = 0;
            aim(r, sc, px + pts[i % pts.length][0], py + pts[i % pts.length][1]);
        });
        laser.forEach((r, i) => {
            set(r, 0.55, i ? 310 : 175, 1);
            r.p.laser = i ? 39 : 30;
            r.p.speed = 0.3 + u * 0.4;
            r.p.scan = 0.75;
            r.p.pan = clamp((px - 800) / 900, -1, 1) * 0.4;
        });
        matrix.forEach((r) => {
            set(r, 0.25 + 0.25 * pulse, 280, 1);
            r.p.pattern = 1;
        });
        return u < 0.15 ? 'La figure apparaît' : 'La figure traverse';
    }
    if (T >= 34 && T < 38) {
        if (T < 34.5)
            return 'Noir';
        uv.forEach((r) => set(r, 1));
        laser.forEach((r) => {
            set(r, 0.25, 300, 0.8);
            r.p.laser = 41;
        });
        ball.forEach((r) => set(r, 0.35));
        return 'Suspension UV';
    }
    if (T >= 38 && T < 52) {
        const k = sm(38, 39, T);
        lyres.forEach((r, i) => {
            set(r, k, (185 + i * 15) % 360, 1);
            aim(r, sc, 800 + Math.sin((b * Math.PI) / 2 + i * 1.1) * 650, 610);
            r.p.zoom = 0.5;
            r.p.prism = i % 3 === 0 ? 1 : 0;
        });
        pars.forEach((r, i) => set(r, 0.35 + 0.65 * pulse, i % 2 ? 300 : 185, 1));
        laser.forEach((r, i) => {
            set(r, 1, i ? 320 : 160, 1);
            r.p.laser = i ? 35 : 29;
            r.p.speed = 0.75;
            r.p.scan = 0.95;
            r.p.dir = Math.floor(b / 4) % 2;
        });
        matrix.forEach((r) => {
            set(r, 1, 300, 1);
            r.p.pattern = 2;
            r.p.speed = 0.8;
        });
        multi.forEach((r) => set(r, 0.9, 300, 1));
        bars.forEach((r) => {
            set(r, 0.9, 180, 1);
            r.p.pattern = 2;
            r.p.speed = 0.7;
        });
        wash.forEach((r) => {
            set(r, 0.7, 280, 0.9);
            aim(r, sc, 800, 640);
            r.p.zoom = 0.9;
        });
        scan.forEach((r, i) => {
            set(r, 0.8, i ? 300 : 160, 1);
            r.p.speed = 0.9;
        });
        blind.forEach((r) => set(r, Math.floor(b) % 8 === 0 ? 0.6 : 0, undefined, 0));
        return 'Le corps de lumière';
    }
    const f = 1 - sm(52, 60, T);
    lyres.forEach((r, i) => {
        set(r, 0.7 * f, 300, 0.8);
        aim(r, sc, 800 + (i - 3.5) * 120, 620);
        r.p.zoom = 0.7;
    });
    laser.forEach((r) => {
        set(r, 0.5 * f, 320, 0.9);
        r.p.laser = 34;
    });
    pars.forEach((r) => set(r, 0.25 * f, 300, 0.8));
    return 'Fondu magenta';
}
// ─────────────────────────── CLUB : ACIDE ───────────────────────────
function acide(t, rigs) {
    const T = t % 56;
    const { b, pulse } = beatOf(t, 140);
    const sc = SHOW_ACIDE.scene;
    blackout(rigs);
    const lyres = tags(rigs, 'lyre');
    const pars = tags(rigs, 'par');
    const laser = tags(rigs, 'laser');
    const multi = tags(rigs, 'multi');
    const matrix = tags(rigs, 'matrix');
    const bars = tags(rigs, 'bar');
    const uv = tags(rigs, 'uv');
    const scan = tags(rigs, 'scan');
    const blind = tags(rigs, 'blind');
    const ball = tags(rigs, 'ball');
    const wash = tags(rigs, 'wash');
    const matrixOn = T > 8;
    pars.forEach((r, i) => set(r, 0.25 + 0.75 * pulse, (i * 60 + b * 40) % 360, 1));
    if (T > 4) {
        lyres.slice(0, 4).forEach((r, i) => {
            set(r, 0.9, 120 + i * 60, 1);
            aim(r, sc, 800 + Math.sin((b * Math.PI) / 2 + i) * 620, 580);
            r.p.zoom = 0.3;
            r.p.prism = 0;
        });
    }
    if (T > 8) {
        matrix.forEach((r) => {
            set(r, 0.8, (b * 20) % 360, 1);
            r.p.pattern = 3;
            r.p.speed = 0.9;
        });
        bars.forEach((r, i) => {
            set(r, 0.8, i ? 90 : 300, 1);
            r.p.pattern = 3;
            r.p.speed = 0.9;
        });
        lyres.slice(4).forEach((r, i) => {
            set(r, 0.9, 270 + i * 25, 1);
            aim(r, sc, 800 + Math.cos((b * Math.PI) / 2 + i) * 520, 520);
            r.p.zoom = 0.35;
        });
    }
    if (T > 14) {
        laser.forEach((r, i) => {
            set(r, 0.9, i ? 120 : 300, 1);
            r.p.laser = i ? 24 : 21;
            r.p.speed = 0.9;
            r.p.scan = 0.9;
        });
        scan.forEach((r, i) => {
            set(r, 0.9, i ? 120 : 300, 1);
            r.p.speed = 1;
            r.p.scan = 0.9;
        });
    }
    if (T > 20) {
        multi.forEach((r) => {
            set(r, 0.9, (b * 40) % 360, 1);
            r.p.speed = 0.9;
        });
        ball.forEach((r) => {
            set(r, 0.9);
            r.p.speed = 0.85;
        });
        wash.forEach((r) => {
            set(r, 0.8, 300, 1);
            aim(r, sc, 800, 650);
            r.p.zoom = 0.9;
        });
    }
    if (T > 28 && T < 30.4) {
        uv.forEach((r) => set(r, 1));
        for (const r of rigs)
            if (r.tag !== 'uv')
                r.p.dim *= 0.08;
        return 'Coupure UV';
    }
    if (T >= 30 && T < 50) {
        const k = sm(30, 30.8, T);
        lyres.forEach((r, i) => {
            set(r, k, (i * 45 + b * 25) % 360, 1);
            aim(r, sc, 800 + Math.sin((b * Math.PI) / 2 + i * 1.6) * 660, 620);
            r.p.zoom = 0.5;
            r.p.prism = i % 2 ? 1 : 0;
            r.p.gobo = i % 4 === 0 ? 1 : 0;
            r.p.goboRot = frac(t / 6);
        });
        laser.forEach((r, i) => {
            set(r, 0.95, i ? 140 : 320, 1);
            r.p.laser = i ? 36 : 42;
            r.p.speed = 1;
            r.p.scan = 1;
        });
        multi.forEach((r) => set(r, 0.85, (b * 50) % 360, 1));
        matrix.forEach((r) => {
            set(r, 0.9, (b * 60) % 360, 1);
            r.p.pattern = 2;
        });
        blind.forEach((r) => set(r, Math.floor(b) % 4 === 0 ? 0.5 : 0, undefined, 0));
        return 'Acide · sommet';
    }
    const f = 1 - sm(50, 56, T);
    for (const r of rigs)
        r.p.dim *= f;
    pars.forEach((r) => set(r, 0.3 * f, 300, 0.8));
    void matrixOn;
    return 'Extinction';
}
// ─────────────────────────── CLUB : AFTERGLOW ───────────────────────────
function afterglow(t, rigs) {
    const T = t % 62;
    const { pulse } = beatOf(t, 108);
    const sc = SHOW_AFTERGLOW.scene;
    blackout(rigs);
    const pars = tags(rigs, 'par');
    const ball = tags(rigs, 'ball');
    const laser = tags(rigs, 'laser');
    const wash = tags(rigs, 'wash');
    const uv = tags(rigs, 'uv');
    const matrix = tags(rigs, 'matrix');
    const lyres = tags(rigs, 'lyre');
    const glow = sm(0, 8, T) * (T > 54 ? 1 - sm(54, 62, T) : 1);
    pars.forEach((r, i) => set(r, 0.3 * glow * (0.7 + 0.3 * pulse), i % 2 ? 8 : 340, 0.75));
    wash.forEach((r) => {
        set(r, 0.45 * glow, 350, 0.7);
        aim(r, sc, 800, 640);
        r.p.zoom = 0.95;
    });
    ball.forEach((r) => {
        set(r, 0.5 * glow);
        r.p.speed = 0.08;
    });
    if (T > 8) {
        laser.forEach((r, i) => {
            set(r, 0.35 * glow, i ? 18 : 330, 0.9);
            r.p.laser = i ? 33 : 34;
            r.p.speed = 0.12;
            r.p.scan = 0.55;
        });
    }
    if (T > 16 && T < 30) {
        lyres.forEach((r, i) => {
            set(r, 0.55 * sm(16, 22, T), 8, 0.8);
            aim(r, sc, 800 + Math.sin(t * 0.2 + i * 1.4) * 300, 620);
            r.p.zoom = 0.6;
            r.p.gobo = 0;
            r.p.prism = 0;
        });
    }
    if (T > 30 && T < 32) {
        for (const r of rigs)
            r.p.dim = 0;
        return 'Le noir';
    }
    if (T >= 32 && T < 46) {
        uv.forEach((r) => set(r, 0.55));
        matrix.forEach((r) => {
            set(r, 0.35, 260, 0.7);
            r.p.pattern = 0;
            r.p.amount = 0.5;
        });
        laser.forEach((r, i) => {
            set(r, 0.5, i ? 20 : 320, 0.9);
            r.p.laser = i ? 30 : 35;
            r.p.speed = 0.2;
            r.p.scan = 0.7;
        });
        return 'Afterglow ·ambre et UV';
    }
    const f = 1 - sm(46, 62, T);
    pars.forEach((r) => set(r, 0.4 * f, 20, 0.8));
    laser.forEach((r, i) => {
        set(r, 0.55 * f, i ? 22 : 330, 0.9);
        r.p.laser = i ? 37 : 34;
        r.p.speed = 0.1;
    });
    return f > 0.35 ? 'Dernières volutes' : 'Fondu au noir';
}
function cycSafe(rigs, dim) {
    for (const r of rigs)
        if (r.tag === 'cyc')
            r.p.dim = dim;
}
// ─────────────────────────── Définitions ───────────────────────────
const concertScene = (bpm, haze) => ({ ...CONCERT_SCENE, bpm, id: `concert-${bpm}-${Math.round(haze * 100)}` });
const clubScene = (bpm, haze) => ({ ...CLUB_SCENE, bpm, id: `club-${bpm}-${Math.round(haze * 100)}` });
const SHOW_INTIME = {
    id: 'intime', venue: 'concert', name: 'Intime',
    tagline: 'Une poursuite, deux fresnels, très peu de monde éclairé.',
    moment: 'Le motif lent sur le fond, puis un cœur de laser qui reste seul dans le noir.',
    scene: concertScene(68, 0.32), bpm: 68, haze: 0.32, duration: 56, style: 'concert',
    plan: concertPlan,
    layers: (s) => ({ pad: true, kick: s > 22 && s < 50, hat: s > 32 && s < 48, bass: s > 32 && s < 46, arp: s > 36 && s < 54, stab: false }),
    update: intime,
};
const SHOW_OUVERTURE = {
    id: 'ouverture', venue: 'concert', name: 'Ouverture',
    tagline: 'Neuf pars en vague, six lyres, un éventail final.',
    moment: 'L’éventail de lyres qui ouvre la salle, après l’accent blanc.',
    scene: concertScene(100, 0.46), bpm: 100, haze: 0.46, duration: 62, style: 'concert',
    plan: concertPlan,
    layers: (s) => ({ pad: true, kick: s > 12 && s < 58, hat: s > 20 && s < 56, bass: s > 26 && s < 52, arp: s > 12 && s < 34, stab: s > 33 && s < 46 }),
    update: ouverture,
};
const SHOW_ORAGE = {
    id: 'orage', venue: 'concert', name: 'Orage',
    tagline: 'Croisements serrés, scans rapides, silence avant le drop.',
    moment: 'Un noir total, puis deux faisceaux blancs qui se croisent.',
    scene: concertScene(128, 0.58), bpm: 128, haze: 0.58, duration: 58, style: 'concert',
    plan: concertPlan,
    layers: (s) => ({ pad: s < 44, kick: (s > 4 && s < 20) || (s > 24 && s < 56), hat: s > 12 && s < 56, bass: s > 24 && s < 52, arp: s > 34 && s < 48, stab: s > 24 && s < 40 }),
    update: orage,
};
const SHOW_AUBE = {
    id: 'aube', venue: 'concert', name: 'Aube',
    tagline: 'Ambre, rose, boule à facettes et lever de soleil derrière la batterie.',
    moment: 'Le multi-faisceaux s’ouvre comme un soleil, tout le reste en contre-jour.',
    scene: concertScene(84, 0.5), bpm: 84, haze: 0.5, duration: 60, style: 'concert',
    plan: concertPlan,
    layers: (s) => ({ pad: true, kick: s > 14 && s < 54, hat: s > 22 && s < 50, bass: s > 22 && s < 50, arp: s > 30 && s < 56, stab: s > 34 && s < 48 }),
    update: aube,
};
const SHOW_CLUB_OUVERTURE = {
    id: 'club-ouverture', venue: 'club', name: 'Ouverture',
    tagline: 'Bleu profond, laser lent, puis les couches entrent une par une.',
    moment: 'La coupure UV à 34 s, avant le drop collectif.',
    scene: clubScene(124, 0.6), bpm: 124, haze: 0.6, duration: 58, style: 'club',
    plan: clubPlan,
    layers: (s) => ({ pad: true, kick: s > 8 && s < 54, hat: s > 8 && s < 54, bass: s > 8 && s < 54, arp: false, stab: s > 16 && s < 52 }),
    update: clubOuverture,
};
const SHOW_TRAVERSEE = {
    id: 'traversee', venue: 'club', name: 'Traversée',
    tagline: 'Huit lyres font naître un corps de lumière qui traverse la piste.',
    moment: 'La figure humaine traverse la piste de gauche à droite, suivie par les lasers.',
    scene: clubScene(126, 0.66), bpm: 126, haze: 0.66, duration: 60, style: 'club',
    plan: clubPlan,
    layers: (s) => ({ pad: true, kick: s > 4 && s < 56, hat: s > 8 && s < 54, bass: s > 10 && s < 52, arp: false, stab: s > 18 && s < 52 }),
    update: traversee,
};
const SHOW_ACIDE = {
    id: 'acide', venue: 'club', name: 'Acide',
    tagline: '140 BPM, matrice, rouleaux, UV et lasers partout.',
    moment: 'La coupure UV à 29 s, puis le retour de tout le plateau.',
    scene: clubScene(140, 0.72), bpm: 140, haze: 0.72, duration: 56, style: 'club',
    plan: clubPlan,
    layers: (s) => ({ pad: s < 30, kick: s > 2 && s < 54, hat: s > 4 && s < 54, bass: s > 6 && s < 52, arp: false, stab: s > 20 && s < 50 }),
    update: acide,
};
const SHOW_AFTERGLOW = {
    id: 'afterglow', venue: 'club', name: 'Afterglow',
    tagline: 'Peu de sources, beaucoup de brume, un laser qui cherche dans le vide.',
    moment: 'Un noir de deux secondes, puis le retour en UV etambre.',
    scene: clubScene(108, 0.85), bpm: 108, haze: 0.85, duration: 62, style: 'club',
    plan: clubPlan,
    layers: (s) => ({ pad: true, kick: s > 8 && s < 54, hat: s > 16 && s < 46, bass: s > 8 && s < 46, arp: false, stab: s > 32 && s < 46 }),
    update: afterglow,
};
const SHOWS = [
    SHOW_INTIME, SHOW_OUVERTURE, SHOW_ORAGE, SHOW_AUBE,
    SHOW_CLUB_OUVERTURE, SHOW_TRAVERSEE, SHOW_ACIDE, SHOW_AFTERGLOW,
];
const VENUES = [
    {
        id: 'concert', name: 'Concert',
        blurb: 'Grande salle, hauteur de scène, public en contrebas.',
        shows: SHOWS.filter((s) => s.venue === 'concert'),
    },
    {
        id: 'club', name: 'Club',
        blurb: 'Plafond bas, piste rapprochée, brume dense.',
        shows: SHOWS.filter((s) => s.venue === 'club'),
    },
];

return {
  SHOWS,
};
});

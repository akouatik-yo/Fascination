/* Lumière — Motifs laser : 91 dessins en 8 familles et échantillonnage des segments.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('lasers', function (interne) {
// ---------------------------------------------------------------------------
// src/second/patterns (d'origine) — dessins des motifs laser (91 au total avec ceux de lib/lasers)
// ---------------------------------------------------------------------------
// 50 dessins laser vectoriels, en coordonnées normalisées [-1, 1], y vers le haut.
// Chaque dessin est une liste de polylignes ; le rendu les trace progressivement.
// Approche inspirée des formats de trames ILDA (voir crédits : LZR / OpenLase),
// les tracés sont écrits pour ce projet, sans reprise de fichier existant.
// (TAU : défini dans lib/lasers, même valeur)
function ngon(n, r = 1, rot = 0, cx = 0, cy = 0) {
    const p = [];
    for (let i = 0; i <= n; i++) {
        const a = rot + (i / n) * TAU;
        p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return p;
}
function star(n, inner = 0.42, rot = 0) {
    const p = [];
    for (let i = 0; i <= n * 2; i++) {
        const r = i % 2 ? inner : 1;
        const a = rot + (i / (n * 2)) * TAU;
        p.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    return p;
}
function waveLines(n, f, u, seg = 90) {
    return Array.from({ length: n }, (_, k) => {
        const p = [];
        for (let i = 0; i <= seg; i++) {
            const x = -1 + (2 * i) / seg;
            p.push([x, f(x, k, u)]);
        }
        return p;
    });
}
const PATTERNS = [
    // ─── Lignes ───
    {
        name: 'Ligne', family: 'Lignes', note: 'Le trait de base, avec un léger aller-retour.',
        build: () => [[[-1, 0], [1, 0]]],
    },
    {
        name: 'Balayage horizontal', family: 'Lignes', note: 'Sept lignes fines qui balaient la surface.',
        build: () => Array.from({ length: 7 }, (_, k) => [[-1, -0.8 + (k * 1.6) / 6], [1, -0.8 + (k * 1.6) / 6]]),
    },
    {
        name: 'Balayage vertical', family: 'Lignes', note: 'Sept colonnes, lecture verticale.',
        build: () => Array.from({ length: 7 }, (_, k) => [[-0.8 + (k * 1.6) / 6, -1], [-0.8 + (k * 1.6) / 6, 1]]),
    },
    {
        name: 'Diagonales', family: 'Lignes', note: 'Faisceau de diagonales parallèles, sens inversé à chaque cycle.',
        build: () => Array.from({ length: 6 }, (_, k) => {
            const o = -0.8 + (k * 1.6) / 5;
            return [[-0.9 + o * 0.2, -0.9], [0.9, 0.9 + o * 0.2]];
        }),
    },
    {
        name: 'Croix', family: 'Lignes', note: 'Deux axes, centre net.',
        build: () => [[[-1, 0], [1, 0]], [[0, -1], [0, 1]]],
    },
    {
        name: 'Croix rayonnante', family: 'Lignes', note: 'Huit rayons depuis le centre.',
        build: () => Array.from({ length: 8 }, (_, k) => {
            const a = (k * TAU) / 8;
            return [[0, 0], [Math.cos(a), Math.sin(a)]];
        }),
    },
    // ─── Grilles ───
    {
        name: 'Grille', family: 'Grilles', note: 'Maillage carré régulier.',
        build: () => {
            const out = [];
            for (let k = -3; k <= 3; k++) {
                const v = k / 3;
                out.push([[-1, v], [1, v]]);
                out.push([[v, -1], [v, 1]]);
            }
            return out;
        },
    },
    {
        name: 'Grille perspective', family: 'Grilles', note: 'Le maillage se resserre vers le fond : effet tunnel.',
        build: () => {
            const out = [];
            for (let k = 0; k <= 8; k++) {
                const s = Math.pow(k / 8, 2);
                out.push(ngon(4, 1 - s * 0.98, Math.PI / 4));
            }
            for (let k = 0; k < 4; k++) {
                const a = Math.PI / 4 + (k * TAU) / 4;
                out.push([[Math.cos(a), Math.sin(a)], [Math.cos(a) * 0.02, Math.sin(a) * 0.02]]);
            }
            return out;
        },
    },
    {
        name: 'Tunnel carré', family: 'Grilles', note: 'Des carrés tournent et se rapprochent en continu.',
        build: (u) => {
            const out = [];
            for (let k = 0; k < 9; k++) {
                const f = (k / 9 + u) % 1;
                const s = 0.08 + f * 0.95;
                out.push(ngon(4, s, (k * Math.PI) / 18 + u * Math.PI));
            }
            return out;
        },
    },
    {
        name: 'Damier', family: 'Grilles', note: 'Cases alternées, les pixels s’échangent à chaque cycle.',
        build: (u) => {
            const out = [];
            const n = 5;
            for (let i = 0; i < n; i++)
                for (let j = 0; j < n; j++) {
                    if ((i + j + Math.floor(u * 4)) % 2)
                        continue;
                    const x = -1 + (i * 2) / n, y = -1 + (j * 2) / n;
                    out.push([[x, y], [x + 2 / n, y], [x + 2 / n, y + 2 / n], [x, y + 2 / n], [x, y]]);
                }
            return out;
        },
    },
    // ─── Figures fermées ───
    { name: 'Triangle', family: 'Figures', note: 'Figure fermée minimale.', build: () => [ngon(3, 1, Math.PI / 2)] },
    { name: 'Carré', family: 'Figures', note: 'Carré net, arêtes franches.', build: () => [ngon(4, 1, Math.PI / 4)] },
    { name: 'Pentagone', family: 'Figures', note: 'Cinq côtés.', build: () => [ngon(5, 1, Math.PI / 2)] },
    { name: 'Hexagone', family: 'Figures', note: 'Six côtés, symétrie centrale.', build: () => [ngon(6, 1, 0)] },
    { name: 'Octogone', family: 'Figures', note: 'Huit côtés.', build: () => [ngon(8, 1, Math.PI / 8)] },
    { name: 'Étoile 5', family: 'Figures', note: 'Étoile à cinq branches, tracé continu.', build: () => [star(5, 0.42, Math.PI / 2)] },
    { name: 'Étoile 6', family: 'Figures', note: 'Étoile à six branches.', build: () => [star(6, 0.5, 0)] },
    { name: 'Étoile 8', family: 'Figures', note: 'Étoile à huit branches, double rotation.', build: () => [star(8, 0.55, Math.PI / 8), ngon(8, 0.3)] },
    { name: 'Losange', family: 'Figures', note: 'Losange étiré, lecture verticale.', build: () => [[[0, 1], [0.62, 0], [0, -1], [-0.62, 0], [0, 1]]] },
    {
        name: 'Cube filaire', family: 'Volumes', note: 'Boîte en perspective, le volume tourne avec la vitesse.',
        build: (u) => {
            const r = u * TAU;
            const pts = [];
            for (let k = 0; k < 8; k++) {
                const x = k & 1 ? 0.5 : -0.5, y = k & 2 ? 0.5 : -0.5, z = k & 4 ? 0.5 : -0.5;
                const X = x * Math.cos(r) - z * Math.sin(r);
                const Z = x * Math.sin(r) + z * Math.cos(r);
                const s = 1 / (1.9 - Z);
                pts.push([X * s * 2.2, y * s * 2.2]);
            }
            const out = [];
            for (let a = 0; a < 8; a++)
                for (let b = a + 1; b < 8; b++) {
                    const diff = a ^ b;
                    if (diff === 1 || diff === 2 || diff === 4)
                        out.push([pts[a], pts[b]]);
                }
            return out;
        },
    },
    {
        name: 'Pyramide filaire', family: 'Volumes', note: 'Base et arêtes vers le sommet.',
        build: (u) => {
            const a = u * TAU * 0.25;
            const base = ngon(4, 0.8, a, 0, -0.55).map(([x, y]) => [x, y - 0.2]);
            const apex = [0, 1];
            const out = [base];
            for (let k = 0; k < 4; k++)
                out.push([base[k], apex]);
            return out;
        },
    },
    { name: 'Chevrons', family: 'Figures', note: 'Trois chevrons imbriqués, pointe vers le haut.', build: () => [0, 0.3, 0.6].map((o) => [[-1 + o * 0.3, -0.6 + o], [0, 0.2 + o], [1 - o * 0.3, -0.6 + o]]) },
    { name: 'Flèche', family: 'Figures', note: 'Flèche ouverte, direction lisible.', build: () => [[[-1, 0.25], [0.2, 0.25], [0.2, 0.75], [1, 0], [0.2, -0.75], [0.2, -0.25], [-1, -0.25], [-1, 0.25]]] },
    // ─── Spirales ───
    {
        name: 'Spirale', family: 'Spirales', note: 'Spirale d’Archimède, quatre tours.',
        build: () => {
            const p = [];
            for (let i = 0; i <= 240; i++) {
                const a = (i / 240) * TAU * 4;
                const r = (i / 240) * 1;
                p.push([Math.cos(a) * r, Math.sin(a) * r]);
            }
            return [p];
        },
    },
    {
        name: 'Spirale logarithmique', family: 'Spirales', note: 'Enroulement serré puis large, respiration lente.',
        build: (u) => {
            const p = [];
            for (let i = 0; i <= 220; i++) {
                const t = i / 220;
                const a = t * TAU * 3 + u * TAU;
                const r = 0.04 * Math.exp(t * 3.1);
                p.push([Math.cos(a) * r, Math.sin(a) * r]);
            }
            return [p];
        },
    },
    {
        name: 'Double spirale', family: 'Spirales', note: 'Deux bras opposés tournent ensemble.',
        build: (u) => [0, Math.PI].map((off) => {
            const p = [];
            for (let i = 0; i <= 180; i++) {
                const t = i / 180;
                const a = t * TAU * 3 + off + u * TAU;
                p.push([Math.cos(a) * t, Math.sin(a) * t]);
            }
            return p;
        }),
    },
    {
        name: 'Spirale carrée', family: 'Spirales', note: 'Le trait se replie à angle droit en s’enroulant.',
        build: () => {
            const p = [];
            let x = 0, y = 0, dx = 1, dy = 0, len = 0.15;
            p.push([0, 0]);
            for (let i = 0; i < 26; i++) {
                x += dx * len;
                y += dy * len;
                p.push([x, y]);
                const ndx = -dy;
                dy = dx;
                dx = ndx;
                len += 0.055;
            }
            const m = Math.max(...p.map(([a, b]) => Math.max(Math.abs(a), Math.abs(b))));
            return [p.map(([a, b]) => [a / m, b / m])];
        },
    },
    {
        name: 'Galaxie', family: 'Spirales', note: 'Trois bras de galaxie, rotation reconnaissable.',
        build: (u) => [0, 1, 2].map((arm) => {
            const p = [];
            for (let i = 0; i <= 150; i++) {
                const t = i / 150;
                const a = t * TAU * 2 + (arm * TAU) / 3 + u * TAU;
                const r = 0.08 + t * 0.92;
                p.push([Math.cos(a) * r, Math.sin(a) * r]);
            }
            return p;
        }),
    },
    // ─── Rosaces ───
    {
        name: 'Rosace 6', family: 'Rosaces', note: 'Six pétales en boucles, ouverture lente.',
        build: (u) => {
            const p = [];
            for (let i = 0; i <= 360; i++) {
                const a = (i / 360) * TAU;
                const r = 0.35 + 0.6 * Math.abs(Math.cos(3 * a + u * Math.PI));
                p.push([Math.cos(a) * r, Math.sin(a) * r]);
            }
            return [p];
        },
    },
    {
        name: 'Rosace 12', family: 'Rosaces', note: 'Douze lobes fins, contour net.',
        build: () => {
            const p = [];
            for (let i = 0; i <= 480; i++) {
                const a = (i / 480) * TAU;
                const r = 0.3 + 0.65 * Math.abs(Math.cos(6 * a));
                p.push([Math.cos(a) * r, Math.sin(a) * r]);
            }
            return [p];
        },
    },
    {
        name: 'Mandala', family: 'Rosaces', note: 'Anneaux et rayons, chaque anneau tourne en sens opposé.',
        build: (u) => {
            const out = [ngon(24, 0.34), ngon(24, 0.95)];
            for (let k = 0; k < 24; k++) {
                const a = (k * TAU) / 24 + u * TAU * 0.1;
                out.push([[Math.cos(a) * 0.34, Math.sin(a) * 0.34], [Math.cos(a) * 0.7, Math.sin(a) * 0.7]]);
            }
            for (let k = 0; k < 12; k++) {
                const a = (k * TAU) / 12 - u * TAU * 0.1;
                out.push([[Math.cos(a) * 0.7, Math.sin(a) * 0.7], [Math.cos(a + 0.1) * 0.95, Math.sin(a + 0.1) * 0.95]]);
            }
            return out;
        },
    },
    {
        name: 'Fleur', family: 'Rosaces', note: 'Huit pétales courbes qui s’ouvrent et se referment.',
        build: (u) => {
            const out = [];
            for (let k = 0; k < 8; k++) {
                const a0 = (k * TAU) / 8;
                const p = [];
                for (let i = 0; i <= 30; i++) {
                    const t = i / 30;
                    const w = Math.sin(t * Math.PI) * 0.38 * (0.7 + 0.3 * Math.sin(u * TAU));
                    const a = a0 + (t - 0.5) * w;
                    p.push([Math.cos(a) * t, Math.sin(a) * t]);
                }
                out.push(p);
            }
            return out;
        },
    },
    {
        name: 'Rosace étoilée', family: 'Rosaces', note: 'Deux rosaces superposées, légèrement décalées.',
        build: (u) => [0, 0.18].map((o) => {
            const p = [];
            for (let i = 0; i <= 300; i++) {
                const a = (i / 300) * TAU + u * TAU;
                const r = 0.3 + 0.62 * Math.abs(Math.cos(4 * a + o * 10));
                p.push([Math.cos(a) * r, Math.sin(a) * r]);
            }
            return p;
        }),
    },
    // ─── Ondes ───
    {
        name: 'Onde', family: 'Ondes', note: 'Sinusoïde ample, phase qui défile.',
        build: (u) => [{ p: waveLines(1, (x, _k, ph) => Math.sin(x * Math.PI * 2 + ph * TAU) * 0.7, u, 120) }].flatMap((o) => o.p),
    },
    {
        name: 'Ondes amorties', family: 'Ondes', note: 'Quatre ondes dont les crêtes s’apaisent vers la droite.',
        build: (u) => waveLines(4, (x, k, ph) => Math.sin(x * Math.PI * 2 + ph * TAU + k * 0.7) * 0.65 * Math.exp(-(x + 1) * 0.55) + (k - 1.5) * 0.16, u, 110),
    },
    {
        name: 'Interférences', family: 'Ondes', note: 'Deux trains d’ondes se croisent et créent un moiré.',
        build: (u) => [
            ...waveLines(3, (x, k, ph) => Math.sin(x * 9 + ph * TAU + k) * 0.22 + (k - 1) * 0.55, u, 140),
            ...waveLines(3, (x, k, ph) => Math.sin(x * 7 + 1.7 + ph * TAU + k) * 0.22 + (k - 1) * 0.55, u + 0.11, 140),
        ],
    },
    {
        name: 'Ondes croisées', family: 'Ondes', note: 'Réseau d’ondes verticales et horizontales.',
        build: (u) => {
            const h = waveLines(4, (x, k, ph) => Math.sin(x * Math.PI * 3 + ph * TAU + k) * 0.12 + (k - 1.5) * 0.46, u, 90);
            const v = h.map((p) => p.map(([x, y]) => [y, x]));
            return [...h, ...v];
        },
    },
    // ─── Rubans ───
    {
        name: 'Ruban', family: 'Rubans', note: 'Une bande qui ondule ; largeur et phase évoluent.',
        build: (u) => {
            const a = [], b = [];
            for (let i = 0; i <= 100; i++) {
                const t = -1 + (2 * i) / 100;
                const y = Math.sin(t * Math.PI * 2 + u * TAU) * 0.42;
                const w = 0.09 + 0.07 * Math.sin(t * 5 + u * TAU);
                a.push([t, y + w]);
                b.push([t, y - w]);
            }
            return [a, b];
        },
    },
    {
        name: 'Ruban torsadé', family: 'Rubans', note: 'Le ruban se retourne sur lui-même en avançant.',
        build: (u) => {
            const paths = [];
            for (let k = 0; k <= 60; k++) {
                const t = -1 + (2 * k) / 60;
                const a = t * Math.PI * 2 + u * TAU;
                const h = Math.sin(a) * 0.18;
                const w = Math.cos(a) * 0.35;
                paths.push([[t, h + w], [t, h - w]]);
            }
            return paths;
        },
    },
    {
        name: 'Lissajous 3:2', family: 'Rubans', note: 'Courbe fermée, trois tours sur deux.',
        build: (u) => {
            const p = [];
            for (let i = 0; i <= 260; i++) {
                const t = (i / 260) * TAU + u * TAU;
                p.push([Math.sin(3 * t) * 0.92, Math.sin(2 * t) * 0.92]);
            }
            return [p];
        },
    },
    {
        name: 'Lissajous 5:4', family: 'Rubans', note: 'Courbe plus dense, cinq tours sur quatre.',
        build: (u) => {
            const p = [];
            for (let i = 0; i <= 400; i++) {
                const t = (i / 400) * TAU + u * TAU;
                p.push([Math.sin(5 * t + Math.PI / 4) * 0.92, Math.sin(4 * t) * 0.92]);
            }
            return [p];
        },
    },
    {
        name: 'Infini', family: 'Rubans', note: 'Huit couché à double boucle.',
        build: () => {
            const p = [];
            for (let i = 0; i <= 240; i++) {
                const t = (i / 240) * TAU;
                p.push([Math.sin(t) * 0.95, (Math.sin(2 * t) * 0.42) / 1]);
            }
            return [p];
        },
    },
    {
        name: 'Nœud trèfle', family: 'Rubans', note: 'Nœud fermé à trois lobes, lecture volumique.',
        build: (u) => {
            const p = [];
            for (let i = 0; i <= 260; i++) {
                const t = (i / 260) * TAU + u * TAU;
                p.push([Math.sin(t) + 2 * Math.sin(2 * t) > 0 ? (Math.sin(t) + 2 * Math.sin(2 * t)) / 3 : (Math.sin(t) + 2 * Math.sin(2 * t)) / 3,
                    (Math.cos(t) - 2 * Math.cos(2 * t)) / 3]);
            }
            return [p];
        },
    },
    {
        name: 'Hélice ADN', family: 'Rubans', note: 'Deux brins qui s’enroulent, traverses régulières.',
        build: (u) => {
            const a = [], b = [], links = [];
            for (let i = 0; i <= 90; i++) {
                const t = i / 90;
                const x = -1 + t * 2;
                const ph = t * TAU * 2.5 + u * TAU;
                a.push([x, Math.sin(ph) * 0.36]);
                b.push([x, -Math.sin(ph) * 0.36]);
                if (i % 10 === 0)
                    links.push([[x, Math.sin(ph) * 0.36], [x, -Math.sin(ph) * 0.36]]);
            }
            return [a, b, ...links];
        },
    },
    {
        name: 'Cœur', family: 'Figures', note: 'Cœur tracé d’un seul geste.',
        build: () => {
            const p = [];
            for (let i = 0; i <= 160; i++) {
                const t = (i / 160) * TAU;
                const x = 16 * Math.pow(Math.sin(t), 3);
                const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
                p.push([x / 17, y / 17]);
            }
            return [p];
        },
    },
    {
        name: 'Papillon', family: 'Figures', note: 'Ailes qui battent, symétrie centrale.',
        build: (u) => {
            const p = [];
            const cover = 0.55 + 0.45 * Math.abs(Math.sin(u * TAU));
            for (let i = 0; i <= 200; i++) {
                const t = (i / 200) * TAU;
                const r = Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t) + Math.pow(Math.sin((5 * t + Math.PI) / 12), 5);
                p.push([Math.cos(t) * r * 0.28 * cover, Math.sin(t) * r * 0.28]);
            }
            return [p];
        },
    },
    {
        name: 'Sablier', family: 'Figures', note: 'Deux cônes opposés, pincement central.',
        build: () => [
            [[-0.7, 1], [-0.28, 0], [-0.7, -1], [0.7, -1], [0.28, 0], [0.7, 1], [-0.7, 1]],
            ngon(12, 0.95, 0, 0, 0.0).map(([x, y]) => [x * 0.72, y * 0.16]),
        ],
    },
    {
        name: 'Éventail', family: 'Ondes', note: 'Rayons en éventail qui oscillent.',
        build: (u) => Array.from({ length: 9 }, (_, k) => {
            const a = -Math.PI / 2 + (k - 4) * 0.19 + Math.sin(u * TAU + k * 0.4) * 0.06;
            return [[0, -1], [Math.cos(a) * 2, -1 + Math.sin(a) * 2]];
        }),
    },
    {
        name: 'Radar', family: 'Volumes', note: 'Secteur en rotation, arcs de portée.',
        build: (u) => {
            const out = [];
            for (let k = 0; k < 4; k++)
                out.push(ngon(20, 0.25 + k * 0.25).slice(0, Math.ceil(20 * 0.75)));
            for (let k = 0; k < 3; k++) {
                const a = u * TAU + (k * TAU) / 3;
                out.push([[0, 0], [Math.cos(a), Math.sin(a)]]);
            }
            return out;
        },
    },
    {
        name: 'Parapluie', family: 'Volumes', note: 'Demi-sphère filaire et montants.',
        build: () => {
            const out = [];
            for (let k = 0; k <= 8; k++)
                out.push(ngon(18, 1, 0, 0, (k - 8) * 0.11).map(([x, y]) => [x * (1 - Math.abs(k - 8) * 0.1), y]));
            for (let k = 0; k < 8; k++) {
                const a = (k * TAU) / 8;
                out.push([[0, 0], [Math.cos(a) * 0.95, Math.sin(a) * 0.02 - 0.9]]);
            }
            return out;
        },
    },
    {
        name: 'Comète', family: 'Lignes', note: 'Un trait court file en laissant une traînée.',
        build: (u) => Array.from({ length: 5 }, (_, k) => {
            const x = ((u * 2 + k * 0.06) % 1.6) - 0.8;
            return [[x, -0.1 + k * 0.05], [Math.min(1, x + 0.4), -0.1 + k * 0.05]];
        }),
    },
];
function patternCount() {
    return PATTERNS.length;
}
const PATTERN_FAMILIES = Array.from(new Set(PATTERNS.map((p) => p.family)));
// Longueur cumulée, pour les tracés progressifs.
function polyLength(p) {
    let d = 0;
    for (let i = 1; i < p.length; i++)
        d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return d;
}

// ---------------------------------------------------------------------------
// src/lib/lasers (d'origine) — catalogue des motifs laser et échantillonnage en segments
// ---------------------------------------------------------------------------
// Système de balayage laser vectoriel (type galvo / ILDA simulé)
// 40 dessins distincts répartis en 7 familles, chacun avec transformation dynamique en cours de tracé.
const LASER_CATEGORY_LABEL = {
    lignes: 'Lignes & Plans',
    fermees: 'Figures fermées',
    spirales: 'Spirales & Vortex',
    grilles: 'Grilles & Géométrie',
    rosaces: 'Rosaces & Fleurs',
    ondes: 'Ondes & Lissajous',
    rubans: 'Rubans & Morphing',
};
const TAU = Math.PI * 2;
function rot2(x, y, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [x * c - y * s, x * s + y * c];
}
// Utilitaire : crée une ligne continue entre deux points
function seg(out, x0, y0, x1, y1, steps = 8) {
    for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        out.push({ x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, blank: i === 0, u: 0 });
    }
}
// Utilitaire : polygone régulier fermé avec coins nets
function poly(out, sides, r, angle, sub = 6, cx = 0, cy = 0) {
    for (let s = 0; s < sides; s++) {
        const a0 = angle + (s / sides) * TAU;
        const a1 = angle + ((s + 1) / sides) * TAU;
        const x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
        const x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
        for (let i = 0; i < sub; i++) {
            const f = i / sub;
            out.push({ x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, blank: s === 0 && i === 0, u: 0 });
        }
    }
    const a0 = angle;
    out.push({ x: cx + Math.cos(a0) * r, y: cy + Math.sin(a0) * r, blank: false, u: 1 });
}
function finalize(pts) {
    const n = Math.max(1, pts.length - 1);
    for (let i = 0; i < pts.length; i++)
        pts[i].u = i / n;
    return pts;
}
const LASER_PATTERNS = [
    // ───────── 1. LIGNES & PLANS (6) ─────────
    {
        id: 0, name: 'Nappe horizontale', category: 'lignes',
        transform: 'Tanguement lent et respiration de largeur dans la brume.',
        build: (t, evo) => {
            const out = [];
            const tilt = Math.sin(t * 0.9) * 0.25 * evo;
            const yOff = Math.sin(t * 0.55) * 0.35 * evo;
            const N = 40;
            for (let i = 0; i <= N; i++) {
                const f = i / N * 2 - 1;
                out.push({ x: f, y: yOff + f * tilt, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 1, name: 'Éventail de rayons', category: 'lignes',
        transform: 'Ouverture et fermeture en éventail de 7 traits distincts.',
        build: (t, evo) => {
            const out = [];
            const K = 7;
            const spread = 0.5 + 0.5 * Math.sin(t * 1.1) * evo;
            for (let k = 0; k < K; k++) {
                const x = ((k / (K - 1)) * 2 - 1) * (0.45 + 0.55 * spread);
                const y = Math.sin(t * 1.5 + k * 0.6) * 0.22 * evo;
                seg(out, x - 0.035, y - 0.03, x + 0.035, y + 0.03, 3);
            }
            return finalize(out);
        },
    },
    {
        id: 2, name: 'Double nappe croisée (X)', category: 'lignes',
        transform: 'Ciseaux lumineux qui s’ouvrent et pivotent en continu.',
        build: (t, evo) => {
            const out = [];
            const ang = 0.35 + 0.5 * Math.sin(t * 0.8) * evo;
            const rot = t * 0.35 * evo;
            for (const sgn of [-1, 1]) {
                const a = rot + sgn * ang;
                const c = Math.cos(a), s = Math.sin(a);
                seg(out, -c, -s, c, s, 20);
            }
            return finalize(out);
        },
    },
    {
        id: 3, name: 'Rideau vertical balayé', category: 'lignes',
        transform: '5 colonnades verticales qui ondulent de gauche à droite.',
        build: (t, evo) => {
            const out = [];
            for (let k = 0; k < 5; k++) {
                const bx = ((k / 4) * 2 - 1) * 0.82;
                const drift = Math.sin(t * 1.1 + k * 0.9) * 0.14 * evo;
                seg(out, bx + drift, -0.82, bx - drift * 0.5, 0.82, 10);
            }
            return finalize(out);
        },
    },
    {
        id: 4, name: 'Échelle de plans parallèles', category: 'lignes',
        transform: '4 nappes horizontales qui défilent verticalement.',
        build: (t, evo) => {
            const out = [];
            for (let k = 0; k < 4; k++) {
                const raw = ((k / 4 + t * 0.16 * evo) % 1 + 1) % 1;
                const y = raw * 1.6 - 0.8;
                const w = 0.55 + 0.4 * Math.sin(raw * Math.PI);
                seg(out, -w, y, w, y, 12);
            }
            return finalize(out);
        },
    },
    {
        id: 5, name: 'Rayon solitaire (trouée)', category: 'lignes',
        transform: 'Un seul trait fin qui court lentement et perce les trouées de brume.',
        build: (t, evo) => {
            const out = [];
            const x = Math.sin(t * 0.65) * 0.88;
            const y = Math.cos(t * 0.42) * 0.42 * evo;
            // Petit segment très concentré pour un trait fin ultra-lisible
            for (let i = 0; i <= 12; i++) {
                const f = (i / 12 - 0.5) * 0.08;
                out.push({ x: x + f, y: y + Math.sin(t * 2) * f * 0.4, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    // ───────── 2. FIGURES FERMÉES (6) ─────────
    {
        id: 6, name: 'Tunnel circulaire pur', category: 'fermees',
        transform: 'Respiration radiale et légère déformation elliptique.',
        build: (t, evo) => {
            const out = [];
            const rx = 0.72 + 0.16 * Math.sin(t * 1.2) * evo;
            const ry = 0.72 + 0.16 * Math.cos(t * 0.9) * evo;
            const N = 64;
            for (let i = 0; i <= N; i++) {
                const a = (i / N) * TAU;
                out.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 7, name: 'Triangle tournant', category: 'fermees',
        transform: 'Rotation continue et doublement interne en contre-rotation.',
        build: (t, evo) => {
            const out = [];
            poly(out, 3, 0.86, t * 0.7 * evo - Math.PI / 2, 12);
            if (evo > 0.25)
                poly(out, 3, 0.45 * evo, -t * 1.1 * evo + Math.PI / 6, 8);
            return finalize(out);
        },
    },
    {
        id: 8, name: 'Tunnel carré / Losange', category: 'fermees',
        transform: 'Bascule progressive entre carré droit et losange en rotation.',
        build: (t, evo) => {
            const out = [];
            const r = 0.75 + 0.12 * Math.sin(t * 1.4) * evo;
            poly(out, 4, r, Math.PI / 4 + t * 0.55 * evo, 12);
            return finalize(out);
        },
    },
    {
        id: 9, name: 'Hexagone alvéole', category: 'fermees',
        transform: 'Expansion rythmique et torsion lente des sommets.',
        build: (t, evo) => {
            const out = [];
            poly(out, 6, 0.82, t * 0.45 * evo, 8);
            poly(out, 6, 0.42 + 0.14 * Math.sin(t * 1.5) * evo, -t * 0.65 * evo + Math.PI / 6, 6);
            return finalize(out);
        },
    },
    {
        id: 10, name: 'Étoile à 5 branches', category: 'fermees',
        transform: 'Les pointes s’effilent puis s’arrondissent en tournant.',
        build: (t, evo) => {
            const out = [];
            const inner = 0.34 + 0.2 * Math.sin(t * 1.2) * evo;
            const rot = t * 0.5 * evo - Math.PI / 2;
            const N = 10;
            for (let s = 0; s < N; s++) {
                const a0 = rot + (s / N) * TAU;
                const a1 = rot + ((s + 1) / N) * TAU;
                const r0 = s % 2 === 0 ? 0.88 : inner;
                const r1 = (s + 1) % 2 === 0 ? 0.88 : inner;
                const x0 = Math.cos(a0) * r0, y0 = Math.sin(a0) * r0;
                const x1 = Math.cos(a1) * r1, y1 = Math.sin(a1) * r1;
                for (let i = 0; i < 6; i++) {
                    const f = i / 6;
                    out.push({ x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, blank: s === 0 && i === 0, u: 0 });
                }
            }
            out.push({ x: Math.cos(rot) * 0.88, y: Math.sin(rot) * 0.88, blank: false, u: 1 });
            return finalize(out);
        },
    },
    {
        id: 11, name: 'Diamant plié (octaèdre)', category: 'fermees',
        transform: 'Effet de rotation 3D d’un cristal facetté.',
        build: (t, evo) => {
            const out = [];
            const a = t * 0.85 * evo;
            const c = Math.cos(a) * 0.72, s = Math.sin(a) * 0.34;
            const pts = [[0, -0.88], [c, s], [0, 0.88], [-c, -s], [0, -0.88]];
            for (let i = 0; i < pts.length - 1; i++)
                seg(out, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 8);
            seg(out, -c, -s, c, s, 8);
            seg(out, 0, -0.88, Math.sin(a) * 0.72, -Math.cos(a) * 0.25, 6);
            seg(out, Math.sin(a) * 0.72, -Math.cos(a) * 0.25, 0, 0.88, 6);
            return finalize(out);
        },
    },
    // ───────── 3. SPIRALES & VORTEX (6) ─────────
    {
        id: 12, name: 'Spirale d’Archimède', category: 'spirales',
        transform: 'Enroulement continu de 3,5 tours qui aspire vers le centre.',
        build: (t, evo) => {
            const out = [];
            const turns = 2.4 + 1.4 * evo;
            const N = 84;
            for (let i = 0; i <= N; i++) {
                const f = i / N;
                const a = f * turns * TAU - t * 1.4 * (0.4 + evo);
                const r = 0.06 + f * 0.84;
                out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 13, name: 'Double hélice', category: 'spirales',
        transform: 'Deux bras opposés qui s’enroulent et respirent ensemble.',
        build: (t, evo) => {
            const out = [];
            const N = 42;
            for (let arm = 0; arm < 2; arm++) {
                for (let i = 0; i <= N; i++) {
                    const f = i / N;
                    const a = arm * Math.PI + f * (2.2 + evo) * TAU - t * 1.2;
                    const r = 0.08 + f * 0.8;
                    out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, blank: i === 0, u: 0 });
                }
            }
            return finalize(out);
        },
    },
    {
        id: 14, name: 'Vortex logarithmique', category: 'spirales',
        transform: 'Spirale exponentielle accélérée qui se resserre au cœur.',
        build: (t, evo) => {
            const out = [];
            const N = 80;
            for (let i = 0; i <= N; i++) {
                const f = i / N;
                const a = f * 3.8 * TAU - t * 1.8 * (0.4 + evo);
                const r = 0.04 * Math.pow(22, f);
                out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 15, name: 'Spirale carrée (labyrinthe)', category: 'spirales',
        transform: 'Labyrinthe anguleux qui pivote et se replie.',
        build: (t, evo) => {
            const out = [];
            const rot = t * 0.45 * evo;
            let x = 0, y = 0;
            const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
            for (let s = 0; s < 14; s++) {
                const len = (s + 1) * 0.115;
                const nx = x + dirs[s % 4][0] * len;
                const ny = y + dirs[s % 4][1] * len;
                const [rx0, ry0] = rot2(x, y, rot);
                const [rx1, ry1] = rot2(nx, ny, rot);
                for (let k = 0; k < 5; k++) {
                    const f = k / 5;
                    out.push({ x: rx0 + (rx1 - rx0) * f, y: ry0 + (ry1 - ry0) * f, blank: s === 0 && k === 0, u: 0 });
                }
                x = nx;
                y = ny;
            }
            return finalize(out);
        },
    },
    {
        id: 16, name: 'Galaxie à 3 bras', category: 'spirales',
        transform: 'Trois bras courbes qui balaient la brume en hélice.',
        build: (t, evo) => {
            const out = [];
            const twist = 1.6 + 1.6 * Math.sin(t * 0.6) * evo;
            for (let arm = 0; arm < 3; arm++) {
                const base = (arm / 3) * TAU + t * 0.8;
                for (let i = 0; i <= 26; i++) {
                    const f = i / 26;
                    const a = base + f * twist;
                    const r = 0.08 + f * 0.82;
                    out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, blank: i === 0, u: 0 });
                }
            }
            return finalize(out);
        },
    },
    {
        id: 17, name: 'Spirale ondulée (pulsée)', category: 'spirales',
        transform: 'Spirale modulée par une onde radiale qui se propage vers l’extérieur.',
        build: (t, evo) => {
            const out = [];
            const N = 88;
            for (let i = 0; i <= N; i++) {
                const f = i / N;
                const a = f * 3.0 * TAU - t * 0.9;
                const ripple = 1 + 0.18 * evo * Math.sin(f * 18 - t * 4.5);
                const r = (0.09 + f * 0.72) * ripple;
                out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    // ───────── 4. GRILLES & GÉOMÉTRIE (6) ─────────
    {
        id: 18, name: 'Grille cartésienne', category: 'grilles',
        transform: 'Quadrillage 4×4 qui ondule en vague douce.',
        build: (t, evo) => {
            const out = [];
            for (let k = 0; k < 4; k++) {
                const v = (k / 3) * 1.4 - 0.7;
                for (let i = 0; i <= 10; i++) {
                    const x = (i / 10) * 1.5 - 0.75;
                    const y = v + Math.sin(x * 3 + t * 1.4 + k) * 0.07 * evo;
                    out.push({ x, y, blank: i === 0, u: 0 });
                }
            }
            for (let k = 0; k < 4; k++) {
                const v = (k / 3) * 1.4 - 0.7;
                for (let i = 0; i <= 10; i++) {
                    const y = (i / 10) * 1.5 - 0.75;
                    const x = v + Math.cos(y * 3 + t * 1.4 + k) * 0.07 * evo;
                    out.push({ x, y, blank: i === 0, u: 0 });
                }
            }
            return finalize(out);
        },
    },
    {
        id: 19, name: 'Grille polaire (cible)', category: 'grilles',
        transform: 'Deux anneaux concentriques traversés par un réticule rotatif.',
        build: (t, evo) => {
            const out = [];
            for (const r of [0.38, 0.82]) {
                for (let i = 0; i <= 32; i++) {
                    const a = (i / 32) * TAU;
                    out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, blank: i === 0, u: 0 });
                }
            }
            const rot = t * 0.55 * evo;
            for (let k = 0; k < 3; k++) {
                const a = rot + (k / 3) * Math.PI;
                seg(out, -Math.cos(a) * 0.88, -Math.sin(a) * 0.88, Math.cos(a) * 0.88, Math.sin(a) * 0.88, 6);
            }
            return finalize(out);
        },
    },
    {
        id: 20, name: 'Tunnel de carrés fuyants', category: 'grilles',
        transform: '3 cadres qui zooment en boucle vers le spectateur en vrillant.',
        build: (t, evo) => {
            const out = [];
            for (let k = 0; k < 3; k++) {
                const phase = ((k / 3 + t * 0.28 * (0.4 + evo)) % 1 + 1) % 1;
                const r = 0.14 + phase * 0.82;
                poly(out, 4, r, Math.PI / 4 + phase * 0.8 * evo, 7);
            }
            return finalize(out);
        },
    },
    {
        id: 21, name: 'Perspective / Corridor fuyant', category: 'grilles',
        transform: 'Lignes de fuite architecturales qui basculent en tangage.',
        build: (t, evo) => {
            const out = [];
            const vx = Math.sin(t * 0.65) * 0.35 * evo;
            const vy = -0.1 + Math.cos(t * 0.5) * 0.25 * evo;
            const corners = [[-0.9, -0.75], [0.9, -0.75], [0.9, 0.75], [-0.9, 0.75], [0, -0.75], [0, 0.75]];
            for (const [cx, cy] of corners)
                seg(out, vx, vy, cx, cy, 8);
            poly(out, 4, 0.45, Math.PI / 4, 6, vx * 0.5, vy * 0.5);
            return finalize(out);
        },
    },
    {
        id: 22, name: 'Matrice de points balayés', category: 'grilles',
        transform: '16 micro-traits en constellation qui ondulent en vagues.',
        build: (t, evo) => {
            const out = [];
            for (let r = 0; r < 4; r++) {
                for (let c = 0; c < 4; c++) {
                    const x = (c / 3) * 1.4 - 0.7;
                    const y = (r / 3) * 1.2 - 0.6 + Math.sin(t * 2.2 + c * 0.9 + r * 0.7) * 0.12 * evo;
                    seg(out, x - 0.03, y, x + 0.03, y, 2);
                }
            }
            return finalize(out);
        },
    },
    {
        id: 23, name: 'Prisme triangulaire 3D', category: 'grilles',
        transform: 'Rotation spatiale de deux triangles reliés par leurs arêtes.',
        build: (t, evo) => {
            const out = [];
            const a = t * 0.75 * (0.4 + evo);
            const ptsF = [];
            const ptsB = [];
            for (let k = 0; k < 3; k++) {
                const th = a + (k / 3) * TAU;
                ptsF.push([Math.cos(th) * 0.72, Math.sin(th) * 0.42 - 0.34]);
                ptsB.push([Math.cos(th + 0.35 * evo) * 0.72, Math.sin(th + 0.35 * evo) * 0.42 + 0.34]);
            }
            for (let k = 0; k < 3; k++) {
                const nk = (k + 1) % 3;
                seg(out, ptsF[k][0], ptsF[k][1], ptsF[nk][0], ptsF[nk][1], 5);
                seg(out, ptsB[k][0], ptsB[k][1], ptsB[nk][0], ptsB[nk][1], 5);
                seg(out, ptsF[k][0], ptsF[k][1], ptsB[k][0], ptsB[k][1], 5);
            }
            return finalize(out);
        },
    },
    // ───────── 5. ROSACES & FLEURS (6) ─────────
    {
        id: 24, name: 'Rosace 4 pétales (trèfle)', category: 'rosaces',
        transform: 'Courbe polaire cos(2θ) qui tourne et gonfle ses pétales.',
        build: (t, evo) => {
            const out = [];
            const N = 84;
            const rot = t * 0.55 * evo;
            const bias = 0.15 * Math.sin(t * 1.1) * evo;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const r = 0.84 * (Math.cos(2 * th) + bias);
                const [x, y] = rot2(Math.cos(th) * r, Math.sin(th) * r, rot);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 25, name: 'Rosace 6 pétales', category: 'rosaces',
        transform: 'Corolle à 6 pétales tournant doucement dans la fumée.',
        build: (t, evo) => {
            const out = [];
            const N = 90;
            const rot = t * 0.45 * evo;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const r = 0.85 * Math.abs(Math.sin(3 * th));
                const [x, y] = rot2(Math.cos(th) * r, Math.sin(th) * r, rot);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 26, name: 'Rosace 7 pétales (étoile courbe)', category: 'rosaces',
        transform: 'Rosace impaire à 7 boucles en rotation lente.',
        build: (t, evo) => {
            const out = [];
            const N = 96;
            const rot = -t * 0.4 * evo;
            const pulse = 0.72 + 0.16 * Math.sin(t * 1.3) * evo;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const r = pulse * Math.abs(Math.cos(3.5 * th));
                const [x, y] = rot2(Math.cos(th) * r, Math.sin(th) * r, rot);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 27, name: 'Spirographe (hypotrochoïde)', category: 'rosaces',
        transform: 'La distance du traceur varie en direct, transformant les boucles.',
        build: (t, evo) => {
            const out = [];
            const R = 0.56, r = 0.21;
            const d = 0.34 + 0.18 * Math.sin(t * 0.75) * evo;
            const N = 96;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * 3 * TAU + t * 0.25;
                const x = (R - r) * Math.cos(th) + d * Math.cos(((R - r) / r) * th);
                const y = (R - r) * Math.sin(th) - d * Math.sin(((R - r) / r) * th);
                out.push({ x: x * 0.95, y: y * 0.95, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 28, name: 'Mandala double couronne', category: 'rosaces',
        transform: 'Deux couronnes florales imbriquées tournant en sens inverses.',
        build: (t, evo) => {
            const out = [];
            const N = 48;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const r = 0.68 + 0.18 * Math.cos(8 * th);
                const [x, y] = rot2(Math.cos(th) * r, Math.sin(th) * r, t * 0.35 * evo);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const r = 0.36 + 0.12 * Math.sin(5 * th);
                const [x, y] = rot2(Math.cos(th) * r, Math.sin(th) * r, -t * 0.65 * evo);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 29, name: 'Fleur en éclosion', category: 'rosaces',
        transform: 'Bourgeon fermé qui s’ouvre en 5 pétales déployés puis se referme.',
        build: (t, evo) => {
            const out = [];
            const bloom = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.85) * evo);
            const rot = t * 0.3 * evo;
            const N = 85;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const petal = Math.pow(0.5 + 0.5 * Math.cos(5 * th), 1.4);
                const r = (0.18 + 0.72 * petal) * bloom;
                const [x, y] = rot2(Math.cos(th) * r, Math.sin(th) * r, rot);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    // ───────── 6. ONDES & LISSAJOUS (5) ─────────
    {
        id: 30, name: 'Onde sinusoïdale simple', category: 'ondes',
        transform: 'Vague qui file latéralement avec amplitude modulée.',
        build: (t, evo) => {
            const out = [];
            const N = 64;
            const amp = 0.32 + 0.32 * Math.sin(t * 0.7) * evo;
            for (let i = 0; i <= N; i++) {
                const f = i / N;
                const x = f * 1.9 - 0.95;
                const y = Math.sin(f * TAU * 2.2 - t * 2.4) * amp;
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 31, name: 'Onde stationnaire harmonique', category: 'ondes',
        transform: 'Double corde vibrante à 3 fuseaux en opposition de phase.',
        build: (t, evo) => {
            const out = [];
            const N = 40;
            const beat = Math.sin(t * 2.6) * (0.35 + 0.45 * evo);
            for (const sgn of [-1, 1]) {
                for (let i = 0; i <= N; i++) {
                    const f = i / N;
                    const x = f * 1.85 - 0.925;
                    const env = Math.sin(f * Math.PI);
                    const y = sgn * Math.sin(f * 3 * Math.PI) * env * beat;
                    out.push({ x, y, blank: i === 0, u: 0 });
                }
            }
            return finalize(out);
        },
    },
    {
        id: 32, name: 'Lissajous 3:2 (nœud)', category: 'ondes',
        transform: 'Déphasage continu créant l’illusion d’un ruban 3D en rotation.',
        build: (t, evo) => {
            const out = [];
            const phase = t * 0.95 * (0.35 + evo);
            const N = 84;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                out.push({ x: Math.sin(3 * th + phase) * 0.86, y: Math.sin(2 * th) * 0.74, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 33, name: 'Lissajous 5:4 (tissage)', category: 'ondes',
        transform: 'Maille harmonique serrée qui respire par déphasage.',
        build: (t, evo) => {
            const out = [];
            const phase = t * 0.75 * (0.35 + evo);
            const N = 96;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                out.push({ x: Math.sin(5 * th + phase) * 0.85, y: Math.sin(4 * th) * 0.72, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 34, name: 'Onde cardio / Pulsation', category: 'ondes',
        transform: 'Pic d’impulsion qui défile le long d’une ligne tendue.',
        build: (t, evo) => {
            const out = [];
            const N = 72;
            const peak = ((t * 0.45 * (0.4 + evo)) % 1.4) - 0.2;
            for (let i = 0; i <= N; i++) {
                const f = i / N;
                const x = f * 1.9 - 0.95;
                const d = (f - peak) * 16;
                const y = -Math.exp(-d * d) * Math.sin(d * 2.2) * 0.78;
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    // ───────── 7. RUBANS & MORPHING (5) ─────────
    {
        id: 35, name: 'Ruban de Möbius (Infini ∞)', category: 'rubans',
        transform: 'Lemniscate en 8 qui bascule et vrille dans l’espace.',
        build: (t, evo) => {
            const out = [];
            const rot = Math.sin(t * 0.6) * 0.45 * evo;
            const twist = 0.22 * Math.sin(t * 1.3) * evo;
            const N = 84;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const denom = 1 + Math.sin(th) * Math.sin(th);
                const lx = (0.9 * Math.cos(th)) / denom;
                const ly = (0.9 * Math.sin(th) * Math.cos(th)) / denom + Math.sin(2 * th + t) * twist;
                const [x, y] = rot2(lx, ly, rot);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 36, name: 'Ruban tressé double', category: 'rubans',
        transform: 'Deux rubans entrelacés qui glissent et croisent leurs nappes.',
        build: (t, evo) => {
            const out = [];
            const N = 44;
            for (let s = 0; s < 2; s++) {
                for (let i = 0; i <= N; i++) {
                    const f = i / N;
                    const x = f * 1.9 - 0.95;
                    const y = Math.sin(f * TAU * 1.5 - t * 1.8 + s * Math.PI) * (0.28 + 0.25 * evo)
                        + Math.cos(f * TAU * 0.5 + t * 0.7) * 0.16 * evo;
                    out.push({ x, y, blank: i === 0, u: 0 });
                }
            }
            return finalize(out);
        },
    },
    {
        id: 37, name: 'Papillon / Ailes polaires', category: 'rubans',
        transform: 'Courbe du papillon dont les ailes battent lentement.',
        build: (t, evo) => {
            const out = [];
            const flap = 0.7 + 0.3 * Math.cos(t * 1.9) * evo;
            const N = 96;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                const r = (Math.exp(Math.cos(th)) - 2 * Math.cos(4 * th) + Math.pow(Math.sin(th / 12), 5)) * 0.21;
                out.push({ x: Math.sin(th) * r * flap, y: -Math.cos(th) * r * 0.92, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 38, name: 'Morphing Cercle → Carré → Étoile', category: 'rubans',
        transform: 'Transformation fluide et continue entre 3 géométries iconiques.',
        build: (t, evo) => {
            const out = [];
            const cycle = ((t * 0.22 * (0.35 + evo)) % 3 + 3) % 3;
            const rot = t * 0.35 * evo;
            const N = 84;
            for (let i = 0; i <= N; i++) {
                const th = (i / N) * TAU;
                // rayon cercle = 0.78
                const rCircle = 0.78;
                // rayon carré
                const rSquare = 0.68 / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
                // rayon étoile 5 branches
                const rStar = 0.58 + 0.3 * Math.cos(5 * th);
                let r;
                if (cycle < 1)
                    r = rCircle + (rSquare - rCircle) * smooth(cycle);
                else if (cycle < 2)
                    r = rSquare + (rStar - rSquare) * smooth(cycle - 1);
                else
                    r = rStar + (rCircle - rStar) * smooth(cycle - 2);
                const [x, y] = rot2(Math.cos(th) * r, Math.sin(th) * r, rot);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
    {
        id: 39, name: 'Vague liquide en dérive', category: 'rubans',
        transform: 'Ruban organique multi-harmonique évoquant une aurore boréale.',
        build: (t, evo) => {
            const out = [];
            const N = 76;
            for (let i = 0; i <= N; i++) {
                const f = i / N;
                const x = f * 1.92 - 0.96;
                const y = (Math.sin(f * 5.2 - t * 1.4) * 0.32 +
                    Math.sin(f * 11.3 + t * 2.1) * 0.14 * evo +
                    Math.cos(f * 2.7 - t * 0.6) * 0.18);
                out.push({ x, y, blank: i === 0, u: 0 });
            }
            return finalize(out);
        },
    },
];
function smooth(x) {
    const c = Math.max(0, Math.min(1, x));
    return c * c * (3 - 2 * c);
}
// Extrait les segments visibles à l'instant t selon le sens, la vitesse, l'évolution et la persistance.
function sampleLaserSegments(patternIndex, t, speed, direction, // -1 = anti-horaire, 0 = ping-pong, 1 = horaire
evolution, persistence) {
    const idx = ((Math.round(patternIndex) % LASER_PATTERNS.length) + LASER_PATTERNS.length) % LASER_PATTERNS.length;
    const pat = LASER_PATTERNS[idx];
    const sp = 0.25 + speed * 2.2;
    const dirSign = direction < -0.3 ? -1 : direction > 0.3 ? 1 : 0;
    const animT = dirSign === 0 ? Math.sin(t * sp * 0.65) * 3.0 : t * sp * dirSign;
    const pts = pat.build(animT, evolution);
    if (pts.length < 2)
        return [];
    // Position de la tête de balayage galvo le long du tracé (0..1)
    const rawHead = t * (0.45 + speed * 2.4);
    const head = dirSign === 0
        ? 0.5 - 0.5 * Math.cos(rawHead * Math.PI)
        : ((dirSign * rawHead) % 1 + 1) % 1;
    const trail = Math.max(0.12, Math.min(1, persistence));
    const segs = [];
    for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        if (b.blank)
            continue;
        // Distance circulaire entre ce segment et la tête de balayage
        let dist = head - b.u;
        if (dirSign >= 0) {
            if (dist < 0)
                dist += 1;
        }
        else {
            dist = b.u - head;
            if (dist < 0)
                dist += 1;
        }
        let scanAmp = 1;
        if (trail < 0.98) {
            if (dist > trail)
                continue;
            const frac = 1 - dist / trail;
            // Tête lumineuse + traînée persistante réaliste
            scanAmp = 0.22 + 0.78 * Math.pow(frac, 0.7);
        }
        else {
            // Figure complète avec léger miroitement de balayage galvo vivant
            scanAmp = 0.82 + 0.18 * Math.exp(-dist * 7.0);
        }
        // Détection d'angle vif (les miroirs galvo ralentissent aux coins -> point plus brillant)
        let cornerBoost = 0;
        if (i + 1 < pts.length && !pts[i + 1].blank) {
            const dx1 = b.x - a.x, dy1 = b.y - a.y;
            const dx2 = pts[i + 1].x - b.x, dy2 = pts[i + 1].y - b.y;
            const l1 = Math.hypot(dx1, dy1) || 1;
            const l2 = Math.hypot(dx2, dy2) || 1;
            const dot = (dx1 * dx2 + dy1 * dy2) / (l1 * l2);
            if (dot < 0.75)
                cornerBoost = (0.75 - dot) * 0.65;
        }
        segs.push({
            x0: a.x, y0: a.y, x1: b.x, y1: b.y,
            intensity: scanAmp,
            colorT: b.u,
            cornerBoost,
        });
    }
    return segs;
}

const families = { Lignes: 'lignes', Figures: 'fermees', Spirales: 'spirales', Grilles: 'grilles', Rosaces: 'rosaces', Ondes: 'ondes', Rubans: 'rubans', Volumes: 'volumes' };
LASER_CATEGORY_LABEL.volumes = 'Volumes';
for (const item of PATTERNS) {
    const id = LASER_PATTERNS.length;
    LASER_PATTERNS.push({ id, name: item.name, category: families[item.family], transform: item.note, build(t, e) {
            const lines = item.build(((t * (.07 + .13 * e) + id * .13) % 1 + 1) % 1), points = [];
            for (const line of lines)
                line.forEach(([x, y], j) => points.push({ x, y: -y, blank: j === 0, u: 0 }));
            points.forEach((p, j) => p.u = j / Math.max(1, points.length - 1));
            return points;
        } });
}

// Doublons retirés (lot 7) : quinze motifs presque identiques à un autre ; on garde le plus beau de chaque paire.
// ancien numéro → numéro gardé (dans l'ancienne numérotation), puis renumérotation continue (MOTIF_ANCIEN : ancien → nouveau).
const DOUBLONS = { 4: 41, 13: 65, 15: 66, 18: 46, 20: 48, 35: 81, 37: 85, 40: 0, 42: 3, 55: 10, 63: 12, 64: 14, 73: 30, 79: 32, 80: 33 };
const gardes = LASER_PATTERNS.filter((p) => !(p.id in DOUBLONS));
const MOTIF_ANCIEN = LASER_PATTERNS.map((p) => gardes.indexOf(LASER_PATTERNS[p.id in DOUBLONS ? DOUBLONS[p.id] : p.id]));
LASER_PATTERNS.length = 0;
gardes.forEach((p, i) => { p.id = i; LASER_PATTERNS.push(p); });

return {
  MOTIF_ANCIEN,
  LASER_PATTERNS,
  sampleLaserSegments,
  LASER_CATEGORY_LABEL,
};
});

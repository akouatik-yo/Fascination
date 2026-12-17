/* Lumière — Rendu V3 en Canvas 2D (tourne dans le Worker OffscreenCanvas, ou sur le fil principal en repli) : tracés, optique, scanner laser, production.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('rendu', function (interne) {
const { decompresserBase64, createNoise3D } = interne.bibliotheques;
const { clamp, hsv, colorOf, floor, target, PROFILE_MAP } = interne.modele;
const { LASER_PATTERNS } = interne.lasers;
const { theatre } = interne.moteurV1;

// ---------------------------------------------------------------------------
// src/lib/glyphs (d'origine) — tracés des lettres et des emojis (décodage des paquets)
// ---------------------------------------------------------------------------
// Les tracés (gzip + base64) sont décompressés une fois pour toutes par preparerTraces() : DecompressionStream
// est asynchrone, alors que le reste du code lit les tampons de façon synchrone (index, contours, blocs de 64 emojis).
const texte = new TextDecoder();
let traces = null;
let preparation = null;
function preparerTraces(donnees) {
    preparation ||= (async () => {
        const sources = [donnees.emoji.index, donnees.alphabet.data, ...donnees.emoji.chunks];
        const [index, alphabet, ...blocs] = await Promise.all(sources.map((b64) => decompresserBase64(b64)));
        traces = { index, alphabet, blocs };
    })();
    return preparation;
}
const normalize = (s) => s.replace(/\ufe0f/g, '');
let entries;
let fonts;
let symbols;
const cache = new Map();
const prefixes = new Set();
const categories = [
    'Visages',
    'Personnes',
    'Composants',
    'Nature',
    'Cuisine',
    'Voyages',
    'Activités',
    'Objets',
    'Symboles',
    'Drapeaux',
];
function repertoire() {
    if (!entries) {
        entries = JSON.parse(texte.decode(traces.index));
        symbols = new Map();
        entries.forEach(([text], i) => {
            const key = normalize(text);
            symbols.set(key, i);
            let prefix = '';
            for (const ch of key) {
                prefix += ch;
                if (prefix !== key)
                    prefixes.add(prefix);
            }
        });
    }
    return entries;
}
// Blocks of 64 keep memory proportional to the messages and picker pages in use.
function layersOf(index) {
    if (cache.has(index))
        return cache.get(index);
    let cursor = repertoire()[index][4];
    const block = index >> 6;
    const data = traces.blocs[block];
    const word = () => data[cursor++] | (data[cursor++] << 8);
    const layers = Array.from({ length: word() }, () => {
        const rgb = data[cursor++] * 65536 + data[cursor++] * 256 + data[cursor++];
        const lines = Array.from({ length: word() }, () => {
            const len = word();
            const line = Array.from(data.subarray(cursor, cursor + len));
            cursor += len;
            return line;
        });
        return { color: '#' + rgb.toString(16).padStart(6, '0'), lines };
    });
    if (cache.size >= 192)
        cache.delete(cache.keys().next().value);
    cache.set(index, layers);
    return layers;
}
// Longest official sequence wins, independently of Android's ICU / grapheme version.
function tokenize(value) {
    const chars = [...normalize(value.normalize('NFC').replace(/\r\n?/g, '\n'))];
    if (!symbols && /[^\x00-\x7f]/.test(value))
        repertoire();
    const tokens = [];
    for (let i = 0; i < chars.length;) {
        let key = '', symbol, end = i + 1;
        if (symbols) {
            for (let k = i; k < chars.length; k++) {
                key += chars[k];
                if (symbols.has(key)) {
                    end = k + 1;
                    symbol = symbols.get(key);
                }
                if (!prefixes.has(key))
                    break;
            }
        }
        if (chars[i] !== '\ufe0e')
            tokens.push({ text: chars.slice(i, end).join(''), symbol });
        i = end;
    }
    return tokens;
}
// Outline non-bundled scripts with the local text shaper. Official emoji never use this path.
function localOutline(text) {
    const cv = typeof document === 'undefined' ? new OffscreenCanvas(128, 128) : document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const c = cv.getContext('2d');
    c.font = '600 90px sans-serif';
    c.fillText(text, 4, 96, 114);
    const m = c.getImageData(0, 0, 128, 128).data;
    const pixel = (x, y) => x >= 0 && y >= 0 && x < 128 && y < 128 && m[(y * 128 + x) * 4 + 3] > 105;
    const edges = new Map();
    function edge(a, b) {
        const list = edges.get(a) || [];
        list.push(b);
        edges.set(a, list);
    }
    for (let y = 0; y < 128; y++)
        for (let x = 0; x < 128; x++)
            if (pixel(x, y)) {
                const n = y * 129 + x;
                if (!pixel(x, y - 1))
                    edge(n, n + 1);
                if (!pixel(x + 1, y))
                    edge(n + 1, n + 130);
                if (!pixel(x, y + 1))
                    edge(n + 130, n + 129);
                if (!pixel(x - 1, y))
                    edge(n + 129, n);
            }
    const paths = [];
    while (edges.size) {
        const first = edges.keys().next().value;
        let cur = first;
        const line = [];
        do {
            line.push(((cur % 129) - 4) * 3.1, (Math.floor(cur / 129) - 96) * 3.1 + 252);
            const next = edges.get(cur);
            if (!next)
                break;
            const dest = next.pop();
            if (!next.length)
                edges.delete(cur);
            cur = dest;
        } while (cur !== first);
        if (line.length > 4)
            paths.push([...line, line[0], line[1]]);
    }
    return [Math.min(c.measureText(text).width, 114) * 3.1, paths];
}
function letter(char, font) {
    if (/\s/.test(char))
        return [char === '\t' ? 380 : 125, []];
    if (!fonts)
        fonts = JSON.parse(texte.decode(traces.alphabet));
    const glyph = fonts[font]?.[char] || fonts[1][char] || fonts[0][char];
    if (glyph)
        return glyph;
    const fallback = localOutline(char);
    fonts[1][char] = fallback;
    return fallback;
}

// ---------------------------------------------------------------------------
// src/lib/optics (d'origine) — outils d'optique : couches, cônes, halos, brume (bruit simplex)
// ---------------------------------------------------------------------------
const W = 1600, H = 900, TAU = Math.PI * 2;
// A software compositor can cost more to synchronise than a small CPU bitmap.
const lowPower = typeof navigator !== 'undefined' && navigator.hardwareConcurrency <= 3;
const layer = (w = W, h = H) => {
    if (typeof document === 'undefined')
        return new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: lowPower });
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d', { willReadFrequently: lowPower });
};
const start = (ctx, blend = 'source-over') => {
    ctx.setTransform(ctx.canvas.width / W, 0, 0, ctx.canvas.height / H, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = blend;
    ctx.clearRect(0, 0, W, H);
};
const stamps = new Map();
function memo(key, build) {
    let value = stamps.get(key);
    if (!value) {
        if (stamps.size >= 125)
            stamps.delete(stamps.keys().next().value);
        value = build().canvas;
        stamps.set(key, value);
    }
    return value;
}
// Cache only a small color lattice for moving color wheels; solid projections keep exact RGB.
function quantize(color) {
    if (color.length === 4)
        return ('#' +
            color
                .slice(1)
                .split('')
                .map((v) => v + v)
                .join(''));
    return ('#' +
        [1, 3, 5]
            .map((i) => (Math.round(parseInt(color.slice(i, i + 2), 16) / 17) * 17).toString(16).padStart(2, '0'))
            .join(''));
}
function glow(c, x, y, rx, ry, color, alpha, hot = false) {
    if (alpha < 0.003 || rx < 0.1 || ry < 0.1)
        return;
    const rgb = quantize(color);
    const stamp = memo(`${hot ? 'fire' : 'glow'}${rgb}`, () => {
        const l = layer(180, 180), g = l.createRadialGradient(90, 90, 0, 90, 90, 90);
        g.addColorStop(0, hot ? '#ffffff' : rgb);
        if (hot) {
            g.addColorStop(0.053, '#ffffff');
            g.addColorStop(0.15, rgb + 'ed');
            g.addColorStop(0.32, rgb + '66');
            g.addColorStop(0.62, rgb + '1b');
        }
        else {
            g.addColorStop(0.24, rgb + 'c2');
            g.addColorStop(0.49, rgb + '63');
            g.addColorStop(0.77, rgb + '1c');
        }
        g.addColorStop(1, rgb + '00');
        l.fillStyle = g;
        l.fillRect(0, 0, 180, 180);
        return l;
    });
    c.globalAlpha = clamp(alpha);
    c.drawImage(stamp, x - rx, y - ry, rx * 2, ry * 2);
    c.globalAlpha = 1;
}
function lens(c, x, y, size, col, intensity) {
    const f = Math.min(1, intensity);
    if (f < 0.004)
        return;
    glow(c, x, y, size * 16, size * 12, col, f * 0.38);
    glow(c, x, y, size * 6.9, size * 6.4, col, f * 0.86, true);
    glow(c, x, y, size * 16, size * 0.38, col, f * 0.61, true);
    glow(c, x, y, size * 1.3, size * 1.2, '#ffffff', f, true);
    c.globalAlpha = clamp(f * 1.45);
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(x, y, size * 0.69, size * 0.51, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
}
function beamStamp(soft, ratio, col) {
    const mode = Math.round(soft * 6), key = mode + ':' + ratio;
    const texture = memo('alpha' + key, () => {
        const w = 164, h = 272, ctx = layer(w, h), img = ctx.createImageData(w, h), data = img.data;
        for (let j = 0; j < h; j++) {
            const t = j / (h - 1), radius = ratio + (1 - ratio) * t;
            const power = (1 - 0.57 * Math.pow(t, 0.59)) * (1 - 0.21 * t) * Math.min(1, (1 - t) * 32);
            for (let i = 0; i < w; i++) {
                const r = (Math.abs(((i + 0.5) / w) * 2 - 1) * 1.36) / radius;
                const sharp = Math.sqrt(clamp(1 - r * r)) * 0.79 + clamp((1 - r) * 12) * 0.21;
                const diffuse = Math.exp(-4 * r * r);
                const profile = sharp * (1 - mode / 6) + diffuse * (mode / 6) + 0.085 * Math.exp(-1.65 * r * r);
                const k = (i + j * w) * 4;
                data[k] = data[k + 1] = data[k + 2] = 255;
                data[k + 3] = 255 * profile * power;
            }
        }
        ctx.putImageData(img, 0, 0);
        return ctx;
    });
    const rgb = quantize(col);
    return memo('beam' + key + rgb, () => {
        const ctx = layer(texture.width, texture.height);
        ctx.drawImage(texture, 0, 0);
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = rgb;
        ctx.fillRect(0, 0, texture.width, texture.height);
        return ctx;
    });
}
// Project a frustum, not a gradient triangle. The source aperture never shrinks to a point.
function cone(c, sx, sy, x, y, radius, soft, color, power, lensRadius = 6) {
    if (power < 0.004)
        return;
    const dx = x - sx, dy = y - sy, len = Math.hypot(dx, dy);
    if (len < 1)
        return;
    const ratio = clamp(lensRadius / radius);
    const root = ratio < 0.055
        ? 0.035
        : ratio < 0.15
            ? 0.1
            : ratio < 0.31
                ? 0.22
                : ratio < 0.54
                    ? 0.4
                    : ratio < 0.8
                        ? 0.66
                        : 0.94;
    const stamp = beamStamp(soft, root, color);
    c.save();
    c.translate(sx, sy);
    c.rotate(Math.atan2(-dx, dy));
    c.globalAlpha = clamp(power);
    c.drawImage(stamp, -radius * 1.36, -1, radius * 2.72, len + 2);
    if (power > 1) {
        c.globalAlpha = clamp(power - 1);
        c.drawImage(stamp, -radius * 1.36, 0, radius * 2.72, len);
    }
    c.restore();
}
function maskShape(c, idx) {
    c.beginPath();
    switch (idx) {
        case 1:
            for (let k = 0; k < 12; k++) {
                const th = (k * TAU) / 12 - Math.PI / 2, r = k % 2 ? 0.4 : 0.98;
                c.lineTo(Math.cos(th) * r, Math.sin(th) * r);
            }
            c.closePath();
            c.fill();
            break;
        case 2:
            for (let i = -3; i <= 3; i++)
                c.fillRect(-1, i * 0.32 - 0.069, 2, 0.138);
            break;
        case 3:
            for (const r of [0.24, 0.54, 0.83]) {
                c.beginPath();
                c.arc(0, 0, r, 0, TAU);
                c.lineWidth = 0.09;
                c.stroke();
            }
            break;
        case 4:
            for (let k = 0; k < 42; k++) {
                const r = Math.sqrt(k / 43), a = k * 2.39996;
                c.beginPath();
                c.ellipse(Math.cos(a) * r, Math.sin(a) * r, 0.18, 0.067, a * 1.1, 0, TAU);
                c.fill();
            }
            break;
        case 5:
            for (let k = -3; k <= 3; k++)
                for (let j = -3; j <= 3; j++) {
                    c.beginPath();
                    c.arc(j * 0.36, k * 0.36, 0.09, 0, TAU);
                    c.fill();
                }
            break;
        case 6:
            for (let k = 0; k < 3; k++) {
                c.beginPath();
                c.lineWidth = 0.088;
                for (let j = 0; j < 80; j++) {
                    const v = j / 74, an = (k * TAU) / 3 + v * 5;
                    c.lineTo(v * Math.cos(an), v * Math.sin(an));
                }
                c.stroke();
            }
            break;
        case 7:
            for (const r of [0.5, 0.94]) {
                c.beginPath();
                c.lineWidth = 0.09;
                c.moveTo(0, -r);
                c.lineTo(0.866 * r, 0.5 * r);
                c.lineTo(-0.866 * r, 0.5 * r);
                c.closePath();
                c.stroke();
            }
            break;
        case 8:
            for (let k = 0; k < 4; k++) {
                c.fillRect(0.048, 0.048, 0.63, 0.63);
                c.rotate(Math.PI / 2);
            }
            break;
        default:
            c.arc(0, 0, 1, 0, TAU);
            c.fill();
    }
}
function projection(c, x, y, r, aspect, col, power, soft, idx = 0, rot = 0) {
    if (power < 0.005)
        return;
    const a = clamp(power);
    glow(c, x, y, r * 1.83, r * aspect * 1.98, col, a * (idx ? 0.23 : 0.45));
    if (!idx && soft > 0.78) {
        glow(c, x, y, r * 1.25, r * aspect * 1.25, col, a);
        return;
    }
    c.save();
    c.translate(x, y);
    c.scale(r, r * aspect);
    c.rotate(rot);
    c.beginPath();
    c.arc(0, 0, 1, 0, TAU);
    c.clip();
    c.globalAlpha = a;
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, col);
    g.addColorStop(0.97 - soft * 0.89, col + 'ed');
    g.addColorStop(1, col + '00');
    c.fillStyle = g;
    c.strokeStyle = g;
    if (idx && soft > 0.24)
        c.filter = `blur(${(1 + soft * r * 0.036).toFixed(1)}px)`;
    maskShape(c, idx);
    c.restore();
}
// Bake a drifting 3D simplex field just once. Three depth slices are advected independently.
function turbulence(seed) {
    const noise = createNoise3D(() => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296);
    const width = 480, height = 256;
    const n = layer(width, height), img = n.createImageData(width, height);
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const px = x * 0.014, py = y * 0.025;
            const a = noise(px * 0.71, py * 0.6, 4.2), b = noise(px * 0.93, py * 0.81, 6);
            const u = px + 0.5 * a, v = py + 0.46 * b + 0.21 * a;
            const d = noise(u, v, 0.5) +
                noise(2 * u, 2 * v, 2) * 0.53 +
                noise(4 * u, 4 * v, 4) * 0.31 +
                noise(8 * u, 8 * v, 8) * 0.15 +
                noise(16 * u, 16 * v, 6) * 0.07;
            const q = (y * width + x) * 4;
            img.data[q] = img.data[q + 1] = img.data[q + 2] = 255;
            img.data[q + 3] = clamp(0.39 + d * 0.82) * 255;
        }
    n.putImageData(img, 0, 0);
    return n.canvas;
}
let cloud;
function atmosphere(m, t, env, depth, club) {
    if (!cloud)
        cloud = turbulence(325453);
    start(m);
    const z = depth * 7.1, h = env.haze, swell = env.turbulence;
    const factor = clamp(h * 1.62) ** 0.75;
    m.globalAlpha = clamp((0.64 - 0.55 * swell) * factor);
    m.fillStyle = '#fff';
    m.fillRect(0, 0, W, H);
    m.globalCompositeOperation = 'lighter';
    m.globalAlpha = clamp((0.18 + 0.56 * swell) * factor);
    m.drawImage(cloud, -320 + 316 * Math.cos(z + t * 0.1), -130 + 124 * Math.sin(t * 0.11 + z), 2240, club ? 1160 : 1220);
    m.globalAlpha = clamp(0.39 * factor);
    m.drawImage(cloud, -530 + 480 * Math.sin(t * 0.061 - z + 0.3), -360 + 316 * Math.sin(t * 0.073 - z), 2670, 1620);
    m.globalAlpha = 1;
    const x = ((t * 85 + depth * 256 + 600) % 2850) - 600;
    glow(m, x, 455 + Math.sin(t * 0.5) * 130, 580, 170, '#ffffff', env.plumePulse * h * 0.86);
    const gap = env.gapMode;
    if (gap > 0) {
        const center = 800 + Math.sin(t * 0.38) * 145;
        m.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 3; i++)
            glow(m, center, 410, 245, 1080, '#ffffff', gap);
    }
}

// ---------------------------------------------------------------------------
// src/lib/scanner (d'origine) — simulation du balayage laser galvo
// ---------------------------------------------------------------------------
const programs = new Map();
const cycle = (x) => x - Math.floor(x);
function compile(lines, width, height, shapes, type) {
    const pens = [];
    let total = 0;
    for (const line of lines) {
        if (line.length < 4)
            continue;
        const path = new Path2D();
        const d = [0];
        path.moveTo(line[0], line[1]);
        for (let i = 2; i < line.length; i += 2) {
            path.lineTo(line[i], line[i + 1]);
            d.push(d[d.length - 1] + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]));
        }
        if (d[d.length - 1] < 0.01)
            continue;
        const end = total + d[d.length - 1];
        pens.push({ line, path, distance: d, start: total, end });
        // The mirror travels with the laser off before the next connected contour.
        total = end + Math.min(3, (end - total) * 0.06);
    }
    return { pens, total, width, height, shapes, type };
}
function messageProgram(text, font) {
    const key = font + ':' + text;
    const cached = programs.get(key);
    if (cached)
        return cached;
    const rows = text.split(/\r?\n/).map((row) => {
        let width = 0;
        const glyphs = tokenize(row).map(({ text, symbol }) => {
            const x = width;
            if (symbol !== undefined) {
                width += 334;
                return { x, layers: layersOf(symbol), emoji: true };
            }
            const [advance, lines] = letter(text, font);
            width += advance + (font === 1 ? 8 : 29);
            return { x, layers: [{ lines, color: '' }], emoji: false };
        });
        return { glyphs, width: width - (font === 1 ? 8 : 29) };
    });
    const height = (rows.length - 1) * 430 + 252;
    const lines = [];
    const shapes = [];
    for (const [j, row] of rows.entries())
        for (const g of row.glyphs) {
            const y = j * 430 - height / 2;
            for (const layer of g.layers) {
                const path = new Path2D();
                for (const line of layer.lines) {
                    const pts = [];
                    for (let i = 0; i < line.length; i += 2) {
                        const px = g.x - row.width / 2 + line[i] * (g.emoji ? 1.17 : 1) + (g.emoji ? 14 : 0);
                        const py = y + line[i + 1] * (g.emoji ? 1.17 : 1) - (g.emoji ? 23 : 0);
                        if (i === 0)
                            path.moveTo(px, py);
                        else
                            path.lineTo(px, py);
                        pts.push(px, py);
                    }
                    lines.push(pts);
                }
                if (g.emoji)
                    shapes.push({ path, color: layer.color });
            }
        }
    const program = compile(lines, Math.max(1, ...rows.map((r) => r.width)), height, shapes, true);
    if (programs.size >= 14)
        programs.delete(programs.keys().next().value);
    programs.set(key, program);
    return program;
}
function patternProgram(r, t) {
    const p = r.p;
    const a = p.speed === 0 ? 0 : t * (0.19 + p.speed * 1.6);
    const pattern = LASER_PATTERNS[Math.round(p.pattern)] || LASER_PATTERNS[0];
    const points = pattern.build(p.direction === 0 ? Math.sin(a * 0.65) * 3 : p.direction * a, p.evolution);
    const paths = [];
    for (const pt of points) {
        if (pt.blank || !paths.length)
            paths.push([]);
        paths[paths.length - 1].push(pt.x * 285, pt.y * 223);
    }
    return compile(paths, 570, 446, [], false);
}
function pointAt(pen, s) {
    const { line, distance } = pen;
    let l = 0, h = distance.length - 1;
    while (h > l + 1) {
        const mid = (l + h) >> 1;
        if (distance[mid] < s)
            l = mid;
        else
            h = mid;
    }
    const k = clamp((s - distance[l]) / (distance[h] - distance[l] || 1));
    return { x: line[l * 2] * (1 - k) + line[h * 2] * k, y: line[l * 2 + 1] * (1 - k) + line[h * 2 + 1] * k };
}
function scan(r, clock) {
    const p = r.p;
    const program = r.laserMode === 'text' ? messageProgram(r.message || '', r.font || 0) : patternProgram(r, clock);
    const raw = p.speed === 0 ? 0 : clock * (program.type ? 0.035 + p.speed * 0.4 : 0.2 + p.speed * 1.42);
    const direction = p.direction === 0 ? (cycle(raw * 0.5) < 0.5 ? 1 : -1) : p.direction;
    const head = p.direction === 0 ? 1 - Math.abs(1 - cycle(raw * 0.5) * 2) : cycle(direction * raw);
    const size = 0.08 + 0.92 * p.scan;
    const scale = program.type
        ? Math.min(163 / 252, 1030 / program.width, 435 / program.height) * size
        : 1.05 * size;
    return { program, head, direction, scale };
}
const age = (s, u) => cycle(s.direction * (s.head - u));
function hueAt(r, base, u) {
    if (r.p.colorMode === 2)
        return hsv(r.p.hue + 360 * u, r.p.sat);
    if (r.p.colorMode === 1 && u > 0.5)
        return hsv(r.p.hue + 145, r.p.sat);
    return base;
}
// The phosphor layer persists. Only the scan head and the selected angular samples move.
function phosphor(program, scale, unit, color, r) {
    const key = [scale, color, r.p.colorMode].join('.');
    if (program.print?.key === key)
        return program.print;
    const w = Math.ceil((program.width + 118) * scale) + 36, h = Math.ceil((program.height + 266) * scale) + 36;
    const img = layer(w * 2, h * 2);
    img.translate(w, h);
    img.scale(scale * 2, scale * 2);
    img.lineCap = 'round';
    img.lineJoin = 'round';
    const plot = new Path2D();
    for (const pen of program.pens)
        plot.addPath(pen.path);
    img.strokeStyle = color;
    if (r.p.colorMode === 1 || r.p.colorMode === 2) {
        const g = img.createLinearGradient(-program.width * 0.5, 0, program.width * 0.5, 0);
        if (r.p.colorMode === 2)
            for (let i = 0; i <= 12; i++)
                g.addColorStop(i / 12, hueAt(r, color, i / 12));
        else {
            g.addColorStop(0, color);
            g.addColorStop(1, hueAt(r, color, 1));
        }
        img.strokeStyle = g;
    }
    for (const [alpha, width] of [
        [0.035, 19],
        [0.075, 11],
        [0.16, 6.6],
        [0.31, 3.7],
        [0.96, 1.94],
    ]) {
        img.globalAlpha = alpha;
        img.lineWidth = unit * width;
        img.stroke(plot);
    }
    img.lineWidth = unit * 0.88;
    img.strokeStyle = '#fff0fd';
    img.globalAlpha = 0.97;
    img.stroke(plot);
    for (const { path, color } of program.shapes) {
        img.fillStyle = color;
        img.globalAlpha = 0.94;
        img.fill(path);
        img.lineWidth = unit * 0.85;
        img.strokeStyle = color;
        img.globalAlpha = 0.89;
        img.stroke(path);
        img.lineWidth = unit * 0.47;
        img.strokeStyle = '#fffbff';
        img.globalAlpha = 0.69;
        img.stroke(path);
    }
    program.print = { canvas: img.canvas, key, w, h };
    return program.print;
}
// Both artwork and typography are swept by arc length. No segment connects two pens.
function drawScan(s, r, col, air, surface, src, target, power) {
    if (power <= 0.001 || s.program.total <= 0)
        return;
    const { program, scale, head } = s;
    const trail = r.p.persistence;
    const full = trail >= 0.985;
    const text = program.type;
    const plot = new Path2D(), tipPath = new Path2D();
    let tip;
    const spatial = (p) => ({ x: target.x + scale * p.x, y: target.y + scale * p.y });
    const beams = new Path2D(), glints = new Path2D();
    const step = program.total / (text ? 124 : 95);
    const colors = [];
    const gradient = !text && r.p.colorMode > 0 && r.p.colorMode < 3;
    let next = 0, n = 0;
    for (const pen of program.pens) {
        const { line, start, end, distance } = pen;
        if (full && !text)
            plot.addPath(pen.path);
        const portion = program.total * head - start;
        if (portion >= 0 && portion <= end - start)
            tip = spatial(pointAt(pen, portion));
        if (gradient || !full) {
            for (let j = 1; j < distance.length; j++) {
                const u = (start + distance[j]) / program.total;
                if (!full && age(s, u) > trail)
                    continue;
                const piece = gradient ? new Path2D() : plot;
                const a = j * 2;
                piece.moveTo(line[a - 2], line[a - 1]);
                piece.lineTo(line[a], line[a + 1]);
                if (gradient)
                    colors.push({ path: piece, color: hueAt(r, col, u) });
            }
        }
        // Sample a bounded number of rays independently of glyph complexity.
        if (next < start)
            next = start;
        for (; next < end; next += step) {
            const ageHere = age(s, next / program.total);
            if (!full && ageHere > trail)
                continue;
            const a = next - start, b = Math.min(a + step, end - start);
            const q = pointAt(pen, a), w = pointAt(pen, b);
            const p0 = spatial(q), p1 = spatial(w);
            if (ageHere < 0.028) {
                tipPath.moveTo(q.x, q.y);
                for (let j = 1; j < distance.length && distance[j] < b; j++) {
                    if (distance[j] > a)
                        tipPath.lineTo(line[j * 2], line[j * 2 + 1]);
                }
                tipPath.lineTo(w.x, w.y);
            }
            if (r.p.pattern !== 5 || text) {
                beams.moveTo(src.x, src.y);
                beams.lineTo(p0.x, p0.y);
                beams.lineTo(p1.x, p1.y);
                beams.closePath();
            }
            if (ageHere < 0.055 || (!text && ageHere < 0.22) || n++ % 10 === 0) {
                glints.moveTo(src.x, src.y);
                glints.lineTo(p0.x, p0.y);
            }
        }
    }
    if (!text && program.pens.length < 3 && r.p.pattern === 5 && tip) {
        glints.moveTo(src.x, src.y);
        glints.lineTo(tip.x, tip.y);
    }
    air.save();
    const fan = air.createLinearGradient(src.x, src.y, target.x, target.y);
    fan.addColorStop(0, col + 'd0');
    fan.addColorStop(0.74, col + '85');
    fan.addColorStop(1, col + '40');
    air.fillStyle = fan;
    air.globalAlpha = (text ? 0.42 : 0.68) * power;
    air.fill(beams);
    air.strokeStyle = col;
    air.lineWidth = 1.55;
    air.globalAlpha = power * (text ? 0.34 : 0.45);
    air.stroke(glints);
    if (tip) {
        air.lineWidth = 1.85;
        air.strokeStyle = '#ffe8ff';
        air.globalAlpha = 0.5 * power;
        air.beginPath();
        air.moveTo(src.x, src.y);
        air.lineTo(tip.x, tip.y);
        air.stroke();
    }
    air.restore();
    return () => {
        surface.save();
        surface.translate(target.x, target.y);
        surface.lineJoin = 'round';
        surface.lineCap = 'round';
        const unit = (text ? clamp(scale * 5.8, 0.72, 2.9) : 2.25) / scale;
        if (text && full) {
            const { canvas, w, h } = phosphor(program, scale, unit, col, r);
            surface.globalAlpha = clamp(power * 1.17);
            surface.globalCompositeOperation = 'source-over';
            surface.drawImage(canvas, -w / 2, -h / 2, w, h);
            surface.scale(scale, scale);
        }
        else {
            surface.scale(scale, scale);
            surface.strokeStyle = col;
            for (const [strength, width] of [
                [0.055, 16],
                [0.1, 7.6],
                [0.27, 3.5],
                [0.9, 1.7],
            ]) {
                surface.lineWidth = unit * width;
                surface.globalAlpha = strength * power;
                surface.stroke(plot);
            }
            if (gradient) {
                surface.lineWidth = unit * 2.3;
                surface.globalAlpha = power;
                surface.globalCompositeOperation = 'source-over';
                for (const part of colors) {
                    surface.strokeStyle = part.color;
                    surface.stroke(part.path);
                }
            }
            surface.lineWidth = unit * 0.84;
            surface.strokeStyle = '#fff8ff';
            surface.globalAlpha = power * 0.91;
            surface.stroke(plot);
        }
        surface.globalCompositeOperation = 'lighter';
        surface.strokeStyle = '#ffffff';
        surface.globalAlpha = 0.82 * power;
        surface.lineWidth = unit * 1.53;
        surface.stroke(tipPath);
        if (tip) {
            const x = (tip.x - target.x) / scale, y = (tip.y - target.y) / scale;
            const glow = surface.createRadialGradient(x, y, 0, x, y, 12 * unit);
            glow.addColorStop(0, '#fff');
            glow.addColorStop(0.1, '#fff');
            glow.addColorStop(0.27, col);
            glow.addColorStop(1, col + '00');
            surface.fillStyle = glow;
            surface.globalAlpha = power;
            surface.fillRect(x - 12 * unit, y - 12 * unit, 24 * unit, 24 * unit);
        }
        surface.restore();
    };
}

// ---------------------------------------------------------------------------
// src/lib/production (d'origine) — production : rendu complet d'une image de scène en Canvas 2D
// ---------------------------------------------------------------------------
const ready = (img) => 'complete' in img ? img.complete && img.naturalWidth > 0 : img.width > 0;
const frac = (x) => x - Math.floor(x);
function drive(r, t, frame) {
    const p = r.p, { room, demo } = frame, club = room === 'club';
    const src = { x: r.x, y: r.y };
    const end = target(r, demo ? (club ? 620 : 700) : 640, demo ? (club ? 230 : 300) : 320);
    let fade = 1;
    const kind = PROFILE_MAP[r.profileId].kind;
    if (demo) {
        if (r.y < 170)
            src.y = r.y + (club ? 125 : 96);
        else if (r.y >= 300)
            src.y += 60;
        if (kind === 'laser') {
            end.y = club ? 378 : 375;
            src.y = club ? 227 : 154;
            if (frame.rigs.some((v) => v !== r && v.profileId === 'laser_sim' && v.p.dim > 0.01)) {
                end.x = clamp(end.x + (src.x > 800 ? 207 : -207), 340, 1260);
            }
        }
        else if (kind === 'cyc') {
            end.y = 445;
        }
        else
            end.y = clamp(end.y + (club ? 76 : 106), 40, 850);
    }
    const f = t * (0.24 + (r.rate ?? 0.38) * 2.45) + src.x * 0.002;
    if (r.motion === 'sweep') {
        end.x += Math.sin(t * (.5 + (r.rate ?? .35) * 2.6)) * 350;
        end.y += Math.cos(f * .5) * 44;
    }
    if (r.motion === 'cross') {
        end.x += Math.sin(t * (.5 + (r.rate ?? .35) * 2.6)) * 395 * (r.x < 800 ? 1 : -1);
        end.y += Math.sin(f * .7) * 57;
    }
    if (r.motion === 'wave')
        end.x += Math.sin(f) * (r.tag === 'custom' ? 109 : 180);
    if (r.motion === 'circle') {
        end.x += Math.sin(f) * 211;
        end.y += Math.cos(f) * 86;
    }
    if (r.motion === 'breathe')
        fade *= 0.6 + 0.4 * Math.cos(f * 2);
    if (kind === 'mirror')
        end.x += Math.sin(t * (0.7 + p.speed * 7)) * p.scan * 585;
    if (kind === 'roller')
        end.x += Math.sin(t * (0.6 + p.speed * 4)) * 170;
    end.x = clamp(end.x, 20, 1580);
    end.y = clamp(end.y, 25, 865);
    if (PROFILE_MAP[r.profileId].strobe && p.strobe > 0.001) {
        if (!frame.env.strobeOn)
            fade *= demo ? 0 : 0.48;
        else
            fade *= frac(t * (0.6 + p.strobe * 5.2)) < 0.4 ? 1 : 0.04;
    }
    return { src, end, fade };
}
function housing(c, r, s, e) {
    const kind = PROFILE_MAP[r.profileId].kind;
    if (kind === 'ball') {
        c.fillStyle = '#30313d';
        c.fillRect(s.x - 0.75, 0, 1.5, s.y);
        const grd = c.createRadialGradient(s.x - 10, s.y - 12, 1, s.x, s.y, 32);
        grd.addColorStop(0, '#eeeeff');
        grd.addColorStop(0.53, '#564f69');
        grd.addColorStop(1, '#090911');
        c.fillStyle = grd;
        c.beginPath();
        c.arc(s.x, s.y, 29, 0, TAU);
        c.fill();
        for (let i = -5; i <= 5; i++)
            for (let j = -5; j <= 5; j++)
                if (i * i + j * j < 31) {
                    c.fillStyle = (i * j) % 4 === 1 ? '#dddffa98' : '#08070c90';
                    c.fillRect(s.x + i * 5, s.y + j * 5, 4, 4);
                }
        return;
    }
    c.fillStyle = '#0b0a10';
    c.strokeStyle = '#171521';
    c.lineWidth = 1;
    const wide = kind === 'laser' || kind === 'blinder' || kind === 'strobe';
    const size = kind === 'matrix'
        ? [233, 114]
        : kind === 'tube'
            ? [13, 125]
            : kind === 'bar' || kind === 'strip'
                ? [162, 12]
                : wide
                    ? [46, 22]
                    : [31, 25];
    c.save();
    c.translate(s.x, s.y);
    if (!wide && !PROFILE_MAP[r.profileId].pixels) {
        c.rotate(Math.atan2(s.x - e.x, e.y - s.y));
        c.fillRect(-14, -24, 28, 24);
        c.strokeRect(-14, -24, 28, 23);
    }
    c.beginPath();
    if (c.roundRect)
        c.roundRect(-size[0] / 2, -size[1] / 2, size[0], size[1], 4);
    else
        c.rect(-size[0] / 2, -size[1] / 2, size[0], size[1]);
    c.fill();
    c.stroke();
    c.restore();
}
function floorEcho(c, x, y, width, height, color, alpha) {
    glow(c, x, y, width, height, color, alpha * 0.55);
    for (let j = 1; j < 6; j++) {
        const u = frac(j * 37.487), v = frac(j * 13.741);
        glow(c, x + (v - 0.5) * width * 0.36, y + height * (u - 0.54), width * 0.46 * v + 0.9, 1 + v * 3.8, color, alpha * 0.4);
    }
}
class Production {
    plates;
    assetsReady = false;
    out;
    air = layer(1280, 720);
    back = layer(896, 504);
    smoke = layer(480, 270);
    farSmoke = layer(440, 248);
    surfaces = layer(1280, 720);
    mask = layer(16, 9);
    texture = layer(16, 9);
    textureRoom = '';
    roomLight = layer(672, 378);
    smokeAt = -100;
    lastAtmos = '';
    resolution = 0;
    eco = lowPower;
    slow = 0;
    fast = 0;
    stageTime = 0;
    constructor(canvas, plates) {
        this.plates = plates;
        this.out = canvas.getContext('2d', { alpha: false, willReadFrequently: lowPower });
    }
    adjust(quality, dt) {
        // Resolution changes apply only to haze and broad fields. The scan target stays sharp.
        this.slow = dt > 45 && dt < 2000 ? this.slow + 1 : Math.max(0, this.slow - 1);
        this.fast = dt < 24 ? this.fast + 1 : 0;
        if (this.slow >= 4)
            this.eco = true;
        if (this.fast > 200)
            this.eco = false;
        const low = quality === 'eco' || (quality !== 'fine' && this.eco);
        const res = low ? 640 : quality === 'fine' ? 1408 : 1088;
        if (this.resolution === res)
            return;
        this.resolution = res;
        const resize = (c, w) => {
            c.canvas.width = w;
            c.canvas.height = (w * 9) / 16;
        };
        resize(this.air, res);
        resize(this.back, res);
        resize(this.roomLight, res / 2);
        resize(this.surfaces, res);
        resize(this.smoke, res);
        resize(this.farSmoke, res);
        this.smokeAt = -100;
        resize(this.out, quality === 'fine' ? 1920 : low ? 1120 : 1600);
        this.textureRoom = '';
    }
    render(t, frame) {
        this.paint(t, frame);
        if (!frame.blackout && frame.fall && frame.fall !== 'none')
            curtain(this.out, frame.clock ?? t, frame.fall, (frame.level ?? 1) * (frame.density ?? .85), this.resolution < 900);
        if (frame.shade !== undefined && frame.shade < 1) {
            const c = this.out;
            c.save();
            c.resetTransform();
            c.globalAlpha = clamp(1 - frame.shade);
            c.globalCompositeOperation = "source-over";
            c.fillStyle = "#000";
            c.fillRect(0, 0, c.canvas.width, c.canvas.height);
            c.restore();
        }
    }
    paint(t, frame) {
        t = frame.clock ?? t;
        const now = performance.now();
        this.adjust(frame.quality, now - this.stageTime);
        this.stageTime = now;
        const { room, env, rigs } = frame, club = room === 'club', [plate, mask] = this.plates[room];
        this.assetsReady = ready(plate) && ready(mask);
        const { out, air, back, surfaces, roomLight: light } = this;
        start(out);
        if (frame.blackout)
            return;
        if (frame.retro) {
            theatre(out, t, room, env);
            return;
        }
        if (this.assetsReady && this.textureRoom !== room) {
            this.textureRoom = room;
            for (const [ctx, img, dest] of [
                [this.mask, mask, surfaces],
                [this.texture, plate, out],
            ]) {
                ctx.canvas.width = dest.canvas.width;
                ctx.canvas.height = dest.canvas.height;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
            }
        }
        const atmosKey = [room, env.turbulence, env.haze, env.plumePulse, env.gapMode].join('|');
        if (this.lastAtmos !== atmosKey || Math.abs(t - this.smokeAt) > (this.resolution < 1000 ? 0.075 : 0.036)) {
            atmosphere(this.smoke, t, env, 0, club);
            atmosphere(this.farSmoke, t, env, 1, club);
            this.lastAtmos = atmosKey;
            this.smokeAt = t;
        }
        start(air, 'lighter');
        start(back, 'lighter');
        start(light, 'lighter');
        start(surfaces, 'lighter');
        const total = rigs.reduce((a, r) => a + r.p.dim, 0);
        const scatterLoad = rigs.reduce((sum, r) => {
            const kind = PROFILE_MAP[r.profileId].kind;
            const weight = kind === 'multibeam'
                ? 6
                : kind === 'matrix' || kind === 'bar'
                    ? 2
                    : kind === 'roller'
                        ? 2.3
                        : kind === 'uv'
                            ? 2.4
                            : 1 + 0.57 * r.p.prism;
            return sum + r.p.dim * weight;
        }, 0);
        const master = clamp(frame.level ?? 1);
        if (this.assetsReady) {
            out.globalAlpha = frame.demo ? 0.16 + clamp(total / 6) * 0.6 : 0.45 + clamp(total / 5) * 0.29;
            out.drawImage(this.texture.canvas, 0, 0, W, H);
            out.globalAlpha = 1;
        }
        const flash = 0.37 + 0.7 * env.flashLimit;
        const loadCompensation = Math.min(1, Math.pow((frame.demo ? 11.4 : 21) / Math.max(1, scatterLoad), 0.68));
        const exposure = clamp(1.17 - Math.max(0, total - 3) * 0.029, 0.51, 1) * loadCompensation * (0.62 + 0.49 * env.flashLimit);
        const face = env.cameraAngle === 'face';
        const sources = [];
        const pixels = [];
        const laserPass = [];
        for (const r of rigs) {
            const prof = PROFILE_MAP[r.profileId];
            if (!prof)
                continue;
            const { p } = r, { kind } = prof;
            const { src, end, fade } = drive(r, t, frame);
            const col = colorOf(r, env.whiteOnly);
            const sx = src.x, sy = src.y, x = end.x, y = end.y;
            const I = clamp(p.dim * fade * master);
            if (!frame.demo || I > 0.001)
                housing(out, r, src, end);
            if (I < 0.001)
                continue;
            const f = I * prof.lumen * exposure;
            const volume = sy > 400 || r.z < 0.33 ? back : air;
            if (kind === 'laser') {
                const s = scan(r, t);
                const halfW = s.program.width * s.scale * 0.5, halfH = s.program.height * s.scale * 0.5;
                const pos = { x: clamp(x, halfW + 28, W - halfW - 28), y: clamp(y, halfH + 34, H - halfH - 48) };
                const gain = I * (0.58 + 0.42 * env.flashLimit);
                const project = drawScan(s, r, col, air, out, src, pos, gain);
                if (project)
                    laserPass.push(project);
                if (s.program.pens.length) {
                    glow(light, pos.x, pos.y, Math.max(230, halfW * 1.6), halfH * 3.2, col, gain * 0.26);
                    sources.push({ x: sx, y: sy, size: 10, col, f: gain * (frame.demo ? 0.72 : 1) });
                    floorEcho(surfaces, pos.x, floor(room), halfW * 0.91, 46, col, gain * 0.45);
                }
                continue;
            }
            if (prof.pixels) {
                const [cols, rows] = prof.pixels, n = cols * rows;
                const speed = t * (0.6 + p.speed * 5);
                for (let i = 0; i < n; i++) {
                    const h = (i % cols) - (cols - 1) * 0.5, v = Math.floor(i / cols) - (rows - 1) * 0.5;
                    const u = p.pattern === 1
                        ? 0.53 + 0.47 * Math.sin(speed * 1.5 - i * 0.66)
                        : p.pattern === 3
                            ? 0.55 + 0.45 * Math.sin(speed * 1.75 + i * 5.9) * Math.cos(speed * 0.61 - i * 0.35)
                            : 1;
                    if (r.pixels?.[i] === false || frac((i + 1) * 0.618) > p.amount || !p.amount)
                        continue;
                    const rgb = env.whiteOnly || p.pattern !== 2 ? col : hsv((p.hue + (i * 360) / n + speed * 32) % 360, p.sat);
                    const a = f * u;
                    const px = sx + h * (kind === 'matrix' ? 29 : 149 / Math.max(1, cols - 1)), py = sy + v * (kind === 'matrix' ? 27 : 16);
                    const tx = x + (h * 290) / cols, ty = y + v * 11;
                    pixels.push({ x: px, y: py, size: kind === 'matrix' ? 15 : 7.8, col: rgb, f: a });
                    if (kind === 'matrix' || kind === 'tube') {
                        glow(light, px, py, 59, 66, rgb, 0.22 * a);
                        if (i < cols)
                            floorEcho(surfaces, tx, ty, 42, 54, rgb, a * 0.83);
                    }
                    else {
                        cone(volume, px, py, tx, ty, kind === 'strip' ? 76 : 24, 0.78, rgb, a * 0.45, 4);
                        glow(surfaces, tx, ty, 72, 30, rgb, a * 0.55);
                        if (sy > 400)
                            glow(light, px, py - 48, 81, 209, rgb, a * 0.19);
                    }
                }
                continue;
            }
            if (kind === 'ball') {
                for (let k = 0; k < 224; k++) {
                    const v = k * 2.39996 + t * (0.08 + 1.3 * p.speed), q = frac(k * 0.1877);
                    const px = 800 + Math.sin(v + q * 17) * Math.min(1190, 780 + Math.sin(k) * 180);
                    const py = 380 + (q - 0.5) * 732 + Math.sin(v) * 129;
                    const amp = f * (0.32 + 0.68 * Math.pow(Math.sin(v * 2 + k), 4));
                    glow(surfaces, px, py, 13, 11, col, amp * 0.68, true);
                    glow(surfaces, px, py, 6.6, 6, col, amp, true);
                }
                for (let i = 0; i < 4; i++)
                    sources.push({ x: sx + Math.sin(i * 9 + t) * 20, y: sy + Math.cos(i * 9) * 18, size: 2.8, col, f });
                glow(light, sx, sy, 615, 314, col, f * 0.13);
                continue;
            }
            if (kind === 'uv') {
                glow(surfaces, x, y, 1300, 825, col, 0.9 * f);
                glow(back, sx, sy, 485, 420, col, f);
                for (let i = 0; i < 96; i++)
                    glow(surfaces, 70 + frac(i * 0.438) * 1430, 537 + frac(i * 0.742) * 297, 5, 5, '#aab1ff', f * 0.92);
            }
            const flare = kind === 'blinder' || kind === 'strobe';
            sources.push({
                x: sx,
                y: sy,
                size: flare ? 21 : kind === 'wash' || kind === 'par' ? 11 : 9.5,
                col,
                f: clamp(f * 1.42) * (flare ? flash : 1),
            });
            const onFloor = y > (club ? 603 : 621);
            const ang = ((prof.narrow + (prof.wide - prof.narrow) * p.zoom) * Math.PI) / 360;
            const len = Math.hypot(x - sx, y - sy);
            const aperture = 0.32 + p.iris * 0.68;
            const width = clamp((len * Math.tan(ang) + 6) * aperture + p.frost * 38, 4, 615);
            const softness = clamp(prof.soft + p.frost * 0.63);
            const split = prof.prism ? p.prism : 0;
            const count = kind === 'roller'
                ? 1 + Math.round(p.roll * 4)
                : kind === 'multibeam'
                    ? 12
                    : split === 2
                        ? 5
                        : split === 1
                            ? 3
                            : 1;
            let radius = width * (split ? 0.5 : 1);
            if (kind === 'cyc')
                radius = 470;
            if (kind === 'par' && sy > 450)
                radius *= 2.1;
            const rotation = p.goboRot * (t * 1.35 + 2);
            const power = f * (count > 1 ? 0.88 : 1) * (flare ? flash : 1);
            for (let i = 0; i < count; i++) {
                const slot = i - (count - 1) * 0.5;
                const gap = kind === 'roller' ? 120 : Math.max(63, width * (sy > 482 ? 2.72 : 2.13));
                let tx = x + slot * gap, ty = y;
                if (kind === 'multibeam') {
                    const angle = (i * TAU) / count + t * (0.15 + 1.35 * p.speed);
                    tx = x + Math.cos(angle) * 557;
                    ty = y - 104 + Math.sin(angle) * 220;
                    radius = 12;
                }
                if (ty < 124 && sy > 460 && split) {
                    tx += ((tx - sx) * (ty + 110)) / (sy - ty);
                    ty = -110;
                }
                const gobo = p.gobo && prof.gobos ? p.gobo : 0;
                const layerLum = power * (softness > 0.7 ? 0.92 : gobo ? 0.97 : 1.49) * clamp(112 / radius, 0.74, 1.18);
                cone(volume, sx, sy, tx, ty, radius, softness, col, layerLum, softness > 0.64 ? 15 : 6);
                if (gobo) {
                    for (let s = -3; s <= 3; s++) {
                        const k = Math.sin(rotation + s * 0.42 * gobo) * radius * 0.82;
                        cone(volume, sx, sy, tx + k, ty, radius * 0.115, 0.37, col, power * 0.38, 2);
                    }
                }
                if (softness < 0.25 || kind === 'hybrid') {
                    cone(volume, sx, sy, tx, ty, radius * (kind === 'hybrid' ? 0.18 : 0.52), 0.77, '#fff4ff', power * (split ? 0.26 : 0.39), 2);
                }
                if (ty > 0)
                    projection(surfaces, tx, ty, radius * (1 + softness * 0.34), onFloor ? 0.37 : 0.9, col, power * (gobo ? 1.12 : 0.88), softness, gobo, rotation);
                if (onFloor) {
                    if (!gobo)
                        floorEcho(surfaces, tx, ty + 9, Math.max(radius * 0.87, 36), 73, col, power * 0.59);
                    glow(light, tx, ty - 55, Math.max(164, radius * 2.2), 264, col, power * (count > 1 ? 0.2 : gobo ? 0.12 : 0.37));
                }
                else {
                    glow(light, tx, ty, Math.max(160, radius * 1.7), 190, col, power * (count > 1 ? 0.15 : 0.25));
                    glow(surfaces, tx, floor(room), 104, 48, col, power * 0.18);
                }
            }
            if (flare)
                glow(light, sx, sy, 930, 750, col, f * flash);
            if (kind === 'par' || kind === 'wash' || kind === 'cyc') {
                glow(light, sx, sy, 321, 330, col, f * 0.48);
                if (kind === 'par' && sy > 472)
                    glow(light, sx, sy, 365, 225, col, f * 0.59);
            }
        }
        out.globalCompositeOperation = 'lighter';
        const attenuate = (c, mat) => {
            c.globalCompositeOperation = 'destination-in';
            c.globalAlpha = 1;
            c.resetTransform();
            c.drawImage(mat, 0, 0, c.canvas.width, c.canvas.height);
        };
        // Atmosphere is multiplied into the light, never onto the dark room itself.
        surfaces.resetTransform();
        const destW = surfaces.canvas.width, destH = surfaces.canvas.height;
        surfaces.globalCompositeOperation = 'lighter';
        for (const [v, m] of [
            [air, this.smoke],
            [back, this.farSmoke],
            [light, this.smoke],
        ]) {
            if (v === light) {
                surfaces.globalAlpha = 0.245;
                surfaces.drawImage(v.canvas, 0, 0, destW, destH);
                surfaces.globalAlpha = 1;
            }
            attenuate(v, m.canvas);
            surfaces.globalAlpha = v === light ? 0.58 : face ? 0.98 : 0.94;
            if (v === light)
                surfaces.drawImage(v.canvas, 0, 0, destW, destH);
            else
                surfaces.drawImage(v.canvas, 0, 0);
            surfaces.globalAlpha = 1;
        }
        if (this.assetsReady)
            attenuate(surfaces, this.mask.canvas);
        out.drawImage(surfaces.canvas, 0, 0, W, H);
        if (this.resolution > 900) {
            out.globalAlpha = 0.11;
            out.drawImage(air.canvas, 0, 0, W, H);
            out.globalAlpha = 1;
        }
        for (const project of laserPass)
            project();
        for (const pt of sources)
            lens(out, pt.x, pt.y, pt.size, pt.col, pt.f);
        for (const pt of pixels) {
            glow(out, pt.x, pt.y, pt.size * 3.8, pt.size * 3, pt.col, pt.f, true);
            glow(out, pt.x, pt.y, pt.size * 1.25, pt.size, pt.col, pt.f, true);
        }
        if (total > 0 && env.haze > 0) {
            for (let i = 0; i < 180; i++) {
                const x = frac(i * 0.7741971 + t * (0.004 + (i % 4) * 0.002)) * W, y = frac(i * 0.232329) * 592 + 127 + Math.sin(i + t * 0.54) * 22;
                out.globalAlpha = clamp(env.haze * (0.23 + 0.18 * Math.sin(t * 0.68 + i)) * master * clamp(total / 8));
                out.fillStyle = '#ffe8ff';
                out.fillRect(x, y, 1.25 + (i % 3) * 0.39, 1.4);
            }
            out.globalAlpha = 1;
        }
        out.globalCompositeOperation = 'source-over';
    }
}

function curtain(c, t, kind, amount, low) {
    c.save();
    const gold = kind === 'gold', snow = kind === 'snow', paper = kind === 'paper';
    const palette = ['#ff3883', '#53eef6', '#ffc536', '#a692ff', '#e1ffa3', '#ffd6ab'];
    const n = low ? 170 : 360;
    c.globalCompositeOperation = paper ? 'source-over' : 'lighter';
    for (let i = 1; i <= n; i++) {
        const z = frac(i * .41421356), f = frac(i * .618034), seed = frac(i * .7320508);
        const speed = (.55 + z * .87) * (gold ? .34 : paper ? .185 : snow ? .068 : .035);
        const v = frac(t * speed + f), angle = i * 4.77 + t * (.4 + 2 * z);
        let x = seed * 1760 - 80 + Math.sin(angle) * 36 + Math.sin(t * .66 + f * 10) * 54, y = v * 1010 - 55;
        const size = 1.1 + z * z * 4.5;
        if (gold) {
            const side = i % 2 ? 1 : -1;
            x = 800 + side * (570 - 310 * v + Math.sin(i * 12) * v * 310);
            y = 677 - 4 * v * (1 - v) * (180 + f * 390);
        }
        if (kind === 'flies') {
            y = 810 - v * 680 + Math.sin(angle) * 30;
        }
        const a = amount * Math.min(1, v * 7, (1 - v) * 6) * (.54 + .42 * Math.cos(angle * 1.6));
        const col = paper ? palette[i % 6] : gold ? '#ffab3a' : snow ? '#d8f6ff' : '#8cfff3';
        if (paper) {
            c.save();
            c.globalAlpha = a;
            c.translate(x, y);
            c.rotate(angle);
            c.fillStyle = col;
            c.fillRect(-size, -size, size * 1.8, size * 3 * Math.cos(angle * 2.7));
            c.restore();
        }
        else {
            if (i % 4 === 0)
                glow(c, x, y, size * 6, size * 6, col, a * .55, true);
            c.globalAlpha = a;
            c.fillStyle = gold ? '#ffda82' : col;
            if (gold) {
                c.beginPath();
                c.strokeStyle = col;
                c.lineWidth = size * .54;
                c.moveTo(x, y);
                c.lineTo(x + (i % 2 ? 1 : -1) * 3, y + 22 * (1 - 2 * v));
                c.stroke();
            }
            c.beginPath();
            c.arc(x, y, size * .55, 0, TAU);
            c.fill();
        }
    }
    c.restore();
}


// ---------------------------------------------------------------------------
// Pilote du Worker de rendu (remplace src/lib/light.worker.ts)
// Cette fonction est recopiée par son texte dans le Worker (voir Lumiere.creerWorker) : elle ne doit
// utiliser que son paramètre `interne`.
// ---------------------------------------------------------------------------
function piloteWorker(interne) {
  const { Production, preparerTraces } = interne.rendu;
  let production = null;
  let prete = null;
  self.onmessage = ({ data }) => {
    if ('canvas' in data) {
      // Initialisation : décompresser les tracés puis créer la scène sur l'OffscreenCanvas.
      prete = preparerTraces(data.atlas).then(() => {
        production = new Production(data.canvas, data.plates);
      });
    } else {
      prete.then(() => {
        production.render(data.t, data.frame);
        self.postMessage('painted');
      });
    }
  };
}

return {
  Production,
  categories,
  layersOf,
  repertoire,
  tokenize,
  preparerTraces,
  piloteWorker,
};
});

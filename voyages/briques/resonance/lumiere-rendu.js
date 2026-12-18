/* Lumière — rendu de la scène : tracés (lettres, emojis), scanner laser, composition d'une image en primitives.
 * Un seul rendu, photographique : la scène logique (1600 × 900) est cadrée sur la photo du lieu (paysage ou portrait),
 * décrite en listes de primitives (halos, faisceaux, projections, boîtiers), puis dessinée en grande dynamique par le
 * groupe « volume » (WebGL2, AgX) ; sans WebGL2, un repli Canvas 2D rejoue les mêmes listes.
 * Tourne sur le fil principal (le Worker d'origine n'est plus nécessaire : le travail lourd est sur le GPU).
 */
Lumiere.definir('rendu', function (interne) {
const { decompresserBase64 } = interne.bibliotheques;
const { clamp, hsv, colorOf, floor, ceiling, target, PROFILE_MAP, LIEUX } = interne.modele;
const { LASER_PATTERNS } = interne.lasers;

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
// Cadrage : de la scène logique (1600 × 900, plafond et sol de la salle de base) aux pixels de l'écran
// ---------------------------------------------------------------------------
const W = 1600, H = 900, TAU = Math.PI * 2;
// Chaque lieu dit, pour chaque orientation, où tombent dans sa photo l'axe de la scène (u0), la largeur des 1600 unités (uw),
// la ligne des accroches (vc : y logique `ceiling`) et celle du sol (vf : y logique `floor`) ; la photo couvre l'écran
// (recadrage centré sur fu, fv). Les formes rondes ont une échelle isotrope (moyenne géométrique des deux axes).
function cadrer(lieu, orient, l, h, img, base) {
    const L = LIEUX[lieu] || LIEUX.concert;
    const def = L[orient] || L.paysage;
    const iw = img && img.naturalWidth ? img.naturalWidth : orient === 'portrait' ? 1440 : 1920;
    const ih = img && img.naturalHeight ? img.naturalHeight : orient === 'portrait' ? 2560 : 1080;
    const s = Math.max(l / iw, h / ih), dw = iw * s, dh = ih * s;
    const ox = Math.min(0, Math.max(l - dw, l / 2 - (def.fu ?? 0.5) * dw));
    const oy = Math.min(0, Math.max(h - dh, h / 2 - (def.fv ?? 0.5) * dh));
    // la géométrie logique est celle de la scène dessinée (concert ou club), posée sur les lignes du lieu
    const c0 = ceiling(base || L.base), f0 = floor(base || L.base);
    const ax = (dw * def.uw) / W, bx = ox + dw * (def.u0 - def.uw / 2);
    const ay = (dh * (def.vf - def.vc)) / (f0 - c0), by = oy + dh * def.vc - ay * c0;
    // échelle des formes rondes : moyenne géométrique des deux axes, bornée pour qu'en portrait elles gardent leur part de la largeur
    const iso = Math.min(Math.sqrt(ax * ay), ax * 1.25) * (def.iso ?? 1);
    return {
        ax, bx, ay, by, iso, l, h, orient, lieu,
        photo: [ox, oy, dw, dh],
        // pour l'interface : logique ↔ fraction de l'écran (0–1)
        versEcran: (x, y) => ({ u: (x * ax + bx) / l, v: (y * ay + by) / h }),
        versScene: (u, v) => ({ x: (u * l - bx) / ax, y: (v * h - by) / ay }),
        depuisEcran: (u, v) => ({ x: (u * l - bx) / ax, y: (v * h - by) / ay }),
    };
}
// salle de base d'un lieu (géométrie logique : plafond et sol)
const baseDe = (room) => (LIEUX[room] ? LIEUX[room].base : room === 'club' ? 'club' : 'concert');

// ---------------------------------------------------------------------------
// Repli Canvas 2D (sans WebGL2) : les mêmes listes, rejouées en tampons de dégradés
// ---------------------------------------------------------------------------
const layer = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas.getContext('2d');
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
function glowStamp(rgb, hot) {
    return memo(`${hot ? 'fire' : 'glow'}${rgb}`, () => {
        const l = layer(180, 180), g = l.createRadialGradient(90, 90, 0, 90, 90, 90);
        g.addColorStop(0, hot ? '#ffffff' : rgb);
        if (hot) { g.addColorStop(0.053, '#ffffff'); g.addColorStop(0.15, rgb + 'ed'); g.addColorStop(0.32, rgb + '66'); g.addColorStop(0.62, rgb + '1b'); }
        else { g.addColorStop(0.24, rgb + 'c2'); g.addColorStop(0.49, rgb + '63'); g.addColorStop(0.77, rgb + '1c'); }
        g.addColorStop(1, rgb + '00');
        l.fillStyle = g;
        l.fillRect(0, 0, 180, 180);
        return l;
    });
}
const versSRGB = (v) => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };
function hexDe(r, g, b) {
    const m = Math.max(r, g, b, 1e-6);
    return '#' + [r, g, b].map((v) => (Math.round(versSRGB(v / m) / 17) * 17).toString(16).padStart(2, '0')).join('');
}
function rejouer2D(c, liste, cad, gain = 1) {
    const d = liste.d;
    for (let i = 0; i < liste.n; i++) {
        const o = i * 16, k = d[o + 12];
        const r = d[o + 8], g = d[o + 9], b = d[o + 10], p = d[o + 11];
        if (k === 5) {
            c.save();
            c.globalCompositeOperation = 'source-over';
            c.globalAlpha = Math.min(1, p);
            c.fillStyle = '#0b0a10';
            c.translate(d[o] * cad.ax + cad.bx + d[o + 2] * cad.iso, d[o + 1] * cad.ay + cad.by + d[o + 3] * cad.iso);
            c.rotate(d[o + 7]);
            c.fillRect(-d[o + 4] * cad.iso, -d[o + 5] * cad.iso, d[o + 4] * 2 * cad.iso, d[o + 5] * 2 * cad.iso);
            c.restore();
            continue;
        }
        const m = Math.max(r, g, b);
        if (m < 1e-4) continue;
        const rgb = hexDe(r, g, b), a = Math.min(1, m * gain);
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = a;
        if (k === 2) {
            const sx = d[o] * cad.ax + cad.bx, sy = d[o + 1] * cad.ay + cad.by, x = d[o + 2] * cad.ax + cad.bx, y = d[o + 3] * cad.ay + cad.by;
            const rr = d[o + 5] * cad.iso, r0 = d[o + 4] * cad.iso, len = Math.hypot(x - sx, y - sy);
            const gr = c.createLinearGradient(0, 0, 0, len);
            gr.addColorStop(0, rgb + 'aa'); gr.addColorStop(1, rgb + '22');
            c.save(); c.translate(sx, sy); c.rotate(Math.atan2(-(x - sx), y - sy));
            c.fillStyle = gr;
            c.beginPath(); c.moveTo(-r0, 0); c.lineTo(r0, 0); c.lineTo(rr, len); c.lineTo(-rr, len); c.closePath(); c.fill();
            c.restore();
        } else if (k === 4) {
            c.strokeStyle = rgb; c.lineWidth = Math.max(1, d[o + 4] * cad.iso * 1.5);
            c.beginPath(); c.moveTo(d[o] * cad.ax + cad.bx, d[o + 1] * cad.ay + cad.by); c.lineTo(d[o + 2] * cad.ax + cad.bx, d[o + 3] * cad.ay + cad.by); c.stroke();
        } else {
            const iso = d[o + 13] > 0.5;
            const X = d[o] * cad.ax + cad.bx + d[o + 2] * cad.iso, Y = d[o + 1] * cad.ay + cad.by + d[o + 3] * cad.iso;
            const rx = d[o + 4] * (iso ? cad.iso : cad.ax), ry = d[o + 5] * (iso ? cad.iso : cad.ay);
            c.drawImage(glowStamp(rgb, k === 1 || k === 6), X - rx, Y - ry, rx * 2, ry * 2);
        }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------------------
// src/lib/scanner (d'origine) — simulation du balayage laser galvo
// Les tracés sont dessinés en pixels : l'éventail du rayon (de la source au dessin) et le dessin projeté (rond, échelle isotrope).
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
// Both artwork and typography are swept by arc length. No segment connects two pens.
// air, surface : contextes 2D en pixels du canevas laser (k pixels par pixel de sortie) ; src et target : logiques.
// Le halo est laissé à la pyramide du pipeline : on ne trace que le cœur et un liseré.
function drawScan(s, r, col, air, surface, src, target, power, cad, k) {
    if (power <= 0.001 || s.program.total <= 0)
        return false;
    const { program, scale, head } = s;
    const trail = r.p.persistence;
    const full = trail >= 0.985;
    const text = program.type;
    const plot = new Path2D(), tipPath = new Path2D();
    let tip;
    const tx = (target.x * cad.ax + cad.bx) * k, ty = (target.y * cad.ay + cad.by) * k, e = Math.min(cad.iso, cad.ax, (cad.l * 1.15) / W) * k * scale;   // en portrait, le dessin garde sa part de la largeur
    const spatial = (p) => ({ x: tx + e * p.x, y: ty + e * p.y });
    const S = { x: (src.x * cad.ax + cad.bx) * k, y: (src.y * cad.ay + cad.by) * k };
    const beams = new Path2D(), glints = new Path2D();
    const step = program.total / (text ? 124 : 95);
    const colors = [];
    const gradient = !text && r.p.colorMode > 0 && r.p.colorMode < 3;
    let next = 0, n = 0;
    for (const pen of program.pens) {
        const { line, start, end, distance } = pen;
        if (full)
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
                beams.moveTo(S.x, S.y);
                beams.lineTo(p0.x, p0.y);
                beams.lineTo(p1.x, p1.y);
                beams.closePath();
            }
            if (ageHere < 0.055 || (!text && ageHere < 0.22) || n++ % 10 === 0) {
                glints.moveTo(S.x, S.y);
                glints.lineTo(p0.x, p0.y);
            }
        }
    }
    if (!text && program.pens.length < 3 && r.p.pattern === 5 && tip) {
        glints.moveTo(S.x, S.y);
        glints.lineTo(tip.x, tip.y);
    }
    const a = Math.min(1, power);
    air.save();
    const fan = air.createLinearGradient(S.x, S.y, tx, ty);
    fan.addColorStop(0, col + 'd0');
    fan.addColorStop(0.74, col + '85');
    fan.addColorStop(1, col + '40');
    air.fillStyle = fan;
    air.globalAlpha = (text ? 0.22 : 0.36) * a;
    air.fill(beams);
    air.strokeStyle = col;
    air.lineWidth = Math.max(1, 1.2 * k);
    air.globalAlpha = a * (text ? 0.34 : 0.45);
    air.stroke(glints);
    if (tip) {
        air.lineWidth = Math.max(1, 1.5 * k);
        air.strokeStyle = '#ffe8ff';
        air.globalAlpha = 0.5 * a;
        air.beginPath();
        air.moveTo(S.x, S.y);
        air.lineTo(tip.x, tip.y);
        air.stroke();
    }
    air.restore();
    // le dessin projeté
    surface.save();
    surface.setTransform(e, 0, 0, e, tx, ty);
    surface.lineJoin = 'round';
    surface.lineCap = 'round';
    const unit = Math.max(0.9, (text ? 1.7 : 1.5) * k) / e;
    surface.strokeStyle = col;
    for (const [strength, width] of [[0.12, 4], [0.45, 2], [1, 1.1]]) {
        surface.lineWidth = unit * width;
        surface.globalAlpha = strength * a;
        surface.stroke(plot);
    }
    if (gradient) {
        surface.lineWidth = unit * 2;
        surface.globalAlpha = a;
        for (const part of colors) {
            surface.strokeStyle = part.color;
            surface.stroke(part.path);
        }
    }
    for (const { path, color } of program.shapes) {
        surface.fillStyle = color;
        surface.globalAlpha = 0.45 * a;
        surface.fill(path);
        surface.lineWidth = unit * 0.9;
        surface.strokeStyle = color;
        surface.globalAlpha = 0.9 * a;
        surface.stroke(path);
    }
    surface.lineWidth = unit * 0.5;
    surface.strokeStyle = '#fff8ff';
    surface.globalAlpha = a * 0.18;
    surface.stroke(plot);
    surface.strokeStyle = '#ffffff';
    surface.globalAlpha = 0.9 * a;
    surface.lineWidth = unit * 1.5;
    surface.stroke(tipPath);
    surface.restore();
    if (tip) {
        surface.save();
        surface.globalAlpha = a;
        const g = surface.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, 10 * k);
        g.addColorStop(0, '#fff'); g.addColorStop(0.15, '#fff'); g.addColorStop(0.4, col); g.addColorStop(1, col + '00');
        surface.fillStyle = g;
        surface.fillRect(tip.x - 10 * k, tip.y - 10 * k, 20 * k, 20 * k);
        surface.restore();
    }
    return true;
}

// ---------------------------------------------------------------------------
// src/lib/production (d'origine), refaite : une image de scène décrite en primitives, dessinée par le volume (WebGL2)
// ---------------------------------------------------------------------------
const ready = (img) => !!img && img.complete && img.naturalWidth > 0;
const frac = (x) => x - Math.floor(x);
// Correspondance des gobos (GOBO_NAMES) vers les cases de la planche générée (4 × 4, numérotées de 1 à 16)
const GOBO_PLANCHE = [0, 1, 3, 8, 2, 12, 9, 16, 13, 4, 5, 6, 7, 10, 11, 14, 15];
function drive(r, t, frame) {
    const p = r.p, { demo } = frame, club = baseDe(frame.room) === 'club';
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
    // au tempo : un coup de lumière sur chaque temps, qui retombe (tempo de l'image, ou celui porté par les appareils)
    if (r.motion === 'temps')
        fade *= 0.22 + 0.78 * Math.exp(-frac(t * (frame.bpm || frame.rigs.bpm || 120) / 60) * 4.5);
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
// le corps d'un appareil (matière sombre, tournée vers sa cible)
function housing(mat, sortie, r, s, e, I) {
    const kind = PROFILE_MAP[r.profileId].kind;
    if (kind === 'ball') {
        mat.boite(s.x, s.y * 0.5, 2, s.y, 0, '#30313d');
        mat.boite(s.x, s.y, 58, 58, 0, '#3a3846', 1, 0, 0, 0.5);
        for (let i = -2; i <= 2; i++)
            for (let j = -2; j <= 2; j++)
                if (i * i + j * j < 6 && ((i * 7 + j * 3) % 4 + 4) % 4 === 1)
                    sortie.halo(s.x, s.y, 3.5, 3.5, '#ddddff', 0.2 + I * 0.8, true, i * 9, j * 9);
        return;
    }
    const wide = kind === 'laser' || kind === 'blinder' || kind === 'strobe';
    const size = kind === 'matrix' ? [233, 114] : kind === 'tube' ? [13, 125] : kind === 'bar' || kind === 'strip' ? [162, 12] : wide ? [46, 22] : [31, 25];
    if (!wide && !PROFILE_MAP[r.profileId].pixels) {
        const rot = Math.atan2(-(e.x - s.x), e.y - s.y);
        mat.boite(s.x, s.y, 28, 24, rot, '#0b0a10', 1, -Math.sin(rot) * 10, Math.cos(rot) * 10);
    }
    mat.boite(s.x, s.y, size[0], size[1], 0, '#0d0c13');
}
class Production {
    constructor(canvas, plates) {
        this.canvas = canvas;
        this.plates = plates;
        this.gpu = null;
        this.c2 = null;
        try { this.gpu = interne.volume.creer(canvas); } catch (e) { this.gpu = null; }
        if (!this.gpu) this.c2 = canvas.getContext('2d', { alpha: false });
        const V = interne.volume;
        this.listes = { air: new V.Liste(1), fond: new V.Liste(1), lum: new V.Liste(0), surf: new V.Liste(1), sortie: new V.Liste(1), mat: new V.Liste(1), pyro: new V.Liste(1) };
        this.laser = null;
        this.images = new Map();
        this.temps = -1;
        this.vitesse = { lent: 0, rapide: 0, echelle: 1 };
        this.pyro = new V.Pyro();
        this.foule = { energie: 0, impulsion: 0, total: 0, phase: 0 };
        this.assetsReady = false;
        this.stageTime = 0;
        this.cadre = null;
        this.communs = null;
    }
    // les images d'un lieu (photo, masque) dans une orientation : chargées à la demande
    image(url) {
        if (!url) return null;
        let img = this.images.get(url);
        if (!img) { img = new Image(); img.decoding = 'async'; img.src = url; this.images.set(url, img); }
        return img;
    }
    decor(lieu, orient) {
        const d = interne.donnees.images, L = d.lieux || {};
        const ent = (L[lieu] && (L[lieu][orient] || L[lieu].paysage)) || (L.concert && L.concert[orient]) || [d.concert, d.concertMasque];
        return [this.image(ent[0]), this.image(ent[1])];
    }
    // ressources communes : planche des gobos et profils de Radon, brume, foule, carte de la Lune
    communes() {
        if (this.communs) return this.communs;
        const d = interne.donnees.images;
        this.communs = { gobo: this.image(d.gobos), foule: this.image(d.foule), lune: this.image(d.lune), nuage: interne.volume.nuageBrume(), radon: null };
        return this.communs;
    }
    taille(frame) {
        const cv = this.canvas;
        const l = cv.clientWidth || cv.width || 800, h = cv.clientHeight || cv.height || 450;
        const dpr = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2);
        const q = frame.quality;
        const budget = (q === 'eco' ? 0.55e6 : q === 'fine' ? 2.4e6 : 1.4e6) * this.vitesse.echelle;
        const k = Math.min(dpr, Math.sqrt(budget / (l * h)));
        return [Math.max(2, Math.round(l * k)), Math.max(2, Math.round(h * k))];
    }
    adapter(dt, q) {
        // baisse de définition si l'image tarde, remontée lente si elle est en avance
        const v = this.vitesse;
        v.lent = dt > 40 && dt < 2000 ? v.lent + 1 : Math.max(0, v.lent - 1);
        v.rapide = dt < 20 ? v.rapide + 1 : 0;
        if (q !== 'fine' && v.lent >= 8) { v.echelle = Math.max(0.35, v.echelle * 0.8); v.lent = 0; }
        if (v.rapide > 240) { v.echelle = Math.min(1, v.echelle * 1.15); v.rapide = 0; }
    }
    render(t, frame) {
        // un hôte peut laisser l'effet de plateau et le tempo sur le tableau des appareils (spectacles en données)
        if (frame.fall === undefined && frame.rigs && frame.rigs.fall !== undefined)
            frame = { ...frame, fall: frame.rigs.fall, density: frame.rigs.density ?? frame.density, bpm: frame.bpm || frame.rigs.bpm };
        const clock = frame.clock ?? t;
        const now = performance.now();
        const dt = this.stageTime ? now - this.stageTime : 16;
        this.stageTime = now;
        this.adapter(dt, frame.quality);
        const dtS = this.temps < 0 ? 0 : Math.max(0, Math.min(0.1, clock - this.temps));
        this.temps = clock;
        const [w, h] = this.taille(frame);
        const orient = h > w * 1.04 ? 'portrait' : 'paysage';
        const lieu = LIEUX[frame.lieu] ? frame.lieu : LIEUX[frame.room] ? frame.room : 'concert';
        const [photo, masque] = this.decor(lieu, orient);
        this.assetsReady = ready(photo) && ready(masque);
        const cad = cadrer(lieu, orient, w, h, photo, baseDe(frame.room));
        this.cadre = cadrer(lieu, orient, 1, 1, photo, baseDe(frame.room));
        const L = this.listes;
        for (const k in L) L[k].vider();
        const prof = typeof window !== 'undefined' && window.__profil;
        let tp = performance.now();
        const info = this.composer(clock, frame, cad, w, h);
        if (prof) { prof.composer = (prof.composer || 0) + performance.now() - tp; tp = performance.now(); }
        // pyrotechnie (à la place des effets de plateau dessinés) : ses éclats éclairent la salle et la foule
        this.pyro.etape(frame.blackout ? 0 : dtS, clock, frame, L, baseDe(frame.room));
        const lieuDef = LIEUX[lieu];
        if (!this.gpu) { this.render2D(cad, photo, info, frame, w, h); return; }
        const C = this.communes();
        if (!C.radon && ready(C.gobo)) {
            try { C.radon = interne.volume.radonGobos(C.gobo); } catch (e) { C.radon = { w: 1, h: 1, data: new Uint8Array([255]) }; }
        }
        this.gpu.taille(w, h);
        const foule = this.fouleParams(lieuDef, orient, w, h, info, dtS, frame, cad);
        const ciel = lieuDef.ciel ? interne.volume.ciel(cad, lieuDef, orient) : null;
        const env = frame.env;
        const shade = frame.shade !== undefined && frame.shade < 1 ? clamp(1 - frame.shade) : 0;
        this.gpu.rendre({
            cadre: cad, listes: L, laser: info.laser ? this.laser : null, dt: dtS, t: clock,
            photo: ready(photo) ? photo : null, masque: ready(masque) ? masque : null, photoRect: cad.photo,
            gobo: ready(C.gobo) ? C.gobo : null, radon: C.radon, nuage: C.nuage, luneCarte: ready(C.lune) ? C.lune : null,
            foule: ready(C.foule) ? C.foule : null, fouleRect: foule.rect, fouleA: foule.a, fouleB: foule.b,
            brume: env.haze, houle: env.turbulence ?? 0.8, panache: env.plumePulse ?? 0, trouee: env.gapMode ?? 0, club: baseDe(frame.room) === 'club',
            amb: (lieuDef.amb ?? 0.3) * (frame.demo ? 0.55 + 0.6 * clamp(info.total / 6) : 0.75 + 0.35 * clamp(info.total / 5)),
            eclaire: (lieuDef.eclaire ?? 2.2) * 0.9, surfG: 1.5, lumG: 0.55, faisG: 1.1, laserG: 0.75, gainLaser: 1.05,
            noir: frame.blackout ? 1 : shade, persistance: 1,
            // traînée longue : à faible cadence elle ferait des copies séparées au lieu d'un sillage, on l'atténue
            traine: 0.3 * Math.min(1, 0.035 / Math.max(dtS, 0.001)),
            eau: !!(lieuDef[orient] || {}).eau, ligneEau: (lieuDef[orient] || {}).eau || 9999,
            ciel: ciel ? (ciel.coupole ? 2 : 1) : 0, horizon: ciel ? ciel.horizon : h * 0.5, lune: ciel ? ciel.lune : null,
            ecran: frame.ecran || null, ecranRect: frame.ecran ? (frame.ecranRect || lieuDef.ecran) : null, ecranGain: frame.ecranGain,
            expo: 1.0, halo: 0.05,
        });
    }
    render2D(cad, photo, info, frame, w, h) {
        const c = this.c2, cv = this.canvas;
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        c.fillStyle = '#000';
        c.fillRect(0, 0, w, h);
        if (frame.blackout) return;
        if (ready(photo)) {
            c.globalAlpha = frame.demo ? 0.16 + clamp(info.total / 6) * 0.6 : 0.45 + clamp(info.total / 5) * 0.29;
            c.drawImage(photo, cad.photo[0], cad.photo[1], cad.photo[2], cad.photo[3]);
            c.globalAlpha = 1;
        }
        const L = this.listes, k = clamp(frame.env.haze * 1.4, 0.25, 1);
        rejouer2D(c, L.lum, cad, 0.35);
        rejouer2D(c, L.fond, cad, 0.8 * k);
        rejouer2D(c, L.air, cad, 0.8 * k);
        rejouer2D(c, L.surf, cad, 0.9);
        rejouer2D(c, L.mat, cad);
        rejouer2D(c, L.sortie, cad);
        rejouer2D(c, L.pyro, cad);
        if (info.laser) {
            c.globalCompositeOperation = 'lighter';
            c.drawImage(this.laser.air, 0, 0, w, h);
            c.drawImage(this.laser.sortie, 0, 0, w, h);
            c.globalCompositeOperation = 'source-over';
        }
        if (frame.shade !== undefined && frame.shade < 1) {
            c.globalAlpha = clamp(1 - frame.shade);
            c.fillStyle = '#000';
            c.fillRect(0, 0, w, h);
            c.globalAlpha = 1;
        }
    }
    // canevas 2D des tracés laser (éventail du rayon et dessin projeté), aux 3/4 de la définition
    canevasLaser(w, h) {
        const lw = Math.max(2, Math.round(w * 0.75)), lh = Math.max(2, Math.round(h * 0.75));
        if (!this.laser || this.laser.w !== lw || this.laser.h !== lh) {
            const mk = () => { const c = document.createElement('canvas'); c.width = lw; c.height = lh; return c; };
            const air = mk(), sortie = mk();
            // canevas en mémoire centrale : l'envoi au GPU à chaque image ne force pas de relecture du GPU
            this.laser = { w: lw, h: lh, k: lw / w, air, sortie, ca: air.getContext('2d', { willReadFrequently: true }), cs: sortie.getContext('2d', { willReadFrequently: true }) };
        }
        const L = this.laser;
        for (const c of [L.ca, L.cs]) {
            c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
            c.clearRect(0, 0, lw, lh); c.globalCompositeOperation = 'lighter';
        }
        return L;
    }
    // paramètres de la foule de premier plan : rectangle, saut sur les temps, bras levés
    fouleParams(lieu, orient, w, h, info, dt, frame, cad) {
        const f = this.foule, cfg = (lieu.foule && lieu.foule[orient]) || null;
        if (!cfg || frame.blackout || frame.foule === false) return { rect: [0, 0, 0, 0], a: [0, 0, 0, 0], b: [1, 0, 0.4, 0] };
        // énergie : la musique si l'hôte la donne, sinon la lumière totale et ses attaques ; temps : le tempo s'il est connu
        const m = frame.musique || null;
        const tot = info.total;
        const attaque = Math.max(0, tot - f.total) / Math.max(0.6, f.total);
        f.total += (tot - f.total) * Math.min(1, dt * 6);
        if (attaque > 0.35 && dt > 0) f.impulsion = 1;
        f.impulsion *= Math.exp(-dt * 1.6);
        const cible = m && m.energie !== undefined ? clamp(m.energie) : clamp(tot / 7) * 0.7 + f.impulsion * 0.5;
        f.energie += (cible - f.energie) * Math.min(1, dt * 2.5);
        const bpm = frame.bpm || (m && m.bpm) || 120;
        f.phase = m && m.temps !== undefined ? m.temps : frac((frame.clock ?? 0) * bpm / 60);
        // le haut du calque est posé juste au-dessus de la ligne du sol : têtes et bras levés se découpent sur la scène éclairée
        const sol = floor(baseDe(frame.room)) * cad.ay + cad.by;
        const haut = Math.min(h * 0.9, Math.max(h * 0.45, sol - h * (cfg.dessus ?? 0.05)));
        const hFoule = Math.max(h - haut, cfg.h * h), lFoule = hFoule * (2560 / 700);
        return {
            rect: [0, h - hFoule, w, hFoule],
            a: [clamp(f.energie * 1.3 - 0.25) * (cfg.saut ?? 1), f.phase, clamp(f.energie * 1.25 - 0.15) * (cfg.bras ?? 1), clamp(tot / 4) + (cfg.face || 0)],
            b: [w / lFoule, cfg.decale || 0.13, 0.43, cfg.assise || 0],
        };
    }
    composer(t, frame, cad, w, h) {
        const L = this.listes;
        const { env, rigs } = frame, base = baseDe(frame.room), club = base === 'club';
        const total = rigs.reduce((a, r) => a + r.p.dim, 0);
        const info = { total, laser: false };
        if (frame.blackout) return info;
        const scatterLoad = rigs.reduce((sum, r) => {
            const kind = PROFILE_MAP[r.profileId]?.kind;
            const weight = kind === 'multibeam' ? 6 : kind === 'matrix' || kind === 'bar' ? 2 : kind === 'roller' ? 2.3 : kind === 'uv' ? 2.4 : 1 + 0.57 * r.p.prism;
            return sum + r.p.dim * weight;
        }, 0);
        const master = clamp(frame.level ?? 1);
        const flash = 0.37 + 0.7 * env.flashLimit;
        const loadCompensation = Math.min(1, Math.pow((frame.demo ? 11.4 : 21) / Math.max(1, scatterLoad), 0.68));
        const exposure = clamp(1.17 - Math.max(0, total - 3) * 0.029, 0.51, 1) * loadCompensation * (0.62 + 0.49 * env.flashLimit);
        let laserCtx = null;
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
                housing(L.mat, L.sortie, r, src, end, I);
            if (I < 0.001)
                continue;
            const f = I * prof.lumen * exposure;
            const volume = sy > 400 || r.z < 0.33 ? L.fond : L.air;
            if (kind === 'laser') {
                const s = scan(r, t);
                const halfW = s.program.width * s.scale * 0.5, halfH = s.program.height * s.scale * 0.5;
                const pos = { x: clamp(x, halfW + 28, W - halfW - 28), y: clamp(y, halfH + 34, H - halfH - 48) };
                const gain = I * (0.58 + 0.42 * env.flashLimit);
                if (!laserCtx) laserCtx = this.canevasLaser(w, h);
                if (drawScan(s, r, col, laserCtx.ca, laserCtx.cs, src, pos, gain, cad, laserCtx.k))
                    info.laser = true;
                if (s.program.pens.length) {
                    L.lum.halo(pos.x, pos.y, Math.max(230, halfW * 1.6), halfH * 3.2, col, gain * 0.26);
                    L.sortie.eclat(sx, sy, 8, col, gain * (frame.demo ? 0.6 : 0.8));
                    L.surf.echo(pos.x, floor(base), halfW * 0.91, 46, col, gain * 0.45);
                }
                continue;
            }
            if (prof.pixels) {
                const [cols, rows] = prof.pixels, n = cols * rows;
                const speed = t * (0.6 + p.speed * 5);
                for (let i = 0; i < n; i++) {
                    const hh = (i % cols) - (cols - 1) * 0.5, v = Math.floor(i / cols) - (rows - 1) * 0.5;
                    const u = p.pattern === 1
                        ? 0.53 + 0.47 * Math.sin(speed * 1.5 - i * 0.66)
                        : p.pattern === 3
                            ? 0.55 + 0.45 * Math.sin(speed * 1.75 + i * 5.9) * Math.cos(speed * 0.61 - i * 0.35)
                            : 1;
                    if (r.pixels?.[i] === false || frac((i + 1) * 0.618) > p.amount || !p.amount)
                        continue;
                    const rgb = env.whiteOnly || p.pattern !== 2 ? col : hsv((p.hue + (i * 360) / n + speed * 32) % 360, p.sat);
                    const a = f * u;
                    const dx = hh * (kind === 'matrix' ? 29 : 149 / Math.max(1, cols - 1)), dy = v * (kind === 'matrix' ? 27 : 16);
                    const tx = x + (hh * 290) / cols, ty = y + v * 11;
                    const size = kind === 'matrix' ? 15 : 7.8;
                    L.sortie.halo(sx, sy, size * 3.8, size * 3, rgb, a * 0.8, true, dx, dy);
                    L.sortie.halo(sx, sy, size * 1.25, size, rgb, a * 1.4, true, dx, dy);
                    if (kind === 'matrix' || kind === 'tube') {
                        L.lum.halo(sx + dx, sy + dy, 59, 66, rgb, 0.22 * a);
                        if (i < cols)
                            L.surf.echo(tx, ty, 42, 54, rgb, a * 0.83);
                    }
                    else {
                        volume.faisceau(sx + dx, sy + dy, tx, ty, kind === 'strip' ? 76 : 24, 0.78, rgb, a * 0.45, 4);
                        L.surf.halo(tx, ty, 72, 30, rgb, a * 0.55);
                        if (sy > 400)
                            L.lum.halo(sx + dx, sy - 48, 81, 209, rgb, a * 0.19);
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
                    L.surf.halo(px, py, 13, 11, col, amp * 0.68, true);
                    L.surf.halo(px, py, 6.6, 6, col, amp, true);
                }
                for (let i = 0; i < 4; i++)
                    L.sortie.eclat(sx + Math.sin(i * 9 + t) * 20, sy + Math.cos(i * 9) * 18, 2.8, col, f);
                L.lum.halo(sx, sy, 615, 314, col, f * 0.13);
                continue;
            }
            if (kind === 'uv') {
                L.surf.halo(x, y, 1300, 825, col, 0.9 * f, false, 0, 0, 0);
                L.fond.halo(sx, sy, 485, 420, col, f, false, 0, 0, 0);
                for (let i = 0; i < 96; i++)
                    L.surf.halo(70 + frac(i * 0.438) * 1430, 537 + frac(i * 0.742) * 297, 5, 5, '#aab1ff', f * 0.92);
            }
            const flare = kind === 'blinder' || kind === 'strobe';
            L.sortie.eclat(sx, sy, flare ? 21 : kind === 'wash' || kind === 'par' ? 11 : 9.5, col, clamp(f * 1.42) * (flare ? flash : 1));
            const onFloor = y > (club ? 603 : 621);
            const ang = ((prof.narrow + (prof.wide - prof.narrow) * p.zoom) * Math.PI) / 360;
            const len = Math.hypot(x - sx, y - sy);
            const aperture = 0.32 + p.iris * 0.68;
            const width = clamp((len * Math.tan(ang) + 6) * aperture + p.frost * 38, 4, 615);
            const softness = clamp(prof.soft + p.frost * 0.63);
            const split = prof.prism ? p.prism : 0;
            const count = kind === 'roller' ? 1 + Math.round(p.roll * 4) : kind === 'multibeam' ? 12 : split === 2 ? 5 : split === 1 ? 3 : 1;
            let radius = width * (split ? 0.5 : 1);
            if (kind === 'cyc')
                radius = 470;
            if (kind === 'par' && sy > 450)
                radius *= 2.1;
            const rotation = p.goboRot * (t * 1.35 + 2);
            const power = f * (count > 1 ? 0.88 : 1) * (flare ? flash : 1);
            const gobo = p.gobo && prof.gobos ? GOBO_PLANCHE[Math.round(p.gobo)] || 0 : 0;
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
                const layerLum = power * (softness > 0.7 ? 0.92 : gobo ? 1.1 : 1.49) * clamp(112 / radius, 0.74, 1.18);
                volume.faisceau(sx, sy, tx, ty, radius, softness, col, layerLum, softness > 0.64 ? 15 : 6, gobo, rotation);
                if (softness < 0.25 || kind === 'hybrid')
                    volume.faisceau(sx, sy, tx, ty, radius * (kind === 'hybrid' ? 0.18 : 0.52), 0.77, '#fff4ff', power * (split ? 0.26 : 0.39), 2);
                if (ty > 0)
                    L.surf.projection(tx, ty, radius * (1 + softness * 0.34), onFloor ? 0.37 : 0.9, col, power * (gobo ? 1.12 : 0.88), softness, gobo, rotation);
                if (onFloor) {
                    if (!gobo)
                        L.surf.echo(tx, ty + 9, Math.max(radius * 0.87, 36), 73, col, power * 0.59);
                    L.lum.halo(tx, ty - 55, Math.max(164, radius * 2.2), 264, col, power * (count > 1 ? 0.2 : gobo ? 0.12 : 0.37));
                }
                else {
                    L.lum.halo(tx, ty, Math.max(160, radius * 1.7), 190, col, power * (count > 1 ? 0.15 : 0.25));
                    L.surf.halo(tx, floor(base), 104, 48, col, power * 0.18);
                }
            }
            if (flare)
                L.lum.halo(sx, sy, 930, 750, col, f * flash);
            if (kind === 'par' || kind === 'wash' || kind === 'cyc') {
                L.lum.halo(sx, sy, 321, 330, col, f * 0.48);
                if (kind === 'par' && sy > 472)
                    L.lum.halo(sx, sy, 365, 225, col, f * 0.59);
            }
        }
        // poussières qui scintillent dans les faisceaux
        if (total > 0 && env.haze > 0) {
            const k = env.haze * master * clamp(total / 8);
            for (let i = 0; i < 140; i++) {
                const x = frac(i * 0.7741971 + t * (0.004 + (i % 4) * 0.002)) * W, y = frac(i * 0.232329) * 592 + 127 + Math.sin(i + t * 0.54) * 22;
                L.air.halo(x, y, 1.2 + (i % 3) * 0.3, 1.2, '#ffe8ff', clamp(k * (0.23 + 0.18 * Math.sin(t * 0.68 + i))) * 0.7, true);
            }
        }
        return info;
    }
}

return {
  Production,
  cadrer,
  baseDe,
  categories,
  layersOf,
  repertoire,
  tokenize,
  preparerTraces,
};
});

/* Lumière — Rendu volumétrique WebGL (mode « Décor » des spectacles) et texte laser Hershey / emoji.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('volume', function (interne) {
const { decompresserBase64, hershey } = interne.bibliotheques;
const { HAZE_FRAG_GLSL } = interne.moteurV2;
const { PROFILE_MAP } = interne.modele;
const { sampleLaserSegments } = interne.lasers;

// ---------------------------------------------------------------------------
// src/lib/laserText (d'origine) — texte et emojis pour le laser volumétrique
// ---------------------------------------------------------------------------
// Moteur vectoriel Texte + Unicode Emoji 18.0 pour le balayage laser galvo
// Briques open source utilisées :
//  - hershey (https://github.com/bjnortier/hershey, licence MIT) : police vectorielle monocourse Roman Simplex
//  - OpenMoji 17.0 (https://openmoji.org/, CC-BY-SA 4.0) + Google Noto Emoji 18.0 (Apache-2.0) : tracés des 1 944 glyphes de base
//  - Unicode Emoji 18.0 emoji-test.txt (https://www.unicode.org/Public/emoji/latest/emoji-test.txt, Unicode License v3)

// Atlas OpenMoji / Noto du rendu volumétrique (données dans lumiere-traces.js, deflate brut).
const { meta: EMOJI_ATLAS_META, palette: EMOJI_PALETTE } = interne.donnees.traces.volume;
let volumeDecompresse = null;
let preparationVolume = null;
// Décompresse l'atlas (asynchrone) ; à attendre avant le premier dessin de texte laser volumétrique.
function preparerVolume() {
    preparationVolume ||= (async () => {
        const v = interne.donnees.traces.volume;
        const [cles, sequences, geometrie] = await Promise.all([v.cles, v.sequences, v.geometrie].map((b64) => decompresserBase64(b64, 'deflate-raw')));
        volumeDecompresse = { keysRaw: bytesToStr(cles), seqRaw: bytesToStr(sequences), geom: geometrie };
    })();
    return preparationVolume;
}
const TONE_MAP = {
    0x1F3FB: 10, // light
    0x1F3FC: 11, // medium-light
    0x1F3FD: 12, // medium
    0x1F3FE: 13, // medium-dark
    0x1F3FF: 14, // dark
};
const COMPONENTS_SET = new Set([0x1F3FB, 0x1F3FC, 0x1F3FD, 0x1F3FE, 0x1F3FF, 0x1F9B0, 0x1F9B1, 0x1F9B2, 0x1F9B3]);
let cachedAtlas = null;
function b64ToBytes(b64) {
    if (typeof atob === 'function') {
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++)
            out[i] = bin.charCodeAt(i);
        return out;
    }
    return Uint8Array.from(Buffer.from(b64, 'base64'));
}
function bytesToStr(u8) {
    return new TextDecoder('utf-8').decode(u8);
}
function insertTrie(root, cps, key) {
    let node = root;
    for (const cp of cps) {
        let nxt = node.next.get(cp);
        if (!nxt) {
            nxt = { next: new Map() };
            node.next.set(cp, nxt);
        }
        node = nxt;
    }
    node.endKey = key;
}
// Construit l'atlas à partir des tampons décompressés par preparerVolume()
function getEmojiAtlas() {
    if (cachedAtlas)
        return cachedAtlas;
    if (!volumeDecompresse)
        throw Error('Atlas volumétrique non préparé (preparerVolume)');
    const { keysRaw, seqRaw, geom } = volumeDecompresse;
    const keys = keysRaw.split('\n');
    const glyphs = new Map();
    const trie = { next: new Map() };
    let off = 0;
    for (let kIdx = 0; kIdx < keys.length; kIdx++) {
        const key = keys[kIdx];
        const sc = geom[off++];
        const strokes = [];
        for (let s = 0; s < sc; s++) {
            const hdr = geom[off++];
            const colorIdx = hdr >> 4;
            let n = (hdr & 15) + 1;
            if ((hdr & 15) === 15)
                n = geom[off++];
            const pts = [];
            for (let j = 0; j < n; j++) {
                const gx = geom[off++];
                const gy = geom[off++];
                // 0..127 -> -0.5..+0.5
                pts.push([gx / 127 - 0.5, gy / 127 - 0.5]);
            }
            strokes.push({ pts, colorIdx });
        }
        glyphs.set(key, strokes);
        const cps = key.split('-').map((h) => parseInt(h, 16));
        insertTrie(trie, cps, key);
    }
    // Enregistre toutes les séquences multi-codepoints officielles (drapeaux, teints, ZWJ, keycaps)
    for (const seq of seqRaw.split('\n')) {
        if (!seq)
            continue;
        const cps = seq.split('-').map((h) => parseInt(h, 16));
        insertTrie(trie, cps, seq);
    }
    cachedAtlas = { glyphs, trie };
    return cachedAtlas;
}
// Découpe une ligne en tokens texte / emojis Unicode 18.0 (longest-match sur le Trie officiel)
// Garantit que chaque drapeau, variante de teint ou séquence ZWJ composée est traité comme UN SEUL symbole.
function tokenizeLaserLine(line) {
    const { trie, glyphs } = getEmojiAtlas();
    const cps = [];
    const rawChars = [];
    for (const ch of line) {
        cps.push(ch.codePointAt(0));
        rawChars.push(ch);
    }
    const tokens = [];
    let i = 0;
    while (i < cps.length) {
        // Saute les sélecteurs isolés FE0F / FE0E
        if (cps[i] === 0xFE0F || cps[i] === 0xFE0E) {
            i++;
            continue;
        }
        // Recherche du plus long match dans le Trie officiel (en ignorant FE0F en cours de match)
        let node = trie;
        let bestEnd = -1;
        let bestKey = '';
        let j = i;
        while (j < cps.length && node) {
            const cp = cps[j];
            if (cp === 0xFE0F) {
                j++;
                if (bestEnd >= 0 && bestEnd === j - 1)
                    bestEnd = j;
                continue;
            }
            const nxt = node.next.get(cp);
            if (!nxt)
                break;
            node = nxt;
            j++;
            // Absorbe un FE0F éventuel qui suit immédiatement
            while (j < cps.length && cps[j] === 0xFE0F)
                j++;
            if (node.endKey) {
                // Évite de capturer un chiffre ASCII '0'..'9', '#' ou '*' seul comme emoji sauf s'il est suivi de U+20E3 (keycap) ou U+FE0F
                const isAsciiSingle = j - i === 1 && cp < 0x80;
                if (!isAsciiSingle) {
                    bestEnd = j;
                    bestKey = node.endKey;
                }
            }
        }
        if (bestEnd > i && bestKey) {
            const slice = cps.slice(i, bestEnd).filter((c) => c !== 0xFE0F);
            const isSingleComp = slice.length === 1 && COMPONENTS_SET.has(slice[0]);
            const tones = [];
            const baseParts = [];
            for (const c of slice) {
                if (!isSingleComp && TONE_MAP[c] !== undefined) {
                    tones.push(TONE_MAP[c]);
                }
                else {
                    baseParts.push(c.toString(16).toUpperCase());
                }
            }
            const baseKey = baseParts.join('-');
            const resolvedKey = glyphs.has(baseKey) ? baseKey : (glyphs.has(bestKey) ? bestKey : baseKey);
            tokens.push({
                kind: 'emoji',
                raw: rawChars.slice(i, bestEnd).join(''),
                baseKey: resolvedKey,
                tones,
            });
            i = bestEnd;
            continue;
        }
        // Caractère texte classique (espace, lettre, accent, chiffre, ponctuation)
        const ch = rawChars[i];
        if (ch === ' ' || ch === '\t') {
            tokens.push({ kind: 'space', raw: ' ' });
            i++;
            continue;
        }
        // Absorbe éventuels diacritiques combinants (NFD saisis / collés)
        let endTxt = i + 1;
        while (endTxt < cps.length && cps[endTxt] >= 0x0300 && cps[endTxt] <= 0x036F)
            endTxt++;
        tokens.push({ kind: 'text', raw: rawChars.slice(i, endTxt).join('') });
        i = endTxt;
    }
    return tokens;
}
// Récupère les traits vectoriels d'un emoji (avec teinte Fitzpatrick si variante de teint)
function getEmojiStrokes(baseKey, tones = []) {
    const { glyphs } = getEmojiAtlas();
    const base = glyphs.get(baseKey);
    if (!base || base.length === 0) {
        // Fallback losange si jamais un caractère hors-répertoire est demandé
        return [{ pts: [[0, -0.4], [0.4, 0], [0, 0.4], [-0.4, 0], [0, -0.4]], colorIdx: 0 }];
    }
    if (tones.length === 0)
        return base;
    return base.map((st) => {
        // En mode teint unique : colore les traits neutres/jaunes de peau avec le teint demandé
        // En mode double teint (couples) : moitié gauche = teint 1, moitié droite = teint 2
        let targetTone = tones[0];
        if (tones.length >= 2) {
            let avgX = 0;
            for (const [x] of st.pts)
                avgX += x;
            avgX /= st.pts.length;
            targetTone = avgX < 0 ? tones[0] : tones[1];
        }
        const c = st.colorIdx === 0 || st.colorIdx === 3 ? targetTone : st.colorIdx;
        return { pts: st.pts, colorIdx: c };
    });
}
const charCache = new Map();
// Normalisation typographique (guillemets courbes, tirets, ligatures)
const TYPO_SUBS = {
    '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '•': '*', '·': '.',
};
// Glyphes spéciaux non présents dans Hershey Roman Simplex
const EXTRA_GLYPHS = {
    '€': {
        advance: 0.78,
        strokes: [
            [[0.30, -0.34], [0.16, -0.44], [-0.04, -0.44], [-0.18, -0.30], [-0.24, -0.10], [-0.24, 0.12], [-0.18, 0.32], [-0.04, 0.44], [0.16, 0.44], [0.30, 0.34]],
            [[-0.34, -0.10], [0.20, -0.10]],
            [[-0.34, 0.12], [0.16, 0.12]],
        ],
    },
    '£': {
        advance: 0.74,
        strokes: [
            [[0.24, -0.34], [0.14, -0.44], [0.0, -0.44], [-0.12, -0.32], [-0.12, 0.24], [-0.24, 0.44], [0.28, 0.44]],
            [[-0.26, 0.02], [0.18, 0.02]],
        ],
    },
    '«': {
        advance: 0.72,
        strokes: [
            [[0.02, -0.18], [-0.22, 0.04], [0.02, 0.26]],
            [[0.26, -0.18], [0.02, 0.04], [0.26, 0.26]],
        ],
    },
    '»': {
        advance: 0.72,
        strokes: [
            [[-0.26, -0.18], [-0.02, 0.04], [-0.26, 0.26]],
            [[-0.02, -0.18], [0.22, 0.04], [-0.02, 0.26]],
        ],
    },
    '…': {
        advance: 0.85,
        strokes: [
            [[-0.30, 0.38], [-0.24, 0.38]],
            [[-0.03, 0.38], [0.03, 0.38]],
            [[0.24, 0.38], [0.30, 0.38]],
        ],
    },
    '×': {
        advance: 0.66,
        strokes: [
            [[-0.20, -0.20], [0.20, 0.20]],
            [[0.20, -0.20], [-0.20, 0.20]],
        ],
    },
    '÷': {
        advance: 0.66,
        strokes: [
            [[-0.24, 0.0], [0.24, 0.0]],
            [[0.0, -0.24], [0.0, -0.18]],
            [[0.0, 0.18], [0.0, 0.24]],
        ],
    },
    '¡': {
        advance: 0.34,
        strokes: [
            [[0, -0.22], [0, -0.14]],
            [[0, 0.02], [0, 0.56]],
        ],
    },
    '¿': {
        advance: 0.68,
        strokes: [
            [[0, -0.28], [0, -0.20]],
            [[0, -0.04], [0, 0.14], [-0.14, 0.26], [-0.18, 0.42], [-0.06, 0.54], [0.12, 0.54], [0.22, 0.42]],
        ],
    },
    'ß': {
        advance: 0.76,
        strokes: [
            [[-0.22, 0.44], [-0.22, -0.32], [-0.10, -0.44], [0.10, -0.44], [0.20, -0.32], [0.18, -0.16], [0.02, -0.04], [0.22, 0.10], [0.24, 0.30], [0.12, 0.44], [-0.08, 0.44]],
        ],
    },
};
function hersheySingleChar(ch) {
    const mapped = TYPO_SUBS[ch] ?? ch;
    if (EXTRA_GLYPHS[mapped])
        return EXTRA_GLYPHS[mapped];
    try {
        const res = hershey.stringToPaths(mapped);
        if (res && res.paths && res.paths.length > 0) {
            // Hershey Roman Simplex : cap height ~21 unités (y de -9 bas à +12 haut).
            // On normalise en Y-bas (-0.48 haut .. +0.44 bas) et centré en X !
            const scale = 1 / 23;
            const cx = (res.bounds.minX + res.bounds.maxX) * 0.5;
            const strokes = res.paths.map((p) => p.map(([x, y]) => [(x - cx) * scale, -(y - 1.5) * scale]));
            const w = (res.bounds.maxX - res.bounds.minX) * scale;
            return { strokes, advance: Math.max(0.36, w + 0.2) };
        }
    }
    catch {
        // ignore
    }
    return { strokes: [], advance: 0.45 };
}
function diacriticStrokes(markCp, isUpper) {
    const topY = isUpper ? -0.54 : -0.25;
    switch (markCp) {
        case 0x0300: // grave `
            return [[[-0.12, topY - 0.15], [0.06, topY]]];
        case 0x0301: // aigu ´
            return [[[0.12, topY - 0.15], [-0.06, topY]]];
        case 0x0302: // circonflexe ^
            return [[[-0.15, topY], [0.0, topY - 0.15], [0.15, topY]]];
        case 0x0303: // tilde ~
            return [[[-0.17, topY - 0.04], [-0.06, topY - 0.12], [0.06, topY - 0.02], [0.17, topY - 0.10]]];
        case 0x0304: // macron ¯
            return [[[-0.16, topY - 0.08], [0.16, topY - 0.08]]];
        case 0x0306: // brève ˘
            return [[[-0.14, topY - 0.13], [0.0, topY - 0.02], [0.14, topY - 0.13]]];
        case 0x0307: // point suscrit
            return [[[-0.03, topY - 0.08], [0.03, topY - 0.08]]];
        case 0x0308: // tréma ¨
            return [
                [[-0.13, topY - 0.09], [-0.07, topY - 0.09]],
                [[0.07, topY - 0.09], [0.13, topY - 0.09]],
            ];
        case 0x030A: // rond en chef ° (å, Å)
            return [[
                    [0, topY - 0.16], [0.07, topY - 0.12], [0.07, topY - 0.04],
                    [0, topY], [-0.07, topY - 0.04], [-0.07, topY - 0.12], [0, topY - 0.16],
                ]];
        case 0x030C: // caron ˇ
            return [[[-0.14, topY - 0.14], [0.0, topY - 0.01], [0.14, topY - 0.14]]];
        case 0x0327: // cédille ¸ (ç, Ç)
            return [[[0.02, 0.44], [0.08, 0.54], [0.02, 0.62], [-0.09, 0.60]]];
        default:
            return [];
    }
}
function getCharGlyph(rawChar) {
    const hit = charCache.get(rawChar);
    if (hit)
        return hit;
    // Ligatures françaises & nordiques
    if (rawChar === 'œ' || rawChar === 'Œ' || rawChar === 'æ' || rawChar === 'Æ') {
        const pair = rawChar === 'œ' ? ['o', 'e'] : rawChar === 'Œ' ? ['O', 'E'] : rawChar === 'æ' ? ['a', 'e'] : ['A', 'E'];
        const g1 = hersheySingleChar(pair[0]);
        const g2 = hersheySingleChar(pair[1]);
        const shift = 0.24;
        const strokes = [
            ...g1.strokes.map((st) => st.map(([x, y]) => [x - shift, y])),
            ...g2.strokes.map((st) => st.map(([x, y]) => [x + shift, y])),
        ];
        const res = { strokes, advance: g1.advance + g2.advance - 0.24 };
        charCache.set(rawChar, res);
        return res;
    }
    if (rawChar === 'ø' || rawChar === 'Ø') {
        const base = hersheySingleChar(rawChar === 'ø' ? 'o' : 'O');
        const strokes = [...base.strokes, [[-0.24, 0.36], [0.24, -0.36]]];
        const res = { strokes, advance: base.advance };
        charCache.set(rawChar, res);
        return res;
    }
    // Décomposition NFD : sépare la lettre de base et ses accents
    const nfd = rawChar.normalize('NFD');
    const chars = [...nfd];
    const baseChar = chars[0] ?? rawChar;
    const marks = chars.slice(1).map((c) => c.codePointAt(0));
    const baseGlyph = hersheySingleChar(baseChar);
    const strokes = baseGlyph.strokes.map((st) => st.map(([x, y]) => [x, y]));
    // Pour 'i' minuscule accentué (î, ï, í, ì), supprime le point supérieur d'origine pour un tracé laser propre
    if (baseChar === 'i' && marks.length > 0 && strokes.length > 1) {
        strokes.sort((a, b) => Math.abs(b[b.length - 1][1] - b[0][1]) - Math.abs(a[a.length - 1][1] - a[0][1]));
        strokes.length = 1;
    }
    const isUpper = baseChar >= 'A' && baseChar <= 'Z';
    for (const mk of marks) {
        strokes.push(...diacriticStrokes(mk, isUpper));
    }
    const res = { strokes, advance: baseGlyph.advance };
    charCache.set(rawChar, res);
    return res;
}
const layoutCache = new Map();
function compileLaserTextLayout(text, textSize) {
    const key = `${text}::${textSize.toFixed(2)}`;
    const hit = layoutCache.get(key);
    if (hit)
        return hit;
    const cleanText = text.replace(/\r\n/g, '\n');
    const rawLines = cleanText.split('\n');
    const lines = rawLines.length > 0 ? rawLines : [''];
    // Construire les glyphes de chaque ligne en unités relatives (1.0 = hauteur d'une ligne)
    const builtLines = lines.map((line) => {
        const toks = tokenizeLaserLine(line);
        const items = [];
        let cursor = 0;
        for (const tk of toks) {
            if (tk.kind === 'space') {
                cursor += 0.48;
            }
            else if (tk.kind === 'emoji' && tk.baseKey) {
                const emStrokes = getEmojiStrokes(tk.baseKey, tk.tones);
                const w = 1.48;
                items.push({ strokes: emStrokes, x: cursor + w * 0.5, w, isEmoji: true });
                cursor += w + 0.22;
            }
            else {
                const cg = getCharGlyph(tk.raw);
                const w = cg.advance;
                items.push({
                    strokes: cg.strokes.map((pts) => ({ pts, colorIdx: 0 })),
                    x: cursor + w * 0.5,
                    w,
                    isEmoji: false,
                });
                cursor += w + 0.08;
            }
        }
        return { items, width: Math.max(0.1, cursor) };
    });
    // Ratio d'aspect du plan laser (la surface projetée est ~1.7x plus large que haute)
    const aspectX = 0.58;
    const maxLineW = Math.max(1.2, ...builtLines.map((l) => l.width));
    const lineSpacing = 1.56;
    const totalH = (builtLines.length - 1) * lineSpacing + 1.45;
    // Remplit généreusement l'espace de projection laser (-0.94..+0.94 x -0.84..+0.84)
    const baseScaleX = 1.86 / (maxLineW * aspectX);
    const baseScaleY = 1.62 / Math.max(1.45, totalH);
    const autoFit = Math.min(baseScaleX, baseScaleY, 0.72);
    const scale = autoFit * Math.max(0.32, Math.min(1.65, textSize));
    const out = [];
    let totalSegs = 0;
    for (let li = 0; li < builtLines.length; li++) {
        const bl = builtLines[li];
        const lineY = ((li - (builtLines.length - 1) * 0.5) * lineSpacing) * scale;
        const lineX0 = -bl.width * 0.5;
        for (const it of bl.items) {
            const cx = (lineX0 + it.x) * scale * aspectX;
            const emBoost = it.isEmoji ? 1.38 : 1.0;
            for (const st of it.strokes) {
                if (st.pts.length < 2)
                    continue;
                const pts = st.pts.map(([px, py]) => [
                    cx + px * scale * aspectX * emBoost,
                    lineY + py * scale * emBoost,
                ]);
                out.push({ pts, colorIdx: st.colorIdx, u0: 0, u1: 0 });
                totalSegs += pts.length - 1;
            }
        }
    }
    let acc = 0;
    const denom = Math.max(1, totalSegs);
    for (const st of out) {
        st.u0 = acc / denom;
        acc += st.pts.length - 1;
        st.u1 = acc / denom;
    }
    // Limite la taille du cache
    if (layoutCache.size > 48) {
        const firstKey = layoutCache.keys().next().value;
        if (firstKey !== undefined)
            layoutCache.delete(firstKey);
    }
    layoutCache.set(key, out);
    return out;
}
// Exporte les segments prêts pour le moteur de balayage WebGL (identique aux 40 motifs laser !)
// Le rayon s'éteint proprement entre chaque trait disjoint (blanking réel : aucun segment reliant deux strokes !).
function sampleLaserTextSegments(text, textSize, t, speed, direction, evolution, persistence, useOriginalColors) {
    const safeText = text && text.trim().length > 0 ? text : 'LUMIÈRE ✨';
    const strokes = compileLaserTextLayout(safeText, textSize);
    if (strokes.length === 0)
        return [];
    const dirSign = direction < -0.3 ? -1 : direction > 0.3 ? 1 : 0;
    const sp = 0.25 + speed * 2.0;
    const rawHead = t * (0.35 + speed * 1.85);
    const head = dirSign === 0
        ? 0.5 - 0.5 * Math.cos(rawHead * Math.PI)
        : ((dirSign * rawHead) % 1 + 1) % 1;
    const trail = Math.max(0.14, Math.min(1, persistence));
    const evo = Math.max(0, Math.min(1, evolution));
    // Animation douce du message (respiration / légère ondulation / inclinaison selon evolution)
    const waveAmp = 0.045 * evo;
    const breath = 1 + 0.035 * evo * Math.sin(t * sp * 0.9);
    const tilt = 0.04 * evo * Math.sin(t * sp * 0.55);
    const segs = [];
    let segCursor = 0;
    let totalSegCount = 0;
    for (const st of strokes)
        totalSegCount += st.pts.length - 1;
    const denom = Math.max(1, totalSegCount);
    for (let sIdx = 0; sIdx < strokes.length; sIdx++) {
        const st = strokes[sIdx];
        const palRgb = useOriginalColors && st.colorIdx > 0 ? EMOJI_PALETTE[st.colorIdx] : undefined;
        for (let i = 1; i < st.pts.length; i++) {
            const u = (++segCursor) / denom;
            let dist = dirSign >= 0 ? head - u : u - head;
            if (dist < 0)
                dist += 1;
            let scanAmp = 1;
            if (trail < 0.98) {
                if (dist > trail)
                    continue;
                const frac = 1 - dist / trail;
                scanAmp = 0.28 + 0.72 * Math.pow(frac, 0.65);
            }
            else {
                scanAmp = 0.86 + 0.14 * Math.exp(-dist * 8.0);
            }
            const [ax, ay] = st.pts[i - 1];
            const [bx, by] = st.pts[i];
            const x0 = ax * breath;
            const y0 = ay * breath + Math.sin(ax * 3.8 - t * sp * 1.7) * waveAmp + ax * tilt;
            const x1 = bx * breath;
            const y1 = by * breath + Math.sin(bx * 3.8 - t * sp * 1.7) * waveAmp + bx * tilt;
            let cornerBoost = 0;
            if (i + 1 < st.pts.length) {
                const [cx, cy] = st.pts[i + 1];
                const dx1 = bx - ax, dy1 = by - ay;
                const dx2 = cx - bx, dy2 = cy - by;
                const l1 = Math.hypot(dx1, dy1) || 1;
                const l2 = Math.hypot(dx2, dy2) || 1;
                const dot = (dx1 * dx2 + dy1 * dy2) / (l1 * l2);
                if (dot < 0.72)
                    cornerBoost = (0.72 - dot) * 0.55;
            }
            segs.push({
                x0, y0, x1, y1,
                intensity: scanAmp,
                colorT: u,
                cornerBoost,
                rgbOverride: palRgb,
                isText: true,
            });
        }
    }
    return segs;
}
// Sélection d'emojis rapides couvrant drapeaux, variantes de teint, ZWJ composés et nouveautés Unicode 18.0
const QUICK_EMOJI_GROUPS = [
    {
        label: 'Spectacle & Musique',
        items: ['🔥', '✨', '🎵', '🎸', '🎧', '🪩', '🎤', '⚡', '❤️‍🔥', '🚀', '🌟', '🎉'],
    },
    {
        label: 'Drapeaux (simples & subdivisions)',
        items: ['🇫🇷', '🇧🇪', '🇨🇭', '🇨🇦', '🇬🇧', '🇺🇸', '🇯🇵', '🇧🇷', '🇪🇺', '🏳️‍🌈', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', '🏴󠁧󠁢󠁥󠁮󠁧󠁿'],
    },
    {
        label: 'Variantes de teint',
        items: ['👋', '👋🏻', '👋🏼', '👋🏽', '👋🏾', '👋🏿', '👍🏽', '🙌🏿', '🤘🏼', '💃🏾', '🕺🏻', '👩🏽‍🤝‍👨🏿'],
    },
    {
        label: 'Séquences ZWJ composées',
        items: ['👨‍👩‍👧‍👦', '👩‍🚀', '👨‍🎤', '👩‍🎨', '🧑‍💻', '🦸‍♀️', '😶‍🌫️', '🐈‍⬛', '🐻‍❄️', '👁️‍🗨️', '🧑🏻‍❤️‍💋‍🧑🏼', '🫱🏻‍🫲🏿'],
    },
    {
        label: 'Nouveautés Unicode Emoji 18.0',
        items: ['🫫', '🫹', '🫹🏽', '🫺', '🫺🏿', '🫌', '🫝', '🛙', '🪋', '🪌', '🪍'],
    },
];
// Exemples de messages prêts à tester (accents, retours à la ligne, drapeaux, teints, ZWJ, E18.0)
const LASER_TEXT_PRESETS = [
    { label: 'Bienvenue 🇫🇷', text: 'BONJOUR YOANN !\nÉTÉ À PARIS 🇫🇷✨' },
    { label: 'Émojis complexes', text: 'SOIRÉE LIVE 🔥\n👋🏽 👨‍👩‍👧‍👦 👩‍🚀 🏴󠁧󠁢󠁳󠁣󠁴󠁿' },
    { label: 'Unicode 18.0', text: 'EMOJI 18.0 !\n🫫 🫌 🛙 🪋 🫹🏽' },
    { label: 'Club 128 BPM', text: 'LUMIÈRE & SON\n🎧 🪩 ⚡ 💃🏾' },
];

// ---------------------------------------------------------------------------
// src/lib/volume (d'origine) — rendu volumétrique WebGL (HDR)
// ---------------------------------------------------------------------------
// Moteur de rendu GPU WebGL multi-passes :
// 1. Champ de brume volumétrique 3D (stegu/webgl-noise MIT) avec volutes denses et trouées claires
// 2. Couche surfaces (sol + mur de fond) avec projections 3D, 8 gobos analytiques, prismes et tracés laser nets
// 3. Couche volumétrique (faisceaux coniques + stries de gobos + nappes laser balayées) modulée en temps réel par la brume 3D
// 4. Bloom optique séparable (flou gaussien H/V sur les hautes lumières HDR)
// 5. Composition filmique ACES (exposition, atténuation des éclats, silhouettes avec contour lumineux, poussières éclairées)
// + Mode comparatif V1 (sans modulation de brume ni tone mapping) pour juger avant/après au même cadrage.

const W = 1600;
const H = 900;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
function hsvToRgb(h, s, v) {
    const c = v * s;
    const hp = (((h % 360) + 360) % 360) / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (hp < 1) {
        r = c;
        g = x;
    }
    else if (hp < 2) {
        r = x;
        g = c;
    }
    else if (hp < 3) {
        g = c;
        b = x;
    }
    else if (hp < 4) {
        g = x;
        b = c;
    }
    else if (hp < 5) {
        r = x;
        b = c;
    }
    else {
        r = c;
        b = x;
    }
    return [r + m, g + m, b + m];
}
function pixColor(hue, sat) {
    const b = hsvToRgb(hue, 1, 1);
    return [b[0] * sat + (1 - sat), b[1] * sat + (1 - sat), b[2] * sat + (1 - sat)];
}
// Couleur optique réaliste (température 2700 K chaud -> 8000 K froid, RGB, UV ou blanc pur pour test de signature)
function rigColor(prof, p, whiteOnly = false) {
    if (whiteOnly && prof.color !== 'uv') {
        if (prof.color === 'warm')
            return [1.0, 0.78, 0.52];
        const warm = [1.0, 0.80, 0.56];
        const cool = [0.88, 0.94, 1.0];
        const k = prof.color === 'white' ? p.temp : 0.62;
        return [lerp(warm[0], cool[0], k), lerp(warm[1], cool[1], k), lerp(warm[2], cool[2], k)];
    }
    if (prof.color === 'uv')
        return [0.55, 0.18, 1.0];
    if (prof.color === 'mono')
        return [1, 1, 1];
    if (prof.color === 'white' || prof.color === 'warm') {
        const warm = [1.0, 0.62, 0.28];
        const neutral = [1.0, 0.94, 0.86];
        const cool = [0.76, 0.88, 1.0];
        const k = prof.color === 'warm' ? clamp(p.temp * 0.35, 0, 0.35) : p.temp;
        if (k < 0.5) {
            const f = k * 2;
            return [lerp(warm[0], neutral[0], f), lerp(warm[1], neutral[1], f), lerp(warm[2], neutral[2], f)];
        }
        const f = (k - 0.5) * 2;
        return [lerp(neutral[0], cool[0], f), lerp(neutral[1], cool[1], f), lerp(neutral[2], cool[2], f)];
    }
    return pixColor(p.hue, p.sat);
}
// Projection 3D cohérente entre Vue de face (bias = 0) et Vue de biais (bias = 1)
function projectPoint(x, y, z, bias) {
    if (bias <= 0.0005)
        return [x, y, 1];
    const dz = z - 0.45;
    const cx = x - W * 0.5;
    const cy = y - H * 0.52;
    const persp = 1 + dz * 0.24 * bias - (cx / W) * 0.12 * bias;
    const yawX = cx * (1 - 0.14 * bias) + dz * 390 * bias;
    const yawY = cy + dz * 42 * bias + cx * 0.055 * bias * (0.35 + dz);
    return [W * 0.5 + yawX * persp, H * 0.52 + yawY * persp, persp];
}
// ──────────────────────── SHADERS GLSL ES 1.00 ────────────────────────
const FULLSCREEN_VERT = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;
// Gobo analytique 8 motifs partagé entre le faisceau volumétrique et la projection sur les surfaces
const GOBO_GLSL = /* glsl */ `
float goboPattern(vec2 uv, float goboId, float softness) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float g = floor(goboId + 0.5);
  float feather = 0.04 + softness * 0.22;
  float v = 1.0;

  if (g < 0.5) {
    v = 1.0;
  } else if (g < 1.5) {
    // 1. Étoile 6 branches nette
    float star = 0.56 + 0.34 * cos(a * 6.0);
    v = 1.0 - smoothstep(star - feather, star + feather, r);
  } else if (g < 2.5) {
    // 2. Barres (breakup)
    float stripes = sin(uv.y * 15.708);
    v = smoothstep(-feather * 2.0, feather * 2.0, stripes);
  } else if (g < 3.5) {
    // 3. Anneaux concentriques
    float rings = cos(r * 18.85);
    v = smoothstep(-feather * 1.6, feather * 1.6, rings);
  } else if (g < 4.5) {
    // 4. Feuillage / breakup organique (4 lobes + centre)
    float petals = 0.5 + 0.5 * cos(a * 4.0) * sin(r * 7.5 + sin(a * 3.0));
    v = smoothstep(0.32 - feather, 0.52 + feather, petals);
  } else if (g < 5.5) {
    // 5. Matrice de points (5x5)
    vec2 cell = fract(uv * 2.4 + 0.5) - 0.5;
    float d = length(cell);
    v = 1.0 - smoothstep(0.24 - feather * 0.6, 0.28 + feather * 0.6, d);
  } else if (g < 6.5) {
    // 6. Vortex / Spirale
    float spiral = sin(a * 3.0 + r * 11.0);
    v = smoothstep(-feather * 2.0, feather * 2.0, spiral);
  } else if (g < 7.5) {
    // 7. Triangles géométriques (3 lobes nets)
    float tri = cos(mod(a + 1.0472, 2.0944) - 1.0472) * r;
    float inner = 1.0 - smoothstep(0.22 - feather, 0.26 + feather, tri);
    float outer = 1.0 - smoothstep(0.56 - feather, 0.60 + feather, tri);
    v = clamp(outer - inner * 0.65, 0.0, 1.0);
  } else {
    // 8. Fenêtre architecturale (croix sombre sur 4 carreaux lumineux)
    float gx = smoothstep(0.06, 0.09 + feather * 0.5, abs(uv.x));
    float gy = smoothstep(0.06, 0.09 + feather * 0.5, abs(uv.y));
    float box = 1.0 - smoothstep(0.76 - feather, 0.82 + feather, max(abs(uv.x), abs(uv.y)));
    v = gx * gy * box;
  }
  return clamp(v, 0.0, 1.0);
}
`;
// Shader de projection sur surfaces (sol, mur de fond, gobos, taches douces/nettes)
const POOL_VERT = /* glsl */ `
attribute vec2 aLocal; // -1..1 quad
uniform vec2 uCenter;  // 0..1 screen coords
uniform vec2 uRadius;  // radius in normalized screen coords
varying vec2 vLocal;
void main() {
  vec2 pos = uCenter + aLocal * uRadius;
  gl_Position = vec4(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0, 0.0, 1.0);
  vLocal = aLocal;
}
`;
const POOL_FRAG = /* glsl */ `
precision highp float;
varying vec2 vLocal;
uniform vec3 uColor;
uniform float uIntensity;
uniform float uSoft;      // 0 = découpe nette, 1 = Fresnel/Wash très doux
uniform float uGobo;      // 0..8
uniform float uGoboRot;
uniform float uHdrScale;

${GOBO_GLSL}

void main() {
  float r = length(vLocal);
  if (r > 1.0) discard;

  // Profil radial réaliste : découpe = disque uniforme à bord franc ; wash/fresnel = gaussienne douce
  float inner = mix(0.86, 0.08, uSoft);
  float edge = 1.0 - smoothstep(inner, 1.0, r);
  float body = mix(1.0, pow(max(0.0, 1.0 - r * r), 1.65), uSoft * 0.85);
  float radial = edge * body;

  // Légère bosse centrale naturelle sur les optiques réelles (hotspot)
  float hotspot = mix(1.0 + 0.14 * (1.0 - r * r), 1.0 + 0.35 * exp(-r * r * 3.0), uSoft);

  float pat = 1.0;
  if (uGobo > 0.5) {
    float c = cos(uGoboRot), s = sin(uGoboRot);
    vec2 ruv = vec2(vLocal.x * c - vLocal.y * s, vLocal.x * s + vLocal.y * c) * 1.06;
    pat = goboPattern(ruv, uGobo, uSoft * 0.9);
    // Légère lumière diffuse résiduelle dans les ombres du gobo (diffusion optique réaliste)
    pat = mix(0.06 * uSoft, 1.0, pat);
  }

  float lum = radial * hotspot * pat * uIntensity;
  // Préserve la nuance chromatique même à forte intensité grâce au cœur légèrement chaud/clair
  vec3 col = uColor * lum * uHdrScale;
  gl_FragColor = vec4(col, 1.0);
}
`;
// Shader de faisceau volumétrique 3D traversant la brume dynamique
const BEAM_VERT = /* glsl */ `
attribute vec2 aCorner; // x: -1..1 radial, y: 0..1 along beam (0=source, 1=target)
uniform vec2 uSrc;      // normalized 0..1
uniform vec2 uDst;
uniform vec2 uAspect;   // (1, H/W) or pixel scale
uniform float uW0;      // half-width at source (normalized X)
uniform float uW1;      // half-width at target (normalized X)
varying vec2 vBeam;     // x: -1..1 across beam, y: 0..1 along beam
varying vec2 vScreenUv;

void main() {
  vec2 delta = (uDst - uSrc) * uAspect;
  float len = max(0.0001, length(delta));
  vec2 dir = delta / len;
  vec2 perp = vec2(-dir.y, dir.x) / uAspect;
  float hw = mix(uW0, uW1, aCorner.y);
  vec2 pos = mix(uSrc, uDst, aCorner.y) + perp * (aCorner.x * hw);
  vBeam = aCorner;
  vScreenUv = pos;
  gl_Position = vec4(pos.x * 2.0 - 1.0, 1.0 - pos.y * 2.0, 0.0, 1.0);
}
`;
const BEAM_FRAG = /* glsl */ `
precision highp float;
varying vec2 vBeam;
varying vec2 vScreenUv;

uniform sampler2D uHazeTex;
uniform vec3 uColor;
uniform float uIntensity;
uniform float uSoft;      // 0 = beam/découpe net, 1 = wash/fresnel large
uniform float uGobo;      // 0..8 -> strie réellement le faisceau dans la brume !
uniform float uGoboRot;
uniform float uDepth;     // 0 = fond (B), 0.5 = milieu (G), 1 = avant (R)
uniform float uLength;    // longueur normalisée (atténuation distance)
uniform float uScatter;   // facteur Mie (varie entre Vue de face et Vue de biais)
uniform float uLegacyV1;  // 1 = rendu plat V1 pour comparaison avant/après
uniform float uHdrScale;

void main() {
  float r = abs(vBeam.x);
  float t = clamp(vBeam.y, 0.0, 1.0);
  if (r > 1.0) discard;

  // Profil transversal de densité volumétrique :
  // - Un beam / découpe a un bord tranchant et un cœur cylindrique dense
  // - Un wash / Fresnel a une cloche très douce sans bord perceptible
  float cyl = sqrt(max(0.0, 1.0 - r * r));
  float sharpEdge = 1.0 - smoothstep(0.76, 1.0, r);
  float softEdge = pow(max(0.0, 1.0 - r * r), 2.15);
  float radial = mix(sharpEdge * (0.45 + 0.55 * cyl), softEdge, uSoft);

  // Conservation d'énergie + atténuation de distance
  float distAtten = 1.0 / (1.0 + t * t * (0.85 + uLength * 2.1));
  // Ouverture douce au départ de la lentille et extinction douce au point d'impact
  float startFade = smoothstep(0.0, 0.035, t);
  float endFade = 1.0 - smoothstep(0.92, 1.0, t);

  // Stries de gobo visibles DANS L'AIR (en synchronisme avec la rotation du motif au sol)
  float goboAir = 1.0;
  if (uGobo > 0.5 && uLegacyV1 < 0.5) {
    float g = floor(uGobo + 0.5);
    float phase = vBeam.x * 3.14159 + uGoboRot * 1.4;
    float rays = 1.0;
    if (g < 1.5) rays = 0.55 + 0.45 * cos(phase * 6.0);
    else if (g < 2.5) rays = 0.45 + 0.55 * cos(vBeam.x * 13.0 + uGoboRot * 2.0);
    else if (g < 3.5) rays = 0.48 + 0.52 * cos(r * 16.0);
    else if (g < 4.5) rays = 0.42 + 0.58 * sin(phase * 4.0) * sin(vBeam.x * 7.0);
    else if (g < 5.5) rays = 0.40 + 0.60 * pow(abs(cos(vBeam.x * 11.0 + uGoboRot)), 1.6);
    else if (g < 6.5) rays = 0.45 + 0.55 * cos(phase * 5.0 + t * 4.0);
    else if (g < 7.5) rays = 0.45 + 0.55 * cos(phase * 3.0);
    else rays = 0.30 + 0.70 * smoothstep(0.08, 0.22, abs(vBeam.x));
    // Plus net quand soft est faible (découpe/spot), adouci quand frost augmente
    goboAir = mix(rays, 1.0, uSoft * 0.85);
  }

  // Échantillonnage du volume de brume 3D en temps réel (inversion Y vers repère FBO WebGL)
  float hazeFactor = 0.42;
  if (uLegacyV1 < 0.5) {
    vec2 hUv = clamp(vec2(vScreenUv.x, 1.0 - vScreenUv.y), 0.002, 0.998);
    vec4 hz = texture2D(uHazeTex, hUv);
    // Sélection pondérée des 3 strates de profondeur (R=front, G=mid, B=back)
    float wFront = clamp(uDepth * 2.0 - 1.0, 0.0, 1.0);
    float wBack  = clamp(1.0 - uDepth * 2.0, 0.0, 1.0);
    float wMid   = 1.0 - wFront - wBack;
    float localSmoke = hz.r * wFront + hz.g * wMid + hz.b * wBack;
    // Filaments fins qui traversent le faisceau
    float wisp = 0.72 + 0.56 * hz.a;
    // Près de la lentille (t < 0.14), légère diffusion résiduelle même en air clair
    float nearLens = exp(-t * 14.0) * 0.16;
    hazeFactor = localSmoke * wisp * 1.48 * uScatter + nearLens;
  } else {
    hazeFactor = 0.45;
  }

  float lum = radial * distAtten * startFade * endFade * goboAir * hazeFactor * uIntensity;

  // Cœur plus lumineux et légèrement désaturé pour les faisceaux serrés (signature beam réaliste)
  float coreMask = (1.0 - uSoft) * pow(max(0.0, 1.0 - r * 1.35), 3.0) * (1.0 - t * 0.55);
  vec3 tint = mix(uColor, mix(uColor, vec3(1.0), 0.55), coreMask * 0.55);

  gl_FragColor = vec4(tint * lum * uHdrScale, 1.0);
}
`;
// Shader de nappe laser volumétrique (triangle de la source S vers un segment [P0, P1])
// Traversée directement par le champ de brume 3D : les volutes révèlent une coupe lumineuse du dessin en plein air !
const LASER_SHEET_VERT = /* glsl */ `
attribute vec2 aPos;    // normalized 0..1 screen coords
attribute vec3 aColor;  // RGB * intensity
attribute vec2 aMeta;   // x = 0 at aperture, 1 at target wall; y = depth layer (0..1)
varying vec3 vColor;
varying vec2 vMeta;
varying vec2 vUv;
void main() {
  vColor = aColor;
  vMeta = aMeta;
  vUv = aPos;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
}
`;
const LASER_SHEET_FRAG = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying vec2 vMeta;
varying vec2 vUv;
uniform sampler2D uHazeTex;
uniform float uScatter;
uniform float uHdrScale;

void main() {
  float t = vMeta.x;
  vec2 hUv = clamp(vec2(vUv.x, 1.0 - vUv.y), 0.002, 0.998);
  vec4 hz = texture2D(uHazeTex, hUv);
  float depth = vMeta.y;
  float wFront = clamp(depth * 2.0 - 1.0, 0.0, 1.0);
  float wBack  = clamp(1.0 - depth * 2.0, 0.0, 1.0);
  float wMid   = 1.0 - wFront - wBack;
  float smoke = hz.r * wFront + hz.g * wMid + hz.b * wBack;

  // Contraste poussé sur la brume pour les lasers :
  // - Dans une trouée (smoke bas), le rayon devient très ténu voire disparaît presque
  // - Dans une volute dense, la coupe du motif laser s'illumine vivement dans l'espace !
  float voluteBoost = pow(clamp(smoke * 1.25, 0.0, 1.35), 1.35) * (0.65 + 0.7 * hz.a);
  float nearTip = exp(-t * 16.0) * 0.24;
  float distFade = 1.0 / (1.0 + t * 0.85);
  float amp = (voluteBoost * 1.45 * uScatter + nearTip) * distFade;

  gl_FragColor = vec4(vColor * amp * uHdrScale, 1.0);
}
`;
// Shader de traits fins (dessin laser projeté au fond, rayons laser de bord, points de boule à facettes, lentilles)
const LINE_VERT = /* glsl */ `
attribute vec2 aPos;
attribute vec3 aColor;
attribute float aEdge; // -1..1 across quad width
varying vec3 vColor;
varying float vEdge;
void main() {
  vColor = aColor;
  vEdge = aEdge;
  gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
}
`;
const LINE_FRAG = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vEdge;
uniform float uHdrScale;
void main() {
  float d = abs(vEdge);
  if (d > 1.0) discard;
  // Cœur blanc brûlant + halo coloré saturé (véritable optique laser)
  float core = exp(-d * d * 11.0);
  float halo = pow(max(0.0, 1.0 - d), 2.2) * 0.55;
  vec3 col = vColor * halo + mix(vColor, vec3(1.0), 0.65) * core * 1.25;
  gl_FragColor = vec4(col * uHdrScale, 1.0);
}
`;
// Extraction des hautes lumières + flou gaussien séparable pour le bloom optique
const BLOOM_EXTRACT_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSurf;
uniform sampler2D uVol;
uniform float uInvHdr;
void main() {
  vec3 c = (texture2D(uSurf, vUv).rgb + texture2D(uVol, vUv).rgb) * uInvHdr;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float soft = clamp((lum - 0.55) / max(0.001, lum), 0.0, 1.0);
  gl_FragColor = vec4(min(c * soft, vec3(6.0)) * (1.0 / uInvHdr), 1.0);
}
`;
const BLUR_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
void main() {
  vec3 sum = texture2D(uTex, vUv).rgb * 0.227027;
  sum += texture2D(uTex, vUv + uStep * 1.384615).rgb * 0.316216;
  sum += texture2D(uTex, vUv - uStep * 1.384615).rgb * 0.316216;
  sum += texture2D(uTex, vUv + uStep * 3.230769).rgb * 0.070270;
  sum += texture2D(uTex, vUv - uStep * 3.230769).rgb * 0.070270;
  gl_FragColor = vec4(sum, 1.0);
}
`;
// Composition finale : décor + surfaces éclairées + silhouettes (occultation + contour rétro-éclairé)
// + faisceaux volumétriques + bloom + brume ambiante diffuse + poussières illuminées + ACES Filmic Tone Mapping
const COMPOSITE_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uBgTex;
uniform sampler2D uSilTex;   // R = masque silhouette, G = contour/rim, B = profondeur, A = couverture
uniform sampler2D uSurfTex;
uniform sampler2D uVolTex;
uniform sampler2D uBloomTex;
uniform sampler2D uHazeTex;
uniform float uInvHdr;
uniform float uExposure;
uniform float uFlashLimit;
uniform float uHaze;
uniform float uTime;
uniform float uLegacyV1;
uniform float uReflectY;   // coordonnée UV WebGL (0=bas .. 1=haut) du bord haut du sol/piste
uniform float uReflectAmt; // intensité du reflet spéculaire au sol (plus marqué en club)

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

void main() {
  vec3 bg   = texture2D(uBgTex, vUv).rgb;
  vec4 sil  = texture2D(uSilTex, vUv);
  vec3 surf = texture2D(uSurfTex, vUv).rgb * uInvHdr;
  vec3 vol  = texture2D(uVolTex, vUv).rgb * uInvHdr;
  vec3 blm  = texture2D(uBloomTex, vUv).rgb * uInvHdr;
  vec4 hz   = texture2D(uHazeTex, vUv);

  // Scène de fond + lumière déposée sur le sol et le mur
  vec3 litBg = bg + surf * (0.94 + bg * 1.45);

  // Reflets spéculaires doux sur la piste / le plateau (miroir vertical atténué par la distance au mur)
  if (uLegacyV1 < 0.5 && vUv.y < uReflectY && uReflectAmt > 0.01) {
    float distFromWall = (uReflectY - vUv.y) / max(0.05, uReflectY);
    vec2 mirUv = vec2(
      clamp(vUv.x + sin(vUv.y * 55.0 + uTime * 0.4) * 0.0022, 0.002, 0.998),
      clamp(uReflectY + (uReflectY - vUv.y) * 0.85, 0.002, 0.998)
    );
    vec3 mirCol = texture2D(uSurfTex, mirUv).rgb * uInvHdr * 0.65
                + texture2D(uBloomTex, mirUv).rgb * uInvHdr * 0.55;
    float gloss = (1.0 - distFromWall * 0.72) * smoothstep(0.0, 0.08, distFromWall);
    litBg += mirCol * gloss * uReflectAmt;
  }

  // Silhouettes : elles bloquent la lumière derrière elles, mais leur volume et surtout leur contour (rim)
  // captent la couleur des projecteurs (y compris depuis le sol sous leurs pieds, donc même en air clair !)
  float mask = sil.a;
  float rim  = sil.g;
  vec3 floorUnder = texture2D(uSurfTex, clamp(vUv - vec2(0.0, 0.085), 0.002, 0.998)).rgb * uInvHdr
                  + texture2D(uSurfTex, clamp(vUv - vec2(0.0, 0.165), 0.002, 0.998)).rgb * uInvHdr * 0.6;
  vec3 localLight = surf + floorUnder * 0.52 + vol * 0.7;
  vec3 silColor = vec3(0.014, 0.014, 0.022)
                + localLight * (0.16 + 0.12 * sil.b)
                + (surf * 0.75 + floorUnder * 0.55 + vol * 1.25 + blm * 0.75) * rim * 1.22;

  vec3 sceneCol = mix(litBg, silColor, mask);

  // Faisceaux volumétriques et nappes laser devant les silhouettes
  // (légèrement atténués si la silhouette est tout au premier plan)
  float frontSil = mask * smoothstep(0.65, 0.95, sil.b);
  sceneCol += vol * mix(1.0, 0.58, frontSil);

  // Très légère diffusion atmosphérique de la brume dans les zones éclairées
  float smokeAmb = (hz.r + hz.g + hz.b) * 0.333;
  sceneCol += blm * (0.34 + 0.24 * smokeAmb);

  // Fines particules de poussière / micro-gouttelettes visibles UNIQUEMENT là où la lumière passe
  if (uLegacyV1 < 0.5 && uHaze > 0.03) {
    vec2 cell = vec2(vUv.x * 68.0 - uTime * 0.45, vUv.y * 38.0 + sin(vUv.x * 12.0 + uTime * 0.3) * 0.35);
    vec2 fi = floor(cell);
    vec2 fr = fract(cell) - 0.5;
    float h = fract(sin(dot(fi, vec2(127.1, 311.7))) * 43758.5453);
    vec2 jitter = (vec2(h, fract(h * 17.3)) - 0.5) * 0.65;
    float d = length(fr - jitter);
    float spark = smoothstep(0.09, 0.01, d) * step(0.62, h);
    sceneCol += (vol + blm * 0.5) * spark * (0.55 * uHaze);
  }

  vec3 outCol;
  if (uLegacyV1 > 0.5) {
    // Mode comparaison V1 : écrêtage naïf sans tone mapping filmique
    outCol = clamp(sceneCol, 0.0, 1.0);
  } else {
    // Protection d'exposition adaptative quand plusieurs groupes jouent ensemble :
    // compresse les sur-accumulations en préservant la teinte chromatique de chaque famille !
    float lum = dot(sceneCol, vec3(0.2126, 0.7152, 0.0722));
    if (lum > 1.15) {
      float softGain = (1.15 + log(1.0 + (lum - 1.15) * 1.35) / 1.35) / max(0.0001, lum);
      sceneCol *= mix(1.0, softGain, 0.62);
    }
    // Atténuation douce des éclats (compression des pics au-dessus d'un seuil réglable)
    float limit = mix(0.85, 3.8, uFlashLimit);
    float peak = max(sceneCol.r, max(sceneCol.g, sceneCol.b));
    if (peak > limit) {
      float compressed = limit + (peak - limit) * 0.22;
      sceneCol *= compressed / max(0.0001, peak);
    }
    // Tone mapping filmique ACES : conserve la couleur et les nuances jusque dans les drops très chargés
    outCol = acesFilm(sceneCol * uExposure);
    // Légère courbe gamma de sortie pour la profondeur des noirs sur tablette
    outCol = pow(outCol, vec3(0.94));
  }

  // Vignette optique subtile
  vec2 vc = vUv - 0.5;
  float vig = 1.0 - dot(vc, vc) * 0.55;
  gl_FragColor = vec4(outCol * clamp(vig, 0.45, 1.0), 1.0);
}
`;
function compile(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error(`Shader error: ${log}`);
    }
    return s;
}
function createProgram(gl, vs, fs) {
    const p = gl.createProgram();
    const v = compile(gl, gl.VERTEX_SHADER, vs);
    const f = compile(gl, gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(p);
        gl.deleteProgram(p);
        throw new Error(`Program link error: ${log}`);
    }
    return p;
}
function makeTex(gl, w, h, type) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type, null);
    return tex;
}
function makeFBO(gl, w, h, type) {
    const tex = makeTex(gl, w, h, type);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
        gl.deleteFramebuffer(fb);
        gl.deleteTexture(tex);
        return null;
    }
    return { fb, tex, w, h };
}
function gate(prof, p, t, env) {
    if (!prof.strobe || p.strobe <= 0.001)
        return 1;
    if (!env.strobeOn)
        return 0.35; // verrouillé par défaut : pas de clignotement
    const hz = Math.min(9.0, 1.5 + p.strobe * 7.5);
    return (t * hz) % 1 < 0.42 ? 1 : 0.02;
}
function pixelState(p, i, n, t) {
    const sp = 1 + p.speed * 5.5;
    let v = 1;
    let hue = p.hue;
    switch (p.pattern | 0) {
        case 1:
            v = (Math.sin(t * sp * 1.5 - i * 0.85) + 1) / 2;
            break;
        case 2:
            hue = p.hue + (i * 360) / Math.max(1, n) + t * sp * 35;
            break;
        case 3:
            v = clamp(Math.sin(t * sp * 3 + i * 5.7) * Math.cos(t * sp * 1.7 + i * 2.3) * 1.6, 0, 1);
            break;
        default: break;
    }
    v = v > 1 - p.amount ? v : 0;
    return { v, hue };
}
// ──────────────────────── DÉCOR & SILHOUETTES 2D -> TEXTURES GPU ────────────────────────
function drawHuman(c, f, t, bpm, bias) {
    const [px, py, sc] = projectPoint(f.x, f.y, f.z, bias);
    const hg = 172 * f.s * sc;
    const bob = f.pose === 'dance' || f.pose === 'up'
        ? Math.abs(Math.sin((t * bpm) / 60 * Math.PI + f.phase * 6)) * hg * 0.032
        : 0;
    const yy = py - bob;
    const hipY = yy - hg * 0.45;
    const shY = yy - hg * 0.82;
    const headY = yy - hg * 0.93;
    const hr = hg * 0.075;
    const tw = hg * 0.21;
    c.lineCap = 'round';
    c.lineWidth = hg * 0.09;
    c.beginPath();
    c.moveTo(px - hg * 0.06, hipY);
    c.lineTo(px - hg * 0.08, yy);
    c.moveTo(px + hg * 0.06, hipY);
    c.lineTo(px + hg * 0.08, yy);
    c.stroke();
    c.beginPath();
    c.moveTo(px - tw / 2, shY);
    c.lineTo(px + tw / 2, shY);
    c.lineTo(px + tw * 0.45, hipY + hg * 0.05);
    c.lineTo(px - tw * 0.45, hipY + hg * 0.05);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(px, headY, hr, 0, TAU);
    c.fill();
    c.lineWidth = hg * 0.065;
    const arm = (x0, y0, x1, y1) => {
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
    };
    const sw = Math.sin(t * 2 + f.phase * 5) * hg * 0.03;
    switch (f.pose) {
        case 'up':
        case 'dance':
            arm(px - tw / 2, shY, px - tw * 0.95 + sw, shY - hg * 0.36);
            arm(px + tw / 2, shY, px + tw * 0.95 - sw, shY - hg * 0.36);
            break;
        case 'mic':
            arm(px - tw / 2, shY, px - tw * 0.6, hipY);
            arm(px + tw / 2, shY, px + tw * 0.72, shY + hg * 0.12);
            c.lineWidth = hg * 0.015;
            c.beginPath();
            c.moveTo(px + tw * 0.72, shY + hg * 0.12);
            c.lineTo(px + tw * 1.08, headY + hg * 0.05);
            c.stroke();
            c.beginPath();
            c.arc(px + tw * 1.08, headY + hg * 0.03, hg * 0.022, 0, TAU);
            c.fill();
            break;
        case 'guitar':
            arm(px - tw / 2, shY, px - tw * 0.2, shY + hg * 0.34);
            arm(px + tw / 2, shY, px + tw * 0.8, shY + hg * 0.28);
            c.lineWidth = hg * 0.03;
            c.beginPath();
            c.moveTo(px + tw * 0.2, hipY);
            c.lineTo(px + tw * 2.1, shY - hg * 0.09);
            c.stroke();
            c.beginPath();
            c.ellipse(px + tw * 0.1, hipY + hg * 0.02, hg * 0.13, hg * 0.1, -0.5, 0, TAU);
            c.fill();
            break;
        case 'keys':
            arm(px - tw / 2, shY, px - tw * 0.9, hipY + hg * 0.05);
            arm(px + tw / 2, shY, px + tw * 0.9, hipY + hg * 0.05);
            c.fillRect(px - tw * 1.6, hipY + hg * 0.02, tw * 3.2, hg * 0.055);
            break;
        case 'dj':
            c.fillRect(px - tw * 1.85, yy - hg * 0.42, tw * 3.7, hg * 0.42);
            arm(px - tw / 2, shY, px - tw, shY + hg * 0.28);
            arm(px + tw / 2, shY, px + tw, shY + hg * 0.28);
            break;
        case 'kit':
            c.lineWidth = hg * 0.06;
            arm(px - tw / 2, shY, px - tw * 1.35, shY + hg * 0.22);
            arm(px + tw / 2, shY, px + tw * 1.2, shY + hg * 0.2);
            c.beginPath();
            c.ellipse(px - tw * 0.18, hipY + hg * 0.1, hg * 0.3, hg * 0.12, 0, 0, TAU);
            c.fill();
            break;
        default:
            arm(px - tw / 2, shY, px - tw * 0.8 + sw * 0.5, hipY + hg * 0.05);
            arm(px + tw / 2, shY, px + tw * 0.8 - sw * 0.5, hipY + hg * 0.05);
    }
    c.lineCap = 'butt';
}
function drawRoomArchitecture(c, scene, bias) {
    c.clearRect(0, 0, W, H);
    const g = c.createLinearGradient(0, 0, 0, H);
    if (scene.kind === 'club') {
        g.addColorStop(0, '#04020a');
        g.addColorStop(0.45, '#0b0716');
        g.addColorStop(1, '#05030a');
    }
    else {
        g.addColorStop(0, '#020309');
        g.addColorStop(0.55, '#0b0d17');
        g.addColorStop(1, '#05050a');
    }
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    const P = (x, y, z) => projectPoint(x, y, z, bias);
    // Mur du fond (z = 0.04)
    const [tlx, tly] = P(0, scene.ceilingY, 0.04);
    const [trx, try_] = P(W, scene.ceilingY, 0.04);
    const [brx, bry] = P(W, scene.wallY, 0.04);
    const [blx, bly] = P(0, scene.wallY, 0.04);
    c.fillStyle = scene.kind === 'club' ? '#0d0919' : '#0c0e18';
    c.beginPath();
    c.moveTo(tlx, tly);
    c.lineTo(trx, try_);
    c.lineTo(brx, bry);
    c.lineTo(blx, bly);
    c.closePath();
    c.fill();
    // Trame de fond très discrète pour révéler la distance et la projection
    c.strokeStyle = 'rgba(130,150,210,0.065)';
    c.lineWidth = 1.2;
    for (let x = 100; x < W; x += 140) {
        const [x0, y0] = P(x, scene.ceilingY + 20, 0.04);
        const [x1, y1] = P(x, scene.wallY, 0.04);
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
    }
    // Sol / plateau / piste (z = 0.04 -> 0.95)
    const [flx, fly] = P(-120, H + 40, 0.95);
    const [frx, fry] = P(W + 120, H + 40, 0.95);
    const fg = c.createLinearGradient(0, scene.wallY, 0, H);
    fg.addColorStop(0, scene.kind === 'club' ? '#130e22' : '#161421');
    fg.addColorStop(0.55, '#0c0b14');
    fg.addColorStop(1, '#06060b');
    c.fillStyle = fg;
    c.beginPath();
    c.moveTo(blx, bly);
    c.lineTo(brx, bry);
    c.lineTo(frx, fry);
    c.lineTo(flx, fly);
    c.closePath();
    c.fill();
    // Lignes de perspective au sol (donne immédiatement la profondeur et le cadrage)
    c.strokeStyle = scene.kind === 'club' ? 'rgba(145,115,230,0.09)' : 'rgba(160,150,190,0.075)';
    c.lineWidth = 1.2;
    for (let i = 0; i <= 12; i++) {
        const gx = (i / 12) * W;
        const [x0, y0] = P(gx, scene.wallY, 0.04);
        const [x1, y1] = P((gx - W * 0.5) * 1.5 + W * 0.5, H + 20, 0.95);
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
    }
    for (let k = 1; k <= 6; k++) {
        const z = 0.04 + (k / 6) * 0.85;
        const y = lerp(scene.wallY, H, Math.pow(k / 6, 1.3));
        const [x0, y0] = P(-80, y, z);
        const [x1, y1] = P(W + 80, y, z);
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
    }
    // Bord de scène en concert
    if (scene.kind === 'concert') {
        const [sx0, sy0] = P(0, scene.floorY, 0.56);
        const [sx1, sy1] = P(W, scene.floorY, 0.56);
        c.strokeStyle = 'rgba(200,190,220,0.14)';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(sx0, sy0);
        c.lineTo(sx1, sy1);
        c.stroke();
    }
    // Cabine DJ en club
    if (scene.kind === 'club') {
        const [dx0, dy0] = P(685, 315, 0.25);
        const [dx1, dy1] = P(915, 430, 0.25);
        c.fillStyle = '#120d22';
        c.fillRect(dx0, dy0, dx1 - dx0, dy1 - dy0);
        c.strokeStyle = 'rgba(130,110,240,0.28)';
        c.lineWidth = 2;
        c.strokeRect(dx0, dy0, dx1 - dx0, dy1 - dy0);
    }
    // Ponts / Structures (truss) en haut
    const trussZ = scene.kind === 'club' ? 0.35 : 0.42;
    const [tx0, ty0] = P(50, scene.trussY, trussZ);
    const [tx1, ty1] = P(W - 50, scene.trussY, trussZ);
    c.strokeStyle = '#252838';
    c.lineWidth = scene.kind === 'club' ? 6 : 8;
    c.beginPath();
    c.moveTo(tx0, ty0);
    c.lineTo(tx1, ty1);
    c.stroke();
    c.lineWidth = 2;
    for (let x = 60; x < W - 60; x += 36) {
        const [a0, b0] = P(x, scene.trussY - 7, trussZ);
        const [a1, b1] = P(x + 18, scene.trussY + 7, trussZ);
        c.beginPath();
        c.moveTo(a0, b0);
        c.lineTo(a1, b1);
        c.stroke();
    }
    // Montants latéraux (Concert & Banc de comparaison)
    if (scene.kind !== 'club') {
        for (const px of [70, W - 70]) {
            const [m0, n0] = P(px, scene.trussY, trussZ);
            const [m1, n1] = P(px, scene.floorY, trussZ);
            c.lineWidth = 7;
            c.beginPath();
            c.moveTo(m0, n0);
            c.lineTo(m1, n1);
            c.stroke();
        }
    }
}
// Dessine les silhouettes humaines + boîtiers de projecteurs sur une texture dédiée :
// Alpha = corps plein ; Vert = contour (rim-light rétro-éclairé) ; Bleu = profondeur (z)
function drawSilhouetteTexture(c, scene, rigs, t, bias) {
    c.clearRect(0, 0, W, H);
    // Boîtiers mécaniques des projecteurs sur les ponts
    for (const r of rigs) {
        const prof = PROFILE_MAP[r.profileId];
        if (!prof || prof.kind === 'uv')
            continue;
        const [rx, ry, sc] = projectPoint(r.x, r.y, r.z, bias);
        const zb = Math.round(clamp(r.z, 0, 1) * 255);
        const w = (prof.kind === 'bar' || prof.kind === 'strip' ? 140 : prof.kind === 'matrix' ? 120 : 18) * sc;
        const h = (prof.kind === 'tube' ? 95 : prof.kind === 'matrix' ? 62 : 13) * sc;
        c.fillStyle = `rgb(24,75,${zb})`;
        c.fillRect(rx - w * 0.5, ry - h * 0.65, w, h);
        if (prof.family === 'motorise') {
            c.strokeStyle = `rgb(30,90,${zb})`;
            c.lineWidth = 2.5 * sc;
            c.strokeRect(rx - w * 0.68, ry - h * 0.9, w * 1.36, h * 1.05);
        }
    }
    // Tri de l'arrière vers l'avant pour les silhouettes humaines
    const sorted = [...scene.figures].sort((a, b) => a.z - b.z);
    for (const f of sorted) {
        const zb = Math.round(clamp(f.z, 0, 1) * 255);
        // Contour lumineux (rim) légèrement élargi puis remplissage du corps
        c.save();
        c.shadowColor = `rgb(0,255,${zb})`;
        c.shadowBlur = 6;
        c.fillStyle = `rgb(40,220,${zb})`;
        c.strokeStyle = `rgb(40,220,${zb})`;
        drawHuman(c, f, t, scene.bpm, bias);
        c.restore();
        // Corps intérieur sombre (rim réduit à l'intérieur pour laisser une fine couronne lumineuse au bord)
        c.fillStyle = `rgb(15,18,${zb})`;
        c.strokeStyle = `rgb(15,18,${zb})`;
        drawHuman(c, f, t, scene.bpm, bias);
    }
}
// ──────────────────────── CLASSE PRINCIPALE WEBGL ────────────────────────
class WebGLStageRenderer {
    canvas;
    gl;
    quadBuf;
    beamBuf;
    dynBuf;
    pHaze;
    pPool;
    pBeam;
    pLaserSheet;
    pLine;
    pExtract;
    pBlur;
    pComp;
    hazeFBO;
    surfFBO;
    volFBO;
    bloomA;
    bloomB;
    hdrScale = 1.0;
    bgCanvas;
    bgCtx;
    bgTex;
    bgKey = '';
    silCanvas;
    silCtx;
    silTex;
    lastSilUpdate = -1;
    cw = 0;
    ch = 0;
    biasCur = 0;
    // Tampons dynamiques réutilisés chaque frame (zéro allocation GC sur la boucle chaude Android)
    sheetData = [];
    surfLineData = [];
    airLineData = [];
    uploadScratch = new Float32Array(16384);
    toScratch(buf) {
        if (this.uploadScratch.length < buf.length) {
            let cap = this.uploadScratch.length;
            while (cap < buf.length)
                cap *= 2;
            this.uploadScratch = new Float32Array(cap);
        }
        this.uploadScratch.set(buf);
        return this.uploadScratch.subarray(0, buf.length);
    }
    constructor(canvas) {
        this.canvas = canvas;
        const gl = (canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' }) ||
            canvas.getContext('experimental-webgl', { alpha: false, antialias: false }));
        if (!gl)
            throw new Error('WebGL indisponible');
        this.gl = gl;
        // Détection HDR half-float sûre avec test réel de FBO complet
        const hfExt = gl.getExtension('OES_texture_half_float');
        const hfLin = gl.getExtension('OES_texture_half_float_linear');
        gl.getExtension('EXT_color_buffer_half_float');
        let fboType = gl.UNSIGNED_BYTE;
        this.hdrScale = 0.24; // headroom HDR 4.2x même en 8-bit si half-float indisponible
        if (hfExt && hfLin) {
            const probe = makeFBO(gl, 16, 16, hfExt.HALF_FLOAT_OES);
            if (probe) {
                gl.deleteFramebuffer(probe.fb);
                gl.deleteTexture(probe.tex);
                fboType = hfExt.HALF_FLOAT_OES;
                this.hdrScale = 1.0;
            }
        }
        // Programmes shaders
        this.pHaze = createProgram(gl, FULLSCREEN_VERT, HAZE_FRAG_GLSL);
        this.pPool = createProgram(gl, POOL_VERT, POOL_FRAG);
        this.pBeam = createProgram(gl, BEAM_VERT, BEAM_FRAG);
        this.pLaserSheet = createProgram(gl, LASER_SHEET_VERT, LASER_SHEET_FRAG);
        this.pLine = createProgram(gl, LINE_VERT, LINE_FRAG);
        this.pExtract = createProgram(gl, FULLSCREEN_VERT, BLOOM_EXTRACT_FRAG);
        this.pBlur = createProgram(gl, FULLSCREEN_VERT, BLUR_FRAG);
        this.pComp = createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG);
        // Tampons géométriques statiques
        this.quadBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        this.beamBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.beamBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), gl.STATIC_DRAW);
        this.dynBuf = gl.createBuffer();
        // Framebuffers optimisés pour fluidité 60 FPS sur tablette Android
        this.hazeFBO = makeFBO(gl, 256, 144, gl.UNSIGNED_BYTE);
        this.surfFBO = makeFBO(gl, 960, 540, fboType) ?? makeFBO(gl, 960, 540, gl.UNSIGNED_BYTE);
        this.volFBO = makeFBO(gl, 960, 540, fboType) ?? makeFBO(gl, 960, 540, gl.UNSIGNED_BYTE);
        this.bloomA = makeFBO(gl, 240, 135, fboType) ?? makeFBO(gl, 240, 135, gl.UNSIGNED_BYTE);
        this.bloomB = makeFBO(gl, 240, 135, fboType) ?? makeFBO(gl, 240, 135, gl.UNSIGNED_BYTE);
        // Canvases 2D hors-écran pour l'architecture et les silhouettes nettes
        this.bgCanvas = document.createElement('canvas');
        this.bgCanvas.width = W;
        this.bgCanvas.height = H;
        this.bgCtx = this.bgCanvas.getContext('2d');
        this.bgTex = makeTex(gl, W, H, gl.UNSIGNED_BYTE);
        this.silCanvas = document.createElement('canvas');
        this.silCanvas.width = W;
        this.silCanvas.height = H;
        this.silCtx = this.silCanvas.getContext('2d');
        this.silTex = makeTex(gl, W, H, gl.UNSIGNED_BYTE);
        // Aligne l'origine verticale des canvases 2D (haut = 0) avec les FBO WebGL (haut = 1)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
        this.resize();
    }
    resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const rect = this.canvas.getBoundingClientRect();
        const cw = Math.max(2, Math.round((rect.width || window.innerWidth) * dpr));
        const ch = Math.max(2, Math.round((rect.height || window.innerHeight) * dpr));
        if (cw === this.cw && ch === this.ch)
            return;
        this.cw = cw;
        this.ch = ch;
        this.canvas.width = cw;
        this.canvas.height = ch;
    }
    pushLine(buf, x0, y0, x1, y1, hwPx, col, lum) {
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy);
        const ux = len > 0.001 ? dx / len : 1;
        const uy = len > 0.001 ? dy / len : 0;
        const nx = (-uy * hwPx) / W;
        const ny = (ux * hwPx) / H;
        const ax = x0 / W, ay = y0 / H, bx = x1 / W, by = y1 / H;
        const r = col[0] * lum, g = col[1] * lum, b = col[2] * lum;
        // 2 triangles (6 sommets x 6 floats : x, y, r, g, b, edge)
        buf.push(ax - nx, ay - ny, r, g, b, -1, ax + nx, ay + ny, r, g, b, 1, bx + nx, by + ny, r, g, b, 1, ax - nx, ay - ny, r, g, b, -1, bx + nx, by + ny, r, g, b, 1, bx - nx, by - ny, r, g, b, -1);
    }
    pushDot(buf, x, y, rPx, col, lum) {
        this.pushLine(buf, x - rPx * 0.7, y, x + rPx * 0.7, y, rPx, col, lum);
    }
    // Ajoute une nappe triangulaire ou un fin ruban volumétrique modulé par la brume 3D
    pushSheetTri(sx, sy, x0, y0, x1, y1, col, lum, depth) {
        const r = col[0] * lum, g = col[1] * lum, b = col[2] * lum;
        const area2 = Math.abs((x0 - sx) * (y1 - sy) - (x1 - sx) * (y0 - sy));
        const d0 = Math.hypot(x0 - sx, y0 - sy) || 1;
        if (area2 < d0 * 3.2) {
            // Segment presque aligné avec le projecteur (ex. Rayon solitaire, Rideau vertical, Grille) :
            // on génère un fin ruban volumétrique (2 triangles) pour qu'il soit 100 % modulé par les volutes et trouées !
            const mx = (x0 + x1) * 0.5, my = (y0 + y1) * 0.5;
            const dx = mx - sx, dy = my - sy;
            const len = Math.hypot(dx, dy) || 1;
            const nx = (-dy / len) * 3.2, ny = (dx / len) * 3.2;
            const nsx = (-dy / len) * 1.4, nsy = (dx / len) * 1.4;
            const boost = lum * 1.45;
            const rr = col[0] * boost, gg = col[1] * boost, bb = col[2] * boost;
            this.sheetData.push((sx - nsx) / W, (sy - nsy) / H, rr, gg, bb, 0, depth, (sx + nsx) / W, (sy + nsy) / H, rr, gg, bb, 0, depth, (mx + nx) / W, (my + ny) / H, rr, gg, bb, 1, depth, (sx - nsx) / W, (sy - nsy) / H, rr, gg, bb, 0, depth, (mx + nx) / W, (my + ny) / H, rr, gg, bb, 1, depth, (mx - nx) / W, (my - ny) / H, rr, gg, bb, 1, depth);
            return;
        }
        this.sheetData.push(sx / W, sy / H, r, g, b, 0, depth, x0 / W, y0 / H, r, g, b, 1, depth, x1 / W, y1 / H, r, g, b, 1, depth);
    }
    drawLineBatch(buf) {
        if (buf.length === 0)
            return;
        const gl = this.gl;
        gl.useProgram(this.pLine);
        gl.uniform1f(gl.getUniformLocation(this.pLine, 'uHdrScale'), this.hdrScale);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf);
        gl.bufferData(gl.ARRAY_BUFFER, this.toScratch(buf), gl.STREAM_DRAW);
        const aPos = gl.getAttribLocation(this.pLine, 'aPos');
        const aCol = gl.getAttribLocation(this.pLine, 'aColor');
        const aEdge = gl.getAttribLocation(this.pLine, 'aEdge');
        gl.enableVertexAttribArray(aPos);
        gl.enableVertexAttribArray(aCol);
        gl.enableVertexAttribArray(aEdge);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 24, 8);
        gl.vertexAttribPointer(aEdge, 1, gl.FLOAT, false, 24, 20);
        gl.drawArrays(gl.TRIANGLES, 0, buf.length / 6);
        gl.disableVertexAttribArray(aPos);
        gl.disableVertexAttribArray(aCol);
        gl.disableVertexAttribArray(aEdge);
    }
    drawSheetBatch(scatter) {
        if (this.sheetData.length === 0)
            return;
        const gl = this.gl;
        gl.useProgram(this.pLaserSheet);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.hazeFBO.tex);
        gl.uniform1i(gl.getUniformLocation(this.pLaserSheet, 'uHazeTex'), 0);
        gl.uniform1f(gl.getUniformLocation(this.pLaserSheet, 'uScatter'), scatter);
        gl.uniform1f(gl.getUniformLocation(this.pLaserSheet, 'uHdrScale'), this.hdrScale);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dynBuf);
        gl.bufferData(gl.ARRAY_BUFFER, this.toScratch(this.sheetData), gl.STREAM_DRAW);
        const aPos = gl.getAttribLocation(this.pLaserSheet, 'aPos');
        const aCol = gl.getAttribLocation(this.pLaserSheet, 'aColor');
        const aMeta = gl.getAttribLocation(this.pLaserSheet, 'aMeta');
        gl.enableVertexAttribArray(aPos);
        gl.enableVertexAttribArray(aCol);
        gl.enableVertexAttribArray(aMeta);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 28, 0);
        gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 28, 8);
        gl.vertexAttribPointer(aMeta, 2, gl.FLOAT, false, 28, 20);
        gl.drawArrays(gl.TRIANGLES, 0, this.sheetData.length / 7);
        gl.disableVertexAttribArray(aPos);
        gl.disableVertexAttribArray(aCol);
        gl.disableVertexAttribArray(aMeta);
    }
    bindFullscreenQuad(prog) {
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
        const aPos = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    }
    render(t, scene, rigs, env) {
        this.resize();
        const gl = this.gl;
        const isV1 = env.renderMode === 'v1';
        const whiteOnly = Boolean(env.whiteOnly);
        // Transition fluide entre Vue de face (0) et Vue de biais (1)
        const targetBias = env.cameraAngle === 'biais' ? 1 : 0;
        this.biasCur += (targetBias - this.biasCur) * 0.14;
        if (Math.abs(targetBias - this.biasCur) < 0.002)
            this.biasCur = targetBias;
        const bias = this.biasCur;
        const scatter = lerp(1.0, 1.28, bias); // diffusion vers l'avant accentuée de biais
        // Mise à jour décor si scène ou angle changé
        const bgKey = `${scene.id}_${Math.round(bias * 200)}`;
        if (this.bgKey !== bgKey) {
            this.bgKey = bgKey;
            drawRoomArchitecture(this.bgCtx, scene, bias);
            gl.bindTexture(gl.TEXTURE_2D, this.bgTex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.bgCanvas);
        }
        // Mise à jour silhouettes + boîtiers de projecteurs (~30 Hz, fluide et économique sur tablette)
        if (Math.abs(t - this.lastSilUpdate) > 0.03 || this.lastSilUpdate < 0 || Math.abs(targetBias - bias) > 0.01) {
            this.lastSilUpdate = t;
            drawSilhouetteTexture(this.silCtx, scene, rigs, t, bias);
            gl.bindTexture(gl.TEXTURE_2D, this.silTex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.silCanvas);
        }
        // ─── PASSE 1 : CHAMP DE BRUME VOLUMÉTRIQUE 3D ───
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.hazeFBO.fb);
        gl.viewport(0, 0, this.hazeFBO.w, this.hazeFBO.h);
        gl.disable(gl.BLEND);
        gl.useProgram(this.pHaze);
        this.bindFullscreenQuad(this.pHaze);
        gl.uniform1f(gl.getUniformLocation(this.pHaze, 'uTime'), t);
        gl.uniform1f(gl.getUniformLocation(this.pHaze, 'uHaze'), env.haze);
        gl.uniform1f(gl.getUniformLocation(this.pHaze, 'uTurbulence'), env.turbulence);
        gl.uniform1f(gl.getUniformLocation(this.pHaze, 'uPlumePulse'), env.plumePulse);
        gl.uniform1f(gl.getUniformLocation(this.pHaze, 'uGapMode'), env.gapMode);
        gl.uniform1f(gl.getUniformLocation(this.pHaze, 'uClub'), scene.kind === 'club' ? 1 : 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        const pools = [];
        const beams = [];
        this.sheetData.length = 0;
        this.surfLineData.length = 0;
        this.airLineData.length = 0;
        const pushPool = (x, y, z, radPx, ryScale, col, lum, soft, gobo = 0, rot = 0) => {
            if (lum <= 0.002)
                return;
            const [px, py, sc] = projectPoint(x, y, z, bias);
            pools.push({
                cx: px / W, cy: py / H,
                rx: (radPx * sc) / W, ry: (radPx * ryScale * sc) / H,
                col, lum, soft, gobo, rot,
            });
        };
        const pushBeam = (sx, sy, sz, tx, ty, tz, w0Px, w1Px, col, lum, soft, gobo = 0, rot = 0) => {
            if (lum <= 0.002)
                return;
            const [psx, psy, s0] = projectPoint(sx, sy, sz, bias);
            const [ptx, pty, s1] = projectPoint(tx, ty, tz, bias);
            const lenPx = Math.hypot(ptx - psx, pty - psy);
            beams.push({
                sx: psx / W, sy: psy / H, tx: ptx / W, ty: pty / H,
                w0: (w0Px * s0) / W, w1: (w1Px * s1) / W,
                col, lum, soft, gobo, rot,
                depth: clamp((sz + tz) * 0.5, 0, 1),
                lenNorm: lenPx / W,
            });
        };
        for (const rig of (env.blackout ? [] : rigs)) {
            const prof = PROFILE_MAP[rig.profileId];
            if (!prof)
                continue;
            const p = rig.p;
            const g = gate(prof, p, t, env);
            const I = clamp(p.dim * prof.lumen * g, 0, 1.35);
            if (I <= 0.002)
                continue;
            const col = rigColor(prof, p, whiteOnly);
            let pan = p.pan;
            const tilt = p.tilt;
            if (prof.kind === 'mirror')
                pan += Math.sin(t * (1.2 + p.speed * 8.5)) * p.scan * 0.5;
            const tx = clamp(rig.aimX + pan * scene.spreadX, 20, W - 20);
            const ty = clamp(rig.aimY + tilt * scene.spreadY, 30, H - 10);
            const tz = clamp(rig.aimZ + tilt * 0.32, 0.04, 0.94);
            const L = Math.hypot(tx - rig.x, ty - rig.y) || 1;
            const deg = lerp(prof.narrow, prof.wide, p.zoom);
            const irisF = 0.28 + 0.72 * p.iris;
            const hw = Math.max(3, L * Math.tan((deg * Math.PI) / 360) * irisF + p.frost * 26);
            const soft = clamp(prof.soft + p.frost * 0.45, 0.02, 1);
            const rot = p.goboRot * TAU * 0.5 + (Math.abs(p.goboRot) > 0.02 ? t * p.goboRot * 1.4 : 0);
            // Lueur de la lentille du projecteur
            const [lsx, lsy, lsc] = projectPoint(rig.x, rig.y, rig.z, bias);
            if (prof.kind !== 'uv' && prof.kind !== 'ball') {
                this.pushDot(this.airLineData, lsx, lsy, (8 + 10 * I) * lsc, col, I * 1.2);
            }
            switch (prof.kind) {
                case 'laser': {
                    const cm = Math.round(p.colorMode);
                    const isTextMode = rig.laserMode === 'text';
                    const segs = isTextMode
                        ? sampleLaserTextSegments(rig.laserText ?? 'LUMIÈRE ✨', rig.laserTextSize ?? 1.0, t, p.speed, p.direction, p.evolution, p.persistence, cm === 4)
                        : sampleLaserSegments(p.pattern, t, p.speed, p.direction, p.evolution, p.persistence);
                    const halfX = isTextMode ? (240 + p.scan * 440) : (140 + p.scan * 420);
                    const halfY = isTextMode ? (135 + p.scan * 215) : (90 + p.scan * 220);
                    const targetZ = 0.06; // le dessin / message se projette sur le mur de fond, les rayons traversent la brume !
                    const [psx, psy] = projectPoint(rig.x, rig.y, rig.z, bias);
                    const midDepth = clamp((rig.z + targetZ) * 0.5, 0, 1);
                    // Optimisation mobile GPU : garde 100 % des traits projetés nets, mais échantillonne les nappes
                    // volumétriques quand un long message multi-emojis dépasse 150 segments (évite la sur-accumulation).
                    const sheetStep = segs.length > 300 ? 3 : segs.length > 150 ? 2 : 1;
                    const lineW = isTextMode ? (bias > 0.3 ? 3.1 : 2.8) : 3.6;
                    const surfGain = isTextMode ? 1.72 : 1.45;
                    const sheetBase = isTextMode
                        ? (sheetStep === 1 ? 0.44 : sheetStep === 2 ? 0.52 : 0.58)
                        : (segs.length <= 28 ? 0.92 : 0.6);
                    for (let i = 0; i < segs.length; i++) {
                        const sg = segs[i];
                        const wx0 = tx + sg.x0 * halfX;
                        const wy0 = ty + sg.y0 * halfY;
                        const wx1 = tx + sg.x1 * halfX;
                        const wy1 = ty + sg.y1 * halfY;
                        const [p0x, p0y] = projectPoint(wx0, wy0, targetZ, bias);
                        const [p1x, p1y] = projectPoint(wx1, wy1, targetZ, bias);
                        // Couleur laser : 0 mono, 1 bicolore, 2 spectre RGB, 3 blanc pur, 4 couleurs d'origine (drapeaux/emojis/teints)
                        let lc = col;
                        if (!whiteOnly) {
                            if (cm === 1)
                                lc = pixColor(p.hue + (sg.colorT > 0.5 ? 140 : 0), p.sat);
                            else if (cm === 2)
                                lc = pixColor(p.hue + sg.colorT * 360 + t * 25, 1);
                            else if (cm === 3)
                                lc = [0.95, 0.98, 1.0];
                            else if (cm === 4 && sg.rgbOverride)
                                lc = [sg.rgbOverride[0], sg.rgbOverride[1], sg.rgbOverride[2]];
                        }
                        const segLum = I * sg.intensity;
                        // 1. Tracé laser net projeté sur le fond de salle (blanking propre entre traits disjoints)
                        this.pushLine(this.surfLineData, p0x, p0y, p1x, p1y, lineW, lc, segLum * surfGain);
                        if (sg.cornerBoost > 0.09) {
                            this.pushDot(this.surfLineData, p1x, p1y, isTextMode ? 3.8 : 5.2, lc, segLum * (0.85 + sg.cornerBoost));
                        }
                        // 2. Nappe laser volumétrique dans l'air (100 % modulée par les volutes et trouées de la brume 3D)
                        if (i % sheetStep === 0) {
                            this.pushSheetTri(psx, psy, p0x, p0y, p1x, p1y, lc, segLum * sheetBase, midDepth);
                        }
                    }
                    break;
                }
                case 'mirror': {
                    pushPool(tx, ty, tz, 34, 0.42, col, I * 1.2, 0.1);
                    pushBeam(rig.x, rig.y, rig.z, tx, ty, tz, 6, 12, col, I * 1.5, 0.05);
                    break;
                }
                case 'roller': {
                    const n = 1 + Math.round(p.roll * 4);
                    const sway = Math.sin(t * (0.8 + p.speed * 3.5)) * 110;
                    for (let k = 0; k < n; k++) {
                        const ex = clamp(tx + (k - (n - 1) / 2) * 115 + sway * 0.4, 20, W - 20);
                        pushPool(ex, ty, tz, 46, 0.36, col, I * 0.9, 0.28);
                        pushBeam(rig.x, rig.y, rig.z, ex, ty, tz, 7, 16, col, I * 1.15, 0.08);
                    }
                    break;
                }
                case 'strobe': {
                    const flashCap = 0.25 + 0.75 * env.flashLimit;
                    pushPool(W * 0.5, H * 0.5, 0.45, 950, 0.7, col, I * 0.55 * flashCap, 1);
                    pushBeam(rig.x, rig.y, rig.z, W * 0.5, H * 0.65, 0.55, 22, 520, col, I * 0.85 * flashCap, 0.85);
                    break;
                }
                case 'blinder': {
                    const flashCap = 0.3 + 0.7 * env.flashLimit;
                    pushPool(tx, ty, tz, 520, 0.5, col, I * 0.78 * flashCap, 0.95);
                    pushBeam(rig.x, rig.y, rig.z, tx, ty, tz, 26, 400, col, I * 0.82 * flashCap, 0.88);
                    break;
                }
                case 'uv': {
                    pushPool(W * 0.5, H * 0.56, 0.5, 1050, 0.72, col, I * 0.5, 1);
                    for (const f of scene.figures) {
                        const flick = 0.65 + 0.35 * Math.sin(t * 7 + f.phase * 6);
                        const [fx, fy, sc] = projectPoint(f.x, f.y - 135 * f.s, f.z, bias);
                        this.pushDot(this.surfLineData, fx, fy, 4.2 * f.s * sc, [0.92, 0.9, 1.0], I * 1.1 * flick);
                    }
                    break;
                }
                case 'ball': {
                    const a = t * (0.25 + p.speed * 2.2);
                    const [bx, by, bsc] = projectPoint(rig.x, rig.y, rig.z, bias);
                    this.pushDot(this.airLineData, bx, by, 16 * bsc, [0.85, 0.88, 1], 0.85 * I);
                    for (let i = 0; i < 120; i++) {
                        const ph = i * 2.399963;
                        const wx = W * 0.5 + Math.sin(ph + a * 0.7) * W * 0.46 * (0.55 + 0.45 * Math.sin(i * 0.37 + a * 0.33));
                        const wy = H * 0.5 + Math.cos(ph * 1.3 + a * 0.5) * H * 0.42 * (0.5 + 0.5 * Math.cos(i * 0.21 - a * 0.27));
                        const tw = Math.max(0, Math.sin(a * 5.5 + i * 1.7));
                        if (tw < 0.2)
                            continue;
                        const [px, py] = projectPoint(wx, wy, (i % 5) * 0.2, bias);
                        this.pushDot(this.surfLineData, px, py, 3.6 + tw * 3.0, col, I * 1.25 * tw * tw);
                    }
                    break;
                }
                case 'multibeam': {
                    const K = 12;
                    for (let k = 0; k < K; k++) {
                        const ang = Math.PI * (0.14 + (0.72 * k) / (K - 1)) +
                            Math.sin(t * (0.45 + p.speed * 1.6) + k * 0.5) * 0.34 + p.pan * 0.6;
                        const s2 = Math.max(0.22, Math.sin(ang));
                        const d = Math.min(1150, (H - 70 - rig.y) / s2);
                        const hx = clamp(rig.x + Math.cos(ang) * d, 20, W - 20);
                        const hy = clamp(rig.y + Math.sin(ang) * d, 40, H - 20);
                        pushPool(hx, hy, 0.55, 24, 0.42, col, I * 0.9, 0.14);
                        pushBeam(rig.x, rig.y, rig.z, hx, hy, 0.55, 5, 11, col, I * 1.0, 0.08);
                    }
                    break;
                }
                case 'matrix': {
                    const [cols, rows] = prof.pixels ?? [8, 4];
                    const n = cols * rows;
                    for (let r = 0; r < rows; r++) {
                        for (let c = 0; c < cols; c++) {
                            const i = r * cols + c;
                            const ps = pixelState(p, i, n, t);
                            if (ps.v <= 0.02)
                                continue;
                            const cc = whiteOnly ? col : pixColor(ps.hue, p.sat);
                            const px = rig.x + (c - (cols - 1) / 2) * 32;
                            const py = rig.y + r * 28;
                            const [sx, sy, sc] = projectPoint(px, py, rig.z, bias);
                            this.pushDot(this.airLineData, sx, sy, 11 * sc, cc, I * ps.v * 1.25);
                            if (r === rows - 1) {
                                const fx = rig.aimX + (c - (cols - 1) / 2) * 85;
                                pushPool(fx, scene.floorY + 75, 0.55, 76, 0.42, cc, I * ps.v * 0.55, 0.78);
                            }
                        }
                    }
                    break;
                }
                case 'bar':
                case 'strip': {
                    const n = prof.pixels?.[0] ?? 6;
                    for (let c = 0; c < n; c++) {
                        const ps = pixelState(p, c, n, t);
                        if (ps.v <= 0.02)
                            continue;
                        const cc = whiteOnly ? col : pixColor(ps.hue, p.sat);
                        const cx = rig.x + (n > 1 ? (c - (n - 1) / 2) * (290 / (n - 1)) : 0);
                        const tcx = clamp(tx + (c - (n - 1) / 2) * 70, 20, W - 20);
                        const [sx, sy, sc] = projectPoint(cx, rig.y, rig.z, bias);
                        this.pushDot(this.airLineData, sx, sy, 7 * sc, cc, I * ps.v * 1.2);
                        pushPool(tcx, ty, tz, 90, 0.42, cc, I * ps.v * 0.65, 0.72);
                        pushBeam(cx, rig.y, rig.z, tcx, ty, tz, 8, 38, cc, I * ps.v * 0.58, 0.7);
                    }
                    break;
                }
                case 'tube': {
                    const n = prof.pixels?.[1] ?? 8;
                    for (let c = 0; c < n; c++) {
                        const ps = pixelState(p, c, n, t);
                        if (ps.v <= 0.02)
                            continue;
                        const cc = whiteOnly ? col : pixColor(ps.hue, p.sat);
                        const cy = rig.y + c * 22;
                        const side = c % 2 ? 1 : -1;
                        const tcx = clamp(rig.x + side * 155, 20, W - 20);
                        const [sx, sy, sc] = projectPoint(rig.x, cy, rig.z, bias);
                        this.pushDot(this.airLineData, sx, sy, 8 * sc, cc, I * ps.v * 1.3);
                        pushPool(tcx, clamp(ty + c * 10, 40, H - 10), tz, 76, 0.44, cc, I * ps.v * 0.55, 0.75);
                        pushBeam(rig.x, cy, rig.z, tcx, clamp(ty + c * 10, 40, H - 10), tz, 8, 28, cc, I * ps.v * 0.5, 0.72);
                    }
                    break;
                }
                default: {
                    // Projecteurs classiques & motorisés : Beam, Wash, Découpe, Fresnel, PC, Spot, Profile, Hybride, Cyc, Flood, PAR
                    if (prof.kind === 'cyc') {
                        pushPool(tx, scene.wallY * 0.72, 0.05, 420, 0.52, col, I * 0.68, 0.94);
                        pushBeam(rig.x, rig.y, rig.z, tx, scene.wallY * 0.72, 0.05, 30, 210, col, I * 0.35, 0.95);
                        break;
                    }
                    // Conservation d'énergie optique : un faisceau serré concentre sa luminance, un wash large la dilue
                    const conc = clamp(95 / Math.max(18, hw), 0.36, 2.25);
                    const hasGobo = p.gobo >= 0.5 && prof.gobos > 0;
                    const goboId = hasGobo ? Math.min(prof.gobos, Math.round(p.gobo)) : 0;
                    const prismCount = prof.prism && p.prism >= 0.5 ? (p.prism >= 1.5 ? 5 : 3) : 1;
                    // Détermine si le faisceau frappe le mur (aspect ~0.85) ou le sol (aspect ~0.42 en perspective)
                    const onWall = ty < scene.wallY + 12;
                    const poolAspect = onWall ? 0.88 : 0.42;
                    for (let k = 0; k < prismCount; k++) {
                        const spread = prismCount === 1 ? 0 : (k - (prismCount - 1) / 2) * Math.max(36, hw * 1.45);
                        const px = clamp(tx + spread, 20, W - 20);
                        const py = prismCount === 1 ? ty : clamp(ty + Math.abs(k - (prismCount - 1) / 2) * 18, 30, H - 10);
                        const splitEnergy = prismCount === 1 ? 1 : 0.62;
                        // 1. Projection sur la surface (sol / mur de fond) avec gobo synchronisé
                        const poolRad = hw * (1.02 + soft * 0.35);
                        const poolLum = I * splitEnergy * clamp(conc * 0.75, 0.45, 1.45) * (hasGobo ? 1.15 : 0.92);
                        pushPool(px, py, tz, poolRad, poolAspect, col, poolLum, soft, goboId, rot);
                        // 2. Cône volumétrique dans l'air avec stries de gobo synchronisées
                        const lensW = prof.kind === 'beam' ? 9 : prof.kind === 'wash' || prof.kind === 'fresnel' ? 22 : 14;
                        const beamLum = I * splitEnergy * conc * (prof.kind === 'flood' ? 0.28 : 0.92);
                        pushBeam(rig.x, rig.y, rig.z, px, py, tz, lensW, Math.max(lensW + 3, hw * 1.04), col, beamLum, soft, goboId, rot);
                        // Pour l'hybride, cœur de beam supplémentaire
                        if (prof.kind === 'hybrid') {
                            pushBeam(rig.x, rig.y, rig.z, px, py, tz, 7, Math.max(10, hw * 0.28), col, I * 0.9, 0.08, goboId, rot);
                        }
                    }
                    break;
                }
            }
        }
        // ─── PASSE 2 : COUCHES SURFACES (PROJECTIONS AU SOL / MUR + TRACÉS LASER) ───
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.surfFBO.fb);
        gl.viewport(0, 0, this.surfFBO.w, this.surfFBO.h);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        if (pools.length > 0) {
            gl.useProgram(this.pPool);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
            const aLocal = gl.getAttribLocation(this.pPool, 'aLocal');
            gl.enableVertexAttribArray(aLocal);
            gl.vertexAttribPointer(aLocal, 2, gl.FLOAT, false, 0, 0);
            const uCenter = gl.getUniformLocation(this.pPool, 'uCenter');
            const uRadius = gl.getUniformLocation(this.pPool, 'uRadius');
            const uColor = gl.getUniformLocation(this.pPool, 'uColor');
            const uInt = gl.getUniformLocation(this.pPool, 'uIntensity');
            const uSoft = gl.getUniformLocation(this.pPool, 'uSoft');
            const uGobo = gl.getUniformLocation(this.pPool, 'uGobo');
            const uRot = gl.getUniformLocation(this.pPool, 'uGoboRot');
            gl.uniform1f(gl.getUniformLocation(this.pPool, 'uHdrScale'), this.hdrScale);
            for (const pl of pools) {
                gl.uniform2f(uCenter, pl.cx, pl.cy);
                gl.uniform2f(uRadius, pl.rx, pl.ry);
                gl.uniform3f(uColor, pl.col[0], pl.col[1], pl.col[2]);
                gl.uniform1f(uInt, pl.lum);
                gl.uniform1f(uSoft, pl.soft);
                gl.uniform1f(uGobo, pl.gobo);
                gl.uniform1f(uRot, pl.rot);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
            gl.disableVertexAttribArray(aLocal);
        }
        this.drawLineBatch(this.surfLineData);
        // ─── PASSE 3 : COUCHES VOLUMÉTRIQUES (FAISCEAUX + NAPPES LASER DANS LA BRUME 3D) ───
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.volFBO.fb);
        gl.viewport(0, 0, this.volFBO.w, this.volFBO.h);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        if (beams.length > 0) {
            gl.useProgram(this.pBeam);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.hazeFBO.tex);
            gl.uniform1i(gl.getUniformLocation(this.pBeam, 'uHazeTex'), 0);
            gl.uniform2f(gl.getUniformLocation(this.pBeam, 'uAspect'), 1.0, H / W);
            gl.uniform1f(gl.getUniformLocation(this.pBeam, 'uScatter'), scatter);
            gl.uniform1f(gl.getUniformLocation(this.pBeam, 'uLegacyV1'), isV1 ? 1.0 : 0.0);
            gl.uniform1f(gl.getUniformLocation(this.pBeam, 'uHdrScale'), this.hdrScale);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.beamBuf);
            const aCorner = gl.getAttribLocation(this.pBeam, 'aCorner');
            gl.enableVertexAttribArray(aCorner);
            gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0);
            const uSrc = gl.getUniformLocation(this.pBeam, 'uSrc');
            const uDst = gl.getUniformLocation(this.pBeam, 'uDst');
            const uW0 = gl.getUniformLocation(this.pBeam, 'uW0');
            const uW1 = gl.getUniformLocation(this.pBeam, 'uW1');
            const uCol = gl.getUniformLocation(this.pBeam, 'uColor');
            const uInt = gl.getUniformLocation(this.pBeam, 'uIntensity');
            const uSoft = gl.getUniformLocation(this.pBeam, 'uSoft');
            const uGobo = gl.getUniformLocation(this.pBeam, 'uGobo');
            const uRot = gl.getUniformLocation(this.pBeam, 'uGoboRot');
            const uDepth = gl.getUniformLocation(this.pBeam, 'uDepth');
            const uLen = gl.getUniformLocation(this.pBeam, 'uLength');
            for (const bm of beams) {
                gl.uniform2f(uSrc, bm.sx, bm.sy);
                gl.uniform2f(uDst, bm.tx, bm.ty);
                gl.uniform1f(uW0, bm.w0);
                gl.uniform1f(uW1, bm.w1);
                gl.uniform3f(uCol, bm.col[0], bm.col[1], bm.col[2]);
                gl.uniform1f(uInt, bm.lum);
                gl.uniform1f(uSoft, bm.soft);
                gl.uniform1f(uGobo, bm.gobo);
                gl.uniform1f(uRot, bm.rot);
                gl.uniform1f(uDepth, bm.depth);
                gl.uniform1f(uLen, bm.lenNorm);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
            gl.disableVertexAttribArray(aCorner);
        }
        this.drawSheetBatch(scatter);
        this.drawLineBatch(this.airLineData);
        // ─── PASSE 4 : BLOOM OPTIQUE SÉPARABLE (QUART DE RÉSOLUTION) ───
        gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fb);
        gl.viewport(0, 0, this.bloomA.w, this.bloomA.h);
        gl.useProgram(this.pExtract);
        this.bindFullscreenQuad(this.pExtract);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.surfFBO.tex);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.volFBO.tex);
        gl.uniform1i(gl.getUniformLocation(this.pExtract, 'uSurf'), 0);
        gl.uniform1i(gl.getUniformLocation(this.pExtract, 'uVol'), 1);
        gl.uniform1f(gl.getUniformLocation(this.pExtract, 'uInvHdr'), 1.0 / this.hdrScale);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        // Flou horizontal -> bloomB
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fb);
        gl.useProgram(this.pBlur);
        this.bindFullscreenQuad(this.pBlur);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
        gl.uniform1i(gl.getUniformLocation(this.pBlur, 'uTex'), 0);
        gl.uniform2f(gl.getUniformLocation(this.pBlur, 'uStep'), 1.5 / this.bloomA.w, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        // Flou vertical -> bloomA
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fb);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
        gl.uniform2f(gl.getUniformLocation(this.pBlur, 'uStep'), 0, 1.5 / this.bloomA.h);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        // ─── PASSE 5 : COMPOSITION FILMIQUE ACES À L'ÉCRAN (AVEC LETTERBOX PROPRE 16:9) ───
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.cw, this.ch);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        const scale = Math.min(this.cw / W, this.ch / H);
        const vw = Math.round(W * scale);
        const vh = Math.round(H * scale);
        const vx = Math.round((this.cw - vw) * 0.5);
        const vy = Math.round((this.ch - vh) * 0.5);
        gl.viewport(vx, vy, vw, vh);
        gl.useProgram(this.pComp);
        this.bindFullscreenQuad(this.pComp);
        const binds = [
            ['uBgTex', this.bgTex, 0],
            ['uSilTex', this.silTex, 1],
            ['uSurfTex', this.surfFBO.tex, 2],
            ['uVolTex', this.volFBO.tex, 3],
            ['uBloomTex', this.bloomA.tex, 4],
            ['uHazeTex', this.hazeFBO.tex, 5],
        ];
        for (const [name, tex, unit] of binds) {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.uniform1i(gl.getUniformLocation(this.pComp, name), unit);
        }
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uInvHdr'), 1.0 / this.hdrScale);
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uExposure'), 1.08);
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uFlashLimit'), env.flashLimit);
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uHaze'), env.haze);
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uTime'), t);
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uLegacyV1'), isV1 ? 1.0 : 0.0);
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uReflectY'), 1.0 - scene.wallY / H);
        gl.uniform1f(gl.getUniformLocation(this.pComp, 'uReflectAmt'), scene.kind === 'club' ? 0.34 : 0.22);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    dispose() {
        const gl = this.gl;
        [this.hazeFBO, this.surfFBO, this.volFBO, this.bloomA, this.bloomB].forEach((f) => {
            gl.deleteFramebuffer(f.fb);
            gl.deleteTexture(f.tex);
        });
        gl.deleteTexture(this.bgTex);
        gl.deleteTexture(this.silTex);
        gl.deleteBuffer(this.quadBuf);
        gl.deleteBuffer(this.beamBuf);
        gl.deleteBuffer(this.dynBuf);
    }
}

return {
  WebGLStageRenderer,
  preparerVolume,
};
});

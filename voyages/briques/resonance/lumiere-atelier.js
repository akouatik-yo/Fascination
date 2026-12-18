/* Lumière — Espace Atelier : plateau, inspecteur, composition de rangées.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('atelier', function (interne) {
const { h, Fragment } = preact;
const { useState, useEffect, useRef } = preactHooks;
const { ChevronDown, Copy, Crosshair, Layers3, MousePointer2, Pencil, Plus, RotateCcw, Shapes, Trash2, Type, X, Aperture, Camera, Check, ChevronLeft, ChevronRight, Disc3, FolderOpen, Guitar, List, Maximize, Minimize, Pause, Play, Redo2, Save, Sun, Undo2, Wind } = interne.icones;
const { CT, GOBO_NAMES, LASER_COLOR_MODES, LASER_DIRECTIONS, makeParams, PROFILE_MAP, colorOf, pad, shortName, supportsColor, fixture, clamp, group, nextLabel, ceiling, floor, parseColor, roomName , LIEUX, baseOf, MOUVEMENTS } = interne.modele;
const { LASER_PATTERNS } = interne.lasers;
const { remount, Colors, IconBtn, Message, Modal, Range, Segments, Select, Toggle, resolved, Gear, Viewport } = interne.interface;

// ---------------------------------------------------------------------------
// src/components/Inspector (d'origine) — inspecteur de paramètres d'un appareil
// ---------------------------------------------------------------------------
function Fold({ title, children, initial = false, }) {
    const [open, toggle] = useState(initial);
    return (h("section", { className: "fold" },
        h("button", { type: "button", className: "fold-btn", "aria-expanded": open, onClick: () => toggle(!open) },
            title,
            h(ChevronDown, { size: 16 })),
        open && h("div", { className: "fold-content" }, children)));
}
const titles = {
    speed: 'Vitesse',
    scan: 'Amplitude',
    goboRot: 'Rotation',
    zoom: 'Ouverture',
    frost: 'Diffusion',
    pan: 'Pan',
    tilt: 'Tilt',
    temp: 'Température',
    iris: 'Iris',
    roll: 'Faisceaux',
    strobe: 'Fréquence',
    amount: 'Pixels actifs',
    persistence: 'Persistance',
    evolution: 'Évolution',
    sat: 'Saturation',
};
const movements = Object.entries(MOUVEMENTS); // immobile, vague, cercle, respiration, croisement, synchrone, au tempo
function Parameters({ r, change, strobe, custom = false, }) {
    const prof = PROFILE_MAP[r.profileId];
    const laser = prof.kind === 'laser', text = laser && r.laserMode === 'text';
    const p = r.p;
    const set = (patch, key = '') => change({ p: { ...p, ...patch } }, key);
    const slider = (key, label) => {
        const ctrl = CT[key];
        let unit;
        if (key === 'roll')
            unit = String(1 + Math.round(p.roll * 4));
        if (key === 'zoom')
            unit = (prof.narrow + (prof.wide - prof.narrow) * p.zoom).toFixed(1) + '°';
        if (key === 'temp')
            unit = Math.round(270 + p.temp * (prof.color === 'warm' ? 55 : 530)) * 10 + ' K';
        if (key === 'strobe')
            unit = p.strobe > 0 ? `${(0.6 + p.strobe * 5.2).toFixed(1)} Hz` : 'Fixe';
        return (h(Range, { key: key, label: label || titles[key] || ctrl.label, unit: unit, min: ctrl.min, max: ctrl.max, step: ctrl.step, value: p[key], onChange: (v) => set({ [key]: v }, key) }));
    };
    const select = (key, label, items, min = 0) => (h("label", { key: key, className: "param-select" },
        h("span", null, label),
        h(Select, { label: label, value: p[key], onChange: (s) => set({ [key]: +s }) }, items.map((n, i) => (h("option", { key: n, value: i + min }, n))))));
    const color = supportsColor(prof) && (!laser || p.colorMode !== 3);
    const secondary = prof.controls.filter((k) => !['dim', 'hue', 'sat', 'pan', 'tilt', 'gobo', 'prism', 'pattern', 'strobe'].includes(k));
    return (h(Fragment, null,
        h("div", { className: "inspector-block primary-controls" },
            laser && (h(Segments, { label: "Mode laser", items: [
                    [
                        'text',
                        h(Fragment, null,
                            h(Type, { size: 16 }),
                            "Texte"),
                    ],
                    [
                        'pattern',
                        h(Fragment, null,
                            h(Shapes, { size: 16 }),
                            "Motif"),
                    ],
                ], value: text ? 'text' : 'pattern', onChange: (mode) => change({ laserMode: mode }) })),
            text && h(Message, { value: r.message ?? '', onChange: (v) => change({ message: v }, 'msg') }),
            laser &&
                !text &&
                select('pattern', 'Dessin laser', LASER_PATTERNS.map((n, i) => `${pad(i + 1)} · ${n.name}`)),
            color && h(Colors, { value: colorOf(r), onChange: (s) => set(s, 'color') }),
            slider('dim'),
            laser ? (h(Fragment, null,
                slider('scan', text ? 'Taille' : 'Ouverture'),
                slider('speed', 'Vitesse de tracé'))) : (h(Fragment, null,
                prof.gobos > 0 && select('gobo', 'Gobo', GOBO_NAMES),
                prof.pixels && select('pattern', 'Programme', prof.programs),
                secondary.filter((k) => k !== 'goboRot' || p.gobo > 0).map((k) => slider(k)),
                prof.prism && select('prism', 'Prisme', ['Désactivé', '3 facettes', '5 facettes']),
                prof.strobe &&
                    (strobe ? (slider('strobe')) : (h("p", { className: "hint" }, "Stroboscope verrouillé. L’activation se fait dans les réglages de sécurité.")))))),
        laser && (h(Fold, { title: "Réglages du laser" },
            text && (h("label", { className: "param-select" },
                h("span", null, "Typographie"),
                h(Select, { label: "Typographie", value: r.font ?? 0, onChange: (s) => change({ font: +s }) },
                    h("option", { value: 0 }, "Géométrique"),
                    h("option", { value: 1 }, "Arrondie")))),
            select('direction', 'Sens', [-1, 0, 1].map((n) => LASER_DIRECTIONS[n]), -1),
            select('colorMode', 'Coloration', LASER_COLOR_MODES),
            color && slider('sat'),
            slider('persistence'),
            !text && slider('evolution'))),
        prof.pixels && (h(Fold, { title: "Pixels individuels" },
            h("div", { className: "pixel-grid", style: {
                    gridTemplateColumns: `repeat(${Math.min(prof.pixels[0] === 1 ? 4 : prof.pixels[0], 8)},1fr)`,
                } }, Array.from({ length: prof.pixels[0] * prof.pixels[1] }, (_, i) => {
                const on = r.pixels?.[i] !== false;
                return (h("button", { key: i, type: "button", "aria-label": `Pixel ${i + 1}`, "aria-pressed": on, style: { background: on ? colorOf(r) : '#2b2931' }, onClick: () => {
                        const pixels = r.pixels?.slice() || new Array(prof.pixels[0] * prof.pixels[1]).fill(true);
                        pixels[i] = !on;
                        change({ pixels });
                    } }, i + 1));
            })))),
        (custom || prof.controls.includes('pan')) && (h(Fold, { title: "Orientation et mouvement" },
            slider('pan', 'Horizontal'),
            slider('tilt', 'Vertical'),
            !laser && color && slider('sat'),
            h("label", { className: "param-select" },
                h("span", null, "Mouvement"),
                h(Select, { label: "Mouvement", value: r.motion || 'still', onChange: (v) => change({ motion: v }) }, movements.map(([key, name]) => (h("option", { value: key, key: key }, name))))),
            r.motion && r.motion !== 'still' && (h(Range, { label: "Vitesse du mouvement", value: r.rate ?? 0.35, onChange: (rate) => change({ rate }, 'rate') }))))));
}
function Mount({ r, room, change }) {
    return (h(Segments, { label: "Montage", value: r.mount || 'hang', items: [
            ['hang', 'En hauteur'],
            ['ground', 'Au sol'],
        ], onChange: (v) => change(remount(r, v, room)) }));
}
function GroupSelect({ r, groups, change, onCreate, }) {
    return (h("div", { className: "member-select" },
        h("span", { className: "field-label" }, "Groupe"),
        h("div", { className: "flex gap-2" },
            h(Select, { icon: h(Layers3, { size: 16 }), value: r.groupId || '', label: "Groupe de l’appareil", onChange: (id) => change({ groupId: id }) },
                h("option", { value: "" }, "Sans groupe"),
                groups.map((g) => (h("option", { value: g.id, key: g.id }, g.name)))),
            h(IconBtn, { label: "Créer un groupe", onClick: onCreate, className: "outlined" },
                h(Plus, null)))));
}
function Inspector({ studio: s }) {
    const { rig: r, edit } = s;
    const [rename, setRename] = useState(false);
    if (!r)
        return (h("aside", { className: "inspector empty" },
            h(MousePointer2, { size: 26 }),
            h("h2", null, "Installation vierge"),
            h("p", null, "Choisis un appareil, puis touche la scène pour le placer."),
            h("button", { className: "btn primary", onClick: () => s.setModal('insert') },
                h(Plus, null),
                "Ajouter un appareil")));
    return (h("aside", { className: "inspector", "aria-label": "Inspecteur" },
        h("div", { className: "inspector-head" },
            h("button", { className: "rig-title", onClick: () => setRename(true), title: "Renommer l’appareil" },
                h("span", null, r.label || shortName(r.profileId)),
                h(Pencil, { size: 15 })),
            h(Toggle, { label: "Activer l’appareil", value: r.enabled !== false, onChange: (enabled) => edit({ enabled }) })),
        h("div", { className: "inspector-scroll", key: r.id },
            h(Parameters, { r: r, change: edit, strobe: s.options.strobeOn, custom: true }),
            h("div", { className: "inspector-block mount-block" },
                h(GroupSelect, { r: r, groups: s.look.groups, change: edit, onCreate: () => s.editGroup(undefined, true) }),
                h("span", { className: "field-label" }, "Placement"),
                h(Mount, { r: r, room: s.look.room, change: edit }),
                h("button", { className: 'btn plain full' + (s.guides ? ' highlighted' : ''), onClick: () => s.setGuides(!s.guides) },
                    h(Crosshair, null),
                    s.guides ? 'Masquer les repères' : 'Placer et orienter'),
                h("p", { className: "hint" }, "Faites glisser la source pour la déplacer, ou glisse ailleurs pour viser."))),
        h("div", { className: "inspector-foot" },
            h("button", { className: "subtle", onClick: s.duplicate },
                h(Copy, null),
                " Dupliquer"),
            h("div", { className: "flex gap-1" },
                h(IconBtn, { label: "Réinitialiser les paramètres", onClick: () => edit({ p: makeParams(PROFILE_MAP[r.profileId]), pixels: undefined, motion: 'still' }) },
                    h(RotateCcw, null)),
                h(IconBtn, { label: "Supprimer l’appareil", className: "danger", onClick: s.remove },
                    h(Trash2, null)))),
        rename && (h(Modal, { small: true, title: "Renommer l’appareil", close: () => setRename(false) },
            h("form", { className: "dialog-stack", onSubmit: (e) => {
                    e.preventDefault();
                    const label = String(new FormData(e.currentTarget).get('name')).trim();
                    if (label) {
                        edit({ label });
                        setRename(false);
                    }
                } },
                h("input", { className: "input", "aria-label": "Nom de l’appareil", name: "name", defaultValue: r.label, maxLength: 45, required: true }),
                h("button", { className: "btn primary" }, "Renommer"))))));
}

// ---------------------------------------------------------------------------
// src/components/Arrange (d'origine) — Composer : créer et organiser une rangée
// ---------------------------------------------------------------------------
const palettes = { 'Lagune': ['#124cff', '#02ffe8', '#a47bff'], 'Brasier': ['#ff2a0a', '#ff9815', '#fff5a2'], 'Velours': ['#fd2682', '#a442ed', '#584aff'], 'Crépuscule': ['#ffbb51', '#c47bff', '#243adc'], 'Glacier': ['#fbffff', '#558aff', '#20c1fa'] };
function Arrange({ s, close }) {
    const l = s.look, r = s.rig, [scope, set] = useState('all'), [count, num] = useState(6), [shape, form] = useState('fan'), [mount, pose] = useState('hang'), [model, choose] = useState(r?.profileId === 'laser_sim' ? 'lyre_7r' : r?.profileId || 'lyre_7r'), [snap, grid] = useState(40);
    const setOf = l.rigs.filter(b => scope === 'all' || (scope === 'same' ? b.profileId === r?.profileId : scope === 'one' ? b.id === r?.id : b.groupId === scope)).sort((a, b) => a.x - b.x);
    function change(fn, key = '') { s.change({ rigs: l.rigs.map(b => setOf.includes(b) ? fn(b, setOf.indexOf(b), setOf.length) : b) }, key); }
    function place(b, i, n) {
        const u = n > 1 ? i / (n - 1) : .5, x = 174 + 1252 * u, y = mount === 'hang' ? ceiling(l.room) : floor(l.room);
        return { ...b, x, y, mount, aimX: shape === 'fan' ? 80 + 1440 * u : shape === 'focus' ? 800 : shape === 'cross' ? 1430 - 1260 * u : x, aimY: mount === 'hang' ? floor(l.room) - 20 : ceiling(l.room) + 30, p: { ...b.p, pan: 0, tilt: 0 } };
    }
    function bank() {
        const g = group('Pont ' + (l.groups.length + 1)), rigs = l.rigs.slice();
        for (let j = 0; j < count; j++) {
            let b = fixture({ ...l, rigs }, model, mount);
            rigs.push({ ...place(b, j, count), groupId: g.id, ...(model === 'laser_sim' ? { laserMode: 'pattern', aimY: 375 } : {}), motion: model === 'laser_sim' ? 'still' : 'wave', p: { ...b.p, pattern: model === "laser_sim" ? 4 : b.p.pattern, hue: Math.round(185 + 134 * j / count), sat: .95, dim: .8 } });
        }
        s.change({ rigs, groups: [...l.groups, g] });
        s.setSelected(rigs.at(-1).id);
        set(g.id);
    }
    function mirror() {
        let rigs = l.rigs.slice();
        for (const b of setOf)
            rigs.push({ ...b, id: Math.random().toString(36).slice(2), label: nextLabel(b.profileId, rigs), x: 1600 - b.x, aimX: 1600 - b.aimX, p: { ...b.p, pan: -b.p.pan } });
        s.change({ rigs });
    }
    return h("aside", { className: "inspector" },
        h("div", { className: "inspector-head" },
            h("h2", null, "Composition"),
            h("button", { className: "chip", onClick: close },
                h(X, null),
                "Retour")),
        h("div", { className: "inspector-scroll padpanel" },
            h("h3", null, "Créer une rangée"),
            h("select", { "aria-label": "Modèle de la rangée", value: model, onChange: e => choose(e.target.value) }, Object.values(PROFILE_MAP).map(p => h("option", { key: p.id, value: p.id }, p.name))),
            h("div", { className: "line" },
                h("select", { "aria-label": "Nombre d’appareils", value: count, onChange: e => num(+e.target.value) }, [2, 3, 4, 5, 6, 7, 8, 10, 12, 16].map(n => h("option", { key: n, value: n },
                    n,
                    " sources"))),
                h("select", { value: mount, onChange: e => pose(e.target.value) },
                    h("option", { value: "hang" }, "En hauteur"),
                    h("option", { value: "ground" }, "Au sol"))),
            h("select", { "aria-label": "Disposition", value: shape, onChange: e => form(e.target.value) },
                h("option", { value: "fan" }, "Éventail"),
                h("option", { value: "cross" }, "Croisement"),
                h("option", { value: "focus" }, "Point central"),
                h("option", { value: "line" }, "Parallèle")),
            h("button", { className: "chip hot", onClick: bank }, "+ Poser et grouper"),
            h("h3", null,
                "Agir sur ",
                setOf.length,
                " appareils"),
            h("select", { "aria-label": "Sélection groupée", value: scope, onChange: e => set(e.target.value) },
                h("option", { value: "all" }, "Tous les appareils"),
                h("option", { value: "one" }, "Sélection actuelle"),
                h("option", { value: "same" }, "Même modèle"),
                l.groups.map(g => h("option", { key: g.id, value: g.id }, g.name))),
            h("div", { className: "line" },
                h("button", { className: "chip", onClick: () => change(place) }, "Redisposer"),
                h("button", { className: "chip", disabled: l.rigs.length + setOf.length > 120, onClick: mirror }, "Copie miroir")),
            h("div", { className: "line" },
                h("button", { className: "chip", onClick: () => change(b => ({ ...b, x: clamp(Math.round(b.x / snap) * snap, 25, 1575), y: clamp(Math.round(b.y / snap) * snap, 25, 865) })) }, "Aligner sur grille"),
                h("select", { value: snap, onChange: e => grid(+e.target.value) }, [10, 20, 40, 80].map(n => h("option", { key: n, value: n },
                    n,
                    " px")))),
            h("label", null,
                "Niveau commun",
                h("input", { type: "range", min: "0", max: "1", step: ".01", value: setOf[0]?.p.dim ?? 0, onChange: e => change(b => ({ ...b, p: { ...b.p, dim: +e.target.value } }), 'dimmer') })),
            h("div", { className: "line" }, ['still', 'circle', 'wave', 'cross', 'breathe'].map((m, i) => h("button", { key: m, className: "chip", onClick: () => change(b => ({ ...b, motion: m })) }, ['Fixe', 'Cercle', 'Vague', 'Croix', 'Pouls'][i]))),
            h("h3", null, "Couleurs de scène"),
            Object.entries(palettes).map(([name, cs]) => h("button", { key: name, className: "chip", onClick: () => change((b, j) => ({ ...b, p: { ...b.p, ...parseColor(cs[j % cs.length]) } })) },
                name,
                h("i", { className: "spacer" }),
                cs.map(c => h("i", { style: { background: c, width: 29, height: 15, borderRadius: 5 }, key: c })))),
            h("button", { className: "chip", onClick: () => change((b, i, n) => ({ ...b, p: { ...b.p, hue: Math.round((i / n) * 360), sat: 1 } })) }, "Spectre continu"),
            h("small", null, "La couleur agit sur les modèles RVB. Les flèches de l’atelier annulent ou rétablissent chaque opération.")));
}

// ---------------------------------------------------------------------------
// src/components/Atelier (d'origine) — espace Atelier
// ---------------------------------------------------------------------------
function RoomIcon({ room }) {
    return baseOf(room) === 'club' ? h(Disc3, { size: 17 }) : h(Guitar, { size: 17 });
}
function StageControls({ studio: s, haze, onHaze, aim = false, children, hidePlay = false, }) {
    const face = s.options.cameraAngle === 'face';
    const [hidden, show] = useState(false);
    useEffect(() => {
        if (!s.immersive) {
            show(false);
            return;
        }
        const timer = window.setTimeout(() => show(true), 4200);
        return () => clearTimeout(timer);
    }, [s.immersive]);
    return (h(Fragment, null,
        s.immersive && (h("button", { className: "immersion-surface", onClick: () => show(!hidden), "aria-label": "Afficher ou masquer les commandes" })),
        h("div", { className: 'stage-controls' + (hidden && s.immersive ? ' hide' : '') },
            !hidePlay && (h(IconBtn, { className: "play", label: s.playing ? 'Pause' : 'Lecture', onClick: () => s.setPlaying(!s.playing) }, s.playing ? h(Pause, { fill: "currentColor" }) : h(Play, { fill: "currentColor" }))),
            h("button", { className: "view-btn", title: "Changer de point de vue", onClick: () => s.config({ cameraAngle: face ? 'biais' : 'face' }) },
                h(Camera, null),
                face ? 'Vue de face' : 'Vue de biais',
                h(ChevronDown, { size: 14 })),
            aim && !s.immersive && (h(IconBtn, { active: s.guides, label: "Repères de placement", onClick: () => s.setGuides(!s.guides) },
                h(Crosshair, null))),
            h("span", { className: "spacer" }),
            children,
            h(Range, { label: "Brume", value: haze, icon: h(Wind, null), onChange: onHaze, inline: true, hideValue: true }),
            h(Range, { label: "Éclats", value: s.options.flashLimit, icon: h(Sun, null), inline: true, hideValue: true, onChange: (v) => s.config({ flashLimit: v }) }),
            h(IconBtn, { className: "screen-btn", label: s.immersive ? 'Quitter le plein écran' : 'Plein écran', onClick: s.fullscreen }, s.immersive ? h(Minimize, null) : h(Maximize, null)))));
}
function StageBar({ studio: s }) {
    return (h("div", { className: "editor-bar" },
        h("button", { className: "scene-btn", disabled: !!s.cueEdit, "aria-label": `Mes scènes : ${s.look.name}`, onClick: () => s.setModal('scenes') },
            h(FolderOpen, null),
            h("span", null, s.look.name),
            s.dirty && h("i", null),
            h(ChevronDown, { size: 16 })),
        h(IconBtn, { disabled: !!s.cueEdit, label: "Créer une scène", className: "new-scene-btn", onClick: () => s.setModal('create') },
            h(Plus, null)),
        h("span", { className: "separator" }),
        // le lieu : les sept décors (concert, club, théâtre, plein air, cathédrale, étang, dôme)
        h("label", { className: "kind-btn lieu-choix", title: "Changer de lieu" },
            h(RoomIcon, { room: s.look.room }),
            h("select", { "aria-label": "Lieu", value: LIEUX[s.look.room] ? s.look.room : 'concert', onChange: (e) => s.change({ room: e.target.value }) },
                Object.entries(LIEUX).map(([id, l]) => h("option", { key: id, value: id }, l.nom)))),
        h("span", { className: "spacer" }),
        h(IconBtn, { label: "Annuler", onClick: () => s.undo(), disabled: !s.canUndo },
            h(Undo2, null)),
        h(IconBtn, { label: "Rétablir", onClick: () => s.undo(true), disabled: !s.canRedo },
            h(Redo2, null)),
        h("span", { className: "separator" }),
        s.cueEdit ? h(Fragment, null,
            h(IconBtn, { label: "Abandonner la modification", onClick: () => s.finishCue(false) },
                h(X, null)),
            h("button", { className: "chip hot", onClick: () => s.finishCue(true) }, "Appliquer")) : h("button", { className: "btn plain save-btn", onClick: () => s.setModal('save') },
            h(Save, null),
            h("span", null, "Enregistrer"))));
}
function Bank({ studio: s, arrange, opened }) {
    const [byGroup, groups] = useState(false);
    const list = useRef(null);
    const [scroll, canScroll] = useState([false, true]);
    const measure = () => {
        const el = list.current;
        if (!el)
            return;
        canScroll([el.scrollLeft > 2, el.scrollLeft + el.clientWidth < el.scrollWidth - 3]);
    };
    useEffect(() => {
        measure();
        const box = new ResizeObserver(measure);
        box.observe(list.current);
        return () => box.disconnect();
    }, [byGroup, s.look.rigs.length, s.look.groups.length]);
    useEffect(() => {
        list.current
            ?.querySelector('[aria-current="true"]')
            ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }, [s.selected, byGroup]);
    const turn = (side) => list.current?.scrollBy({ left: side * list.current.clientWidth * 0.75, behavior: 'smooth' });
    const add = () => (byGroup ? s.editGroup() : s.setModal('insert'));
    return (h("section", { className: "bank" },
        h("div", { className: "bank-bar" },
            h("button", { className: 'bank-tab' + (!byGroup ? ' chosen' : ''), onClick: () => groups(false) },
                "Appareils ",
                h("small", null, s.look.rigs.length)),
            h("button", { className: 'bank-tab' + (byGroup ? ' chosen' : ''), onClick: () => groups(true) },
                "Groupes ",
                h("small", null, s.look.groups.length)),
            h("span", { className: "spacer" }),
            h("button", { className: "chip arrange", "aria-pressed": opened, onClick: arrange }, "Composer"),
            !byGroup && (h(IconBtn, { label: "Liste des appareils", onClick: () => s.setModal('rigs') },
                h(List, null))),
            h("button", { className: "btn primary add-btn", onClick: add },
                h(Plus, null),
                "Ajouter",
                h("span", null, byGroup ? ' un groupe' : ' un appareil'))),
        h("div", { className: "filmstrip" },
            scroll[0] && (h(IconBtn, { className: "strip-prev", label: "Faire défiler vers la gauche", onClick: () => turn(-1) },
                h(ChevronLeft, null))),
            h("div", { className: "bank-list", ref: list, onScroll: measure },
                !byGroup &&
                    s.look.rigs.map((r) => (h("button", { key: r.id, className: "device-tile", title: `${r.label} · ${PROFILE_MAP[r.profileId].name}`, "aria-current": r.id === s.selected, onClick: () => {
                            s.setSelected(r.id);
                            s.setPlacing(null);
                        } },
                        h("i", { style: { background: r.enabled === false ? '#575967' : colorOf(r) } }),
                        h(Gear, { profile: r.profileId, color: colorOf(r) }),
                        h("span", null, r.label)))),
                byGroup &&
                    s.look.groups.map((g) => {
                        const rigs = s.look.rigs.filter((r) => r.groupId === g.id);
                        return (h("div", { key: g.id, className: "group-tile" },
                            h("div", { className: "flex items-center justify-between gap-2" },
                                h("button", { onClick: () => s.editGroup(g) },
                                    g.name,
                                    " ",
                                    h("small", null, pad(rigs.length))),
                                h(Toggle, { label: `Activer ${g.name}`, value: g.enabled, onChange: (enabled) => s.change({ groups: s.look.groups.map((i) => (i.id === g.id ? { ...g, enabled } : i)) }) })),
                            h(Range, { label: "Intensité", value: g.level, onChange: (level) => s.change({ groups: s.look.groups.map((i) => (i.id === g.id ? { ...g, level } : i)) }, g.id) })));
                    }),
                h("button", { className: "add-tile", onClick: add, "aria-label": byGroup ? 'Nouveau groupe' : 'Nouvel appareil' },
                    h(Plus, null))),
            scroll[1] && (h(IconBtn, { className: "strip-next", label: "Faire défiler vers la droite", onClick: () => turn(1) },
                h(ChevronRight, null))))));
}
function Atelier({ studio: s }) {
    const [tools, openTools] = useState(false);
    const place = s.placing;
    return (h("main", { className: "workspace atelier" },
        h("section", { className: "stage-column" },
            h(StageBar, { studio: s }),
            h(Viewport, { frame: resolved(s.look, s.options), selected: s.selected, onSelect: s.setSelected, guides: s.guides, move: !s.immersive ? s.move : undefined, place: place ? s.place : undefined, playing: s.playing },
                (s.guides || place) && !s.immersive && (h("div", { className: "stage-tip" },
                    h(MousePointer2, { size: 15 }),
                    place
                        ? 'Touche la scène pour placer l’appareil'
                        : 'Déplace la source ou touche la scène pour viser',
                    h("button", { "aria-label": "Terminer le placement", onClick: () => {
                            s.setGuides(false);
                            s.setPlacing(null);
                        } }, place ? h(X, { size: 17 }) : h(Check, { size: 17 })))),
                h(StageControls, { studio: s, haze: s.look.haze, onHaze: (v) => s.change({ haze: v }, 'haze'), aim: true })),
            h(Bank, { studio: s, opened: tools, arrange: () => openTools(!tools) })),
        place ? (h("aside", { className: "inspector" },
            h("div", { className: "inspector-head" },
                h("h2", null, "Positionner"),
                h(IconBtn, { label: "Annuler le placement", onClick: () => s.setPlacing(null) },
                    h(X, null))),
            h("div", { className: "inspector-scroll dialog-stack" },
                h(Gear, { profile: place.profile }),
                h("h3", null, PROFILE_MAP[place.profile].name),
                h("p", null, "Touche la scène pour choisir la position exacte, ou utilise le placement automatique."),
                h(Segments, { label: "Montage", value: place.mount || 'hang', items: [
                        ['hang', 'En hauteur'],
                        ['ground', 'Au sol'],
                    ], onChange: (mount) => s.setPlacing({ ...place, mount: mount }) }),
                h("button", { className: "btn primary", onClick: () => s.place() },
                    h(Aperture, null),
                    "Placer automatiquement")))) : (tools ? h(Arrange, { s: s, close: () => openTools(false) }) : h(Inspector, { studio: s }))));
}

return {
  RoomIcon,
  Parameters,
  StageControls,
  movements,
  Atelier,
};
});

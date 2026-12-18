/* Lumière — Interface commune : état du studio (hook), composants de base, vue de la scène, guide et crédits.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('interface', function (interne) {
const { h, Fragment } = preact;
const { useEffect, useRef, useState } = preactHooks;
const { blank, clamp, defaults, effective, fixture, floor, group, id, loadProject, nextLabel, storeKey, parseColor, target } = interne.modele;
const { ChevronDown, Check, ChevronLeft, ChevronRight, Search, Smile, X, Crosshair, Move, Download, FileText, Layers3 } = interne.icones;
const { categories, layersOf, repertoire, tokenize } = interne.rendu;
const { display } = interne.affichage;
const notices = interne.donnees.notices;
const { LASER_PATTERNS, LASER_CATEGORY_LABEL } = interne.lasers;

// ---------------------------------------------------------------------------
// src/lib/studio (d'origine) — état du studio (hook useStudio) : projet, sélection, historique, réglages, raccourcis
// ---------------------------------------------------------------------------
const resolved = (look, options) => ({
    room: look.room,
    env: { ...options, haze: look.haze },
    rigs: effective(look),
    quality: options.quality,
});
function useStudio() {
    const [project, setProject] = useState(loadProject);
    const projectRef = useRef(project);
    const [selected, setSelected] = useState(project.draft.rigs[0]?.id || '');
    const [options, setOptions] = useState(defaults);
    const [modal, setModal] = useState(null);
    const [page, setPage] = useState('atelier');
    const [editing, setEditing] = useState('');
    const [placing, setPlacing] = useState(null);
    const [guides, setGuides] = useState(false);
    const [immersive, setImmersive] = useState(false);
    const [muted, setMuted] = useState(false);
    const [playing, setPlaying] = useState(true);
    const [toast, message] = useState('');
    const [storageError, setStorageError] = useState(false);
    const timer = useRef(0);
    const hist = useRef({
        past: [],
        future: [],
        key: '',
        when: 0,
    });
    const [cueEdit, setCueEdit] = useState(null);
    const [returnCue, setReturnCue] = useState('');
    const look = project.draft;
    function enterCue(show, q) {
        const working = { ...q.look, id: id(), name: q.name };
        setCueEdit({ show: show.id, cue: q.id, original: look, selected, history: hist.current });
        hist.current = { past: [], future: [], key: '', when: 0 };
        update({ draft: working });
        setSelected(working.rigs[0]?.id || '');
        navigate('atelier');
        notify('Modifie la lumière puis touche Appliquer');
    }
    function finishCue(commit) {
        if (!cueEdit)
            return;
        const saved = cueEdit, proj = projectRef.current;
        const shows = commit ? proj.shows.map(v => v.id !== saved.show ? v : { ...v, cues: v.cues.map(q => q.id !== saved.cue ? q : { ...q, look: proj.draft }) }) : proj.shows;
        hist.current = saved.history;
        update({ draft: saved.original, shows, showId: saved.show });
        setSelected(saved.selected);
        setReturnCue(saved.cue);
        setCueEdit(null);
        setModal(null);
        setPlacing(null);
        setGuides(false);
        setPage('score');
        notify(commit ? 'Tableau actualisé · scène d’origine préservée' : 'Retour sans modification');
    }
    const rig = look.rigs.find((r) => r.id === selected);
    const dirty = JSON.stringify(project.scenes.find((l) => l.id === look.id)) !== JSON.stringify(look);
    const update = (p) => {
        const next = { ...projectRef.current, ...p };
        projectRef.current = next;
        setProject(next);
    };
    const notify = (text) => {
        clearTimeout(timer.current);
        message(text);
        timer.current = window.setTimeout(() => message(''), 2300);
    };
    const config = (patch) => setOptions((o) => ({ ...o, ...patch }));
    useEffect(() => {
        function persist() {
            try {
                localStorage.setItem(storeKey, JSON.stringify(projectRef.current));
                setStorageError(false);
            }
            catch {
                setStorageError(true);
            }
        }
        const timeout = setTimeout(persist, 170);
        window.addEventListener('pagehide', persist);
        return () => {
            clearTimeout(timeout);
            window.removeEventListener('pagehide', persist);
        };
    }, [project]);
    function remember(key = '') {
        const h = hist.current, now = performance.now();
        if (!key || key !== h.key || now - h.when > 720) {
            h.past.push({ look: projectRef.current.draft, selected });
            if (h.past.length > 70)
                h.past.shift();
        }
        h.key = key;
        h.when = now;
        h.future = [];
    }
    function change(partial, key = '') {
        remember(key);
        update({ draft: { ...projectRef.current.draft, ...partial } });
    }
    function undo(redo = false) {
        const h = hist.current, item = (redo ? h.future : h.past).pop();
        if (!item)
            return;
        (redo ? h.past : h.future).push({ look, selected });
        h.key = '';
        setSelected(item.selected);
        update({ draft: item.look });
        setPlacing(null);
    }
    const edit = (patch, key = '', rid = selected) => {
        const rigs = projectRef.current.draft.rigs;
        change({ rigs: rigs.map((r) => (r.id === rid ? { ...r, ...patch } : r)) }, key ? rid + key : '');
    };
    function move(r, p, aim, token) {
        const original = projectRef.current.draft.rigs.find((item) => item.id === r.id);
        if (original)
            edit(position(original, p, aim), token, r.id);
    }
    function attach(r) {
        change({ rigs: [...projectRef.current.draft.rigs, r] });
        setSelected(r.id);
        setPlacing(null);
        setModal(null);
        setGuides(false);
    }
    function place(point, pending = placing) {
        if (!pending)
            return;
        const { profile, mount, from } = pending;
        const piece = fixture(look, profile, point ? (point.y > 482 ? 'ground' : 'hang') : mount, point?.x, point?.y);
        if (from) {
            const { p, motion, rate, message, font, laserMode, pixels, aimX, aimY } = from;
            Object.assign(piece, { p, motion, rate, message, font, laserMode, pixels, aimX, aimY });
        }
        attach(piece);
        notify(`${piece.label} ajouté`);
    }
    function pick(profile, mount, from) {
        setModal(null);
        setPage('atelier');
        setPlacing({ profile, mount, from });
        setGuides(false);
    }
    function duplicate() {
        if (!rig)
            return;
        const offset = rig.x > 1380 ? -81 : 81;
        const copy = {
            ...rig,
            id: id(),
            label: nextLabel(rig.profileId, look.rigs),
            x: rig.x + offset,
            aimX: clamp(rig.aimX + offset, 80, 1520),
        };
        attach(copy);
        notify(`${copy.label} dupliqué`);
    }
    function remove() {
        const index = look.rigs.findIndex((r) => r.id === selected);
        const rigs = look.rigs.filter((r) => r.id !== selected);
        change({ rigs });
        setSelected(rigs[Math.min(index, rigs.length - 1)]?.id || '');
        notify('Appareil retiré');
    }
    function open(scene) {
        remember();
        update({ draft: scene });
        setSelected(scene.rigs[0]?.id || '');
        setPlacing(null);
        setGuides(false);
        setModal(null);
        setPage('atelier');
        setPlaying(true);
    }
    function create(room, name) {
        open(blank(room, name.trim() || 'Nouvelle scène'));
        setModal(null);
    }
    function save(name, copy = false) {
        const scene = { ...look, name: name.trim() || look.name, id: copy ? id() : look.id };
        const scenes = [...project.scenes];
        const index = scenes.findIndex((item) => item.id === scene.id);
        if (index < 0)
            scenes.push(scene);
        else
            scenes[index] = scene;
        update({ draft: scene, scenes });
        setModal(null);
        notify('Scène enregistrée');
    }
    function deleteScene() {
        const scenes = project.scenes.filter((l) => l.id !== editing);
        if (look.id === editing)
            open(scenes[0] || blank('concert', 'Nouvelle scène'));
        update({ scenes });
        setModal('scenes');
    }
    function editGroup(g, preselect = false) {
        setEditing(g?.id || (preselect ? 'new-selection' : ''));
        setModal('group');
    }
    function saveGroup(name, members, erase = false) {
        const old = look.groups.find((g) => g.id === editing);
        const g = old ? { ...old, name } : group(name);
        const groups = erase
            ? look.groups.filter((i) => i.id !== g.id)
            : old
                ? look.groups.map((i) => (i.id === g.id ? g : i))
                : [...look.groups, g];
        const rigs = look.rigs.map((r) => members.includes(r.id) && !erase
            ? { ...r, groupId: g.id }
            : r.groupId === g.id
                ? { ...r, groupId: '' }
                : r);
        change({ groups, rigs });
        setModal(null);
        notify(erase ? 'Groupe supprimé' : 'Groupe enregistré');
    }
    function load(p) {
        setCueEdit(null);
        setReturnCue("");
        hist.current = { past: [], future: [], key: '', when: 0 };
        update(p);
        setSelected(p.draft.rigs[0]?.id || '');
        setModal(null);
        setPlacing(null);
        setPage('atelier');
        notify('Projet importé');
    }
    function navigate(p) {
        if (cueEdit && p !== 'atelier' && p !== 'laser' && p !== 'catalogue') {
            setPage('atelier');
            notify('Applique le tableau ou annule avec la croix');
            return;
        }
        setModal(null);
        setPage(p);
        setPlacing(null);
        setPlaying(true);
        setGuides(false);
    }
    function fullscreen() {
        if (immersive) {
            setImmersive(false);
            if (document.fullscreenElement)
                void document.exitFullscreen().catch(() => { });
        }
        else {
            setImmersive(true);
            void document.documentElement.requestFullscreen?.().catch(() => { });
        }
    }
    useEffect(() => {
        function exit() {
            if (!document.fullscreenElement)
                setImmersive(false);
        }
        document.addEventListener('fullscreenchange', exit);
        return () => document.removeEventListener('fullscreenchange', exit);
    }, []);
    useEffect(() => {
        function keys(e) {
            if (document.querySelector('dialog[open]') ||
                e.target?.closest('input,select,textarea,[contenteditable]'))
                return;
            if (e.key === 'Escape') {
                if (immersive)
                    fullscreen();
                else if (placing)
                    setPlacing(null);
                else
                    setGuides(false);
            }
            if (page === 'atelier' && !immersive) {
                if (e.key === 'Delete' && rig)
                    remove();
                if (e.ctrlKey || e.metaKey) {
                    const k = e.key.toLowerCase();
                    if (k === 's' || k === 'd' || k === 'z' || k === 'y')
                        e.preventDefault();
                    if (k === 's')
                        setModal('save');
                    if (k === 'd')
                        duplicate();
                    if (k === 'z' || k === 'y')
                        undo(k === 'y' || e.shiftKey);
                }
            }
        }
        window.addEventListener('keydown', keys);
        return () => window.removeEventListener('keydown', keys);
    });
    return {
        project, enterCue, finishCue, cueEdit, returnCue, setReturnCue,
        update,
        look,
        rig,
        options,
        selected,
        setSelected,
        edit,
        change,
        move,
        save,
        open,
        create,
        deleteScene,
        editGroup,
        saveGroup,
        load,
        dirty,
        undo,
        canUndo: hist.current.past.length > 0,
        canRedo: hist.current.future.length > 0,
        duplicate,
        remove,
        page,
        navigate,
        modal,
        setModal,
        editing,
        setEditing,
        placing,
        pick,
        place,
        setPlacing,
        guides,
        setGuides,
        playing,
        setPlaying,
        muted,
        setMuted,
        config,
        immersive,
        fullscreen,
        toast,
        notify,
        storageError,
    };
}
function position(r, p, aim) {
    if (aim)
        return { aimX: Math.round(p.x), aimY: Math.round(p.y), p: { ...r.p, pan: 0, tilt: 0 }, motion: 'still' };
    return {
        x: Math.round(clamp(p.x, 25, 1575)),
        y: Math.round(clamp(p.y, 32, 868)),
        z: p.y > 482 ? 0.63 : 0.42,
        mount: p.y > 482 ? 'ground' : 'hang',
    };
}
function remount(r, mount, room) {
    const laser = r.profileId === 'laser_sim';
    const hang = mount === 'hang';
    const y = hang ? (room === 'concert' ? 171 : 264) : floor(room);
    return { ...position(r, { x: r.x, y }, false), aimY: laser ? r.aimY : hang ? floor(room) : 185 };
}

// ---------------------------------------------------------------------------
// src/components/ui (d'origine) — composants de base : vignettes, boutons, curseurs, choix, fenêtre, recherche d'emojis
// ---------------------------------------------------------------------------
const products = interne.donnees.images.appareils; // vignettes des appareils (lumiere-images.js)
const productIndex = {
    laser_sim: 0,
    lyre_7r: 1,
    lyre_compact: 17,
    moving_wash: 2,
    moving_spot: 9,
    moving_profile: 1,
    hybrid: 9,
    pc1k: 3,
    par64: 14,
    fresnel: 3,
    followspot: 6,
    par_led: 4,
    blacklight: 14,
    multibeam: 13,
    cyc: 16,
    strip: 16,
    bar_led: 5,
    tube_led: 11,
    ellipsoidal: 6,
    mirror_scanner: 15,
    roller_scanner: 15,
    mirror_ball: 8,
    blinder: 7,
    flood: 7,
    strobe: 12,
    pixel_matrix: 10,
};
function Gear({ profile, color }) {
    // une photo propre au profil quand elle existe (images générées pour Voyages), sinon la photo d'origine teintée
    const propre = interne.donnees.images.appareilsParProfil && interne.donnees.images.appareilsParProfil[profile];
    if (propre)
        return h("img", { src: propre, alt: "", draggable: false, className: `gear gear-profil ${profile === 'tube_led' ? 'tube' : ''}` });
    const idx = productIndex[profile] ?? 0;
    const base = [324, 215, 258, 32, 185, 321, 42, 39, 230, 212, 183, 326, 50, 218, 325, 40, 41, 188][idx];
    const tint = color ? parseColor(color) : undefined;
    const rotate = tint ? `hue-rotate(${tint.hue - base}deg) saturate(${tint.sat + 0.1})` : '';
    return (h("img", { src: products[idx], alt: "", draggable: false, className: `gear gear-${idx} ${profile === 'tube_led' ? 'tube' : ''}`, style: { filter: `brightness(1.21) ${rotate}` } }));
}
function IconBtn({ label, children, onClick, active, disabled, className = '' }) {
    return (h("button", { type: "button", className: `icon-btn ${active ? 'active' : ''} ${className}`, "aria-label": label, title: label, "aria-pressed": active, disabled: disabled, onClick: onClick }, children));
}
function Toggle({ label, value, onChange, }) {
    return (h("button", { type: "button", role: "switch", "aria-label": label, title: label, "aria-checked": value, onClick: () => onChange(!value), className: "toggle" },
        h("i", null)));
}
function Range({ label, min = 0, max = 1, step = 0.01, value, onChange, unit, inline = false, icon, hideValue = false, }) {
    const percent = Math.max(0, Math.min(100, ((value - min) * 100) / (max - min)));
    const input = (h("input", { type: "range", min: min, max: max, step: step, value: value, "aria-label": label, style: { '--pos': `${percent}%` }, onChange: (e) => onChange(e.currentTarget.valueAsNumber) }));
    const text = (h("span", { className: "range-name" },
        icon,
        label));
    const output = hideValue ? null : h("output", null, unit ?? `${Math.round(value * 100)} %`);
    return inline ? (h("label", { className: "inline-range" },
        text,
        input,
        output)) : (h("label", { className: "range" },
        h("span", null,
            text,
            output),
        input));
}
function Select({ label, value, onChange, children, className = '', icon, }) {
    return (h("span", { className: `select ${className} ${icon ? 'with-icon' : ''}` },
        icon,
        h("select", { "aria-label": label, value: value, onChange: (e) => onChange(e.target.value) }, children),
        h(ChevronDown, { size: 15 })));
}
function Segments({ items, value, onChange, label, }) {
    return (h("div", { "aria-label": label, role: "group", className: "segments" }, items.map(([v, text]) => (h("button", { type: "button", key: v, "aria-pressed": value === v, onClick: () => onChange(v) }, text)))));
}
function Modal({ title, children, close, wide = false, small = false, }) {
    const ref = useRef(null);
    useEffect(() => {
        const el = ref.current;
        el.showModal();
        return () => el.close();
    }, []);
    return (h("dialog", { "aria-label": title, className: wide ? 'wide' : small ? 'small' : '', ref: ref, onCancel: (e) => {
            e.preventDefault();
            close();
        }, onClick: (e) => {
            if (e.target === e.currentTarget)
                close();
        } },
        h("div", { className: "modal-body" },
            h("div", { className: "modal-head" },
                h("h2", null, title),
                h(IconBtn, { label: "Fermer", onClick: close },
                    h(X, null))),
            children)));
}
function SearchBar({ value, onChange, placeholder, }) {
    return (h("label", { className: "search" },
        h(Search, { size: 17 }),
        h("input", { type: "search", placeholder: placeholder, value: value, onChange: (e) => onChange(e.target.value), "aria-label": placeholder })));
}
const palette = [
    '#ffffff',
    '#ff395e',
    '#ff8a32',
    '#ffde39',
    '#32ec86',
    '#23e6ff',
    '#4874ff',
    '#9b51ff',
    '#ff0099',
];
function Colors({ value, onChange, }) {
    const match = palette.findIndex((v) => v === value ||
        (parseColor(v).hue === parseColor(value).hue && parseColor(v).sat === parseColor(value).sat));
    return (h("div", { className: "color-set" },
        h("div", { className: "field-label" },
            h("span", null, "Couleur"),
            h("label", { className: "hex" },
                value.toUpperCase(),
                h("input", { type: "color", "aria-label": "Code couleur", value: value, onChange: (e) => onChange(parseColor(e.target.value)) }))),
        h("div", { className: "swatches" },
            palette.map((color, i) => (h("button", { type: "button", key: color, title: color, "aria-label": `Couleur ${color}`, "aria-pressed": match === i, onClick: () => onChange(parseColor(color)) },
                h("i", { style: { background: color } }, match === i && (h(Check, { size: 13, color: i === 0 || i === 3 ? '#15151a' : '#fff', strokeWidth: 3 })))))),
            h("label", { className: `custom-swatch ${match === -1 ? 'chosen' : ''}`, title: "Couleur personnalisée" },
                h("i", null),
                h("input", { type: "color", "aria-label": "Couleur personnalisée", value: value, onChange: (e) => onChange(parseColor(e.target.value)) })))));
}
const fold = (s) => s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const d = (a) => 'M' + a.join(' ') + 'Z';
function Emoji({ index }) {
    return (h("svg", { "aria-hidden": "true", viewBox: "0 0 252 252" }, layersOf(index).map((paint, i) => (h("path", { key: i, fill: paint.color, d: paint.lines.map(d).join(' ') })))));
}
function EmojiDialog({ insert, close }) {
    const [query, search] = useState(''), [category, choose] = useState(''), [page, go] = useState(0);
    const words = fold(query).trim().split(/\s+/);
    const ids = repertoire().flatMap(([c, fr, keywords, k], i) => {
        if (category !== '' && String(k) !== category)
            return [];
        const terms = fold(c + ' ' + fr + ' ' + keywords);
        return words.every((word) => terms.includes(word)) ? [i] : [];
    });
    const max = Math.max(1, Math.ceil(ids.length / 48));
    return (h(Modal, { title: "Emojis · Unicode 18.0", close: close },
        h("div", { className: "dialog-stack" },
            h(SearchBar, { placeholder: "Rechercher un emoji…", value: query, onChange: (s) => {
                    search(s);
                    go(0);
                } }),
            h(Select, { label: "Catégorie", value: category, onChange: (s) => {
                    choose(s);
                    go(0);
                } },
                h("option", { value: "" }, "Toutes les catégories"),
                categories.map((c, i) => (h("option", { key: c, value: i }, c)))),
            h("div", { className: "emoji-grid" }, ids.slice(page * 48, page * 48 + 48).map((i) => {
                const [ch, name] = repertoire()[i];
                return (h("button", { key: i, title: name, "aria-label": name, onClick: () => insert(ch) },
                    h(Emoji, { index: i })));
            })),
            ids.length === 0 && h("p", null, "Aucun emoji ne correspond à cette recherche."),
            h("div", { className: "flex items-center gap-2" },
                h("span", { className: "muted mr-auto" },
                    ids.length,
                    " symboles"),
                h(IconBtn, { disabled: !page, label: "Page précédente", onClick: () => go(page - 1) },
                    h(ChevronLeft, null)),
                page + 1,
                " / ",
                max,
                h(IconBtn, { disabled: page + 1 >= max, label: "Page suivante", onClick: () => go(page + 1) },
                    h(ChevronRight, null))))));
}
function Message({ value, onChange }) {
    const field = useRef(null);
    const [picker, setPicker] = useState(false);
    const insert = (char) => {
        const el = field.current;
        const at = el.selectionStart;
        onChange(value.slice(0, at) + char + value.slice(el.selectionEnd));
        setPicker(false);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(at + char.length, at + char.length);
        });
    };
    const tokens = tokenize(value), symbols = tokens.some((t) => t.symbol !== undefined);
    return (h("div", { className: "message-field" },
        h("span", { className: "field-label" }, "Message laser"),
        h("div", { className: 'textarea-wrap' + (symbols ? ' symbols' : '') },
            h("textarea", { ref: field, "aria-label": "Message laser", value: value, spellCheck: false, placeholder: "Écris ton message…", onChange: (e) => onChange(e.currentTarget.value) }),
            symbols && (h("div", { className: "message-print", "aria-hidden": "true" }, tokens.map((token, i) => token.symbol === undefined ? token.text : h(Emoji, { key: i, index: token.symbol })))),
            h(IconBtn, { label: "Insérer un emoji", onClick: () => setPicker(true) },
                h(Smile, { size: 19 }))),
        picker && h(EmojiDialog, { insert: insert, close: () => setPicker(false) })));
}

// ---------------------------------------------------------------------------
// src/components/Viewport (d'origine) — vue de la scène : affichage, manipulation des boîtiers et de la visée
// ---------------------------------------------------------------------------
// Filtre One Euro (2012) sur un point : un doigt lent ne tremble plus, un geste vif n'est pas retardé.
function filtreUnEuro(frequenceMin = 1.6, beta = 0.02) {
    let x = null, y = null, dx = 0, dy = 0, t0 = 0;
    const alpha = (fc, dt) => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    return (px, py, t) => {
        if (x === null) { x = px; y = py; t0 = t; return { x, y }; }
        const dt = Math.max(1e-3, t - t0);
        t0 = t;
        const ad = alpha(1, dt);
        dx += ad * ((px - x) / dt - dx);
        dy += ad * ((py - y) / dt - dy);
        const fc = frequenceMin + beta * Math.hypot(dx, dy);
        const a = alpha(fc, dt);
        x += a * (px - x);
        y += a * (py - y);
        return { x, y };
    };
}
function Viewport(props) {
    const canvas = useRef(null);
    const live = useRef(props);
    live.current = props;
    const screen = useRef(null);
    const lastSelected = useRef(props.selected);
    const [flash, highlight] = useState(false);
    const gesture = useRef(undefined);
    const rendu = useRef(null);
    const [moving, setMoving] = useState(null);
    const { frame, selected, move, place, guides } = props;
    const bias = frame.env.cameraAngle === 'biais';
    const chosen = frame.rigs.find((r) => r.id === selected);
    useEffect(() => {
        if (lastSelected.current === selected)
            return;
        lastSelected.current = selected;
        highlight(true);
        const timer = window.setTimeout(() => highlight(false), 1450);
        return () => window.clearTimeout(timer);
    }, [selected]);
    useEffect(() => {
        const renderer = display(canvas.current, live.current.frame.gpu);
        rendu.current = renderer;
        const box = screen.current;
        const observer = new ResizeObserver(() => {
            box.style.setProperty('--tilt', String(-0.32 / Math.max(1, box.clientWidth)));
            box.style.setProperty('--perspective-shift', String(-0.08 * box.clientWidth));
        });
        observer.observe(box);
        let raf = 0, t = live.current.clockRef?.current ?? 0, before = performance.now(), lastRender = 0, last, key = live.current.sceneKey, changed = performance.now();
        const loop = (now) => {
            const p = live.current;
            const frozen = p.playing === false || p.frame.blackout;
            if (key !== p.sceneKey) {
                t = 0;
                key = p.sceneKey;
            }
            else if (!frozen)
                t += Math.max(0, (now - before) / 1000);
            if (p.clockRef)
                p.clockRef.current = t;
            before = now;
            const gap = p.frame.quality === 'eco' ? 1000 / 27 : 1000 / 61;
            // une image figée est redessinée encore 1,5 s : le rendu (persistance, halo) a besoin de quelques images pour se poser
            if (last !== p)
                changed = now;
            if (!renderer.busy &&
                (last !== p ||
                    ((!frozen || now - changed < 1500) && now - lastRender >= gap - 0.65) ||
                    (!renderer.assetsReady && now - lastRender > 100))) {
                renderer.render(t, p.update?.(t, p.frame) ?? p.frame);
                lastRender = now;
                last = p;
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => {
            observer.disconnect();
            cancelAnimationFrame(raf);
            renderer.close();
        };
    }, []);
    // le cadrage du rendu (lieu, orientation) : logique 1600 × 900 ↔ fraction de l'écran ; sans lui, la scène couvre l'écran
    const cadre = () => (rendu.current && rendu.current.cadre) || null;
    const versEcran = (x, y) => { const c = cadre(); return c ? c.versEcran(x, y) : { u: x / 1600, v: y / 900 }; };
    const point = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        let u = (e.clientX - rect.left) / rect.width, v = (e.clientY - rect.top) / rect.height;
        if (bias) {
            // Inverse of the homogeneous plane transform (centered coordinate system).
            u = (u - 0.42) / (1 + 0.32 * (u - 0.5)) + 0.5;
            v = ((v - 0.5) * (1 - 0.32 * (u - 0.5))) / 1.16 + 0.5;
        }
        const c = cadre(), q = c ? c.depuisEcran(u, v) : { x: u * 1600, y: v * 900 };
        return { x: clamp(q.x, 28, 1572), y: clamp(q.y, 38, 862) };
    };
    const down = (e) => {
        if (e.button !== 0 || !e.isPrimary || (!move && !place))
            return;
        const p = point(e), w = e.currentTarget.clientWidth, hh = e.currentTarget.clientHeight, ep = versEcran(p.x, p.y);
        // distance mesurée à l'écran (en pixels), quel que soit le cadrage
        const dist = (r) => { const er = versEcran(r.x, r.y); return Math.hypot((er.u - ep.u) * w, (er.v - ep.v) * hh); };
        const near = place ? [] : frame.rigs.filter((r) => dist(r) < 23).sort((a, b) => dist(a) - dist(b));
        const hit = near.find((r) => r.id === selected && dist(r) < dist(near[0]) + 4) || near[0];
        if (hit)
            props.onSelect?.(hit.id);
        const src = hit || chosen;
        if (!src && !place)
            return;
        gesture.current = {
            pointer: e.pointerId,
            point: p,
            src,
            aim: !hit,
            token: `ptr${e.timeStamp}`,
            changed: false,
            filtre: filtreUnEuro(),
        };
        e.currentTarget.setPointerCapture(e.pointerId);
    };
    const drag = (e, end = false) => {
        const g = gesture.current;
        if (!g || g.pointer !== e.pointerId)
            return;
        // le doigt filtré (One Euro) pour glisser et viser ; la pose d'un appareil garde le point exact
        const brut = point(e), p = place ? brut : g.filtre(brut.x, brut.y, e.timeStamp / 1000);
        if (place) {
            if (end)
                place(p);
        }
        else if (g.src && move) {
            const { src, aim } = g;
            if (!g.changed && Math.hypot(p.x - g.point.x, p.y - g.point.y) > 5) {
                g.changed = true;
                setMoving(aim ? 'aim' : 'source');
            }
            if (g.changed || (aim && end && guides)) {
                move(src, aim ? p : { x: src.x + p.x - g.point.x, y: src.y + p.y - g.point.y }, aim, g.token);
            }
        }
        if (end) {
            gesture.current = undefined;
            setMoving(null);
        }
    };
    const pos = (v) => { const e = versEcran(v.x, v.y); return { left: `${e.u * 100}%`, top: `${e.v * 100}%` }; };
    return (h("div", { className: 'viewport' + (frame.blackout ? ' blackout-frame' : '') },
        h("div", { ref: screen, className: 'screen' + (place ? ' placing' : move ? ' editable' : ''), onPointerDown: down, onPointerMove: (e) => drag(e), onPointerCancel: () => {
                gesture.current = undefined;
                setMoving(null);
            }, onPointerUp: (e) => drag(e, true), onClick: props.onTap },
            h("div", { className: 'plane' + (bias ? ' angled' : '') },
                h("div", { ref: canvas, className: `paint ${frame.room}` }),
                chosen && move && flash && !guides && !moving && !place && (h("span", { key: chosen.id, className: "selected-focus", style: pos(chosen) })),
                move && !place && (guides || moving) && (h("div", { className: "guides" },
                    guides && frame.rigs.map((r) => r.id !== chosen?.id && h("i", { key: r.id, style: pos(r) })),
                    chosen && (h(Fragment, null,
                        h("svg", { viewBox: "0 0 1600 900", preserveAspectRatio: "none" },
                            h("path", { d: `M${chosen.x} ${chosen.y}L${target(chosen).x} ${target(chosen).y}`, stroke: "#fff", opacity: ".48", strokeWidth: 2, strokeDasharray: "7 8" })),
                        h("span", { style: pos(chosen) },
                            h(Move, { size: 19 })),
                        h("span", { style: pos(target(chosen)) },
                            h(Crosshair, { size: 19 })))))))),
        props.children));
}

// ---------------------------------------------------------------------------
// src/components/Docs (d'origine) — guide d'utilisation et crédits
// ---------------------------------------------------------------------------
const rows = [
    ['D3 Ease', 'BSD-3-Clause', 'https://github.com/d3/d3-ease', 'Courbes de fondu et de transition.'],
    ['OpenLase', 'Référence', 'https://github.com/marcan/openlase', 'Inspiration pour les polylignes de la deuxième collection. LZR et format ILDA étudiés en référence.'],
    [
        'Unicode Emoji 18.0',
        'Unicode-3.0',
        'https://www.unicode.org/Public/emoji/latest/emoji-test.txt',
        'Répertoire de référence, ordre, qualifications et séquences.',
    ],
    [
        'Unicode CLDR 49',
        'Unicode-3.0',
        'https://github.com/unicode-org/cldr-json',
        'Intitulés français et recherche dans les symboles.',
    ],
    [
        'Twemoji 17.0.3',
        'CC BY 4.0',
        'https://github.com/jdecked/twemoji/tree/v17.0.3/assets/svg',
        'Twitter, Inc. et autres contributeurs. 3 953 dessins convertis en contours quantifiés, aplatis et recolorés pour le balayage.',
    ],
    [
        'Creative Commons Attribution 4.0',
        'CC BY 4.0',
        'https://creativecommons.org/licenses/by/4.0/',
        'Conditions des dessins Twemoji adaptés. Les 19 dessins complémentaires sont originaux.',
    ],
    ['Michroma', 'SIL OFL 1.1', 'https://github.com/googlefonts/Michroma-font', 'Lettres géométriques du laser.'],
    [
        'Nunito Sans',
        'SIL OFL 1.1',
        'https://github.com/googlefonts/nunito-sans',
        'Seconde écriture, accents et caractères cyrilliques.',
    ],
    [
        'OpenType.js',
        'MIT',
        'https://github.com/opentypejs/opentype.js',
        'Extraction des contours des lettres lors de la préparation des ressources.',
    ],
    [
        'svgpath',
        'MIT',
        'https://github.com/fontello/svgpath',
        'Normalisation des arcs et courbes de Bézier avant subdivision.',
    ],
    [
        'simplex-noise',
        'MIT',
        'https://github.com/jwagner/simplex-noise.js',
        'Champ de densité tridimensionnel de la brume.',
    ],
    [
        'Open Fixture Library',
        'MIT (code)',
        'https://open-fixture-library.org/',
        'Références optiques des profils : Sharpy, MAC Aura et Source Four. Profils génériques, sans reprise de fichiers DMX.',
    ],
    ['Astronomy Engine', 'MIT', 'https://github.com/cosinekitty/astronomy', 'Vrai ciel des lieux de plein air (étoiles, Lune, planètes à l’heure de l’appareil).'],
    ['Carte de la Lune', 'CC BY 4.0', 'https://www.solarsystemscope.com/textures/', 'Texture de la Lune : Solar System Scope.'],
    ['Images générées', 'Voyages', '', 'Décors des sept lieux (paysage et portrait), foule, gobos, photos d’appareils, emblème et pochettes : images générées pour Voyages par l’atelier.'],
    ['Lucide', 'ISC et MIT', 'https://lucide.dev/', 'Pictogrammes.'],
    ['Preact', 'MIT', 'https://preactjs.com/', 'Interface et interactions.'],
];
function Credits() {
    const [part, select] = useState('sources');
    return (h("div", { className: "dialog-stack notice" },
        h(Segments, { label: "Documentation", items: [
                ['sources', 'Crédits'],
                ['patterns', '91 motifs'],
                ['legal', 'Licences'],
            ], value: part, onChange: select }),
        part === 'sources' ? (h(Fragment, null,
            h("h3", null, "Lumière"),
            h("p", null, "Module issu de duels arena.ai, repris dans Résonance. Décors et vignettes créés par génération d’images. Les sources, faisceaux, projections, reflets et nappes de brume sont pilotés en temps réel. Musique de synthèse locale par Web Audio."),
            h("p", null, "Le fichier Unicode du 30 avril 2026 contient 5 244 entrées : 3 963 pleinement qualifiées, 1 029 minimales, 243 non qualifiées et 9 composants. Toutes ont un tracé. Certaines variantes, familles et certains drapeaux ont le même graphisme."),
            h("p", null, "Les liens d’origine s’ouvrent avec une connexion. Les dessins, polices et notices nécessaires au studio sont déjà intégrés."),
            rows.map(([n, l, u, r]) => (h("div", { className: "source-row", key: u },
                h("a", { target: "_blank", rel: "noopener noreferrer", href: u }, n),
                h("small", null, l),
                h("p", null, r)))))) : part === 'patterns' ? (LASER_PATTERNS.map((p) => (h("div", { key: p.id, className: "source-row" },
            h("strong", null,
                p.id + 1,
                ". ",
                p.name),
            h("small", null, LASER_CATEGORY_LABEL[p.category]),
            h("p", null, p.transform))))) : (h("pre", null, notices))));
}
function Help({ credits, exportFiles }) {
    return (h("div", { className: "dialog-stack notice" },
        h("h3", null, "Découvrir la lumière"),
        h("p", null, "Dans Spectacles, les deux salles proposent chacune neuf spectacles. Pour les seize productions à projecteurs, le bouton « Décor » passe au rendu volumétrique si WebGL est disponible. « Capturer » enregistre une adaptation de l’instant dans les scènes sans quitter le spectacle. Les deux théâtres graphiques utilisent leur dessin d’origine."),
        h("h3", null, "1. Installer une source"),
        h("p", null, "Ouvre le nom de scène puis « Nouvelle scène ». Choisis Concert ou Club. Touche « Ajouter un appareil », son modèle puis sa position dans le décor. Pour un montage automatique, choisis « Au sol » ou « En hauteur »."),
        h("p", null, "Faites glisser le boîtier pour le déplacer. Glisse ailleurs pour viser. La mire affiche les repères. La liste permet de sélectionner deux appareils très proches. Les flèches du haut annulent ou rétablissent le dernier geste."),
        h("h3", null, "2. Écrire au laser"),
        h("p", null, "Sélectionne un laser, puis « Texte ». Colle un message, même sur plusieurs lignes. Le visage ouvre les emojis intégrés. Règle la taille, la couleur et la vitesse. Pour voir la pointe écrire le message, réduis « Persistance » dans les réglages du laser."),
        h("h3", null, "3. Organiser les groupes"),
        h("p", null, "Sous la scène, choisis « Groupes », puis « Ajouter un groupe ». Coche ses appareils. Touche un nom de groupe pour modifier sa composition. Enregistre la scène, puis une copie pour créer une variante."),
        h("h3", null, "4. Composer et improviser"),
        h("p", null, "Dans Atelier, « Composer » installe une rangée et crée son groupe. Choisis ensuite la portée des modifications, le placement, le mouvement ou la palette. Une copie miroir conserve le groupe des originaux."),
        h("p", null, "Dans Console, la régie : touche un pad pour lancer sa scène avec le fondu et le style choisis ; un appui long en fait la scène B, que le curseur A ↔ B mélange à la sortie. Les groupes ont chacun un niveau et un bouton Couper ; « Noir général » éteint tout et gèle le temps. Au clavier : 1 à 9 puis A à Z pour les pads, espace pour le suivant, B pour le noir, flèches pour le fondu et le curseur A/B. Un contrôleur MIDI se branche par « MIDI » puis « Apprendre ». « Prise » enregistre tout ce que tu joues, à son heure, mouvements des curseurs compris ; arrêtée, elle rejoint tes conduites."),
        h("h3", null, "5. Préparer une conduite"),
        h("p", null, "Dans Conduite, « Nouvelle » commence une frise vide. Choisis une scène puis « Ajouter ». Touche le tableau à éditer, choisis sa transition, son maintien, sa chorégraphie et son effet de plateau. Le fondu précède le maintien. « Tap » mesure le tempo. Les boutons 4, 8 et 16 convertissent un nombre de temps en secondes."),
        h("p", null, "« Tout jouer » lance le spectacle depuis le noir en plein écran. Pour essayer une entrée, utilise le bouton sous les réglages du tableau. La bande-son se choisit en bas du volet. Pour modifier une capture, touche « Ouvrir en atelier », règle tes appareils, puis « Appliquer ». La croix annule les changements. Tu retrouves le même tableau et la scène d’origine reste disponible."),
        h("p", null, "Dans Console, ouvre « Ondes nocturnes » pour créer une conduite. Touche le nom d’un groupe pour changer ses paramètres, puis « Ajouter un tableau ». Capture le mix ou choisis une scène enregistrée. Indique le fondu entrant et la durée de maintien."),
        h("p", null, "Les flèches réordonnent les tableaux. Les trois points modifient leur durée ou leur capture. « Suivant » avance manuellement. La flèche circulaire rejoue du début et « Lecture auto » enchaîne. « Noir général » suspend le temps et éteint la scène. « Reprendre » retrouve le point de suspension."),
        h("h3", null, "6. Emporter son spectacle"),
        h("p", null, "La conduite est enregistrée automatiquement. Le mix improvisé n’est conservé que dans les captures. Avant de changer de tablette ou d’effacer les données du navigateur, exporte ton projet au format JSON."),
        h("p", null, "En plein écran, touche la scène pour retrouver les commandes. Par précaution, le stroboscope est verrouillé au lancement. « Éclats » réduit la lumière vers la gauche."),
        h("button", { className: "btn plain", onClick: exportFiles },
            h(Download, null),
            "Téléchargements"),
        h("button", { className: "subtle", onClick: credits },
            h(Layers3, null),
            "Ressources et licences ",
            h(ChevronRight, null)),
        h("small", { className: "muted flex items-center gap-2" },
            h(FileText, { size: 14 }),
            "Simulation visuelle sans commande de matériel réel.")));
}

return {
  remount,
  Colors,
  IconBtn,
  Message,
  Modal,
  Range,
  Segments,
  Select,
  Toggle,
  resolved,
  Gear,
  Viewport,
  Credits,
  Help,
  fold,
  SearchBar,
  position,
  useStudio,
};
});

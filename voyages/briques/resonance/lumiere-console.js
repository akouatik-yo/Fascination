/* Lumière — Espace Console : pilotage en direct (pads de scènes, fondus, A/B, groupes, prise).
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('console', function (interne) {
const { h, Fragment } = preact;
const { useRef, useState, useEffect } = preactHooks;
const { ArrowDown, ArrowUp, Check, ChevronDown, CircleOff, Clock3, Copy, Disc3, Ellipsis, FolderOpen, Layers3, ListMusic, Pause, Play, Plus, Repeat2, RotateCcw, Save, SkipBack, SkipForward, SlidersHorizontal, Square, Trash2 } = interne.icones;
const { clamp, colorOf, createSequence, cue, exampleProject, group, id, pad, roomName, supportsColor, GOBO_NAMES, PROFILE_MAP, blend, transform, span } = interne.modele;
const { LASER_PATTERNS } = interne.lasers;
const { resolved, Viewport, Colors, Gear, IconBtn, Message, Modal, Range, Segments, Select, Toggle } = interne.interface;
const { StageControls, movements } = interne.atelier;
const { SceneList } = interne.dialogues;
const { stripe } = interne.conduite;

// ---------------------------------------------------------------------------
// src/components/Console (d'origine) — espace Console
// ---------------------------------------------------------------------------
const free = 'unassigned';
function channels(scene) {
    const orphan = scene.rigs.filter((r) => !r.groupId || !scene.groups.some((g) => g.id === r.groupId));
    if (!orphan.length)
        return scene;
    const groups = scene.groups.some((g) => g.id === free)
        ? scene.groups
        : [...scene.groups, { id: free, name: 'Sans groupe', enabled: true, level: 1 }];
    return { ...scene, groups, rigs: scene.rigs.map((r) => (orphan.includes(r) ? { ...r, groupId: free } : r)) };
}
function moveStep(cues, index, to) {
    const next = cues.slice(), item = next.splice(index, 1)[0];
    next.splice(to, 0, item);
    return next;
}
function LiveGroup({ look, g, update, close }) {
    const [assigning, assign] = useState(!g.id);
    const members = look.rigs.filter((r) => r.groupId === g.id);
    const [ids, select] = useState(members.map((r) => r.id));
    const [name, rename] = useState(g.name);
    const rgb = members.find((r) => supportsColor(PROFILE_MAP[r.profileId]));
    const projector = members.find((r) => PROFILE_MAP[r.profileId].gobos);
    const motor = members.find((r) => PROFILE_MAP[r.profileId].family === 'motorise');
    const laser = members.find((r) => r.profileId === 'laser_sim');
    const pixel = members.find((r) => PROFILE_MAP[r.profileId].pixels);
    const white = members.find((r) => PROFILE_MAP[r.profileId].controls.includes('temp'));
    const patch = (params, extra = {}, when = () => true) => {
        update({
            ...look,
            rigs: look.rigs.map((r) => {
                if (r.groupId !== g.id || !when(r))
                    return r;
                const p = { ...r.p };
                for (const k of Object.keys(params))
                    if (PROFILE_MAP[r.profileId].controls.includes(k))
                        p[k] = params[k];
                return { ...r, ...extra, p };
            }),
        });
    };
    const message = (extra, params = {}) => patch(params, extra, (r) => r.profileId === 'laser_sim');
    function commit() {
        if (!name.trim())
            return;
        const current = g.id ? { ...g, name: name.trim() } : group(name.trim());
        const groups = g.id
            ? look.groups.map((item) => (item.id === g.id ? current : item))
            : [...look.groups, current];
        const rigs = look.rigs.map((r) => ids.includes(r.id) ? { ...r, groupId: current.id } : r.groupId === g.id ? { ...r, groupId: '' } : r);
        update(channels({ ...look, groups, rigs }));
        close();
    }
    if (assigning)
        return (h(Modal, { close: close, title: g.id ? 'Affectations' : 'Nouveau groupe' },
            h("div", { className: "dialog-stack" },
                h("label", null,
                    "Nom du groupe",
                    h("input", { className: "input", value: name, onChange: (e) => rename(e.target.value), maxLength: 35 })),
                h("p", { className: "hint" }, "Les appareils choisis rejoindront ce groupe dans le mix en cours. Enregistrez un tableau pour le conserver."),
                h("div", { className: "member-list" }, look.rigs.map((r) => (h("label", { key: r.id, className: "row-item" },
                    h("input", { type: "checkbox", checked: ids.includes(r.id), onChange: (e) => select(e.target.checked ? [...ids, r.id] : ids.filter((rid) => rid !== r.id)) }),
                    h(Gear, { profile: r.profileId, color: colorOf(r) }),
                    r.label)))),
                h("button", { className: "btn primary", onClick: commit, disabled: !name.trim() || !ids.length },
                    h(Check, null),
                    "Affecter ",
                    ids.length,
                    " appareil",
                    ids.length > 1 ? 's' : ''))));
    return (h("div", { className: "mix-panel" },
        h("div", { className: "inspector-head" },
            h("button", { className: "subtle", onClick: close },
                h(ChevronDown, null),
                "Conduite"),
            h("span", null, "Groupe")),
        h("div", { className: "inspector-scroll inspector-block" },
            h("div", { className: "flex items-center justify-between gap-2" },
                h("h2", null, g.name),
                h("button", { className: "text-action", onClick: () => assign(true) }, "Affecter")),
            h(Range, { label: "Niveau du groupe", value: g.level, onChange: (level) => update({
                    ...look,
                    groups: look.groups.map((item) => (item.id === g.id ? { ...item, level } : item)),
                }) }),
            rgb && h(Colors, { value: colorOf(rgb), onChange: (v) => patch({ ...v, colorMode: 0 }) }),
            white && h(Range, { label: "Température", value: white.p.temp, onChange: (temp) => patch({ temp }) }),
            laser && (h(Fragment, null,
                h(Segments, { label: "Fonction du laser", value: laser.laserMode || 'pattern', onChange: (mode) => message({ laserMode: mode }), items: [
                        ['text', 'Texte'],
                        ['pattern', 'Motif'],
                    ] }),
                laser.laserMode === 'text' ? (h(Message, { value: laser.message || '', onChange: (msg) => message({ message: msg }) })) : (h("label", { className: "param-select" },
                    "Dessin laser",
                    h(Select, { label: "Motif du groupe", value: laser.p.pattern, onChange: (v) => message({}, { pattern: +v }) }, LASER_PATTERNS.map((p) => (h("option", { key: p.id, value: p.id }, p.name)))))),
                h(Range, { label: "Taille laser", value: laser.p.scan, min: 0.1, onChange: (scan) => message({}, { scan }) }),
                h(Range, { label: "Vitesse de tracé", value: laser.p.speed, onChange: (speed) => message({}, { speed }) }))),
            motor && h(Range, { label: "Ouverture", value: motor.p.zoom, onChange: (zoom) => patch({ zoom }) }),
            projector && (h("label", { className: "param-select" },
                "Gobo",
                h(Select, { label: "Gobo du groupe", value: projector.p.gobo, onChange: (v) => patch({ gobo: +v }) }, GOBO_NAMES.map((name, i) => (h("option", { key: name, value: i }, name)))))),
            pixel && (h("label", { className: "param-select" },
                "Programme LED",
                h(Select, { label: "Programme LED", value: pixel.p.pattern, onChange: (v) => patch({ pattern: +v }, {}, (r) => !!PROFILE_MAP[r.profileId].pixels) }, PROFILE_MAP[pixel.profileId].programs.map((name, i) => (h("option", { key: name, value: i }, name)))))),
            members.length > 0 && (h(Fragment, null,
                h("label", { className: "param-select" },
                    "Mouvement",
                    h(Select, { label: "Mouvement du groupe", value: members[0].motion || 'still', onChange: (v) => patch({}, { motion: v }) }, movements.map(([k, n]) => (h("option", { key: k, value: k }, n))))),
                h(Range, { label: "Vitesse du mouvement", value: members[0].rate ?? 0.35, onChange: (rate) => patch({}, { rate }) }))),
            h("p", { className: "hint" }, "Seuls les appareils compatibles reçoivent chaque réglage. Créez ou mettez à jour un tableau pour conserver ce mix.")),
        h("div", { className: "inspector-foot actions" },
            h("button", { className: "btn plain full", onClick: close },
                h(Check, null),
                "Retour à la conduite"))));
}
function CueForm({ initial, live, sources, save, remove, close, }) {
    const [name, rename] = useState(initial?.name ?? live.name);
    const [origin, choose] = useState(initial ? 'keep' : 'live');
    const [hold, setHold] = useState(String(initial?.hold ?? 6)), [fade, setFade] = useState(String(initial?.fade ?? 1.5));
    const getLook = (val) => (val === 'keep' ? initial.look : val === 'live' ? live : sources[+val]);
    const captured = getLook(origin);
    return (h(Modal, { title: initial ? 'Modifier le tableau' : 'Ajouter un tableau', close: close },
        h("form", { className: "dialog-stack", onSubmit: (e) => {
                e.preventDefault();
                save({ ...initial, ...cue(captured, +hold, +fade), id: initial?.id || id(), name: name.trim() || captured.name });
            } },
            h("label", { className: "param-select" },
                "État de lumière",
                h(Select, { value: origin, label: "État de lumière", onChange: (v) => {
                        choose(v);
                        if (!initial)
                            rename(getLook(v).name);
                    } },
                    initial && h("option", { value: "keep" }, "Conserver la capture"),
                    h("option", { value: "live" }, "Capturer le mix actuel"),
                    sources.map((scene, i) => (h("option", { key: i, value: i }, i ? scene.name : `Atelier · ${scene.name}`))))),
            h("div", { className: "capture-info" },
                h("span", { className: 'mini-room ' + captured.room }),
                h("div", null,
                    h("h3", null, captured.name),
                    h("small", null,
                        roomName(captured.room),
                        " · ",
                        captured.rigs.length,
                        " appareils"))),
            h("label", null,
                "Nom du tableau",
                h("input", { className: "input", required: true, maxLength: 55, value: name, onChange: (e) => rename(e.target.value) })),
            h("div", { className: "flex gap-4" },
                h("label", null,
                    "Maintien (s)",
                    h("input", { type: "number", min: "0.5", max: "3600", step: "0.1", required: true, className: "input", value: hold, onChange: (e) => setHold(e.target.value) })),
                h("label", null,
                    "Transition (s)",
                    h("input", { type: "number", min: "0", max: "180", step: "0.1", required: true, className: "input", value: fade, onChange: (e) => setFade(e.target.value) }))),
            h("p", { className: "hint" }, "La transition précède le maintien. Ce tableau garde sa propre copie des appareils, du message, des groupes et de la brume."),
            h("div", { className: "flex items-center gap-3" },
                initial && (h("button", { type: "button", className: "subtle danger", onClick: remove },
                    h(Trash2, null),
                    "Retirer")),
                h("button", { className: "btn primary ml-auto" },
                    h(Save, null),
                    initial ? 'Enregistrer' : 'Ajouter le tableau')))));
}
const fresh = () => ({ last: 0, elapsed: 0, transition: 0, from: null, image: null, tick: 0 });
function Console({ studio: s }) {
    const { shows, showId } = s.project;
    const show = shows.find((item) => item.id === showId) || shows[0];
    const { cues } = show;
    const [live, load] = useState(() => channels(s.look));
    const [active, mark] = useState(''), [auto, start] = useState(false), [black, blackout] = useState(false);
    const [master, level] = useState(1), [elapsed, setElapsed] = useState(0);
    const [panel, inspect] = useState(''), [popup, dialog] = useState(null), [editing, edit] = useState('');
    const clock = useRef(fresh());
    const [customName, rename] = useState('');
    const idx = cues.findIndex((q) => q.id === active);
    const current = cues[idx];
    const duration = current ? span(current) : 0;
    const [pads, showPads] = useState(true), [delay, delayTo] = useState(1.5), [target, prepare] = useState(''), [cross, dissolve] = useState(0), [take, record] = useState(false);
    const log = useRef([]), lastPad = useRef(0);
    const sources = [s.look, ...s.project.scenes], standby = sources[+target];
    function stamp(l, fade) {
        const t = performance.now(), prev = log.current.at(-1);
        if (prev) {
            const span = Math.max(.5, Math.round((t - lastPad.current) / 100) / 10);
            prev.fade = Math.round(Math.min(prev.fade, span - .5) * 100) / 100;
            prev.hold = Math.min(3600, Math.round((span - prev.fade) * 10) / 10);
        }
        if (l)
            log.current.push(cue(l, 6, fade));
        lastPad.current = t;
    }
    const takeRef = useRef(false), latest = useRef(s);
    latest.current = s;
    useEffect(() => () => {
        if (takeRef.current && log.current.length) {
            stamp(null, 0);
            const { project, update } = latest.current;
            const seq = createSequence('Prise ' + (project.shows.length + 1), log.current);
            update({ shows: [...project.shows, seq], showId: seq.id });
            takeRef.current = false;
        }
    }, []);
    function toggleTake() {
        takeRef.current = !take;
        if (!take) {
            log.current = [];
            stamp(live, 0);
            record(true);
            start(false);
            s.notify('Prise active · jouez les touches de scène');
        }
        else {
            stamp(null, 0);
            let seq = createSequence('Prise ' + (shows.length + 1), log.current);
            s.update({ shows: [...shows, seq], showId: seq.id });
            record(false);
            mark('');
            s.notify('Prise enregistrée dans Conduite');
        }
    }
    function padPlay(item, fade) { if (take)
        stamp(item, fade); launch(item, fade); }
    const selected = live.groups.find((g) => g.id === panel);
    const playing = auto && !black;
    const frame = resolved(live, s.options);
    const close = () => dialog(null);
    function write(partial) {
        s.update({ shows: shows.map((x) => (x.id === show.id ? { ...show, ...partial } : x)) });
    }
    function swap(n, delta) {
        write({ cues: moveStep(cues, n, n + delta) });
    }
    function launch(item, fade = 0, ref = '', automatic = false) {
        dissolve(0);
        prepare("");
        const tr = clock.current;
        tr.from = fade > 0 ? tr.image : null;
        tr.origin = tr.last;
        tr.elapsed = 0;
        tr.transition = fade;
        tr.tick = 0;
        setElapsed(0);
        load(channels(item));
        mark(ref);
        inspect('');
        start(automatic);
        close();
    }
    function go(n, automatic = false) {
        if (black || !cues.length)
            return;
        const q = cues[(n + cues.length) % cues.length];
        if (take)
            stamp(q.look, q.style === 'cut' ? 0 : q.fade);
        launch(q.look, q.style === 'cut' ? 0 : q.fade, q.id, automatic);
    }
    function cycle() {
        if (auto)
            start(false);
        else if (idx < 0 || clock.current.elapsed >= duration)
            go(0, true);
        else
            start(true);
    }
    function recall(sequence, list = shows) {
        start(false);
        mark('');
        inspect('');
        blackout(false);
        level(1);
        s.update({ shows: list, showId: sequence.id });
        close();
        if (sequence.cues.length)
            launch(sequence.cues[0].look, 0, sequence.cues[0].id);
        else
            launch(s.look);
    }
    function setGroup(g, patch) {
        load({ ...live, groups: live.groups.map((other) => (other === g ? { ...g, ...patch } : other)) });
    }
    const screen = (t, dest) => {
        const state = clock.current;
        const dt = Math.max(0, t - state.last);
        state.last = t;
        if (black)
            return { ...dest, blackout: true };
        if (auto || state.elapsed < state.transition) {
            state.elapsed = auto ? state.elapsed + dt : Math.min(state.transition, state.elapsed + dt);
            if (t - state.tick > 0.095 || state.elapsed === state.transition) {
                state.tick = t;
                setElapsed(state.elapsed);
            }
        }
        if (auto && current && state.elapsed >= duration) {
            if (idx + 1 < cues.length || show.repeat)
                go(idx + 1, true);
            else {
                start(false);
                setElapsed(duration);
            }
        }
        dest = transform(dest, current, t - (state.origin ?? 0));
        if (target !== '' && standby)
            dest = blend(dest, resolved(standby, s.options), cross, 'linear');
        const blended = state.from && state.elapsed < state.transition
            ? blend(state.from, dest, state.elapsed / state.transition, current?.style)
            : dest;
        state.image = blended;
        return { ...blended, level: master, shade: (blended.shade ?? 1) * Math.min(1, master * 4) };
    };
    const blackoutBtn = (h("button", { "aria-pressed": black, className: 'btn blackout' + (black ? ' resume' : ''), onClick: () => blackout(!black) },
        h(CircleOff, null),
        black ? 'Reprendre' : 'Noir général'));
    const autoBtn = (h("button", { className: 'btn plain auto-btn' + (auto ? ' highlighted' : ''), "aria-pressed": auto, disabled: black || !cues.length, onClick: cycle },
        auto ? h(Pause, null) : h(Play, null),
        auto ? 'Pause' : 'Lecture auto'));
    const nextBtn = (h("button", { className: "btn primary next-btn", disabled: black || !cues.length, onClick: () => go(idx + 1) },
        h(SkipForward, null),
        "Suivant"));
    return (h("main", { className: "workspace console" },
        h("section", { className: "stage-column" },
            h("div", { className: "editor-bar" },
                h("button", { disabled: black, className: "scene-btn", title: "Charger une scène", onClick: () => dialog('scenes') },
                    h(FolderOpen, null),
                    h("span", null, live.name),
                    h(ChevronDown, { size: 16 })),
                h("span", { className: "spacer" }),
                h(Range, { label: "Général", value: master, onChange: level, inline: true }),
                h("span", { className: "separator" }),
                blackoutBtn),
            h(Viewport, { frame: { ...frame, blackout: black }, playing: !black && !popup && !s.modal, update: screen },
                black && !s.immersive && (h("div", { className: "black-note" },
                    h(CircleOff, { size: 24 }),
                    "Noir général",
                    h("span", null, "Conduite suspendue"))),
                h(StageControls, { studio: s, hidePlay: true, haze: live.haze, onHaze: (haze) => load({ ...live, haze }) }, s.immersive ? (h("div", { className: "immersive-transport" },
                    blackoutBtn,
                    autoBtn,
                    nextBtn)) : null)),
            h("div", { className: "mixer" },
                h("div", { className: "mix-head" },
                    h("button", { className: "chip", "aria-pressed": pads, onClick: () => showPads(true) }, "Scènes"),
                    h("button", { className: "chip", "aria-pressed": !pads, onClick: () => showPads(false) }, "Groupes"),
                    h("i", { className: "spacer" }),
                    pads ? h(Fragment, null,
                        h("select", { className: "opt", "aria-label": "Fondu direct", value: delay, onChange: e => delayTo(+e.target.value) }, [0, .3, .75, 1.5, 3, 6, 12].map(v => h("option", { key: v, value: v }, v ? v + ' s' : 'Cut'))),
                        h("button", { className: "chip", "aria-pressed": take, onClick: toggleTake }, take ? '■ Sauver la prise' : '● Prise')) : h("button", { className: "subtle", disabled: !live.rigs.length || black, onClick: () => dialog('group') },
                        h(Plus, null),
                        "Nouveau groupe")),
                pads ? h("div", { className: "pads" },
                    h("div", { className: "launchpad" }, sources.map((item, k) => h("button", { key: k, disabled: black, onClick: () => padPlay(item, delay), "aria-pressed": live.id === item.id && (k > 0 || s.dirty) },
                        h("i", { style: { background: stripe(item) } }),
                        h("small", null, k ? pad(k) : 'Atelier'),
                        h("b", null, item.name)))),
                    h("div", { className: "line" },
                        h("em", null, "A"),
                        h("input", { "aria-label": "Fondu A B", type: "range", min: 0, max: 1, step: ".005", value: cross, disabled: target === '' || black, onChange: e => { start(false); dissolve(+e.target.value); } }),
                        h("em", null, "B"),
                        h("select", { "aria-label": "Scène B", className: "opt", value: target, onChange: e => { prepare(e.target.value); dissolve(0); } },
                            h("option", { value: "" }, "Choisir B…"),
                            sources.map((x, k) => h("option", { key: k, value: k },
                                k ? '' : 'Atelier · ',
                                x.name))),
                        h("button", { className: "chip", disabled: target === '' || black, onClick: () => padPlay(standby, 0) }, "B → A"))) : h("div", { className: "strips" },
                    live.groups.map((g) => {
                        const members = live.rigs.filter((r) => r.groupId === g.id);
                        return (h("div", { className: 'channel' + (g.enabled ? '' : ' cut') + (selected === g ? ' opened' : ''), key: g.id },
                            h("div", { className: "channel-head" },
                                h("button", { onClick: () => inspect(g.id === panel ? '' : g.id) },
                                    h(SlidersHorizontal, null),
                                    g.name),
                                h(Toggle, { label: `Activer ${g.name}`, value: g.enabled, onChange: (enabled) => setGroup(g, { enabled }) })),
                            h("button", { className: "channel-colors", onClick: () => inspect(g.id === panel ? '' : g.id), title: `Régler ${g.name}`, "aria-label": `Régler ${g.name}` },
                                members.slice(0, 8).map((r) => (h("i", { key: r.id, style: { background: colorOf(r) } }))),
                                h("small", null,
                                    members.length,
                                    " app.")),
                            h(Range, { label: `Intensité ${g.name}`, value: g.level, onChange: (value) => setGroup(g, { level: value }) })));
                    }),
                    !live.groups.length && (h("button", { className: "subtle", onClick: () => s.navigate('atelier') }, "Ajouter des appareils depuis l’atelier"))))),
        h("aside", { className: "inspector conductor" }, selected ? (h(LiveGroup, { key: selected.id, look: live, g: selected, update: load, close: () => inspect('') })) : (h(Fragment, null,
            h("div", { className: "inspector-head" },
                h("button", { className: "scene-btn", title: "Mes conduites", onClick: () => dialog('shows') },
                    h(ListMusic, null),
                    h("span", null, show.name),
                    h(ChevronDown, { size: 16 })),
                h(IconBtn, { label: "Enregistrer la conduite", onClick: () => {
                        rename(show.name);
                        dialog('renameShow');
                    } },
                    h(Save, null))),
            h("div", { className: "run-top" },
                h("div", null,
                    h("h3", null,
                        "Conduite ",
                        h("small", null, cues.length)),
                    h(IconBtn, { label: "Répéter la conduite", active: show.repeat, onClick: () => write({ repeat: !show.repeat }) },
                        h(Repeat2, null))),
                h("button", { className: "btn plain full", disabled: black, onClick: () => dialog('newCue') },
                    h(Plus, null),
                    "Ajouter un tableau")),
            h("div", { className: "inspector-scroll run-list" },
                cues.map((q, i) => (h("div", { key: q.id, className: 'cue-row' + (q.id === active ? ' active' : '') },
                    h("button", { className: "cue-run", disabled: black, onClick: () => go(i), title: `Jouer ${q.name}` },
                        h("b", null, pad(i + 1)),
                        h("span", null,
                            q.name,
                            h("small", null,
                                h(Clock3, null),
                                q.hold,
                                " s ",
                                h("i", null),
                                "Fondu ",
                                q.style === 'cut' ? 0 : q.fade,
                                " s"))),
                    h("div", { className: "move-cue" },
                        h(IconBtn, { label: `Monter ${q.name}`, disabled: !i, onClick: () => swap(i, -1) },
                            h(ArrowUp, null)),
                        h(IconBtn, { label: `Descendre ${q.name}`, disabled: i === cues.length - 1, onClick: () => swap(i, 1) },
                            h(ArrowDown, null))),
                    h(IconBtn, { label: `Modifier ${q.name}`, onClick: () => {
                            edit(q.id);
                            dialog('editCue');
                        } },
                        h(Ellipsis, null)),
                    q === current && (h("div", { className: "progress-track" },
                        h("i", { style: { width: `${clamp(elapsed / duration) * 100}%` } })))))),
                !cues.length && (h("p", { className: "hint" }, "Réglez les groupes ou chargez une scène. Ajoutez ensuite un tableau pour capturer cet état de lumière."))),
            h("div", { className: "transport" },
                h("div", { className: "transport-title" },
                    h("span", null, black ? 'Suspendu' : playing ? 'Lecture automatique' : 'Manuel'),
                    h("span", null, current ? `${idx + 1} / ${cues.length}` : 'Direct')),
                h("div", { className: "flex items-center gap-1" },
                    h(IconBtn, { label: "Rejouer du début", disabled: black || !cues.length, onClick: () => go(0, true) },
                        h(RotateCcw, null)),
                    h(IconBtn, { label: "Tableau précédent", disabled: black || !cues.length, onClick: () => go(idx > 0 ? idx - 1 : cues.length - 1) },
                        h(SkipBack, null)),
                    autoBtn),
                nextBtn)))),
        popup === 'scenes' && (h(Modal, { title: "Charger une scène", close: close },
            h("div", { className: "dialog-stack" },
                h("button", { className: "btn plain", onClick: () => launch(s.look, 0.45) },
                    h(Layers3, null),
                    "Atelier · ",
                    s.look.name),
                h(SceneList, { studio: s, pick: (item) => launch(item, 0.6) }),
                h("p", { className: "hint" }, "Le mix en direct n’écrase pas votre scène d’atelier. Utilisez « Ajouter un tableau » pour en garder une capture.")))),
        popup === 'group' && (h(LiveGroup, { g: { id: '', enabled: true, level: 1, name: `Groupe ${live.groups.length + 1}` }, update: load, close: close, look: live })),
        (popup === 'newCue' || popup === 'editCue') && (h(CueForm, { initial: popup === 'editCue' ? cues.find((item) => item.id === editing) : undefined, live: live, sources: [s.look, ...s.project.scenes], close: close, save: (item) => {
                write({
                    cues: popup === 'editCue' ? cues.map((q) => (q.id === item.id ? item : q)) : [...cues, item],
                });
                close();
                s.notify('Tableau enregistré');
            }, remove: () => {
                write({ cues: cues.filter((q) => q.id !== editing) });
                if (active === editing) {
                    mark('');
                    start(false);
                }
                close();
            } })),
        popup === 'shows' && (h(Modal, { title: "Mes conduites", close: close },
            h("div", { className: "dialog-stack" },
                h("button", { className: "btn primary", onClick: () => {
                        rename('');
                        dialog('newShow');
                    } },
                    h(Plus, null),
                    "Nouvelle conduite"),
                h("div", { className: "scene-list" }, shows.map((item) => (h("div", { className: "row-item", key: item.id },
                    h("button", { className: "row-main", onClick: () => recall(item) },
                        h(ListMusic, null),
                        h("span", null,
                            item.name,
                            h("small", null,
                                item.cues.length,
                                " tableaux")),
                        item === show && h(Check, null)),
                    h(IconBtn, { label: `Dupliquer ${item.name}`, onClick: () => {
                            const copy = { ...item, id: id(), name: item.name + ' (copie)' };
                            recall(copy, [...shows, copy]);
                        } },
                        h(Copy, null)),
                    h(IconBtn, { label: `Supprimer ${item.name}`, className: "danger", onClick: () => {
                            edit(item.id);
                            dialog('erase');
                        } },
                        h(Trash2, null)))))),
                h("p", { className: "hint" }, "Les changements dans la liste sont enregistrés automatiquement sur cet appareil."),
                h("button", { className: "subtle", onClick: () => {
                        const example = exampleProject().shows[0];
                        recall(example, [...shows, example]);
                    } },
                    h(Disc3, null),
                    "Charger une copie de l’exemple")))),
        popup === 'erase' && (h(Modal, { title: "Supprimer la conduite ?", close: close },
            h("div", { className: "dialog-stack" },
                h("button", { className: "btn danger solid", onClick: () => {
                        const list = shows.filter((item) => item.id !== editing);
                        if (!list.length)
                            list.push(createSequence('Ma conduite'));
                        recall(list[0], list);
                    } },
                    h(Trash2, null),
                    "Supprimer définitivement")))),
        (popup === 'newShow' || popup === 'renameShow') && (h(Modal, { title: popup === 'newShow' ? 'Nouvelle conduite' : 'Enregistrer la conduite', small: true, close: close },
            h("form", { className: "dialog-stack", onSubmit: (e) => {
                    e.preventDefault();
                    const name = customName.trim();
                    if (!name)
                        return;
                    if (popup === 'newShow') {
                        const sequence = createSequence(name);
                        recall(sequence, [...shows, sequence]);
                    }
                    else {
                        write({ name });
                        close();
                    }
                    s.notify('Conduite enregistrée');
                } },
                h("label", null,
                    "Nom de la conduite",
                    h("input", { className: "input", value: customName, onChange: (e) => rename(e.target.value), maxLength: 50, required: true })),
                h("p", { className: "hint" }, "Les tableaux sont conservés dans la conduite, indépendamment des scènes de l’atelier."),
                h("button", { className: "btn primary", disabled: !customName.trim() },
                    h(Square, { size: 14 }),
                    popup === 'newShow' ? 'Créer la conduite' : 'Enregistrer'))))));
}

return {
  Console,
};
});

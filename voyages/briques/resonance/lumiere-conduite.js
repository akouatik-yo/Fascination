/* Lumière — Espace Conduite : éditeur de spectacle (tableaux, transitions, chorégraphies).
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('conduite', function (interne) {
const { h, Fragment } = preact;
const { useEffect, useRef, useState } = preactHooks;
const { Plus, Play, Pause, SkipBack, SkipForward, Repeat2, RotateCcw, ArrowLeft, ArrowRight, Copy, Trash2, Undo2, Music2 } = interne.icones;
const { sequenceFrame, styles, fx, span, createSequence, cue, id, pad, clamp, colorOf } = interne.modele;
const { Viewport } = interne.interface;
const { StageControls } = interne.atelier;
const { Music } = interne.musiques;
const { SHOWS } = interne.programmes;

// ---------------------------------------------------------------------------
// src/components/Score (d'origine) — espace Conduite
// ---------------------------------------------------------------------------
function stripe(l) {
    const cs = l.rigs.filter(r => r.p.dim > .02 && r.enabled !== false).map(r => colorOf(r));
    return 'linear-gradient(110deg,' + (cs.length > 1 ? cs.join(',') : ((cs[0] || '#484050') + ',#151323')) + ')';
}
const fmt = t => Math.floor(t / 60) + ':' + pad(Math.floor(t % 60)) + '.' + Math.floor((t + .00001) * 10) % 10;
const dec = n => Math.round(n * 10) / 10;
function NumberBox({ value, change, min = 0, max = 180, label }) {
    return h("label", null,
        label,
        h("input", { type: "number", step: ".1", min: min, max: max, key: value, defaultValue: value, onKeyDown: e => { if (e.key === 'Enter')
                e.target.blur(); }, onBlur: e => { let v = dec(clamp(+e.target.value, min, max)); e.target.value = v; if (v !== value)
                change(v); } }));
}
function Score({ studio: s }) {
    const { shows, showId, scenes } = s.project;
    const show = shows.find(a => a.id === showId) || shows[0], list = show.cues;
    let total = 0;
    const offsets = list.map(q => { let a = total; total += span(q); return a; });
    const [preview, poster] = useState(true);
    const [at, paint] = useState(0), [running, run] = useState(false), [selected, select] = useState(0), [origin, pick] = useState('draft'), [sound, setSound] = useState(() => SHOWS.slice(0, 6).some(x => x.id === show.music) ? show.music : ''), [previous, remember] = useState([]), [bpm, tempo] = useState(100), [track, file] = useState(''), [armed, arm] = useState(false);
    const pos = useRef(0), media = useRef(null), synth = useRef(null), reel = useRef(null), tap = useRef([]), last = useRef(0);
    const index = Math.max(0, offsets.findLastIndex(x => x <= at + .00001)), i = running ? index : Math.min(selected, Math.max(0, list.length - 1)), q = list[i];
    useEffect(() => {
        if (s.returnCue) {
            const n = list.findIndex(v => v.id === s.returnCue);
            if (n >= 0)
                jump(offsets[n] + (list[n].style === 'cut' ? 0 : list[n].fade));
            s.setReturnCue('');
        }
    }, []);
    const source = origin === 'draft' ? s.look : scenes.find(l => l.id === origin) || s.look;
    function jump(t) { arm(false); poster(false); t = clamp(t, 0, total); pos.current = t; paint(t); if (media.current)
        media.current.currentTime = Math.min(t, media.current.duration || 0); if (synth.current && running)
        synth.current.seek(t); select(Math.max(0, offsets.findLastIndex(o => o <= t + .0001))); }
    function halt() { run(false); media.current?.pause(); if (synth.current) {
        synth.current.pausedAt = pos.current;
        synth.current.setPaused(true);
    } }
    function start(t = pos.current) {
        if (!total)
            return;
        if (t >= total - .001)
            t = 0;
        jump(t);
        last.current = performance.now();
        run(true);
        if (sound === 'file' && media.current)
            media.current.play().catch(() => s.notify('Piste indisponible'));
        if (sound && sound !== 'file') {
            const a = SHOWS.find(x => x.id === sound);
            if (!synth.current || (!running && (t === 0 || Math.abs((synth.current.pausedAt ?? 0) - t) > .12))) {
                synth.current?.stop();
                const music = synth.current = new Music();
                music.start(a.style, a.bpm, a.layers, a.loop, t);
            }
            else
                synth.current.setPaused(false);
        }
    }
    function closeAudio() { synth.current?.stop(); synth.current = null; if (media.current) {
        media.current.pause();
        URL.revokeObjectURL(media.current.src);
        media.current = null;
    } file(''); }
    useEffect(() => () => { synth.current?.stop(); if (media.current) {
        media.current.pause();
        URL.revokeObjectURL(media.current.src);
    } }, []);
    useEffect(() => { if (s.modal)
        halt(); }, [s.modal]);
    useEffect(() => {
        if (!running)
            return;
        const timer = setInterval(() => {
            let now = performance.now(), dt = (now - last.current) / 1000;
            last.current = now;
            let t = pos.current + dt;
            if (sound === 'file' && media.current && !media.current.paused && !media.current.ended)
                t = media.current.currentTime;
            if (t >= total) {
                if (show.repeat)
                    start(0);
                else {
                    halt();
                    jump(total);
                    if (s.immersive)
                        s.fullscreen();
                }
                return;
            }
            pos.current = t;
            paint(t);
            select(Math.max(0, offsets.findLastIndex(v => v <= t)));
        }, 70);
        return () => clearInterval(timer);
    }, [running, total, show.repeat, sound, s.immersive]);
    useEffect(() => { reel.current?.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }, [i, show.id]);
    function write(patch, n = i, save = true) {
        halt();
        arm(false);
        poster(false);
        if (save)
            remember(arr => [...arr.slice(-23), show]);
        const next = { ...show, ...patch };
        s.update({ shows: shows.map(x => x.id === show.id ? next : x) });
        n = clamp(n, 0, Math.max(0, next.cues.length - 1));
        select(n);
        let t = next.cues.slice(0, n).reduce((a, c) => a + span(c), 0);
        pos.current = t + Math.min(span(next.cues[n] || { hold: 0, fade: 0 }), next.cues[n]?.style === 'cut' ? 0 : next.cues[n]?.fade || 0);
        paint(pos.current);
    }
    const drag = useRef({ key: '', time: 0 });
    function patch(p) {
        let k = q.id + Object.keys(p)[0], now = Date.now(), merge = k === drag.current.key && now - drag.current.time < 530;
        drag.current = { key: k, time: now };
        write({ cues: list.map((c, j) => i === j ? { ...c, ...p } : c) }, i, !merge);
    }
    function move(n) { let a = list.slice(); a.splice(n, 0, ...a.splice(i, 1)); write({ cues: a }, n); }
    function changeShow(x, add = false) { halt(); jump(0); poster(true); closeAudio(); setSound(SHOWS.slice(0, 6).some(a => a.id === x.music) ? x.music : ''); select(0); remember([]); arm(false); s.update({ showId: x.id, ...(add ? { shows: [...shows, x] } : {}) }); }
    function tapTempo() { const now = performance.now(); let a = tap.current; if (now - a.at(-1) > 2000)
        a = []; tap.current = a = [...a.slice(-5), now]; if (a.length > 1)
        tempo(clamp(Math.round(60000 * (a.length - 1) / (now - a[0])), 30, 240)); }
    const controls = h(Fragment, null,
        h("button", { className: "chip", "aria-label": "Retour au début", onClick: () => { halt(); jump(0); } },
            h(RotateCcw, null)),
        h("button", { className: "chip", disabled: !i, "aria-label": "Précédent", onClick: () => { halt(); jump(offsets[i - 1]); } },
            h(SkipBack, null)),
        h("button", { className: "chip hot", disabled: !total, onClick: () => running ? halt() : start() },
            running ? h(Pause, null) : h(Play, null),
            running ? 'Pause' : 'Lecture'),
        h("button", { className: "chip", "aria-label": "Suivant", disabled: i >= list.length - 1, onClick: () => { halt(); jump(offsets[i + 1]); } },
            h(SkipForward, null)));
    return h("main", { className: "workspace score" },
        h("section", { className: "stage-column" },
            h("div", { className: "editor-bar" },
                h("select", { className: "opt", "aria-label": "Conduite active", value: show.id, onChange: e => changeShow(shows.find(x => x.id === e.target.value)) }, shows.map(x => h("option", { key: x.id, value: x.id }, x.name))),
                h("button", { className: "chip", "aria-label": "Nouvelle conduite", onClick: () => changeShow(createSequence('Ma conduite ' + (shows.length + 1)), true) },
                    h(Plus, null),
                    "Nouvelle"),
                h("i", { className: "spacer" }),
                h("button", { className: "chip", "aria-label": "Annuler la modification", disabled: !previous.length, onClick: () => { write(previous.at(-1), i, false); remember(previous.slice(0, -1)); } },
                    h(Undo2, null)),
                h("button", { className: "chip", "aria-label": "Boucle", "aria-pressed": show.repeat, onClick: () => write({ repeat: !show.repeat }) },
                    h(Repeat2, null)),
                h("button", { className: "chip hot", disabled: !total, onClick: () => { start(0); s.fullscreen(); } }, "Tout jouer")),
            h(Viewport, { frame: sequenceFrame(show, s.look, preview ? (list[0]?.style === 'cut' ? 0 : list[0]?.fade || 0) : at, s.options), playing: running, update: (t, f) => sequenceFrame(show, s.look, preview ? (list[0]?.style === 'cut' ? 0 : list[0]?.fade || 0) : running ? pos.current + Math.min(.1, (performance.now() - last.current) / 1000) : pos.current, s.options) },
                h(StageControls, { studio: s, hidePlay: true, haze: q?.look.haze ?? 0, onHaze: v => q && patch({ look: { ...q.look, haze: v } }) }, s.immersive && controls)),
            h("div", { className: "timeline" },
                h("div", { className: "line" },
                    controls,
                    h("b", null,
                        fmt(at),
                        " ",
                        h("em", null,
                            "/ ",
                            fmt(total))),
                    h("i", { className: "spacer" }),
                    h("small", null,
                        list.length ? index + 1 : 0,
                        " · ",
                        list[index]?.name || 'Vide')),
                h("input", { "aria-label": "Position du spectacle", type: "range", min: 0, max: total || 1, step: ".01", value: at, onChange: e => jump(+e.target.value) }),
                h("div", { className: "reel", ref: reel },
                    list.map((c, j) => h("button", { key: c.id, style: { width: clamp(span(c) * 13, 103, 280) }, "aria-pressed": j === i, onClick: () => { halt(); jump(offsets[j] + (c.style === 'cut' ? 0 : c.fade)); select(j); } },
                        h("i", { style: { background: stripe(c.look) } }),
                        h("b", null,
                            pad(j + 1),
                            " · ",
                            c.name),
                        h("small", null,
                            fmt(offsets[j]),
                            " · ",
                            dec(span(c)),
                            " s"),
                        index === j && h("u", { style: { left: clamp((at - offsets[j]) / span(c)) * 99 + '%' } }))),
                    !list.length && h("p", null, "Choisis ta première scène puis touche « Ajouter ».")))),
        h("aside", { className: "inspector" },
            h("div", { className: "inspector-scroll padpanel" },
                h("h3", null,
                    "Montage · ",
                    list.length,
                    " tableaux"),
                h("button", { className: "chip", onClick: () => changeShow({ ...show, id: id(), name: (show.name + ' · copie').slice(0, 120), cues: list.map(c => ({ ...c, id: id() })) }, true) }, "Dupliquer ce spectacle"),
                h("label", null,
                    "Nom du spectacle",
                    h("input", { key: show.id + show.name, maxLength: 76, defaultValue: show.name, onBlur: e => { if (e.target.value.trim() && e.target.value !== show.name)
                            write({ name: e.target.value.trim() }); } })),
                h("div", { className: "line" },
                    h("select", { "aria-label": "Scène à ajouter", value: origin, onChange: e => pick(e.target.value) },
                        h("option", { value: "draft" },
                            "Atelier · ",
                            s.look.name),
                        scenes.map(l => h("option", { key: l.id, value: l.id }, l.name))),
                    h("button", { className: "chip hot", onClick: () => write({ cues: [...list, cue(source)] }, list.length) },
                        h(Plus, null),
                        "Ajouter")),
                q && h("section", { key: q.id },
                    h("div", { className: "line" },
                        h("h3", null,
                            "Tableau ",
                            pad(i + 1)),
                        h("i", { className: "spacer" }),
                        h("button", { className: "chip", title: "Avancer", disabled: !i, onClick: () => move(i - 1) },
                            h(ArrowLeft, null)),
                        h("button", { className: "chip", title: "Reculer", disabled: i === list.length - 1, onClick: () => move(i + 1) },
                            h(ArrowRight, null)),
                        h("button", { className: "chip", title: "Dupliquer", onClick: () => { let a = list.slice(); a.splice(i + 1, 0, { ...q, id: id(), name: (q.name + ' bis').slice(0, 120) }); write({ cues: a }, i + 1); } },
                            h(Copy, null)),
                        h("button", { className: "chip", title: "Retirer", onClick: () => armed ? write({ cues: list.filter(c => c !== q) }) : arm(true) }, armed ? 'Retirer ?' : h(Trash2, null))),
                    h("input", { "aria-label": "Nom du tableau", key: q.name, defaultValue: q.name, maxLength: 70, onBlur: e => { if (e.target.value.trim() && e.target.value !== q.name)
                            patch({ name: e.target.value.trim() }); } }),
                    h("small", null,
                        "Capture · ",
                        q.look.name),
                    h("div", { className: "line" },
                        h("button", { className: "chip", onClick: () => { s.enterCue(show, q); } }, "Ouvrir en atelier"),
                        h("button", { className: "chip", title: source.name, onClick: () => { patch({ look: source }); s.notify('Capture remplacée · ' + source.name); } }, "Remplacer par la sélection")),
                    h("label", null,
                        "Transition entrante",
                        h("select", { value: q.style || 'smooth', onChange: e => patch({ style: e.target.value }) }, Object.entries(styles).map(([v, n]) => h("option", { value: v, key: v }, n)))),
                    h("div", { className: "line" },
                        q.style !== 'cut' && h(NumberBox, { label: "Fondu · s", value: q.fade, change: fade => patch({ fade }) }),
                        h(NumberBox, { label: "Maintien · s", min: .5, max: 3600, value: q.hold, change: hold => patch({ hold }) })),
                    h("label", null,
                        "Chorégraphie",
                        h("select", { value: q.fx || 'none', onChange: e => patch({ fx: e.target.value }) }, Object.entries(fx).map(([v, n]) => h("option", { key: v, value: v }, n)))),
                    h("label", null,
                        "Effet de plateau",
                        h("select", { value: q.fall || 'none', onChange: e => patch({ fall: e.target.value }) },
                            h("option", { value: "none" }, "Aucun"),
                            h("option", { value: "flies" }, "Lucioles"),
                            h("option", { value: "gold" }, "Fontaines d’or"),
                            h("option", { value: "snow" }, "Neige"),
                            h("option", { value: "paper" }, "Confettis"))),
                    q.fall && q.fall !== 'none' && h("label", null,
                        "Éclat des particules",
                        h("input", { type: "range", min: 0, max: 1, step: ".01", value: q.density ?? .85, onChange: e => patch({ density: +e.target.value }) })),
                    ['speed', 'gain'].map(k => h("label", { key: k },
                        k === 'speed' ? 'Vitesse' : 'Niveau',
                        " · ",
                        Math.round(100 * (q[k] ?? 1)),
                        " %",
                        h("input", { type: "range", min: 0, max: k === 'speed' ? 3 : 1, value: q[k] ?? 1, step: ".01", onChange: e => patch({ [k]: +e.target.value }) }))),
                    h("button", { className: "chip", onClick: () => start(offsets[i]) }, "Tester cette entrée"),
                    h("h3", null, "Calage au tempo"),
                    h("div", { className: "line" },
                        h("button", { className: "chip", onClick: tapTempo }, "Tap"),
                        h("input", { type: "number", "aria-label": "Tempo", min: "30", max: "240", value: bpm, onChange: e => tempo(+e.target.value) }),
                        h("small", null, "BPM"),
                        [4, 8, 16].map(n => h("button", { key: n, className: "chip", onClick: () => patch({ hold: dec(60 * n / clamp(bpm, 30, 240)) }) }, n))),
                    h("small", null, "4, 8 ou 16 temps de maintien.")),
                h("h3", null, "Bande-son"),
                h("select", { "aria-label": "Musique", value: sound, onChange: e => { halt(); closeAudio(); setSound(e.target.value); s.update({ shows: shows.map(x => x.id === show.id ? { ...x, music: e.target.value } : x) }); } },
                    h("option", { value: "" }, "Silence"),
                    SHOWS.slice(0, 6).map(x => h("option", { key: x.id, value: x.id },
                        x.name,
                        " · ",
                        x.bpm,
                        " BPM")),
                    track && h("option", { value: "file" }, track)),
                h("label", { className: "chip" },
                    h(Music2, null),
                    "Choisir un fichier audio",
                    h("input", { hidden: true, type: "file", accept: "audio/*", onChange: e => { let f = e.target.files[0]; if (!f)
                            return; halt(); closeAudio(); media.current = new Audio(URL.createObjectURL(f)); file(f.name); setSound('file'); s.update({ shows: shows.map(x => x.id === show.id ? { ...x, music: '' } : x) }); e.target.value = ''; } })),
                h("small", null, "Le fichier local suit la frise et reste disponible tant que la conduite est ouverte. Les musiques de synthèse accompagnent librement la lecture. Le projet conserve la musique de synthèse choisie. Les fichiers audio personnels restent séparés."))));
}

return {
  stripe,
  Score,
};
});

/* Lumière — Espace Spectacles : 18 programmes à lancer.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('spectacles', function (interne) {
const { h, Fragment } = preact;
const { useEffect, useRef, useState } = preactHooks;
const { Disc3, Guitar, ListVideo, Repeat, RotateCcw, SkipForward, Volume2, VolumeX } = interne.icones;
const { Music, MusiqueSeconde: Early, AudioEngine } = interne.musiques;
const { SHOWS } = interne.programmes;
const { pad, blank, group, fixture, clamp, CT, PROFILE_MAP } = interne.modele;
const { StageControls } = interne.atelier;
const { Viewport, IconBtn } = interne.interface;

// ---------------------------------------------------------------------------
// src/components/Demos (d'origine) — espace Spectacles
// ---------------------------------------------------------------------------
const format = (time) => `${Math.floor(time / 60)}:${pad(Math.floor(time % 60))}`;
const colors = ['#fd68aa', '#ffbb62', '#7fa1ff', '#41eeee', '#ff594d', '#bb81fb'];
function Demos({ studio: s }) {
    const [show, set] = useState(SHOWS[0]), [start, reset] = useState(0), [haze, adjust] = useState(SHOWS[0].haze), [all, playlist] = useState(false);
    const [volume, vol] = useState(false), projectionTime = useRef(0);
    const [caption, announce] = useState(''), [elapsed, seek] = useState(0);
    const last = useRef(-1), label = useRef('');
    const [initialPlan] = useState(() => show.plan());
    const rigs = useRef(initialPlan);
    const music = useRef(null);
    function play(next) {
        projectionTime.current = 0;
        set(next);
        if (next.retro)
            vol(false);
        adjust(next.haze);
        reset((n) => n + 1);
        s.setPlaying(true);
        rigs.current = next.plan();
        last.current = -1;
        label.current = '';
    }
    const next = () => play(SHOWS[(SHOWS.indexOf(show) + 1) % SHOWS.length]);
    useEffect(() => {
        const audio = show.retro ? new RetroSound() : show.second ? new Early() : new Music();
        music.current = audio;
        audio.setMuted(s.muted);
        audio.start(show.style, show.bpm, show.layers, show.loop);
        return () => audio.stop();
    }, [show, start]);
    useEffect(() => {
        music.current?.setMuted(s.muted);
    }, [s.muted]);
    useEffect(() => {
        music.current?.setPaused(!s.playing);
    }, [s.playing, show, start]);
    function capture() {
        const scene = blank(show.room, show.name + ' · ' + format(elapsed));
        scene.haze = haze;
        const club = show.room === 'club';
        for (const src of rigs.current) {
            const pr = PROFILE_MAP[src.profileId];
            if (!pr)
                continue;
            const tag = pr.family === 'motorise' ? 'Lyres et scanners' : pr.kind === 'laser' ? 'Lasers' : pr.family === 'fixe' ? 'Sources fixes' : 'Effets';
            let g = scene.groups.find(x => x.name === tag);
            if (!g) {
                g = group(tag);
                scene.groups.push(g);
            }
            const y = src.y + (src.y < 170 ? (club ? 125 : 96) : src.y >= 300 ? 60 : 0);
            let r = fixture(scene, src.profileId, y > 470 ? 'ground' : 'hang', src.x, y);
            r.groupId = g.id;
            for (const [k, spec] of Object.entries(CT)) {
                const val = src.p[k];
                if (!Number.isFinite(val))
                    continue;
                const max = k === 'pattern' && pr.kind === 'laser' ? 90 : spec.max;
                r.p[k] = clamp(spec.step === 1 ? Math.round(val) : val, spec.min, max);
            }
            r.aimX = clamp(src.aimX + r.p.pan * (club ? 620 : 700), 25, 1575);
            r.aimY = clamp(src.aimY + r.p.tilt * (club ? 230 : 300) + (club ? 76 : 106), 40, 850);
            r.p.pan = 0;
            r.p.tilt = 0;
            if (pr.kind === 'laser') {
                r.laserMode = 'pattern';
                r.aimY = 375;
            }
            scene.rigs.push(r);
        }
        s.update({ scenes: [...s.project.scenes, scene] });
        s.notify('Scène mémorisée · ' + scene.name);
    }
    const sound = (h(IconBtn, { label: s.muted ? 'Activer le son' : 'Couper le son', onClick: () => s.setMuted(!s.muted) }, s.muted ? h(VolumeX, null) : h(Volume2, null)));
    return (h("main", { className: "workspace demos" },
        h("div", { className: "stage-column" },
            h("div", { className: "editor-bar" },
                h("span", { className: "section-name" },
                    h(ListVideo, null),
                    show.name),
                h("span", { className: "separator" }),
                h("div", { className: "cue-label" }, caption),
                h("i", { className: "spacer" }),
                !show.retro && h("button", { className: "chip", title: "Enregistrer cet instant comme scène", onClick: capture }, "Capturer"),
                !show.retro && h("button", { className: "chip", "aria-pressed": volume, onClick: () => vol(!volume) }, volume ? 'Volume 3D' : 'Décor'),
                h(IconBtn, { label: "Recommencer", onClick: () => play(show) },
                    h(RotateCcw, null)),
                h(IconBtn, { label: "Spectacle suivant", onClick: next },
                    h(SkipForward, null))),
            h(Viewport, { clockRef: projectionTime, key: String(volume), sceneKey: show.id + start, frame: {
                    room: show.room,
                    env: { ...s.options, haze, turbulence: show.turbulence },
                    quality: s.options.quality,
                    rigs: rigs.current,
                    demo: true, retro: show.retro, gpu: volume && !show.retro ? show.scene : undefined,
                }, playing: s.playing, update: (t, f) => {
                    if (t >= show.loop && all) {
                        next();
                        return f;
                    }
                    const seconds = Math.floor(t % show.loop);
                    if (last.current > seconds)
                        rigs.current = show.plan();
                    if (seconds !== last.current) {
                        last.current = seconds;
                        seek(seconds);
                    }
                    const section = show.update(t, rigs.current);
                    if (label.current !== section.cue) {
                        label.current = section.cue;
                        announce(section.cue);
                    }
                    const blackout = !show.retro && rigs.current.every((r) => r.p.dim <= 0.002);
                    return {
                        ...f,
                        env: { ...f.env, plumePulse: section.plume ?? 0, gapMode: section.gap ?? 0 },
                        rigs: rigs.current,
                        blackout,
                    };
                } },
                h(StageControls, { studio: s, haze: haze, onHaze: adjust }, sound)),
            h("div", { className: "demo-info" },
                h("div", { className: "progress-track" },
                    h("i", { style: { width: `${(elapsed / show.loop) * 100}%` } })),
                h("div", { className: "flex justify-between items-center gap-3" },
                    h("h2", null, show.name),
                    h("span", { className: "time-code" },
                        format(elapsed),
                        " ",
                        h("span", null,
                            "/ ",
                            format(show.loop)))),
                h("p", null, show.tagline))),
        h("aside", { className: "inspector" },
            h("div", { className: "inspector-head" },
                h("h2", null, "Spectacles"),
                h("small", null, SHOWS.length)),
            h("div", { className: "inspector-scroll demo-list" }, ['concert', 'club'].map((room, i) => (h("section", { key: room },
                h("h3", null,
                    i ? h(Disc3, null) : h(Guitar, null),
                    i ? 'Club' : 'Concert'),
                SHOWS.filter((sh) => sh.room === room).map((sh, j) => (h("button", { type: "button", "aria-current": show === sh, onClick: () => play(sh), key: sh.id },
                    h("span", { className: `mini-room ${room}`, style: { backgroundColor: colors[(i * 3 + j) % colors.length] } }),
                    h("span", null,
                        sh.name,
                        h("small", null, sh.subtitle))))))))),
            h("div", { className: "inspector-foot actions" },
                h("button", { className: `btn plain full ${all ? 'highlighted' : ''}`, "aria-pressed": all, onClick: () => playlist(!all) },
                    h(Repeat, null),
                    "Enchaîner les ",
                    SHOWS.length,
                    " spectacles")))));
}

class RetroSound extends AudioEngine {
    silent = false;
    setMuted(m) { this.silent = m; if (this.master)
        this.master.gain.value = m ? 0 : .45; }
    start(room) { super.start(room); this.setMuted(this.silent); }
    setPaused(p) { if (p)
        this.ctx?.suspend();
    else
        this.ctx?.resume(); }
    stop() { super.stop(); this.ctx?.close(); }
}

return {
  Demos,
};
});

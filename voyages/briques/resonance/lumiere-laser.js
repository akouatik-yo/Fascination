/* Lumière — Espace Laser : texte, emojis et 91 motifs.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('laser', function (interne) {
const { h, Fragment } = preact;
const { useEffect, useState } = preactHooks;
const { memo } = preactCompat;
const { Check, ChevronLeft, ChevronRight, FastForward, Plus, RotateCcw, Save, ScanLine } = interne.icones;
const { LASER_CATEGORY_LABEL, LASER_PATTERNS } = interne.lasers;
const { fixture, pad } = interne.modele;
const { position, Viewport, IconBtn, Select } = interne.interface;
const { Parameters, StageControls } = interne.atelier;

// ---------------------------------------------------------------------------
// src/components/LaserStudio (d'origine) — espace Laser
// ---------------------------------------------------------------------------
const Shape = memo(function Shape({ index }) {
    const pat = LASER_PATTERNS[index];
    const pts = pat.build(0.74, 0.6);
    return (h("svg", { viewBox: "-112 -106 224 212", fill: "none", stroke: "currentColor", strokeWidth: "5", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
        h("path", { d: pts.map((p) => (p.blank ? 'M' : 'L') + `${Math.round(p.x * 96)} ${Math.round(p.y * 96)}`).join(' ') })));
});
const names = ['Air clair', 'Brume fine', 'Volute dense', 'Trouée'];
const fogs = [
    { haze: 0, plumePulse: 0, gapMode: 0 },
    { haze: 0.36, plumePulse: 0.2, gapMode: 0 },
    { haze: 0.84, plumePulse: 1, gapMode: 0 },
    { haze: 0.66, plumePulse: 0.44, gapMode: 1 },
];
function FogChoices({ haze, choose }) {
    return (h(Select, { label: "Préréglage de brume", className: "short-select", value: fogs.findIndex((n) => n.haze === haze.haze && n.gapMode === haze.gapMode), onChange: (n) => choose(+n) },
        h("option", { value: -1, disabled: true }, "Atmosphère"),
        names.map((n, i) => (h("option", { key: i, value: i }, n)))));
}
function LaserStudio({ studio: s }) {
    const existing = s.rig?.profileId === 'laser_sim' ? s.rig : undefined;
    const init = () => existing ?? fixture(s.look, 'laser_sim');
    const [r, set] = useState(init);
    const [auto, start] = useState(false), [cat, filter] = useState('all');
    const [fog, changeFog] = useState({ ...fogs[1], haze: 0.57 });
    const pattern = r.laserMode === 'pattern';
    const index = r.p.pattern;
    const choices = LASER_PATTERNS.filter((p) => cat === 'all' || p.category === cat);
    const change = (patch) => {
        set((prev) => ({ ...prev, ...patch }));
        if (patch.laserMode === 'text')
            start(false);
    };
    const choose = (value) => {
        change({ laserMode: 'pattern', p: { ...r.p, pattern: value } });
    };
    const step = (n) => {
        const at = choices.findIndex((p) => p.id === index);
        choose(choices[at < 0 ? 0 : (at + n + choices.length) % choices.length].id);
    };
    useEffect(() => {
        if (!auto || !s.playing)
            return;
        const id = window.setTimeout(() => step(1), 5200);
        return () => clearTimeout(id);
    }, [auto, cat, s.playing, r]);
    const title = pattern ? LASER_PATTERNS[index].name : 'Texte libre';
    return (h("main", { className: "workspace laser-studio" },
        h("div", { className: "stage-column" },
            h("div", { className: "editor-bar" },
                h("span", { className: "section-name" },
                    h(ScanLine, null),
                    title),
                h("i", { className: "spacer" }),
                h(FogChoices, { haze: fog, choose: (n) => changeFog(fogs[n]) }),
                h(IconBtn, { label: "Réinitialiser le laser", onClick: () => {
                        set(init());
                        start(false);
                    } },
                    h(RotateCcw, null))),
            h(Viewport, { frame: {
                    room: s.look.room,
                    rigs: [{ ...r, enabled: true }],
                    env: { ...s.options, ...fog },
                    quality: s.options.quality,
                }, playing: s.playing, selected: r.id, guides: s.guides, move: (_, p, aim) => change(position(r, p, aim)) },
                h(StageControls, { studio: s, haze: fog.haze, onHaze: (haze) => changeFog({ ...fog, haze }), aim: true })),
            h("section", { className: "patterns" },
                h("div", { className: "bank-bar" },
                    h("h3", null,
                        "Motifs ",
                        h("small", null, LASER_PATTERNS.length)),
                    h(Select, { label: "Famille des motifs", value: cat, className: "short-select", onChange: filter },
                        h("option", { value: "all" }, "Toutes les familles"),
                        Object.keys(LASER_CATEGORY_LABEL).map((c) => (h("option", { key: c, value: c }, LASER_CATEGORY_LABEL[c])))),
                    h("i", { className: "spacer" }),
                    h(IconBtn, { label: "Motif précédent", onClick: () => step(-1) },
                        h(ChevronLeft, null)),
                    h(IconBtn, { label: "Motif suivant", onClick: () => step(1) },
                        h(ChevronRight, null)),
                    h("button", { className: 'btn plain' + (auto ? ' highlighted' : ''), "aria-pressed": auto, onClick: () => {
                            if (!pattern)
                                choose(choices[0].id);
                            start(!auto);
                        } },
                        h(FastForward, null),
                        "Auto")),
                h("div", { className: "pattern-grid" }, choices.map((p) => (h("button", { key: p.id, "aria-label": `Motif ${p.id + 1} : ${p.name}`, "aria-current": pattern && p.id === index, title: p.transform, onClick: () => {
                        start(false);
                        choose(p.id);
                    } },
                    h(Shape, { index: p.id }),
                    h("small", null, pad(p.id + 1)),
                    h("span", null, p.name))))))),
        h("aside", { className: "inspector" },
            h("div", { className: "inspector-head" },
                h("h2", null, "Atelier laser"),
                h("small", null, "RGB")),
            h("div", { className: "inspector-scroll" },
                h(Parameters, { r: r, change: change, strobe: false, custom: true }),
                h("p", { className: "hint inspector-block" }, pattern
                    ? LASER_PATTERNS[index].transform
                    : 'Les contours des lettres et des emojis sont balayés sans trait de liaison. Déplacez la source ou faites glisser le dessin.')),
            h("div", { className: "inspector-foot actions" }, existing ? (h(Fragment, null,
                h(IconBtn, { label: "Ajouter un autre laser", onClick: () => s.pick('laser_sim', r.mount, r) },
                    h(Plus, null)),
                h("button", { className: "btn primary", onClick: () => {
                        s.edit({ ...r, enabled: true });
                        s.navigate('atelier');
                        s.notify('Laser mis à jour');
                    } },
                    h(Check, null),
                    "Appliquer à ",
                    existing.label))) : (h("button", { className: "btn primary full", onClick: () => s.pick('laser_sim', r.mount, r) },
                h(Save, null),
                "Placer dans la scène"))))));
}

return {
  FogChoices,
  fogs,
  LaserStudio,
};
});

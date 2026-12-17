/* Lumière — Espace Catalogue : 26 appareils à essayer.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('catalogue', function (interne) {
const { h, Fragment } = preact;
const { useEffect, useMemo, useRef, useState } = preactHooks;
const { ArrowLeft, BetweenHorizontalStart, Boxes, ChevronRight, Circle, Plus, RotateCcw } = interne.icones;
const { blank, fixture, pad, PROFILE_MAP, COMPARE_SCENE, referenceCompareRigs } = interne.modele;
const { WebGLStageRenderer } = interne.moteurV2;
const { position, Gear, IconBtn, Segments, Select, Viewport } = interne.interface;
const { Parameters, StageControls } = interne.atelier;
const { FogChoices, fogs } = interne.laser;
const { Library } = interne.dialogues;

// ---------------------------------------------------------------------------
// src/components/Catalog (d'origine) — espace Catalogue
// ---------------------------------------------------------------------------
function apparatus(pr, room, x = 800) {
    const r = fixture(blank(room, ''), pr, 'hang', x);
    if (pr === 'laser_sim')
        r.laserMode = 'pattern';
    r.aimX = x;
    return r;
}
function references() {
    return referenceCompareRigs().map((r, i) => ({
        ...r,
        label: ['Beam', 'Wash', 'Découpe'][i],
        y: 170,
        aimY: i === 2 ? 470 : 674,
        tag: 'custom',
        aimX: i === 2 ? 1184 : r.x + 29,
        p: { ...r.p, ...(i === 2 ? { zoom: 0.85 } : {}) },
    }));
}
// Preserve the actual V2 reference pass (including its V1 simulation), not a still image.
function Reference({ studio: s, rigs, legacy, white, sweep, fog, adjust, }) {
    const view = useRef(null);
    const [error, fail] = useState(false);
    const now = useRef({ s, rigs, white, legacy, sweep, fog });
    now.current = { s, rigs, white, legacy, sweep, fog };
    useEffect(() => {
        let engine;
        try {
            engine = new WebGLStageRenderer(view.current);
        }
        catch {
            fail(true);
            return;
        }
        let last = performance.now(), t = 0, raf = 0;
        const animate = (stamp) => {
            const { s, rigs, legacy, white, sweep, fog } = now.current;
            if (stamp - last > 42) {
                if (s.playing)
                    t += (stamp - last) * 0.001;
                last = stamp;
                const test = referenceCompareRigs();
                test.forEach((item, i) => {
                    item.p = { ...rigs[i].p };
                    if (sweep)
                        item.p.pan = 0.33 * Math.sin(t * 0.5 + i);
                });
                try {
                    engine.render(t, COMPARE_SCENE, test, {
                        ...s.options,
                        ...fog,
                        whiteOnly: white,
                        renderMode: legacy ? 'v1' : 'v2',
                    });
                }
                catch {
                    fail(true);
                    return;
                }
            }
            raf = requestAnimationFrame(animate);
        };
        raf = requestAnimationFrame(animate);
        return () => {
            cancelAnimationFrame(raf);
            engine.dispose();
        };
    }, []);
    return (h("div", { className: "viewport" },
        h("canvas", { className: "size-full", ref: view }),
        error && h("p", { className: "stage-tip" }, "WebGL indisponible. Sélectionnez le rendu V3."),
        h(StageControls, { studio: s, haze: fog.haze, onHaze: adjust })));
}
function Catalog({ studio: s }) {
    const [rigs, update] = useState([]), [idx, select] = useState(0);
    const [white, allWhite] = useState(false), [sweep, setAuto] = useState(false);
    const [fog, changeFog] = useState({ ...fogs[1], haze: 0.55 });
    const [room, setRoom] = useState('concert');
    const [version, setVersion] = useState('v3');
    const r = rigs[idx];
    const comparing = rigs.length === 3;
    const model = r && PROFILE_MAP[r.profileId];
    const patch = (index, part) => update((old) => old.map((rig, i) => (i === index ? { ...rig, ...part } : rig)));
    const options = useMemo(() => Object.values(PROFILE_MAP), []);
    const compare = () => {
        select(0);
        setRoom('concert');
        setVersion('v3');
        setAuto(false);
        allWhite(true);
        update(references());
    };
    if (!rigs.length)
        return (h("main", { className: "catalog-page" },
            h("div", { className: "editor-bar" },
                h("span", { className: "section-name" },
                    h(Boxes, null),
                    "Catalogue des appareils ",
                    h("small", null, options.length)),
                h("i", { className: "spacer" }),
                h("button", { className: "btn plain", onClick: compare },
                    h(BetweenHorizontalStart, null),
                    "Banc de comparaison")),
            h(Library, { pick: (pr) => {
                    update([apparatus(pr, room)]);
                    select(0);
                    allWhite(false);
                    setAuto(false);
                } })));
    return (h("main", { className: "workspace catalog-preview" },
        h("div", { className: "stage-column" },
            h("div", { className: "editor-bar" },
                h(IconBtn, { label: "Retour au catalogue", onClick: () => update([]) },
                    h(ArrowLeft, null)),
                h("span", { className: "section-name" }, comparing ? 'Comparaison' : 'Aperçu'),
                h("i", { className: "spacer" }),
                comparing ? (h(Select, { label: "Version du banc", className: "short-select", value: version, onChange: setVersion },
                    h("option", { value: "v3" }, "Rendu V3"),
                    h("option", { value: "v2" }, "Rendu V2"),
                    h("option", { value: "v1" }, "V1 simulée"))) : (h(Select, { label: "Décor", className: "short-select", value: room, onChange: (v) => setRoom(v) },
                    h("option", { value: "concert" }, "Concert"),
                    h("option", { value: "club" }, "Club"))),
                h(FogChoices, { haze: fog, choose: (n) => changeFog(fogs[n]) }),
                h("button", { type: "button", className: 'btn plain' + (white ? ' highlighted' : ''), "aria-pressed": white, title: "Tester les optiques en blanc", onClick: () => allWhite(!white) },
                    h(Circle, { fill: "currentColor" }),
                    "Blanc")),
            comparing && version !== 'v3' ? (h(Reference, { studio: s, rigs: rigs, fog: fog, adjust: (haze) => changeFog({ ...fog, haze }), white: white, sweep: sweep, legacy: version === 'v1' })) : (h(Viewport, { frame: { room, env: { ...s.options, ...fog, whiteOnly: white }, rigs, quality: s.options.quality }, selected: r.id, playing: s.playing, onSelect: (id) => select(rigs.findIndex((v) => v.id === id)), guides: s.guides, move: (source, p, aim) => {
                    setAuto(false);
                    patch(rigs.indexOf(source), position(source, p, aim));
                }, update: (t, f) => sweep
                    ? {
                        ...f,
                        rigs: f.rigs.map((v, k) => ({
                            ...v,
                            p: {
                                ...v.p,
                                pan: 0.17 * Math.sin(t * 0.62 + k * 0.8),
                                zoom: v.p.zoom + 0.18 * Math.sin(t * 0.57 + k),
                            },
                        })),
                    }
                    : f },
                h(StageControls, { studio: s, aim: true, haze: fog.haze, onHaze: (haze) => changeFog({ ...fog, haze }) }))),
            h("div", { className: "preview-bottom" },
                comparing ? (h("div", { className: "flex gap-3 items-center wrap-row" },
                    h(Segments, { label: "Appareil du banc", value: String(idx), onChange: (v) => select(+v), items: rigs.map((v, k) => [String(k), `${pad(k + 1)} · ${v.label}`]) }),
                    h("button", { className: 'btn plain' + (sweep ? ' highlighted' : ''), onClick: () => setAuto(!sweep) }, "Balayage auto"))) : (h("label", { className: "compare-choice" },
                    h("span", null, "Comparer avec"),
                    h(Select, { label: "Comparer avec", value: rigs[1]?.profileId || '', onChange: (v) => {
                            select(0);
                            update(v
                                ? [{ ...rigs[0], x: 493, aimX: 493 }, apparatus(v, room, 1107)]
                                : [{ ...rigs[0], x: 800, aimX: 800 }]);
                        } },
                        h("option", { value: "" }, "Aucun autre appareil"),
                        options
                            .filter((n) => n.id !== rigs[0].profileId)
                            .map((n) => (h("option", { key: n.id, value: n.id }, n.name)))),
                    rigs.length > 1 && (h("button", { className: "btn plain", onClick: () => select(1 - idx) },
                        "Modifier ",
                        idx === 0 ? 'à droite' : 'à gauche')))),
                h("div", { className: "facts" },
                    h(Gear, { profile: r.profileId }),
                    h("div", null,
                        h("h3", null, model.name),
                        h("p", null, model.signature),
                        h("small", null,
                            model.narrow,
                            "° à ",
                            model.wide,
                            "°",
                            model.oflRef ? ` · ${model.oflRef}` : '')),
                    !comparing && (h("button", { className: "subtle ml-auto", onClick: compare },
                        "Banc de référence",
                        h(ChevronRight, null)))))),
        h("aside", { className: "inspector" },
            h("div", { className: "inspector-head" },
                h("h2", null, "Paramètres"),
                h(IconBtn, { label: "Réinitialiser", onClick: () => {
                        if (comparing)
                            compare();
                        else
                            patch(idx, apparatus(r.profileId, room, r.x));
                    } },
                    h(RotateCcw, null))),
            h("div", { className: "inspector-scroll", key: r.id },
                h(Parameters, { r: r, change: (p) => {
                        setAuto(false);
                        if (p.p && (p.p.hue !== r.p.hue || p.p.sat !== r.p.sat || p.p.temp !== r.p.temp))
                            allWhite(false);
                        patch(idx, p);
                    }, strobe: s.options.strobeOn })),
            h("div", { className: "inspector-foot actions" },
                h("button", { className: "btn primary full", onClick: () => s.pick(r.profileId, 'hang', r) },
                    h(Plus, null),
                    "Ajouter à ma scène")))));
}

return {
  Catalog,
};
});

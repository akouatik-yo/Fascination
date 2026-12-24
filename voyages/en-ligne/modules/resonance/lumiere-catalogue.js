/* Lumière — Espace Catalogue : 26 appareils à essayer.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('catalogue', function (interne) {
const { h, Fragment } = preact;
const { useEffect, useMemo, useRef, useState } = preactHooks;
const { ArrowLeft, BetweenHorizontalStart, Boxes, ChevronRight, Circle, Plus, RotateCcw } = interne.icones;
const { blank, fixture, pad, PROFILE_MAP, referenceCompareRigs, LIEUX } = interne.modele;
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
// photo de l'appareil refaite au même éclairage (fond transparent) si elle existe, sinon la vignette d'origine
function Photo({ profile }) {
    const src = (interne.donnees.images.appareilsParProfil || {})[profile];
    return src ? h("img", { src, alt: "", draggable: false, className: "gear", style: { objectFit: 'contain' } }) : h(Gear, { profile });
}
function Catalog({ studio: s }) {
    const [rigs, update] = useState([]), [idx, select] = useState(0);
    const [white, allWhite] = useState(false), [sweep, setAuto] = useState(false);
    const [fog, changeFog] = useState({ ...fogs[1], haze: 0.55 });
    const [room, setRoom] = useState('concert');
    const r = rigs[idx];
    const comparing = rigs.length === 3;
    const model = r && PROFILE_MAP[r.profileId];
    const patch = (index, part) => update((old) => old.map((rig, i) => (i === index ? { ...rig, ...part } : rig)));
    const options = useMemo(() => Object.values(PROFILE_MAP), []);
    const compare = () => {
        select(0);
        setRoom('concert');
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
                h(Select, { label: "Lieu", className: "short-select", value: room, onChange: (v) => setRoom(v) },
                    Object.entries(LIEUX).map(([id, l]) => h("option", { key: id, value: id }, l.nom))),
                h(FogChoices, { haze: fog, choose: (n) => changeFog(fogs[n]) }),
                h("button", { type: "button", className: 'btn plain' + (white ? ' highlighted' : ''), "aria-pressed": white, title: "Tester les optiques en blanc", onClick: () => allWhite(!white) },
                    h(Circle, { fill: "currentColor" }),
                    "Blanc")),
            h(Viewport, { frame: { room, env: { ...s.options, ...fog, whiteOnly: white }, rigs, quality: s.options.quality }, selected: r.id, playing: s.playing, onSelect: (id) => select(rigs.findIndex((v) => v.id === id)), guides: s.guides, move: (source, p, aim) => {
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
                h(StageControls, { studio: s, aim: true, haze: fog.haze, onHaze: (haze) => changeFog({ ...fog, haze }) })),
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
                    h(Photo, { profile: r.profileId }),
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

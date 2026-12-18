/* Lumière — Espace Conduite : éditeur de spectacle (tableaux, transitions, chorégraphies).
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('conduite', function (interne) {
const { h, Fragment } = preact;
const { useEffect, useRef, useState } = preactHooks;
const { Plus, Repeat2 } = interne.icones;
const { sequenceFrame, fx, createSequence, cue, id, pad, colorOf, transform } = interne.modele;
const { Viewport, resolved } = interne.interface;
const { StageControls } = interne.atelier;

// ---------------------------------------------------------------------------
// src/components/Score (d'origine) — espace Conduite
// ---------------------------------------------------------------------------
function stripe(l) {
    const cs = l.rigs.filter(r => r.p.dim > .02 && r.enabled !== false).map(r => colorOf(r));
    return 'linear-gradient(110deg,' + (cs.length > 1 ? cs.join(',') : ((cs[0] || '#484050') + ',#151323')) + ')';
}
// La conduite est éditée par le compositeur générique (briques/artifice/compositeur.js) : frise et vue liste, fondu,
// style, maintien calé en temps, tester, dupliquer, musique et tempo. Chaque tableau y est un élément de type « etat »
// (d.etat = la scène capturée) ; la conduite Lumière (tableaux) reste le format gardé dans le projet.
const STYLE_VERS = { smooth: 'velours', linear: 'lineaire', rise: 'accelere', land: 'decelere', night: 'noir', cut: 'coupe' };
const STYLE_DE = { velours: 'smooth', lineaire: 'linear', accelere: 'rise', decelere: 'land', noir: 'night', coupe: 'cut' };
const REGLES = {
    rigs: { type: 'collection', id: 'id', nature: ['profileId', 'p.gobo', 'laserMode', 'message', 'p.pattern'], opacite: 'p.dim' },
    groups: { type: 'collection', id: 'id', regles: { level: 'niveau', enabled: 'bascule' } },
    room: 'bascule', haze: 'nombre', name: 'bascule', id: 'bascule',
};
function couleurDe(look) {
    const r = look.rigs.filter((x) => x.enabled !== false).sort((a, b) => b.p.dim - a.p.dim)[0];
    return r ? colorOf(r) : '#8a8f9c';
}
function programmeDe(show) {
    let t = 0;
    const elements = show.cues.map((q, i) => {
        const fondu = q.style === 'cut' ? 0 : q.fade;
        const el = { id: i + 1, t: +t.toFixed(3), piste: 'lumieres', ancre: 'debut', d: {
                type: 'etat', nom: q.name, couleur: couleurDe(q.look), fondu, maintien: q.hold, style: STYLE_VERS[q.style || 'smooth'] || 'velours',
                etat: q.look, fx: q.fx, fall: q.fall, density: q.density, speed: q.speed, gain: q.gain, cue: q.id,
            } };
        t += fondu + q.hold;
        return el;
    });
    return { format: 'voyages-compositeur', version: 1, titre: show.name, duree: t, tempo: show.tempo || null, musique: null, elements, marqueurs: [], sections: [], hote: { lumiere: { conduite: show.id } } };
}
function tableauxDe(comp) {
    const vus = new Set();
    return comp.etatsDe('lumieres').map((el) => {
        const d = el.d;
        let cid = d.cue;
        if (!cid || vus.has(cid)) cid = id();
        vus.add(cid);
        return { id: cid, name: d.nom || d.etat.name, look: d.etat, hold: Math.max(0.5, +d.maintien || 0.5), fade: +d.fondu || 0,
            style: STYLE_DE[d.style] || 'smooth', fx: d.fx, fall: d.fall, density: d.density, speed: d.speed, gain: d.gain };
    });
}
const signature = (cues) => JSON.stringify(cues.map((q) => [q.id, q.name, q.hold, q.fade, q.style, q.fx, q.fall, q.density, q.speed, q.gain, q.look && q.look.name, q.look && q.look.rigs.length, q.look && q.look.haze]));
function Score({ studio: s }) {
    const { shows, showId, scenes } = s.project;
    const show = shows.find(a => a.id === showId) || shows[0], list = show.cues;
    const [origin, pick] = useState('draft'), [selected, select] = useState(0), [running, run] = useState(false), [, tick] = useState(0);
    const hote = useRef(null), compRef = useRef(null), tRef = useRef(0), avant = useRef(performance.now()), sigRef = useRef(''), vivant = useRef({ s, show });
    vivant.current = { s, show };
    const i = Math.min(selected, Math.max(0, list.length - 1)), q = list[i];
    const source = origin === 'draft' ? s.look : scenes.find(l => l.id === origin) || s.look;
    // le compositeur, créé une fois
    useEffect(() => {
        if (!window.COMPOSITEUR)
            return undefined;
        const comp = window.COMPOSITEUR.creer({
            hote: hote.current,
            pistes: [{ id: 'lumieres', nom: 'Lumières', court: 'Lum.' }],
            disposition: 'empiler',
            duree: (el) => (+el.d.fondu || 0) + (+el.d.maintien || 0),
            jouer: () => { },
            aller: (t) => { tRef.current = t; tick((n) => n + 1); },
            regles: REGLES,
            cle: 'voyages-lumiere-conduite',
            libelles: { repere: 'fin du fondu', debut: 'début', element: 'tableau', elements: 'tableaux' },
            surChange(raison) {
                if (raison === 'importer')
                    return;
                const { s: st, show: sh } = vivant.current;
                const cues = tableauxDe(comp);
                sigRef.current = signature(cues);
                const tempo = comp.programme && comp.programme.tempo;
                st.update({ shows: st.project.shows.map(x => x.id === sh.id ? { ...x, cues, tempo: tempo || undefined } : x) });
            },
            surSelection(ids) {
                const l = comp.etatsDe('lumieres'), n = l.findIndex(e => ids.includes(e.id));
                if (n >= 0)
                    select(n);
            },
            surLecture: (on) => run(!!on),
            surTemps: (t) => { tRef.current = t; if (!comp.enLecture()) tick((n) => n + 1); },
            toutJouer() { comp.boucle(false); comp.lire(0); vivant.current.s.fullscreen(); },
            // dans Résonance, la musique passe par la sortie commune (mixage, limiteur)
            audio: interne.audioHote ? () => ({ contexte: interne.audioHote.contexte, destination: interne.audioHote.entree }) : undefined,
        });
        compRef.current = comp;
        window.__conduite = comp; // pour les essais
        if (window.innerWidth < 900)
            comp.affichage && comp.affichage('liste');
        return () => { comp.activer && comp.activer(false); compRef.current = null; hote.current && (hote.current.textContent = ''); };
    }, []);
    // la conduite du projet → le programme (seulement quand elle a changé ailleurs : autre conduite, inspecteur)
    useEffect(() => {
        const comp = compRef.current;
        if (!comp)
            return;
        const sig = signature(list);
        if (sig === sigRef.current && comp.programme && comp.programme.hote && comp.programme.hote.lumiere && comp.programme.hote.lumiere.conduite === show.id)
            return;
        sigRef.current = sig;
        comp.importer(programmeDe(show), { sansMemo: true });
        const el = comp.etatsDe('lumieres')[i];
        if (el)
            comp.selection([el.id]);
        tick((n) => n + 1); // la scène montre le programme importé
    }, [show.id, signature(list)]);
    useEffect(() => { if (s.modal && compRef.current && compRef.current.enLecture()) compRef.current.pause(); }, [s.modal]);
    useEffect(() => {
        if (s.returnCue) {
            const n = list.findIndex(v => v.id === s.returnCue);
            if (n >= 0)
                select(n);
            s.setReturnCue('');
        }
    }, []);
    // ce que montre la scène à l'instant t du compositeur
    function image(t) {
        const comp = compRef.current;
        const vide = { ...resolved(s.look, s.options), blackout: true };
        if (!comp)
            return list.length ? sequenceFrame(show, s.look, 0, s.options) : vide;
        // à l'arrêt au tout début, on montre le premier tableau allumé (et non le noir d'où il part)
        const l = comp.etatsDe('lumieres');
        if (l.length && !comp.enLecture() && t < l[0].t + (+l[0].d.fondu || 0))
            t = l[0].t + (+l[0].d.fondu || 0) + 0.001;
        const r = comp.lireEtats(t, 'lumieres');
        if (!r.el)
            return vide;
        const look = comp.etatA(t, 'lumieres') || r.el.d.etat;
        return { ...transform(resolved(look, s.options), r.el.d, r.local), clock: t };
    }
    function write(patch) {
        s.update({ shows: shows.map(x => x.id === show.id ? { ...show, ...patch } : x) });
    }
    function patch(p) { if (q) write({ cues: list.map((c, j) => i === j ? { ...c, ...p } : c) }); }
    function changeShow(x, add = false) {
        if (compRef.current && compRef.current.enLecture()) compRef.current.pause();
        select(0);
        s.update({ showId: x.id, ...(add ? { shows: [...shows, x] } : {}) });
    }
    const M = window.MUSIQUES;
    return h("main", { className: "workspace score" },
        h("section", { className: "stage-column" },
            h("div", { className: "editor-bar" },
                h("select", { className: "opt", "aria-label": "Conduite active", value: show.id, onChange: e => changeShow(shows.find(x => x.id === e.target.value)) }, shows.map(x => h("option", { key: x.id, value: x.id }, x.name))),
                h("button", { className: "chip", "aria-label": "Nouvelle conduite", onClick: () => changeShow(createSequence('Ma conduite ' + (shows.length + 1)), true) },
                    h(Plus, null),
                    "Nouvelle"),
                h("i", { className: "spacer" }),
                h("button", { className: "chip", "aria-label": "Boucle", "aria-pressed": show.repeat, onClick: () => { write({ repeat: !show.repeat }); compRef.current && compRef.current.boucle(!show.repeat); } },
                    h(Repeat2, null)),
                h("button", { className: "chip hot", disabled: !list.length, onClick: () => compRef.current && compRef.current.toutJouer() }, "Tout jouer")),
            h(Viewport, { frame: image(tRef.current), playing: running, update: () => {
                    const comp = compRef.current, now = performance.now(), dt = Math.min(0.1, (now - avant.current) / 1000);
                    avant.current = now;
                    if (comp && comp.enLecture())
                        comp.maj(dt);
                    return image(comp ? comp.temps() : tRef.current);
                } },
                h(StageControls, { studio: s, hidePlay: true, haze: q?.look.haze ?? 0, onHaze: v => q && patch({ look: { ...q.look, haze: v } }) })),
            h("div", { className: "conduite-compo", ref: hote },
                !window.COMPOSITEUR && h("p", { className: "hint" }, "Le compositeur n’est pas chargé."))),
        h("aside", { className: "inspector" },
            h("div", { className: "inspector-scroll padpanel" },
                h("h3", null, "Ajouter un tableau"),
                h("div", { className: "line" },
                    h("select", { "aria-label": "Scène à ajouter", value: origin, onChange: e => pick(e.target.value) },
                        h("option", { value: "draft" }, "Atelier · ", s.look.name),
                        scenes.map(l => h("option", { key: l.id, value: l.id }, l.name))),
                    h("button", { className: "chip hot", onClick: () => { write({ cues: [...list, cue(source)] }); select(list.length); } },
                        h(Plus, null),
                        "Ajouter")),
                q && h("section", { key: q.id },
                    h("h3", null, "Tableau ", pad(i + 1), " · ", q.name),
                    h("small", null, "Capture · ", q.look.name),
                    h("div", { className: "line" },
                        h("button", { className: "chip", onClick: () => { s.enterCue(show, q); } }, "Ouvrir en atelier"),
                        h("button", { className: "chip", title: source.name, onClick: () => { patch({ look: source }); s.notify('Capture remplacée · ' + source.name); } }, "Remplacer par la sélection")),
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
                        h("input", { type: "range", min: 0, max: k === 'speed' ? 3 : 1, value: q[k] ?? 1, step: ".01", onChange: e => patch({ [k]: +e.target.value }) })))),
                M && h(Fragment, null,
                    h("h3", null, "Musique de l’appareil"),
                    h("select", { "aria-label": "Musique de l’appareil", value: "", onChange: e => { const id = e.target.value; const sp = M.SPECTACLES.find(x => x.id === id); if (sp && compRef.current) compRef.current.musiqueAppareil({ spectacle: id }, sp.nom + ' (musique de l’appareil)'); } },
                        h("option", { value: "" }, "Choisir…"),
                        M.SPECTACLES.map(x => h("option", { key: x.id, value: x.id }, x.nom, " · ", x.bpm, " BPM")))),
                h("small", null, "Fondu, style, maintien (en temps si un tempo est réglé), Tester, Dupliquer : dans la liste de la conduite. Un fichier de ton appareil se choisit par le menu Tempo et musique du compositeur ; il est gardé et son tempo est trouvé tout seul."))));
}

return {
  stripe,
  Score,
};
});

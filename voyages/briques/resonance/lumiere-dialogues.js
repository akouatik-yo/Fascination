/* Lumière — Fenêtres : scènes, appareils, groupes, réglages, projet.
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('dialogues', function (interne) {
const { h, Fragment } = preact;
const { useRef, useState } = preactHooks;
const { Check, ChevronRight, Download, Info, Plus, Save, Shield, Trash2, Upload, Zap } = interne.icones;
const { Credits, Help, fold, Gear, IconBtn, Modal, Range, SearchBar, Segments, Select, Toggle } = interne.interface;
const { colorOf, readProject, roomName, PROFILE_MAP, PROFILES, LIEUX } = interne.modele;
const { RoomIcon } = interne.atelier;

// ---------------------------------------------------------------------------
// src/components/Dialogs (d'origine) — fenêtres modales
// ---------------------------------------------------------------------------
function Library({ pick }) {
    const [family, setFamily] = useState('all'), [q, query] = useState('');
    const profiles = PROFILES.filter((p) => (family === 'all' || p.family === family) && fold(`${p.name} ${p.kind} ${p.id}`).includes(fold(q)));
    return (h(Fragment, null,
        h("div", { className: "library-tools" },
            h(SearchBar, { value: q, onChange: query, placeholder: "Rechercher un appareil…" }),
            h(Segments, { label: "Famille", items: [
                    ['all', 'Tous'],
                    ['fixe', 'Fixes'],
                    ['motorise', 'Motorisés'],
                    ['effet', 'Effets'],
                ], value: family, onChange: (k) => setFamily(k) })),
        h("div", { className: "device-library" },
            profiles.map((p) => (h("button", { key: p.id, className: "library-item", onClick: () => pick(p.id) },
                h(Gear, { profile: p.id }),
                h("span", null, p.name),
                h("small", null, p.family === 'fixe' ? 'Fixe' : p.family === 'effet' ? 'Effet' : 'Motorisé')))),
            !profiles.length && h("p", { className: "muted" }, "Aucun résultat."))));
}
function GroupForm({ studio: s }) {
    const existing = s.look.groups.find((g) => g.id === s.editing);
    const [name, setName] = useState(existing?.name ?? `Groupe ${s.look.groups.length + 1}`);
    const [members, setMembers] = useState(existing
        ? s.look.rigs.filter((r) => r.groupId === existing.id).map((r) => r.id)
        : s.editing && s.selected
            ? [s.selected]
            : []);
    return (h("form", { className: "dialog-stack", onSubmit: (e) => {
            e.preventDefault();
            if (name.trim())
                s.saveGroup(name.trim(), members);
        } },
        h("label", null,
            "Nom du groupe",
            h("input", { required: true, className: "input", value: name, onChange: (e) => setName(e.target.value), maxLength: 35 })),
        h("div", { className: "flex items-center justify-between" },
            h("span", null,
                "Appareils (",
                members.length,
                ")"),
            h("button", { type: "button", className: "text-action", onClick: () => setMembers(members.length === s.look.rigs.length ? [] : s.look.rigs.map((r) => r.id)) }, members.length === s.look.rigs.length ? 'Désélectionner' : 'Tout sélectionner')),
        h("div", { className: "member-list" }, s.look.rigs.map((r) => (h("label", { className: "row-item", key: r.id },
            h("input", { type: "checkbox", checked: members.includes(r.id), onChange: (e) => setMembers(e.target.checked ? [...members, r.id] : members.filter((mid) => mid !== r.id)) }),
            h(Gear, { profile: r.profileId, color: colorOf(r) }),
            h("span", null, r.label),
            h("small", { className: "ml-auto" }, s.look.groups.find((g) => r.groupId === g.id)?.name))))),
        h("p", { className: "hint" }, "Un appareil ne peut appartenir qu’à un groupe. L’ajouter ici le retirera de son groupe précédent."),
        h("div", { className: "flex flex-wrap items-center gap-2" },
            existing && (h("button", { className: "subtle danger", type: "button", onClick: () => s.saveGroup('', [], true) },
                h(Trash2, null),
                " Dissoudre")),
            h("button", { className: "btn primary ml-auto", disabled: !name.trim() },
                h(Check, null),
                existing ? 'Enregistrer' : 'Créer le groupe'))));
}
function SceneForm({ studio: s }) {
    const isNew = s.modal === 'create', exists = s.project.scenes.some((i) => i.id === s.look.id);
    const [room, setRoom] = useState('concert');
    const [name, setName] = useState(isNew ? '' : s.look.name);
    return (h("form", { className: "dialog-stack", onSubmit: (e) => {
            e.preventDefault();
            if (isNew)
                s.create(room, name);
            else
                s.save(name);
        } },
        h("label", null,
            "Nom de la scène",
            h("input", { name: "name", className: "input", placeholder: "Ma scène", required: !isNew, value: name, onChange: (e) => setName(e.target.value), maxLength: 52 })),
        isNew ? (h(Fragment, null,
            h("span", { className: "field-label" }, "Décor"),
            h("div", { className: "room-choices" }, Object.keys(LIEUX).map((r) => (h("button", { key: r, type: "button", className: r, "aria-pressed": r === room, onClick: () => setRoom(r) }, roomName(r))))),
            h("p", { className: "hint" }, "L’installation sera vide. Retrouve tes scènes enregistrées dans le menu de scène."),
            h("button", { type: "submit", className: "btn primary" },
                h(Plus, null),
                " Créer la scène"))) : (h(Fragment, null,
            h("p", { className: "muted" },
                roomName(s.look.room),
                " · ",
                s.look.rigs.length,
                " appareils · ",
                s.look.groups.length,
                " groupes"),
            h("div", { className: "flex flex-wrap justify-end gap-2" },
                exists && (h("button", { className: "btn plain", type: "button", onClick: () => s.save(name.trim() === s.look.name ? name + ' (copie)' : name, true) }, "Enregistrer une copie")),
                h("button", { type: "submit", className: "btn primary", disabled: !name.trim() },
                    h(Save, null),
                    " Enregistrer"))))));
}
function SceneList({ studio: s, pick, deletable = false, }) {
    return (h("div", { className: "scene-list" }, s.project.scenes.map((item) => (h("div", { key: item.id, className: "row-item" },
        h("button", { className: "row-main", onClick: () => pick(item) },
            h(RoomIcon, { room: item.room }),
            h("span", null,
                item.name,
                h("small", null,
                    roomName(item.room),
                    " · ",
                    item.rigs.length,
                    " appareils")),
            s.look.id === item.id && deletable ? h(Check, { className: "accent" }) : h(ChevronRight, null)),
        deletable && (h(IconBtn, { label: `Supprimer ${item.name}`, className: "danger", onClick: () => {
                s.setEditing(item.id);
                s.setModal('deleteScene');
            } },
            h(Trash2, null))))))));
}
function SettingsForm({ studio: s }) {
    const { options: o, config } = s;
    return (h("div", { className: "dialog-stack" },
        h("h3", { className: "flex items-center gap-2" },
            h(Shield, { size: 17 }),
            "Confort visuel"),
        h(Range, { label: "Intensité des éclats", value: o.flashLimit, onChange: (flashLimit) => config({ flashLimit }) }),
        h("p", { className: "hint" }, "Réduis cette valeur pour atténuer les sources, les accents et les pics lumineux."),
        h("div", { className: "flex items-center justify-between gap-4" },
            h("span", { className: "flex items-center gap-2" },
                h(Zap, { size: 16 }),
                "Autoriser le stroboscope"),
            h(Toggle, { label: "Autoriser le stroboscope", value: o.strobeOn, onChange: (strobeOn) => config({ strobeOn }) })),
        h("p", { className: "warning" }, "Lumières clignotantes : laisse cette option désactivée en cas de photosensibilité. Le verrou est rétabli à chaque ouverture."),
        h("hr", null),
        h("label", { className: "param-select" },
            h("span", null, "Qualité de rendu"),
            h(Select, { label: "Qualité de rendu", value: o.quality, onChange: (v) => config({ quality: v }) },
                h("option", { value: "auto" }, "Automatique"),
                h("option", { value: "fine" }, "Haute définition"),
                h("option", { value: "eco" }, "Économie"))),
        h(Range, { label: "Turbulence de la brume", value: o.turbulence, onChange: (turbulence) => config({ turbulence }) }),
        h("div", { className: "flex items-center justify-between" },
            h("span", null, "Son des spectacles"),
            h(Toggle, { label: "Son des spectacles", value: !s.muted, onChange: (v) => s.setMuted(!v) })),
        h("button", { className: "subtle", onClick: () => s.setModal('credits') },
            h(Info, null),
            " Ressources et licences ",
            h(ChevronRight, null))));
}
function download(data, file) {
    if (window.SOCLE && window.SOCLE.exporter) { window.SOCLE.exporter(data, file); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = file;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function Transfers({ studio: s }) {
    const input = useRef(null);
    const [next, prepare] = useState(), [error, fail] = useState('');
    if (next)
        return (h("div", { className: "dialog-stack" },
            h("h3", null, "Remplacer le projet actuel ?"),
            h("p", null,
                "Le fichier contient ",
                next.scenes.length,
                " scènes et ",
                next.shows.length,
                " spectacles. Cette action remplacera aussi les éventuelles modifications en cours."),
            h("div", { className: "flex justify-end gap-2" },
                h("button", { className: "btn plain", onClick: () => prepare(undefined) }, "Annuler"),
                h("button", { className: "btn primary", onClick: () => s.load(next) }, "Importer le projet"))));
    return (h("div", { className: "dialog-stack" },
        h("button", { className: "btn plain", onClick: () => download(new Blob([JSON.stringify(s.project)], { type: 'application/json' }), 'Lumiere-Projet.json') },
            h(Download, null),
            "Exporter mon projet"),
        h("button", { className: "btn plain", onClick: () => input.current?.click() },
            h(Upload, null),
            "Importer un projet"),
        h("input", { hidden: true, type: "file", ref: input, accept: ".json,application/json", onChange: async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file)
                    return;
                try {
                    prepare(readProject(await file.text()));
                    fail('');
                }
                catch {
                    fail('Fichier invalide. Choisis un projet Lumière au format JSON.');
                }
            } }),
        error && (h("p", { className: "warning", role: "alert" }, error)),
        h("p", { className: "hint" }, "Les scènes et les conduites sont conservées dans ce navigateur. Exporte aussi le fichier JSON pour les retrouver après un changement de tablette ou un effacement des données du navigateur.")));
}
const titles = {
    scenes: 'Mes scènes',
    create: 'Nouvelle scène',
    save: 'Enregistrer la scène',
    insert: 'Ajouter un appareil',
    group: 'Groupe',
    settings: 'Réglages',
    help: 'Guide d’utilisation',
    download: 'Téléchargements',
    credits: 'Ressources et licences',
    rigs: 'Appareils de la scène',
    deleteScene: 'Supprimer cette scène ?',
    rename: 'Renommer',
};
function Dialogs({ studio: s }) {
    const m = s.modal;
    const [q, search] = useState('');
    if (!m)
        return null;
    const close = () => s.setModal(null);
    const title = m === 'group'
        ? s.look.groups.some((g) => g.id === s.editing)
            ? 'Modifier le groupe'
            : 'Créer un groupe'
        : titles[m];
    return (h(Modal, { title: title, close: close, wide: m === 'insert' || m === 'credits' },
        m === 'insert' && h(Library, { pick: (pr) => s.pick(pr, 'hang') }),
        m === 'group' && h(GroupForm, { studio: s }),
        m === 'settings' && h(SettingsForm, { studio: s }),
        m === 'scenes' && (h("div", { className: "dialog-stack" },
            h("button", { className: "btn primary", onClick: () => s.setModal('create') },
                h(Plus, null),
                "Nouvelle scène"),
            s.dirty && (h("p", { className: "warning" },
                "Les changements en cours ne sont pas enregistrés.",
                ' ',
                h("button", { className: "underline", onClick: () => s.setModal('save') }, "Enregistrer avant de changer de scène"))),
            h(SceneList, { studio: s, pick: s.open, deletable: true }))),
        (m === 'create' || m === 'save') && h(SceneForm, { studio: s }),
        m === 'deleteScene' && (h("div", { className: "dialog-stack" },
            h("p", null, "Les tableaux déjà programmés garderont leur copie de cette scène."),
            h("button", { className: "btn danger solid", onClick: s.deleteScene }, "Supprimer la scène"))),
        m === 'rigs' && (h("div", { className: "dialog-stack" },
            h(SearchBar, { value: q, onChange: search, placeholder: "Nom ou modèle…" }),
            h("div", { className: "scene-list" }, s.look.rigs
                .filter((r) => fold(`${r.label} ${PROFILE_MAP[r.profileId].name}`).includes(fold(q)))
                .map((r) => (h("button", { key: r.id, onClick: () => {
                    s.setSelected(r.id);
                    s.setGuides(true);
                    s.setPlacing(null);
                    close();
                }, className: "row-item" },
                h(Gear, { profile: r.profileId, color: colorOf(r) }),
                h("span", null,
                    r.label,
                    h("small", null, PROFILE_MAP[r.profileId].name)),
                r.id === s.selected && h(Check, { className: "ml-auto accent" }))))))),
        m === 'download' && h(Transfers, { studio: s }),
        m === 'help' && h(Help, { credits: () => s.setModal('credits'), exportFiles: () => s.setModal('download') }),
        m === 'credits' && h(Credits, null)));
}

return {
  SceneList,
  Library,
  Dialogs,
};
});

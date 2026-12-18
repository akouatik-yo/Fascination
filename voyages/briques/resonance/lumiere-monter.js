/* Lumière — Coquille de l'application et points d'entrée publics (Lumiere.monter, Lumiere.creerScene).
 * Généré à partir des sources TypeScript d'origine (src/…), maintenu à la main ensuite.
 */
Lumiere.definir('monter', function (interne) {
const { h, Fragment } = preact;
const { Box, ListMusic, BookOpen, CircleHelp, Download, Ellipsis, LayoutGrid, ScanLine, Settings, SlidersVertical, SquarePlay } = interne.icones;
const { useState } = preactHooks;
const { useStudio, IconBtn } = interne.interface;
const { Atelier } = interne.atelier;
const { LaserStudio } = interne.laser;
const { Catalog } = interne.catalogue;
const { Demos } = interne.spectacles;
const { Console } = interne.console;
const { Dialogs } = interne.dialogues;
const { Score } = interne.conduite;

// ---------------------------------------------------------------------------
// src/App (d'origine) — coquille de l'application
// ---------------------------------------------------------------------------
const nav = [
    ['atelier', 'Atelier', Box],
    ['console', 'Console', SlidersVertical],
    ['score', 'Conduite', ListMusic],
    ['laser', 'Laser', ScanLine],
    ['catalogue', 'Catalogue', LayoutGrid],
    ['spectacles', 'Spectacles', SquarePlay],
];
function Header({ studio: s }) {
    return (h("header", { className: "app-header" },
        !racine.integre && h("button", { className: "wordmark", "aria-label": "Lumière · Atelier", onClick: () => s.navigate('atelier') },
            h("svg", { viewBox: "0 0 43 36", fill: "currentColor", "aria-hidden": "true" },
                h("path", { d: "M0 32 13 4h6L9 32Z" }),
                h("path", { d: "m13 32 9-28h5L22 32Z" }),
                h("path", { d: "m26 32 4-28h4l3 28Z" })),
            h("span", null, "LUMIÈRE")),
        h("nav", { "aria-label": "Espaces du studio" }, nav.map(([page, title, Icon]) => (h("button", { type: "button", key: page, "aria-current": s.page === page ? 'page' : undefined, onClick: () => s.navigate(page) },
            h(Icon, null),
            title)))),
        racine.integre ? h(MenuActions, { studio: s }) : h("div", { className: "header-actions" },
            h(IconBtn, { label: "Télécharger et exporter", onClick: () => s.setModal('download') },
                h(Download, null)),
            h(IconBtn, { label: "Guide d’utilisation", onClick: () => s.setModal('help') },
                h(CircleHelp, null)),
            h("span", { className: "separator" }),
            h(IconBtn, { label: "Réglages", onClick: () => s.setModal('settings'), className: s.options.strobeOn ? 'danger-active' : '' },
                h(Settings, null)))));
}
// Dans Résonance : les trois actions (exporter, guide, réglages) dans un seul menu, la rangée d'onglets garde la place.
function MenuActions({ studio: s }) {
    const [ouvert, ouvrir] = useState(false);
    const choisir = (m) => { ouvrir(false); s.setModal(m); };
    return (h("div", { className: "header-actions menu-actions" },
        h(IconBtn, { label: "Exporter, guide et réglages", active: ouvert, onClick: () => ouvrir(!ouvert), className: s.options.strobeOn ? 'danger-active' : '' },
            h(Ellipsis, null)),
        ouvert && h("div", { className: "menu-actions-liste", role: "menu" },
            h("button", { role: "menuitem", onClick: () => choisir('download') }, h(Download, null), "Télécharger et exporter"),
            h("button", { role: "menuitem", onClick: () => choisir('help') }, h(CircleHelp, null), "Guide d’utilisation"),
            h("button", { role: "menuitem", onClick: () => choisir('settings') }, h(Settings, null), "Réglages"))));
}
function App() {
    const s = useStudio();
    racine.s = s; // lu par Lumiere.monter().scene
    if (racine.page && racine.page !== s.page) { const p = racine.page; racine.page = ''; queueMicrotask(() => s.navigate(p)); }
    return (h("div", { className: 'studio' + (s.immersive ? ' immersive' : '') },
        h(Header, { studio: s }),
        s.page === 'score' ? h(Score, { studio: s }) : s.page === 'laser' ? (h(LaserStudio, { studio: s })) : s.page === 'console' ? (h(Console, { studio: s })) : s.page === 'catalogue' ? (h(Catalog, { studio: s })) : s.page === 'spectacles' ? (h(Demos, { studio: s })) : (h(Atelier, { studio: s })),
        s.modal && h(Dialogs, { key: s.modal, studio: s }),
        s.toast && (h("div", { className: "toast", key: s.toast, role: "status" }, s.toast)),
        s.storageError && !s.immersive && (h("button", { className: "storage-alert", onClick: () => s.setModal('download') },
            h(BookOpen, { size: 15 }),
            "Stockage indisponible. Exporte ton projet."))));
}


// ---------------------------------------------------------------------------
// Points d'entrée publics : Lumiere.monter et Lumiere.creerScene
// ---------------------------------------------------------------------------
const racine = { s: null, integre: false, page: '' }; // dernier état du studio rendu (lu par monter().scene)

// Monte l'espace Éclairer complet (Atelier, Console, Conduite, Laser, Catalogue, Spectacles) dans `conteneur`.
// Retourne { demonter(), scene } ; scene.etat() donne la scène vivante au format de creerScene().appliquer().
// options : { audio, integre (dans Résonance : pas de marque, la navigation devient une rangée d'onglets), page }
function monter(conteneur, options = {}) {
  const images = interne.donnees.images;
  let actif = true;
  racine.integre = !!options.integre;
  racine.page = options.page || '';
  interne.audioHote = options.audio || null; // { contexte, entree } : la sortie commune de l'hôte (Résonance)
  // la feuille lumiere.css est circonscrite sous .lumiere-racine : elle ne touche rien hors de ce conteneur
  conteneur.classList.add('lumiere-racine');
  conteneur.classList.toggle('integre', racine.integre);
  // Décors des vignettes CSS (salles du dialogue « Nouvelle scène », panneaux de l'atelier) : une seule copie des images.
  conteneur.style.setProperty('--lumiere-concert', `url(${images.concert})`);
  conteneur.style.setProperty('--lumiere-club', `url(${images.club})`);
  preparer().then(() => {
    if (actif) preact.render(h(App), conteneur);
  });
  return {
    demonter() {
      actif = false;
      preact.render(null, conteneur);
      conteneur.classList.remove('lumiere-racine', 'integre');
      conteneur.style.removeProperty('--lumiere-concert');
      conteneur.style.removeProperty('--lumiere-club');
    },
    aller(page) { if (racine.s) racine.s.navigate(page); else racine.page = page; },
    scene: {
      etat() {
        const s = racine.s;
        return s ? interne.interface.resolved(s.project.draft, s.options) : null;
      },
    },
  };
}

// Rendu de la scène seul sur un canvas (pour le mode Fusion de Résonance) : Canvas 2D sur le fil principal.
//   appliquer(etat)  : etat = scène (look : { room, haze, rigs, groups }) ou image déjà résolue ({ room, env, rigs, quality })
//   dessiner(t, analyse) : dessine l'image à l'instant t (s) ; `analyse` est réservé (non utilisé en P0)
function creerScene(canvas, options = {}) {
  const { Production } = interne.rendu;
  const { effective, defaults } = interne.modele;
  const d = interne.donnees.images;
  const charge = (url) => { const img = new Image(); img.src = url; return img; };
  const planches = { concert: [charge(d.concert), charge(d.concertMasque)], club: [charge(d.club), charge(d.clubMasque)] };
  const production = new Production(canvas, planches);
  let image = null;
  let prete = false; // les tracés (texte et emojis du laser) se décompressent en tâche de fond
  interne.rendu.preparerTraces(interne.donnees.traces).then(() => { prete = true; });
  return {
    appliquer(etat) {
      image = etat.env ? etat : { room: etat.room, env: { ...defaults, haze: etat.haze ?? defaults.haze }, rigs: effective(etat), quality: etat.quality };
    },
    dessiner(t) { if (image && prete) production.render(t, image); },
    // logique (1600 × 900) → fraction de l'écran (0–1), selon le cadrage de la dernière image (lieu, orientation)
    versEcran(x, y) { const c = production.cadre; return c && c.versEcran ? c.versEcran(x, y) : { u: x / 1600, v: y / 900 }; },
    // l'écran LED du fond de scène d'un lieu : rectangle logique déclaré par le lieu (LIEUX[lieu].ecran), sinon null ;
    // et les lignes logiques des accroches (plafond) et du sol, calées sur la photo du lieu
    ecran(lieu) { const L = interne.modele.LIEUX && interne.modele.LIEUX[lieu]; return (L && L.ecran) || null; },
    lignes(lieu) {
      const M = interne.modele, L = M.LIEUX && M.LIEUX[lieu], base = (L && L.base) || lieu;
      try { return { plafond: M.ceiling(base), sol: M.floor(base) }; } catch (e) { return { plafond: 171, sol: 671 }; }
    },
    redimensionner() { /* le canvas garde sa définition interne : la mise à l'échelle se fait en CSS */ },
    detruire() { image = null; },
  };
}

// Promesse résolue quand les tracés sont décompressés (utile avant de dessiner hors de monter/creerScene).
const preparer = () => Promise.all([interne.rendu.preparerTraces(interne.donnees.traces), interne.volume.preparerVolume()]);

window.Lumiere.preparer = preparer;
window.Lumiere.monter = monter;
window.Lumiere.creerScene = creerScene;

return {

};
});

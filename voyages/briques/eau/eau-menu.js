/* L'Eau · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (g) {
  'use strict';
  const EAU = (g.EAU = g.EAU || {});
  const RIVAGES = { 'cote-dunes': 'dunes', 'cote-baie': 'bay_port', 'cote-recif': 'rocky_reef' };
  const NOMS = { regarder: 'Regarder', faconner: 'Façonner', mesurer: 'Mesurer', ecouter: 'Écouter' };

  EAU.menu = function (x) {
    g.MENU.icone('eau-vague', '<path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0"/>');
    g.MENU.icone('eau-regle', '<path d="M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2"/>');
    const inst = () => x.inst();
    const enVoyage = () => !!(EAU.voyage && EAU.voyage.actif && EAU.voyage.actif());
    const scene = () => {
      if (enVoyage()) return 'voyage';
      const e = x.espace(), ou = inst() && inst().ou && inst().ou();
      if (e === 'labo') return 'labo-' + (ou || 'mare');
      if (e === 'bassin') return ou || 'bassin-plat';
      return Object.keys(RIVAGES).find((k) => RIVAGES[k] === ou) || 'cote';
    };
    function aller(id) {
      if (id === 'voyage') { if (EAU.voyage && EAU.voyage.demarrer) EAU.voyage.demarrer(); return; }
      if (enVoyage()) EAU.voyage.arreter();
      x.fermer();
      if (id === 'cote' || RIVAGES[id]) { x.allerAuLieu('cote'); const i = inst(); if (i && i.ouvrirLieu) { const r = RIVAGES[id] || 'default'; if (r !== (i.ou() || 'default')) i.ouvrirLieu(r); } } else x.allerAuLieu(id);
      x.relire();
    }
    const outil = (o, icone) => ({ id: o, nom: NOMS[o], icone, type: 'action', actif: () => x.ouvert() === o, faire: () => x.panneau(o, NOMS[o]), visible: () => !x.vide(o, scene()) });

    return {
      module: 'eau', icone: 'eau-vague', classe: 'eau-ecrin',
      peau: { matiere: 'verre', accent: '#9fd8ff', fond: '#0a1c28', trait: '#eef8ff' },
      scene, aller,
      creations: g.COFFRE && { coffre: () => x.coffre(), capturer: () => (inst() && inst().fond ? inst().fond.capturer() : null), ouvrir: (c) => { aller('cote'); inst().fond.restaurer(c.donnees); x.toast('Fond rétabli.'); } },
      photo: () => inst() && inst().photo && inst().photo(),
      son: { muet: { lire: () => !x.son(), ecrire: (v) => x.basculerSon(!v) } },
      temps: { pause: { visible: () => !!(inst() && inst().pause), lire: () => !!(inst() && inst().enPause && inst().enPause()), ecrire: (v) => inst().pause(v) } },
      gauche: () => [
        { id: 'fiches', nom: 'Atlas', icone: 'carnet', type: 'action', faire: () => x.atlas() },
        { id: 'fiche-ici', nom: 'Fiche d’ici', icone: 'aide', type: 'action', visible: () => !!(inst() && inst().fiche && inst().fiche()), faire: () => x.atlas(inst().fiche()) },
        { id: 'experiences', nom: 'Guidées', icone: 'spectacle', type: 'action', visible: () => !!g.EAU_EXPERIENCES, faire: () => x.experiences() },
        { id: 'grand-voyage', nom: 'Voyage', icone: 'lieux', type: 'action', visible: () => !!(EAU.voyage && EAU.voyage.demarrer), faire: () => x.voyage() }],
      bas: () => [outil('regarder', 'soleil'), outil('faconner', 'outils'), outil('mesurer', 'eau-regle'), outil('ecouter', 'son')],
      cache: () => x.spectacle()
    };
  };
})(window);

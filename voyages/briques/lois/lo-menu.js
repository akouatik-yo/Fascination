/* L'Aquarium des lois minuscules · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (LO) {
  'use strict';
  const M = window.MENU;
  const trace = (nom, svg) => { M.icone(nom, String(svg).replace(/^<svg[^>]*>|<\/svg>$/g, '')); return nom; };
  M.icone('lo-couvercle', '<path d="M3 17c3 3 15 3 18 0M4 12c0-4 16-4 16 0M12 9V5"/><circle cx="12" cy="4" r="1.4"/>');
  M.icone('lo-dessiner', '<path d="M4 20l1.2-4.6L15.6 5a2.3 2.3 0 0 1 3.3 3.3L8.6 18.8zM13.6 7l3.4 3.4"/>');

  LO.menu = function (app, x) {
    const a = () => app() && x.actuel();
    const inst = () => { const v = a(); return v ? v.inst : null; };
    const moteur = () => { const i = inst(); return !!(i && i.moteur && i.moteur.pas); };
    function bas() {
      const v = a(), l = [];
      if (!v) return l;
      const i = v.inst, destins = app().banc() === 'destins';
      const outils = i.outils ? i.outils() : [];
      if (v.dessin && !destins) {
        l.push({ id: 'fini', nom: 'Fini', icone: 'coche', type: 'action', faire: () => x.dessiner(false) });
        for (const t of outils.slice(1)) l.push({ id: 'outil-' + t.id, nom: t.nom, icone: t.icone ? trace('lo-' + t.id, t.icone) : 'outils', type: 'outil', lire: () => !!(i.outils().find((u) => u.id === t.id) || {}).actif, ecrire: () => { i.outil(t.id); x.relire(); } });
        return l;
      }
      if (i.moteur && i.moteur.loi) l.push({ id: 'couvercle', nom: 'Couvercle', icone: 'lo-couvercle', type: 'action', actif: () => x.couvercle().ouvert, faire: () => x.couvercle().basculer() });
      if (destins) {
        l.push({ id: 'rejumeler', nom: 'Rejumeler', icone: 'deux', type: 'action', faire: () => { i.outil('jumeler'); x.relire(); } });
        if (outils.length) l.push({ id: 'superposer', nom: 'Superposer', icone: 'intervalle', type: 'action', faire: () => i.outil('superpose') });
      } else {
        if (moteur()) l.push({ id: 'copier', nom: 'Copier', icone: 'deux', type: 'action', faire: () => x.copier() });
        if (outils.length > 1) l.push({ id: 'dessiner', nom: 'Dessiner', icone: 'lo-dessiner', type: 'action', faire: () => x.dessiner(true) });
        if (i.prelever && outils.some((o) => o.id === 'greffon')) l.push({ id: 'greffon', nom: 'Greffon', icone: 'plus', type: 'action', faire: () => x.greffon() });
      }
      if (i.prereglages().length) l.push({ id: 'departs', nom: 'Départs', icone: 'hasard', type: 'action', faire: () => x.departs() });
      if (i.reglages().length) l.push({ id: 'regler', nom: 'Régler', icone: 'reglages', type: 'action', faire: () => x.regler() });
      return l;
    }
    return {
      module: 'lois', icone: 'lo-couvercle', classe: 'lo-ecrin',
      peau: { matiere: 'verre', accent: '#6fe8dd', fond: '#08131d', trait: '#e6f4f2' },
      scene: () => (app() && app().banc()) || 'menagerie',
      aller: (id) => { if (app()) app().aller(id); },
      photo: () => { const i = inst(); return i && i.photo(Math.round(innerWidth * (devicePixelRatio || 1))); },
      temps: {
        pause: { visible: moteur, lire: () => !!(moteur() && inst().enPause()), ecrire: (v) => { inst().pause(v); x.relire(); } },
        avancer: { nom: 'Un pas', visible: moteur, faire: () => x.pas(1) },
        reculer: { nom: 'Remonter', visible: () => !!(a() && a().histo), faire: () => x.pas(-1) },
        chrono: () => (moteur() ? 'gén. ' + inst().moteur.generation : '')
      },
      son: { muet: { lire: () => !(x.son() && x.son().actif()), ecrire: (v) => { const s = x.son(); if (s && s.actif() === v) s.basculer(); } } },
      /* les quatre mondes sont au plan */
      creations: x.creations,
      onglets: { menagerie: false, jardin: false, damier: false, destins: false, carnet: false },
      gauche: () => [
        { id: 'carnet', nom: 'Carnet', icone: 'carnet', type: 'action', visible: () => !!LO.carnet, faire: () => x.carnet() },
        { id: 'spectacle', nom: 'La nuit', icone: 'spectacle', type: 'action', visible: () => !!LO.spectacle, faire: () => x.spectacle() }],
      bas
    };
  };
})(window.LO);

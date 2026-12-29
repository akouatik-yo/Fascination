/* Les Îles de la casserole · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (IL) {
  'use strict';
  const M = window.MENU;
  const vus = new Set();
  const icone = (svg, nom) => {
    if (!svg || !/^<svg/.test(svg)) return nom;
    const id = 'il-' + nom;
    if (!vus.has(id)) { vus.add(id); M.icone(id, svg.replace(/^<svg[^>]*>|<\/svg>$/g, '')); }
    return id;
  };

  /* x : ce que la coquille (il-interface.js) prête aux menus */
  IL.menu = function (x) {
    const inst = () => { const a = x.app(); return a && a.banc() ? a.instance() : null; };
    const enVoyage = () => !!(IL.spectacle && IL.spectacle.enCours);
    function bas() {
      const i = inst(), l = [];
      if (!i) return l;
      for (const t of i.outils ? i.outils() : []) l.push({ id: 'outil-' + t.id, nom: t.nom, icone: icone(t.icone, t.id), type: 'outil', lire: () => !!(i.outils().find((u) => u.id === t.id) || {}).actif, ecrire: () => { i.outil(t.id); x.app().majBarre(); } });
      if (i.prereglages().length) l.push({ id: 'departs', nom: 'Départs', icone: 'hasard', type: 'action', faire: x.departs });
      if (i.reglages().length) l.push({ id: 'regler', nom: 'Régler', icone: 'reglages', type: 'action', faire: x.regler });
      return l;
    }
    const son = () => x.app() && x.app().son;
    return {
      module: 'iles', nom: 'Les Îles de la casserole', classe: 'il-ecrin',
      peau: { matiere: 'verre', accent: '#ff8f70', fond: '#0c1a22', trait: '#eef4f5' },
      scene: () => { const a = x.app(); return (a && a.banc()) || 'ile'; },
      aller: function va(id) {
        const a = x.app();
        if (!a || !a.banc()) { setTimeout(() => va(id), 200); return; }
        if (enVoyage()) IL.spectacle.enCours.fermer();
        x.demander(id);
      },
      photo: () => { const i = inst(); return i && i.photo(2000); },
      temps: { pause: { visible: () => !!(inst() && inst().pause), lire: () => !!(inst() && inst().pause && inst().enPause()), ecrire: (v) => { const i = inst(); if (i && i.pause) { i.pause(v); x.app().majBarre(); } } } },
      son: IL.son ? { muet: { lire: () => !(son() && son().actif()), ecrire: (v) => { const s = son(); if (s && s.actif() === !!v) s.basculer(); } } } : null,
      fiches: IL.fiches ? { faire: () => IL.fiches.ouvrir(x.app()) } : null,
      gauche: () => (IL.spectacle ? [{ id: 'voyage', nom: 'Voyage', icone: 'spectacle', type: 'action', faire: () => { x.fermer(); IL.spectacle.lancer(x.app()); } }] : []),
      bas,
      creations: window.COFFRE && IL.carnet ? { coffre: IL.carnet.coffre, capturer: () => IL.carnet.capturer(x.app()), ouvrir: (c) => IL.carnet.rouvrir(x.app(), c) } : null,
      cache: enVoyage
    };
  };
})(window.IL);

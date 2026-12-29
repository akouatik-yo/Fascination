/* Le Tisserand du chaos · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (CH) {
  'use strict';
  const M = window.MENU;
  const icone = (t) => { if (!t.icone) return 'outils'; const nom = 'ch-' + t.id; M.icone(nom, String(t.icone).replace(/^<svg[^>]*>|<\/svg>$/g, '')); return nom; };

  CH.menu = function (app, x) {
    const inst = () => { const a = app(); const i = a && a.instance(); return i && !i.bouchon ? i : null; };
    const relire = () => { const a = app(); if (a) a.relire(); };
    const actions = () => { const i = inst(); return i && i.actions ? i.actions() : []; };
    function bas() {
      const i = inst(), l = [];
      if (!i) return l;
      for (const t of i.outils ? i.outils() : []) l.push({ id: 'outil-' + t.id, nom: t.nom, icone: icone(t), type: 'outil', lire: () => !!(i.outils().find((u) => u.id === t.id) || {}).actif, ecrire: () => { i.outil(t.id); relire(); } });
      for (const a of actions()) l.push({ id: 'action-' + a.id, nom: a.court || a.nom, icone: a.id === 'plat' ? 'horizon' : a.id === 'carte' ? 'lieux' : a.id === 'chiffres' ? 'calculer' : a.id === 'jumelle' ? 'deux' : 'hasard',
        type: 'action', actif: () => !!a.actif, faire: () => { x.avant(); i.action(a.id); relire(); } });
      if (i.revoir && i.recommencer) l.push({ id: 'revoir', nom: 'Revoir naître', icone: 'recommencer', type: 'action', faire: () => { i.recommencer(); x.toast('Deux étoffes unies : regarde les motifs naître.'); } });
      else if (i.recommencer) l.push({ id: 'recommencer', nom: 'Recommencer', icone: 'recommencer', type: 'action', faire: () => i.recommencer() });
      if (i.prereglages().length) l.push({ id: 'departs', nom: 'Départs', icone: 'hasard', type: 'action', faire: () => x.departs(i) });
      if (i.reglages().length) l.push({ id: 'regler', nom: 'Régler', icone: 'reglages', type: 'action', faire: () => x.regler(i) });
      return l;
    }
    return {
      module: 'chaos', icone: 'spectacle', classe: 'ch-ecrin',
      peau: { matiere: 'encre', accent: '#f0c878', fond: '#0c0d1a', trait: '#f4ecdc' },
      scene: () => { const a = app(); return (a && a.banc()) || 'deux-fils'; },
      aller: (b) => { const a = app(); if (a) a.ouvrir(b); },
      photo: () => { const i = inst(); return i && i.photo(Math.round(innerWidth * (devicePixelRatio || 1))); },
      temps: { pause: { visible: () => !!(inst() && inst().pause), lire: () => !!(inst() && inst().enPause && inst().enPause()), ecrire: (v) => { const i = inst(); if (i) { i.pause(v); relire(); } } } },
      /* les familles et la liste des bancs sont au plan */
      onglets: { fils: false, feuille: false, etoffes: false }, outils: { voyage: false, carnet: false },
      gauche: () => [
        { id: 'carnet', nom: 'Carnet', icone: 'carnet', type: 'action', faire: () => x.carnet() },
        { id: 'voyage', nom: 'Défilé', icone: 'spectacle', type: 'action', faire: () => x.defile() }],
      bas,
      creations: x.creations,
      cache: () => !!x.enDefile(),
      avant: () => {}
    };
  };
})(window.CH);

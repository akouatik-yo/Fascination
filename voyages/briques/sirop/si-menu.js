/* La Lettre dans le sirop · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (SI) {
  'use strict';
  const M = window.MENU, N_ = () => SI.noyau;
  const icone = (t) => { if (!t.icone) return 'outils'; const nom = 'si-' + t.id; M.icone(nom, String(t.icone).replace(/^<svg[^>]*>|<\/svg>$/g, '')); return nom; };

  SI.menu = function (app, x) {
    const cuve = () => { const a = app(); return a && a.banc() !== 'presse' && a.instance(); };
    function bas() {
      const i = cuve(), a = app(), l = [];
      if (!i || document.querySelector('.si-livre')) return l;   // le livre a ses propres commandes
      const outils = i.outils ? i.outils() : [];
      /* plus de trois gestes : une bulle « Geste », pour tenir en neuf sur la rangée */
      const actif = () => (i.outils().find((u) => u.actif) || outils[0]).id;
      if (outils.length > 3) l.push({ id: 'geste', nom: () => (outils.find((u) => u.id === actif()) || {}).nom || 'Geste', icone: () => icone(outils.find((u) => u.id === actif()) || {}), type: 'choix', choix: outils.map((t) => ({ id: t.id, nom: t.nom, icone: icone(t) })), lire: actif, ecrire: (v) => { i.outil(v); a.majBarre(); } });
      else if (outils.length > 1) for (const t of outils) l.push({ id: 'outil-' + t.id, nom: t.nom, icone: icone(t), type: 'outil', lire: () => actif() === t.id, ecrire: () => { i.outil(t.id); a.majBarre(); } });
      l.push({ id: 'tirer', nom: 'Tirer', icone: 'garder-feuille', type: 'action', inactif: () => !i.champ, faire: () => a.tirer() });
      if (i.annuler) l.push({ id: 'annuler', nom: 'Annuler', icone: 'annuler', type: 'action', faire: () => i.annuler() });
      l.push({ id: 'lumiere', nom: 'Lumière', icone: 'soleil', type: 'choix', choix: () => N_().LUMIERES.map((q) => ({ id: q.id, nom: q.nom })), lire: () => a.lumiere(), ecrire: (v) => a.lumiere(v) });
      if (i.prereglages().length) l.push({ id: 'departs', nom: 'Départs', icone: 'hasard', type: 'action', faire: () => x.departs(i) });
      if (i.reglages().length) l.push({ id: 'regler', nom: 'Régler', icone: 'reglages', type: 'action', faire: () => x.regler(i) });
      if (i.remettre) l.push({ id: 'recommencer', nom: 'Recommencer', icone: 'recommencer', type: 'action', faire: () => i.remettre() });
      return l;
    }
    M.icone('goutte', '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>');
    M.icone('garder-feuille', '<path d="M6 3h9l4 4v14H6zM15 3v4h4"/><path d="M9 13c2-3 4 2 6-1M9 17h6"/>');
    return {
      module: 'sirop', icone: 'goutte', classe: 'si-ecrin',
      peau: { matiere: 'verre', accent: '#e9b766', fond: '#2e1c10', trait: '#f8efdc' },
      scene: () => { const a = app(); return (a && a.banc()) || 'lettre'; },
      aller: (id) => { if (app()) x.aller(id); },
      creations: x.creations,
      photo: () => { const a = app(); return a && a.instance().photo(Math.round(innerWidth * (devicePixelRatio || 1))); },
      temps: { pause: { visible: () => !!cuve(), lire: () => !!(cuve() && cuve().enPause && cuve().enPause()), ecrire: (v) => { const i = cuve(); if (i) i.pause(v); } } },
      son: { muet: { lire: () => !(x.son() && x.son().actif()), ecrire: (v) => { const s = x.son(); if (s && s.actif() === v) s.basculer(); } } },
      /* les cuves sont au plan ; la presse aussi (« Tirer » y mène avec l'instant en cours) */
      onglets: { lettre: false, 'deux-lettres': false, cuves: false, presse: false },
      gauche: () => [
        { id: 'livre', nom: 'Livre', icone: 'carnet', type: 'action', faire: () => x.livre() },
        { id: 'spectacle', nom: 'Spectacle', icone: 'spectacle', type: 'action', visible: () => !!SI.spectacle, faire: () => x.spectacle() }],
      bas,
      cache: () => x.enSpectacle()
    };
  };
})(window.SI);

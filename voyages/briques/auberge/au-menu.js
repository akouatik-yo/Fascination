/* L'Auberge · les menus communs, par l'adaptateur ../menu/depuis-ecrin.js. Tableau « ancien → nouveau » : NOTES.md. */
(function (AU) {
  'use strict';
  const M = window.MENU;
  const DESSINS = { porte: 'porte', reveler: 'oeil', cadres: 'lieux', outils: 'outils', reglages: 'reglages', encore: 'recommencer' };
  const OUTILS = ['pipette', 'regle', 'gabarit', 'valider', 'pourquoi'];

  AU.menu = function (app, x) {
    for (const n of OUTILS.concat('reveler')) M.icone('au-' + n, String(AU.icones[n]).replace(/^<svg[^>]*>|<\/svg>$/g, ''));
    M.icone('au-porte', String(AU.icones.porte).replace(/^<svg[^>]*>|<\/svg>$/g, ''));
    const icone = (n) => (OUTILS.includes(n) || n === 'porte' ? 'au-' + n : DESSINS[n] || 'outils');
    const inst = () => { const a = app(); return a && a.instance; };
    const id = () => { const a = app(); return a && a.id; };
    const salle = () => (id() && id() !== 'vestibule' ? inst() : null);
    const actions = () => { const i = salle(); return (i && i.actions && i.actions()) || []; };
    const fleche = (q) => actions().find((a) => a.id === q);
    const agir = (q) => { inst().agir(q); x.relire(); };
    const voisin = (q) => ({ visible: () => !!fleche(q), nom: q === 'avant' ? 'Tableau précédent' : 'Tableau suivant', faire: () => agir(q) });

    function action(a) {
      return { id: 'piece-' + a.id, nom: a.nom, icone: a.id === 'carnet' ? 'carnet' : OUTILS.includes(a.icone || a.id) ? 'au-' + (a.icone || a.id) : /^v\d/.test(a.id) ? 'au-valider' : a.id === 'hasard' ? 'hasard' : a.id === 'effacer' ? 'recommencer' : a.id === 'planche' || a.id === 'photo' ? 'photo' : 'spectacle',
        type: 'action', actif: () => !a.vif && !!a.actif, faire: () => agir(a.id) };
    }
    function bas() {
      const i = salle(), l = [];
      if (!i) return l;
      const toutes = actions(), ranges = toutes.filter((a) => a.tiroir), vues = i.vues ? i.vues() : [];
      if (vues.length) l.push({ id: 'vue', nom: (vues.find((v) => v.actif) || { nom: 'Point de vue' }).nom, icone: 'lieux', type: 'choix', choix: vues.map((v) => ({ id: v.id, nom: v.nom })), lire: () => (vues.find((v) => v.actif) || {}).id, ecrire: (v) => { i.vue(v); x.relire(); } });
      /* le carnet de tours est à gauche, les flèches en haut */
      for (const a of toutes) if (!a.tiroir && !['avant', 'apres', 'carnet'].includes(a.id)) l.push(action(a));
      if (i.reveler) l.push({ id: 'reveler', nom: 'Révéler', icone: 'au-reveler', type: 'bascule', lire: () => !!i.revele(), ecrire: (v) => { i.reveler(v); x.relire(); } });
      if (ranges.length) l.push({ id: 'instruments', nom: 'Instruments', icone: 'outils', type: 'groupe', actif: () => ranges.some((a) => a.actif), elements: () => actions().filter((a) => a.tiroir).map(action) });
      if (i.prereglages && i.prereglages().length) l.push({ id: 'departs', nom: id() === 'galerie' ? 'Tableaux' : 'Départs', icone: 'lieux', type: 'action', faire: () => x.departs(i) });
      if (i.reglages && i.reglages().length) l.push({ id: 'regler', nom: 'Régler', icone: 'reglages', type: 'action', faire: () => x.regler(i) });
      if (i.recommencer) l.push({ id: 'recommencer', nom: 'Recommencer', icone: 'recommencer', type: 'action', faire: () => { i.recommencer(); x.relire(); } });
      const leg = i.legende && i.legende();
      if (leg) l.push({ id: 'pourquoi', nom: 'Pourquoi ?', icone: 'aide', type: 'action', faire: () => x.pourquoi(leg) });
      return l;
    }

    /* la feuille « Garder » montre les tours du carnet ; on n'en ajoute qu'à l'atelier */
    const atelier = () => (id() === 'atelier' ? inst() : null);
    const tours = () => AU.carnetDeTours.liste();
    const sauver = {
      get liste() {
        if (!atelier() && !tours().length) return undefined;
        return () => tours().map((t, n) => ({ id: n, nom: t.nom || 'Tour ' + (n + 1) }));
      },
      enregistrer: () => { const i = atelier(); if (i) i.garder(); else x.toast('Les tours se gardent à l’atelier.'); },
      ouvrir: (n) => { const t = tours()[n]; app().aller('atelier'); app().instance.restaurer(t); x.relire(); },
      supprimer: (n) => { const l = tours(); l.splice(n, 1); AU.carnetDeTours.ecrire(l); const i = atelier(); if (i) i.relireCarnet(); }
    };

    return {
      module: 'auberge', icone: 'au-porte', classe: 'au-ecrin',
      peau: { matiere: 'bois', accent: '#d8a95a', fond: '#3a241c', trait: '#f6e8cc' },
      scene: () => (document.body.classList.contains('au-en-bal') ? 'bal' : id() || 'vestibule'),
      aller: (s) => { const a = app(); if (!a) return; if (s === 'bal') { a.aller('vestibule'); x.bal(); } else a.aller(s); },
      sauver,
      photo: () => { const i = inst(); return i && i.photo(2000); },
      temps: { precedent: voisin('avant'), suivant: voisin('apres') },
      gauche: () => [
        { id: 'entree', nom: 'Entrée', icone: 'au-porte', type: 'action', visible: () => id() !== 'vestibule', faire: () => app().aller('vestibule') },
        { id: 'carnet', nom: 'Carnet', icone: 'carnet', type: 'action', visible: () => !!fleche('carnet'), faire: () => agir('carnet') },
        { id: 'bal', nom: 'Le bal', icone: 'spectacle', type: 'action', visible: () => id() === 'vestibule' && !!(AU.bal && window.VOYAGE), faire: () => x.bal() }],
      bas,
      cache: () => document.body.classList.contains('au-en-bal')
    };
  };
})(window.AU);

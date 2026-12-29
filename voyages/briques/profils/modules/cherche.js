/* Profils · la liste de « Cherche et trouve » */
(function () {
  'use strict';
  const CLE = 'cherche.v1';
  /* [id, nom, devinettes, grand] : recopié de cherche/tableaux/*.json */
  const TABLEAUX = [
    ['abysses', 'Le village au fond de l’eau', 8],
    ['aquareve', 'Le moulin des aquarelles', 8],
    ['arachnofolies', 'La fête sur un fil', 8],
    ['artifice', 'Le soir du grand bouquet', 8],
    ['asteria', 'L’observatoire des étourdis', 8],
    ['auberge', 'L’auberge à l’envers', 8],
    ['boutique', 'La boutique aux merveilles', 8],
    ['chaos', 'La soie en pagaille', 8],
    ['chateau', 'Le château, un jour de fête', 15, 1],
    ['cherche', 'La bibliothèque des chercheurs', 8],
    ['cristal', 'Le village sous la neige', 8],
    ['cultures', 'La ville dans une boîte de Petri', 8],
    ['cymatique', 'Le palais des sons', 8],
    ['eau', 'La grande plage', 8],
    ['essai-abysses', 'La baie des épaves', 8],
    ['essai-boutique', 'La boutique, un jour de foule', 8],
    ['essai-fourmiliere', 'La grande fourmilière', 8],
    ['ferrofluide', 'L’usine à piquants', 8],
    ['feu', 'La veillée des flammèches', 8],
    ['fourmiliere', 'La fourmilière en fête', 8],
    ['fourmis', 'Le chantier de la fourmilière', 15, 1],
    ['fracas', 'Le théâtre du grand fracas', 8],
    ['gare', 'La gare des grands départs', 15, 1],
    ['graveur', 'L’atelier du graveur', 8],
    ['gt-boutique', 'La boutique vue en coupe', 15, 1],
    ['herbier', 'Le jardin des spirales', 8],
    ['iles', 'L’archipel des bonnes nouvelles', 8],
    ['kaleidoscope', 'La cathédrale de verre', 8],
    ['laboratoire', 'Le laboratoire en effervescence', 8],
    ['lave', 'La nuit orange', 8],
    ['lois', 'La cité des transparents', 8],
    ['lutherie', 'L’arbre des luthiers', 8],
    ['maladroits', 'Le salon des maladroits', 8],
    ['mer', 'La grande ville sous la mer', 15, 1],
    ['microcosmes', 'La ville dans une goutte d’eau', 8],
    ['mycelium', 'La forêt sous les chapeaux', 8],
    ['nimbus', 'La fabrique des nuages', 8],
    ['noel', 'Le marché de Noël', 15, 1],
    ['refuge', 'Le refuge des boules de poils', 8],
    ['resonance', 'Le grand soir des enceintes', 8],
    ['ruche', 'La ruche au travail', 8],
    ['sable', 'La cité du sablier', 8],
    ['sirop', 'L’atelier des sirops', 8]
  ];
  const lireIci = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); } catch (e) { return null; } };
  const compte = (o) => (o ? Object.keys(o).length : 0);

  function releve(S, lire) {
    const m = lire(CLE); if (!m || !m.trouves) return;
    let trouvailles = 0;
    for (const [id, , n, grand] of TABLEAUX) {
      const t = compte(m.trouves[id]); trouvailles += t;
      if (t >= n) { S.vu(id); if (grand && !compte(m.indices && m.indices[id])) S.medaille('lynx'); }
      const ind = (m.indices && m.indices[id]) || {};
      for (const k in ind) if (ind[k] >= 4 && m.trouves[id] && m.trouves[id][k]) S.medaille('nez');
    }
    if (trouvailles >= 1) S.medaille('coupable');
    if (trouvailles) S.record('trouvailles', trouvailles);
  }

  PF.module('cherche', {
    nom: 'Le grand livre des trouvailles',
    decouvertes: TABLEAUX.map(([id, nom, n, grand]) => ({ id, nom, groupe: grand ? 'Les six grands' : 'Le livre', indice: n + ' coupables à retrouver dans ce tableau', poids: grand ? 2 : 1 })),
    medailles: [
      { id: 'coupable', nom: 'Je le tiens !', texte: 'A arrêté un premier coupable. Il a dansé quand même.' },
      { id: 'lynx', nom: 'Jumelles naturelles', texte: 'Un grand tableau entier sans demander son chemin.' },
      { id: 'nez', nom: 'Il était sous mon nez', texte: 'A eu besoin du cercle. Le cercle était ravi de servir.', secret: true }
    ],
    records: [{ id: 'trouvailles', nom: 'Coupables retrouvés', unite: 'trouvailles', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations() { return []; },
    suivre(S) {
      releve(S, lireIci);
      S.stock(CLE, () => releve(S, lireIci));
    }
  });
})();

/* La peau du ciel · les menus communs (../menu). Les outils de chaque lieu (BU.lieux.<id>.outils) font la rangée du bas. NOTES.md : « ancien → nouveau ». */
(function () {
  'use strict';
  const BU = window.BU, MENU = window.MENU;
  if (!BU || !MENU || !BU.coquille) return;
  const C = BU.coquille;
  MENU.icone('bulle', '<circle cx="11" cy="11" r="7.5"/><path d="M7.5 9.5a4 4 0 0 1 3-2.8"/><circle cx="19" cy="18.5" r="2.5"/>');
  MENU.icone('etabli', '<path d="M3 10h18M5 10v10M19 10v10M8 10V6h5v4"/>');
  /* le nom court des outils dont le nom ne tient pas sous un bouton */
  const NOMS = { grande: 'Grande bulle', ralenti: 'Au ralenti', souffle: 'Souffler', bulles: 'Pinceau', encre: 'Encrer', tirer: 'Tirage', volet: 'Comparer', poser: 'À la fenêtre', 'sc-armature': 'Armature', 'sc-quatre': 'Les quatre' };
  const nom = (o) => (o.id.indexOf('contenu-') === 0 ? 'Dans la bulle' : NOMS[o.id] || o.nom || o.id);
  const outil = (o) => {
    const trace = String(o.icone || '').replace(/^<svg[^>]*>|<\/svg>$/g, ''), cle = 'bu-' + o.id;
    MENU.icone(cle, trace);
    return { id: o.id.indexOf('contenu-') === 0 ? 'contenu' : o.id, nom: nom(o), icone: cle, type: 'action', faire: () => { o.action(); N.rafraichir(); },
      actif: o.actif ? () => !!o.actif() : undefined, visible: o.visible ? () => !!o.visible() : undefined, inactif: o.possible ? () => !o.possible() : undefined };
  };
  const aller = (id) => { if (!C.boucle) return void setTimeout(() => aller(id), 300); if (N) N.fermerFeuille(); BU.aller(id); };
  function bas() {
    const L = C.lieu;
    if (!L) return [];
    if (C.id === 'etabli') return [{ id: 'souffler', nom: 'Une bulle', icone: 'bulle', type: 'action', faire: () => aller('bulle') }];
    return [...(L.outils || []).map(outil), { id: 'etabli', nom: 'L’établi', icone: 'etabli', type: 'action', faire: () => aller('etabli') }];
  }
  let N = null;
  N = MENU.creer({
    module: 'bulles', nom: 'La peau du ciel', icone: 'bulle',
    peau: { matiere: 'laiton', accent: '#ffe9a8', fond: '#2a1e10', trait: '#fff4e2' },
    son: { muet: { lire: () => !BU.sons || BU.sons.estMuet !== false, ecrire: (v) => { if (BU.sons) BU.sons.muet(v); } } },
    gauche: [{ id: 'expert', nom: 'Mesurer', icone: 'expert', type: 'action', faire: () => C.mesurer(), visible: () => new URLSearchParams(location.search).has('mesurer') }],
    bas, scene: () => C.id, aller
  });
  C.surOutils = () => N.rafraichir();
  /* les vraies réussites */
  const dire = BU.dire;
  if (dire) BU.dire = function (n, d) {
    const l = C.id;
    if ((l === 'gel' && n === 'givre' && d && d.avance > 0.9) || (l === 'geantes' && n === 'detache') || (l === 'bulle' && n === 'accole') || (l === 'sculptures' && n === 'trempe')) MENU.reussir(l);
    return dire.apply(this, arguments);
  };
})();

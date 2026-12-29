/* Les lucioles · les menus communs (../menu). La nuit est pilotée par LU.banc (lu-coquille.js). NOTES.md : « ancien → nouveau ». */
(function () {
  'use strict';
  const LU = window.LU, MENU = window.MENU;
  if (!LU || !MENU) return;
  MENU.icone('luciole', '<ellipse cx="12" cy="13" rx="3.2" ry="5"/><path d="M9.5 9C6 6 3.500 7 4 9.500s3.500 2.500 5 2M14.5 9c3.500-3 6-2 5.500.500s-3.500 2.500-5 2M9 16.500h6M10.500 5.500L12 8l1.500-2.500"/>');
  MENU.icone('pose', '<circle cx="12" cy="13" r="4"/><path d="M4 8h3l2-3h6l2 3h3v11H4z"/>');
  MENU.icone('haie', '<path d="M4 20c0-8 3-13 8-16 5 3 8 8 8 16M12 8v12M8 13l4 3 4-3"/>');
  const B = () => (window.LU_PRET ? LU.banc : null);
  let N = null, quand = null;
  const aller = (id) => { const b = B(); if (!b) return void setTimeout(() => aller(id), 300); if (N) N.fermerFeuille(); b.aller(id); if (N) N.rafraichir(); };
  function bas() {
    const b = B();
    if (!b || b.photo) return [];           /* la photo garde ses trois boutons */
    if (b.enPose) return [{ id: 'arreter', nom: 'Arrêter', icone: 'fermer', type: 'action', faire: () => { b.arreterPose(); N.rafraichir(); } }];
    return [
      { id: 'refermer', nom: 'Refermer la haie', icone: 'haie', type: 'action', faire: () => b.V.fermer(), visible: () => b.lieu === 'vallee' && !!b.V.ouverte },
      { id: 'pose', nom: 'Longue pose', icone: 'pose', type: 'choix', choix: [8, 15, 30].map((s) => ({ id: s, nom: s + ' secondes' })), lire: () => null, ecrire: (s) => { b.commencerPose(+s); N.rafraichir(); } }
    ];
  }
  N = MENU.creer({
    module: 'lucioles', nom: 'Les lucioles', icone: 'luciole',
    peau: { matiere: 'verre', accent: '#d6f27a', fond: '#070c13', trait: '#e4ecd8' },
    son: { muet: { lire: () => !(LU.sons && LU.sons.actif), ecrire: (v) => LU.sons.activer(!v) } },
    gauche: [{ id: 'expert', nom: 'Mesurer', icone: 'expert', type: 'action', faire: () => document.getElementById('mesurer').click(), visible: () => !!document.getElementById('mesurer') }],
    bas, scene: () => (B() ? B().lieu : 'vallee'), aller
  });
  /* la rangée suit la haie, la pose et la photo ; les vraies réussites : la haie écartée, la lanterne allumée */
  setInterval(() => {
    const b = B(); if (!b) return;
    const k = [b.lieu, b.enPose, !!b.photo, !!b.V.ouverte].join();
    if (k === quand) return; quand = k;
    if (b.lieu === 'vallee' && b.V.ouverte) MENU.reussir('vallee');
    N.rafraichir();
  }, 500);
  if (LU.sons && LU.sons.lanterne) { const f = LU.sons.lanterne; LU.sons.lanterne = function (oui) { if (oui) MENU.reussir('chemin'); return f.apply(this, arguments); }; }
})();

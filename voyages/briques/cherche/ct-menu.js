/* Cherche et trouve · les menus communs (../menu). Le livre et ses tableaux restent tels quels ; les devinettes en cours
   restent à l'écran. Tableau « ancien → nouveau » : NOTES.md. */
(function (g) {
  'use strict';
  const CT = g.CT, MENU = g.MENU;
  if (!CT || !CT.ecran || !MENU) return;
  MENU.icone('ct-livre', '<path d="M12 6.5C10 5 7.500 4.500 4.500 5v13c3-.5 5.500 0 7.500 1.500 2-1.500 4.500-2 7.500-1.500V5C16.500 4.500 14 5 12 6.500zM12 6.500v13"/>');
  MENU.icone('ct-loupe', '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/>');
  MENU.icone('ct-grands', '<path d="M3.500 5.500h17v13h-17zM3.500 15l5-5 4 4 3-3 5 5"/>');
  MENU.icone('ct-sommaire', '<path d="M4 4.500h7v6H4zM13 4.500h7v6h-7zM4 13.500h7v6H4zM13 13.500h7v6h-7z"/>');

  const dans = () => CT.ecran.id();
  const tourner = (d) => { if (CT.livre.double !== d) CT.livre.aller(d); };
  function bas() {
    if (dans()) return [
      { id: 'loupe', nom: 'La loupe', icone: 'ct-loupe', type: 'bascule', lire: () => CT.ecran.loupe(), ecrire: () => CT.ecran.loupe(!CT.ecran.loupe()) },
      { id: 'livre', nom: 'Le livre', icone: 'ct-livre', type: 'action', faire: () => aller('livre') }
    ];
    const d = CT.memoire.d.dernier, l = [
      { id: 'sommaire', nom: 'Sommaire', icone: 'ct-sommaire', type: 'action', faire: () => tourner(CT.livre.pageSommaire) },
      { id: 'grands', nom: 'Six grands', icone: 'ct-grands', type: 'action', faire: () => tourner(CT.livre.pageGrands) }
    ];
    if (d && CT.tableau(d)) l.push({ id: 'reprendre', nom: 'Reprendre', icone: 'reprendre', type: 'action', faire: () => aller(d) });
    return l;
  }
  function aller(id) {
    N.fermerFeuille();
    if (dans() !== id) {
      if (dans()) CT.ecran.fermer();
      if (id !== 'livre' && CT.tableau(id)) CT.ecran.ouvrir(id);
    }
    N.rafraichir();
  }

  let secondes = 0, ici = null;
  setInterval(() => { if (document.hidden) return; const s = dans(); if (s !== ici) { ici = s; secondes = 0; if (N) N.rafraichir(); } else secondes++; }, 1000);

  const M = CT.memoire;
  let N = null;
  N = MENU.creer({
    module: 'cherche', nom: 'Le grand livre des trouvailles', icone: 'ct-loupe',
    peau: { matiere: 'papier', accent: '#8e2b22', fond: '#f3e3bd', trait: '#3a2415' },
    vue: {
      zoom: { faire: (f) => CT.ecran.zoom(f), visible: () => !!dans() },
      recentrer: { visible: () => !!dans(), faire: () => CT.ecran.entier() }
    },
    son: { muet: { lire: () => CT.son.muet, ecrire: (v) => { M.d.muet = v; M.ecrire(); CT.son.couper(v); CT.son.jouer('ct-tic'); } } },
    temps: { chrono: () => secondes },
    bas, scene: () => dans() || 'livre', aller
  });
  for (const e of ['ouvrir', 'fermer']) MENU.sur(e, () => setTimeout(() => CT.ecran.redimensionner(), 60));
  g.document.getElementById('tableau').addEventListener('click', () => N.rafraichir());
})(typeof window !== 'undefined' ? window : globalThis);

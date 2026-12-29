/* Paillasse & Compagnie · les menus communs (../menu). Tout ce qui se manipule reste dans la scène ; ici : se déplacer, la vue, le son.
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const PC = window.PC, MENU = window.MENU;
  if (!PC || !PC.coquille || !MENU) return;
  const CO = PC.coquille, L = () => PC.lieux;
  const pret = () => !!(CO.pret && CO.V && L());
  const ici = () => (pret() && L().courant) || 'paillasse';
  const plonge = () => !!(PC.plongee && PC.plongee.etat !== 'dehors');
  const piece = () => pret() && ici() !== 'repaire' && !plonge();

  function aller(id) {
    if (!pret() || L().enRoute) return setTimeout(() => aller(id), 400);
    if (N) N.fermerFeuille();
    Promise.resolve(L().aller(id)).then(() => N.rafraichir());
  }
  const agir = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);

  /* la rangée du bas : revenir, et le geste propre au coin */
  const bas = () => (pret() ? [
    agir('retour', 'Retour', 'annuler', () => { L().retour(); }, { visible: () => plonge() || ici() !== 'piece' }),
    agir('vers-piece', 'La pièce', 'lieux', () => aller('piece'), { visible: () => ici() !== 'piece' && ici() !== 'paillasse' }),
    agir('vers-paillasse', 'La paillasse', 'atelier', () => aller('paillasse'), { visible: () => ici() === 'piece' }),
    agir('goutte', 'Encore la goutte', 'reprendre', () => { CO.O.rejouer(); N.rafraichir(); }, { visible: () => ici() === 'paillasse' && !!CO.O && CO.O.etat === 'finie' }),
    { id: 'porte-etuve', nom: 'La porte', icone: 'musee', type: 'bascule', visible: () => ici() === 'etuve' && !!(PC.etuve && PC.etuve.ouvrir),
      lire: () => !!(PC.etuve && PC.etuve.porteVise), ecrire: (v) => PC.etuve.ouvrir(v) }
  ] : []);

  let secondes = 0, avant = null;
  setInterval(() => { if (document.hidden) return; const c = ici(); if (c !== avant) { avant = c; secondes = 0; } else secondes++; }, 1000);

  const N = MENU.creer({
    module: 'paillasse', nom: 'Paillasse & Compagnie', icone: 'lieux',
    peau: { matiere: 'papier', accent: '#ffd23c', fond: '#fbf4e3', trait: '#3a2c22' },
    vue: {
      zoom: { faire: (f) => { L().pincer(f); L().finPince(); }, visible: piece },
      recentrer: { faire: () => { if (L().ref) { L().zoom = 1; CO.V.camera.viser(Object.assign({}, L().ref), 0.8); } }, visible: piece },
      photo: () => { if (!pret()) return null; CO.image(0.001); const s = CO.V.gl.domElement, c = document.createElement('canvas'); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); return c; },
      oeil: () => {}
    },
    son: PC.sons && { muet: { lire: () => muet, ecrire: (v) => { muet = v; PC.sons.muet(v); } } },
    gauche: [
      { id: 'expert', nom: 'Expert', icone: 'expert', type: 'feuille', titre: 'Expert', elements: [
        agir('mesurer', 'Mesurer la fluidité', 'chrono', () => { N.fermerFeuille(); N.fermer(); if (!document.getElementById('pc-mes')) CO.boutonMesurer(); CO.mesurer(); }, { inactif: () => !pret() })] }
    ],
    bas,
    manette: () => (piece() ? { stickD: { nom: 'Regarder', bouger: (x, y, dt) => L().regarder(x * dt * 520, y * dt * 520) } } : {}),
    scene: ici, aller
  });
  let muet = false;
  PC.bus.ecouter('lieu', (d) => { if (d.phase === 'arrivee') N.rafraichir(); });
  PC.bus.ecouter('vu', (d) => { const id = String((d && d.id) || ''); if (/^(exp|suj):/.test(id)) MENU.reussir(ici()); });
})();

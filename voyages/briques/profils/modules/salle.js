/* Profils · la salle de jeu (les traces de ses jeux, lues telles qu'ils les gardent) */
(function () {
  'use strict';
  const D = (id, nom, indice) => ({ id, nom, groupe: 'La salle de jeu', indice, poids: 1 });
  const decouvertes = [
    D('billard', 'Le pays des billes', 'La table au milieu de la pièce'), D('echecs', 'Le Réveil contre le Sommeil', 'La petite table ronde'), D('peche', 'Ça mord sous la laine', 'Le grand tapis rond'),
    D('pince', 'Un pensionnaire', 'La pince trop tendre en garde quelques-uns'), D('diable', 'Il a osé', 'Dans son coin, tout doucement'), D('flipper', 'Nuit blanche', 'Une bille qui n’a pas sommeil'),
    D('escargots', 'Jour de course', 'Ils avancent sur la moulure, même sans nous'), D('cachette', 'Trouvé', 'Quelqu’un pouffe derrière un meuble'),
  ];
  function releve(S, lire) {
    if (lire('jx.billard')) S.vu('billard');
    if (lire('jx.echecs')) S.vu('echecs');
    const p = lire('jx.peche'); if (p && p.carnet && Object.keys(p.carnet).length) S.vu('peche');
    const g = lire('jx.pince'); if (g && g.gagnes && g.gagnes.length) { S.vu('pince'); S.record('peluches', g.gagnes.length); if (g.gagnes.length >= 12) S.medaille('dortoir'); }
    const t = lire('jx.timide'); if (t && t.bonds) { S.vu('diable'); if (t.bonds >= 6) S.medaille('apprivoise'); }
    if (lire('jx.insomnie')) S.vu('flipper');
    if (lire('jx.escargots')) S.vu('escargots');
    const c = lire('jx.cachecache'); if (c && c.trouvees) { S.vu('cachette'); S.record('trouvees', c.trouvees); }
  }
  PF.module('salle', {
    nom: 'La salle de jeu',
    decouvertes,
    medailles: [
      { id: 'dortoir', nom: 'Dortoir complet', texte: 'Douze pensionnaires assis dans la pièce.' },
      { id: 'apprivoise', nom: 'Plus timide du tout', texte: 'Au sixième bond, c’est lui qui attendait.', secret: true },
    ],
    records: [{ id: 'peluches', nom: 'Peluches adoptées', unite: 'peluches', sens: 'plus' }, { id: 'trouvees', nom: 'Cachettes trouvées', unite: 'fois', sens: 'plus' }],
    deja(S, lire) { releve(S, lire); },
    async creations() { return []; },
    suivre(S) {
      const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
      releve(S, lire); S.stock('jx.', () => releve(S, lire));
    },
  });
})();

/* Ruche · les menus communs (../menu). L’accueil et les informations de jeu restent ; la barre du bas est rangée ici.
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU, RU = window.RU;
  if (!MENU || !RU) return;
  MENU.icone('ru-abeille', 'M12 9c-2.5 0-4 2.200-4 5s1.800 6 4 6 4-3.200 4-6-1.500-5-4-5zM8.500 13h7M9 16.500h6M10 9.500C6 9 3.500 7 4.500 5.200S9.500 5.500 11 9M14 9.500C18 9 20.500 7 19.500 5.200S14.500 5.500 13 9');
  MENU.icone('ru-fleur', 'M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM12 9.500c-3-6 3-6 0 0M14.400 11.300c4.800-4.700 6.600 1 0 0M13.500 14c4.800 4.700 0 8.200-1.500.500M10.500 14c-4.800 4.700 0 8.200 1.500.500M9.600 11.300c-4.800-4.700-6.600 1 0 0');
  let N = null;
  const maj = () => { if (N) N.rafraichir(); };
  const UI = () => window.RUI;

  function aller(id) {
    if (!UI() || !RU.etat) return setTimeout(() => aller(id), 200);
    if (N) N.fermerFeuille();
    /* depuis le plan, on passe l’écran du titre (jamais celui d’une fin, qui se lit) */
    const eclore = document.querySelector('#ru-ecran:not(.ru-cache):not(.sort) h1 ~ .ru-btn');
    if (eclore && !document.querySelector('#ru-ecran .ru-epilogue')) { eclore.click(); return setTimeout(() => aller(id), 1300); }
    if (id === 'journal') UI().journal();
    else UI().onglet(id === 'rosette' ? 'fleurs' : 'ruche');
    maj();
  }
  const onglet = (id, nom, icone, k, lieu) => ({ id, nom, icone, type: 'outil', lire: () => !!UI() && UI().lieu() === lieu, ecrire: () => { UI().onglet(k); maj(); } });

  /* rien à ouvrir derrière l’écran du titre ou d’une fin */
  const enJeu = () => !!UI() && !UI().titre();
  N = MENU.creer({
    module: 'ruche', nom: 'Ruche', icone: 'ru-abeille',
    peau: { matiere: 'papier', accent: '#d99a2b', fond: '#f4ecd8', trait: '#3a2a1a' },
    son: { muet: { lire: () => !!RU.etat && !!UI() && !UI().son(), ecrire: (v) => UI().son(!v) } },
    temps: { pause: { lire: () => !!UI() && UI().arret(), ecrire: (v) => UI().arret(v) } },
    sauver: { elements: [{ id: 'partie', nom: 'Sauvegarde en texte, nouvelle partie', icone: 'emporter', type: 'action', faire: () => { N.fermerFeuille(); UI().partie(); } }] },
    gauche: [
      { id: 'carnet', nom: 'Carnet', icone: 'carnet', type: 'action', faire: () => UI().carnet(), visible: enJeu },
      { id: 'heritages', nom: 'Héritages', icone: 'reprendre', type: 'action', faire: () => { UI().onglet('heritages'); maj(); }, visible: enJeu }
    ],
    bas: () => (enJeu() ? [
      onglet('ruche', 'La ruche', 'ru-abeille', 'ruche', 'ruche'),
      onglet('fleurs', 'Les fleurs', 'ru-fleur', 'fleurs', 'rosette'),
      { id: 'journal', nom: 'Journal', icone: 'fiches', type: 'action', faire: () => UI().journal() }
    ] : []),
    scene: () => (UI() ? UI().lieu() : 'ruche'), aller
  });
  document.addEventListener('ruche:etat', maj);
  const abonner = () => { if (!RU.etat || !RU.on) return setTimeout(abonner, 300); RU.on('fin', () => MENU.reussir('ruche')); };
  abonner();
  maj();
})();

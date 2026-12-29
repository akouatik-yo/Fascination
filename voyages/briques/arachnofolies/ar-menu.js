/* Arachnofolies · les menus communs (../menu). Les commandes restent dans ARI (ar-interface.js) : ici on les range.
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU;
  if (!MENU || typeof ARI === 'undefined') return;
  const I = ARI.ICONES;
  for (const n of ['chantier', 'ecouter', 'harpe', 'songe', 'voyage', 'regie', 'araignee']) MENU.icone('ar-' + n, I[n]);
  let N = null;
  const maj = () => { if (N) N.rafraichir(); };

  const sceneCourante = () => (ARI.mode === 'harpe' ? 'harpe' : ARI.mode === 'ecouter' ? 'ecoute' : ARI.scene ? ARI.scene.id : 'epeire');
  function aller(id) {
    if (!ARI.scene) return setTimeout(() => aller(id), 200);
    if (ARI.voyage) ARI.arreterVoyage();
    ARI.fermerPanneau(); if (N) N.fermerFeuille();
    const mode = id === 'harpe' ? 'harpe' : id === 'ecoute' ? 'ecouter' : null;
    if (!mode) ARI.ouvrirScene(id);
    else if (ARI.scene.modes.includes(mode)) ARI.changerMode(mode);
    else ARI.ouvrirScene('epeire', { mode });
    maj();
  }

  const MODES = [['contempler', 'Contempler', 'regarder'], ['chantier', 'La tisser', 'ar-chantier'], ['ecouter', 'Écouter', 'ar-ecouter'], ['harpe', 'Harpe', 'ar-harpe']];
  const DESSINS = { plongee: 'approcher', suivre: 'suivre', effleurer: 'guider' };
  const geste = (g) => ({ id: 'geste-' + g.id, nom: g.nom, icone: DESSINS[g.id] || 'plus', type: 'action', faire: () => { g.faire(); maj(); }, actif: g.actif });
  function bas() {
    if (ARI.voyage) return [{ id: 'arreter', nom: 'Arrêter le voyage', icone: 'fermer', type: 'action', faire: () => { ARI.arreterVoyage(); maj(); } }];
    const s = ARI.scene; if (!s) return [];
    const dock = MODES.filter(([m]) => s.modes.includes(m));
    const l = dock.length > 1 ? dock.map(([m, nom, icone]) => ({ id: 'mode-' + m, nom, icone, type: 'outil', lire: () => ARI.mode === m, ecrire: () => { ARI.changerMode(m); maj(); } })) : [];
    if (ARI.chantier.la) l.push({ id: 'debut', nom: 'Premier fil', icone: 'recommencer', type: 'action', faire: () => ARI.chantier.debut() });
    const g = ARI.gestes().map(geste);
    if (l.length + g.length > 8) l.push({ id: 'gestes', nom: 'Gestes', icone: 'plus', type: 'groupe', elements: g }); else l.push(...g);
    return l;
  }

  const reglage = (cle) => () => ARI.reglages[cle];
  const curseur = (id, nom, icone, cle, texte) => ({ id, nom, icone, type: 'curseur', min: 0, max: 1, pas: 0.01, lire: reglage(cle), ecrire: (v) => ARI.regler(cle, v), texte });
  const bascule = (id, nom, icone, cle, note) => ({ id, nom, icone, note, type: 'bascule', lire: reglage(cle), ecrire: (v) => ARI.regler(cle, v) });
  const reglages = [
    curseur('rosee', 'Rosée', 'approcher', 'rosee', (v) => (v < .05 ? 'sèche' : v < .4 ? 'légère' : v < .8 ? 'aube' : 'lourde')),
    curseur('vent', 'Vent', 'hesitation', 'vent', (v) => (v < .05 ? 'calme' : v < .4 ? 'brise' : v < .75 ? 'vent' : 'coup de vent')),
    curseur('nuit', 'Heure', 'soleil', 'nuit', (v) => (v < .15 ? 'aube' : v < .5 ? 'matin voilé' : v < .85 ? 'crépuscule' : 'nuit')),
    bascule('masquer', 'Masquer les araignées', 'ar-araignee', 'masquer', 'Les toiles restent ; un point de lumière les remplace.'),
    bascule('discret', 'Textes discrets', 'oeil', 'discret', 'Ils reviennent au toucher.')
  ];

  const chantier = () => !ARI.voyage && ARI.chantier.la;
  N = MENU.creer({
    module: 'arachnofolies', nom: 'Arachnofolies', icone: 'ar-araignee',
    peau: { matiere: 'verre', accent: '#ffc575', fond: '#081916', trait: '#fff4df' },
    vue: {
      recentrer: { faire: () => ARI.recentrer(), visible: () => !ARI.hoteN && !ARI.voyage },
      photo: () => ARI.photographier()
    },
    son: { muet: { lire: () => !ARI.son, ecrire: (v) => ARI.basculerSon(!v) } },
    temps: {
      pause: { visible: () => ARI.voyage || ARI.chantier.la, lire: () => (ARI.voyage ? ARI.voyagePause : ARI.chantier.pause), ecrire: (v) => (ARI.voyage ? ARI.pauseVoyage(v) : ARI.chantier.jouer(!v)) },
      vitesse: { visible: chantier, choix: [0.25, 1, 4, 14], lire: () => (ARI.chantier.la ? ARI.chantier.vitesse : 1), ecrire: (v) => { ARI.chantier.vitesse = v; } },
      avancer: { visible: chantier, faire: () => ARI.chantier.pas(0.03) },
      reculer: { visible: chantier, faire: () => ARI.chantier.pas(-0.03) },
      suivant: { visible: () => ARI.voyage, faire: () => ARI.voyageSuivant(), nom: 'Tableau suivant' }
    },
    reglages,
    gauche: [
      { id: 'fiches', nom: 'Fiches', icone: 'fiches', type: 'action', faire: () => ARI.ouvrirFiche() },
      { id: 'voyage', nom: 'Voyage', icone: 'ar-voyage', type: 'bascule', lire: () => ARI.voyage, ecrire: (v) => { if (v) ARI.lancerVoyage(); else ARI.arreterVoyage(); maj(); } },
      { id: 'expert', nom: 'Expert', icone: 'expert', type: 'feuille', titre: 'Expert', elements: [
        { id: 'regie', nom: 'Régie des scènes', icone: 'ar-regie', type: 'action', faire: () => { N.fermerFeuille(); ARI.ouvrirRegie(); } },
        { id: 'apropos', nom: 'À propos, gestes et clavier', icone: 'aide', type: 'action', faire: () => { N.fermerFeuille(); ARI.ouvrirAPropos(); } }] }
    ],
    bas, scene: sceneCourante, aller
  });

  /* « Économie » des réglages généraux commande la définition du module */
  const qualite = (v) => ARI.regler('qualite', v.qualite === 'eco' ? 'eco' : 'auto');
  MENU.sur('general', qualite);
  if (MENU.general.lire().qualite === 'eco') qualite(MENU.general.lire());
  document.addEventListener('arachno:etat', maj);
  document.addEventListener('arachno:scene', maj);
  /* un chantier regardé jusqu'au dernier fil compte comme pratiqué */
  setInterval(() => { if (!document.hidden && ARI.chantier.la && ARI.chantier.fini) MENU.reussir(ARI.scene.id); }, 2000);
  maj();
})();

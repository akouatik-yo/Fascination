/* La Fourmilière · les menus communs (../menu). Les commandes restent dans FOU.IF (fo-interface.js) : ici on les range.
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU, FOU = window.FOU, IF = FOU && FOU.IF;
  if (!MENU || !IF) return;
  for (const n of Object.keys(IF.OUTILS)) MENU.icone('fo-' + n, IF.ICONES[n]);
  for (const n of ['experiences', 'ecouter', 'fourmi', 'voyage', 'regie', 'journal']) MENU.icone('fo-' + n, IF.ICONES[n]);
  let N = null;
  const maj = () => { if (N) N.rafraichir(); };

  function aller(id) {
    if (!IF.scene) return setTimeout(() => aller(id), 200);
    if (IF.voyage) IF.arreterVoyage();
    IF.fermerPanneau(); if (N) N.fermerFeuille();
    IF.ouvrirScene(id); maj();
  }

  const choixOutil = (id) => ({ id, nom: IF.OUTILS[id][0], icone: 'fo-' + id });
  function bas() {
    if (IF.voyage) return [{ id: 'arreter', nom: 'Arrêter le voyage', icone: 'fermer', type: 'action', faire: () => { IF.arreterVoyage(); maj(); } }];
    const s = IF.scene; if (!s) return [];
    const outils = (s.outils || ['regarder']).filter((o) => IF.OUTILS[o]);
    const l = [{ id: 'fourmi', nom: 'Ma fourmi', icone: 'fo-fourmi', type: 'action', faire: () => IF.maFourmi() }];
    if (outils.includes('sucre')) l.push({ id: 'sucre', nom: 'Du sucre', icone: 'fo-sucre', type: 'outil', lire: () => IF.outil() === 'sucre', ecrire: () => IF.outil(IF.outil() === 'sucre' ? 'regarder' : 'sucre') });
    if (outils.length > 1) l.push({ id: 'outils', nom: 'Outils', icone: 'outils', type: 'choix', choix: outils.map(choixOutil), lire: () => IF.outil(), ecrire: (v) => IF.outil(v), actif: () => !['regarder', 'sucre'].includes(IF.outil()) });
    if ((s.vues || []).length > 1) l.push({ id: 'vue', nom: 'Vue', icone: 'camera', type: 'choix', choix: s.vues.map((v) => ({ id: v, nom: IF.NOMS_VUES[v] })), lire: () => IF.inst.vue(), ecrire: (v) => { IF.inst.vue(v); maj(); } });
    l.push({ id: 'odeurs', nom: 'Odeurs', icone: 'fo-traceur', type: 'bascule', lire: () => IF.reglages.chimie, ecrire: (v) => IF.regler('chimie', v) });
    const exps = IF.experiences();
    if (exps.length) l.push({ id: 'experiences', nom: 'Expériences', icone: 'fo-experiences', type: 'choix', choix: exps, lire: () => IF.experience, ecrire: (v) => { IF.lancerExperience(v); maj(); } });
    l.push({ id: 'ecouter', nom: 'Écouter', icone: 'fo-ecouter', type: 'bascule', lire: () => IF.mode === 'ecouter', ecrire: (v) => { IF.changerMode(v ? 'ecouter' : 'regarder'); maj(); } });
    return l;
  }

  const r = (k) => () => IF.reglages[k];
  const bascule = (id, nom, cle, note) => ({ id, nom, note, icone: 'coche', type: 'bascule', lire: r(cle), ecrire: (v) => IF.regler(cle, v) });
  /* les curseurs du terrain : certains le recréent, on n'applique qu'une fois le doigt arrêté */
  const attentes = {};
  function curseur(c) {
    const cle = c.cle === 'duree-jour' ? 'dureeJour' : c.cle;
    let voulu = null;
    return { id: c.cle, nom: c.nom, icone: c.cle === 'duree-jour' ? 'chrono' : 'reglages', type: 'curseur', min: c.min, max: c.max, pas: c.pas,
      lire: () => (voulu == null ? IF.reglages[cle] : voulu),
      ecrire: (v) => { voulu = +v; clearTimeout(attentes[cle]); attentes[cle] = setTimeout(() => { IF.regler(cle, voulu); voulu = null; }, 500); },
      texte: (v) => (c.cle === 'duree-jour' ? v + ' min' : '× ' + String(Math.round(v * 100) / 100).replace('.', ',')) };
  }
  const reglages = () => [
    { id: 'ambiance', nom: 'Ambiance', icone: 'soleil', type: 'choix', choix: Object.keys(IF.NOMS_AMB).map((id) => ({ id, nom: IF.NOMS_AMB[id] })), lire: r('ambiance'), ecrire: (v) => IF.regler('ambiance', v) },
    ...((IF.scene && IF.scene.reglages) || []).map(curseur),
    bascule('cycle', 'Journée et nuit en boucle', 'cycle'),
    bascule('evenements', 'Évènements au hasard', 'evenements', 'Averses, proies, vol nuptial.'),
    bascule('etiquettes', 'Anneau et étiquette de suivi', 'etiquettes'),
    bascule('discret', 'Textes discrets', 'discret', 'Ils reviennent au toucher.'),
    bascule('garder', 'Garder ma colonie', 'garder', 'La reprendre ici, la prochaine fois.')
  ];

  let ambAvant = 'jour';
  N = MENU.creer({
    module: 'fourmiliere', nom: 'La Fourmilière', icone: 'fo-fourmi',
    peau: { matiere: 'verre', accent: '#f0b458', fond: '#140d07', trait: '#fff2d6' },
    vue: {
      zoom: { faire: (f) => IF.zoomer(f), visible: () => !IF.voyage },
      recentrer: { faire: () => IF.recentrer(), visible: () => !IF.voyage },
      photo: () => IF.photo(),
      neon: { lire: () => IF.reglages.ambiance === 'neon', ecrire: (v) => { if (v) { ambAvant = IF.reglages.ambiance; IF.regler('ambiance', 'neon'); } else IF.regler('ambiance', ambAvant === 'neon' ? 'jour' : ambAvant); } }
    },
    son: { muet: { lire: () => !IF.reglages.son, ecrire: (v) => IF.basculerSon(!v) } },
    temps: {
      pause: { lire: () => IF.temps.pause, ecrire: (v) => { IF.temps.pause = v; } },
      vitesse: { choix: [0.25, 1, 3, 10], lire: r('vitesse'), ecrire: (v) => IF.regler('vitesse', v) },
      suivant: { visible: () => IF.voyage, faire: () => IF.voyageSuivant(), nom: 'Tableau suivant' },
      heure: () => IF.temps.heure
    },
    reglages,
    gauche: [
      { id: 'fiches', nom: 'Fiches', icone: 'fiches', type: 'action', faire: () => IF.ouvrirFiche() },
      { id: 'journal', nom: 'Journal', icone: 'carnet', type: 'action', faire: () => IF.ouvrirJournal() },
      { id: 'voyage', nom: 'Voyage', icone: 'fo-voyage', type: 'bascule', lire: () => IF.voyage, ecrire: (v) => { if (v) IF.lancerVoyage(); else IF.arreterVoyage(); maj(); } },
      { id: 'expert', nom: 'Expert', icone: 'expert', type: 'feuille', titre: 'Expert', elements: [
        { id: 'regie', nom: 'Régie des scènes', icone: 'fo-regie', type: 'action', faire: () => { N.fermerFeuille(); IF.ouvrirRegie(); } },
        { id: 'apropos', nom: 'À propos, gestes et clavier', icone: 'aide', type: 'action', faire: () => { N.fermerFeuille(); IF.ouvrirAPropos(); } }] }
    ],
    bas, scene: () => (IF.scene ? IF.scene.id : 'europe'), aller
  });

  /* « Économie » des réglages généraux commande la définition du module */
  const qualite = (v) => IF.regler('qualite', v.qualite === 'eco' ? '0' : 'auto');
  MENU.sur('general', qualite);
  if (MENU.general.lire().qualite === 'eco') qualite(MENU.general.lire());
  document.addEventListener('fourmiliere:etat', maj);
  document.addEventListener('fourmiliere:scene', maj);
  maj();
})();

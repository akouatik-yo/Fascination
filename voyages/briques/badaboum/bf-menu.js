/* Badaboum & Fils · les menus communs (../menu) et la manette (../manette). Tableau « ancien → nouveau » : NOTES.md.
   Restent à l'écran (le jeu lui-même) : la page de titre, le tableau des missions, la palette des charges, la ligne de temps, le levier,
   les cadrans, le contrat, la petite carte de la rue, la fiche de la charge choisie, le panneau et les exemples du chantier libre,
   la barre du film, son bouton de devis et le devis. */
(function (g) {
  'use strict';
  const BF = g.BF, MENU = g.MENU;
  if (!BF || !MENU || !BF.jeu) return;
  const J = BF.jeu, $ = (s) => document.querySelector(s);
  let N = null;
  const ecran = () => (J.courant() || {}).menu;
  const sur = (nom) => (J.ecran() === nom ? ecran() : null);
  const pose = () => sur('prepa'), chantier = () => sur('constructeur'), seance = () => sur('spectacle');
  const relire = () => setTimeout(() => N && N.rafraichir(), 0);
  const allerAvant = J.aller;
  J.aller = (nom, arg) => { if (N) N.fermerFeuille(); if (nom === 'tir' && arg) derniere = arg.libre ? 'constructeur' : arg.mission.id; allerAvant(nom, arg); relire(); };

  /* ── le plan : les seize missions et le chantier libre ── */
  let derniere = null;
  function aller(id) {
    if (!J.ecran()) { setTimeout(() => aller(id), 300); return; }
    if (N) N.fermerFeuille();
    if (id === 'constructeur') { J.aller('constructeur'); return; }
    const m = BF.missions.find((q) => q.id === id); if (!m) return;
    if (m.bientot) J.aller('bureau', m.chapitre); else J.aller('prepa', { mission: m });
  }
  const scene = () => { const n = J.ecran(), e = ecran(); return n === 'constructeur' ? 'constructeur' : (n === 'prepa' || n === 'spectacle') && e ? e.id() : n === 'tir' ? derniere : null; };

  /* ── le retour d'Android : le devis, la fiche de la charge ── */
  const retourDAvant = g.voyagesBack;
  g.voyagesBack = () => {
    const devis = $('.bf-devis');
    if (devis) { devis.remove(); document.querySelectorAll('.bf-au-devis').forEach((q) => q.classList.remove('bf-au-devis')); return true; }
    if (pose() && pose().fermerCharge()) return true;
    return typeof retourDAvant === 'function' ? retourDAvant() === true : false;
  };

  const temps = {
    pause: { visible: () => !!seance(), lire: () => !!seance() && seance().pause.lire(), ecrire: (v) => { if (seance()) seance().pause.ecrire(v); } },
    vitesse: { visible: () => !!seance(), choix: [{ id: 0.25, nom: 'Tortue : au ralenti' }, { id: 1, nom: 'Lièvre : normal' }], lire: () => (seance() && seance().lent.lire() ? 0.25 : 1), ecrire: (v) => { if (seance()) seance().lent.ecrire(v < 1); } }
  };

  const action = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
  const relu = (f) => () => { f(); relire(); };
  const defaire = (A) => [
    action('annuler', 'Annuler', 'annuler', relu(() => A.annuler()), { inactif: () => !A.peutAnnuler() }),
    action('refaire', 'Refaire', 'refaire', relu(() => A.refaire()), { inactif: () => !A.peutRefaire() })];
  function bas() {
    const n = J.ecran(), A = ecran();
    if (n === 'bureau') return [action('regarder', 'Juste regarder', 'spectacle', () => J.regarder(0))];
    if (!A) return [];
    if (n === 'prepa') return [
      action('retour', A.libre ? 'La bâtisse' : 'Les missions', 'reculer', () => A.retour()),
      ...defaire(A),
      action('vider', 'Tout enlever', 'corbeille', relu(() => A.vider()), { inactif: () => !A.peutVider() })];
    if (n === 'constructeur') return [
      action('charger', 'Poser les charges', 'prise', () => A.charger()),
      action('souffler', 'Souffle dessus', 'surprise', () => A.souffler()),
      ...defaire(A)];
    if (n === 'spectacle') return [
      action('retour', 'Retour', 'reculer', () => A.retour()),
      action('revoir', 'Revoir', 'recommencer', relu(() => A.revoir())),
      { id: 'camera', nom: 'Caméra', icone: 'camera', type: 'choix', choix: A.cameras, lire: () => A.camera.lire(), ecrire: (id) => A.camera.ecrire(id) }];
    return [];
  }

  const va = (nom) => () => J.ecran() && J.aller(nom);
  const gauche = [
    action('accueil', 'Accueil', 'maison', va('titre'), { actif: () => J.ecran() === 'titre' }),
    action('missions', 'Missions', 'lieux', va('bureau'), { actif: () => J.ecran() === 'bureau' }),
    action('constructeur', 'Chantier libre', 'atelier', va('constructeur'), { actif: () => J.ecran() === 'constructeur' })
  ];

  /* ── la manette : la charge choisie se déplace de pièce en pièce ── */
  if (g.MANETTE && g.MANETTE.atelier) {
    const P = () => pose() && pose().piece;
    g.MANETTE.atelier({
      id: 'badaboum', nom: 'La pose', eviter: ['.bf-palette', '.bf-temps', '.bf-poste', '.bf-menu', '.bf-contrat', '.bf-carte-rue'],
      actif: () => !!pose() && pose().pret() && !$('.bf-attente'),
      choisie: () => P().choisie(),
      /* gauche : d'une pièce à l'autre ; droite : le sens de la poussée ; réglette : son heure */
      get axes() { const p = P(); return { gd: true, hb: true, prof: false, rot: p && p.fleche() ? 'y' : undefined, taille: p && p.temps() ? [0, 20] : undefined }; },
      pas: { move: 1, fin: 1, rot: 1, taille: 0.02 }, vitesse: 4,
      bouger: (v) => P().bouger(v), repere: () => ({ droite: [1, 0], fond: [0, -1] }), projeter: (x, y, z) => P().projeter(x, y, z),
      valider: () => P().valider(), annuler: () => P().annuler(), copier: () => P().copier(), jeter: () => P().jeter(), voisine: (s) => P().voisine(s)
    });
  }
  const manette = () => {
    if (pose() && !(g.MANETTE && g.MANETTE.atelierActif && g.MANETTE.atelierActif())) return { RT: { nom: 'Tirer !', faire: () => pose().tirer() } };
    if (chantier()) return { croix: { nom: 'Étages et travées', faire: (d) => { const C = chantier(); if (d === 'haut' || d === 'bas') C.etages(d === 'haut' ? 1 : -1); else C.travees(d === 'droite' ? 1 : -1); } } };
    return {};
  };

  MENU.icone('maison', '<path d="M4 11.5 12 4l8 7.5M6 10v10h12V10M10 20v-6h4v6"/>');

  N = MENU.creer({
    module: 'badaboum', nom: 'Badaboum & Fils', icone: 'outils',
    /* la même bande dessinée que Fracas et Patatras : papier jaune, gros trait noir, ombre pleine (la suite dans badaboum.css) */
    peau: { matiere: 'encre', fond: '#ffe9a6', trait: '#1c1320', accent: '#c4161c' },
    vue: {
      zoom: { faire: (f) => pose().zoomer(f), visible: () => !!pose() },
      recentrer: { faire: () => pose().recentrer(), visible: () => !!pose() },
      oeil: (cache) => document.body.classList.toggle('bf-sans-habits', cache)
    },
    son: { muet: { lire: () => J.muet(), ecrire: (v) => { J.muet(!!v); if (!v && BF.son) J.son('clic'); } } },
    temps,
    gauche, bas, scene, aller, manette
  });

  /* le dessin et ses informations s'écartent des menus ouverts */
  let place = '';
  new MutationObserver(() => {
    const st = document.documentElement.style, v = st.getPropertyValue('--mn-bas') + '|' + st.getPropertyValue('--mn-droite') + '|' + st.getPropertyValue('--mn-gauche') + '|' + st.getPropertyValue('--mn-haut');
    if (v === place) return; place = v; const c = J.courant(); if (c && c.taille && (pose() || chantier())) c.taille();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
})(typeof window !== 'undefined' ? window : globalThis);

/* La Maison Patatras · les menus communs (../menu) et la manette (../manette). Tableau « ancien → nouveau » : NOTES.md.
   Restent à l'écran (le jeu lui-même) : la page de titre, la maison et ses fiches, les cartes de panne et de fin, le titre et la barre d'étapes,
   le bac à pièces, la fiche de la pièce choisie, « Une idée ? » et le plateau « Et après ? ». */
(function (g) {
  'use strict';
  const MP = g.MP, MENU = g.MENU;
  if (!MP || !MENU || !MP.jeu) return;
  const J = MP.jeu, U = MP.ui, $ = (s) => document.querySelector(s);
  let N = null;
  const ecran = () => J.ecran && J.ecran.menu;
  const spectacle = () => (J.nom === 'spectacle' ? ecran() : null);
  const atelier = () => (J.nom === 'atelier' ? ecran() : null);
  const relire = () => setTimeout(() => N && N.rafraichir(), 0);
  const allerAvant = J.aller;
  J.aller = (nom, arg) => { if (N) N.fermerFeuille(); allerAvant(nom, arg); relire(); };

  /* ── le plan : la maison, chaque machine, l'atelier ── */
  function aller(id) {
    if (!J.demarre) { setTimeout(() => aller(id), 300); return; }
    if (N) N.fermerFeuille();
    if (id === 'maison') J.aller('maison');
    else if (id === 'atelier') J.aller('accueilAtelier');
    else { const def = MP.machines.find((m) => m.id === id); if (def) J.aller('spectacle', { def }); }
  }
  const scene = () => {
    if (!J.demarre || J.nom === 'titre') return null;
    if (J.nom === 'spectacle') { const e = ecran(); return e && J.ecran.def && !J.ecran.grande ? J.ecran.def.id || null : 'maison'; }
    return J.nom === 'maison' ? 'maison' : 'atelier';
  };

  /* ── le retour d'Android : la carte ouverte, le plateau, la fiche ── */
  const retourDAvant = g.voyagesBack;
  g.voyagesBack = () => {
    const voile = $('.mp-voile');
    if (voile) { voile.remove(); return true; }
    const croix = $('.mp-plateau-suite:not([hidden]) .mp-rond') || $('.mp-fiche:not([hidden]) .mp-fermer');
    if (croix) { croix.click(); return true; }
    return typeof retourDAvant === 'function' ? retourDAvant() === true : false;
  };

  /* ── le temps : la machine qu'on regarde, ou qu'on essaie ── */
  const lent = () => (spectacle() ? spectacle().lent : atelier() && atelier().essai() ? atelier().lent : null);
  const temps = {
    pause: { visible: () => !!spectacle(), lire: () => !!spectacle() && spectacle().pause.lire(), ecrire: (v) => { if (spectacle()) spectacle().pause.ecrire(v); } },
    vitesse: { visible: () => !!lent(), choix: [{ id: 0.28, nom: 'Tortue : au ralenti' }, { id: 1, nom: 'Lièvre : normal' }], lire: () => (lent() && lent().lire() ? 0.28 : 1), ecrire: (v) => { if (lent()) lent().ecrire(v < 1); } },
    suivant: { get nom() { return 'Machine suivante'; }, faire: () => spectacle().suivante(), visible: () => !!spectacle() && spectacle().tournee }
  };

  const action = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
  const relu = (f) => () => { f(); relire(); };
  function bas() {
    if (J.nom === 'maison') return [action('tout-regarder', 'Tout regarder', 'spectacle', () => ecran().visite())];
    if (J.nom === 'mesMachines') return [
      action('ouvrir-fichier', 'Ouvrir un fichier', 'emporter', () => J.ouvrirFichier()),
      action('nouvelle', 'Nouvelle', 'plus', () => J.aller('accueilAtelier'))];
    const S = spectacle();
    if (S) return [
      action('retour', 'Retour', 'maison', () => S.retour()),
      action('recommencer', 'Recommencer', 'recommencer', relu(S.recommencer)),
      action('suivre', 'Suivre', 'suivre', S.suivre, { visible: () => S.libre() })];
    const A = atelier();
    if (!A || !A.pret()) return [];
    if (A.essai()) return [
      action('corriger', 'Corriger', 'atelier', relu(A.corriger)),
      action('encore', 'Encore', 'recommencer', relu(A.encore))];
    return [
      action('essayer', A.mode === 'saboter' ? 'La catastrophe' : 'Essayer', 'lecture', relu(A.essayer)),
      action('juste-avant', 'Juste avant', 'reprendre', relu(A.reprendre), { visible: A.peutReprendre }),
      action('continuer', 'Continue', 'plus', relu(A.suite), { visible: A.peutSuivre, actif: A.suiteActive }),
      action('annuler', 'Annuler', 'annuler', relu(A.annuler), { inactif: () => !A.peutAnnuler() }),
      action('refaire', 'Refaire', 'refaire', relu(A.retablir), { inactif: () => !A.peutRefaire() }),
      { id: 'ficelle', nom: 'Ficelle', icone: 'lier', type: 'bascule', lire: A.ficelleActive, ecrire: relu(A.ficelle) },
      { id: 'machine', nom: 'Lieu et but', icone: 'horizon', type: 'groupe', visible: () => !!(A.lieu || A.but), elements: [
        action('lieu', 'Le lieu', 'horizon', () => { N.fermer(); A.lieu(); }, { visible: () => !!A.lieu }),
        action('but', 'Le but', 'coche', () => { N.fermer(); A.but(); }, { visible: () => !!A.but })] },
      action('vider', 'Tout enlever', 'corbeille', relu(() => A.vider()), { visible: () => !!A.vider }),
      action('reprendre-zero', 'Reprendre à zéro', 'corbeille', relu(() => A.aZero()), { visible: () => !!A.aZero })
    ];
  }

  const gauche = [
    action('maison', 'La maison', 'maison', () => J.demarre && J.aller('maison'), { actif: () => J.nom === 'maison' }),
    action('atelier', 'Atelier', 'atelier', () => J.demarre && J.aller('accueilAtelier'), { actif: () => J.nom === 'accueilAtelier' || J.nom === 'atelier' }),
    action('machines', 'Mes machines', 'carnet', () => J.demarre && J.aller('mesMachines'), { actif: () => J.nom === 'mesMachines' }),
    action('retour-atelier', 'Retour', 'reculer', () => atelier().retour(), { visible: () => !!atelier() && atelier().mode !== 'libre' })
  ];

  /* ── l'atelier à la manette, virtuelle ou vraie ── */
  if (g.MANETTE && g.MANETTE.atelier) {
    const P = () => atelier() && atelier().piece;
    g.MANETTE.atelier({
      id: 'patatras', nom: 'L’atelier', eviter: ['.mp-bac', '.mp-panneau', '.mp-tiroir', '.mp-plateau-suite', '.mp-idee'],
      actif: () => !!atelier() && atelier().pret() && !atelier().essai() && !$('.mp-voile'),
      choisie: () => P().choisie(), voisins: () => P().voisins(),
      /* au mur : la croix de gauche fait gauche-droite et haut-bas ; dans une pièce : gauche-droite et profondeur */
      get axes() { const p = P(); return { gd: true, prof: !!p && !p.plat(), hb: true, rot: 'y', taille: (p && p.taille()) || undefined }; },
      pas: { move: 0.1, fin: 0.02, rot: 45, taille: 0.1 }, vitesse: 1.2,
      bouger: (v) => P().bouger(v), repere: () => ({ droite: [1, 0], fond: [0, -1] }), projeter: (x, y, z) => P().projeter(x, y, z),
      valider: () => P().valider(), annuler: () => P().annuler(), copier: () => P().copier(), jeter: () => P().jeter(), poser: () => P().poser(), voisine: (s) => P().voisine(s)
    });
  }

  /* « Garder » : les machines de l'atelier */
  const gardees = () => {
    const A = atelier(), M = MP.machinesGardees;
    if (!A || !A.gardable) return undefined;
    return { liste: M.liste, ouvrir: M.ouvrir, supprimer: M.supprimer, enregistrer: () => { N.fermerFeuille(); A.garder(); },
      elements: [action('fichier', 'Partager en fichier', 'emporter', () => A.fichier())] };
  };

  MENU.icone('lier', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>');
  MENU.icone('maison', '<path d="M4 11.5 12 4l8 7.5M6 10v10h12V10M10 20v-6h4v6"/>');

  N = MENU.creer({
    module: 'patatras', nom: 'La Maison Patatras', icone: 'outils',
    /* la même bande dessinée que Fracas : papier jaune, gros trait noir, ombre pleine (la suite dans patatras.css) */
    peau: { matiere: 'encre', fond: '#ffe9a6', trait: '#1c1320', accent: '#c4161c' },
    vue: {
      zoom: { faire: (f) => atelier().zoomer(f), visible: () => !!atelier() && !atelier().essai() },
      recentrer: { faire: () => (spectacle() ? spectacle().suivre() : atelier().recentrer()), visible: () => !!spectacle() || (!!atelier() && !atelier().essai()) },
      oeil: (cache) => document.body.classList.toggle('mp-sans-habits', cache)
    },
    son: { muet: U.muet },
    temps,
    get sauver() { return gardees(); },
    gauche, bas, scene, aller
  });

  /* le bac et la fiche s'écartent des menus (patatras.css, --mn-*) ; la vue de l'atelier remonte au-dessus de la rangée du bas */
  let placeBas = '';
  new MutationObserver(() => { const v = document.documentElement.style.getPropertyValue('--mn-bas'); if (v === placeBas) return; placeBas = v; if (atelier() && J.ecran.taille) { J.ecran.taille(); atelier().recadrer(); } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
})(typeof window !== 'undefined' ? window : globalThis);

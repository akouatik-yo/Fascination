/* Fracas · les menus communs (../menu). Tableau « ancien → nouveau » : NOTES.md.
   Restent à l'écran (le jeu lui-même) : la page de titre, le pupitre du canon (munitions, creuset, leviers), le titre et les buts,
   le chrono du rail, la facture, les panneaux de fin, la palette et la barre d'objet de l'atelier. */
(function (g) {
  'use strict';
  const FC = g.FC, MENU = g.MENU;
  if (!FC || !MENU || !FC.jeu || !FC.ui) return;
  const J = FC.jeu, { lire, garder } = FC.ui;
  const $ = (s) => document.querySelector(s);

  const cinema = () => !!(FC.cinema && FC.cinema.actif());
  const affiche = () => !!(FC.accueil && FC.accueil.couvert());
  const edition = () => !!(FC.atelier && FC.atelier.menu && FC.atelier.menu.edition());
  const essai = () => !!(J.niveau && J.niveau.atelier === 'test');
  const livre = () => !!$('.fc-chap-voile');
  const salle = () => !!(J.niveau && J.niveau.armageddon);       // salle à raser : la facture du vautour
  const rail = () => !!(J.niveau && J.niveau.mode === 'armageddon');   // canon sur rail : un arsenal
  const jeu = () => J.pret && !!J.niveau && !affiche() && !edition() && !cinema() && !livre();

  /* ── les fenêtres du jeu : ce qui les ferme (retour d'Android, changement de scène) ── */
  const cliquer = (s) => { const b = $(s); if (!b) return false; b.click(); return true; };
  function fermerUneFenetre() {
    if (J.tiroir && J.tiroir.ouvert()) { J.tiroir.fermer(); return true; }
    if (J.C && J.C.ouvert()) { J.C.fermer(); return true; }
    if (cliquer('.fc-voile.fc-mien header button[aria-label="Fermer"]')) return true;
    const facture = $('.fc-voile-facture');                        // la facture n'a pas de croix : on la replie comme « Continuer »
    if (facture) { facture.querySelector('.fc-actions button').click(); return true; }
    if (livre()) { FC.chapitresEcran.fermer(); return true; }
    if (cinema()) { FC.cinema.quitter(); return true; }
    return false;
  }
  const retourDAvant = g.voyagesBack;
  g.voyagesBack = () => fermerUneFenetre() || (typeof retourDAvant === 'function' ? retourDAvant() === true : false);
  function ranger() {
    if (cinema()) FC.cinema.cesser();
    for (let i = 0; i < 6 && !cinema() && fermerUneFenetre(); i++);
  }

  /* ── les scènes du plan : les huit chapitres, l'atelier, le cinéma ── */
  function aller(id) {
    if (!J.pret) { setTimeout(() => aller(id), 300); return; }
    ranger(); if (N) N.fermerFeuille();
    if (id === 'atelier') FC.atelier.ouvrir();
    else if (id === 'cinema') FC.cinema.lancer(false);
    else { const n = FC.chapitresEcran && FC.chapitresEcran.premiere(id); if (n) FC.ouvrirNiveau(n); }
    setTimeout(() => N && N.rafraichir(), 600);
  }
  const scene = () => (!J.pret || affiche() ? null : cinema() ? 'cinema' : J.niveau && J.niveau.atelier ? 'atelier' : J.niveau ? FC.chapitreId(J.niveau.id) : null);

  /* ── le temps : ralenti, pause, dernier tir annulé, niveaux voisins ── */
  const voisin = (d) => (jeu() && !J.niveau.atelier ? FC.chapitresEcran.voisin(J.niveau.id, d) : null);
  const changerDeNiveau = (d) => ({
    get nom() { return cinema() ? undefined : d > 0 ? 'Niveau suivant' : 'Niveau précédent'; },
    faire: () => { if (cinema()) return FC.cinema.aller(d); const id = voisin(d); if (id) { ranger(); FC.ouvrirNiveau(id); } },
    visible: () => cinema() || !!voisin(d)
  });
  const enMarche = () => jeu() || cinema();
  const temps = {
    pause: { visible: enMarche, lire: () => (cinema() ? FC.cinema.suspendu() : J.enPause()), ecrire: (v) => (cinema() ? FC.cinema.pause(v) : J.pause(v)) },
    vitesse: { visible: enMarche, choix: [{ id: 0.25, nom: 'Tortue : au ralenti' }, { id: 1, nom: 'Lièvre : normal' }], lire: () => (J.pret && J.ralenti() ? 0.25 : 1), ecrire: (v) => J.ralentir(v < 1) },
    avancer: { faire: () => J.avanceRapide(), visible: () => jeu() && J.peutAvancer() },
    reculer: { faire: () => J.annuler(), visible: () => jeu() && J.etat().pile > 0 },
    suivant: changerDeNiveau(1),
    precedent: changerDeNiveau(-1),
    // le temps passé dans le niveau (au rail : le chrono de la salle) ; rien sur l'affiche ni à l'atelier
    get chrono() { return jeu() && J.m ? () => (rail() ? J.m.chrono || 0 : J.m.temps || 0) : null; }
  };

  /* ── la rangée du bas : les gestes de l'écran en cours ── */
  const action = (id, nom, icone, faire, plus) => Object.assign({ id, nom, icone, type: 'action', faire }, plus);
  const outil = (o) => (...a) => { o(...a); if (N) N.rafraichir(); };
  function bas() {
    if (cinema()) return [
      action('prendre', 'À moi', 'guider', () => FC.cinema.prendre()),
      action('quitter', 'Quitter', 'fermer', () => FC.cinema.quitter())];
    if (edition()) {
      const A = FC.atelier.menu;
      return [
        action('essayer', 'Essayer', 'lecture', () => FC.atelier.essayer()),
        action('annuler', 'Annuler', 'annuler', A.annuler),
        action('refaire', 'Refaire', 'refaire', A.refaire),
        { id: 'lier', nom: 'Lier', icone: 'lier', type: 'bascule', lire: A.lien, ecrire: outil(A.lier) },
        action('but', 'But', 'coche', A.but),
        action('boules', 'Boules', 'plus', A.boules),
        action('decor', 'Décor', 'horizon', A.decor),
        action('quitter', 'Quitter', 'fermer', A.quitter)];
    }
    if (!jeu()) return [];
    const l = [];
    if (essai()) l.push(action('retour-atelier', 'Retour à l’atelier', 'atelier', () => FC.atelier.revenir()));
    l.push(action('recommencer', 'Recommencer', 'recommencer', () => J.refaire()));
    l.push(action('munitions', rail() ? 'Arsenal' : 'Munitions', 'prise', () => J.tiroir.ouvrir()));
    if (salle()) l.push(action('facture', 'La facture !', 'emporter', () => FC.montrerFacture()));
    else l.push(action('buts', 'But', 'coche', () => J.montrerButs()));
    return l;
  }

  /* ── la manette (../manette) : les pièces de l'atelier, et le canon au tir ── */
  if (g.MANETTE && g.MANETTE.atelier && FC.atelier) {
    const A = () => FC.atelier.menu;
    g.MANETTE.atelier({
      id: 'fracas', nom: 'L’atelier', eviter: ['.fc-at-pan', '.fc-at-sel'], actif: () => J.pret && edition() && !$('.fc-voile'), choisie: () => A().choisie(), voisins: () => A().voisins(),
      axes: { gd: true, prof: true, hb: true, rot: ['z', 'y'] }, pas: { move: 0.1, fin: 0.02, rot: 15 }, vitesse: 1.6,
      bouger: (v) => A().bouger(v),
      repere: () => ({ droite: [1, 0], fond: [0, -1] }),
      projeter: (x, y, z) => { const p = J.s.ecran(x, y, z); return p && [p.x, p.y]; },
      valider: () => A().lacher(), annuler: () => A().annuler(), copier: () => A().copier(), jeter: () => A().jeter(), poser: () => A().poserDessus(), voisine: (s) => A().voisine(s)
    });
  }
  const auCanon = () => jeu() && J.M && !J.etat().fin && !$('.fc-voile') && !(J.tiroir && J.tiroir.ouvert()) && !(J.C && J.C.ouvert());
  let reste = { p: 0, i: 0, f: 0 };
  /* les réglages du canon avancent par crans : on garde la fraction d'une image à l'autre */
  const tourner = (cle, nom, d) => { reste[cle] += d; const pas = cle === 'f' ? 0.01 : 0.5, n = Math.trunc(reste[cle] / pas); if (n) { reste[cle] -= n * pas; J.M.regler(nom, J.M.valeurs[nom] + n * pas); } };
  const manette = () => (auCanon() ? {
    stickG: { nom: 'Viser', bouger: (x, y, dt) => { if (x) tourner('p', 'plateau', x * 30 * dt); if (y) tourner('i', 'inclinaison', -y * 30 * dt); } },
    RT: { nom: 'Plus fort', tenir: (v, dt) => tourner('f', 'puissance', v * 0.5 * dt) },
    LT: { nom: 'Moins fort', tenir: (v, dt) => tourner('f', 'puissance', -v * 0.5 * dt) },
    A: { nom: 'Tirer', tenir: () => {}, faire: () => { if (J.M.arme) J.M.gachette = J.M.appui = true; else J.M.declencher(); }, lacher: () => { J.M.gachette = false; } }
  } : {});

  /* ── les grandes fonctions, à gauche ── */
  const mode = (id) => (FC.modes || []).find((m) => m.id === id);
  const depuisLeMenu = (f) => () => { if (!J.pret) return; ranger(); f(); };
  const gauche = [
    action('niveaux', 'Niveaux', 'lieux', () => { if (!J.pret) return; if (livre()) return FC.chapitresEcran.fermer(); ranger(); FC.chapitresEcran.ouvrir(); }, { actif: livre }),
    action('carnet', 'Carnet', 'carnet', () => { if (!J.C) return; if (J.C.ouvert()) return J.C.fermer(); if (J.tiroir) J.tiroir.fermer(); if (livre()) FC.chapitresEcran.fermer(); J.C.ouvrir(); }, { actif: () => !!(J.C && J.C.ouvert()) }),
    action('atelier', 'Atelier', 'atelier', depuisLeMenu(() => mode('atelier').ouvrir()), { actif: edition }),
    action('cinema', 'Cinéma', 'spectacle', depuisLeMenu(() => mode('cinema').ouvrir()), { actif: cinema }),
    action('montages', 'Montages', 'emporter', () => FC.atelier.menu.fichiers(), { visible: edition }),
    { id: 'expert', nom: 'Expert', icone: 'expert', type: 'feuille', titre: 'Expert', visible: () => !!FC.mesurer && !cinema(), elements: [action('mesurer', 'Mesurer la fluidité', 'vitesse', () => { N.fermerFeuille(); FC.mesurer(); })] }
  ];

  /* « Garder » : les montages de l'atelier ; ailleurs, la progression est gardée toute seule */
  const montages = () => { const A = FC.atelier.menu; return { liste: A.liste, enregistrer: A.enregistrer, ouvrir: A.charger, supprimer: A.jeter }; };


  /* le plan lit ce réglage sans valeur par défaut : on l'écrit une fois (le livre des chapitres est ouvert au départ) */
  if (lire('tout-ouvert', null) === null) garder('tout-ouvert', true);

  MENU.icone('lier', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>');

  let N = null;
  N = MENU.creer({
    module: 'fracas', nom: 'Fracas !', icone: 'outils',
    /* bande dessinée : papier jaune, gros trait noir, ombre pleine (la suite dans fracas.css) */
    peau: { matiere: 'encre', fond: '#ffe9a6', trait: '#1c1320', accent: '#c4161c' },
    vue: {
      zoom: { faire: (f) => J.zoomer(f), visible: jeu },
      recentrer: { faire: () => J.recadrer(), visible: jeu },
      photo: { faire: () => J.photo(), visible: () => J.pret && !affiche() },
      oeil: (cache) => document.body.classList.toggle('fc-sans-habits', cache)
    },
    son: FC.son && {
      muet: { lire: () => !lire('son', true), ecrire: (v) => { garder('son', !v); FC.son.allumer(!v); } }
    },
    temps,
    reglages: [
      { id: 'tout-ouvert', nom: 'Tous les chapitres ouverts', icone: 'lieux', type: 'bascule', note: 'Sinon, un chapitre s’ouvre quand six cases du précédent sont réussies.', lire: () => FC.chapitresEcran.ouverts(), ecrire: (v) => FC.chapitresEcran.toutOuvrir(v) }
    ],
    get sauver() { return edition() ? montages() : undefined; },
    gauche, bas, scene, aller, manette
  });

  /* le pupitre du canon s'écarte des menus ouverts (la scène, elle, ne bouge pas) */
  const place = (c) => parseFloat(document.documentElement.style.getPropertyValue('--mn-' + c)) || 0;
  function ecarter() {
    if (J.pret) J.placerButs();
    if (J.M && J.M.ecarter) J.M.ecarter(place('droite'), N.ouvert.bas ? place('bas') : 0, place('haut'));
  }
  new MutationObserver(ecarter).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
  (FC.surCharge = FC.surCharge || []).push(() => setTimeout(() => { N.rafraichir(); ecarter(); }, 0));
})(typeof window !== 'undefined' ? window : globalThis);

/* Résonance · les menus communs (../menu). Le lecteur reste en place ; ici : son, tiroirs, réglages et plan.
   Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const R = window.Resonance, MENU = window.MENU;
  if (!R || !MENU || !R.etat) return;
  const etat = R.etat, moteur = R.moteur;
  let N = null, voulu = '';
  const maj = () => { R.redessiner(); if (N) N.rafraichir(); };
  const espace = () => etat.espace;

  const versEcouter = () => { if (espace() !== 'ecouter') R.changerEspace('ecouter'); };
  function tiroir(nom) {
    if (espace() === 'ecouter' && etat.tiroir === nom) etat.tiroir = '';
    else { versEcouter(); etat.tiroir = nom; etat.clavierOuvert = false; }
    maj();
  }
  const grand = (id, nom, icone) => ({ id, nom: nom, icone, type: 'action', faire: () => tiroir(nom), actif: () => espace() === 'ecouter' && etat.tiroir === nom });
  const dialogue = (id, nom, icone, quoi) => ({ id, nom, icone, type: 'action', faire: () => etat.atelierMonte && etat.atelierMonte.ouvrir(quoi), visible: () => espace() === 'eclairer' });
  const ecoute = () => espace() !== 'eclairer';
  const gauche = [
    Object.assign(grand('musique', 'Musique', 'carnet'), { visible: ecoute }),
    Object.assign(grand('visions', 'Visions', 'horizon'), { visible: ecoute }),
    Object.assign(grand('spectacle', 'Spectacle', 'spectacle'), { visible: ecoute }),
    Object.assign(grand('mixage', 'Mixage', 'reglages'), { visible: ecoute }),
    dialogue('exporter', 'Exporter', 'emporter', 'download'),
    dialogue('guide', 'Guide', 'aide', 'help'),
    /* la notice de l'atelier d'écoute : son bouton d'origine, masqué, est touché d'ici */
    { id: 'notice', nom: 'Notice', icone: 'aide', type: 'action', visible: () => espace() === 'jouer' && etat.experience === 'atelier',
      faire: () => { const b = Array.from(document.querySelectorAll('.rs-atelier button')).find((x) => /^Notice|^Ouvrir la notice/.test((x.getAttribute('aria-label') || x.textContent).trim())); if (b) b.click(); } }
  ];

  /* les endroits du plan */
  function aller(id) {
    N.fermerFeuille();
    voulu = id;
    if (id === 'ecouter') { R.changerEspace('ecouter'); }
    else if (id === 'eclairer') R.changerEspace('eclairer');
    else if (id === 'jouer' || id === 'spectacle') {
      R.changerEspace('jouer');
      /* le choix du fichier demande un toucher : la première carte s'en charge */
      if (id === 'spectacle') setTimeout(() => { const c = document.querySelector('.rs-carte'); if (c) { c.scrollIntoView({ block: 'nearest' }); c.focus(); } }, 100);
    } else R.lancerExperience(id);
    maj();
  }
  function scene() {
    if (espace() === 'eclairer') return 'eclairer';
    if (espace() === 'jouer') return etat.experience || (voulu === 'spectacle' ? 'spectacle' : 'jouer');
    if (etat.clavierOuvert) return 'clavier';
    if (etat.tiroir === 'Visions' && etat.ongletVisions === 'observatoire') return 'observatoire';
    return voulu === 'salle' ? 'salle' : 'ecouter';
  }

  const muet = () => !!etat.muet || !etat.volumeMemorise;
  const son = {
    muet: { lire: muet, ecrire: (v) => { etat.muet = v; if (!v && !etat.volumeMemorise) R.changerVolume(0.8); else moteur.setVolume(v ? 0 : etat.volumeMemorise); maj(); } },
    volume: { lire: () => (etat.muet ? 0 : etat.volumeMemorise), ecrire: (v) => { R.changerVolume(v); maj(); } }
  };
  /* le profil passe par-dessus : la lecture s'arrête, et reprend ensuite (le transport, lui, reste dans le lecteur) */
  let dessous = false;
  const pause = { lire: () => !moteur.getState().isPlaying, ecrire: (v) => { etat.lectureVoulue = !v; if (v) moteur.pause(); else moteur.play(); maj(); } };
  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data || e.data.voyages !== 'dessus') return;
    if (e.data.oui && !pause.lire()) { dessous = true; pause.ecrire(true); }
    else if (!e.data.oui && dessous) { dessous = false; pause.ecrire(false); }
  });

  N = MENU.creer({
    module: 'resonance', nom: 'Résonance', icone: 'spectacle',
    peau: { matiere: 'verre', accent: '#e7c98a', fond: '#101a17', trait: '#f4efe2' },
    vue: { oeil: (cache) => document.documentElement.classList.toggle('rs-nu', cache) },
    son,
    temps: { chrono: false },
    reglages: [
      dialogue('reglages-lumiere', 'Réglages de la lumière', 'reglages', 'settings'),
      { id: 'credits', nom: 'Crédits et licences', icone: 'aide', type: 'action', faire: () => tiroir('Crédits') }
    ],
    gauche,
    bas: () => (espace() === 'ecouter' && etat.immersion
      ? [{ id: 'sortir', nom: 'Quitter l’immersion', icone: 'fermer', type: 'action', faire: () => { R.basculerImmersion(); maj(); } }] : []),
    scene, aller
  });

  /* « Images » des réglages généraux */
  const images = (v) => { etat.qualite = v.qualite === 'eco' ? 'eco' : v.qualite === 'beau' ? 'fine' : 'auto'; R.redessiner(); };
  MENU.sur('general', images);
  images(MENU.general.lire());
})();

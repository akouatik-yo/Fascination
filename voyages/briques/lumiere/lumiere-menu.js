/* Lumière · les menus communs (../menu). La page est assemblée : on touche ses boutons d'origine (masqués par lumiere-menu.css).
   Le pupitre reste en place ; on arrive sur les spectacles, l'atelier à un toucher. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU;
  if (!MENU) return;
  const $ = (s) => document.querySelector(s);
  const nom = (b) => (b.getAttribute('aria-label') || b.textContent || '').trim();
  const bouton = (re) => Array.from(document.querySelectorAll('#root button')).find((b) => re.test(nom(b)));
  const clic = (re) => { const b = bouton(re); if (b) b.click(); return !!b; };
  const POSTES = { atelier: 'Atelier', console: 'Console', score: 'Conduite', laser: 'Laser', catalogue: 'Catalogue', spectacles: 'Spectacles' };
  const onglets = () => Array.from(document.querySelectorAll('#root .app-header nav button'));
  const scene = () => { const b = onglets().find((x) => x.getAttribute('aria-current') === 'page'); return Object.keys(POSTES).find((k) => b && POSTES[k] === b.textContent.trim()) || 'atelier'; };
  /* la page est posée par un script différé : on attend son premier dessin */
  const quand = (test, faire, essais = 200) => { if (test()) faire(); else if (essais) setTimeout(() => quand(test, faire, essais - 1), 100); };
  const fermerDialogue = () => { const d = $('#root dialog[open]'); if (!d) return false; const b = Array.from(d.querySelectorAll('button')).find((x) => /^(Fermer|Annuler)/.test(nom(x))); if (b) b.click(); else d.close(); return true; };
  const vers = (id) => { const b = onglets().find((x) => x.textContent.trim() === POSTES[id]); if (b) b.click(); };
  let N = null, choisi = false;
  const aller = (id) => { choisi = true; N.fermerFeuille(); quand(() => onglets().length > 0, () => { fermerDialogue(); vers(id); N.rafraichir(); }); };

  /* le son : le bouton d'origine n'existe qu'à côté d'une scène ; le choix est retenu et reposé quand il reparaît */
  let coupe = false;
  const poser = () => clic(coupe ? /^Couper le son$/ : /^Activer le son$/);
  const son = { muet: { lire: () => coupe, ecrire: (v) => { coupe = v; poser(); } } };

  const dialogue = (id, label, icone, re) => ({ id, nom: label, icone, type: 'action', faire: () => { N.fermerFeuille(); clic(re); } });
  const avecAncre = /[#&]scene=/.test(location.hash);
  N = MENU.creer({
    module: 'lumiere', nom: 'Lumière', icone: 'spectacle',
    peau: { matiere: 'verre', accent: '#ffe08a', fond: '#15151c', trait: '#f6f2e8' },
    vue: {
      /* cacher l'interface : la scène seule (mode d'origine), sinon l'en-tête s'efface */
      oeil: (cache) => { if (cache) { if (!clic(/^Plein écran$/)) document.documentElement.classList.add('lu-nu'); } else { document.documentElement.classList.remove('lu-nu'); clic(/^Quitter le plein écran$/); } }
    },
    son,
    temps: { chrono: false },
    reglages: [dialogue('reglages-scene', 'Réglages de la lumière', 'reglages', /^Réglages$/)],
    gauche: [
      dialogue('exporter', 'Exporter', 'emporter', /^Télécharger et exporter$/),
      dialogue('guide', 'Guide', 'aide', /^Guide d’utilisation$/)
    ],
    bas: () => (scene() === 'spectacles'
      ? [{ id: 'creer', nom: 'À l’atelier', icone: 'atelier', type: 'action', faire: () => aller('atelier') }]
      : [{ id: 'voir', nom: 'Spectacles', icone: 'spectacle', type: 'action', faire: () => aller('spectacles') }]),
    scene, aller
  });

  quand(() => onglets().length > 0, () => {
    /* on arrive dans la salle, devant un spectacle (sauf si le plan a demandé un poste) */
    if (!avecAncre && !choisi) vers('spectacles');
    new MutationObserver(() => { if (coupe) poser(); }).observe($('#root'), { childList: true, subtree: true });
    N.rafraichir();
  });
  /* le retour d'Android referme d'abord la boîte de dialogue ouverte */
  if (window.SOCLE && window.SOCLE.retour) window.SOCLE.retour.ajouter(fermerDialogue);
})();

/* Sillage · les menus communs (../menu). La page est assemblée : on touche ses boutons d'origine (masqués par sillage-menu.css).
   Le lecteur reste en place. Tableau « ancien → nouveau » : NOTES.md. */
(function () {
  'use strict';
  const MENU = window.MENU;
  if (!MENU) return;
  const $ = (s) => document.querySelector(s);
  const nom = (b) => (b.getAttribute('aria-label') || b.textContent || '').trim();
  const bouton = (re) => Array.from(document.querySelectorAll('#root button')).find((b) => re.test(nom(b)));
  const clic = (re) => { const b = bouton(re); if (b) b.click(); return !!b; };
  let N = null;
  /* la page est posée par un script différé : on attend son premier dessin */
  const quand = (test, faire, essais = 100) => { if (test()) faire(); else if (essais) setTimeout(() => quand(test, faire, essais - 1), 100); };

  /* un <input type=range> de React : passer par le mutateur natif pour qu'il entende la valeur */
  const regler = (i, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); };

  const galerie = () => { const b = $('[data-v]'); return !!b && b.getBoundingClientRect().width > 0; };
  /* plusieurs « Fermer » attendent, cachés : on ne touche que celui qui se voit */
  const fermer = () => { const b = Array.from(document.querySelectorAll('#root button')).reverse().find((x) => /^Fermer( la notice| les sources)?$/.test(nom(x)) && x.getBoundingClientRect().width > 0); if (b) b.click(); return !!b; };
  const feuilleOrigine = () => Array.from(document.querySelectorAll('#root button')).some((b) => /^Fermer (la notice|les sources)$/.test(nom(b)) && b.getBoundingClientRect().width > 0);
  const aller = (id) => {
    N.fermerFeuille();
    fermer();
    quand(() => !!$('#root button.catalog'), () => {
      if (!galerie()) $('#root button.catalog').click();
      quand(() => galerie(), () => { const b = $('[data-v="' + id + '"]'); if (b) b.click(); N.rafraichir(); });
    });
  };
  const scene = () => { try { return localStorage.getItem('sillage-seul.view') || 'nacre'; } catch (e) { return 'nacre'; } };

  const muet = () => !!bouton(/^Rétablir le son$/);
  const volume = () => $('#root input[aria-label="Volume"]');
  const son = {
    muet: { lire: muet, ecrire: (v) => { if (v !== muet()) clic(v ? /^Couper le son$/ : /^Rétablir le son$/); } },
    volume: { lire: () => (volume() ? +volume().value : 1), ecrire: (v) => { if (volume()) regler(volume(), v); } }
  };
  /* le profil passe par-dessus : la lecture s'arrête, puis reprend */
  let dessous = false;
  addEventListener('message', (e) => {
    if (e.source !== parent || !e.data || e.data.voyages !== 'dessus') return;
    if (e.data.oui) dessous = clic(/^Mettre en pause$/);
    else if (dessous) { dessous = false; clic(/^(Lecture|Lancer l’écoute)$/); }
  });

  const ouvrir = (id, label, icone, faire) => ({ id, nom: label, icone, type: 'action', faire: () => { fermer(); faire(); } });
  N = MENU.creer({
    module: 'sillage', nom: 'Sillage', icone: 'spectacle',
    peau: { matiere: 'verre', accent: '#d9c7a3', fond: '#0e1311', trait: '#f1eee2' },
    vue: { oeil: (cache) => document.documentElement.classList.toggle('sg-nu', cache) },
    son,
    temps: { chrono: false },
    reglages: [{ id: 'intensite', nom: 'Intensité visuelle', icone: 'soleil', type: 'action', faire: () => { N.fermerFeuille(); clic(/^Régler l’intensité visuelle$/); } }],
    gauche: [
      { id: 'galerie', nom: 'Galerie', icone: 'horizon', type: 'action', actif: galerie,
        faire: () => { if (galerie()) fermer(); else { fermer(); const b = $('#root button.catalog'); if (b) b.click(); } } },
      ouvrir('sources', 'Sources', 'lieux', () => clic(/^(Sources|Changer de source|Choisir une source)$/)),
      ouvrir('notice', 'Notice', 'aide', () => clic(/^(Notice & crédits|Ouvrir la notice|Notice et crédits)$/))
    ],
    scene, aller
  });
  /* le retour d'Android referme d'abord la notice, les sources ou la galerie */
  if (window.SOCLE && window.SOCLE.retour) window.SOCLE.retour.ajouter(() => ((feuilleOrigine() || galerie()) && fermer()));
})();

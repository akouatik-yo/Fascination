/* Profils · Lumière · atelier (module minifié : lu aux boutons et à sa clé) */
(function () {
  'use strict';
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#0d0d14"/><path d="M48 12L20 84h56z" fill="#ffd27a" opacity=".5"/><circle cx="48" cy="14" r="9" fill="#e8e2d0"/></svg>');
  const lireIci = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const CLE = 'lumiere-studio-v3-seule';
  const LIVREES = /^(Nuit électrique|Club azur|Aurore|Jardin de verre|Éclipse|Exemple )/;
  /* les scènes enregistrées et le brouillon en cours (une scène neuve reste là tant qu'on ne l'enregistre pas) */
  function scenes(lire) {
    const p = lire(CLE) || {}, l = [...p.scenes || []];
    if (p.draft && !l.some((s) => s.id === p.draft.id)) l.push(p.draft);
    return l.filter((s) => s && s.name && !LIVREES.test(s.name));
  }
  PF.module('lumiere', {
    nom: 'Lumière',
    decouvertes: [
      { id: 'console', nom: 'La console', groupe: 'Les postes', indice: 'Les onglets du haut' },
      { id: 'conduite', nom: 'La conduite', groupe: 'Les postes', indice: 'Un spectacle, ligne par ligne' },
      { id: 'laser', nom: 'L’atelier laser', groupe: 'Les postes', indice: 'Trente-deux motifs et plus' },
      { id: 'catalogue', nom: 'Le catalogue des projecteurs', groupe: 'Les postes', indice: 'Chacun a sa fiche' },
      { id: 'spectacles', nom: 'Les spectacles', groupe: 'Les postes', indice: 'Assieds-toi dans la salle' },
      { id: 'couleur', nom: 'Changer de couleur', groupe: 'Gestes', indice: 'Les pastilles d’un projecteur' },
      { id: 'appareil', nom: 'Un projecteur de plus', groupe: 'Gestes', indice: 'La scène n’est jamais trop pleine' },
      { id: 'noir', nom: 'Noir général', groupe: 'Gestes', indice: 'À la console, le bouton que tout le monde attend' },
      { id: 'jouer', nom: 'Jouer toute la conduite', groupe: 'Gestes', indice: '« Tout jouer »' },
      { id: 'marathon', nom: 'Enchaîner les spectacles', groupe: 'Gestes', indice: 'En bas de la liste' },
      { id: 'scene', nom: 'Une scène à toi', groupe: 'Créations', indice: 'Le petit « plus », à côté de tes scènes' }
    ],
    medailles: [
      { id: 'noir', nom: 'Qui a éteint ?', texte: 'A fait le noir général cinq fois. Le public commence à tousser.' },
      { id: 'usine', nom: 'Trop de lumière', texte: 'Vingt-cinq projecteurs. On voit la scène depuis la Lune.', secret: true }
    ],
    creations(lire) { return Promise.resolve(scenes(lire).map((s) => ({ cle: 'scene:' + s.id, nom: s.name, genre: 'objet', vignette, date: 0 }))); },
    deja(S, lire) { if (scenes(lire).length) S.vu('scene'); },
    suivre(S) {
      const POSTES = { Console: 'console', Conduite: 'conduite', Laser: 'laser', Catalogue: 'catalogue', Spectacles: 'spectacles' };
      S.touche('button', (el) => {
        const t = (el.textContent || '').trim(), a = el.getAttribute('aria-label') || '';
        if (POSTES[t]) S.vu(POSTES[t]);
        if (/^Couleur /.test(a)) S.vu('couleur');
        if (t === 'Ajouter un appareil' || t === 'Nouvel appareil') S.vu('appareil');
        if (t === 'Noir général') { S.vu('noir'); if (S.compter('noirs') >= 5) S.medaille('noir'); }
        if (t === 'Tout jouer') S.vu('jouer');
        if (t === 'Créer la scène' || t === 'Enregistrer') setTimeout(voir, 800);
        if (/^Enchaîner les/.test(t)) S.vu('marathon');
      });
      const voir = () => {
        const p = lireIci(CLE, {});
        if (scenes((k) => lireIci(k, null)).length) S.vu('scene');
        for (const s of p.scenes || []) if ((s.rigs || []).length >= 25) S.medaille('usine');
      };
      S.stock(CLE, voir); voir();
      S.fini();
    }
  });
})();

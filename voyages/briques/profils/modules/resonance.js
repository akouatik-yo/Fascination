/* Profils · Résonance (lit Resonance.etat ; module minifié) */
(function () {
  'use strict';
  const vignette = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="#0e1020"/><g stroke="#8fe3d0" stroke-width="6" stroke-linecap="round"><path d="M16 40v16M32 28v40M48 16v64M64 30v36M80 42v12"/></g></svg>');
  /* les listes de lecture, et les scènes et conduites de lumière qui ne sont pas celles livrées */
  const LIVREES = /^(Nuit électrique|Club azur|Aurore|Jardin de verre|Éclipse|Ondes nocturnes|Les marées de lumière|Concert → Club|Exemple )/;
  function oeuvres(lire) {
    const l = [], listes = lire('res.lists'), p = lire('lumiere-studio-v4') || {};
    for (const x of Array.isArray(listes) ? listes : []) l.push({ cle: 'liste:' + x.id, nom: x.name || x.nom || 'Ma liste', genre: 'son', vignette, date: 0 });
    for (const s of [...p.scenes || [], p.draft]) if (s && s.name && !(p.scenes || []).some((x) => x !== s && x.id === s.id) && !LIVREES.test(s.name)) l.push({ cle: 'scene:' + s.id, nom: s.name, genre: 'objet', vignette, date: 0 });
    for (const s of p.shows || []) if (s && s.name && !LIVREES.test(s.name)) l.push({ cle: 'conduite:' + s.id, nom: s.name, genre: 'objet', vignette, date: 0 });
    return l;
  }
  PF.module('resonance', {
    nom: 'Résonance',
    decouvertes: [
      { id: 'ecouter', nom: 'Appuyer sur lecture', groupe: 'Écouter', indice: 'Le gros bouton rond' },
      { id: 'mien', nom: 'Ta propre musique', groupe: 'Écouter', indice: '« Ouvrir un son »' },
      { id: 'liste', nom: 'Une liste à toi', groupe: 'Écouter', indice: 'Au tiroir Musique, range des titres' },
      { id: 'favori', nom: 'Un coup de cœur', groupe: 'Écouter', indice: 'Le petit cœur' },
      { id: 'visions', nom: 'Le paysage seul', groupe: 'Écouter', indice: 'Une des trois façons de voir la scène' },
      { id: 'mixage', nom: 'Toucher à l’égaliseur', groupe: 'Écouter', indice: 'Le tiroir Mixage' },
      { id: 'eclairer', nom: 'Passer côté lumières', groupe: 'Éclairer', indice: 'L’autre onglet du haut' },
      { id: 'spectacle', nom: 'Ta musique en spectacle', groupe: 'Jouer', indice: 'La première carte' },
      { id: 'salle', nom: 'La salle t’écoute', groupe: 'Jouer', indice: 'Il faut un micro' },
      { id: 'regie', nom: 'La régie', groupe: 'Jouer', indice: 'Les scènes sous les doigts' },
      { id: 'clavier', nom: 'Le clavier', groupe: 'Jouer', indice: 'Plusieurs instruments' },
      { id: 'atelier', nom: 'L’atelier d’écoute', groupe: 'Jouer', indice: 'Le sillage de chaque son' },
      { id: 'observatoire', nom: 'L’observatoire', groupe: 'Jouer', indice: 'Les instruments de mesure' }
    ],
    medailles: [
      { id: 'dj', nom: 'Égaliseur en folie', texte: 'A tourné les réglages du son jusqu’à trouver que c’était mieux avant.' },
      { id: 'boucle', nom: 'Encore la même', texte: 'Le même morceau, un quart d’heure. Il commence à se connaître.', secret: true },
      { id: 'micro', nom: 'Qui est là ?', texte: 'A parlé à la salle, et la salle a répondu en couleurs.', secret: true }
    ],
    creations(lire) { return Promise.resolve(oeuvres(lire)); },
    deja(S, lire) {
      if ((lire('res.lists') || []).length) S.vu('liste');
      if ((lire('res.fav') || []).length) S.vu('favori');
    },
    suivre(S) {
      const R = window.Resonance; if (!R || !R.etat) return;
      const mix = () => JSON.stringify(R.etat.mixage || {});
      let depart = null, piste = '', meme = 0;
      S.chaque(700, () => { if (R.moteur && R.moteur.micStream) S.medaille('micro'); }); // le micro vraiment ouvert
      S.touche('.rs-carte', (el) => {
        const t = (el.textContent || '').toLowerCase();
        for (const [mot, id] of [['ta musique', 'spectacle'], ['la salle', 'salle'], ['régie', 'regie'], ['clavier', 'clavier'], ['atelier', 'atelier'], ['observatoire', 'observatoire']]) if (t.indexOf(mot) === 0) { S.vu(id); break; }
      });
      S.chaque(1500, () => {
        const e = R.etat;
        if (depart === null) depart = mix();
        if (e.lectureVoulue || document.querySelector('.rs-play[aria-label="Pause"]')) {
          S.vu('ecouter');
          const id = e.titreCourant && e.titreCourant.id;
          meme = id === piste ? meme + 1 : 0; piste = id;
          if (meme >= 600) S.medaille('boucle');
        }
        if ((e.bibliotheque || []).some((t) => !t.demo)) S.vu('mien');
        if ((e.listes || []).length) S.vu('liste');
        if ((e.favoris || []).length) S.vu('favori');
        if (e.modeScene === 'Sillage' && e.espace === 'ecouter') S.vu('visions');
        if (e.tiroir === 'Mixage' || e.tiroir === 'mixage') S.vu('mixage');
        if (mix() !== depart && S.compter('mixages') >= 20) S.medaille('dj');
        if (e.espace === 'eclairer') S.vu('eclairer');
      });
      S.fini();
    }
  });
})();

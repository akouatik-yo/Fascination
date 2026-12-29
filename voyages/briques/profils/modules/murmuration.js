/* Profils · La Murmuration : écoute MU (lieux, envols, chants, commandes) et lit son état (MU.etat). */
(function () {
  'use strict';
  PF.module('murmuration', {
    nom: 'La Murmuration',
    decouvertes: [
      { id: 'marais', nom: 'Le marais', groupe: 'Les lieux', indice: 'Le soir, au dortoir' },
      { id: 'plage', nom: 'La plage', groupe: 'Les lieux', indice: 'Au-dessus de l’estran' },
      { id: 'verger', nom: 'Le verger de juin', groupe: 'Les lieux', indice: 'La saison des cerises' },
      { id: 'pre', nom: 'Le pré d’automne', groupe: 'Les lieux', indice: 'Ils marchent dans l’herbe' },
      { id: 'envol', nom: 'Tout le monde en l’air', groupe: 'Gestes', indice: 'Surprends-les' },
      { id: 'faucon', nom: 'Le pèlerin', groupe: 'Gestes', indice: 'Quelqu’un qui fait peur' },
      { id: 'vol', nom: 'Voler avec eux', groupe: 'Gestes', indice: 'Monte dans la nuée' },
      { id: 'journee', nom: 'Une journée entière', groupe: 'Spectacles', indice: 'Du matin à la première étoile', },
      { id: 'neon', nom: 'Le ballet de néon', groupe: 'Spectacles', indice: 'La nuée en couleurs' },
      { id: 'musee', nom: 'Le musée', groupe: 'Curiosités', indice: 'Revoir un passage' },
      { id: 'labo', nom: 'Une plume qui change tout', groupe: 'Curiosités', indice: 'Compare deux vols' }
    ],
    medailles: [
      { id: 'allo', nom: 'Allô ?', texte: 'A entendu un étourneau sonner comme un téléphone.', secret: true },
      { id: 'clap', nom: 'Pas d’applaudissements', texte: 'A frappé dans ses mains et vidé la salle.' },
      { id: 'rien', nom: 'Figurant à plumes', texte: 'S’est fait passer pour un étourneau.' },
      { id: 'faucon', nom: 'Le méchant de l’histoire', texte: 'A rappelé le faucon trois fois. Il n’en demandait pas tant.', secret: true }
    ],
    suivre(S) {
      const MU = window.MU;
      if (!MU) return;
      let appels = 0, pose = 0, avant = '';
      if (MU.ecouter) {
        MU.ecouter('envol', () => { if (!(window.MUJournee && window.MUJournee.actif)) S.vu('envol'); });
        MU.ecouter('clap', () => S.medaille('clap'));
        MU.ecouter('chant', (d) => { if (d && d.quoi === 'telephone') S.medaille('allo'); });
      }
      /* le faucon se rappelle par les menus : on écoute la commande elle-même */
      const faucon = MU.$ && MU.$('#hunt');
      if (faucon) faucon.addEventListener('click', () => { S.vu('faucon'); if (++appels >= 3) S.medaille('faucon'); });
      S.chaque(900, () => {
        const lieu = MU.lieu || 'marais';
        pose = lieu === avant ? pose + 1 : 0; avant = lieu;
        const journee = window.MUJournee && window.MUJournee.actif;
        if (pose >= 3 && !journee) S.vu(lieu === 'coast' ? 'plage' : lieu === 'reeds' ? 'marais' : lieu);
        if (journee && window.MUJournee.t > 230) S.vu('journee');
        if (!journee && window.MUVol && window.MUVol.actif) { S.vu('vol'); S.medaille('rien'); }
        const e = MU.etat ? MU.etat() : {};
        if (e.neon || e.spectacle || document.querySelector('.mn-feuille #stage')) S.vu('neon');
        if (e.musee) S.vu('musee');
        if (e.labo && document.querySelector('#labhead') && MU.$('#results') && !MU.$('#results').hidden) S.vu('labo');
      });
    }
  });
})();

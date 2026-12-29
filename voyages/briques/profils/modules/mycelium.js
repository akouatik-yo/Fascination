/* Profils · Le Mycélium : lit __MYC (lieu, outil). */
(function () {
  'use strict';
  const LIEUX = [['colonisation', 'La colonisation', 'L’écran prend le frais'], ['combat', 'Le combat', 'Quatre champignons, une place'], ['prairie', 'Les ronds de sorcières', 'Des cercles dans l’herbe'], ['foret', 'La forêt souterraine', 'Des arbres qui s’entraident'], ['souche', 'La souche', 'Du bois dessiné de traits noirs'], ['reverie', 'La rêverie', 'Une clairière la nuit']];
  PF.module('mycelium', {
    nom: 'Le Mycélium',
    decouvertes: LIEUX.map(([id, nom, indice]) => ({ id, nom, groupe: 'Les lieux', indice })).concat([
      { id: 'semer', nom: 'Une spore', groupe: 'Gestes', indice: 'Touche le noir' },
      { id: 'nourrir', nom: 'Le casse-croûte', groupe: 'Gestes', indice: 'Il faut bien manger' },
      { id: 'tracer', nom: 'Montrer le chemin', groupe: 'Gestes', indice: 'Dessine une route' },
      { id: 'gratter', nom: 'Le grand ménage', groupe: 'Gestes', indice: 'Enlever ce qui a poussé' },
      { id: 'spectacle', nom: 'La nuit raconte', groupe: 'Patience', indice: 'Un spectacle dans la clairière' },
      { id: 'envahi', nom: 'Tout est pris', groupe: 'Patience', indice: 'Laisse faire jusqu’au bout' }
    ]),
    medailles: [
      { id: 'bientot', nom: 'Ménage de printemps', texte: 'A gratté de la moisissure avec beaucoup d’espoir.' },
      { id: 'quatre', nom: 'Diplomatie fongique', texte: 'A fait entrer les quatre champignons dans la même pièce.' },
      { id: 'frigo', nom: 'Oubli au réfrigérateur', texte: 'A laissé moisir tout l’écran et a trouvé ça joli.', secret: true },
      { id: 'vitre', nom: 'Spore d’appartement', texte: 'A semé sur la vitre.', secret: true }
    ],
    suivre(S) {
      let pose = 0, avant = '';
      const especes = new Set();
      document.addEventListener('pointerdown', (e) => {
        const M = window.__MYC;
        if (!M || !e.target || !e.target.closest || !e.target.closest('#stage')) return;
        const s = M.S;
        if (s.lieu === 'colonisation' || s.lieu === 'combat' || s.lieu === 'reverie') {
          if (['semer', 'nourrir', 'tracer', 'gratter'].includes(s.outil)) S.vu(s.outil);
          if (s.outil === 'gratter') S.medaille('bientot');
          if (s.outil === 'semer' && s.lieu === 'combat') { especes.add(s.esp); if (especes.size >= 4) S.medaille('quatre'); }
          if (s.outil === 'semer' && s.vitre) S.medaille('vitre');
        }
      }, true);
      S.chaque(1000, () => {
        const M = window.__MYC;
        if (!M || !M.S.lieu) return;
        const l = M.S.lieu;
        pose = l === avant ? pose + 1 : 0; avant = l;
        if (pose >= 3) S.vu(l);
        const b = document.querySelector('#btnShow');
        if (l === 'reverie' && b && /Arrêter/.test(b.textContent)) S.vu('spectacle');
        if (M.S.fin) { S.vu('envahi'); S.medaille('frigo'); }
      });
    }
  });
})();

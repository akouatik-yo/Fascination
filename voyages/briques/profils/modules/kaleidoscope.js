/* Profils · La Cathédrale de poche : lit KC.etat ; compositions gardées dans le coffre « kaleidoscope ». */
(function () {
  'use strict';
  const gardees = async (coffre) => (coffre ? [].concat((await coffre.liste('kaleidoscope')) || []).filter((e) => e && e.id !== 'auto') : []);
  const CHARGES = [['eclats', 'Le verre coulé', 'Des éclats'], ['perles', 'Les perles', 'Des billes et des cabochons'], ['huile', 'L’huile', 'Des gouttes lentes'], ['doreur', 'Le doreur', 'Feuille et métal'], ['phosphore', 'Le phosphore', 'Cela luit']];
  PF.module('kaleidoscope', {
    nom: 'La Cathédrale de poche',
    decouvertes: CHARGES.map(([id, nom, indice]) => ({ id, nom, groupe: 'La verrerie', indice })).concat([
      { id: 'miroirs', nom: 'D’autres miroirs', groupe: 'Au tube', indice: 'Changer le montage' },
      { id: 'ouvert', nom: 'La chambre ouverte', groupe: 'Au tube', indice: 'Regarder dedans' },
      { id: 'ecorche', nom: 'L’écorché', groupe: 'Au tube', indice: 'La lumière mise à nu' },
      { id: 'nef', nom: 'La nef', groupe: 'Les espaces', indice: 'Recule' },
      { id: 'lanterne', nom: 'La lanterne', groupe: 'Les espaces', indice: 'Une lumière portée' },
      { id: 'nuit', nom: 'La nuit des verriers', groupe: 'Les espaces', indice: 'Un spectacle en cinq temps' },
      { id: 'bain', nom: 'Le bain marbré', groupe: 'Les espaces', indice: 'Des encres qui flottent' },
      { id: 'neon', nom: 'Le néon', groupe: 'Les espaces', indice: 'Électrique' },
      { id: 'orgue', nom: 'L’orgue', groupe: 'Au tube', indice: 'Les couleurs ont des notes' },
      { id: 'garder', nom: 'Une composition gardée', groupe: 'Au tube', indice: 'Celle-là, tu la reverras' }
    ]),
    medailles: [
      { id: 'secoue', nom: 'Ne pas secouer (raté)', texte: 'A secoué le tube dix fois de suite.' },
      { id: 'sobre', nom: 'Huit, c’est bien assez', texte: 'A vidé la chambre au minimum.', secret: true },
      { id: 'foule', nom: 'Soixante-dix dans un tube', texte: 'A tout mis. Vraiment tout.', secret: true }
    ],
    suivre(S) {
      const KC = window.KC;
      if (!KC) return;
      let chocs = 0, montage = null, spie = false;
      document.addEventListener('pointerup', (e) => { if (e.target === KC.canvas && KC.etat.espace === 'tube' && !KC.etat.ouvert && ++chocs >= 10) S.medaille('secoue'); }, true);
      S.chaque(900, () => {
        const e = KC.etat;
        if (!e || !KC.canvas) return;
        if (!spie && KC.sauvegarde) { spie = true; S.espionner(KC.sauvegarde, 'garder', () => S.vu('garder')); }
        S.vu(e.charge);
        if (montage === null) montage = e.montage; else if (e.montage !== montage) S.vu('miroirs');
        if (e.ouvert === 'chambre') S.vu('ouvert');
        if (e.ouvert === 'ecorche') S.vu('ecorche');
        if (e.recul >= 1 && (e.espace === 'nef' || e.espace === 'lanterne')) S.vu('nef');
        if (e.espace === 'lanterne' || e.espace === 'bain' || e.espace === 'neon') S.vu(e.espace);
        if (KC.nuit && KC.nuit.actif) S.vu('nuit');
        if (KC.orgue && KC.orgue.ouvert) S.vu('orgue');
        if (e.nombre <= 8) S.medaille('sobre');
        if (e.nombre >= 70) S.medaille('foule');
      });
      if (S.demande) {
        let fait = false;
        S.chaque(900, () => { if (fait || !KC.canvas || !KC.sauvegarde) return; fait = true; KC.sauvegarde.charger(String(S.demande).replace(/^kaleidoscope\//, '')).then(() => S.fini(), () => S.fini()); });
      }
    },
    async creations(lire, coffre) {
      return (await gardees(coffre)).map((e) => ({ cle: e.id, nom: e.nom || 'Composition', genre: 'image', vignette: e.vignette || null, date: e.modifie || e.cree || null }));
    }
  });
})();

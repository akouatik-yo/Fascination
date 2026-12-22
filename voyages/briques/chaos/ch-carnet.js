/* Le Tisserand du chaos · le carnet.
   Douze compositions préparées : chacune est une recette (un banc, ses règles, sa matière), recalculée sur l'appareil ;
   la vignette seule est une image. « Mes créations » (brique `coffre`) garde un ÉTAT complet, qu'on reprend ou exporte. */
(function (CH) {
  'use strict';
  const N = CH.noyau;
  const seq = (i, ...l) => l.forEach(([c, v]) => i.regler(c, v));
  const COMPOSITIONS = [
    { id: 'soie', nom: 'Soie sombre', phrase: 'Deux fils de Lorenz', banc: 'deux-fils', image: 'images/carnet-soie.webp', faire: (i) => { i.appliquer('orage'); seq(i, ['matiere', 'soie'], ['courbe', false]); } },
    { id: 'verre', nom: 'Méduse de verre', phrase: 'Des membranes entre les fils', banc: 'voliere', image: 'images/carnet-verre.webp', faire: (i) => { i.appliquer('halvorsen'); seq(i, ['matiere', 'meduse']); } },
    { id: 'or', nom: 'Orfèvrerie', phrase: 'Aizawa en or sur noir', banc: 'voliere', image: 'images/carnet-or.webp', faire: (i) => { i.appliquer('aizawa'); seq(i, ['matiere', 'or']); } },
    { id: 'gravure', nom: 'Encre sur papier', phrase: 'Rössler tracé à la plume', banc: 'voliere', image: 'images/carnet-gravure.webp', faire: (i) => { i.appliquer('rossler'); seq(i, ['matiere', 'gravure']); } },
    { id: 'ecume', nom: 'Écume', phrase: 'Des bulles portées par Thomas', banc: 'voliere', image: 'images/carnet-ecume.webp', faire: (i) => { i.appliquer('thomas'); seq(i, ['matiere', 'ecume']); } },
    { id: 'agate', nom: 'Agate', phrase: 'Une dentelle minérale', banc: 'dentelle', image: 'images/carnet-agate.webp', faire: (i) => { i.appliquer('agate'); } },
    { id: 'corolle', nom: 'Anémone', phrase: 'Une dentelle végétale', banc: 'dentelle', image: 'images/carnet-corolle.webp', faire: (i) => { i.appliquer('anemone'); seq(i, ['matiere', 'abysse']); } },
    { id: 'impacts', nom: 'Feuille d’impacts', phrase: 'Les traversées de Thomas', banc: 'traversees', image: 'images/carnet-impacts.webp', faire: (i) => { i.appliquer('thomas'); } },
    { id: 'nacre', nom: 'Nacre en métamorphose', phrase: 'Des taches aux rayures', banc: 'tailleur', image: 'images/carnet-nacre.webp', faire: (i) => { i.appliquer('metamorphose'); seq(i, ['matiere', 'email']); if (i.finir) i.finir(); } },
    { id: 'broche', nom: 'Soie brochée', phrase: 'Un labyrinthe tissé d’or', banc: 'tailleur', image: 'images/carnet-broche.webp', faire: (i) => { i.appliquer('labyrinthe'); seq(i, ['matiere', 'soie']); if (i.finir) i.finir(); i.regarder({ z: 1.8 }); } },
    { id: 'peau', nom: 'Peau tachetée', phrase: 'La chambre de Turing', banc: 'turing', image: 'images/carnet-peau.webp', faire: (i) => { i.appliquer('fin'); seq(i, ['matiere', 'velours']); i.avancer(2200); } },
    { id: 'orage', nom: 'Graine d’orage', phrase: 'Le fil féconde l’étoffe', banc: 'couplage', image: 'images/carnet-orage.webp', faire: (i) => { i.appliquer('corail'); } }
  ];
  CH.compositions = COMPOSITIONS;

  CH.carnet = function (E, app) {
    const K = window.COFFRE ? window.COFFRE.creer({ cle: 'chaos', version: 1 }) : null;
    function composer(id) {
      const c = COMPOSITIONS.find((x) => x.id === id); if (!c) return false;
      app.ouvrir(c.banc);
      try { c.faire(app.instance()); } catch (e) { console.warn('composition ' + id + ' : ' + e.message); E.toast('Cette composition n’a pas pu se préparer.'); return false; }
      app.relire();
      return true;
    }
    async function mesCreations() {
      const inst = app.instance();
      let pret = null;
      if (inst && !inst.bouchon) {
        try {
          const c = await inst.photo(360), petit = document.createElement('canvas');
          petit.width = 240; petit.height = 180;
          const s = Math.max(petit.width / c.width, petit.height / c.height);
          petit.getContext('2d').drawImage(c, (petit.width - c.width * s) / 2, (petit.height - c.height * s) / 2, c.width * s, c.height * s);
          const l = inst.legende ? inst.legende() : null;
          pret = { donnees: { banc: app.banc(), etat: inst.etat() }, nom: l ? l.titre : app.banc(), vignette: petit.toDataURL('image/jpeg', 0.75) };
        } catch (e) { console.warn('carnet : ' + e.message); }
      }
      return K.ouvrirListe(E, {
        titre: 'Mes créations',
        capturer: pret ? () => pret : null,
        ouvrir(c) {
          const d = c.donnees || {};
          if (!d.banc || !d.etat) { E.toast('Page illisible'); return; }
          app.ouvrir(d.banc); app.instance().restaurer(d.etat); app.relire();
        }
      });
    }
    function ouvrir() {
      const boite = N.el('div', 'ch-carnet');
      if (K) {
        const b = N.el('button', 'ch-puce', 'Mes créations : garder, reprendre', { type: 'button' });
        b.addEventListener('click', () => mesCreations());
        boite.appendChild(b);
      }
      const g = N.el('div', 'ch-departs');
      for (const c of COMPOSITIONS) {
        const b = N.el('button', 'ch-depart', '<img alt="" src="' + c.image + '"><span><b>' + N.esc(c.nom) + '</b><small>' + N.esc(c.phrase) + '</small></span>', { type: 'button' });
        b.addEventListener('click', () => { E.fermerFeuille(); composer(c.id); });
        g.appendChild(b);
      }
      boite.appendChild(g);
      E.feuille('Le carnet', boite);
    }
    return { ouvrir, composer, mesCreations, coffre: K };
  };
})(window.CH);

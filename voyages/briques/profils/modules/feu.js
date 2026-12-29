/* Profils · le feu (lit __feu et la mémoire des réglages) */
(function () {
  'use strict';
  const lireIci = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  PF.module('feu', {
    nom: 'Le feu',
    decouvertes: [
      { id: 'foyer', nom: 'Le foyer', groupe: 'Les scènes', indice: 'Les bûches et la pierre' },
      { id: 'front', nom: 'Le feu dans l’herbe', groupe: 'Les scènes', indice: 'Il court, la nuit' },
      { id: 'boule', nom: 'La boule de feu', groupe: 'Les scènes', indice: 'Sur fond noir' },
      { id: 'atelier', nom: 'L’atelier du feu', groupe: 'Les scènes', indice: 'Construire pour brûler' },
      { id: 'epreuves', nom: 'Les épreuves du feu', groupe: 'Les scènes', indice: 'Seize casse-tête qui chauffent' },
      { id: 'geant', nom: 'L’homme de bois', groupe: 'Les scènes', indice: 'Un désert, la nuit, des tambours' },
      { id: 'souffle', nom: 'Souffler', groupe: 'Gestes', indice: 'Glisse sur les flammes' },
      { id: 'eau', nom: 'Jeter de l’eau', groupe: 'Gestes', indice: 'Pschhh' },
      { id: 'essence', nom: 'La flambée', groupe: 'Gestes', indice: 'Un bidon, très prudent parce que dessiné' },
      { id: 'petard', nom: 'Le pétard', groupe: 'Gestes', indice: 'Il grésille d’abord' },
      { id: 'sels', nom: 'Des flammes de couleur', groupe: 'Laboratoire', indice: 'Du cuivre, du sodium…' },
      { id: 'lycopode', nom: 'Le nuage de spores', groupe: 'Laboratoire', indice: 'Une poudre qui s’embrase' },
      { id: 'comete', nom: 'La comète blanche', groupe: 'Laboratoire', indice: 'Un cœur de magnésium' },
      { id: 'buches', nom: 'Déménager les bûches', groupe: 'Gestes', indice: 'Au foyer, pousse le bois' },
      { id: 'buche', nom: 'Une bûche de plus', groupe: 'Gestes', indice: 'Le panier est plein' },
      { id: 'lancer', nom: 'Le grand tiroir', groupe: 'Gestes', indice: 'Des choses qu’on ne jette pas au feu' },
      { id: 'carnet', nom: 'Première bêtise', groupe: 'Laboratoire', indice: 'Regarde une chose brûler jusqu’au bout' },
      { id: 'apesanteur', nom: 'Le feu qui ne sait plus monter', groupe: 'Laboratoire', indice: 'Dans les réglages, retire la pesanteur' }
    ],
    medailles: [
      { id: 'pompier', nom: 'Pompier pyromane', texte: 'A arrosé le feu, puis s’est excusé avec une grande flambée.' },
      { id: 'arcenciel', nom: 'Tous les sels à la fois', texte: 'A salé la cheminée jusqu’à l’arc-en-ciel.', secret: true },
      { id: 'dechetterie', nom: 'Retour de déchèterie', texte: 'Vingt choses au carnet des choses à ne pas faire.' },
      { id: 'videgrenier', nom: 'Vide-grenier', texte: 'Tout le tiroir y est passé. La maison est très bien rangée.', secret: true },
      { id: 'artificier', nom: 'Seize sur seize', texte: 'Toutes les épreuves réussies. Les assurances ne prennent plus ses appels.' },
      { id: 'bucheron', nom: 'Stère', texte: 'Huit bûches dans la cheminée. Le voisin demande d’où vient le bois.', secret: true }
    ],
    records: [{ id: 'buches', nom: 'Le plus gros tas de bûches', unite: 'bûches', sens: 'plus' }, { id: 'etoiles', nom: 'Étoiles aux épreuves', unite: 'étoiles', sens: 'plus' }],
    suivre(S) {
      const m = window.__feu; if (!m) return;
      let arrose = false, avant = '', depuis = 0;
      S.espionner(m, 'pointeur', (r, a) => {
        if (a[0] !== 'bas') return;
        const e = m.etat; S.vu(e.outil);
        if (e.outil === 'eau') arrose = true;
        if (e.outil === 'essence' && arrose) S.medaille('pompier');
        if (e.outil === 'sels' && e.sel === 'tous') S.medaille('arcenciel');
      });
      S.espionner(m, 'ajouterBuche', () => S.vu('buche'));
      S.chaque(1500, () => {
        const e = m.etat; depuis = e.scene === avant ? depuis + 1 : 0; avant = e.scene;
        if (depuis >= 2) S.vu(e.scene);
        if (e.scene === 'foyer') { S.record('buches', e.buches); if (e.buches >= 8) S.medaille('bucheron'); }
        const n = lireIci('voyages-feu-carnet', []).length; if (n) S.vu('carnet'); if (n >= 20) S.medaille('dechetterie'); if (n >= 49) S.medaille('videgrenier');
        const ep = Object.values(lireIci('voyages-feu-epreuves', {})), et = ep.reduce((a, b) => a + b, 0);
        if (ep.length) { S.record('etoiles', et); if (ep.length >= 16) S.medaille('artificier'); }
        const g = lireIci('voyages-feu', {}).gravite; if (g !== undefined && +g < 0.03) S.vu('apesanteur');
      });
    }
  });
})();

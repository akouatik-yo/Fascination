/* Profils · Astéria (lit l’état de l’interface : etat.sortie) */
(function () {
  'use strict';
  PF.module('asteria', {
    nom: 'Astéria',
    decouvertes: [
      { id: 'universe', nom: 'L’Univers observable', groupe: 'Grandes structures', indice: 'La boussole, onglet « Grandes structures »' },
      { id: 'collision', nom: 'La collision', groupe: 'Grandes structures', indice: 'La boussole, onglet « Grandes structures »' },
      { id: 'm31', nom: 'Andromède', groupe: 'Îles d’étoiles', indice: 'La boussole, onglet « Îles d’étoiles »' },
      { id: 'm51', nom: 'Le Tourbillon', groupe: 'Îles d’étoiles', indice: 'La boussole, onglet « Îles d’étoiles »' },
      { id: 'm104', nom: 'Le Sombrero', groupe: 'Îles d’étoiles', indice: 'La boussole, onglet « Îles d’étoiles »' },
      { id: 'm13', nom: 'Le grand amas d’Hercule', groupe: 'Îles d’étoiles', indice: 'La boussole, onglet « Îles d’étoiles »' },
      { id: 'cluster', nom: 'La fournaise stellaire', groupe: 'Îles d’étoiles', indice: 'La boussole, onglet « Îles d’étoiles »' },
      { id: 'galaxies', nom: 'Les galaxies', groupe: 'Îles d’étoiles', indice: 'La boussole, onglet « Îles d’étoiles »' },
      { id: 'nebula', nom: 'La nébuleuse rose', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'orion2', nom: 'Orion au télescope', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'pillars', nom: 'Les Piliers de la Création', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'lagoon', nom: 'La Lagune', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'butterfly', nom: 'Le Papillon', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'bubble', nom: 'La Bulle', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'tarantula', nom: 'La Tarentule', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'pleiades', nom: 'Les Pléiades', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'barnard68', nom: 'Barnard 68', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'helix', nom: 'L’Hélice', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'crab', nom: 'Le Crabe', groupe: 'Nuages et poussières', indice: 'La boussole, onglet « Nuages et poussières »' },
      { id: 'blackhole', nom: 'Le trou noir', groupe: 'Lumière et gravité', indice: 'La boussole, onglet « Lumière et gravité »' },
      { id: 'pulsar', nom: 'Le pulsar', groupe: 'Lumière et gravité', indice: 'La boussole, onglet « Lumière et gravité »' },
      { id: 'stars', nom: 'Les familles d’étoiles', groupe: 'Lumière et gravité', indice: 'La boussole, onglet « Lumière et gravité »' },
      { id: 'lightspeed', nom: 'La vitesse de la lumière', groupe: 'Lumière et gravité', indice: 'La boussole, onglet « Lumière et gravité »' },
      { id: 'solar', nom: 'Le Système solaire', groupe: 'Mondes et orbites', indice: 'La boussole, onglet « Mondes et orbites »' },
      { id: 'protoplanet', nom: 'Le Berceau', groupe: 'Mondes et orbites', indice: 'La boussole, onglet « Mondes et orbites »' },
      { id: 'fiction', nom: 'Nyx, qui n’existe pas', groupe: 'Mondes et orbites', indice: 'La boussole, onglet « Mondes et orbites »' },
      { id: 'fabrique', nom: 'La Fabrique', groupe: 'Mondes et orbites', indice: 'La boussole, onglet « Mondes et orbites »' },
      { id: 'halley', nom: 'La comète de Halley', groupe: 'Mondes et orbites', indice: 'La boussole, onglet « Mondes et orbites »' },
      { id: 'eclipse', nom: 'L’éclipse', groupe: 'Mondes et orbites', indice: 'La boussole, onglet « Mondes et orbites »' },
      { id: 'aurora', nom: 'Les aurores polaires', groupe: 'Mondes et orbites', indice: 'La boussole, onglet « Mondes et orbites »' },
      { id: 'b-terre', nom: 'Retour à la maison', groupe: 'Au Système solaire', indice: 'Touche la planète bleue' },
      { id: 'b-saturne', nom: 'Voir les anneaux de près', groupe: 'Au Système solaire', indice: 'La sixième' },
      { id: 'b-sonde', nom: 'Rattraper une sonde', groupe: 'Au Système solaire', indice: 'Quelque chose de fabriqué, très loin' },
      { id: 'b-pluton', nom: 'Saluer Pluton', groupe: 'Au Système solaire', indice: 'Petite, loin, pas vexée' },
      { id: 'voyage', nom: 'Embarquer pour le voyage', groupe: 'Voyages', indice: 'Quarante minutes sans rien faire' },
      { id: 'contemplation', nom: 'Plus un bouton', groupe: 'Voyages', indice: 'Le mode contemplation' }
    ],
    medailles: [
      { id: 'pluton', nom: 'Comité de soutien', texte: 'Est allé voir Pluton. Pour elle, ça compte.' },
      { id: 'trounoir', nom: 'Sans retour', texte: 'Est resté trois minutes devant le trou noir. Il a rendu la politesse.', secret: true },
      { id: 'terre', nom: 'Mal du pays', texte: 'Parti au bord de l’Univers, revenu droit sur la Terre.', secret: true }
    ],
    suivre(S) {
      const connus = new Set(PF.definitions['asteria'].decouvertes.map((d) => d.id));
      const vu = (id) => { if (connus.has(id)) S.vu(id); };
      const SONDES = /^(voyager|pioneer|newhorizons|parker|solarorbiter|juice|clipper|lucy|psyche|hera|mmx|escapade|hayabusa|apex|rosetta)/;
      const CORPS = { earth: 'b-terre', saturn: 'b-saturne', pluto: 'b-pluton' };
      let avant = '', depuis = 0, loin = false;
      S.chaque(1000, () => {
        /* « etat » est la constante globale de asteria-interface.js */
        const s = typeof etat !== 'undefined' && etat.sortie; if (!s) return;
        depuis = s.id === avant ? depuis + 1 : 0; avant = s.id;
        if (etat.contemplation) vu('contemplation');
        if (s.travel) vu('voyage');
        if (depuis < 4) return;
        vu(s.id);
        if (s.id === 'universe') loin = true;
        if (s.id === 'blackhole' && depuis >= 180) S.medaille('trounoir');
        const c = s.id === 'solar' && s.telemetry && s.telemetry.solar && s.telemetry.solar.selectedBodyId; if (!c) return;
        if (CORPS[c]) vu(CORPS[c]);
        if (SONDES.test(c)) vu('b-sonde');
        if (c === 'pluto') S.medaille('pluton');
        if (c === 'earth' && loin) S.medaille('terre');
      });
    }
  });
})();

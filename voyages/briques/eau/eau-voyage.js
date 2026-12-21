/*
 * L'Eau — le voyage automatique (agent D). Global `EAU_VOYAGE`. Script classique ; dépend de EAU_LIEUX (et de ../regie/etats.js,
 * ../voyage/voyage.js pour le lire : ce fichier ne fait que fournir les tableaux).
 *
 * 14 minutes en boucle : le lagon d'ouverture, quelques plages, les géants, le banc de Belharra et ses rayons, Mundaka, une
 * onde dans le bassin, puis un tsunami dans la baie. La marée fait un cycle complet en 10 minutes (basse → haute → basse),
 * visible sur le point de déferlement. Légendes courtes, qui s'effacent, désactivables.
 *
 *   const tab = EAU_VOYAGE.tableaux();                       // pour VOYAGE.creer({ tableaux: () => tab, regles: EAU_VOYAGE.regles, appliquer })
 *   const app = EAU_VOYAGE.pilote(E, { legende: (texte, opacite) => … });   // app(etat, info) = le `appliquer` de VOYAGE
 *
 * État d'un tableau : { lieu, camera, maree (0 = basse, 1 = haute), heure: 'reelle'|'conseillee'|'doree', houle (facteur sur Hs),
 *   vent (facteur), rayons (bool), evenement ('tsunami' | ''), legende }. Le pilote appelle sur E, s'ils existent :
 *   E.changerLieu(id) · E.camera(id) · E.maree01(k) · E.heure(mode) · E.facteurHoule(f) · E.facteurVent(f) · E.rayons(bool) · E.evenement(id).
 */
(function (root) {
  'use strict';
  // [lieu, durée en s, caméra, marée à la fin, heure, houle, rayons, événement (à t local en s)]
  const PLAN = [
    ['lagon', 100, 'plage', 0.05, 'reelle', 1, false],
    ['landes', 90, 'plage', 0.3, 'reelle', 1, false],
    ['teahupoo', 90, 'chenal', 0.6, 'conseillee', 1, false],
    ['pipeline', 70, 'chenal', 0.85, 'conseillee', 1, false],
    ['jaws', 90, 'chenal', 1.0, 'conseillee', 1, false],
    ['nazare', 90, 'promontoire', 0.8, 'conseillee', 1, true],
    ['belharra', 70, 'bateau', 0.1, 'conseillee', 1, true],
    ['mundaka', 80, 'plage', 0.1, 'doree', 1, false],
    ['bassin-pente-20', 60, 'suivi', 0.1, 'conseillee', 1, false],
    ['baie', 100, 'cap', 0.05, 'reelle', 1, false, 'tsunami', 12]
  ];
  const DUREE_TOTALE = PLAN.reduce((s, p) => s + p[1], 0);       // 840 s = 14 min
  const FONDU = 8;

  function tableaux(opts) {
    opts = opts || {};
    const L = root.EAU_LIEUX;
    return PLAN.map(p => {
      const l = L.lieu(p[0]);
      return {
        id: 'eau-' + p[0], titre: l.nomCourt === l.nom ? l.nom : l.nom, sous: l.legende,
        etat: { lieu: p[0], camera: p[2], maree: p[3], heure: p[4], houle: p[5], vent: 1, rayons: p[6], evenement: p[7] || '', evenementA: p[8] || 0, legende: l.legende },
        fondu: FONDU, maintien: p[1] - FONDU, style: 'velours'
      };
    });
  }
  // règles de mélange pour ETATS : la marée et la houle glissent ; le reste bascule au milieu du fondu
  const regles = { maree: 'nombre', houle: 'nombre', vent: 'nombre', lieu: 'bascule', camera: 'bascule', heure: 'bascule', rayons: 'bascule', evenement: 'bascule', evenementA: 'bascule', legende: 'bascule' };

  // La légende : visible de 1,5 s après le début du tableau jusqu'à 7 s avant sa fin, avec 1,2 s de fondu.
  function opaciteLegende(local, duree) {
    const a = 1.5, b = Math.max(a + 3, duree - 7), f = 1.2;
    if (local < a) return 0; if (local < a + f) return (local - a) / f;
    if (local < b) return 1; if (local < b + f) return 1 - (local - b) / f; return 0;
  }

  function pilote(E, o) {
    o = o || {};
    let dernierLieu = null, evenementFait = null, activeLegende = o.activeLegende !== false;
    const appelle = (nom, ...a) => { if (E && typeof E[nom] === 'function') E[nom](...a); };
    function appliquer(etat, info) {
      if (!etat) return;
      const dur = info && info.tableau ? (info.tableau.fondu || 0) + (info.tableau.maintien || 0) : 60;
      if (etat.lieu !== dernierLieu) { dernierLieu = etat.lieu; evenementFait = null; appelle('changerLieu', etat.lieu); appelle('camera', etat.camera); appelle('rayons', !!etat.rayons); }
      appelle('maree01', etat.maree); appelle('facteurHoule', etat.houle); appelle('facteurVent', etat.vent); appelle('heure', etat.heure);
      const local = info && info.local != null ? info.local : 0;
      if (etat.evenement && evenementFait !== etat.evenement && local >= (etat.evenementA || 0)) { evenementFait = etat.evenement; appelle('evenement', etat.evenement); }
      if (o.legende) o.legende(activeLegende ? etat.legende : '', activeLegende ? opaciteLegende(local, dur) : 0);
    }
    appliquer.legendes = (v) => { activeLegende = !!v; };
    return appliquer;
  }

  // Marée : 0 = basse, 1 = haute ; hauteur en m autour du niveau moyen pour un lieu (marnage total).
  const niveauMaree = (lieu, k) => ((lieu.maree && lieu.maree.marnage) || 0) * (k - 0.5);

  root.EAU_VOYAGE = { tableaux, regles, pilote, opaciteLegende, niveauMaree, DUREE_TOTALE, FONDU };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.EAU_VOYAGE;
})(typeof window !== 'undefined' ? window : globalThis);

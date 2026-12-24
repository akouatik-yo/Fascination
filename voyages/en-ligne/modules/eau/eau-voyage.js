/*
 * L'Eau — le voyage automatique. Global `EAU_VOYAGE`. Script classique ; lu par ../voyage/voyage.js (ce fichier ne fait que fournir les tableaux).
 *
 * 14 minutes en boucle : la côte en maquette (houle, marée, tsunami), des bassins de laboratoire vus de profil, et quelques vues du laboratoire.
 * La marée fait un cycle complet (basse, haute, basse) sur la côte ; légendes courtes qui s'effacent, désactivables.
 *
 *   const tab = EAU_VOYAGE.tableaux();                       // pour VOYAGE.creer({ tableaux: () => tab, regles: EAU_VOYAGE.regles, appliquer })
 *   const app = EAU_VOYAGE.pilote(E, { legende: (texte, opacite) => … });   // app(etat, info) = le `appliquer` de VOYAGE
 *
 * État d'un tableau : { lieu, camera, maree (0 = basse, 1 = haute), heure: 'reelle'|'doree', houle (facteur), vent, rayons, evenement ('tsunami' | ''), legende }.
 * `lieu` : 'cote', 'labo-<vue>' (mare, cuve, goutte, croisee, piano) ou l'identifiant d'un bassin. Le pilote appelle sur E, s'ils existent :
 *   E.changerLieu(id) · E.camera(id) · E.maree01(k) · E.heure(mode) · E.facteurHoule(f) · E.facteurVent(f) · E.rayons(bool) · E.evenement(id).
 */
(function (root) {
  'use strict';
  // [lieu, titre, durée en s, caméra, marée à la fin, heure, houle, légende, événement, instant de l'événement]
  const PLAN = [
    ['cote', 'La côte', 90, 'libre', 0.3, 'reelle', 1, 'Une maquette de côte : la mer arrive du large.'],
    ['bassin-pente-20', 'Le bassin, plage douce', 80, 'suivi', 0.3, 'reelle', 1, 'La vague gonfle sur la pente, puis monte sur la plage.'],
    ['cote', 'La côte', 80, 'ras', 0.6, 'reelle', 1.4, 'Une houle plus forte : la vague se lève.'],
    ['labo-mare', 'La Mare', 70, 'libre', 0.6, 'reelle', 1, 'Chaque goutte envoie des rides en cercles.'],
    ['cote', 'La côte', 90, 'cap', 1.0, 'doree', 0.8, 'À marée haute, l’eau vient lécher le cap.'],
    ['bassin-marche', 'Le bassin, récif en marche', 80, 'suivi', 1.0, 'reelle', 1, 'Une marche brutale : la vague plonge.'],
    ['labo-cuve', 'La Cuve à ondes', 70, 'libre', 1.0, 'reelle', 1, 'La lumière est une onde, la cuve la montre.'],
    ['cote', 'Un tsunami', 100, 'libre', 0.5, 'reelle', 0.6, 'Un tsunami ne déferle pas : il monte.', 'tsunami', 12],
    ['bassin-barre', 'Le bassin, barre de sable', 70, 'suivi', 0.5, 'reelle', 1, 'La barre fait casser la vague, qui se reforme derrière.'],
    ['labo-croisee', 'La Mer croisée', 60, 'libre', 0.5, 'reelle', 1, 'Deux houles qui se croisent dessinent des damiers.'],
    ['cote', 'La côte', 50, 'libre', 0.05, 'doree', 1, 'La marée redescend, la mer se calme.']
  ];
  const DUREE_TOTALE = PLAN.reduce((s, p) => s + p[2], 0);       // 840 s = 14 min
  const FONDU = 8;

  function tableaux() {
    return PLAN.map((p, i) => ({
      id: 'eau-' + i + '-' + p[0], titre: p[1], sous: p[7],
      etat: { lieu: p[0], camera: p[3], maree: p[4], heure: p[5], houle: p[6], vent: 1, rayons: false, evenement: p[8] || '', evenementA: p[9] || 0, legende: p[7] },
      fondu: FONDU, maintien: p[2] - FONDU, style: 'velours'
    }));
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

  root.EAU_VOYAGE = { tableaux, regles, pilote, opaciteLegende, DUREE_TOTALE, FONDU };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.EAU_VOYAGE;
})(typeof window !== 'undefined' ? window : globalThis);

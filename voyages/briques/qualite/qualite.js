/* Voyages — le régulateur de qualité commun (global QUALITE). Brique générique.
   Un seul juge pour tous les modules, qui BAISSE et qui REMONTE, mesuré sur le temps réel des images :
   - fenêtre glissante des durées d'image (horloge du navigateur, pas le pas de simulation), médiane et 86ᵉ centile
     (Refuge : un à-coup isolé ne fait rien, une lenteur régulière si) ;
   - la beauté d'abord : on ne descend que si l'image est lente POUR DE BON (deux fenêtres de suite, ou une seule très lente) ; des
     à-coups isolés ne font rien baisser quand la médiane est bonne (ils viennent d'un chargement, pas du nombre de points) ;
   - on remonte dès que l'image coule (deux fenêtres), jamais dans les 10 s qui suivent une descente ;
   - tout en bas, la définition baisse encore par paliers (échelle 1 → 0,6) pour garder une image fluide (Refuge) ;
   - départ prudent sur tablette et téléphone (écran tactile, petit écran, peu de mémoire), puis mémoire par appareil :
     le dernier niveau tenu 30 s est repris à la visite suivante ;
   - l'onglet caché, le retour d'onglet et les deux premières secondes ne comptent pas.
   Le module garde ses propres niveaux (ce qu'« éco » ou « beau » veut dire chez lui) : la brique ne change que le juge.
   Script classique, aucune dépendance, aucune requête réseau. Écrit pour Voyages (GPL-3.0).

   const Q = QUALITE.creer({ niveaux: ['eco', 'normal', 'beau'], cle: 'voyages-ondes', surChange(niveau, info) {} })
   Q.image()            // à chaque image (ou Q.mesurer(dtSecondes) si le module mesure lui-même)
   Q.mode('auto' | 'eco' | …)   Q.niveau  Q.index  Q.echelle  Q.ips  Q.stats()  Q.oublier()  Q.detruire()
   Détails : NOTES.md */
(function () {
  'use strict';
  const LIBELLES = { eco: 'Éco', normal: 'Normal', beau: 'Beau', auto: 'Auto' };

  function signatureAppareil() {
    try {
      const s = screen, n = navigator;
      return [Math.min(s.width, s.height), Math.max(s.width, s.height), Math.round((window.devicePixelRatio || 1) * 100), n.hardwareConcurrency || 0, n.deviceMemory || 0].join('x');
    } catch (e) { return 'inconnu'; }
  }
  function departPrudent(niveaux) {
    try {
      const tactile = (navigator.maxTouchPoints || 0) > 0, petit = Math.min(screen.width, screen.height) < 820, mem = navigator.deviceMemory || 8;
      const n = niveaux.length;
      if (mem <= 3) return 0;
      if (tactile && petit) return Math.max(0, Math.floor((n - 1) / 2));
      if (tactile) return Math.max(0, Math.ceil((n - 1) / 2));
      return Math.max(0, Math.ceil((n - 1) / 2));
    } catch (e) { return 0; }
  }

  function creer(o) {
    o = o || {};
    const niveaux = o.niveaux || ['eco', 'normal', 'beau'];
    const seuils = Object.assign({ med: 0.038, lent: 0.066, medHaut: 0.0178, lentHaut: 0.0345 }, o.seuils || {});
    // un module qui vise 30 i/s (simulation lourde) : seuils doublés
    if (o.cible === 30) { seuils.med *= 1.9; seuils.lent *= 1.6; seuils.medHaut *= 1.9; seuils.lentHaut *= 1.9; }
    /* politique commune : 24 images par seconde suffisent, aucun module ne se dégrade au-dessus (`strict: true` pour garder ses propres seuils) */
    if (!o.strict) { seuils.med = Math.max(seuils.med, 0.0425); seuils.lent = Math.max(seuils.lent, 0.066); }
    const intervalle = o.intervalle || 4, attenteMontee = o.attenteMontee || 10, confirmations = o.confirmations || 2;
    const echelleMin = o.echelleMin != null ? o.echelleMin : 0.6, pasEchelle = o.pasEchelle || 0.85;
    const prudence = o.prudence !== false; /* d'office depuis le 28/12 */
    const cle = o.cle ? o.cle + ':qualite2:' + signatureAppareil() : null;
    const S = {
      mode: 'auto', index: 0, echelle: 1, durees: [], lentes: 0, t: 0, prochaine: 2 + intervalle, bloque: 0, rapides: 0, horloge: 0,
      ips: 60, depuisChange: 0, memorise: false, journal: [],
    };
    // départ : mémoire de l'appareil, sinon prudent
    let memoire = null;
    if (cle) { try { memoire = JSON.parse(localStorage.getItem(cle) || 'null'); } catch (e) { memoire = null; } }
    if (o.depart && o.depart !== 'auto' && niveaux.indexOf(o.depart) >= 0) S.index = niveaux.indexOf(o.depart);
    else if (memoire && niveaux.indexOf(memoire.niveau) >= 0) { S.index = niveaux.indexOf(memoire.niveau); S.echelle = Math.max(echelleMin, Math.min(1, memoire.echelle || 1)); }
    else if (o.premier && niveaux.indexOf(o.premier) >= 0) S.index = niveaux.indexOf(o.premier); /* première visite seulement, la mémoire passe avant */
    else S.index = departPrudent(niveaux);
    if (o.mode && o.mode !== 'auto' && niveaux.indexOf(o.mode) >= 0) { S.mode = o.mode; S.index = niveaux.indexOf(o.mode); S.echelle = 1; }

    function annoncer(raison) {
      S.depuisChange = 0; S.memorise = false; S.durees.length = 0; S.rapides = 0; S.lentes = 0;
      S.journal.push({ t: +S.t.toFixed(1), niveau: niveaux[S.index], echelle: +S.echelle.toFixed(2), raison });
      if (S.journal.length > 60) S.journal.shift();
      const dire = () => { if (o.surChange) try { o.surChange(niveaux[S.index], { index: S.index, echelle: S.echelle, raison, mode: S.mode }); } catch (e) { console.warn(e); } };
      /* Jugé pendant une image, après le dessin : changer alors la taille d'un canevas l'efface, et l'écran montre un éclair noir.
         On prévient donc entre deux images ; le module redessine avant le prochain affichage. */
      if (raison === 'lent' || raison === 'rapide') setTimeout(dire, 0); else dire();
    }
    function quantile(a, q) { return a[Math.min(a.length - 1, Math.floor(a.length * q))]; }
    function juger() {
      const s = S.durees.slice(-64).sort((a, b) => a - b);
      const c = s.slice(Math.floor(s.length * 0.1), Math.max(1, Math.ceil(s.length * 0.8))), med = c.reduce((a, b) => a + b, 0) / c.length /* moyenne sans les extrêmes : une image sur deux à 33 et 50 ms vaut 41, pas 50 */, lent = quantile(s, 0.86);
      S.derniere = { med, lent, n: s.length };
      /* la queue lente ne compte que si la médiane n'est pas franchement bonne : baisser la définition ne guérit pas un chargement */
      const lente = med > seuils.med || (lent > seuils.lent && med > seuils.med * 0.62);
      if (lente && med < seuils.med * 1.6 && ++S.lentes < 2) { S.rapides = 0; S.prochaine = S.t + intervalle; S.durees.length = 0; return; }
      if (!lente) S.lentes = 0;
      if (lente) {
        S.rapides = 0; S.lentes = 0;
        /* `prudence` : une montée aussitôt reperdue espace les suivantes (25, 50, 100… s) au lieu d'osciller */
        if (prudence && S.derniereMontee != null && S.t - S.derniereMontee < 40) { S.echecs = Math.min(5, (S.echecs || 0) + 1); S.derniereMontee = null; }
        const attente = attenteMontee * (prudence ? Math.pow(2, S.echecs || 0) : 1);
        if (S.index > 0 && S.echelle >= 1) { S.index--; S.bloque = S.t + attente; annoncer('lent'); }
        else if (S.echelle > echelleMin + 1e-3) { S.echelle = Math.max(echelleMin, S.echelle * pasEchelle); S.bloque = S.t + attente; annoncer('lent'); }
      } else if (med < seuils.medHaut && lent < seuils.lentHaut && S.t > S.bloque) {
        if (++S.rapides >= confirmations) {
          S.rapides = 0; S.derniereMontee = S.t;
          if (S.echelle < 1) { S.echelle = Math.min(1, S.echelle / pasEchelle); if (S.echelle > 0.96) S.echelle = 1; annoncer('rapide'); }
          else if (S.index < niveaux.length - 1) { S.index++; annoncer('rapide'); }
        }
      } else S.rapides = 0;
      S.prochaine = S.t + intervalle; S.durees.length = 0;
    }
    function mesurer(dt) {
      if (!(dt > 0)) return;
      S.t += Math.min(dt, 0.25); S.depuisChange += Math.min(dt, 0.25);
      S.ips = S.ips * 0.94 + (1 / Math.max(1e-3, dt)) * 0.06;
      if (document.hidden) return;
      if (dt < 1) S.durees.push(Math.min(dt, 0.5));
      if (S.durees.length > 200) S.durees.shift();
      // mémoire : un niveau tenu 30 s sans changer
      if (cle && !S.memorise && S.depuisChange > 30) {
        S.memorise = true;
        try { localStorage.setItem(cle, JSON.stringify({ niveau: niveaux[S.index], echelle: S.echelle, quand: Date.now() })); } catch (e) { /* stockage refusé */ }
      }
      if (S.mode !== 'auto' || S.t < S.prochaine || S.durees.length < 20) return;
      juger();
    }
    function image(maintenant) {
      const t = (maintenant != null ? maintenant : performance.now()) / 1000;
      const dt = S.horloge ? t - S.horloge : 0; S.horloge = t;
      if (dt > 0) mesurer(dt);
    }
    // retour d'onglet : la longue image du retour ne compte pas
    const vis = () => { S.horloge = 0; S.durees.length = 0; S.prochaine = S.t + 2; };
    document.addEventListener('visibilitychange', vis);

    const Q = {
      image, mesurer,
      mode(m) {
        if (m === undefined) return S.mode;
        if (m === 'auto') { S.mode = 'auto'; S.prochaine = S.t + 2; S.bloque = 0; annoncer('auto'); return S.mode; }
        const i = niveaux.indexOf(m); if (i < 0) return S.mode;
        S.mode = m; S.index = i; S.echelle = 1; annoncer('choix'); return S.mode;
      },
      // forcer un changement (essais, ou un module qui sait qu'il va peser plus lourd)
      baisser() { if (S.index > 0) { S.index--; S.bloque = S.t + attenteMontee; annoncer('demande'); } },
      monter() { if (S.index < niveaux.length - 1) { S.index++; annoncer('demande'); } },
      oublier() { if (cle) try { localStorage.removeItem(cle); } catch (e) { /* rien */ } },
      stats() { return Object.assign({ niveau: niveaux[S.index], index: S.index, echelle: S.echelle, mode: S.mode, ips: S.ips, t: S.t, bloqueJusqua: S.bloque }, S.derniere || {}); },
      detruire() { document.removeEventListener('visibilitychange', vis); },
      get niveau() { return niveaux[S.index]; }, get index() { return S.index; }, get echelle() { return S.echelle; }, get ips() { return S.ips; },
      get niveaux() { return niveaux.slice(); }, get journal() { return S.journal.slice(); },
      libelle(n) { return LIBELLES[n] || n; },
    };
    return Q;
  }

  window.QUALITE = { creer, signatureAppareil, LIBELLES };
})();

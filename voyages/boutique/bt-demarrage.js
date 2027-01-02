/* Voyages · boutique — démarrage : lit les données empaquetées (donnees.js), monte la vue, l'interface, puis entre dans le premier lieu. */
(function () {
  'use strict';
  const BT = window.BT;
  async function demarrer() {
    if (window.PF && window.PF.pret) await window.PF.pret;   // profils : un échange coupé se termine avant toute lecture
    const prov = /[?&]provisoire/.test(location.search), calage = /[?&]calage/.test(location.search);
    let source = window.BT_SCENES;
    if (calage) { const m = BT.stock.lire('calage', null); if (m && m.lieux) source = m; } // les corrections du calage survivent au rechargement
    BT.source = source;
    const D = source && !prov ? BT.adapter(source) : window.BT_DONNEES;
    BT.D = D;
    if (!D || !D.lieux || !D.lieux.length) { document.body.textContent = 'Aucun lieu : lancer node voyages/boutique/empaqueter.mjs'; return; }
    BT.modules.init(D.modules);
    BT.vue.init(D);
    BT.interface.init();
    BT.nettoyer && BT.nettoyer();
    // le premier lancement commence dans la rue ; ensuite on retrouve le dernier lieu visité
    const dernier = BT.stock.lire('dernier', null);
    const depart = (location.hash && D.lieux.some((l) => '#' + l.id === location.hash) ? location.hash.slice(1) : (dernier && D.lieux.some((l) => l.id === dernier && !l.vue) ? dernier : D.depart)) || D.lieux[0].id;
    await BT.vue.chargerLieu(depart, { zoom: 1.0 });
    BT.vue.dernierGeste = performance.now();
    document.body.classList.add('pret');
    try { window.VoyagesMaj && VoyagesMaj.pret(); } catch (e) { /* hors de l'application */ } // une mise à jour légère s'est bien ouverte
    await BT.vue.voile(0, 700);
    BT.vue.legende(BT.vue.lieu.nom);
    document.addEventListener('pointerdown', () => BT.son.eveiller(), { once: true, passive: true });
    if (/Android/.test(navigator.userAgent)) BT.son.eveiller(); // dans l'application, le son n'attend aucun geste
    BT.surNav && BT.surNav();
    if (calage && BT.calage) BT.calage.init();
  }
  window.addEventListener('DOMContentLoaded', demarrer);
})();

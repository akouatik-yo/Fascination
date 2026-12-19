/* Voyages — Laboratoire : appareils (bec, agitateur chauffant, balance, centrifugeuse). Ils portent un état et agissent sur ce qu'on pose dessus.
   LB.TYPES[type].appareil = comportement ; `dessus` = zone où un récipient se pose (fractions de l'image : y du plateau, x0..x1). */
(function () {
  'use strict';
  var LB = window.LB, T = LB.TYPES;
  function app(id, nom, comp, hCm, dessus, o) { T[id] = Object.assign({ id: id, nom: nom, famille: 'appareil', img: 'materiel/' + id, hCm: hCm, vol: 0, verre: false, appareil: comp, dessus: dessus, pose: 'sfm', fixe: false }, o || {}); }
  app('bunsen', 'Bec Bunsen', 'bunsen', 10.5, { y: 0.0, x0: 0.2, x1: 0.8 }, { pose: 's' });
  app('bunsen-fou', 'Bec bricolé', 'bunsen', 11, { y: 0.0, x0: 0.2, x1: 0.8 }, { pose: 'f' });
  app('agitateur', 'Agitateur chauffant', 'agitateur', 9, { y: 0.16, x0: 0.15, x1: 0.85 }, { pose: 's' });
  app('agitateur-fou', 'Machine à remuer', 'agitateur', 16, { y: 0.1, x0: 0.25, x1: 0.75 }, { pose: 'f' });
  app('balance', 'Balance', 'balance', 12, { y: 0.45, x0: 0.25, x1: 0.75 }, { pose: 'sf' });
  app('centrifugeuse', 'Centrifugeuse', 'centrifugeuse', 18, { y: 0.3, x0: 0.25, x1: 0.75 }, { pose: 'sf', tubes: 2 });
  app('bobine-tesla', 'Bobine de Tesla', 'tesla', 34, null, { pose: 'f', img: 'decor/bobine-tesla' });
  LB.APPAREILS = {
    tesla: {
      neuf: function () { return { allume: false }; },
      actions: function (o) { return [{ id: 'gaz', txt: o.etat.allume ? 'Couper le courant' : 'Mettre sous tension', fort: !o.etat.allume }]; },
      agir: function (o, a) { if (a === 'gaz') { o.etat.allume = !o.etat.allume; LB.son.jouer(o.etat.allume ? 'zzz' : 'tic', .8); } },
      info: function (o) { return o.etat.allume ? 'Décharges de plusieurs centaines de milliers de volts (en simulation !)' : 'Hors tension'; }
    },
    bunsen: {
      neuf: function () { return { allume: false, air: 0.6 }; },
      actions: function (o) { return [{ id: 'gaz', txt: o.etat.allume ? 'Éteindre' : 'Allumer', fort: !o.etat.allume }, { id: 'air', txt: o.etat.air > 0.5 ? 'Flamme jaune (air fermé)' : 'Flamme bleue (air ouvert)' }]; },
      agir: function (o, a) { if (a === 'gaz') { o.etat.allume = !o.etat.allume; LB.son.jouer(o.etat.allume ? 'allume' : 'tic', .6); } else if (a === 'air') { o.etat.air = o.etat.air > 0.5 ? 0.1 : 0.9; LB.son.jouer('tic'); } },
      // puissance de chauffe en °C/s pour un récipient posé dessus
      chauffe: function (o) { return o.etat.allume ? (o.etat.air > 0.5 ? 9 : 5) : 0; },
      info: function (o) { return o.etat.allume ? (o.etat.air > 0.5 ? 'Flamme bleue, ~1000 °C' : 'Flamme jaune, plus douce') : 'Éteint'; }
    },
    agitateur: {
      neuf: function () { return { marche: false, rpm: 400, consigne: 0, chaud: false }; },
      actions: function (o) { var e = o.etat; return [{ id: 'marche', txt: e.marche ? 'Arrêter' : 'Agiter', fort: !e.marche }, { id: 'moins', txt: '− Vitesse' }, { id: 'plus', txt: '+ Vitesse' }, { id: 'chaud', txt: e.consigne ? 'Chauffe ' + e.consigne + ' °C' : 'Chauffer' }]; },
      agir: function (o, a) {
        var e = o.etat; if (a === 'marche') e.marche = !e.marche; else if (a === 'moins') e.rpm = Math.max(100, e.rpm - 200); else if (a === 'plus') e.rpm = Math.min(1500, e.rpm + 200);
        else if (a === 'chaud') { var v = [0, 40, 60, 80, 100]; e.consigne = v[(v.indexOf(e.consigne) + 1) % v.length]; }
        LB.son.jouer('tic');
      },
      chauffe: function (o, obj) { var e = o.etat; return e.consigne && obj.contenu.T < e.consigne ? 2.2 : 0; },
      consigne: function (o) { return o.etat.consigne || 0; },
      info: function (o) { var e = o.etat; return (e.marche ? 'Barreau aimanté : ' + e.rpm + ' tr/min' : 'À l\'arrêt') + (e.consigne ? ', plaque à ' + e.consigne + ' °C' : ''); }
    },
    balance: {
      neuf: function () { return { tare: 0 }; },
      actions: function () { return [{ id: 'tare', txt: 'Tare (0)', fort: true }]; },
      agir: function (o, a, ctx) { if (a === 'tare') { o.etat.tare = ctx.masse; LB.son.jouer('tic'); } },
      info: function (o, ctx) { var m = ctx ? ctx.masse - o.etat.tare : 0; return (Math.round(m * 100) / 100).toFixed(2) + ' g'; }
    },
    centrifugeuse: {
      neuf: function () { return { tourne: false, t: 0, duree: 6 }; },
      actions: function (o) { return [{ id: 'lancer', txt: o.etat.tourne ? 'En marche…' : 'Lancer (6 s)', fort: !o.etat.tourne }]; },
      agir: function (o, a) { if (a === 'lancer' && !o.etat.tourne) { o.etat.tourne = true; o.etat.t = 0; LB.son.jouer('zzz', .8); } },
      info: function (o) { return o.etat.tourne ? 'Rotation : les solides se tassent au fond' : 'Pose deux tubes équilibrés'; }
    }
  };
})();

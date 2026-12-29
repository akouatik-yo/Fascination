/* Voyages · profils · garde : en tête de CHAQUE page. Les bases de créations portent le nom du profil (voyages-coffre@<id>) ; le premier
   profil (p1) garde les noms nus : rien à déplacer. Le profil est relu à chaque ouverture. Jamais d'exception. */
(function (g) {
  'use strict';
  if (g.PFG) return;
  var BASES = ['voyages-coffre', 'voyages-musiques', 'voyages.grenier.sons', 'resonance-v1'];
  function courant() { try { var c = g.localStorage.getItem('voyages.profils.courant'); return c && /^p[a-z0-9]{1,20}$/.test(c) ? c : 'p1'; } catch (e) { return 'p1'; } }
  function nom(base, id) { id = id || courant(); return id === 'p1' || BASES.indexOf(base) < 0 ? base : base + '@' + id; }
  var G = (g.PFG = { bases: BASES, courant: courant, nom: nom, ouvrir: null, detruire: null });
  try {
    var I = g.indexedDB; if (!I) return;
    var o = I.open, d = I.deleteDatabase;
    G.ouvrir = function () { return o.apply(I, arguments); };       // sans suffixe : pour le noyau, qui nomme lui-même
    G.detruire = function () { return d.apply(I, arguments); };
    I.open = function (n, v) { try { n = nom(String(n)); } catch (e) { /* */ } return arguments.length > 1 ? o.call(I, n, v) : o.call(I, n); };
    I.deleteDatabase = function (n) { try { n = nom(String(n)); } catch (e) { /* */ } return d.call(I, n); };
  } catch (e) { /* stockage interdit : le module s'ouvre comme avant */ }
})(typeof window !== 'undefined' ? window : globalThis);

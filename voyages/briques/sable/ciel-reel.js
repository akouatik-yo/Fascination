/* Voyages — le ciel réel : le Soleil et la Lune à l'heure de l'appareil, pour un lieu par défaut en France.
   S'appuie sur SunCalc 2.1.4 (suncalc-2.1.4.js, BSD-2-Clause). Unités de la version 2 : angles en DEGRÉS (la 1.9 donnait des
   radians), azimut compté dans le sens des aiguilles d'une montre depuis le NORD (la 1.9 le comptait depuis le sud, vers
   l'ouest), hauteur apparente (réfraction comprise). Rien n'est envoyé : le calcul se fait sur l'appareil, sans réseau.
   Le lieu est un point du centre de la France, sans rapport avec la position de la personne ; l'appareil ne la demande jamais.
   Pour les essais : « ?date=2026-07-14T22:30:00+02:00 » dans l'adresse impose l'instant. */
(function () {
  'use strict';
  const LIEU = { nom: 'centre de la France', lat: 46.6, lng: 2.0 };
  const NOMS = ['nouvelle lune', 'premier croissant', 'premier quartier', 'lune gibbeuse croissante', 'pleine lune', 'lune gibbeuse décroissante', 'dernier quartier', 'dernier croissant'];
  function instant() {
    try { const q = new URLSearchParams(location.search).get('date'); if (q) { const d = new Date(q); if (!isNaN(d)) return d; } } catch (e) { /* adresse illisible */ }
    return new Date();
  }
  const heure = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
  function etat(date) {
    const S = window.SunCalc; if (!S) return null;
    const d = date || instant();
    try {
      const so = S.getPosition(d, LIEU.lat, LIEU.lng), lu = S.getMoonPosition(d, LIEU.lat, LIEU.lng), il = S.getMoonIllumination(d);
      const lumiere = il.fraction * Math.min(1, Math.max(0, lu.altitude / 25));      // 0 : lune absente ou nouvelle ; 1 : pleine et haute
      return {
        date: d, lieu: LIEU,
        soleil: { alt: so.altitude, az: so.azimuth },
        lune: { alt: lu.altitude, az: lu.azimuth, parallactique: lu.parallacticAngle, fraction: il.fraction, phase: il.phase, angle: il.angle, croissante: il.waxing, lumiere,
          nom: NOMS[Math.round(il.phase * 8) % 8] },
      };
    } catch (e) { return null; }
  }
  // le prochain lever ou coucher de la Lune (Date ou null), sur aujourd'hui et demain
  function prochain(date, leve) {
    const S = window.SunCalc; if (!S) return null;
    try {
      for (let j = 0; j < 3; j++) {
        const t = S.getMoonTimes(new Date(date.getTime() + j * 864e5), LIEU.lat, LIEU.lng, -date.getTimezoneOffset());
        const x = leve ? t.rise : t.set; if (x && x > date) return x;
      }
    } catch (e) { /* rien */ }
    return null;
  }
  window.CIEL_REEL = { LIEU, etat, prochain, heure, instant, NOMS };
})();

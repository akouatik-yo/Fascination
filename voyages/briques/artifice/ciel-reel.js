/* Voyages — le ciel réel : le Soleil, la Lune et les planètes à l'heure de l'appareil, pour un lieu par défaut en France.
   S'appuie sur Astronomy Engine 2.1.19 (astronomy.min.js, MIT, © Don Cross), la seule bibliothèque d'éphémérides.
   Angles en DEGRÉS, azimut compté dans le sens des aiguilles d'une montre depuis le NORD, hauteur APPARENTE (réfraction comprise).
   Rien n'est envoyé : le calcul se fait sur l'appareil, sans réseau.
   Le lieu est un point du centre de la France, sans rapport avec la position de la personne ; l'appareil ne la demande jamais.
   Pour les essais : « ?date=2028-03-28T22:30:00+02:00 » dans l'adresse impose l'instant.
   La Lune est donnée avec son REPÈRE : la matrice qui passe du repère de l'écran (x à droite, y vers le zénith, z vers l'œil) au repère
   de la Lune (x vers la longitude 0, y vers l'est, z vers le pôle nord lunaire : libration et orientation de l'axe comprises) et la
   direction du Soleil dans le repère de l'écran (z = cos de l'angle de phase : la phase et le bord éclairé en découlent). */
(function () {
  'use strict';
  const LIEU = { nom: 'centre de la France', lat: 46.6, lng: 2.0 };
  const NOMS = ['nouvelle lune', 'premier croissant', 'premier quartier', 'lune gibbeuse croissante', 'pleine lune', 'lune gibbeuse décroissante', 'dernier quartier', 'dernier croissant'];
  // les cinq planètes visibles à l'œil nu ; teinte d'après leur indice de couleur (Mars orangée, Saturne jaune pâle, Vénus et Jupiter crème)
  const PLANETES = [
    { id: 'Mercury', nom: 'Mercure', couleur: [1, 0.94, 0.86] },
    { id: 'Venus', nom: 'Vénus', couleur: [1, 0.97, 0.9] },
    { id: 'Mars', nom: 'Mars', couleur: [1, 0.62, 0.42] },
    { id: 'Jupiter', nom: 'Jupiter', couleur: [1, 0.93, 0.8] },
    { id: 'Saturn', nom: 'Saturne', couleur: [1, 0.87, 0.62] },
  ];
  const D = Math.PI / 180;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cro = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function instant() {
    try { const q = new URLSearchParams(location.search).get('date'); if (q) { const d = new Date(q); if (!isNaN(d)) return d; } } catch (e) { /* adresse illisible */ }
    return new Date();
  }
  const heure = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ');
  // hauteur et azimut apparents d'un astre (réfraction standard)
  function horizon(A, corps, t, obs) {
    const eq = A.Equator(corps, t, obs, true, true), h = A.Horizon(t, obs, eq.ra, eq.dec, 'normal');
    return { alt: h.altitude, az: h.azimuth };
  }
  function repereLune(A, t, obs) {
    const rot = A.Rotation_EQJ_HOR(t, obs);
    const hor = (v) => { const r = A.RotateVector(rot, new A.Vector(v[0], v[1], v[2], t)); return [r.x, r.y, r.z]; };
    const gm = A.GeoVector('Moon', t, true), gs = A.GeoVector('Sun', t, true), ov = A.ObserverVector(t, obs, false);
    const m = [gm.x, gm.y, gm.z], s = [gs.x, gs.y, gs.z];
    const l = nrm(hor([m[0] - ov.x, m[1] - ov.y, m[2] - ov.z]));                    // de l'œil vers la Lune (repère local : x nord, y ouest, z zénith)
    const sol = nrm(hor([s[0] - m[0], s[1] - m[1], s[2] - m[2]]));                   // de la Lune vers le Soleil
    let u = [-l[0] * l[2], -l[1] * l[2], 1 - l[2] * l[2]];                           // le zénith, vu de l'œil : « en haut » de l'écran
    u = Math.hypot(u[0], u[1], u[2]) < 1e-6 ? [1, 0, 0] : nrm(u);
    const r = cro(l, u), v = [-l[0], -l[1], -l[2]];                                  // à droite, et vers l'œil
    // axes de la Lune (IAU) : pôle nord et méridien d'origine
    const ax = A.RotationAxis('Moon', t), pole = [ax.north.x, ax.north.y, ax.north.z], W = ax.spin * D;
    const N = nrm(cro([0, 0, 1], pole)), P = cro(pole, N);
    const xb = N.map((c, i) => Math.cos(W) * c + Math.sin(W) * P[i]), yb = cro(pole, xb);
    const ligne = (a) => { const h = hor(a); return [dot(h, r), dot(h, u), dot(h, v)]; };
    return { R: [].concat(ligne(xb), ligne(yb), ligne(pole)), S: [dot(sol, r), dot(sol, u), dot(sol, v)] };
  }
  function etat(date, lieu) {
    const A = window.Astronomy; if (!A) return null;
    const d = date || instant(), L = lieu || LIEU;
    try {
      const obs = new A.Observer(L.lat, L.lng, 0), t = A.MakeTime(d);
      const so = horizon(A, 'Sun', t, obs), lu = horizon(A, 'Moon', t, obs);
      const il = A.Illumination('Moon', t), phase = A.MoonPhase(t) / 360;
      const rep = repereLune(A, t, obs);
      const lumiere = il.phase_fraction * Math.min(1, Math.max(0, lu.alt / 25));    // 0 : lune absente ou nouvelle ; 1 : pleine et haute
      const planetes = PLANETES.map((p) => {
        const h = horizon(A, p.id, t, obs);
        return { id: p.id, nom: p.nom, alt: h.alt, az: h.az, mag: A.Illumination(p.id, t).mag, couleur: p.couleur, elongation: A.AngleFromSun(p.id, t) };
      });
      return {
        date: d, lieu: L,
        soleil: { alt: so.alt, az: so.az },
        lune: { alt: lu.alt, az: lu.az, fraction: il.phase_fraction, phase, croissante: phase < 0.5, lumiere, repere: rep.R, soleilEcran: rep.S,
          nom: NOMS[Math.round(phase * 8) % 8] },
        planetes,
      };
    } catch (e) { return null; }
  }
  // le prochain lever ou coucher de la Lune (Date ou null)
  function prochain(date, leve) {
    const A = window.Astronomy; if (!A) return null;
    try {
      const x = A.SearchRiseSet('Moon', new A.Observer(LIEU.lat, LIEU.lng, 0), leve ? 1 : -1, A.MakeTime(date), 3);
      return x ? x.date : null;
    } catch (e) { return null; }
  }
  // la carte de la Lune (lune-carte.js) en texture WebGL : niveaux de gris, mipmaps, répétition en longitude ; rappelle `pret` une fois décodée
  function textureLune(gl, unite, pret) {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([150, 150, 150, 255]));
    if (window.LUNE_CARTE) {
      const im = new Image();
      im.onload = () => {
        try {
          gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.activeTexture(gl.TEXTURE0);
          if (pret) pret();
        } catch (e) { /* texture refusée : la Lune reste grise */ }
      };
      im.src = window.LUNE_CARTE;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
    return tex;
  }
  window.CIEL_REEL = { LIEU, etat, prochain, heure, instant, NOMS, PLANETES, textureLune };
})();

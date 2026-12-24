/* Voyages — le ciel réel (brique `ciel`) : le Soleil, la Lune et les planètes à l'heure de l'appareil, pour un lieu par défaut en France.
   Version commune : celle d'Artifice et de Sable (`ciel-reel.js`, sorties identiques, même global CIEL_REEL), complétée de ce que
   Nimbus calculait de son côté (`nimbus-ciel.js`, adaptateur EPH) : instants du jour (lever, coucher, crépuscules, heure dorée),
   temps sidéral, axes de la Lune dans le repère du ciel, ombre de la Terre sur la Lune (éclipse de Lune), écart Soleil-Lune
   (éclipse de Soleil), prochaines éclipses, directions dans le repère du ciel (x est, y zénith, z sud), et l'état complet
   attendu par le rendu `ciel-gl.js`.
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

  /* ── ajouts (d'après l'adaptateur EPH de Nimbus) ── */
  const r = D;
  const KMAU = 149597870.7;
  // direction d'un astre dans le repère du ciel : x est, y zénith, z sud (celui de Nimbus et de ciel-gl.js)
  function direction(az, alt) { const a = az * D, h = alt * D, c = Math.cos(h); return [Math.sin(a) * c, Math.sin(h), -Math.cos(a) * c]; }
  // temps sidéral local (formule moyenne : elle ne sert qu'à tourner les étoiles), en radians
  function sideral(date, lng) {
    const d = (date || instant()).valueOf() / 86400000 - 0.5 + 2440588 - 2451545;
    return (r * (280.16 + 360.9856235 * d) + r * (lng != null ? lng : LIEU.lng)) % (2 * Math.PI);
  }
  // les instants du jour solaire autour de `midi` : lever et coucher, crépuscules civil et nautique (−6°, −12°), heure dorée (+6°) ;
  // null quand le Soleil n'atteint pas la hauteur (nuit ou jour polaires)
  function instants(midi, lieu) {
    const A = window.Astronomy; if (!A) return null;
    const L = lieu || LIEU, obs = new A.Observer(L.lat, L.lng, 0), h12 = 43200000, res = {};
    const dt = (t) => (t ? t.date : null);
    try {
      const m = A.SearchHourAngle('Sun', obs, 0, A.MakeTime(new Date((midi || instant()).valueOf() - h12)));
      const tm = m ? m.time : A.MakeTime(midi), avant = A.MakeTime(new Date(tm.date.valueOf() - h12));
      const monte = (alt) => dt(A.SearchAltitude('Sun', obs, +1, avant, 0.5, alt)), descend = (alt) => dt(A.SearchAltitude('Sun', obs, -1, tm, 0.5, alt));
      res.midi = tm.date;
      res.lever = dt(A.SearchRiseSet('Sun', obs, +1, avant, 0.5)); res.coucher = dt(A.SearchRiseSet('Sun', obs, -1, tm, 0.5));
      res.aube = monte(-6); res.crepuscule = descend(-6); res.aubeNautique = monte(-12); res.crepusculeNautique = descend(-12);
      res.finHeureDoree = monte(6); res.heureDoree = descend(6);
    } catch (e) { return null; }
    return res;
  }
  // axes de la Lune dans le repère du ciel (méridien d'origine, est, pôle nord lunaire : libration et orientation exactes)
  function axesLune(date, lieu) {
    const A = window.Astronomy; if (!A) return null;
    const L = lieu || LIEU, obs = new A.Observer(L.lat, L.lng, 0), t = A.MakeTime(date || instant()), rot = A.Rotation_EQJ_HOR(t, obs);
    const monde = (v) => { const h = A.RotateVector(rot, new A.Vector(v[0], v[1], v[2], t)); return [-h.y, h.z, -h.x]; };   // (nord, ouest, haut) → (est, haut, sud)
    const ax = A.RotationAxis('Moon', t), pole = [ax.north.x, ax.north.y, ax.north.z], W = ax.spin * r;
    const N = nrm(cro([0, 0, 1], pole)), P = cro(pole, N), xb = N.map((c, i) => Math.cos(W) * c + Math.sin(W) * P[i]), yb = cro(pole, xb);
    return [monde(xb), monde(yb), monde(pole)];
  }
  // ombre de la Terre sur la Lune : décalage du centre de la Lune par rapport à l'axe de l'ombre (rayons lunaires, repère du ciel),
  // axe de l'ombre, rayons de l'ombre (ru) et de la pénombre (rp) à la distance de la Lune (rayons lunaires)
  function ombre(date, lieu) {
    const A = window.Astronomy; if (!A) return null;
    const L = lieu || LIEU, obs = new A.Observer(L.lat, L.lng, 0), t = A.MakeTime(date || instant()), rot = A.Rotation_EQJ_HOR(t, obs);
    const monde = (v) => { const h = A.RotateVector(rot, new A.Vector(v[0], v[1], v[2], t)); return [-h.y, h.z, -h.x]; };
    const gm = A.GeoVector('Moon', t, true), gs = A.GeoVector('Sun', t, true);
    const m = [gm.x * KMAU, gm.y * KMAU, gm.z * KMAU], Dd = Math.hypot(gs.x, gs.y, gs.z) * KMAU, sdir = nrm([gs.x, gs.y, gs.z]);
    const a = [-sdir[0], -sdir[1], -sdir[2]], Lm = dot(m, a), RT = 6378.137 * 1.02, RS = 696000, RL = 1737.4;
    const perp = [m[0] - a[0] * Lm, m[1] - a[1] * Lm, m[2] - a[2] * Lm];
    return { off: monde(perp.map((x) => x / RL)), axe: monde(a), ru: (RT - Lm * (RS - 6378.137) / Dd) / RL, rp: (RT + Lm * (RS + 6378.137) / Dd) / RL };
  }
  // écart apparent Soleil-Lune et rayons apparents (radians) : la part du Soleil cachée pendant une éclipse
  function separation(date, lieu) {
    const A = window.Astronomy; if (!A) return null;
    const L = lieu || LIEU, obs = new A.Observer(L.lat, L.lng, 0), t = A.MakeTime(date || instant());
    const es = A.Equator('Sun', t, obs, true, true), em = A.Equator('Moon', t, obs, true, true);
    const a1 = es.ra * 15 * r, d1 = es.dec * r, a2 = em.ra * 15 * r, d2 = em.dec * r;
    const sep = Math.acos(Math.max(-1, Math.min(1, Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(a1 - a2))));
    return { sep, rs: Math.asin(696000 / (es.dist * KMAU)), rm: Math.asin(1737.4 / (em.dist * KMAU)) };
  }
  function aireCachee(R, rr, d) {
    if (d >= R + rr) return 0;
    if (d <= Math.abs(R - rr)) return rr >= R ? 1 : (rr * rr) / (R * R);
    const a = rr * rr * Math.acos((d * d + rr * rr - R * R) / (2 * d * rr)) + R * R * Math.acos((d * d + R * R - rr * rr) / (2 * d * R))
      - 0.5 * Math.sqrt((-d + rr + R) * (d + rr - R) * (d - rr + R) * (d + rr + R));
    return a / (Math.PI * R * R);
  }
  // prochaines éclipses visibles depuis le lieu (Lune : pénombre exclue ; Soleil : partielle ou mieux)
  function eclipses(depuis, lieu) {
    const A = window.Astronomy; if (!A) return null;
    const L = lieu || LIEU, obs = new A.Observer(L.lat, L.lng, 0), res = {};
    try {
      let e = A.SearchLunarEclipse(depuis || instant());
      for (let i = 0; i < 12 && e; i++) {
        if (e.kind !== 'penumbral') { const h = horizon(A, 'Moon', e.peak, obs); if (h.alt > 0) { res.lune = { date: e.peak.date, genre: e.kind === 'total' ? 'totale' : 'partielle' }; break; } }
        e = A.NextLunarEclipse(e.peak);
      }
      let s = A.SearchLocalSolarEclipse(depuis || instant(), obs);
      for (let i = 0; i < 12 && s; i++) {
        if (s.peak && s.peak.altitude > 0) { res.soleil = { date: s.peak.time.date, genre: ({ partial: 'partielle', annular: 'annulaire', total: 'totale' })[s.kind] || s.kind, obscurite: s.obscuration }; break; }
        s = A.NextLocalSolarEclipse(s.peak.time, obs);
      }
    } catch (e) { /* bibliothèque plus ancienne : pas d'éclipse */ }
    return res;
  }
  // tout ce qu'attend le rendu du ciel (ciel-gl.js), au repère du ciel
  function etatCiel(date, lieu) {
    const d = date || instant(), L = lieu || LIEU, base = etat(d, L);
    if (!base) return null;
    const sol = direction(base.soleil.az, base.soleil.alt), lun = direction(base.lune.az, base.lune.alt);
    const planetes = base.planetes.map((p) => {
      const v = direction(p.az, p.alt);
      const ext = 0.35 + 0.65 * Math.min(1, Math.max(0, v[1] / 0.2));
      const e = Math.min(1, Math.max(0, (v[1] + 0.012) / 0.032));
      const w = Math.min(2.3, Math.max(0.55, 0.5 + 0.4 * (1.2 - p.mag))) * ext * e * e * (3 - 2 * e);
      return [v[0], v[1], v[2], v[1] > -0.02 ? w : 0];
    });
    const out = { date: d, lieu: L, base, soleil: sol, lune: lun, fraction: base.lune.fraction, rayonLune: 0.0118, axesLune: axesLune(d, L), planetes,
      sideral: sideral(d, L.lng), latitude: L.lat * D, ombre: null, soleilVisible: 1 };
    if (base.lune.fraction > 0.9) { const o = ombre(d, L); if (o && Math.hypot(o.off[0], o.off[1], o.off[2]) < o.rp + 1.2) out.ombre = o; }
    if (base.lune.fraction < 0.06 && base.soleil.alt > -3) {
      const m = separation(d, L);
      if (m && m.sep < 0.12) {
        // pendant l'éclipse, la Lune prend la taille relative vraie et l'écart est agrandi comme les disques (diamètres de Nimbus)
        const k = 0.0088 / m.rs, w = Math.min(1, Math.max(0, (0.1 - m.sep) / 0.05)), ke = 1 + (k - 1) * w;
        out.lune = nrm([sol[0] + (lun[0] - sol[0]) * ke, sol[1] + (lun[1] - sol[1]) * ke, sol[2] + (lun[2] - sol[2]) * ke]);
        out.rayonLune = 0.0118 + (0.0088 * m.rm / m.rs - 0.0118) * w;
        out.soleilVisible = 1 - aireCachee(m.rs, m.rm, m.sep);
      }
    }
    return out;
  }
  window.CIEL_REEL = { LIEU, etat, prochain, heure, instant, NOMS, PLANETES, textureLune, direction, sideral, instants, axesLune, ombre, separation, aireCachee, eclipses, etatCiel };
})();

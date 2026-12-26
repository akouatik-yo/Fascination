/* La peau du ciel · les sons. Tout est fabriqué d'avance, échantillon par échantillon (briques/son/moteur-son.js) : en direct il ne reste
   que de la lecture. Un seul contexte, créé au premier toucher seulement ; 24 voix au plus ; limiteur et plafond du moteur.
   Le module n'a qu'à dire : BU.dire('eclat', { r (cm), x (-1..1), grande }) etc. (contrat § 4).
   BU.sons : muet(oui?) · nappe(oui?) (le jardin, coupable) · etouffer(oui) (dans une bulle) · contexte() · mesures()
             creer({ contexte, alea }) → un autre exemplaire, pour un rendu hors ligne (planche sonore). */
(function (racine) {
  'use strict';
  const BU = racine.BU = racine.BU || {};
  const TAU = 6.2831853, borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  /* ────────── les outils de fabrication ────────── */
  /* résonateur à deux pôles (passe-bande), gain à peu près constant */
  const resonance = (taux) => { let a = 0, b = 0, x1 = 0, x2 = 0; return (x, f, q) => { const w = TAU * Math.min(f, taux * 0.45) / taux, al = Math.sin(w) / (2 * q), a0 = 1 + al, y = (al * (x - x2) + 2 * Math.cos(w) * a - (1 - al) * b) / a0; x2 = x1; x1 = x; b = a; a = y; return y; }; };
  const passeBas = (taux, f) => { const k = 1 - Math.exp(-TAU * f / taux); let y = 0; return (x) => (y += k * (x - y)); };
  const passeHaut = (taux, f) => { const b = passeBas(taux, f); return (x) => x - b(x); };
  const normer = (d, crete) => { let m = 0; for (const v of d) if (Math.abs(v) > m) m = Math.abs(v); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= crete / m; };
  /* une goutte : sinus qui monte en s'éteignant */
  const goutte = (d, taux, t0, f, monte, chute, a) => { let ph = 0; const i0 = Math.round(t0 * taux), n = Math.round(chute * 6 * taux); for (let i = 0; i < n && i0 + i < d.length; i++) { const t = i / taux; ph += TAU * f * (1 + monte * t / (chute * 3)) / taux; d[i0 + i] += a * Math.sin(ph) * Math.exp(-t / chute) * Math.min(1, t / 0.0007); } };
  /* un grain : souffle très bref passé dans une résonance */
  const grain = (d, taux, o, t0, f, q, chute, a) => { const r = resonance(taux), i0 = Math.round(t0 * taux), n = Math.round(chute * 7 * taux); for (let i = 0; i < n && i0 + i < d.length; i++) { const t = i / taux; d[i0 + i] += a * r(o.alea() * 2 - 1, f, q) * Math.exp(-t / chute) * Math.min(1, t / 0.0004); } };
  const rec = (duree, variantes, f, crete, extra) => Object.assign({ duree, variantes, calcul(T, taux, i, o) { f(T[0], taux, o, i); normer(T[0], crete || 0.8); } }, extra);

  const RECETTES = {
    /* le « plic » mouillé : la peau qui claque (grain clair) puis la petite note d'eau qui remonte */
    plic: rec(0.085, 12, (d, taux, o) => {
      grain(d, taux, o, 0.0008, o.ra(2600, 4600), o.ra(0.9, 1.6), o.ra(0.0022, 0.0036), 0.9);
      goutte(d, taux, 0.0012, o.ra(880, 1350), o.ra(0.5, 1.1), o.ra(0.006, 0.011), o.ra(0.35, 0.6));
      grain(d, taux, o, o.ra(0.008, 0.02), o.ra(5000, 8000), 2, 0.0016, o.ra(0.1, 0.3));
    }, 0.75),
    plof: rec(0.2, 6, (d, taux, o) => {
      grain(d, taux, o, 0.001, o.ra(900, 1600), 0.8, o.ra(0.008, 0.012), 0.9);
      goutte(d, taux, 0.002, o.ra(300, 460), o.ra(0.6, 1), o.ra(0.018, 0.028), 0.6);
      for (let k = 0; k < 9; k++) grain(d, taux, o, o.ra(0.012, 0.13), o.ra(3000, 7500), 3, 0.0015, o.ra(0.04, 0.14));
    }, 0.8),
    pof: rec(0.9, 3, (d, taux, o) => {      /* la grande : un soupir sourd et une pluie fine qui retombe */
      const r = passeBas(taux, 900); for (let i = 0; i < d.length; i++) { const t = i / taux; d[i] = r(o.alea() * 2 - 1) * Math.exp(-t / 0.05) * Math.min(1, t / 0.003) * 1.6; }
      goutte(d, taux, 0.002, o.ra(130, 170), 0.5, 0.04, 0.55);
      for (let k = 0; k < 90; k++) { const t = 0.03 + Math.pow(o.alea(), 1.8) * 0.75; grain(d, taux, o, t, o.ra(3200, 8500), o.ra(2, 6), 0.0014, o.ra(0.05, 0.3) * (1 - t)); }
    }, 0.8),
    /* crépitement de mousse : des dizaines de petites peaux qui lâchent, étalées, douces */
    mousse: rec(0.34, 8, (d, taux, o) => {
      for (let k = 0; k < 34; k++) { const t = 0.002 + Math.pow(o.alea(), 1.3) * 0.26, a = o.ra(0.12, 0.6) * (1 - t * 2.6); if (a <= 0) continue; grain(d, taux, o, t, o.ra(2200, 6800), o.ra(1.2, 4), o.ra(0.001, 0.0028), a); if (k % 6 === 0) goutte(d, taux, t, o.ra(900, 2200), 0.7, 0.004, a * 0.3); }
      const b = passeBas(taux, 7000); for (let i = 0; i < d.length; i++) d[i] = b(d[i]);
    }, 0.6),
    rebond: rec(0.09, 4, (d, taux, o) => { goutte(d, taux, 0.001, o.ra(260, 360), 0.35, 0.012, 0.8); grain(d, taux, o, 0.001, o.ra(1200, 1900), 1.2, 0.003, 0.25); }, 0.6),
    accole: rec(0.12, 4, (d, taux, o) => { goutte(d, taux, 0.004, o.ra(520, 700), 0.9, 0.012, 0.7); grain(d, taux, o, 0.001, o.ra(1700, 2600), 2, 0.004, 0.45); grain(d, taux, o, 0.014, o.ra(3000, 4200), 3, 0.003, 0.25); }, 0.6),
    detache: rec(0.22, 4, (d, taux, o) => { goutte(d, taux, 0.002, o.ra(230, 320), 2.1, 0.035, 0.85); const r = resonance(taux); for (let i = 0; i < d.length; i++) { const t = i / taux; d[i] += r(o.alea() * 2 - 1, 700 + 2500 * t, 3) * Math.sin(Math.min(1, t / 0.18) * Math.PI) * 0.25; } }, 0.65),
    trempe: rec(0.7, 4, (d, taux, o) => {
      const r = resonance(taux); for (let i = 0; i < d.length; i++) { const t = i / taux; d[i] = r(o.alea() * 2 - 1, 750 + 500 * Math.sin(t * 23 + o.alea() * 0.1), 0.8) * Math.min(1, t / 0.03) * Math.exp(-t / 0.13); }
      for (let k = 0; k < 14; k++) { const t = 0.03 + Math.pow(o.alea(), 1.4) * 0.5; goutte(d, taux, t, o.ra(350, 1500), o.ra(0.4, 1.2), o.ra(0.006, 0.02), o.ra(0.08, 0.35) * (1 - t)); }
    }, 0.7),
    goutte: rec(0.18, 6, (d, taux, o) => { goutte(d, taux, 0.001, o.ra(620, 1150), o.ra(0.8, 1.6), o.ra(0.016, 0.028), 0.9); grain(d, taux, o, 0.0005, 3500, 1.5, 0.0012, 0.25); }, 0.6),
    percer: rec(0.16, 6, (d, taux, o) => {       /* un film qui se rétracte : déchirure soyeuse, très courte */
      const r = resonance(taux); for (let i = 0; i < d.length; i++) { const t = i / taux; d[i] = r(o.alea() * 2 - 1, 5200 - 22000 * t > 1400 ? 5200 - 22000 * t : 1400, 1.4) * Math.min(1, t / 0.002) * Math.exp(-t / 0.028); }
      grain(d, taux, o, 0.0005, o.ra(2500, 3800), 1.2, 0.0025, 0.9);
    }, 0.65),
    cloison: rec(0.04, 6, (d, taux, o) => { grain(d, taux, o, 0.0004, o.ra(3200, 5200), 3, 0.0018, 0.8); goutte(d, taux, 0.001, o.ra(1500, 2100), 0.4, 0.004, 0.3); }, 0.45),
    /* papier qui se décolle : mille petites fibres qui lâchent, de plus en plus vite */
    papier: rec(0.75, 4, (d, taux, o) => {
      const h = passeHaut(taux, 1400), b = passeBas(taux, 6500);
      for (let i = 0; i < d.length; i++) { const t = i / taux, p = t / 0.75; d[i] = b(h(o.alea() * 2 - 1)) * 0.11 * Math.sin(Math.PI * Math.pow(p, 0.7)) * (0.6 + 0.4 * Math.sin(t * 37 + Math.sin(t * 13) * 2)); }
      for (let k = 0; k < 130; k++) { const p = Math.pow(o.alea(), 0.75); grain(d, taux, o, p * 0.68, o.ra(1800, 5200), o.ra(1, 3), o.ra(0.0008, 0.0022), o.ra(0.08, 0.5) * Math.sin(Math.PI * Math.min(0.95, p + 0.05))); }
    }, 0.55),
    pose: rec(0.3, 3, (d, taux, o) => { const b = passeBas(taux, 1100); for (let i = 0; i < d.length; i++) { const t = i / taux; d[i] = b(o.alea() * 2 - 1) * Math.min(1, t / 0.006) * Math.exp(-t / 0.05); } grain(d, taux, o, 0.004, 2400, 0.7, 0.02, 0.25); }, 0.5),
    verre: rec(1.4, 5, (d, taux, o) => {      /* modes inharmoniques d'une petite plaque */
      const f = o.ra(1150, 1650); [[1, 0.6, 0.42], [2.32, 0.28, 0.26], [3.85, 0.15, 0.15], [5.6, 0.08, 0.08], [1.006, 0.3, 0.36]].forEach(([k, a, c]) => { let ph = o.alea() * TAU; for (let i = 0; i < d.length; i++) { const t = i / taux; ph += TAU * f * k / taux; d[i] += a * Math.sin(ph) * Math.exp(-t / c) * Math.min(1, t / 0.0012); } });
      grain(d, taux, o, 0.0003, 6000, 1.5, 0.0012, 0.35);
    }, 0.5),
    givre: rec(0.14, 8, (d, taux, o) => { const n = 3 + (o.alea() * 5 | 0); for (let k = 0; k < n; k++) { const t = 0.001 + o.alea() * 0.1; grain(d, taux, o, t, o.ra(5200, 10500), o.ra(5, 12), o.ra(0.0006, 0.0016), o.ra(0.2, 0.9)); } }, 0.4),
    brise: rec(1.1, 4, (d, taux, o) => {      /* la coque de glace : un craquement, puis les éclats qui tintent en tombant */
      grain(d, taux, o, 0.001, o.ra(2600, 3600), 0.9, 0.012, 1);
      for (let k = 0; k < 24; k++) { const t = 0.02 + Math.pow(o.alea(), 1.5) * 0.7, f = o.ra(2600, 7800), c = o.ra(0.015, 0.06), a = o.ra(0.08, 0.34) * (1 - t * 0.8); let ph = 0; const i0 = Math.round(t * taux); for (let i = 0; i < c * 6 * taux && i0 + i < d.length; i++) { const u = i / taux; ph += TAU * f / taux; d[i0 + i] += a * (Math.sin(ph) + 0.4 * Math.sin(ph * 2.71)) * Math.exp(-u / c) * Math.min(1, u / 0.0005); } }
    }, 0.6),
    /* nappes en boucle */
    souffle: rec(2.4, 1, (d, taux, o) => { const a = passeBas(taux, 1500), b = passeHaut(taux, 180); for (let i = 0; i < d.length; i++) { const t = i / taux; d[i] = b(a(o.alea() * 2 - 1)) * (0.8 + 0.2 * Math.sin(TAU * t * 2.5) * Math.sin(TAU * t * 0.83)); } }, 0.45, { boucle: 0.4 }),
    etire: rec(2, 1, (d, taux, o) => {        /* le savon qu'on étire : un frottement mouillé, grenu */
      const r = resonance(taux); for (let i = 0; i < d.length; i++) { const t = i / taux; d[i] = r(o.alea() * 2 - 1, 850 + 260 * Math.sin(TAU * t * 1.5), 5) * (0.6 + 0.4 * Math.sin(TAU * t * 11 + 3 * Math.sin(TAU * t * 3))); }
      for (let k = 0; k < 40; k++) grain(d, taux, o, o.alea() * 2.2, o.ra(1400, 3200), 6, 0.002, o.ra(0.03, 0.15));
    }, 0.35, { boucle: 0.3 }),
    /* le jardin au petit matin : de l'air, des feuilles à peine */
    jardin: rec(9, 1, (d, taux, o) => {
      const a = passeBas(taux, 420), b = passeHaut(taux, 70), c = passeHaut(taux, 2500), e = passeBas(taux, 5200);
      for (let i = 0; i < d.length; i++) { const t = i / taux, w = o.alea() * 2 - 1, vent = 0.72 + 0.28 * Math.sin(TAU * t / 9 * 2 + 1) * Math.sin(TAU * t / 9 * 3); d[i] = b(a(w)) * 2.4 * vent + e(c(w)) * 0.045 * Math.max(0, Math.sin(TAU * t / 9 + 0.4)) ** 2; }
    }, 0.3, { boucle: 1.2, taux: 24000 }),
    /* un oiseau, loin : trois phrases différentes */
    oiseau: rec(1.6, 4, (d, taux, o, i) => {
      const base = [2600, 3300, 2200, 2950][i], notes = 3 + i % 3; let t = 0.02;
      for (let k = 0; k < notes; k++) { const dur = o.ra(0.07, 0.17), f0 = base * o.ra(0.85, 1.2), f1 = f0 * o.ra(0.75, 1.35); let ph = 0; const i0 = Math.round(t * taux); for (let j = 0; j < dur * taux && i0 + j < d.length; j++) { const p = j / (dur * taux); ph += TAU * (f0 + (f1 - f0) * p + 90 * Math.sin(p * 40)) / taux; d[i0 + j] += Math.sin(ph) * Math.sin(Math.PI * p) ** 1.5 * (k === notes - 1 ? 0.7 : 1); } t += dur + o.ra(0.04, 0.16); }
      const brut = d.slice(), r1 = Math.round(0.093 * taux), r2 = Math.round(0.21 * taux); for (let j = 0; j < d.length; j++) d[j] += (j >= r1 ? brut[j - r1] * 0.28 : 0) + (j >= r2 ? brut[j - r2] * 0.14 : 0);      /* loin : le jardin le renvoie */
    }, 0.4)
  };

  /* ────────── un exemplaire ────────── */
  function creer(o) {
    o = o || {};
    const alea = o.alea || Math.random, horsLigne = !!o.contexte;
    if (!racine.MOTEUR_SON) return null;
    const fabrique = { latence: 0.04, voix: 24, voixMin: 10, volume: 0.9, reverb: { niveau: 0.32, duree: 0.5, clarte: 0.35, envois: { pres: 0.18, moyen: 0.35, loin: 0.75 }, echos: [] } };
    const m = o.contexte ? racine.MOTEUR_SON.creer(Object.assign(fabrique, { contexte: o.contexte })) : racine.MOTEUR_SON.page(fabrique);
    const pret = m.fabriquer(RECETTES), FORT = 1.9;       /* mesuré sur la planche : crête vers −4 dBFS au plus fort */
    const maintenant = () => (horsLigne ? m.contexte().currentTime : racine.performance.now() / 1000);
    let muet = !o.contexte, allume = false, sourd = 1, avecNappe = true, jardin = null, prochainOiseau = 0, horloge = 0;
    const recents = []; let derniereMousse = -9, dernierGivre = -9, dernierPlof = -9;
    const vit = (v) => v * (0.93 + 0.14 * alea());
    const joue = (nom, p) => { if (muet) return false; p.gain *= sourd * FORT; if (sourd < 1) { p.bus = 'loin'; p.vitesse = (p.vitesse || 1) * 0.8; } if (p.groupe === undefined) p.groupe = 0; return m.jouer(nom, p); };
    const tenues = { souffle: { son: null, g: 0, vu: -9, vitesse: 1 }, etire: { son: null, g: 0, vu: -9, vitesse: 1 } };
    const tenir = (nom, g, vitesse) => {
      const T = tenues[nom]; T.g = borne(g, 0, 0.6); T.vu = maintenant(); T.vitesse = vitesse || 1; if (muet) return;
      if (!T.son) T.son = m.boucle(nom, { gain: 0, bus: 'pres' }); T.son.regler({ gain: T.g * sourd * FORT, vitesse: T.vitesse }, 0.05);
    };

    const S = {
      moteur: m, pret, recettes: RECETTES,
      contexte: () => m.contexte(),
      mesures: () => m.mesures(),
      get allume() { return allume; }, get estMuet() { return muet; },
      armer() { if (allume || muet) return; allume = m.allumer(true); if (allume) { if (!jardin && avecNappe) jardin = m.boucle('jardin', { gain: 0.16, bus: 'pres' }); prochainOiseau = maintenant() + 6 + alea() * 10; if (!horsLigne && !horloge) horloge = setInterval(S.battre, 200); } },
      muet(oui) { muet = oui === undefined ? !muet : !!oui; if (muet) { m.allumer(false); allume = false; } else S.armer(); return muet; },
      nappe(oui) { avecNappe = oui === undefined ? !avecNappe : !!oui; if (jardin) jardin.regler({ gain: avecNappe ? 0.16 * sourd : 0 }, 0.4); else if (avecNappe && allume) jardin = m.boucle('jardin', { gain: 0.16, bus: 'pres' }); return avecNappe; },
      etouffer(oui) { sourd = oui ? 0.45 : 1; if (jardin) jardin.regler({ gain: avecNappe ? 0.16 * (oui ? 0.3 : 1) : 0, vitesse: oui ? 0.6 : 1 }, 0.25); },
      /* cinq fois par seconde : l'oiseau, et les nappes tenues qui retombent quand plus personne ne les entretient */
      battre() {
        const t = maintenant();
        for (const nom in tenues) { const T = tenues[nom]; if (T.son && T.g > 0 && t - T.vu > 0.32) { T.g = 0; T.son.regler({ gain: 0 }, 0.09); } else if (T.son && T.g === 0 && t - T.vu > 2.6) T.son.regler({ gain: 0 }, 0.05); }
        if (allume && avecNappe && t >= prochainOiseau) { prochainOiseau = t + 20 + alea() * 20; joue('oiseau', { gain: 0.07 + 0.05 * alea(), pan: alea() * 1.4 - 0.7, bus: 'loin', vitesse: vit(1) }); }
      },
      entendre(nom, d) {
        d = d || {};
        if (!allume) return;
        const t = maintenant(), pan = borne((d.x || 0) * 0.65, -1, 1), r = d.r > 0 ? d.r : 1.2;
        switch (nom) {
          case 'eclat': {
            if (d.grande) return joue('pof', { gain: 0.55, pan, vitesse: vit(1) });
            /* en rafale, les « plic » cèdent la place à un crépitement de mousse : jamais de mitraillage */
            while (recents.length && t - recents[0] > 0.16) recents.shift(); recents.push(t); const n = recents.length;
            const vitesse = vit(borne(Math.pow(1.3 / r, 0.55), 0.55, 2.1)), fort = borne(0.2 + 0.15 * Math.sqrt(r), 0.18, 0.55);
            if (n > 3 && t - derniereMousse > 0.085) { derniereMousse = t; joue('mousse', { gain: borne(0.16 + n * 0.012, 0.18, 0.42), pan, vitesse: vit(borne(Math.pow(1.6 / r, 0.25), 0.8, 1.25)) }); }
            if (r > 2.2 && t - dernierPlof > 0.09) { dernierPlof = t; return joue('plof', { gain: fort * (n > 3 ? 0.7 : 1), pan, vitesse: vit(borne(Math.pow(3 / r, 0.45), 0.6, 1.3)) }); }
            if (n <= 3) return joue('plic', { gain: fort, pan, vitesse });
            if (n <= 9 ? n % 2 === 0 : n % 6 === 0) return joue('plic', { gain: fort * 0.55, pan, vitesse, delai: alea() * 0.03 });
            return false;
          }
          case 'rebond': return joue('rebond', { gain: borne(0.05 + 0.025 * Math.abs(d.v || 1), 0.04, 0.3), pan, vitesse: vit(borne(Math.pow(2 / r, 0.4), 0.6, 1.7)), groupe: 0.05 });
          case 'accole': return joue('accole', { gain: 0.3, pan, vitesse: vit(borne(Math.pow(2 / r, 0.3), 0.7, 1.5)) });
          case 'detache': return joue('detache', { gain: borne(0.2 + r * 0.02, 0.2, 0.42), pan, vitesse: vit(borne(Math.pow(3 / r, 0.35), 0.6, 1.5)) });
          case 'trempe': return joue('trempe', { gain: 0.45, pan, vitesse: vit(1) });
          case 'goutte': return joue('goutte', { gain: 0.24, pan, vitesse: vit(1), groupe: 0.04 });
          case 'percer': return joue('percer', { gain: borne(0.2 + Math.sqrt(d.aire || 4) * 0.025, 0.2, 0.5), pan, vitesse: vit(borne(1.3 - Math.sqrt(d.aire || 4) * 0.05, 0.6, 1.4)) });
          case 'cloison': return joue('cloison', { gain: 0.22, pan, vitesse: vit(1), delai: 0.02 });
          case 'papier': return d.quoi === 'pose' ? joue('pose', { gain: 0.32, pan, vitesse: vit(1) }) : joue('papier', { gain: d.quoi === 'glisse' ? 0.22 : 0.34, pan, vitesse: vit(d.quoi === 'glisse' ? 1.35 : 1) });
          case 'verre': return joue('verre', { gain: 0.2, pan, vitesse: vit(1), bus: 'moyen', groupe: 0.05 });
          case 'givre': if (t - dernierGivre < 0.07 + alea() * 0.12) return false; dernierGivre = t; return joue('givre', { gain: borne(0.1 + (d.avance || 0) * 0.1, 0.08, 0.22), pan: pan || alea() * 0.5 - 0.25, vitesse: vit(1.05 - 0.2 * (d.avance || 0)) });
          case 'brise': return joue('brise', { gain: 0.42, pan, vitesse: vit(borne(Math.pow(3 / r, 0.2), 0.8, 1.25)) });
          case 'souffle': if (d.micro) return false; return tenir('souffle', 0.3 * borne(d.force == null ? 0.5 : d.force, 0, 1), 0.8 + 0.5 * (d.force || 0.4));
          case 'ficelle': return tenir('etire', 0.34 * borne(d.tension || 0, 0, 1), 0.75 + 0.5 * borne(d.tension || 0, 0, 1));
          case 'anneaux': return tenir('etire', 0.3 * borne(d.tension || 0, 0, 1), 1.15 + 0.8 * borne(d.tension || 0, 0, 1));
          case 'etouffe': return S.etouffer(d.oui !== false && d.on !== false);
        }
        return false;
      }
    };
    return S;
  }

  const NOMS = ['souffle', 'detache', 'eclat', 'rebond', 'accole', 'trempe', 'percer', 'cloison', 'papier', 'verre', 'givre', 'brise', 'ficelle', 'anneaux', 'goutte', 'etouffe'];
  const S = racine.MOTEUR_SON ? creer() : null;
  BU.sons = S || { muet() {}, nappe() {}, armer() {}, etouffer() {}, contexte: () => null, mesures: () => null };
  BU.sons.creer = creer; BU.sons.NOMS = NOMS;
  if (S) {
    if (BU.ecouter) for (const n of NOMS) BU.ecouter(n, (d) => S.entendre(n, d));
    /* muet jusqu'au premier geste : le contexte n'existe pas avant lui */
    if (racine.addEventListener) { const geste = () => S.armer(); for (const n of ['pointerdown', 'pointerup', 'keydown', 'touchend']) racine.addEventListener(n, geste, true); }
  }
})(typeof window !== 'undefined' ? window : globalThis);

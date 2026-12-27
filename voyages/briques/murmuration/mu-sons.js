/* La murmuration · les sons. Tout est calculé d'avance, échantillon par échantillon (briques/son/moteur-son.js, à charger avant) :
   en direct il ne reste que de la lecture. Peu de voix (10 au plus), limiteur et plafond du moteur, aucun souffle continu.
   Muet au départ. MU.sons : activer(oui) · basculer() → allumé · actif · imiter(i, quoi) · enveloppe(i) 0..1 · reste(i) (s)
   · duree(quoi) (s, raclement compris) · mesures(). Il entend MU.dire : lieu, envol, chant, pose, clap, cerise, soir, coucher. */
(function (racine) {
  'use strict';
  const MU = (racine.MU = racine.MU || {});
  const TAU = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x), lerp = (a, b, p) => a + (b - a) * p;
  const resonance = (taux) => { let y1 = 0, y2 = 0, x1 = 0, x2 = 0; return (x, f, q) => { const w = TAU * Math.min(f, taux * 0.45) / taux, al = Math.sin(w) / (2 * q), a0 = 1 + al, y = (al * (x - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const normer = (L, crete) => { let m = 0; for (const d of L) for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > m) m = Math.abs(d[i]); if (m > 0) for (const d of L) for (let i = 0; i < d.length; i++) d[i] *= crete / m; };
  const hasard = (g) => { let a = g >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ────────── la voix d'étourneau ──────────
     Une « note » : [début, durée, f0, f1, force, options]. options : arc (bosse de hauteur, en proportion), trille [Hz, f2] (saut entre deux
     hauteurs), roul [Hz, profondeur] (modulation de force), h (harmoniques), pouls [Hz0, Hz1] (train de claquements : porte, moteur),
     rape (voix râpeuse 0..1), clic (claquement sec). */
  const forme = (p, d) => Math.min(1, p * d / 0.012, (1 - p) * d / 0.025);
  function chanter(d, taux, notes, h, mal) {
    for (const [t0, dur, f0, f1, a, o = {}] of notes) {
      const i0 = Math.round(t0 * taux), n = Math.round(dur * taux), faux = 1 + (h() - 0.5) * (mal ? 0.14 : 0.045), vib = 27 + h() * 9;
      let ph = 0, pp = 0, env = 0; const r = resonance(taux);
      for (let j = 0; j < n && i0 + j < d.length; j++) {
        const p = j / n, t = j / taux;
        let f = f0 * Math.pow(f1 / f0, p) * (1 + (o.arc || 0) * Math.sin(Math.PI * p)) * faux, v;
        if (o.trille && Math.sin(TAU * o.trille[0] * t) < 0) f *= o.trille[1] / f0;
        f *= 1 + 0.012 * Math.sin(TAU * vib * t);
        if (o.pouls) {
          pp += lerp(o.pouls[0], o.pouls[1], p) / taux; if (pp >= 1) { pp -= 1; env = 1; }
          env *= Math.exp(-1 / (taux * 0.006)); ph += TAU * f / taux;
          v = (r((h() * 2 - 1) * env, f, 5) * 3 + Math.sin(ph) * env * 0.7);
        } else {
          ph += TAU * f / taux;
          v = Math.sin(ph) + (o.h == null ? 0.18 : o.h) * Math.sin(2 * ph) + (o.h || 0.05) * 0.5 * Math.sin(3 * ph);
          v += (h() - 0.5) * 0.09;                                        /* le souffle du gosier */
          if (o.rape) v *= 1 - o.rape * (0.5 + 0.5 * Math.sin(TAU * 85 * t + 3 * h()));
        }
        if (o.roul) v *= 1 - o.roul[1] * (0.5 + 0.5 * Math.sin(TAU * o.roul[0] * t));
        d[i0 + j] += v * a * forme(p, dur) * (o.clic ? Math.exp(-p * 5) : 1);
      }
    }
  }
  const clic = (t, f, a) => [t, 0.012, f, f * 0.7, a, { clic: 1 }];
  const serie = (n, f) => { const l = []; for (let k = 0; k < n; k++) l.push(...f(k)); return l; };

  /* le raclement de gorge : cliquetis qui se pressent, sifflement qui descend */
  const GORGE = [...serie(7, (k) => [clic(0.02 + 0.34 * Math.sqrt(k / 7), 3200 + 340 * (k % 3), 0.55)]), [0.4, 0.22, 5600, 2100, 0.6], clic(0.66, 4100, 0.5)];
  const T_GORGE = 0.75;
  /* le répertoire : [durée, notes] */
  const IMITATIONS = {
    telephone: [2.3, serie(2, (k) => [[k * 1.3, 0.85, 2050, 2050, 0.8, { trille: [23, 2580], h: 0.35, roul: [23, 0.25] }]])],
    porte: [2.1, [[0, 0.75, 1500, 2700, 0.8, { pouls: [22, 95] }], [0.85, 0.85, 2900, 1700, 0.8, { pouls: [80, 26] }], clic(1.85, 1400, 1), clic(1.9, 2300, 0.7)]],
    chat: [2.2, serie(2, (k) => [[k * 1.15, 0.22, 1500, 2500, 0.55, { h: 0.5 }], [k * 1.15 + 0.2, 0.68, 2500, 1300 - 150 * k, 0.8, { h: 0.55, arc: 0.07 }]])],
    tondeuse: [3.1, [[0, 0.7, 1150, 1350, 0.8, { pouls: [9, 24] }], [0.7, 0.2, 1350, 800, 0.6, { pouls: [20, 6] }], [1.1, 1.2, 1100, 1500, 0.85, { pouls: [8, 34] }], [2.3, 0.7, 1450, 700, 0.7, { pouls: [28, 4] }]]],
    alarme: [2.8, [...serie(4, (k) => [[k * 0.34, 0.33, 1700, 3400, 0.75]]), ...serie(5, (k) => [[1.46 + k * 0.26, 0.15, k % 2 ? 2300 : 3050, k % 2 ? 2300 : 3050, 0.75, { h: 0.3 }]])]],
    microonde: [2.3, serie(4, (k) => [[k * 0.58, 0.3, 2250, 2250, 0.7, { h: 0.08 }]])],
    bebe: [2.3, [...serie(5, (k) => [[k * 0.19, 0.13, 2700 - 190 * k, 2100 - 150 * k, 0.8 - 0.07 * k, { arc: 0.22, h: 0.35 }]]), [1.02, 0.18, 1900, 3200, 0.3], ...serie(5, (k) => [[1.28 + k * 0.17, 0.11, 3000 - 210 * k, 2350 - 180 * k, 0.75 - 0.08 * k, { arc: 0.24, h: 0.35 }]])]],
    coucou: [2.4, serie(3, (k) => [[k * 0.85, 0.2, 1568, 1550, 0.8, { h: 0.04 }], [k * 0.85 + 0.3, 0.34, 1245, 1225, 0.75, { h: 0.04 }]])],
    chien: [2.0, [0, 0.33, 1.05, 1.38].map((t) => [t, 0.16, 1250, 900, 0.55, { arc: 0.3, h: 0.45, rape: 0.55 }])],
    sifflet: [2.0, [[0, 1.15, 2850, 2950, 0.8, { roul: [34, 0.8], h: 0.12 }], [1.35, 0.14, 2900, 2900, 0.8, { roul: [34, 0.8] }], [1.58, 0.36, 2950, 2650, 0.8, { roul: [34, 0.8] }]]],
    bouchon: [1.7, [clic(0.02, 1100, 1), [0.035, 0.07, 800, 2600, 1], ...serie(7, (k) => [[0.5 + k * 0.15, 0.075, 1300 + 90 * k, 2300 + 130 * k, 0.7 - 0.05 * k]])]],
    velo: [1.7, serie(2, (k) => serie(2, (j) => [clic(k * 0.8 + j * 0.2, 5200, 0.7), [k * 0.8 + j * 0.2, 0.42, 2350, 2340, 0.7, { h: 0.45, roul: [31, 0.55] }]]))],
    /* l'Hymne à la joie (domaine public), qui déraille */
    siffleur: [3.9, [...[1319, 1319, 1397, 1568, 1568, 1397, 1319, 1175].map((f, k) => [k * 0.3, 0.25, f, f, 0.8, { h: 0.06 }]),
      [2.4, 0.25, 1047, 1047, 0.8], [2.7, 0.22, 1047, 1090, 0.75], [2.98, 0.2, 1175, 1450, 0.75], [3.2, 0.35, 1500, 3900, 0.8], ...serie(4, (k) => [clic(3.6 + k * 0.06, 3000 + 500 * k, 0.8)])]]
  };
  const NOMS = Object.keys(IMITATIONS);
  /* « plus mal » : un voisin reprend le début, trop haut, en traînant, et s'arrête avant la fin */
  const ratee = (nom) => { const [dur, notes] = IMITATIONS[nom], fin = dur * 0.62; return [fin + 0.3, [...notes.filter((n) => n[0] < fin).map(([t, d, f0, f1, a, o]) => [t * 1.07, d, f0 * 1.09, f1 * 1.05, a, o]), [fin * 1.07, 0.22, 3400, 1500, 0.5, { rape: 0.5 }]]]; };

  /* ────────── les recettes ────────── */
  const rec = (duree, variantes, calcul, opt) => Object.assign({ duree, variantes, taux: 32000, calcul: (L, taux, i, o) => calcul(L, taux, i, o.alea) }, opt);
  const chant = (duree, notes, mal, crete) => rec(duree + 0.05, 1, (L, taux, i, h) => { chanter(L[0], taux, notes, h, mal); normer(L, crete); });
  /* un battement d'aile : bouffée brève dans les graves et le médium */
  function aile(d, taux, t0, dur, f, a, h) { const r = resonance(taux), i0 = Math.round(t0 * taux), n = Math.round(dur * taux); for (let j = 0; j < n && i0 + j < d.length; j++) if (i0 + j >= 0) d[i0 + j] += r(h() * 2 - 1, f, 1.1) * a * Math.sin(Math.PI * j / n) ** 2; }
  /* une troupe qui passe : des milliers de battements, d'un côté à l'autre, qui s'éloigne */
  const passage = (duree, n, sens, f0, sommet, crete, cris) => rec(duree, 1, (L, taux, i, h) => {
    const [g, dr] = L, t1 = new Float32Array(g.length);
    for (let k = 0; k < n; k++) {
      const u = h(), p = u < sommet ? sommet * Math.sqrt(u / sommet) : sommet + (1 - sommet) * Math.pow((u - sommet) / (1 - sommet), 1.5);      /* dense au sommet */
      const loin = Math.max(0, (p - sommet) / (1 - sommet)), a = (1 - 0.75 * loin) * (0.4 + 0.6 * h()) * Math.min(1, p / sommet + 0.1) * Math.min(1, (1 - p) * 5);
      const t = p * (duree - 0.08), pan = borne(sens * (p * 1.9 - 0.95) + (h() - 0.5) * 0.7, -1, 1), th = (pan + 1) * Math.PI / 4, d = 0.018 + 0.03 * h();
      t1.fill(0, Math.round(t * taux), Math.round((t + d) * taux) + 2); aile(t1, taux, t, d, f0 * (0.45 + 1.4 * h() * h()) * (1 - 0.45 * loin), a, h);
      for (let j = Math.round(t * taux), e = Math.min(g.length, Math.round((t + d) * taux)); j < e; j++) { g[j] += t1[j] * Math.cos(th); dr[j] += t1[j] * Math.sin(th); }
    }
    for (let k = 0; k < cris; k++) { const t = h() * duree * 0.45, f = 2600 + h() * 2200; chanter(h() < 0.5 ? g : dr, taux, [[t, 0.07 + 0.06 * h(), f, f * 0.65, 0.09, { rape: 0.6 }]], h); }
    normer(L, crete);
  }, { canaux: 2 });
  const babil = (L, taux, h, t0, duree, n, a) => { for (let k = 0; k < n; k++) { const t = t0 + h() * duree, f = 2200 + h() * 3800, q = h();
    chanter(L, taux, q < 0.3 ? [clic(t, f, a), clic(t + 0.03 + h() * 0.04, f * 1.2, a)] : [[t, 0.04 + 0.16 * h(), f, f * (0.6 + 0.8 * h()), a * (0.4 + 0.6 * h()), q > 0.8 ? { trille: [30, f * 1.3] } : { arc: (h() - 0.5) * 0.4 }]], h); } };

  const RECETTES = {
    gorge: chant(T_GORGE, GORGE, false, 0.55),
    babil: rec(1.3, 5, (L, taux, i, h) => { babil(L[0], taux, h, 0, 1.05, 7 + i * 2, 0.7); normer(L, 0.5); }),
    appel: rec(0.25, 4, (L, taux, i, h) => { const f = 2400 + 420 * i; chanter(L[0], taux, [[0, 0.09 + 0.02 * i, f, f * 0.7, 0.8, { arc: 0.15 }]], h); normer(L, 0.45); }),
    dispute: rec(0.8, 3, (L, taux, i, h) => { chanter(L[0], taux, serie(4 + i, (k) => [[k * 0.1 + h() * 0.04, 0.07 + h() * 0.05, 2900 + h() * 900, 2200 + h() * 700, 0.8, { rape: 0.85, h: 0.5 }]]), h); normer(L, 0.55); }),
    criquet: rec(0.9, 3, (L, taux, i, h) => { const f = 4700 + 550 * i; chanter(L[0], taux, serie(3 + i, (k) => [[k * 0.19, 0.09, f, f, 0.8, { roul: [42 + 6 * i, 1], h: 0.02 }]]), h); normer(L, 0.3); }),
    feuilles: rec(1.3, 3, (L, taux, i, h) => { const d = L[0]; for (let k = 0; k < 130; k++) { const p = h(); aile(d, taux, p * 1.2, 0.004 + 0.012 * h(), 2200 + 4500 * h(), Math.sin(Math.PI * p) ** 2 * h(), h); } normer(L, 0.35); }),
    tk: rec(0.09, 3, (L, taux, i, h) => { chanter(L[0], taux, [clic(0, 2300 + 300 * i, 0.8), [0.014, 0.03, 900, 500, 0.6, { clic: 1 }]], h); normer(L, 0.5); }),
    noyau: rec(0.5, 3, (L, taux, i, h) => { chanter(L[0], taux, [[0, 0.05, 700 + 80 * i, 300, 1, { clic: 1 }], [0.16, 0.04, 800, 450, 0.45, { clic: 1 }], [0.27, 0.03, 900, 600, 0.2, { clic: 1 }]], h); normer(L, 0.4); }),
    bec: rec(0.12, 5, (L, taux, i, h) => { aile(L[0], taux, 0, 0.035, 550 + 160 * i, 1, h); aile(L[0], taux, 0.02 + 0.008 * i, 0.07, 1500 + 200 * i, 0.35, h); normer(L, 0.4); }),
    pose: rec(0.45, 3, (L, taux, i, h) => { for (let k = 0; k < 5; k++) aile(L[0], taux, k * (0.06 + 0.004 * i), 0.045, 900 - 80 * k, 1 - 0.17 * k, h); normer(L, 0.35); }),
    clap: rec(0.3, 1, (L, taux, i, h) => { for (const [t, a] of [[0, 1], [0.008, 0.8], [0.019, 0.55]]) aile(L[0], taux, t, 0.03, 1300, a, h); aile(L[0], taux, 0.03, 0.2, 900, 0.12, h); normer(L, 0.6); }),
    envolMasse: passage(5.2, 5200, 1, 1500, 0.24, 0.85, 26),
    envolPetit: passage(1.8, 260, 1, 1600, 0.25, 0.5, 3),
    vague: passage(1.2, 200, 1, 1900, 0.4, 0.45, 2),
    passageD: passage(3.4, 1700, 1, 900, 0.5, 0.55, 0),
    passageG: passage(3.4, 1700, -1, 900, 0.5, 0.55, 0),
    /* le dortoir : la rumeur monte dans les roseaux, puis se tait presque d'un coup */
    dortoir: rec(13, 1, (L, taux, i, h) => { for (let k = 0; k < 1500; k++) { const u = Math.pow(h(), 0.6), t = u * 10.6 + (u > 0.93 ? h() * 1.3 : 0), c = h() < 0.5 ? 0 : 1; babil(L[c], taux, h, t, 0.05, 1, 0.15 + 0.85 * Math.min(1, t / 8) * h()); }
      babil(L[1], taux, h, 12.4, 0.3, 2, 0.12); normer(L, 0.6); }, { canaux: 2 })
  };
  for (const nom of NOMS) { RECETTES[nom] = chant(IMITATIONS[nom][0], IMITATIONS[nom][1], false, nom === 'chien' ? 0.4 : 0.7); const [d, n] = ratee(nom); RECETTES[nom + '_mal'] = chant(d, n, true, 0.45); }

  /* ────────── le bec suit le son : l'enveloppe vient des notes (elle vaut aussi son coupé) ────────── */
  const enveloppeDe = (notes, t) => { let v = 0; for (const [t0, d, , , a, o] of notes) { const p = (t - t0) / d; if (p < 0 || p > 1) continue; let x = a * forme(p, d); if (o && o.pouls) x *= 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * t * Math.min(12, o.pouls[0]))); if (o && o.trille) x *= 0.6 + 0.4 * Math.abs(Math.sin(Math.PI * o.trille[0] * t / 2)); if (o && o.clic) x = Math.max(x, a * 0.6); v = Math.max(v, x); } return borne(v * 1.2, 0, 1); };
  const duree = (quoi) => (IMITATIONS[quoi] ? T_GORGE + IMITATIONS[quoi][0] : quoi === 'gazouillis' ? 1.3 : 3);

  /* ────────── un exemplaire ────────── */
  function creer(o) {
    o = o || {};
    if (!racine.MOTEUR_SON) return null;
    const horsLigne = !!o.contexte, alea = o.alea || Math.random;
    const reglage = { latence: 0.08, voix: 10, voixMin: 6, volume: 0.85, reverb: { niveau: 0.28, duree: 0.5, clarte: 0.35, envois: { pres: 0.15, moyen: 0.35, loin: 0.7 }, echos: [] } };
    const m = horsLigne ? racine.MOTEUR_SON.creer(Object.assign(reglage, { contexte: o.contexte })) : racine.MOTEUR_SON.page(reglage);
    /* fabriqués au premier allumage (muet au départ) : les calculer à l'ouverture arrêtait la page. Hors ligne (essais), tout de suite. */
    let fabrique = null;
    /* les bruits du marais d'abord : ce sont eux qu'on attend au premier appui */
    const DABORD = ['appel', 'passageD', 'passageG', 'babil', 'envolPetit', 'envolMasse'];
    const fabriquer = () => fabrique || (fabrique = m.fabriquer(Object.assign(Object.fromEntries(DABORD.filter((n) => RECETTES[n]).map((n) => [n, RECETTES[n]])), RECETTES)));
    if (horsLigne) fabriquer();
    const maintenant = o.maintenant || (() => (horsLigne ? m.contexte().currentTime : racine.performance.now() / 1000));
    const oiseaux = new Map(), memoire = {};
    let allume = false, horloge = 0, lieu = null, vide = -9, imite = -9, reponses = [], attentes = {};
    const joue = (nom, p) => allume && m.jouer(nom, Object.assign({ groupe: 0, vitesse: 0.96 + 0.08 * alea() }, p));
    const bientot = (cle, t, a, b) => { if (attentes[cle] === undefined) attentes[cle] = t + a * alea(); if (t < attentes[cle]) return false; attentes[cle] = t + a + (b - a) * alea(); return true; };
    const repertoire = (i) => { const k = Math.abs(i * 5 + 2); return [0, 4, 9].map((d) => NOMS[(k + d) % NOMS.length]); };

    /* un oiseau se racle la gorge puis sert son imitation ; rend le nom choisi (ou null s'il chante déjà) */
    function imiter(i, quoi, opt) {
      opt = opt || {};
      const t = maintenant(), c = oiseaux.get(i);
      if (c && t < c.fin) return null;
      let nom = IMITATIONS[quoi] && opt.force ? quoi : null;
      if (!nom) { const L = repertoire(i < 0 ? Math.floor(alea() * 13) : i).filter((n) => n !== memoire[i] && n !== memoire.dernier); nom = L[Math.floor(alea() * L.length)]; }
      memoire[i] = memoire.dernier = nom;
      const mal = !!opt.mal, notes = mal ? ratee(nom) : IMITATIONS[nom], pan = opt.pan || 0, d = opt.delai || 0, g = mal ? 0.5 : 0.85;
      oiseaux.set(i, { t0: t + d, fin: t + d + T_GORGE + notes[0], notes: notes[1], nom });
      imite = Math.max(imite, t + d + T_GORGE + notes[0]);
      joue('gorge', { gain: g * 0.8, pan, delai: d, priorite: 3, vitesse: mal ? 1.12 : 1 });
      joue(mal ? nom + '_mal' : nom, { gain: g, pan, delai: d + T_GORGE, priorite: 3, vitesse: 1, bus: mal ? 'moyen' : 'pres' });
      if (!mal && !opt.seul && alea() < 0.28) reponses.push({ t: t + T_GORGE + notes[0] + 0.5 + alea(), i: i + 1000, nom, pan: pan > 0 ? -0.6 : 0.6 });
      return nom;
    }
    const enveloppe = (i) => { const c = oiseaux.get(i); if (!c) return 0; const t = maintenant() - c.t0; if (t < 0) return 0; return enveloppeDe(t < T_GORGE ? GORGE : c.notes, t < T_GORGE ? t : t - T_GORGE); };
    const reste = (i) => { const c = oiseaux.get(i); return c ? Math.max(0, c.fin - maintenant()) : 0; };

    function entendre(nom, d) {
      d = d || {};
      const t = maintenant();
      if (nom === 'lieu') { if (d.nom !== lieu) { lieu = d.nom; m.taire && m.taire(); attentes = {}; reponses = []; oiseaux.clear(); vide = -9; imite = -9; vus = null; } return; }
      /* x : repère du verger (-85..85) ou du pré (-30..30) */
      const pan = borne((d.x || 0) / (lieu === 'pre' ? 30 : 60), -0.8, 0.8);
      if (nom === 'chant') { if (d.quoi === 'gazouillis') return joue('babil', { gain: 0.3, pan }); return imiter(d.i == null ? -1 : d.i, d.quoi); }
      if (nom === 'envol') {
        const n = d.n || 0; if (n < 1) return;
        if (n < 8) return joue('envolPetit', { gain: 0.45, pan });
        vide = t + 7.5; attentes = {};
        return joue('envolMasse', { gain: borne(0.6 + n / 250, 0.6, 1), priorite: 4, vitesse: 1 });
      }
      if (nom === 'survol') { joue('passageD', { gain: 0.7, priorite: 3, vitesse: 0.92 }); return joue('passageG', { gain: 0.6, priorite: 3, delai: 2.2, vitesse: 1.05 }); }
      if (nom === 'clap') return joue('clap', { gain: 0.55 });
      if (nom === 'pose') return joue('pose', { gain: 0.25, pan });
      if (nom === 'cerise') { joue('tk', { gain: 0.45, pan }); if (alea() < 0.5) joue('noyau', { gain: 0.35, pan, delai: 1.4 + alea() * 0.8 }); return; }
      if (nom === 'soir' || nom === 'coucher') return joue('dortoir', { gain: 0.55, bus: 'moyen', delai: nom === 'soir' ? 4.5 : 0, vitesse: 1, priorite: 2 });
    }

    /* huit fois par seconde : ce que les lieux ne disent pas (oiseaux posés, vagues, disputes, nuée qui passe) */
    let vus = null, dernierPassage = -99, avant = null;
    function battre() {
      if (!allume) return;
      const t = maintenant();
      if (MU.lieu && MU.lieu !== lieu) entendre('lieu', { nom: MU.lieu });
      reponses = reponses.filter((r) => { if (t < r.t) return true; imiter(r.i, r.nom, { force: true, mal: true, pan: r.pan }); return false; });
      const sourd = t < imite ? 0.35 : 1;      /* on baisse la voix pendant qu'un imitateur se produit */
      if (lieu === 'verger' || lieu === 'pre') {
        const E = MU.lieux && MU.lieux[lieu] && MU.lieux[lieu].etat ? MU.lieux[lieu].etat() : null, M = E && E.M;
        const B = !M ? [] : lieu === 'pre' ? M.oiseaux : M.arbre.oiseaux.concat(M.branche.oiseaux);
        let poses = 0, vol = 0, dispute = 0, bec = 0;
        for (const b of B) { const s = b.etat; if (s === 'perche' || s === 'sol') { poses++; if (b.geste === 'dispute') dispute++; if (b.geste === 'picore') bec++; } else if (s === 'vol') vol++; }
        if (vus) { if (dispute > vus.dispute && bientot('dispute', t, 0.9, 1.2)) joue('dispute', { gain: 0.4 * sourd, pan: alea() - 0.5 }); if (lieu === 'pre' && vol >= vus.vol + 4) joue('vague', { gain: 0.45 * sourd, pan: alea() - 0.5 }); }
        vus = { dispute, vol };
        if (t < vide) return;                  /* l'arbre vide : silence */
        const foule = Math.min(1, poses / (lieu === 'pre' ? 90 : 45));
        if (poses > 0 && bientot('babil', t, 0.35 + 1.6 * (1 - foule), 0.8 + 2.6 * (1 - foule))) joue('babil', { gain: (lieu === 'pre' ? 0.14 : 0.3) * (0.35 + 0.65 * foule) * sourd, pan: alea() * 1.4 - 0.7, bus: alea() < 0.5 ? 'moyen' : 'pres' });
        if (lieu === 'verger') {
          if (bientot('criquet', t, 2.5, 6)) joue('criquet', { gain: 0.16 * sourd, pan: alea() * 1.6 - 0.8, bus: 'moyen' });
          if (bientot('feuilles', t, 4, 11)) joue('feuilles', { gain: 0.35 * sourd, pan: alea() * 1.4 - 0.7 });
        } else {
          if (bec > 0 && bientot('bec', t, 0.12, 0.5)) joue('bec', { gain: 0.28 * sourd, pan: alea() * 1.4 - 0.7 });
          if (bientot('appel', t, 0.8, 2.6)) joue('appel', { gain: 0.2 * sourd, pan: alea() * 1.6 - 0.8, bus: 'moyen' });
        }
        return;
      }
      /* marais et plage : le souffle quand la nuée approche ou balaie l'écran, jamais deux d'affilée */
      const N = MU.nuee && MU.nuee(), cam = MU.camera;
      if (!N || !N.n || !cam) return;
      const e = cam.matrixWorld.elements; let pres = 0, cote = 0, n = 0;
      for (let k = 0; k < N.n; k += 23) if (!N.rest[k]) { const x = N.x[k] - e[12], y = N.y[k] - e[13], z = N.z[k] - e[14], r2 = x * x + y * y + z * z, w = 1 / (1 + r2 * 0.00022); pres += w; cote += w * (x * e[0] + y * e[1] + z * e[2]) / Math.sqrt(r2 + 1); n++; }
      if (!n) return;
      pres /= n; cote /= pres * n || 1;
      if (avant && t - dernierPassage > 5) {
        const balaie = Math.abs(cote - avant.cote) > 0.025, approche = pres > avant.pres * 1.012;
        if ((balaie || approche) && pres > 0.1) { dernierPassage = t; joue(cote > avant.cote ? 'passageD' : 'passageG', { gain: borne(0.1 + pres * 0.8, 0.2, 0.65) * sourd, vitesse: 0.9 + 0.2 * alea() }); }
      }
      avant = { pres, cote };
      if (bientot('appel', t, 0.9, 3)) joue('appel', { gain: 0.1 * sourd, pan: borne(cote * 1.5 + alea() - 0.5, -1, 1), bus: 'loin', vitesse: N.sea ? 1.35 : 1 });
    }

    function activer(oui) {
      allume = m.allumer(oui !== false);
      if (allume) fabriquer();
      if (allume && !horsLigne && !horloge) horloge = racine.setInterval(battre, 125);
      if (!allume && horloge) { racine.clearInterval(horloge); horloge = 0; }
      return allume;
    }
    return { moteur: m, get pret() { return fabriquer(); }, activer, basculer: () => activer(!allume), get actif() { return allume; }, entendre, battre, imiter, enveloppe, reste, duree, repertoire, mesures: () => m.mesures() };
  }

  const S = creer() || { activer: () => false, basculer: () => false, actif: false, imiter: () => null, enveloppe: () => 0, reste: () => 0, duree, mesures: () => null };
  Object.assign(S, { creer, recettes: RECETTES, imitations: IMITATIONS, NOMS, GORGE, T_GORGE });
  MU.sons = S;
  if (S.entendre && MU.ecouter) for (const n of ['lieu', 'envol', 'chant', 'pose', 'clap', 'cerise', 'soir', 'coucher', 'survol']) MU.ecouter(n, (d) => S.entendre(n, d));
})(typeof window !== 'undefined' ? window : globalThis);

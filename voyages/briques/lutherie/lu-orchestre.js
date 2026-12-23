/* L’Orchestre impossible · l’orchestre : quatre chaises et un petit concert écrit.
   On enregistre des GESTES (événements JSON datés), jamais du son. Les boucles sont calculées à partir d'une seule
   origine sur l'horloge audio : te = début + tour × durée + t, sans cumul, donc sans dérive.
   Aucune dépendance à l'écran : essais-orchestre.mjs le fait tourner sous Node avec une horloge fabriquée. */
'use strict';
(function () {
  const W = typeof window !== 'undefined' ? window : globalThis;
  const LU = W.LU = W.LU || {}; LU.instruments = LU.instruments || [];
  const CLE = 'voyages.lutherie.chaises', MAXI_EVTS = 4000, MAXI_DUREE = 180, AVANCE = 0.06, RETARD = 0.8; /* le son est daté à l'avance ; un à-coup du dessin ne fait pas sauter de note */
  const copie = (o) => o == null ? o : JSON.parse(JSON.stringify(o));

  function creer(o) {
    o = o || {};
    /* o.horloge() → s ; o.jouer(id, evt) → false si l'instrument n'est pas encore prêt ; o.etat(id) ; o.poser(id, etat) */
    const horloge = o.horloge || (() => (LU.son && LU.son.maintenant ? LU.son.maintenant() : performance.now() / 1000));
    const stock = o.stock !== undefined ? o.stock : (W.localStorage || null);
    const neuve = () => ({ etat: 'vide', id: null, evts: [], duree: 0, init: null, t0: 0, debut: 0, tour: 0, k: 0 });
    let chaises = [neuve(), neuve(), neuve(), neuve()], sauvees = null, concert = null;
    const suivis = new Set();
    const prevenir = () => suivis.forEach((f) => f());
    const chaise = (n) => chaises[n - 1];
    const lacher = (c, n, quand) => { if (c.id) o.jouer(c.id, { type: 'relacher', chaise: n, quand: quand || horloge() }); };

    function sauver() {
      if (!stock || concert) return;
      try {
        stock.setItem(CLE, JSON.stringify({ v: 1, chaises: chaises.map((c) => (c.etat === 'joue' || c.etat === 'tue') ? { id: c.id, duree: c.duree, init: c.init, evts: c.evts } : null) }));
      } catch (e) { /* plus de place : la séance continue, seule la mémoire manque */ }
    }
    function charger() {
      try {
        const d = stock && JSON.parse(stock.getItem(CLE) || 'null');
        if (d && d.v === 1) d.chaises.forEach((s, i) => {
          if (s && typeof s.id === 'string' && Array.isArray(s.evts) && s.duree > 0) chaises[i] = Object.assign(neuve(), s, { etat: 'tue' });
        });
      } catch (e) { /* sauvegarde illisible : chaises vides */ }
    }

    /* remet le curseur d'une boucle qui tourne à l'instant présent */
    function caler(c, maintenant) {
      const phase = Math.max(0, maintenant - c.debut);
      c.tour = Math.floor(phase / c.duree);
      const t = phase - c.tour * c.duree;
      c.k = 0; while (c.k < c.evts.length && c.evts[c.k].t < t - 1e-4) c.k++;
    }
    function lancer(c, n) {
      c.etat = 'joue'; c.debut = horloge() + 0.03; c.tour = 0; c.k = 0;
      if (c.init != null && o.poser) o.poser(c.id, c.init);
    }
    function clore(n) {
      const c = chaise(n);
      if (c.etat === 'arme') { chaises[n - 1] = neuve(); return; }
      if (c.etat !== 'enregistre') return;
      const t = Math.max(0.6, Math.min(MAXI_DUREE, horloge() - c.t0));
      if (!c.evts.length) { chaises[n - 1] = neuve(); return; }
      c.duree = t; c.evts.push({ t: Math.max(c.evts[c.evts.length - 1].t, t - 0.002), e: { type: 'relacher' } });
      lacher({ id: c.id }, 0); /* les notes encore tenues au direct ne traînent pas sur la boucle */
      lancer(c, n);
    }
    function enregistrer(n, id) {
      if (!id) return false;
      /* pendant le concert on prend une chaise libre sans l'interrompre ; en reprendre une occupée l'arrête */
      if (concert && chaise(n).etat !== 'vide') arreterConcert();
      chaises.forEach((c, i) => { if (i !== n - 1 && (c.etat === 'arme' || c.etat === 'enregistre')) clore(i + 1); });
      const avant = chaise(n); if (avant.etat === 'joue') lacher(avant, n);
      chaises[n - 1] = Object.assign(neuve(), { etat: 'arme', id, init: o.etat ? copie(o.etat(id)) : null, mienne: !!concert });
      prevenir(); return true;
    }
    /* tout geste du direct passe ici (ctx.noter) */
    function noter(id, evt) {
      if (!evt || evt.chaise || evt.type === 'note' || evt.type === 'relacher') return;
      for (const c of chaises) {
        if (c.id !== id || (c.etat !== 'arme' && c.etat !== 'enregistre')) continue;
        const h = horloge();
        if (c.etat === 'arme') { c.etat = 'enregistre'; c.t0 = h; prevenir(); }
        const e = copie(evt); delete e.quand; delete e.chaise;
        c.evts.push({ t: Math.round((h - c.t0) * 10000) / 10000, e });
        if (c.evts.length >= MAXI_EVTS || h - c.t0 >= MAXI_DUREE) { clore(chaises.indexOf(c) + 1); sauver(); prevenir(); }
      }
    }
    function rejouer(n) {
      const c = chaise(n);
      if (c.etat === 'enregistre' || c.etat === 'arme') clore(n);
      else if (c.etat === 'tue') {
        /* on reprend en phase avec ce qu'elle aurait joué ; après un chargement, depuis le début */
        if (!c.debut) lancer(c, n); else { c.etat = 'joue'; caler(c, horloge()); }
      }
      sauver(); prevenir();
    }
    function taire(n) {
      const c = chaise(n);
      if (c.etat === 'joue') { c.etat = 'tue'; lacher(c, n); prevenir(); }
      else if (c.etat === 'enregistre' || c.etat === 'arme') { clore(n); taire(n); }
    }
    let annulable = null;
    function vider(n) {
      const c = chaise(n); if (c.etat === 'joue') lacher(c, n);
      annulable = c.evts.length && c.duree ? { n, c } : null;
      chaises[n - 1] = neuve(); sauver(); prevenir();
    }
    function annulerVider() {
      if (!annulable || chaise(annulable.n).etat !== 'vide') return false;
      chaises[annulable.n - 1] = Object.assign(annulable.c, { etat: 'tue', debut: 0 }); annulable = null; sauver(); prevenir(); return true;
    }
    /* un seul bouton par chaise : vide → armée → (premier geste) enregistre → joue ↔ se tait */
    function toucher(n, id) {
      const c = chaise(n);
      if (c.etat === 'vide') return enregistrer(n, id) ? 'arme' : 'sans-instrument';
      if (c.etat === 'arme') { chaises[n - 1] = neuve(); prevenir(); return 'vide'; }
      if (c.etat === 'enregistre') { clore(n); sauver(); prevenir(); return chaise(n).etat; }
      if (c.etat === 'joue') { taire(n); return 'tue'; }
      rejouer(n); return 'joue';
    }

    let dernier = null;
    function pas() {
      const h = horloge(), limite = h + AVANCE;
      /* le contexte audio a été recréé : son horloge repart de zéro, on décale les origines pour garder la phase */
      if (dernier != null && h < dernier - 0.5) {
        const saut = dernier - h;
        for (const c of chaises) { c.debut -= saut; c.t0 -= saut; }
        if (concert) { concert.debut -= saut; concert.fin -= saut; }
      }
      dernier = h;
      if (concert && h > concert.fin) { arreterConcert(); return; }
      for (let i = 0; i < 4; i++) {
        const c = chaises[i];
        if (c.etat === 'enregistre' && h - c.t0 >= MAXI_DUREE) { clore(i + 1); sauver(); prevenir(); continue; }
        if (c.etat !== 'joue' || !(c.duree > 0) || !c.evts.length) continue;
        /* après une longue absence on ne rattrape pas : on se recale */
        if (h - (c.debut + c.tour * c.duree) > 2 * c.duree + RETARD) { lacher(c, i + 1); caler(c, h); }
        for (let garde = 0; garde < 500; garde++) {
          if (c.k >= c.evts.length) { c.tour++; c.k = 0; if (c.une) { c.etat = 'tue'; break; } }
          const x = c.evts[c.k], te = c.debut + c.tour * c.duree + x.t;
          if (te > limite) break;
          c.k++;
          if (te < h - RETARD && x.e.type !== 'relacher') continue;
          const e = Object.assign({}, x.e, { chaise: i + 1, quand: te });
          if (o.jouer(c.id, e) === false) break;
        }
      }
    }

    /* ── le petit concert : trois chaises écrites, la quatrième reste pour toi ── */
    function jouerConcert(partition) {
      partition = partition || concertEcrit(o.instruments ? o.instruments() : LU.instruments.map((d) => d.id));
      if (!partition) return false;
      if (concert) arreterConcert();
      chaises.forEach((c, i) => { if (c.etat === 'arme' || c.etat === 'enregistre') clore(i + 1); });
      chaises.forEach((c, i) => { if (c.etat === 'joue') lacher(c, i + 1); });
      sauver();
      sauvees = chaises;
      const h = horloge() + 0.6;
      chaises = [0, 1, 2, 3].map((i) => {
        const p = partition.parties[i];
        return p ? Object.assign(neuve(), { etat: 'joue', id: p.id, evts: p.evts, duree: partition.duree, debut: h, une: true }) : neuve();
      });
      concert = { debut: h, fin: h + partition.duree + 0.5, vues: partition.vues || [], duree: partition.duree };
      prevenir(); return true;
    }
    function arreterConcert() {
      if (!concert) return;
      chaises.forEach((c, i) => { if (c.mienne && (c.etat === 'arme' || c.etat === 'enregistre')) { concert.fin = Infinity; clore(i + 1); } });
      chaises.forEach((c, i) => { if (c.id && !c.mienne) lacher(c, i + 1); });
      const miennes = chaises.map((c, i) => [c, i]).filter(([c]) => c.mienne && c.duree > 0);
      chaises = sauvees.map((c) => { if (c.etat === 'joue') c.etat = 'tue'; return c; });
      /* ce que tu as joué pendant le concert reste : à sa place si elle était libre, sinon dans une autre chaise libre */
      for (const [c, i] of miennes) {
        const j = chaises[i].etat === 'vide' ? i : chaises.findIndex((q) => q.etat === 'vide');
        chaises[j < 0 ? i : j] = Object.assign(c, { mienne: false });
      }
      sauvees = null; concert = null; sauver(); prevenir();
    }
    function toutTaire() {
      arreterConcert();
      for (let n = 1; n <= 4; n++) { if (chaise(n).etat === 'enregistre' || chaise(n).etat === 'arme') { clore(n); sauver(); } taire(n); }
      prevenir();
    }

    /* on quitte l'instrument : une chaise armée se libère, une chaise qui retenait referme sa boucle et la joue */
    function quitte(id) {
      chaises.forEach((c, i) => { if (c.id === id && (c.etat === 'arme' || c.etat === 'enregistre')) { clore(i + 1); sauver(); } });
      prevenir();
    }

    charger();
    const API = {
      quitte,
      enregistrer, rejouer, taire, vider, annulerVider, toucher, noter, pas, toutTaire, jouerConcert, arreterConcert, sauver,
      get chaises() { return chaises; },
      get concert() { return concert; },
      /* avancement d'une chaise, 0..1 (pour l'anneau) */
      phase(n) {
        const c = chaise(n), h = horloge();
        if (c.etat === 'joue' && c.duree) { const p = (h - c.debut) / c.duree; return p < 0 ? 0 : p - Math.floor(p); }
        return 0;
      },
      dureeEnCours(n) { const c = chaise(n); return c.etat === 'enregistre' ? horloge() - c.t0 : c.duree; },
      vues(f) { suivis.add(f); return () => suivis.delete(f); }
    };
    return API;
  }

  /* ── la partition ── une petite pièce en 16 mesures à 76 à la minute, écrite en degrés de la gamme commune
     (juste quelle que soit la tonique). [temps (en pulsations), degré, durée (pulsations), force] */
  const MELODIE = [
    [16, 4, 1.5, .55], [17.5, 5, .5, .4], [18, 4, 1, .5], [19, 2, 1, .45], [20, 3, 2.5, .55], [23, 2, 1, .35],
    [24, 4, 1, .55], [25, 5, 1, .6], [26, 7, 1.5, .7], [27.5, 5, .5, .45], [28, 4, 3, .55],
    [32, 7, 1.5, .7], [33.5, 8, .5, .55], [34, 7, 1, .65], [35, 5, 1, .55], [36, 6, 2.5, .65], [39, 5, 1, .45],
    [40, 4, 1, .55], [41, 2, 1, .5], [42, 3, 1, .55], [43, 1, 1, .45], [44, 2, 4, .55],
    [48, 4, 1.5, .5], [49.5, 5, .5, .4], [50, 4, 1, .45], [51, 2, 1, .4], [52, 1, 2, .45], [54, -1, 2, .4], [56, 0, 6, .5]
  ];
  const NAPPE = [ /* accords tenus : deux voix */
    [0, 0, 7, .35], [2, 4, 5, .3], [8, -2, 7, .35], [10, 2, 5, .3], [16, 0, 7, .3], [16.2, 2, 7, .25], [24, -2, 7, .3], [24.2, 4, 7, .25],
    [32, 3, 7, .35], [32.2, 5, 7, .3], [40, 1, 3.5, .3], [44, 4, 3.5, .3], [48, 0, 7, .35], [48.2, 4, 7, .25], [56, 0, 7, .3], [56.4, 2, 7, .25], [56.8, 4, 7, .25]
  ];
  const BASSE = [ /* pas plus bas que la tonique d'une octave sous le milieu : un petit haut-parleur doit l'entendre */
    [8, -5, 3, .45], [12, -2, 3, .4], [16, -5, 2, .45], [18, -2, 2, .35], [20, -3, 4, .4], [24, -5, 2, .45], [26, -3, 2, .35], [28, -2, 4, .4],
    [32, -2, 2, .5], [34, -1, 2, .4], [36, -1, 4, .45], [40, -4, 2, .45], [42, -3, 2, .4], [44, -2, 4, .45],
    [48, -5, 2, .45], [50, -3, 2, .35], [52, -4, 4, .4], [56, -5, 6, .45]
  ];
  function concertEcrit(ids) {
    const a = ids.includes('arche'), v = ids.includes('verres');
    if (!a && !v) return null;
    const B = 60 / 76, partie = (id, notes, decale) => ({ id, evts: notes.map(([t, degre, d, force]) => ({ t: (t + decale) * B, e: { type: 'note', degre, force, duree: d * B } })).sort((x, y) => x.t - y.t) });
    const chant = a ? 'arche' : 'verres', fond = v ? 'verres' : 'arche';
    return {
      duree: 64 * B,
      parties: [partie(chant, MELODIE, 0), partie(fond, NAPPE, 0), partie(chant, BASSE, 0)],
      vues: v && a ? [{ t: 0, id: fond }, { t: 14 * B, id: chant }, { t: 31.5 * B, id: fond }, { t: 39.5 * B, id: chant }] : [{ t: 0, id: chant }]
    };
  }

  LU.creerOrchestre = creer;
  LU.concertEcrit = concertEcrit;
})();

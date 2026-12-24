/* L’Orchestre impossible · l’orchestre : quatre chaises, et les musiciens du petit concert (partitions : lu-partition.js).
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
    /* o.joueur() → quelqu'un a les doigts dessus ; o.place(id, prise) et o.finConcert(fini) : prévenus pendant le petit concert
       o.horloge() → s ; o.jouer(id, evt) → false si l'instrument n'est pas encore prêt ; o.etat(id) ; o.poser(id, etat) */
    const horloge = o.horloge || (() => (LU.son && LU.son.maintenant ? LU.son.maintenant() : performance.now() / 1000));
    const stock = o.stock !== undefined ? o.stock : (W.localStorage || null);
    const neuve = () => ({ etat: 'vide', id: null, evts: [], duree: 0, init: null, t0: 0, debut: 0, tour: 0, k: 0 });
    let chaises = [neuve(), neuve(), neuve(), neuve()], concert = null;
    const suivis = new Set();
    const prevenir = () => suivis.forEach((f) => f());
    const chaise = (n) => chaises[n - 1];
    const lacher = (c, n, quand) => { if (c.id) o.jouer(c.id, { type: 'relacher', chaise: n, quand: quand || horloge() }); };

    function sauver() {
      if (!stock) return;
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
      chaises.forEach((c, i) => { if (i !== n - 1 && (c.etat === 'arme' || c.etat === 'enregistre')) clore(i + 1); });
      const avant = chaise(n); if (avant.etat === 'joue') lacher(avant, n);
      chaises[n - 1] = Object.assign(neuve(), { etat: 'arme', id, init: o.etat ? copie(o.etat(id)) : null });
      prevenir(); return true;
    }
    /* tout geste du direct passe ici (ctx.noter) */
    function noter(id, evt) {
      if (!evt || evt.chaise || evt.type === 'note' || evt.type === 'relacher') return;
      prendrePlace(id, horloge());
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

    let dernier = null, avance = AVANCE;
    function pas() {
      const h = horloge(), limite = h + avance;
      /* le contexte audio a été recréé : son horloge repart de zéro, on décale les origines pour garder la phase */
      if (dernier != null && h < dernier - 0.5) {
        const saut = dernier - h;
        for (const c of chaises) { c.debut -= saut; c.t0 -= saut; }
        if (concert) { concert.debut -= saut; concert.fin -= saut; for (const m of concert.musiciens) m.vu -= saut; }
      }
      dernier = h;
      if (concert) pasConcert(h);
      for (let i = 0; i < 4; i++) {
        const c = chaises[i];
        if (c.etat === 'enregistre' && h - c.t0 >= MAXI_DUREE) { clore(i + 1); sauver(); prevenir(); continue; }
        if (c.etat !== 'joue' || !(c.duree > 0) || !c.evts.length) continue;
        /* après une longue absence on ne rattrape pas : on se recale */
        if (h - (c.debut + c.tour * c.duree) > 2 * c.duree + RETARD) { lacher(c, i + 1); caler(c, h); }
        for (let garde = 0; garde < 500; garde++) {
          if (c.k >= c.evts.length) { c.tour++; c.k = 0; }
          const x = c.evts[c.k], te = c.debut + c.tour * c.duree + x.t;
          if (te > limite) break;
          c.k++;
          if (te < h - RETARD && x.e.type !== 'relacher') continue;
          const e = Object.assign({}, x.e, { chaise: i + 1, quand: te });
          if (o.jouer(c.id, e) === false) break;
        }
      }
    }

    /* ── le petit concert ── des musiciens à part, tous sur le « siège » n° 5 de leur instrument : tes quatre chaises restent à toi.
       Tu joues d'un instrument qui est dans la pièce ? Son musicien te laisse la place, et la reprend si tu t'arrêtes. */
    const SIEGE = 5, REPRISE = 7;
    const silenceM = (m) => o.jouer(m.id, { type: 'relacher', chaise: SIEGE, quand: horloge() });
    function jouerConcert(p) {
      p = p || LU.partition('bal', o.instruments ? o.instruments() : LU.instruments.map((d) => d.id));
      if (!p) return false;
      arreterConcert();
      for (let n = 1; n <= 4; n++) taire(n);
      sauver();
      const h = horloge() + 0.6;
      concert = {
        titre: p.titre, debut: h, fin: h + p.duree, duree: p.duree, vues: p.vues || [],
        musiciens: p.musiciens.map((m) => ({ id: m.id, evts: m.evts, k: 0, absent: false, vu: 0, de: m.evts[0].t, a: m.evts[m.evts.length - 1].t }))
      };
      prevenir(); return true;
    }
    function pasConcert(h) {
      const c = concert;
      if (h > c.fin) { arreterConcert(true); return; }
      for (const m of c.musiciens) {
        if (m.absent && h - m.vu > REPRISE) { m.absent = false; if (o.place) o.place(m.id, false); prevenir(); }
        while (m.k < m.evts.length) {
          const x = m.evts[m.k], te = c.debut + x.t;
          if (te > h + avance) break;
          if (m.absent || te < h - RETARD) { m.k++; continue; }
          if (o.jouer(m.id, Object.assign({}, x.e, { chaise: SIEGE, quand: te })) === false) break;
          m.k++;
        }
      }
    }
    function prendrePlace(id, h) {
      if (!concert || (o.joueur && !o.joueur())) return; /* un carillon que le courant d'air fait tinter ne prend la place de personne */
      const m = concert.musiciens.find((q) => q.id === id); if (!m) return;
      m.vu = h; if (m.absent) return;
      m.absent = true; silenceM(m); if (o.place) o.place(id, true); prevenir();
    }
    function arreterConcert(fini) {
      if (!concert) return;
      const c = concert; concert = null;
      if (!fini) c.musiciens.forEach(silenceM);
      if (o.finConcert) o.finConcert(!!fini, c);
      prevenir();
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
      /** avant un travail qui retient la page (ouvrir un instrument) : les boucles écrivent plus loin d'avance, le son datant de l'heure exacte ne bronche pas */
      prevoir(s) { avance = Math.max(AVANCE, s || 0); if (s) pas(); },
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

  LU.creerOrchestre = creer;
})();

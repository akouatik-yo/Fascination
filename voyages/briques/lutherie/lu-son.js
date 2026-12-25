/* La Lutherie impossible — lu-son.js : LU.son (la conduite du son) et LU.gamme (tonique et gamme communes).
 * Voir CONTRAT.md, § 1 et « Ajouts ». Le calcul vit dans lu-processeur.js, sur le fil audio (AudioWorklet chargé par Blob) ;
 * ouvert en file://, Chrome refuse le Blob mais accepte une adresse data: ; repli : ScriptProcessor, même moteur. Le dessin ne dicte jamais le temps : tout ordre peut porter `quand` (horloge audio). */
(function (g) {
  'use strict';
  const LU = g.LU = g.LU || {}, borne = (x, a, b) => (x < a ? a : x > b ? b : x);

  /* ——————————————— la gamme ——————————————— */
  const NOMS = {
    pentatonique: { nom: 'Pentatonique', pas: [0, 2, 4, 7, 9] }, majeure: { nom: 'Majeure', pas: [0, 2, 4, 5, 7, 9, 11] }, mineure: { nom: 'Mineure', pas: [0, 2, 3, 5, 7, 8, 10] },
    pentamineure: { nom: 'Pentatonique mineure', pas: [0, 3, 5, 7, 10] }, dorienne: { nom: 'Dorienne', pas: [0, 2, 3, 5, 7, 9, 10] }, hirajoshi: { nom: 'Hirajōshi', pas: [0, 2, 3, 7, 8] },
    tons: { nom: 'Par tons', pas: [0, 2, 4, 6, 8, 10] }, chromatique: { nom: 'Chromatique', pas: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  };
  const NOTES = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'], abonnes = new Set();
  const midi = (f) => 69 + 12 * Math.log2(f / 440), hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const G = LU.gamme = {
    tonique: 2, nom: 'pentatonique', libre: false, NOMS, NOTES, hz, midi,
    regler(r) { if (r.tonique != null) G.tonique = ((Math.round(r.tonique) % 12) + 12) % 12; if (r.nom && NOMS[r.nom]) G.nom = r.nom; if (r.libre != null) G.libre = !!r.libre; for (const f of abonnes) try { f(G); } catch (e) { console.error(e); } return G; },
    surChangement(f) { abonnes.add(f); return () => abonnes.delete(f); },
    /** degré → Hz ; 0 = la tonique entre do3 et si3 (147 Hz en ré) */
    degre(n) { const p = NOMS[G.nom].pas, L = p.length; n = Math.round(n); const o = Math.floor(n / L); return hz(48 + G.tonique + 12 * o + p[n - o * L]); },
    /** le degré le plus proche d'une fréquence */
    rang(f) { const p = NOMS[G.nom].pas, L = p.length, m = midi(Math.max(8, f)) - 48 - G.tonique, o = Math.floor(m / 12); let b = 0, e = 99; for (let k = -1; k <= L; k++) { const q = (k + L) % L, d = Math.abs(p[q] + 12 * (k < 0 ? -1 : k >= L ? 1 : 0) - (m - 12 * o)); if (d < e) { e = d; b = k + o * L; } } return b; },
    juste(f) { return G.libre ? f : G.degre(G.rang(f)); },
    /** attire f vers la note juste sans l'y coller : 0 = libre, 1 = juste ; glisser reste possible */
    aimant(f, force) { if (G.libre) return f; const j = G.degre(G.rang(f)), k = borne(force == null ? 0.8 : force, 0, 1); return f * Math.pow(j / f, k); },
    /** nb notes d'un accord ouvert et doux bâti sur la tonique (fondamentale, quinte, octave, tierce, …), prises dans la gamme */
    accord(nb, octave) { const dem = [0, 7, 12, 16, 19, 24, 26, 31], o = 12 * (octave || 0), r = []; for (let i = 0; i < nb; i++) r.push(G.degre(G.rang(hz(48 + G.tonique + o + dem[i % 8] + 12 * Math.floor(i / 8) * 2)))); return r; },
    nomDe(f) { const m = Math.round(midi(f)); return NOTES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); },
  };

  /* ——————————————— le contexte ——————————————— */
  let ctx = null, noeud = null, port = null, moteur = null, mode = 'aucun', pret = false, naissance = 0, latence = 0, id = 0, volume = 1, sortie = null, muetJusque = 0;
  const vues = new Map(), attente = [], impacts = new Set(), journal = [];
  let lot = null, reglees = null, photo = { crete: 0, actives: 0, plein: 0, volees: 0, limite: 1 }, charge = 0, maxVoix = 28, allege = 0, sousCharge = 0, calme = 0, pieceEnCours = { nom: 'atelier', dose: 1 }, erreurs = 0, recreations = 0;
  const noter = (t) => { journal.push([Math.round(performance.now()), t]); if (journal.length > 40) journal.shift(); };

  function poster(m) {
    if (!ctx) return; if (!pret) { m.ne = performance.now(); attente.push(m); return; }
    if (moteur) { moteur.commande(m); return; }
    if (!lot) { lot = []; reglees = new Map(); queueMicrotask(vider); }
    // deux réglages immédiats de la même voix dans la même tâche n'en font qu'un
    if (m.c === 'regler' && m.t == null) { const a = reglees.get(m.id); if (a) { Object.assign(a.r, m.r); return; } m = { c: 'regler', id: m.id, r: Object.assign({}, m.r) }; reglees.set(m.id, m); } else if (m.id != null) reglees.delete(m.id);
    lot.push(m);
  }
  function vider() { const l = lot; lot = null; reglees = null; if (l && port) try { port.postMessage(l); } catch (e) { noter('envoi : ' + e.message); } }

  function recevoir(p) {
    if (p.erreur) { erreurs++; noter('moteur : ' + p.erreur); if (erreurs < 4) console.error('[LU.son]', p.erreur); return; }
    if (p.pret) return; if (p.charge != null) charge = p.charge;
    const vus = new Set(); for (const e of p.v) { const v = vues.get(e.id); if (!v) continue; vus.add(e.id); v.niveau = e.n; v.active = true; if (e.forme) v.forme = e.forme; if (e.bat != null) v.phaseBat = e.bat; if (e.aff) v.aff = e.aff; }
    for (const v of vues.values()) if (v.active && !vus.has(v.id)) { v.active = false; v.niveau = 0; if (v.forme) v.forme.fill(0); v.phaseBat = 0; }
    for (const i of p.impacts) for (const f of impacts) try { f(i); } catch (e) { console.error(e); }
    photo = p;
  }

  function brancher() {
    pret = true; const mt = performance.now(), l = attente.splice(0);
    envoyerTout(); for (const m of l) if (m.c !== 'attaque' || mt - m.ne < 700) { delete m.ne; poster(m); }
    noter('son prêt : ' + mode);
  }
  function envoyerTout() { const l = [{ c: 'volume', v: volume }, { c: 'max', n: maxVoix }, { c: 'piece', nom: pieceEnCours.nom, dose: pieceEnCours.dose }]; for (const v of vues.values()) l.push({ c: 'voix', id: v.id, modele: v.modele, r: Object.assign({}, v.r) }); if (moteur) moteur.commande(l); else port.postMessage(l); }

  async function monter(c) {
    if (c.audioWorklet && g.AudioWorkletNode && !LU.son.sansWorklet) {
      const src = LU.sourceProcesseur(); const essais = [() => URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), () => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(src)];
      for (const f of essais) {
        try {
          const u = f(); await Promise.race([c.audioWorklet.addModule(u), new Promise((_, r) => setTimeout(() => r(new Error('délai')), 4000))]); if (u.startsWith('blob:')) URL.revokeObjectURL(u); if (c !== ctx) return;
          noeud = new AudioWorkletNode(c, 'lu-moteur', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] }); port = noeud.port; port.onmessage = (e) => { if (c === ctx) recevoir(e.data); };
          noeud.onprocessorerror = () => { noter('processeur arrêté'); if (c === ctx) recreer(); }; noeud.connect(sortie); mode = 'worklet'; brancher(); return;
        } catch (e) { noter('worklet : ' + (e && e.message)); }
      }
    }
    if (c !== ctx) return;                                                // repli : même moteur, sur le fil de la page
    moteur = LU.moteur(c.sampleRate); let k = 0; noeud = c.createScriptProcessor(1024, 0, 2); const T = 1024 / c.sampleRate;
    noeud.onaudioprocess = (e) => { const a = performance.now(), o = e.outputBuffer; try { moteur.rendre(o.getChannelData(0), o.getChannelData(1), o.length, Math.round(e.playbackTime * c.sampleRate)); } catch (x) { recevoir({ erreur: String(x) }); } const d = (performance.now() - a) / 1000 / T; charge += (d - charge) * 0.05; if (++k % 2 === 0) recevoir(moteur.photo()); };
    noeud.connect(sortie); mode = 'scriptprocessor'; brancher();
  }
  function creer() {
    const A = g.AudioContext || g.webkitAudioContext; if (!A) return false;
    try { ctx = new A({ latencyHint: latence }); } catch (e) { try { ctx = new A(); } catch (e2) { return false; } }
    const c = ctx; pret = false; moteur = null; port = null; lot = null; naissance = performance.now(); sortie = c.createGain(); sortie.connect(c.destination);
    c.addEventListener('statechange', () => { if (c === ctx && c.state !== 'running' && c.state !== 'closed' && !document.hidden) setTimeout(() => { if (c === ctx && !document.hidden) c.resume().catch(() => {}); }, 80); });
    monter(c); return true;
  }
  function recreer() { if (recreations > 8) return; recreations++; trousAvant = 0; for (const x of vues.values()) for (const k of TENUS) if (x.r[k]) x.r[k] = 0; const v = ctx; try { if (noeud) noeud.disconnect(); } catch (e) { /* déjà */ } ctx = null; creer(); try { if (v.state !== 'closed') v.close().catch(() => {}); } catch (e) { /* déjà */ } if (ctx) ctx.resume().catch(() => {}); noter('contexte recréé'); }

  /* surveillance : trop chargé → moins de voix, puis une pièce plus sèche ; trous répétés → tampon plus long */
  let trousAvant = 0, tours = 0, avantT = -1, fige = 0;
  function tour() {
    if (ctx && !document.hidden) {                       // contexte fermé par le système, ou horloge arrêtée : on repart à neuf, voix comprises
      if (ctx.state === 'closed') { recreer(); return; }
      if (ctx.state === 'running' && ctx.currentTime === avantT) { if (++fige === 8) { fige = 0; noter('horloge figée'); recreer(); return; } } else fige = 0; avantT = ctx.currentTime;
    }
    if (!ctx || !pret || ctx.state !== 'running') { if (ctx) publier(); return; }
    let q = null; try { q = ctx.playbackStats; } catch (e) { /* absent */ } const tr = q && q.underrunDuration != null ? q.underrunDuration : 0, neuf = tr - trousAvant; trousAvant = tr;
    if (charge > 0.62 || neuf > 0.006) { sousCharge++; calme = 0; } else { calme++; if (sousCharge > 0 && calme % 8 === 0) sousCharge--; }
    if (sousCharge >= 6 && allege < 3) { allege++; sousCharge = 0; regime(); noter('allégé ' + allege); } else if (sousCharge >= 8 && latence < 0.08 && neuf > 0 && recreations < 2) { latence = Math.min(0.1, Math.max(0.022, latence * 2)); sousCharge = 0; recreer(); }
    if (calme > 120 && allege > 0) { allege--; calme = 0; regime(); }
    if (++tours % 2 === 0) publier();
  }
  function regime() { maxVoix = [28, 20, 14, 10][allege]; poster({ c: 'max', n: maxVoix }); poster({ c: 'piece', nom: allege > 1 ? 'sec' : pieceEnCours.nom, dose: pieceEnCours.dose }); }
  function publier() { g.VOYAGES_SON_MESURES = { etat: ctx ? ctx.state : 'aucun', mode, voix: photo.actives, voixPic: photo.plein, voixMax: maxVoix, volees: photo.volees, charge: Math.round(charge * 1000) / 1000, niveau: allege, latenceMs: ctx ? Math.round(1000 * ((ctx.baseLatency || 0) + (ctx.outputLatency || 0))) : 0, taux: ctx ? ctx.sampleRate : 0, retardMs: Math.round(trousAvant * 1000), creteDb: Math.round(200 * Math.log10(photo.crete + 1e-5)) / 10, recreations, erreurs, journal }; }
  let minuterie = 0;

  /* ——————————————— une voix ——————————————— */
  class Voix {
    constructor(modele, r) { this.id = ++id; this.modele = modele; this.r = Object.assign({}, r); this.niveau = 0; this.active = false; this.forme = modele === 'corde' ? new Float32Array(32) : null; this.phaseBat = 0; this.aff = null; }
    attaque(a) { a = a || {}; if (a.f != null) this.r.f = a.f; if (!ctx || performance.now() < muetJusque) return this; const r = Object.assign({}, a), m = { c: 'attaque', id: this.id, r }; if (r.quand != null) { m.t = r.quand; delete r.quand; } poster(m); return this; }
    regler(a) { const r = Object.assign({}, a), t = r.quand; delete r.quand; Object.assign(this.r, r); if (!ctx) return this; const m = { c: 'regler', id: this.id, r }; if (t != null) m.t = t; poster(m); return this; }
    lacher(d, quand) { for (const k of TENUS) if (this.r[k]) this.r[k] = 0; if (ctx) { const m = { c: 'lacher', id: this.id, d }; if (quand != null) m.t = quand; poster(m); } return this; }
    oublier() { vues.delete(this.id); if (ctx) poster({ c: 'oublier', id: this.id }); }
  }
  // réglages qui entretiennent un son : le silence général et le lâcher les remettent à zéro
  const TENUS = ['archet', 'vent', 'frotte', 'debit', 'souffle', 'chant', 'pression_air', 'roule', 'marche', 'lueur', 'jeu'];

  LU.son = {
    sansWorklet: false,
    modeles: ['corde', 'verre', 'eau', 'lame', 'cloche', 'tube', 'porcelaine', 'coquillage', 'peigne', 'galet', 'bille', 'formants', 'cuivre', 'meduse', 'sifflet', 'shepard', 'risset', 'fantome', 'battement', 'souffle'],
    /** au premier geste (dans l'écouteur du geste) ; sans effet ensuite, sinon relancer un contexte endormi */
    reveiller() { if (ctx && ctx.state === 'closed') recreer(); if (!ctx && !creer()) return false; if (ctx.state !== 'running') ctx.resume().catch(() => {}); if (!minuterie) minuterie = setInterval(tour, 250); return true; },
    get eveille() { return !!ctx && ctx.state === 'running' && pret; },
    contexte: () => ctx, maintenant: () => (ctx ? ctx.currentTime : performance.now() / 1000),
    /** tout s'éteint en 30 ms, les gestes tenus sont oubliés ; le geste suivant rejoue normalement */
    silence() { for (const v of vues.values()) for (const k of TENUS) if (v.r[k]) v.r[k] = 0; attente.length = 0; if (ctx) poster({ c: 'silence' }); },
    voix(modele, r) { const v = new Voix(modele, r); vues.set(v.id, v); if (ctx && pret) poster({ c: 'voix', id: v.id, modele, r: Object.assign({}, v.r) }); return v; },
    piece(nom, dose) { pieceEnCours = { nom: nom || pieceEnCours.nom, dose: dose == null ? pieceEnCours.dose : dose }; if (ctx) poster({ c: 'piece', nom: allege > 1 ? 'sec' : pieceEnCours.nom, dose: pieceEnCours.dose }); },
    volume(v) { if (v != null) { volume = borne(v, 0, 1.5); if (ctx) poster({ c: 'volume', v: volume }); } return volume; },
    niveau: () => (ctx && ctx.state === 'running' ? photo.crete : 0),
    surImpact(f) { impacts.add(f); return () => impacts.delete(f); },
    mesures: () => { publier(); return g.VOYAGES_SON_MESURES; },
    /** pour enregistrer le concert ou l'analyser : tout le son sort par ce nœud */
    sortie: () => sortie,
    /** choc calculé : vitesse d'impact (m/s), masse (g) → {force, durete} à donner à attaque() ; 2 m/s et 5 g = franc, 0,05 m/s = à peine */
    choc(v, masse) { const e = Math.max(0, v) * Math.pow((masse || 5) / 5, 0.6); return { force: borne(Math.pow(e / 2.4, 0.62), 0, 1), durete: borne(0.55 + 0.22 * Math.log2(1 + v), 0, 1) }; },
    // verre rempli (French, 1983) : (f0/f)² = 1 + k·niveau⁴, k = 2,2 → plein, environ dix demi-tons plus bas
    eau: { frequence: (f0, n) => { n = borne(n, 0, 1); return f0 / Math.sqrt(1 + 2.2 * n * n * n * n); }, niveau: (f0, f) => Math.pow(borne((f0 * f0 / (f * f) - 1) / 2.2, 0, 1), 0.25) },
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { LU.son.silence(); setTimeout(() => { if (document.hidden && ctx) ctx.suspend().catch(() => {}); }, 160); } else ctx.resume().catch(() => {}); });
    addEventListener('pagehide', () => { if (ctx) ctx.suspend().catch(() => {}); });
    addEventListener('pointerdown', () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }, true);
  }
})(typeof window !== 'undefined' ? window : globalThis);

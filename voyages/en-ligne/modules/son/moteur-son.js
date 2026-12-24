/* Voyages — briques/son · le moteur commun du son (Web Audio)
   Pourquoi : calculer chaque bruit en direct (filtres balayés, longue convolution, dix égaliseurs) demandait plus d'un cœur
   entier à une tablette ; le son grésillait puis se taisait. Ici tout est fabriqué D'AVANCE ; en direct, il ne reste que
   de la lecture : source → gain → panoramique → un des trois bus partagés.

   const m = MOTEUR_SON.page({ latence, voix, reverb })     // UN moteur, donc un contexte, par page (les options du premier appel comptent)
   m.fabriquer({ eclat: { duree: 1.6, variantes: 4, faire(c, sortie, i, o) { … nœuds ordinaires, hors ligne … } } }) → promesse
        recette : duree (s), variantes, canaux (1 ou 2), taux (Hz), boucle (fondu en s : la jonction est raccordée), faire(…) ou
        calcul(tableaux, taux, i, o) ; o = { blanc, rose, brun (tampons), alea() (graine fixe), bruit(…), ton(…) }
   m.jouer(nom, { gain, pan, bus: 'pres'|'moyen'|'loin', delai, vitesse, vitesseFin, duree, attaque, chute, boucle, groupe, priorite }) → bool
   m.boucle(nom, { gain, pan, bus, vitesse }) → { regler({ gain, pan, vitesse }, tau), arreter(tau) }    // nappe continue
   m.allumer(on) → bool   m.volume(v)   m.reverb(reglages)   m.actif()   m.preparer(noms) → promesse   m.pret(nom)
   m.contexte()   m.entree(bus)   m.musique (nœud ; à relire dans m.surContexte(f), rappelé si le contexte est recréé)
   m.maintenant() → l'instant de départ juste, sans la gigue du tampon   m.mesures()   m.fermer()

   Surveillance : un retard audio allège (voix, puis réverbération), un arrêt relance, un blocage recrée le contexte.
   Mesures pour le journal d'essai : window.VOYAGES_SON_MESURES (voir NOTES.md). */
(function () {
  'use strict';
  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const TAUX = 48000, PAS_ENV = 0.05, AVANCE = 0.6;
  const graine = (n) => { let f = n >>> 0; return () => { f = (f + 0x6D2B79F5) | 0; let t = Math.imul(f ^ (f >>> 15), 1 | f); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const souffler = () => new Promise((f) => setTimeout(f, 0));

  // ───── les bruits de base, fabriqués une fois ─────
  let bruits = null;
  async function bruitsDeBase() {
    if (bruits) return bruits;
    const h = graine(4242), n = TAUX * 3, B = {};
    const mk = (f) => { const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: TAUX }); f(b.getChannelData(0)); return b; };
    B.blanc = mk((d) => { for (let i = 0; i < n; i++) d[i] = h() * 2 - 1; }); await souffler();
    B.rose = mk((d) => { let a = 0, b = 0, c = 0, e = 0, g = 0, k = 0, l = 0;      // Paul Kellet
      for (let i = 0; i < n; i++) { const w = h() * 2 - 1;
        a = 0.99886 * a + w * 0.0555179; b = 0.99332 * b + w * 0.0750759; c = 0.969 * c + w * 0.153852; e = 0.8665 * e + w * 0.3104856; g = 0.55 * g + w * 0.5329522; k = -0.7616 * k - w * 0.016898;
        d[i] = (a + b + c + e + g + k + l + w * 0.5362) * 0.11; l = w * 0.115926; } }); await souffler();
    B.brun = mk((d) => { let b = 0; for (let i = 0; i < n; i++) { b = (b + 0.03 * (h() * 2 - 1)) / 1.03; d[i] = b * 3.2; } }); await souffler();
    return (bruits = B);
  }

  // ───── fabrication : une recette → des tampons, avec leur enveloppe (pour savoir à tout instant qui s'entend le moins) ─────
  function outils(c, sortie, B, h) {
    const o = Object.assign({ alea: h, ra: (a, b) => a + (b - a) * h() }, B);
    // enveloppe courante des bruitages : montée droite, chute exponentielle
    const env = (g, t, dur, a, att) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
    o.bruit = (buf, t, dur, type, f0, f1, q, a, att, dest) => {
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; s.loop = true;
      f.type = type; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q || 0.7;
      env(g, t, dur, a, att || 0.002); s.connect(f).connect(g).connect(dest || sortie); s.start(t, h() * 2); s.stop(t + dur + 0.02); return { source: s, filtre: f, gain: g };
    };
    o.ton = (t, dur, type, f0, f1, a, att, dest) => {
      const s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1) s.frequency.exponentialRampToValueAtTime(f1, t + dur);
      env(g, t, dur, a, att || 0.004); s.connect(g).connect(dest || sortie); s.start(t); s.stop(t + dur + 0.02); return { source: s, gain: g };
    };
    o.lfo = (param, f, prof, t, dur, f1) => { const l = c.createOscillator(), g = c.createGain(); l.frequency.setValueAtTime(f, t); if (f1) l.frequency.linearRampToValueAtTime(f1, t + dur); g.gain.value = prof; l.connect(g).connect(param); l.start(t); l.stop(t + dur); };
    return o;
  }
  async function fabriquerUn(nom, r, i) {
    const B = await bruitsDeBase(), taux = r.taux || TAUX, canaux = r.canaux || 1, fondu = r.boucle || 0;
    let k = 7; for (const x of nom) k = (k * 31 + x.charCodeAt(0)) | 0;
    const h = graine(k + i * 7919), n = Math.round((r.duree + fondu) * taux);
    let b;
    if (r.calcul) { b = new AudioBuffer({ length: n, numberOfChannels: canaux, sampleRate: taux }); r.calcul(Array.from({ length: canaux }, (_, c) => b.getChannelData(c)), taux, i, { alea: h, ra: (x, y) => x + (y - x) * h() }); }
    else { const c = new OfflineAudioContext(canaux, n, taux); r.faire(c, c.destination, i, outils(c, c.destination, B, h)); b = await c.startRendering(); }
    if (fondu) {      // la fin se fond dans le début : aucune jonction audible
      const nf = Math.round(fondu * taux), nb = n - nf, b2 = new AudioBuffer({ length: nb, numberOfChannels: canaux, sampleRate: taux });
      for (let c = 0; c < canaux; c++) { const s = b.getChannelData(c), d = b2.getChannelData(c); d.set(s.subarray(0, nb)); for (let j = 0; j < nf; j++) { const x = (j / nf) * Math.PI / 2; d[j] = s[j] * Math.sin(x) + s[nb + j] * Math.cos(x); } }
      b = b2;
    } else for (let c = 0; c < canaux; c++) { const d = b.getChannelData(c), nf = Math.min(d.length, Math.round(0.006 * taux)); for (let j = 0; j < nf; j++) d[d.length - 1 - j] *= j / nf; }
    const p = Math.round(PAS_ENV * taux), env = new Float32Array(Math.ceil(b.length / p)); let crete = 0;
    for (let c = 0; c < canaux; c++) { const d = b.getChannelData(c); for (let e = 0; e < env.length; e++) { let z = 0; const a = e * p, f = Math.min(d.length, a + p); for (let j = a; j < f; j++) { const v = d[j]; z += v * v; if (v > crete) crete = v; else if (-v > crete) crete = -v; } env[e] = Math.max(env[e], Math.sqrt(z / Math.max(1, f - a))); } }
    if (!(crete < 1e3)) throw new Error('son « ' + nom + ' » : valeur impossible');
    const reste = new Float32Array(env.length); for (let e = env.length - 1, m = 0; e >= 0; e--) reste[e] = m = Math.max(m, env[e]);      // le plus fort de ce qui reste à entendre
    return { tampon: b, reste, crete };
  }

  // plafond : droit jusqu'à 0,7 puis courbé vers 0,88 (−1,1 dBFS) ; il ne sert que si le limiteur laisse passer une attaque
  const COURBE = (() => { const n = 2049, c = new Float32Array(n), s = 0.7, p = 0.88; for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a <= s ? a : s + (p - s) * Math.tanh((a - s) / (p - s))); } return c; })();
  const REVERB = { niveau: 0.5, duree: 0.45, clarte: 0.3, envois: { pres: 0.3, moyen: 0.5, loin: 0.7 }, echos: [], echoClarte: 1800 };
  const BUS = { pres: 0, moyen: 8500, loin: 4200 };      // l'air mange les aigus : un filtre par bus, pas par voix

  function creer(options) {
    const O = Object.assign({ latence: 0.1, voix: 20, voixMin: 6, reverb: null, volume: 0.8, contexte: null }, options || {});
    let R = Object.assign({}, REVERB, O.reverb || {});
    let c = null, g = null, on = false, vol = O.volume, fini = false, musiqueVue = false, latence = O.latence, niveau = 0;
    const sons = {}, recettes = {}, attente = [], voix = [], nappes = [], abonnes = [];
    const S = { jouees: 0, groupees: 0, volees: 0, refusees: 0, tardives: 0, pasPretes: 0, retards: 0, retardMs: 0, reprises: 0, recreations: 0, creteMaxDb: -120, creteDb: -120, voixPic: 0, journal: [] };
    const horsLigne = !!O.contexte;
    const noter = (quoi) => { S.journal.push([Math.round(performance.now()), quoi]); if (S.journal.length > 60) S.journal.shift(); };

    // ───── le graphe fixe : trois bus, une réverbération courte, un limiteur ─────
    function monter() {
      const A = window.AudioContext || window.webkitAudioContext; if (!A && !horsLigne) return false;
      if (horsLigne) c = O.contexte;
      else { try { c = new A({ latencyHint: latence }); } catch (e) { try { c = new A(); } catch (e2) { c = null; return false; } } }
      const gain = (v) => { const n = c.createGain(); n.gain.value = v; return n; };
      const passeBas = (f) => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = 0.5; return n; };
      g = { bus: {}, melange: gain(1), maitre: gain(0), musique: gain(1), somme: gain(0.8), lim: c.createDynamicsCompressor(), rattrapage: gain(1), plafond: c.createWaveShaper(), oreille: c.createAnalyser(), envoi: gain(1) };
      g.envoi.channelCount = 1; g.envoi.channelCountMode = 'explicit';
      for (const b in BUS) { const e = gain(1); let s = e; if (BUS[b]) { s = passeBas(BUS[b]); e.connect(s); } s.connect(g.melange); const v = gain(0); s.connect(v).connect(g.envoi); g.bus[b] = { entree: e, envoi: v }; }
      Object.assign(g.lim.threshold, { value: -9 }); g.lim.knee.value = 6; g.lim.ratio.value = 20; g.lim.attack.value = 0.002; g.lim.release.value = 0.18;
      g.rattrapage.gain.value = RATTRAPAGE;      // le navigateur ajoute un gain de compensation au compresseur : on le retire
      g.plafond.curve = COURBE; g.oreille.fftSize = 2048;
      g.melange.connect(g.maitre).connect(g.somme); g.musique.connect(g.somme);
      g.somme.connect(g.lim).connect(g.rattrapage).connect(g.plafond).connect(c.destination); if (!horsLigne) g.plafond.connect(g.oreille);
      salle();
      if (!horsLigne) { c.addEventListener('statechange', () => { if (vif() && c && c.state !== 'running') setTimeout(tour, 60); }); c.addEventListener('error', () => { noter('erreur du contexte'); recreer('erreur'); }); }
      for (const n of nappes) n._brancher();
      return true;
    }
    // réverbération : une diffusion très courte (peu coûteuse), précédée de retours francs (échos du lieu) faits de simples retards
    function salle() {
      const vieux = g.salle; if (vieux) { try { g.envoi.disconnect(); for (const n of vieux) n.disconnect(); } catch (e) { /* déjà débranché */ } g.salle = null; }
      const couper = niveau >= 3 || !(R.niveau > 0);
      for (const b in g.bus) g.bus[b].envoi.gain.value = couper ? 0 : R.envois[b] || 0;
      if (couper) return;
      const retour = c.createGain(); retour.gain.value = R.niveau; retour.connect(g.melange); const L = [retour]; let entree = retour;
      if (niveau < 2) {
        const h = graine(99), n = Math.round(R.duree * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate);
        for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((h() * 2 - 1) - lp) * R.clarte * (1 - 0.6 * t); d[i] = lp * Math.exp(-5 * t) * Math.min(1, i / 60); } }
        const v = c.createConvolver(); v.buffer = b; v.connect(retour); L.push(v); entree = v;
      }
      if (R.diffus !== false) g.envoi.connect(entree);
      if (R.echos.length) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = R.echoClarte; lp.connect(entree); L.push(lp);
        for (const [t, a] of R.echos) { const d = c.createDelay(4), x = c.createGain(); d.delayTime.value = t; x.gain.value = a; g.envoi.connect(d).connect(x).connect(lp); L.push(d, x); } }
      g.salle = L;
    }

    // ───── l'heure : currentTime avance par paquets (un tampon entier) ; on retient le plus grand écart à l'horloge, donc la tête de lecture ─────
    let ecA = -1e9, ecB = -1e9, ecT = 0;
    function maintenant() {
      if (horsLigne) return c.currentTime;
      const p = performance.now() / 1000, e = c.currentTime - p;
      if (p - ecT > 2) { ecB = ecA; ecA = e; ecT = p; } else if (e > ecA) ecA = e;
      return p + Math.max(ecA, Math.min(ecB, ecA + 0.5));
    }
    const latenceSortie = () => (horsLigne ? 0 : borne(Math.max(c.outputLatency || 0, c.baseLatency || 0), 0, 0.4));

    // ───── les voix ─────
    const plafondVoix = () => Math.max(O.voixMin, Math.round(O.voix * [1, 0.75, 0.6, 0.4][Math.min(3, niveau)]));
    // le plus fort de ce qu'il reste à entendre d'une voix à l'instant t
    const reste = (v, t) => { if (v.boucle) return v.niv * v.son.reste[0]; const e = Math.floor(Math.max(0, (t - v.t) * v.vitesse) / PAS_ENV); return e >= v.son.reste.length ? 0 : v.niv * v.son.reste[e]; };
    function retirer(v) { const i = voix.indexOf(v); if (i >= 0) voix.splice(i, 1); try { v.src.disconnect(); v.gain.disconnect(); if (v.pano) v.pano.disconnect(); } catch (e) { /* déjà débranché */ } }
    function eteindre(v, t) { v.fin = t + 0.05; try { v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, 0.01); v.src.stop(t + 0.05); } catch (e) { /* déjà finie */ } }
    function partir(q) {
      const p = q.p, b = sons[q.nom]; let t = q.t; const now = maintenant();
      if (t < now) { if (now - t > 0.25 && !p.boucle) { S.tardives++; return; } t = now; }
      const niv = q.gain, son = b[(Math.random() * b.length) | 0], vitesse = (p.vitesse || 1);
      const moi = niv * son.reste[0] * (p.priorite || 1);
      let n = 0, faible = null, min = 1e9;
      for (const v of voix) if (v.fin > t) { n++; if (!v.volee) { const r = reste(v, t) * v.priorite; if (r < min) { min = r; faible = v; } } }
      if (n >= plafondVoix()) { if (!faible || min >= moi) { S.refusees++; return; } faible.volee = true; eteindre(faible, t); S.volees++; }
      const src = c.createBufferSource(), gg = c.createGain(); src.buffer = son.tampon; src.playbackRate.value = vitesse;
      const long = son.tampon.duration / vitesse, dur = p.boucle ? p.duree || 5 : Math.min(long, p.duree || long), fin = t + dur;
      if (p.boucle) src.loop = true;
      if (p.vitesseFin) { src.playbackRate.setValueAtTime(vitesse, t); src.playbackRate.linearRampToValueAtTime(p.vitesseFin, fin); }
      const a = p.attaque || 0, z = p.chute || (dur < long || p.boucle ? 0.04 : 0);
      if (a || z) { const G = gg.gain; if (a > 0.1 && z > 0.1) G.automationRate = 'k-rate'; if (a) { G.setValueAtTime(0, t); G.linearRampToValueAtTime(niv, t + a); } else G.setValueAtTime(niv, t); if (z) { G.setValueAtTime(niv, Math.max(t + a, fin - z)); G.linearRampToValueAtTime(0, fin); } } else gg.gain.value = niv;
      const v = { son, src, gain: gg, pano: null, t, fin, niv, vitesse, boucle: !!p.boucle, priorite: p.priorite || 1, volee: false };
      src.connect(gg); let bout = gg;
      if (p.pan && c.createStereoPanner) { v.pano = c.createStereoPanner(); v.pano.pan.value = borne(p.pan, -1, 1); gg.connect(v.pano); bout = v.pano; }
      bout.connect(g.bus[BUS[p.bus] != null ? p.bus : 'pres'].entree);
      src.onended = () => retirer(v);
      src.start(t, p.boucle ? Math.random() * son.tampon.duration : 0); if (p.boucle || dur < long) src.stop(fin + 0.01);
      voix.push(v); S.jouees++; if (voix.length > S.voixPic) S.voixPic = voix.length;
    }
    // un bruit lointain attend ici, sans rien coûter, jusqu'à 0,6 s avant de se faire entendre
    let minuterie = 0, echeance = 0;
    function programmer(ms) { const d = performance.now() + ms; if (horsLigne || (minuterie && echeance <= d)) return; clearTimeout(minuterie); echeance = d; minuterie = setTimeout(servir, ms); }
    function servir() {
      minuterie = 0; if (!c || !on) { attente.length = 0; return; }
      const lim = maintenant() + AVANCE; attente.sort((a, b) => a.t - b.t);
      while (attente.length && attente[0].t <= lim) partir(attente.shift());
      if (attente.length) programmer(60);
    }
    function jouer(nom, p) {
      p = p || {}; if (!on || !c || (!horsLigne && document.hidden)) return false;
      if (!sons[nom]) { if (recettes[nom]) { S.pasPretes++; presser(nom); } return false; }
      const gain = p.gain == null ? 1 : p.gain; if (!(gain > 0.0005)) return false;      // refuse aussi une valeur non numérique
      const t = maintenant() + Math.max(0, (p.delai || 0) - (p.delai ? latenceSortie() : 0));
      const gr = p.groupe == null ? 0.03 : p.groupe;
      if (gr) for (const q of attente) if (q.nom === nom && q.p.bus === p.bus && Math.abs(q.t - t) < gr) { const s = gain + q.gain; q.p.pan = ((q.p.pan || 0) * q.gain + (p.pan || 0) * gain) / s; q.gain = Math.hypot(q.gain, gain); S.groupees++; return true; }
      attente.push({ nom, p: Object.assign({}, p), gain, t });
      if (horsLigne || !gr) servir(); else programmer(t - maintenant() < AVANCE ? 0 : 60);
      return true;
    }

    // ───── les nappes : une boucle fabriquée d'avance, réglée sans à-coup ; à zéro, elle ne coûte plus rien ─────
    function boucle(nom, p) {
      const e = Object.assign({ gain: 0, pan: 0, bus: 'pres', vitesse: 1 }, p || {}); let N = null, morte = false, depuis = 0, attendue = false;
      const h = {
        _brancher() {
          N = null; if (morte || !c || !(e.gain > 0.0005)) return; if (!sons[nom]) { if (recettes[nom] && !attendue) { attendue = true; presser(nom).then((ok) => { attendue = false; if (ok && !N && c && on) h._brancher(); }); } return; }
          const b = sons[nom][0].tampon, src = c.createBufferSource(), gg = c.createGain(); src.buffer = b; src.loop = true; src.playbackRate.value = e.vitesse; gg.gain.value = 0; gg.gain.automationRate = 'k-rate';
          gg.gain.setTargetAtTime(e.gain, c.currentTime, 0.15); src.connect(gg); let bout = gg, pano = null; if (e.pan) { pano = c.createStereoPanner(); pano.pan.value = e.pan; gg.connect(pano); bout = pano; }
          bout.connect(g.bus[e.bus].entree); src.start(c.currentTime, Math.random() * b.duration); N = { src, gg, pano, mis: e.gain, vit: e.vitesse };
        },
        _debrancher(tau) { if (!N) return; const q = N; N = null; try { q.gg.gain.setTargetAtTime(0, c.currentTime, tau); q.src.stop(c.currentTime + tau * 6 + 0.02); q.src.onended = () => { q.src.disconnect(); q.gg.disconnect(); if (q.pano) q.pano.disconnect(); }; } catch (x) { /* contexte fermé */ } },
        regler(r, tau) {
          for (const k in r) if (r[k] === r[k]) e[k] = r[k]; if (morte || !c || !on) return;
          if (!N) { if (e.gain > 0.0005) h._brancher(); return; }
          if (e.gain > 0.0005) depuis = 0; else if (!depuis) depuis = c.currentTime; else if (c.currentTime - depuis > 2) { h._debrancher(0.05); depuis = 0; return; }
          const t = c.currentTime, d = tau == null ? 0.12 : tau;
          if (Math.abs(e.gain - N.mis) > 0.02 * Math.max(e.gain, N.mis, 0.002)) { N.gg.gain.setTargetAtTime(e.gain, t, d); N.mis = e.gain; }
          if (Math.abs(e.vitesse - N.vit) > 0.004) { N.src.playbackRate.setTargetAtTime(borne(e.vitesse, 0.05, 8), t, d); N.vit = e.vitesse; }
          if (N.pano && r.pan != null) N.pano.pan.setTargetAtTime(borne(e.pan, -1, 1), t, d);
        },
        arreter(tau) { morte = true; const i = nappes.indexOf(h); if (i >= 0) nappes.splice(i, 1); h._debrancher(tau == null ? 0.1 : tau); },
        etat: () => ({ nom, gain: e.gain, joue: !!N }),
      };
      nappes.push(h); if (c && on) h._brancher(); return h;
    }

    // ───── la fabrique : un son à la fois, hors du fil principal ; le plus pressé d'abord ─────
    const aFaire = []; let enCours = null;
    function fabriquer(rs) { const l = []; for (const nom in rs) { recettes[nom] = rs[nom]; let f; const p = new Promise((r) => { f = r; }); recettes[nom].fait = p; aFaire.push([nom, f]); l.push(p); } usine(); return Promise.all(l); }
    async function usine() {
      if (enCours) return; enCours = true;
      while (aFaire.length && !fini) { const [nom, f] = aFaire.shift(), r = recettes[nom], L = [];
        for (let i = 0; i < (r.variantes || 1); i++) { try { L.push(await fabriquerUn(nom, r, i)); } catch (e) { noter('fabrication de ' + nom + ' : ' + (e && e.message)); } if (i === 0 && L.length) sons[nom] = L; await souffler(); }
        f(L.length > 0); }
      enCours = null;
    }
    function presser(nom) { const i = aFaire.findIndex((x) => x[0] === nom); if (i > 0) aFaire.unshift(aFaire.splice(i, 1)[0]); return recettes[nom].fait; }

    // ───── marche, arrêt, arrière-plan ─────
    const visible = () => horsLigne || !document.hidden, vif = () => on || musiqueVue;      // une musique branchée garde le contexte en marche, même bruitages coupés
    function doser(tau) { if (c && g) g.maitre.gain.setTargetAtTime(on && visible() ? vol : 0, c.currentTime, tau); }
    function allumer(v) {
      try {
        if (fini) return false; if (v && !c && !monter()) return false; if (!c) return false;
        const avant = on; on = !!v; if (on && !horsLigne && c.state !== 'running' && visible()) c.resume().catch(() => {});
        if (horsLigne) g.maitre.gain.value = on ? vol : 0; else doser(0.12);
        if (on && !avant) { dernierP = performance.now(); arretDepuis = 0; for (const n of nappes) n._brancher(); veiller(); }
        if (!on) { attente.length = 0; setTimeout(() => { if (!on && !musiqueVue && c && !horsLigne) { for (const n of nappes) n._debrancher(0.02); c.suspend().catch(() => {}); } }, 700); }
        return on;
      } catch (e) { noter('allumer : ' + e.message); return false; }
    }
    function cache() { if (!c || fini) return; doser(0.06); if (document.hidden) { attente.length = 0; setTimeout(() => { if (document.hidden && c) c.suspend().catch(() => {}); }, 400); } else if (vif()) { c.resume().catch(() => {}); ecA = ecB = -1e9; arretDepuis = 0; dernierP = performance.now(); tour(); } }
    const geste = () => { if (vif() && c && c.state !== 'running' && visible()) c.resume().catch(() => {}); };
    if (!horsLigne) { document.addEventListener('visibilitychange', cache); addEventListener('pointerdown', geste, true); addEventListener('pagehide', () => { if (c) c.suspend().catch(() => {}); }); }

    // ───── la surveillance ─────
    let tic = 0, dernierCt = -1, dernierP = 0, arretDepuis = 0, retardVu = 0, debutVu = 0, perdu = 0, calmeDepuis = 0, attenteCalme = 20, muet = 0, derniereCreation = 0, base = null, stable = -1e9, stableT = 0;
    const ech = new Float32Array(2048);
    function veiller() { if (horsLigne || tic) return; base = null; calmeDepuis = performance.now(); tic = setInterval(tour, 250); }
    // secondes de son manquées depuis la création du contexte : le compteur du navigateur, sinon l'écart à l'horloge
    function retard(p) {
      const q = c.playbackStats; if (q && q.underrunDuration != null) return q.underrunDuration;
      maintenant(); if (p - stableT > 2000) { if (stable > -1e8 && ecA > -1e8 && stable - ecA > 0.025) perdu += stable - ecA; stable = ecA; stableT = p; } return perdu;
    }
    function changerNiveau(n, pourquoi) { n = borne(n, 0, 3); if (n === niveau) return; const s = niveau; niveau = n; noter((n > s ? 'allégé' : 'rendu') + ' au niveau ' + n + ' (' + pourquoi + ')'); if (g && ((s >= 2) !== (n >= 2) || (s >= 3) !== (n >= 3))) salle();
      const t = c.currentTime, trop = voix.filter((v) => !v.volee).sort((a, b) => reste(a, t) - reste(b, t)); while (trop.length > plafondVoix()) { const v = trop.shift(); v.volee = true; eteindre(v, t); } }
    function recreer(pourquoi) {
      const p = performance.now(); if (fini || horsLigne || p - derniereCreation < 3000 * Math.min(10, 1 + S.recreations)) return; derniereCreation = p; S.recreations++; noter('contexte recréé (' + pourquoi + ')');
      const vieux = c; c = null; for (const v of voix.splice(0)) v.src.onended = null; attente.length = 0; try { vieux.close().catch(() => {}); } catch (e) { /* déjà fermé */ }
      ecA = ecB = stable = -1e9; perdu = 0; base = null; dernierCt = -1; dernierP = p; arretDepuis = 0; muet = 0;
      if (!monter()) return; if (vif()) { c.resume().catch(() => {}); doser(0.1); } for (const f of abonnes) try { f(c, g.musique); } catch (e) { noter('abonné : ' + e.message); }
    }
    function tour() {
      if (!c || fini || !vif()) { publier(); return; } if (!visible()) return;
      const p = performance.now(), ct = c.currentTime;
      if (ct !== dernierCt) { dernierCt = ct; dernierP = p; }
      if (c.state !== 'running' || p - dernierP > 1000) {      // arrêté, ou « en marche » mais immobile
        if (!arretDepuis) { arretDepuis = p; noter('son arrêté (' + c.state + ')'); } const d = p - arretDepuis;
        if (c.state !== 'running') c.resume().then(() => {}, () => {});
        if (d > 2500 && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) recreer('arrêt de ' + Math.round(d) + ' ms, ' + (c && c.state)); publier(); return;
      }
      if (arretDepuis) { if (S.jouees) S.reprises++; noter('son reparti après ' + Math.round(p - arretDepuis) + ' ms'); arretDepuis = 0; base = null; ecA = ecB = stable = -1e9; }
      const r = retard(p); if (base == null) { base = r; retardVu = r; debutVu = p; calmeDepuis = p; }
      if (r - retardVu > 0.0005) { S.retards++; S.retardMs += (r - retardVu) * 1000; retardVu = r; }
      if (r - base > 0.012) {      // plus de 12 ms de trous en deux secondes : on allège ; au plus bas, un tampon plus long
        if (niveau < 3) changerNiveau(niveau + 1, Math.round((r - base) * 1000) + ' ms de retard'); else if (typeof latence !== 'number' || latence < 0.35) { latence = Math.min(0.4, (typeof latence === 'number' ? latence : 0.1) * 2); recreer('tampon porté à ' + latence + ' s'); }
        if (p - calmeDepuis < 40000) attenteCalme = Math.min(240, attenteCalme * 2); if (!c) return; base = null; calmeDepuis = p;
      } else if (p - debutVu > 2000) { base = r; debutVu = p; }
      if (niveau > 0 && p - calmeDepuis > attenteCalme * 1000) { changerNiveau(niveau - 1, 'calme depuis ' + attenteCalme + ' s'); calmeDepuis = p; }
      // l'oreille : crête, valeur impossible, silence alors que des voix devraient s'entendre
      if (!g) return; g.oreille.getFloatTimeDomainData(ech); let m = 0, faux = false; for (let i = 0; i < 2048; i++) { const x = Math.abs(ech[i]); if (x > m) m = x; else if (x !== x) faux = true; }
      S.creteDb = m > 1e-6 ? +(20 * Math.log10(m)).toFixed(1) : -120; if (S.creteDb > S.creteMaxDb) S.creteMaxDb = S.creteDb;
      const tj = ct - 0.15; let att = 0; for (const v of voix) if (v.t < tj && v.fin > ct + 0.1 && !v.volee) att = Math.max(att, reste(v, ct));
      muet = vol > 0.02 && att > 0.02 && m < 1e-6 ? muet + 1 : 0;
      if (faux || muet >= 4) recreer(faux ? 'valeur impossible' : 'silence imprévu');
      publier();
    }
    function mesures() {
      let q = null; try { q = c && c.playbackStats; } catch (e) { /* absent */ }
      return Object.assign({}, S, { retardMs: Math.round(S.retardMs), etat: c ? c.state : 'absent', allume: on, voix: voix.length, voixMax: plafondVoix(), nappes: nappes.filter((n) => n.etat().joue).length, attente: attente.length, niveau, tamponVoulu: latence,
        latenceMs: c && !horsLigne ? Math.round(1000 * Math.max(c.outputLatency || 0, c.baseLatency || 0)) : 0, taux: c ? c.sampleRate : 0, limiteurDb: g ? +g.lim.reduction.toFixed(1) : 0, compteur: q ? 'navigateur' : 'horloge',
        sons: Object.keys(sons).length, aFabriquer: aFaire.length + (enCours ? 1 : 0), memoireMo: +(Object.values(sons).reduce((a, L) => a + L.reduce((x, s) => x + s.tampon.length * s.tampon.numberOfChannels * 4, 0), 0) / 1048576).toFixed(1), journal: S.journal.slice() });
    }
    function publier() { if (!horsLigne) window.VOYAGES_SON_MESURES = mesures(); }

    const m = {
      fabriquer, jouer, boucle, allumer, maintenant, mesures, pret: (nom) => !!sons[nom], son: (nom) => sons[nom],
      preparer: (noms) => Promise.all((noms || Object.keys(recettes)).map((n) => recettes[n] && recettes[n].fait)),
      actif: () => on && !!c && (horsLigne || c.state === 'running'),
      volume(v) { if (v === v) vol = borne(v, 0, 1.5); if (horsLigne && g) g.maitre.gain.value = vol; else doser(0.08); },
      reverb(r) { R = Object.assign({}, R, r); if (c) salle(); },
      contexte() { if (!c) monter(); return c; }, entree(b) { if (!c) monter(); return g && g.bus[b || 'pres'].entree; },
      get musique() { if (!c) monter(); musiqueVue = true; veiller(); return g && g.musique; }, surContexte(f) { abonnes.push(f); },
      voix: () => voix.length, latence: () => (c ? latenceSortie() : 0),
      taire(tau) { attente.length = 0; if (c) for (const v of voix) if (!v.volee) { v.volee = true; eteindre(v, c.currentTime); } },
      fermer() { fini = true; on = false; clearInterval(tic); clearTimeout(minuterie); attente.length = 0; if (!horsLigne) { document.removeEventListener('visibilitychange', cache); removeEventListener('pointerdown', geste, true); } try { if (c && !horsLigne) c.close().catch(() => {}); } catch (e) { /* rien */ } c = null; if (commun === m) commun = null; },
      _essai: { recreer, tour, servir, changerNiveau: (n) => changerNiveau(n, 'essai'), graphe: () => g },
    };
    return m;
  }
  const RATTRAPAGE = 0.6;      // mesuré, voir NOTES.md
  let commun = null;
  window.MOTEUR_SON = { creer, page(o) { return commun || (commun = creer(o)); }, graine };
})();

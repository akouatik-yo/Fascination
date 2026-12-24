/* Voyages — les capteurs (global CAPTEURS) : micro, inclinaison, mouvement, pression du doigt, MIDI, clavier. Brique générique.
   Réunit ce que les modules ouvraient chacun de leur côté (5 ouvertures du micro, 4 lectures de l'inclinaison, MIDI de la régie) :
   - micro : permission dans un geste, aucun écho (jamais relié aux haut-parleurs), niveau, souffle (détecteur du Feu : plancher
     du bruit de la pièce qui descend vite et remonte lentement, part de souffle dans le spectre), hauteur (méthode de McLeod de
     `son/analyse-son.js` quand elle est chargée), trois bandes ; coupé quand l'onglet est caché, repris au retour ;
   - inclinaison : la brique `inclinaison/` (permission iOS, repère de l'écran, repli au doigt), passée telle quelle ;
   - mouvement : accélération sans la pesanteur, énergie lissée, secousse (plusieurs à-coups qui changent de sens) et frappe
     (un pic bref puis le calme), avec permission iOS ; simulable au clavier (S : secouer, F : frapper) ;
   - pression : pression du stylet ou du doigt quand l'écran la donne, sinon taille du contact, sinon (souris) une pression
     déduite de la lenteur du geste ; inclinaison du stylet ;
   - MIDI : notes, vélocité, contrôleurs, pitch bend, branchement à chaud ;
   - clavier : la rangée du milieu d'un clavier AZERTY joue une octave (touches blanches), la rangée du haut les noires.
   Caméra : absente (décision à prendre avant les ombres chinoises ; voir NOTES.md).
   Script classique, aucune dépendance, aucune requête réseau. Écrit pour Voyages (GPL-3.0). */
(function () {
  'use strict';
  const AC = () => window.AudioContext || window.webkitAudioContext;
  const NOMS = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'la♭', 'la', 'si♭', 'si'];
  function nomNote(n) { return NOMS[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1); }
  function noteDeHz(hz) { if (!(hz > 0)) return null; const n = 69 + 12 * Math.log2(hz / 440), r = Math.round(n); return { note: r, nom: nomNote(r), cents: Math.round((n - r) * 100) }; }

  /* ── micro ── */
  function micro(o) {
    o = o || {};
    const S = { c: null, flux: null, an: null, t: null, f: null, lisse: 0, plancher: 0.018, niveau: 0, hauteurF: null, pause: false, etat: 'arrete' };
    async function demarrer() {
      const md = navigator.mediaDevices;
      if (!md || !md.getUserMedia) return { ok: false, erreur: 'Micro indisponible ici.' };
      try {
        const contraintes = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false };
        let flux = null;
        if (window.AUTORISATIONS) {
          /* la carte qui dit pourquoi (o.autorisation : titre, raison, sans propres au module), puis la fenêtre de l'appareil */
          const a = o.autorisation || {};
          const r = await window.AUTORISATIONS.ouvrir(Object.assign({ module: 'capteurs', encore: true, titre: 'Le micro', raison: 'Pour que ce jeu réponde à ta voix ou à ton souffle, il faut qu’il les entende.', sans: 'Sans micro, tout se fait au doigt.' }, a,
            { quoi: 'micro', contraintes, surCoupure: (pourquoi) => { if (S.flux !== flux) return; arreter(); if (a.surCoupure) a.surCoupure(pourquoi); } }));
          flux = r.flux;
          if (!flux) {
            S.etat = 'refuse';
            return { ok: false, etat: r.etat, erreur: r.etat === 'sans' ? a.sans || 'Sans micro, tout se fait au doigt.' : r.etat === 'refusee' ? 'Micro refusé : tu peux l’autoriser dans les réglages du navigateur.' : 'Impossible d’ouvrir le micro.' };
          }
        } else flux = await md.getUserMedia(contraintes);
        const A = AC(); if (!A) { flux.getTracks().forEach((t) => t.stop()); return { ok: false, erreur: 'Pas de son sur ce navigateur.' }; }
        const c = o.contexte || new A();
        if (c.state === 'suspended') await c.resume();
        const src = c.createMediaStreamSource(flux), an = c.createAnalyser();
        an.fftSize = o.taille || 2048; an.smoothingTimeConstant = 0.35;
        src.connect(an);   // jamais vers c.destination : aucun écho
        Object.assign(S, { c, flux, an, src, t: new Float32Array(an.fftSize), f: new Uint8Array(an.frequencyBinCount), lisse: 0, plancher: 0.018, etat: 'actif' });
        if (window.ANALYSE_SON && ANALYSE_SON.creerHauteur) S.hauteurF = ANALYSE_SON.creerHauteur(Math.min(2048, an.fftSize));
        return { ok: true };
      } catch (e) {
        arreter();
        const n = e && e.name;
        S.etat = 'refuse';
        if (n === 'NotAllowedError' || n === 'PermissionDeniedError' || n === 'SecurityError') return { ok: false, erreur: 'Micro refusé : tu peux l’autoriser dans les réglages du navigateur.' };
        return { ok: false, erreur: 'Impossible d’ouvrir le micro.' };
      }
    }
    function lire() {
      if (!S.an || S.pause) return false;
      S.an.getFloatTimeDomainData(S.t); S.an.getByteFrequencyData(S.f); return true;
    }
    // niveau efficace (0..1) et en décibels pleine échelle
    function niveau() {
      if (!lire()) return { rms: 0, db: -100 };
      let s = 0; for (let i = 0; i < S.t.length; i++) s += S.t[i] * S.t[i];
      const rms = Math.sqrt(s / S.t.length);
      return { rms, db: rms > 1e-6 ? 20 * Math.log10(rms) : -100 };
    }
    // le souffle (Feu) : 0..1, lissé ; dt en secondes
    function souffle(dt) {
      if (!lire()) { S.lisse *= Math.exp(-8 * dt); return S.lisse; }
      const N = Math.min(512, S.t.length);
      let s = 0; for (let i = 0; i < N; i++) s += S.t[i] * S.t[i];
      const rms = Math.sqrt(s / N);
      const n = S.f.length, cut = Math.floor(n * 0.22);
      let lo = 0, hi = 0;
      for (let i = 1; i < n; i++) { const v = S.f[i] / 255; if (i < cut) lo += v; else hi += v; }
      lo /= Math.max(1, cut - 1); hi /= Math.max(1, n - cut);
      if (rms < S.plancher) S.plancher += (rms - S.plancher) * Math.min(1, dt * 3);
      else if (rms < S.plancher * 1.65) S.plancher += (rms - S.plancher) * Math.min(1, dt * 0.22);
      S.plancher = Math.max(0.008, Math.min(0.08, S.plancher));
      const exces = Math.max(0, rms - S.plancher * 1.45), air = Math.min(1.35, 0.55 + (hi + lo) * 1.15);
      const brut = Math.min(1, exces * 7.2 * air);
      S.lisse += (brut - S.lisse) * (1 - Math.exp(-(brut > S.lisse ? 14 : 5.5) * dt));
      return S.lisse < 0.015 ? 0 : S.lisse;
    }
    // hauteur (Hz) par la méthode de McLeod (son/analyse-son.js), null si elle n'est pas chargée ou si le son n'a pas de note claire
    function hauteur() {
      if (!S.hauteurF || !lire()) return null;
      const r = S.hauteurF(S.t.subarray(0, Math.min(2048, S.t.length)), S.c.sampleRate);
      if (!r || !(r[0] > 30) || r[1] < 0.85) return null;
      return Object.assign({ hz: r[0], clarte: r[1] }, noteDeHz(r[0]));
    }
    // trois bandes (graves < 250 Hz, médiums < 2 kHz, aigus), 0..1
    function bandes() {
      if (!lire()) return { graves: 0, mediums: 0, aigus: 0 };
      const hzParCase = S.c.sampleRate / 2 / S.f.length, b = [0, 0, 0], n = [0, 0, 0];
      for (let i = 1; i < S.f.length; i++) { const hz = i * hzParCase, k = hz < 250 ? 0 : hz < 2000 ? 1 : 2; b[k] += S.f[i] / 255; n[k]++; }
      return { graves: b[0] / Math.max(1, n[0]), mediums: b[1] / Math.max(1, n[1]), aigus: b[2] / Math.max(1, n[2]) };
    }
    function arreter() {
      try { if (S.flux) S.flux.getTracks().forEach((t) => t.stop()); } catch (e) { /* rien */ }
      try { if (S.c && !o.contexte) S.c.close(); } catch (e) { /* rien */ }
      S.c = S.flux = S.an = null; S.lisse = 0; S.etat = 'arrete';
    }
    // onglet caché : le micro se tait (le voyant du navigateur s'éteint) et reprend au retour
    const vis = () => {
      if (!S.flux) return;
      S.pause = document.hidden;
      S.flux.getAudioTracks().forEach((t) => { t.enabled = !document.hidden; });
    };
    document.addEventListener('visibilitychange', vis);
    return { demarrer, niveau, souffle, hauteur, bandes, arreter, detruire() { arreter(); document.removeEventListener('visibilitychange', vis); },
      get actif() { return !!S.an; }, get etat() { return S.etat; }, get analyseur() { return S.an; }, get contexte() { return S.c; } };
  }

  /* ── inclinaison : la brique existante ── */
  function inclinaison(o) {
    if (!window.INCLINAISON) throw new Error('CAPTEURS.inclinaison : charger d’abord ../inclinaison/inclinaison.js');
    return INCLINAISON.creer(o);
  }

  /* ── mouvement : secousses et frappes ── */
  function mouvement(o) {
    o = o || {};
    const S = { a: [0, 0, 0], g: null, energie: 0, pics: [], dernierPic: 0, actif: false, etat: 'arrete', calme: 0, derniereMesure: 0 };
    const seuilSecousse = o.seuilSecousse || 11, seuilFrappe = o.seuilFrappe || 7;
    function mesure(ax, ay, az, t, avecG) {
      // sans `acceleration`, on retire la pesanteur par un passe-bas sur l'accélération totale
      if (avecG) {
        if (!S.g) S.g = [ax, ay, az];
        const k = 0.08; S.g = S.g.map((v, i) => v + ([ax, ay, az][i] - v) * k);
        ax -= S.g[0]; ay -= S.g[1]; az -= S.g[2];
      }
      const m = Math.hypot(ax, ay, az), dtm = S.derniereMesure ? Math.min(0.2, (t - S.derniereMesure) / 1000) : 0.016;
      S.derniereMesure = t;
      const saut = Math.hypot(ax - S.a[0], ay - S.a[1], az - S.a[2]);
      S.a = [ax, ay, az];
      S.energie += (m - S.energie) * (1 - Math.exp(-dtm * 6));
      if (o.surMesure) o.surMesure({ x: ax, y: ay, z: az, force: m, energie: S.energie });
      // secousse : au moins trois pics forts en 0,8 s, dont deux de sens opposés
      if (m > seuilSecousse && t - S.dernierPic > 70) {
        S.pics.push({ t, v: [ax, ay, az] }); S.dernierPic = t;
        S.pics = S.pics.filter((p) => t - p.t < 800);
        if (S.pics.length >= 3) {
          const a = S.pics[S.pics.length - 1].v, b = S.pics[S.pics.length - 2].v;
          if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < 0) { S.pics.length = 0; if (o.surSecousse) o.surSecousse(Math.min(1, S.energie / 25)); }
        }
      }
      // frappe : un saut brusque isolé, précédé de calme
      if (saut > seuilFrappe && m < seuilSecousse * 1.6 && S.calme > 0.35) { S.calme = 0; if (o.surFrappe) o.surFrappe(Math.min(1, saut / 25), [ax, ay, az]); }
      if (m < 1.2) S.calme += dtm; else if (m > 2.5) S.calme = 0;
    }
    const ecoute = (e) => {
      const a = e.acceleration, g = e.accelerationIncludingGravity;
      if (a && a.x != null) mesure(a.x, a.y, a.z, e.timeStamp || performance.now(), false);
      else if (g && g.x != null) mesure(g.x, g.y, g.z, e.timeStamp || performance.now(), true);
    };
    // simulation au clavier, pour l'ordinateur
    const touche = (e) => {
      if (e.repeat || /input|textarea/i.test((e.target && e.target.tagName) || '')) return;
      if (e.key === 's' || e.key === 'S') secouer();
      if (e.key === 'f' || e.key === 'F') frapper();
    };
    function secouer() { let t = performance.now(); for (let i = 0; i < 4; i++) { const s = i % 2 ? -1 : 1; mesure(18 * s, 4 * s, 2, t += 90, false); } mesure(0, 0, 0, t + 20, false); }
    function frapper() { const t = performance.now(); S.calme = 1; mesure(0, 0, 0, t, false); mesure(0, 0, 9, t + 16, false); mesure(0, 0, 0, t + 40, false); }
    async function demarrer() {
      const DME = window.DeviceMotionEvent;
      if (!DME) { S.etat = 'absent'; return { ok: false, erreur: 'Pas de capteur de mouvement ici : S pour secouer, F pour frapper.' }; }
      try { if (typeof DME.requestPermission === 'function') { const r = await DME.requestPermission(); if (r !== 'granted') { S.etat = 'refuse'; return { ok: false, erreur: 'Mouvement refusé.' }; } } }
      catch (e) { S.etat = 'refuse'; return { ok: false, erreur: 'Mouvement refusé (à demander pendant un geste).' }; }
      addEventListener('devicemotion', ecoute); S.actif = true; S.etat = 'actif';
      return { ok: true };
    }
    function arreter() { removeEventListener('devicemotion', ecoute); S.actif = false; S.etat = 'arrete'; }
    if (o.clavier !== false) addEventListener('keydown', touche);
    return { demarrer, arreter, secouer, frapper, detruire() { arreter(); removeEventListener('keydown', touche); },
      get energie() { return S.energie; }, get acceleration() { return S.a.slice(); }, get etat() { return S.etat; } };
  }

  /* ── pression du doigt ou du stylet ── */
  function pression(el, o) {
    o = o || {};
    const pointes = new Map();
    function lire(e, p0) {
      let pr = e.pressure, source = 'ecran';
      const t = performance.now();
      if (e.pointerType === 'mouse' || !(pr > 0 && pr !== 0.5)) {
        const contact = Math.max(e.width || 0, e.height || 0);
        if (e.pointerType === 'touch' && contact > 1) { pr = Math.min(1, Math.max(0.05, (contact - 6) / 40)); source = 'contact'; }
        else if (p0) {
          // souris (ou écran sans pression) : un geste lent appuie, un geste vif effleure
          const dt = Math.max(1, t - p0.t), v = Math.hypot(e.clientX - p0.x, e.clientY - p0.y) / dt;
          const cible = Math.max(0.12, Math.min(1, 0.95 - v * 0.55));
          pr = p0.pression + (cible - p0.pression) * Math.min(1, dt / 90); source = 'vitesse';
        } else { pr = 0.5; source = 'defaut'; }
      }
      return { id: e.pointerId, x: e.clientX, y: e.clientY, pression: pr, source, type: e.pointerType, inclinaisonX: e.tiltX || 0, inclinaisonY: e.tiltY || 0, rayon: Math.max(e.width || 0, e.height || 0) / 2, t };
    }
    const bas = (e) => { const p = lire(e, null); pointes.set(e.pointerId, p); if (o.capturer !== false) try { el.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } if (o.surPointe) o.surPointe(p, 'debut'); };
    const bouge = (e) => {
      const p0 = pointes.get(e.pointerId); if (!p0) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      let p = p0;
      for (const x of (evs.length ? evs : [e])) { p = lire(x, p); if (o.surPointe) o.surPointe(p, 'suite'); }
      pointes.set(e.pointerId, p);
    };
    const haut = (e) => { const p = pointes.get(e.pointerId); pointes.delete(e.pointerId); if (p && o.surPointe) o.surPointe(Object.assign({}, p, { pression: 0 }), 'fin'); };
    el.addEventListener('pointerdown', bas); el.addEventListener('pointermove', bouge);
    el.addEventListener('pointerup', haut); el.addEventListener('pointercancel', haut);
    return { get pointes() { return Array.from(pointes.values()); },
      detruire() { el.removeEventListener('pointerdown', bas); el.removeEventListener('pointermove', bouge); el.removeEventListener('pointerup', haut); el.removeEventListener('pointercancel', haut); } };
  }

  /* ── MIDI ── */
  function midi(o) {
    o = o || {};
    let acces = null;
    function message(e) {
      const d = e.data; if (!d || !d.length) return;
      const type = d[0] & 0xf0, canal = (d[0] & 0x0f) + 1;
      if (type === 0x90 && d[2] > 0) { if (o.surNote) o.surNote({ note: d[1], nom: nomNote(d[1]), velocite: d[2] / 127, canal, on: true }); }
      else if (type === 0x80 || (type === 0x90 && d[2] === 0)) { if (o.surNote) o.surNote({ note: d[1], nom: nomNote(d[1]), velocite: 0, canal, on: false }); }
      else if (type === 0xb0) { if (o.surControle) o.surControle({ numero: d[1], valeur: d[2] / 127, canal }); }
      else if (type === 0xe0) { if (o.surBend) o.surBend({ valeur: ((d[2] << 7) | d[1]) / 8192 - 1, canal }); }
      else if (type === 0xd0) { if (o.surPression) o.surPression({ valeur: d[1] / 127, canal }); }
    }
    function brancher() { if (!acces) return []; const l = []; acces.inputs.forEach((x) => { x.onmidimessage = message; l.push(x.name || 'entrée MIDI'); }); if (o.surEntrees) o.surEntrees(l); return l; }
    async function demarrer() {
      if (!navigator.requestMIDIAccess) return { ok: false, erreur: 'Cet appareil ne propose pas le MIDI.' };
      try { acces = await navigator.requestMIDIAccess(); acces.onstatechange = brancher; const l = brancher(); return { ok: true, entrees: l }; }
      catch (e) { return { ok: false, erreur: 'MIDI refusé ou indisponible.' }; }
    }
    function arreter() { if (acces) acces.inputs.forEach((x) => { x.onmidimessage = null; }); acces = null; }
    return { demarrer, arreter, injecter: (data) => message({ data }), get actif() { return !!acces; } };
  }

  /* ── clavier de l'ordinateur : une octave ── */
  const BLANCHES = ['q', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm'];
  const NOIRES = { z: 1, e: 3, t: 6, y: 8, u: 10, o: 13, p: 15 };
  const PAS_BLANCS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  function clavier(o) {
    o = o || {};
    let base = o.base || 60;
    const tenues = new Set();
    function note(k) {
      k = k.toLowerCase();
      const i = BLANCHES.indexOf(k); if (i >= 0) return base + PAS_BLANCS[i];
      if (NOIRES[k] != null) return base + NOIRES[k];
      return null;
    }
    const bas = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || /input|textarea|select/i.test((e.target && e.target.tagName) || '')) return;
      if (e.key === 'w' || e.key === 'W') { base = Math.max(24, base - 12); return; }
      if (e.key === 'x' || e.key === 'X') { base = Math.min(96, base + 12); return; }
      const n = note(e.key); if (n == null || tenues.has(n)) return;
      tenues.add(n); if (o.surNote) o.surNote({ note: n, nom: nomNote(n), velocite: 0.8, canal: 0, on: true });
    };
    const haut = (e) => { const n = note(e.key); if (n == null || !tenues.has(n)) return; tenues.delete(n); if (o.surNote) o.surNote({ note: n, nom: nomNote(n), velocite: 0, canal: 0, on: false }); };
    addEventListener('keydown', bas); addEventListener('keyup', haut);
    return { detruire() { removeEventListener('keydown', bas); removeEventListener('keyup', haut); }, get base() { return base; }, set base(b) { base = b; } };
  }

  window.CAPTEURS = { micro, inclinaison, mouvement, pression, midi, clavier, nomNote, noteDeHz };
})();

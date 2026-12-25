/* Fourmilière — le son (coquille). Un seul contexte Web Audio, créé au premier geste, qui passe par la sortie commune de ../son/sortie.js
   (compresseur, limiteur, réverbération calculée). Trois couches :
     · l'ambiance du lieu (vent, oiseaux le jour, grillons et insectes la nuit, forêt tropicale, pluie) qui suit l'heure, la météo et la scène ;
     · les évènements du monde (alarme, duel, proie, raid, averse…), en petites touches discrètes ;
     · l'« écoute amplifiée » : le bruissement des pas, des mandibules et des corps de toute la colonie, rendu audible par synthèse (les fourmis
       ne font presque aucun bruit à l'oreille : c'est une transposition, pas un enregistrement).
   Sobre et doux par construction : bruits filtrés bas, rien de strident. Le son n'a pas été écouté : il est vérifié par mesure (crête et
   niveau efficace sur la sortie) et par l'absence d'exception. API : FOU.son.activer(bool), .ecoute(bool), .maj(etat), .evenement(e),
   .etat(), .mesurer(ms) → Promise({ eff, crete }). */
(function (FOU) {
  'use strict';
  const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
  const alea = (a, b) => a + Math.random() * (b - a);
  const S = { ctx: null, maitre: null, sortie: null, amb: null, fx: null, ecoute: null, on: false, mode: false, brun: null, blanc: null, pret: false, analyseur: null, voix: [], scene: '', tick: 0, e: { nuit: 0, vent: .25, pluie: 0, dehors: 40, tropical: false, duck: 1, ecoute: 0 } };

  function creer() {
    if (S.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC || typeof SORTIE_AUDIO === 'undefined') return false;
    try { S.ctx = new AC({ latencyHint: 0.12 }); } catch (e) { S.ctx = null; return false; }
    const c = S.ctx;
    S.maitre = c.createGain(); S.maitre.gain.value = 0;
    S.sortie = SORTIE_AUDIO.creer(c, { destination: c.destination, reglages: { salle: 'plein-air', espace: 14, compresseur: 30, largeur: 112 } });
    S.maitre.connect(S.sortie.entree);
    S.analyseur = c.createAnalyser(); S.analyseur.fftSize = 2048; S.maitre.connect(S.analyseur);
    S.amb = c.createGain(); S.amb.gain.value = 3; S.amb.connect(S.maitre);
    S.fx = c.createGain(); S.fx.gain.value = 1.6; S.fx.connect(S.maitre);
    S.ecoute = c.createGain(); S.ecoute.gain.value = 0; S.ecoute.connect(S.maitre);
    const sr = c.sampleRate | 0, n = sr * 6, b = c.createBuffer(1, n, sr), d = b.getChannelData(0); let l = 0;
    for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2; }
    for (let i = 0; i < sr; i++) { const k = i / sr; d[i] = d[i] * k + d[n - sr + i] * (1 - k); }
    S.brun = b;
    const w = c.createBuffer(1, sr * 3, sr), dw = w.getChannelData(0); for (let i = 0; i < dw.length; i++) dw[i] = Math.random() * 2 - 1; S.blanc = w;
    S.pret = true; return true;
  }
  const maintenant = () => S.ctx.currentTime;
  const gain = (v = 0) => { const g = S.ctx.createGain(); g.gain.value = v; return g; };
  const filtre = (type, f, q = .7) => { const x = S.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const pano = (p) => { if (!S.ctx.createStereoPanner) return null; const x = S.ctx.createStereoPanner(); x.pan.value = cl(p, -1, 1); return x; };
  function boucle(buf, vit = 1) { const s = S.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = vit; if (buf === S.brun) s.loopEnd = 5; s.start(0, Math.random() * 4); return s; }
  function note(dest, t, f0, f1, duree, niv, p = 0, type = 'sine', att = .008) {
    const c = S.ctx, o = c.createOscillator(), g = c.createGain(), pn = pano(p); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
    g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(niv, t + att); g.gain.exponentialRampToValueAtTime(1e-5, t + duree);
    o.connect(g); if (pn) { g.connect(pn); pn.connect(dest); } else g.connect(dest);
    o.start(t); o.stop(t + duree + .05); o.onended = () => { try { o.disconnect(); g.disconnect(); if (pn) pn.disconnect(); } catch (e) { /* déjà détaché */ } };
  }
  function souffle(dest, t, f, q, duree, niv, p = 0, type = 'bandpass') {
    const c = S.ctx, s = c.createBufferSource(), fl = filtre(type, f, q), g = c.createGain(), pn = pano(p);
    s.buffer = S.blanc; g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(niv, t + Math.min(.01, duree * .3)); g.gain.exponentialRampToValueAtTime(1e-5, t + duree);
    s.connect(fl); fl.connect(g); if (pn) { g.connect(pn); pn.connect(dest); } else g.connect(dest);
    s.start(t, Math.random() * 2); s.stop(t + duree + .03); s.onended = () => { try { s.disconnect(); fl.disconnect(); g.disconnect(); if (pn) pn.disconnect(); } catch (e) { /* déjà détaché */ } };
  }

  // ───── voix de l'ambiance ─────
  function voixVent(bus, centre, niveau) {
    const src = boucle(S.brun, .93), bp = filtre('bandpass', centre, .6), lp = filtre('lowpass', centre * 2.4, .5), g = gain(0);
    src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(bus);
    const src2 = boucle(S.brun, .71), bp2 = filtre('bandpass', centre * .5, .5), g2 = gain(0); src2.connect(bp2); bp2.connect(g2); g2.connect(bus);
    let ph = Math.random() * 10;
    return { regler(e, dt) { ph += dt; const raf = .5 + .5 * Math.sin(ph * .31) * Math.sin(ph * .113 + 1.7), v = niveau * (.18 + e.vent * 1.2) * (.55 + .7 * raf), t = maintenant(); g.gain.setTargetAtTime(v * .16 * e.duck, t, .6); g2.gain.setTargetAtTime(v * .2 * e.duck, t, .9); bp.frequency.setTargetAtTime(centre * (.8 + .5 * raf + e.vent * .25), t, .5); },
      arreter() { try { src.stop(); src2.stop(); } catch (x) { /* arrêté */ } } };
  }
  function voixOiseaux(bus, niveau) {
    let suiv = maintenant() + alea(1, 4);
    const dest = (() => { const lp = filtre('lowpass', 3600, .5), g = gain(1); lp.connect(g); g.connect(bus); return lp; })();
    const phrases = [
      (t, p, n) => { const k = 7 + (Math.random() * 6 | 0); let tt = t; for (let i = 0; i < k; i++) { const f = alea(2300, 4100); note(dest, tt, f, f * alea(.8, 1.3), alea(.04, .08), n * alea(.3, .55), p); tt += alea(.065, .11); } },
      (t, p, n) => { const k = 3 + (Math.random() * 3 | 0); let tt = t; for (let i = 0; i < k; i++) { const f = alea(1100, 2100); note(dest, tt, f, f * alea(.7, 1.4), alea(.2, .34), n * alea(.7, 1), p, 'sine', .04); tt += alea(.28, .5); } },
      (t, p, n) => { let tt = t; for (let i = 0; i < 3; i++) { note(dest, tt, 5600, 6300, .045, n * .5, p); tt += .12; } note(dest, tt, 3300, 2900, .09, n * .6, p); },
    ];
    return { regler(e) { const t = maintenant(), force = niveau * (1 - e.nuit) * (1 - e.nuit) * e.duck * (1 - e.pluie * .8); if (force < .04) { suiv = Math.max(suiv, t + 1); return; } while (suiv < t + .6) { if (suiv > t - .3) phrases[(Math.random() * phrases.length) | 0](Math.max(suiv, t + .02), alea(-.9, .9), .016 * force); suiv += alea(2.5, 9) / force; } }, arreter() { try { dest.disconnect(); } catch (x) { /* déjà détaché */ } } };
  }
  function voixGrillons(bus, niveau) {
    const voix = [[4380, -.55, 0], [4720, .5, .2], [4150, .05, .45]].map(([f, p, d]) => ({ f, p, suiv: maintenant() + d + alea(0, 1) }));
    const dest = (() => { const lp = filtre('lowpass', 6000, .4), g = gain(1); lp.connect(g); g.connect(bus); return lp; })();
    return { regler(e) { const t = maintenant(), force = niveau * e.nuit * e.duck * (1 - e.pluie * .8); if (force < .04) { for (const v of voix) v.suiv = Math.max(v.suiv, t + .5); return; } voix.forEach((v, i) => { if (i === 2 && e.nuit < .6) return; while (v.suiv < t + .7) { if (v.suiv > t - .2) { const n = 3 + (i % 2); for (let k = 0; k < n; k++) note(dest, v.suiv + k * .034, v.f, v.f * 1.006, .022, .0075 * force, v.p, 'sine', .004); } v.suiv += .55 + Math.random() * .3 + (Math.random() < .08 ? alea(.8, 2.2) : 0); } }); }, arreter() { try { dest.disconnect(); } catch (x) { /* déjà détaché */ } } };
  }
  function voixTropical(bus, niveau) {
    let suiv = maintenant() + alea(1, 3); const dest = gain(1); dest.connect(bus);
    return { regler(e) { const t = maintenant(), force = niveau * e.duck * (1 - e.pluie * .5); if (force < .04) { suiv = Math.max(suiv, t + 1); return; } while (suiv < t + .6) { if (suiv > t - .2) { const f = alea(2600, 3900), p = alea(-.9, .9); for (let k = 0; k < 4 + (Math.random() * 6 | 0); k++) note(dest, suiv + k * .055, f, f * 1.02, .03, .006 * force * (.6 + .4 * Math.random()), p, 'sine', .004); } suiv += alea(.4, 2.2) / (.4 + force * .6); } }, arreter() { try { dest.disconnect(); } catch (x) { /* déjà détaché */ } } };
  }
  function voixPluie(bus, niveau) {
    const src = boucle(S.brun, 1.6), bp = filtre('bandpass', 3200, .5), g = gain(0); src.connect(bp); bp.connect(g); g.connect(bus);
    let suiv = maintenant();
    return { regler(e) { const t = maintenant(); g.gain.setTargetAtTime(niveau * e.pluie * .22 * e.duck, t, .8); if (e.pluie > .1) while (suiv < t + .5) { if (suiv > t - .2) souffle(bus, suiv, alea(2500, 6500), 6, .02, .006 * e.pluie, alea(-1, 1)); suiv += alea(.02, .09) / e.pluie; } else suiv = Math.max(suiv, t); }, arreter() { try { src.stop(); } catch (x) { /* arrêté */ } } };
  }
  // l'écoute amplifiée : un bruissement dont la densité suit le nombre de fourmis dehors, et de petits cliquetis de mandibules
  function voixEcoute(bus) {
    const src = boucle(S.brun, 1.3), hp = filtre('highpass', 900, .5), lp = filtre('lowpass', 5200, .4), g = gain(0); src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(bus);
    let suiv = maintenant();
    return { regler(e) { const t = maintenant(), d = cl(e.dehors / 200, 0, 1.5); g.gain.setTargetAtTime(.08 * (.2 + d) * e.ecoute, t, .5); if (e.ecoute > .1) while (suiv < t + .4) { if (suiv > t - .2) { const f = alea(2800, 7000), p = alea(-1, 1); souffle(bus, suiv, f, 8, .012, .014 * e.ecoute, p, 'bandpass'); if (Math.random() < .12) note(bus, suiv, alea(900, 1500), alea(700, 1100), .03, .004 * e.ecoute, p, 'triangle'); } suiv += alea(.03, .2) / (.3 + d); } else suiv = Math.max(suiv, t); }, arreter() { try { src.stop(); } catch (x) { /* arrêté */ } } };
  }

  // une petite musique de clairière sous le tout : accords tenus très doux, et de loin en loin quelques lames de bois (gamme pentatonique, rien ne frotte)
  function voixMusique(bus) {
    const c = S.ctx, sortie = gain(1), lp = filtre('lowpass', 2600, .5); sortie.connect(lp); lp.connect(bus);
    const ACCORDS = [[130.81, 196, 329.63], [110, 164.81, 261.63], [87.31, 174.61, 261.63], [98, 146.83, 293.66]], PENTA = [392, 440, 523.25, 587.33, 659.25, 783.99];
    let acc = 0, suivAcc = maintenant() + .1, suivNote = maintenant() + alea(1.5, 3), rang = 2;
    const tenue = (t, f, duree, niv, p) => { const o = c.createOscillator(), g = c.createGain(), pn = pano(p); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(1e-5, t); g.gain.linearRampToValueAtTime(niv, t + duree * .4); g.gain.linearRampToValueAtTime(1e-5, t + duree); o.connect(g); if (pn) { g.connect(pn); pn.connect(sortie); } else g.connect(sortie); o.start(t); o.stop(t + duree + .05); o.onended = () => { try { o.disconnect(); g.disconnect(); if (pn) pn.disconnect(); } catch (e) { /* déjà détaché */ } }; };
    return { regler(e) { const t = maintenant(), nuit = e.nuit > .6;
        if (suivAcc < t + .5) { const a = ACCORDS[acc++ % ACCORDS.length]; a.forEach((f, i) => tenue(Math.max(t, suivAcc), f * (nuit ? .5 : 1) * (i ? 1.002 : 1), 11, .0085 * e.duck, (i - 1) * .5)); suivAcc = Math.max(t, suivAcc) + 7.5; }
        if (suivNote < t + .5) { let tt = Math.max(t + .02, suivNote); const k = 1 + (Math.random() * 3 | 0); for (let i = 0; i < k; i++) { rang = cl(rang + (Math.random() < .5 ? -1 : 1), 0, PENTA.length - 1); const f = PENTA[rang] * (nuit ? .5 : 1), p = alea(-.5, .5); note(sortie, tt, f, f, 1.5, .012 * e.duck, p, 'sine', .006); note(sortie, tt, f * 3.93, f * 3.93, .14, .0022 * e.duck, p, 'sine', .003); tt += alea(.34, .62); } suivNote = tt + alea(3, nuit ? 9 : 6); }
      }, arreter() { try { sortie.disconnect(); } catch (x) { /* déjà détaché */ } } };
  }

  function construire() {
    for (const v of S.voix) try { v.arreter(); } catch (x) { /* arrêté */ }
    S.voix = []; if (!S.pret) return;
    S.voix.push(voixMusique(S.amb), voixVent(S.amb, 430, .45), voixOiseaux(S.amb, 1), voixGrillons(S.amb, 1), voixPluie(S.amb, 1), voixEcoute(S.ecoute));
    if (S.e.tropical) S.voix.push(voixTropical(S.amb, 1));
  }

  function maj(et) {
    if (!et) return; const E = S.e;
    const h = typeof et.heure === 'number' ? et.heure : 12;
    const nuit = et.ambiance === 'nuit' ? 1 : cl(Math.max(0, (Math.abs(h - 12) - 6) / 2.5), 0, 1); // le soir tombe vers 18 h, la nuit vers 20 h
    const trop = /tropiques|canopee|bivouac/.test(et.scene || '');
    E.nuit = nuit; E.pluie = et.meteo === 'pluie' ? 1 : 0; E.tropical = trop;
    let dehors = 0; for (const k of Object.keys(et.especes || {})) dehors += et.especes[k].dehors || 0; E.dehors = dehors;
    E.vent = trop ? .15 : .28;
    if (S.pret && S.scene !== (et.scene || '') ) { S.scene = et.scene || ''; construire(); }
  }
  function appliquer() {
    if (!S.pret) return; const t = maintenant();
    S.maitre.gain.setTargetAtTime(S.on ? .9 : 0, t, .4);
    S.e.duck = S.on ? 1 : 0; S.e.ecoute = S.mode ? 1 : 0;
    S.ecoute.gain.setTargetAtTime(S.mode ? 3.6 : 0, t, .3);
    S.amb.gain.setTargetAtTime(S.mode ? 1.2 : 3, t, .6);
  }
  function tic() {
    if (!S.pret || !S.on) return; const dt = .25; for (const v of S.voix) try { v.regler(S.e, dt); } catch (e) { console.warn('[son]', e); }
  }
  function evenement(ev) {
    if (!S.pret || !S.on || !ev) return; const t = maintenant() + .02, p = alea(-.6, .6), d = S.fx;
    switch (ev.type) {
      case 'alarme': for (let k = 0; k < 4; k++) souffle(d, t + k * .06, alea(2000, 3500), 5, .025, .008, p); break;
      case 'duel': for (let k = 0; k < 4; k++) note(d, t + k * .07, alea(500, 800), alea(300, 500), .05, .012, p, 'triangle'); break;
      case 'proie': case 'proie-rentree': note(d, t, 330, 260, .25, .012, p, 'sine', .02); break;
      case 'raid': note(d, t, 65, 55, 2.4, .03, 0, 'sine', .6); break;
      case 'averse': note(d, t, 110, 90, 1.6, .02, 0, 'sine', .4); break;
      case 'vol-nuptial': for (let k = 0; k < 8; k++) note(d, t + k * .09, 1400 + k * 90, 1700 + k * 90, .2, .006, alea(-.8, .8), 'sine', .03); break;
      case 'naissance': case 'chambre': note(d, t, 880, 1320, .3, .006, p, 'sine', .02); break;
      default: if (ev.importance >= 2) note(d, t, 523, 784, .4, .006, p, 'sine', .02);
    }
  }
  function activer(on) {
    S.on = on == null ? !S.on : !!on;
    if (S.on) { if (!creer()) { S.on = false; return false; } if (S.ctx.state === 'suspended') S.ctx.resume(); if (!S.voix.length) construire(); if (!S.tick) S.tick = setInterval(tic, 250); }
    appliquer(); return S.on;
  }
  function ecoute(on) { S.mode = on == null ? !S.mode : !!on; if (S.mode && !S.on) activer(true); else appliquer(); return S.mode; }
  function mesurer(ms) {
    return new Promise((ok) => { if (!S.analyseur) return ok({ eff: 0, crete: 0 }); const d = new Float32Array(S.analyseur.fftSize); let sum = 0, n = 0, pic = 0; const fin = performance.now() + ms; const lire = () => { S.analyseur.getFloatTimeDomainData(d); for (const v of d) { sum += v * v; n++; pic = Math.max(pic, Math.abs(v)); } if (performance.now() < fin) setTimeout(lire, 30); else ok({ eff: Math.sqrt(sum / Math.max(1, n)), crete: pic }); }; lire(); });
  }
  FOU.son = { activer, ecoute, maj, evenement, mesurer, etat: () => ({ on: S.on, ecoute: S.mode, pret: S.pret, voix: S.voix.length, scene: S.scene, e: Object.assign({}, S.e) }) };
})(window.FOU = window.FOU || {});

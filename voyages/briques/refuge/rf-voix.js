/* Le refuge vivant — rf-voix.js (agent L ; après rf-son.js et rf-langue.js)
   Les voix des créatures, synthétisées (Web Audio). Repart des voix et du ronron de l'ancien module (syllabes à
   contour, cinq timbres, souffle mêlé, ronronnement en tampons bouclés), et les met au service de la langue :
     couinement  : la syllabe chantée de l'ancien module (onde à partiels, contour, frémissement, souffle)
     soupir      : souffle filtré dont la couleur suit le contour, un peu de voix dessous
     ronronnement: onde grave à partiels, pulsée (14 à 26 battements par seconde), bruit de gorge
     grognement  : onde riche, filtrée bas, rugosité douce (≈ 35 battements par seconde) — jamais menaçant
   La taille de la créature règle tout (une grande voix est plus grave, plus lente ; un petit couine plus aigu) ;
   un individu fusionné parle avec un petit chœur (ses voix d'origine, légèrement désaccordées).

   RF.voix.jouer(enonce, creature?) → durée (s) jouée, 0 si non jouée (trop loin, trop de voix, son coupé)
       (même énoncé joué une seule fois ; si RF.on existe, les évènements 'parole' { enonce } sont joués d'office)
   RF.voix.cri(creature, type, force?, retard?) → bool   cris sans mots (l'ancien module) :
       remarque, question, surprise, timide, invite, reponse, joie, soulagement, reveil, saut, nid, rire, premier-cri
       (alias anglais : notice, question, surprise, fear, invite, answer, happy, relief, wake, leap, nest)
   RF.voix.pas(creatures)   à chaque image : ronronnements et frottements continus des 6 créatures les plus audibles ;
       lit c.ronron (0..1), c.frotte (0..1), c.roule (bool), vx/vz si présents.
   RF.voix.note(creature, note, at?)   joue une note seule (bancs)
   RF.voix.stats()
   Voix simultanées : 6 (8 pour un énoncé urgent).
*/
(function () {
  'use strict';
  const RF = (window.RF = window.RF || {});
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const TAU = Math.PI * 2;
  let H = 0x1badf00d;
  const alea = () => { H = (H + 0x6d2b79f5) | 0; let t = H; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function hacher(t) { let x = 2166136261; t = String(t); for (let i = 0; i < t.length; i++) { x ^= t.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }

  const V = { ctx: null, timbres: null, onde: {}, purr: null, actifs: [], joues: new Set(), ordreJoues: [], textures: new Map(), prochaineTexture: 0, stats: { enonces: 0, notes: 0, cris: 0, refuses: 0 } };
  const MAX_VOIX = 6;

  function pret() {
    const son = RF.son;
    if (!son || !son.actif || !son.actif()) return false;
    const C = son.contexte();
    if (V.ctx !== C) preparer(C);
    return true;
  }
  function preparer(C) {
    V.ctx = C; V.textures.clear(); V.actifs = [];
    // les cinq timbres de l'ancien module
    V.timbres = [
      [0, 1, 0.24, 0.32, 0.11, 0.09, 0.025], [0, 1, 0.45, 0.12, 0.2, 0.045, 0.045], [0, 1, 0.54, 0.27, 0.12, 0.04, 0.019],
      [0, 1, 0.3, 0.4, 0.16, 0.12, 0.03], [0, 1, 0.36, 0.15, 0.23, 0.06, 0.076],
    ].map((p) => C.createPeriodicWave(new Float32Array(p.length), Float32Array.from(p)));
    const onde = (p) => C.createPeriodicWave(new Float32Array(p.length), Float32Array.from(p));
    V.onde.ronron = onde([0, 0.34, 0.31, 0.18, 0.06, 0.11, 0.05, 0.035, 0.02]);
    const g = [0]; for (let n = 1; n <= 14; n++) g.push((1 / n) * Math.exp(-n * 0.12)); V.onde.grogne = onde(g);
    V.purr = [0, 1, 2, 3, 4].map((i) => fabriquerRonron(C, i));
  }
  // ronronnement en tampon de 2 s (l'ancien module, à l'identique)
  function fabriquerRonron(C, index) {
    const duree = 2, b = C.createBuffer(1, duree * C.sampleRate, C.sampleRate), d = b.getChannelData(0), bruit = RF.son.bruit().getChannelData(0);
    const base = [56, 68, 64, 52, 61][index], rate = [15, 18, 17, 14, 16][index];
    for (let i = 0; i < d.length; i++) {
      const t = i / C.sampleRate, ph = t * base * TAU;
      const pulse = 0.44 + 0.56 * Math.pow(0.5 + 0.5 * Math.sin(t * rate * TAU), 1.65);
      const souffle = 0.72 + 0.28 * Math.pow(Math.sin(t * TAU * 0.5), 2);
      const harm = 0.34 * Math.sin(ph) + 0.31 * Math.sin(ph * 2) + 0.18 * Math.sin(ph * 3 + 0.4) + 0.11 * Math.sin(ph * 5);
      const couture = Math.min(1, i / 900, (d.length - 1 - i) / 900);
      d[i] = (harm * pulse + bruit[i % bruit.length] * 0.32 * couture * pulse) * souffle;
    }
    return b;
  }

  // ───────────────────────── voix d'une créature ─────────────────────────
  function voixDe(c) {
    c = c || {};
    const tr = c.traits || {}, p = c.profil || c.p || {};
    const v = clamp(tr.voix != null ? tr.voix : p.voice != null ? p.voice : 0.5);
    const T = clamp(c.taille || (c.stade === 'juvenile' ? 0.6 : 1), 0.3, 2.4);
    const fT = clamp(Math.pow(T, -0.55), 0.6, 1.75);
    const juv = c.stade === 'juvenile', anc = c.stade === 'ancien';
    const base = (272 + 352 * v) * fT * (juv ? 1.06 : 1) * (anc ? 0.93 : 1);
    const h = hacher(c.id || c.nom || 'x');
    const loquace = clamp(tr.loquacite != null ? tr.loquacite : p.vocal != null ? p.vocal : 0.6);
    const choeur = c.fusion && c.fusion.membres ? Math.min(3, c.fusion.membres.length) : 1;
    return { v, T, fT, base, timbre: h % 5, juv, anc, loquace, choeur, vibrato: 10 + (h % 7), pan: 0 };
  }

  // contours (4 points) : ceux de l'ancien module, nommés par la langue
  const CONTOURS = {
    p: [1, 1.03, 1.01, 0.97], m: [0.71, 0.86, 1.08, 1.35], d: [0.88, 1.17, 0.97, 0.62], b: [0.76, 1.32, 1.18, 0.88],
    u: [1.12, 0.84, 0.88, 1.14], o: [0.71, 1.06, 1.08, 0.9],
    // ceux des cris
    rise: [0.71, 0.86, 1.08, 1.35], fall: [0.88, 1.17, 0.97, 0.62], perk: [0.76, 1.32, 1.18, 0.88], gasp: [0.8, 1.64, 1.48, 0.78],
    tremble: [1.06, 1.29, 0.94, 0.53], murmur: [0.78, 0.93, 0.87, 0.71], sigh: [0.91, 1.01, 0.81, 0.5], sustain: [0.71, 1.06, 1.08, 0.9],
  };
  function courbe(param, f0, k, at, len, ampleur) {
    const c = CONTOURS[k] || CONTOURS.p, a = ampleur == null ? 1 : ampleur, x = (r) => Math.pow(r, a);
    param.setValueAtTime(f0 * x(c[0]), at);
    param.exponentialRampToValueAtTime(f0 * x(c[1]), at + len * 0.25);
    param.exponentialRampToValueAtTime(f0 * x(c[2]), at + len * 0.62);
    param.exponentialRampToValueAtTime(f0 * x(c[3]), at + len);
  }
  const REG = { c: [0.8, 0.95, 1.12, 1.32, 1.55], s: [0.8, 0.9, 1, 1.12, 1.26], r: [0.85, 0.93, 1, 1.08, 1.18], g: [0.75, 0.88, 1, 1.15, 1.3] };

  // couinement = la syllabe de l'ancien module (voix aimée), avec le chœur pour un fusionné
  function couinement(out, at, len, f0, k, amount, air, vx, frisson) {
    const C = V.ctx, amp = C.createGain(), tone = C.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = (1600 + 950 * vx.v) * Math.sqrt(vx.fT); tone.Q.value = 0.49;
    tone.connect(amp).connect(out);
    const n = vx.choeur, oscs = [];
    for (let i = 0; i < n; i++) {
      const osc = C.createOscillator(), wob = C.createOscillator(), drift = C.createGain(), g = C.createGain();
      osc.setPeriodicWave(V.timbres[(vx.timbre + i) % 5]);
      const det = i === 0 ? 1 : Math.pow(2, (i % 2 ? 9 : -11) / 1200), dt = i * 0.009;
      courbe(osc.frequency, f0 * det, k, at + dt, len);
      wob.frequency.value = frisson || vx.vibrato; drift.gain.value = f0 * (frisson ? 0.062 : 0.019);
      wob.connect(drift).connect(osc.frequency);
      g.gain.value = 1 / Math.sqrt(n);
      osc.connect(g).connect(tone);
      wob.start(at); osc.start(at + dt); wob.stop(at + len + 0.03); osc.stop(at + len + dt + 0.025);
      oscs.push(osc);
      osc.onended = () => { osc.disconnect(); wob.disconnect(); drift.disconnect(); g.disconnect(); };
    }
    const sustain = k === 'sigh' ? 0.48 : 0.73;
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.001, amount * (1 - air * 0.47)), at + len * 0.17);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.001, amount * sustain * (1 - air * 0.52)), at + len * 0.63);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + len);
    RF.son.souffle(out, at, len, k === 'sigh' ? 640 : 920 + f0 * 0.74, amount * air * 0.87, k === 'sigh' ? 0.31 : 0.17);
    oscs[0].addEventListener('ended', () => { amp.disconnect(); tone.disconnect(); });
  }
  // soupir : souffle coloré qui suit le contour, voix douce dessous
  function soupir(out, at, len, f0, k, amount, vx) {
    const C = V.ctx;
    const centre = 520 * Math.sqrt(vx.fT) * (f0 / vx.base / 0.55 + 0.4);
    const f = RF.son.souffle(out, at, len, centre, amount, 0.3, 1.1);
    courbe(f.frequency, centre, k, at, len, 0.6);
    const o = C.createOscillator(), g = C.createGain(), lp = C.createBiquadFilter();
    o.type = 'triangle'; courbe(o.frequency, f0, k, at, len, 0.7);
    lp.type = 'lowpass'; lp.frequency.value = 1100 * Math.sqrt(vx.fT);
    o.connect(lp).connect(g).connect(out);
    const a = amount * 0.24;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(a, at + len * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.start(at); o.stop(at + len + 0.02);
    o.onended = () => { o.disconnect(); g.disconnect(); lp.disconnect(); };
  }
  // ronronnement parlé : grave, pulsé ; le contour bouge la hauteur (peu) et la pulsation (davantage)
  function ronronnement(out, at, len, h, k, amount, vx) {
    const C = V.ctx;
    const f0 = (50 + 22 * vx.v) * Math.pow(vx.T, -0.4) * REG.r[h - 1];
    const rate = [13, 16, 19, 22, 26][h - 1] * Math.pow(vx.T, -0.15);
    const o = C.createOscillator(), am = C.createGain(), lfo = C.createOscillator(), prof = C.createGain(), env = C.createGain();
    o.setPeriodicWave(V.onde.ronron); courbe(o.frequency, f0, k, at, len, 0.35);
    lfo.type = 'sine'; courbe(lfo.frequency, rate, k, at, len, 0.6);
    am.gain.value = 0.55; prof.gain.value = 0.45;
    lfo.connect(prof).connect(am.gain);
    o.connect(am); am.connect(env).connect(out);
    // bruit de gorge (audible sur les petits haut-parleurs) dans la même pulsation
    const n = C.createBufferSource(), bp = C.createBiquadFilter(), ng = C.createGain();
    n.buffer = RF.son.bruit(); bp.type = 'bandpass'; bp.frequency.value = 380 * Math.sqrt(vx.fT); bp.Q.value = 0.8; ng.gain.value = 0.55;
    n.connect(bp).connect(ng).connect(am);
    env.gain.setValueAtTime(0.0001, at); env.gain.exponentialRampToValueAtTime(amount, at + Math.min(0.08, len * 0.25));
    env.gain.setValueAtTime(amount, at + len * 0.7); env.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.start(at); lfo.start(at); n.start(at, alea() * 1.8, len + 0.03);
    o.stop(at + len + 0.03); lfo.stop(at + len + 0.03);
    o.onended = () => { o.disconnect(); am.disconnect(); lfo.disconnect(); prof.disconnect(); env.disconnect(); n.disconnect(); bp.disconnect(); ng.disconnect(); };
  }
  // grognement doux : onde riche filtrée bas, rugosité légère (comme un petit cochon d'Inde content)
  function grognement(out, at, len, f0, k, amount, vx) {
    const C = V.ctx, lp = C.createBiquadFilter(), am = C.createGain(), rug = C.createOscillator(), rp = C.createGain(), env = C.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 820 * Math.sqrt(vx.fT); lp.Q.value = 0.9;
    rug.frequency.value = 34 * Math.pow(vx.T, -0.2); am.gain.value = 0.6; rp.gain.value = 0.4;
    rug.connect(rp).connect(am.gain);
    lp.connect(am).connect(env).connect(out);
    const oscs = [];
    for (let i = 0; i < vx.choeur; i++) {
      const o = C.createOscillator(), g = C.createGain();
      o.setPeriodicWave(V.onde.grogne);
      courbe(o.frequency, f0 * (i ? Math.pow(2, (i % 2 ? 12 : -14) / 1200) : 1), k, at, len, 0.5);
      g.gain.value = 1 / Math.sqrt(vx.choeur); o.connect(g).connect(lp);
      o.start(at); o.stop(at + len + 0.03); oscs.push(o);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    }
    env.gain.setValueAtTime(0.0001, at); env.gain.exponentialRampToValueAtTime(amount, at + Math.min(0.03, len * 0.2));
    env.gain.exponentialRampToValueAtTime(amount * 0.6, at + len * 0.6); env.gain.exponentialRampToValueAtTime(0.0001, at + len);
    RF.son.souffle(out, at, len, 700 * Math.sqrt(vx.fT), amount * 0.25, 0.2);
    rug.start(at); rug.stop(at + len + 0.03);
    oscs[0].addEventListener('ended', () => { lp.disconnect(); am.disconnect(); rug.disconnect(); rp.disconnect(); env.disconnect(); });
  }
  // niveaux par genre (réglés au banc hors ligne pour des sonies voisines)
  const NIVEAU = { c: 0.105, s: 0.55, r: 0.15, g: 0.17 };
  const AIR = { c: 0.13, s: 0.7, r: 0.2, g: 0.25 };

  function jouerNote(out, at, n, vx) {
    const reps = n.n || 1, dr = n.dr, ecart = n.ecart || dr * 0.5;
    const h = clamp(n.h | 0, 1, 5), force = clamp(n.force == null ? 1 : n.force, 0, 1.6);
    for (let i = 0; i < reps; i++) {
      const t = at + i * (dr + ecart), jitter = n.babil ? 0.93 + alea() * 0.16 : 0.985 + alea() * 0.03;
      const a = NIVEAU[n.genre] * force * (0.56 + 0.44 * vx.loquace) * (i ? 0.92 : 1) * (n.babil ? 0.9 : 1);
      if (n.genre === 'c') couinement(out, t, dr, vx.base * REG.c[h - 1] * 1.25 * jitter, n.k, a, AIR.c + (n.babil ? 0.1 : 0), vx);
      else if (n.genre === 's') soupir(out, t, dr, vx.base * 0.55 * REG.s[h - 1] * jitter, n.k, a, vx);
      else if (n.genre === 'r') ronronnement(out, t, dr, h, n.k, a, vx);
      else grognement(out, t, dr, vx.base * 0.32 * REG.g[h - 1] * jitter, n.k, a, vx);
      V.stats.notes++;
    }
    return reps * dr + (reps - 1) * ecart;
  }

  // ───────────────────────── énoncés ─────────────────────────
  function trouver(id) { const m = RF.monde; return m && m.creatures ? m.creatures.find((c) => c.id === id) : null; }
  function nettoyerActifs(now) { V.actifs = V.actifs.filter((a) => a.fin > now); }
  function jouer(enonce, creature, options) {
    if (!enonce || !enonce.sons || !pret()) return 0;
    if (V.joues.has(enonce.id)) return 0;
    V.joues.add(enonce.id); V.ordreJoues.push(enonce.id); if (V.ordreJoues.length > 300) V.joues.delete(V.ordreJoues.shift());
    const c = creature || trouver(enonce.locuteur) || { x: enonce.x, z: enonce.z };
    const x = Number.isFinite(c.x) ? c.x : enonce.x || 0, z = Number.isFinite(c.z) ? c.z : enonce.z || 0;
    const C = V.ctx, now = C.currentTime;
    nettoyerActifs(now);
    const aud = RF.son.audibilite(x, z) * (enonce.urgence > 0.5 ? 1.4 : 1);
    const limite = enonce.urgence > 0.5 ? MAX_VOIX + 2 : MAX_VOIX;
    if (aud < 0.035 || V.actifs.length >= limite) { V.stats.refuses++; return 0; }
    const vx = voixDe(c), sp = RF.son.spatial(x, z, RF.son.bus.voix);
    const at = now + 0.01 + ((options && options.retard) || 0);
    let fin = 0;
    for (const n of enonce.sons) fin = Math.max(fin, n.t + jouerNote(sp.entree, at + n.t, n, vx));
    V.actifs.push({ id: enonce.id, fin: at + fin + 0.1, x, z, sp, c });
    RF.son.apres(at + fin + 0.4, () => sp.liberer());
    V.stats.enonces++;
    return fin;
  }
  function note(c, n, retard) {
    if (!pret()) return 0;
    const sp = RF.son.spatial(c.x || 0, c.z || 0, RF.son.bus.voix), at = V.ctx.currentTime + 0.01 + (retard || 0);
    const d = jouerNote(sp.entree, at, Object.assign({ dr: (RF.langue && RF.langue.DR ? RF.langue.DR[n.genre][n.d || 'm'] : 0.2), force: 1 }, n), voixDe(c));
    RF.son.apres(at + d + 0.4, () => sp.liberer());
    return d;
  }

  // ───────────────────────── cris (l'ancien module) ─────────────────────────
  const CRIS = {
    remarque: { air: 0.13, phrases: [[[0, 0.105, 0.94, 'perk', 0.92], [0.16, 0.14, 1.03, 'rise', 0.76]], [[0, 0.125, 1.04, 'rise', 0.64]]] },
    question: { air: 0.1, phrases: [[[0, 0.11, 0.8, 'murmur', 0.77], [0.18, 0.21, 1, 'rise', 1]], [[0, 0.1, 0.95, 'perk', 0.69], [0.14, 0.085, 0.83, 'murmur', 0.6], [0.26, 0.19, 1.01, 'rise', 0.9]]] },
    surprise: { air: 0.31, shake: 32, phrases: [[[0, 0.145, 1.14, 'gasp', 1.31], [0.15, 0.095, 0.91, 'fall', 0.63]], [[0, 0.19, 1.23, 'gasp', 1.26]]] },
    timide: { air: 0.49, shake: 36, phrases: [[[0, 0.135, 0.99, 'tremble', 1.04], [0.18, 0.16, 0.78, 'tremble', 0.63], [0.39, 0.18, 0.67, 'sigh', 0.47]], [[0, 0.24, 0.89, 'tremble', 0.88], [0.29, 0.13, 0.72, 'sigh', 0.61]]] },
    invite: { air: 0.12, phrases: [[[0, 0.12, 0.87, 'perk', 0.96], [0.155, 0.1, 1.15, 'perk', 1], [0.31, 0.24, 0.96, 'rise', 0.86]], [[0, 0.2, 0.91, 'sustain', 0.86], [0.27, 0.09, 1.12, 'perk', 1], [0.4, 0.2, 1.06, 'rise', 0.89]]] },
    reponse: { air: 0.14, phrases: [[[0, 0.13, 1.02, 'perk', 1], [0.19, 0.18, 0.86, 'fall', 0.82]], [[0, 0.105, 1.06, 'perk', 0.83], [0.145, 0.09, 0.96, 'perk', 0.78], [0.28, 0.19, 0.8, 'fall', 0.84]]] },
    joie: { air: 0.18, phrases: [[[0, 0.11, 0.97, 'perk', 0.92], [0.12, 0.08, 1.1, 'perk', 0.8], [0.23, 0.2, 0.88, 'murmur', 0.72]], [[0, 0.18, 0.95, 'sustain', 0.92], [0.24, 0.15, 0.82, 'fall', 0.72]]] },
    soulagement: { air: 0.76, phrases: [[[0, 0.38, 0.77, 'sigh', 0.82]], [[0, 0.15, 0.84, 'murmur', 0.62], [0.16, 0.27, 0.68, 'sigh', 0.69]]] },
    reveil: { air: 0.51, phrases: [[[0, 0.26, 0.68, 'sustain', 0.75], [0.29, 0.15, 0.82, 'fall', 0.65]], [[0, 0.39, 0.73, 'sigh', 0.8]]] },
    saut: { air: 0.2, phrases: [[[0, 0.16, 0.95, 'perk', 1.07]], [[0, 0.1, 1.07, 'perk', 1.01], [0.12, 0.085, 0.92, 'fall', 0.63]]] },
    nid: { air: 0.45, phrases: [[[0, 0.31, 0.7, 'murmur', 0.81]], [[0, 0.18, 0.74, 'murmur', 0.69], [0.22, 0.27, 0.67, 'sigh', 0.63]]] },
    // nouveaux : le petit rire de la chatouille, le premier cri d'un nouveau-né
    rire: { air: 0.3, phrases: [[[0, 0.07, 1.2, 'perk', 0.9], [0.09, 0.07, 1.12, 'perk', 0.85], [0.18, 0.07, 1.05, 'perk', 0.8], [0.27, 0.07, 0.98, 'perk', 0.72], [0.36, 0.16, 0.86, 'fall', 0.6]], [[0, 0.08, 1.15, 'perk', 0.9], [0.1, 0.08, 1.02, 'perk', 0.8], [0.2, 0.08, 1.1, 'perk', 0.8], [0.3, 0.18, 0.9, 'sigh', 0.6]]] },
    'premier-cri': { air: 0.22, phrases: [[[0, 0.12, 1.3, 'rise', 0.7], [0.2, 0.18, 1.2, 'murmur', 0.55]]] },
  };
  const ALIAS_CRIS = { notice: 'remarque', fear: 'timide', answer: 'reponse', happy: 'joie', relief: 'soulagement', wake: 'reveil', leap: 'saut', nest: 'nid' };
  const dernierCri = new Map();
  function cri(c, type, force, retard) {
    if (!c || !pret()) return false;
    const cle = ALIAS_CRIS[type] || type, call = CRIS[cle];
    if (!call) return false;
    const x = c.x || 0, z = c.z || 0;
    const aud = RF.son.audibilite(x, z);
    const C = V.ctx, at = C.currentTime + 0.007 + (retard || 0);
    nettoyerActifs(C.currentTime);
    const urgent = cle === 'surprise' || cle === 'timide';
    if (aud < 0.035 || V.actifs.length >= MAX_VOIX + (urgent ? 2 : 0)) { V.stats.refuses++; return false; }
    if (at - (dernierCri.get(c.id) || -10) < (urgent ? 0.18 : 0.4)) return false;
    dernierCri.set(c.id, at);
    const vx = voixDe(c), s = clamp(force == null ? 0.7 : force, 0, 1.4);
    const version = call.phrases.length > 1 && alea() < 0.34 ? 1 : (hacher(c.id) % call.phrases.length);
    const rythme = [0.85, 1.13, 0.97, 1.2, 0.91][vx.timbre] * (0.93 + alea() * 0.15) * Math.pow(vx.T, 0.15);
    const base = vx.base * (0.93 + alea() * 0.15);
    const amount = (0.026 + s * 0.054) * (0.56 + vx.loquace * 0.44) * 1.24;
    const sp = RF.son.spatial(x, z, RF.son.bus.voix);
    let fin = 0;
    for (const [t0, d, reg, k, w] of call.phrases[version]) {
      couinement(sp.entree, at + t0 * rythme, d * rythme, base * reg, k, amount * w, call.air, vx, call.shake);
      fin = Math.max(fin, (t0 + d) * rythme);
    }
    V.actifs.push({ id: 'cri', fin: at + fin, x, z });
    RF.son.apres(at + fin + 0.3, () => sp.liberer());
    V.stats.cris++;
    return true;
  }

  // ───────────────────────── ronron et frottement continus ─────────────────────────
  function pas(creatures, monde) {
    if (typeof creatures === 'number') creatures = (monde || RF.monde || {}).creatures;   // pas(dt, monde) accepté
    if (!pret()) { if (V.textures.size) arreterTextures(); return; }
    const C = V.ctx, now = C.currentTime;
    if (now < V.prochaineTexture) return;
    V.prochaineTexture = now + 0.043;
    const liste = [];
    for (const c of creatures || []) {
      const ron = clamp(c.ronron || 0), sp = Math.hypot(c.vx || 0, c.vz || 0);
      const fr = clamp(c.frotte != null ? c.frotte : (c.roule ? 0.23 + sp * 0.32 : 0));
      if (ron + fr < 0.025) continue;
      const a = RF.son.audibilite(c.x, c.z) * (ron + fr);
      if (a > 0.01) liste.push({ c, ron, fr, a, sp });
    }
    liste.sort((p, q) => q.a - p.a);
    const garder = new Set(liste.slice(0, 6).map((e) => e.c.id));
    for (const [id, t] of V.textures) if (!garder.has(id)) { finirTexture(t, now); V.textures.delete(id); }
    for (const e of liste.slice(0, 6)) {
      let t = V.textures.get(e.c.id);
      if (!t) { t = creerTexture(e.c); V.textures.set(e.c.id, t); }
      const vx = voixDe(e.c);
      t.voix.gain.setTargetAtTime(e.ron * 0.102 * (0.6 + 0.4 * vx.loquace), now, 0.095);
      t.grain.gain.setTargetAtTime(e.fr * 0.16, now, 0.071);
      t.band.frequency.setTargetAtTime((e.c.roule ? 655 : 980) + 520 * e.fr, now, 0.07);
      t.purr.playbackRate.setTargetAtTime((0.87 + vx.v * 0.29) * Math.pow(vx.T, -0.4), now, 0.08);
      t.sp1.regler(e.c.x, e.c.z, true); t.sp2.regler(e.c.x, e.c.z, true);
      if (e.c.roule && e.sp > 0.18 && now > t.prochainRoule && (e.c.y || 0) < 0.045) { t.prochainRoule = now + 0.32 + alea() * 0.16; RF.son.choc('roule', e.c.x, e.c.z, clamp(e.sp * 0.42), vx.T); }
    }
  }
  function creerTexture(c) {
    const C = V.ctx, vx = voixDe(c), i = vx.timbre;
    const purr = C.createBufferSource(), bruit = C.createBufferSource(), band = C.createBiquadFilter(), voix = C.createGain(), grain = C.createGain();
    const sp1 = RF.son.spatial(c.x, c.z, RF.son.bus.voix), sp2 = RF.son.spatial(c.x, c.z, RF.son.bus.effets);
    voix.gain.value = 0; grain.gain.value = 0;
    purr.buffer = V.purr[i]; purr.loop = true;
    bruit.buffer = RF.son.bruit(); bruit.loop = true; bruit.loopStart = 0.08; bruit.loopEnd = 2.83;
    band.type = 'bandpass'; band.frequency.value = 820; band.Q.value = 0.62;
    purr.connect(voix).connect(sp1.entree); bruit.connect(band).connect(grain).connect(sp2.entree);
    purr.start(0, i * 0.29); bruit.start(0, 0.21 + i * 0.43);
    return { purr, bruit, band, voix, grain, sp1, sp2, prochainRoule: 0 };
  }
  function finirTexture(t, now) {
    t.voix.gain.setTargetAtTime(0, now, 0.05); t.grain.gain.setTargetAtTime(0, now, 0.05);
    t.purr.stop(now + 0.3); t.bruit.stop(now + 0.3);
    t.bruit.onended = () => { t.purr.disconnect(); t.bruit.disconnect(); t.band.disconnect(); t.voix.disconnect(); t.grain.disconnect(); t.sp1.liberer(); t.sp2.liberer(); };
  }
  function arreterTextures() { if (!V.ctx) return; const now = V.ctx.currentTime; for (const t of V.textures.values()) finirTexture(t, now); V.textures.clear(); }

  // branchement sur le bus d'évènements : un évènement 'parole' { enonce } est joué
  let branche = false;
  function brancher() { if (branche || !RF.on) return; branche = true; RF.on('parole', (e) => { if (e && e.enonce) jouer(e.enonce); }); }
  brancher();
  if (typeof window.addEventListener === 'function') window.addEventListener('load', brancher);

  RF.voix = {
    jouer, cri, pas, note, voixDe, arreterTextures, CRIS, CONTOURS, NIVEAU,
    stats: () => Object.assign({ actives: V.actifs.length, textures: V.textures.size }, V.stats),
    graine(g) { H = g | 0; },
  };
})();

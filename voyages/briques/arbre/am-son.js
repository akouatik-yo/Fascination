/* Arbre-Monde — am-son.js : tous les bruits d'un logis, synthétisés. Derrière la vitre tout est étouffé ; l'œil collé, tout s'éclaircit.
   const s = AM.Son() ; s.ouvrir() (au premier toucher) ; s.vitre(0..1) ; s.jouer('tic', { x, f, v }) ; s.voix('hm' | 'oh' | 'soupir' …) */
(function () {
  'use strict';
  const AM = window.AM;
  AM.Son = () => {
    const s = { pret: false, coupe: false, journal: [] }; let c, entree, vitre, gain, bruit, proche = 0; const al = AM.hasard(5);
    s.ouvrir = () => {
      if (c) { if (c.state === 'suspended') c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A(); s.ctx = c; entree = c.createGain(); vitre = c.createBiquadFilter(); vitre.type = 'lowpass'; vitre.Q.value = .4; gain = c.createGain();
      const r = c.createConvolver(), n = c.sampleRate * .55 | 0, b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const a = .25 + .6 * i / n; y += ((al() * 2 - 1) - y) * (1 - a); d[i] = y * Math.exp(-i / n * 6.5); } } r.buffer = b; const h = c.createGain(); h.gain.value = .55; entree.connect(vitre); entree.connect(r); r.connect(h); h.connect(vitre);
      const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 5; vitre.connect(gain); gain.connect(k); k.connect(c.destination); bruit = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = al() * 2 - 1; s.pret = true; s.vitre(proche, 0);
    };
    // dehors : l'air de la nuit, des feuilles, un grillon, parfois une chouette ; les vies des autres n'arrivent qu'en sourdine
    let air = null, feu = null, gr = 0; s.dehors = (k, dt = 0) => {
      if (!c) return; if (!air) { const f = (type, hz, Q) => { const q = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); q.buffer = bruit; q.loop = true; l.type = type; l.frequency.value = hz; l.Q.value = Q; g.gain.value = 0; q.connect(l); l.connect(g); g.connect(c.destination); q.start(); return g.gain; }; air = f('lowpass', 260, .6); feu = f('bandpass', 2600, .5); }
      const t = c.currentTime, v = s.coupe ? 0 : k; air.setTargetAtTime(v * (.055 + .030 * Math.sin(t * .21) * Math.sin(t * .083)), t, .6); feu.setTargetAtTime(v * .010 * Math.max(0, .35 + Math.sin(t * .17) * Math.sin(t * .31)), t, .5);
      gr -= dt; if (v > .2 && gr < 0) { const o = c.createStereoPanner(); o.pan.value = al() * 1.6 - .8; const g = c.createGain(); g.gain.value = v; o.connect(g); g.connect(c.destination); if (al() < .18) { gr = 7 + al() * 9; for (const [d, a, b, l] of [[0, 392, 370, .28], [.42, 370, 330, .62]]) { ton(o, t + d, a, l, .030, 'sine', b); souffle(o, t + d, l, .006, a * 2, 6); } } else { gr = 1.5 + al() * 4; const n = 3 + (al() * 5 | 0), f = 3900 + al() * 500; for (let i = 0; i < n; i++) ton(o, t + i * .085, f, .035, .010, 'sine'); } } };
    s.vitre = (k, t = .25) => { proche = k; if (!c) return; vitre.frequency.setTargetAtTime(900 * Math.pow(13, k), c.currentTime, t); gain.gain.setTargetAtTime(s.coupe ? 0 : 1.1 + 1.3 * k, c.currentTime, t); };
    s.couper = (o) => { s.coupe = o; s.vitre(proche, .05); };
    const pan = (x) => { const p = c.createStereoPanner(); p.pan.value = Math.max(-.8, Math.min(.8, (x || 0) * .5)); p.connect(entree); return p; };
    const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); };
    const ton = (o, t, f, d, v, type = 'sine', f2) => { const q = c.createOscillator(), g = c.createGain(); q.type = type; q.frequency.setValueAtTime(f, t); if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, .003, d, v); q.connect(g); g.connect(o); q.start(t); q.stop(t + d + .05); return q; };
    const souffle = (o, t, d, v, f, Q = 1, type = 'bandpass', f2, a = .004) => { const q = c.createBufferSource(), g = c.createGain(), l = c.createBiquadFilter(); q.buffer = bruit; q.loop = true; l.type = type; l.Q.value = Q; l.frequency.setValueAtTime(f, t); if (f2) l.frequency.exponentialRampToValueAtTime(f2, t + d); env(g, t, a, d, v); q.connect(l); l.connect(g); g.connect(o); q.start(t, al() * 1.5); q.stop(t + d + a + .05); };
    const B = {
      tic: (o, t, p) => { const f = p.f || 2200; souffle(o, t, .022, .30 * p.v, f, 6); ton(o, t, f * .42, .03, .05 * p.v); },
      cloche: (o, t, p) => { const f = p.f || 620; [[1, 1, 1.8], [2.02, .5, 1.2], [2.76, .32, .9], [5.4, .18, .35], [.5, .25, 1.4]].forEach(([m, v, d]) => ton(o, t, f * m, d, .085 * v * p.v)); souffle(o, t, .012, .1 * p.v, f * 5, 2); },
      coucou: (o, t, p) => { for (const [k, f] of [[0, 784], [.34, 622]]) { ton(o, t + k, f, .30, .13 * p.v, 'triangle'); ton(o, t + k, f * 2, .22, .03 * p.v); souffle(o, t + k, .2, .05 * p.v, f * 2, 3); } },
      declic: (o, t, p) => { souffle(o, t, .03, .35 * p.v, 1500, 3); ton(o, t, 240, .05, .12 * p.v); ton(o, t + .012, 900, .03, .05 * p.v, 'square'); },
      pas: (o, t, p) => { ton(o, t, 92 + al() * 18, .09, .20 * p.v, 'sine', 52); souffle(o, t, .05, .05 * p.v, 420, .8, 'lowpass'); if (al() < .12) ton(o, t + .05, 300 + al() * 120, .16, .012, 'sawtooth', 230); },
      tasse: (o, t, p) => { const f = (p.f || 2350) * (1 + (al() - .5) * .08); [[1, 1, .22], [1.74, .6, .14], [2.9, .35, .09]].forEach(([m, v, d]) => ton(o, t, f * m, d, .05 * v * p.v)); },
      the: (o, t, p) => { const d = p.d || 1.6; souffle(o, t, d, .09 * p.v, 900, 1.2, 'bandpass', 1700, .12); for (let i = 0; i < d * 16; i++) { const u = al() * d; ton(o, t + u, 420 + 500 * u / d + al() * 260, .035, .03 * p.v, 'sine', 900 + 700 * u / d); } },
      croc: (o, t, p) => { for (let i = 0; i < 5; i++) souffle(o, t + i * .022 + al() * .012, .025, .22 * p.v, 1700 + al() * 2400, 1.6); },
      gorge: (o, t, p) => { ton(o, t, 190, .09, .10 * p.v, 'sine', 320); ton(o, t + .1, 150, .08, .06 * p.v, 'sine', 90); },
      tissu: (o, t, p) => { souffle(o, t, p.d || .7, .10 * p.v, 1400, .7, 'bandpass', 2600, .10); for (let i = 0; i < 9; i++) ton(o, t + i * (p.d || .7) / 9, 2600 + al() * 1400, .04, .012 * p.v); },
      plumeau: (o, t, p) => souffle(o, t, .16, .05 * p.v, 3200, .9, 'bandpass', 2200, .03),
      toc: (o, t, p) => { ton(o, t, 310, .05, .22 * p.v, 'sine', 210); souffle(o, t, .02, .2 * p.v, 1900, 2); },
      hop: (o, t, p) => { ton(o, t, 130, .14, .25 * p.v, 'sine', 60); souffle(o, t, .09, .1 * p.v, 500, .8, 'lowpass'); },
      ecorce: (o, t, p) => { for (let i = 0; i < 9; i++) souffle(o, t + i * .13 + al() * .05, .16, .035 * p.v, 700 + al() * 900, .8, 'bandpass', 500, .03); },
      pouf: (o, t, p) => { souffle(o, t, .16, .16 * p.v, 620, .7, 'lowpass', 260); ton(o, t, 105, .12, .12 * p.v, 'sine', 58); },
      soufflet: (o, t, p) => { souffle(o, t, .75, .10 * p.v, 2200, 1.2, 'bandpass', 500, .02); ton(o, t, 620, .7, .03 * p.v, 'triangle', 180); },
      // la voix d'un nouk : de petites notes rondes, soufflées, jamais un mot
      nouk: (o, t, p) => { const f = p.f || 440, n = (k, a, b, d, v = .075) => { ton(o, t + k, a, d, v * p.v, 'triangle', b); ton(o, t + k, a * 2.01, d * .6, v * .18 * p.v, 'sine', b * 2); souffle(o, t + k, d * .7, .012 * p.v, a * 2.5, 4); }; ({ pou: () => n(0, f * .9, f * 1.12, .16), hop: () => n(0, f * .8, f * 1.5, .11, .05), pi: () => { n(0, f * 1.9, f * 2.2, .07, .05); n(.09, f * 2.1, f * 1.7, .09, .05); }, hein: () => n(0, f, f * 1.6, .26), hic: () => n(0, f * 1.3, f * 2.3, .07, .09), rit: () => { for (let i = 0; i < 4; i++) n(i * .085, f * (1.5 - i * .08), f * (1.35 - i * .08), .07, .05); }, couic: () => { n(0, f * 2.4, f * 1.5, .22, .05); }, la: () => n(0, f, f * 1.005, p.d || .4, .07), ronfle: () => { n(0, f * .5, f * .46, .7, .05); souffle(o, t, .8, .03 * p.v, 500, .8, 'bandpass', 900, .3); } }[p.m] || (() => n(0, f, f, .15)))(); },
      papier: (o, t, p) => { for (let i = 0; i < 4; i++) souffle(o, t + i * .07 + al() * .03, .05, .07 * p.v, 3200 + al() * 2200, 1.3, 'bandpass', 2400, .01); },
      porte: (o, t, p) => { ton(o, t, 230, .28, .03 * p.v, 'sawtooth', 150); if (p.claque) { ton(o, t + .02, 95, .18, .35 * p.v, 'sine', 48); souffle(o, t + .02, .06, .25 * p.v, 700, .8, 'lowpass'); } else { ton(o, t + .3, 130, .08, .12 * p.v, 'sine', 80); } },
      eau: (o, t, p) => { const d = p.d || 1.4; souffle(o, t, d, .05 * p.v, 2600, .8, 'bandpass', 3000, .15); for (let i = 0; i < d * 22; i++) ton(o, t + al() * d, 900 + al() * 1500, .03, .018 * p.v, 'sine', 1400 + al() * 1500); },
      atchoum: (o, t, p) => { souffle(o, t, .30, .06 * p.v, 900, 1, 'bandpass', 1900, .22); souffle(o, t + .36, .16, .30 * p.v, 2400, .7, 'bandpass', 1200); ton(o, t + .36, 420, .14, .10 * p.v, 'triangle', 210); },
      galet: (o, t, p) => { ton(o, t, 1250, .03, .16 * p.v, 'sine', 980); souffle(o, t, .018, .22 * p.v, 2600, 2); },
      roule: (o, t, p) => { for (let i = 0; i < 9; i++) { const u = .07 * i + .003 * i * i; ton(o, t + u, 1000 - i * 25, .022, .06 * p.v * (1 - i / 10), 'sine', 850); } },
      crayon: (o, t, p) => { for (let i = 0; i < 6; i++) souffle(o, t + i * .11 + al() * .03, .07, .035 * p.v, 3800, 1.4, 'bandpass', 3000, .01); },
      bouchon: (o, t, p) => { ton(o, t, 380, .07, .30 * p.v, 'sine', 760); souffle(o, t, .03, .2 * p.v, 1500, 1); },
      lumiere: (o, t, p) => { [660, 880, 1175, 1568].forEach((f, i) => ton(o, t + i * .09, f, .9, .030 * p.v)); },
      bois: (o, t, p) => { ton(o, t, 190 + al() * 30, .4, .02 * p.v, 'sawtooth', 130); },
    };
    s.jouer = (n, p = {}) => { s.journal.push(n); if (s.journal.length > 60) s.journal.shift(); if (!s.pret || s.coupe || !B[n]) return; B[n](pan(p.x), c.currentTime + .005 + (p.dans || 0), { v: 1, ...p }); };
    // la voix du blaireau : une source grave et trois formants ; des humeurs, jamais des mots
    const F = { m: [[240, 1, 5], [900, .10, 7], [2100, .03, 8]], o: [[430, 1, 6], [780, .6, 7], [2300, .06, 8]], a: [[680, 1, 6], [1120, .7, 7], [2400, .14, 8]], e: [[460, 1, 6], [1700, .5, 8], [2450, .2, 8]] };
    let haut = 1, doux = 1; const syl = (o, t, f0, f1, d, v, k) => { f0 *= haut; f1 *= haut; v *= doux; const q = c.createOscillator(), g = c.createGain(), w = c.createOscillator(), wg = c.createGain(); q.type = 'sawtooth'; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + d); w.frequency.value = 6.2; wg.gain.value = f0 * .018; w.connect(wg); wg.connect(q.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.05, d * .3)); g.gain.setValueAtTime(v, t + d * .55); g.gain.linearRampToValueAtTime(0, t + d); for (const [f, a, Q] of F[k]) { const b = c.createBiquadFilter(), h = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (1.08 * (1 + (haut - 1) * .35)); b.Q.value = Q; h.gain.value = a; q.connect(b); b.connect(h); h.connect(g); } g.connect(o); q.start(t); w.start(t); q.stop(t + d + .05); w.stop(t + d + .05); };
    const H = {
      hm: (o, t) => { syl(o, t, 118, 132, .22, .6, 'm'); }, hmhm: (o, t) => { syl(o, t, 124, 118, .16, .6, 'm'); syl(o, t + .22, 138, 112, .28, .7, 'm'); }, hein: (o, t) => syl(o, t, 120, 178, .30, .5, 'e'), oh: (o, t) => syl(o, t, 168, 128, .34, .6, 'o'), ah: (o, t) => syl(o, t, 190, 250, .16, .7, 'a'),
      ronchon: (o, t) => { let u = t; for (let i = 0; i < 5; i++) { const d = .09 + al() * .09; syl(o, u, 96 + al() * 26, 92 + al() * 20, d, .5, 'moea'[al() * 4 | 0]); u += d + .02 + al() * .03; } }, soupir: (o, t) => { souffle(o, t, .95, .11, 900, .7, 'bandpass', 380, .22); syl(o, t + .1, 128, 92, .6, .16, 'm'); }, miam: (o, t) => { syl(o, t, 130, 150, .16, .5, 'm'); syl(o, t + .2, 156, 122, .34, .5, 'm'); }, snif: (o, t) => { souffle(o, t, .09, .09, 2600, 1.2, 'bandpass', 1800, .02); souffle(o, t + .14, .10, .08, 2600, 1.2, 'bandpass', 1900, .02); },
      siffle: (o, t) => { let u = t; for (const [f, d] of [[1175, .22], [1319, .16], [1480, .30], [1319, .16], [1175, .18], [988, .36]]) { ton(o, u, f * (1 + (al() - .5) * .025), d * 1.1, .035, 'sine'); souffle(o, u, d, .012, f, 9); u += d; } }, rit: (o, t) => { for (let i = 0; i < 4; i++) syl(o, t + i * .13, 170 - i * 9, 140 - i * 8, .09, .45, 'e'); },
      chantonne: (o, t) => { let u = t; for (const [f, d] of [[131, .32], [147, .2], [165, .32], [147, .2], [131, .5]]) { syl(o, u, f, f * .99, d * .92, .42, 'm'); u += d; } },
    };
    s.voix = (n, x = 0, dans = 0, q = {}) => { s.journal.push('voix:' + n); if (!s.pret || s.coupe || !H[n]) return; const g = c.createGain(); g.gain.value = .5; g.connect(pan(x)); haut = q.haut || 1; doux = q.doux || 1; H[n](g, c.currentTime + .01 + dans); };
    return s;
  };
})();

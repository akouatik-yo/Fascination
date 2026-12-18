// Résonance — musiques de synthèse de l'appareil (Orbites et les cinq démos), calculées échantillon par échantillon.
(function (R) {
  "use strict";

  const CATALOGUE_DEMOS = [
    {
      id: "aube",
      name: "Aube minérale",
      subtitle: "Étude de motif · 44 s",
      description:
        "Une nappe s’ouvre, un motif de bois revient, le pouls se déplace, puis tout s’interrompt. Un peu de silence avant la dernière résonance.",
      duration: 44,
      kind: "Musique générative",
      palette: "ember",
    },
    {
      id: "pluie",
      name: "Pluie sur le zinc",
      subtitle: "Ambiance · 30 s",
      description:
        "Une texture presque immobile, des gouttes aléatoires et un grondement lointain. Le tempo et la hauteur restent volontairement indéterminés.",
      duration: 30,
      kind: "Sons du quotidien",
      palette: "mint",
    },
    {
      id: "impacts",
      name: "Trois matières",
      subtitle: "Percussions · 16 s",
      description:
        "Bois, métal, pierre. Trois attaques très brèves séparées par de longs silences : le cas idéal pour regarder les crêtes et les traînées.",
      duration: 16,
      kind: "Impacts isolés",
      palette: "lichen",
    },
    {
      id: "voix",
      name: "Voix témoin",
      subtitle: "Voix de synthèse · 18 s",
      description:
        "Une voix fabriquée de formants, avec souffle, vibrato et respirations. Elle teste la reconnaissance de la parole quand le modèle n’est qu’heuristique.",
      duration: 18,
      kind: "Voix",
      palette: "sky",
    },
    {
      id: "piece",
      name: "Pièce vide",
      subtitle: "Silence habité · 20 s",
      description:
        "Le souffle d’une pièce à −66 dB, un craquement lointain vers 9 s, rien d’autre. Tout doit rester indéterminé — sauf la présence du silence.",
      duration: 20,
      kind: "Silence",
      palette: "stone",
    },
  ];
  function hasardGraine(n) {
    let i = n >>> 0;
    return () => {
      i += 1831565813;
      let r = i;
      return (
        (r = Math.imul(r ^ (r >>> 15), r | 1)),
        (r ^= r + Math.imul(r ^ (r >>> 7), r | 61)),
        ((r ^ (r >>> 14)) >>> 0) / 4294967296
      );
    };
  }
  function bruitStereo(n, i = 2.2, r = 3) {
    const o = Math.floor(n.sampleRate * i),
      l = n.createBuffer(2, o, n.sampleRate);
    for (let s = 0; s < 2; s++) {
      const d = l.getChannelData(s),
        f = hasardGraine(r + s * 19);
      for (let g = 0; g < o; g++) d[g] = f() * 2 - 1;
    }
    return l;
  }
  async function genererAube() {
    const r = new OfflineAudioContext(2, Math.ceil(1940400), 44100),
      o = r.createGain();
    (o.gain.setValueAtTime(1e-4, 0),
      o.gain.exponentialRampToValueAtTime(0.72, 2.5),
      o.gain.setValueAtTime(0.72, 39.5),
      o.gain.exponentialRampToValueAtTime(1e-4, 43.8));
    const l = r.createDynamicsCompressor();
    ((l.threshold.value = -16), (l.ratio.value = 3), o.connect(l), l.connect(r.destination));
    const s = r.createDelay(2);
    s.delayTime.value = 0.39;
    const d = r.createGain();
    d.gain.value = 0.3;
    const f = r.createBiquadFilter();
    ((f.type = "lowpass"), (f.frequency.value = 2350));
    const g = r.createGain();
    ((g.gain.value = 0.24), s.connect(f).connect(d).connect(s), s.connect(g).connect(o));
    const m = bruitStereo(r, 2.4, 8),
      p = (B, C = 0.22, E = 1) => {
        if (E > 0) {
          const L = r.createGain();
          ((L.gain.value = E), B.connect(L).connect(o));
        }
        if (C > 0) {
          const L = r.createGain();
          ((L.gain.value = C), B.connect(L).connect(s));
        }
      },
      u = (B, C, E, L = 0.04) => {
        B.forEach((R, j) => {
          const V = r.createOscillator();
          ((V.type = j % 3 === 0 ? "triangle" : "sine"),
            (V.frequency.value = R),
            (V.detune.value = (j - 1) * 4));
          const W = r.createBiquadFilter();
          ((W.type = "lowpass"),
            W.frequency.setValueAtTime(480, C),
            W.frequency.linearRampToValueAtTime(1700, C + E * 0.55),
            W.frequency.linearRampToValueAtTime(520, C + E),
            (W.Q.value = 0.7));
          const N = r.createGain();
          (N.gain.setValueAtTime(1e-4, C),
            N.gain.exponentialRampToValueAtTime(L, C + Math.min(2.8, E * 0.3)),
            N.gain.setValueAtTime(L, C + E * 0.72),
            N.gain.exponentialRampToValueAtTime(1e-4, C + E));
          const Z = r.createStereoPanner();
          ((Z.pan.value = -0.55 + (j / Math.max(1, B.length - 1)) * 1.1),
            V.connect(W).connect(N).connect(Z),
            p(Z, 0.32, 0.8),
            V.start(C),
            V.stop(C + E + 0.1));
        });
      },
      v = (B, C, E = 0.095, L = 0) => {
        const R = r.createOscillator();
        ((R.type = "triangle"), (R.frequency.value = B));
        const j = r.createOscillator();
        ((j.type = "sine"), (j.frequency.value = B * 2.01));
        const V = r.createBiquadFilter();
        ((V.type = "lowpass"),
          V.frequency.setValueAtTime(4200, C),
          V.frequency.exponentialRampToValueAtTime(680, C + 1.8),
          (V.Q.value = 1.5));
        const W = r.createGain();
        (W.gain.setValueAtTime(1e-4, C),
          W.gain.exponentialRampToValueAtTime(E, C + 0.012),
          W.gain.exponentialRampToValueAtTime(1e-4, C + 2.5));
        const N = r.createGain();
        N.gain.value = 0.22;
        const Z = r.createStereoPanner();
        ((Z.pan.value = L),
          R.connect(V),
          j.connect(N).connect(V),
          V.connect(W).connect(Z),
          p(Z, 0.36, 0.75),
          R.start(C),
          j.start(C),
          R.stop(C + 2.7),
          j.stop(C + 2.7));
      },
      h = (B, C, E = 0.055, L = 0) => {
        [1, 2.01, 2.72, 4.08].forEach((R, j) => {
          const V = r.createOscillator();
          ((V.type = "sine"), (V.frequency.value = B * R));
          const W = r.createGain();
          (W.gain.setValueAtTime(1e-4, C),
            W.gain.exponentialRampToValueAtTime(E / (j + 1.2), C + 0.01),
            W.gain.exponentialRampToValueAtTime(1e-4, C + 3.8 / (j * 0.45 + 1)));
          const N = r.createStereoPanner();
          ((N.pan.value = L + j * 0.05),
            V.connect(W).connect(N),
            p(N, 0.42, 0.65),
            V.start(C),
            V.stop(C + 4.2));
        });
      },
      b = (B, C = 0.24) => {
        const E = r.createOscillator();
        ((E.type = "sine"),
          E.frequency.setValueAtTime(122, B),
          E.frequency.exponentialRampToValueAtTime(44, B + 0.28));
        const L = r.createGain();
        (L.gain.setValueAtTime(1e-4, B),
          L.gain.exponentialRampToValueAtTime(C, B + 0.004),
          L.gain.exponentialRampToValueAtTime(1e-4, B + 0.46),
          E.connect(L),
          p(L, 0.06, 1),
          E.start(B),
          E.stop(B + 0.55));
      },
      A = (B, C = 0.026, E = 0.26) => {
        const L = r.createBufferSource();
        L.buffer = m;
        const R = r.createBiquadFilter();
        ((R.type = "highpass"), (R.frequency.value = 7200));
        const j = r.createGain();
        (j.gain.setValueAtTime(C, B), j.gain.exponentialRampToValueAtTime(1e-4, B + 0.065));
        const V = r.createStereoPanner();
        ((V.pan.value = E), L.connect(R).connect(j).connect(V), p(V, 0.08, 0.85), L.start(B, 0.1, 0.09));
      },
      M = (B, C, E, L = 0.13) => {
        const R = r.createOscillator();
        ((R.type = "sawtooth"), (R.frequency.value = B));
        const j = r.createBiquadFilter();
        ((j.type = "lowpass"),
          j.frequency.setValueAtTime(170, C),
          j.frequency.exponentialRampToValueAtTime(520, C + 0.2),
          j.frequency.exponentialRampToValueAtTime(150, C + E),
          (j.Q.value = 3));
        const V = r.createGain();
        (V.gain.setValueAtTime(1e-4, C),
          V.gain.exponentialRampToValueAtTime(L, C + 0.025),
          V.gain.exponentialRampToValueAtTime(1e-4, C + E),
          R.connect(j).connect(V),
          p(V, 0.04, 1),
          R.start(C),
          R.stop(C + E + 0.05));
      },
      P = r.createBufferSource();
    ((P.buffer = m), (P.loop = !0));
    const H = r.createBiquadFilter();
    ((H.type = "bandpass"),
      H.frequency.setValueAtTime(900, 0),
      H.frequency.linearRampToValueAtTime(2400, 12),
      H.frequency.linearRampToValueAtTime(500, 26),
      H.frequency.linearRampToValueAtTime(3e3, 39),
      H.frequency.linearRampToValueAtTime(900, 44),
      (H.Q.value = 0.55));
    const y = r.createGain();
    (y.gain.setValueAtTime(1e-4, 0),
      y.gain.exponentialRampToValueAtTime(0.016, 3),
      y.gain.exponentialRampToValueAtTime(0.007, 20),
      y.gain.exponentialRampToValueAtTime(0.026, 26),
      y.gain.exponentialRampToValueAtTime(0.004, 36.5),
      y.gain.exponentialRampToValueAtTime(1e-4, 37.8),
      y.gain.exponentialRampToValueAtTime(0.009, 40),
      y.gain.exponentialRampToValueAtTime(1e-4, 43.6),
      P.connect(H).connect(y),
      p(y, 0.1, 0.85),
      P.start(0),
      u([110, 164.81, 220, 246.94, 329.63], 1.2, 22, 0.031),
      u([82.41, 123.47, 196], 0.4, 9, 0.022),
      h(659.25, 5.1, 0.042, -0.25),
      v(440, 7.2, 0.075, -0.22));
    const D = [440, 523.25, 659.25, 523.25, 587.33, 440, 392, 523.25];
    [8.6, 9.35, 10.3, 11.1, 12.15, 13.05, 14.1, 15.05, 16.25, 17.2, 18.1, 19.3, 20.05].forEach((B, C) =>
      v(D[C % D.length], B, 0.06 + (C % 3) * 0.01, C % 2 ? 0.3 : -0.32),
    );
    for (let B = 8; B < 21.5; B += 0.44)
      (b(B, B % 1.76 < 0.01 ? 0.19 : 0.08), Math.round((B - 8) / 0.44) % 2 === 1 && A(B, 0.022));
    ([110, 82.41, 110, 98, 82.41, 110].forEach((B, C) => M(B, 9 + C * 1.76, 0.6, 0.1)),
      u([146.83, 220, 293.66, 349.23], 14, 9, 0.023),
      h(880, 19.4, 0.026, 0.4),
      v(392, 23.5, 0.052, -0.1),
      v(587.33, 25.2, 0.045, 0.16),
      h(493.88, 24.1, 0.033, -0.35));
    const T = r.createBufferSource();
    T.buffer = m;
    const X = r.createBiquadFilter();
    ((X.type = "bandpass"),
      (X.Q.value = 1.1),
      X.frequency.setValueAtTime(400, 23.6),
      X.frequency.exponentialRampToValueAtTime(6800, 27.2));
    const S = r.createGain();
    (S.gain.setValueAtTime(1e-4, 23.6),
      S.gain.exponentialRampToValueAtTime(0.04, 26.2),
      S.gain.exponentialRampToValueAtTime(1e-4, 27.35),
      T.connect(X).connect(S),
      p(S, 0.2, 0.8),
      T.start(23.6, 0, 4),
      b(27.5, 0.31),
      A(27.62, 0.055, -0.24),
      u([110, 164.81, 261.63, 329.63], 27.7, 8.2, 0.036),
      [27.9, 28.36, 28.82, 29.28, 29.74, 30.2, 30.66, 31.12, 31.58, 32.04].forEach((B, C) =>
        v(D[(C * 3) % D.length], B, 0.058, C % 2 ? -0.35 : 0.35),
      ));
    for (let B = 27.9; B < 32.3; B += 0.46) (b(B, 0.15), A(B + 0.23, 0.03, 0.3));
    for (let B = 0; B < 5; B++) M([110, 82.41, 98, 110, 73.42][B], 28.1 + B * 0.92, 0.42, 0.095);
    h(1174.66, 31.2, 0.027, 0.3);
    const F = r.createBufferSource();
    ((F.buffer = m), (F.loop = !0));
    const k = r.createBiquadFilter();
    ((k.type = "bandpass"), (k.frequency.value = 1800), (k.Q.value = 0.5));
    const U = r.createGain();
    return (
      U.gain.setValueAtTime(1e-4, 33),
      U.gain.exponentialRampToValueAtTime(0.0035, 34.3),
      U.gain.exponentialRampToValueAtTime(1e-4, 38.9),
      F.connect(k).connect(U).connect(o),
      F.start(33),
      u([110, 164.81, 220, 277.18, 329.63], 39.4, 4.3, 0.042),
      h(880, 40, 0.036, 0),
      r.startRendering()
    );
  }
  async function genererPluie() {
    const r = new OfflineAudioContext(2, Math.ceil(1323e3), 44100),
      o = r.createGain();
    (o.gain.setValueAtTime(1e-4, 0),
      o.gain.exponentialRampToValueAtTime(0.6, 2.2),
      o.gain.setValueAtTime(0.6, 27),
      o.gain.exponentialRampToValueAtTime(1e-4, 29.6),
      o.connect(r.destination));
    const l = bruitStereo(r, 3.2, 22),
      s = r.createBufferSource();
    ((s.buffer = l), (s.loop = !0));
    const d = r.createBiquadFilter();
    ((d.type = "highpass"), (d.frequency.value = 680));
    const f = r.createBiquadFilter();
    ((f.type = "lowpass"),
      f.frequency.setValueAtTime(8200, 0),
      f.frequency.linearRampToValueAtTime(4200, 13),
      f.frequency.linearRampToValueAtTime(9e3, 22));
    const g = r.createGain();
    (g.gain.setValueAtTime(1e-4, 0),
      g.gain.exponentialRampToValueAtTime(0.055, 2.6),
      g.gain.linearRampToValueAtTime(0.075, 12),
      g.gain.linearRampToValueAtTime(0.05, 21),
      g.gain.linearRampToValueAtTime(0.082, 24),
      g.gain.exponentialRampToValueAtTime(1e-4, 29.5),
      s.connect(d).connect(f).connect(g).connect(o),
      s.start(0));
    const m = hasardGraine(91),
      p = 320;
    for (let b = 0; b < p; b++) {
      const A = 0.5 + m() * 28.2,
        M = m() * 2 - 1,
        P = 900 + m() * 5200,
        H = r.createBufferSource();
      H.buffer = l;
      const y = r.createBiquadFilter();
      ((y.type = "bandpass"), (y.frequency.value = P), (y.Q.value = 5 + m() * 15));
      const D = r.createGain(),
        z = 0.006 + m() * 0.028;
      (D.gain.setValueAtTime(1e-4, A),
        D.gain.exponentialRampToValueAtTime(z, A + 0.002),
        D.gain.exponentialRampToValueAtTime(1e-4, A + 0.025 + m() * 0.11));
      const T = r.createStereoPanner();
      ((T.pan.value = M), H.connect(y).connect(D).connect(T).connect(o), H.start(A, m(), 0.15));
    }
    [6.2, 11.4, 11.55, 17.8, 23.2, 26.1].forEach((b, A) => {
      const M = r.createOscillator();
      ((M.type = "sine"),
        M.frequency.setValueAtTime(520 + A * 94, b),
        M.frequency.exponentialRampToValueAtTime(260 + A * 31, b + 0.3));
      const P = r.createGain();
      (P.gain.setValueAtTime(1e-4, b),
        P.gain.exponentialRampToValueAtTime(0.035, b + 0.005),
        P.gain.exponentialRampToValueAtTime(1e-4, b + 0.6));
      const H = r.createStereoPanner();
      ((H.pan.value = -0.7 + A * 0.28), M.connect(P).connect(H).connect(o), M.start(b), M.stop(b + 0.7));
    });
    const u = r.createBufferSource();
    u.buffer = l;
    const v = r.createBiquadFilter();
    ((v.type = "lowpass"), (v.frequency.value = 130), (v.Q.value = 1.5));
    const h = r.createGain();
    return (
      h.gain.setValueAtTime(1e-4, 13.2),
      h.gain.exponentialRampToValueAtTime(0.21, 14.1),
      h.gain.exponentialRampToValueAtTime(1e-4, 19.4),
      u.connect(v).connect(h).connect(o),
      u.start(13.2, 0, 7),
      r.startRendering()
    );
  }
  async function genererImpacts() {
    const r = new OfflineAudioContext(2, Math.ceil(705600), 44100),
      o = r.createGain();
    o.gain.value = 0.7;
    const l = r.createDynamicsCompressor();
    ((l.threshold.value = -12), (l.ratio.value = 4), o.connect(l).connect(r.destination));
    const s = bruitStereo(r, 2.4, 41),
      d = r.createBufferSource();
    ((d.buffer = s), (d.loop = !0));
    const f = r.createBiquadFilter();
    ((f.type = "lowpass"), (f.frequency.value = 380));
    const g = r.createGain();
    ((g.gain.value = 0.0032), d.connect(f).connect(g).connect(o), d.start(0));
    const m = (p, u) => {
      const v = r.createStereoPanner();
      if (((v.pan.value = u === "bois" ? -0.32 : u === "metal" ? 0.34 : 0.04), v.connect(o), u === "bois")) {
        const h = r.createOscillator();
        ((h.type = "sine"),
          h.frequency.setValueAtTime(330, p),
          h.frequency.exponentialRampToValueAtTime(146, p + 0.19));
        const b = r.createGain();
        (b.gain.setValueAtTime(1e-4, p),
          b.gain.exponentialRampToValueAtTime(0.62, p + 0.003),
          b.gain.exponentialRampToValueAtTime(1e-4, p + 0.38),
          h.connect(b).connect(v),
          h.start(p),
          h.stop(p + 0.5));
        const A = r.createBufferSource();
        A.buffer = s;
        const M = r.createBiquadFilter();
        ((M.type = "bandpass"), (M.frequency.value = 1250), (M.Q.value = 1.8));
        const P = r.createGain();
        (P.gain.setValueAtTime(0.3, p),
          P.gain.exponentialRampToValueAtTime(1e-4, p + 0.055),
          A.connect(M).connect(P).connect(v),
          A.start(p, 0.2, 0.08));
      } else if (u === "metal") {
        [2.1, 3.42, 5.17, 7.63, 10.1].forEach((M, P) => {
          const H = r.createOscillator();
          ((H.type = "sine"), (H.frequency.value = 392 * M));
          const y = r.createGain();
          (y.gain.setValueAtTime(1e-4, p),
            y.gain.exponentialRampToValueAtTime(0.2 / (P + 1), p + 0.002),
            y.gain.exponentialRampToValueAtTime(1e-4, p + 3.4 / (P * 0.4 + 1)),
            H.connect(y).connect(v),
            H.start(p),
            H.stop(p + 3.6));
        });
        const h = r.createBufferSource();
        h.buffer = s;
        const b = r.createBiquadFilter();
        ((b.type = "highpass"), (b.frequency.value = 2800));
        const A = r.createGain();
        (A.gain.setValueAtTime(0.42, p),
          A.gain.exponentialRampToValueAtTime(1e-4, p + 0.14),
          h.connect(b).connect(A).connect(v),
          h.start(p, 0.3, 0.16));
      } else {
        const h = r.createOscillator();
        ((h.type = "sine"),
          h.frequency.setValueAtTime(94, p),
          h.frequency.exponentialRampToValueAtTime(52, p + 0.24));
        const b = r.createGain();
        (b.gain.setValueAtTime(1e-4, p),
          b.gain.exponentialRampToValueAtTime(0.54, p + 0.004),
          b.gain.exponentialRampToValueAtTime(1e-4, p + 0.52),
          h.connect(b).connect(v),
          h.start(p),
          h.stop(p + 0.6));
        const A = r.createBufferSource();
        A.buffer = s;
        const M = r.createBiquadFilter();
        ((M.type = "lowpass"), (M.frequency.value = 1900));
        const P = r.createGain();
        (P.gain.setValueAtTime(0.26, p),
          P.gain.exponentialRampToValueAtTime(1e-4, p + 0.22),
          A.connect(M).connect(P).connect(v),
          A.start(p, 0.6, 0.24));
      }
    };
    return (m(1.2, "bois"), m(5.15, "metal"), m(10.1, "pierre"), m(13.45, "metal"), r.startRendering());
  }
  async function genererVoix() {
    const r = new OfflineAudioContext(2, Math.ceil(793800), 44100),
      o = r.createGain();
    (o.gain.setValueAtTime(1e-4, 0),
      o.gain.exponentialRampToValueAtTime(0.7, 0.6),
      o.gain.setValueAtTime(0.7, 15.8),
      o.gain.exponentialRampToValueAtTime(1e-4, 17.7));
    const l = r.createDynamicsCompressor();
    o.connect(l).connect(r.destination);
    const s = r.createDelay(1);
    s.delayTime.value = 0.19;
    const d = r.createGain();
    d.gain.value = 0.22;
    const f = r.createGain();
    ((f.gain.value = 0.12), s.connect(d).connect(s), s.connect(f).connect(o));
    const g = bruitStereo(r, 2.5, 65);
    return (
      [
        { at: 1.1, dur: 0.52, f0: 136, vowel: [720, 1180, 2500] },
        { at: 1.75, dur: 0.38, f0: 150, vowel: [390, 1990, 2550] },
        { at: 2.3, dur: 0.74, f0: 126, vowel: [590, 880, 2440] },
        { at: 3.5, dur: 0.31, f0: 155, vowel: [430, 1100, 2380] },
        { at: 3.95, dur: 0.58, f0: 140, vowel: [720, 1290, 2490] },
        { at: 5.25, dur: 0.9, f0: 119, vowel: [320, 2200, 2700] },
        { at: 6.55, dur: 0.42, f0: 146, vowel: [640, 1040, 2400] },
        { at: 7.15, dur: 0.68, f0: 132, vowel: [470, 1560, 2520] },
        { at: 8.45, dur: 0.5, f0: 121, vowel: [760, 1200, 2450] },
        { at: 9.25, dur: 0.86, f0: 143, vowel: [400, 1900, 2600] },
        { at: 11.1, dur: 0.61, f0: 130, vowel: [660, 1120, 2360] },
        { at: 12.3, dur: 1.1, f0: 116, vowel: [350, 2130, 2660] },
      ].forEach((p, u) => {
        const { at: v, dur: h, f0: b, vowel: A } = p,
          M = r.createOscillator();
        ((M.type = "sawtooth"),
          M.frequency.setValueAtTime(b, v),
          M.frequency.linearRampToValueAtTime(b * (u % 2 ? 0.955 : 1.045), v + h));
        const P = r.createOscillator();
        P.frequency.value = 4.6;
        const H = r.createGain();
        ((H.gain.value = 2.2), P.connect(H).connect(M.detune));
        const y = r.createGain();
        (y.gain.setValueAtTime(1e-4, v),
          y.gain.exponentialRampToValueAtTime(0.13, v + 0.045),
          y.gain.setValueAtTime(0.12, v + h * 0.65),
          y.gain.exponentialRampToValueAtTime(1e-4, v + h));
        const D = r.createGain();
        (A.forEach((F, k) => {
          const U = r.createBiquadFilter();
          ((U.type = "bandpass"), (U.frequency.value = F), (U.Q.value = 7 + k * 3));
          const B = r.createGain();
          ((B.gain.value = k === 0 ? 1 : k === 1 ? 0.53 : 0.24), M.connect(U).connect(B).connect(D));
        }),
          M.connect(D));
        const z = r.createBufferSource();
        z.buffer = g;
        const T = r.createBiquadFilter();
        ((T.type = "bandpass"), (T.frequency.value = 2800), (T.Q.value = 0.8));
        const X = r.createGain();
        (X.gain.setValueAtTime(1e-4, v),
          X.gain.exponentialRampToValueAtTime(0.018, v + 0.04),
          X.gain.exponentialRampToValueAtTime(1e-4, v + h),
          z.connect(T).connect(X).connect(D));
        const S = r.createStereoPanner();
        ((S.pan.value = Math.sin(u * 1.7) * 0.22), D.connect(y).connect(S));
        const q = r.createGain();
        ((q.gain.value = 0.2),
          S.connect(o),
          S.connect(q).connect(s),
          M.start(v),
          M.stop(v + h + 0.05),
          P.start(v),
          P.stop(v + h + 0.05),
          z.start(v, 0.1, h + 0.02));
      }),
      [4.75, 8.1, 10.45, 13.8].forEach((p, u) => {
        const v = r.createBufferSource();
        v.buffer = g;
        const h = r.createBiquadFilter();
        ((h.type = "bandpass"), (h.frequency.value = 1600 + u * 160), (h.Q.value = 0.6));
        const b = r.createGain();
        (b.gain.setValueAtTime(1e-4, p),
          b.gain.exponentialRampToValueAtTime(0.023, p + 0.09),
          b.gain.exponentialRampToValueAtTime(1e-4, p + 0.4),
          v.connect(h).connect(b).connect(o),
          v.start(p, u * 0.2, 0.5));
      }),
      r.startRendering()
    );
  }
  async function genererPiece() {
    const r = new OfflineAudioContext(2, Math.ceil(882e3), 44100),
      o = bruitStereo(r, 3, 77),
      l = r.createBufferSource();
    ((l.buffer = o), (l.loop = !0));
    const s = r.createBiquadFilter();
    ((s.type = "lowpass"), (s.frequency.value = 900));
    const d = r.createGain();
    (d.gain.setValueAtTime(1e-4, 0),
      d.gain.exponentialRampToValueAtTime(0.0016, 1.5),
      d.gain.setValueAtTime(0.0016, 18.5),
      d.gain.exponentialRampToValueAtTime(1e-4, 19.9),
      l.connect(s).connect(d).connect(r.destination),
      l.start(0));
    const f = r.createOscillator();
    ((f.type = "sawtooth"),
      f.frequency.setValueAtTime(180, 9),
      f.frequency.linearRampToValueAtTime(140, 9.6));
    const g = r.createBiquadFilter();
    ((g.type = "bandpass"), (g.frequency.value = 1200), (g.Q.value = 6));
    const m = r.createGain();
    (m.gain.setValueAtTime(1e-4, 9),
      m.gain.exponentialRampToValueAtTime(0.006, 9.15),
      m.gain.exponentialRampToValueAtTime(1e-4, 9.7));
    const p = r.createStereoPanner();
    return (
      (p.pan.value = -0.6),
      f.connect(g).connect(m).connect(p).connect(r.destination),
      f.start(9),
      f.stop(9.8),
      r.startRendering()
    );
  }
  async function genererDemo(n) {
    switch (n) {
      case "orbites":
        return genererOrbites();
      case "piece":
        return genererPiece();
      case "aube":
        return genererAube();
      case "pluie":
        return genererPluie();
      case "impacts":
        return genererImpacts();
      case "voix":
        return genererVoix();
      default:
        return genererAube();
    }
  }
  function ficheDemo(n) {
    return CATALOGUE_DEMOS.find((i) => i.id === n) ?? CATALOGUE_DEMOS[0];
  }
  CATALOGUE_DEMOS.unshift({
    id: "orbites",
    name: "Orbites",
    duration: 96,
    kind: "Résonance",
    subtitle: "Synthwave · 120 BPM",
    description: "Pulsar",
    palette: "ember",
  });
  async function genererOrbites() {
    const i = new AudioBuffer({ length: 4233600, sampleRate: 44100, numberOfChannels: 2 }),
      r = 2 * Math.PI,
      o = Math.sin;
    for (let l = 0; l < 2; l++) {
      const s = i.getChannelData(l);
      for (let d = 0; d < s.length; d++) {
        const f = d / 44100,
          g = Math.floor(f * 4),
          m = g >> 3,
          p = f % 0.5,
          u = f % 0.25,
          v = f % 2,
          h = [38, 34, 41, 36, 38, 34, 36, 33][m % 8],
          b = 440 * 2 ** ((h - 69) / 12) * r,
          A = (m >= 4 && m < 23) || (m >= 28 && m < 46),
          M = (m >= 12 && m < 20) || (m >= 28 && m < 44);
        let P =
          (o(b * f * 2) +
            o(b * f * 3.001) +
            o(b * f * (h === 38 ? 2.3784 : 2.51984) + l * 0.6) +
            o(b * f * 4.006)) *
          0.052 *
          Math.min(1, v * 5, (2 - v) * 4);
        if (
          (A &&
            ((P += 0.45 * o(288 * p + 23 * (1 - Math.exp(-45 * p))) * Math.exp(-12 * p)),
            (P +=
              0.22 *
              Math.tanh(1.7 * o(b * (g % 8 === 7 ? 2 : 1) * u)) *
              Math.min(1, u * 44, (0.25 - u) * 28) *
              Math.min(1, p * 12)),
            (P +=
              (Math.random() - 0.5) *
              (0.16 * Math.exp(-62 * u) + (g % 4 === 2 ? 0.37 * Math.exp(-23 * u) : 0)))),
          m > 1 && m < 46)
        ) {
          const H = b * 2 ** ([12, 19, 24, 31, 26, 24, 19, 36][(g + (M ? 3 : 0)) % 8] / 12);
          P +=
            (o(H * u + l * 0.3) + 0.29 * o(2.01 * H * u)) *
            0.142 *
            Math.exp(-9 * u) *
            Math.min(1, u * 250, (0.25 - u) * 100);
        }
        if (M) {
          let H = f % 1,
            y =
              r *
              440 *
              2 **
                (([69, 72, 74, 77, 76, 72, 69, 67, 65, 69, 72, 74, 72, 69, 64, 67][Math.floor(f) % 16] - 69) /
                  12);
          P +=
            0.12 *
            (o(y * H + 0.8 * o(34 * H)) + o(y * H * (1.003 - l * 0.006))) *
            Math.min(1, H * 27, (1 - H) * 6) *
            Math.exp(-1.5 * H);
        }
        s[d] = (P + (d > 16538 ? s[d - 16538] * 0.26 : 0)) * Math.min(1, f * 0.7, (96 - f) * 0.48);
      }
    }
    return i;
  }

  Object.assign(R, { CATALOGUE_DEMOS, ficheDemo, genererDemo });
})(window.Resonance);

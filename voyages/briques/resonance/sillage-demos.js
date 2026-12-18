/* Sillage — démonstrations sonores : cinq sons synthétisés dans l'application par OfflineAudioContext
   (Aube minérale, Pluie sur le zinc, Trois matières, Voix témoin, Pièce vide). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});

  const DEMOS = [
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
  function generateurAleatoire(i) {
    let f = i >>> 0;
    return () => {
      f += 1831565813;
      let l = f;
      l = Math.imul(l ^ (l >>> 15), l | 1);
      l ^= l + Math.imul(l ^ (l >>> 7), l | 61);
      return ((l ^ (l >>> 14)) >>> 0) / 4294967296;
    };
  }
  function bruitBlanc(i, f = 2.2, l = 3) {
    const s = Math.floor(i.sampleRate * f);
    const m = i.createBuffer(2, s, i.sampleRate);
    for (let r = 0; r < 2; r++) {
      const b = m.getChannelData(r);
      const h = generateurAleatoire(l + r * 19);
      for (let v = 0; v < s; v++) {
        b[v] = h() * 2 - 1;
      }
    }
    return m;
  }
  async function synthAube() {
    const l = new OfflineAudioContext(2, Math.ceil(1940400), 44100);
    const s = l.createGain();
    s.gain.setValueAtTime(0.0001, 0);
    s.gain.exponentialRampToValueAtTime(0.72, 2.5);
    s.gain.setValueAtTime(0.72, 39.5);
    s.gain.exponentialRampToValueAtTime(0.0001, 43.8);
    const m = l.createDynamicsCompressor();
    m.threshold.value = -16;
    m.ratio.value = 3;
    s.connect(m);
    m.connect(l.destination);
    const r = l.createDelay(2);
    r.delayTime.value = 0.39;
    const b = l.createGain();
    b.gain.value = 0.3;
    const h = l.createBiquadFilter();
    h.type = "lowpass";
    h.frequency.value = 2350;
    const v = l.createGain();
    v.gain.value = 0.24;
    r.connect(h).connect(b).connect(r);
    r.connect(v).connect(s);
    const p = bruitBlanc(l, 2.4, 8);
    const A = (q, w = 0.22, C = 1) => {
      if (C > 0) {
        const S = l.createGain();
        S.gain.value = C;
        q.connect(S).connect(s);
      }
      if (w > 0) {
        const S = l.createGain();
        S.gain.value = w;
        q.connect(S).connect(r);
      }
    };
    const u = (q, w, C, S = 0.04) => {
      q.forEach((U, k) => {
        const G = l.createOscillator();
        G.type = k % 3 === 0 ? "triangle" : "sine";
        G.frequency.value = U;
        G.detune.value = (k - 1) * 4;
        const X = l.createBiquadFilter();
        X.type = "lowpass";
        X.frequency.setValueAtTime(480, w);
        X.frequency.linearRampToValueAtTime(1700, w + C * 0.55);
        X.frequency.linearRampToValueAtTime(520, w + C);
        X.Q.value = 0.7;
        const H = l.createGain();
        H.gain.setValueAtTime(0.0001, w);
        H.gain.exponentialRampToValueAtTime(S, w + Math.min(2.8, C * 0.3));
        H.gain.setValueAtTime(S, w + C * 0.72);
        H.gain.exponentialRampToValueAtTime(0.0001, w + C);
        const Y = l.createStereoPanner();
        Y.pan.value = -0.55 + (k / Math.max(1, q.length - 1)) * 1.1;
        G.connect(X).connect(H).connect(Y);
        A(Y, 0.32, 0.8);
        G.start(w);
        G.stop(w + C + 0.1);
      });
    };
    const c = (q, w, C = 0.095, S = 0) => {
      const U = l.createOscillator();
      U.type = "triangle";
      U.frequency.value = q;
      const k = l.createOscillator();
      k.type = "sine";
      k.frequency.value = q * 2.01;
      const G = l.createBiquadFilter();
      G.type = "lowpass";
      G.frequency.setValueAtTime(4200, w);
      G.frequency.exponentialRampToValueAtTime(680, w + 1.8);
      G.Q.value = 1.5;
      const X = l.createGain();
      X.gain.setValueAtTime(0.0001, w);
      X.gain.exponentialRampToValueAtTime(C, w + 0.012);
      X.gain.exponentialRampToValueAtTime(0.0001, w + 2.5);
      const H = l.createGain();
      H.gain.value = 0.22;
      const Y = l.createStereoPanner();
      Y.pan.value = S;
      U.connect(G);
      k.connect(H).connect(G);
      G.connect(X).connect(Y);
      A(Y, 0.36, 0.75);
      U.start(w);
      k.start(w);
      U.stop(w + 2.7);
      k.stop(w + 2.7);
    };
    const o = (q, w, C = 0.055, S = 0) => {
      [1, 2.01, 2.72, 4.08].forEach((U, k) => {
        const G = l.createOscillator();
        G.type = "sine";
        G.frequency.value = q * U;
        const X = l.createGain();
        X.gain.setValueAtTime(0.0001, w);
        X.gain.exponentialRampToValueAtTime(C / (k + 1.2), w + 0.01);
        X.gain.exponentialRampToValueAtTime(0.0001, w + 3.8 / (k * 0.45 + 1));
        const H = l.createStereoPanner();
        H.pan.value = S + k * 0.05;
        G.connect(X).connect(H);
        A(H, 0.42, 0.65);
        G.start(w);
        G.stop(w + 4.2);
      });
    };
    const g = (q, w = 0.24) => {
      const C = l.createOscillator();
      C.type = "sine";
      C.frequency.setValueAtTime(122, q);
      C.frequency.exponentialRampToValueAtTime(44, q + 0.28);
      const S = l.createGain();
      S.gain.setValueAtTime(0.0001, q);
      S.gain.exponentialRampToValueAtTime(w, q + 0.004);
      S.gain.exponentialRampToValueAtTime(0.0001, q + 0.46);
      C.connect(S);
      A(S, 0.06, 1);
      C.start(q);
      C.stop(q + 0.55);
    };
    const y = (q, w = 0.026, C = 0.26) => {
      const S = l.createBufferSource();
      S.buffer = p;
      const U = l.createBiquadFilter();
      U.type = "highpass";
      U.frequency.value = 7200;
      const k = l.createGain();
      k.gain.setValueAtTime(w, q);
      k.gain.exponentialRampToValueAtTime(0.0001, q + 0.065);
      const G = l.createStereoPanner();
      G.pan.value = C;
      S.connect(U).connect(k).connect(G);
      A(G, 0.08, 0.85);
      S.start(q, 0.1, 0.09);
    };
    const E = (q, w, C, S = 0.13) => {
      const U = l.createOscillator();
      U.type = "sawtooth";
      U.frequency.value = q;
      const k = l.createBiquadFilter();
      k.type = "lowpass";
      k.frequency.setValueAtTime(170, w);
      k.frequency.exponentialRampToValueAtTime(520, w + 0.2);
      k.frequency.exponentialRampToValueAtTime(150, w + C);
      k.Q.value = 3;
      const G = l.createGain();
      G.gain.setValueAtTime(0.0001, w);
      G.gain.exponentialRampToValueAtTime(S, w + 0.025);
      G.gain.exponentialRampToValueAtTime(0.0001, w + C);
      U.connect(k).connect(G);
      A(G, 0.04, 1);
      U.start(w);
      U.stop(w + C + 0.05);
    };
    const N = l.createBufferSource();
    N.buffer = p;
    N.loop = true;
    const L = l.createBiquadFilter();
    L.type = "bandpass";
    L.frequency.setValueAtTime(900, 0);
    L.frequency.linearRampToValueAtTime(2400, 12);
    L.frequency.linearRampToValueAtTime(500, 26);
    L.frequency.linearRampToValueAtTime(3000, 39);
    L.frequency.linearRampToValueAtTime(900, 44);
    L.Q.value = 0.55;
    const M = l.createGain();
    M.gain.setValueAtTime(0.0001, 0);
    M.gain.exponentialRampToValueAtTime(0.016, 3);
    M.gain.exponentialRampToValueAtTime(0.007, 20);
    M.gain.exponentialRampToValueAtTime(0.026, 26);
    M.gain.exponentialRampToValueAtTime(0.004, 36.5);
    M.gain.exponentialRampToValueAtTime(0.0001, 37.8);
    M.gain.exponentialRampToValueAtTime(0.009, 40);
    M.gain.exponentialRampToValueAtTime(0.0001, 43.6);
    N.connect(L).connect(M);
    A(M, 0.1, 0.85);
    N.start(0);
    u([110, 164.81, 220, 246.94, 329.63], 1.2, 22, 0.031);
    u([82.41, 123.47, 196], 0.4, 9, 0.022);
    o(659.25, 5.1, 0.042, -0.25);
    c(440, 7.2, 0.075, -0.22);
    const D = [440, 523.25, 659.25, 523.25, 587.33, 440, 392, 523.25];
    [8.6, 9.35, 10.3, 11.1, 12.15, 13.05, 14.1, 15.05, 16.25, 17.2, 18.1, 19.3, 20.05].forEach((q, w) =>
      c(D[w % D.length], q, 0.06 + (w % 3) * 0.01, w % 2 ? 0.3 : -0.32),
    );
    for (let q = 8; q < 21.5; q += 0.44) {
      g(q, q % 1.76 < 0.01 ? 0.19 : 0.08);
      if (Math.round((q - 8) / 0.44) % 2 === 1) {
        y(q, 0.022);
      }
    }
    [110, 82.41, 110, 98, 82.41, 110].forEach((q, w) => E(q, 9 + w * 1.76, 0.6, 0.1));
    u([146.83, 220, 293.66, 349.23], 14, 9, 0.023);
    o(880, 19.4, 0.026, 0.4);
    c(392, 23.5, 0.052, -0.1);
    c(587.33, 25.2, 0.045, 0.16);
    o(493.88, 24.1, 0.033, -0.35);
    const R = l.createBufferSource();
    R.buffer = p;
    const _ = l.createBiquadFilter();
    _.type = "bandpass";
    _.Q.value = 1.1;
    _.frequency.setValueAtTime(400, 23.6);
    _.frequency.exponentialRampToValueAtTime(6800, 27.2);
    const P = l.createGain();
    P.gain.setValueAtTime(0.0001, 23.6);
    P.gain.exponentialRampToValueAtTime(0.04, 26.2);
    P.gain.exponentialRampToValueAtTime(0.0001, 27.35);
    R.connect(_).connect(P);
    A(P, 0.2, 0.8);
    R.start(23.6, 0, 4);
    g(27.5, 0.31);
    y(27.62, 0.055, -0.24);
    u([110, 164.81, 261.63, 329.63], 27.7, 8.2, 0.036);
    [27.9, 28.36, 28.82, 29.28, 29.74, 30.2, 30.66, 31.12, 31.58, 32.04].forEach((q, w) =>
      c(D[(w * 3) % D.length], q, 0.058, w % 2 ? -0.35 : 0.35),
    );
    for (let q = 27.9; q < 32.3; q += 0.46) {
      g(q, 0.15);
      y(q + 0.23, 0.03, 0.3);
    }
    for (let q = 0; q < 5; q++) {
      E([110, 82.41, 98, 110, 73.42][q], 28.1 + q * 0.92, 0.42, 0.095);
    }
    o(1174.66, 31.2, 0.027, 0.3);
    const W = l.createBufferSource();
    W.buffer = p;
    W.loop = true;
    const j = l.createBiquadFilter();
    j.type = "bandpass";
    j.frequency.value = 1800;
    j.Q.value = 0.5;
    const F = l.createGain();
    F.gain.setValueAtTime(0.0001, 33);
    F.gain.exponentialRampToValueAtTime(0.0035, 34.3);
    F.gain.exponentialRampToValueAtTime(0.0001, 38.9);
    W.connect(j).connect(F).connect(s);
    W.start(33);
    u([110, 164.81, 220, 277.18, 329.63], 39.4, 4.3, 0.042);
    o(880, 40, 0.036, 0);
    return l.startRendering();
  }
  async function synthPluie() {
    const l = new OfflineAudioContext(2, Math.ceil(1323000), 44100);
    const s = l.createGain();
    s.gain.setValueAtTime(0.0001, 0);
    s.gain.exponentialRampToValueAtTime(0.6, 2.2);
    s.gain.setValueAtTime(0.6, 27);
    s.gain.exponentialRampToValueAtTime(0.0001, 29.6);
    s.connect(l.destination);
    const m = bruitBlanc(l, 3.2, 22);
    const r = l.createBufferSource();
    r.buffer = m;
    r.loop = true;
    const b = l.createBiquadFilter();
    b.type = "highpass";
    b.frequency.value = 680;
    const h = l.createBiquadFilter();
    h.type = "lowpass";
    h.frequency.setValueAtTime(8200, 0);
    h.frequency.linearRampToValueAtTime(4200, 13);
    h.frequency.linearRampToValueAtTime(9000, 22);
    const v = l.createGain();
    v.gain.setValueAtTime(0.0001, 0);
    v.gain.exponentialRampToValueAtTime(0.055, 2.6);
    v.gain.linearRampToValueAtTime(0.075, 12);
    v.gain.linearRampToValueAtTime(0.05, 21);
    v.gain.linearRampToValueAtTime(0.082, 24);
    v.gain.exponentialRampToValueAtTime(0.0001, 29.5);
    r.connect(b).connect(h).connect(v).connect(s);
    r.start(0);
    const p = generateurAleatoire(91);
    const A = 320;
    for (let g = 0; g < A; g++) {
      const y = 0.5 + p() * 28.2;
      const E = p() * 2 - 1;
      const N = 900 + p() * 5200;
      const L = l.createBufferSource();
      L.buffer = m;
      const M = l.createBiquadFilter();
      M.type = "bandpass";
      M.frequency.value = N;
      M.Q.value = 5 + p() * 15;
      const D = l.createGain();
      const O = 0.006 + p() * 0.028;
      D.gain.setValueAtTime(0.0001, y);
      D.gain.exponentialRampToValueAtTime(O, y + 0.002);
      D.gain.exponentialRampToValueAtTime(0.0001, y + 0.025 + p() * 0.11);
      const R = l.createStereoPanner();
      R.pan.value = E;
      L.connect(M).connect(D).connect(R).connect(s);
      L.start(y, p(), 0.15);
    }
    [6.2, 11.4, 11.55, 17.8, 23.2, 26.1].forEach((g, y) => {
      const E = l.createOscillator();
      E.type = "sine";
      E.frequency.setValueAtTime(520 + y * 94, g);
      E.frequency.exponentialRampToValueAtTime(260 + y * 31, g + 0.3);
      const N = l.createGain();
      N.gain.setValueAtTime(0.0001, g);
      N.gain.exponentialRampToValueAtTime(0.035, g + 0.005);
      N.gain.exponentialRampToValueAtTime(0.0001, g + 0.6);
      const L = l.createStereoPanner();
      L.pan.value = -0.7 + y * 0.28;
      E.connect(N).connect(L).connect(s);
      E.start(g);
      E.stop(g + 0.7);
    });
    const u = l.createBufferSource();
    u.buffer = m;
    const c = l.createBiquadFilter();
    c.type = "lowpass";
    c.frequency.value = 130;
    c.Q.value = 1.5;
    const o = l.createGain();
    o.gain.setValueAtTime(0.0001, 13.2);
    o.gain.exponentialRampToValueAtTime(0.21, 14.1);
    o.gain.exponentialRampToValueAtTime(0.0001, 19.4);
    u.connect(c).connect(o).connect(s);
    u.start(13.2, 0, 7);
    return l.startRendering();
  }
  async function synthTroisMatieres() {
    const l = new OfflineAudioContext(2, Math.ceil(705600), 44100);
    const s = l.createGain();
    s.gain.value = 0.7;
    const m = l.createDynamicsCompressor();
    m.threshold.value = -12;
    m.ratio.value = 4;
    s.connect(m).connect(l.destination);
    const r = bruitBlanc(l, 2.4, 41);
    const b = l.createBufferSource();
    b.buffer = r;
    b.loop = true;
    const h = l.createBiquadFilter();
    h.type = "lowpass";
    h.frequency.value = 380;
    const v = l.createGain();
    v.gain.value = 0.0032;
    b.connect(h).connect(v).connect(s);
    b.start(0);
    const p = (A, u) => {
      const c = l.createStereoPanner();
      c.pan.value = u === "bois" ? -0.32 : u === "metal" ? 0.34 : 0.04;
      c.connect(s);
      if (u === "bois") {
        const o = l.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(330, A);
        o.frequency.exponentialRampToValueAtTime(146, A + 0.19);
        const g = l.createGain();
        g.gain.setValueAtTime(0.0001, A);
        g.gain.exponentialRampToValueAtTime(0.62, A + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, A + 0.38);
        o.connect(g).connect(c);
        o.start(A);
        o.stop(A + 0.5);
        const y = l.createBufferSource();
        y.buffer = r;
        const E = l.createBiquadFilter();
        E.type = "bandpass";
        E.frequency.value = 1250;
        E.Q.value = 1.8;
        const N = l.createGain();
        N.gain.setValueAtTime(0.3, A);
        N.gain.exponentialRampToValueAtTime(0.0001, A + 0.055);
        y.connect(E).connect(N).connect(c);
        y.start(A, 0.2, 0.08);
      } else if (u === "metal") {
        [2.1, 3.42, 5.17, 7.63, 10.1].forEach((E, N) => {
          const L = l.createOscillator();
          L.type = "sine";
          L.frequency.value = E * 392;
          const M = l.createGain();
          M.gain.setValueAtTime(0.0001, A);
          M.gain.exponentialRampToValueAtTime(0.2 / (N + 1), A + 0.002);
          M.gain.exponentialRampToValueAtTime(0.0001, A + 3.4 / (N * 0.4 + 1));
          L.connect(M).connect(c);
          L.start(A);
          L.stop(A + 3.6);
        });
        const o = l.createBufferSource();
        o.buffer = r;
        const g = l.createBiquadFilter();
        g.type = "highpass";
        g.frequency.value = 2800;
        const y = l.createGain();
        y.gain.setValueAtTime(0.42, A);
        y.gain.exponentialRampToValueAtTime(0.0001, A + 0.14);
        o.connect(g).connect(y).connect(c);
        o.start(A, 0.3, 0.16);
      } else {
        const o = l.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(94, A);
        o.frequency.exponentialRampToValueAtTime(52, A + 0.24);
        const g = l.createGain();
        g.gain.setValueAtTime(0.0001, A);
        g.gain.exponentialRampToValueAtTime(0.54, A + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, A + 0.52);
        o.connect(g).connect(c);
        o.start(A);
        o.stop(A + 0.6);
        const y = l.createBufferSource();
        y.buffer = r;
        const E = l.createBiquadFilter();
        E.type = "lowpass";
        E.frequency.value = 1900;
        const N = l.createGain();
        N.gain.setValueAtTime(0.26, A);
        N.gain.exponentialRampToValueAtTime(0.0001, A + 0.22);
        y.connect(E).connect(N).connect(c);
        y.start(A, 0.6, 0.24);
      }
    };
    p(1.2, "bois");
    p(5.15, "metal");
    p(10.1, "pierre");
    p(13.45, "metal");
    return l.startRendering();
  }
  async function synthVoix() {
    const l = new OfflineAudioContext(2, Math.ceil(793800), 44100);
    const s = l.createGain();
    s.gain.setValueAtTime(0.0001, 0);
    s.gain.exponentialRampToValueAtTime(0.7, 0.6);
    s.gain.setValueAtTime(0.7, 15.8);
    s.gain.exponentialRampToValueAtTime(0.0001, 17.7);
    const m = l.createDynamicsCompressor();
    s.connect(m).connect(l.destination);
    const r = l.createDelay(1);
    r.delayTime.value = 0.19;
    const b = l.createGain();
    b.gain.value = 0.22;
    const h = l.createGain();
    h.gain.value = 0.12;
    r.connect(b).connect(r);
    r.connect(h).connect(s);
    const v = bruitBlanc(l, 2.5, 65);
    [
      {
        at: 1.1,
        dur: 0.52,
        f0: 136,
        vowel: [720, 1180, 2500],
      },
      {
        at: 1.75,
        dur: 0.38,
        f0: 150,
        vowel: [390, 1990, 2550],
      },
      {
        at: 2.3,
        dur: 0.74,
        f0: 126,
        vowel: [590, 880, 2440],
      },
      {
        at: 3.5,
        dur: 0.31,
        f0: 155,
        vowel: [430, 1100, 2380],
      },
      {
        at: 3.95,
        dur: 0.58,
        f0: 140,
        vowel: [720, 1290, 2490],
      },
      {
        at: 5.25,
        dur: 0.9,
        f0: 119,
        vowel: [320, 2200, 2700],
      },
      {
        at: 6.55,
        dur: 0.42,
        f0: 146,
        vowel: [640, 1040, 2400],
      },
      {
        at: 7.15,
        dur: 0.68,
        f0: 132,
        vowel: [470, 1560, 2520],
      },
      {
        at: 8.45,
        dur: 0.5,
        f0: 121,
        vowel: [760, 1200, 2450],
      },
      {
        at: 9.25,
        dur: 0.86,
        f0: 143,
        vowel: [400, 1900, 2600],
      },
      {
        at: 11.1,
        dur: 0.61,
        f0: 130,
        vowel: [660, 1120, 2360],
      },
      {
        at: 12.3,
        dur: 1.1,
        f0: 116,
        vowel: [350, 2130, 2660],
      },
    ].forEach((A, u) => {
      const { at: c, dur: o, f0: g, vowel: y } = A;
      const E = l.createOscillator();
      E.type = "sawtooth";
      E.frequency.setValueAtTime(g, c);
      E.frequency.linearRampToValueAtTime(g * (u % 2 ? 0.955 : 1.045), c + o);
      const N = l.createOscillator();
      N.frequency.value = 4.6;
      const L = l.createGain();
      L.gain.value = 2.2;
      N.connect(L).connect(E.detune);
      const M = l.createGain();
      M.gain.setValueAtTime(0.0001, c);
      M.gain.exponentialRampToValueAtTime(0.13, c + 0.045);
      M.gain.setValueAtTime(0.12, c + o * 0.65);
      M.gain.exponentialRampToValueAtTime(0.0001, c + o);
      const D = l.createGain();
      y.forEach((W, j) => {
        const F = l.createBiquadFilter();
        F.type = "bandpass";
        F.frequency.value = W;
        F.Q.value = 7 + j * 3;
        const q = l.createGain();
        q.gain.value = j === 0 ? 1 : j === 1 ? 0.53 : 0.24;
        E.connect(F).connect(q).connect(D);
      });
      E.connect(D);
      const O = l.createBufferSource();
      O.buffer = v;
      const R = l.createBiquadFilter();
      R.type = "bandpass";
      R.frequency.value = 2800;
      R.Q.value = 0.8;
      const _ = l.createGain();
      _.gain.setValueAtTime(0.0001, c);
      _.gain.exponentialRampToValueAtTime(0.018, c + 0.04);
      _.gain.exponentialRampToValueAtTime(0.0001, c + o);
      O.connect(R).connect(_).connect(D);
      const P = l.createStereoPanner();
      P.pan.value = Math.sin(u * 1.7) * 0.22;
      D.connect(M).connect(P);
      const B = l.createGain();
      B.gain.value = 0.2;
      P.connect(s);
      P.connect(B).connect(r);
      E.start(c);
      E.stop(c + o + 0.05);
      N.start(c);
      N.stop(c + o + 0.05);
      O.start(c, 0.1, o + 0.02);
    });
    [4.75, 8.1, 10.45, 13.8].forEach((A, u) => {
      const c = l.createBufferSource();
      c.buffer = v;
      const o = l.createBiquadFilter();
      o.type = "bandpass";
      o.frequency.value = 1600 + u * 160;
      o.Q.value = 0.6;
      const g = l.createGain();
      g.gain.setValueAtTime(0.0001, A);
      g.gain.exponentialRampToValueAtTime(0.023, A + 0.09);
      g.gain.exponentialRampToValueAtTime(0.0001, A + 0.4);
      c.connect(o).connect(g).connect(s);
      c.start(A, u * 0.2, 0.5);
    });
    return l.startRendering();
  }
  async function synthPiece() {
    const l = new OfflineAudioContext(2, Math.ceil(882000), 44100);
    const s = bruitBlanc(l, 3, 77);
    const m = l.createBufferSource();
    m.buffer = s;
    m.loop = true;
    const r = l.createBiquadFilter();
    r.type = "lowpass";
    r.frequency.value = 900;
    const b = l.createGain();
    b.gain.setValueAtTime(0.0001, 0);
    b.gain.exponentialRampToValueAtTime(0.0016, 1.5);
    b.gain.setValueAtTime(0.0016, 18.5);
    b.gain.exponentialRampToValueAtTime(0.0001, 19.9);
    m.connect(r).connect(b).connect(l.destination);
    m.start(0);
    const h = l.createOscillator();
    h.type = "sawtooth";
    h.frequency.setValueAtTime(180, 9);
    h.frequency.linearRampToValueAtTime(140, 9.6);
    const v = l.createBiquadFilter();
    v.type = "bandpass";
    v.frequency.value = 1200;
    v.Q.value = 6;
    const p = l.createGain();
    p.gain.setValueAtTime(0.0001, 9);
    p.gain.exponentialRampToValueAtTime(0.006, 9.15);
    p.gain.exponentialRampToValueAtTime(0.0001, 9.7);
    const A = l.createStereoPanner();
    A.pan.value = -0.6;
    h.connect(v).connect(p).connect(A).connect(l.destination);
    h.start(9);
    h.stop(9.8);
    return l.startRendering();
  }
  async function synthDemo(i) {
    switch (i) {
      case "piece":
        return synthPiece();
      case "aube":
        return synthAube();
      case "pluie":
        return synthPluie();
      case "impacts":
        return synthTroisMatieres();
      case "voix":
        return synthVoix();
      default:
        return synthAube();
    }
  }
  function trouverDemo(i) {
    return DEMOS.find((f) => f.id === i) ?? DEMOS[0];
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { DEMOS, synthDemo, trouverDemo });
})((window.Sillage = window.Sillage || {}));

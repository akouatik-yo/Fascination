// Résonance — clavier musical polyphonique (4 timbres, 5 gammes, improvisation), joué dans le moteur audio.
(function (R) {
  "use strict";

  const { h, useEffect, useRef, useState } = R; // noyau

  // Les cinq gammes de l'improvisation : classes de hauteur (do = 0) dans l'ordre de la gamme.
  const GAMMES = [
    { nom: "Ré pentatonique", classes: [2, 5, 7, 9, 0] },
    { nom: "Do majeur", classes: [0, 2, 4, 5, 7, 9, 11] },
    { nom: "Fa lydien", classes: [5, 7, 9, 11, 0, 2, 4] },
    { nom: "La mineur", classes: [9, 11, 0, 2, 4, 5, 7] },
    { nom: "Mi dorien", classes: [4, 6, 7, 9, 11, 1, 2] },
  ];
  const NOMS_TOUCHES = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
  const TIMBRES = [
    [
      [1, 1],
      [2, 0.29],
      [3, 0.12],
      [4.01, 0.07],
    ],
    [
      [1, 1],
      [2.01, 0.34],
      [3.99, 0.23],
      [5.41, 0.2],
    ],
    [
      [0.5, 0.4],
      [1, 1],
      [1.004, 0.55],
      [2, 0.18],
      [3, 0.1],
    ],
    [
      [1, 1],
      [2, 0.6],
      [3, 0.42],
      [4, 0.3],
      [5, 0.19],
      [6, 0.1],
    ],
  ];
  function Clavier({ engine: n }) {
    const [timbre, definirTimbre] = useState(0),
      [octave, definirOctave] = useState(3),
      [improvise, definirImprovise] = useState(!1),
      [gamme, definirGamme] = useState(0),
      notesActives = useRef(new Map()),
      refClavier = useRef(null);
    function relacher(A) {
      const M = notesActives.current.get(A);
      if (!M) return;
      notesActives.current.delete(A);
      const P = M.c.currentTime;
      ((n.keys = Math.max(0, n.keys - 1)),
        (n.tail = P + 2),
        M.g.gain.cancelAndHoldAtTime?.(P),
        M.g.gain.setTargetAtTime(0, P, 0.115),
        M.os.forEach((H) => H.stop(P + 0.8)),
        [...notesActives.current.values()].some((H) => H.n === M.n) || M.el?.removeAttribute("data-on"));
    }
    function jouer(A, M, P = 0.8) {
      if (!n || n.isMic() || notesActives.current.get(A)?.n === M) return;
      (relacher(A), notesActives.current.size >= 10 && relacher(notesActives.current.keys().next().value));
      const H = n.getAudioContext();
      (H.state !== "running" && H.resume(), n.keysLive() || (n.epoch = H.currentTime), n.keys++);
      const y = H.currentTime,
        D = H.createGain(),
        z = 440 * 2 ** ((M - 69) / 12),
        T = [];
      let X = H.createStereoPanner();
      ((X.pan.value = Math.max(-0.63, Math.min(0.63, (M - 60) / 34))), D.connect(X), X.connect(n.pianoBus()));
      const S = P * [0.124, 0.092, 0.081, 0.077][timbre];
      ((D.gain.value = 0),
        D.gain.linearRampToValueAtTime(S, y + (timbre === 2 ? 0.16 : 0.009)),
        D.gain.setTargetAtTime(S * [0.29, 0.04, 0.74, 0.5][timbre], y + 0.19, 0.46));
      for (const [F, k] of TIMBRES[timbre]) {
        const U = H.createOscillator(),
          B = H.createGain();
        ((U.frequency.value = z * F), (B.gain.value = k), U.connect(B), B.connect(D), U.start(), T.push(U));
      }
      const q = refClavier.current?.querySelector('[data-note="' + M + '"]');
      (q?.setAttribute("data-on", "1"), notesActives.current.set(A, { c: H, g: D, n: M, os: T, el: q }));
    }
    (useEffect(() => {
      const A = () => [...notesActives.current.keys()].forEach(relacher);
      return (
        window.addEventListener("blur", A),
        () => {
          (A(), window.removeEventListener("blur", A));
        }
      );
    }, [n]),
      useEffect(() => {
        if (!improvise) return;
        let A = GAMMES[gamme].classes.map((classe) => (octave + 1) * 12 + classe),
          M = 0,
          P = [],
          H = !1;
        function y() {
          if (H) return;
          const D = [0, 2, 4, 7, 5, 4, 2, Math.floor(Math.random() * 9), 3, 5, 7, 9, 7, 5, 4, 2][M % 16],
            z = A[(Math.floor(M / 16) * 3) % A.length],
            T = "mel" + M;
          (jouer(T, A[D % A.length] + 12 * Math.floor(D / A.length), 0.4 + Math.random() * 0.32),
            P.push(setTimeout(() => relacher(T), 670)),
            M % 8 === 0 && (relacher("base"), jouer("base", z - 12, 0.62)),
            M++,
            P.push(setTimeout(y, M % 8 === 0 ? 810 : 270 * (M % 2 ? 1.14 : 0.86))),
            P.length > 20 && P.splice(0, 10));
        }
        return (
          y(),
          () => {
            ((H = !0),
              P.forEach(clearTimeout),
              [...notesActives.current.keys()].filter((D) => typeof D == "string").forEach(relacher));
          }
        );
      }, [improvise, timbre, octave, gamme]));
    function suivreDoigt(A) {
      const M = document.elementFromPoint(A.clientX, A.clientY)?.closest("[data-note]");
      M ? jouer(A.pointerId, Number(M.dataset.note)) : relacher(A.pointerId);
    }
    let compteurBlanches = 0;
    return h(
      "div",
      { className: "rs-pianobox" },
      h(
        "div",
        { className: "rs-switches" },
        h(
          "select",
          { "aria-label": "Timbre", value: timbre, onChange: (A) => definirTimbre(+A.target.value) },
          ["Piano doux", "Cristal", "Brume", "Orgue"].map((A, M) => h("option", { value: M, key: M }, A)),
        ),
        h("button", { onClick: () => definirOctave(Math.max(2, octave - 1)) }, "−"),
        " ",
        octave,
        " ",
        h("button", { onClick: () => definirOctave(Math.min(5, octave + 1)) }, "+"),
        h(
          "select",
          {
            "aria-label": "Gamme de l’improvisation",
            value: gamme,
            onChange: (A) => definirGamme(+A.target.value),
          },
          GAMMES.map((gammeDef, M) => h("option", { value: M, key: M }, gammeDef.nom)),
        ),
        h(
          "button",
          { "aria-pressed": improvise, onClick: () => definirImprovise(!improvise) },
          improvise ? "■ Arrêter" : "▷ Improviser",
        ),
      ),
      h(
        "div",
        {
          className: "rs-rack",
          ref: refClavier,
          onPointerDown: (A) => {
            (A.currentTarget.setPointerCapture(A.pointerId), suivreDoigt(A));
          },
          onPointerMove: (A) => {
            A.currentTarget.hasPointerCapture(A.pointerId) && suivreDoigt(A);
          },
          onLostPointerCapture: (A) => relacher(A.pointerId),
          onContextMenu: (A) => A.preventDefault(),
        },
        Array.from({ length: 25 }, (A, M) => {
          const P = NOMS_TOUCHES[M % 12].includes("♯"),
            H = P ? compteurBlanches - 0.31 : compteurBlanches++;
          return h(
            "div",
            {
              className: P ? "rs-black" : "",
              style: { left: (H * 100) / 15 + "%" },
              "data-note": (octave + 1) * 12 + M,
              key: M,
            },
            !P && NOMS_TOUCHES[M % 12],
            M % 12 === 0 ? octave + M / 12 : "",
          );
        }),
      ),
    );
  }
  Object.assign(R, { Clavier });
})(window.Resonance);

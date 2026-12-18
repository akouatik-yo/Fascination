/* Sillage — clavier musical : 25 touches multi-doigts, quatre timbres, gammes d'improvisation (cinq listes de classes de hauteur). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { elem, useEffect, useRef, useState } = interne;

  // Gammes d'improvisation (classes de hauteur, dans l'ordre des notes) : ré pentatonique mineure, do majeur,
  // fa lydien, la mineur, mi dorien — les mêmes que la brique commune `son/musiques.js`
  const GAMMES_IMPRO = [
    [2, 5, 7, 9, 0],
    [0, 2, 4, 5, 7, 9, 11],
    [5, 7, 9, 11, 0, 2, 4],
    [9, 11, 0, 2, 4, 5, 7],
    [4, 6, 7, 9, 11, 1, 2],
  ];
  const NOMS_TOUCHES = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
  const TIMBRES_PIANO = [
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
  function ClavierPiano({ engine: i }) {
    const [f, l] = useState(0);
    const [s, m] = useState(3);
    const [r, b] = useState(false);
    const [h, v] = useState(0);
    const p = useRef(new Map());
    const A = useRef(null);
    function u(y) {
      const E = p.current.get(y);
      if (!E) {
        return;
      }
      p.current.delete(y);
      const N = E.c.currentTime;
      i.keys = Math.max(0, i.keys - 1);
      i.tail = N + 2;
      E.g.gain.cancelAndHoldAtTime?.(N);
      E.g.gain.setTargetAtTime(0, N, 0.115);
      E.os.forEach((L) => L.stop(N + 0.8));
      if (![...p.current.values()].some((L) => L.n === E.n)) {
        E.el?.removeAttribute("data-on");
      }
    }
    function c(y, E, N = 0.8) {
      if (!i || i.isMic() || p.current.get(y)?.n === E) {
        return;
      }
      u(y);
      if (p.current.size >= 10) {
        u(p.current.keys().next().value);
      }
      const L = i.getAudioContext();
      if (L.state !== "running") {
        L.resume();
      }
      if (!i.keysLive()) {
        i.epoch = L.currentTime;
      }
      i.keys++;
      const M = L.currentTime;
      const D = L.createGain();
      const O = 2 ** ((E - 69) / 12) * 440;
      const R = [];
      let _ = L.createStereoPanner();
      _.pan.value = Math.max(-0.63, Math.min(0.63, (E - 60) / 34));
      D.connect(_);
      _.connect(i.pianoBus());
      const P = N * [0.124, 0.092, 0.081, 0.077][f];
      D.gain.value = 0;
      D.gain.linearRampToValueAtTime(P, M + (f === 2 ? 0.16 : 0.009));
      D.gain.setTargetAtTime(P * [0.29, 0.04, 0.74, 0.5][f], M + 0.19, 0.46);
      for (const [W, j] of TIMBRES_PIANO[f]) {
        const F = L.createOscillator();
        const q = L.createGain();
        F.frequency.value = O * W;
        q.gain.value = j;
        F.connect(q);
        q.connect(D);
        F.start();
        R.push(F);
      }
      const B = A.current?.querySelector('[data-note="' + E + '"]');
      B?.setAttribute("data-on", "1");
      p.current.set(y, {
        c: L,
        g: D,
        n: E,
        os: R,
        el: B,
      });
    }
    useEffect(() => {
      const y = () => [...p.current.keys()].forEach(u);
      window.addEventListener("blur", y);
      return () => {
        y();
        window.removeEventListener("blur", y);
      };
    }, [i]);
    useEffect(() => {
      if (!r) {
        return;
      }
      let y = GAMMES_IMPRO[h].map((D) => 12 * (Number(s) + 1) + D);
      let E = 0;
      let N = [];
      let L = false;
      function M() {
        if (L) {
          return;
        }
        const D = [0, 2, 4, 7, 5, 4, 2, Math.floor(Math.random() * 9), 3, 5, 7, 9, 7, 5, 4, 2][E % 16];
        const O = y[(Math.floor(E / 16) * 3) % y.length];
        const R = "mel" + E;
        c(R, y[D % y.length] + Math.floor(D / y.length) * 12, 0.4 + Math.random() * 0.32);
        N.push(setTimeout(() => u(R), 670));
        if (E % 8 === 0) {
          u("base");
          c("base", O - 12, 0.62);
        }
        E++;
        N.push(setTimeout(M, E % 8 === 0 ? 810 : (E % 2 ? 1.14 : 0.86) * 270));
        if (N.length > 20) {
          N.splice(0, 10);
        }
      }
      M();
      return () => {
        L = true;
        N.forEach(clearTimeout);
        [...p.current.keys()].filter((D) => typeof D == "string").forEach(u);
      };
    }, [r, f, s, h]);
    function o(y) {
      const E = document.elementFromPoint(y.clientX, y.clientY)?.closest("[data-note]");
      if (E) {
        c(y.pointerId, Number(E.dataset.note));
      } else {
        u(y.pointerId);
      }
    }
    let g = 0;
    return elem(
      "div",
      {
        className: "pianobox",
      },
      elem(
        "div",
        {
          className: "switches",
        },
        elem(
          "select",
          {
            "aria-label": "Timbre",
            value: f,
            onChange: (y) => l(+y.target.value),
          },
          ["Piano doux", "Cristal", "Brume", "Orgue"].map((y, E) =>
            elem(
              "option",
              {
                value: E,
                key: E,
              },
              y,
            ),
          ),
        ),
        elem(
          "button",
          {
            onClick: () => m(Math.max(2, s - 1)),
          },
          "−",
        ),
        " ",
        s,
        " ",
        elem(
          "button",
          {
            onClick: () => m(Math.min(5, s + 1)),
          },
          "+",
        ),
        elem(
          "select",
          {
            "aria-label": "Gamme de l’improvisation",
            value: h,
            onChange: (y) => v(+y.target.value),
          },
          ["Ré pentatonique", "Do majeur", "Fa lydien", "La mineur", "Mi dorien"].map((y, E) =>
            elem(
              "option",
              {
                value: E,
                key: E,
              },
              y,
            ),
          ),
        ),
        elem(
          "button",
          {
            "aria-pressed": r,
            onClick: () => b(!r),
          },
          r ? "■ Arrêter" : "▷ Improviser",
        ),
      ),
      elem(
        "div",
        {
          className: "rack",
          ref: A,
          onPointerDown: (y) => {
            y.currentTarget.setPointerCapture(y.pointerId);
            o(y);
          },
          onPointerMove: (y) => {
            if (y.currentTarget.hasPointerCapture(y.pointerId)) {
              o(y);
            }
          },
          onLostPointerCapture: (y) => u(y.pointerId),
          onContextMenu: (y) => y.preventDefault(),
        },
        Array.from(
          {
            length: 25,
          },
          (y, E) => {
            const N = NOMS_TOUCHES[E % 12].includes("♯");
            const L = N ? g - 0.31 : g++;
            return elem(
              "div",
              {
                className: N ? "black" : "",
                style: {
                  left: (L * 100) / 15 + "%",
                },
                "data-note": (s + 1) * 12 + E,
                key: E,
              },
              !N && NOMS_TOUCHES[E % 12],
              E % 12 === 0 ? s + E / 12 : "",
            );
          },
        ),
      ),
    );
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { ClavierPiano });
})((window.Sillage = window.Sillage || {}));

/* Sillage — vision MilkDrop : le moteur Butterchurn 2.6.7 (WebGL 2, licence MIT) piloté par l'analyseur du moteur audio. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { elem, useEffect, useRef, useState } = interne;
  // depuis sillage-milkdrop-presets.js
  const { PRESETS_MILKDROP } = interne;

  // Moteur MilkDrop (Butterchurn), chargé avant ce script
  const moteurMilkdrop = window.butterchurn.default ?? window.butterchurn;

  function VisionMilkdrop({ engine: i, presetId: f, active: l, intensity: s, variant: m }) {
    const r = useRef(null);
    const b = useRef(null);
    const h = useRef(l);
    const [v, p] = useState(null);
    const [A, u] = useState(false);
    useEffect(() => {
      h.current = l;
    }, [l]);
    useEffect(() => {
      if (!l || !i) {
        return;
      }
      const c = r.current;
      if (!c) {
        return;
      }
      let o = false;
      p(null);
      u(false);
      try {
        if (!document.createElement("canvas").getContext("webgl2")) {
          p(
            "Ce navigateur n’expose pas WebGL 2. MilkDrop reste indisponible, mais toutes les autres vues fonctionnent.",
          );
          return;
        }
        const y = i.getAudioContext();
        const E = c.parentElement?.getBoundingClientRect();
        const N = Math.max(320, Math.round(E?.width ?? 960));
        const L = Math.max(240, Math.round(E?.height ?? 540));
        // définition réduite (≈ 0,42 Mpx, agrandie par le navigateur) : les presets sont flous par nature,
        // et c'est ce qui coûte le plus sur une tablette ; maillage de déformation allégé (32 × 24)
        const M = Math.min(1, window.devicePixelRatio || 1, Math.sqrt(420000 / (N * L)));
        c.width = Math.round(N * M);
        c.height = Math.round(L * M);
        const D = moteurMilkdrop.createVisualizer(y, c, {
          width: c.width,
          height: c.height,
          pixelRatio: 1,
          meshWidth: 32,
          meshHeight: 24,
        });
        D.connectAudio(i.getAudioNode());
        D.setRendererSize(c.width, c.height);
        b.current = D;
        u(true);
        const O = PRESETS_MILKDROP.find((B) => B.id === f) ?? PRESETS_MILKDROP[0];
        D.loadPreset(O.preset, 0);
        const R = new ResizeObserver(() => {
          const B = c.parentElement?.getBoundingClientRect();
          if (!B) {
            return;
          }
          const W = Math.round(B.width * M);
          const j = Math.round(B.height * M);
          if (!(W < 10) && !(j < 10)) {
            c.width = W;
            c.height = j;
            D.setRendererSize(W, j);
          }
        });
        if (c.parentElement) {
          R.observe(c.parentElement);
        }
        let _ = 0;
        const P = () => {
          if (!o) {
            try {
              D.render();
            } catch {}
            _ = requestAnimationFrame(P);
          }
        };
        _ = requestAnimationFrame(P);
        return () => {
          o = true;
          R.disconnect();
          cancelAnimationFrame(_);
          try {
            D.disconnectAudio();
            c.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
          } catch {}
          b.current = null;
          u(false);
        };
      } catch (g) {
        p(
          `Le moteur MilkDrop n’a pas pu démarrer sur cette tablette (${g instanceof Error ? g.message : "WebGL indisponible"}).`,
        );
      }
    }, [l, i]);
    useEffect(() => {
      if (!A || !b.current) {
        return;
      }
      const c = PRESETS_MILKDROP.find((o) => o.id === f) ?? PRESETS_MILKDROP[0];
      b.current.loadPreset(c.preset, 1.7);
    }, [f, A]);
    return elem(
      "div",
      {
        className: "absolute inset-0 overflow-hidden bg-[#050706]",
      },
      elem("canvas", {
        ref: r,
        className: "h-full w-full",
        style: {
          // (plus de filtre CSS sur ce canevas : il forçait une recopie de chaque image ; les presets font la variation)
          opacity: s < 0.15 ? 0.55 : 1,
        },
      }),
      v
        ? elem(
            "div",
            {
              className: "absolute inset-0 flex items-center justify-center bg-[#080a09]/94 p-8 text-center",
            },
            elem(
              "div",
              {
                className: "max-w-sm",
              },
              elem(
                "p",
                {
                  className: "font-display text-2xl text-[#f1eee2]",
                },
                "La lumière manque.",
              ),
              elem(
                "p",
                {
                  className: "mt-3 text-xs leading-5 text-[#9aa096]",
                },
                v,
              ),
              elem(
                "p",
                {
                  className: "mt-4 text-[10px] uppercase tracking-[0.2em] text-[#ffb27b]",
                },
                "Les autres vues restent synchronisées.",
              ),
            ),
          )
        : null,
      !v && !A
        ? elem(
            "div",
            {
              className: "absolute inset-0 flex items-center justify-center bg-[#060807]",
            },
            elem(
              "div",
              {
                className: "flex items-center gap-3 text-[10px] uppercase tracking-[0.22em] text-[#9aa096]",
              },
              elem("span", {
                className: "h-1 w-1 animate-pulse rounded-full bg-[#ffb27b]",
              }),
              "ouverture du moteur MilkDrop",
            ),
          )
        : null,
    );
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { VisionMilkdrop });
})((window.Sillage = window.Sillage || {}));

/* Sillage — scène : la zone d'image (canevas des visions, bandeau, variation, plein écran, bouton d'écoute) et
   creerVisions(canevas, analyse, options), la boucle de dessin des visions seules (réutilisable par Fusion et Résonance). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { Fragment, elem, useEffect, useRef, useState } = interne;
  // depuis sillage-icones.js
  const { IconeMaximize2, IconeMinimize2, IconePalette, IconePause, IconePlay, IconeSparkles } = interne;
  // depuis sillage-visions-commun.js
  const { fixerPresetCourant } = interne;
  // depuis sillage-milkdrop.js
  const { VisionMilkdrop } = interne;
  // depuis sillage-galerie.js
  const { SIGNAUX_VISION, USINES_VISIONS, VISIONS, filtreAspect, trouverPreset } = interne;

  // creerVisions(canevas, analyse, options) : dessine les visions (hors MilkDrop) sur un canevas 2D, au rythme de l'analyseur
  // `analyse` est un MoteurAudio (voir Sillage.creerMoteur). Options : obtenirPreset(), obtenirIntensite(), variation (id de
  // variation par défaut), intensite, boucle (false : l'appelant appelle dessiner() à chaque image).
  // Renvoie { choisir(id), dessiner(), redimensionner(), detruire() }.
  function creerVisions(canvas, analyse, options = {}) {
    const i = analyse;
    const w = canvas;
    const boucleAuto = options.boucle !== false;
    let idCourant = null;
    let cache = {};
    let dernierPreset = null;
    let arreter = null;
    let imageSuivante = null;
    let redim = null;
    const obtenirPreset = options.obtenirPreset ?? (() => trouverPreset(idCourant, options.variation));
    const obtenirIntensite = options.obtenirIntensite ?? (() => options.intensite ?? 0.72);
    function demarrer() {
      const C = w.getContext("2d", {
        alpha: false,
      });
      if (!C) {
        return;
      }
      if (idCourant !== "milkdrop" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        w.animate(
          [
            {
              opacity: 0.18,
            },
            {
              opacity: 1,
            },
          ],
          {
            duration: 540,
            easing: "ease-out",
          },
        );
      }
      let S = 0;
      let U = 0;
      let k = 0;
      let G = 1;
      let X = 1;
      let H = 0;
      let Y = 0;
      let K = -1;
      let Z = "";
      let J = -1;
      let oe = 0;
      const planifier = () => {
        if (boucleAuto) S = requestAnimationFrame(de);
      };
      cache = {};
      const te = () => {
        const Se = w.getBoundingClientRect();
        const Ae =
          Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2350000 / Math.max(1, Se.width * Se.height))) * X;
        const Te = Math.max(1, Math.round(Se.width));
        const re = Math.max(1, Math.round(Se.height));
        if (Te !== U || re !== k || Ae !== G) {
          U = Te;
          k = re;
          G = Ae;
          w.width = Math.round(U * G);
          w.height = Math.round(k * G);
        }
      };
      C.clearRect(0, 0, w.width, w.height);
      const de = () => {
        const Se = performance.now();
        const Ae = Se - H;
        const Te = i.getState().isPlaying || i.isMic() || i.keysLive();
        if (H && Ae < (Te ? (X < 0.68 ? 31 : 14) : 32)) {
          planifier();
          return;
        }
        if (H && Te && Ae < 200) {
          Y = Ae > 39 ? Y + 1 : Math.max(-120, Y - 1);
          if (Y > 14) {
            X = Math.max(0.55, X * 0.81);
            Y = 0;
          }
          if (Y <= -120 && Ae < 19) {
            X = Math.min(1, X + 0.05);
            Y = 0;
          }
        }
        H = Se;
        const re = w.width * 100000 + w.height;
        te();
        const ue = obtenirPreset();
        if (ue !== dernierPreset) {
          dernierPreset = ue;
          fixerPresetCourant(ue);
        }
        if (
          !Te &&
          (i.currentTime() > 0 || i.getState().status === "paused") &&
          K === i.currentTime() &&
          Z === ue.id + obtenirIntensite() &&
          re === w.width * 100000 + w.height &&
          J === i.revision
        ) {
          planifier();
          return;
        }
        K = i.currentTime();
        Z = ue.id + obtenirIntensite();
        if (J !== i.revision) {
          J = i.revision;
          cache = {};
          C.clearRect(0, 0, U * G, k * G);
        }
        oe += Math.min(0.08, Ae / 1000) * (ue.look?.speed ?? 1);
        const Oe = performance.now();
        const Ue = i.sample();
        const Xe = performance.now();
        if (idCourant !== "milkdrop" && U > 4 && k > 4) {
          if (!cache[idCourant]) {
            const tt = USINES_VISIONS[idCourant];
            if (tt) {
              cache[idCourant] = tt();
            }
          }
          const Ge = cache[idCourant];
          if (Ge) {
            C.setTransform(G, 0, 0, G, 0, 0);
            const tt = i.getBeat();
            const mt = tt.period || 1;
            const vt = i.clock();
            const Mt = tt.ref + Math.floor((vt - tt.ref) / mt) * mt;
            Ue.beat = {
              ...tt,
              lastBeat: Mt,
              nextBeat: Mt + mt,
              evidence: tt.confidence,
              deviation: (i.onsets.at(-1)?.dev ?? 0) * mt,
            };
            C.save();
            Ge.draw({
              look: ue.look,
              realTime: vt,
              ctx: C,
              w: U,
              h: k,
              frame: Ue,
              time: oe,
              history: i.history,
              intensity: obtenirIntensite(),
              preset: obtenirPreset(),
              engine: i,
              revision: i.revision,
            });
            C.restore();
            const je = obtenirPreset();
            const Ht = Math.round(je.mode) % 3;
            if (Ht !== 0) {
              C.save();
              C.globalCompositeOperation = Ht === 1 ? "hue" : "overlay";
              C.globalAlpha = Ht === 1 ? 0.5 : 0.34;
              const Rt = C.createLinearGradient(0, 0, 0, k);
              Rt.addColorStop(0, je.colors[1]);
              Rt.addColorStop(0.55, je.colors[2]);
              Rt.addColorStop(1, je.colors[3]);
              C.fillStyle = Rt;
              C.fillRect(0, 0, U, k);
              C.restore();
            }
          }
        }
        const Ie = performance.now();
        const qe = (window.__perf ??= {
          sample: 0,
          draw: 0,
        });
        qe.sample = qe.sample * 0.9 + (Xe - Oe) * 0.1;
        qe.draw = qe.draw * 0.9 + (Ie - Xe) * 0.1;
        planifier();
      };
      planifier();

      imageSuivante = de;
      redim = te;
      arreter = () => cancelAnimationFrame(S);
    }
    return {
      choisir(id) {
        arreter?.();
        idCourant = id;
        cache = {};
        dernierPreset = null;
        demarrer();
      },
      dessiner() {
        imageSuivante?.();
      },
      redimensionner() {
        redim?.();
      },
      detruire() {
        arreter?.();
        arreter = null;
      },
    };
  }

  function ScenePrincipale({
    engine: i,
    viewId: f,
    intensity: l,
    isPlaying: s,
    currentTime: m,
    silent: r,
    sourceKind: b,
    presetId: h,
    presetOptions: v,
    viewPreset: p,
    onPresetChange: A,
    onPlay: u,
    onPause: c,
    keyboardOpen: o,
  }) {
    const g = useRef(null);
    const y = useRef(null);
    const N = useRef(l);
    const L = useRef(p);
    useEffect(() => {
      L.current = p;
      fixerPresetCourant(p);
    }, [p]);
    const [M, D] = useState(true);
    const O = useRef(0);
    function R() {
      D(true);
      clearTimeout(O.current);
      O.current = window.setTimeout(() => D(false), 2900);
    }
    const [_, P] = useState(false);
    const [B, W] = useState(true);
    useEffect(() => {
      W(true);
      const w = window.setTimeout(() => W(false), 4200);
      return () => window.clearTimeout(w);
    }, [f]);
    const j = VISIONS.find((w) => w.id === f) ?? VISIONS[0];
    useEffect(() => {
      N.current = l;
    }, [l]);
    useEffect(() => {
      const w = () => {
        R();
        P(document.fullscreenElement === g.current);
      };
      document.addEventListener("fullscreenchange", w);
      return () => document.removeEventListener("fullscreenchange", w);
    }, []);
    useEffect(() => {
      if (!i) {
        return;
      }
      const w = y.current;
      if (!w) {
        return;
      }
      const visions = creerVisions(w, i, { obtenirPreset: () => L.current, obtenirIntensite: () => N.current });
      visions.choisir(f);
      return () => visions.detruire();
    }, [i, f]);
    const F = async () => {
      if (g.current) {
        try {
          if (document.fullscreenElement) {
            await document.exitFullscreen();
          } else {
            await g.current.requestFullscreen();
          }
        } catch {}
      }
    };
    const q = !i?.keysLive() && !o && !s && b !== "mic" && m < 0.2;
    return elem(
      "div",
      {
        id: "stage-view",
        ref: g,
        onPointerMove: R,
        onPointerDown: R,
        "data-quiet": _ && !M,
        className:
          "group relative min-h-[342px] flex-1 overflow-hidden rounded-[22px] border border-white/[0.075] bg-[#060807] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9)] lg:min-h-0",
      },
      elem("canvas", {
        ref: y,
        className: "absolute inset-0 h-full w-full",
        "aria-label": `Visualisation ${j.name}`,
        style: {
          filter: p.look && p.look.id !== "natif" ? filtreAspect(p.look) : undefined,
          visibility: f === "milkdrop" ? "hidden" : "visible",
        },
        key: f === "milkdrop" ? "off" : "on",
      }),
      f === "milkdrop"
        ? elem(VisionMilkdrop, {
            engine: i,
            presetId: h,
            active: f === "milkdrop",
            intensity: l,
            variant: p,
          })
        : null,
      elem("div", {
        className: "pointer-events-none absolute inset-0 z-[2] transition-colors duration-500",
        style: {
          backgroundColor: `rgba(3, 5, 4, ${(1 - l) * 0.22})`,
        },
      }),
      elem(
        "div",
        {
          className:
            "stagebar pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between bg-gradient-to-b from-black/55 via-black/10 to-transparent p-4 pb-10 sm:p-5",
        },
        elem(
          "div",
          {
            className: "flex items-center gap-2.5",
          },
          elem(
            "span",
            {
              className:
                "flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-2.5 py-1.5 text-[8px] font-medium uppercase tracking-[0.2em] text-[#e9eadf]/65 backdrop-blur-md",
            },
            b === "mic"
              ? elem(
                  Fragment,
                  null,
                  elem("span", {
                    className: "h-1.5 w-1.5 rounded-full bg-[#ff866d] shadow-[0_0_8px_#ff866d]",
                  }),
                  "micro direct",
                )
              : r
                ? elem(
                    Fragment,
                    null,
                    elem("span", {
                      className: "h-1.5 w-1.5 rounded-full bg-[#c9df91]/65",
                    }),
                    "silence habité",
                  )
                : elem(
                    Fragment,
                    null,
                    elem("span", {
                      className: "live-dot h-1.5 w-1.5 rounded-full bg-[#a8eacd]",
                    }),
                    "à l’écoute",
                  ),
          ),
          elem(
            "span",
            {
              className:
                "hidden rounded-full border border-white/[0.07] bg-black/20 px-2.5 py-1.5 text-[8px] uppercase tracking-[0.17em] text-white/35 backdrop-blur-md sm:inline-flex",
            },
            j.name,
            " · ",
            j.eyebrow,
          ),
        ),
        elem(
          "div",
          {
            className: "pointer-events-auto flex items-center gap-1.5",
          },
          elem(
            "label",
            {
              className:
                "flex h-8 items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 text-[9px] uppercase tracking-[0.13em] text-white/60 backdrop-blur-md transition hover:border-white/20 hover:text-white",
            },
            f === "milkdrop"
              ? elem(IconeSparkles, {
                  size: 11,
                  strokeWidth: 1.5,
                  className: "text-[#ffb27b]",
                })
              : elem(IconePalette, {
                  size: 11,
                  strokeWidth: 1.5,
                  className: "text-[#c9df91]",
                }),
            elem(
              "span",
              {
                className: "hidden sm:inline",
              },
              f === "milkdrop" ? "preset" : "variation",
            ),
            elem(
              "select",
              {
                value: h,
                onChange: (w) => A(w.target.value),
                className:
                  "max-w-[104px] appearance-none bg-transparent text-[9px] font-medium uppercase tracking-[0.1em] text-[#f1eee2] outline-none sm:max-w-[148px]",
                "aria-label": f === "milkdrop" ? "Choisir un preset MilkDrop" : "Choisir une variation",
              },
              v.map((w) =>
                elem(
                  "option",
                  {
                    value: w.id,
                    className: "bg-[#111512] text-[#f1eee2]",
                    key: w.id,
                  },
                  w.name,
                ),
              ),
            ),
          ),
          elem(
            "button",
            {
              onClick: F,
              "aria-label": _ ? "Quitter le plein écran" : "Passer en plein écran",
              className:
                "flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/35 text-white/60 backdrop-blur-md transition hover:border-white/25 hover:text-white",
            },
            _
              ? elem(IconeMinimize2, {
                  size: 13,
                  strokeWidth: 1.5,
                })
              : elem(IconeMaximize2, {
                  size: 13,
                  strokeWidth: 1.5,
                }),
          ),
        ),
      ),
      q
        ? elem(
            "button",
            {
              onClick: u,
              className:
                "group/play absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 outline-none",
              "aria-label": "Lancer l’écoute",
            },
            elem(
              "span",
              {
                className:
                  "relative flex h-[74px] w-[74px] items-center justify-center rounded-full border border-[#f1eee2]/25 bg-[#0d100e]/55 text-[#f1eee2] shadow-[0_0_60px_rgba(255,178,123,0.13)] backdrop-blur-md transition duration-500 group-hover/play:scale-105 group-hover/play:border-[#ffb27b]/60 group-hover/play:bg-[#181b16]/70",
              },
              elem("span", {
                className:
                  "absolute inset-[-9px] rounded-full border border-[#ffb27b]/10 transition duration-700 group-hover/play:scale-110 group-hover/play:border-[#ffb27b]/20",
              }),
              elem(IconePlay, {
                size: 22,
                fill: "currentColor",
                strokeWidth: 1,
                className: "ml-1",
              }),
            ),
            elem(
              "span",
              {
                className:
                  "rounded-full border border-white/[0.07] bg-black/35 px-3 py-1.5 text-[8px] uppercase tracking-[0.2em] text-white/55 backdrop-blur-md transition group-hover/play:text-white/80",
              },
              i?.pendingPlay ? "Préparation…" : "Lancer l’écoute",
            ),
          )
        : null,
      s
        ? elem(
            "button",
            {
              onClick: c,
              "aria-label": "Mettre en pause",
              className:
                "absolute left-1/2 top-1/2 z-20 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/0 bg-black/0 text-white/0 backdrop-blur-none transition duration-300 hover:border-white/15 hover:bg-black/30 hover:text-white/70 focus-visible:border-white/20 focus-visible:bg-black/30 focus-visible:text-white",
            },
            elem(IconePause, {
              size: 15,
              fill: "currentColor",
            }),
          )
        : null,
      elem(
        "div",
        {
          onPointerEnter: () => W(true),
          onPointerLeave: () => W(false),
          className: `absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#050706] via-[#060807]/78 to-transparent px-5 pb-4 pt-16 transition-all duration-700 sm:px-6 sm:pb-5 ${B ? "opacity-100" : "translate-y-3 opacity-0"}`,
        },
        elem(
          "div",
          {
            className: "flex items-end justify-between gap-6",
          },
          elem(
            "div",
            {
              className: "min-w-0",
            },
            elem(
              "div",
              {
                className: "mb-1.5 flex items-center gap-2 text-[8px] uppercase tracking-[0.22em] text-white/35",
              },
              elem(
                "span",
                {
                  className: "text-[#ffb27b]/80",
                },
                j.number,
              ),
              elem("span", {
                className: "h-px w-4 bg-white/15",
              }),
              elem("span", null, j.eyebrow),
            ),
            elem(
              "h2",
              {
                className:
                  "stage-title font-display text-[clamp(1.65rem,3.1vw,2.85rem)] leading-none tracking-[-0.035em] text-[#f1eee2]",
                key: f,
              },
              j.name,
            ),
            elem(
              "p",
              {
                className: "stage-hint mt-2 max-w-[560px] text-[11px] leading-[1.55] text-[#d9dccf]/60 sm:text-[12px]",
                key: `${f}-hint`,
              },
              j.reveals,
            ),
          ),
          elem(
            "div",
            {
              className: "hidden shrink-0 flex-col items-end gap-1.5 pb-0.5 sm:flex",
            },
            elem(
              "span",
              {
                className:
                  "rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 py-1 text-[7px] uppercase tracking-[0.16em] text-white/34",
              },
              SIGNAUX_VISION[f] ?? j.eyebrow,
            ),
            elem(
              "span",
              {
                className: "text-[7px] uppercase tracking-[0.16em] text-white/22",
              },
              i?.keysLive()
                ? "clavier en direct"
                : s
                  ? "image et son sur la même horloge"
                  : b === "mic"
                    ? "direct"
                    : "pause · image figée sur l’instant",
            ),
          ),
        ),
      ),
    );
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { ScenePrincipale, creerVisions });
})((window.Sillage = window.Sillage || {}));

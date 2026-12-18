/* Sillage — interface : en-tête, barre de transport, frise du fichier, feuille des sources sonores. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { borner, classes, elem, useEffect, useRef, useState } = interne;
  // depuis sillage-icones.js
  const {
    IconeAudioLines,
    IconeBookOpen,
    IconeCheck,
    IconeFileAudio,
    IconeFileUp,
    IconeFolderOpen,
    IconeLoaderCircle,
    IconeMic,
    IconeMicOff,
    IconePause,
    IconePlay,
    IconeRotateCcw,
    IconeRotateCw,
    IconeShieldCheck,
    IconeSunMedium,
    IconeUpload,
    IconeVolume2,
    IconeVolumeX,
    IconeX,
  } = interne;
  // depuis sillage-analyse.js
  const { formaterDuree } = interne;
  // depuis sillage-demos.js
  const { DEMOS } = interne;
  // depuis sillage-visions-commun.js
  const { COULEURS, hexVersRgba } = interne;

  function FeuilleSources({
    open: i,
    onClose: f,
    activeDemo: l,
    sourceKind: s,
    analyzing: m,
    progress: r,
    isListening: b,
    onSelectDemo: h,
    onChooseFile: v,
    onDropFile: p,
    onMic: A,
    onStopMic: u,
  }) {
    const c = useRef(null);
    useEffect(() => {
      if (!i) {
        return;
      }
      const o = (g) => {
        if (g.key === "Escape") {
          f();
        }
      };
      document.addEventListener("keydown", o);
      c.current?.focus();
      return () => document.removeEventListener("keydown", o);
    }, [i, f]);
    if (i) {
      return elem(
        "div",
        {
          className: "fixed inset-0 z-50 flex justify-end",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "Sources sonores",
        },
        elem("button", {
          className: "sheet-backdrop absolute inset-0 bg-black/65 backdrop-blur-[5px]",
          onClick: f,
          "aria-label": "Fermer les sources",
        }),
        elem(
          "div",
          {
            ref: c,
            tabIndex: -1,
            className:
              "sheet-panel editorial-scroll relative h-full w-full max-w-[430px] overflow-y-auto border-l border-white/[0.09] bg-[#0a0d0b] shadow-[-30px_0_80px_rgba(0,0,0,0.55)] outline-none",
          },
          elem(
            "div",
            {
              className:
                "sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.065] bg-[#0a0d0b]/92 px-5 pb-3 pt-4 backdrop-blur-xl",
            },
            elem(
              "div",
              null,
              elem(
                "p",
                {
                  className: "text-[7.5px] uppercase tracking-[0.23em] text-[#dfe4d7]/30",
                },
                "Choisir ce que l’on écoute",
              ),
              elem(
                "h2",
                {
                  className: "mt-1 font-display text-[23px] tracking-[-0.025em] text-[#f1eee2]",
                },
                "Sources",
              ),
            ),
            elem(
              "button",
              {
                onClick: f,
                className:
                  "flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] text-[#dfe4d7]/45 transition hover:border-white/[0.18] hover:text-[#f1eee2]",
                "aria-label": "Fermer",
              },
              elem(IconeX, {
                size: 14,
                strokeWidth: 1.5,
              }),
            ),
          ),
          elem(
            "div",
            {
              className: "space-y-5 px-5 py-5",
            },
            elem(
              "section",
              null,
              elem(
                "div",
                {
                  className: "mb-2.5 flex items-center justify-between",
                },
                elem(
                  "h3",
                  {
                    className: "text-[8px] uppercase tracking-[0.19em] text-[#dfe4d7]/37",
                  },
                  "Démonstrations intégrées",
                ),
                elem(
                  "span",
                  {
                    className: "text-[7px] uppercase tracking-[0.13em] text-[#dfe4d7]/22",
                  },
                  "générées localement",
                ),
              ),
              elem(
                "div",
                {
                  className: "space-y-1.5",
                },
                DEMOS.map((o, g) => {
                  const y = s === "demo" && l === o.id;
                  return elem(
                    "button",
                    {
                      onClick: () => h(o.id),
                      className: classes(
                        "group flex w-full items-start gap-3 rounded-[12px] border px-3 py-3 text-left transition duration-300",
                        y
                          ? "border-[#ffb27b]/25 bg-[linear-gradient(110deg,rgba(255,178,123,0.075),rgba(255,255,255,0.018))]"
                          : "border-white/[0.065] bg-white/[0.012] hover:border-white/[0.13] hover:bg-white/[0.03]",
                      ),
                      key: o.id,
                    },
                    elem(
                      "span",
                      {
                        className: classes(
                          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[7px]",
                          y ? "border-[#ffb27b]/30 text-[#ffb27b]" : "border-white/[0.08] text-[#dfe4d7]/27",
                        ),
                      },
                      y
                        ? m
                          ? elem(IconeLoaderCircle, {
                              size: 10,
                              className: "animate-spin",
                            })
                          : elem(IconeCheck, {
                              size: 10,
                            })
                        : `0${g + 1}`,
                    ),
                    elem(
                      "span",
                      {
                        className: "min-w-0 flex-1",
                      },
                      elem(
                        "span",
                        {
                          className: "flex items-baseline justify-between gap-3",
                        },
                        elem(
                          "span",
                          {
                            className: "text-[11px] tracking-[-0.01em] text-[#ececdf]/85",
                          },
                          o.name,
                        ),
                        elem(
                          "span",
                          {
                            className: "shrink-0 font-mono text-[7px] text-[#dfe4d7]/27",
                          },
                          o.duration,
                          " s",
                        ),
                      ),
                      elem(
                        "span",
                        {
                          className: "mt-0.5 block text-[7px] uppercase tracking-[0.13em] text-[#dfe4d7]/27",
                        },
                        o.kind,
                        " · ",
                        o.subtitle.split(" · ")[0],
                      ),
                      elem(
                        "span",
                        {
                          className: "mt-1.5 block text-[8px] leading-[1.65] text-[#dfe4d7]/35",
                        },
                        o.description,
                      ),
                    ),
                  );
                }),
              ),
            ),
            elem("div", {
              className: "h-px bg-white/[0.06]",
            }),
            elem(
              "section",
              null,
              elem(
                "h3",
                {
                  className: "mb-2.5 text-[8px] uppercase tracking-[0.19em] text-[#dfe4d7]/37",
                },
                "Votre son",
              ),
              elem(
                "button",
                {
                  onClick: v,
                  onDragOver: (o) => {
                    o.preventDefault();
                  },
                  onDrop: (o) => {
                    o.preventDefault();
                    const g = o.dataTransfer.files?.[0];
                    if (g) {
                      p(g);
                    }
                  },
                  className:
                    "group flex w-full flex-col items-center justify-center rounded-[13px] border border-dashed border-white/[0.13] bg-white/[0.014] px-4 py-6 text-center transition hover:border-[#ffb27b]/35 hover:bg-[#ffb27b]/[0.025]",
                },
                elem(
                  "span",
                  {
                    className:
                      "flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.09] bg-black/25 text-[#ffb27b]/75 transition group-hover:border-[#ffb27b]/30",
                  },
                  elem(IconeFileUp, {
                    size: 15,
                    strokeWidth: 1.4,
                  }),
                ),
                elem(
                  "span",
                  {
                    className: "mt-2.5 text-[10px] text-[#e7e9dd]/70",
                  },
                  "Choisir un fichier audio",
                ),
                elem(
                  "span",
                  {
                    className: "mt-1 text-[8px] leading-4 text-[#dfe4d7]/28",
                  },
                  "ou déposer ici · wav, mp3, m4a, ogg selon le navigateur",
                ),
              ),
            ),
            elem(
              "section",
              null,
              elem(
                "h3",
                {
                  className: "mb-2.5 text-[8px] uppercase tracking-[0.19em] text-[#dfe4d7]/37",
                },
                "Écoute au micro",
              ),
              elem(
                "div",
                {
                  className: classes(
                    "rounded-[13px] border p-3.5",
                    b ? "border-[#ff866d]/28 bg-[#ff866d]/[0.04]" : "border-white/[0.07] bg-white/[0.014]",
                  ),
                },
                elem(
                  "div",
                  {
                    className: "flex items-start gap-3",
                  },
                  elem(
                    "span",
                    {
                      className: classes(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                        b ? "border-[#ff866d]/25 text-[#ff866d]" : "border-white/[0.09] text-[#dfe4d7]/40",
                      ),
                    },
                    b
                      ? elem(IconeAudioLines, {
                          size: 14,
                          strokeWidth: 1.4,
                        })
                      : elem(IconeMic, {
                          size: 14,
                          strokeWidth: 1.4,
                        }),
                  ),
                  elem(
                    "div",
                    {
                      className: "min-w-0 flex-1",
                    },
                    elem(
                      "p",
                      {
                        className: "text-[10px] text-[#e7e9dd]/72",
                      },
                      b ? "Le micro est ouvert" : "Le monde comme source",
                    ),
                    elem(
                      "p",
                      {
                        className: "mt-1 text-[8px] leading-[1.65] text-[#dfe4d7]/30",
                      },
                      b
                        ? "Une voix, une pièce, une pluie. Le son n’est jamais enregistré ni transmis."
                        : "Autorisez l’accès pour analyser l’instant présent. Un direct ne produit pas de lecture d’ensemble.",
                    ),
                    elem(
                      "button",
                      {
                        onClick: b ? u : A,
                        className: classes(
                          "mt-2.5 inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[7px] uppercase tracking-[0.14em] transition",
                          b
                            ? "border-[#ff866d]/30 bg-[#ff866d]/10 text-[#ff9d83] hover:bg-[#ff866d]/15"
                            : "border-white/[0.1] text-[#dfe4d7]/50 hover:border-white/[0.2] hover:text-[#f1eee2]",
                        ),
                      },
                      b
                        ? elem(IconeMicOff, {
                            size: 10,
                          })
                        : elem(IconeMic, {
                            size: 10,
                          }),
                      b ? "Fermer le micro" : "Écouter au micro",
                    ),
                  ),
                ),
              ),
            ),
            s === "file"
              ? elem(
                  "div",
                  {
                    className:
                      "flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.015] px-3 py-2.5",
                  },
                  elem(IconeFileAudio, {
                    size: 13,
                    strokeWidth: 1.3,
                    className: "text-[#a8eacd]/55",
                  }),
                  elem(
                    "span",
                    {
                      className: "min-w-0 flex-1 text-[8px] text-[#dfe4d7]/40",
                    },
                    "Fichier local chargé",
                  ),
                  elem(
                    "span",
                    {
                      className: "text-[7px] uppercase tracking-[0.12em] text-[#a8eacd]/60",
                    },
                    m ? `analyse ${Math.round(r * 100)} %` : "prêt",
                  ),
                )
              : null,
            elem(
              "div",
              {
                className: "flex items-start gap-2 border-t border-white/[0.055] pt-3.5",
              },
              elem(IconeShieldCheck, {
                size: 12,
                strokeWidth: 1.3,
                className: "mt-0.5 shrink-0 text-[#a8eacd]/45",
              }),
              elem(
                "p",
                {
                  className: "text-[8px] leading-[1.7] text-[#dfe4d7]/26",
                },
                "Tout le décodage, l’analyse et le rendu se font dans l’application. Aucun fichier, aucune voix ne part vers un serveur. Les cinq démonstrations sont synthétisées au moment où vous les ouvrez.",
              ),
            ),
          ),
        ),
      );
    } else {
      return null;
    }
  }
  function FriseFichier({
    analysis: i,
    progress: f,
    duration: l,
    currentTime: s,
    isPlaying: m,
    sourceKind: r,
    engine: b,
    onSeek: h,
  }) {
    const v = useRef(null);
    const p = useRef(null);
    const A = useRef(s);
    const u = useRef(m);
    const c = useRef(i);
    const o = useRef(f);
    const g = useRef(false);
    const y = useRef(undefined);
    const E = useRef(0);
    if (y.current !== i) {
      y.current = i;
      E.current += 1;
    }
    useEffect(() => {
      A.current = s;
      u.current = m;
      c.current = i;
      o.current = f;
    }, [s, m, i, f]);
    useEffect(() => {
      const L = v.current;
      if (!L) {
        return;
      }
      const M = L.getContext("2d");
      if (!M) {
        return;
      }
      let D = 0;
      let O = 0;
      let R = 0;
      let _ = 1;
      let P = "";
      const B = () => {
        const j = c.current;
        p.current ||= document.createElement("canvas");
        const F = p.current;
        const q = Math.round(O * _);
        const w = Math.round(R * _);
        if (F.width !== q || F.height !== w) {
          F.width = q;
          F.height = w;
        }
        const C = F.getContext("2d");
        if (!C) {
          return;
        }
        C.setTransform(_, 0, 0, _, 0, 0);
        C.clearRect(0, 0, O, R);
        const S = Math.max(10, O * 0.014);
        const U = 8;
        const k = R - 23;
        const G = (U + k) / 2;
        const X = (k - U) * 0.48;
        C.fillStyle = "rgba(241,238,226,0.035)";
        C.fillRect(S, G, O - S * 2, 1);
        if (!j) {
          C.strokeStyle = "rgba(207,220,203,0.17)";
          C.lineWidth = 1;
          C.beginPath();
          const te = 100;
          for (let de = 0; de < te; de++) {
            const Se = S + (de / (te - 1)) * (O - S * 2);
            const Ae = o.current;
            if (de / te <= Ae) {
              const re = G + Math.sin(de * 0.8) * X * 0.035;
              if (de === 0) {
                C.moveTo(Se, re);
              } else {
                C.lineTo(Se, re);
              }
            }
          }
          C.stroke();
          return;
        }
        const H = Math.max(120, Math.floor(O - S * 2));
        const Y = j.rmsCurve.length;
        const K = Math.max(-56, j.metrics.noiseFloorDb + 6);
        let Z = -1;
        for (let te = 0; te < H; te++) {
          const de = Math.floor((te / H) * Y);
          const Se = Math.max(de + 1, Math.floor(((te + 1) / H) * Y));
          let Ae = 0;
          let Te = true;
          for (let Xe = de; Xe < Math.min(Y, Se); Xe++) {
            Ae = Math.max(Ae, j.peaks[Xe]);
            if ((j.rmsCurve[Xe] > 0 ? Math.log10(j.rmsCurve[Xe]) * 20 : -120) >= K) {
              Te = false;
            }
          }
          if (Te && Z === -1) {
            Z = te;
          }
          if ((!Te || te === H - 1) && Z !== -1) {
            if (te - Z > H * 0.018) {
              const Xe = S + (Z / H) * (O - S * 2);
              const Ie = ((te - Z) / H) * (O - S * 2);
              C.fillStyle = "rgba(163, 177, 163, 0.065)";
              C.fillRect(Xe, U, Ie, k - U);
              C.strokeStyle = "rgba(170,182,169,0.1)";
              C.beginPath();
              C.moveTo(Xe, G);
              C.lineTo(Xe + Ie, G);
              C.stroke();
            }
            Z = -1;
          }
          const re = S + (te / H) * (O - S * 2);
          const ue = borner(Math.sqrt(Math.max(0, Ae)) * 1.12);
          const Oe = Math.max(0.5, ue * X);
          const Ue = C.createLinearGradient(0, G - X, 0, G + X);
          Ue.addColorStop(0, hexVersRgba(COULEURS.sand, 0.38));
          Ue.addColorStop(0.5, hexVersRgba(COULEURS.mint, 0.5));
          Ue.addColorStop(1, hexVersRgba(COULEURS.ember, 0.24));
          C.fillStyle = Ue;
          C.fillRect(re, G - Oe, Math.max(0.7, (O - S * 2) / H - 0.55), Oe * 2);
        }
        const J = R - 15;
        j.sections.forEach((te) => {
          const de = S + (te.start / j.duration) * (O - S * 2);
          const Se = Math.max(1, ((te.end - te.start) / j.duration) * (O - S * 2) - 1.5);
          C.fillStyle = hexVersRgba(te.color, 0.5);
          C.fillRect(de, J, Se, 2);
          if (Se > 62) {
            C.font = '7px "Helvetica Neue", Avenir, sans-serif';
            C.fillStyle = "rgba(222,228,214,0.38)";
            C.fillText(te.label.toUpperCase(), de + 3, J + 11);
          }
        });
        j.events
          .filter((te) => te.kind === "attack" || te.kind === "peak" || te.kind === "rupture")
          .forEach((te) => {
            const de = S + (te.t / j.duration) * (O - S * 2);
            C.fillStyle =
              te.kind === "rupture"
                ? hexVersRgba(COULEURS.mint, 0.75)
                : te.kind === "peak"
                  ? hexVersRgba(COULEURS.ember, 0.7)
                  : "rgba(241,238,226,0.3)";
            C.fillRect(de, U, 0.7, te.kind === "rupture" ? 7 : 4);
          });
        C.beginPath();
        for (let te = 0; te <= H; te += 2) {
          const de = Math.min(Y - 1, Math.floor((te / H) * Y));
          const Se = Math.round(
            borner(j.bandFrames[de * j.bandCount + Math.floor(j.bandCount * 0.62)] ?? 0) * (j.bandCount - 1),
          );
          const Ae = U + 4 + (1 - Se / j.bandCount) * (k - U) * 0.22;
          const Te = S + (te / H) * (O - S * 2);
          if (te === 0) {
            C.moveTo(Te, Ae);
          } else {
            C.lineTo(Te, Ae);
          }
        }
        C.strokeStyle = "rgba(150, 210, 181, 0.17)";
        C.lineWidth = 0.7;
        C.stroke();
        P = `${j.duration}:${O}:${R}`;
      };
      const W = () => {
        const j = L.getBoundingClientRect();
        const F = Math.min(2, window.devicePixelRatio || 1);
        const q = Math.round(j.width);
        const w = Math.round(j.height);
        if (q !== O || w !== R || F !== _) {
          O = q;
          R = w;
          _ = F;
          L.width = Math.round(O * _);
          L.height = Math.round(R * _);
        }
        if (`${E.current}:${O}:${R}` !== P) {
          B();
        }
        if (O > 2 && R > 2 && p.current) {
          M.setTransform(1, 0, 0, 1, 0, 0);
          M.clearRect(0, 0, L.width, L.height);
          M.drawImage(p.current, 0, 0);
          M.setTransform(_, 0, 0, _, 0, 0);
          const S = Math.max(10, O * 0.014);
          const U = c.current?.duration || l || 1;
          const k = u.current && b ? b.currentTime() : A.current;
          const G = borner(k / U);
          const X = S + G * (O - S * 2);
          const H = M.createLinearGradient(X, 0, X, R - 12);
          H.addColorStop(0, "rgba(255,228,190,0.95)");
          H.addColorStop(0.65, "rgba(255,178,123,0.8)");
          H.addColorStop(1, "rgba(255,178,123,0.25)");
          M.strokeStyle = H;
          M.lineWidth = 1.2;
          M.shadowColor = "rgba(255,178,123,0.55)";
          M.shadowBlur = 8;
          M.beginPath();
          M.moveTo(X, 4);
          M.lineTo(X, R - 17);
          M.stroke();
          M.shadowBlur = 0;
          M.beginPath();
          M.fillStyle = COULEURS.bone;
          M.arc(X, 4, 2.1, 0, Math.PI * 2);
          M.fill();
        }
        D = requestAnimationFrame(W);
      };
      D = requestAnimationFrame(W);
      return () => cancelAnimationFrame(D);
    }, [l, b]);
    const N = (L, M) => {
      if (!i || i.duration <= 0) {
        return;
      }
      const D = M.getBoundingClientRect();
      const O = Math.max(10, D.width * 0.014);
      const R = borner((L - D.left - O) / (D.width - O * 2));
      h(R * i.duration);
    };
    return elem(
      "section",
      {
        className:
          "rounded-[16px] border border-white/[0.07] bg-[#0b0e0c]/90 px-3.5 pb-1.5 pt-2.5 shadow-[0_10px_40px_-24px_rgba(0,0,0,0.9)]",
      },
      elem(
        "div",
        {
          className: "mb-1 flex items-center justify-between gap-4",
        },
        elem(
          "div",
          {
            className: "flex items-center gap-2.5",
          },
          elem(
            "span",
            {
              className: "text-[8px] font-medium uppercase tracking-[0.22em] text-[#e8e9de]/52",
            },
            "Vue d’ensemble",
          ),
          elem("span", {
            className: "hidden h-2.5 w-px bg-white/10 sm:block",
          }),
          elem(
            "span",
            {
              className: "hidden text-[8px] text-[#dfe4d7]/25 sm:inline",
            },
            i
              ? `${i.sections.length} séquences · ${i.events.filter((L) => L.kind === "silence").length} respirations`
              : r === "mic"
                ? "analyse du direct · aucune durée finie"
                : "analyse du fichier en cours",
          ),
        ),
        elem(
          "div",
          {
            className: "flex items-baseline gap-2 font-mono text-[9px] tracking-[0.08em]",
          },
          elem(
            "span",
            {
              className: "text-[#f1eee2]/72",
            },
            formaterDuree(s),
          ),
          elem(
            "span",
            {
              className: "text-[#dfe4d7]/22",
            },
            "/",
          ),
          elem(
            "span",
            {
              className: "text-[#dfe4d7]/35",
            },
            r === "mic" ? "direct" : formaterDuree(l || i?.duration || 0),
          ),
        ),
      ),
      elem("canvas", {
        ref: v,
        className:
          "h-[67px] w-full cursor-crosshair touch-none select-none rounded-md outline-none ring-[#ffb27b]/0 transition focus-visible:ring-1 focus-visible:ring-[#ffb27b]/35",
        "aria-label": "Frise du fichier. Cliquer pour se déplacer.",
        onPointerDown: (L) => {
          g.current = true;
          L.currentTarget.setPointerCapture(L.pointerId);
          N(L.clientX, L.currentTarget);
        },
        onPointerMove: (L) => {
          if (g.current) {
            N(L.clientX, L.currentTarget);
          }
        },
        onPointerUp: (L) => {
          g.current = false;
          try {
            L.currentTarget.releasePointerCapture(L.pointerId);
          } catch {}
        },
        onPointerCancel: () => {
          g.current = false;
        },
      }),
      !i && r !== "mic"
        ? elem(
            "div",
            {
              className: "-mt-[47px] mb-[27px] flex items-center justify-center gap-2 px-5",
            },
            elem("span", {
              className: "h-px flex-1 bg-white/[0.07]",
            }),
            elem(
              "span",
              {
                className:
                  "rounded-full border border-white/[0.07] bg-black/30 px-2 py-1 text-[7px] uppercase tracking-[0.18em] text-white/35",
              },
              "analyse ",
              Math.round(f * 100),
              " %",
            ),
            elem("span", {
              className: "h-px flex-1 bg-white/[0.07]",
            }),
          )
        : null,
    );
  }
  function EnTete({
    source: i,
    intensity: f,
    onIntensity: l,
    onSources: s,
    onGuide: m,
    onFile: r,
    onMic: b,
    isListening: h,
  }) {
    const [v, p] = useState(false);
    const A = useRef(null);
    useEffect(() => {
      if (!v) {
        return;
      }
      const u = (o) => {
        if (A.current && !A.current.contains(o.target)) {
          p(false);
        }
      };
      const c = (o) => {
        if (o.key === "Escape") {
          p(false);
        }
      };
      document.addEventListener("mousedown", u);
      document.addEventListener("keydown", c);
      return () => {
        document.removeEventListener("mousedown", u);
        document.removeEventListener("keydown", c);
      };
    }, [v]);
    return elem(
      "header",
      {
        className:
          "sticky top-0 z-40 flex h-[58px] shrink-0 items-center justify-between border-b border-white/[0.06] bg-[#070908]/88 px-3 backdrop-blur-xl sm:px-5",
      },
      elem(
        "a",
        {
          href: "#ecoute",
          className: "flex min-w-0 items-center gap-2.5",
          "aria-label": "Sillage, accueil",
        },
        elem(
          "span",
          {
            className:
              "relative flex h-8 w-8 items-center justify-center rounded-full border border-[#d9c7a3]/20 bg-[radial-gradient(circle_at_30%_25%,rgba(255,178,123,0.16),rgba(0,0,0,0.15))]",
          },
          elem(
            "svg",
            {
              width: "19",
              height: "19",
              viewBox: "0 0 24 24",
              fill: "none",
              "aria-hidden": "true",
            },
            elem("circle", {
              cx: "12",
              cy: "12",
              r: "8.5",
              stroke: "#d9c7a3",
              strokeOpacity: "0.45",
              strokeWidth: "0.8",
            }),
            elem("path", {
              d: "M5.5 12c1.8 0 1.8-3.2 3.6-3.2S10.9 15.2 12.7 15.2s1.8-6.4 3.6-6.4c1.2 0 1.5 1.8 2.2 3.2",
              stroke: "#ffb27b",
              strokeWidth: "1.15",
              strokeLinecap: "round",
            }),
            elem("circle", {
              cx: "18.5",
              cy: "12",
              r: "1.1",
              fill: "#a8eacd",
            }),
          ),
        ),
        elem(
          "span",
          {
            className: "flex items-baseline gap-2",
          },
          elem(
            "span",
            {
              className: "font-display text-[20px] leading-none tracking-[-0.035em] text-[#f1eee2]",
            },
            "Sillage",
          ),
          elem(
            "span",
            {
              className: "hidden text-[7px] uppercase tracking-[0.19em] text-[#dfe4d7]/28 sm:inline",
            },
            "observatoire du son",
          ),
        ),
      ),
      elem(
        "nav",
        {
          className: "absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex",
          "aria-label": "Navigation principale",
        },
        elem(
          "button",
          {
            onClick: s,
            className: "top-nav",
          },
          elem(IconeFolderOpen, {
            size: 11,
            strokeWidth: 1.5,
          }),
          "Sources",
        ),
        elem(
          "button",
          {
            onClick: m,
            className: "top-nav",
          },
          elem(IconeBookOpen, {
            size: 11,
            strokeWidth: 1.5,
          }),
          "Notice & crédits",
        ),
      ),
      elem(
        "div",
        {
          className: "flex shrink-0 items-center gap-1.5",
        },
        elem(
          "button",
          {
            onClick: s,
            className:
              "hidden max-w-[190px] items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.018] px-2.5 py-1.5 text-left transition hover:border-white/[0.13] hover:bg-white/[0.035] lg:flex",
            "aria-label": "Changer de source",
          },
          elem("span", {
            className: classes(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              h ? "bg-[#ff866d] shadow-[0_0_8px_#ff866d]" : "bg-[#a8eacd]/75",
            ),
          }),
          elem(
            "span",
            {
              className: "min-w-0",
            },
            elem(
              "span",
              {
                className: "block truncate text-[8px] text-[#dfe4d7]/58",
              },
              i.name,
            ),
            elem(
              "span",
              {
                className: "block truncate text-[6.5px] uppercase tracking-[0.13em] text-[#dfe4d7]/24",
              },
              i.kind === "mic" ? "micro · direct" : i.kind === "demo" ? "démo intégrée" : "fichier local",
            ),
          ),
        ),
        elem(
          "div",
          {
            className: "relative",
            ref: A,
          },
          elem(
            "button",
            {
              onClick: () => p((u) => !u),
              className: classes("top-icon", v && "border-[#ffb27b]/30 bg-[#ffb27b]/[0.06] text-[#ffb27b]"),
              "aria-label": "Régler l’intensité visuelle",
              "aria-expanded": v,
            },
            elem(IconeSunMedium, {
              size: 14,
              strokeWidth: 1.5,
            }),
            elem(
              "span",
              {
                className: "hidden text-[7.5px] uppercase tracking-[0.13em] xl:inline",
              },
              "intensité",
            ),
          ),
          v
            ? elem(
                "div",
                {
                  className:
                    "absolute right-0 top-[38px] w-[236px] overflow-hidden rounded-[14px] border border-white/[0.1] bg-[#10140f]/97 p-3.5 shadow-[0_22px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl",
                },
                elem(
                  "div",
                  {
                    className: "flex items-center justify-between",
                  },
                  elem(
                    "p",
                    {
                      className: "text-[8px] uppercase tracking-[0.18em] text-[#dfe4d7]/40",
                    },
                    "Intensité visuelle",
                  ),
                  elem(
                    "span",
                    {
                      className: "font-mono text-[8px] text-[#ffb27b]/70",
                    },
                    Math.round(f * 100),
                  ),
                ),
                elem("input", {
                  type: "range",
                  min: 0.15,
                  max: 1,
                  step: 0.01,
                  value: f,
                  onInput: (u) => l(Number(u.target.value)),
                  className:
                    "mt-3 h-[2px] w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-[#ffb27b] [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#ffb27b]",
                  "aria-label": "Intensité lumineuse",
                }),
                elem(
                  "div",
                  {
                    className: "mt-3 flex gap-1.5",
                  },
                  [
                    {
                      label: "Doux",
                      value: 0.38,
                    },
                    {
                      label: "Juste",
                      value: 0.72,
                    },
                    {
                      label: "Intense",
                      value: 1,
                    },
                  ].map((u) =>
                    elem(
                      "button",
                      {
                        onClick: () => l(u.value),
                        className: classes(
                          "flex-1 rounded-md border px-1.5 py-1 text-[7px] uppercase tracking-[0.08em] transition",
                          Math.abs(f - u.value) < 0.04
                            ? "border-[#ffb27b]/35 bg-[#ffb27b]/10 text-[#ffb27b]"
                            : "border-white/[0.07] text-[#dfe4d7]/35 hover:text-[#dfe4d7]/65",
                        ),
                        key: u.label,
                      },
                      u.label,
                    ),
                  ),
                ),
                elem(
                  "p",
                  {
                    className: "mt-2.5 text-[7.5px] leading-4 text-[#dfe4d7]/26",
                  },
                  "Calme les hautes lumières de toutes les vues, MilkDrop compris. Le son reste intact.",
                ),
              )
            : null,
        ),
        elem(
          "button",
          {
            onClick: b,
            className: "top-icon hidden sm:flex",
            "aria-label": "Écouter au micro",
          },
          elem(IconeMic, {
            size: 14,
            strokeWidth: 1.5,
          }),
        ),
        elem(
          "button",
          {
            onClick: m,
            className: "top-icon md:hidden",
            "aria-label": "Ouvrir la notice",
          },
          elem(IconeBookOpen, {
            size: 14,
            strokeWidth: 1.5,
          }),
        ),
        elem(
          "button",
          {
            onClick: s,
            className: "top-icon md:hidden",
            "aria-label": "Choisir une source",
          },
          elem(IconeFileAudio, {
            size: 14,
            strokeWidth: 1.5,
          }),
        ),
        elem(
          "button",
          {
            onClick: r,
            className:
              "ml-0.5 flex h-8 items-center gap-1.5 rounded-full bg-[#ece9dc] pl-2.5 pr-3 text-[#11140f] shadow-[0_3px_18px_-6px_rgba(236,233,220,0.35)] transition hover:bg-white",
            "aria-label": "Ouvrir un fichier audio",
          },
          elem(IconeUpload, {
            size: 12,
            strokeWidth: 1.8,
          }),
          elem(
            "span",
            {
              className: "hidden text-[8px] font-semibold uppercase tracking-[0.11em] sm:inline",
            },
            "Ouvrir un son",
          ),
        ),
      ),
    );
  }
  function BarreTransport({
    source: i,
    isPlaying: f,
    currentTime: l,
    duration: s,
    volume: m,
    isListening: r,
    onToggle: b,
    onSeek: h,
    onVolume: v,
    onMic: p,
    onStopMic: A,
  }) {
    return elem(
      "div",
      {
        className:
          "flex h-[48px] shrink-0 items-center gap-2 rounded-[14px] border border-white/[0.065] bg-[#0b0e0c]/85 px-2.5 sm:gap-3 sm:px-3.5",
      },
      elem(
        "button",
        {
          onClick: b,
          disabled: i.kind === "mic",
          className: classes(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition duration-300",
            i.kind === "mic"
              ? "cursor-default border border-[#ff866d]/25 bg-[#ff866d]/10 text-[#ff866d]"
              : "border border-[#f1eee2]/15 bg-[#f1eee2] text-[#0b0e0c] hover:scale-[1.04] hover:bg-white disabled:cursor-wait disabled:opacity-50",
          ),
          "aria-label": r ? "Micro ouvert" : f ? "Pause" : "Lecture",
        },
        r
          ? elem(IconeMic, {
              size: 13,
              strokeWidth: 1.8,
            })
          : f
            ? elem(IconePause, {
                size: 13,
                fill: "currentColor",
                strokeWidth: 1,
              })
            : elem(IconePlay, {
                size: 13,
                fill: "currentColor",
                strokeWidth: 1,
                className: "ml-0.5",
              }),
      ),
      elem(
        "div",
        {
          className: "flex items-center gap-0.5",
        },
        elem(
          "button",
          {
            onClick: () => h(Math.max(0, l - 10)),
            disabled: i.kind === "mic",
            className:
              "flex h-7 w-7 items-center justify-center rounded-full text-[#dfe4d7]/35 transition hover:bg-white/[0.04] hover:text-[#dfe4d7]/75 disabled:opacity-25",
            "aria-label": "Reculer de dix secondes",
          },
          elem(IconeRotateCcw, {
            size: 12,
            strokeWidth: 1.5,
          }),
        ),
        elem(
          "button",
          {
            onClick: () => h(Math.min(s, l + 10)),
            disabled: i.kind === "mic",
            className:
              "flex h-7 w-7 items-center justify-center rounded-full text-[#dfe4d7]/35 transition hover:bg-white/[0.04] hover:text-[#dfe4d7]/75 disabled:opacity-25",
            "aria-label": "Avancer de dix secondes",
          },
          elem(IconeRotateCw, {
            size: 12,
            strokeWidth: 1.5,
          }),
        ),
      ),
      elem(
        "div",
        {
          className: "flex min-w-0 items-baseline gap-2 font-mono text-[8.5px]",
        },
        elem(
          "span",
          {
            className: "text-[#e7e9dd]/65",
          },
          i.kind === "mic" ? "DIRECT" : formaterDuree(l),
        ),
        elem(
          "span",
          {
            className: "text-[#dfe4d7]/20",
          },
          "/",
        ),
        elem(
          "span",
          {
            className: "text-[#dfe4d7]/30",
          },
          i.kind === "mic" ? "∞" : formaterDuree(s),
        ),
      ),
      elem("div", {
        className: "mx-1 hidden h-4 w-px bg-white/[0.07] sm:block",
      }),
      elem(
        "div",
        {
          className: "hidden min-w-0 flex-1 items-center gap-2 sm:flex",
        },
        elem("span", {
          className: "h-1 w-1 rounded-full bg-[#ffb27b]/65",
        }),
        elem(
          "p",
          {
            className: "min-w-0 flex-1 truncate text-[8.5px] tracking-[0.03em] text-[#dfe4d7]/40",
          },
          i.name,
          elem(
            "span",
            {
              className: "ml-2 text-[#dfe4d7]/20",
            },
            i.subtitle,
          ),
        ),
      ),
      elem(
        "div",
        {
          className: "ml-auto flex items-center gap-1.5",
        },
        elem(
          "button",
          {
            onClick: r ? A : p,
            className: classes(
              "flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[7px] uppercase tracking-[0.13em] transition",
              r
                ? "border-[#ff866d]/35 bg-[#ff866d]/10 text-[#ff9d83]"
                : "border-white/[0.07] text-[#dfe4d7]/36 hover:border-white/[0.16] hover:text-[#dfe4d7]/72",
            ),
            "aria-label": r ? "Fermer le micro" : "Écouter au micro",
          },
          r
            ? elem(IconeMicOff, {
                size: 10,
                strokeWidth: 1.6,
              })
            : elem(IconeMic, {
                size: 10,
                strokeWidth: 1.6,
              }),
          elem(
            "span",
            {
              className: "hidden xs:inline md:hidden lg:inline",
            },
            r ? "fermer" : "micro",
          ),
        ),
        elem(
          "div",
          {
            className: "hidden items-center gap-2 rounded-full border border-white/[0.055] px-2 py-1 md:flex",
          },
          elem(
            "button",
            {
              onClick: () => v(m > 0 ? 0 : 0.86),
              "aria-label": m > 0 ? "Couper le son" : "Rétablir le son",
              className: "text-[#dfe4d7]/35 transition hover:text-[#dfe4d7]/80",
            },
            m > 0
              ? elem(IconeVolume2, {
                  size: 11,
                  strokeWidth: 1.5,
                })
              : elem(IconeVolumeX, {
                  size: 11,
                  strokeWidth: 1.5,
                }),
          ),
          elem("input", {
            type: "range",
            min: 0,
            max: 1,
            step: 0.01,
            value: m,
            onInput: (u) => v(Number(u.target.value)),
            "aria-label": "Volume",
            className:
              "h-[2px] w-[54px] cursor-pointer appearance-none rounded-full bg-white/15 accent-[#ffb27b] [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#f1eee2]",
          }),
        ),
      ),
    );
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { BarreTransport, EnTete, FeuilleSources, FriseFichier });
})((window.Sillage = window.Sillage || {}));

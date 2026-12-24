/* Sillage — application : état général (source, vision, intensité, favoris), raccourcis clavier, glisser-déposer,
   et l'API publique : Sillage.monter(conteneur, options) et Sillage.creerVisions(canevas, analyse, options). */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { classes, elem, render, useCallback, useEffect, useRef, useState } = interne;
  // depuis sillage-icones.js
  const { IconeCheck, IconeTriangleAlert, IconeX } = interne;
  // depuis sillage-analyse.js
  const { analyserEnFile, noteDepuisFrequence } = interne;
  // depuis sillage-demos.js
  const { DEMOS, trouverDemo } = interne;
  // depuis sillage-moteur.js
  const { MoteurAudio } = interne;
  // depuis sillage-milkdrop-presets.js
  const { PRESETS_MILKDROP } = interne;
  // depuis sillage-galerie.js
  const { ALIAS_VISIONS, BarreGalerie, FAMILLES, PRESETS_PAR_VISION, VISIONS, VISIONS_ORDONNEES, dansLeVoyage, trouverPreset } = interne;
  // depuis sillage-inspecteur.js
  const { Inspecteur } = interne;
  // depuis sillage-interface.js
  const { BarreTransport, EnTete, FeuilleSources, FriseFichier } = interne;
  // depuis sillage-scene.js
  const { ScenePrincipale, creerVisions } = interne;
  // depuis sillage-clavier.js
  const { ClavierPiano } = interne;
  // depuis sillage-notice.js
  const { FeuilleNotice, exporterVisualiseur } = interne;

  const versDb120 = (i) => (i > 1e-9 ? Math.log10(i) * 20 : -120);
  function construireInfosDirect(i, f, l) {
    const s = i.pitch && i.pitchConfidence > 0.9 ? i.pitch : null;
    const m = noteDepuisFrequence(s);
    return {
      db: versDb120(i.rms),
      peakDb: versDb120(Math.max(i.peakL, i.peakR)),
      rms: i.rms,
      centroid: i.centroid,
      pitch: s,
      pitchLabel: m?.note ?? null,
      pitchCents: m?.cents ?? null,
      pitchConfidence: i.pitchConfidence,
      width: i.width,
      correlation: i.correlation,
      flatness: i.flatness,
      roughness: i.roughness,
      low: i.low,
      mid: i.mid,
      high: i.high,
      silent: i.silence,
      onset: i.onset,
      momentary: i.momentary,
      shortTerm: i.shortTerm,
      texture: i.roughness > 0.4 ? "rugueuse" : i.flatness > 0.3 ? "bruitée" : s ? "harmonique" : "mixte",
      classes: f.classes.map((r) => ({
        label: r.label,
        confidence: r.confidence,
      })),
      heard: f.heard,
      stability: f.stability,
      bpm: l.bpm,
      bpmConfidence: l.confidence,
      bpmSource: l.source,
    };
  }
  const ETAT_MOTEUR_INITIAL = {
    status: "idle",
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 0.86,
    contextState: "suspended",
  };
  const DEMO_INITIALE = DEMOS[0];
  const SOURCE_INITIALE = {
    kind: "demo",
    id: DEMO_INITIALE.id,
    name: DEMO_INITIALE.name,
    subtitle: DEMO_INITIALE.subtitle,
    duration: DEMO_INITIALE.duration,
    detail: DEMO_INITIALE.description,
  };
  function lireVisionMemorisee() {
    try {
      const m = window.localStorage.getItem("sillage.view");
      const i = ALIAS_VISIONS[m] ?? m;
      if (i && VISIONS.some((f) => f.id === i)) {
        return i;
      }
    } catch {}
    return "nacre";
  }
  function lireIntensiteMemorisee() {
    try {
      const i = Number(window.localStorage.getItem("sillage.intensity"));
      if (Number.isFinite(i) && i >= 0.15 && i <= 1) {
        return i;
      }
    } catch {}
    return 0.72;
  }
  function lirePresetMemorise() {
    try {
      const i = window.localStorage.getItem("sillage.preset");
      if (i) {
        return i;
      }
    } catch {}
    return "aurore";
  }
  function estFichierAudio(i) {
    return i.type.startsWith("audio/") || /\.(wav|mp3|m4a|aac|ogg|oga|flac|opus|webm)$/i.test(i.name);
  }
  function Application({ options = {}, controle = {} }) {
    const i = useRef(null);
    const f = useRef(null);
    const l = useRef(0);
    const s = useRef(null);
    const m = useRef(null);
    const r = useRef(false);
    const b = useRef(null);
    const [h, v] = useState(null);
    const [p, A] = useState(ETAT_MOTEUR_INITIAL);
    const [u, c] = useState(SOURCE_INITIALE);
    const [o, g] = useState(null);
    const [y, E] = useState(false);
    const [N, L] = useState(0);
    const [M, D] = useState(null);
    const [O, R] = useState([]);
    const [_, P] = useState(0);
    const [B, W] = useState(lireVisionMemorisee);
    controle.changerVision = (id) => W(id);
    const [j, F] = useState(lirePresetMemorise);
    const [q, w] = useState(() => {
      try {
        return JSON.parse(window.localStorage.getItem("sillage.presets") ?? "{}");
      } catch {
        return {};
      }
    });
    const [C, S] = useState(lireIntensiteMemorisee);
    const [U, k] = useState(false);
    const [G, X] = useState(false);
    const [H, Y] = useState(null);
    const [K, Z] = useState(false);
    const J = useCallback((Re, Ce = "info") => {
      if (b.current) {
        window.clearTimeout(b.current);
      }
      Y({
        id: Date.now(),
        text: Re,
        tone: Ce,
      });
      b.current = window.setTimeout(() => Y(null), Ce === "error" ? 6200 : 3800);
    }, []);
    const oe = useCallback(
      async (Re, Ce, ct) => {
        f.current?.abort();
        const $e = new AbortController();
        f.current = $e;
        E(true);
        L(0);
        g(null);
        try {
          const ht = await analyserEnFile(
            Ce,
            (Ke) => {
              if (l.current === ct) {
                L(Ke);
              }
            },
            $e.signal,
          );
          if ($e.signal.aborted || l.current !== ct) {
            return;
          }
          g(ht);
          Re.setAnalysis(ht);
          L(1);
        } catch (ht) {
          if ($e.signal.aborted) {
            return;
          }
          if (l.current === ct) {
            J("L’analyse n’a pas pu aboutir. Le son peut tout de même être écouté.", "error");
            console.error(ht);
          }
        } finally {
          if (l.current === ct) {
            E(false);
          }
        }
      },
      [J],
    );
    const te = useCallback(
      async (Re, Ce) => {
        const ct = i.current;
        if (!ct) {
          return;
        }
        const $e = ++l.current;
        f.current?.abort();
        const ht = trouverDemo(Re);
        c({
          kind: "demo",
          id: ht.id,
          name: ht.name,
          subtitle: ht.subtitle,
          duration: ht.duration,
          detail: ht.description,
        });
        g(null);
        E(true);
        L(0);
        R([]);
        k(false);
        try {
          if (Ce) {
            await ct.prime();
          }
          const Ke = await ct.loadDemo(Re);
          if (l.current !== $e) {
            return;
          }
          s.current = {
            kind: "demo",
            id: Re,
          };
          c((Ve) => ({
            ...Ve,
            duration: Ke.duration,
            subtitle: `${ht.kind} · ${Ke.numberOfChannels > 1 ? "stéréo" : "mono"} · ${(Ke.sampleRate / 1000).toFixed(1)} kHz`,
          }));
          if (Ce) {
            await ct.play();
          }
          oe(ct, Ke, $e);
        } catch (Ke) {
          if (l.current !== $e) {
            return;
          }
          E(false);
          J("La synthèse de cette démonstration a échoué. Essaie une autre source.", "error");
          console.error(Ke);
        }
      },
      [oe, J],
    );
    const de = useCallback(
      async (Re, Ce) => {
        const ct = i.current;
        if (!ct) {
          return;
        }
        if (!estFichierAudio(Re)) {
          J("Ce fichier ne ressemble pas à un format audio pris en charge.", "error");
          return;
        }
        const $e = ++l.current;
        f.current?.abort();
        s.current = {
          kind: "file",
          file: Re,
        };
        k(false);
        c({
          kind: "file",
          id: `file-${Re.name}`,
          name: Re.name.replace(/\.[^.]+$/, ""),
          subtitle: `${(Re.size / 1024 / 1024).toFixed(1)} Mo · lecture locale`,
          duration: 0,
          detail: Re.name,
        });
        g(null);
        E(true);
        L(0);
        R([]);
        try {
          if (Ce) {
            await ct.prime();
          }
          const ht = await ct.loadFile(Re);
          if (l.current !== $e) {
            return;
          }
          c((Ke) => ({
            ...Ke,
            duration: ht.duration,
            subtitle: `${Re.name.split(".").pop()?.toUpperCase() ?? "Audio"} · ${ht.numberOfChannels > 1 ? "stéréo" : "mono"} · ${(ht.sampleRate / 1000).toFixed(1)} kHz`,
          }));
          if (Ce) {
            await ct.play();
          }
          oe(ct, ht, $e);
        } catch (ht) {
          if (l.current !== $e) {
            return;
          }
          E(false);
          J(
            "Le navigateur n’a pas su décoder ce fichier. Essaie un WAV, MP3 ou M4A selon les codecs disponibles.",
            "error",
          );
          console.error(ht);
        }
      },
      [oe, J],
    );
    const Se = useCallback(async () => {
      const Re = i.current;
      if (Re) {
        try {
          await Re.startMic(() => Ae());
          ++l.current;
          f.current?.abort();
          qe(false);
          c({
            kind: "mic",
            id: "micro",
            name: "Micro de l’appareil",
            subtitle: "Direct · non enregistré · local",
            duration: 0,
          });
          g(null);
          E(false);
          L(0);
          R([]);
          k(false);
          J("Micro ouvert. Parle, laisse une pièce respirer, fais tomber un objet.");
        } catch (Ce) {
          console.error(Ce);
          if (Ce && Ce.etat === "sans") return J("Sans micro : un fichier ou la démonstration.");
          J(
            "Le micro n’est pas accessible. Vérifie l’autorisation du navigateur et un contexte HTTPS (ou un fichier local selon la plateforme).",
            "error",
          );
        }
      }
    }, [J]);
    const Ae = useCallback(() => {
      const Re = i.current;
      if (!Re) {
        return;
      }
      Re.stopMic();
      const Ce = s.current;
      if (Ce?.kind === "demo") {
        te(Ce.id, false);
      } else if (Ce?.kind === "file") {
        de(Ce.file, false);
      } else {
        te("aube", false);
      }
    }, [te, de]);
    const Te = useCallback(async () => {
      const Re = i.current;
      if (!!Re && u.kind !== "mic") {
        try {
          await Re.toggle();
        } catch (Ce) {
          console.error(Ce);
          J("La lecture n’a pas pu démarrer. Touche à nouveau la commande de lecture.", "error");
        }
      }
    }, [J, u.kind]);
    const re = useCallback((Re) => {
      i.current?.seek(Re);
    }, []);
    useEffect(() => {
      const Re = new MoteurAudio(
        A,
        (Ce) => {
          R((ct) => [Ce, ...ct].slice(0, 16));
        },
        { audio: options.audio },
      );
      i.current = Re;
      v(Re);
      window.__sillage = Re;
      Re.initialize();
      return () => {
        f.current?.abort();
        Re.dispose();
        i.current = null;
      };
    }, []);
    useEffect(() => {
      if (!!h && !r.current) {
        r.current = true;
        te("aube", false);
      }
    }, [h, te]);
    useEffect(() => {
      if (!h) {
        return;
      }
      const Re = () => {
        D(construireInfosDirect(h.peek(), h.getInterpretation(), h.getBeat()));
      };
      Re();
      const Ce = window.setInterval(Re, 160);
      return () => window.clearInterval(Ce);
    }, [h]);
    useEffect(() => {
      if (p.status !== "listening") {
        P(0);
        return;
      }
      const Re = Date.now();
      const Ce = window.setInterval(() => P(Math.floor((Date.now() - Re) / 1000)), 1000);
      return () => window.clearInterval(Ce);
    }, [p.status]);
    useEffect(() => {
      try {
        window.localStorage.setItem("sillage.view", B);
        window.localStorage.setItem("sillage.intensity", String(C));
        window.localStorage.setItem("sillage.preset", j);
        window.localStorage.setItem("sillage.presets", JSON.stringify(q));
      } catch {}
    }, [B, C, j, q]);
    const ue = () => {
      const Re =
        B === "milkdrop" ? PRESETS_MILKDROP.map(($e) => $e.id) : (PRESETS_PAR_VISION[B] ?? []).map(($e) => $e.id);
      const Ce = Re.indexOf(B === "milkdrop" ? j : (q[B] ?? Re[0]));
      const ct = Re[(Ce + 1 + Re.length) % Re.length];
      if (B === "milkdrop") {
        F(ct);
      } else {
        w(($e) => ({
          ...$e,
          [B]: ct,
        }));
      }
    };
    const Oe = useRef({
      cyclePreset: ue,
      togglePlayback: Te,
      seekTo: re,
      setViewId: W,
      startMicrophone: Se,
      stopMicrophone: Ae,
      isListening: false,
    });
    Oe.current = {
      cyclePreset: ue,
      togglePlayback: Te,
      seekTo: re,
      setViewId: W,
      startMicrophone: Se,
      stopMicrophone: Ae,
      isListening: p.status === "listening",
    };
    useEffect(() => {
      if (options.raccourcis === false) return;
      const Re = (Ce) => {
        const ct = Ce.target;
        if (
          (!ct || !/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(ct.tagName)) &&
          !Ce.metaKey &&
          !Ce.ctrlKey &&
          !Ce.altKey &&
          !U &&
          !G
        ) {
          if (Ce.code === "Space") {
            Ce.preventDefault();
            Oe.current.togglePlayback();
          } else if (Ce.key === "ArrowLeft") {
            Ce.preventDefault();
            const $e = i.current?.currentTime() ?? 0;
            Oe.current.seekTo(Math.max(0, $e - 5));
          } else if (Ce.key === "ArrowRight") {
            Ce.preventDefault();
            const $e = i.current?.currentTime() ?? 0;
            Oe.current.seekTo($e + 5);
          } else if (Ce.key.toLowerCase() === "p") {
            Oe.current.cyclePreset();
          } else if (Ce.key.toLowerCase() === "m") {
            if (Oe.current.isListening) {
              Oe.current.stopMicrophone();
            } else {
              Oe.current.startMicrophone();
            }
          } else if (Ce.key.toLowerCase() === "f" && Ce.shiftKey) {
            document.getElementById("stage-view")?.requestFullscreen?.();
          } else if (/^[1-9]$/.test(Ce.key)) {
            const $e = VISIONS_ORDONNEES[Number(Ce.key) - 1];
            if ($e) {
              Oe.current.setViewId($e.id);
            }
          } else if (Ce.key === "]" || Ce.key === "[" || Ce.key === "PageDown" || Ce.key === "PageUp") {
            const $e = Ce.key === "]" || Ce.key === "PageDown" ? 1 : -1;
            Oe.current.setViewId((ht) => {
              const Ke = VISIONS_ORDONNEES.findIndex((Ve) => Ve.id === ht);
              return VISIONS_ORDONNEES[(Ke + $e + VISIONS_ORDONNEES.length) % VISIONS_ORDONNEES.length].id;
            });
          }
        }
      };
      window.addEventListener("keydown", Re);
      return () => window.removeEventListener("keydown", Re);
    }, [U, G]);
    const Ue = (Re) => {
      Re.preventDefault();
      Z(false);
      const Ce = Re.dataTransfer.files?.[0];
      if (Ce) {
        de(Ce, true);
      }
    };
    const Xe = () => {
      try {
        exporterVisualiseur();
        J("Le fichier HTML autonome a été préparé. Il fonctionne sans connexion.");
      } catch (Re) {
        console.error(Re);
        J("L’export n’a pas pu être préparé par ce navigateur. Le fichier de distribution reste disponible.", "error");
      }
    };
    const [Ie, qe] = useState(false);
    const [Ge, tt] = useState(false);
    const [mt, vt] = useState(false);
    const Mt = M?.silent ?? true;
    const je = B === "milkdrop";
    const Ht = je
      ? PRESETS_MILKDROP.map((Re) => ({
          id: Re.id,
          name: Re.name,
        }))
      : PRESETS_PAR_VISION[B];
    const Rt = je ? j : (q[B] ?? PRESETS_PAR_VISION[B][0].id);
    const Ft = je
      ? PRESETS_PAR_VISION.milkdrop[
          Math.abs(PRESETS_MILKDROP.findIndex((Re) => Re.id === j)) % PRESETS_PAR_VISION.milkdrop.length
        ]
      : trouverPreset(B, Rt);
    return elem(
      "div",
      {
        className: "app-shell flex min-h-screen flex-col bg-[#060807] text-[#f1eee2] lg:h-[100dvh] lg:overflow-hidden",
        onDragOver: (Re) => {
          Re.preventDefault();
          if (!K) {
            Z(true);
          }
        },
        onDragLeave: (Re) => {
          const Ce = Re.relatedTarget;
          if (!Ce || !Re.currentTarget.contains(Ce)) {
            Z(false);
          }
        },
        onDrop: Ue,
      },
      elem(EnTete, {
        source: u,
        intensity: C,
        onIntensity: S,
        onSources: () => k(true),
        onGuide: () => X(true),
        onFile: () => m.current?.click(),
        onMic: () => (p.status === "listening" ? Ae() : void Se()),
        isListening: p.status === "listening",
      }),
      elem("input", {
        ref: m,
        type: "file",
        accept: "audio/*,.wav,.mp3,.m4a,.aac,.ogg,.oga,.flac,.opus,.webm",
        className: "hidden",
        onChange: (Re) => {
          const Ce = Re.target.files?.[0];
          if (Ce) {
            de(Ce, true);
          }
          Re.target.value = "";
        },
      }),
      elem(
        "main",
        {
          id: "ecoute",
          className: "mx-auto w-full max-w-[1680px] flex-1 p-2.5 sm:p-3.5 lg:min-h-0",
        },
        elem(
          "div",
          {
            className: "layout " + (Ge ? "inspecting" : ""),
          },
          elem(
            "div",
            {
              className: "flex min-h-0 min-w-0 flex-col gap-2.5",
            },
            elem(ScenePrincipale, {
              keyboardOpen: Ie,
              engine: h,
              viewId: B,
              intensity: C,
              isPlaying: p.isPlaying,
              currentTime: p.currentTime,
              silent: Mt,
              sourceKind: u.kind,
              presetId: Rt,
              presetOptions: Ht,
              viewPreset: Ft,
              onPresetChange: (Re) =>
                je
                  ? F(Re)
                  : w((Ce) => ({
                      ...Ce,
                      [B]: Re,
                    })),
              onPlay: () => {
                Te();
              },
              onPause: () => {
                Te();
              },
            }),
            Ie && h && u.kind !== "mic"
              ? elem(ClavierPiano, {
                  engine: h,
                })
              : elem(FriseFichier, {
                  analysis: o,
                  progress: N,
                  duration: u.kind === "mic" ? 0 : p.duration || u.duration,
                  currentTime: p.currentTime,
                  isPlaying: p.isPlaying,
                  sourceKind: u.kind,
                  engine: h,
                  onSeek: re,
                }),
            elem(BarreTransport, {
              source: u,
              isPlaying: p.isPlaying,
              currentTime: p.currentTime,
              duration: p.duration || u.duration,
              volume: p.volume,
              isListening: p.status === "listening",
              onToggle: () => {
                Te();
              },
              onSeek: re,
              onVolume: (Re) => i.current?.setVolume(Re),
              onMic: () => {
                Se();
              },
              onStopMic: Ae,
            }),
            elem(BarreGalerie, {
              engine: h,
              info: Ge,
              setInfo: tt,
              auto: mt,
              setAuto: vt,
              keys: Ie,
              setKeys: (Re) => {
                if (Re && u.kind === "mic") {
                  Ae();
                }
                qe(Re);
              },
              active: B,
              onChange: W,
            }),
          ),
          Ge &&
            elem(
              "div",
              {
                className: "inspector",
              },
              elem(Inspecteur, {
                analysis: o,
                analyzing: y,
                progress: N,
                live: M,
                events: O,
                source: u,
                listeningSeconds: _,
                viewId: B,
                onJump: (Re) => {
                  re(Re);
                  if (!p.isPlaying) {
                    i.current?.play();
                  }
                },
              }),
            ),
        ),
      ),
      elem(FeuilleSources, {
        open: U,
        onClose: () => k(false),
        activeDemo: u.kind === "demo" ? u.id : "",
        sourceKind: u.kind,
        analyzing: y,
        progress: N,
        isListening: p.status === "listening",
        onSelectDemo: (Re) => {
          if (u.kind === "demo" && u.id === Re && i.current?.getBuffer()) {
            k(false);
            if (!p.isPlaying) {
              i.current.play();
            }
            return;
          }
          te(Re, true);
        },
        onChooseFile: () => m.current?.click(),
        onDropFile: (Re) => {
          de(Re, true);
        },
        onMic: () => {
          Se();
        },
        onStopMic: Ae,
      }),
      elem(FeuilleNotice, {
        open: G,
        onClose: () => X(false),
        onExport: Xe,
      }),
      K
        ? elem(
            "div",
            {
              className:
                "pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-[#060807]/75 backdrop-blur-sm",
            },
            elem(
              "div",
              {
                className:
                  "flex flex-col items-center gap-3 rounded-[20px] border border-dashed border-[#ffb27b]/45 bg-[#10140f]/80 px-10 py-9 text-center shadow-[0_20px_80px_rgba(0,0,0,0.6)]",
              },
              elem(
                "span",
                {
                  className:
                    "flex h-12 w-12 items-center justify-center rounded-full border border-[#ffb27b]/25 bg-[#ffb27b]/[0.06] text-[#ffb27b]",
                },
                elem(IconeCheck, {
                  size: 18,
                  strokeWidth: 1.4,
                }),
              ),
              elem(
                "p",
                {
                  className: "font-display text-[24px] tracking-[-0.03em] text-[#f1eee2]",
                },
                "Dépose le son",
              ),
              elem(
                "p",
                {
                  className: "text-[8px] uppercase tracking-[0.16em] text-[#dfe4d7]/35",
                },
                "il sera analysé sur cet appareil",
              ),
            ),
          )
        : null,
      H
        ? elem(
            "div",
            {
              className: classes(
                "toast-enter fixed bottom-3 left-1/2 z-[70] flex max-w-[min(92vw,540px)] -translate-x-1/2 items-start gap-2.5 rounded-full border px-4 py-2.5 shadow-[0_18px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl",
                H.tone === "error"
                  ? "border-[#ff866d]/25 bg-[#291512]/95 text-[#ffb4a3]"
                  : "border-[#a8eacd]/20 bg-[#0e1813]/95 text-[#dcecdf]",
              ),
              role: "status",
              key: H.id,
            },
            H.tone === "error"
              ? elem(IconeTriangleAlert, {
                  size: 13,
                  strokeWidth: 1.5,
                  className: "mt-0.5 shrink-0",
                })
              : elem(IconeCheck, {
                  size: 13,
                  strokeWidth: 1.6,
                  className: "mt-0.5 shrink-0 text-[#a8eacd]",
                }),
            elem(
              "p",
              {
                className: "text-[9px] leading-[1.5]",
              },
              H.text,
            ),
            elem(
              "button",
              {
                onClick: () => Y(null),
                className: "ml-1 shrink-0 opacity-50 transition hover:opacity-100",
                "aria-label": "Fermer la notification",
              },
              elem(IconeX, {
                size: 12,
                strokeWidth: 1.5,
              }),
            ),
          )
        : null,
    );
  }

  // ── API publique de Sillage
  // monter(conteneur, options) : monte la galerie et les visions dans `conteneur`.
  //   options.audio  : { contexte, entree } fournis par l'hôte (Résonance) ; sinon Sillage crée son propre contexte.
  //   options.raccourcis : false pour ne pas capter le clavier (espace, flèches, P, M, 1-9…).
  function monter(conteneur, options = {}) {
    const controle = {};
    conteneur.setAttribute("data-sillage-racine", "");
    render(elem(Application, { options, controle }), conteneur);
    return {
      demonter() {
        render(null, conteneur);
        conteneur.removeAttribute("data-sillage-racine");
      },
      changerVision(id) {
        controle.changerVision?.(id);
      },
    };
  }
  // creerMoteur(options) : un moteur d'analyse seul, accroché à options.audio = { contexte, entree } (pour creerVisions)
  function creerMoteur(options = {}) {
    const moteur = new MoteurAudio(
      () => {},
      () => {},
      options,
    );
    moteur.initialize();
    return moteur;
  }
  // visions(options) : les fiches des visions, dans l'ordre de la galerie (voyages, spectacles, prodiges, inventions,
  //   observatoire). Chaque fiche : { id, name, eyebrow, family, famille, number, hint, reveals, observatoire, voyage }.
  //   options.observatoire === false : sans les instruments ; options.voyage : seulement celles du voyage automatique.
  function visions(options = {}) {
    return VISIONS_ORDONNEES.filter((v) => (options.observatoire === false ? v.family !== "observatoire" : true))
      .filter((v) => (options.voyage ? dansLeVoyage(v) : true))
      .map((v) => ({ ...v, famille: FAMILLES[v.family], observatoire: v.family === "observatoire", voyage: dansLeVoyage(v) }));
  }
  // presets(id) : les variations d'une vision (MilkDrop : ses presets) ; un ancien identifiant est accepté
  function presets(id) {
    const v = ALIAS_VISIONS[id] ?? id;
    return v === "milkdrop" ? PRESETS_MILKDROP : PRESETS_PAR_VISION[v] ?? [];
  }
  Sillage.monter = monter;
  Sillage.creerVisions = creerVisions;
  Sillage.creerMoteur = creerMoteur;
  Sillage.visions = visions;
  Sillage.presets = presets;
  Sillage.alias = (id) => ALIAS_VISIONS[id] ?? id;
  Sillage.familles = FAMILLES;
})((window.Sillage = window.Sillage || {}));
